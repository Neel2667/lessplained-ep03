#!/usr/bin/env node
// Chapter QC Gate for Arena AI modules:
// Usage: node tools/qc_chapter.mjs ch01
// Checks syntax, required draw() export, determinism (no Math.random/Date.now/fetch),
// executes draw() cleanly across every shot midpoint, and emits qc/chXX_sheet.png.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';
import * as H from '../render/engine_lib.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const chId = process.argv[2];
if (!chId) {
  console.error('Usage: node tools/qc_chapter.mjs <chXX>');
  process.exit(1);
}

const file = path.join(ROOT, 'render', 'scenes', `${chId}.mjs`);
if (!fs.existsSync(file)) {
  console.error(`FAIL: Missing chapter file ${file}`);
  process.exit(1);
}

// Register fonts if present
for (const [f, fam] of [['Poppins-Bold.ttf', 'PoppinsB'], ['Poppins-Medium.ttf', 'PoppinsM'], ['Poppins-Regular.ttf', 'PoppinsR']]) {
  const fp = path.join(ROOT, 'fonts', f);
  if (fs.existsSync(fp)) GlobalFonts.registerFromPath(fp, fam);
}

const src = fs.readFileSync(file, 'utf8');
const banned = [
  ['Math.random', /\bMath\.random\s*\(/],
  ['Date.now', /\bDate\.now\s*\(/],
  ['new Date', /\bnew\s+Date\s*\(/],
  ['performance.now', /\bperformance\.now\s*\(/],
  ['fetch(', /\bfetch\s*\(/],
  ['setTimeout', /\bsetTimeout\s*\(/],
  ['setInterval', /\bsetInterval\s*\(/],
];
const violations = banned.filter(([, re]) => re.test(src)).map(([name]) => name);
if (violations.length) {
  console.error(`FAIL: Non-deterministic / forbidden calls in ${chId}.mjs: ${violations.join(', ')}`);
  process.exit(1);
}

const mod = await import(pathToFileURL(file).href);
if (typeof mod.draw !== 'function') {
  console.error(`FAIL: ${chId}.mjs must export function draw(ctx, state)`);
  process.exit(1);
}

// Load timeline if ready, else synthesize a clean 12-shot 90s test timeline
const tlPath = path.join(ROOT, 'data', 'long.timeline.json');
let ch = null;
if (fs.existsSync(tlPath)) {
  const tl = JSON.parse(fs.readFileSync(tlPath, 'utf8'));
  ch = (tl.chapters || []).find((c) => c.id === chId);
}
if (!ch) {
  const dur = 90;
  ch = {
    id: chId, start: 0, end: dur, words: [],
    shots: Array.from({ length: 12 }, (_, i) => ({
      id: `S${String(i + 1).padStart(2, '0')}`,
      start: i * (dur / 12), end: (i + 1) * (dur / 12), summary: `Shot ${i + 1}`,
    })),
  };
}

const W = 1920, HH = 1080;
const frameCanvas = createCanvas(W, HH);
const fctx = frameCanvas.getContext('2d');

// 4x3 contact sheet at 480x270 per tile -> 1920x810
const cols = 4, rows = Math.ceil(ch.shots.length / cols);
const tw = 480, th = 270;
const sheet = createCanvas(cols * tw, rows * th);
const sctx = sheet.getContext('2d');

const dur = Math.max(0.01, ch.end - ch.start);
for (let i = 0; i < ch.shots.length; i++) {
  const s = ch.shots[i];
  const chapterT = (s.start + s.end) * 0.5;
  fctx.save();
  fctx.clearRect(0, 0, W, HH);
  mod.draw(fctx, {
    t: ch.start + chapterT, chapterT, dur, p: H.clamp(chapterT / dur),
    W, H: HH, chapter: ch, shots: ch.shots, activeShot: s, words: ch.words || [],
    helpers: H, palette: H.COL,
  });
  fctx.restore();
  const gx = (i % cols) * tw, gy = Math.floor(i / cols) * th;
  sctx.drawImage(frameCanvas, gx, gy, tw, th);
  sctx.fillStyle = 'rgba(11,16,32,0.72)';
  sctx.fillRect(gx + 8, gy + 8, 128, 28);
  sctx.fillStyle = '#FFD349';
  sctx.font = 'bold 16px PoppinsB';
  sctx.fillText(`${s.id} @ ${chapterT.toFixed(1)}s`, gx + 16, gy + 28);
}

const outPng = path.join(ROOT, 'qc', `${chId}_sheet.png`);
fs.writeFileSync(outPng, sheet.toBuffer('image/png'));
console.log(`PASS: ${chId}.mjs validated (${ch.shots.length} shots rendered). Contact sheet -> ${outPng}`);
