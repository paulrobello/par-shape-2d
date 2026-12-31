import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../public/', import.meta.url));
const svg = readFileSync(root + 'favicon.svg', 'utf8');
const square = svg.replace(' rx="108"', '');
const mask = square.replace('translate(256 250)', 'translate(256 251) scale(.76)');
if (square === svg || mask === square) throw Error('Update the icon background and mask transforms');
mkdirSync(root + 'icons', { recursive: true });
function render(source, size) {
  return execFileSync('rsvg-convert', ['-w', String(size), '-h', String(size)], { input: source });
}

for (const size of [192, 512]) writeFileSync(root + 'icons/icon-' + size + '.png', render(svg, size));
writeFileSync(root + 'icons/apple-touch-icon.png', render(square, 180));
writeFileSync(root + 'icons/icon-maskable-512.png', render(mask, 512));
writeFileSync(root + 'favicon-96x96.png', render(svg, 96));

// ICO stores a six-byte header, sixteen bytes per directory entry, then the PNGs.
const sizes = [16, 32, 48];
const header = Buffer.alloc(6 + sizes.length * 16);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(sizes.length, 4);
let offset = header.length;
const rasters = sizes.map((size, i) => {
  const png = render(svg, size);
  const start = 6 + 16 * i;
  header[start] = header[start + 1] = size;
  header.writeUInt16LE(1, start + 4);
  header.writeUInt16LE(32, start + 6);
  header.writeUInt32LE(png.length, start + 8);
  header.writeUInt32LE(offset, start + 12);
  offset += png.length;
  return png;
});
writeFileSync(root + 'favicon.ico', Buffer.concat([header, ...rasters]));
