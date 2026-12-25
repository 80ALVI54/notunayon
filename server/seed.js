import { config } from './config.js'
import { migrate, nowIso, openDatabase } from './db.js'
import { hashPassword } from './auth.js'
import { setSetting } from './utils.js'

const CATEGORIES = [
  'Animal manure',
  'Poultry waste',
  'Rice by-products',
  'Crop residues',
  'Coconut by-products',
  'Other agricultural residues',
]

// Creates the default categories, the seller-verification setting, and the first admin account.
// No marketplace demo data is created. All listings, users, orders, and offers come from real use.
export function seedDatabase(db, options = {}) {
  const quiet = Boolean(options.quiet)
  migrate(db)
  const now = nowIso()

  for (const name of CATEGORIES) {
    db.prepare('INSERT OR IGNORE INTO categories (name, label_bn, created_at) VALUES (?, ?, ?)').run(name, '', now)
  }
  setSetting(db, 'require_seller_verification', config.requireSellerVerificationDefault ? 'true' : 'false')

  let admin = db.prepare("SELECT * FROM users WHERE role = 'admin' ORDER BY id LIMIT 1").get()
  let adminCreated = false

  if (!admin) {
    const adminEmail = String(options.adminEmail || process.env.ADMIN_EMAIL || '').trim().toLowerCase()
    const adminPassword = String(options.adminPassword || process.env.ADMIN_PASSWORD || '')
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminEmail)) {
      throw new Error('ADMIN_EMAIL must be set to a valid email address before seeding.')
    }
    if (adminPassword.length < 8 || !/[A-Za-z]/.test(adminPassword) || !/[0-9]/.test(adminPassword)) {
      throw new Error('ADMIN_PASSWORD must be set (at least 8 characters, with letters and numbers) before seeding.')
    }
    const info = db
      .prepare(
        `INSERT INTO users (role, name, business_name, email, phone, password_hash, status, email_verified, created_at, updated_at)
         VALUES ('admin', ?, 'Notunayon', ?, ?, ?, 'active', 1, ?, ?)`,
      )
      .run(options.adminName || process.env.ADMIN_NAME || 'Administrator', adminEmail, `admin-${Date.now()}`, hashPassword(adminPassword), now, now)
    admin = db.prepare('SELECT * FROM users WHERE id = ?').get(Number(info.lastInsertRowid))
    adminCreated = true
  }

  if (!quiet) {
    console.log(adminCreated ? `Admin account created: ${admin.email}` : `Admin account already exists: ${admin.email}`)
    console.log('Default categories are ready.')
  }

  return { admin, adminCreated }
}

const isMain = process.argv[1] && new URL(import.meta.url).pathname === process.argv[1]
if (isMain) {
  const db = openDatabase(config.databasePath)
  try {
    seedDatabase(db)
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  } finally {
    db.close()
  }
}
