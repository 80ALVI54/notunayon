import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { after, before, describe, test } from 'node:test'
import { config } from '../config.js'
import { openDatabase } from '../db.js'
import { createServer } from '../index.js'
import { seedDatabase } from '../seed.js'
import { seedDemoData } from './fixtures/demo-data.js'
import { resetRateLimits } from '../auth.js'

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'notunayon-test-'))
const dbPath = path.join(tmpDir, 'test.db')
const uploadsDir = path.join(tmpDir, 'uploads')

const runtimeConfig = { ...config, databasePath: dbPath, uploadsDir, exposeDevTokens: true, cookieSecure: false }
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
    return { status: res.status, body: json }
  }
  get(url) {
    return this.request('GET', url)
  }
  post(url, body) {
    return this.request('POST', url, body ?? {})
  }
  put(url, body) {
    return this.request('PUT', url, body ?? {})
  }
  patch(url, body) {
    return this.request('PATCH', url, body ?? {})
  }
  delete(url) {
    return this.request('DELETE', url)
  }
}

async function login(identity, password) {
  const client = new Client()
  const res = await client.post('/api/auth/login', { identity, password })
  assert.equal(res.status, 200, `login failed for ${identity}: ${JSON.stringify(res.body)}`)
  return client
}

const DEMO_PASSWORD = 'DemoPass123'
const state = {}

before(async () => {
  resetRateLimits()
  db = openDatabase(dbPath)
  seedDatabase(db, {
    adminEmail: 'admin@test.local',
    adminPassword: 'AdminPass123',
    adminName: 'Test Admin',
    quiet: true,
  })
  seedDemoData(db, { demoPassword: DEMO_PASSWORD })
  server = createServer({ db, runtimeConfig, serveStatic: false })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const address = server.address()
  baseUrl = `http://127.0.0.1:${address.port}`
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

describe('public marketplace', () => {
  test('health check and categories', async () => {
    const client = new Client()
    const health = await client.get('/api/health')
    assert.equal(health.status, 200)
    assert.equal(health.body.ok, true)
    const categories = await client.get('/api/categories')
    assert.equal(categories.status, 200)
    assert.equal(categories.body.items.length, 6)
    assert.ok(categories.body.items.some((c) => c.name === 'Rice by-products'))
  })

  test('listings support pagination, filters, sorting and smart search', async () => {
    const client = new Client()
    const page = await client.get('/api/listings?page=1&pageSize=5')
    assert.equal(page.status, 200)
    assert.equal(page.body.items.length, 5)
    assert.equal(page.body.total, 14)
    assert.equal(page.body.totalPages, 3)

    const filtered = await client.get('/api/listings?category=Crop%20residues&location=Jashore')
    assert.equal(filtered.status, 200)
    assert.ok(filtered.body.items.length >= 1)
    assert.ok(filtered.body.items.every((l) => l.category === 'Crop residues' && l.location === 'Jashore'))

    const sorted = await client.get('/api/listings?sort=price-low&pageSize=50')
    for (let i = 1; i < sorted.body.items.length; i += 1) {
      assert.ok(sorted.body.items[i].price >= sorted.body.items[i - 1].price)
    }

    const smart = await client.get('/api/listings?q=Rice%20husk%20near%20Rajshahi')
    assert.equal(smart.status, 200)
    assert.ok(smart.body.items.length >= 1)
    assert.ok(smart.body.items.every((l) => l.location === 'Rajshahi'))

    const quantity = await client.get('/api/listings?q=5%20tonnes')
    assert.equal(quantity.status, 200)
    assert.ok(quantity.body.items.every((l) => l.quantity_kg >= 5000))

    const badPagination = await client.get('/api/listings?page=-3&pageSize=9999')
    assert.equal(badPagination.status, 200)
    assert.ok(badPagination.body.pageSize <= 200)
  })

  test('listing detail records a view and hides paused listings from the public', async () => {
    const client = new Client()
    const before = await client.get('/api/listings/rice-husk-rajshahi')
    assert.equal(before.status, 200)
    assert.equal(before.body.listing.id, 'rice-husk-rajshahi')
    assert.ok(before.body.seller.verified)
    const second = await client.get('/api/listings/rice-husk-rajshahi')
    assert.equal(second.body.listing.views, before.body.listing.views + 1)
    const missing = await client.get('/api/listings/does-not-exist')
    assert.equal(missing.status, 404)
  })
})

describe('authentication and accounts', () => {
  test('registration validates input and rejects duplicates', async () => {
    const client = new Client()
    const weak = await client.post('/api/auth/register', {
      role: 'buyer',
      name: 'Weak User',
      email: 'weak@example.com',
      phone: '+8801711111111',
      password: 'short',
    })
    assert.equal(weak.status, 400)

    const badRole = await client.post('/api/auth/register', {
      role: 'admin',
      name: 'Bad Role',
      email: 'badrole@example.com',
      phone: '+8801711111112',
      password: 'StrongPass123',
    })
    assert.equal(badRole.status, 400)

    const ok = await client.post('/api/auth/register', {
      role: 'buyer',
      name: 'Test Buyer',
      email: 'test-buyer@example.com',
      phone: '+8801711111113',
      password: 'StrongPass123',
      location: 'Dhaka',
      business: 'Test Buyer Co',
    })
    assert.equal(ok.status, 201)
    assert.equal(ok.body.user.role, 'buyer')
    assert.equal(ok.body.user.email, 'test-buyer@example.com')
    assert.ok(!('password_hash' in ok.body.user))
    state.newBuyer = ok.body.user

    const dup = await new Client().post('/api/auth/register', {
      role: 'buyer',
      name: 'Duplicate',
      email: 'TEST-BUYER@example.com',
      phone: '+8801711111114',
      password: 'StrongPass123',
    })
    assert.equal(dup.status, 409)

    const me = await client.get('/api/auth/me')
    assert.equal(me.status, 200)
    assert.equal(me.body.user.id, state.newBuyer.id)
  })

  test('login, wrong password, logout, and protected routes', async () => {
    const anon = new Client()
    const wrong = await anon.post('/api/auth/login', { identity: 'test-buyer@example.com', password: 'WrongPass123' })
    assert.equal(wrong.status, 401)
    assert.ok(!JSON.stringify(wrong.body).includes('scrypt'))

    const meAnon = await anon.get('/api/auth/me')
    assert.equal(meAnon.status, 200)
    assert.equal(meAnon.body.user, null)

    const protectedRes = await anon.get('/api/listings/mine')
    assert.equal(protectedRes.status, 401)

    const buyer = await login('test-buyer@example.com', 'StrongPass123')
    const updated = await buyer.patch('/api/auth/profile', { name: 'Test Buyer Updated', location: 'Gazipur' })
    assert.equal(updated.status, 200)
    assert.equal(updated.body.user.name, 'Test Buyer Updated')
    assert.equal(updated.body.user.location, 'Gazipur')

    const out = await buyer.post('/api/auth/logout')
    assert.equal(out.status, 204)
    const afterLogout = await buyer.get('/api/listings/mine')
    assert.equal(afterLogout.status, 401)
  })

  test('password reset flow with hashed tokens', async () => {
    const client = new Client()
    const forgot = await client.post('/api/auth/forgot-password', { email: 'test-buyer@example.com' })
    assert.equal(forgot.status, 200)
    const token = forgot.body.devTokens?.[0]?.token
    assert.ok(token)
    const unknown = await client.post('/api/auth/forgot-password', { email: 'nobody@example.com' })
    assert.equal(unknown.status, 200)
    assert.equal(unknown.body.devTokens, undefined)

    const reset = await client.post('/api/auth/reset-password', { token, password: 'NewStrongPass123' })
    assert.equal(reset.status, 200)
    const reused = await client.post('/api/auth/reset-password', { token, password: 'AnotherPass123' })
    assert.equal(reused.status, 400)
    const oldLogin = await client.post('/api/auth/login', { identity: 'test-buyer@example.com', password: 'StrongPass123' })
    assert.equal(oldLogin.status, 401)
    const newLogin = await client.post('/api/auth/login', { identity: 'test-buyer@example.com', password: 'NewStrongPass123' })
    assert.equal(newLogin.status, 200)
  })
})

describe('supplier workflow and listing CRUD', () => {
  test('new seller is pending and cannot publish until approved', async () => {
    const seller = new Client()
    const reg = await seller.post('/api/auth/register', {
      role: 'seller',
      name: 'New Farm Owner',
      business: 'New Farm',
      email: 'new-seller@example.com',
      phone: '+8801722222222',
      password: 'SellerPass123',
      location: 'Rangpur',
      industry: 'Farming',
    })
    assert.equal(reg.status, 201)
    assert.equal(reg.body.user.status, 'pending')
    state.newSeller = reg.body.user

    const listingBody = {
      name: 'Test Rice Husk',
      category: 'Rice by-products',
      price: 9,
      unit: 'kg',
      quantity: 2,
      quantityUnit: 'MT',
      location: 'Rangpur',
      condition: 'Dry',
      availability: 'Available now',
      frequency: 'Weekly',
      minimum: 100,
      description: 'Test listing from a pending seller.',
    }
    const blocked = await seller.post('/api/listings', listingBody)
    assert.equal(blocked.status, 403)

    const admin = await login('admin@test.local', 'AdminPass123')
    const pending = await admin.get('/api/admin/users?status=pending&role=seller')
    assert.equal(pending.status, 200)
    assert.ok(pending.body.items.some((u) => u.id === state.newSeller.id))

    const approve = await admin.patch(`/api/admin/users/${state.newSeller.id}/status`, { status: 'approved' })
    assert.equal(approve.status, 200)
    assert.equal(approve.body.user.status, 'approved')

    const created = await seller.post('/api/listings', listingBody)
    assert.equal(created.status, 201)
    assert.equal(created.body.listing.quantity, 2)
    assert.equal(created.body.listing.quantityUnit, 'MT')
    assert.equal(created.body.listing.quantity_kg, 2000)
    assert.equal(created.body.listing.seller, 'New Farm')
    state.seller = seller
    state.sellerListing = created.body.listing

    const mine = await seller.get('/api/listings/mine')
    assert.equal(mine.status, 200)
    assert.equal(mine.body.items.length, 1)

    const notBuyer = await seller.get('/api/offers')
    assert.equal(notBuyer.status, 200)
  })

  test('listing update, pause, ownership, and delete', async () => {
    const otherSeller = await login('karatoa-dairy@demo.notunayon.com', DEMO_PASSWORD)
    const forbiddenEdit = await otherSeller.put(`/api/listings/${state.sellerListing.id}`, { price: 5 })
    assert.equal(forbiddenEdit.status, 403)
    const forbiddenDelete = await otherSeller.delete(`/api/listings/${state.sellerListing.id}`)
    assert.equal(forbiddenDelete.status, 403)

    const updated = await state.seller.put(`/api/listings/${state.sellerListing.id}`, {
      name: 'Test Rice Husk Premium',
      price: 10.5,
      quantity: 1.5,
      quantityUnit: 'MT',
    })
    assert.equal(updated.status, 200)
    assert.equal(updated.body.listing.name, 'Test Rice Husk Premium')
    assert.equal(updated.body.listing.quantity_kg, 1500)

    const paused = await state.seller.patch(`/api/listings/${state.sellerListing.id}/pause`, { paused: true })
    assert.equal(paused.status, 200)
    assert.equal(paused.body.listing.paused, true)
    const publicGet = await new Client().get(`/api/listings/${state.sellerListing.id}`)
    assert.equal(publicGet.status, 404)
    const ownerGet = await state.seller.get(`/api/listings/${state.sellerListing.id}`)
    assert.equal(ownerGet.status, 200)

    const resumed = await state.seller.patch(`/api/listings/${state.sellerListing.id}/pause`, { paused: false })
    assert.equal(resumed.body.listing.paused, false)

    const invalid = await state.seller.post('/api/listings', {
      name: 'Bad Category',
      category: 'Not a category',
      price: 5,
      unit: 'kg',
      quantity: 1,
      quantityUnit: 'MT',
      location: 'Rangpur',
    })
    assert.equal(invalid.status, 400)

    const buyer = await login('mrittika@demo.notunayon.com', DEMO_PASSWORD)
    const buyerCreate = await buyer.post('/api/listings', { name: 'Nope' })
    assert.equal(buyerCreate.status, 403)

    const temp = await state.seller.post('/api/listings', {
      name: 'Temporary Listing',
      category: 'Crop residues',
      price: 3,
      unit: 'kg',
      quantity: 500,
      quantityUnit: 'kg',
      location: 'Rangpur',
      minimum: 10,
    })
    assert.equal(temp.status, 201)
    const deleted = await state.seller.delete(`/api/listings/${temp.body.listing.id}`)
    assert.equal(deleted.status, 204)
    const gone = await state.seller.get(`/api/listings/${temp.body.listing.id}`)
    assert.equal(gone.status, 200)
    assert.equal(gone.body.listing.status, 'removed')
  })
})

describe('offers, orders, and inventory', () => {
  test('buyer offer workflow with counter, acceptance, order and stock decrement', async () => {
    const buyer = await login('mrittika@demo.notunayon.com', DEMO_PASSWORD)
    const seller = await login('barendra-rice@demo.notunayon.com', DEMO_PASSWORD)
    const listingId = 'rice-husk-rajshahi'

    const tooBig = await buyer.post('/api/offers', {
      listing_id: listingId,
      price: 8.5,
      quantity: 50,
      unit: 'MT',
      message: 'Too big',
    })
    assert.equal(tooBig.status, 409)

    const tooSmall = await buyer.post('/api/offers', {
      listing_id: listingId,
      price: 8.5,
      quantity: 10,
      unit: 'kg',
      message: 'Too small',
    })
    assert.equal(tooSmall.status, 400)

    const invalid = await buyer.post('/api/offers', { listing_id: listingId, price: -1, quantity: 100, unit: 'kg' })
    assert.equal(invalid.status, 400)

    const sellerCannotOffer = await seller.post('/api/offers', {
      listing_id: listingId,
      price: 8,
      quantity: 100,
      unit: 'kg',
    })
    assert.equal(sellerCannotOffer.status, 403)

    const anonymous = await new Client().post('/api/offers', {
      listing_id: listingId,
      price: 8,
      quantity: 100,
      unit: 'kg',
    })
    assert.equal(anonymous.status, 401)

    const offer = await buyer.post('/api/offers', {
      listing_id: listingId,
      price: 8,
      quantity: 500,
      unit: 'kg',
      message: 'Please confirm pickup Thursday.',
    })
    assert.equal(offer.status, 201)
    assert.equal(offer.body.offer.status, 'Pending')
    assert.equal(offer.body.offer.quantity_kg, 500)
    const offerId = offer.body.offer.id

    const buyerCannotAccept = await buyer.post(`/api/offers/${offerId}/accept`)
    assert.equal(buyerCannotAccept.status, 409)

    const counter = await seller.post(`/api/offers/${offerId}/counter`, { price: 9.25, message: 'Transport cost' })
    assert.equal(counter.status, 200)
    assert.equal(counter.body.offer.status, 'Countered')
    assert.equal(counter.body.offer.counter_price, 9.25)

    const sellerCannotCounter = await buyer.post(`/api/offers/${offerId}/counter`, { price: 7 })
    assert.equal(sellerCannotCounter.status, 403)

    const sellerCannotAcceptCounter = await seller.post(`/api/offers/${offerId}/accept`)
    assert.equal(sellerCannotAcceptCounter.status, 409)

    const listingBefore = await new Client().get(`/api/listings/${listingId}`)
    const stockBefore = listingBefore.body.listing.quantity_kg

    const accepted = await buyer.post(`/api/offers/${offerId}/accept`)
    assert.equal(accepted.status, 200)
    assert.equal(accepted.body.offer.status, 'Accepted')
    assert.ok(accepted.body.order_no.startsWith('NT-'))

    const listingAfter = await new Client().get(`/api/listings/${listingId}`)
    assert.equal(listingAfter.body.listing.quantity_kg, stockBefore - 500)

    const orders = await buyer.get('/api/orders')
    const order = orders.body.items.find((o) => o.order_no === accepted.body.order_no)
    assert.ok(order)
    assert.equal(order.total_amount, 4625)
    assert.equal(order.quantity_kg, 500)
    assert.equal(order.status, 'Confirmed')
    state.orderDbId = order.db_id

    const acceptAgain = await buyer.post(`/api/offers/${offerId}/accept`)
    assert.equal(acceptAgain.status, 409)
    assert.equal((await buyer.get('/api/orders')).body.items.length, orders.body.items.length)
  })

  test('order status transitions, authorization, and cancellation restore stock', async () => {
    const buyer = await login('mrittika@demo.notunayon.com', DEMO_PASSWORD)
    const seller = await login('barendra-rice@demo.notunayon.com', DEMO_PASSWORD)
    const stranger = await login('greenflame@demo.notunayon.com', DEMO_PASSWORD)
    const orderId = state.orderDbId

    const strangerUpdate = await stranger.post(`/api/orders/${orderId}/status`, { status: 'Cancelled' })
    assert.equal(strangerUpdate.status, 403)

    const invalidJump = await buyer.post(`/api/orders/${orderId}/status`, { status: 'Completed' })
    assert.equal(invalidJump.status, 409)

    const before = await new Client().get('/api/listings/rice-husk-rajshahi')
    const cancelled = await buyer.post(`/api/orders/${orderId}/status`, { status: 'Cancelled' })
    assert.equal(cancelled.status, 200)
    assert.equal(cancelled.body.order.status, 'Cancelled')
    const after = await new Client().get('/api/listings/rice-husk-rajshahi')
    assert.equal(after.body.listing.quantity_kg, before.body.listing.quantity_kg + 500)

    const cancelAgain = await seller.post(`/api/orders/${orderId}/status`, { status: 'Cancelled' })
    assert.equal(cancelAgain.status, 409)
    const afterAgain = await new Client().get('/api/listings/rice-husk-rajshahi')
    assert.equal(afterAgain.body.listing.quantity_kg, after.body.listing.quantity_kg)

    // Direct order, progress, and completion.
    const direct = await buyer.post('/api/orders', { listing_id: 'cattle-manure-bogura', quantity: 100, unit: 'kg' })
    assert.equal(direct.status, 201)
    const directId = direct.body.order.db_id
    const progress = await seller.post(`/api/orders/${directId}/status`, { status: 'In progress' })
    assert.equal(progress.status, 403) // not this seller's order
    const ownerSeller = await login('karatoa-dairy@demo.notunayon.com', DEMO_PASSWORD)
    const inProgress = await ownerSeller.post(`/api/orders/${directId}/status`, { status: 'In progress' })
    assert.equal(inProgress.status, 200)
    const completed = await buyer.post(`/api/orders/${directId}/status`, { status: 'Completed' })
    assert.equal(completed.status, 200)
    assert.equal(completed.body.order.status, 'Completed')
    const cancelCompleted = await buyer.post(`/api/orders/${directId}/status`, { status: 'Cancelled' })
    assert.equal(cancelCompleted.status, 409)
  })

  test('offer reject and withdraw', async () => {
    const buyer = await login('shobuj-krishi@demo.notunayon.com', DEMO_PASSWORD)
    const offer = await buyer.post('/api/offers', {
      listing_id: 'wheat-straw-natore',
      price: 6.5,
      quantity: 200,
      unit: 'kg',
      message: 'Withdraw test',
    })
    assert.equal(offer.status, 201)
    const withdrawn = await buyer.post(`/api/offers/${offer.body.offer.id}/withdraw`)
    assert.equal(withdrawn.status, 200)

    const offer2 = await buyer.post('/api/offers', {
      listing_id: 'wheat-straw-natore',
      price: 6.5,
      quantity: 200,
      unit: 'kg',
      message: 'Reject test',
    })
    const seller = await login('chalan-beel@demo.notunayon.com', DEMO_PASSWORD)
    const rejected = await seller.post(`/api/offers/${offer2.body.offer.id}/reject`)
    assert.equal(rejected.status, 200)
    assert.equal(rejected.body.offer.status, 'Rejected')
  })
})

describe('buyer features and supporting modules', () => {
  test('saved listings persist per user', async () => {
    const buyer = await login('mrittika@demo.notunayon.com', DEMO_PASSWORD)
    const add = await buyer.post('/api/saved/cattle-manure-bogura')
    assert.equal(add.status, 201)
    const list = await buyer.get('/api/saved')
    assert.ok(list.body.ids.includes('cattle-manure-bogura'))
    assert.ok(list.body.ids.includes('rice-husk-rajshahi'))
    const remove = await buyer.delete('/api/saved/cattle-manure-bogura')
    assert.equal(remove.status, 204)
    const list2 = await buyer.get('/api/saved')
    assert.ok(!list2.body.ids.includes('cattle-manure-bogura'))
    const anon = await new Client().get('/api/saved')
    assert.equal(anon.status, 401)
  })

  test('buyer requests can be created, listed, filtered and closed', async () => {
    const buyer = await login('mrittika@demo.notunayon.com', DEMO_PASSWORD)
    const created = await buyer.post('/api/requests', {
      material: 'Rice Bran',
      category: 'Rice by-products',
      quantity: 2,
      unit: 'MT',
      location: 'Dhaka',
      price: 22,
      condition: 'Fresh',
      date: '2027-01-10',
      notes: 'Weekly pickup',
    })
    assert.equal(created.status, 201)
    assert.equal(created.body.request.quantity, '2 MT')
    const id = created.body.request.id

    const publicList = await new Client().get('/api/requests?q=Rice%20Bran&location=Dhaka')
    assert.ok(publicList.body.items.some((r) => r.id === id))

    const otherBuyer = await login('greenflame@demo.notunayon.com', DEMO_PASSWORD)
    const forbidden = await otherBuyer.patch(`/api/requests/${id}/close`)
    assert.equal(forbidden.status, 403)
    const closed = await buyer.patch(`/api/requests/${id}/close`)
    assert.equal(closed.status, 200)
    const publicAfter = await new Client().get('/api/requests')
    assert.ok(!publicAfter.body.items.some((r) => r.id === id))
    const mine = await buyer.get('/api/requests/mine')
    assert.ok(mine.body.items.some((r) => r.id === id && r.status === 'closed'))
  })

  test('messages, notifications, contact and sourcing enquiry', async () => {
    const buyer = await login('mrittika@demo.notunayon.com', DEMO_PASSWORD)
    const seller = await login('barendra-rice@demo.notunayon.com', DEMO_PASSWORD)

    const sent = await buyer.post('/api/messages', {
      listing_id: 'rice-husk-rajshahi',
      body: 'Is this lot still available?',
    })
    assert.equal(sent.status, 201)

    const threads = await seller.get('/api/messages/threads')
    assert.equal(threads.status, 200)
    assert.ok(threads.body.items.some((t) => t.other_name === 'Mrittika Organic Compost'))

    const selfMessage = await buyer.post('/api/messages', { recipient_id: state.newBuyer.id + 99999, body: 'x' })
    assert.equal(selfMessage.status, 404)

    const notifications = await seller.get('/api/notifications')
    assert.equal(notifications.status, 200)
    assert.ok(notifications.body.items.length >= 1)
    const first = notifications.body.items[0]
    const read = await seller.post(`/api/notifications/${first.id}/read`)
    assert.equal(read.status, 200)
    const allRead = await seller.post('/api/notifications/read-all')
    assert.equal(allRead.status, 200)
    assert.equal((await seller.get('/api/notifications')).body.unread, 0)

    const contact = await new Client().post('/api/contact', {
      name: 'Visitor',
      email: 'visitor@example.com',
      subject: 'Sourcing materials',
      message: 'I need rice husk in Dhaka.',
    })
    assert.equal(contact.status, 201)
    const badContact = await new Client().post('/api/contact', { name: '', email: 'bad', message: '' })
    assert.equal(badContact.status, 400)
    const enquiry = await new Client().post('/api/enquiries', {
      name: 'Buyer Person',
      company: 'Example Ltd',
      email: 'buyer@example.com',
      phone: '+8801712345678',
      location: 'Dhaka',
      material: 'Rice husk',
      quantity: '10 MT',
      service: 'Material sourcing',
      notes: 'Monthly supply',
    })
    assert.equal(enquiry.status, 201)

    const anonMessages = await new Client().get('/api/messages/threads')
    assert.equal(anonMessages.status, 401)
  })

  test('analytics returns real numbers for seller and buyer', async () => {
    const seller = await login('barendra-rice@demo.notunayon.com', DEMO_PASSWORD)
    const analytics = await seller.get('/api/analytics')
    assert.equal(analytics.status, 200)
    assert.equal(analytics.body.role, 'seller')
    assert.ok(analytics.body.views >= 1)
    assert.equal(analytics.body.weekly.length, 7)
    assert.ok(analytics.body.categories.length >= 1)

    const buyer = await login('mrittika@demo.notunayon.com', DEMO_PASSWORD)
    const buyerAnalytics = await buyer.get('/api/analytics')
    assert.equal(buyerAnalytics.status, 200)
    assert.equal(buyerAnalytics.body.role, 'buyer')
    assert.ok(buyerAnalytics.body.offers >= 1)
  })
})

describe('uploads and security', () => {
  test('image upload validates type, content and size', async () => {
    const buyer = await login('mrittika@demo.notunayon.com', DEMO_PASSWORD)
    const anon = await new Client().post('/api/uploads/image', { data: 'data:image/png;base64,AAAA' })
    assert.equal(anon.status, 401)

    const badType = await buyer.post('/api/uploads/image', { data: 'data:text/html;base64,PHNjcmlwdD4=' })
    assert.equal(badType.status, 400)

    const fakePng = await buyer.post('/api/uploads/image', { data: `data:image/png;base64,${Buffer.from('not a png').toString('base64')}` })
    assert.equal(fakePng.status, 400)

    const pngBytes = Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      Buffer.from('small-test-image-content'),
    ])
    const ok = await buyer.post('/api/uploads/image', { data: `data:image/png;base64,${pngBytes.toString('base64')}` })
    assert.equal(ok.status, 201)
    assert.match(ok.body.url, /^\/uploads\/.+\.png$/)
    const savedFile = path.join(uploadsDir, path.basename(ok.body.url))
    assert.ok(fs.existsSync(savedFile))
    assert.equal(fs.readFileSync(savedFile).length, pngBytes.length)
  })

  test('bad JSON, wrong content type, origin check and unknown endpoints', async () => {
    const res = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{bad json',
    })
    assert.equal(res.status, 400)

    const wrongType = await fetch(`${baseUrl}/api/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: 'hello',
    })
    assert.equal(wrongType.status, 415)

    const badOrigin = await fetch(`${baseUrl}/api/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'https://evil.example' },
      body: JSON.stringify({ name: 'x', email: 'x@example.com', message: 'hi' }),
    })
    assert.equal(badOrigin.status, 403)

    const unknown = await new Client().get('/api/nope')
    assert.equal(unknown.status, 404)
  })
})

describe('administrator module', () => {
  test('non-admins are blocked from admin endpoints', async () => {
    const seller = await login('barendra-rice@demo.notunayon.com', DEMO_PASSWORD)
    const buyer = await login('mrittika@demo.notunayon.com', DEMO_PASSWORD)
    assert.equal((await seller.get('/api/admin/stats')).status, 403)
    assert.equal((await buyer.get('/api/admin/users')).status, 403)
    assert.equal((await new Client().get('/api/admin/stats')).status, 401)
  })

  test('admin stats, user management and audit logs', async () => {
    const admin = await login('admin@test.local', 'AdminPass123')
    const stats = await admin.get('/api/admin/stats')
    assert.equal(stats.status, 200)
    assert.ok(stats.body.totalUsers >= 20)
    assert.ok(stats.body.activeListings >= 14)
    assert.equal(stats.body.weekly.length, 7)

    const suspend = await admin.patch(`/api/admin/users/${state.newBuyer.id}/status`, {
      status: 'suspended',
      note: 'Policy check',
    })
    assert.equal(suspend.status, 200)
    assert.equal(suspend.body.user.status, 'suspended')

    const blockedLogin = await new Client().post('/api/auth/login', {
      identity: 'test-buyer@example.com',
      password: 'NewStrongPass123',
    })
    assert.equal(blockedLogin.status, 403)

    const reactivate = await admin.patch(`/api/admin/users/${state.newBuyer.id}/status`, { status: 'active' })
    assert.equal(reactivate.body.user.status, 'active')
    const relogin = await new Client().post('/api/auth/login', {
      identity: 'test-buyer@example.com',
      password: 'NewStrongPass123',
    })
    assert.equal(relogin.status, 200)

    const adminTarget = await admin.get('/api/admin/users?role=admin')
    const selfChange = await admin.patch(`/api/admin/users/${adminTarget.body.items[0].id}/status`, { status: 'suspended' })
    assert.equal(selfChange.status, 400)

    const logs = await admin.get('/api/admin/audit-logs')
    assert.equal(logs.status, 200)
    assert.ok(logs.body.items.length >= 2)
    assert.ok(logs.body.items.some((l) => l.action === 'user.status.suspended'))
  })

  test('admin moderates listings, categories, reports, settings and submissions', async () => {
    const admin = await login('admin@test.local', 'AdminPass123')
    const seller = await login('barendra-rice@demo.notunayon.com', DEMO_PASSWORD)
    const buyer = await login('mrittika@demo.notunayon.com', DEMO_PASSWORD)

    const report = await buyer.post('/api/listings/rice-husk-rajshahi/report', {
      reason: 'Incorrect information',
      details: 'Quantity looks wrong',
    })
    assert.equal(report.status, 201)
    const reports = await admin.get('/api/admin/reports')
    assert.ok(reports.body.items.some((r) => r.status === 'open'))
    const reportId = reports.body.items[0].id
    const resolve = await admin.patch(`/api/admin/reports/${reportId}`, { status: 'resolved', resolution: 'Checked with seller' })
    assert.equal(resolve.status, 200)

    const category = await admin.post('/api/admin/categories', { name: 'Test Category', label_bn: 'পরীক্ষা' })
    assert.equal(category.status, 201)
    const duplicate = await admin.post('/api/admin/categories', { name: 'test category' })
    assert.equal(duplicate.status, 409)
    const renamed = await admin.put(`/api/admin/categories/${category.body.category.id}`, { name: 'Test Category Renamed' })
    assert.equal(renamed.status, 200)
    const usedDelete = await admin.delete(`/api/admin/categories/1`)
    assert.equal(usedDelete.status, 409)
    const deleteCategory = await admin.delete(`/api/admin/categories/${category.body.category.id}`)
    assert.equal(deleteCategory.status, 204)

    const moderation = await admin.patch('/api/admin/listings/coconut-husk-jashore/status', { status: 'removed' })
    assert.equal(moderation.status, 200)
    const hidden = await new Client().get('/api/listings/coconut-husk-jashore')
    assert.equal(hidden.status, 404)
    const ownerView = await login('rupsha-coir@demo.notunayon.com', DEMO_PASSWORD)
    assert.equal((await ownerView.get('/api/listings/coconut-husk-jashore')).body.listing.status, 'removed')

    const settings = await admin.put('/api/admin/settings', { require_seller_verification: false })
    assert.equal(settings.status, 200)
    assert.equal(settings.body.require_seller_verification, false)
    const restore = await admin.put('/api/admin/settings', { require_seller_verification: true })
    assert.equal(restore.body.require_seller_verification, true)

    const contacts = await admin.get('/api/admin/contact-messages')
    assert.ok(contacts.body.items.length >= 2)
    const handled = await admin.patch(`/api/admin/contact-messages/${contacts.body.items[0].id}`, { status: 'handled' })
    assert.equal(handled.status, 200)

    const allOrders = await admin.get('/api/admin/orders')
    assert.ok(allOrders.body.items.length >= 5)
    const allRequests = await admin.get('/api/admin/requests')
    assert.ok(allRequests.body.items.length >= 6)

    const sellerListings = await seller.get('/api/listings/mine')
    assert.ok(sellerListings.body.items.length >= 1)
  })
})

describe('database persistence', () => {
  test('data survives closing and reopening the database', async () => {
    await new Promise((resolve) => server.close(resolve))
    try {
      db.close()
    } catch {
      // ignore
    }
    const reopened = openDatabase(dbPath)
    const listing = reopened.prepare("SELECT * FROM listings WHERE id = 'coconut-husk-jashore'").get()
    assert.equal(listing.status, 'removed')
    const buyer = reopened.prepare("SELECT * FROM users WHERE email = 'test-buyer@example.com'").get()
    assert.equal(buyer.name, 'Test Buyer Updated')
    const orders = reopened.prepare('SELECT COUNT(*) AS count FROM orders').get()
    assert.ok(orders.count >= 6)
    const migrations = reopened.prepare('SELECT COUNT(*) AS count FROM schema_migrations').get()
    assert.equal(migrations.count, 2)
    reopened.close()

    // Restore a server so after() can close cleanly.
    db = openDatabase(dbPath)
    server = createServer({ db, runtimeConfig, serveStatic: false })
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
    baseUrl = `http://127.0.0.1:${server.address().port}`
  })
})
