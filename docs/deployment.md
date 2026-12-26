# Cosmo IQ on free plans

For a standalone demo, follow section 1 and skip the hosting setup. Use the repository root in Vercel, Node 24, npm ci, npm run build and dist. Keep Vercel system environment variables enabled. Leave API_ORIGIN unset for demo-only deployments. Preserve any existing working production backend configuration. Test Try Demo and refresh /demo on the preview deployment before merging. Verify the deployed source commit in Vercel. The included MP4 is an original animated drill. Local films and their annotations last until reload. Sample progress and demo profile edits use localStorage on the current browser and origin. Reset demo clears them.

For real accounts, Vercel serves the Vite frontend. It forwards same-origin /api requests to one Render Docker web service. Render runs Express, the existing password and session logic, and FFmpeg. Supabase provides Postgres and a private Storage bucket. Supabase Auth is unused. No browser receives database, storage, mail or AI credentials.

Render Free can sleep and lose local files. Only temporary conversion files belong on its disk. Supabase Free has storage, database and bandwidth limits and may pause inactive projects. Use existing free accounts and small authorized samples. Decline upgrades, paid add-ons, paid disks, paid compute and charges. Check current dashboards before deploying. Leave AI credentials unset for a zero-spend demo. Use only plans you qualify for.

## 1. Review GitHub history first

The development repository is anishmanthena123/Cosmo-Hacks-Project. Commit c12fa90 on main implements email/password signup with optional athlete settings. The feature/browser-demo branch builds on it. The reported Vercel source is anishmanthena03/cosmo-hacks-project. Confirm the spelling, ownership and your access. A GitHub “Repository not found” error can mean a private repository. Stop if read access fails. Do not initialize a replacement repository.

Open the Vercel project → Settings → Git and check the repository. Under Settings → Environments → Production check the tracked branch. The GitHub default branch can differ. Check the Production deployment's Source commit. In a fresh directory on a machine signed into both GitHub accounts, run the following in Bash or Git Bash. Replace main on the PROD line if Vercel shows another production branch.

```bash
git clone https://github.com/anishmanthena03/cosmo-hacks-project.git cosmo-review
cd cosmo-review
PROD=main
git fetch origin
git switch --no-track -c review/cosmo-hosting "origin/$PROD"
git remote add development https://github.com/anishmanthena123/Cosmo-Hacks-Project.git
git fetch development
git status --short
git rev-parse "origin/$PROD" development/feature/browser-demo
git log --oneline --left-right "origin/$PROD...development/feature/browser-demo"
git diff --stat "origin/$PROD" development/feature/browser-demo
git bundle create ../cosmo-before-sync.bundle --all
git bundle verify ../cosmo-before-sync.bundle
git merge-base "origin/$PROD" development/feature/browser-demo
```

Keep the backup private. If the review branch name already exists, choose another unused name. If the destination already includes the deployment commit, no merge is needed. Otherwise, when merge-base prints a common ancestor, run

```bash
git merge --no-ff --no-commit development/feature/browser-demo
```

If there is no common ancestor, first confirm both projects are the same app. For independently initialized copies only, use this alternative on the review branch

```bash
git merge --no-ff --no-commit --allow-unrelated-histories development/feature/browser-demo
```

Review both sides of every conflict, including deployment settings. Preserve destination-specific work. Stage only reviewed files with git add followed by their paths. To cancel an in-progress merge run git merge --abort. Never use a blanket overwrite or force push. If an existing vercel.json conflicts with vercel.ts, reconcile the existing rules into one configuration before proceeding. Check for secrets and private data in both histories. If Git reports unrelated project content, stop.

```bash
git diff --cached --stat
git diff --cached --check
git status
npm ci
npm run lint
npm run typecheck
npm test
git commit -m "Integrate Cosmo authentication and persistent hosting"
git push -u origin HEAD
```

Use Node 24, FFmpeg, ffprobe and Chromium with H.264 support. Set CHROMIUM to the browser executable if needed. Open a GitHub pull request from the new review branch into the verified production branch. Review Files changed. Verify the preview before merging. Never push directly to the production branch. A preview without API_ORIGIN runs in demo-only mode. Use separate test data for untrusted preview branches.

## 2. Configure Supabase

1. Create or select a **Free** project in a region close to Render. Use a dedicated project to limit the impact of the server-only storage key. Record the project URL. Do not paste passwords or keys in chat, Git or frontend variables.
2. In SQL Editor, create the runtime login once if it does not already exist with `CREATE ROLE cosmo_app LOGIN;`. Set a unique password securely. For example, use psql with the admin connection details from Connect → Session pooler, with certificate verification and a password prompt. Replace the example host, project reference and CA path. Use the project certificate from Database settings when required.

```bash
psql "host=POOLER_HOST port=5432 dbname=postgres user=postgres.PROJECT_REF sslmode=verify-full sslrootcert=/path/to/ca.crt" -W
```

Inside psql run `\password cosmo_app` and enter the new password at the prompts. Exit with `\q`. Keep the password in a password manager. Do not put the admin password on Render.

3. Run the entire [Supabase migration](../migrations/supabase.sql) in SQL Editor as project administrator. It creates the private cosmo schema, tables and indexes, then grants the runtime login only schema usage, data operations and sequence usage. Keep cosmo out of the Data API exposed schemas. Grant no access to anon or authenticated. Ownership checks happen in Express. Do not run SQLite migrations 001 and 002 in PostgreSQL.
4. For DATABASE_URL use Connect → Session pooler, port 5432, with the custom login and percent-encoded password. Format it as `postgresql://cosmo_app.PROJECT_REF:ENCODED_PASSWORD@POOLER_HOST:5432/postgres`. Omit query parameters. The session pooler supports IPv4 and keeps the schema search path. Avoid transaction pooling. TLS verification is mandatory. If the provided endpoint uses a private CA, supply its PEM as DATABASE_CA, including BEGIN and END lines. The server accepts real newlines or literal backslash-n sequences.
5. Storage → New bucket → name **films** → Public off. Allow application/octet-stream and object sizes of at least 16 MiB. No anonymous read/write policies or public links. Get the legacy service_role JWT from Project Settings → API Keys for the server. The application verifies the bucket is private on startup. Never use the anon key or put the service role in VITE_*.
6. This creates an empty hosted database. It never copies or replaces a local database. If any machine already has real accounts, stop the old server and back up the whole DATA_DIR including SQLite files, originals and derivatives. Keep that copy private. Do not switch those users until an explicit import has preserved IDs, password digests, JSON, clip relationships and media, with counts and sign-in verified. The local SQLite mode remains available. Git synchronization does not migrate user data.

## 3. Create the Render backend

Render Dashboard → New → Web Service → Git Provider. Connect the verified repo and the reviewed branch for initial testing. Choose Docker, root repository directory, ./Dockerfile, one instance, Free, no disk, auto-deploy off. Use /api/health as health check. Alternatively import [render.yaml](../render.yaml) as a Blueprint, checking Free before applying. Do not create both services. After PR merge switch the service branch to the verified production branch and manually deploy its latest commit.

Docker installs Node 24 and FFmpeg and runs npm ci --omit=dev --no-audit --no-fund. Leave Render build and Docker command overrides empty. The image starts with npm run start:api and binds 0.0.0.0 on the injected PORT. No frontend build runs on Render. The bare root of the API service returns 404 by design. Use /api/health.

| Render setting | Value |
| --- | --- |
| DATABASE_URL | Session pooler URI from step 2 |
| DATABASE_CA | Optional CA PEM if the endpoint requires it |
| SUPABASE_URL | https://PROJECT_REF.supabase.co |
| SUPABASE_SERVICE_ROLE_KEY | Private service_role JWT |
| SUPABASE_BUCKET | films |
| SECURE_COOKIE | 1 |
| DATA_DIR | Docker defaults to /tmp/cosmo, temporary files only |
| REQUIRE_EMAIL_VERIFICATION | 0 for original email/password signup, 1 only after testing mail |
| RESEND_API_KEY and SMTP_FROM | Optional HTTPS mail delivery using an existing authorized sender and free allowance |
| SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM | Alternative on hosts allowing SMTP. Render Free restricts common SMTP ports. |
| AI_URL, AI_MODEL, AI_KEY | Optional. Leave unset to avoid charges. |

Password recovery requires working mail. Do not enable verification without working delivery. No email provider is provisioned automatically. Only the backend reads credentials. Render may take time to wake. Check the logs for a successful start. Copy the assigned HTTPS service origin without a trailing /api. A private Codex preview or local address cannot serve as this origin.

## 4. Connect Vercel and release

In the correct Vercel project, use root directory ./, Node 24 and framework Other. Remove stale overrides after recording them. The [Vercel config](../vercel.ts) sets build command npm run build, output dist and same-origin rewrites. Install command is npm ci. Set **API_ORIGIN** in Settings → Environment Variables → Production to the actual Render HTTPS origin with no credentials, query or path. This is the only Vercel variable needed. Keep backend secrets out of Vercel. Do not point it back at the Vercel frontend. Configure Preview only for trusted branches with a test backend.

Once the PR is approved, merge it, preferably with a merge commit so both histories remain reachable. Check Render is running the merged source. Vercel normally deploys the tracked production branch automatically. Check Deployments → Source for the merged commit. For a changed environment variable choose the correct deployment → Redeploy without build cache. Never promote a build from an unrelated repository. For rollback use the previous known-good Vercel deployment and matching Render revision. Retain database backups.

## 5. Production acceptance checks

Replace the Render host and verify the Vercel domain before running these read-only checks.

```bash
BACKEND=https://YOUR-SERVICE.onrender.com
SITE=https://cosmo-hacks-project.vercel.app
curl -i "$BACKEND/api/health"
curl -i "$SITE/api/health"
curl -i "$SITE/api/data"
curl -i "$SITE/dashboard"
```

Both health endpoints should return 200 with {"ok":true}. Signed-out data must return 401. The dashboard HTML should return 200 and show sign-in when logged out. A working backend health check and failing Vercel health check point to routing, origin or deployment selection. Check the source SHA and API_ORIGIN. The static frontend alone cannot answer /api/auth.

1. In a private window create a test account with just email and password. Verify email if enabled. Confirm /api/auth returns JSON, a Secure HttpOnly cookie is set after authentication and /dashboard loads. Refresh, save optional settings, sign out and sign in. Test reset with an inbox you control if configured.
2. Upload an authorized short MP4 under 3 MB with an opponent name. Watch POST /api/upload and GET /api/data in Network. Expect conversion then Manual review when AI is off. Tag a play, add a note and test seeking. Range GET /api/video/ID should return 206. Check Storage for owner/video paths with original and playback parts.
3. In another signed-in account, requesting that video must return 404. In a signed-out browser it must return 401. Restart the Render service. Sign back in if needed. Confirm settings, tags and playback survive. Delete the test film and confirm the private objects and associated events disappear.
4. Test one larger authorized clip within quota. The app accepts up to 1 GiB locally but free hosting limits are lower. Private originals plus converted copies, temporary space, upload timeouts and bandwidth all count. Storage uses 16 MiB parts after receipt. Browser uploads still use a single request through Vercel. If a provider returns 413, use shorter clips and check its request limits. A free service can sleep mid-job. Interrupted processing is retried on startup. A terminated upload before database insertion may leave orphan parts. Review storage usage before removing any orphan manually.

Free plan references: [Render](https://render.com/docs/free), [Supabase](https://supabase.com/pricing), [Vercel](https://vercel.com/docs/limits).
