# 《使命行动》v96 最终集成报告（M0–M7 + M7.1 收尾 + M7.2 PC 提示修复 + M7.3 大厅 UI 重排）

- **执行日期**：2026-12-27（UTC+8，云电脑 `vm` Linux 串行会话）
- **任务书**：《使命行动_v96_云电脑连续开发执行版_终审.md》（附件）
- **分支**：`feature/v96-core-modernization`（唯一 v96 工作分支；`origin/main` 与旧 `v96` tag 均未移动）
- **基线 commit**：`b9cafdb`（`origin/main`，含第 96 批「战地 V 骷髅」；`v96` 轻量 tag 指向它）
- **最终 commit**：M7 功能与验收提交 `33399a1`；M7.1 小范围收尾提交 `3509420`（`v96 M7.1: bound TaCZ texture cache, verify official JAR import and all-mode smoke`，含缓存加固、真实官方 JAR 导入验证、全模式 Smoke、报告 M1/D5 修正、私有本地构建脚本与测试；其后的 docs-only 提交回填本报告 CI 结果，分支 tip 以 `git log -1 feature/v96-core-modernization` 为准）
- **线上状态**：**未发布、未覆盖** `app_17mdm67kryn`（`https://4msbzw7sk8mh1.doubao.link/app/app_17mdm67kryn`），未建 Release，未移动 `v96` tag（本轮无线上发布授权）

## 0. M7.2 增量（2026-12-28）

> 本节记录 M7.2 小范围修复；第 1 节及之后保留 M7.1 时点报告内容，两者不一致处（构建哈希、测试数量、提交）以本节与 `docs/HANDOFF.md` / `CHANGELOG.md` 为准。

- **触发与范围**：用户 2026-12-28 截图反馈电脑端游戏内出现「开镜 / 开镜关闭」操作提示，要求取消图中等 PC 提示；未改 31 枪白名单、武器平衡、单机化、缓存、模式/地图；未覆盖 `main`、未移动 `v96` tag、未线上发布。
- **修改内容**：`src/g4_game.js` 移除右键开镜/收镜、双击 W 奔跑、长按 G 握雷 toast，视角切换 toast 仅触屏端显示，配装/海克斯/连杀 PC 文案去掉键位括注；`src/g4_vehicles.js` PC 登车 toast 仅保留载具名、0.5× 变焦 toast 仅触屏端、地狱火锁定/无车提示去掉 PC 键位；`src/g5_ui.js` 载具 HUD PC 去掉键位操作提示，近车/装甲开场与配装条 PC 去掉键位文案；事件/战斗提示与手机触控/提示保留。
- **验收**：新增 `tests/regression/t160_v96_m72_pc_hints.mjs` 本地 **18/18 PASS**（桌面真实 TDM 输入模拟功能正常、0 toast、0 错误；事件 toast 保留；配装条保留配装信息无「按 ~」；手机触屏 ADS 按钮/提示保留）；公开无本地资源 **5/5 + 2 SKIP**；`tacz_core.test.mjs` 8/8、`server/cloud-sync.test.mjs` 1/1；`test_smoke.sh` **8/8 PASS**（`tests/logs/v96_m72_smoke.log`）；`test_full.sh` **8/8 PASS**（`tests/logs/full_20261228_003710.log` / `.summary.txt`）。
- **最新构建**：公开 `使命行动.html` 2,867,948 字节 SHA-256 `f375830d0a831786a3a83fb293ddc058d16cd769a9cbf4ad3a03356a9294f27e`；本地 31 枪 `dist-local/mission-action-v96-m6.html` 48,106,800 字节 SHA-256 `28ee04592fac083431f3a5f65c60328086c2027ffa1e78130b479a8a9e8cf9cb`；WebGPU 原型 1,786,597 字节 SHA-256 `59a946caf573617ecc8e70cb65b4b07fdeea872b113be6fccf8ef6603c10a9e2`（后三者不入库）。
- **提交/CI**：M7.2 提交 `6ff1d84`（`v96 M7.2: remove PC in-game operation prompts while keeping event and touch feedback`）；GitHub Actions run `52140409814` **PASS**（check-and-build 19s + smoke 4m8s；公开环境 smoke 8/8：t153 14/14+1 SKIP、t154 29/29+1 SKIP、t155 22/22+1 SKIP、t156 20/20+2 SKIP、t157 5/5、t158 5/5+1 SKIP、t159 3/3+1 SKIP、t160 5/5+2 SKIP）；下一步仍为等待真实设备 D1–D8。

## 0. M7.3 增量（2026-12-28，最新）

> 本节记录 M7.3 小范围大厅 UI 重排；第 0 节之后保留 M7.2/M7.1 时点报告内容，两者不一致处（构建哈希、测试数量、提交）以本节与 `docs/HANDOFF.md` / `CHANGELOG.md` 为准。

- **触发与范围**：用户 2026-12-28 要求：① 大厅主按钮区用「排行榜」替换「配装」、用「每日任务」替换「生存模式」，并将每日任务与训练场顺序对调；删除右侧「排行榜」「每日任务」入口，右侧前三位改为「角色 / 背包 / 枪械改装」；② 将「枪械皮肤」并入「枪械改装」与配件合并，删除右侧枪皮入口。未改 31 枪白名单、武器平衡、单机化、缓存、模式/地图；未覆盖 `main`、未移动 `v96` tag、未线上发布。
- **修改内容**：`src/02_ui.html` 主按钮 `.mBtns` 顺序为 快速作战 / 排位赛 / 训练场 / 排行榜 / 每日任务（旧 `btnLoadout2`/`btnSurvival` 删除，`btnDaily` 唯一移入主区）；右侧 `.mSide` 删除 `btnSkins`/`skinBadge` 与 `btnDaily`，四组标题 `干员军械 / 个人档案 / 成长中心 / 设置与管理`，前三位为 `btnChar` → `btnLoadout` → `btnGunsmith`。`src/g5_ui.js` 新增 `openRankBoard()` 本地生涯排行榜（只读 `G.S`/`G.S.stats` 真实本地数据：KPI 卡、4 项个人纪录、模式榜、武器击杀榜前 10、最近 20 场最佳 5 场，空态提示，跳个人战绩中心，无联网/虚构档案/人机字样）；`openGunsmith(widArg)` 左侧 7 分类（6 配件 + 第 7 项「🎨 枪械皮肤」），皮肤分类含 320 卡片像素缩略图、标签筛选、随机装备/恢复原厂、写 `S.skins` 与 localStorage，右栏保留 360° 模型预览；`openSkins(wid)` 兼容转发并保持滚动与背包直达；`ensureDailyChip` 更新主区每日任务副标签与 `.hasDailyReady` 高亮；清理已删入口绑定。`src/01_head.html` 新增 `.hasDailyReady`、`.gsSkinTab/.gsSkinOps/.gsSkGrid` 样式；排行榜 `.rb*` 样式随 `g5_ui.js` 动态注入。
- **验收**：新增 `tests/regression/t161_v96_m73_lobby.mjs` **51/51 PASS**（静态 7 + 公开桌面/手机各 20 + 本地 31 枪完整版 4：入口顺序/文案/可见性、旧入口清除、排行榜空态/数据态/个人战绩跳转、每日任务/训练场/角色、枪械改装 7 分类、320 皮肤卡片与画布、装备持久化、筛选/随机/恢复原厂、侧栏重进、背包直达、本地枪模 360° 预览、0 错误）；`t154` 同步侧栏分组期望后 **40/40 PASS**；`bash scripts/test_full.sh` **9/9 PASS**（`tests/logs/full_20261228_012531.log` / `.summary.txt`：t153 38/38、t154 40/40、t155 27/27、t156 36/36、t157 35/35、t158 18/18、t159 8/8、t160 18/18、t161 51/51）；`bash scripts/test_smoke.sh` **9/9 PASS**（`tests/logs/v96_m73_smoke.log`）；`tacz_core.test.mjs` 8/8、`server/cloud-sync.test.mjs` 1/1、`bash scripts/check.sh` 通过。
- **最新构建**：公开 `使命行动.html` 2,882,249 字节 SHA-256 `4426885bc2c9fb2973c2ce261df714ad974c73e9d5438b4a92a4763d18870192`；本地 31 枪 `dist-local/mission-action-v96-m6.html` 48,121,101 字节 SHA-256 `2dfa78379f320a6949788b78ca83a34bd84143024b056d6682be4c15976d8f38`；WebGPU 原型 `dist-local/mission-action-webgpu-proto.html` 1,786,597 字节 SHA-256 `59a946caf573617ecc8e70cb65b4b07fdeea872b113be6fccf8ef6603c10a9e2`（三者除公开版外均为 gitignore 私有/测试产物）。
- **提交/边界**：M7.3 提交 `e9e8e90`（`v96 M7.3: rework lobby entries, add local career board and merge skins into gunsmith`）；GitHub Actions run `52148652999`（commit `e9e8e90`）**PASS**（check-and-build 含云后端与 TaCZ 核心单测 + smoke 6m0s；公开环境 smoke 9/9：t153 14/14+1 SKIP、t154 29/29+1 SKIP、t155 22/22+1 SKIP、t156 20/20+2 SKIP、t157 5/5、t158 5/5+1 SKIP、t159 3/3+1 SKIP、t160 5/5+2 SKIP、t161 47/47+1 SKIP；本地全量 9/9）；31 枪私有本地构建仅通过云电脑私有文件交付，不入公开托管/Release/线上；完成后暂停新增功能，等待真实设备 D1–D8。

## 1. 里程碑与提交

| 里程碑 | Commit | 内容摘要 |
| --- | --- | --- |
| M0 | `163ce75` | 基线/文档纠偏、WebGPU 与剪枝短清单、TaCZ 名单基线 |
| M1 | `6891306` | 4 把官方 TaCZ 枪完整闭环：`m4a1→m4a1`、`mp5→hk_mp5a5`、`awm→ai_awp`、`glock→glock_17`（以 `tests/regression/t152_v96_m1.mjs` 的 `ROSTER`/`TACZ_IDS` 为准），退出正式路径旧程序化枪模 |
| M2/M3/M4 | `539c836` | 旧枪表现剪枝+32 枪白名单；单机化剪枝/个人战绩中心/本地化；本地档案优先+离线备份码+可选云备份 |
| M5 | `02a4927` | WebGPU 最小真实原型（Three r180 `WebGPURenderer`）+ `G.RenderCore` 可选后端 |
| M6 | `7ecb8b9` | 31 枪官方 TaCZ 白名单逐枪深验、第三人称 LOD 挂枪通用修复、5 手枪 ADS 状态修复 |
| M7 | `33399a1` | 旧回归收敛为 v96 套件、CI 无本地资源兼容（t156 原型段 `SKIP`）、最终离线/双端/全量验收、真实设备清单与最终报告 |
| M7.1 | `3509420` | `_texCache` 有界/防碰撞/owner 安全释放/统计；真实官方 JAR 浏览器导入全流程（修复 activeMissing 恢复崩溃）；全 14 模式轻量 Smoke；修正 M1 四枪与 D5；新增 `scripts/build_local.sh` 私有本地构建流程；不改变 31 枪白名单/平衡/单机化 |
| M7.3 | `e9e8e90` | 大厅入口重排（快速作战/排位赛/训练场/排行榜/每日任务；右侧前三位 角色/背包/枪械改装，删除枪皮与每日任务入口）、本地生涯排行榜、枪械皮肤并入枪械改装 7 分类；t161 51/51、t154 40/40、全量 9/9 |

## 2. 构建产物、大小与 SHA-256

| 产物 | 大小（字节） | SHA-256 | 说明 |
| --- | ---: | --- | --- |
| 公开 `使命行动.html` | 2,868,458 | `121b9b31918deed923b0add09d6207d4254a248fdb04930528e81303b2e462b3` | M7.1 源码重建；无任何 TaCZ/OGG 资源；缺资源严格拦截并动态列 31 把；默认 WebGL2；gitignore 不入库 |
| 本地完整版 `dist-local/mission-action-v96-m6.html` | 48,107,310 | `c9a761b074e7b7c3299b0b203b7a3142d65f40a06c8fcd6c8b9d58f5f52d50db` | M7.1 源码重建；内嵌 31 枪 TaCZ bundle（`bash scripts/build_local.sh` 生成并校验 31 枪）；仅本地私有交付，gitignore 不入库，不公开托管 |
| WebGPU 原型 `dist-local/mission-action-webgpu-proto.html` | 1,786,597 | `59a946caf573617ecc8e70cb65b4b07fdeea872b113be6fccf8ef6603c10a9e2` | M7.1 重建（复用更新后的 `src/g8_tacz_core.js`）；Three r180 + 本地 TaCZ m4a1 子集 + Bot + 沙漠小镇片段；t156 36/36；gitignore 不入库 |
| 本地 bundle `.tacz-cache/bundles/v96-m6.bundle.json` | 45,238,961 | `fff90a6e9fca80381fdd661e2c5bf0de44ede15c33462b4f126598cd38cbf47b` | 31 枪正式 bundle（`v96-selected.bundle.json` 32 枪原样保留）；gitignore 不入库 |

> 公开仓库、公开构建、CI、Release 均不包含 TaCZ 原始受限资源（OGG/模型/动画/贴图）。本地 bundle 与本地完整版只存在于 `.tacz-cache/`、`dist-local/`。

## 3. 主线完成项

### 3.1 图形 API / WebGPU（M5 + M7 收口）

- **独立真实原型**（`src/webgpu_proto/entry.js` + `index.template.html` + `scripts/build_webgpu_proto.mjs`）：锁定 `three@0.180.0` 官方 `three/webgpu` `WebGPURenderer`（devDependency；主游戏仍用 `src/vendor/three.min.js` r157 WebGL）。`?backend=webgpu` 显式 `navigator.gpu.requestAdapter()` → `adapter.requestDevice()` → `new WebGPURenderer({canvas, device})` → `init()`；由 Three r180 WebGPU 后端实际完成 `getContext('webgpu')`、`GPUCanvasContext.configure()`、depth texture、render pass、command buffer 提交；监听 `device.lost` 与 `uncapturederror`。`?backend=webgl` 为同一 r180 `WebGPURenderer({forceWebGL:true})` 同场景对照。
- **原型同场景内容**：真实 TaCZ 官方 m4a1（81 骨骼 / 37 网格 / 9466 三角 / 128×128 贴图 / `idle` 姿态，前景枪 + Bot 持枪）、程序化 Bot 士兵、`layDesert` 最小静态地图片段（墙/门洞/木箱/沙袋/水塔/棕榈）、透视相机、Hemisphere + Directional + fill + ACESFilmic。
- **失败回退与 device lost 恢复**：初始化失败（`requestAdapter()` 返回 null）自动回退 WebGL2 并重建画布；`device.lost` 监听 → 销毁旧 renderer/context、清空并新建 canvas、切回 WebGL2（`backend='webgl-fallback'`、保留 lost 原因）继续渲染。无头 SwiftShader 下 `device.destroy()` 不触发 `device.lost`，`simulateDeviceLost()` 在 450ms 后走同一 `handleDeviceLost()` 恢复路径；真实设备触发同一监听。
- **`G.RenderCore` 可选后端**（`src/g8_render.js` v1.1.0）：`preferredBackend='webgl'`、`resolveBackend()`、`attachWebGPURuntime()/detachWebGPURuntime()`、`backendState()`、`handleWebGPUDeviceLost()`、`rebuildRenderer()`、`switchBackend()`；默认/未接入 runtime/API 不可用/初始化异常均明确记录原因并保持真实 WebGL2；设置页显示「渲染后端：WebGL2（稳定）」与 WebGPU 实验原型适配器状态（不改变正式后端）。公开主游戏不内嵌 WebGPU runtime、不内嵌 Three r180。
- **WebGPU 画质与性能数据（必须按边界解读）**：自动化同场景对照（无头 Chromium 146 + SwiftShader 软件光栅）：

  | 指标 | WebGL2（forceWebGL 对照，M7 最终全量运行采样） | WebGPU 实验后端（M7 最终全量运行采样） |
  | --- | ---: | ---: |
  | 后端 | `WebGLBackend` / Three r180 | `WebGPUBackend` / Three r180 |
  | 初始化耗时（单次启动采样） | 123.9 ms | 11.4 ms |
  | CPU 帧时间 p50/p95/p99 | 0.9 / 2.5 / 4.5 ms | 1.9 / 4.5 / 4.5 ms |
  | GPU 队列等待 P50 | 不适用 | 约 602.1 ms（SwiftShader CPU 软件光栅） |
  | DrawCalls（一帧采样） | 76 | 94（按 pass 计） |
  | Scene Triangles / 纹理 / 几何体 / 材质 | 21,330 / 6 / 86 / 43 | 21,330 / 6 / 86 / 43 |
  | 适配器 | —（WebGL2） | google / swiftshader（软件实现） |
  | 截图 | `tests/screenshots/v96_m5_proto_webgl.png` 非黑、光照/贴图正常 | `tests/screenshots/v96_m5_proto_webgpu.png` 非黑、与 WebGL2 平均色接近 |

  （M5 首次记录与本次 M7 最终运行采样略有波动，如 WebGL init 128.9ms / CPU p50-p95-p99 4.5-20.4-24.7ms / Draw 74、WebGPU init 61.3ms / CPU 10.6-18.3-18.3ms / GPU 队列 P50 约 3.97s / Draw 96；软件光栅下计时波动大，均只证明链路可用。）

  **结论边界**：上表仅证明真实 WebGPU 调用链、同场景输出与 benchmark 统计可用；SwiftShader 是 CPU 软件光栅（每帧约 4s GPU 队列等待），**绝不代表真实 GPU 性能**。真实桌面/手机 GPU 的初始化、帧时间分布、画质、长时间稳定性与发热数据在云电脑无法测得，统一列入 `docs/V96_REAL_DEVICE_CHECKLIST.md` D1–D8，均标记「待实机」，不得以 SwiftShader 数据替代。
- **迁移范围**：原型已迁移静态地图几何+基础灯光、TaCZ m4a1 模型/骨骼/贴图、Bot 不透明角色、RenderCore 可选后端协议；透明物/枪口火光/粒子/天空/水/镜片、SMAA/后处理/脏镜/太阳耀斑、完整 HUD/全玩法/31 枪**未迁移**，正式游戏仍稳定 WebGL2（`docs/V96_WEBGPU_TASKS.md` §5）。WebGPU 未阻塞首个可玩版本。

### 3.2 单机化与本地化（M3 + M4）

- **虚拟真人榜单彻底删除**：移除 `getWeeklyBoard/getTierBoard/getRandomKillBoard/getBotProfile/getBotProfiles/_boardBotName/_profileForBot/BOT_LANG_NAMES/RB_METRICS`、大厅榜单/人机档案 DOM 与交互、`defaultSave.board`；`migrateM3` 无条件删除旧档 `board/virtualBoard/hiddenFound/hiddenLog`；`SAVE_VERSION` 4→**5**（幂等）。
- **玩家自由聊天输入删除**：移除 `#chatBar/#btnChatTeam/#btnChatAll/#chatInputBar/#chatInput/#chatSendBtn/#chatCancelBtn` 与 `openChatInput/closeChatInput/sendChatInput/playerSendChat/chatTyping`、J/K 绑定、触屏自定义项；**保留**只读 `#botChat`、自主 Bot 无线电/对话/提示（`chatPush/botEvent/scheduleReply/buildPlayerMention` 等）。
- **个人战绩中心**：本地 6 项核心 KPI（总击杀/胜场/胜率/K/D/最高 RP/最长连杀）、最佳单局、各模式统计、全部武器击杀、最近 20 场本地对局（可回放）、30 项成就与扩展本地统计；无任何虚构排名/人机档案入口。
- **本地档案优先**：`SAVE_KEY='cod_op_save_v1'`、`SAVE_VERSION=5`，所有开局/击杀/结算/奖励/设置直接写 `localStorage`；`G.Acc.init()` 用 `setTimeout(...,80)` 延后非阻塞；`persist()` 记录 `G._lastLocalSaveAt`；离线启动 0 网络请求。
- **离线备份码**：`G.exportLocalBackup()`（`CODLOCAL1:` + Base64 UTF-8 JSON）、`G.importLocalBackup()`（校验、原档自动存入 `cod_op_save_preimport_v1`、覆盖并写回）、`G.localSaveInfo()`、`hasPreImportSave()`、`G.restorePreImportBackup()`；非法码拒绝且不破坏当前存档。
- **可选云备份**：移除公共 ntfy 上传/自动同步（`putCloudRecord` 仅当显式配置持久化云后端 `<meta name="cod-cloud-api">` / `window.COD_CLOUD_API` / `build.py --cloud-api`，配套 `server/cloud-sync.mjs` 才 PUT）；未配置时 `cloudMode()` 为未配置状态、`syncNow` 立即返回 `disabled` 不重试；显式登录/找回仅带超时只读 GET 旧 ntfy（无 POST），离线回退本机账号；本地账号可离线注册并导出账号加密备份码 `CODBAK1:`；旧版纯云端账号可只读恢复至本地。设置第二栏改「💾 本地档案与可选云备份」，提供导出/导入/复制/下载/恢复导入前档案。
- **本地化文案**：`快速作战`、`Bot PvP 对战`、排位浮层「本地 BOT 模拟排位 / 非联网对战 / 正在生成 Bot 阵容… / 已取消本地排位 / Bot 阵容已生成！已用时 N 秒，即将进入战斗」等；操作说明移除 J/K 聊天提示；保留排位赛/RP/段位/赛季/通行证/任务/签到/成就/抽奖/军需箱/收藏/改装。
- **大厅信息架构**：侧栏按「干员档案 / 军械库 / 成长中心 / 设置与管理」四组，保留作战主按钮（快速作战/排位赛/训练场/生存挑战）。

### 3.3 TaCZ 官方枪械（M1 + M2 + M6）

- **完全退出旧程序化枪械表现**：`src/g2_world.js` 删除旧 `buildGun/applyWeaponVariant` 与旧第一人称 `buildViewmodel`、旧变体/合并逻辑；`src/g1_data.js` 删除合成 `gunshot`/`sniper`/`shotgun`/`magOut`/`magIn`/`bolt` 旧枪声分支，`sfx('gunshot')` 仅转发 `G.TaczAudio.tryPlay` 后直接返回、绝不合成回退；`src/g8_tacz.js` 删除 200+ 旧别名/猜测表，仅按 `TACZ_WEAPON_MAP` 显式映射；公开构建缺资源时严格拦截并显示动态 31 把导入指引，占位显式 `missingTacz` 不进正式表现。近战（knife/shovel/katana 等）使用独立 `buildMeleeMesh` 第一/第三人称与挥砍动作；`buildDogTagMesh` 保留。
- **音频 LRU**：`TaczCore` 音频缓存当前持枪主样本 `_pin` 锁定，修复手机 96MB 上限换枪事件音挤出当前 shoot 的问题；全局 events 事件音按 `TaczAudio.eventList/hasClipAudio` 解析（`scar_mk20` 等依赖全局 events 正常）。
- **正式白名单 31 把**（`TACZ_WEAPON_MAP`，24–36 区间；数量服从质量，`doublebarrel→db_long` 因 LOD 无任何可用常用配件被移出正式 `WEAPONS`，`migrateWeaponId('doublebarrel') → 'aa12'`，`TaczRuntime.resolveId('doublebarrel') === null`，历史战绩不改写）：

  | 类别 | 数量 | 游戏 ID → 官方 TaCZ ID |
  | --- | ---: | --- |
  | 突击 | 8 | m4a1→m4a1、ak47→ak47、scarl→scar_h、hk416→hk416d、aug→aug、ak12→ak12、qbz95→qbz_95、w59_ar46→mcx_spear_lt |
  | 冲锋 | 7 | mp5→hk_mp5a5、uzi→uzi、p90→p90、vector→vector45、mp7→hk_mp7a1、ump45→ump45、w31_smg08→tec_9 |
  | 轻机枪 | 3 | m249→m249、pkm→pkm、w59_lmg06→rpk |
  | 狙击 | 3 | awm→ai_awp、m24→m700、barrett→m107 |
  | 射手步枪 | 4 | svd→svd、sks→sks_tactical、scarssr→scar_mk20、mk14→mk14 |
  | 霰弹 | 1 | aa12→aa12 |
  | 手枪 | 5 | glock→glock_17、deagle→deagle、m1911→m1911、p320→p320、beretta→m9a4 |
  | **合计** | **31** | 8+7+3+3+4+1+5；其余 11 把未纳入原因见 `docs/TACZ_WEAPON_ROSTER.md` §3 |

- **逐枪验收（M6，`tests/regression/t157_v96_m6.mjs`，双端 1280×680 / 844×390，35/35 PASS）**：31/31 资源就绪、0 错误 0 警告；逐枪第一人称真实高模挂相机（draw→static_idle）、第三人称 LOD+真实可见配件、ADS（26 把 `ADS_up/ADS_down`；5 手枪 `ads/static_idle` 兜底，修复状态机未写入 `nextState` 的 bug）、射击真实扣弹/`fire/shoot`/枪口火光起灭/原始 OGG、战术+空仓换弹真实 clip 与事件音（观测窗 0.8s 覆盖 RPK 0.533s 首个可听事件）回落 idle、`put_away`、Bot 逐枪实射耗弹/火光/第三人称原始 OGG、31 枪急速轮切与 1↔2 槽位真实切换、3 轮反复进退渲染几何/贴图稳定且退出后 0 视模/0 锚点/0 模型；双端 0 错误/0 解码失败。**31 行逐枪验收表见 `docs/TACZ_WEAPON_ROSTER.md` §5**（骨骼/贴图/FP&TP 网格/实测非 integrated 配件/ADS/换弹开火音/Bot/双端全项逐枪列出）。
- **M6 通用修复**：`SLOT_BONES` 扩展 LOD 别名（`positioning_attachment`/`muzzle_flash`/`ld_grip`/`ld_stock`/`Stock`/`laser`/`mag_standard` 等）；新增 `_disposeGunGeo`/`_actorFit`；`buildActorGun` 请求配件但 LOD 0 attached 时回退官方全模型再挂（无单枪特例，31 枪实际 0 触发 fallback），`userData.attachments/lodFallback` 记录；`doublebarrel` 移出后 `aa12` 补霰弹位。
- **同步范围**：`TACZ_WEAPON_MAP` 对应 `MODE_WEAPON.gg` 20 级阶梯/各模式武器池/配装/改装/皮肤/通行证迁移（`LEGACY_WEAPON_MIGRATION` 按类别最接近迁移，如 `groza→m4a1`、`m870/ksg→aa12`、`p226→glock`、`m60→m249`、`sr25→svd`、`rpg7→m4a1`），历史 `weaponKills/history` 原样保留；公开缺资源弹窗动态列 31 把。

### 3.4 测试与工具链收敛（M7）

- `scripts/test_smoke.sh`：默认 `t153_v96_m2.mjs t154_v96_m3.mjs t155_v96_m4.mjs t156_v96_m5.mjs t157_v96_m6.mjs t158_v96_m71.mjs t159_v96_m71_modes.mjs`；存在 `dist-local/mission-action-v96-m6.html` 自动 export `COD_TACZ_TEST_HTML` 统一用 31 枪完整版；存在 `node_modules/three` 与本地 bundle 时构建 WebGPU 原型；依次 `check.sh` → `build.sh` → 7 项测试。
- `scripts/test_full.sh`：默认收敛为同一 v96 套件 t153–t159（旧 `t102–t151` 断言 v95 已删除行为，被 v96 测试替换，不靠删测试制造全绿；仍可显式传测试名）；日志 `tests/logs/full_<STAMP>.log/.summary.txt`，默认每项 420s 超时。
- **CI 兼容**：公开仓库/CI 无本地受限资源时，t153–t155/t157 自动 `SKIP` 本地资源段保留公开/静态/桌面/手机断言；t156 在无本地原型产物（`dist-local/mission-action-webgpu-proto.html`）时跳过原型独立页与原型产物断言（打印 `SKIP`）；t158 无 `.tacz-cache/official/tacz_default_gun_b971bad7.jar` 时跳过真实 JAR 浏览器段，t159 无本地 31 枪完整版时跳过本地 14 模式段；静态/公开/RenderCore 断言仍完整执行，不误报失败也不伪造原型/本地通过（`docs/TESTING.md` 已同步）。
- **t157 三轮进退稳定测试修订（仅测试隔离，不改游戏逻辑）**：M7 首跑看到手机端 `texDelta23=+23`，探针定位为会话级共享 `TaczCore._texCache` 的有界首次懒加载（每轮随机 Bot 枪/配件/瞄具与回大厅 `randomizeMenuSquad` 随机 4 把展示枪首次上传贴图；`geo=84` 稳定、退出视模/锚点清零，非泄漏）。三轮段临时固定 Bot 武器 `m4a1`/配件 `M6_ATTS`/瞄具 `reddot`/无枪皮与大厅不重新随机后，隔离一次性懒加载再比较 2→3 轮差分；逐枪段与真实随机行为不变。修订后双端单跑 35/35（`tests/logs/v96_m7_t157.log`）且最终全量 35/35。
- **真实设备清单**：`docs/V96_REAL_DEVICE_CHECKLIST.md` D1–D8（Windows 桌面 RTX 4080 公开版离线/本 31 枪实玩/WebGPU 原型真实对照+device lost/5 轮进退与 30min 压力；Android/iOS 离线启动/触控/31 枪加载与声音/30min 发热续航/可选移动 WebGPU），状态全部「待实机」，含步骤与记录模板。

### 3.5 M7.1 收尾（缓存 / 真实官方 JAR 导入 / 全模式 Smoke / 私有本地构建）

- **`_texCache` 修复（已落地，非仅报告）**：
  - 默认 `texCacheConfig={maxEntries:128, maxBytes:8*1024*1024}`（按 `src.length*2` 估算字节），有界 LRU；完整资源键由双 32-bit 全源哈希 + 长度 + `cacheKey`/`lod`/`anisotropy` 组成，桶内再逐条比对完整 `rec.src===src`、lod、aniso，理论哈希碰撞以 `~n` 分桶且计 `collisions`，不再使用 `slice(0,96)` 前缀键。
  - 正式枪械/配件贴图由 `_texOwner`/`rec.owners` 保护：`buildModel` owner 为 `gun:<id>:hi|lod`，`attachParts` owner 为 `att:<namespace>:<id>`，`protect:true`；`_texReclaim(keepKey)` 只淘汰无 owner 条目且跳过本次新返回贴图；`clearCache()` 默认跳过受保护条目，返回 `{removed,kept,disposed,forced,stats}`，仅 `{force:true}` 全量释放；`texCacheStats()` 暴露 entries/bytes/maxEntries/maxBytes/protectedEntries/protectedOwners/overCap/hits/misses/evictions/protectedSkipped/clears/disposed/collisions；提供 `configureTexCache()`、`releaseTextureOwner()`；`TaczRuntime.stats().texCache` 同步暴露。正式枪械使用中的贴图不会被默认清理。
- **真实官方 TaCZ JAR 导入全流程（`tests/regression/t158_v96_m71.mjs`，18/18 PASS）**：
  - 真实资源为官方 TACZ 仓库 `b971bad7ea7d61c7b9b2b8d3a5ab28b058e9eb2a` 默认枪包原始文件打包 JAR（`.tacz-cache/official/tacz_default_gun_b971bad7.jar`，61,276,881 字节，SHA-256 `140c30dae63dd516a22bd46a48451334d9ef306e3eba02c09c8baeecbb54345c`，70 把枪 index、含 `m4a1/hk_mp5a5/ai_awp/glock_17`，非合成包、非内嵌 bundle；gitignore 不入库）。
  - 测试中发现并修复真实 bug：`_loadCachedBundle` 调用不存在的 `this.missingActive()` 导致刷新恢复 `cacheState=unavailable`，已改为 `this.activeMissing().length`；`registerBundle` 元数据按 JSON 去重、删除无用整包 `g._bundle` 引用。
  - 实测（无头 Chromium 1280×680，本地 HTTP + 公开无资源版）：首次导入真实 JAR 约 14.3s → `ok:true`、31 枪、`cacheState=saved`、0 错误、`sharedSounds=820`、`sharedAttachments=36`、IndexedDB 1 条约 35MB；重复导入仍成功，`bundles=1`、IDB 1、事件引用数不增长、贴图缓存 entries 不增长；同页 reload 与同一 profile 干净进程重开均从 IndexedDB 恢复 31 枪（`cacheState=restored`、0 错误、`modelOk`，贴图缓存有界且受保护）；`clearBundleCache()` 删除 IDB，重开恢复基线（active=false、0 枪、缺 31、`cacheState=empty`、0 错误）。真实资源下 M1 四枪 `buildModel` 全成功，默认 `clearCache()` removed=0，使用导入资源进入 TDM、构建第一人称视模并退出正常。
  - 内存（GC 后 JS 堆）：基线 8MB → 首次导入 64MB → 重复导入 68MB（增量 4MB，<25%）→ 同一 profile 干净进程恢复 70–71MB → 清除后重开 8MB；同页 CDP reload 因旧执行上下文保留读数 134MB，故内存结论用干净进程测量，结构恢复仍保留同页 reload 断言。
- **全模式轻量 Smoke（`tests/regression/t159_v96_m71_modes.mjs`，8/8 PASS）**：
  - 当前完整模式 14 个：`tdm, dom, sd, koth, kc, ffa, gg, sniper, melee, pistol, shotgun, surv, war, armor`；公开无资源版 14 个逐一 `startBattle` 均被拦截并显示缺 TaCZ 31 把提示。
  - 本地 31 枪完整版 14 模式逐一初始化、仅推进 2 帧后退出（不完整打完）：玩家/队伍、Bot 数（普通 7、surv 1、war 23、armor 15 三队）、武器池（melee/pistol/shotgun/sniper/gg 20 级）、模式状态（占点/爆破/生存/大战场/装甲载具等）、noSkills/noHex/ggFair、FP 视模、退出清理全部通过；全模式后贴图缓存 entries 10→40、bytes 191,592→1,067,280、protectedEntries=entries、hits 376、misses 40、evictions 0、overCap=false；默认 `clearCache()` removed=0/kept=protectedEntries；0 错误、0 模型残留、0 audioFailed、0 页面异常。
- **M1 四枪清单修正**：以 `tests/regression/t152_v96_m1.mjs` 为准，M1 四枪为 `m4a1→m4a1`、`mp5→hk_mp5a5`、`awm→ai_awp`、`glock→glock_17`（旧文本误写 `glock/m4a1/ak47/m700`，已修正）。
- **D5 验收表述修正**：公开无资源版不执行正式战斗——D5 仅验证离线大厅、设置/本地档案、个人战绩、任务/签到/抽奖等 UI 与「缺少 31 把 TaCZ 资源」拦截提示、不回退旧枪模；横屏触控操作（移动/冲刺/滑铲/开镜/开火/换弹/切枪/拾取/打针/翻越）与 31 枪实际战斗统一由 D6 本地 31 枪完整版验证。
- **31 枪私有本地构建与交付流程**：新增 `scripts/build_local.sh`（`npm run build:local`），默认 `.tacz-cache/bundles/v96-m6.bundle.json` → `dist-local/mission-action-v96-m6.html`；脚本校验内嵌 `tacz-bundle` 恰好 31 枪、输出字节数和 SHA-256，并提示产物仅私有交付。实测 `bash scripts/build_local.sh` → 48,107,310 字节、31 枪、SHA-256 `c9a761b074e7b7c3299b0b203b7a3142d65f40a06c8fcd6c8b9d58f5f52d50db`。私有本地版不进入 Git/GitHub Release/线上，云电脑通过 `present_files` 私有文件交付；`README.md`、`docs/TESTING.md`、`docs/V96_REAL_DEVICE_CHECKLIST.md` 已同步。未改变 31 枪白名单、武器平衡与单机化功能。

## 4. 离线 / 存档迁移结果（自动化实测）

| 项目 | 结果 | 证据 |
| --- | --- | --- |
| 公开版离线启动（桌面 1280×680 / 手机 844×390，CDP 离线网络仿真） | 0 网络请求，账号初始化异步不阻塞；正常进大厅/设置 | t155 27/27 |
| 本地档案默认 + 刷新保留 | 开局/结算/奖励/设置直接写 `localStorage`，刷新后名称/场次/击杀保留 | t155 |
| 本地备份码 `CODLOCAL1:` 导出/导入/撤销/非法拒绝 | 导出→修改→导入恢复名称/场次/击杀/CP 并覆盖存档；自动保留导入前存档可一键恢复；非法码拒绝不破坏存档 | t155 |
| 离线本地注册 + 账号加密备份码 `CODBAK1:` 新设备恢复 | 离线注册成功并提示本地保存；导出账号备份码→新设备导入→原密码登录→恢复本地存档 | t155 |
| 旧版纯云端账号（旧 ntfy 只读 GET）恢复 | mock 旧 `CODSYNC2` 记录解密恢复本地，全程 0 POST | t155 |
| 旧档迁移（v3/v4→v5，幂等） | 旧配装/改装/皮肤/通行证枪引用按类别迁移至 31 枪；删除 `board/virtualBoard/hiddenFound/hiddenLog`；`weaponKills/history/rp` 原样保留；旧档 `modePlays` 回填 `modeStats.matches` | t153、t154 |
| 本地 31 枪完整版离线（`G.Acc.init` 强制延迟 60s） | 公开部分照常；本地版真实 TDM/排位两局结算写账、Bot 无线电/个人战绩中心数据、刷新持久化、0 网络请求 | t154、t155 |
| 存档结构版本 | `SAVE_VERSION=5`；`history` 上限 8→20；新增 `peakRp/bestScore/stats.modeStats/stats.bestMatch`；`cod_op_save_preimport_v1` 撤销备份 | t154、t155 |

## 5. 全量测试结果（最终验收）

| 检查 | 结果 | 记录 |
| --- | --- | --- |
| `bash scripts/check.sh` | PASS（15 个源码文件 + build.py + 回归/服务端测试语法与静态规则；无硬编码本机路径） | smoke 日志 |
| 公开构建 `bash scripts/build.sh` | PASS（`使命行动.html` 2,868,458 字节，M7.1） | M7.1 smoke 日志 |
| `bash scripts/test_smoke.sh`（t153–t159，M7.1 最终代码复跑） | **7/7 PASS**（t153 38/38、t154 40/40、t155 27/27、t156 36/36、t157 35/35、t158 18/18、t159 8/8；check + 公开构建 + WebGPU 原型构建通过） | `tests/logs/v96_m71_smoke_final.log` |
| `bash scripts/test_full.sh`（M7.1 最终全量 v96 套件 t153–t159） | **7/7 PASS**（t153 38/38、t154 40/40、t155 27/27、t156 36/36、t157 35/35、t158 18/18、t159 8/8） | `tests/logs/full_20261227_232452.log` / `.summary.txt` |
| `bash scripts/test_full.sh`（M7 历史全量 t153–t157） | 5/5 PASS（历史证据，保留） | `tests/logs/full_20261227_205417.log` / `.summary.txt` |
| t153_v96_m2.mjs（旧枪剪枝/31 枪静态/本地逐枪预览） | 最终全量 **38/38 PASS** | `tests/logs/full_20261227_205417.log` |
| t154_v96_m3.mjs（单机化/本地化/个人战绩/迁移） | 最终全量 **40/40 PASS** | `tests/logs/full_20261227_205417.log` |
| t155_v96_m4.mjs（离线/本地档案/备份码/旧云档恢复） | 最终全量 **27/27 PASS** | `tests/logs/full_20261227_205417.log` |
| t156_v96_m5.mjs（WebGPU 原型/回退/公开双端，本地 36 项） | 最终全量 **36/36 PASS** | `tests/logs/full_20261227_205417.log` |
| t157_v96_m6.mjs（31 枪逐枪深验，双端；含 M7 三轮进退随机隔离修订） | 最终全量 **35/35 PASS**；修订后单跑 35/35 | `tests/logs/full_20261227_205417.log`、`tests/logs/v96_m7_t157.log` |
| `node --test server/cloud-sync.test.mjs` | 1/1 PASS | 2026-12-27 执行 |
| `node --test tests/tacz/tacz_core.test.mjs` | **8/8 PASS**（含 M7.1 贴图缓存 3 项新增单测） | `tests/logs/v96_m71_tacz_core.log` |
| `t158_v96_m71.mjs`（缓存静态/真实官方 JAR 导入全流程） | **18/18 PASS** | `tests/logs/v96_m71_t158.log`（并由 M7.1 全量/冒烟日志收录） |
| `t159_v96_m71_modes.mjs`（全 14 模式轻量 Smoke） | **8/8 PASS** | `tests/logs/v96_m71_t159.log`（并由 M7.1 全量/冒烟日志收录） |
| `bash scripts/preflight.sh` | PASS（M7.1 src 改动已同步 HANDOFF/CHANGELOG/RELEASES/package 版本与 t158/t159 回归；check OK） | 2026-12-27 M7.1 提交前执行 |
| GitHub Actions `ci`（M7 commit `33399a1`） | 历史 **PASS**（run `52114355633`：check-and-build + smoke 5/5；公开环境自动 SKIP 本地段） | GitHub Actions run 52114355633 |
| GitHub Actions `ci`（M7.1 提交 `3509420`） | **PASS**（run `52133143177`：check-and-build 17s + smoke 4m3s；check/preflight/build/server 1/1/核心单测 8/8 通过；公开环境 smoke 7/7：t153 14/14+1 SKIP、t154 29/29+1 SKIP、t155 22/22+1 SKIP、t156 20/20+2 SKIP、t157 5/5、t158 5/5+1 SKIP、t159 3/3+1 SKIP；`[smoke] 7/7 通过`，公开仓库无受限资源自动跳过本地段，不伪造通过） | GitHub Actions run 52133143177 |
| 旧 t102–t151 | 不默认执行、不伪造通过；针对 v95 已删除行为，由 v96 t153–t157 替换覆盖 | `docs/TESTING.md` |

- 测试覆盖双端：桌面 `1280×680` 与手机横屏 `844×390` 在 t153–t157 中均执行；自动化测试**串行**运行，不并行开浏览器。
- 合规断言：公开 `使命行动.html` 不含 TaCZ bundle / `data:audio/ogg`；正式路径无旧 `buildGun/applyWeaponVariant/buildViewmodel`；无合成 `gunshot` 分支；公开仓库无受限资源文件。

## 6. 未完成事项与真实设备验证

云电脑（Linux 无真实 GPU/无手机）**不能执行真实硬件测试**；以下 D1–D8 全部保持「待实机」，不计入已完成，详见 `docs/V96_REAL_DEVICE_CHECKLIST.md`（含操作步骤与记录模板）：

- **D1–D4 桌面 Windows（RTX 4080）**：公开版离线冷启动与断网刷新；本地 31 枪完整版每枪实玩、换弹/开镜/安放、Bot 对局、5 轮进退内存稳定、30 分钟连续运行；WebGPU 原型 `?backend=webgpu` 确认真实适配器（非 SwiftShader）、`gpuErrors=[]`、3 分钟稳定性、真实 CPU/GPU 帧时间与画质对照 WebGL2、真实 `device.lost`/模拟 device lost 恢复；公开版与本地版全程确认默认 WebGL2。
- **D5–D8 手机端（Android / iOS）**：**D5 公开无资源版（不执行正式战斗）** 验证离线启动、大厅/设置/本地档案/个人战绩/任务/签到/抽奖 UI 与缺失资源拦截；**D6 本地 31 枪完整版** 验证横屏触控（移动/冲刺/滑铲/开镜/开火/换弹/切枪/拾取/打针/翻越）、31 枪加载/原始声音解码/低内存换枪不丢主枪声；D7 30 分钟发热/续航/内存；D8 支持 WebGPU 的 Android Chrome 可选原型复测与不支持设备自动回退。
- **WebGPU 全量迁移到正式游戏**：未做（透明物/粒子/天空/水/镜片、SMAA/后处理/脏镜/太阳耀斑、完整 HUD/全玩法/31 枪均未迁移）；需真实 GPU 对照数据后再评估，本轮按任务书「不阻塞首个可玩版本」边界落地为真实可运行原型 + RenderCore 可选后端。
- **线上发布**：本轮无授权，未覆盖 `app_17mdm67kryn`、未建 Release、未移动 `v96` tag；`origin/main` 未合并（开发分支保留供审阅）。
- **私有本地构建交付**：`bash scripts/build_local.sh` 生成 `dist-local/mission-action-v96-m6.html`（48,107,310 字节，SHA-256 `c9a761b074e7b7c3299b0b203b7a3142d65f40a06c8fcd6c8b9d58f5f52d50db`），只通过云电脑私有文件交付，不上传公开托管/GitHub/线上；受限资源随时可删除。
- **已知设计边界**：公共 ntfy 不再作为上传/同步后端（仅只读恢复旧云档）；跨设备云同步需显式配置持久化云后端（`server/cloud-sync.mjs`）；不配置时本地档案 + 本地备份码完整可用。
- **无其他阻塞**：CI 公开环境自动 `SKIP` 本地资源段（不伪造本地通过），本地/实机按清单执行完整段。