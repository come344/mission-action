#!/usr/bin/env bash
# 静态检查：JS 语法 / Python 语法 / 测试脚本语法 / 禁止硬编码本机绝对路径
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

for f in g1_data.js g2_world.js g3_actors.js g4_game.js g5_ui.js g6_account.js; do
  node --check "src/$f"
done
python3 - "$ROOT/src/build.py" <<'PY'
import ast, sys
ast.parse(open(sys.argv[1], encoding='utf-8').read(), filename=sys.argv[1])
PY
for f in tests/regression/*.mjs tests/lib/*.mjs scripts/*.sh; do
  case "$f" in
    *.mjs) node --check "$f" ;;
    *.sh) bash -n "$f" ;;
  esac
done

if grep -RIn --exclude=check.sh "/home/user/" src tests/regression tests/lib scripts 2>/dev/null | grep -v '^Binary' >/dev/null; then
  echo "[check] 发现硬编码本机绝对路径，请改为相对仓库根路径：" >&2
  grep -RIn --exclude=check.sh "/home/user/" src tests/regression tests/lib scripts 2>/dev/null | head -20 >&2
  exit 1
fi

echo "[check] OK: 6 个 JS 模块 + build.py + $(ls tests/regression/*.mjs | wc -l) 个回归测试语法正确，无硬编码本机路径"
