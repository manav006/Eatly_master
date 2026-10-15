# Eatly

Food ordering and delivery marketplace for India (like Zomato and Swiggy) with four actors: **customers, restaurants, delivery partners and admins**.

Stack: **MERN** - MongoDB Atlas + Mongoose, Express, React (Vite) + Tailwind, Node 20. JavaScript (ES modules) only. No Docker, no TypeScript, no Redis.

> This is **Phase 0** (project setup). The customer, restaurant, rider and admin areas are empty placeholders on purpose.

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

## Scripts

| Folder | Command | What it does |
|---|---|---|
| server | `npm run dev` | Start API with auto-restart (nodemon) |
| server | `npm start` | Start API once |
| server | `npm run seed` | Seed demo data (skeleton in Phase 0) |
| client | `npm run dev` | Start the Vite dev server |
| client | `npm run build` | Production build into `client/dist` |

## Troubleshooting

- **`MONGODB_URI is not set`** - you have not created `server/.env` yet, or left the placeholder. Copy `.env.example` and paste your Atlas string.
- **Cannot connect to Atlas** - 9 times out of 10 it is the IP allow-list (Atlas > Network Access > add your IP, or `0.0.0.0/0` for development only) or a special character in the password that is not URL-encoded.
- **Port already in use** - another app is using 5000 or 5173. Stop it, or change `PORT` in `server/.env`.

## Read before coding

- `docs/EATLY_MASTER_REFERENCE.md` - the single source of truth (stack, schema, API, rules).
- `docs/PROGRESS.md` - what has actually been built, session by session.
- `AGENTS.md` - rules loaded automatically by OpenCode.
