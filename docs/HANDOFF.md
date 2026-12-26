# 进度交接（HANDOFF）

> **下一次接手的 AI：先读 [`AGENTS.md`](../AGENTS.md) 和本文件，再开始改动。** 每次同步/每批结束前必须更新本文件；不要只在聊天里交接。

## 1. 当前快照

| 项目 | 值 |
| --- | --- |
| 当前批次 / 版本 | **第 90 批（载具改为车体朝向驾驶 + 骷髅眼窝间距）/ v90** |
| Git 基线 | `main` 已关联 `origin` = `https://github.com/come344/mission-action`（Public）；tag `v90` = `bd6eb64`；上一 tag `v89` = `b5904e1` |
| 线上应用 | `app_17mdm67kryn`（https://4msbzw7sk8mh1.doubao.link/app/app_17mdm67kryn） |
| 当前线上 release | **v90：`7723601065568668904`（finished）**；上一版 v89：`7723584393596767530` |
| 构建产物 | 仓库根 `使命行动.html`（Git 忽略；`bash scripts/build.sh` 生成） |
| 产物大小 / sha256（v90） | **2,789,359 字节** / `de4ed94832a36a0f5aff756888cab0d31aa857890d3a6926d6a6dd6aac1ffd1b` |
| 更新时间 | 2026-12-26（UTC+8） |
| 当前工作区 | v90 提交并推送后保持干净（含交接文档） |

## 2. 当前游戏规模（未变，已验证）

- 地图 **35** 张：`G.STD_MAPS = 27`、`G.ARMOR_MAPS = 8`、`G.WAR_MAPS = 7`；42 项连通性（35 图 + 7 大战场加宽版）通过。
- 模式 **13** 种：`tdm, dom, sd, koth, kc, ffa, gg, sniper, melee, pistol, surv, war, armor`。
- 数据池：武器 **328**、名片 **377**（公开 372 + 隐藏 5）、枪皮肤 **320**、角色/服装 **386**；存档版本 `G.SAVE_VERSION = 3`。
- 源码：`build.manifest.json` 6 组共 12 个 JS 文件 + 2 个 HTML + build.py；`g4_game` 拆为 4 段、`g5_ui` 拆为 4 段；活跃回归 40 个（t102–t141）。

## 3. 第 90 批（v90）完成内容

1. **载具驾驶改为车体朝向控制（玩家手动）**
   - `g4_vehicles.js`：载具对象新增 `pManual / pThrottle / pSteer`；`enterVehicle` 重置输入残留；`updatePlayerVehicleAI` 明确 `pManual=false`（人机/智能战斗/旧测试继续用 `pMoveX/pMoveZ` 世界方向向量分支）。
   - `updatePlayerVehicle`：`W/↑`→油门 +1，`S/↓`→油门 -1；`A/D`、`←/→` 只映射为转向（`v.yaw` 与 `p.yaw` 同步旋转，转向同时带动追尾镜头与炮塔朝向），不再把左右输入转成世界平移；锁定状态输入归零；触屏左摇杆 `joyY` 为上下油门、`joyX` 为左右转向（12% 死区）。
   - `driveVehicle(v,dt,mx,mz,opt)` 新增 `{heading:true}` 分支：沿车头方向加减速（倒车为负油门，保持车头朝前不自动掉头）；横向速度按 `dt*9` 快速收敛，转向后松开方向键前进沿新车头方向行驶；直升机仅平滑对齐 `faceYaw`；地面载具不再自动把车头转向速度方向。
   - 车轮滚动改为按 `v.vel · fwd(v.yaw)` 有符号速度计算，倒车反转；`updateVehicles` 按 `v.pManual` 选择 heading 或 legacy 分支。
   - 登车提示同步新键位（PC: `W/S 前进/后退 · A/D 或 ←/→ 只转向`；触屏: `摇杆上下前进/后退、左右转向`）。
2. **击杀骷髅两个眼窝稍微分开**
   - `g5_defs.js`：`G.SKULL_SVG` 左右眼窝各向外移 0.35（中心 9.2 / 14.8，单眼宽 5.0，内缘间距 0.6；原 9.55 / 14.45 内缘相交 0.1），头骨轮廓、鼻孔、3 条牙缝与 evenodd 单 path 保持不变。
3. **测试**
   - 新增 `tests/regression/t141_batch90.mjs`（双端 33 项）：骷髅眼窝几何（中心/宽度/间距/不相交/在轮廓内）与 150×150 渲染截图；键盘 `W/S/A/D`、方向键 `↑↓←→`；原地转向零位移与镜头同步；前进/自由倒车不掉头；前进+右转、倒车+右转；转向后前进沿新车头方向；触屏摇杆；旧版世界向量兼容；`ifv` 共用逻辑；AI 接管 `pManual=false`。
   - 新增预览截图：`tests/screenshots/t141_skull_pc.png`、`t141_skull_mb.png`（已人工确认两眼间距自然）。

## 4. 验证记录

### 第 90 批（2026-12-26）
- `tests/regression/t141_batch90.mjs`：**33/0 双端通过**（pc + mobile；骷髅路径几何与 150×150 渲染截图 + 键盘方向键/触屏/组合驾驶/兼容分支/ifv）。
- 受影响旧测试：`t130_batch80` **22/0**（载具部件与车轮滚动）、`t132_batch81` **31/0**（载具细节/车轮）、`t133_batch82` **40/0**（骷髅 SVG 与装备/载具）、`t136_batch85` **38/0**（五类载具专属音效）双端全部通过。
- `bash scripts/test_smoke.sh`（`t141_batch90` 33/0、`t140_batch89` 21/0、`t139_batch88` 45/0、`t107_clip_fix` 31/0、`t137_batch86` 49/0）：**5/5 通过，0 失败**。
- `bash scripts/check.sh` / `bash scripts/preflight.sh` / `bash scripts/build.sh`：全部通过；构建 **2,789,359 字节**，sha256 `de4ed94832a36a0f5aff756888cab0d31aa857890d3a6926d6a6dd6aac1ffd1b`。
- 发布：v90 已覆盖发布到线上 `app_17mdm67kryn`，release `7723601065568668904` status **finished**；`docs/RELEASES.md` 已同步。
- 全量回归 `t102–t141`（40 个，最终版构建）：**40/40 全部通过，0 失败**（`tests/logs/full_20261226_211717.log`；含 t123/t128 以及最终 `t141_batch90`）。
- GitHub Actions `ci`：v90（commit `bd6eb64` / tag `v90`）两次触发（push + tag）均 **success**：run `51953293596`、run `51953293555`（`check-and-build` + `smoke` 5 项：t141/t140/t139/t107/t137，约 7.5 分钟）。
- GitHub Release：v90 已创建并附加 `mission-action-v90.html`（2,789,359 字节）+ `mission-action-v90.sha256`。

### 第 89 批（历史，2026-12-26，已完成）
- v89 工程优化 P0–P2 全量落地（持久化云存档后端+Docker、存档迁移 v3、固定随机种子与 CI smoke、preflight 门禁、ESLint+模块拆分、地图连通性、Perf、平衡体检、新手指引、GitHub Release）。
- 发布 `7723584393596767530` finished；产物 2,786,520 字节 / sha `fc72da1d...4ddb`；Git tag `v89` = `b5904e1`，后续文档提交 `a42c43d`；CI 运行均 success（`51946076190`、`51946076130`、`51946919922`）。
- 全量回归 37/39 一次通过 + `t108` 单跑 29/0、`t121` 单跑 30/0 通过（t121 等待 350→550ms）。
- 持久化云后端代码已就绪但**公网 URL 尚未部署**，线上默认构建未带 `--cloud-api`，仍兼容回退旧版公共 ntfy 中转；部署后 `bash scripts/build.sh --cloud-api https://...` 重建即可切换。

## 5. 环境与发布要点

- 测试环境：Node ≥ 22、Python 3.9+、Chromium/Chrome（`CHROME_PATH`）；首次 `npm install`（ESLint/globals）。
- 构建：`bash scripts/build.sh [--out <path>] [--cloud-api <url>]` → 仓库根 `使命行动.html`（Git 忽略，禁止手改/提交）。
- 发布：`bash scripts/deploy.sh`（先 `--dry-run`）；App ID `app_17mdm67kryn`。成功后仅 `present_files` 交付 `online_url`，正文不贴链接、不再访问链接；把 release/字节/sha256 写入本文件与 `docs/RELEASES.md`。
- GitHub：每批 `git push origin main --tags`；`bash scripts/release_github.sh vNN "使命行动 vNN"` 在 Releases 附 `mission-action-vNN.html` + `.sha256`（资产名必须 ASCII；gh 2.4 无 release edit，脚本用 REST API 同步说明）。
- 本地 `archive/`（旧游戏/早期原型/历史探针/旧截图日志）被 `.gitignore` 排除，不推送。

## 6. 已知问题 / 注意

- **公网持久化云后端未部署**：仓库已提供服务端代码/镜像/本地测试，客户端支持 `--cloud-api`；线上当前仍可用旧版 ntfy 兼容回退。下一步部署后端后重新构建即可。
- 历史偶发：`t108_home_avoid`（实时 12.8s 自动战斗受调度影响，单跑 29/0）、`t123/t128`（已固定种子；t128 第 89 批已加 LOD 亮度下限修复）；如再出现先单跑复核。
- 全量回归较长（40 个测试约 40–60 分钟）；本地不要并行跑多个浏览器测试。
- 第 90 批改动影响装甲模式玩家载具操控，未改人机 AI 物理；若修改 `driveVehicle` 务必同时回归 `t130/t132/t137/t141`。

## 7. 下一步建议（给下一位 AI）

1. 按 `AGENTS.md` §0 恢复上下文，`git status` 确认干净。
2. 本地验证：
   ```bash
   npm install
   bash scripts/check.sh
   bash scripts/build.sh
   bash scripts/test_one.sh t141_batch90.mjs
   ```
3. 若要让线上云存档真正持久化：把 `server/cloud-sync.mjs`（或 Docker 镜像）部署到公网 HTTPS，按 `server/README.md` 配置持久卷；然后 `bash scripts/build.sh --cloud-api https://...` → `bash scripts/deploy.sh`，更新 HANDOFF/RELEASES。
4. 新批次按 `AGENTS.md` §2 流程：新增 `tests/regression/t142_batch91.mjs`、跑 smoke/full、更新交接文档、`bash scripts/preflight.sh`、commit + tag vNN + push + GitHub Release。
5. 用 `node scripts/balance_report.mjs` 做每次涉及武器/模式/地图改动后的体检；避免无数据支撑的盲目加内容。

---

## 8. 交接更新日志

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
