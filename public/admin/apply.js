// Kaycee website editor: the ONE place that decides which text a change applies to.
// Used in the browser (live preview while editing) and at build time (scripts/postbuild-edits.mjs, via linkedom),
// so what the client sees while editing is exactly what the published site gets.
//
// A text change = { tag, from, html, orig }:
//   tag  = element name of the edited block (P, H2, A, SPAN, ...)
//   from = the block's original text (spaces collapsed)
//   html = the new inner HTML of the block
// A "block" = an element whose content is only text and inline tags (links, bold, small, icons).
// The change applies to every block on the site with the same tag and the same original text.
// A photo change = { from, to } (site paths); the small "-sm" copy is swapped too.

export const INLINE = new Set(['A', 'B', 'STRONG', 'EM', 'I', 'SPAN', 'SMALL', 'BR', 'SUP', 'SUB', 'MARK', 'S', 'U', 'ABBR', 'CODE', 'TIME', 'SVG', 'WBR']);
const SKIP = new Set(['SCRIPT', 'STYLE', 'TEMPLATE', 'NOSCRIPT', 'TEXTAREA', 'SELECT', 'OPTION', 'SVG', 'IFRAME', 'HEAD', 'TITLE']);

export const norm = (s) => String(s || '').replace(/\s+/g, ' ').trim();
const up = (el) => String(el.tagName || el.nodeName || '').toUpperCase();

/** Visible text of an element (icons skipped). */
export function textOf(el) {
  let t = '';
  for (const n of el.childNodes) {
    if (n.nodeType === 3) t += n.nodeValue;
    else if (n.nodeType === 1 && up(n) !== 'SVG' && up(n) !== 'TEMPLATE') t += textOf(n);
  }
  return t;
}
/** true if everything inside is text or inline tags */
export function inlineOnly(el) {
  for (const c of el.children) {
    const t = up(c);
    if (!INLINE.has(t)) return false;
    if (t !== 'SVG' && !inlineOnly(c)) return false;
  }
  return true;
}
const hasOwnText = (el) => [...el.childNodes].some((n) => n.nodeType === 3 && /\S/.test(n.nodeValue));

/** The editable block for an element the user clicked (or null). */
export function blockFor(el) {
  if (!el || el.nodeType !== 1) return null;
  for (let x = el; x; x = x.parentElement) if (SKIP.has(up(x))) return null;
  let b = el;
  if (!inlineOnly(b) || !norm(textOf(b))) return null;
  // climb out of links/bold inside a sentence: the whole sentence is the block
  while (b.parentElement && up(b.parentElement) !== 'BODY' && inlineOnly(b.parentElement) && hasOwnText(b.parentElement)) b = b.parentElement;
  return b;
}

/** All candidate blocks in a document/element (used for matching and for counting pages). */
export function blocks(root) {
  const out = [];
  const walk = (el) => {
    for (const c of el.children) {
      const t = up(c);
      if (SKIP.has(t)) continue;
      if (inlineOnly(c) && norm(textOf(c))) out.push(c);
      walk(c);
    }
  };
  walk(root.body || root);
  return out;
}

export const key = (tag, text) => tag.toUpperCase() + '|' + norm(text);
/** short stable hash (FNV-1a) for the "shows on N pages" index */
export function hash(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(36);
}

/** Apply text + photo changes to a document. Returns how many places changed. */
export function applyEdits(doc, data) {
  let n = 0;
  const edits = (data && data.edits) || [];
  if (edits.length) {
    const want = new Map();
    for (const e of edits) want.set(key(e.tag, e.from), e);
    for (const b of blocks(doc)) {
      if (b.closest && b.closest('[data-kc-ui]')) continue;
      const e = want.get(key(up(b), textOf(b)));
      if (!e) continue;
      b.innerHTML = e.html;
      n++;
    }
  }
  for (const im of (data && data.images) || []) {
    const pairs = [[im.from, im.to]];
    const sm = (p) => p.replace(/(\.\w+)$/, '-sm$1');
    if (im.toSm) pairs.push([sm(im.from), im.toSm]);
    for (const el of doc.querySelectorAll('img, source, button[data-src], a[href$=".webp"], a[href$=".jpg"], a[href$=".png"]')) {
      for (const attr of ['src', 'srcset', 'data-src', 'href']) {
        const v = el.getAttribute(attr);
        if (!v) continue;
        let nv = v;
        for (const [a, b] of pairs) if (nv.includes(a)) nv = nv.split(a).join(b);
        if (nv !== v) { el.setAttribute(attr, nv); n++; }
      }
    }
  }
  return n;
}
