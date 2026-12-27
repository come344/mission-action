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

---

## 5. M5 实施记录与对照（2026-12-27，已完成）

### 5.1 方案与边界

- **主游戏保持稳定 WebGL2**：`src/vendor/three.min.js`（r157 经典 WebGLRenderer）+ 既有 SMAA 后处理/自定义 Shader 不改动；公开 `使命行动.html` 不内嵌 three r180、WebGPU 运行时或任何 TaCZ 资源。
- **独立 WebGPU 最小真实原型**：`src/webgpu_proto/entry.js` + `src/webgpu_proto/index.template.html`；`scripts/build_webgpu_proto.mjs`（`npm run build:webgpu-proto`）读取 `.tacz-cache/bundles/v96-selected.bundle.json` 的 m4a1 子集，esbuild 打包 `three@0.180.0` 的 `three/webgpu` 官方 `WebGPURenderer` + 复用 `src/g8_tacz_core.js` 源码，输出 `dist-local/mission-action-webgpu-proto.html`（约 1.77MB，不入库）。
- **为何锁定 r180**：曾实测 r157 实验 `WebGPURenderer`：需手动注册材质，且在 SwiftShader 下 Lambert/Standard 光照全黑、`alphaTest>0` 报 discard 错误、Nearest 各向异性采样报校验错误；因此主游戏不升 r157 渲染器，原型直接用官方 r180 `three/webgpu`（同时提供 `forceWebGL:true` 同场景 WebGL2 对照，让两端共用同一场景/材质体系）。
- **原型内容**：真实 TaCZ 官方 m4a1（81 骨骼 / 37 网格 / 9,466 三角 / 128×128 贴图 / `idle` 姿态；前景展示 + Bot 持枪）、程序化 Bot 士兵（迷彩 CanvasTexture/战术背心/头盔/护目镜/三点红灯）、按 `layDesert` 重建的沙漠小镇 16×14×6.5 最小静态片段（墙体/门洞/木箱/沙袋/水塔/棕榈）、透视相机、Hemisphere + Directional + fill 灯光、ACESFilmic 色调映射。场景总计 145 网格 / 21,330 三角 / 43 材质 / 6 纹理。

### 5.2 真实 WebGPU 调用链（原型代码/产物）

| 要求 | 实际实现 |
| --- | --- |
| `navigator.gpu.requestAdapter()` | `entry.js` `initBackend('webgpu')` 显式调用并校验非 null，记录 adapter vendor/architecture/device/description |
| `requestDevice()` | `const gpuDevice = await adapter.requestDevice()` 显式调用并传入 `new WebGPURenderer({ canvas, device: gpuDevice, ... })`；状态 `deviceRequested` / `sameDeviceAsRequested` 可验证渲染器使用同一 device |
| `getContext('webgpu')` / `GPUCanvasContext.configure()` | 由 Three r180 `WebGPUBackend` 实际执行（产物内可见 `getContext("webgpu")` 与 `configure({device: ...})`） |
| render pass / command buffer / depth | 由 Three r180 WebGPUBackend 每帧提交（`renderAsync` 驱动真实场景）；原型每帧 `renderAsync(scene, camera)` + 动画骨骼姿态更新 |
| `device.lost` | 监听 `dev.lost.then(...)`（状态 `deviceLostHooked=true`）；另有 `uncapturederror` 收集到 `gpuErrors` |
| WebGL2 对照 | 同一 r180 `WebGPURenderer({ forceWebGL: true })` 渲染完全相同场景（`?backend=webgl` 或页面按钮） |

### 5.3 同场景对照数据（自动化：无头 Chromium 146 + SwiftShader，`tests/logs/v96_m5_t156.log`）

| 指标 | WebGL2（forceWebGL 对照） | WebGPU 实验后端 |
| --- | ---: | ---: |
| 后端 | `WebGLBackend (forceWebGL)` / Three r180 | `WebGPUBackend` / Three r180 |
| 初始化耗时（本次启动采样） | 128.9 ms | 61.3 ms |
| CPU 帧时间 avg / P50 / P95 / P99 | 4.5 / 20.4 / 24.7 ms（另一次基准 avg 8.04 / P50 6.1 / P95 20.8 / P99 22.8） | 10.6 / 18.3 / 18.3 ms（另一次基准 avg 9.63 / P50 9.9 / P95 20.0 / P99 21.8） |
| GPU 队列等待 P50（`queue.onSubmittedWorkDone`） | 不适用（null） | 约 3.97 s（SwiftShader CPU 软件光栅；仅证明计时链路可用） |
| DrawCalls（一帧采样） | 74（另一次基准 102） | 96（另一次基准 342，按 pass 计入） |
| Scene Triangles（场景几何） | 21,330 | 21,330 |
| 纹理 / 几何体 / 材质 | 6 / 86 / 43 | 6 / 86 / 43 |
| 适配器 | —（WebGL2） | google / swiftshader（`--use-vulkan=swiftshader`，无头软件实现） |
| 截图 | `tests/screenshots/v96_m5_proto_webgl.png`（非黑、光照/贴图正常） | `tests/screenshots/v96_m5_proto_webgpu.png`（非黑、与 WebGL2 平均色接近） |

> **重要**：上表为无头 SwiftShader 软件渲染自动化回归数据（每帧约 4s GPU 队列等待），只用于证明真实 WebGPU 调用链、渲染输出与 benchmark 统计可用，**绝不代表真实 GPU 性能**。真实硬件（桌面独显/核显 + 手机 WebGPU 浏览器）的初始化时间/CPU 帧时间分布/画质/长时间稳定性对照待实机验证，结果不得用 SwiftShader 数据替代。

### 5.4 失败回退与 device lost 恢复

- **device lost**：监听 `dev.lost.then(...)` → `handleDeviceLost()` 销毁旧 WebGPU renderer/context、清空 `#protoCanvasWrap` 并新建 canvas、切回 WebGL2（`backend='webgl-fallback'`、保留 `lostInfo`/`fallbackReason`）、场景继续渲染。无头 SwiftShader 下实测 `device.destroy()` 不会在 1.5s 内触发 `GPUDevice.lost`；因此 `simulateDeviceLost()` 调用 `destroy()` 后等待 450ms，如仍未回调则手动进入同一 `handleDeviceLost()` 恢复路径（测试验证新 canvas 节点、帧推进、截图非黑 `v96_m5_proto_after_lost.png`）。真实设备上的 `device.lost` 回调由同一监听触发。
- **初始化失败**：`requestAdapter()` 返回 null 或无 `navigator.gpu` 时 `setBackend('webgpu')` 自动回退 WebGL2、重建画布并保持 ready（测试通过 `requestAdapter=null` 验证，截图 `v96_m5_proto_fallback.png`）。

### 5.5 `G.RenderCore` 可选后端（`src/g8_render.js` v1.1.0）

- **默认**：`preferredBackend='webgl'`，主游戏公开构建不注册 WebGPU runtime → `resolveBackend()` 返回 `webgl`，`backend='webgl2'` 不变；`stats()` 增加 `preferredBackend / activeBackend / backendKind / fallbackReason / backendState`。
- **可选 runtime 协议**：`G.RenderCore.attachWebGPURuntime({ name, create(canvas, opts) -> { renderer, device?, dispose? }, dispose?(out), onLost?(cb) })`；`setBackendPreference('webgpu')` / `switchBackend(kind)` / `handleWebGPUDeviceLost(reason)` / `rebuildRenderer(kind, reason, opts)`。
- **行为**：
  - `createRenderer(canvas, opts)` 若解析为 webgpu 且 runtime 已注册：调用 `runtime.create` → 校验 renderer → `backend='webgpu'` → 挂接 `device.lost`（或 `runtime.onLost`）；任何异常记录「WebGPU 初始化失败，已回退 WebGL2：…」并创建真实 `THREE.WebGLRenderer`，偏好回落 `webgl`。
  - 请求 webgpu 但未接入 runtime / `navigator.gpu` 不可用：`fallbackReason` 明确记录原因（如「未接入 WebGPU 运行时（主游戏保持 WebGL2 稳定后端；独立原型见 dist-local）」），实际仍创建 WebGL2。
  - `handleWebGPUDeviceLost`：销毁旧 renderer/context（`dispose`）→ 克隆属性替换父节点中的旧 canvas（新 canvas 节点）→ 重新 `createRenderer`（默认回退 WebGL2）→ 重置 `attached` 并重新 `attach(game, renderer)` → 更新 `game.canvas/game.renderer` → 记录 `backendLostCount/backendSwitchCount/lastBackendError`；测试覆盖「mock WebGPU runtime 成功 → `device.lost` resolve → 销毁 → 新 canvas → 真实 WebGLRenderer 重新 attach → 还原主游戏状态」。
- **设置状态**：游戏设置画质区底部显示「🖥 渲染后端：WebGL2（稳定） · WebGPU 实验原型：适配器可用/未检测到适配器（独立原型验证，不改变正式后端）」。
- **验证边界**：测试中的 WebGPU runtime 成功/失败/丢失路径使用隔离 mock runtime 验证 RenderCore 协议与画布重建；真实 WebGPU 渲染在独立原型页验证。主游戏全场景（自定义 Shader/SMAA/粒子/天空/水面/镜片）未迁移到 WebGPU。

### 5.6 已迁移 / 未迁移清单

| 类别 | 状态 | 说明 |
| --- | --- | --- |
| 静态地图几何 + 基础灯光 | ✅ 原型已迁移 | 沙漠小镇最小片段 + Hemisphere/Directional/fill + ACES |
| TaCZ 枪模型/骨骼姿态/贴图 | ✅ 原型已迁移 | 官方 m4a1（真实 bundle 资源，81 骨骼/37 网格/9466 三角/128×128）+ idle 姿态 |
| Bot 不透明/贴图角色 | ✅ 原型已迁移 | 程序化士兵（CanvasTexture、战术背心等） |
| 透明物体/枪口火光/粒子/天空/水/镜片 | ❌ 未迁移 | 留在正式 WebGL2 后端 |
| SMAA / 锐化 / 泛光 / 调色 / 影 / 脏镜 / 太阳耀斑等后处理 | ❌ 未迁移 | 正式后端继续使用 r157 WebGL + SMAA |
| 完整 HUD / 全玩法 / 32 枪 | ❌ 未迁移 | 原型仅 m4a1 单枪、最小场景；正式游戏仍 WebGL2 |
| RenderCore 可选后端状态/回退/重建 | ✅ 完成 | 默认 WebGL2，runtime 可选接入；真实全游戏切换未开启 |

### 5.7 运行方式与真实设备验收清单（待实机）

- 本地构建原型：`npm install` →（有 `.tacz-cache/bundles/v96-selected.bundle.json`）`npm run build:webgpu-proto` → 浏览器打开 `dist-local/mission-action-webgpu-proto.html?backend=webgpu`（或 `?backend=webgl`）；页面按钮：WebGL 对照 / WebGPU 实验 / 模拟 device lost / 暂停动画 / 跑对照基准。
- 自动化：`node tests/regression/t156_v96_m5.mjs`（需先构建公开 `使命行动.html` 与原型；测试自动使用无头 SwiftShader 参数）。
- **真实设备待办（M7 集中，未完成不得标记通过）**：
  1. 桌面 Chrome/Edge（独显/核显，非 SwiftShader）打开原型 `?backend=webgpu`，确认 HUD「适配器」为真实 GPU、`gpuErrors=[]`，记录初始化时间、连续运行 ≥3 分钟 frame/稳定性、基准 CPU avg/P50/P95/P99、GPU 队列等待、Draw/Triangles、纹理/几何体。
  2. 手机端支持 WebGPU 的浏览器（如 Android Chrome）打开原型，检查光照/贴图/画质与 WebGL2 对照接近、帧率/发热/内存、横屏适配；不支持 WebGPU 的设备确认自动回退/提示。
  3. 桌面与原型均点击「模拟 device lost」或真实触发，确认退出 WebGPU 并恢复 WebGL2 画面；主游戏（公开版/本地 32 枪版）确认始终默认 WebGL2、设置状态正确。
  4. 记录真实 GPU 对照表后，才评估是否推进主游戏全量迁移（需先解决差量 Shader/后处理/透明物/SMAA 等未迁移项）。
