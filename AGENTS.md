# Eatly - agent instructions

Eatly is a Zomato/Swiggy-style food delivery marketplace (India).

Always read first: `docs/EATLY_MASTER_REFERENCE.md` and `docs/PROGRESS.md`.

Stack is locked: MERN. `server/` = Node 20 + Express + Mongoose (MongoDB
Atlas). `client/` = React + Vite + Tailwind (PWA). Socket.IO.
Payments are cash on delivery only (no gateway, no refunds) for now.
JavaScript ES modules only. NO Docker, NO TypeScript, NO Redis (for now).

Rules: money in integer paise; GeoJSON `[lng, lat]`; server computes all
prices; validate input with Zod; auth + role middleware on every
protected route; idempotent payment webhooks; small commits; never
commit secrets. Owner is a beginner: give exact commands.

Before finishing any session: update `docs/PROGRESS.md` (what was done,
files, how to run, bugs, NEXT STEP).
