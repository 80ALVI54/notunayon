import crypto from 'node:crypto'
import { nowIso, transaction } from '../db.js'
import { requireAuth, requireRole } from '../auth.js'
import { badRequest, conflict, forbidden, notFound } from '../errors.js'
import {
  parsePagination,
  requireEnum,
  requireId,
  requireNumber,
  requireQueryString,
  requireString,
  slugify,
} from '../validate.js'
import {
  LISTING_SELECT,
  OFFER_SELECT,
  getSetting,
  loadListing,
  mapListing,
  mapOffer,
  mapRequest,
  notify,
  parseSmartQuery,
  smartMatches,
  toKg,
} from '../utils.js'

const DEFAULT_CATEGORY_PHOTO = {
  'Animal manure': '/products/cattle-manure.jpg',
  'Poultry waste': '/products/poultry-litter.jpg',
  'Rice by-products': '/products/rice-husk.jpg',
  'Crop residues': '/products/rice-straw.jpg',
  'Coconut by-products': '/products/coconut-husk.jpg',
  'Other agricultural residues': '/products/sugarcane-bagasse.jpg',
}

function makeListingId(db, name) {
  const base = slugify(name) || 'listing'
  for (let i = 0; i < 5; i += 1) {
    const id = `${base}-${crypto.randomBytes(3).toString('hex')}`
    if (!db.prepare('SELECT 1 FROM listings WHERE id = ?').get(id)) return id
  }
  return `listing-${crypto.randomBytes(8).toString('hex')}`
}

function resolveCategory(db, body) {
  if (body.category_id !== undefined) {
    const byId = db.prepare('SELECT * FROM categories WHERE id = ?').get(Number(body.category_id))
    if (!byId) throw badRequest('Unknown category.', { field: 'category' })
    return byId
  }
  const name = requireString(body.category, 'Category', { max: 120 })
  const category = db.prepare('SELECT * FROM categories WHERE name = ? COLLATE NOCASE').get(name)
  if (!category) throw badRequest('Unknown category.', { field: 'category' })
  return category
}

function validateImage(value) {
  if (value === undefined || value === null || value === '') return ''
  const image = requireString(value, 'Image', { max: 500, multiline: false })
  // Only local product images and files uploaded through the API are allowed.
  if (/^\/products\/[A-Za-z0-9._-]+$/.test(image) || /^\/uploads\/[A-Za-z0-9._-]+$/.test(image)) {
    return image
  }
  throw badRequest('Image must be an uploaded file or a product image path.', { field: 'image' })
}

function listingFields(db, body, existing = null) {
  const name = body.name !== undefined ? requireString(body.name, 'Material name', { max: 160 }) : existing?.name
  if (!name) throw badRequest('Material name is required.', { field: 'name' })
  const category = body.category !== undefined || body.category_id !== undefined ? resolveCategory(db, body) : null
  if (!existing && !category) throw badRequest('Category is required.', { field: 'category' })
  const price =
    body.price !== undefined ? requireNumber(body.price, 'Price', { min: 0.01, max: 10000000 }) : existing?.price
  const unit =
    body.unit !== undefined || body.priceUnit !== undefined
      ? requireEnum(body.unit ?? body.priceUnit, 'Price unit', ['kg', 'MT', 'bag'])
      : existing?.unit
  if (!existing && (price === undefined || price === null)) throw badRequest('Price is required.', { field: 'price' })
  const quantityUnit =
    body.quantityUnit !== undefined
      ? requireEnum(body.quantityUnit, 'Quantity unit', ['MT', 'tonnes', 'kg', 'bags'])
      : existing?.quantity_unit
  if (!existing && body.quantity === undefined) throw badRequest('Quantity is required.', { field: 'quantity' })
  const quantityKg =
    body.quantity !== undefined
      ? toKg(requireNumber(body.quantity, 'Quantity', { min: 0.001, max: 100000000 }), quantityUnit)
      : existing?.quantity_kg
  const location =
    body.location !== undefined
      ? requireString(body.location, 'Location', { max: 120 })
      : existing?.location
  if (!existing && !location) throw badRequest('Location is required.', { field: 'location' })
  return {
    name,
    category_id: category ? category.id : existing.category_id,
    price,
    unit,
    quantity_kg: quantityKg,
    quantity_unit: quantityUnit,
    location,
    condition:
      body.condition !== undefined
        ? requireString(body.condition, 'Condition', { max: 120 })
        : existing?.condition ?? 'Dry',
    availability:
      body.availability !== undefined
        ? requireString(body.availability, 'Availability', { max: 120 })
        : existing?.availability ?? 'Available now',
    frequency:
      body.frequency !== undefined
        ? requireString(body.frequency, 'Frequency', { max: 120 })
        : existing?.frequency ?? 'One-time',
    minimum:
      body.minimum !== undefined
        ? requireNumber(body.minimum, 'Minimum order', { min: 0, max: 100000000 })
        : existing?.minimum ?? 1,
    description:
      body.description !== undefined
        ? requireString(body.description, 'Description', { optional: true, max: 4000 })
        : existing?.description ?? '',
    image:
      body.image !== undefined || body.imageUrl !== undefined
        ? validateImage(body.image ?? body.imageUrl)
        : existing?.image ?? '',
    negotiable:
      body.negotiable !== undefined ? (body.negotiable ? 1 : 0) : existing?.negotiable ?? 1,
  }
}

function fetchPublicListings(db, query) {
  const { page, pageSize, offset } = parsePagination(query, { defaultPageSize: 12, maxPageSize: 200 })
  const searchText = requireQueryString(query.q, 'Search', { max: 200 })
  const categoryFilter = requireQueryString(query.category, 'Category', { max: 120 })
  const locationFilter = requireQueryString(query.location, 'Location', { max: 120 })
  const conditionFilter = requireQueryString(query.condition, 'Condition', { max: 120 })
  const availabilityFilter = requireQueryString(query.availability, 'Availability', { max: 120 })
  const sort = requireEnum(query.sort, 'Sort', ['recommended', 'price-low', 'price-high', 'quantity', 'newest'], {
    optional: true,
    defaultValue: 'recommended',
  })
  const queryNumber = (value, field) =>
    value === undefined || value === '' ? null : requireNumber(value, field, { min: 0, max: 100000000 })
  const minPrice = queryNumber(query.minPrice, 'Minimum price')
  const maxPrice = queryNumber(query.maxPrice, 'Maximum price')
  const minQty = queryNumber(query.minQty, 'Minimum quantity')
  let sellerFilter = null
  if (query.sellerId !== undefined && query.sellerId !== '') {
    sellerFilter = requireNumber(query.sellerId, 'Seller id', { min: 1, max: 1000000000 })
  }
  const parsedQuery = parseSmartQuery(searchText)
  const clauses = ["l.status = 'active'", 'l.paused = 0']
  const params = []
  if (categoryFilter) {
    clauses.push('c.name = ? COLLATE NOCASE')
    params.push(categoryFilter)
  }
  if (locationFilter) {
    clauses.push('l.location = ? COLLATE NOCASE')
    params.push(locationFilter)
  }
  if (conditionFilter) {
    clauses.push('l.condition = ?')
    params.push(conditionFilter)
  }
  if (availabilityFilter) {
    clauses.push('l.availability = ?')
    params.push(availabilityFilter)
  }
  if (minPrice !== null) {
    clauses.push('l.price >= ?')
    params.push(minPrice)
  }
  if (maxPrice !== null) {
    clauses.push('l.price <= ?')
    params.push(maxPrice)
  }
  if (minQty !== null) {
    clauses.push('l.quantity_kg >= ?')
    params.push(minQty * 1000)
  }
  if (parsedQuery.priceLimit !== null) {
    // Smart search price limit is compared against the listed price, same as the original UI.
    clauses.push('l.price <= ?')
    params.push(parsedQuery.priceLimit)
  }
  if (parsedQuery.minQuantityKg !== null) {
    clauses.push('l.quantity_kg >= ?')
    params.push(parsedQuery.minQuantityKg)
  }
  if (sellerFilter !== null) {
    clauses.push('l.seller_id = ?')
    params.push(sellerFilter)
  }

  const rows = db
    .prepare(`${LISTING_SELECT} WHERE ${clauses.join(' AND ')}`)
    .all(...params)
  const tagsByListing = new Map()
  if (rows.length) {
    const tagRows = db.prepare('SELECT listing_id, tag FROM listing_tags').all()
    for (const tag of tagRows) {
      if (!tagsByListing.has(tag.listing_id)) tagsByListing.set(tag.listing_id, [])
      tagsByListing.get(tag.listing_id).push(tag.tag)
    }
  }
  let items = rows
    .map((row) => mapListing(row, tagsByListing.get(row.id) || []))
    .filter((listing) => smartMatches(listing, parsedQuery))

  if (sort === 'price-low') items.sort((a, b) => a.price - b.price)
  else if (sort === 'price-high') items.sort((a, b) => b.price - a.price)
  else if (sort === 'quantity') items.sort((a, b) => b.quantity_kg - a.quantity_kg)
  else if (sort === 'newest' || sort === 'recommended') {
    items.sort((a, b) => (a.created_at < b.created_at ? 1 : a.created_at > b.created_at ? -1 : 0))
  }

  const total = items.length
  const paged = items.slice(offset, offset + pageSize)
  return {
    items: paged,
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  }
}

function recordView(db, listingId, viewerId) {
  const now = nowIso()
  db.prepare('UPDATE listings SET views = views + 1 WHERE id = ?').run(listingId)
  db.prepare('INSERT INTO listing_views (listing_id, viewer_id, viewed_at) VALUES (?, ?, ?)').run(
    listingId,
    viewerId || null,
    now,
  )
}

function isParticipant(user, offer) {
  return user.id === offer.buyer_id || user.id === offer.seller_id || user.role === 'admin'
}

function createOrderFromOffer(db, offer, pricePerKg) {
  const listing = db.prepare('SELECT * FROM listings WHERE id = ?').get(offer.listing_id)
  if (!listing || listing.status === 'removed') {
    throw conflict('This listing is no longer available.')
  }
  const result = db
    .prepare(
      "UPDATE listings SET quantity_kg = quantity_kg - ?, updated_at = ? WHERE id = ? AND quantity_kg >= ? AND status != 'removed'",
    )
    .run(offer.quantity_kg, nowIso(), listing.id, offer.quantity_kg)
  if (Number(result.changes) === 0) {
    throw conflict('There is not enough stock left in this listing to accept the offer.')
  }
  const total = Math.round(pricePerKg * offer.quantity_kg * 100) / 100
  const now = nowIso()
  const inserted = db
    .prepare(
      `INSERT INTO orders (order_no, listing_id, offer_id, buyer_id, seller_id, material, quantity_kg, unit_price, total_amount, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Confirmed', ?, ?)`,
    )
    .run(
      `TMP-${crypto.randomBytes(6).toString('hex')}`,
      listing.id,
      offer.id,
      offer.buyer_id,
      offer.seller_id,
      offer.material,
      offer.quantity_kg,
      pricePerKg,
      total,
      now,
      now,
    )
  const dbId = Number(inserted.lastInsertRowid)
  const orderNo = `NT-${new Date().getFullYear()}-${String(dbId).padStart(4, '0')}`
  db.prepare('UPDATE orders SET order_no = ? WHERE id = ?').run(orderNo, dbId)
  db.prepare("UPDATE offers SET status = 'Accepted', order_id = ?, updated_at = ? WHERE id = ?").run(
    dbId,
    now,
    offer.id,
  )
  const listingAfter = db.prepare('SELECT quantity_kg FROM listings WHERE id = ?').get(listing.id)
  if (listingAfter.quantity_kg <= 0) {
    db.prepare("UPDATE listings SET status = 'paused', paused = 1 WHERE id = ?").run(listing.id)
  }
  return { dbId, orderNo }
}

export function registerMarketRoutes(router) {
  // ---------- Categories ----------
  router.get('/api/categories', (ctx) => {
    const rows = ctx.db
      .prepare(
        `SELECT c.*,
          (SELECT COUNT(*) FROM listings l WHERE l.category_id = c.id) AS listing_count,
          (SELECT COUNT(*) FROM listings l WHERE l.category_id = c.id AND l.status = 'active' AND l.paused = 0) AS active_listing_count
         FROM categories c ORDER BY c.id`,
      )
      .all()
    return {
      body: {
        items: rows.map((row) => ({
          id: row.id,
          name: row.name,
          label_bn: row.label_bn,
          listing_count: row.listing_count,
          active_listing_count: row.active_listing_count,
        })),
      },
    }
  })

  // Public counters computed from real database rows (no demo or hardcoded numbers).
  router.get('/api/stats', (ctx) => {
    const { db } = ctx
    const count = (sql) => db.prepare(sql).get().count
    const exchangedKg = db
      .prepare("SELECT COALESCE(SUM(quantity_kg), 0) AS total FROM orders WHERE status = 'Completed'")
      .get().total
    return {
      body: {
        activeListings: count("SELECT COUNT(*) AS count FROM listings WHERE status = 'active' AND paused = 0"),
        verifiedProducers: count("SELECT COUNT(*) AS count FROM users WHERE role = 'seller' AND status = 'approved'"),
        registeredBuyers: count("SELECT COUNT(*) AS count FROM users WHERE role = 'buyer' AND status = 'active'"),
        materialsExchangedKg: exchangedKg,
      },
    }
  })

  // ---------- Listings ----------
  router.get('/api/listings', (ctx) => {
    return { body: fetchPublicListings(ctx.db, ctx.query) }
  })

  router.get('/api/listings/mine', (ctx) => {
    const user = requireRole(ctx, ['seller', 'admin'])
    const rows = ctx.db
      .prepare(`${LISTING_SELECT} WHERE l.seller_id = ? ORDER BY l.created_at DESC`)
      .all(user.id)
    const tagRows = ctx.db.prepare('SELECT listing_id, tag FROM listing_tags').all()
    const tagsBy = new Map()
    for (const tag of tagRows) {
      if (!tagsBy.has(tag.listing_id)) tagsBy.set(tag.listing_id, [])
      tagsBy.get(tag.listing_id).push(tag.tag)
    }
    return {
      body: {
        items: rows.map((row) => mapListing(row, tagsBy.get(row.id) || [])),
      },
    }
  })

  router.post('/api/listings', (ctx) => {
    const user = requireRole(ctx, ['seller'])
    const { db, body } = ctx
    const requireVerification = getSetting(db, 'require_seller_verification', 'true') !== 'false'
    if (user.status !== 'approved' && requireVerification) {
      throw forbidden('Your seller profile must be approved before you can publish listings.')
    }
    const fields = listingFields(db, body)
    const category = db.prepare('SELECT name FROM categories WHERE id = ?').get(fields.category_id)
    const image = fields.image || DEFAULT_CATEGORY_PHOTO[category.name] || '/products/rice-husk.jpg'
    const id = makeListingId(db, fields.name)
    const now = nowIso()
    transaction(db, () => {
      db.prepare(
        `INSERT INTO listings (id, seller_id, name, category_id, price, unit, quantity_kg, quantity_unit, location, condition, availability, frequency, minimum, description, image, color, negotiable, paused, status, views, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'active', 0, ?, ?)`,
      ).run(
        id,
        user.id,
        fields.name,
        fields.category_id,
        fields.price,
        fields.unit,
        fields.quantity_kg,
        fields.quantity_unit,
        fields.location,
        fields.condition,
        fields.availability,
        fields.frequency,
        fields.minimum,
        fields.description,
        image,
        fields.color || '#98764f',
        fields.negotiable,
        now,
        now,
      )
      db.prepare('INSERT OR IGNORE INTO listing_tags (listing_id, tag) VALUES (?, ?)').run(id, 'Listed online')
    })
    return { status: 201, body: { listing: loadListing(db, id), message: 'Listing published.' } }
  },
  { userRateLimit: { limit: 20, windowMs: 60 * 60 * 1000 } })

  router.get('/api/listings/:id', (ctx) => {
    const { db, params, user } = ctx
    const id = requireId(params.id)
    const listing = loadListing(db, id)
    if (!listing) throw notFound('Listing not found.')
    const owner = user && (user.id === listing.seller_id || user.role === 'admin')
    if (listing.status !== 'active' || listing.paused) {
      if (!owner) throw notFound('Listing not found.')
    } else if (!owner) {
      recordView(db, id, user?.id)
      listing.views += 1
    }
    const seller = db.prepare('SELECT * FROM users WHERE id = ?').get(listing.seller_id)
    return {
      body: {
        listing,
        seller: seller
          ? {
              id: seller.id,
              name: seller.business_name || seller.name,
              location: seller.location,
              status: seller.status,
              verified: seller.status === 'approved',
              created_at: seller.created_at,
            }
          : null,
      },
    }
  })

  router.put('/api/listings/:id', (ctx) => {
    const user = requireRole(ctx, ['seller', 'admin'])
    const { db, params, body } = ctx
    const id = requireId(params.id)
    const existing = db.prepare('SELECT * FROM listings WHERE id = ?').get(id)
    if (!existing) throw notFound('Listing not found.')
    if (existing.seller_id !== user.id) throw forbidden('You can only edit your own listings.')
    if (existing.status === 'removed') throw conflict('This listing was removed and cannot be edited.')
    if (user.status !== 'approved' && getSetting(db, 'require_seller_verification', 'true') !== 'false') {
      throw forbidden('Your seller profile must be approved before you can edit listings.')
    }
    const fields = listingFields(db, body, existing)
    const category = db.prepare('SELECT name FROM categories WHERE id = ?').get(fields.category_id)
    const image = fields.image || DEFAULT_CATEGORY_PHOTO[category.name] || existing.image
    db.prepare(
      `UPDATE listings SET name = ?, category_id = ?, price = ?, unit = ?, quantity_kg = ?, quantity_unit = ?, location = ?, condition = ?, availability = ?, frequency = ?, minimum = ?, description = ?, image = ?, negotiable = ?, updated_at = ? WHERE id = ?`,
    ).run(
      fields.name,
      fields.category_id,
      fields.price,
      fields.unit,
      fields.quantity_kg,
      fields.quantity_unit,
      fields.location,
      fields.condition,
      fields.availability,
      fields.frequency,
      fields.minimum,
      fields.description,
      image,
      fields.negotiable,
      nowIso(),
      id,
    )
    return { body: { listing: loadListing(db, id), message: 'Listing updated.' } }
  })

  router.patch('/api/listings/:id/pause', (ctx) => {
    const user = requireRole(ctx, ['seller', 'admin'])
    const { db, params, body } = ctx
    const id = requireId(params.id)
    const existing = db.prepare('SELECT * FROM listings WHERE id = ?').get(id)
    if (!existing) throw notFound('Listing not found.')
    if (existing.seller_id !== user.id) throw forbidden('You can only manage your own listings.')
    if (existing.status === 'removed') throw conflict('This listing was removed.')
    const paused = Boolean(body.paused)
    db.prepare('UPDATE listings SET paused = ?, status = ?, updated_at = ? WHERE id = ?').run(
      paused ? 1 : 0,
      paused ? 'paused' : 'active',
      nowIso(),
      id,
    )
    return { body: { listing: loadListing(db, id), message: paused ? 'Listing paused.' : 'Listing activated.' } }
  })

  router.delete('/api/listings/:id', (ctx) => {
    const user = requireRole(ctx, ['seller', 'admin'])
    const { db, params } = ctx
    const id = requireId(params.id)
    const existing = db.prepare('SELECT * FROM listings WHERE id = ?').get(id)
    if (!existing) throw notFound('Listing not found.')
    if (existing.seller_id !== user.id && user.role !== 'admin') {
      throw forbidden('You can only delete your own listings.')
    }
    db.prepare("UPDATE listings SET status = 'removed', paused = 1, updated_at = ? WHERE id = ?").run(nowIso(), id)
    return { status: 204 }
  })

  router.post('/api/listings/:id/report', (ctx) => {
    const user = requireAuth(ctx)
    const { db, params, body } = ctx
    const id = requireId(params.id)
    const listing = db.prepare('SELECT id FROM listings WHERE id = ?').get(id)
    if (!listing) throw notFound('Listing not found.')
    const reason = requireString(body.reason, 'Reason', { max: 200 })
    const details = requireString(body.details, 'Details', { optional: true, max: 2000 })
    db.prepare('INSERT INTO reports (reporter_id, listing_id, reason, details, created_at) VALUES (?, ?, ?, ?, ?)').run(
      user.id,
      id,
      reason,
      details,
      nowIso(),
    )
    const admins = db.prepare("SELECT id FROM users WHERE role = 'admin'").all()
    for (const admin of admins) {
      notify(db, admin.id, 'listing_reported', 'New listing report', `${reason} (listing ${id})`, '/admin/reports')
    }
    return { status: 201, body: { message: 'Report submitted. Thank you.' } }
  }, { userRateLimit: { limit: 20, windowMs: 60 * 60 * 1000 } })

  // ---------- Saved listings ----------
  router.get('/api/saved', (ctx) => {
    const user = requireAuth(ctx)
    const rows = ctx.db
      .prepare(`${LISTING_SELECT} JOIN saved_listings s ON s.listing_id = l.id WHERE s.user_id = ? AND l.status = 'active' ORDER BY s.created_at DESC`)
      .all(user.id)
    return {
      body: {
        ids: rows.map((row) => row.id),
        items: rows.map((row) => mapListing(row)),
      },
    }
  })

  router.post('/api/saved/:listingId', (ctx) => {
    const user = requireAuth(ctx)
    const id = requireId(ctx.params.listingId)
    const listing = ctx.db.prepare('SELECT id, status FROM listings WHERE id = ?').get(id)
    if (!listing || listing.status !== 'active') throw notFound('Listing not found.')
    ctx.db
      .prepare('INSERT OR IGNORE INTO saved_listings (user_id, listing_id, created_at) VALUES (?, ?, ?)')
      .run(user.id, id, nowIso())
    return { status: 201, body: { saved: true } }
  })

  router.delete('/api/saved/:listingId', (ctx) => {
    const user = requireAuth(ctx)
    const id = requireId(ctx.params.listingId)
    ctx.db.prepare('DELETE FROM saved_listings WHERE user_id = ? AND listing_id = ?').run(user.id, id)
    return { status: 204 }
  })

  // ---------- Buyer requests ----------
  router.get('/api/requests', (ctx) => {
    const { db, query } = ctx
    const { page, pageSize, offset } = parsePagination(query, { defaultPageSize: 50, maxPageSize: 200 })
    const clauses = ["r.status = 'open'"]
    const params = []
    if (query.location) {
      clauses.push('r.location = ? COLLATE NOCASE')
      params.push(query.location)
    }
    const rows = db
      .prepare(
        `SELECT r.*, c.name AS category_name, COALESCE(NULLIF(u.business_name, ''), u.name) AS buyer_name
         FROM buyer_requests r
         JOIN categories c ON c.id = r.category_id
         JOIN users u ON u.id = r.buyer_id
         WHERE ${clauses.join(' AND ')}
         ORDER BY r.created_at DESC`,
      )
      .all(...params)
      .map(mapRequest)
    let filtered = rows
    if (query.q) {
      const q = String(query.q).toLowerCase()
      filtered = rows.filter((r) => `${r.material} ${r.buyer} ${r.condition}`.toLowerCase().includes(q))
    }
    const total = filtered.length
    return {
      body: {
        items: filtered.slice(offset, offset + pageSize),
        total,
        page,
        pageSize,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
      },
    }
  })

  router.get('/api/requests/mine', (ctx) => {
    const user = requireRole(ctx, ['buyer'])
    const rows = ctx.db
      .prepare(
        `SELECT r.*, c.name AS category_name, COALESCE(NULLIF(u.business_name, ''), u.name) AS buyer_name
         FROM buyer_requests r JOIN categories c ON c.id = r.category_id JOIN users u ON u.id = r.buyer_id
         WHERE r.buyer_id = ? ORDER BY r.created_at DESC`,
      )
      .all(user.id)
      .map(mapRequest)
    return { body: { items: rows } }
  })

  router.post('/api/requests', (ctx) => {
    const user = requireRole(ctx, ['buyer'])
    const { db, body } = ctx
    const material = requireString(body.material, 'Material', { max: 160 })
    const category = resolveCategory(db, body)
    let quantity
    if (body.quantity !== undefined && typeof body.quantity === 'object') {
      const amount = requireNumber(body.quantity.amount, 'Quantity', { min: 0.01 })
      quantity = `${amount} ${requireString(body.quantity.unit || 'MT', 'Unit', { max: 20 })}`
    } else if (body.unit) {
      const amount = requireNumber(body.quantity, 'Quantity', { min: 0.01 })
      quantity = `${amount} ${requireString(body.unit, 'Unit', { max: 20 })}`
    } else {
      quantity = requireString(body.quantity, 'Quantity', { max: 80 })
    }
    const location = requireString(body.location, 'Delivery location', { max: 120 })
    const targetPrice = requireNumber(body.target_price ?? body.price, 'Target price', {
      optional: true,
      min: 0,
      max: 1000000,
    })
    const budget = body.budget
      ? requireString(body.budget, 'Budget', { max: 120 })
      : targetPrice
        ? `Up to ৳${targetPrice} / kg`
        : 'Negotiable'
    const condition = requireString(body.condition, 'Condition', { optional: true, max: 200 }) || 'Flexible'
    const deliveryDate = requireString(body.deliveryDate ?? body.date, 'Delivery date', { optional: true, max: 40 }) || null
    const requirements = requireString(body.requirements ?? body.notes, 'Requirements', { optional: true, max: 2000 })
    const id = `req-${Date.now().toString(36)}-${crypto.randomBytes(2).toString('hex')}`
    const now = nowIso()
    db.prepare(
      `INSERT INTO buyer_requests (id, buyer_id, material, category_id, quantity, location, budget, target_price, condition, delivery_date, requirements, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', ?, ?)`,
    ).run(id, user.id, material, category.id, quantity, location, budget, targetPrice, condition, deliveryDate, requirements, now, now)
    const row = db
      .prepare(
        `SELECT r.*, c.name AS category_name, COALESCE(NULLIF(u.business_name, ''), u.name) AS buyer_name
         FROM buyer_requests r JOIN categories c ON c.id = r.category_id JOIN users u ON u.id = r.buyer_id WHERE r.id = ?`,
      )
      .get(id)
    return { status: 201, body: { request: mapRequest(row), message: 'Requirement posted.' } }
  })

  router.patch('/api/requests/:id/close', (ctx) => {
    const user = requireRole(ctx, ['buyer', 'admin'])
    const id = requireId(ctx.params.id)
    const request = ctx.db.prepare('SELECT * FROM buyer_requests WHERE id = ?').get(id)
    if (!request) throw notFound('Request not found.')
    if (request.buyer_id !== user.id && user.role !== 'admin') throw forbidden()
    ctx.db.prepare("UPDATE buyer_requests SET status = 'closed', updated_at = ? WHERE id = ?").run(nowIso(), id)
    return { body: { message: 'Requirement closed.' } }
  })

  router.delete('/api/requests/:id', (ctx) => {
    const user = requireRole(ctx, ['buyer', 'admin'])
    const id = requireId(ctx.params.id)
    const request = ctx.db.prepare('SELECT * FROM buyer_requests WHERE id = ?').get(id)
    if (!request) throw notFound('Request not found.')
    if (request.buyer_id !== user.id && user.role !== 'admin') throw forbidden()
    ctx.db.prepare('DELETE FROM buyer_requests WHERE id = ?').run(id)
    return { status: 204 }
  })

  // ---------- Offers ----------
  router.get('/api/offers', (ctx) => {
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
    const rows = db
      .prepare(`${OFFER_SELECT} ${where} ORDER BY o.updated_at DESC`)
      .all(...params)
      .map(mapOffer)
    const total = rows.length
    return {
      body: {
        items: rows.slice(offset, offset + pageSize),
        total,
        page,
        pageSize,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
      },
    }
  })

  router.get('/api/offers/:id', (ctx) => {
    const user = requireAuth(ctx)
    const id = requireId(ctx.params.id)
    const row = ctx.db.prepare(`${OFFER_SELECT} WHERE o.id = ?`).get(id)
    if (!row) throw notFound('Offer not found.')
    if (!isParticipant(user, row)) throw forbidden()
    return { body: { offer: mapOffer(row) } }
  })

  router.post('/api/offers', (ctx) => {
    const user = requireRole(ctx, ['buyer'])
    const { db, body } = ctx
    const listingId = requireId(body.listing_id, 'listing_id')
    const listing = db.prepare('SELECT * FROM listings WHERE id = ?').get(listingId)
    if (!listing || listing.status !== 'active' || listing.paused) {
      throw notFound('Listing is not available.')
    }
    if (listing.seller_id === user.id) throw badRequest('You cannot make an offer on your own listing.')
    const price = requireNumber(body.price, 'Offer price', { min: 0.01, max: 1000000 })
    const unit = requireEnum(body.unit || 'kg', 'Unit', ['kg', 'MT', 'tonnes'])
    const quantity = requireNumber(body.quantity, 'Quantity', { min: 0.001, max: 100000000 })
    const quantityKg = toKg(quantity, unit === 'tonnes' ? 'MT' : unit)
    if (quantityKg > listing.quantity_kg) {
      throw conflict(
        `Requested quantity is larger than the available stock (${Math.round((listing.quantity_kg / 1000) * 1000) / 1000} MT).`,
      )
    }
    if (listing.minimum > 0 && quantityKg < listing.minimum) {
      throw badRequest(`Minimum order quantity is ${listing.minimum} kg.`, { field: 'quantity' })
    }
    const message = requireString(body.message, 'Message', { optional: true, max: 2000 })
    const id = `OFF-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`
    const now = nowIso()
    db.prepare(
      `INSERT INTO offers (id, listing_id, buyer_id, seller_id, material, price, quantity_kg, message, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Pending', ?, ?)`,
    ).run(id, listingId, user.id, listing.seller_id, listing.name, price, quantityKg, message, now, now)
    notify(
      db,
      listing.seller_id,
      'offer_received',
      'New buyer offer',
      `A buyer offered ৳${price}/kg for ${quantityKg >= 1000 ? `${quantityKg / 1000} MT` : `${quantityKg} kg`} of ${listing.name}.`,
      '/seller-dashboard/offers',
    )
    const row = db.prepare(`${OFFER_SELECT} WHERE o.id = ?`).get(id)
    return { status: 201, body: { offer: mapOffer(row), message: 'Offer submitted.' } }
  }, { userRateLimit: { limit: 40, windowMs: 60 * 60 * 1000 } })

  router.post('/api/offers/:id/accept', (ctx) => {
    const user = requireAuth(ctx)
    const { db, params } = ctx
    const id = requireId(params.id)
    const result = transaction(db, () => {
      // Re-read the offer inside the write transaction so two accepts cannot both create an order.
      const offer = db.prepare('SELECT * FROM offers WHERE id = ?').get(id)
      if (!offer) throw notFound('Offer not found.')
      let price
      if (offer.status === 'Pending' && user.id === offer.seller_id) {
        price = offer.price
      } else if (offer.status === 'Countered' && user.id === offer.buyer_id) {
        price = offer.counter_price
      } else {
        throw conflict('This offer cannot be accepted in its current state.')
      }
      const created = createOrderFromOffer(db, offer, price)
      notify(
        db,
        offer.buyer_id,
        'offer_accepted',
        'Offer accepted',
        `Your offer for ${offer.material} was accepted. Order ${created.orderNo} is confirmed.`,
        '/buyer-dashboard/history',
      )
      notify(
        db,
        offer.seller_id,
        'offer_accepted',
        'Offer accepted',
        `Offer ${offer.id} for ${offer.material} became order ${created.orderNo}.`,
        '/seller-dashboard/transactions',
      )
      return { ...created, offer }
    })
    const row = db.prepare(`${OFFER_SELECT} WHERE o.id = ?`).get(id)
    return { body: { offer: mapOffer(row), order_no: result.orderNo, message: 'Offer accepted and order created.' } }
  })

  router.post('/api/offers/:id/reject', (ctx) => {
    const user = requireAuth(ctx)
    const { db, params } = ctx
    const id = requireId(params.id)
    const offer = db.prepare('SELECT * FROM offers WHERE id = ?').get(id)
    if (!offer) throw notFound('Offer not found.')
    const sellerCan = user.id === offer.seller_id && ['Pending', 'Countered'].includes(offer.status)
    const buyerCan = user.id === offer.buyer_id && offer.status === 'Countered'
    if (!sellerCan && !buyerCan) throw conflict('This offer cannot be rejected in its current state.')
    const changed = db
      .prepare("UPDATE offers SET status = 'Rejected', updated_at = ? WHERE id = ? AND status = ?")
      .run(nowIso(), id, offer.status)
    if (Number(changed.changes) === 0) throw conflict('This offer cannot be rejected in its current state.')
    const target = user.id === offer.seller_id ? offer.buyer_id : offer.seller_id
    notify(db, target, 'offer_rejected', 'Offer rejected', `Offer ${offer.id} for ${offer.material} was rejected.`, '/')
    const row = db.prepare(`${OFFER_SELECT} WHERE o.id = ?`).get(id)
    return { body: { offer: mapOffer(row), message: 'Offer rejected.' } }
  })

  router.post('/api/offers/:id/counter', (ctx) => {
    const user = requireAuth(ctx)
    const { db, params, body } = ctx
    const id = requireId(params.id)
    const offer = db.prepare('SELECT * FROM offers WHERE id = ?').get(id)
    if (!offer) throw notFound('Offer not found.')
    if (user.id !== offer.seller_id) throw forbidden('Only the seller can send a counteroffer.')
    if (offer.status !== 'Pending') throw conflict('Only pending offers can be countered.')
    const price = requireNumber(body.price, 'Counter price', { min: 0.01, max: 1000000 })
    const message = requireString(body.message, 'Message', { optional: true, max: 2000 })
    const changed = db
      .prepare(
        "UPDATE offers SET status = 'Countered', counter_price = ?, counter_message = ?, updated_at = ? WHERE id = ? AND status = 'Pending'",
      )
      .run(price, message, nowIso(), id)
    if (Number(changed.changes) === 0) throw conflict('Only pending offers can be countered.')
    notify(
      db,
      offer.buyer_id,
      'offer_countered',
      'Seller sent a counteroffer',
      `Counteroffer of ৳${price}/kg for ${offer.material}.`,
      '/buyer-dashboard/offers',
    )
    const row = db.prepare(`${OFFER_SELECT} WHERE o.id = ?`).get(id)
    return { body: { offer: mapOffer(row), message: 'Counteroffer sent.' } }
  })

  router.post('/api/offers/:id/withdraw', (ctx) => {
    const user = requireRole(ctx, ['buyer'])
    const { db, params } = ctx
    const id = requireId(params.id)
    const offer = db.prepare('SELECT * FROM offers WHERE id = ?').get(id)
    if (!offer) throw notFound('Offer not found.')
    if (offer.buyer_id !== user.id) throw forbidden()
    if (offer.status !== 'Pending') throw conflict('Only pending offers can be withdrawn.')
    const changed = db
      .prepare("UPDATE offers SET status = 'Withdrawn', updated_at = ? WHERE id = ? AND status = 'Pending'")
      .run(nowIso(), id)
    if (Number(changed.changes) === 0) throw conflict('Only pending offers can be withdrawn.')
    return { body: { message: 'Offer withdrawn.' } }
  })
}

export { resolveCategory }
