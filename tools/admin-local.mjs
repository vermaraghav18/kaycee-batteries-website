// Try the website editor on this Mac, exactly as on Netlify but saving to the files here.
// usage (from site/): npm run build && node tools/admin-local.mjs     -> http://localhost:4330/admin/
// Password: kaycee-local (or set ADMIN_LOCAL_PASSWORD). "Publish" writes content/*.json + uploads and rebuilds dist.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import crypto from 'node:crypto';
import { handle, hashPassword, leadFromPayload } from '../netlify/lib/admin-core.mjs';
import { fileStore } from '../netlify/lib/store.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const DIST = path.join(ROOT, 'dist');
const PORT = Number(process.env.PORT || 4330);
const env = { ADMIN_PASSWORD_HASH: hashPassword(process.env.ADMIN_LOCAL_PASSWORD || 'kaycee-local'), SESSION_SECRET: crypto.randomBytes(24).toString('hex') };
const store = fileStore(path.join(ROOT, '.netlify', 'local-store'));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.pdf': 'application/pdf', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ico': 'image/x-icon', '.xml': 'application/xml', '.txt': 'text/plain', '.zip': 'application/zip' };

const localPublish = async (files, message) => {
  for (const f of files) { const p = path.join(ROOT, f.path); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, f.content); }
  console.log('[publish]', message, files.map((f) => f.path).join(', '));
  // rebuild in the background, like Netlify does after a commit
  setTimeout(() => { try { execSync('npm run build', { cwd: ROOT, stdio: 'ignore', env: { ...process.env, SITE_URL: process.env.SITE_URL || 'https://kaycee-batteries-preview.netlify.app' } }); console.log('[publish] rebuilt'); } catch (e) { console.error('[publish] build failed', e.message); } }, 50);
  return { commit: 'local' };
};

http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  if (url.pathname === '/.netlify/functions/admin') {
    const chunks = []; for await (const c of req) chunks.push(c);
    const r = await handle(new Request(url, { method: req.method, headers: req.headers, body: req.method === 'POST' ? Buffer.concat(chunks) : undefined }), env, localPublish, store);
    res.writeHead(r.status, Object.fromEntries(r.headers)); res.end(Buffer.from(await r.arrayBuffer())); return;
  }
  // website forms: Netlify keeps them online; here we act like Netlify + the submission-created function
  if (req.method === 'POST' && /^\/(hi\/)?thank-you\/$/.test(url.pathname)) {
    const chunks = []; for await (const c of req) chunks.push(c);
    const fd = await new Request(url, { method: 'POST', headers: req.headers, body: Buffer.concat(chunks) }).formData();
    const data = {}; for (const [k, v] of fd) data[k] = typeof v === 'string' ? v : v.name;
    if (!data.company_site) { const lead = leadFromPayload({ form_name: data['form-name'], created_at: new Date().toISOString(), data }); await store.set(lead.key, lead); console.log('[form]', lead.form, lead.name); }
    res.writeHead(303, { location: url.pathname }); res.end(); return;
  }
  let p = path.join(DIST, decodeURIComponent(url.pathname));
  if (!p.startsWith(DIST)) { res.writeHead(403); res.end(); return; }
  if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, 'index.html');
  if (!fs.existsSync(p)) { if (!url.pathname.endsWith('/') && fs.existsSync(path.join(p, '..', path.basename(p), 'index.html'))) { res.writeHead(301, { location: url.pathname + '/' }); res.end(); return; } res.writeHead(404, { 'content-type': 'text/html' }); res.end(fs.readFileSync(path.join(DIST, '404.html'))); return; }
  res.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream', 'cache-control': 'no-store' });
  fs.createReadStream(p).pipe(res);
}).listen(PORT, () => console.log(`Website editor (local): http://localhost:${PORT}/admin/  password: ${process.env.ADMIN_LOCAL_PASSWORD ? '(yours)' : 'kaycee-local'}`));
