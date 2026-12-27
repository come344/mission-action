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
- 整包导入不解码全部 OGG：只按当前取用枪械预解码主要事件，其余播放时懒解码；已识别原始资源在短解码窗口内补播，避免第一枪直接退回合成音。
- PCM 采用 LRU：桌面预算 192 MiB、触屏预算 96 MiB；OGG 字符串与 PCM 分开计量。共享音效池让多把枪/皮肤引用同一 Base64，避免磁盘与 JS 字符串重复。
- 声部优先级：玩家枪声 2、其他角色枪声 1、切枪/展示音 0。达到上限时高优先级可抢占较低优先级，避免手机快速切枪时玩家枪声被普通展示音挤掉；同级仍严格限流。`_voiceRegs` 记录活动声部并处理抢占/ended 清理。

## D-005 第三人称与移动端性能
- 第一人称：完整网格 + 原始动画（60Hz 视模）；第三人称/敌方：优先 LOD 模型、序列帧或低频动画更新（15–20Hz），共享几何/贴图缓存，按需懒加载；手机端默认关闭高模或降级 LOD，动态分辨率守护帧率。

## D-006 Cube 旋转与坐标等价（第 93 批实测修正）
- 现象：最初把 Bedrock cube 旋转简单当作 Y-up 下绕 cube.pivot 的 Z→Y→X 旋转，导致 m4a1 `handguard_tactical` 310 个带旋转的细长立方体炸开（模型世界包围盒 6×10×10m，第一人称几乎不可见）。
- 根因：TaCZ `BedrockModel` 的 Bedrock→Java 模型空间转换对 Y 轴翻转（`y = pivotY - originY - sizeY`），cube 旋转矩阵为 `T(pivot)-Rz-Ry-Rx`，经 Y 翻转共轭后在 Y-up 空间等价于 `Rx(-θx)` 先、`Ry(θy)` 次、`Rz(-θz)` 后，再平移 `(cube.pivot - bone.pivot)`。
- 修正：`g8_tacz_core.js` `_rotator` 与 `buildGeometry` 按上述公式逐 cube 烘焙；世界包围盒改用 `Box3.setFromObject(root)` 作为自动缩放基准（m4a1 恢复到 1.0×1.32×2.48m，第一人称 autoScale≈0.25）。
- 验证：m4a1 截图 `tests/screenshots/tacz_fp_idle.png` / `tacz_fp_reload.png` / `tacz_tp_actor.png`；t144 双端 35/0。

## D-007 第一人称视模居中与释放（第 93 批实测修正）
- 居中位移必须放在被 `fit.scale` 缩放的子组内（Three.js position 不受自身 scale 影响），否则视模中心偏移到相机后方/出画。
- 退出战斗 `Game.quitBattle` 调用 `G.TaczRuntime.releaseFirstPerson()` 移除并释放相机挂点；切枪由 `lastWid` 检测重建；未映射/近战武器直接 `_destroyVm` 回退原程序化枪模。
- `G.TaczAudio.onAudioReady` 由 `audioInit` 在 WebAudio 就绪后触发预解码（bundle 脚本加载早于首次手势时不会漏预载）。

## D-008 批量资源、内嵌配件与共享池
- 映射只接受同名、原厂名或明确同型号/同族变体；TAC-50→timeless50、M200→mrad 等不同型号候选已撤销，不能用错误型号凑覆盖率。当前真实结果为 **76 个游戏配置 → 42 把不同官方模型**。
- CLI 与浏览器导入均使用共享声音池/共享附件池；注册时再水合。42 枪官方包约 54 MiB，四枪包约 8.5 MiB，替代早期每枪重复 Base64 的 112 MiB 级格式。
- 官方部分扩容弹匣/OEM 枪托不是独立附件，而是枪体内 `mag_standard`、`mag_extended_N`、`oem_stock_*` 骨骼。第一/第三人称统一重置并切换这些骨骼，避免标准与扩容弹匣同时显示。
- 长/重枪管仍是明确参数化 proxy；没有官方独立 barrel 资源的枪不冒充完整 TaCZ 枪管移植。

## D-009 瞄具分划板与普通外观网格分离
- ACOG 的 `division`、`division2`、`division_illuminated` 是分划系统，不是普通外观面。若直接渲染会在腰射视角形成巨大黑面并遮挡准星。
- 决策：保留实体瞄具、镜片和安装节点；三个分划骨骼仅记录到 `reticleBones`，普通第一/第三人称显示中隐藏。分划继续由游戏既有开镜 UI 负责，折射/畸变不伪造。
- 验收：无配件/仅 ACOG/仅枪口/完整配件隔离截图定位根因；修复截图 `t146_scope_fixed.png` 已人工复核，自动专项加入 `reticleHidden` 断言。

## D-010 第三方多 namespace 与显式依赖
- 浏览器导入不再假定整个 JAR 只有 `tacz` 或首个 namespace；逐个识别 `data/<ns>/index/guns`，模型、动画、音效、配件按各自引用 namespace 解析。
- 对 `tacz:` 等外部引用，只有对应资源已经加载时才复用其原始音效/Bedrock 动画，并在 `source.reusedSounds/reusedAnimations` 记录；独立导入缺失的依赖进入 `unresolvedSounds`，不计作包内已解析资源。
- glTF/GLB 动画当前不支持：模型和可用音效仍可使用，但 `source.gltfAnimations` 与逐枪 warning 明确记录，不能写成完整动画兼容。
- 战斗中导入新包会正式销毁旧视模，而非仅清空引用，避免相机残留和几何泄漏。

## D-011 定位/视角辅助 cube 不作为外观渲染
- 真实第三方截图发现 `lefthand_pos/righthand_pos` 等定位骨骼的 cube 被皮肤贴图显示成巨大红色块；无 TaCZ 角色挂枪时仍可复现，根因在枪体内部而非角色残留。
- `g8_tacz_core.js` 统一识别 `*_pos`、muzzle flash、camera/positioning/view/refit_view/shell 等辅助骨骼：只隐藏其 Mesh，保留 Group 的变换、动画和配件挂点。
- 自动包围盒排除辅助网格，避免定位标记放大模型或改变居中；统计另记 `helperMeshes`。
- 验收：UMP 修复截图 `t147_helpers_fixed.png` 已人工复核；t147 对每个第三方条目断言 `helperVisible===0`，官方 t146 同时回归配件和分划板，防止误隐藏真实部件。

## D-012 转换报告与浏览器验收采用同一缺失口径
- CLI `--report` 输出不含 Base64 的轻量 JSON：逐枪骨骼/立方体/clips/音效/事件/配件统计，以及 `gltfAnimations`、`unresolvedSounds` 和包体字节数；完整 bundle 仍只在 gitignore 的本机缓存。
- 枪械 display、动画事件与**配件 display** 的缺失声音引用都登记到同一清单。早期 CLI 少记的 3 个 `tacz:attachments/*` 引用已补齐，避免与浏览器导入报告产生统计假差异。
- `render-matrix.mjs` 只读取 t146 的实际浏览器 JSON 生成 Markdown，不用 CLI 转换成功替代第一/第三人称实跑，也不把“有任意声音”写成“有可用 shoot”。

## D-013 实战反复进退资源生命周期修复（第 95 批）
- 现象：t150 首次实测暴露大战场每进出一局桌面约 `+72 geometries / +73 textures` 线性增长（v94 同曲线复现，属既有问题而非 TaCZ 引入）。
- 根因（CDP 包装 THREE 构造函数 + dispose 调用栈定位）：① `mergeStaticMeshes` 合批后只把原零件从场景树摘除，独占几何体（瞄镜筒/环/镜头/掉落枪等）从未 `dispose`，且 `skinGeo` 缓存几何体未标共享；② `disposeMenuOperator` 用不存在的 `isPlaneGeometry` 判定阴影片导致永不释放，且 `!isMesh` 早退让名牌 Sprite/贴图永不释放，透明瞄镜片等未合批几何体也漏；③ `Actor.setWeapon` 换枪不释放旧程序化枪合批几何与枪口 Sprite 材质；④ `cleanupBattle` 先把 `player.mesh=null` 再遍历 `actors` 导致玩家网格被跳过，掉落物/弹药箱/补给箱移除时只摘树不释放；⑤ 250 套角色随机登场使 `OP_TEX_CACHE/OP_MAT_CACHE` 无上限增长。
- 修复：合批后 `doneOrig` 去重释放 `!og.__shared` 原零件几何；`skinGeo`/`_lodMat`/`skinMats` 标 `__shared`；`disposeMenuOperator` 先处理 Sprite（`__owned` 名牌贴图）再释放所有非共享几何体；`makeNameplate` 标 `tex.__owned`；`setWeapon`/掉落物/枪掉落/弹药箱/空投/补给箱（含拾取/驱逐路径）统一释放；`buildOperatorLOD(gm)` 烘焙后释放临时枪模；`opPixelTex/opMat` 改为 LRU 上限 512（淘汰时释放并联动清纹理缓存）。
- 验证：t150 改为 8 次进退。v94 桌面几何 298→795、纹理 258→808（线性）；v95 桌面几何 214→212（波动 ≤8）、纹理 236→426 后收敛（后段仅 +5~12/局，受 512 LRU 约束）；手机 v94 几何 294→801 / 纹理 257→793，v95 几何 212→220（波动 ≤8）/ 纹理 225→410（后段 +7~17/局）。同环境 70 帧采样：桌面加载 3242.1ms（v94 3479.6ms）、帧均 115.94ms（v94 116.42ms）、p95 166.7ms（v94 183.3ms）；手机加载 1973.6ms（v94 1934.3ms）、帧均 67.63ms（v94 68.6ms）、p95 116.7ms（v94 116.6ms）。差异为 SwiftShader 单次采样，仅用于资源/回归对照，不据此宣称普遍硬件提速；真实硬件 GPU 显存与真机发热/续航仍需设备验证。
