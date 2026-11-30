// Inverter backup estimate, used by the Backup Calculator, Battery Finder and inverter product pages.
// Estimate only: hours = Ah × 12 V × 70% ÷ load (W). The 70% covers inverter losses and not draining
// the battery flat. Real backup depends on battery age, inverter efficiency, temperature and charge state.
export const SYS_V = 12;
export const FACTOR = 0.7;
export const backupHours = (ah: number, watts: number, batteries = 1) =>
  watts > 0 ? (ah * SYS_V * batteries * FACTOR) / watts : 0;
export const ahNeeded = (watts: number, hours: number) => (watts * hours) / (SYS_V * FACTOR);
export const fmtHours = (h: number) => {
  if (!isFinite(h) || h <= 0) return '–';
  if (h >= 24) return '24 h+';
  const hh = Math.floor(h);
  const mm = Math.round((h - hh) * 60 / 15) * 15;
  return mm === 60 ? `${hh + 1} h` : mm ? `${hh} h ${mm} min` : `${hh} h`;
};
/** Common inverter sizes (VA). Load W ÷ 0.8 power factor, rounded up. General guidance, not a Kaycee product. */
export const inverterVA = (watts: number) => {
  const need = watts / 0.8;
  return [600, 900, 1100, 1500, 2000, 2500, 3500, 5000].find((v) => v >= need) ?? Math.ceil(need / 500) * 500;
};
// Typical running watts. Shown to the visitor so they can adjust.
export const APPLIANCES = [
  { k: 'bulb', n: 'LED bulb', w: 10, d: 4 },
  { k: 'tube', n: 'LED tube light', w: 20, d: 2 },
  { k: 'fan', n: 'Ceiling fan', w: 75, d: 2 },
  { k: 'bldc', n: 'BLDC (energy-saving) fan', w: 30, d: 0 },
  { k: 'tv', n: 'LED TV (32–43")', w: 60, d: 1 },
  { k: 'router', n: 'Wi-Fi router', w: 10, d: 1 },
  { k: 'laptop', n: 'Laptop', w: 60, d: 0 },
  { k: 'pc', n: 'Desktop computer', w: 150, d: 0 },
  { k: 'fridge', n: 'Refrigerator (average)', w: 150, d: 0 },
  { k: 'cooler', n: 'Air cooler', w: 200, d: 0 },
];
