# Z.Dev platform

Company website, founder portfolio and business management system for Z.Dev,
in one Next.js + PostgreSQL application. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Status

- **Phase 1:** brand, public website (Home, About, Services, Portfolio, Founder,
  Contact), database schema for the whole platform, inquiry form.
- **Phase 2:** secure sign-in (email or Z.Dev ID), sessions, role-based
  permissions, audit log, portal with owner dashboard, and editing of portfolio,
  services, founder profile, testimonials, contact settings and inquiries.
- Next: Phase 3: employee and client accounts, ID generation and invitations.

## Run locally

Requirements: Node 22+, PostgreSQL 16.

```bash
cp .env.example .env          # set DATABASE_URL
npm install                   # also generates the Prisma client
npm run db:migrate            # create tables
npm run db:seed               # services, draft portfolio, founder profile
npm run dev                   # http://localhost:3000
```

### Create the owner account (once per database)

```bash
OWNER_EMAIL=you@example.com OWNER_NAME="Your Name" OWNER_PASSWORD='a-long-unique-passphrase' \
  npm run owner:create
```

This creates `ZDEV-EMP-0001` with the Owner role. Sign in at `/login` with the
email or the ID. Passwords need 12+ characters and are checked against known
breaches (Have I Been Pwned, k-anonymity; set `HIBP_CHECK=off` to skip offline).

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server |
| `npm run build` | Generate Prisma client and build |
| `npm test` | Unit, database and permission tests (needs `DATABASE_URL`) |
| `npm run test:e2e` | Browser test of sign-in and role access against a running server (see `tests/e2e`) |
| `npm run owner:create` | Create the owner account |
| `npm run lint` / `npm run typecheck` | Static checks |
| `npm run db:deploy` | Apply migrations in production |

## Content rules

The portfolio and founder page only show facts the owner has confirmed. Project
status (Live / In development / Prototype / Concept), role, technologies and
screenshots stay empty until filled in. Testimonials appear only when real ones
are added and published.
