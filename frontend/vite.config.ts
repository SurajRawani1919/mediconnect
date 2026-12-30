import { copyFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv, type Plugin } from "vite";
import seed from "../shared/seed.json";

/** GitHub Pages has no SPA fallback: give each public route a real file, and 404.html for the rest. */
function staticRoutes(outDir: string): Plugin {
  const routes = ["features", "how-it-works", "pharmacies", "medicines", "contact", "login", "register",
    ...seed.pharmacies.map((p) => `pharmacies/${p.slug}`)];
  return {
    name: "static-routes",
    apply: "build",
    closeBundle() {
      const index = join(outDir, "index.html");
      for (const route of routes) {
        mkdirSync(join(outDir, route), { recursive: true });
        copyFileSync(index, join(outDir, route, "index.html"));
      }
      copyFileSync(index, join(outDir, "404.html"));
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, import.meta.dirname);
  const outDir = join(import.meta.dirname, "dist");
  return {
    base: env.VITE_BASE || "/",
    plugins: [react(), tailwindcss(), ...(mode === "demo" ? [staticRoutes(outDir)] : [])],
    build: { outDir },
    server: { port: 5173, fs: { allow: [".."] }, proxy: { "/api": env.VITE_PROXY || "http://127.0.0.1:8000" } },
  };
});
