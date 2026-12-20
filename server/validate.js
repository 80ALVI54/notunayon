import { badRequest } from './errors.js'

export function requireString(value, field, { min = 1, max = 5000, optional = false, defaultValue } = {}) {
  if (value === undefined || value === null || value === '') {
    if (optional) return defaultValue ?? ''
    throw badRequest(`${field} is required.`, { field })
  }
  const text = String(value).trim()
  if (text.length < min) throw badRequest(`${field} is too short.`, { field })
  if (text.length > max) throw badRequest(`${field} is too long.`, { field })
  return text
}

export function requireNumber(value, field, { min = -Infinity, max = Infinity, optional = false } = {}) {
  if (value === undefined || value === null || value === '') {
    if (optional) return null
    throw badRequest(`${field} is required.`, { field })
  }
  const num = Number(value)
  if (!Number.isFinite(num)) throw badRequest(`${field} must be a number.`, { field })
  if (num < min) throw badRequest(`${field} must be at least ${min}.`, { field })
  if (num > max) throw badRequest(`${field} must be at most ${max}.`, { field })
  return num
}

export function requireEnum(value, field, allowed, { optional = false, defaultValue } = {}) {
  if (value === undefined || value === null || value === '') {
    if (optional) return defaultValue
    throw badRequest(`${field} is required.`, { field })
  }
  const text = String(value)
  if (!allowed.includes(text)) throw badRequest(`${field} is not valid.`, { field, allowed })
  return text
}

export function requireEmail(value, field = 'Email') {
  const email = requireString(value, field, { max: 254 }).toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw badRequest('Enter a valid email address.', { field })
  return email
}

export function requirePhone(value, field = 'Phone') {
  const phone = requireString(value, field, { max: 40 }).replace(/\s+/g, ' ')
  if (!/^[+0-9()\- ]{6,30}$/.test(phone)) throw badRequest('Enter a valid phone number.', { field })
  return phone
}

export function requirePassword(value, field = 'Password') {
  const password = String(value ?? '')
  if (password.length < 8) throw badRequest('Password must be at least 8 characters.', { field })
  if (password.length > 200) throw badRequest('Password is too long.', { field })
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    throw badRequest('Password must include letters and numbers.', { field })
  }
  return password
}

export function requireId(value, field = 'id') {
  const text = String(value ?? '').trim()
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]{0,99}$/.test(text)) throw badRequest(`${field} is not valid.`, { field })
  return text
}

export function parsePagination(query, { defaultPageSize = 12, maxPageSize = 200 } = {}) {
  const page = Math.max(1, Math.trunc(Number(query.page) || 1))
  const rawSize = Math.trunc(Number(query.pageSize) || defaultPageSize)
  const pageSize = Math.min(maxPageSize, Math.max(1, rawSize))
  return { page, pageSize, offset: (page - 1) * pageSize }
}

export function slugify(value) {
  return String(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
}
