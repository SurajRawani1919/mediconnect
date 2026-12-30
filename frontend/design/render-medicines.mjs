/** Renders every seeded medicine to src/assets/medicines/<id>.webp. Run `npx vite --port 5231 --host 127.0.0.1` first. */
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright-core";
const out = new URL("../src/assets/medicines/", import.meta.url); mkdirSync(out, { recursive: true });
const b = await chromium.launch({ channel: "msedge", args: ["--use-angle=default", "--enable-gpu", "--ignore-gpu-blocklist"] }), p = await b.newPage();
p.on("response", (r) => r.status() > 399 && console.log(r.status(), r.url())); p.on("pageerror", (e) => console.log("error", e.message)); p.on("console", (m) => m.type() === "error" && console.log(m.text()));
await p.goto("http://127.0.0.1:5231/design/render.html"); await p.waitForFunction(() => window.ready, null, { timeout: 12000 });
for (const id of await p.evaluate(() => window.ids)) { const u = await p.evaluate((i) => window.shoot(i), id); writeFileSync(new URL(`${id}.webp`, out), Buffer.from(u.split(",")[1], "base64")); }
await b.close(); console.log("done");
