import { defineConfig } from "vite";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
export default defineConfig({
  base: "/writer/",
  plugins: [
    {
      name: "writer-offline",
      apply: "build",
      closeBundle() {
        const files = readdirSync("dist", {
          recursive: true,
          withFileTypes: true,
        })
          .filter((x) => x.isFile() && x.name !== "sw.js")
          .map((x) => (x.parentPath + "/" + x.name).split("dist/").pop())
          .sort();
        const h = createHash("sha256");
        files.forEach((f) => h.update(f).update(readFileSync("dist/" + f)));
        writeFileSync(
          "dist/sw.js",
          `const name='writer-shell-${h.digest("hex").slice(0, 12)}',files=${JSON.stringify(files.map((f) => "/writer/" + f))};
self.oninstall=e=>e.waitUntil(caches.open(name).then(c=>c.addAll(files)));
self.onmessage=e=>{if(e.data==='update')self.skipWaiting()};
self.onactivate=e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('writer-')&&k!==name).map(k=>caches.delete(k)))).then(()=>clients.claim()));
self.onfetch=e=>{const u=new URL(e.request.url);if(e.request.method==='GET'&&u.origin===location.origin&&u.pathname.startsWith('/writer/'))e.respondWith(caches.open(name).then(async c=>await c.match(e.request.mode==='navigate'?'/writer/index.html':e.request,{ignoreVary:true})||fetch(e.request)))};
`,
        );
      },
    },
  ],
});
