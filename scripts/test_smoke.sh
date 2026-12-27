#!/usr/bin/env bash
# 冒烟/快速验收：check + build + v96 公开版可运行的核心双端测试。
# v96 起公开构建不含 TaCZ 资源，正式战斗入口会被拦截；旧 t107–t151 回归依赖无资源开战，将在 M2/M7 按 v96 需求收敛替换。
# 本地若存在 dist-local/mission-action-v96-m2.html，t153 还会自动执行 32 枪完整版双端验收。可用 SMOKE_TESTS 覆盖列表。
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
bash scripts/check.sh
bash scripts/build.sh
TESTS="${SMOKE_TESTS:-t153_v96_m2.mjs}"
ok=0; fail=0; TOTAL=0
for t in $TESTS; do
  TOTAL=$((TOTAL+1))
  echo "=== SMOKE START $t ==="
  if bash scripts/test_one.sh "$t"; then ok=$((ok+1)); echo "=== SMOKE PASS $t ==="; else fail=$((fail+1)); echo "=== SMOKE FAIL $t ==="; fi
done
echo "[smoke] 完成：${ok}/${TOTAL} 通过，${fail} 失败"
[ "$fail" -eq 0 ]
