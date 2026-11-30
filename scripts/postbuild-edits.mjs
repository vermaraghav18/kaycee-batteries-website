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
  const html = fs.readFileSync(file, 'utf8');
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
out('data.json', { settings: read('content/settings.json', {}), products });
out('text-pages.json', Object.fromEntries(counts));
out('version.json', { rev: data.rev || '', built: new Date().toISOString() });
console.log(`[edits] ${data.edits.length} text + ${data.images.length} photo changes, ${changed} places updated, ${pages.length} pages scanned in ${Date.now() - t0} ms`);
