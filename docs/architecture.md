# Technical notes

## Hosting modes

The default SQLite deployment uses the local files described below. [Deployment instructions](deployment.md) cover the hosted alternative. In hosted mode the schema in migrations/supabase.sql stores the same IDs, JSON documents, password digests and owner relationships in a private PostgreSQL schema. Application authorization stays in Express. The service_role storage credential is server-only. The API stores original files before queueing, stores playback derivatives before marking them available, and restores inputs for interrupted jobs. It streams authorized byte ranges from private storage using storage.ts. Only one service instance should process this queue. Never use an ephemeral Render disk as the source of truth.

## Storage and access

The application runs as one Node process. migrations/001.sql uses idempotent SQLite DDL with WAL and foreign keys. users stores unique normalized emails, random UUIDs, salted scrypt digests and a validated profile document. sessions holds random seven-day tokens referenced by HttpOnly SameSite=Strict cookies. Keep the database and media directory private. Mutations require X-Cosmo and the API does not enable cross-origin requests.

videos is both the film catalog and durable job record. Team, side and game label are snapshots. The upload digest is unique per owner. Original bytes are kept under a random filename. Only the playback derivative is served through the authenticated video route. The server takes ownership from the session and checks it for reads and writes. Composite owner foreign keys prevent cross-user links. This is application-level authorization, with no database accounts for clients.

items stores Zod-validated event documents (including clip bounds, marks and optional quiz), notes/bookmarks, roster entries, manual cards, chat and evaluations. attempts stores per-item reviews with timestamp, mode, difficulty and outcome. Video deletion cascades to linked items and attempts, removes files and clears the owner's coach conversations to avoid dangling citations. Manual cards and roster records are independent. Editing an event preserves its review history. Use a new play for a materially different quiz.

Reports, observations, decks, plans and learning progress are derived views in web/insights.tsx and web/study.tsx. This avoids maintaining duplicate tables for each representation. Teams and games are labels without a separate scheduling service. Roster edits do not change the jersey on past plays. Correct those tags directly.

## Video and evidence

1. Multer streams an authenticated upload to disk. The server hashes the contents and enqueues conversion. Interrupted jobs are queued again at startup.
2. FFprobe inspects the stream. FFmpeg writes a separate H.264 MP4 with optional AAC audio, then renames it into place. Express supports seeking via range requests.
3. With a provider enabled, FFmpeg samples 640-pixel-wide JPEGs at two frames per second in 12-second windows, deleting temporary frames after each request. The model sees team metadata, instructions, JSON schema and images. Plays crossing windows can be missed or split.
4. shared.ts validates confidence, normalized coordinates, absolute timestamps, annotation bounds, answer indices, distinct options and quiz pause. Invalid windows fail the job. Earlier validated results remain visible. The server creates IDs and rejects overlapping same-type duplicates during analysis. Confidence is model reported or user supplied, not calibrated. Structural checks cannot establish factual correctness.
5. The player draws SVG over the rendered video rectangle using normalized points. The animation loop reads media time, including on seeks. Fixed marks expire at their end. Moving highlights interpolate two endpoints over that interval. Toggle Off to compare. Native platform fullscreen behavior may vary.
6. Coach retrieval ranks event text and jersey matches. The configured model receives up to 25 candidates, profile, roster, missed flags and recent chat. Returned citations must belong to that candidate set. An empty citation set yields insufficient evidence. Citations do not guarantee entailment. Verify each suggestion. Never treat generated text as a verified player identity.

## Study

Film cards use the event phase and time for recognition, with the observation, class, cue and video for feedback. Decision quizzes pause on playback time and resume once the server grades the chosen index. This is low-stakes practice. Answers are available to the client. The scheduler prioritizes mistakes, matchup and due date. Again schedules a minute, Hard a day, Easy doubles the interval by consecutive passes up to 30 days. Early practice remains available.

Readiness averages the percentage of cards with two consecutive passes, the percentage of tagged plays marked studied and overall quiz accuracy. Missing components contribute zero. With no cards the dashboard shows a dash. This is not a prediction of athletic outcomes.

## Evaluation

Obtain permission before collecting data. Use the same target opponent, time limits and comparable recall questions for each session. Record preparation minutes and baseline recall fraction, then study and repeat the assessment. Use an independent reviewer and count each manually labeled event at most once when the classification agrees and the intervals overlap by at least half their union. Record label count, detection count and matches. Precision is matches divided by detections and recall is matches divided by labels. Have a reviewer check report claims against footage and divide correct claims by reviewed claims. Leave zero-denominator metrics undefined. Record satisfaction from 1 to 5. Export includes numerical evaluations and the account's quiz correctness sequence without names, timestamps or footage. Use a separate test account per participant and session to avoid mixing attempts. No real participant outcomes have been measured here.
