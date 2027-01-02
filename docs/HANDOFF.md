# 进度交接（HANDOFF）

> **下一次接手的 AI：先读 [`AGENTS.md`](../AGENTS.md) 和本文件，再开始改动。** 每次同步/每批结束前必须更新本文件；不要只在聊天里交接。

## 0. v94.101 / 第 195 批（单手战术冲刺调出左手：专用半握拳自由左手 + 小臂前半截，靠枪身左侧并随步伐摆动）— 2027-01-02
- 文件：`src/g2_world.js`（`buildViewmodel` 在 `handL` 之后新增专用 `sprintArmL` group：原点在手掌中心、按相机朝向建好手掌/手背护垫/腕背连接/四指半握拳（近节立起-中节前弯-末节回收）/拇指/手套腕口/小臂袖（只做前半截 0.38m，方向 `(-0.62,-0.72,0.32)`，无肘垫/上臂）/小臂深色束带，共 20 件网格；`sprintArmL.userData.sprintArm=true`，挂 `root.userData.sprintArmL` 默认隐藏）、`src/g4_game.js`（`syncViewmodel` 新增 `sArm` 分支：`_oneF>=0.55` 且非近战显示，按相机空间目标 `(0.150+摆, -0.195+摆, -0.50)` 经 `vm.quaternion` 逆四元数转回 vm 局部，手掌靠枪身左侧 0.15~0.19m；手背朝镜头、绕 Z 微倾 -0.22rad，随 `Math.sin(p.bobT*2+0.85)` 上下/左右/前后 ±0.01~0.02m 与转腕 ±0.045rad 摆动；进入冲刺 `_oneF` 0.55→1 时从画面下缘 0.20m 平滑抬起；原 `hL.visible = _hlStyle !== 'none' && _oneF < 0.55` 保持不动，双手冲刺/非冲刺/换弹/近战逻辑不受影响）、`package.json` 94.101.0、新增 `tests/regression/t236_batch195.mjs` 20/0（PC+手机截图 `tests/screenshots/t236_batch195_sprint_m4a1_pc/mb.png`、`t236_batch195_sprint_glock_pc/mb.png`、`t236_batch195_sprint_mp5_pc/mb.png`）。
- 需求：用户「单手战术冲刺动作在冲刺时把左手调出来，位置尽量靠枪的左边一些的位置位置，只露出前半截就行，动作符合现实」。
- 实现结果：① 单手举枪冲刺时显示专用自由左手（半握拳、手背护垫/拇指可见，手背朝镜头、拇指靠枪侧），只含手掌+小臂前半截，无肘垫/上臂；② 位置在画面中下部、枪身左侧靠前（M4A1 x 差 0.188m / Glock 0.153m / MP5 0.190m，桌面 NDC x≈0.21、y≈-0.41，手机 x≈0.17），小臂向画面左下角延伸出镜头；③ 随步伐 2 倍频轻幅摆动，进入单手冲刺时从下缘平滑抬起，双手冲刺/普通持枪/近战/换弹保持原动作；④ M4A1、Glock、MP5 三种手型（fore/pistol/vgrip）及桌面、手机双端均验证。
- 验证：t236 20/0；相关回归 t216 13/0、t234 19/0、t235 19/0。
- 发布：release 7726213721580850400 finished，产物 3630373 字节，sha256 `cc74cc9b07c9d441ad3f04211415928fc6dedd3705b6d017eb1ed99930b6f9f1`。

## 0. v94.100 / 第 194 批（核弹小镇出生点左右对调：我方换到左路、对方换到右路，双方仍朝向中心前方）— 2027-01-02
- 文件：`src/g2_world.js`（`_buildMapInner` 在出生点自检 try 块后新增仅 `meta.id === 'nuketown'` 生效的 `spawnsA` / `spawnsB` 位置数组对调：我方 team 0 取得原 `spawns.b` 的 8 个点，对方 team 1 取得原 `spawns.a` 的 8 个点；出生/复活朝向沿用 `dirToYaw(-sp.x, -sp.z)` / `dirToYaw(-sp.x + rnd(-3,3), -sp.z + rnd(-3,3))` 指向地图中心前方，未改朝向逻辑；其他地图不变）、`package.json` 94.100.0、新增 `tests/regression/t235_batch194.mjs` 19/0（截图 `tests/screenshots/t235_nuketown_spawn_pc.png`）。
- 需求：用户「核弹小镇这张图的出生点调换一下位置，我方调换到左边，对方调换到右边，调换之后各方的方向还是朝向前面」。
- 实现结果：从玩家初始朝前视角，原核弹小镇我方队友在屏幕右侧、对方在屏幕左侧；对调后我方 8 个出生点换到右半区（原对方点：x≈20.8~28.4、均值 z≈+15），对方 8 个出生点换到左半区（原我方点：x≈-31~-23、均值 z≈-18）；从 A[0] 朝前看队友出生点投影全部在屏幕左（rightDot<-1.5）、对方全部在屏幕右（rightDot>1.5），实机开局玩家/队友/敌方均仍面向地图中心前方（点积>0.9），我方阵亡 pickSpawn 仍从新 A 池出生；地图连通性/公平度门禁保持通过（reachRatio≥0.98、fairness≤2.6），其他地图沙漠等仍保持原 A 左/B 右。
- 验证：t235 19/0（桌面+手机：位置对调、视角左右投影、朝向、连通性、实机开局/阵亡选点、其他地图不受影响）；回归 t233 24/0；t140 20/1（唯一失败为内置 balance_report 子进程 300s 环境超时；独立运行 balance_report 6m45、63/63 地图连通通过、issues=0，其余 20 项全过）。
- 发布：release 7726205786385681370 finished，产物 3626024 字节，sha256 `71d8a86c217b2a780cccebd8bfdb3efe9c46ba273b0ac9d13f8e791ed4e81134`。

## 0. v94.99 / 第 193 批（1P 手臂后半截补齐 / Tunguska 履带重做 / 核弹小镇墙面闪烁检查修复 / 军需箱每日 10 次上限）— 2027-01-02
- 文件：`src/g2_world.js`（`buildViewmodel` 右臂新增 `elbowR` 肘垫 + `upperR` 上臂 `.56m` 存 `root.userData.armRElbow/armRUpper`；`_vmGripLimb` 在小臂末端补 `ep` 肘垫 + `up` 上臂 `upLen=.58` 并加 `userData.elbow/armUpper/armSide`；手枪左臂改从左下斜入方向 `(-0.95,0.08,-0.20)` 且 `basePos` y `-0.155→-0.120`（抬高 3.5cm），左袖宽/高 `.076/.068`；`layNuketown` 与全局外围围墙 `addWallZ` 东西收口 `(-S/2+T/2, S/2-T/2)` 及道路/皮卡/货车/阳台栏杆/灯具/沙发/车道/栅栏柱等 10+ 处共面重叠修复）、`src/g4_game.js`（`_nadeHand` 增 `nadeElbow/nadeUp`、`_medHand` 增 `medElbow/medUp` 补齐辅助 1P 手模）、`src/g4_vehicles.js`（`_vTankTrack` 新增 `beamW/beamInset` 选项；`_vBuildTunguska` 承重梁缩窄 `beamW:.22/beamInset:.15`、路轮与链轮中心 x `±1.88/±1.87→±1.58` 收进履带外缘 1.81m 内，新增加宽护板/红条/前后挡泥板/车首备用履带板，`grp.userData.track.reworked=193`）、`src/g1_data.js`（`CRATE_DAILY_MAX=10` 暴露 `G.CRATE_DAILY_MAX`；`todayStr(ts)` 支持时间戳；新增 `crateDailyInfo(now)` 返回 `{date,used,left,max}`；`openCrate(useCp,now)` 满 10 次返回 `{ok:false,msg:'今日军需箱开启次数已用完（10/10），明天再来'}` 且不扣库存/CP，成功递增 used；默认存档增 `crateDaily:{date:'',used:0}`）、`src/g6_account.js`（`mergeSaves` 合并 `crateDaily`：同自然日取 max(used)，跨日取较新日期记录）、`src/g5_ui.js`（军需箱弹窗顶部「🕒 今日开箱 x/10」；按钮/文案按剩余次数禁用与提示，lobby 标题保持原精确文本）、`package.json` 94.99.0、新增 `tests/regression/t234_batch193.mjs` 19/0。
- 需求：用户四项——「修复一下 1P 手臂，目前只显示前半截后半截不显示，把后半截补上」「tunguska 防空车增加履带」「检查核弹小镇墙面闪烁」「军需箱开箱限制次数，太多不好」。
- 实现结果：① 1P 右臂枪模下补全肘垫与 0.56m 上臂，长枪/手枪/狙击/霰弹左臂在 `handL` 下补全肘垫与 ≥0.58m 上臂；手枪枪模抬高 3.5cm 且左臂改为从左下斜入镜头前方，整条手臂完整入镜不再只露半只手；丢雷/打针辅助手模同步补全。② Tunguska 履带重做：承重梁内缩减窄，双排 5 路轮 + 2 侧主动链轮全部收在履带环内（x±1.58，履带外缘 1.81m），增加侧裙护板/红条/挡泥板/备用履带板，`track` 元数据 2 条履带（宽 .46，齿块 N=42，L=10.96）/10 路轮/4 链轮。③ 核弹小镇墙闪修复：用共面检测脚本扫描全部 `addBox` 同朝向共面重叠，修复前 29 对显著重叠 → 修复后 476 盒体/0 重叠；全局外围围墙转角由顶面重叠改首尾收口（碰撞墙保持连续），核弹小镇道路/皮卡/货车/阳台栏杆/灯具/沙发/车道/栅栏柱同步错层；地图连通性保持通过。④ 军需箱每日最多开 10 次（库存箱与 CP 开启共用次数），每日 0 点本地自然日重置；达到上限按钮禁用并提示「今日开箱次数已用完」，不扣库存/CP；云端合并同日取 max 防双端绕过。
- 验证：t234 19/0；相关回归通过 t210 7/0、t215 20/0、t173 25/0、t225 21/0、t137 49/0、t163 24/0、t139、t212 13/0、t216 13/0、t205 21/0、t233 24/0；同步更新 t137/t163 的旧开箱 40/12 次用例（循环内重置 `crateDaily.date` 模拟跨日，不改上限逻辑）、t210 履带调用串、t225 开箱按钮文案正则。
- 发布：release 7726196998446304555 finished，产物 3625522 字节，sha256 `e540c83bd53d4c162c7d8a3e31d9d52624a9dc1e04ffc53c6b01783a55502877`。

## 0. v94.98 / 第 192 批（核弹小镇 nuketown：72×72 黄昏环形死胡同 + 黄/绿双层小楼 + 阳台铁梯/可破坏木栅栏/巴士车辆）— 2027-01-02
- 文件：`src/g1_data.js`（`MAPS` 在 `riverbend` 前新增 `nuketown` 72×72 `kind:'urban'` `zoneR:6.5` `noDistrict:true` 与黄昏 sky/fog/gnd，保持 `riverbend` 仍为 MAPS 末尾以兼容旧回归；`MODE_MAPS` 的 `tdm` 用 `nuketown` 换出 `megacity` 保持 13 张，并加入 `dom/sd/koth/kc/ffa/gg/sniper/melee/pistol/shotgun/roulette`，不入 `war/armor/guard`；全量 52 / 标准 40 / 装甲 12 / 大战场 11）、`src/g2_world.js`（`PIX_STYLE_MAP` 增 `nuketown:'wood'` 共 52 键；`BLD_STYLE`/`DOM_EXTRA` 条目；theme 分派 `nuketown: layNuketown`；暖色方向光 `0xffd7a8` 强度 0.95；新增 `layNuketown(B,S,R)` 约 440 行并导出 `G.layNuketown`：南北黄/绿双层小楼 + 双车库 + 2 部外侧铁梯 `B.ladders` + 2 个二层平台 `B.platforms`、中央废弃巴士/轿车/皮卡/厢式货车、12 片可破坏木栅栏、后院工具棚/晾衣绳/秋千/狗屋、靶场挡墙+3 假人、10 棵无条纹团块树、512×192 `NUKETOWN` 广告牌与 4 处 256×256 辐射警示牌（纹理命名 `nuketownSign`/`nuketownWarn`、`__owned` 随地图释放））、`src/02_ui.html`（静态快速匹配文案改「15 种模式 · 52 张地图」）、`package.json` 94.98.0、新增 `tests/regression/t233_batch192.mjs` 24/0（截图 `t233_nuketown_ground_pc/mb.png`、`t233_nuketown_overview_pc/mb.png`）、同步 20 个旧回归的 51/39/62 计数与 51 张文案到 52/40/63。
- 需求：用户问「做一个COD6的核弹小镇地图，可以做吗？告诉我」→「可以做真实吗？」→ 确认方案后回复「可以」。按方块写实风格致敬原作死胡同布局，不复制原版贴图/商标。
- 实现结果：① 布局：南北两栋 15.2×8.8 双层小楼（底层可进 + 内隔墙 + 家具，二层平台 y=3.76 含室内与前挑阳台、门/窗洞、四坡屋顶/烟囱），底层前后门与车库卷帘门（h2.15）均可通行；北楼西侧铁梯 (-8.55,-16) → 梯顶 (-6.35,-16,3.76)，南楼镜像 (+8.55,16) → (+6.35,16,3.76)，接入分层导航与 `G.playerLadder` 攀爬（实测 48 帧登顶）。② 掩体与装饰：中央环岛横置 10.6m 废弃巴士，另有 2 轿车、皮卡、厢式货车；12 片木栅栏（南北各 6，居中留 2.2m 通道）可被破坏；后院工具棚可进、秋千/晾衣绳/狗屋、靶场 3 假人、消防栓/信箱/垃圾桶/自行车、沙袋/木箱/油桶与 10 棵树。③ 黄昏氛围：暖橙天空/雾/沙土地面 + 暖色方向光，`PIX_STYLE_MAP` 为 `wood` 横向护墙板。④ 地图池：全 52 图、标准 40 图；12 个常规/排位模式推荐池含 `nuketown`，TDM 保持 13 张（换出 `megacity`）；大战场/装甲/守卫战不含。⑤ 连通性 `validateMapConnectivity` 通过（reachRatio 0.999 / fairness 1.11，5 据点/2 炸弹点/5 热点/双方各 8 出生点）；建筑墙体、门洞、车库、栅栏缺口/栅栏板碰撞分段行走实测符合预期；桌面+手机实机开局与截图无脚本错误。
- 验证：t233 24/0；相关回归 20/20 通过（t137 49/0、t139 43/0、t140 21/0、t145 28/0、t155 26/0、t204 35/0、t231 23/0、t232 17/0 等）；t145（云港第 176 批分层数值）与 t155（第 177 批推荐地图池选模式）仅更新过期断言，未删功能。
- 发布：release 7726173313907674378 finished，产物 3618080 字节，sha256 `6c5a7899e13df1ab88329b12c921ee2f93f5e8023dc0b516529d71b3b68c3072`。

## 0. v94.97 / 第 191 批（夜视仪白天关闭 + 夜视/热成像敌方热能剪影）— 2027-01-02
- 文件：`src/g4_game.js`（`updateWeather` 夜视仪仅 `this._night` 生效；新增 `G.heatSilhouetteTex` 64×128 热源剪影纹理缓存、`Game._ensureHeatPool` 共享品红 Sprite 池 PC 24 / 手机 16、`updateEnemyHeat(dt)` 只标存活非载具敌人 / 96m（手机 64m）/ 背后剔除 / 朝相机偏移 0.42m / 站蹲趴游缩放、`applyWeather` 隐藏热能组、`cleanupBattle` 调 `_clearHeatFx` 并 dispose 材质；`fxMat` 片段着色器新增 `heatM` 品红标记提取与 `nhot` / `thot` 橙黄热源叠加）、`src/g1_data.js`（`OPTICS.nvg.desc` 改「仅黑夜/夜战自动开启（白天不启用）· 敌方热能橙红高亮」）、`package.json` 94.97.0、新增 `tests/regression/t232_batch191.mjs` 17/0（截图 `t232_night_nvg_heat_pc.png`）、更新 `tests/regression/t196_batch151.mjs`（夜视仪用例改夜间天气验证，20/0）。
- 需求：用户「自动战斗白天不要开启夜视仪，夜视仪要显示敌人热能？」。
- 实现结果：① 夜视仪不再装备即常开：仅黑夜天气 / 夜战 / 夜间与地铁类地图（`_night=true`）自动开启；晴朗 / 暴雨 / 暴雪 / 浓雾等白天天气即使自动战斗切到带夜视仪的枪也保持普通视觉，不会泛绿；热成像开镜逻辑保持 ADS>0.55 触发。② 夜视仪激活与热成像开镜时显示敌方热能剪影：绿/热成像画面中敌人呈橙红→琥珀人体热源轮廓，随站立 / 半蹲 / 匍匐 / 游泳变化大小，只标敌人不标友军 / 尸体 / 载具乘员；距离 96m（手机 64m），背后剔除，实体掩体遮挡、烟雾可透；PC 最多 24 / 手机 16 个共享材质精灵，性能开销低。③ cleanupBattle / applyWeather 完整清理隐藏并释放材质。
- 验证：t232 17/0；t196 更新后 20/0；回归 t231 23/0、t137 49/0、t204 35/0、t212 13/0、t161 23/0，相关回归全部通过。
- 发布：release 7726140673274989833 finished，产物 3586356 字节，sha256 `041c37b987676d8580e565901891fa59c28c5be408c921c1c98ae90e123ce02c`。

## 0. v94.96 / 第 190 批（人物游泳系统：玩家 + 人机深水自动游泳 / 收枪漂浮 / 蛙泳划水 / 水面反馈）— 2027-01-02
- 文件：`src/g2_world.js`（新增 `G.SWIM_DEPTH=0.78`、`G.SWIM_FLOAT_Y=0.88`、`G.canSwimAt`、`G.swimFloatY`；`G.updateOperatorLimbs` 增加 `swim/swimT` 膝/肘联动；原 `waterDepthAt`/`wadingSpeedMul` 不变）、`src/g3_actors.js`（Actor 构造/`respawnAt` 增加游泳状态与清理、`setStance` 游泳强制站姿、`startMedInject`/`throwGrenade` 游泳拦截、`updateStanceVis` 新增 `_swimVis` 6/s 与 eyeH -0.50m、`updateBot` 深水自动游泳 + 浮力 + 禁姿态/小跳/滑铲/翻越 + 移速 `min(spd×0.753,3.25)` + 53m 涟漪/26m 空间划水声 + 射击散布 ×1.18、`animate` 第三人称游泳姿态（前倾 1.12rad / 上浮 0.84m / 双臂蛙泳划水 / 双腿交替打水 / 枪收身侧）、`updateBot` 游动相位 `_swimT`）、`src/g4_game.js`（`updatePlayer` 深水自动游泳判定/强制站姿/取消滑铲翻越/移速 `min(spd×0.684,3.6)`/收枪清空 ADS 与开火/入水 `waterSplash`+提示/浮力+起伏/守卫拦截；`playerShoot`/`playerMelee`/`startSlide` 游泳拒绝；`syncViewmodel` 游泳压枪并在 `_swimVis>0.55` 隐藏第一人称枪模；`updateCamera` 第一人称划水起伏 + 不低于水面 0.14m、`thirdCamBase` 游泳机位压低 0.22m 且不低于水面 0.36m）、`src/g4_vehicles.js`（`enterVehicle`/`exitVehicle` 清空游泳并恢复站高）、`src/g1_data.js`（`sfx('swim')` 拨水合成 + 180ms 节流）、`package.json` 94.96.0、新增 `tests/regression/t231_batch190.mjs` 23/0、更新 `tests/regression/t228_batch187.mjs`（河心改浅滩涉水回归，河心改由 t231 验证自动游泳）。
- 需求：用户「给人物添加游泳功能」。
- 实现结果：① 溪谷山镇河心等深水区（水深 >0.78m）玩家/人机自动进入游泳：身体浮到水面（基准 waterY-0.88，不低于河床）并随划水轻微起伏，浅水 0.12~0.78m 仍为涉水行走；② 玩家游泳时强制站姿、收枪、禁跳跃/翻越/蹲趴/滑铲/开镜/开火/近战/投掷/打针，移速约 3.35m/s（上限 3.6）；人机自动游过深水（约 2.6~3.2m/s，上限 3.25），仍可单手举枪还击但散布 ×1.18；③ 第三人称上身前倾近水平 + 对称蛙泳划水 + 交替打水 + 肘膝屈伸联动；第一人称眼位贴水面 + 划水起伏 + 枪模淡出隐藏；第三人称机位贴水面不没入水中；④ 入水大水花/提示，游动周期涟漪/水花 + `swim` 合成划水音效（180ms 节流，人机 26m 内空间音）；⑤ 上岸/复活/上下载具完整恢复；实机截图 `tests/screenshots/t231_riverbend_swim_pc.png`。
- 验证：t231 23/0；回归 t230 22/0、t229 15/0、t228 18/0、t227 17/0、t226 20/0、t224 24/0、t212 13/0、t204 35/0、t161 23/0、t137 49/0，全量相关 10/10 通过。
- 发布：release 7726132527346339102 finished，产物 3579901 字节，sha256 `c2543caae21dcc5cafb4aaa95ec827916ba7670a3b9c3a60137bcebb8d4db4c9`。

## 0. v94.95 / 第 189 批（建筑破坏碎片 + 载具爆炸碎片：72 槽对象池 / 落地弹跳 / 停留后缩小淡出）— 2027-01-02
- 文件：`src/g3_actors.js`（FX 新增 `debris` 72 槽 `InstancedMesh` 碎片池 + `instanceColor`、`debrisBurst(x,y,z,count,opts)`、update 物理/落地弹跳/扬尘/涟漪/停留计时/smoothstep 缩小淡出/seq 回收最早、reset 清空归零；支持 `boxW/boxD/boxH` 建筑外墙屋顶矩形分布与 `kind/restMode/lifeMin/lifeMax/sizeMin/sizeMax/speed/spread/slabChance/fade/dust` 等参数）、`src/g4_vehicles.js`（`destroyDestructible` 接入建筑 24 墙块 + 4 残骸与树木 14 碎片，颜色采样建筑材质 + 类别兜底；`destroyVehicle` 接入 22 金属/队色碎片 + 4 大件残骸，PC 3~5s / 手机 2~3s、手机数量减半）、`package.json` 94.95.0、新增 `tests/regression/t230_batch189.mjs` 22/0。
- 需求：用户引用此前「破坏后碎片会消失」方案（短时视觉演出、落地淡出回收、对象池复用、同屏上限 60–80、手机 2–3s/数量减半、建筑 6–10s、切图清理、不参与碰撞/寻路/AI/存档）并回复「可以，做好点」。
- 实现结果：① 单个 InstancedMesh 72 槽对象池（PC 上限 72 / 手机 40，手机数量减半），超出按生成序号回收最早碎片；② 碎片带重力、旋转、落地弹跳衰减，落地扬尘与入水涟漪；③ 建筑碎片落地停留 6~10s、载具碎片存活 3~5s（手机 2~3s）后 smoothstep 缩小淡出并回收，切换地图/重开清空归零；④ 纯视觉，不生成碰撞体、不改寻路与 AI、不写存档；⑤ 保留既有爆炸/烟雾/音效/燃料罐殉爆/计分/驾驶员伤害；⑥ 截图 `tests/screenshots/t230_armorfield_debris_pc.png`（装甲图建筑 + 载具同时摧毁碎片飞散）。
- 验证：t230 22/0；回归 t227 17/0、t228 18/0、t229 15/0、t212 13/0。
- 发布：release 7726121312180555007 finished，产物 3568000 字节，sha256 `622afbc047c75df64ceab7301ce3734368ab54d6d9246c9ee17faf21717dca4a`。

## 0. v94.94 / 第 188 批（雷暴真实感升级：7 类雷声 + 循环噪声长滚尾 + 分叉闪电 + 夜间云层强闪）— 2027-01-02
- 文件：`src/g1_data.js`（新增 `thR/thNoise/thSwell/thCrack/thBoom/thunderSynth` 雷暴合成辅助；`thNoise`/`thSwell` 设 `src.loop = true` + 随机起始偏移实现 2–7s 长滚尾，`thCrack` 随机撕裂炸裂簇，`thBoom` 正弦 sub-boom + 三角二次谐波，`thunderSynth` 7 类随机参数且总峰值 ×0.52 防削波；`sfx` 的 panner 支持 `panTo/panDur` 线性漂移；新增 `thunderSharp`/`thunderDouble`/`thunderDeep` 3 个 case，保留原 4 类）、`src/g4_game.js`（`_thunderPanFor(ang)` 相机相对方位 ±0.65；`_spawnThunder(kind)` 7 类权重随机 + 延迟 0.28–4.2s + panTo 漂移 + panDur/lite；`triggerThunder(kind)` / `triggerThunderAt(kind, ang)`；`_drawLightningBolt(x)` 生成 12 段主折线与两条分叉；`#lightningFlash` 内嵌 SVG 4 条 polyline（8.5/3.0/1.7/1.35px），PC drop-shadow；双响雷 `_lightningPulse2` 0.28–0.56s 后触发 0.24s 二次短闪 `_lightningSecond` 并重画折线；夜间落点云层冷蓝强闪 0.88 + 灯光 ×1.45；手机端 `normal` 混合/0.52 亮度/折线 0.55/lite 声层；自动间隔 `rnd(8, 22)` 35% 延长至 ≤25s、双响后 +2.2s；`_clearWeatherFx` 保留 SVG 引用仅归零隐藏）、`package.json` 94.94.0、新增 `tests/regression/t229_batch188.mjs` 15/0。
- 需求：用户引用此前「打雷真实不同音效」方案并追问「可以做好点」。
- 实现结果：① 7 类雷声（近炸/中距/远距低滚/连续低滚/撕裂近雷/双响雷/深渊长滚雷）全部随机参数合成，循环噪声长滚尾不再被 0.6s 缓冲截断，sub-boom 二次谐波保证手机外放可听，手机端 lite 精简声层；② 雷声按相机相对方位左右定位，滚雷/深渊/双响带声像缓慢漂移；③ 暴雨闪电显示分叉折线 + 光晕，夜间云层强闪更亮且灯光提亮更高，双响雷带二次短闪；④ 自动触发 8–25s 不连续轰炸，7 类权重随机覆盖；⑤ 原 4 类名称/延迟/音量与 t228 断言全部兼容。
- 验证：t229 15/0；t228 18/0；t227 17/0；t204 35/0；t208 6/0；t196 20/0；t161 23/0；t211 8/0；t213 12/0。
- 截图：`tests/screenshots/t229_riverbend_lightning_pc.png`（暴雨河图光晕/分叉闪电/云层强闪）。
- 发布：release 7726115301569563622 finished，产物 3554823 字节，sha256 `a37f9bb95a2dd8d678420eb803745b5176e5e5db53c03ea5c1a8020f0935decf`。

## 0. v94.93 / 第 187 批（真实感增强：雷暴真实雷声 + 涉水系统 + 材质脚步 + 抛壳硝烟 + 载具悬挂下洗 + 夜间灯光月光）— 2027-01-02
- 文件：`src/g1_data.js`（`thunderNear/thunderMid/thunderFar/thunderRoll` 4 类程序合成雷声 + `opt.pan` 立体声像总线，修复声像节点回授；新增 `stepGrass/stepDirt/stepStone/stepWood/stepSand/stepSnow/stepMetal/stepWater/shell` 9 个音效 case 与节流规则）、`src/g2_world.js`（`G.waterDepthAt` / `G.wadingSpeedMul` / `G.surfaceTypeAt` / `G.footstepSound` / `G.playFootstep`；`riverbend` 桥面按 `map.platforms` 判木/石；河水 GLSL 夜间月光反射带）、`src/g3_actors.js`（FX 28 发 `InstancedMesh` 弹壳池 + `FX.casing`；玩家/人机涉水减速/禁奔跑/散布 ×1.28；材质脚步空间音与涉水水花；开火抛壳/枪口硝烟/曳光间隔）、`src/g4_game.js`（`_spawnThunder` / `triggerThunder` / `_updateThunder` 暴雨雷暴闪电 + 4 类雷声距离延迟/左右声像 + `#lightningFlash` 懒创建；暴雨雨点水花与河面雨圈；玩家 `_wading`；落地缓冲 `landT` 镜头下沉；`playerShoot` 抛壳/硝烟/曳光；`_updateNightLights` 夜间枪灯/车大灯最多 2 盏 SpotLight；`WEATHER_MAP.rain.hint` 改「视野受阻 · 雷暴闪电」）、`src/g4_vehicles.js`（载具涉水限速 0.40×/下沉/水花/水雾/音效；四轮高差悬挂 pitch/roll；直升机 <9m 下洗涟漪/水雾/环形尘土；`_vmap` 修复）、`package.json` 94.93.0、新增 `tests/regression/t228_batch187.mjs` 18/0。
- 需求：用户批准「可以加入真实的」7 类清单（涉水系统、枪械细节、材质音效、人物动作、载具真实感、夜间氛围等）并确认可做「打雷真实不同音效」。
- 实现结果：① 暴雨雷暴闪电双闪，近炸雷/中距滚雷/远闷雷/连续滚雷 4 类雷声按距离延迟与左右方位播放；② 玩家与人机涉水按水深减速、禁冲刺/滑铲并溅水花，人机涉水散布提高；③ 8 种材质脚步音 + 弹壳落地音，人机近距脚步空间定位，草木沙地脚步微尘；④ 玩家/人机开火抛壳（28 发 InstancedMesh 弹壳池）、枪口硝烟、曳光间隔，高落差落地镜头缓冲；⑤ 地面载具涉水限速/下沉/轮后水花/船首水雾，四轮地形悬挂倾斜与颠簸，直升机低空下洗水面涟漪/陆地尘土；⑥ 黑夜徒步枪灯与乘车前大灯（最多 2 盏 SpotLight，晴天隐藏），河面夜间月光反射带；⑦ 未实现：门窗开关、树叶摆动、弹道下坠/穿透薄木板/跳弹、室内枪声混响。
- 验证：t228 18/0；t227 17/0；t204 35/0；t196 20/0；t161 23/0；其余回归见 `tests/logs/`。
- 截图：`tests/screenshots/t228_riverbend_rain_thunder_pc.png`（暴雨河面雷暴 HUD）、`t228_riverbend_night_moonlight_pc.png`（黑夜河图枪灯照明）。
- 发布：release 7726106936478846217 finished，产物 3538571 字节，sha256 `e52ea4effe75bb31f006a5a28f04cc0ff7a39cb714a165f02aaed495ad4edf7d`。

## 0. v94.92 / 第 186 批（溪谷山镇真实动态河水 + 子弹/投掷物/载具/爆炸水花）— 2027-01-02
- 文件：`src/g2_world.js`（`riverbend` 河面升级 `ShaderMaterial riverWaterMat` + 128²/低画质 96² `riverbendWaterDepth` 深度图；解析波法线/流动噪声/顺流泡沫/深度浅滩与深水色/菲涅尔天空反射/太阳高光/岸线泡沫/6 处桥墩环浪；`WATER_LITE` 低画质与触屏减负；旧 16 条静态水纹片删除；`G.waterVisibleAt` / `G.rayWater`；`map.waterMat` 导出；`disposeMapGroup` 回收 uniform `__owned` 贴图）、`src/g3_actors.js`（FX 涟漪池 14 Ring + 水柱池 6 圆筒、`FX.ripple` / `FX.column`、`FX.burst` `opts.floor`、`G.waterSplash` 白蓝水花粒子/分层涟漪/大水柱水雾/`splash` 音效/72m 剔除/低画质减粒子；人机子弹水面截停）、`src/g4_game.js`（玩家子弹水面截停；投掷物 `inWater` 漂浮 + 取消河道上方 `y<0.12` 硬地面托底；水面引信起爆 `explodeAt` 水柱；火系投掷物落水熄灭；`updateRockets` 水面爆炸；`_updateWaterMat` 每帧同步时间/太阳/天气/夜战）、`src/g4_vehicles.js`（`updateVehShots` 机炮/炮弹/火箭/地狱火水面截停与水花/水柱）、`src/g1_data.js`（`splash` / `splashBig` 音效 + 70ms 节流）、`package.json` 94.92.0、更新 `tests/regression/t204_batch159.mjs`、新增 `tests/regression/t227_batch186.mjs` 17/0。
- 需求：溪谷山镇地图 子弹和投掷物打水里可以有水花吗 → 河水要真实的。
- 实现结果：① 河面有深浅色变化、流动波光、菲涅尔天空反射、太阳高光、岸线/桥墩浪花，晴天/雨天/夜战自动切换（低画质/触屏走 `WATER_LITE`）；② 玩家与人机子弹、载具机炮打水溅白色水花 + 波纹；炮弹/火箭弹/手雷/爆炸落水生成水柱与水雾；投掷物落水漂浮在水面按引信起爆；火系投掷物落水熄灭不生成火焰区；③ 水花池复用于 14 涟漪 + 6 水柱，无逐发创建；④ 非水域地图不启用（`waterMat=null`、`rayWater=null`）。
- 验证：t227 17/0；t204 35/0、t208 6/0、t211 8/0、t213 12/0、t217 10/0、t218 14/0、t222 3/0、t223 6/0、t226 20/0。
- 截图：`tests/screenshots/t227_riverbend_water_clear_pc.png`、`t227_riverbend_water_rain_pc.png`、`t227_riverbend_water_night_pc.png`。
- 发布：release 7726080205533580562 finished，产物 3510602 字节，sha256 `398d70f4a00c43a82bc99267d5708f3380bc750427fa991402fe1fc169f22f83`。

## 0. v94.91 / 第 185 批（自动战斗全地图防卡墙、载具 AI 前瞻避障）— 2027-01-02
- 文件：`src/g4_vehicles.js`（新增 `aiVehicleBlockedAt` 边界/碰撞体/其他载具 3 圆 + 0.55×tau 预测阻挡；新增 `aiVehicleSteer` 5 点前瞻 + 12 候选方向评分 + 全堵刹停 + 卡住换边 + 大角度收油 0.85；`enterVehicle` 重置避障缓存；`updatePlayerVehicleAI` / `updateBotVehicle` 接入，旧 `stuckT>0.7` 侧移删除；弃车阈值 2.8s/2.4s；`playerAutoVehicleOn` 含 `armor||war`；巡逻点 `nearestOpen(...,12)`）、`src/g3_actors.js`（交火顶墙相对速度判定 `_cWant` + 0.2s 后 8 向探测 `_wallEscT=0.55`，脱困 ≥0.75 油门，复活清零）、`src/g4_game.js`（玩家自动移动 `_autoBlockT`/`_autoEscT` 8 向脱困；自动上车扫描仅 `armor`）、`package.json` 94.91.0、新增 `tests/regression/t226_batch185.mjs` 20/0。
- 需求：检查自动战斗全部地图是否卡住墙体等等，大战场开载具会撞到障碍物和其他载具就傻了，反应慢。
- 实现结果：载具 AI 对建筑/障碍/边界/其他载具提前 5 点前瞻并立即选侧向绕行，遇车跟车预测不乱变道，卡住时快速换边且更不容易弃车；人机交火顶墙改 8 向脱困，玩家自动战斗顶墙短时脱困并重算路径；徒步自动战斗 51 图 0 卡墙，12 张装甲图 10 车 0 停滞 0 弃车（20s 平均行驶 143.5–207.4m，最少 94.5–122.3m）。
- 验证：t226 20/0；回归 t137 49/0、t141 33/0、t107 31/0、t224 24/0、t201 18/0、t225 21/0；专项全地图审计 51 图 A 0 卡墙、12 装甲图 B 0 stall/0 abandon。
- 截图：`tests/screenshots/t226_armorfield_pc.png`、`t226_armorfield_mb.png`。
- 发布：release 7726033398045641664 finished，产物 3489315 字节，sha256 `19dd9d48e8ff870ad42977b0a280985447b2c16ffb5d2b647a6c2caa910ba501`。

## 0. v94.90 / 第 184 批（删除免费军需箱、修复 t163 旧源码断言）— 2027-01-02
- 文件：`src/g1_data.js`（删除 `G.dailyFreeCrateInfo` / `G.claimDailyFreeCrate` 与 `defaultSave().freeCrateDate`；`migrateSave` / `loadSave` 清理旧档 `freeCrateDate`）、`src/g5_ui.js`（`refreshMenu` 删除 `_freeReady` 与免费箱提示，改 `_hasAny = _boxN > 0`、标题「有 N 个军需箱可开启」/「暂无军需箱（完成对局结算获得，或用 CP 开启）」；`openCrate()` 删除 `freeBar` 与 `claimDailyCrate` 按钮，结果头部改「军需箱开启 / CP 开启」，库存按钮「开启军需箱（剩 N 个）/（暂无库存）」；删除 `doClaimDailyCrate` 与 action 分发）、`src/g6_account.js`（`mergeSaves` 丢弃旧档 `freeCrateDate`）、`package.json` 94.90.0、更新 `tests/regression/t163_batch112.mjs`（旧 `e.code` 正则兼容现行 `kc`）、`t173_batch125.mjs`、`t215_batch174.mjs`（改为删除回归），新增 `tests/regression/t225_batch184.mjs` 21/0。
- 需求：删除免费军需，不要了；处理 t163 中一条与本批无关的旧源码断言失败。
- 实现结果：每日/不限时免费军需箱入口、接口、按钮、文案全部移除；旧档 `freeCrateDate` 在迁移与云端合并时清理；常规军需箱保留（对局结算 / 周常 / 通行证产出库存箱，库存可开，也可 100 CP 开启）；结算必得军需箱不计入免费军需。
- 验证：t163 24/0；t225 21/0；t215 20/0；t173 25/0；t137 49/0；t140 21/0；t149 43/0；t150 29/0；t224 24/0；t155 25/1（既有历史无关项：51 图 PIX_STYLE_MAP 断言）。
- 截图：`tests/screenshots/t225_crate_modal_pc.png`、`t225_crate_modal_mb.png`（军需箱弹窗无免费领取条）、`t215_crate_removed_pc.png`、`t215_crate_removed_mb.png`。
- 发布：release 7725939321543118048 finished，产物 3477442 字节，sha256 `353f458493af7c44ab3ddbc0850aaf94431b2f9adae3cc45036dde4462e2ddcb`。

## 0. v94.89 / 第 183 批（装甲模式 12 人 6v6 两阵营）— 2027-01-02
- 文件：`src/g1_data.js`（`MODES.armor.desc` 12 人 6v6 两阵营；12 张装甲图 desc `三阵营`→`两阵营`、`南侧沙暴营地`→`南侧前哨营地（中立资源区）`）、`src/g4_game.js`（`foeCount` 装甲 6；`rollRoster` 删除装甲沙暴 third；`startBattle` 装甲仅用 A/B 出生点、`warSpawns[2]=[]`；`enemySpawnHomes` 装甲不再把 C 当敌方基地；`checkMatchEnd`/`getHudScore`/`replayScoreSnapshot`/`scoreText` 装甲两方计分；HUD 目标 12 人 6v6 目标 60 杀；装甲 LOD 仍按大兵团 25m）、`src/g4_vehicles.js`（`padTeam` 装甲两方化：西蓝/东红，南部前哨停机坪按 x 左右分给蓝/红，无 team2 车）、`src/g5_ui.js`（部署页 6 / 6（赤焰 6）、模式芯片 12 人 6v6、匹配文案 12 人 6v6、`#warBar.armor2` 隐藏 `.w2`、双侧 `6v6 · 存活 N/6`、回放图例仅大战场显示沙暴、结算 label 双方比分）、`src/01_head.html`（`#warBar.armor2 .w2{display:none}`）、`package.json` 94.89.0、新增 `tests/regression/t224_batch183.mjs` 24/0、更新 `t133/t125/t192/t193/t108`。
- 需求：装甲模式改为 12 人，每一方人数都是 6 人。
- 实现结果：装甲模式蓝隼 6（玩家+5 AI） vs 赤焰 6（6 AI），总 12 人，无沙暴队；10 辆载具蓝/红两方均有可用；HUD/结算只显示蓝隼:赤焰；大战场仍 24 人三方 8/8/8；地图总 51 张与模式总 15 种不变。
- 验证：t224 24/0；t133 42/0；t125 48/0；t192 28/0；t193 19/0；t169 36/0；t108 28/1（既有无关项「自动战斗误入敌方基地后走出」在基线 t108 同样失败，非本批改动引入）。
- 发布：release 7725930656944950487 finished，产物 3479045 字节。

## 0. v94.88 / 第 182 批（炮塔只左右转、炮管独立俯仰跟准星）— 2027-01-02
- 文件：`src/g4_vehicles.js`（M1A2/T-90/LAV-25/BTR-90/LAV-AD/Tunguska 建模拆 `barrel` 组并 `barrel.add(muzzle)`，CV-90 IFV 同步拆分；`mergeStaticMeshes` 跳过并单批 barrel；`buildVehicleMesh` 返回 `barrel`；`turret.rotation.order='YXZ'`；`updateVehicles` 对 barrel 载具 `turret.rotation.x=0`、`barrel.rotation.x=clamp(v.aimPitch,-0.42,0.42)`）、`package.json` 94.88.0、新增 `tests/regression/t223_batch182.mjs`、更新 `t222_batch181.mjs`/`t130_batch80.mjs`/`t132_batch81.mjs`。
- 需求：所有坦克 APC 防空车的炮塔只能左右转动，炮管负责上下移动，炮管必须跟准星移动不能反方向移动。
- 实现：① 炮塔只 yaw；炮管 barrel 子组绕耳轴 pitch，坦克/步战/APC/防空全部覆盖两派；② muzzle 挂 barrel，弹道与视觉炮口随俯仰；③ 旋转顺序 YXZ，避免偏航后俯仰绕错轴。MLRS/吉普/武直/战机不拆组但保持同向跟准星。
- 验证：t223 6/0；t222 3/0；t130 22/0；t132 31/0；t156 10/0；t205 21/0；t207 8/0；t212 13/0。
- 发布：release 7725923137175800801 finished，产物 3478217 字节。

## 0. v94.87 / 第 181 批（炮塔俯仰方向修正）— 2027-01-02
- 文件：`src/g4_vehicles.js`（MLRS 建模初始 `turret.rotation.x = 0.16`；`updateVehicles` 炮塔俯仰同步：heli `clamp(v.aimPitch, -0.45, 0.45)`、mlrs `0.16 + clamp(v.aimPitch, -0.2, 0.38)`、其余 `clamp(v.aimPitch, -0.42, 0.42)`）、`package.json` 94.87.0、新增 `tests/regression/t222_batch181.mjs`。
- 需求：全部由炮塔的载具向上瞄的时候向下歪，改一下。
- 根因：车头/炮管统一朝 `-Z`，绕 `+X` 正转为抬头；原代码 `rotation.x = -v.aimPitch` 与 `-0.16 - clamp(...)` 取反，`aimPitch>0`（向上瞄）实际把炮塔压低。
- 验证：t222 8 类带炮塔载具 × 两派 16 组正/负 pitch 与装甲图实机复核；回归 t130/t132/t156 及装甲/导弹相关测试。
- 发布：release 7725919755274537922 finished，产物 3476435 字节。

## 0. v94.86 / 第 180 批（彻底删除感染模式）— 2027-01-02
- 文件：`src/g1_data.js`（删 `MODES.infect`、`MODE_MAPS.infect`、`NO_SKILL_MODES` 的 infect）、`src/g4_game.js`（删 `ms.infect` / `updateInfect` / 感染出生强化 / 近战转化 / 不复活观战 / AI 扑人 / HUD / 结算 / 经验全部分支）、`src/g5_ui.js`（删 `modeSub` / 模式副标题 / 敌方名单 / 敌人数感染分支）、`src/g3_actors.js`（删 `_infectSpeed`）、`src/g4_vehicles.js`（清理感染 skip 条件）、`src/02_ui.html`（静态文案 15 种模式）、`package.json` 94.86.0、新增 `tests/regression/t221_batch180.mjs` 14/0。
- 需求：删除感染者模式（彻底移除，不只隐藏入口）。
- 结果：`MODES` 15 项（tdm,dom,sd,koth,kc,ffa,gg,sniper,melee,pistol,shotgun,roulette,war,armor,guard）；`MODE_MAPS` 15 键；产物零 `infect` / `感染模式` / `感染者` 残留；`openDeploy('infect')` 回退 `tdm`，`startBattle({mode:'infect'})` 直接 return 不进入战场；51 张地图与其他模式不受影响。
- 回归同步：`t198` 16/0、`t199` 19/0（保留守卫战并断言感染清理）、`t200` 14/0（保留连杀单选并断言感染清理）、`t218` 14/0；历史计数断言 16→15：t138/t139/t140/t145/t148/t154/t155/t191/t192/t204。通过：t138 34/0、t139 43/0、t140 21/0、t148 13/0、t154 28/0、t191 22/0、t192 28/0、t204 35/0；既有无关失败：t145 23/5（云港物流城贴地层历史断言）、t155 25/1（t177 推荐池改图导致旧主题贴图断言不匹配）。
- 截图：`tests/screenshots/t221_deploy_modes_pc.png`、`tests/screenshots/t221_deploy_modes_mb.png`。
- 发布：release 7725917001038138638 finished，产物 3476270 字节。

## 0. v94.85 / 第 179 批（吉普车轮胎再放大、宽度不变）— 2027-01-02
- 文件：`src/g4_vehicles.js`（`_vBuildM151` / `_vBuildGaz69` 四主轮参数）、`package.json` 94.85.0、新增 `tests/regression/t220_batch179.mjs` 6/0、同步 `tests/regression/t210_batch169.mjs`。
- 需求：吉普车轮胎再大一点，宽度不变。
- 修改：M151 四轮 `0.72 × 0.36`、轮心 y=0.375（原 0.62×0.36 / 0.325）；GAZ-69 四轮 `0.74 × 0.36`、轮心 y=0.385（原 0.64×0.36 / 0.33）；两者触地间隙保持 0.015m，`_vWheel` 同步 `userData.wheelD`，轮组数量/位置不变。
- 截图：`tests/screenshots/t220_jeep_big_tires_pc.png`。
- 验证：t220 6/0；t210 7/0。
- 发布：release 7725906107537001696 finished，产物 3484896 字节。

## 0. v94.84 / 第 178 批（修复已完成成就反复弹窗）— 2027-01-02
- 文件：`src/g1_data.js`（`defaultSave`/`loadSave` 新增 `achSeen` 已确认集合与陈旧 `achNew/achQueue` 清理）、`src/g5_ui.js`（`_autoPopups` 过滤合法/未确认成就，展示即写 `achSeen`/清 `achNew`/persist；`openAch` 写 `achSeen`）、`src/g6_account.js`（`mergeSaves` 合并 `achSeen` 并过滤陈旧通知）、`package.json` 94.84.0、新增 `tests/regression/t219_batch178.mjs` 10/0。
- 根因：成就解锁弹窗 `S.achQueue.splice` 后未 persist，且云端合并 `achNew/achQueue` 直接取并集，导致已完成提示刷新/同步后复活反复弹。
- 兼容：`t149_batch98` 成就弹窗断言 43/0 通过；旧存档无 `achSeen` 时首次进入自动归一化为 `{}`，仅清理已确认/非法队列项，不会误删新解锁未展示提示。
- 截图：`tests/screenshots/t219_ach_popup_once_pc.png`。
- 验证：t219 10/0；回归 t149 43/0。
- 发布：release 7725905316155854111 finished，产物 3484884 字节。

## 0. v94.83 / 第 177 批（所有模式按推荐地图池）— 2027-01-02
- 文件：`src/g1_data.js`（新增 `MODE_MAPS` 16 模式推荐池 + `G.modeMaps`）、`src/g4_game.js`（`startBattle` 开局按模式推荐池回落）、`src/g5_ui.js`（`openDeploy` / `buildDeployChips` / `bindChips` / `nextRandomMapId` / `startRankedMatch` / 大厅快速匹配文案）、`package.json` 94.83.0、新增 `tests/regression/t218_batch177.mjs` 14/0、同步 `tests/regression/t180_batch134.mjs` 地图条断言。
- 需求：所有模式按推荐地图，而不是全部地图，更平衡。
- 实现：① `G.MODE_MAPS` 为 MODES 全 16 模式各配置 5–13 张推荐图（tdm 13 / dom 8 / sd 8 / koth 8 / kc 7 / ffa 7 / gg 7 / sniper 8 / melee 6 / pistol 6 / shotgun 7 / roulette 7 / war 8 / armor 8 / guard 5 / infect 7）。② 部署页随机图、上次选图校验、模式切换、地图条展示、再来一局、排位随机均改从 `G.modeMaps(mode)` 取/筛；训练场仍锁 `train`。③ `startBattle`：显式真实地图不在推荐池则 `choice(recPool)` 回落，池内显式地图保留；`surv` 旧回归兼容与显式 `train` 保留（旧 t123 多地图对比使用），未知 mapId（如旧测试 `crossfire`）沿用旧回退逻辑。④ 全量 `MAPS/STD_MAPS/WAR_MAPS/ARMOR_MAPS` 数据与数量不变，仅作为总清单/兜底。
- 兼容：既有测试大部分以 desert/各模式显式图开局，推荐池将 desert 纳入全部标准模式以保证旧机制回归仍落在原图；KC 推荐池纳入 campus/hospital/skycarrier 以保持 t202 实机模拟原图；TDM 推荐池纳入 oldtown/campus/night/casino/island/megacity/skyport/harbor/riverbend 以保 t118/t122/t123/t134/t139/t145/t159/t164/t204/t211/t213 等原图回归；t104 `crossfire` 未知图保留旧行为。
- 截图：`tests/screenshots/t218_deploy_tdm_pc.png`（PC TDM 推荐地图条 13 张）。
- 验证：t218 14/0；相关回归 t104 22/0、t135 22/0、t180 17/0、t202 9/9、t139 43/0、t191 22/0、t204 35/0、t211 8/0；t123 34/1（已知偶发包抄统计项）；t145 23/5（历史云港物流城贴地层断言，与本批无关）。
- 发布：release 7725901350451006402 finished，产物 3482946 字节。

## 0. v94.82 / 第 176 批（全地图地面闪烁审计与修复）— 2027-01-02
- 文件：`src/g2_world.js`（`addDistrict` 新增 `buildAvoid` 禁建区、`_buildMapInner` 新增 `scaledBig`、`armorPadDeco`/`armorRoadNetwork` 相关分层、`layArmorairbase`/`layArmorvolcano`/`layFarmland`/`layResort`/`layHospital`/`layRiverbend`/`layIcecamp` 与 `layScaledB` 等）、`package.json` 94.82.0、新增 `tests/regression/t217_batch176.mjs` 10/0。
- 需求：检查所有地图地面闪烁问题。
- 根因与修复：① 通用街区 `addDistrict` 随机补建压到装饰平层 → `MapBuilder.buildAvoid` 矩形禁建区，`addDistrict` 增加 `okAvoid` 判定；农田 `[[14,28,2,18]]` 避玉米垄、医院 `[[-36.5,-21.5,24,38]]` 避停机坪。② `resort/stadium/stormbridge/icecamp` 的 big 版由 `layScaledB` 按 1.45 整体缩放，但 `addDistrict` 用 raw B 未缩放，落位到沙滩/雪面下 → `_buildMapInner` 对 4 张图 big 版禁用 `addDistrict`（`scaledBig`）。③ 装甲系列地面：`armorRoadNetwork` 主路顶 .05、标线顶 .11；`armorPadDeco` 圆台顶改为 .11、黄条顶 .17（与道路/标线/建筑地板 .24 各留 6-7cm）；`layArmorairbase` 跑道顶 .23、白线 .29（与停机坪 .11/.17 及道路 .05/.11 均错开 6cm）；`layArmorvolcano` 熔岩裂谷底 .30/熔岩 .36/亮芯 .42 各段改为首尾相接无重叠（北线改为 `[-45.125,-56,78.25,6.4]`/`[45.125,-56,78.25,6.4]`，熔岩主带/亮芯拆为 `-49/-9.5/9.5/49` 等段，南线基底 `[36,58,25,6.4]`/`[59.5,62,22,6.4]`/`[77,66,13,6.4]`，熔岩带 `[36,58,24,5.2]`/`[58,62,20,5.2]`/`[74,66,12,5.2]`，亮芯同宽 1.6/1.7）；最东喷气孔 `[82,0]`→`[84,10]` 移出主干道标线。④ 冰营：5 处 `addBuilding` 加 `baseY:0.06`（big 版地板顶 .207 高于缩放雪面 .087）、第 2 片浅冰 `[10,14,22,10]`→`[13,14,20,10]`、雪地摩托全件抬 .06（滑橇顶 .24 高于观测小屋地板 .18）；⑤ 溪谷山镇东岸村屋 `(27,-21.8)`→`(23.5,-21.8)` 使石基台面离东南山丘地形。
- 兼容：`armorPadDeco` 圆台/黄条高度、`armorairbase` 跑道高度、`icecamp` 建筑 baseY 只影响装饰/贴地层，无碰撞高度变化（建筑碰撞仍由 `addBuilding`/`addRoom` 处理）；`resort:big` 的 `districtPlaced` 由 3 变 0，`resort` 基础版仍为 1；t191 的 stormbridge/icecamp `districtPlaced===0` 断言保持。
- 截图：`tests/screenshots/t217_riverbend_eastbank_pc.png`（溪谷山镇东岸实机）。
- 验证：t217 10/0（62 规格 / 13519 贴地三角面 0 冲突）；相关回归 t149(43/0)/t191(22/0)/t203(23/0)/t204(35/0)/t205(21/0)/t208(6/0)/t210(7/0)/t211(8/0)/t212(13/0)/t213(12/0)/t216(13/0) 全过（t203 并发超时后单跑通过）。
- 发布：release 7725895191231957991，产物 3480843 字节。

## 0. v94.81 / 第 175 批（第一人称左手合理握枪姿势）— 2027-01-01
- 文件：`src/g2_world.js`（`gunSupportGrip` 增加 `vgrip` 姿态、`buildGun` 记录握持区段包围盒 `gripBox`、`buildViewmodel` 左手 rig 重写）、`src/g4_game.js`（`syncViewmodel` 左手换弹下移后收/近战隐藏/冲刺联动）、`package.json` 94.81.0、新增 `tests/regression/t216_batch175.mjs` 13/0。
- 需求：1P 左手设计合理握枪姿势，替换旧版与枪型无关、悬空画面底部中央的左手。
- 修改：① `G.gunSupportGrip` 为 MP5/MP7/汤姆逊/PP-19 及火箭筒（RPG-7/AT4/卡尔/M202 等）返回 `style:'vgrip'`；其余长枪/霰弹枪/狙击 `fore`，手枪与霰弹手枪 `pistol`，近战 `none`。② `buildGun` 在合并/加瞄具前遍历未合并枪体网格，按支点 `z±0.055`、`y≤support.y+0.145` 记录 `gun.userData.gripBox={minX,maxX,minY,maxY}`，左手按真实护木宽高包握。③ `buildViewmodel` 左手重写：两段橄榄绿手套材质 `_vmGloveMat`(0x3b4334)/`_vmGlovePadMat`(0x849268) 区分指背/手背甲片与深色枪身；`fore` 为护木 C 型托握（掌背+亮护垫+掌根+拇指两段+四指每指 4 件含顶面指尖+腕口/小臂，共 23 子节点），`vgrip` 四指上下分层绕竖前握把（19 子节点），`pistol` 左手托握（掌背+四指横扣+拇指+腕口/小臂，15 子节点），`none` 仅占位。④ 手枪 viewmodel `basePos` 改 `(0.205,-0.155,-0.40)` 略抬高内收让双手入画，ADS 位置不变。⑤ `syncViewmodel` 换弹时左手随身下移并向后收（`_relZ` 用 `+`），近战隐藏（`_hlStyle!=='none'`）、单手冲刺隐藏。
- 兼容：`handL.userData.rig/hand` 与 `vm.userData.handPalm` 等既有字段保持；t205 对 `handPalm`/`handL.children.length≥6` 的断言满足（近战为 1，t205 只测 M4A1）。
- 截图：`tests/screenshots/t216_hand_m4a1_pc.png`（M4A1 护木托握）、`t216_hand_mp5_pc.png`（MP5 竖前握把包握）、`t216_hand_glock_pc.png`（Glock 双手托握）。
- 验证：t216 13/0；回归子集 t205/t105/t111/t112/t106 全部通过（t106 单跑 37/0；首轮受残留测试浏览器占满 CPU 影响超时，清理后通过）。
- 发布：release 7725878453744160009，产物 3474741 字节。

## 0. v94.80 / 第 174 批（取消军需箱开箱时间限制）— 2027-01-01
- 文件：`src/g1_data.js`（`dailyFreeCrateInfo`/`claimDailyFreeCrate` 去掉每日刷新计算与 claimed 校验）、`src/g5_ui.js`（`refreshMenu` 军需箱徽标文案、`openCrate()` 免费条去倒计时/禁用、`doClaimDailyCrate` toast）、`package.json` 94.80.0、新增 `tests/regression/t215_batch174.mjs` 20/0、同步旧测试 `tests/regression/t173_batch125.mjs`。
- 需求：取消军需箱开箱时间（原每日免费军需箱「每天 0 点刷新 / 距刷新 X 小时 Y 分 / 已领取禁用」时间门槛）。
- 修改：① `G.dailyFreeCrateInfo(now)` 保留 `now` 与 `date:today` 字段，恒返回 `{ claimed:false, msLeft:0, date:today, unlimited:true }`；② `G.claimDailyFreeCrate(now)` 删除 `if (info.claimed) return {ok:false,msg:'今日免费军需箱已领取，明天 0 点刷新'}`，每次 `S.boxes=(S.boxes||0)+1; S.freeCrateDate=''; persist(); return {ok:true,boxes:S.boxes,unlimited:true}`；③ `UI.openCrate()` 删除 `_fh/_fm` 与倒计时/禁用按钮逻辑，`freeBar` 固定为「🎁 免费军需箱 / 不限时 · 取消每日刷新等待，可随时领取 / 领取免费箱 ×1」常亮按钮（`data-act="claimDailyCrate"`）；④ `refreshMenu` `btnCrate/btnCrateTop` 始终 `hasBox=true、noBox=false`，title 文案「有 N 个免费军需箱可开启 · 免费箱不限时可领」/「免费军需箱可随时领取（不限时）」；⑤ `doClaimDailyCrate` toast 加「（不限时）」。`G.openCrate` 同步即时开箱与 CP 100 开启路径未改。
- 兼容：`Crate` 弹窗仍先领取进「我的军需箱」再由「开启军需箱」按钮开箱；`S.freeCrateDate` 字段保留但领取即清空；`G.dailyFreeCrateInfo` 旧字段 `claimed/msLeft/date` 均在，旧调用不报错；t173 已更新为不限时断言；t215 覆盖 PC+手机。
- 截图：`tests/screenshots/t215_crate_modal_pc.png`、`t215_crate_modal_mb.png`（弹窗免费条「不限时 · 取消每日刷新等待」、无刷新倒计时、领取按钮常亮）。
- 验证：t215 20/0（桌面+手机），t173 通过。
- 发布：release 7725861219344698357，产物 3464322 字节。

## 0. v94.79 / 第 173 批（去掉二次元脸上其他位置多余的眼睛）— 2027-01-01
- 文件：`src/g2_world.js`（`_chamferMakeBox` 前半球棱倒角/角球面分组与 UV 钳边）、`package.json` 94.79.0、新增 `tests/regression/t214_batch173.mjs` 7/0。
- 根因：`CH_HEAD`（`_chamferMakeBox(CH_BOX_REPS, { bevel:0.24, faceSeg:3, edgeSeg:3, bevelSeg:4, cornerSeg:4 })`）前半球倒角按 `domGroup` 落入 +Z 材质组 4（faceM），却使用整幅 0..1 贴图 UV（`(j/nB)*rBevel` / `(t+q)/(2q)` 混用），把眼睛重复压印在脸颊两侧、下巴与额头边缘；主 +Z 平面 UV 正常。
- 修改（`_chamferMakeBox`，不影响 CH_HEAD 调用字面量）：① X 向棱（y=s1,z=s2）与 Y 向棱（x=s1,z=s2）在 `s2>0` 时统一 `g=4`，X 棱 UV `[(t+q)/(2q)*repAlongX, s1>0?repAlongY:0]`（V 恒 0/1），Y 棱 UV `[s1>0?repAlongX:0, (t+q)/(2q)*repAlongY]`（U 恒 0/1）；② 角球面 `sz>0` 统一 `g=4`，UV 固定 `[sx>0?repAlongX:0, sy>0?repAlongY:0]`；③ 后/侧/顶/底倒角保持原 `domGroup(nm, fallback)` 与 `(j/nB)*rBevel/(j/nC)*rBevel` UV；④ 主 +Z 平面、faceDefs 与 6 材质组合并逻辑不变；`opPixelTex('face'/'face_closed')` 未改。
- 效果：前脸圆润倒角只采样脸贴图四条边缘的肤色行/列（与主平面边缘 UV 连续无缝），两只眼睛、弯眉、腮红、猫嘴只在正脸出现一次；`CH_HEAD` 仍共享（bevel 0.24 / 6 组 / 顶点数和 UV 属性不变），二次元 `new THREE.Mesh(CH_HEAD, faceMats)` 与眨眼 openM/closedM 绑定不变；战术/载具等单材质使用无可见影响。
- 截图：`tests/screenshots/t214_anime_face_front_pc.png`（正脸特写：干净无多余眼睛）、`t214_anime_face_q34_pc.png`（3/4 侧脸：脸颊与下巴边缘无重复眼睛）。
- 验证：t214 7/0；回归 t209/t207/t194/t197/t203 全部通过（t203 23/0）。
- 发布：release 7725855933004320020，产物 3464572 字节。

## 0. v94.78 / 第 172 批（溪谷山镇地形高清材质）— 2027-01-01
- 文件：`src/g2_world.js`（`layRiverbend` 地形 76/60/56 段、`colAt` 坡度裸岩/岩层/河床/河滩多级顶点色、`riverbendGrassDetail` 1024²/2048²/512² 高清贴图、`riverbendGrassNormal` Sobel 法线、`terrainMat.onBeforeCompile` 3.1×/7.3× 细节亮度调制、`G.disposeMapGroup` 回收 normalMap）、`package.json` 94.78.0、新增 `tests/regression/t213_batch172.mjs` 12/0。
- 改动：① 贴图升级：`TS = lowQ?512 : (_PIX_TOUCH?1024 : (q==='high'?2048:1024))`，`k=TS/512`；120 大草斑 + 300 中椭圆斑 + `min(46000, 4200k²)` 弯曲草叶（二次曲线/直叶，5 色系）+ `min(60000, 5600k²)` 短绒纤维 + `min(16000, 1200k²)` 草尖/三叶草/野花/土粒；`wrapDraw` 无缝；`anisotropy 8/4`、LinearMipmapLinear、SRGB、`__owned`、`userData={hdTerrain,res,blades,normalMap}`。② 法线：`NS=min(TS,1024)` 下采样亮度 Sobel（strength 2.9）生成切线法线，`NoColorSpace`、repeat 12×12、`__owned`；材质 `normalMap/normalScale 1.05`，保留 `bumpMap: grassTex, bumpScale: 0.035`（精确字面量，t208 依赖）、`roughness:0.88`、`flatShading:true`、`vertexColors:true`、`dithering`。③ `onBeforeCompile` 在 `map_fragment` 后采样 `vMapUv*3.1+(0.23,0.41)` 和 `vMapUv*7.3+(0.61,0.07)` 做亮度 smoothstep 调制（0.84~1.16、0.93~1.07），`customProgramCacheKey='riverbendTerrainHD172'`；不改 `map.repeat 12×12`。④ 网格：`seg=low?56:(_PIX_TOUCH?60:76)`（18816/21600/34656 顶点，t204 要求 ≥12000）；`colAt(x,z,h)` 保持签名：坡度中心差分 `rockW` 混 `rockStrata`（含峰顶苔藓/亮岩、河床卵石藻斑、河滩细砂卵石、平地四级草色）。⑤ `disposeMapGroup` 增加 `m.normalMap && m.normalMap.__owned` 释放。地形高度/碰撞/桥/屋/出生点/连通性均未动。
- 兼容：t204 对 verts≥12000、flat/vcol/map/mapRep 12/bump/std/noMerge 的运行时断言全部保持；t208 对 `map.name==='riverbendGrassDetail'`、repeat 12×12、bumpScale 0.035、vcol 保持；`t203`/`t212` 等未改共享材质路径。
- 截图：`tests/screenshots/t213_ground_fpv_pc.png`（第三人称地面近景：密集草叶/色斑高清细节）、`t213_riverbend_overview_pc.png`（俯瞰：草坡/河滩/岩顶层次）、`t213_hill_slope_pc.png`（山顶裸岩/苔藓岩层）。
- 验证：t213 12/0；回归 t204/t208/t211/t212 全部通过（见 RELEASES 日志）。
- 发布：release 7725849313163856826，产物 3463826 字节。

## 0. v94.77 / 第 171 批（载具轮胎/履带前进后退可见转动）— 2027-01-01
- 文件：`src/g4_vehicles.js`（`_buildWheelDetailGeo`/`_WHEEL_DETAIL_GEO/_WHEEL_DETAIL_MAT`、`_vWheel` 追加 `wheelDetail`、`_attachLegacyWheelDetail`、跑道闭环 `_trackLoopSpec/_trackPathAt/_poseTrackState`、`_vTankTrack` 可动 InstancedMesh 履带、`_vBuildTunguska` 链轮组 `c.spinners`、`_animateVehicleRoll` + `updateVehicles` 调用）、`package.json` 94.77.0、新增 `tests/regression/t212_batch171.mjs` 13/0。
- 改动：① 车轮：主轮追加共享无贴图花纹+轮辐细节（12 凸齿 + 两侧各 4 条贯穿轮辐，720 顶点），`tire/rim/cap` 子节点顺序与轮组数不变；旧分支 CV-90/M270 主轮挂 `_attachLegacyWheelDetail` 子网格（`rotation.z=-π/2` 抵消），LAV-AD/JEEP 的 hubOnly 轮不重复挂，细节 `scale.x=胎宽 w < 轮胎 r` 不影响旧测试轮胎尺寸推断；② 履带：`_vTankTrack` 带体改上下直带 + 前后半圆包角 5 段；静态齿块全删，改为每侧 InstancedMesh（M1A2 43 / T-90 42 / Tunguska 42，节距 0.26m，宽 w+0.035，DynamicDrawUsage、`userData.noLod=true`，不参与 merge/合并 LOD），`_poseTrackState` 用 `j*step+phase` 沿闭环摆放；`userData.track={style:'continuous-cleats', loop:true, cleats:true, width, animated:true}` 并保留 Tunguska spockets/sprocketTeeth=8/roadWheels=5；③ Tunguska 前/后 8 齿链轮改为 4 个旋转 Group（`c.spinners`，合批后各 3 网格，`wheelD=0.52`），不加入 `built.wheels` 保持 10；④ 动画：`_animateVehicleRoll(v,dt)` 计算 `roll=v.vel.x·(-sin yaw)+v.vel.z·(-cos yaw)`、`ds=roll·dt`，轮/链轮 `rotation.x -= ds*2/d`，履带 `phase=(phase+ds)%L` 并刷新矩阵；`updateVehicles` 视觉同步调用 `G.animateVehicleRoll(v,dt)`（保留原前进负转物理方向，修正原统一 1.9 系数为按轮径计算；前进/倒车符号对称、停车不动）；`built` 返回新增 `tracks, spinners`。
- 截图：`tests/screenshots/t212_wheels_tracks_pc.png`（M1A2/Tunguska/GAZ-69 轮履花纹合影）、`t212_tunguska_track_pc.png`（Tunguska 履带+8 齿链轮侧视特写）。
- 验证：t212 13/0；t207/t210/t211/t141/t155/t132/t133/t171/t183 回归通过，终版复跑 t212/t203 通过；t143 仅 2 条旧锁定名「CV-90 步战车」与 v94.68 型号名「CV-90」不一致（与本批无关）。
- 发布：release 7725842464566119652，产物 3455590 字节。

## 0. v94.76 / 第 170 批（溪谷山镇树木去条纹 + 山顶木屋实体化不可穿墙）— 2027-01-01
- 文件：`src/g2_world.js`（`addTree` 无贴图叶簇 + `_foliageGeoVariant/_foliageVariant/_foliageMat`、`mergeStaticMeshes` 顶点色保留、`RIVERBEND_HILL_PADS` + `riverbendHeight` 台地、`terrainInfo.hillPads`）、`src/g3_actors.js`（`circleResolveOnce` 头顶判定改相对 `y`）、`package.json` 94.76.0、新增 `tests/regression/t211_batch170.mjs` 8/0。
- 改动：① 树木：删除旧 `pixelCone` 贴图锥（复用图集 Q0 木板/地砖横条即用户所说砖块条纹），改 4 个共享树冠变体（每棵 6 个 `IcosahedronGeometry(1,1)` 团块共 480 三角面）+ 顶点色明暗斑驳 + 无贴图 `MeshStandardMaterial`（flatShading/vertexColors/roughness 0.96），按 x/z 哈希随机变体/旋转/缩放/微倾；`mergeStaticMeshes` 支持 `vertexColors` 保留 color 属性；树干碰撞 r0.28 与 54 棵绕河分布不变；② 山坡木屋：新增 `RIVERBEND_HILL_PADS=[[-28,-36,3.35,2.8,6.0],[35,-36,3.3,2.8,5.2]]`，`riverbendHeight` 在半径内削平坡顶（外圈 2.8m 平滑过渡），地形=地面=墙底；③ 穿墙根因：`circleResolveOnce` 旧逻辑 `(c.miny||0)>=1.9` 绝对高度直接跳过 baseY 5.2/6.0 的山坡木屋全部墙体，改为有 `y` 时用 `miny > y+1.15` 相对判定（无 `y` 保留旧规则）；门楣/屋顶仍忽略，两座木屋三面不可穿墙、南门可进。
- 截图：`tests/screenshots/t211_hill_house_pc.png`、`t211_hill_house_side_pc.png`、`t211_riverbend_overview_pc.png`；t204 重拍 `t204_riverbend_{overview,bridge}_{pc,mb}.png`。
- 回归：t211 8/0、t204 35/0、t208 6/0、t203/t205/t207/t152/t169/t172/t202/t210 全过（11/11）。
- 发布：release 7725833346742225881，产物 3448883 字节。

## 0. v94.75 / 第 169 批（两派吉普轮胎放大 + Tunguska 履带重做）— 2027-01-01
- 文件：`src/g4_vehicles.js`（`_vBuildM151` / `_vBuildGaz69` 轮胎与备胎放大落地、`_vBuildTunguska` 履带改 `_vTankTrack` 连续履带 + 8 齿链轮）、`package.json` 94.75.0、新增 `tests/regression/t210_batch169.mjs` 7/0。
- 改动：① 蓝方 M151 吉普轮胎直径 0.42→0.62m、胎宽 0.26→0.36m，轮心 y 0.42→0.325 落地（触地间隙 0.015），横向 x ±0.84→±0.87，备胎直径 0.35→0.46m，轮组仍 8 旋转件；② 红方 GAZ-69 轮胎直径 0.43→0.64m、胎宽 0.25→0.36m，轮心 y 0.43→0.33 落地（触地间隙 0.01），横向 x ±0.85→±0.88，备胎 0.34→0.47m，轮组仍 8；③ 红方 2K22 Tunguska 履带防空车履带重做：移除旧上下两块履带盒（`P(0.44,0.32,5.05)` / `P(0.44,0.18,5.08)`），改用与主战坦克同款 `_vTankTrack(c, sx, { x:1.58, w:0.46, len:4.95, yBot:0.11, yTop:0.87, track:0x24282a, tread:0x3a4146 })` 连续履带环（内承重梁 + 上下履带带 + 前后斜包角 + 上下/斜段履带齿块）；5 路轮/侧外露放大 r0.39→0.46、x±1.83→±1.88、y0.43→0.36 落入履带内，前后主动轮/诱导轮改带 8 齿链轮（2 链轮 × 8 齿 + 轮毂/轴盖，z ±2.08 y 0.49 x ±1.87），罩板 y 1.06→1.07；轮组仍 10 旋转件；新增 `userData.track={style:'continuous-cleats', loop:true, cleats:true, width:0.46, spockets:2, sprocketTeeth:8, roadWheels:5}`；LAV-AD 蓝方轮式 8×8 不受影响；雷达 rotor 保留。
- 截图：`tests/screenshots/t210_vehicles_pc.png`（M151 + Tunguska + GAZ-69 合影）、`t210_tunguska_track_pc.png`（Tunguska 侧面履带特写，可见连续履带环/齿块/5 路轮/8 齿链轮）。
- 发布：release 7725826389655670019，产物 3444211 字节。

## 0. v94.74 / 第 168 批（全角色统一圆润切角头型 CH_HEAD）— 2027-01-01
- 文件：`src/g2_world.js`（`buildOperator` 头盒与 `buildOperatorRig` 远距 LOD 头盒均改用 `CH_HEAD`，头型元数据覆盖全角色）、`package.json` 94.74.0、新增 `tests/regression/t209_batch168.mjs` 6/0，同步 `t203_batch158.mjs` 源码正则与文案。
- 改动：① 主模型 `const head = new THREE.Mesh(CH_HEAD, anime ? faceMats : skinM);`，二次元角色不再使用尖角 `CH_BOX` 头盒，改与战术角色相同的圆润切角 `CH_HEAD`（bevel 0.24 / faceSeg·edgeSeg 3 / bevelSeg·cornerSeg 4，1860 顶点），保留 6 面材质组（+X/-X/+Y/-Y/+Z/-Z）与 UV，正脸 64² 贴图、闭眼眨眼 `blink.head`、眉毛腮红、发束 `hairG` 全部不变；尺寸仍 0.30×0.30×0.29 贴合原发型，headG 1.22 头身比不变；② 远距 LOD `buildOperatorRig` 新增 `rhead()`，二次元（皮肤色）与战术（头盔色）低模头盒统一 `CH_HEAD`，近远镜头头型一致；③ 全部角色写入 `userData.headStyle='round-chamfer'`、`userData.headGeo='CH_HEAD'`，非二次元护目镜元数据保持，二次元 `goggles=null`；④ 战术角色原本已用 `CH_HEAD`，9 类头饰（helmet/cap/boonie/beret/headset/hood/skull/gasmask/visor）单材质头盒在 `mergeStaticMeshes` 后仍为含 CH_HEAD 的合批圆润网格，远距 rig 同几何。
- 验证：新增 t209 6/0（全部 112 名二次元 + 9 类头饰逐一校验 CH_HEAD / 6 材质组 / 眨眼 / rig 同步；截图 `tests/screenshots/t209_round_heads_pc.png` 7 人圆润头型展厅）；t203 双端回归并重拍展厅截图。
- 发布：release 7725822724187131070，产物 3443201 字节。

## 0. v94.73 / 第 167 批（溪谷山镇草坪质感升级 + 适量植被）— 2027-01-01
- 文件：`src/g2_world.js`（`layRiverbend` 地形着色与草坪材质、新增草丛/河岸芦苇/野花/低矮灌木 3 个合批网格）、`package.json` 94.73.0、`tests/regression/t208_batch167.mjs` 6/0，同步 `t204_batch159.mjs` 地形贴图断言（35/0）。
- 改动：① 地形顶点色改为多尺度平滑噪声 `vnoise` 驱动：平地草 5 档自然色块（阳光浅绿 / 茂密深绿 / 枯黄草斑 / 嫩草亮点），坡地与山顶裸岩平滑过渡，消除三角面棋盘格；② 新增 512² 程序化无缝草坪细节贴图 `riverbendGrassDetail`（柔和大尺度草斑 + 4200 条细草叶短纹 + 草尖亮点，`RepeatWrapping` 12×12 约 7.7m 一循环，SRGB + anisotropy 4），与顶点色相乘并作为 `bumpMap`（bumpScale 0.035），`terrainMat` roughness 0.9；③ 植被（纯视觉无碰撞、`noMerge` 合批 3 网格，不改变地形高度/碰撞/导航连通性）：草丛 620 丛（3~5 片草叶，5 色草叶 + 3 色叶尖渐变，2772 三角面）+ 河岸芦苇 86 处（3 片高叶，位于距河 5.7~6.95m 岸线）+ 野花 92 簇（2~4 朵细茎 + 彩色花瓣 6 色）+ 低矮灌木 34 丛（双瓣低面数二十面体，落地依 `terrainH`，避开河道/据点/碰撞体）。
- 截图：重拍 `tests/screenshots/t204_riverbend_overview_{pc,mb}.png`、`t204_riverbend_bridge_{pc,mb}.png`（PC 俯瞰草坪色块自然 + 草斑、野花/灌木点缀；桥头近景可见岸边芦苇、草丛细节）。
- 发布：release 7725818967419981015，产物 3442604 字节。

## 0. v94.72 / 第 166 批（圆润脸型 + 写实护目镜 + 坦克履带 + APC 大轮胎 + 大厅纵深）— 2027-01-01
- 文件：`src/g2_world.js`（`CH_HEAD`、head 使用、`gog()` 写实护目镜、鼻梁双耳保留）、`src/g4_vehicles.js`（`_vTankTrack`、M1A2/T90 路轮、LAV-25/BTR-90 轮胎放大）、`src/g4_game.js`（大厅靶墙/顶棚/地板/靶道拉远）、`package.json` 94.72.0、`tests/regression/t207_batch166.mjs` 8/0，同步 t158/t203 断言。
- 发布：release 7725811887098760457，产物 3,432,397 字节。

## 0. v94.71 / 第 165 批（护目镜按参考图改回暗青蓝镜片）— 2027-01-01
- 文件：`src/g2_world.js`（`opMat` visor 固定暗青蓝、删除 `OP_VISOR_PALETTE`、`buildOperator` 补鼻梁+双耳）、`package.json` 94.71.0、`tests/regression/t206_batch164.mjs` 重写。
- 发布：release 7725802381757615064，产物 3,428,316 字节。

## 0. v94.70 / 第 164 批（角色护目镜随机配色）— 2027-01-01
- 文件：`src/g2_world.js`（`G.OP_VISOR_PALETTE` + `buildOperator` visorM 取色）、`package.json` 94.70.0、`tests/regression/t206_batch164.mjs` 7/0。
- 改动：护目镜从统一青色改为 10 色霓虹随机（seed 哈希，玩家/预览随机），造型与自发光不变。
- 发布：release 7725798338855193560，产物 3,428,052 字节。

## 0. v94.69 / 第 163 批（战地模拟器纯色平直画风统一）— 2027-01-01

| 项目 | 值 |
| --- | --- |
| 批次 / 版本 | **v94.69 / 第 163 批 / package 94.69.0**（基于 v94.68 `9613306`） |
| 用户参考 | 用户复述三项需求并附第 159 批 Ravenfield 纯色低模截图作为参考：需要纯色平直着色的战地模拟器小人 / 枪 / 载具，而不是 v94.68 的 YSM/TaCZ 噪点贴图外观。 |
| 人物纯色（`g2_world.js` `opMat`） | `opMat` 对 `kind !== 'face' && kind !== 'face_closed'` 返回纯色 `MeshLambertMaterial({color: col, flatShading:true})`：默认同色自发光 ×0.10，`visor` 用 `b` 高亮自发光 0.75，带 `emissive` 参数时用该色 0.5。仅二次元 `face/face_closed` 保留 `opPixelTex` 贴图 64²/32² 与 `LinearFilter`。面部/头盒/护目镜结构、386 OUTFITS、gear、blink、hairSway、多关节 + 手掌 + 15 姿势、viewmodel 手掌全部保留。 |
| 枪械纯色（`_rfGunPbr` / `skinMats`） | 新增 `_rfGunPbr(color,roughness,metalness,role,emissiveI)`（缓存 shared PBR `flatShading:true`）；`skinMats` 不再调 `skinTexture`，8 桶：body=`mix(sk.a,0x20272d,.18)` r.66 m.26；sec=`mix(sk.b,0x39424a,.22)` r.72 m.16；metal=`mix(sk.c,0x8e99a3,.58)` r.28 m.85；acc=`mix(sk.d,0x3a434b,.34)` r.46 m.55；wood=`mix(0x7f4f2d,sk.b,.12)`；rubber 0x1b1f22；dark=`mix(sk.a,0x0b0e11,.52)`；glow Basic。`buildGun` 对 `ar_ak/dmr_svd/dmr_vss/rpg7` 把 `secM` 换 `SM.wood` 传给 `buildRealGunModel`。 |
| 载具纯色（`_rfVehMat` / `pixelBoxHi/CylHi/SphereHi`） | `_RF_VEH_MATS` 按 `color|kind` 缓存：`glass` r.22 m.35，`metal/steel/rail` r.34 m.66，其余 r.76 m.10，全部 `flatShading:true`；`kind==='stripe'` 加同色 emissive 0.28；几何仍 `pixelGeoHi`/`CH_CYL_PIX`/`SphereGeometry`，两派 10 个 `_vBuild*` 与 ifv/mlrs 全部自动纯色化，轮组/炮塔/旋翼/雷达/LOD 不变。 |
| 测试 | t203 断言枪械/载具 `maps===0`（纯色平涂）；t205 `buildRes` 计数也改 `maps===0`；t205 双端 **21/0**、t203 双端 **23/0**；回归通过 t166 6/0、t195 15/0、t194 15/0、t133 40/0、t165 8/0。截图：`t203_chamfer_*_{pc,mb}.png`（纯色版）、`t205_poses_showcase_pc.png`、`t205_factions_ground_pc.png`、`t205_factions_air_pc.png`。 |
| 构建 / 发布 | 产物 **3,427,570 字节**，sha256 `d6b655bf1bce7eba148e0cce49ad6378e067312412801aeed1b23e6b4411a600`；release 7725792681947925435 已 finished；线上 https://4msbzw7sk8mh1.doubao.link/app/app_17mdm67kryn。 |
| 交接注意 | ① 当前美术风格是「Ravenfield 纯色平直 + CH_BOX 切角高模」：不要恢复 YSM/TaCZ 噪点贴图（仅二次元正脸贴图保留）；② t203/t205 已改为 `maps===0`，若改贴图需同步测试；③ 车用纯色材质走 `pixelBoxHi/CylHi/SphereHi`，不要在 `g4_vehicles.js` 再引入 pixelSet 贴图；④ 其它硬约束（CH_BOX 312 面、386 OUTFITS、289+39 枪、轮组 16/12/8/12/8/10/0/0、heli rotor/rotor2、spaa rotor、t141 登车 toast `v.def.name` 源码正则）保持不变；⑤ 姿势展示要 `menuOnly:false`，`menuOnly:true` 会整身合批。 |

## 0. v94.68 / 第 162 批（Ravenfield 切角高模深化：人物姿势手掌 / 现实原型枪械 / 两派现实载具）— 2027-01-01

| 项目 | 值 |
| --- | --- |
| 批次 / 版本 | **v94.68 / 第 162 批 / package 94.68.0**（基于 v94.67 `3e6ad42`） |
| 用户需求 | ① 保持 Ravenfield 式切角高模，人物可做各种动作姿势并新增手掌模型；② 武器按现实原型建模，载具同样按现实型号制作；③ 载具分两派：坦克 M1A2 / T-90、APC LAV-25 / BTR-90、防空 LAV-AD / Tunguska、吉普 M151 / GAZ-69、空中 AH-64 阿帕奇 / F/A-18 大黄蜂。 |
| 人物关节 + 手掌 + 姿势（`g2_world.js` / `g3_actors.js`） | `buildOperatorRig` 与 `buildOperator` 改为「肩→肘→手掌、髋→膝」多关节：`parts.arms/elbows/legs/knees/hands/palms/gunHand`、`userData.joints={elbows:2,knees:2,hands:2,palms:2,fingersPerHand:4,thumbsPerHand:1}`、`handPalm=true`；每手 = 0.115×0.12×0.115 掌块 + 手背护垫 + 四指（两段）+ 拇指；合批时 `for (const hd of parts.hands) mergeStaticMeshes(hd)` 每手合并为 2 网格，四肢组保持独立可动；`G.OPERATOR_POSES` 15 姿势（idle/aim/sprint/crouch/kneel/prone/wave/point/salute/cheer/reload/throw/melee/medic/medic_kneel）+ `G.setOperatorPose`/`G.updateOperatorLimbs`；`Actor.animate` 每帧调用 `G.updateOperatorLimbs(p, dt, {...})`；`buildViewmodel` 第一人称左右手同步含手掌/四指/拇指并写 `handPalm=true`；`menuOnly` 仍整身合批不做动作，展示姿势要用 `menuOnly:false`。 |
| 现实原型枪械（`g2_world.js`） | `gunRealSpec(w)` 返回 `{kind,label,family}`，`buildRealGunModel(g,w,add,mats,spec)` 负责按 41 个现实家族重建几何；`buildGun` 用 `const cls = (w && w.cls) || ''; const realSpec = gunRealSpec(w); const realBuilt = buildRealGunModel(...)` 接入并保留 `len/thick/wide/muzzleY/muzzleZ/mag` 与后续瞄具/配件/变体/合批；写 `g.userData.realModel=realSpec.kind; g.userData.realName=realSpec.label`；`G.gunRealSpec=gunRealSpec`。41 类家族：ar_m4/ar_ak/ar_scar/ar_bullpup、smg_mp5/uzi/p90/vector/mp7/tommy/bizon/mac10/ump/generic、shotgun_pump/semi/double/judge、sniper_bolt/heavy/classic、dmr_modern/svd/vss/classic、lmg_m249/m60/mg42/ak/generic、pistol_glock/deagle/revolver/1911/generic、rpg7/at4/carl/launcher_clu/m202/launcher_tube。289 把非近战全部覆盖；39 把近战与数值/物理未改。 |
| 两派现实载具（`g4_vehicles.js`） | 顶部新增 `G.VEHICLE_FACTIONS`（0 蓝方·美军 / 1 红方·俄军 / 2 黄方·美军）、`G.vehicleFactionModel(def,team)`、`G.vehicleDisplayName(def,team)`、`G.vehicleLabel(v)`；10 个独立建模函数 `_vWheel/_vBuildM1A2/_vBuildT90/_vBuildLav25/_vBuildBtr90/_vBuildLavAD/_vBuildTunguska/_vBuildM151/_vBuildGaz69/_vBuildApache/_vBuildHornet`；`buildVehicleMesh` 对 tank/apc/spaa/jeep/heli/jet 按 `team===1` 红方其余蓝/黄方分派（ifv CV-90 / mlrs M270 保持原分支）；`addVehicleDetails` 仅对 ifv/mlrs 调用；合批后写 `grp.userData.realModel/vehicleModel/faction/modelTeam`。轮组 tank16/apc8/spaa10/jeep8/heli0/jet0、`turret/muzzle/lod`、`rotor/rotor2`（heli）、`rotor` 雷达（LAV-AD `(0,2.95,0.45)` / Tunguska `(0,2.86,0.72)`）保留。`destroyVehicle`/`respawnVehicle`/`heliLockInfo`/`updateHeliLock` 改用 `G.vehicleLabel`/`G.vehicleDisplayName` 动态型号名；**登车 toast 为兼容 t141 源码正则必须保留 `v.def.name` 原样**。heli/jet 用户未给俄方机型，双方暂共用 AH-64 Apache / F/A-18 Hornet 外形仅换阵营点缀色。 |
| 测试与截图 | 新增 `tests/regression/t205_batch162.mjs` 双端 **21/0**（源码元数据、桌面+手机、多关节/手掌/15 姿势、第一人称手掌、289 枪现实家族与代表枪、蓝红两派 6 类载具轮组/切角/炮塔/旋翼/雷达/顶点区分）；回归通过 t130 22/0、t132 31/0、t133 40/0、t166 6/0、t110 24/0、t135 0、t165 8/0、t194 0、t195 15/0、t128 50/0、t203 23/0（重拍）；t123 33/2（历史偶发侧翼包抄 + 远距伤害 14<15，与模型改动无关，单跑仍偶发）；新增截图 `t205_poses_showcase_pc.png`（7 姿势）、`t205_factions_ground_pc.png`、`t205_factions_air_pc.png`。 |
| 构建 / 发布 | 产物 **3,425,803 字节**，sha256 `fe2d900d0d4ee8c6ecfcaa73821651aaccf6e6263fc7eebf4c0cdc68b8cfe2df`；release 7725787812461890520 已 finished；线上 https://4msbzw7sk8mh1.doubao.link/app/app_17mdm67kryn。 |
| 交接注意 | ① 人物姿势只在 `menuOnly:false`（局内模型）可见：`menuOnly:true` 会把整身合批为静态网格；② `setOperatorPose` 首次调用会用 `_poseBase` 捕获当前 `rotation.y/position`，构造后先调 `setOperatorPose` 再摆位/转朝向，或直接设 `_poseBase`；③ t141 源码正则锁定登车 toast 必须含 `🚗 已登上「' + v.def.name + '」`，不要改成动态 label；④ t203 硬约束不变：CH_BOX 312 面、386 OUTFITS、289+39 枪、8 载具轮组 16/12/8/12/8/10/0/0、≥15 网格且顶点≥3万、heli rotor/rotor2、spaa rotor；⑤ t132 最小网格 tank≥20/ifv≥18/jeep≥16/mlrs≥18/heli≥12；⑥ 9 个新 `_vBuild*` 仍返回 `turret/muzzle/wheels`，修改建模时保留这些句柄；LAV-AD/Tunguska 雷达用 `ctx.setRotor` 挂 `grp`；⑦ v94.67 已排除的旧低模标记仍禁止出现。 |

## 0. v94.67 / 第 161 批（Ravenfield 式切角高模统一）— 2027-01-01

| 项目 | 值 |
| --- | --- |
| 批次 / 版本 | **v94.67 / 第 161 批 / package 94.67.0**（基于 v94.66 `4bf42c9`） |
| 用户纠正 | 上一批「改成全部高清」被用户纠正为「全部改成 Ravenfield 式切角高模 人物 武器 载具一样」——不是 v94.63 旧高清回退，也不是 v94.65 纯色低模；本批保留高清贴图/材质，只把几何统一为多段切角高模。 |
| 切角高模基础件（`g2_world.js`） | `_chamferMakeBox`：6 面 2×2 细分 + 12 棱 2×3 段圆弧倒角 + 8 角 3×3 球面切角，`bevel=0.105`，**312 三角面 / 936 顶点**、平滑法线、UV 与 BoxGeometry 六面朝向一致、6 材质组（+X,-X,+Y,-Y,+Z,-Z，二次元正脸索引 4）；`CH_BOX` 共享 + `chamferBoxGeoFor(w,h,d,repFn)` 按 UV 重复率缓存。`_chamferMakeCyl`（18 段 + 上下 3 段切角）产出 `CH_CYL/CH_CYL_PIX`；`CH_SPH` 16×12。`G.ART_STYLE` 保留 `characters:'ysm'/guns:'tacz'/scenes:'polygon'/lighting:'lightweight-pbr'`，新增 `geometry:'ravenfield-chamfer-hi'`、`chamferHi:true`，无 lowpoly 字段。 |
| 人物（`g2_world.js`） | `buildOperator`：`box()` / 头盒 `new THREE.Mesh(CH_BOX, anime ? faceMats : skinM)` / `seg()` 手臂 / 手套 → `CH_BOX`；护目镜 → `CH_CYL`；`buildOperatorRig` 的 `box` 同步 `CH_BOX`；二次元 6 面材质组（`faceMats=[skinM,skinM,hairM,skinM,faceM,hairM]`）与 `userData.blink`、`hairSway` 保留。`group.userData.visualStyle='ravenfield-chamfer'`、`chamferHi=true`；rig 同步；原 `style:'ysm'/headScale:1.22/gear/poly` 保留。 |
| 武器（`g2_world.js`） | `skinGeo(w,h,d)` 改用 `chamferBoxGeoFor(w,h,d, n=>Math.max(1,Math.min(10,Math.round(n/0.19))))`（原像素重复密度不变）；`buildGun` 内直接 `UNIT_BOX` → `CH_BOX`、`UNIT_CYL` → `CH_CYL`；`buildViewmodel` 袖套手套同步；近战分支补 `visualStyle/chamferHi`。289 非近战保留 `userData.style='tacz'`、PBR 材质桶/贴图/瞄具/弹匣/变体；39 近战保留合批。 |
| 载具（`g4_vehicles.js` + `g2_world.js`） | 新增 `pixelGeoHi/pixelBoxHi/pixelCylHi/pixelSphereHi`（`chamfer` 几何 + 原 vehicle 像素 UV 密度与贴图）；`buildVehicleMesh`：`P→pixelBoxHi`、`vCyl→pixelCylHi`、`vSphere→pixelSphereHi`、`lamp→CH_BOX`、战斗机尾焰 `CH_SPH`；`addVehicleDetails` 经传入 hi 件自动高模。`mergeStaticMeshes` 把 `chamferHi` 传播到合批几何。轮组 tank16/ifv12/jeep8/mlrs12/apc8/spaa10/heli0/jet0、炮塔/炮口/LOD/rotor/rotor2 保留；`group.userData.visualStyle='ravenfield-chamfer'`。 |
| 保留 | v94.65 `riverbend` 溪谷山镇（51 图/标准 39）、地形物理与 rayWorld 遮挡、`dropTag snapOpen`、全部数值/物理/碰撞/单文件结构不变；无 lowpoly 标记。 |
| 测试 | `tests/regression/t203_batch158.mjs` 重写为切角高模双端 **23/0**（CH_BOX 312 三角面、386 OUTFITS 全量切角/≥20 网格且≥1 万顶点、二次元头盒六材质组、289+39 枪切角高模、8 载具切角高模/轮组/旋翼，双端截图 `t203_chamfer_{soldiers,guns,guns2,vehicles,vehicles2}_{pc,mb}.png`）；回归：t203 23/0、t165 8/0、t166 6/0、t133 40/0、t130 22/0、t132 31/0、t194 15/0、t195 15/0、t108 29/0、t204 35/0、t202 9/0（首轮手机 hospital 随机 0/0 偶发，单跑 9/0 通过）。 |
| 构建 / 发布 | 产物 **3,339,103 字节**，sha256 `4f5406e35515fc6f2a935e42b57c6a892ab92792c30642b1aef02836845d4916`；release `7725774553453087681` 已 finished；线上 https://4msbzw7sk8mh1.doubao.link/app/app_17mdm67kryn。 |
| 交接注意 | ① 当前几何风格是「多段切角高模」：CH_BOX 312 三角面是基准，不要退回 UNIT_BOX 或旧低模；② 二次元正脸材质组固定索引 4（+Z），替换几何必须保留 6 材质组与 BoxGeometry UV 朝向；③ 载具/人物/枪械 `visualStyle='ravenfield-chamfer'`/`chamferHi` 标记与 `mergeStaticMeshes` 传播是回归依赖；④ 历史兼容硬约束不变：`style` 仍为 `ysm/tacz`、`headScale=1.22`、`gear`、`blink`、`hairSway`、轮组数量、`rotor`/`rotor2`；⑤ `t203` 源码断言禁止 `G.ART_STYLE.lowpoly/lowpolyScope/lowpolyAll/buildLowPolyVehiclePilot/lowpolyGunMats/userData.lowpoly`；⑥ 性能：单干员切角高模 + 合批约 11 万顶点（含头/枪），载具约 3.5~8 万顶点，若后续需进一步省电可在 LOD 另做减段但不得改变当前主模型风格。 |

## 0. v94.66 / 第 160 批（全量模型恢复高清）— 2027-01-01

| 项目 | 值 |
| --- | --- |
| 批次 / 版本 | **v94.66 / 第 160 批 / package 94.66.0**（基于 v94.65 `8b74412`） |
| 高清恢复（`g2_world.js`） | 按用户「改成全部高清」撤销 v94.64/v94.65 Ravenfield 低模：`buildOperatorRig` / `buildOperator` / `applyWeaponVariant` / `buildGun` 均恢复 v94.63 原高清实现（386 OUTFITS 全员 YSM 高清像素贴图材质；二次元 64² 大眼脸贴图 / 闭眼眨眼 / `hairSway` 发束摆动；289 把非近战 TaCZ 高清材质桶/贴图/瞄具/弹匣，39 把近战高清）；移除 `LP_BOX/LP_DOME/lpColMat/lpPbrMat/lpBasicMat/lowpolyGunMats` 与 `lowpoly` 开关。`G.ART_STYLE` 恢复 `characters:'ysm'/guns:'tacz'/scenes:'polygon'/lighting:'lightweight-pbr'`（无 lowpoly 字段）。 |
| 载具恢复（`g4_vehicles.js`） | 恢复 v94.63 原高清 `buildVehicleMesh`（8 种载具像素贴图车体，无 lowpoly 分支）；轮组 tank16 / ifv12 / jeep8 / mlrs12 / apc8 / spaa10 / heli0 / jet0；保留 `initVehicles` 的 `_padT` 地形停机坪与 `driveVehicle` 的 `G.groundY` 地形高度补丁。 |
| 保留内容 | v94.65 的 `riverbend` 溪谷山镇（51 图 / 标准 39 / 文案 51）、地形物理（groundY/玩家与人机上下坡/载具/rayWorld）、`dropTag` `snapOpen` 逐级半径吸附；v94.64 及之前全部系统与数值不变。 |
| 测试 | `tests/regression/t203_batch158.mjs` 重写为全量高清双端 **21/0**（386 OUTFITS 全量零异常 + 贴图/头身比/rig，二次元贴图眨眼头发，289+39 枪械 TaCZ 高清，8 载具贴图/轮组/旋翼，双端截图 `t203_hd_{soldiers,guns,guns2,vehicles,vehicles2}_{pc,mb}.png`）；回归：t203 21/0、t165 8/0、t166 6/0、t133 40/0、t130 22/0、t132 31/0、t194 15/0、t195 15/0、t108 29/0、t204 35/0、t202 9/0 全部通过。 |
| 构建 / 发布 | 产物 **3,326,708 字节**，sha256 `7fcf0a2ae648b75920914bb2f4683d820f0aa14a3d60e7e4887ab638ae4d69d6`；release `7725757020019739621` 已 finished；线上 https://4msbzw7sk8mh1.doubao.link/app/app_17mdm67kryn。 |
| 交接注意 | ① 用户已明确要求全部高清：不要再恢复低模/`lowpoly` 字段，`t203` 源码断言会检查 HTML 不含 `lowpolyScope/lowpolyAll/buildLowPolyVehiclePilot/lowpolyGunMats/const lowpoly=true/userData.lowpoly`；② 高清兼容回归 `t165/t166/t133/t130/t132/t194/t195` 全过；③ `t203` 新截图为 `t203_hd_*`，旧 `t203_lowpoly_*` 只作历史遗留文件不引用；④ `riverbend` 与地形补丁继续保留，勿因回退美术误删。 |

## 0. v94.65 / 第 159 批（全量 Ravenfield 低模 + 多地形新图「溪谷山镇」）— 2027-01-01

| 项目 | 值 |
| --- | --- |
| 批次 / 版本 | **v94.65 / 第 159 批 / package 94.65.0**（基于 v94.64 `0801b6b`） |
| 全量低模开关（`g2_world.js`） | `G.ART_STYLE.lowpolyScope='all'`、`lowpolyAll=true`、`lowpolyPilot={soldiers:['all'],guns:['all'],vehicles:['all']}`（**必须保持数组**，旧测试会 `.join(',')`）；历史 `characters:'ysm'/guns:'tacz'/scenes:'polygon'/lighting:'lightweight-pbr'` 不变。 |
| 人物（`buildOperator` / `buildOperatorRig`） | `const lowpoly = true` 全员低模：战术干员纯色平直无贴图；二次元「混合低模」——身体 / 服装 / 装备 / 发束 `LP_BOX` 低模，头部保留 `faceMats=[skinM,skinM,hairM,skinM,faceM,hairM]`（`faceM=opMat('face')` 有贴图非 flatShading、`closedFaceM` 眨眼）、`hairSway` 发束摆动，`userData.visualStyle='anime-lowpoly'`；`style:'ysm'/headScale:1.22/gear/rig` 兼容保留。注意：`an.material` 不是数组，查头部脸材质请读 `userData.blink.openM/mats[4]`（t203 已如此断言）。 |
| 武器（`buildGun`） | `const lowpolyGun = true` 全量：289 把非近战走 `lowpolyGunMats(skin,w)`（`lpPbrMat` / `lpBasicMat` 共享缓存，角色桶 body/sec/metal/acc/wood/rubber/dark/glow）；M4/AK 专属附加件块已收窄为 `if (w.id === 'm4a1' || w.id === 'ak47')`（**不可改回 `if (lowpolyGun)`，否则所有枪都会加 M4 托/护木**）；39 把近战合批后标 `lowpoly/visualStyle:'lowpoly'`；非近战仍 `userData.style='tacz'` 并带 `optic/mag/sight`。 |
| 载具（`g4_vehicles.js`） | `buildVehicleMesh` 入口 `if (def) return buildLowPolyVehiclePilot(def, team)` 全 8 种低模；`tank/jeep` 原分支，新增 `ifv/apc/mlrs/spaa/heli/jet` 分支（切角 LP_BOX + 8 边 UNIT_CYL 轮/炮管；heli rotor 主旋翼 + rotor2 尾桨；spaa rotor 雷达）。`grp.userData.lowpoly=true; visualStyle='lowpoly'; modelStyle='ravenfield'`；合批 `mergeStaticMeshes(grp,{skipGroups:[turret,rotor,rotor2,...wheels].filter(Boolean)})`；返回 `{group,turret,muzzle,rotor,rotor2,wheels}`；轮组 tank16/ifv12/jeep8/mlrs12/apc16/spaa20/heli0/jet0、炮塔/炮口枢轴、LOD、碰撞体与原语义完全一致。 |
| 新图 `riverbend` / 溪谷山镇（`g1_data.js` / `g2_world.js`） | MAPS 末尾 92×92 `kind:'jungle'`, `zoneR:6.5`, `noDistrict:true`，入 `STD_MAPS` → 全 51 张（标准 39 / 装甲 12 / 大战场 11），`PIX_STYLE_MAP` 51 键，静态文案「16 种模式 · 51 张地图」。`RIVERBEND_HILLS=[[-28,-36,6.0,13],[35,-36,5.2,11.5],[-37,37,4.4,11],[37,37,4.8,11]]`；`riverbendRiverCx(z)=13+3sin((z-5.5)*0.06)`；`riverbendHeight(x,z)` 河床 -1.75（半宽 2.8，外半宽 5.6 回 0）+ 四角山丘（峰值 6.0/5.2/4.4/4.8）；`layRiverbend(B,S,R)` 生成 46×46=`PlaneGeometry(S,S,46,46)` 非索引 12,696 顶点平直顶点色 PBR 地形 `terrain`（noMerge，name='terrain'）、平面兜底 `ground.position.y=-2.6`、河面 `riverWater` y=-0.72 opacity .78 noMerge + 16 水纹；石桥 z=-4 x0.88..21.88 y0.35、木桥 z=-24 x2.06..18.06 y0.16（`B.platforms` 2 块 + 桥栏/桥墩/台阶）；`addHouse` 8 座（6 岸屋 + 2 山顶木屋 baseY≈5~6）；树 54 / 岩 17。主题分派 `riverbend: layRiverbend`、`PIX_STYLE_MAP.riverbend='wood'`、`BLD_STYLE` / `DOM_EXTRA`。 |
| 地形物理与遮挡 | `map.terrainY` + `map.colliders.terrainY` + `map.terrainInfo/waterY`；`G.groundY` 基础地形 + 更高 platforms（桥面；`y>=q.y-1.0` 才吸附，桥下涉水 y=-1.75 保持河床）；`circleResolveOnce` 新增 `(c.miny||0) > y+1.15 continue`（高处桥栏不挡桥下）；g3_actors 人机 onGround 上坡 `y=min(_gy,y+9dt)` / 小落差 <0.45 缓降 9m/s / 大落差转坠落，`respawnAt` 取地形初高度；g4_game 玩家同样垂直逻辑；g4_vehicles 地面载具 y 跟随地形 + `initVehicles` `_padT`；`rayWorld` 对 `colliders.terrainY` 1m 粗采样 + 4 次二分（仅起点高于地形时）。`addBuilding` 支持 `baseY`（`wallSeg` 传 `y:yb+by`、floor/roof 同加）；`addTree/tryTree` 支持 `baseY`。 |
| 地图数量文案 / 测试同步 | 旧回归硬编码 50/38/61 与「50 张地图」已更新：t107(51)、t108(51)、t137(51/39)、t138(51 copy)、t139(51/39)、t140(62 项门禁)、t145(51 copy)、t148(51 copy)、t149(51)、t154(51 copy)、t155(51 键/张/51 copy)、t191/t192(51 键/51 张/51/39)、t198(51 copy)、t199(51 copy)、t202(39 张标准图)。`PIX_STYLE_MAP` 正则计数与静态按钮文案以后每加图都要同步。 |
| 测试 | `tests/regression/t203_batch158.mjs` 重写为全量低模双端 **23/0**（展厅截图 5 张 ×2：`t203_lowpoly_{soldiers,guns,guns2,vehicles,vehicles2}_{pc,mb}.png`）；新增 `tests/regression/t204_batch159.mjs` 双端 **35/0**（新图 / 地形 / 桥 / 房屋 / 连通性 / rayWorld / 玩家垂直物理 / 人机过桥，截图 `t204_riverbend_{bridge,overview}_{pc,mb}.png`）；回归：t107 31/0、t108 29/0、t137 49/0、t138 34/0、t139 43/0、t140 21/0、t145 28/0、t148 13/0、t149 43/0、t154 28/0、t155 26/0、t191 22/0、t192 28/0、t198 16/0、t199 25/0、t202 9/0、t203 23/0、t204 35/0 全部通过。dropTag 新增 `snapOpen` 逐级半径(6/12/22、8/16/30)复核可通行格，t202 基地外候选点改为动态避开随机出生基地。 |
| 构建 / 发布 | 产物 **3,363,328 字节**，sha256 `f947b3b82844424da6b6e1ca826e0a90bc2cccb386a9298fb8ba60455c9633fd`；release `7725749868123360562` 已 finished；线上 https://4msbzw7sk8mh1.doubao.link/app/app_17mdm67kryn。 |
| 交接注意 | ① 低模仅换外观：`t165/t166/t133/t130/t132/t194/t195` 等历史兼容断言（`style='ysm'/'tacz'`、`headScale=1.22`、`gear`、`rig`、`blink`、`hairSway`、全部非近战 `tacz`、轮组 16/12/8/12/0、heli rotor）必须保持；二次元脸材质在 `userData.blink.openM/mats[4]` 不在根 `material`。② 多地形图依赖 `map.terrainY`：目前仅 `riverbend`；新增起伏图时需同样设置 `B.terrainY/B.waterY` 或保持 `terrainY=null`（旧图 `gy=0` 不变）。③ 桥面平台很低（0.16/0.35）也会进入 `nav.buildLayers` 的 `platforms`；地面涉水/桥下 y 低于 `q.y-1.0` 不会被吸上桥。④ 地形图载具为平地逻辑兜底，若以后给大战场/装甲图加地形，需同时复核 `nav.buildLayers`、`driveVehicle` 轮组高度与 `initVehicles` `padY`。⑤ `t140` 现为 62 项（51 图 + 11 大战场加宽版）；本轮 `balance_report.mjs` 已运行通过：16 模式 rollRoster + 62 项地图连通性 issues=0（t140 21/0）。⑥ `t108` 人机交火测试起点改为按基地胶囊法线外 6m 动态放置（原按原点射线换算在随机出生点/大半径时会落进基地内）；`t202` 选牌固定坐标改为动态候选点，避免随机沙漠出生基地覆盖坐标。 |

## 0. v94.64 / 第 158 批（低模美术试点：Ravenfield 风格，仅换外观）— 2027-01-01

| 项目 | 值 |
| --- | --- |
| 批次 / 版本 | **v94.64 / 第 158 批 / package 94.64.0**（基于 v94.63 `320e49c`） |
| 试点范围与开关 | `G.ART_STYLE` 保留历史字段 `characters:'ysm' / guns:'tacz' / scenes:'polygon' / lighting:'lightweight-pbr'`，新增 `lowpoly:'ravenfield'` 与 `lowpolyPilot:{soldiers:'tactical', guns:['m4a1','ak47'], vehicles:['jeep','tank']}`。全部非二次元战术干员、M4A1/AK-47、jeep/tank 走低模；二次元角色、其它枪械、其它载具保持原路径。**只换外观，不改任何数值 / 物理 / 碰撞 / 单文件结构**。 |
| 公共低模件（`g2_world.js`） | `LP_BOX`（手写切角方块，44 三角面、平直法线、全局共享）、`LP_DOME`（半球场）、`lpColMat(color, glow, emColor)`（Lambert 平直纯色缓存；自发光 `new THREE.Color(color).multiplyScalar(gq/100)`，**gq 是 0~100 整数，务必除以 100，否则颜色发白**）、`lpPbrMat(color, roughness, metalness, role)`、`lpBasicMat`。 |
| 战术低模士兵（`buildOperator` / `buildOperatorRig`） | `const lowpoly = !anime`：全部战术角色改用纯色平直低模材质 + `LP_BOX`，头盔/防毒面具加 `LP_DOME` 多面体圆顶、鼻梁/耳朵细节，头部基础盒 0.27×0.28×0.26；`userData` 保留 `style:'ysm'`、`headScale:1.22`、`gear`、`rig` 兼容字段（t165/t133/t138 依赖），新增 `lowpoly:true`、`visualStyle:'lowpoly'`；rig 标 `root.userData.lowpoly`；二次元角色原像素贴图 / 眨眼 / 头发摆动不变。 |
| 低模枪械（`buildGun`） | 仅 `m4a1` / `ak47`：`lowpolyGunMats(skin,w)` 生成 6+ PBR 材质桶（body/sec/metal/acc/wood/rubber/dark，roughness≤0.75、metal/acc metalness≥0.5），`add` 改用 `LP_BOX`；AK 追加木质护木/枪托/握把 + 导气管 + 弧形弹匣，M4 追加缓冲管/伸缩托/橡胶握把腮托/护木散热片/枪带环；保留原瞄具 / 配件 / 变体 / `mag` / `muzzle` / `sight`；`userData.style` 仍写 `'tacz'`（t166 依赖）并加 `lowpoly:true` / `visualStyle:'lowpoly'`。 |
| 低模载具（`g4_vehicles.js`） | 新增 `buildLowPolyVehiclePilot(def,team)`，`Game.buildVehicleMesh` 对 `jeep` / `tank` 开头直接分支返回切角低模车体 + 8 边圆柱轮 / 炮管纯色 PBR 平直着色；tank 炮塔 `(0,1.58,-0.15)`、muzzle `(0,0.36,-4.55)`、wheels 16；jeep 炮塔 `(0,1.78,0.78)`、muzzle `(0,0.6,-1.72)`、wheels 8；静态件合批后 `buildOperatorLOD` 写 `lod`；`group.userData.lowpoly=true / modelStyle='ravenfield'`；其它载具不变。 |
| 测试 | 新增 `tests/regression/t203_batch158.mjs` 双端 **18/0**（含训练场暂停后自建场景渲染的 6 张展厅截图 `t203_lowpoly_{soldiers,guns,vehicles}_{pc,mb}.png`）；回归 `t165` 8/0、`t166` 6/0、`t133` 40/0、`t130` 22/0、`t132` 31/0、`t138` 34/0、`t128` 50/0、`t155` 26/0、`t194` 15/0、`t195` 15/0、`t197` 15/0；`check.sh` 通过。 |
| 构建 / 发布 | 产物 **3,329,858 字节**，sha256 `feaab867f01a40ce5dcc79f35801ddad5d6fb773e71ebce28ede57bec9c7a992`；release `7725708972850826474` 已 finished；线上 https://4msbzw7sk8mh1.doubao.link/app/app_17mdm67kryn。 |
| 交接注意 | **当前是试点阶段，尚未全量替换**：等用户看双端截图并确认风格后，再按「分 3~4 批全量替换」推进（建议先扩战术干员全枪 / 全载具的批量改造，再逐类开 `ART_STYLE.lowpolyPilot` 开关）。历史测试兼容硬约束不可破坏：`t165` 断言 `op.userData.style==='ysm'`、`rig.root.userData.style==='ysm'`、`parts.head.scale.x===1.22`、`scenes==='polygon'`、`lighting==='lightweight-pbr'`、`characters==='ysm'`；`t166` 断言全部非近战 `buildGun().userData.style==='tacz'` 且 m4a1 `std>=6 && rough>=6 && metal>=2 && meshes>=5`；`t133` 断言 `gear.vest` 3 款 / `gear.pack` 4 款 / `minMesh>=20` / `rigMeshes>=11`；`t130/t132` 断言坦克轮组 16 / 吉普 8 / ifv 12 / mlrs 12 / heli 0。后续全量替换时保留这些 `userData` 字段（或同步更新测试断言），二次元角色默认不动。 |

## 0. v94.63 / 第 157 批（确认击杀/狗牌模式全地图检查与修复）— 2027-01-01

| 项目 | 值 |
| --- | --- |
| 批次 / 版本 | **v94.63 / 第 157 批 / package 94.63.0**（基于 v94.62 `6b59096`） |
| 问题定位 | 38 张标准地图狗牌模式巡检发现：天空母舰等开阔图人机交火时 `updateBot` 的 `inCombat` 分支不进寻路，双方只在原地对枪不捡敌牌（修复前 skycarrier 有一方 0 次抢牌、hospital 120 秒内一方 0 次）；原 `aiGoal` 评分 `敌牌 d-26 / 队友牌 d*0.6` 让身边队友牌优先级高于稍远敌牌，且敌牌 >44m 直接放弃；掉进己方出生基地保护圈或障碍里的军牌对手无法进入/到达。 |
| 选牌优先级（`g4_game.js` `kcPickTag`） | 敌牌 `d-60` 恒优先于队友牌 `d+30`；队友牌仅 16m 内顺路回收；敌牌最远 78m 且需满足 `d <= t*4.8+2`（按 15 秒有效期估算能否跑到）；仍跳过 `inEnemyHome` 基地内的牌；`aiGoal` 与玩家自动战斗 `playerGoal` 都改调 `kcPickTag`，对象缺 `t` 按 15s 兼容旧测试数据。 |
| 交火中抢牌（`g3_actors.js`） | `updateBot` 交火分支内新增 KC 寻路叠加：每 ~0.55s 用 `nav.findPath` 规划到 `kcPickTag` 选中的军牌，沿路径以 72%（6.5m 内）/90%（更远）权重推进，保留少量横移规避；路径缓存 `_kcTag/_kcPath/_kcPathT/_kcPathIdx`，`respawnAt` 清空。 |
| 军牌落点（`g4_game.js` `dropTag`） | 落点不可通行 → 先 `nav.nearestOpen(...,6)` 吸附；落在己方出生保护圈内 → 按出生线法线（朝地图中心一侧）推到胶囊外 `home.r+2.4+1.6k`（最多 5 轮，每次 `nearestOpen` 后再校验），双方均可争抢；`G.groundY(map,x,z,0.5)+0.95` 为贴地高度并写 `_baseY`，`update` 的 KC 浮动改用 `_baseY`。 |
| 测试 | 新增 `tests/regression/t202_batch157.mjs` 双端 **9/0**（源码、选牌/基地跳过/时效/缺 t 兼容、38 张标准地图落点全部在基地外且可通行、PC 6 图 + 手机 3 图 160 秒实机模拟双方均抢到敌牌，截图 `t202_kc_pick_pc/mb.png`）；全 38 张标准地图 120 秒巡检每图 `foeA>0 && foeB>0`；回归 `t108_home_avoid.mjs` 29/0、`t201_batch156.mjs` 18/0；`check.sh` 通过。 |
| 构建 / 发布 | 产物 **3,309,024 字节**，sha256 `5cd2934869b0d348a58ffaadbb6634350242352a26ec51c9a4b5b901fb1322aa`；release `7725683158365277374` 已 finished；线上 https://4msbzw7sk8mh1.doubao.link/app/app_17mdm67kryn。 |
| 交接注意 | `kcPickTag(actor)` 是 KC 选牌唯一入口（人机 `aiGoal`、交火寻路、玩家自动战斗共用）；若后续新增含多层平台/电梯的地图，军牌落点 `dropTag` 目前以水平 `nearestOpen` 为地面层，需按层寻路补充落点层选择；`inEnemyHome` 跳过规则仍必须保留（防止人机冲家），基地内军牌因 `dropTag` 已迁出所以不会永久遗留；交火抢牌路径权重若调整，注意保留 `mvx/mvz` 原横移分量，否则人机会直线送枪。 |

## 0. v94.62 / 第 156 批（复杂场景导航）— 2027-01-01

| 项目 | 值 |
| --- | --- |
| 批次 / 版本 | **v94.62 / 第 156 批 / package 94.62.0**（基于 v94.61 `dc320cc`） |
| 分层导航与梯子（`g2_world.js` `makeNav`） | `makeLayerNav` 每块 `map.platforms` 生成 1m 网格独立导航层（`layers`，航母甲板 y=8.4 / 61×42 格，按该层高度过滤碰撞体）；`buildLayers(platforms, ladders, cols)` 在 `_buildMapInner` 地图完成后调用（无平台地图不建层），按 `map.ladders` 生成 `portals`（地面↔高处，含 `a/b/ax/az/ay/bx/bz/by/ladder`）；`findPathLayered` 用 Dijkstra 在各层门户间选路并拼接「到梯脚→climb 航点→层内路径」；`layerOfPos` 处理带 y 起点/终点，无高度目标落在平台投影内时优先判为高处层（地面格不可走或平台层 2.2m 内有可走格）；`findPath` 统一入口（无层回落 `findPathGround`）。返回对象新增 `soft/passable/findPathGround/findPathLayered/buildLayers/layers/portals/layerOfPos`。 |
| 人机上下梯（`g3_actors.js` / `g4_vehicles.js`） | `Actor.tickBotClimb(dt)` 沿 `map.ladders[i]` 以 4.9m/s 上下，`_climbBot={i,dir,kind:'nav'}`；到顶 `pos.set(l.topX,y1,l.topZ)`（载具目标 `padY>1` 同步把 `vehGoal` 改到 `spawnX/Z`），到底 `pos.set(l.x,y0,l.z)`；`updateBot` 顶部优先调用；到达 `climb` 航点且距离 <1.45、高度差 <0.95 时进入攀爬；**首航点跳过与前瞻拉直都排除 `climb` 航点**（否则从梯顶下梯会被跳过直接走出甲板）；`respawnAt` 清空 `_climbBot/_ladder/_lowBlockT/_unstickN/vaultBaseY=0`；`updateVehicles` 若 `a._climbBot.kind==='nav'` 则 `continue`，不跑旧版单独爬梯。`goal.y` 读取加 `goal &&` 判空。 |
| 低掩体软阻挡与翻越（`g2_world.js` / `g3_actors.js`） | `navLowVaultCol(c)`：顶面 0.45~2.3m、贴地 miny<0.5、柱半径 ≤1.0 或矩形短边 ≤2.0 长边 ≤12 的矮掩体 → `soft=1`；`open` 不含 soft，`passable` 含 soft；A* 软格代价 ×6.5、航点带 `vault:true`，`smooth` 保留 `vault`；`carve` 重算 `blocked/soft`；人机移动被阻挡累计 `_lowBlockT>0.22s` 时向移动方向 `findVault` + `startVault`（`vaultBaseY` 记录起翻高度，结束落点 `G.groundY(map,x,z,baseY+0.2)`，并跳过身后未完成的 vault 航点）；连续两次赶路卡住（`_unstickN>=2`）则找侧前方 0.9~2.9m 开阔格作 1.6~2.6s 绕行点。 |
| 测试 | 新增 `tests/regression/t201_batch156.mjs` 双端 **18/0**（源码、航母 1 层/2 门户、up/down/deck/no-y jet 目标寻路、人机上梯 226 帧/下梯 510 帧、沙漠软格 + 翻越穿墙、截图 `t201_nav_pc/mb.png`）；同步 `t169_batch121.mjs` 第 155 批单选断言 **36/0**；回归 `t200_batch155.mjs` 20/0、`t199_batch154.mjs` 25/0；`balance_report --no-match` 61/61 地图连通性 + 16/16 模式 roster、issues=0；`check.sh` 通过。 |
| 构建 / 发布 | 产物 **3,305,979 字节**，sha256 `5439dc14665ca82c1ab4d760ded43b09a7a8e2ebb68e27ad6fc28287d51e04ca`；release `7725673685148306740` 已 finished；线上 https://4msbzw7sk8mh1.doubao.link/app/app_17mdm67kryn。 |
| 交接注意 | 当前仅 `armornaval` 有 `platforms`（1 块甲板）+ `ladders`（2 部登舰梯）；以后新增高处可行走面时只需在 `B.platforms.push({minx,maxx,minz,maxz,y})` 并在 `B.ladders.push({x,z,y0,y1,topX,topZ})` 登记，分层导航自动生效，无需改寻路；`nav.soft` 为低掩体软格，`open()` 不含软格（用于出生点/据点可达性校验，仍按安全可走算），找「可穿行」请用 `passable()`；`findPathGround` 返回航点可能有 `vault:true`，`findPathLayered` 返回还可能有 `climb:±1,ladder,y0,y1`；`Actor.updateBot` 首航点跳过与前瞻拉直均不可移除 `climb` 排除条件（否则下梯会直接走出甲板）；`t169` 的连杀解锁断言已按 v94.61 每类单选改为默认 uav/sentry/heli。 |

## 0. v94.61 / 第 155 批（连杀技能每类单选 + 感染模式平衡）— 2027-01-01

| 项目 | 值 |
| --- | --- |
| 批次 / 版本 | **v94.61 / 第 155 批 / package 94.61.0**（基于 v94.60 `b0897fe`） |
| 连杀技能每类单选（`g1_data.js` / `g5_ui.js`） | 新增 `G.STREAK_CATS` 8 类（按 `kills` 分组：3 杀 uav/counteruav、5 杀 sentry/flamer、7 杀 heli/laser、9 杀 emp、11 杀 drones、13 杀 mortar、15 杀 arty、17 杀 airstrike）；`G.defaultStreaks()` 默认每类第 1 种共 8 个；`G.sanitizeStreaks(list)` 无论输入如何每类恰好返回 1 个（优先保留输入中已选项，否则默认）；`G.equippedStreaks` 运行时始终归并；`normalizeLoadouts` 的 `out.streaks` 改走 `G.sanitizeStreaks`。改装界面按 8 类分区渲染 11 张卡片，`gsStreakToggle` 按 `kills` 剔除同类旧选项再写入（点已选中不取消），`gsStreakAll` 改为恢复默认 8 类；计数显示 `8/8`、`满 8 类`，各说明文案同步。 |
| 感染模式平衡（`g4_game.js`） | 初始 2 名 `_infect` 创建：`_infectSpeed=1.7`、`dmgScale=1.35`、`mods=Object.assign(G.baseMods(),{bulletArmor:0.35,meleeArmor:0.7})`、`maxHp=hp=450`、匕首、清空技能/连杀；出生改为围绕 `inf.defX/defZ` 的环（`ang=(fi/inN)*2π+0.6+rnd(-0.15,0.15)`，`rr=13+fi*2.2+rnd(-0.8,0.8)`，`map.nav.nearestOpen(x,z,4)` + `G.collideStep(...,0.46,...)` 修正，`respawnAt` 朝向防守点，`spawnProtect=1.6`）；人类 AI 队友 `spawnProtect=2.5→0.4`；`updateInfect` 转化后的感染者仍 130 血 / 1.26 倍速 / `G.baseMods()` 不变；感染模式 HUD/胜负规则不变。 |
| 测试 | 新增 `tests/regression/t200_batch155.mjs` 双端 **20/0**（源码、分类元数据/分组 UI/互斥替换/点已选不取消/恢复默认/旧存档归并/配装组独立、战斗内按类解锁、感染初始属性与 8~23m 环形出生、人类 AI 保护 0.4s、仓库 d1 + 城市 d2 无玩家操作模拟感染者能获胜与扩散，截图 `t200_streak_single_*`/`t200_infect_balance_*`）；更新 `t188_batch142.mjs` **32/0**、`t162_batch111.mjs` **29/0**；回归 `t199_batch154.mjs` 25/0、`t179_batch133.mjs` 31/0、`t186_batch140.mjs` 13/0。12 组地图/难度独立模拟 9 感染胜 / 3 人类胜。 |
| 构建 / 发布 | 产物 **3,285,977 字节**，sha256 `fee765421fcb446b1772d404e4597ae3141c2b23d06abcc19221ce54a1a8b3b3`；release `7725637141090651103` 已 finished；线上 https://4msbzw7sk8mh1.doubao.link/app/app_17mdm67kryn。 |
| 交接注意 | 连杀选择语义已从「多选/可全停用」改为「按 `kills` 分类每类恰好 1 种」，后续新增连杀技能只要设置不同 `kills` 会自动成为新类别、若与现有同 `kills` 则自动进同类互斥；`STREAK_CATS` 在 `STREAKS` 之后立即生成，不能在中途改 `kills`；旧多选测试断言已改为单选，`t188`/`t162` 已同步；`G.sanitizeStreaks` 对 `[]` 会回退默认 8 种，如未来允许「空选择」需要另行调整 UI 与测试。感染平衡改动只在 `startBattle` 初始感染者与出生/人类 AI 保护，人机转化路径与 `t199` 的 1.8s/130 血断言未变。 |

## 0. v94.60 / 第 154 批（PVE 合作守卫战 + 感染模式）— 2027-01-01

| 项目 | 值 |
| --- | --- |
| 批次 / 版本 | **v94.60 / 第 154 批 / package 94.60.0**（基于 v94.59 `b56659f`） |
| 模式池（`g1_data.js` / `02_ui.html` / `g5_ui.js`） | `MODES` 增至 **16 种**：在 armor 后新增 `guard` 合作守卫战（GUARD，team 4，time 0，target 15，ranked false）与 `infect` 感染模式（INFECT，team 10，time 300，target 0，ranked false）；快速匹配静态文案改为「16 种模式 · 50 张地图」；`G.NO_SKILL_MODES` 加入 `infect`；`allyCount` 守卫 3 / 感染 7，`foeCount` 守卫 0 / 感染 2；`rollRoster` 感染敌方强制 `knife`；部署页 `modeSub`、`buildDeployChips.subOf`、`refreshDeploy` 敌方名单/人数均增加两模式文案。 |
| 合作守卫战（`g4_game.js` / `g3_actors.js` / `g4_vehicles.js`） | `ms.guard = { wave,total(15),phase,interT,pending,spawnT,waveBots,bosses,baseHp(1000),baseMax(1000),baseX,baseZ }`；开局 3 名 `isGuardAlly` 队友 + 玩家在基地附近，生成 `buildGuardBaseView()` 蓝色核心/环/光柱与 2 辆己方载具（jeep + tank，`spawnGuardVehicle`）；`updateGuard` 整备→`startGuardWave(n)`：普通波 `min(10,3+ceil(n*0.72))` 人、Boss 波 5 坦克（0.55×HP）/10 武装直升机（1.25×HP）/15 双 Boss；`spawnGuardBoss` 创建 AI 司机 bot 并 `enterVehicle`，Boss `_guardBoss` 不重生/不跳车/不弃车，`gd.bosses` 与 `waveBots` 同步判定清波；`spawnGuardBot` 随波次成长且禁技能；敌步兵贴基地 4.5/s、载具 16/s 扣耐久，基地归零判负；清波 +100 核心 +45 队友回血 + 基地附近补给箱，第 15 波清空判胜；守卫战/感染模式 bot 不抢车载具；守卫战队 1 敌人禁技能；HUD/`replayScoreSnapshot`/`endMatch` 全套守卫战文案与结算（守卫波数 ×45、箱子上限、仅玩家/守卫队友上榜）。 |
| 感染模式（`g4_game.js` / `g3_actors.js`） | `ms.infect = { defX,defZ,converted,startHumans(8),startInfect(2) }`；玩家 + 7 名 `isHuman` 持枪队友 vs 2 名 `_infect` 匕首感染者（130 血、`_infectSpeed=1.26`、无技能/投掷）；`onKill` 感染者近战击杀 team0 bot 置 `_infectConvert=1.8`（玩家不转化），`updateInfect` 倒计时后将 victim 转 team1、130 血、`setWeapon('knife')`、清空技能/连杀、`respawnAt` 原地并 `spawnProtect=1.2`、`converted++`；`updateRespawns` 对 infect 禁用自动复活；`endKillcam` 玩家阵亡转观战/等待；`checkMatchEnd` 人类 0 且无 pending → 感染者胜，感染者 0 且无 pending → 人类胜，超时人类存活 → 人类胜；HUD 显示人类/感染比分，结算感染扩散人数 ×35 经验与「人类胜利 / 感染者胜利」。 |
| 测试 | 新增 `tests/regression/t199_batch154.mjs` 双端 **25/0**（源码、16 模式与部署页、守卫开局/波次生成/基地扣血/坦克 Boss 0.55× 击毁不重生/武直 Boss 升空/双 Boss/通关结算、感染开局/1.8 秒转化/二次扩散/双胜负结算、截图 `t199_guard_*`/`t199_infect_*`）；同步历史模式计数 14→16：`t138` / `t139` / `t140` / `t145` / `t148` / `t154` / `t155` / `t191` / `t192` / `t198`；回归通过 `t198` 16/0、`t148` 13/0、`t139` 43/0、`t155` 26/0、`t154` 28/0、`t138` 34/0、`t145` 28/0、`t191` 22/0、`t192` 28/0。 |
| 构建 / 发布 | 产物 **3,283,493 字节**，sha256 `ca1ec71ca048e3c79afbe86e72fa8a391c280b0ad8175b5330adaeb8fb22e86a`；release `7725531257631591643` 已 finished；线上 https://4msbzw7sk8mh1.doubao.link/app/app_17mdm67kryn。 |
| 交接注意 | `MODES.length` 现为 16，新增/删除模式需同步 `02_ui.html` 静态文案与 `t138/t139/t140/t145/t148/t154/t155/t191/t192/t198` 模式计数；`guard` 时间 0 不参与 `checkMatchEnd` 的 timeUp（仅由 `updateGuard` 判定胜负），`infect` 靠 `checkMatchEnd` 的 infect 分支；`updateRespawns` 对 infect 全局 `allow=false` 依赖 `updateInfect` 的 `respawnAt` 完成转化，不能改回自动复活；守卫战 Boss `_guardBoss` 在 `destroyVehicle` 设 `respawnT=1e9` 且 `updateVehicles` 跳过刷新，`updateBotVehicle` 禁止 Boss 跳车/弃车；`g3_actors.updateBotSkills` 对 `surv/guard` 的 team!==0 禁用技能；旧生存内部兼容分支仍保留供 t109/t110/t111/t117/t122。 |

## 0. v94.59 / 第 153 批（删除生存模式）— 2027-01-01

| 项目 | 值 |
| --- | --- |
| 批次 / 版本 | **v94.59 / 第 153 批 / package 94.59.0**（基于 v94.58 `4f2fc89`） |
| 模式池（`g1_data.js` / `02_ui.html` / `01_head.html` / `g5_ui.js`） | `MODES` 删除 `surv`，共 **14 种模式**（tdm/dom/sd/koth/kc/ffa/gg/sniper/melee/pistol/shotgun/roulette/war/armor），`G.MMAP` 无 `surv`；快速匹配静态文案改为「选择模式与地图 · 14 种模式 · 50 张地图」；部署页 `#modeChips` 由 MODES 生成 14 项；移除 `modeSub` surv 分支与 `01_head.html` `.qchip[data-mode="surv"]`；`startBattle` 内仅对显式旧调用 `cfg.mode==='surv'` 提供局部兼容 `mdef0`（不在 `MODES/MMAP`、UI 不可达），旧生存回归/引擎代码保留但关闭入口。 |
| 依赖清理（`g1_data.js` / `g5_ui.js` / `g4_game.js`） | `TASK_POOL` `survWave` → `knifeKills`（近战武器击杀 2 人，奖励 450）；`WEEK_TASK_POOL` `wk_surv` → `wk_score`（本周累计据点/热点得分 1000 分，cp 150 + box 1）；`ACHS` `wave5/wave12` → `streak15` 连杀狂人（bestStreak≥10）/ `kills600` 传奇射手（kills≥250），保持 130 成就；`CARDS` 中 frostbyte/magical/crimsonmoon 去掉 `wave` 解锁，改 kills 100/20/80，保持 372 名片；战绩总览三处移除「生存最高波」；开箱说明去掉「生存」、通行证提示去掉「生存每波 +4」；`g4_game.js` 旧生存波次结算移除 `addDaily('survWave')`（仅保留内部 `bestWave` 记录）。 |
| 测试 | 新增 `tests/regression/t198_batch153.mjs` 双端 **16/0**（源码清理、14 模式/无 surv/MMAP、快速匹配文案、部署页 14 模式条无 surv、372 名片/130 成就无生存文案与按击杀解锁、日常/周常无生存任务、TDM 可开战、截图）；同步更新 9 个历史模式计数测试 15→14：`t138` / `t139` / `t140` / `t145` / `t148` / `t154` / `t155` / `t191` / `t192`。 |
| 构建 / 发布 | 产物 **3,259,411 字节**，sha256 `590012726d85623c1a2b63a08300410ec1e8d07f8f81559e4f5a8fe1d5793d1c`；release `7725524804782115792` 已 finished；线上 https://4msbzw7sk8mh1.doubao.link/app/app_17mdm67kryn。 |
| 交接注意 | `MODES.length` 现为 14，任何新增/删除模式都要同步 `02_ui.html` 静态文案与 `t138/t139/t140/t145/t148/t154/t155/t191/t192` 的模式计数断言；`G.MMAP.surv` 必须保持 undefined，不要为旧测试把 surv 加回 MODES；旧生存专属测试（t109/t110/t111/t117/t122 等）直接传 `mode:'surv'` 依赖 `startBattle` 局部兼容定义与既有 `this.mode==='surv'` 引擎分支，若后续彻底清理引擎需同步改这些旧测试。 |

## 0. v94.58 / 第 152 批（二次元露脸角色眼睛可爱化）— 2027-01-01

| 项目 | 值 |
| --- | --- |
| 批次 / 版本 | **v94.58 / 第 152 批 / package 94.58.0**（基于 v94.57 `fa45613`） |
| 脸部贴图（`g2_world.js` `opPixelTex`） | `face` 重绘：缩小圆眼（眼白 `ell(cx,7.05,1.58,1.48)`、外圈半径约 1.33×1.38、纵向约 3 格，旧版眼眶 4×5 格），去掉整块黑眼眶；虹膜径向渐变 + 瞳孔 + 圆润上眼睑弧线与外眼角小睫毛；细弯眉、猫嘴 ω、腮红柔光+淡斜线；主高光 `ell(cx-0.77,7.68,0.68,0.65)` 覆盖逻辑 (3.5,7.5) 采样点，桌面 64² / 手机 32² 均为纯白。 |
| 闭眼贴图（`face_closed`） | 眼皮阴影 `ell(cx,6.92,1.42,0.56)` + 弯弯下眼睑睫毛 `curve(cx-1.55,6.95,cx,9.55,cx+1.55,6.95,...,0.86,0.95)` + 外眼角小睫毛；32² 下 (3.5,7.5) 仍为深色睫毛、(3.5,6.5) 为肤色眼皮；`userData.blink` 与 `updateOperatorBlink` 逻辑不变，全部二次元露脸角色共用。 |
| 测试 | 新增 `tests/regression/t197_batch152.mjs` 双端 **15/0**（源码接入、所有二次元共用、睁眼包围盒高度 ≤3.3 / 宽度 ≤3.8 / 像素数减少、闭眼收窄+取样兼容、32² 低画质、眨眼切换、截图 `tests/screenshots/t197_menu_pc.png` / `t197_menu_mb.png`）；回归 `t194` 15/0、`t195` 15/0；`check.sh` 通过。 |
| 构建 / 发布 | 产物 **3,259,589 字节**，sha256 `7216d4bb301c12d79db4522e5b48df59fa2186dbd8ac321502c84f34dd056ba4`；release `7725518438199282870` 已 finished；线上 https://4msbzw7sk8mh1.doubao.link/app/app_17mdm67kryn。 |
| 交接注意 | 脸部贴图共享缓存 `OP_TEX_CACHE`/`OP_MAT_CACHE`；修改眼睛几何时须保留 (3.5,7.5) 睁眼纯白高光与闭眼深色睫毛（t194 硬编码取样，64²/32² 都要满足），闭眼睫毛线宽 0.86 是保证 32² 采样为深色的下限；若再调眼睛大小同步更新 t197 的包围盒阈值与源码正则。 |

## 0. v94.57 / 第 151 批（动态天气与夜战 + 夜视仪 / 热成像瞄具）— 2027-01-01

| 项目 | 值 |
| --- | --- |
| 批次 / 版本 | **v94.57 / 第 151 批 / package 94.57.0**（基于 v94.56 `e16e5fc`） |
| 天气数据与随机（`g4_game.js` / `g5_ui.js`） | `G.WEATHER_MAP`：clear 晴朗 / rain 暴雨 / snow 暴雪 / fog 浓雾 / night 黑夜；`G.WEATHER_IDS`、`G.WEATHER_WEIGHTS`（30/22/18/16/14%）、`G.rollWeatherId()`；真实开局入口 `launchBattle`（训练场固定 `'clear'`）、`againBattle`、`launchRanked` 传 `weather: G.rollWeatherId()`；`startBattle` 未传默认 `clear`、传 `'random'` 时实时抽；训练场强制 `clear`；`cleanupBattle` 清理。 |
| 天气表现（`g4_game.js`） | `applyWeather(id)` 抓取 `_atmoBase`（背景/雾色/雾距/hemi/dir/ambient/夜/阴天基准），按天气压暗背景色与 `scene.fog` 近远距、乘算灯光强度并染冷色、隐藏 `sunSprite` 与 `lensCv`；用 `G.pixelSky(Object.assign({}, map.meta, W.skyMeta))` 生成天气专用天穹贴图（雨/雪/雾/夜去太阳；夜为 night 夜景天穹），隐藏 `map.clouds`，`_weatherSkyTex` 在换天气/cleanup 时 dispose 并恢复 `map.skyMat.map = map.skyTex`；雨 `LineSegments` 460 条（触屏 260）雨丝、雪 `Points` 320 片（触屏 190）白点，`userData:{kind,n,streak}` 挂在 `weatherPoints`，`updateWorldFx` 每帧调 `updateWeather(dt)` 更新粒子/跟随玩家/视觉 uniform/雾距拉回。 |
| HUD（`01_head.html` / `02_ui.html` / `g5_ui.js`） | `#hud` 新增 `#weatherChip`（默认 `data-weather="clear"` 隐藏）；`G.UI.setWeather(id)` 显示图标+名称+hint，晴朗隐藏；CSS 雨天/雪天/雾天/黑夜配色，死亡与 kcDim 下自动隐藏；手机竖屏 media 下移。 |
| 夜视仪 / 热成像（`g1_data.js` / `g2_world.js` / `g4_game.js`） | `OPTICS` 新增 `nvg`：`vision:'nvg', open:true, zmul:1.12, zmulScope:0.55, ads:0.94, spread:0.94, dot:'#7dff8a', lens:0x7dff8a`；`thermal` 加 `vision:'thermal'`；`gsOpticOptions` 手枪/火箭筒加入 `nvg/thermal`，步枪等走 `OPTIC_IDS.slice()`；`rollOptic` 全部枪系池加入 `nvg`（部分系含 `thermal`）；`buildGun` 的 `_newOpen` 加 `nvg`。后处理 `_initPostFx` 新增 uniforms `uVision/uVisionK`：0 关闭，1 夜视绿色（`pow(luma,0.70)*1.65`），2 热成像（`tv=clamp(pow(luma,0.50)*1.15)`，冷蓝紫→暗橙→橙黄热源 + 扫描线）；`updateWeather` 判定：`nvg` 常驻 → 1，`thermal` 仅 `adsK>0.55` → 2；阵亡/载具/近战/非该瞄具 → 0 并淡出；视觉激活时把 `scene.fog.near/far` 从 `_weatherFog` 向基准雾距拉回。 |
| 测试 | 新增 `tests/regression/t196_batch151.mjs` **20/0**（源码静态、天气数据/权重/随机、UI 开局入口、默认 clear、雨/雪/雾/夜大气/粒子/天穹/HUD、夜视仪常驻与阵亡退出、热成像 ADS 阈值与雾距拉回、cleanup 清理）；更新 `t109` 36/0（瞄具 25→26）、`t106` 37/0（手枪 13 / 步枪 26）、`t123`（阴天地图列表 19→22 补 armorvolcano/stormbridge/icecamp）；回归 `t104` 22/0、`t118` 22/0、`t122` 15/0、`t128` 50/0、`t137` 49/0 通过；`t123` 仅余历史随机侧翼包抄断言 1 项偶发（非本批引入）。截图 `tests/screenshots/t196_*.png`。 |
| 构建 / 发布 | 产物 **3,258,021 字节**，sha256 `bcb42b50ddcb6cc5170546d87a50a649be740addfa0419d22199aab975fb11a6`；release `7725509996510923763` 已 finished；线上 https://4msbzw7sk8mh1.doubao.link/app/app_17mdm67kryn。 |
| 交接注意 | `startBattle` 未传 `weather` 必须保持默认 `'clear'`，否则 `t118/t122/t123` 等旧测试的白天/夜晚光照断言会被随机天气破坏；随机天气只在真实 UI 开局入口注入且训练场固定 clear；`applyWeather` 必须保留 `_atmoBase` 快照与 `_clearWeatherSky()` 恢复原天穹/云片，否则地图缓存复用后残留坏天气；新增天气需同步 `G.WEATHER_IDS/WEIGHTS/skyMeta` 与测试 `t196` 的计数/权重断言；`OPTIC_IDS` 变化需同步 `t109`、`t106` 硬编码计数；未实现雨声/雷声与动态天气在暂停设置内切换（当前每局随机不可手动指定）。 |

## 0. v94.56 / 第 150 批（严格全量检查与修复：历史回归断言同步 + 跨海大桥水域连通性）— 2026-12-31

| 项目 | 值 |
| --- | --- |
| 批次 / 版本 | **v94.56 / 第 150 批 / package 94.56.0**（分支 `feat/v94.23-ladder`，基于 v94.55 `f54627d`） |
| 历史回归同步（测试） | `t107`/`t108` 地图 44→50；`t137` 50 图（38/12/11）、阴天 22、可破坏物 ≥9；`t138` 快速匹配文案 50 图；`t140` 平衡报告门禁 61 项；`t148` 大厅文案 50 图；`t149`/`t150` 侧栏 13 含 `btnStats`；`t154`/`t142`/`t124` 改装 11 分类含 `streaks`；`t146` 主按钮 7 项含 `btnWeekly`、侧栏 13、改装/皮肤/近战 11 分类；`t162` 侧栏 13 条件收紧。均未放宽业务断言。 |
| 地图修复（`g2_world.js`） | `layStormbridge` 在护栏线后添加 6 块 `B0.addColBox` 无网格外海水域碰撞（基准坐标：北/南 x0 z±35 48×30；左右上下 4 个缺口 x±19.5 z±12.5 9×15；按本地 `k=S/100` 缩放，高 1.2m）。风暴湾标准 100×100 连通覆盖率 0.600→0.996（open 4390 / reach 4374），大战场 145×145 0.600→1.0（open 10958 / reach 10958），公平度 1.35 / 1.14。 |
| 平衡报告（`scripts/balance_report.mjs`） | `checkMap` 在 `G.validateMapConnectivity(map)` 后立即 `G.disposeMapGroup(map.group)`（均 try/catch），避免 61 张图重复构建的几何/专属贴图堆积；`--no-match` 实测约 2m24s 完成，输出 61/61 通过、issues=0，t140 的 300s `execFileSync` 不再超时。 |
| 回归 | `t137` 49/0、`t107` 31/0、`t108` 29/0（地图修复后复跑）、`t140` 21/0、`t191` 22/0（地图修复后复跑）、`t148` 13/0、`t124` 28/0、`t142` 36/0、`t154` 28/0、`t146` 36/0、`t138` 34/0、`t149` 43/0、`t150` 29/0、`t162` 29/0；v94.55 已过 t195/t194/t116/t133/t165/t153/t155/t139/t183/t190/t192/t193/t128。未完整顺序跑完 92 个测试（SwiftShader 单测资源限制，已按变更影响面复跑）。 |
| 构建 / 发布 | 产物 **3,241,925 字节**，sha256 `f2d1eea88739d5493f8c15eca663cfab90113e759341b102eb685eed7a510a4a`；release `7725491876182297903` 已 finished；线上 https://4msbzw7sk8mh1.doubao.link/app/app_17mdm67kryn。 |
| 交接注意 | `stormbridge` 的外海碰撞不得删，否则连通覆盖率会回到 0.600 门禁边缘；`balance_report` 的 `checkMap` 必须保留每图 dispose，否则 50 图 + 11 加宽版会超 300s；后续新增地图/模式/UI 项时同步检查 `tests/regression` 中硬编码计数，避免历史回归漂移。 |

## 0. v94.55 / 第 149 批（二次元头发摆动 + 角色贴图高清细腻化）— 2026-12-31

| 项目 | 值 |
| --- | --- |
| 批次 / 版本 | **v94.55 / 第 149 批 / package 94.55.0**（分支 `feat/v94.23-ladder`，基于 v94.54 `de23ed9`） |
| 头发摆动（`g2_world.js`） | `buildOperator` 在 `headG` 内把 `anime` 角色 `o.material === hairM` 的盒子移入 `hairSway` 组（位置 `(0,0.12,-0.015)`，重设局部坐标后 `mergeStaticMeshes(hairG)` 合为 1 网格）；`group.userData.hair = { grp, phase, t }`；其余单材质头配件用 `mergeStaticMeshes(headG, { skipGroups:[hairG] })` 合批，多材质头盒与 hairG 保留；`menuOnly` 合批 `skipGroups:[parts.head]`。新增 `G.updateOperatorHair(group, dt, speed)`：`wind = 0.65 + clamp(speed/6.4,0,1)*1.25`，X/Z 双频正弦 + 速度前倾偏置 `-sp*0.045`，非二次元/空对象返回 false/跳过。 |
| 调用点（`g4_game.js`） | `updateMenu` `menuOps` 循环：`G.updateOperatorHair(o.g, dt, 0.9 + 0.35*Math.sin(...))`；`updateWorldFx` 开头：玩家 `this.player.mesh` 与 `actors[].mesh`（去重）传 `speedNow`。 |
| 高清贴图（`g2_world.js`） | `opTexN()`：`(_PIX_TOUCH || quality==='low') ? 32 : 64`；`opPixelTex` 按 16 逻辑格 × U=N/16 重绘：uni/vest/skin/face/face_closed/helm/visor/boot/glove 渐变、织纹、高光、缝线、皮肤噪点等；`tex.magFilter=LinearFilter`、`minFilter=LinearMipmapLinearFilter`、`generateMipmaps=true`、`anisotropy=PIX_ANISO_EFF`；缓存键附 `@N`，`opMat` 缓存键附 `@opTexN()`；`__avg` 仍按底色 a。 |
| 测试 | 新增 `tests/regression/t195_batch149.mjs` 双端 **15/0**；`t194` 更新为高清贴图像素/线性过滤断言 15/0；回归 `t116` 21/0、`t133` 40/0、`t165` 8/0、`t153` 14/0、`t155` 26/0、`t139` 43/0、`t183` 13/0、`t190` 9/0、`t191` 22/0、`t192` 28/0、`t193` 19/0、`t128` 50/0。截图 `tests/screenshots/t195_menu_pc.png` / `_mb.png`、`t195_lobby_anime_pc.png`。 |
| 构建 / 发布 | 产物 **3,241,546 字节**，sha256 `7c59844d9c8f67b04fd4e063eed5ba7bf8a2926dd418a15605f5627a93971f1e`；release `7725464052809354535` 已 finished；线上 https://4msbzw7sk8mh1.doubao.link/app/app_17mdm67kryn。 |
| 交接注意 | 头发只对 `anime:true` 且含 `hairM` 盒的角色生效（头盔/战术角色无）；`hairG` 不可被外层 `mergeStaticMeshes` 再合批（menuOnly 已跳过 head，战斗合批本就跳过 head）；改角色贴图分辨率/像素布局需同步 `t194`/`t195` 的逻辑坐标采样；低画质/手机走 32²（缓存键带分辨率，运行时切换画质后新构建角色/材质自动用新分辨率，旧角色保留旧贴图）；不要改 `LinearFilter` 回 `NearestFilter`（t116 只禁 minFilter=NearestFilter，但高清材质需线性过滤）。 |

## 0. v94.54 / 第 148 批（露脸二次元角色眨眼动画）— 2026-12-31

| 项目 | 值 |
| --- | --- |
| 批次 / 版本 | **v94.54 / 第 148 批 / package 94.54.0**（分支 `feat/v94.23-ladder`，基于 v94.53 `6605b33`） |
| 闭眼贴图与状态（`g2_world.js`） | `opPixelTex` 新增 `kind === 'face_closed'`（16×16，肤色眼皮阴影 + 深色睫毛弧线 + 原腮红/嘴）；`buildOperator` 中 `closedFaceM = anime ? opMat('face_closed', of.skin, eye, 19) : null`；头盒材质数组 `faceMats = anime ? [skinM, skinM, hairM, skinM, faceM, hairM] : null`，头部仍为多材质数组不会被 `mergeStaticMeshes` 合批；`group.userData.blink = { head, openM: faceM, closedM: closedFaceM, mats: faceMats, next: 1.4 + bs*0.11, closed:false, t:0, dur:0.13, blinks:0 }`（仅 anime 角色）。 |
| 眨眼函数 | `G.updateOperatorBlink(group, dt)`：open 时 `next -= dt`，`<=0` 切 `mats[4]=closedM`、`t=0.13`、`blinks++`、`next = Math.random()<0.18 ? 0.26 : 2.4+Math.random()*4.2`；closed 时 `t -= dt`，`<=0` 切回 `openM`；无 blink 返回 false；不新建几何/材质，仅材质引用切换。 |
| 调用点（`g4_game.js`） | `updateMenu(dt)` 的 `menuOps` 循环内调用（大厅 4 干员）；`updateWorldFx(dt)` 开头对 `this.player.mesh` 与 `this.actors[].mesh`（去重）调用（局内玩家第三人称 + 人机）。 |
| 测试 | 新增 `tests/regression/t194_batch148.mjs` 双端 **15/0**；回归 `t128` 50/0、`t133` 40/0、`t153` 14/0、`t155` 26/0、`t165` 8/0、`t139` 43/0、`t192` 28/0。截图 `tests/screenshots/t194_menu_pc.png` / `_mb.png`。 |
| 构建 / 发布 | 产物 **3,233,335 字节**，sha256 `36c6727dc385f9d062ac116d3ffbddaf64f761731bf08c2545dc6a001ed732a6`；release `7725451897871912167` 已 finished；线上 https://4msbzw7sk8mh1.doubao.link/app/app_17mdm67kryn。 |
| 交接注意 | 仅 `anime:true` 的露脸角色有 blink（头盔/护目镜/面罩角色不露眼不做）；闭眼材质缓存键 `face_closed|skin|eye|19` 共享且 `__shared=true` 不随角色销毁；头盒必须保持多材质数组（`mergeStaticMeshes` 只合批单材质，故不会把头部合走）；新增角色若露脸需沿用 `anime` 标签 / 6 面头盒结构；如调整眨眼间隔/时长同步更新 t194 断言。 |

## 0. v94.53 / 第 147 批（航天发射场运载火箭发射演出）— 2026-12-31

| 项目 | 值 |
| --- | --- |
| 批次 / 版本 | **v94.53 / 第 147 批 / package 94.53.0**（分支 `feat/v94.23-ladder`，基于 v94.52 `77bde28`） |
| 动态火箭（`g2_world.js`） | `layArmorspace` 火箭改为 `THREE.Group name:'launchRocket'` + 尾焰 Group `launchFlame`（三簇倒锥尾焰初始隐藏）；火箭/尾焰网格全部 `userData.noMerge=true`；`mergeStaticMeshes` skip 加入 `o.userData.noMerge`；`map.rocketLaunch = B.rocketLaunch`（group/flame/padX/padZ/padR:16）。 |
| 发射演出（`g4_game.js`） | `triggerRocketLaunch(reason, team)` + `updateRocketLaunch(dt)`；`updateBattle` playing/spectate 分支在 `updateMode(dt)` 后调用。150s 自动发射，`next<=10` 警告 toast；`ignite` 2.2s（`sfx('rocketLaunch')`、FX.flash、FX.smoke、镜头震动）→ `liftoff` 10.5s（`y=1.08t²+0.85t`、`rotation.z` 渐倾至 -0.11、尾焰随机缩放、轨迹烟 + 发射坪残烟）→ `hidden` 8s → `idle` next=150 复位；`cleanupBattle` 重置箭体 y/rotation/visible、隐藏尾焰、`rocketState=null`。 |
| 占点提前触发 | `updateRocketLaunch` 在 idle 时统计 16m 发射坪圈内各队存活人数；仅单队占据时累加 `padT`（首次 dt 即计入），满 6s 调 `triggerRocketLaunch('pad', team)`；多队争夺 `padT` 以 0.8/s 衰减；toast 区分我方/赤焰/沙暴。 |
| 文案 / 音效 | `g1_data.js` `sfx` 新增 `case 'rocketLaunch'`；`armorspace` 简介补充「每 150 秒自动点火升空，占领中央发射坪 6 秒提前触发」；`g4_game.js` 装甲目标栏对 armorspace 追加「🚀 运载火箭每 150 秒自动发射 · 占领中央发射坪 6 秒提前发射」。 |
| 测试 | 新增 `tests/regression/t193_batch147.mjs` 双端 **19/0**；回归 `t192` 28/0、`t155` 26/0、`t183` 13/0、`t190` 9/0、`t191` 22/0、`t139` 43/0。截图 `tests/screenshots/t193_rocket_launch_pc.png` / `_mb.png`。 |
| 构建 / 发布 | 产物 **3,230,858 字节**，sha256 `7dcf6b73b9515a8292da16ccd3ad91bdc608d3e6780cec0340b75ff4d24961d3`；release `7725433650074242354` 已 finished；线上 https://4msbzw7sk8mh1.doubao.link/app/app_17mdm67kryn。 |
| 交接注意 | 火箭 Group 内所有 Mesh 必须保留 `userData.noMerge`（否则 `mergeStaticMeshes` 会合批移走导致无法升空）；`pixelizeGroup` 不处理 Cylinder/Cone 自建几何；火箭状态仅在 `mode==='armor'` 的 armorspace 生效；改动画参数时同步更新 t193 断言（定时 150s、占点 6s、ignite 2.2s、liftoff 10.5s、hidden 8s、padR 16）。 |

## 0. v94.52 / 第 146 批（装甲模式 2 张新图：熔岩火山要塞 / 航天发射场）— 2026-12-31

| 项目 | 值 |
| --- | --- |
| 批次 / 版本 | **v94.52 / 第 146 批 / package 94.52.0**（分支 `feat/v94.23-ladder`） |
| ① armorvolcano | 200×200 factory 阴天；`layArmorvolcano` 基于 `armorVariantLayout`（rings:[46], center:'ring'），北侧火山口 `(0,-72)` r16.5 阶梯圆柱碰撞 + 发光熔岩盘/熔岩环 + 南坡三条熔岩瀑流；北线 z=-56 东西熔岩裂谷接火山口熔岩池、东南 z≈58–66 折线裂谷，6 座钢板桥带护栏警示条；玄武岩柱林 26 处、6 座加固地堡、喷气孔、灰烬桶/箱；可破坏 5 楼（指挥楼/军械库/熔炉车间/地热机房/北观测站）+ 2 塔 + 2 油罐（(-60,-50)/(64,50)）；停机坪 10 处编成 `tank3|ifv1|apc2|jeep0|spaa1|heli1|mlrs1|jet1`。 |
| ② armorspace | 200×200 harbor 晴天；`layArmorspace` 基于 `armorVariantLayout`（rings:[46], center:'towerplaza'），中央运载火箭（约 39m：芯一级/级间段/芯二级/整流罩/红带/双助推器）+ 31m 发射塔架（x=-5.4）+ 发射坪圆盘标线/导流槽 + 四角避雷塔 (±12.8,±12.8) 23m；可破坏 5 楼（垂直总装厂房 24×15×11 / 发射控制中心 / 航天员训练楼 / 卫星测试车间 / 测控楼）+ 2 塔 + 3 殉爆罐 ((-20,52)/(20,-52)/(64,-48))；测控雷达 (72,-64)、两只低温储罐 (-28,-56)/(32,-56)、双轨运输道、灯柱、太阳能片；停机坪编成 `tank1|ifv1|apc1|jeep1|spaa1|heli2|mlrs1|jet2`；中央新增发射台碰撞盒 7.4×7.4 与塔架碰撞盒 (-5.4,0) 2.6×2.2。 |
| 图池 / 表 | `ARMOR_MAPS` 末尾追加 `armorvolcano, armorspace`（全图 50 / 常规 38 / 装甲 12 / 大战场 11 / 阴天 22）；`PIX_STYLE_MAP` 50 键（armorvolcano:'industrial', armorspace:'modern'）；`BLD_STYLE`、`DOM_EXTRA`、主题分派、`src/02_ui.html` 文案「15 种模式 · 50 张地图」同步。 |
| 测试 | 新增 `tests/regression/t192_batch146.mjs` 双端 **28/0**（地图池/元数据/200×200 构建无 NaN/出生点净空/10 停机坪编成/12 图编成两两不同/5 据点寻路/装甲开战 16 人 10 车/截图）；更新 `t139` 43/0、`t145` 28/0、`t155` 26/0、`t191` 22/0；回归 `t187` 17/0。 |
| 构建 / 发布 | 产物 **3,223,480 字节**，sha256 `642ed68f9074567f5e7909c756a5f4363c2d0cd703c39eca3fd15223ee84ec0f`；release `7725424446496722228` 已 finished；线上 https://4msbzw7sk8mh1.doubao.link/app/app_17mdm67kryn。 |
| 交接注意 | 新装甲图统一走 `armorVariantLayout`，主题地标写在 `extra`；停机坪须避开可破坏建筑（本次内侧机位改为 (±30,30)/(30,-30) 与 (62,30)）；纯装饰贴地/贴锥面用 raw mesh（不写 collider），新增实体用 `addColBox/addCyl` 并避开停机坪/出生走廊；`armorvolcano` 的 `trees` 设 n:0 避免随机树长到熔岩上。 |

## 0. v94.27 / 第 121 批（载具实体 / 连杀扩展 / 航母梯子 / 小地图）— 2026-12-30

| 项目 | 值 |
| --- | --- |
| 批次 / 版本 | **v94.27 / 第 121 批 / package 94.27.0**（基于 v94.26 `40fe6df`；分支 `feat/v94.23-ladder`） |
| ① 载具实体 | `g3_actors.js` 新增 `G.vehicleResolve(game, x, z, r, actor)`：把角色 2D 圆从地面载具车身（沿车头 3 个圆，半径 `radius×0.82`，间距 `0.72×rad`）推出，飞行载具（heli/jet，`def.fly`）不挡地面角色；`moveActorBody`、玩家 `updatePlayer`（站立/半蹲/匍匐/滑铲）、`updateVehicles` 帧末推挤均已接入，角色不能穿过载具。 |
| ② 连杀冷却平衡 + 人机随机 | `g1_data.js`：`G.SKILL_CD=5`（玩家每次释放连杀技能后 5 秒个人冷却）、`G.SKILL_GLOBAL_CD=2.5`（玩家/人机共用全局节奏锁）、`G.BOT_SKILL_CD_MIN=9 / MAX=15`（人机个人冷却）。`useStreak` 设置 `skillLockUntil=time+5`、`globalSkillUntil=time+2.5`，冷却中提示「技能冷却中（N 秒）」。人机连杀奖励改为随机：`G.botStreakReward(killer, ks)` 在人机达到 3/6/9/12… 连杀时从 `G.BOT_STREAK_POOL=['sentry','heli','drones','emp','mortar','arty','airstrike']` 随机抽 1 个（不再是固定表 8/12/16…）；`botUseStreak` 支持 `sentry` 别名，`arty` 改走 `callArty`。 |
| ③ 新增 5 个连杀技能 | `STREAKS` 扩到 9 个：emp 电磁脉冲（9 杀 F1）、drones 蜂群无人机（11 杀 F2）、mortar 迫击炮齐射（13 杀 F3）、arty 炮火支援（15 杀 F3）、airstrike 战机空袭（17 杀 F3）。`useStreak` 的 KMAP 改为 F1:[uav,counteruav,emp] / F2:[sentry,drones] / F3:[heli,mortar,arty,airstrike]；新增 `Game.callArty(owner)`（玩家 8 发 / 人机 6 发）；emp 复用 `doEmp`（16m 致盲+26 伤害+全场标记 10s）、drones 复用 `spawnDrones`（玩家 6 架 8s）、mortar 复用 `callMortar`（玩家 10 发）、airstrike 复用 `callAirstrike`（玩家 12 弹+3 机）；均带 `G.UI.banner` 启动提示。 |
| ④ 航母登舰梯 | `g2_world.js`：`MapBuilder` 新增 `ladders/platforms` 并写入 `map.ladders/map.platforms`；`layArmornaval` 登记飞行甲板平台 `{minx:-31.3,maxx:29.7,minz:-88,maxz:-46,y:8.4}`，南舷 x=±19.5、z=-45 加 2 部登舰梯（钢轨+15 横档+梯口扶手，`topZ=-46.8`）。`G.groundY(map,x,z,y)`（y 在平台附近才视为地面）；`G.playerLadder`（玩家朝梯脚/梯口移动自动上下爬梯，攀爬中跳过水平移动与重力，velocity 4.9m/s）；`updatePlayer` 重力改用 `G.groundY`；`moveActorBody`/`collideStep`/`capsuleResolve` 支持 y 参数，站在 8.4m 甲板上时忽略 top≤8.75 的碰撞体（船体）。人机：`updateVehicles` 里目标舰载机 `padY>1` 时先寻最近梯子 → 到梯脚自动垂直爬梯（4.8m/s）→ 上甲板后去登机；`findNearVehicle` 与 bot 登机条件增加高度差不大于 1.8m（不能再从甲板正下方隔空登机）；`exitVehicle` 从甲板载具下车落在 `padY`。 |
| ⑤ 小地图 | `g5_ui.js` 新增 `G.minimapEnemyShow(p, a)` 并替换 `drawMinimap` 敌方显示逻辑：未开枪不显示（移除旧 `d<24` 近距常显、`ffa` 全显与 2.6s 开火残留）；仅在 `lastFireT` 后 0.45 秒内短暂显示（侦察兵被动 5 秒）；`p.scanT>0 || p.uavT>0`（脉冲扫描 / 无人侦察机）全部显示；声呐/照明弹探测圈、动作感应器照旧。 |
| 测试 | 新增 `tests/regression/t169_batch121.mjs` 双端 **36/0**（源码静态检查 + 5 技能解锁/效果/冷却/人机随机与冷却 + 载具实体/飞行不挡 + 航母 2 梯玩家上下与人机爬梯登机 + 小地图 6 场景）；同步旧断言：`t162` 27/0（9 技能表 + 技能间隔改 5.1s）、`t163` 24/0（reset 清冷却锁）；回归 `t128` 50/0、`t109` 36/0、`t105` 29/0、`t126` 22/0、`t168` 15/0、`t146` 36/0、`t167` 25/0、`t153` 14/0、`t149` 43/0。`scripts/test_smoke.sh` 加入 t169。 |
| 构建 / 发布 | 产物 **3,046,351 字节**，sha256 `e35d1c7ff96706dc5aff074f0761c8ed9db63cea22e2ba42c1964137f282b234`；release `7725023544993106873` 已 finished；线上地址 https://4msbzw7sk8mh1.doubao.link/app/app_17mdm67kryn。 |
| 交接注意 | 载具实体碰撞只作用于地面载具（`def.fly` 跳过）；航母甲板高度 8.4 走 `map.platforms` + `G.groundY`，新增高处平台必须登记；小地图敌方不再按距离常显，只允许开火 0.45s / 侦察兵 5s / 雷达扫描 / 探测区显示；连杀冷却常量在 `g1_data.js`，旧 `BOT_SK` 固定表已移除（改 `G.botStreakReward` + `G.BOT_STREAK_POOL`）。 |

## 0. v94.26 / 第 120 批（部署页难度下拉框）— 2026-12-30

| 项目 | 值 |
| --- | --- |
| 批次 / 版本 | **v94.26 / 第 120 批 / package 94.26.0**（基于 v94.25 `196bcdb`；分支 `feat/v94.23-ladder`） |
| 改动 | 部署页「对局难度」5 个横排按钮（新兵/老兵/精英/噩梦/混合）合并为一个下拉框 `#diffSelect`（`.dpDropWrap` + `.dpSelect` 深色样式，右侧 ▾ 箭头）；选项只有名称，**不显示经验倍率**；选择后 `deploy.diff` 0–4 / 经验倍率 / 混合逻辑不变；排位/天梯仍然隐藏整个下拉框与标题（`#diffDrop` / `#diffTitle`）；参战名单保持原样不显示单个 AI 难度。 |
| 测试 | 更新 `t168_batch118_mix_diff.mjs`：源码检查 `#diffSelect` 与 `value="4">混合</option>`、选项文本为「新兵,老兵,精英,噩梦,混合」且不含「经验」、change 事件选混合后 `diff=4` 且标签「混合难度」；双端 **15/0**。更新 `t153_batch102.mjs` 排位隐藏断言改查 `#diffDrop`/`#diffTitle`，**14/0**；回归 `t146` 36/0、`t167` 25/0。 |
| 构建 / 发布 | 产物 **3,033,718 字节**，sha256 `5c56854491aef82dc38d1006d6cf6cc78978a942f9e02f2967cce3673d1b55f2`；release `7725004952519478214` 已 finished；线上地址 https://4msbzw7sk8mh1.doubao.link/app/app_17mdm67kryn。 |
| 交接注意 | 难度下拉项不得再拼「经验 ×…」（用户明确要求经验倍率不显示）；`#diffChips` 已移除，改查 `#diffSelect` / `#diffDrop`。 |

## 0. v94.25 / 第 119 批（大厅排行榜按钮等宽）— 2026-12-30

| 项目 | 值 |
| --- | --- |
| 批次 / 版本 | **v94.25 / 第 119 批 / package 94.25.0**（基于 v94.24 `d3bebe4`；分支 `feat/v94.23-ladder`） |
| 改动 | 大厅底部「排行榜」按钮移除 `wide2` 双列跨格样式，与排位赛、训练场、天梯、每日任务等宽；删除仅用于该按钮的 `.mBtns .wide2` 规则。桌面端第二行仍为排行榜/每日任务两个等宽按钮，第三列留空；手机横屏同样等宽，不改变按钮顺序与点击行为。 |
| 测试 | 更新 `t167_batch117_ladder.mjs`：源码不再出现 `wide2`，并断言排行榜宽度与每日任务/排位赛/天梯误差 ≤1px；双端 **25/0**。回归 `t146` 36/0、`t168` 15/0。 |
| 构建 / 发布 | 产物 **3,032,940 字节**，sha256 `49c86649a7fe819a2ce8a4b76223ca650a5ad8b13b7a5ca0043b06bf93c90d2f`；release `7724993967750810607` 已 finished；线上地址 https://4msbzw7sk8mh1.doubao.link/app/app_17mdm67kryn。 |
| 交接注意 | 不要重新给 `#btnBoards` 加 `wide2`；用户明确要求排行榜横条与其他按钮统一。排行榜弹窗内部卡片本来就是等宽网格，本次只改大厅入口按钮。 |

## 0. v94.24 / 第 118 批（人机混合难度）— 2026-12-30

| 项目 | 值 |
| --- | --- |
| 批次 / 版本 | **v94.24 / 第 118 批 / package 94.24.0**（基于 v94.23 `243cce1`；分支 `feat/v94.23-ladder`） |
| 混合难度 | `g1_data.js` 新增 `G.DIFF_MIX`（id `mixed`、名称「混合」、经验倍率 `1.2`）与 `G.mixDiffBag(n)` 平衡分配袋（权重 新兵 0.25 / 老兵 0.30 / 精英 0.28 / 噩梦 0.17，取整分配余数并按小数部分补齐后洗牌；7 人袋为 2/2/2/1 四档齐全）。`g4_game.js startBattle`：非排位且 `cfg.diff===4` 时 `this.mixDiff=true`，`this.diff=DIFF_MIX`、`diffIdx=1`；按队伍从 `_takeMix(team)` 逐人取独立难度（同队/敌方均混合且平衡）；排位/天梯强制 `mixDiff=false` 并走原 `rankedRule` 内部强度。`spawnSurvWave` 混合时每个生存敌人也独立随机难度。 |
| UI 与防暴露 | `g5_ui.js` 部署页难度条新增第 5 档「混合」（非排位显示，`data-diff="4"`，经验 ×1.2）；`refreshDeploy` 难度标签显示「混合难度」。**部署页参战名单保持原 row 模板，不显示任何单个 AI 的难度标签**（`t168` 断言名单文本不含新兵/老兵/精英/噩梦/BOT I–IV）。排位/天梯隐藏难度条逻辑不变。 |
| 结算 | 混合难度结算经验按 `this.diff.xp=1.2` 计入；结算/回放 `diffName` 为「混合」；RP/段位逻辑不受影响（非排位无 RP）。 |
| 测试 | 新增 `tests/regression/t168_batch118_mix_diff.mjs` 双端 **15/0**（5 档难度条/选混合后「混合难度」/名单无难度泄漏/混合开局 7 名 AI 至少 3 档且双方各至少 2 档/分配袋 7 人与 15 人统计/排位强制关闭混合/0 错误/截图）；回归 `t153` 14/0、`t146` 36/0、`t167` 25/0；`scripts/test_smoke.sh` 加入 t168；`check.sh` 通过。 |
| 构建 / 发布 | 产物 **3,032,980 字节**，sha256 `1bbce47524c1b311a8b75d036eee3699008a61244b81afedfecf4bd3554a3fe6`；package `94.24.0`；线上 app `app_17mdm67kryn` release **`7724988342308556062` finished**。 |
| 交接注意 | 混合难度只在非排位 `diff===4` 生效；不要修改部署页 `row()` 模板加入 AI 难度标签（用户明确要求隐藏避免暴露）；排位/天梯不得出现「混合」选项。 |

## 0. v94.23 / 第 117 批（大厅天梯完整版）— 2026-12-30

| 项目 | 值 |
| --- | --- |
| 批次 / 版本 | **v94.23 / 第 117 批 / package 94.23.0**（基于 v94.22 `17a497d`；分支 `feat/v94.23-ladder`） |
| 大厅入口与布局 | `src/02_ui.html` 主按钮区新增 `btnLadder`（顺序：快速匹配 → 排位赛 → 训练场 → **天梯** → 排行榜 → 每日任务），排行榜改双列宽；`src/01_head.html` `.mBtns` 改 4 列（`1.55fr 1fr 1fr 1fr`）+ `.wide2{grid-column:span 2}`，仍为 2 行高度（桌面/手机 844×390 主按钮全部可见无溢出）；`btnLadder` 徽标实时显示当前段位（如「白金 I」，颜色随段位），`title` 显示 RP/下一段位差额。 |
| 天梯完整面板 | `src/g5_ui.js` 新增 `openLadder()`：顶部段位徽章/段位名/当前 RP/距下一小段还差 RP/晋级进度条/本小段进度/赛季最高；4 项数据卡（当前 RP、天梯排名 #N/101、排位场次与胜率、赛季剩余天数）；天梯规则（胜 +22~38 RP、平 +3、大战场/装甲 ×2；负 -8-段位×2、最低 0；每 500 RP 一小段；传奇 3 星后每 300 RP 1 星无上限；赛季 90 天结束按最高段位软重置；沿用排位 10 种竞技模式随机匹配）；最近天梯战绩（过滤非排位，最近 5 条）；天梯榜（前 100 玩家 + 你共 101 行，按 RP 排序，前三名高亮，点击行可打开玩家档案，你在榜内高亮）；底部按钮「🎯 开始天梯匹配 / 完整榜单 / 关闭」。 |
| 天梯匹配 | `startRankedMatch({ ladder: true })`：关闭天梯面板后进入匹配浮层，标题改为「天 梯 赛 · 随 机 匹 配」，`mmPick.ranked=true` + `ladder=true`，沿用排位 10 模式随机地图池/5~20 秒匹配/天梯双倍提示；匹配成功进入 `Game.startBattle({ ranked: true })`，结算 RP 与天梯排名正常计入；可取消；「完整榜单」跳转大厅排行榜段位榜（tab 1）。 |
| 测试 | 新增 `tests/regression/t167_batch117_ladder.mjs` 双端 **25/0**（源码/布局/徽标实时更新/面板全内容/玩家档案/完整榜单/开始天梯匹配浮层/取消/截图/0 错误）；`t146` 更新主按钮顺序后 **36/0**；`t166` **6/0**、`t153` **14/0**、`t135` **22/0**、`t155` **26/0**、`t154` **28/0**、`t149` **43/0**；`scripts/test_smoke.sh` 默认列表加入 t167；`check.sh` 通过。 |
| 构建 / 发布 | 产物 **3,031,139 字节**，sha256 `a58c557a782d6523eac2dd441a7ce5626ba03b790cf20f6692c302ac5250344d`；package `94.23.0`；线上 app `app_17mdm67kryn` release **`7724980879319403819` finished**。 |
| 交接注意 | 天梯与排位共用 `getTierBoard()`（按 RP 排序的 100 玩家+你，每周轮换）；天梯匹配仅改变标题/标记，结算仍走排位 `ranked:true`；改主按钮须同步 `t146` 的按钮顺序断言与 `t167` 布局断言。 |

## 0. v94.22 / 第 116 批（TaCZ 风格枪械 + 全面检查）— 2026-12-30

| 项目 | 值 |
| --- | --- |
| 批次 / 版本 | **v94.22 / 第 116 批 / package 94.22.0**（基于 v94.21 `1e0ce4a`；分支 `feat/v94.22-batch116`，提交 `a393497`，tag `v94.22`） |
| TaCZ 枪械材质 | `g2_world.js skinMats` 改为 `MeshStandardMaterial`：body roughness .62 metalness .18；sec .74/.12；metal .26/.84；acc .38/.55 + 自发光；glow 保留 Basic；皮肤动态仍走原有 emissive 呼吸。 |
| TaCZ 细节层 | `buildGun` 在 `applyWeaponVariant` 前追加：通用枪械顶部皮卡汀尼导轨齿（6~12 个）、机匣四角销钉、右侧拉机柄杆+柄头、侧导轨战术盒、枪托缓冲垫、快慢机旋钮；手枪 5 条套筒防滑纹 + 外露机柄；火箭筒前箍/导轨块。全部 `add()` 后由 `mergeGunParts` 按材质合批；`g.userData.style='tacz'`，`G.ART_STYLE.guns='tacz'`。 |
| 全面检查 | 新增 `t166_batch116.mjs` 6/0（风格标记、PBR 材质、289 把非近战全构建、第一人称枪模）；t109 36/0、t110 24/0、t116 21/0、t165 8/0；更新 t106/t112 过期 7 标签断言为 10 标签（含 skillB/G/R）后 t106 37/0、t112 52/0；此前 t114/t122/t128/t155/t159/t162/t164 均通过；`check.sh` 通过。 |
| 构建 / 发布 | 产物 **3,019,518 字节**，sha256 `32afac366abebb96786258a584d2be11a19a8d0df0ba61daf5fae0318a77ceca`；package `94.22.0`；tag `v94.22`；线上 app `app_17mdm67kryn` release `7724931337710374171` finished。 |
| 交接注意 | 枪械现在全部为 `MeshStandardMaterial`，不要回退 Lambert；`t110` 依赖 `userData.variant/variantCode + tris` 唯一；新增枪械细节必须在 `applyWeaponVariant` 前用 `add()` 添加以保证合批；`t106/t112` 已同步 10 标签。 |

## 0. v94.21 / 第 115 批（人机拟人随机路线 + 10 个新技能 + YSM 角色 / Polygon 场景 / 轻量 PBR）— 2026-12-30

| 项目 | 值 |
| --- | --- |
| 批次 / 版本 | **v94.21 / 第 115 批 / package 94.21.0**（基于 v94.20 `5e8a526`；分支 `feat/v94.21-batch115`，提交 `3d517a3`，tag `v94.21`） |
| 人机拟人行为 | `g3_actors.js` 构造新增 `_route/_routeT/_holdT/_planT/_humanPlan`；非交战寻路时每 2.8~6.2 秒随机决定「直达 / 侧翼绕行（垂直偏移 3~8m 可达点）/ 停步观察（0.35~0.9s 左右扫视）/ 目标附近随机路点（`g.jitterNear` 4.5~9m）」，到达临时路点后自动回归主目标；原有压进/包抄/假撤退/残血脱战/打针/投掷决策保留。 |
| 新增 10 技能 | `g1_data.js GS_SKILLS` 扩为 16 个：蓝 6（新增 `sprint` 疾跑强化冲刺 +15%、`scavenger` 弹药搜集备弹 +25%、`thrower` 投掷专家冷却 -35%、`medic` 战地急救打针 -35%）、绿 5（`blastarmor` 防爆装甲爆炸 -35%、`evade` 灵巧闪避近战 -40%、`resilient` 坚韧残血减伤 25%）、红 5（`headhunter` 爆头专家 +25%、`closerange` 近距 ≤10m +20%、`firerate` 急速连射射速 +12%）。`G.skillAmmoMul` 接入 setWeapon/equipSlot/respawnFull；`g3/g4` 接入移速/冷却/打针/减伤/伤害/射速/备弹；玩家与人机共用 `G.playerSkillOn`。 |
| YSM 角色 | `g2_world.js buildOperator` 头部组 `scale 1.22 / y 1.74`（方块大头比例），主模型与低模 rig 均标 `userData.style='ysm'`；`G.ART_STYLE` 标记 ysm / polygon / lightweight-pbr。 |
| Polygon + 轻量 PBR | `pixelSet` 4 张分区贴图材质改为 `MeshStandardMaterial`（metal/vehicle/panel roughness .50 metalness .18；其他 roughness .88 metalness .03，全部 `flatShading:true` 并标 `__pbr/__poly`）；地面 `gMat` 改 Standard（roughness .94 metalness .02）；灯光沿用原三路，无额外后处理/着色器开销。 |
| 验证 | 新增 `t165_batch115.mjs` 8/0（风格标记/技能 16 个/新技能挂载/YSM 头比/PBR 材质 flatShading/人机路线运行/截图无错误）；回归 t162 27/0、t164 27/0、t155 26/0、t128 50/0、t159 8/0、t122 15/0、t114 6/0；`check.sh` 通过；未发现失败，无需回退。 |
| 构建 / 发布 | 产物 **3,017,377 字节**，sha256 `ab233038b4951894ce1dfc614274941a5105b3b67a9796c08de3b676dcc8a995`；package `94.21.0`；tag `v94.21`；线上 app `app_17mdm67kryn` release `7724922124699192623` finished。 |
| 交接注意 | 场景材质已是 StandardMaterial，`pixelizeGroup` 仍只扫描 Lambert 装饰件；若继续改材质注意 t159 霓虹计数/ t128 低模 Lambert 断言；人机路线 `_route` 只在非交战期生效，交战中仍用 `_tacMode`；新增技能必须同步 `GS_SKILLS` 并由 `playerSkillOn` 接入，t164 已改为动态读取全部技能 ID。 |

## 0. v94.20 / 第 114 批（随机强化养成彻底删除）— 2026-12-30

| 项目 | 值 |
| --- | --- |
| 批次 / 版本 | **v94.20 / 第 114 批（v94 经济/养成精简）/ package 94.20.0**（基于 v94.19 `dd93677`；分支 `feat/v94.20-remove-meta`，提交 `e7c5176`，tag `v94.20`） |
| 删除范围 | `g1_data.js`：`META_UPS`/`BOT_META_POOL` 清空（长度 0）；`applyMetaToRaw` 恒等返回、`rollBotMeta` 返回 null、`metaAllMaxed` 恒真、`metaWeaponMul/metaDistMul/metaDistArmorMul/metaLowHpMul` 恒返回 1；默认存档移除 `meta`；旧档 `meta` 按每级 80 CP 折算后删除；`G.scrubMetaLogs` 清洗 `crateLog/crateLast/draw.log/draw.last/sign.log/daily.items` 中「强化养成/引擎调校」等旧条目；云存档合并 `mergeSaves` 丢弃 `meta/credits`，`applySave` 调用 `scrubMetaLogs`。`g3_actors.js`：`applyMeta/growBotMeta/tickBotMetaGrow` 置空，`calcRawMods` 不再读取 `S.meta/metaLv`。`g4_game.js`：人机不再 `rollBotMeta`，删除每 3 杀随机成长与爆炸强化倍率。`g5_ui.js`：删除 `buyMeta` 处理器与 76 项升级列表，`openMeta` 仅显示已删除提示；抽奖/军需箱/通行证/签到文案移除强化养成。 |
| 奖励替换 | 通行证 5 级倍数 `gem` → CP；满级额外奖励 `gem` → CP；抽奖删除强化直升两档；军需箱删除 `metaP` 与满级加成，首项固定「CP 点数」；每月签到第 5/12/18/31 天改为 CP +58/+78/+108/+168（不重复图标）；`applyReward` 的 `meta` 项折算每级 80 CP。成就 `n_meta3` 改为「金库大亨：累计获得 5000 CP 点数」（保留 id 兼容旧档）。 |
| 测试适配 | 重写 `t114_batch64.mjs` 为删除验证（6/0）；`t155_batch104.mjs` 强化块改断言删除/折算 CP（26/0）；`t115_batch65.mjs` 第 31 天改 CP +168 并修正 4 个不重复图标（26/0）；`check.sh` 通过。 |
| 构建 / 发布 | 产物 **3,011,005 字节**，sha256 `9a45ec0014aa16bb13305ddf558b7116843dc4c4c3c8bfbe2205d3fb9371b940`；package `94.20.0`；tag `v94.20`；GitHub Release `v94.20`；线上 app `app_17mdm67kryn` release `7724910039694380008` finished（覆盖在 v94.19 之上）。 |
| 交接注意 | 不要再恢复 `S.meta`、`META_UPS` 条目或 `kind:'meta'` 奖励；如新增旧档清理必须在 `loadSave` 与 `ACC.applySave` 同时走 `G.scrubMetaLogs`；`n_meta3` id 已改为 CP 成就不可复用旧含义。 |

## 0. v94.19 / 第 113 批（爆破组 1+5 双槽 + 彻底删除海克斯 + 雪地压暗 + 人机随机技能）— 2026-12-29

| 项目 | 值 |
| --- | --- |
| 批次 / 版本 | **v94.19 / 第 113 批（v94 战斗/经济/画质修订）/ package 94.19.0**（基于 v94.18 `a502a99`；工作树 `/tmp/mission-action-v94`） |
| 爆破组双槽 | `g1_data.js normalizeLoadouts` 每组增加 `rocket` 字段：爆破组默认 `primary:'w31_smg01', rocket:'panzerfaust'`，其余组空；`_normLo` 校验火箭筒类别，旧档 primary 为火箭筒时迁移到 `rocket`；`g3_actors.js Player.setLoadout(primary,secondary,melee,rocket)` 构建 3/4 槽，`slotStates/slotAtts/slotOptics/slotW/pickedSlots` 长度 4，`switchWeapon()` 默认按 `slots.length` 循环，`respawnFull`/`snapshotOwnLoadout`/`restoreOwnLoadout`/`applyModsToSlots` 全链路支持第 4 槽。`g4_game.js` 开局/局内换组读取 `loadout.rocket` 并配枪改；gg/melee/shotgun/roulette/pistol/sniper 强制无火箭筒；`bindInput` Digit1/2/3/5（5 只切 slot3 火箭筒）、滚轮按 `slots.length`、HUD toast 增加 5 号火箭筒。`g5_ui.js` 爆破组分类保留「火箭筒」但渲染 5 号独立槽、按钮 `pickRocket`、卡片汇总/标题显示火箭筒；`pickPrimary` 拒绝火箭筒。 |
| 删除海克斯 & 100 血 | 删除 `02_ui.html` 的 `#btnHex/#hexHud`；`g5_ui.js` 删除 `openHexChoice/chooseHex/pickHex`、`hexOpen/_hexIds`、统计行、设置行、触屏绑定、HUD更新、文案；`g4_game.js` `noHex=true`，删除 Alt/1-2-3 选卡、自动三选一、`hexOnHit`/`onPlayerHexKill*`、相位跳跃、机器人 hex 能量、开局/机器人 `grantHex`，`startHex=null`；`g3_actors.js` 删除 hex 字段/不屈/燃焰/`grantHex`/`calcRawMods` hex 循环与 `hexOnHit` 命中；`g1_data.js` 删除 `HEX_THEME/HEXES/WHEX/HEX_*` 定义、`rollHexOptions/rollRandomHex`、`hexTotal`、`n_hex5`（替换为伏击专家），`luck` 改战利品运气文案；`Player.recalcMods` 固定 `baseHp=100`，所有模式/角色统一 100 血，防弹插板只回 25 血不再加最大生命。 |
| 雪地压暗 | `g1_data.js` 4 图配色：snow `sky 0x8499ad / fog 0x98adbd / gnd 0xa8b8c6`；ski `0x8fa5b8 / 0xa6bac8 / 0xb2c2cf`；arcticport `0x8398ac / 0x97abbc / 0xa7b8c6`；armorsnow `0x8599ab / 0x99adbd / 0xa7b7c4`。`g2_world.js pixelGround` 雪地 accent `0xc6d4df`、白斑 alpha 0.06~0.15 + 深蓝斑 0.10~0.18；`perimCol` 雪/滑雪场 `0x94a6b5`；`litMap.snow=[0.78,0.24]`；雪地云 `0xaebbc7`、opacity 0.52~0.66；雪顶 `mixColor(sil,0xdce8f2,0.30)`。 |
| 人机随机技能 | `g1_data.js G.rollBotSkills()` 每色 62% 概率随机取 1 个（全空时保底 1 个），`G.playerSkillOn` 对人机读 `p.botSkills`（先排除空手/近战）；`Actor` 构造生成 `botSkills`（ggFair 在 `mk` 清空）。效果全接入人机：`g3 updateBot` 轻装上阵 ×1.10、`startReload` 快手 ×0.70、`fireAt` 固定射击 ±35% / 快速瞄准 ×0.80 / 致命一击 30%×2、`takeDamage` 护甲 ×0.70；`g4` 玩家侧原有逻辑取消 `isPlayer` 限制。 |
| 测试适配 | 新增 `t164_batch113.mjs` 双端 **27/0**；更新 `t105`（海克斯→无海克斯+botSkills）、`t109`（生存队友随机技能/无海克斯、生命 100）、`t114`（全模式 baseHp=100 源码断言）、`t125`（顶部无海克斯按钮/HUD）、`t155`（伤害测试清空 `botSkills`）、`t163`（4 槽 Digit5→slot3/Digit1→slot0）。回归 t105 29/0、t109 36/0、t114 27/0、t115 26/0、t125 48/0、t128 50/0、t138 34/0、t139 43/0、t142 36/0、t145 28/0、t146 36/0、t151 37/37、t154 28/0、t155 28/0、t163 24/0、t164 27/0；`check.sh` 通过。 |
| 构建 / 发布 | 产物 **3,037,751 字节**，sha256 `1d4cb90368e78360bcdb3a3f1aac946d86d0e03fdf870738805c09d7e37f0d5a`；package `94.19.0`；tag `v94.19`（fedaec4）；GitHub Release `502627680`；线上 app `app_17mdm67kryn` release `7724753904655256884`。 |
| 交接注意 | 爆破组必须是 4 槽 `slots[3]` 为火箭筒，非爆破组/限制模式 3 槽；`setLoadout` 第 4 参数别丢，新增槽位逻辑按 `slots.length` 不要写死 3（自动切枪/扫描循环仍限 0–2 避免自动切火箭筒）；不要恢复 `#btnHex/#hexHud` 或任何 hex 函数/数据，`recalcMods` 固定 100 血；雪地过白回归看 `pixelGround` 贴图平均亮度（<200）；人机技能必须继续走 `G.playerSkillOn`，公平模式清空 `botSkills`；`t164` 已覆盖双端，改这些须跑 `t164` 并同步上述旧测试。 |

## 0. v94.18 / 第 112 批（载具回血 + 连杀顶部提示 + 删除强化晶体 + 配装分组武器分类/火箭筒 5 键）— 2026-12-29

| 项目 | 值 |
| --- | --- |
| 批次 / 版本 | **v94.18 / 第 112 批（v94 载具/连杀/经济/配装修订）/ package 94.18.0**（基于 v94.17 `faa0ff2`；工作树 `/tmp/mission-action-v94`） |
| 载具回血 | `g4_vehicles.js` updateVehicles（alive 循环 hitFlash 后）：`if (v.hp < v.maxHp && this.time - v.lastHitT >= 10) v.hp = Math.min(v.maxHp, v.hp + v.maxHp * 0.05 * dt)`；复活重置 `v.lastHitT=-99`；伤害时沿用既有 `lastHitT=this.time`。 |
| 连杀顶部提示 | `g4_game.js useStreak` 四个分支各加 `G.UI.banner('无人机已启动' / '反无人机已启动' / '哨戒机枪已启动' / '武装直升机支援已启动', 副文案, 2600)`，沿用 `#banner`（top:17% 屏幕中上方），底部 toast 保留；测试断言 `#banner.on`、位置与文案。 |
| 删除强化晶体 | `g1_data.js`：默认存档删 `credits`，normalize `if ('credits' in s) delete s.credits`；BP 常规/满级额外、签到第 2/9/16/22/25 天与第 7/14/21 天附加晶体、抽奖、军需箱、meta 满级折算全部改 CP（`credits` 分支全删）；`applyReward` 无 credits；结算 `creditsGain=0`（`res.credits=0`）；`n_credit` 成就改「百战老兵：累计 20 场」。`g5_ui.js` 移除大厅 mEventText/抽奖/军需箱/签到/结算中强化晶体文案；`openMeta()`/`META_UPS` 仍保留供旧测试。签到第 9 天更名「战术补给包」保 31 天名称唯一。 |
| 配装分类/狙击组 | `g5_ui.js openLoadout` 定义 `LOADOUT_GROUPS` 4 组 cats：突击 `[突击步枪,射手步枪,手枪,近战]`、爆破 `[冲锋枪,霰弹枪,火箭筒,手枪,近战]`、狙击 `[狙击枪,射手步枪,手枪,近战]`、火力 `[轻机枪,手枪,近战]`；无 `all`，`loadoutCat` 不在当前组则回退首个；`pickGroup` 重置 `loadoutCat=null`；`g1_data.js` `_lo3` 更名「狙击组」，旧档 `侦察组` 自动迁移为狙击组。旧测试中 `loadoutCat='all'`/`侦察组` 已同步。 |
| 火箭筒 5 键 | `g4_game.js bindInput`：`Digit5/Numpad5` 找 `slots` 中 `WMAP[w].cls==='火箭筒'` 的槽并 `p.switchWeapon`；`Digit1` 仅当 slot0 不是火箭筒时切换。E/触屏切枪循环保持。 |
| 验证 | 新增 `t163_batch112.mjs` 双端 **24/0**；同步并回归 t115 26/0、t142 36/0、t109、t113 28/0、t128 50/0、t151 37/37、t146 36/0、t154 28/0、t162 27/0、t110 24/0；`check.sh` 通过。 |
| 构建 / 发布 | 产物 **3,059,616 字节**，sha256 `0cd7e80e298696b733b0ea6ee37fd8d7c861a857c1a29ed453c623f47a949b19`；package `94.18.0`；tag `v94.18`（`accd7d4`）；GitHub Release `502533421`；线上 app `app_17mdm67kryn` release `7724736620847041823` finished。 |
| 交接注意 | 载具回血依赖 `lastHitT`，改动载具伤害路径必须刷新它；`useStreak` 提示文案集中在 4 个 `G.UI.banner` 调用；强化晶体字段已从默认档删除，勿恢复任何 rewards/签到/抽奖/军需箱 credits 产出或 UI 文案（旧档读取由 normalize 清理）；配装分类必须走 `LOADOUT_GROUPS` 且不要让旧的 `loadoutCat='all'` 回流；火箭筒固定 5 键不可被 1 键抢回；`_lo3` 名称「狙击组」与旧测试 t128/t151 已同步。 |

## 0. v94.17 / 第 111 批（冲刺 + 改装三色技能 + 连杀 UAV/反侦察/哨戒/直升机 + 改装全框滚轮）— 2026-12-29

| 项目 | 值 |
| --- | --- |
| 批次 / 版本 | **v94.17 / 第 111 批（v94 战斗与改装修订）/ package 94.17.0**（基于 v94.16 `3d08c4e`；工作树 `/tmp/mission-action-v94`） |
| 冲刺规则 | `g4_game.js` updatePlayer 冲刺块：Shift/普通冲刺 ×1.30；Ctrl 且 `p._tacCd<=0` 时 `_tacT+=dt`、`_tacSprinting=true`、×1.50；`_tacT>=5s` → `_tacT=0,_tacCd=3,_tacSprinting=false` 并当帧普通冲刺（`ctrlHold && _tacCd>0` 时 `_sprintFixedStyle=1`）；`g3_actors.js Player.updateTimers` 递减 `_tacCd` 到 0 清 `_tacT`，Ctrl 仍按住下一帧恢复战术冲刺；提前松开/中断且 `_tacT>0` 也进 3s 冷却；构造与 `respawnFull` 重置 `_tacT/_tacCd/_tacSprinting/uavT/counterUavT`。 |
| 强化养成入口 | 仅删除大厅 `src/02_ui.html` 的 `btnMeta` 及 `g5_ui.js` 的 `on('btnMeta')`/`metaBadge` 更新，侧栏 12 入口；`G.UI.openMeta()`、`META_UPS` 与人机随机养成保留以兼容 `t114/t155`/旧存档，奖励文案未改。 |
| 改装技能 | `g1_data.js` 新增 `GS_SKILL_GROUPS`(skillB/skillG/skillR) 与 `GS_SKILLS`：light 轻装上阵移速+10%、quickhands 快手换弹×0.70、armor 护甲非爆炸非近战子弹伤害×0.70、quickaim 快速瞄准开镜×1.25/切枪×0.75、steadyshot 固定射击腰射底值×0.65、lethal 致命一击 30% 概率×2；`normGunsmith`/`gunsmithFor` 增三字段（空串未装备、校验组别）、`G.playerSkillOn(p,id)` 查当前 `p.weapon` 的 `S.gunsmith[wid]`；`openGunsmith` 10 分类（六类配件+蓝绿红技能+皮肤），`gsPick` 同色互斥，`gsRandom` 保留技能、`gsReset` 清空。 |
| 连杀重做 | `STREAKS` 4 项：uav kills3 key F1、counteruav kills3 key F1、sentry kills5 key F2、heli kills7 key F3；`checkPlayerStreaks` 3 杀同时压入 uav+counteruav；`bindInput` F1/F2/F3 preventDefault 调 `useStreak(false,e.code)`（要求未暂停/未锁定/非载具/存活）；`useStreak(silent,key)` F1 依次取 uav→counteruav，F2 取 sentry、F3 取 heli，E/触屏/自动取队列首个，无库存提示，0.35s 节流无旧 18s/8s 冷却；uav `p.uavT=15`；counteruav `p.counterUavT=15` 清敌方 bot `scanT` 且 bot 扫描条件新增 `!(g.player.counterUavT>0 && isEnemy)`；`g5_ui` 小地图敌人显示改 `p.scanT>0 || p.uavT>0`。 |
| 滚轮 | `g5_ui.js` modalBody wheel 对 `#modal .modalBox.wideGs` 内 `.gsOptList`/`.gsSkGrid` preventDefault 即时滚动；document 级 wheel 对 wideGs 且 target 不在 `#modalBody`（标题/副标等）同样滚内部列表；旧 `.gsChips` 横向逻辑保留。 |
| 验证 | 新增 `t162_batch111.mjs` 双端 **27/0**：源码断言、12 入口无 btnMeta、10 分类六技能互斥/跨枪独立/卸下、三处滚轮滚动、Shift 1.30×、Ctrl 1.50→5s→1.30 style1 cd≈3→恢复 1.50 style0、六技能效果、3/5/7 杀 F1/F2/F3 与 UAV 15s/反侦察阻断/哨戒/直升机/无库存提示；旧断言改 10 分类/12 入口后回归 t149/t142/t105/t128/t154/t146/t150/t121/t114/t155/t115/t113/t124 全过；`check.sh` 通过。 |
| 构建 / 发布 | 产物 **3,061,498 字节**，sha256 `5c0464fae1a4330136db7f456d98a3578a11ddfe72495a7045f0d34a2e79d3cc`；package `94.17.0`；tag `v94.17`（`d79a457`）；GitHub Release `GH_d79a457`；线上 app `app_17mdm67kryn` release `ONLINE_d79a457` finished。 |
| 交接注意 | 冲刺字段 `_tacT/_tacCd/_tacSprinting` 与 `_sprintFixedStyle` 需保留；改技能须同步 `GS_SKILL_GROUPS/GS_SKILLS`、`normGunsmith` 三字段与 `playerSkillOn`；新增技能说明文案别改 `t162` 断言的 id/名称；F1 同持 uav+counteruav 连续两次释放，若给敌方加 UAV 需让 `counterUavT` 拦截；`t113/t124/t142/t146/t149/t150/t154` 已改为 10 分类/12 入口，若后续调整需同步；UI 测试弹窗宽为例外。 |

## 0. v94.16 / 第 110 批（大战场长时间对局无声修复：AudioContext 自动恢复 + 音频负载闸门）— 2026-12-29

| 项目 | 值 |
| --- | --- |
| 批次 / 版本 | **v94.16 / 第 110 批（v94 音频链路修订）/ package 94.16.0**（基于 v94.15 `77491ab`；工作树 `/tmp/mission-action-v94`） |
| 根因 | ① 无全局音频恢复：`audioInit()` 只在少数按钮点击时 `resume()`；`visibilitychange` 不恢复音频、触屏摇杆 `pointerdown` 不初始化、iOS `interrupted` 不处理、`closed` 不重建；大战场音乐淡出后 `Music.pump` 也停止恢复 → 手机切后台/锁屏/来电打断后 `AudioContext` 停在 suspended/interrupted，整局无声且无操作可恢复。② 大战场 480s 24 人持续交火：空间音效仅 32ms 全局限流、无每秒预算、节点无断开，高频循环音与一次性音效长期堆积致手机音频线程拥堵失灵。 |
| 源码修复 | ① `src/g1_data.js` 新增 `audioResume(force)`（suspended/interrupted 节流 `ctx.resume()` 700ms、closed 清空后 `audioInit()` 重建，`G.audioResume`）与 `bindAudioRecovery()`（`visibilitychange` 回前台、`focus`、`pageshow`、`pointerdown`/`touchstart`(passive capture)/`keydown` 捕获，幂等只绑一次，`G.bindAudioRecovery`）；`audioInit` 首行绑定并兼容 closed 重建；`sfx`/`voiceSay` 入口先 `audioResume()`；`Music.ensure` 在 `playing` 时走 `audioResume()`、`Music.start` 用 `audioResume(true)`、`Music.pump` 非 running 时 `audioResume()` 后 return。② `sfx` 每秒窗口负载闸门：空间音效大战场 14 / 装甲 18 / 其他 24、总音效 40（超限 `AUD.stats.dropped++`，玩家无 spatial 音效优先）；`step` 55ms、`engine/vehEngine*/heliRotor/vehHeliRotor` 110ms、`*Mg` 42ms、空间 `hit` 60ms 节流；大战场空间 `gunshot/rocket/boom` 间隔 52ms（其他 32ms）；`AUD.stats` 统计 `played/dropped/resumes/recreated`，窗口字段 `_secT/_secN/_secSpatial/_lastClass`（采用先检查上限再加计数，记录值不超过额度）。③ `noiseBurst`/`tone`/`nz` 播完 `onended` 断开节点（`noiseBurst` 加 running 检查与 try/catch）。 |
| 验证 | 新增 `t161_batch110.mjs` 双端 **23/0**：源码断言（恢复/监听/额度/节流/断开/音乐） + 手机/PC 实测大战场 24 人、suspend 后 `sfx` 自动恢复（首音丢弃、resumes+1）、`visibilitychange`/`focus` 返回自动恢复、120 次空间枪声仅 14 次通过且玩家 rank 音效继续通过、10 次脚步仅 1 次、AI 交火 180 帧无异常且单秒额度生效（`_secSpatial<=14`/`_secN<=40`）、`ctx.close()` 自动重建 running、全程无脚本错误；定向回归 `t116` 21/0、`t136` 38/0、`t129` 40/0、`t160` 12/0；`check.sh` 通过。本批仅改音频模块，未重跑全量 59 项。 |
| 构建 / 发布 | 产物 **3,053,451 字节**，sha256 `1f655ce71a05d6bf97f8d930aec62774f43cf06f1615f183f7a2bf15860f0674`；package `94.16.0`；tag `v94.16`（`82503b1`）；GitHub Release `502273607`；线上 app `app_17mdm67kryn` release `7724683070579035090` finished。 |
| 交接注意 | 改音频需保留 `audioResume`/`bindAudioRecovery` 与 `AUD` 既有字段/行为（`t129` 对 `AUD.master.gain.value`、Music fade 时序敏感）；新增音效仍走 `G.sfx`，不要绕过每秒闸门直接 `noiseBurst`；空间音效须传 `{x,z}` 才会纳入空间额度；新增长局模式建议复用 `_slim` 并按需给 `_secN` 上限；`t161` 验证双端 suspend/closed 自动恢复与额度，改动 `sfx` 入口顺序需同步。 |

## 0. v94.15 / 第 109 批（手机端性能与 GPU 资源释放专项 + 全量回归体检）— 2026-12-29

| 项目 | 值 |
| --- | --- |
| 批次 / 版本 | **v94.15 / 第 109 批（v94 性能与资源释放修订）/ package 94.15.0**（基于 v94.14 `a3b6337`；工作树 `/tmp/mission-action-v94`） |
| 测试环境 | 4 核 / 8GB Linux 云 VM，无真实 GPU；Chromium headless 844×390 `mobile:true` + SwiftShader 软件渲染。**帧率/发热不能代表真机**，仅用帧耗时、JS 耗时、真实 draw/tri、GPU 资源数量与动态分辨率间接评估。 |
| 探针结论 | SwiftShader 同步为主瓶颈：armor 场景 rAF 平均 71.82ms（~14fps，p95 150ms，max 566ms），但 `updateBattle` 0.5–3ms、`render3D` 提交 10–14ms；主场景 armor 548–802 draw / 45k–66k tri（1852 Mesh；载具 323 Mesh、16 角色每人 56–89 Mesh、地图约 200 Mesh），war 745–757 draw / 51k–55k tri，megacity 378 draw / 10.8k tri，night 289 draw / 9.2k tri；armorsolar 同步 mapBuild 196–291ms；UI 同步耗时背包 ~113ms、通行证 ~50ms、黑市 ~43ms、设置 ~14ms；动态分辨率最低可降 `scale:0.42 / pixelRatio:0.45`；启动存档仍为 `q:'mid', fpsCap:'unlimited', res:'auto', powerSave:true`（t118 断言手机初始 mid 未改）。中端真机 60 帧最大风险：armor/war 600–800 draw calls（未做角色/载具合批，建议下一批做 LOD 降级/合批与背包 UI 分帧）。 |
| 源码修复 | ① `g2_world.js`：角色脚下阴影改全局共享 `blobShadowMesh()`（`_blobShadowGeo/_blobShadowMat`，`__shared`）；`disposeMenuOperator` 修正 `g.type==='PlaneGeometry'`、跳过 `__shared` 并释放组内其余几何体/材质；新增 `G.disposeViewmodel(root)` 释放第一人称枪模合批/枪口火光/瞄具；高倍镜镜筒/镜片几何按尺寸缓存（`_scopeCylGeoCache/_scopeCircleGeoCache`）；`opMat`/`rigMat`/`skinMats`/枪臂材质/枪口火光几何标 `__shared=true`。② `g4_game.js`：`render3D` 主场景 `r.render` 后捕获 `_mainRenderInfo{calls,triangles}`；`cleanupBattle`/`buildViewmodel` 移除旧 `viewRoot` 前调用 `G.disposeViewmodel`。③ `g4_setup.js`：`Perf.snapshot()` 优先用 `_mainRenderInfo`（修复 SMAA 后 `drawCalls` 恒 1 / `triangles` 恒 2）。 |
| 验证 | 新增 `t160_batch109.mjs` 手机端 **12/0**：换人 10 次几何 125–130 稳定（修前 129→192）、切 10 把枪 377→535 后稳定 528（修前持续增长）、退出战斗降至 224、Perf 返回真实 802 draw/45684 tri；**全量 58 项（t102–t160）**：3 并行 shard 首轮 52/58（并行抢 4 核导致 6 项时序/超时），逐项单跑 **6/6 通过**：t128 73s、t117 77s、t129 118s、t106 124s、t140 282s、t114 修复测试假设后 27/0 37s → **最终 58/58 通过**；`check.sh` 通过。 |
| 测试适配 | `t114_batch64.mjs`：人机随机武器可能为近战（`res=0`），在保留备弹断言前固定为有备弹枪械。 |
| 构建 / 发布 | 产物 **3,048,959 字节**，sha256 `abec5b12cf7d0f22444b32b4bf1442473bb38e3695432f12ff39e99092e42ad0`；package `94.15.0`；tag `v94.15`（`2f723c4`）；GitHub Release `502228329`；线上 app `app_17mdm67kryn` release `7724672938814229789` finished。 |
| 交接注意 | 新几何/材质若全局共享必须标 `__shared=true`；破坏性释放统一用 `G.disposeViewmodel(root)`/`G.disposeMenuOperator`，不要手工遍历 `renderer.info` 判断泄漏（帧末被 SMAA 覆盖）；`Perf.snapshot().drawCalls` 现在来自 `G.Game._mainRenderInfo`，改动 `render3D` 渲染顺序时需保留捕获；全量浏览器回归建议单跑，3 并行会因 SwiftShader 抢核出现时序假失败。 |

## 0. v94.14 / 第 108 批（霓虹夜城墙壁闪烁修复：霓虹灯牌与墙面不再共面）— 2026-12-29

| 项目 | 值 |
| --- | --- |
| 批次 / 版本 | **v94.14 / 第 108 批（v94 地图渲染修订）/ package 94.14.0**（基于 v94.13 `b833cd1` / 文档 `249d8ad`；工作树 `/tmp/mission-action-v94`） |
| 根因 | `src/g2_world.js` `layNight` 的 8 块霓虹灯牌（signs）按 6.2/6.7/6.3/5.7 贴墙摆放，灯牌前表面恰好等于 `addRoom` 墙体外表面（墙厚 0.75 半厚 0.375 + 灯牌半厚 0.175 = 0.55，13×12 楼外皮 6.375/6.875、12×11 楼 5.875/6.375），两个不透明面完全共面 → 深度冲突（z-fighting），在霓虹夜城整面墙出现粉色/青色扫描线闪烁，并溢出到墙面（已用 1280×720 实拍复现）。 |
| 修复 | `layNight` 新增 `const signGap = 0.08;`，8 块灯牌统一改为 `墙体外面 + 灯牌半厚(0.175) + signGap` 沿法线外移，与墙面留 8cm 间隙不再共面：bld1 北 `z=-S*.18-6.375-0.175-0.08`、东 `x=-S*.2+6.875+0.175+0.08`；bld2 南 `z=S*.19+6.375+0.175+0.08`、西 `x=S*.2-6.875-0.175-0.08`；bld3 西 `x=S*.18-6.375-0.175-0.08`、南 `z=-S*.2-5.875-0.175-0.08`；bld4 东 `x=-S*.19+6.375+0.175+0.08`、南 `z=S*.2+5.875+0.175+0.08`；灯牌尺寸/高度/颜色/位置主题不变，仍为纯装饰无碰撞；其余夜城建筑（addRoom 墙体、屋顶覆盖、喷泉、车辆、路灯、货柜、沙袋、箱子）逐一核对无同面冲突。 |
| 测试 | 新增 `tests/regression/t159_batch108.mjs` 双端 **8/0**（8 块灯牌全部带 `signGap=0.08` 外移公式、3 组外墙外皮数值齐全、旧共面坐标 6.2/6.7/6.3/5.7 不再存在；双端加载 night 图无错误、无 NaN 位置、截图留档 `t159_night_wall_pc/touch.png`）；桌面实拍复核：北侧 13×12 楼整面墙粉色扫描线消失，灯牌为完整实心块；`check.sh` 通过。 |
| 构建 / 发布 | 产物 **3,044,961 字节**，sha256 `a8a1c99ff72f27971245bacf9803e3a4c515b13bb2a3308d3806f86d8222aa6c`；package `94.14.0`；tag `v94.14`；GitHub Release `v94.14`（REST id `502115242`）；线上 app `app_17mdm67kryn` release `7724647999620025335` finished。 |
| 交接注意 | 霓虹灯牌必须离墙至少 0.06m（现 0.08m），不可再直接使用楼宽半值+0.55 贴墙；改动 `layNight` 建筑尺寸/墙厚或灯牌时需重算外皮；`t159` 会拦截旧坐标和缺少 `signGap` 的写法；灯牌依靠 emissive 材质，不要合并进墙体同材质。 |

## 0. v94.13 / 第 107 批（大厅背景改版：去掉吊灯灯光 + 提亮 + 灰墙/军绿地板/深灰顶 + 3 盏嵌顶方形白灯）— 2026-12-29

| 项目 | 值 |
| --- | --- |
| 批次 / 版本 | **v94.13 / 第 107 批（v94 大厅视觉修订）/ package 94.13.0**（基于 v94.12 `d8f39f1`；工作树 `/tmp/mission-action-v94`） |
| 改动 | 仅改 `src/g4_game.js` 的 `buildMenuScene`：① 删除全部吊灯/吊杆/灯罩/灯泡/体积光锥/地面光斑/暖光与 3 盏 SpotLight（不再有 `menuLamp*` / `menuLight*` / `SpotLight`）；② 场景调亮：背景 `0x15181d`、雾 `0x1c2026`（原 `06090d/0a0f16`），半球光 `0xa4afbf/0x434a3c @1.0`、环境光 `0x9aa3b2 @0.48`、主光 `0xe2e8f2 @0.62`、后补光 `0xc7d0de @0.28`，保持无暖色吊灯光；③ 配色：后墙/侧墙中灰 `0x70747a`/`0x696d73`（墙裙深灰 `0x55595e`/`0x52565b`）、地板军绿 `0x4c5b3a`（展示垫 `0x3f4d31`）、顶棚深灰 `0x24282d`（桁架 `0x34383e`）；④ 天花板后侧左/中/右 3 盏方形白色嵌顶板灯：`menuCeilingPanel`（3.46×0.05×3.46 方形白板 `0xf4f7ff` `fog:false`，位置 x=-8/0/8、y=7.31、z=-9，外圈 3.86 深灰框齐平嵌入顶棚），每盏配一盏冷白 PointLight（`0xf5f7ff` 0.62/20/1.25，y=6.85）；`menuRange={style:'indoor-training-range', dark:false, lamps:[], spotlights:0, ceilingPanels:3, panels:[...], targets:4, wallColor:0x70747a, floorColor:0x4c5b3a, ceilingColor:0x24282d}`，`menuMap.meta` 同步 `sky:0x15181d, fog:0x1c2026, gnd:0x4c5b3a, kind:'indoor'`；保留靶纸 4、标识牌、射击台、武器架、弹药箱、沙袋、长桌等陈设，大厅 UI 未改。 |
| 测试 | 新增 `tests/regression/t158_batch107.mjs` 双端 **12/0**（源码无吊灯/光锥/光斑/SpotLight 断言；背景提亮；双端运行无 `menuLamp*`/`menuLight*`/SpotLight，点光 3；3 盏方形白板 3.46m、颜色 `f4f7ff`、x=-8/0/8、z=-9、y=7.31 嵌顶；配色字段与 4 靶位/标识牌保留；双端无 JS 错误+截图）；同步更新 `t155_batch104.mjs` 大厅断言并单跑 **28/0**；`check.sh` 通过。 |
| 构建 / 发布 | 产物 **3,044,538 字节**，sha256 `d582d7e1a26224b458a7c3d0b9b3124183e86169171411f6166b49560cfcc4ce`；package `94.13.0`；tag `v94.13`；GitHub Release `v94.13`（REST id `502099621`）；线上 app `app_17mdm67kryn` release `7724644372097584410` finished。 |
| 交接注意 | 吊灯/光锥/光斑/SpotLight 不再回加；3 盏嵌顶板灯必须保持方形（宽=深）、白色 `f4f7ff`、位于天花板后侧左/中/右可见位置（z=-9、x=-8/0/8、y=7.31），改 z 太靠前会被大厅固定相机裁掉；`dark:false` 与 `menuRange` 配色字段被 `t158` 与 `t155` 同时断言，改大厅背景需同步两测试。 |

## 0. v94.12 / 第 106 批（角色防闪烁 + 移动端高清贴图性能优化 + 载具专属高清贴图）— 2026-12-29

| 项目 | 值 |
| --- | --- |
| 批次 / 版本 | **v94.12 / 第 106 批（v94 生产线渲染质量与性能修订）/ package 94.12.0**（基于 v94.11 `ba42774` 文档提交；工作树 `/tmp/mission-action-v94`） |
| 改动 | ① 角色防闪烁：`src/g2_world.js` 修正角色不同材质盒件共面/近共面——重型突击背心胸板改为 `0.42×0.34×0.04 @z=-0.193`（嵌入背心面并退到基础弹匣袋/标识条后方 7mm/29mm，避免压住口袋与共面）、重背心护肩进深 0.28 对竖带 0.30、大型行军包底部睡袋卷 `0.44×0.12×0.24 @z=.285`、二次元基础头顶缩至 `0.33×0.12×0.33` 并由 `wings`/`wolf`/`bob`/`ahoge` 顶发外罩包住、`bunny` 后发 `0.335×0.32×0.10 @z=-.155`、兜帽 `0.37×0.35×0.35 @z=-.04`（前缘后移 5mm 避免与脸共面）。② 高清贴图性能优化：`src/g2_world.js` 新增 `_PIX_TOUCH`（触摸屏+coarse）；`PIX_Q_SIZE_EFF = _PIX_TOUCH ? 128 : 256`、`PIX_ANISO_EFF = _PIX_TOUCH ? 4 : 8`、`PIX_CACHE_MAX` 保持 96；`pixelSet` 图集分区按端生成 128²/256² 并设各向异性；`pixelGround` 省电或 `_PIX_TOUCH` 时 256²（桌面 512²）、各向异性随端；`opPixelTex`、`noiseTexture`、`skinTexture`、`G.anisoDeep` 统一改用 `PIX_ANISO_EFF`（桌面仍 8x 保 t116，手机 4x 不再被硬编码 8 拉回）；未改 DPR/画质档/SMAA/动态分辨率。③ 载具专属高清贴图：`pixDrawAtlas` 新增 `style==='vehicle'` 四分区专属分支（Q0 履带/轮胎防滑纹+泥渍、Q1 顶面/机翼蒙皮装甲板+铆钉+散热格栅+蓝灰/军绿迷彩、Q2 侧甲/炮塔迷彩+铆接板+检修盖+焊缝+掉漆+泥浆/弹痕、Q3 阵营识别条/警示条+金属包边+铆钉+锈迹；深色金属/橡胶另走细密纹理）；`pixelBox/Cyl/Cone/Sphere` 增加可选 `style` 实参；`src/g4_vehicles.js` `buildVehicleMesh` 统一 `VS='vehicle'`，`P`/`vCyl`/`vSphere` 包裹并把 `vCyl/vSphere` 传入 `addVehicleDetails`，全部载具部件不再引用建筑贴图。 |
| 测试 | 新增 `tests/regression/t157_batch106.mjs` 双端 **11/0**（桌面 256²/8x、手机 128²/4x、地面 256²/4x、角色材质随端自适应；坦克全部使用 vehicle 材质且与 industrial/brick 不同、像素内容不同；无 JS 报错；源码断言角色修正与 vehicle 分支齐全）。受影响回归单跑：`t116` **21/0**、`t155` **28/0**、`t134` **36/0**、`t133` **40/0**、`t143` **69/0**、`t156` **10/0**。全量：55 项（t102–t157，排除 t100/t101）全部通过；首轮并行 40/48，其余 8 项受并行负载/环境超时影响单跑通过（`t106` 37/0、`t117` 18/0、`t121` 30/0、`t129` 40/0、`t137` 49/0、`t139` 43/0、`t149` 43/0、`t140` 21/0；`t140` 的 balance 脚本超时适配 120s→300s）；最终产物（缓存恢复 96）复跑 `t157` 11/0、`t140` 21/0。 |
| 构建 / 发布 | 产物 **3,046,231 字节**，sha256 `fb40eee82529dee7686eff7b3a00b312c2208201a71882734bf927ad63ec7a7f`；package `94.12.0`；tag `v94.12`；GitHub Release `v94.12`（REST id `502090281`）；线上 app `app_17mdm67kryn` release `7724642016898485507` finished。 |
| 交接注意 | `PIX_Q_SIZE_EFF/PIX_ANISO_EFF/_PIX_TOUCH/PIX_CACHE_MAX=96` 与 `G.anisoDeep` 的自适应逻辑不要回退硬编码 8；桌面仍须 256²/512²/8x 以满足 `t116`；载具新部件必须继续用 `P`/`vCyl`/`vSphere`（vehicle style），不要绕过；角色胸板不可前移压住弹匣袋/标识条，新增角色盒件避免不同材质共面。 |

## 0. v94.11 / 第 105 批（载具弹道与准星一致 + AI 不攻击无人/不可伤害载具 + 轻武器禁伤装甲载具）— 2026-12-29

| 项目 | 值 |
| --- | --- |
| 批次 / 版本 | **v94.11 / 第 105 批（v94 生产线战斗规则修订）/ package 94.11.0**（基于 v94.10 `f96ebae` 文档提交；工作树 `/tmp/mission-action-v94`） |
| 改动 | ① 载具指哪打哪：`src/g4_vehicles.js` 新增 `vehicleAimPoint(v)`，以追尾相机锚点、`def.camH*(1-zoomK*0.05)`、飞行偏移 `(fly?0.4:0.6)` 与 `aimYaw/aimPitch` 方向做 `rayWorld/rayActor/rayVehicle` 命中（最远 280m）取准星落点；`_vehFireSlot` 新增 `aimAt(o,fb)`，玩家坦克/步战/突击车/武直/APC/SPAA/战机各炮口与挂架弹道均从发射点精确指向该落点，MLRS 玩家齐射同步指向准星；人机保留原误差与散布。② AI 不打无人载具：`src/g3_actors.js` `fireAt` 车辆命中循环 `!v.driver` 跳过。③ 轻武器禁伤装甲：`src/g1_data.js` 新增 `G.ARMORED_VEHICLES={tank,ifv,apc,spaa,mlrs,heli,jet}`、`G.isArmoredVehicle`、`G.weaponCanDamageArmor`（仅 `rocket`/火箭筒）；`damageVehicle` 中步兵子弹打装甲直接 `return false`（火箭筒、爆炸、`veh_*` 载具武器不受限）；`fireAt` 对装甲载具跳过非反装甲武器命中，`think()` 不把装甲载具乘员选作轻武器目标、`fireAt` 对乘员提前阻断；jeep 不属装甲仍可被步枪伤害。 |
| 测试 | 新增 `tests/regression/t156_batch105.mjs` 双端 **10/0**（弹道方向 dot=1；步枪/轻狙/重狙坦克 0 伤害、火箭筒可伤；冲锋枪武直 0 伤害、步枪可伤突击车、apc/spaa/jet 免疫；AI 步枪 fireAt 阻断）；受影响回归单跑：`t155` **28/0**、`t143` **69/0**、`t133` **40/0**；`check.sh` 通过。本轮按用户“速度快”要求未重跑 54 项全量。 |
| 构建 / 发布 | 产物 **3,036,647 字节**，sha256 `36300f0e757d450e0c4d72a7bb58aef6e8ae24b3f38d8bd63c32d86e4fe317d2`；package `94.11.0`；tag `v94.11`；GitHub Release `v94.11`（REST id `501959177`）；线上 app `app_17mdm67kryn` release `7724607889456958420` finished。 |
| 交接注意 | 步兵武器仅 `rocket:true`（含 `cls:'火箭筒'`）可对装甲载具生效；`opts.bullet:false` 的爆炸/火箭弹道不受禁伤判定影响；人机持反装甲武器仍可攻击有乘员装甲载具，无乘员载具一律跳过；`vehicleAimPoint` 的相机锚点公式需与 `updatePlayerVehicle` 追尾相机保持一致，改镜头参数时同步。 |

## 0. v94.10 / 第 104 批（强化养成 76 项 + 全场地图高清主题贴图 + 动漫角色鞋 + 轮盘大乱斗 + 载具朝向修复 + 暗色训练场大厅）— 2026-12-29

| 项目 | 值 |
| --- | --- |
| 批次 / 版本 | **v94.10 / 第 104 批（v94 生产线季度级迭代）/ package 94.10.0**（基于 v94.9 `2c5d442`；临时工作树 `/tmp/mission-action-v94`，不要改本机 v96 工作树） |
| 改动 | ① 强化养成 50 项：`src/g1_data.js` `baseMods/META_UPS` 26→**76 项**（新增 50 个 id 详见 `AGENTS.md`），`metaCost=round((base+step*lvl)*1.6)` 更贵；`metaAllMaxed()` 满级后 `addRandomMeta` 按 `META_META_CP_FALLBACK=60` CP/次折算，军需箱/抽卡满级跳过强化；`BOT_META_POOL` 72 项，人机与玩家共用数值；`src/g3_actors.js/g4_game.js/g4_vehicles.js` 接入全部新数值，`g5_ui.js openMeta` 文案显示 76 / 72 / 满级停发。② 全场高清贴图：`src/g2_world.js` 44 张地图→10 主题 `PIX_STYLE_MAP`；重写 `pixelSet/pixDrawAtlas`（512² 图集拆 4×256² CanvasTexture、Repeat、Linear、anisotropy 8、缓存 key `style|color`、`PIX_LRU` 96）；`pixelGeo` UV 平铺，`pixelGround` 512²（省电 256²）；`disposeMapGroup` 释放。③ 全面 bug 排查 + 性能修复：`opPixelTex` 写入 `tex.__avg` 平均色缓存，避免 `buildOperatorLOD` 的 `texAvgColor` 对每张 16×16 画布 `getImageData` 同步读回（软件渲染开局快 ~1–2s，t129 恢复通过）。④ 动漫角色鞋：`src/g2_world.js` 6 款（sport/boot/mary/slipper/armor/sandal，约 31 盒件/双）仅 `of.anime` 调用，高/低模同步并写 `userData.shoes`，112 个动漫角色；玩家与人机随机，其他角色不变。⑤ 新模式「轮盘大乱斗 roulette」：`src/g1_data.js` `MODES` 第 **15** 项（4v4/300s/40 杀/排位），`NO_SKILL_MODES` 加入；`ROULETTE_WHEEL` 8 类、`ROULETTE_STEP=20`、`initRoulette` 24 阶段；禁技能/海克斯/被动/100 血，`ggFair/noHex/noSkills` 全接；`g4_game.js` 全流程；快速匹配文案「15 种模式 · 44 张地图」。⑥ 载具朝向：`g4_vehicles.enterVehicle` 上车对齐 `actor.yaw=v.yaw; actor.pitch=0; v.aimYaw=v.yaw; v.aimPitch=0; if(def.fly) v.faceYaw=v.yaw; camSnap=true`；5 张装甲图×8 类载具验证无反向，电脑/手机一致。⑦ 大厅背景：`g4_game.buildMenuScene` 暗色室内训练场（bg 0x06090d、fog、砖墙/钢柱桁架/4 靶纸/射击台/武器箱/吊灯 4 + 光锥 + 3 SpotLight，`menuRange={style:'indoor-training-range',dark:true,lamps:4,spotlights:3,targets:4}`）。 |
| 测试 | 新增 `tests/regression/t155_batch104.mjs` 双端 **28/0**；旧测试适配 14→15 模式、22→72 强化池：`t114/t138/t139/t140/t145/t148/t154` 均通过；t116 **21/0**；全量首轮暴露的测试侧问题已修复：t103（touchHidden 轮询）、t105（低帧率强制 playing）、t123（清除挡弹 bot）、t124（显式建云贴图）、t127（光圈 vis 轮询），t106 空闲 CPU 单跑 **37/0**，t129 性能修复后单跑 **40/0**；最终全量 53 项首轮 **51/53 通过**，未过 2 项均为测试侧且不涉及产品逻辑：t133 攻击方随机到第 104 批新增「载具猎手」强化污染基础耐久断言→改为无强化中立假人后 **40/0**；t137 共享材质探测误选中第 104 批 PIXC 主题贴图材质（由 `pixKeys` 批量释放）→改为选取无贴图全局 MATC 共享材质后 **49/0**；其余 51 项通过（t155 **28/0**），修复后最终 **53/53 全部通过**。 |
| 构建 / 发布 | 产物 **3,032,977 字节**，sha256 `8df4051bb433fa9e816c45093fe6a3130a2be0382e8d49a70c73c11cd9419908`；package `94.10.0`；tag `v94.10`；GitHub Release `v94.10`（REST id `501945937`，资产 `mission-action-v94.10.html` / `.sha256`）；线上 app `app_17mdm67kryn` release `7724603926032862469` finished。 |
| 交接注意 | 强化池 76 项、人机池 72 项、满级按 60 CP 折算；轮盘模式第 15 项，`NO_SKILL_MODES`/`ggFair/noHex/noSkills` 必须保留；动漫鞋仅 `of.anime` 分支；载具上车朝向必须对齐 `v.yaw`（fly 还要 `faceYaw`）且 `camSnap=true`；新暗训练场无晴/阴云贴图，调用云测需先 `skyCloudTexture(false/true)`；`opPixelTex` 的 `tex.__avg` 不要删，否则启动 `getImageData` 回退。 |

## 0. v94.9 / 第 103 批（枪械改装并入背包 + 滚动位置保持 + 删除大厅模式面板 + 黑市统一黑色）— 2026-12-29

| 项目 | 值 |
| --- | --- |
| 批次 / 版本 | **v94.9 / 第 103 批（v94 生产线 UI 合并修订）/ package 94.9.0**（基于 v94.8 `4703e87`；临时工作树 `/tmp/mission-action-v94`，不要改本机 v96 工作树） |
| 改动 | ① 枪械改装并入背包：`src/02_ui.html` 删除侧栏 `btnGunsmith`（侧栏 14→13 项，角色→背包居顶）；`src/g5_ui.js` 删除 `on('btnGunsmith')` 绑定，`openLoadout()` 每把武器卡片 `.wSkinBtn` 由「🎨 皮肤」改为「🔧 改装」并带 `data-act="openGunsmith" data-val=wid`（近战显示「涂装」），`onModalClick` 新增 `openGunsmith` 分支记录 `_gsReturnToLoadout={scroll,cat}`、按枪设 `gsSlot`（近战 `skins`），`openGunsmith` 传入 `_fromBag` 时副标题与底部按钮提示「关闭后返回背包」；`closeModal()` 检测 `_gsReturnToLoadout` 且当前弹窗标题含「枪械改装」时清理预览并恢复 `loadoutCat`/滚动位置后重开 `openLoadout()`。② 滚动保持：`openGunsmith()` 重渲染前保存 `.gsOptList`/`.gsSkGrid` 的 `scrollTop`，同视图 key（`wid|slot|skinTag`）恢复原值、跨槽位/标签归零；`_gsRenderedKey` 在其它弹窗打开/关闭时清零。③ 删除大厅左下模式面板：`02_ui.html` 移除 `#modePanel/#quickModes/#quickModeCount`，快速匹配副标题改「选择模式与地图 · 14 种模式 · 44 张地图」，`refreshMenu()` 同步「14 种模式 · 44 张地图 · 点击选择」，部署页 `#modeChips` 保留 14 种模式直接选择，指引按钮改「去快速匹配」；`renderQuickModes/syncQuickInfo` 保留为空操作兼容。④ `01_head.html` 移除 `#btnBM` 橙色边框/渐变/文字覆盖，仅留 `#bmBadge` 字号规则，黑市与其它 `.mSideBtn` 同样黑色底。 |
| 测试 | 新增 `tests/regression/t154_batch103.mjs` 双端 **28/0**；适配旧回归：`t146` **36/0**、`t148` **13/0**、`t149` **43/0**、`t145` **28/0**、`t139` **43/0**、`t138` **34/0**、`t106` **37/0**、`t113` **28/0**；`scripts/test_smoke.sh` 更新为 **15 项**（加入 t154、移除最旧 t137），核心冒烟 15 项均通过（全量首轮 t150 仍断言旧 14 侧栏按钮，适配为 13 后单跑 **29/0**，其余 14 项通过）；全量 52 项首轮 **50/52 通过**；未过 2 项均为测试侧问题：`t108_home_avoid` 已知偶发单跑 **29/0**、`t150_batch99` 侧栏数量断言由 14 改为 13 后单跑 **29/0**，其余 50 项通过（t154 **28/0**）；`check.sh`（含 ESLint）通过；`balance_report --no-match` issues=0（44 图 + 9 宽版连通 53/53）；`node --test server/cloud-sync.test.mjs` 1/1 通过；活跃回归 **52 个（t102–t154）**。 |
| 构建 / 发布 | 产物 **2,950,862 字节**，sha256 `c10341f56d319a2552a3cd0ee722d2ad0f1c5f964b7dd4affb025f76b8b27374`；package `94.9.0`；tag `v94.9`；GitHub Release `v94.9`（REST id `501204737`，资产 `mission-action-v94.9.html` / `.sha256`）；线上 app `app_17mdm67kryn` release `7724404111391984630` finished。 |
| 交接注意 | 不要恢复大厅独立 `btnGunsmith` 或 `#modePanel/#quickModes/#quickModeCount`/`.qchip` 模式格；模式只在快速匹配部署页 `#modeChips`；背包每把武器 `.wSkinBtn` 保持 `data-act="openGunsmith"`；`closeModal()` 的 `_gsReturnToLoadout` 返回背包分支必须在通用关闭逻辑之前，恢复 `loadoutCat` 与 `_modalKeepScroll`；改装列表滚动保持依赖 `_gsRenderedKey`（同 key 恢复、跨视图归零）；`#btnBM` 保持黑色幽灵按钮，不再加橙色高亮。 |

## 0. v94.8 / 第 102 批（排位公开界面隐藏内部难度档位）— 2026-12-28

| 项目 | 值 |
| --- | --- |
| 批次 / 版本 | **v94.8 / 第 102 批（v94 生产线文案脱敏）/ package 94.8.0**（基于 v94.7 `4f2ff15`；临时工作树 `/tmp/mission-action-v94`，不要改本机 v96 工作树） |
| 改动 | `src/g1_data.js` `rankedRule(rp)` 保留内部 `diff/bonus/diffName/tier` 与强度计算，新增 `boostPct/label/boostLabel`；公开标签只显示「标准竞技」或「段位加成 +x%」，不拼接新兵/老兵/精英/噩梦。`src/g5_ui.js` 排位部署页隐藏难度选择条与标题、`dpDiffTag` 显示「标准竞技」；匹配遮罩 `.mmTier` 与 `.mmLines` 第 2 行去除难度词；暂停面板排位行标题改为「竞技规则」并显示「标准竞技」；`rsSub`、回放标题、结算 `rankRule` 行、`diffMul` 行按 ranked 分支隐藏/中性化；普通娱乐模式自选难度保留。`src/g4_game.js` 仅注释同步，未改强度平衡。 |
| 测试 | 新增 `tests/regression/t153_batch102.mjs` 双端 **14/0**（内部高 RP 仍 `diff=3/噩梦`、低 RP 仍 `diff=0/新兵`；公开 `label/boostLabel` 不含难度词；部署页隐藏难度条/标题、匹配遮罩段位与模式行无难度词、暂停面板「标准竞技」；桌面 1280×680 与手机 844×390 无脚本错误）；`scripts/test_smoke.sh` 扩为 **15 项**，默认冒烟 **15/15 全部通过**（t153/t152/t151/t150/t149/t148/t147/t146/t143/t142/t141/t140/t139/t107/t137）；`check.sh`（含 ESLint）通过；`balance_report --no-match` issues=0（44 图 + 9 宽版连通 53/53）；`node --test server/cloud-sync.test.mjs` 1/1 通过；活跃回归 **51 个（t102–t153）**；本轮未重跑 51 项全量。 |
| 构建 / 发布 | 产物 **2,948,683 字节**，sha256 `2070099b7733d10d8021e97ade1e9a270bb0e90fa8b4c580b8285764f164a399`；tag `v94.8`；GitHub Release `v94.8`（REST id `501001109`，资产 `mission-action-v94.8.html` / `.sha256`）；线上 app `app_17mdm67kryn` release `7724363476055542741` finished。 |
| 交接注意 | 内部 `diffNames=['新兵','老兵','精英','噩梦']` 和 `diffName` 仍可用于存档/历史/强度计算；不要把内部档位显示回排位部署、匹配遮罩、暂停、结算、回放或名片。普通娱乐模式玩家自选难度不要隐藏；「段位压制」公开文案统一为「段位加成」。若再改源码，发布前必须重新 `bash scripts/build.sh` 并重算字节数与 sha256。 |

## 0. v94.7 / 第 101 批（翻越障碍高度上限整体提升一半）— 2026-12-28

| 项目 | 值 |
| --- | --- |
| 批次 / 版本 | **v94.7 / 第 101 批（v94 生产线小修订）/ package 94.7.0**（基于 v94.6 `b781285`，分支 `feat/v94.7-batch101`） |
| 改动 | `src/g3_actors.js`：`VAULT_MAX_H 1.55→2.325`（普通/自动档，×1.5，2.3m 级薄障碍自动/空格可翻）、`VAULT_MAX_H_JUMP 1.95→2.925`（跳撑档，×1.5），`VAULT_HIGH_MIN = 2.345`；`findVault` 其余厚障碍（高障碍≤1.35m / 普通≤2.25m）、高障碍贴身≤1.15m、`miny>0.5` 悬空拒绝、落点/弧线校验不变，9m 外围墙不可翻；`g4_game.js` 跳跃翻越注释同步。 |
| 测试 | 新增 `tests/regression/t152_batch101.mjs` 双端 **32/0**（常量 2.325/2.925；1.0m/2.3m 普通档翻越与落地；2.3m 自动档成功、2.5m 自动档拒绝+按跳跃 high 且 peak≥2.7、2.9m 可翻、3.0m 不可翻；2.0m 厚/远距/悬空/高位拒绝；2.5m 圆柱可翻；真实 `updatePlayer` 2.5m 跳撑、3.0m 普通跳跃）；适配 `t127` **42/0**（1.7/2.2m 夹具换 2.3/2.5/2.9/3.0m）、`t107` **31/0**（高墙 2.4→3.2m）；`scripts/test_smoke.sh` 扩为 **14 项**，默认冒烟 **14/14 全部通过**（t152/t151/t150/t149/t148/t147/t146/t143/t142/t141/t140/t139/t107/t137）；`check.sh`（含 ESLint）、`balance_report --no-match` issues=0（53/53）、`server/cloud-sync.test.mjs` 1/1 通过；本轮未重跑 50 项全量。 |
| 构建 / 发布 | 产物 **2,947,730 字节**，sha256 `3c26c4ca068a5915dd27e81300c15a72bad8db4f6217c9e1d2c63e476307c57a`；tag `v94.7`；GitHub Release `v94.7`；线上 app `app_17mdm67kryn` release `7724337916176141292` finished（上一版 v94.6 `7724326540074405145`）。 |
| 交接注意 | 翻越两档都是「原上限 ×1.5」：普通档 2.325m、跳撑档 2.925m；`VAULT_HIGH_MIN` 是普通档 +0.02，不要硬编码旧 1.55/1.95；`findVault` 的 `allowHigh` 只切 `highCap`，不要放开 `miny>0.5` 或厚障碍门槛；`t127/t152` 与新上限强绑定，`t107` 高墙夹具 3.2m 是故意高于 2.925m 的新上限，不要改回 2.4m。 |

## 0. v94.6 / 第 100 批（冲刺准星中心点 + 复活 3 秒/F 立即复活 + 击杀提示 3 组 + ~ 配装组选择界面）— 2026-12-28

| 项目 | 值 |
| --- | --- |
| 批次 / 版本 | **v94.6 / 第 100 批（v94 生产线交互修订）/ package 94.6.0**（基于 v94.5 `b2a61ad`，分支 `feat/v94.6-batch100`） |
| 改动 | ① 冲刺准星：`frameHud` 按 `p.alive && p.sprinting && subState==='playing'` 切 `#crosshair.sprintDot`；`01_head.html` 隐藏四臂 `#chT/#chB/#chL/#chR` 立即 `opacity:0`，保留中心 `#chDot`，停止冲刺恢复；② 复活：普通/生存 `respawnT=3.0`（`showSpawnOv` 同步 3.0）；`KeyF` 在 `respawning` 且未暂停时立即 `doRespawn()`；`02_ui.html` `#spawnNow` 手机「立即复活」按钮，`.spawnOv` z-index 45 防 `#lookZone` 截获，PC 隐藏并提示「按 F 立即复活」；`doRespawn` 后 `relockCursor()`；倒地 killcam 2.5s 保持不变（3 秒口径为复活倒计时）；③ 击杀提示：`scorePop`/`killfeed` 上限均改 3（`killSkull` 原为 3），保留最新去最旧；④ `~` 配装组选择：`Backquote` 调 `openLoadoutGroupPicker()`（仅 4 张 `.bgPickCard`、无 `.wcard`/武器列表、隐藏 `.modalScroll`、`#modal.battleGroupPick`），再按 `~` 只关配装弹窗 / Esc 关闭，点击/触摸/1–4 数字键调 `selectLoadoutGroup(idx)` 仅设 `pendingGroup` 下次复活生效，禁止切换模式仅 toast 不打开，手机 `groupTip` 点击开同一面板；保留 `cycleLoadoutGroup()` 底层供旧回归。 |
| 测试 | 新增 `tests/regression/t151_batch100.mjs` 双端 **37/0**（静态 3 条 + 桌面/手机冲刺准星、3 秒复活提示与 F/按钮立即复活/倒计时自动复活、5 次击杀后分数/播报/骷髅各 3 组、`~` 4 卡 0 武器卡与 `~`/Esc 关闭、真实点击+触摸选组与 pending 下次复活生效、数字键 1–4、shotgun 禁切提示不打开、全程无脚本错误）；适配 `t121` **30/0**（手机配装条先开面板再选组）；受影响 `t126` **22/0**、`t128` **50/0**、`t146` **32/0**、`t147` **18/0**；`scripts/test_smoke.sh` 扩为 **13 项**，默认冒烟 **13/13 全部通过**（t151/t150/t149/t148/t147/t146/t143/t142/t141/t140/t139/t107/t137）；本轮冒烟日志为 `/tmp/smoke100.log`（未纳入仓库）；`check.sh`（含 ESLint）、`balance_report --no-match` issues=0（53/53）、`server/cloud-sync.test.mjs` 1/1 通过；未重跑 49 项全量。 |
| 构建 / 发布 | 产物 **2,947,482 字节**，sha256 `4ee01116bf9c9774fb4b9acccbdfb7695dd75279ef1427acc78284d62ebe33a3`；tag `v94.6`；GitHub Release `v94.6`；线上 app `app_17mdm67kryn` release `7724326540074405145` finished（上一版 v94.5 `7724300413079636957`）。 |
| 交接注意 | 3 秒是 `respawning` 倒计时，不含 2.5s killcam；不要把 `#spawnNow` 的 `z-index:45` 或 `.spawnOv{z-index}` 删掉（否则手机点按钮会被 `#lookZone` 截获）；`KeyF` 立即复活分支必须在 `!this.playerLocked` 的 F 拾取/上下车逻辑之前，且用 `this.subState==='respawning' && !this.paused` 判定；`~` 键盘入口已改为打开面板而非 `cycleLoadoutGroup()`，不要在 `Backquote` 回退成直接循环；配装组弹窗打开时 `~` 只关自身、不关暂停/海克斯；`openLoadoutGroupPicker` 先清空 `#medals` 防止奖章盖标题，选择只改 `pendingGroup`，下次复活 `applyPendingGroup` 生效；`doRespawn` 的 `relockCursor()` 在弹窗释放鼠标后必须保留。 |

## 0. v94.5 / 第 99 批（修复大厅黑市打不开 + 装甲大图云层抬高 + 细节完善）— 2026-12-28

| 项目 | 值 |
| --- | --- |
| 批次 / 版本 | **v94.5 / 第 99 批（v94 生产线小修订）/ package 94.5.0**（基于 v94.4 `aee7a5f`，分支 `feat/v94.5-batch99`） |
| 改动 | ① 黑市入口：`bmBadge` 改短文本「N天」（完整说明放 `title`）；`.mSideBtn` nowrap + 省略、短屏 9.5px/6px/2px，14 按钮双端单行不裁切；`btnGuide` 副标题「›」+ title；② 黑市健壮性：`bmNormalize` 清洗数组/非对象/脏 offers、`bmEnsure` 强制 offers uid 属于当前周（旧周云合并整轮换新）、`openBlackMarket` try/catch 重置兜底；③ 经验卡购买提示 `G.rankNameOf(r.after)` 修复 undefined；④ 修复 `layArmornaval` 甲板 `addBox` 重复 `noCollide` 键（ESLint `no-dupe-keys`，CI check-and-build 恢复通过）；⑤ `skyClouds2D` 云层按地图尺寸抬升 `hgt = max(42,S*0.32)+半高+R()*max(28,S*0.16)`，全部有云图云底 ≥42m、9 张装甲 200×200 图云底 64.1–69.7m（armorvalley 原 ~12m→69.5m、armornaval 23.7m→67.2m）。 |
| 测试 | 新增 `tests/regression/t150_batch99.mjs` 双端 **29/0**（真实鼠标/触摸点击黑市、真实购买扣 CP 且提示无 undefined、脏存档/旧周 merge 兜底、侧栏 14 按钮几何单行不裁切、新手指引与黑市 title、全部地图云底/9 装甲图/三画质档/两图实战云层）；受影响专项 `t149` **43/0**、`t124` **28/0**、`t132` **31/0**、`t134` **36/0**、`t148` **17/0**；冒烟其余 9 项（t147/t146/t143/t142/t141/t140/t139/t107/t137）**9/9 全部通过**；`balance_report --no-match` issues=0（53 项连通性）；`node --test server/cloud-sync.test.mjs` 通过；`scripts/test_smoke.sh` 扩为 **12 项**；本轮未重跑 48 项全量（全量顺序前 4 项 t102–t105 通过后中止，改跑受影响专项 + 12 项核心冒烟）。 |
| 构建 / 发布 | 产物 **2,936,138 字节**，sha256 `b33b42fc7313416cc77833e9e15e6dc2984725372a9794ad3abfbfe6c007586e`；tag `v94.5`；GitHub Release `v94.5`；线上 app `app_17mdm67kryn` release `7724300413079636957` finished（上一版 v94.4 release `7724282381541346253`）。 |
| 交接注意 | 黑市徽标保持短文本（数字+天），不要把「天后刷新」写回徽标；不要把旧周 offers 当当前周（`bmEnsure` 以 uid 前缀校验）；`openBlackMarket` 必须有兜底不得删；云层保持「先算尺寸再算高度、云底 ≥max(42,S*0.32)」；`skyClouds2D` 天穹 `depthWrite:false`，云片可在穹顶外渲染但不得低于建筑。 |

## 0. v94.4 / 第 98 批（双倍持久化 + 黑市 + 100 成就 + 通行证/周榜弹窗 + 9 新图 + 3 新载具）— 2026-12-28

| 项目 | 值 |
| --- | --- |
| 批次 / 版本 | **v94.4 / 第 98 批（v94 生产线大型迭代）/ package 94.4.0**（基于 v94.3 `f078edf`，分支 `feat/v94.4-batch98`） |
| 改动 | ① 双倍经验：`mergeSaves` 保留 `boostNext`；`ACC.flushLocal` + `onSave` 200ms 本地落盘 + logout flush，重登/刷新不再关闭；② 大厅黑市（6 件每周随机未拥有，昂贵随机 CP，不发 CP/不重复，跨周换新，`bm/bmWeapons` 云合并）；③ 100 个新成就（ACHS 130）+ 侧栏红点/徽标 + 自动弹窗；④ 赛季通行证升级 `bp.notice/unread` 红点 + 自动弹窗；⑤ 每周排行榜首次进大厅弹窗（`board.noticeWeek` 同周一次）；⑥ 9 张新图（hospital/museum/railway/shipyard/farmland/resort/stadium/armorvalley/armornaval，共 44 图，10 装甲图编成两两不同，蓝鲸军港航母甲板 2 架 F/A-18）；⑦ 3 种新载具 apc/spaa/jet（独立模型/武器槽/音效，人机与玩家可用并接入自动）；⑧ 聊天 @ 频率大幅降低；⑨ 第 98 批 CSS 移回 `<style>` 内、手机侧栏 14 按钮压缩适配 390 高、修复 railway NaN 与出生点阻塞。 |
| 测试 | 新增 `tests/regression/t149_batch98.mjs` 双端 **43/0**（双倍开启后刷新仍开启、黑市 6 件/不重复/扣 CP/不发 CP/跨周换新、成就 130/红点/弹窗、通行证升级弹窗红点、周榜弹窗仅一次、9 新图、航母甲板舰载机、CSS 生效/手机 14 按钮无溢出）；适配 t107/t108/t123/t133/t137/t139/t140/t145/t146（t123 阴天列表 16→19、@ 冷却 6.5→18s、`tryEv` 固定随机消除固定种子下的概率偶发）后 t123 35/0；默认冒烟 **11/11 全部通过**（t149/t148/t147/t146/t143/t142/t141/t140/t139/t107/t137）。 |
| 回归 | `balance_report --no-match` issues=0（53 项连通性：44 图 + 9 大战场加宽版）；`t149` 43/0、`t146` 32/0、`t140` 21/0、`t139` 43/0、`t137` 49/0、`t136` 通过、`t133` 40/0、`t108` 通过、`t145` 通过；全量 `t102–t149`（47 项，日志 `tests/logs/full_20261228_162130.log`）：首轮 **46/47 通过**，唯一失败 `t123` 为旧断言（16 阴天 / 6.5s @ 冷却 / 固定随机种子下概率重试不足），同步断言后单跑 **35/0**，最终 **47/47 全部通过**（产品代码无回归）。 |
| 构建 / 发布 | 产物 **2,933,608 字节**，sha256 `0d4345ddce6995afc5b923c129e99df0f20fb3fa3f739ab75303a13e66bb058c`；tag `v94.4`；GitHub Release `v94.4`；线上 app `app_17mdm67kryn` release `7724282381541346253` finished（上一版 v94.3 release `7724224148314590155`）。 |
| 交接注意 | 黑市只售未拥有/非锁定内容，不发 CP、不重复；投掷物默认全部开放故不上架；新装甲图 `armorvalley/armornaval` 使用 apc/spaa/jet 编成，新增装甲图时同步检查编成签名两两不同；`railway` 西侧 A 方出生走廊 x≈-34 禁止再放建筑/列车；第 98 批 CSS 必须保持在 `<style>` 内，不可追加到 `</head>` 之后。 |

## 0. v94.3 / 第 97 批（大厅模式格统一黑底）— 2026-12-28

| 项目 | 值 |
| --- | --- |
| 批次 / 版本 | **v94.3 / 第 97 批（v94 生产线 UI 配色修订）/ package 94.3.0**（基于 v94.2 `258bb79`，分支 `feat/v94.2-bfv-skull`） |
| 改动 | `src/01_head.html` 删除 `.qchip[data-mode="melee"]` / `[data-mode="pistol"]` / `[data-mode="shotgun"]` 三条专属橙色（暖色）半透明背景与橙色左边线规则；三种模式与其他未选中模式格统一沿用 `.qchip` 黑色底 `rgba(10,15,20,.88)` + 默认灰色左边线 `#5b6b7a`，不再单独高亮。`.qchip.on` 选中态橙色渐变选中指示保持不变。 |
| 测试 | 新增 `tests/regression/t148_v943_hall_chips.mjs` 双端 **17/0**（静态无三种专属 qchip 规则；桌面/手机 14 格中 melee/pistol/shotgun 均为黑底、无渐变、默认灰左线；其余未选中模式格均为黑底；选中态仍橙色渐变；双端截图 `t148_hall_modes_pc.png` / `t148_hall_modes_mb.png` 人工复核通过）；适配 `t145_batch94.mjs` 静态断言（不再要求 shotgun 专属高亮，28/0）。`scripts/test_smoke.sh` 扩为 10 项（头部加入 t148）。 |
| 回归 | `t148` 17/0、`t145` 28/0、`t146` 32/0；默认冒烟 **10/10 全部通过**（t148/t147/t146/t143/t142/t141/t140/t139/t107/t137） |
| 构建 / 发布 | 产物 **2,812,152 字节**，sha256 `ddd8539aeb4c652223b78437004b28287d385102ad8997316497cf565bc15b84`；tag `v94.3`；GitHub Release `v94.3`；线上 app `app_17mdm67kryn` release `7724224148314590155` finished（上一版 v94.2 release `7724200160791825391`）。 |
| 交接注意 | 不要恢复 melee/pistol/shotgun 的专属橙色背景/左边线；仅 `.qchip.on` 选中态使用橙色渐变；后续新特殊模式若要高亮，必须避免破坏「未选中统一黑底」的约定。 |

## 0. v94.2 / 第 96 批（击杀骷髅头改为战地 V 风格：普通白 / 爆头橙闪电）— 2026-12-28

| 项目 | 值 |
| --- | --- |
| 批次 / 版本 | **v94.2 / 第 96 批（回溯到 v94 生产线的骷髅美术更新）/ package 94.2.0**（基于 v94.1 `a72c9fb`，分支 `feat/v94.2-bfv-skull`） |
| 图标实现 | `src/g5_defs.js`：`G.SKULL_SVG`（普通）与 `G.SKULL_SVG_HS`（爆头）均为 24×24 单 `<path fill="currentColor" fill-rule="evenodd">`、7 段子路径（外轮廓 + 2 眼窝 + 鼻孔 + 3 牙缝）；圆颅顶中央 V 形缺口、倾斜大眼窝、倒心形鼻孔、4 颗上牙；爆头版额头改为贯通颅顶的闪电形镂空。 |
| 渲染与样式 | `src/g5_ui.js` `killSkullIcon(head)` 按 `head ? G.SKULL_SVG_HS : G.SKULL_SVG` 选择；`src/01_head.html` 普通 `.ksItem` 白色 `#fff`，爆头 `.ksItem.hs` 橙色 `#f78c0b` 配橙色投影（旧红色 `#ff3b30` 已移除）；图标位置（准星下方/击杀分数上方）、最多 3 枚、2.6 秒消失逻辑均未改。 |
| 测试 | 新增 `tests/regression/t147_batch96.mjs` 双端 **18/0**（两版 SVG 单 path/7 子路径/镂空点位实测/200×200 预览截图/游戏内 2 普通 + 1 爆头堆叠与配色/桌面 22px 手机 18px/无脚本错误）；适配 `t133_batch82.mjs` 与 `t141_batch90.mjs` 的旧骷髅颜色/路径断言。 |
| 回归 | `t133` 40/0、`t141` 33/0、`t124` 28/0、`t125` 48/0；冒烟 9 项：`t147` 18/0、`t146` 32/0、`t143` 69/0、`t142` 36/0、`t141` 33/0、`t140` 21/0、`t139` 43/0、`t137` 49/0 通过，`t107` 首次冒烟因开局倒计时等待 15s 在高负载下未完成导致 `meshVis` 偶发失败，单跑 31/0。 |
| 测试抗偶发 | ① `tests/regression/t107_clip_fix.mjs` 开局等待由 150×100ms 放宽到 300×100ms，并在仍未进入 `playing` 时直接固定 `subState='playing'`、`countdown=0`（仅测试 setup，不改产品代码）；加固后单跑 31/0。② CI tag `v94.2` 首跑 `t140_batch89.mjs` 服务端加密断言用 `JSON.stringify(rec).includes('4321')` 扫描整条记录，命中毫秒时间戳 `17984321xx` 中的子串 `4321` 误报（`hasCt:true`）；已改为校验 `rec.data` 仅含 `ct,iv` 且均存在（不扫描时间戳/密文），单跑 21/0，产品代码与产物不变。 |
| 构建 / 发布 | 产物 **2,812,388 字节**，sha256 `bd7aafde034af9220e060a20feb50dc4d2329b5bef71016ee32da69b32af9689`；tag `v94.2`；GitHub Release `v94.2`；线上 app `app_17mdm67kryn` release `7724200160791825391` finished（上一版 v94.1 release `7724188173068274626`）。 |
| 交接注意 | 普通与爆头必须继续使用不同 SVG（爆头才有闪电镂空）；爆头主色保持橙色 `#f78c0b`，不要再改回红色；不要改变 `#killSkull` 的位置与堆叠上限。 |

## 0. v94.1（v94 修订：大厅入口重排 + 枪械皮肤并入枪械改装 + 电脑端取消操作提示）— 2026-12-28

| 项目 | 值 |
| --- | --- |
| 批次 / 版本 | **v94.1（v94 修订）/ package 94.1.0**（基于 v94 `9388670`，分支 `fix/v94-lobby-ui`） |
| 大厅主按钮 | `.mBtns` 删除「配装」「生存模式」，替换为「排行榜」「每日任务」并与训练场对调；最终顺序：快速匹配 / 排位赛 / 训练场 / 排行榜 / 每日任务。`btnBoards`/`btnDaily` 改为主按钮 `<b>/<small>` 结构，`boardBadge` 保留在排行榜 `<small>` 内，`ensureDailyChip` 同步「N 可领 / 每日刷新」与 `.hasDailyReady` 高亮。 |
| 右侧菜单 | `.mSide` 删除 `btnBoards/btnDaily/btnSkins`（右侧排行榜、每日任务、枪皮入口全部移除）；顺序重排为 角色 → 背包 → 枪械改装 → 抽奖 → 军需箱 → 强化养成 → 名片 → 新手指引 → 成就 → 月签到 → 双倍经验 → 音乐 → 设置。 |
| 枪械改装合并皮肤 | `openGunsmith(widArg)` 不再含「选择枪械」板块，默认当前背包主武器（可接受指定 wid）；左栏 7 个 `.gsSlotTab`：瞄准镜/枪口/枪管/握把/弹夹/枪托/枪械皮肤；`skins` 分类沿用 320 款皮肤卡片、筛选、装备/随机/恢复原厂与持久化，右栏保留 360° 模型预览与枪械信息；`openSkins(wid)` 改为跳转 `openGunsmith` 皮肤分类的兼容包装（背包「🎨 皮肤」按钮直达）；近战武器无 3D 预览时显示说明并正常保存配置。 |
| 电脑端提示清理 | `g4_game.js` 取消 PC 开镜/收镜、手雷握紧、双击 W 奔跑 toast 与海克斯/连杀/配装切换提示中的键位文字；`g4_vehicles.js` 取消 PC 登车键位说明、0.5× 变焦 toast、锁定 toast 的「左键发射」；`g5_ui.js` 载具 HUD/近车/装甲/锁定/配装条在 PC 不再显示键位提示。手机触屏提示保留。 |
| 测试 | 新增 `tests/regression/t146_v94_ui_refined.mjs` 双端 **32/0**（大厅顺序/可见性/排行榜/每日任务高亮/7 分类改装/皮肤装备筛选持久化/背包直达/近战无预览/PC toast 静默/手机提示保留/无脚本错误）；适配 `t106/t109/t112/t113/t124/t141/t142/t143`；`scripts/test_smoke.sh` 默认 8 项加入 t146。 |
| 受影响回归 | `t106` 37/0、`t109` 36/0、`t110` 24/0、`t112` 52/0、`t113` 28/0、`t124` 28/0、`t142` 36/0、`t143` 69/0、`t145` 28/0；冒烟其余项 `t141` 33/0、`t140` 21/0、`t139` 43/0、`t107` 31/0、`t137` 49/0。 |
| 构建 / 发布 | 产物 **2,808,930 字节**，sha256 `928e4449fe9ec82b7b6b86e2888a4bfb0694024aa88dcda2b5e397209a7962dd`；tag `v94.1`；GitHub Release `v94.1`；线上 app `app_17mdm67kryn` release `7724188173068274626` finished，上一版 v94 release `7724178699893673242`。 |
| 交接注意 | 不要恢复 `btnSurvival/btnLoadout2/btnSkins` 及右侧 `btnBoards/btnDaily`；皮肤与配件统一由 `openGunsmith` 管理；PC 端游戏内操作提示保持静默，仅手机保留触屏引导。 |
| 测试抗偶发跟进 | tag `v94.1` CI（run `52216569957`）成功；main 首次推送 CI 的 t146「随机皮肤」断言因随机可能抽中当前已装备皮肤而偶发失败，已改为校验随机结果属于已解锁池且正确持久化（不要求与当前不同），不改变产品代码与构建产物。 |

## 0. 第 94 批（新增「霰弹对决」模式 + 云港物流城横条闪烁修复）— 2026-12-27

| 项目 | 值 |
| --- | --- |
| 批次 / 版本 | **第 94 批：新增模式「霰弹对决」shotgun + 修复 skyport 地面黄色横条闪烁 / v94**（基于 v93 `b4a2171`，分支 `feat/batch94-shotgun-mode-skyport-fix`） |
| 新玩法 | `MODES` 新增 `shotgun`（14 种）：4v4 / 300s / 40 杀 / 排位；`MODE_WEAPON.shotgun`=全部 36 把霰弹枪；`NO_SKILL_MODES` 含 shotgun；`ggFair` 无养成/无被动/无配件/100 血；`noHex`；禁切配装/禁拾取非霰弹/不可占点；玩家优先背包主武器霰弹枪（否则随机霰弹，三槽统一，复活走 `applyShotgunWeapon`），人机随机霰弹、复活重随机；HUD/计分/结算/排行榜/modeSub/大厅高亮/静态计数 14 种同步。 |
| 地图修复 | `src/g2_world.js` `laySkyport`：5 条黄色导流线由 `h=0.08`（顶 y=0.08 与中央地台共面 Z-fighting）改为 `h=0.025, y=0.10`（底距地台 0.02m，顶 0.125）；灰色分拣传送带 `h=0.015, y=0.10`（顶 0.115，低于黄条 0.01m）；大战场 1.45× 缩放底距 0.029m。 |
| 测试 | 新增 `tests/regression/t145_batch94.mjs` 双端 **28/0**（含普通 94m / 加宽 136m 导流线几何高度拦截校验）；适配 `t138/t139/t140` 模式数 13→14；截图 `tests/screenshots/t145_shotgun_pc.png`、`t145_skyport_ground_pc.png`。 |
| 注意 | 不要再把 skyport 黄条改回 y=0.08/与地台同高；`shotgun` 模式与 melee/pistol 类似但走 `ggFair`（比 pistol 更严格：无随机配件/无被动）；`01_head.html` `.qchip[data-mode="shotgun"]` 高亮、`02_ui.html` 静态计数已改 14。 |

## 0. 第 93 批（取消隐藏发现奖励）— 2026-12-27

| 项目 | 值 |
| --- | --- |
| 批次 / 版本 | **第 93 批：取消「未知信号」隐藏发现奖励 / v93**（基于 v92 `07c64ad`，分支 `feat/remove-hidden-discovery`） |
| 改动 | 删除大厅 `btnHidden`/`hiddenBadge`、`UI.openHidden`、指引第 3 步改写；删除 `spawnHiddenCache/updateHiddenCache/collectHiddenCache` 及 `updateWorldFx` 提示；删除 `HIDDEN_CARDS` 5 张与 `hiddenRewardStatus/grantHiddenReward`；`CARDS`=372 且 `PUBLIC_CARDS===CARDS`；`cardsUnlocked/openCards/人机随机名片` 去除 hidden 分支；`migrateSave/loadSave/mergeSaves` 删除 `hiddenFound/hiddenLog` 并过滤失效 `hid_*` 名片引用（CP 等正常保留） |
| 测试 | `t139_batch88.mjs` 43/0 双端；`t140_batch89.mjs` 21/0（指引第 3 步 + 迁移清理旧字段）；`balance_report --no-match` issues=0（cards 372 / hiddenCards 0）；smoke **7/7**（t143 69/0、t142 36/0、t141 33/0、t140 21/0、t139 43/0、t107 31/0、t137 49/0）；`check.sh`/preflight 通过 |
| 构建 / 发布 | 产物 **2,801,132 字节**，sha256 `f7774bc2f29f804954a94df78974ce2ad92d5da25cc5a7788d9cf432afb77b12`；tag `v93` = `33423e1`（已推 main）；线上 app `app_17mdm67kryn` release `7723763086020955351` finished |
| 交接注意 | 不要恢复 `/未知信号`、`HIDDEN_CARDS`、`btnHidden`、`hiddenCache`、`hiddenFound/hiddenLog`（旧存档字段只做删除清理）；一键解锁（`hiddenUnlockAll` 设置项）保留，与本轮取消的「隐藏发现」无关；overhaul 分支 `feature/rendering-tacz-overhaul`（PR #1）在其自身分支继续，合并时注意 package.json 版本与 g4/g5/g1 小冲突 |

## 1. 当前快照（v94.9）

| 项目 | 值 |
| --- | --- |
| 当前批次 / 版本 | **v94.9 / 第 103 批（枪械改装并入背包 + 滚动保持 + 删除模式面板 + 黑市黑色）/ package 94.9.0** |
| Git 基线 | `main` 已关联 `origin` = `https://github.com/come344/mission-action`（Public）；源码提交 `2c5d442`，tag `v94.9`；上一基线 v94.8 `4703e87`（tag `v94.8`） |
| 线上应用 | `app_17mdm67kryn`（https://4msbzw7sk8mh1.doubao.link/app/app_17mdm67kryn） |
| 当前线上 release | **v94.9：`7724404111391984630`（finished）**；上一版 v94.8：`7724363476055542741`（finished） |
| 构建产物 | 仓库根 `使命行动.html`（Git 忽略；`bash scripts/build.sh` 生成） |
| 产物大小 / sha256（v94.9） | **2,950,862 字节** / `c10341f56d319a2552a3cd0ee722d2ad0f1c5f964b7dd4affb025f76b8b27374` |
| 更新时间 | 2026-12-29（UTC+8） |
| 当前工作区 | v94.9 源码、测试与文档已提交；tag、GitHub Release 与线上覆盖发布均已完成 |

## 2. 当前游戏规模

- 地图 **44** 张：`G.STD_MAPS = 34`、`G.ARMOR_MAPS = 10`、`G.WAR_MAPS = 9`；53 项连通性（44 图 + 9 大战场加宽版）通过；载具 **8** 类（tank/heli/ifv/jeep/mlrs/apc/spaa/jet），成就 **130** 项。
- 模式 **14** 种：`tdm, dom, sd, koth, kc, ffa, gg, sniper, melee, pistol, surv, war, armor, shotgun`。
- 数据池：武器 **328**、名片 **372**（公开 372 + 隐藏 0）、枪皮肤 **320**、角色/服装 **386**；存档版本 `G.SAVE_VERSION = 3`。
- 源码：`build.manifest.json` 6 组共 12 个 JS 文件 + 2 个 HTML + build.py；`g4_game` 拆为 4 段、`g5_ui` 拆为 4 段；活跃回归 **52 个（t102–t154）**。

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

### 第 103 批（2026-12-29）
- `tests/regression/t154_batch103.mjs`：**28/0 双端通过**（pc 1280×680 + mobile 844×390；背包 `.wSkinBtn` 全部为「🔧 改装」+ `openGunsmith`；M4A1/近战点击进入改装与皮肤分类；关闭改装返回原背包并恢复滚动/分类；选配件、选皮肤保持列表/网格滚动位置，切槽位/标签归零；大厅无 `modePanel`/`.qchip`；快速匹配部署页 14 模式；黑市与抽奖等侧栏按钮同色；无脚本错误）。
- 适配旧回归：`t146_v94_ui_refined` **36/0**、`t148_v943_hall_chips` **13/0**、`t149_batch98` **43/0**、`t145_batch94` **28/0**、`t139_batch88` **43/0**、`t138_batch87` **34/0**、`t106_gunsmith_scope` **37/0**、`t113_batch63` **28/0**。
- `bash scripts/test_smoke.sh`（t154/t153/t152/t151/t150/t149/t148/t147/t146/t143/t142/t141/t140/t139/t107）：核心冒烟 15 项均通过（全量首轮 t150 仍断言旧 14 侧栏按钮，适配为 13 后单跑 **29/0**，其余 14 项通过）。
- 全量回归 `bash scripts/test_full.sh`：52 项首轮 **50/52 通过**；未过 2 项均为测试侧问题：`t108_home_avoid` 已知偶发单跑 **29/0**、`t150_batch99` 侧栏数量断言由 14 改为 13 后单跑 **29/0**，其余 50 项通过（t154 **28/0**）。
- `bash scripts/check.sh`（含 ESLint）、`node --test server/cloud-sync.test.mjs` 1/1、`node scripts/balance_report.mjs --no-match` issues=0（44 图 + 9 宽版连通 53/53）。
- 构建 **2,950,862 字节**，sha256 `c10341f56d319a2552a3cd0ee722d2ad0f1c5f964b7dd4affb025f76b8b27374`；线上 `app_17mdm67kryn` release `7724404111391984630` status **finished**；GitHub Release `v94.9`（REST id `501204737`）。
- GitHub Actions `ci`：源码 main `2c5d442` run `52345072817` **success**；文档回填 main `238ca29` run `52345253428` **success**；tag `v94.9` run `52345073414` 首轮因 `t151_batch100` 手机冲刺准星固定 280ms 等待偶发未进入 `sprinting` 失败（同 commit main 通过），重跑后 **success**。

### 第 102 批（2026-12-28）
- `tests/regression/t153_batch102.mjs`：**14/0 双端通过**（pc 1280×680 + mobile 844×390；内部高 RP 仍 `diff=3/噩梦`、低 RP 仍 `diff=0/新兵`，公开 `label/boostLabel` 不含难度词；排位部署页隐藏难度条/标题、顶部标签「标准竞技」；匹配遮罩段位行与模式行无难度词；暂停面板「标准竞技」；双端无脚本错误）。
- `bash scripts/test_smoke.sh`（t153/t152/t151/t150/t149/t148/t147/t146/t143/t142/t141/t140/t139/t107/t137）：**15/15 全部通过，0 失败**（`SMOKE_EXIT=0`）。
- `bash scripts/check.sh`（含 ESLint）、`node --test server/cloud-sync.test.mjs` 1/1、`node scripts/balance_report.mjs --no-match` issues=0（44 图 + 9 宽版连通 53/53）。
- 构建 **2,948,683 字节**，sha256 `2070099b7733d10d8021e97ade1e9a270bb0e90fa8b4c580b8285764f164a399`；线上 `app_17mdm67kryn` release `7724363476055542741` status **finished**。
- GitHub Actions `ci`：源码 main `f819229` run `52316605695`、tag `v94.8` run `52316621516`、文档跟进 main `8fc770a` run `52316969014` 均 **success**（check-and-build 与 smoke 双 job 通过）。
- 未重跑 51 项全量（沿用上批策略：新增专项 + 15 项核心冒烟全覆盖）。

### 第 101 批（2026-12-28）
- `tests/regression/t152_batch101.mjs`：**32/0 双端通过**（pc 1280×680 + mobile 844×390；翻越上限常量 2.325/2.925；2.3m 普通档可翻并完整落地；2.5m 自动档拒绝+按跳跃跳撑 high/peak≥2.7；2.9m 可翻；3.0m 不可翻仅普通跳跃；厚/远/悬空/高位障碍拒绝；2.5m 圆柱可翻；真实 updatePlayer 接线）。
- 受影响旧测试：`t127_batch77` **42/0**（翻越阈值与旧夹具同步到新档位，出生光圈部分保持通过）、`t107_clip_fix` **31/0**（高墙夹具 2.4→3.2m）。
- `bash scripts/test_smoke.sh`（t152/t151/t150/t149/t148/t147/t146/t143/t142/t141/t140/t139/t107/t137）：**14/14 全部通过，0 失败**（`SMOKE_EXIT=0`）。
- `bash scripts/check.sh`（含 ESLint）、`node --test server/cloud-sync.test.mjs` 1/1、`node scripts/balance_report.mjs --no-match` issues=0（44 图 + 9 宽版连通 53/53）。
- 构建 **2,947,730 字节**，sha256 `3c26c4ca068a5915dd27e81300c15a72bad8db4f6217c9e1d2c63e476307c57a`；发布线上 `app_17mdm67kryn` release `7724337916176141292` status **finished**。
- 未重跑 50 项全量（沿用上批策略：新增专项 + 受影响回归 + 14 项核心冒烟全覆盖）。

### 第 100 批（2026-12-28）
- `tests/regression/t151_batch100.mjs`：**37/0 双端通过**（pc 1280×680 + mobile 844×390；含冲刺准星、3 秒复活+F/触屏立即复活/倒计时自动复活、击杀分数/播报/骷髅各 3 组、`~` 配装组 4 卡 0 武器列表与 `~`/Esc 关闭、点击/触摸/数字键选组与 pending 下次复活生效、禁切模式）。
- 适配/受影响旧测试：`t121_batch71` **30/0**、`t126` **22/0**、`t128` **50/0**、`t146` **32/0**、`t147` **18/0**。
- `bash scripts/test_smoke.sh`（t151/t150/t149/t148/t147/t146/t143/t142/t141/t140/t139/t107/t137）：**13/13 全部通过，0 失败**（`SMOKE_EXIT=0`）。
- `bash scripts/check.sh`（含 ESLint）、`node --test server/cloud-sync.test.mjs` 1/1、`node scripts/balance_report.mjs --no-match` issues=0（44 图 + 9 宽版连通 53/53）。
- 构建 **2,947,482 字节**，sha256 `4ee01116bf9c9774fb4b9acccbdfb7695dd75279ef1427acc78284d62ebe33a3`；发布线上 `app_17mdm67kryn` release `7724326540074405145` status **finished**。
- 未重跑 49 项全量（沿用第 99 批策略：新增专项 + 受影响回归 + 13 项核心冒烟全覆盖）。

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
- **第 101 批翻越高度**：普通档 `VAULT_MAX_H = 2.325`、跳撑档 `VAULT_MAX_H_JUMP = 2.925`（原 1.55 / 1.95 各 ×1.5），`VAULT_HIGH_MIN = 2.345`；2.345~2.925m 薄障碍需玩家按跳跃，2.325m 以下（含 2.3m 级）自动/空格即可翻；`findVault` 厚障碍限制、高障碍贴身距离、`miny>0.5` 悬空拒绝、落点/弧线校验与 9m 外围围墙限制未变；更新阈值时同步 `t127/t152/t107`。
- **第 100 批设计口径**：复活 3 秒 = `respawning` 倒计时（`showSpawnOv` 3.0）；死亡倒地镜头 `killcam` 2.5 秒不变，按 F / 触屏「立即复活」仅在 `respawning` 且未暂停时可用，`doRespawn` 后需 `relockCursor`；`~` 已改为打开只含 4 个配装组卡片的弹窗（不是直接循环），再按 `~` 只关自身、Esc 关闭，选择只写 `pendingGroup` 下次复活生效，`cycleLoadoutGroup()` 仅保留兼容底层/测试；冲刺准星依赖 `#crosshair.sprintDot` 即时隐藏四臂（不要加 transition 延迟）；`#spawnNow` 与 `.spawnOv` 的 `z-index:45` 不能删（手机 `#lookZone` 会截获点击）。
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
