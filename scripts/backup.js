// Safe SQLite backup: copies the live database into a consistent snapshot file and
// keeps the most recent copies. Run from cron or a scheduler, for example:
//   node scripts/backup.js
//   BACKUP_DIR=/var/backups/notunayon BACKUP_KEEP=14 node scripts/backup.js
import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dbPath = process.env.DATABASE_PATH || path.join(root, 'server', 'data', 'notunayon.db')
const backupDir = process.env.BACKUP_DIR || path.join(root, 'server', 'data', 'backups')
const keep = Math.max(1, Number(process.env.BACKUP_KEEP || 14))

if (!fs.existsSync(dbPath)) {
  console.error(`Database not found: ${dbPath}`)
  process.exit(1)
}

fs.mkdirSync(backupDir, { recursive: true })
const stamp = new Date().toISOString().replace(/[:.]/g, '-')
const target = path.join(backupDir, `notunayon-${stamp}.db`)

const db = new DatabaseSync(dbPath, { readOnly: true })
try {
  // VACUUM INTO writes a clean, consistent copy even while the server is running in WAL mode.
  db.exec(`VACUUM INTO '${target.replace(/'/g, "''")}'`)
  try {
    fs.chmodSync(target, 0o600)
  } catch {
    // ignore permission errors on file systems without POSIX permissions
  }
} finally {
  db.close()
}

const files = fs
  .readdirSync(backupDir)
  .filter((name) => /^notunayon-.*\.db$/.test(name))
  .sort()
while (files.length > keep) {
  const oldest = files.shift()
  fs.rmSync(path.join(backupDir, oldest), { force: true })
}

const size = fs.statSync(target).size
console.log(`Backup written: ${target} (${size} bytes). Keeping ${Math.min(files.length + 1, keep)} copies.`)
