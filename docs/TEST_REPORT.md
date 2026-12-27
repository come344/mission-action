# 测试与性能报告（TEST_REPORT）

## v95 渲染与 TaCZ 统一升级（2026-12-27）

- 分支：`feature/rendering-tacz-overhaul`，基于 v94；公开线上基线仍为 v94，直到本分支完成 CI、合并和发布。
- 环境：云主机 Linux、Chromium headless、SwiftShader；桌面 **1280×680**、手机模拟 **844×390**，固定随机种子。以下结果不冒充真实硬件 GPU、真机帧率、发热或续航证据。
- 公开构建：`使命行动.html` **2,912,166 字节**；SHA-256 `df5d9a138838f268da3dd99d42ff66fb96e036c92535307015247554873d4984`。不包含官方/第三方 TaCZ 原始资源。
- 本地四枪验收包：`dist-local/tacz-acceptance.html` **11,854,285 字节**；42 枪整包验收 HTML **59,655,928 字节**；二者均 gitignore，不公开发布。
- 静态与核心：`scripts/check.sh` 通过；`tests/tacz/tacz_core.test.mjs` **5/5**（宽容 JSON、几何归一、动画/事件、校验、CLI 合成包）。

## 专项结果

| 专项 | 结果 | 实际覆盖 |
| --- | ---: | --- |
| `t144_batch93.mjs` | **35/35** | 公开零资源回退、合成 ZIP 导入；四枪双端模型、动画、事件音、第一/第三人称、配件与释放 |
| `t146_tacz_expansion.mjs` | **24/24** | 双端各 42/42 元数据、第一/第三人称、LOD/muzzle、原始 shoot 解码；前 8 把实际播放；六槽配件、xmag、H 检视、消音、ACOG 分划、PCM LRU |
| `t147_lradd_import.mjs` | **24/24** | 真实 LesRaisins JAR 独立 76/76 双视角、37/37 可用 shoot 解码；官方预载 8/8 代表条目双视角、6/6 shoot；跨 namespace、辅助 cube、LRU、退出释放 |
| `t148_tacz_stress.mjs` | **16/16** | 双端 42 枪两轮快速切换、100 次并发枪声、后台 AudioContext 恢复、WebGL 丢失/恢复、四次反复进退战斗 |

- 官方逐枪原始数据：`TACZ_DESKTOP_MATRIX.json`、`TACZ_MOBILE_MATRIX.json`；可读表：`TA_CZ_COMPAT_MATRIX.md`。
- 第三方逐枪原始数据：`TACZ_LRADD_IMPORT.json`；压力数据：`TACZ_STRESS_REPORT.json`。
- 最新官方 M4A1、第三方 ASH-12/UMP 截图已人工复核：无 ACOG 分划板或定位辅助块遮挡，枪体、配件与挂点保留。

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

## 音频与恢复压力

- PCM LRU：桌面 **192 MiB**、触屏 **96 MiB**；原始 OGG 字符串与解码 PCM 分开管理，按取用枪械预解码，其余事件懒解码。
- 声部优先级：玩家枪声 2、其他角色枪声 1、展示音 0；高优先级可抢占低声部，同级严格限流。手机 42 枪专项复跑中 M249 等前 8 把均实际播放，无此前展示音挤占失败。
- t148 中 100 次并发请求受到声部上限、优先级和限幅控制；桌面/手机后台恢复后 AudioContext 均为 running；WebGL 丢失与恢复计数各增加 1，视模仍唯一。
- 四次反复进退战斗均为“进入 1 个 TaCZ 视模、退出 0 残留”，PCM 不越界，未出现未处理脚本异常。压力中的丢弃/抢占计数是限流策略生效，不是解码失败。

## 性能口径与未验证边界

- SwiftShader 下整包快速切枪、软件渲染和上下文恢复会产生很长帧间隔；这些数据只用于发现错误、残留与资源失控，**不作为真机 FPS 宣称**。
- 真实硬件 GPU、真实手机发热/续航/GPU 帧率及真机 30 分钟压力仍需设备验证。
- TaCZ Lua 不执行；复杂 Molang/粒子时间轴不完整；glTF 动画未支持；瞄镜折射未实现；长/重枪管为参数化 proxy；第三人称使用现有角色姿态与 TaCZ LOD，不是完整 TaCZ 第三人称动画体系。
- 公开构建默认 `TaczRuntime.active=false`，无本地资源时继续使用原程序化模型和合成音效。

## 常规回归与发布

- `t102–t148` 全量回归：执行中，最终结果以本文件更新和 `tests/logs/full_*.summary.txt` 为准。
- CI、PR 合并、GitHub tag/Release 与线上 release：待全量回归通过后执行；未完成前不标记发布成功。
