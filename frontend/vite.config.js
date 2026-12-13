import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

// Preload the display face (Newsreader, Latin subset) so headlines don't swap after first paint.
// The file name is hashed at build time, so it is read from the bundle.
const preloadDisplayFont = () => ({
  name: "preload-display-font",
  transformIndexHtml: {
    order: "post",
    handler(html, ctx) {
      const file = Object.keys(ctx.bundle ?? {}).find((name) => /newsreader-latin-opsz-normal.*\.woff2$/.test(name));
      if (!file) return html;
      const tag = `<link rel="preload" href="/${file}" as="font" type="font/woff2" crossorigin />`;
      return html.replace("</head>", `    ${tag}\n  </head>`);
    },
  },
});

// In development the Vite dev server proxies /api to Django, so the browser sees
// one origin: session and CSRF cookies just work and no CORS is needed.
// (In production put both behind one domain, e.g. nginx: / -> dist, /api -> gunicorn.)
export default defineConfig({
  plugins: [react(), preloadDisplayFont()],
  server: {
    port: 5173,
    proxy: {
      "/api": { target: process.env.API_PROXY_TARGET || "http://127.0.0.1:8000", changeOrigin: false },
    },
  },
  test: {
    environment: "jsdom",
    setupFiles: "./src/test/setup.js",
    css: false,
    globals: true,
  },
});
