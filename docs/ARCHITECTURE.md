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
- **Authorization** (Phase 2) is enforced server-side in a single policy layer;
  hiding UI is never the only check.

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
