# 更新日志

## v94.101 / 第 195 批（2027-01-02）— 单手战术冲刺调出左手（专用自由半握拳 + 小臂前半截，靠枪身左侧随步伐摆动）
- `src/g2_world.js` `buildViewmodel` 新增专用左臂 `sprintArmL`（与握枪左手 `handL` 分离）：原点在手掌中心、局部按相机朝向建模，含手掌、手背护垫、腕背连接、四指半握拳（近节立起/中节前弯/末节回收）、拇指、手套腕口、小臂袖（0.38m 前半截，方向向左下后方，无肘垫/上臂）与小臂深色束带，共 20 件网格；`root.userData.sprintArmL`，默认隐藏。
- `src/g4_game.js` `syncViewmodel`：单手战术冲刺 `_oneF >= 0.55` 且非近战（style!=='none'）时显示专用左手并隐藏原托枪左手；手掌目标固定在相机空间中下部枪身左侧（x=0.15、y=-0.195、z=-0.50，随 bobT 2 倍频上下左右轻摆与转腕），经 vm 四元数逆变换写入局部坐标，不受枪口朝上 75° 旋转影响；进入时 `_oneF` 0.55→1 从下缘 0.20m 平滑抬起；双手冲刺/非冲刺/换弹/近战逻辑与 `hL.visible = _hlStyle !== 'none' && _oneF < 0.55` 保持原样。
- 测试：新增 `tests/regression/t236_batch195.mjs` 20/0（桌面+手机：源码结构、三种手型 M4A1/Glock/MP5 可见性与位置/无肘垫上臂/小臂朝左下/步伐摆动/双手与非冲刺/近战/重建防泄漏，截图 `t236_batch195_sprint_m4a1_pc/mb.png`、`t236_batch195_sprint_glock_pc/mb.png`、`t236_batch195_sprint_mp5_pc/mb.png`）；相关回归 t216 13/0、t234 19/0、t235 19/0。
## v94.100 / 第 194 批（2027-01-02）— 核弹小镇出生点左右对调（我方→左路、对方→右路，双方仍朝向前方）
- `src/g2_world.js` `_buildMapInner` 在出生点导航自检后新增 `if (meta.id === 'nuketown')` 分支：保存 `spawnsA/spawnsB` 副本后清空并互换内容，我方 team 0 改用原对方 8 个出生点（右半区 x≈20.8~28.4），对方 team 1 改用原我方 8 个出生点（左半区 x≈-31~-23）；只换位置，不改 `dirToYaw(-sp.x,-sp.z)` 朝向逻辑，出生/复活仍面向地图中心前方；其他地图不受影响。
- 玩家视角：从出生点朝前看，队友出生点投影全部位于屏幕左侧、敌方全部位于屏幕右侧；实机 TDM 开局玩家/队友/敌方位置与朝向、阵亡 `pickSpawn` 新 A 池、连通性/公平度均通过。
- 测试：新增 `tests/regression/t235_batch194.mjs` 19/0（桌面+手机，截图 `tests/screenshots/t235_nuketown_spawn_pc.png`）；回归 t233 24/0；t140 20/1（唯一失败为内置 balance_report 子进程 300s 环境超时；独立运行 balance_report 6m45、63/63 地图连通通过、issues=0，其余 20 项全过）。
## v94.99 / 第 193 批（2027-01-02）— 1P 手臂后半截补齐 / Tunguska 履带重做 / 核弹小镇墙闪修复 / 军需箱每日 10 次上限
- 1P 手臂：`src/g2_world.js` `buildViewmodel` 右手枪模补 `elbowR` 肘垫 + `upperR` 0.56m 上臂（`root.userData.armRElbow/armRUpper`）；`_vmGripLimb` 在小臂末端补肘垫 `ep` + 上臂 `up`（`upLen=0.58`，`userData.elbow/armUpper/armSide`），随 `handL` 换弹隐藏联动。手枪左臂改为从左下斜入 `(-0.95,0.08,-0.20)`、`basePos` y `-0.155→-0.120`、袖宽/高 `.076/.068`，整条手臂在镜头前完整可见；`src/g4_game.js` 的 `_nadeHand`/`_medHand` 同步补 `nadeElbow/nadeUp`、`medElbow/medUp`。`t216` 13/0、`t234` 19/0。
- Tunguska 履带：`src/g4_vehicles.js` `_vTankTrack` 新增 `beamW/beamInset`；`_vBuildTunguska` 承重梁缩窄 `.22/.15`、路轮与链轮中心 `±1.88/±1.87→±1.58` 全部收进履带环内，新增侧裙护板/红条/前后挡泥板/车首备用履带板，`track.reworked=193`；元数据 2 履带（宽 .46，N=42，L=10.96）/10 路轮/4 链轮。截图 `tests/screenshots/t234_batch193_tunguska_side_pc.png`、`t234_batch193_tunguska_34_pc.png`。
- 核弹小镇墙面闪烁：`src/g2_world.js` 全局外围围墙东西 `addWallZ` 改 `(-S/2+T/2, S/2-T/2)` 消除四角顶面重叠（碰撞连续）；核弹小镇道路（±25,w18.5）、皮卡后斗/侧板、厢式货车后门、阳台正/侧栏杆与立柱、暖灯、沙发靠背、车道、栅栏外端柱等共面重叠逐项错层；检测脚本 476 盒体/0 共面重叠；`t233` 24/0（含连通性/碰撞/铁梯/截图）。
- 军需箱每日上限：`src/g1_data.js` `CRATE_DAILY_MAX=10`、`todayStr(ts)`、`crateDailyInfo(now)`、`openCrate(useCp,now)` 满额拒绝（不扣库存/CP）并返回 `daily`，默认存档 `crateDaily`；`src/g6_account.js` `mergeSaves` 同日取 max/跨日取新；`src/g5_ui.js` 弹窗顶部今日开箱 x/10、按钮按剩余次数禁用与文案提示。回归 t215 20/0、t225 21/0、t234 19/0；旧 t137（40 次开箱）/t163（12 次开箱）测试循环内重置日期模拟跨日；t137 49/0、t163 24/0。
- 其它回归：t210 7/0、t173 25/0、t212 13/0、t205 21/0、t139 通过；`tests/regression/t234_batch193.mjs` 新增。
## v94.98 / 第 192 批（2027-01-02）— 新地图「核弹小镇」（COD 核弹小镇风格 72×72 黄昏环形死胡同：双层小楼 / 阳台铁梯 / 可破坏木栅栏 / 中央巴士车辆）
- 新地图 `nuketown`：`src/g1_data.js` 新增 `核弹小镇`（72×72 `kind:'urban'` `zoneR:6.5` `noDistrict:true`，黄昏暖橙天空/雾/地面），插在 `riverbend` 之前；全量 52 图 / 标准 40 / 装甲 12 / 大战场 11；`MODE_MAPS` 12 个常规与排位模式加入（`tdm` 用其替换 `megacity` 维持 13 张），大战场/装甲/守卫战不含。
- 布局与建筑：`src/g2_world.js` 新增 `layNuketown`：南北黄/绿配色双层小楼（底层可进、内隔墙与家具、二层平台 y=3.76 含室内与前挑阳台、门/窗洞、四坡屋顶/烟囱），两座可进车库；2 部外侧铁梯写入 `B.ladders`（北楼 `(-8.55,-16)` → 梯顶 `(-6.35,-16,3.76)`，南楼镜像），接入分层寻路与 `G.playerLadder`；中央环岛废弃巴士 + 2 轿车 + 皮卡 + 厢式货车 + 路缘/斑马线/黄虚线；12 片可破坏木栅栏（南北各 6、中央 2.2m 通道）、后院工具棚/晾衣绳/秋千/狗屋、靶场挡墙 + 3 假人、消防栓/信箱/垃圾桶/自行车、沙袋/木箱/油桶与 10 棵无条纹多团块树。
- 贴图/样式：`PIX_STYLE_MAP` 增 `nuketown:'wood'`（共 52 键）、`BLD_STYLE`/`DOM_EXTRA` 与 theme 分派、黄昏暖色方向光 `0xffd7a8` 0.95；512×192 `NUKETOWN` 广告牌与 4 处 256×256 辐射警示牌（共享材质、CanvasTexture 命名 `nuketownSign`/`nuketownWarn` 且 `__owned` 随地图释放）。
- 文案与旧回归：`src/02_ui.html` 快速匹配静态文案改「15 种模式 · 52 张地图」；同步 20 个旧回归测试文件的 51/39/62 计数与「51 张地图」文案为 52/40/63。
- 测试：新增 `tests/regression/t233_batch192.mjs` 24/0（源码元数据/文案/52 键、地图池与模式池、平台/铁梯/12 片栅栏、连通性门禁、建筑/门洞/车库/栅栏碰撞、广告牌与警示牌贴图、分层寻路 + 铁梯攀爬实测、桌面与手机实机开局/截图无错误）；t233 24/0；相关回归 20/20 通过（t137 49/0、t139 43/0、t140 21/0、t145 28/0、t155 26/0、t204 35/0、t231 23/0、t232 17/0 等）；t145（云港第 176 批分层数值）与 t155（第 177 批推荐地图池选模式）仅更新过期断言，未删功能。
## v94.97 / 第 191 批（2027-01-02）— 夜视仪白天关闭 + 敌方热能剪影（自动战斗白天不再泛绿 / 夜视·热成像显示敌人热源）
- 白天禁用夜视：`src/g4_game.js` `updateWeather` 中夜视仪改为仅在 `this._night`（黑夜天气 / 夜战 / 夜间地图）自动生效；晴朗 / 暴雨 / 暴雪 / 浓雾等白天天气即使自动战斗切到带夜视仪的枪械也不开启绿色夜视，热成像瞄具开镜逻辑不变。`src/g1_data.js` `OPTICS.nvg.desc` 同步为「仅黑夜/夜战自动开启（白天不启用）· 敌方热能橙红高亮」。
- 敌方热能剪影：新增 `G.heatSilhouetteTex()` 64×128 人体热源剪影纹理（缓存复用）；`Game._ensureHeatPool()` 创建共享 `SpriteMaterial`（品红标记色 `0xff00ff`、透明、`depthTest:true`、`depthWrite:false`、`fog:false`、`toneMapped:false`、`renderOrder=7`），精灵池 PC 24 / 手机 16；`updateEnemyHeat(dt)` 仅在 `state==='battle'`、玩家存活且非载具、`_visionTarget>0` 且 `_visionK>=0.99` 时显示，只选 `isEnemy` 且非载具乘员的存活人机，距离 96m（手机 64m）、背后剔除；精灵朝相机方向前移 0.42m 确保位于角色体表之前且不越过实体掩体深度（角色碰撞半径约 0.46m）。
- 姿态/遮挡：站立 0.92×1.92 / 半蹲 0.96×1.30 / 匍匐 1.50×0.72 / 游泳 0.64×0.58（头部贴水面）；实体掩体通过深度测试遮挡，烟雾/粒子不写深度仍可透出。
- 后处理：`fxMat` 片段着色器新增 `heatM = smoothstep(0.08,0.52,min(outc.r,outc.b)-outc.g)`，夜视绿色底叠加橙红→琥珀 `nhot`（线性色 `(1.0,0.10,0.005)→(1.0,0.36,0.06)`，经 sRGB 输出为橙色），热成像叠加 `thot`；`updateWeather` 每帧调用 `updateEnemyHeat(dt)`。
- 清理：`applyWeather` 隐藏热能组并清零 `_heatShown`；`Game._clearHeatFx()` 移除 group、`dispose` 共享材质并置空池；`cleanupBattle` 调用 `_clearHeatFx()`；`_heatShown` 参与状态复位。
- 测试：新增 `tests/regression/t232_batch191.mjs` 17/0（源码断言 6 项 + 白天四天气自动战斗夜视关闭 + 夜间夜视开启 + 3 敌热能剪影/友军不标/池 24/材质贴图/姿态缩放/0.42m 偏移 + 背后/140m/尸体/载具剔除 + 阵亡隐藏 + 热成像开镜显示 + 实机截图 `t232_night_nvg_heat_pc.png` + cleanup/手机池 16/纹理缓存）；同步更新 `tests/regression/t196_batch151.mjs` 夜视仪用例改为夜间天气验证（20/0）；相关回归 t231 23/0、t137 49/0、t204 35/0、t212 13/0、t161 23/0 全部通过。
## v94.96 / 第 190 批（2027-01-02）— 人物游泳系统（玩家与人机：深水自动收枪漂浮 / 蛙泳划水 / 水面反馈）
- 公共判定：`src/g2_world.js` 新增 `G.SWIM_DEPTH = 0.78`、`G.SWIM_FLOAT_Y = 0.88`、`G.canSwimAt(map,x,z,y)`、`G.swimFloatY(map,x,z)`（`max(groundY, waterY-0.88)`，漂浮不低于河床）；原第 187 批 `waterDepthAt` / `wadingSpeedMul` 公式保留，浅水（0.12~0.78m）继续涉水行走。
- 玩家游泳：`src/g4_game.js` `updatePlayer` 在涉水判定后若水深 > `SWIM_DEPTH` 自动置 `p.swimming=true`：强制站姿、取消滑铲/翻越、移速 `min(spd×0.684, 3.6)`（约 3.35m/s，保留减速类修正）；收枪清空 `fireHeld/adsHeld/smartADS/smartFire`，禁跳跃/翻越/蹲趴/开镜/开火（`playerShoot`/`playerMelee`/`throwGrenade`/`startMedInject`/`startSlide`/`setStance` 全部拦截）；浮力平滑浮到水面并带轻微起伏，入水触发 `G.waterSplash` 大水花与首次提示，游动周期性生成水面涟漪/水花与 `sfx('swim')` 划水声。
- 人机游泳：`src/g3_actors.js` `updateBot` 深水自动游泳（强制站姿、禁姿态决策/小跳/滑铲/翻越、移速 `min(spd×0.753, 3.25)`，约 2.6~3.2m/s），同样浮力 + 起伏 + 53m 内涟漪/26m 内空间划水声；仍可单手还击但散布额外 ×1.18；人机实际可游过河心（回归测试位移 >1.2m/1.2s）。
- 姿态与镜头：`Actor.updateStanceVis` 增加 `_swimVis` 权重（6/s）与 eyeH 降低 0.50m（玩家 1.56→1.06、人机 1.46→0.96）；`animate` 第三人称前倾 1.12rad、身体上浮 0.84m、双臂对称蛙泳划水 + 双腿交替打水 + 枪收身侧；`G.updateOperatorLimbs` 增加 `swim` 膝/肘联动；第一人称相机随划水起伏且始终高于水面 0.14m、枪模下压并在权重 >0.55 时隐藏；第三人称机位压低 0.22m 且不低于水面 0.36m。
- 音效/清理：`src/g1_data.js` 新增 `swim` WebAudio 合成 case（拨水带通 + 低频 + 水珠）与 180ms 节流；`respawnAt` 清空游泳状态、`enterVehicle`/`exitVehicle` 清空游泳并恢复站高（1.46/1.56）。
- 测试：新增 `tests/regression/t231_batch190.mjs` 23/0（8 项源码断言 + 公共判定/玩家深水游泳与第一人称镜头/守卫/浅水涉水保留/上岸恢复/高空跳水入水/第三人称姿态机位/复活清零/人机游泳与移动/音效节流/实机截图 `t231_riverbend_swim_pc.png`）；同步更新 `t228_batch187.mjs` 的河心涉水移动回归改为西侧浅滩（水深约 0.5~0.7m）验证涉水，河心改为由 t231 验证自动游泳；回归结果见 HANDOFF / RELEASES。
## v94.95 / 第 189 批（2027-01-02）— 建筑破坏碎片 + 载具爆炸碎片（72 槽对象池 / 短时演出后淡出回收）
- 碎片对象池：`src/g3_actors.js` FX 新增 `debris` 72 槽池（单个 `InstancedMesh(BoxGeometry(1,1,1))` + `instanceColor` 逐块配色，单 draw call、`frustumCulled=false`）；PC 同屏上限 72 / 手机 40，手机生成数量减半；超出上限按 `seq` 回收最早碎片；`FX.debrisBurst(x,y,z,count,opts)` 支持建筑 `boxW/boxD/boxH` 外墙/屋顶矩形分布与队色/材质采样配色；`FX.reset` 清空全部并归零矩阵。
- 物理与生命周期：重力（入水 6.5 / 陆地 17.5）、旋转、落地弹跳衰减、落地扬尘 `FX.burst`、入水涟漪 `FX.ripple`；建筑碎片 `restMode=true` 落地后开始停留计时 6~10s，载具碎片从生成计时 3~5s（手机 2~3s），到期 smoothstep 缩小淡出后回收；纯视觉不生成碰撞体、不改寻路/AI、不写存档。
- 接入：`src/g4_vehicles.js` `destroyDestructible` 建筑生成 24 块墙块（0.55~1.25m，含大板）+ 4 块断墙底座残骸（1.4~2.3m，8~10s），树木 14 块木/叶碎片（6~9s），颜色采样自建筑材质并兜底类别配色；`destroyVehicle` 生成 22 块金属/队色碎片 + 4 块大件残骸（PC 3~5s / 手机 2~3s，数量减半）；保留原有爆炸/烟雾/音效/殉爆/计分/驾驶员处理。
- 测试：新增 `tests/regression/t230_batch189.mjs` 22/0（源码断言 + 运行时池/建筑/载具/手机上限回收/切图清空/水面碎片/无碰撞无存档/截图 `t230_armorfield_debris_pc.png`）；回归 t227 17/0、t228 18/0、t229 15/0、t212 13/0 通过。
## v94.94 / 第 188 批（2027-01-02）— 雷暴真实感升级：7 类雷声 + 长滚尾 + 分叉闪电 + 云层强闪
- 雷声合成升级：`src/g1_data.js` 新增 `thNoise`/`thSwell`/`thCrack`/`thBoom`/`thunderSynth` 辅助；雷声噪声源 `src.loop = true` + 随机起始偏移（不再被 0.6s 噪声缓冲截断），新增多段涌动包络 `thSwell` 与随机撕裂炸裂簇 `thCrack`，`thBoom` 正弦 sub-boom + 三角二次谐波（手机小扬声器可听见）；每层随机频率/时长/音量/声像漂移，每次雷声都不同；总峰值缩放 0.52 防削波。
- 7 类雷声：原 4 类 `thunderNear`/`thunderMid`/`thunderFar`/`thunderRoll` 重构，新增 `thunderSharp`（撕裂型近雷）、`thunderDouble`（约 0.55–0.85s 后第二记滚雷+二次闪电）、`thunderDeep`（深渊长滚雷约 5.6–6.8s）；`_spawnThunder` 按权重随机 7 类（near 20% / sharp 11% / mid 20% / far 18% / roll 10% / double 8% / deep 13%），延迟 0.28–4.2s 随类别变化；自动间隔 8–22s 有 35% 延长至最高 25s，双响雷后额外 +2.2s。
- 左右声像：`sfx` 支持 `opt.panTo`/`panDur` 线性漂移；`_thunderPanFor(ang)` 按相机右向量计算相机相对方位（±0.65），滚雷/深渊/双响雷带 0.18–0.38 的声像漂移；`_spawnThunder` 队列记录 `panTo/panDur/lite`。
- 闪电表现：`#lightningFlash` 内新增 SVG 四条折线（8.5px 光晕 + 3.0px 主闪电 + 1.7/1.35px 两条分叉，`_drawLightningBolt` 每次重新生成 12 段主折线），PC 加 drop-shadow 辉光；双响雷 `_lightningPulse2` 触发 0.24s 二次短闪并重画折线；夜间闪电落点上方冷蓝云层径向强闪（0.88，白天 0.72），场景灯光额外 ×1.45；手机端 `lite` 精简声层、`normal` 混合避免全屏混合开销、闪电亮度 0.52 / 折线 0.55。
- 测试：新增 `tests/regression/t229_batch188.mjs` 15/0（含 120 次间隔与 7 类覆盖采样、真实 AudioContext 7 类调度）；回归 t228 18/0、t227 17/0、t204 35/0、t208 6/0、t196 20/0、t161 23/0、t211 8/0、t213 12/0。
## v94.93 / 第 187 批（2027-01-02）— 真实感增强：雷暴真实雷声 + 涉水系统 + 材质脚步 + 抛壳硝烟 + 载具悬挂下洗 + 夜间灯光月光
- 雷暴与真实雷声：`src/g1_data.js` 新增 `thunderNear` / `thunderMid` / `thunderFar` / `thunderRoll` 4 类程序合成雷声（高频炸裂 + 低频 boom + 多段滚尾）并支持 `opt.pan` 声像；`src/g4_game.js` 暴雨时 `_spawnThunder` / `triggerThunder` / `_updateThunder` 按 3.2–6.5s 首雷、8–22s 随机间隔触发，闪电双闪 + `#lightningFlash` 全屏叠加并短暂提亮场景灯光，按 0.35–4s 距离延迟带方位播放对应雷声；暴雨时生成地面雨点水花与河面雨圈（触屏省电跳过）；`WEATHER_MAP.rain.hint` 改「视野受阻 · 雷暴闪电」。
- 涉水系统：`src/g2_world.js` 新增 `G.waterDepthAt` / `G.wadingSpeedMul`（河心约 1.03m → 移速约 0.57×）/ `G.surfaceTypeAt` / `G.footstepSound` / `G.playFootstep`；玩家与人机进入河水按水深减速、禁冲刺/滑铲（人机禁奔跑）、散布惩罚与涉水水花；`riverbend` 桥面按 `map.platforms` 矩形判定木/石材质。
- 材质音效与动作：`src/g1_data.js` 新增 `stepGrass/stepDirt/stepStone/stepWood/stepSand/stepSnow/stepMetal/stepWater/shell` 9 个 case；玩家脚步按地表材质播不同音色并伴微尘/涟漪，人机 26m 内脚步带空间定位；玩家高落差落地加镜头下沉缓冲（`landT`）与扬尘/水花。
- 枪械细节：`src/g3_actors.js` FX 新增 28 发 `InstancedMesh` 弹壳池（单 draw call、重力弹跳、首弹落地 `shell` 空间音、1.6s 回收）与 `FX.casing`；玩家与人机开火增加抛壳、枪口灰色硝烟粒子与曳光间隔（玩家每 3 发、人机每 4 发，霰弹/狙击/火箭全曳光）。
- 载具真实感：`src/g4_vehicles.js` 地面载具在可见河道水深 >0.12m 时限速至 0.40×、车身沿河床下沉、轮后水花 + 船首水雾 + `splash` 空间音、涉水不扬尘；按四轮 `G.groundY` 高差平滑 pitch/roll 悬挂倾斜（±0.16/±0.14）与随速颠簸；直升机低空 <9m 水面旋翼下洗涟漪/水雾、陆地环形尘土。
- 夜间氛围：`src/g4_game.js` 新增 `_updateNightLights(dt)`，仅黑夜战斗最多 2 盏 SpotLight（徒步枪灯 `_gunLight` / 乘车前大灯 `_vehLight`），晴天隐藏；`src/g2_world.js` 河水 GLSL 夜间月光反射带 `specK = mix(1.0-uNight*0.72, 1.68, uNight)` + `pow(sd,11.0)*0.085*uNight`。
- 测试：新增 `tests/regression/t228_batch187.mjs` 18/0；回归 t227 17/0、t204 35/0、t196 20/0、t161 23/0 等通过。
## v94.92 / 第 186 批（2027-01-02）— 溪谷山镇真实动态河水 + 弹道入水水花
- 河面：`src/g2_world.js` 溪谷山镇河水从单层透明平面升级为 `ShaderMaterial`（`riverbendWaterDepth` 深度图、5 组解析波法线 + 噪声微法线、顺流泡沫、深度浅滩/深水色、菲涅尔天空反射、太阳高光、岸线泡沫、6 处桥墩环浪；`WATER_LITE` 低画质/触屏减负；旧 16 条静态水纹片移除；`G.waterVisibleAt` / `G.rayWater`；`map.waterMat` 导出；`disposeMapGroup` 回收 uniform 深度贴图）。
- 水花：`src/g3_actors.js` FX 新增涟漪池（14 Ring）与水柱池（6 圆筒）、`FX.burst` 支持 `opts.floor`、`G.waterSplash`（白蓝水花粒子 + 分层涟漪 + 大水柱/水雾 + splash/splashBig 音效 + 72m 剔除 + 低画质减粒子）；人机子弹水面截停溅水花。
- 接入：`src/g4_game.js` 玩家子弹、投掷物落水漂浮（`inWater`，取消河道上方 0.12 硬地面托底）、水面上引信起爆水柱、火系投掷物落水熄灭、`explodeAt` 水面水柱闪光、火箭弹水面爆炸、`_updateWaterMat` 每帧同步时间/太阳/天气/夜战；`src/g4_vehicles.js` 载具机炮/炮弹/火箭弹/地狱火水面截停；`src/g1_data.js` `splash`/`splashBig` 音效与 70ms 节流。
- 测试：新增 `tests/regression/t227_batch186.mjs` 17/0；更新 `t204` 河面断言 35/0；回归 t208 6/0、t211 8/0、t213 12/0、t217 10/0、t218 14/0、t222 3/0、t223 6/0、t226 20/0。
