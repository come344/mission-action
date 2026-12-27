#!/usr/bin/env bash
# 全量回归（默认按版本号顺序执行 tests/regression 内全部 t102+ 活跃专项；可传测试文件名只跑指定项）
# 本地 TaCZ 专项 t144/t146/t147/t148/t149 与性能基线专项 t150 需要按 docs/HANDOFF.md 准备 gitignore 的验收包、真实 JAR/ZIP 与 v94 HTML；CI 不运行这些本地资源专项。
# 用法：
#   bash scripts/test_full.sh                 # 全量
#   bash scripts/test_full.sh t139_batch88.mjs t137_batch86.mjs
# 环境变量：TEST_TIMEOUT（单测超时秒，默认 420）
set -uo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
TIMEOUT="${TEST_TIMEOUT:-420}"
mkdir -p tests/logs tests/screenshots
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
  while IFS= read -r t; do
    case "$(basename "$t")" in t100*|t101*) continue;; esac
    TESTS+=("$t")
  done < <(ls "$ROOT"/tests/regression/t[0-9]*_*.mjs 2>/dev/null | sort -V)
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
  echo "[full] 提示：t123 / t128 在机器高负载时偶发失败，可单跑复核：bash scripts/test_one.sh <测试文件名>" >&2
  exit 1
fi
