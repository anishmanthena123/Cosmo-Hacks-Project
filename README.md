# Cosmo IQ

Basketball film study without accounts. Open the dashboard, choose **Upload Film**, **Import Video Link** or **Try Sample Film**, then tag a play in Film Room. The included sample is an original animated drill with fictional opponents and prewritten examples. No sample data is added until you choose it.

## Start

Use Node 24 and npm. No database, migration, account, mail service, storage service or AI key is needed.

```sh
npm ci
npm run build
npm start
```

Open http://localhost:3000 on the same computer. For development use npm run dev. Production listens on 0.0.0.0 at PORT (default 3000). Use HTTPS for hosted installations. See [Render setup](docs/deployment.md).

## Study and storage

- Use browser-decodable MP4, MOV or WebM up to 1 GiB and two hours. H.264 MP4 is recommended. Frame stepping estimates 30 fps for local recordings. No server transcoding runs.
- For direct browser imports, use an authorized HTTPS video URL with a supported media type, no redirects and cross-origin reads enabled. The browser contacts that host without credentials. YouTube and Google Drive sharing links allow provider previews where available. Dropbox sharing links and Hudl open externally. Use an authorized file for restricted sources. A preview alone cannot be analyzed.
- Add opponent and athlete details in Profile or Settings if useful. Tag plays, draw timed overlays, attach decision questions, add bookmarks and save notes. Reports and plans are derived from the saved plays, assignments and instructions. Add custom cards in Flashcards. Study ratings and quiz results update local analytics.
- IndexedDB stores original video blobs and the workspace. Small profile preferences also use localStorage. Use the same browser profile and site address to resume. **Everyone using that browser profile on the same origin can see the library.** There is no cloud recovery. Browser quotas, eviction, clearing site data and private browsing can affect persistence.
- **Settings → Export backup** saves a private, unencrypted .cosmo file including media. Keep it secure. Import replaces the current library after confirmation. Export before changing hosts. Clear saved data removes this site's workspace. Close other tabs and delete any downloaded backups separately.
- Legacy account records and hosted film are never served or imported by this version. Preserve old private storage independently. Never publish storage credentials or copy private film into the web directory.

## Optional AI

Leave all AI variables blank for zero provider spend. Manual tagging, note search and study work offline from the AI service. To enable analysis, configure AI_URL (full trusted OpenAI-compatible chat completions endpoint), AI_MODEL (vision model with JSON support) and AI_KEY on the server only. Use a private local endpoint or enforce a provider-side spending cap. A public endpoint can incur charges even with throttling.

Film Room sends only selected JPEG frames, two per second in windows of up to 12 seconds, when explicitly requested. Full-film analysis skips completed windows. If a rate limit interrupts processing, wait a minute and resume. AI Coach sends the submitted question, coaching instructions and relevant play notes. Obtain appropriate permission for provider processing. Verify all AI suggestions against the footage.

## Verification

Use npm run lint, npm run typecheck and npm test. Tests build the production app, run unit tests and exercise isolated browser contexts. Install Chromium and FFmpeg for the test suite only. CHROMIUM defaults to /usr/bin/chromium. Ports 3147–3149 are used for the production test server and local provider fixture. No external model calls are necessary.
