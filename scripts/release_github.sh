#!/usr/bin/env bash
# 在 GitHub Releases 上附加构建产物（mission-action-<tag>.html + .sha256；GitHub 资产名仅支持 ASCII，故用英文前缀），方便回滚时直接下载可运行版本。
# 用法：bash scripts/release_github.sh <tag> [标题]
#       DRY_RUN=1 bash scripts/release_github.sh v89     # 只打印将执行的动作
# 前置：已安装并登录 gh，仓库 origin 指向 GitHub；产物使命行动.html已由 scripts/build.sh 生成。
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
TAG="${1:?用法: scripts/release_github.sh <tag> [标题]}"
TITLE="${2:-使命行动 $TAG}"
if [ ! -s "./使命行动.html" ]; then echo "[release] 缺少 使命行动.html，先构建"; bash scripts/build.sh; fi
SHA="$(sha256sum ./使命行动.html | awk '{print $1}')"
BYTES="$(wc -c < ./使命行动.html | tr -d ' ')"
TMP="$(mktemp -d)"
cp ./使命行动.html "$TMP/mission-action-${TAG}.html"
printf '%s  mission-action-%s.html\n' "$SHA" "$TAG" > "$TMP/mission-action-${TAG}.sha256"
cat > "$TMP/notes.md" <<NOTES
## 《使命行动》${TAG}

- 构建产物：\`mission-action-${TAG}.html\`（${BYTES} 字节，解压/下载后可直接重命名为 使命行动.html 使用）
- sha256：\`${SHA}\`
- 源码：本仓库 Git tag \`${TAG}\`
- 使用：单文件 HTML，下载后用浏览器直接打开；历史版本与回滚流程见仓库 \`docs/RELEASES.md\` / \`docs/RELEASE.md\`。
NOTES
if [ "${DRY_RUN:-0}" = "1" ]; then
  echo "[release] DRY_RUN tag=$TAG title=$TITLE bytes=$BYTES sha256=$SHA"
  echo "gh release create $TAG $TMP/mission-action-${TAG}.html $TMP/mission-action-${TAG}.sha256 --title $TITLE --notes-file $TMP/notes.md"
  rm -rf "$TMP"; exit 0
fi
command -v gh >/dev/null 2>&1 || { echo "[release] 未找到 gh，跳过 GitHub Release；可手动在网页上传 使命行动.html"; rm -rf "$TMP"; exit 127; }
if gh release view "$TAG" >/dev/null 2>&1; then
  gh release upload "$TAG" "$TMP/mission-action-${TAG}.html" "$TMP/mission-action-${TAG}.sha256" --clobber
  # gh 2.4 无 release edit：直接用 REST API 同步标题/说明（兼容新旧 gh 版本）
  REPO="$(git remote get-url origin 2>/dev/null | sed -E 's#^git@github.com:#https://github.com/#; s#^https://github.com/##; s#\.git$##')"
  if [ -n "$REPO" ]; then
    REL_ID="$(gh api "repos/$REPO/releases/tags/$TAG" --jq '.id' 2>/dev/null || true)"
    if [ -n "$REL_ID" ]; then gh api -X PATCH "repos/$REPO/releases/$REL_ID" -f name="$TITLE" -F body=@"$TMP/notes.md" >/dev/null 2>&1 || true; fi
  fi
else
  gh release create "$TAG" "$TMP/mission-action-${TAG}.html" "$TMP/mission-action-${TAG}.sha256" --title "$TITLE" --notes-file "$TMP/notes.md"
fi
rm -rf "$TMP"
echo "[release] GitHub Release $TAG 已更新（产物 ${BYTES} bytes, sha256 ${SHA}）"
