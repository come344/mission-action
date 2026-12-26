# 技术决策记录（Technical Decisions）

## D-001 图形 API 与后端选择（P1）
- 现状：Three.js r157 经典全局包 + WebGLRenderer + 自定义 SMAA/天空/Sprite/程序化材质，单文件内联构建。
- 评估：
  1) 迁移到 Three.js WebGPURenderer（r157 `three.webgpu.js` + TSL）需模块化打包、重写所有 raw ShaderMaterial（SMAA 两个 pass、天空、水、镜片、点精灵）、重做后处理 RenderTarget、全部内置光照/材质节点；包体增加约 1.2–2MB，且现有 42 个双端回归与单文件构建链路需整体改写。
  2) 测试环境无 GPU（SwiftShader headless），WebGPU 默认不可用，无法稳定在 CI/手机 WebView 上验证；要求玩家改 chrome flag 违反任务约束。
  3) 实际瓶颈主要在 DrawCall/角色数量/动态分辨率与后处理，而非 WebGL2 API 本身；先做可测量的后端抽象与优化，比一次性换 API 收益更确定。
- 决策：保留 WebGL2（`WebGLRenderer` 明确要求 WebGL2 上下文并记录能力）作为成熟主后端；新增 `G.RenderCore` 后端抽象/能力探测（`navigator.gpu` 仅做能力上报与未来后端挂点，不启用实验性渲染）；动态内部渲染分辨率、画质分级、静态合批/实例化/剔除诊断、上下文丢失恢复。所有 TaCZ 资源/动画/音频/第一人称层均不依赖具体后端，未来可无缝接入 WebGPURenderer。
- 后果：兼容所有现有浏览器/手机 WebView；文档如实标注「WebGPU 未启用及依据」，不把能力探测冒充 WebGPU 渲染。

## D-002 TaCZ 资源获取与再分发
- 官方仓库 `MCModderAnchor/TACZ` 1.20.1（commit `b971bad7ea7d61c7b9b2b8d3a5ab28b058e9eb2a`），代码 GPL-3.0，资源 **CC BY-NC-ND 4.0**（readme 明确）。
- 决策：公开 GitHub 仓库与公开线上构建**不提交/不内嵌** TaCZ 原始或改编资源；源下载到本机 `.tacz-cache/`（gitignore），提供可重复的本地导入（浏览器 ZIP/文件夹导入）与离线打包（`scripts/build.sh --tacz-bundle ...` → `dist-local/`）。转换/解析/运行时代码为本项目独立编写，不含 TaCZ 代码拷贝。

## D-003 枪包解析与转换路线
- 选项 A 原 JSON 直接运行时解析；B 离线 glTF/GLB；C 混合（运行时解析原格式 + 可选离线 bundle 缓存）。
- 决策：C。运行时直接解析 TaCZ 官方格式（Bedrock geometry / animation / display / data / OGG/PNG），同时提供 Node CLI 生成离线 bundle（规范化 JSON + base64 资源）用于本地构建与测试；避免 glTF 转换丢失骨骼/动画事件/配件节点。宽容 JSON 解析 + 警告/错误报告。
- 坐标：Minecraft geometry 1/16 方块单位 → Three.js ×0.0625；Y 向上，枪口 -Z；第一人称通用锚点按模型包围盒/骨骼 `muzzle_pos`/`scope_pos` 自动归一，逐枪不硬编码。
- 动画：Bedrock 1.8.0 关键帧（数组/时间映射/pre-post）线性插值；`sound_effects` 时间线转动画事件；Lua 不执行，统一 FSM 映射 `idle/draw/fire/reload_tactical/reload_empty/inspect/put_away/ADS/sprint`，缺少动画时回退通用程序化动作并记录兼容报告。
- 平衡：游戏逻辑（伤害/射速/弹药/后坐力）仍用现有 WEAPONS 数据，TaCZ 只覆盖表现（模型/动画/音效/配件/瞄具）。

## D-004 音频架构
- 在现有 WebAudio 合成器之上新增 `G.TaczAudio`：原始 OGG 解码缓存、first-person vs 3rd-person 样本切换、PannerNode（HRTF 不可用时自动 equalpower）/距离低通/遮挡衰减/传播延迟、并发声部池与优先级、动态压缩/限幅（DynamicsCompressorNode）避免削波、后台/恢复处理；缺失样本回退现有 `sfx()` 合成音色。

## D-005 第三人称与移动端性能
- 第一人称：完整网格 + 原始动画（60Hz 视模）；第三人称/敌方：优先 LOD 模型、序列帧或低频动画更新（15–20Hz），共享几何/贴图缓存，按需懒加载；手机端默认关闭高模或降级 LOD，动态分辨率守护帧率。
