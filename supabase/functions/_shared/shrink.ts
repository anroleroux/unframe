import { Image } from "https://deno.land/x/imagescript@1.3.0/mod.ts";

// For each output pixel along one axis, the source pixels it covers
// and how much of each (weights sum to 1).
function spans(from: number, to: number): { start: number; weights: Float32Array }[] {
  const scale = from / to;
  const out = [];
  for (let i = 0; i < to; i++) {
    const a = i * scale, b = a + scale;
    const start = Math.floor(a), end = Math.min(from, Math.ceil(b));
    const weights = new Float32Array(end - start);
    for (let s = start; s < end; s++) weights[s - start] = (Math.min(b, s + 1) - Math.max(a, s)) / scale;
    out.push({ start, weights });
  }
  return out;
}

// Shrink by averaging every source pixel under each new one (an area,
// or box, filter), on a white ground. ImageScript's own resize only
// samples the nearest pixel, which breaks up fine lines when shrinking.
export function shrink(src: Image, width: number, height: number): Image {
  const sw = src.width, sh = src.height, px = src.bitmap;
  const xs = spans(sw, width), ys = spans(sh, height);

  // flatten onto white, as floats
  const flat = new Float32Array(sw * sh * 3);
  for (let i = 0, j = 0; i < px.length; i += 4, j += 3) {
    const a = px[i + 3] / 255, w = 255 * (1 - a);
    flat[j] = px[i] * a + w; flat[j + 1] = px[i + 1] * a + w; flat[j + 2] = px[i + 2] * a + w;
  }
  // across, then down
  const across = new Float32Array(width * sh * 3);
  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < width; x++) {
      const { start, weights } = xs[x];
      let r = 0, g = 0, b = 0;
      for (let k = 0; k < weights.length; k++) {
        const s = (y * sw + start + k) * 3, w = weights[k];
        r += flat[s] * w; g += flat[s + 1] * w; b += flat[s + 2] * w;
      }
      const d = (y * width + x) * 3;
      across[d] = r; across[d + 1] = g; across[d + 2] = b;
    }
  }
  const out = new Image(width, height);
  const dst = out.bitmap;
  for (let y = 0; y < height; y++) {
    const { start, weights } = ys[y];
    for (let x = 0; x < width; x++) {
      let r = 0, g = 0, b = 0;
      for (let k = 0; k < weights.length; k++) {
        const s = ((start + k) * width + x) * 3, w = weights[k];
        r += across[s] * w; g += across[s + 1] * w; b += across[s + 2] * w;
      }
      const d = (y * width + x) * 4;
      dst[d] = r; dst[d + 1] = g; dst[d + 2] = b; dst[d + 3] = 255;
    }
  }
  return out;
}
