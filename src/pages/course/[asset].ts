import type { APIRoute } from "astro";
import { readdir, readFile } from "node:fs/promises";
import JSZip from "jszip";

export const getStaticPaths = () =>
  ["harbor.epub", "harbor-source.zip", "cover.png"].map(asset => ({ params: { asset } }));

export const GET: APIRoute = async ({ params }) => {
  const root = "src/course/harbor";
  if (params.asset === "cover.png") {
    return new Response(await readFile(root + "/EPUB/images/cover.png"),
      { headers: { "Content-Type": "image/png" } });
  }
  const archive = new JSZip();
  const source = params.asset === "harbor-source.zip";
  const paths = (await readdir(root, { recursive: true })).sort();
  // OCF requires the uncompressed mimetype record to come first, without extra fields.
  for (const path of ["mimetype", ...paths.filter(p => p.includes("."))]) {
    if (path.startsWith(".") || path.includes("/.")) continue;
    archive.file((source ? "harbor/" : "") + path, await readFile(root + "/" + path), {
      createFolders: false,
      compression: path === "mimetype" ? "STORE" : "DEFLATE",
      date: new Date("2026-12-29T12:00:00Z"),
    });
  }
  const bytes = await archive.generateAsync({ type: "arraybuffer" });
  return new Response(bytes, { headers: {
    "Content-Type": source ? "application/zip" : "application/epub+zip",
    "Content-Disposition": 'attachment; filename="' + params.asset + '"',
  } });
};
