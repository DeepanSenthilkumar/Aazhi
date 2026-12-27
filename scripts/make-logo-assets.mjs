/**
 * Derives transparent-background brand assets from the supplied Aazhi logo JPG
 * (black background) using luminance keying:
 *   1. aazhi-mark-transparent.png  — Tamil "ஆழி" + wave/moon/boat crop (header mark)
 *   2. aazhi-logo-transparent.png  — full lockup incl. AAZHI EXPORT AND IMPORTS
 * Run: node scripts/make-logo-assets.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import jpeg from 'jpeg-js';
import { PNG } from 'pngjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(root, 'apps/web/public/images/brand/aazhi-logo.jpg');
const OUT_DIR = join(root, 'apps/web/public/images/brand');

const raw = readFileSync(SRC);
const img = jpeg.decode(raw, { useTArray: true, formatAsByteIndexed: false });
const { width, height, data } = img;
console.log(`source: ${width}x${height}`);

/** Luminance-keyed alpha: near-black background becomes transparent. */
const keyAlpha = (r, g, b) => {
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  if (lum <= 16) return 0;
  if (lum >= 72) return 255;
  return Math.round(((lum - 16) / (72 - 16)) * 255);
};

/**
 * @param {number} x0 @param {number} y0 @param {number} x1 @param {number} y1 fractions
 * @param {number} down integer downscale factor (box-filter average)
 * @param {(r:number,g:number,b:number)=>[number,number,number]} [remap] per-pixel colour remap
 */
const emit = (name, x0, y0, x1, y1, down = 1, remap) => {
  const sx = Math.round(x0 * width);
  const sy = Math.round(y0 * height);
  const sw = Math.round(((x1 - x0) * width) / down);
  const sh = Math.round(((y1 - y0) * height) / down);
  const png = new PNG({ width: sw, height: sh });
  for (let y = 0; y < sh; y += 1) {
    for (let x = 0; x < sw; x += 1) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let by = 0; by < down; by += 1) {
        for (let bx = 0; bx < down; bx += 1) {
          const px = Math.min(sx + x * down + bx, width - 1);
          const py = Math.min(sy + y * down + by, height - 1);
          const si = (py * width + px) * 4;
          const pr = data[si];
          const pg = data[si + 1];
          const pb = data[si + 2];
          const pa = keyAlpha(pr, pg, pb);
          r += pr;
          g += pg;
          b += pb;
          a += pa;
        }
      }
      const n = down * down;
      let or = Math.round(r / n);
      let og = Math.round(g / n);
      let ob = Math.round(b / n);
      if (remap) [or, og, ob] = remap(or, og, ob);
      const di = (y * sw + x) * 4;
      png.data[di] = or;
      png.data[di + 1] = og;
      png.data[di + 2] = ob;
      png.data[di + 3] = Math.round(a / n);
    }
  }
  const out = PNG.sync.write(png);
  writeFileSync(join(OUT_DIR, name), out);
  console.log(`wrote ${name} (${sw}x${sh}, ${(out.length / 1024).toFixed(0)} KB)`);
};

// Mark: Tamil lettering with wave, moon and boat — excludes the bottom text block.
// Served at ~46-92px, so 4x downscale keeps retina headroom at a fraction of the weight.
emit('aazhi-mark-transparent.png', 0.03, 0.03, 0.97, 0.72, 4);
// Full lockup: everything, for dark surfaces (footer band, login, social cards).
emit('aazhi-logo-transparent.png', 0.0, 0.0, 1.0, 1.0, 2);
// Ink variant for the frosted-white scrolled header: low-chroma pixels (silver
// lettering, foam) get an inverted luminance so the metal reads dark, while the
// saturated cyan wave and gold moon keep their colour.
const toInk = (r, g, b) => {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const sat = max === 0 ? 0 : (max - min) / max;
  if (sat >= 0.3) return [r, g, b];
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const nl = Math.round(255 - lum);
  return [nl, nl, nl];
};
emit('aazhi-mark-ink.png', 0.03, 0.03, 0.97, 0.72, 4, toInk);