import crypto from 'node:crypto'
import fs from 'node:fs'
import { nowIso, transaction } from '../db.js'
import { requireAuth, requireRole } from '../auth.js'
import { badRequest, conflict, forbidden, notFound } from '../errors.js'
import { parsePagination, requireEmail, requireEnum, requireId, requireNumber, requirePhone, requireString } from '../validate.js'
import {
  ORDER_SELECT,
  formatDate,
  formatRelative,
  formatTime,
  mapOrder,
  notify,
  pricePerKg,
  toKg,
} from '../utils.js'

const STATUS_FLOW = {
  'Confirmed': ['In progress', 'Completed', 'Cancelled'],
  'In progress': ['Completed', 'Cancelled'],
  'Completed': [],
  'Cancelled': [],
}

function canTransition(order, user, next) {
  if (!STATUS_FLOW[order.status].includes(next)) return false
  if (user.role === 'admin') return true
  if (user.id === order.seller_id) {
    if (order.status === 'Confirmed' && next === 'In progress') return true
    if (next === 'Completed' && order.status !== 'Confirmed') return true
    if (next === 'Completed' && order.status === 'Confirmed') return true
    if (next === 'Cancelled' && ['Confirmed', 'In progress'].includes(order.status)) return true
    return false
  }
  if (user.id === order.buyer_id) {
    if (next === 'Cancelled' && order.status === 'Confirmed') return true
    if (next === 'Completed' && order.status === 'In progress') return true
    return false
  }
  return false
}

function createDirectOrder(db, user, listingId, quantity, unit) {
  const listing = db.prepare('SELECT * FROM listings WHERE id = ?').get(listingId)
  if (!listing || listing.status !== 'active' || listing.paused) throw notFound('Listing is not available.')
  if (listing.seller_id === user.id) throw badRequest('You cannot order your own listing.')
  const quantityKg = toKg(quantity, unit === 'tonnes' ? 'MT' : unit)
  if (listing.minimum > 0 && quantityKg < listing.minimum) {
    throw badRequest(`Minimum order quantity is ${listing.minimum} kg.`, { field: 'quantity' })
  }
  const result = db
    .prepare(
      "UPDATE listings SET quantity_kg = quantity_kg - ?, updated_at = ? WHERE id = ? AND quantity_kg >= ? AND status != 'removed'",
    )
    .run(quantityKg, nowIso(), listing.id, quantityKg)
  if (Number(result.changes) === 0) throw conflict('There is not enough stock available.')
  const unitPrice = pricePerKg(listing.price, listing.unit)
  const total = Math.round(unitPrice * quantityKg * 100) / 100
  const now = nowIso()
  const inserted = db
    .prepare(
      `INSERT INTO orders (order_no, listing_id, buyer_id, seller_id, material, quantity_kg, unit_price, total_amount, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Confirmed', ?, ?)`,
    )
    .run(`TMP-${crypto.randomBytes(6).toString('hex')}`, listing.id, user.id, listing.seller_id, listing.name, quantityKg, unitPrice, total, now, now)
  const dbId = Number(inserted.lastInsertRowid)
  const orderNo = `NT-${new Date().getFullYear()}-${String(dbId).padStart(4, '0')}`
  db.prepare('UPDATE orders SET order_no = ? WHERE id = ?').run(orderNo, dbId)
  const after = db.prepare('SELECT quantity_kg FROM listings WHERE id = ?').get(listing.id)
  if (after.quantity_kg <= 0) db.prepare("UPDATE listings SET status = 'paused', paused = 1 WHERE id = ?").run(listing.id)
  notify(db, listing.seller_id, 'order_created', 'New order created', `Order ${orderNo} for ${listing.name} is confirmed.`, '/seller-dashboard/transactions')
  return dbId
}

export function registerOrderRoutes(router) {
  router.get('/api/orders', (ctx) => {
    const user = requireAuth(ctx)
    const { db, query } = ctx
    const { page, pageSize, offset } = parsePagination(query, { defaultPageSize: 100, maxPageSize: 200 })
    const clauses = []
    const params = []
    if (user.role === 'buyer') {
      clauses.push('o.buyer_id = ?')
      params.push(user.id)
    } else if (user.role === 'seller') {
      clauses.push('o.seller_id = ?')
      params.push(user.id)
    }
    if (query.status) {
      clauses.push('o.status = ?')
      params.push(query.status)
    }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : ''
    const rows = db.prepare(`${ORDER_SELECT} ${where} ORDER BY o.created_at DESC`).all(...params).map(mapOrder)
    return {
      body: {
        items: rows.slice(offset, offset + pageSize),
        total: rows.length,
        page,
        pageSize,
        totalPages: Math.max(1, Math.ceil(rows.length / pageSize)),
      },
    }
  })

  router.get('/api/orders/:id', (ctx) => {
    const user = requireAuth(ctx)
    const raw = ctx.params.id
    const row = /^\d+$/.test(raw)
      ? ctx.db.prepare(`${ORDER_SELECT} WHERE o.id = ?`).get(Number(raw))
      : ctx.db.prepare(`${ORDER_SELECT} WHERE o.order_no = ?`).get(raw)
    if (!row) throw notFound('Order not found.')
    if (user.role !== 'admin' && user.id !== row.buyer_id && user.id !== row.seller_id) throw forbidden()
    return { body: { order: mapOrder(row) } }
  })

  router.post('/api/orders', (ctx) => {
    const user = requireRole(ctx, ['buyer'])
    const { db, body } = ctx
    const listingId = requireId(body.listing_id, 'listing_id')
    const unit = requireEnum(body.unit || 'kg', 'Unit', ['kg', 'MT', 'tonnes'])
    const quantity = requireNumber(body.quantity, 'Quantity', { min: 0.001, max: 100000000 })
    const dbId = transaction(db, () => createDirectOrder(db, user, listingId, quantity, unit))
    const row = db.prepare(`${ORDER_SELECT} WHERE o.id = ?`).get(dbId)
    return { status: 201, body: { order: mapOrder(row), message: 'Order created.' } }
  })

  router.post('/api/orders/:id/status', (ctx) => {
    const user = requireAuth(ctx)
    const { db, params, body } = ctx
    const id = Number(params.id)
    if (!Number.isInteger(id) || id <= 0) throw badRequest('Order id is not valid.')
    const next = requireEnum(body.status, 'Status', ['Confirmed', 'In progress', 'Completed', 'Cancelled'])
    // Read and update inside one write transaction so a double submit cannot restore stock twice.
    const order = transaction(db, () => {
      const current = db.prepare('SELECT * FROM orders WHERE id = ?').get(id)
      if (!current) throw notFound('Order not found.')
      if (user.role !== 'admin' && user.id !== current.buyer_id && user.id !== current.seller_id) {
        throw forbidden('You cannot change this order.')
      }
      if (!canTransition(current, user, next)) {
        throw conflict(`Cannot change an order from ${current.status} to ${next}.`)
      }
      const now = nowIso()
      const updated = db
        .prepare('UPDATE orders SET status = ?, updated_at = ? WHERE id = ? AND status = ?')
        .run(next, now, id, current.status)
      if (Number(updated.changes) === 0) throw conflict('This order changed. Reload and try again.')
      if (next === 'Cancelled') {
        db.prepare('UPDATE listings SET quantity_kg = quantity_kg + ?, updated_at = ? WHERE id = ?').run(
          current.quantity_kg,
          now,
          current.listing_id,
        )
        db.prepare(
          "UPDATE listings SET status = 'active', paused = 0 WHERE id = ? AND status = 'paused'",
        ).run(current.listing_id)
      }
      return current
    })
    const other = user.id === order.buyer_id ? order.seller_id : order.buyer_id
    notify(db, other, 'order_status', `Order ${order.order_no} is now ${next}`, `${order.material} · ${order.order_no}`, '/')
    const row = db.prepare(`${ORDER_SELECT} WHERE o.id = ?`).get(id)
    return { body: { order: mapOrder(row), message: `Order marked ${next}.` } }
  })
}

export function registerSocialRoutes(router) {
  // ---------- Messages ----------
  router.get('/api/messages/threads', (ctx) => {
    const user = requireAuth(ctx)
    const rows = ctx.db
      .prepare(
        `SELECT m.*, 
                CASE WHEN m.sender_id = ? THEN m.recipient_id ELSE m.sender_id END AS other_id,
                COALESCE(NULLIF(u.business_name, ''), u.name) AS other_name,
                l.name AS listing_name
         FROM messages m
         JOIN users u ON u.id = CASE WHEN m.sender_id = ? THEN m.recipient_id ELSE m.sender_id END
         LEFT JOIN listings l ON l.id = m.listing_id
         WHERE m.sender_id = ? OR m.recipient_id = ?
         ORDER BY m.created_at ASC`,
      )
      .all(user.id, user.id, user.id, user.id)
    const threads = new Map()
    for (const row of rows) {
      const key = `${row.other_id}:${row.listing_id || ''}`
      if (!threads.has(key)) {
        threads.set(key, {
          key,
          other_id: row.other_id,
          other_name: row.other_name,
          listing_id: row.listing_id,
          listing_name: row.listing_name || '',
          last_time: '',
          unread: 0,
          messages: [],
        })
      }
      const thread = threads.get(key)
      thread.messages.push({
        id: row.id,
        from_self: row.sender_id === user.id,
        sender_id: row.sender_id,
        text: row.body,
        time: formatTime(row.created_at),
        created_at: row.created_at,
      })
      thread.last_time = formatRelative(row.created_at)
      if (row.recipient_id === user.id && !row.read_at) thread.unread += 1
    }
    const list = [...threads.values()].sort((a, b) => {
      const aLast = a.messages[a.messages.length - 1]?.created_at || ''
      const bLast = b.messages[b.messages.length - 1]?.created_at || ''
      return aLast < bLast ? 1 : -1
    })
    return { body: { items: list } }
  })

  router.post('/api/messages', (ctx) => {
    const user = requireAuth(ctx)
    const { db, body } = ctx
    const text = requireString(body.body ?? body.message, 'Message', { max: 4000 })
    let recipientId = body.recipient_id !== undefined ? Number(body.recipient_id) : null
    let listingId = body.listing_id ? requireId(body.listing_id, 'listing_id') : null
    if (listingId) {
      const listing = db.prepare('SELECT id, seller_id, name FROM listings WHERE id = ?').get(listingId)
      if (!listing) throw notFound('Listing not found.')
      if (!recipientId) recipientId = listing.seller_id
    }
    if (!recipientId || !Number.isInteger(recipientId) || recipientId <= 0) throw badRequest('A recipient is required.')
    if (recipientId === user.id) throw badRequest('You cannot message yourself.')
    const recipient = db.prepare('SELECT id, name, status FROM users WHERE id = ?').get(recipientId)
    if (!recipient || ['suspended', 'rejected'].includes(recipient.status)) throw notFound('Recipient not found.')
    const now = nowIso()
    const info = db
      .prepare('INSERT INTO messages (sender_id, recipient_id, listing_id, body, created_at) VALUES (?, ?, ?, ?, ?)')
      .run(user.id, recipientId, listingId, text, now)
    notify(db, recipientId, 'message', 'New message', `${user.name}: ${text.slice(0, 80)}`, `/${user.role === 'buyer' ? 'seller' : 'buyer'}-dashboard/messages`)
    return {
      status: 201,
      body: {
        message: {
          id: Number(info.lastInsertRowid),
          from_self: true,
          text,
          time: formatTime(now),
          created_at: now,
        },
      },
    }
  }, { userRateLimit: { limit: 60, windowMs: 10 * 60 * 1000 } })

  router.get('/api/messages/unread-count', (ctx) => {
    const user = requireAuth(ctx)
    const row = ctx.db.prepare('SELECT COUNT(*) AS count FROM messages WHERE recipient_id = ? AND read_at IS NULL').get(user.id)
    return { body: { count: row.count } }
  })

  // ---------- Notifications ----------
  router.get('/api/notifications', (ctx) => {
    const user = requireAuth(ctx)
    const rows = ctx.db
      .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 50')
      .all(user.id)
    const unread = ctx.db
      .prepare('SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND read_at IS NULL')
      .get(user.id).count
    return {
      body: {
        unread,
        items: rows.map((row) => ({
          id: row.id,
          type: row.type,
          title: row.title,
          body: row.body,
          link: row.link,
          read: Boolean(row.read_at),
          date: formatRelative(row.created_at),
          created_at: row.created_at,
        })),
      },
    }
  })

  router.post('/api/notifications/:id/read', (ctx) => {
    const user = requireAuth(ctx)
    const id = Number(ctx.params.id)
    if (!Number.isInteger(id)) throw badRequest('Notification id is not valid.')
    ctx.db.prepare('UPDATE notifications SET read_at = ? WHERE id = ? AND user_id = ?').run(nowIso(), id, user.id)
    return { body: { message: 'Notification marked read.' } }
  })

  router.post('/api/notifications/read-all', (ctx) => {
    const user = requireAuth(ctx)
    ctx.db.prepare('UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL').run(nowIso(), user.id)
    return { body: { message: 'All notifications marked read.' } }
  })

  // ---------- Uploads ----------
  router.post(
    '/api/uploads/image',
    (ctx) => {
      const user = requireAuth(ctx)
      const { config } = ctx
      const data = String(ctx.body.data || '')
      const match = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=\s]+)$/.exec(data)
      if (!match) throw badRequest('Image must be a JPEG, PNG, or WEBP data URL.')
      const mime = match[1]
      const buffer = Buffer.from(match[2], 'base64')
      if (!buffer.length) throw badRequest('Image file is empty.')
      if (buffer.length > config.uploadMaxBytes) throw badRequest('Image must be 2.5 MB or smaller.')
      const magicOk =
        (mime === 'jpeg' && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) ||
        (mime === 'png' && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) ||
        (mime === 'webp' && buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WEBP')
      if (!magicOk) throw badRequest('File content does not match the declared image type.')
      const ext = mime === 'jpeg' ? 'jpg' : mime
      const name = `${user.id}-${Date.now().toString(36)}-${crypto.randomBytes(6).toString('hex')}.${ext}`
      fs.mkdirSync(config.uploadsDir, { recursive: true })
      fs.writeFileSync(`${config.uploadsDir}/${name}`, buffer)
      return { status: 201, body: { url: `/uploads/${name}`, bytes: buffer.length } }
    },
    {
      maxBody: 4 * 1024 * 1024,
      rateLimit: { limit: 60, windowMs: 60 * 60 * 1000 },
      userRateLimit: { limit: 30, windowMs: 60 * 60 * 1000 },
    },
  )

  // ---------- Contact / sourcing enquiries ----------
  router.post(
    '/api/contact',
    (ctx) => {
      const { db, body } = ctx
      const name = requireString(body.name, 'Your name', { max: 160, multiline: false })
      const email = requireEmail(body.email)
      const message = requireString(body.message, 'Message', { min: 2, max: 5000 })
      const subject = requireString(body.subject, 'Subject', { optional: true, max: 200, multiline: false }) || 'General enquiry'
      db.prepare(
        'INSERT INTO contact_messages (kind, name, email, subject, message, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      ).run('contact', name, email, subject, message, nowIso())
      return { status: 201, body: { message: 'Message received. Our team will follow up shortly.' } }
    },
    { rateLimit: { limit: 20, windowMs: 60 * 60 * 1000 } },
  )

  router.post(
    '/api/enquiries',
    (ctx) => {
      const { db, body } = ctx
      const name = requireString(body.name, 'Name', { max: 160, multiline: false })
      const email = requireEmail(body.email)
      const phone = requirePhone(body.phone)
      const company = requireString(body.company, 'Company', { max: 160, multiline: false })
      const location = requireString(body.location, 'Location', { max: 160, multiline: false })
      const material = requireString(body.material, 'Material', { max: 160, multiline: false })
      const quantity = requireString(body.quantity, 'Quantity', { max: 80, multiline: false })
      const service = requireString(body.service, 'Service', { optional: true, max: 120, multiline: false }) || 'Supplier discovery'
      const notes = requireString(body.notes, 'Notes', { optional: true, max: 3000 })
      db.prepare(
        `INSERT INTO contact_messages (kind, name, email, phone, company, location, material, quantity, service, notes, created_at)
         VALUES ('sourcing', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(name, email, phone, company, location, material, quantity, service, notes, nowIso())
      const admins = db.prepare("SELECT id FROM users WHERE role = 'admin'").all()
      for (const admin of admins) {
        notify(db, admin.id, 'enquiry', 'New sourcing enquiry', `${company} needs ${material}.`, '/admin/reports')
      }
      return { status: 201, body: { message: 'Sourcing request submitted.' } }
    },
    { rateLimit: { limit: 20, windowMs: 60 * 60 * 1000 } },
  )

  // ---------- Analytics ----------
  router.get('/api/analytics', (ctx) => {
    const user = requireRole(ctx, ['buyer', 'seller'])
    const { db } = ctx
    const dayList = []
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date()
      d.setUTCHours(0, 0, 0, 0)
      d.setUTCDate(d.getUTCDate() - i)
      dayList.push(d.toISOString().slice(0, 10))
    }
    const monthStart = new Date()
    monthStart.setUTCHours(0, 0, 0, 0)
    monthStart.setUTCDate(1)
    const monthStartIso = monthStart.toISOString()
    const since30 = new Date(Date.now() - 30 * 86400 * 1000).toISOString()

    if (user.role === 'seller') {
      const listingIds = db
        .prepare("SELECT id FROM listings WHERE seller_id = ? AND status != 'removed'")
        .all(user.id)
        .map((row) => row.id)
      const placeholders = listingIds.map(() => '?').join(',') || "''"
      const viewsRow = db
        .prepare(`SELECT COUNT(*) AS count FROM listing_views WHERE listing_id IN (${placeholders}) AND viewed_at >= ?`)
        .get(...listingIds, since30)
      const offersRow = db
        .prepare('SELECT COUNT(*) AS count FROM offers WHERE seller_id = ? AND created_at >= ?')
        .get(user.id, since30)
      const monthRow = db
        .prepare("SELECT COALESCE(SUM(total_amount), 0) AS total FROM orders WHERE seller_id = ? AND status != 'Cancelled' AND created_at >= ?")
        .get(user.id, monthStartIso)
      const weekly = dayList.map(
        (day) =>
          db
            .prepare(
              `SELECT COUNT(*) AS count FROM listing_views WHERE listing_id IN (${placeholders}) AND substr(viewed_at, 1, 10) = ?`,
            )
            .get(...listingIds, day).count,
      )
      const activeDaysRow = db
        .prepare(
          `SELECT COUNT(DISTINCT day) AS count FROM (
             SELECT substr(viewed_at, 1, 10) AS day FROM listing_views WHERE listing_id IN (${placeholders}) AND viewed_at >= ?
             UNION SELECT substr(created_at, 1, 10) FROM offers WHERE seller_id = ? AND created_at >= ?
             UNION SELECT substr(created_at, 1, 10) FROM orders WHERE seller_id = ? AND created_at >= ?
           )`,
        )
        .get(...listingIds, since30, user.id, since30, user.id, since30)
      const categories = db
        .prepare(
          `SELECT c.name, COUNT(l.id) AS count FROM categories c
           LEFT JOIN listings l ON l.category_id = c.id AND l.seller_id = ? AND l.status != 'removed'
           GROUP BY c.id HAVING count > 0 ORDER BY count DESC`,
        )
        .all(user.id)
      const catTotal = categories.reduce((sum, row) => sum + row.count, 0) || 1
      return {
        body: {
          role: 'seller',
          views: viewsRow.count,
          offers: offersRow.count,
          value: monthRow.total,
          activeDays: activeDaysRow.count,
          weekly,
          weeklyTotal: weekly.reduce((a, b) => a + b, 0),
          categories: categories.map((row) => ({ name: row.name, percent: Math.round((row.count / catTotal) * 100) })),
        },
      }
    }

    const viewsRow = db
      .prepare('SELECT COUNT(DISTINCT listing_id) AS count FROM listing_views WHERE viewer_id = ? AND viewed_at >= ?')
      .get(user.id, since30)
    const offersRow = db
      .prepare('SELECT COUNT(*) AS count FROM offers WHERE buyer_id = ? AND created_at >= ?')
      .get(user.id, since30)
    const monthRow = db
      .prepare("SELECT COALESCE(SUM(total_amount), 0) AS total FROM orders WHERE buyer_id = ? AND status != 'Cancelled' AND created_at >= ?")
      .get(user.id, monthStartIso)
    const weekly = dayList.map(
      (day) =>
        db
          .prepare(
            `SELECT
               (SELECT COUNT(*) FROM offers WHERE buyer_id = ? AND substr(created_at, 1, 10) = ?) +
               (SELECT COUNT(*) FROM orders WHERE buyer_id = ? AND substr(created_at, 1, 10) = ?) +
               (SELECT COUNT(*) FROM messages WHERE sender_id = ? AND substr(created_at, 1, 10) = ?) AS count`,
          )
          .get(user.id, day, user.id, day, user.id, day).count,
    )
    const activeDaysRow = db
      .prepare(
        `SELECT COUNT(DISTINCT day) AS count FROM (
           SELECT substr(created_at, 1, 10) AS day FROM offers WHERE buyer_id = ? AND created_at >= ?
           UNION SELECT substr(created_at, 1, 10) FROM orders WHERE buyer_id = ? AND created_at >= ?
           UNION SELECT substr(created_at, 1, 10) FROM messages WHERE sender_id = ? AND created_at >= ?
           UNION SELECT substr(viewed_at, 1, 10) FROM listing_views WHERE viewer_id = ? AND viewed_at >= ?
         )`,
      )
      .get(user.id, since30, user.id, since30, user.id, since30, user.id, since30)
    const categories = db
      .prepare(
        `SELECT c.name, COUNT(o.id) AS count FROM offers o
         JOIN listings l ON l.id = o.listing_id JOIN categories c ON c.id = l.category_id
         WHERE o.buyer_id = ? GROUP BY c.id ORDER BY count DESC LIMIT 6`,
      )
      .all(user.id)
    const catTotal = categories.reduce((sum, row) => sum + row.count, 0) || 1
    return {
      body: {
        role: 'buyer',
        views: viewsRow.count,
        offers: offersRow.count,
        value: monthRow.total,
        activeDays: activeDaysRow.count,
        weekly,
        weeklyTotal: weekly.reduce((a, b) => a + b, 0),
        categories: categories.map((row) => ({ name: row.name, percent: Math.round((row.count / catTotal) * 100) })),
      },
    }
  })
}

