import { nowIso } from './db.js'

export const UNIT_LABELS = {
  MT: 'MT',
  tonnes: 'tonnes',
  kg: 'kg',
  bags: 'bags',
}

const QUANTITY_FACTORS = { MT: 1000, tonnes: 1000, kg: 1, bags: 40 }
const PRICE_FACTORS = { kg: 1, MT: 1000, bag: 40 }

export function quantityUnitFactor(unit) {
  return QUANTITY_FACTORS[unit] ?? 1000
}

export function priceUnitFactor(unit) {
  return PRICE_FACTORS[unit] ?? 1
}

export function toKg(value, unit) {
  return Number(value) * quantityUnitFactor(unit)
}

export function fromKg(kg, unit) {
  return Math.round((Number(kg) / quantityUnitFactor(unit)) * 1000) / 1000
}

export function pricePerKg(price, unit) {
  return Math.round((Number(price) / priceUnitFactor(unit)) * 10000) / 10000
}

export function formatQuantityKg(kg) {
  const value = Number(kg)
  if (value >= 1000) {
    const mt = Math.round((value / 1000) * 1000) / 1000
    return `${mt} MT`
  }
  return `${Math.round(value * 1000) / 1000} kg`
}

export function formatMoney(amount) {
  return `৳${Number(amount).toLocaleString('en-US', { maximumFractionDigits: 2 })}`
}

export function formatDate(iso) {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' })
}

export function formatRelative(iso) {
  if (!iso) return ''
  const date = new Date(iso)
  const diff = Date.now() - date.getTime()
  if (Number.isNaN(diff)) return ''
  const minutes = Math.floor(diff / 60000)
  if (minutes < 1) return 'Just now'
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? '' : 's'} ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`
  const days = Math.floor(hours / 24)
  if (days === 1) return 'Yesterday'
  if (days < 7) return `${days} days ago`
  return formatDate(iso)
}

export function formatTime(iso) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' })
}

export function mapUser(row) {
  if (!row) return null
  const business = row.business_name || row.name
  return {
    id: row.id,
    name: row.name,
    business: business,
    business_name: row.business_name || '',
    email: row.email,
    phone: row.phone,
    location: row.location || '',
    industry: row.industry || '',
    materials: row.materials || '',
    role: row.role,
    type: row.role,
    status: row.status,
    email_verified: Boolean(row.email_verified),
    verified: row.role === 'seller' ? row.status === 'approved' : row.status === 'active',
    created_at: row.created_at,
  }
}

export function mapListing(row, tags = []) {
  const dbTags = tags.length ? tags : []
  return {
    id: row.id,
    name: row.name,
    category: row.category_name,
    category_id: row.category_id,
    price: row.price,
    price_per_kg: pricePerKg(row.price, row.unit),
    unit: row.unit,
    quantity: fromKg(row.quantity_kg, row.quantity_unit),
    quantity_kg: row.quantity_kg,
    quantityUnit: row.quantity_unit,
    seller: row.seller_name || '',
    seller_id: row.seller_id,
    seller_verified: row.seller_status === 'approved',
    seller_status: row.seller_status,
    location: row.location,
    condition: row.condition,
    availability: row.availability,
    frequency: row.frequency,
    minimum: row.minimum,
    description: row.description,
    image: row.image,
    color: row.color,
    negotiable: Boolean(row.negotiable),
    tags: dbTags,
    paused: Boolean(row.paused),
    status: row.status,
    views: row.views,
    created_at: row.created_at,
    updated_at: row.updated_at,
  }
}

export const LISTING_SELECT = `
  SELECT l.*, c.name AS category_name, c.label_bn AS category_label_bn,
         COALESCE(NULLIF(u.business_name, ''), u.name) AS seller_name,
         u.status AS seller_status
  FROM listings l
  JOIN categories c ON c.id = l.category_id
  JOIN users u ON u.id = l.seller_id
`

export function loadListing(db, id) {
  const row = db.prepare(`${LISTING_SELECT} WHERE l.id = ?`).get(id)
  if (!row) return null
  const tags = db
    .prepare('SELECT tag FROM listing_tags WHERE listing_id = ? ORDER BY tag')
    .all(id)
    .map((item) => item.tag)
  return mapListing(row, tags)
}

export function mapRequest(row) {
  return {
    id: row.id,
    buyer_id: row.buyer_id,
    material: row.material,
    category: row.category_name,
    category_id: row.category_id,
    quantity: row.quantity,
    location: row.location,
    budget: row.budget,
    target_price: row.target_price,
    buyer: row.buyer_name,
    date: formatRelative(row.created_at),
    condition: row.condition,
    deliveryDate: row.delivery_date || undefined,
    requirements: row.requirements || undefined,
    status: row.status,
    created_at: row.created_at,
  }
}

export function mapOffer(row) {
  return {
    id: row.id,
    listing_id: row.listing_id,
    listing_name: row.listing_name || row.material,
    material: row.material,
    buyer_id: row.buyer_id,
    buyer: row.buyer_name,
    seller_id: row.seller_id,
    seller: row.seller_name,
    price: row.price,
    quantity_kg: row.quantity_kg,
    quantity: formatQuantityKg(row.quantity_kg),
    message: row.message,
    date: formatRelative(row.updated_at),
    created_at: row.created_at,
    updated_at: row.updated_at,
    status: row.status,
    counter_price: row.counter_price,
    counter_message: row.counter_message,
    order_id: row.order_id,
  }
}

export const OFFER_SELECT = `
  SELECT o.*, l.name AS listing_name,
         COALESCE(NULLIF(b.business_name, ''), b.name) AS buyer_name,
         COALESCE(NULLIF(s.business_name, ''), s.name) AS seller_name
  FROM offers o
  JOIN listings l ON l.id = o.listing_id
  JOIN users b ON b.id = o.buyer_id
  JOIN users s ON s.id = o.seller_id
`

export function mapOrder(row) {
  return {
    id: row.order_no,
    db_id: row.id,
    order_no: row.order_no,
    listing_id: row.listing_id,
    offer_id: row.offer_id,
    buyer_id: row.buyer_id,
    seller_id: row.seller_id,
    buyer: row.buyer_name,
    seller: row.seller_name,
    material: row.material,
    quantity_kg: row.quantity_kg,
    quantity: formatQuantityKg(row.quantity_kg),
    unit_price: row.unit_price,
    total_amount: row.total_amount,
    amount: formatMoney(row.total_amount),
    date: formatDate(row.created_at),
    created_at: row.created_at,
    updated_at: row.updated_at,
    status: row.status,
  }
}

export const ORDER_SELECT = `
  SELECT o.*,
         COALESCE(NULLIF(b.business_name, ''), b.name) AS buyer_name,
         COALESCE(NULLIF(s.business_name, ''), s.name) AS seller_name
  FROM orders o
  JOIN users b ON b.id = o.buyer_id
  JOIN users s ON s.id = o.seller_id
`

export function notify(db, userId, type, title, body = '', link = '') {
  db.prepare(
    'INSERT INTO notifications (user_id, type, title, body, link, created_at) VALUES (?, ?, ?, ?, ?, ?)',
  ).run(userId, type, title, body, link, nowIso())
}

export function audit(db, adminId, action, entityType, entityId = '', details = '') {
  db.prepare(
    'INSERT INTO audit_logs (admin_id, action, entity_type, entity_id, details, created_at) VALUES (?, ?, ?, ?, ?, ?)',
  ).run(adminId, action, entityType, String(entityId), details, nowIso())
}

export function getSetting(db, key, fallback = '') {
  const row = db.prepare('SELECT value FROM platform_settings WHERE key = ?').get(key)
  return row ? row.value : fallback
}

export function setSetting(db, key, value) {
  db.prepare(
    'INSERT INTO platform_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
  ).run(key, String(value))
}

// Smart search mirroring the frontend's original query syntax.
export function parseSmartQuery(rawQuery = '') {
  const normalized = String(rawQuery).toLowerCase().replace(/[৳,]/g, ' ').trim()
  const priceMatch = normalized.match(/(?:under|below|less than)\s*(\d+(?:\.\d+)?)/)
  const quantityMatch = normalized.match(/(\d+(?:\.\d+)?)\s*(mt|tonnes?|kg)\b/)
  const locationMatch = normalized.match(/(?:near|in)\s+([a-z]+(?:\s+[a-z]+)?)/)
  const stop = new Set(['near', 'in', 'available', 'less', 'than', 'under', 'below'])
  const terms = normalized
    .replace(/(?:under|below|less than)\s*\d+(?:\.\d+)?\s*(?:\/\s*kg)?/g, ' ')
    .replace(/\d+(?:\.\d+)?\s*(?:mt|tonnes?|kg)\b/g, ' ')
    .split(/[\s/]+/)
    .filter((term) => term && !stop.has(term) && !locationMatch?.slice(1).includes(term))
  return {
    normalized,
    priceLimit: priceMatch ? Number(priceMatch[1]) : null,
    minQuantityKg: quantityMatch
      ? quantityMatch[2] === 'kg'
        ? Number(quantityMatch[1])
        : Number(quantityMatch[1]) * 1000
      : null,
    location: locationMatch ? locationMatch[1].trim() : '',
    terms,
  }
}

export function smartMatches(listing, parsed) {
  if (!parsed.normalized) return true
  if (parsed.priceLimit !== null && listing.price > parsed.priceLimit) return false
  if (parsed.minQuantityKg !== null && listing.quantity_kg < parsed.minQuantityKg) return false
  if (parsed.location && !listing.location.toLowerCase().includes(parsed.location)) return false
  const text = `${listing.name} ${listing.category} ${listing.location} ${listing.seller} ${listing.condition} ${listing.description}`.toLowerCase()
  return parsed.terms.every((term) => {
    if (term === 'cow' || term === 'cows') return text.includes('cattle')
    if (term === 'manure' && text.includes('cattle')) return true
    return text.includes(term)
  })
}
