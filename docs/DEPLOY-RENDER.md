# Deploying Z.Dev for free (Render + Neon)

Render runs the website. Neon runs the Postgres database. Both have free plans and need no card.

Every Render build runs `npm run build:deploy`, which:

1. applies database migrations (`prisma migrate deploy`),
2. adds the starter services, portfolio and founder profile (only rows that don't exist yet; your edits are never overwritten),
3. creates the owner account if `OWNER_EMAIL`, `OWNER_NAME` and `OWNER_PASSWORD` are set and no owner exists yet,
4. builds the site.

---

## Part A — Create the database (Neon)

1. Go to https://neon.com and click **Sign up**. Sign up with GitHub, Google or email.
2. Neon asks you to create a project:
   - **Project name:** `zdev`
   - **Postgres version:** leave the default
   - **Cloud provider:** AWS
   - **Region:** **AWS US East 2 (Ohio)**. This matches Render's Ohio region, so the site talks to the database quickly.
   - Click **Create project**.
3. On the project dashboard, click **Connect** (top right).
4. In the box that opens, make sure **Connection pooling** is **ON**. Click **Copy snippet**. Paste it into a note and label it **POOLED**.
   It looks like `postgresql://neondb_owner:…@ep-xxxx-pooler.us-east-2.aws.neon.tech/neondb?sslmode=require…`. Note the `-pooler` in the address.
5. Turn **Connection pooling OFF**. Click **Copy snippet** again. Label this one **DIRECT**. Its address has no `-pooler`.
6. Keep both strings private: they contain the database password.

## Part B — Create the website (Render)

1. Go to https://render.com and click **Get Started**. Choose **GitHub** and sign in.
2. In the Render dashboard, click **+ New** (top right), then **Web Service**.
3. Under **Git Provider**, click **GitHub**. If `zdev-platform` isn't listed, click **Configure account**, give Render access to `ZmarwannN/zdev-platform` (or all repositories), save, and return.
4. Click **zdev-platform**. Fill in the form:

   | Field | Value |
   |---|---|
   | Name | `zdev` (this becomes `https://zdev.onrender.com`, or with a suffix if the name is taken) |
   | Project | leave empty |
   | Language | **Node** |
   | Branch | `main` |
   | Region | **Ohio (US East)** |
   | Root Directory | leave empty |
   | Build Command | `npm ci && npm run build:deploy` |
   | Start Command | `npm start -- -H 0.0.0.0` |
   | Instance Type | **Free** |

5. Under **Environment Variables**, click **Add Environment Variable** for each row:

   | Key | Value |
   |---|---|
   | `NODE_VERSION` | `22` |
   | `DATABASE_URL` | the **POOLED** string from Part A |
   | `DATABASE_URL_UNPOOLED` | the **DIRECT** string from Part A |
   | `NEXT_PUBLIC_SITE_URL` | `https://zdev.onrender.com` (your service name; no trailing slash) |
   | `OWNER_EMAIL` | the email you'll sign in with |
   | `OWNER_NAME` | your full name, as it should appear in the portal |
   | `OWNER_PASSWORD` | a password of 12+ characters that isn't common or leaked |

6. Open **Advanced** and set **Health Check Path** to `/api/health`. Leave the rest as it is.
7. Click **Deploy Web Service**.
8. Watch the log. It takes about 3–6 minutes. Success looks like:
   - `All migrations have been successfully applied.`
   - `Owner created: ZDEV-EMP-0001 (…)`
   - and finally `Your service is live 🎉`.
9. Check the address under the service name at the top of the page. If it isn't exactly what you put in `NEXT_PUBLIC_SITE_URL`, go to **Environment**, fix the value, click **Save, rebuild, and deploy**.

## Part C — First sign-in

1. Open `https://<your-service>.onrender.com/login`.
2. Sign in with `ZDEV-EMP-0001` (or your email) and your `OWNER_PASSWORD`.
3. In Render, open **Environment**, delete `OWNER_PASSWORD`, then click **Save and deploy** (or **Save, rebuild, and deploy**). It is only needed once; the account is already created.
4. In the portal, fill in **Settings** (business email, phone, socials) and your founder profile, and set each portfolio project's status.

## Updating the site later

Every time a change is merged into `main` on GitHub, Render rebuilds and redeploys automatically. Migrations run as part of that build.

## Free plan limits

- **The site sleeps after 15 minutes without visitors.** The next visitor waits about a minute while it wakes up. After that it is fast again.
- **750 free hours a month.** One always-on service uses at most ~744, so a single site fits; a second free service would share the same hours.
- **Builds:** free plans include a monthly allowance of build minutes; each deploy takes a few. If it runs out, the live site keeps running but new deploys wait until next month.
- **Neon Free:** 1 GB of data and 100 compute-hours a month. The database pauses when idle and wakes in about a second. Uploaded files are stored in the database (4 MB max each), so a few hundred files fill it.
- Render says free instances are for hobby and testing use. When paying clients rely on the portal, upgrade the service to **Starter** (no sleeping) from **Settings → Instance Type**.

## Optional: email

Without email settings, invitation and reset links are shown in the portal for you to copy. To send them by email, create a free Resend account, verify your domain, add `RESEND_API_KEY` and `EMAIL_FROM` (for example `Z.Dev <hello@yourdomain.com>`), then **Save, rebuild, and deploy**.

## Custom domain

In Render: **Settings → Custom Domains → Add Custom Domain**, then add the DNS records it shows at your domain registrar. Once it shows **Verified**, set `NEXT_PUBLIC_SITE_URL` to `https://yourdomain.com` and rebuild.

## If the build fails

- `P1001` / "Can't reach database server": a connection string is wrong or has spaces. Copy it again from Neon.
- `Owner … password` errors: the password is too short or appears in a public leak list. Choose another and redeploy.
- Anything else: copy the last 30 lines of the log and send them over.

`render.yaml` in the repo describes the same service, so **+ New → Blueprint** also works (it asks for the same variables).
