import { config } from './config.js'
import { migrate, nowIso, openDatabase } from './db.js'
import { hashPassword } from './auth.js'

// Creates an administrator account from environment variables.
// Usage: ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='long-password' ADMIN_NAME='Your Name' npm run admin:create
const email = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase()
const password = String(process.env.ADMIN_PASSWORD || '')
const name = String(process.env.ADMIN_NAME || 'Administrator').trim()

if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error('ADMIN_EMAIL must be set to a valid email address.')
  process.exit(1)
}
if (password.length < 8 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
  console.error('ADMIN_PASSWORD must be at least 8 characters and include letters and numbers.')
  process.exit(1)
}

const db = openDatabase(config.databasePath)
try {
  migrate(db)
  const existing = db.prepare('SELECT * FROM users WHERE email = ? COLLATE NOCASE').get(email)
  if (existing) {
    if (existing.role !== 'admin') {
      console.error('An account with this email exists and is not an administrator.')
      process.exit(1)
    }
    db.prepare('UPDATE users SET password_hash = ?, status = ?, updated_at = ? WHERE id = ?').run(
      hashPassword(password),
      'active',
      nowIso(),
      existing.id,
    )
    console.log(`Administrator password updated for ${email}.`)
  } else {
    const now = nowIso()
    db.prepare(
      `INSERT INTO users (role, name, business_name, email, phone, password_hash, location, industry, materials, status, email_verified, created_at, updated_at)
       VALUES ('admin', ?, 'Notunayon', ?, ?, ?, '', '', '', 'active', 1, ?, ?)`,
    ).run(name, email, `admin-${Date.now()}`, hashPassword(password), now, now)
    console.log(`Administrator created: ${email}`)
  }
} finally {
  db.close()
}
