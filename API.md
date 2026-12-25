# Notunayon API Reference

Base URL: `/api`. All responses are JSON. Successful responses return the documented object. Errors return `{ "error": "message" }` with the listed status code, and sometimes `details`.

Authentication uses the `notunayon_session` cookie, set by login/register. Send requests with `credentials: "same-origin"` (the frontend does this). Mutation requests must use `Content-Type: application/json`.

## Auth

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | Public | Body: `role` (`buyer` or `seller`), `name`, `business`, `email`, `phone`, `password`, `location`, `industry`, `materials`. Sellers start with status `pending`. Sets session cookie. `400` validation, `409` duplicate email/phone. |
| POST | `/api/auth/login` | Public | Body: `identity` (email or phone), `password`. `401` wrong credentials, `403` suspended/rejected or `{ code: "email_not_verified" }` when email verification is required, `429` after repeated failures (`Retry-After` header). Sets session cookie. |
| POST | `/api/auth/logout` | Public | Clears session cookie. `204`. |
| GET | `/api/auth/me` | Public | `{ user }` or `{ user: null }`. |
| PATCH | `/api/auth/profile` | Auth | Update `name`, `business`, `phone`, `location`, `industry`, `materials`. |
| POST | `/api/auth/forgot-password` | Public | Body: `email`. Always `200` with a generic message. Throttled per email. In development only, the reset token is returned in `devTokens` and printed to the server log. |
| POST | `/api/auth/reset-password` | Public | Body: `token`, `password`. Token is single-use and expires in 1 hour. Invalidates existing sessions. |
| POST | `/api/auth/verify-email` | Public | Body: `token`. Marks email verified. |
| POST | `/api/auth/resend-verification` | Public / Auth | Logged-in users resend for their own account. Logged-out users send `{ email }`. The reply is always generic. Development only: returns `devTokens`. |

## Public stats

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| GET | `/api/stats` | Public | `{ activeListings, verifiedProducers, registeredBuyers, materialsExchangedKg }`. Counts come from real database rows. |

## Categories

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| GET | `/api/categories` | Public | `{ items: [{ id, name, label_bn, listing_count, active_listing_count }] }`. |
| GET | `/api/admin/categories` | Admin | Same with admin counts. |
| POST | `/api/admin/categories` | Admin | Body: `name`, `label_bn`. `409` duplicate. |
| PUT | `/api/admin/categories/:id` | Admin | Rename or change Bangla label. |
| DELETE | `/api/admin/categories/:id` | Admin | `204`. `409` if listings or requests use the category. |

## Listings

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| GET | `/api/listings` | Public | Active, non-paused listings. Query: `q` (smart search), `category`, `location`, `condition`, `availability`, `minPrice`, `maxPrice`, `minQty` (MT), `sellerId`, `sort` (`recommended`, `newest`, `price-low`, `price-high`, `quantity`), `page`, `pageSize` (max 200). Returns `{ items, total, page, pageSize, totalPages }`. |
| GET | `/api/listings/mine` | Seller | All listings owned by the seller, including paused/removed. |
| GET | `/api/listings/:id` | Public | `{ listing, seller }`. Paused/removed listings are visible only to the owner or an admin (`404` otherwise). Public views are recorded for analytics. |
| POST | `/api/listings` | Seller | Body: `name`, `category` (or `category_id`), `price`, `unit` (`kg`/`MT`/`bag`), `quantity`, `quantityUnit` (`MT`/`tonnes`/`kg`/`bags`), `location`, `condition`, `availability`, `frequency`, `minimum` (kg), `description`, `image` (uploaded path or https URL), `negotiable`. Requires seller status `approved` when `require_seller_verification` is on (`403`). |
| PUT | `/api/listings/:id` | Seller (owner) | Update fields. `403` for other sellers. |
| PATCH | `/api/listings/:id/pause` | Seller (owner) | Body: `{ paused: boolean }`. |
| DELETE | `/api/listings/:id` | Seller (owner) / Admin | Soft delete (`status = 'removed'`). `204`. |
| POST | `/api/listings/:id/report` | Auth | Body: `reason`, `details`. Creates a report and notifies admins. |

Smart search understands phrases like `Rice husk near Rajshahi`, `Cow manure under ৳30/kg`, `Poultry litter, 5 tonnes`.

## Saved listings

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| GET | `/api/saved` | Auth | `{ ids, items }` for active saved listings. |
| POST | `/api/saved/:listingId` | Auth | Save listing. `201`. |
| DELETE | `/api/saved/:listingId` | Auth | Remove from saved. `204`. |

## Buyer requests

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| GET | `/api/requests` | Public | Open requests. Query: `q`, `location`, `page`, `pageSize`. |
| GET | `/api/requests/mine` | Buyer | Own requests, including closed. |
| POST | `/api/requests` | Buyer | Body: `material`, `category`, `quantity` (number + `unit`, or object `{ amount, unit }`, or string), `location`, `price` or `target_price`, `condition`, `date`, `notes`. |
| PATCH | `/api/requests/:id/close` | Buyer (owner) / Admin | Marks request closed. |
| DELETE | `/api/requests/:id` | Buyer (owner) / Admin | `204`. |

## Offers

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| GET | `/api/offers` | Auth | Buyer sees own offers, seller sees offers on their listings, admin sees all. Query: `status`, `page`, `pageSize`. Returns `{ items, total, page, pageSize, totalPages }`. |
| GET | `/api/offers/:id` | Participant / Admin | `{ offer }`. |
| POST | `/api/offers` | Buyer | Body: `listing_id`, `price` (৳ per kg), `quantity`, `unit` (`kg`/`MT`/`tonnes`), `message`. Validates stock and minimum order. `201`. |
| POST | `/api/offers/:id/accept` | Seller on `Pending`, Buyer on `Countered` | Accepts at the offer or counter price, subtracts stock, creates a `Confirmed` order in one transaction. Returns `{ offer, order_no }`. `409` when stock is short or status is wrong. |
| POST | `/api/offers/:id/reject` | Seller on `Pending`/`Countered`, Buyer on `Countered` | Marks `Rejected`. |
| POST | `/api/offers/:id/counter` | Seller (owner of `Pending` offer) | Body: `price` (৳ per kg), `message`. Status becomes `Countered`. |
| POST | `/api/offers/:id/withdraw` | Buyer (owner of `Pending` offer) | Status becomes `Withdrawn`. |

## Orders

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| GET | `/api/orders` | Auth | Buyer sees own purchases, seller sees own sales, admin sees all. Query: `status`, `page`, `pageSize`. |
| GET | `/api/orders/:id` | Participant / Admin | Accepts database ID or order number (for example `NT-2026-0006`). |
| POST | `/api/orders` | Buyer | Direct order at listed price. Body: `listing_id`, `quantity`, `unit`. `201`. |
| POST | `/api/orders/:id/status` | Participant / Admin | Body: `status` (`Confirmed`, `In progress`, `Completed`, `Cancelled`). Allowed transitions: seller/admin `Confirmed → In progress`, seller/admin/buyer-owner `In progress → Completed`, seller/admin `Confirmed → Completed`, buyer/admin `Confirmed → Cancelled`, seller/admin `In progress → Cancelled`. Cancelling restores stock. `409` for invalid transitions. |

## Messages and notifications

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| GET | `/api/messages/threads` | Auth | Threads grouped by counterpart and listing, with messages and unread count. |
| POST | `/api/messages` | Auth | Body: `listing_id` (recipient defaults to the listing seller) or `recipient_id`, and `body`. `201`. |
| GET | `/api/messages/unread-count` | Auth | `{ count }`. |
| GET | `/api/notifications` | Auth | `{ items, unread }`, latest 50. |
| POST | `/api/notifications/:id/read` | Auth | Marks one notification read. |
| POST | `/api/notifications/read-all` | Auth | Marks all read. |

## Uploads and public forms

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| POST | `/api/uploads/image` | Auth | Body: `{ data: "data:image/png;base64,..." }`. JPEG/PNG/WEBP, magic-byte checked, max 2.5 MB. Returns `{ url: "/uploads/<file>" }`. |
| POST | `/api/contact` | Public | Body: `name`, `email`, `subject`, `message`. `201`. |
| POST | `/api/enquiries` | Public | Body: `name`, `company`, `email`, `phone`, `location`, `material`, `quantity`, `service`, `notes`. `201`. |
| GET | `/api/analytics` | Buyer / Seller | Real stats: `views`, `offers`, `value`, `activeDays`, `weekly` (7 days), `weeklyTotal`, `categories`. |
| GET | `/api/health` | Public | `{ ok: true, time }`. |

## Administrator

| Method | Path | Access | Description |
| --- | --- | --- | --- |
| GET | `/api/admin/stats` | Admin | User counts, active listings, pending verifications, order count, open reports, completed revenue, weekly listing counts, category shares, recent users. |
| GET | `/api/admin/users` | Admin | Query: `role`, `status`, `q`. Returns `{ items, total }`. |
| PATCH | `/api/admin/users/:id/status` | Admin | Body: `status` (`active`, `approved`, `rejected`, `suspended`), optional `note`. Sellers: `approved`/`rejected`/`suspended`; buyers: `active`/`suspended`. Suspended/rejected users lose their sessions. Admin accounts cannot be changed here. Writes an audit log. |
| GET | `/api/admin/listings` | Admin | All listings including removed/paused. Query: `status`, `q`, `sellerId`. |
| PATCH | `/api/admin/listings/:id/status` | Admin | Body: `status` (`active`, `paused`, `removed`). Writes an audit log. |
| GET | `/api/admin/requests` | Admin | All buyer requests. |
| GET | `/api/admin/orders` | Admin | All orders, paginated. |
| GET | `/api/admin/reports` | Admin | Listing reports with listing name and reporter. |
| PATCH | `/api/admin/reports/:id` | Admin | Body: `status` (`open`, `resolved`, `dismissed`), optional `resolution`. |
| GET | `/api/admin/contact-messages` | Admin | Contact and sourcing submissions. |
| PATCH | `/api/admin/contact-messages/:id` | Admin | Body: `status` (`new`, `handled`). |
| GET | `/api/admin/settings` | Admin | `{ require_seller_verification }`. |
| PUT | `/api/admin/settings` | Admin | Body: `{ require_seller_verification: boolean }`. |
| GET | `/api/admin/audit-logs` | Admin | Latest 200 admin actions. |
| GET | `/api/admin/security-events` | Admin | Security event log, paginated. Query: `type` (prefix), `severity` (`info`, `warning`, `critical`), `page`, `pageSize`. Never contains passwords or valid tokens. |

## Status codes

`200` OK · `201` Created · `204` No Content · `400` Validation error · `401` Not logged in · `403` Not allowed · `404` Not found · `409` Conflict (duplicate, stock shortage, invalid state change) · `413` Body too large · `415` Wrong content type · `429` Rate limited (`Retry-After` header) · `500` Unexpected server error.

All mutation requests must send `Content-Type: application/json` and must come from the app's own origin. Cross-site requests, `Origin: null`, and `Sec-Fetch-Site: cross-site` are rejected with `403`.

See [SECURITY.md](./SECURITY.md) for the full list of limits and controls.
