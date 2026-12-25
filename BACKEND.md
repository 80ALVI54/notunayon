# Notunayon Backend Architecture

Notunayon's backend is a Node.js HTTP API with a SQLite database. It serves the API, uploaded images, and the built React frontend from one process. It uses only Node built-ins (`node:http`, `node:sqlite`, `node:crypto`), so there are no extra backend dependencies.

- **Server entry:** `server/index.js` (serves `/api/*`, `/uploads/*`, and the built `dist/` frontend with SPA fallback)
- **API router:** `server/router.js`, `server/app.js`
- **Routes:** `server/routes/auth.routes.js`, `market.routes.js`, `orders.routes.js`, `admin.routes.js`
- **Database:** `server/db.js`, schema in `server/migrations/001_init.sql`
- **Seed data:** `server/seed.js` (categories + settings + admin bootstrap; no demo marketplace data)
- **Admin bootstrap:** `server/create-admin.js`
- **Tests:** `server/tests/api.test.js` (Node test runner, real HTTP + temporary SQLite database)
- **Endpoint reference:** [API.md](./API.md)
- **Setup and deployment:** [DEVELOPMENT.md](./DEVELOPMENT.md)

## Architecture (simple explanation)

Think of the app as a shop with a locked filing cabinet:

- **Frontend (React)** is the shop counter. It shows pages and sends requests to the API.
- **API server** is the shop worker. It checks who you are, checks what you are allowed to do, and reads or changes records.
- **SQLite database** is the filing cabinet. Every user, listing, offer, and order is stored in tables with links between them. The file is saved on disk, so data stays after a restart.
- **Sessions** are a signed-in cookie. The browser holds a random token. The server stores only a hash of that token. Passwords are stored as salted scrypt hashes, never as plain text.
- **Inventory** is tracked in kilograms in the database. This avoids unit mistakes when an offer is in kg and a listing is in MT. Accepting an offer subtracts stock inside one database transaction. Cancelling an order adds stock back inside a transaction.
- **Transactions** make multi-step actions safe. If stock is not enough, the order is not created and the offer stays unchanged.
- **Migrations** are versioned SQL files in `server/migrations/`. Applied files are recorded in `schema_migrations`, so running migrations again is safe.

## Database schema

Tables in `server/migrations/001_init.sql`:

| Table | Purpose |
| --- | --- |
| `users` | Buyers, sellers, admins. Email and phone are unique. Seller status controls verification: `pending`, `approved`, `rejected`, `suspended`. |
| `sessions` | Hashed login tokens with expiry. |
| `auth_tokens` | Hashed email verification and password reset tokens. |
| `categories` | Material categories. Listings and buyer requests reference categories by ID. |
| `listings` | Marketplace listings. Stock is stored as `quantity_kg`; display quantity is derived from `quantity_unit` and price is converted to price per kg when needed. Soft-deleted with `status = 'removed'`. |
| `listing_tags` | Small tags attached to a listing. |
| `listing_views` | One row per listing detail view, used for real analytics. |
| `saved_listings` | Buyer shortlist. |
| `buyer_requests` | Sourcing requirements posted by buyers. |
| `offers` | Buyer offers with statuses `Pending`, `Accepted`, `Rejected`, `Countered`, `Withdrawn`. Stores counter price/message and resulting order ID. |
| `orders` | Orders created when an offer is accepted or a buyer orders directly. Statuses: `Confirmed`, `In progress`, `Completed`, `Cancelled`. |
| `notifications` | Per-user notifications shown in the dashboard bell. |
| `messages` | Buyer–seller messages, grouped into threads by listing and counterpart. |
| `contact_messages` | Contact form messages and sourcing enquiry forms. |
| `reports` | Listing reports submitted by users; resolved or dismissed by admins. |
| `platform_settings` | Key/value settings, currently `require_seller_verification`. |
| `audit_logs` | Record of administrator actions. |

Foreign keys are enforced (`PRAGMA foreign_keys = ON`), WAL mode is enabled, and timestamps are ISO-8601 UTC strings.

### Units

- Quantity: `MT` and `tonnes` = 1000 kg, `kg` = 1 kg, `bags` = 40 kg. The database stores kilograms only.
- Price: listing price may be per `kg`, `MT` (1000), or `bag` (40). Offers and orders store a price per kg, so an order total is always `price_per_kg × quantity_kg`.

### Stock rules

- An offer cannot exceed the listing's available stock and cannot be below the listing's minimum order quantity (kg).
- Accepting an offer checks stock and subtracts it atomically. If stock reaches zero, the listing is paused automatically.
- Cancelling a `Confirmed` or `In progress` order adds the stock back and reactivates a paused listing.
- Removed listings stay in the database so order history remains valid.

## Security

- Passwords: salted scrypt hashes. Minimum 8 characters with letters and numbers.
- Sessions: random 256-bit tokens in an `HttpOnly`, `SameSite=Lax` cookie. The `Secure` flag is on in production unless `COOKIE_SECURE=false`. In development, requests from hosted preview hosts (`*.freebuff.site`, `*.style.dev`) get `SameSite=None; Secure` so the cookie works inside an embedded preview frame. `COOKIE_SAMESITE` can override this. Session tokens are stored as SHA-256 hashes.
- Role checks: `requireAuth` and `requireRole` run on every protected route. Ownership checks run for listings, offers, orders, requests, saved items, and admin actions.
- Validation: all input is parsed and validated before use. All SQL uses parameterized statements.
- JSON only: mutation requests must send `Content-Type: application/json`.
- Origin check: cookie-authenticated mutations from a different origin are rejected. `APP_ORIGIN` and `X-Forwarded-Host` are trusted. Hosted dev previews (`*.freebuff.site`, `*.style.dev`) are allowed only outside production.
- Rate limits: in-memory fixed-window limits on login, registration, password reset, contact/enquiry forms, uploads, and general API traffic.
- Uploads: JPEG, PNG, or WEBP data URLs only, max 2.5 MB, with magic-byte validation, random server filenames, and no script execution.
- Errors: unexpected server errors are logged server-side and returned as a generic message. Passwords and tokens are never returned.
- Production: `EXPOSE_AUTH_TOKENS` defaults to off in production; verification and reset tokens are printed to the server log instead. Configure a real email provider to deliver them to users.

## Environment

See [.env.example](./.env.example). The server automatically loads a `.env` file from the project root when present.

Key variables: `NODE_ENV`, `PORT`, `HOST`, `APP_ORIGIN`, `DATABASE_PATH`, `UPLOADS_DIR`, `SESSION_TTL_DAYS`, `COOKIE_SECURE`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `REQUIRE_EMAIL_VERIFICATION`, `REQUIRE_SELLER_VERIFICATION`.
