# v96 真实设备测试集中执行清单（待实机）

> 依据任务书 §8.4 / §9：代码、构建与自动化测试完成后，集中执行一次真实设备验证。
> **执行边界**：当前云电脑会话只有无头 Chromium + SwiftShader 软件光栅，没有 RTX 4080、真实手机屏幕/触控、电池与温度传感器，因此下列实机项**均未执行**，不得把自动化结果写成真实 GPU/真机性能结论。请用户在真实设备上按清单验证后，将结果与截图追加到本文件并在 `docs/V96_FINAL_REPORT.md` 更新状态。

## 1. 待执行项目总览

| 编号 | 设备 / 场景 | 验证内容 | 状态 |
| --- | --- | --- | --- |
| D1 | Windows 桌面 + RTX 4080 | 公开版 `使命行动.html` 离线双击打开：大厅加载、无网络/无账号运行、开始战斗有资源缺失提示且不回退旧枪模 | 待实机 |
| D2 | Windows 桌面 + RTX 4080 | 本地 31 枪完整版（`src/build.py --tacz-bundle .tacz-cache/bundles/v96-m6.bundle.json`，资源不入库）：真实 GPU WebGL2 实际游玩一局 TDM/排位，切换 5 把以上枪械、开火/换弹/开镜/收枪，确认 FP/TP、声音、无脚本报错 | 待实机 |
| D3 | Windows 桌面 + RTX 4080 | WebGPU 原型 `dist-local/mission-action-webgpu-proto.html`（`?backend=webgpu` 对照 `?backend=webgl`）：确认 `navigator.gpu` 真实适配器、WebGPURenderer 后端实际为 WebGPU、同场景均非黑、记录真实 GPU 帧时间 p50/p95/p99、Draw/Triangles/纹理/几何体、加载耗时；触发 `device.lost`（如关闭 GPU/开发者工具）确认重建新画布并恢复 WebGL2 | 待实机 |
| D4 | Windows 桌面 + RTX 4080 | 连续进退战斗 5 轮（每轮 3–5 分钟）与长时间运行 30 分钟：记录 `renderer.info.memory` 几何/贴图、JS 堆、FPS、是否卡顿/崩溃；确认无持续累积 | 待实机 |
| D5 | Android / iOS 真机横屏 | **公开无资源版（不执行正式战斗）**：飞行模式/无账号离线启动；大厅、设置「本地档案与可选云备份」、个人战绩、任务/签到/抽奖等 UI 可用；点击开战出现「缺少 31 把 TaCZ 资源」导入提示、不回退旧枪模；设置页可查看/调整触控按钮布局、大小、透明度（战斗中触控操作归 D6 本地 31 枪完整版验证） | 待实机 |
| D6 | Android / iOS 真机横屏 | **本地 31 枪完整版实际战斗与触控**：打开 `dist-local/mission-action-v96-m6.html`（`bash scripts/build_local.sh` 生成），资源加载耗时、逐枪切换 10 把、31 枪模式/掉落/预览、声音是否正常、0 报错；横屏触控移动/冲刺/滑铲/开镜/开火/换弹/切枪/拾取/打针/翻越；确认 5 手枪 ADS 姿态保持与松镜回落、配件可见 | 待实机 |
| D7 | Android / iOS 真机横屏 | 发热与续航：默认画质/省电模式各连续游玩 30 分钟，记录机身温度（红外/系统）、电量下降、内存峰值、掉帧与降频；与设置性能分档建议核对 | 待实机 |
| D8 | 手机真机（可选） | 支持 WebGPU 的移动浏览器打开原型 `?backend=webgpu`，确认适配器/后端与回退；不支持时确认自动回退 WebGL2 且无白屏 | 待实机 |

## 2. 实机操作步骤摘要

### D1/D2（桌面公开版与本地 31 枪版）
1. 在开发机本地用 `bash scripts/build.sh` 生成公开 `使命行动.html`，另用 `bash scripts/build_local.sh`（默认 bundle `.tacz-cache/bundles/v96-m6.bundle.json` → `dist-local/mission-action-v96-m6.html`）生成 31 枪完整版（均不入库；私有本地版不公开托管）。
2. 断网后直接打开公开版：确认大厅可进、个人战绩/本地备份可用、无控制台红色错误；点击开战出现缺 31 把 TaCZ 资源提示，角色/枪械不显示旧程序化枪模。
3. 打开本地 31 枪完整版：确认 31/31 就绪 0 警告；开始一局训练/TDM 与排位；逐把切换代表性枪械（m4a1、ak47、hk416、mp5、p90、m249、awm、barrett、sks、aa12、glock、deagle、beretta），检查 FP/TP 模型位置、枪口、配件可见、换弹（战术/空仓）、开镜与松镜、收枪切枪与原始枪声；注意 5 把手枪无原始 ADS clip，开镜为官方 idle 姿态兜底。
4. 打开 DevTools Performance/Memory 抽查 `G.TaczRuntime.errors`、`G.TaczAudio.stats()`、`G.RendererBackend` 状态。

### D3（WebGPU 真实 GPU 对照）
1. 确保 `npm install` 后本地存在 `.tacz-cache/bundles/v96-selected.bundle.json`，运行 `node scripts/build_webgpu_proto.mjs` 生成 `dist-local/mission-action-webgpu-proto.html`。
2. Chrome/Edge 打开 `...?backend=webgl`，点击 benchmark，记录 `renderer.backend`、帧时间、Draw/Triangles、加载耗时与截图；再打开 `...?backend=webgpu` 重复。
3. 校验 WebGPU 面板显示 `WebGPUBackend`/`webgpu` 而非 fallback，截图与 WebGL2 平均色接近；若失败显示 `webgl-fallback` 与原因，记录设备/驱动/浏览器版本。
4. 验证 `device.lost` 恢复路径（关闭/重置 GPU 进程或调试按钮），确认新画布继续渲染。

### D5–D7（手机真机）
1. 用真机横屏浏览器打开公开无资源版（可离线缓存/本地文件），确认无网络仍可进入大厅、设置、本地档案/备份码、个人战绩、任务/签到/抽奖等 UI 并本地保存；点击开战应被拦截并提示导入 TaCZ 31 把资源（公开版不执行正式战斗）；截屏主要界面。
2. 打开本地 31 枪完整版，实际开局验证横屏触控（移动/冲刺/滑铲/开镜/开火/换弹/切枪/拾取/打针/翻越）、10 把枪切换与开火/换弹声音，确认触屏按钮无遮挡、聊天只读无线电显示正常。
3. 默认/省电模式各 30 分钟，记录每 10 分钟电量、温度、帧率、内存；如发热明显，切换省电/低画质并记录改善效果。

## 3. 记录模板（实机完成后填写）

```text
设备/GPU/驱动/浏览器：
测试构建与 SHA-256：
D1 结果：通过/失败 + 备注（附截图）
D2 结果：通过/失败 + 枪械切换/声音/报错记录
D3 结果：WebGL2 vs WebGPU 帧时间 p50/p95/p99、Draw/Triangles、加载耗时、截图、device lost 恢复
D4 结果：5 轮进退几何/贴图、JS 堆、30 分钟 FPS/异常
D5 结果（公开无资源版）：离线大厅/设置/档案/成长 UI、缺资源拦截提示（不执行战斗）
D6 结果（本地 31 枪完整版）：真实触控操作、31 枪切换、战斗、声音、报错
D7 结果：30 分钟温度/电量/内存/画质档位对比
阻塞与后续修复：
```

## 4. 自动化已覆盖的边界（非实机）

- 真实 GPU 对照不可由 SwiftShader 替代：M5 原型 WebGPU/WebGL2 自动化只证明 API 链路、scene、benchmark 字段与恢复逻辑可运行（`tests/logs/v96_m5_t156.log`）。
- 手机触控与离线自动化使用无头 Chromium 模拟视口 `844×390` + CDP 网络离线仿真（t154/t155）；真实触控手感、系统浏览器差异、省电策略、电池与温升仍需 D5–D7。
