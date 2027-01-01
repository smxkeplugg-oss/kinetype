# Kinetype

Turn a short hook line into a looping 9:16 kinetic-typography clip. Free, no signup, phone first.

**Live site:** https://kinetype-f22.pages.dev
**Registry API:** https://kinetype-api.smokemixlab.workers.dev

## What it does

1. Type a short hook line (up to 60 characters).
2. Pick one of six motion styles: hard cut, bounce, slide, typewriter, zoom punch, kinetic grid.
3. Pick an accent color, speed, font weight and background.
4. Press **Render clip**. The clip is drawn and recorded in your browser.
5. Download the `.webm` video (4 to 8 seconds, loops) and a `.png` poster frame.
6. The clip is saved to the public registry with a seed and a content hash. You get a share link.

Typing, preview, rendering and downloads need no backend. The registry (share links, library, counters) is a separate Cloudflare Worker with a D1 database. If the registry cannot be reached, the studio still renders and downloads.

## Files

| Path | What it is |
| --- | --- |
| `index.html` | Landing page with one live example clip and live counters. |
| `studio.html` | The tool: controls, live preview, render, downloads, share link. |
| `library.html` | Public library of recent clips from the registry. |
| `clip.html?id=...` | Share page for one clip. Plays it from its seed and lets anyone download. |
| `css/base.css` | Tokens, reset, type, buttons, header, stage, footer. |
| `css/pages.css` | Landing, library and clip page styles. |
| `css/studio.css` | Studio controls, preview column, status and share box. |
| `js/engine-core.js` | Engine 1: constants, helpers, seeded RNG, background, caption. |
| `js/engine-styles.js` | Engine 2: hard cut, bounce, slide, zoom punch. |
| `js/engine-frames.js` | Engine 3: typewriter, kinetic grid, frame dispatch, poster frame. |
| `js/engine-record.js` | Engine 4: WebM recorder, PNG poster, seed, download, preview loop. |
| `js/api.js` | Registry client (register, list, get, download counter, stats). |
| `js/ui.js` | Small shared helpers. |
| `js/landing.js`, `js/library.js`, `js/clip.js` | Page logic. |
| `js/studio.js` | Studio 1: state, storage, controls, live preview refresh. |
| `js/studio-run.js` | Studio 2: render, register, share, downloads, init. |
| `worker/api.js` | Cloudflare Worker: registry API. |
| `worker/schema.sql` | D1 schema: `clips` table (unique seed), `counters` table. |

The engine is split into four files only so each file stays small for direct upload. The files share one `window.KTEngine` namespace and run in order.

## Registry API

| Method | Path | What it does |
| --- | --- | --- |
| `GET` | `/api/health` | Health check. |
| `GET` | `/api/stats` | Counters: clips, generations, views, downloads. |
| `GET` | `/api/clips?limit=24&style=hardcut` | Recent clips, newest first. |
| `POST` | `/api/clips` | Register a clip. Returns `201` with `{clip}`, or `409 {"error":"seed_taken"}` if the seed already exists. |
| `GET` | `/api/clips/:id` | One clip. Counts a view. |
| `POST` | `/api/clips/:id/download` | Counts a download. |

Rules the registry enforces:

- `seed` is `UNIQUE` in D1. The same seed is never stored twice. A duplicate seed gets `409`. The studio reacts to `409` by taking a fresh seed and registering once more.
- `content_hash` is SHA-256 of `JSON.stringify([text, style, accent, speed, weight, bg, duration, seed])`. The worker recomputes it and stores its own value.
- `text` is 1-60 characters. `style`, `bg`, `weight`, `accent`, `speed` and `duration` (4-8 s) are validated.
- CORS allows the Pages origin `https://kinetype-f22.pages.dev` and localhost for local testing.

## How the seed works

The seed feeds a small deterministic random number generator (mulberry32 over an FNV hash of the seed string). It changes layout details: slight tilt, decoration pattern (dots, stripes, ring, ruled lines), vertical offset, slide direction, grid start cell and grid step. The same settings and seed always draw the same clip. **New variation** always makes a fresh seed, so it makes a fresh clip. Seeds look like `kt` plus 12 hex characters (48 random bits).

## Motion styles

| Style | Motion |
| --- | --- |
| Hard cut | One word at a time, instant cut, short accent flash. |
| Bounce | Each word drops in and bounces to rest with impact ticks. |
| Slide | Words swing in from alternating sides with speed streaks. |
| Typewriter | The full hook types out in a mono font with a block cursor, then holds. |
| Zoom punch | Each word punches in from a large scale with a ring flash and a small shake. |
| Kinetic grid | A 3x4 tile grid; the active tile fills with the accent color and each word hops to a new tile. |

Every style draws the full hook in a caption bar at the bottom on every frame, plus a thin progress bar at the top. Clip length is `(3.1 + words * 0.34 + characters * 0.03) / speed`, clamped to 4-8 seconds.

## Run locally

No build step. Serve the folder with any static server:

```bash
python3 -m http.server 3000
```

Open `http://localhost:3000/studio.html`. The studio calls the live registry API; localhost origins are allowed by the worker. To point at another API, set `window.KT_API` before `js/api.js` loads.

## Deploy

- Static site: Cloudflare Pages project `kinetype` (Direct Upload), production URL https://kinetype-f22.pages.dev. Pages serves clean URLs, so `/studio.html` redirects (`308`) to `/studio`; links in the app use the `.html` paths and the redirect keeps query strings.
- API: Cloudflare Worker `kinetype-api` on https://kinetype-api.smokemixlab.workers.dev with D1 binding `DB` -> database `kinetype-registry`, and plain-text var `ALLOWED_ORIGINS`.
- To recreate: run `worker/schema.sql` against the D1 database, deploy `worker/api.js` as a module worker, bind D1 as `DB`, set `ALLOWED_ORIGINS`, enable the worker on workers.dev, and upload the static files to a Pages Direct Upload project.

## Limits to know

- Video recording uses `MediaRecorder` with `canvas.captureStream` (VP9/VP8 WebM). It needs a browser that supports WebM recording (Chrome, Edge, Firefox, recent Android browsers). Where it is missing, the studio says so; preview and poster still work.
- Rendering records in real time, so a clip takes about as long as its length. Keep the tab open.
- The `.webm` comes straight from `MediaRecorder`, so it carries no duration in its header. Browsers play it; some editors may show no length until they scan the file.
- Text is drawn with local system fonts (Arial Black / Helvetica / Impact stack). No web fonts are downloaded.
- The registry has no accounts. Anyone can add a clip. There is no moderation, edit or delete.
- No sound. Clips are video only.
