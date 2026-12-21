import { badRequest } from './errors.js'

// Remove control characters (except newline and tab) and trim. Keeps user text safe to
// store and display; React escapes markup on render.
export function cleanText(value, { multiline = true } = {}) {
  let text = String(value ?? '')
  text = multiline ? text.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '') : text.replace(/[\u0000-\u001F\u007F]/g, ' ')
  return text.trim()
}

export function requireString(value, field, { min = 1, max = 5000, optional = false, defaultValue, multiline = true } = {}) {
  if (value === undefined || value === null || value === '') {
    if (optional) return defaultValue ?? ''
    throw badRequest(`${field} is required.`, { field })
  }
  if (typeof value === 'object') throw badRequest(`${field} must be text.`, { field })
  const text = cleanText(value, { multiline })
  if (text.length < min) throw badRequest(`${field} is too short.`, { field })
  if (text.length > max) throw badRequest(`${field} is too long.`, { field })
  return text
}

export function requireBoolean(value, field) {
  if (typeof value !== 'boolean') throw badRequest(`${field} must be true or false.`, { field })
  return value
}

export function requireNumber(value, field, { min = -Infinity, max = Infinity, optional = false } = {}) {
  if (value === undefined || value === null || value === '') {
    if (optional) return null
    throw badRequest(`${field} is required.`, { field })
  }
  if (typeof value === 'boolean' || typeof value === 'object') {
    throw badRequest(`${field} must be a number.`, { field })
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
  const email = requireString(value, field, { max: 254, multiline: false }).toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw badRequest('Enter a valid email address.', { field })
  return email
}

export function requirePhone(value, field = 'Phone') {
  const phone = requireString(value, field, { max: 40, multiline: false }).replace(/\s+/g, ' ')
  if (!/^[+0-9()\- ]{6,30}$/.test(phone)) throw badRequest('Enter a valid phone number.', { field })
  return phone
}

export function requirePassword(value, field = 'Password') {
  if (typeof value !== 'string') throw badRequest('Password must be text.', { field })
  const password = value
  if (password.length < 8) throw badRequest('Password must be at least 8 characters.', { field })
  if (password.length > 200) throw badRequest('Password is too long.', { field })
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    throw badRequest('Password must include letters and numbers.', { field })
  }
  if (/^(?:password|qwerty|12345678|letmein|welcome)/i.test(password)) {
    throw badRequest('Password is too easy to guess. Choose a stronger password.', { field })
  }
  return password
}

export function requireId(value, field = 'id') {
  const text = String(value ?? '').trim()
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]{0,99}$/.test(text)) throw badRequest(`${field} is not valid.`, { field })
  return text
}

export function requireQueryString(value, field, { max = 200 } = {}) {
  if (value === undefined || value === null || value === '') return ''
  if (typeof value !== 'string') throw badRequest(`${field} is not valid.`, { field })
  if (value.length > max) throw badRequest(`${field} is too long.`, { field })
  return cleanText(value, { multiline: false })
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
