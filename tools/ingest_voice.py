#!/usr/bin/env python3
"""Normalize user-supplied Google Vids voiceover audio into build/long/voice48.wav
and emit build/long/audio_probe.json with exact chapter/total durations.

Accepts either:
  - Per-chapter files: audio/voice_raw/ch01.(mp3|wav|m4a) ... ch07.(mp3|wav|m4a)
  - Or a single full file: audio/voice_raw/full.(mp3|wav|m4a)
"""
import glob, json, os, re, shutil, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW_DIR = os.path.join(ROOT, 'audio', 'voice_raw')
OUT_DIR = os.path.join(ROOT, 'build', 'long')
os.makedirs(OUT_DIR, exist_ok=True)


def find_ffmpeg():
    env = os.environ.get('FFMPEG')
    if env and os.path.exists(env):
        return env
    p = shutil.which('ffmpeg')
    if p:
        return p
    try:
        import imageio_ffmpeg
        return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception:
        sys.exit('ffmpeg not found. Install ffmpeg or `pip install imageio-ffmpeg`.')


def duration_of(ff, path):
    err = subprocess.run([ff, '-hide_banner', '-i', path], capture_output=True, text=True).stderr
    m = re.search(r'Duration: (\d+):(\d+):([\d.]+)', err)
    if not m:
        sys.exit(f'Could not read duration for {path}')
    return int(m.group(1)) * 3600 + int(m.group(2)) * 60 + float(m.group(3))


def main():
    ff = find_ffmpeg()
    ch_files = sorted(glob.glob(os.path.join(RAW_DIR, 'ch[0-9][0-9].*')))
    full_files = sorted(glob.glob(os.path.join(RAW_DIR, 'full.*'))) or sorted(
        p for p in glob.glob(os.path.join(RAW_DIR, '*'))
        if os.path.splitext(p)[1].lower() in ('.mp3', '.wav', '.m4a', '.mp4', '.mov', '.webm', '.ogg', '.flac')
    )

    out_wav = os.path.join(OUT_DIR, 'voice48.wav')
    report = {'mode': None, 'chapters': [], 'total_sec': 0.0}

    if ch_files:
        report['mode'] = 'per_chapter'
        concat_list = os.path.join(OUT_DIR, 'concat_list.txt')
        norm_paths = []
        cursor = 0.0
        for src in ch_files:
            stem = os.path.splitext(os.path.basename(src))[0]
            norm = os.path.join(OUT_DIR, f'{stem}_48k.wav')
            subprocess.run([ff, '-y', '-i', src, '-ac', '1', '-ar', '48000', '-c:a', 'pcm_s16le', norm],
                           check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            dur = duration_of(ff, norm)
            report['chapters'].append({'id': stem, 'src': os.path.basename(src), 'start': round(cursor, 3), 'end': round(cursor + dur, 3), 'dur': round(dur, 3)})
            cursor += dur
            norm_paths.append(norm)
        with open(concat_list, 'w') as f:
            for p in norm_paths:
                f.write(f"file '{p}'\n")
        subprocess.run([ff, '-y', '-f', 'concat', '-safe', '0', '-i', concat_list, '-c', 'copy', out_wav],
                       check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        report['total_sec'] = round(cursor, 3)
    elif full_files:
        report['mode'] = 'single_file'
        src = full_files[0]
        subprocess.run([ff, '-y', '-i', src, '-ac', '1', '-ar', '48000', '-c:a', 'pcm_s16le', out_wav],
                       check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        dur = duration_of(ff, out_wav)
        report['total_sec'] = round(dur, 3)
        report['src'] = os.path.basename(src)
    else:
        sys.exit(f'No voiceover files found in {RAW_DIR}. Add ch01..ch07.(mp3|wav|m4a) or full.(mp3|wav|m4a).')

    report_path = os.path.join(OUT_DIR, 'audio_probe.json')
    with open(report_path, 'w') as f:
        json.dump(report, f, indent=2)
    print(f'Ingested voiceover -> {out_wav} ({report["total_sec"]:.2f}s, mode={report["mode"]})')


if __name__ == '__main__':
    main()
