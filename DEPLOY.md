# Deploying Z.Dev for free (Netlify + Neon)

Both free plans allow a commercial site. Netlify hosts the app; Neon hosts the Postgres database.

Every Netlify build runs `npm run build:deploy` (set in `netlify.toml`), which:

1. applies database migrations (`prisma migrate deploy`),
2. adds the starter services, portfolio and founder profile (only rows that don't exist yet; your edits are never overwritten),
3. creates the owner account if `OWNER_EMAIL`, `OWNER_NAME` and `OWNER_PASSWORD` are set and no owner exists yet,
4. builds the site.

## 1. Database (Neon)

1. Sign up at https://neon.com (free, no card).
2. Create a project named `zdev` (default Postgres version), region **AWS US East 2 (Ohio)**. Netlify runs the app in US East (Ohio) by default, so keeping the database there keeps pages fast.
3. On the project dashboard click **Connect**. Copy two connection strings:
   - with **Connection pooling ON** → this is `DATABASE_URL`
   - with **Connection pooling OFF** → this is `DATABASE_URL_UNPOOLED`

## 2. Site (Netlify)

1. Sign up at https://app.netlify.com with **GitHub**.
2. **Add new project → Import an existing project → GitHub**, allow access to `zdev-platform`, pick it.
3. Leave the build settings as detected (they come from `netlify.toml`).
4. Under **Environment variables** add:
   - `DATABASE_URL` and `DATABASE_URL_UNPOOLED` from step 1
   - `NEXT_PUBLIC_SITE_URL` = `https://<your-site-name>.netlify.app` (you can rename the site later under **Project configuration → Change project name**; update this value if you do)
   - `OWNER_EMAIL`, `OWNER_NAME`, `OWNER_PASSWORD` for your owner login (password: 12+ characters, not a common or leaked one)
5. Click **Deploy**. The first build takes 2–4 minutes.
6. Open the site, go to `/login`, sign in with your email and password.
7. In **Project configuration → Environment variables**, delete `OWNER_PASSWORD`. It is only needed once.

## Free plan limits to know

- **Netlify Free = 300 credits a month, a hard cap.** Each production deploy costs 15 credits; traffic costs a little too (about 2 credits per 10,000 requests, 20 per GB). If credits run out, the site shows "Site not available" until the next month. So bundle changes into fewer deploys (roughly 10 a month leaves plenty for visitors), and watch **Usage & billing**.
- **Neon Free = 1 GB of data.** Uploaded files are stored in the database (4 MB max each), so a few hundred files fill it. Phase 6 can move files to free object storage.
- Neon pauses the database after 5 minutes idle; the first visit after that takes a second longer.

## Optional: email

Without email settings, invitation and reset links are shown in the portal for you to copy. To send them by email, create a free Resend account, verify your domain, add `RESEND_API_KEY` and `EMAIL_FROM` (for example `Z.Dev <hello@yourdomain.com>`), then **Deploys → Trigger deploy**.

## Custom domain

**Domain management → Add a domain**, follow the DNS steps, then set `NEXT_PUBLIC_SITE_URL` to the new `https://` address and redeploy.

## Notes

- The login rate limiter is per server instance; Phase 6 moves it to a shared store.
- Pull requests get free Deploy Previews that use the same database. Don't enter real client data while testing previews, or create a Neon branch and set preview-only variables.
- The same build works on Vercel (`npm run build:deploy` as the build command), but Vercel's free Hobby plan is for non-commercial use only.
