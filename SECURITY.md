# Notunayon security guide

This document lists the security controls in the code and the steps needed for a safe
production deployment.

## Authentication

- Passwords are hashed with scrypt (`N=32768, r=8, p=1`, 16-byte random salt, 64-byte key). Older hashes with default parameters still verify.
- Passwords must be 8-200 characters and include letters and numbers. Common weak starts are rejected.
- Session tokens are random 256-bit values. Only a SHA-256 hash is stored in the database.
- Session cookie is `HttpOnly`, `SameSite=Lax` (or `None; Secure` on hosted dev previews), and `Secure` in production.
- Sessions expire after `SESSION_TTL_DAYS` (absolute) and `SESSION_IDLE_HOURS` (idle). Suspended or rejected accounts lose all sessions.
- Password reset ends every session for that account. Reset links expire in 1 hour and work once. Verification links expire in 24 hours and work once.
- Requesting a new reset or verification link invalidates older unused links for the same account.
- Failed logins are limited per account (8 in 15 minutes) and per IP (30 in 15 minutes), with `Retry-After` responses. Login timing is equalized for unknown accounts.
- `REQUIRE_EMAIL_VERIFICATION=true` (default in production) blocks login until the email is verified.
- Auth tokens are never written to production logs. In development only, tokens are printed and returned as `devTokens`.
- No password hash, token or secret is sent to the frontend.

## Authorization and ownership

Every protected route checks the session and the role. Before read, update or delete, the
server checks that the user owns the record:

- Listings: only the owning seller can edit, pause or delete (admin can remove/restore).
- Offers: only the buyer or seller in the offer can read it. Only the seller accepts or counters a pending offer. Only the buyer accepts a counteroffer or withdraws a pending offer.
- Orders: only the buyer, seller or an admin can read or change an order.
- Requests, saved listings, notifications and messages are scoped to the logged-in user.
- Admin routes require the `admin` role and write an audit log entry.

## Input validation

- Every write endpoint validates types, lengths, enums and numbers. Objects are rejected where text is expected.
- Control characters are stripped from text. JSON bodies with `__proto__`, `constructor` or `prototype` keys are cleaned before handlers run.
- Query parameters (search, sort, filters, pagination, admin filters) are validated against allowed values.
- All SQL uses prepared statements. No user input is joined into SQL text.
- Images: JPEG, PNG or WEBP data URLs only, 2.5 MB maximum, magic bytes checked, stored with random names under `/uploads/`. SVG and other types are rejected. Listing image fields accept only `/products/...` or `/uploads/...` paths.
- Upload and write endpoints have per-user rate limits.

## Abuse protection

| Area | Limit |
|---|---|
| All API calls | 1200 per minute per IP |
| Login | 100 per 10 minutes per IP, plus account/IP lockout after failures |
| Register | 30 per hour per IP |
| Reset / verify / resend | 20 per hour per IP, plus per-email limits |
| Contact / sourcing form | 20 per hour per IP |
| Uploads | 60 per hour per IP, 30 per hour per user |
| Listings create | 20 per hour per user |
| Offers create | 40 per hour per user |
| Messages | 60 per 10 minutes per user |
| Reports | 20 per hour per user |

Rate limit hits, origin failures, failed logins, lockouts, blocked logins and server errors
are written to `security_events` and to `LOG_DIR/security.log`. Admins see the latest events in
**Admin → Settings → Security log**, and via `GET /api/admin/security-events`.

## Browser and transport protection

- Mutations require `Content-Type: application/json`, a matching `Origin` (or `Referer`), and are rejected for `Origin: null` or `Sec-Fetch-Site: cross-site`.
- API responses send `Cache-Control: no-store`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy` and `Permissions-Policy`.
- The HTML app sends a Content-Security-Policy and `X-Frame-Options: SAMEORIGIN`.
- In production, `http` requests reported by the proxy redirect to `https` (308) and HTTPS responses send HSTS.
- The static file server blocks path traversal, and `/uploads/` names must match `[A-Za-z0-9._-]+`.

## Production checklist

1. Set `NODE_ENV=production`, `APP_ORIGIN=https://your-domain`, `COOKIE_SECURE=true`, `FORCE_HTTPS=true`.
2. Terminate TLS at a reverse proxy (Caddy, Nginx) or load balancer. Do not expose port 4000 directly to the internet; bind `HOST=127.0.0.1` and proxy to it.
3. Keep `server/data/notunayon.db`, uploads and logs on a private disk. Do not open any database port to the public internet. The database file is created with mode `600`.
4. Put secrets only in server environment variables or a secret manager. Never put secrets in `VITE_*` variables, frontend code, or the repository.
5. Run `npm run db:seed` with `ADMIN_EMAIL` and a strong `ADMIN_PASSWORD`; the seed creates categories and one admin only, with no demo data.
6. Run `npm run backup` daily with `BACKUP_DIR` on separate storage, and test restoring a backup.
7. Email delivery is not included. Connect an email provider for verification and reset links before opening signup. Until then keep `REQUIRE_EMAIL_VERIFICATION=false` only if you accept unverified accounts.
8. Keep dependencies updated and monitor `security_events` for repeated failures or rate limits.
9. Rotate the admin password and any leaked secret immediately. Run `npm audit` and review alerts.
