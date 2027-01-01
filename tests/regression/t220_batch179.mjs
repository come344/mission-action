// 第 179 批（v94.85）：两派吉普车轮胎直径再放大、胎宽保持不变（M151 0.62→0.72 / GAZ-69 0.64→0.74，宽度均 0.36m）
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

chk('源码：M151 四轮直径 0.72 / 宽度 0.36 / 轮心 y=0.375；GAZ-69 四轮直径 0.74 / 宽度 0.36 / 轮心 y=0.385（仅改直径不改宽度）',
  /_vWheel\(grp, put, vCyl, wheels, sx \* 0\.87, 0\.375, -1\.15, 0\.72, 0\.36/.test(HTML)
  && /_vWheel\(grp, put, vCyl, wheels, sx \* 0\.87, 0\.375, -1\.15, 0\.72, 0\.36, tire, 0x70777a, true\)/.test(HTML)
  && /_vWheel\(grp, put, vCyl, wheels, sx \* 0\.87, 0\.375, 1\.15, 0\.72, 0\.36/.test(HTML)
  && /_vWheel\(grp, put, vCyl, wheels, sx \* 0\.87, 0\.375, 1\.15, 0\.72, 0\.36, tire, 0x70777a, true\)/.test(HTML)
  && /_vWheel\(grp, put, vCyl, wheels, sx \* 0\.88, 0\.385, -1\.2, 0\.74, 0\.36/.test(HTML)
  && /_vWheel\(grp, put, vCyl, wheels, sx \* 0\.88, 0\.385, -1\.2, 0\.74, 0\.36, tire, 0x70777a, true\)/.test(HTML)
  && /_vWheel\(grp, put, vCyl, wheels, sx \* 0\.88, 0\.385, 1\.2, 0\.74, 0\.36/.test(HTML)
  && /_vWheel\(grp, put, vCyl, wheels, sx \* 0\.88, 0\.385, 1\.2, 0\.74, 0\.36, tire, 0x70777a, true\)/.test(HTML)
  && !/_vWheel\(grp, put, vCyl, wheels, sx \* 0\.87, 0\.325/.test(HTML));

const b = await launch({ width: 1280, height: 720, mobile: false });
const ev = b.ev, wait = b.wait;
try {
  await b.nav(url);
  for (let i = 0; i < 260; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
  chk('启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  const d = J(await ev(`JSON.stringify((()=>{
    const defOf = id => G.VEHICLES.find(v => v.id === id);
    const inspect = (team) => {
      const built = G.Game.buildVehicleMesh(defOf('jeep'), team), grp = built.group;
      const wheels = built.wheels.map(w => {
        const tire = w.children.find(c => c.isMesh && c.geometry && Math.abs(c.rotation.z) > 1.5);
        return { x:+w.position.x.toFixed(2), y:+w.position.y.toFixed(3), z:+w.position.z.toFixed(2), D:tire?+tire.scale.x.toFixed(2):0, W:tire?+tire.scale.y.toFixed(2):0, d:w.userData.wheelD||0, hub:!!w.userData.isHub };
      });
      const main = wheels.filter(w => !w.hub);
      const allD = main.every(w => w.D === main[0].D), allW = main.every(w => w.W === 0.36), allY = main.every(w => w.y === main[0].y);
      const bottom = +(main[0].y - main[0].D / 2).toFixed(3);
      return { model:G.vehicleFactionModel(defOf('jeep'), team).model, n:wheels.length, mainN:main.length, D:main[0].D, W:main[0].W, y:main[0].y, bottom, allD, allW, allY, wheelDs:wheels.map(w=>w.d), zs:[...new Set(wheels.map(w=>w.z))] };
    };
    return { us:inspect(0), ru:inspect(1) };
  })())`));
  chk('蓝方 M151：四主轮直径 0.72m（原 0.62）、胎宽保持 0.36m、轮心 0.375、触地间隙 0.015m，轮组仍 8',
    d.us.model === 'M151 MUTT' && d.us.n === 8 && d.us.mainN === 4 && d.us.D === 0.72 && d.us.W === 0.36 && d.us.y === 0.375 && d.us.bottom === 0.015 && d.us.allD && d.us.allW && d.us.allY, d.us);
  chk('红方 GAZ-69：四主轮直径 0.74m（原 0.64）、胎宽保持 0.36m、轮心 0.385、触地间隙 0.015m，轮组仍 8',
    d.ru.model === 'GAZ-69' && d.ru.n === 8 && d.ru.mainN === 4 && d.ru.D === 0.74 && d.ru.W === 0.36 && d.ru.y === 0.385 && d.ru.bottom === 0.015 && d.ru.allD && d.ru.allW && d.ru.allY, d.ru);
  chk('轮组动画直径 wheelD 同步为 0.72 / 0.74（滚动速度按新直径换算），轮组前后位置与数量不变',
    d.us.wheelDs.every(x => Math.abs(x - 0.72) < 1e-9) && d.ru.wheelDs.every(x => Math.abs(x - 0.74) < 1e-9) && d.us.zs.length === 2 && d.ru.zs.length === 2, { us:d.us.wheelDs, ru:d.ru.wheelDs });

  // 实机两派吉普合影截图
  await ev(`(()=>{ const g = G.Game; g.startBattle({ mode:'tdm', mapId:'train', diff:0, training:true }); g.frozenAI = true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false; return 1; })()`);
  await wait(500);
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
    const mk = (team, x, z, ry) => { const b = g.buildVehicleMesh(defOf('jeep'), team); b.group.position.set(x, 0, z); b.group.rotation.y = ry; grp.add(b.group); return b; };
    mk(0, -2.7, 0.6, Math.PI + 0.5);
    mk(1, 2.7, 0.6, Math.PI - 0.5);
    cam.fov = 34; cam.aspect = window.innerWidth / window.innerHeight; cam.position.set(0.2, 3.1, 8.8); cam.lookAt(0, 0.92, 0); cam.updateProjectionMatrix();
    g.renderer.setRenderTarget(null); g.renderer.render(sc, cam);
    return 1;
  })()`);
  await wait(240);
  await b.shot(DIR + 't220_jeep_big_tires_pc.png');
  chk('实机吉普合影渲染无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
} finally { await b.close(); }
console.log(`\nRESULT: ${pass} PASS / ${fail} FAIL`);
if (fail) { console.log('FAILS: ' + fails.join(' | ')); process.exit(1); }
