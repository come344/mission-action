# -*- coding: utf-8 -*-
import io, os, sys, argparse, json
base = os.path.dirname(os.path.abspath(__file__))
root = os.path.dirname(base)
_ap = argparse.ArgumentParser(description='Build single-file 使命行动.html')
_ap.add_argument('--out', default=os.path.join(root, '使命行动.html'), help='output html path (default: repo root/使命行动.html)')
_ap.add_argument('--cloud-api', default=os.environ.get('COD_CLOUD_API', ''), help='持久化云存档后端 URL（写入 meta cod-cloud-api；留空则回退旧版公共中转）')
_args, _ = _ap.parse_known_args()
head = io.open(os.path.join(base, '01_head.html'), encoding='utf-8').read()
body = io.open(os.path.join(base, '02_ui.html'), encoding='utf-8').read()
tail = '\n</div>\n<script>\n/* ===== three.js r157 (inlined) ===== */\n' + io.open(os.path.join(base, 'vendor', 'three.min.js'), encoding='utf-8').read() + '\n</script>\n'
manifest = json.load(io.open(os.path.join(base, 'build.manifest.json'), encoding='utf-8'))
scripts = []
for grp in manifest['groups']:
    files = grp['files']
    chunks = []
    for f in files:
        chunks.append(io.open(os.path.join(base, f), encoding='utf-8').read())
    header = '/* ===== ' + grp['name'] + (' (' + ' + '.join(files) + ')' if len(files) > 1 else '') + ' ===== */'
    scripts.append('<script>\n' + header + '\n' + '\n'.join(chunks) + '\n</script>\n')
if _args.cloud_api:
    _cu = _args.cloud_api.strip().rstrip('/').replace('"', '&quot;')
    head = head.replace('<meta name="cod-cloud-api" content="">', '<meta name="cod-cloud-api" content="' + _cu + '">', 1)
html = head + body + tail + ''.join(scripts) + '</body>\n</html>\n'
out = os.path.abspath(_args.out)
os.makedirs(os.path.dirname(out), exist_ok=True)
with io.open(out, 'w', encoding='utf-8') as f:
    f.write(html)
print(out, len(html.encode('utf-8')))