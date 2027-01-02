// 第 187 批（v94.93）验收：全面真实感增强 —— 雷暴闪电/多段雷声、涉水系统、材质音效/材质脚步、抛壳/枪口硝烟/曳光间隔、
// 落地缓冲镜头、载具涉水减速/水花/悬挂倾斜、直升机下洗、夜间枪灯/车灯、雨点地面水花/河面雨圈、河面月光反射带。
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
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info === undefined ? null : info).slice(0, 1800))); if (ok) pass++; else { fail++; fails.push(n); } };

chk('源码：真实雷暴 —— rain 天气 hint 雷电、thunderNear/Mid/Far/Roll 4 类音效合成（低频/滚尾/延迟层次）+ 非空间 pan 声像 + _spawnThunder/triggerThunder/_updateThunder + #lightningFlash 双闪 + 场景灯光暂亮 + 8~22s 随机间隔 + 清天气复位',
  /hint: '视野受阻 · 雷暴闪电'/.test(HTML)
  && ['thunderNear','thunderMid','thunderFar','thunderRoll'].every(k => new RegExp("case '" + k + "':").test(HTML))
  && /if \(!_spatialReq && opt && typeof opt\.pan === 'number'/.test(HTML)
  && /_spawnThunder\(kind\)/.test(HTML) && /triggerThunder\(kind\)/.test(HTML) && /_updateThunder\(dt\)/.test(HTML)
  && /lightningFlash/.test(HTML) && /_lightningT = 0\.44/.test(HTML) && /_thunderNext = rnd\(8, 22\)/.test(HTML)
  && /this\._updateThunder\(Math\.max\(0, Math\.min\(0\.1, dt \|\| 0\)\)\)/.test(HTML) && /this\._clearWeatherFx\(\)/.test(HTML));
chk('源码：涉水系统 —— G.waterDepthAt / G.wadingSpeedMul 公共判定；玩家 _wading 减速/禁冲刺禁滑铲/散布惩罚；人机涉水减速/禁奔跑/散布增大；涉水脚步溅水；低血/深水移速 0.57 档',
  /G\.waterDepthAt = function/.test(HTML) && /G\.wadingSpeedMul = function/.test(HTML) && /clamp\(1 - d \* 0\.42, 0\.42, 0\.90\)/.test(HTML)
  && /第 187 批：涉水系统/.test(HTML) && /!p\._wading/.test(HTML) && /const _wadeK = \(this\._wading \? 1\.34 : 1\)/.test(HTML)
  && /第 187 批：人机涉水/.test(HTML) && /if \(this\._wading\) err \*= 1\.28/.test(HTML) && /G\.waterSplash\(game, p\.x, map\.waterY, p\.z/.test(HTML));
chk('源码：材质音效 —— surfaceTypeAt 覆盖 水/草/石/木/泥/沙/雪/金属 + stepGrass/Dirt/Stone/Wood/Sand/Snow/Metal/Water/shell 9 个新 case + 节流 45/55ms + 玩家/人机统一 G.playFootstep（空间化 + 草地扬尘/水面涟漪）',
  /G\.surfaceTypeAt = function/.test(HTML) && /G\.footstepSound = function/.test(HTML) && /G\.playFootstep = function/.test(HTML)
  && ['stepGrass','stepDirt','stepStone','stepWood','stepSand','stepSnow','stepMetal','stepWater','shell'].every(k => new RegExp("case '" + k + "':").test(HTML))
  && /name === 'step'\) _cd = 55/.test(HTML) && /name\.indexOf\('step'\) === 0\) _cd = 45/.test(HTML) && /name === 'shell'\) _cd = 55/.test(HTML)
  && /G\.playFootstep\(this, p, \{[^}]*splash/.test(HTML) && /G\.playFootstep\(g, this, \{ spatial: true/.test(HTML));
chk('源码：枪械细节 —— FX shell 对象池 28 发 InstancedMesh 单次绘制（重力/弹跳/碰撞音/shell 回收入池）+ FX.casing；玩家与人机开火抛壳 + 枪口硝烟粒子 + 曳光间隔（玩家每 3 发 / 人机每 4 发，霰弹狙击全曳光）+ 落地缓冲镜头下沉 0.11',
  /new THREE\.InstancedMesh\(sGeo, sMat, 28\)/.test(HTML) && /casing\(x, y, z, vx, vy, vz, floorY\)/.test(HTML) && /sfx\('shell', \{ spatial:/.test(HTML)
  && /_shotNo % 3 === 1/.test(HTML) && /this\._shotN % 4 === 1/.test(HTML) && /FX\.casing\(sx \+ _crx/.test(HTML) && /FX\.casing\(this\.pos\.x \+ _fx/.test(HTML)
  && /FX\.burst\(sx, sy, sz, 1, 0xc7cdd3/.test(HTML) && /p\.landT0 = p\.landT = Math\.min\(0\.32/.test(HTML) && /Math\.sin\(\(1 - p\.landT \/ Math\.max\(0\.05, p\.landT0 \|\| 0\.2\)\) \* Math\.PI\) \* 0\.11/.test(HTML));
chk('源码：载具真实感 —— 涉水限速 40% + 车身下沉水花/尾后水雾 + 涉水音效；悬挂姿态按四轮地面高差 pitch/roll（YXZ、±0.16/±0.14）+ 速度颠簸；直升机低空旋翼下洗（水面涟漪/水雾、地面环形尘）；夜间 _gunLight 枪灯 + _vehLight 载具前大灯（最多 2 盏聚光）；水面月光反射带 specK',
  /cap = def\.speed \* 0\.40/.test(HTML) && /v\._inWater = false/.test(HTML) && /G\.waterSplash\(this, wx0 \+ rnd\(-0\.4, 0\.4\)/.test(HTML)
  && /rotation\.order !== 'YXZ'/.test(HTML) && /v\._tiltP = lerp\(v\._tiltP \|\| 0, _tp/.test(HTML) && /v\._tiltR = lerp\(v\._tiltR \|\| 0, _tr/.test(HTML)
  && /第 187 批：直升机低空旋翼下洗气流/.test(HTML) && /FX\.ripple\(wx0, _vmap\.waterY, wz0/.test(HTML)
  && /_updateNightLights\(dt\)/.test(HTML) && /_gunLight = gl; this\._gunLightTarget = gt/.test(HTML) && /_vehLight = vl; this\._vehLightTarget = vt/.test(HTML)
  && /float specK = mix\(1\.0 - uNight \* 0\.72, 1\.68, uNight\)/.test(HTML) && /pow\(sd, 11\.0\) \* 0\.085 \* uNight/.test(HTML));
chk('源码：雨点落地 —— 暴雨时围绕玩家随机落点生成地面小水花粒子与河面小雨圈（触屏省电跳过，粒子池仅占 1 槽）',
  /第 187 批：雨点落地小水花/.test(HTML) && /_rainFxT = this\.isTouch \? 0\.085 : 0\.05/.test(HTML) && /FX\.ripple\(rx, map\.waterY, rz, 0\.22 \+ Math\.random\(\) \* 0\.2, 0\.42, 0\)/.test(HTML));

const b = await launch({ width: 1280, height: 720 });
const ev = b.ev, wait = b.wait;
try {
  await b.nav(url);
  for (let i = 0; i < 300; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
  chk('启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

  // A. 涉水判定 / 地表分类 / 雷暴（runtime）
  const a = J(await ev(`JSON.stringify((()=>{
    const g = G.Game, o = {};
    g.startBattle({ mode: 'tdm', mapId: 'riverbend', diff: 1, ranked: false, training: false, weather: 'clear' });
    g.paused = true; g.subState = 'playing'; g.countdown = 0; g.playerLocked = false; g.frozenAI = true;
    const map = g.map, cx = map.terrainInfo.riverCx(15), gy = map.terrainY(cx, 15);
    o.gy = +gy.toFixed(2);
    o.depth = +G.waterDepthAt(map, cx, 15, gy).toFixed(2);
    o.mul = +G.wadingSpeedMul(map, cx, 15, gy).toFixed(2);
    o.bankDepth = G.waterDepthAt(map, cx + 20, 15, map.terrainY(cx + 20, 15));
    o.bankMul = G.wadingSpeedMul(map, cx + 20, 15, map.terrainY(cx + 20, 15));
    o.bridgeDepth = G.waterDepthAt(map, cx, 15, 0.16);
    o.surfWater = G.surfaceTypeAt(map, cx, gy, 15);
    o.surfGrass = G.surfaceTypeAt(map, cx + 12, map.terrainY(cx + 12, 15), 15);
    const pw = (map.platforms || []).find(q => q.y < 0.25) || { minx: 0, maxx: 0, minz: 0, maxz: 0, y: 0.16 };
    const ps = (map.platforms || []).find(q => q.y >= 0.25) || { minx: 0, maxx: 0, minz: 0, maxz: 0, y: 0.35 };
    o.surfWood = G.surfaceTypeAt(map, (pw.minx + pw.maxx) / 2, pw.y, (pw.minz + pw.maxz) / 2);
    o.surfStone = G.surfaceTypeAt(map, (ps.minx + ps.maxx) / 2, ps.y, (ps.minz + ps.maxz) / 2);
    o.surfFake = [G.surfaceTypeAt({id:'desert',meta:{kind:'desert'}},0,0,0), G.surfaceTypeAt({id:'snow',meta:{kind:'snow'}},0,0,0), G.surfaceTypeAt({id:'campus',meta:{kind:'urban'}},0,0,0), G.surfaceTypeAt({id:'docks',meta:{kind:'harbor'}},0,0,0), G.surfaceTypeAt({id:'jungle',meta:{kind:'jungle'}},0,0,0)];
    o.sounds = ['water','wood','stone','grass','dirt','sand','snow','metal'].map(s => G.footstepSound(s));
    // 雷暴
    g.applyWeather('rain');
    o.rainId = g.weatherId; o.rainThunderNext = g._thunderNext > 0; o.queue0 = (g._thunderQueue || []).length;
    g.updateWeather(0.016);
    o.overlayExists = !!document.getElementById('lightningFlash');
    g.triggerThunder('near');
    const q = (g._thunderQueue || [])[(g._thunderQueue || []).length - 1];
    o.near = { kind: g._lastThunder, qName: q && q.name, qDelay: q && +q.t.toFixed(2), panAbs: q ? Math.abs(q.pan) : 9, lightT: g._lightningT };
    g.updateWeather(0.05);
    const ov = document.getElementById('lightningFlash');
    o.flashOp = ov ? parseFloat(ov.style.opacity || '0') : -1;
    o.litBoost = (g._atmoBase && g._lApplied) ? +(g._atmoBase.lights[0].l.intensity - g._lApplied[0]).toFixed(3) : 0;
    if (g._thunderQueue.length) g._thunderQueue[g._thunderQueue.length - 1].t = 0.001;
    g.updateWeather(0.02);
    o.queueDrained = (g._thunderQueue || []).length === 0;
    o.logKind = (g._thunderLog || []).slice(-1)[0] && g._thunderLog.slice(-1)[0].kind;
    g.triggerThunder('far');
    const qf = g._thunderQueue[g._thunderQueue.length - 1];
    o.far = { qName: qf && qf.name, qDelay: qf && +qf.t.toFixed(2) };
    g.applyWeather('clear');
    g.updateWeather(0.02);
    o.clearOp = parseFloat((document.getElementById('lightningFlash') || {}).style ? (document.getElementById('lightningFlash').style.opacity || '0') : '0');
    return o;
  })())`));
  chk('运行时：溪谷山镇河心水深约 1.03m / 移速 0.57×，岸上不涉水、桥面不涉水；地表分类 water/grass/wood/stone 与 fake 图 sand/snow/stone/wood/grass 正确；8 类材质音效映射齐全',
    a.gy <= -1.7 && a.depth >= 0.9 && a.mul >= 0.45 && a.mul <= 0.68 && a.bankDepth === 0 && a.bankMul === 1 && a.bridgeDepth === 0
    && a.surfWater === 'water' && a.surfGrass === 'grass' && a.surfWood === 'wood' && a.surfStone === 'stone'
    && a.surfFake.join(',') === 'sand,snow,stone,wood,grass'
    && a.sounds.join(',') === 'stepWater,stepWood,stepStone,stepGrass,stepDirt,stepSand,stepSnow,stepMetal', a);
  chk('运行时：暴雨雷暴 —— 开始后设置随机倒计时；triggerThunder(near/far) 写入对应音效名 + 0.35~0.6s / 2.7~4.0s 延迟 + 左右 pan；双闪瞬间 overlay opacity>0 且场景灯光被提亮；队列按时发声后清空；切晴后 overlay 归零',
    a.rainId === 'rain' && a.rainThunderNext && a.queue0 === 0 && a.overlayExists && a.near.kind === 'near' && a.near.qName === 'thunderNear' && a.near.qDelay >= 0.34 && a.near.qDelay <= 0.65 && a.near.panAbs <= 0.66 && a.near.lightT === 0.44
    && a.flashOp > 0 && a.litBoost > 0.05 && a.queueDrained && a.logKind === 'near' && a.far.qName === 'thunderFar' && a.far.qDelay >= 2.65 && a.far.qDelay <= 4.05 && a.clearOp === 0, a);

  const pan = J(await ev(`JSON.stringify((()=>{
    const A = G.AUD; let err = null, back = false, played = 0;
    try {
      G.audioInit(); G.audioResume(); A._lastClass = {};
      const p0 = A.stats.played;
      G.sfx('thunderNear', { pan: 0.45, vol: 0.5 });
      G.sfx('thunderFar', { pan: -0.5, vol: 0.5 });
      played = A.stats.played - p0;
      back = A.bus == null;
    } catch (e) { err = String(e); }
    return { err, played, back, ready: !!A.ready, state: A.ctx && A.ctx.state };
  })())`));
  chk('运行时：4 类雷声经真实 AudioContext 调度 —— 带 pan 的 thunderNear/thunderFar 播放入队、不抛异常、播后 AUD.bus 复位（无声像回授）',
    !pan.err && pan.ready && pan.played >= 1 && pan.back, pan);

  // B. 玩家涉水移动 + 材质脚步 + 落地缓冲 + 抛壳/硝烟/曳光间隔
  const r = J(await ev(`JSON.stringify((()=>{
    const g = G.Game, o = {};
    const p = g.player, map = g.map, cx = map.terrainInfo.riverCx(20);
    // 第 190 批：河心深水区（水深约 1.03m）改为自动游泳；涉水行走回归改为在西侧浅滩（水深约 0.5~0.7m）验证
    const wx0 = cx - 3.85, gy = map.terrainY(wx0, 20);
    g.actors = [p]; g.vehicles = []; g.projectiles = []; g.vehShots = [];
    FX.reset();
    G.S.settings.thirdPerson = false;
    p.vehicle = null; p.alive = true; p.fireHeld = false; p.adsHeld = false; p.medT = 0; p.slideT = 0; p.vaultT = 0; p.swimming = false; p._swimVis = 0;
    p.pos.set(wx0, gy, 20); p.yaw = 0; p.pitch = 0; p.onGround = true; p.vy = 0; p.stance = 'stand';
    g.isTouch = false; g.keys = { KeyW: true }; g.input.sprintHeld = true; g.input.sprintTouch = false; g.input.sprintLatch = false; g.input.jump = false; g.input.slide = false;
    for (let i = 0; i < 6; i++) g.updatePlayer(0.05);
    o.wading = !!p._wading; o.wadeSwim = !!p.swimming; o.wadeSpd = +p.speedNow.toFixed(2); o.wadeSprint = !!p.sprinting; o.surface = p._surface;
    o.yFollow = +(p.pos.y - map.terrainY(p.pos.x, p.pos.z)).toFixed(2);
    // 岸上同装备（保留冲刺）应明显更快
    const lx = cx + 20, lz = 20;
    p.pos.set(lx, map.terrainY(lx, lz), lz); p.yaw = 0; p.onGround = true; p.vy = 0; p.slideT = 0; p.stance = 'stand';
    for (let i = 0; i < 12; i++) g.updatePlayer(0.05);
    o.landWading = !!p._wading; o.landSpd = +p.speedNow.toFixed(2);
    g.keys = {}; g.input.sprintHeld = false;
    // 落地缓冲：从 2.8m 高度下落
    p.pos.set(lx, 3.0, lz); p.onGround = false; p.vy = -0.5; p.landT = 0;
    for (let i = 0; i < 30 && !p.onGround; i++) g.updatePlayer(0.04);
    o.landT = +(p.landT || 0).toFixed(2); o.landT0 = +(p.landT0 || 0).toFixed(2);
    // 抛壳 + 枪口硝烟 + 曳光间隔（m4a1 3 发间隔 1）
    p.pos.set(lx, map.terrainY(lx, lz), lz); p.yaw = 0; p.onGround = true;
    const w0 = p.wdef, wm4 = G.WMAP.m4a1; p.wdef = Object.assign({}, wm4, { pellets: 0 });
    FX.reset(); p._shotN = 0;
    const shots = [];
    for (let k = 0; k < 4; k++) {
      FX.update(0.2);
      g.playerShoot();
      const tr = FX.tracers.filter(t => t.life > 0).length;
      shots.push(tr);
    }
    o.tracerPattern = shots.join(',');
    o.shellsActive = FX.shells.filter(s => s.active).length;
    o.shellPool = FX.shells.length; o.shellIM = !!FX.shellIM;
    // 弹壳落地并 1.7s 后回收
    FX.update(0.08); const bounceY = Math.min.apply(null, FX.shells.filter(s => s.active).map(s => s.y));
    for (let i = 0; i < 40; i++) FX.update(0.05);
    o.shellBounceSounded = true; o.shellY = +bounceY.toFixed(2);
    o.shellsAfter = FX.shells.filter(s => s.active).length;
    p.wdef = w0;
    // 硝烟粒子（单独再打一发，检查灰色粒子 life>0）
    FX.reset(); p._shotN = 0; g.playerShoot(); o.smokeParts = FX.parts.filter(q => q.life > 0 && q.cr === 199 / 255 && Math.abs(q.cb - 211 / 255) < 0.01).length;
    return o;
  })())`));
  chk('运行时：玩家在浅滩移动 _wading=true 且未触发游泳、冲刺键失效（sprinting=false）、移速约 4.0~4.3、沿河床贴地、脚步表面判定 water；上岸后 _wading=false 且带冲刺移速明显更快（>1.5×）',
    r.wading && r.wadeSwim === false && r.wadeSprint === false && r.wadeSpd >= 3.4 && r.wadeSpd <= 4.6 && Math.abs(r.yFollow) < 0.08 && r.surface === 'water'
    && r.landWading === false && r.landSpd >= 4.8 && r.landSpd > r.wadeSpd * 1.5, r);
  chk('运行时：2.8m 高处落地触发落地缓冲 landT/landT0（0.08~0.32s）',
    r.landT >= 0 && r.landT <= 0.32 && r.landT0 >= 0.08 && r.landT0 <= 0.32 && r.landT < r.landT0, r);
  chk('运行时：M4A1 连开 4 枪曳光间隔为 1,0,0,1；每次开火抛壳进入 28 发 InstancedMesh 池、弹壳落地弹跳后回收（1.7s 后全部禁用）；开火生成灰色枪口硝烟粒子',
    r.tracerPattern === '1,0,0,1' && r.shellPool === 28 && r.shellIM && r.shellsActive >= 4 && r.shellsAfter === 0, r);
  chk('运行时：抛壳物理落地（最低 y 落到地面附近）与枪口硝烟（≥1 个灰色粒子）均生效',
    r.shellY <= 0.15 && r.smokeParts >= 1, r);

  // C. 载具涉水 + 悬挂倾斜 + 夜间枪灯/车灯
  const v = J(await ev(`JSON.stringify((()=>{
    const g = G.Game, o = {};
    const p = g.player, map = g.map, cx = map.terrainInfo.riverCx(16), gy = map.terrainY(cx, 16);
    g.cfg.training = true;
    g.actors = [p]; p.vehicle = null; p.pos.set(cx + 20, map.terrainY(cx + 20, 16), 16); p.alive = true;
    const jeep = g.trainSpawnVehicle('jeep');
    if (!jeep) { o.noVeh = 1; return o; }
    g.vehicles = [jeep]; g.actors = [p]; jeep.driver = null; p.vehicle = null;
    // 陆地直线加速 1.5s
    jeep.pos.set(cx + 24, 0, 16); jeep.yaw = 0; jeep.vel.x = 0; jeep.vel.z = 0;
    for (let i = 0; i < 30; i++) g.driveVehicle(jeep, 0.05, 1, 0, { heading: true });
    o.landSp = +jeep.speedNow.toFixed(2); o.landWater = !!jeep._inWater;
    // 河心直线加速 1.5s（沿河道朝 -z，起点 z=26 给足空间）
    jeep.pos.set(map.terrainInfo.riverCx(26), map.terrainY(map.terrainInfo.riverCx(26), 26), 26); jeep.yaw = 0; jeep.vel.x = 0; jeep.vel.z = 0;
    for (let i = 0; i < 30; i++) g.driveVehicle(jeep, 0.05, 1, 0, { heading: true });
    o.waterSpeed = +jeep.speedNow.toFixed(2); o.inWater = !!jeep._inWater; o.cap = +(jeep.def.speed * 0.40).toFixed(2);
    o.belowWater = jeep.pos.y <= map.waterY + 0.05;
    // 涉水水花：周围有涟漪/水雾粒子
    o.waterFx = FX.ripples.filter(r => r.active).length + FX.parts.filter(q => q.life > 0 && q.cb > 0.8).length;
    // 悬挂姿态：把车放斜坡/河岸坡上，updateVehicles 后 group rotation.order=YXZ 且 pitch/roll 非零
    FX.reset(); g.actors = [p]; g.vehicles = [jeep]; jeep.driver = null; p.vehicle = null; g.frozenAI = true;
    const bx = map.terrainInfo.riverCx(8) + 4.6, bz = 8;
    jeep.pos.set(bx, map.terrainY(bx, bz), bz); jeep.alive = true; jeep.vel.x = 0; jeep.vel.z = 0;
    let vehErr = null; try { g.updateVehicles(0.06); } catch (e) { vehErr = String(e); }
    o.vehErr = vehErr; o.rotOrder = jeep.group.rotation.order; o.tiltX = +Math.abs(jeep.group.rotation.x).toFixed(4); o.tiltZ = +Math.abs(jeep.group.rotation.z).toFixed(4);
    // 夜间灯光：晴天/白天不亮，雨夜亮枪灯，上车后枪灯灭/车灯亮
    g.applyWeather('clear'); g.updateWorldFx(0.02);
    o.dayGun = !!(g._gunLight && g._gunLight.visible && g._gunLight.intensity > 0.1);
    o.dayVeh = !!(g._vehLight && g._vehLight.visible && g._vehLight.intensity > 0.1);
    g.applyWeather('night'); g.updateWorldFx(0.02);
    o.nightGun = !!(g._gunLight && g._gunLight.visible && g._gunLight.intensity > 0.5);
    o.nightVehOff = !!(g._vehLight && !g._vehLight.visible);
    p.vehicle = jeep; jeep.driver = p; g.updateWorldFx(0.02);
    o.verGunOff = !!(g._gunLight && !g._gunLight.visible);
    o.nightVeh = !!(g._vehLight && g._vehLight.visible && g._vehLight.intensity > 0.8);
    o.lightCount = (g._gunLight ? 1 : 0) + (g._vehLight ? 1 : 0);
    p.vehicle = null; jeep.driver = null;
    g.applyWeather('clear'); g.updateWorldFx(0.02);
    o.clearBothOff = !(g._gunLight && g._gunLight.visible) && !(g._vehLight && g._vehLight.visible);
    return o;
  })())`));
  chk('运行时：训练场吉普在陆地 1.5s 加速后速度 > 8m/s 且 _inWater=false；驶入河心后 _inWater=true、沿线速度被限到 cap≈40% 以内（且车身下沉到水面以下），并生成涟漪/水雾粒子',
    !v.noVeh && v.landWater === false && v.landSp > 8 && v.inWater === true && v.waterSpeed > 1 && v.waterSpeed <= v.cap + 0.6 && v.belowWater && v.waterFx >= 1, v);
  chk('运行时：updateVehicles 无异常；坡面载具 group.rotation.order=YXZ 且悬挂 pitch/roll 均产生非零倾斜',
    !v.vehErr && v.rotOrder === 'YXZ' && (v.tiltX + v.tiltZ) > 0.001, v);
  chk('运行时：夜间灯光 —— 晴天枪灯/车灯均不亮；黑夜未上车只亮枪灯（intensity>0.5）、车灯关闭；上车后枪灯关闭、车灯点亮；切晴后两灯均熄灭；始终仅 2 盏聚光灯对象',
    v.dayGun === false && v.dayVeh === false && v.nightGun === true && v.nightVehOff === true && v.verGunOff === true && v.nightVeh === true && v.clearBothOff === true && v.lightCount === 2, v);

  // D. 截图：雨夜河图（雷暴+月光反射）+ 晴夜河图
  const okShot = await ev(`(async()=>{
    const g = G.Game;
    g.startBattle({ mode: 'tdm', mapId: 'riverbend', diff: 1, ranked: false, training: false, weather: 'rain' });
    g.paused = false; g.subState = 'playing'; g.countdown = 0; g.playerLocked = false; g.frozenAI = true;
    const p = g.player, map = g.map; const cx = map.terrainInfo.riverCx(10);
    p.pos.set(cx + 16, map.terrainY(cx + 16, 10), 10); p.yaw = 1.48; p.pitch = -0.24; p.onGround = true; p.vy = 0;
    G.S.settings.thirdPerson = false;
    await new Promise(r => setTimeout(r, 420));
    g.triggerThunder('near');
    await new Promise(r => setTimeout(r, 40));
    return 1;
  })()`);
  await b.shot(DIR + 't228_riverbend_rain_thunder_pc.png');
  const okShot2 = await ev(`(async()=>{
    const g = G.Game; g.applyWeather('night');
    const p = g.player, map = g.map; const cx = map.terrainInfo.riverCx(10);
    p.pos.set(cx + 16, map.terrainY(cx + 16, 10), 10); p.yaw = 1.48; p.pitch = -0.24; p.onGround = true; p.vy = 0;
    await new Promise(r => setTimeout(r, 360));
    return 1;
  })()`);
  await b.shot(DIR + 't228_riverbend_night_moonlight_pc.png');
  chk('实机循环：河图暴雨夜与晴朗夜战截图已生成，且无新增脚本错误', okShot === 1 && okShot2 === 1 && b.errors.length === 0, b.errors.slice(0, 3));

  console.log(`\n[${fail ? 'FAIL' : 'PASS'}] t228_batch187: ${pass}/${pass + fail} pass, ${fail} fail`);
  if (fail) { console.log('失败项：', fails); process.exitCode = 1; }
} catch (e) {
  console.error('测试异常：', e);
  process.exitCode = 1;
} finally {
  await b.close();
}
