import crypto from 'node:crypto'
import { config } from './config.js'
import { forbidden, unauthorized } from './errors.js'

const SCRYPT_KEYLEN = 64
// Current password hash parameters. Older hashes without parameters use Node's defaults.
const SCRYPT_PARAMS = { N: 32768, r: 8, p: 1, maxmem: 96 * 1024 * 1024 }

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex')
  const { N, r, p } = SCRYPT_PARAMS
  const hash = crypto
    .scryptSync(String(password), salt, SCRYPT_KEYLEN, { N, r, p, maxmem: SCRYPT_PARAMS.maxmem })
    .toString('hex')
  return `scrypt$${N}$${r}$${p}$${salt}$${hash}`
}

export function verifyPassword(password, stored) {
  try {
    const parts = String(stored).split('$')
    let candidate
    let expected
    if (parts[0] !== 'scrypt' || parts.length < 3) return false
    if (parts.length === 6) {
      const [, n, r, p, salt, hash] = parts
      const N = Number(n)
      const R = Number(r)
      const P = Number(p)
      if (!Number.isInteger(N) || !Number.isInteger(R) || !Number.isInteger(P)) return false
      candidate = crypto.scryptSync(String(password), salt, SCRYPT_KEYLEN, {
        N,
        r: R,
        p: P,
        maxmem: SCRYPT_PARAMS.maxmem,
      })
      expected = Buffer.from(hash, 'hex')
    } else {
      const [, salt, hash] = parts
      candidate = crypto.scryptSync(String(password), salt, SCRYPT_KEYLEN)
      expected = Buffer.from(hash, 'hex')
    }
    return candidate.length === expected.length && crypto.timingSafeEqual(candidate, expected)
  } catch {
    return false
  }
}

// Run the same hashing work when an account does not exist, so response time does not
// reveal which emails are registered.
let dummyHash = ''
export function burnPasswordCheck(password) {
  if (!dummyHash) dummyHash = hashPassword(crypto.randomBytes(12).toString('hex'))
  verifyPassword(password, dummyHash)
}

export function randomToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString('hex')
}

export function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex')
}

export function parseCookies(header = '') {
  const cookies = {}
  for (const part of String(header).split(';')) {
    const index = part.indexOf('=')
    if (index === -1) continue
    const key = part.slice(0, index).trim()
    if (!key) continue
    try {
      cookies[key] = decodeURIComponent(part.slice(index + 1).trim())
    } catch {
      // ignore malformed cookie value
    }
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
  const now = Date.now()
  const nowText = new Date(now).toISOString()
  const expiresAt = new Date(now + config.sessionTtlDays * 86400 * 1000).toISOString()
  // Cheap cleanup of expired sessions on each new login.
  db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(nowText)
  db.prepare(
    'INSERT INTO sessions (token_hash, user_id, expires_at, created_at, last_seen_at, ip, user_agent) VALUES (?, ?, ?, ?, ?, ?, ?)',
  ).run(
    hashToken(token),
    userId,
    expiresAt,
    nowText,
    nowText,
    String(ip).slice(0, 100),
    String(userAgent).slice(0, 300),
  )
  return { token, expiresAt }
}

export function getSessionUser(db, req) {
  const cookies = parseCookies(req.headers.cookie || '')
  const token = cookies[config.sessionCookie]
  if (!token) return null
  const tokenHash = hashToken(token)
  const row = db
    .prepare(
      `SELECT u.*, s.expires_at AS session_expires_at, s.last_seen_at AS session_last_seen_at
       FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?`,
    )
    .get(tokenHash)
  if (!row) return null
  const now = Date.now()
  if (new Date(row.session_expires_at).getTime() <= now) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash)
    return null
  }
  const idleMs = Number(config.sessionIdleHours || 0) * 3600 * 1000
  if (idleMs > 0) {
    const lastSeen = new Date(row.session_last_seen_at || row.session_expires_at).getTime()
    // If last_seen_at is missing, fall back to the session start time.
    const startFallback = new Date(row.session_expires_at).getTime() - config.sessionTtlDays * 86400 * 1000
    const activity = row.session_last_seen_at ? lastSeen : startFallback
    if (Number.isFinite(activity) && now - activity > idleMs) {
      db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash)
      return null
    }
    // Update activity at most once every 5 minutes to avoid a write on every request.
    if (!row.session_last_seen_at || now - lastSeen > 5 * 60 * 1000) {
      db.prepare('UPDATE sessions SET last_seen_at = ? WHERE token_hash = ?').run(new Date(now).toISOString(), tokenHash)
    }
  }
  if (row.status === 'suspended' || row.status === 'rejected') {
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(row.id)
    return null
  }
  return row
}

export function destroySession(db, req) {
  const cookies = parseCookies(req.headers.cookie || '')
  const token = cookies[config.sessionCookie]
  if (token) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(token))
}

export function destroyAllSessions(db, userId) {
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId)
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

// In-memory fixed-window rate limiter. Good for a single server process.
const buckets = new Map()

export function rateLimitStatus(key, limit, windowMs) {
  const now = Date.now()
  let bucket = buckets.get(key)
  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, resetAt: now + windowMs }
    buckets.set(key, bucket)
  }
  bucket.count += 1
  if (buckets.size > 20000) {
    for (const [k, b] of buckets) if (b.resetAt <= now) buckets.delete(k)
  }
  return {
    allowed: bucket.count <= limit,
    remaining: Math.max(0, limit - bucket.count),
    retryAfterSeconds: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
    justBlocked: bucket.count === limit + 1,
  }
}

export function rateLimit(key, limit, windowMs) {
  return rateLimitStatus(key, limit, windowMs).allowed
}

export function resetRateLimits() {
  buckets.clear()
}
