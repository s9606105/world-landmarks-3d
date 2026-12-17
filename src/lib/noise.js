// Deterministic value/gradient noise used by procedural textures and terrain.
export function rng(seed = 1) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

const P = new Uint8Array(512);
{
  const r = rng(1337);
  const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) P[i] = p[i & 255];
}
const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const grad2 = (h, x, y) => { const u = h & 1 ? x : y, v = h & 1 ? y : x; return ((h & 2) ? -u : u) + ((h & 4) ? -v : v) * 0.5; };

// 2D Perlin noise in ~[-1,1]. period>0 makes it tile with that integer period.
export function perlin2(x, y, period = 0) {
  let xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  let x1 = xi + 1, y1 = yi + 1;
  if (period) { xi = ((xi % period) + period) % period; yi = ((yi % period) + period) % period; x1 = (xi + 1) % period; y1 = (yi + 1) % period; }
  const aa = P[P[xi & 255] + (yi & 255)], ab = P[P[xi & 255] + (y1 & 255)];
  const ba = P[P[x1 & 255] + (yi & 255)], bb = P[P[x1 & 255] + (y1 & 255)];
  const u = fade(xf), v = fade(yf);
  const l1 = grad2(aa, xf, yf) + u * (grad2(ba, xf - 1, yf) - grad2(aa, xf, yf));
  const l2 = grad2(ab, xf, yf - 1) + u * (grad2(bb, xf - 1, yf - 1) - grad2(ab, xf, yf - 1));
  return (l1 + v * (l2 - l1)) * 1.4;
}

export function fbm2(x, y, oct = 5, period = 0, lac = 2, gain = 0.5) {
  let a = 1, f = 1, s = 0, n = 0;
  for (let i = 0; i < oct; i++) {
    s += a * perlin2(x * f, y * f, period ? period * f : 0);
    n += a; a *= gain; f *= lac;
  }
  return s / n;
}

export function ridged2(x, y, oct = 5) {
  let a = 0.5, f = 1, s = 0, w = 1;
  for (let i = 0; i < oct; i++) {
    let n = 1 - Math.abs(perlin2(x * f, y * f));
    n *= n * w; w = Math.min(1, n * 2);
    s += n * a; a *= 0.5; f *= 2.03;
  }
  return s;
}
