// Workbox service worker for the PWA (https://docs.expo.dev/guides/progressive-web-apps/).
// Precaches the app shell so the PWA starts offline; data comes from Supabase (cached by the app).
module.exports = {
  globDirectory: 'dist/',
  globPatterns: ['**/*.{js,html,css,ttf,woff2,ico,png,svg,json}'],
  globIgnores: ['sw.js', 'workbox-*.js', 'metadata.json'],
  swDest: 'dist/sw.js',
  // Single-page app: every navigation is served by index.html, also offline.
  navigateFallback: '/index.html',
  maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
  // A new deployment takes over at the next start instead of waiting for all tabs to close.
  skipWaiting: true,
  clientsClaim: true,
  cleanupOutdatedCaches: true,
};
