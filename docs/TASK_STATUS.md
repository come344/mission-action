# 任务状态清单（TASK_STATUS）

> 每阶段完成后更新；勾选项必须有测试/提交证据。基线：v92（main `07c64ad`）；开发分支：`feature/rendering-tacz-overhaul`。
> 最近同步：2026-12-27（第 93 批 overhaul 第一轮实现，见 `docs/HANDOFF.md` §3、`docs/TEST_REPORT.md`、`docs/TA_CZ_COMPAT_MATRIX.md`）。

## P0 审查与基线
- [x] 仓库/分支/文档/构建/测试基线检查（v92 42/42 全量、7/7 冒烟；产物 2,813,871 字节）
- [x] 创建 `feature/rendering-tacz-overhaul` 分支与基线文档（commit `14ae103`）
- [x] 官方 TaCZ 1.20.1 源码格式调查（gun/display/data/geo/anim/sound/attachment/state machine）
- [x] 基线性能/兼容性采集（见 TEST_REPORT.md）

## P1 图形 API 与共用基础
- [x] `G.RenderCore` 能力探测/WebGL2 后端/上下文丢失恢复/统一统计（`src/g8_render.js`，接入 Game.init/loop；draw/tri 统计为整帧累计）
- [x] 动态内部渲染分辨率沿用既有 Game.applyDpr/_perf（RenderCore 统一读取上报）；已记录 D-001 不迁移 WebGPURenderer 的依据，`navigator.gpu` 仅探测上报
- [x] 共用模型/骨骼动画/事件/资源缓存接口（`G.TaczCore`，供 P2 复用）
- [x] P1 回归与性能对比（t144 公开构建 RenderCore 项；TEST_REPORT 记录 SwiftShader 数据）
- [ ] 真实硬件 GPU 上的前后性能/帧率对比与长时间压力（当前环境无 GPU，明确未验证）

## P2 通用枪包兼容层与单枪闭环
- [x] 宽容 JSON 解析（//、/* */、尾逗号、字符串保护）、错误报告 `{ok,value,error}`
- [x] Bedrock geometry → Three.js（1/16 单位、骨骼层级、pivot、cube 旋转与 TaCZ Y-up 等价变换、逐面 UV/box UV）
- [x] Bedrock 动画采样/线性插值/fade 混合/事件触发/声明式 FSM（idle/draw/shoot/reload_tactical/reload_empty；Lua 不执行）
- [x] 第一人称独立视模层（相机挂点、ADS/冲刺/打针/翻墙/贴墙收枪叠加，高倍镜开镜隐藏）；原程序化枪模保留兜底并隐藏
- [x] 第三人称 LOD 挂枪（buildOperator / Actor.setWeapon 优先 TaCZ，保留 muzzle 挂点与原 flash sprite）
- [x] 原始音效与动画事件音画同步（`G.TaczAudio`：OGG decode 缓存、shoot/shoot_3p 样本、距离衰减/低通/左右声像/26ms 节流/声部池/压缩限幅；未映射回退 `sfx()`）
- [x] 配件节点（scope_acog_ta31 / scope_standard_8x / sight_rmr_dot 挂到 scope_pos；muzzle/grip/stock/laser/extended_mag 数据已收集，游戏侧视觉挂载待扩展）
- [x] m4a1 单枪闭环：桌面+手机实跑（81 骨骼/9490 三角形/36 clips/原始 OGG 24 缓冲；draw→static_idle、reload_empty 动画+3 事件音、acog 附加、第三人称 LOD、退出释放；截图 `tests/screenshots/t144_batch93_*.png`）
- [x] 本地 ZIP 导入（零依赖 EOCD/中央目录解析，store/deflate）→ 合成标准包 `demo_carbine` 导入并注册/挂枪（t144）

## P3 官方默认枪包批量 + 音效
- [x] CLI `tools/tacz/build-bundle.mjs` 批量生成 bundle：官方 70 把中映射游戏武器 **30 把**（默认包 42.9%），30/30 `validateGun` 通过，0 警告（`docs/TA_CZ_COMPAT_MATRIX.md`，69.3 MiB 本地全量 bundle）
- [x] 4 把代表枪（m4a1/ak47/glock_17/ai_awp）在双端本地 bundle 实跑替换旧表现：模型/动画/换弹/音效/切枪/配件/第三人称（t144 35/0）
- [x] 原始 OGG、动画事件音画同步、距离低通/声像/声部池/限幅（4 枪 95 个样本解码 0 失败；t144 实跑）
- [ ] 其余 26 把映射枪逐把浏览器实跑与截图（已过元数据校验，未逐把进浏览器验收）
- [ ] 全部非映射游戏武器（289−30=259 把）需扩展别名/第三方枪包或保留程序化表现（当前公开构建全部保留程序化表现）
- [ ] 5 把枪（uzi/mk14/aa12/rpg7/ump45）动画事件表为空 → 事件音需补映射或合成兜底；xmag 扩容换弹动画/枪管/弹夹/握把/枪托/枪口视觉附件未接线
- [x] 公开构建不内嵌任何 TaCZ 资源；本地 bundle 构建走 `--tacz-bundle` 输出 `dist-local/`，默认公开构建 ~2.9MiB 保持不变

## P4 第三方枪包兼容
- [x] 合成标准结构枪包 ZIP（store）在浏览器走完整导入/解析/注册/挂枪链路（t144）
- [ ] **未完成**：真实第三方 CC 许可枪包（CurseForge/GitHub 开源包）实际下载导入与兼容率统计；当前只有官方默认包 30 把 + 合成包证据，不把合成包当第三方实测

## P5 性能、跨平台与验收
- [x] 桌面 1280×680 + 手机 844×390 SwiftShader 双端实跑（公开构建回退 + 本地 4 枪 bundle：t144 35/0；t144 截图）
- [x] 退出战斗释放第一人称视模（camera 无 tacz_fp_anchor 残留），模型构建缓存/单帧统计；本地 bundle 启动无脚本报错
- [x] 文档/测试/资源完整性：`tests/tacz/tacz_core.test.mjs` 5/5；`t144` 35/0；`check.sh` 通过；兼容矩阵/决策/资源来源/交接/CHANGELOG/RELEASES 已更新
- [x] GitHub：overhaul 源码/测试/工具/文档提交到 `feature/rendering-tacz-overhaul` 并推送，创建 PR（见 HANDOFF 最新提交与 PR）
- [ ] **未完成**：真实手机 GPU/桌面 GPU 性能对比、30 分钟以上长时间压力/内存曲线、WebGPU 启用（不启用，仅记录依据）、公开部署（任务约束不公开部署第三方资源；是否部署无 bundle 公开版待 PR 合并后按常规流程处理）

## 阻塞与说明
- 公开仓库不存放 TaCZ 资源（CC BY-NC-ND 4.0）；真实官方资源测试在本地 `~/.cache/tacz/TACZ` + `.tacz-cache/bundles/` 执行并记录 commit 与结果；CI 无本地资源时 t144 跳过真资源段（保留合成 ZIP 与公开回退段），本地验收 35/0 含全部真资源段。
- 当前环境为云端 Linux + Chromium headless SwiftShader（无硬件 GPU）；真实设备性能/发热/续航未验证，不标记完成。
