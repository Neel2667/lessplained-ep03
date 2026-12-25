#!/usr/bin/env python3
"""Builds broadcast-grade 48 kHz stereo stems + mastered audio/long/master.flac for Ep03:
  - audio/long/voice.wav   (dead-air trimmed, 80 Hz HPF, gentle vocal compression)
  - audio/long/music.wav   (7 real CC0 Soundza music beds, crossfaded across exact chapter timings)
  - audio/long/sfx.wav     (17 real CC0 Soundza SFX placed on exact shot timestamps)
  - audio/long/master.flac (FFmpeg sidechaincompress ducking + loudnorm -14.0 LUFS / -1.0 dBTP)
"""
import json, os, subprocess, numpy as np, soundfile as sf, imageio_ffmpeg

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FF = imageio_ffmpeg.get_ffmpeg_exe()
SR = 48000

tl = json.load(open(os.path.join(ROOT, 'data', 'long.timeline.json')))
TOTAL_SEC = tl['total_sec']
N = int(round(TOTAL_SEC * SR))

OUT_DIR = os.path.join(ROOT, 'audio', 'long')
os.makedirs(OUT_DIR, exist_ok=True)
MUSIC_LIB = os.path.join(ROOT, 'audio', 'music_lib')
SFX_LIB = os.path.join(ROOT, 'audio', 'sfx_lib')

CHAPTER_BEDS = {
    'ch01': ('observing-the-star.mp3', 0.28),
    'ch02': ('ambient-arp-pad.mp3', 0.26),
    'ch03': ('now-thats-automation.mp3', 0.22),
    'ch04': ('techno-drive.mp3', 0.19),
    'ch05': ('cinematic-synth-pad.mp3', 0.28),
    'ch06': ('first-light-particles.mp3', 0.26),
    'ch07': ('orchestral-ending.mp3', 0.30),
}

# (shot_id, offset_ratio_in_shot, sfx_slug, gain)
SFX_CUES = [
    # Chapter 1
    ('S01', 0.02, 'ascending-space-sweep', 0.24),
    ('S04', 0.08, 'explosive-impact-whoosh', 0.28),
    ('S05', 0.05, 'whoosh-for-whip-zoom', 0.22),
    ('S07', 0.10, 'cinematic-braam', 0.22),
    ('S09', 0.08, 'record-rewind-whoosh', 0.25),
    ('S10', 0.25, 'power-down-sweep', 0.22),
    ('S11', 0.06, 'cinematic-sub-drop', 0.28),
    # Chapter 2
    ('S13', 0.02, 'record-rewind-whoosh', 0.22),
    ('S15', 0.20, 'metallic-riser-hit', 0.20),
    ('S17', 0.05, 'space-swoosh', 0.22),
    ('S21', 0.15, 'sci-fi-glitch-blip', 0.18),
    ('S24', 0.10, 'big-whoosh-swipe', 0.20),
    # Chapter 3
    ('S25', 0.02, 'big-whoosh-swipe', 0.22),
    ('S26', 0.12, 'distant-bass-boom', 0.26),
    ('S31', 0.05, 'cinematic-tension-riser', 0.22),
    ('S34', 0.20, 'deep-sub-drop', 0.30),
    ('S35', 0.12, 'power-down-sweep', 0.22),
    # Chapter 4
    ('S37', 0.02, 'filtered-sci-fi-riser', 0.20),
    ('S40', 0.10, 'metallic-riser-hit', 0.20),
    ('S41', 0.08, 'explosive-impact-whoosh', 0.25),
    ('S44', 0.05, 'space-swoosh', 0.18),
    ('S48', 0.15, 'power-down-sweep', 0.22),
    # Chapter 5
    ('S49', 0.02, 'cinematic-sub-drop', 0.22),
    ('S50', 0.10, 'cinematic-braam', 0.22),
    ('S52', 0.06, 'space-swoosh', 0.20),
    ('S58', 0.18, 'sci-fi-glitch-blip', 0.18),
    # Chapter 6
    ('S61', 0.02, 'crystalline-shimmer-sting', 0.22),
    ('S64', 0.10, 'sci-fi-glitch-blip', 0.18),
    ('S65', 0.05, 'orchestral-tension-riser', 0.20),
    ('S69', 0.10, 'space-swoosh', 0.18),
    # Chapter 7
    ('S73', 0.02, 'ascending-space-sweep', 0.22),
    ('S83', 0.10, 'crystalline-shimmer-sting', 0.24),
    ('S84', 0.05, 'cinematic-sub-drop', 0.24),
    ('S84', 0.15, 'crystalline-shimmer-sting', 0.20),
]

def decode_stereo_48k(path):
    tmp = path + '._tmp48.wav'
    subprocess.run([FF, '-y', '-i', path, '-ac', '2', '-ar', str(SR), '-c:a', 'pcm_s16le', tmp],
                   check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    data, sr = sf.read(tmp, dtype='float32', always_2d=True)
    os.remove(tmp)
    return data

# 1. Polished stereo voice stem
print('1/4 Polishing stereo voice stem...')
voice_raw = os.path.join(ROOT, 'build', 'long', 'voice48_clean.wav')
voice_wav = os.path.join(OUT_DIR, 'voice.wav')
subprocess.run([
    FF, '-y', '-i', voice_raw,
    '-af', 'highpass=f=80,acompressor=threshold=-18dB:ratio=2.5:attack=8:release=120:makeup=2,pan=stereo|c0=c0|c1=c0',
    '-ar', str(SR), '-c:a', 'pcm_s16le', voice_wav
], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

# 2. Crossfaded CC0 music stem
print('2/4 Building 7-chapter crossfaded CC0 music stem...')
music = np.zeros((N, 2), dtype=np.float32)
xfade = int(2.6 * SR)
for idx, ch in enumerate(tl['chapters']):
    slug, gain = CHAPTER_BEDS[ch['id']]
    clip = decode_stereo_48k(os.path.join(MUSIC_LIB, slug))
    # Peak normalize each bed cleanly before applying relative gain
    pk = float(np.max(np.abs(clip)) + 1e-6)
    clip = (clip / pk) * gain
    st = int(round(ch['start'] * SR))
    en = min(N, int(round(ch['end'] * SR)) + (xfade if idx < len(tl['chapters']) - 1 else 0))
    need = en - st
    # Loop seamlessly if track shorter than chapter
    buf = np.zeros((need, 2), dtype=np.float32)
    pos = 0
    while pos < need:
        take = min(len(clip), need - pos)
        buf[pos:pos + take] = clip[:take]
        pos += take
    # Equal-power fade in/out
    fi = min(xfade, need // 3)
    fo = min(int(4.5 * SR) if idx == len(tl['chapters']) - 1 else xfade, need // 3)
    if fi > 0:
        env = np.sin(np.linspace(0, np.pi / 2, fi))[:, None]
        buf[:fi] *= env
    if fo > 0:
        env = np.cos(np.linspace(0, np.pi / 2, fo))[:, None]
        buf[-fo:] *= env
    music[st:en] += buf

music_wav = os.path.join(OUT_DIR, 'music.wav')
sf.write(music_wav, np.clip(music, -0.99, 0.99), SR, subtype='PCM_16')

# 3. Frame-exact CC0 SFX stem
print('3/4 Placing 34 frame-exact CC0 SFX cues...')
sfx = np.zeros((N, 2), dtype=np.float32)
shot_map = {}
for ch in tl['chapters']:
    for s in ch['shots']:
        shot_map[s['id']] = (ch['start'] + s['start'], ch['start'] + s['end'])

sfx_cache = {}
placed = 0
for sid, ratio, slug, gain in SFX_CUES:
    if sid not in shot_map:
        continue
    mp3 = os.path.join(SFX_LIB, f'{slug}.mp3')
    if not os.path.exists(mp3):
        continue
    if slug not in sfx_cache:
        d = decode_stereo_48k(mp3)
        pk = float(np.max(np.abs(d)) + 1e-6)
        sfx_cache[slug] = d / pk
    clip = sfx_cache[slug] * gain
    s0, s1 = shot_map[sid]
    t0 = s0 + (s1 - s0) * ratio
    a = max(0, int(round(t0 * SR)))
    b = min(N, a + len(clip))
    if b > a:
        sfx[a:b] += clip[:b - a]
        placed += 1

sfx_wav = os.path.join(OUT_DIR, 'sfx.wav')
sf.write(sfx_wav, np.clip(sfx, -0.99, 0.99), SR, subtype='PCM_16')
print(f'   Placed {placed} SFX cues.')

# 4. FFmpeg sidechaincompress ducking + mix + loudnorm (-14.0 LUFS / -1.0 dBTP)
print('4/4 Sidechain-ducking music under voice & mastering to -14.0 LUFS...')
master_flac = os.path.join(OUT_DIR, 'master.flac')
fc = (
    "[0:a]asplit=2[v_sc][v_mix];"
    "[1:a][v_sc]sidechaincompress=threshold=0.04:ratio=5:attack=30:release=450[m_duck];"
    "[v_mix][m_duck][2:a]amix=inputs=3:weights=1.0 0.88 0.80:normalize=0[mix];"
    "[mix]loudnorm=I=-14.0:TP=-1.0:LRA=11[out]"
)
subprocess.run([
    FF, '-y', '-i', voice_wav, '-i', music_wav, '-i', sfx_wav,
    '-filter_complex', fc, '-map', '[out]',
    '-ar', str(SR), '-c:a', 'flac', master_flac
], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

print(f'DONE! Stems & master saved in {OUT_DIR}: voice.wav, music.wav, sfx.wav, master.flac')
