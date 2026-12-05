// Vehicle pages: content/vehicles.json is built by tools/build_vehicles.py from the catalogue fitment
// lists (Catalogue-KC-19-08-2026 p4-p5). Each "fits" row keeps the catalogue's own words in "as".
import data from '../../content/vehicles.json';
import { products, type Product } from './site';

export type Fit = { model: string; fuel: string; as: string };
export type Vehicle = { slug: string; name: string; brand: string; type: VType; fits: Fit[] };
export type VType = 'car' | 'tractor' | 'truck' | 'bus' | 'three-wheeler' | 'equipment';

const ALL = data.vehicles as Vehicle[];
export const VTYPES: { key: VType; name: string; one: string; icon: string }[] = [
  { key: 'car', name: 'Cars, SUVs & vans', one: 'car', icon: 'car' },
  { key: 'tractor', name: 'Tractors', one: 'tractor', icon: 'tractor' },
  { key: 'truck', name: 'Trucks & pickups', one: 'truck', icon: 'truck' },
  { key: 'bus', name: 'Buses', one: 'bus', icon: 'bus' },
  { key: 'three-wheeler', name: '3-wheelers', one: '3-wheeler', icon: 'erick' },
  { key: 'equipment', name: 'Machines & gensets', one: 'machine', icon: 'bolt' },
];
export const vUrl = (v: Vehicle) => `/vehicles/${v.slug}/`;
export const typeOf = (v: Vehicle) => VTYPES.find((t) => t.key === v.type)!;
const byModel = Object.fromEntries(products.map((p) => [p.model, p]));
/** The distinct Kaycee products for a vehicle, in catalogue order (batteries hidden in the editor are left out). */
export const productsFor = (v: Vehicle): Product[] => [...new Set(v.fits.map((f) => f.model))].map((m) => byModel[m]).filter(Boolean).sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
/** Only vehicles that still have at least one battery on the site; their fit rows keep only visible batteries. */
export const VEHICLES: Vehicle[] = ALL.map((v) => ({ ...v, fits: v.fits.filter((f) => byModel[f.model]) })).filter((v) => v.fits.length);
/** Vehicle pages that list a given model (for links from the product page). */
export const vehiclesFor = (model: string) => VEHICLES.filter((v) => v.fits.some((f) => f.model === model));
/** "battery" headline word: "Swaraj tractor battery", "Maruti Swift battery". */
export const headline = (v: Vehicle) => `${v.name} battery`;
