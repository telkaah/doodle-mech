#!/usr/bin/env python3
"""Make js/sound/kit_NAME.js from free recordings. Usage: samples.py NAME [NAME…]   (recipes in js/sound/kits*.json)
A recipe is one of
  {"gm": "acoustic_grand_piano", "notes": ["C2","E2"], "secs": 2.5, "kbps": 64, "loop": [1.0, 2.0]}      FluidR3 GM, CC BY 3.0
  {"vcsl": {"kick": "Membranophones/…/x.wav", "60": "…"}, "secs": 1.5, "kbps": 96}                         VCSL, CC0
Paths of the VCSL files are as in github.com/sgossner/VCSL. Notes are written with flats in GM (Db, Eb, Gb, Ab, Bb)."""
import base64, json, os, re, subprocess, sys, urllib.request, urllib.parse, tempfile
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
cache = os.path.join(tempfile.gettempdir(), 'kit-cache'); os.makedirs(cache, exist_ok=True)
N = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}


def get(url):
    f = os.path.join(cache, re.sub(r'\W+', '_', url)[-150:])
    if not os.path.exists(f):
        with urllib.request.urlopen(url, timeout=60) as r, open(f + '.part', 'wb') as o:
            o.write(r.read())
        os.replace(f + '.part', f)
    return f


def small(src, r):
    secs = r.get('secs', 2); f = min(.25, secs * .15); af = f"silenceremove=start_periods=1:start_threshold=-55dB,atrim=0:{secs},afade=t=out:st={secs - f}:d={f}" if not r.get('loop') else f"silenceremove=start_periods=1:start_threshold=-55dB,atrim=0:{secs}"
    if r.get('norm', True): af += f",loudnorm=I=-18:TP=-2:LRA=20" if r['norm'] == 'loud' else '' if r['norm'] is not True else ''
    o = subprocess.run(['ffmpeg', '-v', 'error', '-i', src, '-ac', '1', '-ar', '44100', '-af', af, '-f', 'wav', '-'], capture_output=True, check=True).stdout
    p = subprocess.run(['ffmpeg', '-v', 'info', '-f', 'wav', '-i', '-', '-af', 'volumedetect', '-f', 'null', '-'], input=o, capture_output=True).stderr.decode(); peak = float(re.search(r'max_volume: (-?[\d.]+)', p).group(1))
    return subprocess.run(['ffmpeg', '-v', 'error', '-f', 'wav', '-i', '-', '-af', f'volume={-2 - peak}dB', '-b:a', f"{r.get('kbps', 64)}k", '-f', 'mp3', '-'], input=o, capture_output=True, check=True).stdout


import glob
kits = {k: v for f in sorted(glob.glob(f'{root}/js/sound/kits*.json')) for k, v in json.load(open(f)).items()}
for name in sys.argv[1:] or list(kits):
    r = dict(kits[name]); r.setdefault('norm', True); keys = {}
    if 'gm' in r:
        s = open(get(f"https://raw.githubusercontent.com/gleitz/midi-js-soundfonts/gh-pages/FluidR3_GM/{r['gm']}-mp3.js")).read(); table = dict(re.findall(r'"([A-G]b?\d)": "data:audio/mp3;base64,([^"]+)"', s))
        for n in r['notes']:
            t = tempfile.NamedTemporaryFile(suffix='.mp3', delete=False); t.write(base64.b64decode(table[n])); t.close(); m = re.match(r'([A-G])(b?)(\d)', n); keys[N[m[1]] - len(m[2]) + 12 * (int(m[3]) + 1)] = small(t.name, r); os.unlink(t.name)
    else:
        for k, p in r['vcsl'].items(): keys[k] = small(get('https://raw.githubusercontent.com/sgossner/VCSL/master/' + urllib.parse.quote(p)), r)
    body = json.dumps({'keys': {str(k): base64.b64encode(v).decode() for k, v in keys.items()}, **({'loop': r['loop']} if r.get('loop') else {})})
    open(f'{root}/js/sound/kit_{name}.js', 'w').write(f"// {'FluidR3 GM soundfont by Frank Wen, CC BY 3.0 (https://creativecommons.org/licenses/by/3.0/us/), shortened and recompressed' if 'gm' in r else 'Versilian Community Sample Library (github.com/sgossner/VCSL), CC0 1.0'}. Made by tools/samples.py.\nSound.bank('{name}', {body});\n"); print(name, len(keys), 'notes', round(len(body) / 1024), 'KB')
