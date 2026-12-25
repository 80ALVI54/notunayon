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

const bool = (value, fallback) =>
  value === undefined || value === '' ? fallback : String(value).toLowerCase() === 'true'

export const config = {
  env,
  isProduction: env === 'production',
  port: Number(process.env.PORT || 4000),
  host: process.env.HOST || '0.0.0.0',
  root,
  databasePath: process.env.DATABASE_PATH || path.join(here, 'data', 'notunayon.db'),
  uploadsDir: process.env.UPLOADS_DIR || path.join(here, 'uploads'),
  logDir: process.env.LOG_DIR || path.join(here, 'data', 'logs'),
  distDir: path.join(root, 'dist'),
  sessionCookie: 'notunayon_session',
  sessionTtlDays: Number(process.env.SESSION_TTL_DAYS || 7),
  // Sessions expire after this many hours without activity. 0 disables the idle check.
  sessionIdleHours: Number(process.env.SESSION_IDLE_HOURS || 48),
  cookieSecure: bool(process.env.COOKIE_SECURE, env === 'production'),
  cookieSameSite: ['Lax', 'None', 'Strict'].includes(process.env.COOKIE_SAMESITE)
    ? process.env.COOKIE_SAMESITE
    : '',
  exposeDevTokens: env !== 'production' && process.env.EXPOSE_AUTH_TOKENS !== 'false',
  // Require a verified email address before login. Off in development so local testing works;
  // on by default in production (set REQUIRE_EMAIL_VERIFICATION=false to opt out).
  requireEmailVerification: bool(process.env.REQUIRE_EMAIL_VERIFICATION, env === 'production'),
  // Behind a reverse proxy this keeps the real client IP. Set TRUST_PROXY=false to ignore
  // X-Forwarded-For when the server is exposed directly.
  trustProxy: bool(process.env.TRUST_PROXY, true),
  // Redirect HTTP to HTTPS in production when the proxy reports http. Set FORCE_HTTPS=false
  // only when TLS is terminated elsewhere and redirects are handled there.
  forceHttps: bool(process.env.FORCE_HTTPS, env === 'production'),
  appOrigin: process.env.APP_ORIGIN || '',
  requireSellerVerificationDefault: bool(process.env.REQUIRE_SELLER_VERIFICATION, true),
  uploadMaxBytes: 2.5 * 1024 * 1024,
  uploadMaxPerHour: Number(process.env.UPLOAD_MAX_PER_HOUR || 30),
}
