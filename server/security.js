import fs from 'node:fs'
import path from 'node:path'
import { config } from './config.js'
import { nowIso } from './db.js'

// Failed-login tracker. Keyed by account identity and by IP. Kept in memory because the
// server runs as one process; every lockout is also written to security_events.
const LOGIN_WINDOW_MS = 15 * 60 * 1000
const LOGIN_MAX_FAILURES = 8
const IP_MAX_FAILURES = 30
const failures = new Map()

function entry(key) {
  const now = Date.now()
  let item = failures.get(key)
  if (!item || item.resetAt <= now) {
    item = { count: 0, resetAt: now + LOGIN_WINDOW_MS }
    failures.set(key, item)
  }
  if (failures.size > 20000) {
    for (const [k, v] of failures) if (v.resetAt <= now) failures.delete(k)
  }
  return item
}

function lockKey(kind, identity) {
  return `${kind}:${String(identity || '').trim().toLowerCase().slice(0, 200)}`
}

export function loginLockRemaining(identity, ip) {
  const now = Date.now()
  let longest = 0
  for (const key of [lockKey('id', identity), lockKey('ip', ip)]) {
    const item = failures.get(key)
    if (!item) continue
    if (item.resetAt <= now) {
      failures.delete(key)
      continue
    }
    if (item.count >= (key.startsWith('ip:') ? IP_MAX_FAILURES : LOGIN_MAX_FAILURES)) {
      longest = Math.max(longest, Math.ceil((item.resetAt - now) / 1000))
    }
  }
  return longest
}

export function recordLoginFailure(identity, ip) {
  const idItem = entry(lockKey('id', identity))
  idItem.count += 1
  const ipItem = entry(lockKey('ip', ip))
  ipItem.count += 1
  return idItem.count
}

export function clearLoginFailures(identity, ip) {
  failures.delete(lockKey('id', identity))
  failures.delete(lockKey('ip', ip))
}

export function resetLoginFailures() {
  failures.clear()
}

// Append a security-relevant event to the database and to a local JSON-lines log file.
// Errors here must never break the request that triggered them.
export function logSecurityEvent(db, event = {}) {
  const record = {
    type: String(event.type || 'event'),
    severity: ['info', 'warning', 'critical'].includes(event.severity) ? event.severity : 'info',
    user_id: event.userId ?? null,
    email: String(event.email || '').slice(0, 254),
    ip: String(event.ip || '').slice(0, 100),
    method: String(event.method || '').slice(0, 10),
    path: String(event.path || '').slice(0, 300),
    details: String(event.details || '').slice(0, 1000),
    created_at: nowIso(),
  }
  try {
    db.prepare(
      `INSERT INTO security_events (type, severity, user_id, email, ip, method, path, details, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      record.type,
      record.severity,
      record.user_id,
      record.email,
      record.ip,
      record.method,
      record.path,
      record.details,
      record.created_at,
    )
  } catch {
    // ignore database logging failure
  }
  try {
    const logDir = config.logDir
    fs.mkdirSync(logDir, { recursive: true })
    fs.appendFileSync(path.join(logDir, 'security.log'), `${JSON.stringify(record)}\n`)
  } catch {
    // ignore file logging failure
  }
  if (record.severity === 'critical') {
    console.warn(`[security] ${record.type} ${record.method} ${record.path} ip=${record.ip} ${record.details}`)
  }
}
