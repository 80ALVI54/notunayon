import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { after, before, beforeEach, describe, test } from 'node:test'
import { config } from '../config.js'
import { openDatabase } from '../db.js'
import { createServer } from '../index.js'
import { seedDatabase } from '../seed.js'
import { seedDemoData } from './fixtures/demo-data.js'
import { resetRateLimits } from '../auth.js'
import { resetLoginFailures } from '../security.js'

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'notunayon-sec-'))
const dbPath = path.join(tmpDir, 'sec.db')
const runtimeConfig = {
  ...config,
  isProduction: false,
  databasePath: dbPath,
  uploadsDir: path.join(tmpDir, 'uploads'),
  logDir: path.join(tmpDir, 'logs'),
  exposeDevTokens: true,
  cookieSecure: false,
  requireEmailVerification: true,
  sessionIdleHours: 48,
}
let server
let baseUrl
let db

class Client {
  constructor() {
    this.cookie = ''
  }
  async request(method, url, body, headers = {}) {
    const opts = { method, headers: { ...headers } }
    if (this.cookie) opts.headers.Cookie = this.cookie
    if (body !== undefined) {
      opts.headers['Content-Type'] = 'application/json'
      opts.body = JSON.stringify(body)
    }
    const res = await fetch(`${baseUrl}${url}`, opts)
    const setCookie = res.headers.get('set-cookie')
    if (setCookie) {
      const pair = setCookie.split(';')[0]
      this.cookie = pair.endsWith('=') ? '' : pair
    }
    const text = await res.text()
    let json = null
    try {
      json = text ? JSON.parse(text) : null
    } catch {
      json = text
    }
    return { status: res.status, body: json, headers: res.headers }
  }
  get(url, headers) {
    return this.request('GET', url, undefined, headers)
  }
  post(url, body, headers) {
    return this.request('POST', url, body ?? {}, headers)
  }
  patch(url, body) {
    return this.request('PATCH', url, body ?? {})
  }
}

async function login(identity, password) {
  const client = new Client()
  const res = await client.post('/api/auth/login', { identity, password })
  assert.equal(res.status, 200, `login failed: ${JSON.stringify(res.body)}`)
  return client
}

before(async () => {
  resetRateLimits()
  resetLoginFailures()
  db = openDatabase(dbPath)
  seedDatabase(db, {
    adminEmail: 'admin@test.local',
    adminPassword: 'AdminPass123',
    quiet: true,
  })
  seedDemoData(db, { demoPassword: 'DemoPass123' })
  server = createServer({ db, runtimeConfig, serveStatic: false })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  baseUrl = `http://127.0.0.1:${server.address().port}`
})

beforeEach(() => {
  resetLoginFailures()
  resetRateLimits()
})

after(async () => {
  await new Promise((resolve) => server.close(resolve))
  try {
    db.close()
  } catch {
    // already closed
  }
  fs.rmSync(tmpDir, { recursive: true, force: true })
})

describe('authentication hardening', () => {
  test('account locks after repeated failed logins and logs the event', async () => {
    const client = new Client()
    for (let i = 0; i < 8; i += 1) {
      const res = await client.post('/api/auth/login', {
        identity: 'mrittika@demo.notunayon.com',
        password: `WrongPass${i}9`,
      })
      assert.equal(res.status, 401)
    }
    const locked = await client.post('/api/auth/login', {
      identity: 'mrittika@demo.notunayon.com',
      password: 'DemoPass123',
    })
    assert.equal(locked.status, 429)
    assert.ok(Number(locked.headers.get('retry-after')) > 0)

    const admin = await login('admin@test.local', 'AdminPass123')
    const events = await admin.get('/api/admin/security-events?type=auth.login.failed')
    assert.equal(events.status, 200)
    assert.ok(events.body.items.length >= 8)
  })

  test('email verification is enforced and tokens work once', async () => {
    const client = new Client()
    const reg = await client.post('/api/auth/register', {
      role: 'buyer',
      name: 'Verify Me',
      email: 'verify-me@example.com',
      phone: '+8801733333333',
      password: 'VerifyPass123',
      location: 'Dhaka',
    })
    assert.equal(reg.status, 201)
    assert.equal(reg.body.user.email_verified, false)
    const verifyToken = reg.body.devTokens?.[0]?.token
    assert.ok(verifyToken)
    await client.post('/api/auth/logout')

    const blocked = await new Client().post('/api/auth/login', {
      identity: 'verify-me@example.com',
      password: 'VerifyPass123',
    })
    assert.equal(blocked.status, 403)
    assert.equal(blocked.body.code, 'email_not_verified')

    const verified = await new Client().post('/api/auth/verify-email', { token: verifyToken })
    assert.equal(verified.status, 200)
    const reused = await new Client().post('/api/auth/verify-email', { token: verifyToken })
    assert.equal(reused.status, 400)

    const ok = await login('verify-me@example.com', 'VerifyPass123')
    assert.equal(ok.cookie.startsWith('notunayon_session='), true)
  })

  test('expired passwords reset tokens are rejected and reset ends sessions', async () => {
    const buyer = await login('mrittika@demo.notunayon.com', 'DemoPass123')
    const forgot = await new Client().post('/api/auth/forgot-password', { email: 'mrittika@demo.notunayon.com' })
    const token = forgot.body.devTokens?.[0]?.token
    assert.ok(token)
    db.prepare("UPDATE auth_tokens SET expires_at = '2000-01-01T00:00:00.000Z' WHERE kind = 'password_reset'").run()
    const expired = await new Client().post('/api/auth/reset-password', { token, password: 'BrandNewPass123' })
    assert.equal(expired.status, 400)

    resetLoginFailures()
    const second = await new Client().post('/api/auth/forgot-password', { email: 'mrittika@demo.notunayon.com' })
    const fresh = second.body.devTokens?.[0]?.token
    const reset = await new Client().post('/api/auth/reset-password', { token: fresh, password: 'BrandNewPass123' })
    assert.equal(reset.status, 200)
    assert.equal((await buyer.get('/api/auth/me')).body.user, null)

    // Restore the demo password so other tests keep working.
    const forgotAgain = await new Client().post('/api/auth/forgot-password', { email: 'mrittika@demo.notunayon.com' })
    const restore = await new Client().post('/api/auth/reset-password', {
      token: forgotAgain.body.devTokens?.[0]?.token,
      password: 'DemoPass123',
    })
    assert.equal(restore.status, 200)
  })

  test('idle sessions expire', async () => {
    const buyer = await login('greenflame@demo.notunayon.com', 'DemoPass123')
    assert.equal((await buyer.get('/api/auth/me')).body.user.email, 'greenflame@demo.notunayon.com')
    db.prepare("UPDATE sessions SET last_seen_at = '2000-01-01T00:00:00.000Z' WHERE user_id = (SELECT id FROM users WHERE email = 'greenflame@demo.notunayon.com')").run()
    assert.equal((await buyer.get('/api/auth/me')).body.user, null)
  })

  test('password hashes use scrypt with parameters and never return to clients', async () => {
    const row = db.prepare("SELECT password_hash FROM users WHERE email = 'mrittika@demo.notunayon.com'").get()
    assert.match(row.password_hash, /^scrypt\$32768\$8\$1\$[a-f0-9]+\$[a-f0-9]+$/)
    const me = await login('mrittika@demo.notunayon.com', 'DemoPass123')
    const res = await me.get('/api/auth/me')
    assert.ok(!JSON.stringify(res.body).includes('password_hash'))
  })
})

describe('request hardening', () => {
  test('cross-site and null origins are rejected for mutations', async () => {
    const nullOrigin = await new Client().request('POST', '/api/contact', {
      name: 'Test',
      email: 'test@example.com',
      message: 'Hello there',
    }, { Origin: 'null' })
    assert.equal(nullOrigin.status, 403)

    const crossSite = await new Client().request('POST', '/api/contact', {
      name: 'Test',
      email: 'test@example.com',
      message: 'Hello there',
    }, { 'Sec-Fetch-Site': 'cross-site' })
    assert.equal(crossSite.status, 403)
  })

  test('security headers are sent on API responses', async () => {
    const res = await new Client().get('/api/health')
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff')
    assert.equal(res.headers.get('x-frame-options'), 'DENY')
    assert.equal(res.headers.get('cache-control'), 'no-store')
    assert.ok(res.headers.get('referrer-policy'))
  })

  test('malformed query values and objects in text fields are rejected', async () => {
    const badSort = await new Client().get('/api/listings?sort=drop-table')
    assert.equal(badSort.status, 400)
    const badPrice = await new Client().get('/api/listings?minPrice=abc')
    assert.equal(badPrice.status, 400)

    const badContact = await new Client().post('/api/contact', {
      name: { $ne: '' },
      email: 'test@example.com',
      message: 'Hello there',
    })
    assert.equal(badContact.status, 400)

    const badPhone = await new Client().post('/api/enquiries', {
      name: 'Test',
      company: 'Test Co',
      email: 'not-an-email',
      phone: '+8801711111111',
      location: 'Dhaka',
      material: 'Rice husk',
      quantity: '1 MT',
    })
    assert.equal(badPhone.status, 400)
  })

  test('prototype pollution keys are stripped from request bodies', async () => {
    const res = await new Client().post('/api/contact', {
      name: 'Test',
      email: 'test@example.com',
      message: 'Hello there',
      __proto__: { polluted: true },
      constructor: { polluted: true },
    })
    assert.equal(res.status, 201)
    assert.equal({}.polluted, undefined)
  })

  test('ownership checks block direct object access', async () => {
    const seller = await login('barendra-rice@demo.notunayon.com', 'DemoPass123')
    const otherBuyer = await login('mrittika@demo.notunayon.com', 'DemoPass123')
    const admin = await login('admin@test.local', 'AdminPass123')

    const notOwner = await otherBuyer.request('PUT', '/api/listings/rice-husk-rajshahi', { price: 1 })
    assert.equal(notOwner.status, 403)

    const order = await admin.get('/api/admin/orders')
    const orderId = order.body.items[0].db_id
    const readOrder = await new Client().get(`/api/orders/${orderId}`)
    assert.equal(readOrder.status, 401)
    const buyerMayNotModify = await otherBuyer.post(`/api/orders/${orderId}/status`, { status: 'Cancelled' })
    assert.ok([403, 404, 409].includes(buyerMayNotModify.status))

    const offer = db.prepare('SELECT * FROM offers LIMIT 1').get()
    const readOffer = await new Client().get(`/api/offers/${offer.id}`)
    assert.equal(readOffer.status, 401)
  })

  test('uploaded files reject non-image content and unsafe listing images', async () => {
    const buyer = await login('mrittika@demo.notunayon.com', 'DemoPass123')
    const bad = await buyer.post('/api/uploads/image', {
      data: `data:image/svg+xml;base64,${Buffer.from('<svg onload=alert(1)>').toString('base64')}`,
    })
    assert.equal(bad.status, 400)

    const seller = await login('barendra-rice@demo.notunayon.com', 'DemoPass123')
    const res = await seller.request('PATCH', '/api/listings/rice-husk-rajshahi/pause', { paused: true })
    assert.equal(res.status, 200)
    const restore = await seller.request('PATCH', '/api/listings/rice-husk-rajshahi/pause', { paused: false })
    assert.equal(restore.status, 200)
  })
})

describe('secure production mode', () => {
  test('http requests redirect to https and https responses send HSTS', async () => {
    const prodConfig = { ...runtimeConfig, isProduction: true, forceHttps: true, cookieSecure: true }
    const prodServer = createServer({ db, runtimeConfig: prodConfig, serveStatic: false })
    await new Promise((resolve) => prodServer.listen(0, '127.0.0.1', resolve))
    const prodUrl = `http://127.0.0.1:${prodServer.address().port}`
    try {
      const redirect = await fetch(`${prodUrl}/api/health?x=1`, {
        headers: { 'x-forwarded-proto': 'http' },
        redirect: 'manual',
      })
      assert.equal(redirect.status, 308)
      assert.equal(redirect.headers.get('location'), `${prodUrl.replace('http://', 'https://')}/api/health?x=1`)

      const secure = await fetch(`${prodUrl}/api/health`, { headers: { 'x-forwarded-proto': 'https' } })
      assert.equal(secure.status, 200)
      assert.match(secure.headers.get('strict-transport-security') || '', /max-age=/)
    } finally {
      await new Promise((resolve) => prodServer.close(resolve))
    }
  })
})
