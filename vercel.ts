import type { VercelConfig } from "@vercel/config/v1";
import { isIP } from "node:net";

// Vercel serves the Vite bundle. Keep SQLite, sessions, media and FFmpeg on
// the same persistent origin, including for Range requests and uploads.
const value = process.env.API_ORIGIN?.trim();
const api = value ? new URL(value) : null;
if (
  api &&
  (api.protocol !== "https:" ||
    api.username ||
    api.password ||
    api.pathname !== "/" ||
    api.search ||
    api.hash ||
    isIP(api.hostname) ||
    !api.hostname.includes(".") ||
    api.hostname.endsWith(".localhost") ||
    [
      process.env.VERCEL_URL,
      process.env.VERCEL_PROJECT_PRODUCTION_URL,
      "cosmo-hacks-project.vercel.app",
    ].includes(api.hostname))
)
  throw Error(
    "API_ORIGIN must be a separate HTTPS backend origin without credentials or a path.",
  );
const config: VercelConfig = {
  framework: null,
  buildCommand: "npm run build",
  outputDirectory: "dist",
  rewrites: [
    ...(api
      ? [{ source: "/api/:path*", destination: api.origin + "/api/:path*" }]
      : []),
    { source: "/demo", destination: "/index.html" },
    { source: "/dashboard", destination: "/index.html" },
    { source: "/settings", destination: "/index.html" },
  ],
};
export default config;
