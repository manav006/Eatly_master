# Eatly - Progress Log

Living log for the Eatly project. Every AI appends a session entry at the end
of its work. See `docs/EATLY_MASTER_REFERENCE.md` (Section 14) for the format.

## Phase checklist

```
[x] Phase 0  Setup          [x] Phase 5  Order flow
[x] Phase 1  Auth & users   [x] Phase 6  Delivery
[x] Phase 2  Restaurant     [x] Phase 7  Admin panel
[x] Phase 3  Discovery      [x] Phase 8  Engagement
[x] Phase 4  Cart/payments  [ ] Phase 9  Launch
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

## Session 4 - 2026-10-18 - opencode / big-pickle

Done (Phase 3 - Customer discovery only; Phase 4 NOT started):
- **Settings module** `server/src/modules/settings/`:
  - `model.js` (`Setting`: unique `key` + mixed `value`), `service.js` (`DEFAULT_SETTINGS` = serviceRadiusKm 8, minOrder 9900 paise, defaultCommissionPct 20; `ensureDefaultSettings()` upserts them; `getSetting(key)` falls back to defaults when the collection is empty).
  - `server/src/server.js` seeds defaults on startup (warning only if it fails); seed script also seeds them. Admin editing is a later phase (P0 in Phase 7), intentionally not built.
- **Discovery endpoints** `server/src/modules/restaurants/discovery.{schema,service,controller,routes}.js`, mounted at `/api/v1` in `app.js` (public, no auth):
  - `GET /restaurants?lat&lng&q&cuisine&veg&rating&sort&page&limit` - MongoDB `$geoNear` on the 2dsphere index, only `status=approved` within `serviceRadiusKm` (from settings). Returns `distanceKm`, `etaMinutes` (avgPrepTimeMin + travel at 20 km/h), `isOpen` (manual toggle AND today's hours, overnight windows handled). Closed restaurants still listed, flagged, and sorted last for every sort. Filters: `q` (name/cuisine regex, escaped), `cuisine` (exact, case-insensitive), `veg=true` (isVegOnly), `rating` (min ratingAvg). Sorts: relevance (nearest), rating, time, cost. Pagination in `meta { page, limit, total, totalPages, serviceRadiusKm }`.
  - `GET /restaurants/:id?lat&lng` - details; **404 unless approved**; never exposes documents, bank, owner, email, phone, commissionPct or status (custom public serializer).
  - `GET /restaurants/:id/menu` - active categories with items (soft-deleted skipped, inactive categories skipped, `isAvailable` kept so out-of-stock shows), variants and add-on groups.
  - `GET /search?q&lat&lng&type&limit` - restaurants (name/cuisine) and dishes (item name, via nearby approved restaurant ids) returned **separately** as `{ restaurants, dishes }`; `type` filters to `all` (default), `restaurants` or `dishes` so the client can show section tabs; regex is escaped so `.*` in `q` is safe.
  - `GET /home?lat&lng` - `{ cuisineChips (from nearby cuisines, top 12), topRated (open, ratingCount>0, top 6), fastest (open, top 6), banners: [] }`.
  - New `server/src/utils/geo.js` (`haversineKm`, `round1`) for detail-page distance.
- **Swagger** `config/swagger.js` bumped to v0.4.0: `Discovery` tag + all five public paths + `PublicRestaurant` schema.
- **Seed** `seed/seed.js`: 3 restaurants now varied - Maharaja Thali (veg-only, rating 4.4/214, 20 min prep, open), Pizza Junction (4.1/156, 30 min, open), Biryani House (**closed**: `isOpen=false`, 4.5/321, 35 min). Different costForTwo, ratings and prep times so every filter/sort can be demoed. **Prints the map centre**: Vadodara, Gujarat lat=22.3072 lng=73.1812.
- **Tests** `server/tests/discovery.test.js` (16 new tests): settings defaults + persistence, radius filtering (far/pending/suspended/rejected excluded), veg/rating/cuisine/q filters, rating/cost/time sorts with closed-last, radius from settings + pagination, public detail (no documents/bank/owner/email/commission leaks, 404 for pending/suspended/bad ids), menu skips deleted items and inactive categories but keeps `isAvailable=false`, 404 menu for unapproved, search restaurants+dishes separation + `type=restaurants`/`type=dishes`/invalid-type + regex-safety, home feed shape (closed excluded from topRated/fastest). **Full suite: 47 tests passing.**
- **Client** (`client/src/`):
  - Deps added: `leaflet`, `@tanstack/react-query`, dev `vite-plugin-pwa`.
  - `store/locationStore.js` - Zustand persist (`eatly-location`); `useCurrentLocation()` falls back to Vadodara centre so the app works before a pin is chosen. `api/geocode.js` - Nominatim (OpenStreetMap) search + reverse geocode. `api/discovery.js` - the five endpoints.
  - `App.jsx` - QueryClientProvider; customer paths (`/`, `/location`, `/search`, `/restaurants*`, `/orders`, `/profile`, `/addresses`) render inside `CustomerShell` (mobile-first max-w-lg + `BottomNav`); other areas keep the Phase 2 header.
  - `routes.jsx` - customer discovery routes are **public** (no login to browse); only `/profile` and `/addresses` still require login. LocationPicker is lazy-loaded (Leaflet 155 kB chunk).
  - Components: `CustomerShell`, `BottomNav` (Home/Search/Orders/Profile), `LocationBar` (current area + Change), `RestaurantCard` (cover, closed overlay, PURE VEG badge, rating, ETA, distance, cost), `FilterSortBar` (veg only, rating 4+, sort select), `VegSymbol`, `Skeletons`, `States` (empty + error), `lib/hooks.js` (useDebouncedValue).
  - Pages: `CustomerHome` (location bar, search box, cuisine chips, top rated, fastest, restaurants-near-you with load-more), `LocationPicker` (GPS permission, Nominatim address search with suggestions, Leaflet map with draggable pin / tap-to-move, reverse-geocoded label, saves to Zustand and best-effort creates a "Current" saved address when logged in), `RestaurantsPage` (filters + sort + cuisine chip from query string + load-more), `SearchPage` (debounced 300 ms suggestions, **Both / Restaurants / Dishes section tabs** wired to the API `type` param and the `?type=` query string, out-of-stock labels), `RestaurantPage` (cover, rating, ETA, cuisines, cost, min order, sticky category tab bar that smooth-scrolls, veg symbol, bestseller, out-of-stock, customise bottom sheet with variants + add-ons, **add button disabled - "Adding to cart comes in Phase 4"**), `OrdersPage` placeholder ("No orders yet").
  - PWA: `vite-plugin-pwa` in `vite.config.js` (manifest "Eatly", theme `#e23744`, standalone, 192/512 + maskable icons, autoUpdate SW, offline navigateFallback). Icons generated by `client/scripts/generate-icons.mjs` (pure-Node PNG writer, no deps) into `client/public/icon-192.png` + `icon-512.png`. Re-run with `node scripts/generate-icons.mjs` if you want to tweak the icon.
  - `npm run build` succeeds (main chunk ~354 kB, LocationPicker chunk ~155 kB, SW precaches 11 entries).

In progress:
- Nothing half-done. Verified: 46 server tests pass, client builds, seed ran against Atlas, and all five endpoints were smoke-tested live (list radius/filters/sort, detail privacy, menu, search, home feed, 400 without lat/lng). Manual browser walk-through needs the owner (GPS/map interaction).

Deviations:
- Public discovery endpoints live in `modules/restaurants/discovery.*` (Section 4 lists the `restaurants` module) instead of new module folders; `/search` and `/home` are mounted from the same file at `/api/v1`. Additive only.
- Customer discovery routes are public in the client (removed the customer `ProtectedRoute` guard from `/`); this follows the spec "no login needed to browse". Profile and addresses still require login.
- `App.jsx` now switches layout: customer paths get `CustomerShell` + bottom nav (mobile-first); restaurant/rider/admin/login keep the previous desktop header. No visual change to non-customer areas.
- ETA is an **estimate**: `avgPrepTimeMin + distance/20kmh`, no traffic. Fine for MVP; replace with Google Directions later if desired.
- `getSetting` returns the documented defaults when the settings collection is empty, so tests and a fresh DB work before the first startup/seed inserts them.
- Cuisine filter matches one cuisine exactly (case-insensitive); `q` is a substring match over name and cuisines. Multi-select cuisine is a P1 polish item.
- Nominatim usage is light (debounced search + reverse geocode on pin drop), within the public usage policy for development. Add a server-side geocoding proxy with a proper User-Agent before launch.
- The saved address created from the location picker uses label "Current" and line1 = the geocoded display name; city/pincode are left blank until an address form edit (Phase 1 address page can fill them).

Bugs / TODO:
- First `npm test` of a run can still fail with mongodb-memory-server "Instance failed to start within 10000ms"; re-run and it passes. Known since Session 2.
- `client/.env` is needed for the dev server to reach the API (`VITE_API_URL=http://localhost:5000/api/v1`); without it the axios default is used, which is the same URL, so it works either way.
- PWA installability is verified at build time (manifest + SW generated); the actual "Add to Home screen" step needs a phone/HTTPS or `npm run preview`.
- Search suggestions query the API on every debounce tick (300 ms). Fine for MVP; consider min 2 chars (already) and caching later.
- Item "Add" buttons without variants show "Add - Phase 4" and do nothing; customisable items open the sheet whose primary button is disabled on purpose. Phase 4 wires the cart.
- Not implemented on purpose (later phases): cart/checkout/payments (Phase 4), orders live flow (Phase 5), banners content (admin Phase 7), Nominatim server proxy.

How to run / test by hand:
```
# Terminal 1 (API)
cd server
npm install            # installs new deps (none added server-side this phase)
npm run seed           # re-seeds restaurants: prints "Map centre ... lat=22.3072 lng=73.1812"
npm run dev            # http://localhost:5000  (docs: /api-docs - Discovery tag)

# Terminal 2 (web)
cd client
npm install            # installs leaflet, @tanstack/react-query, vite-plugin-pwa
npm run dev            # http://localhost:5173

# Tests (server folder) - 47 tests
npm test

# PWA preview (optional, client folder)
npm run build && npm run preview    # http://localhost:4173 - installable "Eatly"
```
Manual test flow (no login needed to browse):
1. Open http://localhost:5173 - you land on the customer home with a location bar (default Vadodara) and restaurant list. Bottom nav: Home, Search, Orders, Profile.
2. **Location** - tap "Change": try "Use my current location (GPS)", or type an address (suggestions come from OpenStreetMap Nominatim), or tap/drag the pin on the Leaflet map. Confirm -> home reloads for that area. If logged in, a "Current" saved address appears under Profile -> Addresses.
3. **Filters and sort** - open a cuisine chip from the home page or go to `/restaurants`: toggle "Veg only" (only Maharaja Thali appears), "Rating 4+" (drops Pizza Junction's 4.1), and change the sort (Relevance / Rating / Delivery time / Cost). Biryani House is closed: still listed, "Currently closed" overlay, always at the bottom.
4. **Search** - type "biryani" (restaurant + dishes appear as you type), "paneer" (only dishes), "pizza". Use the **Both / Restaurants / Dishes** tabs to filter the sections. Try a weird query like `(.*` - it returns nothing but does not crash.
5. **Restaurant page** - open Maharaja Thali: cover, 4.4 rating, ETA, cuisines, sticky category tabs (Thali / Starters / Breads & Rice) that scroll the page. Tap "Customise" on Paneer Tikka -> bottom sheet with Half/Full variants and add-ons; the add button is disabled ("Adding to cart comes in Phase 4").
6. **API smoke** (optional): `http://localhost:5000/api/v1/restaurants?lat=22.3072&lng=73.1812&veg=true`, `/api/v1/home?lat=22.3072&lng=73.1812`, `/api/v1/search?q=biryani&lat=22.3072&lng=73.1812`.
No new env vars. Map/location uses free Leaflet + OpenStreetMap (no API key).

NEXT STEP:
- Begin **Phase 4 (Cart, checkout, payments)**: cart model + `/cart` CRUD, server-side quote (`POST /orders/quote`), coupons module, place order, Razorpay online + COD, idempotent webhook, refunds. Install the `razorpay` package then. Do NOT start Phase 5.

## Session 5 - 2026-10-18 - opencode / big-pickle

Done (Phase 4 - Cart, coupons, orders and payments, server + client; Phase 5 NOT started):
- **Server** (committed earlier in this phase as `175430a`):
  - `modules/cart/` - per-user cart (model, schema, service, controller, routes). `GET /cart` returns fresh menu prices plus an `unavailable[]` list; `POST /cart/items` dedupes identical variant/add-on/note configs and rejects another restaurant's item with 409 `CART_RESTAURANT_MISMATCH`; `PATCH`/`DELETE /cart/items/:cartItemId`, `POST /cart/clear`. All routes `authenticate` + `requireRole(CUSTOMER)`.
  - `modules/orders/pricing.js` - `resolveCartItems` (variant price REPLACES base, add-ons added; out-of-stock lines go to `unavailable`), `requireUsableCart`, `computeBill`: `total = (subtotal - discount) + deliveryFee + packagingFee + platformFee + taxes`; per-item GST prorated by the discounted share; delivery = 2500 paise base (first 3 km) + 800/km extra, free above `freeDeliveryAbove`.
  - `modules/orders/` - `stateMachine.js` (409 `INVALID_STATUS_TRANSITION`), quote (`POST /orders/quote` - hard errors CART_EMPTY/ADDRESS_NOT_FOUND/OUT_OF_RADIUS/RESTAURANT_UNAVAILABLE, returns `isMinOrderMet` + `codEnabled`), place (`POST /orders` - COD goes PLACED + clears cart, online goes PAYMENT_PENDING + keeps cart until paid), list/detail/cancel (`GET /orders`, `GET /orders/:orderId` owner-only, cancel allowed only from PAYMENT_PENDING/PAYMENT_FAILED/PLACED, paid orders refunded).
  - `modules/coupons/` - percent/flat coupons with maxDiscount, minOrder, validFrom/To, usageLimit (counted from Order docs), perUserLimit, restaurant scope; `POST /coupons/validate` checks against the user's cart subtotal; codes `COUPON_NOT_FOUND/INACTIVE/NOT_STARTED/EXPIRED/MIN_ORDER/RESTAURANT/USAGE_LIMIT/USER_LIMIT`.
  - `modules/payments/` - Payment model (unique per order, `processedEventIds[]` for idempotent webhooks), `razorpay.js` (real HMAC crypto always; **network faked only when `NODE_ENV=test`**; friendly 503 `RAZORPAY_NOT_CONFIGURED` when keys are missing), `POST /payments/webhook/razorpay` (raw-body HMAC via `express.json({ verify })` hook in `app.js`, event-id dedupe, replay-safe), `POST /payments/:orderId/verify` (checkout HMAC verify + capture for local dev), full/partial-safe refunds (`processed` in test env, `manual` note when unconfigured).
  - `config/constants.js` (`ORDER_STATUS`, `PAYMENT_METHOD`, `PAYMENT_STATUS`), `config/env.js` (razorpay vars), `settings/service.js` defaults extended (`deliveryFeeBase 2500, deliveryFeeBaseKm 3, deliveryFeePerExtraKm 800, freeDeliveryAbove 0, platformFee 500, codEnabled true`), `seed/seed.js` seeds coupons **WELCOME10** (10% max 500, min 199), **FLAT50** (flat 50, min 299, usage 100, 1/user), **PIZZA20** (20% max 100, min 249, Pizza Junction only).
  - Tests: `tests/helpers/phase4.js` + `cart.test.js` (12), `coupons.test.js` (7), `orders.test.js` (14 incl. state-machine units), `payments.test.js` (10); fixed `discovery.test.js` settings assertion for the extended defaults. **Full suite: 90 tests passing (9 suites), 43 of them new this phase.**
- **Client** (this session):
  - `api/cart.js` (cart CRUD, validate coupon, quote, place order, orders list/detail/cancel, payment verify), `lib/cartHooks.js` (`useCart` - enabled only for the customer role, retry false), `lib/razorpay.js` (script loader + `openRazorpayCheckout` promise: handler resolves, `payment.failed` and dismiss reject).
  - `RestaurantPage.jsx` - Add buttons now call the API (simple items add directly, customisable items open the sheet); sheet gained quantity stepper (1-20), required-group enforcement (`minSelect` blocks the button), `maxSelect` disables extra checkboxes, note field, live line total; **409 mismatch asks "start a new cart?" then clears and re-adds**; 401 sends to `/login`; sticky "View cart" bar with count + subtotal.
  - `CartPage.jsx` (qty steppers with delete at 1, unavailable-line removal block, item total, min-order gap banner, sticky checkout bar), `CheckoutPage.jsx` (address radio + manage link, coupon apply/remove with `COUPON_*` error handling, COD/Online radios, live quote bill breakdown, `isMinOrderMet`/closed-restaurant guards, online flow: place order -> Razorpay checkout -> `POST /payments/:orderId/verify` -> placed; dismiss keeps cart + "try again" note), `OrderPlacedPage.jsx`, `OrdersPage.jsx` (real list, status chips), `OrderDetailPage.jsx` (items, full bill, address, timeline, cancel button for cancellable statuses).
  - `lib/format.js` - `statusChipClass`, `statusLabel`, `formatDateTime`; `components/BottomNav.jsx` - 5 tabs (Home, Search, **Cart with item-count badge**, Orders, Profile) with auth redirects; `routes.jsx` - `/cart`, `/checkout`, `/orders`, `/orders/placed/:orderId`, `/orders/:orderId` all behind `ProtectedRoute area="customer"`; `App.jsx` - `/cart` + `/checkout` added to `CUSTOMER_PATHS`.
- **Swagger** `config/swagger.js` bumped to **v0.5.0**: tags Cart/Coupons/Orders/Payments, schemas `CartLine`, `CartView`, `Bill`, `Quote`, `Order`, and all 13 Phase 4 paths (39 paths total).
- **Verified**: `npm test` (server) 90/90 green; `npm run build` (client) green; Swagger document loads.

In progress:
- Nothing half-done. Phase 4 is complete and committed (server `175430a`, client + docs this commit). Manual browser walk-through needs the owner (see flow below).

Deviations:
- **Added `POST /payments/:orderId/verify`** (not in the Section 10 API table): in local dev Razorpay webhooks cannot reach localhost, so the client verifies the checkout HMAC response itself and captures. The webhook stays the production source of truth; both paths are idempotent.
- **No retry endpoint (`POST /orders/:id/pay`)**: Section 7 makes PAYMENT_FAILED terminal, so the kept cart is the retry path (test proves a new order can be placed after a failed one).
- **Fees are not taxed**: GST is computed on item lines only; delivery/packaging/platform fees are untaxed. Written down as pending CA advice before launch.
- **Known limitation**: abandoning the online payment window leaves a PAYMENT_PENDING order in history (it never auto-expires). Placing another online order creates a second order. A sweeper (Phase 5/9) can cancel stale ones.
- Checkout defaults to **COD** (easiest to test by hand without Razorpay keys); the quote's `codEnabled` flag can hide it.
- `/orders` and friends are now **protected** (they were a public placeholder in Phase 3), matching the spec's `C` (customer) access column.

Bugs / TODO:
- First `npm test` of a run can still fail with mongodb-memory-server "Instance failed to start within 10000ms"; re-run and it passes. Known since Session 2.
- Online payment requires `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` in `server/.env` (names already in `.env.example`). Without them online checkout returns the friendly 503 `RAZORPAY_NOT_CONFIGURED` - use COD meanwhile.
- Cart badge and quote update optimistically from API responses; if two devices share one account the other screen refreshes on next focus only.
- Not implemented on purpose (later phases): live order tracking/sockets + restaurant-side order actions (Phase 5), rider flow (Phase 6), admin coupons/settings UI (Phase 7), reviews/favorites (Phase 8).

How to run / test by hand:
```
# Terminal 1 (API)
cd server
npm install            # installs razorpay (added this phase)
npm run seed           # re-seeds; now also prints the 3 seeded coupon codes
npm run dev            # http://localhost:5000  (docs: /api-docs - Cart/Coupons/Orders/Payments tags)

# Terminal 2 (web)
cd client
npm install
npm run dev            # http://localhost:5173

# Tests (server folder) - 90 tests
npm test
```
Manual test flow (log in with `9000000002` / OTP `123456`):
1. **Add to cart** - open Maharaja Thali -> tap "Add" on a simple item, or "Customise" on Paneer Tikka -> pick Half/Full, required add-ons, a quantity, note -> "Add to cart". A "View cart" bar and the bottom-nav Cart badge appear. Add from Pizza Junction next -> you get the "start a new cart?" prompt.
2. **Cart** - `/cart`: steppers, remove, min-order gap banner, "Proceed to Checkout" (disabled until the gap is closed / unavailable items removed).
3. **Checkout** - pick an address (Profile -> Addresses first if you have none), apply coupon `WELCOME10` (or `FLAT50`/`PIZZA20`), watch the live bill breakdown, place a **COD** order -> lands on "Order placed!".
4. **Online payment** - only with Razorpay test keys in `server/.env`: choose "Pay online" -> Razorpay window -> success auto-verifies and the cart clears; closing the window keeps the cart with a "try again" note.
5. **Orders** - bottom nav Orders -> list with status chips -> open one -> timeline, full bill, cancel button while it is still PLACED.
6. **API smoke** (optional): `POST /api/v1/orders/quote` with `{"addressId":"..."}` using a Bearer token, or open `/api-docs` and use "Try it out".
New env vars: `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` (optional for COD-only testing).

NEXT STEP:
- Begin **Phase 5 (Order flow, real time)**: Socket.IO (`realtime/socket.js`), restaurant-side order queue (`/restaurant-portal/orders` accept/preparing/ready + status transitions), customer live tracking (`/orders/:id/track`), and the order-state sweeps job. Do NOT start Phase 6.

## Session 6 - 2026-12-05 - opencode / SubQ Savant 1.4

Done (payment system completely removed; cash on delivery only):
- **Server - payments deleted**: removed the whole `server/src/modules/payments/` folder (model, schema, service, controller, routes, providers) and `server/tests/payments.test.js`. Removed `razorpay` from `server/package.json` (`npm uninstall razorpay`).
- `config/constants.js` - removed `PAYMENT_PENDING` and `PAYMENT_FAILED` from `ORDER_STATUS`; removed `PAYMENT_METHOD` and `PAYMENT_STATUS`.
- `modules/orders/stateMachine.js` - removed payment transitions; added `applyStatus(order, to, { by, note, at })` which asserts the transition, updates status, appends the timeline entry and sets `cashCollectedAt` when the order becomes `DELIVERED`.
- `modules/orders/model.js` - removed `paymentMethod` and `paymentStatus`; added `cashToCollect` (integer paise, required) and `cashCollectedAt` (date, default null). Coupon fields kept (they are discounts, not payments).
- `modules/orders/service.js` - `POST /orders` accepts no payment method, creates the order directly in `PLACED`, sets `cashToCollect = pricing.total`, clears the cart and returns `{ order }`. Cancellation is allowed only while `PLACED` (no refund code). Quote/bill/coupons/fees/GST unchanged. `codEnabled` removed from quote and settings keys.
- `modules/settings/service.js` - removed the `codEnabled` default.
- `app.js` / `server.js` - removed payment routes and the payment provider startup guard.
- `config/env.js` + `server/.env.example` - removed `PAYMENT_PROVIDER` (no `RAZORPAY_*` variables existed in the code).
- `seed/seed.js` - added `--reset` (drops the dev database before seeding); new script `npm run seed:reset`. Settings log line updated.
- **Tests** - `orders.test.js` updated (no payment method, starts PLACED, `cashToCollect === pricing.total`, cancel only before acceptance, delivered sets `cashCollectedAt`); `coupons.test.js` order fixture updated; `setupEnv.js` payment env removed. **Full suite: 79 tests passing (8 suites).**
- **Swagger** `config/swagger.js` bumped to **v0.6.0**: Payments tag and `/payments/verify` removed; order status enum and schema updated with `cashToCollect`/`cashCollectedAt`; place-order and cancel docs rewritten.
- **Client**:
  - `CheckoutPage.jsx` - payment method choice and the test-payment sheet removed. It now shows "Pay cash on delivery: Rs X"; placing the order goes straight to the order-placed page.
  - `api/cart.js` - removed `verifyPaymentApi`.
  - `OrderPlacedPage.jsx` - no payment-pending state; shows the cash amount to pay on delivery.
  - `OrderDetailPage.jsx` - cancel only while `PLACED`; payment line replaced with cash-on-delivery info (or when cash was collected).
  - `lib/format.js` - removed payment status chips.
  - `npm run build` succeeds.

In progress:
- Nothing half-done.

Deviations:
- **The log was wrong about the payment code**: Session 5 says "Razorpay wrapper", but the code was actually a **mock provider** (`PAYMENT_PROVIDER=mock`, `modules/payments/providers/mock.provider.js`), and the client had no `lib/razorpay.js` (the test-payment sheet lived inside `CheckoutPage.jsx`). The `razorpay` package was installed but unused by this code. Everything payment-related is now deleted.
- `applyStatus` is a small helper added to the state machine so the future delivery flow automatically records `cashCollectedAt` on `DELIVERED`. No delivery routes exist yet (Phase 6).
- The Master Reference was updated (schema, lifecycle, API table, env vars, decisions log) to reflect COD-only payments.

Bugs / TODO:
- Old orders in an existing dev database still have the removed payment fields and possibly `PAYMENT_PENDING` statuses. Run `npm run seed:reset` in `server/` once to drop and rebuild the dev database.
- First `npm test` of a run can still fail with mongodb-memory-server "Instance failed to start within 10000ms"; re-run and it passes. Known since Session 2.

How to run:
```
# Terminal 1
cd server
npm install
npm run seed:reset      # ONE COMMAND to reset dev data (drops the database, reseeds everything)
npm run dev             # http://localhost:5000  (docs: /api-docs)

# Terminal 2
cd client
npm install
npm run dev             # http://localhost:5173

# Tests (server folder)
npm test
```
No new env vars. If you have `RAZORPAY_*` or `PAYMENT_PROVIDER` lines in your local `server/.env`, you can delete them (they are no longer read).

NEXT STEP:
- Begin **Phase 5 (Order flow, real time)**: Socket.IO (`realtime/socket.js`), restaurant-side order queue (`/restaurant-portal/orders` accept/preparing/ready + status transitions), customer live tracking (`/orders/:id/track`), and the order-state sweeps job. Do NOT start Phase 6.

## Session 7 - 2026-12-06 - opencode / SubQ Savant 1.4

Done (two reported bugs fixed; server code unchanged):
- **Nearby restaurants only after a location is picked**:
  - `client/src/store/locationStore.js` - removed the silent Vadodara fallback: `useCurrentLocation()` now returns the picked location or `null`. `DEFAULT_LOCATION` renamed to `DEFAULT_MAP_CENTER` and used only as the initial map view in the location picker.
  - `client/src/components/LocationRequired.jsx` (new) - friendly "Set your delivery location" prompt with a link to `/location`.
  - `client/src/areas/customer/CustomerHome.jsx`, `RestaurantsPage.jsx`, `SearchPage.jsx` - home/search/restaurant-list API calls are disabled until a location exists and the prompt is shown instead of results.
  - `client/src/components/LocationBar.jsx` - shows "Choose your location" and a Select button when nothing is picked.
  - `client/src/areas/customer/RestaurantPage.jsx` - detail request only sends lat/lng when a location exists (distance hidden otherwise).
- **The "always 101.5 km away" checkout glitch**:
  - Root cause: `client/src/areas/customer/AddressesPage.jsx` hardcoded **Ahmedabad** coordinates (`23.0225, 72.5714`) as the default for new addresses. Ahmedabad is ~101 km from the seeded Vadodara restaurants, so every quote was OUT_OF_RADIUS at ~101.5 km.
  - `AddressesPage.jsx` - the form now starts from the selected delivery location (or blank fields), city no longer defaults to Ahmedabad, lat/lng are validated (-90..90 / -180..180), and new buttons fill the pin with GPS or the selected delivery location.
  - `client/src/api/geocode.js` - `reverseGeocode` now also returns `city` and `pincode` from Nominatim's address details.
  - `client/src/areas/customer/LocationPicker.jsx` - the "Current" saved address was never actually saved (it sent an empty city/pincode, rejected by the server). It now upserts a valid "Current" address (as default) so checkout delivers to the location the customer picked.

In progress:
- Nothing half-done. `npm run build` (client) succeeds. No server file changed, so the server test suite was not re-run.

Deviations:
- None from the Master Reference. No API, schema or stack change.

Bugs / TODO:
- Addresses saved **before** this fix still contain the old Ahmedabad coordinates. Fix them once: Profile -> Saved addresses -> Edit -> tap "Use selected delivery location" (or "Use my current location") -> Update address.
- Picking a location now makes the "Current" address the default when logged in. This is intentional: the delivery location the customer picks is the one checkout should use.

How to run:
```
# Terminal 1 (API)
cd server
npm run dev

# Terminal 2 (web)
cd client
npm run dev            # http://localhost:5173

# Build check (client folder)
npm run build
```
No new env vars. No migrations.

NEXT STEP:
- Begin **Phase 5 (Order flow, real time)**: Socket.IO (`realtime/socket.js`), restaurant-side order queue (`/restaurant-portal/orders` accept/preparing/ready + status transitions), customer live tracking (`/orders/:id/track`), and the order-state sweeps job. Do NOT start Phase 6.

## Session 8 - 2026-12-06 - opencode / SubQ Savant 1.4

Done (Phase 5 - restaurant order flow, realtime updates and customer tracking; no payment code):
- **Socket.IO** `server/src/realtime/socket.js`: JWT auth on every connection (`auth.token`), rooms `user:{userId}`, `restaurant:{restaurantId}` (owner/staff), `admin`, and `order:{orderId}` (customer's own orders via `order:join`). Emitters: `emitNewOrder`, `emitOrderStatus`, `emitOrderCancelled`. Attached to the same HTTP server in `server.js`.
- **Order state machine** `server/src/modules/orders/stateMachine.js`: Section 7 transitions plus WHO may do each move (restaurant/customer/rider/admin/system), timestamp fields, rejection/cancellation reasons. `409 INVALID_STATUS_TRANSITION` and `403 ACTION_NOT_ALLOWED` errors.
- **Order model** (`modules/orders/model.js`): added `rejectedAt`, `rejectReason`, `cancelledAt`. Orders now store a 4-digit `deliveryOtp` generated at placement (exposed on the customer detail endpoint).
- **Restaurant order queue** (`modules/orders/restaurant.{routes,controller,service,schema}.js`) mounted at `/api/v1/restaurant-portal/orders` (owner or staff): list (status/from/to/page/limit, meta includes `acceptTimeoutMin`), detail, accept (`prepTimeMin`), reject (`reason`), preparing, ready. Every query is scoped to the caller's own restaurant.
- **Timeout sweep** `server/src/jobs/sweeps.js`: node-cron every 30 seconds; `sweepStaleOrders()` auto-rejects PLACED orders older than `acceptTimeoutMin` (new setting, default 3) with an atomic `findOneAndUpdate`, so running twice is safe. `startSweeps()` is called from `server.js`.
- **Events on existing flows**: placing an order emits `order:new` to the restaurant; customer cancel emits `order:status` + `order:cancelled`.
- **Dev route** `POST /api/v1/dev/orders/:id/advance` (`modules/orders/dev.{routes,controller}.js` + `advanceDevOrder` in service): READY -> PICKED_UP -> DELIVERED, owner or admin only, blocked with `403 DEV_ONLY` when `NODE_ENV=production`. DELIVERED sets `deliveredAt` and `cashCollectedAt`.
- **Swagger** v0.7.0: new Restaurant orders / Realtime / Dev tags, 7 new paths, updated order status docs.
- **Seed** prints the owner phone number for each of the 3 restaurants (Maharaja +919000000006, Pizza +919000000007, Biryani +919000000008).
- **Tests** `server/tests/orderFlow.test.js` (13 new): full happy path, invalid transitions, actor rules, cross-restaurant isolation, list meta, reject reason, sweep (including running twice), dev route blocked in production and ownership, socket auth (missing/invalid token), `order:new` delivery, `order:status` delivery and order-room permissions. **Full suite: 92 tests passing (9 suites).**
- **Client**:
  - `lib/socket.js` - socket singleton + `useSocketStatus`, `useSocketEvent`, `useOrderRoom` hooks (disconnect on logout in `App.jsx`).
  - `api/restaurant.js` - restaurant order API calls; `api/cart.js` - `devAdvanceOrder`.
  - `areas/restaurant/RestaurantOrders.jsx` - Live Orders board at `/restaurant/orders` (New / Preparing / Ready / History tabs), repeating sound alarm with "Enable sound" (remembered in localStorage), countdown to accept, order cards (items, variants/add-ons, instructions, cash to collect, address), accept with prep-time choices 10/15/20/30/45, reject with preset or custom reason, start preparing, mark ready, connection dot, refetch on reconnect, history tab with from/to date filter. Linked from the dashboard.
  - `areas/customer/OrderDetailPage.jsx` - tracking page: step tracker (rejected/cancelled states), live updates over the socket, prep time, delivery OTP, cash to pay, cancel while PLACED, and a dev-only "simulate pickup/delivery" button.
  - `OrdersPage.jsx` - live status updates; `CheckoutPage.jsx` - after placing an order it opens the tracking page (`/orders/:id`).
  - `ProfilePage.jsx` - added a **Log out** button (customer area) so you can switch accounts; the restaurant/admin header already had one. Logout also disconnects the socket.
  - `npm run build` succeeds.

In progress:
- Nothing half-done. Verified: 92 server tests pass, client builds. Manual two-window walkthrough needs the owner (instructions below).

Deviations:
- `restaurant_staff` can call the order routes, but staff accounts have no link to a restaurant yet (that is P2), so a staff login gets `404 RESTAURANT_NOT_FOUND` until staff accounts are designed.
- `order:new` carries a small payload (`orderId`, `orderNo`, `status`, `at`) instead of the full order; the client refetches immediately, which keeps one source of truth.
- The dev simulator attributes the move to `rider` in the timeline (there is no rider app yet). Phase 6 will replace it with real rider actions.
- Rider assignment, rider app and live map tracking were intentionally NOT built (Phase 6).

Bugs / TODO:
- First `npm test` of a run can still fail with mongodb-memory-server "Instance failed to start within 10000ms"; re-run and it passes. Known since Session 2.
- Sound alerts need one click in the browser first (browser autoplay rule). The "Enable sound" button does that.
- The restaurant board polls every 30 s as a fallback if the socket cannot connect.

How to run:
```
# Terminal 1 (API + Socket.IO + sweeps)
cd server
npm install
npm run seed            # prints the 3 restaurant owner phone numbers
npm run dev             # http://localhost:5000  (docs: /api-docs)

# Terminal 2 (web)
cd client
npm install
npm run dev             # http://localhost:5173

# Tests (server folder) - 92 tests
npm test
```
No new env vars required (`VITE_SOCKET_URL` is optional; the client derives the socket URL from `VITE_API_URL`).

NEXT STEP:
- Begin **Phase 6 (Delivery)**: rider profiles and KYC, online/offline, nearest-rider assignment with offer timeout, rider app, live location and delivery OTP verification, then earnings. Do NOT start Phase 7.

## Session 9 - 2026-12-06 - opencode / SubQ Savant 1.4

Done (Phase 6 - delivery partners (riders); no payment gateway, COD only; Phase 7 NOT started):
- **Models** `server/src/modules/delivery/model.js`: `RiderProfile` (user unique, vehicleType/vehicleNo/licenseNo, kycStatus pending/approved/rejected/blocked, rejectReason, kycDocs, isOnline, location 2dsphere, lastSeenAt, cashInHand, bank) and `Delivery` (order unique, rider, status searching/assigned/reached_restaurant/picked_up/delivered/cancelled, offers with response pending/accepted/declined/expired, timestamps, distanceKm, earning).
- **Constants** `config/constants.js`: RIDER_KYC_STATUS, VEHICLE_TYPES, DELIVERY_STATUS, OFFER_RESPONSE, RIDER_KYC_DOCUMENT_TYPES. **No new order statuses** - assignment is tracked with order.rider + deliveries.
- **Settings**: `riderSearchRadiusKm` 5, `riderOfferTimeoutSec` 30, `riderAlertMin` 5, `riderBasePay` 2000 paise, `riderPerKm` 600 paise.
- **Assignment engine** `modules/delivery/assignment.service.js`: starts when the restaurant ACCEPTS; `$geoNear` picks the nearest approved online rider with a fresh location (2 min), not busy, not already offered; pending offer with expiry; emits `rider:offer`; accept sets order.rider + assigned and emits rider info to customer/restaurant (`order:status`); decline/expiry moves to the next rider; `expireOffersAndReassign` is atomic and safe to run twice; admin alert after `riderAlertMin`; `cancelDeliveryForOrder` on cancel/reject.
- **Rider API** `modules/delivery/rider.{routes,controller,service,schema}.js` at `/api/v1/rider` (role rider): register (role upgrade), KYC upload (private Cloudinary docs, rejected riders can resubmit), me, online/offline (approved only), location (rate limited), offers (get/accept/decline), active delivery, delivery history, reached / picked-up (order must be READY) / delivered (4-digit OTP), earnings (today/week/all-time/cash in hand/list).
- **Sockets** `realtime/socket.js`: `rider:location` from riders (throttled 2 s, updates the profile, forwards `order:rider-location` to that order's customer room only); emitters for offers, assignment and admin alerts.
- **Sweeps** `jobs/sweeps.js`: `sweepRiderOffers()` every 15 s.
- **Admin** `GET /admin/riders?status`, `GET /admin/riders/:id` (signed temporary KYC URLs), `PATCH .../approve / reject / block`.
- **Dev route**: `POST /dev/orders/:id/advance` now refuses with `409 DEV_RIDER_ASSIGNED` when a real rider is assigned.
- **Swagger** v0.8.0: Rider + Admin rider paths, Realtime event docs.
- **Seed**: 2 approved riders (Parul University, Waghodia ~22.30, 73.36, offline) reusing the seeded rider users; prints rider phones. Restaurant owners already had fixed phones.
- **Tests** `server/tests/delivery.test.js` (14 new): registration/approval, unapproved rider cannot go online, reject + resubmit, nearest rider, skip offline/unapproved/stale/busy, accept, decline to next rider, expiry + sweep twice, cancel frees rider, picked-up requires READY, OTP delivered + earning/cashInHand, cross-rider isolation, socket auth, rider:offer, customer-only rider location. **Full suite: 106 tests passing (10 suites).**
- **Client**:
  - `api/rider.js`, `api/admin.js` (rider admin calls), `lib/useAlarm.js` (shared alarm hook, also used by the restaurant board).
  - Rider area: `RiderHome` dispatcher, `RiderRegistration` (vehicle details + private KYC document upload), `RiderApprovalStatus` (pending/rejected/blocked + resubmit), `RiderDashboard` (online switch, today earnings + cash in hand, GPS watch every 10 s while online, permission-denied message, keep-screen-on warning, offer pop-up with countdown + repeating sound, active delivery), `OfferPopup`, `ActiveDelivery` (Maps directions, reached, picked up gated by READY, delivered with OTP, collect-cash label), `RiderEarnings`, `RiderHistory`.
  - Customer tracking `OrderDetailPage`: rider name/vehicle/call link, lazy-loaded Leaflet `TrackingMap` (restaurant, customer, moving rider from `order:rider-location`), dev simulator hidden once a rider is assigned.
  - Restaurant Live Orders: rider name/phone and reached/picked-up state on the card.
  - Admin: `AdminRiders` (pending/approved/blocked/rejected tabs) and `RiderReview` (KYC docs with signed links, approve/reject with reason/block), linked from `/admin`; routes `/admin/riders` and `/admin/riders/:riderId`.
  - `npm run build` succeeds (Leaflet is a separate lazy chunk).

In progress:
- Nothing half-done. Verified: 106 server tests pass, client builds. The manual three-window walkthrough needs the owner.

Deviations:
- **The order keeps its status while a rider is assigned** (the owner's rule: no new statuses). `RIDER_ASSIGNED` still exists in the enum but is not used by the assignment engine. The rider can pick up only once the restaurant marks the order READY.
- `rider:location` updates the rider profile and forwards to the customer, but does not write to the order or delivery (the `deliveries` record is the trace).
- Rider KYC documents reuse `POST /uploads/document` (private Cloudinary), same as restaurants.
- The admin rider screens are minimal review pages (Phase 7 will build the full admin panel).
- The rider area uses the existing app header (with logout) plus mobile-first pages; no separate bottom nav.

Bugs / TODO:
- First `npm test` of a run can still fail with mongodb-memory-server "Instance failed to start within 10000ms"; re-run and it passes. Known since Session 2.
- Browser GPS needs HTTPS or localhost; on a phone over the LAN the location permission may not work until the app is served over HTTPS.
- Seeded riders start at Parul University (Waghodia), ~17 km from the Vadodara restaurants, which is outside the 5 km search radius. For a delivery test, pick a customer location near the riders (or move the pin in /location). This is intentional so the owner can see how the radius works.
- Not implemented on purpose (later phases): full admin panel (Phase 7), reviews/favourites/notifications (Phase 8).

How to run:
```
# Terminal 1 (API + Socket.IO + sweeps)
cd server
npm install
npm run seed            # prints rider + owner phones
npm run dev             # http://localhost:5000  (docs: /api-docs)

# Terminal 2 (web)
cd client
npm install
npm run dev             # http://localhost:5173

# Tests (server folder) - 106 tests
npm test
```
No new env vars. The rider seed phones are `9000000004` (Sam) and `9000000005` (Neha); OTP `123456`.

NEXT STEP:
- Begin **Phase 7 (Admin panel)**: dashboard KPIs, order monitoring, users, settings, coupons/banners, zones, payouts and reports on top of the minimal admin screens. Do NOT start Phase 8.

## Session 10 - 2026-12-06 - opencode / SubQ Savant 1.4

Done (fix: the rider never received offers):
- **Diagnosis against the real dev database**: rider Sam's GPS `[73.3644, 22.2920]` was **18.1 km** from the nearest seeded restaurant (Vadodara centre). Rider search uses `riderSearchRadiusKm` (5 km) around the restaurant, so no rider was ever found.
- `server/src/seed/seed.js` - demo restaurants moved next to the seeded riders near **Parul University, Waghodia** (`SEED_CENTER` 22.30, 73.36; restaurant points 73.355/22.302, 73.365/22.305, 73.358/22.295; addresses updated to Waghodia pincodes). Re-ran `npm run seed`; riders are now 0.6 km from Maharaja Thali.
- `client/src/store/locationStore.js` - `DEFAULT_MAP_CENTER` now points at the same area, so the location picker opens where the demo restaurants are.
- `server/src/modules/delivery/rider.service.js` - going online now refreshes `lastSeenAt` when a position is already known, so a rider who just tapped Online is eligible for the next 2 minutes even if the browser has no GPS yet (the GPS watch keeps it fresh after that).

In progress:
- Nothing half-done. Full suite re-run: **106 tests passing**.

Deviations:
- The launch demo area is now Parul University (Waghodia), Vadodara, instead of Vadodara centre. The city is still Vadodara.

Bugs / TODO:
- After re-seeding both riders are offline again - tap the Online switch in /rider.
- A saved customer location in the browser is kept: use "Change" in the location bar and pick the Parul area again.
- One old demo order stays in "searching" from before the move; it may pop up as an offer with an old distance. Ignore or reject it.

How to run:
- No commands needed beyond restarting the dev server if it was running (`npm run dev`). The seed was already applied.

NEXT STEP:
- Begin **Phase 7 (Admin panel)**. Do NOT start Phase 8.

## Session 11 - 2026-12-06 - Codex

Phase 7 Part A (server core) complete. The dashboard aggregates orders in MongoDB. Admins can search orders, cancel with a timeline reason, reassign a rider, review audit entries, update restaurant commission, unsuspend restaurants, block/unblock users and change live settings. Admin writes and audit entries commit together. Socket notifications follow commit. Rider acceptance and pickup/delivery use transactions so an admin intervention cannot leave half an assignment. The timeout sweep also closes deliveries on PLACED orders manually assigned before acceptance.

Files changed (server paths relative to server/):

- src/modules/admin/{routes,controller,schema,service,filters,operations,reporting,transaction}.js
- src/modules/delivery/{model,assignment.service,rider.service}.js and src/modules/orders/{model,service,stateMachine}.js
- src/modules/restaurants/service.js, src/modules/settings/service.js, src/realtime/socket.js, src/jobs/sweeps.js, src/middleware/error.js, src/utils/transaction.js
- src/config/{swagger,adminSwagger}.js, tests/{admin.test,db}.js, docs/EATLY_MASTER_REFERENCE.md (sections 6, 7, 9 and 10), docs/PROGRESS.md

Code/reference differences: the old API table mentioned refunds and a reassign URL. The shipped COD API uses cancel and reassign-rider. authenticate and socket handshakes already checked isActive. Restaurant search, per-request fee/assignment settings and per-restaurant minimum overrides also already existed. Audit entry creation, immediate socket disconnection and admin setting writes are new.

Verification: npm test in server passed 115 tests across 11 suites (106 before Part A). Checked role restrictions on every documented admin operation, IST dashboard totals, quote changes, order search, cancellation socket recipients, block/disconnect, concurrent targeted offers, rollback when the audit insert fails, and legacy moderation audit records. Tests use an isolated single-node MongoDB replica set. The full suite passed on the target Node 20.20.2 and on the workstation default Node 26.14.0. Express served Swagger UI and its JSON document with all 23 admin operations. Production uses the existing Atlas deployment. No new package or environment variable.

### Run and try Part A in PowerShell

1. From the repository root, run `cd server` then `npm.cmd test`. These tests create their own temporary database and include orders and riders for every flow. For just the admin walkthrough tests run `npm.cmd test -- admin.test.js`.
2. For manual testing, use the existing **development** Atlas configuration in server/.env. On a fresh development database run `npm.cmd run seed` once to create demo users. On an already seeded database skip this step. Run `npm.cmd run dev` from server.
3. Open http://localhost:5000/api-docs. Under Auth expand POST /auth/otp/request, click **Try it out**, enter `{"phone":"9000000001"}`, then **Execute**. Use POST /auth/otp/verify with `{"phone":"9000000001","otp":"123456"}` (default development OTP). Copy data.accessToken from the response. Click **Authorize**, paste the token without quotes, click **Authorize** and close the dialog.
4. Under Admin try GET /admin/dashboard. Look for ordersToday and seven entries in daily. Try GET /admin/orders with limit 1. Empty results are expected on a fresh seed. To create a test order, start the client in a second terminal with `cd client` and `npm.cmd run dev` from the repository root, open http://localhost:5173 and log in as customer 9000000002. Pick the Parul University area, add food from an open restaurant, choose an address nearby and place a COD order. Refresh the admin order list and copy data[0].id. Use that ID for GET /admin/orders/{id}.
5. With a disposable order before pickup, try POST /admin/orders/{id}/reassign-rider with `{}`. A null offer means the delivery is searching. To target a rider, open the client in a private browser window, log in as seeded rider 9000000004, go online and allow location. In Swagger, GET /admin/riders?status=approved supplies the rider profile id. Send `{"riderId":"PASTE_ID_HERE"}` in reassign-rider. Have the rider accept. POST /admin/orders/{id}/cancel with `{"reason":"Demo cancellation"}`. Refresh order detail and check cancelledBy, timeline and rider. Repeat cancel to see 409.
6. GET /admin/settings and write down platformFee. PUT /admin/settings with `{"platformFee":650}` (650 paise). GET /admin/audit-logs with action settings.update and inspect details.oldValues/newValues. Restore the original number with another PUT. Try -1 to see 400.
7. Use GET /admin/users with role customer and q 9000000002. Copy the returned _id into PATCH /admin/users/{id}/block. Refresh the signed-in customer's profile. Their existing login now fails. PATCH /admin/users/{id}/unblock and log back in. Check the audit log with that targetId.
8. To try commission changes, get a demo restaurant id from GET /admin/restaurants, note its commissionPct, PATCH /admin/restaurants/{restaurantId}/commission with `{"commissionPct":15}`, then restore its original value. On a suspended demo restaurant try PATCH /admin/restaurants/{restaurantId}/unsuspend and check that its status returns to approved.

Assumptions and limits: Date filters use order creation time in IST, omitted bounds are open, and the seven-day series always includes today. Active restaurant means approved. PUT settings updates supplied keys only. Preferred assignment accepts a user or profile ID and overrides distance/freshness for an available approved online rider. Manual changes use integer paise. See Section 9 and Swagger for bounds. Realtime delivery requires a connected client on the current single Socket.IO server. The verification used isolated database fixtures; the manual Atlas/browser walkthrough is available above.

NEXT STEP: Phase 7 Part B when requested.

## Session 12 - 2026-12-06 - opencode / SubQ Savant 1.4

Phase 7, Part B of 3 (server: coupons, banners, rider cash, payouts, reports). Part C and Phase 8 were not started. The repo matched the log: Phase 7 Part A is committed at baa6e48 and the docs described it correctly.

Done:
- **Coupons** `src/modules/admin/coupons.js` + routes: GET /admin/coupons (with usedCount per coupon), POST, GET /:couponId, PATCH, DELETE. Codes are uppercase and unique (409 COUPON_EXISTS). A coupon that has been used is deactivated on delete, never removed (`{ deactivated: true }`).
- **Banners** `src/modules/banners/model.js`, `src/modules/admin/banners.js` + routes: full CRUD. linkType none/restaurant/coupon with linkTarget checked (restaurant must exist, coupon code must exist). Images use the existing POST /uploads/image. `GET /api/v1/home` now returns active, in-date banners ordered by sortOrder (`discovery.service.js`).
- **Rider cash** `src/modules/payouts/model.js` (RiderDeposit), `src/modules/admin/cash.js` + routes: POST /admin/riders/:id/cash-deposit (atomic `cashInHand >= amount` update, so it never goes below zero; 409 INSUFFICIENT_CASH_IN_HAND) and GET /admin/riders/:id/cash-ledger (cash per delivered delivery + deposits + totals).
- **Payouts** `src/modules/payouts/model.js` (Payout), `src/modules/admin/payouts.js` + routes: POST /admin/payouts/generate { partyType, periodStart, periodEnd } creates one pending payout per restaurant or rider, marks orders (`payoutId` on orders) or deliveries (`payoutId` on deliveries) so nothing is paid twice, and is idempotent for the same period. Restaurant gross = sum(subtotal - discount), commission = commissionPct of gross, net = gross - commission. Rider net = sum(delivery earning). GET /admin/payouts (filters + CSV), GET /admin/payouts/:id (with included orders), PATCH /admin/payouts/:id/mark-paid.
- **Reports** `src/modules/admin/reports.js` + routes: GET /admin/reports/sales (groupBy day|restaurant), /cancellations (by reason and by who), /riders (deliveries, earnings, cash in hand). All accept ?format=csv. `src/utils/csv.js` escapes commas, quotes and newlines.
- **Audit**: every Part B admin write goes through `audited()`. `transaction.js` now also resolves couponId/bannerId/payoutId and accepts a targetId returned by the change (for creates).
- **Swagger** `config/adminSwagger.js` + `swagger.js` v0.10.0: all new admin paths and the updated /home banner description.
- **Seed** `src/seed/demoOrders.js` + `npm run seed:demo-orders`: refuses in production, removes the previous demo run (orderNo prefix EATLY-DEMO-), creates 40 orders over 7 days across the 3 restaurants (35 delivered with riders + deliveries and earnings, 3 cancelled, 2 rejected), recomputes the riders' cash in hand from delivered orders minus deposits and prints the admin phone. Verified twice against the dev database.
- **Tests** `server/tests/adminPartB.test.js` (8 new): coupon rules, duplicate code, usage count and deactivate-if-used; banners only active and in date on /home; deposit never below zero; restaurant payout math, idempotency and no order twice; rider payout math and mark-paid once; CSV escaping; sales/cancellations/riders reports; non-admin rejection. **Full suite: 123 tests passing (12 suites).**

Files changed (server/):
- New: `src/modules/banners/model.js`, `src/modules/payouts/model.js`, `src/modules/admin/{coupons,banners,cash,payouts,reports}.js`, `src/utils/csv.js`, `src/seed/demoOrders.js`, `tests/adminPartB.test.js`.
- Edited: `src/modules/admin/{routes,filters,transaction}.js`, `src/modules/orders/model.js`, `src/modules/delivery/model.js`, `src/modules/restaurants/discovery.service.js`, `src/config/{swagger,adminSwagger}.js`, `package.json` (new script only), `docs/EATLY_MASTER_REFERENCE.md`, `docs/PROGRESS.md`.

In progress: nothing half-done.

Assumptions:
- Coupon discounts are treated as restaurant-funded when computing restaurant payouts (the app does not record who funds a discount).
- Restaurant payout uses the restaurant's current commissionPct at generation time (the order does not snapshot it).
- Payout periods use `deliveredAt`; reports use order `createdAt` (same as the dashboard), except the riders report which uses delivery `deliveredAt`.
- `?format=csv` responses are plain CSV files, not the JSON envelope.
- POST /admin/riders/:id/cash-deposit takes the RiderProfile id (same as the existing admin rider routes).

Known limits:
- No admin UI yet (Part B is the server; the admin client screens come in Part C).
- A payout cannot be undone (no delete/unmark-paid); mistakes need a manual database fix for now.
- Payout generation is transactional; a concurrent second run can abort with a write conflict - just run it again.
- First `npm test` of a run can still hit the mongodb-memory-server startup timeout; re-run.

How to run:
```
cd server
npm install
npm run seed              # only if the dev database is empty
npm run seed:demo-orders  # ~40 historical orders with riders and earnings
npm run dev               # http://localhost:5000 (docs: /api-docs)
npm test                  # 123 tests
```

NEXT STEP: Phase 7 Part C when requested (admin client screens).

## Session 13 - 2026-12-06 - opencode / SubQ Savant 1.4

Phase 7, Part C of 3 (client admin area at /admin). Phase 8 not started. The repo matched the log: Part A (Codex) and Part B were in place; all admin endpoints used by the UI are the real ones from Parts A and B.

Done (client):
- **Admin layout** `src/areas/admin/AdminLayout.jsx`: sidebar on laptops (Dashboard, Orders, Restaurants, Riders, Customers, Coupons, Banners, Payouts & cash, Reports, Settings, Audit log) that becomes a ☰ menu on phones, with logout and a link back to the customer app. `/admin` now redirects to `/admin/dashboard`.
- **Shared admin UI** `src/components/admin/AdminUI.jsx`: PageHeader, Card, Tabs, Pagination, Badge, Field, AsyncSection (loading/error/empty), ConfirmDialog, rupee/paise helpers and date helpers. API helpers in `src/api/admin.js`; settings groups in `src/lib/adminConstants.js`; one `useLogout` hook shared by the app and admin headers.
- **Screens**: Dashboard (KPI cards, orders by status, 7-day CSS bar chart, date range, alert cards for pending restaurants/riders and orders without a rider, live via socket), Orders (filters + search + table, live refresh) and Order detail (timeline, Cancel with reason, Reassign rider - both behind confirm dialogs), Restaurants (search + status tabs; review page now also edits commission and unsuspends), Riders (existing pages), Customers (search, block/unblock with confirm), Coupons (list, create/edit, activate/deactivate, delete with deactivate-if-used), Banners (list, create/edit, image upload with preview, activate/deactivate, delete), Payouts & cash (generate for a date range, filter list, CSV, detail with included orders and mark-paid, rider cash ledger with deposit form), Reports (sales by day/restaurant, cancellations, riders, CSV), Settings (grouped form with units, rupees to paise, diff of what changed), Audit log (filters + table).
- Admin screens are lazy-loaded, so the customer app bundle stays small (main chunk 472 kB; Leaflet separate).

Server (small additions only):
- `src/modules/admin/reporting.js` - the dashboard now returns `ordersWaitingForRider` and `riderAlertMin` (the alert card needs them), and audit logs populate the admin's name/phone for the table. No route changed.
- `tests/helpers/phase4.js` and `tests/discovery.test.js` - the restaurant fixture hours are now always open (00:00-00:00). The old 09:00-23:00 window made order tests fail after 11 pm - a time-of-day flake, not a product bug.

Verification:
- `npm run build` (client) passes.
- `npm test` (server): **123 tests passing (12 suites)**.
- `npm run seed:reset` then `npm run seed:demo-orders` were run on the dev database; a live smoke test confirmed every admin page's endpoint returns data (dashboard 40 orders, GMV, 7-day series with 6 days of sales, orders/restaurants/riders/customers/coupons, rider cash ledger, payouts list + CSV, all three reports + CSV, settings, audit log, home feed). Demo orders now keep their historical `createdAt` so the dashboard and sales report really show the last 7 days.
- **Browser walkthrough done by the AI**: headless Microsoft Edge (DevTools protocol, no new packages) opened every admin page logged in as the admin - all 15 routes rendered real data, no JavaScript exceptions, and the 390 px phone layout showed the ☰ menu opening the sidebar. Test script removed afterwards.

In progress: nothing half-done.

Assumptions:
- Rupee inputs are converted to integer paise on the client only as formatting (`Math.round(rupees * 100)`); all prices and totals still come from the server.
- Banner images use the existing `POST /uploads/image`; the form stores the returned URL.
- The cash ledger and payout detail pages read from the existing Part B endpoints - no server changes needed.

Known limits:
- There is no admin UI for zones (not implemented on the server either).
- Payouts cannot be undone after "mark as paid".
- The admin socket dot refreshes lists but an overdue "no rider" alert only re-checks on the next dashboard load or socket event.

How to run:
```
# Terminal 1
cd server
npm run seed:reset
npm run seed:demo-orders
npm run dev

# Terminal 2
cd client
npm run dev
```
Then open http://localhost:5173, log in with `9000000001` and OTP `123456`, and open /admin. `npm run build` and `npm test` for checks.

NEXT STEP:
- Begin **Phase 8 (Engagement)**: reviews and ratings, favourites, reorder, web push notifications and invoices. Do NOT start Phase 9.

## Session 14 - 2026-12-07 - opencode / SubQ Savant 1.4

Phase 8 (engagement) done on server and client: reviews and ratings, favourites, reorder, in-app notifications and invoices. Cash on delivery only; no payment code touched. Phase 9 was not started.

Done (server):
- **Reviews** `server/src/modules/reviews/` - `model.js` (order unique, customer, restaurant, rider snapshot, restaurantRating, riderRating, comment, restaurantReply + at, isHidden/hiddenAt/hiddenBy), `rating.js` (atomic `$inc` + pipeline that derives ratingAvg = round(sum/count, 1), race-safe), `service.js`, `controller.js`, `schema.js`, `routes.js`, `portal.routes.js`.
  - `POST /api/v1/orders/:orderId/review` (customer, own DELIVERED order, once, within `reviewWindowDays`, rider rating only when a rider delivered, comment trimmed/stripped of HTML).
  - `GET /api/v1/restaurants/:restaurantId/reviews` (public, paginated, newest first, hidden excluded, masked "First L." names, reply included).
  - `GET /restaurant-portal/reviews` and `POST /restaurant-portal/reviews/:id/reply` (own restaurant, reply max 300 and editable).
  - `GET /admin/reviews` (filters restaurant, rating, hidden) and `PATCH /admin/reviews/:id/hide|unhide` (audited; averages adjusted).
- **Ratings** - `Restaurant` gained `ratingSum`; `RiderProfile` gained `ratingSum/ratingAvg/ratingCount`. `/rider/me` and the admin rider review expose the rider average and count. Seeded restaurants now keep `ratingSum` consistent with their demo average.
- **Favourites** `server/src/modules/favorites/` - `GET /favorites?lat&lng` (approved only, nearby-list shape with distance/ETA), `POST`/`DELETE /favorites/:restaurantId` ($addToSet/$pull, idempotent). `optionalAuthenticate` middleware makes `GET /restaurants` and `GET /restaurants/:id` return `isFavorite` for logged-in callers while staying public.
- **Reorder** `server/src/modules/orders/reorder.service.js` - `POST /orders/:id/reorder`: rebuilds the cart from the order using current menu data, skips deleted/unavailable items, drops gone variants/add-ons, reports `skippedItems`, `changedPrices`, `restaurantClosed`, and enforces the one-restaurant cart rule unless `replace=true`.
- **Notifications** `server/src/modules/notifications/` - model with a 30-day TTL index on createdAt, `createNotification` (saves + emits `notification:new` to `user:{id}` + no-op `sendPush` placeholder), routes for list/unread count/mark read/read all. Hooks were added to order placement, accept/reject/prepare/ready, rider assignment, pickup, delivery, customer/admin cancellation, reassignment, rider alerts and new restaurant/rider approvals.
- **Invoice** `server/src/modules/orders/invoice.service.js` + `invoice.routes.js` - `GET /orders/:id/invoice` for the owning customer, that restaurant owner or an admin, only when DELIVERED. Returns invoice number, dates, restaurant name/address/verified FSSAI number, customer name and delivery address, items, full pricing and "Cash on delivery". No bank details or private document URLs.
- **Settings** - `reviewWindowDays` default 7, editable via `PUT /admin/settings` (1-90).
- **Seed** - `npm run seed:demo-orders` now also creates mixed-rating reviews (some with replies) through the same rating helper, favourites for the demo customer and demo notifications; re-runs reverse the old rating contributions first.
- **Swagger** - v0.11.0 with Reviews, Favourites, Notifications and Invoices tags and every new path (admin paths in `adminSwagger.js`).
- **Tests** - new `server/tests/engagement.test.js` (16 tests). Full suite: **139 tests passing (13 suites)**.

Done (client):
- `api/engagement.js`; portal review calls in `api/restaurant.js`; admin review calls in `api/admin.js`.
- Shared components: `Stars.jsx` (display + picker), `FavoriteButton.jsx` (optimistic with rollback, sends guests to login and back), `NotificationBell.jsx` (unread badge, live `notification:new`, refresh on reconnect), `ReviewSheet.jsx` (star pickers, 500-char counter, thanks state), `ReorderButton.jsx` (warning dialog, replace-cart dialog), `RestaurantReviewsSection.jsx` (infinite load-more).
- Customer: rating prompt/invoice link/reorder on the order detail page, reorder on the orders list, rating summary + reviews on the restaurant page, hearts on cards and the restaurant page, `FavoritesPage` (linked from Profile), `InvoicePage` with print CSS and a Print / Save as PDF button.
- Restaurant: `RestaurantReviews` page (average, list, editable public replies) linked from the dashboard.
- Rider: average rating shown on the dashboard.
- Admin: `AdminReviews` moderation page (restaurant/rating/hidden filters, confirm dialogs) added to the sidebar and routes.
- Notifications: one page for every role at `/notifications`, `/restaurant/notifications`, `/rider/notifications` and `/admin/notifications`, with the bell in the customer shell, the shared header and the admin layout.
- `npm run build` succeeds.

In progress: nothing half-done.

Assumptions:
- A review stays visible unless an admin hides it. Hiding removes its rating from the average; unhiding adds it back.
- `reviewWindowDays` counts 24-hour days from `deliveredAt`.
- `invoiceNo` is `INV-` plus the order number. Only a **verified** FSSAI document number is printed.
- Reorder is allowed for DELIVERED, CANCELLED and REJECTED orders (the statuses the client shows it for).
- Notifications expire through the TTL index on `createdAt` (30 days); the index runs in the background of MongoDB.
- Push (FCM) is intentionally a no-op placeholder; the bell works over Socket.IO.

Known limits:
- A notification's `data` currently carries only an order id and a restaurant id.
- No review photos (the schema has no photo field).
- The browser walkthrough of the new screens still needs the owner (the AI verified the build and the API tests).

How to run:
```
cd server
npm run seed:reset
npm run seed:demo-orders
npm run dev
npm test            # 139 tests

cd client
npm run dev         # http://localhost:5173
npm run build
```

NEXT STEP:
- Manual walkthrough of Phase 8 (rate a delivered order, hearts, reorder, bell, invoice, replies, admin hide/unhide), then Phase 9 when the owner asks. Do not start Phase 9 in this session.

## Session 15 - 2026-12-07 - opencode / SubQ Savant 1.4

Phase 9, Part A: production hardening in code. **Nothing was deployed and no paid service or account was created.** Deployment stays with the owner.

Done:
- **Production config guard** `server/src/config/productionEnv.js`: with `NODE_ENV=production`, Zod validates `MONGODB_URI`, 32+ character and different JWT secrets, a non-localhost `CLIENT_URL`, MSG91 keys, Cloudinary keys and that `DEV_FIXED_OTP` is unset. `server.js` refuses to start with one clear list of every problem. `server/src/config/env.js` gained `TRUST_PROXY`, `ENABLE_API_DOCS`, OTP hourly limits, `MSG91_SENDER_ID`, `SENTRY_DSN` and geocoding values.
- **Real SMS OTP** `server/src/modules/auth/sms.service.js`: MSG91 OTP API through `fetch` with a 10 s timeout, optional sender id, clear 502/504 errors. Development still logs the fixed OTP. OTPs are random 6 digits in production, hashed, 5 min, 5 attempts (already) and now also limited per phone (5/hour) and per IP (20/hour) with TTL-backed counters (`OtpRequest` model, no Redis).
- **Dev and seed safety** `server/src/utils/devGuard.js`: one shared guard for the dev order route, `seed`, `seed:reset` and `seed:demo-orders` (all refuse production). New `npm run create-admin -- +91XXXXXXXXXX` (`server/src/seed/createAdmin.js`) creates or promotes an admin in any environment. Demo admin numbers remain only in the dev seed.
- **Security fixes** `server/src/app.js` now sets `trust proxy` from env, caps JSON bodies at 200 KB, disables `x-powered-by`, adds request ids, and hides Swagger in production unless `ENABLE_API_DOCS=true`. Order creation has a 30/15 min rate limit and the geocoding proxy 60/15 min. Error responses hide 5xx details in production and never include stacks. New structured logger masks phone numbers and redacts secrets. Findings are written in `docs/SECURITY_REVIEW.md`.
- **Reliability** `server/src/server.js`: graceful shutdown on SIGTERM/SIGINT (cron, Socket.IO, HTTP server, Mongo), `unhandledRejection` / `uncaughtException` logging, Sentry capture, and an index check at startup. `server/src/config/indexes.js` + `npm run sync-indexes`: production sets `autoIndex=false` and refuses to start when an index is missing. `server/src/jobs/sweeps.js` now skips an overlapping accept/rider sweep in the same process. `GET /api/v1/health` reports `databaseOk`, the app version and the request id (503 when the DB is down).
- **Optional Sentry** `server/src/monitoring/sentry.js` and `client/src/lib/sentry.js`: activates only with `SENTRY_DSN` / `VITE_SENTRY_DSN`; both scrub request bodies, cookies, auth headers, user identity and phone numbers. This added the only new packages: `@sentry/node` and `@sentry/react`.
- **Geocoding layer** `client/src/lib/geocoding.js` (provider chosen by `VITE_GEOCODING_PROVIDER`: `nominatim`, `server` or `google`; existing 350 ms debounce kept) and a cached, rate-limited server proxy `server/src/modules/geocoding/*` with a real User-Agent from env. No paid key was added.
- **Legal and account pages** `client/src/areas/legal/LegalPage.jsx` (Privacy, Terms, Cancellation/Refunds, Contact, How Eatly works - all marked DRAFT for a lawyer) plus footer and profile links. First login now requires accepting Terms and Privacy (version stored on the user). `POST /users/me/accept-terms` and `POST /users/me/delete-request` were added, and admin Customers shows the deletion request list (`GET /admin/account-deletions`).
- **Client resilience** `NetworkBanner` (server unreachable), `AppErrorBoundary` (friendly crash screen), rider area lazy-loaded, PWA checked with `npm run build` + `npm run preview` (manifest `Eatly`, 3 icons, standalone, service worker and SPA fallback all 200).
- **Docs** `docs/DEPLOYMENT.md` (beginner steps, env table, admin bootstrap, index sync, single-instance rule, backups/restore, retention, go-live checklist, troubleshooting) and `docs/SECURITY_REVIEW.md` (route inventory, fixes, accepted risks). Master Reference Sections 4, 6 and 10 updated; Swagger covers the new routes.
- **Tests** `server/tests/hardening.test.js` (22 new): production config guard, dev/seed guards, dev route in production, mocked MSG91 success/failure/timeout, OTP limits per phone and IP, the live 429, create-admin, terms acceptance + deletion request, and production error hiding.

In progress: nothing half-done.

Assumptions:
- Production requires MSG91 and Cloudinary keys as well as the database and JWT secrets, because real OTP and KYC uploads are core flows.
- `BANK_ENCRYPTION_KEY` stays recommended rather than required (it falls back to `JWT_SECRET`).
- Account deletion is a recorded request handled by an admin, never a one-click delete (legal retention).
- Terms version is `2026-12-07` on both server and client.
- `ENABLE_API_DOCS` defaults to on in development/test and off in production.

Known limits:
- No deployment, domain, DLT registration or paid geocoding key was set up (owner does this).
- Sentry is only verified by the build/imports, not with a real DSN.
- No penetration test; `npm audit` still reports transitive vulnerabilities.
- Rate limits, Socket.IO rooms and cron are in memory - the API must run as exactly one instance.

How to run:
```
# Development
cd server && npm run seed && npm run dev
cd client && npm run dev

# Tests and checks
cd server && npm test
cd client && npm run build

# New production-only commands (documented in docs/DEPLOYMENT.md)
cd server
npm run create-admin -- +919000000001
npm run sync-indexes
```

NEXT STEP:
- Owner deploys following `docs/DEPLOYMENT.md` (Atlas, one API instance, client, MSG91/Cloudinary, sync indexes, create admin), then we fix anything the real deployment reveals. Phase 9 Part B (if any) when the owner asks.

## Session 16 - 2026-12-07 - opencode / SubQ Savant 1.4

Email OTP login (Nodemailer) added as an alternative to SMS/phone OTP. Phone login keeps working. No deployment was done.

Done:
- **Users** `server/src/modules/users/model.js`: phone and email are each optional but at least one is required, with separate sparse unique indexes; email is lowercase and trimmed. `updateMeSchema` now accepts an optional phone, and the profile service rejects a phone/email already used by another account (409 `PHONE_IN_USE` / `EMAIL_IN_USE`). `server/src/seed/seed.js` gives every demo user a `@demo.eatly.test` email.
- **Config** `server/src/config/env.js` + `productionEnv.js`: `OTP_CHANNEL` (`fixed | sms | email`), SMTP settings, email/phone/IP hourly limits and the resend cooldown. In production `OTP_CHANNEL=fixed` is refused, `sms` requires the MSG91 keys and `email` requires `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`. The same channel check runs at startup in every environment.
- **Mail** `server/src/services/mail.service.js`: Nodemailer transport with connection timeouts, a swap-in `setMailTransport`, a plain-text + HTML OTP template ("expires in 5 minutes", spam hint) and a safe 502 `EMAIL_SEND_FAILED` error that never logs the OTP or the full address.
- **Auth** `server/src/modules/auth/{schema,service,controller}.js`: `/otp/request` and `/otp/verify` accept exactly one of `{ phone }` or `{ email }`. OTPs are stored hashed by identifier (`phone:...` / `email:...`), 5 minutes, max 5 attempts; fixed OTP only when `OTP_CHANNEL=fixed`; rate limits per identifier and per IP plus a 60-second resend cooldown; the request response never says whether an account exists. New users are created on first successful verification.
- **Public config** `GET /api/v1/config`: reports `otpChannel`, `emailLoginEnabled` and `demoMode`.
- **Client** `client/src/pages/LoginPage.jsx` shows an email field when the API says the channel is email (phone otherwise), keeps the 6-digit step, adds a resend button with a 60-second countdown, the spam-folder hint and the dev OTP note. `client/src/areas/customer/ProfilePage.jsx` shows email/phone and lets the user add a phone later. `client/src/api/auth.js` gained `fetchPublicConfig`.
- **Docs** `server/.env.example`, `docs/DEPLOYMENT.md` (new "Email OTP setup" section with Gmail app passwords, free SMTP providers and blocked-port advice), Master Reference Sections 6, 10 and 13, and this log.
- **Tests** new `server/tests/emailAuth.test.js` (10): hashed/expiring OTP, max attempts, per-email and per-IP limits, resend cooldown, no account-existence leak, normalised/duplicate email, SMTP failure, exactly one identifier, phone login still works, public config. `server/tests/hardening.test.js` now covers the `OTP_CHANNEL` guard (fixed refused, email requires SMTP).

In progress: nothing half-done.

Deviations:
- **DEMO_MODE and one-click demo logins do not exist in this repository** (searched the whole repo, including docs). There was nothing to keep working; `/config` returns `demoMode: false` so a future demo mode can be added without changing the client.
- A phone login still works with `OTP_CHANNEL=fixed` or `sms`; with `OTP_CHANNEL=email` the phone path uses SMS (and needs MSG91 in production). Email codes require `OTP_CHANNEL=email`.
- `OtpRequest` now stores `identifier`/`channel` instead of `phone`. Old OTP rows simply expire through their TTL index; no migration is needed.

Assumptions:
- "Email OTP" means the server's `OTP_CHANNEL=email`; the login page swaps the field automatically from `GET /config`.
- In development the generated email OTP is still returned as `devOtp` for convenience (never in production).
- The OTP rate limits are 5/hour per email or phone and 20/hour per IP by default, configurable with env vars.
- `MAIL_FROM` is the sender identity; Gmail users must use their Gmail address (or an alias they own).
- `npm run sync-indexes` now removes legacy empty `email: ''` / `phone: ''` values before building the sparse unique indexes.

Known limits:
- Some free hosts block SMTP ports; the deployment doc explains how to switch to a provider HTTP API inside `mail.service.js`.
- Gmail is only for testing (daily limits).
- No demo-mode buttons exist in the code today.

How to run:
```
cd server
npm install
npm test

cd client
npm run build
```
To try email login locally, set `OTP_CHANNEL=email` plus `SMTP_*` and `MAIL_FROM` in `server/.env`, then `npm run dev` in both folders.

NEXT STEP:
- Verify email OTP on a real SMTP account (Gmail app password), then continue Phase 9 deployment with docs/DEPLOYMENT.md.

## Session 17 - 2026-12-08 - opencode / Tinsel Alpha Free

Bug fix only: `server/tests/auth.test.js` had 4 failures (expected dev OTP `123456`, got random OTPs; OTP verify then returned 400, and the refresh/logout tests failed because no tokens were issued). No product code changed and `server/.env` was not changed.

Done:
- Root cause: the owner's `server/.env` sets `OTP_CHANNEL=email` (Session 16 email-login setup). `server/tests/setupEnv.js` forced `DEV_FIXED_OTP`, JWT secrets, TTL and attempts but never `OTP_CHANNEL`, so when `src/config/env.js` ran `dotenv.config()` during Jest imports it filled in `OTP_CHANNEL=email`. Phone OTP then used the sms path with a random generated OTP instead of the fixed dev OTP.
- `server/tests/setupEnv.js` - now sets `process.env.OTP_CHANNEL = 'fixed'` before any app code runs (Jest `setupFiles`), so dotenv cannot overwrite it. Tests are now independent of the developer's local `.env`. Suites testing other channels still switch `OTP_CHANNEL` themselves (`emailAuth.test.js` restores the original value after each test).
- `server/tests/emailAuth.test.js` - fixed a rare flake found while re-running: the SMTP-failure test asserted the whole response body contained no `550`, but `meta.requestId` is a random UUID that occasionally contains `550`. The assertion now checks only the error code/message, which is what must not leak SMTP details.
- Verified: `npm test -- auth.test.js emailAuth.test.js hardening.test.js` passes (40 tests), then the full suite passes: **173 tests, 15 suites**.

Bugs / TODO:
- The working tree still contains the large uncommitted Session 16 email-login change set; this session only touched the two test files above plus this log entry. Review and commit them together deliberately.

How to run:
```
cd server
npm test
```
No new env vars, no migrations. Keep `OTP_CHANNEL=email` in `server/.env` for email login in development - tests no longer depend on it.

NEXT STEP:
- Verify email OTP on a real SMTP account (Gmail app password), then continue Phase 9 deployment with docs/DEPLOYMENT.md.

## Session 18 - 2026-12-08 - opencode / Tinsel Alpha Free

Re-audit of the email-OTP task against the real code (Session 16 work, committed as `ca5cc7e`), plus the missing demo mode the task requires. No deployment, no new dependency (`nodemailer` was already added in Session 16).

Done:
- **Verified already correct and kept**: users with optional sparse-unique phone/email (lowercase/trim, at least one required), seeded `@demo.eatly.test` emails, `OTP_CHANNEL=fixed|sms|email` with startup validation, `mail.service.js` behind `sendOtpEmail(to, otp)` (timeouts, masked logging, HTML+text template with 5-minute/spam wording), identifier-keyed hashed OTPs (5 min, 5 attempts, per-identifier + per-IP limits, 60 s cooldown, no account-existence leak), email-aware login screen with resend countdown and spam hint, profile email + optional phone, DEPLOYMENT email section. Existing phone login tests still pass.
- **DEMO_MODE implemented** (previously `/config` hardcoded `demoMode: false` and no one-click logins existed):
  - `server/src/config/env.js` - `DEMO_MODE` + `isDemoMode()` helper (read at call time for tests).
  - `server/src/modules/auth/{schema,service,controller,routes}.js` - `POST /auth/demo-login { role }` (Zod enum customer/restaurant_owner/rider/admin, auth rate limiter) issues tokens only for the seeded demo accounts (`customer@`, `owner@`, `rider@`, `admin@demo.eatly.test`); 404 `DEMO_NOT_ENABLED` when off, 404 `DEMO_USER_NOT_FOUND` when unseeded, 403 when blocked. Fixed channel now sends nothing and returns the fixed code in production only when demo mode is on.
  - `server/src/config/productionEnv.js` - `OTP_CHANNEL=fixed` / `DEV_FIXED_OTP` are refused in production **without** demo mode, allowed with `DEMO_MODE=true`; email channel still requires all SMTP keys in demo mode.
  - `server/src/modules/config/routes.js` - `/config` now reports the real `demoMode`.
  - Client: `client/src/api/auth.js` `demoLogin(role)`; `client/src/pages/LoginPage.jsx` shows one-click Demo customer/restaurant/rider/admin buttons when the public config says demo mode (still respecting the Terms step). Admin display fallbacks now use `name || email || phone` (`AdminLayout`, `AdminCustomers`, `AdminAuditLogs`).
  - Swagger: `/auth/demo-login` added; OTP request/verify now document phone-or-email. `server/.env.example`, `docs/DEPLOYMENT.md` (env table + new section 9c + checklist), Master Reference env list (Section 4), API table (10) and OTP rule (13) updated; Section 6 schema already correct from Session 16.
  - `server/tests/setupEnv.js` - forces `DEMO_MODE=false` so a developer `.env` cannot leak into tests.
- **Tests** new `server/tests/demoMode.test.js` (7): demo login refused when off / config flag, all four seeded roles log in with tokens, unseeded demo user 404, role validation, phone OTP unaffected with demo on, production guard allows fixed only in demo mode and still requires SMTP keys for email. **Full suite: 180 tests passing (16 suites); client `npm run build` succeeds.**

Assumptions:
- DEMO_MODE defaults to off and is only for a throwaway public portfolio demo database; the seeded demo accounts (including demo admin) are public credentials there by design.
- Real SMTP delivery was verified with a mocked transport only (no real mailbox/SMTP credentials available in this session); the owner still needs one live Gmail/provider send.

How to run:
```
cd server
npm test                      # 180 tests

# Email login locally: OTP_CHANNEL=email + SMTP_* + MAIL_FROM in server/.env, then
npm run dev
# Public demo locally: DEMO_MODE=true + OTP_CHANNEL=fixed, npm run seed once, npm run dev

cd client
npm run dev                   # http://localhost:5173/login
```
New env var: `DEMO_MODE` (default false). No migrations (demo accounts are ordinary seeded users).

NEXT STEP:
- Verify email OTP on a real SMTP account (Gmail app password), then continue Phase 9 deployment with docs/DEPLOYMENT.md. Keep `DEMO_MODE=false` for any real deployment.

## Session 19 - 2026-12-08 - opencode / Tinsel Alpha Free

Dual login modes, partner entry points, and demo-account documentation. No new dependency, no deployment. **Local `.env` action needed:** a leftover `OTP_CHANNEL=...` in `server/.env` now fails startup with a clear message — replace it with `PHONE_OTP_MODE=...` and/or `EMAIL_OTP_MODE=smtp`.

Done:
- **Dual login** — `OTP_CHANNEL` replaced by `PHONE_OTP_MODE=fixed|sms|off` and `EMAIL_OTP_MODE=smtp|off` (`server/src/config/env.js` helpers + `productionEnv.js` rewrite; startup errors clearly if `OTP_CHANNEL` is still set). Auth service maps each identifier to its mode (disabled → 400 `*_LOGIN_NOT_ENABLED`), fixed phone OTP value is `DEV_FIXED_OTP` in dev and `DEMO_OTP` in demo mode, sends nothing for fixed, MSG91 for sms, Nodemailer for smtp. Production guard allows fixed only when `DEMO_MODE=true` **and** the `MONGODB_URI` database name equals `DEMO_DB_NAME`. All previous hashing/limits/cooldown/no-existence-leak rules kept.
- **Public config** `GET /config` returns `phoneOtpMode`, `emailOtpMode`, `phoneLoginEnabled`, `emailLoginEnabled`, `demoMode`, `demoOtp` (public demo code, dev/demo only, else null) — never secrets. Login screen shows Phone/Email tabs for enabled modes, hides disabled tabs, shows “Demo: use OTP …” hint for fixed mode in dev/demo.
- **Verified identifiers on profile** — new `POST /users/me/identifiers/otp/request|verify` (auth service OTP machinery, same limits/hashing; uniqueness → 409). Phone/email removed from the plain `PATCH /users/me` (name/avatar/FCM only). Profile page has “Add phone number” / “Add email” OTP cards; a phone user who adds an email can then log in with either (tested end to end).
- **Become a partner entry points** — shared `PartnerLinks` (“Register your restaurant” / “Become a delivery partner”, with the admin-approves note) on the customer landing page (including the no-location state) and profile page; exact-label links also in the customer header sub-row. Routes `/restaurant/register` and `/rider/register` added; logged-out visitors go to login and return to the wizard (`from` preserved, role redirect via `areaPathForRole`). Fixed rider registration reachability: `GET /rider/me` is now any-logged-in (404 = wizard) and the client rider area admits customers, like restaurants already did. Pending screens explain admin approval. `/profile` is open to every role (ordering APIs stay customer-only server-side); unauthorized screens and profile offer “Switch to customer view”. No public admin signup (create-admin/demo only, unchanged).
- **Demo accounts documentation** — new `/demo` page (table of admin, 3 owners with restaurant names, 2 customers, 2 riders with phone/email/OTP + one-click buttons in demo mode; hidden with a “not available” message in a production build without DEMO_MODE), README demo-accounts table, and the seed now prints the same table. Shared data in `client/src/lib/demoAccounts.js`.
- **Docs/tests** — `server/.env.example`, `docs/DEPLOYMENT.md`, Master Reference (env list, Section 10 API: config/identifier rows, Section 13 OTP rule), README, Swagger updated. New `server/tests/dualLogin.test.js` (10): phone+email login in matching modes, disabled modes rejected, config safe values, leftover-`OTP_CHANNEL` error, add-email/add-phone OTP flows (wrong OTP, then either login works), customer→restaurant pending + role upgrade, customer→rider registration (404 then pending), role returned for redirect. Existing suites updated to the mode vars. **Full suite: 190 tests passing (17 suites); client builds.**

How to run:
```
cd server
# in server/.env replace OTP_CHANNEL with e.g.:
#   PHONE_OTP_MODE=fixed
#   EMAIL_OTP_MODE=smtp   (plus SMTP_* / MAIL_FROM)  -- or EMAIL_OTP_MODE=off
npm run seed
npm test                  # 190 tests
npm run dev

cd client
npm run dev             # http://localhost:5173  (landing -> Register your restaurant; /demo lists demo accounts)
```
New env vars: `PHONE_OTP_MODE`, `EMAIL_OTP_MODE`, `DEMO_OTP`, `DEMO_DB_NAME`. Removed: `OTP_CHANNEL`. No migrations (sparse indexes already exist).

NEXT STEP:
- Owner: update local `server/.env` (remove `OTP_CHANNEL`), verify a real SMTP send, then Phase 9 deployment with `DEMO_MODE=false` (or demo-only settings from DEPLOYMENT 9c).

Ops note (same day, after Session 19): the long-running dev server's Atlas connection went stale — an OTP request took >15 s (OTP record written 23 s after its rate-limit record) while a fresh connection pinged in ~150 ms. Restarted the server (old nodemon tree stopped, fresh `node src/server.js` detached, logs in `%TEMP%\eatly-server.log`); phone OTP then answered in ~1 s and the email OTP (real Gmail SMTP) in ~5 s. If requests suddenly hang again, restart the dev server first. Local `.env` was also migrated (`OTP_CHANNEL=email` → `PHONE_OTP_MODE=fixed` + `EMAIL_OTP_MODE=smtp`).

## Session 20 - 2026-12-08 - opencode / Tinsel Alpha Free

Complete UI/UX redesign (Steps 0–5). One new dependency only: `lucide-react` (icons). No API/model changes except the account-capability guard/`areas` needed for switching. Client builds after every step; full server suite green at the end.

Done:
- **STEP 0 Design system**: Tailwind tokens (warm red-orange `brand` scale + `eatly` alias recoloured, ink greys, Inter, 16px cards, soft shadows) in `tailwind.config.js` + `index.css`; reusable `client/src/components/ui/` (Button, Input/Select, Card, Badge, Modal, Drawer, Tabs, Skeleton, EmptyState, Toast provider, Avatar, RatingBadge, VegIcon, PageHeader, Spinner, FoodImage with gradient placeholder + lazy loading). Toast provider wired in `App.jsx`.
- **STEP 1 Customer site**: new `CustomerShell` (sticky navbar with location selector, desktop search, cart badge, bell, profile dropdown; mobile search row + bottom tab bar with lucide icons; full footer with Company/Legal/For restaurants `/partner`/Deliver with us `/ride` columns — the ONLY partner links on the customer site, plus profile dropdown “Work with Eatly”). Home rebuilt: hero (location+search), banner carousel (auto-advance, dots, restaurant/coupon links), round cuisine tiles, “Order it again” row for logged-in users, Top/Fastest card rows, All-restaurants responsive grid (1/2/3/4 cols) with sticky filter bar (veg, rating 4.0+, fast, sort). Restaurant cards restyled (FoodImage placeholder, RatingBadge, meta icons, offer strip only if API sends one — it currently does not). Restaurant page: cover, share button, rating/address/open status, desktop sticky category sidebar + mobile sticky chips, menu cards with VegIcon/FoodImage and ADD→quantity stepper for simple items, sticky View-cart bar. Cart/checkout: desktop two-column (items/address left, bill card right, sticky), mobile sticky action bars, Cart→Address→Confirm stepper. Login: demo buttons collapsed under “Try a demo account” (demo mode only); slim dismissible demo strip in demo mode only. PartnerLinks removed from home/profile.
- **STEP 2 Partner**: `/partner` marketing landing (own header/footer, benefits, 4 steps, documents checklist, FAQ accordion) and `/partner/register` (wizard via the restaurant dispatcher, login-return preserved). `PartnerShell` for `/restaurant/*`: sidebar (Dashboard, Live orders, Menu/Timings anchors, Reviews, Notifications), top bar with restaurant name, status badge, Open/Closed switch (approved only), bell, profile menu; mobile chip nav. Approval screen gained a Submitted→Under review→Approved tracker (rejection reason + resubmit already existed). No restaurant-earnings API/UI exists, so no Earnings nav item was invented.
- **STEP 3 Rider + switching**: `/ride` marketing landing (hero, benefits, requirements, how-it-works, earnings explainer, FAQ) and `/ride/register`; `RiderShell` for `/rider/*` (top bar, mobile bottom tabs Home/Deliveries/Earnings/Profile). Account capabilities: server `requireCustomerArea` guard (customer role, or rider profile, or owned restaurant; admin excluded) now protects cart/orders/coupons/favourites/reviews, and `/users/me` returns `areas` derived from role+profiles (admin separate). Client guards widened to match; shared `ProfileMenu` “Switch to” menu (accessible areas only + Work with Eatly for missing areas) used in every shell. Existing cart 403 test semantics preserved (owner without a restaurant still 403); new tests prove rider/owner-with-profile can use the customer area and report `areas`.
- **STEP 4 Admin**: existing admin design system kept and recoloured by the new tokens (sidebar/topbar/KPIs/tables already in place from Phase 7C); no feature changes.
- **STEP 5 Polish/verification**: friendly 404 (EmptyState), “server waking up” network banner copy, README screenshot placeholders, unused PartnerLinks removed. Verified with headless Edge via CDP at 390px and 1280px (home with/without location, partner, ride, login, restaurant page + overflow/console checks on demo/cart/orders/register/admin/404 routes): no page-level horizontal overflow and no console errors (offenders reported only inside intentional horizontal scroll rows). Screenshots kept in TEMP, not committed. **Full suite: 193 tests passing (17 suites); client builds.** The dev API was restarted detached on the new code (PID in `%TEMP%\eatly-server.log` flow); preview/Edge processes were stopped after checks.

How to run:
```
cd server && npm run dev        # API http://localhost:5000 (restart any old instance first)
cd client && npm run dev        # http://localhost:5173  (/, /partner, /ride, /demo)
cd server && npm test           # 193 tests
cd client && npm run build
```
New dependency: `lucide-react` only. No migrations.

NEXT STEP:
- Owner browser walkthrough at phone + desktop widths (home, restaurant flow to COD order, /partner/register pending → admin approve, /ride/register, rider dashboard, account switching). Then Phase 9 deployment (DEMO_MODE off unless demo DB).

## Session 21 - 2026-12-09 - opencode / SubQ Savant 1.4

Customer-first auth redesign (server + client). No deployment. The working tree contained the redesign already implemented but unlogged; this session verified it, fixed one client crash found by the browser check, and recorded it.

Done:
- **Server model** - `users/model.js` stores only `role: customer | admin` plus `isSuperAdmin`; restaurant and rider are capabilities derived from `restaurants.owner` and `riderprofiles.user`. `npm run migrate-roles` (`seed/migrateRoles.js`) converts legacy `restaurant_owner`/`restaurant_staff`/`rider` roles to `customer` without touching their restaurant/rider documents.
- **Auth** - login/signup take only `{ phone }` or `{ email }` + OTP. Access tokens carry only `sub` + `authMethod` (`utils/token.js`); the refresh token keeps the auth method across rotation. `authenticate` loads the user fresh on every request (blocked users rejected immediately). Zod objects are intentionally non-strict so client-sent `role`, `isAdmin` or capability fields are ignored.
- **Capability guards** - `middleware/auth.js` now has `requireAuth`, `requireRestaurantOwner` (restaurant resolved from the DB), `requireRider` and `requireAdmin`/`requireSuperAdmin` (admin needs `email_otp`/`sms_otp`, or `fixed_otp` only when `NODE_ENV=development` and demo mode is off). Every route was updated.
- **Admin bootstrap and team** - the verified `SUPER_ADMIN_EMAIL` (or optional `SUPER_ADMIN_PHONE`) becomes admin/super admin on OTP success; `AdminInvite` (7-day TTL, single use) is consumed by a real email login; `GET/POST /admin/admins`, `DELETE /admin/admins/:userId`, `DELETE /admin/admin-invites/:id` are audited and super-admin only. `npm run create-admin -- you@example.com` bootstraps an admin.
- **Demo and sockets** - demo login accepts only `customer | restaurant-owner | rider` personas and can never create an admin session. Sockets join `user:{id}` always, the restaurant room only when owned, the admin room only for an admin with an acceptable auth method.
- **Docs** - Master Reference Sections 6, 10, 13 and the decisions log, `server/.env.example`, `docs/DEPLOYMENT.md` and `README.md` describe the new model and `SUPER_ADMIN_EMAIL`/`SUPER_ADMIN_PHONE`.
- **Client** - no role choice or admin option on login/signup/demo. `lib/areas.js` derives capabilities/areas from `/users/me`; a `Where to?` chooser (`/where`), the top-bar `AreaPill`, and the `ProfileMenu` "Switch to" list replace login-time roles. Guards validate the URL area against capabilities (non-admin on `/admin` is redirected with a toast). The admin Team page (`/admin/team`) lets the super admin invite, remove and cancel, read-only for other admins.
- **Fix found by the browser check** - `AdminTeam.jsx` crashed on first render because the confirm-dialog message ternary read `confirm.target` while `confirm` was null. The message is now guarded.

Files (main):
- Server: `modules/users/model.js`, `modules/auth/{schema,service,model,controller,routes}.js`, `middleware/auth.js`, `utils/token.js`, `modules/admin/{team,team.model,routes}.js`, `realtime/socket.js`, `seed/{migrateRoles,createAdmin,seed}.js`, `config/{constants,env,productionEnv}.js`, `tests/authz.test.js` (new) and the updated suites.
- Client: `lib/areas.js`, `store/authStore.js`, `pages/{LoginPage,WhereToPage,DemoPage}.jsx`, `components/{ProtectedRoute,ProfileMenu,AreaPill}.jsx`, `areas/admin/AdminTeam.jsx`, `routes.jsx`, `api/admin.js`.

Verification:
- `npm test` (server): **215 tests passing, 18 suites**.
- `npm run build` (client): succeeds.
- Headless Microsoft Edge (CDP) at **390 px and 1280 px**: login has no role/admin option and shows the Phone/Email tabs; a plain customer's home has partner links only in the footer; an owner gets the `Where to?` chooser with restaurant name/status and no admin card; switching via the profile menu updates the pill to `Restaurant: Verify Bistro`; a non-admin is redirected from `/admin` with a friendly message; the rider area shows `Rider mode`; the super admin can open `/admin/team` and sees the team UI and the Super admin badge. **24/24 checks passed.**

How to run:
```
cd server
npm run migrate-roles     # once, if the database still has old stored roles
npm run seed
npm run dev

cd client
npm run dev

# checks
cd server && npm test
cd client && npm run build
```
New env vars: `SUPER_ADMIN_EMAIL` (required in production), `SUPER_ADMIN_PHONE` (optional).

Bugs / TODO:
- None open. `server/verify-launcher.mjs` is a throwaway headless-verification helper left untracked in the tree (not committed); it can be deleted.
- The owner should still do a manual walkthrough with a real emailed OTP before deploying.

NEXT STEP:
- Owner: set `SUPER_ADMIN_EMAIL` in `server/.env`, run `npm run migrate-roles`, do the manual walkthrough (real emailed OTP for admin, invite a teammate, remove them), then continue Phase 9 deployment per `docs/DEPLOYMENT.md`.

## Session 22 - 2026-12-09 - opencode / SubQ Savant 1.4

Focused UI cleanup of the customer site and a new account hub at `/profile`. No business logic, API or auth-model change; no deployment; no new dependency.

Done:
- **One search per page** - `CustomerShell` now renders only the active breakpoint layout: mobile search only on Home (below the location row), desktop navbar search only on browse pages (`/` and `/restaurants*`). The Search tab was removed from the bottom bar (Home, Orders, Cart, Profile). Search results keep their own autofocus input; no other customer page has a global search.
- **Location once** - the location selector lives only in the Home/restaurants-list header. Removed the hero "Delivering to ..." line and the repeated `LocationBar` from Home, Search and the restaurants list.
- **Header behaviour** - mobile Home: logo, location, bell, cart (no avatar, no pill). Every other page: back arrow + page title (+ cart only on a restaurant page). Desktop: logo, location/search only on browse pages, cart, bell, avatar. The "Customer" area pill is gone from the customer area (it stays in the restaurant/rider/admin shells).
- **Avatar menu** - `ProfileMenu` gained a `minimal` variant used by the customer shell: Profile, Orders, Log out only. The partner/rider/admin shells keep "Switch to" and "Work with Eatly".
- **Home** - the big hero was replaced with a slim promo banner (the home banners carousel when the API returns banners, otherwise a compact friendly banner) with no search and no address. Cuisine tiles are now tinted rounded squares with lucide icons chosen by cuisine keyword (pizza, burger, biryani/rice, north indian, south indian, chinese, desserts, beverages, snacks, chicken, default utensils) and the cuisine name below.
- **Safe area** - new `.pb-tabbar` and `.above-tabbar` utilities; the shell content has tab-bar + `env(safe-area-inset-bottom)` padding and the Cart/Checkout fixed action bars sit above the tab bar.
- **Page audit** - removed the now-unused `LocationBar` imports/usages, fixed sticky offsets (`SearchPage` input, restaurant category chips, home filter bar) for the new header heights, and replaced developer-facing error text ("Is the API running on port 5000?") with friendly copy.
- **Profile hub** (`areas/customer/ProfilePage.jsx` rewritten) - top card with round avatar (initials fallback), camera upload using the existing Cloudinary image endpoint, name and phone/email, and Edit. The edit sheet (bottom sheet on mobile, inline panel on desktop) has Name plus Login details: phone and email with a Verified badge and Change/Add opening the existing OTP flow inline. The raw Avatar URL field, the "Account: Customer" row and the "Switch to customer view" link are removed. Menu rows: My orders, Favourites, Saved addresses, Notifications (unread badge), Help and support, and Legal links. "Work with Eatly" renders capability cards from `/users/me`: restaurant dashboard with name + status + Open (or Partner with Eatly), rider dashboard with status + Open (or Ride with Eatly), and Admin panel for admins. Bottom: Log out with a confirmation dialog and an app version line, plus the existing account-deletion request. Desktop uses a two-column layout (account menu left, selected section right). Loading skeletons, an error state with retry, and toasts for photo/save/invite-style actions.

Files:
- Client: `components/CustomerShell.jsx`, `components/BottomNav.jsx`, `components/ProfileMenu.jsx`, `areas/customer/{CustomerHome,SearchPage,RestaurantsPage,ProfilePage,RestaurantPage,CartPage,CheckoutPage}.jsx`, `index.css`.
- Docs: `docs/EATLY_MASTER_REFERENCE.md` (Section 11 layout notes), `docs/PROGRESS.md`.

Verification:
- `npm run build` (client) passes.
- `npm test` (server): **215 tests passing, 18 suites** (one full run hit the known delivery socket-event timeout flake; `delivery.test.js` passes alone and the full rerun is green).
- Headless Microsoft Edge (CDP) at **390 px and 1280 px**: exactly one search field on Home, no search on Profile/Orders, no "Delivering to" repeat, no Customer pill, bottom tabs Home/Orders/Cart/Profile, 76 px safe-area bottom padding, no horizontal scroll, the desktop avatar menu contains only Profile/Orders/Log out, the Profile page has no Avatar URL field or old account/switch rows and shows the Work with Eatly options, and an owner sees the restaurant dashboard card with name/status/Open. **25/25 checks passed.**

How to run:
```
cd server && npm run dev
cd client && npm run dev        # http://localhost:5173

# checks
cd client && npm run build
cd server && npm test
```
No new env vars, no migrations.

Bugs / TODO:
- The delivery socket-event test can time out under a full parallel-ish suite run; it passes in isolation and on rerun (pre-existing flake, no server code changed here).
- Cuisine icon coverage is keyword-based; an unknown cuisine falls back to the utensils icon.

NEXT STEP:
- Owner: walk through the customer site at phone and desktop widths (Home, Search, Profile edit + OTP, Work with Eatly cards) and confirm the visuals. Then continue Phase 9 deployment.

## Session 23 - 2026-12-09 - opencode / SubQ Savant 1.4

Fixed the intermittent `delivery.test.js` socket failure seen in a full `npm test` run ("Timed out waiting for order:rider-location").

Done:
- Root cause: `realtime/socket.js` registered the `rider:location` listener inside an async `RiderProfile.exists()` callback, so a location ping sent immediately after connecting could be dropped before the listener existed. The test also emitted `order:join` without waiting for its server-side database lookup.
- `server/src/realtime/socket.js` - the handler is registered synchronously for every account and the rider-profile check runs inside the handler, so the first ping after connecting is never lost (the profile is still required).
- `server/tests/delivery.test.js` - waits for the customer's `order:join` acknowledgement before emitting the rider location; the stranger still attempts the join (the server refuses it) and asserts they receive nothing.

Verification:
- `npm test -- delivery.test.js` passed 3 times in a row.
- Full suite: **215 tests passing, 18 suites**.

How to run:
```
cd server
npm test
```

NEXT STEP:
- Nothing pending on this fix. Continue the customer-site walkthrough / Phase 9 deployment.

## Session 24 - 2026-12-09 - opencode / SubQ Savant 1.4

Focused fix: the email OTP was visible on screen in development. It is now delivered by email only, in every environment.

Done:
- **Server response** `modules/auth/service.js` - `showDevOtp` never returns the code for the email channel, so `POST /auth/otp/request` with an email has no `devOtp`/`otp`/debug field in development, demo or production. The fixed phone OTP still returns `devOtp` in development and demo mode.
- **Mail service** `services/mail.service.js`:
  - plain local development only (`NODE_ENV=development` and `DEMO_MODE` not true) with no SMTP configured: the OTP is printed in the **server console** with a clear `DEV-ONLY mailbox fallback` label and is not returned by the API;
  - demo, production, or any send failure: a safe generic error `We could not send the code, please try again.` (`EMAIL_NOT_CONFIGURED` / `EMAIL_SEND_FAILED`), with the masked address and error logged but never the OTP.
  - `isMailConfigured()` reads the SMTP values at call time so tests can switch them.
- **Client** `pages/LoginPage.jsx` - the Email OTP step shows only "We sent a 6-digit code to m***@domain. Check your inbox and spam folder.", the code input (placeholder "6-digit code"), the resend button with the 60-second countdown and errors. The green development-OTP box and the separate spam hint were removed for email; the "Demo: use OTP 123456" hint stays on the Phone tab only when phone mode is fixed in development/demo. `devOtp` is cleared for email requests.
- **Tests** `tests/emailAuth.test.js` - tests now read the OTP from the captured email (fake transport) instead of the response; three new tests: no OTP in the response body/headers for development, demo and production configs; no OTP in logs for demo/production; the console fallback runs only in plain development (and demo/production get the safe error). `dualLogin`/`authz` email logins updated the same way. The existing mail-failure and fixed-phone tests still pass.

Verification:
- `npm test` (server): **218 tests passing, 18 suites**.
- `npm run build` (client): succeeds.

How to run:
```
cd server
npm test
npm run dev

cd client
npm run dev
npm run build
```
No new env vars.

Assumptions:
- The console fallback is strictly for local development; in a public demo the fixed phone OTP remains the demo path and email needs real SMTP.
- SMS OTPs in development keep their previous behaviour (not part of this fix).
- The masked address shows the first character of the local part and the full domain (`m***@gmail.com`).

NEXT STEP:
- Owner: check the Email tab in the browser (no code shown) and confirm a real email arrives, then continue the customer walkthrough / Phase 9 deployment.

## Session 25 - 2026-12-09 - opencode / SubQ Savant 1.4

Added a Brevo HTTPS email provider so email OTP works on hosts that block SMTP ports (Render free blocks 25, 465 and 587). No new dependency (Node's built-in `fetch`), nothing deployed.

Done:
- **Config** `config/env.js` - `MAIL_PROVIDER` (`smtp` default, or `brevo`), `BREVO_API_KEY`, `MAIL_FROM_EMAIL`, `MAIL_FROM_NAME`, `MAIL_TIMEOUT_MS`, plus `currentMailProvider()` read at call time.
- **Mail service** `services/mail.service.js` - `sendOtpEmail(to, otp)` now dispatches by provider:
  - `smtp`: the existing Nodemailer transport (unchanged for local development);
  - `brevo`: `POST https://api.brevo.com/v3/smtp/email` with the `api-key` header, sender, recipient, subject and the same HTML/text OTP template, using an `AbortController` timeout (10 s default). Any non-2xx, network error or timeout returns the safe `We could not send the code, please try again.` and logs only the masked address, provider and status/timeout - never the OTP, API key or full address.
  - The development-only console fallback and the "OTP only by email" rule are unchanged.
- **Startup guard** `config/productionEnv.js` - `MAIL_PROVIDER` must be `smtp` or `brevo`; `EMAIL_OTP_MODE=smtp` with `brevo` requires `BREVO_API_KEY`, `MAIL_FROM_EMAIL`, `MAIL_FROM_NAME` (SMTP keys stay required for the `smtp` provider). `mailConfigWarnings()` prints a clear warning in demo/production when SMTP is chosen, because blocked ports cannot be detected.
- **Health** `GET /api/v1/health` now includes `mailProvider` and `mailConfigured` (boolean only).
- **Docs** `server/.env.example`, `docs/DEPLOYMENT.md` (env table, section 9b renamed "Email OTP setup (SMTP or Brevo)", new "Email OTP on Render free" walkthrough, updated blocked-ports advice), Master Reference env list, this log.
- **Tests** new `tests/mailProvider.test.js` (9): Brevo success (URL, api-key header, sender/recipient, template), non-2xx safe failure, timeout/abort, no OTP or key logged on success, missing Brevo keys refused, unknown provider rejected, Render warning only for deployed SMTP, health fields (no key), SMTP provider still sends.

Verification:
- `npm test` (server): **227 tests passing, 19 suites** (one full run hit an intermittent timing/socket flake; the mail suites pass and the full rerun is green).

How to run:
```
cd server
npm test

# Local development (SMTP)
MAIL_PROVIDER=smtp  SMTP_HOST=... SMTP_USER=... SMTP_PASS=... MAIL_FROM=...

# Hosts that block SMTP, e.g. Render free
MAIL_PROVIDER=brevo  BREVO_API_KEY=...  MAIL_FROM_EMAIL=...  MAIL_FROM_NAME=Eatly
```
No new dependency.

Assumptions:
- `EMAIL_OTP_MODE=smtp` still means "email login enabled"; `MAIL_PROVIDER` only chooses how the email is delivered.
- Brevo's API is called with `fetch`; tests mock it, no real email was sent.
- Daily Brevo limits depend on the plan; check their current limits before a busy demo.

NEXT STEP:
- Owner: set up Brevo (verify a sender, create an API key), set the four variables on Render, redeploy and check `/health` for `mailProvider: brevo` + `mailConfigured: true`, then test the Email tab.

## Session 26 - 2026-12-10 - opencode / SubQ Savant 1.4 Free

Deployment prep only - no features, no dependencies. Read `AGENTS.md`, `docs/DEPLOYMENT.md`, `server/.env.example` and `client/.env.example` first.

Done:
- **Server binding** `server/src/server.js` - `httpServer.listen(env.port, '0.0.0.0', ...)` so Render/Railway can reach it; the startup log now prints the health path instead of a hard-coded localhost URL. `npm start` was already `node src/server.js` (no nodemon) and was verified by running `node src/server.js`.
- **Node engines** - `server/package.json` already had `"engines": { "node": ">=20" }`; added the same to `client/package.json`.
- **Vercel SPA rewrite** - created `client/vercel.json` with `{"rewrites":[{"source":"/(.*)","destination":"/index.html"}]}`.
- **No localhost in deployed code**:
  - Client `api/client.js`, `lib/socket.js`, `lib/geocoding.js` - the `http://localhost:5000` fallback is now development-only (`import.meta.env.DEV`), so Vite strips it from production builds. The Socket.IO URL is still derived from `VITE_API_URL` (or `VITE_SOCKET_URL`). The API client logs a clear console error when `VITE_API_URL` is missing in a production build.
  - Server `config/env.js` - the `CLIENT_URL` localhost fallback is development-only (production requires and validates it); CORS and Socket.IO already use `env.clientUrl`.
  - Server `config/swagger.js` - the servers URL is now the relative `API_PREFIX` instead of `http://localhost:5000/api/v1`.
  - Remaining matches are intentional: the production guard that rejects a localhost `CLIENT_URL`, and third-party defaults inside axios/socket.io-client in the built bundle (no `localhost:5000` remains).
- **Health** - `GET /api/v1/health` has no auth middleware. Started the API and called it with no auth header: HTTP 200, `status: ok`, `database: connected`, `databaseOk: true`.

Verification:
- `npm test` (server): **227 tests passing, 19 suites**.
- `npm run build` (client): success (only the existing >500 kB chunk-size warning).
- Production bundle checked: no `localhost:5000`.
- Health smoke test: HTTP 200 without a token on both `127.0.0.1` and `localhost`.

Assumptions:
- `VITE_API_URL` will be set on Vercel; without it a production build cannot reach the API (it now errors in the console instead of silently using localhost).
- `CLIENT_URL` will be the exact Vercel origin (no trailing slash) on Render.
- `VITE_GEOCODING_PROVIDER=server` is the production choice so address search goes through the API proxy rather than public Nominatim.
- `GOOGLE_MAPS_API_KEY` and the `FCM_*` values are listed in `.env.example` for later phases but are not read by the current code.

NEXT STEP:
- Owner: create the Render web service (`server/`, `npm start`, health check `/api/v1/health`) and the Vercel project (`client/`), add the env vars from DEPLOYMENT.md, then set the API's `CLIENT_URL` to the final website URL and redeploy.

## Log

| # | Date | AI / tool | Summary | Next step |
|---|---|---|---|---|
| 0 | 15 Oct 2026 | Owner + Claude | Master reference written. No code yet. | Phase 0: scaffold server and client |
| 1 | 15 Oct 2026 | opencode / big-pickle | Phase 0 done: server (Express+Mongoose, /api/v1/health, helmet, cors, error middleware, nodemon, Section 4 layout) and client (Vite+React+Tailwind+Router, 4 empty areas) scaffolded; .env.example, .gitignore, README, AGENTS.md added; both apps run. | Phase 1: Auth and users |
| 2 | 15 Oct 2026 | opencode / big-pickle | Phase 1 done: users/otps/refreshtokens models, phone-OTP auth (dev OTP 123456), JWT access + hashed refresh (rotate/logout), authenticate + requireRole, Zod validation, rate limiting, /users/me + address CRUD, Swagger at /api-docs, seed users, 15 Jest+Supertest tests passing, client login + protected routes + profile/addresses. | Phase 2: Restaurant onboarding |
| 3 | 18 Oct 2026 | opencode / big-pickle | Phase 2 done: restaurants + menu models/indexes, Cloudinary uploads module, restaurant portal (register/documents/me/hours + menu CRUD), admin restaurant moderation, Swagger, Vadodara seed, 14 new tests (29 total), client restaurant wizard/status/menu/hours + admin review screens. | Phase 3: Customer discovery |
| 4 | 18 Oct 2026 | opencode / big-pickle | Phase 3 done: settings module + getSetting, public discovery API ($geoNear list with filters/sort/pagination, detail, menu, search with all/restaurants/dishes type filter, home feed) with Swagger + 16 new tests (47 total), seed with ratings/closed/veg-only + printed map centre, client location picker (GPS + Nominatim + Leaflet pin), home, list with filters, search with Both/Restaurants/Dishes tabs, restaurant page with customise sheet, bottom nav, PWA (vite-plugin-pwa). | Phase 4: Cart, checkout, payments |
| 5 | 18 Oct 2026 | opencode / big-pickle | Phase 4 done: cart module, coupon rules, server-side quote (delivery/packaging/platform/GST maths), orders with state machine + cancel/refund, Razorpay wrapper (idempotent raw-body HMAC webhook + checkout verify), seeded coupons, Swagger v0.5.0, 43 new tests (90 total); client cart/checkout/orders pages, customise-sheet add flow with mismatch confirm, cart badge, Razorpay checkout. | Phase 5: Order flow (Socket.IO, restaurant queue, live tracking) |
| 6 | 5 Dec 2026 | opencode / SubQ Savant 1.4 | Payment system removed completely: payments module + tests + razorpay dependency deleted, PAYMENT_PENDING/PAYMENT_FAILED statuses and payment fields gone, orders start at PLACED with cashToCollect/cashCollectedAt, cancel only before acceptance (no refunds), codEnabled removed, seed:reset script, Swagger v0.6.0, 79 tests passing; client checkout is COD-only with no payment choice or test-payment sheet. | Phase 5: Order flow (Socket.IO, restaurant queue, live tracking) |
| 7 | 6 Dec 2026 | opencode / SubQ Savant 1.4 | Fixed location gating (home/list/search only load after a location is picked) and the ~101.5 km checkout distance (address form no longer defaults to Ahmedabad coordinates; GPS / delivery-location buttons; "Current" address is now saved correctly with city + pincode). | Phase 5: Order flow (Socket.IO, restaurant queue, live tracking) |
| 8 | 6 Dec 2026 | opencode / SubQ Savant 1.4 | Phase 5 done: authenticated Socket.IO (rooms + order:new/order:status/order:cancelled), state machine with actor rules and timestamps, restaurant order queue (list/accept/reject/preparing/ready, own restaurant only), 30-second idempotent accept-timeout sweep, dev advance route (blocked in production), Swagger v0.7.0, seed prints restaurant owner phones, 13 new tests (92 total); client live orders board with repeating sound/countdown/actions/history date filter, customer tracking page with step tracker/OTP/live updates/dev simulator, live orders list. | Phase 6: Delivery (rider app, assignment, live location, OTP) |
| 9 | 6 Dec 2026 | opencode / SubQ Savant 1.4 | Phase 6 done: RiderProfile + Delivery models, assignment engine ($geoNear nearest rider, offers with expiry, decline/expiry to next rider, admin alert), rider API (register/KYC/online/location/offers/deliveries/OTP/earnings), rider socket location forwarded to the order customer, 15-second offer sweep, admin rider moderation, dev route refuses when a rider is assigned, Swagger v0.8.0, seeded approved riders, 14 new tests (106 total); client rider app (registration/KYC, approval screens, online toggle + GPS, offer popup with sound, active delivery with Maps links and OTP, earnings, history), customer tracking map + rider card, rider info on the restaurant board, admin rider review pages. | Phase 7: Admin panel (dashboard, order monitoring, settings, coupons, zones, payouts) |
| 10 | 6 Dec 2026 | opencode / SubQ Savant 1.4 | Fixed "rider gets no order": the rider's GPS was 18.1 km from the nearest restaurant (5 km search radius). Demo restaurants moved to the Parul University area in the seed (applied), default map centre updated, going online refreshes lastSeenAt when a position is known. 106 tests passing. | Phase 7: Admin panel |
| 11 | 6 Dec 2026 | Codex | Phase 7 Part A server core, audited writes, order control, user blocking, settings, dashboard and Swagger. 115 tests passed. | Phase 7 Part B |
| 12 | 6 Dec 2026 | opencode / SubQ Savant 1.4 | Phase 7 Part B server: admin coupon CRUD (deactivate-if-used), banners + home feed, rider cash deposits and ledger, idempotent restaurant/rider payouts with payoutId, CSV reports (sales, cancellations, riders, payouts), audit entries, Swagger v0.10.0, seed:demo-orders, 8 new tests (123 total). | Phase 7 Part C (admin client screens) |
| 13 | 6 Dec 2026 | opencode / SubQ Savant 1.4 | Phase 7 Part C done: admin layout with sidebar/mobile menu, Dashboard (KPIs, bar chart, alerts, live), Orders + detail (cancel/reassign with confirms), Restaurants (search/commission/unsuspend), Customers, Coupons, Banners (upload + preview), Payouts & cash (generate, CSV, mark paid, rider deposits), Reports (+CSV), Settings (units + change summary), Audit log. Small server additions (dashboard no-rider count, audit admin names, always-open test fixture hours). Client builds; 123 server tests pass. | Phase 8: Engagement |
| 14 | 7 Dec 2026 | opencode / SubQ Savant 1.4 | Phase 8 done: reviews with atomic rating aggregates, public/portal/admin review APIs + replies + audited hide/unhide, favourites with isFavorite flags, reorder with warnings and cart replacement, 30-day notifications over Socket.IO, structured COD invoices, seed demo reviews/favourites/notifications, Swagger v0.11.0, 16 new tests (139 total); client rating sheet, review lists, hearts, favourites page, reorder dialogs, notification bell + pages, printable invoice, restaurant replies page, rider rating, admin moderation. | Phase 9 when requested |
| 15 | 7 Dec 2026 | opencode / SubQ Savant 1.4 | Phase 9 Part A done (no deployment): production env guard, real MSG91 OTP + per-phone/IP limits, shared dev/seed safety + create-admin script, security fixes and review (trust proxy, body limits, order/geocode limits, docs off in prod, log masking, request ids), graceful shutdown + index sync + sweep lock + health DB check, optional Sentry with PII scrubbing, geocoding provider layer + cached proxy, legal pages + terms acceptance + deletion requests, network/error screens, PWA preview check, DEPLOYMENT.md + SECURITY_REVIEW.md, 22 new tests. | Owner deploys with DEPLOYMENT.md |
| 16 | 7 Dec 2026 | opencode / SubQ Savant 1.4 | Email OTP login with Nodemailer: phone/email optional sparse-unique identifiers (at least one), OTP_CHANNEL fixed/sms/email with production guard and SMTP validation, mail.service interface with HTML/text template and masked logging, identifier-keyed hashed OTP with per-identifier/IP limits and 60 s cooldown, public /config, email-aware login screen with resend countdown, profile email + add phone, seed demo emails, DEPLOYMENT email section, Master Reference 6/10/13, 10 new tests (173 total). | Verify a real SMTP send, then deploy |
| 17 | 8 Dec 2026 | opencode / Tinsel Alpha Free | Fixed 4 failing auth tests: test setup now forces OTP_CHANNEL=fixed so the developer's server/.env (OTP_CHANNEL=email) no longer leaks random OTPs into tests; also fixed a rare emailAuth flake where a random requestId UUID contained "550". Full suite green: 173 tests, 15 suites. No product code or .env changed. | Verify a real SMTP send, then deploy |
| 18 | 8 Dec 2026 | opencode / Tinsel Alpha Free | Email OTP re-audited against real code (already correct from Session 16) and DEMO_MODE implemented: POST /auth/demo-login for seeded @demo.eatly.test roles, real demoMode in /config, production guard allows fixed OTP only in demo mode, one-click demo buttons on login, Swagger/.env.example/DEPLOYMENT 9c/Reference 4+10+13 updated, email fallbacks in admin displays. 7 new demo tests; full suite 180 passing, client builds. No new dependency, no deployment. | Verify a real SMTP send, then deploy (DEMO_MODE off) |
| 19 | 8 Dec 2026 | opencode / Tinsel Alpha Free | Dual login: OTP_CHANNEL replaced by PHONE_OTP_MODE + EMAIL_OTP_MODE (tabs per enabled mode, safe /config, DEMO_OTP/DEMO_DB_NAME prod guard, clear error on leftover OTP_CHANNEL); OTP-verified add phone/email endpoints + profile cards (removed identifiers from plain PATCH); partner entry points on landing/header/profile with /restaurant/register + /rider/register (rider guard fixed), pending-approval guidance, role redirects kept; /demo page + README + seed demo-account tables. 10 new tests; full suite 190 passing, client builds. No new dependency. | Update local .env (remove OTP_CHANNEL), verify real SMTP, then deploy |
| 20 | 8 Dec 2026 | opencode / Tinsel Alpha Free | Full UI/UX redesign (Steps 0-5): design tokens + components/ui (lucide-react only new dep); customer shell/home/restaurant/cart/checkout rebuilt with partner links only in footer/profile menu; /partner + PartnerShell dashboard and /ride + RiderShell standalone areas; account areas from /users/me + requireCustomerArea guard so riders/owners can also order; admin recoloured by tokens; headless-Edge CDP checks at 390/1280 (no overflow/console errors). 193 tests passing, client builds. | Owner browser walkthrough, then Phase 9 deployment |
| 21 | 9 Dec 2026 | opencode / SubQ Savant 1.4 | Customer-first auth redesign (server + client): only customer/admin roles stored, restaurant/rider as derived capabilities, tokens carry userId + authMethod, capability guards replace requireRole, SUPER_ADMIN_EMAIL bootstrap + audited admin invites/Team page, demo login has no admin persona, sockets join capability-based rooms, no role choice anywhere in the client, `Where to?` chooser + area pill + profile "Switch to". `npm run migrate-roles`; 215 tests passing (18 suites), client builds, 24/24 headless-Edge checks at 390/1280 (fixed an AdminTeam crash). | Owner: set SUPER_ADMIN_EMAIL, run migrate-roles, manual walkthrough, then deploy |
| 22 | 9 Dec 2026 | opencode / SubQ Savant 1.4 | Customer UI cleanup + profile account hub: one search per page (mobile Home only, desktop navbar browse-only), Search tab removed from the bottom bar, location only in the Home/restaurants header, simple back/title headers elsewhere, Customer pill removed from the customer area, desktop avatar menu reduced to Profile/Orders/Log out, slim promo banner (banner carousel or compact), cuisine tiles with lucide icons, safe-area/tab-bar padding utilities, sticky offset and dev-text fixes. `/profile` rebuilt: avatar camera upload, edit sheet with OTP-verified phone/email, menu list with unread badge, Work with Eatly capability cards, legal links, logout confirmation + version, desktop two-column. Client builds; 215 server tests; 25/25 headless-Edge checks at 390/1280. | Owner visual walkthrough, then Phase 9 deployment |
| 23 | 9 Dec 2026 | opencode / SubQ Savant 1.4 | Fixed the intermittent delivery socket test: the `rider:location` listener was registered inside an async profile lookup (first ping could be lost) and the test did not wait for `order:join`; the handler is now registered synchronously with the profile check inside, and the test awaits the join ack. delivery.test.js green 3x in a row; full suite 215 tests. | Continue customer walkthrough / deployment |
| 24 | 9 Dec 2026 | opencode / SubQ Savant 1.4 | Email OTP no longer visible on screen: the API never returns the email code (development, demo or production); SMTP-less local development prints it in the server console only; demo/production get a safe generic error and the OTP is never logged. Client Email tab shows only the masked address, code input, resend countdown and errors; the fixed-OTP demo hint stays on the Phone tab. Tests read the OTP from the captured email; 3 new tests (no response leak, no demo/prod log, dev-only fallback); 218 tests passing, client builds. | Owner checks the Email tab and a real email, then deployment |
| 25 | 9 Dec 2026 | opencode / SubQ Savant 1.4 | HTTPS email provider for hosts that block SMTP: `MAIL_PROVIDER=smtp|brevo` behind the same `sendOtpEmail(to, otp)`, Brevo API via built-in fetch with a 10 s AbortController timeout and safe generic errors, no OTP/key/full address logged; startup guard validates the chosen provider's keys and warns when a deployed app uses SMTP; `/health` reports `mailProvider` + `mailConfigured`; DEPLOYMENT "Email OTP on Render free" guide, `.env.example` and reference updated. 9 new tests; 227 tests passing. | Owner sets up Brevo on Render and checks /health |
| 26 | 10 Dec 2026 | opencode / SubQ Savant 1.4 Free | Deployment prep: server binds `0.0.0.0` on `PORT`, client `engines` added, `client/vercel.json` SPA rewrite, localhost fallbacks made development-only (client API/socket/geocoding; server CLIENT_URL) and Swagger uses a relative URL; health verified 200 without auth with database status. 227 tests passing, client builds, no localhost:5000 in the production bundle. | Owner deploys to Render + Vercel and fills the env vars |
