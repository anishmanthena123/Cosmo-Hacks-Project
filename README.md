# Cosmo IQ · Cosmo Hacks

**Don’t just watch film. Learn from it.** A basketball film study app for student athletes. Turn private recordings into a searchable play library, opponent reports, review cards and freeze-frame decision quizzes.

## Run locally

Use Node.js 24, npm and FFmpeg with ffprobe, libx264, AAC and the relevant input decoders. Install Chromium for the browser test. On Debian/Ubuntu the system packages are ffmpeg and chromium. Run from this checkout.

```sh
npm ci
npm run dev
```

For local SQLite development leave hosted database and Supabase variables unset. Open http://localhost:3000. Choose **Create account**. Try Demo opens a browser-only workspace with a labeled simulation. Private accounts start empty. A writable local disk is required. The server creates .data and applies migrations/001.sql and migrations/002.sql at startup. There is no separate migration command. Back up the entire data directory with the server stopped before upgrading.

| Command | Purpose |
| --- | --- |
| npm run dev | Express and Vite development server with hot reload |
| npm run typecheck | Strict TypeScript |
| npm run lint | ESLint |
| npm run build | Type check and produce dist |
| npm start | Serve the production bundle and API after building |
| npm test | Build, run Node tests and launch a separate production server on 3147 and a mail-isolated test server on 3148 with Playwright |

The browser test defaults to /usr/bin/chromium. Set CHROMIUM to another compatible executable with H.264 playback if needed. Tests use ignored .data-test and test-results folders. The generated test patterns and provider fixture are confined to tests. They establish software behavior, not basketball accuracy.

## Film sources

Choose Upload Film → Video file for browser-playable MP4, MOV or WebM. Preview, replace or cancel before the transfer completes. Retry a transfer by submitting again. Conversion and analysis continue in the library. A failed analysis can be retried from the film card. Frame steps use the average server-reported frame rate, with a 30 fps estimate for local demo files.

Video link previews run in the browser. Authorized direct HTTPS links must return an appropriate video MIME type without redirects, permit cross-origin reads and fit within 1 GiB and two hours. Browser memory and free hosting limits can be lower. Dropbox and Drive direct media hosts follow the same rules. Shared Drive and YouTube links use provider embeds where permitted. Dropbox sharing pages and Hudl open externally. Use an authorized file for analysis when a provider restricts downloading. Links are never sent to Express. Only the confirmed video file and its metadata enter the upload pipeline. Demo footage stays local and clears on refresh.

## Accounts and deployment

Sign up with email and password. Athlete fields are optional in Profile Settings. Forgot password uses single-use email codes. See [GitHub synchronization, Render Free, Supabase and Vercel instructions](docs/deployment.md) before deploying. A static dist upload alone cannot serve the API.

## Configuration

No variables are required for manual analysis. Copy .env.example to .env for overrides and restart the process. Never put credentials in the web folder.

| Name | Use |
| --- | --- |
| PORT | Default 3000 |
| DATA_DIR | Private persistent directory outside web and dist. Default .data |
| AI_URL | Full OpenAI-compatible chat completions endpoint for vision and coach requests |
| AI_MODEL | Installed model identifier supporting multiple images and JSON object responses |
| AI_KEY | Optional server-side Bearer token |
| SECURE_COOKIE | Set to 1 behind HTTPS. Leave empty on local HTTP |

For zero API spend, use an existing local vision server, for example AI_URL=http://127.0.0.1:11434/v1/chat/completions with AI_MODEL set to a compatible installed model. The runtime must accept 24 inline JPEGs per request plus the schema and return JSON in choices[0].message.content. Verify model image count, context window, memory and JSON support before the demo. No model is bundled. No particular model has been validated on real game film. Leave the provider unset to avoid sending data. An external endpoint may charge for every analysis window, retry and coach request. Use only with permission, an appropriate privacy agreement and an approved budget.

Without a provider, uploads show **Manual review** and Coach searches saved notes on plays. After enabling a provider, use **Retry** on those videos. Configured means the variables are present. It does not prove connectivity.

## Demo walkthrough

1. Register with email and password. Optionally add a team, jersey, position, next opponent, coach instructions and game date in Profile Settings.
2. In Upload Film drop a short, authorized recording. Choose Opponent or My team. Match the team spelling to the profile. Include a game identifier. Allow conversion to finish.
3. With AI enabled, review the timeline as detections arrive. Click a marker or search for a play. Verify the team, jersey, confidence, explanation, time range and quiz against the video. Remove incorrect events or edit them. Empty results are possible.
4. For manual review, pause before a play and choose **Tag play**. Enter absolute seconds, observation, tactical cue and optional verified jersey. Choose a shape and click **Draw at current frame**, then click the video. Arrows and moving highlights need two points. Add a quiz with distinct options, correct choice, explanation and a pause inside the play. Save it.
5. Open Scouting Reports. Select a clip under a claim to jump to the evidence. Confirm roster entries in Player Profiles and assign a matchup. Compare own-team tags in the report disclosure.
6. In Flashcards choose a deck. Flip a card, review the video and rate recall. Choose Video quizzes, play to the pause and answer. The original sequence resumes with feedback. Use Next exercise to advance.
7. Ask AI Coach about a tagged play and inspect its links. Open Game Plans for priorities. Start a timed Game Day session, then inspect Performance Analytics. Mark film studied in the film room to update completion.
8. For a pilot, label film independently before viewing detections. Follow [evaluation guidance](docs/architecture.md#evaluation) and export anonymous JSON in Performance Analytics.

## Architecture and scope

React and TypeScript run in the browser. Express serves a same-origin API, SQLite stores structured records and local files hold video. This single-host architecture keeps free development independent of hosted services and supports byte-range playback and local FFmpeg workers. Hosted API mode uses a PostgreSQL session pool and private Supabase Storage instead. Render serves the frontend and API together via npm start in Docker. No secrets belong in the frontend. See [technical notes](docs/architecture.md) for ownership, storage, AI boundaries, annotations and scoring.

This is a single-server hackathon application. Use a trusted private machine. The server listens on all interfaces. Restrict access at the network boundary. Before using real student data in production, add consent and retention workflows, HTTPS, isolated media workers, operational quotas, backups and a security review. No public deployment is included.

## Troubleshooting and limits

- Unsupported media or stalled conversion — check FFmpeg, available space, duration (up to two hours), input resolution (up to nine megapixels) and size (1 GiB). Re-export browser recordings without duration metadata. Jobs run one at a time. Conversion shows a phase, while analysis shows completed window percentage.
- Analysis failed — verify endpoint, image count, permissions and schema. The request timeout is 120 seconds per window. Retry reprocesses the film and skips overlapping same-class plays. Duplicate uploads are detected per account.
- Missing opponent material — match team names exactly, check which side was selected and verify jersey tags. Only one upcoming opponent is active. A new opponent replaces the previous profile selection. Clear stale matchup assignments by selecting a new player.
- Playback — use a browser with H.264 support. Frame stepping uses average FPS. Variable frame rate, occlusion, rapid cuts and distant jerseys limit precision. Manual moving highlights are linear. There is no automated tracking or face identification.
- Coach answers require human verification. Search is lexical with aliases. Dynamic reports, decks and plans are computed from records. Coach instructions are shown first but conflicts with generated advice require human judgment. The app does not support shared coach accounts, real-time collaboration, other sports or automatic roster reconciliation.
