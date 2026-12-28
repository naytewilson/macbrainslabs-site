#!/usr/bin/env node
// Builds every icon from one drawing: Notch, the lab dog, taken from the film as whole pixels.
// assets/notch-mark.svg is the drawing (26 by 18 cells) and the header uses it as it is.
// Dev-only: needs sharp (npm install --no-save sharp@0.35.5) or sharp on NODE_PATH.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const root = path.resolve(import.meta.dirname, '..');
const GROUND = '#0d0f0f';
const drawing = fs.readFileSync(path.join(root, 'assets/notch-mark.svg'), 'utf8');
const [W, H] = drawing.match(/viewBox="0 0 (\d+) (\d+)"/).slice(1).map(Number);
// Every cell of the drawing, as [x, y, colour].
const cells = [...drawing.matchAll(/<path fill="(#[0-9a-f]{6})" d="([^"]*)"/g)].flatMap(([, fill, d]) =>
  [...d.matchAll(/M(\d+) (\d+)h(\d+)v1/g)].flatMap(([, x, y, n]) => Array.from({ length: +n }, (_, i) => [+x + i, +y, fill])));
export const mark = cells.map(([x, y, fill]) => `<rect x="${x}" y="${y}" width="1" height="1" fill="${fill}"/>`).join('');
export const markSize = [W, H];

// Whole pixels only, centred: each cell is k by k, so nothing blurs. Small icons use the head alone.
function icon(px, k, ground, list = cells, w = W, h = H, radius = 0) {
  const ox = Math.round((px - w * k) / 2), oy = Math.round((px - h * k) / 2);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 ${px} ${px}" shape-rendering="crispEdges">`
    + (ground ? `<rect width="${px}" height="${px}" rx="${radius}" fill="${ground}"/>` : '')
    + list.map(([x, y, fill]) => `<rect x="${ox + x * k}" y="${oy + y * k}" width="${k}" height="${k}" fill="${fill}"/>`).join('') + '</svg>\n';
}
const head = cells.filter(([x, y]) => x >= 14 && y >= 1 && y <= 12).map(([x, y, fill]) => [x - 14, y - 1, fill]);

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  const sharp = createRequire(import.meta.url)('sharp');
  const png = (svg) => sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toBuffer();
  const put = (name, data) => fs.writeFileSync(path.join(root, name), data);
  put('favicon.svg', icon(60, 2, GROUND, cells, W, H, 6));
  put('assets/brand-mark-96.png', await png(icon(96, 3, null)));
  put('apple-touch-icon.png', await png(icon(180, 5, GROUND)));
  put('assets/icon-192.png', await png(icon(192, 5, GROUND)));
  put('assets/icon-512.png', await png(icon(512, 14, GROUND)));
  const small = [await png(icon(16, 1, GROUND, head, 12, 12)), await png(icon(32, 1, GROUND)), await png(icon(48, 1, GROUND))];
  [16, 32, 48].forEach((n, i) => put(`assets/icon-${n}.png`, small[i]));
  const ico = Buffer.alloc(6 + 16 * small.length);
  ico.writeUInt16LE(1, 2); ico.writeUInt16LE(small.length, 4);
  let at = ico.length;
  small.forEach((b, i) => {
    const o = 6 + 16 * i, n = [16, 32, 48][i];
    ico[o] = n; ico[o + 1] = n; ico.writeUInt16LE(1, o + 4); ico.writeUInt16LE(32, o + 6);
    ico.writeUInt32LE(b.length, o + 8); ico.writeUInt32LE(at, o + 12); at += b.length;
  });
  put('favicon.ico', Buffer.concat([ico, ...small]));
  console.log('GENERATED favicon.svg, favicon.ico, mark, touch icon and app icons');
}
