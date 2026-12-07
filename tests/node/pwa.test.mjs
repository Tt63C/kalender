// Checks the static PWA files that make the web build installable in Microsoft Edge.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const publicDir = path.join(root, 'public');
const require = createRequire(import.meta.url);

/** Width and height from a PNG's IHDR chunk. */
async function pngSize(file) {
  const buf = await readFile(file);
  assert.equal(buf.toString('ascii', 1, 4), 'PNG', `${file} is not a PNG`);
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

describe('PWA', () => {
  it('has an installable web app manifest', async () => {
    const manifest = JSON.parse(await readFile(path.join(publicDir, 'manifest.json'), 'utf8'));
    assert.equal(manifest.name, 'Kalender');
    assert.equal(manifest.lang, 'de');
    assert.equal(manifest.display, 'standalone');
    assert.equal(manifest.start_url, '/');
    assert.match(manifest.theme_color, /^#[0-9A-F]{6}$/i);

    const sizes = new Set();
    for (const icon of manifest.icons) {
      const { width, height } = await pngSize(path.join(publicDir, icon.src));
      assert.equal(`${width}x${height}`, icon.sizes, `${icon.src} has wrong size`);
      sizes.add(icon.sizes);
    }
    assert.ok(sizes.has('192x192') && sizes.has('512x512'), 'Chromium needs 192 and 512 icons');
    assert.ok(manifest.icons.some((i) => i.purpose === 'maskable'));
  });

  it('links the manifest and registers the service worker', async () => {
    const html = await readFile(path.join(publicDir, 'index.html'), 'utf8');
    assert.match(html, /<link rel="manifest" href="\/manifest\.json"/);
    assert.match(html, /navigator\.serviceWorker\.register\('\/sw\.js'\)/);
    assert.match(html, /<meta name="theme-color"/);
  });

  it('never caches the service worker or HTML shell at the edge', async () => {
    const headers = await readFile(path.join(publicDir, '_headers'), 'utf8');
    assert.match(headers, /\/sw\.js\n\s+Cache-Control: no-cache/);
    assert.match(headers, /\/index\.html\n\s+Cache-Control: no-cache/);
  });

  it('serves the SPA shell for every navigation, also offline', () => {
    const config = require(path.join(root, 'workbox-config.js'));
    assert.equal(config.navigateFallback, '/index.html');
    assert.equal(config.swDest, 'dist/sw.js');
  });
});
