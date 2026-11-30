import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// SITE_URL: preview URL until the domain is decided (CLAUDE.md §4).
export default defineConfig({
  site: process.env.SITE_URL || 'https://kaycee-preview.netlify.app',
  trailingSlash: 'always',
  integrations: [sitemap({ filter: (p) => !p.includes('/thank-you') && !p.includes('/print/') && !p.includes('/admin/') })],
});
