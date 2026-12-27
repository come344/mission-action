# 任务状态清单（TASK_STATUS）

> **v96 核心现代化（当前）**：任务书为《使命行动_v96_云电脑连续开发执行版_终审.md》；基线 `main b9cafdb`（含第 96 批骷髅更新）；唯一工作分支 `feature/v96-core-modernization`。实时进度与下一步以 [`V96_PROGRESS.md`](V96_PROGRESS.md) 为准；配套短清单 `V96_WEBGPU_TASKS.md` / `V96_SINGLEPLAYER_PRUNING.md` / `TACZ_WEAPON_ROSTER.md`。
> 下方为历史 v94 架构升级检查表（保留证据，不再代表当前分支状态）；稳定线上版本仍为第 96 批骷髅版。

## P0 审查与基线
- [x] 仓库、分支、文档、构建、测试与正式发布流程检查。
- [x] 创建 `feature/rendering-tacz-overhaul`；本地合并 v94（`86b13b1`），保留第 94 批霰弹对决与云港地面闪烁修复。
- [x] 调查 TaCZ 1.20.1 官方 index/display/data/geometry/animation/sound/attachment/state machine 格式。
- [x] 记录图形后端选择、资源许可、性能环境和降级边界。

## P1 图形 API 与共用基础
- [x] `G.RenderCore`：WebGL2 主后端、能力探测、统计、上下文丢失恢复；WebGPU 仅探测，未启用（D-001）。
- [x] 后端无关的模型/骨骼动画/事件/资源缓存接口 `G.TaczCore`，TaCZ 与现有渲染共用。
- [x] 动态分辨率、画质档位、既有 SMAA/阴影/LOD 与统计保持兼容。
- [ ] 真实硬件 GPU、真实手机发热/续航/GPU 帧率：当前云环境无法验证，不能标完成。

## P2 通用枪包兼容层与单枪闭环
- [x] 宽容 JSON、Bedrock geometry、骨骼层级/pivot/cube 旋转、逐面 UV/box UV。
- [x] Bedrock 动画采样、fade、事件音、idle/draw/fire/reload/run/walk/ADS/inspect 状态映射；Lua 不执行。
- [x] 第一人称原始模型接管与配件变化重建；第三人称 LOD、muzzle、配件语义与换枪几何释放。
- [x] 原始 OGG、空间音频、遮挡低通、声部池、限幅、后台恢复；无资源时回退程序化模型/合成音。
- [x] 六槽配件语义映射，扩容弹匣选择 `reload_*_xmag`，H 键检视，消音枪声。
- [x] 内嵌 `mag_standard/mag_extended_N/oem_stock_*` 骨骼显隐；无事件音枪械使用其原始 display 换弹/检视音，而非静默或伪造事件。
- [x] ACOG `division/division2/division_illuminated` 与普通网格分离；修复截图已人工复核，t146 双端整包断言通过。
- [x] 本地 ZIP/文件夹导入，stored/deflate；共享声音/附件池与按需音频解码。

## P3 官方默认枪包批量接入
- [x] 真实武器库精确映射 **76 个配置 → 42 把不同官方模型**；排除 TAC-50/timeless50、M200/mrad 等错误型号。
- [x] 42 枪 CLI 转换、共享池去重；全量 bundle 约 54 MiB，四枪 bundle 约 8.5 MiB，均 gitignore。
- [x] 最新源码 t146 双端 **24/24**：42/42 第一人称、42/42 第三人称 LOD/muzzle、42/42 原始 shoot 解码、分划板断言、双端矩阵更新；手机声部抢占复验通过。
- [x] 最新源码 t144 **35/35**：四枪完整配件/动画/音频/合成 ZIP 与公开回退通过；旧“恰好 4 个映射”断言已按精确同族映射修正。
- [x] 非映射武器继续使用原程序化表现；不把官方未覆盖武器写成已移植。
- [x] 公开构建不内嵌任何官方或第三方 TaCZ 资源；本地验收包仅在 `dist-local/`。

## P4 真实第三方枪包兼容
- [x] 真实 LesRaisins Append Pack 1.20.1-0.3.0 JAR 已下载、SHA-256 校验、解压并记录 ARR 许可。
- [x] CLI 通用 namespace 转换试验；浏览器原始 JAR 独立导入 **76 个条目（lradd 29 + lrl 47）**，不是合成包。
- [x] 浏览器多 namespace 索引、跨包音效/Bedrock 动画显式复用、glTF 不支持清单、共享池、战斗中导入旧视模释放。
- [x] t147 最终复跑 **24/24**：独立环境 76/76 第一/第三人称、37/37 可用 shoot 解码；官方预载环境 8/8 代表条目双视角、6/6 shoot 解码；辅助网格、LRU 与退出释放通过。
- [x] 23 个 glTF 动画明确标记不支持；缺失官方依赖不计作独立包内资源。完整 Bedrock/模型/音效兼容率以 `TACZ_LRADD_IMPORT.json` 为准。
- [x] ARR 第三方资源不提交、不公开上传、不进入线上 HTML。
- [x] Modern Warfare Gun Pack v2.0.0 真实 ZIP（File ID 6505302）已下载并校验 SHA-256；CLI **31/31** 转换，17 个附件、20 个包内共享音效，2 个 glTF 与 265 个缺失声音引用如实记录。
- [x] t149 Modern Warfare 浏览器专项 **24/24**：独立导入 31/31 条目第一/第三人称视角与模型/贴图通过，3 把具备包内 shoot 的条目全部解码通过（其余 28 把因缺官方依赖无音源、265 条缺失引用如实登记）；预载官方 42 枪后 31/31 全部有可用音源、8/8 代表条目双视角与 shoot 实跑通过；复用官方音效 94 / 动画 6，未解析声音降至 171；无解码失败与脚本异常。详见 `TACZ_MW_IMPORT.json`。

## P5 双端回归、性能与资源释放
- [x] 已有双端 1280×680 / 844×390 SwiftShader 测试体系与固定随机种子。
- [x] PCM LRU：桌面 192 MiB、触屏 96 MiB；此前整包实测未超上限，手机模拟端发生回收且解码无失败。
- [x] 最终源码常规 smoke（7 项）与 t102–t150 全量回归 **49/49 全部通过，0 失败**（`full_20261227_121128.log`；smoke 7 项全部包含在全量内通过）。
- [x] t148 双端 **16/16**：42 枪两轮快速切换、100 次并发枪声、后台 AudioContext 恢复、WebGL 丢失/恢复、四次反复进退战斗；视模唯一、PCM 不越界、无未处理异常。
- [x] t150 v94→v95 双端云港大战场性能对照与 **8 次**进退资源稳定性 **26/26**。发现并修复既有资源泄漏（合批原零件/瞄镜透明片/阴影片/名牌贴图/换枪旧枪/掉落物/空投/角色像素材质 LRU）：桌面 v94 几何 298→795、纹理 258→808 线性增长；v95 几何 214→212（波动 ≤8）、纹理 236→426 后收敛；手机 v94 294→801 / 257→793，v95 212→220 / 225→410。加载与帧均同量级，SwiftShader 单次采样不作真机提速宣称。数据见 `RENDER_PERF_COMPARISON.json`。
- [x] 最新官方与第三方双端/实跑截图人工复核；性能数据以 SwiftShader 报告为限，不冒充真机结果。
- [ ] 真实硬件 30 分钟压力：当前环境不具备验证条件，保留为明确的设备验证项，不阻塞软件验收结论但也不伪报完成。

## 最终工程与发布
- [x] 同步全部任务文档、测试矩阵、版本号和 CHANGELOG（v95 公开构建 2,916,133 字节，SHA-256 `2f9ec801c01e1b236603c39e1e89d4b0e5be9265000993d867823dec2178ac90`）。
- [x] 阶段提交 `1c6b9e8` 已推送 `feature/rendering-tacz-overhaul`，PR #1 已更新；push/PR 两条 CI（`52042798921` / `52042801701`）均 **success**，含静态、构建、核心单测与双端 smoke。
- [x] Modern Warfare 实测、最终全量报告和文档形成最终增量提交 `d1b8fea` 并推送；最终增量 push `52061171500` / PR `52061177321` 两条 CI 均 **success**。
- [x] CI 通过后 PR #1 已合并 main（合并提交 `14d0139`），创建并推送注解 tag `v95`，GitHub Release v95 已创建并附加 `mission-action-v95.html`（2,916,133 字节）+ `mission-action-v95.sha256`。
- [x] 重新读取 html skill 后，使用 `scripts/deploy.sh` 将**无第三方资源**公开构建覆盖发布到 `app_17mdm67kryn`，线上 release `7723849756849736921` 状态 **finished**。
- [x] 最终仅交付最新 online_url（经 present_files）与简洁验收摘要，不交付本地 ARR/CC 资源包；线上链接未再做浏览器访问检查。

## 阻塞与边界
- 官方资源 CC BY-NC-ND 4.0、LesRaisins/Modern Warfare 为 ARR；公开仓库和公开 HTML 均不得携带这些资源。
- 当前环境为 Linux headless Chromium + SwiftShader；真实硬件 GPU/手机性能、发热和续航没有证据。
- TaCZ Lua 不执行；复杂 Molang/粒子时间轴不完整；glTF 动画未支持；瞄镜折射未实现；长/重枪管为明确 proxy；第三人称使用现有角色姿态和 TaCZ LOD，而非完整 TaCZ 第三人称动画系统。
