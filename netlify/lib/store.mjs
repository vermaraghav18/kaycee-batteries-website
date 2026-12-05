// Small saved records for the website editor (new password, enquiries).
// On Netlify: Netlify Blobs (built in, no extra keys). On this Mac: files in .netlify/local-store/.
import fs from 'node:fs';
import path from 'node:path';

export const STORE_NAME = 'kaycee-editor';
// consistency 'strong' needs Netlify's uncachedEdgeURL, which the form event function (Lambda style) does not get: it uses 'eventual'.
export const blobStore = (getStore, consistency = 'strong') => {
  const s = getStore({ name: STORE_NAME, consistency });
  return {
    get: (k) => s.get(k, { type: 'json' }),
    set: (k, v) => s.setJSON(k, v),
    list: async (prefix) => (await s.list({ prefix })).blobs.map((b) => b.key),
  };
};
export const fileStore = (dir) => {
  fs.mkdirSync(dir, { recursive: true });
  const f = (k) => path.join(dir, encodeURIComponent(k) + '.json');
  return {
    get: async (k) => { try { return JSON.parse(fs.readFileSync(f(k), 'utf8')); } catch { return null; } },
    set: async (k, v) => fs.writeFileSync(f(k), JSON.stringify(v)),
    list: async (prefix) => fs.readdirSync(dir).map((x) => decodeURIComponent(x.replace(/\.json$/, ''))).filter((k) => k.startsWith(prefix)),
  };
};
