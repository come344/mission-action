# 更新日志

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
