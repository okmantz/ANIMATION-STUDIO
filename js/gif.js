// Minimal animated GIF encoder (fixed 6x7x6 palette + ordered dithering, LZW).
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v / 16 - 0.5));

export class GifWriter {
  constructor(w, h, delayCs = 10) {
    this.w = w; this.h = h; this.delay = delayCs; this.bytes = [];
    const b = this.bytes;
    const str = (s) => { for (const c of s) b.push(c.charCodeAt(0)); };
    const u16 = (v) => b.push(v & 255, (v >> 8) & 255);
    str('GIF89a'); u16(w); u16(h); b.push(0xf7, 0, 0);
    for (let r = 0; r < 6; r++) for (let g = 0; g < 7; g++) for (let bl = 0; bl < 6; bl++) b.push(Math.round(r * 51), Math.round(g * 42.5), Math.round(bl * 51));
    for (let i = 252; i < 256; i++) b.push(0, 0, 0);
    b.push(0x21, 0xff, 0x0b); str('NETSCAPE2.0'); b.push(3, 1, 0, 0, 0);
  }
  addFrame(rgba) {
    const { w, h } = this; const idx = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, p = i * 4, d = BAYER[(y & 3) * 4 + (x & 3)];
      const r = Math.min(5, Math.max(0, Math.round(rgba[p] / 51 + d))), g = Math.min(6, Math.max(0, Math.round(rgba[p + 1] / 42.5 + d))), bl = Math.min(5, Math.max(0, Math.round(rgba[p + 2] / 51 + d)));
      idx[i] = r * 42 + g * 6 + bl;
    }
    const b = this.bytes;
    b.push(0x21, 0xf9, 0x04, 0x04, this.delay & 255, (this.delay >> 8) & 255, 0, 0);
    b.push(0x2c, 0, 0, 0, 0, w & 255, w >> 8, h & 255, h >> 8, 0);
    b.push(8);
    const data = lzw(idx, 8);
    for (let i = 0; i < data.length; i += 255) { const n = Math.min(255, data.length - i); b.push(n); for (let k = 0; k < n; k++) b.push(data[i + k]); }
    b.push(0);
  }
  finish() { this.bytes.push(0x3b); return new Blob([new Uint8Array(this.bytes)], { type: 'image/gif' }); }
}

function lzw(index, minCode) {
  const out = []; let cur = 0, shift = 0;
  const clear = 1 << minCode, eoi = clear + 1;
  let codeSize = minCode + 1, next = eoi + 1;
  let table = new Map();
  const emit = (code) => { cur |= code << shift; shift += codeSize; while (shift >= 8) { out.push(cur & 255); cur >>>= 8; shift -= 8; } };
  emit(clear);
  let ib = index[0];
  for (let i = 1; i < index.length; i++) {
    const k = index[i]; const key = (ib << 8) | k; const c = table.get(key);
    if (c !== undefined) { ib = c; continue; }
    emit(ib);
    if (next === 4096) { emit(clear); next = eoi + 1; codeSize = minCode + 1; table = new Map(); }
    else { if (next >= 1 << codeSize) codeSize++; table.set(key, next++); }
    ib = k;
  }
  emit(ib); emit(eoi);
  if (shift > 0) out.push(cur & 255);
  return out;
}
