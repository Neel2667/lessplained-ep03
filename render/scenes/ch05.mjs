// CH05 — "The Dominoes" · @Lessplained Ep03 · Kurzgesagt-style deterministic canvas scene
// Pure function of (chapterT, words): no randomness, no clocks, no I/O.
export const chapter = 'ch05';

const TAU = Math.PI * 2;
const BOUNDS = [0, 7.35, 14.69, 22.04, 29.39, 36.73, 44.08, 51.42, 58.77, 66.12, 73.46, 80.81, 88.16];
const TR = 0.4; // blend window (s) centred on every shot boundary
const LEAD = TR / 2;

/* ───────────────────────── tiny local utilities ───────────────────────── */
const hexRgb = (hex) => {
    let s = String(hex).replace('#', '');
    if (s.length === 3) s = s.split('').map((c) => c + c).join('');
    const n = parseInt(s, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const rgba = (hex, a) => { const [r, g, b] = hexRgb(hex); return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, a))})`; };
const mixc = (a, b, k) => {
    const A = hexRgb(a), B = hexRgb(b); k = Math.max(0, Math.min(1, k));
    return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join('');
};
const lin = (ctx, x0, y0, x1, y1, stops) => { const g = ctx.createLinearGradient(x0, y0, x1, y1); stops.forEach(([o, c]) => g.addColorStop(o, c)); return g; };
const rad = (ctx, x, y, r0, r1, stops) => { const g = ctx.createRadialGradient(x, y, r0, x, y, r1); stops.forEach(([o, c]) => g.addColorStop(o, c)); return g; };
const pg = (pts) => (c) => { pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); };
const fillP = (ctx, p, style) => { ctx.beginPath(); p(ctx); ctx.fillStyle = style; ctx.fill(); };
const circ = (ctx, x, y, r, style) => { ctx.beginPath(); ctx.arc(x, y, Math.max(0.01, r), 0, TAU); ctx.fillStyle = style; ctx.fill(); };
const mod = (a, n) => ((a % n) + n) % n;
const lerpN = (a, b, k) => a + (b - a) * k;

function mkRng(h, seed) {
    const r = h.rng(seed);
    if (typeof r === 'function') return r;
    let i = 0;
    return () => h.hash(seed * 977 + (i++) * 13.37);
}
const hv = (h, n) => { const v = h.hash(n); return v >= 0 && v <= 1 ? v : Math.abs(v % 1); };

function wordPulse(state, T) {
    const w = state.words;
    if (!w || !w.length) return 0;
    const gs = (x) => (x && (x.start ?? x.t0 ?? x.s ?? x.from ?? x.time ?? x.t));
    const last = gs(w[w.length - 1]);
    const off = typeof last === 'number' && last > state.dur + 5 ? state.t - state.chapterT : 0;
    let best = 0;
    for (let i = 0; i < w.length; i++) {
        const s = gs(w[i]);
        if (typeof s !== 'number') continue;
        const dt = T - (s - off);
        if (dt >= 0 && dt < 0.6) best = Math.max(best, Math.exp(-dt * 7));
    }
    return best;
}

/* spring that is safe for any x (seconds-normalised) */
const spr = (k, x, d = 7, f = 9) => (x <= 0 ? 0 : x >= 1 ? 1 : k.h.spring(x, d, f));
const pr = (k, t, a, b) => k.h.prog(t, a, b);

/* ───────────────────────── common layers ───────────────────────── */
// Layer 1 + 2: cosmic backdrop, parallax starfield, faint nebulae, orbital rings
function backdrop(ctx, k, t, o) {
    const { h, W, H } = k;
    h.cosmosBg(ctx, W, H, o.top, o.mid, o.bot);
    const neb = o.neb || ['#364085', '#3D1662', '#38BDF8'];
    for (let i = 0; i < 3; i++) {
        const x = W * (0.18 + 0.32 * i) + Math.sin(t * 0.07 + i * 2.1 + o.seed) * 160;
        const y = H * (0.3 + 0.22 * ((i + o.seed) % 3)) + Math.cos(t * 0.05 + i) * 70;
        h.glow(ctx, x, y, 520 + i * 90, neb[i % neb.length], o.nebA ?? 0.17);
    }
    h.starfield(ctx, W, H, t, { count: o.stars ?? 170, seed: o.seed, driftX: -9, driftY: 2.5, a: o.starA ?? 0.9 });
    if (o.rings !== false) {
        ctx.save();
        ctx.translate(W / 2, H / 2); ctx.rotate(t * 0.012 + o.seed);
        h.drawOrbit(ctx, 0, 0, 980, 360, o.ringCol || '#78EBF9', 0.07, 2, [8, 16]);
        ctx.rotate(0.9);
        h.drawOrbit(ctx, 0, 0, 760, 250, o.ringCol2 || '#C692C6', 0.06, 2, [3, 12]);
        ctx.restore();
    }
}

// Layer 4: ambient particles + sweeping light rays
function foreground(ctx, k, t, o = {}) {
    const { h, W, H } = k;
    const r = mkRng(h, (o.seed || 1) * 7 + 3);
    const n = o.n ?? 44, col = o.col || '#78EBF9', dir = o.dir ?? 1;
    ctx.save();
    for (let i = 0; i < n; i++) {
        const x0 = r() * W, y0 = r() * H, sp = 8 + r() * 28, sz = 1 + r() * 2.8, ph = r() * TAU;
        const x = mod(x0 + Math.sin(t * 0.4 + ph) * 34 + t * (o.dx ?? 6), W);
        const y = mod(y0 - t * sp * dir, H);
        const a = 0.18 + 0.32 * (0.5 + 0.5 * Math.sin(t * 1.7 + ph));
        circ(ctx, x, y, sz * 2.6, rgba(col, a * 0.18));
        circ(ctx, x, y, sz, rgba(i % 5 === 0 ? '#FFD349' : col, a + 0.1));
    }
    const sway = Math.sin(t * 0.25 + (o.seed || 0)) * 120;
    for (let i = 0; i < 2; i++) {
        const x0 = 300 + i * 900 + sway;
        const g = lin(ctx, x0, 0, x0 + 400, H, [[0, rgba(col, 0.06)], [1, rgba(col, 0)]]);
        ctx.fillStyle = g; ctx.beginPath();
        ctx.moveTo(x0, -20); ctx.lineTo(x0 + 140, -20); ctx.lineTo(x0 + 560, H + 20); ctx.lineTo(x0 + 220, H + 20); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
}

// Lower-third caption + chapter tag + shot progress dots
function caption(ctx, k, t, idx, title, sub, accent) {
    const { h, C } = k;
    accent = accent || C.gold;
    const p1 = h.easeOut(pr(k, t, 0.45, 1.15));
    ctx.fillStyle = lin(ctx, 0, 840, 0, 1080, [[0, 'rgba(5,7,22,0)'], [0.55, 'rgba(5,7,22,0.55)'], [1, 'rgba(5,7,22,0.8)']]);
    ctx.fillRect(0, 840, k.W, 240);
    const p2 = h.easeOut(pr(k, t, 0.7, 1.4));
    h.text(ctx, 'CH05  ·  THE DOMINOES', 96, 100, { size: 20, font: 'PoppinsM', align: 'left', base: 'middle', fill: rgba(C.sky, 0.75), a: p1 });
    for (let i = 0; i < 12; i++) {
        const on = i === idx;
        const x = 1824 - (11 - i) * 22;
        const w = on ? 18 : 8;
        ctx.beginPath(); h.rrect(x - (on ? 9 : 4), 96, w, 8, 4)(ctx);
        ctx.fillStyle = on ? accent : rgba('#F8FAFC', i < idx ? 0.5 : 0.2); ctx.fill();
    }
    const bh = 78 * p1;
    ctx.beginPath(); h.rrect(96, 949 - bh / 2 + 4, 8, Math.max(1, bh), 4)(ctx); ctx.fillStyle = accent; ctx.fill();
    h.text(ctx, title, 128 - (1 - p1) * 40, 930, { size: 44, font: 'PoppinsB', align: 'left', base: 'middle', fill: C.light, a: p1 });
    h.text(ctx, sub, 128 - (1 - p2) * 40, 978, { size: 23, font: 'PoppinsR', align: 'left', base: 'middle', fill: rgba(C.foam, 0.78), a: p2 });
}

function gauge(ctx, k, x, y, r, v, o) {
    circ(ctx, x, y, r + 16, rgba('#0B1020', 0.72));
    k.h.ringGauge(ctx, x, y, r, v, o);
}

function finish(ctx, k, t, glowCol, vig = 0.6) {
    const { h, W, H } = k;
    h.glow(ctx, W * 0.5, H * 0.5, 900, glowCol, 0.05 + 0.05 * k.wp);
    h.vignette(ctx, W, H, vig);
    ctx.globalAlpha = 1;
}

/* ───────────────────────── iso toolkit ───────────────────────── */
function mkIso(cx, cy, u) {
    const c = 0.8660254, s = 0.5;
    const P = (x, y, z = 0) => [cx + (x - y) * c * u, cy + (x + y) * s * u - z * u];
    P.u = u; P.cx = cx; P.cy = cy; P.c = c; P.s = s;
    return P;
}

function isoBox(ctx, k, P, x, y, w, d, hh, base, o = {}) {
    if (hh <= 0.001) return;
    const top = o.top || mixc(base, '#ffffff', 0.28), left = o.left || base, right = o.right || mixc(base, '#0B1020', 0.42);
    const t0 = P(x, y, hh), t1 = P(x + w, y, hh), t2 = P(x + w, y + d, hh), t3 = P(x, y + d, hh);
    const b1 = P(x + w, y, 0), b2 = P(x + w, y + d, 0), b3 = P(x, y + d, 0);
    const faces = [[[t3, t2, b2, b3], left], [[t1, t2, b2, b1], right], [[t0, t1, t2, t3], top]];
    for (const [pts, col] of faces) {
        if (o.plain) fillP(ctx, pg(pts), col); else k.h.shape(ctx, pg(pts), col);
    }
    if (o.rim) {
        ctx.save(); ctx.strokeStyle = o.rim; ctx.lineWidth = Math.max(1.5, P.u * 0.02); ctx.lineJoin = 'round';
        ctx.beginPath(); ctx.moveTo(t3[0], t3[1]); ctx.lineTo(t0[0], t0[1]); ctx.lineTo(t1[0], t1[1]); ctx.stroke(); ctx.restore();
    }
}

// windows / LEDs on one face of an iso box. face 0 = left (y+d plane), 1 = right (x+w plane)
function isoWindows(ctx, k, t, P, b, hh, face, o) {
    const { h } = k;
    const u = P.u;
    ctx.save();
    if (face === 0) { const p = P(b.x, b.y + b.d, 0); ctx.transform(P.c * u, P.s * u, 0, -u, p[0], p[1]); }
    else { const p = P(b.x + b.w, b.y, 0); ctx.transform(-P.c * u, P.s * u, 0, -u, p[0], p[1]); }
    const fw = face === 0 ? b.w : b.d;
    const cols = o.cols || Math.max(2, Math.floor(fw / 0.19));
    const rows = o.rows || Math.max(1, Math.floor((hh - 0.15) / 0.28));
    const cw = fw / cols, rh = (hh - 0.14) / rows;
    for (let c = 0; c < cols; c++) {
        for (let r = 0; r < rows; r++) {
            const key = b.id * 53 + face * 31 + c * 7 + r * 3 + (o.keyOff || 0);
            const lit = o.lit ?? 1;
            const base = hv(h, key);
            const flick = hv(h, key + Math.floor(t * 0.5 + hv(h, key + 4) * 6));
            const on = lit >= 1 ? base < 0.74 && flick < 0.93 : base < 0.1 && flick < 0.5;
            if (on) {
                const gold = hv(h, key + 2) < (o.goldMix ?? 0.55);
                const a = 0.55 + 0.4 * Math.sin(t * (1 + hv(h, key + 5) * 2) + base * TAU);
                ctx.fillStyle = rgba(gold ? '#FFD349' : '#78EBF9', a * (o.alpha ?? 1));
            } else ctx.fillStyle = 'rgba(8,12,40,0.5)';
            ctx.fillRect(c * cw + cw * 0.2, 0.1 + r * rh + rh * 0.2, cw * 0.6, rh * 0.55);
        }
    }
    ctx.restore();
}

function isoRing(ctx, P, r, seg = 56) {
    ctx.beginPath();
    for (let i = 0; i <= seg; i++) {
        const a = (i / seg) * TAU, p = P(Math.cos(a) * r, Math.sin(a) * r, 0);
        i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]);
    }
}

function cyl(ctx, k, sx, sy, r, hp, base, topCol) {
    const { h } = k;
    h.shape(ctx, h.ell(sx, sy, r, r * 0.5, 0), mixc(base, '#0B1020', 0.35));
    h.shape(ctx, h.rrect(sx - r, sy - hp, r * 2, hp, r * 0.2), base);
    h.shape(ctx, h.ell(sx, sy - hp, r, r * 0.5, 0), topCol || mixc(base, '#ffffff', 0.35));
}

/* High-voltage transformer in an iso substation. hot 0..1 → crimson */
function drawSub(ctx, k, t, P, o) {
    const { h, C } = k;
    const sc = o.sc || 1, hot = o.hot || 0, u = P.u;
    const steel = mixc('#5f86e8', '#FF5770', hot), padc = mixc('#2a3a82', '#6b1c3a', hot * 0.8);
    const pulse = 0.5 + 0.5 * Math.sin(t * (hot > 0.1 ? 7 : 2.2));
    const c0 = P(0, 0, 0.2 * sc);
    h.glow(ctx, c0[0], c0[1], u * sc * (1.6 + 0.5 * pulse), hot > 0.1 ? C.coral : C.cyan, (hot > 0.1 ? 0.5 : 0.32) + 0.2 * k.wp);
    isoBox(ctx, k, P, -0.5 * sc, -0.5 * sc, 1.0 * sc, 1.0 * sc, 0.06 * sc, padc, { plain: true, rim: rgba(hot > 0.1 ? C.coral : C.sky, 0.6) });
    // transformer tank + radiator
    isoBox(ctx, k, P, -0.3 * sc, -0.24 * sc, 0.44 * sc, 0.48 * sc, 0.36 * sc, steel, { rim: rgba('#ffffff', 0.55) });
    isoBox(ctx, k, P, 0.16 * sc, -0.2 * sc, 0.14 * sc, 0.4 * sc, 0.28 * sc, mixc(steel, '#0B1020', 0.18));
    // radiator fins (on left face)
    ctx.save(); ctx.strokeStyle = 'rgba(8,10,40,0.45)'; ctx.lineWidth = Math.max(1, u * 0.012);
    for (let i = 1; i < 6; i++) {
        const y0 = -0.2 * sc + (0.4 * sc * i) / 6;
        const a = P(0.16 * sc + 0.14 * sc, y0, 0.02 * sc), b = P(0.16 * sc + 0.14 * sc, y0, 0.26 * sc);
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    }
    ctx.restore();
    // bushings (HV insulators)
    for (let i = 0; i < 3; i++) {
        const p = P(-0.12 * sc, (-0.14 + 0.14 * i) * sc, 0.36 * sc);
        const bc = mixc('#F2FFFA', '#FF5770', hot * 0.7);
        cyl(ctx, k, p[0], p[1], u * 0.05 * sc, u * 0.3 * sc, bc, mixc(bc, '#ffffff', 0.4));
        circ(ctx, p[0], p[1] - u * 0.3 * sc - 2, u * 0.035 * sc, rgba(hot > 0.1 ? '#FFBC84' : '#FFD349', 0.7 + 0.3 * pulse));
    }
}

/* ───────────────────────── isometric city ───────────────────────── */
function drawCity(ctx, k, t, o) {
    const { h, C } = k;
    const P = mkIso(o.cx, o.cy, o.u), u = o.u;
    const wave = o.wave ?? -1, hot = o.hot || 0;
    const litAt = (d) => (wave < 0 ? 1 : d < wave ? 0 : 1);

    // under-glow
    h.glow(ctx, o.cx, o.cy + u * 2.2, u * 6.2, C.cyan, 0.16 + 0.05 * k.wp);
    const A = -3.5, B = 3.5, th = 0.5;
    const pA = P(A, A), pB = P(B, A), pC = P(B, B), pD = P(A, B);
    // slab sides
    fillP(ctx, pg([pD, pC, [pC[0], pC[1] + th * u], [pD[0], pD[1] + th * u]]), lin(ctx, 0, pD[1], 0, pD[1] + th * u, [[0, '#18237a'], [1, '#0c1346']]));
    fillP(ctx, pg([pB, pC, [pC[0], pC[1] + th * u], [pB[0], pB[1] + th * u]]), lin(ctx, 0, pB[1], 0, pB[1] + th * u, [[0, '#0f1757'], [1, '#070b30']]));
    ctx.save(); ctx.strokeStyle = rgba(C.cyan, 0.5); ctx.lineWidth = 2.5; ctx.beginPath();
    ctx.moveTo(pD[0], pD[1] + th * u); ctx.lineTo(pC[0], pC[1] + th * u); ctx.lineTo(pB[0], pB[1] + th * u); ctx.stroke(); ctx.restore();
    // top plate
    h.shape(ctx, pg([pA, pB, pC, pD]), '#1c2b82');
    // tile grid
    ctx.save(); ctx.strokeStyle = rgba(C.sky, 0.07); ctx.lineWidth = 1.5; ctx.beginPath();
    for (let i = 0; i <= 7; i++) {
        const a = P(A + i, A), b = P(A + i, B), c2 = P(A, A + i), d2 = P(B, A + i);
        ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.moveTo(c2[0], c2[1]); ctx.lineTo(d2[0], d2[1]);
    }
    ctx.stroke(); ctx.restore();
    // roads
    const road = (pts) => fillP(ctx, pg(pts), 'rgba(8,12,50,0.72)');
    road([P(-3.5, -0.5), P(3.5, -0.5), P(3.5, 0.5), P(-3.5, 0.5)]);
    road([P(-0.5, -3.5), P(0.5, -3.5), P(0.5, 3.5), P(-0.5, 3.5)]);

    // circuit traces with energy flow
    ctx.save(); ctx.lineCap = 'round';
    for (let ax = 0; ax < 2; ax++) {
        for (let dir = -1; dir <= 1; dir += 2) {
            const baseC = ax === 0 ? C.sky : C.gold;
            for (let s = 3.5; s > 0.62; s -= 0.25) {
                const m = s - 0.125, L = litAt(m);
                const col = mixc(baseC, '#FF5770', 1 - L);
                const a = ax === 0 ? P(dir * s, 0) : P(0, dir * s), b = ax === 0 ? P(dir * (s - 0.25), 0) : P(0, dir * (s - 0.25));
                const alive = 0.35 + 0.65 * L;
                ctx.strokeStyle = rgba(col, 0.2 * alive); ctx.lineWidth = u * 0.1;
                ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
                ctx.strokeStyle = rgba(col, (0.55 + 0.35 * Math.sin(t * 2 + s * 2 + ax)) * alive); ctx.lineWidth = u * 0.035;
                ctx.stroke();
            }
            for (let i = 0; i < 4; i++) {
                const s = 3.5 - mod(t * 0.26 + i / 4 + ax * 0.13 + (dir > 0 ? 0.07 : 0), 1) * 2.9;
                if (litAt(s) < 1) continue;
                const p = ax === 0 ? P(dir * s, 0) : P(0, dir * s);
                circ(ctx, p[0], p[1], u * 0.11, rgba(baseC, 0.25));
                circ(ctx, p[0], p[1], u * 0.045, rgba('#F2FFFA', 0.95));
            }
        }
    }
    // perimeter loop circuit
    ctx.setLineDash([u * 0.18, u * 0.14]); ctx.lineDashOffset = -t * 18; ctx.lineWidth = u * 0.03;
    for (const rr of [3.1, 1.75]) {
        ctx.strokeStyle = rgba(rr > 2 ? C.cyan : C.gold, 0.45 * (0.6 + 0.4 * litAt(rr)));
        ctx.beginPath();[P(-rr, -rr), P(rr, -rr), P(rr, rr), P(-rr, rr)].forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath(); ctx.stroke();
    }
    ctx.restore();

    if (o.ground) o.ground(ctx, P);

    // buildings (painter order)
    const pal = ['#4a57c4', '#5b44b0', '#3b79c9', '#6b4fc0', '#3f5fb8'];
    const bl = [];
    for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) {
        if (i === 3 || j === 3) continue;
        const id = i * 7 + j;
        const r1 = hv(h, id * 3.1 + 1), r2 = hv(h, id * 5.7 + 2), r3 = hv(h, id * 1.3 + 9), r4 = hv(h, id * 2.9 + 5);
        const dist = Math.hypot(i - 3, j - 3);
        let hh = 0.55 + 2.0 * Math.pow(r1, 1.4);
        if (i > 3 && j > 3) hh = 0.35 + 0.55 * r1;
        hh *= Math.min(1, Math.max(0.55, dist / 2.5));
        const w = 0.56 + 0.2 * r2, d = 0.56 + 0.2 * r3;
        bl.push({ i, j, id, x: i - 3.5 + (1 - w) / 2, y: j - 3.5 + (1 - d) / 2, w, d, hh, dist, col: pal[Math.floor(r4 * pal.length) % pal.length], roof: r2 > 0.45 });
    }
    bl.sort((a, b) => a.i + a.j - (b.i + b.j));
    let subDone = false;
    const drawSubNow = () => { if (subDone) return; subDone = true; drawSub(ctx, k, t, P, { sc: o.subScale || 1.1, hot }); };
    for (const b of bl) {
        if (!subDone && b.i + b.j >= 6) drawSubNow();
        const en = o.enter === false ? 1 : spr(k, pr(k, t, 0.15 + b.dist * 0.11, 1.0 + b.dist * 0.11), 7, 9);
        const hh = b.hh * en;
        if (hh < 0.02) continue;
        const L = litAt(b.dist);
        isoBox(ctx, k, P, b.x, b.y, b.w, b.d, hh, b.col, { rim: rgba('#ffffff', 0.35) });
        if (en > 0.5) {
            isoWindows(ctx, k, t, P, b, hh, 0, { lit: L });
            isoWindows(ctx, k, t, P, b, hh, 1, { lit: L });
        }
        if (b.roof && en > 0.8) {
            const gold = b.id % 2 === 0;
            isoBox(ctx, k, P, b.x + b.w * 0.25, b.y + b.d * 0.25, b.w * 0.5, b.d * 0.5, 0.12, gold ? '#FFD349' : '#78EBF9', { plain: true });
            const p = P(b.x + b.w / 2, b.y + b.d / 2, hh + 0.12);
            circ(ctx, p[0], p[1], u * 0.07 * (0.8 + 0.4 * Math.sin(t * 3 + b.id)), rgba(L < 1 ? '#FF5770' : gold ? '#FFD349' : '#78EBF9', 0.55));
        }
    }
    drawSubNow();
    return P;
}

/* ───────────────────────── S49 · the glowing city ───────────────────────── */
function s49(ctx, k, t) {
    const { h, C, W, H } = k;
    backdrop(ctx, k, t, { top: '#070b1c', mid: '#1a2268', bot: '#3D1662', seed: 49, neb: [C.indigo, C.violet, C.cyan] });
    ctx.save();
    h.applyCamera(ctx, W, H, { x: -40 + Math.sin(t * 0.3) * 26 + t * 4, y: 10 + Math.cos(t * 0.25) * 10, zoom: 1.0 + 0.075 * (t / 7.5), rot: Math.sin(t * 0.2) * 0.004 });
    const cx = 930, cy = 560;
    // distant orbiting data nodes
    h.drawOrbit(ctx, cx, cy + 30, 760, 330, C.gold, 0.2, 2, [10, 14]);
    h.drawOrbit(ctx, cx, cy + 30, 640, 270, C.sky, 0.16, 2);
    for (let i = 0; i < 6; i++) {
        const a = t * 0.25 + (i * TAU) / 6, rx = i % 2 ? 640 : 760, ry = i % 2 ? 270 : 330;
        const x = cx + Math.cos(a) * rx, y = cy + 30 + Math.sin(a) * ry;
        h.glow(ctx, x, y, 40, i % 2 ? C.sky : C.gold, 0.55);
        circ(ctx, x, y, 7, i % 2 ? C.sky : C.gold);
    }
    const P = drawCity(ctx, k, t, {
        cx, cy, u: 92, subScale: 1.15,
        ground: (c, PP) => {
            for (let i = 0; i < 2; i++) {
                const r = mod(t / 2.6 + i * 0.5, 1) * 5.2;
                c.save(); c.strokeStyle = rgba(i ? C.sky : C.gold, 0.55 * (1 - r / 5.2)); c.lineWidth = 5 * (1 - r / 5.2) + 1;
                isoRing(c, PP, r); c.stroke(); c.restore();
            }
        },
    });
    ctx.restore();
    // callout
    const q = spr(k, pr(k, t, 1.8, 2.8));
    h.pill(ctx, 'ALL SYSTEMS ONLINE', 1590, 215 - (1 - q) * 20, { size: 22, padX: 24, padY: 11, bg: rgba(C.slate, 0.8), border: rgba(C.emerald, 0.9), fill: C.water, a: q });
    const gq = spr(k, pr(k, t, 2.2, 3.2));
    if (gq > 0) gauge(ctx, k, 1590, 380, 82 * gq, 100 * h.easeOut(pr(k, t, 2.4, 4)), { max: 100, col: C.gold, bg: rgba('#F8FAFC', 0.14), lw: 13, label: 'GRID' });
    foreground(ctx, k, t, { seed: 49, col: '#78EBF9', n: 46 });
    finish(ctx, k, t, C.cyan);
    caption(ctx, k, t, 0, 'THE QUIET VULNERABILITY', 'Modern life glows because one network never blinks.', C.gold);
}

/* ───────────────────────── S50 · the transformer pops ───────────────────────── */
function s50(ctx, k, t) {
    const { h, C, W, H } = k;
    const hot = h.sm(pr(k, t, 1.3, 1.9));
    backdrop(ctx, k, t, { top: '#0a0716', mid: mixc('#1a2268', '#4a1235', hot * 0.8), bot: mixc('#3D1662', '#5a1030', hot * 0.7), seed: 50, neb: [C.indigo, mixc(C.violet, C.coral, hot), C.magenta] });
    const shake = hot > 0 && t < 2.3 ? Math.sin(t * 70) * 9 * (1 - pr(k, t, 1.3, 2.3)) : 0;
    const zoomK = h.easeInOut(pr(k, t, 0, 2.4));
    ctx.save();
    h.applyCamera(ctx, W, H, { x: shake + Math.sin(t * 0.3) * 14, y: shake * 0.6, zoom: 1 + 0.0 * zoomK, rot: Math.sin(t * 0.25) * 0.004 });
    const u = lerpN(96, 146, zoomK) + t * 1.5;
    const cx = 960, cy = 540 + (u - 96) * 0.0;
    const wave = t < 1.4 ? -1 : Math.min(5.5, (t - 1.4) * 1.25);
    let Pref = null;
    const origin = [cx, cy];
    drawCity(ctx, k, t, {
        cx, cy: cy - 70 + (1 - zoomK) * 60, u, wave, hot, enter: false, subScale: 1.55,
        ground: (c, PP) => {
            Pref = PP;
            for (let j = 0; j < 4; j++) {
                const age = t - 1.4 - j * 0.85;
                if (age < 0) continue;
                const r = age * 2.1;
                if (r > 6.5) continue;
                const f = 1 - r / 6.5;
                c.save();
                c.strokeStyle = rgba(j % 2 ? C.gold : C.coral, 0.85 * f); c.lineWidth = 9 * f + 2; isoRing(c, PP, r); c.stroke();
                c.strokeStyle = rgba('#FFBC84', 0.3 * f); c.lineWidth = 24 * f; isoRing(c, PP, r - 0.12); c.stroke();
                c.restore();
            }
        },
    });
    // sparks + arcs from the hero
    if (Pref) {
        const o = Pref(0, 0, 0.5);
        if (hot > 0) {
            const burst = Math.max(0, t - 1.3);
            const r = mkRng(h, 5050);
            for (let i = 0; i < 34; i++) {
                const a = r() * TAU, sp = 120 + r() * 360, life = 0.9 + r() * 1.2;
                const age = mod(burst + r() * life, life), kk = age / life;
                const x = o[0] + Math.cos(a) * sp * age, y = o[1] - 60 + Math.sin(a) * sp * age * 0.6 + 240 * age * age;
                circ(ctx, x, y, 7 * (1 - kk) + 1, rgba(i % 3 ? '#FFBC84' : '#FFD349', 1 - kk));
                circ(ctx, x, y, 15 * (1 - kk), rgba('#FF5770', 0.25 * (1 - kk)));
            }
            for (let j = 0; j < 3; j++) {
                const a = -0.5 + j * 2.0 + t * 0.3;
                h.drawBezierFlow(ctx, o[0], o[1] - 20, o[0] + Math.cos(a) * 200, o[1] - 220, o[0] + Math.cos(a) * 520, o[1] - 80, o[0] + Math.cos(a) * 640, o[1] + 120 * Math.sin(a), t, C.coral, 8, 5, 0.35);
            }
        }
    }
    ctx.restore();
    // UI callouts
    const q = spr(k, pr(k, t, 1.9, 2.9));
    if (q > 0) {
        h.arrow(ctx, 1330, 300 + 40, 1060, 410, rgba(C.coral, 1), 3, q);
        h.pill(ctx, 'HV TRANSFORMER  ·  OFFLINE', 1450, 290 - (1 - q) * 20, { size: 24, padX: 26, padY: 12, bg: rgba('#3a0a1c', 0.9), border: C.coral, fill: C.peach, a: q });
    }
    const gq = spr(k, pr(k, t, 2.4, 3.4));
    if (gq > 0) gauge(ctx, k, 1590, 480, 76 * gq, 100 - 96 * h.easeOut(pr(k, t, 2.8, 5.5)), { max: 100, col: mixc(C.gold, C.coral, pr(k, t, 2.8, 5.5)), bg: rgba('#F8FAFC', 0.14), lw: 12, label: 'LOCAL GRID' });
    h.pill(ctx, 'ONE POINT OF FAILURE', 300 + 0, 215, { size: 20, padX: 20, padY: 9, bg: rgba(C.slate, 0.7), border: rgba(C.gold, 0.7), fill: C.gold, a: h.easeOut(pr(k, t, 3.2, 4)) });
    foreground(ctx, k, t, { seed: 50, col: '#FF5770', n: 50, dir: -0.4 });
    if (t > 1.3 && t < 1.7) { ctx.fillStyle = rgba('#FFF4E0', 0.5 * (1 - (t - 1.3) / 0.4)); ctx.fillRect(0, 0, W, H); }
    finish(ctx, k, t, C.coral, 0.65);
    caption(ctx, k, t, 1, 'ONE TRANSFORMER GOES CRIMSON', 'A single failure ripples through the whole substation.', C.coral);
}

/* ───────────────────────── S51 · supply-chain blueprint ───────────────────────── */
function iconGear(ctx, x, y, r, col, t) {
    ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(x, y, r * 0.42, 0, TAU); ctx.stroke();
    for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU + t * 0.8;
        ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55); ctx.lineTo(x + Math.cos(a) * r * 0.78, y + Math.sin(a) * r * 0.78); ctx.stroke();
    }
    ctx.restore();
}
function iconCoil(ctx, x, y, r, col) {
    ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = 3;
    for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.ellipse(x + i * r * 0.26, y, r * 0.16, r * 0.5, 0, 0, TAU); ctx.stroke(); }
    ctx.restore();
}
function iconCheck(ctx, x, y, r, col) {
    ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = 4.5; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(x - r * 0.45, y); ctx.lineTo(x - r * 0.1, y + r * 0.34); ctx.lineTo(x + r * 0.5, y - r * 0.34); ctx.stroke(); ctx.restore();
}
function iconTruck(ctx, k, x, y, r, col, t) {
    ctx.save(); ctx.fillStyle = col; y += Math.sin(t * 9) * 0.8;
    k.h.rrect(x - r * 0.62, y - r * 0.32, r * 0.8, r * 0.5, 4)(ctx.beginPath() || ctx); ctx.fill();
    ctx.beginPath(); k.h.rrect(x + r * 0.22, y - r * 0.12, r * 0.4, r * 0.3, 4)(ctx); ctx.fill();
    circ(ctx, x - r * 0.32, y + r * 0.22, r * 0.11, col); circ(ctx, x + r * 0.38, y + r * 0.22, r * 0.11, col);
    ctx.restore();
}

function s51(ctx, k, t) {
    const { h, C, W, H } = k;
    backdrop(ctx, k, t, { top: '#08102a', mid: '#0f2468', bot: '#18327e', seed: 51, neb: [C.cyan, C.indigo, C.violet], nebA: 0.14, ringCol: '#78EBF9' });
    ctx.save();
    h.applyCamera(ctx, W, H, { x: 24 - t * 6, y: Math.sin(t * 0.3) * 8, zoom: 1.02 + 0.03 * (t / 7.5), rot: 0 });
    // blueprint grid
    ctx.strokeStyle = rgba(C.sky, 0.07); ctx.lineWidth = 1;
    const gx = mod(t * 6, 48);
    ctx.beginPath();
    for (let x = -100 - gx; x < W + 100; x += 48) { ctx.moveTo(x, -50); ctx.lineTo(x, H + 50); }
    for (let y = -50; y < H + 50; y += 48) { ctx.moveTo(-100, y); ctx.lineTo(W + 100, y); }
    ctx.stroke();
    ctx.strokeStyle = rgba(C.sky, 0.12); ctx.lineWidth = 2; ctx.beginPath();
    for (let x = -100 - gx * 5; x < W + 100; x += 240) { ctx.moveTo(x, -50); ctx.lineTo(x, H + 50); }
    ctx.stroke();

    // ---- left: transformer blueprint
    const ex = (a, b) => spr(k, pr(k, t, a, b));
    const e0 = ex(0.3, 1.3), e1 = ex(0.6, 1.6), e2 = ex(0.9, 1.9), e3 = ex(1.2, 2.2);
    h.glow(ctx, 520, 520, 420, C.cyan, 0.12 + 0.05 * Math.sin(t * 1.5));
    const steel = '#5f86e8';
    // feet + tank
    h.shape(ctx, h.rrect(300, 700, 70, 18, 6), '#3b4ba8'); h.shape(ctx, h.rrect(570, 700, 70, 18, 6), '#3b4ba8');
    ctx.save(); ctx.translate(470, 700); ctx.scale(1, e0); ctx.translate(-470, -700);
    h.shape(ctx, h.rrect(290, 470, 360, 232, 28), steel);
    h.shape(ctx, h.rrect(318, 500, 304, 28, 10), '#7a98f0');
    ctx.restore();
    // radiator fins
    for (let i = 0; i < 5; i++) {
        const e = ex(0.8 + i * 0.1, 1.8 + i * 0.1);
        ctx.save(); ctx.translate(0, 680); ctx.scale(1, e); ctx.translate(0, -680);
        h.shape(ctx, h.rrect(656 + i * 30, 490, 22, 190, 11), mixc('#7a98f0', '#3b4ba8', i * 0.1));
        ctx.restore();
    }
    // bushings
    for (let i = 0; i < 3; i++) {
        const e = ex(1.1 + i * 0.15, 2.1 + i * 0.15), bx = 350 + i * 100;
        ctx.save(); ctx.translate(0, 470); ctx.scale(1, e); ctx.translate(0, -470);
        h.shape(ctx, h.rrect(bx - 18, 350, 36, 126, 10), '#F2FFFA');
        for (let j = 0; j < 4; j++) h.shape(ctx, h.ell(bx, 376 + j * 24, 26, 8), '#dfe9ff');
        h.shape(ctx, h.ell(bx, 346, 15, 8), C.gold);
        ctx.restore();
        if (e > 0.9) circ(ctx, bx, 334, 9 + 3 * Math.sin(t * 5 + i), rgba(C.gold, 0.5));
    }
    h.text(ctx, 'HV', 470, 600, { size: 62, font: 'PoppinsB', fill: rgba('#0B1020', 0.4), a: e0 });
    // dimension lines
    const dq = h.easeOut(pr(k, t, 1.6, 2.6));
    ctx.save(); ctx.setLineDash([8, 8]); ctx.strokeStyle = rgba(C.sky, 0.6 * dq); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(290, 730); ctx.lineTo(290, 760); ctx.moveTo(650, 730); ctx.lineTo(650, 760); ctx.stroke(); ctx.restore();
    h.arrow(ctx, 470, 752, 292, 752, C.sky, 2.5, dq); h.arrow(ctx, 470, 752, 648, 752, C.sky, 2.5, dq);
    h.pill(ctx, 'HUNDREDS OF TONS', 470, 806, { size: 20, padX: 22, padY: 10, bg: rgba(C.slate, 0.85), border: rgba(C.sky, 0.8), fill: C.sky, a: h.easeOut(pr(k, t, 2, 2.8)) });
    h.pill(ctx, 'CUSTOM-ENGINEERED', 470, 262, { size: 20, padX: 22, padY: 10, bg: rgba(C.slate, 0.85), border: rgba(C.gold, 0.8), fill: C.gold, a: h.easeOut(pr(k, t, 1.2, 2)) });
    // scan sweep
    const sw = mod(t / 3.2, 1);
    ctx.save(); ctx.beginPath(); h.rrect(250, 300, 560, 430, 24)(ctx); ctx.clip();
    const sx = 250 + sw * 560;
    ctx.fillStyle = lin(ctx, sx - 90, 0, sx + 90, 0, [[0, rgba(C.sky, 0)], [0.5, rgba(C.sky, 0.22)], [1, rgba(C.sky, 0)]]); ctx.fillRect(sx - 90, 300, 180, 430);
    ctx.restore();

    // ---- right: lead-time calendar
    const nShown = Math.max(0, Math.min(18, Math.floor((t - 1.2) / 0.27) + 1));
    const head = nShown <= 0 ? 'ORDER PLACED' : nShown === 1 ? '1 MONTH' : nShown <= 12 ? `${nShown} MONTHS` : '1+ YEAR';
    const hotHead = nShown > 12;
    h.text(ctx, 'MANUFACTURE + TRANSPORT', 1000, 190, { size: 20, font: 'PoppinsM', align: 'left', fill: rgba(C.sky, 0.85), a: e3 });
    h.text(ctx, head, 1000, 242, { size: 62, font: 'PoppinsB', align: 'left', fill: hotHead ? C.gold : C.light, a: e3 });
    if (hotHead) {
        const q = spr(k, pr(k, t, 1.2 + 12 * 0.27 + 0.1, 1.2 + 12 * 0.27 + 0.9));
        h.pill(ctx, 'SOMETIMES MORE', 1640, 238, { size: 20, padX: 20, padY: 9, bg: rgba(C.coral, 0.9), fill: C.light, a: q });
    }
    const cw = 118, ch = 92, gap = 12;
    for (let i = 0; i < 18; i++) {
        const col = i % 6, row = Math.floor(i / 6);
        const x = 1000 + col * (cw + gap), y = 300 + row * (ch + gap);
        const ti = 1.2 + i * 0.27;
        const q = spr(k, pr(k, t, ti, ti + 0.5), 6, 11);
        const cc = i < 6 ? C.sky : i < 12 ? C.gold : C.coral;
        fillP(ctx, h.rrect(x, y, cw, ch, 16), rgba('#F8FAFC', 0.07));
        if (q > 0) {
            ctx.save(); ctx.translate(x + cw / 2, y + ch / 2); ctx.scale(0.6 + 0.4 * q, 0.6 + 0.4 * q); ctx.translate(-x - cw / 2, -y - ch / 2);
            h.shape(ctx, h.rrect(x, y, cw, ch, 16), cc);
            ctx.restore();
            h.text(ctx, String(i + 1), x + cw / 2, y + ch / 2 + 2, { size: 34, font: 'PoppinsB', fill: '#0B1020', a: Math.min(1, q) });
        } else h.text(ctx, String(i + 1), x + cw / 2, y + ch / 2, { size: 26, font: 'PoppinsM', fill: rgba('#F8FAFC', 0.25) });
        if (i === nShown - 1 && nShown < 18) {
            ctx.strokeStyle = rgba('#ffffff', 0.9); ctx.lineWidth = 3; ctx.beginPath(); h.rrect(x - 5, y - 5, cw + 10, ch + 10, 20)(ctx); ctx.stroke();
        }
    }
    // 1-year divider
    const dv = 300 + 2 * (ch + gap) - gap / 2;
    ctx.save(); ctx.setLineDash([10, 8]); ctx.strokeStyle = rgba(C.gold, 0.8 * e3); ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(1000, dv); ctx.lineTo(1768, dv); ctx.stroke(); ctx.restore();

    // pipeline
    const nodes = [['DESIGN', iconGear], ['WINDINGS', iconCoil], ['TESTING', iconCheck], ['SHIPPING', iconTruck]];
    const stage = 4 * pr(k, t, 1.4, 6.4);
    for (let i = 0; i < 4; i++) {
        const x = 1060 + i * 230, y = 730;
        if (i < 3) h.drawBezierFlow(ctx, x + 40, y, x + 90, y - 26, x + 140, y + 26, x + 190, y, t, C.gold, 4, 4.5, 0.4);
        const act = stage >= i;
        const q = spr(k, pr(k, t, 0.9 + i * 0.25, 1.9 + i * 0.25));
        ctx.save(); ctx.translate(x, y); ctx.scale(q, q); ctx.translate(-x, -y);
        if (act) h.glow(ctx, x, y, 78 + 8 * Math.sin(t * 4), C.gold, 0.35);
        circ(ctx, x, y, 40, act ? rgba(C.gold, 0.2) : rgba('#F8FAFC', 0.08));
        ctx.strokeStyle = act ? C.gold : rgba('#F8FAFC', 0.35); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, 40, 0, TAU); ctx.stroke();
        const ic = act ? C.light : rgba('#F8FAFC', 0.5);
        if (i === 0) iconGear(ctx, x, y, 38, ic, t); else if (i === 1) iconCoil(ctx, x, y, 38, ic); else if (i === 2) iconCheck(ctx, x, y, 38, ic); else iconTruck(ctx, k, x, y, 46, ic, t);
        ctx.restore();
        h.text(ctx, nodes[i][0], x, y + 66, { size: 17, font: 'PoppinsM', fill: act ? C.light : rgba('#F8FAFC', 0.5), a: q });
    }
    ctx.restore();
    foreground(ctx, k, t, { seed: 51, col: '#78EBF9', n: 34 });
    finish(ctx, k, t, C.cyan, 0.55);
    caption(ctx, k, t, 2, 'NO SPARE ON THE SHELF', 'The biggest transformers take months, sometimes over a year.', C.sky);
}

/* ───────────────────────── S52 · the domino row ───────────────────────── */
const DOM = [
    ['POWER', '#FFD349'], ['WATER', '#38BDF8'], ['SEWAGE', '#10B981'], ['TOWERS', '#C692C6'], ['DATA', '#78EBF9'],
    ['FUEL', '#F59E0B'], ['ROADS', '#FFBC84'], ['PAYMENTS', '#56FFE8'], ['GPS', '#ED278F'],
];
const PIPS = {
    1: [[0.5, 0.5]], 2: [[0.25, 0.25], [0.75, 0.75]], 3: [[0.25, 0.25], [0.5, 0.5], [0.75, 0.75]],
    4: [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]], 5: [[0.25, 0.25], [0.75, 0.25], [0.5, 0.5], [0.25, 0.75], [0.75, 0.75]],
    6: [[0.25, 0.2], [0.75, 0.2], [0.25, 0.5], [0.75, 0.5], [0.25, 0.8], [0.75, 0.8]],
};

function bolt(ctx, k, x, y, s, col, a = 1) {
    const pts = [[10, -60], [-26, 6], [-3, 6], [-14, 58], [26, -12], [2, -12]].map((p) => [x + p[0] * s, y + p[1] * s]);
    ctx.save(); ctx.globalAlpha *= a; k.h.shape(ctx, pg(pts), col); ctx.restore();
}

function s52(ctx, k, t) {
    const { h, C, W, H } = k;
    const N = DOM.length, SP = 190, DW = 46, DH = 250, DXY = [70, -44], PY = 798;
    backdrop(ctx, k, t, { top: '#0a0716', mid: '#2b0f56', bot: '#4a1250', seed: 52, neb: [C.violet, C.magenta, C.indigo] });
    h.glow(ctx, 120, 520, 700, C.coral, 0.1 + 0.12 * pr(k, t, 0.5, 5));
    const camX = lerpN(170, -190, h.easeInOut(pr(k, t, 0.6, 7.2)));
    ctx.save();
    h.applyCamera(ctx, W, H, { x: camX, y: Math.sin(t * 0.35) * 8, zoom: 1.0 + 0.04 * (t / 7.5), rot: 0 });
    // floor
    fillP(ctx, pg([[-500, 742], [2500, 742], [2500, 800], [-500, 800]]), lin(ctx, 0, 742, 0, 800, [[0, '#2f3a9a'], [1, '#232c80']]));
    fillP(ctx, pg([[-500, 800], [2500, 800], [2500, 900], [-500, 900]]), lin(ctx, 0, 800, 0, 900, [[0, '#181f63'], [1, '#0d1244']]));
    ctx.strokeStyle = rgba(C.sky, 0.5); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-500, 801); ctx.lineTo(2500, 801); ctx.stroke();

    const info = [];
    for (let i = 0; i < N; i++) {
        const piv = 222 + i * SP, s0 = 1.0 + i * 0.52;
        const x = pr(k, t, s0, s0 + 1.1);
        const fall = x > 0 ? spr(k, Math.pow(x, 1.35), 6, 9) : 0;
        let th = 1.03 * fall + (x <= 0 ? 0.014 * Math.sin(t * 7 + i * 1.7) * (i === 0 ? 1 : 0.4) : 0);
        info.push({ piv, s0, th, fall: x });
    }
    // labels
    for (let i = 0; i < N; i++) {
        const [name, col] = DOM[i];
        const on = info[i].fall > 0;
        h.text(ctx, name, info[i].piv - DW / 2, 852, { size: i === 0 ? 26 : 22, font: 'PoppinsB', fill: on ? col : rgba('#F8FAFC', 0.35) });
        if (on) {
            const r = pr(k, t, info[i].s0, info[i].s0 + 0.7);
            ctx.strokeStyle = rgba(col, 0.6 * (1 - r)); ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(info[i].piv - DW / 2, 840, 30 + r * 90, 8 + r * 20, 0, 0, TAU); ctx.stroke();
        }
    }
    // dominoes
    for (let i = N - 1; i >= 0; i--) {
        const { piv, th } = info[i];
        const col = DOM[i][1];
        const cs = Math.cos(th), sn = Math.sin(th);
        const rot = (x, y) => [piv + x * cs - y * sn, PY + x * sn + y * cs];
        const BL = rot(-DW, 0), TL = rot(-DW, -DH), TR = rot(0, -DH), BR = rot(0, 0);
        const off = (p) => [p[0] + DXY[0], p[1] + DXY[1]];
        const broad = mixc(col, '#2a2c8f', 0.22), topc = mixc(col, '#ffffff', 0.3), leftc = mixc(col, '#0B1020', 0.35), front = mixc(col, '#0B1020', 0.5);
        // contact shadow
        ctx.save(); ctx.fillStyle = rgba('#05071a', 0.35); ctx.beginPath(); ctx.ellipse(piv - DW / 2 + 40 + 120 * Math.sin(th) * 0.5, 790, 80 + 90 * Math.sin(th), 14, 0, 0, TAU); ctx.fill(); ctx.restore();
        const edges = [[BR, TR, broad, 1], [TL, TR, topc, 0], [BL, TL, leftc, 2]];
        const nrm = [[cs, sn], [sn, -cs], [-cs, -sn]];
        edges.forEach((e, n) => {
            const dot = nrm[n][0] * DXY[0] + nrm[n][1] * DXY[1];
            if (dot <= 0.5) return;
            h.shape(ctx, pg([e[0], e[1], off(e[1]), off(e[0])]), e[2]);
            if (n === 0) {
                // pips on the broad face
                const fp = (s, a) => { const b = rot(0, -a * DH); return [b[0] + DXY[0] * s, b[1] + DXY[1] * s]; };
                const vis = Math.min(1, dot / 60);
                ctx.save(); ctx.strokeStyle = rgba('#0B1020', 0.5); ctx.lineWidth = 3; ctx.beginPath();
                const d0 = fp(0.08, 0.5), d1 = fp(0.92, 0.5); ctx.moveTo(d0[0], d0[1]); ctx.lineTo(d1[0], d1[1]); ctx.stroke();
                const nA = 1 + (i % 6), nB = 1 + ((i * 2 + 3) % 6);
                [[nA, 0], [nB, 1]].forEach(([cnt, half]) => PIPS[cnt].forEach(([ps, pa]) => {
                    const p = fp(0.12 + ps * 0.76, half * 0.5 + 0.04 + pa * 0.42);
                    circ(ctx, p[0], p[1], 8 * vis, rgba('#0B1020', 0.82 * vis));
                }));
                ctx.restore();
                const gc = fp(0.5, 0.5);
                h.glow(ctx, gc[0], gc[1], 110, col, 0.28 * (1 - 0.7 * Math.min(1, th)));
            }
        });
        h.shape(ctx, pg([BL, TL, TR, BR]), front);
        // top-left specular on front
        ctx.save(); ctx.strokeStyle = rgba('#ffffff', 0.35); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(BL[0] + 3, BL[1]); ctx.lineTo(TL[0] + 3, TL[1] + 3); ctx.stroke(); ctx.restore();
    }
    // power bolt above first domino
    const b0 = pr(k, t, 0.4, 1.2), flick = t > 0.95 && t < 1.7 ? (Math.sin(t * 40) > 0 ? 1 : 0.2) : t >= 1.7 ? 0.25 : 1;
    bolt(ctx, k, info[0].piv - DW / 2, 480 + Math.sin(t * 2.4) * 8, 1.4 * spr(k, b0), t >= 1.7 ? '#7a7fa8' : C.gold, flick);
    h.glow(ctx, info[0].piv - DW / 2, 480, 170, C.gold, 0.35 * flick * b0);
    // impacts & dust
    for (let i = 0; i < N - 1; i++) {
        const ti = info[i].s0 + 0.55, age = t - ti;
        if (age < 0 || age > 1.4) continue;
        const ix = info[i + 1].piv - DW / 2 + 10, iy = PY - 190;
        const f = age / 1.4;
        ctx.strokeStyle = rgba('#FFF4E0', 0.7 * (1 - f)); ctx.lineWidth = 4 * (1 - f) + 1; ctx.beginPath(); ctx.arc(ix, iy, 14 + age * 150, 0, TAU); ctx.stroke();
        const r = mkRng(h, 5200 + i);
        for (let j = 0; j < 9; j++) {
            const a = r() * TAU, sp = 70 + r() * 150;
            circ(ctx, ix + Math.cos(a) * sp * age, iy + Math.sin(a) * sp * age * 0.8 + 90 * age * age, 7 * (1 - f) + 1, rgba(DOM[i + 1][1], 0.8 * (1 - f)));
        }
    }
    ctx.restore();
    // HUD
    const down = info.filter((o) => o.th > 0.5).length;
    h.pill(ctx, `${down} / ${N} SYSTEMS DOWN`, 1560, 200, { size: 22, padX: 26, padY: 11, bg: rgba(C.slate, 0.85), border: down ? C.coral : rgba(C.gold, 0.7), fill: down ? C.peach : C.gold, a: h.easeOut(pr(k, t, 0.6, 1.4)) });
    foreground(ctx, k, t, { seed: 52, col: '#FF5770', n: 40, dir: -0.3 });
    finish(ctx, k, t, C.violet, 0.65);
    caption(ctx, k, t, 3, 'ELECTRICITY IS THE FIRST DOMINO', 'Knock out the grid and everything leaning on it follows.', C.gold);
}

/* ───────────────────────── S53 · water pressure ───────────────────────── */
function s53(ctx, k, t) {
    const { h, C, W, H } = k;
    backdrop(ctx, k, t, { top: '#091029', mid: '#11337c', bot: '#0d5472', seed: 53, neb: [C.cyan, C.indigo, C.emerald], nebA: 0.15 });
    ctx.save();
    h.applyCamera(ctx, W, H, { x: -20 + Math.sin(t * 0.3) * 20, y: Math.cos(t * 0.27) * 8, zoom: 1.02 + 0.035 * (t / 7.5), rot: 0 });
    const x = pr(k, t, 1.5, 3.2);
    const ft = Math.min(t, 1.5) + (1.7 / 3) * (1 - Math.pow(1 - x, 3));
    const stalled = x >= 1;
    const level = 1 - 0.72 * h.sm(pr(k, t, 2.5, 7));
    const PY = 750;
    // ground cutaway
    fillP(ctx, pg([[-100, 640], [2100, 640], [2100, 1200], [-100, 1200]]), lin(ctx, 0, 640, 0, 1100, [[0, '#2b2670'], [1, '#120d34']]));
    h.shape(ctx, pg([[-100, 626], [2100, 626], [2100, 656], [-100, 656]]), '#2e9d84');
    const gr = mkRng(h, 5301);
    for (let i = 0; i < 46; i++) circ(ctx, gr() * W, 680 + gr() * 220, 2 + gr() * 4, rgba('#8f7bd8', 0.12 + gr() * 0.1));

    // pump chamber
    fillP(ctx, h.rrect(880, 676, 400, 150, 24), rgba('#05081f', 0.7));
    ctx.strokeStyle = rgba(C.sky, 0.25); ctx.lineWidth = 2; ctx.beginPath(); h.rrect(880, 676, 400, 150, 24)(ctx); ctx.stroke();
    // pipes
    const pipe = (pts, lw) => {
        ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.strokeStyle = '#3a4bb5'; ctx.lineWidth = lw; ctx.stroke();
        ctx.strokeStyle = '#0c1a4e'; ctx.lineWidth = lw - 10; ctx.stroke();
        ctx.strokeStyle = rgba('#ffffff', 0.18); ctx.lineWidth = 3; ctx.translate(-lw / 3, -lw / 3); ctx.stroke(); ctx.restore();
    };
    pipe([[1016, PY], [430, PY], [430, 440]], 28);
    pipe([[1144, PY], [1760, PY]], 28);
    [1440, 1600, 1760].forEach((hx) => pipe([[hx, PY], [hx, 650]], 22));
    // sewer
    const sewerC = '#7b6c2c';
    pipe([[60, 858], [1860, 858]], 30);
    pipe([[720, 858], [720, 640]], 40);

    // water flow
    h.drawBezierFlow(ctx, 1016, PY, 800, PY, 640, PY, 430, PY, ft, C.water, 11, 5, 0.34);
    h.drawBezierFlow(ctx, 430, PY, 430, 640, 430, 520, 430, 440, ft, C.water, 6, 5, 0.34);
    h.drawBezierFlow(ctx, 1144, PY, 1330, PY, 1550, PY, 1760, PY, ft, C.water, 11, 5, 0.34);
    h.drawBezierFlow(ctx, 1860, 858, 1400, 858, 700, 858, 60, 858, ft, sewerC === '' ? C.amber : '#c9b45a', 14, 5, 0.22);
    // sewage shaft rising
    const sl = h.sm(pr(k, t, 4.2, 7));
    const shaftTop = 858 - 218 * sl;
    ctx.save(); ctx.beginPath(); h.rrect(704, 640, 32, 218, 10)(ctx); ctx.clip();
    ctx.fillStyle = lin(ctx, 0, shaftTop, 0, 858, [[0, '#c9b45a'], [1, sewerC]]); ctx.fillRect(700, shaftTop, 40, 230);
    const br = mkRng(h, 5302);
    for (let i = 0; i < 6; i++) { const bx = 712 + br() * 16, by = 858 - mod(t * (24 + br() * 30) + br() * 200, 218 * Math.max(0.05, sl)); circ(ctx, bx, by, 2 + br() * 3, rgba('#F2FFFA', 0.4)); }
    ctx.restore();
    if (sl > 0.85) {
        for (let i = 0; i < 8; i++) {
            const a = mod(t * 1.2 + i / 8, 1);
            circ(ctx, 720 + Math.sin(i * 2.1 + t * 2) * 26 * a, 628 - a * 60, 6 * (1 - a) + 2, rgba('#c9b45a', 0.8 * (1 - a)));
        }
    }
    const sq = spr(k, pr(k, t, 4.4, 5.4));
    h.pill(ctx, 'SEWAGE BACKS UP', 720, 560 - (1 - sq) * 18, { size: 20, padX: 22, padY: 10, bg: rgba('#2e2a0e', 0.9), border: '#c9b45a', fill: '#f0dd8a', a: sq });

    // tower
    const tq = spr(k, pr(k, t, 0.2, 1.1));
    ctx.save(); ctx.translate(430, 640); ctx.scale(1, tq); ctx.translate(-430, -640);
    [-1, 1].forEach((sd) => h.shape(ctx, pg([[430 + sd * 62, 430], [430 + sd * 80, 430], [430 + sd * 124, 640], [430 + sd * 100, 640]]), '#5e6fe0'));
    ctx.strokeStyle = '#4254bd'; ctx.lineWidth = 7; ctx.beginPath();
    ctx.moveTo(352, 490); ctx.lineTo(508, 560); ctx.moveTo(508, 490); ctx.lineTo(352, 560); ctx.moveTo(335, 565); ctx.lineTo(525, 620); ctx.moveTo(525, 565); ctx.lineTo(335, 620); ctx.stroke();
    ctx.restore();
    ctx.save(); ctx.translate(430, 430); ctx.scale(tq, tq); ctx.translate(-430, -430);
    h.shape(ctx, h.rrect(310, 250, 240, 180, 38), '#7c8cf0');
    ctx.save(); ctx.beginPath(); h.rrect(322, 262, 216, 156, 30)(ctx); ctx.clip();
    const ly = 418 - 150 * level;
    ctx.fillStyle = lin(ctx, 0, ly, 0, 420, [[0, '#56FFE8'], [1, '#1fa7d6']]);
    ctx.beginPath(); ctx.moveTo(300, 430);
    for (let xx = 300; xx <= 560; xx += 8) ctx.lineTo(xx, ly + Math.sin(xx * 0.05 + t * 2.4) * 4 * (stalled ? 0.4 : 1));
    ctx.lineTo(560, 430); ctx.closePath(); ctx.fill();
    ctx.fillStyle = rgba('#ffffff', 0.22); ctx.fillRect(330, 270, 14, 140);
    ctx.restore();
    h.shape(ctx, pg([[300, 258], [430, 172], [560, 258]]), '#a26be0');
    circ(ctx, 430, 168, 8 + 2 * Math.sin(t * 3), t > 2 ? rgba(C.coral, 0.6 + 0.4 * Math.sin(t * 6)) : rgba(C.emerald, 0.9));
    ctx.restore();

    // pump
    h.shape(ctx, h.rrect(1000, 706, 160, 90, 20), '#3b4ba8');
    h.shape(ctx, h.ell(1080, PY - 4, 62, 62), '#5a6de0');
    ctx.save(); ctx.translate(1080, PY - 4); ctx.rotate(8 * ft);
    for (let i = 0; i < 4; i++) { ctx.save(); ctx.rotate((i * TAU) / 4); h.shape(ctx, h.rrect(-8, -50, 16, 50, 7), C.sky); ctx.restore(); }
    ctx.restore();
    circ(ctx, 1080, PY - 4, 13, stalled ? C.coral : C.gold);
    if (stalled) h.glow(ctx, 1080, PY - 4, 120 + 20 * Math.sin(t * 6), C.coral, 0.35);
    const pq = spr(k, pr(k, t, 2.6, 3.6));
    h.pill(ctx, 'PUMPS OFFLINE', 1080, 592 - (1 - pq) * 18, { size: 20, padX: 22, padY: 10, bg: rgba('#3a0a1c', 0.9), border: C.coral, fill: C.peach, a: pq });
    h.arrow(ctx, 1080, 622, 1080, 676, rgba(C.coral, 1), 2.5, pq);

    // houses
    [1440, 1600, 1760].forEach((hx, i) => {
        const q = spr(k, pr(k, t, 0.5 + i * 0.2, 1.4 + i * 0.2));
        ctx.save(); ctx.translate(hx, 626); ctx.scale(q, q); ctx.translate(-hx, -626);
        h.shape(ctx, h.rrect(hx - 52, 556, 104, 72, 6), '#8a79e6');
        h.shape(ctx, pg([[hx - 66, 560], [hx, 506], [hx + 66, 560]]), '#d35f95');
        [-24, 14].forEach((wx, j) => {
            const off = t > 2 + i * 0.35 + j * 0.15;
            ctx.fillStyle = off ? 'rgba(8,12,40,0.6)' : rgba(C.gold, 0.9 - (Math.sin(t * 14 + i) > 0.8 ? 0.4 : 0));
            ctx.fillRect(hx + wx, 574, 26, 28);
        });
        ctx.restore();
    });
    ctx.restore();

    // HUD gauge: pressure emerald -> amber
    const pv = 88 - 70 * h.sm(pr(k, t, 1.8, 6.5));
    const gq = spr(k, pr(k, t, 0.6, 1.6));
    if (gq > 0) gauge(ctx, k, 1650, 270, 102 * gq, pv, { max: 100, col: mixc(C.emerald, C.amber, 1 - (pv - 18) / 70), bg: rgba('#F8FAFC', 0.14), lw: 15, label: 'PRESSURE' });
    h.pill(ctx, pv > 60 ? 'NORMAL' : 'PRESSURE DROPPING', 1650, 420, { size: 19, padX: 20, padY: 9, bg: rgba(C.slate, 0.85), border: mixc(C.emerald, C.amber, 1 - (pv - 18) / 70), fill: mixc(C.water, C.amber, 1 - (pv - 18) / 70), a: gq });
    foreground(ctx, k, t, { seed: 53, col: '#56FFE8', n: 42 });
    finish(ctx, k, t, C.cyan, 0.6);
    caption(ctx, k, t, 4, 'WATER LOSES PRESSURE', 'Treatment plants and pumping stations stall. Sewage backs up.', C.water);
}

/* ───────────────────────── S54 · backup batteries drain ───────────────────────── */
function battery(ctx, k, x, y, w, hgt, level, t, label) {
    const { h, C } = k;
    const col = level > 0.5 ? C.emerald : level > 0.2 ? C.amber : C.coral;
    const blink = level < 0.03 ? 0.5 + 0.5 * Math.sin(t * 8) : 1;
    fillP(ctx, h.rrect(x - w / 2, y - hgt / 2, w, hgt, 16), rgba(C.slate, 0.85));
    ctx.strokeStyle = rgba(level < 0.03 ? C.coral : '#F8FAFC', 0.7 * blink + 0.2); ctx.lineWidth = 3; ctx.beginPath(); h.rrect(x - w / 2, y - hgt / 2, w, hgt, 16)(ctx); ctx.stroke();
    fillP(ctx, h.rrect(x + w / 2 + 2, y - 12, 9, 24, 4), rgba('#F8FAFC', 0.7));
    const sw = (w - 28) / 5;
    for (let i = 0; i < 5; i++) {
        const f = Math.max(0, Math.min(1, level * 5 - i));
        if (f <= 0.01) continue;
        h.shape(ctx, h.rrect(x - w / 2 + 10 + i * (sw + 2), y - hgt / 2 + 10, Math.max(4, (sw - 2) * f), hgt - 20, 6), col);
    }
    h.text(ctx, label, x, y - hgt / 2 - 22, { size: 18, font: 'PoppinsM', fill: rgba(C.foam, 0.85) });
}

function s54(ctx, k, t) {
    const { h, C, W, H } = k;
    backdrop(ctx, k, t, { top: '#080c1e', mid: '#171d62', bot: '#33145a', seed: 54, neb: [C.indigo, C.violet, C.amber], nebA: 0.14 });
    const u = pr(k, t, 1.6, 6.6);
    const lvl = 1 - u;
    const hrs = u < 0.5 ? 72 - 48 * (u / 0.5) : 24 * (1 - (u - 0.5) / 0.5);
    const dead = u > 0.97;
    const dim = 1 - 0.85 * h.sm(pr(k, t, 5.2, 6.9));
    ctx.save();
    h.applyCamera(ctx, W, H, { x: Math.sin(t * 0.3) * 18, y: Math.cos(t * 0.25) * 8, zoom: 1.02 + 0.03 * (t / 7.5), rot: 0 });

    // ---- cell tower
    const tx = 360, gy = 770;
    h.glow(ctx, tx, 500, 330, C.cyan, 0.14 * dim);
    ctx.save(); ctx.fillStyle = rgba('#05071a', 0.4); ctx.beginPath(); ctx.ellipse(tx, gy + 6, 140, 20, 0, 0, TAU); ctx.fill(); ctx.restore();
    const tq = spr(k, pr(k, t, 0.1, 1.0));
    ctx.save(); ctx.translate(tx, gy); ctx.scale(1, tq); ctx.translate(-tx, -gy);
    [-1, 1].forEach((sd) => h.shape(ctx, pg([[tx + sd * 10, 250], [tx + sd * 20, 250], [tx + sd * 96, gy], [tx + sd * 72, gy]]), '#6676e6'));
    ctx.strokeStyle = '#4a59c9'; ctx.lineWidth = 6; ctx.beginPath();
    for (let i = 0; i < 6; i++) {
        const y0 = 300 + i * 80, y1 = y0 + 80, w0 = 14 + (y0 - 250) * 0.115, w1 = 14 + (y1 - 250) * 0.115;
        ctx.moveTo(tx - w0, y0); ctx.lineTo(tx + w1, y1); ctx.moveTo(tx + w0, y0); ctx.lineTo(tx - w1, y1);
        ctx.moveTo(tx - w1, y1); ctx.lineTo(tx + w1, y1);
    }
    ctx.stroke();
    h.shape(ctx, h.rrect(tx - 54, 236, 108, 16, 6), '#8a9af2');
    [-40, 0, 40].forEach((dx) => h.shape(ctx, h.rrect(tx + dx - 8, 190, 16, 50, 6), '#F2FFFA'));
    ctx.restore();
    circ(ctx, tx, 176, 8 + 2 * Math.sin(t * 5), rgba(C.coral, dead ? 0.3 + 0.7 * Math.max(0, Math.sin(t * 8)) : 0.6 + 0.4 * Math.sin(t * 4)));
    // signal waves
    const sigA = 1 - h.sm(pr(k, t, 5.6, 6.8));
    for (let j = 0; j < 4; j++) {
        const r = 40 + mod(t * 36 + j * 40, 160), f = 1 - (r - 40) / 160;
        ctx.strokeStyle = rgba(C.sky, 0.7 * f * sigA); ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(tx, 215, r, -0.9, 0.9); ctx.stroke();
        ctx.beginPath(); ctx.arc(tx, 215, r, Math.PI - 0.9, Math.PI + 0.9); ctx.stroke();
    }
    // tower generator
    const P2 = mkIso(tx + 190, gy - 40, 80);
    isoBox(ctx, k, P2, -0.5, -0.4, 1.0, 0.8, 0.12, '#2a3a82', { plain: true });
    isoBox(ctx, k, P2, -0.4, -0.3, 0.8, 0.6, 0.5, '#F59E0B', { rim: rgba('#ffffff', 0.5) });
    // ---- data center
    const P = mkIso(1450, 585, 104);
    h.glow(ctx, 1450, 520, 360, C.gold, 0.12 * dim);
    isoBox(ctx, k, P, -1.8, -1.4, 3.6, 2.8, 0.14, '#243080', { plain: true });
    const hall = { id: 7, x: -1.3, y: -0.9, w: 2.4, d: 1.8 };
    isoBox(ctx, k, P, hall.x, hall.y, hall.w, hall.d, 1.1, '#4a57c4', { rim: rgba('#ffffff', 0.4) });
    isoWindows(ctx, k, t, P, hall, 1.1, 0, { cols: 9, rows: 3, lit: dim > 0.5 ? 1 : 0, goldMix: 0.15, alpha: dim + 0.2 });
    isoWindows(ctx, k, t, P, hall, 1.1, 1, { cols: 7, rows: 3, lit: dim > 0.5 ? 1 : 0, goldMix: 0.15, alpha: dim + 0.2 });
    [[-0.7, -0.4], [0.3, -0.3]].forEach(([ax, ay], i) => {
        isoBox(ctx, k, P, ax, ay, 0.7, 0.55, 0.22, '#7a88e0');
        const p = P(ax + 0.35, ay + 0.275, 0.24);
        ctx.save(); ctx.translate(p[0], p[1]); ctx.scale(1, 0.5);
        circ(ctx, 0, 0, 24, 'rgba(10,14,50,0.7)');
        ctx.rotate(t * (dead ? 0.2 : 7) * (i ? -1 : 1));
        for (let b = 0; b < 3; b++) { ctx.rotate(TAU / 3); ctx.fillStyle = rgba(C.sky, 0.85); ctx.fillRect(0, -3, 20, 6); }
        ctx.restore();
    });
    const P3 = P;
    isoBox(ctx, k, P3, 2.0, 0.0, 0.6, 0.5, 0.4, '#F59E0B', { rim: rgba('#ffffff', 0.5) });
    // exhaust puffs
    [[tx + 190, gy - 100], [1450 + (2.3 - 0.25) * 90, 585 + (2.3 + 0.25) * 52 - 40]].forEach(([ex, ey], n) => {
        const run = h.sm(pr(k, t, 1.1, 1.8)) * (1 - 0.0);
        for (let i = 0; i < 6; i++) {
            const a = mod(t * 0.6 + i / 6 + n * 0.3, 1);
            circ(ctx, ex + Math.sin(a * 6 + i) * 10 + a * 20, ey - a * 120, 6 + a * 22, rgba('#9aa6e8', 0.35 * (1 - a) * run));
        }
    });
    ctx.restore();

    // ---- centre readout
    const cq = spr(k, pr(k, t, 0.9, 1.9));
    if (cq > 0) gauge(ctx, k, 910, 400, 128 * cq, 100 * lvl, { max: 100, col: lvl > 0.5 ? C.emerald : lvl > 0.2 ? C.amber : C.coral, bg: rgba('#F8FAFC', 0.14), lw: 16, label: 'BACKUP' });
    const readout = dead ? '0%' : `${Math.round(hrs)}H`;
    const blink = dead ? 0.55 + 0.45 * Math.sin(t * 8) : 1;
    h.text(ctx, readout, 910, 600, { size: 92, font: 'PoppinsB', fill: dead ? C.coral : lvl > 0.5 ? C.light : C.amber, a: cq * blink });
    [['72H', 0], ['24H', 0.5], ['0%', 1]].forEach(([lab, at], i) => {
        const hit = u >= at - 0.001 && t > 1.6;
        h.pill(ctx, lab, 790 + i * 120, 690, { size: 20, padX: 20, padY: 9, bg: hit ? rgba(i === 2 ? C.coral : i === 1 ? C.amber : C.emerald, 0.9) : rgba(C.slate, 0.7), border: rgba('#F8FAFC', 0.35), fill: hit ? '#0B1020' : rgba('#F8FAFC', 0.6), a: cq });
    });
    h.pill(ctx, 'GRID POWER LOST  ·  GENERATORS ON', 910, 190, { size: 20, padX: 26, padY: 11, bg: rgba(C.slate, 0.85), border: rgba(C.gold, 0.8), fill: C.gold, a: h.easeOut(pr(k, t, 1.0, 1.8)) });
    // batteries
    const bq = spr(k, pr(k, t, 1.2, 2.2));
    if (bq > 0) {
        battery(ctx, k, 400, 856, 250, 60, lvl, t, `CELL TOWER  ·  ${dead ? '0%' : Math.round(hrs) + 'H'} LEFT`);
        battery(ctx, k, 1450, 856, 250, 60, lvl, t, `DATA CENTER  ·  ${dead ? '0%' : Math.round(hrs) + 'H'} LEFT`);
    }
    foreground(ctx, k, t, { seed: 54, col: '#FFD349', n: 40 });
    finish(ctx, k, t, C.amber, 0.62);
    caption(ctx, k, t, 5, 'BACKUP POWER IS A COUNTDOWN', 'Generators hold roughly 24 to 72 hours of fuel.', C.amber);
}

/* ───────────────────────── S55 · fuel stalls ───────────────────────── */
function truck(ctx, k, x, y, s, cab, t, stopped) {
    const { h, C } = k;
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    // headlight cone
    const bl = stopped ? 0.18 : 0.4;
    ctx.fillStyle = lin(ctx, 138, -48, 400, -48, [[0, rgba('#FFF4D0', bl)], [1, rgba('#FFF4D0', 0)]]);
    ctx.beginPath(); ctx.moveTo(138, -52); ctx.lineTo(420, -100); ctx.lineTo(420, 10); ctx.lineTo(138, -40); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(5,7,26,0.4)'; ctx.beginPath(); ctx.ellipse(0, 4, 150, 9, 0, 0, TAU); ctx.fill();
    h.shape(ctx, h.rrect(-140, -34, 275, 16, 6), '#2a3380');
    h.shape(ctx, h.rrect(-136, -104, 196, 76, 38), '#c9d6ff');
    h.shape(ctx, h.rrect(-96, -104, 28, 76, 6), '#F59E0B');
    h.shape(ctx, h.rrect(-40, -104, 14, 76, 4), '#F59E0B');
    h.shape(ctx, h.rrect(66, -84, 70, 58, 14), cab);
    h.shape(ctx, h.rrect(102, -74, 26, 24, 6), '#78EBF9');
    [-100, -48, 74, 112].forEach((wx) => { circ(ctx, wx, -6, 22, '#0B1020'); circ(ctx, wx, -6, 10, '#7a88c8'); });
    if (stopped) {
        const bk = Math.sin(t * 8 + x * 0.01) > 0 ? 1 : 0.15;
        circ(ctx, 138, -50, 9, rgba(C.amber, bk)); circ(ctx, -142, -62, 9, rgba(C.amber, bk));
        h.glow(ctx, 138, -50, 60, C.amber, 0.5 * bk); h.glow(ctx, -142, -62, 60, C.amber, 0.5 * bk);
    }
    ctx.restore();
}

function s55(ctx, k, t) {
    const { h, C, W, H } = k;
    backdrop(ctx, k, t, { top: '#060914', mid: '#121a52', bot: '#2a1456', seed: 55, neb: [C.indigo, C.violet, C.amber], nebA: 0.13 });
    const x = pr(k, t, 1.5, 3.2);
    const ft = Math.min(t, 1.5) + (1.7 / 3) * (1 - Math.pow(1 - x, 3));
    const stopped = x >= 1;
    ctx.save();
    h.applyCamera(ctx, W, H, { x: 40 - t * 10, y: Math.sin(t * 0.3) * 8, zoom: 1.03 + 0.03 * (t / 7.5), rot: 0 });
    // skyline
    const sr = mkRng(h, 5501);
    let bx = -60, bi = 0;
    while (bx < 2000) {
        const w = 90 + sr() * 60, hh = 90 + sr() * 190;
        h.shape(ctx, h.rrect(bx, 560 - hh, w, hh + 120, 4), '#222b7a');
        for (let r = 0; r < Math.floor(hh / 34); r++) for (let c = 0; c < Math.floor(w / 28); c++) {
            const key = bi * 100 + r * 9 + c;
            const was = hv(h, key) < 0.5;
            const on = was && (t < 1.8 + hv(h, key + 3) * 1.2 || hv(h, key + Math.floor(t * 2)) > 0.97);
            ctx.fillStyle = on ? rgba(C.gold, 0.85) : 'rgba(8,12,40,0.5)';
            ctx.fillRect(bx + 10 + c * 28, 560 - hh + 12 + r * 34, 14, 18);
        }
        bx += w + 10 + sr() * 14; bi++;
    }
    // pipeline
    const piY = 300;
    [120, 480, 840, 1200, 1560].forEach((px) => h.shape(ctx, h.rrect(px - 14, piY + 28, 28, 240, 6), '#3b4ba8'));
    h.shape(ctx, h.rrect(-300, piY - 28, 2600, 56, 28), '#5f86e8');
    for (let fx = -20; fx < 2100; fx += 240) h.shape(ctx, h.rrect(fx - 10, piY - 40, 20, 80, 6), '#8aa3f5');
    h.drawBezierFlow(ctx, -200, piY, 300, piY, 1500, piY, 2100, piY, ft, C.gold, 30, 6, 0.1);
    // valves
    [480, 960, 1440].forEach((vx, i) => {
        const q = spr(k, pr(k, t, 0.3 + i * 0.2, 1.2 + i * 0.2));
        ctx.save(); ctx.translate(vx, piY); ctx.scale(q, q); ctx.translate(-vx, -piY);
        h.shape(ctx, h.rrect(vx - 6, piY - 100, 12, 74, 4), '#c9d6ff');
        h.shape(ctx, h.rrect(vx - 44, piY - 40, 88, 80, 16), '#F59E0B');
        const th = 6 * ft + i;
        ctx.strokeStyle = C.peach; ctx.lineWidth = 7; ctx.lineCap = 'round';
        for (let s = 0; s < 3; s++) { const a = th + (s * Math.PI) / 3; ctx.beginPath(); ctx.moveTo(vx + Math.cos(a) * 54, piY - 108 + Math.sin(a) * 15); ctx.lineTo(vx - Math.cos(a) * 54, piY - 108 - Math.sin(a) * 15); ctx.stroke(); }
        h.shape(ctx, h.ell(vx, piY - 108, 9, 6), C.coral);
        const lampOn = stopped ? (Math.sin(t * 7 + i) > 0 ? 1 : 0.2) : 1;
        circ(ctx, vx + 26, piY + 22, 8, stopped ? rgba(C.coral, lampOn) : C.emerald);
        if (stopped) {
            const fr = h.sm(pr(k, t, 3.2, 4.4));
            ctx.strokeStyle = rgba(C.sky, 0.7 * fr); ctx.lineWidth = 3;
            for (let s = 0; s < 6; s++) { const a = (s * TAU) / 6 + 0.3; ctx.beginPath(); ctx.moveTo(vx + Math.cos(a) * 52, piY + Math.sin(a) * 52); ctx.lineTo(vx + Math.cos(a) * (52 + 26 * fr), piY + Math.sin(a) * (52 + 26 * fr)); ctx.stroke(); }
            h.glow(ctx, vx, piY, 90, C.sky, 0.2 * fr);
        }
        ctx.restore();
    });
    // highway
    fillP(ctx, pg([[-300, 640], [2300, 640], [2300, 810], [-300, 810]]), lin(ctx, 0, 640, 0, 810, [[0, '#0c1236'], [1, '#080c28']]));
    fillP(ctx, pg([[-300, 810], [2300, 810], [2300, 850], [-300, 850]]), '#050820');
    ctx.strokeStyle = rgba(C.sky, 0.35); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-300, 650); ctx.lineTo(2300, 650); ctx.moveTo(-300, 800); ctx.lineTo(2300, 800); ctx.stroke();
    ctx.save(); ctx.setLineDash([60, 50]); ctx.lineDashOffset = -ft * 260; ctx.strokeStyle = rgba('#F2FFFA', 0.4); ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-300, 725); ctx.lineTo(2300, 725); ctx.stroke(); ctx.restore();
    const lane1 = [260, 760, 1260, 1700], lane2 = [520, 1020, 1520];
    lane1.forEach((fx, i) => truck(ctx, k, fx - 270 + 130 * ft, 706, 0.9, '#FF5770', t + i, stopped));
    lane2.forEach((fx, i) => truck(ctx, k, fx - 270 + 130 * ft, 786, 1.08, '#ED278F', t + i * 2, stopped));
    ctx.restore();

    // HUD
    const flow = 100 * Math.pow(1 - x, 2);
    const gq = spr(k, pr(k, t, 0.5, 1.5));
    if (gq > 0) gauge(ctx, k, 1700, 470, 70 * gq, flow, { max: 100, col: flow > 30 ? C.gold : C.coral, bg: rgba('#F8FAFC', 0.14), lw: 12, label: 'FLOW' });
    const pq = spr(k, pr(k, t, 2.4, 3.4));
    h.pill(ctx, 'VALVES FROZEN MID-FLOW', 960, 130 - (1 - pq) * 16, { size: 22, padX: 26, padY: 11, bg: rgba('#3a0a1c', 0.9), border: C.coral, fill: C.peach, a: pq });
    const cq = spr(k, pr(k, t, 4.2, 5.2));
    h.pill(ctx, 'FUEL PUMPS + PAYMENTS DOWN', 1360, 590 - (1 - cq) * 16, { size: 20, padX: 24, padY: 10, bg: rgba(C.slate, 0.9), border: C.amber, fill: C.amber, a: cq });
    foreground(ctx, k, t, { seed: 55, col: '#F59E0B', n: 36, dir: -0.2 });
    finish(ctx, k, t, C.amber, 0.66);
    caption(ctx, k, t, 6, 'FUEL STOPS MOVING', 'Pipelines, pumps and card readers all need power to resupply.', C.amber);
}

/* ───────────────────────── satellite sprite ───────────────────────── */
function drawSat(ctx, k, x, y, s, rot, t, glowCol) {
    const { h, C } = k;
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s);
    h.glow(ctx, 0, 0, 90, glowCol || C.gold, 0.28);
    h.shape(ctx, h.rrect(-34, -4, 14, 8, 2), '#8a98e8'); h.shape(ctx, h.rrect(20, -4, 14, 8, 2), '#8a98e8');
    [[-100, -34], [34, 100]].forEach(([px, pe]) => {
        h.shape(ctx, h.rrect(px, -11, pe - px, 22, 3), '#3b5bd8');
        ctx.strokeStyle = rgba('#78EBF9', 0.55); ctx.lineWidth = 1.5; ctx.beginPath();
        for (let i = 1; i < 4; i++) { const xx = px + ((pe - px) * i) / 4; ctx.moveTo(xx, -11); ctx.lineTo(xx, 11); }
        ctx.moveTo(px, 0); ctx.lineTo(pe, 0); ctx.stroke();
    });
    h.shape(ctx, h.rrect(-22, -17, 44, 34, 6), '#FFD349');
    h.shape(ctx, h.ell(0, -26, 10, 4, 0), '#F2FFFA');
    circ(ctx, 8, 6, 3, rgba('#ED278F', 0.5 + 0.5 * Math.sin(t * 4)));
    ctx.restore();
}

/* ───────────────────────── S56 · zoom straight up ───────────────────────── */
function s56(ctx, k, t) {
    const { h, C, W, H } = k;
    const a = h.easeInOut(pr(k, t, 0.2, 7.0));
    const alt = a * 3.2;
    backdrop(ctx, k, t, { top: mixc('#1c2a7a', '#04050e', a), mid: mixc('#5a52b8', '#0e1450', a), bot: mixc('#c2508f', '#2a1466', a), seed: 56, neb: [C.indigo, C.magenta, C.cyan], rings: false, stars: 210, starA: 0.12 + 0.88 * a, nebA: 0.15 });
    ctx.save();
    h.applyCamera(ctx, W, H, { x: Math.sin(t * 0.4) * 10, y: 0, zoom: 1 + 0.08 * a, rot: Math.sin(t * 0.3) * 0.004 });
    // earth limb (revealed as the ground drops away)
    const R = 2800, eTop = lerpN(1320, 950, h.sm(pr(k, a, 0.35, 0.95)));
    const ecx = 960, ecy = eTop + R;
    h.glow(ctx, ecx, eTop + 60, 1300, C.cyan, 0.18 * h.sm(pr(k, a, 0.3, 0.9)));
    ctx.fillStyle = rad(ctx, ecx, ecy, R - 40, R + 90, [[0, rgba(C.sky, 0.0)], [0.35, rgba(C.sky, 0.45)], [1, rgba(C.cyan, 0)]]);
    ctx.beginPath(); ctx.arc(ecx, ecy, R + 90, 0, TAU); ctx.fill();
    ctx.fillStyle = lin(ctx, 0, eTop, 0, eTop + 300, [[0, '#2a58c8'], [1, '#0e1a62']]);
    ctx.beginPath(); ctx.arc(ecx, ecy, R, 0, TAU); ctx.fill();
    const lr = mkRng(h, 5601);
    for (let i = 0; i < 60; i++) {
        const lx = lr() * W, ly0 = ecy - Math.sqrt(Math.max(0, R * R - (lx - ecx) * (lx - ecx))) + 14 + lr() * 140;
        circ(ctx, lx, ly0, 1.6 + lr() * 2, rgba(C.gold, 0.5 + 0.4 * Math.sin(t * 2 + i)));
    }
    // speed streaks
    const vel = Math.sin(Math.PI * pr(k, t, 0.2, 7.0));
    const sr = mkRng(h, 5602);
    for (let i = 0; i < 26; i++) {
        const sx = sr() * W, d = 0.5 + sr() * 0.5, len = 40 + 220 * vel * d;
        const sy = mod(sr() * (H + 300) + alt * 700 * d, H + 300) - 150;
        ctx.strokeStyle = rgba('#F2FFFA', 0.2 * vel * d); ctx.lineWidth = 2 + d * 2;
        ctx.beginPath(); ctx.moveTo(sx, sy - len); ctx.lineTo(sx, sy); ctx.stroke();
    }
    // city skyline dropping away
    const gY = 880 + alt * 640;
    if (gY < 1300) {
        const kr = mkRng(h, 5603);
        for (let bx = -40; bx < W + 60; bx += 70) {
            const bw = 56 + kr() * 40, bh = 60 + kr() * 200;
            h.shape(ctx, h.rrect(bx, gY - bh, bw, bh + 400, 3), '#2a2f86');
            for (let r = 0; r < Math.floor(bh / 30); r++) if (hv(h, bx + r * 3) < 0.45) { ctx.fillStyle = rgba(C.gold, 0.8); ctx.fillRect(bx + 10 + hv(h, bx + r) * 20, gY - bh + 12 + r * 30, 10, 14); }
        }
    }
    // clouds
    const cr = mkRng(h, 5604);
    for (let i = 0; i < 15; i++) {
        const d = 0.5 + cr() * 0.5, wy = 0.15 + cr() * 3.3, cx0 = cr() * (W + 400) - 200, sc = (0.8 + cr() * 1.2) * d;
        const y = 880 - (wy - alt * d) * 620 * d, x = cx0 + Math.sin(t * 0.3 + i) * 30 + t * 8 * d;
        if (y < -260 || y > 1300) continue;
        const xx = mod(x + 200, W + 400) - 200;
        const col = mixc('#F2FFFA', '#FFBC84', 0.25 * (1 - a)), ps = [[0, 0, 110, 52], [-110, 18, 80, 40], [100, 20, 90, 42], [-50, -28, 70, 40], [46, -34, 62, 36]];
        ps.forEach(([ox, oy, rx, ry]) => h.shape(ctx, h.ell(xx + ox * sc, y + oy * sc, rx * sc, ry * sc), mixc(col, '#8b86d6', 0.08)));
    }
    // LEO ring
    const rg0 = h.sm(pr(k, a, 0.4, 1.0));
    if (rg0 > 0.01) {
        const rcx = 960, rcy = lerpN(-260, 330, rg0), rx = 840, ry = lerpN(16, 170, rg0);
        const sats = [];
        for (let i = 0; i < 12; i++) {
            const an = (i / 12) * TAU + t * 0.22;
            sats.push({ i, an, x: rcx + Math.cos(an) * rx, y: rcy + Math.sin(an) * ry, sn: Math.sin(an) });
        }
        h.glow(ctx, rcx, rcy, 700, C.gold, 0.08 * rg0);
        const dsat = (s2) => {
            const q = spr(k, pr(k, t, 3.6 + s2.i * 0.18, 4.5 + s2.i * 0.18));
            if (q <= 0) return;
            drawSat(ctx, k, s2.x, s2.y, (0.8 + 0.35 * s2.sn) * q, Math.cos(s2.an) * 0.15, t, C.gold);
        };
        sats.filter((s2) => s2.sn < 0).forEach(dsat);
        ctx.strokeStyle = rgba(C.gold, 0.14); ctx.lineWidth = 22; ctx.beginPath(); ctx.ellipse(rcx, rcy, rx, ry, 0, 0, TAU); ctx.stroke();
        ctx.strokeStyle = rgba(C.gold, 0.85); ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(rcx, rcy, rx, ry, 0, 0, TAU); ctx.stroke();
        ctx.save(); ctx.setLineDash([6, 16]); ctx.lineDashOffset = -t * 30; ctx.strokeStyle = rgba(C.sky, 0.7); ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(rcx, rcy, rx - 20, ry - 10, 0, 0, TAU); ctx.stroke(); ctx.restore();
        sats.filter((s2) => s2.sn >= 0).forEach(dsat);
        if (a > 0.85) {
            const q = spr(k, pr(k, a, 0.85, 0.98));
            h.pill(ctx, 'LOW-EARTH ORBIT', 960, rcy + ry + 74 - (1 - q) * 16, { size: 24, padX: 28, padY: 12, bg: rgba(C.slate, 0.85), border: C.gold, fill: C.gold, a: q });
        }
    }
    ctx.restore();
    // HUD: altitude + ruler
    const aq = h.easeOut(pr(k, t, 0.4, 1.2));
    h.pill(ctx, `ALTITUDE  ${String(Math.round(550 * a)).padStart(3, ' ')} KM`, 1590, 200, { size: 22, padX: 26, padY: 11, bg: rgba(C.slate, 0.85), border: rgba(C.sky, 0.8), fill: C.sky, a: aq });
    ctx.strokeStyle = rgba('#F8FAFC', 0.35 * aq); ctx.lineWidth = 3;
    for (let y = -40; y < H; y += 44) {
        const yy = mod(y + alt * 420, H + 44) - 22;
        if (yy < 260 || yy > 860) continue;
        const major = Math.round((yy - alt * 420) / 44) % 4 === 0;
        ctx.beginPath(); ctx.moveTo(1790, yy); ctx.lineTo(1790 + (major ? 26 : 12), yy); ctx.stroke();
    }
    foreground(ctx, k, t, { seed: 56, col: '#F2FFFA', n: 30, dir: -2.2, dx: 0 });
    finish(ctx, k, t, C.gold, 0.55);
    caption(ctx, k, t, 7, 'LOOK STRAIGHT UP', 'Past the clouds, the story continues in orbit.', C.sky);
}

/* ───────────────────────── S57 · puffed-up atmosphere drag ───────────────────────── */
function s57(ctx, k, t) {
    const { h, C, W, H } = k;
    const heat = h.sm(pr(k, t, 0.8, 4.2));
    backdrop(ctx, k, t, { top: '#04050e', mid: '#120f4a', bot: mixc('#2a1466', '#5a1a58', heat), seed: 57, neb: [C.violet, mixc(C.indigo, C.coral, heat), C.magenta], rings: false, stars: 190 });
    ctx.save();
    h.applyCamera(ctx, W, H, { x: Math.sin(t * 0.3) * 16, y: Math.cos(t * 0.22) * 8, zoom: 1.02 + 0.03 * (t / 7.5), rot: Math.sin(t * 0.2) * 0.003 });
    const ex = 960, ey = 1650, R = 1100;
    const Ro = R + 150 + 230 * heat + 14 * Math.sin(t * 1.3);
    const warm = mixc('#8b3fd8', '#FF5770', heat);
    ctx.fillStyle = rad(ctx, ex, ey, R - 10, Ro, [[0, rgba(C.sky, 0.6)], [0.16, rgba(C.cyan, 0.3)], [0.45, rgba(warm, 0.34)], [0.8, rgba(C.coral, 0.14 * heat)], [1, rgba(warm, 0)]]);
    ctx.beginPath(); ctx.arc(ex, ey, Ro, 0, TAU); ctx.fill();
    for (let i = 0; i < 18; i++) {
        const an = -2.2 + i * 0.072, rr = R + 70 + heat * (110 + 100 * hv(h, i + 3)) + 18 * Math.sin(t * 1.5 + i);
        h.glow(ctx, ex + Math.cos(an) * rr, ey + Math.sin(an) * rr, 120 + 90 * heat, i % 2 ? C.coral : '#8b3fd8', 0.2 + 0.18 * heat);
    }
    drawEarthSafe(ctx, k, ex, ey, R, t);
    // thermosphere molecules lifting
    const mr = mkRng(h, 5701);
    for (let i = 0; i < 130; i++) {
        const an = -2.25 + mr() * 1.35, ph = mr(), sp = 0.04 + mr() * 0.05;
        const f = mod(ph + t * sp * (0.5 + heat * 1.2), 1);
        const rr = R + 24 + f * (230 + 300 * heat);
        const x = ex + Math.cos(an) * rr, y = ey + Math.sin(an) * rr;
        if (y > 1100) continue;
        circ(ctx, x, y, 2 + 2.5 * heat * (1 - f) + 1, rgba(mixc('#C692C6', '#FF5770', heat * (0.4 + f * 0.6)), 0.85 * Math.sin(Math.PI * f)));
    }
    // storm energy streaming in
    const sq = h.sm(pr(k, t, 0.3, 1.2));
    if (sq > 0) {
        h.drawBezierFlow(ctx, 120, 160, 420, 120, 520, 460, 760, 640, t, C.coral, 12, 5, 0.3);
        h.drawBezierFlow(ctx, 60, 330, 330, 300, 380, 560, 560, 690, t, C.peach, 10, 4, 0.26);
        h.drawBezierFlow(ctx, 240, 70, 640, 100, 700, 420, 900, 600, t, C.gold, 10, 4, 0.34);
        h.pill(ctx, 'SOLAR STORM ENERGY', 330, 150, { size: 20, padX: 22, padY: 10, bg: rgba('#3a0a1c', 0.9), border: C.coral, fill: C.peach, a: sq });
    }
    // orbit + satellite
    const orb0 = R + 380;
    ctx.save(); ctx.setLineDash([10, 14]); ctx.lineDashOffset = -t * 12; ctx.strokeStyle = rgba(C.sky, 0.45); ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(ex, ey, orb0, -2.4, -0.75); ctx.stroke(); ctx.restore();
    const decay = h.sm(pr(k, t, 2.2, 7));
    const th = -2.0 + 0.9 * pr(k, t, 0, 7.35);
    const orbR = orb0 - 100 * decay;
    ctx.strokeStyle = rgba(C.coral, 0.65); ctx.lineWidth = 4; ctx.beginPath();
    for (let i = 0; i <= 60; i++) {
        const a2 = -2.0 + (th + 2.0) * (i / 60), d2 = h.sm(pr(k, ((a2 + 2.0) / 0.9) * 7.35, 2.2, 7));
        const rr = orb0 - 100 * d2;
        const px = ex + Math.cos(a2) * rr, py = ey + Math.sin(a2) * rr;
        i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.stroke();
    const sx = ex + Math.cos(th) * orbR, sy = ey + Math.sin(th) * orbR;
    const Tn = [-Math.sin(th), Math.cos(th)], Nn = [Math.cos(th), Math.sin(th)];
    for (let i = 0; i < 26; i++) {
        const s2 = mod(t * 1.1 + i / 26, 1), j = (hv(h, i * 3.3) - 0.5) * 90;
        const px = sx + Tn[0] * 300 * (1 - s2) + Nn[0] * j, py = sy + Tn[1] * 300 * (1 - s2) + Nn[1] * j;
        circ(ctx, px, py, 4.5, rgba(i % 2 ? C.coral : C.peach, 0.9 * Math.sin(Math.PI * s2) * heat));
    }
    drawSat(ctx, k, sx, sy, 1.9, th + Math.PI / 2, t, C.coral);
    const dq = spr(k, pr(k, t, 3.6, 4.6));
    if (dq > 0) {
        h.arrow(ctx, sx - Tn[0] * 60, sy - Tn[1] * 60, sx - Tn[0] * 190, sy - Tn[1] * 190, C.coral, 6, dq);
        h.pill(ctx, 'DRAG', sx - Tn[0] * 240 - Nn[0] * 50, sy - Tn[1] * 240 - Nn[1] * 50, { size: 22, padX: 22, padY: 10, bg: rgba('#3a0a1c', 0.92), border: C.coral, fill: C.peach, a: dq });
    }
    ctx.restore();
    const hq = spr(k, pr(k, t, 2.0, 3.0));
    h.pill(ctx, 'HEATED, PUFFED-UP UPPER ATMOSPHERE', 960, 700 - (1 - hq) * 16, { size: 22, padX: 28, padY: 12, bg: rgba(C.slate, 0.85), border: mixc(C.lav, C.coral, heat), fill: C.light, a: hq });
    h.arrow(ctx, 960, 664, 960, 560, mixc(C.lav, C.coral, heat), 3, hq);
    const oq = spr(k, pr(k, t, 5.0, 6.0));
    h.pill(ctx, 'ORBIT SLOWLY DECAYS', 1440, 520, { size: 20, padX: 22, padY: 10, bg: rgba(C.slate, 0.85), border: rgba(C.sky, 0.8), fill: C.sky, a: oq });
    foreground(ctx, k, t, { seed: 57, col: '#C692C6', n: 40 });
    finish(ctx, k, t, C.magenta, 0.62);
    caption(ctx, k, t, 8, 'THE SKY PUFFS UP', 'Dense air reaches higher and drags softly on satellites.', C.coral);
}

function drawEarthSafe(ctx, k, x, y, r, t) {
    ctx.save();
    k.h.drawEarth(ctx, x, y, r, t, { darkRatio: 0.3, aurora: 0.9 });
    ctx.restore();
    ctx.globalAlpha = 1;
}

/* ───────────────────────── S58 · static + GPS drift ───────────────────────── */
function zig(h, x0, y0, x1, y1, seed, amp, n) {
    const pts = [[x0, y0]];
    const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
    for (let i = 1; i < n; i++) {
        const f = i / n, o = (hv(h, seed * 31 + i * 7.7) - 0.5) * 2 * amp;
        pts.push([x0 + dx * f + nx * o, y0 + dy * f + ny * o]);
    }
    pts.push([x1, y1]);
    return pts;
}
function strokePts(ctx, pts) { ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke(); }

function s58(ctx, k, t) {
    const { h, C, W, H } = k;
    backdrop(ctx, k, t, { top: '#04050e', mid: '#171058', bot: '#34135e', seed: 58, neb: [C.violet, C.indigo, C.lav], rings: false, stars: 190 });
    ctx.save();
    h.applyCamera(ctx, W, H, { x: Math.sin(t * 0.3) * 14, y: Math.cos(t * 0.24) * 8, zoom: 1.0 + 0.04 * (t / 7.5), rot: 0 });
    const pop = spr(k, pr(k, t, 0.1, 1.0));
    const pulse = 0.5 + 0.5 * Math.sin(t * 3);
    h.glow(ctx, 690, 520, 560, C.lav, 0.16 + 0.12 * pulse + 0.1 * k.wp);
    ctx.save();
    ctx.translate(690, 520 + Math.sin(t * 0.9) * 12); ctx.rotate(-0.1 + Math.sin(t * 0.4) * 0.04); ctx.scale(pop, pop);
    // arms
    h.shape(ctx, h.rrect(-152, -8, 54, 16, 4), '#8a98e8'); h.shape(ctx, h.rrect(98, -8, 54, 16, 4), '#8a98e8');
    // panels
    [[-480, -150], [150, 480]].forEach(([px, pe], side) => {
        h.shape(ctx, h.rrect(px, -82, pe - px, 164, 8), '#2d4bd0');
        ctx.save(); ctx.beginPath(); h.rrect(px, -82, pe - px, 164, 8)(ctx); ctx.clip();
        ctx.strokeStyle = rgba('#78EBF9', 0.4); ctx.lineWidth = 2; ctx.beginPath();
        for (let i = 1; i < 6; i++) { const xx = px + ((pe - px) * i) / 6; ctx.moveTo(xx, -82); ctx.lineTo(xx, 82); }
        for (let i = 1; i < 3; i++) { const yy = -82 + (164 * i) / 3; ctx.moveTo(px, yy); ctx.lineTo(pe, yy); }
        ctx.stroke();
        const gl = mod(t * 0.35 + side * 0.4, 1.6) - 0.3;
        ctx.fillStyle = lin(ctx, px + gl * 330 - 60, -82, px + gl * 330 + 20, 82, [[0, rgba('#ffffff', 0)], [0.5, rgba('#ffffff', 0.2)], [1, rgba('#ffffff', 0)]]);
        ctx.fillRect(px, -82, pe - px, 164);
        // surface charge
        const cr = mkRng(h, 5801 + side);
        for (let i = 0; i < 14; i++) {
            const cx2 = px + 14 + cr() * (pe - px - 28), cy2 = -66 + cr() * 132, plus = i % 2 === 0;
            const al = 0.4 + 0.5 * Math.sin(t * 3 + i * 1.7);
            ctx.strokeStyle = rgba(plus ? C.coral : C.sky, Math.max(0.1, al)); ctx.lineWidth = 3;
            ctx.beginPath(); ctx.moveTo(cx2 - 6, cy2); ctx.lineTo(cx2 + 6, cy2); if (plus) { ctx.moveTo(cx2, cy2 - 6); ctx.lineTo(cx2, cy2 + 6); } ctx.stroke();
        }
        ctx.restore();
    });
    // body
    h.shape(ctx, h.rrect(-102, -92, 204, 184, 18), '#FFD349');
    ctx.save(); ctx.beginPath(); h.rrect(-102, -92, 204, 184, 18)(ctx); ctx.clip();
    ctx.strokeStyle = rgba('#F59E0B', 0.55); ctx.lineWidth = 3; ctx.beginPath();
    for (let i = 0; i < 7; i++) { ctx.moveTo(-100 + i * 34, -92); ctx.lineTo(-60 + i * 34 + (i % 2) * 14, 92); }
    ctx.stroke(); ctx.restore();
    h.shape(ctx, h.rrect(-62, -58, 124, 56, 10), '#171d55');
    for (let i = 0; i < 5; i++) circ(ctx, -42 + i * 21, -30, 5, rgba(i % 2 ? C.water : C.coral, 0.5 + 0.5 * Math.sin(t * 4 + i)));
    h.shape(ctx, h.rrect(-4, -140, 8, 50, 3), '#c9d6ff');
    h.shape(ctx, h.ell(0, -142, 44, 15, -0.2), '#F2FFFA');
    h.shape(ctx, h.rrect(-30, 90, 60, 26, 8), '#8a98e8');
    // lightning
    const bucket = Math.floor(t * 12);
    if (t > 1.0) {
        for (let j = 0; j < 4; j++) {
            const sd = bucket * 11 + j * 3;
            if (hv(h, sd + 1) < 0.35) continue;
            const left = j % 2 === 0;
            const x0 = left ? -470 : 160, x1 = left ? -160 : 470;
            const y0 = -70 + hv(h, sd + 2) * 140, y1 = -70 + hv(h, sd + 3) * 140;
            const pts = zig(h, x0, y0, x1, y1, sd, 22, 9);
            ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
            ctx.strokeStyle = rgba(C.lav, 0.35); ctx.lineWidth = 14; strokePts(ctx, pts);
            ctx.strokeStyle = rgba(C.sky, 0.8); ctx.lineWidth = 5; strokePts(ctx, pts);
            ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; strokePts(ctx, pts);
            const m = pts[4], br = zig(h, m[0], m[1], m[0] + (hv(h, sd + 4) - 0.5) * 160, m[1] + (hv(h, sd + 5) - 0.5) * 120, sd + 9, 10, 4);
            ctx.strokeStyle = rgba(C.sky, 0.8); ctx.lineWidth = 3; strokePts(ctx, br);
            ctx.restore();
            h.glow(ctx, x1, y1, 60, '#ffffff', 0.45);
        }
    }
    ctx.restore();
    ctx.restore();

    // labels left
    const lq = spr(k, pr(k, t, 1.0, 2.0));
    h.pill(ctx, 'SURFACE CHARGING', 690, 250 - (1 - lq) * 16, { size: 22, padX: 26, padY: 11, bg: rgba(C.slate, 0.85), border: C.lav, fill: C.lav, a: lq });
    const l2 = spr(k, pr(k, t, 2.2, 3.2));
    h.pill(ctx, 'STATIC DISCHARGE ON THE ELECTRONICS', 690, 790 + (1 - l2) * 16, { size: 20, padX: 24, padY: 10, bg: rgba(C.slate, 0.85), border: rgba(C.sky, 0.8), fill: C.sky, a: l2 });

    // GPS timing panel
    const gq = spr(k, pr(k, t, 0.8, 1.8));
    ctx.save(); ctx.globalAlpha = 1;
    fillP(ctx, h.rrect(1300, 200, 520, 430, 28), rgba(C.slate, 0.72 * Math.min(1, gq)));
    ctx.strokeStyle = rgba(C.sky, 0.35 * Math.min(1, gq)); ctx.lineWidth = 2; ctx.beginPath(); h.rrect(1300, 200, 520, 430, 28)(ctx); ctx.stroke();
    ctx.restore();
    const drift = 0.1 + 3.4 * h.sm(pr(k, t, 1.6, 6.4));
    h.text(ctx, 'GPS TIMING', 1334, 242, { size: 26, font: 'PoppinsB', align: 'left', fill: C.sky, a: gq });
    h.text(ctx, 'clock signals from three satellites', 1334, 272, { size: 16, font: 'PoppinsR', align: 'left', fill: rgba(C.foam, 0.75), a: gq });
    const rows = [[340, C.sky, 0, 'SAT A'], [440, C.gold, drift * 0.9, 'SAT B'], [540, C.coral, -drift * 1.4, 'SAT C']];
    const off0 = mod((460 * (Math.PI / 2 + t * 3)) / (TAU * 3), 460 / 3);
    ctx.save(); ctx.setLineDash([6, 8]); ctx.strokeStyle = rgba('#F8FAFC', 0.25 * gq); ctx.lineWidth = 2;
    for (let n = 0; n < 3; n++) { const gx = 1334 + off0 + (n * 460) / 3; ctx.beginPath(); ctx.moveTo(gx, 296); ctx.lineTo(gx, 580); ctx.stroke(); }
    ctx.restore();
    rows.forEach(([ry, col, ph, lab], ri) => {
        h.text(ctx, lab, 1334, ry - 36, { size: 15, font: 'PoppinsM', align: 'left', fill: col, a: gq });
        ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.beginPath();
        for (let i = 0; i <= 90; i++) {
            const xx = 1334 + (i / 90) * 452, yy = ry + Math.sin(((xx - 1334) / 460) * TAU * 3 - t * 3 + ph) * 24;
            i ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy);
        }
        ctx.strokeStyle = rgba(col, 0.3 * gq); ctx.lineWidth = 10; ctx.stroke();
        ctx.strokeStyle = rgba(col, gq); ctx.lineWidth = 4; ctx.stroke(); ctx.restore();
    });
    h.pill(ctx, `CLOCK DRIFT  +${Math.round(drift * 14)} ns`, 1560, 596, { size: 18, padX: 22, padY: 9, bg: drift > 1.2 ? rgba('#3a0a1c', 0.92) : rgba(C.slate, 0.85), border: drift > 1.2 ? C.coral : C.emerald, fill: drift > 1.2 ? C.peach : C.water, a: gq });
    gauge(ctx, k, 1560, 762, 66 * Math.min(1, gq), 100 - 78 * h.sm(pr(k, t, 1.6, 6.4)), { max: 100, col: mixc(C.emerald, C.coral, h.sm(pr(k, t, 1.6, 6.4))), bg: rgba('#F8FAFC', 0.14), lw: 11, label: 'SYNC' });
    foreground(ctx, k, t, { seed: 58, col: '#C692C6', n: 40 });
    finish(ctx, k, t, C.lav, 0.62);
    caption(ctx, k, t, 9, 'STATIC CONFUSES THE ELECTRONICS', 'GPS timing, weather forecasts and finance depend on it.', C.lav);
}

/* ───────────────────────── S59 · dark globe, arcs drop ───────────────────────── */
const CITIES = [['NYC', -74, 41], ['LDN', 0, 51], ['FRA', 9, 50], ['TYO', 140, 36], ['SIN', 104, 1], ['SYD', 151, -34], ['DXB', 55, 25], ['GRU', -46, -23], ['BOM', 73, 19], ['PVG', 121, 31], ['LAX', -118, 34], ['JNB', 28, -26]];
const LINKS = [[0, 1, 'f'], [1, 2, 'f'], [3, 4, 'f'], [0, 3, 'f'], [2, 6, 'f'], [4, 5, 'f'], [10, 3, 'f'], [0, 7, 'f'], [8, 6, 'f'], [1, 0, 'a'], [6, 4, 'a'], [3, 5, 'a'], [2, 11, 'a'], [10, 0, 'a'], [9, 10, 'a'], [8, 1, 'a'], [7, 1, 'a']];

function s59(ctx, k, t) {
    const { h, C, W, H } = k;
    backdrop(ctx, k, t, { top: '#03040a', mid: '#0b1038', bot: '#1a0f42', seed: 59, neb: [C.indigo, C.violet, C.cyan], rings: false, nebA: 0.12 });
    ctx.save();
    h.applyCamera(ctx, W, H, { x: Math.sin(t * 0.3) * 14, y: Math.cos(t * 0.22) * 8, zoom: 1.0 + 0.04 * (t / 7.5), rot: 0 });
    const cx = 960, cy = 520, R = 320;
    const yaw = 0.6 + t * 0.12, tilt = 0.38, ct = Math.cos(tilt), st = Math.sin(tilt);
    const toRad = Math.PI / 180;
    const vec = (lon, lat) => { const lo = lon * toRad + yaw, la = lat * toRad; return [Math.cos(la) * Math.sin(lo), Math.sin(la), Math.cos(la) * Math.cos(lo)]; };
    const tiltV = (v) => [v[0], v[1] * ct - v[2] * st, v[1] * st + v[2] * ct];
    const scr = (v, s = 1) => [cx + v[0] * R * s, cy - v[1] * R * s];
    // globe body
    h.glow(ctx, cx, cy, R * 1.9, C.cyan, 0.12);
    ctx.fillStyle = rad(ctx, cx - R * 0.35, cy - R * 0.4, R * 0.1, R * 1.25, [[0, '#1d2d86'], [0.55, '#0c1346'], [1, '#050824']]);
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.clip();
    // lat/lon grid
    ctx.strokeStyle = rgba(C.sky, 0.11); ctx.lineWidth = 1.5;
    for (let lo = -180; lo < 180; lo += 30) {
        ctx.beginPath(); let pen = false;
        for (let la = -80; la <= 80; la += 4) { const v = tiltV(vec(lo, la)); if (v[2] > 0) { const p = scr(v); pen ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); pen = true; } else pen = false; }
        ctx.stroke();
    }
    for (let la = -60; la <= 60; la += 30) {
        ctx.beginPath(); let pen = false;
        for (let lo = -180; lo <= 180; lo += 4) { const v = tiltV(vec(lo, la)); if (v[2] > 0) { const p = scr(v); pen ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); pen = true; } else pen = false; }
        ctx.stroke();
    }
    // dot-matrix landmasses
    for (let lo = -180; lo < 180; lo += 6) for (let la = -60; la <= 74; la += 6) {
        const f = Math.sin(lo * 0.045 + 1.3) * Math.cos(la * 0.07) + 0.6 * Math.sin(lo * 0.11 + la * 0.05);
        if (f < 0.42) continue;
        const v = tiltV(vec(lo, la));
        if (v[2] < 0.05) continue;
        const p = scr(v);
        circ(ctx, p[0], p[1], 1.2 + v[2] * 1.6, rgba(C.sky, 0.16 + 0.3 * v[2]));
    }
    // two-tone shading: shadow bottom-right
    ctx.fillStyle = lin(ctx, cx - R * 0.2, cy - R * 0.2, cx + R, cy + R, [[0, 'rgba(5,8,30,0)'], [1, 'rgba(5,8,30,0.6)']]);
    ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
    ctx.restore();
    ctx.strokeStyle = rgba(C.sky, 0.55); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.stroke();
    ctx.strokeStyle = rgba('#ffffff', 0.35); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, R - 3, Math.PI * 1.05, Math.PI * 1.45); ctx.stroke();

    // arcs
    const alive = new Array(CITIES.length).fill(0);
    let aliveN = 0;
    LINKS.forEach(([ia, ib, ty], i) => {
        const dt = 2.1 + hv(h, i * 3.7 + 1) * 4.3;
        const col = ty === 'f' ? C.gold : C.sky;
        const a = vec(CITIES[ia][1], CITIES[ia][2]), b = vec(CITIES[ib][1], CITIES[ib][2]);
        const dot = Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
        const om = Math.acos(dot), so = Math.sin(om) || 1;
        const alt = 0.17 * Math.min(1, om / 1.4);
        const pt = (s) => {
            const k1 = Math.sin((1 - s) * om) / so, k2 = Math.sin(s * om) / so;
            const sc = 1 + alt * Math.sin(Math.PI * s) + 0.005;
            return tiltV([(a[0] * k1 + b[0] * k2) * sc, (a[1] * k1 + b[1] * k2) * sc, (a[2] * k1 + b[2] * k2) * sc]);
        };
        const vis = (v) => v[2] > 0 || v[0] * v[0] + v[1] * v[1] > 1.03;
        let L = 1;
        if (t >= dt) L = 0; else if (t > dt - 0.9) L = hv(h, Math.floor(t * 16) + i * 7) > 0.5 ? 1 : 0.12;
        if (L > 0.5 || t < dt) { alive[ia] += L; alive[ib] += L; }
        if (t < dt) aliveN++;
        const grow = h.easeOut(pr(k, t, 0.3 + 0.1 * i, 1.6 + 0.1 * i));
        const N = 40;
        const draw = (alpha, lw, dash) => {
            ctx.save(); ctx.lineCap = 'round'; if (dash) ctx.setLineDash(dash);
            ctx.beginPath(); let pen = false;
            for (let n = 0; n <= N * grow; n++) {
                const v = pt(n / N);
                if (vis(v)) { const p = scr(v); pen ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); pen = true; } else pen = false;
            }
            ctx.strokeStyle = alpha; ctx.lineWidth = lw; ctx.stroke(); ctx.restore();
        };
        if (L > 0) { draw(rgba(col, 0.2 * L), 9); draw(rgba(col, 0.9 * L), 2.8); }
        else draw(rgba(C.lav, 0.14), 2, [3, 9]);
        if (L > 0.5) for (let j = 0; j < 3; j++) {
            const s = mod(t * 0.28 + j / 3 + i * 0.13, 1), v = pt(s);
            if (!vis(v) || s > grow) continue;
            const p = scr(v); circ(ctx, p[0], p[1], 9, rgba(col, 0.25)); circ(ctx, p[0], p[1], 3.6, '#F2FFFA');
        }
    });
    // city nodes
    CITIES.forEach((c, i) => {
        const v = tiltV(vec(c[1], c[2]));
        if (v[2] < 0.12) return;
        const p = scr(v), on = alive[i] > 0.5;
        circ(ctx, p[0], p[1], 9 + 3 * Math.sin(t * 3 + i), rgba(on ? C.gold : C.lav, on ? 0.3 : 0.1));
        circ(ctx, p[0], p[1], 4.5, on ? '#FFF4D0' : rgba(C.lav, 0.5));
        if (v[2] > 0.45) h.text(ctx, c[0], p[0] + 14, p[1] - 12, { size: 13, font: 'PoppinsM', align: 'left', fill: rgba(C.foam, on ? 0.8 : 0.35) });
    });
    ctx.restore();

    // HUD
    const onlinePct = (100 * aliveN) / LINKS.length;
    const gq = spr(k, pr(k, t, 0.6, 1.6));
    if (gq > 0) gauge(ctx, k, 330, 480, 92 * gq, onlinePct, { max: 100, col: mixc(C.coral, C.gold, onlinePct / 100), bg: rgba('#F8FAFC', 0.14), lw: 15, label: 'LINKS UP' });
    h.text(ctx, `${LINKS.length - aliveN} OF ${LINKS.length} LINKS LOST`, 330, 626, { size: 20, font: 'PoppinsM', fill: aliveN < LINKS.length ? C.peach : rgba(C.foam, 0.8), a: gq });
    const lq = h.easeOut(pr(k, t, 0.8, 1.6));
    h.pill(ctx, 'FINANCIAL', 1640, 330, { size: 20, padX: 24, padY: 10, bg: rgba(C.slate, 0.85), border: C.gold, fill: C.gold, a: lq });
    h.pill(ctx, 'AVIATION', 1640, 396, { size: 20, padX: 24, padY: 10, bg: rgba(C.slate, 0.85), border: C.sky, fill: C.sky, a: lq });
    const tq = spr(k, pr(k, t, 4.2, 5.2));
    h.pill(ctx, 'TIMESTAMPS OUT OF SYNC', 1560, 560 - (1 - tq) * 14, { size: 19, padX: 22, padY: 10, bg: rgba('#3a0a1c', 0.92), border: C.coral, fill: C.peach, a: tq });
    foreground(ctx, k, t, { seed: 59, col: '#78EBF9', n: 34 });
    finish(ctx, k, t, C.cyan, 0.64);
    caption(ctx, k, t, 10, 'THE WORLD GOES QUIET', 'Financial and aviation links flicker, then drop off.', C.sky);
}

/* ───────────────────────── S60 · Earth from orbit, half dark ───────────────────────── */
function s60(ctx, k, t) {
    const { h, C, W, H } = k;
    backdrop(ctx, k, t, { top: '#03040a', mid: '#0a0e38', bot: '#1a0f44', seed: 60, neb: [C.indigo, C.violet, C.magenta], rings: false, nebA: 0.12, stars: 200 });
    ctx.save();
    h.applyCamera(ctx, W, H, { x: Math.sin(t * 0.2) * 12 - t * 2, y: Math.cos(t * 0.17) * 6, zoom: 1.0 + 0.035 * (t / 7.5), rot: 0 });
    const ex = 1250, ey = 545, R = 390;
    h.glow(ctx, 160, 140, 520, C.gold, 0.1);
    h.glow(ctx, ex, ey, R * 1.7, C.cyan, 0.1);
    // atmosphere rim
    ctx.fillStyle = rad(ctx, ex, ey, R - 4, R + 60, [[0, rgba(C.sky, 0.6)], [1, rgba(C.cyan, 0)]]);
    ctx.beginPath(); ctx.arc(ex, ey, R + 60, 0, TAU); ctx.fill();
    ctx.save();
    k.h.drawEarth(ctx, ex, ey, R, t, { darkRatio: 0.55, aurora: 0.5 });
    ctx.restore(); ctx.globalAlpha = 1;
    ctx.save(); ctx.beginPath(); ctx.arc(ex, ey, R, 0, TAU); ctx.clip();
    ctx.fillStyle = lin(ctx, ex - R * 0.3, 0, ex + R * 0.55, 0, [[0, 'rgba(4,5,24,0)'], [1, 'rgba(4,5,24,0.9)']]);
    ctx.fillRect(ex - R, ey - R, 2 * R, 2 * R);
    // golden night-side web
    const nr = mkRng(h, 6001);
    const nodes = [];
    for (let at = 0; at < 600 && nodes.length < 110; at++) {
        const a = nr() * TAU, d = Math.sqrt(nr()) * R * 0.95, id = nodes.length;
        const x = ex + Math.cos(a) * d, y = ey + Math.sin(a) * d;
        const rv = nr();
        if (x < ex - R * 0.1) continue;
        const clusterBias = Math.sin(x * 0.02) * Math.cos(y * 0.025);
        if (clusterBias < -0.45 && rv < 0.7) continue;
        const dimLine = ey - R * 0.05 + (hv(h, id * 4.1) - 0.5) * R * 0.5;
        const toDim = y > dimLine;
        const dimAmt = toDim ? h.sm(pr(k, t, 1.2 + hv(h, id * 2.3) * 3.6, 2.8 + hv(h, id * 2.3) * 3.6)) : 0;
        const fl = dimAmt > 0 && dimAmt < 1 ? 0.5 + 0.5 * hv(h, Math.floor(t * 10) + id) : 1;
        nodes.push({ x, y, lit: Math.max(0.06, 1 - dimAmt * 0.94) * (dimAmt > 0 && dimAmt < 1 ? fl : 1), id });
    }
    const deg = new Array(nodes.length).fill(0);
    ctx.lineCap = 'round';
    for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) {
        const dx = nodes[i].x - nodes[j].x, dy = nodes[i].y - nodes[j].y;
        if (dx * dx + dy * dy > 112 * 112 || deg[i] > 3 || deg[j] > 3) continue;
        deg[i]++; deg[j]++;
        const l = Math.min(nodes[i].lit, nodes[j].lit);
        ctx.strokeStyle = l > 0.3 ? rgba(C.gold, 0.15 + 0.55 * l) : rgba('#7a4a5a', 0.14);
        ctx.lineWidth = l > 0.3 ? 1.8 : 1.2;
        ctx.beginPath(); ctx.moveTo(nodes[i].x, nodes[i].y); ctx.lineTo(nodes[j].x, nodes[j].y); ctx.stroke();
    }
    nodes.forEach((n) => {
        const tw = 0.8 + 0.2 * Math.sin(t * 2 + n.id);
        if (n.lit > 0.3) { circ(ctx, n.x, n.y, 9 * n.lit, rgba(C.gold, 0.22 * tw)); circ(ctx, n.x, n.y, 3.4, rgba('#FFF4D0', 0.95 * n.lit)); }
        else circ(ctx, n.x, n.y, 2.4, rgba('#7a4a5a', 0.4));
    });
    ctx.restore();
    // dim front marker
    const front = h.sm(pr(k, t, 1.2, 6.4));
    ctx.save(); ctx.setLineDash([8, 12]); ctx.lineDashOffset = -t * 10; ctx.strokeStyle = rgba(C.peach, 0.35 * front); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(ex - R * 0.1, ey - R * 0.05); ctx.lineTo(ex + R * 0.98, ey - R * 0.05); ctx.stroke(); ctx.restore();
    // satellite drifting by
    drawSat(ctx, k, 260 + t * 38, 760 - t * 5 + Math.sin(t * 0.7) * 10, 1.0, 0.1 + Math.sin(t * 0.5) * 0.05, t, C.gold);
    // slow breathing ring
    const br = mod(t / 3.4, 1);
    ctx.strokeStyle = rgba(C.sky, 0.25 * (1 - br)); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(ex, ey, R + 14 + br * 90, 0, TAU); ctx.stroke();
    ctx.restore();

    const pq = spr(k, pr(k, t, 2.2, 3.2));
    h.pill(ctx, 'HALF THE NIGHT-SIDE WEB GOES DARK', 1250, 130 - (1 - pq) * 14, { size: 20, padX: 26, padY: 11, bg: rgba(C.slate, 0.85), border: rgba(C.peach, 0.8), fill: C.peach, a: pq });
    // the question
    const lines = [
        ['If another 2012-sized storm', 38, 'PoppinsM', rgba(C.foam, 0.9), 3.0, 330],
        ['heads straight toward us,', 38, 'PoppinsM', rgba(C.foam, 0.9), 3.9, 390],
        ['how much warning', 62, 'PoppinsB', C.gold, 4.9, 480],
        ['do we actually get?', 62, 'PoppinsB', C.gold, 5.7, 556],
    ];
    lines.forEach(([s, size, font, fill, at, y]) => {
        const q = h.easeOut(pr(k, t, at, at + 0.8));
        h.text(ctx, s, 96 - (1 - q) * 34, y, { size, font, align: 'left', fill, a: q });
    });
    foreground(ctx, k, t, { seed: 60, col: '#F2FFFA', n: 26, dir: 0.4 });
    finish(ctx, k, t, C.indigo, 0.72);
    caption(ctx, k, t, 11, 'EVERYTHING ASSUMES THE POWER IS ON', 'Every system depends on the one beneath it.', C.gold);
}

/* ───────────────────────── scheduler + transitions ───────────────────────── */
const SHOTS = [s49, s50, s51, s52, s53, s54, s55, s56, s57, s58, s59, s60];

function renderShot(ctx, k, i, T) {
    const lt = Math.max(0, T - BOUNDS[i] + LEAD);
    ctx.save();
    ctx.globalAlpha = 1;
    SHOTS[i](ctx, k, lt);
    ctx.restore();
    ctx.globalAlpha = 1;
}

export function draw(ctx, state) {
    const h = state.helpers, C = state.palette || h.COL;
    const W = state.W || 1920, H = state.H || 1080;
    const T = Math.max(0, Math.min(88.16, state.chapterT));
    const k = { h, C, W, H, wp: wordPulse(state, T) };
    ctx.save();
    ctx.globalAlpha = 1;
    ctx.setLineDash([]);

    let a = 11, b = -1, q = 0;
    for (let i = 0; i < 12; i++) if (T < BOUNDS[i + 1]) { a = i; break; }
    for (let j = 1; j < 12; j++) {
        const bt = BOUNDS[j];
        if (T >= bt - LEAD && T < bt + LEAD) { a = j - 1; b = j; q = (T - (bt - LEAD)) / TR; break; }
    }
    if (b < 0) renderShot(ctx, k, a, T);
    else {
        const e = h.easeInOut(q);
        ctx.save();
        ctx.translate(W / 2, H / 2); ctx.scale(1 + 0.05 * e, 1 + 0.05 * e); ctx.translate(-W / 2, -H / 2);
        renderShot(ctx, k, a, T);
        ctx.restore();
        const rr = e * 1280 + 1;
        ctx.save();
        ctx.beginPath(); ctx.arc(W / 2, H / 2, rr, 0, TAU); ctx.clip();
        ctx.translate(W / 2, H / 2); ctx.scale(1.07 - 0.07 * e, 1.07 - 0.07 * e); ctx.translate(-W / 2, -H / 2);
        renderShot(ctx, k, b, T);
        ctx.restore();
        // glowing iris edge
        ctx.save();
        const edge = Math.sin(Math.PI * q);
        ctx.strokeStyle = rgba(C.sky, 0.85 * edge); ctx.lineWidth = 12 * edge + 1; ctx.beginPath(); ctx.arc(W / 2, H / 2, rr, 0, TAU); ctx.stroke();
        ctx.strokeStyle = rgba('#ffffff', 0.9 * edge); ctx.lineWidth = 3; ctx.stroke();
        ctx.restore();
        h.glow(ctx, W / 2, H / 2, 700 * edge + 1, C.sky, 0.18 * edge);
    }
    ctx.restore();
    ctx.globalAlpha = 1;
}
