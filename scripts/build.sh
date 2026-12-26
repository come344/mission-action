#!/usr/bin/env bash
# 构建：src/* -> 仓库根 使命行动.html（可透传 --out 指定输出路径）
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT/src"
python3 build.py "$@"
