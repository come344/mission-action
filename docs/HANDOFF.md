# 进度交接（HANDOFF）

> **下一次接手的 AI：先读 [`AGENTS.md`](../AGENTS.md) 和本文件，再开始改动。** 每次同步/每批结束前必须更新本文件；不要只在聊天里交接。

## v96.9（2026-12-30）—— M8.3–M8.11 第一人称系统收尾 + 正式发布

> **2026-12-30 线上回滚**：按用户指令「切回 v94.19」，已将 GitHub Release `v94.19` 的 `mission-action-v94.19.html`（3,037,751 字节，SHA-256 `1d4cb90368e78360bcdb3a3f1aac946d86d0e03fdf870738805c09d7e37f0d5a`）重新部署到 `app_17mdm67kryn`，release `7724905927942327509` finished；v96.9 tag/Release 保留但线上当前为 v94.19。


| 项目 | 值 |
| --- | --- |
| 分支 / 版本 | `feature/v96-core-modernization`（基于 M8.2 `eb3475b`）；package **96.9.0**；tag **`v96.9`** |
| 范围 | **M8.0–M8.11 ✅ 全部完成**；按用户 2026-12-30「执行发布」发布线上与 GitHub Release；未合并 `main`、未移动旧 `v96` tag |
| M8.3 构图校准 | `g8_tacz_core.js` Bedrock 旋转约定 `Euler('ZYX') (-x,+y,-z)` + `restRotDeg`（动画同约定）；`g8_tacz.js` `_taczMeshBox/_calibrateFirstPerson`：按真实可见网格包围盒求握把/瞄具/枪口/左握点，`Anchor` 以握把为原点，独立瞄具安装后隐藏原机瞄，`presentationKey` 配件排序 |
| M8.4–M8.6 | 动态 muzzle（每帧 `muzzleNode`→`rec.muzzle`，火光/烟雾同步）；ADS 每帧用真实 `sightNode` 动态对齐相机轴（含动画 root 偏移，不改射击/伤害）；程序化双手+前臂（顶点色单材质 4 draw call，换弹跟弹匣/枪栓、冲刺收手） |
| M8.7 输入 | 全屏与 Pointer Lock 独立申请与失败提示（`requestFullscreenSafe/requestPointerLockSafe/isPointerLocked`、`onBattleLaunchGesture`）；桌面仅指针锁定时响应鼠标视角/开火/右键 ADS；失锁进「鼠标未锁定」暂停并可重新捕获；战斗弹窗主动释放锁；战斗区屏蔽右键菜单 |
| M8.8–M8.10 | 删除第一人称贴墙收枪（`syncViewmodel` 不再传 `_wallBlockVis`，TP 收枪改名 `_tpGunTuck*` 仅角色动画）；删除胶片颗粒（`grain/uGrain/uTime` 及文案）；新增 `BF2_BOT_NAMES` 中文 Bot 昵称池（28% 概率、不重复） |
| 测试 | `t162` M8.0 **3/3**、M8.1 **5/5**、M8.2 **9/9**；`t163_v96_m8_fixes.mjs` M8.3–M8.6 **13/13**（`tests/logs/t163_v96_m8_fixes.log`）；`t157` 31 枪双端 **35/35**；`t160` PC 提示/输入 **18/18**（指针锁定桩适配）；其余核心回归复跑全部通过：t153 **38/38**、t154 **40/40**、t155 **27/27**、t158 **18/18**、t159 **8/8**、t161 **51/51**（t156 WebGPU 原型本次未复跑，改动不涉及该模块） |
| 构建 | 公开 `使命行动.html` **2,931,369 字节** SHA-256 `c46a959e0911b20c0477a91d5d721f8570e92c2d5a952d8a140c995ef82525e5`；本地 31 枪完整版 `dist-local/mission-action-v96-m6.html` 48,170,221 字节 SHA-256 `f313886dea1718d40f9a7a1af763cfc65819e4cc2854a3b5834bab45a94a501c`（私有，gitignore 不入库/不线上） |
| 发布 | commit `2dc62be`（tag `v96.9`，已 push feature 分支与 tag）；GitHub Release `v96.9`：`https://github.com/come344/mission-action/releases/tag/v96.9`（资产 mission-action-v96.9.html + .sha256）；线上 `app_17mdm67kryn` release **`7724892849854385434` finished**（`https://4msbzw7sk8mh1.doubao.link/app/app_17mdm67kryn`，公开构建 2,931,369 字节） |
| 交接注意 | 桌面鼠标输入必须经 Pointer Lock（`isPointerLocked()`），headless 测试需桩 `isPointerLocked`；`t162` 分 `M8_SECTION=m80/m81/m82` 单跑（m83–m85 为旧版断言，已由 t163 取代）；不要恢复 `_wallBlockVis`/`uGrain`；`BF2_BOT_NAMES` 仅中文 Bot 28% 池，不进玩家档案 |

## v96 主线（2026-12-28）—— M8 专项修复（M8.0 诊断 / M8.1 生命周期 / M8.2 抖动）

## v96 主线（2026-12-28）—— M7.3 小修：大厅入口重排、本地生涯排行榜与枪械皮肤并入枪械改装

| 项目 | 值 |
| --- | --- |
| 分支 / 提交 | `feature/v96-core-modernization`；M7.3 提交 `e9e8e90`（`v96 M7.3: rework lobby entries, add local career board and merge skins into gunsmith`）；不改 main、不移动 `v96` tag、不线上发布 |
| 进度 | **M0–M7.3 ✅ 完成**；按用户 2026-12-28 反馈：主按钮区用「排行榜」「每日任务」替换旧「配装」「生存模式」并按要求调换每日任务与训练场顺序；右侧删除枪皮与每日任务入口并将前三位改为角色/背包/枪械改装；枪械皮肤并入枪械改装第 7 分类；未改 31 枪白名单/武器平衡/单机化；完成后继续暂停新功能，等待真实设备 D1–D8 |
| M7.3 完成项 | `src/02_ui.html`：`.mBtns` 顺序为 快速作战 → 排位赛 → 训练场 → 排行榜 → 每日任务（删除 `btnLoadout2`、`btnSurvival`；原 `btnDaily` 移入主区）；`.mSide` 删除 `btnSkins`/`skinBadge` 与 `btnDaily`，四组标题改为 `干员军械 / 个人档案 / 成长中心 / 设置与管理`，前三位 `btnChar`（角色）→ `btnLoadout`（背包）→ `btnGunsmith`（枪械改装）。`src/g5_ui.js`：新增 `openRankBoard()` 本地生涯排行榜（玩家 KPI 卡、4 项个人纪录、模式榜按累计得分→击杀→胜场、武器击杀榜前 10、最近 20 场最佳 5 场；只读真实本地存档，无联网/虚构档案/人机字样；可跳个人战绩中心）；`btnGunsmith` 无参重入回瞄准镜，`openGunsmith(widArg)` 左侧 7 分类（6 配件 + 🎨 枪械皮肤），皮肤分类含 320 卡片像素缩略图、标签筛选、随机装备/恢复原厂、装备写 `S.skins` 与 localStorage，右栏保留 360° 模型预览；`openSkins(wid)` 兼容转发至合并面板并保持背包皮肤按钮直达锁定枪械；`ensureDailyChip` 改为更新主区 `btnDaily` 的「N 可领/每日刷新」与 `.hasDailyReady` 高亮；移除已删按钮绑定并清理 `skinBadge`。`src/01_head.html`：新增 `.hasDailyReady`、`.gsSkinTab/.gsSkinOps/.gsWrapH .gsSkGrid` 样式；排行榜 `.rb*` 样式随 `g5_ui.js` 动态注入。未改 31 枪白名单/平衡/单机化 |
| 测试 / 构建 | 新增 `tests/regression/t161_v96_m73_lobby.mjs` **51/51 PASS**（静态 7 + 公开桌面/手机各 20 + 本地 31 枪完整版 4：主按钮顺序/可见/文案、旧入口移除、右侧前三位与无枪皮/每日任务/排行榜、排行榜空态与真实数据排序/4 纪录/KPI/跳个人战绩、每日任务/训练场/角色入口、枪械改装 7 分类、皮肤 320 卡片与画布、装备/筛选/随机/恢复原厂、侧栏重进与背包直达、本地枪模预览与 0 报错）；`t154` 同步侧栏分组期望后 **40/40 PASS**；`bash scripts/test_full.sh` **9/9 PASS**（`tests/logs/full_20261228_012531.log` / `.summary.txt`：t153 38/38、t154 40/40、t155 27/27、t156 36/36、t157 35/35、t158 18/18、t159 8/8、t160 18/18、t161 51/51）；`bash scripts/test_smoke.sh` **9/9 PASS**（`tests/logs/v96_m73_smoke.log`）；`tacz_core.test.mjs` 8/8、`server/cloud-sync.test.mjs` 1/1、`bash scripts/check.sh` 通过；`scripts/test_smoke.sh`、`scripts/test_full.sh` 默认列表扩为 t153–t161；公开 `使命行动.html` 2,882,249 字节 SHA-256 `4426885bc2c9fb2973c2ce261df714ad974c73e9d5438b4a92a4763d18870192`；本地 31 枪 `dist-local/mission-action-v96-m6.html` 48,121,101 字节 SHA-256 `2dfa78379f320a6949788b78ca83a34bd84143024b056d6682be4c15976d8f38`（gitignore）；WebGPU 原型 1,786,597 字节 SHA-256 `59a946caf573617ecc8e70cb65b4b07fdeea872b113be6fccf8ef6603c10a9e2`（gitignore）；package **96.7.2**；`docs/TESTING.md` 同步 t161 |
| 边界 / 下一步 | 未覆盖线上、未建 Release、未移动 `v96` tag、未合并 main；受限 TaCZ 资源不入库；31 枪私有本地构建仅通过云电脑私有文件交付；M7.3 后暂停新增功能，等待用户按 `docs/V96_REAL_DEVICE_CHECKLIST.md` 执行 D1–D8；GitHub Actions run `52148652999`（commit `e9e8e90`）**PASS**（check-and-build 含云后端与 TaCZ 核心单测 + smoke 6m0s；公开环境 smoke 9/9：t153 14/14+1 SKIP、t154 29/29+1 SKIP、t155 22/22+1 SKIP、t156 20/20+2 SKIP、t157 5/5、t158 5/5+1 SKIP、t159 3/3+1 SKIP、t160 5/5+2 SKIP、t161 47/47+1 SKIP；本地全量 9/9） |

## v96 主线（2026-12-28）—— M7.2 小修：电脑端取消游戏内操作提示

| 项目 | 值 |
| --- | --- |
| 分支 / 提交 | `feature/v96-core-modernization`；M7.2 提交 `6ff1d84`（`v96 M7.2: remove PC in-game operation prompts while keeping event and touch feedback`）；不改 main、不移动 `v96` tag、不线上发布 |
| 进度 | **M0–M7.2 ✅ 完成**；按用户 2026-12-28 截图反馈，取消电脑端游戏内操作提示（「开镜 / 开镜关闭」等）；保留事件/战斗提示与手机触屏反馈；未改 31 枪白名单/平衡/单机化；继续暂停新增功能，等待真实设备 D1–D8 |
| M7.2 完成项 | `src/g4_game.js`：移除右键开镜/收镜 toast（「🔭 开镜」「开镜关闭」）、双击 W「🏃 奔跑！」、长按 G「🔥 手雷已握紧」toast；视角切换 toast 仅触屏端显示；配装切换/海克斯/连杀提示 PC 文案去掉键位括注（按 ~ / 按 Alt / 按 E），触屏提示保留。`src/g4_vehicles.js`：PC 登车 toast 只保留「已登上『载具名』」；右键/HUD 0.5× 变焦 toast 仅触屏显示；地狱火锁定 toast PC 去掉「左键发射」；无车提示去掉键位。`src/g5_ui.js`：载具 HUD PC 不再显示「左键开火 · 1/2/3 切武器 · 右键变焦 · F 下车」，近车/装甲开场提示去掉 F / 点击键位，配装条 PC 去掉「按 ~ 切换 / ~ 继续切换」；触屏 HUD 与提示保留。新增 `tests/regression/t160_v96_m72_pc_hints.mjs`；`scripts/test_smoke.sh`、`scripts/test_full.sh` 默认列表加入 t160（公开/CI 无本地 31 枪版时明确 SKIP 桌面/手机开局段，保留静态/公开断言） |
| 测试 / 构建 | `t160` 本地 **18/18 PASS**（桌面真实 TDM 输入模拟：右键开/收镜、双击 W 奔跑、长按 G 握雷、V 视角、载具变焦全部生效但 0 toast、0 错误；配装提示条保留配装信息无键位；事件配装 toast 保留；手机触屏 ADS 按钮与提示保留）；公开无本地资源 **5/5 + 2 SKIP**；`tacz_core.test.mjs` **8/8**；`server/cloud-sync.test.mjs` **1/1**；`bash scripts/test_smoke.sh` **8/8 PASS**（`tests/logs/v96_m72_smoke.log`）；`bash scripts/test_full.sh` **8/8 PASS**（`tests/logs/full_20261228_003710.log` / `.summary.txt`：t153 38/38、t154 40/40、t155 27/27、t156 36/36、t157 35/35、t158 18/18、t159 8/8、t160 18/18）；公开 `使命行动.html` 2,867,948 字节 SHA-256 `f375830d0a831786a3a83fb293ddc058d16cd769a9cbf4ad3a03356a9294f27e`；本地 31 枪 `dist-local/mission-action-v96-m6.html` 48,106,800 字节 SHA-256 `28ee04592fac083431f3a5f65c60328086c2027ffa1e78130b479a8a9e8cf9cb`（gitignore）；WebGPU 原型 1,786,597 字节 SHA-256 `59a946caf573617ecc8e70cb65b4b07fdeea872b113be6fccf8ef6603c10a9e2`；package **96.7.1**；GitHub Actions run `52140409814`（commit `6ff1d84`）**PASS**（check-and-build 19s + smoke 4m8s；公开环境 smoke 8/8：t153 14/14+1 SKIP、t154 29/29+1 SKIP、t155 22/22+1 SKIP、t156 20/20+2 SKIP、t157 5/5、t158 5/5+1 SKIP、t159 3/3+1 SKIP、t160 5/5+2 SKIP；不伪造本地通过） |
| 边界 / 下一步 | 未覆盖线上、未建 Release、未移动 `v96` tag、未合并 main；受限 TaCZ 资源不入库；31 枪私有本地构建仅通过云电脑私有文件交付；M7.1 最终报告/真机清单保持有效，下一步仍等待用户按 `docs/V96_REAL_DEVICE_CHECKLIST.md` 执行 D1–D8 |

## v96 主线（2026-12-27）—— M7.1 完成：缓存加固、真实官方 JAR 导入、全模式 Smoke 与私有本地构建收口

| 项目 | 值 |
| --- | --- |
| 分支 / 提交 | `feature/v96-core-modernization`；M7.1 提交 `3509420`（`v96 M7.1: bound TaCZ texture cache, verify official JAR import and all-mode smoke`）；不改 main、不移动 `v96` tag、不线上发布 |
| 进度 | **M0–M7.1 ✅ 完成**；小范围 M7.1 收尾完成，已暂停新增功能，等待用户执行真实设备 D1–D8 |
| M7.1 完成项 | `src/g8_tacz_core.js`：`_texCache` 默认有界 128 条/8MB、双哈希+完整 `src` 比对与碰撞分桶、LRU、owner 保护（正式枪械/配件贴图）、`texCacheStats/configureTexCache/releaseTextureOwner`、`clearCache()` 默认只清无 owner 条目/`{force:true}` 全量、`buildGeometry` 透传 cacheKey/protect/owner；`src/g8_tacz.js`：`buildModel/attachParts` 绑定 owner 并暴露 `stats().texCache`，真实 JAR 刷新恢复崩溃修复 `missingActive()`→`activeMissing()`，`registerBundle` 元数据去重、去掉无用 `_bundle` 整包引用。未改 31 枪白名单/平衡/单机化。新增 `t158_v96_m71.mjs`（真实官方 JAR 导入/重复/刷新恢复/清除/内存）与 `t159_v96_m71_modes.mjs`（14 模式轻量初始化/Smoke）；新增 `scripts/build_local.sh`（`npm run build:local`，31 枪私有本地构建并校验 31 枪、输出 SHA-256）；`test_smoke.sh`/`test_full.sh` 默认加 t158/t159（无本地资源自动 SKIP 本地段）；修正最终报告 M1 四枪清单与 D5 验收表述 |
| 测试 / 构建 | `tacz_core.test.mjs` **8/8**；t158 **18/18**（真实官方 JAR 61,276,881B，70 index；导入 31 枪/820 sounds/36 attachments，0 错误；重复导入 bundles=1、事件不增、贴图不重复；同页 reload + 干净进程同 profile 恢复 31 枪；clear 后 empty/0 枪/缺 31；GC 堆 8→64→68→70–71→8MB）；t159 **8/8**（公开 14 模式全部拦截；本地 31 枪 14 模式逐一初始化+2 帧+退出，玩家/Bot/武器池/模式状态/视模/清理全通过，缓存 10→40 entries 全受保护无淘汰）；公开 `使命行动.html` 2,868,458 字节 SHA-256 `121b9b31918deed923b0add09d6207d4254a248fdb04930528e81303b2e462b3`；本地 31 枪 `dist-local/mission-action-v96-m6.html` 48,107,310 字节 SHA-256 `c9a761b074e7b7c3299b0b203b7a3142d65f40a06c8fcd6c8b9d58f5f52d50db`（不入库）；WebGPU 原型 1,786,597 字节 SHA-256 `59a946caf573617ecc8e70cb65b4b07fdeea872b113be6fccf8ef6603c10a9e2`（M7.1 共享核心重建，t156 36/36，不入库）；package 96.7.0；全量/冒烟最终日志：`tests/logs/full_20261227_232452.log` / `.summary.txt`、`tests/logs/v96_m71_smoke_final.log`；GitHub Actions run `52133143177`（commit `3509420`）**PASS**（check-and-build + smoke 7/7；公开环境 t153 14/14+1 SKIP、t154 29/29+1 SKIP、t155 22/22+1 SKIP、t156 20/20+2 SKIP、t157 5/5、t158 5/5+1 SKIP、t159 3/3+1 SKIP，不伪造通过） |
| 边界 / 下一步 | 未覆盖线上（无授权），线上仍 `app_17mdm67kryn` v96；未建 Release、未移动 `v96` tag、未合并 main；受限 TaCZ 资源绝不入库；私有本地构建仅通过云电脑私有文件交付，不公开托管；已暂停新功能，等待用户按 `docs/V96_REAL_DEVICE_CHECKLIST.md` 执行 D1–D8 并回填结果 |

## v96 主线（2026-12-27）—— M7 完成：最终集成验收、CI 兼容与交付收口

| 项目 | 值 |
| --- | --- |
| 分支 / 提交 | `feature/v96-core-modernization`；M0 `163ce75`、M1 `6891306`、M2/M3/M4 `539c836`、M5 `02a4927`、M6 `7ecb8b9`、M7 `33399a1`（其后的 docs-only 提交回填 CI/最终文档，tip 见 `git log -1`） |
| 进度 | **M0–M7 ✅ 全部完成**；任务书全部可在云电脑完成的编码/测试/文档项已收口；真实设备项待实机 |
| M7 完成项 | `test_full.sh` 收敛 v96 t153–t157 并自动复用本地 M6 31 枪完整版；t153–t155/t157 默认本地构建统一 M6；t156 无本地原型产物时明确 SKIP 原型段（公开静态/双端/RenderCore 仍完整断言，修复 M5/M6 CI 失败）；t157 三轮进退段固定随机（Bot 武器/配件/瞄具/枪皮/大厅轮换）隔离 `_texCache` 有界首次懒加载（探针确认非泄漏，游戏逻辑不变）；`docs/TESTING.md` 重写为 v96 指南；新建 `docs/V96_FINAL_REPORT.md`、`docs/V96_REAL_DEVICE_CHECKLIST.md`（D1–D8 全部待实机） |
| 测试 / 构建 | 最终 `bash scripts/test_full.sh` **5/5 PASS**（t153 38/38、t154 40/40、t155 27/27、t156 36/36、t157 35/35；`tests/logs/full_20261227_205417.log/.summary.txt`）；t157 单跑 35/35（`tests/logs/v96_m7_t157.log`）；`server/cloud-sync.test.mjs` 1/1；`tests/tacz/tacz_core.test.mjs` 5/5；`scripts/test_smoke.sh` 最终复跑 **5/5 PASS**（`tests/logs/v96_m7_smoke_final.log`：check+公开/原型构建+t153 38/38、t154 40/40、t155 27/27、t156 36/36、t157 35/35）；`server/cloud-sync.test.mjs` 1/1；`tests/tacz/tacz_core.test.mjs` 5/5；公开 `使命行动.html` 2,861,480 字节 SHA-256 `9e7fcec86338682f8edfccc615fc8b05f17da8054432c0627b3f1e9c74796a9e`；本地 M6 48,100,332 字节；原型 1,773,347 字节（后二者不入库）；package 96.6.0（M7 未改 src）；GitHub Actions run `52114355633`（`33399a1`）**PASS**（check-and-build + smoke；公开环境自动 SKIP 本地段，不伪造通过） |
| 边界 / 下一步 | 未覆盖线上（无授权），线上仍 `app_17mdm67kryn` v96；未建 Release、未移动 `v96` tag、未合并 main；受限 TaCZ 资源绝不入库；下一步：在 Windows RTX 4080 / Android / iOS 按 `docs/V96_REAL_DEVICE_CHECKLIST.md` D1–D8 实机验收并记录，之后评估 WebGPU 全量迁移；线上发布需另行明确授权 |

## v96 主线（2026-12-27）—— M6 完成：31 把官方 TaCZ 精选枪逐枪深验

| 项目 | 值 |
| --- | --- |
| 分支 / 提交 | `feature/v96-core-modernization`；M0 `163ce75`、M1 `6891306`、M2/M3/M4 `539c836`、M5 `02a4927`、M6 见 `git log --oneline` |
| 进度 | 以 **`docs/V96_PROGRESS.md`** 为准；M0–M7 ✅（M6 为历史节点，M7 已收口） |
| M6 完成项 | 白名单 31 把（24–36）：`doublebarrel→db_long` 因官方模型无任何可用常用配件移出并迁移 `aa12`；`g8_tacz` 第三人称 LOD 骨骼别名 + 全模型按需回退 + `_disposeGunGeo/_actorFit`（无单枪特例），31 枪 TP 均挂载真实可见配件且 0 fallback；修复 5 把无 ADS clip 手枪开镜状态停在 idle → `ads/static_idle` 保持后回落；逐枪深验 t157 双端 35/35（资源/FP/TP/draw/开火/战术+空仓换弹/ADS/Bot 实射/31 枪轮切/3 轮进退稳定/退出释放） |
| 测试 / 构建 | `t157_v96_m6.mjs` **35/35 PASS**；t153 38/38；t154/t155/t156 回归见 `docs/V96_PROGRESS.md`；`scripts/test_smoke.sh` 加 t157；`scripts/test_full.sh` 收敛为 v96 t153–t157；公开 `使命行动.html` **2,861,480 字节** SHA-256 `9e7fcec86338682f8edfccc615fc8b05f17da8054432c0627b3f1e9c74796a9e`；本地 `dist-local/mission-action-v96-m6.html` 48,100,332 字节（31 枪 `v96-m6.bundle.json`，不入库）；package 96.6.0 |
| 边界 / 下一步 | 未覆盖线上（无授权），线上仍 `app_17mdm67kryn` v96；逐枪表 `docs/TACZ_WEAPON_ROSTER.md` §5，M6 矩阵/截图不入库；下一步 M7 最终交叉验收、离线/双端回归、真实设备清单与最终报告，不线上发布 |

## v96 主线（2026-12-27）—— M5 完成：WebGPU 最小真实原型 + RenderCore 可选后端

| 项目 | 值 |
| --- | --- |
| 分支 / 提交 | `feature/v96-core-modernization`；M0 `163ce75`、M1 `6891306`、M2/M3/M4 `539c836`、M5 见 `git log --oneline` |
| 进度 | 以 **`docs/V96_PROGRESS.md`** 为准；M0–M5 ✅，下一步 M6 逐枪深验 |
| M5 完成项 | 独立原型 `src/webgpu_proto/` + `scripts/build_webgpu_proto.mjs`（three@0.180.0 官方 `WebGPURenderer`，真实 TaCZ m4a1 + Bot + 沙漠小镇片段，显式 requestAdapter→requestDevice→device、`device.lost`/失败回退/新画布恢复、WebGL2 `forceWebGL` 同场景对照 + benchmark）；`G.RenderCore` v1.1.0 可选后端协议/状态/失败回退/device lost 重建（默认仍 WebGL2，公开版不内嵌 WebGPU runtime 或 TaCZ 资源）；设置显示后端状态；主游戏仍用 r157 WebGL 稳定后端 |
| 测试 / 构建 | `t156_v96_m5.mjs` **36/36 PASS**（`tests/logs/v96_m5_t156.log`）；回归 t155 27/27、t154 40/40、t153 38/38（M5 本地包）；公开 `使命行动.html` 2,859,930 字节 SHA-256 `34a15c23...b7f9290e`；本地 `dist-local/mission-action-v96-m5.html` 48,918,453 字节；原型 `dist-local/mission-action-webgpu-proto.html` 1,773,347 字节（不入库）；`scripts/test_smoke.sh` 默认 t153 + t154 + t155 + t156；`npm run build:webgpu-proto` |
| 边界 / 下一步 | 未覆盖线上（无授权）；SwiftShader 结果不作真实 GPU 性能结论（真实 GPU 对照待实机）；旧 t107–t151 待 M7 收敛；下一步 M6 24–36 把官方精选枪逐枪深验（见 `docs/V96_WEBGPU_TASKS.md` §5） |

## v96 主线（2026-12-27）—— M4 完成：本地档案优先 + 可选云备份

| 项目 | 值 |
| --- | --- |
| 分支 / 提交 | `feature/v96-core-modernization`；M0 `163ce75`、M1 `6891306`、M2/M3/M4 见 `git log --oneline` |
| 进度 | 以 **`docs/V96_PROGRESS.md`** 为准；M0–M4 ✅，下一步 M5 WebGPU 最小真实原型 |
| M4 完成项 | 本地档案默认（直接写 localStorage），`G.Acc.init()` 延后 80ms 异步不阻塞；本地备份码 `CODLOCAL1:` 导出/导入（自动保留导入前存档+一键恢复）/非法拒绝/下载；可选云备份仅配置 `cod-cloud-api` 时走 `server/cloud-sync.mjs`，移除旧 ntfy 上传与自动同步，旧 ntfy 仅只读恢复旧云档；账号加密备份码离线恢复；设置第二栏改「本地档案与可选云备份」 |
| 测试 / 构建 | `t155_v96_m4.mjs` 双端 **27/27 PASS**（`tests/logs/v96_m4_t155.log`）；回归 t153 38/38、t154 40/40、server 测试通过；公开 `使命行动.html` 2,852,000 字节 SHA-256 `6156373c...660896a5`；本地 `dist-local/mission-action-v96-m4.html` 48,910,523 字节；`scripts/test_smoke.sh` 默认 t153 + t154 + t155 |
| 边界 / 下一步 | 未覆盖线上（无授权）；旧 t107–t151 待 M7 收敛；下一步 M5 WebGPU 最小真实原型（可选后端，不阻塞默认 WebGL） |

## v96 主线（2026-12-27）—— M3 完成：单机化剪枝 + 个人战绩中心 + 本地化

| 项目 | 值 |
| --- | --- |
| 分支 / 提交 | `feature/v96-core-modernization`；M0 `163ce75`、M1 `6891306`、M2/M3 见 `git log --oneline` |
| 进度 | 以 **`docs/V96_PROGRESS.md`** 为准；M0–M3 ✅，下一步 M4 本地档案优先 + 可选云备份 |
| M3 完成项 | 删除虚拟周榜/段位榜/随机榜/人机档案与玩家自由聊天输入（Bot 无线电保留）；个人战绩中心（模式统计/武器击杀/最佳单局/最近 20 场/成就/最高 RP）；SAVE_VERSION=5（v4→v5 幂等迁移删除旧 `board`、保留战绩）；大厅四组侧栏与本地化文案；离线网络仿真 0 请求 |
| 测试 / 构建 | `t154_v96_m3.mjs` 双端 **40/40 PASS**（`tests/logs/v96_m3_t154.log`）；公开 `使命行动.html` 2,842,587 字节 SHA-256 `543e2fb0...47ec548`；本地 `dist-local/mission-action-v96-m3.html` 48,901,110 字节；`scripts/test_smoke.sh` 默认 t153 + t154 |
| 边界 / 下一步 | 未覆盖线上（无授权）；旧 t107–t151 待 M7 收敛；下一步 M4（本地档案/可选云备份） |

## v96 主线（2026-12-27）—— M2 完成：旧枪表现剪枝 + 32 把官方精选白名单

| 项目 | 值 |
| --- | --- |
| 分支 / 提交 | `feature/v96-core-modernization`；M0 `163ce75`、M1 `6891306`、M2 见 `git log -1` |
| 进度 | 以 **`docs/V96_PROGRESS.md`** 为准；当前 M0–M2 ✅，下一步 M3 单机化剪枝/个人战绩/本地化 |
| M2 完成项 | 删除旧 `buildGun`/`applyWeaponVariant`/旧 `buildViewmodel` 与旧合成 `gunshot`；移除 g8 别名猜测表；近战独立 FP/TP 模型与挥砍；32 枪白名单与映射；手机音频 LRU 当前枪主样本锁定；`v96-selected.bundle.json`（43.92MB，32 枪，不入库） |
| 测试 / 构建 | `t153_v96_m2.mjs` 双端 **38/38 PASS**（`tests/logs/v96_m2_t153.log`）；公开 `使命行动.html` 2,884,877 字节 SHA-256 `78480bbc...906af`；本地 `dist-local/mission-action-v96-m2.html` 48,943,400 字节；`scripts/test_smoke.sh` 默认 t153 |
| 边界 / 下一步 | 未覆盖线上（无授权）；旧 t107–t151 待 M3/M7 收敛；M6 在 32 枪基础上做逐枪深测；下一步 M3 |

## v96 主线（2026-12-27）—— M1 完成：四把官方 TaCZ 枪械闭环

| 项目 | 值 |
| --- | --- |
| 分支 / 基线 | `feature/v96-core-modernization`（基线 `origin/main b9cafdb`；M0 `163ce75`；M1 提交见紧随其后的 `git log`） |
| 任务书 / 进度 | 《使命行动_v96_云电脑连续开发执行版_终审.md》；进度与精确下一步始终以 **`docs/V96_PROGRESS.md`** 为准 |
| M1 完成项 | 四枪官方白名单与映射、v3→v4 存档迁移、FP/TP 真实 TaCZ 模型与配件、四枪 idle/开火/换弹/ADS/检视/`put_away` 切枪、原始音效、正式路径退出旧程序化枪模、无资源严格拦截弹窗、设置状态/IndexedDB 缓存、真实 Bot PvP 一整局、本地存档重载 |
| 测试 | 新增 `tests/regression/t152_v96_m1.mjs` 双端 **56/56 PASS**（`tests/logs/v96_m1_t152.log`）；`scripts/test_smoke.sh` 默认切为 t152（公开版可跑，本地有 `dist-local/mission-action-v96-m1.html` 时补跑完整版） |
| 构建 | 公开 `使命行动.html` **2,932,336 字节**，SHA-256 `9538826d96c36d27c2260f92d8801f039a40478958f65cd5005dd9b51369178c`（无 TaCZ 资源）；本地四枪完整版 **11,343,974 字节**，SHA-256 `b03b67a786d02000f3d7c93395be688f8a68c0ee728c0141b0f8b74dd109bbdc`（不入库） |
| 已知边界 / 下一步 | 旧 t107–t151 回归依赖无资源直接开战，M2/M7 将按 v96 剪枝需求收敛替换；M1 未覆盖线上（无授权）；下一步 M2：清理旧枪表现死代码、缩白名单并接续 M3–M7，详见 `docs/V96_PROGRESS.md` |

## 第 96 批（2026-12-27）—— 最新交付：战地 V 风格击杀骷髅图标

| 项目 | 值 |
| --- | --- |
| 版本 / tag | **第 96 批 / package 96.0.0**；注解 tag `v96`（提交与 Release 见下方发布记录） |
| 需求 | 击杀骷髅头换成用户附图战地 V 实素材风格：白色普通击杀、橙色爆头击杀 |
| 源码改动 | `src/g5_defs.js`：`G.SKULL_SVG` 重绘为 24×24 单 path evenodd 白色头骨（圆颅顶中央 V 形缺口、颞部凹槽、倾斜大眼窝、倒心形鼻孔、4 牙 3 牙缝）；新增 `G.SKULL_SVG_HS` 爆头版（同轮廓 + 贯通颅顶的额头闪电镂空）。`src/g5_ui.js`：`UI.killSkullIcon(head)` 按 `head` 选普通/爆头 SVG。`src/01_head.html`：`.ksItem.hs` 由红 `#ff3b30` 改橙色 `#f78c0b` 与橙色发光阴影；位置/堆叠/动画/2.6s 寿命/尺寸（桌面 22px、手机 18px）保持 |
| 测试 | 新增 `tests/regression/t151_batch96.mjs` 双端 **18/18**（结构/镂空点位/颜色/尺寸/堆叠/大图预览与实机堆叠截图）；更新 `t133_batch82` **40/0**、`t141_batch90` **33/0**；复跑 `t124_batch74` 28/0、`t125_batch75` 48/0、`t110_batch60` 24/0；`scripts/check.sh`、`scripts/preflight.sh` 见提交前记录；全量回归 **50/50 全部通过，0 失败**（`tests/logs/full_20261227_141948.log` / `.summary.txt`，t102–t151，含本地 TaCZ 与 v94 性能对照专项；smoke 7 项包含其中全过）；CI 全部 **success**（main `52075037070` / tag `52075052223`，均含 check-and-build + smoke） |
| 构建与发布 | 公开构建 **2,919,591 字节**，SHA-256 `0fd75c0db82560a0a9e8c40fa69100f98dd8ae3486f9e76eac0bd5399a0e6340`（不含任何 TaCZ/第三方资源）；GitHub Release [v96](https://github.com/come344/mission-action/releases/tag/v96)（资产 `mission-action-v96.html` 2,919,591 字节 + `.sha256`）；线上覆盖发布 `app_17mdm67kryn`，release `7723882110268410860` **finished** |
| 已知问题 / 下一步 | 无功能阻塞；仅剩真实硬件 GPU/手机真机长时压力等既有设备验证项 |

## 0. 渲染 + TaCZ overhaul 当前主线（先读这里）

| 项目 | 值 |
| --- | --- |
| 当前分支 / PR | PR #1 **已合并**到 main（合并提交 `14d013961224cc0a79e0c5e4a69d0af736fb0c05`）；注解 tag **`v95`** 已推送；开发分支 `feature/rendering-tacz-overhaul` 阶段提交 `1c6b9e8` + 最终增量 `d1b8fea`；最终增量 push/PR CI（`52061171500` / `52061177321`）均 **success** |
| 稳定线上基线 | main `14d0139` / tag `v95`；线上 release **`7723849756849736921`（finished）**；回退基线 v94（main 旧 `652f5ae` / tag `v94` / release `7723780762999278803`） |
| 任务书与恢复 | 用户附件《游戏架构与TaCZ全面升级任务.md》；先读 **`docs/TASK_STATUS.md`**、`docs/OVERHAUL_PLAN.md`、`docs/TECHNICAL_DECISIONS.md`，不要依赖聊天摘要复刻工具语法 |
| 官方资源进度 | 真实武器库 **76 个配置精确映射至 42 把不同官方模型**；共享声音/附件池、PCM LRU、内嵌弹匣/OEM 枪托、六槽配件、H 检视、消音与原始 display 音效回退已实现。t146 双端 **24/24**、t144 **35/35** 通过 |
| 第三方进度 | LesRaisins JAR **76 条目（lradd 29 + lrl 47）**；t147 **24/24**：独立 76/76 双视角、37/37 shoot；官方预载 8/8 代表条目双视角、6/6 shoot。Modern Warfare v2.0.0 真实 ZIP（31 枪，CLI 31/31，2 个 glTF 不支持）；t149 **24/24**：独立 31/31 双视角/模型/贴图、3 把包内可用 shoot 全解码（其余 28 把缺官方依赖、265 条缺失引用如实登记）；预载官方 42 枪后 31/31 有音源、8/8 代表条目双视角与 shoot 实跑，复用声音 94 / 动画 6、未解析声音 171 |
| 视觉与压力 | ACOG 分划与第三方定位 cube 均不再误入普通外观，最新截图（含 t149/t150）已人工复核。t148 双端 **16/16**；t150 双端 **26/26**：8 次云港大战场进退几何波动 ≤8、纹理收敛（v94 基线线性增长），既有资源泄漏已修复（D-013） |
| 当前构建 | 公开 HTML **2,916,133 字节**，sha256 `2f9ec801c01e1b236603c39e1e89d4b0e5be9265000993d867823dec2178ac90`；四枪验收 11,854,285 字节；42 枪验收 59,655,928 字节；官方 42 枪 bundle 56,743,937 字节；MW bundle 11,485,773 字节 |
| 关键文件 | `src/g8_render.js`、`src/g8_tacz_core.js`、`src/g8_tacz.js`、`src/g2_world.js`、`src/g3_actors.js`、`src/g4_game.js`、`tools/tacz/{build-bundle,render-matrix}.mjs`、`tests/regression/t144_batch93.mjs`、`t146_tacz_expansion.mjs`、`t147_lradd_import.mjs`、`t148_tacz_stress.mjs`、`t149_modern_warfare_import.mjs`、`t150_render_perf_comparison.mjs` |
| 本地资源（不入库） | 官方：`~/.cache/tacz/TACZ` HEAD `b971bad7ea7d61c7b9b2b8d3a5ab28b058e9eb2a`；bundle：`.tacz-cache/bundles/{multi4,all-mapped,mw19-all}.bundle.json`；第三方：`.tacz-cache/third-party/lradd-1.20.1-0.3.0.jar`、`mw19_guns_addon_v200.zip`（均 ARR，仅本地）；验收 HTML 与 `dist-local/v94-baseline.html`（2,806,176 字节，SHA `2dc88227…f46d355`）均不入库 |
| 必做剩余 | 无阻塞项。发布记录文档提交后仅剩真机设备验证（真实硬件 GPU、手机发热/续航/30 分钟长时压力）；GitHub Release v95 已含 `mission-action-v95.html` + `.sha256`；最终增量及合并后 main/tag CI 全部 **success** |
| 交接注意 | ① 官方 CC BY-NC-ND、第三方 ARR，绝不 commit 或公开部署资源；② WebGL2 是主后端，WebGPU 仅探测；③ 不要改回朴素 cube 旋转（D-006）；④ 不把 glTF/折射/Lua/长重枪管 proxy 写成完整支持；⑤ 真机 GPU/发热/续航无证据；⑥ 全量结果必须读取本次 `tests/logs/full_*.summary.txt`，不能沿用专项结果代替 |

## 1. 当前快照（v95 开发候选）

| 项目 | 值 |
| --- | --- |
| 当前批次 / 版本 | **第 95 批：渲染与 TaCZ 资源基础统一升级 / package 95.0.0** |
| Git 基线 | `origin` = `https://github.com/come344/mission-action`（Public）；main `14d0139` 已合并 PR #1 并推送；注解 tag `v95` 推送（指向 `14d0139`）；上一基线 `v94` = `9388670` / main 旧 `652f5ae` |
| 线上应用 | `app_17mdm67kryn`（https://4msbzw7sk8mh1.doubao.link/app/app_17mdm67kryn） |
| 当前线上 release | **v95：`7723849756849736921`（finished）**；上一版 v94 `7723780762999278803`（finished）可回退 |
| 构建产物 | 仓库根 `使命行动.html`（Git 忽略；`bash scripts/build.sh` 生成）；本地带资源验收包只在 `dist-local/` |
| 产物大小 / sha256（v95） | **2,916,133 字节** / `2f9ec801c01e1b236603c39e1e89d4b0e5be9265000993d867823dec2178ac90` |
| 更新时间 | 2026-12-27（UTC+8） |
| 当前工作区 | main 已合并发布版本；功能代码冻结；最终源码 t102–t150 全量 **49/49 全部通过**；t149/t150 专项 **24/24、26/26**；本文件/RELEASES 记录发布结果后提交推送 |

## 2. 当前游戏与工程规模

- 地图 **35** 张：`STD 27 / ARMOR 8 / WAR 7`；v94 已修复云港物流城黄色地面横条 Z-fighting。
- 大厅模式 **14** 种，包含 v94 新增“霰弹对决”；原有排位、大战场、装甲、生存等逻辑保持回归。
- 隐藏发现奖励已取消；普通名片、武器、角色、皮肤等既有数据与存档迁移继续由 t139/t140 等回归覆盖。
- 源码由 `src/build.manifest.json` 分组拼接；当前 `scripts/check.sh` 检查 15 个源码文件及构建/测试脚本；活跃回归为 **t102–t150 共 49 个文件**。
- 本地新增 6 个专项：t144 四枪闭环、t146 官方 42 模型、t147 LesRaisins JAR、t148 压力恢复、t149 Modern Warfare ZIP、t150 v94→v95 大战场性能与资源对照；公开 CI 不携带这些本地资源或基线。

## 3. 第 92 批（v92）完成内容

1. **地面载具装甲 ×3（小型突击车除外）**
   - `src/g1_data.js` `VEHICLES`：`tank` 1600→**4800**、`ifv` 1100→**3300**、`mlrs` 850→**2550**；小型车 `jeep` 保持 **900**、空中载具 `heli` 保持 **900**。描述同步「第 92 批装甲 ×3」。
   - 120mm 主炮（210 伤害、爆炸倍率 tank 0.72 / ifv 0.9 / mlrs 1.0 / jeep 1.15 / heli 1.0）实测击毁所需：tank **32 发**、ifv **18 发**、mlrs **13 发**、jeep **4 发**、heli **5 发**；前 3 发后血量 4346.4 / 2733 / 1920 / 175.5 / 270。
2. **载具武器槽：坦克 / 步战车 1 主炮 2 同轴机枪；武装直升机 1 机炮 2 火箭弹 3 地狱火导弹**
   - `G.VEH_WEAPONS`（`g1_data.js`）：tank `[1 120mm 主炮, 2 12.7mm 同轴机枪]`；ifv `[1 40mm 主炮, 2 7.62mm 同轴机枪]`；heli `[1 30mm 机炮, 2 火箭弹, 3 AGM-114 地狱火导弹 (lock:true)]`；jeep/mlrs 仅 1 号。
   - 参数：tank `mgDmg 18 / mgCd 0.085 / mgSpeed 150`；ifv `mgDmg 15 / mgCd 0.075 / mgSpeed 160`；heli `hellfireDmg 340 / hellfireSplash 5.4 / hellfireCd 4.2 / hellfireSpeed 48 / hellfireRange 170 / hellfireLockT 0.55`。
   - `g4_vehicles.js`：新增 `vehicleWeapons / selectVehicleWeapon / toggleVehicleZoom / heliLockInfo / updateHeliLock`；`vehicleFire(v,actor,isBot,slot)` → `_vehFireSlot` 按槽位开火，**每槽独立冷却**：主炮/机炮 `fireCd`、同轴机枪 `mgCd`、直升机火箭 `mainCd`、地狱火 `hellfireCd`。坦克/步战车 2 号发射 `racer` 同轴机枪（不耗主炮冷却）；直升机 1 号 `racer` 机炮、2 号 `rocket` 火箭弹（左右挂架交替）、3 号 `hellfire` 导弹。
   - 自动战斗/人机：地面载具主炮优先、近距步兵且机枪就绪时用机枪；人机直升机保持旧版「机炮 + 火箭弹」自动连携，并对敌方载具有概率用锁定地狱火；玩家自动接管（智能战斗）使用当前槽位。
   - 新音效：`G.VEH_SFX` 新增 `tank.mg='vehTankMg'`、`ifv.mg='vehIfvMg'`、`heli.missile='vehHeliMissile'`；`sfx` 新增 3 个独立 case（15 个载具专属音效名互不相同）。
3. **地狱火锁定导弹（3 号）**
   - `updateHeliLock`：仅玩家在直升机且 `selWeapon===3` 时生效；锁定锥 0.17 rad、最大 170m、LOS 可见、优先敌方载具（`team>=0 && team!==p.team`），其次敌方步兵；0.55s 进度满锁定；已锁定后保持锥 0.4 rad、1.25× 距离；切出 3 号 / 目标被毁 / 丢失 → 自动解锁；车身身后不锁定。
   - 发射：锁定后 `spawnVehShot(..., 'hellfire', opts{homing,turnRate 2.9,speed 24,maxSpeed 48,accel 36,vehMul 1.5,life 8})`，未锁定可直射（无追踪）；独立模型（橄榄绿弹体 + 导引头 + 黄环 + 4 尾翼 + 蓝白尾焰 + 灰烟/火尾迹），`updateVehShots` 每帧向目标 hitC/胸口位置转向插值并加速，命中 `explodeAt` 340 伤害 / 5.4 溅射 / vehMul 1.5 / destructMul 2.4。
4. **鼠标右键 0.5× 变焦 + 载具 HUD**
   - `g4_game.js` 载具中右键 → `toggleVehicleZoom(v)`（`v.zoomOn` 切换）；`updatePlayerVehicle` 用 `v.zoomK` 平滑，`cam.fov = lerp(cam.fov, baseFov * (1 - zoomK*0.5), dt*14)`（FOV ×0.5）；不再触发人物 ADS。上车/下车重置 `selWeapon=1 / zoomOn=false / zoomK=0 / 锁定`。
   - `1/2/3` 键在载具内路由 `selectVehicleWeapon`（不切人物武器槽；无对应槽位的 3 号被拒绝并 toast 可用武器列表）；步行为原人物切枪。
   - HUD（`g5_ui.frameHud` + `01_head.html` + `02_ui.html`）：`#vehHint` 显示耐久/当前槽位装填 + 可点击武器槽按钮（`data-vslot`，激活高亮，地狱火锁定带 🔒）+ `🔭 0.5×` 按钮（`data-vzoom`）+ 操作提示；`#vehLock` 显示「🎯 锁定中：目标 xx% / 🔒 已锁定：目标 · 左键发射地狱火」；触屏 `btnADS` 在载具中同效切换 0.5× 变焦；`#vehHint` 改 `width:max-content` 单行自适应，`#hud:has(#vehHint.ride)` 上移 `#protHint` 并隐藏 `#streakBtn` 防遮挡。
5. **测试**
   - 新增 `tests/regression/t143_batch92.mjs`（双端 **69/0**）：装甲数据与 120mm 实测击毁发数、tank/ifv 主炮+同轴机枪（独立冷却、键位、fireHeld 真实帧、HUD 按钮）、jeep/mlrs 单武器、右键 0.5× 变焦 FOV=基准×0.5（开/关/下车复位/步行 ADS 回归）、HUD 槽位/变焦按钮点选、直升机 1/2/3 槽弹种与冷却、地狱火锁定进度（0.36→未锁定→锁定）、heliLockInfo/HUD、发射冷却、追踪转向/加速/命中爆炸伤害、切枪解锁、无锁直射、身后拒锁、步兵锁定、目标消失解锁；双端截图 `t143_pc/mb_tank.png` / `t143_pc/mb_heli_lock.png` 已人工核对 HUD 不遮挡。
   - 适配 `t133_batch82.mjs`（装甲 ×3 后主炮击毁循环上限 16→80；**40/0**）；`t136_batch85.mjs`（15 个专属音效名、逐槽实跑采集；等待引擎日志更稳健；**38/0**）。
   - 回归受影响：`t141` **33/0**、`t137` **49/0**、`t130` **22/0**、`t132` **31/0**；`test_smoke.sh` 默认加入 `t143_batch92`（现 7 项：t143/t142/t141/t140/t139/t107/t137）。

## 4. 验证记录

### 第 95 批（2026-12-27）
- **需求/任务书**：附件《游戏架构与TaCZ全面升级任务.md》——渲染架构与 TaCZ 模型/动画/配件/音效统一移植、官方 42 模型与真实第三方（LesRaisins、Modern Warfare）本地验收、双端性能/压力对照、GitHub PR/Release 与线上发布；公开仓库/线上不携带 CC/ARR 资源。
- **实现**：`G.RenderCore`（WebGL2 主后端、WebGPU 仅探测、上下文恢复、整帧统计，D-001）；`G.TaczCore` 原始格式解析（宽容 JSON、Bedrock geometry/rotation/UV、动画采样/事件、FSM、共享缓存）；`G.TaczRuntime` 第一人称独立视模/第三人称 LOD/muzzle/六槽配件/ACOG 分划隔离/辅助 cube 隐藏/内嵌弹匣与枪托骨骼；`G.TaczAudio` 原始 OGG 解码、3D 定位、低通遮挡、声部优先级、PCM LRU；本地 ZIP/JAR 多 namespace 导入与显式官方依赖复用；CLI 转换/报告与矩阵生成脚本。
- **资源泄漏修复（第 95 批增量）**：t150 暴露既有进退线性增长；修复 `mergeStaticMeshes` 合批原零件释放、`skinGeo`/`_lodMat`/`skinMats` 共享标记、`disposeMenuOperator` Sprite+全非共享几何释放、`makeNameplate` 独占贴图标记、`Actor.setWeapon` 旧枪释放、`cleanupBattle` 玩家网格顺序与掉落/弹药/枪掉落/空投/补给清理、`opPixelTex/opMat` LRU 512（D-013）。
- **验证**：最终源码全量 **49/49 全部通过，0 失败**（`tests/logs/full_20261227_121128.log`）；t144 **35/35**、t146 **24/24**、t147 **24/24**、t148 **16/16**、t149 **24/24**、t150 **26/26**；核心单测 5/5；`check.sh` 通过；截图人工复核。t150（8 次进退）：桌面 v94 几何 298→795 / 纹理 258→808，v95 几何 214→212 / 纹理 236→426；手机 v94 294→801 / 257→793，v95 212→220 / 225→410。重新生成 `TA_CZ_COMPAT_MATRIX.md` 与 `TACZ_MW_IMPORT.json`、`RENDER_PERF_COMPARISON.json`。
- **构建与发布**：公开构建 **2,916,133 字节**，SHA-256 `2f9ec801c01e1b236603c39e1e89d4b0e5be9265000993d867823dec2178ac90`（无 TaCZ/第三方资源）；本地验收包 11,854,285 / 59,655,928 字节（gitignore）。最终增量 `d1b8fea` push/PR CI（`52061171500` / `52061177321`）均 **success**；PR #1 合并 main（`14d0139`）；注解 tag `v95`；GitHub Release `v95` 资产 `mission-action-v95.html` + `mission-action-v95.sha256`；重读 html SKILL.md 后 `scripts/deploy.sh` 覆盖发布 `app_17mdm67kryn`，线上 release **`7723849756849736921` finished**。合并后 main 运行 `52062153239` 与 tag `v95` 运行 `52062176704` 均 **success**。
- **未验证/边界**：真实硬件 GPU、真机发热/续航/30 分钟压力无证据；WebGPU 未启用；Lua 不执行；复杂 Molang/粒子时间轴不完整；glTF 动画不支持（MW 2 个）；瞄镜折射未实现；长/重枪管为 proxy；第三人称沿用现有角色姿态+TaCZ LOD。

### 第 92 批（2026-12-27）
- `tests/regression/t143_batch92.mjs`：**69/0 双端通过**（pc 1280×680 + mobile 844×390）。
- 受影响旧测试：`t133` **40/0**、`t136` **38/0**、`t141` **33/0**、`t137` **49/0**、`t130` **22/0**、`t132` **31/0**；`node scripts/balance_report.mjs --no-match` 问题数 0。
- `bash scripts/check.sh` / `bash scripts/build.sh`：通过；构建 **2,813,871 字节**，sha256 `8693c19f0cdf3536d77ef75dd56ec2990f3746437d7fea721f4049359539d633`。
- `bash scripts/test_smoke.sh`（t143/t142/t141/t140/t139/t107/t137）：**7/7 全部通过**（t143 69/0、t142 36/0、t141 33/0、t140 21/0、t139 45/0、t107 31/0、t137 49/0）。
- 全量回归 `t102–t143`（42 个，最终版构建）：`tests/logs/full_20261227_011052.log` 全量 **42/42 全部通过**（0 失败）。
- 发布：v92 覆盖发布到线上 `app_17mdm67kryn`，release `7723673048683400413` status **finished**；`docs/RELEASES.md` 已同步。
- GitHub Actions `ci`：v92（commit `b04c6ad` / tag `v92`）两次触发（push + tag）均 **success**：run `51986151084`、run `51986151280`（`check-and-build` + `smoke` 7 项：t143/t142/t141/t140/t139/t107/t137）。
- GitHub Release：已创建 `v92`（https://github.com/come344/mission-action/releases/tag/v92），资产 `mission-action-v92.html`（2,813,871 字节）+ `mission-action-v92.sha256`。。

### 第 91 批（2026-12-26）
- `tests/regression/t142_batch91.mjs`：**36/0 双端通过**（pc 1280×680 + mobile 844×390）。
- 受影响旧测试：`t106` **37/0**、`t109` **36/0**、`t112` **52/0**、`t113` **28/0**、`t124` **28/0**，双端全部通过。
- `bash scripts/check.sh` / `bash scripts/build.sh`：通过；构建 **2,791,818 字节**，sha256 `bb2e05727a89f2a8b65bc17f7222318f038fb7926232454ddc92ab73a59ea605`。
- 全量回归 `t102–t142`（41 个，最终版构建）：`tests/logs/full_20261226_230310.log` 全量 **40/41 通过**（仅 `t134_batch83` 手机云片漂移 0.6s 时序抖动；已把该断言改为轮询等待帧推进，改后单跑 **36/0**；其余 40 项全部一次通过）。
- `bash scripts/test_smoke.sh`（t142/t141/t140/t139/t107/t137）：**6/6 全部通过**（t142 36/0、t141 33/0、t140 21/0、t139 45/0、t107 31/0、t137 49/0）。
- 发布：v91 覆盖发布到线上 `app_17mdm67kryn`，release `7723644227334654945` status **finished**；`docs/RELEASES.md` 已同步。
- GitHub Actions `ci`：v91（commit `1dcfb80` / tag `v91`）两次触发（push + tag）均 **success**：run `51972643433`、run `51972643661`（`check-and-build` + `smoke` 6 项：t142/t141/t140/t139/t107/t137）。
- GitHub Release：已创建 `v91`（https://github.com/come344/mission-action/releases/tag/v91），资产 `mission-action-v91.html`（2,791,818 字节）+ `mission-action-v91.sha256`。。

### 第 90 批（2026-12-26）
- `tests/regression/t141_batch90.mjs`：**33/0 双端通过**（pc + mobile；骷髅路径几何与 150×150 渲染截图 + 键盘方向键/触屏/组合驾驶/兼容分支/ifv）。
- 受影响旧测试：`t130_batch80` **22/0**（载具部件与车轮滚动）、`t132_batch81` **31/0**（载具细节/车轮）、`t133_batch82` **40/0**（骷髅 SVG 与装备/载具）、`t136_batch85` **38/0**（五类载具专属音效）双端全部通过。
- `bash scripts/test_smoke.sh`（`t141_batch90` 33/0、`t140_batch89` 21/0、`t139_batch88` 45/0、`t107_clip_fix` 31/0、`t137_batch86` 49/0）：**5/5 通过，0 失败**。
- `bash scripts/check.sh` / `bash scripts/preflight.sh` / `bash scripts/build.sh`：全部通过；构建 **2,789,359 字节**，sha256 `de4ed94832a36a0f5aff756888cab0d31aa857890d3a6926d6a6dd6aac1ffd1b`。
- 发布：v90 已覆盖发布到线上 `app_17mdm67kryn`，release `7723601065568668904` status **finished**；`docs/RELEASES.md` 已同步。
- 全量回归 `t102–t141`（40 个，最终版构建）：**40/40 全部通过，0 失败**（`tests/logs/full_20261226_211717.log`；含 t123/t128 以及最终 `t141_batch90`）。
- GitHub Actions `ci`：v90（commit `bd6eb64` / tag `v90`）两次触发（push + tag）均 **success**：run `51953293596`、run `51953293555`（`check-and-build` + `smoke` 5 项：t141/t140/t139/t107/t137，约 7.5 分钟）。
- GitHub Release：v90 已创建并附加 `mission-action-v90.html`（2,789,359 字节）+ `mission-action-v90.sha256`。


## 5. 环境与发布要点

- 测试环境：Node ≥ 22、Python 3.9+、Chromium/Chrome（`CHROME_PATH`）；首次 `npm install`（ESLint/globals）。
- 构建：`bash scripts/build.sh [--out <path>] [--cloud-api <url>]` → 仓库根 `使命行动.html`（Git 忽略，禁止手改/提交）。
- 发布：`bash scripts/deploy.sh`（先 `--dry-run`）；App ID `app_17mdm67kryn`。成功后仅 `present_files` 交付 `online_url`，正文不贴链接、不再访问链接；把 release/字节/sha256 写入本文件与 `docs/RELEASES.md`。
- GitHub：每批 `git push origin main --tags`；`bash scripts/release_github.sh vNN "使命行动 vNN"` 在 Releases 附 `mission-action-vNN.html` + `.sha256`（资产名必须 ASCII；gh 2.4 无 release edit，脚本用 REST API 同步说明）。
- 本地 `archive/`（旧游戏/早期原型/历史探针/旧截图日志）被 `.gitignore` 排除，不推送。
- 测试注意：`scripts/test_one.sh` 默认 420s 超时；**不要并行跑多个浏览器测试**；若出现测试启动后长时间无输出、残留 `/usr/local/bin/chromium --headless=new` 进程，先清理测试 Chromium（勿杀 `/runtime/aio/app-data/browser` 的桌面 Chrome，PID 398），再单跑复核。

## 6. 已知问题 / 注意

- **公网持久化云后端未部署**：仓库已提供服务端代码/镜像/本地测试，客户端支持 `--cloud-api`；线上当前仍可用旧版 ntfy 兼容回退。下一步部署后端后重新构建即可。
- **第 91 批设计取舍**：签到第 7/14/21 天为「保留原角色/枪皮 + 追加晶体 50/100/150」，不是替换；抽奖晶体上限仅作用于 `doDraw` 抽奖奖池（军需箱/通行证/隐藏奖励未改）；单场结算晶体上限写入 `G.UI.res.credits`（其他对局外奖励如通行证/宝箱另计）；手机端没有 Shift/Ctrl/C 键，触屏冲刺/滑铲保持原逻辑（简易触控半蹲键奔跑变滑铲、独立滑铲按钮）。
- **枪械改装新交互**：固定改装当前背包主武器（`S.loadout.primary`），换枪需到背包；翻页/滚动位置 `_modalKeepScroll` 保留；`gsPick` 必须用 `G.gunsmithFor(wid)` 取默认配置，避免新枪 optic 被存空。
- **键位冲突注意**：`KeyC` 在 `sprintHeld` 时滑铲、否则蹲下；单独 `ControlLeft` 不再滑铲；`KeyZ` 趴下、空格跳跃/翻越、滑铲中空格滑铲跳保持原逻辑；改键位须同时回归 `t142/t105/t121/t134`。
- 历史偶发：`t108_home_avoid`（实时 12.8s 自动战斗受调度影响，单跑 29/0）、`t123/t128`（已固定种子）、`t134_batch83`（第 91 批全量中手机云片漂移 0.6s 时序抖动；测试已改为轮询等待云层 rotation 真正推进，最多 ~3s，改后单跑 36/0）；如再出现先单跑复核。
- 全量回归较长（41 个测试约 40–60 分钟）；单跑前先确认没有孤儿 Chromium 占用资源。
- 第 90 批载具车体朝向驾驶未改人机 AI 物理；若改 `driveVehicle` 同时回归 `t130/t132/t137/t141`。

## 7. 下一步建议（给下一位 AI）

1. 按 `AGENTS.md` §0 恢复上下文，`git status` 确认干净；先读本文件 §3/§6 了解第 91 批约束。
2. 本地验证：
   ```bash
   npm install
   bash scripts/check.sh
   bash scripts/build.sh
   bash scripts/test_one.sh t142_batch91.mjs
   ```
3. 若要让线上云存档真正持久化：把 `server/cloud-sync.mjs`（或 Docker 镜像）部署到公网 HTTPS，按 `server/README.md` 配置持久卷；然后 `bash scripts/build.sh --cloud-api https://...` → `bash scripts/deploy.sh`，更新 HANDOFF。
4. 新批次按 `AGENTS.md` §2 流程：新增 `tests/regression/t143_batch92.mjs`、跑 smoke/full、更新交接文档、`bash scripts/preflight.sh`、commit + tag vNN + push + GitHub Release。
5. 用 `node scripts/balance_report.mjs` 做每次涉及武器/模式/地图/经济改动后的体检；避免无数据支撑的盲目加内容。

---

## 8. 交接更新日志

### 第 91 批（2026-12-26，奖励上限 + 枪械改装新左栏 + 冲刺键位与滑铲）
- 版本 / tag：v91（`1dcfb80`；上一 tag `v90` = `bd6eb64`）
- 需求摘要：① 抽奖强化晶体≤50、单场结算强化晶体≤25、签到第 7/14/21 天 50/100/150；② 抽奖 CP≤80；③ 枪械改装删除「选择枪械」，配件板块移到原左栏，点配件类型标签→下方列表选配件；④ 左 Shift 双手抱枪冲刺、左 Ctrl 单手举枪冲刺、按住任一冲刺键 + C 滑铲（单独 C 蹲下）。
- 源码改动：`src/g1_data.js`（上限常量/doDraw/签到）、`src/g4_game.js`（结算封顶、冲刺/滑铲键位）、`src/g3_actors.js`（`_sprintFixedStyle` 固定姿态）、`src/g5_ui.js`（openGunsmith 重写、gsSlot/gsPick、帮助文案）、`src/01_head.html`（gsOptList 等 CSS）。
- 新增/更新测试：新增 `t142_batch91.mjs`（36 项）；重写 `t113`（28 项）；适配 `t106`（37）、`t109`（36）、`t112`（52）、`t124`（28）；`test_smoke.sh` 加入 t142。
- 验证结果：专项 36/0 双端；受影响 5 个旧测试全过；全量 `t102–t142` 40/41（仅 t134 手机云漂移时序抖动，已加固轮询并单跑 36/0）；冒烟 6/6（t142/t141/t140/t139/t107/t137）。
- 构建与发布：2,791,818 字节；sha256 `bb2e05727a89f2a8b65bc17f7222318f038fb7926232454ddc92ab73a59ea605`；release `7723644227334654945`（finished）；GitHub Release 已创建 v91（资产 mission-action-v91.html 2,791,818 字节 + .sha256）。
- 已知问题 / 下一步：见 §6/§7。

### 仓库同步（2026-12-26）
- GitHub 仓库 `come344/mission-action`（Public）；`main` 已包含 v88 基线 `25db469`、CI workflow、公开可见性文档同步、v89 工程优化（`b5904e1` / tag v89）及 v89 文档补充 `a42c43d`。

### 第 90 批（2026-12-26，载具驾驶 + 骷髅眼窝）
- 版本 / tag：v90（`bd6eb64`；上一 tag `v89` = `b5904e1`）
- 需求摘要：① 载具可自由前进/后退，不用前进方式转弯后退，左右方向键只控制方向不驱动车辆；② 骷髅头两个眼凹稍微分开。
- 源码改动：`src/g4_vehicles.js`（pManual/pThrottle/pSteer、heading 驾驶分支、转向同步镜头、车轮倒车反转、登车提示）；`src/g5_defs.js`（SKULL_SVG 眼窝中心 9.2/14.8，间距 0.6）。
- 新增/更新测试：新增 `tests/regression/t141_batch90.mjs`（33 项）；文档更新 AGENTS/README/ARCHITECTURE/TESTING/RELEASES/CHANGELOG/HANDOFF。
- 验证结果：专项 33/0 双端；受影响 t130 22/0、t132 31/0、t133 40/0、t136 38/0；冒烟 5/5（t141/t140/t139/t107/t137）；全量 40/40 全部通过；CI 两次运行 success。
- 构建与发布：2,789,359 字节；sha256 `de4ed94832a36a0f5aff756888cab0d31aa857890d3a6926d6a6dd6aac1ffd1b`；线上 release `7723601065568668904` finished；GitHub Release v90 资产齐全。
- 已知问题 / 下一步：见 §6/§7。

### 第 89 批（2026-12-26，工程优化）
- 版本 / tag：v89（`b5904e1`；docs `a42c43d`）
- 需求摘要：P0–P2 全量优化（持久化云存档、存档迁移 v3、固定种子+CI smoke、preflight、ESLint+模块拆分、地图连通性、Perf、平衡体检、新手指引、GitHub Release）。
- 验证结果：专项 21/0 双端；smoke 4/4；全量 37/39 一次通过 + t108 29/0、t121 30/0 单跑通过；CI 全部 success。发布 `7723584393596767530` finished，产物 2,786,520 字节，GitHub Release v89 已创建。

## 5. 环境与发布要点

- 测试环境：Node ≥ 22、Python 3.9+、Chromium/Chrome（`CHROME_PATH`）；首次 `npm install`（ESLint/globals）。
- 构建：`bash scripts/build.sh [--out <path>] [--cloud-api <url>]` → 仓库根 `使命行动.html`（Git 忽略，禁止手改/提交）。
- 发布：`bash scripts/deploy.sh`（先 `--dry-run`）；App ID `app_17mdm67kryn`。成功后仅 `present_files` 交付 `online_url`，正文不贴链接、不再访问链接；把 release/字节/sha256 写入本文件与 `docs/RELEASES.md`。
- GitHub：每批 `git push origin main --tags`；`bash scripts/release_github.sh vNN "使命行动 vNN"` 在 Releases 附 `mission-action-vNN.html` + `.sha256`（资产名必须 ASCII；gh 2.4 无 release edit，脚本用 REST API 同步说明）。
- 本地 `archive/`（旧游戏/早期原型/历史探针/旧截图日志）被 `.gitignore` 排除，不推送。
- 测试注意：`scripts/test_one.sh` 默认 420s 超时；**不要并行跑多个浏览器测试**；若测试长时间无输出，检查是否有孤儿测试 Chromium（`ps -eo pid,args | awk '$2=="/usr/local/bin/chromium" {print $1}'`，仅杀这些测试进程，勿杀 `/runtime/aio/app-data/browser` 的桌面 Chrome），清理后再单跑。

## 6. 已知问题 / 注意

- **公网持久化云后端未部署**：仓库已提供服务端代码/镜像/本地测试，客户端支持 `--cloud-api`；线上当前仍可用旧版 ntfy 兼容回退。下一步部署后端后重新构建即可。
- **第 95 批设计取舍**：① WebGL2 为主后端，WebGPU 只探测不启用（D-001）；② TaCZ 资源 CC BY-NC-ND/ARR 仅本机导入，公开构建与线上零第三方资源；③ 转换成功不冒充实跑：第三方独立导入缺官方依赖的枪无音源（MW 28/31 在独立环境无 shoot、LesRaisins 428 条缺失引用），不伪造音效；④ t150 的 70 帧/进退数据为 SwiftShader 单次对照，不宣称真机提速，真机 30 分钟压力/发热/续航保留未验证；⑤ 资源释放改动后必跑 t150（8 次进退）与 t144–t149。
- **第 92 批设计取舍**：
  - 「装甲强度 ×3」实现为载具 HP ×3（tank 4800 / ifv 3300 / mlrs 2550），小型车 jeep 与直升机 heli 保持 900；`damageVehicle` 的子弹/爆炸减伤倍率未改。若后续要改为「减伤倍率」实现，需要同步 `t133/t143`。
  - 载具武器槽为“按键切换 + 左键开火”（与人物 1/2/3 切枪一致），不是按一下键直接开火；HUD 有可点击武器按钮供触屏点选。
  - 右键 0.5× 变焦按「FOV ×0.5」实现（视野放大 2 倍），与人物 ADS 独立；载具中不再修改人物 `p.adsHeld`；触屏 `btnADS` 与 HUD `🔭 0.5×` 同效。
  - 直升机地狱火仅玩家走锁定流程；人机直升机仍自动机炮+火箭连携，对敌方载具有概率发锁定地狱火；锁定优先敌方载具（-8 分权重），其次步兵；0.17 rad 锁定锥 / 0.4 rad 保持锥，LOS 阻挡会丢锁。
  - 新增音效 `vehTankMg / vehIfvMg / vehHeliMissile` 已写独立合成 case；t136 已适配 15 个音效名。
- **HUD 防遮挡约束**：`#vehHint` 依赖 `width:max-content` + `left:50% translateX(-50%)` 单行居中；`#hud:has(#vehHint.ride)` 时 `#protHint` 上移、`#streakBtn` 隐藏；若改 HUD 布局需重跑 `t143` 并查看 `tests/screenshots/t143_pc/mb_*.png`。
- 历史偶发：`t108_home_avoid`（实时自动战斗受调度影响，单跑 29/0）、`t123/t128`（已固定种子）、`t134_batch83`（云片漂移时序，已改轮询等待）、`t136_batch85`（首帧慢时引擎音未及时进日志，已改为轮询等待入场+引擎音，最多 ~2s）。
- 全量回归较长（42 个测试约 45–65 分钟）；单跑前先确认无孤儿测试 Chromium 占用资源。

## 7. 下一步建议（给下一位 AI）

1. 按 `AGENTS.md` §0 恢复上下文，`git status` 确认干净；先读本文件 §3/§6 了解第 92 批载具约束。
2. 本地验证：
   ```bash
   npm install
   bash scripts/check.sh
   bash scripts/build.sh
   bash scripts/test_one.sh t143_batch92.mjs
   ```
3. 若要让线上云存档真正持久化：把 `server/cloud-sync.mjs`（或 Docker 镜像）部署到公网 HTTPS，按 `server/README.md` 配置持久卷；然后 `bash scripts/build.sh --cloud-api https://...` → `bash scripts/deploy.sh`，更新 HANDOFF。
4. 新批次按 `AGENTS.md` §2 流程：新增 `tests/regression/t144_batch93.mjs`、跑 smoke/full、更新交接文档、`bash scripts/preflight.sh`、commit + tag vNN + push + GitHub Release。
5. 用 `node scripts/balance_report.mjs` 做每次涉及武器/模式/地图/载具/经济改动后的体检。

---

## 8. 交接更新日志

### 第 95 批（2026-12-27，渲染架构与 TaCZ 资源基础统一升级）
- 版本 / tag：v95（`14d013961224cc0a79e0c5e4a69d0af736fb0c05`，PR #1 合并提交；上一 tag `v94` = `9388670` / main 旧 `652f5ae`）
- 需求摘要：完整执行《游戏架构与TaCZ全面升级任务.md》——统一渲染/TaCZ 基础，官方 42 模型 + 真实 LesRaisins JAR + Modern Warfare ZIP 本地验收，双端回归与 v94→v95 性能/资源对照，修复发现的进退资源泄漏，公开无资源构建，PR/CI/tag/Release/线上发布。
- 源码改动：`src/g8_render.js`、`src/g8_tacz_core.js`、`src/g8_tacz.js`、`src/g2_world.js`、`src/g3_actors.js`、`src/g4_game.js`、`src/g5_ui.js`、`src/01_head.html`、`src/02_ui.html`、`src/build.py`、`src/build.manifest.json`；工具 `tools/tacz/{build-bundle,render-matrix}.mjs`；测试 `t144`–`t150`、`tests/tacz/tacz_core.test.mjs`。
- 验证结果：全量 `t102–t150` **49/49 通过，0 失败**；专项 t144 35/35、t146 24/24、t147 24/24、t148 16/16、t149 24/24、t150 26/26；核心单测 5/5；`check.sh` 通过；t150 资源泄漏修复后几何持平、纹理收敛。
- 构建与发布：公开构建 **2,916,133 字节** / `2f9ec801c01e1b236603c39e1e89d4b0e5be9265000993d867823dec2178ac90`；最终增量 `d1b8fea` push/PR CI 均 success；PR #1 合并 `14d0139`；tag `v95`；GitHub Release v95 资产齐全；线上 release `7723849756849736921` finished（覆盖 `app_17mdm67kryn`，无第三方资源公开版）。
- 已知问题 / 下一步：见上方 §0 与 D-013；真机 GPU/发热/续航/长时压力待设备验证。

### 第 92 批（2026-12-27，载具装甲 ×3 + 武器槽 + 0.5× 变焦 + 地狱火锁定）
- 版本 / tag：v92（`b04c6ad`；上一 tag `v91` = `1dcfb80`）
- 需求摘要：① 地面载具除小型车外装甲强度 ×3；② 坦克/步战车 1 主炮 2 同轴机枪，鼠标右键 0.5× 变焦；③ 武装直升机 1 机炮 2 火箭弹 3 可锁定目标的地狱火导弹。
- 源码改动：`src/g1_data.js`（HP ×3、VEH_WEAPONS、mg/hellfire 参数、VEH_SFX 3 个新音效 + sfx case）、`src/g4_vehicles.js`（武器槽/冷却/开火/地狱火模型与追踪/锁定/变焦镜头/HUD 依赖方法）、`src/g4_game.js`（载具内 1/2/3 键与右键变焦）、`src/g5_ui.js`（HUD 武器槽/变焦/锁定 + 按钮事件 + btnADS 车内变焦）、`src/01_head.html` + `src/02_ui.html`（vehHint 样式、vehLock、防遮挡）。
- 新增/更新测试：新增 `t143_batch92.mjs`（69 项）；更新 `t133_batch82.mjs`（40 项）、`t136_batch85.mjs`（38 项）；`test_smoke.sh` 加入 t143。
- 验证结果：专项 69/0 双端；受影响 6 个旧测试全过；冒烟 7/7；全量 `t102–t143` **42/42 全部通过**（`full_20261227_011052.log`）；CI 两次触发均 success（run 51986151084 / 51986151280）。
- 构建与发布：2,813,871 字节；sha256 `8693c19f0cdf3536d77ef75dd56ec2990f3746437d7fea721f4049359539d633`；release `7723673048683400413`（finished）；GitHub Release 已创建 v92（资产 mission-action-v92.html 2,813,871 字节 + .sha256）。
- 已知问题 / 下一步：见 §6/§7。

### 第 91 批（2026-12-26，奖励上限 + 枪械改装新左栏 + 冲刺键位与滑铲）
- 版本 / tag：v91（`1dcfb80`；上一 tag `v90` = `bd6eb64`）
- 需求摘要：① 抽奖强化晶体≤50、单场结算强化晶体≤25、签到第 7/14/21 天 50/100/150；② 抽奖 CP≤80；③ 枪械改装删除「选择枪械」，配件板块移到原左栏，点配件类型标签→下方列表选配件；④ 左 Shift 双手抱枪冲刺、左 Ctrl 单手举枪冲刺、按住任一冲刺键 + C 滑铲（单独 C 蹲下）。
- 源码改动：`src/g1_data.js`（上限常量/doDraw/签到）、`src/g4_game.js`（结算封顶、冲刺/滑铲键位）、`src/g3_actors.js`（`_sprintFixedStyle` 固定姿态）、`src/g5_ui.js`（openGunsmith 重写、gsSlot/gsPick、帮助文案）、`src/01_head.html`（gsOptList 等 CSS）。
- 新增/更新测试：新增 `t142_batch91.mjs`（36 项）；重写 `t113`（28 项）；适配 `t106`（37）、`t109`（36）、`t112`（52）、`t124`（28）；`test_smoke.sh` 加入 t142。
- 验证结果：专项 36/0 双端；受影响 5 个旧测试全过；全量 `t102–t142` 40/41（仅 t134 手机云漂移时序抖动，已加固轮询并单跑 36/0）；冒烟 6/6（t142/t141/t140/t139/t107/t137）。
- 构建与发布：2,791,818 字节；sha256 `bb2e05727a89f2a8b65bc17f7222318f038fb7926232454ddc92ab73a59ea605`；release `7723644227334654945`（finished）；GitHub Release 已创建 v91（资产 mission-action-v91.html 2,791,818 字节 + .sha256）。
- 已知问题 / 下一步：见 §6/§7。

### 仓库同步（2026-12-26）
- GitHub 仓库 `come344/mission-action`（Public）；`main` 已包含 v88 基线 `25db469`、CI workflow、公开可见性文档同步、v89 工程优化（`b5904e1` / tag v89）及 v89 文档补充 `a42c43d`。

### 第 90 批（2026-12-26，载具驾驶 + 骷髅眼窝）
- 版本 / tag：v90（`bd6eb64`；上一 tag `v89` = `b5904e1`）
- 需求摘要：① 载具可自由前进/后退，不用前进方式转弯后退，左右方向键只控制方向不驱动车辆；② 骷髅头两个眼凹稍微分开。
- 源码改动：`src/g4_vehicles.js`（pManual/pThrottle/pSteer、heading 驾驶分支、转向同步镜头、车轮倒车反转、登车提示）；`src/g5_defs.js`（SKULL_SVG 眼窝中心 9.2/14.8，间距 0.6）。
- 新增/更新测试：新增 `tests/regression/t141_batch90.mjs`（33 项）；文档更新 AGENTS/README/ARCHITECTURE/TESTING/RELEASES/CHANGELOG/HANDOFF。
- 验证结果：专项 33/0 双端；受影响 t130 22/0、t132 31/0、t133 40/0、t136 38/0；冒烟 5/5（t141/t140/t139/t107/t137）；全量 40/40 全部通过；CI 两次运行 success。
- 构建与发布：2,789,359 字节；sha256 `de4ed94832a36a0f5aff756888cab0d31aa857890d3a6926d6a6dd6aac1ffd1b`；线上 release `7723601065568668904` finished；GitHub Release v90 资产齐全。
- 已知问题 / 下一步：见 §6/§7。

### 第 89 批（2026-12-26，工程优化）
- 版本 / tag：v89（`b5904e1`；docs `a42c43d`）
- 需求摘要：P0–P2 全量优化（持久化云存档、存档迁移 v3、固定种子+CI smoke、preflight、ESLint+模块拆分、地图连通性、Perf、平衡体检、新手指引、GitHub Release）。
- 验证结果：专项 21/0 双端；smoke 4/4；全量 37/39 一次通过 + t108 29/0、t121 30/0 单跑通过；CI 全部 success。发布 `7723584393596767530` finished，产物 2,786,520 字节，GitHub Release v89 已创建。
