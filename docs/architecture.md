# Browser workspace

React renders one workspace per browser profile and origin. IndexedDB stores a versioned snapshot and references to the original media blobs in a single transaction. Revision checks prevent stale tabs overwriting newer saves. Profile preferences in localStorage are used only when revisions match. Playback uses object URLs. Reports, plans and analytics are computed from stored evidence. A backup contains a four-byte big-endian JSON length, a versioned JSON manifest and the original media bytes. Import validates the manifest, clip bounds, relationships and byte counts before replacing the workspace.

Express serves the production bundle, health and optional AI inference. No video upload, retrieval, account, job polling or database endpoints exist. The server accepts only bounded JSON and inline JPEG frames for inference. It never fetches a submitted media link. Responses return on the originating request. No temporary video files or shared results are created. Requests time out and disconnects abort provider calls.

The optional public inference endpoint enforces a same-origin browser header, a 4 MiB request limit, strict schemas, at most two concurrent requests and fixed one-minute limits of 25 per socket peer address and 60 per process. Reverse proxies can cause visitors to share a limit. These are abuse mitigations, not a billing guarantee. Use provider-side quotas. No inference is enabled without all three server configuration values.

The historical SQL files are retained for reference only and excluded from the Docker build.
