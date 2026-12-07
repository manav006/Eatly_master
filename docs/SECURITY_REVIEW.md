# Eatly security review - Phase 9 Part A

Date: 7 December 2026 · Reviewed by: opencode / SubQ Savant 1.4 · Scope: the whole `server/` API
surface and the `client/` build (no deployment or paid services).

This review checks the rules in Section 13 of the Master Reference: Zod on every input, auth and
role middleware on protected routes, no secrets in logs, private KYC, encrypted bank details, and
safe production behaviour. Everything below was checked against the real code.

---

## 1. Route protection inventory

`authenticate` reads the Bearer access token, verifies the JWT, loads the user and rejects
inactive/blocked users. `requireRole(...)` then checks the role. Blocked users are also
disconnected from Socket.IO immediately.

### Intentionally public routes (no login)

| Route | Why it is public |
|---|---|
| `GET /` | Returns only the API name and links |
| `GET /api/v1/health` | Deployment health check; no customer data |
| `POST /auth/otp/request`, `/otp/verify`, `/refresh`, `/logout` | Login/session bootstrap. Rate limited (IP + phone), OTP hashed, 5 attempts, 5 min |
| `GET /restaurants`, `/restaurants/:id`, `/restaurants/:id/menu`, `/search`, `/home` | Browsing needs no account. `isFavorite` appears only with a valid optional token |
| `GET /restaurants/:id/reviews` | Public reviews, masked names, no phone/email |
| `GET /geocode/search`, `/geocode/reverse` | Address picker runs before login. Rate limited 60/15 min, cached, proxied with a real User-Agent |
| `/api-docs`, `/api-docs.json` | Developer docs. **Disabled in production** unless `ENABLE_API_DOCS=true` |

### Authenticated routes

| Area | Middleware |
|---|---|
| `POST /restaurant-portal/register`, `GET /restaurant-portal/me` | `authenticate` only (a customer becomes an owner) |
| `POST /rider/register` | `authenticate` only (a customer becomes a rider) |
| `/users/*`, `/notifications/*` | `authenticate` |
| `/uploads/*` | `authenticate` + upload rate limit |
| `/restaurant-portal/*` (except the two above) | `authenticate` + `requireRole(restaurant_owner)` |
| `/restaurant-portal/orders/*`, `/restaurant-portal/reviews/*` | `authenticate` + owner/staff (orders) or owner (reviews), own restaurant only |
| `/cart/*`, `/coupons/*`, `/orders/*`, `/favorites/*` | `authenticate` + `requireRole(customer)` |
| `/orders/:id/invoice` | `authenticate`; the service allows only the owning customer, that restaurant's owner or an admin |
| `/orders/:id/review` | `authenticate` + customer, owning order only |
| `/rider/*` (except register) | `authenticate` + `requireRole(rider)` |
| `/admin/*` | `authenticate` + `requireRole(admin)` |
| `/dev/orders/*` | Development guard (403 in production) + `authenticate` |
| Socket.IO | JWT in the handshake; rooms `user:{id}`, `restaurant:{id}`, `admin`, `order:{id}` (own orders only) |

Every router that holds private data starts with `router.use(authenticate, ...)`; there is no route
that was forgotten.

---

## 2. What was checked and fixed

### Helmet and headers
- `helmet()` is enabled for every API response, `x-powered-by` is disabled. Swagger UI is mounted
  before helmet only because its inline assets need the default CSP; this is now irrelevant in
  production because API docs are off there.
- CORS allows **only** `CLIENT_URL`, with `credentials: true`. Socket.IO uses the same origin.

### Proxy / client IP
- Fixed: in production the app now sets `trust proxy` (default `1`, or `TRUST_PROXY`). Without it,
  every visitor behind Render/Railway shares the proxy's IP and one person could exhaust the rate
  limits. Locally it stays 0.

### Body and upload limits
- JSON and urlencoded bodies are capped at **200 KB** (was 1 MB). Menu and registration payloads are
  far below that.
- Uploads are capped by multer at `MAX_UPLOAD_MB` (default 5 MB), jpg/png/webp/pdf only, in memory
  (nothing is written to the server disk).

### Rate limits
| Endpoint | Limit |
|---|---|
| OTP request (per IP, express-rate-limit) | 5 / 15 min |
| OTP request (per phone, DB-backed) | 5 / hour (`OTP_PHONE_HOURLY_LIMIT`) |
| OTP request (per IP, DB-backed) | 20 / hour (`OTP_IP_HOURLY_LIMIT`) |
| OTP verify / refresh | 20 / 15 min |
| Uploads | 60 / 15 min |
| **Order creation (added)** | 30 / 15 min |
| Rider location pings | 60 / min + 2 s socket throttle |
| Geocoding proxy (added) | 60 / 15 min |

The DB-backed OTP counters work without Redis and expire through a TTL index.

### Error responses
- Fixed: production 5xx responses return `Something went wrong` only. Stacks and internal messages
  never reach the client. Every response carries the request id in `meta.requestId`.
- 4xx messages are the ones written in the services (safe, helpful).

### Logging
- New structured logger: JSON lines in production (`level`, `time`, `message`, request fields),
  human-readable in development.
- Phone numbers are masked and keys matching `authorization`, `cookie`, `token`, `otp`, `password`,
  `secret` or `authkey` are redacted before anything is printed.
- No OTP or phone number is logged in production. Development logs the fixed OTP on purpose.

### KYC and bank data
- Cloudinary documents are private; admins get 10-minute signed URLs. Non-admin serializers return
  only `hasFile: true`, never a URL or public id.
- Bank account numbers are AES-256-GCM encrypted at rest and always masked in responses
  (`accountNoMasked`); no endpoint returns the encrypted value.
- The public restaurant view excludes documents, bank, owner, email, phone and commission.

### Socket.IO
- JWT required on every handshake; the user is loaded from the database and blocked users are
  rejected. Customers can join `order:{id}` only for their own order. Rider GPS is throttled and
  forwarded only to that order's customer. Admin/rider/restaurant rooms are assigned by role.

### Other fixes in this pass
- `DEV_FIXED_OTP` is impossible in production (startup guard).
- All dev routes and seed scripts share one production guard.
- The dev simulator route now uses the shared guard (same behaviour: 403 `DEV_ONLY`).
- Request ids are generated/accepted (`x-request-id`) and echoed.
- Graceful shutdown, unhandled-rejection/uncaught-exception logging, and an index check were added.
- Cron sweeps now have an in-process lock so an overlapping tick is skipped.
- `npm run create-admin -- +91...` bootstraps the first admin without hard-coded demo numbers.

---

## 3. Findings that were already fine (no change)

- Passwords do not exist (OTP-only); OTPs are HMAC-hashed with a constant-time compare.
- Refresh tokens are random, stored hashed, rotated on use, and expire after 30 days.
- JWT access tokens live 15 minutes.
- Coupon/pricing logic is server-side; the client never decides amounts.
- Order, delivery and payout writes that span documents use MongoDB transactions.
- Mongo injection is reduced by Zod schemas plus `express-mongo-sanitize`.

---

## 4. Remaining risks / not fixed (accepted or owner decision)

| Risk | Why not fixed here | Recommendation |
|---|---|---|
| Tokens are stored in `localStorage` (Zustand persist) | Changing to httpOnly cookies is a large auth redesign | Keep a strict CSP and avoid third-party scripts; revisit later |
| No CSRF token | Bearer tokens are not sent automatically by the browser, so classic CSRF does not apply | Revisit if you move to cookies |
| Rate limits and sockets are in memory | No Redis in the MVP | Run exactly **one** API instance |
| Public Nominatim usage in development | Policy requirement | Configure a production geocoding provider (`VITE_GEOCODING_PROVIDER=server` + `GEOCODING_PROVIDER_URL`) |
| No WAF / CDN rate limiting | Hosting choice | Put Cloudflare (or similar) in front later |
| `npm audit` reports vulnerabilities in transitive packages | Auto-fixing could break the app | Review `npm audit` before launch and update carefully |
| No independent penetration test | Out of scope for an AI session | Book one before handling real payments/data |
| Account deletion is manual | Legal retention needs a human | Admin reviews the request list |
| Email addresses are not verified | Not required for OTP login | Add verification if email becomes important |
| Dev database credentials exist on this machine | Normal for development | Never commit `.env`; rotate if leaked |

---

## 5. Verification

- `server/tests/hardening.test.js` (22 tests): production config guard (missing/weak/equal JWT
  secrets, localhost URL, `DEV_FIXED_OTP`), production-only dev-route refusal, seed-guard refusal,
  MSG91 success/failure/provider-error/timeout with a mocked fetch, OTP limits per phone and per IP,
  the live OTP endpoint returning 429, `create-admin` create/promote/invalid, Terms acceptance,
  account deletion request + admin list, and production error responses hiding the internal
  message and stack.
- Full server suite and client build are run at the end of the session (see PROGRESS.md).
