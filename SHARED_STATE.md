# SHARED_STATE

Updated: 2027-01-01 (turn 1)

## What is live

- GitHub repo: https://github.com/smxkeplugg-oss/kinetype (public)
- Site: https://kinetype-f22.pages.dev (Cloudflare Pages project `kinetype`, Direct Upload)
  - `/` landing, `/studio` tool, `/library` public library, `/clip?id=<id>` share page
- Registry API: https://kinetype-api.smokemixlab.workers.dev (Cloudflare Worker `kinetype-api`)
  - D1 database `kinetype-registry` (id `d85b1cb4-fab2-4ec8-8c2f-01a1a3d77a14`), binding `DB`
  - Tables: `clips` (id PK, seed UNIQUE, content_hash, text, style, accent, speed, weight, bg, duration, created_at, views, downloads), `counters` (generations, views, downloads)
  - Var `ALLOWED_ORIGINS=https://kinetype-f22.pages.dev`; localhost origins also allowed
  - Worker enabled on workers.dev subdomain `smokemixlab`

## Last verified commit SHA and URL

- Live URL: https://kinetype-f22.pages.dev
- Registry URL: https://kinetype-api.smokemixlab.workers.dev
- Last verified app commit SHA: `a739c219aafa16c423cddf7e685caaabbae0d487` (README commit on `main`; every file in that tree matched the local worktree and the files served live by md5 comparison).
- Pages deployment id `d6f5d656-06e0-4003-a4e9-2ebc098c2320` (short id `d6f5d656`), deployed 2027-01-01. All static files deployed have the same md5 as in commit `a739c219`.
- Worker `kinetype-api` was redeployed from the repo `worker/api.js` at 2027-01-01 04:58 UTC.
- This SHARED_STATE text is updated in a docs-only commit after `a739c219`.

## What was checked live (2027-01-01, final pass ~04:59 UTC)

Registry (curl against the live worker):
- `GET /api/health` -> 200 `{"ok":true}`
- `POST /api/clips` -> 201 with clip, seed and SHA-256 content hash (done from the browser studio)
- `POST /api/clips` with an existing seed (`kta3e9bb0bcf98`) -> 409 `{"error":"seed_taken"}`
- `OPTIONS /api/clips` from origin `https://kinetype-f22.pages.dev` -> 204 with `Access-Control-Allow-Origin` and methods `GET,POST,OPTIONS`
- `GET /api/clips?limit=10` -> 200, 6 clips, all 6 styles
- `GET /api/clips/zzzzzzzzz` -> 404 `not_found`
- `GET /api/stats` -> 200 `{"generations":6,"views":1,"downloads":4,"clips":6}` at the time of the final check

Site (curl): `/`, `/studio`, `/library`, `/clip` -> 200; all CSS/JS assets 200; `/studio.html` -> 308 to `/studio` with query kept.

Browser (Chromium, live site, 390 x 844 viewport, page visibility of 390 CSS px):
- Studio: no sideways scroll (`scrollWidth 375` = `clientWidth 375` inside `innerWidth 390`), body text 18px, every button/link tap target >= 48px, no element past the right edge.
- Studio: live preview animates; style, accent, speed, weight, background controls update preview and clip length.
- Studio: `Render clip` -> status ok, share link `https://kinetype-f22.pages.dev/clip.html?id=xb5bihyhc`, seed + hash shown.
- Studio: `Download .webm` -> file `kinetype-hardcut-kta3e9bb0bcf98.webm`, 497,075 bytes, ffprobe: VP9, 720x1280, matroska/webm.
- Studio: `Download poster PNG` -> file `kinetype-hardcut-kta3e9bb0bcf98.png`, 87,952 bytes, PNG 720x1280.
- Studio: `New variation` -> fresh seed `kta7460bc956c5`, new clip `xb5bihyhc` saved, new share link, status ok.
- Clip page `/clip?id=xb5bihyhc`: loads clip, plays from seed, one view counted, `Download poster PNG` works and download counter goes 0 -> 1; no sideways scroll, taps >= 48px.
- Library `/library`: 6 cards, all 6 styles present, thumbnails drawn, style filter works (Typewriter -> 1 card), live stats line, no sideways scroll.
- Landing `/`: example canvas animates, live counters visible (6 clips, 1 view, 4 downloads at test time), no sideways scroll, taps >= 48px.
- Desktop-width screenshot of the landing page looked right (two-column hero, example clip, sections, counters).

Earlier local test (before deploy, same code bundled as `js/engine.js`): bounce style at 1.25x on paper background rendered and downloaded as VP9 720x1280 `.webm` (764,587 bytes) and PNG poster (70,215 bytes); poster frame viewed and looked right.

## Known limits (not bugs)

- `.webm` from MediaRecorder has no duration in its header. Browsers play it; some editors show no length until they scan the file.
- Pages clean URLs: `.html` links 308 to the extensionless path. Query strings are kept.
- No accounts, no moderation, no delete. Anyone can add a clip to the library.
- No sound.

## Open bugs

- None known right now.

## NEXT UP

- Optional: preview the six styles side by side at 390px on a real phone and tune sizes if needed.
- Optional: add a delete/report path for the public library.
- Optional: add an OG image and page meta for shared clip links.
- Optional: fix `.webm` duration metadata (for example with a small EBML duration patch) so editors show the length.
