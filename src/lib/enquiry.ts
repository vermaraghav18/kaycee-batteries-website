// Enquiry list: models + quantities a visitor wants a quote for. Kept only in this browser (localStorage);
// nothing leaves the device until the visitor presses Send (WhatsApp / email).
export const ENQ_KEY = 'kc-enq';
export type Enq = Record<string, number>;
export const readEnq = (): Enq => {
  try { const v = JSON.parse(localStorage.getItem(ENQ_KEY) || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch { return {}; }
};
export const writeEnq = (e: Enq) => {
  Object.keys(e).forEach((k) => { if (!(e[k] > 0)) delete e[k]; });
  try { localStorage.setItem(ENQ_KEY, JSON.stringify(e)); } catch {}
  window.dispatchEvent(new CustomEvent('kc-enq', { detail: e }));
};
export const totalQty = (e: Enq) => Object.values(e).reduce((a, b) => a + b, 0);
