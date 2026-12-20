import { nowIso } from '../db.js'
import {
  buildClearSessionCookie,
  buildSessionCookie,
  createSession,
  destroySession,
  hashPassword,
  hashToken,
  randomToken,
  requireAuth,
  verifyPassword,
} from '../auth.js'
import { badRequest, conflict, forbidden, notFound, tooMany, unauthorized } from '../errors.js'
import {
  requireEmail,
  requireEnum,
  requirePassword,
  requirePhone,
  requireString,
} from '../validate.js'
import { mapUser, notify } from '../utils.js'

const RATE = {
  login: { limit: 40, windowMs: 10 * 60 * 1000 },
  register: { limit: 40, windowMs: 60 * 60 * 1000 },
  sensitive: { limit: 30, windowMs: 60 * 60 * 1000 },
}

function publicUser(row) {
  return mapUser(row)
}

function devTokenPayload(ctx, token, kind) {
  if (!ctx.config.exposeDevTokens) return undefined
  return { kind, token }
}

export function registerAuthRoutes(router) {
  router.post(
    '/api/auth/register',
    (ctx) => {
      const { db, body } = ctx
      const role = requireEnum(body.role, 'role', ['buyer', 'seller'])
      const name = requireString(body.name, 'Full name', { max: 120 })
      const business = requireString(body.business ?? body.business_name, 'Business name', {
        optional: true,
        max: 160,
      })
      const email = requireEmail(body.email)
      const phone = requirePhone(body.phone)
      const password = requirePassword(body.password)
      const location = requireString(body.location, 'Location', { optional: true, max: 120 })
      const industry = requireString(body.industry, 'Industry', { optional: true, max: 160 })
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

      const verifyToken = randomToken()
      db.prepare(
        'INSERT INTO auth_tokens (token_hash, user_id, kind, expires_at, created_at) VALUES (?, ?, ?, ?, ?)',
      ).run(hashToken(verifyToken), userId, 'verify_email', new Date(Date.now() + 24 * 3600 * 1000).toISOString(), now)

      if (role === 'seller') {
        const admins = db.prepare("SELECT id FROM users WHERE role = 'admin'").all()
        for (const admin of admins) {
          notify(db, admin.id, 'seller_registration', 'New seller awaiting verification', `${business || name} registered and needs review.`, '/admin/verification')
        }
      }
      notify(db, userId, 'welcome', 'Welcome to Notunayon', 'Your account is ready.', role === 'seller' ? '/seller-dashboard' : '/buyer-dashboard')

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
      const identity = requireString(body.identity, 'Email or phone', { max: 254 })
      const password = String(body.password ?? '')
      if (!password) throw badRequest('Password is required.', { field: 'password' })

      const user = db
        .prepare('SELECT * FROM users WHERE email = ? COLLATE NOCASE OR phone = ?')
        .get(identity, identity)
      if (!user || !verifyPassword(password, user.password_hash)) {
        throw unauthorized('Email/phone or password is incorrect.')
      }
      if (user.status === 'suspended') throw forbidden('This account is suspended. Contact support.')
      if (user.status === 'rejected') throw forbidden('This account was not approved. Contact support.')

      const session = createSession(db, user.id, {
        ip: ctx.ip,
        userAgent: ctx.req.headers['user-agent'] || '',
      })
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
      name: body.name !== undefined ? requireString(body.name, 'Full name', { max: 120 }) : user.name,
      business_name:
        body.business !== undefined || body.business_name !== undefined
          ? requireString(body.business ?? body.business_name, 'Business name', { optional: true, max: 160 })
          : user.business_name,
      phone: body.phone !== undefined ? requirePhone(body.phone) : user.phone,
      location: body.location !== undefined ? requireString(body.location, 'Location', { optional: true, max: 120 }) : user.location,
      industry:
        body.industry !== undefined || body.businessType !== undefined
          ? requireString(body.industry ?? body.businessType, 'Business type', { optional: true, max: 160 })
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
      const user = db.prepare('SELECT * FROM users WHERE email = ? COLLATE NOCASE').get(email)
      let token
      if (user) {
        token = randomToken()
        db.prepare(
          'INSERT INTO auth_tokens (token_hash, user_id, kind, expires_at, created_at) VALUES (?, ?, ?, ?, ?)',
        ).run(hashToken(token), user.id, 'password_reset', new Date(Date.now() + 3600 * 1000).toISOString(), nowIso())
        console.log(`[auth] password reset token for ${email}: ${token}`)
      }
      return {
        body: {
          message: 'If that email is registered, a password reset link has been sent.',
          ...(ctx.config.exposeDevTokens && token ? { devTokens: [devTokenPayload(ctx, token, 'password_reset')] } : {}),
        },
      }
    },
    { rateLimit: RATE.sensitive },
  )

  router.post(
    '/api/auth/reset-password',
    (ctx) => {
      const { db, body } = ctx
      const token = requireString(body.token, 'Reset token', { max: 200 })
      const password = requirePassword(body.password)
      const record = db
        .prepare("SELECT * FROM auth_tokens WHERE token_hash = ? AND kind = 'password_reset'")
        .get(hashToken(token))
      if (!record || record.used_at || new Date(record.expires_at).getTime() < Date.now()) {
        throw badRequest('This reset link is invalid or has expired.')
      }
      db.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?').run(
        hashPassword(password),
        nowIso(),
        record.user_id,
      )
      db.prepare('UPDATE auth_tokens SET used_at = ? WHERE token_hash = ?').run(nowIso(), record.token_hash)
      db.prepare('DELETE FROM sessions WHERE user_id = ?').run(record.user_id)
      return { body: { message: 'Password updated. You can log in now.' } }
    },
    { rateLimit: RATE.sensitive },
  )

  router.post(
    '/api/auth/verify-email',
    (ctx) => {
      const { db, body } = ctx
      const token = requireString(body.token, 'Verification token', { max: 200 })
      const record = db
        .prepare("SELECT * FROM auth_tokens WHERE token_hash = ? AND kind = 'verify_email'")
        .get(hashToken(token))
      if (!record || record.used_at || new Date(record.expires_at).getTime() < Date.now()) {
        throw badRequest('This verification link is invalid or has expired.')
      }
      db.prepare('UPDATE users SET email_verified = 1, updated_at = ? WHERE id = ?').run(nowIso(), record.user_id)
      db.prepare('UPDATE auth_tokens SET used_at = ? WHERE token_hash = ?').run(nowIso(), record.token_hash)
      return { body: { message: 'Email verified.' } }
    },
    { rateLimit: RATE.sensitive },
  )

  router.post(
    '/api/auth/resend-verification',
    (ctx) => {
      const user = requireAuth(ctx)
      if (user.email_verified) throw badRequest('Email is already verified.')
      const token = randomToken()
      ctx.db
        .prepare('INSERT INTO auth_tokens (token_hash, user_id, kind, expires_at, created_at) VALUES (?, ?, ?, ?, ?)')
        .run(hashToken(token), user.id, 'verify_email', new Date(Date.now() + 24 * 3600 * 1000).toISOString(), nowIso())
      console.log(`[auth] email verification token for ${user.email}: ${token}`)
      return {
        body: {
          message: 'Verification email sent.',
          ...(ctx.config.exposeDevTokens ? { devTokens: [devTokenPayload(ctx, token, 'verify_email')] } : {}),
        },
      }
    },
    { rateLimit: RATE.sensitive },
  )
}

export { publicUser, notFound }
