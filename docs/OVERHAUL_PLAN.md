# 渲染架构与 TaCZ 枪械系统升级计划（Overhaul Plan）

> 任务书：用户附件《游戏架构与TaCZ全面升级任务.md》（2026-12-27）。
> 稳定基线：`v94`（main `652f5ae`，线上 release `7723780762999278803`）；开发分支已本地合并 v94（`86b13b1`）。
> 开发分支：`feature/rendering-tacz-overhaul`。上下文丢失时先读本文件与 [`TASK_STATUS.md`](TASK_STATUS.md)、[`TECHNICAL_DECISIONS.md`](TECHNICAL_DECISIONS.md)。

## 0. 范围与原则
- 保留现有全部玩法/平衡/模式/地图/账号/存档/云同步/移动端操作与像素风表现；不改武器伤害、射速、弹药、后坐力等游戏逻辑数值。
- 图形升级与 TaCZ 移植统一架构：P1 先建立**后端无关资源/模型/骨骼动画/事件/音频/第一人称渲染/配件接口**，P2/P3 直接复用，不做一次性临时方案。
- 公开仓库不存放/上传 TaCZ 原始或转换后的第三方资源（TaCZ 资源许可 CC BY-NC-ND 4.0）；资源通过官方来源本地下载 + 本地导入/离线打包（`.tacz-cache/`、`dist-local/` 均已 gitignore）。
- 每阶段有验证证据，不把未验证项标为完成。

## 0.1 当前实施快照（2026-12-27）
- 官方精确映射 **76 配置 / 42 不同模型**；t144 **35/35**、t146 双端 **24/24** 已通过，P2/P3 软件验收完成。
- 真实 LesRaisins JAR **76 条目（lradd 29 + lrl 47）**；t147 **24/24** 通过。独立环境逐枪 76/76 双视角与 37/37 shoot；组合环境只宣称 8 个代表条目双视角、6 个 shoot 实测。
- ACOG 分划与第三方定位 cube 已修复并人工复核；t148 双端 **16/16** 通过快速切枪、音频并发、后台/WebGL 恢复和反复进退。
- CLI `--report` 与浏览器缺失音效清单已统一；官方/第三方转换报告、双端逐枪矩阵、第三方报告和压力报告均已生成。
- Modern Warfare Gun Pack v2.0.0 真实 ZIP 已下载并校验；CLI **31/31** 转换完成，t149 浏览器专项 **24/24**：独立 31/31 条目第一/第三人称与模型/贴图通过，3 把包内可用 shoot 全解码（其余 28 把缺官方依赖、265 条缺失引用如实登记）；预载官方 42 枪后 31/31 全部有音源、8/8 代表条目双视角与 shoot 实跑通过，复用官方音效 94 / 动画 6，未解析声音降至 171。
- 已从 v94 tag 独立构建性能基线，t150 **26/26**：双端云港大战场 70 帧整帧采样、加载耗时、GC 后堆与 **8 次**进退资源稳定性。发现并修复既有资源泄漏（D-013）：桌面 v94 几何 298→795 / 纹理 258→808 线性增长，v95 几何 214→212（波动 ≤8）/ 纹理 236→426 收敛；手机 v94 294→801 / 257→793，v95 212→220 / 225→410。数据见 `RENDER_PERF_COMPARISON.json`。
- 最终源码全量回归 **t102–t150 49/49 全部通过（0 失败）**（`tests/logs/full_20261227_121128.log`），含 t144/t146/t147/t148/t149/t150；公开构建 **2,916,133 字节**，SHA-256 `2f9ec801c01e1b236603c39e1e89d4b0e5be9265000993d867823dec2178ac90`（零 TaCZ/第三方资源）。阶段提交 `1c6b9e8` + 最终增量 `d1b8fea` 已推送 PR #1，最终增量 push/PR CI（`52061171500` / `52061177321`）均 success；PR #1 已合并 main（`14d0139`），`v95` 注解 tag 与 GitHub Release（`mission-action-v95.html` + `.sha256`）已创建，公开无资源版已覆盖发布 `app_17mdm67kryn`（release `7723849756849736921` finished）。发布后文档记录见 `docs/HANDOFF.md` §4 第 95 批与 `docs/RELEASES.md`。

## 1. P0 审查结论（基线）
- 引擎：Three.js r157 经典全局构建 `src/vendor/three.min.js`（648KB，内联进单文件 HTML），渲染器 `THREE.WebGLRenderer`（WebGL2/WebGL1），SMAA 自定义后处理 `fxTarget/fxEdgeTarget/fxEdgeMat`、阴影、天空、2D 云、Sprite 粒子、程序化低模角色/枪械/载具。
- 构建：`src/build.py` 按 `src/build.manifest.json` 拼接 6 组脚本 + 3 个 vendor → 单文件 `使命行动.html`（v92 2,813,871 字节）。
- 自动化：`tests/lib/cdp.mjs` 自研 CDP + 固定随机种子；当前 49 个活跃回归（t102–t150）、smoke 7 项、GitHub Actions（check-and-build + smoke）。本地 TaCZ 专项需要忽略目录内的真实资源，公开 CI 不运行这些资源段。
- 基准性能/兼容性见 [`TEST_REPORT.md`](TEST_REPORT.md)。
- 枪械表现：程序化 `buildGun()`（盒体/圆柱） + `buildViewmodel()` + `syncViewmodel()` 程序化摆动/后坐/换弹动画 + `sfx()` WebAudio 合成音效；第三人称角色 `buildOperator()`/`setWeapon()` 调用 `buildGun()`。→ P3 以 TaCZ 导入模型/动画/音效做覆盖层，保留逻辑与回退。

## 2. P1 图形 API 与共用基础
- 后端策略：见 `TECHNICAL_DECISIONS.md` D-001（WebGL2 主后端 + WebGPU 能力探测/接口预留；不要求浏览器 flag；记录实测依据）。新增 `src/g8_render.js`（`G.RenderCore`）：能力探测、后端抽象、画质档位、动态内部渲染分辨率（HUD 独立 DOM 保持全分辨率）、静态合批/实例化/LOD/视锥诊断、帧时间采样、上下文丢失恢复友好处理。
- 共用基础（供 TaCZ 直接调用）：`G.TaczCore`（资源/几何/骨骼/动画/事件/状态机/缓存）+ `G.TaczAudio`（WebAudio 空间/池/遮挡/滤波/压缩限幅）+ 第一人称独立视模层（camera 子节点，深度隔离） + 第三人称 LOD 挂点。接口细节见 `ARCHITECTURE.md` 新章节。

## 3. P2 通用枪包兼容层与单枪闭环
- 资源格式：TaCZ 1.20.1 枪包：`data/<ns>/index/guns/*.json`、`data/<ns>/data/guns/*_data.json`、`assets/<ns>/display/guns/*_display.json`、`geo_models/*.json`（Bedrock geometry 1.12/1.16）、`animations/*.animation.json`（Bedrock 1.8.0）、`tacz_sounds/**/*.ogg`、`textures/**/*.png`、`scripts/*.lua`。
- 路线：**原始 JSON 运行时解析 + 离线可选缓存混合**。浏览器直接解析枪包/离线 bundle；Node CLI `tools/tacz/build-bundle.mjs` 生成压缩 bundle（本地测试/离线包，不提交）。解析器宽容 JSON（//、/* */、尾逗号）并保留错误报告；Lua 不执行，统一声明式状态机 + 动画名映射。
- 单枪闭环（m4a1）→ 批量官方默认包 → 第三方包验证（许可证允许的本地导入）。

## 4. P3 官方默认枪包 + 音频
- 批量接入映射到本游戏已有武器的 TaCZ 模型（第一人称高模/第三人称 LOD）、动画（idle/walk/sprint/fire/reload_tactical/reload_empty/draw/put_away/inspect/ADS）、配件节点（scope/muzzle/grip/stock/laser）、原始 OGG 音效与动画事件、空仓/换弹/拉栓/切枪/检视；命中/伤害/射速仍由原游戏管理。

## 5. P4 第三方兼容
- 验证代表第三方枪包（本地缓存、不入库/不公开上传）：记录 URL、许可证、通过率、不支持特性。

## 6. P5 性能与验收
- PC/手机双端、动态分辨率、移动端画质、DrawCall/三角面/内存/加载/音频并发测试，设备丢失/后台恢复；记录改造前后对比与未验证设备。

## 7. 交付
- 文档/测试/转换脚本/运行时齐全；GitHub 分支分阶段提交、PR、CI；不公开未授权资源；按权限合并/发布或保留可合并 PR。
