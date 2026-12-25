#!/usr/bin/env node
// Generates self-contained Arena AI prompt packet for a single chapter (or all chapters).
// Usage: node tools/make_arena_packets.mjs [ch01]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const only = process.argv[2] || null;
const tlPath = path.join(ROOT, 'data', 'long.timeline.json');
if (!fs.existsSync(tlPath)) {
  console.error('Missing data/long.timeline.json. Run ingest_voice.py then build_timeline.mjs first.');
  process.exit(1);
}
const tl = JSON.parse(fs.readFileSync(tlPath, 'utf8'));
const voText = fs.readFileSync(path.join(ROOT, 'voiceover_google_vids.md'), 'utf8');

function extractChapterNarration(chId) {
  const re = new RegExp(`## ${chId.toUpperCase()}[^\\n]*\\n([\\s\\S]*?)(?=\\n---\\n|\\n## CH|$)`);
  const m = voText.match(re);
  return m ? m[1].trim() : '(See voiceover_google_vids.md)';
}

for (const ch of tl.chapters) {
  if (only && ch.id !== only) continue;
  const shotList = ch.shots
    .map((s) => `- **${s.id}** (\`${s.start.toFixed(2)}s – ${s.end.toFixed(2)}s\`, ${(s.end - s.start).toFixed(2)}s): ${s.summary}`)
    .join('\n');
  const md = `# Arena AI Packet — ${ch.id.toUpperCase()}: "${ch.title}"

Follow **\`arena_packets/00_MASTER_SPEC.md\`** strictly. Output ONLY one complete, runnable ES module saved as **\`render/scenes/${ch.id}.mjs\`**.

## Chapter Timing
- **Chapter ID:** \`${ch.id}\`
- **Duration:** \`${ch.dur.toFixed(2)}s\` (global \`${ch.start.toFixed(2)}s – ${ch.end.toFixed(2)}s\`)
- **Canvas:** \`1920 × 1080\`, \`30 fps\`
- **Target Quality:** Kurzgesagt – In a Nutshell (5-layer depth stack, 2-tone shading, continuous camera motion, micro-animations every 1.5–3s, smooth 0.35–0.45s shot blends)

## Spoken Narration (For Beat Sync)
> ${extractChapterNarration(ch.id).replace(/\n+/g, '\n> ')}

## Required 12 Shots (Continuous Choreography)
${shotList}

## Output Requirements
1. \`export const chapter = '${ch.id}';\`
2. \`export function draw(ctx, state)\` using ONLY \`state.helpers\`, \`state.palette\`, and standard Canvas 2D APIs.
3. Zero \`Math.random()\`, \`Date.now()\`, \`fetch()\`, timers, or external assets.
4. Every shot MUST feel alive from first frame to last (camera drift/zoom + ambient particles + pulsing/springing hero elements).
5. All text inside safe margins (\`x: 96..1824\`, \`y: 72..1008\`) using \`PoppinsB\`, \`PoppinsM\`, or \`PoppinsR\`.
`;
  const out = path.join(ROOT, 'arena_packets', `${ch.id}.md`);
  fs.writeFileSync(out, md);
  console.log(`Wrote Arena AI packet -> ${out}`);
}
