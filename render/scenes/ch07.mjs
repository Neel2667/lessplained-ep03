// CH07 — "The Sky We Built Under"  (@Lessplained · Ep03 · kurzgesagt-cosmos)
// 68.56s · 12 shots (S73–S84) · fully deterministic: every pixel is a pure function of state.t / chapterT.
export const chapter = 'ch07';

const W = 1920, HH = 1080, PI = Math.PI, TAU = PI * 2;
let H = null; // helpers
let P = null; // palette
let G = null; // per-frame context { c, t, ct, wp }

/* ───────────────────────── tiny local utilities ───────────────────────── */
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lr = (a, b, k) => a + (b - a) * k;
const fr = (x) => x - Math.floor(x);
const hexN = (h) => parseInt(h.replace('#', ''), 16);
const A = (hex, a) => { const n = hexN(hex); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${cl(a).toFixed(3)})`; };
const MIX = (a, b, k) => {
    const x = hexN(a), y = hexN(b); k = cl(k);
    const f = (s) => Math.round(lr((x >> s) & 255, (y >> s) & 255, k)).toString(16).padStart(2, '0');
    return `#${f(16)}${f(8)}${f(0)}`;
};
const lin = (x0, y0, x1, y1, stops) => { const g = G.c.createLinearGradient(x0, y0, x1, y1); for (const s of stops) g.addColorStop(s[0], s[1]); return g; };
const rad = (x, y, r0, r1, stops, x1 = x, y1 = y) => { const g = G.c.createRadialGradient(x, y, r0, x1, y1, r1); for (const s of stops) g.addColorStop(s[0], s[1]); return g; };
const fillP = (p, f) => { const c = G.c; c.beginPath(); p(c); c.fillStyle = f; c.fill(); };
const dot = (x, y, r, f) => { const c = G.c; c.beginPath(); c.arc(x, y, Math.max(0.01, r), 0, TAU); c.fillStyle = f; c.fill(); };
const seg = (x0, y0, x1, y1, col, w, cap = 'round') => { const c = G.c; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.strokeStyle = col; c.lineWidth = w; c.lineCap = cap; c.stroke(); };
const shp = (p, base, o) => H.shape(G.c, p, base, o);
const pop = (lt, t0, d = 0.9) => { const u = H.prog(lt, t0, t0 + d); return u <= 0 ? 0 : Math.max(0, H.spring(u, 6, 9)); };
const fin = (lt, t0, d = 0.6) => H.easeOut(H.prog(lt, t0, t0 + d));
const T = (s, x, y, size, font, fill, o = {}) => H.text(G.c, s, x, y, { size, font, align: 'center', base: 'middle', fill, ...o });
const cap = (s, x, y, size, lt, t0, o = {}) => {
    const a = fin(lt, t0, 0.7);
    if (a <= 0.01) return;
    T(s, x, y + (1 - a) * 22, size, o.font || 'PoppinsB', o.fill || P.foam, { align: o.align || 'center', a: a * (o.a ?? 1), stroke: 'rgba(5,8,20,0.85)', sw: 9 });
};
const popPill = (s, x, y, col, lt, t0, size = 28) => {
    const k = pop(lt, t0, 0.8);
    if (k <= 0.02) return;
    const c = G.c;
    c.save(); c.translate(x, y); c.scale(k, k);
    H.pill(c, s, 0, 0, { size, padX: 26, padY: 13, bg: A('#0B1020', 0.86), border: col, fill: P.light, a: cl(k * 1.6) });
    c.restore();
};
const wordBoost = () => 1 + 0.45 * G.wp;

function wordPulse(state) {
    const ws = state.words;
    if (!Array.isArray(ws) || !ws.length) return 0;
    const off = state.t - state.chapterT;
    let best = 0;
    for (let i = 0; i < ws.length; i++) {
        const w = ws[i];
        let s = w && (w.start ?? w.t0 ?? w.s ?? w.begin ?? w.t);
        if (typeof s !== 'number') continue;
        if (s > state.dur + 1) s -= off;
        const d = state.chapterT - s;
        if (d >= 0 && d < 0.6) best = Math.max(best, Math.exp(-d * 6));
    }
    return best;
}

/* ───────────────────────── shared scene building blocks ───────────────────────── */
function backdrop(lt, top, mid, bot, o = {}) {
    const c = G.c, r = H.rng(o.seed || 1);
    H.cosmosBg(c, W, HH, top, mid, bot);
    const neb = o.neb || [P.violet, P.indigo, P.magenta, P.cyan];
    for (let i = 0; i < 4; i++) {
        const x = r() * W + Math.sin(G.t * 0.07 + i * 2) * 50, y = r() * HH + Math.cos(G.t * 0.05 + i) * 40, rr = 380 + r() * 360;
        H.glow(c, x, y, rr, neb[i % neb.length], (o.nebA ?? 0.2) * (0.85 + 0.15 * Math.sin(G.t * 0.4 + i)));
    }
    H.starfield(c, W, HH, G.t, { count: o.stars ?? 230, seed: o.seed || 1, driftX: o.dx ?? 7, driftY: o.dy ?? 1, a: o.sa ?? 1 });
    if (o.rings !== false) {
        const cx = o.rcx ?? W * 0.5, cy = o.rcy ?? HH * 0.55;
        H.drawOrbit(c, cx, cy, 1000, 380, P.sky, 0.06, 2, [4, 18]);
        H.drawOrbit(c, cx, cy, 1380, 560, P.lav, 0.05, 2, [2, 22]);
    }
}

function motes(lt, seed, n, col, o = {}) {
    const c = G.c, r = H.rng(seed);
    c.save(); c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < n; i++) {
        const x0 = r() * W, y0 = r() * HH, s = 1 + r() * 2.6, vx = (o.vx ?? 14) * (0.4 + r()), vy = (o.vy ?? -22) * (0.4 + r()), ph = r() * TAU;
        const x = (((x0 + lt * vx + Math.sin(lt * 0.6 + ph) * 18) % W) + W) % W;
        const y = (((y0 + lt * vy) % HH) + HH) % HH;
        const tw = 0.4 + 0.6 * Math.sin(lt * (1 + r() * 2) + ph) ** 2;
        dot(x, y, s, A(col, 0.55 * tw * (o.a ?? 1)));
        if (s > 2.4) H.glow(c, x, y, s * 7, col, 0.22 * tw * (o.a ?? 1));
    }
    c.restore();
}

function rays(cx, cy, lt, col, n = 9, a = 0.1, len = 1500) {
    const c = G.c;
    c.save(); c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < n; i++) {
        const ang = (i / n) * TAU + lt * 0.04, wd = 0.05 + 0.04 * H.hash(i + 3);
        const al = a * (0.5 + 0.5 * Math.sin(lt * 0.8 + i * 1.7));
        c.beginPath(); c.moveTo(cx, cy);
        c.lineTo(cx + Math.cos(ang - wd) * len, cy + Math.sin(ang - wd) * len);
        c.lineTo(cx + Math.cos(ang + wd) * len, cy + Math.sin(ang + wd) * len);
        c.closePath(); c.fillStyle = rad(cx, cy, 0, len, [[0, A(col, al)], [1, A(col, 0)]]); c.fill();
    }
    c.restore();
}

/* ── planet Earth (stylised, 2-tone, orthographic-projected continents, cities, aurora) ── */
const LAND = [
    [-105, 45, 17], [-95, 52, 12], [-120, 38, 9], [-85, 35, 10], [-98, 28, 8], [-100, 62, 10], [-42, 72, 8],
    [-62, -8, 12], [-70, -25, 9], [-58, -35, 6], [-75, -45, 4],
    [10, 48, 8], [0, 40, 6], [20, 5, 17], [22, -18, 12], [35, -28, 6], [5, 25, 13],
    [60, 55, 15], [90, 55, 18], [100, 35, 15], [78, 22, 10], [115, 25, 8], [130, 50, 9],
    [134, -25, 11], [148, -35, 5], [0, -80, 14], [90, -82, 12], [-90, -82, 12], [180, -80, 12],
];
let CITY = null, CLOUD = null;
function earthData() {
    if (CITY) return;
    const r = H.rng(707);
    CITY = []; CLOUD = [];
    for (const b of LAND) {
        if (b[1] < -60) continue;
        const n = Math.max(3, Math.round(b[2] * 0.7));
        for (let i = 0; i < n; i++) CITY.push([b[0] + (r() - 0.5) * b[2] * 1.3, b[1] + (r() - 0.5) * b[2] * 1.1, r()]);
    }
    for (let i = 0; i < 16; i++) CLOUD.push([r() * 360 - 180, (r() - 0.5) * 140, 5 + r() * 9]);
}
function proj(lon, lat, rot, tau) {
    const lam = (lon - rot) * PI / 180, ph = lat * PI / 180;
    const x = Math.cos(ph) * Math.sin(lam), y = Math.sin(ph), z = Math.cos(ph) * Math.cos(lam);
    const ct = Math.cos(tau), st = Math.sin(tau);
    return { x, y: y * ct - z * st, z: y * st + z * ct };
}

function blobs(cx, cy, r, list, rot, tau, color, dx, dy, k) {
    const c = G.c;
    c.fillStyle = color; c.beginPath();
    for (const b of list) {
        const p = proj(b[0], b[1], rot, tau);
        if (p.z < -0.25) continue;
        const sx = cx + r * p.x + dx, sy = cy - r * p.y + dy, ra = r * (b[2] * PI / 180) * k;
        const sq = Math.max(0.12, p.z), ang = Math.atan2(-p.y, p.x);
        c.moveTo(sx + Math.cos(ang) * ra * sq, sy + Math.sin(ang) * ra * sq);
        c.ellipse(sx, sy, ra * sq, ra, ang, 0, TAU);
    }
    c.fill();
}

function earth(cx, cy, r, o = {}) {
    earthData();
    const c = G.c, rot = o.rot || 0, tau = o.tau ?? 0.4, night = o.night || 0;
    H.glow(c, cx, cy, r * 1.75, P.cyan, 0.22 * (1 - night * 0.5));
    shp(H.ell(cx, cy, r, r, 0), MIX('#1f6fc4', '#0d1d4a', night * 0.8), { sh: MIX('#0b2a6a', '#050a20', night), rim: '#9be7ff', d: r * 0.09 });
    c.save(); c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.clip();
    const landB = MIX('#2fbf71', '#15593d', night * 0.75), landS = MIX('#13794a', '#0a2e22', night * 0.75), landL = MIX('#7be39a', '#2a8f66', night * 0.75);
    blobs(cx, cy, r, LAND, rot, tau, landS, r * 0.02, r * 0.026, 1.02);
    blobs(cx, cy, r, LAND, rot, tau, landB, 0, 0, 0.95);
    c.save(); c.globalAlpha = 0.55; blobs(cx, cy, r, LAND, rot, tau, landL, -r * 0.012, -r * 0.016, 0.55); c.restore();
    c.save(); c.globalAlpha = 0.3 * (1 - night * 0.6); blobs(cx, cy, r, CLOUD, rot * 1.3 + 40, tau, P.foam, 0, 0, 0.9); c.restore();
    // 2-tone terminator
    const lx = cx - r * 0.42, ly = cy - r * 0.4;
    c.fillStyle = rad(lx, ly, r * 0.12, r * 1.6, [[0, A('#ffffff', 0.12 * (1 - night))], [0.5, A('#0B1020', 0)], [0.8, A('#050a24', 0.38 + 0.4 * night)], [1, A('#030618', 0.72 + 0.22 * night)]]);
    c.fillRect(cx - r, cy - r, r * 2, r * 2);
    if (o.cities) {
        c.globalCompositeOperation = 'lighter';
        for (let i = 0; i < CITY.length; i++) {
            const q = CITY[i], p = proj(q[0], q[1], rot, tau);
            if (p.z < 0.05) continue;
            const fl = 0.55 + 0.45 * Math.sin(G.t * (1.2 + q[2] * 3) + q[2] * 40);
            dot(cx + r * p.x, cy - r * p.y, Math.max(1.2, r * 0.012), A(P.gold, o.cities * fl * (0.4 + 0.6 * night) * cl(p.z * 3)));
        }
    }
    c.restore();
    // specular rim (top-left) + atmosphere
    c.save(); c.lineCap = 'round'; c.beginPath(); c.arc(cx, cy, r - r * 0.018, PI * 1.02, PI * 1.58);
    c.strokeStyle = A(P.foam, 0.5 * (1 - night * 0.4)); c.lineWidth = Math.max(2, r * 0.016); c.stroke(); c.restore();
    c.fillStyle = rad(cx, cy, r * 0.97, r * 1.16, [[0, A(P.sky, 0)], [0.28, A(P.sky, 0.34)], [1, A(P.sky, 0)]]);
    c.beginPath(); c.arc(cx, cy, r * 1.16, 0, TAU); c.fill();
    if (o.aurora) aurora(cx, cy, r, { rot, tau, ...o.aurora });
}

function aurora(cx, cy, r, o) {
    const c = G.c, N = o.n || 100, k = o.k ?? 1;
    c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
    for (const sgn of [1, -1]) {
        for (let i = 0; i < N; i++) {
            const lon = (i / N) * 360, n = H.hash(i * 3.1 + (o.seed || 0)), n2 = H.hash(i * 5.7 + 2);
            const wob = 0.5 + 0.5 * Math.sin(G.t * 0.9 + i * 0.4 + n * 6);
            const lat = lr(o.hi ?? 68, o.lo ?? 60, Math.pow(n, 1.4)) + Math.sin(G.t * 0.5 + i * 0.2) * 1.2;
            const p = proj(lon, lat * sgn, o.rot, o.tau);
            if (p.z < -0.15) continue;
            const sx = cx + r * p.x, sy = cy - r * p.y;
            let dx = sx - cx, dy = sy - cy; const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
            let ux = dx * 0.45, uy = dy * 0.45 - 0.55; const ul = Math.hypot(ux, uy); ux /= ul; uy /= ul;
            const h = r * (0.1 + 0.17 * n2) * (0.55 + 0.45 * wob) * k;
            const vis = cl(p.z * 3 + 0.5) * k;
            c.strokeStyle = lin(sx, sy, sx + ux * h, sy + uy * h, [[0, A(P.water, 0.55 * vis)], [0.4, A(P.emerald, 0.4 * vis)], [0.8, A(P.magenta, 0.2 * vis)], [1, A(P.violet, 0)]]);
            c.lineWidth = Math.max(3, r * (0.022 + 0.016 * n));
            c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx + ux * h, sy + uy * h); c.stroke();
        }
    }
    c.restore();
}

/* ── aurora curtains (strip-based, for sky scenes) ── */
function curtain(x0, x1, y0, amp, h, col1, col2, alpha, sp, ph) {
    const c = G.c, t = G.t;
    c.save(); c.globalCompositeOperation = 'lighter';
    for (let x = x0; x < x1; x += 14) {
        const top = y0 + Math.sin(x * 0.004 + t * sp + ph) * amp + Math.sin(x * 0.011 - t * sp * 1.3 + ph) * amp * 0.4;
        const ht = h * (0.6 + 0.4 * Math.sin(x * 0.007 + t * 0.7 + ph * 2));
        const b = 0.35 + 0.65 * Math.pow(Math.sin(x * 0.02 + t * sp * 2 + ph) * 0.5 + 0.5, 2);
        c.fillStyle = lin(0, top, 0, top + ht, [[0, A(col2, 0)], [0.5, A(col2, 0.3 * b * alpha)], [0.86, A(col1, 0.8 * b * alpha)], [1, A(col1, 0)]]);
        c.fillRect(x, top, 16, ht);
    }
    c.restore();
}

function satellite(x, y, s, lt, col = P.sky) {
    const c = G.c;
    H.glow(c, x, y, 34 * s, col, 0.28 + 0.12 * Math.sin(lt * 4 + x));
    shp(H.rrect(x - 36 * s, y - 4 * s, 24 * s, 8 * s, 2 * s), P.cyan, { sh: P.indigo, rim: '#d8f6ff', d: 2 });
    shp(H.rrect(x + 12 * s, y - 4 * s, 24 * s, 8 * s, 2 * s), P.cyan, { sh: P.indigo, rim: '#d8f6ff', d: 2 });
    shp(H.rrect(x - 10 * s, y - 7 * s, 20 * s, 14 * s, 3 * s), '#E6ECFA', { sh: '#8E9BC4', rim: '#ffffff', d: 3 });
    dot(x, y - 11 * s, 2 * s, A(P.gold, 0.6 + 0.4 * Math.sin(lt * 6 + y)));
}

/* ── transition-aware shot frame: 5-layer depth stack ── */
function frame(lt, cfg, hero, fg, ui) {
    const c = G.c;
    c.save(); // L1+L2: backdrop with parallax camera
    H.applyCamera(c, W, HH, { x: -lt * 3.5, y: lt * 1.2, zoom: 1.05 + 0.012 * lt, rot: 0 });
    backdrop(lt, cfg.top, cfg.mid, cfg.bot, cfg.bg || {});
    c.restore();
    c.save(); // L3: hero
    H.applyCamera(c, W, HH, cfg.cam ? cfg.cam(lt) : { x: 0, y: 0, zoom: 1, rot: 0 });
    hero(lt);
    c.restore();
    if (fg) { // L4: foreground
        c.save();
        const cm = cfg.cam ? cfg.cam(lt) : { x: 0, y: 0, zoom: 1, rot: 0 };
        H.applyCamera(c, W, HH, { x: cm.x * 1.5, y: cm.y * 1.5, zoom: 1 + (cm.zoom - 1) * 1.5, rot: 0 });
        fg(lt);
        c.restore();
    }
    if (ui) ui(lt);
    H.vignette(c, W, HH, cfg.vig ?? 0.55); // L5
}

/* ═══════════════════════════ S73 — MAY 2024 ═══════════════════════════ */
function drawCalendar(x, y, lt) {
    const c = G.c, w = 480, h = 540, k = pop(lt, 0.05, 1.0);
    if (k <= 0.01) return;
    c.save();
    c.translate(x + w / 2, y + h / 2 + Math.sin(lt * 1.3) * 6); c.scale(k, k); c.translate(-w / 2, -h / 2);
    H.glow(c, w / 2, h / 2, 420, P.magenta, 0.18);
    shp(H.rrect(0, 0, w, h, 34), '#F8FAFC', { sh: '#AEBBDB', rim: '#FFFFFF', d: 9 });
    c.save(); c.beginPath(); H.rrect(0, 0, w, h, 34)(c); c.clip();
    c.fillStyle = lin(0, 0, w, 130, [[0, P.magenta], [1, P.coral]]); c.fillRect(0, 0, w, 130);
    c.fillStyle = A('#5a0a3a', 0.28); c.fillRect(0, 118, w, 12);
    c.restore();
    dot(120, 6, 10, '#2b1646'); dot(w - 120, 6, 10, '#2b1646');
    const fp = H.prog(lt, 0.75, 1.55), sc = Math.max(0.03, Math.abs(Math.cos(fp * PI)));
    const may = fp >= 0.5;
    c.save(); c.translate(0, 150); c.scale(1, sc); c.translate(0, -150);
    H.text(c, may ? 'MAY' : 'APRIL', 36, 66, { size: 58, font: 'PoppinsB', align: 'left', base: 'middle', fill: '#FFFFFF' });
    H.text(c, '2024', w - 36, 66, { size: 46, font: 'PoppinsM', align: 'right', base: 'middle', fill: '#FFE3EC' });
    const days = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
    for (let i = 0; i < 7; i++) H.text(c, days[i], 23 + 31 + i * 62, 168, { size: 22, font: 'PoppinsM', fill: '#7B88A8' });
    const off = may ? 3 : 1, nd = may ? 31 : 30;
    for (let d = 1; d <= nd; d++) {
        const idx = d - 1 + off, col = idx % 7, row = Math.floor(idx / 7);
        const px = 23 + 31 + col * 62, py = 224 + row * 66;
        const hot = may && (d === 10 || d === 11);
        if (hot) {
            const ap = pop(lt, 1.9 + (d - 10) * 0.25, 0.7), pr = fr(lt * 0.8 + (d - 10) * 0.3);
            dot(px, py, 29 * ap, P.magenta);
            c.beginPath(); c.arc(px, py, 29 + pr * 26, 0, TAU); c.strokeStyle = A(P.magenta, (1 - pr) * 0.7 * ap); c.lineWidth = 4; c.stroke();
            H.text(c, String(d), px, py + 1, { size: 28, font: 'PoppinsB', fill: '#FFFFFF' });
        } else H.text(c, String(d), px, py + 1, { size: 27, font: 'PoppinsM', fill: '#33415C' });
    }
    c.restore();
    c.restore();
}

function shot73(lt) {
    frame(lt, { top: '#0B1020', mid: '#241049', bot: '#0b2a3c', bg: { seed: 73 }, cam: (u) => ({ x: lr(-24, 18, u / 6.1), y: Math.sin(u * 0.4) * 8, zoom: 1.0 + u * 0.012, rot: 0 }) },
        (u) => {
            drawCalendar(150, 205, u);
            const ex = 1270, ey = 545, r = 290 * (0.7 + 0.3 * pop(u, 0.0, 1.1)) * (1 + 0.012 * Math.sin(u * 2));
            H.drawOrbit(G.c, ex, ey, r * 1.55, r * 0.5, P.sky, 0.3, 2, [10, 12]);
            const bloom = H.easeOut(H.prog(u, 0.9, 4.6));
            H.glow(G.c, ex, ey - r * 0.7, r * 1.3, P.magenta, 0.2 * bloom * wordBoost());
            earth(ex, ey, r, { rot: 10 + u * 7, tau: 0.5, night: 0.25, cities: 0.5, aurora: { lo: lr(66, 41, bloom), hi: 70, k: H.prog(u, 0.7, 2.2) * wordBoost(), seed: 3 } });
        },
        (u) => { motes(u, 11, 46, P.water, { vy: -26 }); rays(1270, 300, u, P.magenta, 7, 0.05); },
        (u) => {
            cap('The strongest geomagnetic storms in decades', 150, 905, 46, u, 0.5, { align: 'left' });
            cap('rolled over Earth.', 150, 962, 34, u, 1.0, { align: 'left', font: 'PoppinsM', fill: P.sky });
            popPill('Auroras reach mid-latitudes', 1560, 170, P.magenta, u, 2.4, 26);
            const a = fin(u, 3.0, 0.6);
            if (a > 0) H.arrow(G.c, 1560, 205, 1500, 285, P.magenta, 4, a);
        });
}

/* ═══════════════════════════ S74 — phones toward the sky ═══════════════════════════ */
const ridge = (x, base, a1, f1, a2, f2, ph) => base + Math.sin(x * f1 + ph) * a1 + Math.sin(x * f2 + ph * 1.7) * a2;
function hills(base, a1, f1, a2, f2, ph, col, sh, rim) {
    const pts = [];
    for (let x = -80; x <= W + 80; x += 40) pts.push([x, ridge(x, base, a1, f1, a2, f2, ph)]);
    pts.push([W + 80, HH + 60], [-80, HH + 60]);
    shp(H.poly(pts), col, { sh, rim, d: 8 });
}
function person(x, y, s, seed, lt) {
    const c = G.c, dark = '#0A0F26', n = H.hash(seed), n2 = H.hash(seed + 9);
    const sway = Math.sin(lt * 0.9 + seed) * 1.2 * s;
    x += sway;
    shp(H.rrect(x - 9 * s, y - 30 * s, 8 * s, 30 * s, 3 * s), dark, { sh: '#05081a', rim: '#27406a', d: 2 });
    shp(H.rrect(x + 1 * s, y - 30 * s, 8 * s, 30 * s, 3 * s), dark, { sh: '#05081a', rim: '#27406a', d: 2 });
    shp(H.rrect(x - 13 * s, y - 70 * s, 26 * s, 44 * s, 11 * s), '#111936', { sh: '#05081a', rim: A(P.emerald, 0.9), d: 3 });
    shp(H.ell(x, y - 82 * s, 10.5 * s, 11 * s, 0), '#141c3c', { sh: '#05081a', rim: A(P.water, 0.9), d: 3 });
    const sx = x + 6 * s, sy = y - 62 * s, a = -PI / 2 - 0.55 + n * 0.5 + Math.sin(lt * 0.8 + seed) * 0.05, L = 42 * s;
    const hx = sx + Math.cos(a) * L, hy = sy + Math.sin(a) * L;
    seg(sx, sy, hx, hy, '#111936', 7 * s);
    if (n2 > 0.4) { const hx2 = x - 6 * s + Math.cos(a - 0.7) * L * 0.7, hy2 = sy + Math.sin(a - 0.7) * L * 0.7; seg(x - 6 * s, sy, hx2, hy2, '#111936', 7 * s); }
    c.save(); c.translate(hx, hy); c.rotate(a + PI / 2 + 0.1);
    const flick = 0.65 + 0.35 * Math.sin(lt * 3 + seed * 3);
    H.glow(c, 0, -6 * s, 34 * s, P.sky, 0.5 * flick);
    shp(H.rrect(-5 * s, -15 * s, 10 * s, 17 * s, 2.5 * s), '#cdf6ff', { sh: P.cyan, rim: '#ffffff', d: 2 });
    c.restore();
    const fl = fr(lt / 3.0 + n);
    if (fl < 0.07) H.glow(c, hx, hy - 6 * s, 90 * s * (1 - fl * 8), '#FFFFFF', 0.8 * (1 - fl / 0.07));
}
function shot74(lt) {
    frame(lt, { top: '#070b1c', mid: '#1c0f46', bot: '#0b3a40', bg: { seed: 74, rings: false, nebA: 0.28, neb: [P.violet, P.emerald, P.magenta, P.indigo] }, cam: (u) => ({ x: lr(-40, 40, u / 6.1), y: lr(14, -6, u / 6.1), zoom: 1.02 + u * 0.014, rot: 0 }) },
        (u) => {
            const c = G.c;
            curtain(-60, W + 60, 220, 70, 520, P.emerald, P.magenta, 1.0 * wordBoost(), 0.55, 0);
            curtain(-60, W + 60, 330, 55, 430, P.water, P.violet, 0.7, 0.42, 2.3);
            curtain(-60, W + 60, 140, 80, 380, P.lav, P.indigo, 0.45, 0.3, 4.1);
            H.glow(c, 960, 780, 900, P.emerald, 0.22);
            hills(790, 22, 0.0032, 12, 0.009, 0.5, '#0e1a3f', '#070c24', '#2d6a86');
            hills(860, 26, 0.0041, 14, 0.012, 2.0, '#0a1230', '#050a1c', '#1f5f6a');
            const base = 920, pl = [[1120, 0.9], [1215, 1.0], [1295, 0.85], [1390, 1.05], [1500, 0.95], [1580, 0.8]];
            hills(base, 16, 0.0036, 9, 0.011, 3.4, '#070b1f', '#03050f', '#1d5d5f');
            pl.forEach((q, i) => {
                const k = pop(u, 0.3 + i * 0.22, 0.8);
                if (k > 0.02) { G.c.save(); const gy = ridge(q[0], base, 16, 0.0036, 9, 0.011, 3.4) + 6; G.c.translate(q[0], gy); G.c.scale(k, k); G.c.translate(-q[0], -gy); person(q[0], gy, q[1] * 1.15, i * 7 + 2, u); G.c.restore(); }
            });
        },
        (u) => {
            motes(u, 41, 60, P.gold, { vy: -18, vx: 8 });
            const c = G.c;
            c.fillStyle = '#04060f';
            for (let i = 0; i < 70; i++) { // foreground grass blades
                const x = i * 29 - 20, h = 36 + 40 * H.hash(i + 70), sw = Math.sin(u * 1.2 + i) * 6;
                c.beginPath(); c.moveTo(x, HH + 10); c.quadraticCurveTo(x + sw * 0.4, HH - h * 0.6, x + sw + 4, HH - h); c.quadraticCurveTo(x + 12, HH - h * 0.5, x + 16, HH + 10); c.fill();
            }
        },
        (u) => {
            popPill('Backyards that almost never see auroras', 700, 128, P.emerald, u, 0.5, 26);
            const k = pop(u, 3.2, 0.9);
            if (k > 0.02) { const c = G.c; c.save(); c.translate(150, 240); c.scale(k, k); T('It felt magical.', 0, 0, 78, 'PoppinsB', P.gold, { align: 'left', stroke: 'rgba(5,8,20,0.8)', sw: 10 }); c.restore(); }
        });
}

/* ═══════════════════════════ S75 — grid monitoring ═══════════════════════════ */
let GRID = null;
function gridData() {
    if (GRID) return GRID;
    const r = H.rng(75.5), nodes = [];
    let guard = 0;
    while (nodes.length < 32 && guard++ < 4000) {
        const x = 215 + r() * 1210, y = 225 + r() * 530;
        if (nodes.every((n) => Math.hypot(n.x - x, n.y - y) > 115)) nodes.push({ x, y, k: r() });
    }
    const edges = [], seen = new Set();
    nodes.forEach((n, i) => {
        nodes.map((m, j) => [Math.hypot(m.x - n.x, m.y - n.y), j]).filter((z) => z[1] !== i).sort((a, b) => a[0] - b[0]).slice(0, 3)
            .forEach(([, j]) => { const key = i < j ? i + '_' + j : j + '_' + i; if (!seen.has(key)) { seen.add(key); edges.push([i, j]); } });
    });
    const dots = [];
    for (let y = 180; y < 810; y += 22) for (let x = 165; x < 1535; x += 22) {
        const f = Math.sin(x * 0.0061 + 1.3) + Math.sin(y * 0.0087 + 0.4) + Math.sin((x + y) * 0.0043) + 0.7 * Math.sin(x * 0.015) * Math.sin(y * 0.013);
        if (f > 1.1) dots.push([x, y]);
    }
    GRID = { nodes, edges, dots };
    return GRID;
}
function shot75(lt) {
    frame(lt, { top: '#0B1020', mid: '#0f1e45', bot: '#0b2a3c', bg: { seed: 75, nebA: 0.16, neb: [P.cyan, P.indigo, P.violet, P.cyan] }, cam: (u) => ({ x: lr(20, -20, u / 6.1), y: 0, zoom: 1.0 + u * 0.01, rot: 0 }) },
        (u) => {
            const c = G.c, g = gridData(), px = 140, py = 150, pw = 1420, ph = 690, k = pop(u, 0, 0.9);
            c.save(); c.translate(px + pw / 2, py + ph / 2); c.scale(0.9 + 0.1 * k, 0.9 + 0.1 * k); c.translate(-px - pw / 2, -py - ph / 2);
            shp(H.rrect(px, py, pw, ph, 36), '#0c1a36', { sh: '#070f24', rim: '#2b5a86', d: 10 });
            c.save(); c.beginPath(); H.rrect(px + 6, py + 6, pw - 12, ph - 12, 32)(c); c.clip();
            c.fillStyle = lin(0, py, 0, py + ph, [[0, '#10264a'], [1, '#08142c']]); c.fillRect(px, py, pw, ph);
            c.strokeStyle = A(P.sky, 0.05); c.lineWidth = 1.5;
            for (let x = px; x < px + pw; x += 110) { c.beginPath(); c.moveTo(x, py); c.lineTo(x, py + ph); c.stroke(); }
            for (let y = py; y < py + ph; y += 110) { c.beginPath(); c.moveTo(px, y); c.lineTo(px + pw, y); c.stroke(); }
            c.fillStyle = A(P.sky, 0.22); c.beginPath(); for (const d of g.dots) c.rect(d[0], d[1], 4, 4); c.fill();
            const sx = px + fr(u / 3.4) * pw;
            c.fillStyle = lin(sx - 120, 0, sx, 0, [[0, A(P.cyan, 0)], [1, A(P.cyan, 0.16)]]); c.fillRect(sx - 120, py, 120, ph);
            seg(sx, py, sx, py + ph, A(P.sky, 0.55), 2.5);
            const front = lr(-150, 1650, H.easeInOut(H.prog(u, 0.9, 4.1))), S = (x, y) => (x - px) * 0.8 + (y - py) * 0.5;
            g.edges.forEach((e, i) => {
                const a = g.nodes[e[0]], b = g.nodes[e[1]], age = front - S((a.x + b.x) / 2, (a.y + b.y) / 2);
                const fl = age > 0 ? Math.exp(-age / 170) : 0;
                seg(a.x, a.y, b.x, b.y, MIX(P.cyan, P.gold, fl), 3 + fl * 3);
                c.save(); c.globalAlpha = 1;
                const ph2 = fr(u * 0.32 + H.hash(i * 1.7)), bx = lr(a.x, b.x, ph2), by = lr(a.y, b.y, ph2);
                c.globalCompositeOperation = 'lighter'; H.glow(c, bx, by, 22, P.sky, 0.8); dot(bx, by, 3.4, A('#ffffff', 0.95)); c.restore();
            });
            g.nodes.forEach((n) => {
                const age = front - S(n.x, n.y), fl = age > 0 ? Math.exp(-age / 150) : 0, big = n.k > 0.78;
                const rr = (big ? 12 : 8) * (1 + 0.5 * fl);
                const ring = fr(u * 0.5 + n.k * 3);
                c.beginPath(); c.arc(n.x, n.y, rr + ring * 36, 0, TAU); c.strokeStyle = A(MIX(P.cyan, P.gold, fl), (1 - ring) * 0.55); c.lineWidth = 3; c.stroke();
                H.glow(c, n.x, n.y, rr * 4.5, MIX(P.cyan, P.gold, fl), 0.3 + 0.5 * fl);
                shp(big ? H.rrect(n.x - rr, n.y - rr, rr * 2, rr * 2, 4) : H.ell(n.x, n.y, rr, rr, 0), MIX('#bff4ff', '#FFE9A0', fl), { sh: MIX(P.cyan, P.amber, fl), rim: '#ffffff', d: 3 });
            });
            const f0 = (front - (0 - py) * 0.5) / 0.8 + px, f1 = (front - (ph) * 0.5) / 0.8 + px;
            if (front > -100 && front < 1600) {
                c.save(); c.globalCompositeOperation = 'lighter';
                seg(f0, py, f1 + 0, py + ph, A(P.coral, 0.07), 90); seg(f0, py, f1, py + ph, A(P.gold, 0.18), 28); seg(f0, py, f1, py + ph, A(P.gold, 0.9), 3);
                c.restore();
            }
            c.restore();
            c.restore();
            // gauges
            const bump = Math.sin(PI * H.prog(u, 2.0, 4.4));
            const v1 = lr(0, 98 - 8 * bump + Math.sin(u * 3) * 0.8, H.easeOut(H.prog(u, 0.4, 1.8)));
            const v2 = lr(0, 16 + 62 * bump, H.easeOut(H.prog(u, 0.6, 1.8)));
            const gk = pop(u, 0.5, 0.9);
            if (gk > 0.02) {
                H.ringGauge(c, 1712, 300, 78 * gk, v1, { max: 100, col: P.water, bg: 'rgba(255,255,255,0.1)', lw: 14, label: '' });
                T('GRID STABILITY', 1712, 410, 20, 'PoppinsM', P.sky, { a: gk });
                H.ringGauge(c, 1712, 600, 78 * gk, v2, { max: 100, col: MIX(P.gold, P.coral, bump), bg: 'rgba(255,255,255,0.1)', lw: 14, label: '' });
                T('INDUCED CURRENT', 1712, 710, 20, 'PoppinsM', P.gold, { a: gk });
                const holdA = H.prog(u, 4.3, 4.9);
                if (holdA > 0) popPill('HELD', 1712, 780, P.emerald, u, 4.3, 24);
            }
        },
        (u) => { motes(u, 75, 40, P.cyan, { vy: -12, vx: 18, a: 0.8 }); },
        (u) => {
            popPill('GRID MONITORING · LIVE', 440, 108, P.cyan, u, 0.3, 22);
            const pw = H.measure(G.c, 'GRID MONITORING · LIVE', 22, 'PoppinsM') / 2 + 26;
            dot(440 - pw - 22, 108, 7 + Math.sin(u * 6) * 1.5, A(P.coral, 0.6 + 0.4 * Math.sin(u * 6)));
            popPill('Power grids felt the push — and held.', 850, 925, P.water, u, 1.0, 34);
        });
}

/* ═══════════════════════════ S76 — 1859 · 1989 · NOW ═══════════════════════════ */
const sag = (x, xa, xb, y, d) => { const m = (xa + xb) / 2, h = (xb - xa) / 2, q = (x - m) / h; return y + d * (1 - q * q); };
function wire(xa, ya, xb, yb, d, col, w, u, pulseCol, speed, n = 1) {
    const c = G.c; c.beginPath();
    for (let i = 0; i <= 28; i++) { const x = lr(xa, xb, i / 28), y = sag(x, xa, xb, lr(ya, yb, i / 28), d); i ? c.lineTo(x, y) : c.moveTo(x, y); }
    c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.stroke();
    for (let k = 0; k < n; k++) {
        const q = fr(u * speed + k / n), x = lr(xa, xb, q), y = sag(x, xa, xb, lr(ya, yb, q), d);
        c.save(); c.globalCompositeOperation = 'lighter'; H.glow(c, x, y, 26, pulseCol, 0.9); dot(x, y, 4, A('#ffffff', 0.95)); c.restore();
    }
}
function pole(x, top, bot, s = 1) {
    shp(H.rrect(x - 9 * s, top, 18 * s, bot - top, 4), '#9A6A45', { sh: '#58361F', rim: '#E0AE78', d: 4 });
    shp(H.rrect(x - 52 * s, top + 22, 104 * s, 13 * s, 5), '#9A6A45', { sh: '#58361F', rim: '#E0AE78', d: 3 });
    [-40, 40].forEach((o) => shp(H.ell(x + o * s, top + 14, 6, 9, 0), '#BFEFFF', { sh: P.cyan, rim: '#ffffff', d: 2 }));
}
function tower(cx, top, bot, u, col) {
    const c = G.c, wT = 20, wB = 92, y = (f) => lr(top, bot, f), w = (f) => lr(wT, wB, f);
    const lcol = '#C9D6F0', dcol = '#6C7BAA';
    for (const [dx, dy, cc] of [[3, 3, dcol], [0, 0, lcol]]) {
        c.save(); c.translate(dx, dy);
        seg(cx - wT, top, cx - wB, bot, cc, 6); seg(cx + wT, top, cx + wB, bot, cc, 6);
        for (let i = 0; i < 6; i++) {
            const f0 = i / 6, f1 = (i + 1) / 6;
            seg(cx - w(f0), y(f0), cx + w(f0), y(f0), cc, 4);
            seg(cx - w(f0), y(f0), cx + w(f1), y(f1), cc, 3.5); seg(cx + w(f0), y(f0), cx - w(f1), y(f1), cc, 3.5);
        }
        [[0.06, 118], [0.2, 138], [0.34, 120]].forEach(([f, ww]) => seg(cx - ww, y(f), cx + ww, y(f), cc, 8));
        c.restore();
    }
    const arms = [[0.06, 118], [0.2, 138], [0.34, 120]];
    arms.forEach(([f, ww], i) => {
        [-1, 1].forEach((sd) => {
            const ax = cx + sd * ww, ay = y(f) + 6;
            dot(ax, ay, 6, '#BFEFFF');
            const bx = cx + sd * 238, by = ay + 50 + i * 12;
            wire(sd < 0 ? bx : ax, sd < 0 ? by : ay, sd < 0 ? ax : bx, sd < 0 ? ay : by, 22, A('#ffffff', 0.35), 2.5, u + i * 0.2, col, 0.3, 1);
        });
    });
}
function shot76(lt) {
    frame(lt, { top: '#0B1020', mid: '#1a1650', bot: '#0b1e3a', bg: { seed: 76, nebA: 0.17 }, cam: (u) => ({ x: lr(-16, 16, u / 6.1), y: 0, zoom: 1.0 + u * 0.008, rot: 0 }) },
        (u) => {
            const c = G.c, cx = [390, 960, 1530], accent = [P.amber, P.coral, P.water], t0 = [0.1, 0.55, 1.0], ty = 170, ch = 600;
            for (let i = 0; i < 3; i++) {
                const k = pop(u, t0[i], 0.9);
                if (k <= 0.02) continue;
                const bob = Math.sin(u * 1.2 + i * 2) * 6;
                c.save(); c.translate(cx[i], ty + ch / 2 + bob); c.scale(k, k); c.translate(-cx[i], -(ty + ch / 2));
                H.glow(c, cx[i], ty + 330, 300, accent[i], 0.2 * wordBoost());
                shp(H.rrect(cx[i] - 260, ty, 520, ch, 40), '#151c4a', { sh: '#0c1130', rim: MIX(accent[i], '#151c4a', 0.35), d: 9 });
                c.save(); c.beginPath(); H.rrect(cx[i] - 260, ty, 520, ch, 40)(c); c.clip();
                if (i === 0) {
                    c.fillStyle = lin(0, ty, 0, ty + ch, [[0, A(P.amber, 0.16)], [1, A(P.amber, 0)]]); c.fillRect(cx[i] - 260, ty, 520, ch);
                    // coronal burst ("invisible fire") from the top-right
                    const bx = cx[i] + 150, by = ty + 200;
                    H.glow(c, bx, by, 130 + 20 * Math.sin(u * 3), P.coral, 0.6);
                    for (let j = 0; j < 12; j++) { const a = j / 12 * TAU + u * 0.5, l = 36 + 22 * Math.sin(u * 4 + j * 2); seg(bx + Math.cos(a) * 30, by + Math.sin(a) * 30, bx + Math.cos(a) * (30 + l), by + Math.sin(a) * (30 + l), A(P.gold, 0.8), 5); }
                    dot(bx, by, 24, P.gold);
                    // single telegraph wire
                    const xa = cx[i] - 190, xb = cx[i] + 190, gy = ty + 500;
                    c.fillStyle = A('#2a1d3a', 1); c.fillRect(cx[i] - 260, gy, 520, 100);
                    pole(xa, ty + 270, gy, 1.0); pole(xb, ty + 270, gy, 1.0);
                    wire(xa - 40, ty + 292, xb + 40, ty + 292, 34, '#F4E3C8', 3.5, u, P.gold, 0.35, 2);
                    const sp = fr(u * 0.35 + 0.5);
                    if (sp > 0.45 && sp < 0.55) H.glow(c, cx[i], ty + 318, 60, P.gold, 0.8);
                } else if (i === 1) {
                    c.fillStyle = lin(0, ty, 0, ty + ch, [[0, A(P.coral, 0.15)], [1, A(P.coral, 0)]]); c.fillRect(cx[i] - 260, ty, 520, ch);
                    c.fillStyle = '#1a1038'; c.fillRect(cx[i] - 260, ty + 500, 520, 100);
                    tower(cx[i], ty + 225, ty + 505, u, P.coral);
                } else {
                    c.fillStyle = lin(0, ty, 0, ty + ch, [[0, A(P.water, 0.14)], [1, A(P.water, 0)]]); c.fillRect(cx[i] - 260, ty, 520, ch);
                    const ey = ty + 360;
                    earth(cx[i], ey, 108, { rot: u * 14, tau: 0.4, night: 0.5, cities: 0.9 });
                    const nn = 14, pts = [];
                    for (let j = 0; j < nn; j++) {
                        const a = j / nn * TAU + u * 0.35, rr = 165 + 30 * H.hash(j + 6), z = Math.sin(a);
                        pts.push([cx[i] + Math.cos(a) * rr * 1.2, ey + z * rr * 0.55 + (H.hash(j) - 0.5) * 70, z]);
                    }
                    c.save(); c.globalCompositeOperation = 'lighter';
                    pts.forEach((p, j) => {
                        const q = pts[(j + 3) % nn], m = pts[(j + 1) % nn];
                        [q, m].forEach((qq, kk) => {
                            c.beginPath(); c.moveTo(p[0], p[1]); c.quadraticCurveTo((p[0] + qq[0]) / 2, (p[1] + qq[1]) / 2 - 36, qq[0], qq[1]); c.strokeStyle = A(P.water, 0.3); c.lineWidth = 2.5; c.stroke();
                            const ph2 = fr(u * 0.4 + j * 0.13 + kk * 0.5), bx = lr(p[0], qq[0], ph2), by = lr(p[1], qq[1], ph2) - Math.sin(ph2 * PI) * 18;
                            dot(bx, by, 3.2, A('#ffffff', 0.9));
                        });
                        seg(p[0], p[1], cx[i] + (p[0] - cx[i]) * 0.2, ey + (p[1] - ey) * 0.2, A(P.sky, 0.14), 2);
                    });
                    c.restore();
                    pts.forEach((p, j) => { H.glow(c, p[0], p[1], 24, P.water, 0.5 + 0.3 * Math.sin(u * 3 + j)); dot(p[0], p[1], 6 + p[2] * 1.5, '#E5FFFA'); });
                    satellite(cx[i] - 70 + Math.cos(u * 0.9) * 90, ty + 190 + Math.sin(u * 0.9) * 16, 0.8, u);
                }
                c.restore();
                const lab = ['1859', '1989', 'NOW'][i], sub = ['A single telegraph wire', 'A high-voltage tower', 'A global living web'][i];
                T(lab, cx[i], ty + 66, 78, 'PoppinsB', MIX(accent[i], '#FFFFFF', 0.25), { stroke: 'rgba(10,14,40,0.6)', sw: 8 });
                T(sub, cx[i], ty + ch - 40, 30, 'PoppinsM', P.foam);
                c.restore();
                if (i < 2 && k > 0.8) H.arrow(c, cx[i] + 268, ty + 300, cx[i] + 298, ty + 300, P.gold, 5, cl((k - 0.8) * 5));
            }
        },
        (u) => { motes(u, 76, 50, P.sky, { vy: -16 }); },
        (u) => {
            cap('We are not living in 1859 anymore.', 960, 912, 52, u, 1.6);
            cap('Today, we watch the Sun 24 hours a day.', 960, 975, 30, u, 3.2, { font: 'PoppinsM', fill: P.sky });
        });
}

/* ═══════════════════════════ S77 — orbit Earth: magnetic shields × engineering ═══════════════════════════ */
function fieldLines(pass, cx, cy, R, yaw, tau, u) {
    const c = G.c, Ls = [2.0, 2.9, 4.0], cols = [P.sky, P.water, P.lav];
    c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round'; c.lineJoin = 'round';
    Ls.forEach((L, li) => {
        const lm = Math.acos(Math.sqrt(1 / L));
        for (let ai = 0; ai < 9; ai++) {
            const phi = ai * TAU / 9 + li * 0.2, pts = [];
            for (let k = 0; k <= 44; k++) {
                const lam = -lm + 2 * lm * k / 44, rho = L * Math.cos(lam) ** 2, d = rho * Math.cos(lam), y = rho * Math.sin(lam);
                const x0 = d * Math.cos(phi), z0 = d * Math.sin(phi);
                const x1 = x0 * Math.cos(yaw) + z0 * Math.sin(yaw), z1 = -x0 * Math.sin(yaw) + z0 * Math.cos(yaw);
                pts.push([cx + R * x1, cy - R * (y * Math.cos(tau) - z1 * Math.sin(tau)), y * Math.sin(tau) + z1 * Math.cos(tau)]);
            }
            for (const [lw, al] of [[11, 0.05], [3.2, pass === 'front' ? 0.62 : 0.26]]) {
                c.beginPath(); let pen = false;
                for (let k = 0; k < 44; k++) {
                    const front = (pts[k][2] + pts[k + 1][2]) / 2 >= 0;
                    if ((pass === 'front') !== front) { pen = false; continue; }
                    if (!pen) { c.moveTo(pts[k][0], pts[k][1]); pen = true; }
                    c.lineTo(pts[k + 1][0], pts[k + 1][1]);
                }
                c.strokeStyle = A(cols[li], al * (0.8 + 0.2 * Math.sin(u * 2 + ai))); c.lineWidth = lw; c.stroke();
            }
            const q = fr(u * 0.2 + H.hash(li * 11 + ai)), idx = q * 44, i0 = Math.floor(idx), p0 = pts[i0], p1 = pts[Math.min(44, i0 + 1)];
            const fx = lr(p0[0], p1[0], idx - i0), fy = lr(p0[1], p1[1], idx - i0), fz = lr(p0[2], p1[2], idx - i0);
            if ((fz >= 0) === (pass === 'front')) { H.glow(c, fx, fy, 22, P.gold, 0.8); dot(fx, fy, 3.2, A('#ffffff', 0.95)); }
        }
    });
    c.restore();
}
function engRing(pass, cx, cy, rx, ry, rot, u, col, sats, speed) {
    const c = G.c;
    c.save(); c.translate(cx, cy); c.rotate(rot);
    c.beginPath();
    if (pass === 'back') c.ellipse(0, 0, rx, ry, 0, PI, TAU); else c.ellipse(0, 0, rx, ry, 0, 0, PI);
    c.strokeStyle = A(col, pass === 'back' ? 0.35 : 0.85); c.lineWidth = 3.5; c.setLineDash([14, 10]); c.lineDashOffset = -u * 20; c.stroke(); c.setLineDash([]);
    for (let i = 0; i < sats; i++) {
        const a = u * speed + i * TAU / sats, sy = Math.sin(a);
        if ((sy >= 0) !== (pass === 'front')) continue;
        c.save(); c.translate(rx * Math.cos(a), ry * sy); c.rotate(-rot);
        satellite(0, 0, 0.9 + 0.2 * sy, u, col);
        c.restore();
    }
    c.restore();
}
function shot77(lt) {
    frame(lt, { top: '#060a1a', mid: '#141c52', bot: '#0b1830', bg: { seed: 77, nebA: 0.2, rcx: 960, rcy: 560 }, cam: (u) => ({ x: Math.sin(u * 0.3) * 30, y: Math.cos(u * 0.25) * 14, zoom: 1.0 + 0.03 * Math.sin(u * 0.4) + u * 0.006, rot: Math.sin(u * 0.2) * 0.02 }) },
        (u) => {
            const cx = 960, cy = 550, R = 190 * (1 + 0.012 * Math.sin(u * 2)), yaw = u * 0.55, tau = 0.3 + 0.22 * Math.sin(u * 0.5);
            const k = pop(u, 0, 1.0);
            H.glow(G.c, cx, cy, 560, P.cyan, 0.16 * wordBoost());
            engRing('back', cx, cy, R * 1.9, R * 0.55, -0.32, u, P.gold, 3, 0.7);
            engRing('back', cx, cy, R * 2.5, R * 0.8, 0.45, u, P.coral, 2, -0.5);
            fieldLines('back', cx, cy, R, yaw, tau, u);
            earth(cx, cy, R * k, { rot: u * 14, tau, night: 0.15, cities: 0.4, aurora: { lo: 58, hi: 70, k: 0.9, seed: 5, n: 70 } });
            fieldLines('front', cx, cy, R, yaw, tau, u);
            engRing('front', cx, cy, R * 1.9, R * 0.55, -0.32, u, P.gold, 3, 0.7);
            engRing('front', cx, cy, R * 2.5, R * 0.8, 0.45, u, P.coral, 2, -0.5);
            // sunward bow-shock arc sweeping
            const c = G.c;
            c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
            c.beginPath(); c.arc(cx, cy, R * 3.7, PI * 0.78, PI * 1.22); c.strokeStyle = A(P.gold, 0.28 + 0.12 * Math.sin(u * 2)); c.lineWidth = 6; c.stroke();
            c.restore();
        },
        (u) => { motes(u, 77, 50, P.lav, { vy: -14, vx: 20 }); },
        (u) => {
            popPill('Magnetic shield', 340, 250, P.sky, u, 0.8, 28);
            popPill('Engineering: satellites + grids', 1480, 840, P.gold, u, 1.9, 28);
            popPill('Interlocked', 1560, 230, P.lav, u, 3.0, 28);
            cap('We understand the magnetic open door.', 960, 960, 48, u, 0.4);
        });
}

/* ═══════════════════════════ S78 — 2012 nine-day clock + L1 sentinel ═══════════════════════════ */
function shot78(lt) {
    frame(lt, { top: '#0B1020', mid: '#1b1450', bot: '#0b1e3a', bg: { seed: 78, nebA: 0.2, rcx: 600, rcy: 540 }, cam: (u) => ({ x: lr(14, -14, u / 6.1), y: Math.sin(u * 0.4) * 6, zoom: 1.0 + u * 0.008, rot: 0 }) },
        (u) => {
            const c = G.c, cx = 590, cy = 535, R = 270, k = pop(u, 0, 1.0);
            c.save(); c.translate(cx, cy); c.scale(0.8 + 0.2 * k, 0.8 + 0.2 * k); c.translate(-cx, -cy);
            H.glow(c, cx, cy, 430, P.indigo, 0.5);
            shp(H.ell(cx, cy, R - 28, R - 28, 0), '#141a48', { sh: '#080d2a', rim: '#5662c8', d: 12 });
            for (let i = 0; i < 9; i++) {
                const a0 = -PI / 2 + i * TAU / 9 + 0.04, a1 = -PI / 2 + (i + 1) * TAU / 9 - 0.04, t0 = 0.7 + i * 0.45, lit = u > t0;
                const fl = lit ? Math.exp(-(u - t0) * 3.5) : 0, col = MIX(P.gold, P.coral, i / 8);
                c.beginPath(); c.arc(cx, cy, R, a0, a1); c.lineCap = 'round';
                c.strokeStyle = lit ? MIX(col, '#8a4a3a', 0.12) : A(P.indigo, 0.7); c.lineWidth = 28 + 8 * fl; c.stroke();
                if (lit) { c.save(); c.globalCompositeOperation = 'lighter'; c.beginPath(); c.arc(cx, cy, R, a0, a1); c.strokeStyle = A(col, 0.1 + 0.3 * fl); c.lineWidth = 44; c.stroke(); c.restore(); }
                const am = (a0 + a1) / 2;
                T(String(i + 1), cx + Math.cos(am) * (R - 62), cy + Math.sin(am) * (R - 62), 30, 'PoppinsB', lit ? col : '#5f6bb5');
            }
            // hand + Earth riding the ring (9 days = 1 lap)
            const dd = cl((u - 0.7) / 4.1) * 9, ang = -PI / 2 + TAU * (Math.floor(dd) + H.easeInOut(fr(dd))) / 9 * (dd >= 9 ? 0 : 1) + (dd >= 9 ? TAU : 0);
            seg(cx, cy, cx + Math.cos(ang) * (R - 70), cy + Math.sin(ang) * (R - 70), A(P.foam, 0.65), 4);
            const ex = cx + Math.cos(ang) * R, ey = cy + Math.sin(ang) * R;
            earth(ex, ey, 27, { rot: u * 40, tau: 0.3 });
            // would-have-been marker + CME crossing
            const tgt = fr(u * 0.9);
            c.beginPath(); c.arc(cx, cy - R, 18 + tgt * 20, 0, TAU); c.strokeStyle = A(P.coral, (1 - tgt) * 0.8); c.lineWidth = 3.5; c.stroke();
            const cu = H.prog(u, 1.7, 3.2), dist = H.easeInOut(cu) * (R + 150);
            if (cu > 0 && cu < 1.0) {
                const hy = cy - dist, hw = dist * 0.3;
                c.save(); c.globalCompositeOperation = 'lighter';
                c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx - hw, hy); c.quadraticCurveTo(cx, hy - hw * 0.8, cx + hw, hy); c.closePath();
                c.fillStyle = lin(cx, cy, cx, hy, [[0, A(P.coral, 0)], [1, A(P.coral, 0.6)]]); c.fill();
                H.glow(c, cx, hy, 120, P.gold, 0.7);
                c.restore();
                H.drawBezierFlow(c, cx, cy, cx - 70, cy - dist * 0.4, cx + 70, cy - dist * 0.7, cx, hy, u, P.gold, 8, 4, 0.6);
            }
            c.restore();
            T('2012', cx, cy - 100, 36, 'PoppinsM', P.sky);
            T('9', cx, cy - 8, 150, 'PoppinsB', P.gold, { stroke: 'rgba(10,14,40,0.5)', sw: 8 });
            T('DAYS', cx, cy + 86, 36, 'PoppinsM', P.peach);
            // L1 sentinel panel
            const sx = 1090, sy = 545, ex2 = 1700, l1x = 1560, pk = pop(u, 0.5, 1.0);
            if (pk > 0.02) {
                c.save(); c.globalAlpha = 1;
                c.beginPath(); c.moveTo(sx, sy); c.lineTo(ex2, sy); c.strokeStyle = A(P.sky, 0.25); c.lineWidth = 2.5; c.setLineDash([5, 12]); c.stroke(); c.setLineDash([]);
                H.drawSun(c, sx, sy, 66 * pk, u, 0.9 * wordBoost());
                earth(ex2, sy, 54 * pk, { rot: u * 18, tau: 0.3, aurora: { lo: 62, hi: 70, k: 0.7, seed: 8, n: 60 } });
                H.drawBezierFlow(c, sx + 80, sy, sx + 300, sy - 120, sx + 800, sy + 120, ex2 - 80, sy, u, P.gold, 14, 3.6, 0.22);
                for (let i = 0; i < 3; i++) {
                    const ph = fr(u * 0.55 + i / 3);
                    c.beginPath(); c.ellipse(l1x, sy, 16 + ph * 60, 26 + ph * 120, 0, 0, TAU); c.strokeStyle = A(P.water, (1 - ph) * 0.8); c.lineWidth = 3.5; c.stroke();
                }
                satellite(l1x, sy, 1.0 + 0.05 * Math.sin(u * 3), u, P.water);
                c.restore();
                popPill('L1 sentinel', l1x, sy - 190, P.water, u, 1.2, 26);
                popPill('1.5 million km', l1x, sy + 190, P.sky, u, 1.8, 22);
                T('SUN', sx, sy + 110, 22, 'PoppinsM', P.gold, { a: pk });
            }
        },
        (u) => { motes(u, 78, 44, P.gold, { vy: -12, vx: 12, a: 0.8 }); },
        (u) => {
            const a1 = fin(u, 2.0, 0.5) * (1 - H.prog(u, 4.4, 4.8)), a2 = H.prog(u, 4.9, 5.4);
            if (a1 > 0.01) H.pill(G.c, 'A Carrington-class storm crosses Earth’s path', 590, 150, { size: 26, bg: A('#0B1020', 0.86), border: P.coral, a: a1 });
            if (a2 > 0.01) H.pill(G.c, 'Earth arrives 9 days later', 590, 150, { size: 26, bg: A('#0B1020', 0.86), border: P.gold, a: a2 });
            cap('2012: the nine-day near-miss.', 960, 955, 46, u, 0.5);
        });
}

/* ═══════════════════════════ S79 — golden stream around the magnetosphere ═══════════════════════════ */
function flowY(x, y0, Rs) {
    const a = Math.abs(y0), s = y0 < 0 ? -1 : 1;
    let lo = Math.sqrt(Math.max(0, Rs * Rs - x * x)), hi = a + Rs * 1.2;
    for (let i = 0; i < 16; i++) {
        const m = (lo + hi) / 2, f = m - Rs * Rs * m / (x * x + m * m) - a;
        if (f > 0) hi = m; else lo = m;
    }
    return s * (lo + hi) / 2;
}
function shot79(lt) {
    frame(lt, { top: '#070b1c', mid: '#1a1048', bot: '#0b1f3c', bg: { seed: 79, nebA: 0.18, rcx: 1000, rcy: 540 }, cam: (u) => ({ x: lr(26, -26, u / 6.1), y: Math.sin(u * 0.4) * 10, zoom: 1.0 + u * 0.009, rot: 0 }) },
        (u) => {
            const c = G.c, ex = 1040, ey = 540, Rs = 330, k = pop(u, 0, 1.0), R = 118;
            H.glow(c, ex, ey, Rs * 1.9, P.sky, 0.2 * wordBoost());
            // shield bubble
            c.fillStyle = rad(ex, ey, Rs * 0.55, Rs * 1.08, [[0, A(P.sky, 0)], [0.7, A(P.sky, 0.07)], [0.93, A(P.sky, 0.28)], [1, A(P.sky, 0)]]);
            c.beginPath(); c.arc(ex, ey, Rs * 1.1, 0, TAU); c.fill();
            // dipole field loops inside
            c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
            [1.9, 2.5, 3.1].forEach((L, li) => {
                const lm = Math.acos(Math.sqrt(1 / L));
                [1, -1].forEach((sd) => {
                    c.beginPath();
                    for (let i = 0; i <= 40; i++) { const lam = -lm + 2 * lm * i / 40, rho = L * Math.cos(lam) ** 2, x = sd * rho * Math.cos(lam) * R * (1 + 0.03 * Math.sin(u * 2 + li)), y = -rho * Math.sin(lam) * R; i ? c.lineTo(ex + x, ey + y) : c.moveTo(ex + x, ey + y); }
                    c.strokeStyle = A(P.water, 0.38); c.lineWidth = 3; c.stroke();
                });
            });
            c.restore();
            earth(ex, ey, R * k, { rot: 120 + u * 10, tau: 0.25, night: 0.1, aurora: { lo: 60, hi: 70, k: 0.8, seed: 2, n: 70 } });
            // 2-tone shield rim: lit top-left, shadow bottom-right
            c.save(); c.lineCap = 'round';
            c.beginPath(); c.arc(ex, ey, Rs, PI * 0.82, PI * 1.55); c.strokeStyle = A('#ffffff', 0.85); c.lineWidth = 7; c.stroke();
            c.beginPath(); c.arc(ex, ey, Rs, PI * 1.55, PI * 2.6); c.strokeStyle = A(P.cyan, 0.7); c.lineWidth = 9; c.stroke();
            c.beginPath(); c.arc(ex, ey, Rs + 6, 0, TAU); c.strokeStyle = A(P.sky, 0.25 + 0.1 * Math.sin(u * 2.4)); c.lineWidth = 16; c.stroke();
            c.restore();
            // glancing impacts on dayside
            c.save(); c.globalCompositeOperation = 'lighter';
            for (let i = 0; i < 5; i++) {
                const ph = fr(u * 0.55 + i * 0.2), ang = PI + (H.hash(i + Math.floor(u * 0.55 + i * 0.2) * 5) - 0.5) * 1.8;
                H.glow(c, ex + Math.cos(ang) * Rs, ey + Math.sin(ang) * Rs, 60 * (1 - ph) + 14, P.gold, 0.6 * (1 - ph));
            }
            c.restore();
            // golden particle stream (potential flow around the shield)
            c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
            const N = 280;
            for (let i = 0; i < N; i++) {
                const h1 = H.hash(i * 1.3 + 7), h2 = H.hash(i * 2.9 + 1), h3 = H.hash(i * 4.1 + 3);
                const y0 = (h1 < 0.5 ? -1 : 1) * (10 + 640 * Math.pow(h2, 1.5)), sp = 0.07 + 0.05 * h3, s0 = fr(h3 * 9 + u * sp);
                const col = MIX(P.gold, P.peach, h2);
                c.beginPath();
                for (let j = 0; j < 6; j++) { const s = s0 - j * 0.006; if (s < 0) break; const x = lr(-1300, 1400, s); const y = flowY(x, y0, Rs); j ? c.lineTo(ex + x, ey + y) : c.moveTo(ex + x, ey + y); }
                c.strokeStyle = A(col, 0.55 * Math.sin(s0 * PI)); c.lineWidth = 2.6; c.stroke();
                const hx = lr(-1300, 1400, s0), hy = flowY(hx, y0, Rs);
                dot(ex + hx, ey + hy, 3.2, A('#FFF3C8', 0.9 * Math.sin(s0 * PI)));
            }
            c.restore();
        },
        (u) => { motes(u, 79, 40, P.gold, { vx: 60, vy: -4, a: 0.7 }); },
        (u) => {
            popPill('Solar wind', 250, 300, P.gold, u, 0.6, 26);
            popPill('Magnetosphere', 1040, 140, P.sky, u, 1.4, 28);
            cap('The Sun isn’t trying to destroy us.', 960, 955, 50, u, 0.5);
        });
}

/* ═══════════════════════════ S80 — city lights like fireflies ═══════════════════════════ */
let CITIES80 = null;
function cities80() {
    if (CITIES80) return CITIES80;
    const r = H.rng(80.8), pts = [], cl0 = [];
    for (let i = 0; i < 16; i++) cl0.push([r() * 2200 - 140, 640 + r() * 420, 60 + r() * 140]);
    for (let i = 0; i < 1100; i++) {
        const c0 = cl0[Math.floor(r() * cl0.length)], a = r() * TAU, d = Math.pow(r(), 0.7) * c0[2];
        pts.push({ x: c0[0] + Math.cos(a) * d * 1.5, y: c0[1] + Math.sin(a) * d * 0.7, s: 0.8 + r() * 2.2, f: 1.2 + r() * 3.6, p: r() * 60, c: r() });
    }
    CITIES80 = { pts, cl0 };
    return CITIES80;
}
function shot80(lt) {
    frame(lt, { top: '#04060f', mid: '#10113a', bot: '#1a0f3c', bg: { seed: 80, nebA: 0.24, neb: [P.violet, P.magenta, P.indigo, P.emerald], rings: false, stars: 280 }, cam: (u) => ({ x: lr(-10, 12, u / 6.1), y: lr(10, -14, u / 6.1), zoom: 1.0 + u * 0.01, rot: 0 }) },
        (u) => {
            const c = G.c, ecx = 960, ecy = 1750, ER = 1150, limb = (x) => ecy - Math.sqrt(Math.max(0, ER * ER - (x - ecx) ** 2));
            // aurora veil above the limb
            c.save(); c.globalCompositeOperation = 'lighter';
            for (let layer = 0; layer < 2; layer++) {
                for (let x = 40; x < W - 40; x += 14) {
                    const ly = limb(x), n = Math.sin(x * 0.006 + u * 0.7 + layer * 2) * 0.5 + 0.5, n2 = Math.sin(x * 0.017 - u * 1.1 + layer) * 0.5 + 0.5;
                    const hh = (190 + 210 * n) * (layer ? 0.7 : 1) * (0.8 + 0.2 * n2) * (1 + 0.15 * G.wp), b = (0.35 + 0.65 * n2 * n2) * (layer ? 0.6 : 1);
                    const lb = Math.max(ly, limb(x + 16)) + 6;
                    c.fillStyle = lin(0, ly - hh, 0, lb, [[0, A(P.magenta, 0)], [0.5, A(P.violet, 0.28 * b)], [0.82, A(P.emerald, 0.55 * b)], [1, A(P.water, 0.85 * b)]]);
                    c.fillRect(x, ly - hh, 16, lb - ly + hh);
                }
            }
            c.restore();
            // planet limb
            c.fillStyle = lin(0, 560, 0, 1080, [[0, '#101a52'], [0.25, '#0a1038'], [1, '#050824']]);
            c.beginPath(); c.arc(ecx, ecy, ER, 0, TAU); c.fill();
            c.save(); c.beginPath(); c.arc(ecx, ecy, ER, 0, TAU); c.clip();
            c.globalCompositeOperation = 'lighter';
            c.fillStyle = rad(ecx, ecy, ER - 90, ER, [[0, A(P.emerald, 0)], [0.7, A(P.cyan, 0.16)], [1, A(P.water, 0.5)]]); c.fillRect(0, 400, W, 700);
            c.globalCompositeOperation = 'source-over';
            // night-side clouds / dark landmasses (2-tone)
            for (let i = 0; i < 9; i++) {
                const bx = (((H.hash(i + 30) * 2400 - u * 5 * (1 + i * 0.1)) % 2400) + 2400) % 2400 - 240, by = 720 + H.hash(i + 50) * 320;
                fillP(H.ell(bx, by, 220 + 100 * H.hash(i), 50 + 30 * H.hash(i + 2), -0.1), A('#1a2a70', 0.55));
                fillP(H.ell(bx - 10, by - 8, 180 + 80 * H.hash(i), 36 + 20 * H.hash(i + 2), -0.1), A('#2a3f94', 0.35));
            }
            const cd = cities80();
            c.globalCompositeOperation = 'lighter';
            cd.cl0.forEach((q, i) => {
                const x = (((q[0] - u * 9) % 2200) + 2200) % 2200 - 140;
                H.glow(c, x, q[1], q[2] * 2, P.gold, 0.13 + 0.05 * Math.sin(u * 1.4 + i));
            });
            for (const p of cd.pts) {
                const px = (((p.x - u * (8 + (p.y - 640) * 0.04)) % 2200) + 2200) % 2200 - 140, py = p.y;
                if (Math.hypot(px - ecx, py - ecy) > ER - 4) continue;
                const f = Math.pow(0.5 + 0.5 * Math.sin(u * p.f + p.p), 2.2), b = 0.25 + 0.75 * f;
                const col = p.c < 0.6 ? P.gold : p.c < 0.85 ? P.peach : '#FFFFFF';
                dot(px, py, p.s * (0.8 + 0.5 * f), A(col, 0.85 * b));
                if (p.s > 2.3) H.glow(c, px, py, 16 + 10 * f, col, 0.35 * b);
            }
            c.restore();
            c.save(); c.lineCap = 'round'; c.beginPath(); c.arc(ecx, ecy, ER - 2, PI * 1.12, PI * 1.5);
            c.strokeStyle = A(P.foam, 0.4); c.lineWidth = 4; c.stroke(); c.restore();
        },
        (u) => { motes(u, 80, 64, P.gold, { vy: -30, vx: 10, a: 1 }); },
        (u) => {
            cap('The next Carrington-class storm', 150, 150, 54, u, 0.4, { align: 'left' });
            cap('will arrive — eventually.', 150, 215, 54, u, 0.9, { align: 'left', fill: P.gold });
            cap('We can’t predict the exact year.', 150, 282, 32, u, 2.6, { align: 'left', font: 'PoppinsM', fill: P.sky });
        });
}

/* ═══════════════════════════ S81 — pull back to the Solar System disk ═══════════════════════════ */
const PLANETS = [
    { rw: 360, col: '#C8C2B4', sh: '#7a7468', rr: 9, ph: 2.4, sp: 1.9 },
    { rw: 640, col: '#FFBC84', sh: '#C98550', rr: 14, ph: 4.2, sp: 1.2 },
    { rw: 920, col: '#3C8FE0', sh: '#14418A', rr: 17, ph: 0.6, sp: 1.0, earth: true },
    { rw: 1300, col: '#FF7A5C', sh: '#A8402C', rr: 12, ph: 5.3, sp: 0.8 },
    { rw: 1900, col: '#F5C58B', sh: '#B07A45', rr: 30, ph: 3.7, sp: 0.5 },
];
function shot81(lt) {
    frame(lt, { top: '#060a1a', mid: '#161458', bot: '#0b1830', bg: { seed: 81, nebA: 0.22, rings: false }, vig: 0.6 },
        (u) => {
            const c = G.c, uz = H.easeInOut(H.prog(u, 0.2, 5.4)), zoom = Math.exp(lr(Math.log(1), Math.log(0.26), uz)), tilt = lr(1, 0.5, uz);
            const cxs = 960, cys = 540;
            const pos = (p) => { const a = p.ph + u * p.sp * 0.03; return [p.rw * Math.cos(a), p.rw * Math.sin(a) * tilt]; };
            const ep = pos(PLANETS[2]), cam = [ep[0] * (1 - uz), ep[1] * (1 - uz)];
            const S = (x, y) => [cxs + (x - cam[0]) * zoom, cys + (y - cam[1]) * zoom];
            const sun = S(0, 0);
            // heliospheric disk glow
            c.save(); c.translate(sun[0], sun[1]); c.scale(1, tilt);
            c.fillStyle = rad(0, 0, 0, 2200 * zoom, [[0, A(P.gold, 0.38)], [0.22, A(P.coral, 0.14)], [0.7, A(P.indigo, 0.12)], [1, A(P.indigo, 0)]]);
            c.beginPath(); c.arc(0, 0, 2200 * zoom, 0, TAU); c.fill(); c.restore();
            // pull-back speed streaks
            const sa = Math.sin(PI * H.prog(u, 0.2, 5.4)) * 0.22;
            c.save(); c.globalCompositeOperation = 'lighter';
            for (let i = 0; i < 28; i++) { const a = i / 28 * TAU + H.hash(i) * 0.2, d0 = 300 + 500 * fr(H.hash(i + 4) + u * 0.4), d1 = d0 + 120 + 160 * H.hash(i + 9); seg(cxs + Math.cos(a) * d0, cys + Math.sin(a) * d0 * 0.6, cxs + Math.cos(a) * d1, cys + Math.sin(a) * d1 * 0.6, A(P.sky, sa * H.hash(i + 2)), 2.5); }
            c.restore();
            PLANETS.forEach((p, i) => H.drawOrbit(c, sun[0], sun[1], p.rw * zoom, p.rw * zoom * tilt, p.earth ? P.sky : P.lav, p.earth ? 0.7 : 0.35, p.earth ? 3 : 2, p.earth ? null : [6, 10]));
            // asteroid belt
            c.fillStyle = A(P.peach, 0.5); c.beginPath();
            for (let i = 0; i < 160; i++) {
                const a = H.hash(i + 200) * TAU + u * 0.01, rw = 1480 + H.hash(i + 300) * 200, q = S(rw * Math.cos(a), rw * Math.sin(a) * tilt);
                c.rect(q[0], q[1], 2.5, 2.5);
            }
            c.fill();
            // sun
            const sr = lr(20, 56, cl(uz * 1.4));
            H.drawSun(c, sun[0], sun[1], sr, u, 0.9 * wordBoost());
            // planets (back to front)
            PLANETS.forEach((p, i) => {
                const q = pos(p), s = S(q[0], q[1]);
                if (p.earth) {
                    const rE = lr(215, 17, H.easeInOut(H.prog(u, 0.0, 5.4)));
                    earth(s[0], s[1], rE, { rot: 40 + u * 14, tau: 0.35, night: 0.2, cities: rE > 60 ? 0.6 : 0, aurora: rE > 60 ? { lo: 60, hi: 70, k: 0.7, seed: 4, n: 70 } : null });
                    if (rE < 60) { const pr = fr(u * 0.7); c.beginPath(); c.arc(s[0], s[1], 24 + pr * 26, 0, TAU); c.strokeStyle = A(P.sky, (1 - pr) * 0.8); c.lineWidth = 3; c.stroke(); }
                } else {
                    const rr = p.rr * (0.6 + 0.4 * uz);
                    shp(H.ell(s[0], s[1], rr, rr, 0), p.col, { sh: p.sh, rim: '#ffffff', d: Math.max(2, rr * 0.25) });
                    if (i === 4) { c.beginPath(); c.ellipse(s[0], s[1], rr * 1.8, rr * 0.45, -0.25, 0, TAU); c.strokeStyle = A('#F8E6C0', 0.5); c.lineWidth = 3; c.stroke(); }
                }
            });
            // labels
            const ea = S(ep[0], ep[1]), la = H.prog(u, 3.9, 4.6);
            if (la > 0) {
                c.save(); c.globalAlpha = 1;
                H.arrow(c, ea[0] - 30, ea[1] - 6, sun[0] + 64, sun[1] + 10, P.gold, 3.5, la * 0.8);
                c.restore();
                H.pill(c, '150 million km', cl((ea[0] + sun[0]) / 2, 330, 1590), cl((ea[1] + sun[1]) / 2 - 56, 160, 900), { size: 22, bg: A('#0B1020', 0.86), border: P.gold, a: la });
                H.pill(c, 'Sun', cl(sun[0], 220, 1700), cl(sun[1] - 96, 130, 900), { size: 22, bg: A('#0B1020', 0.86), border: P.gold, a: la });
                H.pill(c, 'Earth', cl(ea[0] + 20, 220, 1700), cl(ea[1] + 70, 130, 940), { size: 22, bg: A('#0B1020', 0.86), border: P.sky, a: la });
            }
        },
        (u) => { motes(u, 81, 44, P.sky, { vy: -10, vx: 6, a: 0.7 }); },
        (u) => {
            cap('We can’t move our planet out of the way.', 960, 970, 46, u, 0.9);
        });
}

/* ═══════════════════════════ S82 — the Sun: boiling, twisting, exhaling ═══════════════════════════ */
function iconCircle(x, y, kind, col, sh, u) {
    const c = G.c;
    shp(H.ell(x, y, 54, 54, 0), col, { sh, rim: '#FFF1C9', d: 7 });
    c.save(); c.beginPath(); c.arc(x, y, 52, 0, TAU); c.clip();
    if (kind === 0) for (let i = 0; i < 6; i++) { const q = fr(u * 0.45 + H.hash(i + 4)); dot(x + (H.hash(i) - 0.5) * 70, y + 50 - q * 100, 5 + 9 * H.hash(i + 8) * Math.sin(q * PI), A('#FFF6D8', 0.85)); }
    else if (kind === 1) for (let s = -44; s <= 44; s += 5) { const a = s * 0.13 + u * 3; dot(x + 26 * Math.sin(a), y + s, 3.2, A('#FFF6D8', 0.55 + 0.4 * Math.cos(a))); dot(x + 26 * Math.sin(a + PI), y + s, 3.2, A('#FFD349', 0.55 - 0.4 * Math.cos(a))); }
    else for (let k = 0; k < 3; k++) { const q = fr(u * 0.7 + k / 3); c.beginPath(); c.arc(x - 30, y, 8 + q * 70, -0.9, 0.9); c.strokeStyle = A('#FFF6D8', (1 - q) * 0.9); c.lineWidth = 4; c.stroke(); }
    c.restore();
}
function shot82(lt) {
    frame(lt, { top: '#12091f', mid: '#3a1048', bot: '#1a0f3c', bg: { seed: 82, nebA: 0.26, neb: [P.coral, P.violet, P.amber, P.magenta], rings: false }, cam: (u) => ({ x: lr(20, -16, u / 6.1), y: Math.sin(u * 0.5) * 10, zoom: 1.0 + u * 0.012, rot: 0 }) },
        (u) => {
            const c = G.c, sx = 690, sy = 540, pulse = 1 + 0.035 * Math.sin(u * 2.2) + 0.03 * G.wp, r = 220 * pulse * (0.75 + 0.25 * pop(u, 0, 1.0));
            rays(sx, sy, u, P.gold, 10, 0.08);
            // exhaled energy waves
            for (let i = 0; i < 5; i++) {
                const q = fr(u * 0.22 + i / 5), rr = r * (1.1 + q * 3.6);
                c.beginPath(); c.arc(sx, sy, rr, 0, TAU); c.strokeStyle = A(MIX(P.gold, P.coral, q), Math.pow(1 - q, 1.5) * 0.4); c.lineWidth = 3 + 6 * (1 - q); c.stroke();
            }
            H.glow(c, sx, sy, r * 3.2, P.coral, 0.35 * wordBoost());
            // twisting coronal loops
            c.save(); c.lineCap = 'round';
            for (let i = 0; i < 9; i++) {
                const a = i * TAU / 9 + u * 0.07, span = 0.34 + 0.08 * Math.sin(u + i), h = 1.5 + 0.28 * Math.sin(u * 1.2 + i * 1.3);
                const p0 = [sx + Math.cos(a) * r * 0.98, sy + Math.sin(a) * r * 0.98], p3 = [sx + Math.cos(a + span) * r * 0.98, sy + Math.sin(a + span) * r * 0.98];
                const p1 = [sx + Math.cos(a + span * 0.1) * r * h, sy + Math.sin(a + span * 0.1) * r * h], p2 = [sx + Math.cos(a + span * 0.9) * r * h, sy + Math.sin(a + span * 0.9) * r * h];
                c.beginPath(); c.moveTo(p0[0], p0[1]); c.bezierCurveTo(p1[0], p1[1], p2[0], p2[1], p3[0], p3[1]);
                c.strokeStyle = A(P.coral, 0.35); c.lineWidth = 12; c.stroke(); c.strokeStyle = A(P.peach, 0.85); c.lineWidth = 4; c.stroke();
                H.drawBezierFlow(c, p0[0], p0[1], p1[0], p1[1], p2[0], p2[1], p3[0], p3[1], u + i, P.gold, 6, 4, 0.28);
            }
            c.restore();
            H.drawSun(c, sx, sy, r, u, 1.0 * wordBoost());
            // boiling granules
            c.save(); c.beginPath(); c.arc(sx, sy, r, 0, TAU); c.clip();
            for (let i = 0; i < 26; i++) {
                const a = H.hash(i) * TAU, d = Math.sqrt(H.hash(i + 40)) * r * 0.9, gx = sx + Math.cos(a + u * 0.05) * d, gy = sy + Math.sin(a + u * 0.05) * d, q = 0.5 + 0.5 * Math.sin(u * 1.6 + i * 2.1);
                dot(gx, gy, r * (0.05 + 0.05 * q), A('#FFF3B0', 0.15 + 0.25 * q));
            }
            c.restore();
            // word list
            const items = [['Boiling', 'plasma churns below', P.coral, '#A92A44', 0.8], ['Twisting', 'magnetic fields knot', P.amber, '#A15C06', 1.9], ['Exhaling', 'energy pours outward', P.gold, '#B5851A', 3.0]];
            items.forEach((it, i) => {
                const k = pop(u, it[4], 0.8), y = 345 + i * 190;
                if (k <= 0.02) return;
                c.save(); c.translate(1330, y); c.scale(k, k); c.translate(-1330, -y);
                iconCircle(1330, y, i, it[2], it[3], u);
                T(it[0], 1410, y - 18, 56, 'PoppinsB', P.foam, { align: 'left', stroke: 'rgba(15,6,30,0.8)', sw: 9 });
                T(it[1], 1412, y + 34, 26, 'PoppinsR', P.peach, { align: 'left' });
                c.restore();
            });
        },
        (u) => { motes(u, 82, 56, P.gold, { vy: -20, vx: 16 }); },
        (u) => {
            cap('It’s simply a star doing what stars do.', 690, 140, 40, u, 0.3);
            popPill('Simply physics.', 960, 960, P.gold, u, 4.2, 38);
        });
}

/* ═══════════════════════════ S83 — the question ═══════════════════════════ */
function shot83(lt) {
    frame(lt, { top: '#080b1c', mid: '#141650', bot: '#0B1020', bg: { seed: 83, nebA: 0.16, neb: [P.indigo, P.violet, P.indigo, P.cyan], stars: 200, rings: false }, vig: 0.65, cam: (u) => ({ x: lr(-8, 8, u / 6.1), y: 0, zoom: 1.0 + u * 0.008, rot: 0 }) },
        (u) => {
            const c = G.c, by = 905, sx = 190, ex = 1730, bx = 1500;
            c.save();
            c.globalAlpha = 1;
            c.beginPath(); c.moveTo(sx + 50, by); c.lineTo(ex - 50, by); c.strokeStyle = A(P.sky, 0.2); c.lineWidth = 2.5; c.setLineDash([4, 14]); c.stroke(); c.setLineDash([]);
            const pk = fin(u, 0.2, 1.0);
            H.drawSun(c, sx, by, 30 * pk, u, 0.8);
            earth(ex, by, 34 * pk, { rot: u * 20, tau: 0.3, aurora: { lo: 62, hi: 70, k: 0.6, seed: 9, n: 50 } });
            // beacon flashes
            for (let i = 0; i < 3; i++) { const q = fr(u * 0.6 + i / 3); c.beginPath(); c.arc(bx, by, 10 + q * 90, 0, TAU); c.strokeStyle = A(P.water, (1 - q) * 0.75); c.lineWidth = 3.5; c.stroke(); }
            const fl = Math.pow(0.5 + 0.5 * Math.sin(u * TAU * 0.6), 6);
            H.glow(c, bx, by, 70, P.water, 0.4 + 0.6 * fl);
            shp(H.ell(bx, by, 12, 12, 0), '#E5FFFA', { sh: P.cyan, rim: '#ffffff', d: 3 });
            // warning pulse travelling from the Sun toward the beacon
            H.drawBezierFlow(c, sx + 40, by, sx + 400, by - 60, bx - 400, by + 60, bx - 14, by, u, P.gold, 6, 3.4, 0.2);
            c.restore();
        },
        (u) => { motes(u, 83, 30, P.lav, { vy: -8, vx: 6, a: 0.6 }); },
        (u) => {
            const a1 = fin(u, 0.5, 1.1), a2 = fin(u, 2.7, 1.1);
            T('The next storm is coming.', 960, 420 + (1 - a1) * 26, 86, 'PoppinsB', P.foam, { a: a1, stroke: 'rgba(5,8,20,0.6)', sw: 10 });
            T('Will we listen?', 960, 570 + (1 - a2) * 26, 108, 'PoppinsB', P.gold, { a: a2, stroke: 'rgba(5,8,20,0.6)', sw: 10 });
            const lw = 380 * H.easeOut(H.prog(u, 3.6, 4.6));
            seg(960 - lw / 2, 660, 960 + lw / 2, 660, A(P.gold, 0.85), 5);
            H.glow(G.c, 960, 520, 700, P.indigo, 0.18 * a2);
            popPill('Warning beacon · 1.5 million km away', 1480, 810, P.water, u, 1.4, 22);
        });
}

/* ═══════════════════════════ S84 — sign-off ═══════════════════════════ */
function shot84(lt) {
    const settle = H.easeOut(H.prog(lt, 0.0, 5.4));
    frame(lt, { top: '#0B1020', mid: MIX('#2b1a58', '#1a2260', settle), bot: '#0B1020', bg: { seed: 84, nebA: 0.14 + 0.1 * (1 - settle), neb: [P.indigo, P.violet, P.indigo, P.indigo], stars: 230, rings: false }, vig: 0.7, cam: (u) => ({ x: Math.sin(u * 0.3) * 8, y: 0, zoom: 1.0 + 0.012 * (1 - H.easeOut(H.prog(u, 0, 5.4))) + u * 0.002, rot: 0 }) },
        (u) => {
            const c = G.c, cx = 960, cy = 480, st = settle, col = MIX(P.gold, P.indigo, Math.min(1, st * 1.1));
            H.glow(c, cx, cy, lr(980, 520, st), col, lr(0.55, 0.3, st) * (1 + 0.08 * Math.sin(u * 1.4)));
            H.glow(c, cx, cy, lr(520, 300, st), MIX(P.peach, P.sky, st), lr(0.4, 0.14, st));
            for (let i = 0; i < 4; i++) {
                const q = fr(u * 0.1 + i / 4), rr = lr(80, 640, q) * lr(1.15, 1, st);
                c.beginPath(); c.arc(cx, cy, rr, 0, TAU); c.strokeStyle = A(col, (1 - q) * 0.22); c.lineWidth = 3; c.stroke();
            }
            // tiny emblem: planet + orbit
            const ek = pop(u, 0.2, 1.0), ey = 330, a = u * 0.9;
            H.drawOrbit(c, cx, ey, 74 * ek, 26 * ek, P.sky, 0.6, 2.5);
            H.glow(c, cx, ey, 60 * ek, P.gold, 0.5);
            shp(H.ell(cx, ey, 24 * ek, 24 * ek, 0), P.gold, { sh: P.amber, rim: '#FFF6C2', d: 4 });
            dot(cx + Math.cos(a) * 74 * ek, ey + Math.sin(a) * 26 * ek, 8 * ek, P.sky);
        },
        (u) => { motes(u, 84, 36, P.lav, { vy: -6, vx: 4, a: 0.6 * (1 - 0.4 * settle) }); },
        (u) => {
            const k = pop(u, 0.5, 1.0), a = fin(u, 0.5, 1.0);
            if (k > 0.01) { const c = G.c; c.save(); c.translate(960, 500); c.scale(lr(1.04, 1, settle) * (0.9 + 0.1 * k), lr(1.04, 1, settle) * (0.9 + 0.1 * k)); H.glow(c, 0, 0, 380, P.gold, 0.12 * (1 - settle) * a); T('@Lessplained', 0, 0, 124, 'PoppinsB', P.foam, { a, stroke: 'rgba(11,16,32,0.5)', sw: 10 }); c.restore(); }
            T('Thanks for watching', 960, 610, 40, 'PoppinsM', P.sky, { a: fin(u, 1.6, 1.0) });
            T('The sky we built under', 960, 672, 26, 'PoppinsR', P.lav, { a: fin(u, 2.6, 1.0) * 0.9 });
        });
}

/* ═══════════════════════════ timeline / transitions ═══════════════════════════ */
const SHOTS = [shot73, shot74, shot75, shot76, shot77, shot78, shot79, shot80, shot81, shot82, shot83, shot84];
const XFADE = 0.4;

export function draw(ctx, state) {
    H = state.helpers; P = state.palette || H.COL;
    const dur = state.dur || 68.56, ct = cl(state.chapterT, 0, dur), sd = dur / 12;
    G = { c: ctx, t: state.t, ct, wp: wordPulse(state) };
    const c = ctx;
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.lineCap = 'butt'; c.setLineDash([]);
    const b = Math.min(11, Math.floor(ct / sd));
    const start = (k) => (k === 0 ? 0 : k * sd - XFADE);
    const inX = b < 11 && ct > (b + 1) * sd - XFADE;
    const u = inX ? cl((ct - ((b + 1) * sd - XFADE)) / XFADE) : 0, e = H.easeInOut(u);

    c.save();
    if (inX) { const z = 1 + 0.06 * e * e; c.translate(W / 2, HH / 2); c.scale(z, z); c.translate(-W / 2, -HH / 2); }
    SHOTS[b](ct - start(b));
    c.restore();

    if (inX) {
        const k = b + 1, ix = W * (0.3 + 0.4 * H.hash(k * 3.7)), iy = HH * (0.35 + 0.3 * H.hash(k * 5.3)), rr = e * 1500;
        c.save();
        c.beginPath(); c.arc(ix, iy, Math.max(0.1, rr), 0, TAU); c.clip();
        const z = 1.07 - 0.07 * e;
        c.translate(ix, iy); c.scale(z, z); c.translate(-ix, -iy);
        SHOTS[k](ct - start(k));
        c.restore();
        c.save();
        c.globalCompositeOperation = 'lighter';
        c.beginPath(); c.arc(ix, iy, Math.max(0.1, rr), 0, TAU);
        c.strokeStyle = A(P.foam, (1 - e) * 0.8); c.lineWidth = 3 + 16 * (1 - e); c.stroke();
        c.strokeStyle = A(P.sky, (1 - e) * 0.35); c.lineWidth = 40 * (1 - e); c.stroke();
        c.restore();
    }
    // chapter intro settle
    if (ct < 0.3) { c.fillStyle = A(P.bg_deep, 1 - ct / 0.3); c.fillRect(0, 0, W, HH); }
    c.restore();
}
