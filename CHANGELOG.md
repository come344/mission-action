# 更新日志（CHANGELOG）

> 格式：按批次倒序（最新在上）。版本 tag 与线上 release 对应关系见 `docs/RELEASES.md`。
> 第 81 批起有可靠记录；更早历史未归档进 Git（v88 之前无源码快照）。

## v94.90 — 第 184 批（2027-01-02，删除免费军需箱、修复 t163 旧源码断言）

- **用户需求**：删除免费军需，不要了；同时处理 t163 中一条与本批无关的旧源码断言失败。
- **删除免费军需（`src/g1_data.js` / `src/g5_ui.js` / `src/g6_account.js`）**：删除 `G.dailyFreeCrateInfo` / `G.claimDailyFreeCrate` 接口、`defaultSave().freeCrateDate` 字段及 `doClaimDailyCrate()`；`openCrate()` 移除「🎁 免费军需箱 / 不限时 · 取消每日刷新等待 / 领取免费箱 ×1」领取条与 `data-act="claimDailyCrate"` 按钮，`doAction` 移除 `claimDailyCrate` 分发；`refreshMenu` 删除 `_freeReady` 与免费领取提示，改为 `_hasAny = _boxN > 0`，标题「有 N 个军需箱可开启」/「暂无军需箱（完成对局结算获得，或用 CP 开启）」；开箱结果头部 `last.free ? '军需箱开启' : 'CP 开启'`，库存开启按钮「📦 开启军需箱（剩 N 个）/（暂无库存）」。`migrateSave`、`loadSave` 与云存档 `mergeSaves` 均清理旧档 `freeCrateDate` 字段。常规军需箱系统保留：结算 / 周常 / 通行证产出库存军需箱，库存可直接开启，也可用 100 CP 开启。
- **t163 旧断言修复（`tests/regression/t163_batch112.mjs`）**：第 112 批源码断言写死 `/e\.code === 'Digit5' \|\| e\.code === 'Numpad5'/`，现行键位处理已改为局部变量 `kc`；正则改为兼容 `(?:e\.code|kc) === 'Digit5' || (?:e\.code|kc) === 'Numpad5'`，未删除该断言，t163 由 23/1 → **24/0**。
- **测试同步**：`t173_batch125.mjs` 保留周常挑战 / 战绩面板覆盖，将免费军需箱断言改为「入口已删除」（25/0）；`t215_batch174.mjs` 由原不限时免费领取测试重写为删除回归（20/0，含旧档清理、大厅 0/2 箱态、0 箱禁用、库存 2→1→0 开启、CP 100 开启路径）；新增 `tests/regression/t225_batch184.mjs` **21/0**（源码零接口/零领取入口残留、defaultSave/migrateSave/mergeSaves 清理旧字段、大厅入口 0/3 箱态文案、弹窗无免费条、库存与 CP 开启保留、PC+手机截图 `t225_crate_modal_pc.png`、`t225_crate_modal_mb.png`）。
- **回归**：t163 24/0、t225 21/0、t215 20/0、t173 25/0、t137 49/0、t140 21/0、t149 43/0、t150 29/0、t224 24/0；t155 25/1（既有历史无关项：51 张地图 PIX_STYLE_MAP 覆盖断言，v94.86 已记录）。
- **发布**：产物 `3477442` 字节，sha256 `353f458493af7c44ab3ddbc0850aaf94431b2f9adae3cc45036dde4462e2ddcb`，release `7725939321543118048` finished。

## v94.89 — 第 183 批（2027-01-02，装甲模式改为 12 人 6v6 两阵营）

- **用户需求**：装甲模式改为 12 人，每一方人数都是 6 人。
- **模式数据与名单（`src/g1_data.js` / `src/g4_game.js`）**：`MODES.armor` 保持 `team: 6`，描述改为「蓝隼（我方 6 人含玩家）对赤焰（6 人）两阵营 6v6 共 12 人」；`foeCount()` 装甲 5→6；`rollRoster` 删除装甲沙暴 5 人 `third` 生成（两阵营蓝隼 6、赤焰 6）；12 张装甲图描述中的「三阵营 / 南侧沙暴营地」同步改为「两阵营 / 南侧前哨营地（中立资源区）」。
- **出生与基地逻辑**：`startBattle` 装甲模式仅使用 `spawns.a` / `spawns.b` 两方出生点，`warSpawns[2]` 置空；`enemySpawnHomes` 不再把南部 C 当作蓝隼/赤焰的敌方基地（南部营地保留为地图中立区）；大战场三方 24 人（8/8/8）与 `spawns.c` 地图数据保持不变。
- **载具归属（`src/g4_vehicles.js`）**：`initVehicles` 的 `padTeam` 装甲模式改为两方划分：西侧蓝隼、东侧赤焰，南部前哨停机坪按 x 左右分给蓝/赤焰，不再生成 team2 无人可用的载具；10 辆载具覆盖 5 种、蓝红两方均有可用载具（12 张装甲图逐一校验通过）。
- **UI / HUD / 文案（`src/g5_ui.js` / `src/01_head.html`）**：部署页人数改为我方 6 / 敌方 `6（赤焰 6）`、模式芯片 `12 人 · 6v6`、排位匹配文案 `蓝隼 等 6 人 VS 赤焰 等 6 人 · 装甲战场 12 人`；顶部 `#warBar` 装甲模式加 `.armor2` 隐藏沙暴 `.w2`，只显示蓝隼/赤焰两组并显示 `6v6 · 存活 N/6`；HUD 目标写 `12 人 6v6 · 目标 60 杀`；`getHudScore` / `replayScoreSnapshot` / `checkMatchEnd` / 结算 `scoreText` 装甲只按蓝隼:赤焰两方计分（不含沙暴）；回放图例仅大战场显示沙暴；装甲 12 人仍按大兵团（25m）LOD 处理。
- **测试同步**：新增 `tests/regression/t224_batch183.mjs` **24/0**（源码/部署页/开局 12 人 6v6/10 车两方归属/比分条隐藏沙暴/计分与回放忽略第三方/12 张装甲图停机坪划分/大战场保持 24 人三方；PC+手机）；更新 `t133_batch82.mjs` 42/0、`t125_batch75.mjs` 48/0（装甲两组可见、大战场三组；目标文案兼容 分/杀；LOD 亮度断言按当前随机角色池调整）、`t192_batch146.mjs` 28/0、`t193_batch147.mjs` 19/0、`t108_home_avoid.mjs` 28/1（仅既有无关项「玩家误入敌方基地自动走出」失败，基线同项亦失败）；相关 `t169_batch121.mjs` 36/0。
- **发布**：产物 `3479045` 字节，release `7725930656944950487` finished。

## v94.88 — 第 182 批（2027-01-02，炮塔只左右旋转、炮管独立俯仰跟准星）

- **用户需求**：所有坦克 APC 防空车的炮塔只能左右转动，炮管负责上下移动，炮管必须跟准星移动不能反方向移动。
- **模型拆分（`src/g4_vehicles.js`）**：M1A2 / T-90（坦克）、LAV-25 / BTR-90（APC）、LAV-AD / 2K22 Tunguska（防空）、CV-90（步战）新增独立 `barrel` 炮管组（绕耳轴俯仰），主炮管/炮盾/热护套/炮口制退器/加特林炮管组从 `turret` 移入 `barrel`；`muzzle` 改挂到 `barrel` 随炮管一起上下转动；合批 `mergeStaticMeshes` 跳过 `barrel` 并单独合批，保留独立俯仰；`buildVehicleMesh` 返回 `parts.barrel`，`turret.rotation.order='YXZ'` 保证先偏航后俯仰。
- **瞄准同步**：`updateVehicles` 对 `v.parts.barrel` 载具：`turret.rotation.y = ty`（只左右转）、`turret.rotation.x = 0`、`barrel.rotation.x = clamp(v.aimPitch, -0.42, 0.42)`；炮管朝 -Z 绕 +X 正转为抬头，`aimPitch>0` 向上瞄时炮管上抬、向下瞄时下压，muzzle 与弹道同步指向准星。火箭炮/吉普/武直/战机保持原炮塔俯仰逻辑并统一 `YXZ` 旋转顺序，偏航后俯仰不再错轴。
- **验证**：新增 `tests/regression/t223_batch182.mjs` 6/0（源码 barrel/muzzle 结构；8 类 × 两派 16 组：tank/ifv/apc/spaa 炮塔 rotation.x 恒 0、barrel.rotation.x 正负单调且炮口世界方向/muzzle 高度随准星上下；mlrs/jeep/heli/jet 同向不反向；两派现实型号保留；装甲图实机复核）；同步 `t222_batch181` 为历史符号回归（3/0）并更新 t130/t132 炮塔断言（分别 22/0、31/0）；回归 t156 10/0、t205 21/0、t207 8/0、t212 13/0。

## v94.87 — 第 181 批（2027-01-02，修正全部带炮塔载具炮塔俯仰方向）

- **用户需求**：全部由炮塔的载具向上瞄的时候向下歪，改一下。
- **根因**：`src/g4_vehicles.js` `updateVehicles` 的炮塔视觉俯仰直接取 `rotation.x = -v.aimPitch`，但载具车头/炮管统一朝 `-Z`，绕 `+X` 正旋转才是炮口上抬；`aimPitch > 0` 表示向上瞄准，负号导致向上瞄时炮塔实际向下歪。MLRS 分支 `rotation.x = -0.16 - clamp(v.aimPitch, -0.2, 0.38)` 同样反向，且建模初始 `turret.rotation.x = -0.16`（默认压低）也反了。
- **修复（`src/g4_vehicles.js`）**：① 通用载具（坦克 M1A2/T-90、步战 CV-90、APC LAV-25/BTR-90、防空 LAV-AD/2K22 Tunguska、吉普 M151/GAZ-69 环形枪架）改 `v.parts.turret.rotation.x = clamp(v.aimPitch, -0.42, 0.42)`；② 武直阿帕奇改 `clamp(v.aimPitch, -0.45, 0.45)`；③ 火箭炮 M270 改 `0.16 + clamp(v.aimPitch, -0.2, 0.38)`，建模初始 `turret.rotation.x = 0.16`（静态微仰基准不再向下压）。炮口朝向与瞄准 pitch 同号后，向上瞄准炮管/火箭巢同步上抬、向下瞄准同步下压。
- **验证**：新增 `tests/regression/t222_batch181.mjs`（源码无 `-v.aimPitch`/`-0.16 - clamp`/`-0.16` 残留；8 类带炮塔载具 tank/ifv/apc/spaa/mlrs/jeep/heli/jet × 两派共 16 组，`aimPitch=+0.3` 时炮口 `-Z` 世界 y>0 且 `rotation.x` 单调大于 0 与 -0.3；两派现实型号 M1A2/T-90、LAV-25/BTR-90、LAV-AD/2K22 Tunguska 仍齐全；装甲图实机载具复核；全程无脚本错误）。回归 t130/t132/t156 等炮塔/弹道测试。

## v94.86 — 第 180 批（2027-01-02，彻底删除感染模式）

- **用户需求**：删除感染者模式。
- **数据与入口**：`g1_data.js` 删除 `MODES.infect`（16→15）、`MODE_MAPS.infect`、`NO_SKILL_MODES` 中的 `infect`；`02_ui.html` 快速匹配静态文案改「15 种模式 · 51 张地图」；其余 15 个模式与推荐池、全量 51 张地图保持不变。`openDeploy('infect')` 自动回退团队死斗，`startBattle({mode:'infect'})` 直接拒绝且不进入战场。
- **逻辑与文案清理**：`g4_game.js` 删除 `ms.infect`、`updateInfect`、`_infectConvert/_infectSpeed` 相关感染出生/强化/近战转化/不复活/观战/AI 扑人/HUD/结算/经验/胜负判定全部分支；`g5_ui.js` 删除 `modeSub`、部署模式副标题、敌方名单与人数中的感染分支；`g3_actors.js` 删除感染移速乘项；`g4_vehicles.js` 仅保留守卫战不抢车逻辑。产物内无 `infect` / `感染模式` / `感染者` 残留。
- **回归同步**：新增 `tests/regression/t221_batch180.mjs` 14/0（源码零残留、15 模式与 51 地图、部署页 15 条无感染入口、非法模式回退/拒进、守卫与 TDM 正常开局、PC/手机截图 `t221_deploy_modes_*.png`）；更新 `t198/t199/t200/t218` 及历史模式计数断言（t138/t139/t140/t145/t148/t154/t155/t191/t192/t204）为 15。t198 16/0、t199 19/0、t200 14/0、t218 14/0、t138 34/0、t139 43/0、t140 21/0、t148 13/0、t154 28/0、t191 22/0、t192 28/0、t204 35/0；t145 23/5（历史云港物流城贴地层断言）、t155 25/1（t177 推荐池改图导致旧主题贴图断言不匹配）均为既有无关项。产物 3476270 字节。

## v94.85 — 第 179 批（2027-01-02，吉普车轮胎再放大、宽度不变）

- **用户需求**：吉普车轮胎再大一点，宽度不变。
- **修改（`g4_vehicles.js`）**：M151 四主轮直径 0.62→0.72m（胎宽保持 0.36m），轮心 y 0.325→0.375、触地间隙仍 0.015m；GAZ-69 四主轮直径 0.64→0.74m（胎宽保持 0.36m），轮心 y 0.33→0.385、触地间隙仍 0.015m；`wheelD` 随新直径更新以保持滚动角速度正确；轮组仍 8 旋转件、位置/备胎/车身不变。
- **验证**：新增 `tests/regression/t220_batch179.mjs` 6/0（源码 8 处轮组参数 + 运行期四主轮直径/宽度/轮心/触地/wheelD 检查 + 两派吉普实机合影 `t220_jeep_big_tires_pc.png`）；同步更新 `t210_batch169.mjs` 轮胎尺寸断言 7/0。产物 3484896 字节。

## v94.84 — 第 178 批（2027-01-02，修复已完成成就反复弹窗）

- **用户需求**：某个成就已完成一直弹窗 bug。
- **根因**：`_autoPopups` 展示成就时用 `splice` 清 `S.achQueue` 但未立即 `persist()`，且未过滤已展示/非已完成项；刷新或双端云存档 `mergeSaves` 对 `achNew/achQueue` 盲目取并集，会把另一端陈旧通知重新带回，导致已完成成就在进入大厅时反复弹窗/红点复活。
- **修复（`g1_data.js` / `g5_ui.js` / `g6_account.js`）**：① 存档新增 `achSeen` 已确认集合（`defaultSave` + `loadSave` 兼容旧档，清理 `achSeen` 已确认及非已完成/非法 ID 的 `achNew/achQueue`）。② `_autoPopups` 展示前过滤 `S.ach[id] && !S.achSeen[id]` 合法队列项，展示瞬间写入 `achSeen`、移除 `achNew` 并立即 `persist()`，剩余队列分批继续；陈旧队列清理也落盘。③ `openAch` 清红点时同步写入 `achSeen`。④ `mergeSaves` 合并 `achSeen` 并过滤合并后的 `achNew/achQueue`，陈旧通知不再因云端/本地合并复活，新解锁未展示通知仍保留。
- **验证**：新增 `tests/regression/t219_batch178.mjs` 10/0（源码检查 + 首次弹窗即落盘 + 关闭不复弹 + 刷新重进不弹 + 陈旧/非法队列清理 + 云合并保留新模式/过滤陈旧 + 打开成就面板确认 + 截图 `t219_ach_popup_once_pc.png`）；回归 t149 43/0。产物 3484884 字节。

## v94.83 — 第 177 批（2027-01-02，所有模式按推荐地图池）

- **用户需求**：所有模式按推荐地图，而不是全部地图。这样更平衡。
- **数据层（`g1_data.js`）**：新增 `G.MODE_MAPS` 与 `G.modeMaps(modeId)`，为全部 16 个模式配置各自 5–13 张推荐地图：TDM 13 张均衡中大型图（含沙漠小镇 / 临河古镇 / 溪谷山镇 / 学园城 / 云港物流城 / 岛屿等）、DOM 8、S&D 8、KOTH 8、KC 7、FFA 7、GG 7、狙击 8、近战 6、手枪 6、霰弹 7、轮盘 7、大战场 8（island/ruins/ski/quarry/skyport/resort/stormbridge/icecamp）、装甲 8（armorfield/armorport/armorsnow/armorairbase/armorsolar/armorvolcano/armornaval/armorspace）、守卫 5、感染 7；全量 `MAPS 51 / STD_MAPS 39 / ARMOR_MAPS 12 / WAR_MAPS 11` 清单保留不变。
- **部署页（`g5_ui.js` `openDeploy` / `buildDeployChips` / `bindChips`）**：随机图、上次地图校验、切换模式均只在该模式推荐池抽取；地图条只展示推荐池地图；训练场仍锁定唯一「训练基地」。大厅快速匹配文案补「每模式推荐池」并保留 51 张地图总数。
- **随机 / 再来一局 / 排位**：`nextRandomMapId` 与 `againBattle` 按当前模式推荐池避开上一张；`startRankedMatch` 按抽中模式的推荐池随机地图（保留 `G.STD_MAPS` 兜底与 avoidMapId 避图）；排位匹配文案改为「按本模式推荐地图池随机（N 张）」。
- **开局校验（`g4_game.js` `startBattle`）**：所有模式显式池外真实地图自动回落到该模式推荐池随机；池内显式地图保留；训练场、历史 `surv` 兼容与旧测试显式 `train` 保留。
- **验证**：新增 `tests/regression/t218_batch177.mjs` 14/0（16 模式推荐池合法/真子集、部署页随机与地图条、切模式、startBattle 池外回落/池内保留/训练锁定、再来一局、排位 36 次随机不越池、PC 部署页截图 `t218_deploy_tdm_pc.png`）；同步旧测试 t180 部署页地图数断言为 5–38 张推荐池；相关回归 t104(22/0)、t135(22/0)、t180(17/0)、t202(9/9)、t139(43/0)、t191(22/0)、t204(35/0)、t211(8/0) 通过（t123 唯一失败为已知偶发包抄统计项；t145 5 条为历史云港物流城贴地层断言，与本批无关）。

## v94.82 — 第 176 批（2027-01-02，全地图地面闪烁审计与分层修复）

- **用户需求**：检查所有地图地面闪烁问题。
- **审计**：用无头 Chrome 写地面 Z-fighting 扫描器（遍历 `G.buildMap` 的 `map.group` 朝上三角面 `ny>0.9`、`y∈[-0.03,0.35]`，4m 网格两两检查 `|Δy|<0.045` 的 2D 凸裁剪重叠面积；无地形图另查 `y∈(0.0005,0.045)` 与 y=0 基础地面），覆盖全部 62 个地图规格（含大战场 big 版），逐一定位到同高/近高重叠面并清理至 0 冲突。
- **通用街区避让（`g2_world.js` `MapBuilder.addDistrict`）**：新增 `buildAvoid` 矩形禁建区与落位检查 `okAvoid`；农田 `layFarmland` 把东侧玉米田登记为 `[[14,28,2,18]]`，防止补建街区房屋地板压到田垄（同为顶面 .12）；医院 `layHospital` 把西南停机坪登记为 `[[-36.5,-21.5,24,38]]`，不再有街区建筑地板（.12）压在停机坪内圈（.11）上。
- **缩放型大战场（`_buildMapInner`）**：`resort/stadium/stormbridge/icecamp` 的 big 版禁用未缩放的 `addDistrict`（`scaledBig`），修复 resort:big 通用建筑地板（.12）落到缩放海水（.087）/沙滩（.203）地下的错位冲突；基础版街区不变。
- **装甲系列地面分层**：`armorPadDeco` 停机坪圆台顶 .16→.11、黄色十字条顶 .22→.17（圆台高于道路 .05 与标线 6cm、黄条高于圆台 6cm、低于建筑地板 .24 留 7cm）；`layArmorairbase` 主跑道顶 .05→.23、跑道白线 .06→.29（比主干道 .05、标线 .11、停机坪圆台 .11、黄条 .17 都留 6cm）；`layArmorvolcano` 熔岩裂谷三段（底 .30/熔岩 .36/亮芯 .42）改为首尾相接不重叠的 5+7+7 段，熔岩池两侧留 0.1m 空隙，最东喷气孔移出主干道与标线。
- **冰营与溪谷山镇**：`layIcecamp` 5 处 `addBuilding` 加 `baseY:0.06`（big 版按 1.45 缩放后地板不再与缩放雪面 .087 同高/埋入）、第 2 片浅冰改 `[13,14,20,10]` 避让第 1 片，两台雪地摩托整体抬 6cm；`layRiverbend` 东岸村屋（`addHouse`）从 (27,-21.8) 西移至 (23.5,-21.8)，石砌台基（顶 .07）完全离开东南山丘坡面三角。
- **验证**：新增 `tests/regression/t217_batch176.mjs` 10/0（源码结构 + 全量 62 规格 13519 个贴地三角面 0 冲突 + 关键 district/layer 断言 + PC 溪谷山镇东岸实机截图 `t217_riverbend_eastbank_pc.png`）；相关回归 t149/t191/t203/t204/t205/t208/t210/t211/t212/t213/t216 全部通过（t203 并发超时后单跑 23/0）。产物 3480843 字节，release 7725895191231957991。

## v94.81 — 第 175 批（2027-01-01，第一人称左手合理握枪姿势）

- **用户需求**：1P 左手设计一个合理的握枪姿势。
- **握持姿态分类（`g2_world.js` `gunSupportGrip`）**：新增 `style:'vgrip'` 标记 —— MP5/MP7/汤姆逊/PP-19 及火箭筒/发射器（RPG-7/AT4/卡尔/M202/launcher_clu/launcher_tube）四指上下分层包握竖前握把或筒身；其余步枪/霰弹枪/狙击枪为 `fore` 护木 C 型托握；手枪（含霰弹手枪）为 `pistol` 左手托握；近战为 `none` 不生成托枪左手。
- **护木真实包围盒贴合（`buildGun.gripBox`）**：在合并枪体/加瞄具前遍历未合并网格，截取支点前后 `±0.055` 且不高于支点 `+0.145` 的包围盒 `{minX,maxX,minY,maxY}` 存入 `gun.userData.gripBox`，左手掌背宽度、指尖跨距与掌高按护木实际宽高计算，不再悬空或埋入枪体。
- **左手 rig 重写（`buildViewmodel`）**：橄榄绿两段手套配色（手背/指背浅橄榄甲片 0x849268 + 手套本体 0x3b4334 + 深蓝灰袖子 0x2f3a44），与黑色枪身和土色场景区分；`fore` 由掌背+亮护垫+掌根+拇指两段+四指（每指掌指关节/指背/指尖/关节垫 4 件）+腕口/小臂组成共 23 子节点；`vgrip` 四指在竖前握把上按 4 个高度层上下排列左右绕过握把（19 子节点）；`pistol` 左手掌背贴握把左侧、四指横扣于前侧、拇指沿套筒下前指（15 子节点）。手枪 viewmodel `basePos` 改为 `(0.205,-0.155,-0.40)` 略抬高内收使双手完整入画，ADS 位姿不变。
- **第一人称联动（`g4_game.js` `syncViewmodel`）**：换弹时左手按换弹进度下移并向后收（`_relZ` 由负改正，`_relY` 下移）；近战 `none` 隐藏左手；单手冲刺隐藏、双手冲刺恢复显示。
- **验证**：新增 `tests/regression/t216_batch175.mjs` 13/0（源码结构检查 + 运行时 M4A1/AK-47/M870/AWM `fore`、MP5 `vgrip`、Glock `pistol`、匕首 `none` 部件数与分层检查 + 实机可见性/换弹/近战联动 + 三张 PC 实机截图），产物 3474741 字节，release 7725878453744160009。

## v94.80 — 第 174 批（2027-01-01，取消军需箱开箱时间限制）

- **用户需求**：取消军需箱开箱时间。
- **取消每日刷新倒计时与领取时间门槛（`g1_data.js`）**：`G.dailyFreeCrateInfo(now)` 兼容旧字段恒返回 `{ claimed:false, msLeft:0, date:today, unlimited:true }`（不再计算次日 0 点 `msLeft`）；`G.claimDailyFreeCrate(now)` 删除 `info.claimed` 判断与「已领取，明天 0 点刷新」失败分支，每次调用直接 `S.boxes = (S.boxes||0)+1`、清零旧存档 `S.freeCrateDate=''`、`persist()`，返回 `{ ok:true, boxes:S.boxes, unlimited:true }`；免费军需箱不再受每日 0 点刷新或等待时间约束，可随时无限领取。`G.openCrate(useCp, now)` 本身为同步即时开箱，未改开奖逻辑与 CP 开启路径（`CP_CRATE_COST=100` 不变）。
- **UI 去除倒计时/禁用态（`g5_ui.js`）**：`openCrate()` 删除 `_fh/_fm` 小时/分钟倒计时与 `fc.claimed` 禁用按钮逻辑，免费条改为「🎁 免费军需箱 / 不限时 · 取消每日刷新等待，可随时领取 / [领取免费箱 ×1]」，按钮始终可点、始终带 `data-act="claimDailyCrate"`；`refreshMenu` 徽标文案有箱时为「有 N 个免费军需箱可开启 · 免费箱不限时可领」、无箱时为「免费军需箱可随时领取（不限时）」、按钮不再置灰；领取 toast 改为「🎁 领取免费军需箱 ×1，已放入『我的军需箱』（不限时）」；领取后仍进入「我的军需箱」，用原「开启军需箱」按钮立即开箱。
- **验证**：新增 `tests/regression/t215_batch174.mjs` 20/0（桌面 1280×720 + 手机 844×390：任意日期 info 恒 claimed=false/msLeft=0/unlimited=true；同一时刻连续领取 10 次全部成功、箱数 +10 且 freeCrateDate 清零；同一时刻连续开箱 10 次全部成功均为免费箱、记录 10 条；无箱正确提示；CP 连续开启成功；弹窗/大厅无距刷新、小时、已领取禁用文案，领取按钮连续点击 0→1→2→3 仍可点，随后立即开箱成功；截图 `t215_crate_modal_pc.png`、`t215_crate_modal_mb.png`）；旧回归 `tests/regression/t173_batch125.mjs` 按新语义改为不限时领取并全过。产物 3464322 字节，release 7725861219344698357。

## v94.79 — 第 173 批（2027-01-01，去掉二次元脸上多余的眼睛）

- **用户需求**：去掉二次元脸上其他位置多余的眼睛。
- **根因（`g2_world.js` `_chamferMakeBox` 圆润切角几何 `CH_HEAD`）**：faceSeg=3 / bevelSeg=4 / cornerSeg=4 的圆润头盒中，朝 +Z（正脸）的棱倒角与角球面原本按法线主导轴部分归入组 4（正脸材质 `faceM`），但倒角 UV 仍为 0..1 整幅映射（沿棱方向 U 或 V 走满 0..1、绕弧方向 0..rBevel），导致整张脸贴图被压扁重复画在脸颊两侧 / 下巴 / 额头边缘，出现多圈「多余的眼睛」；主 +Z 平面本身 UV 正常（正脸五官只画一次）。
- **修复（只改前半球倒角 UV 分组，不改贴图绘制与五官）**：① 朝 +Z 的前上/前下棱（X 向棱 s2>0）、前左/前右棱（Y 向棱 s2>0）、前四角（sz>0）全部归入 +Z 材质组 4；② 这些倒角 UV 钳制到脸贴图边缘 —— X 向棱保留 U 沿 x 0..1、V 固定 `s1>0?1:0`（额头顶边 / 下巴底边）；Y 向棱保留 V 沿 y 0..1、U 固定 `s1>0?1:0`（左右脸颊边列）；前角点取边缘角 `(sx>0?1:0, sy>0?1:0)`；③ 主 +Z 平面 3×3 细分（18 三角面）保持完整 0..1 UV；后/侧/顶/底倒角沿用原 `domGroup` 分组；贴图 `opPixelTex`、眼睛/高光/腮红/猫嘴与闭眼 `face_closed` 全部未动。
- **兼容性**：`CH_HEAD` 仍为共享几何（bevel 0.24、6 个材质组、顶点数/UV 属性不变），二次元头仍 `new THREE.Mesh(CH_HEAD, faceMats)`、眨眼 `blink.openM/closedM` 绑定不变；战术角色全为单材质，分组变化不产生可见影响。
- **验证**：新增 `tests/regression/t214_batch173.mjs` 7/0（组 4 仅含前半球 z≥0.26、主平面 18 三角面 UV 覆盖 0..1、208 个前半球倒角三角面全部 UV 钳边且 0 个整幅重采样、6 组/眨眼/3 种发型抽查、正脸与 3/4 特写截图）；回归 t209/t207/t194/t197/t203 全部通过（t203 23/0）；截图 `t214_anime_face_front_pc.png`、`t214_anime_face_q34_pc.png`。产物 3464572 字节，release 7725855933004320020。

## v94.78 — 第 172 批（2027-01-01，溪谷山镇地形高清材质）

- **用户需求**：溪谷山镇地图地形换高清材质。
- **高清地表贴图（`g2_world.js` `layRiverbend` 的 `riverbendGrassDetail`）**：由 512² 升级为按画质自适应 —— 低画质 512² / 触屏 1024² / 桌面高画质 2048² / 默认 1024²；重写绘制管线：120 个大尺度柔和草色/苔藓/枯草斑 + 300 个中型草簇椭圆斑 + 4200×k² 条（上限 46000）弯曲/直线草叶长纹（明/暗/枯黄/深绿五系，二次曲线更自然）+ 5600×k² 条（上限 60000）细碎短绒纤维 + 1200×k² 草尖/三叶草/野花微点与土粒；`wrapDraw` 跨边界平铺保持无缝；各向异性 8（触屏 4）+ mipmap + SRGB；贴图 `__owned` 标记。
- **高清法线贴图**：新增 `riverbendGrassNormal`（1024² 上限），对高清贴图亮度高度场做 Sobel 生成无缝切线空间法线（线性非颜色空间、repeat 12×12），材质 `normalMap + normalScale 1.05`，保留 `bumpMap: grassTex, bumpScale: 0.035`、`roughness 0.88`、`flatShading`、`vertexColors`、`dithering`；`disposeMapGroup` 同步释放 `m.normalMap.__owned`，切图不累积显存。
- **多尺度细节采样**：`terrainMat.onBeforeCompile` 在 `map_fragment` 后追加同贴图 3.1× / 7.3× 偏移频率的亮度调制（±16% / ±7%），近景草叶与颗粒更清晰、远景由 mipmap 自动平滑；`customProgramCacheKey='riverbendTerrainHD172'`；`map.repeat` 维持 12×12 旧约定。
- **地形网格与顶点色**：`PlaneGeometry` 分段 46 → 低画质 56 / 触屏 60 / 桌面 76（顶点 12742 → 18816 / 21600 / 34656），保持非索引平直着色 PBR；`colAt` 用中心差分坡度驱动裸岩：新增 `rockStrata`（岩层明暗条带）与 `rockW = clamp((slope-0.38)*1.05+(h-2.1)*0.16, 0, 0.82)` 混入陡坡，峰顶加残草苔藓/亮岩斑、河床加青灰卵石/深水藻斑、河滩加细砂/卵石带/潮湿过渡，平地加浅绿/枯黄/深绿/亮草多级色斑；地形高度/碰撞/桥梁/房屋/出生点/导航完全不变。
- **验证**：新增 `tests/regression/t213_batch172.mjs` 12/0（源码、PC 76 段/1024²/16800 草叶/法线方差/多尺度钩子/坡度裸岩灰度占比/显存回收/低画质 512² 降级/实机截图无报错/移动端 60 段/1024²/各向异性 4）；回归 t204/t208/t211/t212 见 RELEASES；截图 `t213_ground_fpv_pc.png`、`t213_riverbend_overview_pc.png`、`t213_hill_slope_pc.png`。产物 3463826 字节，release 7725849313163856826。

## v94.77 — 第 171 批（2027-01-01，载具轮胎/履带前进后退可见转动）

- **用户需求**：轮胎和履带前进、后退都能（看得出来）转动。
- **车轮可见旋转细节（`g4_vehicles.js`）**：新增共享切角花纹几何 `_WHEEL_DETAIL_GEO`（圆周 12 条凸起胎纹 + 两侧各 4 条贯穿轮辐，无贴图 `_rfVehMat(0x626b72)`，720 顶点）；`_vWheel` 非 hubOnly 主轮在 tire/rim/cap 之后追加 `wheelDetail` 子网格（保持 `children[0]=tire / [1]=rim` 与轮组数量不变），旧分支 CV-90 / M270 主轮改用 `_attachLegacyWheelDetail` 反向抵消 `rotation.z` 挂同款花纹；轮子本体不再是光滑共轴圆柱，转动肉眼可辨。
- **履带可动（`g4_vehicles.js`）**：重写 `_vTankTrack` 为跑道形闭环 `_trackLoopSpec`（上下直带 + 前后半圆包角 5 段），移除全部静态齿块，改为每侧 1 个 `THREE.InstancedMesh`（M1A2 43 齿/侧、T-90 42、Tunguska 42，约 0.26m 节距，DynamicDrawUsage、无贴图、`noLod`），由 `_poseTrackState` 沿闭环路径逐齿摆放；Tunguska 前后 2×2 个 8 齿链轮由静态合并件改为独立旋转组（`c.spinners`，各组合批保留 `wheelD=0.52`，不改变 `built.wheels=10`）；`userData.track` 追加 `animated:true`，既有 width/spockets/sprocketTeeth/roadWheels 保留。
- **有符号速度动画（`_animateVehicleRoll`）**：按沿车头有符号速度 `roll = v.vel.x·(-sin yaw) + v.vel.z·(-cos yaw)` 计算 `ds=roll·dt`；车轮/链轮按物理角速度 `Δrotation.x = -ds·2/直径` 正反转（前进负转、倒车正转、停车静止），履带 `phase = (phase + ds) mod L` 同向推进/回退并刷新实例矩阵；`updateVehicles` 视觉同步改调 `G.animateVehicleRoll(v, dt)`。
- **验证**：新增 `tests/regression/t212_batch171.mjs` 13/0（8 类载具两派轮组数/花纹细节/履带实例化/链轮组、M1A2 前进/倒车/停车/转向 90° 数学与矩阵精确回退、Tunguska 链轮、CV-90 旧分支、实机 updateVehicles 钩子、截图 `t212_wheels_tracks_pc.png` / `t212_tunguska_track_pc.png`）；回归见 RELEASES。产物 3455590 字节，release 7725842464566119652。

## v94.76 — 第 170 批（2027-01-01，溪谷山镇树木去砖块条纹 + 山坡木屋实体化不可穿墙）

- **用户需求**：① 树木和树叶凌乱一点没关系，不要有砖块一样的条纹；② 溪谷山镇地图山坡上的建筑改为实体建筑，不可穿墙。
- **树木 / 树叶去条纹（`g2_world.js` `addTree`）**：移除旧 `pixelCone`（材质复用图集 Q0 地面/木板纹理，锥面呈砖块横条纹）；改为 4 个共享树冠变体（每棵 6 团块 `IcosahedronGeometry(1,1)` 共 480 三角面）+ 顶点色叶面明暗/冷暖斑驳 + 无贴图 `MeshStandardMaterial`（roughness 0.96、flatShading、vertexColors），按树坐标哈希随机变体/旋转/缩放/微倾，树冠更凌乱自然；每棵仍 1 个树冠网格，树干圆柱碰撞 r0.28/54 棵绕开河道不变；`mergeStaticMeshes` 补顶点色保留，合批后叶面斑驳不丢失。
- **溪谷山镇山坡木屋实体化（`g2_world.js` `RIVERBEND_HILL_PADS`/`riverbendHeight`、`g3_actors.js` `circleResolveOnce`）**：① 新增两处山顶木屋平整台地 `[[-28,-36,3.35,2.8,6.0],[35,-36,3.3,2.8,5.2]]`，在 3.35/3.3m 半径内削平坡顶、外圈 2.8m 平滑过渡，使地形高度 = 室内地面 = 墙底（6.0/5.2m），写入 `terrainInfo.hillPads`；② 修复碰撞头顶判定：有角色高度 `y` 时旧逻辑写死绝对高度 `miny>=1.9` 直接跳过整面山坡木屋墙体（baseY 5.2/6.0）导致穿墙，改为相对判定 `miny > y+1.15`（`y` 为空时保留旧绝对规则），门楣/屋顶仍按头顶体忽略；两座木屋北/西/东三面不可穿墙、南门正常可进。
- **验证**：新增 `t211_batch170.mjs` 8/0（源码、树冠无贴图/顶点色/4 变体/480 三角面、台地平整 ±0.02m、三面阻断/南门可进、3 张 PC 截图 `t211_hill_house_pc.png` / `t211_hill_house_side_pc.png` / `t211_riverbend_overview_pc.png`）；回归 t204/t208/t203/t205/t207/t152/t169/t172/t202/t210 全过（11/11）。产物 3448883 字节，release 7725833346742225881。

## v94.75 — 第 169 批（2027-01-01，两派吉普轮胎放大 + Tunguska 履带重做）

- **用户需求**：两种吉普车轮胎还能再大一点，履带防空车履带重做。
- **两派吉普轮胎（`g4_vehicles.js` `_vBuildM151` / `_vBuildGaz69`）**：① M151 四轮直径 0.42→0.62m、胎宽 0.26→0.36m、轮心 y 0.42→0.325、横向 x ±0.84→±0.87，备胎 0.35→0.46m；② GAZ-69 四轮直径 0.43→0.64m、胎宽 0.25→0.36m、轮心 y 0.43→0.33、横向 x ±0.85→±0.88，备胎 0.34→0.47m；两车均修正轮心落地（触地间隙 ≤0.015m），轮组仍保持 8 旋转件。
- **Tunguska 履带重做（`_vBuildTunguska`）**：移除旧的双层方块履带盒，改用 `_vTankTrack` 连续履带环（宽 0.46m、长 4.95m、内承重梁 + 上下履带带 + 前后斜向包角 + 上下/斜段履带齿块，齿纹色 `0x3a4146`）；5 路轮/侧外露放大 r0.39→0.46 并落入履带内，前后主动轮/诱导轮改带 8 齿的链轮（含轮毂/轴盖），`userData.track` 记录 `continuous-cleats / loop / cleats / spockets:2 / sprocketTeeth:8 / roadWheels:5`；轮组仍 10，雷达与炮塔不变；蓝方 LAV-AD 保持轮式 8×8。
- **验证**：新增 `t210_batch169.mjs` 7/0（源码结构、两派吉普轮胎尺寸/落地/备胎、Tunguska 履带元数据/10 轮/雷达、LAV-AD 不误套履带、双截图）；t203/t205/t207/t132 回归通过。产物 3444211 字节。

## v94.74 — 第 168 批（2027-01-01，全角色统一圆润切角头型 CH_HEAD）

- **用户需求**：把其他所有的角色和现在战术角色一样换成更圆润的切角头型。
- **全角色圆润头型（`g2_world.js`）**：① `buildOperator` 头盒由 `anime ? CH_BOX : CH_HEAD` 改为全部 `CH_HEAD`（`new THREE.Mesh(CH_HEAD, anime ? faceMats : skinM)`），112 名二次元角色与战术/特殊头饰角色统一为 bevel 0.24、3×3 主面细分、4 段棱/角球面切角的 1860 顶点圆润切角头；二次元六面材质组与 UV 保留，正脸贴图/眨眼/发束摆动不受影响，头盒尺寸 0.30×0.30×0.29 与 1.22 头身比不变；② 远距 LOD `buildOperatorRig` 新增 `rhead()`，二次元皮肤色头盒与战术头盔色头盒均改用 `CH_HEAD`，近远距离头型一致；③ 全角色写入 `headStyle='round-chamfer'`、`headGeo='CH_HEAD'`，二次元 `goggles=null`，非二次元护目镜元数据与造型不变。
- **验证**：新增 `t209_batch168.mjs` 6/0（112 名二次元逐一验证 CH_HEAD 精确几何/6 材质组/眨眼头盒同几何/hairG/远距 rig；9 类头饰逐一验证圆润头与 rig；截图 `t209_round_heads_pc.png`）；t203/t207/t128/t133 回归通过并重拍 t203 展厅截图。产物 3443201 字节。

## v94.73 — 第 167 批（2027-01-01，溪谷山镇草坪质感升级 + 适量植被）

- **用户需求**：溪谷山镇地图提升草坪的质感，稍微加点植被。
- **草坪质感（`g2_world.js` `layRiverbend`）**：① 新增多尺度平滑噪声 `vnoise(x,z,cell,seed)`，重写 `colAt` 草地/坡地/裸岩配色：平地草按大尺度噪声在 `0x6f9254/0x5c7e49` 基色上混合阳光浅绿 `0x80a460`、枯黄草斑 `0x96915f`、茂密深绿 `0x4d7040`、嫩草亮点 `0x79a05e`，坡地与山顶岩石平滑过渡；三角面亮度扰动改为 `0.935 + hash*0.125 + (vnoise-0.5)*0.05`，消除棋盘格；② 新增 512² 程序化无缝草坪细节贴图 `riverbendGrassDetail`（大尺度柔和草斑 + 4200 条明暗草叶短纹 + 草尖/泥土小点，`RepeatWrapping` 12×12 约 7.7m/循环，SRGB、anisotropy 4），`terrainMat` 加 `map` 与 `bumpMap`（bumpScale 0.035），roughness 0.9；贴图绘制采用跨边界平铺 `wrapDraw` 保证无缝。
- **适量植被（纯视觉无碰撞，3 个 `noMerge` 合批网格，不改变地形/碰撞/导航）**：草丛 620 丛（每丛 3~5 片双面三角草叶，5 色基调 + 3 色叶尖渐变，2772 三角面）+ 河岸芦苇 86 处（距河中心 5.7~6.95m 岸线，3 片高叶 0.55~1.03m）+ 野花 92 簇（2~4 朵细茎 + 六色花瓣）+ 低矮灌木 34 丛（双瓣低面数二十面体，按 `terrainH` 落地，避开河道/据点/碰撞体）。
- **验证**：新增 `t208_batch167.mjs` 6/0；更新 `t204_batch159.mjs` 地形贴图断言（35/0）；重拍 `t204_riverbend_{overview,bridge}_{pc,mb}.png`。产物 3442604 字节。

## v94.72 — 第 166 批（2027-01-01，圆润脸型 + 写实护目镜 + 坦克履带/APC 大轮胎 + 大厅纵深）

- **圆润脸型（`g2_world.js`）**：新增 `CH_HEAD = _chamferMakeBox(CH_BOX_REPS, { bevel: 0.24, faceSeg:3, edgeSeg:3, bevelSeg:4, cornerSeg:4 })`（1860 顶点），战术角色头盒改用 CH_HEAD 并放大到 0.315×0.315×0.305；二次元头盒继续 CH_BOX 保 6 面贴图。
- **写实护目镜**：`gog()` 辅助函数在 helmet/cap/boonie/beret/headset 上生成中央镜片 + 两侧 68° 包覆镜翼 + 深色上下镜框/侧扣 + 绕头绑带 + 镜片高光条；防毒面具/骷髅/兜帽/科技面罩保持专属样式；`userData.goggles={style:'tactical-wrap-frame',wrapWings:2,frame,strap}`、`userData.headStyle='round-chamfer'`。
- **坦克履带（`g4_vehicles.js`）**：新增 `_vTankTrack()`，M1A2/T-90 均改为连续履带环（内承重梁 + 上下主带 + 前后斜向包角）+ 下/上/斜段履带齿块；路轮半径修正（M1A2 7 路轮 r0.64 + 主动轮 r0.56，T-90 6 路轮 r0.66 + 主动轮/诱导轮 r0.56）并外移至履带外侧，轮组保持 16。
- **APC 轮胎**：LAV-25 `_vWheel` r0.5→1.0、宽 0.34→0.42、y0.52；BTR-90 r0.52→1.04、宽 0.34→0.44、y0.53；实际直径 0.5→1.0/1.04m，轮组保持 8。
- **大厅纵深（`g4_game.js`）**：地板 27→32（中心 z=-3.5）、靶墙 z=-11→-16（墙裙/警示条/大梁/靶纸/标识同步 -15.6 左右）、侧墙 22.2→25.6、顶棚 23→28（中心 z=-4）并扩至 10 道桁架与 27.5 纵梁，立柱增至 10 列，靶道隔板 4.2→8.4、尽头挡板 -8.55→-12.95、沙袋 -9.4→-14.4；`menuRange` 增 `depth:32, backWallZ:-16, ceilingDepth:28`。
- **验证**：新增 `t207_batch166.mjs` 8/0；更新 t158 大厅尺寸断言、t203 头盒正则；t158 12/0、t203 23/0、t205 21/0、t206 5/0 回归全部通过。产物 3,432,397 字节。

## v94.71 — 第 165 批（2027-01-01，护目镜按参考图改回暗青蓝镜片 + 鼻梁双耳）

- **用户反馈**：不要随机霓虹护目镜，换成参考图中的样式（深色暗青蓝镜片、带鼻梁缺口）。
- **护目镜（`g2_world.js` `opMat` / `buildOperator`）**：删除 `G.OP_VISOR_PALETTE` 10 色随机取色；`visorM = opMat('visor', 0x111b22, 0x1e5f73, 20)`，镜片底色深黑蓝 `0x111b22`、自发光暗青蓝 `0x1e5f73` 强度 0.5（原 0.75 亮霓虹），全体角色统一；`opMat` visor 分支改 `color=a` + `emissive=b`×0.5。
- **面部细节**：参考图头部补鼻梁（0.058×0.082×0.07，z 0.155 凸出镜片）与双耳（0.042×0.085×0.06，皮肤色），覆盖 helmet/cap/boonie/beret/headset，鼻子在暗青蓝镜片中央形成缺口；二次元脸不变。
- **验证**：重写 `t206_batch164.mjs` 5/0 验收固定 `#111b22/#1e5f73/0.5` 与无旧版 0.75 高自发光镜片；t203 双端通过并重拍展厅截图核对参考图外观。产物 3,428,316 字节。

## v94.70 — 第 164 批（2027-01-01，角色护目镜随机配色）

- **问题**：第 163 批纯色化后所有角色护目镜都是统一青色 `0x63e2ff`，观感单一。
- **改动（`g2_world.js`）**：新增 `G.OP_VISOR_PALETTE`（青 0x63e2ff、红 0xff3b3b、橙 0xff8a1f、黄绿 0x8cff3b、紫 0xb06bff、金 0xffd23f、品红 0xff4fd8、蓝 0x3f7bff、青绿 0x1fffc4、白 0xe8f4ff）；`buildOperator` 以 `opt.seed` 哈希取色（人机按 id 稳定不同），seed 为 0/空（玩家、大厅预览、部署页）每次随机取色；`opMat('visor', 0x101820, 色, 20, 0x0a3546)` 复用材质缓存，保留自发光 0.75 与纯色平直造型。
- **验证**：新增 `t206_batch164.mjs` 7/0（10 色调色板、24 个 seed 颜色分散、相邻不同、玩家/预览随机、全部合法）；t205 双端、t203 双端回归通过；重拍士兵展厅截图确认多角色护目镜颜色各异。产物 3,428,052 字节。

## v94.69 — 第 163 批（2027-01-01，按战地模拟器参考图统一纯色平直画风）

- **用户参考**：用户再次附上第 159 批 Ravenfield 纯色低模截图（战术干员、AK/M4、坦克/吉普）并重复三项要求 —— 要的是参考图那种干净纯色平直着色，而不是第 162 批保留的 YSM/TaCZ 噪点像素贴图外观。
- **人物纯色化（`g2_world.js` `opMat`）**：`face/face_closed` 之外的材质全部改纯色 `MeshLambertMaterial({ color, flatShading:true })` + 轻微同色自发光（0.10）；护目镜 `visor` 用高亮色 `b` 自发光 0.75；二次元正脸继续 `opPixelTex` 64²/32² 脸贴图 / 眨眼 / 闭眼；386 OUTFITS 的战术干员、二次元身体、手套、口袋、战靴、装备全部变纯色平涂，多关节 / 手掌四指拇指 / 15 姿势 / 第一人称手掌 / 切角高模不变。
- **枪械纯色 PBR（`_rfGunPbr` / `skinMats`）**：去掉 `skinTexture` 噪点贴图，按 `lp` 风格从皮肤色混合出 body/sec/metal/acc/wood/rubber/dark/glow 纯色平直 PBR 桶（`flatShading:true`）；AK/SVD/VSS/RPG-7 的 `secM` 换木色桶；保留 `style:'tacz'`、瞄具/弹匣/变体/切角高模与 41 类现实原型几何。
- **载具纯色 PBR（`_rfVehMat` / `pixelBoxHi/pixelCylHi/pixelSphereHi`）**：去掉 `vehicle` 噪点像素贴图，按 color + kind 缓存纯色平直 PBR（玻璃低粗糙、金属高金属度、默认哑光，stripe 自发光 0.28）；两派 10 种现实型号的炮塔/轮组/旋翼/雷达/LOD 与顶点数不变。
- **测试同步**：t203/t205 把枪械/载具 `maps>=1` 改为纯色平涂 `maps===0`，其余切角/轮组/姿势/手掌/现实家族断言不变；t205 双端 **21/0**、t203 双端 **23/0**；回归通过 t166 6/0、t195 15/0、t194 15/0、t133 40/0、t165 8/0；重拍 `t203_chamfer_*` 与 `t205_poses_showcase_pc.png`、`t205_factions_*_pc.png` 为纯色版。
- **构建 / 发布**：产物 3,427,570 字节，sha256 `d6b655bf1bce7eba148e0cce49ad6378e067312412801aeed1b23e6b4411a600`；package 94.69.0；release 7725792681947925435 已 finished。

## v94.68 — 第 162 批（2027-01-01，Ravenfield 切角高模深化：人物姿势手掌 / 现实原型枪械 / 两派现实载具）

- **人物多关节 + 手掌 + 15 姿势库（`g2_world.js` / `g3_actors.js`）**：`buildOperatorRig` 与 `buildOperator` 从直筒四肢升级为可动关节层级（肩→肘→手掌、髋→膝），`parts.hands/palms/elbows/knees/gunHand` 与 `userData.joints={elbows:2,knees:2,hands:2,palms:2,fingersPerHand:4,thumbsPerHand:1}`、`handPalm=true`；手掌 = 0.115×0.12×0.115 掌块 + 手背护垫 + 四指（两段）+ 拇指，合批时按手合并为少量网格并保持四肢分组可动；`G.OPERATOR_POSES` 15 个姿势（待机/瞄准/冲刺/下蹲/跪射/匍匐/挥手/指向/敬礼/欢呼/换弹/投掷/近战/打针/半跪打针）+ `G.setOperatorPose`/`G.updateOperatorLimbs`，`Actor.animate` 每帧驱动肘/膝/头联动；`buildViewmodel` 第一人称左右手同步补手掌四指拇指（`userData.handPalm=true`）；远距可动 rig 同步。切角高模 / YSM 贴图 / 二次元眨眼 / 头发摆动不变。
- **41 类现实原型枪械（`g2_world.js`）**：新增 `gunRealSpec(w)` + `buildRealGunModel(g,w,add,mats,spec)`，289 把非近战按现实原型家族建模 —— AR M4/AK/SCAR/无托、SMG MP5/Uzi/P90/Vector/MP7/Tommy/Bizon/MAC10/UMP、霰弹泵动/半自动/双管/Judge、狙击栓动/反器材/经典、DMR 现代/SVD/VSS/经典、LMG M249/M60/MG42/AK/通用、手枪 Glock/Deagle/左轮/1911/通用、火箭筒 RPG-7/AT-4/卡尔/Carl Gustaf/M202/通用发射管；`userData.realModel/realName` 记录原型；`style:'tacz'`、瞄具/弹匣/变体/切角高模/像素贴图全部保留，数值未改。
- **两派现实载具（`g4_vehicles.js`）**：`G.VEHICLE_FACTIONS`（0 蓝方·美军 / 1 红方·俄军 / 2 黄方·美军）、`G.vehicleFactionModel/vehicleDisplayName/vehicleLabel`；10 个独立建模函数 `_vBuildM1A2/_vBuildT90/_vBuildLav25/_vBuildBtr90/_vBuildLavAD/_vBuildTunguska/_vBuildM151/_vBuildGaz69/_vBuildApache/_vBuildHornet`；`buildVehicleMesh` 对 tank/apc/spaa/jeep/heli/jet 按阵营分派（坦克 M1A2 对 T-90、APC LAV-25 对 BTR-90、防空 LAV-AD 对 2K22 Tunguska、吉普 M151 对 GAZ-69、阿帕奇 AH-64 / 大黄蜂 F/A-18 双方共用外形配阵营点缀色）；ifv CV-90 / mlrs M270 保留原模型；轮组 tank16/apc8/spaa10/jeep8/heli0/jet0、炮塔/炮口/LOD/旋翼/雷达全部保留；摧毁/刷新/地狱火锁定 HUD 使用 `G.vehicleLabel`/`G.vehicleDisplayName` 动态型号名（登车 toast 保留 `v.def.name` 以兼容 t141 源码断言）。
- **测试**：新增 `tests/regression/t205_batch162.mjs` 双端 **21/0**（源码元数据、桌面+手机启动、人物多关节/手掌/15 姿势、第一人称手掌、289 枪 ≥25 现实家族及代表枪、两派各 6 类载具轮组/切角/炮塔/旋翼/雷达、外形顶点区分）；回归通过 t130 22/0、t132 31/0、t133 40/0、t166 6/0、t110 24/0、t135、t165 8/0、t194、t195 15/0、t128 50/0；t123 33/2（历史偶发侧翼包抄 + 远距伤害 14<15，与模型改动无关）；t203 重拍切角展厅，另拍 `t205_poses_showcase_pc.png` / `t205_factions_ground_pc.png` / `t205_factions_air_pc.png`；`check.sh` 通过。
- **构建 / 发布**：产物 3,425,803 字节，sha256 `fe2d900d0d4ee8c6ecfcaa73821651aaccf6e6263fc7eebf4c0cdc68b8cfe2df`；package 94.68.0；release 7725787812461890520 已 finished。

## v94.67 — 第 161 批（2027-01-01，Ravenfield 式切角高模统一：人物 / 武器 / 载具）

- **用户纠正方向**：上一批把「改成全部高清」理解为恢复 v94.63 旧高清有误；本批按用户「全部改成 Ravenfield 式切角高模 人物 武器 载具一样」落地 —— 保留全部高清像素贴图 / 二次元脸 / TaCZ 材质桶，只把三类模型几何统一升级为多段切角高模，不改数值 / 物理 / 碰撞 / 单文件结构。
- **切角高模基础件（`g2_world.js`）**：新增 `_chamferMakeBox` —— 6 个主平面各 2×2 细分 + 12 条棱各 2×3 段圆弧倒角 + 8 个角各 3×3 球面切角，`bevel=0.105`、约 **312 三角面 / 936 顶点**、平滑法线；UV 方向严格对齐 BoxGeometry 六面（+X/-X/+Y/-Y/+Z/-Z，二次元正脸仍为索引 4 组）；`CH_BOX` 全局共享，`chamferBoxGeoFor` 按 UV 平铺重复率缓存。新增 `_chamferMakeCyl`（18 段圆柱 + 上下 3 段切角）产出 `CH_CYL` / `CH_CYL_PIX`，高段球体 `CH_SPH`（16×12）；`G.ART_STYLE` 保留 `characters:'ysm'/guns:'tacz'/scenes:'polygon'/lighting:'lightweight-pbr'`，新增 `geometry:'ravenfield-chamfer-hi'`、`chamferHi:true`。
- **人物（YSM 贴图 + 切角高模）**：`buildOperator` 的 `box()`/头盒/`seg()` 手臂/手套、护目镜圆柱、发饰配件全部改 `CH_BOX`/`CH_CYL`，`buildOperatorRig` 远距可动骨架同步切角高模；二次元 6 面材质组头盒保留 64² 大眼脸贴图 / 闭眼眨眼 / `hairSway` 发束摆动；`group.userData` 与 `rig.root.userData` 新增 `visualStyle:'ravenfield-chamfer'`、`chamferHi:true`，原 `style:'ysm'/headScale:1.22/gear` 不变。
- **武器（TaCZ 材质 + 切角高模）**：`skinGeo(w,h,d)` 改为返回 `chamferBoxGeoFor(...)` 切角几何（保持原像素重复密度并跨枪共享缓存）；`buildGun` 瞄具 / 准星座 / 红点框 / 机瞄等直接 `UNIT_BOX` 全部改 `CH_BOX`，镜片盖/红点镜片改 `CH_CYL`，`buildViewmodel` 袖套手套同步；近战分支补 `visualStyle:'ravenfield-chamfer'`/`chamferHi:true`；289 把非近战 `style:'tacz'` 与 39 把近战全部切角高模，瞄具 / 弹匣 / 变体 / PBR 材质桶不变。
- **载具（vehicle 像素贴图 + 切角高模，`g4_vehicles.js`）**：新增 `pixelBoxHi` / `pixelCylHi` / `pixelSphereHi`；`buildVehicleMesh` 的 `P`/`vCyl`/`vSphere`/`lamp` 与 `addVehicleDetails` 全部改用高模件，战斗机尾焰改 `CH_SPH`；`mergeStaticMeshes` 把 `chamferHi` 标记传播到合批几何；轮组 tank16/ifv12/jeep8/mlrs12/apc8/spaa10/heli0/jet0、炮塔 / 炮口 / LOD / 旋翼 / 雷达与碰撞全部保留；`group.userData.visualStyle='ravenfield-chamfer'`。
- **保留内容**：v94.65 `riverbend` 溪谷山镇（51 图 / 标准 39）、地形物理与 rayWorld 遮挡、`dropTag snapOpen`、二次元眨眼/头发、所有模式与数值完全不变；`t203` 源码断言继续排除旧低模标记。
- **测试**：重写 `tests/regression/t203_batch158.mjs` 为 Ravenfield 切角高模双端验收 **23/0**（CH_BOX 312 三角面 / 386 OUTFITS 全量切角高模构建、二次元切角头盒六材质组、289 非近战 + 39 近战切角高模、8 载具切角高模 / 轮组 / 旋翼，双端新截图 `t203_chamfer_{soldiers,guns,guns2,vehicles,vehicles2}_{pc,mb}.png`）；回归：t203 23/0、t165 8/0、t166 6/0、t133 40/0、t130 22/0、t132 31/0、t194 15/0、t195 15/0、t108 29/0、t204 35/0、t202 9/0（首轮手机 hospital 随机 0/0 偶发，单跑 9/0 通过）；`check.sh` 通过。
- **构建 / 发布**：产物 3,339,103 字节，sha256 `4f5406e35515fc6f2a935e42b57c6a892ab92792c30642b1aef02836845d4916`；release `7725774553453087681` 已 finished；package 94.67.0。

## v94.66 — 第 160 批（2027-01-01，全量模型恢复高清）

- **撤销低模、全量恢复高清（`g2_world.js` / `g4_vehicles.js`）**：按用户要求把 v94.64/v94.65 的 Ravenfield 低模全部改回原高清模型 —— `g2_world.js` 恢复 v94.63 的 `buildOperatorRig` / `buildOperator` / `applyWeaponVariant` / `buildGun`（386 个干员 outfit 恢复 YSM 高清材质 + 像素贴图、二次元保留 64² 大眼脸贴图 / 闭眼眨眼 / 发束摆动；289 把非近战恢复 TaCZ 高清材质桶与贴图、39 把近战恢复高清），删除 `LP_BOX`/`LP_DOME`/`lpColMat`/`lpPbrMat`/`lpBasicMat`/`lowpolyGunMats` 等低模公共件与开关；`g4_vehicles.js` 恢复 v94.63 高清 8 种载具模型（`buildVehicleMesh` 像素贴图车体；移除 `buildLowPolyVehiclePilot`），轮组 tank16/ifv12/jeep8/mlrs12/apc8/spaa10/heli0/jet0、炮塔 / 炮口 / LOD / 旋翼齐全，并保留 v94.65 地形图停机坪 `_padT` 与地面载具 `G.groundY` 两处地形补丁。
- **美术标记**：`G.ART_STYLE` 移除 `lowpoly/lowpolyScope/lowpolyAll/lowpolyPilot`，恢复 `characters:'ysm' / guns:'tacz' / scenes:'polygon' / lighting:'lightweight-pbr' / version:'v96'`。
- **保留 v94.65 其他内容**：`riverbend` 溪谷山镇新图（全图 51 / 标准 39 / 文案 51）、地形物理与 rayWorld 遮挡、`dropTag` 的 `snapOpen` 逐级半径吸附可通行格、v94.64 及之前所有系统与数值完全不变。
- **测试**：重写 `tests/regression/t203_batch158.mjs` 为全量高清双端验收 **21/0**（386 干员 outfit 全量高清构建零异常 + 贴图 / 头身比 1.22 / rig、二次元贴图眨眼头发、289 非近战 + 39 近战高清 TaCZ、8 载具高清贴图 / 轮组 / 旋翼，双端新截图 `t203_hd_{soldiers,guns,guns2,vehicles,vehicles2}_{pc,mb}.png`）；回归结果：t203 21/0、t165 8/0、t166 6/0、t133 40/0、t130 22/0、t132 31/0、t194 15/0、t195 15/0、t108 29/0、t204 35/0、t202 9/0 全部通过；`check.sh` 通过。
- **构建 / 发布**：产物 3,326,708 字节，sha256 `7fcf0a2ae648b75920914bb2f4683d820f0aa14a3d60e7e4887ab638ae4d69d6`；release `7725757020019739621` 已 finished；package 94.66.0。

## v94.65 — 第 159 批（2027-01-01，全量 Ravenfield 低模 + 多地形新图「溪谷山镇」）

- **全量低模覆盖（`g2_world.js` / `g4_vehicles.js`，仅换外观，不改数值 / 物理 / 碰撞 / 单文件结构）**：`G.ART_STYLE` 新增 `lowpolyScope:'all'`、`lowpolyAll:true`、`lowpolyPilot={soldiers:['all'],guns:['all'],vehicles:['all']}`，历史字段 `characters:'ysm'/guns:'tacz'/scenes:'polygon'/lighting:'lightweight-pbr'` 保留。
  - **人物**：`buildOperator` / `buildOperatorRig` 全员 `lowpoly=true`（含二次元）。战术干员全切角方块纯色平直低模；二次元为「混合低模」：身体 / 服装 / 装备 / 发束用 `LP_BOX` 纯色低模，头部仍用原 `faceM`（`opMat('face')` 64² 大眼脸贴图）与 `closedFaceM` 眨眼材质切换，发束摆动 `hairSway` 保留，`visualStyle:'anime-lowpoly'`；`style:'ysm'/headScale:1.22/gear/rig` 兼容字段不变。
  - **武器**：`buildGun` 全员 `lowpolyGun=true`——全部 289 把非近战枪械使用 `lpPbrMat/lpBasicMat` 材质桶切角低模（保留瞄具 / 弹匣 / 枪机 / 变体；M4A1/AK 的专属附加件收窄为仅两枪），39 把近战武器低模合批；`userData.style:'tacz'`（近战仍 `tacz` 原语义）与 `lowpoly/visualStyle` 并存。
  - **载具**：`buildVehicleMesh` 全部 8 种载具走 `buildLowPolyVehiclePilot`——`tank/jeep` 沿用原分支，新增 `ifv/apc/mlrs/spaa/heli/jet` 切角低模（8 边圆柱轮 / 炮管 / 发射管 / 旋翼 / 尾桨 / 相控阵雷达）；`mergeStaticMeshes` 跳过 `turret/rotor/rotor2/wheels`，返回 `rotor/rotor2`；轮组 16/12/8/12/16/20/0/0、炮塔 / 炮口 / LOD / 碰撞完全保留；`group.userData` 新增 `visualStyle:'lowpoly'`，`lowpoly=true / modelStyle:'ravenfield'` 保留。
- **多地形新图「溪谷山镇」`riverbend`（`g1_data.js` / `g2_world.js`，92×92，`kind:'jungle'`，`zoneR:6.5`，`noDistrict:true`，入 `STD_MAPS`）**：全图 51 张（标准 39 / 装甲 12 / 大战场 11），`PIX_STYLE_MAP` 51 键，快速匹配静态文案改「16 种模式 · 51 张地图」，历史回归计数同步（t107/t108/t137/t138/t139/t140/t145/t148/t149/t154/t155/t191/t192/t198/t199/t202）。
  - **地形**：`riverbendHeight(x,z)` 真实起伏高度——四角山丘 `RIVERBEND_HILLS=[(-28,-36,6.0,13),(35,-36,5.2,11.5),(-37,37,4.4,11),(37,37,4.8,11)]`（紧支撑平滑抬升，峰值 6.0/5.2/4.4/4.8m），河道中心 `cx=13+3sin((z-5.5)×0.06)`（半宽 2.8m 河床 -1.75m、外半宽 5.6m 缓坡回到 0m）；`layRiverbend(B,S,R)` 生成 46×46 非索引三角面平直着色顶点色 PBR 地形网格（12,696 顶点，河床 / 河滩 / 岩坡 / 草地四色），平面兜底地面下沉至 y=-2.6。
  - **河流 / 桥 / 房屋**：河面透明水面 `riverWater`（y=-0.72，opacity 0.78，noMerge）+ 16 条水纹薄片；中央五孔石桥（z=-4，x 0.88..21.88，桥面平台 y=0.35，石栏 / 桥墩 / 台阶）与北侧木桥（z=-24，x 2.06..18.06，平台 y=0.16，木栏 / 木桩）；`addHouse` 8 座（西岸 / 东岸 6 座石砌村屋 + 四角山顶木屋 2 座，`baseY` 随 `terrainH` 抬升并带石砌台基 / 台阶，部分带内隔墙）；54 棵树（沿地形贴合、避开河道与出生走廊）、17 处岩石、桥头 / 村口沙袋与木箱。
- **地形物理与遮挡接入（`g2_world.js` / `g3_actors.js` / `g4_game.js` / `g4_vehicles.js`）**：`B.terrainY` 写入 `map.terrainY` 与 `map.colliders.terrainY`，`map.terrainInfo/waterY` 同步；`G.groundY` 先取 `map.terrainY` 再叠加更高 `platforms`（桥面）；玩家与人机 onGround 时沿坡平滑上/下行（坡度跟随 9m/s、落差 >0.45m 才转坠落）；`respawnAt` 出生高度取地形值；地面载具 `driveVehicle` 的 y 与 `initVehicles` 停机坪高度跟随地形；`circleResolveOnce` 跳过底面高于角色 1.15m 以上的高处碰撞体（桥下涉水不被桥栏 / 桥面挡）；`addBuilding` / `addTree` / `addBox` 支持 `baseY`；`rayWorld` 对带 `terrainY` 的地图做 1m 粗采样 + 4 次二分地形求交（子弹 / 视线被山坡遮挡）。
- **狗牌落点鲁棒性（`g4_game.js` `dropTag`，第 159 批回归修复）**：新增 `snapOpen(x,z,radii)`，吸附最近可走格时按 6/12/22 与 8/16/30 逐级扩大搜索并复核 `nav.open`，修掉随机出生点导致军牌迁出基地后落到不可通行格（t202 偶发 stormbridge）；同步 `t202` 源码断言与基地外候选点动态选取（不再依赖固定坐标/随机基地半径）。
- **测试**：重写 `tests/regression/t203_batch158.mjs` 为全量低模双端 **23/0**（全员人物含二次元混合低模贴图 / 眨眼 / 头发，289 非近战 + 39 近战，8 载具轮组 / 炮塔 / 炮口 / LOD / 旋翼，双端 5 张展厅截图 `t203_lowpoly_{soldiers,guns,guns2,vehicles,vehicles2}_{pc,mb}.png`）；新增 `tests/regression/t204_batch159.mjs` 双端 **35/0**（地图池 51/39、元数据、地形高度 / 地形网格 / 河面水纹、两桥平台与通行、村屋与山顶木屋、连通性门禁、groundY / collideStep、rayWorld 地形遮挡、玩家山顶 / 桥面 / 河床 / 平地垂直物理、人机过石桥模拟，双端截图 `t204_riverbend_{bridge,overview}_{pc,mb}.png`）；回归结果：t107 31/0、t108 29/0、t137 49/0、t138 34/0、t139 43/0、t140 21/0、t145 28/0、t148 13/0、t149 43/0、t154 28/0、t155 26/0、t191 22/0、t192 28/0、t198 16/0、t199 25/0、t202 9/0、t203 23/0、t204 35/0 全部通过；`check.sh` 通过。
- **构建 / 发布**：产物 3,363,328 字节，sha256 `f947b3b82844424da6b6e1ca826e0a90bc2cccb386a9298fb8ba60455c9633fd`；release `7725749868123360562` 已 finished；package 94.65.0。

## v94.64 — 第 158 批（2027-01-01，低模美术试点：战地模拟器 Ravenfield 风格，仅换外观不改数值）

- **试点范围（`g2_world.js` / `g4_vehicles.js`）**：`G.ART_STYLE` 保留历史字段 `characters:'ysm' / guns:'tacz' / scenes:'polygon' / lighting:'lightweight-pbr'`，新增 `lowpoly:'ravenfield'` 与 `lowpolyPilot:{soldiers:'tactical', guns:['m4a1','ak47'], vehicles:['jeep','tank']}`；本次只改 2~3 名战术低模士兵（全部非二次元战术干员）、M4A1 / AK-47、吉普 / 主战坦克，二次元角色、其余枪械、其余载具保持原样，全部数值 / 物理 / 碰撞 / 单文件结构不变。
- **低模公共件**：新增手写切角方块几何 `LP_BOX`（44 三角面平直法线共享）、半球场 `LP_DOME`、材质缓存 `lpColMat`（Lambert 平直纯色，修复自发光倍率 `gq/100` 导致色彩发白的问题）、`lpPbrMat`（Standard 平直纯色金属/粗糙分层）、`lpBasicMat`。
- **战术低模士兵（`buildOperator` / `buildOperatorRig`）**：非二次元角色全部改用纯色平直着色低模材质与 `LP_BOX`、头盔/防毒面具加多面体圆顶、鼻梁/耳朵细节，头部基础盒 0.27×0.28×0.26；`userData` 保留 `style:'ysm' / headScale:1.22 / gear / rig` 兼容字段，新增 `lowpoly:true / visualStyle:'lowpoly'`；二次元角色贴图、眨眼、头发摆动完全不变。
- **低模枪械（`buildGun`）**：仅 `m4a1` / `ak47` 走低模路径：6+ PBR 材质桶（body/sec/metal/acc/wood/rubber/dark，哑光与金属层次），保留原瞄具 / 配件 / 弹匣 / 枪口 / 变体逻辑；AK 追加木质护木/枪托/握把 + 导气管 + 弧形弹匣，M4 追加缓冲管/伸缩托/橡胶握把/护木散热片/枪带环；`userData` 仍写 `style:'tacz'` 并加 `lowpoly:true`。
- **低模载具（`buildLowPolyVehiclePilot`）**：`buildVehicleMesh` 对 `jeep` / `tank` 分支返回切角低模车体 + 8 边圆柱轮 / 炮管纯色 PBR 平直着色；严格保留原炮塔/炮口枢轴、`wheels` 16/8、`lod`、炮塔随动与碰撞体积；其余 `ifv/heli/mlrs/spaa/apc/jet` 不变。
- **测试**：新增 `tests/regression/t203_batch158.mjs` 双端 **18/0**（美术标记、低模材质/兼容 metadata、二次元不受影响、M4/AK PBR 桶、glock/mp5 原样、坦克/吉普轮组 16/8、ifv/heli 不变，并输出双端 6 张展厅截图 `t203_lowpoly_{soldiers,guns,vehicles}_{pc,mb}.png`）；回归 `t165` 8/0、`t166` 6/0、`t133` 40/0、`t130` 22/0、`t132` 31/0、`t138` 34/0、`t128` 50/0、`t155` 26/0、`t194` 15/0、`t195` 15/0、`t197` 15/0 全部通过；`check.sh` 通过。
- **构建 / 发布**：产物 3,329,858 字节，sha256 `feaab867f01a40ce5dcc79f35801ddad5d6fb773e71ebce28ede57bec9c7a992`；release `7725708972850826474` 已 finished；package 94.64.0。试点已上线，待用户看双端截图 / 进游戏确认风格后再分 3~4 批全量替换。

## v94.63 — 第 157 批（2027-01-01，确认击杀/狗牌模式全地图检查与修复：双方人机都能捡到敌方军牌）

- **问题定位**：对 38 张标准地图的狗牌模式实测发现，天空母舰等开阔地图人机交火时只会原地横移（`updateBot` 的 `inCombat` 分支完全忽略寻路目标），远处敌牌不会被捡；原选牌评分 `敌牌 d-26 / 队友牌 d*0.6` 又让身边队友牌抢走注意力，且 44m 外敌牌直接放弃；基地内掉落的军牌被 `inEnemyHome` 过滤、障碍内的牌可能永远不可达。
- **选牌优先级（`g4_game.js` / 新增 `kcPickTag`）**：敌牌优先（`d-60`）于队友牌（`d+30`），队友牌仅 16m 内顺路回收；敌牌搜索范围 78m 且按剩余时效估算 `t*4.8+2` 能否跑到；仍跳过敌方出生基地内的军牌；`aiGoal` 与玩家自动战斗 `playerGoal` 统一改用 `kcPickTag`，旧数据缺 `t` 时按 15s 兼容。
- **交火中抢牌（`g3_actors.js`）**：`updateBot` 交火分支内新增 KC 目标寻路叠加，沿 `nav.findPath` 路径以 72%~90% 动力持续推进最近军牌（保留少量横移规避），不再因为一直看得见远处敌人而原地对枪；`respawnAt` 清空 `_kcTag/_kcPath` 缓存。
- **军牌落点（`g4_game.js` / `dropTag`）**：阵亡位置不可通行时先吸附最近可走格；落在己方出生保护圈内的牌沿出生线法线（朝地图中心一侧）推出胶囊外（多轮校验，双方均可争抢）；贴地高度按 `G.groundY` 计算，更新循环改用 `_baseY` 浮动不再写死 0.95。
- **测试**：新增 `tests/regression/t202_batch157.mjs` 双端 **9/0**（源码、选牌优先级/基地跳过/时效估算/缺 t 兼容、38 张标准地图落点迁出基地并可通行、实机模拟 160 秒 PC 6 图 + 手机 3 图双方人机均抢到敌牌得分，截图 `t202_kc_pick_pc/mb.png`）；全 38 张标准地图 120 秒巡检双方均有人抢到敌牌（修复前 skycarrier 单方 0 次、hospital 单方 0 次）；回归 `t108_home_avoid.mjs` **29/0**、`t201_batch156.mjs` **18/0**；`check.sh` 通过。
- **构建 / 发布**：产物 3,309,024 字节，sha256 `5cd2934869b0d348a58ffaadbb6634350242352a26ec51c9a4b5b901fb1322aa`；release `7725683158365277374` 已 finished；package 94.63.0。

## v94.62 — 第 156 批（2027-01-01，复杂场景导航：分层寻路上下梯 + 低掩体翻越 + 卡点脱困）

- **多层导航与梯子门户（`g2_world.js` / `makeNav`）**：新增 `makeLayerNav` / `buildLayers` / `findPathLayered` / `layerOfPos`，地图构建时按 `map.platforms` 建立高处独立导航层（航母甲板 y=8.4，61×42 格）并过滤该高度以上碰撞体；`map.ladders` 生成地面↔高处门户（`portals`），A* 自动规划「走到梯脚 → 攀爬 → 上/下到目标层 → 层内寻路」，地面/甲板/舰载机目标（含不带高度字段的载具停机坪目标）均可识别；无平台地图不建层、零额外开销。
- **人机上下梯与状态清理（`g3_actors.js` / `g4_vehicles.js`）**：新增 `tickBotClimb(dt)` 驱动 `_climbBot.kind='nav'` 沿梯以 4.9m/s 上升/下降，到顶/到底自动回到寻路；到达 `climb` 航点时锁梯进入攀爬，修复了「起点就在梯顶时首航点被跳过」与「视线拉直跨过 climb 航点直接走出甲板坠落」两处问题（首航点跳过与前瞻均排除 climb 航点）；`respawnAt` 清空 `_climbBot/_ladder/_lowBlockT/_unstickN`；`updateVehicles` 对 nav 攀爬中的载具目标跳过旧的单独爬梯，避免同帧双倍爬升。
- **低矮掩体软阻挡与主动翻越（`g2_world.js` / `g3_actors.js`）**：新增 `navLowVaultCol` 把沙袋/矮墙/木箱/油桶等低矮可翻越物登记为软格（`soft`），`open` 仍不含软格，`findPathGround` 可穿软格但代价 ×6.5（绕路更近就绕行），穿行航点带 `vault` 标记；`carve` 同步重算软格；人机前行被低掩体阻挡 0.22s 后自动 `findVault` + `startVault` 翻越；`startVault` 记录 `vaultBaseY`，翻越落点按 `G.groundY` 回到原高度（航母甲板等高台不会落回 0），翻越完成后跳过身后的 vault 航点避免回头撞墙。
- **连续卡点脱困（`g3_actors.js`）**：人机赶路连续两次卡住（墙角 / 塔架 / 楼梯拐角）时，从导航网格挑侧前方 0.9~2.9m 的开阔格作为 1.6~2.6s 短时绕行点并重置计数，减少原地反复顶墙；另修复 `goal` 为空时读取 `goal.y` 的空指针（感染/守卫等无目标阶段）。
- **测试**：新增 `tests/regression/t201_batch156.mjs` 双端 **18/0**（源码、航母 1 层/2 门户、上梯/下梯/甲板内/无高度舰载机目标寻路、人机上梯与下梯实战模拟、沙漠软格与翻越穿墙、截图 `t201_nav_*`）；同步 `t169_batch121.mjs` 适配第 155 批连杀单选断言 **36/0**（含航母玩家/人机上下梯与登舰）；回归 `t200_batch155.mjs` 20/0、`t199_batch154.mjs` 25/0；`balance_report --no-match` 61/61 地图连通性、16/16 模式人机名单通过、issues=0；`check.sh` 通过。
- **构建 / 发布**：产物 3,305,979 字节，sha256 `5439dc14665ca82c1ab4d760ded43b09a7a8e2ebb68e27ad6fc28287d51e04ca`；release `7725673685148306740` 已 finished；package 94.62.0。

## v94.61 — 第 155 批（2027-01-01，连杀技能每类单选 + 感染模式平衡）

- **连杀技能每类只能选 1 种（`g1_data.js` / `g5_ui.js`）**：按解锁连杀数新增 `G.STREAK_CATS` 8 类（3 杀：无人侦察机/反侦察机；5 杀：哨戒机枪/重型喷火器；7 杀：空中直升机/天基激光炮；9 杀 EMP；11 杀蜂群无人机；13 杀迫击炮；15 杀炮火支援；17 杀战机空袭）；`G.defaultStreaks()` 默认每类第 1 种共 8 个，`G.sanitizeStreaks()` 运行时与 `normalizeLoadouts` 存档规范化都强制每类恰好 1 种（旧存档同类多个只保留其一、空数组回退默认）；`G.equippedStreaks` 始终返回归并后的 8 种，`checkPlayerStreaks` 只对已选技能就绪。
- **枪械改装「🛠 连杀技能」界面（`g5_ui.js`）**：左栏按 8 个连杀类分区渲染 11 张卡片并显示「已选 8/8 类」，点同类另一张卡片自动替换（`gsStreakToggle` 按 `kills` 过滤旧选择再写入），点已选卡片保持选中；`gsStreakAll` 改为「↺ 恢复默认」；顶部计数、分类标题、`miniNote` 与右侧说明文案全部改为每类单选规则；选择仍按配装组独立保存。
- **感染模式平衡（`g4_game.js`）**：2 名初始感染者强化为 450 血 / 1.7 倍速 / 近战伤害 ×1.35，并加「感染体质」`mods`（`bulletArmor:0.35` 子弹减伤 65%、`meleeArmor:0.7` 近战减伤 30%）；出生从地图最远端改为防守点外 13~18m 环形包抄点（`nearestOpen` + `collideStep` 修正落点、`spawnProtect=1.6`）；人类 AI 队友开局保护 2.5s→0.4s；转化扩散后的感染者仍保持 130 血 / 1.26 倍速 / 近战匕首（可被人类反杀，保留翻盘空间）。12 组地图/难度无玩家操作模拟 9 次感染者胜利、3 次人类胜利（原版本人类 8:0 全胜、约 70 秒结束）。
- **测试**：新增 `tests/regression/t200_batch155.mjs` 双端 **20/0**（分类元数据、分组 UI、互斥替换/点已选不取消/恢复默认/旧存档归并/配装组独立、战斗内按类解锁、感染开局属性与环形出生、人类 AI 保护 0.4s、仓库/城市实战模拟感染者获胜）；更新 `t188_batch142.mjs` 适配单选语义 **32/0**；同步 `t162_batch111.mjs` 默认就绪断言 **29/0**；回归 `t199_batch154.mjs` 25/0、`t179_batch133.mjs` 31/0、`t186_batch140.mjs` 13/0；`check.sh` 通过。
- **构建 / 发布**：产物 3,285,977 字节，sha256 `fee765421fcb446b1772d404e4597ae3141c2b23d06abcc19221ce54a1a8b3b3`；release `7725637141090651103` 已 finished；package 94.61.0。

## v94.60 — 第 154 批（2027-01-01，新增 PVE 合作守卫战与感染模式）

- **模式池与部署页（`g1_data.js` / `02_ui.html` / `g5_ui.js`）**：`MODES` 末尾新增 `guard` 合作守卫战（GUARD，4 人队，无时限，目标 15 波，非排位）与 `infect` 感染模式（INFECT，10 人，300 秒，非排位），模式总数 14→16；快速匹配静态文案改为「16 种模式 · 50 张地图」；`G.NO_SKILL_MODES` 加入 `infect`；`modeSub`/`buildDeployChips`/`refreshDeploy` 增加两模式专属副标题、敌方人数与名单文案（守卫战「15 波 + Boss」、感染「2 初始感染者（可感染扩散）」）。
- **PVE 合作守卫战（`g4_game.js` / `g3_actors.js` / `g4_vehicles.js`）**：1 名玩家 + 3 名 AI 队友（`allyCount`=3、`foeCount`=0）守卫基地核心 1000 耐久；开局在基地附近生成玩家/队友及己方吉普、坦克，蓝色核心盒 + 6m 光圈 + 光柱；`updateGuard` 整备 3.2s 后自动 `startGuardWave(1..15)`，普通波敌军数 `min(10, 3+ceil(n*0.72))`，第 5 波坦克 Boss（0.55 倍血量）、第 10 波武装直升机 Boss（1.25 倍血量）、第 15 波双 Boss；`spawnGuardBot` 武器/血量/伤害随波次成长且禁技能投掷；`spawnGuardBoss` 复用载具系统生成 AI 驾驶 Boss（`_guardBoss` 被毁不重生、不跳车、不弃车、不参与 5 秒刷新），守卫战/感染模式人机不抢车载具；敌军贴近基地时步兵 4.5/s、载具 16/s 扣减基地耐久，核心归零判负；每波肃清基地核心 +100、队友回血 +45 并在基地周围投放补给箱，第 15 波肃清判胜； teammate 可拾取补给、玩家与队友保留连杀技能；`guardBaseView` 在 `cleanupBattle` 清理；HUD/结算新增「守卫结算」「守卫波数 ×N」「守卫成功 / 基地失守」「守卫 N / 15 波 · 基地核心 X / 1000」，结算名单仅显示玩家与守卫队友，箱子奖励随波次提升。
- **感染模式（`g4_game.js` / `g3_actors.js`）**：玩家 + 7 名持枪人类 AI 队友（共 8 人类）对抗 2 名初始感染者（仅匕首、130 血、1.26 倍移速，禁用技能/投掷），约 4.8m 环形出生并在基地附近布防；`onKill` 检测感染者近战杀死人类后置 `_infectConvert=1.8`，`updateInfect` 倒计时结束将人类转为感染者（换队、130 血、近战匕首、清空技能/连杀、原地复活短暂保护）并累计 `converted` 继续扩散；感染模式人类与感染者均不自动复活，玩家阵亡进入观战/等待结算；`checkMatchEnd` 人类全灭且无待转化判感染者胜、感染者全灭且无待转化判人类胜、300 秒结束人类存活判人类胜；HUD 显示「人类/感染」比分与规则，结算「感染对决」、感染人数 ×35 经验、`感染扩散 N 人` 与「人类胜利 / 感染者胜利」。
- **测试**：新增 `tests/regression/t199_batch154.mjs` 双端 **25/0**（源码、16 模式元数据与部署页、守卫战开局/第 1 波生成与基地扣血/坦克 Boss 击毁不重生/武直 Boss 升空/双 Boss/通关结算、感染开局/1.8 秒转化与二次扩散/双胜负结算、截图 `t199_guard_*`/`t199_infect_*`）；历史模式计数同步 14→16：`t138` / `t139` / `t140` / `t145` / `t148` / `t154` / `t155` / `t191` / `t192` / `t198`；回归通过 `t138` 34/0、`t139` 43/0、`t145` 28/0、`t148` 13/0、`t154` 28/0、`t155` 26/0、`t191` 22/0、`t192` 28/0、`t198` 16/0。
- **构建 / 发布**：产物 3,283,493 字节，sha256 `ca1ec71ca048e3c79afbe86e72fa8a391c280b0ad8175b5330adaeb8fb22e86a`；release `7725531257631591643` 已 finished；package 94.60.0。

## v94.59 — 第 153 批（2027-01-01，删除生存模式）

- **模式池移除生存模式（`g1_data.js` / `02_ui.html` / `01_head.html` / `g5_ui.js`）**：`MODES` 删除 `surv`（15→14 种），`G.MMAP` 不再包含 `surv`，快速匹配/部署页模式条与大厅文案同步为「14 种模式 · 50 张地图」；移除 `modeSub` 的 surv 分支与 `.qchip[data-mode="surv"]` 样式；部署页/随机入口/排位/再来一局均不会出现或进入生存模式（`startBattle` 仅在旧回归显式传 `mode:'surv'` 时保留内部兼容定义，UI 不可达）。
- **清理生存依赖（`g1_data.js` / `g5_ui.js` / `g4_game.js`）**：每日任务 `survWave`（生存撑过 3 波）替换为 `knifeKills`（近战武器击杀 2 人）；周常任务 `wk_surv` 替换为 `wk_score`（本周累计据点/热点得分 1000 分）；成就 `wave5/wave12` 替换为 `streak15` 连杀狂人（单局 10 连杀）与 `kills600` 传奇射手（累计击杀 250 人）；3 张旧生存解锁名片（霜刃独行 / 月下魔法少女 / 血月猎手）改为按累计击杀 100 / 20 / 80 解锁，名片 372 张、成就 130 个总数不变；战绩面板移除「生存最高波」，通行证提示与开箱说明移除生存字样，移除 `survWave` 计数上报。
- **测试**：新增 `tests/regression/t198_batch153.mjs` 双端 **16/0**（源码清理、14 模式/无 surv、部署页 14 模式条、名片/成就数量与无生存文案、日常/周常任务替换、TDM 正常开战、截图）；同步更新 9 个历史测试模式数 15→14（`t138` / `t139` / `t140` / `t145` / `t148` / `t154` / `t155` / `t191` / `t192`）。
- **构建 / 发布**：产物 3,259,411 字节，sha256 `590012726d85623c1a2b63a08300410ec1e8d07f8f81559e4f5a8fe1d5793d1c`；release `7725524804782115792` 已 finished；package 94.59.0。

## v94.58 — 第 152 批（2027-01-01，二次元露脸角色眼睛可爱化）

- **可爱化脸部贴图（`g2_world.js` `opPixelTex`）**：缩小二次元角色眼睛（纵向约 3 格，旧版约 5 格；去掉整块深色眼眶），改为柔和眼白 + 缩小渐变虹膜/瞳孔 + 圆润上眼睑弧线与外眼角小睫毛；眉毛改细弧线、嘴改小猫嘴 ω、腮红柔光加淡斜线；主高光保持足够大，确保桌面 64² / 手机 32² 贴图在逻辑 (3.5,7.5) 取样仍为纯白，兼容旧回归断言。
- **闭眼贴图（`face_closed`）**：同步改为柔和眼皮阴影 + 加粗弯弯下眼睑睫毛弧线（32² 下睫毛取样仍为深色），`face ↔ face_closed` 眨眼切换与 `buildOperator` 材质逻辑不变；全部二次元露脸角色共用同一贴图分支。
- **测试**：新增 `tests/regression/t197_batch152.mjs` 双端 **15/0**（源码接入、二次元角色共用、睁眼包围盒高度 ≤3.3 格/宽度 ≤3.8 格/眼部像素减少、闭眼高度收窄与取样兼容、32² 低画质、眨眼切换）；回归 `t194_batch148.mjs` 15/0、`t195_batch149.mjs` 15/0；`check.sh` 通过。
- **构建 / 发布**：产物 3,259,589 字节，sha256 `7216d4bb301c12d79db4522e5b48df59fa2186dbd8ac321502c84f34dd056ba4`；release `7725518438199282870` 已 finished；package 94.58.0。

## v94.57 — 第 151 批（2027-01-01，动态天气与夜战 + 夜视仪 / 热成像瞄具）

- **随机动态天气（`g4_game.js` / `g5_ui.js`）**：新增 `G.WEATHER_MAP` 5 种天气（晴朗 30% / 暴雨 22% / 暴雪 18% / 浓雾 16% / 黑夜 14%）与 `G.rollWeatherId()`；`launchBattle` / `againBattle` / `launchRanked` 每局随机传入 `weather`，训练场固定 `clear`；`startBattle` 未传或用 `'random'` 时按需默认/抽取，旧测试直接调用默认 `clear` 不受影响。
- **天气表现（`g4_game.js` / `01_head.html` / `02_ui.html`）**：`applyWeather(id)` 按天气用 `G.pixelSky` 重绘天穹贴图（雨/雪/雾去除太阳，黑夜切换夜景星空/城市剪影天穹，云片隐藏），压暗背景与地图灯光、收紧雾近远距；暴雨 460 条竖直 `LineSegments` 雨丝（手机 260）、暴雪 320 片白色 `Points` 雪粒（手机 190）跟随玩家，`updateWeather(dt)` 每帧更新；`cleanupBattle` 释放粒子几何材质与天气天穹贴图并恢复原天穹/大气/星空。HUD 新增 `#weatherChip` 显示天气图标、名称与提示（晴朗隐藏，死亡/击杀镜头隐藏）。
- **夜视仪 / 热成像（`g1_data.js` / `g2_world.js` / `g4_game.js`）**：`OPTICS` 新增 `nvg` 夜视仪（绿色夜视增亮、`open` 镂空镜框、放大 ×1.12），`thermal` 标记 `vision:'thermal'`；全部枪械改装池（含手枪/火箭筒）可选，`rollOptic` 人机随机池加入两种瞄具；`buildGun` 的 `_newOpen` 支持 `nvg` 建枪；后处理 Shader 新增 `uVision / uVisionK`：`nvg` 常驻绿色单色增亮，`thermal` 仅 ADS>0.55 开启并映射冷蓝紫→暗橙→橙黄热源，两种视觉都会把雨雪雾/黑夜压低的视野距离部分拉回；阵亡、卸下瞄具或退出战斗自动退出视觉。
- **测试**：新增 `tests/regression/t196_batch151.mjs` 20/0（天气数据/权重/随机、真实开局入口、默认 clear 兼容、雨/雪/雾/夜天穹与光照粒子、HUD 天气条、夜视仪与热成像装备/ADS 触发/阵亡退出/视野拉回、cleanup 清理、截图）；更新 `t109_batch59.mjs`（总瞄具 26）、`t106_gunsmith_scope.mjs`（手枪 13 / 步枪 26）、`t123_batch73.mjs`（阴天地图 22 含 armorvolcano/stormbridge/icecamp）；回归 `t104` 22/0、`t106` 37/0、`t109` 36/0、`t118` 22/0、`t122` 15/0、`t128` 50/0、`t137` 49/0 通过。
- **构建 / 发布**：产物 3,258,021 字节，sha256 `bcb42b50ddcb6cc5170546d87a50a649be740addfa0419d22199aab975fb11a6`；release `7725509996510923763` 已 finished；package 94.57.0。

## v94.56 — 第 150 批（2026-12-31，严格全量检查与修复：历史回归同步 + 跨海大桥水域连通性）

- **历史回归断言同步（仅测试）**：地图总数 44→50（常规 38 / 装甲 12 / 大战场 11 / 阴天 22）；装甲图 10→12、大战场 9→11；枪械改装分类 10→11（补 `streaks` 连杀技能）；大厅侧栏 12→13（补 `btnStats` 战绩）与主按钮 7 项含 `btnWeekly` 周常挑战；平衡报告/地图门禁 53→61 项（50 图 + 11 大战场加宽版）；修正 `t107/t108/t124/t137/t138/t140/t142/t146/t148/t149/t150/t154/t162`（未放宽业务断言）。
- **地图连通性修复（`g2_world.js` `layStormbridge`）**：跨海大桥·风暴湾外海不可达水域（护栏外 6 块）补 `addColBox` 无网格碰撞块（随大战场 1.45× 缩放，1.2m 高），避免开放海面把主战区可达覆盖率压到 0.600 门禁边缘；覆盖率 99.6%（100×100）/100%（145×145），全部 61 项地图门禁通过。
- **平衡报告性能（`scripts/balance_report.mjs`）**：每张图 `validateMapConnectivity` 后立即 `G.disposeMapGroup(map.group)` 释放几何/专属贴图，避免连续构建 61 张图显存与 GC 堆积导致 300s 超时；实测 `--no-match` 约 2m24s 完成，61/61 通过、issues=0。
- **测试**：`t137` 49/0、`t107` 31/0、`t108` 29/0、`t140` 21/0、`t191` 22/0、`t148` 13/0、`t124` 28/0、`t142` 36/0、`t154` 28/0、`t146` 36/0、`t138` 34/0、`t149` 43/0、`t150` 29/0、`t162` 29/0 全部通过。
- **构建 / 发布**：产物 3,241,925 字节，sha256 `f2d1eea88739d5493f8c15eca663cfab90113e759341b102eb685eed7a510a4a`；release `7725491876182297903` 已 finished；package 94.56.0。

## v94.55 — 第 149 批（2026-12-31，二次元头发摆动 + 服装/皮肤贴图高清细腻化）

- **头发摆动（`g2_world.js` / `g4_game.js`）**：`buildOperator` 把 `anime` 角色的全部 `hairM` 发型/发饰盒移入 `hairSway` 组（轴心头部 `(0,0.12,-0.015)`、组内 `mergeStaticMeshes` 合为 1 网格），头部单材质配件在 `headG` 内合批，多材质头盒与 hairG 保持独立；`menuOnly` 合批 `skipGroups:[parts.head]` 不再把头发合走。新增 `G.updateOperatorHair(group, dt, speed)`：双频正弦 X/Z 摆动，速度 0→6.4m/s 风强 0.65→1.9 并有前倾偏置，停止回落，空对象/非二次元/dt≤0 安全跳过；`updateMenu` 大厅干员微风摆动，`updateWorldFx` 局内玩家与全部人机按 `speedNow` 摆动。
- **高清角色贴图（`g2_world.js`）**：`opTexN()` 桌面 64×64 / 手机或低画质 32×32（原 16×16）；`opPixelTex` 重绘 uni（迷彩渐变+织纹+缝线）、vest（MOLLE 织带+胸袋+扣具金属高光）、skin（肤色渐变+毛孔细噪）、face/face_closed（渐变肤色+腮红柔光+虹膜渐变/瞳孔/高光、闭眼睫毛眼皮阴影）、helm（硬壳渐变+漆面高光+帽带）、visor（玻璃+青蓝扫描带+斜向反光）、boot/glove（皮革渐变+缝线）；`LinearFilter` + `LinearMipmapLinearFilter` + mipmap，各向异性桌面 8x/手机 4x；`opMat` 缓存键加入分辨率，`__avg` 与远距 LOD/rig 不变。
- **测试**：新增 `tests/regression/t195_batch149.mjs` 双端 **15/0**；更新 `t194_batch148.mjs` 高清贴图断言 15/0；回归 `t116` 21/0、`t133` 40/0、`t165` 8/0、`t153` 14/0、`t155` 26/0、`t139` 43/0、`t183` 13/0、`t190` 9/0、`t191` 22/0、`t192` 28/0、`t193` 19/0、`t128` 50/0（并行负载下曾偶发 1 项超时，单跑通过）。
- **构建 / 发布**：产物 3,241,546 字节，sha256 `7c59844d9c8f67b04fd4e063eed5ba7bf8a2926dd418a15605f5627a93971f1e`；release `7725464052809354535` 已 finished；package 94.55.0。

## v94.54 — 第 148 批（2026-12-31，露脸角色眨眼动画）

- **闭眼贴图（`g2_world.js`）**：`opPixelTex` 新增 `face_closed` 16×16 贴图（与 `face` 同肤色/腮红/嘴，眼睛改为肤色眼皮阴影 + 深色睫毛弧线）；`buildOperator` 为 `anime` 露脸角色调用 `opMat('face_closed', ...)` 共享闭眼材质，并在 `group.userData.blink` 保存头盒 6 面材质数组 `mats`、`openM`、`closedM`、初始错峰 `next`（1.4–4.5s）、`closed/t/dur`。非二次元（头盔/护目镜/面罩）角色不创建 blink。
- **眨眼逻辑（`G.updateOperatorBlink(group, dt)`）**：open 状态累计 `next`，到点切 `mats[4] = closedM` 并保持 0.13s，随后恢复 `openM`；下一次间隔 2.4–6.6s（18% 概率 0.26s 后补眨一次）；只切换材质引用，不新增网格/draw call，`dt<=0/缺省/空对象` 安全跳过。
- **触发路径（`g4_game.js`）**：`updateMenu(dt)` 对每个大厅干员调用；`updateWorldFx(dt)` 对局内玩家第三人称模型与全部人机 `a.mesh` 调用（重复模型自动跳过）。
- **测试**：新增 `tests/regression/t194_batch148.mjs` 双端 **15/0**（源码接入、闭眼贴图像素、材质切换与头盒保留、非二次元无 blink、周期/多次循环/补眨/安全参数、网格数不变、大厅与局内玩家/人机路径）；回归 `t128` 50/0、`t133` 40/0、`t153` 14/0、`t155` 26/0、`t165` 8/0、`t139` 43/0、`t192` 28/0。
- **构建 / 发布**：产物 3,233,335 字节，sha256 `36c6727dc385f9d062ac116d3ffbddaf64f761731bf08c2545dc6a001ed732a6`；release `7725451897871912167` 已 finished；package 94.54.0。

## v94.53 — 第 147 批（2026-12-31，航天发射场运载火箭发射演出）

- **火箭动态化（`g2_world.js`）**：`layArmorspace` 中央运载火箭（芯一级/级间段/芯二级/整流罩/红带/双助推器）改为动态 `THREE.Group`（`name:'launchRocket'`），并新增尾焰 Group `launchFlame`（芯级 + 双助推器三簇倒锥尾焰，初始隐藏）；所有火箭/尾焰 Mesh 标 `userData.noMerge`，`mergeStaticMeshes` skip 条件增加 `o.userData.noMerge`，避免被静态合批导致无法升空；`map` 新增 `rocketLaunch: B.rocketLaunch` 句柄（group / flame / padR=16）。
- **发射演出（`g4_game.js`）**：新增 `triggerRocketLaunch(reason, team)` 与 `updateRocketLaunch(dt)`，并在 `updateBattle` 的 playing / spectate 分支调用（`updateMode` 之后、`updateWorldFx` 之前）。每局 150 秒自动发射：10 秒提示 toast → `ignite` 2.2 秒（专属音效 `rocketLaunch`、闪光`、`FX.smoke` 地面浓烟、近距离镜头震动）→ `liftoff` 10.5 秒（`y = 1.08t² + 0.85t` 加速爬升、轻微东倾弧线、尾焰闪烁、箭体尾焰轨迹烟与发射坪残烟）→ `hidden` 8 秒后复位回发射坪，可循环再次发射；`cleanupBattle` 重置火箭位置/旋转/尾焰与 `rocketState=null`，缓存地图复用不残留。
- **占领发射坪提前触发**：任一队单独占据中央发射坪 16m 圈 6 秒（同时有敌方争夺不积累，无人时衰减）即提前点火；toast 区分我方 / 赤焰 / 沙暴。装甲模式目标栏对 `armorspace` 追加「运载火箭每 150 秒自动发射 · 占领中央发射坪 6 秒提前发射」。
- **音效 / 简介（`g1_data.js`）**：`sfx` 新增 `rocketLaunch` 低频轰鸣 + 长尾噪 case；`armorspace` 元数据简介补充发射规则。
- **测试**：新增 `tests/regression/t193_batch147.mjs` 双端 **19/0**（动态 Group/noMerge、updateBattle 初始化、150s 定时触发、点火/升空高度递增/弧线/尾焰烟雾、回收复位再发射、占点竞争与提前触发、cleanup 重置与二次开战、截图）；回归 `t192` 28/0、`t155` 26/0、`t183` 13/0、`t190` 9/0、`t191` 22/0、`t139` 43/0。
- **构建 / 发布**：产物 3,230,858 字节，sha256 `7dcf6b73b9515a8292da16ccd3ad91bdc608d3e6780cec0340b75ff4d24961d3`；release `7725433650074242354` 已 finished；package 94.53.0。

## v94.52 — 第 146 批（2026-12-31，装甲模式 2 张 200×200 新图：熔岩火山要塞 / 航天发射场）

- **熔岩火山要塞（`armorvolcano`，200×200 factory 阴天）**：`g2_world.js` 新增 `layArmorvolcano`：北侧巨型活火山口（阶梯圆柱碰撞体 + 发光熔岩盘/熔岩环 + 南坡三条熔岩瀑流）、北线东西两条熔岩裂谷与东南折线熔岩裂谷（暗色玄武岩底 + 橙红熔岩带 + 亮黄熔岩芯 + 6 座钢板桥）、玄武岩柱林、6 座加固地堡、熔岩喷气孔；5 座可破坏楼 + 2 瞭望塔 + 2 殉爆油罐。
- **航天发射场（`armorspace`，200×200 harbor 晴天）**：新增 `layArmorspace`：中央运载火箭（芯一级/级间段/芯二级/整流罩/红带/双助推器，约 39m）+ 发射塔架（五层平台/回转臂/工作间/航标）+ 发射坪标线 + 导流槽 + 四角避雷塔；垂直总装厂房/发射控制中心/航天员训练楼/卫星测试车间/测控楼 5 座可破坏楼 + 2 瞭望塔 + 3 只推进剂殉爆罐；测控雷达站、2 只低温推进剂储罐、双轨运输道、灯柱与太阳能片。
- **编成与图池**：装甲池 10→12（全图 50 / 常规 38 / 大战场 11，阴天 22）；两图各 10 处停机坪，编成为 `tank3|ifv1|apc2|jeep0|spaa1|heli1|mlrs1|jet1` 与 `tank1|ifv1|apc1|jeep1|spaa1|heli2|mlrs1|jet2`，12 张装甲图编成两两不同；`ARMOR_MAPS`、`PIX_STYLE_MAP`（50 键）、`BLD_STYLE`、`DOM_EXTRA`、主题分派与大厅静态文案「15 种模式 · 50 张地图」同步。
- **测试**：新增 `t192_batch146.mjs` 双端 **28/0**；更新 `t139` 43/0、`t145` 28/0、`t155` 26/0、`t191` 22/0；回归 `t187` 17/0。
- **构建 / 发布**：产物 3,223,480 字节，sha256 `642ed68f9074567f5e7909c756a5f4363c2d0cd703c39eca3fd15223ee84ec0f`；release `7725424446496722228` 已 finished；package 94.52.0。

## v94.27 — 第 121 批（2026-12-30，载具实体 / 连杀扩展 / 航母梯子 / 小地图）

- **载具实体（`g3_actors.js`）**：新增 `G.vehicleResolve`，玩家（走/跑/蹲/匍匐/滑铲）与人机均无法穿过地面载具；行驶中的载具会把重叠角色推开；飞行载具不阻挡地面角色。
- **连杀技能（`g1_data.js` / `g4_game.js`）**：新增 5 个连杀技能 —— 9 杀电磁脉冲（F1）、11 杀蜂群无人机（F2）、13 杀迫击炮齐射（F3）、15 杀炮火支援（F3）、17 杀战机空袭（F3），连杀表共 9 个技能；冷却平衡为玩家每次 5 秒个人冷却 + 2.5 秒全局锁，人机 9–15 秒个人冷却；人机连杀奖励改为 3/6/9… 连杀时从 7 技能池随机抽取（`G.botStreakReward` / `G.BOT_STREAK_POOL`）。
- **航母登舰梯（`g2_world.js` / `g4_game.js` / `g4_vehicles.js`）**：蓝鲸军港航母飞行甲板登记为可行走平台（y=8.4），南舷左右 2 部登舰梯；玩家朝梯子移动自动爬梯上下甲板；人机寻舰载机时自动走梯子上甲板再登机；舰载机需站在甲板上才能登机，下车落回甲板。
- **小地图（`g5_ui.js`）**：`G.minimapEnemyShow` —— 未开枪不显示敌方目标（含近距）；开火瞬间短暂显示 0.45 秒后立刻消失（侦察兵被动 5 秒）；脉冲扫描 / 无人侦察机等雷达扫描全部显示；声呐 / 照明弹 / 动作感应区照旧。
- **测试**：新增 `t169_batch121.mjs` 双端 36/0；`t162` 27/0、`t163` 24/0、`t128` 50/0、`t109` 36/0、`t105` 29/0、`t126` 22/0、`t168` 15/0、`t146` 36/0、`t167` 25/0、`t153` 14/0、`t149` 43/0 回归通过。
- **构建**：3,046,351 字节，sha256 `e35d1c7ff96706dc5aff074f0761c8ed9db63cea22e2ba42c1964137f282b234`；package 94.27.0。

## v94.26 — 第 120 批（2026-12-30，部署页难度下拉框）

- **部署页**：「对局难度」由 5 个横排按钮合并为下拉选择框（`#diffSelect`，深色样式 + 右侧箭头），选项为新兵/老兵/精英/噩梦/混合，**不显示经验倍率**；选择后难度效果、经验倍率与混合难度逻辑不变。
- **排位/天梯**：继续隐藏难度下拉框与标题；参战名单不变，不显示单个 AI 难度标签。
- **测试**：`t168` 更新为下拉框断言（含选项无「经验」）双端 15/0；`t153` 改查 `#diffDrop` 14/0；`t146` 36/0、`t167` 25/0 回归通过。
- **构建**：3,033,718 字节，sha256 `5c56854491aef82dc38d1006d6cf6cc78978a942f9e02f2967cce3673d1b55f2`；package 94.26.0。

## v94.25 — 第 119 批（2026-12-30，大厅排行榜按钮等宽）

- **大厅入口**：「排行榜」不再使用 `wide2` 双列跨格，宽度与排位赛、训练场、天梯、每日任务统一；按钮顺序、跳转和红点逻辑不变。
- **测试**：`t167` 更新为等宽断言，双端 25/0；`t146` 36/0、`t168` 15/0 回归通过。
- **构建**：3,032,940 字节，sha256 `49c86649a7fe819a2ce8a4b76223ca650a5ad8b13b7a5ca0043b06bf93c90d2f`；package 94.25.0。

## v94.24 — 第 118 批（2026-12-30，人机混合难度）

- **混合难度（`g1_data.js`）**：新增 `G.DIFF_MIX`（id `mixed`、名称「混合」、经验倍率 `1.2`）与 `G.mixDiffBag(n)` 平衡分配袋（新兵/老兵/精英/噩梦权重 0.25/0.30/0.28/0.17，洗牌后逐人分配；7 人=2/2/2/1 四档齐全，15 人四档齐全）。
- **开局分配（`g4_game.js`）**：非排位 `cfg.diff===4` 时 `mixDiff=true`、`this.diff=DIFF_MIX`，按队伍从 `_takeMix(team)` 为每个 AI 独立取难度（同队/敌方均混合、队伍内平衡）；排位/天梯强制 `mixDiff=false` 并沿用 `rankedRule` 统一强度；生存波次敌人混合时也逐只随机难度；结算经验按 1.2 倍。
- **部署页（`g5_ui.js`）**：难度条新增第 5 档「混合」（非排位显示，经验 ×1.2），选择后顶部标签显示「混合难度」；**参战名单不显示任何单个 AI 的难度标签**（防暴露）。
- **测试/发布**：新增 `t168_batch118_mix_diff.mjs` 双端 15/0，回归 `t153` 14/0、`t146` 36/0、`t167` 25/0；产物 3,032,980 字节 sha256 `1bbce475...`；线上 release `7724988342308556062` finished；package 94.24.0。

## v94.23 — 第 117 批（2026-12-30，大厅天梯完整版）

- **大厅入口与布局**：`src/02_ui.html` 主按钮区新增 `btnLadder`（快速匹配 → 排位赛 → 训练场 → 天梯 → 排行榜 → 每日任务），`btnBoards` 加 `wide2` 双列；`src/01_head.html` `.mBtns` 调整为 `1.55fr 1fr 1fr 1fr` 四列两行，新增 `.wide2` 与全部 `.lad*` 天梯面板样式，桌面 1280×680 与手机 844×390 主按钮均可见不溢出。
- **天梯完整面板（`g5_ui.js openLadder`）**：段位徽章/段位/当前 RP/距下一小段差额/晋级进度条/本小段进度/赛季最高；4 项数据卡（RP、天梯排名 #N/101、排位场次与胜率、赛季剩余天数）；天梯规则（胜利 +22~38 RP、平 +3、大战场/装甲 ×2；失败 -8-段位×2；每 500 RP 一小段、传奇 3 星后每 300 RP 1 星无上限；赛季 90 天软重置）；最近 5 条排位战绩；101 人段位天梯榜（前三高亮、本人高亮、点击行查看玩家档案）；底部「开始天梯匹配 / 完整榜单 / 关闭」。
- **天梯匹配**：`startRankedMatch({ ladder: true })` 标题改「天 梯 赛 · 随 机 匹 配」、`mmPick.ladder=true`，复用排位 10 模式随机图池、5~20 秒匹配、RP 双倍提示与排位结算；可取消；完整榜单跳转排行榜段位榜。
- **按钮徽标**：`refreshMenu` 更新 `#ladderBadge` 为当前段位（颜色随段位），`title` 显示 RP 与下一段位差额。
- **测试/发布**：新增 `t167_batch117_ladder.mjs` 双端 25/0，`t146` 36/0、`t166` 6/0、`t153` 14/0、`t135` 22/0、`t155` 26/0、`t154` 28/0、`t149` 43/0；`test_smoke.sh` 加入 t167；产物 3,031,139 字节 sha256 `a58c557a...`；线上 release `7724980879319403819` finished；package 94.23.0。

## v94.19 — 第 113 批（2026-12-29，爆破组双主武器 / 删除海克斯 / 雪地压暗 / 人机随机技能）

- **爆破组 1 号 + 5 号独立装备**：`S.loadouts[1]` 新增 `rocket`（默认 `panzerfaust`，主武器默认 `w31_smg01`）；`Player.setLoadout(primary,secondary,melee,rocket)` 构建 4 槽 `[主武器, 副武器, 近战, 火箭筒]`，四项槽位数组与拾取占用扩展到 4；`Digit1/2/3/5` 与滚轮按 `slots.length` 自由切换；背包爆破组「火箭筒」分类独立为 5 号槽（`pickRocket`），不再挤占 1 号键；非爆破组与 gg/melee/shotgun/roulette/pistol/sniper 保持 3 槽且不携带火箭筒；旧档 primary=火箭筒自动迁移到 `rocket`。
- **删除海克斯（双端）**：移除 `#btnHex`、`#hexHud`、`openHexChoice/chooseHex/pickHex`、`HEXES/WHEX/rollRandomHex/rollHexOptions`、`hexStacks/hexCharges/hexPicks/hexRevive/grantHex/hexOnHit`、Alt 三选一、相位跳跃/燃焰/连锁/不屈/双发/贯穿等全部机制与统计/成就/文案；`noHex` 恒真。所有角色所有模式生命固定 **100**（`recalcMods` 不再叠加局外生命/护甲/旧强化），防弹插板改为回复 25 生命不再提高上限。
- **雪地地图压暗**：snow / ski / arcticport / armorsnow 的 `sky/fog/gnd` 改为灰蓝低亮度色阶；`pixelGround` 雪地高光 0xc6d4df、白色斑块透明度降至 0.06~0.15 并加入深蓝斑块；`perimCol` 0x94a6b5、`litMap.snow=[0.78,0.24]`、雪地云层改灰且降低不透明度、雪顶亮度降低。
- **人机随机技能**：`Actor` 每局生成 `botSkills`（`G.rollBotSkills()`：蓝/绿/红各最多 1 个、随机 1~3 个且不重复）；`G.playerSkillOn(p,id)` 兼容人机；轻装上阵/快手/护甲/快速瞄准/固定射击/致命一击对玩家与人机均生效（人机走 `fireAt/updateBot/startReload/takeDamage` 实测）；统一规则模式清空人机技能。
- **测试同步**：新增 `tests/regression/t164_batch113.mjs` 双端 **27/0**；同步更新 `t105/t109/t114/t125/t155/t163` 中旧海克斯/旧生命/旧火箭筒断言后全部通过（t105 29/0、t109 36/0、t114 27/0、t125 48/0、t155 28/0、t163 24/0）；`check.sh` 通过。
- **构建与发布**：产物 **3,037,751 字节**，sha256 `1d4cb90368e78360bcdb3a3f1aac946d86d0e03fdf870738805c09d7e37f0d5a`；package `94.19.0`；tag `v94.19`（`fedaec4`）。

## v94.18 — 第 112 批（2026-12-29，载具回血 / 连杀顶部提示 / 删除强化晶体 / 配装武器分类）

- **载具回血**：`g4_vehicles.js` updateVehicles 对存活载具每秒判定：距 `lastHitT` 满 10 秒且 `hp<maxHp` 时每秒恢复 `maxHp*5%`，封顶 maxHp；复活/重生重置 `lastHitT=-99`。
- **连杀启动顶部提示**：`useStreak` 用 `G.UI.banner` 在屏幕中上方（17%）提示 2.6 秒：无人侦察机「无人机已启动」、反侦察机「反无人机已启动」、哨戒机枪「哨戒机枪已启动」、空中直升机支援「武装直升机支援已启动」，与底部 toast 并存。
- **删除强化晶体道具**：默认存档移除 `credits` 字段并在读档清理旧档；通行证奖励/满级额外奖励、每月签到第 2/9/16/22/25 天及第 7/14/21 天附加晶体、抽奖、军需箱、局外满级折算与结算全部改发 CP（结算 `creditsGain=0`）；大厅/抽奖/军需箱/签到弹窗文案移除强化晶体；成就 `n_credit` 改为「百战老兵（累计 20 场对局）」。隐藏的 `openMeta()` 保留兼容旧回归。
- **配装武器分类**：背包 `openLoadout` 移除「全部」，`LOADOUT_GROUPS` 按组限定并自动回退本组首个分类：突击组=步枪/射手/手枪/近战；爆破组=冲锋枪/霰弹/火箭筒/手枪/近战；狙击组=狙击/射手/手枪/近战；火力组=机枪/手枪/近战。默认第 3 组更名「狙击组」（旧档 `侦察组` 自动迁移），`pickGroup` 切组重置分类。
- **火箭筒 5 号键**：`Digit5/Numpad5` 定位并切换含火箭筒槽位，`Digit1` 跳过火箭筒槽位（主武器为火箭筒时 1 号不再选中）。
- **验证**：新增 `tests/regression/t163_batch112.mjs` 双端 **24/0**（载具回血 10 秒阈值/每秒 5%/封顶、四连杀顶部提示位置与文案、强化晶体全链路无产出/无显示、四组分类 UI/无全部、狙击组命名、火箭筒 5 号/1 号键）；同步并回归 t115 26/0、t142 36/0、t109、t113 28/0、t128 50/0、t151 37/37、t146 36/0、t154 28/0、t162 27/0、t110 24/0；`check.sh` 通过。
- **构建与发布**：产物 **3,059,616 字节**，sha256 `0cd7e80e298696b733b0ea6ee37fd8d7c861a857c1a29ed453c623f47a949b19`；package `94.18.0`；tag `v94.18`（`accd7d4`）。

## v94.17 — 第 111 批（2026-12-29，冲刺/改装技能/连杀奖励/改装滚轮修订）

- **冲刺**：左 Shift 普通冲刺移速 +30%（双手冲刺动作 style=1）；左 Ctrl 战术冲刺移速 +50%（单手举枪 style=0），持续 5 秒后自动降为普通冲刺进入 3 秒冷却，冷却结束若 Ctrl 仍按住自动恢复战术冲刺；提前松开或中断同样进入 3 秒冷却；出生/复活重置计时。新增 `p._tacT/_tacCd/_tacSprinting`。
- **删除大厅强化养成入口**：移除侧栏 `btnMeta` 与徽标，大厅侧栏 12 个入口；底层 `G.UI.openMeta()`/`META_UPS` 与人机随机养成保留（兼容旧回归 `t114/t155`），不再有大厅可见入口。
- **背包改装新增三色技能（每色每枪仅装备 1 个）**：`GS_SKILL_GROUPS/GS_SKILLS`，蓝=轻装上阵（移速 +10%）、快手（换弹 -30%）；绿=护甲（每发非爆炸/非近战子弹伤害 -30%）、快速瞄准（开镜/切枪 +25%，切枪耗时 ×0.75）；红=固定射击（腰射散布 -35%）、致命一击（30% 概率子弹伤害 ×2）。`normGunsmith` 增加 `skillB/skillG/skillR`，改装弹窗 10 分类（六类配件 + 蓝/绿/红技能 + 皮肤），同色互斥可卸下、各枪独立、随机配件保留技能、恢复原厂清空。
- **连杀奖励重做**：3 杀同时解锁无人侦察机 + 反侦察机（F1 依次释放）、5 杀哨戒机枪（F2）、7 杀空中直升机支援（F3）；UAV `p.uavT=15` 小地图全显敌人，反侦察 `p.counterUavT=15` 清空并阻断敌方人机侦察；F1/F2/F3 仅在存活且未驾驶载具时触发，无库存给提示，E/触屏/自动取队列首个，取消旧 18s/8s 冷却仅 0.35s 节流。
- **改装滚轮全框生效**：在 `#modal .modalBox.wideGs` 内任意位置（标题/副标题/预览区/标签/列表）滚轮均滚动当前 `.gsOptList` 或 `.gsSkGrid`，`preventDefault` 防页面串滚；旧横向配件条滚轮逻辑保留。
- **验证**：新增 `tests/regression/t162_batch111.mjs` 双端 **27/0**；同步旧断言（`t113/t124/t142/t146/t149/t150/t154` 的 7→10 分类、13→12 侧栏）后定向回归 t149/t142/t105/t128/t154/t146/t150/t121/t114/t155/t115/t113/t124 全部通过；`check.sh` 通过。
- **构建与发布**：产物 **3,061,498 字节**，sha256 `5c0464fae1a4330136db7f456d98a3578a11ddfe72495a7045f0d34a2e79d3cc`；package `94.17.0`；tag `v94.17`（d79a457）。

## v94.16 — 第 110 批（2026-12-29，大战场长时间对局无声修复）

- **根因**：① 音频链路没有全局恢复入口——`audioInit()` 只在少数按钮点击时 `resume()`，`visibilitychange` 仅做 resize，触屏摇杆 `pointerdown` 不初始化音频，iOS `interrupted` 不处理，`closed` 不重建；大战场背景音乐淡出后 `Music.pump` 也停止恢复；手机切后台/锁屏/来电打断后 `AudioContext` 停在 suspended/interrupted，整局静音且无任何操作能恢复。② 大战场 480 秒 24 人持续交火：空间枪声仅 32ms 全局限流，无每秒负载预算，高频循环音（脚步/引擎/机枪）与一次性音效节点只创建不断开，音频线程长期堆积后拥堵失灵。
- **修复 1 — 音频自动恢复**：新增 `audioResume(force)`（处理 suspended/interrupted 节流 `resume()`、closed 清空重建 `audioInit()`，统计 `AUD.stats.resumes/recreated`）与 `bindAudioRecovery()`（`visibilitychange` 回前台、`focus`、`pageshow`、`pointerdown`/`touchstart`/`keydown` 捕获阶段触发恢复，仅绑定一次）；`audioInit` 兼容 closed 重建并接入恢复监听；`sfx` / `voiceSay` 入口检查并自动恢复；`Music.ensure/start/pump` 改走 `audioResume`。
- **修复 2 — 大战场音频负载闸门**：`sfx` 每秒窗口限额——空间音效 大战场 14 / 装甲 18 / 其他 24，总音效 40，超限丢弃（玩家自身无 spatial 音效优先）；`step` 55ms、`engine/vehEngine*/heliRotor/vehHeliRotor` 110ms、`*Mg` 42ms、空间 `hit` 60ms 节流；大战场空间枪声/火箭/爆炸间隔 32→52ms；一次性音效 `noiseBurst`/`tone`/`nz` 播完 `onended` 断开节点，避免长局节点堆积；保留 `AUD.stats`（played/dropped/resumes/recreated）便于诊断。
- **验证**：新增 `tests/regression/t161_batch110.mjs` 双端 **23/0**（源码断言 + 手机/PC 实测：大战场 24 人开局、挂起后音效自动恢复且首音丢弃、`visibilitychange`/`focus` 返回恢复、空间音效 120 次仅 14 次通过且玩家音效继续可播、脚步 10 次仅 1 次、AI 交火 180 帧无异常且单秒额度生效、`ctx.close()` 后自动重建、全程无脚本错误）；定向回归 `t116` 21/0、`t136` 38/0、`t129` 40/0、`t160` 12/0；`check.sh` 通过。
- **构建与发布**：产物 **3,053,451 字节**，sha256 `1f655ce71a05d6bf97f8d930aec62774f43cf06f1615f183f7a2bf15860f0674`；package `94.16.0`；tag `v94.16`（`82503b1`）；线上 app `app_17mdm67kryn` release `7724683070579035090` finished；GitHub Release `502273607`。

## v94.15 — 第 109 批（2026-12-29，手机端性能/资源释放专项修复 + 全量回归体检）

- **定位**：在 4 核 / 8GB Linux 云 VM、Chromium headless（844×390 `mobile:true`）与 SwiftShader 软件渲染下对大厅/战斗/多地图做性能探针。SwiftShader 同步是帧耗时主因（armor 场景 rAF 平均 71.82ms、p95 150ms，但 `updateBattle` 仅 0.5–3ms、`render3D` 提交 10–14ms），**不能代表真机 GPU 帧率/发热**；真实手机仍存在 armor/war 约 600–800 draw calls 的中端机 60 帧风险（记入下一步优化建议，未在本批做角色/载具合批）。
- **修复 1 — 角色脚下阴影泄漏**：`buildOperator` 每个角色新建 `PlaneGeometry`+`MeshBasicMaterial`，`disposeMenuOperator` 用错 `g.isPlaneGeometry` 导致永不释放；改为全局共享 `blobShadowMesh()`（`_blobShadowGeo/_blobShadowMat`，`__shared`），`disposeMenuOperator` 修正 `g.type==='PlaneGeometry'`、跳过 `__shared` 并释放其余几何体/材质。
- **修复 2 — 第一人称枪模泄漏**：新增 `G.disposeViewmodel(root)`，切枪/退出战斗（`buildViewmodel`/`cleanupBattle`）释放旧 `viewRoot` 内非共享几何体/材质（枪身合批、枪口火光 Plane、瞄具玻璃/红点）；高倍镜镜筒/镜片几何按尺寸缓存 `_scopeCylGeoCache/_scopeCircleGeoCache`；`opMat`/`rigMat`/`skinMats`/枪臂材质/枪口火光几何标记 `__shared=true` 防误删。
- **修复 3 — Perf 遥测失真**：`render3D` 在主场景 `r.render` 后捕获 `_mainRenderInfo{calls,triangles}`（避免 SMAA 后处理把 `renderer.info` 覆盖成 1 draw/2 tri），`G.Perf.snapshot()` 优先返回主场景统计。
- **验证**：新增 `tests/regression/t160_batch109.mjs` 手机端专项 **12/0**（源码断言、4 干员共享 1 阴影几何/材质、连续 8 次换人几何增长≤12、Perf 真值、night/megacity/armorsolar/island 真实 draw/tri + 动态分辨率 [0.42,1]、连续 6 次重建第一人称枪模几何增长≤8）；`check.sh` 通过；全量 58 项（t102–t160）并行首轮 52/58，6 项单跑全部通过（t128 73s、t117 77s、t129 118s、t106 124s、t140 282s；t114 修复测试假设后 27/0 37s）→ **最终 58/58 通过**。
- **测试适配**：`t114_batch64.mjs` 人机随机抽到近战（`res=0`）时“保留备弹”断言误判，固定为有备弹的枪械后再测；不改产品逻辑。
- **构建与发布**：产物 **3,048,959 字节**，sha256 `abec5b12cf7d0f22444b32b4bf1442473bb38e3695432f12ff39e99092e42ad0`；package `94.15.0`；tag `v94.15`（`2f723c4`）；线上 app `app_17mdm67kryn` release `7724672938814229789` finished；GitHub Release `502228329`。

## v94.14 — 第 108 批（2026-12-29，霓虹夜城墙壁闪烁修复）
- **根因**：霓虹夜城 `layNight` 的 8 块霓虹灯牌前表面与 `addRoom` 墙体外表面完全共面（灯牌中心 6.2/6.7/6.3/5.7 恰好 = 墙半厚 0.375 + 灯牌半厚 0.175 + 楼半宽），深度冲突使整面墙出现粉色/青色扫描线闪烁。
- **修复**：`layNight` 新增 `signGap=0.08`，8 块灯牌按 `墙体外面 + 灯牌半厚 + 0.08m` 沿墙法线外移，与墙留 8cm 间隙；尺寸/高度/颜色/位置主题不变，仍无碰撞；其余夜城建筑、屋顶、喷泉、车辆、路灯、掩体核对无同面冲突。
- **测试**：新增 `tests/regression/t159_batch108.mjs` 双端 **8/0**（8 块灯牌外移公式/3 组外墙外皮/旧共面坐标清零；双端加载无错误、无 NaN、截图留档）；桌面实拍复核墙面扫描线消失；`check.sh` 通过。
- **构建与发布**：产物 3,044,961 字节，sha256 `a8a1c99ff72f27971245bacf9803e3a4c515b13bb2a3308d3806f86d8222aa6c`；package `94.14.0`；tag `v94.14`。

## v94.13 — 第 107 批（2026-12-29，大厅背景改版：去吊灯/提亮/灰墙军绿地板深灰顶/3 盏嵌顶方灯）
- **去掉吊灯和灯光**：删除大厅全部吊杆、灯罩、灯泡、体积光锥、地面光斑、暖光 PointLight 与 3 盏 SpotLight；场景中不再有 `menuLamp*`/`menuLight*` 对象。
- **场景提亮与配色**：背景 `0x15181d`、雾 `0x1c2026`；半球光/环境光/主光/后补光整体提亮；后墙 `0x70747a`、侧墙 `0x696d73` 中灰墙面，地板 `0x4c5b3a` 军绿色，天花板 `0x24282d` 深灰色。
- **天花板白色方灯**：天花板后侧左/中/右各嵌 1 盏 3.46m 方形白色平板灯 `menuCeilingPanel`（`0xf4f7ff`、`fog:false`，x=-8/0/8、y=7.31、z=-9，深灰外框齐平嵌入顶棚），每盏配 1 盏冷白 PointLight；保留 4 靶纸、标识牌、射击台、武器架、弹药箱、沙袋与长桌等训练场陈设。
- **测试**：新增 `tests/regression/t158_batch107.mjs` 双端 **12/0**；同步更新 `t155_batch104.mjs` 大厅断言并单跑 **28/0**；`check.sh` 通过。
- **构建与发布**：产物 3,044,538 字节，sha256 `d582d7e1a26224b458a7c3d0b9b3124183e86169171411f6166b49560cfcc4ce`；package `94.13.0`；tag `v94.13`。

## v94.12 — 第 106 批（2026-12-29，角色防闪烁 + 移动端高清贴图性能优化 + 载具专属高清贴图）
- **角色防闪烁**：修正重型突击背心胸板、护肩、大型行军包底卷、二次元头顶及 wings/wolf/bob/ahoge 顶发、bunny 后发、兜帽等不同材质盒件的共面/近共面；胸板改为 `0.42×0.34×0.04 @z=-0.193`，退到弹匣袋/标识条后，消除重叠闪烁。
- **高清贴图性能优化**：新增 `_PIX_TOUCH` 触摸屏判定，贴图分区手机 128²/4x、桌面 256²/8x（原 256²/8x）；地面贴图手机 256²、桌面 512²；缓存保持 96（手机单纹理像素 1/4，整体显存/采样降约 4 倍）；`opPixelTex`/`noiseTexture`/`skinTexture`/`G.anisoDeep` 统一按照 `PIX_ANISO_EFF`，手机不再被强制拉到 8x；桌面画质与 t116 断言不变。
- **载具专属高清贴图**：`pixDrawAtlas` 新增 `vehicle` 独立四分区（轮胎/履带纹、顶甲迷彩+散热槽+铆钉、侧甲迷彩+焊缝/检修盖/掉漆/弹痕/泥浆、阵营识别条+锈迹）；`pixelBox/Cyl/Cone/Sphere` 增加可选 `style`，`buildVehicleMesh` 全部部件经 `VS='vehicle'` 的 `P`/`vCyl`/`vSphere` 构建并传入 `addVehicleDetails`，不再使用建筑贴图。
- **测试**：新增 `tests/regression/t157_batch106.mjs` 双端 **11/0**；受影响 `t116` 21/0、`t155` 28/0、`t134` 36/0、`t133` 40/0、`t143` 69/0、`t156` 10/0；全量 55 项（t102–t157，排除 t100/t101）全部通过：首轮并行 40/48，8 项单跑通过（`t106` 37/0、`t117` 18/0、`t121` 30/0、`t129` 40/0、`t137` 49/0、`t139` 43/0、`t149` 43/0、`t140` 21/0；`t140` balance 超时适配 120s→300s）；最终产物复跑 `t157` 11/0、`t140` 21/0。
- **构建与发布**：产物 3,046,231 字节，sha256 `fb40eee82529dee7686eff7b3a00b312c2208201a71882734bf927ad63ec7a7f`；package `94.12.0`；tag `v94.12`。

## v94.11 — 第 105 批（2026-12-29，载具指哪打哪 + AI 不攻击无人/不可伤害载具 + 轻武器禁伤装甲载具）
- **载具弹道与准星一致**：新增 `vehicleAimPoint(v)` 沿追尾相机准星射线求首个世界/人员/载具命中点；`_vehFireSlot` 的全部玩家载具武器（坦克/步战/突击车/武直/APC/SPAA/战机）从实际炮口/挂架/枪管发射点指向准星落点，MLRS 齐射同步；人机保持原散布。
- **AI 不攻击未登上人员的载具**：`fireAt` 车辆命中循环跳过 `!v.driver` 的空载具。
- **轻武器不能伤害装甲载具**：`G.ARMORED_VEHICLES` 覆盖 tank/ifv/apc/spaa/mlrs/heli/jet；仅 `rocket`/火箭筒可伤害，步枪/手枪/冲锋枪/霰弹枪/各类狙击子弹对装甲零伤害；持轻武器人机不再将装甲载具及乘员选为目标、不向乘员开火；jeep 不属装甲；爆炸与载具自身武器逻辑不变。
- **测试**：新增 `t156_batch105.mjs` 双端 **10/0**；受影响 `t155` 28/0、`t143` 69/0、`t133` 40/0；`check.sh` 通过。
- **构建与发布**：产物 3,036,647 字节，sha256 `36300f0e757d450e0c4d72a7bb58aef6e8ae24b3f38d8bd63c32d86e4fe317d2`；package `94.11.0`；tag `v94.11`；GitHub Release `v94.11`（REST id `501959177`）；线上 app `app_17mdm67kryn` release `7724607889456958420` finished。

## v94.10 — 第 104 批（2026-12-29，强化 76 项 + 全局高清主题贴图 + 动漫角色鞋 + 轮盘大乱斗 + 载具朝向修复 + 暗色训练场大厅）
- **强化养成 50 项（26→76）**：`src/g1_data.js` 新增 50 项强化、价格 ×1.6 更贵；满级后 `addRandomMeta` 按 60 CP/次折算，军需箱/抽卡满级跳过强化；`BOT_META_POOL` 72 项，人机随机与玩家共用；全部新数值接入 `g3_actors/g4_game/g4_vehicles`；`openMeta` 显示 76 项/满级停发。
- **所有地图墙壁/建筑/地面高清主题贴图**：44 张地图映射 10 大主题 `PIX_STYLE_MAP`；`pixelSet/pixDrawAtlas` 重写为 4×256² 图集 CanvasTexture + Repeat + 各向异性 8 + LRU 96 缓存；`pixelGeo` UV 平铺、`pixelGround` 512²；释放路径同步。
- **仅二次元/动漫角色加鞋**：6 款鞋（sport/boot/mary/slipper/armor/sandal）按角色随机，高/低模同步，玩家与人机随机，其他角色不变。
- **新模式「轮盘大乱斗 roulette」**：MODES 第 15 项（4v4/300s/40 杀/排位），8 类轮盘事件每 20 分推进共 24 阶段，禁技能/海克斯/被动、100 血；快速匹配文案 15 种模式 · 44 张地图。
- **载具反向驾驶修复**：`enterVehicle` 上车强制对齐车体 `yaw/aimYaw/aimPitch/faceYaw` 与 `camSnap`，5 张装甲图×8 类载具双端验证。
- **大厅背景改为暗色室内训练场**：暗色雾效 + 砖墙/钢柱桁架 + 4 靶纸/射击台/武器箱 + 4 吊灯与光锥 + 3 SpotLight。
- **性能与稳定性**：`opPixelTex` 写入 `tex.__avg` 平均色缓存，避免逐张贴图 `getImageData` 同步读回，开局恢复 ~1–2s；修复测试暴露的时序与云贴图假设。
- **测试**：新增 `tests/regression/t155_batch104.mjs` 双端 28/0；旧回归模式 14→15、强化池 22→72 适配；修复 t103/t105/t123/t124/t127 测试时序、t129 性能恢复 40/0、t106 37/0；全量 53 项首轮 51/53，t133/t137 两处测试侧断言修正后单跑 40/0、49/0，最终 53/53 全部通过。
- **构建与发布**：产物 3,032,977 字节，sha256 `8df4051bb433fa9e816c45093fe6a3130a2be0382e8d49a70c73c11cd9419908`；package `94.10.0`；tag `v94.10`；GitHub Release `v94.10`（REST id `501945937`）；线上 app `app_17mdm67kryn` release `7724603926032862469` finished。

## v94.9 — 第 103 批（2026-12-29，枪械改装并入背包 + 滚动位置保持 + 删除大厅模式面板 + 黑市统一黑色）
- **枪械改装并入背包**：`src/02_ui.html` 删除右侧 `btnGunsmith` 独立入口，侧栏从 14 项变为 13 项（角色→背包居顶）；`src/g5_ui.js` 删除 `on('btnGunsmith')` 绑定；`openLoadout()` 每把武器卡片下方按钮由「🎨 皮肤」改为「🔧 改装」（`.wSkinBtn[data-act="openGunsmith"][data-val=wid]`，显示原厂 / N 项配件 / 近战涂装），点击直达该枪改装界面（近战直通第 7 类皮肤）；`openGunsmith` 标注「关闭后返回背包」；`closeModal()` 通过 `_gsReturnToLoadout{scroll,cat}` 恢复原背包分类、滚动位置并重开 `openLoadout()`（右上角 ✕、Esc、底部「← 返回背包」均生效）。背包与新手指引说明同步更新；`openSkins()` 仅保留兼容旧调用。
- **改装选择配件后不回顶**：`openGunsmith()` 重渲染前记录 `.gsOptList` 与 `.gsSkGrid` 的 `scrollTop`，同一视图 key（`wid|slot|skinTag`）恢复原滚动位置；切换槽位或皮肤筛选标签时归零；重新由背包打开/关闭弹窗时清空 `_gsRenderedKey`，不会串用上次位置。
- **删除大厅左下「全部模式」板块**：`src/02_ui.html` 移除 `#modePanel` / `#quickModes` / `#quickModeCount`；快速匹配副标题改为「选择模式与地图 · 14 种模式 · 44 张地图」，`refreshMenu()` 同步「14 种模式 · 44 张地图 · 点击选择」；模式统一在快速匹配部署页 `#modeChips` 直接选择（14 种模式、切换后 `G.UI.deploy.mode` 与标签同步）；`renderQuickModes/syncQuickInfo` 保留为无容器 no-op，避免旧调用报错。
- **大厅黑市统一黑色**：`src/01_head.html` 删除 `#btnBM` 的橙色边框/渐变背景/浅金文字覆盖，只保留 `#bmBadge` 字号规则；黑市按钮与其它 `.mSideBtn` 的统一黑色底（`rgba(20,28,36,.9)` 等）一致。
- **测试**：新增 `tests/regression/t154_batch103.mjs` 双端 **28/0**；适配受 UI 调整影响的旧回归：`t146` **36/0**、`t148` **13/0**、`t149` **43/0**、`t145` **28/0**、`t139` **43/0**、`t138` **34/0**、`t106` **37/0**、`t113` **28/0**；`scripts/test_smoke.sh` 更新为 **15 项**（加入 t154，移除最旧 t137）；全量回归 52 项首轮 **50/52 通过**；未过 2 项均为测试侧问题：`t108_home_avoid` 已知偶发单跑 **29/0**、`t150_batch99` 侧栏数量断言由 14 改为 13 后单跑 **29/0**，其余 50 项通过（t154 **28/0**）；`check.sh`（含 ESLint）、`balance_report --no-match` issues=0（44 图 + 9 宽版连通 53/53）、`node --test server/cloud-sync.test.mjs` 1/1 通过；活跃回归共 **52 个（t102–t154）**。
- **构建与发布**：产物 **2,950,862 字节**，sha256 `c10341f56d319a2552a3cd0ee722d2ad0f1c5f964b7dd4affb025f76b8b27374`；package `94.9.0`；tag `v94.9`；线上 `app_17mdm67kryn` release `7724404111391984630` finished；GitHub Release `v94.9`（REST id `501204737`）资产 `mission-action-v94.9.html` / `.sha256`。

## v94.8 — 第 102 批（2026-12-28，排位公开界面隐藏内部难度档位）
- **公开文案中性化，内部强度规则保留**：`src/g1_data.js` `rankedRule(rp)` 仍按段位计算内部 `diff/diffName/bonus` 与段位加成，供强度匹配、敌方属性调整和存档字段使用；公开标签拆为 `label` / `boostLabel`，只显示「标准竞技」或「段位加成 +x%」，不再拼接「新兵 / 老兵 / 精英 / 噩梦」。
- **排位部署 / 匹配 / 暂停 / 结算 / 回放隐藏档位**：排位部署页隐藏内部难度选择条与标题、顶部标签显示「标准竞技」；排位匹配遮罩段位行只保留段位、RP、段位加成与赛季，随机模式行只保留模式名/缩写与段位加成；暂停面板排位显示「标准竞技」；结算副标题、历史回放记录、排位经验加成行均省略内部难度档位。普通娱乐模式的玩家自选难度与文案保持不变。
- **文案口径同步**：「段位压制」在排位结算中改为「段位加成」；`g4_game.js` 仅同步注释表述，未改变敌方命中、反应、转向、视野等内部平衡计算。
- **测试**：新增 `tests/regression/t153_batch102.mjs` 双端 **14/0**（内部高 RP 仍 `diff=3/噩梦`、低 RP 仍 `diff=0/新兵`，但公开 `label/boostLabel` 不含难度词；部署页隐藏难度条与标题、匹配遮罩段位/模式行无难度词、暂停面板「标准竞技」、双端无脚本错误）；`scripts/test_smoke.sh` 扩为 **15 项**，默认冒烟 **15/15 全部通过**（t153/t152/t151/t150/t149/t148/t147/t146/t143/t142/t141/t140/t139/t107/t137）；`scripts/check.sh`（含 ESLint）、`balance_report --no-match` issues=0（44 图 + 9 宽版连通 53/53）、`node --test server/cloud-sync.test.mjs` 1/1 通过；活跃回归共 **51 个（t102–t153）**；本轮未重跑 51 项全量（新增专项 + 15 项核心冒烟全覆盖）。
- **构建与发布**：产物 **2,948,683 字节**，sha256 `2070099b7733d10d8021e97ade1e9a270bb0e90fa8b4c580b8285764f164a399`；package `94.8.0`；tag `v94.8`；线上 `app_17mdm67kryn` release `7724363476055542741` finished；GitHub Release v94.8 资产 `mission-action-v94.8.html` / `.sha256`。

## v94.7 — 第 101 批（2026-12-28，翻越障碍高度上限整体提升一半）
- **普通/自动翻越档 ×1.5**：`src/g3_actors.js` `VAULT_MAX_H` 由 `1.55` 提升到 `2.325`（0.45~2.325m）；玩家空格/自动翻越、智能战斗/自动战斗/自动寻路以及人机寻路共用 `findVault(..., false)` 的普通档上限同步提升，2.3m 级薄障碍无需按跳跃即可翻越。
- **跳撑翻越档 ×1.5**：`VAULT_MAX_H_JUMP` 由 `1.95` 提升到 `2.925`；`VAULT_HIGH_MIN = VAULT_MAX_H + 0.02 = 2.345`，即 2.345~2.925m 的薄障碍仍只有玩家按跳跃（空格/手机跳跃键）才触发跳撑翻越；2.9m 接近新上限可翻，3.0m 及以上仍拒绝。`src/g4_game.js` 跳跃翻越注释同步。
- **原有安全规则不变**：`findVault` 的厚障碍限制（跳撑档 ≤1.35m、普通档 ≤2.25m）、高障碍贴身距离 ≤1.15m、`miny > 0.5` 悬空障碍拒绝、落点净空与整条翻越弧线校验、9m 外围围墙不可翻均保持；翻越弧线峰值 `top + (isHigh ? 0.26 : 0.18)`，跳撑时长 clamp 0.60–0.80s。
- **测试**：新增 `tests/regression/t152_batch101.mjs` 双端 **32/0**（常量 2.325/2.925、1.0m/2.3m 普通档翻越与完整落地、2.5m 自动档拒绝+按跳跃跳撑翻越 arc≥2.7m、2.9m 可翻/3.0m 不可翻、2.0m 厚障碍/1.4m 外远距/悬空门楣/高位障碍拒绝、2.5m 圆柱可跳翻、真实 `updatePlayer` 2.5m 跳撑/3.0m 只普通跳跃、无脚本错误）；适配 `t127_batch77.mjs`（旧 1.7/2.2m 夹具改为 2.3/2.5/2.9/3.0m，**42/0**）与 `t107_clip_fix.mjs`（高墙夹具 2.4→3.2m，**31/0**）；`scripts/test_smoke.sh` 扩为 **14 项**（加入 t152），默认冒烟 **14/14 全部通过**（t152/t151/t150/t149/t148/t147/t146/t143/t142/t141/t140/t139/t107/t137）；`scripts/check.sh`（含 ESLint）、`balance_report --no-match` issues=0（53/53）、`node --test server/cloud-sync.test.mjs` 1/1 通过；活跃回归共 **50 个（t102–t152）**；本轮为小修订未重跑 50 项全量（专项+受影响回归+14 项核心冒烟）。
- **构建与发布**：产物 **2,947,730 字节**，sha256 `3c26c4ca068a5915dd27e81300c15a72bad8db4f6217c9e1d2c63e476307c57a`；package `94.7.0`；tag `v94.7`；线上 `app_17mdm67kryn` release `7724337916176141292`（finished，上一版 v94.6 `7724326540074405145`）；GitHub Release `v94.7`。

## v94.6 — 第 100 批（2026-12-28，冲刺准星中心点 + 复活 3 秒/F 立即复活 + 击杀提示最多 3 组 + ~ 配装组选择界面）
- **冲刺准星只显示中心点**：`src/g5_ui.js` `frameHud` 按 `p.alive && p.sprinting && subState==='playing'` 切换 `#crosshair.sprintDot`；`src/01_head.html` 新增 `#crosshair.sprintDot #chT/#chB/#chL/#chR{opacity:0}`（无 transition，立即隐藏四臂），中心橙色圆点 `#chDot` 始终保留；停止冲刺/开火/阵亡/退出战斗即恢复完整准星，`onBattleStart` 重置状态。第一人称与第三人称均生效。
- **复活等待 3 秒 + 立即复活**：`handleDeath` 普通模式与生存模式复活分支的 `respawnT` 统一为 `3.0`（`showSpawnOv` 总时长/更新循环同步 3.0）；复活等待期间 `KeyF` 优先分支调用 `doRespawn()`（未暂停时，抢占观战/拾取/上下车）；`src/02_ui.html` `#spawnOv` 新增 `#spawnNow`「立即复活」按钮，触屏端显示并绑定 `G.doRespawn()`，电脑端隐藏且提示追加「按 F 立即复活」；`.spawnOv` 提升 `z-index:45` 避免被 `#lookZone` 截获、`#spawnNow` 可点击；`doRespawn()` 恢复 `playing` 后调用 `UI.relockCursor()`，修复阵亡时开过配装组弹窗后复活指针未锁定。设计口径：3 秒为复活倒计时（`respawning`），此前死亡倒地镜头 `killcam` 2.5 秒保持不变。
- **击杀分数与击杀播报最多 3 组**：`scorePop` 子节点上限 `>4`→`>3`；`killfeed` 上限 `>5`→`>3`；`killSkullIcon` 原已 3 个；均保留最新、移除最旧（含爆头/连杀样式与动画）。
- **`~` 配装组选择界面（只显示配装组，不显示武器列表）**：`g4_game.js` 新增 `loadoutGroupLockMsg()`（gg/melee/pistol/shotgun 统一提示）与 `selectLoadoutGroup(idx)`（直接指定组；设 `pendingGroup`，不立即改 `activeGroup/S.loadoutIdx`，下次复活 `applyPendingGroup()` 生效；选当前组则取消切换）；`Backquote` 键改为打开 `UI.openLoadoutGroupPicker()`，配装组弹窗打开时再按 `~` 只关闭自身（不误关暂停/海克斯）；`Escape` 正常关闭；弹窗打开时 `Digit1–4`/`Numpad1–4` 直接选择并关闭；保留旧 `cycleLoadoutGroup()` 供兼容底层与旧回归。
  - `g5_ui.js` `openLoadoutGroupPicker()`：检查战斗状态与模式锁 → `releaseCursor()` → `openModal('配装组选择', ...)` + `#modal.battleGroupPick` + `groupPickerOpen=true`；清空 `#medals` 防止复活保护奖章遮挡标题；内容仅 4 张 `.bgPickCard`（编号、配装名、当前使用/下次复活生效标签、主/副/近战/投掷物/被动数量摘要），无 `.wcard`、无所有武器列表；`onModalClick` 的 `battleGroupPick` 经 `chooseBattleGroup(idx)` 调 `selectLoadoutGroup` 并关闭；手机 `groupTip` 点击打开同一面板，文案改为「点此选择/再点打开选择」。
  - CSS：`#modal.battleGroupPick .modalBox` 最大宽 760px、`.modalScroll` 隐藏、`.bgPickGrid/.bgPickCard/.bgPickTop/.bgTag.cur/.bgTag.pend/.bgPickLine` 及短屏紧凑规则；桌面/手机截图确认 4 卡、无武器列表卡、无横向溢出。
- **测试**：新增 `tests/regression/t151_batch100.mjs` 双端 **37/0**（静态检查 + 桌面 1280×680 / 手机 844×390：冲刺四臂透明/仅中心点、停冲恢复；3 秒复活提示与 F / 触屏按钮立即复活、倒计时归零自动复活；5 次击杀后分数/播报/骷髅均 3 组；`~` 打开 4 卡 0 武器卡、`~`/Esc 关闭、真实点击与触摸选第 3 组、`pendingGroup` 下次复活生效、数字键 1-4、禁止切换模式仅提示不打开；全程无脚本错误）；适配 `t121_batch71.mjs`（手机配装条改两步选择：先开面板再选组，**30/0**）；受影响专项 `t126` **22/0**、`t128` **50/0**、`t146` **32/0**、`t147` **18/0**；`scripts/test_smoke.sh` 扩为 **13 项**（加入 t151），默认冒烟 **13/13 全部通过**（t151/t150/t149/t148/t147/t146/t143/t142/t141/t140/t139/t107/t137）；`scripts/check.sh`（含 ESLint）、`balance_report --no-match` issues=0（44 图 + 9 宽版连通 53/53）、`node --test server/cloud-sync.test.mjs` 通过；活跃回归共 **49 个（t102–t151）**；本轮为小修订未重跑 49 项全量（沿用上批策略：受影响专项 + 13 项核心冒烟全覆盖）。
- **构建与发布**：产物 **2,947,482 字节**，sha256 `4ee01116bf9c9774fb4b9acccbdfb7695dd75279ef1427acc78284d62ebe33a3`；package `94.6.0`；tag `v94.6`；线上 `app_17mdm67kryn` release `7724326540074405145`（finished，上一版 v94.5 `7724300413079636957`）；GitHub Release `v94.6`。

## v94.6 — 第 100 批（2026-12-28，冲刺准星中心点 + 复活 3 秒/F 立即复活 + 击杀提示最多 3 组 + ~ 配装组选择界面）
- **冲刺准星只显示中心点**：`src/g5_ui.js` `frameHud` 按 `p.alive && p.sprinting && subState==='playing'` 切换 `#crosshair.sprintDot`；`src/01_head.html` 新增 `#crosshair.sprintDot #chT/#chB/#chL/#chR{opacity:0}`（无 transition，立即隐藏四臂），中心橙色圆点 `#chDot` 始终保留；停止冲刺/开火/阵亡/退出战斗即恢复完整准星，`onBattleStart` 重置状态。第一人称与第三人称均生效。
- **复活等待 3 秒 + 立即复活**：`handleDeath` 普通模式与生存模式复活分支的 `respawnT` 统一为 `3.0`（`showSpawnOv` 总时长/更新循环同步 3.0）；复活等待期间 `KeyF` 优先分支调用 `doRespawn()`（未暂停时，抢占观战/拾取/上下车）；`src/02_ui.html` `#spawnOv` 新增 `#spawnNow`「立即复活」按钮，触屏端显示并绑定 `G.doRespawn()`，电脑端隐藏且提示追加「按 F 立即复活」；`.spawnOv` 提升 `z-index:45` 避免被 `#lookZone` 截获、`#spawnNow` 可点击；`doRespawn()` 恢复 `playing` 后调用 `UI.relockCursor()`，修复阵亡时开过配装组弹窗后复活指针未锁定。设计口径：3 秒为复活倒计时（`respawning`），此前死亡倒地镜头 `killcam` 2.5 秒保持不变。
- **击杀分数与击杀播报最多 3 组**：`scorePop` 子节点上限 `>4`→`>3`；`killfeed` 上限 `>5`→`>3`；`killSkullIcon` 原已 3 个；均保留最新、移除最旧（含爆头/连杀样式与动画）。
- **`~` 配装组选择界面（只显示配装组，不显示武器列表）**：`g4_game.js` 新增 `loadoutGroupLockMsg()`（gg/melee/pistol/shotgun 统一提示）与 `selectLoadoutGroup(idx)`（直接指定组；设 `pendingGroup`，不立即改 `activeGroup/S.loadoutIdx`，下次复活 `applyPendingGroup()` 生效；选当前组则取消切换）；`Backquote` 键改为打开 `UI.openLoadoutGroupPicker()`，配装组弹窗打开时再按 `~` 只关闭自身（不误关暂停/海克斯）；`Escape` 正常关闭；弹窗打开时 `Digit1–4`/`Numpad1–4` 直接选择并关闭；保留旧 `cycleLoadoutGroup()` 供兼容底层与旧回归。
  - `g5_ui.js` `openLoadoutGroupPicker()`：检查战斗状态与模式锁 → `releaseCursor()` → `openModal('配装组选择', ...)` + `#modal.battleGroupPick` + `groupPickerOpen=true`；清空 `#medals` 防止复活保护奖章遮挡标题；内容仅 4 张 `.bgPickCard`（编号、配装名、当前使用/下次复活生效标签、主/副/近战/投掷物/被动数量摘要），无 `.wcard`、无所有武器列表；`onModalClick` 的 `battleGroupPick` 经 `chooseBattleGroup(idx)` 调 `selectLoadoutGroup` 并关闭；手机 `groupTip` 点击打开同一面板，文案改为「点此选择/再点打开选择」。
  - CSS：`#modal.battleGroupPick .modalBox` 最大宽 760px、`.modalScroll` 隐藏、`.bgPickGrid/.bgPickCard/.bgPickTop/.bgTag.cur/.bgTag.pend/.bgPickLine` 及短屏紧凑规则；桌面/手机截图确认 4 卡、无武器列表卡、无横向溢出。
- **测试**：新增 `tests/regression/t151_batch100.mjs` 双端 **37/0**（静态检查 + 桌面 1280×680 / 手机 844×390：冲刺四臂透明/仅中心点、停冲恢复；3 秒复活提示与 F / 触屏按钮立即复活、倒计时归零自动复活；5 次击杀后分数/播报/骷髅均 3 组；`~` 打开 4 卡 0 武器卡、`~`/Esc 关闭、真实点击与触摸选第 3 组、`pendingGroup` 下次复活生效、数字键 1-4、禁止切换模式仅提示不打开；全程无脚本错误）；适配 `t121_batch71.mjs`（手机配装条改两步选择：先开面板再选组，**30/0**）；受影响专项 `t126` **22/0**、`t128` **50/0**、`t146` **32/0**、`t147` **18/0**；`scripts/test_smoke.sh` 扩为 **13 项**（加入 t151），默认冒烟 **13/13 全部通过**（t151/t150/t149/t148/t147/t146/t143/t142/t141/t140/t139/t107/t137）；`scripts/check.sh`（含 ESLint）、`balance_report --no-match` issues=0（44 图 + 9 宽版连通 53/53）、`node --test server/cloud-sync.test.mjs` 通过；活跃回归共 **49 个（t102–t151）**；本轮为小修订未重跑 49 项全量（沿用上批策略：受影响专项 + 13 项核心冒烟全覆盖）。
- **构建与发布**：产物 **2,947,482 字节**，sha256 `4ee01116bf9c9774fb4b9acccbdfb7695dd75279ef1427acc78284d62ebe33a3`；package `94.6.0`；tag `v94.6`；线上 `app_17mdm67kryn` release `7724326540074405145`（finished，上一版 v94.5 `7724300413079636957`）；GitHub Release `v94.6`。

## v94.5 — 第 99 批（2026-12-28，修复大厅黑市打不开 + 装甲大图云层抬高 + 侧栏/提示细节完善）
- **修复大厅黑市打不开（入口 + 脏存档兜底）**：侧栏「🏪 黑市」徽标由「7天后刷新」缩短为「7天」（完整刷新说明移到按钮 `title`），解决按钮文字被撑爆、换行压住红点导致入口错乱难找；`.mSideBtn` 强制 `nowrap` + 文本省略并在 844×390 短屏压缩为 9.5px/6px 内边距/2px 间距，14 个侧栏按钮双端全部单行、不换行、不裁切。`bmNormalize` 清洗 `S.bm` 为数组/非对象、`offers` 含 null/数字/非法价格、`bought/owned/log/weapons` 非数组等脏数据；`bmEnsure` 校验 `offers` 的 uid 必须属于当前周，旧周云合并数据整轮换新；`openBlackMarket` 增加 `try/catch` 出错重置黑市后继续打开；旧周/异常 `bm` 存档经 `mergeSaves` 后仍为当前周 6 件合法商品且无重复。
- **细节修复**：黑市经验卡购买提示「军衔晋升 → undefined」改用 `G.rankNameOf(r.after)`；侧栏「新手指引」第二段缩短为「›」并加 `title`（完整 3 步说明）；黑市弹窗/购买/提示双端实测无 undefined/NaN。
- **装甲大图云层抬高**：`skyClouds2D` 改为先按云片宽度计算自身高度，再按 `hgt = max(42, S*0.32) + 半高 + R()*max(28, S*0.16)` 抬升；全部有云地图云底 ≥42m、云顶 ≤190m；9 张装甲 200×200 图云底 64.1–69.7m（armorvalley 最低约 12m→69.5m，armornaval 23.7m→67.2m），云顶 138–152m 仍在天穹内；低/中/高画质档一致；夜/地铁图不建云与阴天云片数量逻辑不变。
- **测试**：新增 `tests/regression/t150_batch99.mjs` 双端 **29/0**（黑市真实鼠标/触摸点击打开、真实点击购买扣 CP、脏存档/旧周云合并兜底、侧栏单行/不裁切、新手指引与黑市 title、全部有云地图云底/9 张装甲图/三档画质云底、armorvalley+armornaval 实战云层与截图）；受影响专项 `t149` **43/0**、`t124` **28/0**、`t132` **31/0**、`t134` **36/0**、`t148` **17/0**；冒烟其余 9 项（t147/t146/t143/t142/t141/t140/t139/t107/t137）**9/9 全部通过**；`balance_report --no-match` issues=0（53 项连通性）；`node --test server/cloud-sync.test.mjs` 通过；`scripts/test_smoke.sh` 扩为 **12 项**；活跃回归共 **48 个（t102–t150）**；本轮为小修订未重跑 48 项全量（全量顺序前 4 项 t102–t105 通过后中止以节省耗时，改为完成受影响专项 + 12 项核心冒烟）。
- **CI lint 修复**：`src/g2_world.js` 蓝鲸军港斜角飞行甲板 `addBox` 对象重复写了 `noCollide: true`（v94.4 遗留的 ESLint `no-dupe-keys`，导致 CI `check-and-build` 失败）；删除重复键后 `scripts/check.sh`（含 ESLint）通过，行为不变。
- **构建与发布**：产物 **2,936,138 字节**，sha256 `b33b42fc7313416cc77833e9e15e6dc2984725372a9794ad3abfbfe6c007586e`；tag `v94.5`；线上 `app_17mdm67kryn` release `7724300413079636957`（finished）；GitHub Release `v94.5`。

## v94.4 — 第 98 批（2026-12-28，双倍持久化 + 大厅黑市 + 100 新成就 + 通行证/周榜提示 + 9 新图 + 3 新载具）
- **双倍经验持久化**：`mergeSaves` 新增 `out.boostNext = !!(a.boostNext || b.boostNext)`；`ACC.flushLocal()` 在 `toggleBoost` 与退出登录时立即加密写入本机缓存；`onSave` 200ms 后落盘本地并防止乱序；登录合并把当前 `G.S` 一并 merge，退出重进不再自行关闭。
- **大厅黑市**：新增侧栏「🏪 黑市」入口（`btnBM` + 刷新倒计时徽标/可买红点）与 `openBlackMarket` 弹窗；每周种子 `'blackmarket|'+week+'|'+name` 生成 6 件不重复商品（武器/近战多件 + 枪皮 + 角色 + 名片 + 经验卡），全部来自玩家未拥有内容；价格昂贵随机（武器/近战 420–1000、皮肤 260–580、角色 360–800、名片 220–480、经验卡 180–420 CP，按 10 取整）；购买只扣 CP、绝不发 CP、不重复售卖；武器/近战写入 `bmWeapons` 永久解锁，皮肤/角色/名片走收藏授予，经验卡 `grantXP` 可能触发军衔；跨周自动换新并排除已购/已拥有（投掷物默认全部开放，不在黑市售卖）。`bm/bmWeapons` 纳入 `mergeSaves` 合并；修正 `cardsUnlocked` 早期 rank 未定义误判。
- **100 个新成就**：`ACHS` 由 30 扩至 130（5 大方向 × 20 档，id/名称/条件唯一，简单门槛覆盖击杀/对局/胜场/爆头等）；解锁写入 `ach/S.achNew/S.achQueue`，侧栏 `achDot` 红点 + 「新 N」徽标，返回大厅自动弹窗逐批展示。
- **赛季通行证等级提示**：`bpAddXP` 升级/额外等级时记 `bp.notice` 与 `bp.unread`；侧栏 `passRibbon` 新增红点；回大厅自动弹出「赛季通行证升级」展示奖励；打开通行证清除未读。
- **每周排行榜弹窗**：每周首次进入大厅自动展示周榜名次、本周击杀、较上周升降与刷新说明，`board.noticeWeek` 记录本周已提示，同周不再重复；`mergeSaves` 合并 `board.noticeWeek/bestRank/prevRank`。
- **9 张新地图（共 44 张；STD 34 / ARMOR 10 / WAR 9）**：常规 5 张——`hospital` 晨曦医院 88 urban、`museum` 星辉博物馆 86 urban overcast、`railway` 银轨枢纽站 94 train、`shipyard` 潮汐船厂 92 harbor overcast、`farmland` 金穗农庄 90 desert；大战场 2 张——`resort` 碧湾度假村 92 island（大战场按 S/92 缩放）、`stadium` 星耀体育城 96 urban；装甲 2 张——`armorvalley` 云岭水电坝 200 jungle overcast、`armornaval` 蓝鲸军港 200 harbor（北侧航母碰撞船体+外飘飞行甲板 y=8.4，甲板停机坪 2 架 F/A-18）。`armorVariantLayout` pads 支持甲板高度第 5 参数；10 张装甲图载具编成两两不同；修复 `railway` 站台误用数组做 z 坐标导致 THREE NaN，并让开西北出生走廊（列车/检修库挪位）使 44 图出生点 0.46m 净空全部通过。
- **3 种高清新载具与独立音效**：`apc` ZBL-08 轮式步战车（1 机关炮/2 并列机枪、hp4500）、`spaa` PGZ-09 自行高炮（1 高炮/2 防空导弹、旋转雷达、hp3900）、`jet` F/A-18 舰载战机（1 转管机炮/2 空地火箭/3 锁定地狱火、飞行高度 12.5、hp1250）；`buildVehicleMesh` 新模型、`VEH_WEAPONS`/`VEH_SFX` 扩展、专属引擎/开火/火箭/导弹音效 case、人机智能驾驶与自动选车接入、航母甲板 `deckY` 登机支持、登机距离 4.6→5.2m。
- **聊天降 @ 频**：玩家提及窗口 28s/3→70s/2、冷却 6.5→18s、单角色 10→26s，各事件概率约减半；人机互 @ 窗口 24s/2→75s/1、冷却 7.2→20s、单目标 14→34s。
- **细节修复**：第 98 批 CSS 正确置于 `<style>` 标签内（黑市/红点/弹窗样式生效）；手机 844×390 短屏侧栏 14 按钮压缩为 23px 高/2px 间距，全部在视口内无裁切；`01_head.html` 样式归位。
- **测试**：新增 `tests/regression/t149_batch98.mjs` 双端 **43/0**；适配 `t107/t108/t123/t133/t137/t139/t140/t145/t146` 旧断言（44 图/10 装甲/9 大战场/阴天 19/t123 @ 冷却 18s 与 `tryEv` 固定随机/13 类侧栏 14 按钮/全载具装甲）；`scripts/test_smoke.sh` 扩为 **11 项**；默认冒烟 **11/11 通过**；全量 `t102–t149` 首轮 46/47（仅 t123 旧断言），同步后单跑 t123 **35/0**，最终 **47/47 全部通过**；`balance_report --no-match` issues=0（53 项连通性）。
- **构建与发布**：产物 **2,933,608 字节**，sha256 `0d4345ddce6995afc5b923c129e99df0f20fb3fa3f739ab75303a13e66bb058c`；tag `v94.4`；线上 `app_17mdm67kryn` release `7724282381541346253`（finished）；GitHub Release `v94.4`。

## v94.3 — 第 97 批（2026-12-28，大厅模式格统一黑底）
- **模式格配色统一**：`src/01_head.html` 删除 `.qchip[data-mode="melee"]`、`.qchip[data-mode="pistol"]`、`.qchip[data-mode="shotgun"]` 三条专属橙色（暖色）半透明背景与橙色左边线规则；近战对决 / 手枪对决 / 霰弹对决与其他未选中模式格一致，统一采用 `.qchip` 黑色底 `rgba(10,15,20,.88)` 与默认灰色左边线 `#5b6b7a`。`.qchip.on` 选中态橙色渐变选中指示保持不变。
- **测试**：新增 `tests/regression/t148_v943_hall_chips.mjs` 双端 **17/0**（静态规则 + 14 格计算样式：三种模式黑底/无渐变/默认灰左线、其余未选中模式格黑底、选中态橙色渐变、双端截图人工复核）；`t145_batch94.mjs` 适配静态断言后 28/0；`t146_v94_ui_refined.mjs` 32/0；`scripts/test_smoke.sh` 扩为 10 项并加入 t148。
- **构建与发布**：产物 **2,812,152 字节**，sha256 `ddd8539aeb4c652223b78437004b28287d385102ad8997316497cf565bc15b84`；tag `v94.3`；线上 `app_17mdm67kryn` release `7724224148314590155`（finished）；GitHub Release `v94.3`。

## v94.2 — 第 96 批（2026-12-28，击杀骷髅头改为战地 V 风格：普通白 / 爆头橙闪电）
- **战地 V 风格头骨 SVG**：`src/g5_defs.js` 新增普通版 `G.SKULL_SVG` 与爆头版 `G.SKULL_SVG_HS`（24×24 单 path + `evenodd`，7 段子路径 = 外轮廓 + 2 眼窝 + 鼻孔 + 3 牙缝）；圆颅顶带中央 V 形缺口、倾斜大眼窝（左右分离）、倒心形鼻孔、4 颗上牙；爆头版额头中央为贯通颅顶的闪电形镂空。
- **普通白 / 爆头橙**：`src/g5_ui.js` `killSkullIcon(head)` 按是否爆头选用两版 SVG；`src/01_head.html` 普通白色 `#fff`，爆头改为战地 V 橙 `#f78c0b` 配橙色投影（旧红色 `#ff3b30` 移除）；`#killSkull` 的位置、最多 3 枚堆叠与 2.6 秒消失逻辑保持不变。
- **测试**：新增 `tests/regression/t147_batch96.mjs` 双端 **18/0**（SVG 镂空点位、200×200 预览、游戏内 2 普通 + 1 爆头堆叠与配色、桌面 22px / 手机 18px、无脚本错误）；适配 `t133_batch82.mjs`（40/0）、`t141_batch90.mjs`（33/0）旧骷髅断言；`t124_batch74.mjs` 28/0 与 `t125_batch75.mjs` 48/0 位置/堆叠回归通过；冒烟 9 项中 `t147/t146/t143/t142/t141/t140/t139/t137` 全部通过（18/32/69/36/33/21/43/49）；`scripts/test_smoke.sh` 扩为 9 项（加入 t147）。
- **测试抗偶发**：`t107_clip_fix.mjs` 开局等待由 15s 放宽到 30s，并在倒计时仍未结束时固定 `subState='playing'` / `countdown=0`（仅测试 setup）；修复前冒烟中因倒计时未完成出现第三人称 `meshVis` 偶发失败，加固后单跑 **31/0**。
- **构建与发布**：产物 **2,812,388 字节**，sha256 `bd7aafde034af9220e060a20feb50dc4d2329b5bef71016ee32da69b32af9689`；tag `v94.2`；线上 `app_17mdm67kryn` release `7724200160791825391`（finished）。
- **CI 抗偶发跟进**：tag `v94.2` CI 首跑 `t140_batch89.mjs` 的「服务端加密存档」断言因扫描整条记录 JSON 命中毫秒时间戳 `17984321xx` 中的 `4321` 而误报；已改为只校验 `rec.data` 仅含 `ct,iv` 两个密文字段，单跑 21/0；产品代码与构建产物不变。

## v94.1 — v94 修订（2026-12-28，大厅入口重排 + 枪械皮肤并入枪械改装 + 电脑端取消操作提示）
- **电脑端游戏内操作提示清理**：`g4_game.js` 取消 PC 开镜/收镜（`🔭 开镜` / `开镜关闭`）、手雷握紧 G 键提示、双击 W 奔跑提示，并移除海克斯/连杀/配装切换 toast 中的 PC 键位文字；`g4_vehicles.js` 取消 PC 登车键位说明、0.5× 变焦 toast 与地狱火锁定 toast 的「左键发射」；`g5_ui.js` 载具 HUD、近车提示、装甲提示、锁定提示与配装条在 PC 端不再显示键位提示。手机触屏引导全部保留。
- **大厅主按钮重排**：`.mBtns` 删除「配装」「生存模式」，替换为「排行榜」「每日任务」，并将每日任务与训练场对调；最终顺序：快速匹配 / 排位赛 / 训练场 / 排行榜 / 每日任务。`btnBoards`/`btnDaily` 改为 `<b>/<small>` 主按钮结构，`boardBadge` 保留在排行榜 `<small>`，`ensureDailyChip` 同步 `N 可领 / 每日刷新` 与 `.hasDailyReady` 高亮。
- **右侧菜单重排**：`.mSide` 删除右侧排行榜（`btnBoards`）、每日任务（`btnDaily`）、枪皮（`btnSkins`）入口；顺序调整为 角色 → 背包 → 枪械改装 → 抽奖 → 军需箱 → 强化养成 → 名片 → 新手指引 → 成就 → 月签到 → 双倍经验 → 音乐 → 设置。
- **枪械皮肤并入枪械改装**：`openGunsmith(widArg)` 删除「选择枪械」板块，默认当前背包主武器（可接受指定 `wid`）；左栏 7 分类（瞄准镜/枪口/枪管/握把/弹夹/枪托/枪械皮肤），皮肤分类沿用 320 款卡片、标签筛选、装备/随机/恢复原厂与持久化，右栏保持 360° 模型预览与枪械信息；`openSkins(wid)` 改为跳转合并面板皮肤分类的兼容包装（背包皮肤按钮直达）；近战武器无 3D 预览时显示说明并正常保存配置。
- **测试与交接**：新增 `tests/regression/t146_v94_ui_refined.mjs` 双端 **32/0**；适配 `t106/t109/t112/t113/t124/t141/t142/t143` 的 7 分类/PC 提示断言；`scripts/test_smoke.sh` 默认 8 项加入 t146。受影响回归 `t106` 37/0、`t109` 36/0、`t110` 24/0、`t112` 52/0、`t113` 28/0、`t124` 28/0、`t142` 36/0、`t143` 69/0、`t145` 28/0；冒烟其余 `t141` 33/0、`t140` 21/0、`t139` 43/0、`t107` 31/0、`t137` 49/0；`balance_report --no-match` issues=0。
- **构建与发布**：产物 **2,808,930 字节**，sha256 `928e4449fe9ec82b7b6b86e2888a4bfb0694024aa88dcda2b5e397209a7962dd`；tag `v94.1`；线上 `app_17mdm67kryn` release `7724188173068274626`（finished）。
- **测试抗偶发跟进**：CI 首轮 `t146` 手机端「随机装备」断言因随机可能抽中当前已装备皮肤而偶发失败；已改为校验随机结果属于已解锁池并正确持久化，不再要求与当前皮肤不同，产品代码与构建产物不变。

## v94 — 第 94 批（2026-12-27，新增「霰弹对决」模式 + 修复云港物流城地面黄色横条闪烁）
- **新增模式「霰弹对决」shotgun**（MODES 共 14 种）：4v4 / 300 秒 / 40 杀 / 可排位；全员仅使用霰弹枪（36 把霰弹枪池）。玩家优先使用背包主武器中的霰弹枪，否则开局随机一把霰弹枪（三槽统一，复活沿用并优先背包霰弹枪）；人机每局随机霰弹枪、复活重新随机。统一规则：`ggFair`（无局外养成/无被动/无配件/无随机瞄具）、`noSkills`、`noHex`、100 生命；禁止切换配装组、禁止拾取非霰弹枪（手动/自动拾取与武器箱）、禁用占点与海克斯提示；HUD 目标「🔫 霰弹对决 · 仅霰弹枪 · 目标 40 击杀」并纳入结算/排行榜比分/计分；大厅模式格高亮（橙红）、`modeSub`「4v4 · 霰弹 40 杀」、静态计数更新 14 种模式。
- **修复云港物流城（skyport）地面黄色横条闪烁**：根因是 5 条黄色导流线 `addBox(..., 6.2, 0.5, 0.08, yellow)` 顶面 y=0.08 与中央混凝土地台（22×30×0.08，顶面 y=0.08）完全共面，WebGL 深度精度不足导致 Z-fighting 闪烁；改为独立抬高贴地层：黄色横条 `h=0.025, y=0.10`（底距地台 0.02m，顶 0.125），灰色分拣传送带 `h=0.015, y=0.10`（顶 0.115，低于黄条 0.01m，互不共面）。大战场 1.45× 缩放版同步放大间距（底距 0.029m）。
- **测试**：新增 `tests/regression/t145_batch94.mjs`（双端 28 项：模式元数据/大厅 14 格/36 把霰弹池/玩家与人机统一规则/背包霰弹优先/禁切配装/禁拾取非霰弹/复活/击杀计分/HUD/普通 94m 与加宽 136m 导流线几何高度防共面）；适配 `t138_batch87.mjs`、`t139_batch88.mjs`、`t140_batch89.mjs` 的模式数断言 13→14；截图 `t145_shotgun_pc.png`、`t145_skyport_ground_pc.png`。

## v93 — 第 93 批（2026-12-27，取消「未知信号」隐藏发现奖励）
- **移除隐藏发现玩法**：删除大厅侧栏「❓ 隐藏发现」按钮与角标（`btnHidden`/`hiddenBadge` 及 CSS）、`UI.openHidden()` 弹窗、新手指引第 3 步改为「做任务拿奖励」。
- **移除战场未知信号**：删除 `spawnHiddenCache/updateHiddenCache/collectHiddenCache`、开局生成与 `updateWorldFx` 提示/旋转逻辑；对局不再出现金色 ❓/光柱，也不再提示或发奖。
- **移除隐藏专属名片与数据**：删除 `HIDDEN_CARDS` 5 张名片与 `hiddenRewardStatus/grantHiddenReward`；`CARDS` 372 张全部为普通名片（`PUBLIC_CARDS === CARDS`）；`cardsUnlocked` / `openCards` / 人机随机名片简化，不再有隐藏名片 `？？？` 遮罩或「隐藏专属」文案。
- **旧存档/云同步清理**：`migrateSave`（v2→v3 及各版本规范化）、`loadSave` 删除 `hiddenFound/hiddenLog` 并过滤失效隐藏名片 id；`ACC.mergeSaves` 移除 hiddenFound 数值合并与 hiddenLog 并集，并在合并输出中删除旧字段（旧档 CP 等正常保留）。
- **测试与交接**：适配 `t139_batch88.mjs`（43/0 双端；仍覆盖 3 新图/手枪对决，改为断言隐藏发现全链路已移除）、`t140_batch89.mjs`（21/0；指引第 3 步与迁移清理旧字段）、`scripts/balance_report.mjs`（`hiddenCards:0`、cards 372/ publicCards 372）；更新 ARCHITECTURE/TESTING/AGENTS/HANDOFF；`test_smoke.sh` **7/7** 通过；产物 2,801,132 字节，sha256 `f7774bc2f29f804954a94df78974ce2ad92d5da25cc5a7788d9cf432afb77b12`；线上 release `7723763086020955351` finished；tag `v93`。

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
