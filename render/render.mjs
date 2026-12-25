#!/usr/bin/env node
// Renders frames to raw RGBA on stdout for FFmpeg piping (resolution-independent, deterministic).
// Usage: node render/render.mjs --out out/long.mp4 [--chapter ch01] [--smoke 2] [--fps 30]
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createCanvas, GlobalFonts, loadImage } from '@napi-rs/canvas';
import { loadChapters, renderFrame } from './engine.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const getArg = (flag, def) => {
  const i = args.indexOf(flag);
  return i >= 0 && args[i + 1] ? args[i + 1] : def;
};

const outPath = path.resolve(ROOT, getArg('--out', 'out/long.mp4'));
const onlyChapter = getArg('--chapter', null);
const smokeSec = Number(getArg('--smoke', '0'));
const fps = Number(getArg('--fps', '30'));
const W = Number(getArg('--width', '1920'));
const H = Number(getArg('--height', '1080'));
const ffmpegBin = getArg('--ffmpeg', 'ffmpeg');

// Register Poppins fonts
for (const [f, fam] of [['Poppins-Bold.ttf', 'PoppinsB'], ['Poppins-Medium.ttf', 'PoppinsM'], ['Poppins-Regular.ttf', 'PoppinsR']]) {
  const fp = path.join(ROOT, 'fonts', f);
  if (fs.existsSync(fp)) GlobalFonts.registerFromPath(fp, fam);
}

const tlPath = path.join(ROOT, 'data', 'long.timeline.json');
if (!fs.existsSync(tlPath)) {
  console.error(`Missing timeline: ${tlPath}. Run build_timeline after ingesting Google Vids voiceover.`);
  process.exit(1);
}
const timeline = JSON.parse(fs.readFileSync(tlPath, 'utf8'));
const chapters = timeline.chapters || [];
const target = onlyChapter ? chapters.filter((c) => c.id === onlyChapter) : chapters;
if (!target.length) {
  console.error(`No matching chapters found (chapter=${onlyChapter}).`);
  process.exit(1);
}

const tStart = target[0].start;
const tEndFull = target[target.length - 1].end;
const tEnd = smokeSec > 0 ? Math.min(tEndFull, tStart + smokeSec) : tEndFull;
const totalFrames = Math.max(1, Math.round((tEnd - tStart) * fps));

const chapterMods = await loadChapters(target.map((c) => c.id));
const logoPath = path.join(ROOT, 'assets', 'logo_circle.png');
const logoImg = fs.existsSync(logoPath) ? await loadImage(logoPath) : null;
if (logoImg) console.log(`Loaded real @Lessplained logo -> ${logoPath}`);
fs.mkdirSync(path.dirname(outPath), { recursive: true });

const audioFile = path.join(ROOT, 'audio', 'long', 'master.flac');
const hasAudio = fs.existsSync(audioFile) && !onlyChapter;

const ffArgs = [
  '-y',
  '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(fps), '-i', 'pipe:0',
];
if (hasAudio) {
  ffArgs.push('-ss', String(tStart), '-t', String(tEnd - tStart), '-i', audioFile, '-c:a', 'aac', '-ar', '48000', '-b:a', '192k');
}
ffArgs.push('-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', outPath);

const ff = spawn(ffmpegBin, ffArgs, { stdio: ['pipe', 'ignore', 'inherit'] });
const canvas = createCanvas(W, H);
const ctx = canvas.getContext('2d');

for (let i = 0; i < totalFrames; i++) {
  const t = tStart + i / fps;
  ctx.clearRect(0, 0, W, H);
  renderFrame(ctx, W, H, t, timeline, chapterMods, logoImg);
  const buf = Buffer.from(canvas.data());
  if (!ff.stdin.write(buf)) {
    await new Promise((res) => ff.stdin.once('drain', res));
  }
  if ((i + 1) % (fps * 5) === 0 || i === totalFrames - 1) {
    process.stdout.write(`\rRendered ${i + 1}/${totalFrames} frames (${((i + 1) / totalFrames * 100).toFixed(1)}%)`);
  }
}
process.stdout.write('\n');
ff.stdin.end();
await new Promise((res, rej) => ff.on('close', (code) => (code === 0 ? res() : rej(new Error(`ffmpeg exited ${code}`)))));
console.log(`Done -> ${outPath}`);
