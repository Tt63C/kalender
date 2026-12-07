// Renders all app and PWA icons from the single source assets/brand/icon.svg.
// Usage: npm run icons
import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = path.join(root, 'assets', 'brand', 'icon.svg');

const svg = await readFile(source, 'utf8');
// Splash image: same glyph without the full-bleed background (splash background comes from app config).
const splashSvg = svg.replace(/<rect width="1024" height="1024" fill="#0B0B0C"\/>\s*/, '');
if (splashSvg === svg) {
  throw new Error('Background rect not found in icon.svg – splash variant could not be derived.');
}

const outputs = [
  { file: 'assets/images/icon.png', size: 1024, data: svg },
  { file: 'assets/images/splash-icon.png', size: 512, data: splashSvg },
  { file: 'assets/images/favicon.png', size: 48, data: svg },
  { file: 'public/icons/icon-192.png', size: 192, data: svg },
  { file: 'public/icons/icon-512.png', size: 512, data: svg },
  { file: 'public/icons/apple-touch-icon.png', size: 180, data: svg },
];

for (const { file, size, data } of outputs) {
  const target = path.join(root, file);
  await mkdir(path.dirname(target), { recursive: true });
  await sharp(Buffer.from(data), { density: 300 })
    .resize(size, size)
    .png({ compressionLevel: 9 })
    .toFile(target);
  console.log(`${file} (${size}x${size})`);
}
