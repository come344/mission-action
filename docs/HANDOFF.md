# 进度交接（HANDOFF）

> **下一次接手的 AI：先读 [`AGENTS.md`](../AGENTS.md) 和本文件，再开始改动。** 每次同步/每批结束前必须更新本文件；不要只在聊天里交接。

## 1. 当前快照

| 项目 | 值 |
| --- | --- |
| 当前批次 / 版本 | **第 91 批（抽奖/结算/签到奖励上限 + 枪械改装新左栏 + 冲刺键位与滑铲）/ v91** |
| Git 基线 | `main` 已关联 `origin` = `https://github.com/come344/mission-action`（Public）；tag `v91` = `1dcfb80`；上一 tag `v90` = `bd6eb64` |
| 线上应用 | `app_17mdm67kryn`（https://4msbzw7sk8mh1.doubao.link/app/app_17mdm67kryn） |
| 当前线上 release | **v91：`7723644227334654945`（finished）**；上一版 v90：`7723601065568668904` |
| 构建产物 | 仓库根 `使命行动.html`（Git 忽略；`bash scripts/build.sh` 生成） |
| 产物大小 / sha256（v91） | **2,791,818 字节** / `bb2e05727a89f2a8b65bc17f7222318f038fb7926232454ddc92ab73a59ea605` |
| 更新时间 | 2026-12-26（UTC+8） |
| 当前工作区 | v91 提交并推送后保持干净（含交接文档） |

## 2. 当前游戏规模（未变，已验证）

- 地图 **35** 张：`G.STD_MAPS = 27`、`G.ARMOR_MAPS = 8`、`G.WAR_MAPS = 7`；42 项连通性（35 图 + 7 大战场加宽版）通过。
- 模式 **13** 种：`tdm, dom, sd, koth, kc, ffa, gg, sniper, melee, pistol, surv, war, armor`。
- 数据池：武器 **328**、名片 **377**（公开 372 + 隐藏 5）、枪皮肤 **320**、角色/服装 **386**；存档版本 `G.SAVE_VERSION = 3`。
- 源码：`build.manifest.json` 6 组共 12 个 JS 文件 + 2 个 HTML + build.py；`g4_game` 拆为 4 段、`g5_ui` 拆为 4 段；活跃回归 **41 个（t102–t142）**。

## 3. 第 91 批（v91）完成内容

1. **奖励上限（抽奖 / 单场结算 / 每月签到）**
   - `g1_data.js`：新增 `DRAW_CP_MAX = 80, DRAW_CREDITS_MAX = 50, MATCH_CREDITS_MAX = 25` 并导出 `G.DRAW_CP_MAX / G.DRAW_CREDITS_MAX / G.MATCH_CREDITS_MAX`。
   - `doDraw`：CP 奖池 `Math.min(DRAW_CP_MAX, rndInt(30, 80))`（抽奖 CP 最多 80）；强化晶体奖池 `Math.min(DRAW_CREDITS_MAX, rndInt(20, 50))`（抽奖强化晶体最多 50）。
   - `MONTH_SIGN_REWARDS` 第 7 / 14 / 21 天（索引 6 / 13 / 20）：保留原角色/枪皮首项并追加第二项 `{kind:'credits', amount:50 / 100 / 150}`，`desc` 同步「+ 强化晶体 +50/+100/+150」；其他天数未动（t115 仍依赖第 2 天 +28 等）。
   - `g4_game.endMatch` 结算：`creditsGain = Math.min(G.MATCH_CREDITS_MAX || 25, Math.max(5, Math.round(...)))`，写入 `G.UI.res.credits`（单场最多 25）。
2. **枪械改装 UI 改版（左栏配件类型 → 下方配件列表）**
   - `g5_ui.openGunsmith()` 删除「选择枪械」板块与旧横向配件条（`.gsChips/.gsArrow`）；固定改装当前背包装备主武器 `this.gsWid`（无效/近战回退 `m4a1`），要换枪去背包更换主武器。
   - 左栏 `.gsColL` 自上而下：`.catTabs.gsSlotTabs` 六个配件类型按钮（`data-act="gsSlot"`：optic/muzzle/barrel/grip/mag/stock，含当前配件名）→ `.secTitle gsSecTitle`（当前槽位/当前配件/提示）→ `.gsOptList` 选项列表（`data-act="gsPick"`，只列当前槽位的配件，选中带 ✓/`.on`，含说明）→ 原属性对比（`statsHtml`）。
   - 右栏 `.gsColR` 保留 360° 模型预览 `#gsPv` / `_gsPv`（4 个操作按钮、拖拽旋转、自动旋转）与随机改装/恢复原厂；`gsPick` 改用 `G.gunsmithFor(wid) || normGunsmith(...)` 防未保存配置时把 optic 存成空（保留默认 iron/sniper）；`btnGunsmith` 打开时 `gsSlot='optic'`；`gsSlot` 点击切换并 `keepScroll(openGunsmith)`。
   - `01_head.html` 新增 `.gsOptList/.gsOptBtn/.gsSlotTabs` CSS（移动端列表 `max-height:150px`）；帮助/提示文案同步（左栏点配件类型→下方选配件；换枪去背包）。
3. **冲刺键位与滑铲**
   - `g4_game.js` `input` 新增 `sprintStyle:null, sprintShift:false, sprintCtrl:false`（`startBattle`/`blur` 重置）；keydown：`ShiftLeft` → 冲刺 + `sprintStyle=1`（双手抱枪）；`ControlLeft` → `preventDefault` + 冲刺 + `sprintStyle=0`（单手举枪）；`keyup` 分别复位并按仍按住的键重算 `sprintHeld/sprintStyle`（全松为 null）。
   - `KeyC`：若 `input.sprintHeld` → 触发滑铲（仅地面/无滑铲中/冷却结束/站立；空格可滑铲跳）；否则沿用蹲下/站起切换；原 `ControlLeft` 直接滑铲已删除，单独 C 仍蹲下。
   - `updatePlayer`：`p._sprintFixedStyle = (sprintStyle===0||1) ? sprintStyle : null` → `p.syncSprintStyle()`；`g3_actors.js` 固定 0/1 时不再交替，第一/第三人称共用；触屏 / 双击 W / 自动冲刺（style=null）仍两套交替，保持旧测试兼容。
   - 帮助文案同步：设置操作说明 / 姿态行 / 底部 miniNote PC 文案改为「左 Shift 双手抱枪冲刺 / 左 Ctrl 单手举枪冲刺 · 按住任一冲刺键 + C 滑铲（滑铲中按空格可滑铲跳）· 单独 C 蹲下 · Z 趴下」，删除残留「左 Ctrl 滑铲」旧句。
4. **测试**
   - 新增 `tests/regression/t142_batch91.mjs`（双端 36 项）：静态常量/上限/UI/键位文案；400 次抽奖统计 CP≤80、强化晶体≤50；签到第 7/14/21 天实际到账 +50/+100/+150；高战绩 `endMatch` mock 验证 `G.UI.res.credits===25`；枪械改装六标签/无选枪/默认瞄准镜列表≥20/点枪口→消音器持久化且 optic 保 iron/预览重建；真实 KeyboardEvent 验证 Shift 双手（two 权重高）、Ctrl 单手（one 权重高）、Ctrl 不再直接滑铲、Ctrl+C / Shift+C 滑铲、单独 C 蹲/起、松键复位；`isTouch` 双配置均跑；全程零脚本错误。
   - 重写 `tests/regression/t113_batch63.mjs`（双端 28/0）：新枪械改装 UI 真实入口/无选枪无旧横条/左栏六类标签+选项列表+属性/右栏 640×340 预览与 4 控件/切换主武器后重开自动跟随 AWM/恢复原厂/关闭释放 `_gsPv`/无横向溢出。
   - 旧测试适配：`t106_gunsmith_scope.mjs`（37/0，改为先点槽位标签再点配件，移动端先点 stock）、`t109_batch59.mjs`（36/0，第 4 节固定 `loadout.primary` + 新 UI/预览断言）、`t112_batch62.mjs`（52/0，六类标签+每类选项去重总数≥60）、`t124_batch74.mjs`（28/0，左栏 gsSlotTabs/gsOptList、无 gsChips、无选枪）。
   - `scripts/test_smoke.sh` 默认加入 `t142_batch91.mjs`（现 6 项：t142/t141/t140/t139/t107/t137）。

## 4. 验证记录

### 第 91 批（2026-12-26）
- `tests/regression/t142_batch91.mjs`：**36/0 双端通过**（pc 1280×680 + mobile 844×390）。
- 受影响旧测试：`t106` **37/0**、`t109` **36/0**、`t112` **52/0**、`t113` **28/0**、`t124` **28/0**，双端全部通过。
- `bash scripts/check.sh` / `bash scripts/build.sh`：通过；构建 **2,791,818 字节**，sha256 `bb2e05727a89f2a8b65bc17f7222318f038fb7926232454ddc92ab73a59ea605`。
- 全量回归 `t102–t142`（41 个，最终版构建）：`tests/logs/full_20261226_230310.log` 全量 **40/41 通过**（仅 `t134_batch83` 手机云片漂移 0.6s 时序抖动；已把该断言改为轮询等待帧推进，改后单跑 **36/0**；其余 40 项全部一次通过）。
- `bash scripts/test_smoke.sh`（t142/t141/t140/t139/t107/t137）：**6/6 全部通过**（t142 36/0、t141 33/0、t140 21/0、t139 45/0、t107 31/0、t137 49/0）。
- 发布：v91 覆盖发布到线上 `app_17mdm67kryn`，release `7723644227334654945` status **finished**；`docs/RELEASES.md` 已同步。
- GitHub Actions `ci`：v91（commit `1dcfb80` / tag `v91`）两次触发（push + tag）均 **success**：run `51972643433`、run `51972643661`（`check-and-build` + `smoke` 6 项：t142/t141/t140/t139/t107/t137）。
- GitHub Release：已创建 `v91`（https://github.com/come344/mission-action/releases/tag/v91），资产 `mission-action-v91.html`（2,791,818 字节）+ `mission-action-v91.sha256`。。

### 第 90 批（2026-12-26）
- `tests/regression/t141_batch90.mjs`：**33/0 双端通过**（pc + mobile；骷髅路径几何与 150×150 渲染截图 + 键盘方向键/触屏/组合驾驶/兼容分支/ifv）。
- 受影响旧测试：`t130_batch80` **22/0**（载具部件与车轮滚动）、`t132_batch81` **31/0**（载具细节/车轮）、`t133_batch82` **40/0**（骷髅 SVG 与装备/载具）、`t136_batch85` **38/0**（五类载具专属音效）双端全部通过。
- `bash scripts/test_smoke.sh`（`t141_batch90` 33/0、`t140_batch89` 21/0、`t139_batch88` 45/0、`t107_clip_fix` 31/0、`t137_batch86` 49/0）：**5/5 通过，0 失败**。
- `bash scripts/check.sh` / `bash scripts/preflight.sh` / `bash scripts/build.sh`：全部通过；构建 **2,789,359 字节**，sha256 `de4ed94832a36a0f5aff756888cab0d31aa857890d3a6926d6a6dd6aac1ffd1b`。
- 发布：v90 已覆盖发布到线上 `app_17mdm67kryn`，release `7723601065568668904` status **finished**；`docs/RELEASES.md` 已同步。
- 全量回归 `t102–t141`（40 个，最终版构建）：**40/40 全部通过，0 失败**（`tests/logs/full_20261226_211717.log`；含 t123/t128 以及最终 `t141_batch90`）。
- GitHub Actions `ci`：v90（commit `bd6eb64` / tag `v90`）两次触发（push + tag）均 **success**：run `51953293596`、run `51953293555`（`check-and-build` + `smoke` 5 项：t141/t140/t139/t107/t137，约 7.5 分钟）。
- GitHub Release：v90 已创建并附加 `mission-action-v90.html`（2,789,359 字节）+ `mission-action-v90.sha256`。


## 5. 环境与发布要点

- 测试环境：Node ≥ 22、Python 3.9+、Chromium/Chrome（`CHROME_PATH`）；首次 `npm install`（ESLint/globals）。
- 构建：`bash scripts/build.sh [--out <path>] [--cloud-api <url>]` → 仓库根 `使命行动.html`（Git 忽略，禁止手改/提交）。
- 发布：`bash scripts/deploy.sh`（先 `--dry-run`）；App ID `app_17mdm67kryn`。成功后仅 `present_files` 交付 `online_url`，正文不贴链接、不再访问链接；把 release/字节/sha256 写入本文件与 `docs/RELEASES.md`。
- GitHub：每批 `git push origin main --tags`；`bash scripts/release_github.sh vNN "使命行动 vNN"` 在 Releases 附 `mission-action-vNN.html` + `.sha256`（资产名必须 ASCII；gh 2.4 无 release edit，脚本用 REST API 同步说明）。
- 本地 `archive/`（旧游戏/早期原型/历史探针/旧截图日志）被 `.gitignore` 排除，不推送。
- 测试注意：`scripts/test_one.sh` 默认 420s 超时；**不要并行跑多个浏览器测试**；若出现测试启动后长时间无输出、残留 `/usr/local/bin/chromium --headless=new` 进程，先清理测试 Chromium（勿杀 `/runtime/aio/app-data/browser` 的桌面 Chrome，PID 398），再单跑复核。

## 6. 已知问题 / 注意

- **公网持久化云后端未部署**：仓库已提供服务端代码/镜像/本地测试，客户端支持 `--cloud-api`；线上当前仍可用旧版 ntfy 兼容回退。下一步部署后端后重新构建即可。
- **第 91 批设计取舍**：签到第 7/14/21 天为「保留原角色/枪皮 + 追加晶体 50/100/150」，不是替换；抽奖晶体上限仅作用于 `doDraw` 抽奖奖池（军需箱/通行证/隐藏奖励未改）；单场结算晶体上限写入 `G.UI.res.credits`（其他对局外奖励如通行证/宝箱另计）；手机端没有 Shift/Ctrl/C 键，触屏冲刺/滑铲保持原逻辑（简易触控半蹲键奔跑变滑铲、独立滑铲按钮）。
- **枪械改装新交互**：固定改装当前背包主武器（`S.loadout.primary`），换枪需到背包；翻页/滚动位置 `_modalKeepScroll` 保留；`gsPick` 必须用 `G.gunsmithFor(wid)` 取默认配置，避免新枪 optic 被存空。
- **键位冲突注意**：`KeyC` 在 `sprintHeld` 时滑铲、否则蹲下；单独 `ControlLeft` 不再滑铲；`KeyZ` 趴下、空格跳跃/翻越、滑铲中空格滑铲跳保持原逻辑；改键位须同时回归 `t142/t105/t121/t134`。
- 历史偶发：`t108_home_avoid`（实时 12.8s 自动战斗受调度影响，单跑 29/0）、`t123/t128`（已固定种子）、`t134_batch83`（第 91 批全量中手机云片漂移 0.6s 时序抖动；测试已改为轮询等待云层 rotation 真正推进，最多 ~3s，改后单跑 36/0）；如再出现先单跑复核。
- 全量回归较长（41 个测试约 40–60 分钟）；单跑前先确认没有孤儿 Chromium 占用资源。
- 第 90 批载具车体朝向驾驶未改人机 AI 物理；若改 `driveVehicle` 同时回归 `t130/t132/t137/t141`。

## 7. 下一步建议（给下一位 AI）

1. 按 `AGENTS.md` §0 恢复上下文，`git status` 确认干净；先读本文件 §3/§6 了解第 91 批约束。
2. 本地验证：
   ```bash
   npm install
   bash scripts/check.sh
   bash scripts/build.sh
   bash scripts/test_one.sh t142_batch91.mjs
   ```
3. 若要让线上云存档真正持久化：把 `server/cloud-sync.mjs`（或 Docker 镜像）部署到公网 HTTPS，按 `server/README.md` 配置持久卷；然后 `bash scripts/build.sh --cloud-api https://...` → `bash scripts/deploy.sh`，更新 HANDOFF。
4. 新批次按 `AGENTS.md` §2 流程：新增 `tests/regression/t143_batch92.mjs`、跑 smoke/full、更新交接文档、`bash scripts/preflight.sh`、commit + tag vNN + push + GitHub Release。
5. 用 `node scripts/balance_report.mjs` 做每次涉及武器/模式/地图/经济改动后的体检；避免无数据支撑的盲目加内容。

---

## 8. 交接更新日志

### 第 91 批（2026-12-26，奖励上限 + 枪械改装新左栏 + 冲刺键位与滑铲）
- 版本 / tag：v91（`1dcfb80`；上一 tag `v90` = `bd6eb64`）
- 需求摘要：① 抽奖强化晶体≤50、单场结算强化晶体≤25、签到第 7/14/21 天 50/100/150；② 抽奖 CP≤80；③ 枪械改装删除「选择枪械」，配件板块移到原左栏，点配件类型标签→下方列表选配件；④ 左 Shift 双手抱枪冲刺、左 Ctrl 单手举枪冲刺、按住任一冲刺键 + C 滑铲（单独 C 蹲下）。
- 源码改动：`src/g1_data.js`（上限常量/doDraw/签到）、`src/g4_game.js`（结算封顶、冲刺/滑铲键位）、`src/g3_actors.js`（`_sprintFixedStyle` 固定姿态）、`src/g5_ui.js`（openGunsmith 重写、gsSlot/gsPick、帮助文案）、`src/01_head.html`（gsOptList 等 CSS）。
- 新增/更新测试：新增 `t142_batch91.mjs`（36 项）；重写 `t113`（28 项）；适配 `t106`（37）、`t109`（36）、`t112`（52）、`t124`（28）；`test_smoke.sh` 加入 t142。
- 验证结果：专项 36/0 双端；受影响 5 个旧测试全过；全量 `t102–t142` 40/41（仅 t134 手机云漂移时序抖动，已加固轮询并单跑 36/0）；冒烟 6/6（t142/t141/t140/t139/t107/t137）。
- 构建与发布：2,791,818 字节；sha256 `bb2e05727a89f2a8b65bc17f7222318f038fb7926232454ddc92ab73a59ea605`；release `7723644227334654945`（finished）；GitHub Release 已创建 v91（资产 mission-action-v91.html 2,791,818 字节 + .sha256）。
- 已知问题 / 下一步：见 §6/§7。

### 仓库同步（2026-12-26）
- GitHub 仓库 `come344/mission-action`（Public）；`main` 已包含 v88 基线 `25db469`、CI workflow、公开可见性文档同步、v89 工程优化（`b5904e1` / tag v89）及 v89 文档补充 `a42c43d`。

### 第 90 批（2026-12-26，载具驾驶 + 骷髅眼窝）
- 版本 / tag：v90（`bd6eb64`；上一 tag `v89` = `b5904e1`）
- 需求摘要：① 载具可自由前进/后退，不用前进方式转弯后退，左右方向键只控制方向不驱动车辆；② 骷髅头两个眼凹稍微分开。
- 源码改动：`src/g4_vehicles.js`（pManual/pThrottle/pSteer、heading 驾驶分支、转向同步镜头、车轮倒车反转、登车提示）；`src/g5_defs.js`（SKULL_SVG 眼窝中心 9.2/14.8，间距 0.6）。
- 新增/更新测试：新增 `tests/regression/t141_batch90.mjs`（33 项）；文档更新 AGENTS/README/ARCHITECTURE/TESTING/RELEASES/CHANGELOG/HANDOFF。
- 验证结果：专项 33/0 双端；受影响 t130 22/0、t132 31/0、t133 40/0、t136 38/0；冒烟 5/5（t141/t140/t139/t107/t137）；全量 40/40 全部通过；CI 两次运行 success。
- 构建与发布：2,789,359 字节；sha256 `de4ed94832a36a0f5aff756888cab0d31aa857890d3a6926d6a6dd6aac1ffd1b`；线上 release `7723601065568668904` finished；GitHub Release v90 资产齐全。
- 已知问题 / 下一步：见 §6/§7。

### 第 89 批（2026-12-26，工程优化）
- 版本 / tag：v89（`b5904e1`；docs `a42c43d`）
- 需求摘要：P0–P2 全量优化（持久化云存档、存档迁移 v3、固定种子+CI smoke、preflight、ESLint+模块拆分、地图连通性、Perf、平衡体检、新手指引、GitHub Release）。
- 验证结果：专项 21/0 双端；smoke 4/4；全量 37/39 一次通过 + t108 29/0、t121 30/0 单跑通过；CI 全部 success。发布 `7723584393596767530` finished，产物 2,786,520 字节，GitHub Release v89 已创建。
