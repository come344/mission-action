// 第 186 批（v94.92）验收：溪谷山镇真实动态河水 + 子弹/投掷物/载具/爆炸水花
// 覆盖：河面 ShaderMaterial 深度渐变/流动法线/菲涅尔/日光/桥墩泡沫/雨夜适配/WATER_LITE 低画质、
//      waterVisibleAt / rayWater 判定、玩家子弹/人机子弹/投掷物漂浮/爆炸水柱/火系熄灭/载具机炮与炮弹/火箭弹、
//      splash / splashBig 音效与节流、disposeMapGroup 释放深度贴图、非水域地图不启用。
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
const __HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__HERE, '../..');
const FILE = path.join(ROOT, '使命行动.html');
const DIR = path.join(ROOT, 'tests', 'screenshots') + path.sep;
const url = pathToFileURL(FILE).href;
const HTML = fs.readFileSync(FILE, 'utf8');
const J = s => JSON.parse(s);
let pass = 0, fail = 0; const fails = [];
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info === undefined ? null : info).slice(0, 1600))); if (ok) pass++; else { fail++; fails.push(n); } };

chk('源码：河面深度图 riverbendWaterDepth（R=depth/1.05、flipY=false、LinearFilter、NoColorSpace、__owned）+ ShaderMaterial riverWaterMat（uTime/uMapSize/uDepthTex/uSunDir/uSunCol/uSkyTop/uSkyHorizon/uSkyLow/uNight/uRain）',
  /riverbendWaterDepth/.test(HTML) && /riverbendWaterDepth[\s\S]{0,160}flipY = false/.test(HTML) && /_wDepthTex\.colorSpace = THREE\.NoColorSpace/.test(HTML) && /_wDepthTex\.__owned = true/.test(HTML)
  && /name: 'riverWaterMat', transparent: true, depthWrite: false/.test(HTML)
  && ['uTime','uMapSize','uDepthTex','uSunDir','uSunCol','uSkyTop','uSkyHorizon','uSkyLow','uNight','uRain'].every(k => new RegExp('u' + k.slice(1) + ':\\s*\\{').test(HTML)));
chk('源码：GLSL 真实感水面（WATER_LITE 低画质/触屏减波 + 5 组解析波法线 + 噪声微法线 + 顺流泡沫 + 深度浅滩/深水色 + 菲涅尔天空反射 + 太阳高光 + 岸线泡沫 + 6 处桥墩环浪）；旧 16 条静态水纹片移除',
  /WATER_LITE/.test(HTML) && /_PIX_TOUCH \|\| _qT === 'low'/.test(HTML) && /fresnel|Fresnel/.test(HTML) && /bridgeFoam|pier|pierFoam/i.test(HTML)
  && /shore|shoreFoam/i.test(HTML) && /uDepthTex/.test(HTML) && /uSunCol/.test(HTML) && /uSkyHorizon/.test(HTML)
  && /G\.waterVisibleAt = function/.test(HTML) && /G\.rayWater = function/.test(HTML) && /map\.waterMat/.test(HTML));
chk('源码：FX 涟漪池（ripples 14 个 Ring）/ 水柱池（columns 6 个圆筒）+ G.waterSplash（白蓝水花粒子 floor=水面 + 分层涟漪 + 大水柱/水雾 + splash/splashBig 音效 + 72m 剔除 + 低画质减粒子）；FX.burst 支持 opts.floor',
  /this\.ripples = \[\]/.test(HTML) && /this\.columns = \[\]/.test(HTML) && /for \(let i = 0; i < 14; i\+\+\)/.test(HTML) && /for \(let i = 0; i < 6; i\+\+\)/.test(HTML)
  && /G\.waterSplash = function/.test(HTML) && /FX\.ripple\(/.test(HTML) && /FX\.column\(/.test(HTML) && /splashBig' : 'splash'/.test(HTML) && /opts\.floor != null \? opts\.floor : 0\.04/.test(HTML));
chk('源码：全部弹道接入水面 —— 玩家子弹（playerShoot waterHit）、人机子弹、投掷物（inWater 漂浮/水面引信）、火系落水熄灭、explodeAt 水面水柱、updateRockets、载具 updateVehShots（racer/shell/rocket/hellfire）；splash/splashBig 音效与 70ms 节流',
  /第 186 批：子弹打到河面/.test(HTML) && /第 186 批：投掷物落水/.test(HTML) && /火系投掷物落入水中已熄灭/.test(HTML) && /第 186 批：爆炸落点在河面/.test(HTML)
  && /第 186 批：火箭弹\/榴弹打到河面/.test(HTML) && /第 186 批：载具机炮\/炮弹\/火箭弹打到河面/.test(HTML)
  && /case 'splash':/.test(HTML) && /case 'splashBig':/.test(HTML) && /name === 'splash' \|\| name === 'splashBig'\) _cd = 70/.test(HTML)
  && /_updateWaterMat\(\)/.test(HTML) && /this\._updateWaterMat\(\);/.test(HTML));

const b = await launch({ width: 1280, height: 720 });
const ev = b.ev, wait = b.wait;
try {
  await b.nav(url);
  for (let i = 0; i < 300; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
  chk('启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

  // A. 水面材质 / 河道判定 / 射线 / 低画质开关
  const d = J(await ev(`JSON.stringify((()=>{
    const g = G.Game, o = {};
    g.startBattle({ mode: 'tdm', mapId: 'riverbend', diff: 1, ranked: false, training: false, weather: 'clear' });
    g.paused = true; g.subState = 'playing'; g.countdown = 0; g.playerLocked = false; g.frozenAI = true;
    const map = g.map, wm = map.waterMat;
    o.mapWaterY = map.waterY;
    o.isShader = !!(wm && wm.isShaderMaterial);
    o.name = wm && wm.name;
    o.transparent = !!(wm && wm.transparent); o.depthWrite = !!(wm && wm.depthWrite);
    o.u = !!(wm && wm.uniforms && wm.uniforms.uTime && wm.uniforms.uDepthTex && wm.uniforms.uSunDir && wm.uniforms.uSkyTop && wm.uniforms.uSkyHorizon && wm.uniforms.uSkyLow && wm.uniforms.uSunCol && wm.uniforms.uNight && wm.uniforms.uRain && wm.uniforms.uMapSize);
    o.depthTex = !!(wm && wm.uniforms.uDepthTex.value); o.texW = wm && wm.uniforms.uDepthTex.value && wm.uniforms.uDepthTex.value.image ? wm.uniforms.uDepthTex.value.image.width : 0;
    o.texOwned = !!(wm && wm.uniforms.uDepthTex.value && wm.uniforms.uDepthTex.value.__owned);
    o.mapSize = wm && wm.uniforms.uMapSize.value; o.mapRealSize = map.size;
    let wMesh = null; map.group.traverse(x => { if (x.isMesh && x.name === 'riverWater') wMesh = x; });
    o.meshMatIsWater = !!(wMesh && wMesh.material === wm); o.noMerge = !!(wMesh && wMesh.userData.noMerge); o.wy = wMesh ? wMesh.position.y : null; o.renderOrder = wMesh ? wMesh.renderOrder : -1;
    // 河面 vs 河岸
    o.cx = +map.terrainInfo.riverCx(8).toFixed(2);
    o.visCenter = G.waterVisibleAt(map, map.terrainInfo.riverCx(8), 8);
    o.visBank = G.waterVisibleAt(map, 30, 8);
    o.visBridgeBank = G.waterVisibleAt(map, -30, -4);
    // rayWater：从上方垂直向下
    const wh = G.rayWater(map, { x: map.terrainInfo.riverCx(8), y: 6, z: 8 }, { x: 0, y: -1, z: 0 }, 20);
    o.rayHit = wh ? { y: +wh.y.toFixed(2), t: +wh.t.toFixed(2) } : null;
    const whBank = G.rayWater(map, { x: 30, y: 6, z: 8 }, { x: 0, y: -1, z: 0 }, 20);
    o.rayBank = whBank ? 1 : 0;
    // 斜射水面（玩家子弹方向）
    const dir = { x: -0.3, y: -0.75, z: -0.58 }; const dl = Math.hypot(dir.x,dir.y,dir.z); dir.x/=dl; dir.y/=dl; dir.z/=dl;
    const ws = G.rayWater(map, { x: 13, y: 0.6, z: 9.5 }, dir, 30);
    o.raySlant = ws ? { y: +ws.y.toFixed(2), inRiver: G.waterVisibleAt(map, ws.x, ws.z) } : null;
    // 非水域地图
    const cm = G.buildMap('campus');
    o.campusWaterMat = cm.waterMat ? 1 : 0; o.campusWaterY = cm.waterY == null ? 'null' : cm.waterY;
    o.campusRay = G.rayWater(cm, { x: 0, y: 5, z: 0 }, { x: 0, y: -1, z: 0 }, 20) ? 1 : 0;
    G.disposeMapGroup(cm.group);
    // 低画质 WATER_LITE
    const q0 = G.S.settings.quality; G.S.settings.quality = 'low';
    const lm = G.buildMap('riverbend');
    o.lowLite = !!(lm.waterMat && lm.waterMat.defines && lm.waterMat.defines.WATER_LITE === 1);
    o.lowTexW = lm.waterMat && lm.waterMat.uniforms.uDepthTex.value ? lm.waterMat.uniforms.uDepthTex.value.image.width : 0;
    G.disposeMapGroup(lm.group); G.S.settings.quality = q0;
    // 释放深度贴图：dispose 事件
    const m2 = G.buildMap('riverbend');
    const tex = m2.waterMat.uniforms.uDepthTex.value; let disp = 0;
    try { tex.addEventListener('dispose', () => { disp++; }); } catch (e) {}
    G.disposeMapGroup(m2.group);
    o.disp = disp;
    return o;
  })())`));
  chk('运行时：溪谷山镇河面为 ShaderMaterial riverWaterMat（透明 / 不写深度 / renderOrder 2 / noMerge），深度图 128²（PC 中画质）、__owned，uMapSize=世界边长 92',
    d.mapWaterY === -0.72 && d.isShader && d.name === 'riverWaterMat' && d.transparent && !d.depthWrite && d.u && d.depthTex && d.texW === 128 && d.texOwned && d.mapRealSize === 92 && d.mapSize === 92 && d.meshMatIsWater && d.noMerge && d.wy === -0.72 && d.renderOrder === 2, d);
  chk('运行时：waterVisibleAt 河道中心 true / 河岸 false；rayWater 垂直与斜向均命中河面 y=-0.72 且落点在河道内；河岸不命中；campus 等非水域地图无水材质 / 无水判定',
    d.visCenter === true && d.visBank === false && d.visBridgeBank === false && d.rayHit && d.rayHit.y === -0.72 && Math.abs(d.rayHit.t - 6.72) < 0.02 && d.rayBank === 0
    && d.raySlant && d.raySlant.y === -0.72 && d.raySlant.inRiver && d.campusWaterMat === 0 && d.campusWaterY === 'null' && d.campusRay === 0, d);
  chk('运行时：低画质地图开启 WATER_LITE 且深度图降为 96²；disposeMapGroup 触发深度贴图 dispose（不泄漏显存）',
    d.lowLite === true && d.lowTexW === 96 && d.disp >= 1, d);

  // B. 玩家子弹 / 投掷物 / 爆炸 / 火系 / 载具 / 火箭 / 天气 uniform
  const r = J(await ev(`JSON.stringify((()=>{
    const g = G.Game, o = {};
    g.startBattle({ mode: 'tdm', mapId: 'riverbend', diff: 1, ranked: false, training: false, weather: 'clear' });
    g.paused = true; g.subState = 'playing'; g.countdown = 0; g.playerLocked = false; g.frozenAI = true;
    const p = g.player, map = g.map, wy = map.waterY, cx = map.terrainInfo.riverCx(8);
    // 清空其他单位，避免射线被挡
    g.actors = [p]; g.vehicles = []; g.projectiles = []; g.vehShots = []; if (g.rockets) g.rockets = []; if (g.fxZones) g.fxZones = [];
    FX.reset();
    // 1) 玩家子弹朝河面：pitch 向下 1.1 rad
    G.S.settings.thirdPerson = false;
    p.pos.set(cx, wy + 3, 8); p.yaw = 0; p.pitch = -1.1; p.kick = 0; p.kickYaw = 0; p.stance = 'stand';
    p.curSpreadDeg = () => 0;
    const wdef = p.wdef; p.wdef = Object.assign({}, wdef, { dmg: 30, rpm: 600, auto: true, pellets: 0 }); p.wdef.pellets = 0;
    const rip0 = FX.ripples.filter(x => x.active).length;
    const pr0 = FX.parts.filter(x => x.life > 0).length;
    g.playerShoot();
    o.shotRipples = FX.ripples.filter(x => x.active).length - rip0;
    const afterPr = FX.parts.filter(x => x.life > 0).length;
    o.shotParticles = afterPr - pr0;
    p.wdef = wdef;
    // 移到安全位置
    p.pos.set(38, 0.2, 38);
    // 2) 投掷物落水：漂浮 + 溅水花
    FX.reset();
    g.spawnProjectile('he', true, p, null);
    const pr = g.projectiles[g.projectiles.length - 1];
    pr.pos.set(cx, wy + 0.45, 8); pr.vel.set(0, -1.2, 0); pr.t = 0;
    const ripA = FX.ripples.filter(x => x.active).length;
    g.updateProjectiles(0.2);
    o.nadeFloat = pr.inWater === true && Math.abs(pr.pos.y - (wy + 0.035)) < 0.02 && Math.abs(pr.vel.y) < 0.001 && Math.abs(pr.vel.x) < 0.01;
    o.nadeRipples = FX.ripples.filter(x => x.active).length - ripA;
    const prY = pr.pos.y;
    g.updateProjectiles(0.1);
    o.nadeStays = pr.inWater === true && Math.abs(pr.pos.y - prY) < 0.002;
    // 3) 水面上引信爆炸：explodeAt 水面水柱 + 白蓝闪光（不生成灰色烟团）
    FX.reset();
    pr.pos.set(cx, wy + 0.035, 8); pr.t = pr.fuse + 1;
    const colA = FX.columns.filter(x => x.active).length;
    g.updateProjectiles(0.02);
    o.nadeBoom = g.projectiles.length === 0 && (FX.columns.filter(x => x.active).length - colA) >= 1;
    // 4) 火系投掷物落水熄灭：不生成火焰区
    FX.reset(); if (g.fxZones) g.fxZones = [];
    g.spawnProjectile('napalm', true, p, null);
    const prF = g.projectiles[g.projectiles.length - 1];
    prF.pos.set(cx, wy + 0.035, 8); prF.vel.set(0, 0, 0); prF.inWater = true; prF.t = prF.fuse + 1;
    g.updateProjectiles(0.02);
    o.napalmZones = (g.fxZones || []).filter(z => z.kind === 'napalm' || z.kind === 'fire').length;
    o.napalmCleared = g.projectiles.length === 0 && o.napalmZones === 0 && FX.columns.filter(x => x.active).length >= 1;
    // 5) 载具机炮（racer）与炮弹（shell）打到河面
    FX.reset(); g.vehShots = [];
    const fakeV = { def: { projSpeed: 120, radius: 1 }, team: 0 };
    g.spawnVehShot(fakeV, 'racer', new THREE.Vector3(cx, 0.0, 8), new THREE.Vector3(0, -1, 0.0001).normalize(), 12, 0, p, { speed: 60, life: 2 });
    g.updateVehShots(0.05);
    o.racerGone = g.vehShots.length === 0; o.racerRipples = FX.ripples.filter(x => x.active).length;
    FX.reset(); g.vehShots = [];
    g.spawnVehShot(fakeV, 'shell', new THREE.Vector3(cx, 0.0, 8), new THREE.Vector3(0, -1, 0.0001).normalize(), 80, 5, p, { speed: 60, life: 2 });
    g.updateVehShots(0.05);
    o.shellGone = g.vehShots.length === 0; o.shellCols = FX.columns.filter(x => x.active).length;
    // 6) 火箭弹打到河面
    FX.reset(); if (g.rockets) g.rockets = [];
    g.spawnRocket(p, new THREE.Vector3(cx, 0.0, 8), new THREE.Vector3(0, -1, 0.0001).normalize(), { id: 'rpg', rarity: 'common' });
    g.updateRockets(0.06);
    o.rocketGone = (g.rockets || []).length === 0; o.rocketCols = FX.columns.filter(x => x.active).length;
    // 7) 天气 / 夜战 uniform 同步
    const u = map.waterMat.uniforms;
    g.weatherId = 'clear'; g._night = false; g.time = 12.5; g._updateWaterMat();
    const clearTop = [u.uSkyTop.value.x, u.uSkyTop.value.y, u.uSkyTop.value.z];
    o.clearRain = u.uRain.value; o.clearNight = u.uNight.value; o.timeSync = Math.abs(u.uTime.value - 12.5) < 1e-6;
    g.weatherId = 'rain'; g._updateWaterMat();
    const rainTop = [u.uSkyTop.value.x, u.uSkyTop.value.y, u.uSkyTop.value.z];
    o.rainOn = u.uRain.value === 1;
    o.rainDiff = Math.abs(rainTop[0] - clearTop[0]) + Math.abs(rainTop[1] - clearTop[1]) + Math.abs(rainTop[2] - clearTop[2]) > 0.05;
    g.weatherId = 'night'; g._night = true; g._updateWaterMat();
    o.nightOn = u.uNight.value === 1;
    o.nightDim = u.uSkyTop.value.x < 0.25 && u.uSunCol.value.x < 0.9;
    g.weatherId = 'clear'; g._night = false; g._updateWaterMat();
    return o;
  })())`));
  chk('运行时：玩家子弹命中河面截停并溅起水花（FX 涟漪 + 水花粒子激活；不再落到河床）', r.shotRipples >= 1 && r.shotParticles >= 2, r);
  chk('运行时：投掷物落水后 inWater=true、漂浮在水面（y=waterY+0.035，垂直速度清零、水平迅速衰减，后续帧保持漂浮）+ 入水涟漪', r.nadeFloat && r.nadeRipples >= 1 && r.nadeStays, r);
  chk('运行时：投掷物水面引信起爆 → explodeAt 生成水柱（columns 激活）+ 移除投掷物；火系（napalm）落水直接熄灭不生成火焰区且同样溅水柱', r.nadeBoom && r.napalmCleared && r.napalmZones === 0, r);
  chk('运行时：载具机炮（racer）水面截停溅水花并回收弹体；载具炮弹（shell）水面爆炸生成水柱并回收；玩家火箭弹（updateRockets）打到河面炸开水柱并回收', r.racerGone && r.racerRipples >= 1 && r.shellGone && r.shellCols >= 1 && r.rocketGone && r.rocketCols >= 1, r);
  chk('运行时：_updateWaterMat 同步 uTime；晴天 rain=0/night=0，雨天 rain=1 且天空色切换，夜战 night=1 且天空/太阳压暗', r.timeSync && r.clearRain === 0 && r.clearNight === 0 && r.rainOn && r.rainDiff && r.nightOn && r.nightDim, r);

  // C. 截图：河面观感（晴 / 雨天 / 夜战 + 水花）
  await ev(`(()=>{ const g = G.Game; g.startBattle({ mode: 'tdm', mapId: 'riverbend', diff: 1, ranked: false, training: false, weather: 'clear' });
    g.paused = false; g.subState = 'playing'; g.countdown = 0; g.playerLocked = false; g.frozenAI = true;
    g.player.pos.set(-4, 0.2, 6); g.player.yaw = -1.25; g.player.pitch = -0.16; g.time = 5; window.__t227live = 0; })()`);
  await wait(900);
  const liveOk = await ev(`(()=>{ const g = G.Game; window.__t227live = (g.map && g.map.waterMat && g.map.waterMat.uniforms.uTime.value > 5) ? 1 : 0; return 1; })()`);
  chk('实机循环：河图开战后未暂停运行 0.9s，_updateWaterMat 每帧同步 uTime 且无脚本错误', liveOk === 1 && b.errors.length === 0 && await ev('window.__t227live') === 1, b.errors.slice(0, 3));
  await ev(`(()=>{ const g = G.Game;
    g.paused = true; g.subState = 'playing'; g.countdown = 0; g.playerLocked = false; g.frozenAI = true;
    const ui = document.getElementById('ui'); if (ui) ui.style.display = 'none';
    const chat = document.getElementById('chatBar'); if (chat) chat.style.display = 'none';
    document.querySelectorAll('.toast').forEach(e => e.style.display = 'none');
    g.time = 8; g._night = false; g.weatherId = 'clear'; g._updateWaterMat();
    const cam = new THREE.PerspectiveCamera(52, innerWidth / innerHeight, 0.1, 400);
    cam.position.set(-3, 10.5, 28); cam.lookAt(10.5, -0.6, -3);
    const map = g.map, wy = map.waterY, cx = map.terrainInfo.riverCx(2);
    G.waterSplash(g, cx, wy, 2, 1.7, { kind: 'blast', blast: true }); G.waterSplash(g, cx + 1.4, wy, -6, 0.7, { kind: 'bullet' });
    FX.update(0.1);
    g.renderer.setRenderTarget(null); g.renderer.render(g.scene, cam);
    window.__t227cam = cam; return 1; })()`);
  await wait(400);
  await b.shot(DIR + 't227_riverbend_water_clear_pc.png');
  chk('截图：溪谷山镇河面（PC 1280×720）已输出', fs.existsSync(DIR + 't227_riverbend_water_clear_pc.png'));
  await ev(`(()=>{ const g = G.Game; g.weatherId = 'rain'; g._night = false; g._updateWaterMat(); g.renderer.setRenderTarget(null); g.renderer.render(g.scene, window.__t227cam); return 1; })()`);
  await wait(300);
  await b.shot(DIR + 't227_riverbend_water_rain_pc.png');
  await ev(`(()=>{ const g = G.Game; g.weatherId = 'night'; g._night = true; g._updateWaterMat(); g.renderer.setRenderTarget(null); g.renderer.render(g.scene, window.__t227cam); return 1; })()`);
  await wait(300);
  await b.shot(DIR + 't227_riverbend_water_night_pc.png');
  chk('截图：雨天 / 夜战河面已输出', fs.existsSync(DIR + 't227_riverbend_water_rain_pc.png') && fs.existsSync(DIR + 't227_riverbend_water_night_pc.png'));
  chk('运行过程无脚本错误', b.errors.length === 0, b.errors.slice(0, 5));
} catch (e) {
  chk('测试执行未抛异常', false, String(e && e.stack || e));
}
try { await b.close(); } catch (e) {}
console.log('\n[t227] PASS ' + pass + ' / FAIL ' + fail + (fail ? (' :: ' + fails.join(' | ')) : ''));
process.exit(fail ? 1 : 0);
