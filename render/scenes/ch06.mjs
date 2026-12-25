// ═══════════════════════════════════════════════════════════════════════════
//  @Lessplained · Ep03 · CH06 — "Forty-Five Minutes"
//  Deterministic 1920×1080 / 30fps scene module. Every pixel is a pure function of
//  state.t / state.chapterT. Only state.helpers, state.palette and Canvas2D are used.
// ═══════════════════════════════════════════════════════════════════════════
export const chapter = 'ch06';

const SW = 1920, SH = 1080, TAU = Math.PI * 2;
let H = null;      // helpers (assigned per frame from state)
let P = null;      // palette
let WORDS = [];    // narration words, normalised to chapter time

// ───────────────────────── tiny pure math ─────────────────────────
const cl = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const lerp = (a, b, k) => a + (b - a) * k;
const sm = (x) => { x = cl(x); return x * x * (3 - 2 * x); };
const prog = (t, a, b) => cl((t - a) / (b - a));
const eio = (x) => { x = cl(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const fr = (x) => x - Math.floor(x);
const rgba = (c, a) => H.rgba(c, cl(a));
const mixc = (a, b, k) => H.mix(a, b, cl(k));
const fade = (lt, t0, d = 0.5) => sm(prog(lt, t0, t0 + d));
// staggered spring entrance (0 → ~1 with a little overshoot)
const spr = (lt, t0, d = 0.8) => { const x = prog(lt, t0, t0 + d); return x <= 0 ? 0 : cl(H.spring(x, 6, 9), 0, 1.25); };

// ───────────────────────── path factories (callbacks for H.shape) ─────────────────────────
const circ = (x, y, r) => (c) => { c.arc(x, y, Math.max(0.01, r), 0, TAU); };
const pp = (pts) => (c) => { c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]); c.closePath(); };
const sp = (pts) => (c) => {
    const n = pts.length;
    const m = (i) => [(pts[i][0] + pts[(i + 1) % n][0]) / 2, (pts[i][1] + pts[(i + 1) % n][1]) / 2];
    const s = m(n - 1);
    c.moveTo(s[0], s[1]);
    for (let i = 0; i < n; i++) { const e = m(i); c.quadraticCurveTo(pts[i][0], pts[i][1], e[0], e[1]); }
    c.closePath();
};
const fillP = (ctx, p, col) => { ctx.beginPath(); p(ctx); ctx.fillStyle = col; ctx.fill(); };
const strokeP = (ctx, p, col, lw, dash) => {
    ctx.save(); ctx.beginPath(); p(ctx); ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    if (dash) ctx.setLineDash(dash);
    ctx.stroke(); ctx.restore();
};
const shp = (ctx, p, base, o) => H.shape(ctx, p, base, o || {});
const line = (ctx, x0, y0, x1, y1, col, lw, dash) => {
    ctx.save(); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.lineCap = 'round';
    if (dash) ctx.setLineDash(dash);
    ctx.stroke(); ctx.restore();
};
const LGR = (ctx, x0, y0, x1, y1, stops) => { const g = ctx.createLinearGradient(x0, y0, x1, y1); for (const s of stops) g.addColorStop(s[0], s[1]); return g; };
const RGR = (ctx, x, y, r0, r1, stops) => { const g = ctx.createRadialGradient(x, y, r0, x, y, r1); for (const s of stops) g.addColorStop(s[0], s[1]); return g; };
const additive = (ctx, fn) => { ctx.save(); ctx.globalCompositeOperation = 'lighter'; fn(); ctx.restore(); };
const dot = (ctx, x, y, r, col) => { ctx.beginPath(); ctx.arc(x, y, Math.max(0.01, r), 0, TAU); ctx.fillStyle = col; ctx.fill(); };
const bez = (u, a, b, c, d) => { const v = 1 - u; return v * v * v * a + 3 * v * v * u * b + 3 * v * u * u * c + u * u * u * d; };

function sparkle(ctx, x, y, r, col, a, rot = 0) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
    ctx.beginPath();
    ctx.moveTo(0, -r); ctx.quadraticCurveTo(0, 0, r, 0); ctx.quadraticCurveTo(0, 0, 0, r); ctx.quadraticCurveTo(0, 0, -r, 0); ctx.quadraticCurveTo(0, 0, 0, -r);
    ctx.fillStyle = rgba(col, a); ctx.fill(); ctx.restore();
}

// ───────────────────────── narration beats ─────────────────────────
function prepWords(state) {
    const ws = Array.isArray(state.words) ? state.words : [];
    const raw = [];
    for (const w of ws) {
        if (!w) continue;
        const s = [w.start, w.s, w.t0, w.begin, w.from].find((v) => typeof v === 'number');
        const tx = [w.word, w.text, w.w, w.token].find((v) => typeof v === 'string');
        if (typeof s === 'number' && typeof tx === 'string') raw.push({ s, txt: tx.toLowerCase() });
    }
    let mx = 0;
    for (const r of raw) if (r.s > mx) mx = r.s;
    const off = mx > state.dur + 5 ? state.t - state.chapterT : 0;
    WORDS = raw.map((r) => ({ s: r.s - off, txt: r.txt }));
}
// 0..1 pulse that spikes when a matching word is spoken and decays
function beat(re, now) {
    let v = 0;
    for (const w of WORDS) {
        if (!re.test(w.txt)) continue;
        const d = now - w.s;
        if (d >= 0 && d < 1.2) v = Math.max(v, Math.exp(-d * 3.5));
    }
    return v;
}

// ───────────────────────── typography / UI ─────────────────────────
function T(ctx, s, x, y, size, fill, o) {
    H.text(ctx, s, x, y, Object.assign({ size, font: 'PoppinsB', align: 'center', base: 'middle', fill, a: 1 }, o || {}));
}
function chip(ctx, s, x, y, o = {}) {
    const size = o.size || 24, font = o.font || 'PoppinsM', padX = o.padX ?? 18, padY = o.padY ?? 10, a = o.a ?? 1, k = o.k ?? 1;
    if (a <= 0.01 || k <= 0.01) return;
    const dotW = o.dot ? size * 0.9 : 0;
    const w = H.measure(ctx, s, size, font) + padX * 2 + dotW, h = size + padY * 2;
    let cx = x, cy = y;
    if (o.anchor === 'l') cx = x + w / 2; else if (o.anchor === 'r') cx = x - w / 2;
    if (o.clamp !== false) { cx = cl(cx, 96 + w / 2, 1824 - w / 2); cy = cl(cy, 72 + h / 2, 1008 - h / 2); }
    const bg = o.bg || P.slate, bd = o.border || P.sky;
    ctx.save(); ctx.translate(cx, cy); ctx.scale(k, k);
    if (o.glow) H.glow(ctx, 0, 0, w * 0.75, bd, 0.28 * a);
    ctx.beginPath(); H.rrect(-w / 2, -h / 2, w, h, h / 2)(ctx);
    ctx.fillStyle = rgba(bg, 0.9 * a); ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = rgba(bd, 0.95 * a); ctx.stroke();
    if (o.dot) dot(ctx, -w / 2 + padX + dotW * 0.25, 0, size * 0.2, rgba(o.dot, a));
    H.text(ctx, s, dotW * 0.5, 1, { size, font, align: 'center', base: 'middle', fill: o.fill || P.foam, a });
    ctx.restore();
    return { w, h, cx, cy };
}
// letter-by-letter spring rise
function kinetic(ctx, s, cx, cy, size, lt, t0, o = {}) {
    const font = o.font || 'PoppinsB', stag = o.stag ?? 0.035, fill = o.fill || P.foam;
    const w = H.measure(ctx, s, size, font);
    for (let i = 0; i < s.length; i++) {
        const ch = s[i];
        if (ch === ' ') continue;
        const k = spr(lt, t0 + i * stag, 0.7);
        if (k < 0.01) continue;
        const pre = H.measure(ctx, s.slice(0, i), size, font);
        H.text(ctx, ch, cx - w / 2 + pre, cy + (1 - cl(k, 0, 1)) * 46, { size, font, align: 'left', base: 'middle', fill, a: cl(k * 1.6, 0, 1), stroke: o.stroke, sw: o.sw });
    }
    return w;
}
function lowerThird(ctx, S, tag, title, sub, col) { S.lower = [tag, title, sub, col]; }
function drawLower(ctx, S, tag, title, sub, col) {
    const k = spr(S.lt, 0.45, 0.8), out = 1 - sm(prog(S.lt, S.d - 0.6, S.d - 0.2));
    const a = cl(k, 0, 1) * out;
    if (a < 0.01) return;
    const dx = (1 - cl(k, 0, 1)) * -70;
    ctx.save(); ctx.translate(dx, 0);
    ctx.beginPath(); H.rrect(96, 918, 7, 82, 3.5)(ctx); ctx.fillStyle = rgba(col, a); ctx.fill();
    H.text(ctx, tag, 120, 925, { size: 17, font: 'PoppinsM', align: 'left', base: 'middle', fill: col, a: a * 0.95 });
    H.text(ctx, title, 120, 958, { size: 38, font: 'PoppinsB', align: 'left', base: 'middle', fill: P.foam, a });
    H.text(ctx, sub, 120, 991, { size: 21, font: 'PoppinsR', align: 'left', base: 'middle', fill: P.sky, a: a * 0.9 });
    ctx.restore();
}

// ───────────────────────── camera + backdrop + foreground FX ─────────────────────────
function camOf(S, o = {}) {
    const k = 0.65 * S.u + 0.35 * sm(S.u);
    const g = (a, d) => (a ? lerp(a[0], a[1], k) : d);
    return {
        x: g(o.x, 0) + Math.sin(S.t * 0.45) * 7,
        y: g(o.y, 0) + Math.cos(S.t * 0.37) * 5,
        zoom: g(o.z, 1) * (1 + 0.006 * Math.sin(S.t * 0.8)) * S.tz,
        rot: g(o.r, 0) + Math.sin(S.t * 0.3) * 0.0025,
    };
}
function backdrop(ctx, S, cm, o) {
    H.cosmosBg(ctx, SW, SH, o.top, o.mid, o.bot);
    ctx.save();
    H.applyCamera(ctx, SW, SH, { x: cm.x * 0.25, y: cm.y * 0.25, zoom: 1.08 + (cm.zoom - 1) * 0.4, rot: cm.rot * 0.3 });
    for (const n of o.neb || []) {
        const bx = n[0] + Math.sin(S.t * 0.2 + n[0] * 0.01) * 34, by = n[1] + Math.cos(S.t * 0.17 + n[1] * 0.01) * 24;
        H.glow(ctx, bx, by, n[2], n[3], n[4] * (0.85 + 0.15 * Math.sin(S.t * 0.6 + n[0])));
    }
    H.starfield(ctx, SW, SH, S.T, { count: o.stars || 150, seed: o.seed || 3, driftX: o.dx ?? 5, driftY: o.dy ?? 0, a: o.sa ?? 1 });
    if (o.rings !== false) {
        for (let i = 0; i < 3; i++) {
            ctx.save(); ctx.translate(o.rx ?? 960, o.ry ?? 540); ctx.rotate(S.T * 0.012 * (i + 1) * (i % 2 ? -1 : 1) + i);
            H.drawOrbit(ctx, 0, 0, 520 + i * 280, 200 + i * 110, o.ringCol || P.indigo, 0.26 - i * 0.06, 2, [6, 16]);
            ctx.restore();
        }
    }
    ctx.restore();
}
function motes(ctx, S, o = {}) {
    const r = H.rng(o.seed || 11), n = o.n || 40, col = o.col || P.sky;
    for (let i = 0; i < n; i++) {
        const x0 = r(), y0 = r(), s0 = r(), p0 = r();
        const x = (((x0 * SW + S.T * (o.vx ?? 12) * (0.5 + s0)) % SW) + SW) % SW;
        const y = (((y0 * SH + S.T * (o.vy ?? -16) * (0.5 + s0)) % SH) + SH) % SH;
        const tw = 0.5 + 0.5 * Math.sin(S.T * (1 + 2 * p0) + p0 * TAU);
        const rad = (o.size || 3) * (0.4 + s0 * 1.2);
        H.glow(ctx, x, y, rad * 5, col, (o.a ?? 0.4) * tw * 0.5);
        dot(ctx, x, y, rad, rgba(col, (o.a ?? 0.5) * (0.4 + 0.6 * tw)));
    }
}
function bokeh(ctx, S, seed, col, n = 6, a = 0.07) {
    const r = H.rng(seed);
    for (let i = 0; i < n; i++) {
        const x0 = r(), y0 = r(), s0 = r(), p0 = r();
        const edge = x0 < 0.5 ? x0 * 0.4 : 0.6 + x0 * 0.4;
        const x = edge * SW + Math.sin(S.T * 0.2 + p0 * 6) * 60 - S.u * 40 * (0.5 + s0);
        const y = y0 * SH + Math.cos(S.T * 0.17 + p0 * 6) * 40;
        const rad = 90 + s0 * 150;
        ctx.beginPath(); ctx.arc(x, y, rad, 0, TAU);
        ctx.fillStyle = rgba(col, a * (0.7 + 0.3 * Math.sin(S.T * 0.5 + p0 * 9)));
        ctx.fill();
    }
}
function rays(ctx, x, y, len, n, rot, col, a, spread = 0.05) {
    additive(ctx, () => {
        for (let i = 0; i < n; i++) {
            const ang = rot + (i / n) * TAU, w = spread * (0.6 + 0.8 * H.hash(i * 3.7));
            const x1 = x + Math.cos(ang) * len, y1 = y + Math.sin(ang) * len;
            ctx.beginPath(); ctx.moveTo(x, y);
            ctx.lineTo(x1 + Math.cos(ang + 1.57) * len * w, y1 + Math.sin(ang + 1.57) * len * w);
            ctx.lineTo(x1 - Math.cos(ang + 1.57) * len * w, y1 - Math.sin(ang + 1.57) * len * w);
            ctx.closePath();
            ctx.fillStyle = LGR(ctx, x, y, x1, y1, [[0, rgba(col, a)], [1, rgba(col, 0)]]);
            ctx.fill();
        }
    });
}
function finish(ctx, S, vig = 0.55) {
    H.vignette(ctx, SW, SH, vig);
}

// ───────────────────────── stylised sentinel spacecraft ─────────────────────────
// kind: 'dscovr' (gold bus, twin indigo wings, steerable dish) | 'ace' (octagon bus, 4 spinning paddles)
function drawSat(ctx, x, y, s, rot, kind, t, dishAng) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s);
    if (kind === 'dscovr') {
        for (const sd of [-1, 1]) {
            ctx.save(); ctx.translate(sd * 98, 0);
            shp(ctx, H.rrect(-60, -34, 120, 68, 6), P.indigo);
            ctx.strokeStyle = rgba(P.sky, 0.38); ctx.lineWidth = 1.8; ctx.beginPath();
            for (let i = 1; i < 4; i++) { ctx.moveTo(-60 + i * 30, -34); ctx.lineTo(-60 + i * 30, 34); }
            ctx.moveTo(-60, 0); ctx.lineTo(60, 0); ctx.stroke();
            // glint sweeping across the wing
            const gx = -60 + fr(t * 0.3 + (sd > 0 ? 0.4 : 0)) * 150 - 15;
            ctx.save(); ctx.beginPath(); H.rrect(-60, -34, 120, 68, 6)(ctx); ctx.clip();
            ctx.fillStyle = rgba(P.foam, 0.22); ctx.beginPath(); ctx.moveTo(gx, 34); ctx.lineTo(gx + 14, 34); ctx.lineTo(gx + 34, -34); ctx.lineTo(gx + 20, -34); ctx.closePath(); ctx.fill();
            ctx.restore(); ctx.restore();
        }
        shp(ctx, H.rrect(-42, -7, 84, 14, 5), P.slate);
        // dish boom + dish
        shp(ctx, H.rrect(-5, -76, 10, 44, 4), P.lav);
        ctx.save(); ctx.translate(0, -76); ctx.rotate(dishAng || 0);
        shp(ctx, H.ell(0, 4, 46, 16), P.foam);
        fillP(ctx, H.ell(0, 1, 36, 9), rgba(P.cyan, 0.38));
        shp(ctx, H.rrect(-2.5, -26, 5, 30, 2), P.slate);
        dot(ctx, 0, -28, 5 + Math.sin(t * 6) * 1.2, P.sky);
        H.glow(ctx, 0, -28, 24, P.sky, 0.5);
        ctx.restore();
        shp(ctx, H.rrect(-38, -40, 76, 80, 14), P.gold);
        fillP(ctx, H.rrect(-38, 6, 76, 14, 0), rgba(P.amber, 0.55));
        shp(ctx, circ(0, -12, 13), P.slate);
        dot(ctx, 0, -12, 7, rgba(P.sky, 0.8 + 0.2 * Math.sin(t * 3)));
        dot(ctx, -3, -15, 2.6, rgba(P.foam, 0.9));
        dot(ctx, -22, 28, 3.4, rgba(P.coral, 0.6 + 0.4 * Math.sin(t * 5)));
    } else {
        const spin = t * 0.9;
        for (let k = 0; k < 4; k++) {
            ctx.save(); ctx.rotate(spin + k * TAU / 4 + TAU / 8);
            shp(ctx, H.rrect(34, -17, 86, 34, 5), P.cyan);
            ctx.strokeStyle = rgba(P.foam, 0.32); ctx.lineWidth = 1.6; ctx.beginPath();
            for (let i = 1; i < 4; i++) { ctx.moveTo(34 + i * 21.5, -17); ctx.lineTo(34 + i * 21.5, 17); }
            ctx.stroke();
            shp(ctx, H.rrect(22, -4, 16, 8, 2), P.slate);
            ctx.restore();
        }
        const oct = []; for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + TAU / 16; oct.push([Math.cos(a) * 46, Math.sin(a) * 46]); }
        shp(ctx, pp(oct), P.lav);
        shp(ctx, circ(0, 0, 25), P.peach);
        shp(ctx, circ(0, 0, 14), P.slate);
        dot(ctx, 0, 0, 7 + Math.sin(t * 4) * 1.5, P.emerald);
        H.glow(ctx, 0, 0, 34, P.emerald, 0.5);
        shp(ctx, H.ell(0, 0, 8, 3), P.foam);
    }
    ctx.restore();
}

// ───────────────────────── shared grid map (S66 · S67 · S71 · S72) ─────────────────────────
const OUTLINE = [[4, 16], [12, 9], [22, 11], [30, 6], [42, 9], [54, 5], [66, 9], [78, 6], [90, 13], [95, 22], [88, 28], [90, 36], [82, 40], [76, 38], [72, 48], [64, 54], [58, 64], [50, 60], [44, 50], [34, 48], [26, 42], [16, 38], [8, 30]];
// [x, y, island]
const GN = [
    [10, 17, 0], [19, 15, 0], [14, 26, 0], [24, 24, 0], [22, 34, 0], [30, 36, 0],
    [34, 14, 1], [44, 16, 1], [54, 12, 1], [42, 26, 1], [52, 24, 1],
    [64, 15, 2], [74, 13, 2], [84, 18, 2], [70, 25, 2], [80, 28, 2],
    [38, 40, 3], [48, 37, 3], [58, 32, 3], [46, 46, 3], [56, 44, 3],
    [66, 37, 4], [78, 34, 4], [70, 45, 4], [62, 51, 4],
];
const GE = (() => {
    const seen = new Set(), out = [];
    for (let i = 0; i < GN.length; i++) {
        const d = GN.map((n, j) => [j, Math.hypot(n[0] - GN[i][0], n[1] - GN[i][1])]).filter((q) => q[0] !== i).sort((a, b) => a[1] - b[1]).slice(0, 3);
        d.forEach((q, rank) => {
            if (rank === 2 && q[1] > 15) return;
            const a = Math.min(i, q[0]), b = Math.max(i, q[0]), key = a + '-' + b;
            if (seen.has(key)) return;
            seen.add(key); out.push([a, b, GN[a][2] !== GN[b][2]]);
        });
    }
    return out;
})();
const ISL_COL = () => [P.sky, P.emerald, P.gold, P.lav, P.peach];

// soft gradient terrain silhouette (no rim light — keeps horizons clean)
function terrain(ctx, pts, c1, c2) {
    let y0 = 1e9; for (const p of pts) y0 = Math.min(y0, p[1]);
    ctx.beginPath(); sp(pts)(ctx); ctx.fillStyle = LGR(ctx, 0, y0, 0, y0 + 360, [[0, c1], [1, c2]]); ctx.fill();
}

// ═════════════════════════════════════════════════════════════════════════
// S61 — Mood flip: dark coral dusk → cool emerald/sky dawn. Human ingenuity arrives.
// ═════════════════════════════════════════════════════════════════════════
function s61(ctx, S) {
    const { lt, t, T } = S;
    const flip = sm(prog(lt, 0.35, 3.6));
    const cm = camOf(S, { z: [1.12, 1.0], y: [-26, 12] });
    backdrop(ctx, S, cm, {
        top: H.mix('#1c0a1e', P.bg_deep, flip), mid: H.mix('#2d0f2b', P.lab, flip), bot: H.mix(P.bg_deep, '#0c2d3a', flip),
        neb: [[420, 300, 720, P.emerald, 0.26 * flip], [1520, 240, 640, P.sky, 0.2 * flip], [960, 760, 860, P.violet, 0.34 * (1 - flip) + 0.1], [300, 760, 600, P.coral, 0.14 * (1 - flip)]],
        seed: 61, dx: 3, ringCol: P.emerald, ry: 700, stars: 170,
    });
    ctx.save(); H.applyCamera(ctx, SW, SH, cm);
    // dawn light sweeping in from the left
    H.glow(ctx, lerp(-200, 960, flip), 800, 1000, P.sky, 0.3 * flip);
    H.glow(ctx, 960, 700, 760, P.emerald, 0.3 * flip);
    rays(ctx, 960, 640, 900, 11, -Math.PI / 2 + Math.sin(T * 0.2) * 0.1 - 1.2, P.sky, 0.1 * flip, 0.04);

    // planet limb
    const R = 1700, pcx = 960, pcy = 620 + R;
    shp(ctx, circ(pcx, pcy, R), H.mix('#0e2646', '#0a1e3a', 0.5));
    ctx.save(); ctx.beginPath(); circ(pcx, pcy, R)(ctx); ctx.clip();
    ctx.fillStyle = LGR(ctx, 0, 700, SW, 900, [[0, rgba(P.sky, 0.38 * flip)], [0.5, rgba(P.emerald, 0.08 * flip)], [1, rgba(P.bg_deep, 0)]]);
    ctx.fillRect(0, 500, SW, 700);
    ctx.restore();
    for (const [lw, al] of [[34, 0.06], [18, 0.12], [8, 0.4], [3, 0.9]]) {
        ctx.beginPath(); ctx.arc(pcx, pcy, R + 2, -Math.PI / 2 - 0.62, -Math.PI / 2 + 0.62);
        ctx.strokeStyle = rgba(P.sky, al * (0.35 + 0.65 * flip)); ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.stroke();
    }
    // human-made lights switch on, left → right + centre-out
    const r = H.rng(6101); const lights = [];
    for (let i = 0; i < 80; i++) {
        const ph = (r() - 0.5) * 0.95, rho = R - 8 - Math.pow(r(), 1.6) * 150, s0 = r(), c0 = r();
        lights.push({ ph, x: pcx + rho * Math.sin(ph), y: pcy - rho * Math.cos(ph), s0, c0 });
    }
    lights.sort((a, b) => a.x - b.x);
    ctx.beginPath();
    lights.forEach((l, i) => { if (i % 2 === 0) { if (i === 0) ctx.moveTo(l.x, l.y); else ctx.lineTo(l.x, l.y); } });
    ctx.strokeStyle = rgba(P.emerald, 0.22 * flip); ctx.lineWidth = 1.6; ctx.stroke();
    lights.forEach((l) => {
        const on = sm(prog(lt, 0.9 + Math.abs(l.ph) * 3.4 + l.s0 * 0.5, 1.5 + Math.abs(l.ph) * 3.4 + l.s0 * 0.5));
        if (on < 0.01) return;
        const tw = 0.7 + 0.3 * Math.sin(T * (2 + l.s0 * 3) + l.c0 * 9);
        const col = l.c0 > 0.55 ? P.gold : P.water;
        H.glow(ctx, l.x, l.y, 16 + l.s0 * 14, col, 0.38 * on * tw);
        dot(ctx, l.x, l.y, 1.6 + l.s0 * 2.2, rgba(col, on * (0.6 + 0.4 * tw)));
    });
    // signal rings pulsing out of the hub city
    const hubX = 960, hubY = 652;
    for (let k = 0; k < 3; k++) {
        const ph = fr((lt - 1.4) / 2.4 + k / 3); if (lt < 1.4) continue;
        ctx.beginPath(); ctx.ellipse(hubX, hubY, ph * 620, ph * 150, 0, 0, TAU);
        ctx.strokeStyle = rgba(P.sky, (1 - ph) * 0.55); ctx.lineWidth = 3; ctx.stroke();
    }
    H.glow(ctx, hubX, hubY, 70, P.gold, 0.7 * fade(lt, 1.1, 0.8));
    dot(ctx, hubX, hubY, 6, rgba(P.foam, fade(lt, 1.1, 0.8)));

    // sentinel satellites on a lazy orbit above the limb
    H.drawOrbit(ctx, 960, 520, 770, 90, P.sky, 0.2 * flip, 2, [6, 14]);
    const sats = [[T * 0.26, 'dscovr'], [T * 0.26 + Math.PI, 'ace']];
    sats.sort((a, b) => Math.sin(a[0]) - Math.sin(b[0]));
    for (const [a, kind] of sats) {
        const x = 960 + Math.cos(a) * 770, y = 520 + Math.sin(a) * 90, z = Math.sin(a);
        const k = spr(lt, 2.3, 0.9);
        if (k < 0.01) continue;
        if (z > -0.1) {
            H.drawBezierFlow(ctx, hubX, hubY - 10, hubX + (x - hubX) * 0.1, hubY - 200, x - 30, y + 160, x, y + 20, T, P.water, 8, 3, 0.35);
        }
        drawSat(ctx, x, y, (0.3 + 0.07 * z) * k, Math.sin(T * 0.5 + a) * 0.1, kind, T, 0.8);
    }
    ctx.restore();

    // title card
    const tk = fade(lt, 0.9, 0.5);
    kinetic(ctx, 'HUMAN ENGINEERING', 960, 232, 104, lt, 0.9, { stroke: rgba(P.bg_deep, 0.6), sw: 8 });
    T_(ctx, 'quietly stepped in.', 960, 330, 44, P.sky, lt, 2.2);
    chip(ctx, 'THE TURN', 960, 150, { size: 20, dot: P.emerald, border: P.emerald, bg: P.lab, k: spr(lt, 0.5), a: tk });
    motes(ctx, S, { seed: 611, n: 46, col: P.water, vy: -18, a: 0.6 });
    bokeh(ctx, S, 612, P.emerald, 6, 0.06 * flip);
    lowerThird(ctx, S, 'S61 · MOOD FLIP', 'Human ingenuity arrives', 'The darkness meets its first light', P.emerald);
    finish(ctx, S, 0.55);
}
// soft fade-up text helper
function T_(ctx, s, x, y, size, fill, lt, t0) {
    const k = fade(lt, t0, 0.8);
    H.text(ctx, s, x, y + (1 - k) * 22, { size, font: 'PoppinsM', align: 'center', base: 'middle', fill, a: k });
}

// ═════════════════════════════════════════════════════════════════════════
// S62 — Sun-Earth diagram: L1 balance point, 1 MILLION MILES from Earth
// ═════════════════════════════════════════════════════════════════════════
function s62(ctx, S) {
    const { lt, t, T } = S;
    const cm = camOf(S, { x: [110, -90], z: [1.0, 1.09], y: [0, -10] });
    backdrop(ctx, S, cm, {
        top: '#07112a', mid: '#0f2a46', bot: P.bg_deep,
        neb: [[200, 520, 800, P.amber, 0.16], [1500, 600, 620, P.sky, 0.14], [900, 200, 700, P.indigo, 0.25]],
        seed: 62, dx: 4, ringCol: P.sky,
    });
    ctx.save(); H.applyCamera(ctx, SW, SH, cm);
    const sunX = 230, sunY = 570, eX = 1650, eY = 590, lx = 1400, ly = 585;
    const bL1 = beat(/^(l1|lagrange)/, t), bM = beat(/^million/, t);

    // gravity lobes (figure-8 of equal pull) + axis
    ctx.save();
    ctx.lineDashOffset = -T * 26; ctx.setLineDash([14, 10]);
    ctx.beginPath(); ctx.moveTo(lx, ly);
    ctx.bezierCurveTo(lx + 30, ly - 190, lx + 380, ly - 190, lx + 380, ly);
    ctx.bezierCurveTo(lx + 380, ly + 190, lx + 30, ly + 190, lx, ly);
    ctx.fillStyle = rgba(P.cyan, 0.05); ctx.fill();
    ctx.strokeStyle = rgba(P.cyan, 0.55); ctx.lineWidth = 3; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(lx, ly);
    ctx.bezierCurveTo(lx - 30, ly - 330, lx - 900, ly - 420, lx - 1400, ly);
    ctx.bezierCurveTo(lx - 900, ly + 420, lx - 30, ly + 330, lx, ly);
    ctx.fillStyle = rgba(P.amber, 0.04); ctx.fill();
    ctx.strokeStyle = rgba(P.amber, 0.45); ctx.lineWidth = 3; ctx.stroke();
    ctx.restore();
    line(ctx, 420, 585, 1560, 585, rgba(P.sky, 0.22), 2, [3, 12]);

    H.drawSun(ctx, sunX, sunY, 200, T, 1);
    H.drawEarth(ctx, eX, eY, 92, T, { darkRatio: 0.3 });
    // solar wind drifting toward Earth, Earth's pull flowing back
    H.drawBezierFlow(ctx, 440, 520, 700, 470, 1000, 470, 1340, 560, T, P.gold, 18, 3.2, 0.1);
    H.drawBezierFlow(ctx, 440, 650, 700, 700, 1000, 700, 1340, 610, T, P.amber, 12, 2.6, 0.08);
    H.drawBezierFlow(ctx, 1560, 620, 1520, 680, 1470, 660, 1418, 600, T, P.sky, 8, 3.2, 0.3);

    // L1 node
    const nk = spr(lt, 0.9, 0.9);
    H.glow(ctx, lx, ly, (130 + 40 * bL1) * nk, P.emerald, 0.6 + 0.3 * bL1);
    for (let k = 0; k < 3; k++) {
        const ph = fr(lt / 1.8 + k / 3);
        ctx.beginPath(); ctx.arc(lx, ly, (16 + ph * 96) * nk, 0, TAU); ctx.strokeStyle = rgba(P.emerald, (1 - ph) * 0.8); ctx.lineWidth = 3; ctx.stroke();
    }
    shp(ctx, circ(lx, ly, 15 * nk), P.foam);
    dot(ctx, lx, ly, 6 * nk, P.emerald);
    // balanced pulls
    const ak = spr(lt, 1.7, 0.8), pl = 96 + 10 * Math.sin(T * 3);
    if (ak > 0.01) {
        H.arrow(ctx, lx - 24, ly, lx - 24 - pl * ak, ly, P.amber, 7, 0.95);
        H.arrow(ctx, lx + 24, ly, lx + 24 + pl * ak, ly, P.cyan, 7, 0.95);
    }
    chip(ctx, "SUN'S PULL", lx - 150, ly - 62, { size: 19, border: P.amber, k: spr(lt, 2.0), a: 1 });
    chip(ctx, "EARTH'S PULL", lx + 115, ly + 62, { size: 19, border: P.cyan, k: spr(lt, 2.2) });
    // headline label
    kinetic(ctx, 'L1', lx, 330, 92 + bL1 * 8, lt, 1.0, { fill: P.foam });
    chip(ctx, 'LAGRANGE POINT ONE', lx, 410, { size: 22, border: P.emerald, bg: P.lab, glow: true, k: spr(lt, 1.5), dot: P.emerald });
    line(ctx, lx, 438, lx, ly - 120, rgba(P.emerald, 0.6 * nk), 2.5, [4, 8]);
    chip(ctx, 'GRAVITY BALANCE POINT', lx - 300, 250, { size: 18, border: P.indigo, k: spr(lt, 2.6), fill: P.lav });

    // distance dimensions
    const dk = prog(lt, 3.0, 4.0);
    const dxe = lerp(lx, eX, easeO(dk));
    line(ctx, lx, 770, dxe, 770, P.sky, 4);
    line(ctx, lx, 752, lx, 788, P.sky, 4);
    if (dk > 0.95) line(ctx, eX, 752, eX, 788, P.sky, 4);
    H.glow(ctx, dxe, 770, 40, P.sky, 0.5 * (1 - dk) * 2);
    chip(ctx, '1 MILLION MILES', (lx + eX) / 2, 832, { size: 34, font: 'PoppinsB', border: P.gold, bg: P.bg_deep, glow: true, k: spr(lt, 3.5) * (1 + 0.06 * bM), dot: P.gold, padX: 24 });
    chip(ctx, 'ABOUT 1% OF THE WAY TO THE SUN', (lx + eX) / 2, 896, { size: 17, font: 'PoppinsR', border: P.indigo, k: spr(lt, 4.1) });
    // top: Sun → Earth span
    const sk = fade(lt, 0.8, 1);
    line(ctx, sunX + 40, 196, eX, 196, rgba(P.foam, 0.4 * sk), 2);
    line(ctx, sunX + 40, 184, sunX + 40, 208, rgba(P.foam, 0.4 * sk), 2);
    line(ctx, eX, 184, eX, 208, rgba(P.foam, 0.4 * sk), 2);
    chip(ctx, 'SUN → EARTH · 93 MILLION MILES', 940, 196, { size: 18, font: 'PoppinsR', border: P.indigo, k: spr(lt, 1.2) });
    chip(ctx, 'SUN', sunX + 40, 840, { size: 22, border: P.amber, k: spr(lt, 0.5) });
    chip(ctx, 'EARTH', eX, 462, { size: 22, border: P.cyan, k: spr(lt, 0.7) });
    chip(ctx, 'NOT TO SCALE', 1700, 130, { size: 15, font: 'PoppinsR', border: P.indigo, a: 0.85, k: spr(lt, 0.4) });
    ctx.restore();
    motes(ctx, S, { seed: 621, n: 36, col: P.gold, vx: 30, vy: -3, a: 0.45, size: 2.6 });
    bokeh(ctx, S, 622, P.cyan, 5, 0.05);
    lowerThird(ctx, S, 'S62 · THE DIAGRAM', 'A gravitational balance point', 'Sun and Earth pull equally at L1', P.sky);
    finish(ctx, S, 0.5);
}
const easeO = (x) => 1 - Math.pow(1 - cl(x), 3);

// ═════════════════════════════════════════════════════════════════════════
// S63 — DSCOVR & ACE in figure-8 halo paths around L1
// ═════════════════════════════════════════════════════════════════════════
function s63(ctx, S) {
    const { lt, t, T } = S;
    const cm = camOf(S, { x: [-60, 60], z: [1.02, 1.1] });
    backdrop(ctx, S, cm, {
        top: '#06102a', mid: '#0c2a45', bot: P.bg_deep,
        neb: [[100, 540, 760, P.amber, 0.15], [960, 540, 560, P.emerald, 0.12], [1800, 560, 560, P.cyan, 0.12]],
        seed: 63, dx: 3, ringCol: P.emerald,
    });
    ctx.save(); H.applyCamera(ctx, SW, SH, cm);
    const cx = 960, cy = 545, rot = -0.2, cr = Math.cos(rot), sr = Math.sin(rot);
    const halo = (A, B, th) => { const x = A * Math.sin(th), y = B * Math.sin(2 * th) * 0.5; return { x: cx + x * cr - y * sr, y: cy + x * sr + y * cr, z: Math.cos(th) }; };

    H.drawSun(ctx, -90, 540, 250, T, 0.75);
    H.drawEarth(ctx, 1820, 560, 84, T, { darkRatio: 0.3 });
    chip(ctx, 'TOWARD THE SUN', 290, 380, { size: 18, border: P.amber, k: spr(lt, 0.4) });
    H.arrow(ctx, 320, 430, 210, 430, P.amber, 5, 0.9 * fade(lt, 0.6));
    chip(ctx, 'TOWARD EARTH', 1630, 380, { size: 18, border: P.cyan, k: spr(lt, 0.6) });
    H.arrow(ctx, 1600, 430, 1710, 430, P.cyan, 5, 0.9 * fade(lt, 0.8));

    const defs = [
        { A: 520, B: 300, ph: 0.4, sp: 0.62, kind: 'dscovr', scale: 0.56, col: P.gold, name: 'NOAA · DSCOVR', t0: 0.6 },
        { A: 330, B: 200, ph: 2.9, sp: -0.84, kind: 'ace', scale: 0.62, col: P.cyan, name: 'NASA · ACE', t0: 1.2 },
    ];
    // faint full paths
    for (const d of defs) {
        ctx.beginPath();
        for (let i = 0; i <= 160; i++) { const q = halo(d.A, d.B, (i / 160) * TAU); if (i) ctx.lineTo(q.x, q.y); else ctx.moveTo(q.x, q.y); }
        ctx.strokeStyle = rgba(d.col, 0.2); ctx.lineWidth = 2.5; ctx.setLineDash([10, 12]); ctx.lineDashOffset = -T * 20; ctx.stroke(); ctx.setLineDash([]);
    }
    // L1 node + rotating crosshair
    const bL1 = beat(/^(l1|lagrange)/, t);
    H.glow(ctx, cx, cy, 150 + bL1 * 40, P.emerald, 0.5 + 0.2 * bL1);
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(T * 0.6);
    ctx.beginPath(); ctx.arc(0, 0, 36, 0, TAU); ctx.setLineDash([10, 8]); ctx.strokeStyle = rgba(P.emerald, 0.9); ctx.lineWidth = 3; ctx.stroke(); ctx.setLineDash([]);
    for (let i = 0; i < 4; i++) { ctx.rotate(Math.PI / 2); line(ctx, 46, 0, 62, 0, rgba(P.emerald, 0.9), 3); }
    ctx.restore();
    shp(ctx, circ(cx, cy, 11), P.foam); dot(ctx, cx, cy, 4, P.emerald);
    for (let k = 0; k < 2; k++) { const ph = fr(lt / 2 + k / 2); ctx.beginPath(); ctx.arc(cx, cy, 20 + ph * 90, 0, TAU); ctx.strokeStyle = rgba(P.emerald, (1 - ph) * 0.5); ctx.lineWidth = 2.5; ctx.stroke(); }
    chip(ctx, 'L1', cx, cy + 92, { size: 26, font: 'PoppinsB', border: P.emerald, bg: P.lab, k: spr(lt, 0.3), dot: P.emerald });

    // satellites
    const items = defs.map((d) => { const th = T * d.sp + d.ph; return { d, th, p: halo(d.A, d.B, th) }; });
    items.sort((a, b) => a.p.z - b.p.z);
    for (const it of items) {
        const { d, th, p } = it, k = spr(lt, d.t0, 0.9), dir = Math.sign(d.sp);
        // sun-facing sensor sweep
        const sw = Math.sin(T * 1.4 + d.ph) * 0.12;
        additive(ctx, () => {
            ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - 520, p.y - 150 + sw * 400); ctx.lineTo(p.x - 520, p.y + 150 + sw * 400); ctx.closePath();
            ctx.fillStyle = LGR(ctx, p.x, p.y, p.x - 520, p.y, [[0, rgba(d.col, 0.22 * k)], [1, rgba(d.col, 0)]]); ctx.fill();
        });
        // comet-like trail
        for (let q = 0; q < 46; q++) {
            const a = halo(d.A, d.B, th - dir * q * 0.028), b = halo(d.A, d.B, th - dir * (q + 1) * 0.028), f = 1 - q / 46;
            ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
            ctx.strokeStyle = rgba(d.col, 0.7 * f * k); ctx.lineWidth = 1 + 6 * f; ctx.lineCap = 'round'; ctx.stroke();
        }
        H.glow(ctx, p.x, p.y, 90 * d.scale * (1 + 0.1 * p.z) * k, d.col, 0.3);
        drawSat(ctx, p.x, p.y, d.scale * (1 + 0.28 * p.z) * k, Math.sin(T * 0.7 + d.ph) * 0.12, d.kind, T, d.kind === 'dscovr' ? -1.35 : 0);
        // callout that rides along
        const ck = spr(lt, d.t0 + 0.7, 0.8);
        const lx = p.x, ly = p.y - 118 * d.scale * (1 + 0.28 * p.z) - 26;
        line(ctx, p.x, p.y - 70 * d.scale, lx, ly + 24, rgba(d.col, 0.7 * ck), 2.2);
        chip(ctx, d.name, lx, ly, { size: 21, border: d.col, bg: P.bg_deep, k: ck, glow: true, clamp: true });
    }
    ctx.restore();
    chip(ctx, 'SENTINELS PARKED IN A FIGURE-8 HALO ORBIT', 960, 172, { size: 21, border: P.emerald, bg: P.lab, k: spr(lt, 1.8), dot: P.emerald });
    motes(ctx, S, { seed: 631, n: 40, col: P.water, vx: 16, vy: -6, a: 0.5 });
    bokeh(ctx, S, 632, P.emerald, 5, 0.05);
    lowerThird(ctx, S, 'S63 · SENTINELS', 'DSCOVR & ACE on watch', 'Halo orbits keep them parked at L1', P.cyan);
    finish(ctx, S, 0.5);
}

// ═════════════════════════════════════════════════════════════════════════
// S64 — CME wall hits L1 first; dish locks on Earth and fires a cyan beam
// ═════════════════════════════════════════════════════════════════════════
function cmeEdge(front, t, off, amp) {
    const pts = [];
    for (let y = -140; y <= 1220; y += 26) {
        const yy = (y - 540) / 720, bulge = 190 * (1 - yy * yy);
        const wob = Math.sin(y * 0.012 + t * 3) * 16 * amp + Math.sin(y * 0.031 - t * 5) * 7 * amp;
        pts.push([front + bulge + wob - off, y]);
    }
    return pts;
}
function s64(ctx, S) {
    const { lt, t, T } = S;
    const front = -500 + 2000 * (1 - Math.exp(-lt / 2.4));
    const hit = 2.05, hd = lt - hit, pre = prog(lt, 0, hit);
    const cm = camOf(S, { x: [40, -70], z: [1.04, 1.12] });
    backdrop(ctx, S, cm, {
        top: H.mix('#0a1026', '#220b2b', pre * 0.6), mid: H.mix('#14183a', '#3a1238', pre * 0.5), bot: P.bg_deep,
        neb: [[300, 540, 760, P.coral, 0.1 + 0.2 * pre], [1500, 700, 600, P.cyan, 0.14], [900, 200, 600, P.magenta, 0.1 * pre]],
        seed: 64, dx: 14, ringCol: P.magenta,
    });
    ctx.save(); H.applyCamera(ctx, SW, SH, cm);

    const sx0 = 820, sy0 = 520, eX = 1640, eY = 720;
    const shake = hd > 0 ? Math.sin(lt * 90) * 7 * Math.exp(-hd * 4) : 0;
    const sx = sx0 + shake, sy = sy0 + Math.sin(T * 1.2) * 8;
    H.drawEarth(ctx, eX, eY, 105, T, { darkRatio: 0.3 });

    // ---- CME wall (behind satellite) ----
    const edge = cmeEdge(front, T, 0, 1);
    const wallPath = (pts) => (c) => { c.moveTo(pts[0][0], pts[0][1]); pts.forEach((p) => c.lineTo(p[0], p[1])); };
    ctx.beginPath(); wallPath(edge)(ctx); ctx.lineTo(-400, 1220); ctx.lineTo(-400, -140); ctx.closePath();
    ctx.fillStyle = LGR(ctx, front + 190, 0, front - 900, 0, [[0, rgba(P.coral, 0.5)], [0.25, rgba(P.magenta, 0.26)], [1, rgba(P.violet, 0)]]); ctx.fill();
    for (let i = 1; i <= 4; i++) {
        const e = cmeEdge(front, T + i * 0.7, i * 70, 1 + i * 0.5);
        ctx.beginPath(); wallPath(e)(ctx);
        ctx.strokeStyle = rgba(i % 2 ? P.amber : P.magenta, 0.5 - i * 0.09); ctx.lineWidth = 16 - i * 2.4; ctx.lineCap = 'round'; ctx.stroke();
    }
    additive(ctx, () => {
        ctx.beginPath(); wallPath(edge)(ctx); ctx.strokeStyle = rgba(P.coral, 0.28); ctx.lineWidth = 40; ctx.stroke();
        ctx.beginPath(); wallPath(edge)(ctx); ctx.strokeStyle = rgba(P.gold, 0.85); ctx.lineWidth = 8; ctx.stroke();
        ctx.beginPath(); wallPath(edge)(ctx); ctx.strokeStyle = rgba(P.foam, 0.8); ctx.lineWidth = 2.5; ctx.stroke();
        const r = H.rng(6401);
        for (let i = 0; i < 70; i++) {
            const y = r() * 1080, back = Math.pow(r(), 1.5) * 620, s0 = r(), p0 = r();
            const yy = (y - 540) / 720, x = front + 190 * (1 - yy * yy) - back - Math.sin(T * 2 + p0 * 9) * 14;
            const fl = 0.5 + 0.5 * Math.sin(T * 4 + p0 * 12);
            const col = s0 > 0.6 ? P.gold : s0 > 0.3 ? P.coral : P.magenta;
            H.glow(ctx, x, y, 22 + s0 * 26, col, 0.3 * fl * (1 - back / 700));
            dot(ctx, x, y, 2 + s0 * 3, rgba(col, 0.8 * fl));
        }
    });
    for (let k = 0; k < 3; k++) {
        const y0 = 260 + k * 260;
        H.drawBezierFlow(ctx, front - 400, y0, front - 150, y0 - 60, front + 40, y0 + 60, front + 150 + 120 * (k === 1), y0, T, P.gold, 8, 3, 0.45);
    }

    // ---- satellite + shield + lock ----
    const dishA = lerp(-1.42, 1.95, cl(H.spring(prog(lt, 2.6, 3.7), 5, 7), 0, 1.12));
    const pivX = sx, pivY = sy - 76 * 1.7, tipX = pivX + Math.sin(dishA) * 28 * 1.7, tipY = pivY - Math.cos(dishA) * 28 * 1.7;
    if (hd > 0) {
        const ph = cl(hd / 1.0);
        ctx.beginPath(); ctx.arc(sx, sy, 100 + 330 * easeO(ph), 0, TAU); ctx.strokeStyle = rgba(P.foam, (1 - ph) * 0.9); ctx.lineWidth = 10 * (1 - ph) + 2; ctx.stroke();
        ctx.beginPath(); ctx.arc(sx, sy, 60 + 220 * easeO(ph), 0, TAU); ctx.strokeStyle = rgba(P.coral, (1 - ph) * 0.8); ctx.lineWidth = 6; ctx.stroke();
        H.glow(ctx, sx, sy, 380 * (1 - ph * 0.6), P.gold, 0.55 * (1 - ph));
        // shield arc on the sun-facing side
        const sa = 0.55 * fade(hd, 0, 0.3) * (0.7 + 0.3 * Math.sin(T * 6));
        ctx.beginPath(); ctx.arc(sx, sy - 10, 196, Math.PI - 1.05, Math.PI + 1.05); ctx.strokeStyle = rgba(P.sky, sa + 0.15); ctx.lineWidth = 7; ctx.stroke();
        ctx.beginPath(); ctx.arc(sx, sy - 10, 196, Math.PI - 1.05, Math.PI + 1.05); ctx.strokeStyle = rgba(P.sky, 0.14); ctx.lineWidth = 34; ctx.stroke();
    }
    H.glow(ctx, sx, sy, 230, P.cyan, 0.16);
    drawSat(ctx, sx, sy, 1.7 * spr(lt, 0.05, 0.7), 0, 'dscovr', T, dishA);

    // Earth lock-on
    const lk = spr(lt, 3.4, 0.7);
    if (lk > 0.01) {
        ctx.save(); ctx.translate(eX, eY); ctx.rotate(T * 0.8);
        ctx.beginPath(); ctx.arc(0, 0, (140 + 8 * Math.sin(T * 4)) * lk, 0, TAU); ctx.setLineDash([16, 12]); ctx.strokeStyle = rgba(P.sky, 0.95); ctx.lineWidth = 3.5; ctx.stroke(); ctx.setLineDash([]);
        ctx.restore();
        for (let i = 0; i < 4; i++) {
            ctx.save(); ctx.translate(eX, eY); ctx.rotate(i * Math.PI / 2 + Math.PI / 4);
            ctx.beginPath(); ctx.moveTo(172 * lk, -22); ctx.lineTo(172 * lk, 0); ctx.lineTo(172 * lk, 22);
            ctx.strokeStyle = rgba(P.foam, 0.9); ctx.lineWidth = 4; ctx.stroke(); ctx.restore();
        }
    }
    // cyan data beam
    const bk = sm(prog(lt, 3.55, 4.2));
    if (bk > 0.001) {
        const dx = eX - tipX, dy = eY - tipY, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
        const ex = tipX + ux * (L - 125) * bk, ey = tipY + uy * (L - 125) * bk;
        additive(ctx, () => {
            line(ctx, tipX, tipY, ex, ey, rgba(P.cyan, 0.16), 46);
            line(ctx, tipX, tipY, ex, ey, rgba(P.sky, 0.45), 18);
            line(ctx, tipX, tipY, ex, ey, rgba(P.foam, 0.95), 4.5);
            for (let i = 0; i < 9; i++) {
                const u = fr(lt * 0.8 - i / 9) * bk;
                const px = tipX + (ex - tipX) * u, py = tipY + (ey - tipY) * u;
                line(ctx, px - ux * 26, py - uy * 26, px + ux * 26, py + uy * 26, rgba(P.foam, 0.95 * Math.sin(u * Math.PI / Math.max(bk, 0.01))), 9);
            }
            H.glow(ctx, tipX, tipY, 90, P.sky, 0.8 * bk);
        });
        if (bk > 0.9) {
            for (let k = 0; k < 2; k++) {
                const ph = fr((lt - 4.2) / 1.4 + k / 2); ctx.beginPath(); ctx.arc(eX, eY, 108 + ph * 120, 0, TAU);
                ctx.strokeStyle = rgba(P.sky, (1 - ph) * 0.7); ctx.lineWidth = 4; ctx.stroke();
            }
        }
    }
    chip(ctx, 'CME DETECTED', sx - 10, 250, { size: 23, font: 'PoppinsB', border: P.coral, bg: '#2b0f22', glow: true, k: spr(lt, hit + 0.15), dot: P.coral });
    chip(ctx, 'LOCKED ON EARTH', eX, 540, { size: 19, border: P.sky, bg: P.bg_deep, k: spr(lt, 4.0), dot: P.sky });
    ctx.restore();

    // sensor read-out panel
    const px = 1250, py = 128, pw = 560, rowK = (i) => spr(lt, hit + 0.35 + i * 0.3, 0.7);
    const pk = spr(lt, hit + 0.2, 0.7);
    if (pk > 0.01) {
        ctx.save(); ctx.translate(px + pw / 2, py + 150); ctx.scale(pk, pk); ctx.translate(-(px + pw / 2), -(py + 150));
        ctx.beginPath(); H.rrect(px, py, pw, 300, 26)(ctx); ctx.fillStyle = rgba(P.bg_deep, 0.86); ctx.fill();
        ctx.strokeStyle = rgba(P.cyan, 0.8); ctx.lineWidth = 2.5; ctx.stroke();
        H.text(ctx, 'L1 SENSOR READ-OUT', px + 28, py + 36, { size: 18, font: 'PoppinsM', align: 'left', fill: P.sky });
        dot(ctx, px + pw - 36, py + 36, 6 + Math.sin(T * 6) * 1.5, P.coral);
        const n = cl(prog(lt, hit + 0.4, hit + 2.4));
        statRow(ctx, px, py + 80, pw, 'SPEED', `${Math.round(850 * easeO(n))} km/s`, 0.85 * easeO(n), P.gold, rowK(0));
        statRow(ctx, px, py + 160, pw, 'DENSITY', n > 0.5 ? 'HIGH' : '…', 0.8 * easeO(n), P.coral, rowK(1));
        // Bz — the one that matters
        const rk = rowK(2);
        H.text(ctx, 'MAGNETIC FIELD  Bz', px + 28, py + 240, { size: 18, font: 'PoppinsR', align: 'left', fill: P.lav, a: rk });
        H.arrow(ctx, px + pw - 230, py + 222, px + pw - 230, py + 262 + 4 * Math.sin(T * 6), P.coral, 6, rk);
        H.text(ctx, 'SOUTH', px + pw - 28, py + 242, { size: 32, font: 'PoppinsB', align: 'right', fill: P.coral, a: rk });
        ctx.restore();
    }
    motes(ctx, S, { seed: 641, n: 50, col: P.gold, vx: 60 + 80 * pre, vy: -6, a: 0.6, size: 2.8 });
    bokeh(ctx, S, 642, P.coral, 5, 0.05 * (0.3 + pre));
    lowerThird(ctx, S, 'S64 · FIRST CONTACT', 'The storm reaches L1 first', 'Speed, density, magnetic direction — beamed home', P.coral);
    finish(ctx, S, 0.55);
}
function statRow(ctx, x, y, w, label, val, f, col, k) {
    if (k < 0.01) return;
    const a = cl(k);
    H.text(ctx, label, x + 28, y, { size: 18, font: 'PoppinsR', align: 'left', fill: P.lav, a });
    H.text(ctx, val, x + w - 28, y, { size: 32, font: 'PoppinsB', align: 'right', fill: col, a });
    ctx.beginPath(); H.rrect(x + 28, y + 28, w - 56, 9, 4.5)(ctx); ctx.fillStyle = rgba(P.indigo, 0.5 * a); ctx.fill();
    ctx.beginPath(); H.rrect(x + 28, y + 28, Math.max(9, (w - 56) * f), 9, 4.5)(ctx); ctx.fillStyle = rgba(col, a); ctx.fill();
}

// ═════════════════════════════════════════════════════════════════════════
// S65 — Radial countdown dial: 15 – 45 MINUTES window
// ═════════════════════════════════════════════════════════════════════════
function s65(ctx, S) {
    const { lt, t, T } = S;
    const cm = camOf(S, { z: [1.0, 1.06], y: [0, -8] });
    backdrop(ctx, S, cm, {
        top: '#0a0f2c', mid: '#1b1745', bot: P.bg_deep,
        neb: [[300, 300, 640, P.gold, 0.1], [1600, 760, 700, P.coral, 0.1], [960, 540, 760, P.indigo, 0.28]],
        seed: 65, dx: 5, ringCol: P.gold, ry: 560,
    });
    ctx.save(); H.applyCamera(ctx, SW, SH, cm);
    const cx = 960, cy = 548, R = 296;
    const ang = (m) => -Math.PI / 2 + (m / 60) * TAU;
    const m = 45 - 30 * prog(lt, 1.2, 6.7);
    const b15 = beat(/^(fifteen|15)/, t), b45 = beat(/^(forty|45)/, t);

    // dial body
    H.glow(ctx, cx, cy, 520, P.gold, 0.12);
    shp(ctx, circ(cx, cy, R + 36), P.slate);
    ctx.beginPath(); ctx.arc(cx, cy, R + 8, 0, TAU);
    ctx.fillStyle = RGR(ctx, cx - 60, cy - 80, 30, R + 10, [[0, '#1f2a5c'], [1, '#0c1233']]); ctx.fill();
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(T * 0.05);
    H.drawOrbit(ctx, 0, 0, R + 84, R + 84, P.gold, 0.25, 2, [4, 18]);
    ctx.restore();
    // safe (non-window) arc
    ctx.beginPath(); ctx.arc(cx, cy, R - 24, Math.PI, TAU, false);
    ctx.strokeStyle = rgba(P.indigo, 0.5); ctx.lineWidth = 34; ctx.lineCap = 'butt'; ctx.stroke();
    // window arc 15→45 (gold → coral), grows in
    const wg = sm(prog(lt, 0.4, 1.9));
    const segs = 60;
    for (let i = 0; i < segs; i++) {
        const f = i / segs; if (f > wg) break;
        const a0 = ang(15) + f * Math.PI, a1 = ang(15) + (f + 1 / segs) * Math.PI + 0.01;
        ctx.beginPath(); ctx.arc(cx, cy, R - 24, a0, a1);
        ctx.strokeStyle = H.mix(P.amber, P.coral, f); ctx.lineWidth = 34; ctx.stroke();
    }
    // wake behind the hand
    if (lt > 1.2) {
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, R - 41, ang(m), ang(45)); ctx.closePath();
        ctx.fillStyle = RGR(ctx, cx, cy, 0, R, [[0, rgba(P.gold, 0)], [1, rgba(P.gold, 0.32)]]); ctx.fill();
    }
    // ticks
    for (let i = 0; i < 60; i++) {
        const a = ang(i), major = i % 5 === 0, q = i % 15 === 0;
        const r0 = R + 8, r1 = R + (q ? 34 : major ? 26 : 16);
        const lit = i >= 15 && i <= 45;
        line(ctx, cx + Math.cos(a) * r0, cy + Math.sin(a) * r0, cx + Math.cos(a) * r1, cy + Math.sin(a) * r1, rgba(lit ? P.gold : P.lav, major ? 0.95 : 0.5), q ? 5 : major ? 3.5 : 2);
    }
    for (const [mm, lab] of [[0, '60'], [15, '15'], [30, '30'], [45, '45']]) {
        const a = ang(mm), pop = mm === 15 ? 1 + 0.25 * b15 : mm === 45 ? 1 + 0.25 * b45 : 1;
        H.text(ctx, lab, cx + Math.cos(a) * (R + 66), cy + Math.sin(a) * (R + 66), { size: 34 * pop, font: 'PoppinsB', fill: mm === 15 || mm === 45 ? P.gold : P.lav });
    }
    // hand
    const ha = ang(m);
    const hx = cx + Math.cos(ha) * (R - 8), hy = cy + Math.sin(ha) * (R - 8);
    if (lt > 0.6) {
        const hk = fade(lt, 0.6, 0.6);
        additive(ctx, () => { line(ctx, cx, cy, hx, hy, rgba(P.gold, 0.25 * hk), 18); });
        line(ctx, cx, cy, hx, hy, rgba(P.foam, hk), 6);
        H.glow(ctx, hx, hy, 70, P.gold, 0.9 * hk);
        dot(ctx, hx, hy, 11, rgba(P.foam, hk));
    }
    shp(ctx, circ(cx, cy, 16), P.gold);
    // digital read-out
    const secs = Math.max(0, m * 60), mm = Math.floor(secs / 60), ss = Math.floor(secs % 60);
    const dk = spr(lt, 0.8, 0.8);
    ctx.save(); ctx.translate(cx, cy + 6); ctx.scale(dk, dk);
    H.text(ctx, `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`, 0, -18, { size: 104, font: 'PoppinsB', fill: P.foam });
    H.text(ctx, 'UNTIL THE SHOCKWAVE', 0, 62, { size: 22, font: 'PoppinsR', fill: P.sky });
    ctx.restore();
    for (const [mk, c, k0, bb] of [[45, 'EARLY WARNING', 2.2, b45], [15, 'LAST CALL', 2.5, b15]]) {
        const a = ang(mk), x = cx + Math.cos(a) * (R + 100), y = cy + Math.sin(a) * (R + 100) + 70;
        chip(ctx, c, mk === 45 ? x - 120 : x + 120, y, { size: 19, border: mk === 45 ? P.gold : P.coral, bg: P.bg_deep, k: spr(lt, k0) * (1 + 0.1 * bb), glow: true });
    }
    ctx.restore();

    // headline + side gauges (screen space)
    kinetic(ctx, '15 – 45 MINUTES', 960, 118, 62, lt, 0.2, { fill: P.foam, stag: 0.04 });
    const gk = spr(lt, 1.0, 0.8);
    for (const [gx, val, col, lab, sub] of [[250, 15, P.coral, '15', 'MIN · FASTEST ARRIVAL'], [1670, 45, P.emerald, '45', 'MIN · SLOWEST ARRIVAL']]) {
        ctx.save(); ctx.translate(gx, 350); ctx.scale(gk, gk);
        H.glow(ctx, 0, 0, 150, col, 0.2);
        H.ringGauge(ctx, 0, 0, 92, val * sm(prog(lt, 1.4, 3.2)) * (1 + 0.0), { max: 60, col, bg: P.indigo, lw: 16, label: lab });
        ctx.restore();
        chip(ctx, sub, gx, 480, { size: 15, font: 'PoppinsR', border: col, k: spr(lt, 1.6) });
    }
    // L1 → Earth journey strip
    const x0 = 800, x1 = 1540, y = 962, pk = prog(lt, 1.2, 6.7), sk = fade(lt, 1.0, 0.6);
    line(ctx, x0, y, x1, y, rgba(P.indigo, 0.9 * sk), 6);
    line(ctx, x0, y, lerp(x0, x1, pk), y, rgba(P.coral, 0.85 * sk), 6);
    drawSat(ctx, x0, y - 4, 0.2 * sk, 0, 'dscovr', T, 1.9);
    H.drawEarth(ctx, x1 + 30, y, 26 * sk, T, { darkRatio: 0.3 });
    const wx = lerp(x0, x1, pk);
    H.glow(ctx, wx, y, 36, P.coral, 0.8 * sk);
    ctx.beginPath(); ctx.arc(wx - 16, y, 22, -1.1, 1.1); ctx.strokeStyle = rgba(P.gold, sk); ctx.lineWidth = 4.5; ctx.stroke();
    const ph = fr(lt * 1.4);
    additive(ctx, () => dot(ctx, lerp(x0, x1, ph), y, 4, rgba(P.sky, sk)));
    H.text(ctx, 'DATA ≈ LIGHT SPEED', 1170, y - 26, { size: 14, font: 'PoppinsR', fill: P.sky, a: sk });
    H.text(ctx, 'STORM CLOUD', 1200, y + 26, { size: 14, font: 'PoppinsR', fill: P.coral, a: sk });
    motes(ctx, S, { seed: 651, n: 40, col: P.gold, vx: 8, vy: -14, a: 0.55 });
    bokeh(ctx, S, 652, P.gold, 5, 0.05);
    lowerThird(ctx, S, 'S65 · THE WINDOW', 'Fifteen to forty-five minutes', 'Razor-thin, but enough to act', P.gold);
    finish(ctx, S, 0.5);
}

// ═════════════════════════════════════════════════════════════════════════
// S66 — Control-room wall: continental grid lights up with alert rings
// ═════════════════════════════════════════════════════════════════════════
const MX = (x) => 347 + x * 12.9, MY = (y) => 205 + y * 8.4;
function s66(ctx, S) {
    const { lt, t, T } = S;
    const cm = camOf(S, { x: [30, -30], z: [1.0, 1.07] });
    backdrop(ctx, S, cm, { top: '#060b1c', mid: '#0b1730', bot: '#04070f', neb: [[960, 420, 900, P.cyan, 0.12], [300, 800, 500, P.indigo, 0.2]], seed: 66, rings: false, stars: 40 });
    ctx.save(); H.applyCamera(ctx, SW, SH, cm);
    // ceiling light cone
    additive(ctx, () => {
        ctx.beginPath(); ctx.moveTo(760, 72); ctx.lineTo(1160, 72); ctx.lineTo(1700, 820); ctx.lineTo(220, 820); ctx.closePath();
        ctx.fillStyle = LGR(ctx, 0, 72, 0, 820, [[0, rgba(P.sky, 0.07)], [1, rgba(P.sky, 0)]]); ctx.fill();
    });
    // side status screens
    for (const sx of [112, 1700]) {
        shp(ctx, H.rrect(sx, 250, 112, 440, 14), '#0a1226');
        for (let i = 0; i < 8; i++) {
            const v = 0.3 + 0.6 * Math.abs(Math.sin(T * (0.6 + i * 0.13) + i * 1.7));
            ctx.beginPath(); H.rrect(sx + 14, 270 + i * 50, (112 - 28) * v, 14, 7)(ctx); ctx.fillStyle = rgba(i % 3 === 0 ? P.gold : P.sky, 0.85); ctx.fill();
        }
    }
    // main wall screen
    const sc = spr(lt, 0.0, 0.9);
    shp(ctx, H.rrect(250, 150, 1420, 660, 30), '#07122a');
    ctx.save(); ctx.beginPath(); H.rrect(250, 150, 1420, 660, 30)(ctx); ctx.clip();
    ctx.fillStyle = RGR(ctx, 960, 480, 50, 900, [[0, 'rgba(20,70,120,0.35)'], [1, 'rgba(3,8,20,0)']]); ctx.fillRect(250, 150, 1420, 660);
    ctx.strokeStyle = rgba(P.sky, 0.07); ctx.lineWidth = 1.5;
    for (let x = 250; x < 1670; x += 70) { ctx.beginPath(); ctx.moveTo(x + ((T * 6) % 70), 150); ctx.lineTo(x + ((T * 6) % 70), 810); ctx.stroke(); }
    for (let y = 150; y < 810; y += 70) { ctx.beginPath(); ctx.moveTo(250, y); ctx.lineTo(1670, y); ctx.stroke(); }
    // continent
    const op = OUTLINE.map((p) => [MX(p[0]), MY(p[1])]);
    shp(ctx, sp(op), H.mix(P.indigo, P.bg_deep, 0.55));
    strokeP(ctx, sp(op), rgba(P.sky, 0.45), 3);
    // storm aurora band sliding across the north
    for (let k = 0; k < 3; k++) {
        ctx.beginPath();
        for (let x = 270; x <= 1650; x += 30) { const y = 258 + k * 22 + Math.sin(x * 0.007 + T * 0.9 + k) * 22; if (x === 270) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
        ctx.strokeStyle = rgba(k === 1 ? P.magenta : P.water, 0.16 * fade(lt, 0.8, 1.5)); ctx.lineWidth = 34 - k * 8; ctx.lineCap = 'round'; ctx.stroke();
    }
    // lines
    const lk = sm(prog(lt, 0.4, 1.4));
    for (const [a, b] of GE) {
        const A = GN[a], B = GN[b], x0 = MX(A[0]), y0 = MY(A[1]), x1 = MX(B[0]), y1 = MY(B[1]);
        const act = 1.3 + (Math.min(A[1], B[1]) / 60) * 3.4, hot = sm(prog(lt, act, act + 0.5));
        line(ctx, x0, y0, x1, y1, rgba(H.mix(P.emerald, P.amber, hot), 0.55 * lk), 3.5);
        if (lk > 0.5) H.drawBezierFlow(ctx, x0, y0, lerp(x0, x1, 0.33), lerp(y0, y1, 0.33), lerp(x0, x1, 0.66), lerp(y0, y1, 0.66), x1, y1, T + a * 0.37, hot > 0.5 ? P.gold : P.water, 2, 2.6, 0.28);
    }
    // nodes + alert rings (north → south wave)
    GN.forEach((n, i) => {
        const x = MX(n[0]), y = MY(n[1]), act = 1.3 + (n[1] / 60) * 3.4, hot = spr(lt, act, 0.6), nk = spr(lt, 0.5 + i * 0.03, 0.6);
        const col = hot > 0.3 ? (n[1] < 28 ? P.coral : P.gold) : P.emerald;
        H.glow(ctx, x, y, 30 * nk, col, 0.5);
        shp(ctx, circ(x, y, 8.5 * nk * (1 + 0.25 * Math.min(1, hot))), col);
        dot(ctx, x, y, 3, rgba(P.foam, nk));
        if (lt > act) {
            for (let k = 0; k < 2; k++) {
                const ph = fr((lt - act) / 1.6 + k / 2);
                ctx.beginPath(); ctx.arc(x, y, 10 + ph * 54, 0, TAU); ctx.strokeStyle = rgba(col, (1 - ph) * 0.85); ctx.lineWidth = 3; ctx.stroke();
            }
        }
    });
    ctx.restore();
    // screen chrome
    chip(ctx, 'NORTH AMERICAN POWER GRID · LIVE', 285, 188, { anchor: 'l', size: 17, dot: P.emerald, border: P.indigo, bg: P.bg_deep, k: spr(lt, 0.3), clamp: false });
    const blink = 0.65 + 0.35 * Math.sin(T * 7);
    chip(ctx, 'GEOMAGNETIC ALERT', 1636, 188, { anchor: 'r', size: 17, dot: P.coral, border: P.coral, bg: '#2a0f22', k: spr(lt, 1.2), a: blink, clamp: false });
    chip(ctx, 'HIGH-LATITUDE LINES FIRST', 960, 188, { size: 17, font: 'PoppinsR', border: P.gold, bg: P.bg_deep, k: spr(lt, 3.2) });
    ctx.restore();

    // foreground operators (parallax opposite to camera)
    const px = -cm.x * 1.6;
    ctx.save(); ctx.translate(px, 0);
    ctx.beginPath(); H.rrect(-120, 884, SW + 240, 260, 0)(ctx); ctx.fillStyle = '#040810'; ctx.fill();
    line(ctx, -120, 884, SW + 120, 884, rgba(P.sky, 0.35), 3);
    for (const [ox, sc2] of [[960, 1.0], [1280, 1.1], [1610, 0.95]]) {
        const bob = Math.sin(T * 0.9 + ox) * 2;
        shp(ctx, sp([[ox - 90 * sc2, 900], [ox - 70 * sc2, 835 + bob], [ox - 20 * sc2, 815 + bob], [ox + 20 * sc2, 815 + bob], [ox + 70 * sc2, 835 + bob], [ox + 90 * sc2, 900]]), '#0b1328');
        shp(ctx, circ(ox, 780 + bob, 36 * sc2), '#0e1830');
        // monitor glow at the desk
        ctx.beginPath(); H.rrect(ox - 64, 926, 128, 56, 8)(ctx); ctx.fillStyle = rgba(P.sky, 0.14 + 0.06 * Math.sin(T * 3 + ox)); ctx.fill();
        ctx.strokeStyle = rgba(P.sky, 0.6); ctx.lineWidth = 2; ctx.stroke();
        for (let i = 0; i < 4; i++) line(ctx, ox - 50, 940 + i * 11, ox - 50 + 30 + 60 * Math.abs(Math.sin(T + i + ox)), 940 + i * 11, rgba(P.gold, 0.7), 3);
    }
    ctx.restore();
    motes(ctx, S, { seed: 661, n: 26, col: P.sky, vx: 6, vy: -8, a: 0.35, size: 2 });
    lowerThird(ctx, S, 'S66 · CONTROL ROOM', 'The grid lights up', 'Alert rings ripple south from the high latitudes', P.gold);
    finish(ctx, S, 0.6);
}

// ═════════════════════════════════════════════════════════════════════════
// S67 — Vector console shifts load away from high-risk corridors
// ═════════════════════════════════════════════════════════════════════════
function s67(ctx, S) {
    const { lt, t, T } = S;
    const cm = camOf(S, { x: [-30, 30], z: [1.0, 1.06] });
    backdrop(ctx, S, cm, { top: '#070d22', mid: '#0d1f3c', bot: '#05080f', neb: [[500, 300, 700, P.coral, 0.09], [1300, 700, 700, P.emerald, 0.1]], seed: 67, rings: false, stars: 60 });
    ctx.save(); H.applyCamera(ctx, SW, SH, cm);
    shp(ctx, H.rrect(120, 140, 1680, 740, 34), '#08122a');
    const s = sm(prog(lt, 2.0, 4.8)), s2 = Math.sin(s * Math.PI);
    const N = {
        G1: [230, 300], G2: [230, 510], G3: [230, 720], A: [520, 290], B: [520, 510], C: [520, 730],
        D: [860, 290], E: [860, 510], F: [860, 730], L1: [1130, 300], L2: [1130, 510], L3: [1130, 720],
    };
    // high-risk corridor band
    const risk = 1 - 0.85 * s, bandCol = H.mix(P.emerald, P.coral, risk);
    ctx.save(); ctx.beginPath(); H.rrect(170, 218, 1030, 148, 26)(ctx); ctx.clip();
    ctx.fillStyle = rgba(bandCol, 0.1 + 0.05 * Math.sin(T * 3) * risk); ctx.fillRect(160, 210, 1050, 160);
    ctx.strokeStyle = rgba(bandCol, 0.28); ctx.lineWidth = 6;
    for (let x = 120 - 60 + ((T * 20) % 40); x < 1260; x += 40) { ctx.beginPath(); ctx.moveTo(x, 372); ctx.lineTo(x + 100, 212); ctx.stroke(); }
    ctx.restore();
    strokeP(ctx, H.rrect(170, 218, 1030, 148, 26), rgba(bandCol, 0.9), 3, [14, 9]);
    chip(ctx, s > 0.85 ? 'CORRIDOR RELIEVED' : 'HIGH-RISK CORRIDOR', 690, 190, { size: 18, border: bandCol, bg: P.bg_deep, k: spr(lt, 0.5), dot: bandCol });

    // edges with load weights
    const wN = 1 - 0.88 * s, wM = 0.5, wS = 0.2 + 0.8 * s;
    const E = [
        ['G1', 'A', wN], ['A', 'D', wN], ['D', 'L1', wN], ['G2', 'B', wM], ['B', 'E', wM], ['E', 'L2', wM], ['G3', 'C', wS], ['C', 'F', wS], ['F', 'L3', wS],
        ['A', 'B', 0.1 + 0.9 * s2 * 0.6], ['B', 'C', 0.1 + s2 * 0.9], ['D', 'E', 0.1 + 0.9 * s2 * 0.6], ['E', 'F', 0.1 + s2 * 0.9],
    ];
    const ek = fade(lt, 0.4, 1.0);
    E.forEach(([a, b, w], i) => {
        const A = N[a], B = N[b], north = a === 'G1' || (a === 'A' && b === 'D') || a === 'D' && b === 'L1';
        line(ctx, A[0], A[1], B[0], B[1], rgba(P.indigo, 0.85 * ek), 10);
        const col = north ? H.mix(P.emerald, P.coral, risk) : (w > 0.7 ? P.water : P.sky);
        line(ctx, A[0], A[1], B[0], B[1], rgba(col, (0.35 + 0.6 * w) * ek), 3 + 9 * w);
        if (w > 0.06 && ek > 0.5) {
            const dx = B[0] - A[0], dy = B[1] - A[1];
            H.drawBezierFlow(ctx, A[0], A[1], A[0] + dx / 3, A[1] + dy / 3, A[0] + dx * 2 / 3, A[1] + dy * 2 / 3, B[0], B[1], T + i * 0.3, P.foam, Math.max(1, Math.round(2 + 8 * w)), 3 + 2 * w, 0.35);
        }
    });
    // nodes
    const gen = ['G1', 'G2', 'G3'], loads = ['L1', 'L2', 'L3'];
    Object.entries(N).forEach(([k, p], i) => {
        const nk = spr(lt, 0.2 + i * 0.06, 0.7), isG = gen.includes(k), isL = loads.includes(k);
        const col = isG ? P.gold : isL ? P.emerald : P.sky;
        H.glow(ctx, p[0], p[1], 50 * nk, col, 0.35);
        if (isG) { const hex = []; for (let q = 0; q < 6; q++) hex.push([p[0] + Math.cos(q * TAU / 6) * 30 * nk, p[1] + Math.sin(q * TAU / 6) * 30 * nk]); shp(ctx, pp(hex), col); }
        else if (isL) { shp(ctx, H.rrect(p[0] - 22 * nk, p[1] - 22 * nk, 44 * nk, 44 * nk, 9), col); for (let q = 0; q < 3; q++) dot(ctx, p[0] - 10 * nk + q * 10, p[1] + 2, 2.6, rgba(P.bg_deep, 0.8)); }
        else shp(ctx, circ(p[0], p[1], 15 * nk), col);
    });
    H.text(ctx, 'GENERATION', 230, 790, { size: 16, font: 'PoppinsR', fill: P.gold, a: ek });
    H.text(ctx, 'LOAD CENTERS', 1130, 790, { size: 16, font: 'PoppinsR', fill: P.emerald, a: ek });
    H.arrow(ctx, 1232, 340, 1232, lerp(340, 700, s), P.emerald, 9, 0.9 * fade(lt, 1.8, 0.4));
    ctx.restore();

    // dispatch console (right)
    const px = 1290, py = 196, pw = 470, pk = spr(lt, 0.3, 0.9);
    ctx.save(); ctx.translate(px + pw / 2, py + 300); ctx.scale(pk, pk); ctx.translate(-(px + pw / 2), -(py + 300));
    ctx.beginPath(); H.rrect(px, py, pw, 590, 26)(ctx); ctx.fillStyle = rgba(P.bg_deep, 0.9); ctx.fill(); ctx.strokeStyle = rgba(P.cyan, 0.7); ctx.lineWidth = 2.5; ctx.stroke();
    H.text(ctx, 'LOAD DISPATCH · VECTOR CONSOLE', px + 28, py + 34, { size: 16, font: 'PoppinsM', align: 'left', fill: P.sky });
    const rows = [['NORTH LINE', 92 - 81 * s, bandCol], ['MID LINE', 55, P.sky], ['SOUTH LINE', 24 + 60 * s, P.emerald]];
    rows.forEach(([lab, v, col], i) => {
        const y = py + 100 + i * 100;
        H.text(ctx, lab, px + 28, y - 18, { size: 16, font: 'PoppinsR', align: 'left', fill: P.lav });
        H.text(ctx, `${Math.round(v)}%`, px + pw - 28, y - 18, { size: 28, font: 'PoppinsB', align: 'right', fill: col });
        ctx.beginPath(); H.rrect(px + 28, y + 6, pw - 56, 12, 6)(ctx); ctx.fillStyle = rgba(P.indigo, 0.6); ctx.fill();
        ctx.beginPath(); H.rrect(px + 28, y + 6, Math.max(12, (pw - 56) * v / 100), 12, 6)(ctx); ctx.fillStyle = col; ctx.fill();
        shp(ctx, circ(px + 28 + (pw - 56) * v / 100, y + 12, 15), P.foam);
    });
    H.ringGauge(ctx, px + pw / 2, py + 450, 70, risk * 100, { max: 100, col: bandCol, bg: P.indigo, lw: 14, label: `${Math.round(risk * 100)}` });
    H.text(ctx, 'RISK INDEX', px + pw / 2, py + 548, { size: 16, font: 'PoppinsR', fill: P.lav });
    ctx.restore();
    chip(ctx, 'SHIFTING LOAD SOUTH', 600, 836, { size: 19, border: P.emerald, bg: P.lab, k: spr(lt, 2.0), glow: true, dot: P.emerald });
    motes(ctx, S, { seed: 671, n: 30, col: P.water, vx: 20, vy: -4, a: 0.4, size: 2 });
    bokeh(ctx, S, 672, P.cyan, 5, 0.04);
    lowerThird(ctx, S, 'S67 · LOAD SHIFT', 'Reroute before impact', 'Power moves off the long northern corridors', P.emerald);
    finish(ctx, S, 0.5);
}

// ═════════════════════════════════════════════════════════════════════════
// S68 — Series-capacitor bank snaps inline on a transmission tower
// ═════════════════════════════════════════════════════════════════════════
function tower(ctx, x, base, h, s) {
    const top = base - h, w0 = 78 * s, w1 = 20 * s;
    const L = (f) => [x - lerp(w0, w1, f), base - h * f], R = (f) => [x + lerp(w0, w1, f), base - h * f];
    const draw = (col, lw, off) => {
        ctx.save(); ctx.translate(off, off); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = col; ctx.lineWidth = lw;
        ctx.beginPath(); let p = L(0); ctx.moveTo(p[0], p[1]); p = L(1); ctx.lineTo(p[0], p[1]); p = R(0); ctx.moveTo(p[0], p[1]); p = R(1); ctx.lineTo(p[0], p[1]);
        const n = 7;
        for (let i = 0; i < n; i++) {
            const f0 = i / n, f1 = (i + 1) / n, a = L(f0), b = R(f1), c = R(f0), d = L(f1);
            ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.moveTo(c[0], c[1]); ctx.lineTo(d[0], d[1]);
            ctx.moveTo(a[0], a[1]); ctx.lineTo(c[0], c[1]);
        }
        for (const f of [0.78, 0.92]) { const aL = L(f), aR = R(f); ctx.moveTo(aL[0] - 140 * s * (f > 0.9 ? 0.8 : 1), aL[1]); ctx.lineTo(aR[0] + 140 * s * (f > 0.9 ? 0.8 : 1), aR[1]); }
        ctx.stroke(); ctx.restore();
    };
    draw('#04070f', 12 * s, 3); draw('#6f86ad', 7 * s, 0); draw('#c7d6f0', 3 * s, -1.5);
    return { top, arms: [[base - h * 0.78, 218 * s], [base - h * 0.92, 178 * s]] };
}
function s68(ctx, S) {
    const { lt, t, T } = S;
    const cm = camOf(S, { x: [50, -50], z: [1.0, 1.08], y: [0, -14] });
    backdrop(ctx, S, cm, { top: '#060d24', mid: '#0e2a42', bot: '#0b1020', neb: [[960, 300, 800, P.cyan, 0.12], [400, 700, 600, P.emerald, 0.1]], seed: 68, ringCol: P.cyan, stars: 130 });
    ctx.save(); H.applyCamera(ctx, SW, SH, cm);
    // hills + ground
    terrain(ctx, [[-200, 800], [200, 700], [600, 770], [1000, 720], [1400, 780], [1800, 700], [2200, 800], [2200, 1200], [-200, 1200]], '#0a2036', '#050c16');
    terrain(ctx, [[-200, 900], [300, 860], [800, 905], [1300, 870], [1800, 900], [2200, 880], [2200, 1200], [-200, 1200]], '#071524', '#050c16');
    line(ctx, -100, 900, 2100, 900, rgba(P.emerald, 0.2), 3);
    const tA = tower(ctx, 380, 900, 520, 1), tB = tower(ctx, 1540, 900, 520, 1);
    const aY = tA.arms[0][0] + 14;
    for (const ix of [207, 553, 1367, 1713]) shp(ctx, H.rrect(ix - 5, aY - 18, 10, 24, 3), P.lav);
    // conductors going off-screen
    const cond = (x0, y0, x1, y1, sag, col, a) => {
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.bezierCurveTo(x0 + (x1 - x0) * 0.3, y0 + sag, x0 + (x1 - x0) * 0.7, y1 + sag, x1, y1);
        ctx.strokeStyle = rgba('#05080f', a); ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.stroke();
        ctx.strokeStyle = rgba(col, a); ctx.lineWidth = 4.5; ctx.stroke();
        return [x0, y0, x0 + (x1 - x0) * 0.3, y0 + sag, x0 + (x1 - x0) * 0.7, y1 + sag, x1, y1];
    };
    const lines = [];
    lines.push(cond(207, aY, -260, aY + 70, 70, P.lav, 1)); lines.push(cond(1713, aY, 2200, aY + 70, 70, P.lav, 1));
    // original span A→B (cut away when the bank arrives)
    const direct = 1 - sm(prog(lt, 1.7, 2.5));
    if (direct > 0.01) lines.push(cond(553, aY, 1367, aY, 90, P.lav, direct));
    // capacitor bank rises and snaps in
    const rise = spr(lt, 2.0, 1.3), dy = (1 - Math.min(1, rise)) * 300 - Math.max(0, rise - 1) * 0;
    const snap = lt > 3.2 ? 1 : 0, sa = prog(lt, 3.2, 3.8);
    const conn = sm(prog(lt, 3.0, 3.5));
    if (conn > 0.01) {
        lines.push(cond(553, aY, 808, 648, 40, P.sky, conn));
        lines.push(cond(1112, 648, 1367, aY, 40, P.sky, conn));
    }
    ctx.save(); ctx.translate(0, dy);
    H.glow(ctx, 960, 740, 380, P.cyan, 0.2 * rise);
    shp(ctx, H.rrect(780, 790, 360, 30, 8), P.slate);
    for (const lx of [800, 900, 1020, 1100]) shp(ctx, H.rrect(lx, 820, 22, 84, 6), P.lav);
    const cans = 6;
    for (let i = 0; i < cans; i++) {
        const x = 800 + i * 54, pulse = 0.5 + 0.5 * Math.sin(T * 4 - i * 0.9) * (snap ? 1 : 0.2);
        shp(ctx, H.rrect(x, 668, 42, 122, 10), i % 2 ? P.cyan : P.sky);
        fillP(ctx, H.rrect(x + 5, 700, 32, 10, 3), rgba(P.foam, 0.8));
        H.glow(ctx, x + 21, 730, 40, P.sky, 0.25 * pulse);
        fillP(ctx, H.rrect(x + 14, 668 + 122 - 14, 14, 8, 3), rgba(P.bg_deep, 0.35));
    }
    shp(ctx, H.rrect(796, 640, 328, 16, 6), P.amber);
    shp(ctx, H.rrect(796, 628, 12, 24, 4), P.gold); shp(ctx, H.rrect(1112, 628, 12, 24, 4), P.gold);
    ctx.restore();
    // flowing current on live conductors
    if (lt > 3.4) {
        lines.slice(0, 2).concat(lines.slice(direct > 0.01 ? 3 : 2)).forEach((c, i) => {
            H.drawBezierFlow(ctx, c[0], c[1], c[2], c[3], c[4], c[5], c[6], c[7], T + i * 0.2, P.water, 6, 3.4, 0.35);
        });
    }
    // snap flash
    if (lt > 3.2) {
        for (const px of [808, 1112]) {
            const ph = cl((lt - 3.2) / 0.9);
            ctx.beginPath(); ctx.arc(px, 648, 20 + ph * 110, 0, TAU); ctx.strokeStyle = rgba(P.foam, (1 - ph) * 0.95); ctx.lineWidth = 7 * (1 - ph) + 1; ctx.stroke();
            H.glow(ctx, px, 648, 150 * (1 - ph * 0.7), P.gold, 0.8 * (1 - ph));
            sparkle(ctx, px, 648, 46 * (1 - ph), P.foam, 1 - ph, T);
        }
    }
    // cut-away lens
    const lk = spr(lt, 3.5, 0.9), lx = 960, ly = 292, lr = 146 * lk;
    if (lk > 0.01) {
        line(ctx, lx, ly + lr, lx, 628 + dy, rgba(P.sky, 0.7), 2.5, [5, 8]);
        ctx.save(); ctx.beginPath(); ctx.arc(lx, ly, lr, 0, TAU); ctx.fillStyle = '#071427'; ctx.fill(); ctx.clip();
        ctx.fillStyle = RGR(ctx, lx, ly, 0, lr, [[0, rgba(P.cyan, 0.3)], [1, rgba(P.bg_deep, 0)]]); ctx.fillRect(lx - lr, ly - lr, lr * 2, lr * 2);
        const q = 0.5 + 0.5 * Math.sin(T * 4);
        shp(ctx, H.rrect(lx - 62, ly - 78, 26, 156, 6), P.sky); shp(ctx, H.rrect(lx + 36, ly - 78, 26, 156, 6), P.sky);
        for (let k = -2; k <= 2; k++) {
            const yy = ly + k * 30;
            ctx.beginPath(); ctx.moveTo(lx - 36, yy); ctx.bezierCurveTo(lx - 12, yy - 12 * (k === 0 ? 0 : 1), lx + 12, yy - 12 * (k === 0 ? 0 : 1), lx + 36, yy);
            ctx.strokeStyle = rgba(P.gold, 0.4 + 0.5 * q); ctx.lineWidth = 3; ctx.stroke();
        }
        H.text(ctx, q > 0.5 ? '+' : '−', lx - 49, ly, { size: 40, font: 'PoppinsB', fill: P.bg_deep });
        H.text(ctx, q > 0.5 ? '−' : '+', lx + 49, ly, { size: 40, font: 'PoppinsB', fill: P.bg_deep });
        H.drawBezierFlow(ctx, lx - 140, ly + 100, lx - 100, ly + 100, lx - 80, ly + 100, lx - 62, ly + 100, T, P.water, 3, 3, 0.7);
        ctx.restore();
        ctx.beginPath(); ctx.arc(lx, ly, lr + 6, 0, TAU); ctx.strokeStyle = rgba(P.sky, 0.95); ctx.lineWidth = 5; ctx.stroke();
        ctx.save(); ctx.translate(lx, ly); ctx.rotate(T * 0.5); ctx.beginPath(); ctx.arc(0, 0, lr + 20, 0, TAU); ctx.setLineDash([10, 14]); ctx.strokeStyle = rgba(P.sky, 0.5); ctx.lineWidth = 2.5; ctx.stroke(); ctx.restore();
    }
    chip(ctx, 'SERIES CAPACITOR BANK', 960, 112, { size: 22, border: P.sky, bg: P.bg_deep, k: spr(lt, 3.9), glow: true, dot: P.sky });
    chip(ctx, 'INLINE ON THE LINE', 960, 580, { size: 18, border: P.gold, bg: P.bg_deep, k: spr(lt, 3.9), dot: P.gold });
    chip(ctx, 'HIGH-VOLTAGE TRANSMISSION TOWER', 380, 410, { size: 15, font: 'PoppinsR', border: P.indigo, k: spr(lt, 0.8) });
    ctx.restore();
    motes(ctx, S, { seed: 681, n: 36, col: P.sky, vx: 14, vy: -10, a: 0.45, size: 2.4 });
    bokeh(ctx, S, 682, P.cyan, 5, 0.04);
    lowerThird(ctx, S, 'S68 · THE HARDWARE', 'Series capacitors', 'A bank snaps inline on the transmission line', P.sky);
    finish(ctx, S, 0.5);
}

// ═════════════════════════════════════════════════════════════════════════
// S69 — AC waves glide through the capacitor; coral DC spikes bounce away
// ═════════════════════════════════════════════════════════════════════════
function s69(ctx, S) {
    const { lt, t, T } = S;
    const cm = camOf(S, { x: [40, -40], z: [1.0, 1.07] });
    backdrop(ctx, S, cm, { top: '#060c22', mid: '#0c2140', bot: '#05080f', neb: [[400, 430, 600, P.sky, 0.12], [400, 660, 600, P.coral, 0.1], [1500, 430, 600, P.emerald, 0.1]], seed: 69, rings: false, stars: 80 });
    ctx.save(); H.applyCamera(ctx, SW, SH, cm);
    const cx = 960, ACY = 430, DCY = 650, xl = cx - 62, xr = cx + 62;
    const bAC = beat(/^(alternating|current|glide)/, t), bDC = beat(/^(blocking|direct|steady)/, t);

    // wires
    for (const y of [ACY, DCY]) {
        shp(ctx, H.rrect(100, y - 7, xl - 100, 14, 7), P.slate);
        shp(ctx, H.rrect(xr, y - 7, 1820 - xr, 14, 7), P.slate);
    }
    // gap glow + alternating field
    const gk = spr(lt, 0.3, 0.9);
    ctx.fillStyle = LGR(ctx, xl, 0, xr, 0, [[0, rgba(P.cyan, 0.34 * gk)], [0.5, rgba(P.sky, 0.12 * gk)], [1, rgba(P.cyan, 0.34 * gk)]]);
    ctx.fillRect(xl, 300, xr - xl, 480);
    const ph = Math.sin(T * 5);
    for (let i = 0; i < 9; i++) {
        const y = 340 + i * 52, wob = Math.sin(T * 5 + i * 0.4);
        ctx.beginPath(); ctx.moveTo(xl, y); ctx.bezierCurveTo(xl + 36, y - 14, xr - 36, y - 14, xr, y);
        ctx.strokeStyle = rgba(P.sky, 0.25 + 0.4 * Math.abs(wob) * (y < 540 ? 1 : 0.3)); ctx.lineWidth = 3; ctx.setLineDash([8, 8]); ctx.lineDashOffset = -T * 40 * Math.sign(ph || 1); ctx.stroke(); ctx.setLineDash([]);
    }

    // AC lane — sine continues on both sides with the same amplitude
    const wk = sm(prog(lt, 0.5, 1.4));
    const acPath = (x0, x1, amp) => {
        ctx.beginPath();
        for (let x = x0; x <= x1; x += 6) { const y = ACY + amp * Math.sin(x * 0.026 - T * 6.5); if (x === x0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
    };
    additive(ctx, () => {
        acPath(120, xl, 46 * wk); ctx.strokeStyle = rgba(P.sky, 0.25 + 0.2 * bAC); ctx.lineWidth = 20; ctx.lineCap = 'round'; ctx.stroke();
        acPath(xr, 1800, 44 * wk); ctx.stroke();
    });
    for (const [a, b, am] of [[120, xl, 46], [xr, 1800, 44]]) { acPath(a, b, am * wk); ctx.strokeStyle = P.water; ctx.lineWidth = 6; ctx.stroke(); acPath(a, b, am * wk); ctx.strokeStyle = rgba(P.foam, 0.9); ctx.lineWidth = 2; ctx.stroke(); }
    // ghost wave across the gap (alternating field)
    ctx.save(); ctx.beginPath(); ctx.rect(xl, 0, xr - xl, SH); ctx.clip(); acPath(xl, xr, 45 * wk); ctx.strokeStyle = rgba(P.foam, 0.6); ctx.lineWidth = 3; ctx.setLineDash([6, 8]); ctx.stroke(); ctx.restore();
    for (let i = 0; i < 8; i++) {
        const x = 160 + fr(T * 0.16 + i / 8) * 1620; if (x > xl - 10 && x < xr + 10) continue;
        const y = ACY + 46 * wk * Math.sin(x * 0.026 - T * 6.5);
        H.glow(ctx, x, y, 28, P.foam, 0.5); dot(ctx, x, y, 5, P.foam);
    }

    // DC lane — spikes march in, hit the plate, bounce back
    const v = 520, tt = (xl - 16 - 120) / v, per = tt + 1.0;
    line(ctx, xr, DCY, 1800, DCY, rgba(P.coral, 0.25), 3, [3, 12]);
    for (let i = 0; i < 4; i++) {
        const p = fr(T / per + i / 4) * per;
        let x, fd, dir;
        if (p < tt) { x = 120 + p * v; fd = 1; dir = 1; }
        else {
            const bp = p - tt; x = xl - 16 - bp * v * 0.7; fd = Math.max(0, 1 - bp / 0.95); dir = -1;
            if (bp < 0.35) {
                const f = 1 - bp / 0.35;
                H.glow(ctx, xl - 6, DCY, 120 * f + 20, P.coral, 0.9 * f);
                const r = H.rng(6900 + i * 7 + Math.floor(T / per + i / 4));
                for (let q = 0; q < 10; q++) { const a = -Math.PI + (r() - 0.5) * 2.2, d = bp * (200 + r() * 260); sparkle(ctx, xl - 8 + Math.cos(a) * d, DCY + Math.sin(a) * d * 0.9, 10 * f, r() > 0.5 ? P.gold : P.coral, f, r() * 3); }
            }
        }
        const sh = 70 * fd * (0.85 + 0.15 * bDC);
        additive(ctx, () => { H.glow(ctx, x, DCY - sh * 0.4, 70, P.coral, 0.5 * fd); });
        ctx.beginPath(); ctx.moveTo(x - 26 * dir, DCY); ctx.lineTo(x, DCY - sh); ctx.lineTo(x + 8 * dir, DCY); ctx.closePath();
        ctx.fillStyle = rgba(P.coral, 0.95 * fd); ctx.fill();
        ctx.beginPath(); ctx.moveTo(x - 12 * dir, DCY); ctx.lineTo(x, DCY - sh * 0.8); ctx.lineTo(x + 3 * dir, DCY); ctx.closePath(); ctx.fillStyle = rgba(P.foam, 0.8 * fd); ctx.fill();
    }

    // capacitor plates (front)
    const pk = spr(lt, 0.1, 0.9);
    for (const px of [xl - 34, xr]) shp(ctx, H.rrect(px, 300 + (1 - pk) * 80, 34, 480 * pk, 10), P.sky);
    // charge symbols flip with AC
    const pos = ph > 0;
    for (const y of [ACY]) {
        H.text(ctx, pos ? '+' : '−', xl - 17, y, { size: 38, font: 'PoppinsB', fill: P.bg_deep });
        H.text(ctx, pos ? '−' : '+', xr + 17, y, { size: 38, font: 'PoppinsB', fill: P.bg_deep });
    }
    H.text(ctx, '0', xl - 17, DCY, { size: 34, font: 'PoppinsB', fill: P.coral });
    H.text(ctx, '0', xr + 17, DCY, { size: 34, font: 'PoppinsB', fill: P.coral });

    // verdict badges
    const ok = spr(lt, 2.8, 0.7), no = spr(lt, 3.6, 0.7);
    ctx.save(); ctx.translate(1700, ACY - 100); ctx.scale(ok, ok);
    shp(ctx, circ(0, 0, 34), P.emerald); ctx.beginPath(); ctx.moveTo(-14, 2); ctx.lineTo(-4, 13); ctx.lineTo(16, -11); ctx.strokeStyle = P.foam; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke(); ctx.restore();
    ctx.save(); ctx.translate(1700, DCY - 100); ctx.scale(no, no);
    shp(ctx, circ(0, 0, 34), P.coral); ctx.beginPath(); ctx.moveTo(-13, -13); ctx.lineTo(13, 13); ctx.moveTo(13, -13); ctx.lineTo(-13, 13); ctx.strokeStyle = P.foam; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.stroke(); ctx.restore();
    chip(ctx, 'AC  ·  GLIDES THROUGH', 480, 330, { size: 22, border: P.sky, bg: P.bg_deep, k: spr(lt, 1.2) * (1 + 0.08 * bAC), glow: true, dot: P.water });
    chip(ctx, 'DC  ·  BLOCKED', 480, 760, { size: 22, border: P.coral, bg: '#2a0f22', k: spr(lt, 1.8) * (1 + 0.08 * bDC), glow: true, dot: P.coral });
    chip(ctx, 'STEADY DC FROM THE STORM', 1200, 735, { size: 15, font: 'PoppinsR', border: P.indigo, k: spr(lt, 2.2) });
    chip(ctx, 'NORMAL AC KEEPS FLOWING', 1380, 345, { size: 15, font: 'PoppinsR', border: P.indigo, k: spr(lt, 2.0) });
    ctx.restore();
    chip(ctx, 'SERIES CAPACITOR · A GATE ONLY AC CAN PASS', 960, 150, { size: 20, border: P.cyan, bg: P.bg_deep, k: spr(lt, 0.2), dot: P.cyan });
    motes(ctx, S, { seed: 691, n: 38, col: P.sky, vx: 40, vy: -4, a: 0.45, size: 2.4 });
    bokeh(ctx, S, 692, P.coral, 4, 0.04);
    lowerThird(ctx, S, 'S69 · AC IN, DC OUT', 'Let the AC glide through', 'Steady direct current bounces off the plates', P.water);
    finish(ctx, S, 0.5);
}

// ═════════════════════════════════════════════════════════════════════════
// S70 — Controlled decoupling: transformer switches open into emerald standby
// ═════════════════════════════════════════════════════════════════════════
function s70(ctx, S) {
    const { lt, t, T } = S;
    const cm = camOf(S, { x: [40, -40], z: [1.0, 1.07], y: [0, -10] });
    const safe = sm(prog(lt, 3.0, 4.2));
    backdrop(ctx, S, cm, { top: H.mix('#10091f', '#06142a', safe), mid: H.mix('#241031', '#0b2a38', safe), bot: '#050a12', neb: [[300, 800, 700, P.coral, 0.2 * (1 - safe)], [960, 600, 800, P.emerald, 0.22 * safe]], seed: 70, ringCol: P.emerald, stars: 110 });
    ctx.save(); H.applyCamera(ctx, SW, SH, cm);
    const tx = 960, ground = 860;
    terrain(ctx, [[-200, 860], [300, 835], [900, 865], [1500, 830], [2200, 860], [2200, 1200], [-200, 1200]], '#0a1d30', '#050c16');
    line(ctx, -100, ground, 2100, ground, rgba(P.emerald, 0.2), 3);
    const opn = spr(lt, 2.4, 1.0);
    const bDec = beat(/^(decouple|transformers?)/, t);

    // GIC wisps crawling in along the ground
    const wisp = (i) => {
        const pts = [];
        for (let x = -100; x <= 960; x += 24) { const lim = 960 - 330; pts.push([x, ground - 10 + Math.sin(x * 0.03 + T * 3 + i) * 9 * (1 - i * 0.1)]); void lim; }
        return pts;
    };
    for (let i = 0; i < 3; i++) {
        const pts = wisp(i), cut = safe > 0.5 ? 960 - 345 : 960;
        ctx.beginPath(); pts.forEach((p, k) => { if (p[0] > cut) return; if (k) ctx.lineTo(p[0], p[1] + i * 7); else ctx.moveTo(p[0], p[1]); });
        ctx.strokeStyle = rgba(P.coral, 0.55 - i * 0.12); ctx.lineWidth = 5 - i; ctx.stroke();
        const n = 7;
        for (let q = 0; q < n; q++) {
            const x = -100 + fr(T * 0.2 + q / n + i * 0.13) * 1060; if (x > cut) continue;
            const y = ground - 10 + Math.sin(x * 0.03 + T * 3 + i) * 9 + i * 7;
            H.glow(ctx, x, y, 26, P.coral, 0.6); dot(ctx, x, y, 3.6, P.coral);
        }
    }
    chip(ctx, 'GEOMAGNETIC CURRENTS (GIC)', 330, 806, { size: 16, border: P.coral, bg: '#2a0f22', k: spr(lt, 0.8), dot: P.coral });

    // transformer
    const alarm = (1 - safe) * (0.5 + 0.5 * Math.sin(T * 8));
    H.glow(ctx, tx, 650, 340, H.mix(P.amber, P.emerald, safe), 0.25 + 0.2 * alarm + 0.1 * safe);
    for (let i = 0; i < 5; i++) { shp(ctx, H.rrect(1126 + i * 24, 560, 16, 210, 7), '#3a4a7c'); shp(ctx, H.rrect(698 - i * 24, 560, 16, 210, 7), '#3a4a7c'); }
    shp(ctx, H.rrect(790, 520, 340, 280, 26), '#2e3d6d');
    shp(ctx, H.rrect(790, 520, 340, 40, 20), '#4a5b95');
    shp(ctx, H.rrect(800, 800, 320, 26, 8), P.slate);
    for (const bx of [860, 960, 1060]) {
        shp(ctx, pp([[bx - 20, 520], [bx + 20, 520], [bx + 10, 420], [bx - 10, 420]]), P.lav);
        for (let q = 0; q < 4; q++) shp(ctx, H.ell(bx, 505 - q * 24, 26 - q * 3, 7), '#d8b4dc');
        shp(ctx, H.rrect(bx - 11, 404, 22, 18, 5), P.gold);
    }
    // status face
    const stCol = H.mix(P.amber, P.emerald, safe);
    shp(ctx, circ(tx, 660, 62), '#0b1228');
    H.glow(ctx, tx, 660, 90, stCol, 0.5);
    ctx.beginPath(); ctx.arc(tx, 660, 50, -Math.PI * 0.8, -Math.PI * 0.8 + (1 - 0.85 * safe) * Math.PI * 1.6); ctx.strokeStyle = stCol; ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.stroke();
    dot(ctx, tx, 660, 9 + 2 * Math.sin(T * (safe > 0.5 ? 2 : 9)), rgba(stCol, 1));
    // conductors to bushings
    const topY = 404;
    const lineP = (x0, y0, x1, y1, sag) => { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.bezierCurveTo(x0 + (x1 - x0) * 0.3, y0 + sag, x0 + (x1 - x0) * 0.7, y1 + sag, x1, y1); };
    for (const bx of [860, 960, 1060]) { lineP(bx, topY, bx, topY - 70, 0); ctx.strokeStyle = rgba(P.lav, 0.9); ctx.lineWidth = 5; ctx.stroke(); }
    lineP(560, 420, 860, topY, 50); ctx.strokeStyle = rgba('#05080f', 1); ctx.lineWidth = 9; ctx.stroke(); ctx.strokeStyle = rgba(P.lav, 1); ctx.lineWidth = 4.5; ctx.stroke();

    // disconnect switch (left)
    const hx = 330, hy = 420, bl = 230, openA = -0.98 * Math.min(1.12, opn);
    for (const px of [hx, hx + bl]) {
        shp(ctx, H.rrect(px - 14, hy, 28, 92, 6), P.lav);
        for (let q = 0; q < 4; q++) shp(ctx, H.ell(px, hy + 16 + q * 20, 22, 6), '#d8b4dc');
        shp(ctx, H.rrect(px - 18, hy - 16, 36, 20, 6), P.gold);
    }
    lineP(-200, 440, hx, hy - 6, 40); ctx.strokeStyle = '#05080f'; ctx.lineWidth = 9; ctx.stroke(); ctx.strokeStyle = P.lav; ctx.lineWidth = 4.5; ctx.stroke();
    lineP(hx + bl, hy - 6, 560, 420, 10); ctx.strokeStyle = '#05080f'; ctx.lineWidth = 9; ctx.stroke(); ctx.strokeStyle = rgba(P.lav, 1); ctx.lineWidth = 4.5; ctx.stroke();
    ctx.save(); ctx.translate(hx, hy - 8); ctx.rotate(openA);
    shp(ctx, H.rrect(0, -8, bl, 16, 8), P.foam);
    dot(ctx, 0, 0, 12, P.gold);
    ctx.restore();
    // flow while closed
    const closed = 1 - sm(prog(lt, 2.3, 2.7));
    if (closed > 0.05) {
        H.drawBezierFlow(ctx, -200, 440, -60, 470, 200, 470, hx, hy - 6, T, P.gold, 8, 3.6, 0.4);
        H.drawBezierFlow(ctx, hx, hy - 8, hx + 80, hy - 8, hx + 150, hy - 8, hx + bl, hy - 8, T, P.gold, 4, 3.6, 0.6);
        H.drawBezierFlow(ctx, hx + bl, hy - 6, hx + bl + 100, hy + 10, hx + 200, hy + 6, 560, 420, T, P.gold, 4, 3.6, 0.5);
    } else {
        H.drawBezierFlow(ctx, -200, 440, -60, 470, 200, 470, hx, hy - 6, T, P.amber, 4, 3, 0.15);
    }
    // open-arc spark
    const sd = lt - 2.5;
    if (sd > 0 && sd < 0.6) { const f = 1 - sd / 0.6; H.glow(ctx, hx + bl - 6, hy - 10, 120 * f + 20, P.sky, 0.9 * f); sparkle(ctx, hx + bl - 6, hy - 10, 50 * f, P.foam, f, T * 3); }

    // emerald standby bubble
    const bk = spr(lt, 3.1, 1.1);
    if (bk > 0.01) {
        const br = 345 * bk;
        ctx.beginPath(); ctx.arc(tx, 650, br, 0, TAU); ctx.fillStyle = RGR(ctx, tx, 650, br * 0.5, br, [[0, rgba(P.emerald, 0.0)], [1, rgba(P.emerald, 0.26)]]); ctx.fill();
        ctx.beginPath(); ctx.arc(tx, 650, br, 0, TAU); ctx.strokeStyle = rgba(P.water, 0.95); ctx.lineWidth = 5; ctx.stroke();
        ctx.save(); ctx.beginPath(); ctx.arc(tx, 650, br, 0, TAU); ctx.clip();
        ctx.strokeStyle = rgba(P.water, 0.16); ctx.lineWidth = 2;
        for (let a = 0; a < 7; a++) { const ang = a * 0.45 + T * 0.1; ctx.beginPath(); ctx.ellipse(tx, 650, br, br * Math.abs(Math.sin(ang)), 0, 0, TAU); ctx.stroke(); }
        ctx.restore();
        // coral bounces off the shield
        for (let q = 0; q < 6; q++) {
            const ph = fr(T * 0.5 + q / 6), x = tx - br - 10 - ph * 0, y = ground - 12 - ((q * 37) % 60);
            const bx = x - 40 * Math.sin(ph * Math.PI) - ph * 60; void bx;
            if (ph < 0.3) { sparkle(ctx, tx - br + 2, ground - 20 - q * 8, 18 * (1 - ph / 0.3), P.coral, 1 - ph / 0.3, T + q); }
            void y;
        }
    }
    chip(ctx, 'DISCONNECT SWITCH', hx + bl / 2, 570, { size: 19, border: P.sky, bg: P.bg_deep, k: spr(lt, 0.6), glow: true });
    chip(ctx, lt > 2.6 ? 'OPEN · SAFE' : 'CLOSED · EXPOSED', hx + bl / 2, 618, { size: 16, font: 'PoppinsR', border: lt > 2.6 ? P.emerald : P.amber, bg: P.bg_deep, k: spr(lt, 0.8), dot: lt > 2.6 ? P.emerald : P.amber });
    chip(ctx, 'TRANSFORMER', tx, 262, { size: 22, border: P.lav, bg: P.bg_deep, k: spr(lt, 0.4) * (1 + 0.1 * bDec) });
    ctx.restore();

    // standby status + GIC gauge (screen space)
    const sk = spr(lt, 3.6, 0.9);
    chip(ctx, 'STANDBY · PROTECTED', 1500, 230, { size: 26, font: 'PoppinsB', border: P.emerald, bg: P.lab, k: sk, glow: true, dot: P.emerald });
    const gk = spr(lt, 1.0, 0.8);
    ctx.save(); ctx.translate(1560, 480); ctx.scale(gk, gk);
    H.glow(ctx, 0, 0, 150, stCol, 0.2);
    H.ringGauge(ctx, 0, 0, 84, 82 - 76 * sm(prog(lt, 2.6, 4.6)), { max: 100, col: stCol, bg: P.indigo, lw: 16, label: `${Math.round(82 - 76 * sm(prog(lt, 2.6, 4.6)))}` });
    ctx.restore();
    chip(ctx, 'GIC EXPOSURE', 1560, 600, { size: 16, font: 'PoppinsR', border: stCol, k: gk });
    motes(ctx, S, { seed: 701, n: 36, col: safe > 0.5 ? P.water : P.coral, vx: 10, vy: -10, a: 0.45, size: 2.4 });
    bokeh(ctx, S, 702, safe > 0.5 ? P.emerald : P.coral, 5, 0.05);
    lowerThird(ctx, S, 'S70 · EMERGENCY MOVE', 'Decouple the transformer', 'Open the switch — park it safely in standby', P.emerald);
    finish(ctx, S, 0.5);
}

// ═════════════════════════════════════════════════════════════════════════
// S71 — Grid splits into resilient glowing micro-islands
// ═════════════════════════════════════════════════════════════════════════
const MX2 = (x) => 330 + x * 13.6, MY2 = (y) => 205 + y * 10.4;
function s71(ctx, S) {
    const { lt, t, T } = S;
    const cm = camOf(S, { z: [1.04, 1.0], x: [-20, 20] });
    backdrop(ctx, S, cm, { top: '#060c20', mid: '#0b1b36', bot: '#04070f', neb: [[960, 540, 900, P.emerald, 0.12], [300, 300, 500, P.violet, 0.3]], seed: 71, ringCol: P.lav, stars: 100 });
    ctx.save(); H.applyCamera(ctx, SW, SH, cm);
    const cols = ISL_COL();
    const sep = spr(lt, 3.0, 1.3), sepc = cl(sep, 0, 1.15);
    // centroids
    const cen = [0, 1, 2, 3, 4].map((id) => { const m = GN.filter((n) => n[2] === id); return [m.reduce((a, n) => a + n[0], 0) / m.length, m.reduce((a, n) => a + n[1], 0) / m.length]; });
    const mc = [GN.reduce((a, n) => a + n[0], 0) / GN.length, GN.reduce((a, n) => a + n[1], 0) / GN.length];
    const off = cen.map((c) => { const dx = (c[0] - mc[0]), dy = (c[1] - mc[1]), L = Math.hypot(dx, dy) || 1; return [dx / L * 62 * sepc * 1.0 + dx * 2.1 * sepc, dy / L * 40 * sepc + dy * 2.6 * sepc]; });
    const pos = (i) => { const n = GN[i]; return [MX2(n[0]) + off[n[2]][0], MY2(n[1]) + off[n[2]][1]]; };

    // faint continent
    const op = OUTLINE.map((p) => [MX2(p[0]), MY2(p[1])]);
    fillP(ctx, sp(op), rgba(P.indigo, 0.22 * (1 - 0.6 * sepc)));
    strokeP(ctx, sp(op), rgba(P.sky, 0.25 * (1 - 0.7 * sepc)), 3, [10, 10]);
    // island bubbles
    for (let id = 0; id < 5; id++) {
        const members = GN.map((n, i) => [n, i]).filter((q) => q[0][2] === id).map((q) => pos(q[1]));
        const c = [members.reduce((a, p) => a + p[0], 0) / members.length, members.reduce((a, p) => a + p[1], 0) / members.length];
        const rad = Math.max(...members.map((p) => Math.hypot(p[0] - c[0], p[1] - c[1]))) + 62;
        const bk = sm(prog(lt, 3.3 + id * 0.15, 4.2 + id * 0.15)), br = rad * (1 + 0.025 * Math.sin(T * 1.6 + id * 1.3));
        if (bk > 0.01) {
            ctx.beginPath(); ctx.arc(c[0], c[1], br * bk, 0, TAU); ctx.fillStyle = RGR(ctx, c[0], c[1], br * 0.3, br, [[0, rgba(cols[id], 0.04 * bk)], [1, rgba(cols[id], 0.24 * bk)]]); ctx.fill();
            ctx.save(); ctx.translate(c[0], c[1]); ctx.rotate(T * 0.15 * (id % 2 ? -1 : 1)); ctx.beginPath(); ctx.arc(0, 0, br * bk, 0, TAU); ctx.setLineDash([16, 12]); ctx.strokeStyle = rgba(cols[id], 0.9 * bk); ctx.lineWidth = 4; ctx.stroke(); ctx.restore();
            chip(ctx, `MICRO-GRID ${id + 1}`, c[0], c[1] - br - 6, { size: 14, font: 'PoppinsM', border: cols[id], bg: P.bg_deep, k: spr(lt, 4.0 + id * 0.18), a: 1 });
        }
    }
    // edges
    GE.forEach(([a, b, cross], i) => {
        const A = pos(a), B = pos(b);
        const bt = 2.0 + H.hash(i * 1.7) * 1.0, intact = lt < bt;
        if (!cross) {
            const col = lt < 2.0 ? P.gold : cols[GN[a][2]];
            line(ctx, A[0], A[1], B[0], B[1], rgba(col, 0.75), 4);
            H.drawBezierFlow(ctx, A[0], A[1], lerp(A[0], B[0], 0.33), lerp(A[1], B[1], 0.33), lerp(A[0], B[0], 0.66), lerp(A[1], B[1], 0.66), B[0], B[1], T + i * 0.2, P.foam, 2, 2.6, 0.3);
        } else if (intact) {
            const warn = 0.55 + 0.45 * Math.sin(T * 10 + i);
            line(ctx, A[0], A[1], B[0], B[1], rgba(lt > bt - 0.7 ? P.coral : P.gold, 0.8 * (lt > bt - 0.7 ? warn : 1)), 4.5);
            H.drawBezierFlow(ctx, A[0], A[1], lerp(A[0], B[0], 0.33), lerp(A[1], B[1], 0.33), lerp(A[0], B[0], 0.66), lerp(A[1], B[1], 0.66), B[0], B[1], T + i * 0.2, P.foam, 2, 2.6, 0.3);
        } else {
            const d = lt - bt, f = Math.max(0, 1 - d / 1.2), mx = (A[0] + B[0]) / 2, my = (A[1] + B[1]) / 2;
            // retracting stubs
            const r = Math.min(1, d / 0.6) * 0.38;
            line(ctx, A[0], A[1], lerp(A[0], mx, 1 - r * 2.2 * 0 - r), lerp(A[1], my, 1 - r), rgba(P.coral, 0.6 * f), 4);
            line(ctx, B[0], B[1], lerp(B[0], mx, 1 - r), lerp(B[1], my, 1 - r), rgba(P.coral, 0.6 * f), 4);
            if (d < 0.7) { const g = 1 - d / 0.7; H.glow(ctx, mx, my, 70 * g + 10, P.coral, 0.8 * g); sparkle(ctx, mx, my, 26 * g, P.foam, g, T * 4); }
        }
    });
    // nodes
    GN.forEach((n, i) => {
        const p = pos(i), col = lt < 2.0 ? P.gold : cols[n[2]], nk = spr(lt, 0.1 + i * 0.03, 0.6);
        H.glow(ctx, p[0], p[1], 34 * nk, col, 0.45 + 0.1 * Math.sin(T * 2 + i));
        shp(ctx, circ(p[0], p[1], 9 * nk * (1 + 0.1 * Math.sin(T * 3 + i))), col);
        dot(ctx, p[0], p[1], 3, rgba(P.foam, nk));
    });
    ctx.restore();

    const hk = sm(prog(lt, 3.0, 3.6));
    chip(ctx, lt < 2.0 ? 'ONE GIANT GRID' : lt < 3.4 ? 'ISOLATING…' : '5 PROTECTED ISLANDS', 960, 150, { size: 22, border: lt < 3.4 ? P.coral : P.emerald, bg: P.bg_deep, k: spr(lt, 0.3), glow: true, dot: lt < 3.4 ? P.coral : P.emerald });
    kinetic(ctx, 'SPLIT, DON’T COLLAPSE', 960, 212, 50, lt, 3.2, { fill: P.foam, stag: 0.03 });
    motes(ctx, S, { seed: 711, n: 36, col: P.water, vx: 8, vy: -12, a: 0.45, size: 2.4 });
    bokeh(ctx, S, 712, P.emerald, 5, 0.05 * hk);
    lowerThird(ctx, S, 'S71 · MICRO-ISLANDS', 'One grid becomes many', 'Smaller islands keep the lights on', P.lav);
    finish(ctx, S, 0.5);
}

// ═════════════════════════════════════════════════════════════════════════
// S72 — CME washes overhead; harmless auroras above glowing city islands
// ═════════════════════════════════════════════════════════════════════════
function city(ctx, S, cx, base, seed, width, k, tShut) {
    const { lt, T } = S;
    const r = H.rng(seed);
    const bob = Math.sin(T * 0.9 + seed) * 7;
    const y0 = base + bob;
    // floating rock
    H.glow(ctx, cx, y0 + 70, width * 0.9, P.emerald, 0.22 * k);
    shp(ctx, sp([[cx - width, y0], [cx - width * 0.8, y0 + 40], [cx - width * 0.4, y0 + 90], [cx - 40, y0 + 150], [cx + 10, y0 + 120], [cx + width * 0.45, y0 + 80], [cx + width * 0.85, y0 + 36], [cx + width, y0]]), '#14324a');
    shp(ctx, H.rrect(cx - width, y0 - 12, width * 2, 22, 11), '#1d5a52');
    // towers
    const nb = 9;
    for (let i = 0; i < nb; i++) {
        const bx = cx - width * 0.85 + (i + 0.5) * (width * 1.7 / nb), bw = 30 + r() * 22, bh = (60 + r() * 150) * (1 - Math.abs(i - nb / 2) / nb * 0.5) * k;
        shp(ctx, H.rrect(bx - bw / 2, y0 - 10 - bh, bw, bh, 4), i % 2 ? '#1b3558' : '#22406a');
        for (let wy = 0; wy < bh - 16; wy += 18) for (let wx = 0; wx < bw - 8; wx += 12) {
            const on = H.hash(seed * 13 + i * 31 + wy * 0.7 + wx * 1.3 + Math.floor(T * 0.5 + wx)) > 0.35;
            if (on) { ctx.fillStyle = rgba(P.gold, 0.85); ctx.fillRect(bx - bw / 2 + 5 + wx, y0 - 10 - bh + 8 + wy, 6, 9); }
        }
    }
    // dome
    const dr = width * 1.12, dh = 230 * k;
    const domeP = (c) => { c.ellipse(cx, y0 - 10, dr, dh, 0, Math.PI, TAU); c.closePath(); };
    ctx.save(); ctx.beginPath(); domeP(ctx); ctx.fillStyle = RGR(ctx, cx, y0 - 10, dh * 0.3, dh, [[0, rgba(P.emerald, 0.02)], [1, rgba(P.water, 0.22)]]); ctx.fill(); ctx.clip();
    // shutters closing from the top
    const sk = sm(prog(lt, tShut, tShut + 2.2));
    for (let j = 0; j < 14; j++) {
        const loc = cl(sk * 15 - j, 0, 1), yy = y0 - 10 - dh + j * (dh / 14);
        ctx.fillStyle = rgba(P.water, 0.28 * loc); ctx.fillRect(cx - dr, yy, dr * 2, dh / 14 - 3);
    }
    ctx.restore();
    ctx.beginPath(); ctx.ellipse(cx, y0 - 10, dr, dh, 0, Math.PI, TAU); ctx.strokeStyle = rgba(P.water, 0.9); ctx.lineWidth = 4; ctx.stroke();
    return { cx, topY: y0 - 10 - dh, dr, y0 };
}
function s72(ctx, S) {
    const { lt, t, T } = S;
    const cm = camOf(S, { x: [30, -30], z: [1.0, 1.06], y: [10, -10] });
    const boost = sm(prog(lt, 0.6, 4.0));
    backdrop(ctx, S, cm, { top: '#040a1c', mid: H.mix('#0a1c33', '#0d3340', boost), bot: '#0b1e2e', neb: [[960, 220, 900, P.emerald, 0.16 * boost], [400, 260, 600, P.magenta, 0.14 * boost], [1500, 240, 600, P.water, 0.16 * boost]], seed: 72, rings: false, stars: 190, dx: 2 });
    ctx.save(); H.applyCamera(ctx, SW, SH, cm);

    // far mountains
    terrain(ctx, [[-200, 800], [100, 650], [400, 730], [700, 620], [1000, 740], [1300, 640], [1600, 730], [1900, 630], [2200, 800], [2200, 1200], [-200, 1200]], '#0b2236', '#050c16');
    terrain(ctx, [[-200, 900], [300, 800], [700, 870], [1100, 790], [1500, 870], [1900, 800], [2200, 900], [2200, 1200], [-200, 1200]], '#08182a', '#050c16');

    // aurora curtains
    const front = lerp(-500, 2500, prog(lt, 0.0, 6.0));
    additive(ctx, () => {
        const curt = [[P.water, 300, 0.5], [P.emerald, 360, 0.42], [P.magenta, 250, 0.22]];
        curt.forEach(([col, by, al], k) => {
            for (let x = -40; x < SW + 40; x += 10) {
                const y0 = by + Math.sin(x * 0.0042 + T * 0.45 + k * 1.7) * 52 + Math.sin(x * 0.011 - T * 0.3) * 18;
                const hh = 190 + 100 * Math.sin(x * 0.013 - T * 0.8 + k * 2) + 40 * Math.sin(x * 0.03 + T * 1.3);
                const passed = sm((front - x) / 500 + 0.3);
                const a = al * (0.35 + 0.65 * boost) * (0.45 + 0.55 * passed) * (0.7 + 0.3 * Math.sin(x * 0.02 + T * 2 + k));
                ctx.fillStyle = LGR(ctx, 0, y0 - hh, 0, y0 + hh * 0.4, [[0, rgba(col, 0)], [0.55, rgba(col, a)], [0.85, rgba(P.foam, a * 0.35)], [1, rgba(col, 0)]]);
                ctx.fillRect(x, y0 - hh, 10, hh * 1.4);
            }
        });
    });
    // CME shock-wave sweeping overhead (translucent ripples)
    for (let k = 0; k < 6; k++) {
        const fx = front - k * 120;
        ctx.beginPath();
        for (let y = -40; y <= 520; y += 20) {
            const x = fx + Math.sin(y * 0.02 + T * 2 + k) * 24 + (y - 240) * (y - 240) * -0.0012 + 120;
            if (y === -40) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = rgba(k % 2 ? P.magenta : P.coral, (0.5 - k * 0.07)); ctx.lineWidth = 14 - k * 2; ctx.lineCap = 'round'; ctx.stroke();
    }
    for (const gy of [60, 200, 340, 470]) H.glow(ctx, front + 20, gy, 430, P.coral, 0.2);

    // islands
    const cs = [[400, 835, 6201, 190], [960, 800, 6202, 230], [1520, 840, 6203, 190]];
    const doms = cs.map((c, i) => city(ctx, S, c[0], c[1], c[2], c[3], spr(lt, 0.2 + i * 0.25, 1.0), 3.8 + i * 0.4));
    // plasma meeting the domes: ripple + dissolve into harmless sparkle
    doms.forEach((d, i) => {
        const hitT = (d.cx + 500) / 3000 * 6.0, hd = lt - hitT;
        if (hd > 0 && hd < 1.6) {
            const f = 1 - hd / 1.6;
            ctx.beginPath(); ctx.ellipse(d.cx, d.y0 - 10, d.dr * (1 + 0.04 * (1 - f)), 230 * (1 + 0.04 * (1 - f)), 0, Math.PI + 0.3, TAU - 0.3);
            ctx.strokeStyle = rgba(P.foam, 0.9 * f); ctx.lineWidth = 9 * f + 1; ctx.stroke();
            H.glow(ctx, d.cx, d.topY + 20, 280 * f + 60, P.emerald, 0.5 * f);
            const r = H.rng(7200 + i);
            for (let q = 0; q < 14; q++) { const a = Math.PI + 0.3 + r() * (Math.PI - 0.6), dd = d.dr * (1.02 + (1 - f) * 0.3 * r()); sparkle(ctx, d.cx + Math.cos(a) * dd, d.y0 - 10 + Math.sin(a) * 230 * (1.02 + (1 - f) * 0.2), 12 * f * (0.5 + r()), P.water, f, T * 2 + q); }
        }
    });
    ctx.restore();

    // closing line
    const k1 = fade(lt, 3.4, 0.8), k2 = fade(lt, 4.8, 0.9);
    kinetic(ctx, "You can't stop the wave.", 960, 150, 56, lt, 3.0, { fill: P.foam, font: 'PoppinsB', stroke: rgba('#04101c', 0.75), sw: 8, stag: 0.025 });
    kinetic(ctx, 'But you can close the shutters before it hits the glass.', 960, 222, 36, lt, 4.5, { fill: P.gold, font: 'PoppinsM', stroke: rgba('#04101c', 0.75), sw: 6, stag: 0.014 });
    void k1; void k2;
    chip(ctx, 'HARMLESS AURORAS', 1560, 330, { size: 16, border: P.water, bg: P.bg_deep, k: spr(lt, 2.0), dot: P.water });
    chip(ctx, 'COLLAPSE AVOIDED', 400, 560, { size: 16, border: P.emerald, bg: P.lab, k: spr(lt, 5.4), dot: P.emerald });
    motes(ctx, S, { seed: 721, n: 50, col: P.water, vx: 20, vy: -8, a: 0.5, size: 2.6 });
    bokeh(ctx, S, 722, P.emerald, 6, 0.05);
    lowerThird(ctx, S, 'S72 · THE SHUTTERS', 'The wave passes overhead', 'Auroras above — islands glowing below', P.water);
    finish(ctx, S, 0.55);
}

const SCENES = [s61, s62, s63, s64, s65, s66, s67, s68, s69, s70, s71, s72];

// ───────────────────────── chapter-level orchestration ─────────────────────────
const ACCENTS = () => [P.emerald, P.sky, P.cyan, P.coral, P.gold, P.sky, P.emerald, P.water, P.cyan, P.emerald, P.lav, P.water];
const TITLES = ['HUMAN INGENUITY', 'L1 BALANCE POINT', 'SENTINELS', 'CME FIRST CONTACT', 'WARNING WINDOW', 'GRID ALERT', 'LOAD SHIFT', 'SERIES CAPACITOR', 'AC IN · DC OUT', 'CONTROLLED DECOUPLING', 'MICRO-ISLANDS', 'SHUTTERS CLOSED'];

function chrome(ctx, S) {
    const a = 0.95;
    chip(ctx, 'CH06 · FORTY-FIVE MINUTES', 96, 104, { anchor: 'l', size: 19, padY: 8, dot: P.emerald, border: P.indigo, bg: P.bg_deep, a: a * (0.55 + 0.45 * fade(S.t, 0.2, 0.8)) });
    // 12-segment shot tracker (bottom-right)
    const acc = ACCENTS();
    for (let i = 0; i < 12; i++) {
        const x = 1824 - 12 * 26 + i * 26, on = i === S.i, done = i < S.i;
        ctx.beginPath(); H.rrect(x, 994, 20, 6, 3)(ctx);
        ctx.fillStyle = on ? rgba(acc[i], 0.95) : done ? rgba(P.sky, 0.38) : rgba(P.indigo, 0.5); ctx.fill();
        if (on) { ctx.beginPath(); H.rrect(x, 994, 20 * S.u, 6, 3)(ctx); ctx.fillStyle = rgba(P.foam, 0.9); ctx.fill(); }
    }
    H.text(ctx, TITLES[S.i], 1824, 966, { size: 17, font: 'PoppinsM', align: 'right', base: 'middle', fill: acc[S.i], a: 0.9 });
}

export function draw(ctx, state) {
    H = state.helpers; P = state.palette || H.COL;
    prepWords(state);
    const dur = state.dur;
    let shots = state.shots;
    if (!Array.isArray(shots) || shots.length !== 12) {
        shots = []; for (let i = 0; i < 12; i++) shots.push({ id: 'S' + (61 + i), start: (i * dur) / 12, end: ((i + 1) * dur) / 12 });
    }
    const ct = cl(state.chapterT, 0, dur - 1e-6);
    let idx = shots.findIndex((s) => ct >= s.start && ct < s.end);
    if (idx < 0) idx = 11;
    const sh = shots[idx], d = sh.end - sh.start, lt = ct - sh.start;

    // transition window: ~0.4s total (0.2 out + 0.2 in) — zoom-through flash blend
    const TR = 0.2;
    let ov = 0;
    if (idx < 11 && lt > d - TR) ov = prog(lt, d - TR, d);
    else if (idx === 0 && lt < 0.7) ov = Math.pow(1 - lt / 0.7, 1.4);
    else if (idx > 0 && lt < TR) ov = Math.pow(1 - lt / TR, 1.4);
    const S = { i: idx, lt, d, u: lt / d, t: ct, T: state.t, tz: 1 + 0.045 * ov * ov, ov };

    ctx.save();
    ctx.fillStyle = P.bg_deep; ctx.fillRect(0, 0, SW, SH);
    const fn = SCENES[idx];
    fn(ctx, S);
    if (S.lower) drawLower(ctx, S, ...S.lower);
    chrome(ctx, S);
    ctx.restore();

    if (ov > 0.002) {
        const acc = ACCENTS()[idx];
        ctx.save();
        ctx.fillStyle = rgba(P.bg_deep, 0.95 * ov); ctx.fillRect(0, 0, SW, SH);
        H.glow(ctx, 960, 540, 1100, acc, 0.38 * Math.sin(ov * Math.PI));
        additive(ctx, () => { ctx.fillStyle = rgba(P.foam, 0.22 * Math.sin(ov * Math.PI)); ctx.fillRect(0, 538 - 2 * ov, SW, 4 * ov); });
        ctx.restore();
    }
}
