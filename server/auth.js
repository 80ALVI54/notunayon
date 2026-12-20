import crypto from 'node:crypto'
import { config } from './config.js'
import { forbidden, unauthorized } from './errors.js'

const SCRYPT_KEYLEN = 64

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex')
  const hash = crypto.scryptSync(password, salt, SCRYPT_KEYLEN).toString('hex')
  return `scrypt$${salt}$${hash}`
}

export function verifyPassword(password, stored) {
  try {
    const [scheme, salt, hash] = String(stored).split('$')
    if (scheme !== 'scrypt' || !salt || !hash) return false
    const candidate = crypto.scryptSync(password, salt, SCRYPT_KEYLEN)
    const expected = Buffer.from(hash, 'hex')
    return candidate.length === expected.length && crypto.timingSafeEqual(candidate, expected)
  } catch {
    return false
  }
}

export function randomToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString('hex')
}

export function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex')
}

export function parseCookies(header = '') {
  const cookies = {}
  for (const part of header.split(';')) {
    const index = part.indexOf('=')
    if (index === -1) continue
    const key = part.slice(0, index).trim()
    if (!key) continue
    cookies[key] = decodeURIComponent(part.slice(index + 1).trim())
  }
  return cookies
}

// Hosted dev previews are often embedded in a cross-site iframe. Such frames only send
// cookies marked SameSite=None; Secure. Apply that only outside production, and only for
// requests that come from the hosted preview hosts.
function isCrossSitePreview(req) {
  if (!req || config.isProduction) return false
  for (const value of [req.headers.origin, req.headers.referer]) {
    if (!value) continue
    try {
      const hostname = new URL(value).hostname
      if (/\.(freebuff\.site|style\.dev)$/.test(hostname)) return true
    } catch {
      // ignore malformed Origin/Referer
    }
  }
  return false
}

function cookiePolicy(req) {
  const preview = isCrossSitePreview(req)
  const sameSite = config.cookieSameSite || (preview ? 'None' : 'Lax')
  const secure = preview || config.cookieSecure || sameSite === 'None'
  return { sameSite, secure }
}

export function buildSessionCookie(token, maxAgeSeconds, req) {
  const { sameSite, secure } = cookiePolicy(req)
  const parts = [
    `${config.sessionCookie}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `SameSite=${sameSite}`,
    `Max-Age=${maxAgeSeconds}`,
  ]
  if (secure) parts.push('Secure')
  return parts.join('; ')
}

export function buildClearSessionCookie(req) {
  const { sameSite, secure } = cookiePolicy(req)
  const parts = [
    `${config.sessionCookie}=`,
    'Path=/',
    'HttpOnly',
    `SameSite=${sameSite}`,
    'Max-Age=0',
  ]
  if (secure) parts.push('Secure')
  return parts.join('; ')
}

export function createSession(db, userId, { ip = '', userAgent = '' } = {}) {
  const token = randomToken()
  const expiresAt = new Date(Date.now() + config.sessionTtlDays * 86400 * 1000).toISOString()
  db.prepare(
    'INSERT INTO sessions (token_hash, user_id, expires_at, created_at, ip, user_agent) VALUES (?, ?, ?, ?, ?, ?)',
  ).run(hashToken(token), userId, expiresAt, new Date().toISOString(), ip.slice(0, 100), userAgent.slice(0, 300))
  return { token, expiresAt }
}

export function getSessionUser(db, req) {
  const cookies = parseCookies(req.headers.cookie || '')
  const token = cookies[config.sessionCookie]
  if (!token) return null
  const tokenHash = hashToken(token)
  const row = db
    .prepare(
      `SELECT u.*, s.expires_at AS session_expires_at
       FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?`,
    )
    .get(tokenHash)
  if (!row) return null
  if (new Date(row.session_expires_at).getTime() < Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash)
    return null
  }
  if (row.status === 'suspended' || row.status === 'rejected') return null
  return row
}

export function destroySession(db, req) {
  const cookies = parseCookies(req.headers.cookie || '')
  const token = cookies[config.sessionCookie]
  if (token) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(token))
}

export function requireAuth(ctx) {
  if (!ctx.user) throw unauthorized()
  return ctx.user
}

export function requireRole(ctx, roles) {
  const user = requireAuth(ctx)
  const allowed = Array.isArray(roles) ? roles : [roles]
  if (!allowed.includes(user.role)) throw forbidden('Your account role cannot perform this action.')
  return user
}

// Simple in-memory fixed-window rate limiter. Good for a single server process.
const buckets = new Map()

export function rateLimit(key, limit, windowMs) {
  const now = Date.now()
  let bucket = buckets.get(key)
  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, resetAt: now + windowMs }
    buckets.set(key, bucket)
  }
  bucket.count += 1
  if (buckets.size > 10000) {
    for (const [k, b] of buckets) if (b.resetAt <= now) buckets.delete(k)
  }
  return bucket.count <= limit
}

export function resetRateLimits() {
  buckets.clear()
}
