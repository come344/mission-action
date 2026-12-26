#!/usr/bin/env bash
# 冒烟/快速验收：check + build + t139（第 88 批专项，双端约 2 分钟）
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
bash scripts/check.sh
bash scripts/build.sh
bash scripts/test_one.sh t139_batch88.mjs
