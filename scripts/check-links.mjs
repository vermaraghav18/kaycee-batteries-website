// Link check, runs at the end of every build (postbuild-edits.mjs) and can run alone: node scripts/check-links.mjs
// Looks at every page in dist/ and checks that each link, picture, script, style, video poster and download on
// this website really exists. Writes dist/admin/linkcheck.json, which the editor's Error log shows.
// It never stops the build (a typo in a link should not block a publish); it reports.
import fs from 'node:fs';
import path from 'node:path';

export function checkLinks(DIST) {
  const t0 = Date.now();
  const pages = []; const walk = (d) => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) walk(p); else if (f.name.endsWith('.html')) pages.push(p); } };
  walk(DIST);
  // paths the server answers itself (redirects + functions)
  const redir = []; try { for (const l of fs.readFileSync(path.join(DIST, '_redirects'), 'utf8').split('\n')) { const a = l.trim().split(/\s+/)[0]; if (a && !a.startsWith('#')) redir.push(a); } } catch { /* none */ }
  const served = (p) => p.startsWith('/.netlify/') || redir.some((r) => (r.endsWith('*') ? p.startsWith(r.slice(0, -1)) : p === r));
  const cache = new Map();
  const exists = (u) => {
    if (cache.has(u)) return cache.get(u);
    const f = path.join(DIST, u);
    const ok = served(u) || (fs.existsSync(f) && (fs.statSync(f).isFile() || fs.existsSync(path.join(f, 'index.html')))) || fs.existsSync(f + '.html');
    cache.set(u, ok); return ok;
  };
  const RE = /\s(href|src|poster|data-src|srcset|content)="([^"]+)"/g;
  const broken = new Map(); let checked = 0; const noTitle = [];
  for (const file of pages) {
    const html = fs.readFileSync(file, 'utf8');
    const page = '/' + path.relative(DIST, file).replace(/index\.html$/, '').replace(/\\/g, '/');
    if (!/<title>[^<]+<\/title>/.test(html) && !page.startsWith('/admin/') && !page.startsWith('/print/')) noTitle.push(page);
    // only look outside <template> blocks of script code: drop <script> bodies (they hold strings, not links)
    const body = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '');
    for (const m of body.matchAll(RE)) {
      const [, attr, raw] = m;
      const vals = attr === 'srcset' ? raw.split(',').map((s) => s.trim().split(/\s+/)[0]) : [raw];
      for (let v of vals) {
        if (attr === 'content' && !/^\/[\w-]/.test(v)) continue; // meta content: only site paths
        v = v.replace(/&amp;/g, '&');
        if (!v || /^(https?:|mailto:|tel:|data:|blob:|javascript:|#|whatsapp:|sms:)/.test(v) || v.startsWith('//')) continue;
        if (v.includes('{') || v.includes('${')) continue;
        let u = v.split('#')[0].split('?')[0]; if (!u) continue;
        if (!u.startsWith('/')) u = path.posix.join(page.endsWith('/') ? page : path.posix.dirname(page) + '/', u);
        try { u = decodeURIComponent(u); } catch { /* keep */ }
        checked++;
        if (!exists(u)) { if (!broken.has(u)) broken.set(u, new Set()); broken.get(u).add(page); }
      }
    }
  }
  const list = [...broken].map(([url, on]) => ({ url, pages: [...on].slice(0, 5), count: on.size }));
  const out = { at: new Date().toISOString(), pages: pages.length, links: checked, broken: list, noTitle: noTitle.slice(0, 20) };
  fs.mkdirSync(path.join(DIST, 'admin'), { recursive: true });
  fs.writeFileSync(path.join(DIST, 'admin', 'linkcheck.json'), JSON.stringify(out));
  return { ...out, ms: Date.now() - t0 };
}

if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) {
  const r = checkLinks(path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', 'dist'));
  console.log(`[links] ${r.pages} pages, ${r.links} links, ${r.broken.length} broken, ${r.noTitle.length} pages without a title`);
  for (const b of r.broken) console.log('  BROKEN', b.url, '<-', b.pages.join(', '));
  process.exitCode = r.broken.length ? 1 : 0;
}
