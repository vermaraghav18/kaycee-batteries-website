// Website editor server: log in, check the session, publish changes.
// Runs as the Netlify Function /.netlify/functions/admin (netlify/functions/admin.mjs, publishes = a commit to GitHub)
// and on this Mac in tools/admin-local.mjs (publishes = writes the files and rebuilds).
// Settings (Netlify environment variables):
//   ADMIN_PASSWORD_HASH  scrypt$<salt hex>$<hash hex>   make one with: node tools/admin-password.mjs
//   SESSION_SECRET       any long random text
//   GITHUB_TOKEN, GITHUB_REPO (owner/name), GITHUB_BRANCH (default main)  only for the Netlify Function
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
function session(req, env) {
  const c = (req.headers.get('cookie') || '').split(/;\s*/).find((x) => x.startsWith(COOKIE + '='));
  if (!c || !env.SESSION_SECRET) return false;
  const [exp, sig] = c.slice(COOKIE.length + 1).split('.');
  return Number(exp) > Date.now() && eq(sig || '', sign(exp, env.SESSION_SECRET));
}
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

function buildFiles(body) {
  const files = [];
  const rev = Date.now().toString(36) + crypto.randomBytes(3).toString('hex');
  const e = body.edits || {};
  const edits = (Array.isArray(e.edits) ? e.edits : []).slice(0, 3000).map((x) => ({
    tag: str(x.tag, 12).toUpperCase().replace(/[^A-Z0-9]/g, ''), from: str(x.from, 5000), html: clean(x.html), orig: clean(x.orig),
    ...(x.hi ? { hi: str(x.hi, 5000) } : {}), ...(x.page ? { page: str(x.page, 300) } : {}), ...(x.at ? { at: str(x.at, 40) } : {}),
  })).filter((x) => x.tag && x.from);
  const okPath = (p) => /^\/img\/[\w./-]+\.(webp|png|jpe?g|svg)$/i.test(p) && !p.includes('..');
  const images = (Array.isArray(e.images) ? e.images : []).slice(0, 500).filter((x) => okPath(x.from) && okPath(x.to) && (!x.toSm || okPath(x.toSm)))
    .map((x) => ({ from: x.from, to: x.to, ...(x.toSm ? { toSm: x.toSm } : {}), ...(x.page ? { page: str(x.page, 300) } : {}), ...(x.at ? { at: str(x.at, 40) } : {}) }));
  files.push({ path: 'content/edits.json', content: JSON.stringify({ rev, edits, images }, null, 2) + '\n' });

  if (body.settings && typeof body.settings === 'object') {
    const s = {};
    for (const k of SETTINGS_KEYS) if (k in body.settings) s[k] = typeof body.settings[k] === 'number' ? body.settings[k] : str(body.settings[k], 500);
    if (Object.keys(s).length === SETTINGS_KEYS.length) files.push({ path: 'content/settings.json', content: JSON.stringify(s, null, 2) + '\n' });
  }
  for (const [model, p] of Object.entries(body.products || {})) {
    if (!/^[A-Za-z0-9-]{2,20}$/.test(model) || !p || typeof p !== 'object' || p.model !== model) continue;
    files.push({ path: `content/products/${model.toLowerCase()}.json`, content: JSON.stringify(p, null, 2) + '\n' });
  }
  for (const u of (Array.isArray(body.uploads) ? body.uploads : []).slice(0, 20)) {
    if (!/^public\/img\/uploads\/[\w-]+\.(webp|jpe?g|png)$/.test(u.path || '')) continue;
    const buf = Buffer.from(String(u.data || ''), 'base64');
    if (buf.length && buf.length < 4.5e6) files.push({ path: u.path, content: buf });
  }
  return { rev, files, counts: { text: edits.length, photos: images.length } };
}

/** handle(request, env, publish) -> Response.  publish(files, message) does the actual saving. */
export async function handle(req, env, publish) {
  const url = new URL(req.url);
  const action = url.searchParams.get('action') || '';
  if (req.method === 'GET' && action === 'me') return json({ ok: session(req, env) }, session(req, env) ? 200 : 401);
  if (req.method !== 'POST') return json({ error: 'Not found' }, 404);
  let body = {};
  try { body = await req.json(); } catch { /* empty */ }
  if (action === 'login') {
    if (!env.ADMIN_PASSWORD_HASH || !env.SESSION_SECRET) return json({ error: 'The editor is not set up yet (no password on the server).' }, 500);
    if (!checkPassword(body.password, env.ADMIN_PASSWORD_HASH)) { await new Promise((r) => setTimeout(r, 900)); return json({ error: 'Wrong password' }, 401); }
    const exp = String(Date.now() + DAYS * 864e5);
    return json({ ok: true }, 200, { 'set-cookie': cookie(req, `${exp}.${sign(exp, env.SESSION_SECRET)}`, DAYS * 86400) });
  }
  if (action === 'logout') return json({ ok: true }, 200, { 'set-cookie': cookie(req, '', 0) });
  if (!session(req, env)) return json({ error: 'Please log in again' }, 401);
  if (action === 'publish') {
    const { rev, files, counts } = buildFiles(body);
    const msg = `Website editor: ${counts.text} text, ${counts.photos} photo change(s)${body.settings ? ', business details' : ''}${Object.keys(body.products || {}).length ? `, ${Object.keys(body.products).join(', ')}` : ''}`;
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
