// =====================================================================
//  CH04 — "The Magnetic Trap"  ·  @Lessplained Ep03 (kurzgesagt-cosmos)
//  Deterministic, pure function of (t, chapterT).  1920x1080 @ 30fps
// =====================================================================
export const chapter = 'ch04';

const W = 1920, H = 1080, NS = 12;

// ---- per-frame module state (always overwritten at the top of draw) ----
let ctx, h, C, S;
let TAU, clamp, lerp, sm, easeOut, easeInOut, easeIn, outBack, spring, prog, hash, rng;

const fr = (x) => x - Math.floor(x);

// ---------- colour utils (hex in, hex / rgba out) ----------
function rgbOf(c) {
    if (typeof c === 'string' && c[0] === '#') {
        let s = c.slice(1);
        if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
        const n = parseInt(s, 16);
        return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    }
    return [255, 255, 255];
}
function A(c, a) {
    const v = rgbOf(c);
    return 'rgba(' + v[0] + ',' + v[1] + ',' + v[2] + ',' + clamp(a, 0, 1).toFixed(3) + ')';
}
function M(a, b, k) {
    k = clamp(k, 0, 1);
    const x = rgbOf(a), y = rgbOf(b);
    const f = (i) => Math.round(x[i] + (y[i] - x[i]) * k);
    return '#' + ((1 << 24) | (f(0) << 16) | (f(1) << 8) | f(2)).toString(16).slice(1);
}
function LGr(x0, y0, x1, y1, st) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    for (const s of st) g.addColorStop(clamp(s[0], 0, 1), s[1]);
    return g;
}
function RGr(x, y, r0, r1, st) {
    const g = ctx.createRadialGradient(x, y, r0, x, y, Math.max(r1, r0 + 0.01));
    for (const s of st) g.addColorStop(clamp(s[0], 0, 1), s[1]);
    return g;
}
function circle(x, y, r, style) {
    ctx.beginPath();
    ctx.arc(x, y, Math.max(0.01, r), 0, TAU);
    ctx.fillStyle = style;
    ctx.fill();
}
function polyPath(pts, close = true) {
    return (c) => {
        c.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
        if (close) c.closePath();
    };
}
function strokePts(pts, col, lw, a = 1, dash = null, off = 0) {
    if (pts.length < 2) return;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.strokeStyle = A(col, a);
    ctx.lineWidth = lw;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (dash) { ctx.setLineDash(dash); ctx.lineDashOffset = off; }
    ctx.stroke();
    ctx.restore();
}
// 2-tone Kurzgesagt shape (base + bottom-right shadow + top-left rim)
function SH(path, base, o = {}) {
    h.shape(ctx, path, base, {
        sh: o.sh === undefined ? 0.4 : o.sh,
        rim: o.rim === undefined ? 0.55 : o.rim,
        dark: o.dark || M(base, '#050818', 0.42),
        lite: o.lite || M(base, '#ffffff', 0.5),
    });
}
function TX(s, x, y, o = {}) {
    ctx.save();
    h.text(ctx, s, x, y, Object.assign({ size: 30, font: 'PoppinsM', align: 'center', base: 'middle', fill: C.foam, a: 1 }, o));
    ctx.restore();
}
// pill with safe-margin clamping. al: 'c' | 'l' | 'r'  (x is the anchor)
function PL(s, x, y, o = {}, al = 'c') {
    const size = o.size || 28, padX = o.padX === undefined ? 22 : o.padX, padY = o.padY === undefined ? 11 : o.padY;
    const w = h.measure(ctx, s, size, 'PoppinsB') + padX * 2 + 10;
    let cx = al === 'l' ? x + w / 2 : al === 'r' ? x - w / 2 : x;
    cx = clamp(cx, 96 + w / 2, 1824 - w / 2);
    const cy = clamp(y, 72 + size / 2 + padY, 1008 - size / 2 - padY);
    ctx.save();
    h.pill(ctx, s, cx, cy, {
        size, padX, padY,
        bg: o.bg || A(C.bg_deep, 0.82),
        border: o.border || C.sky,
        fill: o.fill || C.foam,
        a: o.a === undefined ? 1 : o.a,
    });
    ctx.restore();
    return { w, cx, cy };
}
function dot(x, y, r, col) {
    h.glow(ctx, x, y, r * 3.2, col, 0.55);
    circle(x, y, r, col);
    circle(x - r * 0.3, y - r * 0.3, r * 0.4, A('#ffffff', 0.7));
}
function leader(x0, y0, x1, y1, col, a = 1) {
    ctx.save();
    ctx.strokeStyle = A(col, 0.85 * a);
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.restore();
    circle(x1, y1, 7, A(col, a));
    circle(x1, y1, 13, A(col, 0.25 * a));
}

// word-synced pulse: 1 right when a spoken word starts, decays over 0.4 s
function beat() {
    let b = 0;
    const ws = S.words;
    if (!ws || !ws.length) return 0;
    const g0 = S.t - S.ct;
    for (let i = 0; i < ws.length; i++) {
        const w = ws[i];
        const s = w && (w.start !== undefined ? w.start : w.s !== undefined ? w.s : w.t0);
        if (typeof s !== 'number') continue;
        const now = s >= g0 - 1 ? S.t : S.ct;
        const d = now - s;
        if (d >= 0 && d < 0.4) b = Math.max(b, 1 - d / 0.4);
    }
    return b * b;
}

// world -> screen projection through the current camera
function proj(x, y) {
    const c = S.cam;
    return [W / 2 + (x - W / 2) * c.zoom + c.x, H / 2 + (y - H / 2) * c.zoom + c.y];
}

// ---------- palette-derived helpers ----------
function heatCol(x) {
    x = clamp(x, 0, 1);
    const st = [[0, C.cyan], [0.26, '#BDEBFF'], [0.5, C.gold], [0.74, C.amber], [1, C.coral]];
    for (let i = 0; i < st.length - 1; i++) {
        if (x <= st[i + 1][0]) return M(st[i][1], st[i + 1][1], (x - st[i][0]) / (st[i + 1][0] - st[i][0]));
    }
    return C.coral;
}

// ---------- shot themes ----------
function themes() {
    return [
        { top: '#04060F', mid: '#0B1020', bot: '#241A66', a: C.violet, b: C.indigo, ring: C.sky, seed: 31 },
        { top: '#07040F', mid: '#1B0F3B', bot: '#4B1A5E', a: C.magenta, b: C.violet, ring: C.lav, seed: 32 },
        { top: '#04101A', mid: '#0B1B3A', bot: '#12467A', a: C.cyan, b: C.indigo, ring: C.sky, seed: 33 },
        { top: '#12040B', mid: '#2A0C26', bot: '#5B1738', a: C.coral, b: C.violet, ring: C.coral, seed: 34 },
        { top: '#0D0614', mid: '#2A1040', bot: '#3A1450', a: C.magenta, b: C.indigo, ring: C.lav, seed: 35 },
        { top: '#030B14', mid: '#0A1E34', bot: '#0F3A4A', a: C.emerald, b: C.cyan, ring: C.water, seed: 36 },
        { top: '#050A18', mid: '#0F1C45', bot: '#1B2A66', a: C.indigo, b: C.sky, ring: C.sky, seed: 37 },
        { top: '#050914', mid: '#101A3A', bot: '#2A2460', a: C.indigo, b: C.gold, ring: C.gold, seed: 38 },
        { top: '#050B12', mid: '#0C1E26', bot: '#123A3A', a: C.emerald, b: C.indigo, ring: C.water, seed: 39 },
        { top: '#07070F', mid: '#161638', bot: '#2A1A55', a: C.indigo, b: C.gold, ring: C.gold, seed: 40 },
        { top: '#100508', mid: '#2A0E1C', bot: '#4A1530', a: C.coral, b: C.amber, ring: C.amber, seed: 41 },
        { top: '#050914', mid: '#0F1A3A', bot: '#1D2766', a: C.indigo, b: C.cyan, ring: C.sky, seed: 42 },
    ];
}

// ---------- layer 1+2: backdrop ----------
function backdrop(th) {
    const t = S.t;
    h.cosmosBg(ctx, W, H, th.top, th.mid, th.bot);
    const r = rng(th.seed * 13 + 5);
    for (let i = 0; i < 4; i++) {
        const x = r() * W + Math.sin(t * 0.07 + i * 2.1) * 60;
        const y = r() * H + Math.cos(t * 0.05 + i) * 40;
        const rad = 320 + r() * 340;
        h.glow(ctx, x, y, rad, i % 2 ? th.a : th.b, 0.12 + 0.04 * Math.sin(t * 0.45 + i * 1.7));
    }
    h.starfield(ctx, W, H, t, { count: 230, seed: th.seed, driftX: -5, driftY: 1.2, a: 0.95 });
    for (let i = 0; i < 3; i++) {
        ctx.save();
        ctx.translate(W * (0.28 + 0.22 * i), H * (0.45 + 0.08 * Math.sin(i * 2)));
        ctx.rotate(0.25 * i - 0.2 + t * (0.006 + 0.004 * i));
        h.drawOrbit(ctx, 0, 0, 520 + i * 250, 150 + i * 85, th.ring, 0.1, 2, [8, 16]);
        ctx.restore();
    }
}

// ---------- layer 4: ambient foreground ----------
function foreground(th) {
    const t = S.t;
    const r = rng(th.seed * 29 + 3);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 3; i++) {
        const sw = 180 + 80 * i;
        ctx.save();
        ctx.translate(W * (0.2 + 0.3 * i) + Math.sin(t * 0.13 + i * 2) * 120, H * 0.5);
        ctx.rotate(-0.55);
        const g = LGr(-sw, 0, sw, 0, [[0, A(th.ring, 0)], [0.5, A(th.ring, 0.035 + 0.015 * Math.sin(t * 0.5 + i))], [1, A(th.ring, 0)]]);
        ctx.fillStyle = g;
        ctx.fillRect(-sw, -H, sw * 2, H * 2);
        ctx.restore();
    }
    ctx.restore();
    for (let i = 0; i < 46; i++) {
        const bx = r() * W, by = r() * H, sp = 8 + r() * 28, sz = 1 + r() * 2.6, ph = r() * TAU, dp = r();
        const x = (((bx + t * sp * (dp > 0.5 ? 1 : 0.6) + 60 * Math.sin(t * 0.3 + ph)) % W) + W) % W;
        const y = (((by - t * sp * 0.35) % H) + H) % H;
        const a = 0.22 + 0.4 * (0.5 + 0.5 * Math.sin(t * 1.7 + ph));
        circle(x, y, sz, A(i % 3 ? C.foam : th.ring, a));
    }
    for (let i = 0; i < 5; i++) {
        const bx = r() * W, by = r() * H, rad = 50 + r() * 90, sp = 14 + r() * 20;
        const x = (((bx + t * sp) % (W + 300)) + W + 300) % (W + 300) - 150;
        const y = by + Math.sin(t * 0.4 + i) * 30;
        circle(x, y, rad, RGr(x, y, 0, rad, [[0, A(th.ring, 0.0)], [0.8, A(th.ring, 0.05)], [1, A(th.ring, 0.0)]]));
    }
}

// ---------- frame composer ----------
function frame(th, camf, world) {
    const lt = S.lt;
    const u = lt / S.len;
    const cm = camf(lt, u);
    const z = cm.zoom * S.tz;
    S.cam = { x: cm.x, y: cm.y, zoom: z };
    ctx.save();
    h.applyCamera(ctx, W, H, { x: cm.x * 0.3, y: cm.y * 0.3, zoom: 1.05 + (z - 1) * 0.5, rot: 0 });
    backdrop(th);
    ctx.restore();
    ctx.save();
    h.applyCamera(ctx, W, H, { x: cm.x, y: cm.y, zoom: z, rot: cm.rot || 0 });
    world(lt, u);
    ctx.restore();
    foreground(th);
    h.vignette(ctx, W, H, 0.6);
}

// ---------- HUD (title block + progress ticks) ----------
function hud(title, sub, accent) {
    const lt = S.lt;
    const e = spring(prog(lt, 0.4, 1.4), 5, 8);
    const sl = (1 - clamp(e, 0, 1)) * 70;
    const al = clamp(prog(lt, 0.4, 1.0), 0, 1);
    h.glow(ctx, 420, 140, 420, C.bg_deep, 0.55);
    SH(h.rrect(96 - sl, 88, 9, 98, 4), accent);
    TX(title, 126 - sl, 112, { size: 52, font: 'PoppinsB', align: 'left', a: al });
    TX(sub, 126 - sl, 166, { size: 28, font: 'PoppinsM', align: 'left', fill: M(accent, '#ffffff', 0.35), a: al });
    // top-right chapter tag
    const id = (S.shots && S.shots[S.k] && S.shots[S.k].id) ? String(S.shots[S.k].id).toUpperCase() : 'S' + (37 + S.k);
    TX('THE MAGNETIC TRAP  ·  ' + id, 1824, 100, { size: 22, font: 'PoppinsM', align: 'right', fill: A(C.sky, 1), a: 0.8 });
    // progress ticks
    for (let i = 0; i < NS; i++) {
        const x = 1824 - (NS - i) * 34 + 8;
        const done = i < S.k ? 1 : i === S.k ? S.lt / S.len : 0;
        SH(h.rrect(x, 988, 26, 7, 3.5), M(C.indigo, C.slate, 0.3), { sh: 0.2, rim: 0.2 });
        if (done > 0.01) SH(h.rrect(x, 988, Math.max(7, 26 * done), 7, 3.5), accent, { sh: 0.2, rim: 0.4 });
    }
}

// ---------- draw ----------
export function draw(c, state) {
    ctx = c;
    h = state.helpers;
    C = state.palette || h.COL;
    ({ TAU, clamp, lerp, sm, easeOut, easeInOut, easeIn, outBack, spring, prog, hash, rng } = h);

    const dur = state.dur || 88.16;
    const len = dur / NS;
    const ct = clamp(state.chapterT === undefined ? 0 : state.chapterT, 0, dur - 1e-4);
    const k = Math.min(NS - 1, Math.floor(ct / len));
    const lt = ct - k * len;

    // 0.4 s whip-zoom blend between shots (0.2 out + 0.2 in)
    const TR = 0.2;
    let veil = 0;
    if (lt < TR) veil = 1 - easeOut(lt / TR);
    else if (lt > len - TR && k < NS - 1) veil = easeIn((lt - (len - TR)) / TR);

    S = {
        t: state.t, ct, lt, k, len, dur, words: state.words, shots: state.shots,
        tz: 1 + 0.07 * veil, cam: { x: 0, y: 0, zoom: 1 },
    };
    ctx.save();
    ctx.setLineDash([]);
    ctx.lineDashOffset = 0;
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    const th = themes();
    SHOTS[k](th[k]);
    if (veil > 0.003) {
        ctx.fillStyle = A(C.bg_deep, veil * 0.93);
        ctx.fillRect(0, 0, W, H);
        h.glow(ctx, W / 2, H / 2, 800, C.sky, 0.22 * Math.sin(veil * Math.PI));
    }
    ctx.restore();
}

// =====================================================================
//  Reusable science primitives
// =====================================================================
const pop = (t0) => {
    const e = spring(prog(S.lt, t0, t0 + 0.9), 5, 8);
    return { a: clamp(prog(S.lt, t0, t0 + 0.35), 0, 1), dy: (1 - clamp(e, 0, 1.2)) * 26, e };
};

// Earth's dipole magnetosphere (Sun on the left). Returns geometry for flows.
function magnetosphere(ex, ey, R, o = {}) {
    const cd = o.cd === undefined ? 1 : o.cd;
    const tail = o.tail || 1.8;
    const col = o.col || C.cyan;
    const a = o.a === undefined ? 1 : o.a;
    const wob = o.wob || 0;
    const grow = clamp(o.grow === undefined ? 1 : o.grow, 0, 1.15);
    const shells = o.shells || [1.5, 2.0, 2.7, 3.4, 4.2];
    const t = S.t;
    const all = [];
    shells.forEach((L0, i) => {
        const L = 1 + (L0 - 1) * grow;
        const lm = Math.acos(1 / Math.sqrt(Math.max(L, 1.0001)));
        const sides = [];
        for (const side of [-1, 1]) {
            const pts = [];
            for (let n = 0; n <= 36; n++) {
                const lam = -lm + (2 * lm * n) / 36;
                const r = L * R * Math.cos(lam) * Math.cos(lam);
                let x = r * Math.cos(lam);
                let y = -r * Math.sin(lam);
                x = side < 0 ? -x * cd : x * (1 + (tail - 1) * sm((L0 - 1) / 3));
                if (wob) {
                    x += wob * R * 0.12 * Math.sin(t * 5.2 + lam * 3 + i * 0.9) * (L0 / 4);
                    y += wob * R * 0.09 * Math.cos(t * 4.1 + lam * 2 + i) * (L0 / 4);
                }
                pts.push([ex + x, ey + y]);
            }
            sides.push(pts);
        }
        all.push(sides);
    });
    // faint bubble fill
    const last = all[all.length - 1];
    const fillPts = last[0].concat(last[1].slice().reverse());
    ctx.beginPath();
    polyPath(fillPts)(ctx);
    ctx.fillStyle = RGr(ex, ey, R, R * 6, [[0, A(col, 0.16 * a)], [1, A(col, 0.02 * a)]]);
    ctx.fill();
    all.forEach((sides, i) => {
        const f = 1 - i * 0.09;
        for (const pts of sides) {
            strokePts(pts, col, 9, 0.07 * a * f);
            strokePts(pts, M(col, '#ffffff', 0.25), 2, 0.38 * a * f);
            strokePts(pts, col, 3.4, 0.95 * a * f, [22, 16], -t * 46);
        }
    });
    // bow shock
    const Lmax = 1 + (shells[shells.length - 1] - 1) * grow;
    const nose = Lmax * R * cd;
    const g = { nose, noseX: ex - nose, cx: ex + nose * 0.05, rx: nose * 1.17, ry: nose * 1.25, ey, ex, R };
    g.shockX = g.cx - g.rx;
    if (o.shock) {
        const sa = (o.shockA === undefined ? 1 : o.shockA) * a;
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(g.cx, ey, g.rx, g.ry, 0, Math.PI * 0.5, Math.PI * 1.5);
        ctx.bezierCurveTo(g.cx + 400, ey - g.ry * 1.05, ex + nose * 3, ey - g.ry * 1.25, ex + nose * 4, ey - g.ry * 1.3);
        ctx.strokeStyle = A(o.shockCol || C.sky, 0.14 * sa);
        ctx.lineWidth = 12;
        ctx.stroke();
        ctx.setLineDash([16, 12]);
        ctx.lineDashOffset = -t * 30;
        ctx.strokeStyle = A(o.shockCol || C.sky, 0.75 * sa);
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.restore();
    }
    return g;
}

function earthAt(ex, ey, R, aur = 0) {
    h.glow(ctx, ex, ey, R * 2.6, C.sky, 0.22 + 0.05 * Math.sin(S.t * 1.2));
    h.drawEarth(ctx, ex, ey, R * (1 + 0.008 * Math.sin(S.t * 1.6)), S.t, { darkRatio: 0.3, aurora: aur });
}

// magnetized plasma bubble (CME) with swirling internal vectors
function bubble(cx, cy, r, o = {}) {
    const t = S.t;
    const base = o.base || M(C.coral, C.amber, 0.3);
    const form = o.form === undefined ? 1 : o.form;
    const w = o.align === undefined ? 0.0 : o.align;
    const dirA = o.dirAng === undefined ? -Math.PI / 2 : o.dirAng;
    h.glow(ctx, cx, cy, r * 2.4, base, 0.36 * form);
    const pts = [];
    for (let i = 0; i < 72; i++) {
        const th = (i / 72) * TAU;
        const rr = r * (1 + 0.05 * Math.sin(3 * th + t * 1.4) + 0.035 * Math.sin(5 * th - t * 2.1) + 0.02 * Math.sin(7 * th + t * 3.0));
        pts.push([cx + Math.cos(th) * rr * 1.1, cy + Math.sin(th) * rr * 0.95]);
    }
    const path = polyPath(pts);
    SH(path, base, { dark: M(base, C.violet, 0.6), lite: M(base, '#fff3d0', 0.6) });
    ctx.save();
    ctx.beginPath();
    path(ctx);
    ctx.clip();
    ctx.fillStyle = RGr(cx - r * 0.25, cy - r * 0.3, 0, r * 1.25, [[0, A('#ffffff', 0.25)], [0.5, A(base, 0)], [1, A(C.violet, 0.4)]]);
    ctx.fillRect(cx - r * 1.4, cy - r * 1.4, r * 2.8, r * 2.8);
    // twisted flux-rope loops
    for (let j = 0; j < 5; j++) {
        const rho = r * (0.22 + 0.15 * j);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(t * (0.45 + 0.15 * j) * (j % 2 ? -1 : 1) + j);
        ctx.scale(1.1, 0.55 + 0.09 * j);
        ctx.beginPath();
        ctx.arc(0, 0, rho, 0, TAU);
        ctx.strokeStyle = A(M(base, '#ffffff', 0.55), 0.55);
        ctx.lineWidth = 3.2;
        ctx.setLineDash([18, 12]);
        ctx.lineDashOffset = -t * 46 * (j % 2 ? -1 : 1);
        ctx.stroke();
        ctx.restore();
    }
    // vector field (swirl blended with the bulk Bz direction)
    const gs = r * 0.36;
    for (let gx = -3; gx <= 3; gx++) {
        for (let gy = -3; gy <= 3; gy++) {
            const px = gx * gs, py = gy * gs;
            const d = Math.hypot(px, py);
            if (d > r * 0.82) continue;
            const sw = Math.atan2(py, px) + Math.PI / 2 + 0.5 * Math.sin(t * 0.8 + d * 0.02);
            let vx = Math.cos(sw) * (1 - w) + Math.cos(dirA) * w;
            let vy = Math.sin(sw) * (1 - w) + Math.sin(dirA) * w;
            const m = Math.hypot(vx, vy) || 1;
            vx /= m; vy /= m;
            const L = r * 0.17 * (0.85 + 0.15 * Math.sin(t * 2 + gx + gy));
            h.arrow(ctx, cx + px - vx * L, cy + py - vy * L, cx + px + vx * L, cy + py + vy * L, C.foam, 3, 0.7 * form);
        }
    }
    const rr = rng(77);
    for (let i = 0; i < 26; i++) {
        const ang = rr() * TAU + t * (0.4 + rr() * 0.8), rad = r * (0.15 + rr() * 0.7);
        circle(cx + Math.cos(ang) * rad * 1.05, cy + Math.sin(ang) * rad * 0.9, 2 + rr() * 2.5, A(C.foam, 0.65));
    }
    ctx.restore();
}

// big Bz arrow
function bzArrow(x, y, ang, len, col, a = 1) {
    const dx = Math.cos(ang) * len / 2, dy = Math.sin(ang) * len / 2;
    h.arrow(ctx, x - dx, y - dy, x + dx, y + dy, A(col, 0.25), 30, a * 0.5);
    h.arrow(ctx, x - dx, y - dy, x + dx, y + dy, col, 14, a);
}

// potential-flow-like displacement of a straight stream around an obstacle ellipse
function flowY(x, y0, ob) {
    const d = y0 - ob.cy, s = d < 0 ? -1 : 1;
    const d0 = Math.max(Math.abs(d), ob.b * 0.1);
    const u = (x - ob.cx) / ob.a;
    const hh = u > -1 && u < 1 ? ob.b * Math.pow(1 - u * u, 0.8) : 0;
    return ob.cy + s * Math.sqrt(d0 * d0 + hh * hh);
}
function plasmaFlow(ob, o) {
    const t = S.t, r = rng(o.seed || 7);
    const span = o.x1 - o.x0;
    for (let i = 0; i < o.n; i++) {
        const y0 = ob.cy + (r() * 2 - 1) * o.spread;
        const ph = r(), sp = o.speed * (0.75 + 0.5 * r()), sz = 3 + r() * 3.5;
        const enter = r() < 0.7 && Math.abs(y0 - ob.cy) < ob.b * 0.8;
        const col = o.cols[i % o.cols.length];
        const x = o.x0 + fr(ph + (t * sp) / span) * span;
        for (let j = 0; j < 9; j++) {
            const xx = x - j * 11;
            if (xx < o.x0) break;
            let yy = flowY(xx, y0, ob), al = 1;
            if (o.pen > 0 && enter) {
                const w = o.pen * sm((xx - (ob.cx - ob.a * 0.95)) / (ob.a * 0.7));
                yy = lerp(yy, o.ey + (y0 - o.ey) * 0.1, w);
                const dist = Math.hypot(xx - o.ex, yy - o.ey);
                al = clamp((dist - o.R) / 40, 0, 1);
                if (xx > o.ex) al *= 1 - w;
            }
            const edge = clamp((xx - o.x0) / 80, 0, 1) * clamp((o.x1 - xx) / 120, 0, 1);
            if (j === 0 && al * edge > 0.1) h.glow(ctx, xx, yy, sz * 3, col, 0.45 * al * edge);
            circle(xx, yy, sz * (1 - j * 0.08), A(col, 0.85 * (1 - j / 9) * al * edge));
        }
    }
}

function sparks(g, inten) {
    const t = S.t;
    for (let k = 0; k < 3; k++) {
        const ph = fr(t * 0.5 + k / 3);
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(g.cx, g.ey, g.rx * (1 + ph * 0.18), g.ry * (1 + ph * 0.18), 0, Math.PI * 0.62, Math.PI * 1.38);
        ctx.strokeStyle = A(C.coral, (1 - ph) * 0.55 * inten);
        ctx.lineWidth = 5 * (1 - ph) + 1;
        ctx.stroke();
        ctx.restore();
    }
    for (let i = 0; i < 48; i++) {
        const ph = fr(t * 0.9 + hash(i * 7.1));
        const th = Math.PI + (hash(i * 3.3 + 1) - 0.5) * 1.5;
        const bx = g.cx + g.rx * Math.cos(th), by = g.ey + g.ry * Math.sin(th);
        const dx = Math.cos(th), dy = Math.sin(th);
        const d = ph * (60 + hash(i + 9) * 70);
        const px = bx + dx * d + Math.sin(i + t * 3) * 6, py = by + dy * d + Math.cos(i * 1.7 + t * 3) * 6;
        const al = (1 - ph) * inten;
        const col = i % 3 ? C.coral : C.gold;
        if (i % 4 === 0) h.glow(ctx, px, py, 20, col, 0.7 * al);
        strokePts([[px, py], [px - dx * 12, py - dy * 12]], col, 3, al);
        circle(px, py, 2.4 * (1 - ph) + 0.8, A('#ffffff', al));
    }
}

// =====================================================================
//  S37 — clean cosmos lab frame
// =====================================================================
function s37(th) {
    const sunX = 120, sunY = 560, sunR = 310;
    const ex = 1430, ey = 560, R = 92;
    frame(th, (l, u) => ({ x: lerp(30, -50, u), y: lerp(10, -12, u), zoom: lerp(1.0, 1.07, easeInOut(u)) }), (lt) => {
        const t = S.t;
        h.glow(ctx, sunX, sunY, sunR * 2.4, C.gold, 0.2 + 0.1 * beat());
        h.drawSun(ctx, sunX, sunY, sunR * (1 + 0.012 * Math.sin(t * 1.3)), t, 1);
        // gentle solar wind
        h.drawBezierFlow(ctx, 440, 430, 700, 330, 900, 400, 1090, 470, t, C.gold, 12, 3.5, 0.18);
        h.drawBezierFlow(ctx, 450, 560, 700, 560, 900, 560, 1040, 560, t, C.peach, 12, 3.5, 0.15);
        h.drawBezierFlow(ctx, 440, 700, 700, 800, 900, 730, 1090, 650, t, C.gold, 12, 3.5, 0.2);
        const grow = spring(prog(lt, 0.3, 2.8), 4.5, 7);
        magnetosphere(ex, ey, R, { cd: 1, tail: 1.9, grow, shock: true, shockA: prog(lt, 2, 3.4), wob: 0.05 });
        earthAt(ex, ey, R);
        h.drawBezierFlow(ctx, 1500, 150, 1560, 300, 1520, 420, 1460, 470, t, C.sky, 8, 3, 0.2);
    });
    const p1 = pop(1.1), p2 = pop(1.8), p3 = pop(2.6), p4 = pop(3.6);
    const sP = proj(300, 900), eP = proj(ex, ey + R * 2.2);
    PL('THE SUN', sP[0], sP[1] + p1.dy, { a: p1.a, border: C.gold });
    PL('EARTH', eP[0], eP[1] + p2.dy, { a: p2.a, border: C.sky });
    const fT = proj(ex - 212, ey - 149), fP = proj(ex - 400, ey - 330);
    if (p3.a > 0.02) {
        leader(fP[0] + 120, fP[1] + 20, fT[0], fT[1], C.cyan, p3.a);
        PL("EARTH'S MAGNETIC FIELD", fP[0], fP[1] + p3.dy, { a: p3.a, border: C.cyan });
    }
    const wP = proj(740, 800);
    PL('SOLAR WIND  ·  CALM', wP[0], wP[1] + p4.dy, { a: p4.a, border: C.gold, size: 24 });
    hud('MAGNETISM DECIDES', 'A light show... or a disaster', C.cyan);
}

// =====================================================================
//  S38 — plasma bubble forms
// =====================================================================
function s38(th) {
    const sunX = 120, sunY = 560, sunR = 310;
    const ex = 1700, ey = 560, R = 70;
    let bx = 0, by = 560, br = 0;
    frame(th, (l, u) => ({ x: lerp(80, -240, easeInOut(u)), y: lerp(0, 10, u), zoom: lerp(1.0, 1.05, u) }), (lt) => {
        const t = S.t;
        h.glow(ctx, sunX, sunY, sunR * 2.5, C.amber, 0.28);
        h.drawSun(ctx, sunX, sunY, sunR * (1 + 0.012 * Math.sin(t * 1.3)), t, 1.15);
        // prominence loops
        for (let i = 0; i < 3; i++) {
            const a = clamp(prog(lt, 0.0 + i * 0.25, 0.9 + i * 0.25), 0, 1) * (1 - clamp(prog(lt, 3, 4.5), 0, 1));
            if (a < 0.01) continue;
            const yy = 500 + i * 60;
            ctx.save();
            ctx.beginPath();
            ctx.moveTo(400, yy);
            ctx.bezierCurveTo(470 + 90 * a, yy - 130, 520 + 100 * a, yy + 130, 440 + 160 * a, yy + 30);
            ctx.strokeStyle = A(C.gold, 0.8 * a);
            ctx.lineWidth = 10;
            ctx.lineCap = 'round';
            ctx.stroke();
            ctx.strokeStyle = A('#ffffff', 0.6 * a);
            ctx.lineWidth = 3;
            ctx.stroke();
            ctx.restore();
        }
        const e = easeInOut(prog(lt, 0.9, 6.9));
        const form = spring(prog(lt, 0.2, 2.6), 4.2, 7);
        bx = lerp(470, 1060, e);
        br = 16 + 186 * clamp(form, 0, 1.12);
        h.drawBezierFlow(ctx, bx - br, by - 40, bx - br - 150, by - 120, bx - br - 250, by - 60, 380, by - 20, t, C.gold, 10, 3, 0.2);
        // projected path toward Earth
        if (lt > 2) {
            const pa = clamp(prog(lt, 2, 3), 0, 1) * (0.55 + 0.25 * Math.sin(t * 3));
            ctx.save();
            ctx.setLineDash([14, 14]);
            ctx.lineDashOffset = -t * 40;
            ctx.beginPath(); ctx.moveTo(bx + br + 30, by); ctx.lineTo(ex - 380, by);
            ctx.strokeStyle = A(C.sky, 0.6 * pa); ctx.lineWidth = 4; ctx.stroke();
            ctx.restore();
            h.arrow(ctx, ex - 470, by, ex - 380, by, C.sky, 8, pa);
        }
        bubble(bx, by, br, { form: clamp(form, 0, 1), align: 0.0 });
        magnetosphere(ex, ey, R, { cd: 1, tail: 1.6, shells: [1.6, 2.4, 3.2, 4.0], shock: true, wob: 0.04 });
        earthAt(ex, ey, R);
    });
    const p1 = pop(1.6), p2 = pop(2.8), p3 = pop(4.0), p4 = pop(5.2);
    const b = proj(bx, by);
    PL('CME  ·  1 BILLION TONS', b[0], b[1] - br * 1.05 - 60 + p1.dy, { a: p1.a, border: C.amber });
    PL('TANGLED MAGNETIC FIELD', b[0], b[1] + br * 1.05 + 62 + p2.dy, { a: p2.a, border: C.lav });
    const eP = proj(1700, 560 + 150);
    PL('EARTH', eP[0], eP[1] + p3.dy, { a: p3.a, border: C.sky });
    PL('Coronal Mass Ejection', 96, 930 + p4.dy, { a: p4.a, border: C.magenta, size: 24 }, 'l');
    hud('THE STORM', 'Magnetized plasma, launched at Earth', C.amber);
}

// =====================================================================
//  S39 / S40 — Bz north vs Bz south
// =====================================================================
function bzCase(th, south) {
    const ex = 1300, ey = 560, R = 96;
    let mag = null;
    const bxx = 340, byy = 560, brr = 178;
    frame(th, (l, u) => ({ x: lerp(20, -40, u), y: lerp(0, 8, u), zoom: lerp(1.0, 1.05, easeInOut(u)) }), (lt) => {
        const t = S.t;
        const flip = south ? easeInOut(prog(lt, 0.7, 2.1)) : 0;
        const pen = south ? sm(prog(lt, 2.1, 4.3)) : 0;
        const cd = south ? lerp(1, 0.76, sm(prog(lt, 2.2, 5.5))) : 1;
        const wob = south ? 0.9 * sm(prog(lt, 2.8, 4.5)) : 0.03;
        const base = south ? M(C.coral, C.magenta, 0.35) : M(C.amber, C.coral, 0.2);
        h.glow(ctx, 0, 560, 600, south ? C.coral : C.amber, 0.22);
        mag = magnetosphere(ex, ey, R, { cd, tail: 1.8, shock: true, wob, shockCol: south ? C.coral : C.sky });
        const ob = { cx: mag.cx, cy: ey, a: mag.rx, b: mag.ry };
        plasmaFlow(ob, {
            n: 70, x0: bxx + brr * 0.6, x1: 1860, spread: 320, speed: 150, seed: south ? 21 : 11,
            cols: south ? [C.coral, C.gold, C.peach] : [C.gold, C.peach, C.sky], pen, ex, ey, R,
        });
        bubble(bxx, byy, brr, { base, align: 1, dirAng: -Math.PI / 2 + Math.PI * flip });
        bzArrow(bxx, byy, -Math.PI / 2 + Math.PI * flip + 0.04 * Math.sin(t * 2), 250, C.foam);
        if (south) {
            sparks(mag, sm(prog(lt, 2.0, 3.4)) * (0.85 + 0.15 * beat()));
            h.glow(ctx, mag.shockX + 40, ey, 160, C.coral, 0.35 * sm(prog(lt, 2.2, 3.6)));
        } else {
            // water-on-boulder ripples at the shock nose
            for (let k = 0; k < 3; k++) {
                const ph = fr(t * 0.45 + k / 3);
                ctx.save();
                ctx.beginPath();
                ctx.ellipse(mag.cx, ey, mag.rx * (1 + ph * 0.1), mag.ry * (1 + ph * 0.1), 0, Math.PI * 0.7, Math.PI * 1.3);
                ctx.strokeStyle = A(C.sky, (1 - ph) * 0.4);
                ctx.lineWidth = 4;
                ctx.stroke();
                ctx.restore();
            }
        }
        // Earth's own field direction on the dayside (always points north)
        const fx = mag.noseX + 4;
        h.arrow(ctx, fx, ey + 80, fx, ey - 80, C.sky, 10, 0.95);
        earthAt(ex, ey, R);
    });
    const p1 = pop(0.5), p2 = pop(1.5), p3 = pop(3.0), p4 = pop(4.6);
    PL(south ? 'CASE 2' : 'CASE 1', 1824, 168 + p1.dy, { a: p1.a, border: south ? C.coral : C.emerald, size: 30 }, 'r');
    const bP = proj(bxx, byy);
    const lab = south ? 'Bz  SOUTH' : 'Bz  NORTH';
    PL(lab, bP[0], bP[1] + brr * 1.12 + 56 + p2.dy, { a: p2.a, border: south ? C.coral : C.gold });
    const noseP = proj(mag ? mag.noseX : 900, ey - 130);
    if (south) {
        PL('OPPOSITE FIELDS', noseP[0] + 40, noseP[1] - 170 + p3.dy, { a: p3.a, border: C.coral });
        PL('BOW SHOCK IGNITES', noseP[0] + 40, 880 + p4.dy, { a: p4.a, border: C.gold, size: 24 });
        const gv = sm(prog(S.lt, 1.0, 2.2));
        ctx.save();
        h.ringGauge(ctx, 1690, 800, 62, gv * 80, { max: 100, col: C.coral, bg: A(C.slate, 0.8), lw: 12, label: 'Bz' });
        ctx.restore();
    } else {
        PL('ALIGNED  =  DEFLECTED', noseP[0] + 60, noseP[1] - 170 + p3.dy, { a: p3.a, border: C.emerald });
        PL('LIKE WATER PARTING AROUND A BOULDER', 960, 940 + p4.dy, { a: p4.a, border: C.sky, size: 24 });
    }
    hud(south ? 'CASE 2  ·  Bz SOUTH' : 'CASE 1  ·  Bz NORTH',
        south ? 'Opposite fields: the bumper cracks' : 'Aligned fields: the storm slides past',
        south ? C.coral : C.emerald);
}
function s39(th) { bzCase(th, false); }
function s40(th) { bzCase(th, true); }

// =====================================================================
//  S41 — magnetic reconnection: snap, twist, unzip
// =====================================================================
function s41(th) {
    const X = [1010, 540];
    const Ec = [1800, 540], ER = 330;
    const NL = 5;
    frame(th, (l, u) => ({ x: lerp(10, -30, u), y: lerp(0, 6, u), zoom: lerp(1.0, 1.08, easeInOut(u)) }), (lt) => {
        const t = S.t;
        const q = prog(lt, 1.0, 5.6);
        h.glow(ctx, 160, 540, 760, C.coral, 0.22);
        h.glow(ctx, Ec[0] - ER, 540, 520, C.cyan, 0.22);
        h.drawEarth(ctx, Ec[0], Ec[1], ER, t, { darkRatio: 0.25, aurora: 0 });
        // stormy IMF swirl particles on the left
        for (let i = 0; i < 26; i++) {
            const y = 140 + hash(i * 2.1) * 800;
            const x = ((hash(i * 5.3) * 700 + t * (60 + hash(i) * 50)) % 760) + 60;
            circle(x, y, 3 + hash(i + 4) * 3, A(C.coral, 0.5 * (1 - x / 900)));
        }
        let flash = 0;
        for (let i = 0; i < NL; i++) {
            const TL = [300 + i * 28, 250 + i * 40], BL = [300 + i * 28, 830 - i * 40];
            const ang = ((-112 - 9 * i) * Math.PI) / 180;
            const EN = [Ec[0] + ER * Math.cos(ang), Ec[1] + ER * Math.sin(ang)];
            const ES = [EN[0], 2 * Ec[1] - EN[1]];
            const qi = clamp(q * 1.55 - i * 0.15, 0, 1);
            const g0 = 60 + i * 34;
            const gap = g0 * (1 - sm(qi / 0.45)) + 3;
            const s2 = sm((qi - 0.42) / 0.16);
            const s1 = 1 - s2;
            const ph2 = sm((qi - 0.5) / 0.5);
            if (i === 2) flash = Math.exp(-Math.pow((qi - 0.5) / 0.1, 2));
            if (s1 > 0.01) {
                const cxI = (X[0] - gap - 0.25 * TL[0]) / 0.75;
                const cxE = (X[0] + gap - 0.25 * EN[0]) / 0.75;
                const imf = () => {
                    ctx.beginPath();
                    ctx.moveTo(TL[0], TL[1]);
                    ctx.bezierCurveTo(cxI, X[1] - 300, cxI, X[1] + 300, BL[0], BL[1]);
                };
                const ear = () => {
                    ctx.beginPath();
                    ctx.moveTo(ES[0], ES[1]);
                    ctx.bezierCurveTo(cxE, X[1] + 300, cxE, X[1] - 300, EN[0], EN[1]);
                };
                ctx.save();
                ctx.lineCap = 'round';
                imf(); ctx.strokeStyle = A(C.coral, 0.12 * s1); ctx.lineWidth = 14; ctx.stroke();
                imf(); ctx.strokeStyle = A(C.coral, 0.95 * s1); ctx.lineWidth = 4; ctx.stroke();
                imf(); ctx.setLineDash([20, 18]); ctx.lineDashOffset = -t * 60; ctx.strokeStyle = A('#ffffff', 0.7 * s1); ctx.lineWidth = 2; ctx.stroke();
                ctx.setLineDash([]);
                ear(); ctx.strokeStyle = A(C.cyan, 0.12 * s1); ctx.lineWidth = 14; ctx.stroke();
                ear(); ctx.strokeStyle = A(C.cyan, 0.95 * s1); ctx.lineWidth = 4; ctx.stroke();
                ear(); ctx.setLineDash([20, 18]); ctx.lineDashOffset = -t * 60; ctx.strokeStyle = A('#ffffff', 0.7 * s1); ctx.lineWidth = 2; ctx.stroke();
                ctx.restore();
            }
            if (s2 > 0.01) {
                const Ky = X[1] - 20 - 215 * easeOut(ph2);
                const Kx = X[0] + 15 * (i - 2);
                for (const sg of [-1, 1]) {
                    const my = (y) => (sg < 0 ? y : 2 * X[1] - y);
                    const P0 = [TL[0], my(TL[1])], K = [Kx, my(Ky)], P1 = [EN[0], my(EN[1])];
                    const path = () => {
                        ctx.beginPath();
                        ctx.moveTo(P0[0], P0[1]);
                        ctx.bezierCurveTo(P0[0] + (K[0] - P0[0]) * 0.55, P0[1] + (K[1] - P0[1]) * 0.12, K[0] - (K[0] - P0[0]) * 0.2, K[1] - (K[1] - P0[1]) * 0.25, K[0], K[1]);
                        ctx.bezierCurveTo(K[0] + (P1[0] - K[0]) * 0.2, K[1] + (P1[1] - K[1]) * 0.25, P1[0] - (P1[0] - K[0]) * 0.55, P1[1] - (P1[1] - K[1]) * 0.12, P1[0], P1[1]);
                    };
                    const grad = LGr(P0[0], 0, P1[0], 0, [[0, A(C.coral, 1)], [0.55, A(C.magenta, 1)], [1, A(C.cyan, 1)]]);
                    ctx.save();
                    ctx.lineCap = 'round';
                    ctx.globalAlpha = s2;
                    path(); ctx.strokeStyle = grad; ctx.globalAlpha = 0.14 * s2; ctx.lineWidth = 14; ctx.stroke();
                    path(); ctx.strokeStyle = grad; ctx.globalAlpha = 0.95 * s2; ctx.lineWidth = 4; ctx.stroke();
                    path(); ctx.setLineDash([20, 18]); ctx.lineDashOffset = -t * 70; ctx.strokeStyle = '#ffffff'; ctx.globalAlpha = 0.65 * s2; ctx.lineWidth = 2; ctx.stroke();
                    ctx.restore();
                    h.glow(ctx, K[0], K[1], 38, C.gold, 0.55 * s2 * (1 - ph2 * 0.5));
                }
            }
        }
        // X-point
        const xa = 0.25 + 0.75 * flash;
        h.glow(ctx, X[0], X[1], 120 + 200 * flash, C.gold, 0.35 * xa + 0.1 * beat());
        h.glow(ctx, X[0], X[1], 50 + 60 * flash, '#ffffff', 0.6 * flash);
        // outflow jets
        const ja = sm(q * 2.2 - 0.9);
        for (let i = 0; i < 18; i++) {
            const ph = fr(t * 0.55 + hash(i * 1.7));
            const dir = i % 2 ? 1 : -1;
            const px = X[0] + (hash(i + 3) - 0.5) * 80 + (ph * 140 * (hash(i + 8) - 0.3));
            const py = X[1] + dir * ph * 330;
            h.glow(ctx, px, py, 14, C.gold, 0.6 * (1 - ph) * ja);
            circle(px, py, 3.5 * (1 - ph) + 1, A('#ffffff', (1 - ph) * ja));
        }
        // field directions
        h.arrow(ctx, 410, 440, 410, 640, C.coral, 10, 0.95);
        h.arrow(ctx, 1380, 640, 1380, 440, C.cyan, 10, 0.95);
    });
    const p1 = pop(0.5), p2 = pop(0.9), p3 = pop(2.6), p4 = pop(4.3);
    const a = proj(410, 760), b = proj(1380, 760);
    PL('STORM FIELD: SOUTH', a[0] + 30, a[1] + p1.dy, { a: p1.a, border: C.coral });
    PL('EARTH FIELD: NORTH', b[0] - 10, b[1] + p2.dy, { a: p2.a, border: C.cyan });
    const c = proj(1010, 250);
    PL('FIELD LINES SNAP', c[0], c[1] + p3.dy, { a: p3.a, border: C.gold });
    PL('PEELING OPEN LIKE A ZIPPER', 960, 930 + p4.dy, { a: p4.a, border: C.magenta, size: 26 });
    hud('MAGNETIC RECONNECTION', 'Field lines snap, twist and peel open', C.magenta);
}

// =====================================================================
//  S42 — polar cusps + aurora ribbons
// =====================================================================
function aurora(cx, cy, rx, ry, hgt, seed, inten) {
    const t = S.t;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 3; k++) {
        const n = 44, top = [], bot = [];
        for (let i = 0; i <= n; i++) {
            const u = i / n, ang = Math.PI * (0.04 + 0.92 * u);
            const xb = cx - rx * Math.cos(ang) * (1 + 0.15 * k), yb = cy + ry * Math.sin(ang) * (1 + 0.2 * k);
            const hh = hgt * (0.5 + 0.5 * Math.sin(u * (6 + k * 2) + t * (1.1 + 0.3 * k) + seed)) * (0.65 + 0.35 * Math.sin(t * 0.7 + k * 2 + seed)) * (0.55 + 0.45 * Math.sin(u * Math.PI));
            const sway = Math.sin(u * 9 + t * 1.4 + k) * 14;
            bot.push([xb, yb]);
            top.push([xb + sway, yb - Math.abs(hh) - hgt * 0.12]);
        }
        const poly = bot.concat(top.slice().reverse());
        ctx.beginPath();
        polyPath(poly)(ctx);
        ctx.fillStyle = LGr(0, cy - hgt * 1.3, 0, cy + ry * 1.3, [[0, A(C.magenta, 0)], [0.35, A(C.lav, 0.3 * inten)], [0.7, A(C.water, 0.5 * inten)], [1, A(C.emerald, 0.75 * inten)]]);
        ctx.fill();
        for (let i = 0; i <= n; i += 2) {
            ctx.beginPath(); ctx.moveTo(bot[i][0], bot[i][1]); ctx.lineTo(top[i][0], top[i][1]);
            ctx.strokeStyle = A(C.water, 0.22 * inten); ctx.lineWidth = 2; ctx.stroke();
        }
        strokePts(bot, C.water, 5, 0.8 * inten);
    }
    ctx.restore();
}
function s42(th) {
    const ex = 1060, ey = 650, R = 250, cd = 0.82;
    frame(th, (l, u) => ({ x: lerp(30, -20, u), y: lerp(30, 90, easeInOut(u)), zoom: lerp(1.0, 1.13, easeInOut(u)) }), (lt) => {
        const t = S.t;
        h.glow(ctx, ex, ey, 760, C.violet, 0.3);
        magnetosphere(ex, ey, R, { cd, tail: 1.5, shells: [1.7, 2.3, 3.0], wob: 0.5 });
        earthAt(ex, ey, R, 0.9);
        // funnels
        const cols = [C.sky, C.water, C.lav];
        [[-1], [1]].forEach(([hemi]) => {
            [5, 7, 10].forEach((L, li) => {
                const lamS = Math.acos(Math.sqrt(Math.min(1, 3.2 / L))), lamE = Math.acos(Math.sqrt(1 / L));
                const fp = [];
                for (let n = 0; n <= 24; n++) {
                    const lam = lamS + ((lamE - lamS) * n) / 24;
                    const r = L * R * Math.cos(lam) * Math.cos(lam);
                    fp.push([ex - r * Math.cos(lam) * cd, ey + hemi * r * Math.sin(lam)]);
                }
                const sp = [ex - 960, ey + hemi * (380 + li * 90)];
                const path = [];
                for (let n = 0; n < 10; n++) {
                    const u = n / 10;
                    path.push([lerp(sp[0], fp[0][0], easeInOut(u)), lerp(sp[1], fp[0][1], u) + hemi * Math.sin(Math.PI * u) * 70]);
                }
                const P = path.concat(fp);
                strokePts(fp, cols[li], 9, 0.1);
                strokePts(fp, cols[li], 3, 0.6, [14, 10], -t * 40);
                for (let i = 0; i < 12; i++) {
                    const s = fr(hash(li * 11 + i + (hemi > 0 ? 50 : 0)) + t * 0.1) * (P.length - 1);
                    for (let j = 0; j < 7; j++) {
                        const sj = s - j * 0.55;
                        if (sj < 0) break;
                        const i0 = Math.floor(sj), f = sj - i0;
                        const p0 = P[i0], p1 = P[Math.min(i0 + 1, P.length - 1)];
                        const x = lerp(p0[0], p1[0], f), y = lerp(p0[1], p1[1], f);
                        if (j === 0) h.glow(ctx, x, y, 14, cols[li], 0.55);
                        circle(x, y, 3.8 * (1 - j * 0.11), A(i % 2 ? C.foam : cols[li], 0.9 * (1 - j / 7)));
                    }
                }
                const lp = fp[fp.length - 1];
                h.glow(ctx, lp[0], lp[1], 60 + 20 * Math.sin(t * 3 + li), C.water, 0.4);
            });
        });
        const inten = sm(prog(lt, 1.0, 3.0)) * (0.9 + 0.1 * beat());
        aurora(ex - 8, ey - R * 0.93, R * 0.55, R * 0.16, R * 0.62, 1.3, inten);
        ctx.save();
        ctx.translate(0, 2 * ey);
        ctx.scale(1, -1);
        aurora(ex - 8, ey - R * 0.93, R * 0.55, R * 0.16, R * 0.5, 4.1, inten * 0.85);
        ctx.restore();
    });
    const p1 = pop(0.6), p2 = pop(2.2), p3 = pop(4.0);
    const cu = proj(1060 - 250 * 0.34 * 0.82 - 210, 650 - 250 * 0.94 - 120);
    PL('POLAR CUSP', cu[0] - 80, cu[1] - 10 + p1.dy, { a: p1.a, border: C.sky });
    const au = proj(1060 + 150, 650 - 250 * 0.93 - 190);
    PL('AURORA RIBBONS', au[0] + 120, au[1] - 20 + p2.dy, { a: p2.a, border: C.water });
    PL('A LIGHT SHOW  ...  THIS TIME', 960, 940 + p3.dy, { a: p3.a, border: C.emerald, size: 26 });
    hud('THE LIGHT SHOW', 'Particles funnel down the polar cusps', C.water);
}

// =====================================================================
//  S43 — camera drops to the crust: induced ground rings
// =====================================================================
function s43(th) {
    let Y0 = 600;
    const rc = [420, 960, 1500];
    frame(th, (l, u) => ({ x: lerp(-20, 20, u), y: lerp(-30, 0, easeOut(prog(l, 0, 2.6))), zoom: lerp(1.08, 1.0, easeOut(prog(l, 0, 3.0))) }), (lt) => {
        const t = S.t;
        const e = easeInOut(prog(lt, 0, 2.6));
        Y0 = lerp(660, 540, e);
        const Rg = lerp(1500, 16000, Math.pow(e, 1.5));
        const edge = (x, off) => {
            const dx = x - 960;
            return Y0 + off + (Rg - Math.sqrt(Math.max(0, Rg * Rg - dx * dx)));
        };
        const band = (o0, o1, style, wav) => {
            ctx.beginPath();
            for (let x = -400; x <= 2320; x += 40) {
                const y = edge(x, o0) + wav * Math.sin(x * 0.006 + o0);
                if (x === -400) ctx.moveTo(x, y); else ctx.lineTo(x, y);
            }
            for (let x = 2320; x >= -400; x -= 40) {
                const y = o1 > 5000 ? H + 400 : edge(x, o1) + wav * Math.sin(x * 0.006 + o1);
                ctx.lineTo(x, y);
            }
            ctx.closePath();
            ctx.fillStyle = style;
            ctx.fill();
        };
        // sky glow + moving field lines
        h.glow(ctx, 300, Y0 - 150, 420, C.emerald, 0.16 + 0.05 * Math.sin(t));
        h.glow(ctx, 1600, Y0 - 200, 480, C.cyan, 0.12);
        ctx.save();
        ctx.beginPath(); ctx.rect(-400, -200, 2800, Y0 + 100); ctx.clip();
        for (let i = 0; i < 5; i++) {
            const pts = [];
            const base = Y0 - 140 - i * 72;
            for (let x = -50; x <= 1970; x += 24) {
                pts.push([x, base + (28 + i * 6) * Math.sin(x * 0.0045 + t * (1.1 + 0.2 * i) + i * 1.3) + 30 * Math.sin(x * 0.011 - t * 0.8)]);
            }
            strokePts(pts, C.cyan, 10, 0.08 * (1 - i * 0.1));
            strokePts(pts, C.cyan, 3.2, 0.85 - i * 0.1, [24, 16], -t * 50);
        }
        for (let j = 0; j < 7; j++) {
            const x = 130 + j * 275, dy = Math.sin(t * 3 + j * 0.9) * 36;
            h.arrow(ctx, x, Y0 - 300 - dy, x, Y0 - 300 + dy, C.sky, 6, 0.55);
        }
        ctx.restore();
        // limb glow
        ctx.beginPath();
        for (let x = -400; x <= 2320; x += 40) { const y = edge(x, 0); if (x === -400) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
        ctx.strokeStyle = A(C.cyan, 0.15 + 0.3 * (1 - e)); ctx.lineWidth = 26; ctx.stroke();
        // crust strata
        band(0, 170, LGr(0, Y0, 0, Y0 + 170, [[0, '#4A5BB5'], [1, '#2B3680']]), 0);
        band(170, 300, '#212B6B', 6);
        band(300, 450, '#1A2158', 9);
        band(450, 650, '#2B1A55', 9);
        band(650, 9000, '#3D1662', 6);
        // rim light on surface
        ctx.beginPath();
        for (let x = -400; x <= 2320; x += 40) { const y = edge(x, 0); if (x === -400) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
        ctx.strokeStyle = A('#ffffff', 0.35); ctx.lineWidth = 3; ctx.stroke();
        // plane grid
        ctx.save();
        ctx.beginPath(); ctx.rect(-400, Y0 - 100, 2800, 600); ctx.clip();
        for (const off of [22, 52, 95, 150]) {
            const pts = [];
            for (let x = -400; x <= 2320; x += 40) pts.push([x, edge(x, off)]);
            strokePts(pts, '#ffffff', 2, 0.12);
        }
        for (let i = -6; i <= 12; i++) {
            const xb = 960 + (i - 3) * 240;
            strokePts([[960 + (xb - 960) * 0.35, edge(960 + (xb - 960) * 0.35, 0)], [xb, edge(xb, 170)]], '#ffffff', 2, 0.1);
        }
        ctx.restore();
        // layer-lines in the cutaway
        for (let i = 0; i < 4; i++) {
            const o = [170, 300, 450, 650][i];
            const pts = [];
            for (let x = -400; x <= 2320; x += 40) pts.push([x, edge(x, o) + (i < 3 ? 6 + i * 3 : 6) * Math.sin(x * 0.006 + o)]);
            strokePts(pts, '#ffffff', 2, 0.1);
        }
        // induced rings
        const ringA = sm(prog(lt, 1.8, 3.0));
        rc.forEach((cx, ci) => {
            const cy = edge(cx, 92);
            for (let k = 0; k < 3; k++) {
                const ph = fr(t * 0.35 + k / 3 + ci * 0.3);
                const rx = lerp(18, 330, ph), ry = rx * 0.2;
                const al = (1 - ph) * ringA;
                ctx.save();
                ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU);
                ctx.strokeStyle = A(C.gold, 0.15 * al); ctx.lineWidth = 14 * (1 - ph) + 3; ctx.stroke();
                ctx.strokeStyle = A(C.gold, 0.95 * al); ctx.lineWidth = 4 * (1 - ph) + 1; ctx.stroke();
                ctx.restore();
                const an = t * 2.4 * (ci % 2 ? -1 : 1) + k * 2;
                const dx = cx + rx * Math.cos(an), dy = cy + ry * Math.sin(an);
                h.glow(ctx, dx, dy, 16, C.gold, 0.7 * al);
                circle(dx, dy, 3.5, A('#ffffff', al));
            }
            circle(cx, cy, 8 * ringA + 0.1, A(C.gold, 0.95));
            h.glow(ctx, cx, cy, 70, C.gold, 0.3 * ringA);
            h.drawBezierFlow(ctx, cx, Y0 - 190, cx + 60, Y0 - 110, cx - 50, Y0 - 30, cx, cy - 8, t, C.gold, 7, 3.2, 0.3);
        });
    });
    const p1 = pop(1.6), p2 = pop(3.0), p3 = pop(4.6);
    const a = proj(1380, Y0 - 330);
    PL('MOVING MAGNETIC FIELD', a[0], a[1] + p1.dy, { a: p1.a, border: C.cyan });
    const b = proj(960, 930);
    PL('INDUCES AN ELECTRIC CURRENT', b[0], b[1] + p2.dy, { a: p2.a, border: C.gold });
    const c = proj(1560, 800);
    PL('GEOELECTRIC RIPPLES', c[0] + 100, c[1] + p3.dy, { a: p3.a, border: C.amber, size: 24 });
    hud("FARADAY'S LAW", 'A moving magnetic field creates current', C.gold);
}

// =====================================================================
//  S44 — power lines as giant antennas
// =====================================================================
function pylon(x, baseY, sc) {
    const top = baseY - 430 * sc;
    const body = polyPath([[x - 58 * sc, baseY], [x - 12 * sc, top], [x + 12 * sc, top], [x + 58 * sc, baseY]]);
    SH(body, M(C.slate, C.indigo, 0.6), { dark: M(C.slate, '#000000', 0.2), lite: M(C.indigo, '#ffffff', 0.35) });
    for (let n = 0; n < 6; n++) {
        const y0 = baseY - (n * 70 + 10) * sc, y1 = baseY - (n * 70 + 80) * sc;
        const w0 = (58 - n * 7.6) * sc, w1 = (58 - (n + 1) * 7.6) * sc;
        strokePts([[x - w0, y0], [x + w1, y1]], C.sky, 2 * sc + 0.5, 0.35);
        strokePts([[x + w0, y0], [x - w1, y1]], C.sky, 2 * sc + 0.5, 0.35);
    }
    const arms = [[360, 90], [300, 112], [240, 90]];
    for (const [ay, len] of arms) {
        SH(h.rrect(x - len * sc, baseY - ay * sc - 7 * sc, len * 2 * sc, 14 * sc, 6 * sc), M(C.slate, C.indigo, 0.7));
        circle(x - len * sc, baseY - ay * sc + 16 * sc, 5 * sc, A(C.foam, 0.7));
        circle(x + len * sc, baseY - ay * sc + 16 * sc, 5 * sc, A(C.foam, 0.7));
    }
}
function s44(th) {
    const gy = 840;
    const px = (i) => 120 + i * 290;
    const armY = [360, 300, 240], armL = [90, 112, 90];
    frame(th, (l, u) => ({ x: lerp(60, -90, u), y: lerp(0, -10, u), zoom: lerp(1.0, 1.06, easeInOut(u)) }), (lt) => {
        const t = S.t;
        h.glow(ctx, 900, 300, 600, C.indigo, 0.35);
        // wobbling sky field
        for (let i = 0; i < 3; i++) {
            const pts = [];
            for (let x = -200; x <= 2100; x += 30) pts.push([x, 220 + i * 40 + 22 * Math.sin(x * 0.005 + t * 1.2 + i)]);
            strokePts(pts, C.cyan, 3, 0.4, [18, 14], -t * 40);
        }
        // far hills
        ctx.beginPath();
        ctx.moveTo(-300, gy);
        for (let x = -300; x <= 2300; x += 40) ctx.lineTo(x, gy - 110 - 40 * Math.sin(x * 0.004 + 1) - 30 * Math.sin(x * 0.011));
        ctx.lineTo(2300, gy); ctx.closePath();
        ctx.fillStyle = A(M(C.indigo, C.bg_deep, 0.55), 1); ctx.fill();
        // far pylons
        for (let i = -1; i < 8; i++) pylon(60 + i * 250 + 40, gy - 55, 0.45);
        // ground
        ctx.fillStyle = LGr(0, gy, 0, H + 200, [[0, '#2B3680'], [1, '#0F1536']]);
        ctx.fillRect(-400, gy, 2800, 500);
        strokePts([[-400, gy], [2400, gy]], '#ffffff', 3, 0.3);
        // wires
        const sub = { x: 1805, top: gy - 190 };
        for (let i = 0; i < 5; i++) {
            const surge = 0.5 + 0.5 * Math.sin(t * 2.2 - i * 0.9);
            for (let j = 0; j < 3; j++) {
                const x0 = px(i) + armL[j], y0 = gy - armY[j] + 10, x1 = px(i + 1) - armL[j], y1 = y0;
                const pts = [];
                for (let n = 0; n <= 28; n++) { const s = n / 28; pts.push([lerp(x0, x1, s), lerp(y0, y1, s) + 38 * 4 * s * (1 - s)]); }
                strokePts(pts, C.gold, 12, 0.07 + 0.12 * surge);
                strokePts(pts, M(C.gold, '#ffffff', 0.4), 2.6, 0.92);
                for (let d = 0; d < 4; d++) {
                    const s = fr(t * 0.35 + d / 4 + i * 0.13 + j * 0.07);
                    const x = lerp(x0, x1, s), y = lerp(y0, y1, s) + 152 * s * (1 - s);
                    h.glow(ctx, x, y, 16, C.gold, 0.6);
                    circle(x, y, 4.5, A('#fff6d0', 0.95));
                }
            }
            // antenna absorption waves
            const xm = (px(i) + px(i + 1)) / 2, ym = gy - armY[1] + 10 + 38;
            for (let k = 0; k < 3; k++) {
                const ph = fr(t * 0.55 + k / 3 + i * 0.2);
                const rad = lerp(170, 8, ph);
                ctx.save();
                ctx.beginPath(); ctx.ellipse(xm, ym, rad * 1.5, rad * 0.75, 0, 0, TAU);
                ctx.strokeStyle = A(C.cyan, Math.sin(ph * Math.PI) * 0.5); ctx.lineWidth = 3;
                ctx.setLineDash([10, 10]); ctx.lineDashOffset = -t * 30; ctx.stroke();
                ctx.restore();
            }
        }
        // wires to substation
        for (let j = 0; j < 3; j++) {
            const x0 = px(5) + armL[j], y0 = gy - armY[j] + 10, x1 = sub.x - 60 + j * 60, y1 = sub.top;
            const pts = [];
            for (let n = 0; n <= 28; n++) { const s = n / 28; pts.push([lerp(x0, x1, s), lerp(y0, y1, s) + 30 * 4 * s * (1 - s)]); }
            strokePts(pts, C.gold, 12, 0.18);
            strokePts(pts, M(C.gold, '#ffffff', 0.4), 2.6, 0.92);
            for (let d = 0; d < 4; d++) {
                const s = fr(t * 0.35 + d / 4 + j * 0.07);
                const x = lerp(x0, x1, s), y = lerp(y0, y1, s) + 120 * s * (1 - s);
                h.glow(ctx, x, y, 16, C.gold, 0.6);
                circle(x, y, 4.5, A('#fff6d0', 0.95));
            }
        }
        for (let i = 0; i < 6; i++) pylon(px(i), gy, 1);
        // substation transformer icon
        const hot = 0.25 + 0.2 * Math.sin(t * 3) + 0.35 * sm(prog(lt, 3.5, 6));
        h.glow(ctx, sub.x, gy - 70, 220, C.coral, hot);
        SH(h.rrect(sub.x - 90, gy - 125, 180, 125, 16), M(C.indigo, C.slate, 0.3));
        for (let j = 0; j < 3; j++) SH(h.rrect(sub.x - 70 + j * 60, sub.top, 20, 70, 6), M(C.peach, C.lav, 0.4));
        for (let j = 0; j < 4; j++) SH(h.rrect(sub.x - 78 + j * 46, gy - 112, 22, 92, 8), M(C.indigo, '#ffffff', 0.15), { sh: 0.3, rim: 0.3 });
        // currents rising from the ground into the pylon feet
        for (let i = 0; i < 6; i++) {
            for (let k = 0; k < 3; k++) {
                const ph = fr(t * 0.7 + k / 3 + i * 0.21);
                circle(px(i) + (k - 1) * 14, gy + 60 - ph * 80, 3.5, A(C.gold, Math.sin(ph * Math.PI) * 0.9));
            }
        }
    });
    const p1 = pop(1.0), p2 = pop(2.6), p3 = pop(4.2);
    const a = proj(900, 330);
    PL('LONG LINES  =  GIANT ANTENNAS', a[0], a[1] + p1.dy, { a: p1.a, border: C.cyan });
    const b = proj(900, 950);
    PL('DC SURGES FLOW IN', b[0] - 200, b[1] + p2.dy, { a: p2.a, border: C.gold });
    const c = proj(1700, 400);
    if (p3.a > 0.02) leader(c[0], c[1] + 34, proj(1805, 650)[0], proj(1805, 650)[1], C.coral, p3.a);
    PL('TO THE TRANSFORMER', c[0], c[1] + p3.dy, { a: p3.a, border: C.coral });
    const gv = 45 + 45 * sm(prog(S.lt, 1, 6)) + 8 * Math.sin(S.t * 2.1);
    ctx.save();
    h.ringGauge(ctx, 1700, 925, 50, gv, { max: 100, col: C.gold, bg: A(C.slate, 0.8), lw: 11, label: 'GIC' });
    ctx.restore();
    hud('GIANT ANTENNAS', 'Power lines soak up DC surges', C.gold);
}

// =====================================================================
//  High-voltage transformer (cutaway). Local units: tank 900 wide.
//  T = { heat, dc, sat, fo, bub, ins, spark, intro, cable }
// =====================================================================
function bushing(x, ceramic, metal) {
    SH(h.rrect(x - 34, -250, 68, 26, 8), metal);
    SH(h.rrect(x - 16, -392, 32, 150, 8), ceramic);
    for (let d = 0; d < 6; d++) SH(h.ell(x, -372 + d * 24, 30, 9, 0), M(ceramic, '#ffffff', 0.12), { sh: 0.3, rim: 0.4 });
    SH(h.rrect(x - 12, -424, 24, 38, 8), metal);
}
function transformer(cx, cy, s, T) {
    const t = S.t, lt = S.lt;
    const heat = T.heat || 0, dc = T.dc || 0, sat = T.sat || 0, bub = T.bub || 0, ins = T.ins || 0;
    const fo = T.fo || 0;
    const pe = (i) => (T.intro ? clamp(spring(prog(lt, i * 0.3, i * 0.3 + 1.1), 5, 8), 0, 1.15) : 1);
    const piece = (i, px, py, fn) => {
        const k = pe(i);
        if (k < 0.01) return;
        ctx.save();
        ctx.translate(px, py); ctx.scale(k, k); ctx.translate(-px, -py);
        fn();
        ctx.restore();
    };
    const hc = heatCol(heat);
    const tankBase = M(C.indigo, C.slate, 0.35);
    const ceramic = M(C.peach, C.lav, 0.3);
    const metal = M('#6B7A9C', hc, heat * 0.35);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(s, s);

    // contact shadow
    ctx.beginPath(); ctx.ellipse(70, 268, 600, 34, 0, 0, TAU); ctx.fillStyle = A('#000000', 0.35); ctx.fill();

    // heat shimmer above tank
    if (heat > 0.35) {
        for (let j = 0; j < 6; j++) {
            const pts = [];
            for (let n = 0; n <= 16; n++) {
                const y = -250 - n * 14;
                pts.push([-380 + j * 150 + 14 * Math.sin(n * 0.7 - t * 3 + j * 1.3), y]);
            }
            strokePts(pts, hc, 6, 0.28 * (heat - 0.3) * (1 - 0.0));
        }
    }

    // radiator
    piece(1, 450, 0, () => {
        SH(h.rrect(440, -140, 60, 26, 10), metal);
        SH(h.rrect(440, 100, 60, 26, 10), metal);
        for (let i = 0; i < 6; i++) SH(h.rrect(486 + i * 22, -176, 14, 336, 7), M(M(C.indigo, '#ffffff', 0.12), hc, heat * 0.45), { sh: 0.4, rim: 0.4 });
    });

    // DC cable (steady direct current) entering the left bushing
    if (T.cable) {
        const cabA = 0.35 + 0.65 * dc;
        const cab = [[-1100, -402], [-210, -402]];
        strokePts(cab, C.gold, 22, 0.1 + 0.15 * dc);
        strokePts(cab, M(C.slate, C.gold, 0.5 * dc), 12, 1);
        strokePts(cab, C.gold, 3, cabA);
        if (dc > 0.02) {
            for (let i = 0; i < 16; i++) {
                const sp = fr(i / 16 + t * 0.32);
                const x = -1100 + sp * 890;
                h.glow(ctx, x, -402, 22, C.gold, 0.55 * dc);
                circle(x, -402, 6, A('#fff3c0', dc));
            }
        }
    }

    // bushings
    piece(2, 0, -230, () => {
        for (const bx of [-210, 0, 210]) bushing(bx, ceramic, metal);
        if (dc > 0.02) {
            for (let i = 0; i < 9; i++) {
                const sp = fr(i / 9 + t * 0.45);
                const y = -402 + sp * 300;
                h.glow(ctx, -210, y, 22, C.gold, 0.55 * dc);
                circle(-210, y, 5.5, A('#fff3c0', dc));
            }
        }
    });

    piece(0, 0, 0, () => {
        // tank body + recessed window
        SH(h.rrect(-450, -230, 900, 470, 36), tankBase);
        for (const fx of [-370, 270]) SH(h.rrect(fx, 236, 100, 30, 8), M(tankBase, '#000000', 0.3), { sh: 0.3, rim: 0.3 });
        SH(h.rrect(-424, -204, 848, 428, 28), M(C.slate, C.bg_deep, 0.4), { sh: 0.5, rim: 0.3 });
        const wx = -410, wy = -190, ww = 820, wh = 400;
        ctx.save();
        ctx.beginPath(); h.rrect(wx, wy, ww, wh, 22)(ctx); ctx.clip();
        // oil
        const oilTop = M('#0E5A63', '#9A3524', heat * 0.75), oilBot = M('#0A2C3A', '#4A1420', heat * 0.7);
        ctx.fillStyle = LGr(0, wy, 0, wy + wh, [[0, oilTop], [1, oilBot]]);
        ctx.fillRect(wx, wy, ww, wh);
        h.glow(ctx, 0, 0, 440, hc, 0.12 + 0.4 * heat);
        // soft light rays through oil
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 4; i++) {
            const rx = -330 + i * 210 + Math.sin(t * 0.5 + i) * 30;
            ctx.beginPath(); ctx.moveTo(rx - 20, wy); ctx.lineTo(rx + 20, wy); ctx.lineTo(rx + 120, wy + wh); ctx.lineTo(rx + 40, wy + wh); ctx.closePath();
            ctx.fillStyle = A(C.sky, 0.04); ctx.fill();
        }
        ctx.restore();

        // iron core (ring with window)
        const coreBase = M('#3B4A6E', hc, 0.22 + 0.62 * heat);
        const corePath = (c) => {
            c.moveTo(-250, -165); c.lineTo(250, -165); c.lineTo(250, 165); c.lineTo(-250, 165); c.closePath();
            c.moveTo(-170, -105); c.lineTo(-170, 105); c.lineTo(170, 105); c.lineTo(170, -105); c.closePath();
        };
        SH(corePath, coreBase, { dark: M(coreBase, '#050818', 0.5), lite: M(coreBase, '#ffffff', 0.5) });
        for (let k = 0; k < 8; k++) {
            strokePts([[-246 + k * 10, -102], [-246 + k * 10, 102]], '#ffffff', 1.5, 0.09);
            strokePts([[172 + k * 10, -102], [172 + k * 10, 102]], '#ffffff', 1.5, 0.09);
        }
        for (let k = 0; k < 6; k++) {
            strokePts([[-246, -160 + k * 10], [246, -160 + k * 10]], '#ffffff', 1.5, 0.08);
            strokePts([[-246, 108 + k * 10], [246, 108 + k * 10]], '#ffffff', 1.5, 0.08);
        }

        // magnetic flux in the core (shoved off-centre by DC)
        const fc = M(C.cyan, C.coral, sat * 0.8);
        const shift = fo * 40;
        for (let i = 0; i < 4; i++) {
            const d = (i - 1.5) * 13, e2 = (i - 1.5) * 9;
            const w2 = 2 * (210 + d), x0 = -(210 + d) + shift;
            const y0 = -(135 + e2), hh2 = 2 * (135 + e2);
            ctx.save();
            ctx.beginPath(); h.rrect(x0, y0, w2, hh2, 20)(ctx);
            ctx.strokeStyle = A(fc, 0.14); ctx.lineWidth = 14; ctx.stroke();
            ctx.setLineDash([26, 18]);
            ctx.lineDashOffset = -t * (70 + 10 * i) * (1 + sat * 0.8);
            ctx.strokeStyle = A(M(fc, '#ffffff', 0.35), 0.95);
            ctx.lineWidth = 4.2 * (1 + 0.45 * Math.sin(t * (3 + sat * 4) + i));
            ctx.stroke();
            ctx.restore();
        }
        if (sat > 0.02) {
            for (let k = 0; k < 5; k++) {
                const side = k % 2 ? 1 : -1;
                const jag = 0.5 + 0.5 * Math.sin(t * 5.5 + k * 1.9);
                const ox = side * (255 + 22 * k) + shift * 1.4;
                const pts = [];
                for (let n = 0; n <= 16; n++) {
                    const u = n / 16;
                    pts.push([side * 250 + (ox - side * 250) * Math.sin(u * Math.PI) + Math.sin(u * 12 + t * 6 + k) * 5 * sat, lerp(-150, 150, u)]);
                }
                strokePts(pts, C.coral, 5, 0.75 * sat * jag, [10, 8], -t * 60);
            }
        }

        // copper windings (cut open: cross-sections of the turns)
        const cu0 = M('#C8661F', C.peach, 0.18);
        for (const lx of [-210, 210]) {
            for (const sd of [-1, 1]) {
                const bx = sd < 0 ? lx - 100 : lx + 45;
                SH(h.rrect(bx, -114, 55, 228, 10), M(M(C.lab, '#2A1A10', 0.55), '#000000', ins * 0.35), { sh: 0.35, rim: 0.3 });
                for (let row = 0; row < 9; row++) {
                    for (let col = 0; col < 2; col++) {
                        const px = bx + 14 + col * 27, py = -96 + row * 24;
                        const bake = clamp(heat * 1.25 - 0.1 + 0.1 * Math.sin(row + col), 0, 1);
                        const cc = M(M(cu0, '#7A2A10', bake * 0.45), '#FFE3B0', bake * 0.35 * (0.5 + 0.5 * Math.sin(t * 4 + row)));
                        SH(h.ell(px, py, 10.5, 10.5, 0), cc, { sh: 0.4, rim: 0.5 });
                        if (lx < 0 && dc > 0.02) {
                            const ga = dc * (0.5 + 0.5 * Math.sin(t * 6 - row * 0.8 - col));
                            h.glow(ctx, px, py, 18, C.gold, 0.55 * ga);
                        }
                    }
                }
                if (ins > 0.02) {
                    for (let k = 0; k < 4; k++) {
                        const qt = Math.floor(t * 8) + k * 17;
                        const rr = hash(qt + lx + sd * 3);
                        const yy = -100 + rr * 200, xx = bx + 6 + hash(qt * 1.3) * 42;
                        const on = hash(qt * 2.1 + 5) < ins;
                        if (on) {
                            strokePts([[xx, yy], [xx + 8, yy + 7], [xx - 4, yy + 12], [xx + 6, yy + 20]], '#ffffff', 2.4, 0.95);
                            h.glow(ctx, xx, yy + 10, 26, C.coral, 0.7);
                        }
                    }
                }
            }
            // leg-top lead
            SH(h.rrect(lx - 100, -128, 200, 14, 6), M(C.amber, hc, heat * 0.4), { sh: 0.3, rim: 0.4 });
        }

        // clean winding spark
        if (T.spark > 0.01) {
            const q = Math.floor(t * 18);
            const pts = [[-150, -70]];
            for (let n = 1; n <= 6; n++) pts.push([-150 + n * 9 + (hash(q * 7 + n) - 0.5) * 22, -70 + n * 24 + (hash(q * 3 + n) - 0.5) * 12]);
            h.glow(ctx, -125, 0, 150, '#ffffff', 0.55 * T.spark);
            h.glow(ctx, -125, 0, 260, C.gold, 0.4 * T.spark);
            strokePts(pts, C.gold, 12, 0.5 * T.spark);
            strokePts(pts, '#ffffff', 4, T.spark);
        }

        // heat waves in oil
        if (heat > 0.22) {
            for (let j = 0; j < 9; j++) {
                const pts = [];
                for (let n = 0; n <= 22; n++) {
                    const y = 190 - n * 17.5;
                    pts.push([-370 + j * 92 + 16 * Math.sin(y * 0.035 - t * 3 + j), y]);
                }
                strokePts(pts, M(hc, '#ffffff', 0.2), 7, 0.3 * clamp((heat - 0.2) * 1.4, 0, 1) * (0.6 + 0.4 * Math.sin(t * 2 + j)));
            }
        }
        // gas bubbles
        const nb = Math.floor(30 * bub);
        for (let i = 0; i < nb; i++) {
            const ph = fr(hash(i * 1.3) + t * (0.1 + 0.12 * hash(i + 9)));
            const bx2 = -380 + hash(i * 3.1) * 760 + 10 * Math.sin(t * 2 + i), by2 = 190 - ph * 380;
            const br2 = 4 + hash(i + 4) * 9;
            circle(bx2, by2, br2, A(C.sky, 0.14));
            ctx.beginPath(); ctx.arc(bx2, by2, br2, 0, TAU); ctx.strokeStyle = A(C.foam, 0.65); ctx.lineWidth = 2; ctx.stroke();
            circle(bx2 - br2 * 0.35, by2 - br2 * 0.35, br2 * 0.28, A('#ffffff', 0.85));
        }
        // glass sheen
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const sx = -400 + fr(t * 0.08) * 1000;
        ctx.beginPath(); ctx.moveTo(sx, wy); ctx.lineTo(sx + 70, wy); ctx.lineTo(sx - 60, wy + wh); ctx.lineTo(sx - 130, wy + wh); ctx.closePath();
        ctx.fillStyle = A('#ffffff', 0.06); ctx.fill();
        ctx.restore();
        ctx.restore();
    });
    ctx.restore();
}

// flux waveform scope for S46
function fluxScope(x, y, w, hh, sat, dc) {
    const t = S.t;
    SH(h.rrect(x, y, w, hh, 24), '#0F1A3A', { sh: 0.45, rim: 0.4 });
    TX('CORE FLUX', x + w / 2, y + 36, { size: 24, font: 'PoppinsB', fill: C.sky });
    const px0 = x + 30, px1 = x + w - 30, mid = y + hh * 0.6, amp = hh * 0.2;
    const off = dc * amp * 0.95;
    const yL = mid - amp * 1.05;
    strokePts([[px0, mid], [px1, mid]], '#ffffff', 2, 0.15);
    strokePts([[px0, yL], [px1, yL]], C.coral, 3, 0.9, [12, 8], -t * 20);
    const un = [], cl = [], base = [];
    for (let i = 0; i <= 90; i++) {
        const u = i / 90, xx = lerp(px0, px1, u);
        const yy = mid - (amp * Math.sin(u * TAU * 2 - t * 3) + off);
        un.push([xx, yy]);
        cl.push([xx, Math.max(yy, yL)]);
        base.push([xx, mid - amp * Math.sin(u * TAU * 2 - t * 3)]);
        if (yy < yL - 1) {
            strokePts([[xx, yL], [xx, yy]], C.coral, 3, 0.55 * clamp(sat * 1.4, 0.3, 1));
        }
    }
    strokePts(base, C.cyan, 3, 0.35);
    strokePts(un, C.amber, 3, 0.7, [8, 8], -t * 30);
    strokePts(cl, C.sky, 8, 0.12);
    strokePts(cl, C.foam, 4, 1);
    TX('DASHED RED = SATURATION LIMIT', x + w / 2, y + hh - 26, { size: 17, font: 'PoppinsR', fill: A(C.lav, 1) });
}

// =====================================================================
//  S45 — cutaway reveal
// =====================================================================
function s45(th) {
    const s = 0.95, cx = 900 - 73, cy = 650;
    frame(th, (l, u) => ({ x: lerp(30, -30, u), y: lerp(8, -8, u), zoom: lerp(1.0, 1.045, easeInOut(u)) }), (lt) => {
        h.glow(ctx, 900, 640, 760, C.emerald, 0.12);
        h.glow(ctx, 900, 700, 520, C.indigo, 0.3);
        transformer(cx, cy, s, { intro: true, heat: 0, fo: 0.0, sat: 0 });
    });
    const tp = (x, y) => proj(cx + x * s, cy + y * s);
    const items = [
        { txt: 'HV BUSHING', a: [-210, -402], pos: [440, 262], t0: 2.4, col: C.peach },
        { txt: 'COPPER WINDINGS', a: [-300, -40], pos: [300, 520], t0: 3.3, col: C.amber },
        { txt: 'IRON CORE', a: [150, -135], pos: [1470, 330], t0: 4.2, col: C.sky },
        { txt: 'INSULATING OIL', a: [330, 150], pos: [1470, 900], t0: 5.1, col: C.water },
    ];
    for (const it of items) {
        const p = pop(it.t0);
        if (p.a < 0.02) continue;
        const a = tp(it.a[0], it.a[1]);
        const pl = PL(it.txt, it.pos[0], it.pos[1] + p.dy, { a: p.a, border: it.col });
        const fromX = pl.cx < a[0] ? pl.cx + pl.w / 2 : pl.cx - pl.w / 2;
        leader(fromX, pl.cy, a[0], a[1], it.col, p.a);
    }
    const p5 = pop(6.0);
    PL('BUILT FOR SMOOTH, ALTERNATING CURRENT  (AC)', 960, 975 + p5.dy, { a: p5.a, border: C.cyan, size: 24 });
    hud('INSIDE A TRANSFORMER', 'A giant iron core wrapped in copper', C.emerald);
}

// =====================================================================
//  S46 — DC enters, flux saturates
// =====================================================================
function s46(th) {
    const s = 0.88, cx = 700, cy = 640;
    frame(th, (l, u) => ({ x: lerp(20, -20, u), y: lerp(6, -6, u), zoom: lerp(1.0, 1.04, easeInOut(u)) }), (lt) => {
        const t = S.t;
        const dc = sm(prog(lt, 0.6, 2.2));
        const sat = sm(prog(lt, 2.5, 5.0));
        const fo = dc * (0.35 + 0.65 * Math.sin(t * 2.1 + 0.6 * Math.sin(t * 5.3)));
        h.glow(ctx, 700, 640, 700, C.gold, 0.1 + 0.08 * dc);
        transformer(cx, cy, s, { cable: true, dc, sat, fo, heat: 0.22 * sm(prog(lt, 4.5, 7.2)) });
    });
    const lt = S.lt;
    const dc = sm(prog(lt, 0.6, 2.2)), sat = sm(prog(lt, 2.5, 5.0));
    const p1 = pop(0.7), p2 = pop(2.2), p3 = pop(4.6), p4 = pop(3.6);
    PL('STEADY  DC  CREEPS IN', 96, 224 + p1.dy, { a: p1.a, border: C.gold }, 'l');
    const sc = proj(1400, 300);
    if (p2.a > 0.02) fluxScope(1424, 290 + p2.dy, 400, 300, sat, dc);
    PL('FLUX SHOVED OFF-CENTER', 1824, 680 + p4.dy, { a: p4.a, border: C.coral, size: 24 }, 'r');
    PL('CORE  SATURATES', 1824, 750 + p3.dy, { a: p3.a, border: C.amber }, 'r');
    void sc;
    hud('SATURATION', 'Steady DC unbalances the iron core', C.gold);
}

// =====================================================================
//  S47 — heat: cyan -> amber -> coral
// =====================================================================
function s47(th) {
    const s = 0.88, cx = 700, cy = 640;
    const H_ = (lt) => 0.2 + 0.8 * easeInOut(prog(lt, 0.2, 6.5));
    frame(th, (l, u) => ({ x: lerp(-10, 10, u), y: lerp(-4, 6, u), zoom: lerp(1.0, 1.05, easeInOut(u)) }), (lt) => {
        const t = S.t;
        const heat = H_(lt);
        h.glow(ctx, 700, 640, 800, heatCol(heat), 0.1 + 0.25 * heat);
        transformer(cx, cy, s, {
            cable: true, dc: 1, sat: 1, fo: 0.5 * Math.sin(t * 2.3), heat,
            bub: sm(prog(lt, 4.2, 6.4)), ins: sm(prog(lt, 2.9, 4.6)),
        });
    });
    const lt = S.lt, heat = H_(lt);
    const rows = [
        ['EXCESS ENERGY  >  HEAT', 0.8, C.amber, 320],
        ['COPPER WINDINGS BAKE', 2.2, C.peach, 400],
        ['INSULATION BREAKS DOWN', 3.6, C.coral, 480],
        ['GAS BUBBLES IN THE OIL', 5.0, C.sky, 560],
    ];
    for (const [txt, t0, col, y] of rows) {
        const p = pop(t0);
        PL(txt, 1824, y + p.dy, { a: p.a, border: col, size: 26 }, 'r');
    }
    ctx.save();
    h.ringGauge(ctx, 1690, 740, 64, heat * 100, { max: 100, col: heatCol(heat), bg: A(C.slate, 0.8), lw: 13, label: 'HEAT' });
    ctx.restore();
    // iron-core colour ramp
    const bx = 1424, bw = 400, by = 900;
    TX('IRON CORE', bx, by - 34, { size: 20, font: 'PoppinsB', align: 'left', fill: C.foam });
    const g = LGr(bx, 0, bx + bw, 0, [[0, C.cyan], [0.26, '#BDEBFF'], [0.5, C.gold], [0.74, C.amber], [1, C.coral]]);
    ctx.fillStyle = g;
    ctx.beginPath(); h.rrect(bx, by, bw, 18, 9)(ctx); ctx.fill();
    const mx = bx + bw * heat;
    h.glow(ctx, mx, by + 9, 30, heatCol(heat), 0.8);
    circle(mx, by + 9, 14, A('#ffffff', 1));
    circle(mx, by + 9, 9, A(heatCol(heat), 1));
    hud('HEAT', 'Excess energy turns ferocious', C.coral);
}

// =====================================================================
//  S48 — spark, relay trip, pull back to the whole grid
// =====================================================================
function s48(th) {
    const zFin = 0.17, z0 = 0.88;
    let zRef = z0, ccxRef = 700, ccyRef = 640;
    frame(th, (l, u) => ({ x: 0, y: 0, zoom: lerp(1.0, 1.02, u) }), (lt) => {
        const t = S.t;
        const e = easeInOut(prog(lt, 2.4, 6.6));
        const z = Math.exp(lerp(Math.log(z0), Math.log(zFin), e));
        const ccx = lerp(700, 960, e), ccy = lerp(640, 540, e);
        zRef = z; ccxRef = ccx; ccyRef = ccy;
        const zr = z / zFin;
        const netA = sm(prog(lt, 3.0, 5.4));
        const heat = lerp(0.95, 0.5, sm(prog(lt, 1.4, 3.0)));
        h.glow(ctx, ccx, ccy, 800, heatCol(heat), 0.12 + 0.12 * (1 - e));
        if (netA > 0.01) {
            const cols = 23, rows = 13, sx = 82, sy = 70;
            const N = [];
            for (let j = 0; j < rows; j++) {
                for (let i = 0; i < cols; i++) {
                    const mid = i === 11 && j === 6;
                    const jx = mid ? 0 : (hash(i * 13 + j * 71) - 0.5) * 26, jy = mid ? 0 : (hash(i * 29 + j * 37) - 0.5) * 22;
                    const nx = 960 + (i - 11) * sx + jx, ny = 540 + (j - 6) * sy + jy;
                    N.push({ x: ccx + (nx - 960) * zr, y: ccy + (ny - 540) * zr, i, j, d: Math.hypot(nx - 960, ny - 540) });
                }
            }
            const on = (p) => p.x > -150 && p.x < W + 150 && p.y > -150 && p.y < H + 150;
            const wave = clamp((lt - 5.2) * 0.33, 0, 1.3);
            const hotOf = (p) => (lt > 5.2 ? clamp(1 - Math.abs(p.d / 900 - wave) * 4, 0, 1) : 0);
            const edgesOf = (p) => {
                const out = [];
                if (p.i < cols - 1 && hash(p.i * 5 + p.j * 17) < 0.88) out.push(N[p.j * cols + p.i + 1]);
                if (p.j < rows - 1 && hash(p.i * 7 + p.j * 19 + 3) < 0.88) out.push(N[(p.j + 1) * cols + p.i]);
                if (p.i < cols - 1 && p.j < rows - 1 && hash(p.i * 11 + p.j * 23 + 9) < 0.18) out.push(N[(p.j + 1) * cols + p.i + 1]);
                return out;
            };
            ctx.save();
            ctx.lineCap = 'round';
            for (const p of N) {
                for (const q2 of edgesOf(p)) {
                    if (!on(p) && !on(q2)) continue;
                    const hot = Math.max(hotOf(p), hotOf(q2));
                    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q2.x, q2.y);
                    ctx.strokeStyle = A(M(C.sky, C.coral, hot), (0.28 + 0.4 * hot) * netA);
                    ctx.lineWidth = Math.max(1.2, 2.2 * zr * 0.6);
                    ctx.stroke();
                }
            }
            ctx.restore();
            for (const p of N) {
                if (!on(p)) continue;
                const hot = hotOf(p), sc = Math.max(0.5, zr);
                const bw = 24 * sc, bh = 15 * sc;
                if (hot > 0.05) h.glow(ctx, p.x, p.y, 40 * sc * (0.6 + hot), C.coral, 0.55 * hot * netA);
                ctx.fillStyle = A(M(M(C.indigo, C.sky, 0.35), C.coral, hot), netA);
                ctx.fillRect(p.x - bw / 2, p.y - bh / 2, bw, bh);
                ctx.fillStyle = A(M(M(C.indigo, C.sky, 0.35), '#000000', 0.35), netA);
                ctx.fillRect(p.x - bw / 2, p.y + bh * 0.1, bw, bh * 0.4);
                ctx.fillStyle = A(M(C.peach, C.coral, hot * 0.5), netA);
                ctx.fillRect(p.x - bw * 0.3 - 1.5 * sc, p.y - bh / 2 - 6 * sc, 3 * sc, 6 * sc);
                ctx.fillRect(p.x + bw * 0.3 - 1.5 * sc, p.y - bh / 2 - 6 * sc, 3 * sc, 6 * sc);
                if (hash(p.i * 3 + p.j * 41) < 0.35) {
                    circle(p.x, p.y - bh / 2 - 9 * sc, 2.4 * sc, A(C.gold, netA * (0.5 + 0.5 * Math.sin(t * 4 + p.i + p.j))));
                }
            }
            // GIC pulses travelling along lines
            for (const p of N) {
                if (!on(p) || hash(p.i * 31 + p.j * 7) > 0.35) continue;
                for (const q2 of edgesOf(p)) {
                    const sp = fr(t * 0.5 + hash(p.i + p.j * 9));
                    circle(lerp(p.x, q2.x, sp), lerp(p.y, q2.y, sp), Math.max(2, 3 * zr * 0.5), A(C.gold, 0.9 * netA));
                }
            }
        }
        // the hero transformer
        transformer(ccx - 77 * z, ccy, z, {
            cable: false, dc: 1, sat: 1, fo: 0.3 * Math.sin(t * 2.3), heat,
            bub: 1 - sm(prog(lt, 2.0, 3.0)) * 0.6, ins: 0.6 * (1 - sm(prog(lt, 1.4, 3.0))),
            spark: lt < 2.4 ? sm(prog(lt, 0.2, 0.5)) * (1 - sm(prog(lt, 1.7, 2.3))) * (0.7 + 0.3 * Math.sin(t * 40)) : 0,
        });
        // pulse rings on the original transformer once the grid appears
        if (e > 0.6) {
            for (let k = 0; k < 3; k++) {
                const ph = fr(t * 0.5 + k / 3);
                ctx.beginPath(); ctx.arc(ccx, ccy, 20 + ph * 110, 0, TAU);
                ctx.strokeStyle = A(C.coral, (1 - ph) * 0.8 * sm((e - 0.6) / 0.3)); ctx.lineWidth = 4; ctx.stroke();
            }
        }
    });
    const lt = S.lt;
    const fadeOut = 1 - sm(prog(lt, 4.2, 5.0));
    const p1 = pop(0.9), p2 = pop(2.2), p3 = pop(6.0);
    const relay = lt < 2.4 ? 'ok' : 'x';
    void relay;
    PL('AT BEST: RELAYS SHUT IT DOWN', 1824, 330 + p1.dy, { a: p1.a * fadeOut, border: C.emerald, size: 26 }, 'r');
    PL('AT WORST: PERMANENT DAMAGE', 1824, 410 + p2.dy, { a: p2.a * fadeOut, border: C.coral, size: 26 }, 'r');
    PL('THOUSANDS OF TRANSFORMERS.  ONE STORM.', 960, 940 + p3.dy, { a: p3.a, border: C.gold, size: 30 });
    void zRef; void ccxRef; void ccyRef;
    hud('THE OUTCOME', 'One failure, thousands at risk', C.coral);
}

const SHOTS = [s37, s38, s39, s40, s41, s42, s43, s44, s45, s46, s47, s48];
