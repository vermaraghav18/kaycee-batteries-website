// Website editor server: log in, check the session, publish changes.
// Runs as the Netlify Function /.netlify/functions/admin (netlify/functions/admin.mjs, publishes = a commit to GitHub)
// and on this Mac in tools/admin-local.mjs (publishes = writes the files and rebuilds).
// Settings (Netlify environment variables):
//   ADMIN_PASSWORD_HASH  scrypt$<salt hex>$<hash hex>   make one with: node tools/admin-password.mjs
//   SESSION_SECRET       any long random text
//   GITHUB_TOKEN, GITHUB_REPO (owner/name), GITHUB_BRANCH (default main)  only for the Netlify Function
// store = small saved records (Netlify Blobs on Netlify, a folder on this Mac): {get(key), set(key, value), list(prefix)}
//   'password'      a new password set from the editor (overrides ADMIN_PASSWORD_HASH)
//   'lead/<time>-<id>'  one enquiry from a website form (written by netlify/functions/submission-created.mjs)
import crypto from 'node:crypto';

const COOKIE = 'kc_admin';
const DAYS = 14;
const SETTINGS_KEYS = ['brand', 'company', 'slogan', 'since', 'address', 'addressShort', 'phone', 'phoneHref', 'tollFree', 'tollFreeHref', 'mobile', 'mobileHref', 'whatsapp', 'email', 'youtube', 'mapQuery', 'monthly', 'retailers', 'customers', 'hero_before', 'hero_highlight', 'hero_after', 'hero_sub'];

const json = (body, status = 200, headers = {}) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers } });
const sign = (v, secret) => crypto.createHmac('sha256', secret).update(v).digest('hex');
const eq = (a, b) => { const x = Buffer.from(String(a)); const y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };

export function hashPassword(pw) {
  const salt = crypto.randomBytes(16).toString('hex');
  return `scrypt$${salt}$${crypto.scryptSync(pw, salt, 32).toString('hex')}`;
}
function checkPassword(pw, stored) {
  const [kind, salt, h] = String(stored || '').split('$');
  if (kind !== 'scrypt' || !salt || !h) return false;
  return eq(crypto.scryptSync(String(pw), salt, 32).toString('hex'), h);
}
async function currentHash(env, store) {
  try { const r = store && await store.get('password'); if (r && r.hash) return r.hash; } catch { /* fall back to the Netlify setting */ }
  return env.ADMIN_PASSWORD_HASH;
}
// the cookie is tied to the current password: changing it logs out every other browser
const fp = (h) => crypto.createHash('sha256').update(String(h || '')).digest('hex').slice(0, 12);
const token = (env, h) => { const exp = String(Date.now() + DAYS * 864e5); return `${exp}.${sign(exp + '.' + fp(h), env.SESSION_SECRET)}`; };
async function session(req, env, store) {
  const c = (req.headers.get('cookie') || '').split(/;\s*/).find((x) => x.startsWith(COOKIE + '='));
  if (!c || !env.SESSION_SECRET) return false;
  const [exp, sig] = c.slice(COOKIE.length + 1).split('.');
  return Number(exp) > Date.now() && eq(sig || '', sign(exp + '.' + fp(await currentHash(env, store)), env.SESSION_SECRET));
}
// Lockout after wrong passwords: 5 wrong tries from one connection in 15 minutes locks that connection for 15 minutes;
// 30 wrong tries from anywhere in 1 hour locks the login for everyone for 15 minutes (stops guessing from many places).
// Counters live in the store under 'login/...' (the IP is kept only as a short one-way hash).
const LOCK = { ipTries: 5, ipWindow: 15 * 6e4, allTries: 30, allWindow: 60 * 6e4, lockFor: 15 * 6e4 };
const ipOf = (req) => (req.headers.get('x-nf-client-connection-ip') || req.headers.get('x-forwarded-for') || 'local').split(',')[0].trim();
const ipKey = (req) => 'login/ip-' + crypto.createHash('sha256').update(ipOf(req)).digest('hex').slice(0, 16);
const ALL_KEY = 'login/all';
async function lockedUntil(store, key, now) { if (!store) return 0; const r = await store.get(key).catch(() => null); return r && r.until > now ? r.until : 0; }
async function noteWrong(store, key, tries, windowMs, now) {
  if (!store) return;
  const r = (await store.get(key).catch(() => null)) || {};
  const fresh = !r.first || now - r.first > windowMs || (r.until && r.until <= now);
  const n = fresh ? 1 : (r.n || 0) + 1;
  await store.set(key, { n, first: fresh ? now : r.first, until: n >= tries ? now + LOCK.lockFor : 0 }).catch(() => {});
}
const lockMsg = (until, now) => { const m = Math.max(1, Math.ceil((until - now) / 6e4)); return `Too many wrong passwords. For safety the editor is locked for ${m} more minute${m === 1 ? '' : 's'}. Try again after that, or ask Growvia.`; };

const cookie = (req, value, maxAge) => `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${new URL(req.url).protocol === 'https:' ? '; Secure' : ''}`;

// keep only plain inline formatting in edited text
function clean(html) {
  return String(html || '')
    .replace(/<\s*(script|style|iframe|object|embed|form|input|textarea)[\s\S]*?(<\/\s*\1\s*>|$)/gi, '')
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|src)\s*=\s*("|')\s*javascript:[^"']*\2/gi, '$1="#"')
    .slice(0, 20000);
}
const str = (v, n = 2000) => String(v ?? '').slice(0, n);
const cleanMd = (t, n = 80000) => String(t || '')
  .replace(/<\s*(script|style|iframe|object|embed|form|input|textarea)[\s\S]*?(<\/\s*\1\s*>|$)/gi, '')
  .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '').replace(/javascript:/gi, '').replace(/\r\n/g, '\n').slice(0, n);
const num = (v, min, max) => { const n = Number(v); return v !== '' && v != null && Number.isFinite(n) && n >= min && n <= max ? n : null; };
const okPath = (p) => typeof p === 'string' && /^\/img\/[\w./-]+\.(webp|png|jpe?g|svg)$/i.test(p) && !p.includes('..');
export const RANGE_KEYS = ['Car / SUV', 'Truck, Bus & Tractor', 'Inverter & Tubular', 'E-Rickshaw', 'Golf Cart'];
export const MODEL_RE = /^[A-Za-z0-9-]{2,20}$/;

/** A battery as saved in content/products/<model>.json. Returns null if a required fact is missing. */
export function cleanProduct(p, model) {
  if (!p || typeof p !== 'object' || p.model !== model || !MODEL_RE.test(model) || !RANGE_KEYS.includes(p.category)) return null;
  const o = {
    category: p.category, series: str(p.series, 80), model,
    capacity_ah_c20: num(p.capacity_ah_c20, 1, 5000),
    length_mm: num(p.length_mm, 10, 3000), width_mm: num(p.width_mm, 10, 3000), height_mm: num(p.height_mm, 10, 3000),
    layout: ['L', 'R', 'L/R'].includes(p.layout) ? p.layout : null,
    applications: str(p.applications, 6000).trim(),
    render: /^[A-Za-z0-9-]{0,20}$/.test(p.render || '') ? (p.render || '') : '',
    warranty_months: p.warranty_months === '' || p.warranty_months == null ? null : num(p.warranty_months, 0, 600),
    voltage: /^\d{1,2}V$/.test(p.voltage || '') ? p.voltage : '12V',
    source: str(p.source, 400), render_is_family: !!p.render_is_family, full_charge_sg: str(p.full_charge_sg, 60),
    order: num(p.order, 0, 1e6) ?? 999,
  };
  if (o.capacity_ah_c20 == null || o.length_mm == null || o.width_mm == null || o.height_mm == null || !o.applications) return null;
  if (p.note) o.note = str(p.note, 600);
  if (p.capacity_on_label && /^\d{1,4}AH@C20$/i.test(p.capacity_on_label)) o.capacity_on_label = p.capacity_on_label.toUpperCase();
  if (p.bci_group) o.bci_group = str(p.bci_group, 20);
  if (num(p.capacity_ah_c5, 1, 5000) != null) o.capacity_ah_c5 = Number(p.capacity_ah_c5);
  if (okPath(p.image)) o.image = p.image;
  if (okPath(p.imageSm)) o.imageSm = p.imageSm;
  if (!o.render && !o.image) return null; // needs a picture
  if (p.hidden) o.hidden = true;
  if (p.bestSeller) o.bestSeller = true;
  if (p.added) o.added = str(p.added, 40);
  return o;
}
export const ytId = (u) => { const s = String(u || '').trim(); if (/^[\w-]{11}$/.test(s)) return s; const m = s.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/); return m ? m[1] : null; };
const VIDEO_KEYS = ['plant', 'car', 'truck', 'tractor', 'erick'];
function cleanVideos(v) {
  const vid = (x) => (x && ytId(x.id) ? { id: ytId(x.id), title: str(x.title, 160).trim() || 'Kaycee video' } : null);
  const o = {};
  for (const k of VIDEO_KEYS) { const x = vid(v[k]); if (!x) return null; o[k] = x; }
  o.more = (Array.isArray(v.more) ? v.more : []).slice(0, 40).map(vid).filter(Boolean);
  return o;
}
function cleanFaq(f) {
  if (!f || !Array.isArray(f.cats)) return null;
  const o = { intro: str(f.intro, 1000), cats: [], intro_hi: str(f.intro_hi, 1000) };
  for (const c of f.cats.slice(0, 30)) {
    const cat = { cat: str(c.cat, 120).trim(), items: [] }; if (c.cat_hi) cat.cat_hi = str(c.cat_hi, 120);
    if (!cat.cat) continue;
    for (const i of (Array.isArray(c.items) ? c.items : []).slice(0, 80)) {
      const q = str(i.q, 400).trim(); const a = cleanMd(i.a, 6000).trim(); if (!q || !a) continue;
      const it = { q, a, home: !!i.home }; if (i.q_hi) it.q_hi = str(i.q_hi, 400); if (i.a_hi) it.a_hi = cleanMd(i.a_hi, 8000);
      cat.items.push(it);
    }
    if (cat.items.length) o.cats.push(cat);
  }
  return o.cats.length ? o : null;
}
const okGuide = (t) => /^---\n(?:[\s\S]*?\n)?title:[ \t]*\S[\s\S]*?\n---\n/.test(t);


function buildFiles(body) {
  const files = []; const problems = [];
  const rev = Date.now().toString(36) + crypto.randomBytes(3).toString('hex');
  const e = body.edits || {};
  const edits = (Array.isArray(e.edits) ? e.edits : []).slice(0, 3000).map((x) => ({
    tag: str(x.tag, 12).toUpperCase().replace(/[^A-Z0-9]/g, ''), from: str(x.from, 5000), html: clean(x.html), orig: clean(x.orig),
    ...(x.hi ? { hi: str(x.hi, 5000) } : {}), ...(x.page ? { page: str(x.page, 300) } : {}), ...(x.at ? { at: str(x.at, 40) } : {}),
  })).filter((x) => x.tag && x.from);
  const images = (Array.isArray(e.images) ? e.images : []).slice(0, 500).filter((x) => okPath(x.from) && okPath(x.to) && (!x.toSm || okPath(x.toSm)))
    .map((x) => ({ from: x.from, to: x.to, ...(x.toSm ? { toSm: x.toSm } : {}), ...(x.page ? { page: str(x.page, 300) } : {}), ...(x.at ? { at: str(x.at, 40) } : {}) }));
  files.push({ path: 'content/edits.json', content: JSON.stringify({ rev, edits, images }, null, 2) + '\n' });

  if (body.settings && typeof body.settings === 'object') {
    const s = {};
    for (const k of SETTINGS_KEYS) if (k in body.settings) s[k] = typeof body.settings[k] === 'number' ? body.settings[k] : str(body.settings[k], 500);
    const ga = String(body.settings.gaId || '').trim().toUpperCase();
    if (/^G-[A-Z0-9]{4,15}$/.test(ga)) s.gaId = ga; else if (ga) problems.push('Google Analytics ID must look like G-XXXXXXX');
    if (SETTINGS_KEYS.every((k) => k in s)) files.push({ path: 'content/settings.json', content: JSON.stringify(s, null, 2) + '\n' });
  }
  for (const [model, p] of Object.entries(body.products || {})) {
    const o = cleanProduct(p, model);
    if (!o) { problems.push(`Battery ${str(model, 20)}: a required fact is missing (range, capacity, size, vehicles/uses or photo)`); continue; }
    files.push({ path: `content/products/${model.toLowerCase()}.json`, content: JSON.stringify(o, null, 2) + '\n' });
  }
  if (body.videos) { const v = cleanVideos(body.videos); if (v) files.push({ path: 'content/videos.json', content: JSON.stringify(v, null, 2) + '\n' }); else problems.push('Videos: every video needs a YouTube link'); }
  if (body.faq) { const f = cleanFaq(body.faq); if (f) files.push({ path: 'content/faq.json', content: JSON.stringify(f, null, 2) + '\n' }); else problems.push('FAQ: needs at least one question with an answer'); }
  for (const [slug, g] of Object.entries(body.guides || {})) {
    if (!/^[a-z0-9-]{2,60}$/.test(slug) || !g) continue;
    if (g.en != null) { const t = cleanMd(g.en); if (okGuide(t)) files.push({ path: `content/guides/${slug}.md`, content: t.endsWith('\n') ? t : t + '\n' }); else problems.push(`Guide ${slug}: the English title is missing`); }
    if (g.hi != null) { const t = cleanMd(g.hi); if (okGuide(t)) files.push({ path: `content/guides-hi/${slug}.md`, content: t.endsWith('\n') ? t : t + '\n' }); else problems.push(`Guide ${slug}: the Hindi title is missing`); }
  }
  for (const u of (Array.isArray(body.uploads) ? body.uploads : []).slice(0, 20)) {
    if (!/^public\/img\/uploads\/[\w-]+\.(webp|jpe?g|png)$/.test(u.path || '')) continue;
    const buf = Buffer.from(String(u.data || ''), 'base64');
    if (buf.length && buf.length < 4.5e6) files.push({ path: u.path, content: buf });
  }
  return { rev, files, problems, counts: { text: edits.length, photos: images.length } };
}

/** One enquiry from a Netlify Forms "submission-created" payload -> the record kept in the store. */
export function leadFromPayload(p) {
  const d = { ...(p.data || {}) };
  for (const k of ['ip', 'user_agent', 'company_site', 'form-name', 'arrow']) delete d[k];
  const at = p.created_at || new Date().toISOString();
  const id = String(p.id || crypto.randomBytes(6).toString('hex')).replace(/[^\w-]/g, '');
  const v = (x) => (x == null ? '' : typeof x === 'object' ? (x.url || x.filename || JSON.stringify(x)) : String(x)).slice(0, 2000);
  const fields = Object.fromEntries(Object.entries(d).map(([k, x]) => [k, v(x)]).filter(([, x]) => x));
  return {
    key: `lead/${at.replace(/[^\dT]/g, '').slice(0, 15)}-${id}`, id, at, form: p.form_name || d['form-name'] || '',
    name: fields.name || '', mobile: fields.mobile || fields.phone || fields.whatsapp || '', city: [fields.city, fields.state].filter(Boolean).join(', '),
    message: fields.message || fields.problem || fields.request || '', fields, status: 'New',
  };
}
const STATUSES = ['New', 'Called', 'Done'];

// Error log: short notes when a page script or the server breaks, so we can fix it. No IP, no personal details:
// only the error text, the page, and the browser name (e.g. "Chrome 131 · Android"). Max 300 notes a day.
const LOG_PER_DAY = 300;
const browserOf = (ua = '') => {
  const b = (ua.match(/(Edg|OPR|SamsungBrowser|Firefox|CriOS|Chrome|Version)\/(\d+)/) || []);
  const name = { Edg: 'Edge', OPR: 'Opera', CriOS: 'Chrome', Version: 'Safari' }[b[1]] || b[1] || 'Other';
  const os = /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iPhone/iPad' : /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : 'Other';
  return `${name}${b[2] ? ' ' + b[2] : ''} · ${os}`;
};
const cut = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
export async function saveLog(store, rec) {
  if (!store) return;
  try {
    const now = new Date(); const ck = 'logcount/' + now.toISOString().slice(0, 10);
    const c = (await store.get(ck).catch(() => null)) || { n: 0 };
    if (c.n >= LOG_PER_DAY) return;
    await store.set(ck, { n: c.n + 1 });
    await store.set(`log/${now.getTime()}-${crypto.randomBytes(3).toString('hex')}`, {
      kind: rec.kind === 'server' ? 'server' : 'page', msg: cut(rec.msg, 300), src: cut(rec.src, 200), line: Number(rec.line) || 0,
      page: cut(rec.page, 200), browser: cut(rec.browser, 60), at: now.toISOString(),
    });
  } catch { /* the log must never break anything */ }
}

/** handle(request, env, publish, store) -> Response. Any crash is written to the error log and answered politely. */
export async function handle(req, env, publish, store) {
  try { return await handleInner(req, env, publish, store); } catch (e) {
    await saveLog(store, { kind: 'server', msg: (e && e.message) || String(e), page: 'editor server: ' + (new URL(req.url).searchParams.get('action') || '') });
    return json({ error: 'Something went wrong on the server. Try again in a minute.' }, 500);
  }
}
async function handleInner(req, env, publish, store) {
  const url = new URL(req.url);
  const action = url.searchParams.get('action') || '';
  const authed = () => session(req, env, store);
  if (req.method === 'GET' && action === 'me') { const ok = await authed(); return json({ ok }, ok ? 200 : 401); }
  if (req.method === 'GET' && action === 'leads') {
    if (!(await authed())) return json({ error: 'Please log in again' }, 401);
    if (!store) return json({ leads: [] });
    const keys = (await store.list('lead/')).sort().reverse().slice(0, 2000);
    const leads = [];
    for (let i = 0; i < keys.length; i += 25) leads.push(...(await Promise.all(keys.slice(i, i + 25).map((k) => store.get(k).catch(() => null)))).filter(Boolean));
    return json({ leads });
  }
  if (req.method === 'GET' && action === 'logs') {
    if (!(await authed())) return json({ error: 'Please log in again' }, 401);
    if (!store) return json({ logs: [] });
    const keys = (await store.list('log/')).sort().reverse().slice(0, 200);
    const logs = (await Promise.all(keys.map((k) => store.get(k).catch(() => null)))).filter(Boolean);
    return json({ logs });
  }
  if (req.method === 'GET' && action === 'video') {
    if (!(await authed())) return json({ error: 'Please log in again' }, 401);
    const id = ytId(url.searchParams.get('url'));
    if (!id) return json({ error: 'That is not a YouTube link. Copy the link from the Share button on YouTube.' }, 400);
    try {
      const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent('https://www.youtube.com/watch?v=' + id)}`);
      if (!r.ok) return json({ error: 'YouTube does not show this video (wrong link, private or removed).' }, 404);
      const o = await r.json();
      return json({ ok: true, id, title: o.title || '', channel: o.author_name || '' });
    } catch { return json({ error: 'Could not reach YouTube. Try again.' }, 502); }
  }
  if (req.method !== 'POST') return json({ error: 'Not found' }, 404);
  if (action === 'jslog') { // page error note from a visitor's browser (sendBeacon), no login
    if (Number(req.headers.get('content-length') || 0) > 4000) return json({ ok: false }, 413);
    let b = {}; try { b = JSON.parse((await req.text()).slice(0, 4000)); } catch { /* ignore */ }
    if (b && b.msg && !/^Script error\.?$/.test(b.msg) && !/^(chrome|moz|safari)-extension:/.test(b.src || '')) await saveLog(store, { kind: 'page', msg: b.msg, src: b.src, line: b.line, page: b.page, browser: browserOf(req.headers.get('user-agent') || '') });
    return json({ ok: true });
  }
  let body = {};
  try { body = await req.json(); } catch { /* empty */ }
  if (action === 'login') {
    const h = await currentHash(env, store);
    if (!h || !env.SESSION_SECRET) return json({ error: 'The editor is not set up yet (no password on the server).' }, 500);
    const now = Date.now(); const ik = ipKey(req);
    const until = Math.max(await lockedUntil(store, ik, now), await lockedUntil(store, ALL_KEY, now));
    if (until) return json({ error: lockMsg(until, now) }, 429);
    if (!checkPassword(body.password, h)) {
      await noteWrong(store, ik, LOCK.ipTries, LOCK.ipWindow, now);
      await noteWrong(store, ALL_KEY, LOCK.allTries, LOCK.allWindow, now);
      await new Promise((r) => setTimeout(r, 900));
      const u = await lockedUntil(store, ik, now);
      return json({ error: u ? lockMsg(u, now) : 'Wrong password' }, u ? 429 : 401);
    }
    if (store) await store.set(ik, { n: 0 }).catch(() => {});
    return json({ ok: true }, 200, { 'set-cookie': cookie(req, token(env, h), DAYS * 86400) });
  }
  if (action === 'logout') return json({ ok: true }, 200, { 'set-cookie': cookie(req, '', 0) });
  if (!(await authed())) return json({ error: 'Please log in again' }, 401);
  if (action === 'password') {
    if (!store) return json({ error: 'Password change is not available here.' }, 500);
    const h = await currentHash(env, store);
    if (!checkPassword(body.old, h)) { await new Promise((r) => setTimeout(r, 900)); return json({ error: 'The old password is wrong.' }, 400); }
    const nw = String(body.new || '');
    if (nw.length < 8) return json({ error: 'The new password needs at least 8 characters.' }, 400);
    if (nw.length > 200) return json({ error: 'The new password is too long.' }, 400);
    const hash = hashPassword(nw);
    await store.set('password', { hash, at: new Date().toISOString() });
    return json({ ok: true }, 200, { 'set-cookie': cookie(req, token(env, hash), DAYS * 86400) });
  }
  if (action === 'lead') {
    if (!store) return json({ error: 'Not available here.' }, 500);
    const k = String(body.key || '');
    if (!/^lead\/[\w-]{1,80}$/.test(k) || !STATUSES.includes(body.status)) return json({ error: 'Bad request' }, 400);
    const l = await store.get(k); if (!l) return json({ error: 'Not found' }, 404);
    l.status = body.status; l.statusAt = new Date().toISOString();
    await store.set(k, l);
    return json({ ok: true, lead: l });
  }
  if (action === 'publish') {
    const { rev, files, problems, counts } = buildFiles(body);
    if (problems.length) return json({ error: 'Not saved: ' + problems.join('; ') + '.' }, 400);
    const what = [counts.text && `${counts.text} text`, counts.photos && `${counts.photos} photo`, body.settings && 'business details', Object.keys(body.products || {}).length && `batteries ${Object.keys(body.products).join(', ')}`, body.videos && 'videos', body.faq && 'FAQ', Object.keys(body.guides || {}).length && `guides ${Object.keys(body.guides).join(', ')}`].filter(Boolean);
    const msg = `Website editor: ${what.join(', ') || 'no changes'}`;
    try {
      const r = await publish(files, msg);
      return json({ ok: true, rev, ...r });
    } catch (e) {
      return json({ error: 'Could not save: ' + (e && e.message ? e.message : e) }, 502);
    }
  }
  return json({ error: 'Not found' }, 404);
}

/** Save files as one commit on GitHub (repo root = the site folder). Netlify rebuilds the site from it. */
export function githubPublisher(env) {
  const repo = env.GITHUB_REPO; const branch = env.GITHUB_BRANCH || 'main';
  const gh = async (p, init = {}) => {
    const r = await fetch(`https://api.github.com/repos/${repo}${p}`, { ...init, headers: { authorization: `Bearer ${env.GITHUB_TOKEN}`, accept: 'application/vnd.github+json', 'user-agent': 'kaycee-website-editor', ...(init.body ? { 'content-type': 'application/json' } : {}) } });
    if (!r.ok) throw new Error(`GitHub ${r.status} on ${p.split('/').slice(0, 3).join('/')}`);
    return r.json();
  };
  return async (files, message) => {
    if (!repo || !env.GITHUB_TOKEN) throw new Error('GitHub is not connected yet');
    const ref = await gh(`/git/ref/heads/${branch}`);
    const head = await gh(`/git/commits/${ref.object.sha}`);
    const tree = [];
    for (const f of files) {
      const blob = await gh('/git/blobs', { method: 'POST', body: JSON.stringify({ content: Buffer.from(f.content).toString('base64'), encoding: 'base64' }) });
      tree.push({ path: f.path, mode: '100644', type: 'blob', sha: blob.sha });
    }
    const t = await gh('/git/trees', { method: 'POST', body: JSON.stringify({ base_tree: head.tree.sha, tree }) });
    const c = await gh('/git/commits', { method: 'POST', body: JSON.stringify({ message, tree: t.sha, parents: [head.sha] }) });
    await gh(`/git/refs/heads/${branch}`, { method: 'PATCH', body: JSON.stringify({ sha: c.sha }) });
    return { commit: c.sha.slice(0, 7) };
  };
}
