# 进度交接（HANDOFF）

> **下一次接手的 AI：先读 [`AGENTS.md`](../AGENTS.md) 和本文件，再开始改动。** 每次同步/每批结束前必须更新本文件；不要只在聊天里交接。

## 1. 当前快照

| 项目 | 值 |
| --- | --- |
| 当前批次 / 版本 | **第 88 批 / v88** |
| Git 基线 | `main` 分支，已关联 `origin` = `https://github.com/come344/mission-action`（Private）；基线提交 `25db469`，注解 tag `v88` 已推送（此前历史见 `docs/RELEASES.md`） |
| 线上应用 | `app_17mdm67kryn`（https://4msbzw7sk8mh1.doubao.link/app/app_17mdm67kryn） |
| 当前线上 release | `7723529237920369951` · status `finished` |
| 构建产物 | 仓库根 `使命行动.html`（Git 忽略；`bash scripts/build.sh` 生成） |
| 产物大小 / sha256 | **2,771,146 字节** / `9f0bd30a5bcf6d1d999e9155b8e290ec1aba9a0d1a580d67e071ff324b562575` |
| 更新时间 | 2026-12-26（UTC+8） |
| 当前工作区 | 干净；v88 基线已提交并打 tag（仓库整理后验证通过） |

## 2. 当前游戏规模（已验证）

- 地图 **35** 张：`G.MAPS.length = 35`；常规/排位池 `G.STD_MAPS = 27`；装甲 `G.ARMOR_MAPS = 8`；大战场 `G.WAR_MAPS = 7`；阴天 `overcast = 16`。
- 模式 **13** 种：`tdm, dom, sd, koth, kc, ffa, gg, sniper, melee, pistol, surv, war, armor`（第 88 批新增 `pistol` 手枪对决）。
- 隐藏奖励：`G.HIDDEN_CARDS = 5` 张隐藏专属名片；普通随机池 `G.PUBLIC_CARDS = CARDS.length - 5`。
- 武器：第 62 批同名去重后 328 把；角色 250 名；其它收集数量以 `g1_data.js` 运行时数组为准（测试有断言）。
- 第 88 批 3 张新地图：
  - `campus` 星海大学城：88×88，`urban`，常规/排位池（`STD_MAPS` 自动包含）；
  - `skyport` 云港物流城：94×94 `harbor`，大战场池（大战场构建时 `big=true`，`S=136`，`laySkyport` 用 `_k=S/94` 代理缩放整张布局）；
  - `armorsolar` 曜日光伏站·装甲战场：200×200 `armor`，装甲池，停机坪 2 坦克 / 1 步战 / 3 突击 / 2 直升机 / 2 火箭炮，8 张装甲图编成两两不同。

## 3. 最近完成（第 88 批，v88）

- 源码改动：
  - `src/g1_data.js`：`campus/skyport/armorsolar` 元数据 + 池更新；`pistol` 模式/`MODE_WEAPON.pistol`/`NO_SKILL_MODES` 加 pistol；`HIDDEN_CARDS` 5 张 + `G.PUBLIC_CARDS`；`cardsUnlocked`/`missingCollectibles` 隐藏隔离；`hiddenRewardStatus`/`grantHiddenReward`；随机名片改 `PUBLIC_CARDS.length`。
  - `src/g2_world.js`：3 张新图的 `BLD_STYLE`/`DOM_EXTRA`/`theme`/布局函数 `layCampus`、`laySkyport`（含缩放代理）、`layArmorsolar`。
  - `src/g4_game.js`：`pistol` 全流程钩子（开局主副=背包副手枪、人机随机手枪、禁技能/海克斯/被动、100 血、禁切配装、禁拾非手枪、禁占点、计分/HUD）；隐藏信号 `spawnHiddenCache`/`updateHiddenCache`/`collectHiddenCache`（每局 1 处金色 ❓ + 10m 光柱，2.2m 自动破译，释放资源）；`makeProfile` 随机名片排除隐藏；`updateWorldFx` 开局提示；cleanup 重置。
  - `src/g5_ui.js`：`modeSub('pistol')`；`btnHidden` 绑定、`refreshMenu` 角标、`openHidden` 档案弹窗、`openCards` 隐藏剪影/装备、部署预览手枪。
  - `src/g6_account.js`：`mergeSaves` 合并 `hiddenFound`（max）与 `hiddenLog`（并集去重，截断 12）。
  - `src/01_head.html` / `src/02_ui.html`：手枪模式高亮、`btnHidden`、静态文案 `13 种模式 · 35 张地图`、`quickModeCount` 13。
- 测试：新增 `tests/regression/t139_batch88.mjs`；更新 `t107/t108/t137/t138` 的旧计数/文案断言。
- 发布：`7723529237920369951` finished；`使命行动.html` 2,771,146 字节；`online_url` 已用 `present_files` 交付。

## 4. 验证记录

### 第 88 批原工作区验证（整理前，2026-12-26）
- `t139_batch88.mjs`：**45 通过 / 0 失败**（桌面 1280×680 + 手机 844×390，最终构建）。
- `t137_batch86.mjs`：49/0；`t107_clip_fix.mjs`：31/0；`t108_home_avoid.mjs`：29/0；`t138_batch87.mjs`：34/0。
- 全量 `t102–t139`：一次全量 35/38（`t123`、`t128` 机器高负载偶发失败；`t123` 单跑 35/0、`t128` 单跑 50/0；其余全过）。已知偶发见 `docs/TESTING.md`。

### 仓库整理后验证（2026-12-26）
- `bash scripts/check.sh`：通过（6 个 JS 模块 + build.py + 38 个回归测试语法正确，无硬编码本机路径）。
- `bash scripts/build.sh`：通过，产物 **2,771,146 字节**，sha256 与上表一致（与整理前逐字节相同）。
- 整理后独立复跑：
  - `bash scripts/test_smoke.sh` → `scripts/check.sh` + `scripts/build.sh` + `t139_batch88.mjs`：**45/0 双端通过**；
  - `bash scripts/test_full.sh t107_clip_fix.mjs t137_batch86.mjs`（同时验证 runner）：`t107_clip_fix.mjs` **31/0**、`t137_batch86.mjs` **49/0**，2/2 通过；
  - 测试路径全部解析到仓库根 `使命行动.html` 与 `tests/screenshots/`，`tests/logs/` 正常生成日志与总结。

> 整理只移动目录、统一相对路径、新增文档/脚本，未改游戏逻辑；构建字节数与 sha256 与 v88 原产物一致。

## 5. 环境与发布要点

- 测试环境：Node ≥ 22、Python 3.9+、Chromium/Chrome（`CHROME_PATH` 可覆盖；`tests/lib/cdp.mjs` 默认探测 `/usr/local/bin/chromium` 等）。
- 构建：`bash scripts/build.sh` → 仓库根 `使命行动.html`（Git 忽略，禁止直接手改或提交）。
- 发布：`bash scripts/deploy.sh`（先 `--dry-run` 检查；需已登录 `lark-cli`），App ID `app_17mdm67kryn`；完整规则/失败降级见 `docs/RELEASE.md`。
- 发布后：仅用 `present_files` 交付 `online_url`；正文不要输出链接、不要访问链接做检查；把 release/字节/sha256 写入本文件与 `docs/RELEASES.md`。
- GitHub 远程 `origin` 已配置并完成首次推送：`https://github.com/come344/mission-action`（Private）；已推送 `main` 与 tag `v88`。后续每批：`git push origin main --tags`。
- 当前 `gh` 登录 token 没有 `workflow` scope，所以 GitHub Actions CI 模板暂存在 `scripts/ci-github-workflow.yml`（未放入 `.github/workflows/`）；需要时先 `gh auth refresh -s workflow` 授权，再复制为 `.github/workflows/ci.yml` 提交。

## 6. 已知问题 / 注意

- `t123_batch73.mjs`（大战场 120m 精确命中）和 `t128_batch78.mjs`（手机 LOD 最暗材质亮度阈值）在高负载/随机输入下偶发失败；单跑通过即可，不算新回归（详见 `docs/TESTING.md`）。
- CI 模板为 `scripts/ci-github-workflow.yml`（只做静态检查 + 构建，不跑浏览器回归；GitHub 托管 runner 未预装所需 Chromium/软件渲染环境）。当前 token 缺少 `workflow` scope，模板暂未放入 `.github/workflows/`；需要启用时先 `gh auth refresh -s workflow` 再复制并提交。
- 本地 `archive/` 目录（旧游戏/早期原型/旧探针/历史截图日志，约 167MB）被 `.gitignore` 排除，**不会被推到 GitHub**；不要把它当作仓库源码的一部分。
- 旧于 v81 的历史没有可靠 release 表；从 v88 基线起建立了完整 Git 历史/tag 规范。
- 待改进（非阻塞）：
  1. 未来可把 `tests/regression` 拆成更细的 `smoke/` 与 `full/`，或给 `t123/t128` 增加更确定的随机种子来消除偶发（当前先保持稳定行为，不随意放宽断言）。
  2. 可在 GitHub 配置自托管/带 Chromium 的 CI 跑冒烟测试。

## 7. 下一步建议（给下一位 AI）

1. 先按 `AGENTS.md` §0 做上下文恢复；确认 `git status` 干净、当前在 `v88` / `main`。
2. 本地验证环境：
   ```bash
   bash scripts/check.sh
   bash scripts/build.sh
   bash scripts/test_one.sh t139_batch88.mjs
   ```
3. 接收用户第 89 批需求后，按 `AGENTS.md` §2 工作流实现、补 `tests/regression/t140_batch89.mjs`、跑受影响测试与全量回归。
4. 每完成一批务必更新本文件、`CHANGELOG.md`、`docs/RELEASES.md`、`package.json` version，并 commit + tag `vNN`。

---

## 8. 交接更新日志

### 第 88 批（2026-12-26）
- 版本 / tag：v88
- 需求摘要：新增 1 张常规/排位图、1 个新模式、大战场新图、装甲新图、隐藏奖励机制。
- 源码改动：`src/g1_data.js`、`g2_world.js`、`g4_game.js`、`g5_ui.js`、`g6_account.js`、`01_head.html`、`02_ui.html`。
- 新增/更新测试：新增 `t139_batch88.mjs`（45 项）；更新 `t107/t108/t137/t138` 数量与静态文案断言。
- 验证结果：专项 45/0 双端；全量 35/38（`t123`/`t128` 偶发单跑通过）；详见 §4。
- 构建与发布：2,771,146 字节；release `7723529237920369951` finished；online_url 已交付。
- 已知问题 / 下一步：见 §6/§7；随后完成仓库结构整理（本文件、AGENTS、docs、scripts、tests 路径相对化、Git 基线 v88）。

### 仓库同步（2026-12-26）
- 已创建 GitHub 私有仓库 `come344/mission-action` 并推送 `main` + tag `v88`；基线提交 `25db469`。
- CI workflow 因 OAuth token 缺 `workflow` scope 暂存为 `scripts/ci-github-workflow.yml` 模板；后续需要时重新授权后启用。

> 下次在此表格上方按相同格式追加新批次；旧的条目保留即可（太长时压缩早期条目，但保留每批 tag/release/测试结论）。
