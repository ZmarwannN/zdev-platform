# Deploying Z.Dev on Vercel + Neon

Vercel runs the website. Neon runs the Postgres database.

> **Plan note:** Vercel's free **Hobby** plan is for personal, non-commercial use. A business site should be on **Pro** ($20/month per member). You can start on Hobby and upgrade any time under **Settings → Billing** without redeploying.

`vercel.json` tells Vercel to run `npm run build:deploy` on every deploy, which:

1. applies database migrations (`prisma migrate deploy`),
2. adds the starter services, portfolio and founder profile (only rows that don't exist yet; your edits are never overwritten),
3. creates the owner account if `OWNER_EMAIL`, `OWNER_NAME` and `OWNER_PASSWORD` are set and no owner exists yet,
4. builds the site.

It also pins the app to Vercel's Washington, D.C. region (`iad1`), next to the database.

---

## Part A — Create the database (Neon)

1. Go to https://neon.com and click **Sign up** (GitHub, Google or email).
2. Create a project:
   - **Project name:** `zdev`
   - **Postgres version:** leave the default
   - **Cloud provider:** AWS
   - **Region:** **AWS US East 1 (N. Virginia)** — the same area as Vercel's `iad1`.
   - Click **Create project**.
3. On the project dashboard click **Connect** (top right).
4. With **Connection pooling ON**, click **Copy snippet**. Save it in a note as **POOLED** (its address contains `-pooler`).
5. Turn **Connection pooling OFF**, click **Copy snippet** again, and save it as **DIRECT**.
6. Keep both private: they contain the database password.

## Part B — Create the website (Vercel)

1. Go to https://vercel.com/signup.
   - Choose **Hobby** (or **Pro** for business use), enter your name, click **Continue**.
   - Click **Continue with GitHub** and authorize Vercel.
2. On the dashboard click **Add New…** (top right) → **Project**.
3. Under **Import Git Repository**:
   - If `zdev-platform` is listed, click **Import** next to it.
   - If not, click **Install** / **Adjust GitHub App Permissions**, choose your account `ZmarwannN`, select **Only select repositories → zdev-platform** (or All repositories), click **Install**, then **Import**.
4. On **Configure Project**:
   - **Project Name:** `zdev` (your address becomes `https://zdev.vercel.app`, or with a suffix if taken)
   - **Framework Preset:** Next.js (detected)
   - **Root Directory:** `./`
   - **Build and Output Settings:** leave as they are; `vercel.json` sets the build command.
5. Open **Environment Variables**. For each row, type the **Key**, paste the **Value**, click **Add**:

   | Key | Value |
   |---|---|
   | `DATABASE_URL` | the **POOLED** string from Part A |
   | `DATABASE_URL_UNPOOLED` | the **DIRECT** string from Part A |
   | `NEXT_PUBLIC_SITE_URL` | `https://zdev.vercel.app` (your project name; no trailing slash) |
   | `OWNER_EMAIL` | the email you'll sign in with |
   | `OWNER_NAME` | your full name, as it should appear in the portal |
   | `OWNER_PASSWORD` | 12+ characters, not a common or leaked password |

6. Click **Deploy**. The build takes about 2–4 minutes. In the build log you should see:
   - `All migrations have been successfully applied.`
   - `Owner created: ZDEV-EMP-0001 (…)`
   - then the deploy finishes with **Congratulations!**
7. Click **Continue to Dashboard**. Under **Domains** you'll see the real address. If it isn't exactly what you put in `NEXT_PUBLIC_SITE_URL`:
   **Settings → Environment Variables →** edit `NEXT_PUBLIC_SITE_URL` → **Save**, then **Deployments → ⋯ on the top deployment → Redeploy → Redeploy**.

## Part C — First sign-in

1. Open `https://<your-project>.vercel.app/login`.
2. Sign in with your email (or `ZDEV-EMP-0001`) and `OWNER_PASSWORD`.
3. In Vercel: **Settings → Environment Variables →** `OWNER_PASSWORD` **⋯ → Remove**. It was only needed once. (No redeploy needed.)
4. In the portal, fill in **Settings** (business email, phone, socials), your founder profile, and each portfolio project's status.

## Updating the site later

Every merge into `main` on GitHub deploys to production automatically, running migrations first. Pull requests get **Preview** deployments. They use the same database, so don't type real client data into previews. To keep previews off the database entirely, untick **Preview** on `DATABASE_URL` and `DATABASE_URL_UNPOOLED`.

## Limits to know

- Uploaded files are stored in the database, 4 MB max each (Vercel caps uploads at 4.5 MB per request).
- **Neon Free:** 1 GB of data and 100 compute-hours a month. The database pauses when idle and wakes in about a second. A few hundred uploads fill 1 GB; upgrade Neon or move files to object storage later.
- Hobby has monthly usage allowances (requests, function time, bandwidth). See **Usage** in the Vercel dashboard.

## Optional: AI teammate (Claude)

1. Create an Anthropic account at https://console.anthropic.com, add billing, and create an API key (**Settings → API keys → Create key**).
2. In Vercel: **Settings → Environment Variables →** `ANTHROPIC_API_KEY` = the key, for **Production**. Redeploy.
3. In the portal: **Team → Add Claude to the team**, add Claude to a project (**Settings & team → Add to team**), then assign it tasks.

Claude starts as soon as a task is assigned to it, posts its work as a task comment, and moves the task to **In review**. Comment on the task to ask for changes. Each run is billed to your Anthropic account (Claude Opus 5.5: $4 per million input tokens, $20 per million output tokens; a typical task is a few cents to a few tens of cents). Set a monthly spend limit in the Anthropic Console.

## Optional: email

Without email settings, invitation and reset links are shown in the portal for you to copy. To send them by email, create a free Resend account, verify your domain, add `RESEND_API_KEY` and `EMAIL_FROM` (for example `Z.Dev <hello@yourdomain.com>`), then redeploy.

## Custom domain

**Settings → Domains → Add Domain**, type your domain, and add the DNS records Vercel shows at your registrar. When it says **Valid Configuration**, set `NEXT_PUBLIC_SITE_URL` to `https://yourdomain.com` and redeploy.

## If no deployment started

If Vercel says "No production deployments found", push any commit to `main` (or use **Deployments → Create Deployment**, branch `main`). Environment variable changes only apply to deployments made after them.

## Can't sign in as owner

Look in the latest deployment's **Build Logs** for the owner line:

- `Owner created: ZDEV-EMP-0001 (you@…)`: sign in with exactly that email (or the ID) and `OWNER_PASSWORD`.
- `No owner yet; skipping owner setup (missing …)`: the named variables weren't set for **Production**. Add them and redeploy.
- `Owner account exists: …; skipping`: an owner was made earlier with other details.

To reset the owner login without any local tools:

1. **Settings → Environment Variables**, for **Production**, set `OWNER_RESET` = `yes`, plus `OWNER_EMAIL`, `OWNER_NAME` and a new `OWNER_PASSWORD` (type it without quotes).
2. **Deployments → ⋯ on the top deployment → Redeploy**.
3. The build log shows `Owner login reset: ZDEV-EMP-0001 (…)`. Sign in with that email and the new password.
4. Remove `OWNER_RESET` and `OWNER_PASSWORD`. If `OWNER_RESET` stays, every deploy resets the password and signs the owner out.

## If the build fails

- `P1001` / "Can't reach database server": a connection string is wrong or has extra spaces. Copy it again from Neon.
- `DATABASE_URL is not set`: the variable is missing for the **Production** environment.
- A password error from the owner step: choose a longer or less common `OWNER_PASSWORD` and redeploy.
- Anything else: copy the last 30 lines of the build log and send them over.

A free alternative host (Render) is described in [docs/DEPLOY-RENDER.md](docs/DEPLOY-RENDER.md).
