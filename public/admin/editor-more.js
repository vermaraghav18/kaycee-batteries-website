// Kaycee website editor: the "Manage" hub (bottom bar → Manage).
// Enquiries (website forms), Batteries (add / hide / best seller), Videos, FAQ, Guides (English + Hindi), Password.
// Everything except Enquiries and Password waits in the Changes list until Publish, like the rest of the editor.
import { marked } from './marked.esm.js';

let C; // what editor.js shares: state, panels, helpers
export function init(ctx) { C = ctx; }
const esc = (s) => C.esc(s);
const svg = (n) => C.svg(n);
const RANGES = [['Car / SUV', 'car', 'Car & SUV'], ['Truck, Bus & Tractor', 'truck-tractor', 'Truck, bus & tractor'], ['Inverter & Tubular', 'inverter', 'Inverter & tubular'], ['E-Rickshaw', 'e-rickshaw', 'E-rickshaw'], ['Golf Cart', 'golf-cart', 'Golf cart']];
const isVehicle = (cat) => /Car|Truck/.test(cat);
const ahOf = (p) => (p.capacity_on_label ? parseInt(p.capacity_on_label, 10) : p.capacity_ah_c20);
const allBatteries = () => ({ ...C.S.data.products, ...C.S.draft.products });
const picOf = (p) => (p.image ? C.srcOf(p.imageSm || p.image) : `/img/cut/${String(p.render).toLowerCase()}-1-sm.webp`);
const dateIN = (iso) => { try { return new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }); } catch { return iso; } };

// ---------- hub ----------
export function openManage() {
  const T = [
    ['leads', 'mail', 'Enquiries', 'Forms people sent from the website. Mark them Called / Done. Download for Excel.'],
    ['batteries', 'bat', 'Batteries', 'Add a new battery, hide one, mark best sellers.'],
    ['videos', 'video', 'Videos', 'Change a YouTube video or add new ones to the Videos page.'],
    ['faq', 'q', 'Questions (FAQ)', 'Questions and answers, English and Hindi side by side.'],
    ['guides', 'book', 'Guides', 'The 4 help guides, English and Hindi side by side.'],
    ['biz', 'phone', 'Business details', 'Phone numbers, email, address, numbers on the home page, Google Analytics.'],
    ['password', 'key', 'Change password', 'Your editor password.'],
    ['logs', 'pulse', 'Error log', 'Short notes when something on the website breaks. Usually empty: send it to your web team if not.'],
  ];
  const w = C.panel({ eyebrow: 'Website editor', title: 'Manage', intro: 'Things that are not on one page. Changes here also wait in <b>Changes</b> until you Publish (except Enquiries and Password, which save at once).',
    body: `<div class="kc-hub">${T.map(([k, i, t, d]) => `<button data-go="${k}">${svg(i)}<span><b>${t}</b><em>${d}</em></span></button>`).join('')}</div>` });
  w.addEventListener('click', (e) => {
    const k = e.target.closest('[data-go]')?.dataset.go; if (!k) return;
    ({ leads: openLeads, batteries: openBatteries, videos: openVideos, faq: openFaq, guides: openGuides, biz: () => C.openBusiness(), password: openPassword, logs: openLogs })[k]();
  });
}
const backBtn = () => `<button class="kc-btn line" data-manage>${svg('grid')}Manage</button>`;
const wireBack = (w) => w.querySelector('[data-manage]')?.addEventListener('click', () => openManage());

// ---------- Error log ----------
export async function openLogs() {
  const w = C.panel({ eyebrow: 'Website health', title: 'Error log', wide: true, intro: 'When a page breaks for a visitor, or the editor server has a problem, a short note lands here (no names or phone numbers). An empty list is good news.',
    body: '<div class="kc-center" style="padding:40px 0"><div class="kc-spin"></div><p>Loading…</p></div>', foot: backBtn() });
  wireBack(w);
  const bd = w.querySelector('.bd');
  let r; try { r = await fetch(C.API + '?action=logs', { cache: 'no-store' }); } catch { r = null; }
  if (r && r.status === 401) { bd.innerHTML = `<div class="kc-empty">You are logged out. <a href="/admin/?back=${encodeURIComponent(location.pathname)}">Log in</a> again.</div>`; return; }
  if (!r || !r.ok) { bd.innerHTML = '<div class="kc-empty">Could not load the error log. Check the internet and try again.</div>'; return; }
  const logs = (await r.json()).logs || [];
  const lc = await fetch('/admin/linkcheck.json', { cache: 'no-store' }).then((x) => (x.ok ? x.json() : null)).catch(() => null);
  const links = !lc ? '' : lc.broken.length
    ? `<div class="kc-lead"><div class="top"><b>Link check</b> · ${esc(dateIN(lc.at))}</div><div><b>${lc.broken.length} broken link${lc.broken.length > 1 ? 's' : ''}</b> on the website:</div>${lc.broken.slice(0, 20).map((b) => `<div class="kc-logsub">${esc(b.url)} · on ${b.pages.map(esc).join(', ')}${b.count > b.pages.length ? ` and ${b.count - b.pages.length} more` : ''}</div>`).join('')}</div>`
    : `<div class="kc-lead s-done"><div class="top"><b>Link check</b> · ${esc(dateIN(lc.at))}</div><div>All ${lc.links.toLocaleString('en-IN')} links and pictures on ${lc.pages} pages work.</div></div>`;
  if (!logs.length) { bd.innerHTML = links + '<div class="kc-empty">No errors. Everything is working.</div>'; return; }
  bd.innerHTML = links + `<p class="kc-note">Newest first, last ${logs.length}. Send a screenshot of this list to your web team.</p>` + logs.map((l) => `<div class="kc-lead"><div class="top"><b>${l.kind === 'server' ? 'Server' : 'Page'}</b> · ${esc(dateIN(l.at))}</div><div>${esc(l.msg)}</div><div class="kc-logsub">${esc(l.page || '')}${l.src ? ` · ${esc(l.src)}${l.line ? ':' + l.line : ''}` : ''}${l.browser ? ` · ${esc(l.browser)}` : ''}</div></div>`).join('');
}

// ---------- Enquiries ----------
const FORM = { contact: 'Contact', dealer: 'Dealer', warranty: 'Warranty' };
const STATUS = ['New', 'Called', 'Done'];
let LEADS = null; let leadFilter = 'all';
export async function openLeads() {
  const w = C.panel({ eyebrow: 'Website forms', title: 'Enquiries', wide: true, intro: 'Every form sent from the website (contact, dealer, warranty), newest first. Only you can see this list.',
    body: '<div class="kc-center" style="padding:40px 0"><div class="kc-spin"></div><p>Loading…</p></div>', foot: `${backBtn()}<button class="kc-btn y" data-csv disabled>${svg('dl')}Download for Excel</button>` });
  wireBack(w);
  const bd = w.querySelector('.bd');
  let r; try { r = await fetch(C.API + '?action=leads', { cache: 'no-store' }); } catch { r = null; }
  if (!r || r.status === 401) { bd.innerHTML = `<div class="kc-empty">You are logged out. <a href="/admin/?back=${encodeURIComponent(location.pathname)}">Log in</a> to see enquiries.</div>`; return; }
  if (!r.ok) { bd.innerHTML = '<div class="kc-empty">Could not load the enquiries. Check the internet and try again.</div>'; return; }
  LEADS = (await r.json()).leads || [];
  const csv = w.querySelector('[data-csv]'); csv.disabled = !LEADS.length; csv.onclick = () => downloadCsv(LEADS);
  const render = () => {
    const n = (s) => LEADS.filter((l) => s === 'all' || (l.status || 'New') === s).length;
    const list = LEADS.filter((l) => leadFilter === 'all' || (l.status || 'New') === leadFilter);
    bd.innerHTML = `<div class="kc-chips">${['all', ...STATUS].map((s) => `<button data-f="${s}" aria-pressed="${leadFilter === s}">${s === 'all' ? 'All' : s} <i>${n(s)}</i></button>`).join('')}</div>` +
      (list.length ? list.map(leadCard).join('') : `<div class="kc-empty">${LEADS.length ? 'Nothing here.' : 'No enquiries yet.<br>When someone sends a form on the website, it shows here.'}</div>`);
  };
  render();
  bd.addEventListener('click', (e) => {
    const f = e.target.closest('[data-f]'); if (f) { leadFilter = f.dataset.f; render(); }
  });
  bd.addEventListener('change', async (e) => {
    const sel = e.target.closest('select[data-status]'); if (!sel) return;
    const k = sel.dataset.status; const l = LEADS.find((x) => x.key === k); const was = l.status || 'New';
    sel.disabled = true;
    const res = await fetch(C.API + '?action=lead', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key: k, status: sel.value }) }).then((x) => x.json()).catch(() => ({}));
    sel.disabled = false;
    if (res.ok) { l.status = sel.value; C.toast(`Marked <b>${esc(sel.value)}</b>.`); render(); } else { sel.value = was; C.toast(esc(res.error || 'Not saved. Try again.')); }
  });
}
function leadCard(l) {
  const st = l.status || 'New';
  const tel = String(l.mobile || '').replace(/\D/g, '');
  const wa = tel.length === 10 ? '91' + tel : tel;
  const extra = Object.entries(l.fields || {}).filter(([k]) => !['name', 'mobile', 'city', 'message', 'referrer'].includes(k));
  return `<div class="kc-lead s-${st.toLowerCase()}">
    <div class="top"><span class="when">${esc(dateIN(l.at))}</span><span class="form">${esc(FORM[l.form] || l.form || 'Form')}</span>
      <select data-status="${esc(l.key)}" aria-label="Status">${STATUS.map((s) => `<option ${s === st ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
    <div class="who"><b>${esc(l.name || '(no name)')}</b>${l.city ? ` · ${esc(l.city)}` : ''}</div>
    ${tel ? `<div class="tel"><a href="tel:${esc(tel)}">${svg('phone')}${esc(l.mobile)}</a><a href="https://wa.me/${esc(wa)}" target="_blank" rel="noopener">WhatsApp</a></div>` : ''}
    ${l.message ? `<p class="msg">${esc(l.message)}</p>` : ''}
    ${extra.length ? `<details><summary>All details</summary><table>${extra.map(([k, v]) => `<tr><th>${esc(k.replace(/[_-]/g, ' '))}</th><td>${/^https?:\/\//.test(v) ? `<a href="${esc(v)}" target="_blank" rel="noopener">open file</a>` : esc(v)}</td></tr>`).join('')}</table></details>` : ''}
  </div>`;
}
function downloadCsv(leads) {
  // a cell starting with = + - @ (or tab/CR) would run as an Excel formula: put a ' in front so it shows as plain text
  const q = (v) => { let t = String(v ?? '').replace(/\r?\n/g, ' '); if (/^[=+\-@\t\r]/.test(t)) t = "'" + t; return `"${t.replace(/"/g, '""')}"`; };
  const head = ['Date', 'Form', 'Name', 'Mobile', 'City', 'Message', 'Status', 'Other details'];
  const rows = leads.map((l) => [dateIN(l.at), FORM[l.form] || l.form, l.name, l.mobile, l.city, l.message, l.status || 'New',
    Object.entries(l.fields || {}).filter(([k]) => !['name', 'mobile', 'city', 'message'].includes(k)).map(([k, v]) => `${k}: ${v}`).join(' | ')]);
  const text = '﻿' + [head, ...rows].map((r) => r.map(q).join(',')).join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  a.download = `kaycee-enquiries-${new Date().toISOString().slice(0, 10)}.csv`; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

// ---------- Batteries ----------
export function openBatteries() {
  const P = allBatteries();
  const nBest = Object.values(P).filter((p) => p.bestSeller && !p.hidden).length;
  const w = C.panel({ eyebrow: 'Battery list', title: 'Batteries', wide: true,
    intro: `Tick <b>Best seller</b> to show a red badge on its card and put it in the <b>Best sellers</b> row on the home page (${nBest} ticked now). <b>Hide</b> takes a battery off the whole website until you show it again. Click a name to change its facts.`,
    body: `<div class="kc-quick"><button class="kc-btn y" data-add>${svg('plus')}Add a battery</button></div>` + RANGES.map(([cat, , name]) => {
      const ms = Object.keys(P).filter((m) => P[m].category === cat).sort((a, b) => (P[a].order ?? 999) - (P[b].order ?? 999));
      return `<h4 class="kc-h4">${esc(name)} <small>${ms.length}</small></h4>` + ms.map((m) => { const p = P[m]; const isNew = !C.S.data.products[m];
        return `<div class="kc-brow${p.hidden ? ' off' : ''}" data-m="${esc(m)}"><img src="${esc(picOf(p))}" alt="" loading="lazy">
        <button class="nm" data-edit><b>${esc(m)}</b><small>${esc(ahOf(p))} Ah · ${esc(p.voltage)}${p.warranty_months ? ` · ${p.warranty_months} months` : ''}${isNew ? ' · <i>new</i>' : ''}${p.hidden ? ' · <i>hidden</i>' : ''}</small></button>
        <label class="kc-tick"><input type="checkbox" data-best ${p.bestSeller ? 'checked' : ''} ${p.hidden ? 'disabled' : ''}>Best seller</label>
        <button class="kc-btn line sm" data-hide>${p.hidden ? 'Show again' : 'Hide'}</button></div>`; }).join('');
    }).join(''), foot: backBtn() });
  wireBack(w);
  w.querySelector('[data-add]').onclick = () => openAddBattery();
  w.addEventListener('click', (e) => {
    const row = e.target.closest('.kc-brow'); if (!row) return; const m = row.dataset.m;
    if (e.target.closest('[data-edit]')) { w.remove(); C.openBattery(m); }
    if (e.target.closest('[data-hide]')) { const p = edit(m); if (p.hidden) delete p.hidden; else { p.hidden = true; delete p.bestSeller; } C.save(); openBatteries(); C.toast(p.hidden ? `<b>${esc(m)}</b> will be hidden after you <b>Publish</b>.` : `<b>${esc(m)}</b> will show again after you <b>Publish</b>.`, 4200); }
  });
  w.addEventListener('change', (e) => {
    const cb = e.target.closest('[data-best]'); if (!cb) return; const m = cb.closest('.kc-brow').dataset.m;
    const p = edit(m); if (cb.checked) p.bestSeller = true; else delete p.bestSeller; C.save(); openBatteries();
  });
}
const edit = (m) => (C.S.draft.products[m] ||= structuredClone(C.S.data.products[m]));

function openAddBattery() {
  const series = {}; for (const p of Object.values(allBatteries())) (series[p.category] ||= new Set()).add(p.series);
  const w = C.panel({ eyebrow: 'Batteries', title: 'Add a battery', wide: true,
    intro: 'Fill in the facts from the catalogue or the battery label. The new battery gets its own page and shows in its range, search, the finder, compare and the enquiry list after you <b>Publish</b>.',
    body: `<div class="kc-card"><h3>Which battery</h3>
      <div class="kc-row2"><label class="kc-f"><span>Range *</span><select data-k="category">${RANGES.map(([c, , n]) => `<option value="${esc(c)}">${esc(n)}</option>`).join('')}</select></label>
      <label class="kc-f"><span>Model name *</span><input data-k="model" placeholder="e.g. TT22000" maxlength="20"><em>Letters, numbers and - only</em></label></div>
      <label class="kc-f"><span>Series *</span><input data-k="series" list="kc-series"><datalist id="kc-series"></datalist><em>e.g. JIS, DIN, Tall Tubular. Pick one already used, or type a new one.</em></label></div>
      <div class="kc-card"><h3>Capacity, voltage, warranty</h3><div class="kc-row">
      <label class="kc-f"><span>Capacity (Ah) *</span><input data-k="capacity_ah_c20" type="number" min="1"><em>At the 20-hour rate</em></label>
      <label class="kc-f"><span>Voltage *</span><select data-k="voltage"><option>12V</option><option>8V</option><option>6V</option></select></label>
      <label class="kc-f"><span>Warranty (months)</span><input data-k="warranty_months" type="number" min="0"><em>Empty = "Ask us"</em></label></div></div>
      <div class="kc-card"><h3>Size (mm) *</h3><div class="kc-row">
      <label class="kc-f"><span>Length</span><input data-k="length_mm" type="number" min="10"></label>
      <label class="kc-f"><span>Width</span><input data-k="width_mm" type="number" min="10"></label>
      <label class="kc-f"><span>Height</span><input data-k="height_mm" type="number" min="10"></label></div>
      <label class="kc-f" data-lay><span>Terminal layout</span><select data-k="layout"><option value="L">Left (L)</option><option value="R">Right (R)</option><option value="L/R">Left or right (L/R)</option></select></label></div>
      <div class="kc-card"><h3 data-vh>Vehicles it fits *</h3><label class="kc-f"><textarea data-k="applications" rows="4"></textarea><em>Separate with commas, e.g. Swift, Dzire (P), Baleno</em></label></div>
      <div class="kc-card"><h3>Photo *</h3><div class="kc-addpic"><img alt="" hidden data-prev><button class="kc-btn line" data-pick>${svg('img')}Choose photo</button><input type="file" accept="image/*" hidden data-file></div><em class="kc-hint">A clear photo of the battery on a plain background works best. It is resized for the website.</em></div>`,
    foot: `${backBtn()}<button class="kc-btn y" data-ok>${svg('check')}Add battery</button>` });
  wireBack(w);
  const $ = (k) => w.querySelector(`[data-k="${k}"]`);
  const syncRange = () => { const c = $('category').value; w.querySelector('#kc-series').innerHTML = [...(series[c] || [])].map((s) => `<option value="${esc(s)}">`).join(''); w.querySelector('[data-lay]').hidden = !isVehicle(c); w.querySelector('[data-vh]').textContent = isVehicle(c) ? 'Vehicles it fits *' : 'Uses *'; };
  $('category').onchange = syncRange; syncRange();
  let photo = null;
  const file = w.querySelector('[data-file]');
  w.querySelector('[data-pick]').onclick = () => file.click();
  file.onchange = async () => { const f = file.files[0]; if (!f) return; w.querySelector('[data-pick]').textContent = 'Preparing…'; photo = { big: await C.resize(f, 1600), small: await C.resize(f, 480) }; const im = w.querySelector('[data-prev]'); im.src = photo.small; im.hidden = false; w.querySelector('[data-pick]').innerHTML = `${svg('img')}Choose another`; };
  w.querySelector('[data-ok]').onclick = () => {
    const v = (k) => $(k).value.trim();
    const model = v('model').toUpperCase(); const cat = v('category');
    const P = allBatteries();
    const err = !/^[A-Z0-9-]{2,20}$/.test(model) ? 'Type the <b>model name</b> (letters, numbers and - only).'
      : Object.keys(P).some((m) => m.toUpperCase() === model) ? `<b>${esc(model)}</b> is already in the list. Use <b>Show again</b> if it is hidden.`
      : !v('series') ? 'Type the <b>series</b>.' : !(Number(v('capacity_ah_c20')) > 0) ? 'Type the <b>capacity (Ah)</b>.'
      : !['length_mm', 'width_mm', 'height_mm'].every((k) => Number(v(k)) >= 10) ? 'Type the <b>size</b> (length, width, height in mm).'
      : !v('applications') ? (isVehicle(cat) ? 'Type the <b>vehicles it fits</b>.' : 'Type what it is <b>used for</b>.') : !photo ? 'Choose a <b>photo</b>.' : '';
    if (err) return C.toast(err, 4500);
    const same = Object.values(P).filter((p) => p.category === cat);
    const name = `battery-${model.toLowerCase()}-${Date.now().toString(36)}`;
    const image = `/img/uploads/${name}.webp`; const imageSm = `/img/uploads/${name}-sm.webp`;
    C.S.draft.uploads[image] = photo.big; C.S.draft.uploads[imageSm] = photo.small;
    C.S.draft.products[model] = {
      category: cat, series: v('series'), model, capacity_ah_c20: Number(v('capacity_ah_c20')),
      length_mm: Number(v('length_mm')), width_mm: Number(v('width_mm')), height_mm: Number(v('height_mm')),
      layout: isVehicle(cat) ? v('layout') : null, applications: v('applications'), render: '',
      warranty_months: v('warranty_months') === '' ? null : Number(v('warranty_months')), voltage: v('voltage'),
      source: `Added in the website editor on ${new Date().toISOString().slice(0, 10)}`, render_is_family: false,
      full_charge_sg: same[0]?.full_charge_sg || '', order: Math.max(0, ...same.map((p) => p.order ?? 0)) + 0.5,
      image, imageSm, added: new Date().toISOString(),
    };
    C.save(); openBatteries(); C.toast(`<b>${esc(model)}</b> added. It goes on the website when you <b>Publish</b>.`, 5000);
  };
}

// ---------- Videos ----------
const SLOTS = [['plant', 'Plant video', 'Home, About, Our plant, Inverter range and Videos pages'], ['car', 'Car battery video', 'Car & SUV range page and Videos page'], ['truck', 'Truck battery video', 'Truck, bus & tractor range page and Videos page'], ['tractor', 'Tractor battery video', 'Truck, bus & tractor range page and Videos page'], ['erick', 'E-rickshaw battery video', 'E-rickshaw range page and Videos page']];
export const videoSummary = () => { const v = C.S.draft.videos || {}; const o = C.S.data.videos || {}; const ch = SLOTS.filter(([k]) => JSON.stringify(v[k]) !== JSON.stringify(o[k])).length; const add = (v.more || []).length - (o.more || []).length; return [ch && `${ch} changed`, add > 0 && `${add} added`, add < 0 && `${-add} removed`].filter(Boolean).join(', ') || 'changed'; };
export function openVideos() {
  const v = structuredClone(C.S.draft.videos || C.S.data.videos || {}); v.more ||= [];
  const ok = new Map(); // id -> checked title
  for (const k of SLOTS.map((x) => x[0])) if (v[k]) ok.set(v[k].id, true);
  v.more.forEach((x) => ok.set(x.id, true));
  const row = (x, key, label, where) => `<div class="kc-vrow" data-v="${esc(key)}"><img src="https://i.ytimg.com/vi/${esc(x?.id || '')}/mqdefault.jpg" alt="" ${x?.id ? '' : 'hidden'}>
    <div class="f"><h3>${esc(label)}</h3>${where ? `<em>${esc(where)}</em>` : ''}
    <label class="kc-f"><span>YouTube link</span><input data-link value="${x?.id ? `https://youtu.be/${esc(x.id)}` : ''}" placeholder="https://youtu.be/…"></label>
    <label class="kc-f"><span>Title</span><input data-title value="${esc(x?.title || '')}"></label>
    <div class="vb"><button class="kc-btn line sm" data-check>${svg('check')}Check link</button>${key.startsWith('m') ? `<button class="kc-btn line sm" data-rm>${svg('trash')}Remove</button>` : ''}<span data-st class="st"></span></div></div></div>`;
  const draw = () => SLOTS.map(([k, l, wh]) => row(v[k], k, l, wh)).join('') + `<h4 class="kc-h4">More videos on the Videos page</h4>` + (v.more.map((x, i) => row(x, 'm' + i, `Extra video ${i + 1}`, '')).join('') || '<p class="kc-hint">None yet.</p>') + `<button class="kc-btn line" data-addv>${svg('plus')}Add a video</button>`;
  const w = C.panel({ eyebrow: 'YouTube', title: 'Videos', wide: true, intro: 'Paste the link from YouTube (Share → Copy link) and press <b>Check link</b>. We check that YouTube really shows that video.', body: draw(), foot: `${backBtn()}<button class="kc-btn y" data-ok>${svg('check')}Keep changes</button>` });
  wireBack(w);
  const bd = w.querySelector('.bd');
  const collect = () => bd.querySelectorAll('.kc-vrow').forEach((r) => { const k = r.dataset.v; const x = { id: idOf(r.querySelector('[data-link]').value) || '', title: r.querySelector('[data-title]').value.trim() }; if (k.startsWith('m')) v.more[+k.slice(1)] = x; else v[k] = x; });
  bd.addEventListener('input', (e) => { const r = e.target.closest('.kc-vrow'); if (r && e.target.matches('[data-link]')) r.querySelector('[data-st]').textContent = ''; });
  bd.addEventListener('click', async (e) => {
    const r = e.target.closest('.kc-vrow');
    if (e.target.closest('[data-addv]')) { collect(); v.more.push({ id: '', title: '' }); bd.innerHTML = draw(); bd.querySelector('.kc-vrow:last-of-type [data-link]')?.focus(); return; }
    if (!r) return;
    if (e.target.closest('[data-rm]')) { collect(); v.more.splice(+r.dataset.v.slice(1), 1); bd.innerHTML = draw(); return; }
    if (e.target.closest('[data-check]')) {
      const st = r.querySelector('[data-st]'); st.className = 'st'; st.textContent = 'Checking…';
      const res = await fetch(`${C.API}?action=video&url=${encodeURIComponent(r.querySelector('[data-link]').value)}`, { cache: 'no-store' }).then((x) => x.json()).catch(() => ({ error: 'No internet?' }));
      if (res.ok) { ok.set(res.id, true); st.className = 'st ok'; st.textContent = `✓ Found on YouTube: “${res.title}”${res.channel ? ` (${res.channel})` : ''}`; const t = r.querySelector('[data-title]'); if (!t.value.trim()) t.value = res.title; const im = r.querySelector('img'); im.src = `https://i.ytimg.com/vi/${res.id}/mqdefault.jpg`; im.hidden = false; }
      else { st.className = 'st bad'; st.textContent = res.error || 'Not found.'; }
    }
  });
  w.querySelector('[data-ok]').onclick = () => {
    collect(); v.more = v.more.filter((x) => x.id || x.title);
    const all = [...SLOTS.map(([k]) => v[k]), ...v.more];
    if (all.some((x) => !x || !x.id)) return C.toast('Every video needs a YouTube link.', 4000);
    if (all.some((x) => !ok.has(x.id))) return C.toast('Press <b>Check link</b> on each new link first.', 4000);
    if (all.some((x) => !x.title)) return C.toast('Every video needs a title.', 4000);
    C.S.draft.videos = v; C.save(); w.remove(); C.toast('Videos kept. They show on the website after you <b>Publish</b>.', 4500);
  };
}
const idOf = (u) => { const s = String(u || '').trim(); if (/^[\w-]{11}$/.test(s)) return s; const m = s.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/); return m ? m[1] : null; };

// ---------- markdown preview (same tokens as the website) ----------
function fill(t, hi) {
  const S = C.S.data.settings || {}; const P = allBatteries();
  const rangeLinks = RANGES.map(([, slug, n]) => `[${n}](/batteries/${slug}/)`).join(', ');
  const T = { company: S.company, address: S.address, since: S.since, retailers: S.retailers, monthly: S.monthly, customers: S.customers, mobile: S.mobile, tollFree: S.tollFree, tollFreeLink: S.tollFreeHref, phone: S.phone, email: S.email, whatsappLink: `https://wa.me/${S.whatsapp}`, models: Object.values(P).filter((p) => !p.hidden).length, ranges: RANGES.length, rangeLinks, rangeLinksHi: rangeLinks, sg: '1.260 ± 0.005', pct: '70', example: '…' };
  return String(t || '').replace(/\{\{\s*(\w+)(?::([\w-]+))?\s*\}\}/g, (m, k, arg) => {
    if (arg) { const p = Object.values(P).find((x) => x.model.toLowerCase() === arg.toLowerCase()); if (!p) return m; return k === 'ah' ? ahOf(p) : k === 'url' ? `/batteries/${(RANGES.find((r) => r[0] === p.category) || [])[1]}/${p.model.toLowerCase()}/` : k === 'warranty' ? (p.warranty_months ?? '') : m; }
    return T[k] ?? m;
  }).replace(/^\s*\\?\[\\?\[([\w-]+)\\?\]\\?\]\s*$/gm, (m, n) => `\n<div class="kc-live">${hi ? 'यहाँ अपने-आप बनने वाली टेबल आएगी' : 'Live table here, filled in automatically'} (${n})</div>\n`);
}
const mdHtml = (t, hi, inline) => (inline ? marked.parseInline(fill(t, hi)) : marked.parse(fill(t, hi)));

// ---------- FAQ ----------
export const faqSummary = () => { const d = C.S.draft.faq; const o = C.S.data.faq; if (!d) return ''; const n = (f) => f.cats.reduce((a, c) => a + c.items.length, 0); const dn = n(d) - n(o); return dn > 0 ? `${dn} question(s) added` : dn < 0 ? `${-dn} question(s) removed` : 'questions or answers changed'; };
export function openFaq() {
  const f = structuredClone(C.S.draft.faq || C.S.data.faq);
  const item = (it, ci, ii) => `<div class="kc-qa" data-ci="${ci}" data-ii="${ii}">
    <div class="kc-cols"><div><div class="lang">English</div>
      <label class="kc-f"><span>Question</span><input data-q value="${esc(it.q)}"></label>
      <label class="kc-f"><span>Answer</span><textarea data-a rows="5">${esc(it.a)}</textarea></label></div>
    <div lang="hi"><div class="lang">हिंदी</div>
      <label class="kc-f"><span>सवाल</span><input data-qh value="${esc(it.q_hi || '')}"></label>
      <label class="kc-f"><span>जवाब</span><textarea data-ah rows="5">${esc(it.a_hi || '')}</textarea></label></div></div>
    <div class="kc-prev" hidden></div>
    <div class="vb"><label class="kc-tick"><input type="checkbox" data-home ${it.home ? 'checked' : ''}>Also on the home page</label><button class="kc-btn line sm" data-pv>${svg('eye')}Preview</button><button class="kc-btn line sm" data-rmq>${svg('trash')}Remove</button></div></div>`;
  const draw = () => f.cats.map((c, ci) => `<div class="kc-card"><div class="kc-cols"><label class="kc-f"><span>Group (English)</span><input data-cat="${ci}" value="${esc(c.cat)}"></label><label class="kc-f" lang="hi"><span>समूह (हिंदी)</span><input data-cath="${ci}" value="${esc(c.cat_hi || '')}"></label></div>
    ${c.items.map((it, ii) => item(it, ci, ii)).join('')}<button class="kc-btn line" data-addq="${ci}">${svg('plus')}Add a question here</button></div>`).join('');
  const w = C.panel({ eyebrow: 'FAQ page', title: 'Questions (FAQ)', wide: true,
    intro: 'English on the left, Hindi on the right (shown when visitors pick हिं). Empty Hindi = the English shows. <b>Bold</b> = **word**, a link = [words](/contact/). <b>Preview</b> shows how it looks.',
    body: draw(), foot: `${backBtn()}<button class="kc-btn y" data-ok>${svg('check')}Keep changes</button>` });
  wireBack(w);
  const bd = w.querySelector('.bd');
  const collect = () => {
    bd.querySelectorAll('[data-cat]').forEach((x) => { f.cats[+x.dataset.cat].cat = x.value.trim(); });
    bd.querySelectorAll('[data-cath]').forEach((x) => { const c = f.cats[+x.dataset.cath]; if (x.value.trim()) c.cat_hi = x.value.trim(); else delete c.cat_hi; });
    bd.querySelectorAll('.kc-qa').forEach((b) => { const it = f.cats[+b.dataset.ci].items[+b.dataset.ii]; const g = (s) => b.querySelector(s).value.trim();
      it.q = g('[data-q]'); it.a = g('[data-a]'); it.home = b.querySelector('[data-home]').checked;
      if (g('[data-qh]')) it.q_hi = g('[data-qh]'); else delete it.q_hi; if (g('[data-ah]')) it.a_hi = g('[data-ah]'); else delete it.a_hi; });
  };
  bd.addEventListener('click', (e) => {
    const b = e.target.closest('.kc-qa');
    if (e.target.closest('[data-addq]')) { collect(); const ci = +e.target.closest('[data-addq]').dataset.addq; f.cats[ci].items.push({ q: '', a: '', home: false }); bd.innerHTML = draw(); const qs = bd.querySelectorAll(`.kc-qa[data-ci="${ci}"]`); qs[qs.length - 1].querySelector('[data-q]').focus(); return; }
    if (!b) return;
    if (e.target.closest('[data-rmq]')) { if (!confirm('Remove this question (English and Hindi)?')) return; collect(); f.cats[+b.dataset.ci].items.splice(+b.dataset.ii, 1); bd.innerHTML = draw(); return; }
    if (e.target.closest('[data-pv]')) { collect(); const it = f.cats[+b.dataset.ci].items[+b.dataset.ii]; const pv = b.querySelector('.kc-prev');
      pv.hidden = !pv.hidden; pv.innerHTML = `<div class="kc-cols"><div class="prose"><h3>${esc(it.q)}</h3>${mdHtml(it.a)}</div><div class="prose" lang="hi"><h3>${esc(it.q_hi || it.q)}</h3>${mdHtml(it.a_hi || it.a, true)}</div></div>`; }
  });
  w.querySelector('[data-ok]').onclick = () => {
    collect();
    const bad = f.cats.flatMap((c) => c.items).find((it) => !it.q || !it.a);
    if (bad) return C.toast('Every question needs an <b>English question and answer</b>. Remove the empty one or fill it in.', 5000);
    if (f.cats.some((c) => !c.cat)) return C.toast('Every group needs an English name.', 4000);
    f.cats = f.cats.filter((c) => c.items.length);
    C.S.draft.faq = f; C.save(); w.remove(); C.toast('FAQ kept. It shows on the website after you <b>Publish</b>.', 4500);
  };
}

// ---------- Guides ----------
const splitFm = (t) => { const m = String(t || '').match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/); return m ? { fm: m[1], body: m[2] } : { fm: '', body: String(t || '') }; };
const fmGet = (fm, k) => { const m = fm.match(new RegExp(`^${k}:\\s*(.*)$`, 'm')); if (!m) return ''; let v = m[1].trim(); if (/^".*"$/.test(v)) { try { v = JSON.parse(v); } catch { v = v.slice(1, -1); } } return v; };
const fmSet = (fm, k, v) => { const line = `${k}: ${JSON.stringify(v)}`; const re = new RegExp(`^${k}:.*$`, 'm'); return re.test(fm) ? fm.replace(re, line) : (fm ? fm + '\n' : '') + line; };
const guideText = (g) => ({ ...(C.S.data.guides?.[g] || {}), ...(C.S.draft.guides?.[g] || {}) });
export const guideTitle = (g) => fmGet(splitFm(guideText(g).en).fm, 'title') || g;
export function openGuides() {
  const gs = Object.keys(C.S.data.guides || {});
  const w = C.panel({ eyebrow: 'Help guides', title: 'Guides', intro: 'Pick a guide to change its text in English and Hindi.',
    body: `<div class="kc-pages">${gs.map((g) => `<a href="#" data-g="${esc(g)}">${esc(guideTitle(g))}<small>/guides/${esc(g)}/</small></a>`).join('')}</div>`, foot: backBtn() });
  wireBack(w);
  w.addEventListener('click', (e) => { const a = e.target.closest('[data-g]'); if (a) { e.preventDefault(); openGuide(a.dataset.g); } });
}
export function openGuide(g) {
  const t = guideText(g); const en = splitFm(t.en); const hi = splitFm(t.hi);
  const w = C.panel({ eyebrow: 'Guide', title: esc(guideTitle(g)), wide: true,
    intro: 'English on the left, Hindi on the right. ## = heading, - = list item, **bold**, [words](/link/). Lines like [[backup-table]] are live tables the website fills in: keep them as they are.',
    body: `<div class="kc-cols kc-guide">
      <div><div class="lang">English</div>
        <label class="kc-f"><span>Title</span><input data-k="title" value="${esc(fmGet(en.fm, 'title'))}"></label>
        <label class="kc-f"><span>Short line (on the guide cards)</span><input data-k="short" value="${esc(fmGet(en.fm, 'short'))}"></label>
        <label class="kc-f"><span>Description for Google</span><textarea data-k="desc" rows="2">${esc(fmGet(en.fm, 'desc'))}</textarea></label>
        <label class="kc-f"><span>Text</span><textarea data-k="body" rows="22" class="mono">${esc(en.body.replace(/^\n+/, ''))}</textarea></label></div>
      <div lang="hi"><div class="lang">हिंदी</div>
        <label class="kc-f"><span>शीर्षक</span><input data-k="title_hi" value="${esc(fmGet(hi.fm, 'title'))}"></label>
        <p class="kc-hint" style="min-height:118px">Short line and Google description are English only.</p>
        <label class="kc-f"><span>टेक्स्ट</span><textarea data-k="body_hi" rows="22" class="mono">${esc(hi.body.replace(/^\n+/, ''))}</textarea></label></div></div>
      <div class="kc-prev" hidden></div>`,
    foot: `<button class="kc-btn line" data-list>${svg('book')}All guides</button><button class="kc-btn line" data-pv>${svg('eye')}Preview</button><button class="kc-btn y" data-ok>${svg('check')}Keep changes</button>` });
  w.querySelector('[data-list]').onclick = () => openGuides();
  const v = (k) => w.querySelector(`[data-k="${k}"]`).value;
  w.querySelector('[data-pv]').onclick = () => { const pv = w.querySelector('.kc-prev'); pv.hidden = false;
    pv.innerHTML = `<div class="kc-cols"><div class="prose"><h1>${esc(v('title'))}</h1>${mdHtml(v('body'))}</div><div class="prose" lang="hi"><h1>${esc(v('title_hi') || v('title'))}</h1>${mdHtml(v('body_hi'), true)}</div></div>`; pv.scrollIntoView({ behavior: 'smooth' }); };
  w.querySelector('[data-ok]').onclick = () => {
    if (!v('title').trim()) return C.toast('The guide needs an English title.');
    if (!v('body').trim()) return C.toast('The English text is empty.');
    let fe = en.fm; fe = fmSet(fe, 'title', v('title').trim()); fe = fmSet(fe, 'short', v('short').trim()); fe = fmSet(fe, 'desc', v('desc').trim());
    const newEn = `---\n${fe}\n---\n\n${v('body').trim()}\n`;
    let newHi = t.hi;
    if (v('body_hi').trim() || v('title_hi').trim()) { const fh = fmSet(hi.fm, 'title', (v('title_hi').trim() || v('title').trim())); newHi = `---\n${fh}\n---\n\n${v('body_hi').trim()}\n`; }
    const o = C.S.data.guides?.[g] || {};
    const rec = {}; if (newEn !== o.en) rec.en = newEn; if (newHi !== o.hi && newHi != null) rec.hi = newHi;
    if (Object.keys(rec).length) C.S.draft.guides[g] = rec; else delete C.S.draft.guides[g];
    C.save(); w.remove(); C.toast('Guide kept. It shows on the website after you <b>Publish</b>.', 4500);
  };
}

// ---------- Password ----------
export function openPassword() {
  const w = C.panel({ eyebrow: 'Website editor', title: 'Change password',
    intro: 'Saved straight away (no Publish needed). Other computers that are logged in will have to log in again with the new password.',
    body: `<form class="kc-card" data-pw autocomplete="on"><input type="text" name="username" value="kaycee-editor" autocomplete="username" hidden>
      <label class="kc-f"><span>Old password</span><input type="password" data-old autocomplete="current-password" required></label>
      <label class="kc-f"><span>New password</span><input type="password" data-new autocomplete="new-password" minlength="8" required><em>At least 8 characters</em></label>
      <label class="kc-f"><span>New password again</span><input type="password" data-new2 autocomplete="new-password" minlength="8" required></label>
      <p class="st" data-st></p></form>`,
    foot: `${backBtn()}<button class="kc-btn y" data-ok>${svg('key')}Change password</button>` });
  wireBack(w);
  const st = w.querySelector('[data-st]');
  const go = async () => {
    const o = w.querySelector('[data-old]').value; const n = w.querySelector('[data-new]').value; const n2 = w.querySelector('[data-new2]').value;
    st.className = 'st bad';
    if (!o) return (st.textContent = 'Type your old password.');
    if (n.length < 8) return (st.textContent = 'The new password needs at least 8 characters.');
    if (n !== n2) return (st.textContent = 'The two new passwords are not the same.');
    st.className = 'st'; st.textContent = 'Saving…';
    const r = await fetch(C.API + '?action=password', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ old: o, new: n }) }).then(async (x) => ({ status: x.status, ...(await x.json()) })).catch(() => ({ error: 'No internet connection?' }));
    if (r.ok) { w.remove(); C.toast('<b>Password changed.</b> Use the new one next time you log in.', 6000); }
    else { st.className = 'st bad'; st.textContent = r.status === 401 ? 'You are logged out. Log in again first.' : r.error || 'Not changed.'; }
  };
  w.querySelector('[data-ok]').onclick = go;
  w.querySelector('[data-pw]').addEventListener('submit', (e) => { e.preventDefault(); go(); });
}
