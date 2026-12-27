#!/usr/bin/env bash
# 构建本地 31 枪私有完整版（含受限 TaCZ 资源，仅留存在本机 dist-local/，禁止提交/发布到公开渠道）。
# 用法：
#   bash scripts/build_local.sh [bundle.json] [out.html]
# 默认：.tacz-cache/bundles/v96-m6.bundle.json -> dist-local/mission-action-v96-m6.html
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
BUNDLE="${1:-$ROOT/.tacz-cache/bundles/v96-m6.bundle.json}"
OUT="${2:-$ROOT/dist-local/mission-action-v96-m6.html}"
if [ ! -f "$BUNDLE" ]; then
  echo "[build_local] 缺少本地 31 枪 bundle：$BUNDLE" >&2
  echo "[build_local] 受限 TaCZ 资源不入公开仓库；请按 docs/HANDOFF.md 在本地 .tacz-cache/ 准备。" >&2
  exit 2
fi
mkdir -p "$(dirname "$OUT")"
python3 "$ROOT/src/build.py" --tacz-bundle "$BUNDLE" --out "$OUT"
node - "$OUT" <<'NODE'
const fs = require('fs'), crypto = require('crypto');
const out = process.argv[2];
const html = fs.readFileSync(out, 'utf8');
const m = html.match(/<script id="tacz-bundle" type="application\/json">([\s\S]*?)<\/script>/);
if (!m) { console.error('[build_local] 产物缺少内嵌 tacz-bundle'); process.exit(1); }
const bundle = JSON.parse(m[1]);
const guns = Object.keys(bundle.guns || {});
if (guns.length !== 31) { console.error('[build_local] 期望 31 把正式枪，实际 ' + guns.length); process.exit(1); }
const buf = fs.readFileSync(out);
const sha = crypto.createHash('sha256').update(buf).digest('hex');
console.log('[build_local] OK: ' + out);
console.log('[build_local] bytes=' + buf.length + ' guns=' + guns.length + ' sha256=' + sha);
console.log('[build_local] 私有本地产物：仅通过云电脑私有文件交付给用户，不上传公开托管/GitHub/线上。');
NODE
