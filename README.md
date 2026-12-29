# epub.co.il site pipeline

One build for the whole site. `site.sh OUT` clones the repo, builds the Astro hub (`feature/knowledge-hub`) and the writer (`feature/writer`), takes the reader as-is (`feature/reader-v2:reader/`), and assembles one folder: hub at `/`, reader at `/reader/`, writer at `/writer/`, plus `CNAME`, `.nojekyll` and `deploy.json` (source SHAs + build time).

The short URL `/cover-studio` uses the reader’s `pdf/cover-studio.html` with an absolute module path. The original reader URL stays available for offline and per-book sessions.

Safety: reader and writer are copied after the hub, from their own branches, so a hub build cannot wipe them. Guards fail the build if key files are missing (`/reader/`, `/writer/`, their service workers and manifests, `hebrew.epub`, `CNAME`, sitemap entries) or if the hub has fewer than 30 pages.

Deploy today (box): `deploy-main.sh` runs `site.sh`, replaces the tree of `main` in one normal commit (never forced), pushes, and runs `smoke.sh`, which waits until the live `/deploy.json` shows the new build and then checks `/`, `/cover-studio`, `/reader/`, `/writer/`, `/hebrew.epub` and more for 200.

Actions (ready, not enabled): `workflows/deploy.yml` does the same build and deploys with Pages from Actions, then smoke-checks. Enabling it needs a token with the `workflow` scope to push `.github/workflows/`, then switching Pages to `build_type=workflow`. Until then, Pages serves `main` (legacy build).
