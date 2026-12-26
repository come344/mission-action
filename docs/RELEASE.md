# 构建、测试与发布流程

## 0. 一句话流程

```bash
bash scripts/check.sh
bash scripts/build.sh
bash scripts/test_one.sh tNNN_batchXX.mjs     # 新批次专项（双端）
bash scripts/test_full.sh                     # 全量回归（t102–当前）
bash scripts/deploy.sh                        # 发布到既有豆包 HTML 应用并轮询到 finished
```

发布前如果当前环境有 `html` Skill（例如 `~/.doubao/agent_mode/workspace/.skills/html/SKILL.md`），**先重新完整读一遍 SKILL.md 再执行发布命令**，以其中最新 CLI 约定为准。

## 1. 构建

```bash
bash scripts/build.sh                 # 默认输出 <repo>/使命行动.html
bash scripts/build.sh --out /tmp/out.html
```

- `src/build.py` 依次拼接：`01_head.html + 02_ui.html + vendor/three.min.js + g1→g2→g3→g4→g6→g5`。
- 产物 `使命行动.html` 在仓库根，**不提交进 Git**（`.gitignore` 已忽略）。同一源码构建字节数稳定：v88 = **2,771,146 字节**，sha256 `9f0bd30a5bcf6d1d999e9155b8e290ec1aba9a0d1a580d67e071ff324b562575`。
- 不要直接编辑 `使命行动.html`；所有改动落在 `src/`。

## 2. 测试

详见 [`TESTING.md`](TESTING.md)。提交前最低要求：

- `bash scripts/check.sh` 通过；
- `bash scripts/build.sh` 成功；
- 本批专项测试双端通过；
- 全量 `t102–tNNN` 跑过，失败项已定位/单跑复核并记录到 HANDOFF。

## 3. 发布到豆包 HTML（既有应用覆盖发布）

- App ID：`app_17mdm67kryn`
- online_url：`https://4msbzw7sk8mh1.doubao.link/app/app_17mdm67kryn`
- 发布能力来自 `lark-cli`（需已登录）；`--file-path` 只接受相对当前目录路径，且 `cd` 与 `lark-cli` 必须在同一条命令里。
- 发布前先 `ls -la ./使命行动.html` 确认产物在仓库根且非空。
- 脚本用法：
  ```bash
  bash scripts/deploy.sh --dry-run    # 仅打印命令
  bash scripts/deploy.sh              # 发布 + 自动轮询 release-get 到 finished
  APP_ID=app_xxx bash scripts/deploy.sh
  ```
- 手动步骤（脚本不可用时的等价流程）：
  ```bash
  cd <仓库根> && ls -la ./使命行动.html && lark-cli apps +deploy --file-path ./使命行动.html --app-id app_17mdm67kryn
  ```
  判断成败看返回 JSON 的 `ok` 字段（不是 exit code）；受理后返回 `data.release_id`，接着轮询：
  ```bash
  lark-cli apps +release-get --app-id app_17mdm67kryn --release-id <release_id>
  ```
  直到 `data.status == "finished"`（正常约数秒到 1 分钟；轮询上限约 5 分钟，间隔 ≥3 秒）。成功后读取 `data.online_url`。
- 发布规则（来自 html Skill）：
  - 发布中后台运行或返回 `发布任务已存在` 时不要重复 `+deploy`，用 `+release-get` 查结果。
  - 成功后**只用 `present_files` 交付 `online_url`**；最终回复正文中不要贴 `online_url` / `doubao.link` / `feishu.link` / 临时 CDN 链接，并**禁止再访问链接做检查**。
  - 失败或轮询超时：停止等待，直接用 `present_files` 交付仓库根最终构建的 `使命行动.html` 本地文件（`name` 用产物文件名），回复中不要提“发布失败”的冗长解释；在 `docs/HANDOFF.md` 记录“本轮未发布”。
  - 不要改成上传 `.html` 到云盘或发 `.html` 附件（除非用户明确只要本地文件）。

发布成功后把以下信息写入 `docs/HANDOFF.md` 与 `docs/RELEASES.md`：
`release_id`、`status=finished`、产物字节数、sha256、验证摘要。

## 4. 版本回退与线上回滚

### 4.1 回退源码（推荐流程）

```bash
git status --short                  # 确保当前没有需要保留的未提交改动；有则先 commit / stash
git log --oneline --decorate -10    # 找到目标批次/tag
git checkout v88                    # 或 vNN（进入 detached HEAD，仅本地查看/构建）
bash scripts/check.sh
bash scripts/build.sh
bash scripts/test_one.sh t139_batch88.mjs   # 用对应版本专项测试复核
```

- 如果只是撤销某次已推送的坏提交：`git revert <commit>`，保留完整历史，不重写公共分支。
- 如果要在 `main` 上把整棵树恢复到旧 tag 并继续开发：
  ```bash
  git switch -c restore-v88 v88     # 或 git checkout main && git revert ...
  ```
  在旧 tag 上继续开发前建议新开分支；确认无误后再合并回 `main`。
- **不要**在已推送的公共分支上使用 `git reset --hard`/force push。
- 回退后必须重新跑 `scripts/check.sh`、对应专项/冒烟测试；构建产物不随 Git 回退，记得重新 `bash scripts/build.sh`。

### 4.2 线上版本回滚

1. `git checkout <旧版本 tag>`（如 `v87`）→ `bash scripts/build.sh`；
2. 跑该 tag 对应的专项测试（如 v87 → `t138_batch87.mjs`）确认构建正常；
3. 用 `bash scripts/deploy.sh` 把旧版重新覆盖发布到同一个 `app_17mdm67kryn`；
4. 记录新的 `release_id` 到 `docs/HANDOFF.md` / `docs/RELEASES.md`，并在 CHANGELOG 说明回滚原因；
5. 不要用 `--file-path` 绝对路径或新建 app（会绕开既有应用权限/历史）。

## 5. 提交与 tag 规范

- 分支：`main`。
- 提交：`feat(batchNN): ...` / `fix(batchNN): ...` / `chore: ...`，一个批次一个提交。
- tag：`vNN`（注解 tag），例：`git tag -a v88 -m "v88: 第88批 ..."`。
- 首次推 GitHub：
  ```bash
  git remote add origin <GitHub 仓库 URL>
  git push -u origin main --tags
  ```
- 本仓库 `.gitignore` 已排除 `使命行动.html`、`archive/`、`tests/screenshots/*`、`tests/logs/*`；`git add -A` 前先看 `git status --short`，不要把这些产物加进去。
- CI 模板：`scripts/ci-github-workflow.yml`（静态检查 + 构建，不跑浏览器回归）。当前 gh 登录 token 无 `workflow` scope，暂未放到 `.github/workflows/`；如需启用，先 `gh auth refresh -s workflow` 授权，再复制为 `.github/workflows/ci.yml` 并提交。
