import react from "@astrojs/react";
import { defineConfig } from "astro/config";

// `base` defaults to "/" for local dev and is overridden in CI via BASE_PATH (e.g. "/rua-playground"
// for GitHub Pages project sites). It is normalized to end with a slash so every `${BASE_URL}x` join
// is correct (Astro reflects `base` verbatim into import.meta.env.BASE_URL).
const base = (process.env.BASE_PATH || "/").replace(/\/*$/, "/");

export default defineConfig({
  site: process.env.SITE_URL || "https://example.github.io",
  base,
  integrations: [react()],
  markdown: {
    // Shiki has no "rua" grammar; Lua is the closest for docs code fences.
    shikiConfig: { langAlias: { rua: "lua" } },
  },
  vite: {
    worker: { format: "es" }, // emit the Pyodide worker as an ES module
  },
});
