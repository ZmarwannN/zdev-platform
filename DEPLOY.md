# Deploying Z.Dev (Vercel + Neon)

Vercel runs `npm run vercel-build` automatically. On every deploy it:

1. applies database migrations (`prisma migrate deploy`),
2. seeds the starter services, portfolio and founder profile (only rows that don't exist yet; your edits are never overwritten),
3. creates the owner account if `OWNER_EMAIL`, `OWNER_NAME` and `OWNER_PASSWORD` are set and no owner exists yet,
4. builds the site.

## First deploy

1. Sign up at https://vercel.com with **Continue with GitHub**, and allow access to `zdev-platform`.
2. **Add New → Project**, import `zdev-platform`. Don't click Deploy yet.
3. Open **Environment Variables** and add:
   - `NEXT_PUBLIC_SITE_URL` = `https://<project-name>.vercel.app` (change it when you add a domain)
   - `OWNER_EMAIL`, `OWNER_NAME`, `OWNER_PASSWORD` for your owner login (password: 12+ characters, not a common or leaked one)
4. Click **Deploy**. This first build fails because there is no database yet; that's expected.
5. In the project, open **Storage → Create Database → Neon (Serverless Postgres)**. Choose the region closest to your users, and connect it to all environments. This adds `DATABASE_URL` and `DATABASE_URL_UNPOOLED` for you.
6. **Deployments → ⋯ on the latest → Redeploy.** The build now creates the tables, the starter content and your owner account.
7. Open the site, go to `/login` and sign in with `OWNER_EMAIL` / `OWNER_PASSWORD`.
8. Back in **Settings → Environment Variables**, delete `OWNER_PASSWORD`. It is only needed once.

## Optional: email

Without email settings, invitation and reset links are shown in the portal for you to copy. To send them by email, create a Resend account, verify your domain, then add `RESEND_API_KEY` and `EMAIL_FROM` (for example `Z.Dev <hello@yourdomain.com>`) and redeploy.

## Custom domain

**Settings → Domains → Add**, follow the DNS steps, then set `NEXT_PUBLIC_SITE_URL` to the new `https://` address and redeploy.

## Notes

- Uploads are stored in Postgres, 4 MB per file (Vercel caps request bodies at 4.5 MB).
- The login rate limiter is per server instance; Phase 6 moves it to a shared store.
- Pull requests get their own preview deployments against the same database. Create a Neon branch for previews if you want to keep test data out of production.
