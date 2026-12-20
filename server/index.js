import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { config } from './config.js'
import { migrate, openDatabase } from './db.js'
import { createApiHandler } from './app.js'

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
}

function serveFile(res, filePath, { immutable = false } = {}) {
  const ext = path.extname(filePath).toLowerCase()
  const data = fs.readFileSync(filePath)
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Content-Length': data.length,
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': immutable ? 'public, max-age=31536000, immutable' : 'no-cache',
  })
  res.end(data)
}

export function createServer({ db, runtimeConfig = config, serveStatic = true } = {}) {
  const database = db || openDatabase(runtimeConfig.databasePath)
  if (!db) migrate(database)
  const router = createApiHandler(database, runtimeConfig)
  fs.mkdirSync(runtimeConfig.uploadsDir, { recursive: true })

  const server = http.createServer(async (req, res) => {
    try {
      if (req.url && req.url.startsWith('/api')) {
        const handled = await router.handle(req, res)
        if (!handled && !res.writableEnded) {
          res.writeHead(404, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ error: 'API endpoint not found.' }))
        }
        return
      }

      if (!serveStatic) {
        res.writeHead(404)
        res.end('Not found')
        return
      }

      const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`)
      const method = req.method === 'HEAD' ? 'GET' : req.method
      if (method !== 'GET') {
        res.writeHead(405)
        res.end('Method not allowed')
        return
      }

      if (url.pathname.startsWith('/uploads/')) {
        const name = path.basename(decodeURIComponent(url.pathname.slice('/uploads/'.length)))
        const filePath = path.join(runtimeConfig.uploadsDir, name)
        if (!fs.existsSync(filePath)) {
          res.writeHead(404)
          res.end('Not found')
          return
        }
        serveFile(res, filePath, { immutable: true })
        return
      }

      const distDir = runtimeConfig.distDir
      const requested = path.normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, '')
      let filePath = path.join(distDir, requested)
      if (!filePath.startsWith(distDir)) {
        res.writeHead(403)
        res.end('Forbidden')
        return
      }
      if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
        serveFile(res, filePath, { immutable: url.pathname.startsWith('/assets/') })
        return
      }
      const indexFile = path.join(distDir, 'index.html')
      if (fs.existsSync(indexFile)) {
        serveFile(res, indexFile)
        return
      }
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
      res.end('Frontend build not found. Run "npm run build" first, or use "npm run dev" for development.')
    } catch (error) {
      console.error('[server] request failed:', error)
      if (!res.headersSent) {
        res.writeHead(500, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ error: 'An unexpected server error occurred.' }))
      } else {
        res.end()
      }
    }
  })

  server.database = database
  return server
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)
if (isMain) {
  const server = createServer()
  server.listen(config.port, config.host, () => {
    console.log(`Notunayon server listening on http://localhost:${config.port} (${config.env})`)
    console.log(`Database: ${config.databasePath}`)
  })
}
