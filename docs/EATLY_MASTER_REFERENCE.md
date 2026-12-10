# EATLY - Master Project Reference v1.1 (MERN)

Food ordering and delivery platform for India. Single source of truth for all AI assistants. Created 15 Oct 2026.


# 0. How to use this document (read first)

This project is built with **OpenCode** and will be continued across **multiple AI assistants** whenever one runs out of usage limit. For that to work, every AI must start from the same facts. This document is the stable specification. A second file, **docs/PROGRESS.md** inside the repository, is the living log of what has actually been built.

| File | Purpose | Who updates it |
|---|---|---|
| Eatly_Master_Reference.pdf (this) | Stable spec: what we are building, stack, schema, rules. | Owner only, when a decision changes (log it in Section 17). |
| docs/EATLY_MASTER_REFERENCE.md | Same content as plain text. Easier for AI tools to read than a PDF. | Regenerate with the PDF. |
| docs/PROGRESS.md | Living log: done / in progress / next / bugs. | **Every AI, at the end of every session.** |
| AGENTS.md (repo root) | Short rules file that OpenCode loads automatically. Points to the files above. | Owner (template in Section 16). |


## Recommended setup (5 minutes)

- Create the repo, then add a **docs/** folder and put this PDF and the .md copy inside it.
- Create **AGENTS.md** in the repo root using the template in Section 16. OpenCode reads it automatically, so each new session already knows the rules.
- Start every new AI session by pasting the **Master Prompt** (Section 16).
- When an AI is about to hit its limit, paste the **Handoff Prompt** (Section 16). It writes the summary into docs/PROGRESS.md. Commit to git. Open the next AI and paste the Master Prompt.
- Commit to git after every working step. Git history is the best backup of progress.


# 1. Product overview

**Eatly** is a three-sided food marketplace (customers, restaurants, delivery partners) run by an admin team, modelled on Zomato and Swiggy. Customers discover restaurants nearby, order food, pay online or by cash, and track delivery live. Restaurants register themselves, get verified, manage menus and accept orders from a dashboard. Delivery partners pick up and deliver. Eatly earns commission plus fees on each order.

| Item | Value |
|---|---|
| Product name | Eatly |
| Type | Food ordering and delivery marketplace (restaurants list themselves) |
| Market | India (assumed from owner location). Currency INR, GST, UPI, FSSAI rules apply. |
| Platforms | Customer web app (mobile-first PWA, installable on phones), Rider web app (PWA), Restaurant dashboard, Admin panel, Backend API. Native Android/iOS apps later. |
| Revenue model | Commission per order from restaurant + delivery fee + platform fee + (later) ads and subscription |
| Launch approach | One city first, small delivery radius, then expand by zones |
| Build tool | OpenCode (AI coding agent) with multiple AI models over time |


## Actors

| Actor | What they do | Interface |
|---|---|---|
| Customer | Browse, search, order, pay, track, review | Mobile-first React web app (PWA) |
| Restaurant owner / staff | Register, upload documents, manage menu and timings, accept and prepare orders, view earnings | React web dashboard |
| Delivery partner (rider) | Go online, accept delivery, pick up, deliver, see earnings | Mobile-first React web app (PWA) |
| Admin / support | Approve restaurants and riders, monitor orders, refunds, coupons, fees, reports | React admin panel |


# 2. Feature specification

Priority: **P0** = must have for first launch (MVP). **P1** = soon after launch. **P2** = later. **P3** = future ideas.


## 2.1 Customer app

| Feature | Details | Pri |
|---|---|---|
| Phone OTP login | Sign up and log in with mobile number + OTP. Name and email optional. | P0 |
| Location and addresses | Detect GPS, search address with map pin, save Home / Work / Other, set default. | P0 |
| Home feed | Nearby open restaurants, cuisine chips, banners and offers, top rated, fast delivery. | P0 |
| Search | Search restaurants and dishes, recent searches, auto-suggest. | P0 |
| Filters and sort | Veg only, rating 4+, delivery time, cost for two, offers. Sort by relevance, rating, time, cost. | P0 |
| Restaurant page | Cover, rating, ETA, cuisines, categories, veg/non-veg tag, items with images, variants and add-ons. | P0 |
| Cart | One restaurant at a time, quantity edit, special instructions, bill breakdown, coupon field. | P0 |
| Checkout and payment | Cash on Delivery only for now. Online payment (UPI, cards, netbanking) removed until a gateway is added later. | P0 |
| Order status and tracking | Placed, accepted, preparing, picked up, delivered. Live rider location on map. | P0 / P1 |
| Order history and reorder | Past orders, invoice, one-tap reorder. | P1 |
| Ratings and reviews | Rate restaurant and delivery separately after delivery. Photos optional. | P1 |
| Favourites | Save restaurants. | P1 |
| Push notifications | Order updates, offers. Firebase Cloud Messaging. | P1 |
| Support / help | Order issue reporting, refund request, chat or call. | P1 / P2 |
| Wallet and refer and earn | Eatly credits, referral coupons. | P2 |
| Schedule order, group order | Order for later; share cart with friends. | P2 |
| Eatly Gold membership | Free delivery plans, extra discounts. | P3 |


## 2.2 Restaurant (web dashboard)

| Feature | Details | Pri |
|---|---|---|
| Self registration | Owner signs up (phone OTP), submits restaurant details, address with map pin, cuisines, photos. | P0 |
| Document upload and KYC | FSSAI licence, GST number (if applicable), PAN, bank account, menu photos. Status: Pending / Approved / Rejected. | P0 |
| Live orders screen | Real-time incoming orders with sound alert. Accept (set prep time) or Reject (with reason). Auto-reject after timeout. | P0 |
| Order status updates | Mark Preparing, then Ready for pickup. See rider ETA and pickup OTP. | P0 |
| Menu management | Categories, items, price, images, veg/non-veg, variants (size), add-ons, tax, mark out of stock, bulk toggle. | P0 |
| Open / close and timings | Manual open/close toggle plus weekly schedule. Temporarily pause orders. | P0 |
| Order history | Filter by date and status, export. | P1 |
| Earnings and payouts | Daily/weekly settlement statements: sales, commission, taxes, net payout. | P1 |
| Reviews | See ratings and reply publicly. | P1 |
| Offers | Create item or order discounts (e.g. 20% off up to Rs 100). | P1 |
| Staff accounts, multi-outlet, analytics | Manager role, chain management, best sellers, peak hours. | P2 |


## 2.3 Delivery partner app

| Feature | Details | Pri |
|---|---|---|
| Signup and KYC | Phone OTP, selfie, Aadhaar/PAN, driving licence, vehicle details, bank/UPI. Admin approves. | P0 |
| Go online / offline | Only online partners receive assignments. | P0 |
| Live location | App sends GPS every 5 to 10 seconds while on a delivery. | P0 |
| Order request | Pop-up with pickup, drop, distance, earning. Accept or decline within timeout. | P0 |
| Navigation | Deep link to Google Maps for pickup and drop. Buttons: Reached restaurant, Picked up, Delivered. | P0 |
| Delivery OTP | Customer shares 4-digit OTP to confirm handover. (COD: collect cash and confirm amount.) | P1 |
| Earnings | Per-order earnings, daily and weekly summary, payout history. | P1 |
| Incentives, shifts | Peak-hour bonuses, slot booking. | P2 |


## 2.4 Admin panel

| Feature | Details | Pri |
|---|---|---|
| Dashboard | Orders today, GMV, active restaurants, online riders, cancellations. | P0 |
| Restaurant approval | Review documents, approve / reject with remarks, suspend, set commission %. | P0 |
| Rider approval | Review KYC, approve / reject, block. | P0 |
| Order monitoring | Search any order, view timeline, reassign rider, cancel, refund. | P0 |
| Users | View, block / unblock customers. | P0 |
| Platform settings | Delivery fee rules, platform fee, tax rates, service radius, timeouts, COD on/off. | P0 |
| Coupons and banners | Create and schedule platform-wide offers and home banners. | P1 |
| Payouts and reports | Restaurant settlements, rider payouts, revenue reports, CSV export. | P1 |
| Zones and cities | Enable service areas with their own fees. | P1 |
| Support tickets | Handle customer complaints and refunds. | P2 |


# 3. Tech stack and architecture (MERN)

These choices are **LOCKED** so different AIs write compatible code. To change anything, record it in Section 17 first. **No Docker is used anywhere in this project.**

| Layer | Choice | Reason |
|---|---|---|
| Repo | One Git repo with two folders: server/ and client/ (plain npm, no workspaces) | Simplest possible layout for beginners |
| Language | JavaScript (ES modules), Node.js 20 LTS | Classic MERN, no TypeScript build complexity |
| M - Database | MongoDB Atlas (free M0 cloud cluster) + Mongoose | Nothing to install locally. Atlas also gives backups |
| E - Backend | Express.js, layered as routes, controller, service, model | Business logic lives in services so every AI finds it |
| R - Frontend | React 18 + Vite, React Router, Tailwind CSS | Fast dev server and builds |
| N - Runtime | Node.js 20 LTS | Runs the API |
| Client state and data | TanStack Query (server data) + Zustand (small app state) | Less boilerplate than Redux |
| Geo search | MongoDB 2dsphere index with $geoNear | Nearby restaurants and nearest riders, built in |
| Validation | Zod on every request body and query | One validation style everywhere |
| Auth | Phone OTP login, JWT access token (15 min) + refresh token (30 days, stored hashed), role middleware | Stateless and secure |
| Realtime | Socket.IO (server and client) | Live orders, status updates, rider location |
| Background jobs | node-cron sweep every 30 s (expire unaccepted orders, expire rider offers). OTP and token expiry via MongoDB TTL indexes | No Redis or queue needed for MVP |
| Rate limit and security | helmet, cors (CLIENT_URL only), express-rate-limit, express-mongo-sanitize | Basic protection against abuse and NoSQL injection |
| Payments | Cash on Delivery only (no gateway) | Owner decision: no online payments or refunds for now |
| OTP / SMS | MSG91 (DLT registered). In dev a fixed OTP is used | Cheaper for India |
| Maps | Google Maps JavaScript, Places, Geocoding, Directions. Free alternative: Leaflet + OpenStreetMap | Address search, pin, tracking |
| Push | Firebase Cloud Messaging (web push) | Order updates. P1 feature |
| Images and files | Cloudinary (menu photos public, KYC documents private/authenticated) | Free tier, no server storage |
| PWA | vite-plugin-pwa | Customer and rider web apps install like phone apps |
| API docs | swagger-ui-express (OpenAPI) | Every AI can read the API contract |
| Testing | Jest + Supertest + mongodb-memory-server | Tests run without any database install or Docker |
| Hosting | DB: MongoDB Atlas. API: Render or Railway. Client: Vercel or Netlify. All deploy straight from GitHub | No containers needed |
| Later | React Native (Expo) apps reusing the same API. Redis (Upstash) if scaling to many servers | Not in MVP |


## System architecture

*Architecture: React web app (customer, rider, restaurant, admin areas) -> Express API (REST + Socket.IO) -> MongoDB Atlas, cron jobs, Cloudinary, third-party services (Maps, MSG91, FCM).*

**One React app, four areas.** To keep things simple the client is a single React app with route groups: / (customer), /restaurant, /rider, /admin. Login decides which area a user can enter based on role.


# 4. Repository structure and environment

```
eatly/
  AGENTS.md                  <- rules for OpenCode (auto-loaded)
  .gitignore                 <- must include node_modules and .env
  docs/
    EATLY_MASTER_REFERENCE.pdf / .md
    PROGRESS.md              <- living log, updated every session
  server/                    <- Node + Express + Mongoose
    package.json, .env.example
    src/
      server.js, app.js      <- start-up and Express app
      config/                <- env, db connection, constants
      middleware/            <- auth, role, validate, rateLimit, error
      modules/<name>/        <- model.js routes.js controller.js
                                service.js schema.js (zod)
        auth users restaurants menu cart orders payments delivery
        coupons reviews notifications admin settings uploads
      realtime/socket.js     <- Socket.IO setup and rooms
      jobs/sweeps.js         <- node-cron tasks
      utils/                 <- money, geo, otp, asyncHandler
      seed/seed.js           <- demo data
    tests/
  client/                    <- React + Vite + Tailwind
    package.json, index.html, vite.config.js, .env.example
    src/
      main.jsx, App.jsx, routes.jsx
      api/                   <- axios instance and API functions
      store/                 <- zustand stores
      components/            <- shared UI
      lib/constants.js       <- enums (keep in sync with server)
      areas/ customer/ restaurant/ rider/ admin/
```


## Environment variables (names only, never commit values)

```
server/.env
  PORT=5000   NODE_ENV=development   CLIENT_URL=http://localhost:5173
  TRUST_PROXY=0                  (1 behind one proxy in production)
  MONGODB_URI=<Atlas connection string>
  JWT_SECRET, JWT_REFRESH_SECRET  (at least 32 characters each in production)
  DEV_FIXED_OTP=123456            (development only - startup refuses it in production unless DEMO_MODE)
  DEMO_MODE=false                 (public portfolio demo only: one-click demo logins + fixed OTP in production)
  PHONE_OTP_MODE=fixed|sms|off, EMAIL_OTP_MODE=smtp|off   (independent login modes; fixed phone OTP only in dev or on the DEMO_DB_NAME demo database)
  DEMO_OTP, DEMO_DB_NAME        (fixed demo code + the database it is allowed on)
  SUPER_ADMIN_EMAIL             (owner: verified login with this email becomes super admin; required in production)
  SUPER_ADMIN_PHONE             (optional phone alternative for the super admin identity)
  OTP_TTL_MINUTES, OTP_MAX_ATTEMPTS, OTP_PHONE_HOURLY_LIMIT, OTP_IP_HOURLY_LIMIT, OTP_EMAIL_HOURLY_LIMIT, OTP_RESEND_COOLDOWN_SEC
  SUPER_ADMIN_EMAIL                (required in production; the account that verifies this email becomes super admin), SUPER_ADMIN_PHONE (optional)
  MSG91_AUTH_KEY, MSG91_TEMPLATE_ID, MSG91_SENDER_ID
  SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, MAIL_FROM   (required when EMAIL_OTP_MODE=smtp and MAIL_PROVIDER=smtp)
  MAIL_PROVIDER=smtp|brevo   (default smtp; brevo is the HTTPS provider for hosts that block SMTP)
  BREVO_API_KEY, MAIL_FROM_EMAIL, MAIL_FROM_NAME, MAIL_TIMEOUT_MS   (required when MAIL_PROVIDER=brevo)
  CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET
  BANK_ENCRYPTION_KEY, MAX_UPLOAD_MB
  SENTRY_DSN                     (optional - error monitoring activates only when set)
  GEOCODING_PROVIDER_URL, GEOCODING_USER_AGENT
  GOOGLE_MAPS_API_KEY, FCM_PROJECT_ID, FCM_PRIVATE_KEY, FCM_CLIENT_EMAIL
client/.env
  VITE_API_URL=http://localhost:5000/api/v1
  VITE_GOOGLE_MAPS_KEY
  VITE_GEOCODING_PROVIDER        (nominatim | server | google)
  VITE_SUPPORT_EMAIL, VITE_SUPPORT_PHONE
  VITE_SENTRY_DSN               (optional)
```


# 5. Run it on your computer (no Docker)

You only need three things installed. Everything else (database, images, payments) is a free online service.

- **Node.js 20 LTS** from nodejs.org (this also installs npm).
- **Git** from git-scm.com, and a free **GitHub** account for backup.
- **OpenCode** and a code editor such as VS Code (optional but handy).


## One-time database setup (MongoDB Atlas)

- Create a free account at mongodb.com/atlas and create a free **M0** cluster (choose the Mumbai region for India).
- **Database Access:** create a database user with a username and password. Save them.
- **Network Access:** add your current IP. For development only you may allow 0.0.0.0/0. Restrict this before launch.
- Click Connect, then Drivers, copy the connection string and paste it into server/.env as MONGODB_URI (replace the password placeholder).
- If the server cannot connect, 9 times out of 10 it is the IP allow-list or a special character in the password (URL-encode it).


## Daily commands (two terminals)

```
# Terminal 1 - API at http://localhost:5000
cd server
npm install        # first time only
npm run seed       # creates demo admin, restaurants, customers, riders
npm run dev        # starts with auto-restart (nodemon)

# Terminal 2 - website at http://localhost:5173
cd client
npm install        # first time only
npm run dev
```


## Save your work

```
git add .
git commit -m "feat: short description"
git push
```

> **Note for AI assistants:** the owner does not use Docker and is new to DevOps. Never suggest Docker, Kubernetes, local database installs or complex tooling. Give exact copy-paste commands, explain errors in plain language, and prefer free hosted services.


# 6. Database schema (MongoDB + Mongoose)

Collection names are lowercase plural. Every schema uses **timestamps: true**. All money is stored as **integers in paise** (Rs 1 = 100). Geo fields are GeoJSON Points: **coordinates = [longitude, latitude]** (longitude first!). Update this section before adding or changing schemas.

| Collection | Main fields (embedded items shown in braces) |
|---|---|
| users | phone (optional, unique sparse), email (optional, lowercase, unique sparse), name, role [customer, admin] (platform role only), isSuperAdmin (bool, server-set), avatarUrl, isActive, fcmTokens[], addresses[ {label, line1, line2, landmark, city, pincode, location Point, isDefault} ], favorites[restaurantId], acceptedTermsAt, acceptedTermsVersion, deleteRequestedAt, deleteRequestReason. At least one of phone/email is required. Capabilities (restaurant/rider) are derived from documents, never stored roles. |
| admininvites | email (lowercase), invitedBy (ref users), expiresAt (TTL index, 7 days), usedAt (null until consumed by a real email OTP login) |
| restaurants | owner (ref users), name, slug, description, phone, email, address {line1, city, pincode}, location Point (2dsphere), cuisines[], costForTwo, isVegOnly, logoUrl, coverUrl, status [pending, approved, rejected, suspended], rejectReason, isOpen, avgPrepTimeMin, commissionPct, packagingFee, minOrder, ratingSum, ratingAvg, ratingCount, hours[ {day, open, close, isClosed} ], documents[ {type [fssai, gst, pan, bank_proof, other], number, fileUrl, verified} ], bank {holderName, accountNoEncrypted, ifsc, upiId} |
| menucategories | restaurant (ref), name, sortOrder, isActive |
| menuitems | restaurant (ref), category (ref), name, description, price, imageUrl, isVeg, isAvailable, isBestseller, gstPct, sortOrder, deletedAt, variants[ {name, price} ], addonGroups[ {name, minSelect, maxSelect, addons[ {name, price, isAvailable} ]} ] |
| carts | user (ref, unique), restaurant (ref), items[ {menuItem, variantId, addons[], quantity, note} ] |
| orders | orderNo, customer (ref), restaurant (ref), rider (ref), status, addressSnapshot, items[ snapshot {menuItem, name, variantName, addons[{name, price}], unitPrice, quantity, lineTotal} ], pricing {subtotal, discount, deliveryFee, packagingFee, platformFee, taxes, total}, cashToCollect (integer paise, = pricing.total), cashCollectedAt (date, set on delivery), coupon (ref), couponCode, instructions, deliveryOtp, prepTimeMin, timeline[ {status, by, note, at} ], placedAt, acceptedAt, readyAt, pickedUpAt, deliveredAt, rejectedAt, rejectReason, cancelledAt, cancelledBy, cancelReason, payoutId (ref payouts, set when included in a restaurant payout) |
| riderprofiles | user (ref, unique), vehicleType [bike, scooter, cycle, car], vehicleNo, licenseNo, kycStatus [pending, approved, rejected, blocked], rejectReason, kycDocs[ {type, number, publicId, format, verified} ], isOnline, location Point (2dsphere), lastSeenAt, ratingSum, ratingAvg, ratingCount, cashInHand (integer paise), bank {holderName, accountNoEncrypted, ifsc, upiId} |
| deliveries | order (ref, unique), rider (ref), status [searching, assigned, reached_restaurant, picked_up, delivered, cancelled], offers[ {rider, offeredAt, expiresAt, response [pending, accepted, declined, expired]} ], searchStartedAt, reassignedAt (last admin restart), assignedAt, reachedRestaurantAt, pickedUpAt, deliveredAt, cancelledAt, alertedAt, distanceKm, earning (integer paise), payoutId (ref payouts, set when included in a rider payout) |
| coupons | code (unique), type [percent, flat], value, maxDiscount, minOrder, validFrom, validTo, usageLimit, perUserLimit, restaurant (nullable), isActive |
| banners | title, imageUrl, linkType [none, restaurant, coupon], linkTarget (restaurant id or coupon code), startsAt, endsAt, isActive, sortOrder |
| riderdeposits | rider (ref users), amount (integer paise), reference, note, recordedBy (ref users), at |
| reviews | order (ref, unique), customer, restaurant, rider (ref users, snapshot), restaurantRating, riderRating, comment, restaurantReply, restaurantReplyAt, isHidden, hiddenAt, hiddenBy |
| notifications | user (ref), type, title, body, data { orderId, restaurantId }, isRead, createdAt (TTL index deletes after 30 days) |
| payouts | partyType [restaurant, rider], party (ref), periodStart, periodEnd, gross, commission, taxes, net, status [pending, paid], reference, note, ordersCount, paidAt, createdBy |
| settings | key (unique), value (mixed). Section 9 lists the numeric settings editable through the admin API. |
| auditlogs | admin (ref users), action (e.g. settings.update), targetType, targetId (string ID, or platform for settings), details, at, timestamps. Sorted by at then _id descending. |
| otps | identifier (`phone:+91...` or `email:user@example.com`), channel [fixed, sms, email], otpHash, attempts, expiresAt (TTL index, auto-deleted) |
| otprequests | identifier, channel, ip, createdAt (TTL index after 1 hour; used for per-identifier/per-IP limits and the 60-second resend cooldown) |
| refreshtokens | user (ref), tokenHash, authMethod [fixed_otp, sms_otp, email_otp] (preserved across rotation), device, expiresAt (TTL index) |

**Design rules:** orders store **snapshots** (item names, prices, address copied at order time) so later menu edits never change old orders. Use soft delete (deletedAt) for menu items and restaurants. Embed small data that is always read together (variants, add-ons, hours, documents, timeline); use references for large or independent data (orders, reviews, payments).


## Required indexes

- restaurants: location: 2dsphere, and (status, isOpen). riderprofiles: location: 2dsphere, and (isOnline, kycStatus).
- orders: (createdAt desc, _id desc), (customer, createdAt desc), (restaurant, status, createdAt), (rider, status). users: phone unique sparse, email unique sparse. menuitems: (restaurant, category).
- reviews: order unique, (restaurant, isHidden, createdAt desc), (customer, createdAt desc), (rider, createdAt desc).
- notifications: (user, isRead, createdAt desc) and a TTL index on createdAt (30 days).
- otps: TTL index on expiresAt. otprequests: TTL index on createdAt (1 hour) and (identifier, createdAt), (ip, createdAt).
- refreshtokens: TTL index on expiresAt.


# 7. Order lifecycle

| Status | Set by | Next | Notes |
|---|---|---|---|
| PLACED | System | ACCEPTED / REJECTED / CANCELLED | Cash on delivery order. Restaurant notified in real time with `order:new`. Auto-reject after `acceptTimeoutMin` (default 3) by the 30-second sweep. Customer may cancel only while PLACED. |
| ACCEPTED | Restaurant | PREPARING | Restaurant sets prep time (`prepTimeMin`). |
| PREPARING | Restaurant | READY | Customer sees status. |
| READY | Restaurant | RIDER_ASSIGNED / PICKED_UP | Food ready for pickup. Rider assignment is Phase 6. |
| RIDER_ASSIGNED | System | PICKED_UP | Nearest online rider is offered the job, with timeout and fallback to next rider. (Phase 6) |
| PICKED_UP | Rider | DELIVERED | Live tracking starts. Pickup OTP optional. (Phase 6) |
| DELIVERED | Rider | (end) | Delivery OTP verified. Sets deliveredAt and cashCollectedAt (cash on delivery). |
| CANCELLED | Customer / Admin / System | (end) | Customer can cancel only while PLACED. Later cancellation needs admin. No refunds (COD only). |
| REJECTED | Restaurant / System | (end) | Reason required. The timeout sweep uses "Restaurant did not respond". |

- An admin may cancel from any nonterminal status, including PICKED_UP. The reason is stored on the order and its timeline entry has by = admin. Active delivery and offer recipients receive order:cancelled.
- Every status change writes a timeline entry (`{ status, by, note, at }`) and emits Socket.IO events to the customer, restaurant and admin rooms (`order:status`; `order:cancelled` additionally for cancellations).
- Only valid transitions are allowed, and only the right actor may make each move (restaurant, customer, rider, admin, system). Implemented in `modules/orders/stateMachine.js` with tests.
- The accept-timeout sweep uses an atomic `findOneAndUpdate` with the expected status, so running it twice never double-processes an order.
- **Development only:** `POST /api/v1/dev/orders/:id/advance` moves an order READY -> PICKED_UP -> DELIVERED so tracking can be tested before the rider app exists. It is blocked when `NODE_ENV=production` and refuses to run when a real rider is assigned.

## Rider assignment (Phase 6)

- Rider assignment is tracked with **order.rider** and a **deliveries** record - no new order statuses. The order keeps its status (ACCEPTED/PREPARING/READY) while a rider is assigned; it moves to PICKED_UP only when the rider confirms pickup (the order must be READY).
- Assignment starts as soon as the restaurant ACCEPTS the order (so the rider arrives about when the food is ready).
- The nearest approved, online rider with a fresh location (lastSeenAt within 2 minutes), within `riderSearchRadiusKm`, not on another delivery and not already offered this order gets an offer that expires after `riderOfferTimeoutSec`. If they decline or the offer expires, the next nearest rider is offered.
- A 15-second sweep expires old offers, retries assignment, and alerts the admin room if no rider is found for `riderAlertMin` minutes (the order is never auto-cancelled).
- Cancelling or rejecting an order cancels the delivery and frees the rider.
- The rider collects cash on delivery; on OTP-verified delivery the order becomes DELIVERED (deliveredAt + cashCollectedAt), the rider's earning is recorded and the order total is added to the rider's cashInHand.


# 8. Restaurant registration and approval flow

- **Step 1 - Account:** owner signs up with phone OTP and chooses role Restaurant.
- **Step 2 - Details:** restaurant name, cuisines, address with map pin, contact, photos, opening hours, veg-only flag.
- **Step 3 - Documents:** FSSAI licence (mandatory), GST number if registered, PAN, bank account (for payouts), signature of agreement, sample menu.
- **Step 4 - Submit:** status = PENDING. Restaurant sees a status screen and cannot take orders yet.
- **Step 5 - Admin review:** admin opens documents, verifies details, sets commission %, then Approves or Rejects with a reason. Email/SMS sent.
- **Step 6 - Go live:** after approval the owner adds menu items (at least one category and item) and switches the restaurant Open.
- **Rejected** restaurants can edit and resubmit. **Suspended** restaurants disappear from customer search immediately.


# 9. Business rules and pricing (configurable defaults)

These are **assumed starting values**. All of them must live in the **settings** collection and be editable in the Admin panel, never hard-coded. Owner should confirm them.

| Rule | Default |
|---|---|
| Commission | 20% of item subtotal per restaurant (admin can set per restaurant) |
| Delivery fee | Rs 25 for first 3 km, plus Rs 8 per extra km. Free above a configurable order value (optional) |
| Platform fee | Rs 5 per order |
| Packaging fee | Set by each restaurant (per order) |
| Taxes | GST on food, rate per item (default 5%). Fee GST handled per accounting advice |
| Service radius | 8 km from restaurant to customer |
| Minimum order | Rs 99 (per restaurant override allowed) |
| Restaurant accept timeout | 3 minutes, then auto-reject |
| Rider offer timeout | 30 seconds per rider, then next nearest rider |
| Rider earning | Rs 20 base + Rs 6 per km + bonuses (`riderBasePay` 2000 paise, `riderPerKm` 600 paise) |
| Rider search | `riderSearchRadiusKm` 5 km, offer timeout `riderOfferTimeoutSec` 30 s, admin alert after `riderAlertMin` 5 min |
| Cancellation | Customers can cancel while PLACED. Admins can cancel until the order reaches a terminal status. |
| Payout cycle | Weekly to restaurants and riders (bank/UPI), computed from delivered orders. Payout records are bookkeeping only - the admin pays people outside the app. |
| Rider cash | Riders keep the cash they collect (`cashInHand`). A recorded deposit lowers it and can never take it below zero. |
| Cash on Delivery | The only payment method for now. Customer pays cash to the rider; no gateway and no refunds. |


### Admin settings and dashboard (Phase 7 Part A)

PUT /admin/settings accepts a nonempty subset of these keys. GET returns their effective values, including defaults for missing records. The transaction records the supplied keys with oldValues and newValues. Fee changes apply to the next quote and order. Existing order snapshots keep their recorded amounts. A positive restaurant minimum overrides the platform minimum.

| Editable keys | Inclusive range |
|---|---|
| serviceRadiusKm, riderSearchRadiusKm | 0.1 to 100 km |
| minOrder | 0 to 1,000,000 paise |
| defaultCommissionPct | 0 to 50% |
| deliveryFeeBaseKm | 0 to 100 km |
| platformFee, deliveryFeeBase, deliveryFeePerExtraKm, riderBasePay, riderPerKm | 0 to 100,000 paise each |
| acceptTimeoutMin, riderAlertMin | 1 to 120 whole minutes |
| riderOfferTimeoutSec | 1 to 600 whole seconds |
| reviewWindowDays | 1 to 90 whole days (how long a customer can rate a delivered order) |

Dashboard range metrics use order creation time and current order status. GMV sums delivered totals and average order value divides GMV by delivered count, rounded to whole paise (zero for no deliveries). Date-only bounds include the whole India Standard Time day. An omitted bound is open. Orders today and seven daily buckets always end on the current IST day. Active restaurants are approved, including those currently closed. Rider and restaurant counts reflect current state.

## Bill formula

```
subtotal    = sum(item price x qty, including variant and add-ons)
discount    = coupon discount (capped by max_discount)
taxes       = GST on (subtotal - discount) + GST on fees where applicable
total       = subtotal - discount + delivery_fee + packaging_fee + platform_fee + taxes
restaurant_payout = net of a payout record:
  gross      = sum(subtotal - discount) of delivered orders
  commission = round(gross x restaurant.commissionPct / 100)
  net        = gross - commission
rider_payout  = sum(delivery earning) = riderBasePay + riderPerKm x distanceKm per delivery
RULE: the server recalculates everything. Never trust prices sent by the app.
```

A delivered order or delivery joins at most one payout (`payoutId`). Generating payouts again for the same period finds nothing new, so nothing is paid twice. Coupon discounts are treated as restaurant-funded (the simplest option until the funder is tracked).


## India compliance checklist (confirm with a CA / lawyer before launch)

- FSSAI licence number of every restaurant stored and shown on the restaurant page and invoice.
- GST registration for Eatly as an e-commerce operator, GST-compliant invoices.
- Razorpay business KYC; marketplace payouts to restaurants may need Razorpay Route or a nodal-style setup.
- Privacy Policy, Terms of Service, Refund and Cancellation policy, Restaurant partner agreement, Rider agreement.
- Consent and data handling aligned with India's DPDP Act 2023. Store KYC documents privately and encrypted.
- SMS sender registration (DLT) for OTP messages in India; app store policies for Play Store and App Store.


# 10. API reference (base path /api/v1)

Response envelope for every endpoint: **{ success, data, error: { code, message }, meta }**. Lists use pagination (page, limit). Auth header: Bearer access token. Access tokens carry only `sub` (userId) and `authMethod` (`fixed_otp | email_otp | sms_otp`); the user is loaded fresh from the database on every request. Everyone is a customer first — restaurant and rider are capabilities derived from data (returned by `/users/me` and `/auth/me` as `capabilities: { isAdmin, isSuperAdmin, restaurant: {id,name,status}|null, rider: {status}|null }`), and registration creates those documents without changing the account. Role column: C = any signed-in account (customer routes), R = restaurant capability, D = rider capability, A = admin with an acceptable authMethod (fixed_otp is rejected in demo/production; allowed only in plain local development).

| Method | Path | Role | Purpose |
|---|---|---|---|
| POST | /auth/otp/request | Public | Send OTP for { phone } or { email } (exactly one; rate limited per identifier and IP, 60 s cooldown) |
| POST | /auth/otp/verify | Public | Verify OTP, return access and refresh tokens plus derived capabilities (creates the user on first success; client-sent role/admin fields are ignored) |
| POST | /auth/demo-login | Public (DEMO_MODE only) | One-click login as a seeded plain-customer demo account by persona { customer, restaurant-owner, rider } (`@demo.eatly.test`); never an admin; 404 when demo mode is off |
| GET | /auth/me | Any | Signed-in user with freshly derived capabilities (same shape as /users/me) |
| POST | /auth/refresh | Public | Rotate refresh token |
| POST | /auth/logout | Any | Revoke refresh token |
| GET | /config | Public | Public client config: enabled login modes (`phoneOtpMode`, `emailOtpMode`), demo mode and public demo OTP (dev/demo only); never secrets |
| GET / PATCH | /users/me | Any | Get and update profile (name/avatar/FCM only — identifiers are OTP-verified below) |
| POST | /users/me/identifiers/otp/request | Any | Send an OTP to a new { phone } or { email } to add to the signed-in account (exactly one) |
| POST | /users/me/identifiers/otp/verify | Any | Verify the OTP and save the identifier (409 `PHONE_IN_USE`/`EMAIL_IN_USE` when taken) |
| POST | /users/me/accept-terms | Any | Record the accepted Terms/Privacy version |
| POST | /users/me/delete-request | Any | Request account deletion for an admin to review |
| CRUD | /users/me/addresses | C | Manage saved addresses |
| GET | /geocode/search?q and /geocode/reverse?lat&lng | Public | Address search/reverse proxy (cached, rate limited, provider from env) |
| GET | /restaurants?lat&lng&q&cuisine&veg&sort&page | C | Nearby restaurants with filters |
| GET | /restaurants/:id | C | Restaurant details (isFavorite included when logged in) |
| GET | /restaurants/:id/menu | C | Categories and items with variants and add-ons |
| GET | /restaurants/:id/reviews?page&limit | Public | Public reviews, newest first, hidden excluded, masked customer names |
| GET | /search?q&lat&lng&type | C | Search restaurants and dishes (type: all / restaurants / dishes) |
| POST | /restaurant-portal/register | C | Create restaurant (PENDING) for the signed-in account (capability, never a role change; one restaurant per owner for now) |
| POST | /restaurant-portal/documents | R | Upload and attach documents |
| GET / PATCH | /restaurant-portal/me | R | Own restaurant, status, open/close toggle |
| CRUD | /restaurant-portal/menu/categories | R | Manage categories |
| CRUD | /restaurant-portal/menu/items | R | Manage items, variants, add-ons, stock toggle |
| PUT | /restaurant-portal/hours | R | Weekly timings |
| GET | /restaurant-portal/orders?status&from&to&page&limit | R | List own orders (meta includes acceptTimeoutMin) |
| GET | /restaurant-portal/orders/:id | R | Own order details |
| POST | /restaurant-portal/orders/:id/accept / reject / preparing / ready | R | Order actions (accept takes prepTimeMin, reject takes reason) |
| GET | /restaurant-portal/earnings | R | Sales, commission, payouts |
| GET | /restaurant-portal/reviews | R | Own reviews with average and count |
| POST | /restaurant-portal/reviews/:id/reply | R | Reply to review (editable, own restaurant only) |
| GET / POST / PATCH / DELETE | /cart | C | View, add, update, clear cart |
| POST | /coupons/validate | C | Validate coupon against cart |
| POST | /orders/quote | C | Server-calculated bill breakdown |
| POST | /orders | C | Place a cash-on-delivery order (starts at PLACED) |
| GET | /orders and /orders/:id | C | History and details with timeline |
| POST | /orders/:id/cancel | C | Cancel (rules in Section 9) |
| POST | /dev/orders/:id/advance | DEV | Simulate READY -> PICKED_UP -> DELIVERED (blocked in production) |
| POST | /orders/:id/review | C | Submit ratings (delivered order, once, within reviewWindowDays) |
| POST | /orders/:id/reorder | C | Rebuild the cart from an old order at current menu prices (replace=true to swap restaurants) |
| GET | /orders/:id/invoice | C / R / A | Structured invoice for a delivered order (owning customer, that restaurant owner or admin) |
| GET | /orders/:id/track | C | Status and rider live location |
| GET | /favorites?lat&lng | C | Saved restaurants that are still approved |
| POST / DELETE | /favorites/:restaurantId | C | Toggle favourite (idempotent) |
| GET | /notifications?page&unread | Any | Own notifications, newest first (auto-deleted after 30 days) |
| GET | /notifications/unread-count | Any | Unread badge count |
| PATCH | /notifications/:id/read | Any | Mark one of my notifications read |
| POST | /notifications/read-all | Any | Mark all my notifications read |
| POST | /rider/register and /rider/kyc | C | Rider application and private KYC documents (resubmit allowed; creates the rider capability, never a role change) |
| GET | /rider/me | D | Own profile and KYC status |
| PATCH | /rider/status | D | Go online / offline (approved riders only) |
| POST | /rider/location | D | Location ping (also via socket `rider:location`, rate limited) |
| GET | /rider/offers and POST /rider/offers/:id/accept / decline | D | Delivery offers |
| GET | /rider/deliveries/active and /rider/deliveries?status&page | D | Active delivery and history |
| POST | /rider/deliveries/:id/reached / picked-up / delivered | D | Delivery steps (delivered needs OTP) |
| GET | /rider/earnings | D | Today / week / all-time earnings, cash in hand, delivery list |
| GET | /admin/dashboard | A | KPIs |
| GET / POST | /admin/admins | A (POST super-admin only) | List admins + pending invites; invite by email (7-day, single-use, consumed on real email OTP login) |
| DELETE | /admin/admins/:userId | Super admin | Remove admin access (cannot remove the super admin or yourself) |
| DELETE | /admin/admin-invites/:inviteId | Super admin | Cancel a pending invite |
| GET / PATCH | /admin/restaurants, /admin/restaurants/:id and /admin/restaurants/:id/approve, reject, suspend, unsuspend, commission | A | Search name with q, filter status, paginate. Unsuspending restores approval and leaves the restaurant closed. |
| GET / PATCH | /admin/riders and /admin/riders/:id/approve / reject / block | A | Rider moderation |
| GET | /admin/orders, /admin/orders/:id | A | Filter by status, restaurant ID, rider user ID, exact customerPhone, orderNo, from and to. Detail includes items and timeline. |
| POST | /admin/orders/:id/cancel, /admin/orders/:id/reassign-rider | A | Cancel requires reason. Reassign works on active orders before pickup. Optional riderId (profile or user ID) prioritizes an approved, online, available rider regardless of distance or GPS age. Automatic selection uses normal eligibility rules. A busy or ineligible preferred rider returns 409 and preserves the prior assignment. |
| GET / PATCH | /admin/users, /admin/users/:id/block, /admin/users/:id/unblock | A | Filter by role and literal name, phone or email search (q). Blocking disconnects sockets and invalidates access on subsequent authenticated requests. Admin accounts are protected. |
| GET | /admin/audit-logs | A | Filters admin, action, targetType, targetId, from, to. All admin list endpoints accept page and limit. |
| CRUD | /admin/coupons | A | Codes stored uppercase, unique. List includes usedCount. Delete removes an unused coupon; a used coupon is deactivated instead. |
| CRUD | /admin/banners | A | Upload the image with POST /uploads/image first. linkType none, restaurant or coupon. GET /home returns active, in-date banners ordered by sortOrder. |
| POST | /admin/riders/:id/cash-deposit and GET /admin/riders/:id/cash-ledger | A | Deposit lowers cash in hand (never below zero). Ledger lists cash collected per delivery and all deposits. |
| GET / PUT | /admin/settings | A | Read effective settings or update selected keys within Section 9 bounds. Every successful admin write commits with its audit entry. |
| POST | /admin/payouts/generate | A | One pending payout per restaurant or rider for delivered orders/deliveries in the period. Safe to repeat. |
| GET / PATCH | /admin/payouts, /admin/payouts/:id and /admin/payouts/:id/mark-paid | A | Filters partyType, status, party, period range; ?format=csv. Detail lists included orders. Mark-paid sets reference, note and paidAt once. |
| GET | /admin/reports/sales, /admin/reports/cancellations, /admin/reports/riders | A | Sales by day or restaurant, cancellations by reason and by who, rider deliveries/earnings/cash. All accept ?format=csv. |
| GET | /admin/reviews?restaurant&rating&hidden&page&limit | A | Review moderation list |
| PATCH | /admin/reviews/:id/hide, /admin/reviews/:id/unhide | A | Hide/restore a review; adjusts rating aggregates and writes an audit entry |
| GET | /admin/account-deletions | A | Users who requested account deletion (handled manually for legal retention) |
| GET | /admin/admins | A | Admin team: list admins (with Super admin badge) and pending invites (read-only for non-super admins) |
| POST | /admin/admins | Super admin | Invite an admin by { email } (7-day invite; consumed once after a real emailed OTP login). Audited. |
| DELETE | /admin/admins/:userId | Super admin | Remove admin access (cannot remove a super admin or yourself). Audited; takes effect on the next request. |
| DELETE | /admin/admin-invites/:id | Super admin | Cancel a pending invite. Audited. |


## Realtime (Socket.IO) events

The Socket.IO server runs on the same HTTP server as the API. Every connection must send a valid JWT access token (`auth: { token }`). On connect a user joins `user:{userId}`; restaurant owners/staff join `restaurant:{restaurantId}`; admins join `admin`. A customer can join `order:{orderId}` only for their own order (`order:join`).

| Event | Direction | Payload / use |
|---|---|---|
| order:new | server to restaurant room | { orderId, orderNo, status, at } - plays the alert sound on the restaurant board |
| order:status | server to customer, restaurant, admin and order rooms | { orderId, status, at } (includes rider { name, phone, vehicleType, vehicleNo } when a rider is assigned) |
| order:cancelled | server to customer, restaurant, admin and order rooms, plus affected riders on admin cancellation | { orderId, status: 'CANCELLED', reason, at } |
| order:join / order:leave | customer to server | Join/leave order:{orderId} (own orders only) |
| rider:offer | server to rider room | { deliveryId, orderId, restaurantName, pickupAddress, dropAddress, distanceKm, earning, expiresAt } |
| rider:assignment-ended | server to the previously assigned or offered rider | { orderId, deliveryId } after admin reassignment |
| rider:delivery-assigned | server to rider room | { deliveryId, orderId } after accepting an offer |
| rider:location | rider to server | { lat, lng, heading } - updates the rider profile and is forwarded to the order customer |
| order:rider-location | server to the order customer | { orderId, lat, lng, heading, at } - only for that order's customer |
| notification:new | server to user:{userId} | { id, type, title, body, data, isRead, createdAt } - updates the in-app bell badge |
| admin:rider-alert | server to admin room | { orderId, deliveryId, at } when no rider was found for riderAlertMin |


# 11. Screens list

| App | Screens |
|---|---|
| Customer app | Splash, Onboarding, Login (OTP), Location picker, Home, Search, Restaurant list with filters, Restaurant detail and menu, Item customise sheet, Cart, Checkout and payment, Order placed, Live tracking, Orders list, Order detail, Profile, Addresses, Favourites, Coupons, Help, Ratings |
| Rider app | Login, Registration and KYC, Pending approval, Home (online toggle), Offer pop-up, Active delivery (pickup then drop), OTP entry, Earnings, Order history, Profile |
| Restaurant web | Login, Registration wizard, Documents, Approval status, Live orders board, Order history, Menu manager, Item editor, Timings, Offers, Earnings and payouts, Reviews, Settings |
| Admin web | Login, Dashboard, Restaurants (pending / active), Restaurant review, Riders, Customers, Orders, Order detail, Coupons, Banners, Zones, Settings, Payouts, Reports, Support |

**Layouts and routes (UI redesign):** one design system (Tailwind tokens in `client/tailwind.config.js`: warm red-orange brand, ink greys, 16px cards, soft shadows; reusable primitives in `client/src/components/ui/`). Separate shells per area: customer site (`CustomerShell` - sticky header with one search per page: mobile search under the location row on Home only, desktop navbar search on browse pages only; location only on Home and the restaurants list; simple back/title headers on every other page; bottom tabs Home/Orders/Cart/Profile; no area pill; footer with the only partner/rider links) at `/`; restaurant partner marketing at `/partner` and dashboard shell (`PartnerShell`, sidebar) at `/restaurant/*` (register wizard at `/partner/register` and `/restaurant/register`); rider marketing at `/ride` and app shell (`RiderShell`, bottom tabs) at `/rider/*` (apply at `/ride/register` and `/rider/register`); admin shell at `/admin/*`. One account can act in several areas: `/users/me` returns `areas` (customer/rider/restaurant derived from role + rider/restaurant profiles; admins separate), the "Switch to" menu in the partner/rider/admin shells shows only accessible areas plus "Work with Eatly" links (the customer desktop avatar menu has only Profile, Orders and Log out), and approved riders/owners can order as customers (`requireCustomerArea` server guard). Partner/rider signup prompts never appear on customer pages: only the footer and the customer Profile page ("Work with Eatly") link to them. The customer Profile at `/profile` is an account hub: avatar (camera upload) + name + verified phone/email in an edit sheet, menu list, Work with Eatly capability cards (restaurant/rider/admin only when present), legal links, and log out with confirmation.


# 12. Development roadmap

Work in this order. Tick items in docs/PROGRESS.md, not here. Each phase ends with something that runs and can be demoed.

| Phase | Goal | Deliverables |
|---|---|---|
| 0. Setup | Foundation | GitHub repo, server (Express + Mongoose connected to Atlas, /health route), client (Vite + React + Tailwind + Router), .env.example files, README with run steps, AGENTS.md, docs folder, seed script skeleton |
| 1. Auth and users | People can log in | OTP request/verify (fixed OTP in dev), JWT + refresh, role middleware, profile, saved addresses, rate limiting, login screens |
| 2. Restaurant onboarding | Restaurants can register | Registration wizard, document upload to Cloudinary, admin approve/reject (API + minimal admin screen), menu CRUD, hours, open/close |
| 3. Customer discovery | Customers can browse | Location picker, home feed, nearby search (2dsphere), filters, restaurant page and menu, mobile-first design |
| 4. Cart, checkout, payments | Customers can order | Cart, server-side quote, coupons, place cash-on-delivery order |
| 5. Order flow | Restaurants can fulfil | Restaurant live orders board with sound, accept/reject/prepare/ready, status machine, Socket.IO, timeout sweeps, customer tracking page |
| 6. Delivery | Riders can deliver | Rider area, KYC and approval, assignment (nearest online rider), live location, delivery OTP, earnings |
| 7. Admin panel | Team can operate | Dashboard, order control, refunds, settings, coupons, banners, zones, payouts, reports |
| 8. Engagement | Retention features | Reviews and ratings, favourites, reorder, web push notifications, invoices (PDF) |
| 9. Launch | Production ready | Deploy (Atlas + Render/Railway + Vercel/Netlify), security review, tests, error monitoring (Sentry), Atlas backups, legal pages, pilot in one city |
| Later | Growth | React Native (Expo) apps on the same API, Eatly Gold, wallet and referrals, scheduled and group orders, dine-in, grocery, restaurant ads, multi-city, Redis if scaling |


# 13. Rules every AI must follow

- **Read first:** this document, then docs/PROGRESS.md, then look at the actual repo. Trust the code over the log if they differ, and report the difference.
- **Do not change locked decisions** (stack, schema, API conventions) without the owner's approval and a new entry in the Decisions Log. **Do not add** Docker, TypeScript, Redis, microservices or new frameworks.
- **One task at a time.** Work on the next unchecked roadmap item. Do not rewrite finished modules or reformat unrelated files.
- **Code style:** JavaScript ES modules (import/export), async/await, one asyncHandler wrapper for routes. Keep the layering: routes, then controller (thin), then service (all business logic), then model.
- **Money in integer paise.** Times in UTC. Never use floats for money. GeoJSON order is [longitude, latitude].
- **Server is the source of truth** for prices, totals, discounts and order status. Never trust client-sent amounts.
- **Security:** validate every input with Zod, auth and role middleware on every protected route, rate limit OTP and login, hash OTPs, helmet, CORS limited to CLIENT_URL, express-mongo-sanitize, never log secrets, encrypt bank account numbers, KYC documents private.
- **Identity:** phone and email are both optional login identifiers (at least one required, each unique when present). Never assume a user has a phone number - use `user.phone || user.email` in messages and fallbacks.
- **Auth model (customer-first):** everyone is a customer first. There is no role selection at login/signup and the server ignores any role/admin/capability fields sent by clients. Restaurant ownership and rider status are capabilities derived from documents (`/users/me` returns them fresh on every call); registering a restaurant or applying as a rider creates those documents without changing the account, and owners/riders can still order with the same login. Admin is a server-set platform flag only: the super admin is the account whose verified email matches `SUPER_ADMIN_EMAIL` (optional `SUPER_ADMIN_PHONE`), other admins come from super-admin email invites, and every one of them needs a real verified login (`authMethod` `email_otp`/`sms_otp`; `fixed_otp` sessions are rejected by admin routes and the admin socket room except in plain local development). Access tokens carry only userId + authMethod.
- **OTP delivery:** phone and email login are independent: `PHONE_OTP_MODE` is `fixed | sms | off`, `EMAIL_OTP_MODE` is `smtp | off` (the old `OTP_CHANNEL` was removed; startup errors clearly if it is still set). The login screen shows a tab per enabled mode. A fixed phone OTP (`DEV_FIXED_OTP` in development, `DEMO_OTP` in demo mode) is refused in production unless `DEMO_MODE=true` **and** the database name equals `DEMO_DB_NAME` (which also enables the one-click `POST /auth/demo-login` for seeded `@demo.eatly.test` accounts — never enable demo mode with real data). SMS goes through MSG91; email through `src/services/mail.service.js` (Nodemailer) behind `sendOtpEmail(to, otp)` so the provider can be swapped. OTPs are always hashed, 5-minute expiry, 5 attempts, limited per identifier and per IP, with a 60-second resend cooldown. Adding/changing a phone or email on a profile requires OTP verification (`POST /users/me/identifiers/otp/request|verify`) and uniqueness — never accept identifiers through the plain profile PATCH. There is no public admin signup and no admin demo login: the super admin is the verified `SUPER_ADMIN_EMAIL` account (or `npm run create-admin` bootstrap), and other admins come from super-admin email invites (Admin -> Team).
- **Payments:** cash on delivery only for now (no gateway, no refunds). If a gateway is added later, verify its signatures and make webhooks idempotent (track processedEventIds).
- **Tests** are required for: price calculation, coupon rules, order state transitions, payment webhook, auth and role middleware.
- **Mongoose changes:** update Section 6 first. Never make destructive changes to existing data without a one-off migration script and the owner's OK.
- **Git:** small commits with clear messages (feat:, fix:, chore:). Never commit .env or keys. Keep both .env.example files current.
- **Beginner-friendly help:** the owner is new to DevOps. Give exact commands, explain errors in plain words, and say which terminal or folder to run them in.
- **Be honest:** if something is not finished or not tested, say so in the progress log. Do not mark items done unless they run.
- **Finish every session** by updating docs/PROGRESS.md (template in Section 14).


# 14. Progress log and handoff template

The live version of this table is **docs/PROGRESS.md**. Copy the template below into that file. Each AI appends a new session entry at the end of its work.


## Phase checklist (copy into PROGRESS.md)

```
[ ] Phase 0  Setup          [ ] Phase 5  Order flow
[ ] Phase 1  Auth & users   [ ] Phase 6  Delivery
[ ] Phase 2  Restaurant     [ ] Phase 7  Admin panel
[ ] Phase 3  Discovery      [ ] Phase 8  Engagement
[ ] Phase 4  Cart/payments  [ ] Phase 9  Launch
```


## Session entry format

```
## Session N - YYYY-MM-DD - <AI / model used>
Done:         <bullet list with file paths>
In progress:  <what is half-done and its exact state>
Deviations:   <anything different from the Master Reference, and why>
Bugs / TODO:  <known problems>
How to run:   <commands, new env vars, migrations to apply>
NEXT STEP:    <the single most important next task>
```


## Log

| # | Date | AI / tool | Summary | Next step |
|---|---|---|---|---|
| 0 | 15 Oct 2026 | Owner + Claude | Master reference written. No code yet. | Phase 0: scaffold server and client |
| 1 |  |  |  |  |
| 2 |  |  |  |  |
| 3 |  |  |  |  |
| 4 |  |  |  |  |


# 15. Testing and quality gates

- Every phase must pass: server starts, client builds (npm run build), lint, tests, and a manual demo of the phase goal.
- **Seed script** (npm run seed) creates: 1 admin, 3 approved restaurants with menus near the launch city, 2 customers, 2 riders, sample coupons. Any AI can run it to test quickly.
- **Dev mode:** OTP is always **123456** (DEV_FIXED_OTP). This must be impossible in production (check NODE_ENV).
- Tests use **mongodb-memory-server**, so no database install is needed to run them.
- Keep Swagger docs at /api-docs in sync with the API.


# 16. Prompts to copy and paste


## Master prompt (start of every new AI session)

> You are a senior full-stack engineer joining an in-progress project called **EATLY**, a food ordering and delivery marketplace for India (like Zomato and Swiggy) with four actors: customers, restaurants, delivery partners and admins. The stack is **MERN** (MongoDB Atlas + Mongoose, Express, React with Vite and Tailwind, Node 20), JavaScript only, **no Docker**. The owner is a beginner, so give exact commands and plain explanations. Before writing any code: (1) read docs/EATLY_MASTER_REFERENCE (the full spec), (2) read docs/PROGRESS.md to see what is already built, (3) inspect the repository and confirm the real state matches the log. Follow the locked stack, database schema, API conventions and coding rules exactly. Do not redesign or rewrite finished work. Continue with the NEXT STEP in PROGRESS.md unless I say otherwise. Work in small steps, run the code and tests, and commit often. If anything in the spec conflicts with the code, tell me before changing either. At the end of the session, update docs/PROGRESS.md.


## Handoff prompt (when an AI is about to hit its limit)

> Handoff time. Write a summary for the next AI and append it to docs/PROGRESS.md using the session entry format: what is completed (with file paths), what is in progress and its exact state, any deviations from the Master Reference, known bugs and TODOs, the commands to run, new environment variables, and the single most important next step. Then give me the exact git commands to commit and push.


## Phase 0 starter prompt (use this first)

> Read docs/EATLY_MASTER_REFERENCE and complete **Phase 0 only**: create the server/ folder (Express, Mongoose connected to MongoDB Atlas via MONGODB_URI, /api/v1/health route, helmet, cors, error middleware, nodemon dev script, folder layout from Section 4) and the client/ folder (Vite + React + Tailwind + React Router with empty customer, restaurant, rider and admin areas). Add .env.example files, .gitignore, a README with run steps, and AGENTS.md. Run both and show me they work, then write the first entry in docs/PROGRESS.md.


## AGENTS.md template (put in repo root)

```
# Eatly - agent instructions
Eatly is a Zomato/Swiggy-style food delivery marketplace (India).
Always read first: docs/EATLY_MASTER_REFERENCE.md and docs/PROGRESS.md.
Stack is locked: MERN. server/ = Node 20 + Express + Mongoose (MongoDB
Atlas). client/ = React + Vite + Tailwind (PWA). Socket.IO, Razorpay.
JavaScript ES modules only. NO Docker, NO TypeScript, NO Redis (for now).
Rules: money in integer paise; GeoJSON [lng, lat]; server computes all
prices; validate input with Zod; auth + role middleware on every
protected route; idempotent payment webhooks; small commits; never
commit secrets. Owner is a beginner: give exact commands.
Before finishing any session: update docs/PROGRESS.md (what was done,
files, how to run, bugs, NEXT STEP).
```


# 17. Decisions log and open questions


## Decisions made

| Date | Decision | By |
|---|---|---|
| 15 Oct 2026 | Product name: Eatly. Marketplace model with self-registering restaurants. | Owner |
| 15 Oct 2026 | v1.0 proposed NestJS + PostgreSQL + Docker + React Native. **Superseded by v1.1.** | Claude |
| 15 Oct 2026 | **Stack changed to MERN** (MongoDB Atlas, Express, React + Vite, Node). **No Docker.** JavaScript only. | Owner |
| 15 Oct 2026 | Customer and rider apps are React PWAs first. Native apps (React Native) later, using the same API. | Claude (owner to confirm) |
| 15 Oct 2026 | No Redis in MVP. Use cron sweeps and MongoDB TTL indexes. | Claude |
| 15 Oct 2026 | India-first: INR, UPI, GST, FSSAI. | Assumed |
| 18 Oct 2026 | **Maps for the MVP use free Leaflet + OpenStreetMap** (Nominatim for address search, OSM tile server) instead of Google Maps, in the customer location picker. No API key needed. Google Maps can replace it later (Section 3 already lists Leaflet as the free alternative). | Owner (requested Phase 3 with Leaflet/OSM) |
| 5 Dec 2026 | **Payments removed for now: cash on delivery only.** No payment gateway, no online payments, no refunds. Order statuses PAYMENT_PENDING and PAYMENT_FAILED deleted (orders start at PLACED). The payments collection, payments module and `razorpay` dependency were removed. Orders store `cashToCollect` (= total) and `cashCollectedAt`. | Owner |
| 8 Dec 2026 | **Everyone is a customer first. Restaurant and rider are capabilities. Admin only via SUPER_ADMIN_EMAIL plus invites, real verified login only.** Stored roles restaurant_owner/rider removed (`npm run migrate-roles` converts legacy users); no role choice or admin option anywhere in login/signup/demo; server ignores client-sent role/admin fields. Super admin = verified `SUPER_ADMIN_EMAIL` (optional phone); the super admin invites other admins by email (7-day, single-use, consumed on real email OTP) and manages them from Admin -> Team. `fixed_otp` sessions cannot use admin APIs or the admin socket room outside plain local development. | Owner (requested redesign) |
|  |  |  |


## Open questions for the owner

- Which **city** will you launch in first? (Affects service radius, zones and restaurant onboarding.)
- Is a **website that installs like an app (PWA)** acceptable for launch, or must customers get a Play Store / App Store app from day one?
- Own delivery fleet, third-party riders, or restaurants deliver themselves at first?
- Allow **Cash on Delivery** from day one?
- Languages: English only, or Hindi and Gujarati as well?
- Brand: logo, colours, domain name (e.g. eatly.in) and support email/phone.
- Budget for Google Maps, SMS (MSG91) and Razorpay fees. Use free Leaflet + OpenStreetMap maps for the MVP?
- Commission and fee values in Section 9: confirm or change.

*End of document. Keep this file safe and share it with every AI assistant at the start of each session.*
