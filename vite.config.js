import { defineConfig } from "vite";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
const outDir = process.env.WRITER_BUILD_DIR || "dist";
// Content Security Policy (GitHub Pages can't send headers, so it ships as a meta
// tag). Styles stay 'unsafe-inline' for the editor's inline styles and the
// writer's own custom CSS; scripts are same-origin only (plus Google sign-in).
const sync = process.env.VITE_SYNC_URL || "https://sync.epub.co.il";
const csp = [
  "default-src 'self'",
  "script-src 'self' https://accounts.google.com/gsi/client",
  `connect-src 'self' blob: ${sync} ${sync.replace(/^http/, "ws")} https://accounts.google.com/gsi/`,
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style",
  "frame-src 'self' blob: https://accounts.google.com/gsi/",
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");
export default defineConfig({
  build: { outDir },
  base: "/writer/",
  plugins: [
    {
      name: "writer-csp",
      apply: "build",
      transformIndexHtml: (html) =>
        html.replace("<head>", `<head>\n    <meta http-equiv="Content-Security-Policy" content="${csp}" />`),
    },
    {
      name: "writer-offline",
      apply: "build",
      closeBundle() {
        const files = readdirSync(outDir, {
          recursive: true,
          withFileTypes: true,
        })
          .filter((x) => x.isFile() && x.name !== "sw.js")
          .map((x) => (x.parentPath + "/" + x.name).split(outDir + "/").pop())
          .sort();
        const h = createHash("sha256");
        files.forEach((f) =>
          h.update(f).update(readFileSync(outDir + "/" + f)),
        );
        writeFileSync(
          outDir + "/sw.js",
          `const name='writer-shell-${h.digest("hex").slice(0, 12)}',files=${JSON.stringify(files.map((f) => "/writer/" + (f === "index.html" ? "" : f)))};
// The host redirects /writer/index.html to /writer/, and a redirected response cannot answer a navigation, so store clean copies.
const clean=async r=>r.redirected?new Response(await r.blob(),{status:r.status,statusText:r.statusText,headers:r.headers}):r;
self.oninstall=e=>e.waitUntil(caches.open(name).then(c=>Promise.all(files.map(async f=>{const r=await fetch(f,{cache:'reload'});if(!r.ok)throw new Error(f);await c.put(f,await clean(r))}))));
self.onmessage=e=>{if(e.data==='update')self.skipWaiting()};
self.onactivate=e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('writer-')&&k!==name).map(k=>caches.delete(k)))).then(()=>clients.claim()));
self.onfetch=e=>{const u=new URL(e.request.url);if(e.request.method==='GET'&&u.origin===location.origin&&u.pathname.startsWith('/writer/'))e.respondWith(caches.open(name).then(async c=>await c.match(e.request.mode==='navigate'?'/writer/':e.request,{ignoreVary:true})||fetch(e.request)))};
`,
        );
      },
    },
  ],
});
