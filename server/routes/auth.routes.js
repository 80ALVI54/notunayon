import { nowIso } from '../db.js'
import {
  burnPasswordCheck,
  buildClearSessionCookie,
  buildSessionCookie,
  createSession,
  destroySession,
  hashPassword,
  hashToken,
  randomToken,
  rateLimitStatus,
  requireAuth,
  verifyPassword,
} from '../auth.js'
import { badRequest, conflict, forbidden, notFound, unauthorized } from '../errors.js'
import {
  requireEmail,
  requireEnum,
  requirePassword,
  requirePhone,
  requireString,
} from '../validate.js'
import { mapUser, notify } from '../utils.js'
import { clearLoginFailures, logSecurityEvent, loginLockRemaining, recordLoginFailure } from '../security.js'

const RATE = {
  // Per-account lockout and the IP failure counter stop brute force; the route limit
  // stops scripted floods from one address.
  login: { limit: 100, windowMs: 10 * 60 * 1000 },
  register: { limit: 30, windowMs: 60 * 60 * 1000 },
  sensitive: { limit: 20, windowMs: 60 * 60 * 1000 },
}

function publicUser(row) {
  return mapUser(row)
}

function devTokenPayload(ctx, token, kind) {
  if (!ctx.config.exposeDevTokens) return undefined
  return { kind, token }
}

function issueAuthToken(db, userId, kind, ttlMs) {
  // Only one unused token of each kind per account is valid at a time.
  db.prepare('UPDATE auth_tokens SET used_at = ? WHERE user_id = ? AND kind = ? AND used_at IS NULL').run(
    nowIso(),
    userId,
    kind,
  )
  db.prepare('DELETE FROM auth_tokens WHERE expires_at < ?').run(nowIso())
  const token = randomToken()
  db.prepare(
    'INSERT INTO auth_tokens (token_hash, user_id, kind, expires_at, created_at) VALUES (?, ?, ?, ?, ?)',
  ).run(hashToken(token), userId, kind, new Date(Date.now() + ttlMs).toISOString(), nowIso())
  return token
}

function findValidToken(db, token, kind) {
  const record = db
    .prepare('SELECT * FROM auth_tokens WHERE token_hash = ? AND kind = ?')
    .get(hashToken(token), kind)
  if (!record || record.used_at || new Date(record.expires_at).getTime() <= Date.now()) return null
  return record
}

function emailUnverified(ctx, user) {
  if (!ctx.config.requireEmailVerification || user.email_verified) return null
  return {
    status: 403,
    body: {
      error: 'Please verify your email address before logging in.',
      code: 'email_not_verified',
      details: { field: 'email' },
    },
  }
}

export function registerAuthRoutes(router) {
  router.post(
    '/api/auth/register',
    (ctx) => {
      const { db, body } = ctx
      const role = requireEnum(body.role, 'role', ['buyer', 'seller'])
      const name = requireString(body.name, 'Full name', { max: 120, multiline: false })
      const business = requireString(body.business ?? body.business_name, 'Business name', {
        optional: true,
        max: 160,
        multiline: false,
      })
      const email = requireEmail(body.email)
      const phone = requirePhone(body.phone)
      const password = requirePassword(body.password)
      const location = requireString(body.location, 'Location', { optional: true, max: 120, multiline: false })
      const industry = requireString(body.industry, 'Industry', { optional: true, max: 160, multiline: false })
      const materials = requireString(body.materials, 'Materials', { optional: true, max: 500 })

      const existing = db
        .prepare('SELECT id, email, phone FROM users WHERE email = ? COLLATE NOCASE OR phone = ?')
        .get(email, phone)
      if (existing) {
        const field = existing.email.toLowerCase() === email ? 'email' : 'phone'
        throw conflict(
          field === 'email' ? 'An account with this email already exists.' : 'An account with this phone number already exists.',
          { field },
        )
      }

      const status = role === 'seller' ? 'pending' : 'active'
      const now = nowIso()
      const info = db
        .prepare(
          `INSERT INTO users (role, name, business_name, email, phone, password_hash, location, industry, materials, status, email_verified, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
        )
        .run(role, name, business || name, email, phone, hashPassword(password), location, industry, materials, status, now, now)
      const userId = Number(info.lastInsertRowid)
      const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId)

      const verifyToken = issueAuthToken(db, userId, 'verify_email', 24 * 3600 * 1000)

      if (role === 'seller') {
        const admins = db.prepare("SELECT id FROM users WHERE role = 'admin'").all()
        for (const admin of admins) {
          notify(db, admin.id, 'seller_registration', 'New seller awaiting verification', `${business || name} registered and needs review.`, '/admin/verification')
        }
      }
      notify(db, userId, 'welcome', 'Welcome to Notunayon', 'Your account is ready.', role === 'seller' ? '/seller-dashboard' : '/buyer-dashboard')

      logSecurityEvent(db, { type: 'auth.register', userId, email, ip: ctx.ip, method: 'POST', path: '/api/auth/register', details: `role=${role}` })
      if (ctx.config.exposeDevTokens) {
        console.log(`[auth] email verification token for ${email}: ${verifyToken}`)
      }

      const session = createSession(db, userId, {
        ip: ctx.ip,
        userAgent: ctx.req.headers['user-agent'] || '',
      })
      return {
        status: 201,
        headers: {
          'Set-Cookie': buildSessionCookie(session.token, ctx.config.sessionTtlDays * 86400, ctx.req),
        },
        body: {
          user: publicUser(user),
          message:
            role === 'seller'
              ? 'Account created. Your seller profile is pending verification.'
              : 'Account created.',
          ...(ctx.config.exposeDevTokens ? { devTokens: [devTokenPayload(ctx, verifyToken, 'verify_email')] } : {}),
        },
      }
    },
    { rateLimit: RATE.register },
  )

  router.post(
    '/api/auth/login',
    (ctx) => {
      const { db, body } = ctx
      const identity = requireString(body.identity, 'Email or phone', { max: 254, multiline: false })
      if (typeof body.password !== 'string' || !body.password) {
        throw badRequest('Password is required.', { field: 'password' })
      }
      if (body.password.length > 200) throw badRequest('Password is too long.', { field: 'password' })
      const password = body.password

      const lockedFor = loginLockRemaining(identity, ctx.ip)
      if (lockedFor > 0) {
        logSecurityEvent(db, {
          type: 'auth.login.locked',
          severity: 'warning',
          email: identity,
          ip: ctx.ip,
          method: 'POST',
          path: '/api/auth/login',
          details: `retryAfter=${lockedFor}s`,
        })
        return {
          status: 429,
          headers: { 'Retry-After': String(Math.min(lockedFor, 900)) },
          body: { error: 'Too many failed login attempts. Try again later.' },
        }
      }

      const user = db
        .prepare('SELECT * FROM users WHERE email = ? COLLATE NOCASE OR phone = ?')
        .get(identity, identity)
      if (!user) {
        burnPasswordCheck(password)
        recordLoginFailure(identity, ctx.ip)
        logSecurityEvent(db, { type: 'auth.login.failed', severity: 'warning', email: identity, ip: ctx.ip, method: 'POST', path: '/api/auth/login', details: 'unknown account' })
        throw unauthorized('Email/phone or password is incorrect.')
      }
      if (!verifyPassword(password, user.password_hash)) {
        recordLoginFailure(identity, ctx.ip)
        logSecurityEvent(db, { type: 'auth.login.failed', severity: 'warning', userId: user.id, email: user.email, ip: ctx.ip, method: 'POST', path: '/api/auth/login', details: 'bad password' })
        throw unauthorized('Email/phone or password is incorrect.')
      }
      if (user.status === 'suspended') {
        logSecurityEvent(db, { type: 'auth.login.blocked', severity: 'warning', userId: user.id, email: user.email, ip: ctx.ip, method: 'POST', path: '/api/auth/login', details: 'suspended' })
        throw forbidden('This account is suspended. Contact support.')
      }
      if (user.status === 'rejected') {
        logSecurityEvent(db, { type: 'auth.login.blocked', severity: 'warning', userId: user.id, email: user.email, ip: ctx.ip, method: 'POST', path: '/api/auth/login', details: 'rejected' })
        throw forbidden('This account was not approved. Contact support.')
      }

      const unverified = emailUnverified(ctx, user)
      if (unverified) {
        logSecurityEvent(db, { type: 'auth.login.unverified', severity: 'warning', userId: user.id, email: user.email, ip: ctx.ip, method: 'POST', path: '/api/auth/login' })
        return unverified
      }

      clearLoginFailures(identity, ctx.ip)
      const session = createSession(db, user.id, {
        ip: ctx.ip,
        userAgent: ctx.req.headers['user-agent'] || '',
      })
      logSecurityEvent(db, { type: 'auth.login.success', userId: user.id, email: user.email, ip: ctx.ip, method: 'POST', path: '/api/auth/login', details: `role=${user.role}` })
      return {
        body: { user: publicUser(user) },
        headers: {
          'Set-Cookie': buildSessionCookie(session.token, ctx.config.sessionTtlDays * 86400, ctx.req),
        },
      }
    },
    { rateLimit: RATE.login },
  )

  router.post('/api/auth/logout', (ctx) => {
    if (ctx.user) {
      logSecurityEvent(ctx.db, { type: 'auth.logout', userId: ctx.user.id, ip: ctx.ip, method: 'POST', path: '/api/auth/logout' })
    }
    destroySession(ctx.db, ctx.req)
    return { status: 204, headers: { 'Set-Cookie': buildClearSessionCookie(ctx.req) } }
  })

  router.get('/api/auth/me', (ctx) => ({
    body: { user: publicUser(ctx.user) },
  }))

  router.patch('/api/auth/profile', (ctx) => {
    const user = requireAuth(ctx)
    const { db, body } = ctx
    const next = {
      name: body.name !== undefined ? requireString(body.name, 'Full name', { max: 120, multiline: false }) : user.name,
      business_name:
        body.business !== undefined || body.business_name !== undefined
          ? requireString(body.business ?? body.business_name, 'Business name', { optional: true, max: 160, multiline: false })
          : user.business_name,
      phone: body.phone !== undefined ? requirePhone(body.phone) : user.phone,
      location:
        body.location !== undefined
          ? requireString(body.location, 'Location', { optional: true, max: 120, multiline: false })
          : user.location,
      industry:
        body.industry !== undefined || body.businessType !== undefined
          ? requireString(body.industry ?? body.businessType, 'Business type', { optional: true, max: 160, multiline: false })
          : user.industry,
      materials:
        body.materials !== undefined
          ? requireString(body.materials, 'Materials', { optional: true, max: 500 })
          : user.materials,
    }
    if (next.phone !== user.phone) {
      const clash = db.prepare('SELECT id FROM users WHERE phone = ? AND id != ?').get(next.phone, user.id)
      if (clash) throw conflict('This phone number is already used by another account.', { field: 'phone' })
    }
    db.prepare(
      `UPDATE users SET name = ?, business_name = ?, phone = ?, location = ?, industry = ?, materials = ?, updated_at = ? WHERE id = ?`,
    ).run(next.name, next.business_name, next.phone, next.location, next.industry, next.materials, nowIso(), user.id)
    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id)
    return { body: { user: publicUser(updated), message: 'Profile updated.' } }
  })

  router.post(
    '/api/auth/forgot-password',
    (ctx) => {
      const { db, body } = ctx
      const email = requireEmail(body.email)
      const generic = { message: 'If that email is registered, a password reset link has been sent.' }
      // Per-email throttle: silently stop after 5 requests in 15 minutes.
      const perEmail = rateLimitStatus(`reset:${email}`, 5, 15 * 60 * 1000)
      const user = db.prepare('SELECT * FROM users WHERE email = ? COLLATE NOCASE').get(email)
      if (!user || !perEmail.allowed || user.status === 'suspended' || user.status === 'rejected') {
        return { body: generic }
      }
      const token = issueAuthToken(db, user.id, 'password_reset', 3600 * 1000)
      logSecurityEvent(db, { type: 'auth.password_reset.requested', userId: user.id, email, ip: ctx.ip, method: 'POST', path: '/api/auth/forgot-password' })
      // The token is only printed in local development. In production send it by email
      // through an email provider; never write live reset tokens to production logs.
      if (ctx.config.exposeDevTokens) {
        console.log(`[auth] password reset token for ${email}: ${token}`)
      } else {
        console.log(`[auth] password reset requested for ${email} (token expires in 1 hour)`)
      }
      return {
        body: {
          ...generic,
          ...(ctx.config.exposeDevTokens ? { devTokens: [devTokenPayload(ctx, token, 'password_reset')] } : {}),
        },
      }
    },
    { rateLimit: RATE.sensitive },
  )

  router.post(
    '/api/auth/reset-password',
    (ctx) => {
      const { db, body } = ctx
      const token = requireString(body.token, 'Reset token', { max: 200, multiline: false })
      const password = requirePassword(body.password)
      const record = findValidToken(db, token, 'password_reset')
      if (!record) throw badRequest('This reset link is invalid or has expired.')
      const now = nowIso()
      db.prepare("UPDATE auth_tokens SET used_at = ? WHERE user_id = ? AND kind = 'password_reset' AND used_at IS NULL").run(
        now,
        record.user_id,
      )
      db.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?').run(
        hashPassword(password),
        now,
        record.user_id,
      )
      // A password reset ends every existing session for that account.
      db.prepare('DELETE FROM sessions WHERE user_id = ?').run(record.user_id)
      clearLoginFailures(String(record.user_id), ctx.ip)
      logSecurityEvent(db, { type: 'auth.password_reset.completed', userId: record.user_id, ip: ctx.ip, method: 'POST', path: '/api/auth/reset-password' })
      return { body: { message: 'Password updated. You can log in now.' } }
    },
    { rateLimit: RATE.sensitive },
  )

  router.post(
    '/api/auth/verify-email',
    (ctx) => {
      const { db, body } = ctx
      const token = requireString(body.token, 'Verification token', { max: 200, multiline: false })
      const record = findValidToken(db, token, 'verify_email')
      if (!record) throw badRequest('This verification link is invalid or has expired.')
      const now = nowIso()
      db.prepare('UPDATE users SET email_verified = 1, updated_at = ? WHERE id = ?').run(now, record.user_id)
      db.prepare('UPDATE auth_tokens SET used_at = ? WHERE user_id = ? AND kind = ? AND used_at IS NULL').run(
        now,
        record.user_id,
        'verify_email',
      )
      notify(db, record.user_id, 'email_verified', 'Email verified', 'Your email address is now verified.', '/')
      logSecurityEvent(db, { type: 'auth.email_verified', userId: record.user_id, ip: ctx.ip, method: 'POST', path: '/api/auth/verify-email' })
      return { body: { message: 'Email verified.' } }
    },
    { rateLimit: RATE.sensitive },
  )

  router.post(
    '/api/auth/resend-verification',
    (ctx) => {
      // Logged-in users resend for their own account. Logged-out users can ask by email;
      // the reply is always the same so it does not reveal which emails exist.
      let user = ctx.user || null
      if (!user) {
        const email = requireEmail(ctx.body.email)
        const perEmail = rateLimitStatus(`verify:${email}`, 3, 15 * 60 * 1000)
        if (!perEmail.allowed) return { body: { message: 'If that account needs verification, a new link has been sent.' } }
        user = ctx.db.prepare('SELECT * FROM users WHERE email = ? COLLATE NOCASE').get(email) || null
      }
      if (!user || user.email_verified || ['suspended', 'rejected'].includes(user.status)) {
        return { body: { message: 'If that account needs verification, a new link has been sent.' } }
      }
      const token = issueAuthToken(ctx.db, user.id, 'verify_email', 24 * 3600 * 1000)
      logSecurityEvent(ctx.db, { type: 'auth.email_verify_resent', userId: user.id, email: user.email, ip: ctx.ip, method: 'POST', path: '/api/auth/resend-verification' })
      if (ctx.config.exposeDevTokens) console.log(`[auth] email verification token for ${user.email}: ${token}`)
      return {
        body: {
          message: 'If that account needs verification, a new link has been sent.',
          ...(ctx.config.exposeDevTokens ? { devTokens: [devTokenPayload(ctx, token, 'verify_email')] } : {}),
        },
      }
    },
    { rateLimit: RATE.sensitive, userRateLimit: { limit: 5, windowMs: 60 * 60 * 1000 } },
  )
}

export { publicUser, notFound }
