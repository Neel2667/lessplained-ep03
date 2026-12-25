// CH01 — "Nine Days From Darkness"  ·  @Lessplained Ep03 (kurzgesagt-cosmos)
// Deterministic: every pixel is a pure function of state.t / state.chapterT.
export const chapter = 'ch01';

/* ------------------------------------------------------------------ */
/*  helper binding (all helpers come from state.helpers)               */
/* ------------------------------------------------------------------ */
let TAU, clamp, lerp, frac, sm, easeInOut, easeOut, easeIn, spring, prog, hash,
    COL, mix, rgba, lg, rg, ell, rrect, poly, shape, applyCamera, cosmosBg, starfield,
    glow, vignette, drawOrbit, drawBezierFlow, drawSun, drawEarth, arrow, text, measure, pill, ringGauge;
let WORDS = [];
let GT = 0;

function bind(h) {
    ({
        TAU, clamp, lerp, frac, sm, easeInOut, easeOut, easeIn, spring, prog, hash,
        mix, rgba, lg, rg, ell, rrect, poly, shape, applyCamera, cosmosBg, starfield,
        glow, vignette, drawOrbit, drawBezierFlow, drawSun, drawEarth, arrow, text, measure, pill, ringGauge
    } = h);
    COL = h.COL;
}

const W = 1920, HH = 1080;
const SHOT_DUR = 6.94;
const TR = 0.4; // shot-to-shot blend

/* ------------------------------------------------------------------ */
/*  small utilities                                                    */
/* ------------------------------------------------------------------ */
const bez = (p0, c1, c2, p1, u) => {
    const v = 1 - u;
    return [
        v * v * v * p0[0] + 3 * v * v * u * c1[0] + 3 * v * u * u * c2[0] + u * u * u * p1[0],
        v * v * v * p0[1] + 3 * v * v * u * c1[1] + 3 * v * u * u * c2[1] + u * u * u * p1[1],
    ];
};
function dot(c, x, y, r, col, a = 1) {
    c.save(); c.globalAlpha *= a; c.fillStyle = col;
    c.beginPath(); c.arc(x, y, Math.max(0.1, r), 0, TAU); c.fill(); c.restore();
}
function ln(c, x0, y0, x1, y1, col, w, a = 1) {
    c.save(); c.globalAlpha *= a; c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); c.restore();
}
function ring(c, x, y, r, col, w, a = 1, dash = null) {
    c.save(); c.globalAlpha *= a; c.strokeStyle = col; c.lineWidth = w;
    if (dash) c.setLineDash(dash);
    c.beginPath(); c.arc(x, y, Math.max(0.1, r), 0, TAU); c.stroke(); c.restore();
}
const enter = (lt, d, dur = 0.8) => spring(prog(lt, d, d + dur));
const fmtK = (v) => (v >= 1000 ? `${Math.floor(v / 1000)},${String(v % 1000).padStart(3, '0')}` : String(v));

function wordPulse(t, decay = 7) {
    let m = 0;
    for (let i = 0; i < WORDS.length; i++) {
        const w = WORDS[i];
        const s = w && (w.start ?? w.s ?? w.t0 ?? w.begin);
        if (typeof s !== 'number') continue;
        const d = t - s;
        if (d >= 0 && d < 1) { const v = Math.exp(-d * decay); if (v > m) m = v; }
    }
    return m;
}

function pillE(c, s, x, y, e, o = {}) {
    if (e <= 0.01) return;
    c.save(); c.translate(x, y); c.scale(0.7 + 0.3 * e, 0.7 + 0.3 * e);
    pill(c, s, 0, 0, { ...o, a: clamp(e) * (o.a ?? 1) });
    c.restore();
}

// layer 1 + 2: backdrop gradient, nebulae, distant rings, twinkling stars
function backdrop(c, T, o) {
    cosmosBg(c, W, HH, o.top, o.mid, o.bot);
    (o.neb || []).forEach((n, i) => {
        glow(c, n[0] + Math.sin(T * 0.07 + i * 2) * 50, n[1] + Math.cos(T * 0.06 + i) * 35, n[2], n[3], n[4] * (0.88 + 0.12 * Math.sin(T * 0.5 + i)));
    });
    if (o.rc) {
        for (let i = 0; i < 3; i++) {
            c.save(); c.translate(o.rc[0], o.rc[1]); c.rotate(T * 0.012 * (i % 2 ? -1 : 1) + i);
            drawOrbit(c, 0, 0, 520 + i * 330, (520 + i * 330) * 0.38, COL.lav, 0.09, 2, [4, 18]);
            c.restore();
        }
    }
    starfield(c, W, HH, T, { count: o.count || 240, seed: o.seed || 1, driftX: o.dx ?? 10, driftY: o.dy ?? 0, a: o.sa ?? 1 });
}
// layer 4: ambient particles
function motes(c, T, seed, n, col, a = 0.5, spd = 20, sz = 2.2) {
    for (let i = 0; i < n; i++) {
        const h1 = hash(seed * 91 + i * 3.1), h2 = hash(seed * 57 + i * 5.7 + 1), h3 = hash(seed * 13 + i * 2.3 + 2);
        const x = frac(h1 + (T * spd * (0.3 + h2)) / W) * W;
        const y = (h2 * HH + Math.sin(T * 0.6 + h3 * TAU) * 30 + HH) % HH;
        const tw = 0.5 + 0.5 * Math.sin(T * 2 + h1 * 20);
        dot(c, x, y, sz * (0.4 + h3), col, a * tw);
    }
}
function rays(c, T, x, y, col, a = 0.06, n = 5) {
    c.save(); c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < n; i++) {
        const ang = -0.5 + i * 0.28 + Math.sin(T * 0.3 + i) * 0.05, w = 0.05 + 0.03 * hash(i + 4);
        c.fillStyle = rgba(col, a * (0.6 + 0.4 * Math.sin(T * 0.9 + i * 1.7)));
        c.beginPath(); c.moveTo(x, y);
        c.lineTo(x + Math.cos(ang - w) * 2600, y + Math.sin(ang - w) * 2600);
        c.lineTo(x + Math.cos(ang + w) * 2600, y + Math.sin(ang + w) * 2600);
        c.fill();
    }
    c.restore();
}
function whipLines(c, a, T) {
    if (a <= 0.01) return;
    c.save(); c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 46; i++) {
        const y = hash(i * 1.3) * HH, len = 300 + hash(i * 2.7) * 900, x = frac(hash(i * 5.1) + T * 3) * (W + len) - len;
        c.globalAlpha = a * (0.15 + 0.4 * hash(i + 3));
        c.fillStyle = lg(c, x, 0, x + len, 0, [[0, 'rgba(120,235,249,0)'], [1, 'rgba(255,255,255,0.9)']]);
        c.fillRect(x, y, len, 2 + hash(i) * 3);
    }
    c.restore();
}
const proj = (wx, wy, cam) => [W / 2 + (wx - (W / 2 + cam.x)) * cam.zoom, HH / 2 + (wy - (HH / 2 + cam.y)) * cam.zoom];

/* ------------------------------------------------------------------ */
/*  HUD: chapter chrome + lower third                                  */
/* ------------------------------------------------------------------ */
function chrome(c, lt, idx) {
    const e = clamp(lt / 0.5);
    dot(c, 104, 96, 6 + Math.sin(lt * 4) * 1.2, COL.gold, 0.95 * e);
    text(c, 'CH 01  ·  NINE DAYS FROM DARKNESS', 124, 96, { size: 20, font: 'PoppinsM', align: 'left', base: 'middle', fill: rgba(COL.light, 0.78), a: e });
    for (let i = 0; i < 12; i++) {
        const cx = 1824 - 6 - (11 - i) * 26;
        dot(c, cx, 96, i === idx ? 7 + Math.sin(lt * 5) * 0.8 : 4, i <= idx ? COL.gold : COL.light, i === idx ? 1 : i < idx ? 0.8 : 0.28);
    }
}
function lower(c, lt, title, sub, accent) {
    c.save();
    c.fillStyle = lg(c, 0, HH - 280, 0, HH, [[0, 'rgba(5,8,20,0)'], [1, 'rgba(5,8,20,0.8)']]);
    c.fillRect(0, HH - 280, W, 280);
    c.restore();
    const e = enter(lt, 0.2, 0.8), e2 = enter(lt, 0.4, 0.8);
    c.save(); c.fillStyle = accent; c.beginPath(); rrect(96, 868, 8, 104 * clamp(e), 4)(c); c.fill(); c.restore();
    text(c, title, 128, 892 + (1 - clamp(e)) * 26, { size: 52, font: 'PoppinsB', align: 'left', base: 'middle', fill: COL.light, a: clamp(e) });
    text(c, sub, 128, 952 + (1 - clamp(e2)) * 22, { size: 28, font: 'PoppinsM', align: 'left', base: 'middle', fill: rgba(COL.foam, 0.85), a: clamp(e2) });
}
const LOWER = [
    ['Earth dodged a bullet', 'Nearly 2,000 miles per second — and the planet slept right through it.', 'cyan'],
    ['An empty stretch of orbit', 'Nine days earlier, Earth would have been standing right here.', 'sky'],
    ['The Sun wakes up', 'A massive cloud of magnetized plasma, launched through Earth’s orbit.', 'gold'],
    ['A coronal mass ejection', 'Billions of tons of plasma whip outward from the Sun.', 'coral'],
    ['Faster than any bullet', 'Over 1,800 miles per second across open space.', 'amber'],
    ['Meet STEREO-A', 'A lone NASA spacecraft, parked in the storm’s path.', 'sky'],
    ['Direct impact', 'No giant power grid to fry — so the probe survived and kept recording.', 'cyan'],
    ['The Sun’s firing line', 'The blast sweeps through Earth’s orbit. Earth just wasn’t there.', 'coral'],
    ['Rewind nine days', 'Earth slides straight into the cone of fire.', 'red'],
    ['Lights out', 'A superstorm like this can snap power grids, sector by sector.', 'gold'],
    null,
    ['Back to the night the sky powered our machines', 'To understand the danger, we travel back to 1859.', 'gold'],
];

/* ------------------------------------------------------------------ */
/*  Reusable hero: NASA STEREO-A                                        */
/* ------------------------------------------------------------------ */
function drawProbe(c, x, y, s, rot, T, flash) {
    c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s);
    ln(c, -132, 0, -70, 0, '#9fb3cc', 10);
    ln(c, 70, 0, 132, 0, '#9fb3cc', 10);
    for (const sg of [-1, 1]) {
        const px = sg < 0 ? -440 : 130;
        const P = rrect(px, -54, 310, 108, 8);
        shape(c, P, '#2C4DB0', { sh: '#1A2C73', rim: '#78EBF9', so: 10, ro: 4 });
        c.save(); c.beginPath(); P(c); c.clip();
        c.strokeStyle = 'rgba(120,235,249,0.35)'; c.lineWidth = 2;
        for (let i = 1; i < 6; i++) { c.beginPath(); c.moveTo(px + (i * 310) / 6, -54); c.lineTo(px + (i * 310) / 6, 54); c.stroke(); }
        for (let j = 1; j < 3; j++) { c.beginPath(); c.moveTo(px, -54 + j * 36); c.lineTo(px + 310, -54 + j * 36); c.stroke(); }
        const sx = px + frac(T * 0.25 + (sg < 0 ? 0.3 : 0)) * 420 - 60;
        c.fillStyle = lg(c, sx - 50, -54, sx + 50, 54, [[0, 'rgba(255,255,255,0)'], [0.5, 'rgba(255,255,255,0.3)'], [1, 'rgba(255,255,255,0)']]);
        c.fillRect(px, -54, 310, 108);
        c.restore();
    }
    ln(c, 0, -62, 0, -112, '#9fb3cc', 8);
    shape(c, ell(0, -128, 70, 26, -0.15), COL.foam, { sh: '#9DB6C9', rim: '#FFFFFF', so: 8, ro: 4 });
    ln(c, 0, -128, 12, -168, '#c6d4e4', 4);
    dot(c, 12, -171, 6, COL.coral, 0.6 + 0.4 * Math.sin(T * 5));
    shape(c, rrect(-74, -64, 148, 128, 18), COL.gold, { sh: '#C98A10', rim: '#FFF3B8', so: 12, ro: 5 });
    shape(c, rrect(-48, -38, 96, 76, 10), '#223062', { sh: '#141D45', rim: '#4F66C0', so: 6, ro: 3 });
    text(c, 'NASA', 0, -12, { size: 22, font: 'PoppinsB', align: 'center', base: 'middle', fill: COL.light });
    for (let i = 0; i < 3; i++) dot(c, -20 + i * 20, 16, 4.5, [COL.emerald, COL.gold, COL.sky][i], 0.5 + 0.5 * Math.sin(T * 4 + i * 2));
    shape(c, rrect(-24, 64, 48, 40, 8), COL.lav, { sh: '#8E5A93', rim: '#F3D7F3', so: 6, ro: 3 });
    shape(c, poly([[-16, 104], [16, 104], [26, 128], [-26, 128]]), '#8A97B3', { sh: '#56617F', rim: '#D7E0F2', so: 5, ro: 3 });
    if (flash > 0.01) {
        c.save(); c.globalCompositeOperation = 'lighter';
        c.globalAlpha *= clamp(flash);
        c.fillStyle = rgba(COL.cyan, 0.35); c.beginPath(); rrect(-440, -54, 880, 108, 12)(c); c.fill();
        c.restore();
    }
    c.restore();
}

/* ================================================================== */
/*  S01 — Peaceful blue Earth orbiting                                  */
/* ================================================================== */
function s1(c, lt) {
    const T = lt, SX = -260, SY = 560, RX = 1500, RY = 520, u = lt / SHOT_DUR;
    backdrop(c, T, {
        top: '#060A1C', mid: '#1A1456', bot: '#0F172A', seed: 3, rc: [300, 540], dx: 9,
        neb: [[420, 260, 560, COL.violet, 0.6], [1500, 820, 640, COL.indigo, 0.55], [1050, 120, 420, COL.magenta, 0.12]]
    });
    c.save();
    applyCamera(c, W, HH, { x: lerp(40, 230, u), y: lerp(30, -10, u), zoom: lerp(1, 1.12, easeInOut(u)), rot: 0.012 * Math.sin(T * 0.4) });
    rays(c, T, SX, SY, COL.gold, 0.025);
    glow(c, SX, SY, 900, COL.amber, 0.35);
    drawSun(c, SX, SY, 320, T, 1);
    drawOrbit(c, SX, SY, RX, RY, COL.sky, 0.38, 3, [16, 14]);
    drawOrbit(c, SX, SY, RX + 170, RY + 60, COL.lav, 0.16, 2, [6, 18]);
    drawOrbit(c, SX, SY, RX - 330, RY - 115, COL.lav, 0.16, 2, [6, 18]);
    const th = -0.17 + 0.028 * lt, ex = SX + RX * Math.cos(th), ey = SY + RY * Math.sin(th);
    for (let i = 0; i < 70; i++) {
        const a0 = th - 0.6 * (1 - i / 70), a1 = th - 0.6 * (1 - (i + 1) / 70), k = i / 70;
        ln(c, SX + RX * Math.cos(a0), SY + RY * Math.sin(a0), SX + RX * Math.cos(a1), SY + RY * Math.sin(a1), COL.water, 2 + 9 * k, 0.6 * k * k);
    }
    const er = 140 * (1 + 0.012 * Math.sin(T * 2.2));
    glow(c, ex, ey, er * 2.8, COL.cyan, 0.3);
    const mA = T * 0.9 + 1, mx = ex + 290 * Math.cos(mA), my = ey + 85 * Math.sin(mA);
    const moon = () => shape(c, ell(mx, my, 26, 26), '#C9D3E6', { sh: '#7C88A8', rim: COL.foam, so: 6, ro: 3 });
    if (Math.sin(mA) < 0) moon();
    drawEarth(c, ex, ey, er, T, { darkRatio: 0.35, aurora: 0.6 });
    if (Math.sin(mA) >= 0) moon();
    const wp = wordPulse(GT);
    ring(c, ex, ey, er * (1.2 + 0.28 * (1 - wp)), COL.water, 3, 0.5 * wp);
    ring(c, ex, ey, er * (1.3 + 0.2 * Math.sin(T * 1.4)), COL.sky, 2, 0.16);
    c.restore();
    motes(c, T, 5, 60, COL.foam, 0.5, 30);
    // the bullet that misses
    const bs = prog(lt, 4.1, 5.7);
    if (bs > 0 && bs < 1) {
        const bx = lerp(-300, 2250, easeIn(bs) * 0.55 + bs * 0.45), by = 230 + 14 * Math.sin(T * 3);
        c.save(); c.globalCompositeOperation = 'lighter';
        c.fillStyle = lg(c, bx - 760, by, bx, by, [[0, rgba(COL.coral, 0)], [0.75, rgba(COL.gold, 0.7)], [1, '#FFFFFF']]);
        c.beginPath(); poly([[bx - 760, by], [bx, by - 15], [bx + 28, by], [bx, by + 15]])(c); c.fill();
        c.restore();
        glow(c, bx, by, 150, COL.coral, 0.85);
        pillE(c, '≈ 2,000 mi/s', clamp(bx - 160, 300, 1560), by - 70, sm((bx - 460) / 160) * (1 - sm((bs - 0.8) * 5)), { border: COL.coral, size: 24 });
    }
    const g = spring(prog(lt, 0.8, 2.2));
    c.save(); c.globalAlpha *= clamp(g);
    ringGauge(c, 1690, 262, 64, 100 * easeOut(prog(lt, 1, 3.6)), { max: 100, col: COL.water, lw: 11, label: 'CALM' });
    c.restore();
    pillE(c, 'NO ALARMS  ·  NO FLICKER', 1590, 372, enter(lt, 1.8), { size: 20, border: COL.water });
}

/* ================================================================== */
/*  S02 — Whip to the empty orbital path, ghost Earth 9 days behind     */
/* ================================================================== */
function s2(c, lt) {
    const T = lt + 10, SX = -260, SY = 560, RX = 1500, RY = 520;
    backdrop(c, T, {
        top: '#050818', mid: '#16124A', bot: '#0B1020', seed: 7, rc: [500, 300], dx: 14,
        neb: [[900, 200, 600, COL.indigo, 0.5], [300, 800, 520, COL.violet, 0.5], [1600, 300, 420, COL.coral, 0.1]]
    });
    const w = 1 - easeOut(prog(lt, 0, 1.6));
    const cam = { x: 80 + 1100 * w * w * w + 20 * Math.sin(T * 0.3), y: -160 + 300 * w * w, zoom: 0.85 - 0.12 * w + 0.015 * lt, rot: -0.05 * w };
    c.save(); applyCamera(c, W, HH, cam);
    glow(c, SX, SY, 800, COL.amber, 0.3);
    drawSun(c, SX, SY, 320, T, 1);
    drawOrbit(c, SX, SY, RX, RY, COL.sky, 0.4, 3, [16, 14]);
    const P = (th) => [SX + RX * Math.cos(th), SY + RY * Math.sin(th)];
    const gth = -0.75, [gx, gy] = P(gth);
    // danger line sun → ghost
    const dk = clamp(prog(lt, 2.6, 3.6));
    c.save(); c.globalAlpha *= dk;
    drawBezierFlow(c, SX + 320, SY - 40, SX + 700, SY - 260, gx - 380, gy + 40, gx, gy, T, COL.coral, 22, 5, 0.22);
    c.restore();
    for (let d = 0; d <= 9; d++) {
        const th = -d * 0.0833, [px, py] = P(th), e = clamp(enter(lt, 0.9 + d * 0.18, 0.6));
        const nx = RY * Math.cos(th), ny = RX * Math.sin(th), nl = Math.hypot(nx, ny), ux = nx / nl, uy = ny / nl;
        ln(c, px - ux * 24 * e, py - uy * 24 * e, px + ux * 24 * e, py + uy * 24 * e, d === 9 ? COL.coral : COL.sky, d === 9 ? 5 : 3, 0.9);
        if (d > 0 && d < 9) text(c, `−${d}d`, px + ux * 50, py + uy * 50, { size: 18, font: 'PoppinsR', align: 'center', base: 'middle', fill: rgba(COL.light, 0.7), a: e });
    }
    const [ex, ey] = P(0);
    drawEarth(c, ex, ey, 84, T, { darkRatio: 0.35, aurora: 0.4 });
    text(c, 'TODAY', ex + 10, ey + 130, { size: 22, font: 'PoppinsB', align: 'center', base: 'middle', fill: COL.sky });
    // ghost outline
    const ge = clamp(enter(lt, 1.2, 0.9)), gr = 108 * (1 + 0.05 * Math.sin(T * 3));
    glow(c, gx, gy, gr * 3, COL.coral, 0.25 * ge * (0.6 + 0.4 * Math.sin(T * 3)));
    c.save(); c.globalAlpha *= ge; c.fillStyle = rgba(COL.cyan, 0.09); c.beginPath(); c.arc(gx, gy, gr, 0, TAU); c.fill();
    [[-0.3, -0.2, 0.5, 0.28], [0.35, 0.25, 0.4, 0.2], [-0.05, 0.45, 0.3, 0.15]].forEach((b) => {
        c.fillStyle = rgba(COL.emerald, 0.2); c.beginPath(); c.ellipse(gx + b[0] * gr, gy + b[1] * gr, b[2] * gr * 0.6, b[3] * gr, 0.5, 0, TAU); c.fill();
    });
    c.lineDashOffset = -T * 24; ring(c, gx, gy, gr, COL.sky, 4, 0.95, [14, 11]); c.lineDashOffset = 0;
    const k = frac(T / 1.6);
    ring(c, gx, gy, gr * (1 + k * 0.9), COL.coral, 4, (1 - k) * 0.6);
    ring(c, gx, gy, gr * (1 + frac(T / 1.6 + 0.5) * 0.9), COL.coral, 3, (1 - frac(T / 1.6 + 0.5)) * 0.35);
    c.restore();
    c.restore();
    motes(c, T, 11, 50, COL.sky, 0.45, 45);
    whipLines(c, 1 - prog(lt, 0, 1.1), T);
    const [sgx, sgy] = proj(gx, gy, cam);
    pillE(c, 'WHERE EARTH WOULD HAVE BEEN', clamp(sgx, 360, 1560), clamp(sgy - 200, 170, 700), enter(lt, 2.0), { border: COL.coral, size: 22 });
    const ge2 = clamp(enter(lt, 1.6));
    c.save(); c.globalAlpha *= ge2;
    ringGauge(c, 1690, 280, 70, 9 * easeOut(prog(lt, 1.4, 4)), { max: 9, col: COL.coral, lw: 12, label: 'DAYS' });
    c.restore();
    pillE(c, 'ONE ORBIT, NINE DAYS APART', 1560, 400, enter(lt, 2.6), { size: 20, border: COL.sky });
}

/* ================================================================== */
/*  S03 — JULY 23, 2012 morphs out of a golden plasma ring              */
/* ================================================================== */
function s3(c, lt) {
    const T = lt + 20, cx = 960, cy = 500, s = 'JULY 23, 2012', n = s.length;
    backdrop(c, T, {
        top: '#12071F', mid: '#3D1662', bot: '#1A0B2A', seed: 12, rc: [960, 500], dx: 6,
        neb: [[960, 500, 780, COL.amber, 0.22], [250, 250, 500, COL.magenta, 0.2], [1700, 850, 520, COL.coral, 0.16]]
    });
    const size = Math.min(150, 1500 / (measure(c, s, 100, 'PoppinsB') / 100));
    const total = measure(c, s, size, 'PoppinsB');
    const frameK = easeInOut(prog(lt, 2.6, 4.4));
    const rx = lerp(300, 790, frameK), ry = lerp(300, 205, frameK), spin = T * 0.45;
    c.save();
    applyCamera(c, W, HH, { x: 12 * Math.sin(T * 0.3), y: 8 * Math.cos(T * 0.25), zoom: 1 + 0.03 * lt / SHOT_DUR + 0.06 * (1 - easeOut(prog(lt, 0, 1.5))) });
    const discA = 1 - 0.55 * sm(prog(lt, 1.5, 3.5));
    c.save(); c.globalAlpha *= discA;
    c.fillStyle = rg(c, cx, cy, 0, rx, [[0, 'rgba(11,16,32,0.95)'], [0.8, 'rgba(61,22,98,0.7)'], [1, 'rgba(255,160,40,0.35)']]);
    c.beginPath(); ell(cx, cy, rx * 0.98, ry * 0.98)(c); c.fill(); c.restore();
    glow(c, cx, cy, 560 + 60 * Math.sin(T * 2), COL.gold, 0.28 + 0.3 * sm(prog(lt, 1.5, 3.5)));
    [[26, 0.07], [14, 0.14], [6, 0.55]].forEach(([w, a]) => {
        c.save(); c.globalAlpha *= a * (0.85 + 0.15 * Math.sin(T * 3)); c.strokeStyle = COL.gold; c.lineWidth = w;
        c.beginPath(); c.ellipse(cx, cy, rx, ry, 0, 0, TAU); c.stroke(); c.restore();
    });
    for (let i = 0; i < 260; i++) {
        const h1 = hash(i * 1.7 + 0.3), h2 = hash(i * 3.1 + 7);
        const a = (i / 260) * TAU + spin + 0.03 * Math.sin(T * 2 + i);
        let off = (h1 - 0.5) * 40 * (1 + 0.4 * Math.sin(T * 3 + i * 0.7));
        if (h2 > 0.93) off += 60 * Math.abs(Math.sin(T * 2 + i));
        dot(c, cx + (rx + off) * Math.cos(a), cy + (ry + off) * Math.sin(a), 3 + h1 * 5, mix(COL.gold, COL.coral, h2 * 0.7), 0.5 + 0.5 * h2);
    }
    // morphing characters
    const fy = cy;
    for (let i = 0; i < n; i++) {
        const ch = s[i];
        if (ch === ' ') continue;
        const pre = measure(c, s.slice(0, i), size, 'PoppinsB'), wi = measure(c, ch, size, 'PoppinsB');
        const fx = cx - total / 2 + pre + wi / 2;
        const a0 = (i / n) * TAU + spin - Math.PI / 2;
        const p0x = cx + rx * Math.cos(a0), p0y = cy + ry * Math.sin(a0);
        const kc = prog(lt, 0.9 + i * 0.08, 2.1 + i * 0.08), e = easeInOut(kc);
        const x = lerp(p0x, fx, e), y = lerp(p0y, fy, e) - Math.sin(Math.PI * kc) * 70;
        if (kc <= 0) continue;
        c.save(); c.translate(x, y); c.rotate((1 - e) * (a0 + Math.PI / 2)); const sc = lerp(0.25, 1, easeOut(kc)) * (1 + 0.012 * Math.sin(T * 2 + i));
        c.scale(sc, sc);
        text(c, ch, 0, 0, { size, font: 'PoppinsB', align: 'center', base: 'middle', fill: mix(COL.gold, COL.foam, e), stroke: rgba('#2a0f40', 0.7), sw: 8 * e, a: sm(kc * 3) });
        c.restore();
    }
    const ub = easeOut(prog(lt, 3.3, 4.2));
    c.fillStyle = COL.gold; c.beginPath(); rrect(cx - (total * ub) / 2, cy + size * 0.62, total * ub, 8, 4)(c); c.fill();
    c.restore();
    motes(c, T, 21, 70, COL.gold, 0.6, 40, 2.6);
    pillE(c, 'SOLAR CYCLE 24  ·  AN ACTIVE REGION ERUPTS', 960, 745, enter(lt, 3.6), { border: COL.gold, size: 24 });
    pillE(c, 'SUN → EARTH  ·  93,000,000 MILES', 960, 810, enter(lt, 4.4), { border: COL.sky, size: 22 });
}

/* ================================================================== */
/*  S04 — Coronal mass ejection whips outward                           */
/* ================================================================== */
function cmePt(B, u, T) {
    const p = bez(B, [B[0] + 240, B[1] - 430], [B[0] + 760, B[1] - 540 + 90 * Math.sin(T * 1.5)], [B[0] + 1080, B[1] + 170 + 120 * Math.sin(T * 1.1)], u);
    return [p[0], p[1] + Math.sin(u * 10 - T * 5) * 16 * u];
}
function s4(c, lt) {
    const T = lt + 30, SX = 330, SY = 560, R = 430, u = lt / SHOT_DUR;
    const B = [SX + R * Math.cos(-0.35), SY + R * Math.sin(-0.35)];
    backdrop(c, T, {
        top: '#12061F', mid: '#4A1450', bot: '#0B1020', seed: 33, rc: [330, 560], dx: 8,
        neb: [[400, 560, 900, COL.coral, 0.22], [1500, 250, 520, COL.magenta, 0.2], [1600, 900, 520, COL.indigo, 0.4]]
    });
    const cam = { x: lerp(-80, 280, easeInOut(u)), y: lerp(60, -40, u), zoom: lerp(1.12, 0.93, easeInOut(u)), rot: 0.01 * Math.sin(T * 0.5) };
    c.save(); applyCamera(c, W, HH, cam);
    const flare = Math.exp(-Math.max(0, lt - 0.8) * 1.5) * sm(lt * 2);
    drawSun(c, SX, SY, R, T, 1.15 + 0.3 * flare);
    for (let j = 0; j < 5; j++) {
        const a = -0.95 + j * 0.27, pulse = 0.6 + 0.4 * Math.sin(T * 1.6 + j);
        const p0 = [SX + R * Math.cos(a), SY + R * Math.sin(a)], p1 = [SX + R * Math.cos(a + 0.17), SY + R * Math.sin(a + 0.17)];
        const h = 120 + 40 * j % 3 * 10;
        const m = [SX + (R + h) * Math.cos(a + 0.085), SY + (R + h) * Math.sin(a + 0.085)];
        [[10, 0.12], [4, 0.7]].forEach(([w, al]) => {
            c.save(); c.globalAlpha *= al * pulse; c.strokeStyle = j % 2 ? COL.gold : COL.peach; c.lineWidth = w; c.lineCap = 'round';
            c.beginPath(); c.moveTo(p0[0], p0[1]); c.quadraticCurveTo(m[0] * 1.0 + (m[0] - p0[0]) * 0.3, m[1] + (m[1] - p0[1]) * 0.3, p1[0], p1[1]); c.stroke(); c.restore();
        });
    }
    glow(c, B[0], B[1], 420 * (0.4 + flare), '#FFF0B0', 0.9 * flare);
    for (let k = 0; k < 3; k++) {
        const d = lt - 0.8 - k * 0.5;
        if (d > 0 && d < 2) ring(c, B[0], B[1], d * 440, COL.coral, 7 * (1 - d / 2), (1 - d / 2) * 0.55);
    }
    const g = easeOut(prog(lt, 0.8, 3.6));
    if (g > 0.01) {
        const N = 110;
        const passes = [[8, 11, mix(COL.coral, COL.bg_deep, 0.55), 1, 0], [0, 0, null, 1, 1], [-6, -8, mix(COL.gold, '#FFFFFF', 0.45), 0.8, 2]];
        passes.forEach(([ox, oy, fixed, al, ps]) => {
            for (let i = 0; i <= N; i++) {
                const k = i / N, [x, y] = cmePt(B, g * k, T);
                let r = (12 + 34 * Math.pow(k, 1.1)) * Math.min(1, g * 2) + (k > 0.86 ? 38 * sm((k - 0.86) / 0.14) * g : 0);
                if (ps === 2) r *= 0.42;
                const col = fixed || mix(COL.gold, COL.coral, Math.pow(k, 0.8));
                dot(c, x + ox, y + oy, r, col, al * (0.35 + 0.65 * Math.min(1, k * 6)));
            }
        });
        for (let i = 0; i < 46; i++) {
            const h1 = hash(i * 2.1 + 3), h2 = hash(i * 3.7 + 1), uu = h1 * g, [x, y] = cmePt(B, uu, T);
            const ang = h2 * TAU + T * 1.5;
            dot(c, x + Math.cos(ang) * (30 + 60 * h2), y + Math.sin(ang) * (30 + 60 * h2), 3 + 6 * h2, i % 2 ? COL.gold : COL.peach, 0.5 + 0.4 * Math.sin(T * 4 + i));
        }
        const [hx, hy] = cmePt(B, g, T);
        glow(c, hx, hy, 260, COL.coral, 0.7);
        c.save(); c.globalAlpha *= clamp(g * 1.3);
        drawBezierFlow(c, B[0], B[1], B[0] + 240, B[1] - 430, B[0] + 760, B[1] - 540, hx, hy, T, COL.gold, 14, 4, 0.35);
        c.restore();
    }
    c.restore();
    rays(c, T, 200, 560, COL.coral, 0.045);
    motes(c, T, 41, 70, COL.peach, 0.55, 60, 2.6);
    const [hx, hy] = proj(...cmePt(B, Math.max(g, 0.05), T), cam);
    pillE(c, 'CORONAL MASS EJECTION', clamp(hx, 360, 1560), clamp(hy - 150, 190, 700), enter(lt, 2.2), { border: COL.coral, size: 24 });
    pillE(c, 'BILLIONS OF TONS OF PLASMA', 1500, 175, enter(lt, 3.2), { border: COL.gold, size: 20 });
}

/* ================================================================== */
/*  S05 — Plasma cloud tears across space                               */
/* ================================================================== */
function s5(c, lt) {
    const T = lt + 40, u = lt / SHOT_DUR;
    backdrop(c, T, {
        top: '#0A0618', mid: '#35104A', bot: '#0B1020', seed: 51, dx: 60,
        neb: [[200, 540, 800, COL.coral, 0.25], [1500, 200, 500, COL.indigo, 0.5], [1400, 900, 600, COL.magenta, 0.15]]
    });
    const sh = 5 * Math.sin(T * 38);
    c.save();
    applyCamera(c, W, HH, { x: 40 * u + sh * 0.4, y: sh * 0.6, zoom: lerp(1.08, 0.98, u), rot: 0.012 * Math.sin(T * 0.6) });
    // speed streaks
    c.save(); c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 80; i++) {
        const h1 = hash(i * 1.9), h2 = hash(i * 4.3 + 2), h3 = hash(i * 6.1 + 5), len = 220 + h2 * 720, spd = 0.9 + h3 * 1.6;
        const x = W + 400 - frac(h1 + T * spd * 0.55) * (W + 800 + len), y = 70 + h2 * 940;
        c.globalAlpha = 0.25 + 0.5 * h3;
        c.fillStyle = lg(c, x, 0, x + len, 0, [[0, 'rgba(255,87,112,0)'], [0.6, rgba(i % 3 ? COL.gold : COL.coral, 0.55)], [1, i % 5 ? 'rgba(255,255,255,0.9)' : rgba(COL.sky, 0.9)]]);
        c.fillRect(x, y, len, 2 + h3 * 4);
    }
    c.restore();
    const cx = 1080 + 36 * Math.sin(T * 0.8), cy = 560 + 14 * Math.sin(T * 1.3);
    c.save(); c.globalCompositeOperation = 'lighter';
    c.fillStyle = lg(c, cx - 1300, 0, cx, 0, [[0, 'rgba(255,87,112,0)'], [0.7, 'rgba(255,87,112,0.28)'], [1, 'rgba(255,211,73,0.5)']]);
    c.beginPath(); poly([[cx - 1300, cy - 120], [cx + 20, cy - 250], [cx + 90, cy], [cx + 20, cy + 250], [cx - 1300, cy + 120]])(c); c.fill();
    c.restore();
    glow(c, cx, cy, 620, COL.coral, 0.55);
    const cols = [COL.coral, COL.magenta, COL.gold, COL.amber];
    for (let i = 0; i < 15; i++) {
        const h1 = hash(i * 2.3 + 1), h2 = hash(i * 3.3 + 8), ang = h1 * TAU, rad = Math.sqrt(h2);
        const x = cx - 40 + Math.cos(ang) * rad * 210 - 40 * rad, y = cy + Math.sin(ang) * rad * 190;
        const r = (74 + 50 * hash(i + 31)) * (1 + 0.05 * Math.sin(T * 3 + i));
        const col = cols[i % 4];
        shape(c, ell(x, y, r, r), col, { sh: mix(col, COL.violet, 0.55), rim: mix(col, '#FFFFFF', 0.55), so: 14, ro: 7 });
    }
    glow(c, cx + 40, cy, 220, '#FFF0B0', 0.35);
    // shock front
    [[22, 0.14], [11, 0.3], [4, 0.95]].forEach(([w, a]) => {
        c.save(); c.globalAlpha *= a; c.strokeStyle = w === 4 ? '#FFF6D0' : COL.gold; c.lineWidth = w; c.lineCap = 'round';
        c.beginPath(); c.ellipse(cx + 50, cy, 230, 300, 0, -1.15, 1.15); c.stroke(); c.restore();
    });
    c.save(); c.globalAlpha *= 0.8;
    drawBezierFlow(c, cx - 240, cy - 120, cx - 80, cy - 260, cx + 100, cy + 260, cx + 220, cy + 120, T, COL.sky, 12, 3.5, 0.5);
    drawBezierFlow(c, cx - 240, cy + 130, cx - 60, cy + 280, cx + 120, cy - 240, cx + 230, cy - 110, T + 0.3, COL.water, 12, 3.5, 0.45);
    c.restore();
    c.restore();
    motes(c, T, 53, 50, COL.gold, 0.6, 160, 2.2);
    // HUD speed
    const v = Math.round(1860 * easeOut(prog(lt, 0.3, 3.2)));
    const e = enter(lt, 0.2);
    text(c, fmtK(v), 96, 250, { size: 128, font: 'PoppinsB', align: 'left', base: 'middle', fill: COL.gold, stroke: rgba('#2a0f40', 0.6), sw: 8, a: clamp(e) });
    text(c, 'MILES PER SECOND', 100, 335, { size: 26, font: 'PoppinsM', align: 'left', base: 'middle', fill: COL.sky, a: clamp(e) });
    c.save(); c.globalAlpha *= clamp(enter(lt, 0.6));
    ringGauge(c, 1690, 262, 92, v, { max: 2000, col: COL.coral, lw: 13, label: 'MI/S' });
    c.restore();
    pillE(c, '> 1,800 MI/S  ·  FASTER THAN ANY BULLET', 1400, 800, enter(lt, 2.4), { border: COL.coral, size: 22 });
}

/* ================================================================== */
/*  S06 — Zoom into NASA STEREO-A                                       */
/* ================================================================== */
function s6(c, lt) {
    const T = lt + 50;
    backdrop(c, T, {
        top: '#050818', mid: '#10185A', bot: '#0B1020', seed: 61, rc: [960, 520], dx: 5,
        neb: [[1500, 300, 600, COL.indigo, 0.55], [300, 800, 500, COL.violet, 0.5]]
    });
    const zk = easeInOut(prog(lt, 0, 4.5));
    const cam = { x: 0, y: lerp(0, 20, zk), zoom: lerp(0.55, 1.22, zk), rot: 0.012 * Math.sin(T * 0.5) };
    glow(c, -200, 540, 900, COL.coral, 0.06 + 0.12 * (lt / SHOT_DUR));
    c.save(); applyCamera(c, W, HH, cam);
    c.save(); c.translate(960, 520); c.rotate(T * 0.25);
    drawOrbit(c, 0, 0, 560, 560, COL.cyan, 0.45, 3, [30, 20]);
    drawOrbit(c, 0, 0, 640, 640, COL.sky, 0.18, 2, [6, 16]);
    for (let i = 0; i < 4; i++) { c.save(); c.rotate((i * TAU) / 4); ln(c, 520, 0, 600, 0, COL.cyan, 6, 0.8); c.restore(); }
    c.restore();
    glow(c, 960, 520, 520, COL.cyan, 0.12);
    drawProbe(c, 960, 520 + 10 * Math.sin(T * 1.1), 1, 0.04 * Math.sin(T * 0.5), T, 0);
    c.restore();
    motes(c, T, 63, 60, COL.foam, 0.5, 18);
    const col = (wx, wy) => proj(wx, wy, cam);
    const A = [[675, 480, 330, 300, 'SOLAR ARRAY', 2.8], [960, 392, 1420, 270, 'HIGH-GAIN ANTENNA', 3.3], [960, 604, 1420, 740, 'PLASMA INSTRUMENTS', 3.8]];
    A.forEach(([wx, wy, px, py, label, d]) => {
        const e = clamp(enter(lt, d, 0.7)), [sx, sy] = col(wx, wy);
        if (e <= 0.01) return;
        ln(c, px, py, lerp(px, sx, e), lerp(py, sy, e), COL.sky, 3, 0.8);
        dot(c, sx, sy, 8 * e, COL.sky, 0.95); ring(c, sx, sy, 8 + 10 * frac(T), COL.sky, 2, (1 - frac(T)) * e * 0.8);
        pillE(c, label, px, py, enter(lt, d + 0.2), { border: COL.sky, size: 22 });
    });
    pillE(c, 'POWER GRID: NONE', 400, 740, enter(lt, 4.4), { border: COL.emerald, size: 22 });
    pillE(c, 'STEREO-A  ·  BRACED', 960, 175, enter(lt, 1.6), { border: COL.cyan, size: 22 });
}

/* ================================================================== */
/*  S07 — Shockwave slams into STEREO-A                                 */
/* ================================================================== */
function telem(tau, imp) {
    let v = 0.13 + 0.035 * Math.sin(tau * 9) + 0.02 * Math.sin(tau * 23 + 1);
    const d = tau - imp;
    if (d > 0) v += 0.8 * Math.exp(-d * 1.0) * (0.78 + 0.22 * Math.sin(d * 38)) * sm(d * 12);
    return v;
}
function s7(c, lt) {
    const T = lt + 60, IMP = 2.3, d = lt - IMP, px = 960, py = 610;
    backdrop(c, T, {
        top: '#0A0618', mid: '#2E0F48', bot: '#0B1020', seed: 71, dx: 20,
        neb: [[300, 500, 700, COL.coral, 0.2 + 0.2 * sm(lt / IMP)], [1600, 300, 500, COL.indigo, 0.45]]
    });
    const shk = d > 0 ? 26 * Math.exp(-d * 4) : 0;
    c.save();
    applyCamera(c, W, HH, { x: shk * Math.sin(d * 70), y: shk * 0.6 * Math.cos(d * 63), zoom: 1 + 0.03 * lt / SHOT_DUR + (d > 0 ? 0.05 * Math.exp(-d * 5) : 0), rot: 0 });
    const fx = lt < IMP ? lerp(-520, 640, easeIn(prog(lt, 0, IMP))) : 640 + (d * d * 700 + d * 900);
    // trailing plasma body
    const bulge = (y) => 200 * (1 - Math.pow((y - 540) / 640, 2));
    c.save(); c.globalCompositeOperation = 'lighter';
    c.fillStyle = lg(c, fx - 900, 0, fx + 120, 0, [[0, 'rgba(255,87,112,0)'], [0.75, 'rgba(255,87,112,0.4)'], [1, 'rgba(255,211,73,0.6)']]);
    c.beginPath(); c.moveTo(fx - 900, -80);
    for (let y = -80; y <= 1160; y += 40) c.lineTo(fx + bulge(y), y);
    c.lineTo(fx - 900, 1160); c.closePath(); c.fill();
    c.restore();
    for (let i = 0; i < 40; i++) {
        const y = -60 + i * 32 + Math.sin(T * 3 + i) * 10, x = fx + bulge(y) - 10 * Math.sin(T * 6 + i);
        dot(c, x, y, 16 + 8 * Math.sin(T * 4 + i), i % 2 ? COL.gold : COL.coral, 0.9);
        dot(c, x - 6, y - 6, 7, '#FFF3C0', 0.8);
    }
    glow(c, fx + 100, 540, 520, COL.coral, 0.45);
    const flash = d > 0 ? Math.exp(-d * 3.4) : 0;
    glow(c, px, py, 560, COL.sky, 0.25 + 0.25 * Math.sin(T * 3) * (d > 0 ? 1 : 0));
    drawProbe(c, px, py, 0.9, d > 0 ? 0.1 * Math.exp(-d * 2) * Math.sin(d * 18) : 0, T, flash);
    if (d > 0) {
        const hr = 1 + 0.03 * Math.sin(T * 8);
        const halo = 0.9 * Math.exp(-d * 0.7) + 0.2;
        c.save(); c.globalAlpha *= halo;
        c.fillStyle = rg(c, px, py, 120, 380, [[0, 'rgba(56,189,248,0)'], [0.85, 'rgba(56,189,248,0.22)'], [1, 'rgba(120,235,249,0.5)']]);
        c.beginPath(); ell(px, py, 380 * hr, 330 * hr)(c); c.fill();
        c.strokeStyle = COL.sky; c.lineWidth = 7; c.beginPath(); c.ellipse(px, py, 380 * hr, 330 * hr, 0, 0, TAU); c.stroke();
        c.restore();
        for (let k = 0; k < 3; k++) {
            const dd = d - k * 0.18;
            if (dd > 0 && dd < 1.6) ring(c, px - 120, py, dd * 760, COL.cyan, 8 * (1 - dd / 1.6), (1 - dd / 1.6) * 0.8);
        }
        for (let i = 0; i < 50; i++) {
            const h1 = hash(i * 1.3), h2 = hash(i * 2.9 + 4), a = -Math.PI * 0.9 + h1 * Math.PI * 1.8, sp = 200 + h2 * 700;
            if (d < 1.6) dot(c, px - 120 + Math.cos(a) * sp * d, py + Math.sin(a) * sp * d + 120 * d * d, 3 + 4 * h2, i % 2 ? COL.sky : COL.gold, (1 - d / 1.6) * 0.9);
        }
    }
    c.restore();
    if (d > 0) { c.save(); c.fillStyle = `rgba(230,250,255,${clamp(0.55 * Math.exp(-d * 7))})`; c.fillRect(0, 0, W, HH); c.restore(); }
    motes(c, T, 73, 50, COL.peach, 0.5, 120);
    // telemetry panel
    const pe = clamp(enter(lt, 0.3, 0.8)), X0 = 1264, Y0 = 150, PW = 560, PH = 260;
    c.save(); c.globalAlpha *= pe;
    c.fillStyle = 'rgba(10,16,38,0.82)'; c.beginPath(); rrect(X0, Y0, PW, PH, 22)(c); c.fill();
    c.strokeStyle = rgba(COL.sky, 0.5); c.lineWidth = 2; c.beginPath(); rrect(X0, Y0, PW, PH, 22)(c); c.stroke();
    text(c, 'TELEMETRY  ·  PLASMA DENSITY', X0 + 26, Y0 + 34, { size: 20, font: 'PoppinsM', align: 'left', base: 'middle', fill: COL.sky });
    for (let g = 1; g < 4; g++) ln(c, X0 + 26, Y0 + 56 + g * 40, X0 + PW - 26, Y0 + 56 + g * 40, COL.light, 1, 0.1);
    c.beginPath();
    let peak = 0;
    for (let i = 0; i <= 120; i++) {
        const tau = lt - 5 + (i / 120) * 5, v = telem(tau, IMP);
        if (i * 5 / 120 + lt - 5 > lt) break;
        peak = Math.max(peak, v);
        const x = X0 + 26 + (i / 120) * (PW - 52), y = Y0 + PH - 26 - v * 170;
        i ? c.lineTo(x, y) : c.moveTo(x, y);
    }
    c.strokeStyle = peak > 0.5 ? COL.coral : COL.water; c.lineWidth = 4; c.lineJoin = 'round'; c.stroke();
    const vNow = telem(lt, IMP);
    dot(c, X0 + PW - 26, Y0 + PH - 26 - vNow * 170, 7, peak > 0.5 ? COL.coral : COL.water, 1);
    c.restore();
    pillE(c, d > 0 ? 'SPIKE DETECTED' : 'NOMINAL', X0 + PW - 120, Y0 + PH + 44, enter(lt, 0.8), { size: 20, border: d > 0 ? COL.coral : COL.emerald, bg: 'rgba(15,23,42,0.85)' });
    pillE(c, 'SIGNAL STILL LOCKED', 1544, Y0 + PH + 104, enter(lt, IMP + 1.2), { size: 20, border: COL.emerald });
    pillE(c, 'SHIELD HALO  ·  ONLINE', 520, 330, enter(lt, IMP + 0.3), { size: 22, border: COL.cyan });
}

/* ================================================================== */
/*  S08 / S09 — top-down Solar System clock                             */
/* ================================================================== */
const SYS = { cx: 1130, cy: 500, rE: 330, phi: -0.5, span: 0.78 };
function solarSystem(c, lt, o) {
    const T = lt + o.seed, { cx, cy, rE, phi, span } = SYS;
    backdrop(c, T, {
        top: '#060A1C', mid: '#0F1B4A', bot: '#0B1020', seed: o.seed, dx: 4, sa: 0.8,
        neb: [[cx, cy, 760, COL.indigo, 0.35], [250, 850, 450, COL.violet, 0.4]]
    });
    c.save();
    applyCamera(c, W, HH, { x: 8 * Math.sin(T * 0.3) + (o.camX || 0), y: 6 * Math.cos(T * 0.25), zoom: 1 + 0.025 * lt / SHOT_DUR + (o.zoomPunch || 0), rot: 0.006 * Math.sin(T * 0.4) });
    // polar grid
    for (let r = 100; r <= 500; r += 100) drawOrbit(c, cx, cy, r, r, COL.lav, 0.07, 1.5, [3, 14]);
    [[100, '#C9D3E6', 10, 1.4], [190, COL.peach, 16, 0.9], [440, COL.coral, 14, 0.5]].forEach(([r, col, pr, sp], i) => {
        drawOrbit(c, cx, cy, r, r, COL.sky, i === 2 ? 0.2 : 0.3, 2, [8, 10]);
        const a = hash(i * 5 + 1) * TAU + T * 0.08 * sp;
        shape(c, ell(cx + r * Math.cos(a), cy + r * Math.sin(a), pr, pr), col, { sh: mix(col, COL.violet, 0.5), rim: mix(col, '#FFFFFF', 0.5), so: 4, ro: 2 });
    });
    drawOrbit(c, cx, cy, rE, rE, COL.sky, 0.55, 3, [14, 12]);
    // beam
    const bi = o.beamI ?? 1, a = o.beamA, hw = 0.2;
    if (bi > 0.01) {
        c.save(); c.globalAlpha *= bi;
        c.fillStyle = rg(c, cx, cy, 40, 1100, [[0, rgba(COL.coral, 0.8)], [0.4, rgba(COL.red, 0.34)], [1, rgba(COL.red, 0)]]);
        c.beginPath(); c.moveTo(cx, cy); c.arc(cx, cy, 1200, a - hw, a + hw); c.closePath(); c.fill();
        [-1, 1].forEach((sg) => ln(c, cx, cy, cx + Math.cos(a + sg * hw) * 1000, cy + Math.sin(a + sg * hw) * 1000, COL.coral, 3, 0.65));
        for (let j = 0; j < 8; j++) {
            const rr = frac(j / 8 - T * 0.25) * 900 + 60;
            c.save(); c.globalAlpha *= (1 - rr / 960) * 0.6; c.strokeStyle = COL.coral; c.lineWidth = 4;
            c.beginPath(); c.arc(cx, cy, rr, a - hw * 0.95, a + hw * 0.95); c.stroke(); c.restore();
        }
        for (let i = 0; i < 46; i++) {
            const h1 = hash(i * 1.1 + o.seed), h2 = hash(i * 2.3 + 4), rr = frac(h1 + T * (0.15 + h2 * 0.2)) * 950 + 70, aa = a + (h2 - 0.5) * hw * 1.8;
            dot(c, cx + Math.cos(aa) * rr, cy + Math.sin(aa) * rr, 2 + 3 * h2, i % 2 ? COL.gold : COL.peach, 0.8 * (1 - rr / 1050));
        }
        c.restore();
    }
    drawSun(c, cx, cy, 62, T, 1.2);
    const sa = a;
    dot(c, cx + 62 * Math.cos(sa), cy + 62 * Math.sin(sa), 9 + 3 * Math.sin(T * 6), COL.coral, 0.9);
    c.save(); c.globalAlpha *= 0.7; c.strokeStyle = COL.gold; c.lineWidth = 3; c.lineCap = 'round';
    c.beginPath(); c.arc(cx, cy, 86, T * 0.8, T * 0.8 + 1.2); c.stroke(); c.restore();
    // day ticks along Earth orbit
    for (let d = 14; d <= 23; d++) {
        const ang = phi + (span * (d - 14)) / 9, x = cx + rE * Math.cos(ang), y = cy + rE * Math.sin(ang);
        const active = o.day >= d - 0.01;
        ln(c, cx + (rE - 14) * Math.cos(ang), cy + (rE - 14) * Math.sin(ang), cx + (rE + 14) * Math.cos(ang), cy + (rE + 14) * Math.sin(ang), active ? COL.gold : COL.light, 3, active ? 0.95 : 0.35);
        text(c, String(d), cx + (rE + 38) * Math.cos(ang), cy + (rE + 38) * Math.sin(ang), { size: 17, font: 'PoppinsR', align: 'center', base: 'middle', fill: active ? COL.gold : rgba(COL.light, 0.5) });
        void x; void y;
    }
    // Earth (+ rewind ghosts)
    const eA = o.earthA, ex = cx + rE * Math.cos(eA), ey = cy + rE * Math.sin(eA);
    if (o.rewind) for (let j = 1; j <= 6; j++) {
        const ga = eA + j * 0.045 * o.rewind; dot(c, cx + rE * Math.cos(ga), cy + rE * Math.sin(ga), 22 - j * 2, COL.sky, 0.22 - j * 0.03);
    }
    const dg = o.danger || 0;
    glow(c, ex, ey, 130 + 60 * dg, dg > 0.1 ? COL.red : COL.cyan, 0.4 + 0.4 * dg);
    drawEarth(c, ex, ey, 32 * (1 + 0.03 * Math.sin(T * 3)), T, { darkRatio: 0.45 });
    if (dg > 0.05) for (let k = 0; k < 3; k++) { const kk = frac(T * 0.9 + k / 3); ring(c, ex, ey, 40 + kk * 80, COL.red, 4, (1 - kk) * dg); }
    text(c, 'EARTH', ex, ey + 62, { size: 20, font: 'PoppinsB', align: 'center', base: 'middle', fill: COL.light });
    // crossing marker
    const mx = cx + rE * Math.cos(phi), my = cy + rE * Math.sin(phi);
    if (o.marker) { const kk = frac(T * 0.8); ring(c, mx, my, 14 + kk * 40, COL.coral, 3, (1 - kk) * o.marker); ring(c, mx, my, 12, COL.coral, 4, o.marker); }
    c.restore();
    // clock
    const ce = clamp(enter(lt, 0.2, 0.9)), kx = 250, ky = 330;
    c.save(); c.globalAlpha *= ce;
    c.fillStyle = 'rgba(10,16,38,0.78)'; c.beginPath(); c.arc(kx, ky, 128, 0, TAU); c.fill();
    for (let i = 0; i < 31; i++) { const aa = (i / 31) * TAU - Math.PI / 2; ln(c, kx + 112 * Math.cos(aa), ky + 112 * Math.sin(aa), kx + 122 * Math.cos(aa), ky + 122 * Math.sin(aa), COL.light, i % 5 === 0 ? 3 : 1.5, 0.45); }
    ringGauge(c, kx, ky, 96, o.day, { max: 31, col: o.rewind ? COL.coral : COL.gold, lw: 13, label: 'JULY' });
    const ha = (o.day / 31) * TAU - Math.PI / 2;
    ln(c, kx, ky, kx + 80 * Math.cos(ha), ky + 80 * Math.sin(ha), COL.light, 4, 0.8);
    c.restore();
    text(c, 'JULY 2012', kx, ky + 160, { size: 22, font: 'PoppinsM', align: 'center', base: 'middle', fill: rgba(COL.light, 0.75), a: ce });
    motes(c, T, o.seed + 3, 40, COL.foam, 0.4, 25);
}
function s8(c, lt) {
    const { phi, span } = SYS;
    const sw = easeInOut(prog(lt, 0.3, 4.8));
    const a = phi - 2.3 * (1 - sw) + 0.015 * Math.sin(lt * 2);
    solarSystem(c, lt, { seed: 80, beamA: a, earthA: phi + span + 0.01 * lt, day: 23, beamI: 0.85 + 0.15 * Math.sin(lt * 3), marker: sm(prog(lt, 3.8, 4.6)) });
    const mx = SYS.cx + SYS.rE * Math.cos(phi), my = SYS.cy + SYS.rE * Math.sin(phi);
    const ex = SYS.cx + SYS.rE * Math.cos(phi + span), ey = SYS.cy + SYS.rE * Math.sin(phi + span);
    void ex;
    pillE(c, 'CME CROSSES EARTH’S ORBIT', 1520, 215, enter(lt, 4.0), { border: COL.coral, size: 22 });
    ln(c, 1520, 245, mx, my - 18, COL.coral, 2, 0.6 * sm(prog(lt, 4.1, 4.7)));
    pillE(c, 'EARTH: OUT OF RANGE', 1560, ey + 130, enter(lt, 5.0), { border: COL.emerald, size: 22 });
}
function s9(c, lt) {
    const { phi, span } = SYS;
    const rw = easeInOut(prog(lt, 0.8, 4.6)), day = 23 - 9 * rw;
    const eA = phi + span * (1 - rw);
    const danger = sm(prog(lt, 3.6, 4.8));
    const hit = sm(prog(lt, 4.8, 5.4));
    solarSystem(c, lt, {
        seed: 90, beamA: phi + 0.02 * Math.sin(lt * 2), earthA: eA, day: Math.round(day), beamI: 0.9 + 0.1 * Math.sin(lt * 5), danger: Math.max(danger, hit), rewind: rw > 0 && rw < 1 ? 1 : 0, marker: 0.6,
        camX: 6 * Math.sin(lt * 40) * hit * Math.exp(-(lt - 4.8) * 1.5) * (lt > 4.8 ? 1 : 0), zoomPunch: lt > 4.8 ? 0.03 * Math.exp(-(lt - 4.8) * 4) : 0
    });
    // rewind arrows
    c.save(); c.globalAlpha *= clamp(enter(lt, 0.4)) * (1 - sm(prog(lt, 4.6, 5.0)));
    c.strokeStyle = COL.coral; c.lineWidth = 6; c.lineCap = 'round';
    c.beginPath(); c.arc(250, 330, 148, Math.PI * 0.2 - lt * 3, Math.PI * 1.2 - lt * 3, true); c.stroke();
    c.restore();
    const e = clamp(enter(lt, 0.7));
    text(c, '−9 DAYS', 250, 575 + (1 - e) * 20, { size: 64, font: 'PoppinsB', align: 'center', base: 'middle', fill: COL.coral, stroke: rgba('#1a0b2a', 0.7), sw: 8, a: e });
    const ex = SYS.cx + SYS.rE * Math.cos(eA), ey = SYS.cy + SYS.rE * Math.sin(eA);
    pillE(c, 'EARTH ENTERS THE CONE', clamp(ex + 220, 400, 1560), clamp(ey + 140, 200, 780), enter(lt, 3.8), { border: COL.red, size: 22 });
    pillE(c, 'DIRECT HIT', 1500, 215, enter(lt, 5.2), { border: COL.coral, bg: rgba(COL.red, 0.85), size: 30, padX: 30 });
}

/* ================================================================== */
/*  S10 — City lights snap dark sector by sector                        */
/* ================================================================== */
const SEC_ORDER = [0, 5, 2, 7, 3, 6, 1, 4];
function s10(c, lt) {
    const T = lt + 100, ex = 960, ey = 470, R = 320, NS = 8;
    backdrop(c, T, {
        top: '#04060F', mid: '#1B0F3E', bot: '#0B1020', seed: 101, dx: 6,
        neb: [[300, 500, 700, COL.coral, 0.16 + 0.1 * Math.sin(T)], [1650, 300, 500, COL.indigo, 0.5]]
    });
    const tS = new Array(NS);
    SEC_ORDER.forEach((s, i) => { tS[s] = 1.5 + i * 0.6; });
    c.save();
    applyCamera(c, W, HH, { x: 14 * Math.sin(T * 0.3), y: 6 * Math.cos(T * 0.4), zoom: 1 + 0.05 * lt / SHOT_DUR, rot: 0 });
    // magnetosphere + solar wind
    const hitK = 0.5 + 0.5 * Math.sin(T * 3);
    c.save(); c.globalCompositeOperation = 'lighter'; c.strokeStyle = rgba(COL.cyan, 0.3 + 0.2 * hitK); c.lineWidth = 6;
    c.beginPath(); c.ellipse(ex, ey, 440, 440, 0, Math.PI * 0.62, Math.PI * 1.38); c.stroke(); c.restore();
    for (let i = 0; i < 5; i++) {
        const y0 = 170 + i * 150;
        c.save(); c.globalAlpha *= 0.8;
        drawBezierFlow(c, -120, y0, 200, y0 + 40, 400, ey + (y0 - ey) * 0.8, ex - 440 * Math.cos((y0 - ey) / 700), ey + (y0 - ey) * 0.65, T, COL.coral, 10, 1.6, 0.3);
        c.restore();
    }
    drawEarth(c, ex, ey, R, T, { darkRatio: 0.94, aurora: 1 });
    // cities
    c.save(); c.beginPath(); c.arc(ex, ey, R * 0.985, 0, TAU); c.clip();
    const cl = [];
    for (let j = 0; j < 16; j++) { const a = hash(j * 3.1 + 2) * TAU, r = Math.sqrt(hash(j * 5.3 + 1)) * 0.78; cl.push([Math.cos(a) * r, Math.sin(a) * r]); }
    const secOf = (nx, ny) => Math.min(NS - 1, Math.floor(((Math.atan2(ny, nx) + Math.PI) / TAU) * NS));
    const bright = (nx, ny, i) => {
        const s = secOf(nx, ny), ts = tS[s];
        if (lt >= ts) return Math.max(0, 1 - (lt - ts) * 6) * 0.8;
        const rip = 0.78 + 0.22 * Math.sin(Math.hypot(nx, ny) * 12 - lt * 6 + i * 0.1);
        if (lt > ts - 0.6) return rip * (0.5 + 0.5 * Math.sin(lt * 45 + i * 3.1));
        return rip;
    };
    for (let j = 0; j < 16; j++) {
        const k = (j + 1) % 16, mxn = (cl[j][0] + cl[k][0]) / 2, myn = (cl[j][1] + cl[k][1]) / 2;
        const b = bright(mxn, myn, j);
        if (b > 0.02) {
            c.save(); c.globalAlpha *= b * 0.5; c.strokeStyle = COL.gold; c.lineWidth = 2;
            c.beginPath(); c.moveTo(ex + cl[j][0] * R, ey + cl[j][1] * R); c.quadraticCurveTo(ex + mxn * R * 1.08, ey + myn * R * 1.08, ex + cl[k][0] * R, ey + cl[k][1] * R); c.stroke(); c.restore();
        }
    }
    for (let i = 0; i < 448; i++) {
        const cc = cl[i % 16], h1 = hash(i * 1.7 + 4), h2 = hash(i * 2.9 + 9);
        const nx = cc[0] + (h1 - 0.5) * 0.3 * (h2 + 0.3), ny = cc[1] + (h2 - 0.5) * 0.3 * (h1 + 0.3);
        if (nx * nx + ny * ny > 0.9) continue;
        const b = bright(nx, ny, i);
        if (b <= 0.02) continue;
        const x = ex + nx * R, y = ey + ny * R;
        dot(c, x, y, 2 + 2 * h1, i % 4 ? COL.gold : COL.peach, b);
        if (h1 > 0.82) glow(c, x, y, 18, COL.gold, 0.55 * b);
    }
    for (let s = 0; s < NS; s++) {
        const a0 = -Math.PI + (s / NS) * TAU, a1 = a0 + TAU / NS, d = lt - tS[s];
        if (d > 0) {
            c.save(); c.globalAlpha *= 0.5 * sm(d * 3);
            c.fillStyle = '#04060F'; c.beginPath(); c.moveTo(ex, ey); c.arc(ex, ey, R, a0, a1); c.closePath(); c.fill(); c.restore();
        }
        if (d > -0.05 && d < 0.45) {
            c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha *= 1 - d / 0.45; c.fillStyle = rgba(COL.coral, 0.4);
            c.beginPath(); c.moveTo(ex, ey); c.arc(ex, ey, R, a0, a1); c.closePath(); c.fill(); c.restore();
            const am = (a0 + a1) / 2; ring(c, ex + Math.cos(am) * R * 0.6, ey + Math.sin(am) * R * 0.6, 20 + d * 200, '#FFFFFF', 4, 0.8 * (1 - d / 0.45));
        }
    }
    c.restore();
    for (let s = 0; s < NS; s++) {
        const a0 = -Math.PI + (s / NS) * TAU;
        ln(c, ex + Math.cos(a0) * R * 0.97, ey + Math.sin(a0) * R * 0.97, ex + Math.cos(a0) * R * 1.07, ey + Math.sin(a0) * R * 1.07, lt >= tS[s] ? COL.coral : COL.sky, 3, 0.7);
    }
    c.restore();
    motes(c, T, 103, 50, COL.coral, 0.5, 120, 2.4);
    let off = 0; for (let s = 0; s < NS; s++) if (lt >= tS[s]) off++;
    pillE(c, `GRID SECTORS OFFLINE  ${off} / ${NS}`, 420, 220, enter(lt, 0.6), { border: off > 3 ? COL.coral : COL.gold, size: 24 });
    c.save(); c.globalAlpha *= clamp(enter(lt, 0.9));
    ringGauge(c, 1690, 300, 78, (off / NS) * 100, { max: 100, col: COL.coral, lw: 13, label: 'DARK %' });
    c.restore();
    pillE(c, off >= NS ? 'EVERYTHING GOES DARK' : 'POWER GRID UNDER STRAIN', 1560, 430, enter(lt, 1.2), { border: COL.gold, size: 20 });
}

/* ================================================================== */
/*  S11 — Title card blooms from darkened globe                         */
/* ================================================================== */
function s11(c, lt) {
    const T = lt + 110, u = lt / SHOT_DUR;
    backdrop(c, T, {
        top: '#02030A', mid: '#150C33', bot: '#05060F', seed: 111, rc: [960, 540], dx: 5, sa: 0.9,
        neb: [[960, 540, 760, COL.violet, 0.45], [300, 260, 450, COL.indigo, 0.3], [1650, 850, 480, COL.magenta, 0.15]]
    });
    const bloom = easeOut(prog(lt, 0.3, 2.4));
    const gx = 960, gy = lerp(520, 560, easeInOut(u)), gr = lerp(330, 380, easeInOut(u));
    c.save(); applyCamera(c, W, HH, { x: 0, y: 0, zoom: 1.0 + 0.04 * u, rot: 0.01 * Math.sin(T * 0.4) });
    drawEarth(c, gx, gy, gr, T, { darkRatio: 1, aurora: 0.5 });
    c.save(); c.beginPath(); c.arc(gx, gy, gr * 0.98, 0, TAU); c.clip();
    for (let i = 0; i < 18; i++) {
        const a = hash(i * 3.3) * TAU, r = Math.sqrt(hash(i * 5.1 + 1)) * 0.8;
        const fl = 0.5 + 0.5 * Math.sin(T * (1.2 + hash(i) * 1.5) + i * 2);
        dot(c, gx + Math.cos(a) * r * gr, gy + Math.sin(a) * r * gr, 2.4, COL.gold, 0.18 + 0.42 * fl * sm(prog(lt, 3, 5)));
    }
    c.restore();
    glow(c, gx, gy, 620 * bloom, COL.gold, 0.35 * bloom);
    for (let k = 0; k < 3; k++) {
        const kk = frac(T * 0.35 + k / 3), r = gr * (1 + kk * 1.4);
        ring(c, gx, gy, r, k % 2 ? COL.coral : COL.gold, 4 * (1 - kk), (1 - kk) * 0.5 * bloom);
    }
    const wp = wordPulse(GT);
    ring(c, gx, gy, gr * 1.1 + 40 * (1 - wp), COL.sky, 3, wp * 0.5);
    c.restore();
    // flare streak
    c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha *= 0.5 * bloom * (0.8 + 0.2 * Math.sin(T * 2));
    c.fillStyle = lg(c, 160, 0, 1760, 0, [[0, 'rgba(255,211,73,0)'], [0.5, 'rgba(255,230,160,0.9)'], [1, 'rgba(255,211,73,0)']]);
    c.fillRect(160, 508, 1600, 5); c.restore();
    // title
    const t1 = enter(lt, 0.7, 1.0), t2 = enter(lt, 1.1, 1.0), sz = 160;
    const stroke = rgba('#0B0620', 0.85);
    c.save(); c.translate(960, 430); c.scale(0.8 + 0.2 * t1, 0.8 + 0.2 * t1);
    text(c, 'THE STORM', 0, 0, { size: sz, font: 'PoppinsB', align: 'center', base: 'middle', fill: COL.light, stroke, sw: 14, a: clamp(t1) });
    c.restore();
    const wThat = measure(c, 'THAT ', sz, 'PoppinsB'), wMiss = measure(c, 'MISSED', sz, 'PoppinsB'), tot = wThat + wMiss;
    c.save(); c.translate(960, 600); c.scale(0.8 + 0.2 * t2, 0.8 + 0.2 * t2);
    text(c, 'THAT ', -tot / 2, 0, { size: sz, font: 'PoppinsB', align: 'left', base: 'middle', fill: COL.light, stroke, sw: 14, a: clamp(t2) });
    glow(c, -tot / 2 + wThat + wMiss / 2, 0, 420, COL.gold, 0.35 * clamp(t2));
    text(c, 'MISSED', -tot / 2 + wThat, 0, { size: sz, font: 'PoppinsB', align: 'left', base: 'middle', fill: COL.gold, stroke, sw: 14, a: clamp(t2) });
    c.restore();
    const ub = easeOut(prog(lt, 2.0, 3.0));
    c.fillStyle = COL.gold; c.beginPath(); rrect(960 - 380 * ub, 700, 760 * ub, 8, 4)(c); c.fill();
    pillE(c, 'CH 01  ·  NINE DAYS FROM DARKNESS', 960, 790, enter(lt, 2.4), { border: COL.gold, size: 26 });
    pillE(c, 'THE SUN SPOKE. EARTH WAS LOOKING THE OTHER WAY.', 960, 870, enter(lt, 3.4), { border: COL.sky, size: 22 });
    motes(c, T, 113, 80, COL.gold, 0.6, 30, 2.6);
}

/* ================================================================== */
/*  S12 — Zoom into solar limb → 1859                                   */
/* ================================================================== */
function s12(c, lt) {
    const T = lt + 120, SXc = 960, SYc = 2700, R = 2000, u = lt / SHOT_DUR;
    backdrop(c, T, { top: '#05030F', mid: '#2B0E3E', bot: '#0B1020', seed: 121, dx: 3, neb: [[960, 300, 700, COL.coral, 0.2], [300, 150, 400, COL.violet, 0.4]] });
    const z = lerp(1, 5.2, easeInOut(prog(lt, 0, 6.3)));
    const cam = { x: 0, y: 180, zoom: z, rot: 0.008 * Math.sin(T * 0.5) };
    const limbY = (x) => SYc - Math.sqrt(Math.max(0, R * R - (x - SXc) * (x - SXc)));
    c.save(); applyCamera(c, W, HH, cam);
    c.save();
    c.fillStyle = rg(c, SXc, SYc, R, R + 300, [[0, rgba(COL.gold, 0.75)], [0.25, rgba(COL.amber, 0.28)], [1, rgba(COL.coral, 0)]]);
    c.fillRect(-600, 300, 3200, 1200);
    c.fillStyle = rg(c, SXc, SYc, R - 520, R, [[0, '#FFE77A'], [0.7, '#FFC23D'], [0.93, '#F5921B'], [1, '#E0481C']]);
    c.beginPath(); c.arc(SXc, SYc, R, 0, TAU); c.fill();
    c.beginPath(); c.arc(SXc, SYc, R, 0, TAU); c.clip();
    for (let i = 0; i < 320; i++) {
        const h1 = hash(i * 1.3 + 1), h2 = hash(i * 2.7 + 3), h3 = hash(i * 4.1 + 6);
        const wx = -300 + h1 * 2520 + Math.sin(T * 0.3 + i) * 6, dd = Math.pow(h2, 1.4) * 620, wy = limbY(wx) + 10 + dd;
        const f = clamp(dd / 260), rx = 24 + h3 * 70, ry = rx * (0.28 + 0.72 * f);
        const col = h3 > 0.66 ? '#FFF0A0' : h3 > 0.33 ? '#FFB62E' : '#F49A1A';
        c.fillStyle = rgba(col, 0.38 + 0.25 * Math.sin(T * 0.8 + i * 1.7)); c.beginPath(); c.ellipse(wx, wy, rx, ry, 0, 0, TAU); c.fill();
        c.fillStyle = rgba('#B8420E', 0.2); c.beginPath(); c.ellipse(wx + 6, wy + 5, rx * 0.8, ry * 0.8, 0, 0, TAU); c.fill();
    }
    c.restore();
    glow(c, 960, 700, 900, COL.gold, 0.35);
    // prominences
    for (let i = 0; i < 6; i++) {
        const x0 = 660 + i * 120, x1 = x0 + 70 + 40 * hash(i + 3), y0 = limbY(x0) + 6, y1 = limbY(x1) + 6;
        const h = 90 + 110 * hash(i + 9), pulse = 0.8 + 0.2 * Math.sin(T * 1.4 + i * 1.3);
        const p0 = [x0, y0], p1 = [x1, y1], cc1 = [x0 - 20, y0 - h * pulse * 1.4], cc2 = [x1 + 20, y1 - h * pulse * 1.4];
        [[16, 0.15], [8, 0.4], [3.5, 0.9]].forEach(([w, a]) => {
            c.save(); c.globalAlpha *= a; c.strokeStyle = i % 2 ? COL.coral : COL.peach; c.lineWidth = w; c.lineCap = 'round';
            c.beginPath(); c.moveTo(p0[0], p0[1]); c.bezierCurveTo(cc1[0], cc1[1], cc2[0], cc2[1], p1[0], p1[1]); c.stroke(); c.restore();
        });
        drawBezierFlow(c, p0[0], p0[1], cc1[0], cc1[1], cc2[0], cc2[1], p1[0], p1[1], T, COL.gold, 8, 2.5, 0.3);
    }
    c.restore();
    motes(c, T, 123, 40, COL.gold, 0.5, 20, 2);
    // flash-back veil → 1859
    const vk = easeInOut(prog(lt, 4.8, 6.1));
    if (vk > 0.001) {
        c.save(); c.globalAlpha *= vk * 0.68; c.fillStyle = lg(c, 0, 0, 0, HH, [[0, '#1b0d2a'], [1, '#3a1d08']]); c.fillRect(0, 0, W, HH); c.restore();
        glow(c, 960, 500, 900, COL.amber, 0.5 * vk);
    }
    const ye = enter(lt, 5.1, 1.1);
    if (ye > 0.01) {
        c.save(); c.translate(960, 470); const sc = 0.7 + 0.3 * ye + 0.012 * Math.sin(T * 2); c.scale(sc, sc);
        text(c, '1859', 0, 0, { size: 300, font: 'PoppinsB', align: 'center', base: 'middle', fill: COL.foam, stroke: rgba('#3a1d08', 0.85), sw: 16, a: clamp(ye) });
        c.restore();
        ln(c, 380, 640, 380 + 520 * clamp(ye), 640, COL.gold, 4, 0.8); ln(c, 1540, 640, 1540 - 520 * clamp(ye), 640, COL.gold, 4, 0.8);
        pillE(c, 'A NIGHT THE SKY POWERED HUMAN MACHINES', 960, 700, enter(lt, 5.6), { border: COL.gold, size: 24 });
        pillE(c, 'FLASHBACK', 960, 230, enter(lt, 5.4), { border: COL.coral, size: 22 });
    }
    void u;
}

/* ------------------------------------------------------------------ */
/*  shot dispatch + blended transitions                                 */
/* ------------------------------------------------------------------ */
const SHOTS = [s1, s2, s3, s4, s5, s6, s7, s8, s9, s10, s11, s12];

function renderShot(c, i, lt) {
    c.save();
    SHOTS[i](c, lt);
    vignette(c, W, HH, 0.55);
    chrome(c, lt, i);
    const L = LOWER[i];
    if (L) lower(c, lt, L[0], L[1], COL[L[2]]);
    c.restore();
}

// proxy that multiplies every globalAlpha write by `alpha` (so whole shots can be alpha-blended)
function layer(ctx, alpha) {
    return new Proxy(ctx, {
        get(t, p) { if (p === 'globalAlpha') return t.globalAlpha / alpha; const v = t[p]; return typeof v === 'function' ? v.bind(t) : v; },
        set(t, p, v) { if (p === 'globalAlpha') t.globalAlpha = Math.max(0, Math.min(1, v * alpha)); else t[p] = v; return true; },
    });
}
function scaleAbout(ctx, s, cx = W / 2, cy = HH / 2) { ctx.translate(cx, cy); ctx.scale(s, s); ctx.translate(-cx, -cy); }

export function draw(ctx, state) {
    bind(state.helpers);
    WORDS = state.words || [];
    GT = state.t;
    const dur = state.dur || 83.26;
    let shots = state.shots;
    if (!shots || shots.length < 12) shots = SHOTS.map((_, k) => ({ start: (k * dur) / 12, end: ((k + 1) * dur) / 12 }));
    const ct = state.chapterT, t0 = state.t - state.chapterT;
    const st = (k) => shots[k].start - t0;
    let i = 11;
    for (let k = 0; k < 12; k++) if (ct < shots[k].end - t0 - 1e-9) { i = k; break; }
    const lt = ct - st(i);

    ctx.save();
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#0B1020'; ctx.fillRect(0, 0, W, HH);

    if (i > 0 && lt < TR) {
        const k = clamp(lt / TR);
        ctx.save(); scaleAbout(ctx, 1 + 0.05 * easeIn(k)); renderShot(ctx, i - 1, ct - st(i - 1)); ctx.restore();
        const a = sm(k);
        if (a > 0.003) {
            ctx.save();
            scaleAbout(ctx, lerp(1.06, 1, easeOut(k)));
            ctx.globalAlpha = a;
            renderShot(layer(ctx, a), i, lt);
            ctx.restore();
        }
        // motivated light-bloom + streaks on the blend
        ctx.save(); ctx.globalAlpha = 1;
        glow(ctx, W / 2, HH / 2, 900, COL.sky, 0.16 * Math.sin(Math.PI * k));
        whipLines(ctx, 0.35 * Math.sin(Math.PI * k), ct);
        ctx.restore();
    } else {
        renderShot(ctx, i, lt);
    }
    ctx.restore();
}
