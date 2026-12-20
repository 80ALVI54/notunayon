import { config } from './config.js'
import { migrate, openDatabase } from './db.js'

const db = openDatabase(config.databasePath)
try {
  const applied = migrate(db)
  if (applied.length) {
    console.log(`Applied migrations: ${applied.join(', ')}`)
  } else {
    console.log('Database is already up to date.')
  }
} finally {
  db.close()
}
