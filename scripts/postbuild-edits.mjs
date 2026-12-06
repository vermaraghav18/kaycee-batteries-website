// After `astro build`: apply the client's website-editor changes (content/edits.json) to every built page,
// and write the small files the editor needs into dist/admin/.
//   dist/admin/edits.json      the published changes (the editor starts from these)
//   dist/admin/data.json       business details + battery details (for the side panels)
//   dist/admin/text-pages.json "this text shows on N pages" counts
//   dist/admin/version.json    which publish is live (the editor waits for it after Publish)
// The same matching code runs in the browser: public/admin/apply.js.
import fs from 'node:fs';
import path from 'node:path';
import { parseHTML } from 'linkedom';
import { applyEdits, blocks, textOf, hash, key, norm } from '../public/admin/apply.js';
import { buildHindiPages, keepTail } from './hindi-pages.mjs';
import { specPdfs } from './spec-pdfs.mjs';
import { checkLinks } from './check-links.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const DIST = path.join(ROOT, 'dist');
const read = (p, d) => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8')); } catch { return d; } };
const data = read('content/edits.json', { rev: '', edits: [], images: [] });
data.edits ||= []; data.images ||= [];

const pages = [];
const walk = (d) => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) walk(p); else if (f.name.endsWith('.html')) pages.push(p); } };
walk(DIST);

const t0 = Date.now();
const counts = new Map();
let changed = 0;
const has = data.edits.length || data.images.length;
for (const file of pages) {
  const rel = '/' + path.relative(DIST, file).replace(/index\.html$/, '').replace(/\\/g, '/');
  if (rel.startsWith('/admin/') || rel.startsWith('/print/')) { if (!has) continue; }
  const raw = fs.readFileSync(file, 'utf8');
  const html = keepTail(raw); // page scripts after </html> would be lost when the page is written back
  const { document } = parseHTML(html);
  if (has) {
    const n = applyEdits(document, data);
    if (n) { changed += n; fs.writeFileSync(file, html.startsWith('<!DOCTYPE') || html.startsWith('<!doctype') ? '<!DOCTYPE html>' + document.documentElement.outerHTML : document.toString()); }
  }
  if (rel.startsWith('/admin/') || rel.startsWith('/print/')) continue;
  const seen = new Set();
  for (const b of blocks(document)) seen.add(hash(key(b.tagName, textOf(b))));
  for (const h of seen) counts.set(h, (counts.get(h) || 0) + 1);
}

// Hindi wording the client typed for a changed English text
if (data.edits.some((e) => e.hi)) {
  const hp = path.join(DIST, 'i18n/hi.json');
  const hi = JSON.parse(fs.readFileSync(hp, 'utf8'));
  for (const e of data.edits) if (e.hi) { const { document } = parseHTML(`<div>${e.html}</div>`); hi.s[norm(textOf(document.querySelector('div')))] = e.hi; }
  fs.writeFileSync(hp, JSON.stringify(hi));
}

fs.mkdirSync(path.join(DIST, 'admin'), { recursive: true });
const out = (n, v) => fs.writeFileSync(path.join(DIST, 'admin', n), JSON.stringify(v));
out('edits.json', data);
const products = Object.fromEntries(fs.readdirSync(path.join(ROOT, 'content/products')).filter((f) => f.endsWith('.json')).map((f) => { const p = read('content/products/' + f); return [p.model, p]; }));
const guides = Object.fromEntries(fs.readdirSync(path.join(ROOT, 'content/guides')).filter((f) => f.endsWith('.md')).map((f) => {
  const r = (d) => { try { return fs.readFileSync(path.join(ROOT, d, f), 'utf8'); } catch { return ''; } };
  return [f.replace(/\.md$/, ''), { en: r('content/guides'), hi: r('content/guides-hi') }];
}));
out('data.json', { settings: read('content/settings.json', {}), products, videos: read('content/videos.json', {}), faq: read('content/faq.json', {}), guides });
out('text-pages.json', Object.fromEntries(counts));
out('version.json', { rev: data.rev || '', built: new Date().toISOString() });
// Hindi /hi/ pages (after the edits, so they carry the client's changes too)
const t1 = Date.now();
const hiRes = buildHindiPages(DIST, process.env.SITE_URL || 'https://kaycee-preview.netlify.app');
fs.mkdirSync(path.join(ROOT, '.astro'), { recursive: true });
fs.writeFileSync(path.join(ROOT, '.astro', 'hindi-left.json'), JSON.stringify(Object.fromEntries([...hiRes.englishLeft].sort((a, b) => b[1].length - a[1].length)), null, 1));
console.log(`[hindi] ${hiRes.pages} /hi/ pages in ${Date.now() - t1} ms, ${hiRes.englishLeft.size} English strings left (list: .astro/hindi-left.json)`);
console.log(`[edits] ${data.edits.length} text + ${data.images.length} photo changes, ${changed} places updated, ${pages.length} pages scanned in ${Date.now() - t0} ms`);

// spec-sheet PDFs for sheets that changed (after the Hindi pages, so a fallback link also lands in /hi/ pages)
const sp = await specPdfs(DIST, ROOT);
console.log(`[spec-pdf] ${sp.total} sheets: ${sp.made} made, ${sp.total - sp.made - sp.fallback} unchanged${sp.fallback ? `, ${sp.fallback} FALLBACK to print page (${sp.links} links)` : ''} in ${sp.ms} ms`);

// Share pictures: WhatsApp and some apps do not show WebP link previews, so every og:image gets a JPG twin
// (max 1200 px wide, transparent cut-outs on white) and the pages point at the JPG.
{
  const t2 = Date.now();
  const sharp = (await import('sharp')).default;
  const all = []; const walkAll = (d) => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) walkAll(p); else if (f.name.endsWith('.html')) all.push(p); } };
  walkAll(DIST);
  const RE = /(<meta property="og:image" content=")([^"]+?)\.webp(")/;
  const made = new Map(); let pagesFixed = 0, missing = 0;
  for (const file of all) {
    const html = fs.readFileSync(file, 'utf8'); const m = html.match(RE); if (!m) continue;
    const url = new URL(m[2] + '.webp'); const src = path.join(DIST, decodeURIComponent(url.pathname)); const out = src.replace(/\.webp$/, '.jpg');
    if (!made.has(out)) {
      if (!fs.existsSync(src)) { missing++; made.set(out, false); }
      else { await sharp(src).resize({ width: 1200, withoutEnlargement: true }).flatten({ background: '#ffffff' }).jpeg({ quality: 82, mozjpeg: true }).toFile(out); made.set(out, true); }
    }
    if (made.get(out)) { fs.writeFileSync(file, html.replace(RE, '$1$2.jpg$3')); pagesFixed++; }
  }
  console.log(`[og-jpg] ${[...made.values()].filter(Boolean).length} JPG share pictures, ${pagesFixed} pages updated${missing ? `, ${missing} source pictures MISSING` : ''} in ${Date.now() - t2} ms`);
}

// Link check last (after Hindi pages, PDFs and share pictures): result in dist/admin/linkcheck.json for the editor's Error log
{
  const r = checkLinks(DIST);
  console.log(`[links] ${r.pages} pages, ${r.links} links, ${r.broken.length} broken${r.broken.length ? ': ' + r.broken.slice(0, 5).map((b) => b.url).join(', ') : ''} in ${r.ms} ms`);
}
