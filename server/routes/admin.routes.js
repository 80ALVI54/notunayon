import { nowIso, transaction } from '../db.js'
import { requireRole } from '../auth.js'
import { badRequest, conflict, notFound } from '../errors.js'
import { parsePagination, requireEnum, requireId, requireQueryString, requireString } from '../validate.js'
import {
  LISTING_SELECT,
  ORDER_SELECT,
  audit,
  getSetting,
  loadListing,
  mapListing,
  mapOrder,
  mapRequest,
  mapUser,
  notify,
  setSetting,
} from '../utils.js'

const lastSevenDays = () => {
  const days = []
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date()
    d.setUTCHours(0, 0, 0, 0)
    d.setUTCDate(d.getUTCDate() - i)
    days.push(d.toISOString().slice(0, 10))
  }
  return days
}

export function registerAdminRoutes(router) {
  const admin = (ctx) => requireRole(ctx, ['admin'])

  router.get('/api/admin/stats', (ctx) => {
    admin(ctx)
    const { db } = ctx
    const count = (sql, ...params) => db.prepare(sql).get(...params).count
    const days = lastSevenDays()
    const weekly = days.map((day) =>
      count("SELECT COUNT(*) AS count FROM listings WHERE substr(created_at, 1, 10) = ?", day),
    )
    const categories = db
      .prepare(
        `SELECT c.name, COUNT(l.id) AS count FROM categories c
         LEFT JOIN listings l ON l.category_id = c.id AND l.status = 'active' AND l.paused = 0
         GROUP BY c.id HAVING count > 0 ORDER BY count DESC`,
      )
      .all()
    const catTotal = categories.reduce((sum, row) => sum + row.count, 0) || 1
    const revenue = db.prepare("SELECT COALESCE(SUM(total_amount),0) AS total FROM orders WHERE status = 'Completed'").get().total
    return {
      body: {
        totalUsers: count('SELECT COUNT(*) AS count FROM users'),
        buyers: count("SELECT COUNT(*) AS count FROM users WHERE role = 'buyer'"),
        sellers: count("SELECT COUNT(*) AS count FROM users WHERE role = 'seller'"),
        activeListings: count("SELECT COUNT(*) AS count FROM listings WHERE status = 'active' AND paused = 0"),
        pendingVerifications: count("SELECT COUNT(*) AS count FROM users WHERE role = 'seller' AND status = 'pending'"),
        transactions: count('SELECT COUNT(*) AS count FROM orders'),
        openReports: count("SELECT COUNT(*) AS count FROM reports WHERE status = 'open'"),
        weekly,
        categories: categories.map((row) => ({ name: row.name, percent: Math.round((row.count / catTotal) * 100) })),
        completedRevenue: revenue,
        recentUsers: db
          .prepare('SELECT * FROM users ORDER BY created_at DESC LIMIT 5')
          .all()
          .map(mapUser),
      },
    }
  })

  router.get('/api/admin/users', (ctx) => {
    admin(ctx)
    const { db, query } = ctx
    const clauses = []
    const params = []
    const roleFilter = requireEnum(query.role, 'Role', ['buyer', 'seller', 'admin'], { optional: true })
    const statusFilter = requireEnum(query.status, 'Status', ['active', 'pending', 'approved', 'rejected', 'suspended'], { optional: true })
    const search = requireQueryString(query.q, 'Search', { max: 120 }).toLowerCase()
    if (roleFilter) {
      clauses.push('role = ?')
      params.push(roleFilter)
    }
    if (statusFilter) {
      clauses.push('status = ?')
      params.push(statusFilter)
    }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : ''
    let rows = db.prepare(`SELECT * FROM users ${where} ORDER BY created_at DESC`).all(...params).map(mapUser)
    if (search) {
      const q = search
      rows = rows.filter((u) =>
        `${u.name} ${u.business} ${u.email} ${u.phone} ${u.location}`.toLowerCase().includes(q),
      )
    }
    return { body: { items: rows, total: rows.length } }
  })

  router.patch('/api/admin/users/:id/status', (ctx) => {
    const me = admin(ctx)
    const { db, params, body } = ctx
    const id = Number(params.id)
    if (!Number.isInteger(id) || id <= 0) throw badRequest('User id is not valid.')
    const target = db.prepare('SELECT * FROM users WHERE id = ?').get(id)
    if (!target) throw notFound('User not found.')
    if (target.role === 'admin') throw badRequest('Administrator accounts cannot be modified here.')
    const status = requireEnum(body.status, 'Status', ['active', 'approved', 'rejected', 'suspended'])
    const finalStatus = target.role === 'seller' ? (status === 'active' ? 'approved' : status) : status === 'approved' ? 'active' : status
    const note = requireString(body.note, 'Note', { optional: true, max: 500 })
    transaction(db, () => {
      db.prepare('UPDATE users SET status = ?, updated_at = ? WHERE id = ?').run(finalStatus, nowIso(), id)
      if (['suspended', 'rejected'].includes(finalStatus)) {
        db.prepare('DELETE FROM sessions WHERE user_id = ?').run(id)
      }
      notify(
        db,
        id,
        'account_status',
        'Account status updated',
        `Your account status is now: ${finalStatus}.${note ? ` ${note}` : ''}`,
        target.role === 'seller' ? '/seller-dashboard' : '/buyer-dashboard',
      )
      audit(db, me.id, 'user.status.' + finalStatus, 'user', id, `${target.email}${note ? ` — ${note}` : ''}`)
    })
    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(id)
    return { body: { user: mapUser(updated), message: `User marked ${finalStatus}.` } }
  })

  router.get('/api/admin/listings', (ctx) => {
    admin(ctx)
    const { db, query } = ctx
    const clauses = []
    const params = []
    const statusFilter = requireEnum(query.status, 'Status', ['active', 'paused', 'removed'], { optional: true })
    const search = requireQueryString(query.q, 'Search', { max: 120 }).toLowerCase()
    if (statusFilter) {
      clauses.push('l.status = ?')
      params.push(statusFilter)
    }
    if (query.sellerId !== undefined && query.sellerId !== '') {
      const sellerId = Number(query.sellerId)
      if (!Number.isInteger(sellerId) || sellerId <= 0) throw badRequest('Seller id is not valid.')
      clauses.push('l.seller_id = ?')
      params.push(sellerId)
    }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : ''
    let rows = db.prepare(`${LISTING_SELECT} ${where} ORDER BY l.created_at DESC`).all(...params).map((row) => mapListing(row))
    if (search) {
      const q = search
      rows = rows.filter((l) => `${l.name} ${l.seller} ${l.location}`.toLowerCase().includes(q))
    }
    return { body: { items: rows, total: rows.length } }
  })

  router.patch('/api/admin/listings/:id/status', (ctx) => {
    const me = admin(ctx)
    const { db, params, body } = ctx
    const id = requireId(params.id)
    const listing = db.prepare('SELECT * FROM listings WHERE id = ?').get(id)
    if (!listing) throw notFound('Listing not found.')
    const status = requireEnum(body.status, 'Status', ['active', 'paused', 'removed'])
    const paused = status === 'active' ? 0 : 1
    transaction(db, () => {
      db.prepare('UPDATE listings SET status = ?, paused = ?, updated_at = ? WHERE id = ?').run(status, paused, nowIso(), id)
      notify(
        db,
        listing.seller_id,
        'listing_moderation',
        'Listing status changed by admin',
        `${listing.name} is now ${status}.`,
        '/seller-dashboard/listings',
      )
      audit(db, me.id, 'listing.status.' + status, 'listing', id, listing.name)
    })
    return { body: { listing: loadListing(db, id), message: `Listing marked ${status}.` } }
  })

  // ---------- Categories ----------
  router.get('/api/admin/categories', (ctx) => {
    admin(ctx)
    const rows = ctx.db
      .prepare(
        `SELECT c.*,
           (SELECT COUNT(*) FROM listings l WHERE l.category_id = c.id) AS listing_count,
           (SELECT COUNT(*) FROM listings l WHERE l.category_id = c.id AND l.status = 'active' AND l.paused = 0) AS active_listing_count
         FROM categories c ORDER BY c.id`,
      )
      .all()
    return { body: { items: rows } }
  })

  router.post('/api/admin/categories', (ctx) => {
    const me = admin(ctx)
    const { db, body } = ctx
    const name = requireString(body.name, 'Category name', { max: 120 })
    const labelBn = requireString(body.label_bn, 'Bangla label', { optional: true, max: 160 })
    if (db.prepare('SELECT 1 FROM categories WHERE name = ? COLLATE NOCASE').get(name)) {
      throw conflict('A category with this name already exists.')
    }
    const info = db.prepare('INSERT INTO categories (name, label_bn, created_at) VALUES (?, ?, ?)').run(name, labelBn, nowIso())
    audit(db, me.id, 'category.create', 'category', String(info.lastInsertRowid), name)
    return { status: 201, body: { category: db.prepare('SELECT * FROM categories WHERE id = ?').get(Number(info.lastInsertRowid)) } }
  })

  router.put('/api/admin/categories/:id', (ctx) => {
    const me = admin(ctx)
    const { db, params, body } = ctx
    const id = Number(params.id)
    const category = db.prepare('SELECT * FROM categories WHERE id = ?').get(id)
    if (!category) throw notFound('Category not found.')
    const name = body.name !== undefined ? requireString(body.name, 'Category name', { max: 120 }) : category.name
    const labelBn = body.label_bn !== undefined ? requireString(body.label_bn, 'Bangla label', { optional: true, max: 160 }) : category.label_bn
    const clash = db.prepare('SELECT id FROM categories WHERE name = ? COLLATE NOCASE AND id != ?').get(name, id)
    if (clash) throw conflict('A category with this name already exists.')
    db.prepare('UPDATE categories SET name = ?, label_bn = ? WHERE id = ?').run(name, labelBn, id)
    audit(db, me.id, 'category.update', 'category', String(id), `${category.name} -> ${name}`)
    return { body: { category: db.prepare('SELECT * FROM categories WHERE id = ?').get(id) } }
  })

  router.delete('/api/admin/categories/:id', (ctx) => {
    const me = admin(ctx)
    const { db, params } = ctx
    const id = Number(params.id)
    const category = db.prepare('SELECT * FROM categories WHERE id = ?').get(id)
    if (!category) throw notFound('Category not found.')
    const listings = db.prepare('SELECT COUNT(*) AS count FROM listings WHERE category_id = ?').get(id).count
    const requests = db.prepare('SELECT COUNT(*) AS count FROM buyer_requests WHERE category_id = ?').get(id).count
    if (listings > 0 || requests > 0) {
      throw conflict('This category is in use by listings or buyer requests. Reassign them first.')
    }
    db.prepare('DELETE FROM categories WHERE id = ?').run(id)
    audit(db, me.id, 'category.delete', 'category', String(id), category.name)
    return { status: 204 }
  })

  // ---------- Requests / orders / reports / contact ----------
  router.get('/api/admin/requests', (ctx) => {
    admin(ctx)
    const rows = ctx.db
      .prepare(
        `SELECT r.*, c.name AS category_name, COALESCE(NULLIF(u.business_name, ''), u.name) AS buyer_name
         FROM buyer_requests r JOIN categories c ON c.id = r.category_id JOIN users u ON u.id = r.buyer_id
         ORDER BY r.created_at DESC`,
      )
      .all()
      .map(mapRequest)
    return { body: { items: rows } }
  })

  router.get('/api/admin/orders', (ctx) => {
    admin(ctx)
    const { page, pageSize, offset } = parsePagination(ctx.query, { defaultPageSize: 100, maxPageSize: 200 })
    const rows = ctx.db.prepare(`${ORDER_SELECT} ORDER BY o.created_at DESC`).all().map(mapOrder)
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

  router.get('/api/admin/reports', (ctx) => {
    admin(ctx)
    const rows = ctx.db
      .prepare(
        `SELECT r.*, l.name AS listing_name, COALESCE(NULLIF(u.business_name, ''), u.name) AS reporter_name
         FROM reports r
         LEFT JOIN listings l ON l.id = r.listing_id
         LEFT JOIN users u ON u.id = r.reporter_id
         ORDER BY CASE r.status WHEN 'open' THEN 0 ELSE 1 END, r.created_at DESC`,
      )
      .all()
    return {
      body: {
        items: rows.map((row) => ({
          id: row.id,
          listing_id: row.listing_id,
          listing_name: row.listing_name,
          reporter: row.reporter_name || '',
          reason: row.reason,
          details: row.details,
          status: row.status,
          resolution: row.resolution,
          created_at: row.created_at,
        })),
      },
    }
  })

  router.patch('/api/admin/reports/:id', (ctx) => {
    const me = admin(ctx)
    const { db, params, body } = ctx
    const id = Number(params.id)
    const report = db.prepare('SELECT * FROM reports WHERE id = ?').get(id)
    if (!report) throw notFound('Report not found.')
    const status = requireEnum(body.status, 'Status', ['open', 'resolved', 'dismissed'])
    const resolution = requireString(body.resolution, 'Resolution', { optional: true, max: 2000 })
    transaction(db, () => {
      db.prepare('UPDATE reports SET status = ?, resolution = ?, resolved_by = ?, resolved_at = ? WHERE id = ?').run(
        status,
        resolution,
        status === 'open' ? null : me.id,
        status === 'open' ? null : nowIso(),
        id,
      )
      audit(db, me.id, 'report.' + status, 'report', String(id), resolution)
    })
    return { body: { message: `Report marked ${status}.` } }
  })

  router.get('/api/admin/contact-messages', (ctx) => {
    admin(ctx)
    const items = ctx.db.prepare('SELECT * FROM contact_messages ORDER BY created_at DESC').all()
    return { body: { items } }
  })

  router.patch('/api/admin/contact-messages/:id', (ctx) => {
    const me = admin(ctx)
    const id = Number(ctx.params.id)
    if (!Number.isInteger(id) || id <= 0) throw badRequest('Message id is not valid.')
    const status = requireEnum(ctx.body.status, 'Status', ['new', 'handled'])
    const row = ctx.db.prepare('SELECT id FROM contact_messages WHERE id = ?').get(id)
    if (!row) throw notFound('Message not found.')
    ctx.db.prepare('UPDATE contact_messages SET status = ? WHERE id = ?').run(status, id)
    audit(ctx.db, me.id, 'contact_message.' + status, 'contact_message', String(id), '')
    return { body: { message: 'Message updated.' } }
  })

  router.get('/api/admin/security-events', (ctx) => {
    admin(ctx)
    const { page, pageSize, offset } = parsePagination(ctx.query, { defaultPageSize: 100, maxPageSize: 200 })
    const type = requireQueryString(ctx.query.type, 'Type', { max: 80 })
    const severity = requireEnum(ctx.query.severity, 'Severity', ['info', 'warning', 'critical'], { optional: true })
    const clauses = []
    const params = []
    if (type) {
      clauses.push('type LIKE ?')
      params.push(`${type}%`)
    }
    if (severity) {
      clauses.push('severity = ?')
      params.push(severity)
    }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : ''
    const total = ctx.db.prepare(`SELECT COUNT(*) AS count FROM security_events ${where}`).get(...params).count
    const items = ctx.db
      .prepare(`SELECT * FROM security_events ${where} ORDER BY id DESC LIMIT ? OFFSET ?`)
      .all(...params, pageSize, offset)
    return { body: { items, total, page, pageSize, totalPages: Math.max(1, Math.ceil(total / pageSize)) } }
  })

  // ---------- Settings / audit ----------
  router.get('/api/admin/settings', (ctx) => {
    admin(ctx)
    return {
      body: {
        require_seller_verification: getSetting(ctx.db, 'require_seller_verification', 'true') !== 'false',
      },
    }
  })

  router.put('/api/admin/settings', (ctx) => {
    const me = admin(ctx)
    const { db, body } = ctx
    if (body.require_seller_verification !== undefined) {
      setSetting(db, 'require_seller_verification', body.require_seller_verification ? 'true' : 'false')
      audit(db, me.id, 'settings.update', 'settings', 'require_seller_verification', String(Boolean(body.require_seller_verification)))
    }
    return {
      body: {
        message: 'Settings saved.',
        require_seller_verification: getSetting(db, 'require_seller_verification', 'true') !== 'false',
      },
    }
  })

  router.get('/api/admin/audit-logs', (ctx) => {
    admin(ctx)
    const rows = ctx.db
      .prepare(
        `SELECT a.*, COALESCE(NULLIF(u.business_name, ''), u.name) AS admin_name
         FROM audit_logs a LEFT JOIN users u ON u.id = a.admin_id
         ORDER BY a.created_at DESC LIMIT 200`,
      )
      .all()
    return { body: { items: rows } }
  })
}
