// 第 169 批（v94.75）：两派吉普轮胎放大 + 履带防空车 Tunguska 履带重做验收 + 实机截图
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

chk('源码（第 179 批更新）：M151 轮胎直径 0.72×0.36 落地 y=0.375 / GAZ-69 轮胎 0.74×0.36 落地 y=0.385 / Tunguska 改用 _vTankTrack 连续履带 + 8 齿链轮（旧双履带盒移除）',
  /_vWheel\(grp, put, vCyl, wheels, sx \* 0\.87, 0\.375, -1\.15, 0\.72, 0\.36/.test(HTML)
  && /_vWheel\(grp, put, vCyl, wheels, sx \* 0\.87, 0\.375, 1\.15, 0\.72, 0\.36/.test(HTML)
  && /_vWheel\(grp, put, vCyl, wheels, sx \* 0\.88, 0\.385, -1\.2, 0\.74, 0\.36/.test(HTML)
  && /_vWheel\(grp, put, vCyl, wheels, sx \* 0\.88, 0\.385, 1\.2, 0\.74, 0\.36/.test(HTML)
  && /_vTankTrack\(c, sx, \{ x: 1\.58, w: 0\.46, len: 4\.95, yBot: 0\.11, yTop: 0\.87, track, tread: 0x3a4146, beamW: 0\.22, beamInset: 0\.15 \}\);/.test(HTML)
  && /sprocketTeeth = 8; grp\.userData\.track\.roadWheels = 5/.test(HTML)
  && !/P\(0\.44, 0\.32, 5\.05, track, 'pillar'\)/.test(HTML) && !/P\(0\.44, 0\.18, 5\.08, track, 'pillar'\)/.test(HTML));

const b = await launch({ width: 1280, height: 720, mobile: false });
const ev = b.ev, wait = b.wait;
try {
  await b.nav(url);
  for (let i = 0; i < 240; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
  chk('启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  const d = J(await ev(`JSON.stringify((()=>{
    const defOf = id => G.VEHICLES.find(v => v.id === id);
    const inspect = (id, team) => {
      const def = defOf(id), built = G.Game.buildVehicleMesh(def, team), grp = built.group;
      let tireR = 0, tireW = 0, maxWheelR = 0, minBottom = 99, wheelY = null;
      for (const w of built.wheels) {
        let wr = 0;
        for (const c of w.children) if (c.isMesh && c.geometry) {
          const sx = +c.scale.x.toFixed(2), sy = +c.scale.y.toFixed(2);
          if (sx > tireR) { tireR = sx; tireW = sy; }
          if (sx > wr) wr = sx;
        }
        if (wr > maxWheelR) { maxWheelR = wr; wheelY = +w.position.y.toFixed(3); }
      }
      minBottom = +(wheelY - maxWheelR / 2).toFixed(3);
      let meshes = 0, verts = 0; grp.traverse(o => { if (o.isMesh) { meshes++; if (o.geometry && o.geometry.attributes && o.geometry.attributes.position) verts += o.geometry.attributes.position.count; } });
      return { model: G.vehicleFactionModel(def, team).model, wheels: built.wheels.length, tireR, tireW, wheelY, minBottom, track: grp.userData.track || null, rotor: !!built.rotor, meshes, verts };
    };
    return { m151: inspect('jeep', 0), gaz69: inspect('jeep', 1), tunguska: inspect('spaa', 1), lavad: inspect('spaa', 0) };
  })())`));
  chk('蓝方 M151：轮胎直径 0.72m / 胎宽 0.36m（第 179 批只放大直径、宽度不变），四轮落地（触地间隙 |y-r/2| ≤ 0.04）轮组仍 8',
    d.m151.model === 'M151 MUTT' && d.m151.wheels === 8 && d.m151.tireR === 0.72 && d.m151.tireW === 0.36 && Math.abs(d.m151.minBottom) <= 0.04, d.m151);
  chk('红方 GAZ-69：轮胎直径 0.74m / 胎宽 0.36m（第 179 批只放大直径、宽度不变），四轮落地（触地间隙 |y-r/2| ≤ 0.04）轮组仍 8',
    d.gaz69.model === 'GAZ-69' && d.gaz69.wheels === 8 && d.gaz69.tireR === 0.74 && d.gaz69.tireW === 0.36 && Math.abs(d.gaz69.minBottom) <= 0.04, d.gaz69);
  chk('红方 2K22 Tunguska：连续履带环 + 齿块（宽 0.46m / 上下包角 / 2 链轮×8 齿 / 5 路轮）元数据齐全，轮组仍 10、雷达保留',
    d.tunguska.model === '2K22 Tunguska' && d.tunguska.wheels === 10 && d.tunguska.rotor && d.tunguska.track
    && d.tunguska.track.style === 'continuous-cleats' && d.tunguska.track.loop === true && d.tunguska.track.cleats === true && d.tunguska.track.width === 0.46
    && d.tunguska.track.spockets === 2 && d.tunguska.track.sprocketTeeth === 8 && d.tunguska.track.roadWheels === 5 && d.tunguska.tireR >= 0.46, d.tunguska);
  chk('蓝方 LAV-AD 保持轮式 8×8（不误套履带）且轮组仍 10、雷达保留', d.lavad.model === 'LAV-AD' && d.lavad.wheels === 10 && d.lavad.rotor && !d.lavad.track, d.lavad);

  await ev(`(()=>{ const g = G.Game; g.startBattle({ mode:'tdm', mapId:'train', diff:0, training:true }); g.frozenAI = true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false; return 1; })()`);
  await wait(600);
  // 1) 三车合影：M151 + Tunguska + GAZ-69
  await ev(`(()=>{
    const g = G.Game; g.paused = true;
    const ui = document.getElementById('ui'), lf = document.getElementById('lensFx');
    if (ui) ui.style.display = 'none'; if (lf) lf.style.display = 'none';
    const sc = new THREE.Scene(); sc.background = new THREE.Color(0x1b242c);
    sc.add(new THREE.HemisphereLight(0xbcc8d8, 0x3a423e, 0.75));
    sc.add(new THREE.AmbientLight(0x9aa6b2, 0.18));
    const key = new THREE.DirectionalLight(0xfff1dc, 0.9); key.position.set(-4, 9, 7); sc.add(key);
    const rim = new THREE.DirectionalLight(0x8fc7ff, 0.28); rim.position.set(5, 5, -6); sc.add(rim);
    const floor = new THREE.Mesh(new THREE.CylinderGeometry(28, 28, 0.2, 48), new THREE.MeshStandardMaterial({ color: 0x3d474e, roughness: 0.95, metalness: 0.02 }));
    floor.position.y = -0.1; sc.add(floor);
    const cam = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.05, 140);
    const grp = new THREE.Group(); sc.add(grp);
    const defOf = id => G.VEHICLES.find(v => v.id === id);
    const mk = (id, team, x, z, ry) => { const b = g.buildVehicleMesh(defOf(id), team); b.group.position.set(x, 0, z); b.group.rotation.y = ry; grp.add(b.group); return b; };
    mk('jeep', 0, -3.25, 0.95, Math.PI + 0.55);
    mk('spaa', 1, 0, -1.45, Math.PI - 0.32);
    mk('jeep', 1, 3.25, 0.95, Math.PI - 0.55);
    cam.fov = 38; cam.aspect = window.innerWidth / window.innerHeight; cam.position.set(0.2, 3.9, 10.8); cam.lookAt(0, 1.05, -0.1); cam.updateProjectionMatrix();
    g.renderer.setRenderTarget(null); g.renderer.render(sc, cam);
    window.__t210 = { g, sc, cam, grp };
    return 1;
  })()`);
  await wait(240);
  await b.shot(DIR + 't210_vehicles_pc.png');
  // 2) Tunguska 侧面履带特写
  await ev(`(()=>{
    const T = window.__t210, { g, sc, cam, grp } = T;
    while (grp.children.length) grp.remove(grp.children[0]);
    const defOf = id => G.VEHICLES.find(v => v.id === id);
    const b = g.buildVehicleMesh(defOf('spaa'), 1); b.group.position.set(0, 0, 0); b.group.rotation.y = Math.PI / 2; grp.add(b.group);
    cam.fov = 28; cam.aspect = window.innerWidth / window.innerHeight; cam.position.set(0, 1.45, 8.4); cam.lookAt(0, 0.82, 0); cam.updateProjectionMatrix();
    g.renderer.setRenderTarget(null); g.renderer.render(sc, cam);
    return 1;
  })()`);
  await wait(240);
  await b.shot(DIR + 't210_tunguska_track_pc.png');
  chk('实机截图后无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
} finally { await b.close(); }
console.log(`\nRESULT: ${pass} PASS / ${fail} FAIL`);
if (fail) { console.log('FAILS: ' + fails.join(' | ')); process.exit(1); }
