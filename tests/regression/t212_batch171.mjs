// 第 171 批（v94.77）：载具轮胎与履带前进/后退均可见转动 —— 车轮花纹轮辐细节、InstancedMesh 可动履带齿块、Tunguska 旋转链轮、按有符号速度正反转动画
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

chk('源码：车轮花纹轮辐细节 + 旧分支车轮挂件 + 可动履带 InstancedMesh（_trackLoopSpec/_poseTrackState）+ 有符号速度动画 helper 接入 updateVehicles',
  /function _buildWheelDetailGeo\(\)/.test(HTML) && /const _WHEEL_DETAIL_GEO = _buildWheelDetailGeo\(\);/.test(HTML)
  && /det\.userData\.wheelDetail = 1; g\.add\(det\);/.test(HTML) && /function _attachLegacyWheelDetail\(wm\)/.test(HTML)
  && /_attachLegacyWheelDetail\(wm\)/.test(HTML)
  && /function _trackLoopSpec\(len, yBot, yTop\)/.test(HTML) && /function _poseTrackState\(tr\)/.test(HTML)
  && /new THREE\.InstancedMesh\(UNIT_BOX, mat, N\)/.test(HTML) && /inst\.userData\.noLod = true; inst\.userData\.trackBelt = true;/.test(HTML)
  && /function _animateVehicleRoll\(v, dt\)/.test(HTML) && /tr\.phase = \(tr\.phase \+ ds\) % tr\.L;/.test(HTML)
  && /sp\.rotation\.x -= ds \* \(2 \/ Math\.max\(0\.25, d\)\);/.test(HTML)
  && /G\.animateVehicleRoll\(v, dt\);   \/\/ 第 171 批/.test(HTML)
  && /if \(c\.spinners\) c\.spinners\.push\(sp\);/.test(HTML));

const b = await launch({ width: 1280, height: 720, mobile: false });
const ev = b.ev, wait = b.wait;
try {
  await b.nav(url);
  for (let i = 0; i < 260; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
  chk('启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  const d = J(await ev(`JSON.stringify((()=>{
    const defOf = id => G.VEHICLES.find(v => v.id === id);
    const inspect = (id, team) => {
      const built = G.Game.buildVehicleMesh(defOf(id), team), grp = built.group;
      let meshes = 0, maps = 0, details = 0, wheelWithDetail = 0;
      grp.traverse(o => {
        if (!o.isMesh) return; meshes++;
        if (o.material && o.material.map) maps++;
        if (o.userData && o.userData.wheelDetail) details++;
      });
      for (const w of built.wheels) {
        if (w.userData && w.userData.wheelDetail) { wheelWithDetail++; continue; }
        if (w.children && w.children.some(c => c.userData && c.userData.wheelDetail)) wheelWithDetail++;
      }
      const tracks = (built.tracks || []).map(t => ({
        inst: !!t.inst.isInstancedMesh, n: t.N, L: +t.L.toFixed(2), dyn: t.inst.instanceMatrix && t.inst.instanceMatrix.usage === THREE.DynamicDrawUsage,
        noLod: !!t.inst.userData.noLod, map: !!(t.inst.material && t.inst.material.map),
        w: +t.w.toFixed(3), h: t.h, d: t.d, phase: t.phase
      }));
      return { model: G.vehicleFactionModel(defOf(id), team).model, wheels: built.wheels.length, wheelWithDetail, details, meshes, maps,
        tracks, trackMeta: grp.userData.track || null, spinners: (built.spinners || []).length,
        spinGeo: (built.spinners || []).map(s => { let n = 0; s.traverse(o => { if (o.isMesh) n++; }); return { n, d: s.userData.wheelD, sp: !!s.userData.sprocket }; }) };
    };
    const out = {};
    const ids = ['tank', 'apc', 'spaa', 'jeep', 'ifv', 'mlrs', 'heli', 'jet'];
    for (const id of ids) for (const team of [0, 1]) out[id + '_' + team] = inspect(id, team);
    // 记录一辆 M1A2 与 Tunguska、CV-90 用于动画验证
    const m1 = G.Game.buildVehicleMesh(defOf('tank'), 0);
    const tg = G.Game.buildVehicleMesh(defOf('spaa'), 1);
    const cv = G.Game.buildVehicleMesh(defOf('ifv'), 0);
    const matSnap = (inst, idx) => { const m = new THREE.Matrix4(); inst.getMatrixAt(idx, m); return Array.from(m.elements); };
    const maxDiff = (a, b) => { let mx = 0; for (let i = 0; i < a.length; i++) mx = Math.max(mx, Math.abs(a[i] - b[i])); return mx; };
    const diffMod = (a, b, L) => { let x = a - b; while (x > L / 2) x -= L; while (x < -L / 2) x += L; return x; };
    const anim = {};
    // 1) M1A2 前进（车头 -Z，vz<0）
    const vel = (v, x, z) => { v.vel.x = x; v.vel.z = z; };
    const tv = { yaw: 0, vel: { x: 0, z: 0 }, parts: m1 };
    const w = m1.wheels[0], tr = m1.tracks[0];
    const r0 = w.rotation.x, p0 = tr.phase, mat0 = matSnap(tr.inst, 0);
    vel(tv, 0, -5); G.animateVehicleRoll(tv, 0.1);          // ds = +0.5m 前进
    const rF = w.rotation.x - r0, pF = diffMod(tr.phase, p0, tr.L), matF = matSnap(tr.inst, 0);
    anim.fwd = { rF: +rF.toFixed(4), pF: +pF.toFixed(4), expectR: +(-0.5 * 2 / w.userData.wheelD).toFixed(4), matMoved: +maxDiff(mat0, matF).toFixed(4) };
    // 2) 倒车（vz>0）
    const r1 = w.rotation.x, p1 = tr.phase;
    vel(tv, 0, 5); G.animateVehicleRoll(tv, 0.1);           // ds = -0.5m 倒车
    const rR = w.rotation.x - r1, pR = diffMod(tr.phase, p1, tr.L), matB = matSnap(tr.inst, 0);
    anim.rev = { rR: +rR.toFixed(4), pR: +pR.toFixed(4), matBack: +maxDiff(mat0, matB).toFixed(5) };
    // 3) 停车不动
    const r2 = w.rotation.x, p2 = tr.phase, matS = matSnap(tr.inst, 0);
    vel(tv, 0, 0); G.animateVehicleRoll(tv, 0.1);
    anim.stop = { dr: +(w.rotation.x - r2).toFixed(6), dp: +diffMod(tr.phase, p2, tr.L).toFixed(6), dm: +maxDiff(matS, matSnap(tr.inst, 0)).toFixed(6) };
    // 4) 车头转向 90° 后前进（局部前向世界 -X）：旋转按局部有符号速度计算
    tv.yaw = Math.PI / 2; const r3 = w.rotation.x, p3 = tr.phase;
    vel(tv, -5, 0); G.animateVehicleRoll(tv, 0.1);
    anim.yaw = { dr: +(w.rotation.x - r3).toFixed(4), dp: +diffMod(tr.phase, p3, tr.L).toFixed(4) };
    // 5) Tunguska 链轮（4 个独立旋转组）与履带齿块同向
    const tv2 = { yaw: 0, vel: { x: 0, z: -4 }, parts: tg };
    const sp0 = tg.spinners.map(s => s.rotation.x), tp0 = tg.tracks[0].phase;
    G.animateVehicleRoll(tv2, 0.1);
    const spF = tg.spinners.map((s, i) => +(s.rotation.x - sp0[i]).toFixed(4)), tpF = +diffMod(tg.tracks[0].phase, tp0, tg.tracks[0].L).toFixed(4);
    const spMid = tg.spinners.map(s => s.rotation.x), tpMid = tg.tracks[0].phase;
    vel(tv2, 0, 4); G.animateVehicleRoll(tv2, 0.1);
    const spR = tg.spinners.map((s, i) => +(s.rotation.x - spMid[i]).toFixed(4)), tpR = +diffMod(tg.tracks[0].phase, tpMid, tg.tracks[0].L).toFixed(4);
    anim.tg = { spF, spR, tpF, tpR };
    // 6) CV-90 旧分支：主轮 Mesh 子挂花纹随 rotation.x 正反转
    const tv3 = { yaw: 0, vel: { x: 0, z: -5 }, parts: cv };
    const cw = cv.wheels[0], cr0 = cw.rotation.x; G.animateVehicleRoll(tv3, 0.1);
    const crF = +(cw.rotation.x - cr0).toFixed(4); const cr1 = cw.rotation.x;
    vel(tv3, 0, 5); G.animateVehicleRoll(tv3, 0.1);
    anim.cv = { crF, crR: +(cw.rotation.x - cr1).toFixed(4), childDetail: !!(cw.children && cw.children[0] && cw.children[0].userData.wheelDetail) };
    return { out, anim };
  })())`));

  const o = d.out, A = d.anim;
  chk('轮组结构保持：8 类载具两派轮组数不变（坦克16 / APC8 / 防空10 / 吉普8 / 步战12 / 火箭炮12 / 武直0 / 战机0）',
    o.tank_0.wheels === 16 && o.tank_1.wheels === 16 && o.apc_0.wheels === 8 && o.apc_1.wheels === 8
    && o.spaa_0.wheels === 10 && o.spaa_1.wheels === 10 && o.jeep_0.wheels === 8 && o.jeep_1.wheels === 8
    && o.ifv_0.wheels === 12 && o.ifv_1.wheels === 12 && o.mlrs_0.wheels === 12 && o.mlrs_1.wheels === 12
    && o.heli_0.wheels === 0 && o.heli_1.wheels === 0 && o.jet_0.wheels === 0 && o.jet_1.wheels === 0, o);
  chk('所有地面轮式/履带载具的轮胎均有可见细节（共享无贴图花纹+轮辐，maps=0）：坦克16 / APC8 / LAV-AD8主轮 / Tunguska10 / 吉普4主轮 / 步战6 / 火箭炮6',
    o.tank_0.details >= 16 && o.tank_1.details >= 16 && o.apc_0.details >= 8 && o.apc_1.details >= 8
    && o.spaa_0.details >= 8 && o.spaa_1.details >= 10 && o.jeep_0.details >= 4 && o.jeep_1.details >= 4
    && o.ifv_0.details >= 6 && o.ifv_1.details >= 6 && o.mlrs_0.details >= 6 && o.mlrs_1.details >= 6
    && o.tank_0.maps === 0 && o.spaa_1.maps === 0 && o.jeep_0.maps === 0 && o.ifv_0.maps === 0
    && o.tank_0.wheelWithDetail >= 16 && o.ifv_0.wheelWithDetail >= 6 && o.mlrs_0.wheelWithDetail >= 6 && o.spaa_0.wheelWithDetail >= 8, o);
  chk('履带可动化：M1A2 / T-90 / Tunguska 两侧各 1 个 InstancedMesh（≥24 齿，DynamicDrawUsage，无贴图、不参与 LOD 烘焙），元数据 animated=true 与既有宽度/链轮参数保留',
    ['tank_0', 'tank_1', 'spaa_1'].every(k => o[k].tracks.length === 2 && o[k].tracks.every(t => t.inst && t.n >= 24 && t.dyn && t.noLod && !t.map && t.phase === 0))
    && o.tank_0.trackMeta.style === 'continuous-cleats' && o.tank_0.trackMeta.loop === true && o.tank_0.trackMeta.cleats === true && o.tank_0.trackMeta.animated === true
    && o.spaa_1.trackMeta.width === 0.46 && o.spaa_1.trackMeta.spockets === 2 && o.spaa_1.trackMeta.sprocketTeeth === 8 && o.spaa_1.trackMeta.roadWheels === 5
    && o.apc_0.tracks.length === 0 && o.jeep_0.tracks.length === 0 && o.ifv_0.tracks.length === 0, { t: o.tank_0, sp: o.spaa_1 });
  chk('Tunguska 前后 8 齿链轮改为独立旋转组（4 组，均合批保留 wheelD=0.52），LAV-AD / 坦克无额外链轮组',
    o.spaa_1.spinners === 4 && o.spaa_1.spinGeo.every(g => g.n >= 2 && g.d === 0.52 && g.sp)
    && o.spaa_0.spinners === 0 && o.tank_0.spinners === 0 && o.tank_1.spinners === 0, { sp: o.spaa_1.spinners, g: o.spaa_1.spinGeo });
  chk('M1A2 前进时轮组反向滚转（Δrot=-1.5625，正好 2·ds/轮径）且履带齿块沿底缘前进并实际移动矩阵（Δphase=+0.5）',
    A.fwd.rF < -1.5 && Math.abs(A.fwd.rF - A.fwd.expectR) < 0.01 && Math.abs(A.fwd.pF - 0.5) < 0.001 && A.fwd.matMoved > 0.1, A.fwd);
  chk('M1A2 倒车时轮组正向反转（Δrot>0）且履带齿块反向回退（Δphase=-0.5），齿块矩阵精确还原',
    A.rev.rR > 1.5 && Math.abs(A.rev.rR + A.fwd.rF) < 0.01 && Math.abs(A.rev.pR + 0.5) < 0.001 && A.rev.matBack < 1e-4, A.rev);
  chk('停车时轮组/履带完全静止；车头转 90° 后前进仍按局部前向（世界 -X）正确正转 +0.5m',
    A.stop.dr === 0 && A.stop.dp === 0 && A.stop.dm === 0 && A.yaw.dr < -1.5 && Math.abs(A.yaw.dp - 0.5) < 0.001, { stop: A.stop, yaw: A.yaw });
  chk('Tunguska 链轮 4 组前进负转 / 倒车正转，且与履带齿块（+0.4 / -0.4）方向一致',
    A.tg.spF.every(v => v < -1.4) && A.tg.spR.every(v => v > 1.4) && Math.abs(A.tg.tpF - 0.4) < 0.001 && Math.abs(A.tg.tpR + 0.4) < 0.001, A.tg);
  chk('旧分支 CV-90：轮子 Mesh 子挂花纹随父级 rotation.x 正反转（前进负转 / 倒车正转）',
    A.cv.childDetail && A.cv.crF < -0.85 && Math.abs(A.cv.crF + 0.8929) < 0.01 && A.cv.crR > 0.85, A.cv);

  // 实机战斗内 updateVehicles 钩子验证（坦克手动前进/倒车各跑一帧）
  const live = J(await ev(`JSON.stringify((()=>{
    const g = G.Game; g.startBattle({ mode:'armor', mapId:'armorfield', diff:1, ranked:false, training:false });
    g.frozenAI = true; g.subState = 'playing'; g.countdown = 0; g.playerLocked = false; g.paused = false;
    const v = (g.vehicles || []).find(x => x.def && x.def.id === 'tank');
    const out = { tank: !!v, tracks: v && v.parts.tracks ? v.parts.tracks.length : 0, wheels: v && v.parts.wheels ? v.parts.wheels.length : 0 };
    if (v) {
      const diffMod = (a, b, L) => { let x = a - b; while (x > L / 2) x -= L; while (x < -L / 2) x += L; return x; };
      const w = v.parts.wheels[0], tr = v.parts.tracks[0];
      v.yaw = 0; v.vel.x = 0; v.vel.z = -6; const r0 = w.rotation.x, p0 = tr.phase;
      g.updateVehicles(0.05);
      out.fwd = { dr: +(w.rotation.x - r0).toFixed(4), dp: +diffMod(tr.phase, p0, tr.L).toFixed(4) };
      v.yaw = 0; v.vel.x = 0; v.vel.z = 6; const r1 = w.rotation.x, p1 = tr.phase;
      g.updateVehicles(0.05);
      out.rev = { dr: +(w.rotation.x - r1).toFixed(4), dp: +diffMod(tr.phase, p1, tr.L).toFixed(4) };
    }
    return out;
  })())`));
  chk('实机 updateVehicles：装甲战场坦克更新一帧，前进轮/履带负正响应、倒车反向响应（钩子已接入）',
    live.tank && live.tracks === 2 && live.wheels === 16 && live.fwd.dr < 0 && live.fwd.dp > 0 && live.rev.dr > 0 && live.rev.dp < 0,
    live);

  // 截图：M1A2 + Tunguska 轮履细节合影；Tunguska 履带侧视特写
  await ev(`(()=>{
    const g = G.Game; g.paused = true;
    const ui = document.getElementById('ui'), lf = document.getElementById('lensFx');
    if (ui) ui.style.display = 'none'; if (lf) lf.style.display = 'none';
    const sc = new THREE.Scene(); sc.background = new THREE.Color(0x1b242c);
    sc.add(new THREE.HemisphereLight(0xbcc8d8, 0x3a423e, 0.78));
    sc.add(new THREE.AmbientLight(0x9aa6b2, 0.18));
    const key = new THREE.DirectionalLight(0xfff1dc, 0.95); key.position.set(-4, 9, 7); sc.add(key);
    const rim = new THREE.DirectionalLight(0x8fc7ff, 0.32); rim.position.set(5, 5, -6); sc.add(rim);
    const floor = new THREE.Mesh(new THREE.CylinderGeometry(30, 30, 0.2, 48), new THREE.MeshStandardMaterial({ color: 0x3d474e, roughness: 0.95, metalness: 0.02 }));
    floor.position.y = -0.1; sc.add(floor);
    const cam = new THREE.PerspectiveCamera(34, window.innerWidth / window.innerHeight, 0.05, 140);
    const grp = new THREE.Group(); sc.add(grp);
    const defOf = id => G.VEHICLES.find(v => v.id === id);
    const mk = (id, team, x, z, ry, roll) => {
      const b = g.buildVehicleMesh(defOf(id), team); b.group.position.set(x, 0, z); b.group.rotation.y = ry; grp.add(b.group);
      // 摆出转动中的姿态（轮辐大约 25° / 履带齿块偏移），静态截图也能看出花纹细节
      const fv = { yaw: 0, vel: { x: 0, z: 0 }, parts: b }; fv.vel.z = -1.3; G.animateVehicleRoll(fv, roll || 0.2);
      return b;
    };
    mk('tank', 0, -3.4, 0.15, Math.PI / 2, 0.24);           // M1A2 侧面
    mk('spaa', 1, 3.4, 0.15, Math.PI / 2, 0.22);            // Tunguska 侧面
    mk('jeep', 1, 0.0, 2.9, Math.PI / 2 - 0.25, 0.2);       // GAZ-69 前景
    cam.fov = 34; cam.aspect = window.innerWidth / window.innerHeight; cam.position.set(0.2, 2.5, 12.6); cam.lookAt(0, 0.72, 0.3); cam.updateProjectionMatrix();
    g.renderer.setRenderTarget(null); g.renderer.render(sc, cam);
    window.__t212 = { g, sc, cam, grp };
    return 1;
  })()`);
  await wait(240);
  await b.shot(DIR + 't212_wheels_tracks_pc.png');
  await ev(`(()=>{
    const T = window.__t212, { g, sc, cam, grp } = T;
    while (grp.children.length) grp.remove(grp.children[0]);
    const defOf = id => G.VEHICLES.find(v => v.id === id);
    const b = g.buildVehicleMesh(defOf('spaa'), 1); b.group.position.set(0, 0, 0); b.group.rotation.y = Math.PI / 2; grp.add(b.group);
    const fv = { yaw: 0, vel: { x: 0, z: -1.3 }, parts: b }; G.animateVehicleRoll(fv, 0.22);
    cam.fov = 28; cam.aspect = window.innerWidth / window.innerHeight; cam.position.set(0, 1.45, 8.4); cam.lookAt(0, 0.82, 0); cam.updateProjectionMatrix();
    g.renderer.setRenderTarget(null); g.renderer.render(sc, cam);
    return 1;
  })()`);
  await wait(240);
  await b.shot(DIR + 't212_tunguska_track_pc.png');
  chk('实机截图后无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
} finally { await b.close(); }
console.log(`\nRESULT: ${pass} PASS / ${fail} FAIL`);
if (fail) { console.log('FAILS: ' + fails.join(' | ')); process.exit(1); }
