# Z.Dev platform architecture

The full blueprint (schema rationale, role-permission matrix, security design and
roadmap) is kept as a living document:
https://claude.ai/artifact/Pxu81tpHZVTvs3PrZLZs65

## Summary

- **One Next.js app, one PostgreSQL database.** The public site (`src/app/(site)`)
  and the private portal (Phase 2+, `src/app/(portal)`) share auth, data and audit.
- **Public content lives in the database** (`Service`, `PortfolioProject`,
  `FounderProfile`, `SiteSetting`, `Testimonial`). Public pages read it only
  through `src/lib/content.ts`, which returns published rows and caches them with
  `"use cache"` + `cacheTag`. Dashboard edits call `updateTag(<tag>)` to refresh.
- **Inquiries** from `/contact` are validated with Zod (`src/lib/inquiry.ts`),
  rate-limited and stored in `Inquiry`.
- **Public IDs** (`ZDEV-EMP-0001`, `ZDEV-CLI-…`, `ZDEV-PRJ-…`, `ZDEV-INV-…`) come
  from `nextPublicId()` in `src/lib/ids.ts`: one atomic upsert on `IdSequence`
  inside the transaction that creates the record. Counters only increase.
- **Authentication** (`src/lib/auth`): Argon2id password hashes; random 256-bit
  session tokens in an HttpOnly `__Host-` cookie with only their SHA-256 hash
  stored; 7-day sliding expiry with a 30-day hard cap; sessions die instantly when
  a user is deactivated; sign-in rate-limited per IP and per account.
  We use our own session layer rather than Auth.js: credentials sign-in with
  revocable database sessions is simpler and fully under our control this way.
- **Authorization**: `permissions.ts` defines every permission and the role
  defaults (the blueprint's matrix). Per-user overrides can add or remove
  permissions, but never grant owner-only ones or give clients internal access.
  Pages call `requirePagePermission()` (404 when refused); every server action
  calls `authorize()` before touching data. `proxy.ts` only does an optimistic
  cookie check.
- **Accounts** (`src/lib/accounts/tokens-store.ts`, `src/app/portal/people`):
  an invitation creates the `User` (status `INVITED`) and its public ID in one
  transaction, plus a hashed single-use token. Accepting it sets the first
  password and activates the account; resending revokes older links. Reset
  tokens last 1 hour, are single use, and a completed reset revokes every
  session. Self-service reset requests answer identically for every email and
  do the lookup after the response. Managing an account needs
  `employees.manage` (staff) or `clients.manage` (clients); nobody manages the
  owner account through these actions.
- **Projects** (`src/lib/projects/access.ts`): one function decides what a
  person may do on a project. Anyone with `projects.manage_all` reaches every project.
  Other staff reach projects they lead or are members of, and archived ones drop out.
  Clients reach their company's non-archived projects in a client-only view.
  `projectScope()` gives the matching Prisma filter for lists. Every project
  action re-loads the project and checks access, and IDs inside forms (assignee,
  milestone) must belong to the same project. The client view selects
  client-safe fields only (no budget, tasks or internal updates).
- **Finance** (`src/lib/finance`, `src/app/portal/finance`): every action needs
  `finance.manage`. Invoice totals are recomputed on the server. Drafts carry a
  temporary `DRAFT-…` reference and get the next `ZDEV-INV` number only when
  sent, so sent invoices are numbered without gaps. "Overdue" is derived from
  the due date by `effectiveStatus()`, never stored. `invoiceScope()` decides
  who may read which invoices: clients see their company's sent invoices only.
- **Files** (`src/lib/files`): bytes live in `FileBlob` (driver `db:`). The
  `File` row is independent of storage, so moving to R2/S3 later only changes
  `storageKey`. Uploads are capped at 4 MB to fit serverless request limits,
  and the extension must be on the allowlist. `/portal/files/[id]` checks project access
  and visibility, then sends an attachment with `application/octet-stream`
  and a sandbox CSP.
- **Notifications** (`src/lib/notify.ts`): written in the same request as the
  change, never to the person who caused it, and only with internal links.
- **Reports** (`src/lib/reports.ts`): shared by the page and the CSV export.
  The export escapes values that a spreadsheet would read as formulas.
- **Audit log**: `audit()` records sign-ins (and failures), sign-outs, password
  changes and every content/settings change with before/after values.

## Tech

Next.js 16 (App Router, Cache Components) · React 19 · TypeScript · Tailwind CSS 4 ·
Prisma 7 with the `pg` driver adapter · Zod 4 · Vitest.

## Brand ("Monolith")

| Token | Value | Use |
| --- | --- | --- |
| paper | `#F5F5F2` | page background |
| surface | `#FFFFFF` | cards |
| ink | `#111111` | text, dark sections |
| graphite | `#5C5C58` | secondary text |
| signal | `#FF5A1F` | accent, primary buttons (ink text on it) |
| signal-ink | `#C2410C` | small orange text on light backgrounds (AA contrast) |

Type: Manrope (display), Inter (body), IBM Plex Mono (IDs, labels).
Logo files: `public/brand/`.
