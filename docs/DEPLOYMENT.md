# Deploying Eatly (for the owner)

This guide takes you from "works on my laptop" to a live API and website. You need no
Docker. Read it top to bottom once, then follow it step by step.

**What gets deployed**

| Piece | Service (free tier is fine to start) | What it is |
|---|---|---|
| Database | MongoDB Atlas (M0) | All data |
| API | Render or Railway | `server/` - Express + Socket.IO |
| Website | Vercel or Netlify | `client/` - React PWA |
| Images | Cloudinary | Menu images + private KYC documents |
| SMS | MSG91 | OTP messages (India needs DLT registration) |
| Errors (optional) | Sentry | Crash reports with personal data scrubbed |

> **One API instance only.** Socket.IO rooms, rate limits and the cron sweeps live in the API's
> memory. If you run two copies, customers connected to copy A miss events from copy B, rate limits
> count separately, and both copies run the sweeps. Keep **one** instance (no autoscaling, no
> multiple replicas) until Redis is added.

---

## 1. Before you start

- The code pushed to GitHub (your whole `Eatly_master` repository).
- A MongoDB Atlas account and cluster.
- A Cloudinary account (free).
- An MSG91 account with a DLT-registered OTP template (India).
- Accounts at Render/Railway and Vercel/Netlify.
- Node.js 20+ installed on your computer.

---

## 2. MongoDB Atlas

1. Create a free **M0** cluster (Mumbai region is closest for India).
2. **Database Access** → create a user with a strong password.
3. **Network Access** → add your current IP for local work. For the deployed API add
   `0.0.0.0/0` **only while testing**; later restrict it to your API host's IPs.
4. **Connect → Drivers** → copy the connection string:
   `mongodb+srv://USER:PASSWORD@cluster.mongodb.net/eatly?retryWrites=true&w=majority`
   Replace the password. If it contains `@ : / ? #`, URL-encode it (for example `@` becomes `%40`).

---

## 3. Secrets and the local production trial

Strong secrets (run this twice and use different values):

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Copy the server env template and fill it in:

```powershell
cd server
copy .env.example .env
```

Production values are validated at startup with Zod. With `NODE_ENV=production` the API **refuses
to start** when any of these is wrong:

- `MONGODB_URI` is missing
- `JWT_SECRET` or `JWT_REFRESH_SECRET` is shorter than 32 characters (or they are equal)
- `CLIENT_URL` is missing, not a URL, or points at localhost
- `DEV_FIXED_OTP` is set (even to `123456`), unless `DEMO_MODE=true`
- `PHONE_OTP_MODE` is `fixed` (or unset) - it must be `sms`, `off`, or a demo database (see below)
- `OTP_CHANNEL` is still set - it was removed; use `PHONE_OTP_MODE` + `EMAIL_OTP_MODE` (startup fails with a clear message)
- the keys for an enabled mode are missing: `MSG91_AUTH_KEY` + `MSG91_TEMPLATE_ID` for `PHONE_OTP_MODE=sms`, or `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` for `EMAIL_OTP_MODE=smtp`
- both login modes are `off`, or `PHONE_OTP_MODE=fixed` without the demo exception (`DEMO_MODE=true` **and** the `MONGODB_URI` database name equals `DEMO_DB_NAME`)
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` is missing
- `SUPER_ADMIN_EMAIL` is missing or not a valid email (the platform owner; required in production)

You can try it safely:

```powershell
cd server
$env:NODE_ENV="production"
node src/server.js
# Read the [config] lines, then close with Ctrl+C.
Remove-Item Env:NODE_ENV
```

---

## 4. Environment variables

### server/.env (API)

| Variable | Required in production | Meaning |
|---|---|---|
| `PORT` | host sets it | API port (Render/Railway give one) |
| `NODE_ENV` | yes | Must be `production` on the live API |
| `CLIENT_URL` | yes | Exact website origin, e.g. `https://eatly.vercel.app` (no trailing slash). CORS and Socket.IO use it. |
| `TRUST_PROXY` | yes (`1`) | One proxy hop in front of the API (Render/Railway/Nginx) so rate limits see the real IP |
| `ENABLE_API_DOCS` | no | `/api-docs`; defaults to on in dev, off in production |
| `MONGODB_URI` | yes | Atlas connection string |
| `JWT_SECRET`, `JWT_REFRESH_SECRET` | yes | 32+ random characters, different from each other |
| `DEV_FIXED_OTP` | **must be unset** | Development fixed OTP only |
| `JWT_ACCESS_TTL`, `JWT_REFRESH_TTL_DAYS` | no | Defaults `15m`, `30` days |
| `OTP_TTL_MINUTES`, `OTP_MAX_ATTEMPTS` | no | Defaults 5 minutes, 5 attempts |
| `OTP_PHONE_HOURLY_LIMIT`, `OTP_IP_HOURLY_LIMIT`, `OTP_EMAIL_HOURLY_LIMIT` | no | Defaults 5 per phone/email, 20 per IP per hour |
| `OTP_RESEND_COOLDOWN_SEC` | no | Seconds before a code can be resent (default 60) |
| `PHONE_OTP_MODE` | yes | `fixed` \| `sms` \| `off` — in production `fixed` only for the demo database (below) |
| `EMAIL_OTP_MODE` | no | `smtp` \| `off` (default `off`) |
| `MAIL_PROVIDER` | no | `smtp` (default) \| `brevo` — Brevo is the HTTPS provider for hosts that block SMTP |
| `BREVO_API_KEY`, `MAIL_FROM_EMAIL`, `MAIL_FROM_NAME` | for `MAIL_PROVIDER=brevo` | Brevo API key and verified sender identity (section 9b) |
| `MAIL_TIMEOUT_MS` | no | Brevo request timeout, default 10000 ms |
| `DEMO_OTP`, `DEMO_DB_NAME` | demo only | Fixed demo code and the database name it is allowed on |
| `SUPER_ADMIN_EMAIL` | yes | Owner email: signing in with this verified email makes that account super admin |
| `SUPER_ADMIN_PHONE` | no | Optional phone alternative for the super admin identity |
| `DEMO_MODE` | **must be `false`/unset for a real launch** | Public portfolio demo only: one-click demo logins + fixed OTP allowed in production (section 9c) |
| `MSG91_AUTH_KEY`, `MSG91_TEMPLATE_ID`, `MSG91_SENDER_ID` | for `PHONE_OTP_MODE=sms` | SMS OTP |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | for `EMAIL_OTP_MODE=smtp` with `MAIL_PROVIDER=smtp` | Email OTP over SMTP (see section 9b) |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | yes | Images and private KYC documents |
| `BANK_ENCRYPTION_KEY` | recommended | Encrypts bank account numbers (falls back to `JWT_SECRET`) |
| `MAX_UPLOAD_MB` | no | Upload size cap, default 5 |
| `SENTRY_DSN` | no | Error monitoring; does nothing when empty |
| `GEOCODING_PROVIDER_URL`, `GEOCODING_USER_AGENT` | recommended | Address-search proxy provider and its identifying User-Agent |

### client/.env (website)

| Variable | Required | Meaning |
|---|---|---|
| `VITE_API_URL` | yes | `https://YOUR-API.onrender.com/api/v1` |
| `VITE_SOCKET_URL` | no | Normally derived from `VITE_API_URL` |
| `VITE_GEOCODING_PROVIDER` | yes | `nominatim` (dev), `server` (recommended production proxy), `google` |
| `VITE_GOOGLE_MAPS_KEY` | only for `google` | A paid Google key is **not** included |
| `VITE_SUPPORT_EMAIL`, `VITE_SUPPORT_PHONE` | yes | Shown on Contact and legal pages |
| `VITE_SENTRY_DSN` | no | Browser error monitoring |

Everything prefixed `VITE_` is **public** in the built website. Never put a secret there.

---

## 5. How to become admin (super admin + team)

There is **no admin signup and no demo admin login**. Admins are created only two ways:

1. **Super admin (you, the owner):** set `SUPER_ADMIN_EMAIL` (required in production) in
   `server/.env`, enable `EMAIL_OTP_MODE=smtp`, then sign in with that email using the real
   emailed code. That account automatically becomes admin with `isSuperAdmin: true`.
   (Or bootstrap from the terminal: `npm run create-admin -- you@example.com` — works in
   production too, and marks you super admin when the email matches `SUPER_ADMIN_EMAIL`.)
2. **Other admins:** the super admin invites them from **Admin → Team** by email. They become
   admins only after signing in with that exact email using the real emailed code (invite
   expires in 7 days, single use). The super admin can remove admins and cancel invites there;
   nobody can remove the super admin, and admins cannot remove themselves.

Admin routes additionally require a **real verified login**: sessions from the fixed demo OTP
are rejected in demo mode and production (plain local development is the only exception).
If an old database still has `restaurant_owner`/`rider` stored roles, run
`npm run migrate-roles` once — everyone becomes a customer, and restaurant/rider capabilities
come from their existing documents.

---

## 6. Sync database indexes once (important)

Production turns Mongoose `autoIndex` **off** on purpose (indexes are expensive to build at every
startup). Before the first production start:

```powershell
cd server
npm run sync-indexes
```

Expected: `[sync-indexes] Indexes are in sync for: ...`

If you forget, the API refuses to start and prints the missing indexes. Run the command again, then
restart.

---

## 7. Deploy the API (Render example)

1. Render → **New → Web Service** → connect your GitHub repo.
2. Root directory: `server`. Runtime: Node 20.
3. Build command: `npm install`.
4. Start command: `npm start`.
5. Health check path: `/api/v1/health`.
6. Add every `server/.env` variable from the table above (Render calls them "Environment Variables").
   Do **not** add `DEV_FIXED_OTP`. Set `NODE_ENV=production`, `TRUST_PROXY=1`, and
   `CLIENT_URL=https://your-site.vercel.app`.
7. Create the service, then open the logs. You should see
   `[server] Eatly API running in production mode` and `Database: connected`.
8. Open `https://YOUR-API.onrender.com/api/v1/health`. Expect
   `{"success":true,...,"version":"0.1.0","databaseOk":true}`.

Railway is the same idea: a Node service from `server/`, `npm start`, variables in the dashboard.

**Do not add a second instance or autoscaling** (see the warning at the top).

---

## 8. Deploy the website (Vercel example)

1. Vercel → **Add New Project** → import the repo.
2. Root directory: `client`. Framework preset: Vite.
3. Build command `npm run build`, output `dist`.
4. Environment variables: `VITE_API_URL=https://YOUR-API.onrender.com/api/v1`,
   `VITE_GEOCODING_PROVIDER=server`, `VITE_SUPPORT_EMAIL`, `VITE_SUPPORT_PHONE`, optional
   `VITE_SENTRY_DSN`.
5. Deploy. Vercel serves the SPA fallback automatically. On Netlify add a
   `_redirects` file in `client/public/` containing `/* /index.html 200`.
6. Copy the final site URL into the API's `CLIENT_URL` and redeploy the API (CORS).

The PWA needs **HTTPS** to install and to use GPS - both hosts give you that.

---

## 9. SMS OTP (MSG91)

1. Register the sender/template with DLT (India). MSG91 walks you through it.
2. In MSG91 create an OTP template with a variable for the code.
3. Fill `MSG91_AUTH_KEY`, `MSG91_TEMPLATE_ID` and optionally `MSG91_SENDER_ID`.
4. In production the OTP is a random 6 digits, stored only as an HMAC hash, valid 5 minutes,
   5 attempts, and limited per phone and per IP. In development `DEV_FIXED_OTP=123456` is used and
   logged to your terminal - never in production.

---

## 9b. Email OTP setup (SMTP or Brevo)

Email login is an alternative to SMS. Set:

```
EMAIL_OTP_MODE=smtp
MAIL_PROVIDER=smtp  # or brevo on hosts that block SMTP (see below)
PHONE_OTP_MODE=off   # or sms/fixed if phone login should also be offered (tabs appear per enabled mode)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=you@gmail.com
SMTP_PASS=your-16-character-app-password
MAIL_FROM=Eatly <you@gmail.com>
```

`MAIL_FROM` must be an address the SMTP account is allowed to send as.

### Email OTP on Render free

Render's free plan blocks outbound SMTP ports **25, 465 and 587**, so Nodemailer cannot send email there even with correct SMTP settings. The symptom is `EMAIL_SEND_FAILED` from the API while the same settings work on your laptop. Use Brevo's HTTPS API instead (plain `fetch`, no new dependency).

1. Create a free account at [brevo.com](https://www.brevo.com).
2. **Verify a sender:** Senders, Domains & Dedicated IPs → Senders → Add a sender, then confirm the email Brevo sends you. A verified domain is better for a busy launch.
3. **Create an API key:** SMTP & API → API Keys → Create a new API key. Copy it once (it is shown only once).
4. In Render → your service → Environment, set:
   ```
   EMAIL_OTP_MODE=smtp
   MAIL_PROVIDER=brevo
   BREVO_API_KEY=xkeysib-...
   MAIL_FROM_EMAIL=the-verified-sender@example.com
   MAIL_FROM_NAME=Eatly
   ```
   The `SMTP_*` variables are ignored when `MAIL_PROVIDER=brevo`; you can remove them.
5. Redeploy and open `GET /api/v1/health`: it reports `"mailProvider": "brevo"` and `"mailConfigured": true` (booleans only, never the key).
6. Try the Email tab on the login page.

Tips:
- `MAIL_FROM_EMAIL` must be a sender verified in Brevo, or the API rejects the message.
- Tell testers to check their spam folder.
- The free plan has daily sending limits (check Brevo's current limits); one OTP per login is small, but a busy demo can hit them.
- `mailConfigured: false` on `/health` means one of the three Brevo values is missing.
- If the API logs a Brevo warning at startup, SMTP is selected for a deployed app - switch to `MAIL_PROVIDER=brevo`.

### Gmail (fine for testing, not for a busy launch)

1. Turn on 2-Step Verification for the Google account.
2. Google Account → Security → **App passwords** → create one for "Mail".
3. Copy the 16-character password into `SMTP_PASS` (spaces can be removed).
4. `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=587`, `SMTP_USER` = the Gmail address.
5. Gmail has daily sending limits; use a real provider when you have users.

### Free SMTP providers

Create an account, verify your sending domain, then use their SMTP settings:

| Provider | Host / port | Notes |
|---|---|---|
| Brevo | `smtp-relay.brevo.com` / 587 | Free daily emails; password is an SMTP key |
| Resend | `smtp.resend.com` / 587 | Password is your API key, user is `resend` |
| Zoho Mail | `smtp.zoho.in` / 587 | Needs a mailbox |
| Mailtrap | `sandbox.smtp.mailtrap.io` / 587 | Testing only - does not deliver to real people |

### If your host blocks SMTP ports

Some free hosts block outbound port 25 (always) and sometimes 465/587. Symptoms: the API returns
`EMAIL_SEND_FAILED` while the same settings work on your laptop.

What to do:
1. Confirm you are on a host that blocks SMTP: try port **587** (STARTTLS), **465** (SSL) or **2525** if your provider offers it. Render free blocks all three of the usual ports.
2. Use the HTTPS provider instead: set `MAIL_PROVIDER=brevo` with `BREVO_API_KEY`, `MAIL_FROM_EMAIL` and `MAIL_FROM_NAME` (see "Email OTP on Render free" above). The rest of the app still calls `sendOtpEmail(to, otp)`.
3. Or host the API where outbound SMTP is allowed (a paid instance or another provider).

Test it: open the login page (tabs appear for every enabled mode; the API reports them at `GET /api/v1/config`),
enter your address, and check the inbox and spam folder. The API logs only a masked address.

---

## 9c. Demo mode (public portfolio demo only)

For a public portfolio demo you may not want visitors to need SMS/email at all. Set:

```
DEMO_MODE=true
PHONE_OTP_MODE=fixed
EMAIL_OTP_MODE=off
DEMO_OTP=123456
DEMO_DB_NAME=eatly_demo
# and MONGODB_URI must name the eatly_demo database, e.g. .../eatly_demo?retryWrites=true...
```

Then run `npm run seed` once so the demo accounts exist, and the login page shows one-click
**Demo customer / Demo restaurant / Demo rider** buttons (the API reports
`demoMode: true` from `GET /api/v1/config`, and `POST /api/v1/auth/demo-login` issues tokens for the
seeded plain-customer `@demo.eatly.test` accounts — there is deliberately no demo admin; demo-login
only accepts `{ persona: "customer" | "restaurant-owner" | "rider" }` and never creates an admin
session). With `PHONE_OTP_MODE=fixed` visitors can also log in manually with
the fixed code (`DEMO_OTP`, default `123456`). The `/demo` page in the app lists every demo account
with phone, email and OTP (only in demo mode or development).

> **Warning:** anyone who can reach the demo server can log in as those demo accounts.
> Only enable this on a throwaway demo database with demo data — never with real users,
> real orders or real money. For a real launch set `DEMO_MODE=false` (or remove it) and use
> `PHONE_OTP_MODE=sms` and/or `EMAIL_OTP_MODE=smtp`; the production guard then refuses `fixed`
> (it is allowed only when the database name equals `DEMO_DB_NAME`).

---

## 10. Cloudinary

Create a free account, copy the cloud name, API key and API secret into the API env. Menu images are
public; KYC documents are uploaded as private/authenticated assets and the admin gets temporary
signed links (10 minutes).

---

## 11. Geocoding (address search)

- Development default: the browser calls **Nominatim** (OpenStreetMap) directly, debounced 350 ms.
- Production: configure a provider before launch. Options:
  - `VITE_GEOCODING_PROVIDER=server` uses Eatly's proxy (`/api/v1/geocode/*`, cached 5 minutes,
    rate limited 60/15 min, proper `GEOCODING_USER_AGENT`, provider base from
    `GEOCODING_PROVIDER_URL`).
  - `VITE_GEOCODING_PROVIDER=google` needs `VITE_GOOGLE_MAPS_KEY` (paid, not included).
  - Add another provider in `client/src/lib/geocoding.js` - one file, no screen changes.
- Nominatim's public server is for light development use only. Do not point production traffic at it.

---

## 12. Error monitoring (optional Sentry)

Leave the DSNs empty to disable it completely. When set:

- Server: `SENTRY_DSN` - errors from the Express error handler are reported.
- Client: `VITE_SENTRY_DSN` - React crashes caught by the error boundary are reported.

Before sending, both remove request bodies, cookies, auth headers, user identity and mask phone
numbers.

---

## 13. Backups and restore

Atlas M0 (free) has **no automated backup**. Choose one:

**Option A - paid Atlas tier (recommended before real orders):** Atlas takes continuous backups.
Restore in the Atlas UI: Cluster → Backup → choose a snapshot → Restore. You can restore into the
same cluster or a new one.

**Option B - manual dump (free):**

```powershell
# Install MongoDB Database Tools first (mongodb.com/try/download/database-tools).
# BACKUP (run weekly, store the file somewhere safe - it contains personal data)
mongodump --uri "YOUR_MONGODB_URI" --archive=eatly-backup-2026-12-07.gz --gzip

# RESTORE (careful: this writes into the target database)
mongorestore --uri "YOUR_MONGODB_URI" --archive=eatly-backup-2026-12-07.gz --gzip
```

Keep backups private (they hold phone numbers and KYC document ids) and delete old ones.

---

## 14. Data retention (what to keep and delete)

| Data | Retention | How |
|---|---|---|
| OTP codes | Minutes | TTL index on `expiresAt` |
| OTP request counters | 1 hour | TTL index |
| Refresh tokens | 30 days or logout | TTL index |
| Notifications | 30 days | TTL index |
| Orders, invoices, payouts | 8 years (GST/company law - confirm with your CA) | Never auto-deleted |
| KYC documents, bank details | While the partner account is active + the legal period after closing | Manual deletion after the retention period |
| Blocked/deleted users | Anonymise after the legal period | Admin handles deletion requests manually |
| Server logs | 7-30 days | Set by your host |
| Backups | 30-90 days | Your backup schedule |

Account deletion requests are recorded (`deleteRequestedAt`) and listed in Admin → Customers.
There is deliberately no one-click delete: an admin must check legal retention first.

---

## 15. Go-live checklist

- [ ] Atlas cluster created, network access restricted, strong DB password
- [ ] `npm run sync-indexes` run against production
- [ ] First admin created with `npm run create-admin`
- [ ] API deployed as **one** instance with all env vars
- [ ] `/api/v1/health` returns `databaseOk: true` and `version`
- [ ] Website deployed over HTTPS with the correct `VITE_API_URL`
- [ ] `CLIENT_URL` matches the website exactly (test login and a live order)
- [ ] MSG91 OTP arrives on a real phone (production) — or email OTP verified end to end
- [ ] `DEMO_MODE` is **off** for a real launch (on only for a throwaway public demo, section 9c)
- [ ] Cloudinary upload works (menu image + KYC document)
- [ ] `npm test` (server) and `npm run build` (client) pass
- [ ] Legal pages (Terms, Privacy, Refunds, Contact) reviewed by a lawyer - they are marked DRAFT
- [ ] Backup method chosen and tested once
- [ ] Sentry DSNs added (optional)

---

## 16. Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| API exits instantly with `[config] Refusing to start` | A production env value is missing/weak | Read the listed lines, fix `.env`, restart |
| API exits with `Missing MongoDB indexes` | Indexes not synced | `npm run sync-indexes`, restart |
| `MongooseServerSelectionError` | Atlas IP allow-list or wrong password | Add the host IP / URL-encode the password |
| Login says `RATE_LIMITED` | Too many OTP requests | Wait an hour, or raise `OTP_*_HOUR_LIMIT` (not recommended) |
| Browser shows a CORS error | `CLIENT_URL` does not match the site origin | Fix the value and redeploy the API |
| Socket shows "Offline" | Wrong API URL or CORS | Check `VITE_API_URL`, `CLIENT_URL`, `TRUST_PROXY=1` |
| Upload returns `UPLOAD_NOT_CONFIGURED` | Cloudinary env missing | Add the three Cloudinary values |
| OTP SMS not received | MSG91/DLT template issue | Check MSG91 dashboard and DLT registration |
| `RATE_LIMITED` on everything behind a proxy | `TRUST_PROXY` is 0 | Set it to `1` |
