#!/usr/bin/env bash
# AI 交接门禁：静态检查 + 若改动 src/ 则强制要求同步交接文档、测试与版本号。
# 用法：
#   bash scripts/preflight.sh          # 本地提交前：检查相对 HEAD 的已修改/未跟踪文件
#   bash scripts/preflight.sh --ci     # CI：基于当前提交（含 src 变更时校验同一提交内的交接文件）
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
MODE="${1:-local}"
bash scripts/check.sh
node -e "JSON.parse(require('fs').readFileSync('package.json','utf8')); console.log('[preflight] package.json 合法')"

if [ "$MODE" = "--ci" ]; then
  if [ -n "${GITHUB_BASE_REF:-}" ]; then
    git fetch --no-tags origin "$GITHUB_BASE_REF" >/dev/null 2>&1 || true
    FILES="$(git diff --name-only "origin/$GITHUB_BASE_REF"...HEAD 2>/dev/null || true)"
  else
    FILES="$(git diff-tree --no-commit-id --name-only -r HEAD 2>/dev/null || true)"
  fi
else
  FILES="$(git diff --name-only HEAD; git ls-files --others --exclude-standard)"
fi
FILES="$(printf '%s\n' "$FILES" | sed '/^$/d' | sort -u)"

has_file() { printf '%s\n' "$FILES" | grep -qx "$1"; }
has_prefix() { printf '%s\n' "$FILES" | grep -q "^$1"; }

SRC_CHANGED=0
if printf '%s\n' "$FILES" | grep -q '^src/.*\.\(js\|html\|py\|json\)$' || has_file "src/build.py"; then SRC_CHANGED=1; fi

if [ "$SRC_CHANGED" = "1" ]; then
  missing=0
  for f in docs/HANDOFF.md CHANGELOG.md docs/RELEASES.md package.json; do
    if ! has_file "$f"; then echo "[preflight] 改了 src/ 但未同步交接文件：$f" >&2; missing=1; fi
  done
  if ! has_prefix "tests/regression/"; then echo "[preflight] 改了 src/ 但未新增/更新任何 tests/regression 测试" >&2; missing=1; fi
  if [ "$missing" = "1" ]; then
    echo "[preflight] 失败：每批源码改动必须同步 docs/HANDOFF.md、CHANGELOG.md、docs/RELEASES.md、package.json 版本与回归测试（见 AGENTS.md §2）" >&2
    exit 1
  fi
  echo "[preflight] 源码改动已同步交接文档/版本号/回归测试 ✅"
else
  echo "[preflight] 无 src/ 改动（文档/测试/脚本改动），跳过交接必填校验"
fi

# 禁止把构建产物/归档/截图/日志加入暂存区
if git diff --cached --name-only 2>/dev/null | grep -Eq '^(使命行动\.html|archive/|tests/screenshots/.*\.(png|jpg)$|tests/logs/.*\.(log|txt)$)'; then
  echo "[preflight] 失败：检测到构建产物/归档/截图/日志进入暂存区，请移出 git add" >&2
  git diff --cached --name-only | grep -E '^(使命行动\.html|archive/|tests/screenshots/.*\.(png|jpg)$|tests/logs/.*\.(log|txt)$)' >&2
  exit 1
fi
echo "[preflight] OK（待提交/变更文件 $(printf '%s\n' "$FILES" | grep -c . || true) 个）"
