// =============================================================================
// CH02 — "The Night the Sky Ran the Wires"          @Lessplained Ep03
// 1920x1080 @ 30fps · deterministic · pure function of state.t / state.chapterT
// 12 shots (S13..S24) cross-blended with 0.4s alpha/scale transitions.
// =============================================================================
export const chapter = 'ch02';

const TAU = Math.PI * 2;
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lp = (a, b, k) => a + (b - a) * k;
const hexv = (s) => { s = s.replace('#', ''); return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)]; };
const mixh = (a, b, k) => { const A = hexv(a), B = hexv(b); k = cl(k); return '#' + A.map((v, i) => Math.round(lp(v, B[i], k)).toString(16).padStart(2, '0')).join(''); };
// damped-spring pop-in (0 -> ~1.14 overshoot -> 1)
const sp = (x) => { x = cl(x); return x <= 0 ? 0 : 1 - Math.exp(-6.5 * x) * Math.cos(10 * x); };
const lin = (ctx, x0, y0, x1, y1, stops) => { const g = ctx.createLinearGradient(x0, y0, x1, y1); for (const [o, c] of stops) g.addColorStop(o, c); return g; };
const rad = (ctx, x, y, r0, r1, stops) => { const g = ctx.createRadialGradient(x, y, r0, x, y, r1); for (const [o, c] of stops) g.addColorStop(o, c); return g; };
const shp = (K, ctx, path, base, sh = 8, rim = 3, dark, lite) =>
    K.shape(ctx, path, base, { sh, rim, dark: dark || mixh(base, '#05030f', 0.42), lite: lite || mixh(base, '#ffffff', 0.42) });
const gen = (K, seed) => { const g = K.rng(seed); return typeof g === 'function' ? g : (g && g.next ? () => g.next() : () => 0.5); };

// ---- misc deterministic helpers ---------------------------------------------
function vnoise(K, x, seed) {
    const i = Math.floor(x), f = x - i;
    const a = K.hash(i + seed * 1013), b = K.hash(i + 1 + seed * 1013);
    return a + (b - a) * K.sm(f);
}
function ridgePts(K, W, y0, amp, scale, seed, scroll, step = 20) {
    const pts = [];
    for (let x = -60; x <= W + 60; x += step) {
        const n = vnoise(K, (x + scroll) * scale, seed) * 0.65 + vnoise(K, (x + scroll) * scale * 2.3, seed + 7) * 0.35;
        pts.push([x, y0 - amp * n]);
    }
    pts.push([W + 60, 1240], [-60, 1240]);
    return pts;
}
function cloudPts(cx, cy, w, hh, ph) {
    const pts = [], N = 26;
    for (let i = 0; i <= N; i++) {
        const x = -w + (2 * w * i) / N, env = Math.sqrt(Math.max(0, 1 - (x / w) * (x / w)));
        const bump = 0.6 + 0.4 * Math.abs(Math.sin((x / w) * Math.PI * 2.2 + ph));
        pts.push([cx + x, cy - hh * env * bump]);
    }
    pts.push([cx + w * 0.92, cy + hh * 0.18], [cx - w * 0.92, cy + hh * 0.18]);
    return pts;
}
function wordPulse(words, t, chT) {
    if (!Array.isArray(words) || !words.length) return 0;
    const off = t - chT;
    let mn = 1e9;
    for (const w of words) { const s = w && (w.start ?? w.s ?? w.t0); if (typeof s === 'number') mn = Math.min(mn, s); }
    if (mn === 1e9) return 0;
    const clock = off > 1 && mn >= off - 0.5 ? t : chT;
    let best = 0;
    for (const w of words) {
        const s = w && (w.start ?? w.s ?? w.t0);
        if (typeof s !== 'number') continue;
        const d = clock - s;
        if (d >= 0 && d < 1.2) best = Math.max(best, Math.exp(-d * 5));
    }
    return best;
}
const bez = (p0, p1, p2, p3, u) => { const v = 1 - u; return v * v * v * p0 + 3 * v * v * u * p1 + 3 * v * u * u * p2 + u * u * u * p3; };

// ---- shared scene furniture ------------------------------------------------
function stage(ctx, e, top, mid, bot, { stars = 1, seed = 1, drift = 6, count = 150 } = {}) {
    const { h: K, W, H, tt } = e;
    K.cosmosBg(ctx, W, H, top, mid, bot);
    if (stars > 0.01) K.starfield(ctx, W, H, tt, { count, seed, driftX: drift, driftY: 0, a: stars });
}
function world(ctx, e, cam, fn) {
    ctx.save();
    e.h.applyCamera(ctx, e.W, e.H, cam);
    fn();
    ctx.restore();
}
// drifting ambient motes (layer 4)
function motes(ctx, e, seed, n, col, { vx = 12, vy = -10, size = 3, amax = 0.7, y0 = 0, y1 = 1080, glowR = 4 } = {}) {
    const { h: K, W, tt } = e, r = gen(K, seed);
    for (let i = 0; i < n; i++) {
        const bx = r() * W, by = y0 + r() * (y1 - y0), s = (0.4 + r() * 1.2) * size, ph = r() * TAU, f = 0.6 + r() * 1.6, k = 0.4 + r();
        const x = (((bx + vx * k * tt + Math.sin(tt * 0.6 + ph) * 14) % W) + W) % W;
        const yr = y1 - y0 + 80;
        const y = y0 - 40 + ((((by - y0 + vy * k * tt) % yr) + yr) % yr);
        const a = amax * (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(tt * f + ph)));
        if (glowR > 0) K.glow(ctx, x, y, s * glowR, col, a * 0.35);
        ctx.fillStyle = K.rgba(col, a);
        ctx.beginPath(); ctx.arc(x, y, s, 0, TAU); ctx.fill();
    }
}
function rays(ctx, e, x, y, col, n, len, spd, a, wid = 0.045) {
    const { tt } = e;
    for (let i = 0; i < n; i++) {
        const ang = tt * spd + (i * TAU) / n + Math.sin(tt * 0.7 + i) * 0.05;
        const w = wid * (0.7 + 0.5 * Math.sin(tt * 1.3 + i * 2.1));
        const x1 = x + Math.cos(ang - w) * len, y1 = y + Math.sin(ang - w) * len, x2 = x + Math.cos(ang + w) * len, y2 = y + Math.sin(ang + w) * len;
        ctx.fillStyle = lin(ctx, x, y, x + Math.cos(ang) * len, y + Math.sin(ang) * len, [[0, e.h.rgba(col, a)], [1, e.h.rgba(col, 0)]]);
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x1, y1); ctx.lineTo(x2, y2); ctx.closePath(); ctx.fill();
    }
}
// top-left "chip" label (left anchored, safe-margin aware)
function tag(ctx, e, label, x, y, t0, col) {
    const { h: K, lt } = e;
    const k = sp(K.prog(lt, t0, t0 + 0.7));
    if (k <= 0.002) return;
    const w = K.measure(ctx, label, 24, 'PoppinsB') + 74, hh = 52;
    ctx.save();
    ctx.globalAlpha *= cl(k);
    ctx.translate(x - (1 - cl(k)) * 50, y);
    ctx.beginPath(); K.rrect(0, -hh / 2, w, hh, hh / 2)(ctx);
    ctx.fillStyle = 'rgba(11,16,32,0.74)'; ctx.fill();
    ctx.strokeStyle = K.rgba(col, 0.85); ctx.lineWidth = 2.5; ctx.stroke();
    const pulse = 0.5 + 0.5 * Math.sin(e.tt * 4);
    K.glow(ctx, 28, 0, 22, col, 0.5 + 0.3 * pulse);
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(28, 0, 7, 0, TAU); ctx.fill();
    K.text(ctx, label, 50, 2, { size: 24, font: 'PoppinsB', align: 'left', base: 'middle', fill: '#F8FAFC' });
    ctx.restore();
}
// lower-third caption
function caption(ctx, e, l1, l2, t0, { x = 96, y = 900, align = 'left', col = '#FFBC84', s1 = 54, t1 = 99 } = {}) {
    const { h: K, lt } = e;
    const k = cl(K.easeOut(K.prog(lt, t0, t0 + 0.7))) * (1 - K.sm(K.prog(lt, t1, t1 + 0.5)));
    if (k <= 0.002) return;
    const w = Math.max(K.measure(ctx, l1, s1, 'PoppinsB'), K.measure(ctx, l2 || '', 28, 'PoppinsM'));
    const cx = align === 'left' ? x + w / 2 : align === 'right' ? x - w / 2 : x;
    K.glow(ctx, cx, y + 20, w * 0.75 + 80, '#05030f', 0.55 * k);
    const dy = (1 - k) * 26;
    K.text(ctx, l1, x + 4, y + dy + 5, { size: s1, font: 'PoppinsB', align, base: 'middle', fill: 'rgba(5,3,15,0.6)', a: k });
    K.text(ctx, l1, x, y + dy, { size: s1, font: 'PoppinsB', align, base: 'middle', fill: '#F8FAFC', a: k });
    if (l2) K.text(ctx, l2, x, y + dy + 54, { size: 28, font: 'PoppinsM', align, base: 'middle', fill: col, a: k });
}
// expanding ring burst
function ringBurst(ctx, e, x, y, t0, col, maxR = 300, lw = 8, dur = 1.1) {
    const { h: K, lt } = e;
    const k = K.prog(lt, t0, t0 + dur);
    if (k <= 0 || k >= 1) return;
    const r = maxR * K.easeOut(k);
    ctx.save(); ctx.strokeStyle = K.rgba(col, (1 - k) * 0.9); ctx.lineWidth = lw * (1 - k) + 1;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke(); ctx.restore();
    K.glow(ctx, x, y, r * 0.9 + 20, col, (1 - k) * 0.25);
}
function star4(ctx, K, x, y, r, col, a, rot = 0) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
    K.glow(ctx, 0, 0, r * 0.9, col, a * 0.7);
    ctx.fillStyle = K.rgba(col, a);
    ctx.beginPath();
    for (let i = 0; i < 8; i++) { const rr = i % 2 ? r * 0.16 : r; const an = (i * TAU) / 8; ctx.lineTo(Math.cos(an) * rr, Math.sin(an) * rr); }
    ctx.closePath(); ctx.fill(); ctx.restore();
}

// =============================================================================
// S13 — retro-cosmos timeline scrubs 2012 -> 1859 (cold indigo -> warm copper)
// =============================================================================
function s13(ctx, e) {
    const { h: K, lt, tt, W, H } = e;
    const sc = K.easeInOut(K.prog(lt, 0.7, 5.5));
    const vel = (K.easeInOut(K.prog(lt + 0.05, 0.7, 5.5)) - K.easeInOut(K.prog(lt - 0.05, 0.7, 5.5))) / 0.1;
    stage(ctx, e, mixh('#0B1020', '#1d0c08', sc), mixh('#364085', '#7a3412', sc), mixh('#3D1662', '#d98024', sc * 0.85), { stars: 1 - 0.55 * sc, seed: 13, drift: -8 });
    const cx = 960, cy = 600;
    world(ctx, e, { x: Math.sin(tt * 0.4) * 14, y: Math.cos(tt * 0.3) * 8, zoom: 1 + 0.05 * K.prog(lt, 0, 7.35), rot: 0 }, () => {
        // distant nebula + warm bloom
        K.glow(ctx, 380, 300, 520, mixh('#6a3aa0', '#ff8a2a', sc), 0.28);
        K.glow(ctx, 1560, 780, 560, mixh('#2a5ad0', '#ffb347', sc), 0.22);
        // rewinding clock ring (rotates backwards)
        ctx.save(); ctx.translate(cx, 540); ctx.rotate(-sc * TAU * 3 - tt * 0.05);
        for (let i = 0; i < 120; i++) {
            const a = (i / 120) * TAU, big = i % 10 === 0, mid = i % 5 === 0, r0 = 520, r1 = r0 + (big ? 40 : mid ? 26 : 14);
            ctx.strokeStyle = K.rgba(mixh('#78EBF9', '#FFBC84', sc), big ? 0.34 : 0.15); ctx.lineWidth = big ? 4 : 2;
            ctx.beginPath(); ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); ctx.stroke();
        }
        ctx.restore();
        K.drawOrbit(ctx, cx, cy, 700, 200, '#FFD349', 0.1 + 0.1 * sc, 2, [6, 14]);
        // solar system rewinding
        const ea = 0.6 - sc * TAU * 5, ex = cx + Math.cos(ea) * 560, ey = cy + Math.sin(ea) * 150;
        K.drawOrbit(ctx, cx, cy, 560, 150, '#FFD349', 0.32, 2.5, [10, 12]);
        for (let k = 1; k < 16; k++) { // trail
            const a2 = ea + k * 0.07; K.glow(ctx, cx + Math.cos(a2) * 560, cy + Math.sin(a2) * 150, 16, '#FFBC84', 0.4 * (1 - k / 16) * (0.3 + cl(vel * 3)));
        }
        const behind = Math.sin(ea) < 0, er = 30 * (1 + 0.28 * Math.sin(ea));
        if (behind) K.drawEarth(ctx, ex, ey, er * 0.85, tt, { darkRatio: 0.4, aurora: 0 });
        K.drawSun(ctx, cx, cy, 82 * (1 + 0.02 * Math.sin(tt * 2.4)), tt, 1 + 0.4 * e.wp);
        rays(ctx, e, cx, cy, '#FFD349', 14, 260, 0.12, 0.12);
        if (!behind) K.drawEarth(ctx, ex, ey, er, tt, { darkRatio: 0.4, aurora: 0 });
        // speed streaks (time rushing backwards -> streaking right)
        const r = gen(K, 1301);
        for (let i = 0; i < 34; i++) {
            const y = 80 + r() * 900, len = 90 + r() * 260, sp0 = 0.6 + r() * 1.6, x0 = r() * (W + 600);
            const x = ((x0 + tt * 360 * sp0 * (0.2 + cl(vel * 5))) % (W + 600)) - 300, a = cl(vel * 3.2) * 0.4 * (0.4 + r() * 0.6);
            if (a < 0.01) continue;
            ctx.fillStyle = lin(ctx, x - len, y, x, y, [[0, K.rgba('#FFBC84', 0)], [1, K.rgba('#FFE7B8', a)]]);
            ctx.fillRect(x - len, y, len, 2.5);
        }
    });
    motes(ctx, e, 1302, 40, mixh('#78EBF9', '#FFD349', sc), { vx: 30, vy: -8, size: 2.6, amax: 0.8 });

    // ---- HUD ------------------------------------------------------------------
    tag(ctx, e, 'CH 02 · THE NIGHT THE SKY RAN THE WIRES', 96, 100, 0.3, mixh('#78EBF9', '#FFD349', sc));
    const yr = Math.round(2012 - 153 * sc);
    const land = sp(K.prog(lt, 5.5, 6.3));
    const kick = lt < 5.4 ? 'REWINDING THE CLOCK' : 'SEPTEMBER 1, 1859';
    if (lt < 5.4) K.text(ctx, kick, cx, 215, { size: 30, font: 'PoppinsM', fill: mixh('#78EBF9', '#FFBC84', sc), a: K.sm(K.prog(lt, 0.2, 0.9)) });
    else K.pill(ctx, kick, cx, 215, { size: 30, padX: 34, padY: 14, bg: 'rgba(61,22,98,0.7)', border: '#FFD349', fill: '#FFD349', a: cl(land) });
    const ys = 1 + 0.035 * (land - 1) + 0.012 * Math.sin(tt * 3);
    ctx.save(); ctx.translate(cx, 365); ctx.scale(ys, ys);
    K.glow(ctx, 0, 0, 420, mixh('#78EBF9', '#FFB347', sc), 0.22);
    K.text(ctx, String(yr), 8, 10, { size: 230, font: 'PoppinsB', fill: 'rgba(5,3,15,0.45)', a: 1 });
    K.text(ctx, String(yr), 0, 0, { size: 230, font: 'PoppinsB', fill: mixh('#F2FFFA', '#FFE2A8', sc) });
    ctx.restore();

    // timeline ruler
    const ty = 835, px = 17, cur = 2012 - 153 * sc;
    ctx.fillStyle = 'rgba(11,16,32,0.5)'; ctx.beginPath(); K.rrect(96, ty - 70, 1728, 140, 24)(ctx); ctx.fill();
    ctx.strokeStyle = K.rgba(mixh('#78EBF9', '#FFBC84', sc), 0.55); ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(110, ty); ctx.lineTo(1810, ty); ctx.stroke();
    for (let y = 1850; y <= 2020; y++) {
        const x = cx + (y - cur) * px;
        if (x < 118 || x > 1802) continue;
        const edge = 1 - Math.pow(Math.abs(x - cx) / 850, 3);
        const big = y % 10 === 0, mid = y % 5 === 0;
        ctx.strokeStyle = K.rgba(mixh('#78EBF9', '#FFD9A0', sc), (big ? 0.95 : mid ? 0.6 : 0.3) * edge); ctx.lineWidth = big ? 3 : 2;
        ctx.beginPath(); ctx.moveTo(x, ty); ctx.lineTo(x, ty + (big ? 30 : mid ? 20 : 11)); ctx.stroke();
        if (big) K.text(ctx, String(y), x, ty + 50, { size: 20, font: 'PoppinsR', fill: '#F8FAFC', a: 0.75 * edge });
    }
    // event flags
    const flag = (yearV, label, col) => {
        const x = cx + (yearV - cur) * px;
        if (x < 420 || x > 1500) return;
        const a = cl(1 - Math.abs(x - cx) / 520 + 0.35);
        ctx.strokeStyle = K.rgba(col, a); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, ty); ctx.lineTo(x, ty - 42); ctx.stroke();
        K.pill(ctx, label, x, ty - 70, { size: 20, padX: 18, padY: 8, bg: 'rgba(11,16,32,0.85)', border: col, fill: col, a });
    };
    flag(2012, '2012 · NEAR MISS', '#78EBF9');
    flag(1859, '1859 · CARRINGTON', '#FFD349');
    // needle
    const np = 0.6 + 0.4 * Math.sin(tt * 5);
    K.glow(ctx, cx, ty, 70, '#FFD349', 0.35 + 0.25 * np);
    ctx.fillStyle = '#FFD349'; ctx.fillRect(cx - 2, ty - 48, 4, 96);
    shp(K, ctx, K.poly([[cx - 15, ty - 66], [cx + 15, ty - 66], [cx, ty - 40]]), '#FFD349', 3, 2);
    ringBurst(ctx, e, cx, ty, 5.5, '#FFD349', 380, 8, 1.2);
    ringBurst(ctx, e, cx, ty, 5.85, '#FFBC84', 300, 5, 1.2);
    K.text(ctx, 'TELEGRAPH ERA · NO POWER GRID YET', cx, 958, { size: 24, font: 'PoppinsM', fill: '#FFBC84', a: K.sm(K.prog(lt, 5.9, 6.6)) });
}

// =============================================================================
// S14 — Victorian observatory dome silhouette; brass telescope tilts to the Sun
// =============================================================================
function s14(ctx, e) {
    const { h: K, lt, tt, W, H } = e;
    const S = { x: 1390, y: 300 };
    stage(ctx, e, '#16123a', '#7a3b5e', '#f2a35a', { stars: 0.5, seed: 14, drift: 3, count: 90 });
    const tilt = K.easeInOut(K.prog(lt, 0.9, 4.7));
    const P = { x: 640, y: 690 };
    const th = lp(-0.05, Math.atan2(S.y - P.y, S.x - P.x), tilt) + Math.sin(tt * 1.7) * 0.003 * (1 - tilt * 0.6);
    world(ctx, e, { x: -lt * 6, y: lt * 1.2, zoom: 1.0 + 0.07 * K.prog(lt, 0, 7.35), rot: 0 }, () => {
        // sun + rays
        K.glow(ctx, S.x, S.y, 640, '#FFBC84', 0.55 + 0.1 * e.wp);
        rays(ctx, e, S.x, S.y, '#FFE7B8', 16, 900, 0.05, 0.2, 0.04);
        K.drawSun(ctx, S.x, S.y, 108 * (1 + 0.015 * Math.sin(tt * 2)), tt, 1.1 + 0.4 * e.wp);
        // clouds (2-tone) drifting at 3 depths
        const cl3 = [[0.2, 210, 170, 0.5], [0.55, 90, 120, 0.35], [0.85, 430, 220, 0.75], [0.35, 760, 90, 0.4], [0.7, 1500, 520, 0.8]];
        cl3.forEach(([d, cx0, cy0, wd], i) => {
            const x = ((cx0 + tt * 9 * (0.4 + d) + 400) % (W + 800)) - 400;
            const pts = cloudPts(x, cy0 + Math.sin(tt * 0.3 + i) * 6, 160 + wd * 160, 38 + wd * 36, i * 1.7);
            shp(K, ctx, K.poly(pts), mixh('#6b3b6e', '#c4648a', d * 0.8), 8, 4, '#3c1f55', '#ffd0a0');
        });
        // birds
        for (let i = 0; i < 6; i++) {
            const bx = ((i * 330 + tt * (60 + i * 8)) % (W + 300)) - 150, by = 250 + i * 46 + Math.sin(tt * 0.8 + i) * 22, fl = Math.sin(tt * 9 + i * 2) * 8;
            ctx.strokeStyle = 'rgba(30,12,40,0.7)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
            ctx.beginPath(); ctx.moveTo(bx - 16, by - fl); ctx.quadraticCurveTo(bx - 7, by - 4, bx, by); ctx.quadraticCurveTo(bx + 7, by - 4, bx + 16, by - fl); ctx.stroke();
        }
        // hills
        shp(K, ctx, K.poly(ridgePts(K, W, 800, 190, 0.0035, 14, 50)), '#7c3f6d', 10, 4, '#4b2352', '#ffc58a');
        shp(K, ctx, K.poly(ridgePts(K, W, 880, 130, 0.0048, 15, 200)), '#4a2459', 10, 4, '#2c1440', '#e4916f');
        // observatory
        const D = { x: 610, y: 790 }, R = 235;
        shp(K, ctx, K.rrect(D.x - 255, D.y, 510, 250, 6), '#2a1640', 12, 4, '#150a26', '#f0a070');
        for (let i = 0; i < 4; i++) { // lit windows
            const wx = D.x - 200 + i * 130, glowK = 0.7 + 0.3 * Math.sin(tt * 2 + i * 1.7);
            K.glow(ctx, wx + 22, D.y + 80, 70, '#FFBC84', 0.25 * glowK);
            shp(K, ctx, K.rrect(wx, D.y + 45, 44, 70, 20), mixh('#b8641c', '#FFD349', glowK), 4, 2);
        }
        const dome = [];
        for (let i = 0; i <= 40; i++) { const a = Math.PI + (i / 40) * Math.PI; dome.push([D.x + Math.cos(a) * R, D.y + Math.sin(a) * R * 0.92]); }
        shp(K, ctx, K.poly(dome), '#33194d', 16, 5, '#170a2b', '#ffb985');
        // slit opening (follows telescope)
        ctx.save(); ctx.translate(D.x, D.y); ctx.rotate(th + Math.PI / 2 * 0);
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(th - 0.16) * 330, Math.sin(th - 0.16) * 330); ctx.lineTo(Math.cos(th + 0.16) * 330, Math.sin(th + 0.16) * 330); ctx.closePath();
        ctx.restore();
        ctx.save(); ctx.beginPath(); K.poly(dome)(ctx); ctx.clip();
        ctx.fillStyle = lin(ctx, P.x, P.y, P.x + Math.cos(th) * 300, P.y + Math.sin(th) * 300, [[0, K.rgba('#FFB35A', 0.95)], [1, K.rgba('#FF8A3A', 0.8)]]);
        ctx.beginPath(); ctx.moveTo(P.x - 20, P.y + 8); ctx.lineTo(P.x + Math.cos(th - 0.13) * 340 - 0, P.y + Math.sin(th - 0.13) * 340); ctx.lineTo(P.x + Math.cos(th + 0.16) * 340, P.y + Math.sin(th + 0.16) * 340); ctx.lineTo(P.x - 20, P.y + 60); ctx.closePath(); ctx.fill();
        ctx.restore();
        // dome ribs
        ctx.strokeStyle = 'rgba(255,190,130,0.18)'; ctx.lineWidth = 3;
        for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.ellipse(D.x, D.y, Math.abs(i) * 34 + 1, R * 0.92, 0, Math.PI, TAU); ctx.stroke(); }
        shp(K, ctx, K.rrect(D.x - 7, D.y - R * 0.92 - 34, 14, 40, 5), '#1d0e33', 3, 2);
        // brass telescope
        shp(K, ctx, K.rrect(P.x - 22, P.y, 44, 170, 8), '#a9701f', 6, 3);
        shp(K, ctx, K.rrect(P.x - 70, P.y + 150, 140, 24, 10), '#a9701f', 6, 3);
        ctx.save(); ctx.translate(P.x, P.y); ctx.rotate(th);
        shp(K, ctx, K.rrect(-110, -28, 590, 56, 14), '#D8A13A', 10, 4, '#8a5a14', '#fff1b0');
        shp(K, ctx, K.rrect(70, -62, 250, 20, 8), '#C98A2B', 6, 3, '#7a4d10', '#ffe9a0');
        for (const rx of [-20, 60, 230, 390]) shp(K, ctx, K.rrect(rx, -35, 16, 70, 5), '#8a5a14', 5, 2, '#4a2e08', '#ffe08a');
        shp(K, ctx, K.rrect(470, -38, 30, 76, 10), '#5a3a10', 5, 2, '#2a1a06', '#e6b860');
        shp(K, ctx, K.rrect(-140, -16, 36, 32, 8), '#8a5a14', 5, 2);
        ctx.restore();
        const tip = { x: P.x + Math.cos(th) * 490, y: P.y + Math.sin(th) * 490 };
        // beam from the Sun into the lens
        const bk = K.sm(K.prog(lt, 4.0, 5.2));
        if (bk > 0.01) {
            ctx.save(); ctx.globalCompositeOperation = 'lighter';
            ctx.fillStyle = lin(ctx, S.x, S.y, tip.x, tip.y, [[0, K.rgba('#FFF3B0', 0.0)], [0.7, K.rgba('#FFE7B8', 0.22 * bk)], [1, K.rgba('#FFF3B0', 0.5 * bk)]]);
            const nx = -(tip.y - S.y), ny = tip.x - S.x, nl = Math.hypot(nx, ny);
            ctx.beginPath(); ctx.moveTo(S.x, S.y); ctx.lineTo(tip.x + (nx / nl) * 16, tip.y + (ny / nl) * 16); ctx.lineTo(tip.x - (nx / nl) * 16, tip.y - (ny / nl) * 16); ctx.closePath(); ctx.fill();
            ctx.restore();
            star4(ctx, K, tip.x, tip.y, 70 * bk * (1 + 0.15 * Math.sin(tt * 6)), '#FFF3B0', 0.95 * bk, tt * 0.4);
        }
        // foreground trees
        shp(K, ctx, K.poly(ridgePts(K, W, 1000, 70, 0.006, 16, 400)), '#150b26', 8, 3, '#07030f', '#b35a6a');
        for (let i = 0; i < 5; i++) {
            const bx = 60 + i * 64, bh = 330 - i * 34, sw = Math.sin(tt * 0.9 + i) * 3;
            for (let j = 0; j < 4; j++) shp(K, ctx, K.poly([[bx + sw * j * 0.3, 1000 - bh + j * bh * 0.22 - 30], [bx - 56 + j * 8, 1000 - bh * 0.1 - (3 - j) * 20 + j * 12], [bx + 56 - j * 8, 1000 - bh * 0.1 - (3 - j) * 20 + j * 12]]), '#14081f', 4, 2, '#05020a', '#8a4a6a');
        }
    });
    motes(ctx, e, 1401, 46, '#FFD9A0', { vx: 14, vy: -8, size: 2.4, amax: 0.7 });
    // HUD
    tag(ctx, e, 'ENGLAND · SEPT 1, 1859', 96, 100, 0.4, '#FFBC84');
    K.pill(ctx, 'RICHARD CARRINGTON', 1450, 880, { size: 26, padX: 28, padY: 12, bg: 'rgba(22,18,58,0.8)', border: '#FFD349', fill: '#FFD349', a: cl(K.sm(K.prog(lt, 1.6, 2.2))) });
    caption(ctx, e, 'An amateur astronomer', 'points his telescope at the Sun', 2.0, { x: 1824, y: 940, align: 'right', col: '#FFD9A0', s1: 46 });
    // sun-focus flash when aligned
    ringBurst(ctx, e, S.x, S.y, 4.7, '#FFF3B0', 260, 6, 1.0);
}

// =============================================================================
// Globe toolkit (orthographic projection of coarse continent outlines)
// =============================================================================
const DEG = Math.PI / 180;
const LAND = {
    na: [[71, -156], [69, -135], [69, -115], [72, -95], [63, -90], [58, -93], [52, -80], [55, -77], [60, -78], [62, -70], [58, -62], [52, -56], [47, -53], [45, -61], [44, -66], [42, -70], [41, -74], [37, -76], [33, -79], [30, -81], [26, -80], [25, -81], [29, -83], [30, -88], [29, -93], [27, -97], [22, -98], [19, -96], [19, -91], [21, -87], [18, -88], [16, -88], [15, -83], [11, -83], [9, -82], [9, -79], [8, -78], [8, -80], [8, -83], [10, -86], [13, -90], [16, -95], [19, -105], [23, -106], [25, -110], [28, -112], [32, -117], [35, -121], [40, -124], [48, -125], [55, -130], [58, -137], [60, -146], [58, -152], [55, -160], [58, -165], [64, -166], [68, -164]],
    sa: [[12, -72], [10, -62], [6, -55], [0, -50], [-5, -35], [-13, -39], [-23, -42], [-34, -53], [-40, -62], [-52, -68], [-55, -70], [-50, -75], [-40, -73], [-30, -71], [-18, -70], [-5, -81], [2, -79], [8, -77]],
    gl: [[83, -35], [76, -18], [70, -22], [60, -43], [68, -53], [76, -68], [82, -60]],
    eu: [[36, -6], [43, -9], [48, -4], [51, 2], [54, 9], [56, 10], [58, 6], [63, 5], [70, 20], [71, 30], [68, 42], [69, 60], [73, 70], [77, 105], [72, 130], [70, 160], [66, 180], [62, 165], [55, 155], [51, 157], [50, 140], [43, 132], [39, 127], [35, 129], [39, 122], [31, 122], [22, 114], [21, 108], [10, 107], [13, 100], [8, 100], [1, 104], [8, 98], [16, 94], [22, 91], [20, 87], [13, 80], [8, 77], [20, 72], [25, 66], [25, 57], [30, 48], [24, 52], [22, 59], [13, 45], [20, 40], [28, 34], [31, 34], [36, 36], [37, 27], [40, 26], [41, 29], [41, 41], [45, 35], [46, 31], [41, 28], [40, 23], [37, 22], [40, 18], [44, 12], [40, 16], [38, 15], [44, 9], [43, 3], [37, 0]],
    af: [[37, 10], [33, 22], [31, 32], [22, 37], [12, 43], [11, 51], [0, 42], [-10, 40], [-20, 35], [-26, 33], [-34, 26], [-34, 19], [-22, 14], [-12, 13], [-5, 12], [4, 9], [5, -2], [5, -8], [11, -16], [15, -17], [21, -17], [28, -12], [33, -8], [36, -5]],
    au: [[-11, 131], [-12, 142], [-19, 147], [-28, 153], [-38, 150], [-39, 146], [-35, 137], [-32, 134], [-32, 125], [-35, 117], [-22, 114], [-17, 122], [-14, 127]],
    uk: [[58, -5], [57, -2], [53, 1], [51, 1], [50, -5], [53, -4], [55, -6]],
    cu: [[23, -84], [23, -80], [20, -75], [20, -77], [22, -83]],
    hi: [[19.4, -155.9], [20.2, -155.5], [20.9, -156.4], [21.5, -158], [22.1, -159.4], [21.4, -158.2], [20.6, -156.6], [19.6, -155.1]],
};
const CITIES = [
    [40.7, -74], [41.9, -87.6], [34, -118], [19.4, -99], [29.7, -95], [43.7, -79.4], [25.8, -80.2], [47.6, -122.3], [39.7, -105], [38.9, -77], [33.7, -84.4], [4.7, -74], [-12, -77], [-23.5, -46.6], [-34.6, -58.4], [-33, -70.6], [10.5, -66.9],
    [51.5, -0.1], [48.9, 2.3], [52.5, 13.4], [40.4, -3.7], [41.9, 12.5], [55.7, 37.6], [41, 29], [50.4, 30.5], [59.3, 18],
    [30, 31.2], [6.5, 3.4], [-1.3, 36.8], [-26, 28], [33.6, -7.6], [9, 38.7],
    [25.2, 55.3], [28.6, 77.2], [19, 72.8], [22.6, 88.4], [39.9, 116.4], [31.2, 121.5], [35.7, 139.7], [37.6, 127], [1.35, 103.8], [13.7, 100.5], [-33.9, 151.2], [-37.8, 145],
];
const VOLT = [ // "high-voltage" trunk lines for the modern grid (indices into CITIES)
    [0, 1], [0, 9], [9, 10], [10, 6], [6, 4], [4, 1], [1, 8], [8, 2], [2, 7], [7, 8], [3, 4], [0, 5], [5, 1], [3, 2], [3, 11], [11, 13], [13, 14], [14, 15], [11, 12], [12, 15],
    [17, 18], [18, 19], [19, 22], [17, 20], [20, 21], [21, 19], [18, 21], [22, 23], [23, 26], [26, 33], [26, 28], [28, 29], [29, 27], [20, 30],
    [32, 33], [33, 34], [34, 35], [33, 36], [36, 37], [37, 38], [38, 39], [39, 40], [40, 41], [38, 40], [32, 23], [22, 36], [42, 43],
];
const COPPER_1859 = [ // sparse telegraph threads (city index pairs) -> only a handful
    [0, 9], [0, 5], [0, 1], [1, 4], [4, 6], [9, 10], [17, 18], [18, 19], [19, 22], [33, 35], [33, 34],
];

function pv(lat, lon, lon0, lat0) { // -> [x,y,z] (y up, z toward viewer) after tilt
    const phi = lat * DEG, dl = (lon - lon0) * DEG, tau = lat0 * DEG, cp = Math.cos(phi);
    const x = cp * Math.sin(dl), y0 = Math.sin(phi), z0 = cp * Math.cos(dl);
    return [x, y0 * Math.cos(tau) - z0 * Math.sin(tau), y0 * Math.sin(tau) + z0 * Math.cos(tau)];
}
function pscreen(lat, lon, cx, cy, R, lon0, lat0, lift = 0) {
    const v = pv(lat, lon, lon0, lat0), s = R * (1 + lift);
    return { x: cx + s * v[0], y: cy - s * v[1], z: v[2] };
}
function gcPoints(la1, lo1, la2, lo2, cx, cy, R, lon0, lat0, steps, bulge = 0) {
    const rel = (la, lo) => { const p = la * DEG, d = (lo - lon0) * DEG; return [Math.cos(p) * Math.sin(d), Math.sin(p), Math.cos(p) * Math.cos(d)]; };
    const a = rel(la1, lo1), b = rel(la2, lo2), tau = lat0 * DEG;
    const dot = cl(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1), om = Math.acos(dot), so = Math.sin(om) || 1e-6;
    const out = [];
    for (let i = 0; i <= steps; i++) {
        const u = i / steps, ka = Math.sin((1 - u) * om) / so, kb = Math.sin(u * om) / so;
        const x = ka * a[0] + kb * b[0], y0 = ka * a[1] + kb * b[1], z0 = ka * a[2] + kb * b[2];
        const y = y0 * Math.cos(tau) - z0 * Math.sin(tau), z = y0 * Math.sin(tau) + z0 * Math.cos(tau);
        const s = R * (1 + bulge * Math.sin(Math.PI * u));
        out.push({ x: cx + s * x, y: cy - s * y, z, u });
    }
    return out;
}
function strokeVisible(ctx, pts, zmin = 0.02, upto = 1) {
    let open = false;
    ctx.beginPath();
    for (const p of pts) {
        if (p.u > upto) break;
        if (p.z > zmin) { if (!open) { ctx.moveTo(p.x, p.y); open = true; } else ctx.lineTo(p.x, p.y); } else open = false;
    }
    ctx.stroke();
}
function drawGlobe(ctx, e, cx, cy, R, lon0, lat0, o = {}) {
    const K = e.h;
    const ocean = o.ocean || ['#3b86e0', '#0c2c7e'], land = o.land || '#3dae72', glowCol = o.glow || '#78EBF9', night = o.night ?? 0.45;
    K.glow(ctx, cx, cy, R * 1.45, glowCol, o.glowA ?? 0.4);
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.clip();
    ctx.fillStyle = rad(ctx, cx - R * 0.35, cy - R * 0.4, R * 0.05, R * 1.35, [[0, ocean[0]], [1, ocean[1]]]);
    ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
    // graticule
    ctx.strokeStyle = 'rgba(255,255,255,0.07)'; ctx.lineWidth = 2;
    for (let la = -60; la <= 60; la += 30) { const pts = []; for (let lo = -180; lo <= 180; lo += 6) { const p = pscreen(la, lo, cx, cy, R, lon0, lat0); pts.push({ x: p.x, y: p.y, z: p.z, u: 0 }); } strokeVisible(ctx, pts); }
    for (let lo = -180; lo < 180; lo += 30) { const pts = []; for (let la = -90; la <= 90; la += 6) { const p = pscreen(la, lo, cx, cy, R, lon0, lat0); pts.push({ x: p.x, y: p.y, z: p.z, u: 0 }); } strokeVisible(ctx, pts); }
    // land
    for (const k of Object.keys(LAND)) {
        const poly = LAND[k]; let any = false;
        const pts = poly.map(([la, lo]) => {
            const v = pv(la, lo, lon0, lat0);
            if (v[2] > 0) any = true;
            if (v[2] >= 0) return [cx + R * v[0], cy - R * v[1]];
            const L = Math.hypot(v[0], v[1]) || 1;
            return [cx + (R * v[0]) / L, cy - (R * v[1]) / L];
        });
        if (!any) continue;
        shp(K, ctx, K.poly(pts), o.landFn ? o.landFn(k) : land, 6, 2, mixh(o.landFn ? o.landFn(k) : land, '#04122e', 0.5), mixh(o.landFn ? o.landFn(k) : land, '#ffffff', 0.45));
    }
    // day/night + specular shading
    ctx.fillStyle = rad(ctx, cx + R * 0.55, cy + R * 0.55, R * 0.25, R * 1.55, [[0, 'rgba(2,6,30,0)'], [0.55, `rgba(2,6,30,${night * 0.55})`], [1, `rgba(2,6,30,${night * 1.6})`]]);
    ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
    ctx.fillStyle = rad(ctx, cx - R * 0.45, cy - R * 0.5, 0, R * 0.55, [[0, 'rgba(255,255,255,0.22)'], [1, 'rgba(255,255,255,0)']]);
    ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
    if (o.inside) o.inside();
    ctx.restore();
    ctx.save(); ctx.strokeStyle = K.rgba(glowCol, 0.5); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(cx, cy, R + 1, 0, TAU); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(cx, cy, R - 3, Math.PI * 1.08, Math.PI * 1.42); ctx.stroke(); ctx.restore();
}

// =============================================================================
// S15 — Telescope eyepiece: Carrington's sunspot sketch + white-light flare
// =============================================================================
function s15(ctx, e) {
    const { h: K, lt, tt, W, H } = e;
    stage(ctx, e, '#0e0709', '#2a1410', '#0a0507', { stars: 0, count: 0 });
    const L = { x: 650, y: 570 }, R = 355;
    K.glow(ctx, L.x, L.y, 640, '#F59E0B', 0.2);
    K.glow(ctx, 1500, 500, 520, '#FFBC84', 0.1);
    const f1 = sp(K.prog(lt, 3.3, 3.95)), f2 = sp(K.prog(lt, 3.55, 4.2));
    const fade = 1 - 0.3 * K.prog(lt, 5.2, 7.2);
    const flashK = lt > 3.3 ? Math.exp(-(lt - 3.3) * 4.5) : 0;
    const sx = Math.sin(tt * 1.3) * 4 + (lt > 3.3 ? Math.sin(tt * 60) * 6 * flashK : 0), sy = Math.cos(tt * 1.1) * 3;
    // spots shared by lens + sketch
    const rs = gen(K, 1502), spots = [];
    for (let i = 0; i < 10; i++) spots.push({ ox: (rs() - 0.5) * 250 + (i < 3 ? 0 : 0), oy: (rs() - 0.5) * 120, r: i < 2 ? 22 + rs() * 12 : 6 + rs() * 16 });
    world(ctx, e, { x: sx, y: sy, zoom: 1 + 0.035 * K.prog(lt, 0, 7.35), rot: Math.sin(tt * 0.3) * 0.004 }, () => {
        // brass eyepiece body
        shp(K, ctx, K.ell(L.x, L.y, R + 48, R + 48), '#C98A2B', 14, 6, '#6b430d', '#ffe9a0');
        ctx.save(); ctx.translate(L.x, L.y); ctx.rotate(-tt * 0.03);
        for (let i = 0; i < 90; i++) { const a = (i / 90) * TAU; ctx.strokeStyle = i % 2 ? 'rgba(90,55,10,0.55)' : 'rgba(255,230,160,0.35)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(Math.cos(a) * (R + 14), Math.sin(a) * (R + 14)); ctx.lineTo(Math.cos(a) * (R + 42), Math.sin(a) * (R + 42)); ctx.stroke(); }
        ctx.restore();
        ctx.fillStyle = '#05020a'; ctx.beginPath(); ctx.arc(L.x, L.y, R + 6, 0, TAU); ctx.fill();
        // ---- lens interior
        ctx.save(); ctx.beginPath(); ctx.arc(L.x, L.y, R, 0, TAU); ctx.clip();
        const C0 = { x: L.x + Math.sin(tt * 0.25) * 14, y: L.y + Math.cos(tt * 0.2) * 10 }, sr = 335 * (1 + 0.03 * Math.sin(tt * 0.7));
        K.glow(ctx, C0.x, C0.y, sr * 1.5, '#FFB347', 0.55);
        ctx.fillStyle = rad(ctx, C0.x - sr * 0.15, C0.y - sr * 0.15, sr * 0.05, sr, [[0, '#FFF3B8'], [0.62, '#FFC548'], [0.92, '#F08A24'], [1, '#C85A14']]);
        ctx.beginPath(); ctx.arc(C0.x, C0.y, sr, 0, TAU); ctx.fill();
        const rg2 = gen(K, 1503);
        for (let i = 0; i < 110; i++) {
            const a = rg2() * TAU + tt * 0.02, d = Math.sqrt(rg2()) * sr * 0.95, w = 10 + rg2() * 26, hot = rg2() > 0.5;
            ctx.fillStyle = hot ? 'rgba(255,248,200,0.12)' : 'rgba(190,80,20,0.12)';
            ctx.beginPath(); ctx.ellipse(C0.x + Math.cos(a) * d, C0.y + Math.sin(a) * d, w, w * 0.7, a, 0, TAU); ctx.fill();
        }
        const Cs = { x: C0.x - 50, y: C0.y + 45 };
        spots.forEach((s, i) => {
            const x = Cs.x + s.ox, y = Cs.y + s.oy, pop = sp(K.prog(lt, 0.2 + i * 0.06, 0.9 + i * 0.06));
            ctx.fillStyle = rad(ctx, x, y, s.r * 0.3, s.r * 2.1, [[0, 'rgba(70,26,8,0.95)'], [0.5, 'rgba(140,58,18,0.85)'], [1, 'rgba(210,110,30,0)']]);
            ctx.beginPath(); ctx.ellipse(x, y, s.r * 2.1 * pop, s.r * 1.6 * pop, 0.3, 0, TAU); ctx.fill();
            ctx.fillStyle = '#1c0a04'; ctx.beginPath(); ctx.ellipse(x, y, s.r * pop, s.r * 0.75 * pop, 0.3, 0, TAU); ctx.fill();
        });
        // white-light flare patches
        const FP = [{ x: Cs.x - 70, y: Cs.y - 36, f: f1, rot: 0.35 }, { x: Cs.x + 82, y: Cs.y - 8, f: f2, rot: -0.25 }];
        for (const F of FP) {
            if (F.f <= 0.001) continue;
            const pul = 1 + 0.08 * Math.sin(tt * 14 + F.x);
            K.glow(ctx, F.x, F.y, 280 * F.f, '#FFFFFF', 0.85 * fade);
            ctx.fillStyle = rad(ctx, F.x, F.y, 0, 60 * F.f, [[0, '#FFFFFF'], [0.55, 'rgba(255,255,255,0.95)'], [1, 'rgba(255,240,170,0)']]);
            ctx.beginPath(); K.ell(F.x, F.y, 62 * F.f * pul, 26 * F.f * pul, F.rot)(ctx); ctx.fill();
            star4(ctx, K, F.x, F.y, 190 * F.f, '#FFFFFF', 0.95 * fade, tt * 0.25);
        }
        // eyepiece optics
        ctx.strokeStyle = 'rgba(0,0,0,0.28)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(L.x - R, L.y); ctx.lineTo(L.x + R, L.y); ctx.moveTo(L.x, L.y - R); ctx.lineTo(L.x, L.y + R); ctx.stroke();
        ctx.beginPath(); ctx.arc(L.x, L.y, 90, 0, TAU); ctx.stroke();
        ctx.fillStyle = rad(ctx, L.x, L.y, R * 0.6, R, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(10,2,0,0.75)']]); ctx.fillRect(L.x - R, L.y - R, R * 2, R * 2);
        if (flashK > 0.01) { ctx.fillStyle = `rgba(255,255,255,${0.75 * flashK})`; ctx.fillRect(L.x - R, L.y - R, R * 2, R * 2); }
        ctx.restore();
        ctx.strokeStyle = '#3a2208'; ctx.lineWidth = 14; ctx.beginPath(); ctx.arc(L.x, L.y, R + 4, 0, TAU); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(L.x, L.y, R - 26, Math.PI * 1.06, Math.PI * 1.4); ctx.stroke();

        // ---- sketch paper
        ctx.save(); ctx.translate(1490, 520 + Math.sin(tt * 0.9) * 6); ctx.rotate(-0.025 + Math.sin(tt * 0.5) * 0.008);
        const pk = sp(K.prog(lt, 0.3, 1.1)); ctx.scale(pk, pk);
        K.glow(ctx, 0, 20, 420, '#000000', 0.35);
        shp(K, ctx, K.rrect(-300, -350, 600, 700, 16), '#EAD7A8', 12, 4, '#b79a62', '#fff6d8');
        ctx.strokeStyle = 'rgba(122,90,42,0.12)'; ctx.lineWidth = 2;
        for (let i = 0; i < 17; i++) { ctx.beginPath(); ctx.moveTo(-270, -250 + i * 40); ctx.lineTo(270, -250 + i * 40); ctx.stroke(); }
        K.text(ctx, 'SOLAR DISC · 1 SEPT 1859', 0, -308, { size: 22, font: 'PoppinsB', fill: '#5a3a18' });
        const arcK = K.easeOut(K.prog(lt, 0.5, 2.2)), N = 90;
        ctx.strokeStyle = '#3a2412'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath();
        for (let i = 0; i <= N * arcK; i++) { const a = -Math.PI / 2 + (i / N) * TAU, rr = 225 * (1 + 0.012 * Math.sin(a * 7 + 1)); const px = Math.cos(a) * rr, py = -10 + Math.sin(a) * rr; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
        ctx.stroke();
        const sc = 0.62, so = { x: -30, y: 34 };
        spots.forEach((s, i) => {
            const x = so.x + s.ox * sc, y = so.y + s.oy * sc, pop = sp(K.prog(lt, 1.2 + i * 0.17, 1.9 + i * 0.17)), rr = s.r * sc;
            if (pop <= 0) return;
            ctx.fillStyle = 'rgba(58,36,18,0.22)'; ctx.beginPath(); ctx.ellipse(x, y, rr * 2.1 * pop, rr * 1.6 * pop, 0.3, 0, TAU); ctx.fill();
            ctx.strokeStyle = 'rgba(58,36,18,0.55)'; ctx.lineWidth = 1.6;
            for (let h2 = -3; h2 <= 3; h2++) { ctx.beginPath(); ctx.moveTo(x + h2 * rr * 0.5 - rr, y + rr * 1.2 * pop); ctx.lineTo(x + h2 * rr * 0.5 + rr, y - rr * 1.2 * pop); ctx.stroke(); }
            ctx.fillStyle = '#2a170a'; ctx.beginPath(); ctx.ellipse(x, y, rr * pop, rr * 0.75 * pop, 0.3, 0, TAU); ctx.fill();
        });
        const marks = [{ x: so.x - 70 * sc, y: so.y - 36 * sc, f: f1, l: 'A', dx: -58, dy: -60 }, { x: so.x + 82 * sc, y: so.y - 8 * sc, f: f2, l: 'B', dx: 62, dy: -64 }];
        for (const m of marks) {
            if (m.f <= 0.01) continue;
            star4(ctx, K, m.x, m.y, 60 * m.f, '#FFF3A0', 0.95, tt * 0.3);
            ctx.strokeStyle = '#7a1a14'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(m.x + m.dx * 0.25, m.y + m.dy * 0.25); ctx.lineTo(m.x + m.dx * 0.8, m.y + m.dy * 0.8); ctx.stroke();
            K.text(ctx, m.l, m.x + m.dx, m.y + m.dy - 8, { size: 40, font: 'PoppinsB', fill: '#7a1a14', a: cl(m.f) });
        }
        K.text(ctx, 'two patches of white light!', 0, 285, { size: 26, font: 'PoppinsM', fill: '#7a1a14', a: K.sm(K.prog(lt, 4.0, 4.7)) });
        ctx.restore();
    });
    if (flashK > 0.01) { ctx.fillStyle = `rgba(255,248,225,${0.3 * flashK})`; ctx.fillRect(0, 0, W, H); }
    motes(ctx, e, 1504, 36, '#FFD9A0', { vx: 10, vy: -12, size: 2.2, amax: 0.6 });
    tag(ctx, e, 'THROUGH THE EYEPIECE', 96, 100, 0.3, '#FFD349');
    K.pill(ctx, 'RICHARD HODGSON SEES THE SAME FLASH', 1490, 118, { size: 22, padX: 26, padY: 11, bg: 'rgba(11,16,32,0.85)', border: '#FFFFFF', fill: '#F8FAFC', a: cl(K.sm(K.prog(lt, 5.1, 5.8))) });
    K.pill(ctx, '~11:18 AM · SEPT 1, 1859', 1490, 948, { size: 24, padX: 28, padY: 12, bg: 'rgba(61,22,98,0.75)', border: '#FFD349', fill: '#FFD349', a: cl(K.sm(K.prog(lt, 1.0, 1.7))) });
    K.text(ctx, 'Suddenly — two blinding patches of white light', 650, 1000 - 12, { size: 24, font: 'PoppinsM', fill: '#FFE9B0', a: K.sm(K.prog(lt, 3.4, 4.1)) });
}

// =============================================================================
// S16 — Comparison race: normal CME (2-4 days) vs Carrington CME (17.6 hours)
// =============================================================================
function s16(ctx, e) {
    const { h: K, lt, tt, W, H } = e;
    stage(ctx, e, '#0B1020', '#1a2056', '#3D1662', { seed: 16, drift: -10 });
    const hc = 24 * K.prog(lt, 0.9, 6.0), pos1 = hc / 72, pos2 = Math.min(1, hc / 17.6);
    const tArr = 0.9 + 5.1 * (17.6 / 24), X0 = 320, X1 = 1630, EX = 1730;
    const lanes = [
        { y: 380, pos: pos1, col: '#78EBF9', name: 'NORMAL CME', badge: '2–4 DAYS', t0: 0.3, tail: 70 },
        { y: 680, pos: pos2, col: '#FF5770', name: 'CARRINGTON CME', badge: '17.6 HOURS', t0: 0.8, tail: 330 * (1 - K.sm(K.prog(lt, tArr, tArr + 0.6))) },
    ];
    world(ctx, e, { x: Math.sin(tt * 0.3) * 12, y: Math.cos(tt * 0.25) * 6, zoom: 1.0 + 0.025 * K.prog(lt, 0, 7.35), rot: 0 }, () => {
        K.glow(ctx, 300, 200, 520, '#364085', 0.35); K.glow(ctx, 1600, 900, 560, '#ED278F', 0.12);
        K.drawOrbit(ctx, 960, 540, 820, 300, '#78EBF9', 0.07, 2, [8, 16]);
        lanes.forEach((ln, li) => {
            const y = ln.y, bx = X0 + (X1 - X0) * ln.pos, wid = bx - X0, k = sp(K.prog(lt, ln.t0, ln.t0 + 0.8));
            ctx.save(); ctx.globalAlpha = cl(k);
            K.drawSun(ctx, 190, y, 50 * (1 + 0.02 * Math.sin(tt * 3 + li)), tt, 0.9 + 0.5 * e.wp);
            // track
            ctx.fillStyle = 'rgba(255,255,255,0.07)'; ctx.beginPath(); K.rrect(X0, y - 15, X1 - X0, 30, 15)(ctx); ctx.fill();
            ctx.strokeStyle = K.rgba(ln.col, 0.35); ctx.lineWidth = 2.5; ctx.stroke();
            for (let t2 = 0; t2 <= 12; t2++) { const x = X0 + ((X1 - X0) * t2) / 12; ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y + 24); ctx.lineTo(x, y + 34); ctx.stroke(); }
            if (wid > 6) {
                ctx.fillStyle = lin(ctx, X0, 0, bx, 0, [[0, K.rgba(ln.col, 0.2)], [1, K.rgba(ln.col, 0.95)]]);
                ctx.beginPath(); K.rrect(X0, y - 15, wid, 30, 15)(ctx); ctx.fill();
                K.drawBezierFlow(ctx, 230, y, X0 + 160, y - 60, Math.max(X0 + 40, bx - 160), y + 60, bx, y, tt, ln.col, 9, 4, li ? 0.9 : 0.35);
            }
            // sun -> track feeder
            ctx.strokeStyle = K.rgba(ln.col, 0.5); ctx.lineWidth = 5; ctx.setLineDash([10, 12]); ctx.lineDashOffset = -tt * 40;
            ctx.beginPath(); ctx.moveTo(245, y); ctx.lineTo(X0, y); ctx.stroke(); ctx.setLineDash([]);
            // comet tail + plasma bubble
            const br = 36 + 4 * Math.sin(tt * 4 + li);
            if (ln.tail > 4) {
                ctx.fillStyle = lin(ctx, bx, y, bx - ln.tail, y, [[0, K.rgba(ln.col, 0.55)], [1, K.rgba(ln.col, 0)]]);
                ctx.beginPath(); ctx.moveTo(bx, y - br * 0.95); ctx.lineTo(bx - ln.tail, y - 6); ctx.lineTo(bx - ln.tail, y + 6); ctx.lineTo(bx, y + br * 0.95); ctx.closePath(); ctx.fill();
            }
            K.glow(ctx, bx, y, br * 3.4, li ? '#FFD349' : ln.col, 0.55 + 0.2 * Math.sin(tt * 6));
            shp(K, ctx, K.ell(bx, y, br * 1.08, br, 0), li ? '#FF5770' : '#38BDF8', 9, 4, li ? '#9c1c3c' : '#1b5c9c', li ? '#ffd0a0' : '#c8f6ff');
            ctx.fillStyle = K.rgba(li ? '#FFD349' : '#F2FFFA', 0.9); ctx.beginPath(); ctx.arc(bx - br * 0.28, y - br * 0.28, br * 0.22, 0, TAU); ctx.fill();
            // earth + shield
            const impact = li === 1 && lt > tArr ? K.prog(lt, tArr, tArr + 1.2) : 0;
            const shake = li === 1 && lt > tArr ? Math.sin(tt * 50) * 3 * Math.exp(-(lt - tArr) * 3) : 0;
            K.drawEarth(ctx, EX + shake, y, 56, tt, { darkRatio: 0.4, aurora: li && lt > tArr ? 1 : 0 });
            ctx.strokeStyle = K.rgba('#78EBF9', 0.35 + (li ? 0.5 * Math.exp(-(lt - tArr) * 1.2) * (lt > tArr ? 1 : 0) : 0)); ctx.lineWidth = 4;
            ctx.beginPath(); ctx.arc(EX, y, 96 + 4 * Math.sin(tt * 3), Math.PI * 0.62, Math.PI * 1.38); ctx.stroke();
            K.text(ctx, 'SUN', 190, y + 86, { size: 20, font: 'PoppinsR', fill: '#F8FAFC', a: 0.65 });
            K.text(ctx, 'EARTH', EX, y + 98, { size: 20, font: 'PoppinsR', fill: '#F8FAFC', a: 0.65 });
            ctx.restore();
            if (li === 1) { ringBurst(ctx, e, EX, y, tArr, '#FF5770', 260, 10, 1.3); ringBurst(ctx, e, EX, y, tArr + 0.25, '#FFD349', 200, 6, 1.1); }
        });
    });
    // labels
    lanes.forEach((ln, li) => {
        const k = sp(K.prog(lt, ln.t0 + 0.2, ln.t0 + 1.0)), y = ln.y - 84;
        if (k <= 0.01) return;
        const wName = K.measure(ctx, ln.name, 36, 'PoppinsB');
        K.text(ctx, ln.name, X0, y, { size: 36, font: 'PoppinsB', align: 'left', fill: '#F8FAFC', a: cl(k) });
        const pulse = li === 1 && lt > tArr ? 1 + 0.18 * Math.exp(-(lt - tArr) * 2.2) * Math.cos((lt - tArr) * 12) + 0.08 : 1;
        const bw = K.measure(ctx, ln.badge, 30, 'PoppinsB') + 60, bxp = X0 + wName + 34 + bw / 2;
        ctx.save(); ctx.translate(bxp, y); ctx.scale(pulse * cl(k), pulse * cl(k));
        K.pill(ctx, ln.badge, 0, 0, { size: 30, padX: 30, padY: 12, bg: K.rgba(ln.col, 0.2), border: ln.col, fill: li && lt > tArr ? '#FFD349' : ln.col });
        ctx.restore();
    });
    const b2 = X0 + (X1 - X0) * lanes[1].pos, b1 = X0 + (X1 - X0) * lanes[0].pos;
    K.pill(ctx, '1 BILLION TONS OF PLASMA', cl(b2, 560, 1480), lanes[1].y + 78, { size: 20, padX: 20, padY: 9, bg: 'rgba(11,16,32,0.8)', border: '#FFD349', fill: '#FFD349', a: K.sm(K.prog(lt, 1.8, 2.4)) * (1 - K.sm(K.prog(lt, tArr - 0.9, tArr - 0.3))) });
    K.pill(ctx, '2+ DAYS STILL TO GO', cl(b1, 560, 1480), lanes[0].y + 78, { size: 20, padX: 20, padY: 9, bg: 'rgba(11,16,32,0.8)', border: '#78EBF9', fill: '#78EBF9', a: K.sm(K.prog(lt, tArr + 0.4, tArr + 1.1)) });
    K.text(ctx, 'SAME DISTANCE · 150 MILLION KM', 960, 530, { size: 22, font: 'PoppinsR', fill: '#F8FAFC', a: 0.55 });
    // clock gauge
    const gy = 925;
    K.ringGauge(ctx, 960, gy, 54, hc, { max: 24, col: lt > tArr ? '#FF5770' : '#FFD349', bg: 'rgba(255,255,255,0.12)', lw: 13, label: '' });
    K.text(ctx, hc.toFixed(1) + 'h', 960, gy + 1, { size: 24, font: 'PoppinsB', fill: '#F8FAFC' });
    K.text(ctx, 'ELAPSED SINCE THE FLARE', 880, gy, { size: 22, font: 'PoppinsM', align: 'right', fill: '#C692C6' });
    K.text(ctx, lt > tArr ? 'IMPACT AT 17.6 HOURS' : 'CARRINGTON CME IN TRANSIT', 1045, gy, { size: 26, font: 'PoppinsB', align: 'left', fill: lt > tArr ? '#FF5770' : '#FFD349' });
    tag(ctx, e, 'THE RACE TO EARTH', 96, 100, 0.3, '#FFD349');
    void H; void W;
}

// =============================================================================
// S17 — Earth engulfed by magenta / cyan / emerald aurora curtains rolling south
// =============================================================================
function curtains(ctx, e, E, R, lat0, front) {
    const { h: K, tt } = e;
    const bands = [{ dl: 0, col: '#ED278F', w: 1.0 }, { dl: 8, col: '#10B981', w: 1.15 }, { dl: -7, col: '#38BDF8', w: 0.9 }, { dl: 15, col: '#56FFE8', w: 0.7 }];
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    bands.forEach((b, bi) => {
        const lat = cl(lat0 + b.dl, 6, 86);
        for (let i = 0; i < 72; i++) {
            const lon = -90 + (180 * i) / 71;
            const wob = Math.sin(lon * 0.06 + tt * 1.1 + bi * 2) * 5 + Math.sin(lon * 0.15 - tt * 0.8) * 2;
            const v = pv(lat + wob, lon, 0, 18);
            if ((v[2] >= 0) !== front || v[2] < -0.3) continue;
            const len = Math.hypot(v[0], v[1]) || 1e-3, d = [v[0] / Math.max(len, 0.25), -v[1] / Math.max(len, 0.25)];
            const bxp = E.x + R * v[0], byp = E.y - R * v[1];
            const hgt = (80 + 85 * (0.5 + 0.5 * Math.sin(lon * 0.12 + tt * 1.7 + bi * 1.3)) + 35 * Math.sin(lon * 0.31 - tt * 2.6)) * b.w * (0.3 + 0.7 * len);
            const vis = cl((v[2] + 0.3) / 0.45) * (0.55 + 0.45 * Math.sin(lon * 0.2 + tt * 2.2 + bi)) * 0.8;
            const tx = bxp + d[0] * hgt, ty = byp + d[1] * hgt;
            ctx.strokeStyle = lin(ctx, bxp, byp, tx, ty, [[0, K.rgba(b.col, 0)], [0.1, K.rgba(b.col, 0.95 * vis)], [0.5, K.rgba(b.col, 0.35 * vis)], [1, K.rgba(b.col, 0)]]);
            ctx.lineWidth = 13 + 3 * Math.sin(i + bi);
            ctx.beginPath(); ctx.moveTo(bxp, byp); ctx.lineTo(tx, ty); ctx.stroke();
        }
    });
    ctx.restore();
}
function s17(ctx, e) {
    const { h: K, lt, tt, W, H } = e;
    stage(ctx, e, '#050818', '#0f1550', '#2a0f55', { seed: 17, drift: 4 });
    const kk = K.easeInOut(K.prog(lt, 0.8, 6.4)), lat0 = lp(76, 26, kk);
    const E = { x: 1010, y: 610 }, R = 315 * (1 + 0.04 * K.prog(lt, 0, 7.35));
    world(ctx, e, { x: Math.sin(tt * 0.35) * 12, y: Math.cos(tt * 0.28) * 8, zoom: 1.0 + 0.03 * K.prog(lt, 0, 7.35), rot: 0 }, () => {
        K.glow(ctx, E.x, E.y - 100, 620, mixh('#ED278F', '#10B981', K.sm(kk)), 0.18 + 0.25 * kk);
        // solar wind
        const wk = 0.35 + 0.65 * K.sm(K.prog(lt, 0.2, 1.2));
        K.drawBezierFlow(ctx, -80, 380, 420, 380, 700, 140, 1750, 190, tt, '#FFD349', 12, 5, 0.18);
        K.drawBezierFlow(ctx, -80, 520, 420, 560, 650, 960, 1750, 940, tt, '#FF5770', 12, 5, 0.2);
        K.drawBezierFlow(ctx, -80, 450, 300, 450, 450, E.y - 40, E.x - R - 90, E.y - 20, tt, '#FFBC84', 16, 6, 0.3);
        K.drawBezierFlow(ctx, -80, 330, 300, 330, 520, E.y - 140, E.x - R - 80, E.y - 110, tt, '#FFD349', 10, 4.5, 0.25);
        // bow shock + dipole field lines
        ctx.save(); ctx.strokeStyle = K.rgba('#78EBF9', 0.55 * wk); ctx.lineWidth = 5; ctx.setLineDash([22, 16]); ctx.lineDashOffset = -tt * 50;
        ctx.beginPath(); ctx.ellipse(E.x + 60, E.y, 470 + 8 * Math.sin(tt * 2), 420 + 5 * Math.sin(tt * 2.3), 0, Math.PI * 0.5, Math.PI * 1.5); ctx.stroke(); ctx.restore();
        for (const Lm of [1.5, 2.0, 2.7]) for (const sgn of [-1, 1]) {
            ctx.strokeStyle = K.rgba('#78EBF9', 0.28); ctx.lineWidth = 2.5; ctx.setLineDash([6, 10]); ctx.lineDashOffset = -tt * 20 * sgn;
            ctx.beginPath();
            for (let a = -80; a <= 80; a += 4) { const ph = a * DEG, r = Lm * R * Math.cos(ph) * Math.cos(ph) * (sgn < 0 ? 0.72 : 1.2); const px = E.x + sgn * r * Math.cos(ph), py = E.y - r * Math.sin(ph); a === -80 ? ctx.moveTo(px, py) : ctx.lineTo(px, py); }
            ctx.stroke(); ctx.setLineDash([]);
        }
        curtains(ctx, e, E, R, lat0, false);
        K.drawEarth(ctx, E.x, E.y, R, tt, { darkRatio: lp(0.45, 0.05, kk), aurora: 1 });
        // atmosphere rim + aurora wash on the planet's night side
        K.drawOrbit(ctx, E.x, E.y, R + 2, R + 2, '#78EBF9', 0.5, 4);
        ctx.save(); ctx.beginPath(); ctx.arc(E.x, E.y, R, 0, TAU); ctx.clip();
        ctx.fillStyle = rad(ctx, E.x - 40, E.y - R * 0.8, 10, R * 1.1, [[0, K.rgba('#ED278F', 0.35 * kk + 0.1)], [1, K.rgba('#10B981', 0)]]); ctx.fillRect(E.x - R, E.y - R, R * 2, R * 2);
        ctx.restore();
        curtains(ctx, e, E, R, lat0, true);
        ringBurst(ctx, e, E.x - R - 40, E.y - 20, 0.9, '#FFD349', 200, 8, 1.1);
    });
    motes(ctx, e, 1701, 44, '#78EBF9', { vx: 26, vy: -6, size: 2.4, amax: 0.75 });
    // latitude meter
    const mx = 1730, my0 = 300, my1 = 880, lat = lat0, ky = lp(my0, my1, (80 - lat) / 60);
    const mk = K.sm(K.prog(lt, 1.0, 1.8));
    ctx.save(); ctx.globalAlpha *= mk;
    K.text(ctx, 'AURORA LATITUDE', mx - 4, 262, { size: 20, font: 'PoppinsB', fill: '#C692C6' });
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(mx, my0); ctx.lineTo(mx, my1); ctx.stroke();
    ctx.strokeStyle = lin(ctx, 0, my0, 0, my1, [[0, '#ED278F'], [0.5, '#10B981'], [1, '#38BDF8']]); ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(mx, my0); ctx.lineTo(mx, ky); ctx.stroke();
    for (let la = 80; la >= 20; la -= 10) { const y = lp(my0, my1, (80 - la) / 60); ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(mx - 12, y); ctx.lineTo(mx, y); ctx.stroke(); K.text(ctx, la + '°', mx - 20, y, { size: 18, font: 'PoppinsR', align: 'right', fill: '#F8FAFC', a: 0.7 }); }
    K.glow(ctx, mx, ky, 50, '#FFD349', 0.6);
    K.pill(ctx, Math.round(lat) + '° N', mx + 4, ky, { size: 22, padX: 16, padY: 8, bg: 'rgba(11,16,32,0.9)', border: '#FFD349', fill: '#FFD349' });
    ctx.restore();
    tag(ctx, e, 'NIGHT VANISHED', 96, 100, 0.3, '#ED278F');
    K.pill(ctx, 'MAGNETIC SHIELD', 330, 770, { size: 22, padX: 22, padY: 10, bg: 'rgba(11,16,32,0.85)', border: '#78EBF9', fill: '#78EBF9', a: K.sm(K.prog(lt, 1.2, 1.9)) });
    K.pill(ctx, 'CME PLASMA', 330, 300, { size: 22, padX: 22, padY: 10, bg: 'rgba(11,16,32,0.85)', border: '#FFD349', fill: '#FFD349', a: K.sm(K.prog(lt, 0.5, 1.2)) });
    caption(ctx, e, 'Night vanished.', 'Brilliant auroras rolled toward the tropics', 2.4, { x: 96, y: 920, col: '#78EBF9', s1: 52 });
    void W; void H;
}

// =============================================================================
// S18 — Globe pins light up sequentially: CARIBBEAN, HAWAII, MEXICO
// =============================================================================
function s18(ctx, e) {
    const { h: K, lt, tt, W, H } = e;
    stage(ctx, e, '#050818', '#10164f', '#2b0f58', { seed: 18, drift: -5 });
    const G = { x: 1000, y: 560 }, R = 350 * (1 + 0.04 * K.prog(lt, 0, 7.35));
    const lon0 = -102 + Math.sin(tt * 0.25) * 5 + lt * 0.4, lat0 = 18;
    const pins = [
        { n: 'CARIBBEAN', la: 18, lo: -72, col: '#ED278F', t0: 1.2, off: [260, -170] },
        { n: 'HAWAII', la: 20.5, lo: -157, col: '#56FFE8', t0: 3.2, off: [-300, -190] },
        { n: 'MEXICO', la: 23, lo: -102, col: '#38BDF8', t0: 5.1, off: [-190, 270] },
    ];
    world(ctx, e, { x: Math.sin(tt * 0.3) * 10, y: Math.cos(tt * 0.25) * 6, zoom: 1.0 + 0.04 * K.prog(lt, 0, 7.35), rot: 0 }, () => {
        K.drawOrbit(ctx, G.x, G.y, 620, 140, '#78EBF9', 0.18, 2, [10, 14]);
        K.drawOrbit(ctx, G.x, G.y, 520, 380, '#C692C6', 0.1, 2, [4, 14]);
        const sa = tt * 0.5; K.glow(ctx, G.x + Math.cos(sa) * 620, G.y + Math.sin(sa) * 140, 26, '#FFD349', 0.7);
        shp(K, ctx, K.ell(G.x + Math.cos(sa) * 620, G.y + Math.sin(sa) * 140, 9, 9), '#F8FAFC', 2, 1);
        drawGlobe(ctx, e, G.x, G.y, R, lon0, lat0, {
            night: 0.35, glow: '#ED278F', glowA: 0.3,
            inside: () => {
                // tropic of cancer
                const pts = []; for (let lo = -180; lo <= 180; lo += 4) { const p = pscreen(23.4, lo, G.x, G.y, R, lon0, lat0); pts.push({ x: p.x, y: p.y, z: p.z, u: 0 }); }
                ctx.strokeStyle = 'rgba(255,211,73,0.65)'; ctx.lineWidth = 3; ctx.setLineDash([12, 10]); ctx.lineDashOffset = -tt * 20; strokeVisible(ctx, pts); ctx.setLineDash([]);
                // aurora wash from the north, deepening as pins appear
                ctx.globalCompositeOperation = 'lighter';
                const wash = 0.35 + 0.1 * Math.sin(tt * 1.4);
                ctx.fillStyle = rad(ctx, G.x - 40, G.y - R * 1.05, 20, R * 1.2, [[0, K.rgba('#ED278F', wash)], [0.5, K.rgba('#10B981', wash * 0.4)], [1, K.rgba('#10B981', 0)]]); ctx.fillRect(G.x - R, G.y - R, R * 2, R * 2);
                for (const p of pins) { const q = pscreen(p.la, p.lo, G.x, G.y, R, lon0, lat0); const k = sp(K.prog(lt, p.t0, p.t0 + 0.9)); if (q.z > 0 && k > 0) K.glow(ctx, q.x, q.y, 190 * k, p.col, 0.6 * cl(k) * (0.8 + 0.2 * Math.sin(tt * 4))); }
                ctx.globalCompositeOperation = 'source-over';
            },
        });
        for (const p of pins) {
            const q = pscreen(p.la, p.lo, G.x, G.y, R, lon0, lat0), k = sp(K.prog(lt, p.t0, p.t0 + 0.8));
            if (q.z <= 0.05 || k <= 0) continue;
            for (let r2 = 0; r2 < 3; r2++) { const f = ((tt * 0.7 + r2 / 3) % 1); ctx.strokeStyle = K.rgba(p.col, (1 - f) * 0.8 * cl(k)); ctx.lineWidth = 4 * (1 - f) + 1; ctx.beginPath(); ctx.arc(q.x, q.y, 10 + f * 70, 0, TAU); ctx.stroke(); }
            ringBurst(ctx, e, q.x, q.y, p.t0, p.col, 160, 8, 0.9);
            // pin (teardrop)
            const ph = 34 * k, by = q.y - Math.abs(Math.sin(tt * 3 + p.la)) * 4;
            shp(K, ctx, K.poly([[q.x, by], [q.x - 13 * k, by - ph * 0.7], [q.x - 8 * k, by - ph * 1.05], [q.x + 8 * k, by - ph * 1.05], [q.x + 13 * k, by - ph * 0.7]]), p.col, 4, 2);
            shp(K, ctx, K.ell(q.x, by - ph * 0.9, 13 * k, 13 * k), p.col, 4, 2);
            ctx.fillStyle = '#F8FAFC'; ctx.beginPath(); ctx.arc(q.x, by - ph * 0.9, 5 * k, 0, TAU); ctx.fill();
        }
    });
    // labels + leader lines (screen space; follow projected pin loosely)
    const zoomK = 1.0 + 0.04 * K.prog(lt, 0, 7.35);
    for (const p of pins) {
        const q = pscreen(p.la, p.lo, G.x, G.y, R, lon0, lat0), k = sp(K.prog(lt, p.t0 + 0.2, p.t0 + 1.0));
        if (k <= 0.01) continue;
        const px = 960 + (q.x - 960) * zoomK, py = 540 + (q.y - 540) * zoomK - 20;
        const lx = cl(px + p.off[0], 260, 1660), ly = cl(py + p.off[1], 200, 940);
        ctx.save(); ctx.globalAlpha = cl(k); ctx.strokeStyle = K.rgba(p.col, 0.8); ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + (lx - px) * cl(k), py + (ly - py) * cl(k)); ctx.stroke(); ctx.restore();
        ctx.save(); ctx.translate(lx, ly); ctx.scale(cl(k, 0, 1.15), cl(k, 0, 1.15));
        K.pill(ctx, p.n, 0, 0, { size: 30, padX: 30, padY: 14, bg: 'rgba(11,16,32,0.88)', border: p.col, fill: p.col, a: cl(k) });
        ctx.restore();
    }
    motes(ctx, e, 1801, 40, '#F2FFFA', { vx: -14, vy: -8, size: 2.2, amax: 0.6 });
    tag(ctx, e, 'SEPT 1–2, 1859 · SKIES ABLAZE', 96, 100, 0.3, '#56FFE8');
    caption(ctx, e, 'Auroras rolled all the way south', 'Caribbean · Hawaii · Mexico — far from the poles', 0.6, { x: 96, y: 930, col: '#F2FFFA', s1: 42 });
    void W; void H;
}

// =============================================================================
// shared: aurora ribbons, lightning bolt, humming copper wire, ridge sampling
// =============================================================================
function auroraSky(ctx, e, { y = 260, amp = 70, a = 0.5, h = 260, cols = ['#ED278F', '#10B981', '#38BDF8'], xs = 22 } = {}) {
    const { h: K, tt, W } = e;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'butt';
    cols.forEach((col, bi) => {
        for (let x = -20; x <= W + 20; x += xs) {
            const base = y + bi * 46 + amp * Math.sin(x * 0.0034 + tt * (0.5 + bi * 0.1) + bi * 2) + amp * 0.4 * Math.sin(x * 0.011 - tt * 0.9);
            const hh = h * (0.6 + 0.4 * Math.sin(x * 0.006 + tt * 0.7 + bi));
            const vis = (0.6 + 0.4 * Math.sin(x * 0.01 + tt * 1.5 + bi * 3)) * a;
            ctx.strokeStyle = lin(ctx, x, base - hh, x, base, [[0, K.rgba(col, 0)], [0.65, K.rgba(col, 0.5 * vis)], [0.93, K.rgba(col, vis)], [1, K.rgba(col, 0)]]);
            ctx.lineWidth = xs + 4;
            ctx.beginPath(); ctx.moveTo(x, base - hh); ctx.lineTo(x, base); ctx.stroke();
        }
    });
    ctx.restore();
}
function bolt(ctx, e, x0, y0, x1, y1, seed, col, w = 4, jag = 22) {
    const K = e.h, r = gen(K, seed), n = 9, pts = [];
    for (let i = 0; i <= n; i++) { const u = i / n, j = i && i < n ? 1 : 0; pts.push([lp(x0, x1, u) + (r() - 0.5) * jag * 2 * j, lp(y0, y1, u) + (r() - 0.5) * jag * 2 * j]); }
    ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    const pass = (lw, c, a) => { ctx.strokeStyle = K.rgba(c, a); ctx.lineWidth = lw; ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke(); };
    pass(w * 5, col, 0.16); pass(w * 2.2, col, 0.55); pass(w * 0.8, '#FFFFFF', 0.95);
    ctx.restore();
}
function humWire(ctx, e, p0, p1, p2, p3, { w = 8, amp = 3, k = 3, om = 16, phase = 0 } = {}) {
    const K = e.h, { tt } = e, pts = [], N = 48;
    for (let i = 0; i <= N; i++) {
        const u = i / N, x = bez(p0[0], p1[0], p2[0], p3[0], u), y = bez(p0[1], p1[1], p2[1], p3[1], u);
        const dx = bez(p1[0] - p0[0], p2[0] - p1[0], p3[0] - p2[0], p3[0] - p2[0], u) || 1, dy = bez(p1[1] - p0[1], p2[1] - p1[1], p3[1] - p2[1], p3[1] - p2[1], u);
        const L = Math.hypot(dx, dy) || 1, d = amp * Math.sin(u * Math.PI * k + tt * om + phase) * Math.sin(u * Math.PI);
        pts.push([x - (dy / L) * d, y + (dx / L) * d]);
    }
    const stroke = (ox, oy, lw, col, a = 1) => { ctx.strokeStyle = K.rgba(col, a); ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0] + ox, p[1] + oy) : ctx.moveTo(p[0] + ox, p[1] + oy))); ctx.stroke(); };
    stroke(2, 3, w + 2, '#4a2208', 0.9); stroke(0, 0, w, '#C87533'); stroke(-w * 0.18, -w * 0.22, Math.max(1.5, w * 0.3), '#FFC48A', 0.85);
    return pts;
}
const ridgeY = (K, x, y0, amp, scale, seed, scroll) => y0 - amp * (vnoise(K, (x + scroll) * scale, seed) * 0.65 + vnoise(K, (x + scroll) * scale * 2.3, seed + 7) * 0.35);

function flame(ctx, e, x, y, s, seed) {
    const K = e.h, { tt } = e;
    K.glow(ctx, x, y - 20 * s, 130 * s, '#FFA040', 0.55 + 0.1 * Math.sin(tt * 11 + seed));
    const L = [['#FF5770', 1.0, 0], ['#FFA03A', 0.78, 0.5], ['#FFE27A', 0.5, 1]];
    for (const [c, k, o] of L) {
        const fl = 1 + 0.14 * Math.sin(tt * 13 + seed + o * 3), sw = Math.sin(tt * 9 + seed + o) * 5 * s, hgt = 70 * s * k * fl, wd = 24 * s * k;
        ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x - wd, y); ctx.quadraticCurveTo(x - wd * 1.1, y - hgt * 0.5, x + sw, y - hgt); ctx.quadraticCurveTo(x + wd * 1.1, y - hgt * 0.5, x + wd, y); ctx.closePath(); ctx.fill();
    }
}

// =============================================================================
// S19 — Rocky Mountains: miners' tents glow under a false sunrise at 1:00 AM
// =============================================================================
function s19(ctx, e) {
    const { h: K, lt, tt, W, H } = e;
    const dawn = K.sm(K.prog(lt, 0.3, 5.5));
    stage(ctx, e, '#04061a', mixh('#1a1250', '#3a1a6a', dawn), mixh('#8a3a30', '#ff7a30', dawn), { stars: 0.9 - 0.4 * dawn, seed: 19, drift: 2 });
    const clk = lp(30, 60, K.prog(lt, 0.5, 5.8));
    world(ctx, e, { x: -lt * 8, y: -lt * 1.5, zoom: 1.045 + 0.05 * K.prog(lt, 0, 7.35), rot: 0 }, () => {
        auroraSky(ctx, e, { y: 250, amp: 80, a: 0.55, h: 280 });
        // false sunrise glow
        const gx = 1060 + Math.sin(tt * 0.3) * 20;
        K.glow(ctx, gx, 700, 980, '#FF7A30', 0.4 + 0.3 * dawn);
        K.glow(ctx, gx, 700, 520, '#FFD349', 0.28 + 0.25 * dawn + 0.08 * e.wp);
        rays(ctx, e, gx, 720, '#FFBC84', 14, 900, 0.03, 0.12 + 0.1 * dawn, 0.035);
        // ridges (parallax) + haze
        const L = [
            { y0: 700, amp: 190, sc: 0.0032, seed: 21, off: 5, base: '#5a2f68', dark: '#3a1d55', lite: '#ffb070' },
            { y0: 790, amp: 150, sc: 0.0042, seed: 22, off: 3, base: '#32205e', dark: '#1d1140', lite: '#e8885a' },
        ];
        L.forEach((l, i) => {
            ctx.save(); ctx.translate(lt * l.off, 0);
            shp(K, ctx, K.poly(ridgePts(K, W, l.y0, l.amp, l.sc, l.seed, 0)), l.base, 10, 4, l.dark, l.lite);
            ctx.restore();
            ctx.fillStyle = lin(ctx, 0, l.y0 - 40, 0, l.y0 + 120, [[0, 'rgba(255,140,60,0)'], [1, K.rgba('#FF8A3A', 0.22 + 0.15 * dawn)]]); ctx.fillRect(-100, l.y0 - 40, W + 200, 200);
        });
        shp(K, ctx, K.poly(ridgePts(K, W, 905, 105, 0.0042, 23, 0)), '#170f33', 10, 4, '#080418', '#e07a4a');
        // camp
        const ry = (x) => ridgeY(K, x, 905, 105, 0.0042, 23, 0) + 4;
        const tents = [[430, 1.15], [640, 0.85], [1310, 1.0], [1520, 1.2], [1730, 0.8]];
        tents.forEach(([x, s], i) => {
            const y = ry(x), w = 78 * s, hh = 100 * s, fl = 0.7 + 0.3 * Math.sin(tt * 7 + i * 2) * Math.sin(tt * 2.3 + i);
            K.glow(ctx, x, y - 20 * s, 150 * s, '#FFA040', 0.28 * (0.7 + 0.3 * dawn));
            shp(K, ctx, K.poly([[x - w, y], [x, y - hh], [x + w, y]]), '#b47a45', 10 * s, 4, '#5a3320', '#ffd9a0');
            shp(K, ctx, K.poly([[x - w * 0.3, y], [x, y - hh * 0.72], [x + w * 0.3, y]]), mixh('#7a3a14', '#FFD349', fl), 3, 2);
            ctx.strokeStyle = '#3a2418'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, y - hh); ctx.lineTo(x, y - hh - 30 * s); ctx.stroke();
            const wv = Math.sin(tt * 5 + i) * 4;
            ctx.fillStyle = '#ED278F'; ctx.beginPath(); ctx.moveTo(x, y - hh - 30 * s); ctx.lineTo(x + 26 * s, y - hh - 24 * s + wv); ctx.lineTo(x, y - hh - 16 * s); ctx.closePath(); ctx.fill();
        });
        // campfire, pot, steam, miners
        const fx = 960, fy = ry(960);
        flame(ctx, e, fx, fy, 1.15, 1);
        ctx.strokeStyle = '#2a1608'; ctx.lineWidth = 6; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(fx - 36, fy + 4); ctx.lineTo(fx + 34, fy - 12); ctx.moveTo(fx - 34, fy - 12); ctx.lineTo(fx + 36, fy + 4); ctx.stroke();
        ctx.strokeStyle = '#1b1020'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(fx - 50, fy + 6); ctx.lineTo(fx, fy - 92); ctx.lineTo(fx + 50, fy + 6); ctx.stroke();
        shp(K, ctx, K.ell(fx, fy - 84, 32, 20), '#3a3a52', 4, 2, '#15152a', '#b8b8e0');
        for (let i = 0; i < 9; i++) {
            const u = (tt * 0.28 + i / 9) % 1, sx = fx + Math.sin(u * 7 + i) * 18 * u, sy = fy - 104 - u * 190, rr = 12 + u * 34;
            ctx.fillStyle = `rgba(255,236,215,${0.28 * (1 - u) * K.sm(K.prog(lt, 1.2, 2.5))})`; ctx.beginPath(); ctx.arc(sx, sy, rr, 0, TAU); ctx.fill();
        }
        [[880, 0.95, 0], [1048, 1.0, 1.6]].forEach(([mx, s, ph]) => {
            const my = ry(mx), sw = Math.sin(tt * 3.2 + ph) * 0.5;
            shp(K, ctx, K.rrect(mx - 11 * s, my - 56 * s, 22 * s, 56 * s, 9 * s), '#2a1a3a', 4, 2, '#0a0516', '#e69a5a');
            shp(K, ctx, K.ell(mx, my - 68 * s, 11 * s, 11 * s), '#3a2448', 3, 2, '#0a0516', '#e69a5a');
            shp(K, ctx, K.rrect(mx - 15 * s, my - 82 * s, 30 * s, 7 * s, 3), '#1a0f25', 2, 1);
            ctx.strokeStyle = '#2a1a3a'; ctx.lineWidth = 6 * s; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(mx + 7 * s * (ph ? -1 : 1), my - 46 * s); ctx.lineTo(mx + (ph ? -1 : 1) * (36 + sw * 12) * s, my - (36 - sw * 14) * s); ctx.stroke();
        });
        // nearest foreground silhouette
        shp(K, ctx, K.poly(ridgePts(K, W, 1060, 80, 0.006, 24, 100)), '#07030f', 6, 3, '#02010a', '#a04a3a');
        for (let i = 0; i < 7; i++) { // pines
            const bx = i < 4 ? 70 + i * 90 : 1560 + (i - 4) * 110, bh = 260 + (i % 3) * 60, sw = Math.sin(tt * 0.8 + i) * 3;
            for (let j = 0; j < 4; j++) shp(K, ctx, K.poly([[bx + sw * j * 0.4, 1060 - bh + j * bh * 0.2], [bx - 60 + j * 8, 1060 - bh * 0.35 + j * 14 - (3 - j) * 28], [bx + 60 - j * 8, 1060 - bh * 0.35 + j * 14 - (3 - j) * 28]]), '#0b0618', 4, 2, '#02010a', '#8a3a3a');
        }
    });
    motes(ctx, e, 1901, 40, '#FFBC84', { vx: 10, vy: -26, size: 2.4, amax: 0.75, y0: 500, y1: 1060 });
    // HUD: sweeping clock
    const cx = 1650, cy = 250, cr = 86;
    const ck = sp(K.prog(lt, 0.8, 1.6));
    ctx.save(); ctx.translate(cx, cy); ctx.scale(cl(ck), cl(ck)); ctx.translate(-cx, -cy);
    K.glow(ctx, cx, cy, 170, '#FFD349', 0.2);
    ctx.fillStyle = 'rgba(11,16,32,0.85)'; ctx.beginPath(); ctx.arc(cx, cy, cr, 0, TAU); ctx.fill();
    K.ringGauge(ctx, cx, cy, cr + 14, clk - 30, { max: 30, col: '#FFD349', bg: 'rgba(255,255,255,0.12)', lw: 10, label: '' });
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; ctx.strokeStyle = 'rgba(248,250,252,0.75)'; ctx.lineWidth = i % 3 ? 2 : 4; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * (cr - 14), cy + Math.sin(a) * (cr - 14)); ctx.lineTo(cx + Math.cos(a) * (cr - 4), cy + Math.sin(a) * (cr - 4)); ctx.stroke(); }
    const ma = ((clk % 60) / 60) * TAU - Math.PI / 2, ha = (clk / 720) * TAU - Math.PI / 2;
    ctx.lineCap = 'round'; ctx.strokeStyle = '#F8FAFC'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(ha) * 44, cy + Math.sin(ha) * 44); ctx.stroke();
    ctx.strokeStyle = '#FFD349'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(ma) * 66, cy + Math.sin(ma) * 66); ctx.stroke();
    ctx.fillStyle = '#FFD349'; ctx.beginPath(); ctx.arc(cx, cy, 6, 0, TAU); ctx.fill();
    ctx.restore();
    const tm = clk >= 59.9 ? '1:00 AM' : '12:' + String(Math.floor(clk)).padStart(2, '0') + ' AM';
    K.pill(ctx, tm, cx, cy + 150, { size: 28, padX: 28, padY: 12, bg: 'rgba(11,16,32,0.85)', border: '#FFD349', fill: '#FFD349', a: cl(ck) });
    tag(ctx, e, 'ROCKY MOUNTAINS · 1859', 96, 100, 0.3, '#FFBC84');
    caption(ctx, e, 'Gold miners wake up', 'and start making breakfast', 0.9, { x: 96, y: 190, col: '#FFE9B0', s1: 46 });
    K.pill(ctx, 'NOT THE SUN — IT\u2019S THE AURORA', 960, 470, { size: 26, padX: 30, padY: 13, bg: 'rgba(11,16,32,0.82)', border: '#FF7A30', fill: '#FFBC84', a: K.sm(K.prog(lt, 4.3, 5.0)) });
}

// =============================================================================
// S20 — Camera dives into the 1859 telegraph office; wires hum on wooden poles
// =============================================================================
function s20(ctx, e) {
    const { h: K, lt, tt, W, H } = e;
    const ez = K.easeInOut(K.prog(lt, 1.3, 4.4)), zoom = lp(1, 6.6, ez);
    const F = { x: 1535, y: 690 };
    const inA = K.sm(K.prog(lt, 3.5, 4.4));
    if (inA < 0.999) {
        stage(ctx, e, '#050818', '#141a52', '#2b2060', { stars: 1, seed: 20, drift: 3 });
        ctx.save();
        ctx.translate(960, 540); ctx.scale(zoom, zoom); ctx.translate(-lp(960, F.x, ez), -lp(540, F.y, ez));
        auroraSky(ctx, e, { y: 220, amp: 60, a: 0.45, h: 240 });
        K.glow(ctx, 800, 760, 800, '#364085', 0.35);
        shp(K, ctx, K.poly(ridgePts(K, W, 770, 70, 0.004, 31, 0)), '#12183a', 8, 4, '#070a20', '#5a7ae0');
        shp(K, ctx, K.rrect(-200, 790, W + 400, 400, 0), '#0c1230', 8, 3, '#050816', '#3a4a9a');
        // poles
        const poles = [{ x: 140, b: 880, h: 600 }, { x: 600, b: 830, h: 500 }, { x: 1000, b: 800, h: 430 }, { x: 1290, b: 785, h: 370 }];
        const tops = poles.map((p) => ({ x: p.x, y: p.b - p.h, s: p.h / 600 }));
        poles.forEach((p, i) => {
            const s = tops[i].s;
            shp(K, ctx, K.rrect(p.x - 13 * s, p.b - p.h, 26 * s, p.h, 4), '#6a4526', 8 * s, 3 * s, '#2e1b0c', '#d9a56a');
            shp(K, ctx, K.rrect(p.x - 90 * s, p.b - p.h + 30 * s, 180 * s, 18 * s, 4), '#7a4e2a', 5 * s, 2 * s, '#2e1b0c', '#e0b080');
        });
        const wireCols = [-70, 0, 70];
        for (let i = 0; i < poles.length - 1; i++) {
            for (let w = 0; w < 3; w++) {
                const a = tops[i], b = tops[i + 1], ax = a.x + wireCols[w] * a.s, ay = a.y + 28 * a.s, bx = b.x + wireCols[w] * b.s, by = b.y + 28 * b.s;
                const sag = 55 * (a.s + b.s) / 2;
                const pts = humWire(ctx, e, [ax, ay], [lerp3(ax, bx, 0.33), ay + sag * 1.3], [lerp3(ax, bx, 0.66), by + sag * 1.3], [bx, by], { w: 6 * (a.s + b.s) / 2 + 1.5, amp: 3.5 * a.s, k: 3 + w, om: 15 + w * 2, phase: i * 1.7 + w });
                for (let q = 0; q < 3; q++) { const u = ((tt * 0.5 + q / 3 + w * 0.13 + i * 0.2) % 1), p = pts[Math.floor(u * (pts.length - 1))]; K.glow(ctx, p[0], p[1], 26, '#FFD349', 0.9); ctx.fillStyle = '#FFF3B0'; ctx.beginPath(); ctx.arc(p[0], p[1], 3.5, 0, TAU); ctx.fill(); }
            }
        }
        tops.forEach((t, i) => { for (const o of wireCols) { const x = t.x + o * t.s, y = t.y + 28 * t.s; shp(K, ctx, K.rrect(x - 5 * t.s, y - 14 * t.s, 10 * t.s, 16 * t.s, 4), '#78EBF9', 3, 1.5, '#1b6a8a', '#ffffff'); } });
        // lead-in wires to the office roof
        for (let w = 0; w < 3; w++) { const b = tops[3]; humWire(ctx, e, [b.x + wireCols[w] * b.s, b.y + 28 * b.s], [1350, 640], [1440, 560 + w * 8], [1500 + w * 20, 570], { w: 5, amp: 2.5, k: 2, om: 17, phase: w }); }
        // office
        const OX = 1380, OY = 800;
        shp(K, ctx, K.rrect(OX - 10, OY - 360, 70, 140, 4), '#4a3a44', 6, 3);
        for (let i = 0; i < 7; i++) { const u = (tt * 0.22 + i / 7) % 1; ctx.fillStyle = `rgba(190,200,230,${0.22 * (1 - u)})`; ctx.beginPath(); ctx.arc(OX + 25 + Math.sin(u * 6 + i) * 14, OY - 380 - u * 150, 14 + u * 30, 0, TAU); ctx.fill(); }
        shp(K, ctx, K.rrect(OX, OY - 270, 470, 270, 6), '#7a4a2a', 14, 5, '#33190a', '#e6b07a');
        ctx.strokeStyle = 'rgba(40,20,8,0.35)'; ctx.lineWidth = 2;
        for (let x = OX + 26; x < OX + 470; x += 26) { ctx.beginPath(); ctx.moveTo(x, OY - 266); ctx.lineTo(x, OY - 4); ctx.stroke(); }
        shp(K, ctx, K.poly([[OX - 40, OY - 262], [OX + 235, OY - 420], [OX + 510, OY - 262]]), '#3a2418', 12, 5, '#150b06', '#a8704a');
        shp(K, ctx, K.rrect(OX + 70, OY - 210, 190, 46, 8), '#2a1a10', 4, 2);
        K.text(ctx, 'TELEGRAPH', OX + 165, OY - 186, { size: 30, font: 'PoppinsB', fill: '#FFD349' });
        // lit window
        const wf = 0.85 + 0.15 * Math.sin(tt * 6);
        K.glow(ctx, F.x, F.y, 260, '#FFB347', 0.55 * wf);
        shp(K, ctx, K.rrect(F.x - 72, F.y - 56, 144, 112, 8), mixh('#c4741c', '#FFD349', wf), 8, 3, '#8a4a0e', '#fff3c0');
        ctx.fillStyle = '#2a1608'; ctx.fillRect(F.x - 2, F.y - 56, 4, 112); ctx.fillRect(F.x - 72, F.y - 2, 144, 4);
        shp(K, ctx, K.ell(F.x - 32, F.y + 12, 16, 16), '#3a1f10', 2, 1); shp(K, ctx, K.rrect(F.x - 52, F.y + 24, 40, 32, 10), '#3a1f10', 2, 1);
        shp(K, ctx, K.rrect(OX + 340, OY - 190, 80, 190, 6), '#4a2a14', 6, 3, '#1a0c06', '#c28a5a');
        K.glow(ctx, OX + 380, OY - 100, 110, '#FFB347', 0.2);
        // snow of ember motes
        ctx.restore();
    }
    // ----- interior ---------------------------------------------------------
    if (inA > 0.001) {
        ctx.save();
        ctx.globalAlpha *= inA;
        const dz = lp(1.28, 1.0, K.easeOut(K.prog(lt, 3.5, 7.35)));
        ctx.translate(960 + Math.sin(tt * 0.4) * 10, 540); ctx.scale(dz, dz); ctx.translate(-960, -540);
        K.cosmosBg(ctx, W, H, '#1d0f08', '#3a2112', '#150a05');
        ctx.strokeStyle = 'rgba(15,6,2,0.45)'; ctx.lineWidth = 3;
        for (let x = -40; x < W + 80; x += 62) { ctx.beginPath(); ctx.moveTo(x, -20); ctx.lineTo(x, 760); ctx.stroke(); }
        // window w/ aurora
        shp(K, ctx, K.rrect(250, 170, 300, 340, 10), '#2a1608', 8, 3);
        ctx.save(); ctx.beginPath(); K.rrect(268, 188, 264, 304, 4)(ctx); ctx.clip();
        ctx.fillStyle = lin(ctx, 0, 188, 0, 492, [[0, '#0b1240'], [1, '#2a1060']]); ctx.fillRect(268, 188, 264, 304); ctx.restore();
        ctx.save(); ctx.beginPath(); K.rrect(268, 188, 264, 304, 4)(ctx); ctx.clip();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 12; i++) { const x = 276 + i * 22, cc = ['#ED278F', '#10B981', '#38BDF8'][i % 3], hh = 120 + 60 * Math.sin(tt * 1.4 + i * 0.7); ctx.fillStyle = lin(ctx, x, 188, x, 188 + hh, [[0, K.rgba(cc, 0)], [0.7, K.rgba(cc, 0.6)], [1, K.rgba(cc, 0)]]); ctx.fillRect(x, 190, 20, hh); }
        ctx.restore();
        ctx.fillStyle = '#2a1608'; ctx.fillRect(398, 188, 6, 304); ctx.fillRect(268, 336, 264, 6);
        K.glow(ctx, 400, 340, 420, '#78EBF9', 0.12);
        // desk
        shp(K, ctx, K.rrect(-40, 720, W + 80, 420, 0), '#6a4020', 14, 5, '#2a1608', '#d8a060');
        ctx.strokeStyle = 'rgba(30,14,4,0.4)'; ctx.lineWidth = 2; for (let y = 780; y < 1080; y += 44) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
        // operator
        const bob = Math.sin(tt * 1.8) * 4;
        shp(K, ctx, K.poly([[560, 760], [600, 600 + bob], [700, 560 + bob], [820, 600 + bob], [860, 760]]), '#2a2438', 12, 4, '#0c0814', '#9a7ab0');
        shp(K, ctx, K.ell(710, 490 + bob, 52, 58), '#3a2e48', 8, 3, '#0c0814', '#d8a0a0');
        shp(K, ctx, K.rrect(650, 424 + bob, 120, 22, 8), '#1a1224', 4, 2);
        // wires from wall insulator to key & sounder
        const wk = tt;
        shp(K, ctx, K.rrect(1560, 70, 34, 70, 10), '#78EBF9', 4, 2, '#1b6a8a', '#ffffff');
        const wpts = humWire(ctx, e, [1577, 130], [1577, 330], [1180, 380], [1060, 700], { w: 10, amp: 4, k: 4, om: 17 });
        humWire(ctx, e, [1577, 100], [1700, 420], [1500, 560], [1300, 720], { w: 8, amp: 3, k: 3, om: 14, phase: 1 });
        K.drawBezierFlow(ctx, 1577, 130, 1577, 330, 1180, 380, 1060, 700, wk, '#FFD349', 12, 5, 0.35);
        void wpts;
        // sounder + key
        shp(K, ctx, K.rrect(1180, 640, 150, 90, 10), '#C98A2B', 8, 3, '#6b430d', '#ffe9a0');
        shp(K, ctx, K.rrect(1195, 604, 120, 18, 6), '#8a5a14', 4, 2);
        shp(K, ctx, K.rrect(870, 690, 330, 54, 14), '#D8A13A', 8, 3, '#8a5a14', '#fff1b0');
        const tap = Math.max(0, Math.sin(tt * 8.5)) > 0.4 ? 1 : 0;
        ctx.save(); ctx.translate(1160, 690); ctx.rotate(-0.03 + tap * 0.05); shp(K, ctx, K.rrect(-250, -16, 260, 20, 8), '#C98A2B', 4, 2, '#6b430d', '#ffe9a0'); shp(K, ctx, K.ell(-230, -34, 24, 16), '#2a1a14', 4, 2); ctx.restore();
        if (tap) { bolt(ctx, e, 930, 700, 960, 690, 2001 + Math.floor(tt * 10), '#FFD349', 3, 8); K.glow(ctx, 940, 696, 90, '#FFD349', 0.6); }
        // lamp
        K.glow(ctx, 1420, 520, 640, '#FFB347', 0.3 + 0.04 * Math.sin(tt * 7));
        shp(K, ctx, K.rrect(1404, 560, 32, 170, 8), '#8a5a14', 6, 3);
        shp(K, ctx, K.poly([[1360, 560], [1480, 560], [1450, 480], [1390, 480]]), '#FFD349', 6, 3, '#b87814', '#fff6c0');
        K.glow(ctx, 1420, 540, 120, '#FFF3B0', 0.8);
        ctx.restore();
        K.pill(ctx, 'COPPER LINE · LIVE', 1480, 330, { size: 22, padX: 22, padY: 10, bg: 'rgba(11,16,32,0.85)', border: '#FFB47A', fill: '#FFB47A', a: K.sm(K.prog(lt, 4.8, 5.5)) });
        K.pill(ctx, 'SOUNDER', 1270, 590, { size: 20, padX: 18, padY: 8, bg: 'rgba(11,16,32,0.85)', border: '#FFD349', fill: '#FFD349', a: K.sm(K.prog(lt, 5.5, 6.2)) });
    }
    motes(ctx, e, 2002, 34, '#FFD9A0', { vx: 8, vy: -14, size: 2.2, amax: 0.6 });
    tag(ctx, e, 'TELEGRAPH OFFICE · 1859', 96, 100, 0.3, '#FFB47A');
    caption(ctx, e, 'One global electrical network', 'the telegraph — copper wires humming on wooden poles', 0.7, { x: 96, y: 930, col: '#FFD9A0', s1: 46, t1: 3.4 });
    caption(ctx, e, 'Humanity\u2019s only wired world', 'every message rode a single copper thread', 4.6, { x: 96, y: 930, col: '#FFD9A0', s1: 46 });
}
const lerp3 = (a, b, k) => a + (b - a) * k;

// =============================================================================
// S21 — Close-up brass telegraph key sparking coral/gold arcs
// =============================================================================
function s21(ctx, e) {
    const { h: K, lt, tt, W, H } = e;
    stage(ctx, e, '#140806', '#2e150c', '#0a0403', { stars: 0, count: 0 });
    const burst = Math.floor(tt * 7), press = (() => { const f = (tt * 7) % 1; return K.hash(burst + 31) > 0.35 ? K.sm(cl(Math.min(f * 6, (1 - f) * 6))) : 0; })();
    const shk = Math.max(0, press) * 3;
    // bokeh
    const rb = gen(K, 2101);
    for (let i = 0; i < 14; i++) { const x = rb() * W, y = rb() * H * 0.7, r = 30 + rb() * 80, a = 0.05 + 0.07 * (0.5 + 0.5 * Math.sin(tt * 0.8 + i)); K.glow(ctx, x + Math.sin(tt * 0.2 + i) * 20, y, r, i % 2 ? '#FF5770' : '#FFB347', a); }
    world(ctx, e, { x: Math.sin(tt * 55) * shk + Math.sin(tt * 0.4) * 10, y: Math.cos(tt * 61) * shk, zoom: 1.0 + 0.05 * K.prog(lt, 0, 7.35), rot: Math.sin(tt * 0.35) * 0.006 }, () => {
        const PV = { x: 1295, y: 650 }, AN = { x: 606, y: 702 };
        // wood base + brass plate
        shp(K, ctx, K.rrect(330, 840, 1260, 130, 18), '#6a4020', 14, 5, '#2a1608', '#d8a060');
        shp(K, ctx, K.rrect(430, 740, 1060, 120, 26), '#C98A2B', 12, 5, '#6b430d', '#ffe9a0');
        for (const sx of [480, 1440]) { shp(K, ctx, K.ell(sx, 800, 18, 18), '#8a5a14', 3, 2); ctx.strokeStyle = '#3a2208'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(sx - 10, 800); ctx.lineTo(sx + 10, 800); ctx.stroke(); }
        // terminals + wires
        const T1 = { x: 1390, y: 742 }, T2 = { x: 520, y: 742 };
        shp(K, ctx, K.rrect(T1.x - 22, T1.y - 16, 44, 30, 8), '#8a5a14', 4, 2); shp(K, ctx, K.rrect(T2.x - 22, T2.y - 16, 44, 30, 8), '#8a5a14', 4, 2);
        humWire(ctx, e, [1700, -40], [1720, 380], [1500, 520], [T1.x, T1.y - 10], { w: 14, amp: 5, k: 3, om: 18 });
        humWire(ctx, e, [150, -40], [120, 380], [420, 560], [T2.x, T2.y - 10], { w: 14, amp: 5, k: 3, om: 16, phase: 1.3 });
        K.drawBezierFlow(ctx, 1700, -40, 1720, 380, 1500, 520, T1.x, T1.y - 10, tt, '#FFD349', 14, 6, 0.55);
        K.drawBezierFlow(ctx, 150, -40, 120, 380, 420, 560, T2.x, T2.y - 10, tt, '#FF5770', 14, 6, 0.55);
        // post + anvil
        shp(K, ctx, K.rrect(PV.x - 48, PV.y - 20, 100, 130, 16), '#D8A13A', 8, 3, '#8a5a14', '#fff1b0');
        shp(K, ctx, K.rrect(AN.x - 50, AN.y, 100, 48, 12), '#D8A13A', 6, 3, '#8a5a14', '#fff1b0');
        shp(K, ctx, K.rrect(AN.x - 12, AN.y - 8, 24, 14, 5), '#FFE9A0', 2, 1);
        // lever arm
        const ang = press * 0.05;
        ctx.save(); ctx.translate(PV.x, PV.y); ctx.rotate(-ang);
        shp(K, ctx, K.rrect(-700, -20, 700, 40, 14), '#E3B04A', 10, 4, '#8a5a14', '#fff6c0');
        shp(K, ctx, K.rrect(-692, 14, 40, 10, 4), '#FFE9A0', 2, 1);
        shp(K, ctx, K.rrect(-760, -74, 130, 60, 26), '#2a1a14', 8, 4, '#0a0504', '#8a6a5a');
        shp(K, ctx, K.rrect(-692, -26, 46, 60, 8), '#8a5a14', 4, 2);
        ctx.restore();
        shp(K, ctx, K.ell(PV.x, PV.y, 42, 42), '#8a5a14', 6, 3, '#3a2208', '#ffe08a');
        shp(K, ctx, K.ell(PV.x, PV.y, 16, 16), '#FFE9A0', 2, 1);
        // sparks
        const contact = { x: AN.x - 4, y: AN.y - 6 }, fl = Math.floor(tt * 18);
        const arcs = [[T2.x, T2.y - 14, AN.x, AN.y - 4, 0, '#FF5770'], [T1.x, T1.y - 14, PV.x + 20, PV.y + 60, 1, '#FFD349'], [AN.x, AN.y - 4, contact.x - 10, contact.y - 34, 2, '#FFD349']];
        arcs.forEach(([x0, y0, x1, y1, s, c]) => { if ((K.hash(fl * 3 + s) > 0.3) || press > 0.5) bolt(ctx, e, x0, y0, x1, y1, 2200 + fl * 7 + s, c, 4, 26); });
        if (press > 0.3) { bolt(ctx, e, contact.x, contact.y, contact.x - 20, contact.y - 28, 2300 + fl, '#FFFFFF', 3, 10); K.glow(ctx, contact.x, contact.y - 10, 200, '#FFD349', 0.7 * press); }
        K.glow(ctx, contact.x, contact.y, 160, '#FF5770', 0.25 + 0.2 * Math.sin(tt * 20));
        // flying sparks
        for (let i = 0; i < 30; i++) {
            const ph = tt * 1.9 + i * 0.173, cyc = Math.floor(ph), u = ph - cyc, rr = gen(K, 2400 + i * 13 + cyc * 7);
            const o = i % 3 === 0 ? [T2.x, T2.y - 20] : i % 3 === 1 ? [contact.x, contact.y - 12] : [T1.x, T1.y - 20];
            const vx = (rr() - 0.5) * 520, vy = -rr() * 420 - 80, x = o[0] + vx * u, y = o[1] + vy * u + 780 * u * u;
            const a = (1 - u) * 0.95; ctx.strokeStyle = K.rgba(i % 2 ? '#FFD349' : '#FF5770', a); ctx.lineWidth = 3.5 * (1 - u) + 1; ctx.lineCap = 'round';
            ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - vx * 0.03, y - (vy + 1560 * u) * 0.03); ctx.stroke();
        }
        // burning paper
        const fk = K.sm(K.prog(lt, 4.4, 5.4));
        ctx.save(); ctx.translate(210, 880); ctx.rotate(-0.12 + Math.sin(tt * 1.5) * 0.01);
        shp(K, ctx, K.rrect(-130, -90, 260, 180, 6), '#EAD7A8', 8, 3, '#b79a62', '#fff6d8');
        ctx.strokeStyle = 'rgba(90,58,24,0.5)'; ctx.lineWidth = 3; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(-100, -50 + i * 28); ctx.lineTo(60 - i * 8, -50 + i * 28); ctx.stroke(); }
        ctx.fillStyle = `rgba(30,14,6,${0.92 * fk})`; ctx.beginPath(); ctx.moveTo(130, -90); ctx.lineTo(130 - 130 * fk, -90); ctx.quadraticCurveTo(130 - 70 * fk, -90 + 60 * fk, 130, -90 + 120 * fk); ctx.closePath(); ctx.fill();
        ctx.restore();
        if (fk > 0.01) { for (let i = 0; i < 3; i++) flame(ctx, e, 250 + i * 18 - 20, 800 + i * 6, 1.3 * fk, i * 2); for (let i = 0; i < 10; i++) { const u = (tt * 0.8 + i / 10) % 1; K.glow(ctx, 230 + Math.sin(i * 3 + tt * 3) * 50, 790 - u * 260, 16, '#FFA040', 0.8 * (1 - u) * fk); } }
    });
    // vignette flash on burst
    if (press > 0.5) { ctx.fillStyle = `rgba(255,120,90,${0.05 * press})`; ctx.fillRect(0, 0, W, H); }
    motes(ctx, e, 2102, 36, '#FFD349', { vx: 10, vy: -30, size: 2.4, amax: 0.8 });
    // HUD
    const gk = sp(K.prog(lt, 0.8, 1.6));
    ctx.save(); ctx.globalAlpha *= cl(gk);
    K.ringGauge(ctx, 1700, 300, 78, 0.45 + 0.5 * Math.abs(Math.sin(tt * 2.2)) * (0.6 + 0.4 * press), { max: 1, col: '#FF5770', bg: 'rgba(255,255,255,0.12)', lw: 14, label: '' });
    K.text(ctx, 'AC', 1700, 300, { size: 30, font: 'PoppinsB', fill: '#FFD349' });
    K.text(ctx, 'INDUCED CURRENT', 1700, 416, { size: 22, font: 'PoppinsB', fill: '#FFBC84' });
    ctx.restore();
    tag(ctx, e, 'BRASS TELEGRAPH KEY', 96, 100, 0.3, '#FF5770');
    K.pill(ctx, 'CURRENTS POURED DOWN FROM THE SKY', 960, 205, { size: 26, padX: 30, padY: 13, bg: 'rgba(11,16,32,0.82)', border: '#FFD349', fill: '#FFD349', a: K.sm(K.prog(lt, 0.9, 1.6)) * (1 - K.sm(K.prog(lt, 3.1, 3.5))) });
    K.pill(ctx, 'OPERATORS WERE SHOCKED', 960, 205, { size: 28, padX: 32, padY: 14, bg: 'rgba(11,16,32,0.85)', border: '#FF5770', fill: '#FF5770', a: K.sm(K.prog(lt, 3.5, 4.1)) * (1 - K.sm(K.prog(lt, 5.3, 5.6))) });
    K.pill(ctx, 'PAPER CAUGHT FIRE', 960, 205, { size: 28, padX: 32, padY: 14, bg: 'rgba(11,16,32,0.85)', border: '#FFA03A', fill: '#FFA03A', a: K.sm(K.prog(lt, 5.6, 6.2)) });
    void H;
}

// =============================================================================
// S22 — Paper tape curls out with dots/dashes; unplugged battery box glows
// =============================================================================
const MORSE = { A: '.-', B: '-...', C: '-.-.', E: '.', F: '..-.', O: '---', R: '.-.', T: '-', U: '..-', Y: '-.--' };
function tapePath() {
    const segs = [[[1130, 706], [1000, 706], [980, 880], [800, 892]], [[800, 892], [620, 904], [560, 962], [430, 950]], [[430, 950], [330, 940], [300, 880], [352, 862]]];
    const pts = [], cum = [];
    let L = 0;
    segs.forEach((s, si) => { for (let i = si ? 1 : 0; i <= 40; i++) { const u = i / 40, x = bez(s[0][0], s[1][0], s[2][0], s[3][0], u), y = bez(s[0][1], s[1][1], s[2][1], s[3][1], u); if (pts.length) L += Math.hypot(x - pts[pts.length - 1][0], y - pts[pts.length - 1][1]); pts.push([x, y]); cum.push(L); } });
    return { pts, cum, L };
}
const TAPE = tapePath();
function tapeAt(s) {
    const { pts, cum } = TAPE;
    if (s < 0 || s > TAPE.L) return null;
    let i = 1; while (i < cum.length - 1 && cum[i] < s) i++;
    const k = (s - cum[i - 1]) / Math.max(1e-6, cum[i] - cum[i - 1]), a = pts[i - 1], b = pts[i];
    return { x: lp(a[0], b[0], k), y: lp(a[1], b[1], k), ang: Math.atan2(b[1] - a[1], b[0] - a[0]) };
}
function morseElems(msg) {
    const el = []; let c = 0;
    for (const ch of msg) {
        if (ch === ' ') { c += 60; continue; }
        for (const sym of MORSE[ch] || '') { const len = sym === '.' ? 10 : 32; el.push([c, len]); c += len + 14; }
        c += 26;
    }
    return { el, total: c + 80 };
}
const MSG = morseElems('CUT OFF YOUR BATTERY');
function s22(ctx, e) {
    const { h: K, lt, tt, W, H } = e;
    stage(ctx, e, '#06091c', '#101a4c', '#1c1040', { seed: 22, drift: 3, count: 100 });
    world(ctx, e, { x: Math.sin(tt * 0.3) * 14, y: Math.cos(tt * 0.26) * 8, zoom: 1.0 + 0.04 * K.prog(lt, 0, 7.35), rot: 0 }, () => {
        auroraSky(ctx, e, { y: 120, amp: 50, a: 0.4, h: 200, xs: 26 });
        // sky wire with induced pulses
        const w0 = [-20, 250], w1 = [500, 170], w2 = [1000, 330], w3 = [1340, 505];
        humWire(ctx, e, w0, w1, w2, w3, { w: 9, amp: 4, k: 4, om: 18 });
        K.drawBezierFlow(ctx, w0[0], w0[1], w1[0], w1[1], w2[0], w2[1], w3[0], w3[1], tt, '#FFD349', 14, 6, 0.4);
        const bf = Math.floor(tt * 6);
        if (K.hash(bf + 91) > 0.5) bolt(ctx, e, 760 + K.hash(bf) * 400, 40, 760 + K.hash(bf) * 400 + 20, 232, 2250 + bf, '#78EBF9', 3, 22);
        // floor
        shp(K, ctx, K.rrect(-100, 975, W + 200, 300, 0), '#2a1608', 8, 3, '#120803', '#a06a3a');
        // --- register machine
        const MX = 1120, MY = 500;
        shp(K, ctx, K.rrect(MX, MY, 440, 270, 18), '#3b4a6b', 14, 5, '#161e34', '#a8c0f0');
        shp(K, ctx, K.rrect(MX + 20, MY + 20, 400, 22, 8), '#C98A2B', 4, 2);
        const reelA = -tt * 3;
        shp(K, ctx, K.ell(MX + 130, MY - 20, 90, 90), '#D8A13A', 10, 4, '#8a5a14', '#fff1b0');
        ctx.save(); ctx.translate(MX + 130, MY - 20); ctx.rotate(reelA);
        ctx.fillStyle = '#2a1a14'; for (let i = 0; i < 6; i++) { ctx.rotate(TAU / 6); ctx.beginPath(); K.ell(40, 0, 26, 14)(ctx); ctx.fill(); }
        ctx.restore(); shp(K, ctx, K.ell(MX + 130, MY - 20, 16, 16), '#F8FAFC', 2, 1);
        K.glow(ctx, MX + 340, MY + 140, 120, '#FFD349', 0.2 + 0.12 * Math.sin(tt * 8));
        shp(K, ctx, K.rrect(MX + 250, MY + 90, 150, 100, 12), '#1b243e', 6, 3);
        for (let i = 0; i < 4; i++) { const on = K.hash(Math.floor(tt * 6) + i * 7) > 0.4; ctx.fillStyle = on ? '#FFD349' : '#3a4a6a'; ctx.beginPath(); ctx.arc(MX + 280 + i * 32, MY + 140, 9, 0, TAU); ctx.fill(); }
        shp(K, ctx, K.rrect(MX - 24, MY + 188, 60, 36, 8), '#161e34', 4, 2);
        // --- tape
        const tk = K.sm(K.prog(lt, 0.6, 1.4)), grow = TAPE.L * K.easeOut(K.prog(lt, 0.5, 2.4));
        const tp = TAPE.pts, nvis = Math.max(2, Math.floor(tp.length * (grow / TAPE.L)));
        const strokeTape = (ox, oy, lw, col) => { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath(); for (let i = 0; i < nvis; i++) i ? ctx.lineTo(tp[i][0] + ox, tp[i][1] + oy) : ctx.moveTo(tp[i][0] + ox, tp[i][1] + oy); ctx.stroke(); };
        if (tk > 0.01) {
            strokeTape(5, 8, 40, '#8a7648'); strokeTape(0, 0, 40, '#F2E6C4'); strokeTape(-2, -4, 10, '#FFFBEA');
            const off = tt * 70, rep = MSG.total;
            for (let rpt = 0; rpt < 2; rpt++) for (const [c0, len] of MSG.el) {
                const s = (off % rep) - c0 + rpt * rep, sCenter = s - len / 2;
                const p = tapeAt(sCenter); if (!p || sCenter > grow) continue;
                ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.ang); ctx.fillStyle = '#2a1a10'; ctx.beginPath(); K.rrect(-len / 2, -5.5, len, 11, 5)(ctx); ctx.fill(); ctx.restore();
            }
        }
        // --- battery box (unplugged, glowing)
        const BX = 200, BY = 570, pulse = 0.5 + 0.5 * Math.sin(tt * 2.2);
        K.glow(ctx, BX + 180, BY + 130, 380, '#56FFE8', 0.22 + 0.12 * pulse);
        shp(K, ctx, K.rrect(BX, BY, 360, 260, 16), '#4a5a64', 14, 5, '#1a2229', '#bfe0f0');
        for (let i = 0; i < 3; i++) {
            const jx = BX + 30 + i * 108;
            shp(K, ctx, K.rrect(jx, BY - 34, 84, 70, 14), '#2b6a5e', 6, 3, '#0e2a26', '#a8fff0');
            ctx.fillStyle = K.rgba('#56FFE8', 0.45 + 0.3 * Math.sin(tt * 3 + i)); ctx.beginPath(); K.rrect(jx + 8, BY - 22, 68, 40, 8)(ctx); ctx.fill();
            K.glow(ctx, jx + 42, BY - 4, 80, '#56FFE8', 0.4);
        }
        shp(K, ctx, K.rrect(BX + 80, BY + 100, 200, 70, 10), '#C98A2B', 6, 3, '#6b430d', '#ffe9a0');
        K.text(ctx, 'BATTERY', BX + 180, BY + 136, { size: 32, font: 'PoppinsB', fill: '#2a1608' });
        [BX + 60, BX + 300].forEach((px, i) => { // loose cables, plugs hovering away from sockets
            shp(K, ctx, K.ell(px, BY - 40, 12, 12), '#8a5a14', 3, 1.5);
            const hy = BY - 150 - Math.sin(tt * 2 + i) * 6, hx = px + (i ? 26 : -26) + Math.sin(tt * 1.3 + i) * 5;
            humWire(ctx, e, [hx, hy], [hx + (i ? 90 : -90), hy - 80], [px + (i ? 150 : -150), BY - 60], [px + (i ? 140 : -140), BY + 130], { w: 9, amp: 1.5, k: 2, om: 4, phase: i });
            shp(K, ctx, K.rrect(hx - 15, hy - 8, 30, 42, 8), '#E3B04A', 4, 2, '#8a5a14', '#fff6c0');
            if (K.hash(Math.floor(tt * 10) + i * 3) > 0.7) bolt(ctx, e, hx, hy + 34, px, BY - 52, 2500 + Math.floor(tt * 10) + i, '#78EBF9', 2, 8);
            ctx.strokeStyle = K.rgba('#EF4444', 0.55); ctx.lineWidth = 4; ctx.setLineDash([5, 7]); ctx.beginPath(); ctx.moveTo(hx, hy + 40); ctx.lineTo(px, BY - 54); ctx.stroke(); ctx.setLineDash([]);
        });
    });
    motes(ctx, e, 2201, 40, '#56FFE8', { vx: 8, vy: -16, size: 2.3, amax: 0.7 });
    tag(ctx, e, 'THE SKY WAS THE POWER SUPPLY', 96, 100, 0.3, '#56FFE8');
    K.pill(ctx, 'BATTERY: DISCONNECTED', 380, 290, { size: 24, padX: 26, padY: 11, bg: 'rgba(60,10,20,0.85)', border: '#EF4444', fill: '#FF8A8A', a: K.sm(K.prog(lt, 1.8, 2.5)) });
    K.pill(ctx, 'MESSAGE RECEIVED', 1620, 440, { size: 24, padX: 26, padY: 11, bg: 'rgba(8,40,36,0.85)', border: '#10B981', fill: '#56FFE8', a: K.sm(K.prog(lt, 2.8, 3.5)) });
    K.text(ctx, 'dots & dashes — no battery', 960, 1000 - 22, { size: 22, font: 'PoppinsR', fill: '#F2E6C4', a: 0.7 * K.sm(K.prog(lt, 1.5, 2.2)) });
    const fin = K.easeOut(K.prog(lt, 4.6, 5.5));
    if (fin > 0.01) { K.glow(ctx, 960, 400, 640, '#05030f', 0.55 * fin); K.text(ctx, 'THE SKY ITSELF WAS', 960, 340 - (1 - fin) * -20, { size: 60, font: 'PoppinsB', fill: '#F8FAFC', a: fin }); K.text(ctx, 'RUNNING THE WIRES', 960, 412, { size: 60, font: 'PoppinsB', fill: '#FFD349', a: fin }); }
    void W; void H;
}

// =============================================================================
// S23 / S24 helpers — threads & grids over the globe
// =============================================================================
function threadSet(ctx, e, G, list, o) {
    const { h: K, tt, lt } = e;
    list.forEach(([a, b], i) => {
        const A = CITIES[a], B = CITIES[b];
        const k = o.reveal(i, list.length);
        if (k <= 0.001) return;
        const pts = gcPoints(A[0], A[1], B[0], B[1], G.x, G.y, G.R, G.lon0, G.lat0, o.steps || 22, o.bulge || 0.015);
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.strokeStyle = K.rgba(o.col, o.glowA); ctx.lineWidth = o.w * 3.6; strokeVisible(ctx, pts, 0.03, k);
        ctx.strokeStyle = K.rgba(o.col, o.a); ctx.lineWidth = o.w; strokeVisible(ctx, pts, 0.03, k);
        if (o.pulse) for (let q = 0; q < 2; q++) {
            const u = ((tt * o.pulse + i * 0.173 + q * 0.5) % 1) * k, idx = Math.min(pts.length - 1, Math.floor(u * (pts.length - 1))), p = pts[idx];
            if (p.z > 0.05) { K.glow(ctx, p.x, p.y, o.w * 8 + 10, o.pcol || o.col, 0.9); ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(p.x, p.y, o.w * 0.9 + 1, 0, TAU); ctx.fill(); }
        }
    });
}
function cityNodes(ctx, e, G, ids, col, sz, appear) {
    const { h: K, tt } = e;
    ids.forEach((id, i) => {
        const c = CITIES[id], p = pscreen(c[0], c[1], G.x, G.y, G.R, G.lon0, G.lat0, 0.004), k = appear(i);
        if (p.z < 0.03 || k <= 0.01) return;
        const pul = 0.6 + 0.4 * Math.sin(tt * 3 + i * 1.3);
        K.glow(ctx, p.x, p.y, sz * 5 * k, col, 0.55 * pul * cl(k));
        ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(p.x, p.y, sz * cl(k), 0, TAU); ctx.fill();
    });
}

// =============================================================================
// S23 — Macro zoom-out: Earth wrapped in sparse thin copper telegraph threads
// =============================================================================
function s23(ctx, e) {
    const { h: K, lt, tt, W, H } = e;
    const z = K.easeInOut(K.prog(lt, 0, 7.0));
    stage(ctx, e, '#120a14', '#2a1630', '#3a1c10', { stars: 0.7, seed: 23, drift: -3 });
    const G = { x: lp(1040, 960, z), y: lp(600, 560, z), R: lp(820, 330, z), lon0: lp(-62, 28, z), lat0: 22 };
    world(ctx, e, { x: Math.sin(tt * 0.3) * 8, y: Math.cos(tt * 0.25) * 5, zoom: 1, rot: 0 }, () => {
        K.glow(ctx, 330, 260, 560, '#B87333', 0.2); K.glow(ctx, 1600, 840, 520, '#FFB47A', 0.14);
        K.drawOrbit(ctx, G.x, G.y, G.R * 1.55, G.R * 0.42, '#FFB47A', 0.2 * z + 0.04, 2, [8, 14]);
        drawGlobe(ctx, e, G.x, G.y, G.R, G.lon0, G.lat0, {
            ocean: ['#2f6bb8', '#0c1a4c'], land: '#4f9a66', glow: '#FFB47A', glowA: 0.4, night: 0.5,
            inside: () => {
                const ids = [];
                COPPER_1859.forEach(([a, b]) => { ids.push(a, b); });
                threadSet(ctx, e, G, COPPER_1859, { col: '#E58A3A', w: 2.4, a: 0.95, glowA: 0.22, pulse: 0.35, pcol: '#FFD349', reveal: (i) => K.easeOut(K.prog(lt, 0.6 + i * 0.42, 1.8 + i * 0.42)) });
                cityNodes(ctx, e, G, [...new Set(ids)], '#FFD349', 4.2, (i) => sp(K.prog(lt, 0.6 + i * 0.2, 1.3 + i * 0.2)));
            },
        });
        // orbiting relay "satellite" glints
        const sa = tt * 0.4; K.glow(ctx, G.x + Math.cos(sa) * G.R * 1.55, G.y + Math.sin(sa) * G.R * 0.42, 22, '#FFD349', 0.8);
        rays(ctx, e, 1700, 160, '#FFD349', 8, 320, 0.06, 0.07, 0.05);
    });
    motes(ctx, e, 2301, 40, '#FFBC84', { vx: 12, vy: -9, size: 2.3, amax: 0.7 });
    tag(ctx, e, '1859 · ONE ELECTRICAL NETWORK', 96, 100, 0.3, '#FFB47A');
    caption(ctx, e, 'A few thin copper threads', 'the only wired world — and the Sun could reach it', 1.0, { x: 96, y: 920, col: '#FFD9A0', s1: 46 });
    // legend
    const lk = K.sm(K.prog(lt, 4.2, 5.0));
    ctx.save(); ctx.globalAlpha *= lk;
    ctx.strokeStyle = '#E58A3A'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(1560, 960); ctx.lineTo(1620, 960); ctx.stroke();
    K.text(ctx, 'TELEGRAPH LINE', 1636, 960, { size: 22, font: 'PoppinsM', align: 'left', fill: '#FFD9A0' });
    ctx.restore();
    void W; void H;
}

// =============================================================================
// S24 — Copper threads multiply into continent-spanning high-voltage grids
// =============================================================================
function s24(ctx, e) {
    const { h: K, lt, tt, W, H } = e;
    const md = K.sm(K.prog(lt, 0.5, 4.5));
    stage(ctx, e, mixh('#120a14', '#050818', md), mixh('#2a1630', '#0e1450', md), mixh('#3a1c10', '#26105a', md), { stars: 0.7 + 0.3 * md, seed: 24, drift: -3 });
    const G = { x: 960, y: 555, R: 330 + 8 * K.prog(lt, 0, 7.35), lon0: lp(28, -58, K.easeInOut(K.prog(lt, 0, 7.35))), lat0: 22 };
    const sunK = K.sm(K.prog(lt, 4.8, 6.8));
    world(ctx, e, { x: Math.sin(tt * 0.3) * 8, y: Math.cos(tt * 0.25) * 5, zoom: 1 - 0.01 * K.prog(lt, 0, 7.35), rot: 0 }, () => {
        K.glow(ctx, 330, 300, 560, mixh('#B87333', '#364085', md), 0.2); K.glow(ctx, 1500, 800, 560, mixh('#FFB47A', '#3D1662', md), 0.2);
        // looming Sun
        if (sunK > 0.01) {
            const sx = 1720, sy = 220;
            K.glow(ctx, sx, sy, 760 * sunK, '#FF8A3A', 0.5 * sunK + 0.1 * e.wp);
            rays(ctx, e, sx, sy, '#FFE7B8', 14, 900 * sunK, 0.07, 0.2 * sunK, 0.05);
            K.drawSun(ctx, sx, sy, 120 * sunK, tt, 1.2 * sunK + 0.4 * e.wp);
            for (let i = 0; i < 3; i++) { const f = ((tt * 0.45 + i / 3) % 1); ctx.strokeStyle = K.rgba('#FFD349', (1 - f) * 0.5 * sunK); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(sx, sy, 140 * sunK + f * 520, Math.PI * 0.55, Math.PI * 1.1); ctx.stroke(); }
        }
        K.drawOrbit(ctx, G.x, G.y, G.R * 1.5, G.R * 0.4, '#78EBF9', 0.12 + 0.1 * md, 2, [8, 14]);
        drawGlobe(ctx, e, G.x, G.y, G.R, G.lon0, G.lat0, {
            ocean: [mixh('#2f6bb8', '#143c88', md), mixh('#0c1a4c', '#050b28', md)], land: mixh('#4f9a66', '#1d4a55', md), glow: mixh('#FFB47A', '#78EBF9', md), glowA: 0.4, night: 0.5 + 0.35 * md,
            inside: () => {
                const dm = lt;
                // legacy copper threads persist and get absorbed
                threadSet(ctx, e, G, COPPER_1859, { col: mixh('#E58A3A', '#FFD349', md), w: 2.4, a: 0.9, glowA: 0.2, pulse: 0.3, reveal: () => 1 });
                // trunk lines (high-voltage)
                threadSet(ctx, e, G, VOLT, {
                    col: mixh('#FFB47A', '#78EBF9', md), w: 3.4, a: 0.95, glowA: 0.28, pulse: 0.28, pcol: '#FFFFFF', bulge: 0.025, steps: 26,
                    reveal: (i, n) => K.easeOut(K.prog(dm, 0.4 + 4.2 * Math.pow(i / n, 1.15), 1.4 + 4.2 * Math.pow(i / n, 1.15))),
                });
                // distribution spurs
                CITIES.forEach((c, i) => {
                    const r = gen(K, 2450 + i * 17);
                    for (let j = 0; j < 5; j++) {
                        const la2 = c[0] + (r() - 0.5) * 11, lo2 = c[1] + ((r() - 0.5) * 15) / Math.max(0.3, Math.cos(c[0] * DEG)), t0 = 1.4 + r() * 4.2;
                        const k = K.easeOut(K.prog(dm, t0, t0 + 0.9)); if (k <= 0.01) continue;
                        const pts = gcPoints(c[0], c[1], la2, lo2, G.x, G.y, G.R, G.lon0, G.lat0, 6, 0.006);
                        ctx.strokeStyle = K.rgba('#FFD349', 0.6 * md + 0.2); ctx.lineWidth = 1.6; strokeVisible(ctx, pts, 0.04, k);
                        const p = pts[pts.length - 1]; if (k > 0.9 && p.z > 0.05) { ctx.fillStyle = K.rgba('#FFF3B0', 0.8); ctx.beginPath(); ctx.arc(p.x, p.y, 2.2, 0, TAU); ctx.fill(); }
                    }
                });
                // city light halos
                cityNodes(ctx, e, G, CITIES.map((_, i) => i), '#FFD349', 4.2, (i) => sp(K.prog(dm, 0.2 + (i / CITIES.length) * 4.4, 0.9 + (i / CITIES.length) * 4.4)));
                // night-side city glow dust
                ctx.globalCompositeOperation = 'lighter';
                CITIES.forEach((c, i) => {
                    const r = gen(K, 2600 + i);
                    for (let j = 0; j < 12; j++) {
                        const p = pscreen(c[0] + (r() - 0.5) * 7, c[1] + (r() - 0.5) * 10, G.x, G.y, G.R, G.lon0, G.lat0);
                        if (p.z < 0.05) continue;
                        const a = md * 0.8 * (0.4 + 0.6 * Math.sin(tt * (1 + r() * 2) + j)) ** 2; ctx.fillStyle = K.rgba('#FFE7B0', a); ctx.beginPath(); ctx.arc(p.x, p.y, 1.8, 0, TAU); ctx.fill();
                    }
                });
                ctx.globalCompositeOperation = 'source-over';
            },
        });
    });
    motes(ctx, e, 2401, 40, mixh('#FFBC84', '#78EBF9', md), { vx: 10, vy: -9, size: 2.3, amax: 0.7 });
    tag(ctx, e, 'OVER THE NEXT CENTURY', 96, 100, 0.3, '#78EBF9');
    K.text(ctx, 'MILLIONS OF MILES OF', 96, 370, { size: 22, font: 'PoppinsM', align: 'left', fill: '#C692C6', a: K.sm(K.prog(lt, 0.9, 1.6)) });
    [['STEEL', '#C0CCDA', 1.2], ['COPPER', '#E58A3A', 2.4], ['SILICON', '#78EBF9', 3.6]].forEach(([s, c, t0], i) => {
        const k = sp(K.prog(lt, t0, t0 + 0.8));
        ctx.save(); ctx.translate(96 + 130, 440 + i * 84); ctx.scale(cl(k, 0, 1.1), cl(k, 0, 1.1));
        K.pill(ctx, s, 0, 0, { size: 30, padX: 36, padY: 14, bg: 'rgba(11,16,32,0.85)', border: c, fill: c, a: cl(k) });
        ctx.restore();
    });
    const fin = K.easeOut(K.prog(lt, 5.2, 6.2));
    if (fin > 0.01) {
        K.glow(ctx, 960, 945, 760, '#05030f', 0.6 * fin);
        K.text(ctx, 'And we forgot how loud the Sun can be.', 960, 945 + (1 - fin) * 22, { size: 48, font: 'PoppinsB', fill: '#F8FAFC', a: fin });
    }
    K.text(ctx, 'HIGH-VOLTAGE GRIDS · EVERY CONTINENT', 96, 700, { size: 20, font: 'PoppinsM', align: 'left', fill: '#78EBF9', a: 0.8 * K.sm(K.prog(lt, 2.0, 2.8)) });
    void W; void H;
}

// =============================================================================
// Shot table + master draw
// =============================================================================
const SHOT_FNS = [s13, s14, s15, s16, s17, s18, s19, s20, s21, s22, s23, s24];

function shotBounds(state) {
    const { shots, dur } = state;
    const n = 12, B = [];
    if (Array.isArray(shots) && shots.length === n && typeof shots[0].start === 'number') {
        const off = shots[0].start > dur ? shots[0].start : 0; // tolerate global-time shot tables
        for (let i = 0; i < n; i++) B.push(shots[i].start - off);
        B.push(shots[n - 1].end - off);
        if (B.every((v, i) => i === 0 || v > B[i - 1])) return B;
    }
    const B2 = [];
    for (let i = 0; i <= n; i++) B2.push((dur * i) / n);
    return B2;
}

export function draw(ctx, state) {
    const { chapterT, W, H, helpers: K } = state;
    const dur = state.dur || 88.16;
    const B = shotBounds({ shots: state.shots, dur });
    const hw = 0.2; // half of the 0.4s cross-blend window
    const wp = wordPulse(state.words, state.t, chapterT);
    ctx.save();
    ctx.fillStyle = '#0B1020'; ctx.fillRect(0, 0, W, H);
    for (let j = 0; j < 12; j++) {
        const s0 = B[j] - (j > 0 ? hw : 0), s1 = B[j + 1] + (j < 11 ? hw : 0);
        if (chapterT < s0 || chapterT > s1) continue;
        const k = j === 0 ? 1 : K.sm((chapterT - (B[j] - hw)) / (2 * hw));
        const e = { h: K, lt: chapterT - B[j], tt: chapterT, t: state.t, W, H, wp, C: state.palette || K.COL, idx: j };
        ctx.save();
        ctx.globalAlpha = cl(k);
        const sc = 1 + 0.05 * (1 - k);
        ctx.translate(W / 2, H / 2); ctx.scale(sc, sc); ctx.translate(-W / 2, -H / 2);
        ctx.beginPath(); ctx.rect(-4, -4, W + 8, H + 8); ctx.clip();
        SHOT_FNS[j](ctx, e);
        K.vignette(ctx, W, H, 0.55);
        ctx.restore();
    }
    // chapter-entry dip from the cut-in
    const f = 1 - K.sm(chapterT / 0.35);
    if (f > 0.001) { ctx.fillStyle = `rgba(11,16,32,${f})`; ctx.fillRect(0, 0, W, H); }
    ctx.restore();
}
