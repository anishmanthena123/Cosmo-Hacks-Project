# Cosmo IQ on free plans

Render serves the complete app on one HTTPS origin. For an existing service check Settings → Build & Deploy → Repository and Branch, then compare the latest successful deployment SHA with the reviewed Git commit. If the service already tracks the development repository, open a pull request from feature/film-workspace into the tracked branch. Skip the cross-repository steps below. A separate frontend service is optional.

Before deploying to an existing Supabase project, back up the database and run the two additive ALTER TABLE statements at the end of migrations/supabase.sql as the schema owner. Existing videos retain their names, ownership and film. Dates for earlier uploads remain unknown.

Render Free can sleep and lose local files. Only temporary conversion files belong on its disk. Supabase Free has storage, database and bandwidth limits and may pause inactive projects. Use existing free accounts and small authorized samples. Decline upgrades, paid add-ons, paid disks, paid compute and charges. Check current dashboards before deploying. Leave AI credentials unset for a zero-spend demo. Use only plans you qualify for.

## 1. Review GitHub history first

The development repository is anishmanthena123/Cosmo-Hacks-Project. Commit c12fa90 on main implements email/password signup with optional athlete settings. The feature/film-workspace branch builds on it. The previously reported separate frontend repository is anishmanthena03/cosmo-hacks-project. Confirm the spelling, ownership and your access. A GitHub “Repository not found” error can mean a private repository. Stop if read access fails. Do not initialize a replacement repository.

Only follow the example below if Render actually tracks the second repository. Substitute the verified destination and branch. In a fresh directory on a machine signed into both GitHub accounts, run the following in Bash or Git Bash. Replace main on the PROD line if Render shows another production branch.

```bash
git clone https://github.com/anishmanthena03/cosmo-hacks-project.git cosmo-review
cd cosmo-review
PROD=main
git fetch origin
git switch --no-track -c review/cosmo-hosting "origin/$PROD"
git remote add development https://github.com/anishmanthena123/Cosmo-Hacks-Project.git
git fetch development
git status --short
git rev-parse "origin/$PROD" development/feature/film-workspace
git log --oneline --left-right "origin/$PROD...development/feature/film-workspace"
git diff --stat "origin/$PROD" development/feature/film-workspace
git bundle create ../cosmo-before-sync.bundle --all
git bundle verify ../cosmo-before-sync.bundle
git merge-base "origin/$PROD" development/feature/film-workspace
```

Keep the backup private. If the review branch name already exists, choose another unused name. If the destination already includes the deployment commit, no merge is needed. Otherwise, when merge-base prints a common ancestor, run

```bash
git merge --no-ff --no-commit development/feature/film-workspace
```

If there is no common ancestor, first confirm both projects are the same app. For independently initialized copies only, use this alternative on the review branch

```bash
git merge --no-ff --no-commit --allow-unrelated-histories development/feature/film-workspace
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

## 3. Configure the Render web service

Render Dashboard → New → Web Service → Git Provider. Connect the verified repo and the reviewed branch for initial testing. Choose Docker, root repository directory, ./Dockerfile, one instance, Free, no disk, auto-deploy off. Use /api/health as health check. Alternatively import [render.yaml](../render.yaml) as a Blueprint, checking Free before applying. Do not create both services. After PR merge switch the service branch to the verified production branch and manually deploy its latest commit.

Docker installs Node 24 and FFmpeg, runs npm ci and npm run build, then prunes development dependencies. Leave build and Docker command overrides empty. Remove any previous start:api override for a full-stack deployment. npm start serves dist and /api on 0.0.0.0 using Render’s injected PORT. No API_ORIGIN is needed.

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

## 4. Release and check

After reviewing the diff, merge the pull request into the verified Render branch. Choose Manual Deploy → Deploy latest commit and compare the source SHA. Keep the previous successful deployment available for rollback.

Open the assigned HTTPS service URL. Check that /, /demo and /dashboard load, /api/health returns 200 and a signed-out request to /api/data returns 401. Open Try Demo and confirm the sample workspace works without signing in. For an existing separate static frontend, keep its current optional API_ORIGIN pointing to this service.

1. In a private window create a test account with just email and password. Verify email if enabled. Confirm /api/auth returns JSON, a Secure HttpOnly cookie is set after authentication and /dashboard loads. Refresh, save optional settings, sign out and sign in. Test reset with an inbox you control if configured.
2. Upload an authorized short MP4 under 3 MB with an opponent name. Watch POST /api/upload and GET /api/data in Network. Expect conversion then Manual review when AI is off. Tag a play, add a note and test seeking. Range GET /api/video/ID should return 206. Check Storage for owner/video paths with original and playback parts.
3. In another signed-in account, requesting that video must return 404. In a signed-out browser it must return 401. Restart the Render service. Sign back in if needed. Confirm settings, tags and playback survive. Delete the test film and confirm the private objects and associated events disappear.
4. Test one larger authorized clip within quota. The app accepts up to 1 GiB locally but free hosting limits are lower. Private originals plus converted copies, temporary space, upload timeouts and bandwidth all count. Storage uses 16 MiB parts after receipt. Uploads use one multipart request to Express. If a provider returns 413, use shorter clips and check its request limits. A free service can sleep mid-job. Interrupted processing is retried on startup. A terminated upload before database insertion may leave orphan parts. Review storage usage before removing any orphan manually.

Free plan references: [Render](https://render.com/docs/free), [Supabase](https://supabase.com/pricing), [Vercel](https://vercel.com/docs/limits).
