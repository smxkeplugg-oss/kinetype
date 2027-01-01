// Kinetype registry API - Cloudflare Worker + D1
// Routes:
//   GET  /api/health
//   GET  /api/stats
//   GET  /api/clips?limit=&style=
//   POST /api/clips                  register a clip (seed is unique)
//   GET  /api/clips/:id              fetch one clip (counts a view)
//   POST /api/clips/:id/download     count a download

const STYLES = ['hardcut', 'bounce', 'slide', 'typewriter', 'zoompunch', 'kineticgrid'];
const BGS = ['ink', 'navy', 'paper', 'crimson', 'void'];
const WEIGHTS = [500, 700, 800, 900];
const HEX = /^#[0-9a-fA-F]{6}$/;
const SEED_RE = /^[A-Za-z0-9_-]{4,32}$/;
const ID_CHARS = 'abcdefghijkmnpqrstuvwxyz23456789';

function allowedOrigin(request, env) {
  const origin = request.headers.get('Origin') || '';
  const list = (env.ALLOWED_ORIGINS || 'https://kinetype-f22.pages.dev')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (origin && list.includes(origin)) return origin;
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return origin;
  return list[0] || '';
}

function cors(request, env) {
  const origin = allowedOrigin(request, env);
  const h = {
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
  if (origin) h['Access-Control-Allow-Origin'] = origin;
  return h;
}

function json(data, status, request, env) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...cors(request, env) },
  });
}

function randomId(len) {
  const bytes = new Uint8Array(len);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < len; i++) out += ID_CHARS[bytes[i] % ID_CHARS.length];
  return out;
}

async function sha256Hex(input) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function canonical(p, seed) {
  return JSON.stringify([
    p.text,
    p.style,
    p.accent.toUpperCase(),
    Number(p.speed),
    Number(p.weight),
    p.bg,
    Number(p.duration),
    seed,
  ]);
}

function rowToClip(r) {
  return {
    id: r.id,
    seed: r.seed,
    contentHash: r.content_hash,
    text: r.text,
    style: r.style,
    accent: r.accent,
    speed: r.speed,
    weight: r.weight,
    bg: r.bg,
    duration: r.duration,
    createdAt: r.created_at,
    views: r.views,
    downloads: r.downloads,
  };
}

async function bump(env, key, by) {
  return env.DB.prepare(
    'INSERT INTO counters (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = value + ?'
  )
    .bind(key, by || 1, by || 1)
    .run();
}

function validate(body) {
  if (!body || typeof body !== 'object') return { error: 'Body must be JSON.' };
  const text = String(body.text || '').replace(/\s+/g, ' ').trim();
  if (!text) return { error: 'Text is required.' };
  if (text.length > 60) return { error: 'Text must be 60 characters or less.' };
  const style = String(body.style || '');
  if (!STYLES.includes(style)) return { error: 'Unknown style.' };
  const bg = String(body.bg || '');
  if (!BGS.includes(bg)) return { error: 'Unknown background.' };
  const accent = String(body.accent || '');
  if (!HEX.test(accent)) return { error: 'Accent must be a hex color.' };
  const weight = Number(body.weight);
  if (!WEIGHTS.includes(weight)) return { error: 'Unknown font weight.' };
  const speed = Number(body.speed);
  if (!(speed >= 0.5 && speed <= 2)) return { error: 'Speed must be between 0.5 and 2.' };
  const duration = Number(body.duration);
  if (!(duration >= 4 && duration <= 8)) return { error: 'Duration must be between 4 and 8 seconds.' };
  const seed = String(body.seed || '');
  if (!SEED_RE.test(seed)) return { error: 'Seed must be 4 to 32 letters, digits, - or _.' };
  return { value: { text, style, accent: accent.toUpperCase(), speed, weight, bg, duration, seed } };
}

async function onRequest(request, env) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';

  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(request, env) });

  if (!env.DB) return json({ error: 'Registry database is not bound.' }, 500, request, env);

  try {
    if (path === '/api/health' && request.method === 'GET') {
      const r = await env.DB.prepare('SELECT 1 AS ok').first();
      return json({ ok: !!r, service: 'kinetype-registry', time: new Date().toISOString() }, 200, request, env);
    }

    if (path === '/api/stats' && request.method === 'GET') {
      const rows = (await env.DB.prepare('SELECT key, value FROM counters').all()).results || [];
      const out = { generations: 0, views: 0, downloads: 0 };
      for (const r of rows) out[r.key] = r.value;
      const total = await env.DB.prepare('SELECT COUNT(*) AS n FROM clips').first();
      out.clips = total ? total.n : 0;
      return json(out, 200, request, env);
    }

    if (path === '/api/clips' && request.method === 'GET') {
      let limit = parseInt(url.searchParams.get('limit') || '24', 10);
      if (!Number.isFinite(limit)) limit = 24;
      limit = Math.max(1, Math.min(48, limit));
      const style = url.searchParams.get('style');
      let rows;
      if (style && STYLES.includes(style)) {
        rows = await env.DB.prepare('SELECT * FROM clips WHERE style = ? ORDER BY created_at DESC, id DESC LIMIT ?').bind(style, limit).all();
      } else {
        rows = await env.DB.prepare('SELECT * FROM clips ORDER BY created_at DESC, id DESC LIMIT ?').bind(limit).all();
      }
      return json({ clips: (rows.results || []).map(rowToClip) }, 200, request, env);
    }

    if (path === '/api/clips' && request.method === 'POST') {
      let body;
      try {
        body = await request.json();
      } catch (e) {
        return json({ error: 'Invalid JSON.' }, 400, request, env);
      }
      const v = validate(body);
      if (v.error) return json({ error: v.error }, 400, request, env);
      const p = v.value;

      const taken = await env.DB.prepare('SELECT id FROM clips WHERE seed = ?').bind(p.seed).first();
      if (taken) return json({ error: 'seed_taken', message: 'This seed is already in the registry.' }, 409, request, env);

      const contentHash = await sha256Hex(canonical(p, p.seed));
      const now = new Date().toISOString();
      let id = randomId(9);
      let inserted = false;
      for (let attempt = 0; attempt < 4 && !inserted; attempt++) {
        try {
          await env.DB.prepare(
            'INSERT INTO clips (id, seed, content_hash, text, style, accent, speed, weight, bg, duration, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)'
          )
            .bind(id, p.seed, contentHash, p.text, p.style, p.accent, p.speed, p.weight, p.bg, p.duration, now)
            .run();
          inserted = true;
        } catch (e) {
          const msg = String(e && e.message);
          if (msg.includes('UNIQUE') && msg.includes('seed')) {
            return json({ error: 'seed_taken', message: 'This seed is already in the registry.' }, 409, request, env);
          }
          id = randomId(9);
        }
      }
      if (!inserted) return json({ error: 'Could not save the clip.' }, 500, request, env);

      await bump(env, 'generations', 1);
      const row = await env.DB.prepare('SELECT * FROM clips WHERE id = ?').bind(id).first();
      return json({ clip: rowToClip(row) }, 201, request, env);
    }

    const m = path.match(/^\/api\/clips\/([a-z0-9]{4,24})(?:\/(download|view))?$/);
    if (m) {
      const id = m[1];
      const action = m[2];
      const row = await env.DB.prepare('SELECT * FROM clips WHERE id = ?').bind(id).first();
      if (!row) return json({ error: 'not_found', message: 'No clip with that id.' }, 404, request, env);

      if (!action && request.method === 'GET') {
        await env.DB.prepare('UPDATE clips SET views = views + 1 WHERE id = ?').bind(id).run();
        await bump(env, 'views', 1);
        row.views += 1;
        return json({ clip: rowToClip(row) }, 200, request, env);
      }
      if ((action === 'download' || action === 'view') && request.method === 'POST') {
        const key = action === 'download' ? 'downloads' : 'views';
        const col = action === 'download' ? 'downloads' : 'views';
        await env.DB.prepare(`UPDATE clips SET ${col} = ${col} + 1 WHERE id = ?`).bind(id).run();
        await bump(env, key, 1);
        const fresh = await env.DB.prepare('SELECT * FROM clips WHERE id = ?').bind(id).first();
        return json({ clip: rowToClip(fresh) }, 200, request, env);
      }
    }

    return json({ error: 'not_found', message: 'Unknown route.' }, 404, request, env);
  } catch (e) {
    return json({ error: 'server_error', message: String(e && e.message ? e.message : e) }, 500, request, env);
  }
}

export default { fetch: onRequest };
