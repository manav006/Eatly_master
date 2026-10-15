# Eatly - Progress Log

Living log for the Eatly project. Every AI appends a session entry at the end
of its work. See `docs/EATLY_MASTER_REFERENCE.md` (Section 14) for the format.

## Phase checklist

```
[x] Phase 0  Setup          [ ] Phase 5  Order flow
[ ] Phase 1  Auth & users   [ ] Phase 6  Delivery
[ ] Phase 2  Restaurant     [ ] Phase 7  Admin panel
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

## Log

| # | Date | AI / tool | Summary | Next step |
|---|---|---|---|---|
| 0 | 15 Oct 2026 | Owner + Claude | Master reference written. No code yet. | Phase 0: scaffold server and client |
| 1 | 15 Oct 2026 | opencode / big-pickle | Phase 0 done: server (Express+Mongoose, /api/v1/health, helmet, cors, error middleware, nodemon, Section 4 layout) and client (Vite+React+Tailwind+Router, 4 empty areas) scaffolded; .env.example, .gitignore, README, AGENTS.md added; both apps run. | Phase 1: Auth and users |
| 2 |  |  |  |  |
| 3 |  |  |  |  |
| 4 |  |  |  |  |
