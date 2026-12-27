#!/usr/bin/env bash
# 静态检查：JS 语法 / Python 语法 / 测试与脚本语法 / ESLint 高价值规则 / 跨文件顶层声明冲突 / 禁止硬编码本机绝对路径
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

# 从 build.manifest.json 读取全部源码文件（含拆分后的子文件）
mapfile -t SRC_FILES < <(node -e "const m=require('./src/build.manifest.json'); for(const g of m.groups) for(const f of g.files) console.log('src/'+f)")
for f in "${SRC_FILES[@]}"; do node --check "$f"; done
python3 - "$ROOT/src/build.py" <<'PY'
import ast, sys
ast.parse(open(sys.argv[1], encoding='utf-8').read(), filename=sys.argv[1])
PY
for f in tests/regression/*.mjs tests/tacz/*.mjs tests/lib/*.mjs server/*.mjs scripts/*.mjs tools/tacz/*.mjs tests/*.mjs; do
  [ -f "$f" ] && node --check "$f"
done
for f in scripts/*.sh; do bash -n "$f"; done

# 跨文件顶层声明冲突检查（经典 <script> 共享全局：重复 function 会静默覆盖）
node - "${SRC_FILES[@]}" <<'NODE'
const fs = require('fs');
const seen = new Map(); let bad = 0;
const re = /^(?:async\s+)?(?:function|class)\s+([A-Za-z_$][\w$]*)|^(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*[=;]/gm;
for (const f of process.argv.slice(2)) {
  const txt = fs.readFileSync(f, 'utf8'); re.lastIndex = 0; let m;
  while ((m = re.exec(txt))) {
    const name = m[1] || m[2];
    if (seen.has(name) && seen.get(name) !== f) { console.error('[check] 顶层声明冲突: ' + name + ' 同时出现在 ' + seen.get(name) + ' 与 ' + f); bad++; }
    else seen.set(name, f);
  }
}
if (bad) process.exit(1);
NODE

# ESLint（需要 npm install；CI 会安装 devDependencies）
if [ -x "$ROOT/node_modules/.bin/eslint" ]; then
  "$ROOT/node_modules/.bin/eslint" "src/g*.js"
else
  echo "[check] 提示：未安装 devDependencies，跳过 ESLint（执行 npm install 后自动启用）"
fi

if grep -RIn --exclude=check.sh "/home/user/" src tests/regression tests/lib scripts server 2>/dev/null | grep -v '^Binary' >/dev/null; then
  echo "[check] 发现硬编码本机绝对路径，请改为相对仓库根路径：" >&2
  grep -RIn --exclude=check.sh "/home/user/" src tests/regression tests/lib scripts server 2>/dev/null | head -20 >&2
  exit 1
fi

echo "[check] OK: ${#SRC_FILES[@]} 个源码文件 + build.py + 回归/服务端测试语法与静态规则通过，无硬编码本机路径"
