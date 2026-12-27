# V96 进度（单会话持续更新）

- **Base commit**: `b9cafdb`（origin/main，含上一轮第 96 批「战地 V 骷髅」`2091c7d`；任务书提到的旧稳定点 `5312b66` 已过时，`v96` tag 已被第 96 批占用，不移动旧 tag）
- **Current branch**: `feature/v96-core-modernization`
- **Current commit**: `b9cafdb`（M0 文档纠偏提交紧随其后；尚未进入 M1 源码提交）
- **Current milestone**: M0 基线完成
- **Last completed step**: M0 — 核对分支/基线产物；`test_smoke.sh`（含 check/build）7/7 通过；修正 `TASK_STATUS.md` / `OVERHAUL_PLAN.md` / `ARCHITECTURE.md` 过时顶部；建立 `V96_WEBGPU_TASKS.md` / `V96_SINGLEPLAYER_PRUNING.md` / `TACZ_WEAPON_ROSTER.md`；本地四枪官方 bundle（`v96-m1.bundle.json`，8.02MB，36/39/37/24 clips）已由官方默认包 + 共享默认动画重建。
- **Current working tree**: M0 提交后干净；M1 改动从下一步开始。
- **Tests run**: M0 baseline `bash scripts/test_smoke.sh`（check + build + 7 项：t143/t142/t141/t140/t139/t107/t137）→ 7/7 PASS，日志 `tests/logs/v96_m0_smoke.log`；基线 HTML `2919591` 字节，SHA-256 `0fd75c0db82560a0a9e8c40fa69100f98dd8ae3486f9e76eac0bd5399a0e6340`。
- **Known blocker**: 无。说明：官方 42 枪双端矩阵与缓存均已有；线上正式应用覆盖发布尚无本轮明确授权（任务书 §10.11），本地完整版用 `dist-local/`，公开构建不含资源。
- **Exact next action**: 立即执行 M1：以 `v96-m1.bundle.json` 完成四把真实官方枪（m4a1 / hk_mp5a5 / ai_awp / glock_17）FP+TP 全闭环；正式路径已移出旧枪模（待验证）；补界面状态、存档迁移、缺资源拦截、IndexedDB 缓存；新增 `tests/regression/t152_v96_m1.mjs` 双端验收，构建公开版与 `dist-local/mission-action-v96-m1.html`，更新进度/测试/文档并提交。

# V96 进度（单会话持续更新）

- **Base commit**: `b9cafdb`（origin/main，含上一轮第 96 批「战地 V 骷髅」`2091c7d`；任务书提到的旧稳定点 `5312b66` 已过时，`v96` tag 已被第 96 批占用，不移动旧 tag）
- **Current branch**: `feature/v96-core-modernization`
- **Current commit**: `163ce75`（M0）；M1 完成并提交（工作区干净后以 `git log -1` 为准）
- **Current milestone**: M1 ✅ 完成 — 四把官方 TaCZ 枪械可玩闭环
- **Last completed step**: M1 — 四枪白名单/映射（`m4a1→m4a1`、`mp5→hk_mp5a5`、`awm→ai_awp`、`glock→glock_17`）、`SAVE_VERSION=4` 存档迁移、本机官方 bundle（8.02MB；clips 36/39/37/24）FP/TP 真实模型+配件、四枪 idle/射击+火光+原始枪声/战术&空仓换弹/ADS/H 检视/真实 `put_away` 切枪、第三人称玩家/Bot 挂枪与动画基准修复、地面掉落/补给/预览统一 TaCZ、正式路径移除 `buildGun` 调用、无资源 `startBattle` 严格拦截弹窗、设置资源状态/导入/清缓存、IndexedDB `tacz_rt_cache_v1` 缓存恢复、真实 Bot PvP 整局（TDM target=2）至结算、本地存档重载。
- **Current working tree**: M1 全部改动 + `tests/regression/t152_v96_m1.mjs` + 同步文档/版本（`96.1.0`）+ smoke 默认切为 v96 公开版兼容的 t152；待提交。
- **Tests run**: `tests/regression/t152_v96_m1.mjs` 双端 **56/56 PASS**（`tests/logs/v96_m1_t152.log`）；覆盖公开无资源拦截/迁移/四枪 FP+ADS+换弹+检视+切枪/TP 玩家与 Bot/ZIP 缓存/真实 Bot PvP 结算/本地存档重载/退出释放/双端无错误。旧 t107–t151 依赖公开无资源直接开战，将在 M2/M7 按 v96 需求收敛替换。
- **Builds**: 公开 `使命行动.html` **2,932,336 字节**，SHA-256 `9538826d96c36d27c2260f92d8801f039a40478958f65cd5005dd9b51369178c`；本地四枪 `dist-local/mission-action-v96-m1.html` **11,343,974 字节**，SHA-256 `b03b67a786d02000f3d7c93395be688f8a68c0ee728c0141b0f8b74dd109bbdc`（不入库）。
- **Known blocker**: 无。线上正式应用覆盖发布尚无本轮明确授权（任务书 §10.11），公开构建不含受限 TaCZ 资源；真实硬件验证集中最后。
- **Exact next action**: M2 — 旧枪表现彻底剪枝 + 24–36 精选白名单：清理 `buildViewmodel` 等死代码与旧程序化枪模/旧动作/旧枪声残留，梳理并替换最后的旧表现调用点；建立 24–36 把官方已验证枪械白名单与本地 bundle（按需延后到 M6 的可用枪清单，仅先做白名单/数据收敛）；更新 v96 冒烟/回归（适配无资源公开版），跑测试、构建、写进度、提交，继续 M3。

## 里程碑状态

| 里程碑 | 状态 | 说明 |
| --- | --- | --- |
| M0 基线/文档 | ✅ 完成 | 见上；M0 测试基于未改源码的基线构建 |
| M1 四枪闭环+退出旧枪模 | ✅ 完成 | t152 双端 56/56；公开版缺资源严格拦截；本地四枪完整版 11,343,974 字节 |
| M2 旧枪表现剪枝+白名单 | 🔄 下一步 | 清理死代码/旧表现 + 白名单收敛；适配 v96 回归 |
| M3 单机化剪枝/个人战绩/本地化 | ⏳ 待办 | — |
| M4 本地档案优先/云备份 | ⏳ 待办 | — |
| M5 WebGPU 最小真实原型 | ⏳ 待办 | — |
| M6 24–36 把官方枪 | ⏳ 待办 | — |
| M7 集成验收/离线/报告 | ⏳ 待办 | — |

## 重要约束记录

- 公开仓库/公开构建/Release/线上不包含 TaCZ 原始受限资源；资源只进 `.tacz-cache/`、`dist-local/`。
- 正式战斗无资源时明确提示导入，不再静默回退旧程序化枪模；开发占位必须显式标记且不进发布构建。
- 每个里程碑收尾：相关测试 → `bash scripts/build.sh` → 查差异 → 更新本文件 → commit → 继续。