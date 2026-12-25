// Dynamic chapter-based renderer engine for @Lessplained Ep03 (kurzgesagt-cosmos).
// Loads render/scenes/chXX.mjs modules written by Arena AI; falls back to a clean animated
// slate card for any chapter not yet delivered so incremental previews always render.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as H from './engine_lib.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SCENES_DIR = path.join(HERE, 'scenes');

export async function loadChapters(chapterIds) {
  const map = new Map();
  for (const id of chapterIds) {
    const file = path.join(SCENES_DIR, `${id}.mjs`);
    if (fs.existsSync(file)) {
      const mod = await import(pathToFileURL(file).href);
      if (typeof mod.draw !== 'function') {
        throw new Error(`Chapter module ${file} is missing required export: draw(ctx, state)`);
      }
      map.set(id, mod);
    }
  }
  return map;
}

export function drawPlaceholder(ctx, state) {
  const { W, H: HH, t, chapter, activeShot, p } = state;
  H.cosmosBg(ctx, W, HH);
  H.starfield(ctx, W, HH, t, { count: 90, seed: 7 });
  H.drawEarth(ctx, W / 2, HH * 0.56, 130, t, { aurora: 0.35 });
  H.pill(ctx, `${chapter.id.toUpperCase()} — AWAITING ARENA AI MODULE`, W / 2, HH * 0.2, {
    size: 28, border: H.COL.gold, fill: H.COL.gold,
  });
  if (activeShot) {
    H.text(ctx, `${activeShot.id}: ${activeShot.summary}`, W / 2, HH * 0.82, {
      size: 32, fill: H.COL.foam, font: 'PoppinsM',
    });
  }
  H.ringGauge(ctx, W - 120, HH - 120, 44, p, { col: H.COL.sky, label: `${Math.round(p * 100)}%` });
  H.vignette(ctx, W, HH, 0.38);
}

export function findActive(items, t) {
  for (const it of items) {
    if (t >= it.start && t < it.end) return it;
  }
  return items[items.length - 1] ?? null;
}

export function renderFrame(ctx, W, HH, t, timeline, chapterMods, logoImg = null) {
  ctx.save();
  const chapters = timeline.chapters || [];
  const ch = findActive(chapters, t);
  if (!ch) {
    H.cosmosBg(ctx, W, HH);
    ctx.restore();
    return;
  }
  const chapterT = Math.max(0, t - ch.start);
  const dur = Math.max(0.01, ch.end - ch.start);
  const p = H.clamp(chapterT / dur);
  const activeShot = findActive(ch.shots || [], chapterT);
  const state = {
    t,
    chapterT,
    dur,
    p,
    W,
    H: HH,
    chapter: ch,
    shots: ch.shots || [],
    activeShot,
    words: ch.words || [],
    helpers: H,
    palette: H.COL,
  };
  const mod = chapterMods.get(ch.id);
  if (mod) {
    mod.draw(ctx, state);
  } else {
    drawPlaceholder(ctx, state);
  }
  // Real @Lessplained brand logo overlay (subtle corner bug, hero emblem on S84 endcard)
  if (logoImg) {
    ctx.save();
    if (activeShot && activeShot.id === 'S84') {
      const sT = Math.max(0, chapterT - activeShot.start);
      const pop = H.spring(H.clamp(sT / 0.7), 6, 9);
      const sz = 168 * (0.85 + 0.15 * pop);
      const lyHero = HH * 0.29;
      H.glow(ctx, W / 2, lyHero, sz * 0.9, H.COL.sky, 0.35 * H.clamp(sT / 0.5));
      ctx.globalAlpha = H.clamp(sT / 0.45);
      ctx.beginPath();
      ctx.arc(W / 2, lyHero, sz / 2, 0, H.TAU);
      ctx.clip();
      ctx.drawImage(logoImg, W / 2 - sz / 2, lyHero - sz / 2, sz, sz);
    } else {
      const sz = 50;
      const lx = W - 64 - sz;
      const ly = HH - 46 - sz;
      ctx.globalAlpha = 0.62;
      ctx.beginPath();
      ctx.arc(lx + sz / 2, ly + sz / 2, sz / 2, 0, H.TAU);
      ctx.clip();
      ctx.drawImage(logoImg, lx, ly, sz, sz);
    }
    ctx.restore();
  }
  ctx.restore();
}
