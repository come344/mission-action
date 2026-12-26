# AGENTS.md — AI 接手必读

本仓库是《使命行动》的**唯一权威工作区**，由 AI 多轮迭代维护。开始任何改动前，按下面顺序恢复上下文；不要凭记忆猜测现状。

## 0. 接手顺序（每次新会话必须执行）

1. `git status --short && git log -5 --oneline --decorate && git tag --sort=-v:refname | head -5`
2. 读 [`docs/HANDOFF.md`](docs/HANDOFF.md)（当前状态、最近验证、已知偶发、下一步）
3. 按任务需要读 [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)、[`docs/TESTING.md`](docs/TESTING.md)、[`docs/RELEASE.md`](docs/RELEASE.md)
4. 看 [`CHANGELOG.md`](CHANGELOG.md) 最近 2–3 条，确认当前版本号与已完成内容
5. 确认工作区干净；若上次留有未提交修改或半成品，先读 `git diff` 与 HANDOFF 再决定是否继续

## 1. 不可破坏的项目约束

- **单文件交付**：最终用户使用的是仓库根的 `使命行动.html`，它由 `bash scripts/build.sh` 从 `src/` 生成；**永远不要直接手改 `使命行动.html`**，也不要把它提交进 Git。
- **只改 `src/` 源码**：HTML/CSS 在 `src/01_head.html`、`src/02_ui.html`；数据在 `g1_data.js`；地图在 `g2_world.js`；模型/音效在 `g3_actors.js`；玩法/模式/AI 在 `g4_game.js`；UI 在 `g5_ui.js`；账号同步在 `g6_account.js`。加载顺序 `g1→g2→g3→g4→g6→g5` 不可随意改。
- **测试必须双端**：新批次验收覆盖桌面 `1280×680` 与手机横屏 `844×390`；改 UI/触屏/布局必须看截图（输出在 `tests/screenshots/`）。
- **用户可见文案禁止暴露“人机”**：界面、聊天、排行榜、档案、结算、说明文字中一律不能出现“人机 / 随机档案 / 随机记录”等字样。
- **保持既有玩家体验约束**：手机省电降温、可自定义触屏按键、一键开镜开火默认关、PC 端无游戏内奔跑/开镜提示文字、排位禁用海克斯/技能按既有模式规则、拾取/背心/打针/复活保护/骷髅提示等历史特性不可回退（详见 `docs/ARCHITECTURE.md` 与 `CHANGELOG.md`）。
- **奖励池原则**：普通奖励只发玩家尚未拥有的收藏；隐藏专属内容只能通过对应隐藏机制获得，不得混入普通随机池或一键解锁。
- **不修改 `archive/`**：它是本地历史归档且 Git 忽略；不要把旧原型或探针脚本重新混入活跃目录。
- **不要手写硬编码本机绝对路径**：源码/测试/脚本必须相对仓库根目录解析（`scripts/check.sh` 会检查）。

## 2. 每批标准工作流

1. **恢复上下文**：执行 §0 步骤，读 `docs/HANDOFF.md`，确认上一批是否留下待办。
2. **改源码**：在 `src/` 实现需求；顺带修复相关残留/冲突/遮挡/平衡问题。
3. **静态检查 + 构建**：
   ```bash
   bash scripts/check.sh
   bash scripts/build.sh
   ```
4. **写/更新测试**：
   - 新批次新增 `tests/regression/tNNN_batchXX.mjs`，编号从当前最大号递增：当前最后是 `t139_batch88.mjs`，第 89 批用 `t140_batch89.mjs`，第 90 批用 `t141_batch90.mjs`。
   - 若改动了地图数/模式数/静态文案/资源共享等，同步更新所有会断言旧数值的既有测试（常见：`t107/t108/t137/t138`）。
   - 用 `bash scripts/test_one.sh tNNN_batchXX.mjs` 双端跑通；再跑受影响的旧测试。
5. **全量回归**：`bash scripts/test_full.sh`（约 35–50 分钟；若机器负载高导致偶发失败，读日志定位，单跑复核；已知偶发见 `docs/TESTING.md`）。
6. **发布（需要线上交付时）**：按 `docs/RELEASE.md` 执行；确认 `+release-get` 返回 `status=finished`，记录 `release_id` 与产物字节数；成功后仅用 `present_files` 交付 `online_url`，正文不贴链接、不再访问链接检查。
7. **更新交接文档（强制，不可省）**：
   - `docs/HANDOFF.md`：当前版本、日期、变更摘要、验证记录（双端专项 + 回归 + 偶发单跑）、发布信息（release_id / 字节数 / sha256）、已知问题、下一步建议。
   - `docs/RELEASES.md`：追加本批 release 记录。
   - `CHANGELOG.md`：顶部追加本批条目。
   - 若改动了目录/命令/流程，同步更新 `README.md` / `AGENTS.md` / `docs/ARCHITECTURE.md` / `docs/TESTING.md`。
   - `package.json` 的 `version` 同步为 `${批次}.0.0`。
8. **提交与打 tag**：
   ```bash
   git add -A
   git status --short
   git commit -m "feat(batch89): <一句话摘要>"
   git tag -a v89 -m "v89: <摘要>; release <id>; bytes <n>"
   ```
   小修/修复批次可用 `fix(batchNN): ...`；提交信息保持可读、单一主题。若任务失败需要回退，优先 `git revert` 或 `git checkout <上一个 tag>`，见 `docs/RELEASE.md`。

## 3. 版本与回退规则

- `main` 是权威分支；每个批次提交对应一个 `vNN` 注解 tag，tag 必须指向**已构建验证**的源码状态。
- `使命行动.html` 是构建产物，Git 忽略；回退源码后执行 `bash scripts/build.sh` 即可恢复对应版本单文件（同一份源码构建字节数稳定）。
- **不要**在已推送的公共分支上使用 `git reset --hard` 改写历史；用 `git revert <commit>` 安全撤销。
- 回退后必须重新跑 `scripts/check.sh`、受影响专项测试与冒烟，再视情况用同一 `app_17mdm67kryn` 重新发布旧版本。
- 本地归档 `archive/` 不在 Git 中，不参与回退；不要依赖它恢复活跃源码。

## 4. 交接更新模板（复制到 `docs/HANDOFF.md` 顶部对应小节）

```markdown
### 第 N 批（YYYY-MM-DD）
- 版本 / tag：vN
- 需求摘要：...
- 源码改动：src/...（关键函数/变量）
- 新增/更新测试：tests/regression/tXXX_batchN.mjs；更新 tXXX ...
- 验证结果：专项 X/Y 双端；受影响因素 Z/W；全量 t102–tNNN 通过（偶发项：... 单跑 X/Y）
- 构建与发布：产物字节数 N；sha256 `...`；release `...`（finished）
- 已知问题 / 下一步：...
```

## 5. 环境提示

- 测试需要 Chromium/Chrome，可用 `CHROME_PATH` 指定；`tests/lib/cdp.mjs` 自动探测常见路径。
- `lark-cli` 仅发布时需要；若当前环境没有，按 `docs/RELEASE.md` 降级交付本地 `使命行动.html` 并在 HANDOFF 记录“未发布”。
- 测试截图与日志输出到 `tests/screenshots/`、`tests/logs/`（Git 忽略），不要提交。
