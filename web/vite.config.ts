import { defineConfig } from "vite";
export default defineConfig({
  define: {
    "import.meta.env.STATIC_DEMO": JSON.stringify(
      !!process.env.VERCEL && !process.env.API_ORIGIN?.trim(),
    ),
  },
});
