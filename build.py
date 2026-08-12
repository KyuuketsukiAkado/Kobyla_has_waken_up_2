#!/usr/bin/env python3
"""Build KOBYLA_HAS_WAKEN_UP_2_3D.html — single-file 3D game (part 2)."""
import os, sys

ROOT = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(ROOT, 'src')
OUT = os.path.join(ROOT, 'KOBYLA_HAS_WAKEN_UP_2_3D.html')

SCRIPTS = [
    ('vendor/three.min.js', None),
    ('src/text.js', None),
    ('src/engine.js', None),
    ('src/audio.js', None),
    ('src/assets.js', None),
    ('src/map.js', None),
    ('src/mare.js', None),
    ('src/scares.js', None),
    ('src/ui.js', None),
    ('src/game.js', None),
    ('src/main.js', None),
]

def main():
    with open(os.path.join(ROOT, 'template.html'), encoding='utf-8') as f:
        html = f.read()

    scripts_html = []
    for path, _ in SCRIPTS:
        full = os.path.join(ROOT, path)
        if not os.path.exists(full):
            print(f'MISSING: {full}')
            sys.exit(1)
        with open(full, encoding='utf-8') as f:
            code = f.read()
        scripts_html.append(f'<script>\n{code}\n</script>')

    html = html.replace('<!-- __SCRIPTS__ -->', '\n'.join(scripts_html))

    with open(OUT, 'w', encoding='utf-8') as f:
        f.write(html)

    size = os.path.getsize(OUT) / 1024
    print(f'OK: {OUT} ({size:.0f} KB)')

if __name__ == '__main__':
    main()
