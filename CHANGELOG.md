# 更新日志（CHANGELOG）

> 格式：按批次倒序（最新在上）。版本 tag 与线上 release 对应关系见 `docs/RELEASES.md`。
> 第 81 批起有可靠记录；更早历史未归档进 Git（v88 之前无源码快照）。

## v96.9 — M8.3–M8.11 第一人称系统收尾并正式发布（2026-12-30）
- **M8.3 构图/校准（`src/g8_tacz_core.js`、`src/g8_tacz.js`）**：骨骼旋转改为 TaCZ Bedrock 约定 `Euler('ZYX')` 的 `(-x,+y,-z)` 并保留 `restRotDeg`（动画采样同约定）；新增 `_calibrateFirstPerson(geo, att, gun)`，按真实可见网格包围盒（过滤 `taczHelper`/隐藏祖先）解析右手握把（`grip_lower/grip/...`）、瞄具（独立瞄具网格中心/机瞄骨骼顶部共轴/中轴最高点兜底）、枪口（muzzle 骨骼+枪口附件/枪管代理前端）与左手护木/前握把位置；`WeaponAnchor` 以真实握把为原点，`hold` 腰射/ADS 姿态按枪型给出；安装独立瞄具后隐藏原机瞄（后照门/准星等可见网格）。
- **M8.4 动态枪口**：`makeFirstPerson` 记录 `muzzleNode`（真实 muzzle 骨骼/附件前端/自定义 marker），`updateFirstPerson` 每帧按世界矩阵更新 `rec.muzzle.position`；枪口火光/烟雾/弹道改为读取实时 `rec.muzzle`，消音器等枪口附件安装后火光基准随附件前移。
- **M8.5 ADS 动态对齐**：每帧将真实 `sightNode` 世界坐标转 `WeaponAnchor` 本地并对相机轴做补偿（含动画 root 偏移），机瞄/红点/ACOG/狙击镜在各姿态下投影居中；离镜恢复腰射位；不改射击 ray/伤害/后坐/yaw/pitch。附属 `presentationKey` 对配件列表排序，避免同套装不同顺序重复重建。
- **M8.6 第一人称手臂**：新增程序化 `_makeHandGeo`/`_makeForearmGeo`/`_buildHandRig`/`_updateHandRig`，左右手+双前臂单材质顶点色合并（4 draw call），右手贴握把、左手护木/前握把；换弹时左手跟随弹匣/枪栓过渡并回位，单手持枪冲刺略收；不依赖外部手臂模型。
- **M8.7 全屏与 Pointer Lock 分离（`src/g4_game.js`、`src/g5_ui.js`）**：`requestFullscreenSafe/requestPointerLockSafe/isPointerLocked`；桌面端仅 Pointer Lock 成功后才响应鼠标视角/开火/右键 ADS；`UI.deployGo` 在真实点击手势内调用 `onBattleLaunchGesture()` 分别申请全屏（按设置）与鼠标锁；失锁/失败进入「鼠标未锁定」暂停提示并可「重新捕获鼠标」；打开任何战斗弹窗主动释放指针锁、关闭后手势内重锁；战斗区域屏蔽右键菜单。headless 测试用 `isPointerLocked` 桩适配（t160）。
- **M8.8 删除第一人称墙体避让**：移除 `syncViewmodel` 中向 TaCZ 传递 `_wallBlockVis` 的贴墙收枪与 `updateFirstPerson` 对应偏移；第三人称角色持枪收枪改名 `_tpGunTuck*` 仅作用于角色模型动画（`src/g3_actors.js`），第一人称不再回正/收枪。
- **M8.9 删除胶片颗粒**：`GFX_PRESETS` 移除 `grain` 字段与文案提及；SMAA 合成 shader 删除 `uGrain/uTime` 与颗粒函数，`_applyPostPreset`/uniform 同步清理。
- **M8.10 BF2 昵称池（`src/g1_data.js`）**：新增 `BF2_BOT_NAMES`（社区 ID、保留原大小写/空格/标点）与 `G.BF2_BOT_NAMES`；中文 Bot 28% 概率从固定池无重复抽取，不挤占其他语言池。
- **测试**：`t162` M8.0 3/3、M8.1 5/5、M8.2 9/9；`t163_v96_m8_fixes.mjs` M8.3–M8.6 **13/13**；`t157` 31 枪逐枪双端 **35/35**；`t160` PC 提示/输入 **18/18**；t153 38/38、t154 40/40、t155 27/27、t158 18/18、t159 8/8、t161 51/51。
- **发布**：commit `2dc62be`；package `96.9.0`；tag `v96.9`；GitHub Release v96.9；线上 `app_17mdm67kryn` release `7724892849854385434` finished；公开构建 `使命行动.html` **2,931,369 字节** SHA-256 `c46a959e0911b20c0477a91d5d721f8570e92c2d5a952d8a140c995ef82525e5`；本地 31 枪完整版 48,170,221 字节（sha256 `f313886d...`，仅私有交付，不入库/不线上）。

## v96-M8.2 — 第一人称移动抖动修复（2026-12-28，已并入 v96.9）
- **移动状态机稳定化**：`src/g8_tacz.js` 帧时长钳制 `0..0.05s`；行走判定改 0.32 进入/0.16 退出 + 0.14s 保持迟滞；冲刺视觉 0.34/0.18 迟滞；ADS 0.72/0.56 迟滞，消除贴墙/减速/开镜边界的 walk↔idle、run↔walk、ADS 闪切。
- **去除 14Hz 高频抖动的根因**：anchor 额外 bob 由 `sin(bobT*9.5)` 改为低频 `cos(bobT)`/`sin(2*bobT)` 极小整体反馈（0.0018/0.0015m，ADS×0.16、冲刺×0.45），骨骼动作继续由 TaCZ 原始 walk/run/ADS 动画负责；Animator 保持每帧单次 update，删除末帧重复采样/应用。实测 M4A1 行走 30s：anchor Y 范围 0.0086→0.0026m、最大单帧ΔY 0.0038→0.00037m；ADS 行走 Y 范围 0.0004m。
- **测试**：`t162` M8.2 9/9 PASS（静止/慢走/行走/冲刺/行走静止交替/行走 ADS/ADS 静止/行走射击/行走换弹/行走切枪各 30s + 异常 dt 防护）。

## v96-M8.1 — 第一人称生命周期门控（2026-12-28，开发分支，进行中）
- **死亡/观战/复活/退出**：`TaczRuntime` 新增 `setFirstPersonVisible/onPlayerDeath/onPlayerRespawn/releaseFirstPerson`；`updateFirstPerson` 仅 `p.alive && game.state==='battle' && game.subState==='playing' && !game.paused` 时推进/显示，否则隐藏并冻结 Animator，不每帧销毁。`Game.onKill` 玩家真实死亡路径当帧调用生命周期（隐藏枪械/手臂/火光、清 ADS/换弹/开火），`startSpectate`/`endMatch` 同步隐藏，`doRespawn` 复位后同展示键复用 Anchor 并从 idle 播 draw，展示键变化才重建；退出战斗沿用 `releaseFirstPerson`。
- **测试**：`t162_v96_m8_fp.mjs` M8.1 5/5 PASS（真实 `Game.onKill` 当帧隐藏/清状态/1 Anchor、死亡镜头与观战冻结、5 次连续复活无重复、展示键变化重建、第三人称仅隐藏不销毁）。

## v96-M8.0 — 第一人称诊断环境（2026-12-28，开发分支，进行中）
- **M8.0 诊断**：`src/g8_tacz.js` 新增默认关闭的 `TaczRuntime.setDebug/debugStart/debugStop/debugFrames/debugSnapshot`，环形缓冲记录 `alive/subState/paused/speedNow/bobT/adsK/reloading/switchT/state/clip/animTime/finished/anchorPos/anchorRot/camPos/camRot/muzzleWorld/pointerLocked` 等字段；可开关 `Viewmodel Debug` 3D 覆盖层（Anchor 轴、模型包围盒、muzzle/sight/左右握把 locator）及底部状态面板；默认关闭且不逐帧打印 console。`src/g1_data.js`/`src/g5_ui.js` 增加设置项 `vmDebug`（默认 false）。
- **诊断结论（修改前实测 M4A1）**：行走/冲刺时 `WeaponAnchor` 额外 bob 用 `sin(p.bobT*9.5)`，在 60fps 下约 14Hz 高频摆动（xRange≈0.0086m、单帧Δy≈0.0038m），与相机 bob 不同频叠加；构成移动枪械抖动的直接根因。M8.2 将改轻量低频整体反馈并加移动迟滞。
- **测试/构建**：新增 `tests/regression/t162_v96_m8_fp.mjs`（逐步扩展至 M8.6）；构建本地 31 枪完整版与公开版，通过后提交。

## v96-M7.3 — 大厅入口重排、本地生涯排行榜与皮肤并入枪械改装（2026-12-28，开发分支）
- **大厅入口重排（`src/02_ui.html`、`src/g5_ui.js`、`src/01_head.html`）**：主按钮区 `.mBtns` 改为「快速作战 / 排位赛 / 训练场 / 排行榜 / 每日任务」——用「排行榜」替换旧「配装」、用「每日任务」替换旧「生存模式」，并按用户要求将每日任务与训练场顺序调换；删除 `btnLoadout2`、`btnSurvival`，原 `btnDaily` 唯一移入主区，可领时副标签显示「N 可领」并加 `.hasDailyReady` 高亮。右侧 `.mSide` 删除 `btnSkins`（含 `skinBadge`）与 `btnDaily`，四组标题为 `干员军械 / 个人档案 / 成长中心 / 设置与管理`，前三位固定为「角色 → 背包 → 枪械改装」。
- **本地生涯排行榜（`openRankBoard`）**：只读 `G.S` / `G.S.stats` 真实本地数据——玩家 KPI 卡（等级/段位/场次/胜率/K-D/历史最高 RP）、个人最佳纪录（最佳单局击杀、单局最高得分、最长连杀、生存最高波）、模式榜（按累计得分→击杀→胜场）、武器击杀榜前 10（带占比进度条）、最近 20 场内最佳 5 场、空态提示；底部可跳「个人战绩中心」；明确标注单机本地、不含联网玩家、不生成虚构档案，无「人机」「旧榜单」字样。
- **枪械皮肤并入枪械改装（`openGunsmith` / `openSkins`）**：枪械改装左侧分类由 6 个扩为 7 个（6 配件 + 第 7 项「🎨 枪械皮肤」），以同一面板切换；皮肤页展示 320 款皮肤卡片与像素缩略图、全部/动态/静态数量统计、标签筛选、随机装备/恢复原厂，点击卡片立即写 `S.skins` 与 localStorage；右栏保留 360° 模型预览与动态说明；侧栏 `btnGunsmith` 无参重进回到瞄准镜分类，`openSkins(wid)` 兼容转发至合并面板且保留滚动位置，背包皮肤按钮直达锁定枪械；近战武器跳过 3D 预览并提示；未改 31 枪白名单、配件逻辑、武器平衡与单机化。
- **测试/构建**：新增 `tests/regression/t161_v96_m73_lobby.mjs` **51/51 PASS**（`tests/logs/v96_m73_t161.log`）；`t154` 同步分组期望后 **40/40 PASS**；`bash scripts/test_full.sh` **9/9 PASS**（`tests/logs/full_20261228_012531.log` / `.summary.txt`；t153 38、t154 40、t155 27、t156 36、t157 35、t158 18、t159 8、t160 18、t161 51）；`bash scripts/test_smoke.sh` **9/9 PASS**（`tests/logs/v96_m73_smoke.log`）；`tacz_core.test.mjs` 8/8、`server/cloud-sync.test.mjs` 1/1、`check.sh` 通过；公开 `使命行动.html` 2,882,249 字节 SHA-256 `4426885bc2c9fb2973c2ce261df714ad974c73e9d5438b4a92a4763d18870192`；本地 31 枪完整版 48,121,101 字节 SHA-256 `2dfa78379f320a6949788b78ca83a34bd84143024b056d6682be4c15976d8f38`（gitignore）；WebGPU 原型 1,786,597 字节 SHA-256 `59a946caf573617ecc8e70cb65b4b07fdeea872b113be6fccf8ef6603c10a9e2`（gitignore）；package 96.7.2；`test_smoke.sh`/`test_full.sh` 默认列表扩为 t153–t161，`docs/TESTING.md` 同步。
- **GitHub/CI**：M7.3 提交 `e9e8e90` 已 push 到 `origin/feature/v96-core-modernization`；GitHub Actions run `52148652999`（commit `e9e8e90`）**PASS**（check-and-build 含云后端与 TaCZ 核心单测 + smoke 6m0s；公开环境 smoke 9/9：t153 14/14+1 SKIP、t154 29/29+1 SKIP、t155 22/22+1 SKIP、t156 20/20+2 SKIP、t157 5/5、t158 5/5+1 SKIP、t159 3/3+1 SKIP、t160 5/5+2 SKIP、t161 47/47+1 SKIP；本地全量 9/9）。
- **边界**：未改 `main`、未移动 `v96` tag、未线上发布；31 枪私有本地构建仅云电脑私有交付；M7.3 后暂停新增功能，等待真实设备 D1–D8。

## v96-M7.2 — 电脑端取消游戏内操作提示（2026-12-28，开发分支）
- **取消电脑端操作提示 toast**：`src/g4_game.js` 移除右键开镜/收镜 toast（「🔭 开镜」「开镜关闭」）、双击 W「🏃 奔跑！」、长按 G「🔥 手雷已握紧 · 松开 G 投出」toast；视角切换 toast 仅 `isTouch` 触屏端显示；配装切换 toast、海克斯能量 +1 toast、连杀奖励就绪 toast 在 PC 端去掉键位括注（按 ~ / 按 Alt / 按 E），事件内容本身保留。
- **清理其余 PC 游戏内键位文案**：`src/g4_vehicles.js` PC 登车 toast 仅保留「已登上『载具名』」，右键/HUD 共享的 0.5× 变焦 toast 仅在触屏端显示，地狱火锁定 toast PC 去掉「左键发射」，无车提示去掉「按 F / 点『上车』」；`src/g5_ui.js` 载具 HUD PC 不再显示「左键开火 · 1/2/3 切武器 · 右键变焦 · F 下车」，近车/装甲开场提示去掉 F/点击键位，配装提示条 PC 去掉「按 ~ 切换 / ~ 继续切换」（仍保留阵亡重生后显示 5 秒与配装信息）。
- **保留与边界**：事件/战斗类提示（击杀、配装确认、海克斯、连杀、拾取等）与手机端触控按钮、触屏视角/变焦提示均保留；未改 31 枪白名单、武器平衡、单机化、`g8_tacz*` 缓存逻辑；未覆盖 main、未移动 `v96` tag、未线上发布。
- **回归测试（`tests/regression/t160_v96_m72_pc_hints.mjs`，18/18 PASS）**：静态断言公开构建/源码不再包含已移除提示文案与 PC 键位文案；本地 31 枪完整版桌面真实 TDM 开局输入模拟（右键开/收镜、双击 W 奔跑、长按 G 握雷、V 切换视角、载具变焦全部生效、0 toast、0 错误；配装条保留配装信息无键位；事件类配装 toast 保留；`#pcHint`/`#autoHint` 隐藏）；手机端触屏 HUD/「开镜」按钮正常且视角/变焦提示保留；无本地 31 枪完整版时公开段 **5/5 + 2 SKIP**（不伪造通过）。
- **测试/构建**：`tacz_core.test.mjs` 8/8、`server/cloud-sync.test.mjs` 1/1；`bash scripts/test_smoke.sh` **8/8 PASS**（`tests/logs/v96_m72_smoke.log`）；`bash scripts/test_full.sh` **8/8 PASS**（`tests/logs/full_20261228_003710.log` / `.summary.txt`；t153 38、t154 40、t155 27、t156 36、t157 35、t158 18、t159 8、t160 18）；公开 `使命行动.html` 2,867,948 字节 SHA-256 `f375830d0a831786a3a83fb293ddc058d16cd769a9cbf4ad3a03356a9294f27e`；本地 31 枪完整版 48,106,800 字节 SHA-256 `28ee04592fac083431f3a5f65c60328086c2027ffa1e78130b479a8a9e8cf9cb`（gitignore）；WebGPU 原型 1,786,597 字节 SHA-256 `59a946caf573617ecc8e70cb65b4b07fdeea872b113be6fccf8ef6603c10a9e2`；package 96.7.1；`test_smoke.sh`/`test_full.sh` 默认列表扩为 t153–t160，`docs/TESTING.md` 同步。
- **GitHub/CI**：M7.2 提交 `6ff1d84` 已 push 到 `origin/feature/v96-core-modernization`；GitHub Actions run `52140409814` **PASS**（check-and-build 19s + smoke 4m8s；公开环境 smoke 8/8：t153 14/14+1 SKIP、t154 29/29+1 SKIP、t155 22/22+1 SKIP、t156 20/20+2 SKIP、t157 5/5、t158 5/5+1 SKIP、t159 3/3+1 SKIP、t160 5/5+2 SKIP；本地全量 8/8）。

## v96-M7.1 — 贴图缓存加固、真实官方 JAR 导入与全模式 Smoke 收尾（2026-12-27，开发分支）
- **TaCZ `_texCache` 修复（`src/g8_tacz_core.js`、`src/g8_tacz.js`）**：默认有界 `maxEntries=128 / maxBytes=8MB`（按源字符串 `length*2` 估算）；完整资源键 = 双 32-bit 全源哈希 + 长度 + cacheKey/lod/aniso，桶内逐条 `rec.src===src` 比对，理论碰撞以 `~n` 分桶不覆盖并计 `collisions`；LRU 淘汰仅清理无 owner 保护条目且跳过新插入贴图；正式枪械贴图 owner `gun:<id>:hi|lod`、配件 owner `att:<ns>:<id>`，`protect:true`；`clearCache()` 默认跳过受保护贴图并返回 `{removed,kept,disposed,forced,stats}`，`{force:true}` 才全量释放；新增 `texCacheStats/configureTexCache/releaseTextureOwner`，`TaczRuntime.stats().texCache` 暴露统计。不释放仍在用正式枪械/配件贴图。
- **真实官方 TaCZ JAR 导入验证（`tests/regression/t158_v96_m71.mjs` 18/18）**：官方 `b971bad7` 默认枪包原始文件打包 JAR（61,276,881B，SHA-256 `140c30dae63dd516a22bd46a48451334d9ef306e3eba02c09c8baeecbb54345c`，仅本地 gitignore）。修复刷新恢复真 bug：`_loadCachedBundle` 调用不存在的 `this.missingActive()` → `this.activeMissing()`；去掉无用的整包 `g._bundle` 引用；`registerBundle` 元数据去重，重复导入 `bundles=1`。实测真实浏览器：首次导入 31 枪、820 shared sounds、36 shared attachments、cacheState=saved、0 错误、IDB 1 条约 35MB；重复导入成功、事件引用不增、贴图缓存不增 entries、IDB 保持 1；同页 reload 与干净进程同 profile 均恢复 31 枪（restored、模型可构建、0 错误）；清除后重开 empty/0 枪/缺 31/IDB 无残留；GC 堆 8→64→68→70–71→8MB（重复导入增量 4MB，<25%）。
- **全模式轻量 Smoke（`tests/regression/t159_v96_m71_modes.mjs` 8/8）**：列出并逐一验证当前全部 14 模式 `tdm dom sd koth kc ffa gg sniper melee pistol shotgun surv war armor`；公开无资源版 14 模式全部拦截；本地 31 枪完整版逐一初始化+2 帧+退出，检查玩家/队伍、Bot 数（7/1/23/15）、武器池、模式状态、noSkills/noHex/ggFair、第一人称视模、退出清理；全模式后缓存 entries 10→40、bytes 191,592→1,067,280、protectedEntries=entries、hits 376、evictions 0、overCap=false，默认 `clearCache()` removed=0；0 错误/0 页面异常。
- **文档与构建流程**：最终报告 M1 四枪按 t152 修正为 `m4a1→m4a1、mp5→hk_mp5a5、awm→ai_awp、glock→glock_17`；D5 改为公开无资源版仅验证离线大厅/设置/档案/UI 与资源拦截，不执行正式战斗，触控与 31 枪战斗由本地 31 枪完整版（D6）验证；新增 `scripts/build_local.sh`/`npm run build:local`（默认 bundle `.tacz-cache/bundles/v96-m6.bundle.json` → `dist-local/mission-action-v96-m6.html`，校验 31 枪并打印 SHA-256；私有产物仅云电脑私有交付，不入公开渠道）；`test_smoke.sh`/`test_full.sh` 默认列表加入 t158/t159；README/TESTING/CHECKLIST 同步。
- **构建与边界**：公开 `使命行动.html` 2,868,458 字节 SHA-256 `121b9b31918deed923b0add09d6207d4254a248fdb04930528e81303b2e462b3`；本地 31 枪完整版 48,107,310 字节 SHA-256 `c9a761b074e7b7c3299b0b203b7a3142d65f40a06c8fcd6c8b9d58f5f52d50db`（gitignore）；WebGPU 原型 1,786,597 字节 SHA-256 `59a946caf573617ecc8e70cb65b4b07fdeea872b113be6fccf8ef6603c10a9e2`（M7.1 共享核心重建，t156 36/36，不入库）；package 96.7.0；不改 31 枪白名单/武器平衡/单机化；未覆盖 main/未移动 v96 tag/未线上发布；最终全量/冒烟日志 `tests/logs/full_20261227_232452.log` / `.summary.txt`、`tests/logs/v96_m71_smoke_final.log`；完成后暂停新功能等待 D1–D8 实机。
- **GitHub/CI**：M7.1 提交 `3509420` 已 push 到 `origin/feature/v96-core-modernization`；GitHub Actions run `52133143177` **PASS**（check-and-build 17s + smoke 4m3s；公开环境 smoke 7/7：t153 14/14+1 SKIP、t154 29/29+1 SKIP、t155 22/22+1 SKIP、t156 20/20+2 SKIP、t157 5/5、t158 5/5+1 SKIP、t159 3/3+1 SKIP；本地全量 7/7）。

## v96-M7 — 最终集成验收、CI 兼容与交付收口（2026-12-27，开发分支）
- **全量/冒烟/专项**：`bash scripts/test_full.sh` 最终 **5/5 PASS**（t153 38/38、t154 40/40、t155 27/27、t156 36/36、t157 35/35；`tests/logs/full_20261227_205417.log/.summary.txt`）；`scripts/test_smoke.sh` 最终复跑 **5/5 PASS**（check+公开/原型构建后同五项 38/40/27/36/35；`tests/logs/v96_m7_smoke_final.log`）；`server/cloud-sync.test.mjs` 1/1、`tests/tacz/tacz_core.test.mjs` 5/5；应用构建公开 `使命行动.html` 2,861,480 字节 SHA-256 `9e7fcec86338682f8edfccc615fc8b05f17da8054432c0627b3f1e9c74796a9e`（与 M6 一致）。
- **测试脚本收敛**：`scripts/test_full.sh` 默认 v96 套件 t153–t157（旧 t102–t151 断言 v95 已删行为，不默认执行也不伪造通过），本地存在 `dist-local/mission-action-v96-m6.html` 时自动 export `COD_TACZ_TEST_HTML`；t153/t154/t155/t157 默认本地构建统一 M6 31 枪完整版；公开/CI 无资源自动 `SKIP` 本地段。
- **CI 兼容（t156）**：无 `dist-local/mission-action-webgpu-proto.html` 时明确 `SKIP` 原型产物断言与原型独立页整段，公开静态/桌面/手机/RenderCore 断言完整执行；修复 M5/M6 CI 在公开仓库因缺本地原型产物而失败 3 项的问题（本地有原型仍 36/36）。
- **t157 三轮进退稳定性测试修订（不改游戏逻辑）**：首跑手机端 `texDelta23=+23` 经探针定位为会话级共享 `TaczCore._texCache` 有界首次懒加载（每轮随机 Bot 枪/配件/瞄具 + 回大厅 `randomizeMenuSquad` 随机 4 枪首次上传贴图；`geo=84` 稳定、退出清理正常、非泄漏）。三轮段临时固定 Bot/配件/瞄具/枪皮/大厅轮换后隔离一次性懒加载，双端复跑 **35/35 PASS**（`tests/logs/v96_m7_t157.log`）且最终全量 35/35；逐枪段与游戏随机行为不变。
- **文档与清单**：`docs/TESTING.md` 重写为 v96 指南；新建 `docs/V96_FINAL_REPORT.md`（最终报告：基线/最终 commit、构建大小与 SHA-256、三条主线完成项、31 枪逐枪验收引用、离线/迁移结果、WebGPU 数据与 SwiftShader 边界、全量测试与未完成事项）与 `docs/V96_REAL_DEVICE_CHECKLIST.md`（Windows RTX 4080 / Android / iOS D1–D8 待实机步骤与记录模板）；`docs/TACZ_WEAPON_ROSTER.md` §5、`docs/V96_PROGRESS.md`、`docs/HANDOFF.md`、`docs/RELEASES.md` 同步 M7。
- **边界**：未线上发布/未覆盖 `app_17mdm67kryn`/未建 Release/未移动 `v96` tag/未合并 main；TaCZ 受限资源不入库；真实 GPU/真机性能与稳定性待实机，SwiftShader 自动化数据不作真实性能结论；package 版本保持 `96.6.0`（M7 无 src 改动）。
- **GitHub/CI**：M7 提交 `33399a1` 已 push 到 `origin/feature/v96-core-modernization`；GitHub Actions run `52114355633` **PASS**（check-and-build + smoke 5/5；公开环境 t153 14/14+1 SKIP、t154 29/29+1 SKIP、t155 22/22+1 SKIP、t156 20/20+2 SKIP、t157 5/5+1 SKIP）。

## v96-M6 — 31 把官方 TaCZ 精选枪逐枪深验 + 配件挂载/ADS 修复（2026-12-27，开发分支）
- **白名单定稿 31 把**：8 突击 / 7 冲锋 / 3 轻机 / 3 狙击 / 4 射手 / 1 霰弹 / 5 手枪（24–36 区间）。`doublebarrel→db_long` 官方全模型/LOD 无任何可用可见或可挂载常用配件（仅 3 个无模型/无骨骼 extended_mag，全部 skipped），按“数量服从质量、不降标准凑数”移出正式 `TACZ_WEAPON_MAP`/`WEAPONS`，`migrateWeaponId('doublebarrel') → 'aa12'`，`TaczRuntime.resolveId('doublebarrel') === null`，历史战绩不改写；公开缺资源弹窗动态列 31 把。
- **第三人称 LOD 配件挂载通用修复**：`src/g8_tacz.js` 扩展 `SLOT_BONES` 别名（`positioning_attachment`、`muzzle_flash`、`ld_grip`、`ld_stock`/`Stock`、`laser`、`mag_standard`）；新增 `_disposeGunGeo`、`_actorFit`；`buildActorGun` 在请求配件但 LOD 一个也挂不上时回退官方全模型再挂载（不写单枪特例），`userData.attachments` 记录 attached/skipped/requested/fallback 与 `lodFallback`。31 枪 TP 均至少挂载 1 个真实可见非 integrated 配件，0 枪触发 fallback。
- **5 手枪 ADS 状态修复**：无独立 `ADS_up/ADS_down` 的手枪开镜时状态机因当前即 `static_idle` 未写入 `nextState`，停在 `idle`；修复为进入 `ads` + `static_idle` 姿态保持，松镜回落 `idle`（26 把有独立 ADS clip 不受影响）。
- **逐枪深验**：新增 `tests/regression/t157_v96_m6.mjs` 双端 **35/35 PASS**：31/31 资源就绪、核心 OGG（shoot/shoot_3p/silence/silence_3p + 战术/空仓换弹事件音）逐枪解码、FP/TP 模型与配件、draw→idle、玩家开火扣弹+火光+OGG、战术/空仓换弹真实 clip+事件音（0.8s 观测窗覆盖 RPK 0.533s 首个可听事件）+回落、put_away、Bot setWeapon→fireAt 实射+TPS OGG、31 枪急速轮切+真实槽位切换、3 轮反复进退几何/贴图稳定、退出释放、双端 0 错误/0 解码失败。矩阵与截图写入 gitignore 的 `tests/logs/`、`tests/screenshots/`；逐枪验收表见 `docs/TACZ_WEAPON_ROSTER.md` §5。
- **本地包/构建/测试**：`.tacz-cache/bundles/v96-m6.bundle.json` 31 枪 45,238,961 字节（不入库）；本地 `dist-local/mission-action-v96-m6.html` 48,100,332 字节；公开 `使命行动.html` 2,861,480 字节 SHA-256 `9e7fcec86338682f8edfccc615fc8b05f17da8054432c0627b3f1e9c74796a9e`（零 TaCZ/OGG 资源）；`t153_v96_m2.mjs` 同步 31 枪；`scripts/test_smoke.sh` 加 t157，`scripts/test_full.sh` 收敛为 v96 t153–t157；package 96.6.0。

## v96-M5 — WebGPU 最小真实原型 + RenderCore 可选后端（2026-12-27，开发分支）
- **独立原型**：`src/webgpu_proto/entry.js` / `index.template.html` + `scripts/build_webgpu_proto.mjs`（esbuild 打包，`three@0.180.0` 官方 `three/webgpu` `WebGPURenderer`）；仅输出本地 `dist-local/mission-action-webgpu-proto.html`（约 1.77MB，不入库，不进入公开构建）。
- **真实链路**：显式 `navigator.gpu.requestAdapter()` → `adapter.requestDevice()` → `WebGPURenderer({canvas, device})` → WebGPU 后端 `getContext('webgpu')`/`configure()`/depth/render pass/command buffer；`device.lost` + `uncapturederror` 监听；`?backend=webgl` 用同一 r180 `forceWebGL:true` 做同场景 WebGL2 对照。
- **真实场景**：TaCZ 官方 m4a1（81 骨骼 / 37 网格 / 9466 三角 / 128×128 贴图 / idle 姿态）、Bot 士兵、按 `layDesert` 重建的沙漠小镇片段（16×14×6.5）、透视相机 + 基础灯光 + ACES 色调映射；145 网格 / 21,330 三角 / 43 材质；WebGPU 与 WebGL2 双端截图均正常且平均色接近。
- **失败/丢失恢复**：`device.lost` → 销毁旧 renderer → 重建新 canvas → 恢复 WebGL2 继续渲染；`requestAdapter()` 返回 null 自动回退 WebGL2；benchmark 输出 CPU avg/P50/P95/P99、GPU 队列等待（可测时）、Draw/Triangles/纹理/几何体/适配器信息（SwiftShader 仅自动化链路验证，不作真实 GPU 性能结论，真实 GPU 待实机）。
- **RenderCore**：`src/g8_render.js` 新增 `preferredBackend`（默认 webgl）、`resolveBackend`、`attachWebGPURuntime/detachWebGPURuntime`、`backendState`、`handleWebGPUDeviceLost`、`rebuildRenderer`、`switchBackend`；失败回退真实 WebGL2 并记录原因；`stats()` 增加后端状态；设置页显示当前后端/WebGPU 原型提示。公开版默认仍稳定 WebGL2，不内嵌 TaCZ/WebGPU 运行时。
- **测试/构建**：新增 `t156_v96_m5.mjs` **36/36 PASS**（`tests/logs/v96_m5_t156.log`）；回归 t155 27/27、t154 40/40、t153 38/38（M5 本地包）；公开 `使命行动.html` 2,859,930 字节 SHA-256 `34a15c23e171658e0c41cfcc8cf40f628a9fc2d69ca184c2d6cb7861b7f9290e`；本地 `dist-local/mission-action-v96-m5.html` 48,918,453 字节；原型 `dist-local/mission-action-webgpu-proto.html` 1,773,347 字节（均不入库）。详见 `docs/V96_WEBGPU_TASKS.md`。

## v96-M4 — 本地档案优先 + 可选云备份（2026-12-27，开发分支）
- **本地档案默认**：`UI.init` 中账号初始化改为 `setTimeout(..., 80)` 延后异步，不阻塞大厅/开局/结算；`persist()` 记录最近保存时间 `G._lastLocalSaveAt`；实测把 `G.Acc.init` 延迟 60 秒时，本地 32 枪完整版仍可离线开局、结算、保存并在刷新后恢复（0 网络请求）。
- **离线本地备份码**：`g1_data.js` 新增 `exportLocalBackup / importLocalBackup / localSaveInfo / hasPreImportSave / restorePreImportBackup`；备份码格式 `CODLOCAL1:` + Base64 UTF-8 JSON；导入前原档自动保存到 `cod_op_save_preimport_v1`，可一键撤销；非法备份码拒绝且不破坏当前存档；支持复制、下载 `.json`。
- **可选云备份与旧 ntfy 收口**：`g6_account.js` 删除 ntfy 上传与自动同步，仅配置 `cod-cloud-api`（`server/cloud-sync.mjs`）时启用持久化云同步；未配置时 `cloudMode=unconfigured`、`syncNow` 立即返回 disabled 不重试；显式登录/找回仍可用 2.6s 超时只读查询旧 ntfy 恢复旧云档（GET only，0 POST）；账号加密备份码可离线新设备导入登录恢复。
- **设置界面**：第二栏改为「💾 本地档案与可选云备份」，新增本地档案信息卡与导出/导入/复制/下载/恢复导入前存档按钮；云区域明确「可选云备份（不参与本地游玩）」及未配置提示；清理旧公共云端中转文案。
- **测试/构建**：新增 `t155_v96_m4.mjs` 双端 **27/27 PASS**（`tests/logs/v96_m4_t155.log`）；回归 t153 38/38、t154 40/40、`node --test server/*.test.mjs` 通过；公开 `使命行动.html` 2,852,000 字节 SHA-256 `6156373c59f0383c27bd2b466778064bb35024d0006bd67ce30c2866860896a5`；本地 `dist-local/mission-action-v96-m4.html` 48,910,523 字节（不入库）。

## v96-M3 — 单机化剪枝 + 个人战绩中心 + 本地化（2026-12-27，开发分支）
- **虚拟榜单彻底删除**：g1 删除周榜/段位榜/随机榜/人机档案生成器（`getWeeklyBoard/getTierBoard/getRandomKillBoard/getBotProfile/getBotProfiles/BOT_LANG_NAMES/RB_METRICS`）；g5 删除 `renderLobbyBoard/openBoards/openLeaderboard/openBotProfile`；02_ui 删除 `#lobbyBoard/btnLobbyBoard/btnBoards`；`syncWeek` 不再生成排名；`SAVE_VERSION=5`，v4→v5 迁移删除旧档 `board/virtualBoard/hiddenFound/hiddenLog` 并保留全部历史战绩。
- **玩家自由聊天输入删除**：移除 `#chatBar/#btnChatTeam/#btnChatAll/#chatInputBar/#chatInput/#chatSendBtn/#chatCancelBtn` 及 CSS、`openChatInput/closeChatInput/sendChatInput`、KeyJ/KeyK、`playerSendChat`/`_pChatT`/`chatTyping`、触屏/自定义布局 chatBar；保留只读 `#botChat`、`chatPush`/`botEvent`/`scheduleReply`/`updateChat` 与 Bot 自主无线电、行为反馈。
- **个人战绩中心**：重写 `openProfile` —— 6 项核心 KPI、最佳单局与单局最高得分、各模式统计表、全部武器击杀、最近 20 场本地对局（可回放）、30 项成就、更多本地统计；侧栏新增 `btnProfileCenter` 并整理为四组（干员档案/军械库/成长中心/设置与管理）。
- **本地统计扩展**：新增 `peakRp`、`bestScore`、`stats.modeStats`、`stats.bestMatch`；`stats.history` 上限 8 → 20；`endMatch` 写入模式统计与最佳单局/最高 RP；旧档 `modePlays` 回填 `modeStats`。
- **本地化**：快速匹配→快速作战；多人对战→Bot PvP 对战；重新随机匹配→重新生成阵容/开始新对局；排位浮层改为本地 Bot 模拟排位（非联网对战/取消排位）；部署页注明本地单机 Bot 对战；保留排位赛、RP/段位/赛季/通行证/任务/签到/成就/抽奖/军需箱/收藏背包/改装。
- **测试/构建**：`t154_v96_m3.mjs` 双端 **40/40 PASS**（`tests/logs/v96_m3_t154.log`），含公开版离线网络仿真 0 请求、v4→v5 迁移、本地真实 TDM+排位两局结算；公开 `使命行动.html` 2,842,587 字节 SHA-256 `543e2fb0...47ec548`；本地 `dist-local/mission-action-v96-m3.html` 48,901,110 字节（不入库）。

## v96-M2 — 旧枪表现剪枝 + 32 把官方精选白名单（2026-12-27，开发分支）
- **旧程序化枪械表现彻底移除**：删除 `g2_world.js` 的旧 `buildGun`（全部枪械分支/配件/皮肤变体）、`applyWeaponVariant`、旧第一人称 `buildViewmodel`；仅保留非枪械 `buildDogTagMesh` 与独立 `buildMeleeMesh`。`g5_ui.js` 改装预览守卫改为 `G.TaczRuntime`。`g3_actors.js`/`g4_game.js` 接入近战独立第一人称模型与挥砍动画、第三人称模型（替换此前 Bot 近战的 `missingTacz` 占位）。
- **旧枪声合成分支删除**：`g1_data.js` 删除 `case 'gunshot'` 全部合成枪声及无用 `sniper`/`shotgun`/`magOut`/`magIn`/`bolt`；`sfx('gunshot')` 仅转发 `TaczAudio.tryPlay` 后返回，不回退合成；精简 `gunSoundProfile` 仅服务近战/火箭筒等非枪械事件；保留 `shot`/`reload`/`melee`/`rocket` 非枪械用途。
- **严格白名单解析**：`g8_tacz.js` 删除 200+ 旧 `ALIAS`/`NAME_ALIAS` 猜测表，`resolveId` 与本地 ZIP 导入仅认 `TACZ_WEAPON_MAP`；音频 LRU 增加当前持枪主样本 `_pin`，防止手机 96MB 缓存上限下事件音预解码把玩家自身 `shoot` 挤出。
- **32 把正式白名单**（24–36 区间）：8 突击（m4a1/ak47/scarl/hk416/aug/ak12/qbz95/w59_ar46）+ 7 冲锋（mp5/uzi/p90/vector/mp7/ump45/w31_smg08）+ 3 轻机枪（m249/pkm/w59_lmg06）+ 7 狙击/射手（awm/m24/barrett/svd/sks/scarssr/mk14）+ 2 霰弹（aa12/doublebarrel）+ 5 手枪（glock/deagle/m1911/p320/beretta）；全部来自官方 42 模型且核心动作/音效完整；5 把手枪无 ADS clip 沿用 glock idle 兜底；缺 `reload_tactical` 的 m870/spas12/m4s90/rpg7/minigun/m1897/kar98 不纳入。`MODE_WEAPON.gg` 20 级阶梯同步更新；旧存档迁移/类别映射/历史战绩保留兼容。
- **本地资源与构建**：`.tacz-cache/bundles/v96-selected.bundle.json`（43.92 MB，32 枪，0 warnings，不入库）；本地完整版 `dist-local/mission-action-v96-m2.html`（48,943,400 字节）；公开构建 `使命行动.html`（2,884,877 字节，SHA-256 `78480bbc282ea2e1dd1a208a36723c318ed8d972d760e9919ffba1c096b906af`，无 TaCZ/OGG 资源）。
- **测试**：新增 `tests/regression/t153_v96_m2.mjs` 双端 **38/38 PASS**（`tests/logs/v96_m2_t153.log`）；`scripts/test_smoke.sh` 默认改为 t153；旧 t107–t151 仍待 M3/M7 收敛。

## v96-M1 — 四把官方 TaCZ 枪械可玩闭环（2026-12-27，开发分支）
- **正式枪械白名单与迁移**：`ACTIVE_WEAPON_ROSTER = ['m4a1','mp5','awm','glock']`，官方映射 `m4a1→m4a1`、`mp5→hk_mp5a5`、`awm→ai_awp`、`glock→glock_17`；`SAVE_VERSION=4`，`migrateSave` 将旧配装/四组配装/改装/皮肤/通行证枪引用迁移到白名单并保留同名新配置优先，`stats.weaponKills/history` 不改写；`MODE_WEAPON.gg` 收敛为四枪+近战循环并保留空池回退。
- **第一/第三人称真实 TaCZ**：正式路径移除旧程序化枪模调用，玩家与 Bot 仅使用真实官方模型或显式 `missingTacz` 占位；FP 统一真实比例 `0.32`、步枪前移/手枪专用握持；四枪 idle/射击+真实火光/战术与空仓换弹/ADS_up 保持与 ADS_down 回落/H 检视与打断；真实 `put_away` 收枪→`draw` 切枪；第三人称挂枪基准 `(0.38,1.17,-0.28)`，修复角色动画将 TaCZ 挂枪坐标重置覆盖的问题；地面掉落/空投/补给枪与改枪预览/角色预览统一 TaCZ。
- **资源门禁与缓存**：`startBattle` 严格检查四枪资源完整性，缺失时弹窗 `UI.showTaczRequired` 列出四把枪与导入指引并返回 false；设置面板新增 TaCZ 资源状态/导入/清缓存；IndexedDB `tacz_rt_cache_v1` 支持本地 ZIP 导入缓存恢复与清除；官方配件映射（MP5+reddot→`sight_rmr_dot`，AWM+sniper→`scope_standard_8x`）；原始 OGG 预解码/切枪/开火音效实播验证。
- **测试与构建**：新增 `tests/regression/t152_v96_m1.mjs` 双端 **56/56 通过**（公开无资源拦截/迁移/四枪 FP+ADS+换弹+检视+切枪/TP 玩家与 Bot/ZIP 缓存/真实 Bot PvP TDM 打赢至结算/本地存档重载/退出释放/无报错）；`scripts/check.sh`、`scripts/preflight.sh` 通过；`scripts/test_smoke.sh` 默认切为 v96 公开版兼容的 t152（本地有完整版时自动补跑双端完整闭环）。公开构建 **2,932,336 字节**，SHA-256 `9538826d96c36d27c2260f92d8801f039a40478958f65cd5005dd9b51369178c`；本地四枪完整版 `dist-local/mission-action-v96-m1.html` **11,343,974 字节**，SHA-256 `b03b67a786d02000f3d7c93395be688f8a68c0ee728c0141b0f8b74dd109bbdc`（不入库）。尚未覆盖线上应用。

## v96 — 第 96 批（2026-12-27，战地 V 风格击杀骷髅图标）
- **普通击杀**：击杀骷髅头 `G.SKULL_SVG` 改为战地 V 实素材风格白色实体头骨（24×24 单 path + evenodd）：圆大颅顶中央 V 形缺口、两侧颞部凹槽与颧骨、倾斜圆角大眼窝、倒心形鼻孔、4 颗上牙（3 条贯通底缘的牙缝）；`#ffffff` 填充，保留原 22px（手机 18px）、堆叠/动画/2.6s 寿命与位置。
- **爆头击杀**：新增爆头专属 `G.SKULL_SVG_HS`，轮廓与普通版一致，额头中央改为贯通颅顶的闪电形镂空；`.ksItem.hs` 配色由红色 `#ff3b30` 改为参考图橙色 `#f78c0b` 并同步橙色发光阴影；`killSkullIcon(head)` 按 `head` 选择普通/爆头 SVG。
- **测试**：新增 `tests/regression/t151_batch96.mjs` 双端 **18/18**（SVG 结构/7 段子路径、普通 V 缺口与爆头闪电/眼/鼻/3 牙缝 `isPointInFill` 实测、颜色/尺寸/堆叠、200×200 大图与游戏内堆叠截图）；同步更新 `t133_batch82`（**40/0**）、`t141_batch90`（**33/0**），`t124/t125/t110` 复跑通过；`scripts/check.sh` / `preflight.sh` 通过；全量回归 t102–t151 **50/50 全部通过，0 失败**（`tests/logs/full_20261227_141948.log`）；CI 与发布结果见 `docs/HANDOFF.md`。
- **构建与发布**：公开构建 **2,919,591 字节**；SHA-256 `0fd75c0db82560a0a9e8c40fa69100f98dd8ae3486f9e76eac0bd5399a0e6340`；已推送注解 tag `v96`（提交 `2091c7d`）并创建 GitHub Release v96（资产 `mission-action-v96.html` + `.sha256`）；公开无资源版覆盖发布 `app_17mdm67kryn`，线上 release `7723882110268410860` **finished**；详见 `docs/RELEASES.md` / `docs/HANDOFF.md`。

## v95 — 第 95 批（2026-12-27，渲染与 TaCZ 资源基础统一升级）
- **渲染与恢复**：`G.RenderCore` 统一 WebGL2 能力探测、整帧统计、动态分辨率协作及上下文丢失/恢复；WebGPU 只探测不启用。新增双端 WebGL 恢复压力验收。
- **官方模型精确映射**：真实武器库 **76 个配置 → 42 把不同官方 TaCZ 模型**，同族变体共享正确型号；排除 TAC-50→timeless50、M200→mrad 等错误凑数。共享声音/附件池避免逐枪重复 Base64，全量本地 bundle 约 54 MiB。
- **模型与动画**：第一/第三人称接入原始 Bedrock 几何、枢轴、贴图、LOD/muzzle 和动画；六槽配件映射、内嵌弹匣/枪托骨骼显隐、xmag 换弹、H 检视、run/walk/ADS/draw 完整接线。ACOG 分划辅助网格与 `*_pos` 等定位 cube 不再误入普通外观，骨骼挂点保留。
- **原始音频**：按实际取用枪械预解码，其余事件懒解码；PCM LRU 桌面 192 MiB / 触屏 96 MiB。玩家枪声优先级高于其他角色与展示音，高优先级可抢占低声部，解决手机快速切枪时 M249 等枪声被展示音挤掉的问题。
- **真实第三方兼容**：浏览器直接导入 LesRaisins Append Pack 原始 JAR，逐索引识别 `lradd/lrl` 多命名空间；独立环境 76 个条目、37 个可用 shoot 实测；官方预载环境验证跨包声音/动画复用。Modern Warfare Gun Pack v2.0.0 真实 ZIP 已下载校验，CLI **31/31** 转换，t149 浏览器 **24/24**：独立导入 31/31 条目模型/贴图/双视角通过、3 把包内可用 shoot 全解码（其余 28 把缺官方依赖、265 条缺失引用如实登记）；预载官方 42 枪后 31/31 全部取得音源、8/8 代表条目双视角与 shoot 实跑通过，复用官方声音 94 / 动画 6。ARR 资源仅本机验收，不提交、不公开内嵌。
- **资源释放与性能对照**：t150 发现并修复既有实战进退资源泄漏（合批原零件/瞄镜透明片/阴影片/名牌 Sprite 贴图/换枪旧枪/掉落物/空投/补给箱清理，角色像素材质 LRU 上限 512；见 D-013）。8 次进退：桌面几何 214→212、纹理 236→426 收敛（v94 为 298→795 / 258→808）；手机几何 212→220、纹理 225→410（v94 为 294→801 / 257→793）；70 帧采样加载/帧均与 v94 同量级（SwiftShader 单次采样，不宣称真机提速）。
- **工具与交接**：转换器支持通用 namespace、共享池、glTF/缺失音效诊断及 `--report` 轻量报告；新增 `render-matrix.mjs` 从实测 JSON 生成 42 枪矩阵；设置界面可直接选择 ZIP/JAR。持久化任务、技术决策、资源许可、逐枪矩阵、压力报告与 `RENDER_PERF_COMPARISON.json` 均入库。
- **兼容边界**：不执行 Lua；复杂 Molang/粒子时间轴不完整；glTF 动画未支持（含 MW 2 个）；瞄镜折射未实现；长/重枪管为参数化 proxy；第三人称沿用现有角色姿态而非完整 TaCZ 第三人称动画系统；真实硬件 GPU/手机发热续航/30 分钟真机压力未验证。
- **已完成的专项与回归**：核心单测 **5/5**；t144 **35/35**；t146 双端 **24/24**；t147 **24/24**；t148 双端 **16/16**；t149 **24/24**；t150 **26/26**；最终源码全量 **t102–t150 49/49 全部通过，0 失败**（`full_20261227_121128.log`）。公开构建 **2,916,133 字节**，SHA-256 `2f9ec801c01e1b236603c39e1e89d4b0e5be9265000993d867823dec2178ac90`。
- **发布**：最终增量 `d1b8fea` push/PR CI（`52061171500` / `52061177321`）均 **success**；PR #1 合并 main（`14d0139`），注解 tag `v95`；GitHub Release v95（`mission-action-v95.html` + `.sha256`）；公开无资源版覆盖发布 `app_17mdm67kryn`，线上 release `7723849756849736921` **finished**。详见 `docs/HANDOFF.md`、`docs/RELEASES.md`。

## v93 — 第 93 批（2026-12-27，渲染架构 + TaCZ 移植第一阶段，开发分支 / PR 待合并）
- **P0/P1 渲染基础**：新增 `src/g8_render.js`（`G.RenderCore`：WebGL2 后端/能力探测/上下文丢失恢复/整帧 Draw+Triangle 统计/画质建议），接入 `Game.init/loop`；沿用既有动态分辨率与画质分级；WebGPU 仅探测上报不启用（D-001）。
- **P2 通用枪包层**：新增 `src/g8_tacz_core.js`（宽容 JSON、Bedrock geometry 归一、TaCZ 等价骨骼/旋转/UV、Bedrock 动画归一/采样/play/loop/fade/事件、`validateGun`）与 `src/g8_tacz.js`（第一人称独立视模、第三人称 LOD 挂枪、声明式 FSM、本地 ZIP 导入、`G.TaczAudio` 原始 OGG 解码/3D 衰减/低通/声像/节流/声部池/压缩限幅、设置面板导入入口）；`sfx()` 顶部接入原始枪声优先，未映射回退合成；`quitBattle` 释放视模。
- **P3 批量工具**：新增 `tools/tacz/build-bundle.mjs` 与 `src/build.py --tacz-bundle`；官方默认包映射 30/30 枪通过校验（`docs/TA_CZ_COMPAT_MATRIX.md`），本地 4 枪 bundle 在桌面/手机实跑 m4a1 闭环（81 骨骼/9490 三角形/36 clips/95 样本预解码/换弹动画+事件音/切枪/配件/第三人称 LOD）。
- **合规**：公开构建不含 TaCZ 资源（仍 ~2.9MiB），资源仅本机缓存/`dist-local/`（gitignore）；CC BY-NC-ND 4.0 记录在 `docs/ASSET_SOURCES.md`。
- **测试**：新增 `tests/tacz/tacz_core.test.mjs` 5/5；`tests/regression/t144_batch93.mjs` 本地带 bundle 双端 35/0（公开无 bundle 段与合成 ZIP 导入也通过）；`scripts/check.sh` 通过；真实第三方包与真机性能/30 分钟压力未完成（见 `docs/TASK_STATUS.md`）。

## v92 — 第 92 批（2026-12-27，载具装甲 ×3 + 武器槽 + 0.5× 变焦 + 地狱火锁定导弹）
- **地面载具装甲 ×3**：`g1_data.js` `VEHICLES` 中 tank 1600→4800、ifv 1100→3300、mlrs 850→2550（小型突击车 jeep 900 与直升机 heli 900 保持）；`damageVehicle` 伤害倍率不变。实测 120mm 主炮击毁：tank 32 发 / ifv 18 发 / mlrs 13 发（原约 11/6/5 发），jeep 4 发 / heli 5 发。
- **载具武器槽**：新增 `G.VEH_WEAPONS`：tank/ifv `1 主炮 + 2 同轴机枪`（tank 12.7mm 18 伤害/0.085s；ifv 7.62mm 15 伤害/0.075s）；heli `1 30mm 机炮 + 2 火箭弹 + 3 AGM-114 地狱火导弹`；jeep/mlrs 单武器。`vehicleFire(v,actor,isBot,slot)` 按槽位开火，主炮/机炮 `fireCd`、同轴机枪 `mgCd`、火箭 `mainCd`、地狱火 `hellfireCd` **独立冷却互不阻塞**；人机坦克/步战车近距步兵切机枪，人机直升机保留机炮+火箭连携并偶发锁定地狱火。
- **专属音效**：`G.VEH_SFX` 新增 `vehTankMg`（12.7mm 同轴机枪）、`vehIfvMg`（7.62mm 同轴机枪）、`vehHeliMissile`（地狱火点火+长尾啸叫），`sfx` 各写独立合成 case；载具专属音效名共 15 个互不相同。
- **地狱火锁定导弹**：直升机 3 号键 `AGM-114 地狱火导弹`（340 伤害 / 5.4 溅射 / 4.2s 冷却 / 初速 24→48m/s / 转向率 2.9 rad/s / vehMul 1.5）；`updateHeliLock` 自动锁定 0.17 rad 锥内 170m LOS 可见目标（优先敌方载具，其次敌方步兵），0.55s 进度满（HUD `#vehLock` 显示进度/已锁定目标名），锁定后保持锥 0.4 rad / 1.25× 距离，切出 3 号/目标被毁/丢失自动解锁；未锁定可直射；`spawnVehShot` 新增 hellfire 专用模型与 `updateVehShots` 追踪转向/加速/尾迹/爆炸。
- **载具内键位与 0.5× 变焦**：载具中 `1/2/3` 键切武器槽（不再切人物背包；无对应槽被拒绝并提示可用武器）；鼠标右键切换 `0.5× 变焦`（`v.zoomK` 平滑，FOV ×0.5，不改变人物 ADS）；上车/下车重置武器槽/变焦/锁定；下车后步行右键仍为人物单击开镜切换；触屏 `btnADS`/HUD `🔭 0.5×` 在车内同效。
- **载具 HUD**：`#vehHint` 增加可点击武器槽按钮（`data-vslot`，激活高亮，地狱火锁定 🔒）、`🔭 0.5×` 按钮（`data-vzoom`）、当前槽位装填与操作提示；`#vehLock` 居中显示锁定进度/锁定结果；`#vehHint` 用 `width:max-content` 自适应单行，`#hud:has(#vehHint.ride)` 上移 `#protHint` 并隐藏 `#streakBtn`，PC 与手机横屏均不遮挡。
- **测试**：新增 `tests/regression/t143_batch92.mjs`（双端 69 项）；适配 `t133_batch82.mjs`（击毁循环上限 16→80，40/0）；适配 `t136_batch85.mjs`（15 个音效名、逐槽实跑、引擎日志轮询等待，38/0）；`scripts/test_smoke.sh` 默认加入 t143（7 项）；`t141 33/0、t137 49/0、t130 22/0、t132 31/0`；`balance_report --no-match` 0 问题；截图 `t143_pc/mb_tank.png`、`t143_pc/mb_heli_lock.png` 已核对布局。
- 验证与发布：专项 69/0 双端；冒烟 **7/7**；全量 `t102–t143` 全量 `t102–t143` **42/42 全部通过**（`full_20261227_011052.log`）；产物 2,813,871 字节；sha256 `8693c19f0cdf3536d77ef75dd56ec2990f3746437d7fea721f4049359539d633`；线上 release `7723673048683400413`（finished）；tag v92。

## v91 — 第 91 批（2026-12-26，奖励上限 + 枪械改装新左栏 + 冲刺键位与滑铲）
- **抽奖 CP / 强化晶体上限**：`g1_data.js` 新增 `DRAW_CP_MAX=80`、`DRAW_CREDITS_MAX=50`、`MATCH_CREDITS_MAX=25`；`doDraw` 的 CP 奖池改为 `Math.min(DRAW_CP_MAX, rndInt(30,80))`，强化晶体奖池改为 `Math.min(DRAW_CREDITS_MAX, rndInt(20,50))`。
- **单场结算强化晶体上限 25**：`g4_game.endMatch` 的 `creditsGain` 取 `Math.min(G.MATCH_CREDITS_MAX || 25, Math.max(5, ...))`，写入 `G.UI.res.credits`；胜利/失败/平局及模式加成后仍不越界。
- **每月签到第 7/14/21 天强化晶体**：`MONTH_SIGN_REWARDS` 第 7/14/21 天保留原角色/枪皮首项并追加 `{"kind":"credits","amount":50/100/150}`，`desc` 同步「强化晶体 +50/+100/+150」。
- **枪械改装 UI 改版**：`openGunsmith()` 删除「选择枪械」板块与旧横向配件条；左栏 `.gsSlotTabs` 六类配件标签（瞄准镜/枪口/枪管/握把/弹夹/枪托，`data-act="gsSlot"`）→ 下方 `.gsOptList` 仅列当前槽位配件（`data-act="gsPick"`）→ 属性；右栏 360° 模型预览 `#gsPv`、随机改装/恢复原厂保留；`gsPick` 用 `G.gunsmithFor(wid)` 初始化，默认瞄准镜 iron 不再被误存为空；每次打开固定当前背包主武器 `this.gsWid`，换枪请到背包更换主武器。
- **冲刺键位与滑铲**：`g4_game.js` `input.sprintShift/sprintCtrl/sprintStyle`——左 Shift = 双手抱枪冲刺（`sprintStyle=1`）、左 Ctrl = 单手举枪冲刺（`sprintStyle=0`）；keyup 按仍按住的键重算，避免相互覆盖；`updatePlayer` 设 `p._sprintFixedStyle`，`g3_actors.syncSprintStyle()` 固定两套动作之一（第一/第三人称共用）；左 Ctrl 不再直接滑铲，改为按住任一冲刺键 + C 触发滑铲（滑铲中空格可滑铲跳），单独 C 仍蹲下/起身切换；触屏/双击 W/自动冲刺仍保持两套动作交替。帮助文案、姿态行与底部 miniNote 同步。
- **测试稳健性**：`t134_batch83.mjs` 手机云片漂移断言由固定 `wait(600)` 改为轮询等待 `map.clouds.rotation.y` 真正增大（最多 15×200ms），避免 headless 帧调度抖动；改后单跑 36/0。
- **测试**：新增 `tests/regression/t142_batch91.mjs`（双端 36 项：上限常量/400 次抽奖统计/签到三项实际到账/高战绩单场结算封顶/枪械改装六标签与点选持久化/Shift/Ctrl/C 键真实 KeyboardEvent 与第一人称权重/触屏模式兼容）；重写 `t113_batch63.mjs`（28/0 新 UI 双端）；适配 `t106`（37/0）、`t109`（36/0）、`t112`（52/0）、`t124`（28/0）；`scripts/test_smoke.sh` 默认加入 `t142_batch91`（6 项）。
- 验证与发布：专项 36/0 双端；冒烟 **6/6**；全量 `t102–t142` **40/41 一次通过**（仅 `t134_batch83` 手机云片漂移 0.6s 时序抖动，测试改为轮询等待帧推进后单跑 **36/0**）；产物 2,791,818 字节；sha256 `bb2e0572...9ea605`；线上 release `7723644227334654945`（finished）；tag `v91`。

## v90 — 第 90 批（2026-12-26，载具驾驶方式 + 骷髅眼窝间距）
- **载具驾驶改为车体朝向控制**：玩家手动驾驶新增 `v.pManual / v.pThrottle / v.pSteer` 与 `driveVehicle(..., {heading:true})` 分支——`W/↑` 沿车头前进、`S/↓` 直接向车尾自由倒车（车头保持朝前，不再自动掉头 180° 用前进方式后退）；`A/D` 与 `←/→` 只旋转车头方向（同时带动追尾镜头与炮塔朝向），不产生任何平移；转向后松开方向键按住 W 沿新车头方向行驶；倒车+转向仍保持倒车。触屏摇杆上下控制油门（前进/后退）、左右只控制转向。车轮滚动方向按车体有符号前向速度计算，倒车反转。
- **兼容人机 / 自动战斗**：`updatePlayerVehicleAI` 明确 `pManual=false`，人机与智能战斗仍走 `driveVehicle(v,dt,mx,mz)` 世界方向向量分支，行为不变；`enterVehicle` 重置手动输入残留。
- **击杀骷髅眼窝分开**：`G.SKULL_SVG` 两个眼窝各向外移 0.35（中心 9.2 / 14.8，原 9.55 / 14.45 内缘相交 0.1），内缘间距 0.6，头骨轮廓/鼻孔/牙缝/evenodd 镂空保持不变。
- **测试**：新增 `tests/regression/t141_batch90.mjs`（双端 33 项：骷髅路径几何与渲染、键盘/方向键/触屏驾驶、前进/倒车/弧线/组合、人机兼容、步战车通用逻辑），新增预览截图 `t141_skull_pc.png` / `t141_skull_mb.png`；活跃回归共 40 个。
- 验证与发布：专项 33/0 双端；t130 22/0、t132 31/0、t133 40/0、t136 38/0；冒烟 5/5；全量 `t102–t141` **40/40 全部通过**；CI 两次运行 success（`51953293596`、`51953293555`）；tag `v90` = `bd6eb64`，GitHub Release v90 资产齐全；线上 release `7723601065568668904` finished（2,789,359 字节，sha256 `de4ed948...1ffd1b`）。

## v89 — 第 89 批（2026-12-26，工程优化批次：P0–P2 全量落地）
- **P0 持久化云存档**：新增零依赖 Node 后端 `server/cloud-sync.mjs`（文件原子落盘、2MiB 上限、topic 校验、IP 限流、CORS、`/api/health`）与 `Dockerfile`；客户端 `g6_account.js` 优先走 `cod-cloud-api`（`build.py --cloud-api` / `window.COD_CLOUD_API`），不再依赖会过期/限流的公共 ntfy；未配置时保留旧 ntfy 兼容回退。修复新设备仅云端有档时因 `saveScore` 不含 CP 漏恢复（`login` 无条件恢复云端存档）。
- **P0 存档版本迁移**：`G.SAVE_VERSION=3` + `SAVE_MIGRATIONS` + `migrateSave()`（v1→v2 关闭旧战斗辅助；v2→v3 规范化 `hiddenFound/hiddenLog`）；`loadSave` / `mergeSaves` / `applySave` 统一迁移，旧档 fixtures 双端测试。
- **P0 测试可靠性**：`tests/lib/cdp.mjs` 默认注入 mulberry32 固定随机种子（可 `launch({seed})` 覆盖、`seed:false` 关闭）并标记 `navigator.webdriver=true`（自动化环境新手指引不自动弹窗）；新增 `scripts/test_smoke.sh`（t140/t139/t107/t137 四个核心双端测试，约 6–10 分钟）；GitHub Actions 新增 `smoke` job（安装 Chrome + 中文字体）；CI 静态 job 加入 ESLint、preflight、后端单测。
- **P0 AI 交接门禁**：`scripts/preflight.sh` 在改 `src/` 时强制同批更新 `docs/HANDOFF.md / CHANGELOG.md / docs/RELEASES.md / package.json / tests/regression/*`，并阻止构建产物/归档/截图日志进暂存区；本地 commit 前与 CI `check-and-build` 均运行。
- **P1 静态检查与模块拆分**：新增 ESLint 9 高价值正确性规则（`no-redeclare` / `no-undef` / `no-dupe-keys` / `no-unreachable` / `no-constant-condition` / `no-func-assign` / ...）+ `scripts/check.sh` 跨文件顶层声明冲突检查；修复 ESLint 抓到的真实 bug——霜冻弹 `cryoAt` 使用未定义变量 `o`（改 `owner`）、6 个重复翻译键、1 处常量条件；远景 LOD `rigMat` 增加 sRGB 亮度下限 0.24，修复固定种子下 `t128` 深色配件偏暗问题（50/0）。`g4_game.js` 拆为 `g4_setup/g4_game/g4_vehicles/g4_util`，`g5_ui.js` 拆为 `g5_defs/g5_ui/g5_art/g5_boot`，由 `src/build.manifest.json` 接管分组拼接（同组同一 `<script>`，语义不变）。
- **P1 地图质量门禁**：新增 `G.validateMapConnectivity(map)`（主连通域比例、全部出生点/据点/炸弹点/热点可达、基地到目标点寻路、基地到目标平均距离公平度）；35 张地图 + 7 张大战场加宽版共 42 项全部通过。
- **P1 性能可观测性**：新增 `G.Perf`（`lobbyReady` / `mapBuild:<id>` / `battleStart:<mode>` 标记、帧时间采样、`snapshot()` 输出 FPS/帧均/P95/Draw/Tri/Heap）；`?debug=1` 或 `window.COD_DEBUG=true` 显示左下角 `#perfOverlayDebug` 面板。
- **P1 平衡/数据体检**：新增 `scripts/balance_report.mjs`（固定种子的武器分系 DPS/极差、13 模式 rollRoster 有效性、42 地图连通性、奖励池统计、30s 确定性 TDM 自动对局摘要；支持 `--no-match` / `--json` / `--out`；不发送遥测）；报告当前 328 武器 / 13 模式 / 42 地图 0 问题，明确“控制堆量、以数据驱动平衡”。
- **P2 新手指引**：大厅侧栏新增「🧭 新手指引」`btnGuide`，`openGuide/maybeShowGuide` 提供 3 步上手（模式/配装/隐藏奖励）；首次进入自动展示（`navigator.webdriver` 自动化环境跳过，避免打断回归），`localStorage['cod_op_guide_seen_v1']` 记录。
- **P2 GitHub Release / 交付**：新增 `scripts/release_github.sh`（生成 `mission-action-vNN.html` + `.sha256` 并创建/更新 GitHub Release）；新增 `Dockerfile`、`.dockerignore`、`server/README.md`；`package.json` 升至 `89.0.0` 并补 lint/preflight/server/test:server/balance/release 脚本。
- **测试**：新增 `tests/regression/t140_batch89.mjs`（双端 21 项：云后端注册/上传/跨设备恢复、存档迁移、Perf、指引、全地图连通性、平衡脚本）；`tests/regression` 共 39 个。
- 产物：见 `docs/RELEASES.md` / `docs/HANDOFF.md`。

## v88 — 第 88 批（2026-12-26）
- 新增常规/排位地图「星海大学城」`campus`（88×88 urban，教学楼/图书馆/宿舍/食堂/体育馆/操场，入 `STD_MAPS` 与排位池）。
- 新增大厅模式「手枪对决」`pistol`（4v4 / 300s / 40 杀 / 排位）：玩家主副武器为背包副武器手枪（默认 glock）、人机随机手枪、禁技能/海克斯/被动、100 血、禁切配装、仅可拾取手枪、不可占点；大厅模式格高亮。
- 大战场新图「云港物流城」`skyport`（94×94 harbor；大战场 1.45 倍 S=136 时布局自动等比缩放；分拣中心/东西仓库/调度塔台/货运月台/充电站）。
- 装甲模式新图「曜日光伏站·装甲战场」`armorsolar`（200×200；光伏阵列/控制楼/储能舱/检修车间/升压站/瞭望塔/冷却液罐；停机坪 2/1/3/2/2；8 张装甲图编成两两不同）。
- 新增隐藏奖励「未知信号」：每局随机 1 处金色 ❓（带 10m 信标光柱，2.2m 内自动破译）；优先发 5 张隐藏专属名片 `HIDDEN_CARDS`（不进普通随机池/人机/一键解锁/未拥有补发），集齐后继续发未拥有收藏或隐藏馈赠 CP×188 + 强化晶体×88；`hiddenFound`/`hiddenLog` 双端 `mergeSaves` 合并；大厅「❓ 隐藏发现」档案入口（进度角标、剪影、记录）。
- 修复：大战场加宽版新图布局缩放；隐藏提示与信标；旧测试计数断言同步（35 图 / 13 模式）。
- 产物：2,771,146 字节；release `7723529237920369951` finished。

## v87 — 第 87 批
- 角色装备朝向修正：模型正面 `-Z`，背心前板/弹匣袋在 `-Z`、战术背包在 `+Z`（`buildOperator` 与 `buildOperatorRig` 同步）；重型背心肩轭下压、后颈护领后移，上衣/背心下移不挡脸。
- 打针静音：删除 `sfx('med')` 与 `voiceSay('med')`（玩家+人机）；第一人称左臂去白色圆贴与红十字，仅留针眼红点。
- 新增大厅模式「近战对决」`melee`（4v4 / 300s / 40 杀 / 排位）：`MODE_WEAPON.melee` 近战池；`NO_SKILL_MODES` + `ggFair` 统一 100 血无技能/海克斯/被动；`applyMeleeWeapon` 每局/每次复活随机近战；禁拾枪/禁切配装/不显示配装提示；大厅高亮 + 静态文案 12 种同步。
- 重发修复：大厅近战对决入口高亮易找（首版 release `7723494647406873885`，重发 `7723504000788057306`；产物 2,739,695 字节）。

## v86 — 第 86 批
- 装甲模式智能战斗自动上下载具：`playerAutoVehicleOn`/`updatePlayerAutoVehicleScan`/`updatePlayerVehicleAI`（≤46m 选空闲友方载具、3.6m 上车、偏好距离驾驶/追瞄/开火；低血<34% / 被击<62% / 卡住 / 步兵<9.5m 自动下车，带避车冷却与躲避）。
- 奖励系统：`grantRandomMissing` 未拥有补发（名片/枪皮/角色/武器）；`bpRewardsFor`/`doDraw`/`openCrate`/`claimMonthlySign` 优先未拥有并回落；`_bpCache` 每赛季单条。
- 账号同步：`AUTOSYNC_KEY='cod_op_autosync_v1'` 持久化关闭状态；`mergeSaves` 数值 max / 数组并集 / `bpWeapons`/`ach` 并集 / `stats` 逐键 max + history 去重；login/syncNow/pull 先合并，失败 3 次退避重试，online/visibility 自动同步。
- 地图共 32：新增大战场 `oldtown`、装甲 `armorairbase` 赤岩机场（200×200 desert，跑道/机库/塔台/油罐/10 停机坪五类各 2）；7 张装甲图载具编成两两不同。
- 内存：`G.disposeMapGroup` 释放独占几何/材质/贴图；`UNIT_*/MATC/pixel` 标 `__shared`；地图缓存单图 LRU；`enterVehicle engineT=0`。
- 产物：2,735,953 字节；release `7723471843622374696` finished。

## v85 — 第 85 批
- 装甲模式五类载具专属引擎/开火音效：`G.VEH_SFX` + `sfx` 12 个独立 case + `vFlavor`（tank/ifv/jeep/heli/mlrs 各不相同）。
- UI 文案：通行证 → 赛季通行证；`openPass` 只展示当前赛季 `#seasonNowBar`；S6 后 `cycle≥1` 用 `_seasonGen(rawIdx)` 确定性生成 S7+ 随机名/配色/奖励（不重名、奖励全不同）。
- 产物：2,703,990 字节；release `7723424557973933364` finished。

## v84 — 第 84 批
- 新增排位地图「临河古镇」`oldtown`（84×84 urban：石板广场/喷泉/钟楼/镇政厅/商铺/民居/路灯/摊位/行道树，注册进 `STD_MAPS` 常规与排位池）。
- 排位匹配成功文案改为「匹配成功！已用时 N 秒，即将进入战斗」。
- 通行证弹窗标题「🎫 通行证」。
- 产物：2,693,985 字节；release `7723311036711046095` finished。

## v83 — 第 83 批
- PC 游戏内提示条 `#pcHint` 清空；天空改 2D Sprite 云片（`skyCloudTexture`/`skyClouds2D`，`pixelSky` 轻量渐变 `_noAniso` 不进 8x 各向异性，夜图无云）。
- 手机 `#chatBar` 移到左上 `(6px,10px)` 避开摇杆并进 `TOUCH_BTN_DEFS` 可拖动；简易触控半蹲/滑铲合并（奔跑时 `btnCrouch` 变「滑铲」触发 `G.input.slide`）。
- 新增设置 `oneTapADS` 一键开镜开火（默认 false）；FXAA 重写为 SMAA（边缘检测 pass + `tEdges`/`uSmaaSteps` 省电 6/均衡 10/高画质 14）。
- 产物：2,685,916 字节；release `7723290487839394772` finished。

## v82 — 第 82 批
- 装甲模式 16 人（蓝隼 6 含玩家 / 赤焰 5 / 沙暴 5，`MODES.armor team 6 target 60`）。
- 载具 HP：tank 1600 / ifv 1100 / jeep 900 / heli 900 / mlrs 850（均扛 3 发主炮/AT4）。
- `buildOperator` 随机战斗背心 3 款 × 战术背包 4 款（`userData.gear.vest/pack`，seed=this.id）；击杀骷髅改 `G.SKULL_SVG` 单 path evenodd 实体头骨（白/爆头红）。
- 产物：2,676,249 字节；release `7723272204294065118` finished。

## v81 — 第 81 批
- 天空盒增强：五段垂直渐变 + 双层太阳光晕 + 三层体积云（83 批改为 2D Sprite 云）。
- 装甲模式载具细化 `addVehicleDetails`（坦克/步战/吉普/直升机/火箭炮细节；静态件不进 `wheels` 动态组）。
- 产物：2,668,277 字节；release `7723254183285361616` finished。
