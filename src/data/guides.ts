// Guides are markdown files in content/guides (edited in /admin). Front matter: title, short, desc, photo, mins, order.
// Status: written by Growvia 22-11-2026; Kaycee has not reviewed the wording yet (see CLAUDE.md §10).
import type { INUSE } from './site';
import YAML from 'yaml';
export type Guide = { slug: string; title: string; short: string; desc: string; photo: keyof typeof INUSE; mins: number; order?: number; body: string; bodyHi?: string };
const files = import.meta.glob('../../content/guides/*.md', { eager: true, query: '?raw', import: 'default' }) as Record<string, string>;
const parse = (path: string, raw: string): Guide => {
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/)!;
  return { slug: path.split('/').pop()!.replace(/\.md$/, ''), ...(YAML.parse(m[1]) as any), body: m[2] };
};
const hiFiles = import.meta.glob('../../content/guides-hi/*.md', { eager: true, query: '?raw', import: 'default' }) as Record<string, string>;
const hiBody = (slug: string) => { const e = Object.entries(hiFiles).find(([p]) => p.endsWith(`/${slug}.md`)); return e ? e[1].replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '') : undefined; };
export const GUIDES: Guide[] = Object.entries(files).map(([p, r]) => parse(p, r)).map((g) => ({ ...g, bodyHi: hiBody(g.slug) })).sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
export const guideUrl = (g: Guide) => `/guides/${g.slug}/`;
