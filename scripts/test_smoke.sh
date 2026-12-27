#!/usr/bin/env bash
# 冒烟/快速验收：check + build + v96 公开版可运行的核心双端测试。
# v96 起公开构建不含 TaCZ 资源，正式战斗入口会被拦截；旧 t107–t151 回归依赖无资源开战，将在 M7 按 v96 需求收敛替换。
# 默认运行 v96 验收套件：t153（M2 31 枪完整版双端）、t154（M3 单机化/个人战绩/离线）、t155（M4 本地档案/可选云备份/离线备份码）、t156（M5 WebGPU 原型 + RenderCore 可选后端）、t157（M6 31 枪逐枪深验）、t158（M7.1 贴图缓存 + 真实官方 JAR 浏览器导入）、t159（M7.1 全 14 模式轻量 Smoke）、t160（M7.2 电脑端取消游戏内操作提示）与 t161（M7.3 大厅入口重排 + 本地生涯排行榜 + 枪械皮肤并入枪械改装）。可用 SMOKE_TESTS 覆盖列表。
# 若本地存在 dist-local/mission-action-v96-m6.html，则统一传给各测试复用 31 枪完整版；公开/CI 环境无 bundle 时各测试自动跳过本地资源段并跑公开/静态断言。
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
bash scripts/check.sh
bash scripts/build.sh
if [ -f .tacz-cache/bundles/v96-selected.bundle.json ] && [ -d node_modules/three ]; then node scripts/build_webgpu_proto.mjs >/dev/null; fi
if [ -f dist-local/mission-action-v96-m6.html ]; then export COD_TACZ_TEST_HTML="$ROOT/dist-local/mission-action-v96-m6.html"; fi
TESTS="${SMOKE_TESTS:-t153_v96_m2.mjs t154_v96_m3.mjs t155_v96_m4.mjs t156_v96_m5.mjs t157_v96_m6.mjs t158_v96_m71.mjs t159_v96_m71_modes.mjs t160_v96_m72_pc_hints.mjs t161_v96_m73_lobby.mjs}"
ok=0; fail=0; TOTAL=0
for t in $TESTS; do
  TOTAL=$((TOTAL+1))
  echo "=== SMOKE START $t ==="
  if bash scripts/test_one.sh "$t"; then ok=$((ok+1)); echo "=== SMOKE PASS $t ==="; else fail=$((fail+1)); echo "=== SMOKE FAIL $t ==="; fi
done
echo "[smoke] 完成：${ok}/${TOTAL} 通过，${fail} 失败"
[ "$fail" -eq 0 ]
