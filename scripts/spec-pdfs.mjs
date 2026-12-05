// Spec-sheet PDFs, made during every build (on Netlify too), but only for sheets whose content changed.
// Source pages: dist/print/spec/<model>/ and /print/spec/all/. Output: dist/docs/spec/kaycee-<model>-spec-sheet.pdf.
// A fingerprint of each sheet (text + styles + pictures) is kept in public/docs/spec/manifest.json; unchanged sheets are reused.
// Chrome: this Mac's Google Chrome; on Netlify a self-contained Chromium (@sparticuz/chromium).
// If no Chrome can start, the "Spec sheet (PDF)" links of the changed sheets open the print page instead (Print / Save as PDF there).
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';

const MAC_CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff' };
const fileOf = (m) => (m === 'all' ? 'kaycee-all-spec-sheets.pdf' : `kaycee-${m}-spec-sheet.pdf`);

function fingerprint(DIST, html) {
  const h = crypto.createHash('sha256');
  h.update(html.replace(/Sheet made [^<.]*\./g, '').replace(/\s+/g, ' '));
  const refs = new Set([...html.matchAll(/(?:href|src)="(\/[^"#?]+\.(?:css|webp|png|jpe?g|svg))"/g)].map((m) => m[1]));
  for (const r of [...refs].sort()) { const f = path.join(DIST, r); if (fs.existsSync(f)) h.update(r.replace(/\.[\w-]{8,}\.css$/, '.css')).update(fs.readFileSync(f)); }
  return h.digest('hex').slice(0, 20);
}

function serve(DIST) {
  return new Promise((res) => {
    const s = http.createServer((req, rsp) => {
      let p = path.join(DIST, decodeURIComponent(new URL(req.url, 'http://x').pathname));
      if (!p.startsWith(DIST)) { rsp.writeHead(403); rsp.end(); return; }
      if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, 'index.html');
      if (!fs.existsSync(p)) { rsp.writeHead(404); rsp.end(); return; }
      rsp.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(rsp);
    }).listen(0, '127.0.0.1', () => res(s));
  });
}

async function launch() {
  if (process.env.KC_NO_CHROME) throw new Error('KC_NO_CHROME set (test)');
  const { default: puppeteer } = await import('puppeteer-core');
  if (process.platform === 'darwin' && fs.existsSync(MAC_CHROME)) return puppeteer.launch({ executablePath: MAC_CHROME, headless: true });
  const { default: chromium } = await import('@sparticuz/chromium');
  return puppeteer.launch({ executablePath: await chromium.executablePath(), args: chromium.args, headless: 'shell', defaultViewport: { width: 1200, height: 1700 } });
}

function fallbackLinks(DIST, jobs) {
  const map = new Map(jobs.map((j) => [`/docs/spec/${j.file}`, `/print/spec/${j.m}/`]));
  let n = 0;
  const walk = (d) => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) walk(p); else if (f.name.endsWith('.html')) {
    const html = fs.readFileSync(p, 'utf8');
    const out = html.replace(/<a([^>]*?)href="(\/docs\/spec\/[^"]+\.pdf)"([^>]*)>/g, (m, a, href, b) => { const to = map.get(href); if (!to) return m; n++; return `<a${a}href="${to}"${b}>`.replace(/\sdownload(="[^"]*")?(?=[\s>])/g, '').replace(/\starget="[^"]*"/, '').replace(/>$/, ' target="_blank">'); });
    if (out !== html) fs.writeFileSync(p, out);
  } } };
  walk(DIST);
  return n;
}

export async function specPdfs(DIST, ROOT) {
  const t0 = Date.now();
  const PUB = path.join(ROOT, 'public/docs/spec'); const OUT = path.join(DIST, 'docs/spec');
  const onNetlify = process.env.NETLIFY === 'true';
  fs.mkdirSync(OUT, { recursive: true });
  const mfFile = path.join(PUB, 'manifest.json');
  let manifest = {}; try { manifest = JSON.parse(fs.readFileSync(mfFile, 'utf8')); } catch { /* first run */ }
  const base = path.join(DIST, 'print/spec');
  const jobs = fs.existsSync(base) ? fs.readdirSync(base).filter((m) => fs.existsSync(path.join(base, m, 'index.html'))).map((m) => {
    const html = fs.readFileSync(path.join(base, m, 'index.html'), 'utf8');
    return { m, file: fileOf(m), hash: fingerprint(DIST, html) };
  }) : [];
  // PDFs of batteries that are hidden / removed: take them off the website
  const keep = new Set(jobs.map((j) => j.file));
  for (const f of fs.readdirSync(OUT)) if (f.endsWith('.pdf') && !keep.has(f)) fs.rmSync(path.join(OUT, f));
  fs.rmSync(path.join(OUT, 'manifest.json'), { force: true });
  const stale = jobs.filter((j) => manifest[j.file] !== j.hash || !fs.existsSync(path.join(OUT, j.file)));
  if (!stale.length) return { total: jobs.length, made: 0, fallback: 0, ms: Date.now() - t0 };
  let browser; let server;
  try {
    browser = await launch();
    server = await serve(DIST);
    const port = server.address().port;
    const pg = await browser.newPage();
    for (const j of stale) {
      await pg.goto(`http://127.0.0.1:${port}/print/spec/${j.m}/`, { waitUntil: 'networkidle0', timeout: 60000 });
      await pg.evaluateHandle('document.fonts.ready');
      const over = await pg.evaluate(() => [...document.querySelectorAll('.sheet')].filter((s) => s.scrollHeight > s.clientHeight + 1).length);
      if (over) console.log(`[spec-pdf] WARNING ${j.m}: text runs past the A4 page`);
      const buf = await pg.pdf({ format: 'A4', printBackground: true, margin: { top: 0, right: 0, bottom: 0, left: 0 }, preferCSSPageSize: true });
      fs.writeFileSync(path.join(OUT, j.file), buf);
      if (!onNetlify) { fs.mkdirSync(PUB, { recursive: true }); fs.writeFileSync(path.join(PUB, j.file), buf); manifest[j.file] = j.hash; }
    }
    if (!onNetlify) {
      for (const f of Object.keys(manifest)) if (!keep.has(f)) { delete manifest[f]; fs.rmSync(path.join(PUB, f), { force: true }); }
      fs.writeFileSync(mfFile, JSON.stringify(manifest, null, 1) + '\n');
    }
    // tender pack ZIP carries the all-in-one sheet
    if (stale.some((j) => j.m === 'all')) {
      const D = path.join(DIST, 'docs'); const zip = path.join(D, 'kaycee-tender-pack.zip');
      try {
        fs.rmSync(zip, { force: true });
        execFileSync('zip', ['-j', '-q', zip, path.join(OUT, fileOf('all')), ...['kaycee-catalogue.pdf', 'iso-9001-2015-certificate.pdf', 'iso-14001-2015-certificate.pdf', 'msme-zed-silver-certificate.pdf'].map((f) => path.join(D, f))]);
        if (!onNetlify) fs.copyFileSync(zip, path.join(ROOT, 'public/docs/kaycee-tender-pack.zip'));
      } catch (e) { console.log('[spec-pdf] tender ZIP not remade:', e.message.split('\n')[0]); fs.copyFileSync(path.join(ROOT, 'public/docs/kaycee-tender-pack.zip'), zip); }
    }
    return { total: jobs.length, made: stale.length, fallback: 0, ms: Date.now() - t0 };
  } catch (e) {
    console.log(`[spec-pdf] FALLBACK: Chrome could not run here (${String(e && e.message).split('\n')[0]}). ${stale.length} changed sheet(s) link to their print page instead.`);
    for (const j of stale) fs.rmSync(path.join(OUT, j.file), { force: true });
    const n = fallbackLinks(DIST, stale);
    return { total: jobs.length, made: 0, fallback: stale.length, links: n, ms: Date.now() - t0 };
  } finally {
    await browser?.close().catch(() => {});
    server?.close();
  }
}
