#!/usr/bin/env bash
# v96 全量验收（默认执行 v96 活跃套件 t153–t161：M2–M6 + M7.1 缓存/真实官方 JAR 导入/全模式 Smoke + M7.2 电脑端取消游戏内提示 + M7.3 大厅入口重排/本地生涯排行榜/皮肤并入改装；旧 t102–t151 针对 v95 及更早行为，不再作为默认验收项；可传测试文件名只跑指定项）
# 本地 TaCZ 专项 t144/t146/t147/t148/t149 与性能基线专项 t150 需要按 docs/HANDOFF.md 准备 gitignore 的验收包、真实 JAR/ZIP 与 v94 HTML；CI 不运行这些本地资源专项。
# t158 需要本地 .tacz-cache/official/tacz_default_gun_b971bad7.jar（真实官方 JAR）执行完整导入流程，t159 需要本地 31 枪完整版执行 14 模式初始化；缺失时两者显式 SKIP 本地段并保留静态/公开断言。
# 用法：
#   bash scripts/test_full.sh                 # 全量
#   bash scripts/test_full.sh t139_batch88.mjs t137_batch86.mjs
# 环境变量：TEST_TIMEOUT（单测超时秒，默认 420）
set -uo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
TIMEOUT="${TEST_TIMEOUT:-420}"
mkdir -p tests/logs tests/screenshots
# 本地存在 31 枪完整版时统一复用（与 test_smoke.sh 一致）；公开/CI 无本地资源时各测试自动 SKIP 本地资源段。
if [ -f "$ROOT/dist-local/mission-action-v96-m6.html" ]; then export COD_TACZ_TEST_HTML="$ROOT/dist-local/mission-action-v96-m6.html"; fi
STAMP="$(date +%Y%m%d_%H%M%S)"
LOG="$ROOT/tests/logs/full_${STAMP}.log"
SUM="$ROOT/tests/logs/full_${STAMP}.summary.txt"
: > "$LOG"; : > "$SUM"

TESTS=()
if [ "$#" -gt 0 ]; then
  for t in "$@"; do
    if [ -f "$t" ]; then TESTS+=("$t"); elif [ -f "$ROOT/tests/regression/$t" ]; then TESTS+=("$ROOT/tests/regression/$t"); else echo "找不到测试：$t" >&2; exit 2; fi
  done
else
  # v96 里程碑验收套件：覆盖 M2 旧枪剪枝+31 枪、M3 单机化、M4 离线/备份、M5 WebGPU、M6 逐枪深验、M7.1 贴图缓存/真实官方 JAR 导入/全模式 Smoke、M7.2 PC 游戏内提示移除
  # （旧 t102–t151 断言 v95 的旧枪/榜单/聊天/无资源开战行为，已被这些新测试替换，不能只删测试制造全绿）
  for n in t153_v96_m2.mjs t154_v96_m3.mjs t155_v96_m4.mjs t156_v96_m5.mjs t157_v96_m6.mjs t158_v96_m71.mjs t159_v96_m71_modes.mjs t160_v96_m72_pc_hints.mjs t161_v96_m73_lobby.mjs; do
    [ -f "$ROOT/tests/regression/$n" ] && TESTS+=("$ROOT/tests/regression/$n")
  done
fi

fail=0; pass=0; total=${#TESTS[@]}
echo "[full] 共 ${total} 个测试，单测超时 ${TIMEOUT}s；日志：tests/logs/full_${STAMP}.log"
for t in "${TESTS[@]}"; do
  name="$(basename "$t")"
  echo "=== START $name $(date +%H:%M:%S)" >> "$LOG"
  timeout -k 5 "$TIMEOUT" node "$t" >> "$LOG" 2>&1
  code=$?
  echo "=== EXIT $name $code $(date +%H:%M:%S)" >> "$LOG"
  if [ "$code" -eq 0 ]; then
    pass=$((pass+1)); echo "PASS  $name"
  else
    fail=$((fail+1)); echo "FAIL  $name (exit $code)"
  fi
  printf '%s\t%s\n' "$name" "$code" >> "$SUM"
done

echo "[full] 完成：${pass}/${total} 通过，${fail} 失败"
echo "[full] 日志：tests/logs/full_${STAMP}.log"
echo "[full] 汇总：tests/logs/full_${STAMP}.summary.txt"
if [ "$fail" -ne 0 ]; then
  echo "[full] 提示：可单跑复核失败项：bash scripts/test_one.sh <测试文件名>" >&2
  exit 1
fi
