# V96 进度（单会话持续更新）

- **Base commit**: `b9cafdb`（origin/main，含第 96 批「战地 V 骷髅」`2091c7d`；旧 `v96` tag 已被第 96 批占用，不移动）
- **Current branch**: `feature/v96-core-modernization`
- **Current milestone**: M5 ✅ 完成 — WebGPU 最小真实原型（Three r180 官方 WebGPURenderer，真实 TaCZ m4a1 + Bot + 沙漠小镇片段）+ RenderCore 可选后端/失败回退/device lost 重建；默认主游戏仍稳定 WebGL2
- **Current commit**: M5 提交见 `git log -1`（M0 `163ce75`；M1 `6891306`；M2/M3/M4 `539c836`；M5 见 `git log --oneline`）
- **Last completed step（M5）**：
  - **独立 WebGPU 真实原型（`src/webgpu_proto/` + `scripts/build_webgpu_proto.mjs`）**：不阻塞可玩版本、不切换主游戏渲染；锁定 `three@0.180.0` 官方 `three/webgpu` `WebGPURenderer`（devDependencies 加 `three@^0.180.0`、`esbuild@^0.25.12`；主游戏仍用 `src/vendor/three.min.js` r157 WebGL）。构建脚本读取本地 32 枪 bundle 的 m4a1 子集，esbuild 打包入口 + 复用 `src/g8_tacz_core.js` 源码，输出 `dist-local/mission-action-webgpu-proto.html`（1,773,347 字节，不入库；需 `.tacz-cache/bundles/v96-selected.bundle.json`）。
  - **真实调用链路**：页面 `?backend=webgpu` 显式执行 `navigator.gpu.requestAdapter()` → `adapter.requestDevice()` → `new THREE.WebGPURenderer({canvas, device})` → `await init()` → 校验 `backend.isWebGPUBackend`；由 Three r180 WebGPU 后端实际完成 canvas `getContext('webgpu')`、`GPUCanvasContext.configure()`、depth texture、render pass、command buffer 提交；`device.lost` 监听 + `uncapturederror` 收集。`?backend=webgl` 用同一 r180 `WebGPURenderer({forceWebGL:true})` 同场景 WebGL2 对照（非旧 r157 渲染器）。
  - **同场景内容**：真实 TaCZ 官方 m4a1（81 骨骼 / 37 网格 / 9466 三角 / 128×128 贴图 / `idle` 骨骼姿态，前景展示枪 + Bot 持枪）、程序化 Bot 士兵（迷彩 CanvasTexture/战术背心/头盔/护目镜/三点红灯）、按 `layDesert` 参数重建的沙漠小镇 16×14×6.5 最小静态片段（墙体/门洞/木箱/沙袋/水塔/棕榈）、透视相机、Hemisphere + Directional + fill 灯光、ACESFilmic 色调映射。场景统计 145 网格 / 21,330 三角 / 43 材质。
  - **原型对照与稳定性（自动化，无头 Chromium 146 + SwiftShader）**：`t156_v96_m5.mjs` 实测 WebGL2 对照 init 128.9ms / CPU p50-p95-p99 4.5-20.4-24.7ms / Draw 74 / Tex 6 / Geo 86；WebGPU init 61.3ms / CPU 10.6-18.3-18.3ms / GPU 队列等待 P50 3966.1ms / Draw 96 / Tex 6 / Geo 86（单次采样，SwiftShader 为 CPU 软件光栅，仅证明链路可运行与队列计时可用，**不作为真实 GPU 性能结论**）。两端截图均非黑且平均色接近（`tests/screenshots/v96_m5_proto_webgl.png` / `v96_m5_proto_webgpu.png`）。真实 GPU 对照待实机（见 `docs/V96_WEBGPU_TASKS.md`）。
  - **device lost 与失败回退**：原型监听 `dev.lost.then(...)`；无头 SwiftShader 下 `device.destroy()` 不回调 `GPUDevice.lost`（已实测），`simulateDeviceLost()` 在等待 450ms 后手动进入同一 `handleDeviceLost()` 恢复路径；恢复会销毁旧 renderer、清空并重建新 canvas、切回 WebGL2（`backend='webgl-fallback'`，保留 lost 原因），截图/帧推进正常（`v96_m5_proto_after_lost.png`）。`requestAdapter()` 返回 null 时 `setBackend('webgpu')` 自动回退 WebGL2 并重建画布（`v96_m5_proto_fallback.png`）。
  - **RenderCore 可选后端（`src/g8_render.js`，v1.1.0）**：新增 `preferredBackend`（默认 `'webgl'`）、`resolveBackend(opts)`、`attachWebGPURuntime/detachWebGPURuntime`（外部 runtime 协议 `{name, create(canvas,opts)->{renderer, device?, dispose?}, dispose?, onLost?}`）、`backendState()`、`handleWebGPUDeviceLost(reason)`、`rebuildRenderer(kind, reason, opts)`、`switchBackend(kind)`；`createRenderer` 在显式 runtime 成功时走 webgpu 并挂接 `device.lost`，未接入 runtime / API 不可用 / runtime 抛错时记录原因并保持真实 WebGL2；`stats()` 增加 `preferredBackend/activeBackend/backendKind/fallbackReason/backendState`。公开主游戏不内嵌 WebGPU runtime（`resolveBackend` 请求 webgpu 回退原因「未接入 WebGPU 运行时」），默认仍稳定 WebGL2；设置「游戏设置」显示当前后端与 WebGPU 原型可用性（不改变正式后端）。
  - **测试**：新增 `tests/regression/t156_v96_m5.mjs` **36/36 PASS**（`tests/logs/v96_m5_t156.log`）：静态链路/产物检查、原型 WebGL2 与 WebGPU 同场景真实渲染+截图像素非黑/颜色接近、benchmark 字段、真实 TaCZ 资源统计、device lost 新画布恢复+截图、初始化失败回退、公开版桌面（WebGPU 能力可用环境仍默认 WebGL2）/手机（无 WebGPU）双端大厅与主 renderer 实绘校验、RenderCore 隔离单元（mock runtime WebGPU 成功 → `device.lost` → 销毁/重建 canvas → 真实 WebGLRenderer attach；坏 runtime 回退；状态还原）、设置页状态文案。回归（`COD_TACZ_TEST_HTML=dist-local/mission-action-v96-m5.html`）：t155 27/27、t154 40/40、t153 38/38 全 PASS。
- **Last completed step（M4）**：
  - **本地档案优先（默认主存档）**：保留 `SAVE_KEY='cod_op_save_v1'` 与 `SAVE_VERSION=5`，所有开局/击杀/结算/奖励/设置直接写入本机 `localStorage`，不等待账号初始化。`UI.init` 中 `G.Acc.init()` 改为 `setTimeout(..., 80)` 延后异步执行；`persist()` 记录 `G._lastLocalSaveAt`；测试中把账号初始化延迟 60 秒，公开版/本地 32 枪版仍可正常进入大厅、开局、结算、保存与刷新恢复（0 网络请求）。
  - **本地备份码（离线导出/导入）**：`src/g1_data.js` 新增 `G.exportLocalBackup()`（`CODLOCAL1:` + Base64(UTF-8 JSON `{magic,v,at,save}`)）、`G.importLocalBackup(text)`（校验格式/存档结构 → 当前原档自动存入 `cod_op_save_preimport_v1` → 覆盖主存档并 `loadSave/persist`）、`G.localSaveInfo()`（存档大小/最近保存时间/是否有导入前存档）、`G.hasPreImportSave()`、`G.restorePreImportBackup()`（一键撤销导入）。非法备份码被拒绝且不破坏当前存档。
  - **可选云备份（不再使用公共 ntfy 上传/自动同步）**：`src/g6_account.js` `putCloudRecord` 删除 ntfy 上传分支，仅当配置持久化云后端（`<meta name="cod-cloud-api">` / `window.COD_CLOUD_API` / `build.py --cloud-api`，配套 `server/cloud-sync.mjs`）时 PUT；未配置时 `cloudMode()` 返回 `{mode:'unconfigured', label:'未配置（仅本地档案 + 本地备份码）'}`，`scheduleSync` 直接返回，`syncNow` 返回 `{ok:false,disabled:true}` 且不重试；显式账号找回/登录通过 `fetchCloudQuick(u,true,2600)` 只读查询旧 ntfy（仅 GET，无 POST），离线/不可达时回退本机账号，不阻塞本地游玩。
  - **旧账号/旧云档恢复保留**：本地账号离线注册仍成功（`cloudOk:false` 并提示导出备份码）；账号加密备份码 `CODBAK1:` 导出后可在新设备离线导入并凭密码登录恢复存档；旧版纯云端账号通过只读旧 ntfy 记录（`CODSYNC2|sid|idx|total|data`）解密恢复到本地（测试 mock 响应验证 GET 恢复且 0 POST）。旧账号云档恢复后可继续使用本地备份码/账号加密备份码。
  - **设置界面重构**：第二栏改名「💾 本地档案与可选云备份」；`localArchiveHtml()` 显示当前本地档案（名称/等级/对局数/存档大小/最近保存时间）及「导出本地备份码 / 从备份码导入 / 复制备份码 / 下载 .json / 恢复导入前档案」；云区域明确「可选云备份（旧账号云档恢复 / 跨设备同步 · 不参与本地游玩）」，未配置时黄色提示不影响本地游玩；登录/注册/忘记密码仍保留为可选。旧「公共云端中转」文案清理。
  - **测试**：新增 `tests/regression/t155_v96_m4.mjs` 双端 **27/27 PASS**（`tests/logs/v96_m4_t155.log`）：静态检查、公开版桌面/手机离线 0 网络启动与设置 UI、本地备份码导出/覆盖导入/撤销/非法拒绝/刷新保留、离线本地注册+账号加密备份码新设备恢复、旧版纯云端账号只读 ntfy 恢复（0 POST）、本地 32 枪完整版在 `G.Acc.init` 延迟 60 秒下仍可开局/结算/刷新持久化且 0 网络请求。回归：`t153_v96_m2.mjs` 38/38、`t154_v96_m3.mjs` 40/40、`server/*.test.mjs` 全过。
- **Last completed step（M3）**：
  - **虚拟真人榜单彻底删除**：`src/g1_data.js` 删除 `getWeeklyBoard/getTierBoard/getRandomKillBoard/getBotProfile/getBotProfiles/_boardBotName/_profileForBot/BOT_LANG_NAMES/RB_METRICS` 约 17.6KB 榜单与人机档案生成器；`defaultSave` 去掉 `board`，`syncWeek` 不再生成排名（仅保留周击杀/抽奖重置）；`migrateM3` 无条件删除旧档 `board/virtualBoard/hiddenFound/hiddenLog`，`SAVE_VERSION` 升至 **5**（迁移 4：v4→v5，幂等）。`02_ui.html` 移除 `#lobbyBoard/btnLobbyBoard/btnBoards` 及全部榜单/人机档案交互；`g5_ui.js` 删除 `renderLobbyBoard/lbCardHtml/openBoards/openLeaderboard/openBotProfile` 及其事件。
  - **玩家自由聊天输入删除**：`02_ui.html` 删除 `#chatBar/#btnChatTeam/#btnChatAll/#chatInputBar/#chatInput/#chatSendBtn/#chatCancelBtn`；`01_head.html` 删除对应 CSS；`g5_ui.js` 删除 `openChatInput/closeChatInput/sendChatInput` 与触屏绑定；`g5_defs.js` 删除 `chatBar` 自定义布局项并简化布局代码；`g4_game.js` 删除 `playerSendChat`、`_pChatT`、KeyJ/KeyK、`chatTyping` 卡控与回复玩家分支。**保留**只读 `#botChat`、`chatPush`、`botEvent`、`scheduleReply`（自主 Bot 对话/提示）、`updateChat`、`buildPlayerMention`（行为反馈）、Bot 队列/无线电。
  - **个人战绩中心（openProfile 重写）**：本地展示 6 项核心 KPI（总击杀/胜场/胜率/K/D/历史最高 RP/最长连杀）、最佳单局与单局最高得分、**各模式统计表**、**全部武器击杀**、**最近 20 场本地对局**（可回放）、30 项个人成就、更多本地统计（爆头率/命中率/军衔/赛季/抽奖等）；无任何虚构排名/人机档案入口。
  - **本地统计扩展**：`defaultSave` 新增 `peakRp`、`bestScore`、`stats.modeStats`、`stats.bestMatch`；`history` 容量 8 → **20**（读档/写档/结算三处同步）；`endMatch` 写入各模式场次/胜场/击杀/阵亡/得分，更新最佳单局（按击杀再按得分）、单局最高得分、历史最高 RP（独立于赛季软重置）；旧档 `modePlays` 回填 `modeStats.matches`，历史 `weaponKills` / `rp` / `history` 全部保留。
  - **本地化文案**：`快速匹配`→`快速作战`（按钮/部署标题/指引/通行证经验文案）；`多人对战`→`Bot PvP 对战`；`重新随机匹配`→`重新生成阵容 / 开始新对局`；排位浮层改为 `排位赛 · 本地 BOT 模拟排位`、`正在生成 Bot 阵容…`、`非联网对战`、`取消排位`、`已取消本地排位`、`Bot 阵容已生成！已用时 N 秒，即将进入战斗`；部署页副标题注明 `本地单机 Bot 对战` / `本地 Bot 模拟排位`；操作说明删去 J/K 聊天，改为提示人机无线电自动显示；**保留** 排位赛/startRankedMatch/rollRoster/RP/段位/赛季/通行证/任务/签到/成就/抽奖/军需箱/收藏背包/改装。
  - **大厅信息架构**：`mSide` 按「干员档案 / 军械库 / 成长中心 / 设置与管理」四组排列（新增 `.mSideGrp` 分组标题、`btnProfileCenter` 作为个人战绩入口）；作战入口保留于主按钮区（快速作战/排位赛/训练场/生存挑战）。
  - **测试**：新增 `tests/regression/t154_v96_m3.mjs` 双端 **40/40 PASS**（静态剪枝 + 公开版桌面/手机离线网络仿真 0 网络请求 + DOM/API/文案/个人战绩中心 + v4→v5 迁移/20 条历史上限/旧战绩保留 + 本地 32 枪完整版真实 TDM 与排位两局结算写账、Bot 无线电保留、个人战绩中心真实数据展示）。
- **Last completed step（M2）**：
  - **旧枪表现剪枝**：`src/g2_world.js` 删除旧程序化 `buildGun`、`applyWeaponVariant`、旧第一人称 `buildViewmodel`、旧枪械配件/皮肤变体与合并逻辑（净删约 500 行）；保留非枪械 `buildDogTagMesh`（狗牌，已恢复被误删部分）与独立 `buildMeleeMesh`（仅近战，不参与枪械回退）。
  - **近战表现补齐**：`Actor.setWeapon`/`Game.buildViewmodel`/`syncViewmodel` 接入近战第一人称模型与挥砍动画（knife/shovel/katana 等）、第三人称近战模型（不再显示 missingTacz 占位）；第三人称切换隐藏、切回显示；旧近战几何体换枪释放。
  - **旧枪声清理**：`src/g1_data.js` 删除合成 `case 'gunshot'` 及其全部步枪/狙击/霰弹/冲锋/手枪/机枪/远距分支，删除无用 `sniper`/`shotgun`/`magOut`/`magIn`/`bolt` 分支；`sfx('gunshot')` 只转发 `G.TaczAudio.tryPlay` 后直接返回，绝不回退合成；`gunSoundProfile` 仅保留近战/火箭筒非枪械事件所需参数；保留 `melee`/`rocket`/`shot`（炮塔/直升机）/`reload`（补给/弹药箱等）非枪械事件音。
  - **严格映射**：`src/g8_tacz.js` 删除 200+ 旧 `ALIAS`/`NAME_ALIAS` 猜测表，`resolveId` 仅按 `TACZ_WEAPON_MAP` 显式映射或已登记同名枪 id；本地 ZIP 导入过滤按白名单目标枪；新增音频 LRU 当前持枪主样本 `_pin` 锁定（修复手机 96MB 上限下换枪事件音把玩家自己的 shoot 挤出的问题）。
  - **32 枪正式白名单**：`TACZ_WEAPON_MAP` 扩展为 32 把（8 突击 / 7 冲锋 / 3 轻机枪 / 7 狙击与射手 / 2 霰弹 / 5 手枪；全部来自官方 42 模型且核心 clips+shoot 完整；5 手枪无 ADS clip 沿用 M1 glock 的 idle 兜底）；`_ROSTER_BY_CLASS` 按类映射，`LEGACY_WEAPON_MIGRATION` 自动生成；`MODE_WEAPON.gg` 20 级阶梯更新且全部落在白名单；旧枪/旧配装仍需迁移，历史战绩不改写。
  - **资源与构建**：本地 bundle `.tacz-cache/bundles/v96-selected.bundle.json`（43.92 MB，32 枪，0 warnings，146 条非核心事件音缺失引用与官方原包一致；不入库）；本地完整版 `dist-local/mission-action-v96-m2.html`；公开构建不含任何 TaCZ/OGG 资源，缺资源仍严格拦截。
  - **测试**：新增 `tests/regression/t153_v96_m2.mjs` 双端 **38/38 PASS**（`tests/logs/v96_m2_t153.log`）：静态剪枝、公开 32 枪白名单/映射/迁移/模式池/无资源拦截/旧枪声不回退、本地桌面+手机 32 枪资源完整度/逐枪预览与 TP 模型/逐枪 FP 切换/8 枪系代表开火原始 OGG+火光/5 枪战术与空仓换弹/近战 FP 挥砍+TP 模型/切第三人称隐藏/全程 0 报错。
- **Builds（M5）**：公开 `使命行动.html` **2,859,930 字节**，SHA-256 `34a15c23e171658e0c41cfcc8cf40f628a9fc2d69ca184c2d6cb7861b7f9290e`；本地 32 枪完整版 `dist-local/mission-action-v96-m5.html` **48,918,453 字节**，SHA-256 `73adcd530137b4b8741017a8d403c7548aeaf99c2bfae6613986780f509371d0`（不入库）；WebGPU 原型 `dist-local/mission-action-webgpu-proto.html` **1,773,347 字节**，SHA-256 `dfefa8f90eac765c34c3f0b184973217caa8468953b7eae367170eaf3f72c40c`（不入库，含本地 TaCZ m4a1 子集与 three r180）。M4 公开 2,852,000 字节 / 本地 48,910,523 字节。
- **M5 双端/边界验证**：原型与主公开版自动化覆盖桌面 + 手机；真实 GPU 对照与真机交互步骤留待 M7 集中汇总。
- **M4 offline/双端验证**：公开版桌面 1280×680 / 手机 844×390 在 CDP 离线网络仿真下启动与设置「本地档案与可选云备份」UI 全通过且启动 0 网络请求；本地 32 枪完整版在账号初始化被强制延迟 60 秒时仍可离线开局/结算/重载恢复；截图 `tests/screenshots/v96_m4_settings_desktop.png`、`v96_m4_settings_mobile.png`、`v96_m4_settings_local_desktop.png`（不入库）。
- **Known blocker**: 无。线上覆盖发布仍无本轮授权；旧 t107–t151 依赖公开无资源直接开战，将在 M7 收敛为 v96 验收套件；真实硬件验证集中最后。
- **Exact next action**: 立即执行 M6 — 24–36 把官方精选枪逐枪深验：读任务书 §M6，按 `docs/TACZ_WEAPON_ROSTER.md`/白名单逐枪核对模型/贴图/骨骼/核心 clip/开火与换弹事件音/配件挂载/FP+TP 切换/双端矩阵与资源性能，补齐缺口与逐枪验收记录；随后进入 M7（`scripts/test_full.sh` 旧测试收敛、离线/双端回归、最终报告与提交）。

## 里程碑状态

| 里程碑 | 状态 | 说明 |
| --- | --- | --- |
| M0 基线/文档 | ✅ 完成 | 基线、文档纠偏、任务书短清单 |
| M1 四枪闭环+退出旧枪模 | ✅ 完成 | t152 双端 56/56；公开拦截；本地四枪完整版 |
| M2 旧枪表现剪枝+白名单 | ✅ 完成 | t153 双端 38/38；旧枪模/旧枪声/旧别名删除；近战独立 FP/TP；32 枪白名单与本地 bundle；公开 2.88MB / 本地 48.94MB |
| M3 单机化剪枝/个人战绩/本地化 | ✅ 完成 | t154 双端 40/40；虚拟榜单/玩家聊天移除，Bot 无线电保留；个人战绩中心+模式/武器/20 场/成就；SAVE_VERSION=5；公开 2.84MB / 本地 48.90MB |
| M4 本地档案优先/云备份 | ✅ 完成 | t155 双端 27/27；本地档案默认+离线备份码/导入撤销；账号初始化 80ms 延后非阻塞；旧 ntfy 上传/自动同步移除仅只读旧云档恢复；可选持久化云后端；公开 2.85MB / 本地 48.91MB |
| M5 WebGPU 最小真实原型 | ✅ 完成 | t156 36/36；Three r180 官方 WebGPURenderer 真实 TaCZ m4a1+Bot+沙漠小镇片段，WebGL2 forceWebGL 对照、benchmark、device lost/失败回退、RenderCore 可选 runtime 与状态；公开 2.86MB / 本地 48.92MB / 原型 1.77MB（均不入库）；主游戏默认 WebGL2 |
| M6 24–36 把官方枪逐一验收 | 🔄 下一步 | 32 枪资源已在 M2 落地，M6 补逐枪深测（配件/换弹/全事件/双端矩阵） |
| M7 集成验收/离线/报告 | ⏳ 待办 | — |

## 重要约束记录

- 公开仓库/公开构建/Release/线上不包含 TaCZ 原始受限资源；资源只进 `.tacz-cache/`、`dist-local/`。
- 正式战斗无资源时明确提示导入，不再静默回退旧程序化枪模；开发占位必须显式标记且不进发布构建。
- 每个里程碑收尾：相关测试 → `bash scripts/build.sh` → 查差异 → 更新本文件 → commit → 继续。
