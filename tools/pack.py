# Copies the game into out/doodle-mech, the folder that is pushed to GitHub. python3 tools/pack.py
import re, shutil, pathlib
root = pathlib.Path(__file__).resolve().parent.parent; to = root / 'out/doodle-mech'
for d in ('js', 'js/sound', 'css', 'img', 'tools'):
    (to / d).mkdir(exist_ok=True)
    for f in (to / d).glob('*'):
        if f.is_file() and not (root / d / f.name).exists(): f.unlink()
    for f in (root / d).glob('*'):
        if f.is_file(): shutil.copy2(f, to / d / f.name)
site = 'https://telkaah.github.io/doodle-mech/' # link previews need full addresses
text = 'A bullet hell shooter where the upgrades include the game itself. Fly a mech through ten levels and take the graphics from pencil sketch to vector arcade, through the console generations and beyond.'
s = (root / 'index.html').read_text()
s = re.sub(r'<meta name="claude:search"[^>]*>', f'<meta name="description" content="{text}">\n<meta property="og:title" content="Upgrade Upgrade Upgrade">\n<meta property="og:description" content="{text}">\n<meta property="og:type" content="website">\n<meta property="og:url" content="{site}">\n<meta property="og:image" content="{site}docs/card.jpg">\n<meta name="twitter:card" content="summary_large_image">', s)
assert s.count('</body>') == 1; s = s.replace('</body>', '<script src="js/count.js"></script>\n</body>') # visits are counted on the public page only
(to / 'index.html').write_text(s); shutil.copy2(root / 'gallery.html', to / 'gallery.html'); shutil.copy2(root / 'CONTRACT.md', to / 'docs/art-and-code-guide.md')
