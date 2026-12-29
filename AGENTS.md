# AGENTS.md — AI 接手必读

本仓库是《使命行动》的**唯一权威工作区**，由 AI 多轮迭代维护。开始任何改动前，按下面顺序恢复上下文；不要凭记忆猜测现状。

## 0. 接手顺序（每次新会话必须执行）

1. `git status --short && git log -5 --oneline --decorate && git tag --sort=-v:refname | head -5`
2. 读 [`docs/HANDOFF.md`](docs/HANDOFF.md)（当前状态、最近验证、已知偶发、下一步）
3. 按任务需要读 [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)、[`docs/TESTING.md`](docs/TESTING.md)、[`docs/RELEASE.md`](docs/RELEASE.md)、[`server/README.md`](server/README.md)
4. 看 [`CHANGELOG.md`](CHANGELOG.md) 最近 2–3 条，确认当前版本号与已完成内容
5. 确认工作区干净；若上次留有未提交修改或半成品，先读 `git diff` 与 HANDOFF 再决定是否继续

## 1. 不可破坏的项目约束

- **单文件交付**：最终用户使用的是仓库根的 `使命行动.html`，它由 `bash scripts/build.sh` 按 `src/build.manifest.json` 从 `src/` 生成；**永远不要直接手改 `使命行动.html`**，也不要把它提交进 Git。
- **只改 `src/` 源码**：当前源码拆分为 `g1_data.js`、`g2_world.js`、`g3_actors.js`、`g4_setup.js`、`g4_game.js`、`g4_vehicles.js`、`g4_util.js`、`g6_account.js`、`g5_defs.js`、`g5_ui.js`、`g5_art.js`、`g5_boot.js`、`01_head.html`、`02_ui.html`；新增/移动文件必须同步 `src/build.manifest.json`（同组碎片会拼进同一个 `<script>`，共享严格模式/作用域）。加载顺序：`g1→g2→g3→g4→g6→g5`。
- **测试必须双端**：新批次验收覆盖桌面 `1280×680` 与手机横屏 `844×390`；改 UI/触屏/布局必须看截图（输出 `tests/screenshots/`）。`tests/lib/cdp.mjs` 默认固定 `Math.random` 种子（`0x88C0FFEE`），消除偶发波动；需要非默认种子时 `launch({ seed })`，`seed:false` 可关闭。
- **用户可见文案禁止暴露内部系统信息**：界面、聊天、排行榜、档案、结算、说明文字中一律不能出现“人机 / 随机档案 / 随机记录”等字样；排位公开界面也不能展示内部强度档位（新兵/老兵/精英/噩梦），内部 `diff/diffName` 可保留用于强度计算与存档，公开标签只使用「标准竞技 / 段位加成」等中性文案。
- **保持既有玩家体验约束**：手机省电降温、可自定义触屏按键、一键开镜开火默认关、PC 端无游戏内奔跑/开镜提示文字、排位禁用海克斯/技能按既有模式规则、拾取/背心/打针/复活保护/骷髅提示等历史特性不可回退（详见 `docs/ARCHITECTURE.md` 与 `CHANGELOG.md`）。
- **强化养成（第 104 批）**：`G.baseMods()` / `META_UPS` 共 **76 项**（原 26 + 新增 50：arDmg/smgDmg/shotgunDmg/lmgDmg/sniperDmg/pistolDmg/rocketDmg、closeDmg/longDmg/lowHpDmg、armorPen/critDmg、recoilCtl/adsSpread/hipSpread/shootMove/burstCtl、vehicleDmg、bulletArmor/meleeArmor/closeArmor/longArmor/lowHpArmor/vehicleResist/spawnShield、regenDelay/healPower/medSpeed/killHeal/killReload/ammoOnKill、sprintSpeed/adsMove/crouchSpeed/slideBoost/vaultSpeed/reloadMove/swapSpeed/strafeSpeed/lowHpSpeed/slideCd/vaultCd/vehicleSpeed/vehicleTurn、killRush/killGuard/flashResist/slowResist/medArmor/lowHpRegen）；价格 `G.metaCost = round((base + step*lvl) * 1.6)`；人机随机池 `G.BOT_META_POOL` = 72 项（排除 luck/drop/xp/credit）；全部满级时 `G.metaAllMaxed()` 为真，`addRandomMeta` 不再发强化，按 `G.META_META_CP_FALLBACK=60` CP/次折算，`doDraw`/`openCrate` 跳过强化奖、军需箱满级 CP 额外 +120 并标注；弹窗文案 76 项 / 72 项实战随机 / 满级停发。不要恢复「26 项」旧文案或旧价格。
- **轮盘大乱斗（第 104 批，第 15 种模式）**：`MODES` 中 `{id:'roulette', name:'轮盘大乱斗', team:4, time:300, target:40, ranked:true}`，`NO_SKILL_MODES` 含 `roulette`；`G.ROULETTE_WHEEL` 8 类（ar/smg/shotgun/sniper/lmg/pistol/melee/rocket）、`G.ROULETTE_STEP=20`、24 阶段序列（前 8 阶段覆盖 8 类且相邻不重复，`initRoulette` 洗牌）；开局/每次复活血量 100、无海克斯/被动/技能/配件/被动加成、禁切配装、禁拾取换枪，三槽同当前轮盘武器；玩家与人机全员同阶段同款武器；计分与结算列表、`getHudScore`、`modeSub`、部署页静态文案「15 种模式」已接入。加模式时须同步 15 种模式文案与旧测试中的模式数量断言。
- **高清主题贴图（第 104 批）**：`src/g2_world.js` `PIX_STYLE_MAP` 覆盖全部 44 张地图 → 10 套主题（brick/stone/concrete/industrial/metal/wood/plaster/sandstone/snow/modern）；`pixelSet`/`pixDrawAtlas` 用 512² 图集（4×256² `CanvasTexture`，Repeat/Linear/anisotropy=8，缓存 key `style|color`，`PIX_LRU` 96），`pixelGeo` 按 uv 平铺，`pixelGround` 512²（省电 256²）含铺装/裂缝/油渍/主题细节；`buildMap` 写 `map.group.userData.pixStyle/pixKeys`，`disposeMapGroup` 释放缓存。新增地图必须补 `PIX_STYLE_MAP` 映射，不要回退成纯色几何或 `NearestFilter` 像素块。
- **移动端贴图优化与载具专属贴图（第 106 批）**：`src/g2_world.js` 顶部 `_PIX_TOUCH`（触摸屏+coarse）自适应 `PIX_Q_SIZE_EFF`（手机 128²/桌面 256²）、`PIX_ANISO_EFF`（手机 4x/桌面 8x）、`PIX_CACHE_MAX=96`；`pixelGround` 手机 256²/桌面 512²；`G.anisoDeep`/`noiseTexture`/`skinTexture`/`opPixelTex` 统一按 `PIX_ANISO_EFF`（不要再硬编码 8 把手机拉回去，桌面 t116 仍断言 8x）。`pixDrawAtlas` 新增 `style==='vehicle'` 独立四分区贴图（Q0 履带/轮胎纹、Q1 顶甲/散热槽/铆钉/迷彩、Q2 侧甲迷彩/检修盖/焊缝/泥痕弹痕、Q3 阵营识别条/锈迹）；`pixelBox/Cyl/Cone/Sphere` 增加可选 `style` 实参；`buildVehicleMesh` 必须统一用 `VS='vehicle'` 的 `P`/`vCyl`/`vSphere` 包裹并传 `vCyl,vSphere` 给 `addVehicleDetails`，不要回退建筑/金属共用贴图。
- **角色防闪烁（第 106 批）**：角色盒件禁止不同材质共面/近共面：重型背心胸板 `0.42×0.34×0.04 @z=-0.193`（退到弹匣袋/标识条后，不要前移压袋子）、护肩深度 0.28 对竖带 0.30、大型行军包底卷 `0.44×0.12×0.24 @z=.285`、二次元头顶收至 `0.33×0.12×0.33` 并由 wings/wolf/bob/ahoge 外罩包住、bunny 后发 `0.335×0.32×0.10 @z=-.155`、兜帽 `0.37×0.35×0.35 @z=-.04`；新增角色配件时避免同面重叠。
- **大厅背景（第 107 批）**：`g4_game.buildMenuScene` 取消全部吊灯/吊杆/灯泡/光锥/光斑/SpotLight（`menuLamp*`/`menuLight*`/`SpotLight` 不得回加）；背景 0x15181d、雾 0x1c2026，中灰墙 0x70747a/0x696d73、军绿地板 0x4c5b3a、深灰顶 0x24282d；天花板后侧左/中/右 3 盏 3.46m 方形嵌顶白板灯 `menuCeilingPanel`（x=-8/0/8、z=-9、y=7.31，颜色 `0xf4f7ff`、`fog:false`）+ 3 盏冷白 PointLight；`menuRange={dark:false, lamps:[], spotlights:0, ceilingPanels:3, panels:[...], wallColor:0x70747a, floorColor:0x4c5b3a, ceilingColor:0x24282d}`，`t155`/`t158` 同时断言，改背景需同步两测试。
- **霓虹夜城灯牌防闪烁（第 108 批）**：`g2_world.layNight` 8 块霓虹灯牌前表面严禁与 `addRoom` 墙体外表面共面；必须按 `墙体外面 + 灯牌半厚(0.175) + signGap(0.08)` 沿墙法线外移（bld1 13×12 外皮 6.875/6.375，bld2 同，bld3/4 12×11 外皮 6.375/5.875），灯牌与墙留 8cm 间隙；不要恢复旧坐标 6.2/6.7/6.3/5.7（正好贴在墙外皮导致整面墙粉色扫描线闪烁），`t159` 静态断言防回退。
- **性能与 GPU 资源释放（第 109 批，v94.15）**：角色脚下阴影必须走 `blobShadowMesh()` 共享 `_blobShadowGeo(1.3×1.3 PlaneGeometry)/_blobShadowMat`（两者 `__shared=true`），不得恢复每角色 new 几何体/材质；`disposeMenuOperator` 释放非 `__shared` 几何体与材质；`G.disposeViewmodel(root)` 在 `buildViewmodel` 切枪与 `cleanupBattle` 时释放旧第一人称枪模独占几何体/材质；高倍镜镜片几何使用 `G._scopeCylGeoCache/_scopeCircleGeoCache`（`__shared=true`）；`opMat/skinMats/rigMat` 缓存材质全部标 `__shared=true`，禁止在销毁干员/枪模时 dispose。`render3D` 主场景 `r.render(scene,cam)` 后立即写 `_mainRenderInfo`，`G.Perf.snapshot()` 优先返回它（帧末 `renderer.info` 已被 SMAA 覆盖成 1 draw/2 tri）。改这些路径须跑 `t160_batch109.mjs`。
- **音频链路与长局稳定性（第 110 批，v94.16）**：`AUD`/`audioInit` 必须保留 `audioResume(force)`（suspended/interrupted 节流 resume、closed 重建 `audioInit`）与 `bindAudioRecovery()`（visibilitychange 回前台、focus、pageshow、pointerdown/touchstart/keydown 捕获一次绑定）；`sfx`/`voiceSay` 入口先 `audioResume()` 否则长局音乐淡出、切后台/来电后无声回归。`sfx` 每秒闸门：大战场空间音效 14、装甲 18、其他 24，总音效 40，高频 `step/engine/vehEngine*/heliRotor/vehHeliRotor/*Mg` 与空间 `hit` 节流；大战场空间枪声间隔 52ms；`noiseBurst/tone/nz` 播完必须 `onended` 断开节点；不要绕过 `G.sfx` 直接创建 AudioBufferSourceNode。改这些路径须跑 `t161_batch110.mjs`（`t129` 对 `AUD.master.gain.value`/Music fade 时序敏感，注意兼容）。
- **载具回血/强化晶体/配装分类（第 112 批，v94.18）**：载具回血在 `g4_vehicles.js updateVehicles`，条件 `v.hp < v.maxHp && this.time - v.lastHitT >= 10`，每秒 `v.maxHp*0.05*dt`，改载具伤害时必须更新 `lastHitT`（复活重置 -99）。连杀启动顶部提示用 `G.UI.banner`（无人机已启动 / 反无人机已启动 / 哨戒机枪已启动 / 武装直升机支援已启动），在 `useStreak` 四个分支。强化晶体道具已删除：默认存档无 `credits`、normalize 删旧字段；不要再在任何奖励/签到/抽奖/军需箱/通行证/结算/可见 UI 生成或显示强化晶体（统一 CP），`openMeta()` 仅保留隐藏兼容；结算 `creditsGain=0`；签到 31 天名称必须唯一。配装 `openLoadout` 用 `LOADOUT_GROUPS` 按组限定分类且无「全部」，`pickGroup` 重置 `loadoutCat=null`；默认第 3 组名「狙击组」（旧档「侦察组」迁移），不要复现 `loadoutCat='all'`；火箭筒 5 号键在 112 批为旧槽位定位；第 113 批已升级为独立槽位（见下条）。改这些须跑 `t163_batch112.mjs`。
- **爆破组双主武器 / 删除海克斯 / 雪地压暗 / 人机随机技能（第 113 批，v94.19）**：爆破组 1 号键主武器仅允许冲锋枪/霰弹枪，5 号键为独立 `slots[3]` 火箭筒槽，`S.loadout.rocket` 默认 `panzerfaust`（旧档 primary 为火箭筒时 `_normLo` 自动迁移）；`Player.setLoadout(primary,secondary,melee,rocket)` 构建 3/4 槽，`slotStates/slotAtts/slotOptics/slotW/pickedSlots` 长度 4，`switchWeapon()` 按 `slots.length` 循环，`Digit1/2/3/5` 与滚轮、背包 `pickRocket`（火箭筒分类独立，`LOADOUT_GROUPS` 爆破组保留 `火箭筒` 但渲染 5 号槽）；限制模式（gg/melee/shotgun/roulette/pistol/sniper）不带火箭筒，非爆破组 3 槽。海克斯系统已彻底删除：`noHex` 恒真、无 `#btnHex/#hexHud`、无 `openHexChoice/pickHex/hexStacks/grantHex/hexOnHit/WHEX/HEX_*`；`Player.recalcMods` 固定 `baseHp=100`（所有角色/模式 100 血，`lootHp` 不再突破）；防弹插板只回复 25 生命不再加最大生命。4 张雪地地图（snow/ski/arcticport/armorsnow）`gnd/sky/fog` 全部压暗，`pixelGround` 雪地高光/斑块降白、`perimCol` 与 `litMap.snow` 降低亮度。人机 `Actor.botSkills = G.rollBotSkills()`（三色各最多 1 个、随机 1~3 个），`G.playerSkillOn` 同时支持玩家（`S.gunsmith[weapon]`）与人机；轻装上阵/快手/护甲/快速瞄准/固定射击/致命一击在玩家与人机（g3 `updateBot`/`startReload`/`fireAt`/`takeDamage`）均生效；统一规则模式 `ggFair=true` 清空 `botSkills`。改这些须跑 `t164_batch113.mjs`，并同步 `t163/t105/t109/t114/t125/t155` 的旧断言。
- **冲刺与连杀/改装技能（第 111 批，v94.17）**：冲刺字段 `p._tacT`（战术冲刺已用 0–5s）、`p._tacCd`（3s 冷却）、`p._tacSprinting`，Shift 普通冲刺 ×1.30、Ctrl 战术 ×1.50 且 5s 后自动转普通冲刺、`_tacCd` 到 0 且 Ctrl 仍按住恢复；不要恢复无限战术冲刺。改装技能用 `GS_SKILL_GROUPS`(skillB/G/R) + `GS_SKILLS`(light/quickhands/armor/quickaim/steadyshot/lethal)，配置存 `S.gunsmith[wid].skillB/.skillG/.skillR`（每色每枪 ≤1、空串卸下），玩家效果必须经 `G.playerSkillOn(p,id)` 按当前武器读取，改装弹窗 10 分类（六类配件+三色技能+皮肤），`gsRandom` 保留技能、`gsReset` 清空。连杀 `STREAKS`：uav+counteruav kills3 F1、sentry kills5 F2、heli kills7 F3；`useStreak(silent,key)` F1 先 uav 后 counteruav，`p.uavT=15` 全显小地图、`p.counterUavT=15` 清空并阻断敌方人机扫描 `scanT`；E/触屏/自动取队列首个；F1–F3 仅存活且非载具时生效。大厅不再有 `btnMeta`（`openMeta()` 保留兼容旧回归）；改装弹窗 `#modal .modalBox.wideGs` 整个框内滚轮都应滚动 `.gsOptList/.gsSkGrid`。改这些路径须跑 `t162_batch111.mjs`，旧断言已同步 10 分类/12 侧栏入口。
- **二次元鞋子（第 104 批）**：仅 `OUTFITS[i].anime` 角色在 `buildOperator`/`buildOperatorRig` 中调用 `animeShoePick` + `addAnimeShoe`（6 款：运动鞋/短靴/玛丽珍/毛绒便鞋/轻甲战靴/凉鞋，seed 可复现），写 `group.userData.shoes`；非动漫角色保持原战术战靴且 `userData.shoes=null`，不要给其他角色加鞋。
- **载具上车朝向（第 104 批）**：`enterVehicle` 必须先把玩家 `actor.yaw=v.yaw; actor.pitch=0; v.aimYaw=v.yaw; v.aimPitch=0; if(def.fly) v.faceYaw=v.yaw;` 并重置后视/镜头（玩家 `camSnap=true`）；全部 10 张装甲图与 8 类载具（tank/ifv/jeep/mlrs/heli/apc/spaa/jet）在 PC 与触屏摇杆下前进/倒车/镜头均正向，不要移除对齐逻辑。
- **大厅暗训练场（第 104 批）**：`buildMenuScene` 为自建暗色室内战术训练场（背景 `0x06090d`、雾 `0x0a0f16`、混凝土地板/砖墙裙/警示带/钢柱桁架/4 靶纸/招牌/射击台/弹药箱/武器架/沙袋，顶部 4 盏吊灯带体积光锥、3 个暖色 SpotLight，`menuRange={style:'indoor-training-range',dark:true,lamps:4,spotlights:3,targets:4}`）；不要回退成街景城市或白天背景。
- **大厅与背包入口（第 103 批）**：大厅右侧不再有独立 `btnGunsmith`；枪械改装统一从背包每把武器卡片的「🔧 改装」按钮（`.wSkinBtn[data-act="openGunsmith"]`）进入，关闭时必须回到原背包并保留滚动位置/分类；改装内选择配件或皮肤后，同视图的配件列表/皮肤网格滚动位置不可跳回顶部。大厅左下不再有 `modePanel`/`.qchip`，模式列表只在快速匹配部署页 `#modeChips`；不要恢复 `.qchip` 暖色特殊底。黑市入口 `#btnBM` 统一黑色幽灵按钮，不加橙色渐变。
- **大厅模式格配色（第 97 批，已随第 103 批移入部署页）**：部署页模式格（原 `.qchip` 样式）近战/手枪/霰弹与其他未选中模式格一样统一黑色底和默认灰色左线，仅选中态保留橙色渐变。
- **载具驾驶**：玩家手动驾驶采用车体朝向控制 —— `W/↑` 前进、`S/↓` 直接倒车（车头不掉头）、`A/D` 与 `←/→` 只旋转车头（同时带动镜头/炮塔朝向）且不产生平移；触屏摇杆上下油门、左右转向。人机 / 自动战斗继续用世界方向向量（`pManual=false` + `pMoveX/pMoveZ`），改动时勿破坏 `driveVehicle` 两条分支。
- **翻越高度（第 101 批）**：`src/g3_actors.js` `VAULT_MAX_H = 2.325`（普通/自动档，原 1.55×1.5）、`VAULT_MAX_H_JUMP = 2.925`（跳撑档，原 1.95×1.5）、`VAULT_HIGH_MIN = VAULT_MAX_H + 0.02`；`findVault(..., allowHigh)` 的 `highCap` / `isHigh` 分档与厚障碍 ≤1.35m、高障碍贴身 ≤1.15m、悬空 miny>0.5 拒绝规则不要回退，外围 9m 围墙仍不可翻；改动阈值须同步 `t127/t152/t107`。
- **奖励池原则**：普通奖励只发玩家尚未拥有的收藏；第 93 批已取消「未知信号」隐藏发现奖励与隐藏专属名片，全部名片/角色/枪皮/武器统一进入普通奖励池，不要再恢复局内隐藏奖励。
- **排位文案口径（第 102 批）**：`rankedRule(rp)` 保留内部 `diff/diffName/bonus` 用于强度计算；部署页、匹配遮罩、暂停面板、结算副标题、历史回放标题不得把这些内部档位拼接进玩家可见文案。普通娱乐模式仍可显示玩家自选难度。
- **存档兼容**：新增/修改存档字段时递增 `G.SAVE_VERSION` 并在 `SAVE_MIGRATIONS` 加幂等迁移；旧档 fixtures 测试在 `t140_batch89.mjs`。验收必须保证回退/跨端合并安全。
- **云存档**：正式环境用 `server/cloud-sync.mjs` 持久化后端（`--cloud-api` 写入 meta）；客户端保持端到端 AES-GCM 加密，不存明文密码/明文存档；未配置时才回退旧版公共 ntfy 中转（不得把正式功能重新绑死到公共中转）。
- **性能可观测性**：保留 `?debug=1` 的 `G.Perf` 面板、`lobbyReady/mapBuild/battleStart` 标记与 `scripts/balance_report.mjs`；不要提交性能退化而不记录数据。
- **新手指引**：`btnGuide` / `openGuide` / `maybeShowGuide`；自动化环境（`navigator.webdriver`）不自动弹窗，避免打断回归，手动按钮与 `openGuide(true)` 仍可用。
- **不修改 `archive/`**：本地历史归档且 Git 忽略；不要把旧原型或探针脚本重新混入活跃目录。
- **不要手写硬编码本机绝对路径**：源码/测试/脚本必须相对仓库根解析（`scripts/check.sh` 会检查）。

## 2. 每批标准工作流

1. **恢复上下文**：执行 §0，读 `docs/HANDOFF.md`，确认上一批待办。
2. **首次环境准备**：`npm install`（仅 ESLint/globals devDependencies；用于 `scripts/check.sh` 的静态检查）。
3. **改源码**：在 `src/` 实现需求；涉及存档/云同步/地图/性能/UI 时优先复用已有框架（`migrateSave`、`G.validateMapConnectivity`、`G.Perf`、`server/cloud-sync.mjs`、`balance_report.mjs`）。
4. **静态检查 + 构建**：
   ```bash
   bash scripts/check.sh
   bash scripts/build.sh
   ```
5. **写/更新测试**：
   - 新批次新增 `tests/regression/tNNN_batchXX.mjs`，编号从当前最大号递增：当前最后是 `t164_batch113.mjs`，下一批用 `t165_batchXX.mjs`。
   - 若改了地图数/模式数/静态文案/资源共享/存档版本等，同步更新既有断言（常见 `t107/t108/t137/t138/t139/t140`）。
   - 用 `bash scripts/test_one.sh tNNN_batchXX.mjs` 双端跑通；再跑 `bash scripts/test_smoke.sh`（当前含 `t155/t154/t153/t152/t151/t150/t149/t148/t147/t146/t143/t142/t141/t140/t139/t107` 共 16 项）。
6. **全量回归**：`bash scripts/test_full.sh`（约 40–60 分钟；偶发先读日志单跑复核，已知偶发见 `docs/TESTING.md`）。
7. **发布（需要线上交付时）**：按 `docs/RELEASE.md`；如需启用持久化云存档，先部署 `server/cloud-sync.mjs` 并 `bash scripts/build.sh --cloud-api <url>`；确认 `+release-get` `status=finished`，记录 release_id/字节数/sha256；成功后仅用 `present_files` 交付 `online_url`，正文不贴链接、不再访问链接检查。
8. **更新交接文档（强制）**：
   - `docs/HANDOFF.md`：当前快照、变更摘要、验证记录（双端专项 + 偶发单跑 + 全量 + CI）、发布信息、已知问题、下一步。
   - `docs/RELEASES.md` + `CHANGELOG.md`；`package.json` 的 `version` 同步为 `${批次}.0.0`。
   - 目录/命令/流程变更同步 README/AGENTS/ARCHITECTURE/TESTING/RELEASE/server README。
9. **提交门禁 + 提交 + tag**：
   ```bash
   git add -A
   bash scripts/preflight.sh          # 若改 src/，必须已同步 HANDOFF/CHANGELOG/RELEASES/package/tests
   git commit -m "feat(batchNN): <一句话摘要>"
   git tag -a vNN -m "vNN: <摘要>; release <id>; bytes <n>"
   git push origin main --tags
   ```
   小修/修复用 `fix(batchNN): ...`；失败回退优先 `git revert` 或 `git checkout <上一个 tag>`（见 `docs/RELEASE.md`）。
10. **GitHub Release（回滚可执行产物）**：`bash scripts/release_github.sh vNN "使命行动 vNN"`（在 tag 推送后运行；`DRY_RUN=1` 可预览）。

## 3. 版本与回退规则

- `main` 是权威分支；每批提交对应一个 `vNN` 注解 tag，tag 必须指向**已构建验证**的源码状态。
- `使命行动.html` 是构建产物，Git 忽略；回退源码后执行 `bash scripts/build.sh` 即可恢复对应版本单文件（同一份源码构建字节数稳定）。
- **不要**在已推送的公共分支上 `git reset --hard` 改写历史；用 `git revert <commit>`。
- 回退后重新跑 `scripts/check.sh`、`scripts/preflight.sh`、受影响专项测试与冒烟，再视情况用同一 `app_17mdm67kryn` 重新发布旧版本。
- 本地归档 `archive/` 不参与回退；不要依赖它恢复活跃源码。

## 4. 交接更新模板（复制到 `docs/HANDOFF.md` 顶部对应小节）

```markdown
### 第 N 批（YYYY-MM-DD）
- 版本 / tag：vN
- 需求摘要：...
- 源码改动：src/...（关键函数/变量）
- 新增/更新测试：tests/regression/tXXX_batchN.mjs；更新 tXXX ...
- 验证结果：专项 X/Y 双端；受影响因素 Z/W；全量 t102–tNNN 通过（偶发项：... 单跑 X/Y）；CI ...
- 构建与发布：产物字节数 N；sha256 `...`；release `...`（finished）
- 已知问题 / 下一步：...
```

## 5. 环境提示

- 测试需要 Chromium/Chrome，可用 `CHROME_PATH` 指定；`tests/lib/cdp.mjs` 自动探测常见路径与 PATH。
- `lark-cli` 仅发布时需要；若当前环境没有，按 `docs/RELEASE.md` 降级交付本地 `使命行动.html` 并在 HANDOFF 记录“未发布”。
- `gh` / GitHub 远程已配置为 `come344/mission-action`；CI 在 GitHub Actions 运行 `check-and-build` 与 `smoke` 两个 job。
- 测试截图/日志/平衡报告输出到 `tests/screenshots/`、`tests/logs/`（Git 忽略），不要提交。
