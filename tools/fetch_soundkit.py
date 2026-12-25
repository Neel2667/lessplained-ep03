#!/usr/bin/env python3
"""Downloads selected CC0 music beds & SFX from soundza.com/r/<slug>.json
and decodes embedded base64 MP3 data URLs into audio/sfx_lib/<slug>.mp3
plus audio/sfx_lib/manifest.json (including hitPoint seconds)."""
import base64, json, os, re, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, 'audio', 'sfx_lib')
os.makedirs(OUT_DIR, exist_ok=True)

SLUGS = [
    # 7 Chapter Music Beds (CC0)
    'observing-the-star',       # ch01
    'ambient-arp-pad',          # ch02
    'now-thats-automation',     # ch03
    'techno-drive',             # ch04
    'cinematic-synth-pad',      # ch05
    'first-light-particles',    # ch06
    'orchestral-ending',        # ch07
    # 16 Curated Sci-Fi & Explainer SFX (CC0)
    'ascending-space-sweep',
    'space-swoosh',
    'big-whoosh-swipe',
    'record-rewind-whoosh',
    'whoosh-for-whip-zoom',
    'cinematic-braam',
    'explosive-impact-whoosh',
    'distant-bass-boom',
    'cinematic-sub-drop',
    'deep-sub-drop',
    'power-down-sweep',
    'filtered-sci-fi-riser',
    'cinematic-tension-riser',
    'orchestral-tension-riser',
    'metallic-riser-hit',
    'crystalline-shimmer-sting',
    'sci-fi-glitch-blip',
]

manifest = {}
for slug in SLUGS:
    url = f'https://soundza.com/r/{slug}.json'
    try:
        req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
        with urllib.request.urlopen(req, timeout=20) as resp:
            data = json.loads(resp.read().decode('utf-8'))
        mp3_bytes = None
        hit_point = 0.0
        dur = 0.0
        for fobj in data.get('files', []):
            content = fobj.get('content', '')
            m_hp = re.search(r'hitPoint(?:Seconds)?["\']?\s*[:=]\s*([\d.]+)', content)
            if m_hp:
                hit_point = float(m_hp.group(1))
            m_du = re.search(r'duration(?:Seconds)?["\']?\s*[:=]\s*([\d.]+)', content)
            if m_du:
                dur = float(m_du.group(1))
            m_b64 = re.search(r'data:audio/(?:mpeg|mp3);base64,([A-Za-z0-9+/=]+)', content)
            if m_b64:
                mp3_bytes = base64.b64decode(m_b64.group(1))
                break
        if mp3_bytes:
            out_file = os.path.join(OUT_DIR, f'{slug}.mp3')
            with open(out_file, 'wb') as out:
                out.write(mp3_bytes)
            manifest[slug] = {'file': f'{slug}.mp3', 'bytes': len(mp3_bytes), 'hitPoint': hit_point, 'duration': dur}
            print(f'OK   {slug:28s} {len(mp3_bytes)//1024:5d} KB  hit={hit_point:.3f}s')
        else:
            print(f'SKIP {slug:28s} (no inline audio found)')
    except Exception as e:
        print(f'ERR  {slug:28s} {e}')

with open(os.path.join(OUT_DIR, 'manifest.json'), 'w') as mf:
    json.dump(manifest, mf, indent=2)
print(f'\nDownloaded {len(manifest)}/{len(SLUGS)} CC0 assets -> {OUT_DIR}')
