# V96 WebGPU 短清单（M0）

> 目标：以 M1 的真实 TaCZ 枪、Bot 与地图片段做最小真实 WebGPU 验证；不阻塞四枪可玩版本，不宣称全游戏已切到 WebGPU。

## 1. 当前 WebGL 专属入口

| 位置 | 现状 | v96 处理 |
| --- | --- | --- |
| `src/vendor/three.min.js` | Three.js r157 全局 UMD 构建，只有 `WebGLRenderer` | M5 评估官方 WebGPURenderer 构建/轻量 ESM 单文件 bundle；保留 WebGL 后端 |
| `src/g8_render.js` `createRenderer/attach/frame/stats` | 只创建 `THREE.WebGLRenderer`；`probeWebGPU` 仅请求 adapter | 增加 `webgl/webgpu` 选择、状态、失败回退、device lost 与重建 |
| `src/g4_game.js` `Game.init` / `initPostFx` | 直接持有 `fxTarget/fxEdgeTarget/fxEdgeMat`（自定义 SMAA GLSL 后处理、`WebGLRenderTarget`） | WebGPU 路径先使用内置/简化抗锯齿，特殊后处理保留在 WebGL 后端 |
| `src/g3_actors.js` `buildOperatorLOD` / 角色材质 | `ShaderMaterial`（`pMat` 等）与合并 BufferGeometry | 普通不透明 Mesh/材质优先迁移；自定义 Shader 留待兼容层 |
| `src/g2_world.js` 地图/天空/水/粒子 | 静态几何、Sprite、2D 云贴图、`CanvasTexture` | 静态几何/贴图先迁移；透明云/粒子/水面按优先级后移 |
| 枪械 | `src/g8_tacz.js` `makeFirstPerson/updateFirstPerson/buildActorGun` 已与具体 renderer 解耦，使用普通 Three 对象 | 作为 WebGPU 首要验证资产，不重写动画状态机 |

## 2. WebGPU 最小真实验证场景（必须实际执行）

- 链路：`navigator.gpu.requestAdapter()` → `requestDevice()` → canvas `getContext('webgpu')` → `GPUCanvasContext.configure()` → render pass → command buffer → depth texture/buffer → `device.lost` 监听。
- 场景必须包含：一把真实 TaCZ 枪（模型+贴图+骨骼姿态）、一个 Bot 角色、一段地图静态几何、透视相机、基础灯光、屏幕输出。
- 不能只画立方体；不得用 SwiftShader 结果宣称真实 GPU 性能。
- 记录：adapter/device 信息、后端、首帧耗时、CPU 帧时间 P50/P95/P99、Draw/Triangles、纹理/RT 数、稳定性、device lost 恢复。

## 3. 迁移优先级（M5）

1. 静态地图几何与基础灯光。
2. TaCZ 枪模型、骨骼姿态与角色贴图。
3. Bot 不透明材质。
4. 透明物体、枪口火光、粒子、天空、水、镜片。
5. SMAA/后处理特殊 Shader（允许保留 WebGL 路径，不阻塞 WebGPU 可选接入）。

## 4. 验收边界

- `RenderCore` 记录当前后端并支持失败自动回退到 WebGL；切后端必须销毁旧 renderer/context 后重建画布。
- 游戏默认优先保持稳定 WebGL 可玩；WebGPU 作为可选后端，仅在真实设备/浏览器验证通过后开放自动选择。
- 输出明确的“已迁移/未迁移”清单与同场景对照数据，不把原型写成全引擎切换完成。