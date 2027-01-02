# 更新日志

## v94.92 / 第 186 批（2027-01-02）— 溪谷山镇真实动态河水 + 弹道入水水花
- 河面：`src/g2_world.js` 溪谷山镇河水从单层透明平面升级为 `ShaderMaterial`（`riverbendWaterDepth` 深度图、5 组解析波法线 + 噪声微法线、顺流泡沫、深度浅滩/深水色、菲涅尔天空反射、太阳高光、岸线泡沫、6 处桥墩环浪；`WATER_LITE` 低画质/触屏减负；旧 16 条静态水纹片移除；`G.waterVisibleAt` / `G.rayWater`；`map.waterMat` 导出；`disposeMapGroup` 回收 uniform 深度贴图）。
- 水花：`src/g3_actors.js` FX 新增涟漪池（14 Ring）与水柱池（6 圆筒）、`FX.burst` 支持 `opts.floor`、`G.waterSplash`（白蓝水花粒子 + 分层涟漪 + 大水柱/水雾 + splash/splashBig 音效 + 72m 剔除 + 低画质减粒子）；人机子弹水面截停溅水花。
- 接入：`src/g4_game.js` 玩家子弹、投掷物落水漂浮（`inWater`，取消河道上方 0.12 硬地面托底）、水面上引信起爆水柱、火系投掷物落水熄灭、`explodeAt` 水面水柱闪光、火箭弹水面爆炸、`_updateWaterMat` 每帧同步时间/太阳/天气/夜战；`src/g4_vehicles.js` 载具机炮/炮弹/火箭弹/地狱火水面截停；`src/g1_data.js` `splash`/`splashBig` 音效与 70ms 节流。
- 测试：新增 `tests/regression/t227_batch186.mjs` 17/0；更新 `t204` 河面断言 35/0；回归 t208 6/0、t211 8/0、t213 12/0、t217 10/0、t218 14/0、t222 3/0、t223 6/0、t226 20/0。
