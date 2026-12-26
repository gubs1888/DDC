import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
export default defineConfig({
  plugins: [react(), tailwind()],
  server: {
    watch: {
      // Let multi-part saves finish before Vite caches the updated module.
      awaitWriteFinish: { stabilityThreshold: 120, pollInterval: 30 },
    },
  },
});
