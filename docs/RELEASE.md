# 构建、测试与发布流程（v89）

## 0. 一句话流程

```bash
npm install
bash scripts/check.sh
bash scripts/build.sh                       # 默认输出仓库根 使命行动.html
bash scripts/test_one.sh tNNN_batchXX.mjs   # 新批次专项（双端）
bash scripts/test_smoke.sh                  # 7 个核心测试（约 10–13 分钟）
bash scripts/test_full.sh                    # 全量回归 t102–当前（约 40–60 分钟）
bash scripts/preflight.sh                    # AI 交接门禁
git add -A && git commit -m "..." && git tag -a vNN -m "..." && git push origin main --tags
bash scripts/deploy.sh                      # 发布到豆包 HTML 应用并轮询 finished
bash scripts/release_github.sh vNN "使命行动 vNN"   # 可选：GitHub Release 附加产物 + sha256
```

发布前如果当前环境有 `html` Skill（例如 `~/.doubao/agent_mode/workspace/.skills/html/SKILL.md`），**先重新完整读一遍 SKILL.md 再执行发布命令**，以其中最新 CLI 约定为准。

## 1. 构建

```bash
bash scripts/build.sh                       # 默认输出 <repo>/使命行动.html
bash scripts/build.sh --out /tmp/out.html
bash scripts/build.sh --cloud-api https://your-cloud.example.com   # 启用持久化云存档后端
COD_CLOUD_API=https://your-cloud.example.com bash scripts/build.sh  # 等价环境变量方式
```

- 构建清单 `src/build.manifest.json` 决定分组与加载顺序：`g1→g2→g3→g4(g4_setup+g4_game+g4_vehicles+g4_util)→g6→g5(g5_defs+g5_ui+g5_art+g5_boot)`；同组碎片拼进同一个 `<script>`。
- `--cloud-api` 会把 URL 写入 `01_head.html` 的 `<meta name="cod-cloud-api" content="">`（HTML 转义）。不传且环境变量为空时，客户端回退旧版公共 ntfy 中转（标记 `legacy`，7 天过期/会限流）。
- 产物 `使命行动.html` 在仓库根，**不提交进 Git**（`.gitignore` 已忽略）。不要直接编辑它；所有改动落在 `src/`。
- 当前字节数 / sha256 记录在 `docs/HANDOFF.md` 与 `docs/RELEASES.md`；同一份源码构建结果稳定。

## 2. 持久化云存档后端部署（正式环境）

`server/cloud-sync.mjs` 零依赖 Node 22；只保存客户端 AES-GCM 加密后的账号记录。

```bash
# 本地测试
npm run server                             # PORT=8787 DATA_DIR=./server/data
node --test server/cloud-sync.test.mjs     # 接口自测

# Docker（推荐部署到 VPS/Fly/Render/Railway 等）
docker build -t mission-action-cloud .
docker run -d --name mission-cloud -p 8787:8787 -v mission_cloud_data:/data mission-action-cloud
```

- 对外必须加 HTTPS（反向代理/平台 TLS）；`DATA_DIR` 挂持久卷并纳入备份；内置按 IP 限流（默认 120 req/min，写 40/min）。
- 部署后重新构建客户端：`bash scripts/build.sh --cloud-api https://your-cloud.example.com`，再按 §3 发布。
- 校验：`curl https://your-cloud.example.com/api/health` 应返回 `{"ok":true,...}`；客户端页面 `G.Acc.cloudMode()` 应返回 `mode:'persistent'`。
- 沙箱/测试无公网后端时可用 `server/cloud-sync.mjs` 本地临时服务 + 页面设置 `window.COD_CLOUD_API='http://127.0.0.1:8787'`（t140 回归即如此验证）。
- 安全说明：服务端可见账号名与密码包裹元数据（`saltPw/wrappedPw/wrappedRec`），看不到明文密码和明文存档；不要记录请求体日志到共享位置。

## 3. 测试与 CI

详见 [`TESTING.md`](TESTING.md)。提交前最低要求：

- `bash scripts/check.sh`（语法 + ESLint + 跨文件声明 + 路径卫生）通过；
- `bash scripts/build.sh` 成功；
- 本批专项测试双端通过 + `bash scripts/test_smoke.sh` 通过；
- 全量 `t102–tNNN` 跑过，失败项定位/单跑复核并记录；
- `bash scripts/preflight.sh` 通过（改了 `src/` 必须同步 HANDOFF/CHANGELOG/RELEASES/package.json/回归测试）。

CI（`.github/workflows/ci.yml`）两个 job：
1. `check-and-build`：`npm install` → `scripts/check.sh` → `scripts/preflight.sh --ci` → `scripts/build.sh` → 产物非空 → `node --test server/cloud-sync.test.mjs`。
2. `smoke`：安装 Chrome + 中文字体 → `scripts/test_smoke.sh`（t140+t139+t107+t137，桌面+手机，固定随机种子）。

## 4. 发布到豆包 HTML（既有应用覆盖发布）

- App ID：`app_17mdm67kryn`
- online_url：`https://4msbzw7sk8mh1.doubao.link/app/app_17mdm67kryn`
- 发布能力来自 `lark-cli`（需已登录）；`--file-path` 只接受相对当前目录路径，且 `cd` 与 `lark-cli` 必须在同一条命令里。
- 发布前 `ls -la ./使命行动.html` 确认产物非空。
- 脚本：
  ```bash
  bash scripts/deploy.sh --dry-run
  bash scripts/deploy.sh
  APP_ID=app_xxx bash scripts/deploy.sh
  ```
- 手动步骤：
  ```bash
  cd <仓库根> && ls -la ./使命行动.html && lark-cli apps +deploy --file-path ./使命行动.html --app-id app_17mdm67kryn
  lark-cli apps +release-get --app-id app_17mdm67kryn --release-id <release_id>
  ```
  直到 `data.status == "finished"`（约数秒–1 分钟；上限约 5 分钟，间隔 ≥3 秒）。
- 规则（来自 html Skill）：
  - 发布中后台运行或返回 `发布任务已存在` 时不要重复 `+deploy`，用 `+release-get` 查结果。
  - 成功后**只用 `present_files` 交付 `online_url`**；正文不要贴链接、不要再访问链接检查。
  - 失败/轮询超时：停止等待，直接用 `present_files` 交付仓库根最终构建的 `使命行动.html` 本地文件；在 HANDOFF 记录“本轮未发布”。
  - 不要改为上传 `.html` 到云盘/发附件（除非用户明确只要本地文件）。

## 5. GitHub Release（构建产物附加，方便回滚取用）

```bash
DRY_RUN=1 bash scripts/release_github.sh vNN "使命行动 vNN"   # 预览
bash scripts/release_github.sh vNN "使命行动 vNN"             # 正式创建/更新 GitHub Release
```

- 脚本生成并上传 `mission-action-vNN.html` 与 `mission-action-vNN.sha256`，notes 写明字节数、sha256、对应 tag。
- 发布前建议先在 tag 提交上跑过 smoke（CI 也会跑）；tag 与线上 release_id 的映射仍需写入 `docs/RELEASES.md` 与 `docs/HANDOFF.md`。
- 已推送的 tag 不要强制移动；若需重新构建同一版本，优先发新批次号。

## 6. 版本回退与线上回滚

### 6.1 回退源码

```bash
git status --short
git log --oneline --decorate -10
git checkout v88                     # 或任意历史 tag（detached HEAD）
bash scripts/check.sh && bash scripts/build.sh
bash scripts/test_one.sh t139_batch88.mjs   # 用对应版本专项复核
```

- 撤销某次已推送坏提交：`git revert <commit>`，不要重写公共历史。
- 在旧 tag 上继续开发：`git switch -c restore-v88 v88`；确认后合并回 `main`。
- **不要**对已推送的公共分支 `git reset --hard` / force push。
- 回退后必须重新构建（产物被 Git 忽略）并跑对应测试。

### 6.2 线上回滚

1. `git checkout <旧 tag>` → `bash scripts/build.sh`（若旧 tag 早于云后端配置，按该 tag 的 build 参数重建）；
2. 跑对应专项测试确认；
3. `bash scripts/deploy.sh` 覆盖发布到同一 `app_17mdm67kryn`；
4. 记录新 `release_id` 到 `docs/HANDOFF.md` / `docs/RELEASES.md`，CHANGELOG 记录回滚原因；
5. 或直接从 GitHub Release 下载对应 `mission-action-vNN.html` 核对 sha256 备用。

## 7. 提交与 tag 规范

- 分支 `main`；提交 `feat(batchNN): ...` / `fix(batchNN): ...` / `chore: ...`；一个批次一个提交。
- tag：`vNN` 注解 tag；推到 `origin`：`git push origin main --tags`。
- `.gitignore` 已排除 `使命行动.html`、`archive/`、`node_modules/`、`tests/screenshots/*`、`tests/logs/*`、`.tmp-tool-results/`；`git add -A` 前先看 `git status --short`。
