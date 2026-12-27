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

## 里程碑状态

| 里程碑 | 状态 | 说明 |
| --- | --- | --- |
| M0 基线/文档 | ✅ 完成 | 见上；M0 测试基于未改源码的基线构建 |
| M1 四枪闭环+退出旧枪模 | 🔄 下一步 | 工作区准备中，未提交 |
| M2 旧枪表现剪枝+白名单 | ⏳ 待办 | — |
| M3 单机化剪枝/个人战绩/本地化 | ⏳ 待办 | — |
| M4 本地档案优先/云备份 | ⏳ 待办 | — |
| M5 WebGPU 最小真实原型 | ⏳ 待办 | — |
| M6 24–36 把官方枪 | ⏳ 待办 | — |
| M7 集成验收/离线/报告 | ⏳ 待办 | — |

## 重要约束记录

- 公开仓库/公开构建/Release/线上不包含 TaCZ 原始受限资源；资源只进 `.tacz-cache/`、`dist-local/`。
- 正式战斗无资源时明确提示导入，不再静默回退旧程序化枪模；开发占位必须显式标记且不进发布构建。
- 每个里程碑收尾：相关测试 → `bash scripts/build.sh` → 查差异 → 更新本文件 → commit → 继续。