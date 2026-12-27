# 测试与性能报告（TEST_REPORT）

## v96 战地 V 风格击杀骷髅（2026-12-27）

- 环境：云主机 Linux、Chromium headless、SwiftShader；桌面 1280×680、手机模拟 844×390，固定随机种子 `0x88C0FFEE`。
- 公开构建：`使命行动.html` **2,919,591 字节**，SHA-256 `0fd75c0db82560a0a9e8c40fa69100f98dd8ae3486f9e76eac0bd5399a0e6340`。
- 专项：`t151_batch96.mjs` 双端 **18/18**（普通/爆头单 path evenodd 7 子路径、普通 V 缺口/倾斜眼窝/倒心鼻孔/3 牙缝镂空与 4 牙实体实测、爆头闪电上/中/下三处贯通镂空、普通白 `#ffffff` / 爆头橙 `#f78c0b`、桌面 22px / 手机 18px、200×200 大图与实机堆叠截图人工复核通过）。
- 受影响回归：`t133_batch82` **40/0**、`t141_batch90` **33/0**、`t124_batch74` **28/0**、`t125_batch75` **48/0**、`t110_batch60` **24/0**。
- 全量回归：t102–t151 **50/50 全部通过，0 失败**（`tests/logs/full_20261227_141948.log` / `.summary.txt`）。
- 发布：Git tag `v96`（提交 `2091c7d`）、GitHub Release `v96`（`mission-action-v96.html` 2,919,591 字节 + `.sha256`）、线上 release `7723882110268410860`（finished）。

## v95 渲染与 TaCZ 统一升级（2026-12-27）

- 分支：`feature/rendering-tacz-overhaul`，基于 v94；公开稳定基线为 v94（`main` `652f5ae` / tag `v94`），v95 合并与发布记录见 `docs/RELEASES.md` 与 `docs/HANDOFF.md`。
- 环境：云主机 Linux、Chromium headless、SwiftShader；桌面 **1280×680**、手机模拟 **844×390**，固定随机种子 `0x88C0FFEE`。以下结果不冒充真实硬件 GPU、真机帧率、发热或续航证据。
- 公开构建：`使命行动.html` **2,916,133 字节**；SHA-256 `2f9ec801c01e1b236603c39e1e89d4b0e5be9265000993d867823dec2178ac90`。不包含官方/第三方 TaCZ 原始资源（公开构建 `TaczRuntime.active=false`，无资源时走原程序化模型/合成音效）。
- 本地四枪验收包：`dist-local/tacz-acceptance.html` **11,854,285 字节**；42 枪整包验收 HTML **59,655,928 字节**；二者均 gitignore，不公开发布。
- 静态与核心：`scripts/check.sh` 通过；`tests/tacz/tacz_core.test.mjs` **5/5**（宽容 JSON、几何归一、动画/事件、校验、CLI 合成包）。
- 全量回归：`bash scripts/test_full.sh` 最终源码 **49/49 通过，0 失败**（`tests/logs/full_20261227_121128.log` / `.summary.txt`，按 t102→t150 顺序执行，含本地 TaCZ 与 v94 基线专项）。smoke 的 7 项（t143/t142/t141/t140/t139/t107/t137）全部包含在全量内通过。

## 专项结果

| 专项 | 结果 | 实际覆盖 |
| --- | ---: | --- |
| `t144_batch93.mjs` | **35/35** | 公开零资源回退、合成 ZIP 导入；四枪双端模型、动画、事件音、第一/第三人称、配件与释放 |
| `t146_tacz_expansion.mjs` | **24/24** | 双端各 42/42 元数据、第一/第三人称、LOD/muzzle、原始 shoot 解码；前 8 把实际播放；六槽配件、xmag、H 检视、消音、ACOG 分划、PCM LRU |
| `t147_lradd_import.mjs` | **24/24** | 真实 LesRaisins JAR 独立 76/76 双视角、37/37 可用 shoot 解码；官方预载 8/8 代表条目双视角、6/6 shoot；跨 namespace、辅助 cube、LRU、退出释放 |
| `t148_tacz_stress.mjs` | **16/16** | 双端 42 枪两轮快速切换、100 次并发枪声、后台 AudioContext 恢复、WebGL 丢失/恢复、四次反复进退战斗 |
| `t149_modern_warfare_import.mjs` | **24/24** | 真实 Modern Warfare v2.0.0 ZIP：独立 31 枪逐枪第一/第三人称/模型/贴图检查与可用 shoot 解码；官方 42 枪预载后 31/31 音源零缺失、8 个代表条目双视角与原始 shoot 实跑 |
| `t150_render_perf_comparison.mjs` | **26/26** | v94/v95 双端云港大战场同种子对照、70 帧整帧采样、加载耗时、GC 后堆与 8 次进退资源稳定性 |

- 官方逐枪原始数据：`TACZ_DESKTOP_MATRIX.json`、`TACZ_MOBILE_MATRIX.json`；可读表：`TA_CZ_COMPAT_MATRIX.md`（由 `tools/tacz/render-matrix.mjs` 从实测 JSON 生成）。
- 第三方逐枪原始数据：`TACZ_LRADD_IMPORT.json`、`TACZ_MW_IMPORT.json`、`TACZ_MW_CONVERSION.json`；压力数据：`TACZ_STRESS_REPORT.json`。
- 截图人工复核：最新官方 M4A1、第三方 ASH-12/UMP、`t149_standalone.png`（QBZ-191 真实视模）、`t149_with_official.png`（MW M4）、`t150_v94/v95_desktop/mobile.png` 均无异常遮挡/错位；ACOG 分划板或定位辅助 cube 不进入普通外观。

## Modern Warfare Gun Pack 浏览器实测（t149）

- 独立导入（仅该 ZIP）：31/31 条目通过第一人称、第三人称、真实模型/贴图/骨骼/三角面检查并注册；31 枪中 3 把有可用原始 shoot（`mw_cx9`、`mw_holger`、`mw_pkm` 中实测 3 条，全部解码），其余 28 把因包本身引用官方 `tacz` 依赖而无包内音源（265 条缺失引用如实列出，不伪造）。共享包内声音 20、共享附件 14；PCM 缓存 4 条 / 3,056,704 字节，解码失败 0。
- 预载官方 42 枪包后：31/31 条目全部取得可用音源（`zeroSoundGuns=0`），8/8 代表条目第一/第三人称与原始 shoot 实跑解码通过；共享声音 228、共享附件 14、复用官方声音引用 94、复用官方 Bedrock 动画 6；未解析声音由 265 降至 171；PCM 解码 64 条 / 21,059,492 字节，无解码失败。
- 明确不支持：`mw_cx9`、`mw_pkm` 的 2 个 glTF 动画不执行；Lua 不执行；复杂 Molang/粒子时间轴不完整；缺失引用未用占位音效冒充。

## 转换器与资源统计

### 官方默认包

- 官方仓库 commit：`b971bad7ea7d61c7b9b2b8d3a5ab28b058e9eb2a`。
- 精确映射：**76 个真实游戏配置 → 42 把不同官方模型**；同族变体共享对应型号，不用错误枪型凑数。
- 最新 42 枪 bundle：**56,743,937 字节**（约 54.11 MiB）；共享音效/附件引用避免重复 Base64。转换报告：`TACZ_OFFICIAL_CONVERSION.json`。

### LesRaisins Append Pack 1.20.1-0.3.0（ARR，仅本机）

- JAR SHA-256：`4cf60b30e843ecd92b5ff05bcfa12a89754e7ad947b6d3ea8485eb340d5f1783`。
- 实际条目：**76（lradd 29 + lrl 47）**。独立导入注册 21 个含 Bedrock clips、39 个含任意已解析声音、16 个两者兼有；其中 **37 个具有可实测的原始 shoot**，全部解码通过。
- 独立包：共享 274 个实际包内音效、14 个附件；23 个 glTF 动画明确不支持；428 个未解析声音引用完整列出，不伪造官方依赖。
- 预载官方四枪包后：共享声音 424，复用 32 个官方声音引用与 11 个 Bedrock 动画引用；未解析声音降至 396。全部 76 条目注册统计为 32 个有 clips、72 个有声音、31 个两者兼有；双视角/ shoot 实跑范围为上述 8/6 个代表条目，不写成组合环境 76 枪全跑。
- CLI `--report` 与浏览器独立导入的 **428 条缺失引用逐项一致**，包含配件 display 音效；见 `TACZ_LRADD_CONVERSION.json`。

### Modern Warfare Gun Pack v2.0.0（ARR，仅本机）

- 正式文件：CurseForge File ID **6505302**，`mw19_guns_addon_v200.zip`，**8,905,604 字节**；SHA-256 `08bdefb28cbf85002809d0436bc2168eb42bbba534959cec05f20b4286719b0f`。
- CLI 实际解析 **31/31** 个 `mw_guns` 枪械索引，共享 **20** 个包内音效与 **17** 个附件；bundle **11,485,773 字节**。
- 独立转换：23 个条目具有 Bedrock clips，3 个具有包内声音，1 个两者兼有；`mw_cx9`、`mw_holger`、`mw_pkm` 具有可实测的原始 shoot。其余官方依赖不伪算为包内资源。
- `mw_cx9`、`mw_pkm` 的 2 个 glTF 动画明确不支持；265 个未解析声音引用完整列出，详见 `TACZ_MW_CONVERSION.json`；浏览器独立/官方预载量化结果见上节与 `TACZ_MW_IMPORT.json`。

## 资源释放修复与性能对照（t150）

- 首次 t150 发现既有泄漏（v94 同样复现）：每进出大战场约 `+72 geometries / +73 textures` 线性增长。根因与修复见 `TECHNICAL_DECISIONS.md` D-013：合批后释放非共享原零件几何体、`skinGeo`/`_lodMat`/`skinMats` 标 `__shared`、`disposeMenuOperator` 先处理名牌 Sprite（`__owned` 贴图）再释放所有非共享几何体、`Actor.setWeapon` 释放旧程序化枪与枪口 Sprite、`cleanupBattle` 修正玩家网格释放顺序并清理掉落物/枪掉落/弹药箱/空投/补给箱、`buildOperatorLOD` 烘焙后释放临时枪模、`opPixelTex/opMat` 增加 LRU 上限 512。
- t150 在最终源码上 **26/26** 通过，8 次进退资源曲线（GC 后 `renderer.info.memory`）：

| 场景 | 版本 | geometries（8 次退出） | textures（8 次退出） | 加载耗时 | 70 帧帧均 / p95 | 整帧 Draw 中位 / 三角形中位 |
| --- | --- | --- | --- | ---: | ---: | --- |
| 桌面 1280×680 云港大战场 | v94 | 298→795（线性 +497） | 258→808（线性 +550） | 3479.6ms | 116.42ms / 183.3ms | 611 / 51,090 |
| 桌面 1280×680 云港大战场 | v95 | 214→212（波动 ≤8） | 236→426（后段收敛 +5~12/局） | 3242.1ms | 115.94ms / 166.7ms | 630 / 51,226 |
| 手机模拟 844×390 云港大战场 | v94 | 294→801（线性 +507） | 257→793（线性 +536） | 1934.3ms | 68.6ms / 116.6ms | 661 / 61,530 |
| 手机模拟 844×390 云港大战场 | v95 | 212→220（波动 ≤8） | 225→410（后段收敛 +7~17/局） | 1973.6ms | 67.63ms / 116.7ms | 632 / 60,362 |

- 差值口径（同机同浏览器 SwiftShader 单次采样，不据此宣称所有设备提速）：桌面加载 -237.5ms、帧均 -0.48ms、p95 -16.6ms；手机加载 +39.3ms、帧均 -0.97ms、p95 +0.1ms。主要收益是几何/纹理资源不再随进退线性累积，避免长时间多局后显存与状态膨胀。
- 原始数据与逐轮数组：`docs/RENDER_PERF_COMPARISON.json`；t150 同时断言退出后无视模/相机锚点/画布残留、主画布连接稳定、v94 对照复现线性增长。

## 音频与恢复压力

- PCM LRU：桌面 **192 MiB**、触屏 **96 MiB**；原始 OGG 字符串与解码 PCM 分开管理，按取用枪械预解码，其余事件懒解码。
- 声部优先级：玩家枪声 2、其他角色枪声 1、展示音 0；高优先级可抢占低声部，同级严格限流。手机 42 枪专项复跑中 M249 等前 8 把均实际播放，无此前展示音挤占失败。
- t148 中 100 次并发请求受到声部上限、优先级和限幅控制；桌面/手机后台恢复后 AudioContext 均为 running；WebGL 丢失与恢复计数各增加 1，视模仍唯一。
- t148 四次反复进退战斗均为“进入 1 个 TaCZ 视模、退出 0 残留”，PCM 不越界，未出现未处理脚本异常。压力中的丢弃/抢占计数是限流策略生效，不是解码失败；t150 将进退稳定性扩到 8 次并量化渲染资源曲线。

## 性能口径与未验证边界

- SwiftShader 下整包快速切枪、软件渲染和上下文恢复会产生很长帧间隔；这些数据只用于发现错误、残留与资源失控，**不作为真机 FPS 宣称**。
- 真实硬件 GPU、真实手机发热/续航/GPU 帧率及真机 30 分钟压力仍需设备验证；WebGPU 仅做能力探测，实际渲染使用 WebGL2。
- TaCZ Lua 不执行；复杂 Molang/粒子时间轴不完整；glTF 动画未支持（含 MW 的 2 个）；瞄镜折射未实现；长/重枪管为参数化 proxy；第三人称使用现有角色姿态与 TaCZ LOD，不是完整 TaCZ 第三人称动画体系。
- 公开构建默认 `TaczRuntime.active=false`，无本地资源时继续使用原程序化模型和合成音效；官方/第三方原始资源均不入库、不公开部署。

## 常规回归与发布

- 全量回归 `t102–t150`（49 项，最终源码）：**49/49 全部通过，0 失败**（`tests/logs/full_20261227_121128.log` / `.summary.txt`）。
- 阶段提交 `1c6b9e8` 的 push/PR CI 均 **success**（run `52042798921`、`52042801701`）；最终增量 `d1b8fea` 的 push/PR CI（run `52061171500`、`52061177321`）均 **success**，含静态检查/构建/核心单测/双端 smoke。
- 交付：PR #1 合并到 main（`14d013961224cc0a79e0c5e4a69d0af736fb0c05`）；注解 tag `v95`；GitHub Release `v95` 资产 `mission-action-v95.html`（2,916,133 字节）+ `mission-action-v95.sha256`；公开无资源版覆盖发布 `app_17mdm67kryn`，线上 release `7723849756849736921` **finished**；回退基线为 v94（tag `v94` / main `652f5ae` / 线上 release `7723780762999278803`）。