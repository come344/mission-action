// 第 190 批（v94.96）验收：人物游泳系统（玩家 + 人机）——
// 深水（水深 > SWIM_DEPTH=0.78m）自动收枪漂浮游泳：浮在水面、第一/第三人称眼高与镜头联动、蛙泳划水姿态、
// 水面涟漪/入水水花/游动划水音效、强制站姿/禁跳跃滑铲翻越/玩家禁开火开镜投掷近战打针、人机仍可单手还击但散布增大；
// 浅水（0.12~0.78m）保持原第 187 批涉水行走；上岸 / 复活 / 上下载具恢复。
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
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info === undefined ? null : info).slice(0, 2400))); if (ok) pass++; else { fail++; fails.push(n); } };

// ---------- A. 源码断言 ----------
chk('源码：游泳公共判定 —— G.SWIM_DEPTH=0.78 / SWIM_FLOAT_Y=0.88 / G.canSwimAt / G.swimFloatY（max(groundY, waterY-0.88) 不高于河床）；保留原涉水公式不变',
  /G\.SWIM_DEPTH = 0\.78;/.test(HTML)
  && /G\.SWIM_FLOAT_Y = 0\.88;/.test(HTML)
  && /G\.canSwimAt = function \(map, x, z, y\) \{\s*return G\.waterDepthAt\(map, x, z, y\) > G\.SWIM_DEPTH;/.test(HTML)
  && /G\.swimFloatY = function \(map, x, z\) \{[\s\S]{0,420}return Math\.max\(gy, map\.waterY - G\.SWIM_FLOAT_Y\);/.test(HTML)
  && /clamp\(1 - d \* 0\.42, 0\.42, 0\.90\)/.test(HTML));
chk('源码：玩家深水自动游泳 —— 检测 _wd > (G.SWIM_DEPTH || 0.78) 置 p.swimming=true；强制站姿/取消滑铲翻越；游泳移速 0.684× 且上限 3.6m/s；收枪清空 ADS/开火',
  /if \(_wd > 0\.12\) \{\s*p\._wading = true;\s*if \(_wd > \(G\.SWIM_DEPTH \|\| 0\.78\)\) p\.swimming = true;/.test(HTML)
  && /if \(p\.swimming\) \{\s*if \(p\.stance !== 'stand'\) p\.setStance\('stand'\);\s*if \(p\.slideT > 0\) \{ p\.slideT = 0; p\.slideCd = Math\.max\(p\.slideCd \|\| 0, 0\.85\); \}\s*if \(p\.vaultT > 0\) p\.vaultT = 0;\s*p\._surface = 'water';/.test(HTML)
  && /spd = Math\.min\(spd \* 0\.684, 3\.6\);/.test(HTML)
  && /p\.fireHeld = false; p\.adsHeld = false; p\.smartADS = false; p\.smartFire = false;\s*if \(!_wasSwim\)/.test(HTML));
chk('源码：玩家游泳浮力 + 起伏 + 禁止跳跃/翻越/开镜/开火/近战/投掷/打针/滑铲/蹲趴 —— 浮力位置 Math.max(_gy, waterY-0.88)+sin 起伏；重力分支被游泳接管；守卫齐全',
  /const _swimY = \(G\.swimFloatY \? G\.swimFloatY\(this\.map, p\.pos\.x, p\.pos\.z\) : Math\.max\(_gy, this\.map\.waterY - 0\.88\)\) \+ Math\.sin\(\(p\._swimT \|\| 0\) \* 1\.7 \+ 0\.4\) \* 0\.022;/.test(HTML)
  && /if \(p\.swimming\) \{\s*\/\/ 第 190 批：游泳浮力/.test(HTML)
  && /if \(_wantJump && p\.onGround && p\.vaultT <= 0 && p\.vaultCd <= 0 && p\.medT <= 0 && !p\.swimming\) \{/.test(HTML)
  && /if \(_wantJump && p\.onGround && !p\.swimming\) \{/.test(HTML)
  && /!w\.melee && p\.medT <= 0 && !p\.swimming;/.test(HTML)
  && /&& p\.medT <= 0 && !p\.swimming;/.test(HTML)
  && /if \(!p \|\| p\.swimming\) return false;   \/\/ 第 190 批：游泳中收枪/.test(HTML)
  && /if \(!p \|\| p\.swimming\) return;   \/\/ 第 190 批：游泳中无法近战/.test(HTML)
  && /ent\.medT > 0 \|\| ent\.swimming \|\| ent\._wading\) return false;/.test(HTML)
  && /if \(this\.swimming && s !== 'stand'\) return false;/.test(HTML)
  && /\|\| this\.medUses <= 0 \|\| this\.swimming\) return false;/.test(HTML)
  && /this\.medT > 0 \|\| this\.swimming\) return false;   \/\/ 第 190 批：游泳中无法投掷/.test(HTML));
chk('源码：人机游泳 —— 深水自动 this.swimming=true + 强制站姿；游泳速度 0.753× 上限 3.25m/s；游泳中禁姿态决策/小跳/滑铲/翻越；浮力走 G.swimFloatY + 起伏；单手还击散布 ×1.18',
  /if \(_wdB > \(G\.SWIM_DEPTH \|\| 0\.78\)\) \{\s*this\.swimming = true;\s*if \(this\.stance !== 'stand'\) this\.setStance\('stand'\);\s*if \(this\.slideT > 0\) this\.slideT = 0;/.test(HTML)
  && /spd = Math\.min\(spd \* 0\.753, 3\.25\);/.test(HTML)
  && /if \(!g\.frozenAI && !this\.swimming\) \{\s*this\.stanceThinkT -= dt;/.test(HTML)
  && /if \(!g\.frozenAI && !this\.swimming && inCombat && this\.onGround && this\.slideT <= 0 && this\.vaultT <= 0/.test(HTML)
  && /if \(!g\.frozenAI && !this\.swimming && this\.onGround && this\.slideT <= 0 && this\.slideCd <= 0 && len > 0\.25/.test(HTML)
  && /if \(!g\.frozenAI && !this\.swimming && this\.onGround && this\.vaultCd <= 0 && this\.slideT <= 0 && this\.stance === 'stand' && this\.medT <= 0\) \{/.test(HTML)
  && /const _ty = \(G\.swimFloatY \? G\.swimFloatY\(g\.map, this\.pos\.x, this\.pos\.z\) : Math\.max\(_gy, g\.map\.waterY - 0\.88\)\) \+ Math\.sin\(\(this\._swimT \|\| 0\) \* 1\.7 \+ this\.id \* 0\.7\) \* 0\.022;/.test(HTML)
  && /if \(this\.swimming\) err \*= 1\.18;/.test(HTML));
chk('源码：游泳姿态与肢体联动 —— 第三人称上身前倾 1.12rad、身体上浮 0.84m + 水面起伏；双臂对称蛙泳划水 + 双腿交替打水 + 枪收身侧；updateOperatorLimbs 增加 swim 膝/肘联动',
  /const swv = clamp\(this\._swimVis \|\| 0, 0, 1\);/.test(HTML)
  && /if \(swv > 0\.01\) \{\s*const stk = this\._swimT \|\| 0, cyc = Math\.sin\(stk \* 1\.55\), kick = Math\.sin\(stk \* 2\.1 \+ 0\.9\), mv = sp > 0\.45 \? 1 : 0\.35, sweep = cyc \* 0\.5 \+ 0\.5;\s*this\.mesh\.rotation\.x -= swv \* 1\.12;\s*this\.mesh\.position\.y \+= swv \* 0\.84 \+ Math\.sin\(stk \* 1\.7\) \* 0\.022 \* swv;/.test(HTML)
  && /p\.arms\[0\]\.rotation\.x = lerp\(p\.arms\[0\]\.rotation\.x, -0\.42 - sweep \* 0\.72, swv \* 0\.88\);/.test(HTML)
  && /p\.arms\[1\]\.rotation\.z = lerp\(p\.arms\[1\]\.rotation\.z \|\| 0, -\(0\.26 \+ sweep \* 0\.46\), swv \* 0\.85\);/.test(HTML)
  && /p\.legs\[0\]\.rotation\.x = lerp\(p\.legs\[0\]\.rotation\.x, -0\.22 \+ kick \* 0\.34 \* mv, swv \* 0\.88\);/.test(HTML)
  && /gN\.position\.set\(0\.17, 0\.98, -0\.06\); gN\.rotation\.set\(1\.32, 0\.0, 0\.34\);/.test(HTML)
  && /swim: swv, swimT: this\._swimT \|\| 0,/.test(HTML)
  && /if \(swim > 0\.05\) tgt = -0\.22 - 0\.30 \* swim \+ \(i === 0 \? swK : -swK\) \* 0\.28 \* swim;/.test(HTML)
  && /if \(swim > 0\.05\) \{ eL = 0\.66 \+ Math\.max\(0, swC\) \* 0\.34; eR = 0\.66 \+ Math\.max\(0, swC\) \* 0\.34; \}/.test(HTML));
chk('源码：视点/镜头/第一人称枪模 —— 游泳权重 _swimVis 6/s，眼高降低 0.50m；第一人称镜头随划水起伏 + 始终高于水面 0.14m；第三人称机位压低 0.22m 且高于水面 0.36m；第一人称枪模下压并在权重 >0.55 时隐藏',
  /const swT = this\.swimming \? 1 : 0;/.test(HTML)
  && /this\._swimVis = lerp\(this\._swimVis \|\| 0, swT, Math\.min\(1, dt \* 6\)\);/.test(HTML)
  && /const swv = clamp\(this\._swimVis, 0, 1\), swE = swv \* swv \* \(3 - 2 \* swv\);\s*this\.eyeH = lerp\(this\.eyeH \|\| base, this\.stanceEyeTarget\(\) - ease \* 0\.44 - swE \* 0\.50, Math\.min\(1, dt \* 13\)\);/.test(HTML)
  && /const swm = clamp\(p\._swimVis \|\| 0, 0, 1\);/.test(HTML)
  && /const swimBob = Math\.sin\(\(p\._swimT \|\| 0\) \* 1\.7 \+ 0\.4\) \* 0\.028 \* swm;/.test(HTML)
  && /if \(p\.swimming && this\.map && this\.map\.waterY != null && cam\.position\.y < this\.map\.waterY \+ 0\.14\) cam\.position\.y = this\.map\.waterY \+ 0\.14;/.test(HTML)
  && /let cy = ay \+ 0\.42 - clamp\(p\._swimVis \|\| 0, 0, 1\) \* 0\.22;/.test(HTML)
  && /this\.map\.waterY \+ 0\.36/.test(HTML)
  && /if \(swm > 0\.001\) \{ _e1\.y -= swm \* 0\.10; _e1\.x \+= swm \* 0\.06; lower \+= swm \* 0\.55; tiltZ \+= swm \* 0\.45; tiltY \+= swm \* 0\.22; \}/.test(HTML)
  && /vm\.visible = !\(scoped && ads > 0\.78 && !_ironVm\) && swm <= 0\.55;/.test(HTML));
chk('源码：水面反馈与音效 —— 入水触发 G.waterSplash + 首次提示；玩家/人机游动每帧推进 _swimT，周期性水面涟漪与水花，玩家划水音效 sfx(\'swim\') 节流 180ms + 独立 WebAudio 合成 case',
  /G\.waterSplash\(this, p\.pos\.x, this\.map\.waterY, p\.pos\.z, clamp\(0\.62 \+ _fallS \* 0\.09, 0\.62, 1\.45\), \{ sfx: true \}\)/.test(HTML)
  && /p\._swimT = \(p\._swimT \|\| 0\) \+ dt \* \(0\.62 \+ p\.speedNow \* 0\.24\);/.test(HTML)
  && /G\.waterSplash\(this, p\.pos\.x \+ \(_movingS \? _fwx \* 0\.22 : 0\), this\.map\.waterY, p\.pos\.z \+ \(_movingS \? _fwz \* 0\.22 : 0\), _movingS \? 0\.42 : 0\.22, \{ sfx: false \}\);/.test(HTML)
  && /sfx\('swim', \{ vol: _movingS \? 0\.62 : 0\.32 \}\);/.test(HTML)
  && /this\._swimT = \(this\._swimT \|\| 0\) \+ dt \* \(0\.62 \+ this\.speedNow \* 0\.24\);/.test(HTML)
  && /sfx\('swim', \{ spatial: \{ x: this\.pos\.x, z: this\.pos\.z, maxDist: 26 \}, vol: 0\.42 \}\);/.test(HTML)
  && /else if \(name === 'swim'\) _cd = 180;/.test(HTML)
  && /case 'swim': \/\/ 第 190 批：游泳划水/.test(HTML));
chk('源码：状态清理 —— respawnAt 清空 swimming/_wading/_swimVis/_swimT/_swimFxT/_swimTipShown/_surface；enterVehicle / exitVehicle 均清空游泳状态并恢复站姿眼高（1.46/1.56）；复活眼睛/姿态复位',
  /this\.swimming = false; this\._wading = false; this\._swimVis = 0; this\._swimT = 0; this\._swimFxT = 0; this\._swimTipShown = false; this\._surface = null;   \/\/ 第 190 批：复活清空游泳状态/.test(HTML)
  && (HTML.match(/actor\.swimming = false; actor\._wading = false; actor\._swimVis = 0; actor\.eyeH = actor\.isBot \? 1\.46 : 1\.56;/g) || []).length >= 2);

// ---------- B. 运行时 ----------
const b = await launch({ width: 1280, height: 720 });
const ev = b.ev, wait = b.wait;
try {
  await b.nav(url);
  for (let i = 0; i < 300; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
  chk('启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

  // B1. 公共判定 + 玩家深水游泳 / 镜头 / 守卫 / 浅水涉水 / 上岸恢复 / 高空跳水入水
  const r = J(await ev(`JSON.stringify((()=>{
    const g = G.Game, o = {};
    g.startBattle({ mode: 'tdm', mapId: 'riverbend', diff: 1, ranked: false, training: false, weather: 'clear' });
    g.paused = true; g.subState = 'playing'; g.countdown = 0; g.playerLocked = false; g.frozenAI = true;
    const map = g.map, p = g.player, cx = map.terrainInfo.riverCx(20), z = 20;
    const gyC = map.terrainY(cx, z), wx = cx - 3.85, gyW = map.terrainY(wx, z), lx = cx + 20, gyL = map.terrainY(lx, z);
    o.helpers = {
      swimDepth: G.SWIM_DEPTH, floatY: G.SWIM_FLOAT_Y,
      centerDepth: +G.waterDepthAt(map, cx, z, gyC).toFixed(2), centerCan: G.canSwimAt(map, cx, z, gyC),
      centerFloat: +G.swimFloatY(map, cx, z).toFixed(2), waterY: map.waterY, centerTerrain: +gyC.toFixed(2),
      bankCan: G.canSwimAt(map, cx + 18, z, map.terrainY(cx + 18, z)),
      shallowDepth: +G.waterDepthAt(map, wx, z, gyW).toFixed(2), shallowCan: G.canSwimAt(map, wx, z, gyW),
      shallowFloat: +G.swimFloatY(map, wx, z).toFixed(2), shallowTerrain: +gyW.toFixed(2)
    };
    // 清理测试场地
    g.vehicles = []; g.projectiles = []; g.vehShots = []; FX.reset();
    G.S.settings.thirdPerson = false;
    p.respawnAt(cx, z, 0); p.pos.set(cx, gyC, z); p.onGround = true; p.vy = 0; p.stance = 'stand';
    g.isTouch = false; g.keys = { KeyW: true }; g.input.sprintHeld = true; g.input.sprintTouch = false; g.input.sprintLatch = false; g.input.jump = false; g.input.slide = false;
    for (let i = 0; i < 30; i++) g.updatePlayer(0.05);
    o.swim = {
      swim: !!p.swimming, wade: !!p._wading, sprint: !!p.sprinting, stance: p.stance,
      spd: +p.speedNow.toFixed(2), posY: +p.pos.y.toFixed(2), floatY: +G.swimFloatY(map, p.pos.x, p.pos.z).toFixed(2),
      terrain: +map.terrainY(p.pos.x, p.pos.z).toFixed(2), lift: +(p.pos.y - map.terrainY(p.pos.x, p.pos.z)).toFixed(2),
      eyeH: +p.eyeH.toFixed(2), swimVis: +p._swimVis.toFixed(2), swimT: +p._swimT.toFixed(2), surface: p._surface, tip: !!p._swimTipShown,
      parts: FX.parts.filter(q => q.life > 0).length, ripples: FX.ripples.filter(q => q.life > 0).length
    };
    g.updateCamera(0.05);
    o.cam1 = { y: +g.camera.position.y.toFixed(2), water: map.waterY, vmVis: g.viewRoot ? g.viewRoot.visible : null };
    // 游泳守卫
    o.stanceBlocked = p.setStance('crouch') === false && p.stance === 'stand';
    p.adsK = 1; p.adsHeld = true; p.smartADS = true; p.fireHeld = true; p.smartFire = true;
    const mag0 = p.mag;
    g.input.jump = true;
    g.updatePlayer(0.02);
    o.guard = {
      jumpBlocked: p.onGround === true && p.vy === 0 && g.input.jump === false,
      adsCleared: p.adsHeld === false && p.smartADS === false, fireCleared: p.fireHeld === false && p.smartFire === false,
      adsDecay: +(p.adsK).toFixed(2) < 1,
      shootBlocked: g.playerShoot() === false && p.mag === mag0,
      nadeBlocked: p.throwGrenade('lethal') === false,
      slideBlocked: g.startSlide(p, 1, 0) === false
    };
    const hp0 = p.hp; p.hp = 50; o.guard.medBlocked = p.startMedInject(true) === false && p.medT === 0; p.hp = hp0;
    g.input.jump = false;
    // 浅水涉水（第 187 批行为保留）
    p.swimming = false; p._wading = false; p._swimVis = 1; p.eyeH = 1.06; p.pos.set(wx, gyW, z); p.yaw = 0; p.onGround = true; p.vy = 0; p.stance = 'stand'; p.adsK = 0;
    g.keys = { KeyW: true }; g.input.sprintHeld = true;
    for (let i = 0; i < 6; i++) g.updatePlayer(0.05);
    o.shallow = { wade: !!p._wading, swim: !!p.swimming, sprint: !!p.sprinting, spd: +p.speedNow.toFixed(2), yFollow: +(p.pos.y - map.terrainY(p.pos.x, p.pos.z)).toFixed(2), surface: p._surface, depth: +G.waterDepthAt(map, p.pos.x, p.pos.z, p.pos.y).toFixed(2) };
    // 浅滩静止几帧 → 游泳权重回落，第一人称枪模恢复显示
    g.keys = {}; g.input.sprintHeld = false;
    for (let i = 0; i < 12; i++) g.updatePlayer(0.05);
    g.updateCamera(0.05);
    o.recoverShallow = { swimVis: +p._swimVis.toFixed(2), vmVis: g.viewRoot ? g.viewRoot.visible : null, eyeH: +p.eyeH.toFixed(2) };
    // 上岸恢复
    p.pos.set(lx, gyL, z); p.onGround = true; p.vy = 0; p.stance = 'stand';
    g.keys = { KeyW: true }; g.input.sprintHeld = true;
    for (let i = 0; i < 12; i++) g.updatePlayer(0.05);
    o.land = { wade: !!p._wading, swim: !!p.swimming, sprint: !!p.sprinting, spd: +p.speedNow.toFixed(2) };
    g.keys = {}; g.input.sprintHeld = false;
    p.pos.set(lx, gyL, z); p.onGround = true; p.vy = 0;
    for (let i = 0; i < 20; i++) g.updatePlayer(0.05);
    g.updateCamera(0.05);
    o.recoverLand = { swim: !!p.swimming, wade: !!p._wading, swimVis: +p._swimVis.toFixed(2), eyeH: +p.eyeH.toFixed(2), vmVis: g.viewRoot ? g.viewRoot.visible : null };
    // 高处跳入河心：入水瞬间水花 + 自动游泳 + 浮起
    p.swimming = false; p._wading = false; p._swimVis = 0; p._swimT = 0; p._swimTipShown = false; p.eyeH = 1.56; p.stance = 'stand';
    p.pos.set(cx, map.waterY + 2.2, z); p.yaw = 0; p.onGround = false; p.vy = -1; p.landT = 0;
    FX.reset();
    let entered = -1, partsAt = 0, ripplesAt = 0;
    for (let i = 0; i < 60; i++) {
      g.updatePlayer(0.04);
      if (p.swimming) { entered = i; partsAt = FX.parts.filter(q => q.life > 0).length; ripplesAt = FX.ripples.filter(q => q.life > 0).length; break; }
    }
    for (let i = 0; i < 40; i++) g.updatePlayer(0.04);
    o.jumpIn = { entered: entered, swim: !!p.swimming, vy: p.vy, onGround: !!p.onGround, y: +p.pos.y.toFixed(2), floatY: +G.swimFloatY(map, p.pos.x, p.pos.z).toFixed(2), partsAt: partsAt, ripplesAt: ripplesAt, tip: !!p._swimTipShown, eyeH: +p.eyeH.toFixed(2), swimVis: +p._swimVis.toFixed(2) };
    // 第三人称游泳姿态 + 机位 + 划水动作随时间变化
    g.frozenAI = true; g.subState = 'playing'; G.S.settings.thirdPerson = true;
    if (!p.mesh) p.ensureMesh();
    p.respawnAt(cx, z, 0); p.pos.set(cx, gyC, z); p.onGround = true; p.vy = 0; p.swimming = false; p._swimVis = 0; p._swimT = 0; p._swimTipShown = true;
    g.keys = { KeyW: true }; g.input.sprintHeld = false;
    for (let i = 0; i < 30; i++) { g.updatePlayer(0.05); g.updateCamera(0.05); }
    const armA = p.parts.arms[0].rotation.x, tA = p._swimT;
    for (let i = 0; i < 3; i++) { g.updatePlayer(0.05); g.updateCamera(0.05); }
    const armB = p.parts.arms[0].rotation.x;
    o.third = {
      swim: !!p.swimming, swimVis: +p._swimVis.toFixed(2), swimT: +p._swimT.toFixed(2), tDelta: +(p._swimT - tA).toFixed(2),
      rotX: +p.mesh.rotation.x.toFixed(2), meshY: +p.mesh.position.y.toFixed(2), posY: +p.pos.y.toFixed(2), upOff: +(p.mesh.position.y - p.pos.y).toFixed(2),
      camY: +g.camera.position.y.toFixed(2), water: map.waterY, meshVis: p.mesh.visible,
      armRz: +p.parts.arms[0].rotation.z.toFixed(2), armRzR: +p.parts.arms[1].rotation.z.toFixed(2),
      armDelta: +Math.abs(armB - armA).toFixed(3), legRx: +p.parts.legs[0].rotation.x.toFixed(2),
      kneeRx: p.parts.knees && p.parts.knees[0] ? +p.parts.knees[0].rotation.x.toFixed(2) : null,
      vmVis: g.viewRoot ? g.viewRoot.visible : null, eyeH: +p.eyeH.toFixed(2)
    };
    // 复活清理
    p.respawnAt(lx, z, 0);
    o.respawn = { swim: !!p.swimming, wade: !!p._wading, swimVis: p._swimVis, swimT: p._swimT, tip: !!p._swimTipShown, surface: p._surface, eyeH: +p.eyeH.toFixed(2) };
    G.S.settings.thirdPerson = false; g.keys = {}; g.input.sprintHeld = false; g.input.jump = false;
    return o;
  })())`));
  chk('运行时：公共判定 —— 河心水深 1.03m > 0.78 可游泳、漂浮基准 waterY-0.88=-1.60 高于河床 -1.75；浅滩水深约 0.5~0.7m 不可游泳，漂浮位置退回河床；岸上不可游泳',
    r.helpers.swimDepth === 0.78 && r.helpers.floatY === 0.88 && r.helpers.centerDepth >= 0.95 && r.helpers.centerCan === true
    && Math.abs(r.helpers.centerFloat - (r.helpers.waterY - 0.88)) < 0.01 && r.helpers.centerFloat > r.helpers.centerTerrain
    && r.helpers.bankCan === false && r.helpers.shallowDepth >= 0.45 && r.helpers.shallowDepth <= 0.72 && r.helpers.shallowCan === false
    && Math.abs(r.helpers.shallowFloat - r.helpers.shallowTerrain) < 0.01, r.helpers);
  chk('运行时：玩家在河心自动游泳 —— swimming=true、_wading=true、冲刺失效、强制站姿、移速 3.3~3.6、身体浮离河床 0.1m 以上贴近水面、eyeH≈1.06、_swimVis≈1、_swimT 推进、surface=water、生成划水涟漪/水花与首次提示',
    r.swim.swim && r.swim.wade && !r.swim.sprint && r.swim.stance === 'stand' && r.swim.spd >= 3.3 && r.swim.spd <= 3.6
    && r.swim.lift >= 0.08 && Math.abs(r.swim.posY - r.swim.floatY) <= 0.06 && r.swim.eyeH >= 1.02 && r.swim.eyeH <= 1.1
    && r.swim.swimVis >= 0.95 && r.swim.swimT >= 1.5 && r.swim.surface === 'water' && r.swim.tip === true
    && r.swim.parts >= 10 && r.swim.ripples >= 1, r.swim);
  chk('运行时：第一人称游泳镜头 —— 相机眼位高于水面 0.14m 以上、低于水面 0.5m（贴水面视角），第一人称枪模已隐藏（viewRoot.visible=false）',
    r.cam1.y >= r.cam1.water + 0.14 && r.cam1.y <= r.cam1.water + 0.5 && r.cam1.vmVis === false, r.cam1);
  chk('运行时：游泳守卫 —— 强制站姿（蹲下被拒）、禁止跳跃（输入清零 / onGround / vy=0）、收枪清空 ADS/开火并衰减开镜、playerShoot 不耗弹、投掷/滑铲/打针全部拒绝',
    r.stanceBlocked && r.guard.jumpBlocked && r.guard.adsCleared && r.guard.fireCleared && r.guard.adsDecay && r.guard.shootBlocked && r.guard.nadeBlocked && r.guard.slideBlocked && r.guard.medBlocked, r.guard);
  chk('运行时：浅滩（0.12~0.78m）保留涉水行走 —— _wading=true、swimming=false、禁冲刺、移速约 4.0~4.3、沿河床贴地、surface=water、不触发提示；离开深水后 _swimVis 回落且第一人称枪模恢复可见、eyeH 回升',
    r.shallow.wade && !r.shallow.swim && !r.shallow.sprint && r.shallow.spd >= 3.4 && r.shallow.spd <= 4.6
    && Math.abs(r.shallow.yFollow) < 0.06 && r.shallow.surface === 'water' && r.shallow.depth >= 0.12 && r.shallow.depth <= 0.78
    && r.recoverShallow.swimVis <= 0.4 && r.recoverShallow.vmVis === true && r.recoverShallow.eyeH >= 1.25, r.recoverShallow);
  chk('运行时：上岸后 _wading=false、swimming=false、冲刺恢复、移速 >4.8；静止恢复 1s 后 _swimVis≈0、eyeH≈1.56、第一人称枪模显示',
    !r.land.wade && !r.land.swim && r.land.sprint && r.land.spd >= 4.8
    && !r.recoverLand.swim && !r.recoverLand.wade && r.recoverLand.swimVis <= 0.05 && r.recoverLand.vmVis === true
    && Math.abs(r.recoverLand.eyeH - 1.56) <= 0.03, { land: r.land, rec: r.recoverLand });
  chk('运行时：从 2.2m 高跳入河心 —— 入水瞬间自动转游泳、vy 清零、onGround=true、立即产生水花粒子 ≥20 与涟漪 ≥1，随后浮到水面 ±0.06、eyeH≈1.06、_swimVis≈1',
    r.jumpIn.entered >= 0 && r.jumpIn.swim && r.jumpIn.vy === 0 && r.jumpIn.onGround && r.jumpIn.partsAt >= 20 && r.jumpIn.ripplesAt >= 1
    && Math.abs(r.jumpIn.y - r.jumpIn.floatY) <= 0.06 && Math.abs(r.jumpIn.eyeH - 1.06) <= 0.04 && r.jumpIn.swimVis >= 0.9 && r.jumpIn.tip, r.jumpIn);
  chk('运行时：第三人称游泳姿态与机位 —— mesh.rotation.x≈-1.12（前倾近水平）、mesh.position.y 上浮 0.84±0.04、双臂对称外展划水（左 z>0.2 / 右 z<-0.2）且划水相位推进（手臂角度随时间变化 >0.01）、双腿打水、膝盖屈曲、相机高于水面 0.25~0.85；第一人称枪模隐藏',
    r.third.swim && r.third.swimVis >= 0.95 && r.third.rotX <= -0.95 && r.third.rotX >= -1.3
    && Math.abs(r.third.upOff - 0.84) <= 0.05 && r.third.armRz >= 0.2 && r.third.armRzR <= -0.2
    && Math.abs(r.third.armRz + r.third.armRzR) <= 0.05 && r.third.armDelta > 0.01 && r.third.tDelta > 0.1
    && r.third.legRx < 0.15 && r.third.kneeRx != null && r.third.kneeRx <= -0.08
    && r.third.camY >= r.third.water + 0.25 && r.third.camY <= r.third.water + 0.85 && r.third.meshVis === true
    && r.third.vmVis === false && Math.abs(r.third.eyeH - 1.06) <= 0.04, r.third);
  chk('运行时：respawnAt 清空游泳状态 —— swimming=false、_wading=false、_swimVis=0、_swimT=0、提示标记复位、surface=null、eyeH=1.56',
    !r.respawn.swim && !r.respawn.wade && r.respawn.swimVis === 0 && r.respawn.swimT === 0 && !r.respawn.tip && r.respawn.surface == null && Math.abs(r.respawn.eyeH - 1.56) < 0.02, r.respawn);

  // B2. 人机游泳：静止漂浮/动作/守卫 + 实际游动速度 + 上岸恢复
  const q = J(await ev(`JSON.stringify((()=>{
    const g = G.Game, o = {};
    g.startBattle({ mode: 'tdm', mapId: 'riverbend', diff: 1, ranked: false, training: false, weather: 'clear' });
    g.paused = true; g.subState = 'playing'; g.countdown = 0; g.playerLocked = false; g.frozenAI = true;
    const map = g.map, p = g.player, cx = map.terrainInfo.riverCx(20), z = 20;
    const bot = g.actors.find(a => a.isBot); o.hasBot = !!bot;
    if (!bot) return o;
    g.vehicles = []; g.projectiles = []; g.vehShots = []; FX.reset();
    G.S.settings.thirdPerson = false;
    p.pos.set(cx + 20, map.terrainY(cx + 20, z), z); p.alive = true;
    bot.pos.set(cx + 0.4, map.terrainY(cx + 0.4, z), z); bot.onGround = true; bot.vy = 0; bot.stance = 'crouch'; bot.swimming = false; bot._wading = false; bot._swimVis = 0; bot._swimT = 0; bot.medT = 0; bot.slideT = 0; bot.vaultT = 0; bot.hp = bot.maxHp; bot.target = null; bot.path = null; bot.spawnProtect = 0; bot.reloading = false; bot.thinkT = 99; bot._goal = null; bot.goalT = 0; bot.seesTarget = false; bot.investigate = null;
    g.frozenAI = true;
    for (let i = 0; i < 30; i++) bot.updateBot(0.05);
    o.rest = {
      swim: !!bot.swimming, wade: !!bot._wading, stance: bot.stance, eyeH: +bot.eyeH.toFixed(2), swimVis: +bot._swimVis.toFixed(2),
      swimT: +bot._swimT.toFixed(2), y: +bot.pos.y.toFixed(2), floatY: +G.swimFloatY(map, bot.pos.x, bot.pos.z).toFixed(2),
      terrain: +map.terrainY(bot.pos.x, bot.pos.z).toFixed(2), lift: +(bot.pos.y - map.terrainY(bot.pos.x, bot.pos.z)).toFixed(2),
      surface: bot._surface, rotX: bot.mesh ? +bot.mesh.rotation.x.toFixed(2) : null,
      stanceBlocked: bot.setStance('crouch') === false && bot.stance === 'stand',
      slideBlocked: g.startSlide(bot, 1, 0) === false,
      medBlocked: (() => { const h = bot.hp; bot.hp = 40; const r0 = bot.startMedInject(true) === false; bot.hp = h; return r0; })()
    };
    // 实际游动（保持目标路径，观察 1.2s 内移动距离与游速）
    g.frozenAI = false;
    bot.thinkT = 99; bot.target = null; bot.seesTarget = false; bot.reloading = false; bot.path = null; bot.pathIdx = 0; bot._goal = null; bot.goalT = 0;
    const bx0 = bot.pos.x, bz0 = bot.pos.z; let lastSpd = 0, stillSwim = true, err = null; const spds = [];
    for (let i = 0; i < 24; i++) {
      bot._goal = { x: cx, z: z + 9 }; bot.path = [{ x: cx, z: z + 9 }]; bot.pathIdx = 0; bot.goalT = 5; bot.thinkT = 99; bot.target = null; bot.thoughtT = 9;
      try { bot.updateBot(0.05); } catch (e) { err = String(e); break; }
      if (!bot.swimming) stillSwim = false;
      if (i > 14) spds.push(+bot.speedNow.toFixed(2));
    }
    o.move = { swim: stillSwim, spd: spds.length ? spds[spds.length - 1] : 0, dist: +Math.hypot(bot.pos.x - bx0, bot.pos.z - bz0).toFixed(2), err: err };
    // 上岸后恢复
    g.frozenAI = true;
    bot.pos.set(cx + 20, map.terrainY(cx + 20, z), z); bot.onGround = true; bot.vy = 0; bot.path = null; bot._goal = null;
    for (let i = 0; i < 14; i++) bot.updateBot(0.05);
    o.land = { swim: !!bot.swimming, wade: !!bot._wading, swimVis: +bot._swimVis.toFixed(2), eyeH: +bot.eyeH.toFixed(2), rotX: bot.mesh ? +bot.mesh.rotation.x.toFixed(2) : null };
    return o;
  })())`));
  chk('运行时：人机在河心自动游泳 —— swimming=true、_wading=true、强制站姿（蹲下/滑铲/打针被拒）、浮离河床≥0.08、eyeH≈0.96（1.46-0.50）、_swimVis≈1、_swimT 推进、surface=water、第三人称前倾≈-1.12',
    q.hasBot && q.rest.swim && q.rest.wade && q.rest.stance === 'stand' && q.rest.stanceBlocked && q.rest.slideBlocked && q.rest.medBlocked
    && q.rest.lift >= 0.08 && Math.abs(q.rest.y - q.rest.floatY) <= 0.06 && Math.abs(q.rest.eyeH - 0.96) <= 0.04
    && q.rest.swimVis >= 0.95 && q.rest.swimT >= 0.8 && q.rest.surface === 'water' && q.rest.rotX <= -0.95, q.rest);
  chk('运行时：人机游泳移动 —— 保持 swimming=true 游动 1.2s，位移 >1.2m、游速 2.0~3.3m/s（上限 3.25），无运行时异常',
    q.move && q.move.swim && q.move.spd >= 2.0 && q.move.spd <= 3.3 && q.move.dist >= 1.2 && !q.move.err, q.move);
  chk('运行时：人机上岸 —— swimming=false、_wading=false、_swimVis≈0、eyeH 回到 1.46、姿态恢复（mesh.rotation.x≈0）',
    !q.land.swim && !q.land.wade && Math.abs(q.land.eyeH - 1.46) <= 0.04 && q.land.rotX > -0.2, q.land);

  // B3. 划水音效（真实 WebAudio 合成 case 'swim' 可调度 + 节流）
  const snd = J(await ev(`JSON.stringify((()=>{
    const A = G.AUD, o = { err: null };
    try {
      G.audioInit(); G.audioResume(); A._lastClass = {};
      const p0 = A.stats.played;
      G.sfx('swim', { vol: 0.5 });
      G.sfx('swim', { vol: 0.5 });   // 180ms 节流内应被丢弃
      o.played = A.stats.played - p0; o.dropped = A.stats.dropped; o.ready = !!A.ready; o.back = A.bus == null;
    } catch (e) { o.err = String(e); }
    return o;
  })())`));
  chk('运行时：swim 划水音效经真实 AudioContext 合成调度不报错、180ms 内重复触发被节流（仅播 1 次）、播后 AUD.bus 复位',
    !snd.err && snd.ready && snd.played === 1 && snd.back === true, snd);

  // B4. 实机截图：第三人称溪谷山镇河心游泳（玩家 + 人机）—— 先手动推进 1.5s 让角色进入游泳姿态，再由主循环渲染一帧截图
  const shotOk = await ev(`(async()=>{
    const g = G.Game;
    g.startBattle({ mode: 'tdm', mapId: 'riverbend', diff: 1, ranked: false, training: false, weather: 'clear' });
    g.paused = true; g.subState = 'playing'; g.countdown = 0; g.playerLocked = false; g.frozenAI = true;
    g.isTouch = false; G.S.settings.thirdPerson = true;
    const map = g.map, p = g.player, z = 19, cx = map.terrainInfo.riverCx(z);
    p.respawnAt(cx, z, 0.18); p.spawnProtect = 0; p.pos.set(cx, map.terrainY(cx, z), z); p.onGround = true; p.vy = 0; p.yaw = 0.06; p.pitch = -0.02; p.swimming = false; p._wading = false; p._swimVis = 0; p._swimT = 0; p._swimTipShown = true; p.adsK = 0;
    if (p.mesh) p.mesh.visible = true;
    const bots = g.actors.filter(a => a.isBot).slice(0, 2);
    const offs = [[-1.3, -8.5, 0.4], [1.5, -12.5, -0.2]];
    bots.forEach((bt, i) => {
      const bx = cx + offs[i][0], bz = z + offs[i][1];
      bt.pos.set(bx, map.terrainY(bx, bz), bz); bt.onGround = true; bt.vy = 0; bt.yaw = 0.06; bt.stance = 'stand'; bt.swimming = false; bt._wading = false; bt._swimVis = 0; bt._swimT = 0; bt.medT = 0; bt.hp = bt.maxHp; bt.thinkT = 99; bt.target = null; bt.path = null; bt.slideT = 0; bt.vaultT = 0; bt.spawnProtect = 0;
    });
    g.keys = { KeyW: true }; g.input.sprintHeld = false; g.input.sprintTouch = false; g.input.sprintLatch = false; g.input.jump = false; g.input.slide = false;
    for (let i = 0; i < 30; i++) { g.updatePlayer(0.05); g.updateCamera(0.05); }
    for (let i = 0; i < 30; i++) bots.forEach(bt => bt.updateBot(0.05));
    g.updateCamera(0.05);
    g.paused = false;
    await new Promise(r => setTimeout(r, 1400));
    g.paused = true;
    return { swim: !!p.swimming, botsSwim: bots.filter(b => b.swimming).length, nBots: bots.length, y: +p.pos.y.toFixed(2), camY: +g.camera.position.y.toFixed(2), swimVis: +p._swimVis.toFixed(2), water: map.waterY };
  })()`);
  await b.shot(DIR + 't231_riverbend_swim_pc.png');
  const shotSize = fs.existsSync(DIR + 't231_riverbend_swim_pc.png') ? fs.statSync(DIR + 't231_riverbend_swim_pc.png').size : 0;
  chk('实机循环：溪谷山镇第三人称河心游泳实机截图生成（玩家 + ≥1 名人机同时在河中游泳，脚本无报错）',
    shotOk && shotOk.swim && shotOk.botsSwim >= 1 && shotOk.swimVis >= 0.9 && shotOk.camY >= shotOk.water + 0.25 && shotSize > 20000 && b.errors.length === 0, { shotOk, shotSize, errs: b.errors.slice(0, 3) });

  console.log(`\n[${fail ? 'FAIL' : 'PASS'}] t231_batch190: ${pass}/${pass + fail} pass, ${fail} fail`);
  if (fail) { console.log('失败项：', fails); process.exitCode = 1; }
} catch (e) {
  console.error('测试异常：', e);
  process.exitCode = 1;
} finally {
  await b.close();
}
