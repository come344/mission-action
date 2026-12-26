# 进度交接（HANDOFF）

> **下一次接手的 AI：先读 [`AGENTS.md`](../AGENTS.md) 和本文件，再开始改动。** 每次同步/每批结束前必须更新本文件；不要只在聊天里交接。

## 1. 当前快照

| 项目 | 值 |
| --- | --- |
| 当前批次 / 版本 | **第 89 批（工程优化 P0–P2 全量落地）/ v89** |
| Git 基线 | `main` 已关联 `origin` = `https://github.com/come344/mission-action`（Public）；上一基线 tag `v88` = `25db469`；本次提交打 tag `v89` |
| 线上应用 | `app_17mdm67kryn`（https://4msbzw7sk8mh1.doubao.link/app/app_17mdm67kryn） |
| 当前线上 release | **v89：`7723584393596767530`（finished）**；上一版 v88：`7723529237920369951` |
| 构建产物 | 仓库根 `使命行动.html`（Git 忽略；`bash scripts/build.sh` 生成） |
| 产物大小 / sha256（v89） | **2,786,520 字节** / `fc72da1ddd98a8494f908c51109be451b50ae6ec45acf43398544b81a8724ddb` |
| 更新时间 | 2026-12-26（UTC+8） |
| 当前工作区 | v89 提交并推送后保持干净（含交接文档） |

## 2. 当前游戏规模（已验证）

- 地图 **35** 张：`G.MAPS.length = 35`；常规/排位池 `G.STD_MAPS = 27`；装甲 `G.ARMOR_MAPS = 8`；大战场 `G.WAR_MAPS = 7`；阴天 `overcast = 16`。地图连通性 42/42（35 图 + 7 大战场 136m 加宽版）通过。
- 模式 **13** 种：`tdm, dom, sd, koth, kc, ffa, gg, sniper, melee, pistol, surv, war, armor`。
- 数据池（`balance_report.mjs` 实测）：武器 **328**、名片 **377**（公开 372 + 隐藏 5）、枪皮肤 **320**、角色/服装 **386**。
- 隐藏奖励：`G.HIDDEN_CARDS = 5` 张专属隐藏名片；`G.PUBLIC_CARDS = 372`。
- 存档版本：`G.SAVE_VERSION = 3`（`G.migrateSave` / `SAVE_MIGRATIONS`）。
- 源码：`build.manifest.json` 6 组共 12 个 JS 文件 + 2 个 HTML + build.py；`g4_game` 拆为 4 段、`g5_ui` 拆为 4 段。

## 3. 第 89 批（v89）完成内容（P0–P2）

### P0
1. **持久化云存档后端**：`server/cloud-sync.mjs`（零依赖 Node 22，文件原子落盘 / 2MiB / topic 校验 / IP 限流 / CORS / health）、`server/cloud-sync.test.mjs`、`Dockerfile`、`.dockerignore`、`server/README.md`；客户端 `g6_account.js` 优先走 `<meta name="cod-cloud-api">` 或 `window.COD_CLOUD_API`（`build.py --cloud-api URL` 注入），未配置才回退旧版公共 ntfy；`ACC.cloudMode()` 返回 `persistent|legacy`；修复新设备仅云端有档时 `saveScore` 不含 CP 导致不恢复的问题（`login` 无条件应用云端档）。
2. **测试分层与 CI 冒烟**：`scripts/test_smoke.sh` 跑 `t140_batch89 + t139_batch88 + t107_clip_fix + t137_batch86`（4 个双端核心测试）；`.github/workflows/ci.yml` 新增 `smoke` job（setup-chrome + fonts-noto-cjk）与 `check-and-build` 的 lint/preflight/server 单测/产物校验。
3. **固定随机种子**：`tests/lib/cdp.mjs` 通过 `Page.addScriptToEvaluateOnNewDocument` 注入 mulberry32（默认种子 `0x88C0FFEE`）；`launch({seed})` 可覆盖，`seed:false` 可关闭；`b.resetRandom(n)` 可在评测内重置。
4. **存档迁移框架**：`G.SAVE_VERSION=3`、`SAVE_MIGRATIONS`（1→2 关闭旧战斗辅助；2→3 规范化 `hiddenFound/hiddenLog`）、`G.migrateSave` 在 `loadSave` / `mergeSaves` / `applySave` 调用；`defaultSave.v=3`；旧档 fixtures 在 t140。
5. **AI 交接门禁**：`scripts/preflight.sh`（本地/`--ci`）在 `src/` 改动时强制要求同批改动 `docs/HANDOFF.md`、`CHANGELOG.md`、`docs/RELEASES.md`、`package.json`、`tests/regression/*`；阻止构建产物/归档/截图日志进入暂存区；CI 已接入。

### P1
6. **ESLint 9 子集 + 跨文件声明冲突检查**：`eslint.config.mjs`（`no-redeclare/no-undef/no-dupe-keys/no-unreachable/no-constant-condition/no-func-assign/no-obj-calls/no-unsafe-negation/valid-typeof`）；`scripts/check.sh` 从 manifest 读取源码、运行 ESLint 与顶层声明冲突扫描；依赖 `eslint@9` + `globals@15`（`package-lock.json` 已提交）。**顺带修复真实缺陷**：`g4_game.js` 的 `cryoAt` 使用未定义变量 `o`（应为 `owner`）、g1 翻译词典 6 个重复键、g5 一处常量条件。
7. **渐进拆分**：`g4_game.js` → `g4_setup.js`（响应式辅助 + 聊天模板 + `G.Perf`）+ `g4_game.js`（Game 主对象）+ `g4_vehicles.js`（载具系统与 `addVehicleDetails`）+ `g4_util.js`；`g5_ui.js` → `g5_defs.js` + `g5_ui.js` + `g5_art.js` + `g5_boot.js`；`src/build.manifest.json` 分组拼接（同组同一 `<script>`，语义不变）；`build.py` 支持 manifest 与 `--cloud-api`。
8. **地图质量门禁**：`G.validateMapConnectivity(map)` 校验主连通域比例、全部出生点/据点/炸弹点/热点可达、基地到目标点寻路、基地到全部目标平均距离公平度；t140 对 42 项（35 图 + 7 大战场加宽版）全检通过（最低连通率 0.957 / 最大公平比 1.55）。
9. **性能可观测性**：`G.Perf`（`mark` / `frame` / `snapshot` / overlay），主循环采样，标记 `lobbyReady`、`mapBuild:<id>`、`battleStart:<mode>`；`?debug=1` 或 `window.COD_DEBUG=true` 显示 `#perfOverlayDebug`（FPS/P95/帧均/Draw/Tri/Heap/marks）；t140 双端验证。
10. **平衡/数据体检**：`scripts/balance_report.mjs`（默认含 30s 确定性 TDM 自动对局；`--no-match` 快速模式；`--json`；写 `tests/logs/balance_report.json`）；当前 328 武器分系统计、13 模式 rollRoster 3 次采样全部有效、42 地图连通性全通过、自动对局 600 步无错（5:5）。后续策略：以数据驱动平衡，不再盲目堆武器/地图数量。

### P2
11. **新手指引**：`02_ui.html` 侧栏 `btnGuide`；`g5_ui.js` `openGuide/maybeShowGuide` 三步指引（模式开打/配装/隐藏奖励），首次进入自动弹（webdriver 自动化环境跳过），`localStorage['cod_op_guide_seen_v1']` 记忆；t140 双端验证并截图。
12. **GitHub Release / 交付**：`scripts/release_github.sh <tag> [标题]` 生成 `mission-action-<tag>.html` + `.sha256` 并创建/更新 Release（`DRY_RUN=1` 可预览）；`Dockerfile`/`.dockerignore`/`server/README.md`；`package.json` 新增 lint/preflight/server/test:server/balance/release:github 脚本。
13. **测试**：新增 `tests/regression/t140_batch89.mjs`（21 项，双端）；活跃回归共 39 个（t102–t140）。

## 4. 验证记录

### 第 89 批（2026-12-26）
- `bash scripts/check.sh`：通过（12 个源码文件 + build.py + 回归/服务端测试语法 + ESLint + 跨文件声明冲突 + 无硬编码绝对路径）。
- `node --test server/cloud-sync.test.mjs`：1/1 通过。
- `node scripts/balance_report.mjs --no-match`：issues=0（328 武器 / 13 模式 / 42 地图 / 0 问题）；含自动对局：30s 模拟 600 步，5:5，无 loop error。
- `tests/regression/t140_batch89.mjs`：**21/0 双端通过**（持久化云后端注册/上传/跨设备登录恢复、密文落盘校验、存档迁移 fixtures、Perf 标记与 debug 面板、新手指引、42 地图连通性、平衡脚本）。
- `tests/regression/t128_batch78.mjs`：**50/0 双端通过**（修复远景 LOD 深色配件亮度下限后；旧随机偶发在固定种子下稳定复现并转为真实修复）。
- `bash scripts/test_smoke.sh`：**4/4 通过**（`t140_batch89`、`t139_batch88`、`t107_clip_fix`、`t137_batch86`）。
- 全量回归 `t102–t140`（39 个，最终版构建）：**37/39 一次通过**（`tests/logs/full_20261226_192616.log`）；未通过的两项为既有时序型波动：`t108_home_avoid`（桌面实时自动战斗 12.8s 偶发走入敌方基地 0.08m）单跑 **29/0**；`t121_batch71`（桌面右键开镜 350ms 等待时 adsK=0.49 卡在 >0.5 临界值）单跑 **30/0**，并将该测试等待调整为 550ms 消除临界误报。其余 37 项（含修复后的 `t128_batch78` 50/0、`t123_batch73`、`t140_batch89` 21/0）全部通过。
- 发布：v89 已覆盖发布到线上 `app_17mdm67kryn`，release `7723584393596767530` status **finished**（2,786,520 字节，sha256 `fc72da1d...4ddb`）；`docs/RELEASES.md` 已同步。
- GitHub Actions `ci`：v89（commit `b5904e1` / tag `v89`）两次触发运行（push + tag）均 **success**：run `51946076190`（`check-and-build` ✓ + `smoke` ✓，约 9 分钟，含 chrome 安装与 4 个双端核心测试）、run `51946076130` ✓。
- GitHub Release：[v89](https://github.com/come344/mission-action/releases/tag/v89) 已创建并附加 `mission-action-v89.html`（2,786,520 字节）+ `mission-action-v89.sha256`（资产名必须 ASCII，旧版 gh 不支持 release edit/delete-asset，脚本已改用 REST API 更新说明）。

> 说明：v89 新增了持久化云后端代码与客户端切换能力，但**尚未部署公网后端 URL**；因此线上构建若不带 `--cloud-api` 仍回退旧版公共 ntfy（客户端会标记 legacy）。要彻底关闭旧中转：部署 `server/cloud-sync.mjs`，用 `bash scripts/build.sh --cloud-api https://你的地址` 重建后发布。详见 `server/README.md` / `docs/RELEASE.md`。

## 5. 环境与发布要点

- 测试环境：Node ≥ 22、Python 3.9+、Chromium/Chrome（`CHROME_PATH`）；首次 `npm install`（ESLint/globals）。
- 构建：`bash scripts/build.sh [--out <path>] [--cloud-api <url>]` → 仓库根 `使命行动.html`（Git 忽略，禁止手改/提交）。
- 发布：`bash scripts/deploy.sh`（先 `--dry-run`）；App ID `app_17mdm67kryn`。成功后仅 `present_files` 交付 `online_url`，正文不贴链接、不再访问链接；把 release/字节/sha256 写入本文件与 `docs/RELEASES.md`。
- GitHub：`origin` = `https://github.com/come344/mission-action`（Public）；每批 `git push origin main --tags`；可用 `bash scripts/release_github.sh vNN "使命行动 vNN"` 在 Releases 附构建产物。
- 本地 `archive/`（旧游戏/早期原型/历史探针/旧截图日志）被 `.gitignore` 排除，不推送。

## 6. 已知问题 / 注意

- **公网持久化云后端未部署**：仓库已提供服务端代码/镜像/本地测试，客户端也支持 `--cloud-api`；线上目前仍可用旧版 ntfy 兼容回退。下一步可部署后端后重新构建（不需改客户端代码）。
- GitHub Actions `smoke` job 依赖 `browser-actions/setup-chrome@v1` 与 `fonts-noto-cjk`；首次推送后需观察 CI 结果，若 Chrome 路径输出变更，改 `.github/workflows/ci.yml` 的 `CHROME_PATH`。
- 全量回归较长（39 个测试约 40–60 分钟）；本地不要并行跑多个浏览器测试。
- 本地 `archive/` 不参与 Git；旧于 v81 无发布记录。
- 仓库已启用 ESLint devDependencies；新克隆需 `npm install` 后 `scripts/check.sh` 才会运行 ESLint（未安装时给出提示跳过）。

## 7. 下一步建议（给下一位 AI）

1. 按 `AGENTS.md` §0 恢复上下文，`git status` 确认干净。
2. 本地验证：
   ```bash
   npm install
   bash scripts/check.sh
   bash scripts/build.sh
   bash scripts/test_one.sh t140_batch89.mjs
   ```
3. 若要让线上云存档真正持久化：把 `server/cloud-sync.mjs`（或 Docker 镜像）部署到公网 HTTPS，按 `server/README.md` 配置持久卷；然后 `bash scripts/build.sh --cloud-api https://...` → `bash scripts/deploy.sh`，更新 HANDOFF/RELEASES。
4. 新批次按 `AGENTS.md` §2 流程：新增 `tests/regression/t141_batch90.mjs`、跑 smoke/full、更新交接文档、`bash scripts/preflight.sh`、commit + tag vNN + push + GitHub Release。
5. 用 `node scripts/balance_report.mjs` 做每次涉及武器/模式/地图改动后的体检；避免无数据支撑的盲目加内容。

---

## 8. 交接更新日志

### 仓库同步（2026-12-26）
- GitHub 仓库 `come344/mission-action`（Public）；基线 tag v88 = `25db469`；v88 后完成 CI workflow 启用、公开可见性与文档同步。

### 第 88 批（2026-12-26）
- 版本 / tag：v88（基线提交 `25db469`）
- 需求摘要：新增常规/排位图 campus、手枪对决 pistol、大战场 skyport、装甲 armorsolar、隐藏奖励「未知信号」。
- 源码改动：g1/g2/g4/g5/g6/01_head/02_ui。
- 新增/更新测试：新增 t139_batch88（45 项）；更新 t107/t108/t137/t138 数量/文案断言。
- 验证结果：专项 45/0 双端；全量 t102–t139 一次 35/38（t123/t128 偶发单跑 35/0、50/0）；详见旧记录。
- 构建与发布：2,771,146 字节；release `7723529237920369951` finished；online_url 已交付。
- 已知问题 / 下一步：随后完成仓库整理与 Git/GitHub 初始化。

### 第 89 批（2026-12-26，工程优化）
- 版本 / tag：v89
- 需求摘要：完成上一轮审阅列出的 P0–P2 全部优化（云存档持久化后端、存档迁移、随机种子与 CI 冒烟、preflight 门禁、ESLint+拆模块、地图连通性校验、Perf、平衡体检、新手指引、GitHub Release）。
- 源码改动：`src/build.manifest.json`、`src/build.py`、`01_head/02_ui`、`g1/g2/g4*/g5*/g6`；新增 `server/`、`Dockerfile`、`eslint.config.mjs`、`scripts/preflight.sh`、`scripts/balance_report.mjs`、`scripts/release_github.sh`。
- 新增/更新测试：新增 `t140_batch89.mjs`（21 项）；`cdp.mjs` 固定种子；`test_smoke.sh` 4 项；`ci.yml` 增 smoke job。
- 验证结果：专项 21/0 双端；smoke 4/4；check 通过；server 1/1；balance 0 issues；全量/CI 见上方补充。
- 验证补充：全量 37/39 一次通过 + t108 单跑 29/0、t121 单跑 30/0；t128 修复后 50/0；t121 测试等待 350ms→550ms。
- 构建与发布：2,786,520 字节；sha256 `fc72da1ddd98a8494f908c51109be451b50ae6ec45acf43398544b81a8724ddb`；线上 release `7723584393596767530` finished；GitHub Release v89 资产 `mission-action-v89.html` / `.sha256`。
- CI：run `51946076190`、`51946076130` 均 success（check-and-build + smoke）。
- 已知问题 / 下一步：公网持久化云后端需部署后用 `--cloud-api` 重建；其余见 §6/§7。

> 下次在此表格上方按相同格式追加新批次；旧的条目保留即可（太长时压缩早期条目，但保留每批 tag/release/测试结论）。
