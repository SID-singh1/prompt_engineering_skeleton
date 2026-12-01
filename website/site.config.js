// One place for the facts the whole site repeats. The build (vite.config.js)
// writes these into every page, robots.txt and sitemap.xml.

// The public address, no trailing slash. Change this the day a custom domain
// goes live: canonical links, social previews and the sitemap all follow it.
export const SITE_URL = 'https://prompt-engineering-skeleton-seven.vercel.app';

// The Chrome Web Store listing. Every install button links here.
export const STORE_URL = 'https://chromewebstore.google.com/detail/ofgchgplofilhpadalpodmglogncglkm';

// Pages search engines should list. Sign-in and the dashboards stay out.
export const INDEXED_PAGES = [
  { path: '/', priority: '1.0' },
  { path: '/privacy', priority: '0.3' },
];
