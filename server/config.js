import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '..')

// Load a local .env file automatically when present (variables already set in the shell win).
const envFile = path.join(root, '.env')
if (fs.existsSync(envFile) && typeof process.loadEnvFile === 'function') {
  try {
    process.loadEnvFile(envFile)
  } catch {
    // Ignore malformed .env; explicit environment variables still work.
  }
}

const env = process.env.NODE_ENV || 'development'

export const config = {
  env,
  isProduction: env === 'production',
  port: Number(process.env.PORT || 4000),
  host: process.env.HOST || '0.0.0.0',
  root,
  databasePath: process.env.DATABASE_PATH || path.join(here, 'data', 'notunayon.db'),
  uploadsDir: process.env.UPLOADS_DIR || path.join(here, 'uploads'),
  distDir: path.join(root, 'dist'),
  sessionCookie: 'notunayon_session',
  sessionTtlDays: Number(process.env.SESSION_TTL_DAYS || 7),
  cookieSecure: process.env.COOKIE_SECURE ? process.env.COOKIE_SECURE === 'true' : env === 'production',
  cookieSameSite: ['Lax', 'None', 'Strict'].includes(process.env.COOKIE_SAMESITE)
    ? process.env.COOKIE_SAMESITE
    : '',
  exposeDevTokens: env !== 'production' && process.env.EXPOSE_AUTH_TOKENS !== 'false',
  appOrigin: process.env.APP_ORIGIN || '',
  requireSellerVerificationDefault: process.env.REQUIRE_SELLER_VERIFICATION
    ? process.env.REQUIRE_SELLER_VERIFICATION === 'true'
    : true,
  uploadMaxBytes: 2.5 * 1024 * 1024,
}
