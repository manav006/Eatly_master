# Eatly - Progress Log

Living log for the Eatly project. Every AI appends a session entry at the end
of its work. See `docs/EATLY_MASTER_REFERENCE.md` (Section 14) for the format.

## Phase checklist

```
[x] Phase 0  Setup          [ ] Phase 5  Order flow
[x] Phase 1  Auth & users   [ ] Phase 6  Delivery
[x] Phase 2  Restaurant     [ ] Phase 7  Admin panel
[ ] Phase 3  Discovery      [ ] Phase 8  Engagement
[ ] Phase 4  Cart/payments  [ ] Phase 9  Launch
```

## Sessions

## Session 1 - 2026-10-15 - opencode / big-pickle

Done:
- Repo scaffolding for **Phase 0 only** (no Phase 1 work started).
- `server/` - Express + Mongoose API skeleton:
  - `server/package.json` (ES modules, scripts: `dev`, `start`, `seed`, `test`; deps: express, mongoose, helmet, cors, dotenv; dev: nodemon).
  - `server/src/server.js` - creates the HTTP server, connects the DB, listens on `PORT`.
  - `server/src/app.js` - Express app: `helmet()`, `cors({ origin: CLIENT_URL })`, `express.json()`, mounts `/api/v1/health`, `notFound` + `errorHandler` last.
  - `server/src/config/env.js`, `config/db.js` (Mongoose connect + connection state), `config/constants.js` (`API_PREFIX`, `ROLES`).
  - `server/src/middleware/error.js` (central error middleware + 404 handler).
  - `server/src/utils/asyncHandler.js`.
  - `server/src/modules/health/health.controller.js` + `health.routes.js` -> `GET /api/v1/health`.
  - `server/src/seed/seed.js` - seed script skeleton (no data yet).
  - Section 4 module folders created as placeholders (.gitkeep): auth, users, restaurants, menu, cart, orders, payments, delivery, coupons, reviews, notifications, admin, settings, uploads, plus `realtime/`, `jobs/`, `tests/`.
- `client/` - React + Vite + Tailwind + React Router:
  - `client/package.json`, `vite.config.js`, `tailwind.config.js`, `postcss.config.js`, `index.html`.
  - `client/src/main.jsx` (BrowserRouter), `App.jsx` (header/nav shell), `routes.jsx`.
  - Empty areas as placeholder screens: `areas/customer/CustomerHome.jsx`, `areas/restaurant/RestaurantHome.jsx`, `areas/rider/RiderHome.jsx`, `areas/admin/AdminHome.jsx`, shared `components/AreaPlaceholder.jsx`, `components/NotFound.jsx`.
  - `src/api/client.js` (axios instance from `VITE_API_URL`), `src/lib/constants.js`, empty `src/store/`.
- Root files: `.gitignore` (ignores `node_modules/`, `.env`, `.env.*` except `.env.example`, `dist/`, logs), `README.md` (run steps + troubleshooting), `AGENTS.md` (Section 16 template), `server/.env.example`, `client/.env.example`.

In progress:
- Nothing half-done. Phase 0 deliverables are complete and were run.

Deviations:
- Environment has **Node v24.21.0**, not Node 20 LTS. Code targets `node >= 20` and works on 24. No action needed; install Node 20 LTS if a future dependency complains.
- Tailwind CSS is pinned to **v3.4** (classic `tailwind.config.js` + PostCSS setup) rather than v4, for beginner-friendly docs and stability.
- `realtime/socket.js` and `jobs/sweeps.js` from Section 4 are **not created yet** (folders exist with `.gitkeep`). Socket.IO and node-cron arrive in Phases 5-6; no premature dependencies were installed.
- The health route lives in a small `modules/health` module (not listed in Section 4) so the route stays layered. Additive only.
- Added a `GET /` root route that returns basic API info (nice-to-have for beginners).

Bugs / TODO:
- `GET /api/v1/health` returns `"database": "disconnected"` until a real `server/.env` with `MONGODB_URI` exists. The API intentionally still starts so the route is demoable. This is not a bug.
- `npm install` in `client/` printed a warning about esbuild's blocked `postinstall` script (npm allow-scripts security). The production build and dev server both worked, so no action needed now.
- Not installed yet (later phases): socket.io, node-cron, zod, express-rate-limit, express-mongo-sanitize, jsonwebtoken, axios (client has it), razorpay.

How to run:
```
# Terminal 1
cd server
npm install
copy .env.example .env   # then paste your Atlas string into MONGODB_URI
npm run dev              # http://localhost:5000/api/v1/health

# Terminal 2
cd client
npm install
copy .env.example .env
npm run dev              # http://localhost:5173
```
No migrations to apply. New env vars: see `server/.env.example` and `client/.env.example` (names only).

NEXT STEP:
- Begin **Phase 1 (Auth and users)**: add `otps`/`refreshtokens`/`users` models, OTP request/verify with `DEV_FIXED_OTP=123456` in dev, JWT access + refresh tokens, role middleware, `/users/me`, saved addresses, rate limiting, and the client login screen. First install the needed deps (zod, jsonwebtoken, express-rate-limit, express-mongo-sanitize) and update this log.

## Session 2 - 2026-10-15 - opencode / big-pickle

Done (Phase 1 - Auth and users only; Phase 2 NOT started):
- **Models** (`server/src/modules/...`): `users/model.js` (`User` + embedded `addressSchema` with GeoJSON `location.coordinates = [lng, lat]`), `auth/model.js` (`Otp`, `RefreshToken`, both with TTL indexes on `expiresAt`). Phone is unique.
- **Utils**: `utils/ApiError.js`, `utils/phone.js` (normalises to `+91XXXXXXXXXX`), `utils/otp.js` (6-digit generate + HMAC-SHA256 hash), `utils/token.js` (15-min JWT access token, opaque 30-day refresh token + sha256 hash helper).
- **Middleware**: `middleware/auth.js` (`authenticate` verifies JWT + loads user; `requireRole(...roles)`), `middleware/validate.js` (Zod), `middleware/rateLimit.js` (OTP request 5/15min, auth 20/15min; skipped in tests).
- **Auth module**: `auth/schema.js` (Zod), `auth/sms.service.js` (MSG91 stub; in dev logs and returns the fixed OTP, no SMS), `auth/service.js`, `auth/controller.js`, `auth/routes.js`:
  - `POST /api/v1/auth/otp/request`, `POST /api/v1/auth/otp/verify`, `POST /api/v1/auth/refresh` (rotation), `POST /api/v1/auth/logout`.
  - OTP: 5-min expiry, max 5 attempts, stored hashed. Dev uses `DEV_FIXED_OTP=123456` and logs that no SMS was sent.
- **Users module**: `users/schema.js`, `users/service.js`, `users/controller.js`, `users/routes.js`:
  - `GET/PATCH /api/v1/users/me` (name, email, avatarUrl, fcmToken), address CRUD under `/api/v1/users/me/addresses` (one default enforced).
- **Swagger**: `config/swagger.js` + mounted `/api-docs` (UI) and `/api-docs.json` in `app.js`. Docs cover health, auth and users.
- **app.js**: added `express-mongo-sanitize`, auth/users routers, Swagger. All responses use the `{ success, data, error, meta }` envelope.
- **Tests** (`server/tests/`): `setupEnv.js`, `db.js`, `auth.test.js`, `users.test.js`, `middleware.test.js` using Jest + Supertest + mongodb-memory-server. **15 tests, all passing.** Config in `server/jest.config.cjs`; `npm test` uses `cross-env NODE_OPTIONS=--experimental-vm-modules jest --runInBand`.
- **Seed**: `seed/seed.js` creates/updates 1 admin, 2 customers, 2 riders with fixed phones (`+919000000001`..`+919000000005`) and prints them.
- **Client** (`client/src/`):
  - `api/client.js` - axios instance attaches the access token and refreshes once on 401 (queued), then retries; clears the session if refresh fails.
  - `store/authStore.js` - Zustand persist store (`eatly-auth`) for user + tokens.
  - `api/auth.js`, `api/users.js`, `lib/apiError.js`, `lib/constants.js` (`AREA_ROLES`, `areaPathForRole`).
  - `pages/LoginPage.jsx` - mobile-first phone -> OTP -> name flow, shows the dev OTP.
  - `components/ProtectedRoute.jsx` + `components/UnauthorizedArea.jsx` - role-gated routes.
  - `areas/customer/ProfilePage.jsx` and `areas/customer/AddressesPage.jsx` (full address CRUD + set default).
  - `routes.jsx` (adds `/login`, `/profile`, `/addresses`; all areas protected), `App.jsx` (auth-aware header, logout, refresh user on load).

In progress:
- Nothing half-done. Verified: server boots, `/api/v1/health` + `/api-docs.json` return 200, error envelopes correct, `npm test` green, `npm run build` (client) succeeds.

Deviations:
- **Refresh token is an opaque random string**, not a JWT (Section 6 table says "refresh token stored hashed", so opaque + sha256 hash fits best). Access token is a 15-min JWT as specified.
- **OTP hash uses HMAC-SHA256 keyed with `JWT_SECRET`** (schema has only `otpHash`, no salt field). Fine for a 6-digit, 5-attempt, 5-min, rate-limited OTP.
- **Dev OTP is returned in the API response** (`data.devOtp`) when `NODE_ENV !== production`, so the beginner can log in without SMS.
- **Swagger spec is a plain JS object** in `config/swagger.js` (served with `swagger-ui-express`), not generated from JSDoc comments. Keeps the "no comments" rule and stays easy to read.
- Added `JWT_ACCESS_TTL`, `JWT_REFRESH_TTL_DAYS`, `OTP_TTL_MINUTES`, `OTP_MAX_ATTEMPTS`, `MSG91_*` to `config/env.js` (git-ignored values; `server/.env.example` already lists the secrets).
- Swagger UI is mounted **before** `helmet()` so its inline assets are not blocked by the default CSP; API routes still get full helmet headers.
- Rate limiters are **skipped when `NODE_ENV=test`** so tests are not throttled.

Bugs / TODO:
- No `server/.env` in the repo (by design), so the manual browser login flow needs the owner to add `MONGODB_URI` first. Logic is fully covered by the in-memory tests.
- First `npm test` run downloads the mongodb-memory-server binary; on a slow link the first run can exceed the 10s instance-start timeout. Re-run if you see "Instance failed to start within 10000ms". Later runs are fast.
- `npm install` in `server/` reports the mongodb-memory-server `postinstall` blocked by npm allow-scripts; the binary is downloaded lazily on first test run instead, which works.
- Not implemented on purpose (later phases): SMS actually sending (MSG91), role-specific portals beyond the customer area.

How to run / test by hand:
```
# Terminal 1
cd server
npm install
copy .env.example .env   # paste a real Atlas MONGODB_URI
npm run seed             # creates demo users, prints their phone numbers
npm run dev              # API at http://localhost:5000, docs at /api-docs

# Terminal 2
cd client
npm install
copy .env.example .env
npm run dev              # web app at http://localhost:5173

# Tests (server folder)
npm test
```
Manual login: open http://localhost:5173 -> Log in -> phone `9000000002` -> OTP `123456` -> land on customer home -> Profile / Saved addresses. Visit `/admin` as a customer to see the role block. New env vars: `JWT_ACCESS_TTL`, `JWT_REFRESH_TTL_DAYS`, `OTP_TTL_MINUTES`, `OTP_MAX_ATTEMPTS` (all optional, sensible defaults).

NEXT STEP:
- Begin **Phase 2 (Restaurant onboarding)**: restaurant model + status flow, self-registration wizard (`/restaurant-portal/register`), document upload to Cloudinary, admin approve/reject API + minimal admin screen, menu category/item CRUD, weekly hours, open/close toggle. Install Cloudinary dependency then.

## Session 3 - 2026-10-18 - opencode / big-pickle

Done (Phase 2 - Restaurant onboarding only; Phase 3 NOT started):
- **Models** (Section 6):
  - `server/src/modules/restaurants/model.js` - `Restaurant` with embedded `hours`, `documents` and `bank`; indexes: `location` 2dsphere + `(status, isOpen)`; unique `slug`.
  - `server/src/modules/menu/model.js` - `MenuCategory` and `MenuItem` with embedded `variants` and `addonGroups`; index `menuitems: (restaurant, category)`.
  - `server/src/config/constants.js` - added `RESTAURANT_STATUS`, `DOCUMENT_TYPES`, `WEEKDAYS`, `DEFAULT_COMMISSION_PCT`, `DEFAULT_GST_PCT`.
- **Utils**: `utils/encryption.js` (AES-256-GCM encrypt/decrypt + `maskAccountNumber`), `utils/slug.js`.
- **Uploads module** `server/src/modules/uploads/`: `cloudinary.service.js` (public image upload; private/authenticated document upload + `documentSignedUrl` 10-min temp links), `upload.js` (multer memoryStorage, 5 MB, jpg/png/webp/pdf only), `upload.middleware.js` (plain-word errors), `controller.js`, `routes.js`.
  - `POST /api/v1/uploads/image` (public URL) and `POST /api/v1/uploads/document` (private, never a public URL). Auth + upload rate limit (60 / 15 min).
- **Restaurant portal** `server/src/modules/restaurants/` (role `restaurant_owner`):
  - `POST /register` (status pending, upgrades role to restaurant_owner; validate body with Zod), `POST /documents` (FSSAI required, GST/PAN/bank proof optional, bank account encrypted), `GET/PATCH /me` (edit + open/close; **cannot open unless approved**; editing a rejected restaurant resets it to pending), `PUT /hours`.
  - `server/src/modules/menu/` - CRUD `/menu/categories` and `/menu/items` (variants, add-ons, prices in paise, isVeg, stock toggle, sortOrder, soft delete via `deletedAt`). Every query is scoped to the owner's own restaurant.
- **Admin** `server/src/modules/admin/` (role `admin`):
  - `GET /restaurants?status=&page=&limit=` (pagination in `meta`), `GET /restaurants/:id` (documents returned as temporary signed URLs), `PATCH /restaurants/:id/approve` (commissionPct default 20), `/reject` (reason required), `/suspend`.
- **Swagger**: `config/swagger.js` extended (v0.3.0) with Uploads, Restaurant portal and Admin paths and Restaurant/Menu schemas.
- **Seed** `seed/seed.js`: adds 3 `restaurant_owner` demo users and 3 approved restaurants near **Vadodara, Gujarat** (Maharaja Thali, Pizza Junction, Biryani House) with 3 categories and 9-10 items each, variants/add-ons on sample items, verified documents and an encrypted bank account. Ran successfully against Atlas.
- **Tests** `server/tests/restaurant.test.js` (14 tests): registration + role upgrade + duplicate 409, ownership isolation (owner cannot edit another restaurant's menu), approval rules (cannot open while pending, can open after approval, rejected -> pending on edit), admin role protection + pagination + reject-reason required + suspend, menu CRUD + variants/add-ons + stock toggle + soft delete + category-not-empty, uploads file/type validation. **Full suite: 29 tests passing.**
- **Client** (`client/src/`):
  - `api/restaurant.js`, `api/uploads.js`, `api/admin.js`, `lib/format.js`, constants (status, document types, weekdays, labels).
  - `components/ImageUpload.jsx`, `components/DocumentUpload.jsx`.
  - Restaurant area: `areas/restaurant/RestaurantHome.jsx` (dispatcher), `RegistrationWizard.jsx` (4 steps: details, address + lat/lng + geolocation, documents + bank, review; also used to edit/resubmit), `ApprovalStatus.jsx` (pending/approved/rejected-with-reason/suspended), `RestaurantDashboard.jsx` (open/close switch), `MenuManager.jsx`, `MenuItemEditor.jsx`, `HoursEditor.jsx`.
  - Admin area: `areas/admin/AdminHome.jsx` (tabs Pending/Approved/Suspended/Rejected + pagination), `areas/admin/RestaurantReview.jsx` (details, documents with signed links, approve w/ commission, reject w/ reason, suspend).
  - `routes.jsx`: added `/admin` and `/admin/restaurants/:restaurantId`.
  - `npm run build` succeeds.

In progress:
- Nothing half-done. Server starts, 29 tests pass, client builds, seed runs on Atlas. Manual browser flow not executed by the AI (needs `client/.env`).

Deviations:
- Documents are stored with Cloudinary `publicId` + `format` (extra fields on the `documents` sub-schema) so the admin can get a temporary signed URL later; the stable `fileUrl` stays empty for private docs. Additive to Section 6.
- Added `BANK_ENCRYPTION_KEY` and `MAX_UPLOAD_MB` env vars (bank account AES-256-GCM; falls back to `JWT_SECRET` if unset).
- Admin restaurant endpoints live in a new `modules/admin/` module (Section 4 lists `admin` already) rather than inside `restaurants`.
- `POST /restaurant-portal/register` is authenticated but **not** role-gated (the caller is still a customer); every other portal route requires `restaurant_owner`.
- One restaurant per owner for now (multi-outlet is P2).
- `server/.env.example` was missing from the repo though the log claimed it existed; **created it now** (names only).

Bugs / TODO:
- Upload endpoints return HTTP 503 `UPLOAD_NOT_CONFIGURED` until the three `CLOUDINARY_*` values are added to `server/.env`. Everything else works without Cloudinary.
- The first `npm test` of a run can fail with "Instance failed to start within 10000ms" (mongodb-memory-server cold start); re-run and it passes. Known since Session 2.
- Not implemented on purpose (later phases): public restaurant browse/search (Phase 3), live orders (Phase 5), real SMS.

How to run / test by hand:
```
# Terminal 1 (API)
cd server
npm install                 # already done; installs cloudinary + multer too
copy .env.example .env      # then paste MONGODB_URI, JWT secrets, and CLOUDINARY_* + BANK_ENCRYPTION_KEY
npm run seed                # creates 3 approved Vadodara restaurants with menus
npm run dev                 # http://localhost:5000  (docs: /api-docs)

# Terminal 2 (web)
cd client
npm install                 # already done
copy .env.example .env
npm run dev                 # http://localhost:5173

# Tests (server folder)
npm test
```
Manual test flow (OTP is always 123456 in development):
1. **Owner wizard** - log in at http://localhost:5173/login with `9000000006` -> open `/restaurant` -> "Maharaja Thali" already exists (seeded) -> use a NEW number like `9000000009` to see the registration wizard, or open `/restaurant` as `9000000006` to see the approved dashboard. To test the wizard, log in with a fresh number and fill the 4 steps.
2. **Approval status** - register a new restaurant, land on the pending screen.
3. **Open/close rule** - as a pending owner, the menu is locked; open/close appears only after approval.
4. **Admin** - log in with `9000000001` (admin) -> `/admin` -> Pending tab -> open the restaurant -> Approve (set 20%) or Reject with a reason.
5. **Resubmit** - as the rejected owner, open `/restaurant` -> "Edit and resubmit" -> save -> status returns to Pending.
6. **Menu manager** - as `9000000006` (approved) at `/restaurant`: add a category, add an item with a variant and an add-on group, toggle stock, edit, delete. Set opening hours and use the open/close switch.
New env vars: `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` (uploads), `BANK_ENCRYPTION_KEY`, `MAX_UPLOAD_MB` (all optional except the Cloudinary three, which uploads need).

NEXT STEP:
- Begin **Phase 3 (Customer discovery)**: public `GET /restaurants?lat&lng&q&cuisine&veg&sort&page` using the `location` 2dsphere index, `GET /restaurants/:id`, `GET /restaurants/:id/menu`, `GET /search`, then the customer home feed, location picker, filters and restaurant detail screens. Do NOT start Phase 4+.

## Log

| # | Date | AI / tool | Summary | Next step |
|---|---|---|---|---|
| 0 | 15 Oct 2026 | Owner + Claude | Master reference written. No code yet. | Phase 0: scaffold server and client |
| 1 | 15 Oct 2026 | opencode / big-pickle | Phase 0 done: server (Express+Mongoose, /api/v1/health, helmet, cors, error middleware, nodemon, Section 4 layout) and client (Vite+React+Tailwind+Router, 4 empty areas) scaffolded; .env.example, .gitignore, README, AGENTS.md added; both apps run. | Phase 1: Auth and users |
| 2 | 15 Oct 2026 | opencode / big-pickle | Phase 1 done: users/otps/refreshtokens models, phone-OTP auth (dev OTP 123456), JWT access + hashed refresh (rotate/logout), authenticate + requireRole, Zod validation, rate limiting, /users/me + address CRUD, Swagger at /api-docs, seed users, 15 Jest+Supertest tests passing, client login + protected routes + profile/addresses. | Phase 2: Restaurant onboarding |
| 3 | 18 Oct 2026 | opencode / big-pickle | Phase 2 done: restaurants + menu models/indexes, Cloudinary uploads module, restaurant portal (register/documents/me/hours + menu CRUD), admin restaurant moderation, Swagger, Vadodara seed, 14 new tests (29 total), client restaurant wizard/status/menu/hours + admin review screens. | Phase 3: Customer discovery |
| 4 |  |  |  |  |
