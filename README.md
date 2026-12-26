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
npm run web                     # frontend → http://localhost:5173 (defaults)
npm run api                     # API → http://localhost:8080 (needs apps/api/.env)
```

Copy `apps/api/.env.example` → `apps/api/.env` and fill in Neon / Cloudinary
credentials before running the API against real services.

## Scripts

| Command | Effect |
| --- | --- |
| `npm run web` / `npm run api` | Start frontend / API dev servers with defaults |
| `npm run build` | Typecheck + build every workspace |
| `npm run typecheck` | Strict TS across web, api, shared |
| `npm run prisma:migrate` | Create/apply migrations (dev) |
| `npm run seed` | Seed admin user + starter catalog |

## Security baseline

- Admin routes are server-side enforced (JWT re-verified on every `/api/v1/admin/*` call); the React guard is UX only.
- Passwords hashed with Argon2id; refresh tokens stored only as Argon2id hashes with rotation + revocation.
- CORS restricted to `WEB_ORIGIN`; cookies `httpOnly`, `SameSite=Strict`, `Secure` in production.
- Uploads validated by MIME + size (8 MB) before reaching Cloudinary; URLs never accepted from clients.
- `.env` is git-ignored; secrets live only in Vercel project env vars per deployment target.