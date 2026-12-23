// The illusion. Blurry shapes come from one photo, fine lines from the other.
// Your eye loses fine lines with distance, so the picture changes as you walk.
const Blend = (() => {
  const SIZE = 1024, LOW = 256, K = SIZE / LOW;

  // Three quick box blurs are close enough to a gaussian.
  function blur(src, n, sigma) {
    const r = Math.max(1, Math.round((Math.sqrt(4 * sigma * sigma + 1) - 1) / 2));
    let a = Float32Array.from(src), b = new Float32Array(n * n);
    const pass = (from, to) => {           // blurs rows and transposes
      for (let y = 0; y < n; y++) {
        const row = y * n;
        let sum = 0;
        for (let i = -r; i <= r; i++) sum += from[row + Math.min(n - 1, Math.max(0, i))];
        for (let x = 0; x < n; x++) {
          to[x * n + y] = sum / (2 * r + 1);
          sum += from[row + Math.min(n - 1, x + r + 1)] - from[row + Math.max(0, x - r)];
        }
      }
    };
    for (let i = 0; i < 3; i++) { pass(a, b); pass(b, a); }
    return a;
  }

  const shrink = big => {
    const out = new Float32Array(LOW * LOW);
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++)
      out[(y / K | 0) * LOW + (x / K | 0)] += big[y * SIZE + x] / (K * K);
    return out;
  };

  // Smoothly reads a small map at full size.
  function grow(small, x, y) {
    const u = Math.max(0, Math.min(LOW - 1.001, (x + .5) / K - .5));
    const v = Math.max(0, Math.min(LOW - 1.001, (y + .5) / K - .5));
    const i = u | 0, j = v | 0, f = u - i, g = v - j, p = j * LOW + i;
    return (small[p] * (1 - f) + small[p + 1] * f) * (1 - g) +
           (small[p + LOW] * (1 - f) + small[p + LOW + 1] * f) * g;
  }

  // dots: {left, right, mouth}, each [x, y] in photo pixels.
  // Finds a square crop of the near photo that both photos can fill.
  function frame(near, far, zoom = 1) {
    const [l, r, m] = [near.dots.left, near.dots.right, near.dots.mouth];
    const eye = Math.hypot(r[0] - l[0], r[1] - l[1]) || 1;
    const a = Math.atan2(r[1] - l[1], r[0] - l[0]);
    const mid = [(l[0] + r[0]) / 2, (l[1] + r[1]) / 2];
    const drop = ((m[1] - mid[1]) * Math.cos(a) - (m[0] - mid[0]) * Math.sin(a)) / eye;
    let best = null;
    for (let e = .2; e < .56; e += .03) for (const cx of [.5, .45, .55, .4, .6]) for (const cy of [.42, .37, .47, .32, .52]) {
      const s = e * SIZE / eye, c = Math.cos(a) * s, d = Math.sin(a) * s;
      const N = [c, -d, d, c, cx * SIZE - c * mid[0] - d * mid[1], cy * SIZE + d * mid[0] - c * mid[1]];
      const F = match(far.dots, near.dots, N);
      const gap = bare(N, near) * 1.5 + bare(F, far);
      const chin = Math.max(0, cy + drop * e - .86);
      const score = gap * 6 + Math.abs(e - .26) * 1.6 + Math.abs(cx - .5) + Math.abs(cy - .42) + chin * 4;
      if (!best || score < best.score) best = { score, N, F };
    }
    if (zoom !== 1) {
      const h = SIZE / 2, z = t => t.map((v, i) => i < 4 ? v * zoom : (v - h) * zoom + h);
      best = { N: z(best.N), F: z(best.F) };
    }
    return best;
  }

  const at = (t, p) => [t[0] * p[0] + t[2] * p[1] + t[4], t[1] * p[0] + t[3] * p[1] + t[5]];

  function invert([a, b, c, d, e, f]) {
    const q = a * d - b * c;
    return [d / q, -b / q, -c / q, a / q, (c * f - d * e) / q, (b * e - a * f) / q];
  }

  // Eyes land on eyes. The mouth lands on the mouth unless that would
  // squash or skew the photo too far.
  function match(far, near, N) {
    const A = at(N, near.left), B = at(N, near.right), M = at(N, near.mouth);
    const { left: l, right: r, mouth: m } = far;
    const local = (p, q, t) => {
      const u = [q[0] - p[0], q[1] - p[1]], n = u[0] ** 2 + u[1] ** 2 || 1;
      const w = [t[0] - (p[0] + q[0]) / 2, t[1] - (p[1] + q[1]) / 2];
      return [(w[0] * u[0] + w[1] * u[1]) / n, (w[1] * u[0] - w[0] * u[1]) / n];
    };
    const f = local(l, r, m), t = local(A, B, M), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const stretch = clamp(t[1] / (f[1] || .01), .7, 1.45), skew = clamp((t[0] - f[0]) / (f[1] || 1), -.3, .3);
    const n = (r[0] - l[0]) ** 2 + (r[1] - l[1]) ** 2 || 1, ux = (r[0] - l[0]) / n, uy = (r[1] - l[1]) / n;
    const X = [B[0] - A[0], B[1] - A[1]], Y = [-X[1], X[0]];
    const col = (p, q) => { const b = q * stretch, a = p + q * skew; return [a * X[0] + b * Y[0], a * X[1] + b * Y[1]]; };
    const c1 = col(ux, -uy), c2 = col(uy, ux), mid = [(l[0] + r[0]) / 2, (l[1] + r[1]) / 2];
    return [c1[0], c1[1], c2[0], c2[1],
      (A[0] + B[0]) / 2 - c1[0] * mid[0] - c2[0] * mid[1], (A[1] + B[1]) / 2 - c1[1] * mid[0] - c2[1] * mid[1]];
  }

  function bare(t, photo) {
    const inv = invert(t); let out = 0;
    for (let y = 0; y <= 8; y++) for (let x = 0; x <= 8; x++) {
      const p = at(inv, [x * SIZE / 8, y * SIZE / 8]);
      if (p[0] < -2 || p[1] < -2 || p[0] > photo.width + 2 || p[1] > photo.height + 2) out++;
    }
    return out / 81;
  }

  const surface = n => { const c = document.createElement('canvas'); c.width = c.height = n; return c.getContext('2d', { willReadFrequently: true }); };

  // Steps that only depend on the photos and dots, so sliders stay quick.
  function prepare(near, far, zoom) {
    const { N, F } = frame(near, far, zoom), px = SIZE * SIZE;
    const g = surface(SIZE);
    g.imageSmoothingQuality = 'high';
    g.setTransform(...N); g.drawImage(near.image, 0, 0, near.width, near.height);
    const n = g.getImageData(0, 0, SIZE, SIZE).data;
    const luma = new Float32Array(px), cover = new Float32Array(px);
    for (let i = 0; i < px; i++) {
      const a = n[i * 4 + 3];
      cover[i] = a > 250 ? 1 : 0;
      luma[i] = a > 250 ? (.299 * n[i * 4] + .587 * n[i * 4 + 1] + .114 * n[i * 4 + 2]) / 255 : .5;
    }
    // The far photo is only ever seen blurred, so a small copy is enough.
    const f = surface(LOW), inv = invert(F), sm = document.createElement('canvas');
    const k = Math.min(1, 1.5 * Math.hypot(F[0], F[1]) / K);
    sm.width = Math.max(2, far.width * k); sm.height = Math.max(2, far.height * k);
    const sg = sm.getContext('2d', { willReadFrequently: true });
    sg.imageSmoothingQuality = 'high'; sg.drawImage(far.image, 0, 0, sm.width, sm.height);
    const s = sg.getImageData(0, 0, sm.width, sm.height).data, ch = [0, 1, 2].map(() => new Float32Array(LOW * LOW));
    for (let y = 0; y < LOW; y++) for (let x = 0; x < LOW; x++) {
      const p = at(inv, [(x + .5) * K, (y + .5) * K]);     // past the edge, repeat the edge
      const u = Math.max(0, Math.min(sm.width - 1, Math.round(p[0] * k - .5)));
      const v = Math.max(0, Math.min(sm.height - 1, Math.round(p[1] * k - .5)));
      const q = (v * sm.width + u) * 4, o = y * LOW + x;
      const Y = (.299 * s[q] + .587 * s[q + 1] + .114 * s[q + 2]) / 255;
      ch[0][o] = Y; ch[1][o] = s[q] / 255 - Y; ch[2][o] = s[q + 2] / 255 - Y;
    }
    for (let i = 0; i < px; i++) luma[i] *= cover[i];
    const solid = shrink(cover), inside = blur(solid.map(v => v > .99 ? 1 : 0), LOW, 6);
    return { luma, mask: cover, solid, small: shrink(luma), cover: inside.map(v => Math.max(0, v * 2 - 1)), far: ch };
  }

  // reach, 0 to 1: higher keeps coarser lines from the near photo, so you walk
  // further before it disappears. strength, 0 to 1: how bold those lines are.
  function render(p, { reach = .6, strength = .8, colour = true } = {}, out) {
    const wide = 2 ** (reach * 2 - 1);                    // 0.5x to 2x
    const near = 2.1 * wide, far = 4.2 * wide;            // blur radii on the small maps
    const low = blur(p.far[0], LOW, far), edge = blur(p.solid, LOW, near);
    const base = blur(p.small, LOW, near).map((v, i) => v / Math.max(.02, edge[i])); // average of what is there
    const cr = blur(p.far[1], LOW, far), cb = blur(p.far[2], LOW, far);
    let mean = 0, dev = 0;
    for (const v of low) mean += v / low.length;
    for (const v of low) dev += (v - mean) ** 2 / low.length;
    const push = Math.min(1.7, .19 / (Math.sqrt(dev) + .02)), px = SIZE * SIZE;
    const fine = new Float32Array(px), power = new Float32Array(LOW * LOW);
    for (let y = 0, i = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++, i++) {
      fine[i] = p.mask[i] ? p.luma[i] - grow(base, x, y) : 0;
      power[(y / K | 0) * LOW + (x / K | 0)] += fine[i] ** 2 / (K * K);
    }
    // Lift faint areas so the whole near face reads, not just its sharpest parts.
    const level = blur(power, LOW, 14).map((v, i) => .1 * (.35 + strength * 1.3) / Math.sqrt(Math.sqrt(v) * .1 + .003) * p.cover[i]);
    const img = out.createImageData(SIZE, SIZE), d = img.data, S = colour ? .85 : 0;
    const soft = v => v < 0 ? 0 : v > 1 ? 1 : v;
    for (let y = 0, i = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++, i++) {
      const h = fine[i] * grow(level, x, y);
      let Y = .5 + (grow(low, x, y) - mean) * push * .85 + (mean - .5) * .35 + .42 * Math.tanh(h * 2.6);
      Y = Y < .12 ? .12 * Math.exp((Y - .12) / .12) : Y > .88 ? 1 - .12 * Math.exp((.88 - Y) / .12) : Y;
      const R = grow(cr, x, y) * S, B = grow(cb, x, y) * S, G = -(.299 * R + .114 * B) / .587;
      d[i * 4] = soft(Y + R) * 255; d[i * 4 + 1] = soft(Y + G) * 255; d[i * 4 + 2] = soft(Y + B) * 255; d[i * 4 + 3] = 255;
    }
    out.putImageData(img, 0, 0);
  }

  return { SIZE, prepare, render, frame };
})();
if (typeof module !== 'undefined') module.exports = Blend;
