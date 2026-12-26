# -*- coding: utf-8 -*-
import io, os, sys, argparse
base = os.path.dirname(os.path.abspath(__file__))
root = os.path.dirname(base)
_ap = argparse.ArgumentParser(description='Build single-file 使命行动.html')
_ap.add_argument('--out', default=os.path.join(root, '使命行动.html'), help='output html path (default: repo root/使命行动.html)')
_args, _ = _ap.parse_known_args()
head = io.open(os.path.join(base, '01_head.html'), encoding='utf-8').read()
body = io.open(os.path.join(base, '02_ui.html'), encoding='utf-8').read()
tail = '\n</div>\n<script>\n/* ===== three.js r157 (inlined) ===== */\n' + io.open(os.path.join(base, 'vendor', 'three.min.js'), encoding='utf-8').read() + '\n</script>\n'
parts = ['g1_data.js', 'g2_world.js', 'g3_actors.js', 'g4_game.js', 'g6_account.js', 'g5_ui.js']
scripts = []
for p in parts:
    scripts.append('<script>\n/* ===== ' + p + ' ===== */\n' + io.open(os.path.join(base, p), encoding='utf-8').read() + '\n</script>\n')
html = head + body + tail + ''.join(scripts) + '</body>\n</html>\n'
out = os.path.abspath(_args.out)
os.makedirs(os.path.dirname(out), exist_ok=True)
with io.open(out, 'w', encoding='utf-8') as f:
    f.write(html)
print(out, len(html.encode('utf-8')))