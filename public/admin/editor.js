// Kaycee website editor. Loads on every page after the owner logs in at /admin/.
// The owner edits the REAL page: click text -> type -> Done; click a photo -> choose a new one.
// Battery facts and phone numbers open a side panel (they feed many places at once).
// Changes wait on this computer (localStorage) until "Publish"; then the server saves them and the site rebuilds.
import { blockFor, blocks, textOf, norm, key, hash } from './apply.js';

const API = '/.netlify/functions/admin';
const LS = { draft: 'kc-draft', mode: 'kc-mode', help: 'kc-help-seen', admin: 'kc-admin' };
const ls = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } }, del(k) { try { localStorage.removeItem(k); } catch {} } };

// ---------- tiny helpers ----------
const ICON = {
  pen: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>', eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
  pages: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>', list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  up: '<path d="M12 19V5M5 12l7-7 7 7"/>', help: '<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01"/>', out: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  x: '<path d="M18 6L6 18M6 6l12 12"/>', check: '<path d="M20 6L9 17l-5-5"/>', link: '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14L21 3"/>',
  undo: '<path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-15-6.7L3 13"/>', img: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/>',
  pulse: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  mail: '<path d="M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"/><path d="M22 6l-10 7L2 6"/>', key: '<circle cx="7.5" cy="15.5" r="5.5"/><path d="M21 2l-9.6 9.6M15.5 7.5l3 3L22 7l-3-3"/>',
  video: '<rect x="2" y="5" width="14" height="14" rx="2"/><path d="M16 10l6-3v10l-6-3z"/>', q: '<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01"/>',
  book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V2H6.5A2.5 2.5 0 0 0 4 4.5v15z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>', star: '<path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>', dl: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
  hi: '<path d="M4 5h16M4 12h10M4 19h7"/>', bat: '<rect x="2" y="7" width="18" height="12" rx="2"/><path d="M6 7V5M16 7V5M22 11v4"/>', phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.3 1.8.6 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.5 2.7.6a2 2 0 0 1 1.7 2z"/>',
};
const svg = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[n]}</svg>`;
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); const n = t.content.firstElementChild; n.setAttribute('data-kc-ui', ''); return n; };
const short = (s, n = 140) => { s = norm(s); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
const plain = (html) => { const d = document.createElement('div'); d.innerHTML = html || ''; return norm(textOf(d)); };
const toast = (html, ms = 3200) => { document.querySelectorAll('.kc-toast').forEach((t) => t.remove()); const t = el(`<div class="kc-toast" role="status">${html}</div>`); document.body.append(t); setTimeout(() => t.remove(), ms); };
const getJSON = async (u, d) => { try { const r = await fetch(u + (u.includes('?') ? '&' : '?') + 't=' + Date.now(), { cache: 'no-store' }); return r.ok ? await r.json() : d; } catch { return d; } };

// ---------- start ----------
// the editor works on the English pages (Hindi wording is typed with the हिंदी button / the FAQ + guide panels)
if (location.pathname.startsWith('/hi/')) { location.replace(location.pathname.slice(3) + location.search); await new Promise(() => {}); }
try { if (localStorage.getItem('kc-lang') === 'hi') localStorage.setItem('kc-lang', 'en'); } catch {}
const html = document.documentElement;
const S = { published: { rev: '', edits: [], images: [] }, draft: null, data: { settings: {}, products: {} }, counts: {}, pristine: null, hi: null, loggedIn: false, editing: null };
const [published, data, counts, me] = await Promise.all([
  getJSON('/admin/edits.json', { rev: '', edits: [], images: [] }), getJSON('/admin/data.json', { settings: {}, products: {} }), getJSON('/admin/text-pages.json', {}),
  fetch(API + '?action=me', { cache: 'no-store' }).then((r) => r.ok).catch(() => false),
]);
Object.assign(S, { published, live: published, data, counts, loggedIn: me });
// just published and the site is still rebuilding: compare against what was sent, not the old site
const W = ls.get('kc-wait', null);
S.data.videos ||= {}; S.data.faq ||= { cats: [] }; S.data.guides ||= {};
const mergeSent = (x) => { if (x.settings) S.data.settings = x.settings; Object.assign(S.data.products, x.products || {}); if (x.videos) S.data.videos = x.videos; if (x.faq) S.data.faq = x.faq; for (const [g, v] of Object.entries(x.guides || {})) S.data.guides[g] = { ...(S.data.guides[g] || {}), ...v }; };
if (W && W.rev !== published.rev && Date.now() - W.since < 15 * 60e3) { S.published = { rev: W.rev, edits: W.edits, images: W.images }; mergeSent(W); }
else if (W) ls.del('kc-wait');
S.pristine = await fetch(location.pathname, { cache: 'no-store' }).then((r) => r.text()).then((t) => new DOMParser().parseFromString(t, 'text/html')).catch(() => document);
const blank = () => ({ base: S.published.rev, edits: structuredClone(S.published.edits || []), images: structuredClone(S.published.images || []), settings: null, products: {}, uploads: {}, videos: null, faq: null, guides: {} });
S.draft = ls.get(LS.draft, null);
if (S.draft) { S.draft.guides ||= {}; S.draft.products ||= {}; S.draft.uploads ||= {}; }
if (!S.draft || (S.draft.base !== S.published.rev && !changes(S.draft).length)) S.draft = blank();
const save = () => { if (!ls.set(LS.draft, S.draft)) toast('<b>Too many photos waiting.</b> Publish what you have first, then add more.', 6000); refreshBar(); };

// ---------- what changed (draft vs published) ----------
function changes(d = S.draft) {
  const out = [];
  const pub = new Map((S.published.edits || []).map((e) => [key(e.tag, e.from), e]));
  const dr = new Map((d.edits || []).map((e) => [key(e.tag, e.from), e]));
  for (const [k, e] of dr) { const p = pub.get(k); if (!p || p.html !== e.html) out.push({ kind: 'text', k, e, before: p ? p.html : e.orig, after: e.html }); }
  for (const [k, p] of pub) if (!dr.has(k)) out.push({ kind: 'text', k, e: p, before: p.html, after: p.orig, undoPublished: true });
  const pubI = new Map((S.published.images || []).map((i) => [i.from, i]));
  const drI = new Map((d.images || []).map((i) => [i.from, i]));
  for (const [f, i] of drI) { const p = pubI.get(f); if (!p || p.to !== i.to) out.push({ kind: 'photo', f, i, before: p ? p.to : f, after: i.to }); }
  for (const [f, p] of pubI) if (!drI.has(f)) out.push({ kind: 'photo', f, i: p, before: p.to, after: f });
  if (d.settings) { const s = S.data.settings; const keys = [...new Set([...Object.keys(d.settings), ...Object.keys(s)])].filter((k) => String(d.settings[k]) !== String(s[k] ?? '')); if (keys.length) out.push({ kind: 'settings', keys }); }
  for (const [m, p] of Object.entries(d.products || {})) { const o = S.data.products[m] || {}; const keys = [...new Set([...Object.keys(p), ...Object.keys(o)])].filter((k) => JSON.stringify(p[k]) !== JSON.stringify(o[k])); if (keys.length) out.push({ kind: 'product', m, keys, isNew: !S.data.products[m] }); }
  if (d.videos && JSON.stringify(d.videos) !== JSON.stringify(S.data.videos)) out.push({ kind: 'videos' });
  if (d.faq && JSON.stringify(d.faq) !== JSON.stringify(S.data.faq)) out.push({ kind: 'faq' });
  for (const [g, v] of Object.entries(d.guides || {})) { const o = S.data.guides?.[g] || {}; if ((v.en != null && v.en !== o.en) || (v.hi != null && v.hi !== o.hi)) out.push({ kind: 'guide', g }); }
  return out;
}

// ---------- live preview of waiting changes on this page ----------
function swapText(tag, fromText, newHTML, mark = true) {
  const k = key(tag, fromText); let n = 0;
  for (const b of blocks(document)) { if (b.closest('[data-kc-ui]') || b === S.editing?.el) continue; if (key(b.tagName, textOf(b)) === k) { b.innerHTML = newHTML; if (mark) b.classList.add('kc-edited'); else b.classList.remove('kc-edited'); n++; } }
  return n;
}
const srcOf = (p) => S.draft.uploads?.[p] || p;
function swapImg(from, to, toSm, mark = true) {
  const sm = (p) => p.replace(/(\.\w+)$/, '-sm$1');
  const pairs = [[from, srcOf(to)]]; pairs.push([sm(from), srcOf(toSm || to)]);
  document.querySelectorAll('img, source, button[data-src]').forEach((im) => {
    if (im.closest('[data-kc-ui]')) return;
    for (const a of ['src', 'srcset', 'data-src']) {
      const v = im.getAttribute(a); if (!v) continue;
      const path = v.startsWith(location.origin) ? v.slice(location.origin.length) : v;
      for (const [x, y] of pairs) if (path === x) { im.setAttribute(a, y); if (im.tagName === 'IMG') im.classList.toggle('kc-edited', mark); }
    }
  });
}
function preview() {
  const pub = new Map((S.live.edits || []).map((e) => [key(e.tag, e.from), e]));
  const dr = new Map(S.draft.edits.map((e) => [key(e.tag, e.from), e]));
  for (const [k, e] of dr) { const p = pub.get(k); if (!p) swapText(e.tag, e.from, e.html); else if (p.html !== e.html) swapText(e.tag, plain(p.html), e.html); }
  for (const [k, p] of pub) if (!dr.has(k)) swapText(p.tag, plain(p.html), p.orig, false);
  const pubI = new Map((S.live.images || []).map((i) => [i.from, i]));
  for (const i of S.draft.images) { const p = pubI.get(i.from); if (!p) swapImg(i.from, i.to, i.toSm); else if (p.to !== i.to) swapImg(p.to, i.to, i.toSm); }
  for (const [f, p] of pubI) if (!S.draft.images.some((i) => i.from === f)) swapImg(p.to, f, null, false);
}

// ---------- battery facts / business details (side panels instead of free text) ----------
const RANGE_SLUG = { 'Car / SUV': 'car', 'Truck, Bus & Tractor': 'truck-tractor', 'Inverter & Tubular': 'inverter', 'E-Rickshaw': 'e-rickshaw', 'Golf Cart': 'golf-cart' };
const urlOfModel = (m) => { const p = S.data.products[m]; return p ? `/batteries/${RANGE_SLUG[p.category] || 'car'}/${m.toLowerCase()}/` : '/batteries/'; };
function modelFor(t) {
  const card = t.closest('.pcard');
  if (card) return t.closest('.chips, h3, .series, .tag, .fits') ? card.dataset.model : null;
  const pageModel = document.body.dataset.model;
  if (pageModel && t.closest('.pinfo .keys, .pinfo h1, .pinfo .eyebrow, .pinfo > p.muted, .tbl.kv td, #t2 .fitlist, #t2 li, .gal .note')) return pageModel;
  const tr = t.closest('tbody tr');
  if (tr) { const a = tr.querySelector('a[href^="/batteries/"]'); const seg = a?.getAttribute('href').split('/').filter(Boolean).pop(); const m = Object.keys(S.data.products).find((x) => x.toLowerCase() === seg); if (m) return m; }
  return null;
}
const CONTACT = ['tollFree', 'phone', 'mobile', 'email', 'address', 'addressShort'];
function contactFor(text) { const t = norm(text); const s = S.data.settings; return CONTACT.find((k) => s[k] && (t === s[k] || t.includes(String(s[k])))) || null; }

// ---------- UI: bottom bar ----------
const bar = el(`<div class="kc-bar" role="toolbar" aria-label="Website editor">
  <span class="kc-logo"><i></i>Editor</span>
  <div class="kc-mode" role="group" aria-label="Mode"><button data-m="edit">${svg('pen')}Edit</button><button data-m="browse">${svg('eye')}<span class="hide-s">Browse</span></button></div>
  <span class="sep"></span>
  <button class="b" data-a="pages">${svg('pages')}<span>Pages</span></button>
  <button class="b" data-a="manage">${svg('grid')}<span>Manage</span></button>
  <button class="b" data-a="changes">${svg('list')}<span class="hide-s">Changes</span><span class="count">0</span></button>
  <button class="b pub" data-a="publish">${svg('up')}Publish</button>
  <span class="sep"></span>
  <button class="b" data-a="help" aria-label="How to use">${svg('help')}<span class="hide-s">Help</span></button>
  <button class="b" data-a="exit" aria-label="Exit editor">${svg('out')}<span class="hide-s">Exit</span></button>
</div>`);
const hover = el('<div class="kc-hover"><span></span></div>');
document.body.append(hover, bar);
html.classList.add('kc-admin');
let mode = ls.get(LS.mode, 'edit');
function setMode(m) {
  mode = m; ls.set(LS.mode, m); html.classList.toggle('kc-edit', m === 'edit');
  bar.querySelectorAll('[data-m]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.m === m)));
  if (m === 'edit') document.querySelectorAll('main details').forEach((d) => (d.open = true));
  else { finishEdit(true); hover.style.display = 'none'; }
}
function refreshBar() {
  const n = changes().length;
  const c = bar.querySelector('.count'); c.textContent = n; c.classList.toggle('zero', !n);
  bar.querySelector('[data-a="publish"]').disabled = !n;
  bar.querySelector('.kc-logo i').classList.toggle('off', !S.loggedIn);
  bar.querySelector('.kc-logo').lastChild.textContent = S.loggedIn ? 'Editor' : 'Logged out';
}
bar.addEventListener('click', (e) => {
  const m = e.target.closest('[data-m]'); if (m) return setMode(m.dataset.m);
  const a = e.target.closest('[data-a]')?.dataset.a;
  if (a === 'pages') openPages(); if (a === 'manage') more.openManage(); if (a === 'changes') openChanges(); if (a === 'publish') openPublish(); if (a === 'help') openHelp(); if (a === 'exit') exitEditor();
});

// ---------- hover box ----------
let raf = 0;
document.addEventListener('mousemove', (e) => {
  if (mode !== 'edit' || S.editing) return;
  cancelAnimationFrame(raf);
  raf = requestAnimationFrame(() => {
    if (S.editing) { hover.style.display = 'none'; return; }
    const t = e.target;
    if (!(t instanceof Element) || t.closest('[data-kc-ui]')) { hover.style.display = 'none'; return; }
    const what = targetOf(t);
    if (!what) { hover.style.display = 'none'; return; }
    const r = what.node.getBoundingClientRect();
    Object.assign(hover.style, { display: 'block', left: r.left + scrollX - 5 + 'px', top: r.top + scrollY - 4 + 'px', width: r.width + 10 + 'px', height: r.height + 8 + 'px' });
    hover.className = 'kc-hover ' + (what.kind === 'photo' ? 'photo' : what.kind === 'text' ? '' : 'data') + (r.top < 34 ? ' below' : '');
    hover.setAttribute('data-kc-ui', '');
    hover.firstChild.textContent = what.kind === 'photo' ? 'Change photo' : what.kind === 'battery' ? `${what.model} details` : what.kind === 'contact' ? 'Business details' : 'Click to edit';
  });
}, { passive: true });

function targetOf(t) {
  if (t.closest('[data-lang], .kc-admin-skip, input, select, textarea, [data-noi18n]')) return null;
  const img = t.closest('img') || (t.closest('.gal .main, .pic, picture') && t.closest('.gal .main, .pic, picture').querySelector('img'));
  if (img && img.naturalWidth && !img.closest('.hdr .logo, .ftr .logo')) return { kind: 'photo', node: img };
  const m = modelFor(t); if (m && S.data.products[m]) return { kind: 'battery', node: t.closest('.chips, .keys, .tbl.kv, tr, h1, h3, .tag, .fits, .eyebrow, p, li, td') || t, model: m };
  const b = blockFor(t);
  if (!b) return null;
  const c = contactFor(textOf(b)); if (c) return { kind: 'contact', node: b, field: c };
  return { kind: 'text', node: b };
}

// ---------- clicks in edit mode ----------
document.addEventListener('click', (e) => {
  if (mode !== 'edit') return;
  const t = e.target;
  if (!(t instanceof Element) || t.closest('[data-kc-ui]')) return;
  if (S.editing) { if (S.editing.el.contains(t)) { e.preventDefault(); return; } finishEdit(true); }
  if (t.closest('a[href], summary, label, button[type="submit"], [type="submit"]')) e.preventDefault();
  const what = targetOf(t);
  if (!what) { if (t.closest('a[href]')) toast('Links don\'t open in <b>Edit</b> mode. Switch to <b>Browse</b> to move around, or use <b>Pages</b>.'); return; }
  e.preventDefault();
  if (!t.closest('[role="tab"]')) e.stopPropagation();
  if (what.kind === 'photo') return openPhoto(what.node);
  if (what.kind === 'battery') return openBattery(what.model);
  if (what.kind === 'contact') return openBusiness(what.field, what.node);
  startEdit(what.node, e.clientX, e.clientY);
}, true);
document.addEventListener('submit', (e) => { if (mode === 'edit') e.preventDefault(); }, true);

// ---------- inline text editing ----------
let tool = null;
async function startEdit(b, x, y) {
  const tag = b.tagName; const live = norm(textOf(b));
  let ed = S.draft.edits.find((e) => key(e.tag, plain(e.html)) === key(tag, live));
  if (!ed) {
    const there = blocks(S.pristine).some((p) => key(p.tagName, textOf(p)) === key(tag, live));
    if (!there) return toast('This text is filled in <b>automatically</b> (from the battery list or a calculator), so it can\'t be typed over here.');
  }
  const pristineBlock = !ed && blocks(S.pristine).find((p) => key(p.tagName, textOf(p)) === key(tag, live));
  S.editing = { el: b, tag, live, before: b.innerHTML, ed, orig: ed ? ed.orig : pristineBlock.innerHTML, from: ed ? ed.from : live };
  hover.style.display = 'none';
  b.contentEditable = 'true'; b.spellcheck = true; b.focus();
  const r = document.caretRangeFromPoint?.(x, y) || (() => { const p = document.caretPositionFromPoint?.(x, y); if (!p) return null; const rr = document.createRange(); rr.setStart(p.offsetNode, p.offset); return rr; })();
  if (r && b.contains(r.startContainer)) { const s = getSelection(); s.removeAllRanges(); s.addRange(r); }
  const n = S.counts[hash(key(tag, S.editing.from))] || 1;
  const link = b.closest('a[href]')?.getAttribute('href');
  tool = el(`<div class="kc-tool">
    <button class="ok" data-t="ok">${svg('check')}Done</button>
    <button data-t="cancel">${svg('x')}Cancel</button>
    ${(ed || S.published.edits.some((e) => e.from === S.editing.from && e.tag === tag)) ? `<button data-t="orig">${svg('undo')}Original</button>` : ''}
    <button data-t="hi">${svg('hi')}हिंदी</button>
    ${link && !link.startsWith('#') ? `<a href="${esc(link)}" target="_blank" rel="noopener">${svg('link')}Open link</a>` : ''}
    <span class="info">${n > 1 ? `Same text on <b>${n} pages</b>. Your change shows on all of them.` : 'Type your change. <b>Enter</b> = done, <b>Esc</b> = cancel.'}</span>
  </div>`);
  document.body.append(tool); placeTool();
  tool.addEventListener('mousedown', (e) => { if (e.target.closest('button')) e.preventDefault(); });
  tool.addEventListener('click', (e) => {
    const a = e.target.closest('[data-t]')?.dataset.t;
    if (a === 'ok') finishEdit(true); if (a === 'cancel') finishEdit(false);
    if (a === 'orig') { b.innerHTML = S.editing.orig; finishEdit(true); }
    if (a === 'hi') openHindi();
  });
}
function placeTool() {
  if (!tool || !S.editing) return;
  const r = S.editing.el.getBoundingClientRect(); const h = tool.offsetHeight || 50;
  const top = r.top > h + 16 ? r.top - h - 12 : Math.min(r.bottom + 12, innerHeight - h - 90);
  tool.style.top = Math.max(8, top) + 'px'; tool.style.left = Math.max(8, Math.min(r.left, innerWidth - tool.offsetWidth - 8)) + 'px';
}
addEventListener('scroll', placeTool, { passive: true }); addEventListener('resize', placeTool);
document.addEventListener('keydown', (e) => {
  if (!S.editing || !S.editing.el.contains(e.target)) return;
  if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); finishEdit(true); }
  else if (e.key === 'Enter') { e.preventDefault(); document.execCommand('insertLineBreak'); }
  if (e.key === 'Escape') { e.preventDefault(); finishEdit(false); }
}, true);
document.addEventListener('paste', (e) => { if (!S.editing || !S.editing.el.contains(e.target)) return; e.preventDefault(); document.execCommand('insertText', false, (e.clipboardData || window.clipboardData).getData('text/plain').replace(/\s+/g, ' ')); }, true);

function cleanHTML(h) {
  const d = document.createElement('div'); d.innerHTML = h;
  d.querySelectorAll('[contenteditable], [spellcheck]').forEach((x) => { x.removeAttribute('contenteditable'); x.removeAttribute('spellcheck'); });
  d.querySelectorAll('div, p, font').forEach((x) => x.replaceWith(...x.childNodes));
  d.querySelectorAll('*').forEach((x) => { [...x.attributes].forEach((a) => { if (/^on/i.test(a.name) || a.name === 'style') x.removeAttribute(a.name); }); x.classList?.remove('kc-edited'); if (x.getAttribute('class') === '') x.removeAttribute('class'); });
  return d.innerHTML.replace(/&nbsp;/g, ' ').replace(/(<br>\s*)+$/, '').trim();
}
function finishEdit(keep) {
  const E = S.editing; if (!E) return;
  S.editing = null; tool?.remove(); tool = null;
  const b = E.el; b.removeAttribute('contenteditable'); b.removeAttribute('spellcheck');
  if (!keep) { b.innerHTML = E.before; return; }
  const now = cleanHTML(b.innerHTML);
  if (now === cleanHTML(E.before) && !E.hi) return;
  b.innerHTML = now;
  const list = S.draft.edits; const k = key(E.tag, E.from);
  const i = list.findIndex((e) => key(e.tag, e.from) === k);
  const was = i >= 0 ? list[i] : null;
  if (now === cleanHTML(E.orig) && !E.hi) { if (i >= 0) list.splice(i, 1); }
  else { const rec = { tag: E.tag, from: E.from, html: now, orig: E.orig, page: location.pathname, at: new Date().toISOString(), ...(E.hi || was?.hi ? { hi: E.hi ?? was.hi } : {}) }; if (i >= 0) list[i] = rec; else list.push(rec); }
  swapText(E.tag, E.live, now, now !== cleanHTML(E.orig));
  b.classList.toggle('kc-edited', now !== cleanHTML(E.orig));
  if (!norm(textOf(b))) toast('Text removed. To bring it back, open <b>Changes</b> and press <b>Undo</b>.', 5000);
  save();
}

// ---------- Hindi wording for the edited text ----------
async function openHindi() {
  const E = S.editing; if (!E) return;
  S.hi = S.hi || await getJSON('/i18n/hi.json', { s: {} });
  const cur = E.hi ?? S.draft.edits.find((e) => e.tag === E.tag && e.from === E.from)?.hi ?? S.hi.s?.[E.live] ?? '';
  const d = dialog(`<h2>Hindi wording</h2><p>What Hindi readers see for this text when they press हिं. Leave empty to show the English.</p>
    <label class="kc-f"><span>English</span><textarea readonly>${esc(norm(textOf(E.el)))}</textarea></label>
    <label class="kc-f"><span>Hindi</span><textarea data-hi lang="hi">${esc(cur)}</textarea></label>
    <div class="btns"><button class="kc-btn line" data-close>Cancel</button><button class="kc-btn y" data-ok>Keep this Hindi</button></div>`);
  d.querySelector('[data-ok]').onclick = () => { E.hi = d.querySelector('[data-hi]').value.trim(); closeDialog(d); E.el.focus(); };
}

// ---------- dialogs + panels ----------
function dialog(inner) {
  const w = el(`<div class="kc-dlg-wrap"><div class="kc-dlg" role="dialog" aria-modal="true">${inner}</div></div>`);
  w.addEventListener('click', (e) => { if (e.target === w || e.target.closest('[data-close]')) closeDialog(w); });
  document.body.append(w); w.querySelector('textarea[data-hi], input, button.y')?.focus(); return w;
}
const closeDialog = (w) => w.remove();
function panel({ eyebrow, title, intro, body, foot, wide }) {
  document.querySelectorAll('.kc-shade').forEach((x) => x.remove());
  const w = el(`<div class="kc-shade"><aside class="kc-panel${wide ? ' wide' : ''}" role="dialog" aria-modal="true">
    <header><div class="t"><small>${eyebrow}</small><h2>${title}</h2>${intro ? `<p>${intro}</p>` : ''}</div><button class="x" data-close aria-label="Close">${svg('x')}</button></header>
    <div class="bd">${body}</div>${foot ? `<div class="ft">${foot}</div>` : ''}</aside></div>`);
  w.addEventListener('click', (e) => { if (e.target === w || e.target.closest('[data-close]')) w.remove(); });
  document.body.append(w); return w;
}

// photo
async function openPhoto(img) {
  const cur = img.getAttribute('src'); const curPath = cur.startsWith(location.origin) ? cur.slice(location.origin.length) : cur;
  const existing = S.draft.images.find((i) => i.to === curPath || srcOf(i.to) === cur || srcOf(i.toSm) === cur);
  let from = existing ? existing.from : curPath.replace(/-sm(\.\w+)$/, '$1');
  if (from.startsWith('data:')) return toast('This photo is waiting to be published.');
  const n = document.querySelectorAll(`img[src="${CSS.escape(cur)}"]`).length;
  const d = dialog(`<h2>Change this photo</h2><p>Pick a clear photo from your phone or computer. It is resized for the website. ${n > 1 ? `It also changes ${n - 1} more place${n > 2 ? 's' : ''} on this page.` : ''}</p>
    <img class="kc-photo" src="${esc(cur)}" alt="">
    <input type="file" accept="image/*" hidden data-file>
    <div class="btns"><button class="kc-btn line" data-close>Cancel</button>${existing ? `<button class="kc-btn red" data-undo>${svg('undo')}Original photo</button>` : ''}<button class="kc-btn y" data-pick>${svg('img')}Choose new photo</button></div>`);
  const file = d.querySelector('[data-file]');
  d.querySelector('[data-pick]').onclick = () => file.click();
  d.querySelector('[data-undo]')?.addEventListener('click', () => {
    S.draft.images = S.draft.images.filter((i) => i !== existing);
    const pub = S.published.images.find((i) => i.from === existing.from);
    swapImg(existing.to, pub ? pub.to : existing.from, pub?.toSm, false);
    if (!pub) { // a draft image: put the original back on screen
      document.querySelectorAll('img').forEach((im) => { if (im.getAttribute('src') === srcOf(existing.to)) im.src = existing.from; if (im.getAttribute('src') === srcOf(existing.toSm)) im.src = existing.from.replace(/(\.\w+)$/, '-sm$1'); });
    }
    delete S.draft.uploads[existing.to]; delete S.draft.uploads[existing.toSm]; save(); closeDialog(d);
  });
  file.onchange = async () => {
    const f = file.files[0]; if (!f) return;
    d.querySelector('[data-pick]').textContent = 'Preparing…';
    const big = await resize(f, 1600); const small = await resize(f, 480);
    const name = (from.split('/').pop().replace(/\.\w+$/, '') || 'photo').replace(/[^\w-]/g, '') + '-' + Date.now().toString(36);
    const to = `/img/uploads/${name}.webp`; const toSm = `/img/uploads/${name}-sm.webp`;
    if (existing) { delete S.draft.uploads[existing.to]; delete S.draft.uploads[existing.toSm]; S.draft.images = S.draft.images.filter((i) => i !== existing); }
    S.draft.uploads[to] = big; S.draft.uploads[toSm] = small;
    S.draft.images.push({ from, to, toSm, page: location.pathname, at: new Date().toISOString() });
    document.querySelectorAll('img, button[data-src]').forEach((im) => {
      for (const a of ['src', 'data-src']) { const v = im.getAttribute(a); if (!v) continue; const p = v.startsWith(location.origin) ? v.slice(location.origin.length) : v;
        if (p === from || p === cur || p === curPath) { im.setAttribute(a, big); im.classList?.add('kc-edited'); } else if (p === from.replace(/(\.\w+)$/, '-sm$1')) { im.setAttribute(a, small); im.classList?.add('kc-edited'); } }
    });
    save(); closeDialog(d); toast('Photo changed. Press <b>Publish</b> when you are happy.');
  };
}
function resize(file, max) {
  return new Promise((res, rej) => {
    const im = new Image(); im.onload = () => {
      const s = Math.min(1, max / im.naturalWidth); const c = document.createElement('canvas');
      c.width = Math.round(im.naturalWidth * s); c.height = Math.round(im.naturalHeight * s);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(im.src); res(c.toDataURL('image/webp', 0.85));
    }; im.onerror = rej; im.src = URL.createObjectURL(file);
  });
}

// battery details
function openBattery(m) {
  const p = structuredClone(S.draft.products[m] || S.data.products[m]);
  const isV = /Car|Truck/.test(p.category);
  const w = panel({
    eyebrow: 'Battery details', title: `Kaycee ${esc(m)}`,
    intro: 'These facts show on this battery\'s page, its card, the size tables, compare and the vehicle pages. Change them only when the catalogue or the battery label changes.',
    body: `<div class="kc-card"><h3>Capacity and warranty</h3>
      <div class="kc-row2"><label class="kc-f"><span>Capacity (Ah)</span><input data-k="ah" type="number" min="1" value="${esc(p.capacity_on_label ? parseInt(p.capacity_on_label, 10) : p.capacity_ah_c20)}"><em>At the 20-hour rate, as on the label</em></label>
      <label class="kc-f"><span>Warranty (months)</span><input data-k="warranty_months" type="number" min="0" value="${esc(p.warranty_months ?? '')}"><em>Empty = "Ask us"</em></label></div>
      <label class="kc-f"><span>Voltage</span><select data-k="voltage">${['12V', '8V', '6V'].map((v) => `<option ${p.voltage === v ? 'selected' : ''}>${v}</option>`).join('')}</select></label></div>
      <div class="kc-card"><h3>Size (mm)</h3><div class="kc-row">
      <label class="kc-f"><span>Length</span><input data-k="length_mm" type="number" value="${esc(p.length_mm)}"></label>
      <label class="kc-f"><span>Width</span><input data-k="width_mm" type="number" value="${esc(p.width_mm)}"></label>
      <label class="kc-f"><span>Height</span><input data-k="height_mm" type="number" value="${esc(p.height_mm)}"></label></div>
      ${isV ? `<label class="kc-f"><span>Terminal layout</span><select data-k="layout">${[['L', 'Left (L)'], ['R', 'Right (R)'], ['L/R', 'Left or right (L/R)']].map(([v, t]) => `<option value="${v}" ${p.layout === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>` : ''}</div>
      <div class="kc-card"><h3>${isV ? 'Vehicles it fits' : 'Uses'}</h3><label class="kc-f"><textarea data-k="applications" rows="6">${esc(p.applications)}</textarea><em>Separate with commas, e.g. Swift, Dzire (P), Baleno</em></label></div>
      <div class="kc-card"><h3>On the website</h3>
      <label class="kc-check"><input type="checkbox" data-k="show" ${p.hidden ? '' : 'checked'}><span><b>Show this battery</b><em>Untick to hide it everywhere (its page, lists, search, finder, compare). Tick again to bring it back.</em></span></label>
      <label class="kc-check"><input type="checkbox" data-k="bestSeller" ${p.bestSeller ? 'checked' : ''}><span><b>Best seller</b><em>Red "Best seller" badge on its card + the Best sellers row on the home page.</em></span></label></div>`,
    foot: `<button class="kc-btn line" data-close>Cancel</button><button class="kc-btn y" data-ok>${svg('check')}Keep changes</button>`,
  });
  w.querySelector('[data-ok]').onclick = () => {
    w.querySelectorAll('[data-k]').forEach((f) => {
      const k = f.dataset.k; let v = f.value.trim();
      if (k === 'show') { if (f.checked) delete p.hidden; else p.hidden = true; return; }
      if (k === 'bestSeller') { if (f.checked) p.bestSeller = true; else delete p.bestSeller; return; }
      if (k === 'ah') { const n = Number(v); if (!n) return; if (p.capacity_on_label) { if (n !== parseInt(p.capacity_on_label, 10)) p.capacity_on_label = `${n}AH@C20`; } else p.capacity_ah_c20 = n; return; }
      if (['length_mm', 'width_mm', 'height_mm'].includes(k)) v = Number(v) || p[k];
      if (k === 'warranty_months') v = v === '' ? null : Number(v);
      p[k] = v;
    });
    S.draft.products[m] = p; save(); w.remove();
    toast(`<b>${esc(m)}</b> details kept. They show on the website after you <b>Publish</b>.`, 4500);
  };
}

// business details
const BIZ = [
  ['Phone numbers', [['tollFree', 'Toll-free number', 'Shown as "Call free". e.g. 1800-180-2263'], ['phone', 'Office phone', 'e.g. 0181-2602263'], ['mobile', 'Mobile', 'e.g. 97791-60647'], ['whatsapp', 'WhatsApp number', 'With 91 in front, no spaces. e.g. 919779160647']]],
  ['Email and address', [['email', 'Email'], ['address', 'Full address', '', 'area'], ['addressShort', 'Short address', 'Used in tight spaces'], ['mapQuery', 'Google Maps search words', 'What the "Directions" button searches for'], ['youtube', 'YouTube channel link']]],
  ['Numbers on the home page', [['monthly', 'Batteries made every month', 'e.g. 55,000+'], ['retailers', 'Retailers & wholesalers', 'e.g. 1200+'], ['customers', 'Customers', 'e.g. 2M+'], ['since', 'Making batteries since', 'Year']]],
  ['Visitor counting', [['gaId', 'Google Analytics ID', 'Looks like G-ABC123XYZ (from Google Analytics → Admin → Data streams). Leave empty = no tracking.']]],
];
const telHref = (n, cc = true) => { const d = String(n).replace(/\D/g, ''); return d.startsWith('1800') ? `tel:${d}` : `tel:+91${d.replace(/^0/, '').replace(/^91(?=\d{10}$)/, '')}`; };
function openBusiness(field) {
  const s = structuredClone(S.draft.settings || S.data.settings);
  const w = panel({
    eyebrow: 'Business details', title: 'Phone, email and address',
    intro: 'Used all over the website: header, footer, buttons, contact page and the spec sheets. Change once here, it updates everywhere.',
    body: BIZ.map(([h, fs]) => `<div class="kc-card"><h3>${h}</h3>${fs.map(([k, l, hint, t]) => `<label class="kc-f ${k === field ? 'hl' : ''}"><span>${l}</span>${t === 'area' ? `<textarea data-k="${k}" rows="3">${esc(s[k])}</textarea>` : `<input data-k="${k}" value="${esc(s[k])}">`}${hint ? `<em>${hint}</em>` : ''}</label>`).join('')}</div>`).join('') +
      '<div class="kc-note">Want to change the <b>words around</b> a number (like "Call free")? Close this and click those words instead.</div>',
    foot: `<button class="kc-btn line" data-close>Cancel</button><button class="kc-btn y" data-ok>${svg('check')}Keep changes</button>`,
  });
  setTimeout(() => w.querySelector('.kc-f.hl input, .kc-f.hl textarea')?.focus(), 60);
  w.querySelector('[data-ok]').onclick = () => {
    const ga = w.querySelector('[data-k="gaId"]').value.trim().toUpperCase();
    if (ga && !/^G-[A-Z0-9]{4,15}$/.test(ga)) { toast('The <b>Google Analytics ID</b> must look like <b>G-ABC123XYZ</b>, or be empty.', 5000); return; }
    w.querySelectorAll('[data-k]').forEach((f) => { const k = f.dataset.k; s[k] = k === 'since' ? Number(f.value) || s[k] : f.value.trim(); });
    if (ga) s.gaId = ga; else delete s.gaId;
    s.tollFreeHref = telHref(s.tollFree); s.phoneHref = telHref(s.phone); s.mobileHref = telHref(s.mobile); s.whatsapp = s.whatsapp.replace(/\D/g, '');
    S.draft.settings = s; save(); w.remove();
    toast('Business details kept. They show on the website after you <b>Publish</b>.', 4500);
  };
}

// pages
function openPages() {
  const P = S.data.products; const byR = {};
  for (const m of Object.keys(P).sort((a, b) => (P[a].order ?? 999) - (P[b].order ?? 999))) (byR[P[m].category] ||= []).push(m);
  const G = [
    ['Main pages', [['/', 'Home'], ['/batteries/', 'All batteries'], ['/about/', 'About us'], ['/about/our-story/', 'Our story'], ['/about/manufacturing/', 'Our plant'], ['/about/certifications/', 'Certificates'], ['/contact/', 'Contact'], ['/find-a-dealer/', 'Find a dealer'], ['/become-a-dealer/', 'Become a dealer'], ['/warranty/', 'Warranty'], ['/institutions/', 'Institutions & tenders'], ['/faq/', 'Questions (FAQ)'], ['/videos/', 'Videos'], ['/downloads/', 'Downloads']]],
    ['Help & tools', [['/battery-finder/', 'Battery finder'], ['/match-my-battery/', 'Match my old battery'], ['/backup-calculator/', 'Backup calculator'], ['/battery-health-check/', 'Battery health check'], ['/compare/', 'Compare'], ['/guides/', 'Guides'], ['/guides/battery-care/', 'Guide: battery care'], ['/guides/choose-car-battery/', 'Guide: choose a car battery'], ['/guides/inverter-battery-backup/', 'Guide: inverter backup'], ['/guides/tractor-truck-battery/', 'Guide: tractor & truck']]],
    ...Object.entries(byR).map(([r, ms]) => [r, [[`/batteries/${RANGE_SLUG[r]}/`, `All ${r}`], ...ms.map((m) => [urlOfModel(m), `Kaycee ${m}`, `${P[m].capacity_on_label ? parseInt(P[m].capacity_on_label, 10) : P[m].capacity_ah_c20} Ah`])]]),
  ];
  const w = panel({ eyebrow: 'Go to a page', title: 'Pages', intro: 'Open any page and edit it. Your changes wait until you press Publish.', body: `<div class="kc-pages"><div class="kc-quick"><button class="kc-btn line" data-help>${svg('help')}Help</button><button class="kc-btn line" data-exit>${svg('out')}Exit editor</button></div><input type="search" placeholder="Search pages, e.g. DIN55 or contact" data-q>${G.map(([h, ls2]) => `<div data-g><h4>${esc(h)}</h4>${ls2.map(([u, t, s]) => `<a href="${u}" ${u === location.pathname ? 'aria-current="page"' : ''}>${esc(t)}${s ? `<small>${esc(s)}</small>` : ''}</a>`).join('')}</div>`).join('')}</div>` });
  w.querySelector('[data-help]').onclick = () => { w.remove(); openHelp(); };
  w.querySelector('[data-exit]').onclick = () => { w.remove(); exitEditor(); };
  const q = w.querySelector('[data-q]');
  q.oninput = () => { const v = q.value.toLowerCase().trim(); w.querySelectorAll('[data-g]').forEach((g) => { let any = 0; g.querySelectorAll('a').forEach((a) => { const ok = !v || a.textContent.toLowerCase().includes(v); a.hidden = !ok; any += ok; }); g.hidden = !any; }); };
  if (matchMedia('(hover:hover)').matches) q.focus();
}

// changes
function describe(c) {
  if (c.kind === 'text') return `<div class="kc-ch" data-c="${esc(c.k)}"><div class="top"><span>Text${c.undoPublished ? ' · back to original' : ''}</span>${c.e.page ? `<a href="${esc(c.e.page)}">${esc(c.e.page === '/' ? 'Home' : c.e.page)}</a>` : ''}</div>
    <div class="was">${esc(short(plain(c.before)) || '(empty)')}</div><div class="now">${esc(short(plain(c.after)) || '(removed)')}</div>
    <div class="acts"><button data-undo>${svg('undo')} Undo</button></div></div>`;
  if (c.kind === 'photo') return `<div class="kc-ch" data-c="${esc(c.f)}"><div class="top"><span>Photo</span>${c.i.page ? `<a href="${esc(c.i.page)}">${esc(c.i.page === '/' ? 'Home' : c.i.page)}</a>` : ''}</div>
    <div class="pics"><img src="${esc(srcOf(c.before))}" alt=""> → <img src="${esc(srcOf(c.after))}" alt=""></div><div class="acts"><button data-undo>${svg('undo')} Undo</button></div></div>`;
  if (c.kind === 'settings') { const s = S.data.settings; const d = S.draft.settings; return `<div class="kc-ch" data-c="settings"><div class="top"><span>Business details</span></div>${c.keys.filter((k) => !/Href$/.test(k)).map((k) => `<div class="was">${esc(s[k])}</div><div class="now">${esc(d[k])}</div>`).join('')}<div class="acts"><button data-undo>${svg('undo')} Undo</button><button data-open="settings">Open</button></div></div>`; }
  if (c.kind === 'product') {
    const o = S.data.products[c.m] || {}; const d = S.draft.products[c.m]; const lab = { hidden: 'shown on website', bestSeller: 'best seller' };
    const val = (k, x) => (k === 'hidden' ? (x ? 'hidden' : 'shown') : k === 'bestSeller' ? (x ? 'yes' : 'no') : x ?? '—');
    const rows = c.isNew ? `<div class="now">New battery: ${esc(d.category)} · ${esc(d.capacity_ah_c20)} Ah · ${esc(d.length_mm)}×${esc(d.width_mm)}×${esc(d.height_mm)} mm</div>${d.image ? `<div class="pics"><img src="${esc(srcOf(d.imageSm || d.image))}" alt=""></div>` : ''}`
      : c.keys.map((k) => `<div class="was">${esc(lab[k] || k.replace(/_/g, ' '))}: ${esc(val(k, o[k]))}</div><div class="now">${esc(val(k, d[k]))}</div>`).join('');
    return `<div class="kc-ch" data-c="p:${esc(c.m)}"><div class="top"><span>Battery ${esc(c.m)}${c.isNew ? ' · new' : ''}</span>${c.isNew ? '' : `<a href="${urlOfModel(c.m)}">page</a>`}</div>${rows}<div class="acts"><button data-undo>${svg('undo')} Undo</button><button data-open="p:${esc(c.m)}">Open</button></div></div>`;
  }
  if (c.kind === 'videos') return `<div class="kc-ch" data-c="videos"><div class="top"><span>Videos</span><a href="/videos/">page</a></div><div class="now">${esc(more.videoSummary())}</div><div class="acts"><button data-undo>${svg('undo')} Undo</button><button data-open="videos">Open</button></div></div>`;
  if (c.kind === 'faq') return `<div class="kc-ch" data-c="faq"><div class="top"><span>Questions (FAQ)</span><a href="/faq/">page</a></div><div class="now">${esc(more.faqSummary())}</div><div class="acts"><button data-undo>${svg('undo')} Undo</button><button data-open="faq">Open</button></div></div>`;
  if (c.kind === 'guide') return `<div class="kc-ch" data-c="g:${esc(c.g)}"><div class="top"><span>Guide</span><a href="/guides/${esc(c.g)}/">page</a></div><div class="now">${esc(more.guideTitle(c.g))}: text changed</div><div class="acts"><button data-undo>${svg('undo')} Undo</button><button data-open="g:${esc(c.g)}">Open</button></div></div>`;
  return '';
}
function openChanges() {
  const cs = changes();
  const w = panel({ eyebrow: 'Waiting to publish', title: `${cs.length} change${cs.length === 1 ? '' : 's'}`, intro: 'Only you can see these. They go on the website when you press Publish.',
    body: cs.length ? cs.map(describe).join('') : '<div class="kc-empty">No changes yet.<br>Click any text or photo on the page to change it.</div>',
    foot: cs.length ? `<button class="kc-btn red" data-all>Undo all</button><button class="kc-btn y" data-pub>${svg('up')}Publish ${cs.length}</button>` : '' });
  w.addEventListener('click', (e) => {
    const box = e.target.closest('.kc-ch');
    if (e.target.closest('[data-open]')) { const o = e.target.closest('[data-open]').dataset.open; w.remove(); return o === 'settings' ? openBusiness() : o === 'videos' ? more.openVideos() : o === 'faq' ? more.openFaq() : o.startsWith('g:') ? more.openGuide(o.slice(2)) : openBattery(o.slice(2)); }
    if (e.target.closest('[data-undo]') && box) { undo(box.dataset.c); w.remove(); openChanges(); }
    if (e.target.closest('[data-all]') && confirm('Undo all changes that are not published yet?')) { S.draft = blank(); save(); location.reload(); }
    if (e.target.closest('[data-pub]')) { w.remove(); openPublish(); }
  });
}
function undo(c) {
  if (c === 'settings') { S.draft.settings = null; return save(); }
  if (c.startsWith('p:')) { const d = S.draft.products[c.slice(2)]; if (d && !S.data.products[c.slice(2)]) { delete S.draft.uploads[d.image]; delete S.draft.uploads[d.imageSm]; } delete S.draft.products[c.slice(2)]; return save(); }
  if (c === 'videos') { S.draft.videos = null; return save(); }
  if (c === 'faq') { S.draft.faq = null; return save(); }
  if (c.startsWith('g:')) { delete S.draft.guides[c.slice(2)]; return save(); }
  const pubE = new Map(S.published.edits.map((e) => [key(e.tag, e.from), e]));
  const i = S.draft.edits.findIndex((e) => key(e.tag, e.from) === c);
  if (i >= 0 || pubE.has(c)) {
    const cur = i >= 0 ? S.draft.edits[i] : null; const p = pubE.get(c);
    if (cur) swapText(cur.tag, plain(cur.html), p ? p.html : cur.orig, false); else swapText(p.tag, p.orig ? plain(p.orig) : '', p.html, false);
    if (i >= 0) S.draft.edits.splice(i, 1); if (p) S.draft.edits.push(structuredClone(p));
    return save();
  }
  const im = S.draft.images.find((x) => x.from === c); const p = S.published.images.find((x) => x.from === c);
  S.draft.images = S.draft.images.filter((x) => x.from !== c); if (p) S.draft.images.push(structuredClone(p));
  if (im) { delete S.draft.uploads[im.to]; delete S.draft.uploads[im.toSm]; }
  save(); location.reload();
}

// publish
async function openPublish() {
  finishEdit(true);
  const cs = changes(); if (!cs.length) return;
  if (!S.loggedIn) { const d = dialog(`<h2>Please log in again</h2><p>Your changes are safe on this computer. Log in, then press Publish.</p><div class="btns"><a class="kc-btn y" href="/admin/?back=${encodeURIComponent(location.pathname)}">Log in</a></div>`); return d; }
  const d = dialog(`<h2>Publish ${cs.length} change${cs.length === 1 ? '' : 's'}?</h2><p>Everyone will see them on the website in about <b>2 minutes</b>. You can always change them again later.</p>
    <div class="btns"><button class="kc-btn line" data-close>Not yet</button><button class="kc-btn y" data-go>${svg('up')}Publish now</button></div>`);
  d.querySelector('[data-go]').onclick = async () => {
    const box = d.querySelector('.kc-dlg');
    box.innerHTML = '<div class="kc-center"><div class="kc-spin"></div><h2>Saving your changes…</h2><p>Please keep this page open.</p></div>';
    const used = new Set([...S.draft.images.flatMap((i) => [i.to, i.toSm]), ...Object.values(S.draft.products).flatMap((p) => [p.image, p.imageSm])].filter(Boolean));
    const uploads = Object.entries(S.draft.uploads || {}).filter(([p]) => used.has(p)).map(([p, durl]) => ({ path: 'public' + p, data: durl.split(',')[1] }));
    const guides = Object.fromEntries(Object.entries(S.draft.guides || {}).filter(([g]) => changes().some((c) => c.kind === 'guide' && c.g === g)));
    const body = { edits: { edits: S.draft.edits, images: S.draft.images }, settings: S.draft.settings, products: S.draft.products, uploads, videos: S.draft.videos, faq: S.draft.faq, guides };
    let r; try { r = await fetch(API + '?action=publish', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(async (x) => ({ status: x.status, ...(await x.json()) })); } catch (e) { r = { error: 'No internet connection?' }; }
    if (!r.ok) { box.innerHTML = `<h2>Not published</h2><p>${esc(r.error || 'Something went wrong.')} Your changes are still safe on this computer.</p><div class="btns">${r.status === 401 ? `<a class="kc-btn y" href="/admin/?back=${encodeURIComponent(location.pathname)}">Log in again</a>` : '<button class="kc-btn y" data-close>OK</button>'}</div>`; return; }
    box.innerHTML = '<div class="kc-center"><div class="kc-spin"></div><h2>Saved. Updating the website…</h2><p>This takes about 2 minutes. You can keep editing other pages.</p><p data-t style="font-size:13px"></p></div>';
    const sent = S.draft;
    S.published = { rev: r.rev, edits: structuredClone(sent.edits), images: structuredClone(sent.images) };
    mergeSent(sent);
    ls.set('kc-wait', { rev: r.rev, since: Date.now(), edits: sent.edits, images: sent.images, settings: sent.settings, products: sent.products, videos: sent.videos, faq: sent.faq, guides: sent.guides });
    S.draft = { ...blank(), uploads: sent.uploads }; save();
    wait(r.rev, box);
  };
}
async function wait(rev, box) {
  const t0 = Date.now();
  for (;;) {
    const v = await getJSON('/admin/version.json', {});
    if (v.rev === rev) {
      ls.del('kc-wait'); S.live = S.published; if (!changes().length) { S.draft = blank(); ls.del(LS.draft); } else { const pubTo = new Set(S.published.images.flatMap((i) => [i.to, i.toSm])); for (const k of Object.keys(S.draft.uploads || {})) if (pubTo.has(k)) delete S.draft.uploads[k]; save(); } refreshBar();
      if (box) { box.innerHTML = `<div class="kc-center"><div class="kc-big-ok">${svg('check')}</div><h2>Your changes are live</h2><p>Everyone now sees the new website.</p><div class="btns"><button class="kc-btn y" data-r>See it</button></div></div>`; box.querySelector('[data-r]').onclick = () => location.reload(); }
      else toast('<b>Published.</b> Your changes are live on the website.', 6000);
      return;
    }
    const s = Math.round((Date.now() - t0) / 1000);
    if (box) { const p = box.querySelector('[data-t]'); if (p) p.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
    if (s > 900) { if (box) box.innerHTML = '<h2>Still updating</h2><p>It is taking longer than usual. Your changes are saved; check again in a few minutes, or message Growvia.</p><div class="btns"><button class="kc-btn y" data-close>OK</button></div>'; return; }
    await new Promise((r) => setTimeout(r, 6000));
  }
}

// help
function openHelp() {
  const d = dialog(`<h2>How to change your website</h2><p>You are on your real website. Changes only you can see until you publish.</p>
    <div class="kc-steps">
      <div><b>1</b><span><strong>Go to the page</strong>Use <b>Pages</b> at the bottom, or switch to <b>Browse</b> and click around like a visitor.</span></div>
      <div><b>2</b><span><strong>Click and type</strong>In <b>Edit</b> mode, click any text and type. Press <b>Done</b>. Click a photo to change it. Battery facts and phone numbers open a form.</span></div>
      <div><b>3</b><span><strong>Press Publish</strong>Check your list under <b>Changes</b>, then <b>Publish</b>. The website updates in about 2 minutes.</span></div>
    </div>
    <div class="btns"><button class="kc-btn y" data-close>Start editing</button></div>`);
  ls.set(LS.help, 1); return d;
}
async function exitEditor() {
  const n = changes().length;
  if (n && !confirm(`You have ${n} change${n === 1 ? '' : 's'} not published. They stay saved on this computer. Exit the editor?`)) return;
  finishEdit(true);
  await fetch(API + '?action=logout', { method: 'POST' }).catch(() => {});
  ls.del(LS.admin); location.reload();
}

// ---------- the Manage hub (editor-more.js) ----------
const more = await import('./editor-more.js');
more.init({ S, API, save, panel, dialog, closeDialog, toast, esc, svg, resize, changes, getJSON, refreshBar, openBattery, openBusiness, openPages, urlOfModel, srcOf, RANGE_SLUG });

// ---------- go ----------
preview();
setMode(mode);
refreshBar();
if (!ls.get(LS.help, 0)) openHelp();
if (ls.get('kc-wait', null)) wait(S.published.rev, null);
if (!S.loggedIn) toast('You are <b>logged out</b>. You can still edit; log in again before you publish.', 6000);
