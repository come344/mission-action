# 架构与源码地图

## 1. 构建产物与加载顺序

`src/build.py` 做纯文本拼接（无打包器、无转译）：

```
01_head.html  (<head> + 全部 <style>)
02_ui.html    (DOM: 大厅/模式/设置/弹窗/触屏按钮等)
three.min.js  (r157，内联为独立 <script>)
<script> g1_data.js   — 数据/常量/工具/奖励/音频入口
<script> g2_world.js  — 地图构建、角色/武器低模、天空
<script> g3_actors.js — 高模角色/第一人称手臂/手持武器/FX
<script> g4_game.js   — Game 核心（状态机/战斗/模式/AI/载具/拾取/隐藏信号）
<script> g6_account.js— 账号/云同步/存档合并
<script> g5_ui.js     — UI 层（最后加载，启动时读取 G.Game / G.S）
</body></html>
```

所有 JS 共享同一个全局作用域，`window.G` 是总命名空间（`G.Game`、`G.UI`、`G.S`、`G.MAPS`、`G.WEAPONS`、`G.MODES` 等）；测试通过 `page.evaluate` 直接访问 `G` / `WMAP` / `MMAP` 等顶层标识符。**改拼接顺序前先确认没有跨文件顶层常量依赖**。

## 2. 模块职责与常用改动入口

### `src/01_head.html`（约 164 KB）
- 全部 CSS：大厅布局、模式格 `.qchip`、弹窗、HUD、触屏按键、媒体查询/竖屏提示、`#touch.simple` 等。
- 第 87 批：`.qchip[data-mode="melee"]` 高亮；第 88 批：`.qchip[data-mode="pistol"]` 高亮、`#btnHidden` 样式。

### `src/02_ui.html`（约 18 KB）
- 全部静态 DOM：`.mSide` 侧边菜单（`btnCard` / `btnHidden` / `btnAch` 等）、`btnQuick` 文案、`quickModeCount`、`modal` 骨架、触屏按钮定义 `#touch`。
- **静态计数文案必须与运行时数据同步**：如「13 种模式 · 35 张地图」、`quickModeCount` 默认「13 种」。

### `src/g1_data.js`（约 543 KB，静态数据 + 基础函数）
| 内容 | 关键符号/位置 |
| --- | --- |
| 武器/配件/投掷物/被动/角色/名片/皮肤数据 | `WEAPONS`, `WMAP`, `ATTS`, `CARDS`, `CARDS_B31`, `HIDDEN_CARDS`, `GUN_SKINS`, `OUTFITS` |
| 第 88 批隐藏奖励 | `HIDDEN_CARDS`（5 张 `hidden:true` 专属名片）、`G.PUBLIC_CARDS`、`cardsUnlocked`、`missingCollectibles`、`hiddenRewardStatus`、`grantHiddenReward` |
| 随机收藏补发 | `missingCollectibles` / `grantRandomMissing`（普通池排除隐藏名片） |
| 地图元数据 | `MAPS`（`G.MAPS`）、`G.STD_MAPS = MAPS.filter(!armor)`、`ARMOR_MAPS`、`WAR_MAPS`、`MMAPD` |
| 模式元数据 | `MODES`（v88 共 13 个）、`MODE_WEAPON`、`NO_SKILL_MODES = ['sd','gg','sniper','melee','pistol']`、`skillsOff()` |
| 通行证/签到/抽奖/军需箱 | `bpRewardsFor`、`claimMonthlySign`、`doDraw`、`openCrate`、`_bpCache`、`_seasonGen` |
| 存档/工具 | `defaultSave()`、`loadSave()`、`persist()`、`audioInit()`、`sfx()`、`G.VEH_SFX` |

### `src/g2_world.js`（约 305 KB，世界/模型/地图）
| 内容 | 关键符号 |
| --- | --- |
| 地图构建入口 | `buildMap(mapId, big, opt)` → `{ meta, group, colliders, destructibles, spawns, vehPads, nav, ... }`；`big=true` 时整图 ×1.45（大战场） |
| 主题/建筑风格表 | `BLD_STYLE`、`DOM_EXTRA`、`theme` 表（`theme = { ... oldtown: layOldtown, armorairbase: layArmorairbase, campus: layCampus, skyport: laySkyport, armorsolar: layArmorsolar, ... }`） |
| 通用建筑/掩体工具 | `MapBuilder.prototype.addBuilding/addBox/addCyl/trySandbag/tryCrate/tryCyl/tryTree/rectFree` |
| 地图布局函数 | `layHarbor`, `layOldtown`, `layCampus`, `laySkyport`, `layArmorsolar`, `armorVariantLayout` 等 |
| 角色/武器低模 & 高模 | `buildOperator`, `buildOperatorRig`, `buildOperatorLOD`；装备 `userData.gear.vest/pack` |
| 天空/云/夜图 | `pixelSky`（`_noAniso` 轻量渐变）、`skyCloudTexture`、`skyClouds2D`（2D Sprite 云片，夜图无云） |

**关键坑点（第 88 批）**：`skyport` 元数据尺寸 94，但大战场以 `big=true` 构建时 `S=136`；`laySkyport` 开头用 `_k = S / 94` 的缩放代理包装 `B`，让坐标与建筑等比放大，否则建筑会挤在中央、出生点面对边界剪影。新增可进大战场的地图若写固定坐标，必须做同样处理（或全部按 `S` 归一化）。

### `src/g3_actors.js`（约 146 KB，角色/武器/特效）
- 第一人称手臂/武器建模与贴图、更精细的枪械瞄具模型、角色网格（高模）、命中特效 `FX.burst`、枪皮材质等。
- 打针动作（第一人称左臂仅留针眼红点，无白色圆贴/红十字、无音效）、冲刺两套动作、半蹲/匍匐/滑铲/翻越姿态相关建模。

### `src/g4_game.js`（约 538 KB，核心玩法，改动最频繁）
| 系统 | 关键符号/说明 |
| --- | --- |
| Game 对象 | `const Game = G.Game = { ... }`；主循环 `updateBattle(dt)`、状态 `menu/deploy/battle/ended`、`subState` |
| 开局/清理 | `startBattle(cfg)`、`cleanupBattle()`；`startBattle` 内依次：清理 → 选图 `getMap(mapId, war? big)` → `spawnHiddenCache()` → 载入配装/模式规则 → 创建玩家/人机/据点/载具 |
| 模式规则 | `makeProfile`、`rollRoster`、`onKill`、`checkMatchEnd`、`getHudScore`、`scoreText`、`canZone`、`cycleLoadoutGroup`、`applyPendingGroup`、`doRespawn`、`tryPickupGun`、`applyGunDrop` |
| 第 88 批「手枪对决」 | 分支关键词 `mode === 'pistol'`：开局主副=`S.loadout.secondary`（非手枪回落 `glock`）、人机 `MODE_WEAPON.pistol`、`noHex`、禁切配装、禁拾非手枪、禁占点、计分/结算/HUD 文案 `🔫 手枪对决 · 仅手枪` |
| 第 88 批隐藏信号 | `spawnHiddenCache()` / `updateHiddenCache(dt)` / `collectHiddenCache()`：每局随机 1 处（避开中心 11m、0.7m 碰撞净空），金色立方体 + 环 + `?` Sprite + 10m 金色信标光柱；`subState==='playing'` 且玩家存活、未乘车、2.2m 内触发 `G.grantHiddenReward()`；`cleanupBattle` 重置并释放纹理/光柱几何材质 |
| 智能战斗/人机 | `updateBot`、`updatePlayerAI`、`updatePlayerVehicleScan`、`updatePlayerVehicleAI`、`homeDist`/`inEnemyHome`、聊天 `updateChat` |
| 载具 | `enterVehicle`/`exitVehicle`/`vehicleFire`、`G.VEH_SFX` 五类载具专属音效、`vehPads` |
| 武器/配件/拾取 | `playerShoot`、`gunScore`、`takePickedWeapon`、`applyGunDrop`、`updateGunDrops` |
| 第 88 批小地图/隐藏提示 | `updateWorldFx(dt)` 首段调用 `updateHiddenCache(dt)`，首次进入 `playing` 弹一次 toast「战场藏有 1 处…」 |
| HUD 文案 | `getHudScore()` 返回 `obj/scoreText`；`modeSub` 在 `g5_ui.js` |

### `src/g5_ui.js`（约 367 KB，界面层）
- 页面切换 `showMenu/startBattle/deploy/...`、`refreshMenu()`、事件绑定 `on(...)`（`btnHidden` 绑定 `openHidden()`）、`openModal`、`toast`、`medal`。
- 大厅模式格：从 `MODES` 动态渲染 `.qchip`；静态 `quickModeCount` 在 `02_ui.html`。
- 弹窗：`openCards()`（隐藏名片未拥有显示 `？？？ · 隐藏名片` 且不可装备；拥有可 `equipCard`）、`openHidden()`（隐藏发现档案：进度标签 + 5 张卡 + 破译记录 `S.hiddenLog`）、`openPass()`（仅当前赛季 `#seasonNowBar`，S7+ 用 `_seasonGen` 随机）。
- 触控：`TOUCH_BTN_DEFS`、简易模式合并半蹲/滑铲、`oneTapADS`、摇杆前推冲刺、`#chatBar` 可拖动。
- `modeSub(mode)`：`pistol → '4v4 · 手枪 N 杀'`、`melee → '4v4 · 近战 N 杀'` 等。

### `src/g6_account.js`（约 42 KB，账号与同步）
- 本地账号/密码/记住密码/忘记密码/绑定邮箱/云端存档；`AUTOSYNC_KEY='cod_op_autosync_v1'`；`ACC.mergeSaves(a,b)`。
- **第 88 批**：`hiddenFound` 取最大、`hiddenLog` 并集去重并截断 12 条——新存档字段若需要跨端同步，必须同步更新 `mergeSaves`。

## 3. 数据与接口速查

- **新增模式**：在 `g1_data.js` 的 `MODES` 注册；按需更新 `MODE_WEAPON`、`NO_SKILL_MODES`；在 `g4_game.js` 补 `makeProfile` / `rollRoster` / `startBattle` 武器分支 / `noHex` / 计分 `onKill` / `checkMatchEnd` / `getHudScore` / `scoreText` / `canZone` / 拾取限制 / 切配装限制；`g5_ui.js` 补 `modeSub`、`deploy` 预览；大厅 `02_ui.html` 静态文案计数、`01_head.html` 高亮；同步更新 `tests` 中断言模式数的测试。
- **新增地图**：`g1_data.js` 的 `MAPS` 插入元数据；若进大战场/装甲池再改 `WAR_MAPS`/`ARMOR_MAPS`；`g2_world.js` 的 `BLD_STYLE`/`DOM_EXTRA`/`theme` 注册 + 末尾写 `layXxx(B,S,R)`；确保出生点 0.46m 净空、建筑有门/室内隔断、碰撞体/掩体合理；全量计数测试与地图池测试同步。
- **新增隐藏/稀有奖励**：数据表 + 随机池隔离（如 `PUBLIC_CARDS`）+ 发奖入口 + 持久化字段 + `mergeSaves` + 弹窗入口 + 测试（普通池/一键解锁/补发均不泄露）。
- **新存档字段**：`defaultSave()` 加默认值 → `loadSave` 容错/规范化 → `mergeSaves` 合并规则 → 测试刷新后持久化与双端合并。
- **音效**：`g1_data.js` `sfx(name)` 的 `case` 与 `audioInit()`；载具专属在 `G.VEH_SFX`；`sfx('med')` 已删除不要再加回。

## 4. 测试架构

- `tests/lib/cdp.mjs`：零依赖 CDP 驱动（spawn Chromium + WebSocket + `Runtime.evaluate`）；`launch({width,height,mobile})` 返回 `{ ev, nav, wait, shot, close, errors }`。截图自动创建父目录。
- `tests/regression/t102–t139`：按批次验收，每个脚本独立启动浏览器、独立读写大厅/战斗状态；大部分支持 `桌面 1280×680` + `手机 844×390` 双循环。
- 测试不再硬编码机器路径：统一由各文件头部 `__HERE/ROOT/FILE/DIR` 解析仓库根、根目录 `使命行动.html`、`tests/screenshots/`。
- 常见页面内入口：`G.Game.startBattle({mode,mapId,diff:1,ranked:false,training:false})`、`G.Game.subState='playing'; countdown=0; playerLocked=false; paused=false; frozenAI=true`、`g.updateBattle(dt)`、`g.onKill`、`G.buildMap`、`G.defaultSave()`、`G.UI.toast` 可在页面 eval 内 patch。
- 注意 Node 作用域与页面作用域隔离：如 `WMAP`、`G` 只能在 `page.evaluate` 内使用；Node 侧用 `J(await ev('JSON.stringify(...)'))` 取回。

## 5. 历史坑点（改动前必读）

1. **UI/聊天禁止“人机”字样**：所有面向玩家文本用「敌方 / 对手 / 队友 / 干员 / 随机档案」等替代。
2. **静态 HTML 计数不会自动跟随 MODES/MAPS**：`02_ui.html` 的「13 种模式 · 35 张地图」、`quickModeCount` 必须手改，`t138` 等会断言。
3. **大战场大图 1.45 倍**：固定坐标布局需随 `S` 缩放（见 `laySkyport`）。
4. **地图建筑/出生点**：`B.rectFree` 放置前检查；`t107` 验证 35 图全部出生点 0.46m 净空、`t108` 验证 35 图基地胶囊；`t137/t139` 验证装甲图 8 张载具编成两两不同。
5. **`buildOperator` 与 `buildOperatorRig` 要同步**：背心前板 `-Z`、背包 `+Z`，否则第一/第三人称不一致。
6. **内存释放**：独占几何/材质/贴图用完即释放；共享资源标 `__shared`（`UNIT_*`、`MATC`、`pixel`），地图缓存单图 LRU，`cleanupBattle` 负责重置隐藏信号/太阳/星空/载具状态。
7. **贴图滤镜**：`pixelSky` 标 `_noAniso` 不进 8x 各向异性；不要给 2D 云/天空贴图加各向异性开销（手机会发热）。
8. **`grantRandomMissing` 本身不 `persist()`**：由调用方（`grantHiddenReward` / 奖励弹窗流程）统一持久化。
9. **隐藏名片**：`cardsUnlocked` 的 `unlockAll` 分支也不返回未拥有隐藏名片；`missingCollectibles` 排除 `hidden`；人机随机名片用 `PUBLIC_CARDS.length` 或 `CARDS.length - HIDDEN_CARDS.length - 1`。
10. **测试偶发**：`t123`（120m 精确命中受负载/随机弹道影响）、`t128`（LOD 最暗材质阈值随机 outfit）、历史 `t105/t121/t127` 偶发；先读日志单跑复核，不要直接当作新功能回归。
