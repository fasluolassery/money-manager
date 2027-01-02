import { readFileSync } from "node:fs";
import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

// The release version lives in the root package.json; Settings shows it (DESIGN 10.7, UI.md 4.11).
const rootPackage = JSON.parse(
  readFileSync(path.resolve(__dirname, "../../package.json"), "utf8"),
) as { version: string };

export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(rootPackage.version) },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: "prompt",
      // Service worker registered via src/lib/register-sw.ts, never inline (DESIGN 7.6)
      injectRegister: false,
      manifest: {
        name: "Outgo",
        short_name: "Outgo",
        description: "Know exactly where your money goes.",
        theme_color: "#F3F1F8",
        background_color: "#F3F1F8",
        display: "standalone",
        scope: "/",
        start_url: "/",
        icons: [
          { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
          {
            src: "/icon-maskable-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      },
      workbox: {
        // Precache only the app's own assets; never cache /api responses (DESIGN 8.7)
        navigateFallback: "index.html",
        // Google's sign-in comes back to /api as a page visit; only the server can answer it.
        navigateFallbackDenylist: [/^\/api\//],
        runtimeCaching: [
          {
            // Match any URL whose path includes /api/ (full URL tested, not pathname)
            urlPattern: /\/api\//,
            handler: "NetworkOnly",
          },
        ],
      },
    }),
  ],
  build: {
    rollupOptions: {
      // Merges tiny files that screens share. As two dozen files they held up the first screen, each
      // waiting for its own round trip (DESIGN 8.10).
      output: { experimentalMinChunkSize: 20_000 },
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    proxy: {
      "/api": "http://localhost:3000",
    },
  },
});
