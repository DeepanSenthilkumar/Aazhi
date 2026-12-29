# Aazhi — Export and Imports

Interactive trade platform monorepo: public catalog + protected admin console.

## Stack ($0/month)

| Layer | Choice |
| --- | --- |
| Frontend | React 18 + Vite + TypeScript (`apps/web`) |
| API | Node 20 + TypeScript + Fastify + Prisma + zod (`apps/api`) |
| Database | Neon Postgres (ap-south-1, free 0.5 GB, auto-wake) |
| Images | Cloudinary (free 25 credits/mo, CDN + transforms) |
| Auth | Custom JWT (15 m access + rotating httpOnly refresh cookie), Argon2id |
| Shared contracts | zod schemas + DTO types (`packages/shared`) |

## Structure

```
apps/
├─ web/    React SPA (public site + /admin console)   → Vercel project "aazhi-web"
└─ api/    Fastify REST API + Prisma                  → Vercel project "aazhi-api"
packages/
└─ shared/ zod DTO contracts consumed by both apps
```

## Branch & deployment model

| Branch | Environment | Deploy target |
| --- | --- | --- |
| `master` | Live / production | Vercel Production (web + api) |
| `main` | UAT | Vercel preview alias `uat.aazhi…` |
| `main-features/dev` | Dev | Vercel preview alias `dev.aazhi…` |
| `main-features/development` | Localhost | not deployed — local `npm run dev` |

> Git cannot nest branches under an existing branch name (`main/features/…`
> collides with `main`), so the feature tier uses the `main-features/` prefix.
> Flow: development → dev → main (UAT) → master (live), merge-forward only.

## Getting started

```bash
npm install                     # installs all workspaces
npm run prisma:generate         # Prisma client (no DB needed)
npm run dev                     # ONE command: bridge + API + web together
#   bridge → loopback :5433 (this host only, needed for Neon TLS)
#   api    → http://localhost:8080 (needs apps/api/.env)
#   web    → http://localhost:5173 (falls to 5174/5175 if taken)
```

Copy `apps/api/.env.example` → `apps/api/.env` and fill in Neon / Cloudinary
credentials before running the API against real services.

> **Always start the bridge with the API.** On this Windows host the API can
> only reach Neon through the local bridge (port 5433). Without it, every
> DB-backed endpoint returns 500. `npm run dev` starts it for you.

### Local Postgres bridge (this Windows host only)

Prisma's rustls TLS stack cannot reach Neon from this machine (Node's TLS can —
verified with `pg`). For local dev, `scripts/neon-proxy.cjs` bridges the PG wire:
Prisma connects plaintext to loopback, the bridge re-encrypts to Neon.

```bash
npm run bridge                  # or: node scripts/neon-proxy.cjs
#   127.0.0.1:5433 → pooled endpoint  (DATABASE_URL, sslmode=disable&pgbouncer=true)
#   127.0.0.2:5433 → direct endpoint  (DIRECT_URL, sslmode=disable)
```

> **Vercel does NOT use the bridge.** In production env vars, set the real Neon
> console URLs: pooled (`…-pooler…`) for `DATABASE_URL` (with `pgbouncer=true`),
> direct for `DIRECT_URL`, both with `sslmode=require`.

## Scripts

| Command | Effect |
| --- | --- |
| `npm run dev` | Start everything: bridge + API + web (use this day to day) |
| `npm run bridge` | Neon PG-wire bridge alone (loopback :5433, this host only) |
| `npm run web` / `npm run api` | Start frontend / API dev servers with defaults |
| `npm run build` | Typecheck + build every workspace |
| `npm run typecheck` | Strict TS across web, api, shared |
| `npm run prisma:migrate` | Create/apply migrations (dev) |
| `npm run seed` | Seed admin user + starter catalog (77 products / 6 categories) |
| `node scripts/smoke-phase2.mjs` | End-to-end API smoke test (run from `apps/api` after build) |

## Security baseline

- Admin routes are server-side enforced (JWT re-verified on every `/api/v1/admin/*` call); the React guard is UX only.
- Passwords hashed with Argon2id; refresh tokens stored only as Argon2id hashes with rotation + revocation.
- CORS restricted to `WEB_ORIGIN`; cookies `httpOnly`, `SameSite=Strict`, `Secure` in production.
- Uploads validated by MIME + size (8 MB) before reaching Cloudinary; URLs never accepted from clients.
- `.env` is git-ignored; secrets live only in Vercel project env vars per deployment target.