# 💻 Development & Deployment Guide

This guide covers setup, running, testing, and deploying **Notunayon**. For the product overview, see [README.md](./README.md). For the API reference, see [API.md](./API.md). For backend design and schema details, see [BACKEND.md](./BACKEND.md).

---

## Prerequisites

- **Node.js:** `^20.19.0` or `>=22.12.0` (the backend uses the built-in `node:sqlite` module; **Node 24 LTS is recommended** for production).
- **npm:** Included with Node.js (dependencies are locked in `package-lock.json`).
- **Git:** For cloning and version control.

No separate database server is needed. The database is a SQLite file.

---

## Quick start (frontend + backend)

1. **Clone the repository**

   ```bash
   git clone https://github.com/80ALVI54/notunayon.git
   cd notunayon
   ```

2. **Install dependencies**

   ```bash
   npm install
   ```

3. **Create your local environment file**

   ```bash
   cp .env.example .env
   ```

   Edit `.env` and set `ADMIN_EMAIL` and `ADMIN_PASSWORD`. The server loads `.env` automatically.

4. **Create the database and admin account**

   ```bash
   npm run db:migrate
   npm run db:seed
   ```

   `db:seed` creates the default categories, the seller-verification setting, and one admin account from `ADMIN_EMAIL` / `ADMIN_PASSWORD`. It creates no demo users, listings, orders, offers, or messages. All marketplace content comes from real registrations and listings.

5. **Start development**

   ```bash
   npm run dev
   ```

   This starts:
   - API server: `http://localhost:4000`
   - Vite frontend: `http://localhost:5173` (proxies `/api` and `/uploads` to the API server)

   Open the Vite URL. If you prefer two terminals, run `npm run server` and `npm run dev:web` separately.

---

## Available scripts

| Command | Script | Description |
| --- | --- | --- |
| `npm run dev` | `node scripts/dev.js` | Starts the API server and Vite dev server together. |
| `npm run dev:web` | `vite` | Starts only the Vite dev server. |
| `npm run server` | `node server/index.js` | Starts only the API server (port 4000 by default). |
| `npm run build` | `tsc --noEmit && vite build` | Type checks, then builds the production frontend into `dist/`. |
| `npm start` | `node server/index.js` | Runs the production server: API + uploads + built `dist/` frontend. |
| `npm test` | `node --test server/tests/*.test.js` | Runs backend integration tests against a temporary database. |
| `npm run lint` | `eslint .` | Lints TypeScript, TSX, and backend JS files. |
| `npm run typecheck` | `tsc --noEmit` | Type checks without emitting files. |
| `npm run preview` | `vite preview` | Serves the production frontend build locally (API must run separately). |
| `npm run db:migrate` | `node server/migrate.js` | Applies pending SQL migrations from `server/migrations/`. |
| `npm run db:seed` | `node server/seed.js` | Creates categories, settings, and the admin account from `ADMIN_EMAIL` / `ADMIN_PASSWORD`. No demo data. |
| `npm run admin:create` | `node server/create-admin.js` | Creates or updates an admin account from `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME`. |
| `npm run backup` | `node scripts/backup.js` | Writes a consistent SQLite snapshot and keeps the newest `BACKUP_KEEP` copies. |

---

## Environment variables

Copy `.env.example` to `.env`. Never commit `.env`.

| Variable | Default | Purpose |
| --- | --- | --- |
| `NODE_ENV` | `development` | `development` or `production`. |
| `PORT` | `4000` | HTTP server port. |
| `HOST` | `0.0.0.0` | HTTP bind address. |
| `APP_ORIGIN` | empty | Public website origin, for example `https://notunayon.com`. Used by the same-origin check. |
| `DATABASE_PATH` | `server/data/notunayon.db` | SQLite database file path. Use a persistent disk in production. |
| `UPLOADS_DIR` | `server/uploads` | Uploaded listing image folder. Use a persistent disk in production. |
| `LOG_DIR` | `server/data/logs` | Folder for `security.log` JSON lines. |
| `SESSION_TTL_DAYS` | `7` | Login session lifetime in days. |
| `SESSION_IDLE_HOURS` | `48` | Session ends after this many hours without activity. `0` disables the idle check. |
| `COOKIE_SECURE` | `true` in production | Set `true` when served over HTTPS. |
| `COOKIE_SAMESITE` | empty | Optional cookie policy: `Lax`, `None`, or `Strict`. Empty uses `Lax`, except hosted dev preview hosts use `None; Secure`. |
| `REQUIRE_EMAIL_VERIFICATION` | `true` in production | Blocks login until the email address is verified. |
| `TRUST_PROXY` | `true` | Read the client IP from `X-Forwarded-For`. Set `false` if the server is directly exposed. |
| `FORCE_HTTPS` | `true` in production | Redirect HTTP requests to HTTPS when the proxy sends `X-Forwarded-Proto: http`. |
| `UPLOAD_MAX_PER_HOUR` | `30` | Informational limit value; upload routes allow 30 per hour per user. |
| `BACKUP_DIR` / `BACKUP_KEEP` | `server/data/backups` / `14` | Output folder and number of backup copies kept by `npm run backup`. |
| `EXPOSE_AUTH_TOKENS` | `true` outside production | Returns verification/reset tokens in API responses in development. Keep off in production. |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` / `ADMIN_NAME` | — | Admin bootstrap account created by seed/admin scripts. Required when no admin exists yet. |
| `REQUIRE_SELLER_VERIFICATION` | `true` | Initial value of the admin setting that blocks unapproved sellers from publishing. |
| `VITE_API_TARGET` | `http://localhost:4000` | API target for the Vite dev proxy. |

Runtime data (`server/data/`, `server/uploads/`, `*.db`) is ignored by Git.

---

## Database setup & migrations

- Migrations live in `server/migrations/` as ordered `.sql` files (`001_init.sql`, ...).
- The server and `npm run db:migrate` apply pending migrations automatically and record them in `schema_migrations`.
- **Safe migration procedure for production:**
  1. Back up the database first: `cp "$DATABASE_PATH" "$DATABASE_PATH.backup-$(date +%F)"` (and copy `UPLOADS_DIR` if needed).
  2. Deploy the new code and run `npm run db:migrate` (or restart the server, which migrates on start).
  3. Add new schema changes as new numbered `.sql` files. Do not edit already-applied migration files.
  4. Test the migration on a copy of the production database before running it on the live file.
- To use a different database file, set `DATABASE_PATH` before running any command.

---

## Testing

```bash
npm test
```

The test suite (`server/tests/api.test.js`) starts a real HTTP server on a random port with a temporary SQLite database and temporary upload folder. It covers:

- Registration, login, logout, password reset, validation, duplicate accounts, session invalidation.
- Buyer/seller/admin role checks and ownership checks.
- Seller verification workflow (pending seller blocked from publishing, admin approval).
- Listing CRUD, pause, soft delete, search, filters, sorting, pagination.
- Offer creation, counteroffer, acceptance, rejection, withdrawal, invalid transitions.
- Order creation, status flow, cancellation, stock decrement and restoration.
- Saved listings, buyer requests, messages, notifications, contact and sourcing forms.
- Image upload type/content/size validation.
- Admin user management, listing moderation, categories, reports, settings, audit logs.
- Database persistence across closing and reopening the database file.

Before committing, run:

```bash
npm run typecheck && npm run lint && npm run build && npm test
```

---

## Production deployment

The backend needs a **long-running Node process and a persistent disk** for the SQLite file and uploaded images. Do not deploy the API as serverless functions.

### Option A: Any Node host / VPS (recommended)

1. Set environment variables (see `.env.example`), with `NODE_ENV=production`, `APP_ORIGIN=https://your-domain`, `COOKIE_SECURE=true`, `FORCE_HTTPS=true`, and `DATABASE_PATH` / `UPLOADS_DIR` / `LOG_DIR` on a persistent disk.
2. Install dependencies and build the frontend:
   ```bash
   npm ci
   npm run build
   ```
3. Create schema and the admin account:
   ```bash
   npm run db:migrate
   npm run db:seed
   ```
   (Or run `ADMIN_EMAIL=... ADMIN_PASSWORD=... npm run admin:create` at any time.)
4. Start the server with a process manager such as systemd or PM2:
   ```bash
   NODE_ENV=production npm start
   ```
5. Put the server behind an HTTPS reverse proxy (Nginx, Caddy, Cloudflare Tunnel). Proxy `/` to `http://127.0.0.1:4000` and set `HOST=127.0.0.1` so the Node port is not exposed directly. Uploaded images are served from `/uploads/...` by the same process. Read [SECURITY.md](./SECURITY.md) before going live.
6. Schedule backups: `BACKUP_DIR=/var/backups/notunayon npm run backup` (daily, stored off the server). Keep `LOG_DIR` private and monitor `security_events` in Admin → Settings.

Example Nginx location:

```nginx
location / {
  proxy_pass http://127.0.0.1:4000;
  proxy_set_header Host $host;
  proxy_set_header X-Forwarded-Host $host;
  proxy_set_header X-Forwarded-Proto $scheme;
  proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
}
```

### Option B: Docker

A `Dockerfile` is included. It builds the frontend, runs the server on port 4000, and stores the database and uploads under `/data`.

```bash
docker build -t notunayon .
docker run -d --name notunayon -p 4000:4000 \
  -v notunayon-data:/data \
  -e APP_ORIGIN=https://your-domain \
  -e COOKIE_SECURE=true \
  -e ADMIN_EMAIL=admin@your-domain \
  -e ADMIN_PASSWORD='a-long-password-123' \
  notunayon
docker exec notunayon node server/seed.js
```

Then point your HTTPS proxy at port 4000.

### Option C: Vercel / static hosting

`vercel.json` only covers the frontend SPA rewrites. Vercel cannot run this backend as-is because it needs a persistent server and disk. Either:
- Host the frontend on Vercel and the backend on a Node host, and update `vercel.json` with a rewrite of `/api/(.*)` and `/uploads/(.*)` to the backend URL (set `APP_ORIGIN` to the Vercel domain and configure cookies accordingly), or
- Deploy the full app (frontend + backend) on the Node host as in Option A.

For cross-domain cookies between the frontend and API, run both on the same site (for example `example.com` and `api.example.com` through one proxy, or a rewrite path) to keep the `SameSite=Lax` session cookie working. If the frontend and API are on different sites and must share a session, set `COOKIE_SAMESITE=None` (requires HTTPS).

### Administrator account setup

- Development and production: set `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME`, and run `npm run db:seed` (or `npm run admin:create`). No credentials are hardcoded in the repository. `db:seed` refuses to create the admin without a valid `ADMIN_EMAIL` and a strong `ADMIN_PASSWORD`.
- Password reset/verification emails: no email provider is configured. Live reset and verification tokens are never written to production logs. Add an email provider (for example a free-tier transactional email service) to deliver these links. Until then, keep `REQUIRE_EMAIL_VERIFICATION=false` only if you accept unverified accounts, and create accounts with `npm run admin:create` / `db:seed`.
- Continuous integration: `.github/workflows/ci.yml` runs lint, typecheck, tests and build on each push and pull request to `main` (free on public repositories).

---

## Project structure

```text
notunayon/
├── public/                 # Static assets (favicon.svg, icons.svg, product images)
├── scripts/
│   └── dev.js              # Starts API server + Vite together
├── server/
│   ├── migrations/         # Versioned SQL schema migrations
│   ├── routes/             # Auth, marketplace, orders/social, admin route handlers
│   ├── tests/              # Integration tests (node:test)
│   ├── app.js              # API route registration
│   ├── auth.js             # Password hashing, sessions, rate limiting
│   ├── config.js           # Environment configuration (.env loading)
│   ├── create-admin.js     # Admin bootstrap script
│   ├── db.js               # SQLite connection, migrations, transactions
│   ├── errors.js           # HTTP error types
│   ├── index.js            # HTTP server + static frontend/uploads serving
│   ├── migrate.js          # Migration CLI
│   ├── router.js           # Small JSON router with auth/rate-limit support
│   ├── seed.js             # Categories + admin bootstrap seed (no demo data)
│   ├── utils.js            # Mappers, formatting, unit conversion, smart search
│   └── validate.js         # Input validation helpers
├── src/
│   ├── api.ts              # Frontend API client
│   ├── assets/             # Bundled static assets
│   ├── components/         # block/, dashboard/, ui/
│   ├── context/            # AppProvider backed by the API
│   ├── data/constants.ts   # Locations and helper constants
│   ├── i18n/               # i18next configuration, DOM observer, en/bn locales
│   ├── pages/              # Route page components and dashboards
│   ├── theme/              # Light/dark theme state and helpers
│   ├── types/              # Shared TypeScript definitions
│   ├── utils/              # Matching and label utilities
│   ├── App.tsx             # Routes + role route guards
│   ├── index.css           # Global styles and Tailwind CSS entry
│   └── main.tsx            # Application entry point
├── API.md                  # API endpoint reference
├── BACKEND.md              # Backend architecture, schema, security notes
├── Dockerfile              # Production image
├── .env.example            # Environment variable template
├── eslint.config.js
├── index.html
├── package.json
├── tsconfig.json
├── vercel.json
└── vite.config.js
```

---

## Notes on backend behavior

- **No payment gateway is integrated.** Buyers and sellers agree on payment and pickup directly. Orders record quantities, unit prices, totals, and status only.
- **Email delivery is not configured.** Verification and password reset tokens are printed to the server log (and returned as `devTokens` outside production).
- **No demo data:** `npm run db:seed` creates categories, settings, and one admin account only. Integration tests use a separate test-only fixture under `server/tests/fixtures/`, which the app never loads.
- **Frontend API target:** the frontend calls same-origin `/api/...` and `/uploads/...`. In development Vite proxies them to port 4000; in production the Node server serves both the API and the built frontend.
