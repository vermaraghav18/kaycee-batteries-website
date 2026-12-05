// Every fact here comes from a client document. Source noted beside each one.
// Decisions on conflicting facts: see ../../CLAUDE.md section 4.
// Editable content lives in content/*.json + products/*.json + guides/*.md (edited in /admin, Decap CMS).
// Original sources: settings = catalogue back cover, profile p1-p7, ISO/ZED certificates; products = Catalogue-KC-19-08-2026.
import settings from '../../content/settings.json';
import videosJson from '../../content/videos.json';
import rangesJson from '../../content/ranges.json';
import company from '../../content/company.json';
import faqJson from '../../content/faq.json';
import { marked } from 'marked';
const productFiles = import.meta.glob('../../content/products/*.json', { eager: true, import: 'default' });

export const SITE = settings as typeof settings;

export const wa = (text: string) => `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(text)}`;
export const mapsLink = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(SITE.mapQuery)}`;

// YouTube videos on the KayCee Batteries channel (checked via oEmbed 22-11-2026)
type Vid = { id: string; title: string };
export const VIDEOS = videosJson as Record<'plant' | 'car' | 'truck' | 'tractor' | 'erick', Vid> & { more?: Vid[] };
/** Google Analytics ID typed in the website editor (Business details); empty = no tracking. */
export const GA_ID = ((settings as { gaId?: string }).gaId || '').trim();

export type Product = {
  category: string; series: string; model: string; capacity_ah_c20: number;
  length_mm: number; width_mm: number; height_mm: number; layout: string | null;
  applications: string; render: string; warranty_months: number | null; voltage: string;
  source: string; render_is_family: boolean; full_charge_sg: string; note?: string; order?: number; image?: string; imageSm?: string;
  hidden?: boolean; bestSeller?: boolean; added?: string;
  capacity_on_label?: string; bci_group?: string; capacity_ah_c5?: number;
};

export type Range = {
  slug: string; key: string; name: string; short: string; intro: string;
  features: string[]; featureSource: string; render: string; video?: keyof typeof VIDEOS; video2?: keyof typeof VIDEOS;
  vehicleWord: string; inuse: keyof typeof INUSE;
};

// In-use photos (Phase 2): the scene is made in Google Flow, the battery is the REAL 3D render
// cut out and placed in by assets/ai-flow/composite.py, so the product is never AI-redrawn.
export const INUSE = {
  tractor: { model: '115E41', alt: 'Kaycee 115E41 tractor battery on the step of a red tractor beside a wheat field', py: 60 },
  truck: { model: 'N180', alt: 'Kaycee N180 commercial vehicle battery beside a truck wheel at a transport yard', py: 82 },
  car: { model: '38B20', alt: 'Kaycee 38B20 car battery on a garage workbench, car with its bonnet open behind', py: 78 },
  inverter: { model: 'TT20000', alt: 'Kaycee TT20000 tall tubular battery under a home inverter', py: 92, narrow: true },
  erick: { model: 'EV2100', alt: 'Kaycee EV2100 e-rickshaw battery on a city street beside an e-rickshaw', py: 82 },
  golf: { model: 'GC8V', alt: 'Kaycee golf cart battery on the grass beside a golf cart', py: 90 },
};
export const inuseSrc = (k: keyof typeof INUSE, w: 640 | 1200 | 2000 = 1200) => `/img/inuse/${k}-${w}.webp`;
export const inuseSet = (k: keyof typeof INUSE) => `/img/inuse/${k}-640.webp 640w, /img/inuse/${k}-1200.webp 1200w, /img/inuse/${k}-2000.webp 2000w`;

export const RANGES = rangesJson.ranges as Range[];

/** Every battery file, hidden ones too (hidden = switched off in the website editor: no page, not listed anywhere). */
export const allProducts: Product[] = (Object.values(productFiles) as Product[]).sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
export const products: Product[] = allProducts.filter((p) => !p.hidden);
export const bestSellers = products.filter((p) => p.bestSeller);

export const slugOf = (p: Product) => p.model.toLowerCase();
export const rangeOf = (p: Product) => RANGES.find((r) => r.key === p.category)!;
export const urlOf = (p: Product) => `/batteries/${rangeOf(p).slug}/${slugOf(p)}/`;
export const inRange = (r: Range) => products.filter((p) => p.category === r.key);
/** Capacity shown on the site. 115E41 uses its label value (105AH@C20), not the catalogue's 110. */
export const ahOf = (p: Product) => (p.capacity_on_label ? parseInt(p.capacity_on_label, 10) : p.capacity_ah_c20);
export const vehiclesOf = (p: Product) =>
  p.applications.replace(/\.$/, '').split(/,(?![^(]*\))\s*/).map((s) => s.trim()).filter(Boolean); // commas inside ( ) stay, e.g. "Amient (P,D)"
/** Picture of a battery. A battery added in the editor has only its uploaded photo (no 3D render, one angle). */
export const imgOf = (p: Product, angle = 1, sm = false) => (p.image && (angle === 1 || !p.render) ? (sm && p.imageSm ? p.imageSm : p.image) : `/img/cut/${p.render.toLowerCase()}-${angle}${sm ? '-sm' : ''}.webp`);
export const anglesOf = (p: Product) => (p.render ? [1, 2, 3] : [1]);
export const layoutText = (l: string | null) =>
  l === 'L/R' ? 'Left or right' : l === 'L' ? 'Left' : l === 'R' ? 'Right' : null;
export const ahRange = (r: Range) => {
  const a = inRange(r).map(ahOf);
  return `${Math.min(...a)}–${Math.max(...a)} Ah`;
};

export const PROCESS = company.process;
export const TESTS = company.tests;
export const CERTS = company.certs;
export const AWARDS = company.awards;
export const CLIENTS = company.clients;
export const TEAM = company.team;

// {{tokens}} in editable text: site facts, plus {{ah:MODEL}}, {{url:MODEL}}, {{warranty:MODEL}}.
export const fill = (t: string, extra: Record<string, string> = {}) => t.replace(/\{\{\s*([\w]+)(?::([\w-]+))?\s*\}\}/g, (m, k, arg) => {
  if (arg) {
    const p = products.find((x) => x.model.toLowerCase() === arg.toLowerCase());
    if (!p) return m;
    if (k === 'ah') return String(ahOf(p));
    if (k === 'url') return urlOf(p);
    if (k === 'warranty') return String(p.warranty_months ?? '');
    return m;
  }
  const T: Record<string, string> = {
    company: SITE.company, address: SITE.address, since: String(SITE.since), retailers: SITE.retailers, monthly: SITE.monthly, customers: SITE.customers,
    mobile: SITE.mobile, tollFree: SITE.tollFree, tollFreeLink: SITE.tollFreeHref, phone: SITE.phone, email: SITE.email,
    whatsappLink: `https://wa.me/${SITE.whatsapp}`, models: String(products.length), ranges: String(RANGES.length),
    rangeLinks: RANGES.map((r) => `[${r.name}](/batteries/${r.slug}/)`).join(', '),
    rangeLinksHi: RANGES.map((r) => `[${RANGE_HI[r.slug] ?? r.name}](/batteries/${r.slug}/)`).join(', '), sg: products[0]?.full_charge_sg ?? '', ...extra,
  };
  return T[k] ?? m;
});
/** Markdown (from the admin) to HTML, after filling tokens. Links to other sites open in a new tab. */
export const md = (t: string, inline = false, extra: Record<string, string> = {}) => {
  const h = (inline ? marked.parseInline(fill(t, extra)) : marked.parse(fill(t, extra))) as string;
  return h.replace(/<a href="(https?:[^"]+)"/g, '<a href="$1" target="_blank" rel="noopener"');
};
export const FAQ = faqJson;

// v2 design: small icon per range (hero picker, menus)
// Hindi range names for {{rangeLinksHi}} in Hindi FAQ answers
export const RANGE_HI: Record<string, string> = { car: 'कार और SUV', 'truck-tractor': 'ट्रक, बस और ट्रैक्टर', inverter: 'इन्वर्टर और ट्यूबलर', 'e-rickshaw': 'ई-रिक्शा', 'golf-cart': 'गोल्फ कार्ट' };
export const RANGE_ICON: Record<string, string> = { car: 'car', 'truck-tractor': 'tractor', inverter: 'home', 'e-rickshaw': 'erick', 'golf-cart': 'golf' };
