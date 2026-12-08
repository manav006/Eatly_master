# Eatly

Food ordering and delivery marketplace for India (like Zomato and Swiggy) with four actors: **customers, restaurants, delivery partners and admins**.

Stack: **MERN** - MongoDB Atlas + Mongoose, Express, React (Vite) + Tailwind, Node 20. JavaScript (ES modules) only. No Docker, no TypeScript, no Redis.

> Current state: Phases 0–8 built, Phase 9 (production hardening) in code. Dual phone + email OTP login (each mode independently enable-able), customer/restaurant/rider/admin areas, live orders over Socket.IO, cash-on-delivery orders. See `docs/PROGRESS.md`.

## Requirements

- **Node.js 20 LTS** (nodejs.org - installs `npm` too)
- **Git** (git-scm.com)
- A free **MongoDB Atlas** account and cluster (mongodb.com/atlas)

Check versions:

```
node -v
npm -v
```

## Repository layout

```
server/   Node + Express + Mongoose API
client/   React + Vite + Tailwind web app
docs/     Master reference and progress log
```

## Setup

### 1. Server

```
cd server
npm install
```

Create your real env file from the example, then open `server/.env` and paste your Atlas string into `MONGODB_URI`:

```
copy .env.example .env
```

(On macOS/Linux use `cp .env.example .env`.)

### 2. Client

Open a **second terminal**:

```
cd client
npm install
copy .env.example .env
```

## Run (two terminals)

Terminal 1 - API at http://localhost:5000:

```
cd server
npm run dev
```

Terminal 2 - web app at http://localhost:5173:

```
cd client
npm run dev
```

Open http://localhost:5173 in your browser. Test the API health check in a browser or terminal:

```
curl http://localhost:5000/api/v1/health
```

Expected response:

```json
{ "success": true, "data": { "status": "ok", "service": "eatly-api", "database": "connected" }, "error": null, "meta": null }
```

`database` reads `connected` only after you add a valid `MONGODB_URI`. If it says `disconnected`, the API still works - fill in `server/.env` to connect.

API documentation (Swagger UI): http://localhost:5000/api-docs

## Scripts

| Folder | Command | What it does |
|---|---|---|
| server | `npm run dev` | Start API with auto-restart (nodemon) |
| server | `npm start` | Start API once |
| server | `npm run seed` | Create demo users (admin, customers, riders) |
| server | `npm test` | Run the Jest + Supertest tests (no database install needed) |
| client | `npm run dev` | Start the Vite dev server |
| client | `npm run build` | Production build into `client/dist` |

## Demo accounts

After `npm run seed` (in `server/`), these accounts exist. The same table is printed by the seed
script and shown in the app at `/demo` (development or `DEMO_MODE` only). In development the OTP is
`123456` (`DEV_FIXED_OTP`); in demo mode it is `DEMO_OTP` (default `123456`).

| Role | Name | Phone | Email | OTP | Note |
|---|---|---|---|---|---|
| Admin | Eatly Admin | +919000000001 | admin@demo.eatly.test | 123456 | Approves restaurants and riders |
| Customer | Asha Customer | +919000000002 | customer@demo.eatly.test | 123456 | Browse and order |
| Customer | Ravi Customer | +919000000003 | customer2@demo.eatly.test | 123456 | Second demo customer |
| Restaurant owner | Maharaja Owner | +919000000006 | owner@demo.eatly.test | 123456 | Maharaja Thali |
| Restaurant owner | Pizza Owner | +919000000007 | owner2@demo.eatly.test | 123456 | Pizza Junction |
| Restaurant owner | Biryani Owner | +919000000008 | owner3@demo.eatly.test | 123456 | Biryani House |
| Rider | Sam Rider | +919000000004 | rider@demo.eatly.test | 123456 | Approved, starts offline |
| Rider | Neha Rider | +919000000005 | rider2@demo.eatly.test | 123456 | Approved, starts offline |

With `DEMO_MODE=true` the login page also has one-click demo buttons. New restaurants/riders signed
up from the home page (**Register your restaurant** / **Become a delivery partner**) stay *pending*
until the demo admin approves them in `/admin`.

## Test Phase 1 (auth) by hand

1. Make sure `server/.env` has a working `MONGODB_URI` (the login flow needs the database).
2. Create the demo users (in the `server` folder):
   ```
   npm run seed
   ```
   It prints fixed phone numbers, for example the customer `+919000000002`.
3. Start both apps (`npm run dev` in `server` and in `client`) and open http://localhost:5173.
4. Click **Log in**. Enter a phone number such as `9000000002`. In development no SMS is sent - the OTP is always **123456** and is shown on screen.
5. Enter `123456`. A brand-new number asks for your name; a seeded number goes straight in.
6. You land on the customer home. Open **your name > Profile** to edit your details, and **Saved addresses** to add, edit, set a default, or delete an address.
7. Try opening http://localhost:5173/admin as a customer - you should see the "Area not available for your role" message, not the admin panel.

Login modes are independent: `PHONE_OTP_MODE` (`fixed`|`sms`|`off`) and `EMAIL_OTP_MODE`
(`smtp`|`off`) in `server/.env` — the login screen shows a tab per enabled mode. With
`PHONE_OTP_MODE=fixed` the dev/demo OTP (`DEV_FIXED_OTP`, or `DEMO_OTP` in demo mode) is shown on
the login screen; no SMS/email is sent for the fixed mode.

## Troubleshooting

- **`MONGODB_URI is not set`** - you have not created `server/.env` yet, or left the placeholder. Copy `.env.example` and paste your Atlas string.
- **Cannot connect to Atlas** - 9 times out of 10 it is the IP allow-list (Atlas > Network Access > add your IP, or `0.0.0.0/0` for development only) or a special character in the password that is not URL-encoded.
- **Port already in use** - another app is using 5000 or 5173. Stop it, or change `PORT` in `server/.env`.

## Read before coding

- `docs/EATLY_MASTER_REFERENCE.md` - the single source of truth (stack, schema, API, rules).
- `docs/PROGRESS.md` - what has actually been built, session by session.
- `AGENTS.md` - rules loaded automatically by OpenCode.
