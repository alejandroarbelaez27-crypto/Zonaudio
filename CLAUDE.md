# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

Zona Audio is a customer/vehicle/service history manager for a car-audio business. It's an npm-workspaces monorepo: a React 19 + Vite frontend (`client/`) and an Express + SQLite REST API (`server/`, via `better-sqlite3`). All user-facing strings and the domain vocabulary are in Spanish (`cliente`, `servicio`, `placa`/plate, `pendiente`/`completado`/`garantia`).

## Commands

Run from the repo root (workspaces are wired up there):

```powershell
npm install              # installs all workspaces
npm run dev              # runs server (:4000) AND client (:5173) concurrently
npm run lint             # eslint on client only
npm run start            # production server only (node src/index.js)
```

Per-workspace: `npm run dev --workspace server` / `--workspace client`, `npm run build --workspace client` (Vite build → `client/dist`).

There is **no test suite** and **no test runner configured**.

### Database setup

The DB is a single SQLite file (`server/db/zonaudio.db` by default, overridable via `DATABASE_FILE`). It's gitignored and created/seeded by the loader — no external server to run:

```powershell
npm run db:seed --workspace server               # creates + seeds the SQLite file
```

`server/db/load-schema.mjs` opens the file with `better-sqlite3`, runs `schema.sql`, then inserts the admin user (its password is bcrypt-hashed in Node since SQLite has no pgcrypto), and reports row counts.

`schema.sql` is destructive (drops `services`, `clients`, `users` then recreates + seeds clients/services). The admin login is **`admin@gmail.com` / `12345Zona`**. Login lowercases the email and the query matches `lower(email)`, so seed emails should stay lowercase. IDs default to `lower(hex(randomblob(16)))`; seed rows use fixed ids so services can reference their clients.

## Architecture

### Auth — hand-rolled, not JWT

[server/src/auth.js](server/src/auth.js) implements its own token format: `base64url(payload).hmac-sha256(payload)` signed with `env.AUTH_SECRET`, 12h TTL. There is no JWT library. `requireAuth` is Express middleware mounted on `/api/clients` and `/api/stats` in [server/src/index.js](server/src/index.js). Login fetches the user by `lower(email)` and verifies the password in JS with `bcrypt.compareSync` (pgcrypto's in-SQL `crypt()` is gone with Postgres).

### API surface

Mounted in [server/src/index.js](server/src/index.js): `/health`, `/api/auth/login`, `/api/clients` (GET list with `search`+`status` query filters, POST create), `/api/clients/:clientId/services` (POST), `/api/stats` (GET aggregate counts/revenue). Errors are centralized in a single Express error handler that special-cases `ZodError` → 400.

In production (single-service deploy) `index.js` also serves the built SPA: if `client/dist` exists it mounts `express.static` + a `*` SPA fallback (skipping `/api`). On startup it calls `ensureSeed()` from [server/src/initDb.js](server/src/initDb.js), which seeds the schema + admin user **only if the `users` table is missing** (non-destructive) — this self-heals the ephemeral SQLite file on Render free-tier redeploys/restarts.

### Data flow conventions

- **DB access goes through [server/src/db.js](server/src/db.js)**, which exports `db` (the `better-sqlite3` handle) and `query(text, params)` — a synchronous wrapper returning `{ rows }` to mimic the old `pg` shape. Queries use positional `?` placeholders (not `$1`). `better-sqlite3` is synchronous, so route handlers don't need `await`.
- **snake_case in DB, camelCase in JSON.** SQL queries alias columns (`vehicle_model AS vehicleModel`) so the API returns camelCase directly. Preserve this when adding columns.
- **Clients embed their services.** The list endpoint nests each client's services with a correlated subquery using `json_group_array(json_object(...))`; SQLite returns it as a JSON string, so the route `JSON.parse`s the `services` column. `client.services[0]` is the latest service (ordered by date desc).
- **Stats are computed in SQL**, not JS — see [server/src/routes/stats.js](server/src/routes/stats.js). The client mirrors this logic in `buildStats()` only for offline-demo mode.
- **Validation lives in [server/src/validation.js](server/src/validation.js)** (Zod). `plate` is uppercased and `value` coerced to number at the schema level. Client create uses a `db.transaction(...)` to insert client + optional first service atomically.

### Client offline-demo fallback

[client/src/App.jsx](client/src/App.jsx) is a single-component app. When any API call fails (network/500, but **not** 401 → that logs out), it silently falls back to hardcoded `fallbackClients` and sets `isOfflineDemo`. In that mode, creating a client mutates local state with `crypto.randomUUID()` instead of hitting the API. Keep this fallback intact when touching `loadData`. The token/user persist in `localStorage` under `zonaudio_token` / `zonaudio_user`; [client/src/api.js](client/src/api.js) attaches the Bearer header and throws errors carrying `.status`.

### Config

Env is read once into a frozen-ish object in [server/src/env.js](server/src/env.js) with hardcoded dev defaults — the server runs without a `.env`. `DATABASE_FILE` defaults to `server/db/zonaudio.db`. `CLIENT_ORIGINS` is comma-split for CORS; localhost/127.0.0.1 origins are always allowed regardless, and `RENDER_EXTERNAL_URL` (injected by Render) is appended automatically. Client reads `VITE_API_URL` — defaults to `http://localhost:4000/api`, but `client/.env.production` overrides it to the relative `/api` for the single-service prod build.

Deploy is via [render.yaml](render.yaml) (a Render Blueprint): one Node web service, `buildCommand` builds the client, `startCommand` runs the server which serves both. SQLite runs ephemeral/demo on the free tier (see auto-seed above).

## Gotchas

- `no such table: users` errors in the dev logs mean the SQLite file was never seeded — run `npm run db:seed --workspace server` (see Database setup). The client silently falls back to offline-demo data when the API is unreachable, masking this.
- `npm run lint` passes but emits two `react-hooks/exhaustive-deps` warnings in [App.jsx](client/src/App.jsx) (the `loadData`-calling effects intentionally omit it). Warnings don't fail the command.
