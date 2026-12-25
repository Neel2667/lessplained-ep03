#!/usr/bin/env node
// Builds data/long.timeline.json from build/long/audio_probe.json + Ep03 7-chapter / 84-shot spec.
// Works cleanly whether you upload ch01..ch07 files OR a single full audio file.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const probePath = path.join(ROOT, 'build', 'long', 'audio_probe.json');
if (!fs.existsSync(probePath)) {
  console.error('Missing build/long/audio_probe.json. Run: python3 tools/ingest_voice.py first.');
  process.exit(1);
}
const probe = JSON.parse(fs.readFileSync(probePath, 'utf8'));

// Exact 7-chapter, 84-shot Kurzgesagt-matched blueprint
const CHAPTERS = [
  { id: 'ch01', title: 'Nine Days From Darkness', weight: 85, shots: [
    'Cosmic wide: peaceful blue Earth orbiting with star twinkle & orbital trail',
    'Camera whips to Earth empty orbital path 9 days behind; ghost outline pulses',
    'Date stamp JULY 23, 2012 morphs out of golden solar plasma ring',
    'Sun erupts: coral/gold coronal mass ejection curls outward like a whip',
    'Plasma cloud tears across space at >1,800 mi/s with glowing speed streaks',
    'Zoom into NASA STEREO-A spacecraft braced in deep space',
    'Plasma shockwave slams into STEREO-A; telemetry spikes, shield halo flashes cyan',
    'Top-down Solar System clock: Sun rotates, red beam sweeps past Earth orbit',
    'Clock rewinds -9 DAYS; Earth slides directly into the red firing cone',
    'Earth night-side city lights ripple and snap dark sector by sector',
    'Title card blooms out of darkened globe: THE STORM THAT MISSED',
    'Camera zooms smoothly into glowing solar limb transitioning to 1859',
  ]},
  { id: 'ch02', title: 'The Night the Sky Ran the Wires', weight: 90, shots: [
    'Retro-cosmos timeline scrubs back 2012 -> 1859; warm copper/amber shift',
    'Victorian observatory dome silhouette; brass telescope tilts toward the Sun',
    'Telescope eyepiece: Richard Carrington sunspot sketch flashes white-light flare',
    'Comparison bar race: normal CME (2-4 DAYS) vs Carrington CME (17.6 HOURS)',
    'Earth engulfed by luminous magenta, cyan, emerald aurora curtains rolling south',
    'Globe pins light up sequentially: CARIBBEAN, HAWAII, MEXICO',
    'Rocky Mountain ridges: tiny miner tents glow; false sunrise horizon at 1:00 AM',
    'Camera dives into 1859 telegraph office; copper wires hum along wooden poles',
    'Close-up brass telegraph key sparking coral/gold arcs from induced current',
    'Paper tape curls out with dots/dashes; battery box sits unplugged glowing',
    'Macro zoom-out: Earth wrapped in sparse thin copper telegraph threads',
    'Thin copper threads multiply into modern continent-spanning high-voltage grids',
  ]},
  { id: 'ch03', title: 'Ninety-Two Seconds', weight: 90, shots: [
    'Calendar flips to MARCH 13, 1989; deep cold indigo winter atmosphere',
    'Sunspot cluster NOAA 5395 boils on solar face, ejecting teal-coral wave',
    'Auroras spill far south over North America reaching TEXAS and FLORIDA',
    'Camera descends over dark snowy Quebec; tiny warm house windows sparkle',
    'Cross-section beneath Quebec: violet Canadian Shield igneous bedrock blocks current',
    'Orange DC arrows bounce off rock layer straight up into towering power pylons',
    'Digital clock snaps to 2:45 AM with pulsing crimson timer ring 00:00',
    'Static compensator coils glow cherry-red; warning gauges sweep past redline',
    'Relay switches pop open in domino sequence down James Bay corridor',
    'Timer hits 01:32 (92 SECONDS); power dial plunges 9,400+ MW to 0',
    'Isometric Quebec map: amber city blocks extinguish wave by wave (6 MILLION DARK)',
    'Frozen skyline lingers beneath pulsing emerald auroras — quiet stillness',
  ]},
  { id: 'ch04', title: 'The Magnetic Trap', weight: 90, shots: [
    'Clean cosmos lab frame: Sun left, Earth right, silky cyan magnetic field arcs',
    'Billion-ton magnetized plasma bubble forms with swirling internal vectors',
    'Case 1: CME arrow points NORTH; Earth field deflects it like water on boulder',
    'Case 2: CME arrow flips SOUTH (Bz SOUTH); crimson sparks ignite at bow shock',
    'Magnetic reconnection: field lines snap, twist, peel open like a zipper',
    'Solar wind particles funnel down polar cusps painting swirling aurora ribbons',
    'Camera drops to Earth crust: shifting magnetic lines induce rippling ground rings',
    'Transmission lines stretch like giant glowing antennas absorbing DC surges',
    'Cutaway of massive High-Voltage Transformer: copper windings & iron core',
    'Steady DC enters one side; magnetic flux waves shove wildly off-center (saturation)',
    'Iron core shifts cyan -> amber -> glowing coral heat waves in oil tank',
    'Winding sparks cleanly; pull back revealing thousands of interconnected HVTs',
  ]},
  { id: 'ch05', title: 'The Dominoes', weight: 90, shots: [
    'Isometric miniature modern city glowing with clean cyan/gold circuits',
    'One central HVT pops crimson; shockwave ring ripples through substation',
    'Supply-chain blueprint: custom transformer calendar ticks MONTHS -> 1+ YEAR',
    'Domino row begins falling in spring-eased motion labeled POWER',
    'Water tower & underground pump stall; pressure gauge drops emerald -> amber',
    'Cell tower & data center switch to tiny battery bars draining 72H -> 24H -> 0%',
    'Fuel pipeline valves freeze mid-flow; tanker trucks pause along dark highways',
    'Camera zooms straight up past clouds into glowing ring of Low-Earth-Orbit satellites',
    'Heated upper atmosphere puffs outward in violet-coral causing satellite drag',
    'Static lightning crackles across solar panel; GPS timing lines drift out of sync',
    'Global financial & aviation arcs flicker and drop off minimalist dark globe',
    'Quiet pause: Earth from orbit with half its night-side golden web dimmed',
  ]},
  { id: 'ch06', title: 'Forty-Five Minutes', weight: 85, shots: [
    'Mood flip: cool emerald/sky accents brighten darkness — human ingenuity arrives',
    'Sun-Earth diagram marks balance point L1 (1 MILLION MILES from Earth)',
    'Stylized DSCOVR & ACE sentinel satellites orbit L1 in figure-8 halo paths',
    'CME wall hits L1 first; satellite dish locks Earth firing bright cyan beam',
    'Clean radial countdown dial appears: 15 - 45 MINUTES window ticking smoothly',
    'Control room wall: glowing continental grid map lights up with alert rings',
    'Vector console shifts glowing load paths away from high-risk corridors',
    'Series capacitor bank cutaway snaps inline on a transmission tower',
    'Alternating AC waves sail through capacitor while coral DC spikes bounce away',
    'Controlled decoupling: transformer switches open safely into emerald standby',
    'Grid splits into resilient glowing micro-islands rather than single collapse',
    'CME washes overhead; harmless auroras dance above glowing city islands',
  ]},
  { id: 'ch07', title: 'The Sky We Built Under', weight: 70, shots: [
    'Calendar advances to MAY 2024; magenta/emerald auroras bloom over mid-latitudes',
    'Tiny silhouettes pause holding phones toward glowing sky — calm wonder',
    'Behind the scenes: subtle cyan monitoring pulses flick across power-grid maps',
    'Side-by-side triad: 1859 (wire) · 1989 (tower) · NOW (global living web)',
    'Camera slowly orbits Earth revealing magnetic shields interlocking with engineering',
    'Return to 2012 nine-day orbital clock surrounded by watchful L1 sentinel rings',
    'Golden particle stream flows gently around bright protective magnetosphere',
    'City lights flicker softly like fireflies staying bright under aurora veil',
    'Camera pulls slowly back from Earth into glowing Solar System disk',
    'Distant Sun pulses warmly in gold and coral — simply physics',
    'Clean question fades in: The next storm is coming. Will we listen?',
    'Minimal @Lessplained sign-off glow gently settles into deep cosmic indigo',
  ]},
];

const totalWeight = CHAPTERS.reduce((s, c) => s + c.weight, 0);
let outChapters = [];

if (probe.mode === 'per_chapter' && probe.chapters.length === CHAPTERS.length) {
  outChapters = CHAPTERS.map((ch, idx) => {
    const p = probe.chapters[idx];
    const sDur = p.dur / ch.shots.length;
    return {
      id: ch.id,
      title: ch.title,
      start: p.start,
      end: p.end,
      dur: p.dur,
      words: [],
      shots: ch.shots.map((summary, si) => ({
        id: `S${String(idx * 12 + si + 1).padStart(2, '0')}`,
        start: Number((si * sDur).toFixed(3)),
        end: Number(((si + 1) * sDur).toFixed(3)),
        summary,
      })),
    };
  });
} else {
  // Proportional split across total_sec for single-file Google Vids upload
  let cursor = 0;
  outChapters = CHAPTERS.map((ch, idx) => {
    const dur = Number(((ch.weight / totalWeight) * probe.total_sec).toFixed(3));
    const sDur = dur / ch.shots.length;
    const obj = {
      id: ch.id,
      title: ch.title,
      start: Number(cursor.toFixed(3)),
      end: Number((cursor + dur).toFixed(3)),
      dur,
      words: [],
      shots: ch.shots.map((summary, si) => ({
        id: `S${String(idx * 12 + si + 1).padStart(2, '0')}`,
        start: Number((si * sDur).toFixed(3)),
        end: Number(((si + 1) * sDur).toFixed(3)),
        summary,
      })),
    };
    cursor += dur;
    return obj;
  });
}

const timeline = {
  episode: 'Ep03',
  slug: 'solar_superstorm',
  title: 'The Solar Storm That Missed Earth by 9 Days',
  fps: 30,
  width: 1920,
  height: 1080,
  total_sec: probe.total_sec,
  chapters: outChapters,
};

const outPath = path.join(ROOT, 'data', 'long.timeline.json');
fs.writeFileSync(outPath, JSON.stringify(timeline, null, 2));
console.log(`Built timeline -> ${outPath} (${outChapters.length} chapters, ${outChapters.reduce((s, c) => s + c.shots.length, 0)} shots, ${probe.total_sec.toFixed(2)}s)`);
