#!/usr/bin/env python3
"""Render wrapper for @Lessplained Ep03 (1920x1080, 30fps, H.264 yuv420p, CRF 19).

Usage:
  python3 render_long.py --smoke 2
  python3 render_long.py --chapter ch01
  python3 render_long.py --out out/long.mp4
"""
import argparse, os, shutil, subprocess, sys

ROOT = os.path.dirname(os.path.abspath(__file__))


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


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--chapter', default=None)
    ap.add_argument('--smoke', type=float, default=0.0)
    ap.add_argument('--fps', type=int, default=30)
    ap.add_argument('--out', default=None)
    a = ap.parse_args()

    out = a.out or (f'out/{a.chapter}_preview.mp4' if a.chapter else ('out/smoke.mp4' if a.smoke > 0 else 'out/long.mp4'))
    cmd = ['node', os.path.join(ROOT, 'render', 'render.mjs'), '--out', out, '--fps', str(a.fps), '--ffmpeg', find_ffmpeg()]
    if a.chapter:
        cmd += ['--chapter', a.chapter]
    if a.smoke > 0:
        cmd += ['--smoke', str(a.smoke)]
    subprocess.run(cmd, cwd=ROOT, check=True)


if __name__ == '__main__':
    main()
