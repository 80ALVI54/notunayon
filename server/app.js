import crypto from 'node:crypto'
import { config } from './config.js'
import { createRouter } from './router.js'
import { registerAuthRoutes } from './routes/auth.routes.js'
import { registerMarketRoutes } from './routes/market.routes.js'
import { registerOrderRoutes, registerSocialRoutes } from './routes/orders.routes.js'
import { registerAdminRoutes } from './routes/admin.routes.js'

export function createApiHandler(db, runtimeConfig = config) {
  const router = createRouter(db, runtimeConfig)
  router.get('/api/health', () => ({
    body: { ok: true, time: new Date().toISOString() },
  }))
  registerAuthRoutes(router)
  registerMarketRoutes(router)
  registerOrderRoutes(router)
  registerSocialRoutes(router)
  registerAdminRoutes(router)
  return router
}

export { crypto }
