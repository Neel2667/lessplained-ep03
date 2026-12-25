// =====================================================================
//  CH03 — "Ninety-Two Seconds"  (Lessplained Ep03 · kurzgesagt-cosmos)
//  Deterministic: every frame is a pure function of (t, chapterT). Seeded hashes only.
// =====================================================================
export const chapter = 'ch03';

// ---------- module-scope frame context (re-assigned every frame) ----------
let X, h, P, G;
let W = 1920, HT = 1080, SL = 7.3467, LA = 1, CT = 0;
const TAU = Math.PI * 2;

// ---------- tiny math / color utils ----------
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, k) => a + (b - a) * k;
const fr = (x) => x - Math.floor(x);
const pr = (t, a, b) => cl((t - a) / (b - a));
const sm = (x) => { x = cl(x); return x * x * (3 - 2 * x); };
const eo = (x) => 1 - Math.pow(1 - cl(x), 3);
const ei = (x) => { x = cl(x); return x * x * x; };
const eio = (x) => { x = cl(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const ob = (x, s = 1.7) => { x = cl(x); const c = s + 1; return 1 + c * Math.pow(x - 1, 3) + s * Math.pow(x - 1, 2); };
const hs = (n) => { const v = h.hash(n); return v >= 0 && v < 1 ? v : fr(v); };
const comma = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

const hx6 = (c) => (c.length === 4 ? '#' + c[1] + c[1] + c[2] + c[2] + c[3] + c[3] : c);
function rgb(hex, a = 1) {
    const n = parseInt(hx6(hex).slice(1), 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
function mx(a, b, k) {
    const x = parseInt(hx6(a).slice(1), 16), y = parseInt(hx6(b).slice(1), 16);
    const c = (s) => Math.round(lerp((x >> s) & 255, (y >> s) & 255, cl(k)));
    return '#' + ((1 << 24) | (c(16) << 16) | (c(8) << 8) | c(0)).toString(16).slice(1);
}
const lgr = (x0, y0, x1, y1, stops) => { const g = X.createLinearGradient(x0, y0, x1, y1); stops.forEach(([o, c]) => g.addColorStop(o, c)); return g; };
const rgr = (x, y, r0, r1, stops) => { const g = X.createRadialGradient(x, y, r0, x, y, r1); stops.forEach(([o, c]) => g.addColorStop(o, c)); return g; };

// ---------- drawing wrappers (layer alpha aware) ----------
const dot = (x, y, r) => { X.beginPath(); X.arc(x, y, Math.max(0.01, r), 0, TAU); X.fill(); };
const fillP = (path, col) => { X.beginPath(); path(X); X.fillStyle = col; X.fill(); };
const seg = (x0, y0, x1, y1, col, w, cap = 'round') => { X.beginPath(); X.moveTo(x0, y0); X.lineTo(x1, y1); X.strokeStyle = col; X.lineWidth = w; X.lineCap = cap; X.stroke(); };
const shp = (path, base, o) => h.shape(X, path, base, o);
const pol = (pts) => (c) => { pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); };
const mw = (s, size, font) => { const w = h.measure(X, s, size, font); return typeof w === 'number' ? w : w.width; };
// screen-space safe-margin fit: returns local-space (x,y) so the glyph box stays in x:[96,1824], y:[72,1008]
function fit(x, y, w, hgt, al) {
    const m = X.getTransform ? X.getTransform() : { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
    const k = Math.hypot(m.a, m.b) || 1;
    const sx = m.a * x + m.c * y + m.e, sy = m.b * x + m.d * y + m.f;
    const ww = w * k, hh = hgt * k;
    let lo = 96 + ww / 2, hi = 1824 - ww / 2;
    if (al === 'left') { lo = 96; hi = 1824 - ww; } else if (al === 'right') { lo = 96 + ww; hi = 1824; }
    const cx = Math.min(Math.max(sx, lo), Math.max(lo, hi));
    const cy = cl(sy, 72 + hh / 2, 1008 - hh / 2);
    return [x + (cx - sx) / k, y + (cy - sy) / k];
}
const txt = (s, x, y, o = {}) => {
    const size = o.size || 32, font = o.font || 'PoppinsB', al = o.align || 'center';
    const w = mw(s, size, font);
    const [xx, yy] = fit(x, y, w, size * 1.1, al);
    h.text(X, s, xx, yy, { base: 'middle', ...o, size, font, align: al, a: (o.a == null ? 1 : o.a) * LA });
};
const pill = (s, x, y, o = {}) => {
    const size = o.size || 28, padX = o.padX == null ? 26 : o.padX, padY = o.padY == null ? 12 : o.padY;
    const w = mw(s, size, 'PoppinsB') + padX * 2;
    const [xx, yy] = fit(x, y, w, size + padY * 2, 'center');
    h.pill(X, s, xx, yy, { size, padX, padY, ...o, a: (o.a == null ? 1 : o.a) * LA });
};
const glow = (x, y, r, col, a = 1) => h.glow(X, x, y, Math.max(1, r), col, cl(a, 0, 1) * LA);
const popAt = (x, y, k, fn) => { if (k <= 0.001) return; X.save(); X.translate(x, y); X.scale(k, k); fn(); X.restore(); };

// ---------- word-sync pulses (falls back gracefully when no word is found) ----------
function wordStart(re) {
    const ws = G.words || [];
    const off = G.t - G.chapterT;
    for (let i = 0; i < ws.length; i++) {
        const w = ws[i];
        const s = String(w.w ?? w.word ?? w.text ?? '');
        if (re.test(s)) {
            let t0 = w.start ?? w.s ?? w.t0 ?? w.time;
            if (typeof t0 !== 'number') return null;
            if (t0 > G.dur + 2) t0 -= off;
            return t0;
        }
    }
    return null;
}
function beat(re, k = 5) {
    const ts = wordStart(re);
    if (ts == null) return 0;
    const d = CT - ts;
    return d >= 0 ? Math.exp(-d * k) : 0;
}

// ---------- shared scene pieces ----------
function bg(lt, top, mid, bot, o = {}) {
    h.cosmosBg(X, W, HT, top, mid, bot);
    (o.neb || []).forEach(([x, y, r, c, a], i) => glow(x + Math.sin(lt * 0.11 + i * 2) * 36, y + Math.cos(lt * 0.13 + i) * 24, r, c, a));
    h.starfield(X, W, HT, G.t, { count: o.stars == null ? 240 : o.stars, seed: o.seed || 3, driftX: o.dx == null ? 5 : o.dx, driftY: o.dy == null ? 1 : o.dy, a: (o.a == null ? 0.9 : o.a) * LA });
}
function camBegin(lt, o = {}) {
    const u = cl(lt / SL);
    X.save();
    h.applyCamera(X, W, HT, {
        x: lerp(o.x0 || 0, o.x1 || 0, u), y: lerp(o.y0 || 0, o.y1 || 0, u),
        zoom: lerp(o.z0 == null ? 1 : o.z0, o.z1 == null ? 1.05 : o.z1, u), rot: o.rot || 0,
    });
}
let PEND = null;
function caption(lt, title, sub, col, t0 = 0.5) { PEND = [lt, title, sub, col, t0]; }
function vig(a) {
    h.vignette(X, W, HT, a);
    if (PEND) { const p = PEND; PEND = null; drawCaption(...p); }
}
function drawCaption(lt, title, sub, col, t0) {
    const a = cl(pr(lt, t0, t0 + 0.35)); if (a <= 0) return;
    const k = ob(pr(lt, t0, t0 + 0.7));
    const x = 120 - (1 - k) * 90, y = 946;
    const w = Math.max(mw(title, 40, 'PoppinsB'), mw(sub, 23, 'PoppinsM')) + 58;
    X.save(); X.globalAlpha = LA * a;
    fillP(h.rrect(x - 22, y - 62, w, 104, 22), rgb(P.bg_deep, 0.74));
    fillP(h.rrect(x - 22, y - 62, 8, 104, 4), col);
    X.restore();
    txt(title, x + 10, y - 26, { size: 40, font: 'PoppinsB', align: 'left', fill: P.light, a });
    txt(sub, x + 10, y + 16, { size: 23, font: 'PoppinsM', align: 'left', fill: col, a });
}
function snow(lt, n, seed, a = 0.8, spd = 1, big = 1) {
    X.save(); X.fillStyle = '#F2FFFA';
    for (let i = 0; i < n; i++) {
        const ph = hs(seed + i * 7.7), sp = (46 + hs(seed + i * 3.3) * 90) * spd;
        const sz = (1 + hs(seed + i * 5.1) * 2.4) * big;
        const y = fr(ph + (lt * sp) / (HT + 60)) * (HT + 60) - 30;
        const x = fr(hs(seed + i * 1.9) + lt * 0.006 * spd) * (W + 80) - 40 + Math.sin(lt * 0.8 + i * 1.7) * 22;
        X.globalAlpha = LA * a * (0.35 + 0.65 * hs(seed + i * 9.1));
        dot(x, y, sz);
    }
    X.restore();
}
function motes(lt, n, seed, col, o = {}) {
    const { vx = 30, vy = -20, size = 3, a = 0.7, x0 = 0, x1 = W, y0 = 0, y1 = HT } = o;
    X.save(); X.globalCompositeOperation = 'lighter'; X.fillStyle = col;
    for (let i = 0; i < n; i++) {
        const u = hs(seed + i * 2.3);
        const x = x0 + fr(hs(seed + i * 4.1) + (lt * vx) / (x1 - x0)) * (x1 - x0);
        const y = y0 + fr(hs(seed + i * 6.7) + (lt * vy) / (y1 - y0)) * (y1 - y0);
        X.globalAlpha = LA * a * (0.3 + 0.7 * (0.5 + 0.5 * Math.sin(lt * 1.5 + i)));
        dot(x, y, size * (0.5 + u));
    }
    X.restore();
}
function star4(x, y, r, col, a, rot = 0) {
    X.save(); X.translate(x, y); X.rotate(rot); X.fillStyle = rgb(col, a); X.beginPath();
    for (let i = 0; i < 8; i++) { const rr = i % 2 ? r * 0.17 : r; const an = (i * Math.PI) / 4; X.lineTo(Math.cos(an) * rr, Math.sin(an) * rr); }
    X.closePath(); X.fill(); X.restore();
}
function flake(x, y, r, rot, a) {
    X.save(); X.translate(x, y); X.rotate(rot); X.strokeStyle = rgb('#DDF4FF', a); X.lineWidth = Math.max(1.5, r * 0.07); X.lineCap = 'round';
    for (let k = 0; k < 6; k++) {
        X.rotate(TAU / 6); X.beginPath(); X.moveTo(0, 0); X.lineTo(r, 0);
        X.moveTo(r * 0.55, 0); X.lineTo(r * 0.78, r * 0.2); X.moveTo(r * 0.55, 0); X.lineTo(r * 0.78, -r * 0.2); X.stroke();
    }
    X.restore();
}
function aurora(lt, o) {
    const { y = 300, amp = 60, hgt = 320, x0 = -40, x1 = W + 40, cols = [P.emerald, P.water], a = 0.6, seed = 1, speed = 0.5, reach = 1, step = 9, fw = 0 } = o;
    X.save(); X.globalCompositeOperation = 'lighter';
    for (let x = x0; x <= x1; x += step) {
        const u = x / W;
        const by = y + Math.sin(u * 5 + lt * speed + seed) * amp + Math.sin(u * 11 - lt * speed * 1.3 + seed * 2) * amp * 0.35;
        const hh = hgt * (0.55 + 0.45 * Math.sin(u * 7 + lt * speed * 0.8 + seed * 3)) * reach;
        if (hh < 4) continue;
        X.globalAlpha = LA * a * (0.6 + 0.4 * Math.sin(u * 23 + lt * 1.5 + seed * 5) ** 2) * (fw ? Math.min(1, (x - x0) / fw, (x1 - x) / fw) : 1);
        X.fillStyle = lgr(0, by - hh, 0, by, [[0, rgb(cols[1], 0)], [0.6, rgb(cols[1], 0.32)], [1, rgb(cols[0], 0.95)]]);
        X.fillRect(x, by - hh, step + 2, hh);
    }
    X.restore();
}
function pine(x, yb, s, lt, col = '#16305A', snowCol = '#DCE8FF') {
    const sw = Math.sin(lt * 0.9 + x * 0.01) * 0.012;
    X.save(); X.translate(x, yb); X.rotate(sw);
    seg(0, 0, 0, -18 * s, '#2A1B3D', 8 * s, 'butt');
    for (let k = 0; k < 3; k++) {
        const by = -14 * s - k * 34 * s, w = (46 - k * 11) * s, tp = by - 52 * s;
        shp(pol([[-w, by], [0, tp], [w, by]]), col);
        fillP(pol([[-w * 0.52, by - 18 * s], [0, tp], [w * 0.2, tp + 22 * s], [-w * 0.1, by - 22 * s]]), rgb(snowCol, 0.9));
    }
    X.restore();
}
function house(x, yb, w, hh, lt, ph) {
    shp(h.rrect(x - w / 2, yb - hh, w, hh, 3), '#222C63');
    shp(pol([[x - w * 0.62, yb - hh + 3], [x, yb - hh - hh * 0.62], [x + w * 0.62, yb - hh + 3]]), '#E3EEFF');
    shp(h.rrect(x + w * 0.22, yb - hh - hh * 0.72, w * 0.12, hh * 0.46, 2), '#3A2F6A');
    // chimney smoke
    X.save();
    for (let k = 0; k < 4; k++) {
        const u = fr(lt * 0.32 + k * 0.25 + ph);
        X.fillStyle = rgb('#C5D2F5', 0.28 * (1 - u));
        dot(x + w * 0.28 + Math.sin(u * 5 + ph) * 8 + u * 14, yb - hh - hh * 0.72 - u * 60, 5 + u * 12);
    }
    X.restore();
    const nw = w > 76 ? 2 : 1;
    for (let k = 0; k < nw; k++) {
        const wx = nw === 2 ? x - w * 0.22 + k * w * 0.44 : x;
        const fl = 0.85 + 0.15 * Math.sin(lt * 3.1 + ph * 9 + k * 2);
        glow(wx, yb - hh * 0.5, w * 0.95, '#FFBC84', 0.34 * fl);
        X.fillStyle = rgb('#FFD349', fl);
        X.fillRect(wx - w * 0.08, yb - hh * 0.72, w * 0.16, hh * 0.34);
        X.fillStyle = rgb('#B9701E', 0.7); X.fillRect(wx - 1, yb - hh * 0.72, 2, hh * 0.34);
        const sp = Math.sin(lt * 2.2 + ph * 13 + k * 1.7);
        if (sp > 0.55) star4(wx, yb - hh * 0.55, w * 0.34 * (sp - 0.4), '#FFF3C4', 0.9, lt * 0.6);
    }
}
function wavyTop(x0, x1, y, amp, fq, ph, step = 16) {
    const pts = [];
    for (let x = x0; x <= x1; x += step) pts.push([x, y + Math.sin(x * fq + ph) * amp + Math.sin(x * fq * 2.3 + ph * 1.7) * amp * 0.4]);
    return pts;
}
function pathLens(pts) { const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return L; }
function pathAt(pts, L, d) {
    d = cl(d, 0, L[L.length - 1]);
    let i = 1; while (i < pts.length - 1 && L[i] < d) i++;
    const s = (d - L[i - 1]) / Math.max(1e-6, L[i] - L[i - 1]);
    return { x: lerp(pts[i - 1][0], pts[i][0], s), y: lerp(pts[i - 1][1], pts[i][1], s) };
}
function flowAlong(pts, lt, o = {}) {
    const { n = 6, speed = 200, col = P.amber, r = 6, a = 1, ph = 0, arrow = false, len = 40, w = 6 } = o;
    const L = pathLens(pts), T = L[L.length - 1];
    X.save(); X.globalCompositeOperation = 'lighter';
    for (let i = 0; i < n; i++) {
        const d = fr(i / n + (lt * speed) / T + ph) * T;
        const env = Math.min(1, d / 60, (T - d) / 60) * a;
        if (env <= 0.01) continue;
        const p = pathAt(pts, L, d);
        if (arrow) {
            const q = pathAt(pts, L, Math.max(0, d - len));
            X.globalCompositeOperation = 'source-over';
            h.arrow(X, q.x, q.y, p.x, p.y, col, w, env * LA);
            X.globalCompositeOperation = 'lighter';
        } else {
            for (let k = 0; k < 7; k++) {
                const q = pathAt(pts, L, d - k * r * 1.6);
                X.fillStyle = rgb(col, env * 0.8 * (1 - k / 7) * LA); dot(q.x, q.y, r * (1 - k * 0.1));
            }
        }
    }
    X.restore();
}
function sagPts(x0, y0, x1, y1, sag, n = 14) {
    const pts = [];
    for (let i = 0; i <= n; i++) { const u = i / n; pts.push([lerp(x0, x1, u), lerp(y0, y1, u) + Math.sin(u * Math.PI) * sag]); }
    return pts;
}
function strokePts(pts, col, w, dash) {
    X.save(); if (dash) X.setLineDash(dash);
    X.beginPath(); pts.forEach((p, i) => (i ? X.lineTo(p[0], p[1]) : X.moveTo(p[0], p[1])));
    X.strokeStyle = col; X.lineWidth = w; X.lineJoin = 'round'; X.lineCap = 'round'; X.stroke(); X.restore();
}
function pylon(x, yb, hgt, s, lt) {
    const top = yb - hgt, bw = hgt * 0.17, tw = hgt * 0.03;
    const arms = [[top + 10, hgt * 0.17], [top + hgt * 0.22, hgt * 0.21], [top + hgt * 0.42, hgt * 0.25]];
    const pass = (dx, col, w) => {
        X.save(); X.translate(dx, dx); X.strokeStyle = col; X.lineWidth = w; X.lineCap = 'round'; X.lineJoin = 'round';
        X.beginPath();
        X.moveTo(x - bw, yb); X.lineTo(x - tw, top); X.moveTo(x + bw, yb); X.lineTo(x + tw, top);
        const N = 9;
        for (let i = 0; i < N; i++) {
            const u0 = i / N, u1 = (i + 1) / N;
            const xl0 = lerp(x - bw, x - tw, u0), xr0 = lerp(x + bw, x + tw, u0), xl1 = lerp(x - bw, x - tw, u1), xr1 = lerp(x + bw, x + tw, u1);
            const y0 = lerp(yb, top, u0), y1 = lerp(yb, top, u1);
            X.moveTo(xl0, y0); X.lineTo(xr1, y1); X.moveTo(xr0, y0); X.lineTo(xl1, y1); X.moveTo(xl1, y1); X.lineTo(xr1, y1);
        }
        arms.forEach(([ay, aw]) => { X.moveTo(x - aw, ay); X.lineTo(x + aw, ay); X.moveTo(x - tw * 2, ay + 24); X.lineTo(x, ay); X.lineTo(x + tw * 2, ay + 24); });
        X.stroke(); X.restore();
    };
    pass(3, '#141B45', 5 * s); pass(0, '#8FA3E0', 4 * s);
    // insulators
    arms.forEach(([ay, aw]) => { [-1, 1].forEach((sg) => { seg(x + sg * aw, ay, x + sg * aw, ay + 14, '#E8F1FF', 5 * s); dot(x + sg * aw, ay + 17, 4 * s); }); });
    star4(x, top - 10, 8 + 3 * Math.sin(lt * 3 + x), '#FF5770', 0.85 * (0.5 + 0.5 * Math.sin(lt * 2.4 + x)), 0);
    return arms.map(([ay, aw]) => ({ y: ay + 17, aw }));
}
function rockBlocks(y0, rows, lt, seed, o = {}) {
    const rh = o.rh || 104;
    const cols = ['#4A1D7A', '#3D1662', '#5B2D91', '#2F1052', '#47207C'];
    for (let r = 0; r < rows; r++) {
        let x = -90 - ((r * 83) % 160);
        let i = 0;
        while (x < W + 40) {
            const w = 150 + hs(seed + r * 31 + i * 7) * 150, y = y0 + r * rh;
            const j = (k) => (hs(seed + r * 101 + i * 13 + k) - 0.5) * 16;
            const col = cols[Math.floor(hs(seed + r * 17 + i * 3) * cols.length)];
            const pts = [[x + 4 + j(1), y + 4 + j(2)], [x + w - 4 + j(3), y + 4 + j(4)], [x + w - 4 + j(5), y + rh - 4 + j(6)], [x + 4 + j(7), y + rh - 4 + j(8)]];
            shp(pol(pts), col);
            i++; x += w;
        }
    }
    // feldspar glints
    for (let k = 0; k < 16; k++) {
        const gx = hs(seed + k * 5.3) * W, gy = y0 + 20 + hs(seed + k * 9.1) * (rows * rh - 40);
        const tw = Math.sin(lt * 2 + k * 1.9);
        if (tw > 0.2) star4(gx, gy, 10 * tw, '#E7C9FF', 0.85, 0.4);
    }
}
function snowSurface(y, x0, x1, lt) {
    const pts = wavyTop(x0, x1, y, 6, 0.012, 1.3, 14);
    const poly = pts.concat([[x1, y + 40], [x0, y + 40]]);
    shp(pol(poly), '#D5E3FF');
    X.save(); X.globalAlpha = LA * 0.5; strokePts(pts.map((p) => [p[0], p[1] - 1]), '#FFFFFF', 3); X.restore();
}
function soilBand(y0, y1) {
    X.save(); X.fillStyle = lgr(0, y0, 0, y1, [[0, '#5B3A4E'], [1, '#34213F']]); X.fillRect(0, y0, W, y1 - y0);
    X.fillStyle = rgb('#2A1830', 0.55);
    for (let k = 0; k < 40; k++) dot(hs(k * 3.3) * W, y0 + 6 + hs(k * 5.1) * (y1 - y0 - 10), 2 + hs(k * 7.7) * 4);
    X.fillStyle = rgb('#B58A9C', 0.25);
    for (let k = 0; k < 24; k++) dot(hs(k * 4.4 + 9) * W, y0 + 6 + hs(k * 6.1) * (y1 - y0 - 10), 1.5 + hs(k * 2.7) * 2.2);
    X.restore();
}
function ripple(x, y, u, col, R = 70) {
    if (u <= 0 || u >= 1) return;
    X.save(); X.globalCompositeOperation = 'lighter'; X.strokeStyle = rgb(col, 0.8 * (1 - u) * LA); X.lineWidth = 5 * (1 - u) + 1;
    X.beginPath(); X.ellipse(x, y, R * u + 6, (R * u + 6) * 0.32, 0, 0, TAU); X.stroke(); X.restore();
}

// =====================================================================
//  S25 — Calendar flips to MARCH 13, 1989
// =====================================================================
function s25(lt) {
    bg(lt, '#070B1C', '#1B2468', '#3B4FA8', { seed: 11, neb: [[420, 260, 520, '#364085', 0.55], [1500, 300, 560, '#3D1662', 0.5], [960, 900, 700, '#38BDF8', 0.18]] });
    X.save(); X.translate(960, 560); X.rotate(lt * 0.02);
    h.drawOrbit(X, 0, 0, 860, 300, P.sky, 0.2 * LA, 2, [12, 18]); h.drawOrbit(X, 0, 0, 640, 220, P.lav, 0.16 * LA, 2, [4, 14]);
    X.restore();
    camBegin(lt, { z0: 1, z1: 1.06, x0: 20, x1: -20, y0: 6, y1: -8 });

    // cold moon
    const mx0 = 300, my0 = 250 + Math.sin(lt * 0.5) * 8;
    glow(mx0, my0, 290, P.sky, 0.38);
    shp(h.ell(mx0, my0, 105, 105), '#DDE8FF');
    [[-30, -25, 22], [35, 10, 30], [-10, 45, 16], [45, -40, 12]].forEach(([dx, dy, r]) => shp(h.ell(mx0 + dx, my0 + dy, r, r * 0.95), '#B3C4EE'));
    // snowflakes (rotating crystals)
    for (let i = 0; i < 9; i++) {
        const fx = fr(hs(i * 3.3) + lt * (0.004 + hs(i) * 0.004)) * 1900 + 10, fy = fr(hs(i * 9.1) + lt * 0.02 * (0.5 + hs(i * 2))) * 900 + 40;
        flake(fx, fy, 18 + hs(i * 5) * 26, lt * (0.4 + hs(i)) + i, 0.22 + 0.3 * hs(i * 7));
    }
    // frozen hills
    const hill = (by, amp, fq, ph, c1, c2, rim) => {
        const pts = wavyTop(-50, W + 50, by, amp, fq, ph, 20);
        X.beginPath(); pts.forEach((p, i) => (i ? X.lineTo(p[0], p[1]) : X.moveTo(p[0], p[1]))); X.lineTo(W + 50, HT + 50); X.lineTo(-50, HT + 50); X.closePath();
        X.fillStyle = lgr(0, by - amp, 0, HT, [[0, c1], [1, c2]]); X.fill();
        X.save(); X.globalAlpha = LA * 0.65; strokePts(pts, rim, 3); X.restore();
    };
    hill(860, 36, 0.004, 0.5, '#6C7FD0', '#1C2466', '#C9D8FF');
    hill(930, 30, 0.006, 2.1, '#A9BBF0', '#2A3279', '#F2FFFA');
    for (let i = 0; i < 6; i++) pine(120 + i * 62 + (i % 2) * 14, 935 + Math.sin(i) * 8, 0.9 + hs(i) * 0.5, lt);
    for (let i = 0; i < 5; i++) pine(1560 + i * 66, 935 + Math.cos(i) * 8, 0.8 + hs(i + 9) * 0.6, lt);

    // calendar card
    const k = ob(pr(lt, 0.15, 1.05), 1.4);
    const offY = (1 - k) * 760, rot0 = (1 - k) * -0.3;
    const sT = lt - 4.36;
    const punch = sT > 0 ? 1 + 0.05 * Math.exp(-sT * 5) * Math.cos(sT * 18) : 1;
    const bm = beat(/march/i, 6);
    X.save(); X.translate(960, 520 + offY); X.rotate(rot0 + Math.sin(lt * 1.1) * 0.012); X.scale(punch + bm * 0.03, punch + bm * 0.03);
    glow(0, 0, 560, P.sky, 0.2 + 0.1 * Math.sin(lt * 2));
    shp(h.rrect(-260, -305, 520, 610, 36), '#F2FFFA');
    X.save(); X.beginPath(); h.rrect(-260, -305, 520, 610, 36)(X); X.clip();
    X.fillStyle = P.coral; X.fillRect(-260, -305, 520, 110);
    X.fillStyle = '#D93D58'; X.fillRect(-260, -219, 520, 24);
    X.fillStyle = rgb('#FFFFFF', 0.25); X.fillRect(-260, -305, 520, 8);
    const FL = [2.6, 2.9, 3.2, 3.5, 3.8, 4.1];
    let n = 0; FL.forEach((f) => { if (lt >= f) n++; });
    const cur = 7 + n, yr = Math.round(lerp(1859, 1989, eo(pr(lt, 0.9, 2.8))));
    const page = (day, face) => {
        if (face) { X.fillStyle = '#F2FFFA'; X.fillRect(-260, -195, 520, 500); }
        txt('MONDAY', 0, -150, { size: 28, font: 'PoppinsM', fill: P.indigo, a: 1 });
        txt(String(day), 0, 10, { size: 270, font: 'PoppinsB', fill: P.slate });
        txt(String(yr), 0, 214, { size: 72, font: 'PoppinsB', fill: P.indigo });
    };
    if (n > 0 && pr(lt, FL[n - 1], FL[n - 1] + 0.26) < 1) {
        const fp = pr(lt, FL[n - 1], FL[n - 1] + 0.26);
        page(cur, false);
        X.save(); X.translate(0, -195); X.scale(1, Math.max(0.01, 1 - eio(fp))); X.translate(0, 195);
        page(cur - 1, true);
        X.fillStyle = rgb('#0B1020', 0.25 * fp); X.fillRect(-260, -195, 520, 500);
        X.restore();
    } else page(cur, false);
    txt('MARCH', 0, -250, { size: 56, font: 'PoppinsB', fill: '#FFFFFF' });
    X.restore();
    [-120, 120].forEach((bx) => { shp(h.rrect(bx - 12, -338, 24, 66, 12), '#C9D6F2'); });
    X.restore();
    // settle burst
    if (sT > 0 && sT < 1.2) {
        X.save(); X.globalCompositeOperation = 'lighter'; X.strokeStyle = rgb(P.sky, 0.7 * (1 - sT / 1.2) * LA); X.lineWidth = 8 * (1 - sT / 1.2) + 1;
        X.beginPath(); X.arc(960, 520, 330 + sT * 520, 0, TAU); X.stroke(); X.restore();
    }
    // FAST FORWARD pill with chevrons
    const pk = ob(pr(lt, 0.3, 0.9));
    popAt(960, 128, pk, () => {
        pill('FAST FORWARD', 0, 0, { size: 30, bg: rgb(P.bg_deep, 0.8), border: P.sky, fill: P.sky });
        [-1, 1].forEach((sg) => { for (let c = 0; c < 3; c++) { const ph = fr(lt * 1.4 - c * 0.18), cx = sg * (190 + c * 20 + ph * 6); X.fillStyle = rgb(P.sky, (0.3 + 0.7 * Math.sin(ph * Math.PI)) * LA); X.beginPath(); X.moveTo(cx - sg * 7, -11); X.lineTo(cx + sg * 8, 0); X.lineTo(cx - sg * 7, 11); X.closePath(); X.fill(); } });
    });
    // sun glimmer building up (what's coming)
    const sg = sm(pr(lt, 4.5, 6.6));
    if (sg > 0) {
        glow(1650, 170, 300 + 40 * Math.sin(lt * 3), '#FF8A3C', 0.6 * sg);
        X.save(); X.globalAlpha = LA * sg; X.fillStyle = rgr(1650, 170, 2, 52, [[0, '#FFF6BF'], [0.6, '#FFC93C'], [1, '#FF8A2B']]); dot(1650, 170, 52 * (0.9 + 0.1 * Math.sin(lt * 4))); X.restore();
        for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + lt * 0.3; seg(1650 + Math.cos(a) * 66, 170 + Math.sin(a) * 66, 1650 + Math.cos(a) * (84 + 14 * Math.sin(lt * 5 + i)), 170 + Math.sin(a) * (84 + 14 * Math.sin(lt * 5 + i)), rgb('#FFD349', 0.7 * sg * LA), 5); }
    }
    // cold wind streaks + snow
    X.save();
    for (let i = 0; i < 7; i++) {
        const u = fr(lt * (0.18 + hs(i) * 0.1) + hs(i * 4.4)), y = 120 + hs(i * 7.7) * 760, x = -300 + u * 2500, L = 240 + hs(i * 3) * 260;
        X.globalAlpha = LA * 0.22 * Math.sin(u * Math.PI); seg(x, y, x - L, y + 12, '#DDF4FF', 3);
    }
    X.restore();
    snow(lt, 90, 100, 0.8, 1);
    X.restore();
    X.fillStyle = rgr(960, 540, 500, 1100, [[0, 'rgba(120,235,249,0)'], [1, rgb('#78EBF9', 0.14 * LA)]]); X.fillRect(0, 0, W, HT);
    caption(lt, 'MARCH 13, 1989', '130 years after Carrington', P.sky, 0.9);
    vig(0.5 * LA);
}

// =====================================================================
//  S26 — Sunspot cluster NOAA 5395 boils, ejecting a teal-coral wave
// =====================================================================
function s26(lt) {
    bg(lt, '#12061F', '#3D1662', '#0B1020', { seed: 21, neb: [[1500, 250, 600, '#ED278F', 0.28], [300, 900, 600, '#364085', 0.4]] });
    h.drawOrbit(X, 960, 540, 1100, 420, P.lav, 0.12 * LA, 2, [8, 18]);
    camBegin(lt, { z0: 1, z1: 1.08, x0: 0, x1: -30, y0: 0, y1: 8 });
    const sx = 700, sy = 560, R = 340;
    const ox = sx + 95 + lt * 1.2, oy = sy - 70;
    h.drawSun(X, sx, sy, R, lt, 1.1);
    X.save(); X.beginPath(); X.arc(sx, sy, R, 0, TAU); X.clip();
    X.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 90; i++) {
        const a = hs(i * 1.7) * TAU + lt * 0.03, d = Math.sqrt(hs(i * 2.9)) * R * 0.95, r = 18 + hs(i * 5.3) * 34;
        const pu = 0.5 + 0.5 * Math.sin(lt * 1.6 + i * 1.3);
        X.fillStyle = rgb(i % 3 ? '#FFE08A' : '#FF9A3C', (0.07 + 0.1 * pu) * LA);
        dot(sx + Math.cos(a) * d, sy + Math.sin(a) * d, r * (0.85 + 0.2 * pu));
    }
    X.globalCompositeOperation = 'source-over';
    X.fillStyle = rgr(sx, sy, R * 0.55, R, [[0, 'rgba(120,30,0,0)'], [1, rgb('#7A1E00', 0.6 * LA)]]); X.fillRect(sx - R, sy - R, 2 * R, 2 * R);
    [[0, 0, 58, 42], [-70, 26, 36, 28], [64, 38, 40, 30], [26, -52, 30, 24], [-34, -40, 22, 18], [110, -8, 22, 18]].forEach(([dx, dy, rx, ry], i) => {
        const b = 1 + 0.07 * Math.sin(lt * 2.2 + i * 1.9), x = ox + dx, y = oy + dy;
        shp(h.ell(x, y, rx * 1.65 * b, ry * 1.65 * b, 0.3), '#A24214');
        shp(h.ell(x, y, rx * b, ry * b, 0.3), '#2A0F1C');
    });
    // boiling flecks
    X.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 22; i++) {
        const u = fr(lt * 0.45 + hs(i * 1.3)), a = hs(i * 7.1) * TAU, d = 40 + hs(i * 3.1) * 130;
        X.fillStyle = rgb('#FFE08A', 0.7 * Math.sin(u * Math.PI) * LA); dot(ox + Math.cos(a) * d * (0.6 + u * 0.5), oy + Math.sin(a) * d * (0.6 + u * 0.5) - u * 40, 3 + 4 * (1 - u));
    }
    X.restore();
    // flares
    let fl = 0;[1.6, 3.5, 5.3].forEach((k) => { if (lt > k) fl = Math.max(fl, Math.exp(-(lt - k) * 2.6)); });
    glow(ox, oy, 230 + fl * 140, '#FFF3B0', 0.25 + 0.7 * fl);
    // coronal loops
    const la = sm(pr(lt, 1.0, 2.0));
    if (la > 0) {
        X.save(); X.globalAlpha = LA * la;
        h.drawBezierFlow(X, ox - 20, oy, ox + 30, oy - 300, ox + 240, oy - 330, ox + 340, oy - 60, lt, P.water, 14, 5, 0.26);
        h.drawBezierFlow(X, ox + 10, oy + 10, ox + 170, oy - 390, ox + 430, oy - 310, ox + 480, oy + 50, lt, P.coral, 14, 5, 0.21);
        h.drawBezierFlow(X, ox - 60, oy + 20, ox - 70, oy - 230, ox + 90, oy - 250, ox + 170, oy - 10, lt, P.peach, 10, 4, 0.33);
        X.restore();
    }
    // CME shells traveling to Earth
    const ex = 1655, ey = 560;
    [1.9, 4.3].forEach((t0, si) => {
        const u = pr(lt, t0, t0 + 3.9); if (u <= 0 || u >= 1) return;
        const rr = 40 + 340 * u, lead = ox + 30 + (ex - ox - 80) * u, cx = lead - rr, al = Math.pow(Math.sin(u * Math.PI), 0.7);
        const span = lerp(0.35, 1.05, u);
        X.save(); X.globalCompositeOperation = 'lighter'; X.lineCap = 'round';
        [[P.coral, 46, 0.22, 0], [P.peach, 24, 0.35, -10], [P.water, 12, 0.7, -22], [P.foam, 3, 0.9, -26]].forEach(([c, w, a, off]) => {
            X.strokeStyle = rgb(c, a * al * LA); X.lineWidth = w * (0.6 + 0.6 * u);
            X.beginPath(); X.arc(cx + off * (1 - u * 0.3), oy + (ey - oy) * u * 0.5, rr, -span, span); X.stroke();
        });
        X.restore();
        for (let i = 0; i < 16; i++) {
            const a = lerp(-span, span, hs(i * 3.7 + si)), rd = rr + (hs(i * 5.1) - 0.5) * 60;
            X.save(); X.globalCompositeOperation = 'lighter'; X.fillStyle = rgb(i % 2 ? P.water : P.coral, 0.8 * al * LA);
            dot(cx + Math.cos(a) * rd, oy + (ey - oy) * u * 0.5 + Math.sin(a) * rd, 3 + hs(i) * 4); X.restore();
        }
    });
    // Earth
    const hit = lt - 5.8, ea = sm(pr(lt, 5.8, 6.5));
    h.drawEarth(X, ex, ey, 58 * (1 + 0.04 * Math.sin(lt * 2)), lt, { darkRatio: 0.35, aurora: ea });
    txt('EARTH', ex, ey + 100, { size: 24, font: 'PoppinsM', fill: P.sky });
    if (hit > 0) {
        for (let k = 0; k < 3; k++) {
            const u = fr(hit * 0.7 + k / 3);
            X.save(); X.globalCompositeOperation = 'lighter'; X.strokeStyle = rgb(P.water, 0.7 * (1 - u) * LA); X.lineWidth = 6 * (1 - u) + 1;
            X.beginPath(); X.arc(ex, ey, 90 + u * 90, Math.PI * 0.62, Math.PI * 1.38); X.stroke(); X.restore();
        }
        glow(ex - 70, ey, 160, P.water, 0.5 * Math.exp(-hit * 1.2));
    }
    // callout
    const ck = ob(pr(lt, 0.6, 1.3)), np = beat(/noaa|5395/i, 5);
    const ring = fr(lt * 0.7);
    X.save(); X.strokeStyle = rgb(P.gold, 0.8 * (1 - ring) * LA); X.lineWidth = 4; X.beginPath(); X.arc(ox + 10, oy, 110 + ring * 60, 0, TAU); X.stroke(); X.restore();
    X.save(); X.globalAlpha = LA * cl(ck); X.setLineDash([10, 8]); strokePts([[ox + 80, oy - 70], [ox + 230, oy - 215], [1160, 250]], rgb(P.gold, 0.9), 3); X.restore();
    popAt(1360, 250, ck + np * 0.08, () => {
        pill('NOAA 5395', 0, 0, { size: 42, padX: 34, bg: rgb(P.bg_deep, 0.88), border: P.gold, fill: P.gold });
        txt('ACTIVE REGION', 0, 58, { size: 22, font: 'PoppinsM', fill: P.sky });
    });
    // flux gauge
    const fluxV = 0.45 + 0.5 * Math.max(fl, 0.2 * (0.5 + 0.5 * Math.sin(lt * 3)));
    h.ringGauge(X, 1700, 200, 62, fluxV, { max: 1, col: P.coral, bg: rgb('#FFFFFF', 0.14), lw: 14 });
    txt('X-RAY', 1700, 200, { size: 20, font: 'PoppinsB', fill: P.light });
    txt('EXPLOSIONS FOR DAYS', 1700, 290, { size: 19, font: 'PoppinsM', fill: P.peach });
    motes(lt, 40, 77, '#FFD349', { vx: 60, vy: -10, size: 2.6, a: 0.7, y0: 150, y1: 950 });
    X.restore();
    caption(lt, 'NOAA 5395', 'A huge active region, firing for days', P.gold, 0.6);
    vig(0.5 * LA);
}

// =====================================================================
//  S27 — Auroras spill south over North America (Texas, Florida)
// =====================================================================
const NA = [[3, 14], [8, 8], [16, 6], [24, 9], [30, 5], [38, 8], [46, 5], [54, 9], [60, 6], [68, 12], [66, 18], [60, 22], [64, 28], [72, 26], [76, 32], [74, 38], [80, 40], [84, 38], [82, 44], [76, 46], [72, 50], [70, 56], [68, 62], [66, 68], [67, 74], [69, 80], [70, 86], [66, 88], [63, 82], [60, 76], [55, 73], [49, 74], [43, 75], [38, 79], [35, 85], [32, 90], [29, 88], [26, 82], [22, 76], [19, 72], [17, 66], [16, 58], [13, 52], [11, 46], [9, 40], [9, 32], [6, 26], [3, 20]];
function s27(lt) {
    bg(lt, '#040818', '#0C1A48', '#16346F', { seed: 31, neb: [[1300, 500, 700, '#364085', 0.5], [300, 800, 500, '#10B981', 0.14]] });
    camBegin(lt, { z0: 1.0, z1: 1.06, x0: 14, x1: -16, y0: 0, y1: 0 });
    const S = 8, mox = 830, moy = 150;
    const M = (u, v) => [mox + u * S, moy + v * S];
    const mp = NA.map(([u, v]) => M(u, v));
    const front = moy + lerp(10, 640, eo(pr(lt, 0.9, 4.8)));
    // orbit rings
    h.drawOrbit(X, mox + 400, moy + 400, 640, 520, P.sky, 0.13 * LA, 2, [10, 16]);
    // latitude lines
    X.save(); X.strokeStyle = rgb(P.sky, 0.14 * LA); X.lineWidth = 2; X.setLineDash([6, 12]);
    for (let v = 20; v <= 90; v += 17) { X.beginPath(); X.moveTo(mox - 40, moy + v * S); X.quadraticCurveTo(mox + 400, moy + v * S - 40, mox + 840, moy + v * S); X.stroke(); }
    X.restore();
    // landmass + shadow
    X.save(); X.translate(12, 18); fillP(pol(mp), rgb('#02050F', 0.55 * LA)); X.restore();
    shp(pol(mp), '#1F4466');
    X.save(); X.beginPath(); pol(mp)(X); X.clip();
    fillP(h.ell(...M(55, 22), 9 * S, 8 * S), '#0E2C52');
    fillP(h.ell(...M(60, 45), 5 * S, 2.6 * S, 0.2), '#0E2C52');
    X.fillStyle = lgr(0, moy, 0, front, [[0, rgb(P.emerald, 0.0)], [0.7, rgb(P.emerald, 0.2)], [1, rgb(P.water, 0.5)]]);
    X.fillRect(mox - 20, moy, 880, front - moy);
    X.restore();
    // aurora curtains (green + red sky)
    aurora(lt, { y: front, amp: 34, hgt: 360, x0: mox - 120, x1: mox + 960, cols: [P.emerald, P.water], a: 0.7, seed: 1, speed: 0.9, step: 6, fw: 220 });
    aurora(lt, { y: front + 26, amp: 28, hgt: 220, x0: mox - 120, x1: mox + 960, cols: [P.magenta, P.coral], a: 0.45 * sm(pr(lt, 3.8, 5.2)), seed: 4, speed: 0.7, step: 6, fw: 220 });
    // front line glow
    X.save(); X.globalCompositeOperation = 'lighter'; X.strokeStyle = rgb(P.water, 0.55 * LA); X.lineWidth = 3;
    X.beginPath(); for (let x = mox - 40; x <= mox + 840; x += 12) { const y = front + Math.sin(x * 0.01 + lt * 2) * 8; if (x === mox - 40) X.moveTo(x, y); else X.lineTo(x, y); } X.stroke(); X.restore();
    // pins
    const pins = [['TEXAS', 40, 79], ['FLORIDA', 68, 77]];
    pins.forEach(([nm, u, v], i) => {
        const [px, py] = M(u, v), k = ob(pr(front, py - 10, py + 50)); if (k <= 0) return;
        const pb = i === 0 ? beat(/texas/i, 5) : beat(/florida/i, 5);
        for (let r = 0; r < 2; r++) { const q = fr(lt * 0.8 + r * 0.5 + i * 0.3); X.save(); X.strokeStyle = rgb(P.water, 0.8 * (1 - q) * LA); X.lineWidth = 3; X.beginPath(); X.ellipse(px, py, 14 + q * 50, (14 + q * 50) * 0.5, 0, 0, TAU); X.stroke(); X.restore(); }
        popAt(px, py, k, () => {
            glow(0, 0, 70, P.water, 0.6);
            X.fillStyle = P.coral; X.beginPath(); X.moveTo(0, 0); X.bezierCurveTo(-24, -28, -20, -58, 0, -58); X.bezierCurveTo(20, -58, 24, -28, 0, 0); X.fill();
            X.fillStyle = '#fff'; dot(0, -38, 7);
        });
        popAt(px, py - 108, k + pb * 0.1, () => pill(nm, 0, 0, { size: 28, bg: rgb(P.bg_deep, 0.88), border: P.water, fill: P.water }));
    });
    // left stat column
    const lat = lerp(64, 26, eo(pr(lt, 0.9, 4.8)));
    txt('AURORA REACHES', 120, 190, { size: 24, font: 'PoppinsM', align: 'left', fill: P.sky });
    txt(Math.round(lat) + '\u00B0N', 120, 270, { size: 112, font: 'PoppinsB', align: 'left', fill: mx(P.water, P.light, 0.2) });
    h.ringGauge(X, 250, 520, 90, 9 * eo(pr(lt, 0.9, 3.6)), { max: 9, col: P.magenta, bg: rgb('#FFFFFF', 0.12), lw: 16, label: 'Kp 9' });
    txt('GEOMAGNETIC STORM', 120, 650, { size: 20, font: 'PoppinsM', align: 'left', fill: P.lav });
    // nuclear bubble
    const nb = ob(pr(lt, 4.9, 5.6));
    popAt(380, 770, nb, () => {
        shp(h.rrect(-190, -64, 380, 128, 36), '#F8FAFC');
        fillP(pol([[-90, 60], [-130, 100], [-50, 64]]), '#F8FAFC');
        X.save(); X.translate(-110, 0); X.fillStyle = P.gold; dot(0, 0, 38);
        X.fillStyle = '#0B1020'; for (let k = 0; k < 3; k++) { X.beginPath(); X.moveTo(0, 0); X.arc(0, 0, 32, k * TAU / 3 - 0.2 + lt * 0.8 - Math.PI / 2 - 0.5, k * TAU / 3 + 0.5 + lt * 0.8 - Math.PI / 2 - 0.5 - 0.5); X.closePath(); X.fill(); }
        dot(0, 0, 7); X.fillStyle = P.gold; dot(0, 0, 4); X.restore();
        txt('A nuclear strike?', 40, -2, { size: 28, font: 'PoppinsB', fill: P.bg_deep, align: 'center', a: 1 });
        txt('COLD WAR · RED SKY', 40, 30, { size: 16, font: 'PoppinsM', fill: P.coral, align: 'center' });
    });
    glow(mox + 400, moy + 640, 380 + 40 * Math.sin(lt * 2), P.coral, 0.2 * sm(pr(lt, 4.5, 6)));
    motes(lt, 40, 5, '#56FFE8', { vx: 14, vy: 24, size: 2.4, a: 0.6, x0: 700, x1: 1700, y0: 100, y1: 900 });
    X.restore();
    caption(lt, 'AURORAS SPILL SOUTH', 'Texas and Florida see the sky glow', P.water, 0.6);
    vig(0.5 * LA);
}

// =====================================================================
//  S28 — Camera descends over dark, snowy Québec; windows sparkle
// =====================================================================
function s28(lt) {
    const d = eio(pr(lt, 0, 6.6));
    const oS = (1 - d) * 90, oM = (1 - d) * 280, oH = (1 - d) * 470, oF = (1 - d) * 820;
    bg(lt, '#050918', '#111C55', '#26397F', { seed: 41, neb: [[960, 300 + oS, 700, '#10B981', 0.14]], stars: 300, dy: 0 });
    aurora(lt, { y: 330 + oS, amp: 40, hgt: 260, cols: [P.emerald, P.water], a: 0.32, seed: 3, speed: 0.4 });
    const moonY = 190 + oS;
    glow(1500, moonY, 220, P.sky, 0.28); X.save(); X.globalAlpha = LA; shp(h.ell(1500, moonY, 54, 54), '#E4EEFF'); X.restore();
    // far mountains
    const far = wavyTop(-60, W + 60, 600 + oM, 70, 0.0045, 0.8, 20);
    X.beginPath(); far.forEach((p, i) => (i ? X.lineTo(p[0], p[1]) : X.moveTo(p[0], p[1]))); X.lineTo(W + 60, HT + 400); X.lineTo(-60, HT + 400); X.closePath();
    X.fillStyle = lgr(0, 520 + oM, 0, 900 + oM, [[0, '#5A74C8'], [1, '#1A2160']]); X.fill();
    X.save(); X.globalAlpha = LA * 0.6; strokePts(far, '#D6E3FF', 3); X.restore();
    const mid = wavyTop(-60, W + 60, 700 + oM * 0.9, 46, 0.006, 3.1, 20);
    X.beginPath(); mid.forEach((p, i) => (i ? X.lineTo(p[0], p[1]) : X.moveTo(p[0], p[1]))); X.lineTo(W + 60, HT + 400); X.lineTo(-60, HT + 400); X.closePath();
    X.fillStyle = lgr(0, 650 + oM, 0, 950 + oM, [[0, '#3D4F9C'], [1, '#161C52']]); X.fill();
    // snowy hills with houses
    const hillY = (x) => 790 + oH + Math.sin(x * 0.0045 + 1) * 26 + Math.sin(x * 0.011) * 10;
    const hp = []; for (let x = -60; x <= W + 60; x += 20) hp.push([x, hillY(x)]);
    X.beginPath(); hp.forEach((p, i) => (i ? X.lineTo(p[0], p[1]) : X.moveTo(p[0], p[1]))); X.lineTo(W + 60, HT + 900); X.lineTo(-60, HT + 900); X.closePath();
    X.fillStyle = lgr(0, 740 + oH, 0, 1100 + oH, [[0, '#B7C9F5'], [1, '#3E4C93']]); X.fill();
    X.save(); X.globalAlpha = LA * 0.8; strokePts(hp, '#F2FFFA', 4); X.restore();
    const hx = [210, 430, 640, 830, 1010, 1200, 1400, 1590, 1770];
    hx.forEach((x, i) => {
        const w = 64 + hs(i * 3.1) * 40, hh = 46 + hs(i * 5.7) * 22, yb = hillY(x) + 14;
        X.save(); X.globalCompositeOperation = 'lighter'; X.fillStyle = rgr(x, yb, 4, w * 1.3, [[0, rgb('#FFBC84', 0.28 * LA)], [1, rgb('#FFBC84', 0)]]); X.beginPath(); X.ellipse(x, yb + 6, w * 1.3, w * 0.34, 0, 0, TAU); X.fill(); X.restore();
        house(x, yb, w, hh, lt, hs(i * 9.9));
    });
    pine(70, 950 + oH * 0.8, 2.3, lt, '#10204A'); pine(250, 1000 + oF * 0.8, 3, lt, '#0C1740'); pine(1730, 960 + oH * 0.8, 2.6, lt, '#10204A'); pine(1870, 1010 + oF * 0.8, 3.2, lt, '#0C1740');
    // foreground drift
    const fg = wavyTop(-60, W + 60, 1030 + oF, 26, 0.004, 0.2, 20);
    X.beginPath(); fg.forEach((p, i) => (i ? X.lineTo(p[0], p[1]) : X.moveTo(p[0], p[1]))); X.lineTo(W + 60, HT + 900); X.lineTo(-60, HT + 900); X.closePath();
    X.fillStyle = '#E7F0FF'; X.fill();
    snow(lt, 70, 200, 0.85, 1.2, 1.1); snow(lt, 24, 300, 0.5, 2.3, 2.6);
    // pin + location
    const pk = ob(pr(lt, 1.8, 2.5)), qb = beat(/qu[e\u00E9]bec/i, 5);
    popAt(960, 170, pk + qb * 0.08, () => {
        pill('QU\u00C9BEC', 40, 0, { size: 52, padX: 40, bg: rgb(P.bg_deep, 0.85), border: P.peach, fill: P.light });
        X.fillStyle = P.coral; X.beginPath(); X.moveTo(-150, 14); X.bezierCurveTo(-176, -14, -170, -44, -150, -44); X.bezierCurveTo(-130, -44, -124, -14, -150, 14); X.fill(); X.fillStyle = '#fff'; dot(-150, -26, 7);
    });
    popAt(960, 252, ob(pr(lt, 2.4, 3.0)), () => txt('MARCH 13  \u00B7  -18 \u00B0C  \u00B7  EVERYONE ASLEEP', 0, 0, { size: 22, font: 'PoppinsM', fill: P.sky }));
    caption(lt, 'QU\u00C9BEC', "The problem wasn't the view", P.peach, 0.8);
    vig(0.55 * LA);
}

// =====================================================================
//  S29 — Cross-section: violet Canadian Shield blocks the current
// =====================================================================
function s29(lt) {
    bg(lt, '#050918', '#111C55', '#1E2D78', { seed: 51, stars: 160 });
    camBegin(lt, { z0: 1, z1: 1.04, x0: 0, x1: 0, y0: 0, y1: -10 });
    aurora(lt, { y: 250, amp: 24, hgt: 190, cols: [P.emerald, P.water], a: 0.3, seed: 6, speed: 0.5 });
    // changing magnetic field lines
    for (let k = 0; k < 7; k++) {
        const x0 = 180 + k * 255, pts = [];
        for (let y = 80; y <= 372; y += 16) pts.push([x0 + Math.sin(y * 0.022 + lt * 2.1 + k) * 34 * (1 + Math.sin(lt * 0.9 + k)), y]);
        strokePts(pts, rgb(P.cyan, 0.5 * LA), 3, [12, 8]);
        flowAlong(pts, lt, { n: 3, speed: 110, col: P.sky, r: 5, ph: k * 0.13 });
    }
    const pk = ob(pr(lt, 0.4, 1.0));
    popAt(960, 150, pk, () => pill('CHANGING MAGNETIC FIELD', 0, 0, { size: 28, bg: rgb(P.bg_deep, 0.85), border: P.cyan, fill: P.sky }));
    // surface + life
    snowSurface(376, -20, W + 20, lt);
    [260, 560, 1330, 1620].forEach((x, i) => house(x, 382, 54 + (i % 2) * 14, 36, lt, hs(i * 3.3)));
    pine(120, 384, 0.8, lt); pine(900, 384, 0.7, lt); pine(1790, 384, 0.8, lt);
    soilBand(400, 498);
    rockBlocks(498, 6, lt, 91);
    // top-of-rock force-field sweep
    X.save(); X.globalCompositeOperation = 'lighter';
    const sw = fr(lt * 0.25) * (W + 600) - 300;
    X.fillStyle = lgr(sw - 300, 0, sw + 300, 0, [[0, 'rgba(231,201,255,0)'], [0.5, rgb('#E7C9FF', 0.8 * LA)], [1, 'rgba(231,201,255,0)']]);
    X.fillRect(0, 494, W, 8); X.restore();
    // induced currents try to dive into rock, and are blocked
    const xs = [330, 720, 1110, 1500];
    xs.forEach((xk, k) => {
        const per = 1.7, u = fr(lt / per + k * 0.23);
        const a0 = [xk - 230, 420], a1 = [xk, 494];
        const dd = pr(u, 0, 0.62);
        strokePts([a0, a1], rgb(P.amber, 0.28 * LA), 3, [8, 10]);
        if (u < 0.62) {
            const x = lerp(a0[0], a1[0], dd), y = lerp(a0[1], a1[1], dd);
            X.save(); X.globalCompositeOperation = 'lighter';
            for (let j = 0; j < 8; j++) { const q = Math.max(0, dd - j * 0.025); X.fillStyle = rgb(P.amber, 0.9 * (1 - j / 8) * LA); dot(lerp(a0[0], a1[0], q), lerp(a0[1], a1[1], q), 8 * (1 - j * 0.08)); }
            X.restore();
        } else {
            const v = pr(u, 0.62, 1);
            ripple(xk, 498, v, P.amber, 110);
            for (let s2 = 0; s2 < 5; s2++) { const an = -Math.PI * (0.15 + 0.7 * (s2 / 4)), sp = 70 + hs(s2 + k) * 60; X.save(); X.globalCompositeOperation = 'lighter'; X.fillStyle = rgb('#FFD349', (1 - v) * LA); dot(xk + Math.cos(an) * sp * v, 496 + Math.sin(an) * sp * v + 120 * v * v * 0.5, 4 * (1 - v)); X.restore(); }
            const xr = 1 - v; X.save(); X.globalAlpha = LA * xr; seg(xk - 13, 536 - 13, xk + 13, 536 + 13, P.coral, 7); seg(xk + 13, 536 - 13, xk - 13, 536 + 13, P.coral, 7); X.restore();
        }
    });
    flowAlong(wavyTop(60, 1860, 448, 6, 0.02, lt, 18), lt, { n: 14, speed: 160, col: P.amber, r: 5, a: 0.75 });
    // labels
    const rk = ob(pr(lt, 1.2, 1.9)), sb = beat(/shield/i, 5);
    popAt(960, 735, rk + sb * 0.07, () => {
        pill('CANADIAN SHIELD', 0, 0, { size: 62, padX: 52, padY: 20, bg: rgb(P.bg_deep, 0.84), border: P.lav, fill: P.light });
        txt('ancient igneous rock \u00B7 resists electricity', 0, 84, { size: 30, font: 'PoppinsM', fill: '#E7C9FF', stroke: rgb('#1A0833', 0.9), sw: 7 });
    });
    const gk = ob(pr(lt, 2.4, 3.1));
    popAt(1660, 600, gk, () => {
        h.ringGauge(X, 0, 0, 62, 1 * eo(pr(lt, 2.6, 5.2)), { max: 1, col: P.lav, bg: rgb('#FFFFFF', 0.15), lw: 13 });
        txt('\u03A9', 0, 0, { size: 44, font: 'PoppinsB', fill: P.light });
        txt('RESISTANCE', 0, 92, { size: 19, font: 'PoppinsM', fill: P.lav });
    });
    pill('CURRENT CAN\'T GO DEEPER', 600, 560, { size: 22, padX: 20, padY: 8, a: ob(pr(lt, 3.0, 3.6)), bg: rgb(P.coral, 0.9), fill: '#fff' });
    motes(lt, 30, 12, '#E7C9FF', { vx: 5, vy: -8, size: 2, a: 0.5, y0: 520, y1: 1060 });
    snow(lt, 40, 400, 0.7, 1);
    X.restore();
    caption(lt, 'THE CANADIAN SHIELD', 'A vast slab of ancient igneous rock', P.lav, 0.7);
    vig(0.5 * LA);
}

// =====================================================================
//  S30 — Orange DC bounces off the rock and shoots up into the pylons
// =====================================================================
function s30(lt) {
    bg(lt, '#050918', '#111C55', '#1E2D78', { seed: 61, stars: 200 });
    camBegin(lt, { z0: 1.02, z1: 1.07, x0: -30, x1: 30, y0: 6, y1: 0 });
    aurora(lt, { y: 150, amp: 24, hgt: 150, cols: [P.emerald, P.water], a: 0.24, seed: 8, speed: 0.4 });
    const SY = 700, RY = 790, top = 220, xsP = [470, 1010, 1550];
    snowSurface(SY - 4, -20, W + 20, lt);
    soilBand(SY + 12, RY);
    rockBlocks(RY, 3, lt, 77, { rh: 100 });
    // glowing orange lights on rock top
    const arms = [];
    xsP.forEach((x) => arms.push(pylon(x, SY, 480, 1, lt)));
    // wires
    const lv = arms[0];
    const wires = [];
    for (let L = 0; L < 3; L++) {
        const yy = lv[L].y, aw = lv[L].aw;
        const spans = [[-60, xsP[0] - aw]]; for (let i = 0; i < 2; i++) spans.push([xsP[i] + aw, xsP[i + 1] - aw]); spans.push([xsP[2] + aw, W + 60]);
        spans.forEach(([a, b]) => wires.push([a, b, yy, L]));
        // left-side arm wires (mirror)
    }
    wires.forEach(([a, b, yy, L]) => {
        const pts = sagPts(a, yy, b, yy, 34 - L * 4);
        strokePts(pts, '#1B2250', 5); strokePts(pts, '#7F93D6', 3);
        X.save(); X.globalCompositeOperation = 'lighter'; X.globalAlpha = LA * 0.35 * sm(pr(lt, 2.2, 3.6)) * (0.7 + 0.3 * Math.sin(lt * 4 + a)); strokePts(pts, P.amber, 8); X.restore();
    });
    // bounce routes (ground -> contact -> pylon foot -> up -> along wires)
    const topY = arms[0][0].y;
    const route = (k) => {
        const cx = xsP[k] - 140, px = xsP[k];
        const pts = [[cx - 210, 744], [cx, RY], [px, SY + 4], [px, topY]];
        for (let i = k; i < 2; i++) {
            pts.push([xsP[i] + arms[0][0].aw, topY]);
            sagPts(xsP[i] + arms[0][0].aw, topY, xsP[i + 1] - arms[0][0].aw, topY, 34, 12).forEach((p) => pts.push(p));
            pts.push([xsP[i + 1], topY]);
        }
        pts.push([xsP[2] + arms[0][0].aw, topY]); sagPts(xsP[2] + arms[0][0].aw, topY, W + 60, topY, 34, 10).forEach((p) => pts.push(p));
        return pts;
    };
    for (let k = 0; k < 3; k++) {
        const r = route(k);
        strokePts(r.slice(0, 4), rgb(P.amber, 0.3 * LA), 3, [8, 10]);
        flowAlong(r, lt, { n: 7, speed: 230, col: P.amber, arrow: true, len: 46, w: 7, ph: k * 0.11 });
        const cx = xsP[k] - 140, bu = fr(lt * 0.55 + k * 0.3);
        ripple(cx, RY + 2, bu, P.gold, 100);
        glow(cx, RY, 80 + 30 * Math.sin(lt * 5 + k), P.amber, 0.55 * (0.6 + 0.4 * Math.sin(lt * 4 + k * 2)));
        const pk = beat(/currents|highway/i, 3);
        void pk;
    }
    // labels
    popAt(960, 140, ob(pr(lt, 0.4, 1.0)), () => pill('DIRECT CURRENT  (DC)', 0, 0, { size: 34, padX: 34, bg: rgb(P.bg_deep, 0.86), border: P.amber, fill: P.amber }));
    popAt(1000, 885, ob(pr(lt, 1.0, 1.6)), () => pill('BOUNCES OFF THE ROCK', 0, 0, { size: 24, padX: 22, padY: 9, bg: rgb(P.coral, 0.92), fill: '#fff' }));
    popAt(1360, 420, ob(pr(lt, 2.2, 2.9)) + beat(/highway|better/i, 4) * 0.06, () => pill('A BETTER HIGHWAY', 0, 0, { size: 24, padX: 22, padY: 9, bg: rgb(P.bg_deep, 0.88), border: P.gold, fill: P.gold }));
    popAt(1650, 880, ob(pr(lt, 3.6, 4.2)), () => pill('\u2192 HYDRO-QU\u00C9BEC LINES', 0, 0, { size: 22, padX: 20, padY: 9, bg: rgb(P.bg_deep, 0.88), border: P.amber, fill: P.peach }));
    motes(lt, 50, 31, '#FFD349', { vx: 60, vy: -40, size: 2.6, a: 0.7, y0: 150, y1: 760 });
    snow(lt, 50, 500, 0.7, 1);
    X.restore();
    caption(lt, 'LOOKING FOR A HIGHWAY', 'Currents leap into the power lines', P.amber, 0.6);
    vig(0.5 * LA);
}

// ---------- skyline helper (S31 + S36) ----------
function skyline(yb, seed, col, hmin, hmax, wmin, wmax, lt, o = {}) {
    let x = -20, i = 0;
    const { lit = 0, candles = 0, win = '#6C7FD0', wa = 0.1 } = o;
    while (x < W + 40) {
        const w = wmin + hs(seed + i * 3.1) * (wmax - wmin), hh = hmin + hs(seed + i * 7.3) * (hmax - hmin);
        shp(h.rrect(x, yb - hh, w, hh + 6, 3), col);
        const cw = 16, ch = 22;
        for (let r = 0; r < Math.floor((hh - 18) / ch); r++) {
            for (let c = 0; c < Math.floor((w - 12) / cw); c++) {
                const k = seed * 100 + i * 57 + r * 11 + c * 3, wx = x + 8 + c * cw, wy = yb - hh + 14 + r * ch;
                const hv = hs(k);
                if (hv < lit) { const fl = 0.8 + 0.2 * Math.sin(lt * 2.5 + k); X.fillStyle = rgb('#FFD349', fl * 0.9); X.fillRect(wx, wy, 8, 11); }
                else if (hv > 1 - candles) { const fl = 0.55 + 0.45 * Math.sin(lt * 7 + k * 3) * Math.sin(lt * 3.3 + k); glow(wx + 4, wy + 5, 30, '#FFBC84', 0.4 * fl); X.fillStyle = rgb('#FFBC84', 0.85 * fl); X.fillRect(wx, wy, 8, 11); }
                else { X.fillStyle = rgb(win, wa * (0.6 + 0.8 * hs(k + 5))); X.fillRect(wx, wy, 8, 11); }
            }
        }
        x += w + hs(seed + i * 9.1) * 8; i++;
    }
}
function rollDigit(ch, x, y, lockT, lt, size, col) {
    if (lt >= lockT) { txt(ch, x, y, { size, font: 'PoppinsB', fill: col }); return; }
    const sp = lt * 26, idx = Math.floor(sp), f = sp - idx, step = size * 1.0;
    X.save(); X.beginPath(); X.rect(x - size * 0.45, y - size * 0.55, size * 0.9, size * 1.1); X.clip();
    txt(String(idx % 10), x, y - f * step, { size, font: 'PoppinsB', fill: col, a: 0.75 });
    txt(String((idx + 1) % 10), x, y + step - f * step, { size, font: 'PoppinsB', fill: col, a: 0.75 });
    X.restore();
}

// =====================================================================
//  S31 — Digital clock snaps to 2:45 AM, crimson timer ring 00:00
// =====================================================================
function s31(lt) {
    bg(lt, '#0A0818', '#2A0F3E', '#4A1230', { seed: 71, neb: [[600, 500, 700, '#FF5770', 0.22], [1400, 500, 600, '#ED278F', 0.2]], stars: 140 });
    const lockT = 1.7, st = lt - lockT;
    const shake = st > 0 && st < 0.6 ? Math.sin(st * 90) * 7 * (1 - st / 0.6) : 0;
    camBegin(lt, { z0: 1.0, z1: 1.05, x0: shake, x1: shake, y0: shake * 0.5, y1: 0 });
    skyline(1000, 5, '#0C0F2B', 90, 260, 54, 120, lt, { lit: 0.1, win: '#6C7FD0', wa: 0.1 });
    // power pylons silhouettes
    [330, 960, 1590].forEach((x, i) => { X.save(); X.globalAlpha = LA * 0.55; pylon(x, 1000, 300, 0.7, lt + i); X.restore(); });
    // clock
    const k = ob(pr(lt, 0.1, 0.8));
    popAt(640, 470, k, () => {
        glow(0, 0, 520, P.coral, 0.28 + 0.12 * Math.sin(lt * 3));
        shp(h.rrect(-380, -215, 760, 430, 44), '#1A2250');
        fillP(h.rrect(-345, -180, 690, 360, 28), '#070B18');
        X.save(); X.beginPath(); h.rrect(-345, -180, 690, 360, 28)(X); X.clip();
        X.fillStyle = rgb('#FF5770', 0.05 * LA); for (let y = -180; y < 180; y += 6) X.fillRect(-345, y, 690, 2);
        X.restore();
        const col = mx(P.coral, '#FFFFFF', 0.12 + 0.4 * Math.exp(-Math.max(0, st) * 6) * (st > 0 ? 1 : 0));
        glow(0, 0, 330, P.coral, 0.25);
        rollDigit('2', -215, 10, 0.6, lt, 210, col);
        txt(':', -105, 0, { size: 210, font: 'PoppinsB', fill: col, a: 0.45 + 0.55 * (Math.sin(lt * TAU * 1) > -0.2 ? 1 : 0.2) });
        rollDigit('4', 5, 10, 1.1, lt, 210, col);
        rollDigit('5', 140, 10, lockT, lt, 210, col);
        txt('AM', 285, 40, { size: 56, font: 'PoppinsB', fill: col, a: 0.95 });
        txt('MARCH 13, 1989  \u00B7  QU\u00C9BEC', 0, -150, { size: 22, font: 'PoppinsM', fill: P.peach, a: 0.9 });
        const nb = beat(/forty|45/i, 4);
        if (nb > 0) { X.save(); X.globalAlpha = LA * nb * 0.5; X.strokeStyle = '#fff'; X.lineWidth = 4; X.beginPath(); h.rrect(-345, -180, 690, 360, 28)(X); X.stroke(); X.restore(); }
    });
    if (st > 0 && st < 1.4) {
        X.save(); X.globalCompositeOperation = 'lighter'; X.strokeStyle = rgb(P.coral, 0.8 * (1 - st / 1.4) * LA); X.lineWidth = 8 * (1 - st / 1.4) + 1;
        X.beginPath(); X.ellipse(640, 470, 400 + st * 380, 240 + st * 230, 0, 0, TAU); X.stroke(); X.restore();
    }
    // crimson timer ring
    const tk = ob(pr(lt, 0.8, 1.6)), pu = 0.5 + 0.5 * Math.sin(lt * TAU * 0.9);
    popAt(1400, 470, tk, () => {
        glow(0, 0, 360 + pu * 40, P.coral, 0.35 + 0.25 * pu);
        for (let r = 0; r < 3; r++) { const u = fr(lt * 0.6 + r / 3); X.save(); X.strokeStyle = rgb(P.red, 0.6 * (1 - u) * LA); X.lineWidth = 6 * (1 - u) + 1; X.beginPath(); X.arc(0, 0, 190 + u * 170, 0, TAU); X.stroke(); X.restore(); }
        h.ringGauge(X, 0, 0, 180, 0.006 + 0.01 * pr(lt, 2.5, 6), { max: 1, col: P.coral, bg: rgb('#FFFFFF', 0.1), lw: 20 + pu * 8 });
        // ticks + radar sweep
        for (let i = 0; i < 60; i++) { const a = (i / 60) * TAU - Math.PI / 2, r0 = 208, r1 = i % 5 ? 218 : 232; seg(Math.cos(a) * r0, Math.sin(a) * r0, Math.cos(a) * r1, Math.sin(a) * r1, rgb('#FFFFFF', i % 5 ? 0.22 : 0.55), i % 5 ? 2 : 4); }
        const sa = lt * TAU / 2.2 - Math.PI / 2;
        X.save(); X.globalCompositeOperation = 'lighter'; X.fillStyle = lgr(0, 0, Math.cos(sa) * 180, Math.sin(sa) * 180, [[0, rgb(P.coral, 0)], [1, rgb(P.coral, 0.5 * LA)]]);
        X.beginPath(); X.moveTo(0, 0); X.arc(0, 0, 170, sa - 0.5, sa); X.closePath(); X.fill(); X.restore();
        txt('00:00', 0, -8, { size: 96, font: 'PoppinsB', fill: mx(P.coral, '#fff', 0.35) });
        txt('SINCE FIRST FAULT', 0, 62, { size: 19, font: 'PoppinsM', fill: P.peach });
    });
    popAt(1400, 760, ob(pr(lt, 2.4, 3.0)), () => pill('TIMER STARTS', 0, 0, { size: 26, bg: rgb(P.bg_deep, 0.88), border: P.coral, fill: P.coral }));
    popAt(640, 760, ob(pr(lt, 2.8, 3.4)), () => pill('DC SURGE ENTERS THE GRID', 0, 0, { size: 24, padX: 22, bg: rgb(P.coral, 0.92), fill: '#fff', a: 0.75 + 0.25 * Math.sin(lt * 8) }));
    motes(lt, 40, 91, '#FF5770', { vx: 10, vy: -26, size: 2.6, a: 0.6 });
    snow(lt, 40, 600, 0.5, 1);
    X.restore();
    caption(lt, '2:45 AM', 'The surge begins', P.coral, 0.6);
    X.fillStyle = rgr(960, 540, 400, 1000, [[0, 'rgba(255,87,112,0)'], [1, rgb('#FF5770', (0.1 + 0.06 * pu) * LA)]]); X.fillRect(0, 0, W, HT);
    vig(0.6 * LA);
}

// =====================================================================
//  S32 — Static compensator coils glow cherry-red; gauges sweep past redline
// =====================================================================
const heatCol = (v) => (v < 0.6 ? mx('#8FA3D9', '#FF5770', v / 0.6) : mx('#FF5770', '#FFB066', (v - 0.6) / 0.4));
function dial(cx, cy, r, v, label, lt) {
    const a0 = Math.PI * 0.75, sweep = Math.PI * 1.5;
    X.save(); X.lineCap = 'butt'; X.lineWidth = 18;
    const zones = [[0, 0.6, P.emerald], [0.6, 0.8, P.amber], [0.8, 1, P.red]];
    X.strokeStyle = rgb('#FFFFFF', 0.1); X.beginPath(); X.arc(cx, cy, r, a0, a0 + sweep); X.stroke();
    zones.forEach(([s0, s1, c]) => { X.strokeStyle = rgb(c, 0.85); X.beginPath(); X.arc(cx, cy, r, a0 + sweep * s0, a0 + sweep * s1 - 0.01); X.stroke(); });
    X.restore();
    for (let i = 0; i <= 10; i++) { const a = a0 + (sweep * i) / 10; seg(cx + Math.cos(a) * (r - 18), cy + Math.sin(a) * (r - 18), cx + Math.cos(a) * (r - 30), cy + Math.sin(a) * (r - 30), rgb('#fff', 0.6), 3); }
    const vv = cl(v, 0, 1.04) + (v > 0.8 ? Math.sin(lt * 55) * 0.012 : 0), na = a0 + sweep * vv;
    seg(cx - Math.cos(na) * 16, cy - Math.sin(na) * 16, cx + Math.cos(na) * (r - 14), cy + Math.sin(na) * (r - 14), '#F8FAFC', 6);
    X.fillStyle = P.coral; dot(cx, cy, 12); X.fillStyle = '#fff'; dot(cx, cy, 5);
    if (v > 0.8) glow(cx, cy, r * 1.5, P.red, 0.3 * (0.5 + 0.5 * Math.sin(lt * 12)));
    txt(label, cx, cy + r + 38, { size: 22, font: 'PoppinsB', fill: v > 0.8 ? P.coral : P.light });
    if (v > 0.8) txt('REDLINE', cx, cy + r * 0.45, { size: 18, font: 'PoppinsB', fill: P.coral, a: 0.5 + 0.5 * Math.sin(lt * 12) });
}
function s32(lt) {
    bg(lt, '#0B0A1A', '#26123F', '#3A1230', { seed: 81, neb: [[640, 560, 800, '#FF5770', 0.22]], stars: 120 });
    camBegin(lt, { z0: 1.0, z1: 1.05, x0: 12, x1: -12, y0: 0, y1: 0 });
    // cabinet
    shp(h.rrect(180, 220, 1000, 630, 38), '#41507A');
    fillP(h.rrect(224, 280, 912, 520, 24), '#0A0E22');
    X.save(); X.fillStyle = lgr(0, 280, 0, 800, [[0, rgb('#FF5770', 0)], [1, rgb('#FF5770', 0.22 * LA)]]); X.beginPath(); h.rrect(224, 280, 912, 520, 24)(X); X.fill(); X.restore();
    txt('STATIC COMPENSATOR', 300, 250, { size: 22, font: 'PoppinsB', align: 'left', fill: '#C9D6F2' });
    txt('AC ONLY', 1100, 250, { size: 22, font: 'PoppinsB', align: 'right', fill: P.gold });
    const cxs = [420, 700, 980];
    cxs.forEach((cx, i) => {
        const heat = cl(pr(lt, 0.3 + i * 0.45, 4.6)), col = heatCol(heat), pu = 0.7 + 0.3 * Math.sin(lt * 5 + i);
        const sh = Math.sin(lt * 60 + i) * heat * 1.8;
        X.save(); X.translate(sh, 0);
        // bushings
        for (let k = 0; k < 4; k++) shp(h.ell(cx, 372 - k * 20, 38 - k * 3, 12), '#E8F1FF');
        seg(cx, 300, cx, 285, '#B8C6E8', 8);
        shp(h.rrect(cx - 86, 380, 172, 360, 42), mx('#5B6B9A', '#7A1F2F', heat));
        X.save(); X.beginPath(); h.rrect(cx - 86, 380, 172, 360, 42)(X); X.clip();
        for (let j = 0; j < 18; j++) {
            const y = 396 + j * 19;
            X.strokeStyle = col; X.lineWidth = 9; X.lineCap = 'round'; X.beginPath(); X.ellipse(cx, y, 82, 15, 0, 0.05, Math.PI - 0.05); X.stroke();
            X.strokeStyle = rgb('#FFFFFF', 0.22 + 0.3 * heat); X.lineWidth = 3; X.beginPath(); X.ellipse(cx, y - 3, 80, 13, 0, Math.PI * 1.1, Math.PI * 1.55); X.stroke();
        }
        X.restore();
        glow(cx, 560, 260, '#FF4A5C', heat * 0.8 * pu);
        glow(cx, 560, 130, '#FFB066', heat * heat * 0.7 * pu);
        X.restore();
        // heat shimmer
        for (let s2 = 0; s2 < 3; s2++) {
            const pts = []; for (let y = 270; y >= 200; y -= 14) pts.push([cx - 50 + s2 * 50 + Math.sin(y * 0.05 + lt * 4 + s2 + i) * (6 + (270 - y) * 0.08), y]);
            X.save(); X.globalAlpha = LA * heat * 0.4; strokePts(pts, '#FFB066', 3); X.restore();
        }
        // sparks
        X.save(); X.globalCompositeOperation = 'lighter';
        for (let s2 = 0; s2 < 9; s2++) {
            const u = fr(lt * (0.8 + hs(i * 9 + s2) * 0.8) + hs(i * 3 + s2 * 1.7)), a = -Math.PI / 2 + (hs(i * 5 + s2 * 2.3) - 0.5) * 2.2;
            X.fillStyle = rgb('#FFD349', heat * (1 - u) * LA); dot(cx + Math.cos(a) * u * 150, 560 + Math.sin(a) * u * 260 + u * u * 120, 3.2 * (1 - u) + 0.5);
        }
        X.restore();
    });
    // gauges
    const v1 = eo(pr(lt, 0.4, 3.2)) * 1.0, v2 = eo(pr(lt, 0.9, 4.4)) * 0.98;
    const gk = ob(pr(lt, 0.4, 1.1));
    popAt(1450, 380, gk, () => dial(0, 0, 100, v1, 'DC BIAS', lt));
    popAt(1690, 380, ob(pr(lt, 0.6, 1.3)), () => dial(0, 0, 100, v2, 'COIL TEMP', lt));
    const ld = 120 * eo(pr(lt, 1.3, 5.4));
    popAt(1570, 700, ob(pr(lt, 0.8, 1.5)), () => {
        h.ringGauge(X, 0, 0, 100, Math.min(ld, 100), { max: 100, col: ld > 80 ? P.coral : P.amber, bg: rgb('#FFFFFF', 0.12), lw: 18 });
        if (ld > 80) { X.save(); X.strokeStyle = rgb(P.red, (0.4 + 0.4 * Math.sin(lt * 10)) * LA); X.lineWidth = 4; X.beginPath(); X.arc(0, 0, 125 + 6 * Math.sin(lt * 10), 0, TAU); X.stroke(); X.restore(); }
        txt(Math.round(ld) + '%', 0, -4, { size: 44, font: 'PoppinsB', fill: ld > 80 ? P.coral : P.light });
        txt('SVC LOAD', 0, 140, { size: 22, font: 'PoppinsB', fill: P.light });
    });
    popAt(960, 140, ob(pr(lt, 0.3, 0.9)), () => {
        const bl = 0.75 + 0.25 * Math.sin(lt * 7);
        pill('WARNING \u00B7 OVERLOAD', 0, 0, { size: 34, padX: 36, bg: rgb(P.red, 0.9), fill: '#fff', a: bl });
        X.fillStyle = rgb('#FFD349', bl * LA); X.beginPath(); X.moveTo(-330, 22); X.lineTo(-300, -26); X.lineTo(-270, 22); X.closePath(); X.fill();
        txt('!', -300, 6, { size: 28, font: 'PoppinsB', fill: P.bg_deep });
    });
    motes(lt, 40, 111, '#FF5770', { vx: 8, vy: -34, size: 2.4, a: 0.6 });
    X.restore();
    caption(lt, 'COILS OVERHEAT', 'Machines built for AC choke on DC', P.coral, 0.6);
    const alarm = 0.5 + 0.5 * Math.sin(lt * 8);
    X.fillStyle = rgr(960, 540, 450, 1050, [[0, 'rgba(239,68,68,0)'], [1, rgb('#EF4444', 0.18 * alarm * LA)]]); X.fillRect(0, 0, W, HT);
    vig(0.6 * LA);
}

// =====================================================================
//  S33 — Relay switches pop open in a domino cascade down the James Bay corridor
// =====================================================================
function s33(lt) {
    bg(lt, '#070B1C', '#141B55', '#1F2A6E', { seed: 91, stars: 160 });
    camBegin(lt, { z0: 1.0, z1: 1.05, x0: 16, x1: -16, y0: -6, y1: 4 });
    // dotted terrain grid
    X.save(); X.fillStyle = rgb('#78EBF9', 0.09 * LA);
    for (let gx = 100; gx < W; gx += 64) for (let gy = 150; gy < 800; gy += 64) dot(gx + ((gy / 64) % 2) * 32, gy, 2);
    X.restore();
    glow(180, 230, 300, P.cyan, 0.2); fillP(h.ell(170, 230, 230, 100, -0.2), rgb('#0E3A5C', 0.7 * LA));
    txt('JAMES BAY', 190, 160, { size: 20, font: 'PoppinsM', fill: P.sky, a: 0.8 });
    const nodes = [[190, 260, 'LA GRANDE'], [470, 440, 'NEMISCAU'], [790, 340, 'CHIBOUGAMAU'], [1110, 510, 'SAGUENAY'], [1420, 420, 'QU\u00C9BEC'], [1690, 620, 'MONTR\u00C9AL']];
    const trip = [1.0, 2.2, 3.2, 4.0, 4.7, 5.3];
    // links
    for (let i = 0; i < 5; i++) {
        const [x0, y0] = nodes[i], [x1, y1] = nodes[i + 1];
        const c1x = x0 + (x1 - x0) * 0.45, c2x = x0 + (x1 - x0) * 0.55;
        const alive = lt < trip[i];
        X.save(); X.beginPath(); X.moveTo(x0, y0); X.bezierCurveTo(c1x, y0, c2x, y1, x1, y1);
        X.strokeStyle = alive ? rgb(P.water, 0.5 * LA) : rgb(P.coral, 0.4 * LA); X.lineWidth = alive ? 6 : 4; if (!alive) X.setLineDash([6, 12]); X.stroke(); X.restore();
        if (alive) h.drawBezierFlow(X, x0, y0, c1x, y0, c2x, y1, x1, y1, lt + i * 0.2, P.water, 9, 5, 0.3);
    }
    // nodes
    nodes.forEach(([x, y, name], i) => {
        const tp = lt - trip[i], lit = tp < 0, open = tp < 0 ? 0 : ob(pr(tp, 0, 0.5), 2.6);
        const ent = ob(pr(lt, 0.1 + i * 0.08, 0.7 + i * 0.08));
        popAt(x, y, ent, () => {
            if (lit) glow(0, 0, 110, P.water, 0.3); else glow(0, 0, 130, P.coral, 0.4 * Math.exp(-tp * 0.8) + 0.12);
            shp(h.ell(0, 36, 80, 24), '#1A2358');
            shp(h.rrect(-56, -36, 112, 68, 16), lit ? '#2D3F85' : '#40204A');
            X.fillStyle = '#C9D6F2'; dot(-32, 8, 7); dot(32, 8, 7);
            X.save(); X.translate(-32, 8); X.rotate(-open * 0.95);
            seg(0, 0, 64, 0, lit ? P.gold : P.coral, 8); X.fillStyle = lit ? P.gold : P.coral; dot(64, 0, 6); X.restore();
            if (tp >= 0 && tp < 0.9) { ripple(0, 8, tp / 0.9, P.coral, 150); for (let s2 = 0; s2 < 6; s2++) { const an = -Math.PI * (0.1 + 0.8 * s2 / 5), sp = 90 * eo(tp / 0.6); X.fillStyle = rgb('#FFD349', (1 - tp / 0.9) * LA); dot(32 + Math.cos(an) * sp, 8 + Math.sin(an) * sp, 4); } }
            X.fillStyle = lit ? P.water : P.coral; dot(0, -52, 8 + (lit ? 0 : 3 * Math.sin(lt * 14)));
        });
        txt(name, x, y + 82, { size: 20, font: 'PoppinsB', fill: lit ? P.light : P.peach });
        if (tp > 0 && tp < 1.1) popAt(x, y - 92, ob(pr(tp, 0, 0.25)) * (1 - sm(pr(tp, 0.8, 1.1))), () => pill('TRIP!', 0, 0, { size: 22, padX: 16, padY: 6, bg: P.coral, fill: '#fff' }));
    });
    // dominoes
    for (let i = 0; i < 13; i++) {
        const px = 330 + i * 98 + 34, py = 850, t0 = 1.0 + i * 0.36;
        const f = pr(lt, t0, t0 + 0.55), ang = (Math.PI / 2 - 0.1) * ei(f) + (f >= 1 ? Math.sin(pr(lt, t0 + 0.55, t0 + 0.8) * Math.PI) * 0.03 : 0);
        X.save(); X.translate(px, py); X.rotate(ang);
        shp(h.rrect(-34, -112, 34, 112, 6), f < 0.05 ? '#E9EEFF' : mx('#E9EEFF', '#E7A9B8', f));
        seg(-34, -56, 0, -56, P.coral, 3);
        X.fillStyle = P.coral; dot(-17, -84, 4.5); dot(-17, -28, 4.5); dot(-24, -28, 3); dot(-10, -28, 3);
        X.restore();
    }
    seg(300, 852, 1640, 852, rgb('#78EBF9', 0.3 * LA), 4);
    popAt(1250, 935, ob(pr(lt, 0.8, 1.4)), () => txt('PROTECTIVE COMPENSATORS TRIP LIKE DOMINOS', 0, 0, { size: 26, font: 'PoppinsM', fill: P.sky }));
    popAt(960, 200, ob(pr(lt, 0.2, 0.8)) + beat(/domino/i, 4) * 0.06, () => pill('JAMES BAY CORRIDOR  \u00B7  735 kV', 0, 0, { size: 30, padX: 34, bg: rgb(P.bg_deep, 0.86), border: P.cyan, fill: P.sky }));
    motes(lt, 30, 3, '#78EBF9', { vx: 20, vy: -10, size: 2.2, a: 0.5 });
    X.restore();
    caption(lt, 'THE CASCADE BEGINS', 'One relay after another opens', P.coral, 0.4);
    vig(0.5 * LA);
}

// =====================================================================
//  S34 — Timer hits 01:32 (92 SECONDS); power plunges 9,400+ MW to 0
// =====================================================================
function s34(lt) {
    bg(lt, '#090816', '#26103B', '#40112A', { seed: 101, neb: [[500, 450, 600, '#FF5770', 0.2]], stars: 130 });
    camBegin(lt, { z0: 1.0, z1: 1.05, x0: 0, x1: 0, y0: 0, y1: -8 });
    const tauT = pr(lt, 0.5, 5.0), tauM = pr(lt, 0.5, 5.8);
    const f = (t) => 1 - ei(pr(t, 0.2, 1));
    const sec = 92 * eio(tauT) * 1.0, secI = Math.floor(sec + 0.0001);
    const tstr = '0' + Math.floor(secI / 60) + ':' + String(secI % 60).padStart(2, '0');
    const done = lt > 5.0, lk = lt - 5.0;
    const mwv = 9400 * f(tauM);
    // timer ring
    popAt(480, 410, ob(pr(lt, 0.1, 0.8)) * (1 + (done ? 0.04 * Math.exp(-lk * 4) * Math.cos(lk * 16) : 0)), () => {
        glow(0, 0, 330, P.coral, 0.3);
        h.ringGauge(X, 0, 0, 170, secI, { max: 92, col: P.coral, bg: rgb('#FFFFFF', 0.1), lw: 22 });
        const a = -Math.PI / 2 + TAU * (sec / 92);
        glow(Math.cos(a) * 170, Math.sin(a) * 170, 50, '#FFB066', 0.9);
        txt(tstr, 0, -6, { size: 90, font: 'PoppinsB', fill: done ? P.coral : P.light });
        txt('FIRST FAULT \u2192 COLLAPSE', 0, 74, { size: 17, font: 'PoppinsM', fill: P.peach });
    });
    const nb = beat(/ninety/i, 4);
    popAt(480, 640, ob(pr(lt, 5.0, 5.6)) + nb * 0.08, () => pill('92 SECONDS', 0, 0, { size: 38, padX: 40, bg: P.coral, fill: '#fff' }));
    // power dial
    const a0 = Math.PI * 0.75, sweep = Math.PI * 1.5, dcx = 1330, dcy = 410, dr = 215;
    popAt(dcx, dcy, ob(pr(lt, 0.2, 0.9)), () => {
        X.save(); X.lineCap = 'round'; X.lineWidth = 26;
        X.strokeStyle = rgb('#FFFFFF', 0.1); X.beginPath(); X.arc(0, 0, dr, a0, a0 + sweep); X.stroke();
        const vv = mwv / 10000, col = mx(P.coral, P.emerald, cl(vv * 1.1));
        X.strokeStyle = col; X.beginPath(); X.arc(0, 0, dr, a0, a0 + sweep * Math.max(0.001, vv)); X.stroke(); X.restore();
        for (let i = 0; i <= 10; i++) { const a = a0 + (sweep * i) / 10; seg(Math.cos(a) * (dr - 26), Math.sin(a) * (dr - 26), Math.cos(a) * (dr - 44), Math.sin(a) * (dr - 44), rgb('#fff', 0.5), 3); if (i % 2 === 0) txt(String(i), Math.cos(a) * (dr - 68), Math.sin(a) * (dr - 68), { size: 20, font: 'PoppinsM', fill: P.lav, a: 0.8 }); }
        const na = a0 + sweep * (mwv / 10000) + (mwv > 100 ? Math.sin(lt * 40) * 0.01 : 0);
        seg(0, 0, Math.cos(na) * (dr - 52), Math.sin(na) * (dr - 52), '#F8FAFC', 7);
        X.fillStyle = P.coral; dot(0, 0, 14); X.fillStyle = '#fff'; dot(0, 0, 6);
        const mb = beat(/megawatt/i, 4);
        const label = mwv > 9399 ? '9,400+' : comma(Math.round(mwv / 10) * 10);
        txt(label, 0, 150 - mb * 6, { size: 74, font: 'PoppinsB', fill: mwv < 50 ? P.coral : P.light });
        txt('MEGAWATTS (MW)', 0, 205, { size: 16, font: 'PoppinsM', fill: P.lav });
    });
    // graph
    const gx0 = 300, gx1 = 1620, gy0 = 715, gy1 = 855;
    fillP(h.rrect(gx0 - 20, gy0 - 20, gx1 - gx0 + 40, gy1 - gy0 + 40, 20), rgb(P.bg_deep, 0.7 * LA));
    txt('POWER ON THE GRID', gx0, gy0 - 4, { size: 16, font: 'PoppinsM', align: 'left', fill: P.lav });
    const pts = []; const N = 120;
    for (let i = 0; i <= N; i++) { const u = (i / N) * tauM; const noise = (hs(i * 3.1) - 0.5) * 0.04 * (1 - u * 0.5); pts.push([lerp(gx0, gx1, i / N), lerp(gy1, gy0 + 14, cl(f(u) + (u < 1 ? noise : 0), 0, 1.0))]); }
    X.save(); X.beginPath(); pts.forEach((p, i) => (i ? X.lineTo(p[0], p[1]) : X.moveTo(p[0], p[1]))); X.lineTo(pts[pts.length - 1][0], gy1); X.lineTo(gx0, gy1); X.closePath();
    X.fillStyle = lgr(0, gy0, 0, gy1, [[0, rgb(P.emerald, 0.4)], [1, rgb(P.coral, 0.05)]]); X.fill(); X.restore();
    strokePts(pts, P.light, 4);
    const hd = pts[pts.length - 1]; glow(hd[0], hd[1], 40, P.coral, 0.9); X.fillStyle = '#fff'; dot(hd[0], hd[1], 7);
    seg(gx0, gy1, gx1, gy1, rgb('#fff', 0.25), 2);
    if (lt > 5.8) { const q = lt - 5.8; popAt(960, 560, ob(pr(q, 0, 0.5)), () => pill('9,400+ MW  \u2192  0', 0, 0, { size: 34, padX: 36, bg: rgb(P.bg_deep, 0.92), border: P.coral, fill: P.coral })); ripple(1330, 410, fr(q * 0.6), P.coral, 420); }
    motes(lt, 40, 17, '#FF5770', { vx: 6, vy: -20, size: 2.4, a: 0.5 });
    X.restore();
    caption(lt, '92 SECONDS', 'First major fault to total collapse', P.coral, 0.4);
    vig(0.6 * LA);
}

// =====================================================================
//  S35 — Isometric Québec map: amber city blocks go dark, wave by wave
// =====================================================================
function s35(lt) {
    bg(lt, '#050918', '#10194D', '#1A2866', { seed: 111, stars: 180 });
    aurora(lt, { y: 130, amp: 20, hgt: 110, cols: [P.emerald, P.water], a: 0.16, seed: 2, speed: 0.4 });
    camBegin(lt, { z0: 1.0, z1: 1.06, x0: 10, x1: -10, y0: 8, y1: -6 });
    const N = 13, tw = 100, th = 50, cx = 1000, cy = 235;
    const iso = (i, j, z = 0) => [cx + ((i - j) * tw) / 2, cy + ((i + j) * th) / 2 - z];
    const xx = pr(lt, 1.0, 6.4) * 5, kk = Math.min(4, Math.floor(xx)), F = lt >= 6.4 ? 1 : (kk + eio(xx - kk)) / 5;
    // slab
    const T = iso(0, 0), R = iso(N, 0), B = iso(N, N), L = iso(0, N), D = 30;
    glow(cx, cy + (N * th) / 2 + 40, 700, P.indigo, 0.35);
    fillP(pol([L, B, [B[0], B[1] + D], [L[0], L[1] + D]]), '#0B1236');
    fillP(pol([B, R, [R[0], R[1] + D], [B[0], B[1] + D]]), '#090E2A');
    fillP(pol([T, R, B, L]), '#18235A');
    X.save(); X.strokeStyle = rgb('#78EBF9', 0.1 * LA); X.lineWidth = 1.5;
    for (let i = 0; i <= N; i++) { const a = iso(i, 0), b = iso(i, N), c = iso(0, i), d2 = iso(N, i); X.beginPath(); X.moveTo(a[0], a[1]); X.lineTo(b[0], b[1]); X.moveTo(c[0], c[1]); X.lineTo(d2[0], d2[1]); X.stroke(); }
    X.restore();
    const isRiver = (i, j) => Math.abs(j - (6 + (i - 6) * 0.38)) < 0.85;
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) if (isRiver(i, j)) { const a = iso(i, j), b = iso(i + 1, j), c = iso(i + 1, j + 1), d2 = iso(i, j + 1); fillP(pol([a, b, c, d2]), '#17406B'); }
    const ent = ob(pr(lt, 0.2, 1.2));
    const order = [];
    for (let s = 0; s <= 2 * N - 2; s++) for (let i = 0; i < N; i++) { const j = s - i; if (j >= 0 && j < N && !isRiver(i, j)) order.push([i, j]); }
    order.forEach(([i, j]) => {
        const dc = Math.hypot(i - 5.5, j - 6.5), base = 14 + 78 * Math.pow(hs(i * 13 + j * 7 + 3), 2.4) * Math.max(0.25, 1 - dc / 9), hgt = base * ent;
        const thr = ((i + j) / (2 * N - 2)) * 0.88 + 0.06 + (hs(i * 5 + j * 17) - 0.5) * 0.07;
        const dk = sm(pr(F - thr, 0, 0.07)), fl = F > thr - 0.03 && dk < 0.6 ? cl(1 - Math.abs(F - thr + 0.005) / 0.035) : 0;
        const flick = 0.92 + 0.08 * Math.sin(lt * 3 + i * 2 + j);
        const g = 0.1;
        const A = iso(i + g, j + g, hgt), Bp = iso(i + 1 - g, j + g, hgt), C = iso(i + 1 - g, j + 1 - g, hgt), Dp = iso(i + g, j + 1 - g, hgt);
        const B0 = iso(i + 1 - g, j + g, 0), C0 = iso(i + 1 - g, j + 1 - g, 0), D0 = iso(i + g, j + 1 - g, 0);
        const topC = mx(mx('#FFC94A', '#27346F', dk), '#FFFFFF', fl * 0.8 + (1 - dk) * (1 - flick) * -0.2);
        const lfC = mx('#D98A1E', '#18214F', dk), rtC = mx('#9C5410', '#101840', dk);
        fillP(pol([Bp, C, C0, B0]), rtC); fillP(pol([C, Dp, D0, C0]), lfC); fillP(pol([A, Bp, C, Dp]), topC);
        if (dk < 0.9 && (i * 3 + j) % 4 === 0) glow((A[0] + C[0]) / 2, (A[1] + C[1]) / 2, 54, '#FFBC84', 0.3 * (1 - dk));
        if (dk > 0.95 && hgt > 30) { X.fillStyle = rgb('#E3EEFF', 0.35 * LA); X.fillRect(A[0] + 4, A[1] + 2, 12, 3); }
    });
    // city tags
    const q1 = iso(4, 3.5, 90), m1 = iso(9.5, 9, 60);
    txt('QU\u00C9BEC CITY', q1[0], q1[1] - 12, { size: 20, font: 'PoppinsB', fill: P.light, stroke: rgb(P.bg_deep, 0.9), sw: 6, a: ent });
    txt('MONTR\u00C9AL', m1[0], m1[1] - 12, { size: 20, font: 'PoppinsB', fill: P.light, stroke: rgb(P.bg_deep, 0.9), sw: 6, a: ent });
    // stats
    const people = 6000000 * F, mn = beat(/million/i, 4);
    txt('PEOPLE IN THE DARK', 120, 160, { size: 24, font: 'PoppinsM', align: 'left', fill: P.sky });
    txt(comma(people), 120, 232, { size: 92, font: 'PoppinsB', align: 'left', fill: mx(P.gold, '#FFFFFF', mn * 0.5) });
    h.ringGauge(X, 250, 520, 88, F * 100, { max: 100, col: P.gold, bg: rgb('#FFFFFF', 0.12), lw: 16, label: Math.round(F * 100) + '%' });
    txt('OF THE GRID', 250, 640, { size: 20, font: 'PoppinsM', fill: P.peach });
    const wv = Math.min(5, Math.floor(xx) + 1);
    if (lt > 1.0 && lt < 6.8) popAt(250, 700, ob(pr(lt, 1.0, 1.5)), () => pill('WAVE ' + wv + ' / 5', 0, 0, { size: 24, padX: 22, padY: 8, bg: rgb(P.coral, 0.92), fill: '#fff' }));
    popAt(1590, 300, ob(pr(lt, 6.0, 6.7)) + mn * 0.06, () => pill('6 MILLION DARK', 0, 0, { size: 36, padX: 38, bg: rgb(P.bg_deep, 0.9), border: P.gold, fill: P.gold }));
    snow(lt, 70, 700, 0.6, 1);
    X.restore();
    caption(lt, 'LIGHTS GO OUT', 'Wave by wave across Qu\u00E9bec', P.gold, 0.5);
    vig(0.55 * LA);
}

// =====================================================================
//  S36 — Frozen skyline lingers beneath pulsing emerald auroras
// =====================================================================
function s36(lt) {
    bg(lt, '#030714', '#0B1A48', '#16306B', { seed: 121, neb: [[960, 300, 900, '#10B981', 0.2]], stars: 320, dx: 2 });
    camBegin(lt, { z0: 1.0, z1: 1.06, x0: 20, x1: -20, y0: 0, y1: 4 });
    const pulse = 0.78 + 0.22 * Math.sin(lt * 0.95);
    aurora(lt, { y: 470, amp: 50, hgt: 420, cols: [P.emerald, P.water], a: 0.7 * pulse, seed: 2, speed: 0.35, reach: 0.9 + 0.12 * Math.sin(lt * 0.9) });
    aurora(lt, { y: 400, amp: 40, hgt: 300, cols: [P.cyan, P.emerald], a: 0.4 * pulse, seed: 7, speed: 0.28 });
    aurora(lt, { y: 520, amp: 30, hgt: 220, cols: [P.water, P.sky], a: 0.28, seed: 11, speed: 0.5 });
    glow(960, 520, 900, P.emerald, 0.14 * pulse);
    const yR = 800;
    // distant skyline + Frontenac-style landmark
    skyline(yR - 14, 21, '#1B2766', 60, 170, 46, 100, lt, { win: '#8FA3E0', wa: 0.07 });
    const fx = 1230;
    shp(h.rrect(fx - 120, yR - 250, 240, 246, 4), '#202D72');
    shp(h.rrect(fx - 38, yR - 360, 76, 120, 4), '#25347F');
    [[fx - 120, 54, 110], [fx + 66, 54, 110], [fx - 38, 76, 170]].forEach(([x, w, hh]) => shp(pol([[x - 6, yR - 250 + (hh === 170 ? -110 : 0)], [x + w / 2, yR - 250 - hh + (hh === 170 ? -110 : 0)], [x + w + 6, yR - 250 + (hh === 170 ? -110 : 0)]]), '#2F8F7E'));
    for (let r = 0; r < 7; r++) for (let c = 0; c < 11; c++) { X.fillStyle = rgb('#8FA3E0', 0.07 + 0.05 * hs(r * 11 + c)); X.fillRect(fx - 108 + c * 20, yR - 236 + r * 30, 9, 14); }
    skyline(yR + 6, 33, '#0E1642', 80, 240, 56, 120, lt, { win: '#6C7FD0', wa: 0.08, candles: 0.012 });
    // frozen river with reflection
    X.fillStyle = lgr(0, yR, 0, HT, [[0, '#122252'], [1, '#050A22']]); X.fillRect(0, yR + 6, W, HT - yR);
    X.save(); X.beginPath(); X.rect(0, yR + 6, W, HT - yR); X.clip();
    X.fillStyle = lgr(0, yR, 0, HT, [[0, rgb(P.emerald, 0.38 * pulse)], [1, rgb(P.emerald, 0)]]); X.fillRect(0, yR, W, HT - yR);
    for (let k = 0; k < 14; k++) { const sx0 = hs(k * 3.3) * W, y = yR + 20 + hs(k * 5.7) * 240; X.globalAlpha = LA * (0.1 + 0.12 * Math.sin(lt * 0.8 + k)); seg(sx0, y, sx0 + 140 + hs(k) * 200, y + 3, '#BFFFE8', 2); }
    X.globalAlpha = LA * 0.18; for (let k = 0; k < 9; k++) { const sx0 = hs(k * 9.9) * W, y = yR + 30 + hs(k * 2.1) * 220; strokePts([[sx0, y], [sx0 + 60, y + 40], [sx0 + 40, y + 90], [sx0 + 120, y + 140]], '#E3EEFF', 1.5); }
    X.restore();
    glow(960, yR + 4, 700, P.water, 0.1 * pulse);
    pine(80, 1010, 3.2, lt, '#0A1238'); pine(1850, 1020, 3.4, lt, '#0A1238'); pine(250, 1040, 2.6, lt, '#0A1238');
    snow(lt, 60, 800, 0.7, 0.6); snow(lt, 14, 900, 0.4, 1.4, 2.4);
    // quiet words
    const a1 = sm(pr(lt, 0.8, 1.8)), a2 = sm(pr(lt, 3.6, 4.8));
    txt("That wasn't even a Carrington-class storm.", 960, 150, { size: 44, font: 'PoppinsM', fill: P.foam, stroke: rgb('#030714', 0.8), sw: 10, a: a1 });
    txt('It was far smaller.', 960, 212, { size: 44, font: 'PoppinsB', fill: P.water, stroke: rgb('#030714', 0.8), sw: 10, a: sm(pr(lt, 2.2, 3.2)) });
    X.restore();
    if (a2 > 0) {
        const yy = 300 - (1 - a2) * -14;
        txt('So what happens when a big one hits?', 960, yy, { size: 54, font: 'PoppinsB', fill: P.gold, stroke: rgb('#030714', 0.85), sw: 12, a: a2 });
    }
    caption(lt, 'STILLNESS', '6 million people \u00B7 9+ hours in the dark', P.emerald, 0.6);
    vig(0.6 * LA);
}

// =====================================================================
//  Master draw — shot router, 0.4 s cross-transitions, HUD
// =====================================================================
const SHOTS = [s25, s26, s27, s28, s29, s30, s31, s32, s33, s34, s35, s36];
const IDS = ['S25', 'S26', 'S27', 'S28', 'S29', 'S30', 'S31', 'S32', 'S33', 'S34', 'S35', 'S36'];

function renderShot(i, lt, alpha, zoom) {
    LA = alpha;
    X.save();
    X.globalAlpha = alpha;
    if (zoom !== 1) { X.translate(W / 2, HT / 2); X.scale(zoom, zoom); X.translate(-W / 2, -HT / 2); }
    SHOTS[i](lt);
    X.restore();
    LA = 1;
}

export function draw(ctx, state) {
    X = ctx; h = state.helpers; P = state.palette || h.COL; G = state;
    W = state.W || 1920; HT = state.H || 1080;
    const dur = state.dur || 88.16;
    SL = dur / 12;
    const ct = cl(state.chapterT, 0, dur - 1e-6);
    CT = ct;
    const idx = Math.min(11, Math.floor(ct / SL));
    const lt = ct - idx * SL;
    const TR = 0.4;

    X.save();
    X.globalAlpha = 1; X.globalCompositeOperation = 'source-over';
    renderShot(idx, lt, 1, 1);
    if (idx < 11 && lt > SL - TR) {
        const k = (lt - (SL - TR)) / TR, e = sm(k);
        renderShot(idx + 1, lt - SL, e, lerp(1.06, 1, e));
        // brief light bloom on the seam
        X.save(); X.globalCompositeOperation = 'lighter'; X.globalAlpha = 0.07 * Math.sin(k * Math.PI);
        X.fillStyle = '#78EBF9'; X.fillRect(0, 0, W, HT); X.restore();
    }
    // chapter fade-in from deep space
    if (ct < 0.35) { X.globalAlpha = 1 - sm(ct / 0.35); X.fillStyle = P.bg_deep; X.fillRect(0, 0, W, HT); }
    X.restore();

    // HUD: chapter tag + shot progress dots
    X.save(); X.globalAlpha = 1;
    h.text(X, 'CH 03  \u00B7  NINETY-TWO SECONDS', 100, 92, { size: 20, font: 'PoppinsM', align: 'left', base: 'middle', fill: P.foam, a: 0.55 });
    for (let i = 0; i < 12; i++) {
        const x = 1824 - (11 - i) * 24, on = i === idx;
        X.fillStyle = on ? rgb(P.gold, 0.95) : rgb(P.foam, i < idx ? 0.45 : 0.18);
        X.beginPath(); X.arc(x, 92, on ? 6 : 4, 0, TAU); X.fill();
    }
    X.restore();
}

export const _shotIds = IDS;
