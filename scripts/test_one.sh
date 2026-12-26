#!/usr/bin/env bash
# 单跑一个回归测试：scripts/test_one.sh t139_batch88.mjs
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
NAME="${1:?用法: scripts/test_one.sh <测试文件名，如 t139_batch88.mjs>}"
TARGET="$ROOT/tests/regression/$NAME"
if [ ! -f "$TARGET" ]; then
  echo "找不到测试：$TARGET" >&2
  echo "可用测试：" >&2
  ls "$ROOT/tests/regression" >&2
  exit 2
fi
TIMEOUT="${TEST_TIMEOUT:-420}"
mkdir -p "$ROOT/tests/logs" "$ROOT/tests/screenshots"
LOG="$ROOT/tests/logs/${NAME%.mjs}.log"
( cd "$ROOT" && timeout -k 5 "$TIMEOUT" node "$TARGET" ) 2>&1 | tee "$LOG"
