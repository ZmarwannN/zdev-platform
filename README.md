# Z.Dev platform

Company website, founder portfolio and business management system for Z.Dev,
in one Next.js + PostgreSQL application. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Status

- **Phase 1 (this release):** brand, public website (Home, About, Services,
  Portfolio, Founder, Contact), database schema for the whole platform, inquiry
  form saving to the database.
- Next: Phase 2: sign-in, owner dashboard, role-based permissions, and editing
  site content and portfolio from the dashboard.

## Run locally

Requirements: Node 22+, PostgreSQL 16.

```bash
cp .env.example .env          # set DATABASE_URL
npm install                   # also generates the Prisma client
npm run db:migrate            # create tables
npm run db:seed               # services, draft portfolio, founder profile
npm run dev                   # http://localhost:3000
```

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server |
| `npm run build` | Generate Prisma client and build |
| `npm test` | Unit and database tests (needs `DATABASE_URL`) |
| `npm run lint` / `npm run typecheck` | Static checks |
| `npm run db:deploy` | Apply migrations in production |

## Content rules

The portfolio and founder page only show facts the owner has confirmed. Project
status (Live / In development / Prototype / Concept), role, technologies and
screenshots stay empty until filled in. Testimonials appear only when real ones
are added and published.
