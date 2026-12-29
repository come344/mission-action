# 架构与源码地图（v89）

## 1. 构建产物与加载顺序

`src/build.py` 读取 `src/build.manifest.json`，把每个组的 `files` 顺序拼接进**同一个 `<script>`**（组顺序即加载顺序）：

```
01_head.html  (<head> + 全部 <style> + meta cod-cloud-api)
02_ui.html    (DOM: 大厅/模式/设置/弹窗/触屏按钮等)
three.min.js  (r157，内联为独立 <script>)
<script> g1_data.js                                  — 数据/常量/工具/奖励/音频入口
<script> g2_world.js                                 — 地图构建、连通性校验、角色/武器低模、天空
<script> g3_actors.js                                — 高模角色/第一人称手臂/手持武器/FX
<script> g4_game.js (g4_setup.js + g4_game.js + g4_vehicles.js + g4_util.js)
         g4_setup: 响应式辅助/聊天模板/ G.Perf 性能观测
         g4_game : Game 核心（状态机/战斗/模式/AI/拾取/隐藏信号）
         g4_vehicles: 载具系统 + addVehicleDetails
         g4_util : setDailyMax / makeLetterSprite
<script> g6_account.js                               — 账号/云同步/mergeSaves/持久化后端适配
<script> g5_ui.js (g5_defs.js + g5_ui.js + g5_art.js + g5_boot.js)
         g5_defs : cardHTML / SKULL_SVG / 辅助开关 / TOUCH_BTN_DEFS
         g5_ui   : UI 主对象（大厅/弹窗/匹配/部署/触屏/设置/云账号设置）
         g5_art  : escapeHtml / operatorSVG
         g5_boot : window load 启动
</body></html>
```

所有 JS 共享同一个全局作用域，`window.G` 是总命名空间（`G.Game`、`G.UI`、`G.S`、`G.MAPS`、`G.WEAPONS`、`G.MODES` 等）；测试通过 `page.evaluate` 直接访问 `G` / `WMAP` / `MMAP` 等顶层标识符。
**新增/拆分源文件必须更新 `src/build.manifest.json`**；`scripts/check.sh` 会检查跨文件顶层声明冲突与 ESLint 规则。

`build.py` 参数：
- `--out <path>`：输出路径（默认仓库根 `使命行动.html`）
- `--cloud-api <url>`：写入 `<meta name="cod-cloud-api" content="...">`，启用持久化云存档后端（也可用环境变量 `COD_CLOUD_API`）

## 2. 模块职责与常用改动入口

### `src/01_head.html` / `src/02_ui.html`
- 全部 CSS 与静态 DOM；`btnQuick` 文案「选择模式与地图 · 15 种模式 · 44 张地图」、部署页 `#modeChips`（第 103 批已删除大厅左下 `modePanel`/`quickModeCount`/`.qchip` 模式格，模式只在部署页选择；第 104 批新增第 15 种 `roulette` 轮盘大乱斗 chips）、侧边菜单（`btnChar`→`btnLoadout` 居顶，第 93 批已删除 `btnHidden`、第 103 批已删除独立 `btnGunsmith`）、弹窗骨架、触屏按钮；`#btnBM` 使用与其它 `.mSideBtn` 相同的黑色幽灵按钮样式。第 104 批大厅 3D 背景由 `buildMenuScene` 生成暗色室内战术训练场 + 顶部 4 盏吊灯（`menuRange` 标记 `indoor-training-range`）。
- **静态计数文案不随 MODES/MAPS 自动更新**，改数量时必须同步，旧测试会断言。

### `src/g1_data.js`（约 5440 行）
| 内容 | 关键符号 |
| --- | --- |
| 武器/配件/投掷物/被动/角色/名片/皮肤 | `WEAPONS`, `WMAP`, `ATTS`, `CARDS`, `CARDS_B31`, `PUBLIC_CARDS`（= `CARDS`，372 张均为普通名片）, `GUN_SKINS`, `OUTFITS` |
| 隐藏奖励 | 第 93 批已取消（无隐藏发现入口/未知信号/隐藏专属名片；旧存档 legacy 字段在迁移与合并时删除） |
| 地图/模式元数据 | `MAPS`(44), `STD_MAPS`(34), `ARMOR_MAPS`(10), `WAR_MAPS`(9), `MMAPD`, `MODES`(15，第 104 批含 `roulette` 轮盘大乱斗), `MODE_WEAPON`, `NO_SKILL_MODES`（含 `roulette`）, `skillsOff()`, `ROULETTE_WHEEL`(8 类)/`ROULETTE_STEP=20`/`rouletteWeaponPool` |
| 强化养成（第 104 批） | `baseMods()`/`META_UPS` **76 项**（新增 50 项：武器/距离/残血增伤、穿甲/暴击、后坐力/散布/连发、载具增减伤、弹/近/远/残血/医疗/载具减伤、出生保护、恢复/打药/击杀回复换弹补弹、移动/开镜/蹲/滑铲/翻越/换弹/切枪/横移/残血移速、滑铲翻越冷却、载具速转、击杀冲刺护盾、闪光/减速抗性、医疗减伤）；`metaCost`=(base+step×lv)×1.6；`BOT_META_POOL` 72 项；`metaAllMaxed()` 满级后 `addRandomMeta` 按 `META_META_CP_FALLBACK=60` CP/次、抽奖/军需箱跳过强化并额外折算 CP |
| 存档与迁移 | `defaultSave()`(v3), `loadSave()`, `migrateSave()`, `G.SAVE_VERSION=3`, `SAVE_MIGRATIONS`（v1→v2 关闭辅助，v2→v3 删除旧隐藏奖励遗留字段 hiddenFound/hiddenLog；新字段必须追加迁移） |
| 通行证/签到/抽奖/军需箱 | `bpRewardsFor`, `claimMonthlySign`, `doDraw`, `openCrate`, `_bpCache`, `_seasonGen` |
| 音频 | `audioInit()`, `sfx()`, `G.VEH_SFX` |

### `src/g2_world.js`（约 4660 行）
- `buildMap(mapId, big, opt)`：返回 `{ meta, group, colliders, destructibles, spawns, zones, sites, hpSpots, vehPads, nav, ... }`；大战场 `big=true` 整图 ×1.45。
- `G.validateMapConnectivity(map)`（第 89 批）：主连通域覆盖率、全部出生点/据点/炸弹点/热点可达、阵营基地到目标点存在路径、基地到全部目标点平均距离公平度（默认阈值 reachRatio≥0.60 / 公平度≤2.6）。全量结果见 `tests/regression/t140_batch89.mjs`。
- `BLD_STYLE` / `DOM_EXTRA` / `theme` 表 + `layCampus/layOldtown/laySkyport/layArmorsolar/...`；`skyport` 用 `_k=S/94` 代理缩放适配大战场。
- `buildOperator` / `buildOperatorRig` / `buildOperatorLOD`（背心前板 `-Z`、背包 `+Z`；第 104 批仅动漫角色走 `animeShoePick`+`addAnimeShoe` 6 款鞋并写 `userData.shoes`）；`pixelSky` / `skyCloudTexture` / `skyClouds2D`（第 99 批起云底按 `max(42, S*0.32)` 抬高，装甲 200×200 大图云底 ≥64m，避免低云贴建筑）。
- 第 104 批高清贴图：`PIX_STYLE_MAP`（44 图→10 主题砖/石/混凝土/工业/金属/木/灰泥/砂岩/雪/现代）、`pixelStyleForMap`、`pixDrawAtlas`（4×256² CanvasTexture，Repeat/Linear/anisotropy=8，`PIX_LRU` 96）、`pixelSet`/`pixelGeo`（uv 平铺）/`pixelGround`（512²，省电 256²）；`buildMap` 写 `group.userData.pixStyle/pixKeys`，`disposeMapGroup` 释放。

### `src/g3_actors.js`（约 2400 行）
- 第一人称手臂/武器建模、瞄具模型、角色高模、枪皮材质、`FX.burst` 等特效；打针左臂仅留针眼红点（无贴纸/音效）；`_e1/_e2/_e3` 共享临时向量也定义在此文件顶部。

### `src/g4_setup.js`（约 310 行）
- 横竖屏自适应辅助 `_evalLandMedia/_findCssBrace/_cssForLandscape/_landViewportUnits`、聊天模板 `BOT_MENTION_TPL` / `PLAYER_MENTION_TPL`、**`G.Perf`**：
  - `mark(name, extra)` 记录 performance 标记（`lobbyReady`、`mapBuild:<id>`、`battleStart:<mode>`）
  - `frame(now)` 主循环采样（最近 240 帧）
  - `snapshot()` 输出 `{fps, frameAvgMs, frameP95Ms, drawCalls, triangles, heapMB, marks}`
  - `?debug=1` 或 `window.COD_DEBUG=true` 时创建 `#perfOverlayDebug` 面板（左下角，每 400ms 刷新）

### `src/g4_game.js`（约 6860 行，Game 主对象）
| 系统 | 关键符号/说明 |
| --- | --- |
| 主循环/初始化 | `init()`（rAF `step` 中先 `G.Perf.frame(now)` 再 `this.loop(now)`；`G.UI.init()` 后 `G.Perf.initOverlay()`）、`updateBattle(dt)` |
| 开局/清理 | `startBattle(cfg)`（先 `Perf.mark('battleStart:...')`，选图→规则/配装；第 93 批取消 `spawnHiddenCache()`）、`cleanupBattle()` |
| 模式规则 | `makeProfile`、`rollRoster`、`onKill`、`checkMatchEnd`、`getHudScore`、`scoreText`、`canZone`、`cycleLoadoutGroup`、`doRespawn`、`tryPickupGun`、`applyGunDrop` |
| 手枪对决 | `mode === 'pistol'`：主副=背包副手枪（默认 glock）、人机随机手枪、`noHex`、禁切配装/禁拾非手枪/禁占点；计分/结算/HUD 同步 |
| 霜冻弹修复 | `cryoAt(x,z,owner)` 使用 `owner`（第 89 批 ESLint no-undef 修复了原 `o` 未定义） |
| 智能战斗/载具/拾取 | `updateBot`/`updatePlayerAI`/`updatePlayerVehicleScan`/`updatePlayerVehicleAI`、`enterVehicle/exitVehicle/vehicleFire`、`gunScore/takePickedWeapon/applyGunDrop` |

### `src/g4_vehicles.js` / `src/g4_util.js`
- 载具系统（`G.rayVehicle` 爆反装甲、`G.VEH_SFX` 五类专属音效、`G.disposeMapGroup`、`armorVariantLayout` 等）与 `addVehicleDetails` 细节；`G.setDailyMax`、`makeLetterSprite`。
- **载具装甲 / 武器槽 / 变焦 / 地狱火（第 92 批）**：
  - `g1_data.js`：`VEHICLES` 中 tank 4800 / ifv 3300 / mlrs 2550（×3），jeep 900、heli 900 不变；新增 `G.VEH_WEAPONS`（tank/ifv：1 主炮 + 2 同轴机枪；heli：1 机炮 + 2 火箭弹 + 3 地狱火导弹 lock；jeep/mlrs 仅 1 号）；`G.VEH_SFX` 新增 `tank.mg='vehTankMg'`、`ifv.mg='vehIfvMg'`、`heli.missile='vehHeliMissile'`，sfx 中各有独立 case；heli 新增 `hellfireDmg 340 / hellfireSplash 5.4 / hellfireCd 4.2 / hellfireSpeed 48 / hellfireRange 170 / hellfireLockT 0.55`，tank/ifv 新增 `mgName/mgDmg/mgCd/mgSpeed`。
  - `g4_vehicles.js`：`vehicleWeapons / selectVehicleWeapon / toggleVehicleZoom / heliLockInfo / updateHeliLock`；`vehicleFire(v,actor,isBot,slot)` 分派 `_vehFireSlot`（独立冷却：slot1 `fireCd`、同轴机枪 `mgCd`、直升机火箭 `mainCd`、地狱火 `hellfireCd`）；`spawnVehShot(...,opts)` 支持 `hellfire` 专用模型（橄榄绿弹体+黄环+尾翼+蓝白尾焰）、`homing` 追踪转向（turnRate 2.9 rad/s，24→48m/s）、`vehMul 1.5`；`updateHeliLock` 在 0.17 rad 锁定锥内优先敌方载具，0.55s 锁定，保持锥 0.4 rad / 1.25× 距离，LOS 校验，切出 3 号/目标被毁自动解锁；玩家每帧更新，bot 仍走自动机炮+火箭连携（对敌方载具偶尔地狱火）。
  - `g4_game.js`：载具内 `1/2/3` 键调用 `selectVehicleWeapon`（不再切换人物武器槽）；载具中右键调用 `toggleVehicleZoom`（FOV ×0.5，不再触发人物 ADS）；`updatePlayerVehicle` 用 `v.zoomK` 平滑变焦；下车/上车重置 `selWeapon/zoomOn/zoomK/锁定`。
  - `g5_ui.js` + `02_ui.html` + `01_head.html`：`frameHud` 载具 HUD 显示武器槽按钮（`data-vslot`，激活高亮 / 地狱火锁定 🔒）、`🔭 0.5×` 按钮（`data-vzoom`）、当前槽位装填与提示；`#vehLock` 显示「锁定中 x% / 🔒 已锁定：目标名 · 左键发射地狱火」；点击委派调用 `selectVehicleWeapon / toggleVehicleZoom`，触屏「开镜」按钮在车内同效；`#vehHint` 用 `width:max-content` 单行自适应，`#hud:has(#vehHint.ride)` 时上移 `#protHint` 并隐藏 `#streakBtn` 防重叠。
- **驾驶控制（第 90 批）**：玩家手动驾驶走 `v.pManual=true` + `v.pThrottle / v.pSteer`；`updatePlayerVehicle` 把 W/↑、S/↓ 映射为油门 ±1，把 A/D、←/→ 及触屏 `joyX` 映射为纯转向（`v.yaw` 与 `p.yaw` 同步旋转，`pSteer` 不产生平移），`driveVehicle(v,dt,mx,mz,{heading:true})` 沿车头方向加减速并衰减横向速度、不再让地面车头自动追速度方向；倒车保持车头朝前（负油门）。人机/自动战斗/旧测试仍走 `driveVehicle(v,dt,mx,mz)` 世界方向向量分支（`pManual=false`，`pMoveX/pMoveZ`）。车轮滚动方向按 `vel · fwd(yaw)` 有符号计算，倒车反转。
- **翻越高度上限（第 101 批）**：`src/g3_actors.js` `VAULT_MAX_H 1.55→2.325`（普通/自动档，空格/人机/AI 寻路）、`VAULT_MAX_H_JUMP 1.95→2.925`（玩家按跳跃的跳撑档），`VAULT_HIGH_MIN = VAULT_MAX_H + 0.02 = 2.345`；`findVault` 的 `allowHigh` 只切 `highCap`，厚障碍 ≤1.35m（高障碍）/ ≤2.25m（普通档）、高障碍贴身 ≤1.15m、`miny > 0.5` 悬空拒绝、落点与弧线全路径校验不变；`peak = top + (isHigh ? 0.26 : 0.18)`、高障碍时长 clamp 0.60–0.80s；外围 9m 围墙不可翻。`g4_game.js` 注释同步。
- **冲刺 / 滑铲键位（第 91 批）**：`g4_game.js` `input.sprintShift/sprintCtrl/sprintStyle`——`ShiftLeft` → `sprintStyle=1`（双手抱枪），`ControlLeft` → `sprintStyle=0`（单手举枪），keyup 按仍按住的键重算；`updatePlayer` 设 `p._sprintFixedStyle`，`g3_actors.syncSprintStyle()` 有固定值时不再交替；`KeyC` 在 `input.sprintHeld` 为真时触发滑铲（否则仍蹲下/起身），`ControlLeft` 不再直接滑铲；触屏/双击 W/自动冲刺仍走两套交替（`sprintStyle=null`）。
- **经济上限（第 91 批）**：`g1_data.js` `DRAW_CP_MAX=80 / DRAW_CREDITS_MAX=50 / MATCH_CREDITS_MAX=25`；`doDraw` CP 与强化晶体奖池取 `Math.min`；`MONTH_SIGN_REWARDS` 第 7/14/21 天追加 `{kind:'credits',amount:50/100/150}`（保留原角色/枪皮首项）；`g4_game.endMatch` 的 `creditsGain` 封顶 25 并写入 `G.UI.res.credits`。
- **第 100 批（v94.6）交互修订**：① 冲刺准星——`g5_ui.frameHud` 按 `p.alive && p.sprinting && subState==='playing'` 切 `#crosshair.sprintDot`，`01_head.html` 令 `#chT/#chB/#chL/#chR` 立即 `opacity:0`、保留中心 `#chDot`，`onBattleStart` 重置；② 复活——`handleDeath` 普通/生存均 `respawnT=3.0`，`showSpawnOv` 提示「按 F 立即复活」，`02_ui.html` 新增 `#spawnNow`（手机，「立即复活」），`bindInput` `KeyF` 在 `subState==='respawning'` 且未暂停时直接 `doRespawn()`；`doRespawn` 恢复后 `relockCursor()`；③ 击杀提示——`scorePop` / `killfeed` / `killSkullIcon` 均最多 3 项；④ `~` 配装组——`Backquote` 调 `openLoadoutGroupPicker()`（不调用 `cycleLoadoutGroup` 作为键盘入口，保留旧底层供回归），`openModal` + `#modal.battleGroupPick` 只渲染 4 个 `.bgPickCard` 且隐藏 `.modalScroll`，`onModalClick` `battleGroupPick` / `1-4` 调 `selectLoadoutGroup(idx)` 只设 `pendingGroup`（下次复活生效）；再按 `~` 或 Esc 由 `Backquote`/`Escape` 分支关闭；`groupTip` 手机点按打开同一面板。
- **击杀骷髅 `G.SKULL_SVG`（`g5_defs.js`）**：单 path evenodd；第 90 批两眼窝中心 9.2 / 14.8（各外移 0.35，内缘间距 0.6，不再相交），鼻孔三角与 3 条牙缝不变。

### `src/g5_defs.js` / `src/g5_ui.js` / `src/g5_art.js` / `src/g5_boot.js`
- `g5_defs`：`cardHTML`、`G.SKULL_SVG`、`ASSIST_KEYS/NAMES`、`TOUCH_BTN_DEFS`（含 `chatBar`）。
- `g5_ui` 枪械改装（第 91 批 + 第 103 批并入背包）：`openGunsmith(widArg)` 默认固定当前背包主武器 `this.gsWid`，无选择枪械列表；第 103 批起大厅独立入口移除，背包每把武器卡片的 `.wSkinBtn[data-act="openGunsmith"][data-val=wid]` 可指定任意枪进入，`_gsReturnToLoadout` 记录来源与滚动位置，`closeModal()` 时恢复 `loadoutCat`/`scrollTop` 并重开 `openLoadout()`；`openGunsmith()` 同视图重渲染（`_gsRenderedKey` 相同）保留 `.gsOptList`/`.gsSkGrid` 滚动位置，切换槽位/标签才归零。左栏 `.gsSlotTabs` 六类标签（`data-act="gsSlot"`：optic/muzzle/barrel/grip/mag/stock）→ 下方 `.gsOptList`（`data-act="gsPick"`，仅显示当前槽位配件）→ 属性；第 7 类为枪械皮肤 `gsSkinTab`；右栏模型预览 `#gsPv` / `_gsPv` 保留。`gsPick` 用 `G.gunsmithFor(wid)` 取默认配置，点选即保存并重建预览。
- `g5_ui`：`const UI = G.UI`；`refreshMenu()`、`openModal`、`openCards`、`openPass`（第 93 批删除 `openHidden`）、`openGuide/maybeShowGuide`（第 89 批 3 步新手指引，`navigator.webdriver` 下不自动弹窗）、`modeSub`、匹配/部署/触屏/设置（含账号设置）。
- `g5_art`：`escapeHtml`、`operatorSVG`；`g5_boot`：`load` 时 `Game.init()`。

### `src/g6_account.js`（约 730 行）+ `server/cloud-sync.mjs`
- 客户端：本地 AES-GCM 加密账号记录、`AUTOSYNC_KEY='cod_op_autosync_v1'`、`mergeSaves(a,b)`（数值 max / 数组并集 / 清理旧隐藏字段 / 合并前 `migrateSave`）、`ACC.cloudMode()` 返回 `{mode:'persistent'|'legacy', api}`。
- **云同步读取优先级**：若 `window.COD_CLOUD_API` 或 `<meta name="cod-cloud-api">` 配置了 URL → 走持久化后端 `GET/PUT /api/records/:topic`（无过期）；否则回退旧版多节点公共 ntfy 中转（`X-Message-Expire: 7d`，仅兼容）。`login()` 新设备仅云端有存档时无条件恢复云端存档。
- `server/cloud-sync.mjs`：零依赖 Node 22 文件持久化服务（原子写入、2MiB 上限、topic 校验、按 IP 限流、CORS、`/api/health`）；Dockerfile 已提供；`server/cloud-sync.test.mjs` 自测。
- 永久备份码（`recCode`）仍可在设置中使用；账号相关测试见 `t137_batch86.mjs`、`t140_batch89.mjs`。

## 3. 数据与接口速查

- **新增模式**：`g1_data.js` 的 `MODES`/`MODE_WEAPON`/`NO_SKILL_MODES` → `g4_game.js` 的 `makeProfile/rollRoster/startBattle/noHex/ggFair/onKill/checkMatchEnd/getHudScore/scoreText/canZone/拾取/切配装/复活` → `g5_ui.js` 的 `modeSub/deploy` → `02_ui.html` 静态计数 + `01_head.html` 高亮 → 更新模式数断言测试（第 97 批起 `melee/pistol/shotgun` 不单独高亮，统一 `.qchip` 黑底，仅 `.qchip.on` 选中态橙色渐变）。第 94 批新增 `shotgun` 霰弹对决（4v4/300s/40 杀/排位，`MODE_WEAPON.shotgun` 36 把、`NO_SKILL_MODES` 含 shotgun、`ggFair` 统一规则、`applyShotgunWeapon` 复活三槽统一）。
- **新增地图**：`g1_data.js` 的 `MAPS`（+池数组）→ `g2_world.js` 的 `BLD_STYLE/DOM_EXTRA/theme` + `layXxx` → 跑 `G.validateMapConnectivity` + `t107/t108/t137/t140`；大战场加宽布局必须按 `S` 缩放或使用 `armorVariantLayout`。
- **新增存档字段**：`defaultSave` 默认值 → `loadSave` 规范化 → `G.SAVE_VERSION++` + `SAVE_MIGRATIONS[旧版本]` → `mergeSaves` 合并规则 → fixtures 测试。
- **新增稀有奖励（第 93 批后）**：数据表 + 发奖入口 + 持久化字段 + `mergeSaves` + 弹窗入口 + 测试；不要再恢复「未知信号/隐藏发现」这类局内隐藏奖励。
- **新音效**：`g1_data.js` `sfx(name)` 的 `case`；载具专属 `G.VEH_SFX`；`sfx('med')` 已删除勿加回。
- **云存档部署**：`npm run server` 或 Docker；客户端 `bash scripts/build.sh --cloud-api https://your-server`。
- **平衡/地图体检**：`node scripts/balance_report.mjs [--no-match] [--json] [--out=...]`（数据结构/武器 DPS/TTK 分系/13 模式 roster/42 地图连通性/可选 30s 确定性自动对局）。

## 4. 测试与工具架构

- `tests/lib/cdp.mjs`：零依赖 CDP 驱动；**默认固定 `Math.random` 种子 0x88C0FFEE**（mulberry32，可由 `launch({seed})` 覆盖、`seed:false` 关闭）并标记 `navigator.webdriver=true`（自动化环境跳过新手引导自动弹窗，避免阻塞既有测试）；`shot()` 自动 `mkdir -p`；返回 `seed/resetRandom`。
- `tests/regression/t102–t155`：53 个双端批次验收，各自解析 `ROOT/FILE/DIR`，不硬编码机器路径。
- `scripts/check.sh`：node syntax + python syntax + 测试语法 + 跨文件顶层声明冲突 + ESLint（`no-redeclare/no-undef/no-dupe-keys/no-unreachable/no-constant-condition/no-func-assign/no-obj-calls/no-unsafe-negation/valid-typeof`）+ 硬编码路径检查。
- `scripts/preflight.sh`：改动 `src/` 时强制同一批修改 `docs/HANDOFF.md / CHANGELOG.md / docs/RELEASES.md / package.json / tests/regression/*`，并阻止构建产物/归档/截图日志进入暂存区。
- `scripts/test_smoke.sh`：默认 `t155_batch104 + t154_batch103 + t153_batch102 + t152_batch101 + t151_batch100 + t150_batch99 + t149_batch98 + t148_v943_hall_chips + t147_batch96 + t146_v94_ui_refined + t143_batch92 + t142_batch91 + t141_batch90 + t140_batch89 + t139_batch88 + t107_clip_fix`（16 个核心测试，约 18–22 分钟）；GitHub Actions `smoke` job 使用 Chromium 执行。
- `scripts/balance_report.mjs`：本地无头体检（`--no-match` 不跑自动对局，默认跑 30s TDM 模拟）；不发送遥测。

## 5. 历史坑点（改动前必读）

1. **UI/聊天禁止“人机”字样**：用「敌方 / 对手 / 队友 / 干员 / 随机档案」等替代。
2. **静态 HTML 计数不会自动跟随 MODES/MAPS**：`02_ui.html` 的「选择模式与地图 · 15 种模式 · 44 张地图」必须手改；`quickModeCount`/`modePanel`/`.qchip` 已在第 103 批随大厅模式面板删除，不要再加回。
3. **大战场大图 1.45 倍**：固定坐标布局需随 `S` 缩放（见 `laySkyport`）。
4. **拆分后的源文件**：同一组的碎片拼在同一个 `<script>` 中；不要把 `g4_setup`/`g5_defs` 等移出组或不更新 manifest；跨文件重复 `function` 会静默覆盖（`check.sh` 会拦）。
5. **`buildOperator` 与 `buildOperatorRig` 要同步**：背心前板 `-Z`、背包 `+Z`。
6. **内存释放**：独占几何/材质/贴图用完即释放；共享资源标 `__shared`；地图缓存单图 LRU；`cleanupBattle` 重置隐藏信号/太阳/星空/载具状态；第 104 批高清贴图缓存 `PIX_LRU` 在 `disposeMapGroup` 中跟随地图释放，勿移除。
7. **贴图滤镜**：`pixelSky` `_noAniso` 不进 8x 各向异性；2D 云/天空不要加各向异性。
8. **`grantRandomMissing` 本身不 `persist()`**：由调用方统一持久化。
9. **云港物流城黄色导流线**：`laySkyport` 中央地台顶 y=0.08，黄色导流线若与地台同高会 Z-fighting；现为 `h=0.025, y=0.10`（底距 0.02m），灰色传送带 `h=0.015, y=0.10`，修改时保持错层。
10. **名片池**：第 93 批已取消隐藏专属名片，`CARDS` 372 张全部可解锁/随机；`PUBLIC_CARDS` 与 `CARDS` 相同；不要重新引入 `hidden` 字段或 `HIDDEN_CARDS`。
10. **存档迁移**：`migrateSave` 在 `loadSave`、`mergeSaves`、`applySave` 都会运行；旧档字段缺失除迁移外仍由 `loadSave` 深合并兜底。新增字段要同步三处与 fixtures。
11. **测试随机源**：默认固定种子后，新测试不要依赖 `Date.now()` 做唯一命名（用 tag/索引）；需要变化的随机分布测试显式 `b.resetRandom(seed)`。
12. **新手指引自动弹窗**：仅在非 webdriver 环境自动出现；测试通过 `G.UI.openGuide(true)` 显式验证。
13. **云存档**：`ACC.login` 的“新设备仅云端有档时无条件恢复”必须保留（曾因 `saveScore` 不含 CP 导致 cp 不入评分而不恢复，t140 修复）；`server` 只存密文。
14. **测试偶发**：t123/t128 历史偶发；固定种子后应稳定，若再遇到先读日志单跑复核并记录。
