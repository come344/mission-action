#!/usr/bin/env bash
# 发布 使命行动.html 到既有豆包 HTML 应用（第 88 批基线：app_17mdm67kryn）
# 前置：已安装并登录 lark-cli；先执行 bash scripts/check.sh && bash scripts/build.sh
# 用法：
#   bash scripts/deploy.sh --dry-run     # 只打印将执行的命令
#   bash scripts/deploy.sh               # 发布并轮询到 finished
# 环境变量：APP_ID（默认 app_17mdm67kryn）、POLL_MAX（默认 75 次 × 4 秒 ≈ 5 分钟）
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
APP_ID="${APP_ID:-app_17mdm67kryn}"
cd "$ROOT"
if [ ! -s "./使命行动.html" ]; then
  echo "[deploy] 缺少 ./使命行动.html，请先运行：bash scripts/build.sh" >&2
  exit 1
fi
if [ "${1:-}" = "--dry-run" ]; then
  echo "cd $ROOT && ls -la ./使命行动.html && lark-cli apps +deploy --file-path ./使命行动.html --app-id $APP_ID"
  exit 0
fi
if ! command -v lark-cli >/dev/null 2>&1; then
  echo "[deploy] 未找到 lark-cli；请改为按 docs/RELEASE.md 手动发布，或交付本地 使命行动.html" >&2
  exit 127
fi
ls -la ./使命行动.html
OUT="$(lark-cli apps +deploy --file-path ./使命行动.html --app-id "$APP_ID")"
printf '%s\n' "$OUT"
OK="$(printf '%s' "$OUT" | python3 -c "import sys,json; print(json.load(sys.stdin).get('ok',False))" 2>/dev/null || echo False)"
if [ "$OK" != "True" ] && [ "$OK" != "true" ]; then
  echo "[deploy] 发布未被受理，请看上方返回 JSON 的 error 字段；不要盲目重试。" >&2
  exit 1
fi
RID="$(printf '%s' "$OUT" | python3 -c "import sys,json; print((json.load(sys.stdin).get('data') or {}).get('release_id',''))" 2>/dev/null || true)"
if [ -z "$RID" ]; then
  echo "[deploy] 未拿到 release_id；若上方已返回 online_url，说明同步完成，可直接交付。" >&2
  exit 0
fi
MAX="${POLL_MAX:-75}"
for i in $(seq 1 "$MAX"); do
  R="$(lark-cli apps +release-get --app-id "$APP_ID" --release-id "$RID")"
  STATUS="$(printf '%s' "$R" | python3 -c "import sys,json; print((json.load(sys.stdin).get('data') or {}).get('status',''))" 2>/dev/null || true)"
  URL="$(printf '%s' "$R" | python3 -c "import sys,json; print((json.load(sys.stdin).get('data') or {}).get('online_url',''))" 2>/dev/null || true)"
  echo "[deploy] release=$RID status=$STATUS ($i/$MAX)"
  if [ "$STATUS" = "finished" ]; then
    echo "[deploy] 完成：$URL"
    echo "[deploy] 注意：发布成功后直接用 present_files 交付 online_url，不要再用浏览器访问链接做检查。"
    exit 0
  fi
  if [ "$STATUS" = "failed" ]; then
    printf '%s\n' "$R" >&2
    echo "[deploy] 发布失败；请按 docs/RELEASE.md 降级交付本地 使命行动.html，不要死等。" >&2
    exit 1
  fi
  sleep 4
done
echo "[deploy] 轮询超时（release=$RID），按 docs/RELEASE.md 降级交付本地 使命行动.html。" >&2
exit 2
