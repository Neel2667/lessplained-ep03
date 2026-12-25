// Upgraded kurzgesagt-cosmos drawing & micro-animation library (deterministic, resolution-independent).
// Base design space: 1920 x 1080. Zero Math.random(), timers, or network calls.
export const TAU = Math.PI * 2;
export const COL = {
  bg_deep: '#0B1020', slate: '#0F172A', light: '#F8FAFC', foam: '#F2FFFA',
  sky: '#78EBF9', cyan: '#38BDF8', water: '#56FFE8', emerald: '#10B981', lab: '#153E32',
  violet: '#3D1662', indigo: '#364085', lav: '#C692C6', magenta: '#ED278F',
  coral: '#FF5770', red: '#EF4444', amber: '#F59E0B', gold: '#FFD349', peach: '#FFBC84',
};

// --- Math & Easing ---
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const frac = (x) => x - Math.floor(x);
export const sm = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
export const easeInOut = (x) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
export const easeOut = (x) => 1 - Math.pow(1 - clamp(x), 3);
export const easeIn = (x) => { x = clamp(x); return x * x * x; };
export const outBack = (x, s = 1.7) => { x = clamp(x); const c3 = s + 1; return 1 + c3 * Math.pow(x - 1, 3) + s * Math.pow(x - 1, 2); };
export const spring = (x, damp = 7, freq = 11) => { x = clamp(x); return x >= 1 ? 1 : 1 - Math.exp(-damp * x) * Math.cos(freq * x); };
export const env = (u, a = 0.12) => sm(u / a) * sm((1 - u) / a);
export const prog = (t, t0, t1) => clamp((t - t0) / Math.max(1e-5, t1 - t0));

// Deterministic PRNG (Mulberry32) & hash
export const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123; return s - Math.floor(s); };
export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// --- Color helpers ---
const hx2 = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const mix = (a, b, k) => {
  const A = hx2(a), B = hx2(b);
  return '#' + A.map((v, i) => Math.round(lerp(v, B[i], clamp(k))).toString(16).padStart(2, '0')).join('');
};
export const rgba = (h, a) => { const [r, g, b] = hx2(h); return `rgba(${r},${g},${b},${clamp(a)})`; };
export const lg = (c, x0, y0, x1, y1, stops) => { const g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach(([o, col]) => g.addColorStop(o, col)); return g; };
export const rg = (c, x, y, r0, r1, stops) => { const g = c.createRadialGradient(x, y, Math.max(0.01, r0), x, y, Math.max(0.02, r1)); stops.forEach(([o, col]) => g.addColorStop(o, col)); return g; };

// --- Paths & 2-tone Kurzgesagt shapes ---
export const ell = (x, y, rx, ry, rot = 0) => (c) => { c.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot, 0, TAU); };
export const rrect = (x, y, w, h, r) => (c) => {
  r = Math.min(r, w / 2, h / 2);
  c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
};
export const poly = (pts) => (c) => {
  if (!pts.length) return;
  c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
  c.closePath();
};

export function shape(c, path, base, o = {}) {
  const sh = o.sh ?? 8, rim = o.rim ?? 3;
  c.save(); c.beginPath(); path(c); c.fillStyle = base; c.fill(); c.clip();
  if (sh > 0) {
    c.beginPath(); c.rect(-9e3, -9e3, 18e3, 18e3);
    c.save(); c.translate(-sh, -sh * 0.8); path(c); c.restore();
    c.fillStyle = o.dark ?? mix(base, '#0B1020', 0.38); c.fill('evenodd');
  }
  if (rim > 0) {
    c.beginPath(); c.rect(-9e3, -9e3, 18e3, 18e3);
    c.save(); c.translate(rim, rim * 0.9); path(c); c.restore();
    c.fillStyle = o.lite ?? 'rgba(255,255,255,0.42)'; c.fill('evenodd');
  }
  c.restore();
}

export function glow(c, x, y, r, col, a = 0.6) {
  if (r <= 0.5 || a <= 0.005) return;
  c.save();
  c.fillStyle = rg(c, x, y, 0, r, [[0, rgba(col, a)], [0.45, rgba(col, a * 0.38)], [1, rgba(col, 0)]]);
  c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  c.restore();
}

// --- Camera & Layers ---
export function applyCamera(c, W, H, { x = 0, y = 0, zoom = 1, rot = 0 } = {}) {
  c.translate(W / 2, H / 2);
  c.rotate(rot);
  c.scale(zoom, zoom);
  c.translate(-W / 2 - x, -H / 2 - y);
}

export function cosmosBg(c, W, H, top = '#0B1020', mid = '#181444', bot = '#261447') {
  c.fillStyle = lg(c, 0, 0, W * 0.3, H, [[0, top], [0.55, mid], [1, bot]]);
  c.fillRect(0, 0, W, H);
}

export function starfield(c, W, H, t, { count = 130, seed = 42, driftX = 4, driftY = 0, a = 0.85 } = {}) {
  const r = rng(seed);
  c.save();
  for (let i = 0; i < count; i++) {
    const px = frac(r() + (driftX * t) / W) * W;
    const py = frac(r() + (driftY * t) / H) * H;
    const rad = 0.9 + Math.pow(r(), 2.6) * 3.1;
    const phase = r() * TAU;
    const speed = 0.8 + r() * 1.9;
    const tw = 0.38 + 0.62 * (0.5 + 0.5 * Math.sin(t * speed + phase));
    const tint = i % 9 === 0 ? COL.sky : i % 13 === 0 ? COL.gold : i % 17 === 0 ? COL.lav : COL.foam;
    c.globalAlpha = a * tw;
    c.fillStyle = tint;
    c.beginPath(); c.arc(px, py, rad, 0, TAU); c.fill();
  }
  c.restore();
}

export function vignette(c, W, H, a = 0.42) {
  c.save();
  c.fillStyle = rg(c, W / 2, H / 2, Math.min(W, H) * 0.36, Math.max(W, H) * 0.72, [[0, 'rgba(0,0,0,0)'], [1, `rgba(6,8,18,${a})`]]);
  c.fillRect(0, 0, W, H);
  c.restore();
}

// --- Solar & Science Visual Primitives ---
export function drawOrbit(c, cx, cy, rx, ry, col = COL.sky, a = 0.28, lw = 2.5, dash = [10, 12]) {
  c.save(); c.strokeStyle = rgba(col, a); c.lineWidth = lw; c.setLineDash(Array.isArray(dash) ? dash : []);
  c.beginPath(); c.ellipse(cx, cy, rx, ry, 0, 0, TAU); c.stroke();
  c.restore();
}

export function drawBezierFlow(c, x0, y0, cx1, cy1, cx2, cy2, x1, y1, t, col = COL.sky, count = 8, r = 5, speed = 0.45) {
  c.save();
  c.strokeStyle = rgba(col, 0.22); c.lineWidth = 3;
  c.beginPath(); c.moveTo(x0, y0); c.bezierCurveTo(cx1, cy1, cx2, cy2, x1, y1); c.stroke();
  for (let i = 0; i < count; i++) {
    const u = frac(t * speed + i / count);
    const inv = 1 - u;
    const x = inv * inv * inv * x0 + 3 * inv * inv * u * cx1 + 3 * inv * u * u * cx2 + u * u * u * x1;
    const y = inv * inv * inv * y0 + 3 * inv * inv * u * cy1 + 3 * inv * u * u * cy2 + u * u * u * y1;
    glow(c, x, y, r * 3.2, col, 0.45 * env(u, 0.14));
    c.fillStyle = rgba('#FFFFFF', 0.9 * env(u, 0.14));
    c.beginPath(); c.arc(x, y, r * (0.65 + 0.35 * env(u, 0.2)), 0, TAU); c.fill();
  }
  c.restore();
}

export function drawSun(c, x, y, r, t, intensity = 1) {
  glow(c, x, y, r * (2.6 + 0.12 * Math.sin(t * 2.1)), COL.amber, 0.32 * intensity);
  glow(c, x, y, r * 1.55, COL.gold, 0.55 * intensity);
  c.save();
  c.fillStyle = rg(c, x - r * 0.22, y - r * 0.22, r * 0.08, r, [
    [0, '#FFF6CC'], [0.42, COL.gold], [0.78, COL.amber], [1, COL.coral],
  ]);
  c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  c.clip();
  // Animated solar granulation blobs
  for (let i = 0; i < 14; i++) {
    const ang = i * 2.399 + t * (0.04 + (i % 3) * 0.015);
    const dist = r * (0.2 + 0.65 * hash(i + 11));
    const bx = x + Math.cos(ang) * dist;
    const by = y + Math.sin(ang) * dist;
    const br = r * (0.12 + 0.14 * hash(i + 29)) * (0.92 + 0.08 * Math.sin(t * 1.7 + i));
    c.fillStyle = rgba(i % 2 === 0 ? '#FFF1A6' : COL.coral, 0.18);
    c.beginPath(); c.arc(bx, by, br, 0, TAU); c.fill();
  }
  c.restore();
}

export function drawEarth(c, x, y, r, t, { darkRatio = 0, aurora = 0 } = {}) {
  glow(c, x, y, r * 1.65, COL.sky, 0.34);
  if (aurora > 0.01) {
    c.save();
    for (let k = -1; k <= 1; k += 2) {
      const ay = y + k * r * 0.86;
      glow(c, x, ay, r * 0.72, k < 0 ? COL.water : COL.magenta, 0.45 * aurora * (0.8 + 0.2 * Math.sin(t * 3 + k)));
    }
    c.restore();
  }
  c.save();
  c.beginPath(); c.arc(x, y, r, 0, TAU);
  c.fillStyle = lg(c, x - r, y - r, x + r, y + r, [[0, COL.sky], [0.55, '#1D74B8'], [1, '#102B5C']]);
  c.fill(); c.clip();
  // Scrolling stylized continents
  const shift = ((t * 0.04) % 1) * r * 2.4;
  c.fillStyle = mix(COL.emerald, '#2BD999', 0.3);
  for (let i = -1; i <= 2; i++) {
    const cx = x - r * 0.8 + i * r * 1.2 + shift - r * 1.2;
    c.beginPath(); c.ellipse(cx, y - r * 0.22, r * 0.36, r * 0.24, 0.3, 0, TAU); c.fill();
    c.beginPath(); c.ellipse(cx + r * 0.28, y + r * 0.32, r * 0.22, r * 0.28, -0.25, 0, TAU); c.fill();
  }
  // Soft cloud bands
  c.fillStyle = 'rgba(255,255,255,0.28)';
  for (let i = 0; i < 4; i++) {
    const cx = x + Math.sin(t * 0.35 + i * 1.9) * r * 0.55;
    const cy = y + (i - 1.5) * r * 0.42;
    c.beginPath(); c.ellipse(cx, cy, r * 0.48, r * 0.08, 0, 0, TAU); c.fill();
  }
  // Night shadow & city lights
  c.fillStyle = `rgba(6,10,24,${lerp(0.45, 0.82, clamp(darkRatio))})`;
  c.beginPath(); c.ellipse(x + r * 0.58, y, r * 0.96, r * 1.2, 0, 0, TAU); c.fill();
  const cityAlpha = clamp(1 - darkRatio * 1.15);
  if (cityAlpha > 0.05) {
    c.fillStyle = rgba(COL.gold, cityAlpha * 0.9);
    for (let i = 0; i < 16; i++) {
      const lx = x + r * (0.18 + 0.58 * hash(i * 7 + 3));
      const ly = y + r * (hash(i * 13 + 5) * 1.1 - 0.55);
      c.beginPath(); c.arc(lx, ly, Math.max(1.5, r * 0.025), 0, TAU); c.fill();
    }
  }
  c.restore();
  // Crisp rim highlight
  c.save(); c.strokeStyle = rgba(COL.sky, 0.55); c.lineWidth = Math.max(2, r * 0.035);
  c.beginPath(); c.arc(x, y, r, Math.PI * 0.65, Math.PI * 1.65); c.stroke(); c.restore();
}

// --- Typography & UI Callouts ---
export function text(c, s, x, y, o = {}) {
  c.save();
  c.font = `${o.weight ?? ''} ${o.size ?? 40}px ${o.font ?? 'PoppinsB'}`.trim();
  c.textAlign = o.align ?? 'center'; c.textBaseline = o.base ?? 'middle';
  c.globalAlpha = (o.a ?? 1) * c.globalAlpha;
  if (o.stroke) { c.lineWidth = o.sw ?? 8; c.strokeStyle = o.stroke; c.lineJoin = 'round'; c.strokeText(s, x, y); }
  c.fillStyle = o.fill ?? COL.light;
  c.fillText(s, x, y);
  c.restore();
}
export function measure(c, s, size, font = 'PoppinsB') {
  c.save(); c.font = `${size}px ${font}`; const w = c.measureText(s).width; c.restore(); return w;
}
export function pill(c, s, x, y, { size = 28, padX = 28, padY = 14, bg = rgba(COL.slate, 0.85), border = COL.sky, fill = COL.foam, a = 1 } = {}) {
  if (a <= 0.01) return;
  const w = measure(c, s, size, 'PoppinsB') + padX * 2;
  const h = size + padY * 2;
  c.save(); c.globalAlpha *= a;
  c.beginPath(); rrect(x - w / 2, y - h / 2, w, h, h / 2)(c);
  c.fillStyle = bg; c.fill();
  c.lineWidth = 2.5; c.strokeStyle = border; c.stroke();
  text(c, s, x, y + 1, { size, fill, font: 'PoppinsB' });
  c.restore();
}
export function ringGauge(c, x, y, r, value, { max = 1, col = COL.cyan, bg = rgba(COL.light, 0.14), lw = 14, label = '' } = {}) {
  const k = clamp(value / Math.max(1e-5, max));
  c.save();
  c.strokeStyle = bg; c.lineWidth = lw; c.lineCap = 'round';
  c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke();
  c.strokeStyle = col; c.beginPath(); c.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + TAU * k); c.stroke();
  if (label) text(c, label, x, y, { size: Math.round(r * 0.42), fill: COL.foam });
  c.restore();
}
export function arrow(c, x0, y0, x1, y1, col = COL.sky, w = 8, a = 1) {
  const ang = Math.atan2(y1 - y0, x1 - x0), hl = w * 2.5;
  c.save(); c.globalAlpha *= a; c.strokeStyle = col; c.fillStyle = col; c.lineWidth = w; c.lineCap = 'round';
  c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1 - Math.cos(ang) * hl * 0.6, y1 - Math.sin(ang) * hl * 0.6); c.stroke();
  c.beginPath();
  c.moveTo(x1, y1);
  c.lineTo(x1 - Math.cos(ang - 0.5) * hl, y1 - Math.sin(ang - 0.5) * hl);
  c.lineTo(x1 - Math.cos(ang + 0.5) * hl, y1 - Math.sin(ang + 0.5) * hl);
  c.closePath(); c.fill();
  c.restore();
}
