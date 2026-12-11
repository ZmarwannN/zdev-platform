# Z.Dev platform

Company website, founder portfolio and business management system for Z.Dev,
in one Next.js + PostgreSQL application. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Status

- **Phase 1:** brand, public website (Home, About, Services, Portfolio, Founder,
  Contact), database schema for the whole platform, inquiry form.
- **Phase 2:** secure sign-in (email or Z.Dev ID), sessions, role-based
  permissions, audit log, portal with owner dashboard, and editing of portfolio,
  services, founder profile, testimonials, contact settings and inquiries.
- **Phase 3:** Team and Clients in the portal. The owner adds employees
  (`ZDEV-EMP-…`) and client contacts with their companies (`ZDEV-CLI-…`) with a
  temporary password (typed or generated) that is shown once to share
  directly; the member must choose their own password at first sign-in. Owner-issued and
  self-service password reset links (1 hour), deactivate/reactivate (IDs are
  kept and never reused), and per-person permission exceptions.
- **Phase 4:** projects (`ZDEV-PRJ-…`) with a lead, team members, milestones,
  a task board, internal task comments, progress updates (client-visible or
  internal), deliverables sent for review, and change requests. Clients see
  only their company's projects, approve milestones and deliverables, and
  request changes. Progress follows the task board. "My tasks" for the team.
- **Phase 5:** finance for the owner: invoices with line items and tax, with
  `ZDEV-INV-…` numbers issued only when sent. Also payments, derived overdue
  status, expenses and a printable invoice. Clients see their own sent
  invoices. Project files and deliverable attachments are stored in Postgres,
  limited to 4 MB, and always served as permission-checked downloads. In-app
  notifications cover assignments, approvals, invoices, files and requests.
  Reports cover revenue, unpaid invoices by age, project health and team
  workload, each with a CSV export.
- Next: Phase 6: security testing, responsive polish, performance, deployment.

### Email

Password reset links are emailed through Resend when `RESEND_API_KEY` and
`EMAIL_FROM` are set. Without them nothing is sent: the portal shows the
one-time link so the owner can send it personally. Links use
`NEXT_PUBLIC_SITE_URL`, never the request's Host header.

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

## Deploy

See [DEPLOY.md](DEPLOY.md) for Vercel + Neon ([docs/DEPLOY-RENDER.md](docs/DEPLOY-RENDER.md) for Render). The build runs `npm run build:deploy` (migrate, seed, first-owner setup, build).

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
