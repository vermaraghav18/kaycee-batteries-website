// Hindi pages Google can find: after the build, every English page gets a /hi/ twin with the Hindi text already in the HTML
// (same word list + Hindi blocks the EN | हिं switch uses: /i18n/hi.json, <template data-hi>).
// Also: hreflang links on both versions, /hi/ links inside Hindi pages, both versions in the sitemap.
// Called by scripts/postbuild-edits.mjs. Returns { pages, englishLeft } for the build log / audit.
import fs from 'node:fs';
import path from 'node:path';
import { parseHTML } from 'linkedom';

const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'TEMPLATE', 'TEXTAREA', 'NOSCRIPT']);
const NO_HI = /^\/(admin|print|hi|i18n|docs|img|_astro)\//;
export const hasHindi = (rel) => !NO_HI.test(rel) && rel !== '/404.html' && rel.endsWith('/');

export function makeTranslator(dict) {
  const pats = dict.p.map(([re, t]) => [new RegExp(re), t]);
  return (raw) => {
    const k = String(raw).replace(/\s+/g, ' ').trim();
    if (!k) return null;
    if (dict.s[k] != null) return dict.s[k];
    for (const [re, t] of pats) {
      const m = k.match(re);
      if (m) return t.replace(/\{(\d)\}/g, (_, i) => { const g = m[+i] ?? ''; return dict.s[g] ?? g; });
    }
    return null;
  };
}

const keepSpace = (v, t) => (v.match(/^\s*/)[0]) + t + (v.match(/\s*$/)[0]);
const skipped = (el) => { for (let p = el; p; p = p.parentElement) { if (SKIP_TAGS.has(p.tagName)) return true; if (p.hasAttribute && (p.hasAttribute('data-lang') || p.hasAttribute('data-noi18n') || p.hasAttribute('data-bi'))) return true; } return false; };

function translateBody(document, tr, left) {
  // linkedom splits text at entities ("Car &amp; SUV" -> 3 nodes); join them so whole phrases match the word list
  document.body.normalize();
  // long blocks (FAQ answers, guides): swap in the full Hindi version that ships right after them
  for (const el of document.querySelectorAll('[data-bi]')) {
    const t = el.nextElementSibling;
    if (t && t.tagName === 'TEMPLATE' && t.hasAttribute('data-hi')) el.innerHTML = t.innerHTML;
  }
  const walk = (n) => {
    for (const c of [...n.childNodes]) {
      if (c.nodeType === 3) {
        const v = c.nodeValue || '';
        if (!/[A-Za-z]/.test(v) || skipped(c.parentElement)) continue;
        const t = tr(v);
        if (t != null) c.nodeValue = keepSpace(v, t);
        else if (left) left.add(v.replace(/\s+/g, ' ').trim());
      } else if (c.nodeType === 1 && !SKIP_TAGS.has(c.tagName)) walk(c);
    }
  };
  walk(document.body);
  for (const el of document.querySelectorAll('[placeholder]')) { const t = tr.ph[el.getAttribute('placeholder')]; if (t) el.setAttribute('placeholder', t); }
  for (const el of document.querySelectorAll('[aria-label]')) { if (skipped(el)) continue; const t = tr(el.getAttribute('aria-label')); if (t) el.setAttribute('aria-label', t); }
}

const hiUrl = (rel) => '/hi' + rel;
function relinkHindi(document, exists) {
  const fix = (u) => {
    if (!u || !u.startsWith('/') || u.startsWith('//')) return null;
    const [p, rest = ''] = u.split(/(?=[?#])/);
    return exists(p) ? hiUrl(p) + rest : null;
  };
  for (const a of document.querySelectorAll('a[href]')) { const n = fix(a.getAttribute('href')); if (n) a.setAttribute('href', n); }
  for (const f of document.querySelectorAll('form[action]')) { const n = fix(f.getAttribute('action')); if (n) f.setAttribute('action', n); }
}

function setAlternates(document, siteUrl, rel) {
  for (const l of document.querySelectorAll('link[rel="alternate"][hreflang]')) l.remove();
  const head = document.head;
  const mk = (lang, href) => { const l = document.createElement('link'); l.setAttribute('rel', 'alternate'); l.setAttribute('hreflang', lang); l.setAttribute('href', new URL(href, siteUrl).toString()); head.appendChild(l); };
  mk('en-IN', rel); mk('hi-IN', hiUrl(rel)); mk('x-default', rel);
}

/** Astro writes a page's own <script>s after </html> when they sit outside the layout; browsers run them, but a re-parse
 *  would drop them. Move that tail inside <body> first (same order, same effect). */
export const keepTail = (html) => { const i = html.lastIndexOf('</html>'); if (i < 0) return html; const tail = html.slice(i + 7); if (!tail.trim()) return html; const b = html.lastIndexOf('</body>', i); return b < 0 ? html : html.slice(0, b) + tail + html.slice(b, i + 7) + '\n'; };
const serialize = (html, document) => (/^<!doctype/i.test(html) ? '<!DOCTYPE html>' + document.documentElement.outerHTML : document.toString());

export function buildHindiPages(DIST, siteUrl) {
  const dict = JSON.parse(fs.readFileSync(path.join(DIST, 'i18n/hi.json'), 'utf8'));
  const tr = makeTranslator(dict); tr.ph = dict.ph || {};
  const pages = [];
  const walk = (d) => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) walk(p); else if (f.name === 'index.html') pages.push(p); } };
  fs.rmSync(path.join(DIST, 'hi'), { recursive: true, force: true });
  walk(DIST);
  const rels = new Set(pages.map((f) => '/' + path.relative(DIST, path.dirname(f)).replace(/\\/g, '/')).map((r) => (r === '/' ? '/' : r + '/')).filter(hasHindi));
  const exists = (p) => rels.has(p);
  const englishLeft = new Map();
  for (const file of pages) {
    let rel = '/' + path.relative(DIST, path.dirname(file)).replace(/\\/g, '/'); rel = rel === '/' ? '/' : rel + '/';
    if (!rels.has(rel)) continue;
    const html = keepTail(fs.readFileSync(file, 'utf8'));
    // English page: add the hreflang links (text insert, the page is not re-parsed)
    const alt = (lang, href) => `<link rel="alternate" hreflang="${lang}" href="${new URL(href, siteUrl).toString()}">`;
    fs.writeFileSync(file, html.replace(/<link rel="alternate" hreflang="[^"]*" href="[^"]*">/g, '').replace('</head>', alt('en-IN', rel) + alt('hi-IN', hiUrl(rel)) + alt('x-default', rel) + '</head>'));
    // Hindi twin
    const { document } = parseHTML(html);
    document.documentElement.setAttribute('lang', 'hi-IN');
    document.documentElement.setAttribute('data-hi-page', '');
    const left = new Set();
    translateBody(document, tr, left);
    // Hindi <title> + description: from the word list if there, else from the page's own (now Hindi) heading and intro
    const DEV = /[\u0900-\u097F]/;
    const clip = (t, n) => { t = t.replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : t; };
    const h1 = document.querySelector('main h1');
    const h1t = h1 ? h1.textContent.replace(/\s+/g, ' ').trim() : '';
    const sub = h1 ? [...(h1.parentElement?.querySelectorAll('p') || [])].map((x) => x.textContent).find((x) => DEV.test(x)) : '';
    const heroPs = h1 ? [...(h1.closest('section')?.querySelectorAll('p') || [])].map((x) => x.textContent.replace(/\s+/g, ' ').trim()).filter((x) => DEV.test(x)) : [];
    const intro = heroPs.find((x) => x.length > 50) || (heroPs.length ? `${h1t}: ${heroPs.join(' · ')}` : '') || [...document.querySelectorAll('main p')].map((x) => x.textContent.replace(/\s+/g, ' ').trim()).find((x) => DEV.test(x) && x.length > 50) || '';
    const title = document.querySelector('title');
    let titleHi = title ? tr(title.textContent) : null;
    if (title && !titleHi) {
      const parts = title.textContent.split(/\s+\|\s+/); const first = tr(parts[0]);
      if (first) titleHi = [first, ...parts.slice(1)].join(' | ');
      else if (h1t) titleHi = (DEV.test(h1t) ? h1t : `${h1t}${sub ? ' – ' + clip(sub, 60) : ''}`) + (h1t.includes('Kaycee') ? '' : ' | Kaycee Batteries');
    }
    if (title && titleHi && DEV.test(titleHi)) title.textContent = titleHi; else if (title) left.add('[title] ' + title.textContent);
    const dsc = document.querySelector('meta[name="description"]');
    let descHi = dsc ? tr(dsc.getAttribute('content')) : null;
    const keys = [...document.querySelectorAll('main .pinfo .keys > div')].map((k) => [...k.children].map((c) => c.textContent.trim()).join(' ').replace(/\s+/g, ' ')).filter(Boolean);
    if (dsc && !descHi && keys.length && h1t) descHi = clip(`${h1t}${sub ? ' – ' + sub.trim() : ''}: ${keys.join(' · ')}।`, 160);
    if (dsc && !descHi && intro) {
      // a one-line intro is too short for Google (~70+ characters wanted): add the next Hindi paragraphs, then clip at 160
      let d = intro;
      const more = [...heroPs, ...[...document.querySelectorAll('main p')].map((x) => x.textContent.replace(/\s+/g, ' ').trim()).filter((x) => DEV.test(x) && x.length > 40 && /[।.?!]$/.test(x))]; // whole sentences only, not card labels
      for (const x of more) { if (d.length >= 90) break; if (!d.includes(x) && !x.includes(d)) d += (/[।.?!:]$/.test(d) ? ' ' : '। ') + x; }
      descHi = clip(d, 160);
    }
    if (dsc && descHi) dsc.setAttribute('content', descHi);
    if (title) document.querySelector('meta[property="og:title"]')?.setAttribute('content', title.textContent);
    if (descHi) document.querySelector('meta[property="og:description"]')?.setAttribute('content', descHi);
    const url = new URL(hiUrl(rel), siteUrl).toString();
    document.querySelector('link[rel="canonical"]')?.setAttribute('href', url);
    document.querySelector('meta[property="og:url"]')?.setAttribute('content', url);
    document.querySelector('meta[property="og:locale"]')?.setAttribute('content', 'hi_IN');
    for (const b of document.querySelectorAll('[data-lang] button')) b.setAttribute('aria-pressed', String(b.getAttribute('data-l') === 'hi'));
    relinkHindi(document, exists);
    setAlternates(document, siteUrl, rel);
    const out = path.join(DIST, 'hi', rel, 'index.html');
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, serialize(html, document));
    for (const s of left) { if (!englishLeft.has(s)) englishLeft.set(s, []); englishLeft.get(s).push(rel); }
  }
  // sitemap: Hindi twins + alternates
  const sm = path.join(DIST, 'sitemap-0.xml');
  if (fs.existsSync(sm)) {
    const base = new URL('/', siteUrl).toString().replace(/\/$/, '');
    let xml = fs.readFileSync(sm, 'utf8');
    const alt = (rel) => `<xhtml:link rel="alternate" hreflang="en-IN" href="${base}${rel}"/><xhtml:link rel="alternate" hreflang="hi-IN" href="${base}/hi${rel}"/><xhtml:link rel="alternate" hreflang="x-default" href="${base}${rel}"/>`;
    xml = xml.replace(/<url><loc>([^<]+)<\/loc>(.*?)<\/url>/g, (m, loc, rest) => {
      const rel = loc.replace(base, '') || '/';
      if (!rels.has(rel)) return m;
      return `<url><loc>${loc}</loc>${rest}${alt(rel)}</url><url><loc>${base}/hi${rel}</loc>${alt(rel)}</url>`;
    });
    fs.writeFileSync(sm, xml);
  }
  return { pages: rels.size, englishLeft };
}
