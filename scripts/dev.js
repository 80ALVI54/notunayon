import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

// Starts the API server and the Vite dev server together without extra dependencies.
const root = path.resolve(new URL('..', import.meta.url).pathname)
const isWindows = process.platform === 'win32'
const npm = isWindows ? 'npm.cmd' : 'npm'

if (!fs.existsSync(path.join(root, 'server', 'data', 'notunayon.db'))) {
  console.log('[dev] No database found yet. Start the server once to create it, then run "ADMIN_EMAIL=... ADMIN_PASSWORD=... npm run db:seed" to create the admin account.')
}

const env = { ...process.env, NODE_ENV: process.env.NODE_ENV || 'development' }

const server = spawn(process.execPath, ['server/index.js'], { cwd: root, stdio: 'inherit', env })
const web = spawn(npm, ['run', 'dev:web'], { cwd: root, stdio: 'inherit', env })

function shutdown() {
  server.kill()
  web.kill()
  process.exit(0)
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
server.on('exit', (code) => {
  if (code && code !== 0) {
    web.kill()
    process.exit(code)
  }
})
web.on('exit', (code) => {
  server.kill()
  process.exit(code || 0)
})
