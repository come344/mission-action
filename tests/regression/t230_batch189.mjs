// 第 189 批（v94.95）验收：建筑破坏碎片 + 载具爆炸碎片 —— 72 槽 InstancedMesh 对象池（单 draw call，手机上限 40、数量减半）、
// 重力/旋转/落地弹跳/落地扬尘/入水涟漪、建筑碎片落地停留 6~10s 与载具碎片 3~5s（手机 2~3s）后缩小淡出、
// 超上限回收最早碎片、切换地图/重开清空、纯视觉不参与碰撞/寻路/AI/存档。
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
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info === undefined ? null : info).slice(0, 2200))); if (ok) pass++; else { fail++; fails.push(n); } };

// ---------- A. 源码断言 ----------
const poolStart = HTML.indexOf('debrisBurst(x, y, z, count, opts) {');
const poolEnd = HTML.indexOf('/* 第 187 批：弹壳物理与实例矩阵更新 */');
const poolSrc = poolStart >= 0 ? HTML.slice(poolStart, poolEnd > poolStart ? poolEnd : poolStart + 12000) : '';
chk('源码：FX 新增 72 槽碎片对象池 —— 单 InstancedMesh(BoxGeometry(1,1,1)) + instanceColor 逐实例颜色 + frustumCulled=false；仅创建一个 InstancedMesh',
  /this\.debris = \[\]; this\.debrisIM = null; this\._debrisDummy = null; this\._debrisCap = 72; this\._debrisSeq = 0;/.test(HTML)
  && /const dGeo = new THREE\.BoxGeometry\(1, 1, 1\)/.test(HTML)
  && /const im = new THREE\.InstancedMesh\(dGeo, dMat, 72\)/.test(HTML)
  && /im\.frustumCulled = false; im\.renderOrder = 2;/.test(HTML)
  && (HTML.match(/new THREE\.InstancedMesh\(dGeo, dMat, 72\)/g) || []).length === 1
  && /this\.debrisIM\.setColorAt\(slotIdx, col\)/.test(HTML));
chk('源码：PC 同屏上限 72 / 手机 40、手机数量减半；超出上限按生成序号回收最早碎片（seq 最小），不随机覆盖新块',
  /const cap = touch \? 40 : 72;/.test(HTML)
  && /Math\.round\(\(count \|\| 10\) \* \(touch \? 0\.5 : 1\)\)/.test(HTML)
  && /if \(act >= cap && oldestIdx >= 0\) slotIdx = oldestIdx;/.test(HTML)
  && /if \(q\.seq < oldestSeq\) \{ oldestSeq = q\.seq; oldestIdx = i; \}/.test(HTML)
  && /d\.seq = \+\+this\._debrisSeq/.test(HTML));
chk('源码：碎片物理 —— 重力（入水 6.5 / 陆地 17.5）、旋转、落地弹跳衰减、落地扬尘 FX.burst、入水涟漪 FX.ripple，手机端不降物理质量',
  /d\.vy -= \(d\.water \? 6\.5 : 17\.5\) \* dt;/.test(HTML)
  && /d\.rx \+= d\.wx \* dt; d\.ry \+= d\.wy \* dt; d\.rz \+= d\.wz \* dt;/.test(HTML)
  && /d\.vy = -d\.vy \* \(d\.kind === 'vehicle' \? 0\.32 : 0\.26\);/.test(HTML)
  && /FX\.burst\(d\.x, d\.floor \+ 0\.05, d\.z, d\.kind === 'vehicle' \? 2 : 3/.test(HTML)
  && /FX\.ripple\(d\.x, d\.floor \+ 0\.16, d\.z, 0\.35, 0\.55, 0\)/.test(HTML));
chk('源码：生命周期 —— 建筑 restMode 落地后开始计时 6~10s、载具从生成计时 3~5s（手机 2~3s）；到期后 smoothstep 缩小淡出并回收矩阵归零',
  /if \(!d\.restMode \|\| d\.landed\) d\.t \+= dt;/.test(HTML)
  && /if \(d\.t >= d\.rest\) \{\s*const rem = d\.rest \+ d\.fade - d\.t;/.test(HTML)
  && /k = clamp\(rem \/ Math\.max\(0\.05, d\.fade\), 0, 1\); k = k \* k \* \(3 - 2 \* k\);/.test(HTML)
  && /d\.active = false; dm\.position\.set\(0, -99, 0\); dm\.rotation\.set\(0, 0, 0\); dm\.scale\.setScalar\(0\)/.test(HTML));
chk('源码：FX.reset 清空全部碎片并把 72 槽矩阵缩放归零；debrisBurst / update 碎片段纯视觉 —— 不碰 colliders / nav / 存档',
  /if \(this\.debris && this\.debrisIM && this\._debrisDummy\) \{\s*const dm = this\._debrisDummy; dm\.position\.set\(0, -99, 0\); dm\.rotation\.set\(0, 0, 0\); dm\.scale\.setScalar\(0\);/.test(HTML)
  && poolSrc.length > 2000
  && !/colliders|nav\.|localStorage|G\.S\b/.test(poolSrc));
chk('源码：destroyDestructible 接入碎片 —— 建筑 24 块墙块沿外墙/屋顶矩形体积分布 + 4 块断墙底座残骸（停留 6~10s / 8~10s）；树木 14 块木叶碎片（6~9s）；颜色采样自建筑材质',
  /FX\.debrisBurst\(d\.x, _by \+ Math\.min\(d\.h \* 0\.5, 3\.2\), d\.z, 24, \{ colors: _dcols, kind: 'build', restMode: true, lifeMin: 6, lifeMax: 10,[^\n]*boxW: d\.w, boxD: d\.d, boxH: Math\.min\(d\.h, 4\.2\)/.test(HTML)
  && /FX\.debrisBurst\(d\.x, _by \+ 0\.4, d\.z, 4, \{ colors: _dcols, kind: 'build', restMode: true, lifeMin: 8, lifeMax: 10,/.test(HTML)
  && /FX\.debrisBurst\(d\.x, _by \+ Math\.min\(d\.h \* 0\.45, 2\.3\), d\.z, 14, \{ colors: _dcols, kind: 'build', restMode: true, lifeMin: 6, lifeMax: 9,/.test(HTML)
  && /const mm = _dms\[i\] && _dms\[i\]\.material;/.test(HTML));
chk('源码：destroyVehicle 接入碎片 —— 22 块金属碎片 + 4 块大件残骸；PC 3~5s / 手机 2~3s，kind=vehicle、restMode=false，含队色/吉普棕绿配色',
  /FX\.debrisBurst\(x, y \+ 1\.05, z, 22, \{ colors: _vcols, kind: 'vehicle', restMode: false, lifeMin: this\.isTouch \? 2 : 3, lifeMax: this\.isTouch \? 3 : 5,/.test(HTML)
  && /FX\.debrisBurst\(x, y \+ 0\.75, z, 4, \{ colors: _vcols, kind: 'vehicle', restMode: false, lifeMin: this\.isTouch \? 2 : 3\.2, lifeMax: this\.isTouch \? 3 : 4\.6,/.test(HTML)
  && /if \(v\.ownerTeam != null && v\.ownerTeam >= 0 && G\.teamHex\) _vcols\.push\(G\.teamHex\(v\.ownerTeam\)\);/.test(HTML));

// ---------- B. 运行时 ----------
const b = await launch({ width: 1280, height: 720 });
const ev = b.ev, wait = b.wait;
try {
  await b.nav(url);
  for (let i = 0; i < 300; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
  chk('启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

  // B1. 池初始化 + 建筑破坏碎片
  const a = J(await ev(`JSON.stringify((()=>{
    const g = G.Game, FX = G.Effects, o = {};
    g.startBattle({ mode: 'armor', mapId: 'armorfield', diff: 1, ranked: false, training: false });
    g.paused = true; g.subState = 'playing'; g.countdown = 0; g.playerLocked = false; g.frozenAI = true;
    o.isInst = !!(FX.debrisIM && FX.debrisIM.isInstancedMesh);
    o.slots = FX.debris ? FX.debris.length : -1;
    o.count = FX.debrisIM ? FX.debrisIM.count : -1;
    o.imColor = !!(FX.debrisIM && FX.debrisIM.instanceColor);
    o.frustum = FX.debrisIM ? FX.debrisIM.frustumCulled : null;
    o.isBox = !!(FX.debrisIM && FX.debrisIM.geometry && FX.debrisIM.geometry.type === 'BoxGeometry');
    o.sceneHas = !!(FX.debrisIM && FX.debrisIM.parent === g.scene);
    o.initActive = FX.debris.filter(d => d.active).length;
    const m0 = new THREE.Matrix4(), p0 = new THREE.Vector3(), q0 = new THREE.Quaternion(), s0 = new THREE.Vector3();
    FX.debrisIM.getMatrixAt(0, m0); m0.decompose(p0, q0, s0);
    o.initScale = +s0.x.toFixed(3); o.initY = +p0.y.toFixed(1);
    const list = g.map.destructibles || [];
    o.dlist = list.length;
    const b = list.find(d => d.alive && d.kind === 'building' && !d.boom) || list.find(d => d.alive && d.kind === 'building');
    if (!b) { o.noB = 1; o.kinds = list.map(d => d.kind); return o; }
    o.bKind = b.kind; o.bName = b.name; o.bCols = b.cols.length;
    o.bX = +b.x.toFixed(2); o.bZ = +b.z.toFixed(2); o.bW = b.w; o.bD = b.d; o.bH = b.h;
    const colBefore = g.map.colliders.length;
    g.destroyDestructible(b, null);
    o.colDiff = g.map.colliders.length - colBefore;
    const saveAfterDestroy = JSON.stringify(G.S);
    o.saveHasDebris = /debris|碎片/.test(saveAfterDestroy);
    const act = FX.debris.filter(d => d.active);
    o.actB = act.length;
    o.bAllBuild = act.every(d => d.kind === 'build' && d.restMode === true);
    o.bRestMin = +Math.min.apply(null, act.map(d => d.rest)).toFixed(2);
    o.bRestMax = +Math.max.apply(null, act.map(d => d.rest)).toFixed(2);
    o.bRest6to10 = act.every(d => d.rest >= 6 && d.rest <= 10.001);
    o.bLanded0 = act.filter(d => d.landed).length;
    o.bAbove0 = act.filter(d => d.y > d.floor + 0.05).length;
    o.bSizes = [+Math.min.apply(null, act.map(d => d.sx)).toFixed(2), +Math.max.apply(null, act.map(d => d.sx)).toFixed(2)];
    o.bColors = new Set(act.map(d => d.color)).size;
    if (act[0]) {
      const idx = FX.debris.indexOf(act[0]); FX.debrisIM.getMatrixAt(idx, m0); m0.decompose(p0, q0, s0);
      o.firstScale = +s0.x.toFixed(2); o.firstSx = +act[0].sx.toFixed(2);
      o.firstPos = [+p0.x.toFixed(1), +p0.y.toFixed(1), +p0.z.toFixed(1)];
    }
    // 模拟 3.2s 物理
    let err = null; try { for (let i = 0; i < 192; i++) FX.update(1 / 60); } catch (e) { err = String(e); }
    o.err = err;
    const act2 = FX.debris.filter(d => d.active);
    o.actAfter3 = act2.length;
    o.landed3 = act2.filter(d => d.landed).length;
    o.bounced = act2.filter(d => d.bounces > 0).length;
    o.minT = +Math.min.apply(null, act2.map(d => d.t)).toFixed(2);
    o.maxT = +Math.max.apply(null, act2.map(d => d.t)).toFixed(2);
    o.groundOk = act2.filter(d => d.landed).every(d => d.y >= d.floor + d.sy * 0.42 - 0.02);
    o.spreadOk = act2.some(d => Math.hypot(d.x - b.x, d.z - b.z) > 0.4);
    o.saveStable = JSON.stringify(G.S) === saveAfterDestroy;
    // 确定性淡出与到期回收：挑一块已落地碎片
    const d0 = act2.find(d => d.landed);
    if (d0) {
      const si = FX.debris.indexOf(d0);
      d0.t = d0.rest + d0.fade * 0.5;
      FX.update(0.001);
      FX.debrisIM.getMatrixAt(si, m0); m0.decompose(p0, q0, s0);
      o.fadeRatio = +(s0.x / d0.sx).toFixed(2);
      d0.t = d0.rest + d0.fade + 0.05;
      FX.update(0.001);
      FX.debrisIM.getMatrixAt(si, m0); m0.decompose(p0, q0, s0);
      o.expiredActive = d0.active; o.expiredScale = +s0.x.toFixed(3);
    }
    // 剩余全部按到期回收，矩阵应全部归零
    FX.debris.forEach(d => { if (d.active) { d.landed = true; d.t = d.rest + d.fade + 0.5; } });
    FX.update(0.02);
    o.allGone = FX.debris.every(d => !d.active);
    let nz = 0;
    for (let i = 0; i < FX.debris.length; i++) { FX.debrisIM.getMatrixAt(i, m0); m0.decompose(p0, q0, s0); if (s0.x > 0.001 || s0.y > 0.001 || s0.z > 0.001) nz++; }
    o.zeroMats = nz;
    return o;
  })())`));
  chk('运行时：FX.debris 池 72 槽、单 InstancedMesh(BoxGeometry) 带 instanceColor、frustumCulled=false、已挂入场景；初始全部空闲且矩阵缩放为 0',
    a.isInst && a.slots === 72 && a.count === 72 && a.imColor && a.frustum === false && a.isBox && a.sceneHas && a.initActive === 0 && a.initScale === 0 && a.initY < -50, a);
  chk('运行时：装甲图摧毁一栋建筑生成 28 块碎片（24 墙块 + 4 残骸），全部 kind=build/restMode=true，停留时间均在 6~10s；生成时位于地面以上并带多种建筑配色',
    a.actB === 28 && a.bAllBuild && a.bRest6to10 && a.bRestMin >= 6 && a.bRestMax <= 10 && a.bLanded0 === 0 && a.bAbove0 === 28 && a.bColors >= 2 && a.bSizes[1] > 0.8 && a.bSizes[1] <= 2.5, a);
  chk('运行时：仅移除被毁建筑自身碰撞体（colliders 精确减少 b.cols.length，无新增碎片碰撞）；存档中无任何 debris/碎片 字段',
    a.bCols > 0 && a.colDiff === -a.bCols && a.saveHasDebris === false, a);
  chk('运行时：碎片实例矩阵已同步（首个活动槽矩阵缩放=sx 与状态一致，位置在建筑附近）',
    Math.abs(a.firstScale - a.firstSx) < 0.02 && Math.hypot(a.firstPos[0] - a.bX, a.firstPos[2] - a.bZ) < 30, a);
  chk('运行时：3.2s 物理更新无异常 —— 多数碎片落地并发生弹跳，落地后开始停留计时（t 递增且未到 6s 全部存活），不穿地',
    !a.err && a.actAfter3 === 28 && a.landed3 >= 14 && a.bounced >= 3 && a.maxT >= 0.5 && a.maxT < 6 && a.minT <= a.maxT && a.groundOk && a.spreadOk, a);
  chk('运行时：碎片停留期间存档 JSON 完全不变（不参与存档）；半程淡出按 smoothstep 缩小到约 50%，到期后 active=false 且实例矩阵缩放归零；全池到期后 72 槽矩阵全零',
    a.saveStable === true && a.fadeRatio >= 0.35 && a.fadeRatio <= 0.65 && a.expiredActive === false && a.expiredScale === 0 && a.allGone && a.zeroMats === 0, a);

  // B2. 载具爆炸碎片（PC）
  const v = J(await ev(`JSON.stringify((()=>{
    const g = G.Game, FX = G.Effects, o = {};
    g.isTouch = false; FX.reset();
    const list = g.vehicles || []; o.nveh = list.length;
    let v = list.find(x => x.alive && x.def && !x.def.fly) || list.find(x => x.alive);
    if (!v) { o.noV = 1; return o; }
    if (!v.alive) { g.respawnVehicle(v); }
    const colBefore = g.map.colliders.length;
    const saveBefore = JSON.stringify(G.S);
    const vx = v.pos.x, vy = v.pos.y, vz = v.pos.z;
    g.destroyVehicle(v, null);
    o.alive = v.alive; o.visible = v.group.visible; o.vehType = v.def.id;
    o.colDiff = g.map.colliders.length - colBefore;
    o.saveChanged = JSON.stringify(G.S) !== saveBefore;
    const act = FX.debris.filter(d => d.active);
    o.actV = act.length;
    o.vAll = act.every(d => d.kind === 'vehicle' && d.restMode === false);
    o.vRestMin = +Math.min.apply(null, act.map(d => d.rest)).toFixed(2);
    o.vRestMax = +Math.max.apply(null, act.map(d => d.rest)).toFixed(2);
    o.vRestOk = act.every(d => d.rest >= 3 && d.rest <= 5.0001);
    o.vColors = new Set(act.map(d => d.color)).size;
    o.vSpread0 = act.some(d => Math.abs(d.x - vx) > 0.1 || Math.abs(d.z - vz) > 0.1);
    o.vAbove = +Math.max.apply(null, act.map(d => d.y - vy)).toFixed(2);
    let err = null; try { for (let i = 0; i < 20; i++) FX.update(1 / 60); } catch (e) { err = String(e); }
    o.err = err;
    const actA = FX.debris.filter(d => d.active);
    o.flyMax = +Math.max.apply(null, actA.map(d => d.y - d.floor)).toFixed(2);
    o.moved = actA.filter(d => Math.hypot(d.x - vx, d.z - vz) > 0.3).length;
    try { for (let i = 0; i < 240; i++) FX.update(1 / 60); } catch (e) { o.err2 = String(e); }
    const actB = FX.debris.filter(d => d.active);
    o.landedV = actB.filter(d => d.landed).length;
    o.bouncedV = actB.filter(d => d.bounces > 0).length;
    o.after4s = actB.length;
    // 3~5s 计时：4.34s 总时长时所有碎片 t 约 4.34s，仍有部分 4.x~5.x 存活或正在淡出；跑满 7s 全部回收
    for (let i = 0; i < 180; i++) FX.update(1 / 60);
    o.after7s = FX.debris.filter(d => d.active).length;
    let nz = 0; const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    for (let i = 0; i < FX.debris.length; i++) { FX.debrisIM.getMatrixAt(i, m); m.decompose(p, q, s); if (s.x > 0.001) nz++; }
    o.zeroMatsV = nz;
    return o;
  })())`));
  chk('运行时：摧毁地面载具（destroyVehicle）生成 26 块 vehicle 碎片（22+4），restMode=false、存活 3~5s；保留爆炸后 v.alive=false / group.visible=false，不新增/移除碰撞体',
    !v.noV && v.actV === 26 && v.vAll && v.vRestMin >= 3 && v.vRestMax <= 5 && v.vRestOk && v.alive === false && v.visible === false && v.colDiff === 0, v);
  chk('运行时：载具碎片从车体位置向上向外爆射（初速带离 >0.1m、高度高于车身），颜色含多种金属/车队色；0.33s 后仍在空中飞散并远离车体',
    v.vSpread0 && v.vAbove > 0.2 && v.vColors >= 3 && !v.err && v.flyMax > 0.2 && v.moved >= 10 && v.saveChanged === false, v);
  chk('运行时：载具碎片 4s 内落地弹跳，7s 内随 3~5s 存活期结束全部缩小淡出回收、72 槽矩阵归零，全程无异常',
    v.landedV >= 8 && v.bouncedV >= 3 && v.after4s > 0 && v.after7s === 0 && v.zeroMatsV === 0 && !v.err && !v.err2, v);

  // B3. 手机端减半/上限/回收最旧 + 手机载具寿命
  const mob = J(await ev(`JSON.stringify((()=>{
    const g = G.Game, FX = G.Effects, o = {};
    g.isTouch = true; FX.reset();
    o.r1 = FX.debrisBurst(0, 1, 0, 20, { colors: [0x888888], kind: 'build', restMode: true, lifeMin: 6, lifeMax: 10, speed: 1, upMin: 0.2, upMax: 0.3 });
    o.a1 = FX.debris.filter(d => d.active).length;
    o.r2 = FX.debrisBurst(0, 1, 0, 60, { colors: [0x888888], kind: 'build', restMode: true, lifeMin: 6, lifeMax: 10, speed: 1, upMin: 0.2, upMax: 0.3 });
    o.a2 = FX.debris.filter(d => d.active).length;
    // 标记最早生成槽（seq 最小）
    FX.debris[7].seq = 1; FX.debris[7].x = 123;
    o.r3 = FX.debrisBurst(0, 1, 0, 4, { colors: [0x888888], kind: 'build', restMode: true, lifeMin: 6, lifeMax: 10, speed: 0.1, upMin: 0.1, upMax: 0.2 });
    o.a3 = FX.debris.filter(d => d.active).length;
    o.slot7 = { active: FX.debris[7].active, x: +FX.debris[7].x.toFixed(2), seq: FX.debris[7].seq };
    o.maxSeq = Math.max.apply(null, FX.debris.map(d => d.seq));
    o.keepCap = o.a2 === 40 && o.r2 === 30 && o.r3 === 2 && o.a3 === 40;
    o.recycled = FX.debris[7].active && FX.debris[7].x !== 123 && FX.debris[7].seq > 40;
    // 手机载具摧毁：数量减半 13 块、寿命 2~3s
    FX.reset();
    const v = (g.vehicles || []).find(x => x.alive && x.def && !x.def.fly) || (g.vehicles || []).find(x => x.alive);
    if (v) {
      if (!v.alive) g.respawnVehicle(v);
      g.destroyVehicle(v, null);
      const act = FX.debris.filter(d => d.active);
      o.actVm = act.length;
      o.vmRestMin = +Math.min.apply(null, act.map(d => d.rest)).toFixed(2);
      o.vmRestMax = +Math.max.apply(null, act.map(d => d.rest)).toFixed(2);
      o.vmLifeOk = act.every(d => d.rest >= 2 && d.rest <= 3.0001);
      o.vmKind = act.every(d => d.kind === 'vehicle' && d.restMode === false);
    } else o.noV2 = 1;
    g.isTouch = false;
    return o;
  })())`));
  chk('运行时：手机端碎片数量减半（20→10、60→30）、同屏上限 40；满池后再喷发 2 块时回收 seq 最小槽位、总数保持 40 不越界',
    mob.r1 === 10 && mob.a1 === 10 && mob.r2 === 30 && mob.a2 === 40 && mob.keepCap && mob.r3 === 2 && mob.recycled && mob.slot7.active && mob.slot7.x !== 123 && mob.maxSeq > 40, mob);
  chk('运行时：手机端摧毁载具碎片减半（26→13）、存活时间 2~3s，kind=vehicle/restMode=false',
    !mob.noV2 && mob.actVm === 13 && mob.vmKind && mob.vmLifeOk && mob.vmRestMin >= 2 && mob.vmRestMax <= 3.001, mob);

  // B4. 切图清空 + 水面碎片
  const w = J(await ev(`JSON.stringify((()=>{
    const g = G.Game, FX = G.Effects, o = {};
    FX.reset();
    FX.debrisBurst(5, 2, 5, 10, { colors: [0x888888], kind: 'build', restMode: true, lifeMin: 6, lifeMax: 10, speed: 2 });
    o.beforeSwitch = FX.debris.filter(d => d.active).length;
    g.startBattle({ mode: 'tdm', mapId: 'riverbend', diff: 1, ranked: false, training: false });
    g.paused = true; g.subState = 'playing'; g.countdown = 0; g.playerLocked = false; g.frozenAI = true;
    o.afterSwitch = FX.debris.filter(d => d.active).length;
    const m0 = new THREE.Matrix4(), p0 = new THREE.Vector3(), q0 = new THREE.Quaternion(), s0 = new THREE.Vector3();
    let nz = 0;
    for (let i = 0; i < FX.debris.length; i++) { FX.debrisIM.getMatrixAt(i, m0); m0.decompose(p0, q0, s0); if (s0.x > 0.001) nz++; }
    o.zeroAfterSwitch = nz;
    const map = g.map, cx = map.terrainInfo.riverCx(10);
    o.wy = map.waterY;
    const made = FX.debrisBurst(cx, 2.2, 10, 4, { colors: [0x335577], kind: 'vehicle', restMode: false, lifeMin: 10, lifeMax: 10, speed: 0.4, upMin: 0.2, upMax: 0.3, spread: 0, dust: true });
    o.madeW = made;
    const act = FX.debris.filter(d => d.active);
    o.waterFlags = act.filter(d => d.water).length;
    o.floorsOk = act.every(d => d.floor <= map.waterY + 0.05 && d.floor >= map.waterY - 0.2);
    let maxRip = 0, err = null;
    try { for (let i = 0; i < 90; i++) { FX.update(1 / 60); const r = FX.ripples.filter(q => q.active).length; if (r > maxRip) maxRip = r; } } catch (e) { err = String(e); }
    o.maxRip = maxRip; o.err = err;
    o.landedW = FX.debris.filter(d => d.active && d.landed).length;
    o.waterAfter = FX.debris.filter(d => d.active).every(d => d.water);
    return o;
  })())`));
  chk('运行时：切换地图/重开（startBattle riverbend）立即清空全部碎片，72 槽矩阵归零',
    w.beforeSwitch === 10 && w.afterSwitch === 0 && w.zeroAfterSwitch === 0, w);
  chk('运行时：河面碎片判定入水（water=true、落点贴近水面/河床）并触发涟漪，落地后仍在原水面上，无异常',
    w.madeW === 4 && w.waterFlags === 4 && w.floorsOk && w.maxRip >= 1 && w.landedW >= 3 && w.waterAfter && !w.err, w);

  // B5. 实机截图（建筑 + 载具同时爆炸碎片飞散）
  const okShot = await ev(`(async()=>{
    const g = G.Game, FX = G.Effects;
    g.isTouch = false;
    g.startBattle({ mode: 'armor', mapId: 'armorfield', diff: 1, ranked: false, training: false });
    g.paused = false; g.subState = 'playing'; g.countdown = 0; g.playerLocked = false; g.frozenAI = true;
    const map = g.map, p = g.player;
    const b = map.destructibles.find(d => d.alive && d.kind === 'building' && !d.boom) || map.destructibles.find(d => d.alive && d.kind === 'building');
    const v = (g.vehicles || []).find(x => x.alive && x.def && !x.def.fly);
    const bx = b ? b.x : p.pos.x, bz = b ? b.z : p.pos.z;
    const px = bx + 11, pz = bz + 11;
    p.pos.set(px, G.groundY(map, px, pz, 4), pz); p.yaw = Math.atan2(px - bx, pz - bz); p.pitch = 0.02; p.onGround = true; p.vy = 0; p.alive = true;
    G.S.settings.thirdPerson = false;
    if (v) { v.pos.set(bx + 3, G.groundY(map, bx + 3, bz - 2, 4) + 0.2, bz - 2); v.group.position.copy(v.pos); }
    await new Promise(r => setTimeout(r, 320));
    if (b) g.destroyDestructible(b, null);
    if (v) g.destroyVehicle(v, null);
    await new Promise(r => setTimeout(r, 400));
    g.paused = true;
    return { active: FX.debris.filter(d => d.active).length, hasB: !!b, hasV: !!v };
  })()`);
  await b.shot(DIR + 't230_armorfield_debris_pc.png');
  chk('实机循环：装甲图建筑 + 载具同时摧毁后碎片飞散截图生成（>=40 块活动碎片），无新增脚本错误',
    okShot && okShot.hasB && okShot.hasV && okShot.active >= 40 && b.errors.length === 0, { okShot, errs: b.errors.slice(0, 3) });

  console.log(`\n[${fail ? 'FAIL' : 'PASS'}] t230_batch189: ${pass}/${pass + fail} pass, ${fail} fail`);
  if (fail) { console.log('失败项：', fails); process.exitCode = 1; }
} catch (e) {
  console.error('测试异常：', e);
  process.exitCode = 1;
} finally {
  await b.close();
}
