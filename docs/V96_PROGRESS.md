# V96 进度（单会话持续更新）

- **Base commit**: `b9cafdb`（origin/main，含第 96 批「战地 V 骷髅」`2091c7d`；旧 `v96` tag 已被第 96 批占用，不移动）
- **Current branch**: `feature/v96-core-modernization`
- **Current milestone**: M2 ✅ 完成 — 旧枪表现彻底剪枝 + 近战独立模型 + 32 把官方精选白名单落地
- **Current commit**: M2 提交见 `git log -1`（M0 `163ce75`；M1 `6891306`）
- **Last completed step（M2）**：
  - **旧枪表现剪枝**：`src/g2_world.js` 删除旧程序化 `buildGun`、`applyWeaponVariant`、旧第一人称 `buildViewmodel`、旧枪械配件/皮肤变体与合并逻辑（净删约 500 行）；保留非枪械 `buildDogTagMesh`（狗牌，已恢复被误删部分）与独立 `buildMeleeMesh`（仅近战，不参与枪械回退）。
  - **近战表现补齐**：`Actor.setWeapon`/`Game.buildViewmodel`/`syncViewmodel` 接入近战第一人称模型与挥砍动画（knife/shovel/katana 等）、第三人称近战模型（不再显示 missingTacz 占位）；第三人称切换隐藏、切回显示；旧近战几何体换枪释放。
  - **旧枪声清理**：`src/g1_data.js` 删除合成 `case 'gunshot'` 及其全部步枪/狙击/霰弹/冲锋/手枪/机枪/远距分支，删除无用 `sniper`/`shotgun`/`magOut`/`magIn`/`bolt` 分支；`sfx('gunshot')` 只转发 `G.TaczAudio.tryPlay` 后直接返回，绝不回退合成；`gunSoundProfile` 仅保留近战/火箭筒非枪械事件所需参数；保留 `melee`/`rocket`/`shot`（炮塔/直升机）/`reload`（补给/弹药箱等）非枪械事件音。
  - **严格映射**：`src/g8_tacz.js` 删除 200+ 旧 `ALIAS`/`NAME_ALIAS` 猜测表，`resolveId` 仅按 `TACZ_WEAPON_MAP` 显式映射或已登记同名枪 id；本地 ZIP 导入过滤按白名单目标枪；新增音频 LRU 当前持枪主样本 `_pin` 锁定（修复手机 96MB 上限下换枪事件音把玩家自己的 shoot 挤出的问题）。
  - **32 枪正式白名单**：`TACZ_WEAPON_MAP` 扩展为 32 把（8 突击 / 7 冲锋 / 3 轻机枪 / 7 狙击与射手 / 2 霰弹 / 5 手枪；全部来自官方 42 模型且核心 clips+shoot 完整；5 手枪无 ADS clip 沿用 M1 glock 的 idle 兜底）；`_ROSTER_BY_CLASS` 按类映射，`LEGACY_WEAPON_MIGRATION` 自动生成；`MODE_WEAPON.gg` 20 级阶梯更新且全部落在白名单；旧枪/旧配装仍需迁移，历史战绩不改写。
  - **资源与构建**：本地 bundle `.tacz-cache/bundles/v96-selected.bundle.json`（43.92 MB，32 枪，0 warnings，146 条非核心事件音缺失引用与官方原包一致；不入库）；本地完整版 `dist-local/mission-action-v96-m2.html`；公开构建不含任何 TaCZ/OGG 资源，缺资源仍严格拦截。
  - **测试**：新增 `tests/regression/t153_v96_m2.mjs` 双端 **38/38 PASS**（`tests/logs/v96_m2_t153.log`）：静态剪枝、公开 32 枪白名单/映射/迁移/模式池/无资源拦截/旧枪声不回退、本地桌面+手机 32 枪资源完整度/逐枪预览与 TP 模型/逐枪 FP 切换/8 枪系代表开火原始 OGG+火光/5 枪战术与空仓换弹/近战 FP 挥砍+TP 模型/切第三人称隐藏/全程 0 报错。
- **Builds**：公开 `使命行动.html` **2,884,877 字节**，SHA-256 `78480bbc282ea2e1dd1a208a36723c318ed8d972d760e9919ffba1c096b906af`；本地 32 枪完整版 `dist-local/mission-action-v96-m2.html` **48,943,400 字节**，SHA-256 `933f325a16900b709f071a2c12a5b764d533036ed743ba305c0c0bdcdfe91af6`（不入库）。
- **Known blocker**: 无。线上覆盖发布仍无本轮授权；旧 t107–t151 依赖公开无资源直接开战，将在 M3/M7 收敛为 v96 验收套件；真实硬件验证集中最后。
- **Exact next action**: 立即执行 M3 — 单机化剪枝、个人战绩中心与本地化：先读任务书 §M3 与 `docs/V96_SINGLEPLAYER_PRUNING.md`，删除/收起虚拟排行榜、玩家聊天等联网/社交残留（保留单机 AI 队友传统聊天等任务书明确保留项），实现个人战绩中心与本地化文案，补专项双端测试，构建、更新文档、提交后推进 M4。

## 里程碑状态

| 里程碑 | 状态 | 说明 |
| --- | --- | --- |
| M0 基线/文档 | ✅ 完成 | 基线、文档纠偏、任务书短清单 |
| M1 四枪闭环+退出旧枪模 | ✅ 完成 | t152 双端 56/56；公开拦截；本地四枪完整版 |
| M2 旧枪表现剪枝+白名单 | ✅ 完成 | t153 双端 38/38；旧枪模/旧枪声/旧别名删除；近战独立 FP/TP；32 枪白名单与本地 bundle；公开 2.88MB / 本地 48.94MB |
| M3 单机化剪枝/个人战绩/本地化 | 🔄 下一步 | 单机化剪枝文案/入口、个人战绩中心、本地化 |
| M4 本地档案优先/云备份 | ⏳ 待办 | — |
| M5 WebGPU 最小真实原型 | ⏳ 待办 | — |
| M6 24–36 把官方枪逐一验收 | ⏳ 待办 | 32 枪资源已在 M2 落地，M6 补逐枪深测（配件/换弹/全事件/双端矩阵） |
| M7 集成验收/离线/报告 | ⏳ 待办 | — |

## 重要约束记录

- 公开仓库/公开构建/Release/线上不包含 TaCZ 原始受限资源；资源只进 `.tacz-cache/`、`dist-local/`。
- 正式战斗无资源时明确提示导入，不再静默回退旧程序化枪模；开发占位必须显式标记且不进发布构建。
- 每个里程碑收尾：相关测试 → `bash scripts/build.sh` → 查差异 → 更新本文件 → commit → 继续。
