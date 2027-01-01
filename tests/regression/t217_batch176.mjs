// 第 176 批（v94.82）：全地图地面 / 贴地层 Z-fighting 审计与修复
// 覆盖：armor 系列道路/跑道/熔岩/停机坪分层，医院/农田通用街区避让，缩放型大战场（resort/stadium/stormbridge/icecamp）街区与地板/浅冰/雪面分层，溪谷山镇东岸村屋台基避坡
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

chk('源码：新增通用街区禁建区 buildAvoid（农田玉米垄 / 医院停机坪），addDistrict 落位时避让',
  /B\.buildAvoid = \[\[14, 28, 2, 18\]\]/.test(HTML)
  && /B\.buildAvoid = \[\[-36\.5, -21\.5, 24, 38\]\]/.test(HTML)
  && /const avoid = this\.buildAvoid \|\| \[\];/.test(HTML)
  && /let okAvoid = true;/.test(HTML) && /if \(!okAvoid\) continue;/.test(HTML));
chk('源码：4 张缩放型大战场图 big 版禁用未缩放通用街区建筑（resort/stadium/stormbridge/icecamp）',
  /const scaledBig = big && \(meta\.id === 'resort' \|\| meta\.id === 'stadium' \|\| meta\.id === 'stormbridge' \|\| meta\.id === 'icecamp'\);/.test(HTML)
  && /meta\.id === 'amusepark' \|\| scaledBig\) \? 0 : B\.addDistrict\(meta\.id, S\)/.test(HTML));
chk('源码：装甲停机坪圆台 .11 / 黄条 .17 分层；机场跑道 .23 / 白线 .29；火山熔岩三段分层且各段首尾相接不重叠',
  /B\.addCyl\(x, z, 3\.2, 0\.11, padC, \{ kind: 'floor', noCollide: true \}\);/.test(HTML)
  && /b\.addBox\(0, -28, S - 46, 9, 0\.23, 0x4f4b45, \{ kind: 'floor', noCollide: true \}\);/.test(HTML)
  && /b\.addBox\(i \* 22, -28, 9, 0\.45, 0\.06, 0xe8e2d0, \{ kind: 'stripe', noCollide: true, y: 0\.23 \}\);/.test(HTML)
  && /\[\[-45\.125, -56, 78\.25, 6\.4\], \[45\.125, -56, 78\.25, 6\.4\], \[36, 58, 25, 6\.4\], \[59\.5, 62, 22, 6\.4\], \[77, 66, 13, 6\.4\]\]/.test(HTML)
  && /\[84, 10\]\]\.forEach\(\(q, i\) => \{/.test(HTML));
chk('源码：冰营 5 处 addBuilding 抬 baseY 0.06、浅冰第 2 片东移避让第 1 片、雪地摩托整体抬 6cm；溪谷山镇东岸村屋移至 (23.5,-21.8)',
  (HTML.match(/B\.addBuilding\(\{ baseY: 0\.06,/g) || []).length >= 5
  && /\[13, 14, 20, 10, 0xcee4ef\]/.test(HTML)
  && /addHouse\(23\.5, -21\.8, 7\.0, 6\.5, 4\.0, 0xc7b28e, roofB/.test(HTML)
  && /第 176 批：整车抬到雪面\/观测小屋地板上 6cm/.test(HTML));

// 页面内 Z-fighting 检测器：朝上三角 ny>0.9、y∈[-0.03,0.35]、面积≥0.02；无地形图检查 y∈(0.0005,0.045) 与 y=0 地面；两两近共面（|Δy|<0.045）重叠面积>0.15m²（地形图）/ >0.05 由网格细分统计
function detectZ(root, hasTerrain) {
  root.updateMatrixWorld(true);
  const va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3(), ab = new THREE.Vector3(), ac = new THREE.Vector3(), n = new THREE.Vector3();
  const tris = [];
  root.traverse(o => {
    if (!o.isMesh || !o.geometry || !o.geometry.attributes || !o.geometry.attributes.position) return;
    if (o.name === 'skyDome' || (o.userData && (o.userData.cloud || o.userData.noZScan))) return;
    const g = o.geometry, pos = g.attributes.position, idx = g.index;
    const cnt = idx ? idx.count : pos.count;
    for (let i = 0; i < cnt; i += 3) {
      const i0 = idx ? idx.getX(i) : i, i1 = idx ? idx.getX(i + 1) : i + 1, i2 = idx ? idx.getX(i + 2) : i + 2;
      va.fromBufferAttribute(pos, i0).applyMatrix4(o.matrixWorld);
      vb.fromBufferAttribute(pos, i1).applyMatrix4(o.matrixWorld);
      vc.fromBufferAttribute(pos, i2).applyMatrix4(o.matrixWorld);
      ab.subVectors(vb, va); ac.subVectors(vc, va); n.crossVectors(ab, ac);
      const len = n.length(); if (len < 1e-8) continue;
      if (n.y / len < 0.9) continue;
      const y = (va.y + vb.y + vc.y) / 3;
      if (y < -0.03 || y > 0.35) continue;
      const area = len / 2; if (area < 0.02) continue;
      const big = area > 400 && Math.abs(y) < 0.001;
      if (big) continue;
      tris.push({ id: tris.length, y, ax: va.x, az: va.z, bx: vb.x, bz: vb.z, cx: vc.x, cz: vc.z, area });
    }
  });
  const area2 = poly => { let a = 0; for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };
  const normCCW = t => { const p = [[t.ax, t.az], [t.bx, t.bz], [t.cx, t.cz]]; if (area2(p) < 0) p.reverse(); return p; };
  function clipPoly(subject, clip) {
    let out = subject;
    for (let i = 0; i < clip.length && out.length; i++) {
      const a = clip[i], b = clip[(i + 1) % clip.length];
      const inp = out; out = [];
      for (let j = 0; j < inp.length; j++) {
        const p = inp[j], q = inp[(j + 1) % inp.length];
        const sp = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
        const sq = (b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]);
        if (sp >= -1e-9) out.push(p);
        if ((sp > 1e-9 && sq < -1e-9) || (sp < -1e-9 && sq > 1e-9)) { const t = sp / (sp - sq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
      }
    }
    return out;
  }
  function triOverlap(t1, t2) {
    const p1 = normCCW(t1), p2 = normCCW(t2);
    let shared = 0;
    for (const a of p1) for (const b of p2) if (Math.abs(a[0] - b[0]) < 1e-3 && Math.abs(a[1] - b[1]) < 1e-3) shared++;
    if (shared >= 2) return 0;
    const inter = clipPoly(p1, p2);
    if (inter.length < 3) return 0;
    return Math.abs(area2(inter));
  }
  const conflicts = [];
  const agg = new Map();
  const add = (t1, t2, area, kind) => {
    const key = kind + ':' + Math.min(t1.y, t2.y).toFixed(3) + '~' + Math.max(t1.y, t2.y).toFixed(3);
    let e = agg.get(key); if (!e) { e = { key, kind, dy: Math.abs(t1.y - t2.y), count: 0, area: 0, maxA: 0, sample: null }; agg.set(key, e); }
    e.count++; e.area += area;
    if (area > e.maxA) { e.maxA = area; e.sample = [+((t1.ax + t1.bx + t1.cx) / 3).toFixed(1), +((t1.az + t1.bz + t1.cz) / 3).toFixed(1)]; }
  };
  if (!hasTerrain) for (const t of tris) if (t.y > 0.0005 && t.y < 0.045) add(t, { y: 0, ax: 0, az: 0, bx: 0, bz: 0, cx: 0, cz: 0, area: t.area }, t.area, 'ground');
  const CELL = 4, grid = new Map(), pairSeen = new Set();
  for (const t of tris) {
    const minx = Math.floor(Math.min(t.ax, t.bx, t.cx) / CELL), maxx = Math.floor(Math.max(t.ax, t.bx, t.cx) / CELL);
    const minz = Math.floor(Math.min(t.az, t.bz, t.cz) / CELL), maxz = Math.floor(Math.max(t.az, t.bz, t.cz) / CELL);
    for (let ix = minx; ix <= maxx; ix++) for (let iz = minz; iz <= maxz; iz++) { const k = ix + ',' + iz; let g = grid.get(k); if (!g) { g = []; grid.set(k, g); } g.push(t); }
  }
  for (const arr of grid.values()) {
    if (arr.length < 2) continue;
    for (let i = 0; i < arr.length; i++) for (let j = i + 1; j < arr.length; j++) {
      const t1 = arr[i], t2 = arr[j];
      if (t1 === t2) continue;
      const pk = t1.id < t2.id ? t1.id + '_' + t2.id : t2.id + '_' + t1.id;
      if (pairSeen.has(pk)) continue; pairSeen.add(pk);
      if (Math.abs(t1.y - t2.y) >= 0.045) continue;
      if (Math.max(t1.ax, t1.bx, t1.cx) <= Math.min(t2.ax, t2.bx, t2.cx) || Math.max(t2.ax, t2.bx, t2.cx) <= Math.min(t1.ax, t1.bx, t1.cx)) continue;
      if (Math.max(t1.az, t1.bz, t1.cz) <= Math.min(t2.az, t2.bz, t2.cz) || Math.max(t2.az, t2.bz, t2.cz) <= Math.min(t1.az, t1.bz, t1.cz)) continue;
      const ov = triOverlap(t1, t2);
      if (ov > 0.05) add(t1, t2, ov, 'pair');
    }
  }
  for (const e of agg.values()) conflicts.push({ key: e.key, dy: +e.dy.toFixed(3), count: e.count, area: +e.area.toFixed(1), max: +e.maxA.toFixed(1), sample: e.sample });
  conflicts.sort((a, b) => b.area - a.area);
  return { totalTris: tris.length, conflicts };
}
const DETECT_SRC = '(' + detectZ.toString() + ')';

const b = await launch({ width: 1280, height: 720, mobile: false });
const ev = b.ev, wait = b.wait;
try {
  await b.nav(url);
  for (let i = 0; i < 260; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
  chk('启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

  // 关键地图结构断言
  const st = J(await ev(`JSON.stringify((()=>{
    const out = {};
    let m = G.buildMap('resort', true); out.resortBigDistrict = m.districtPlaced; G.disposeMapGroup(m.group);
    m = G.buildMap('resort', false); out.resortBaseDistrict = m.districtPlaced; G.disposeMapGroup(m.group);
    m = G.buildMap('farmland', false); out.farmBaseDistrict = m.districtPlaced; G.disposeMapGroup(m.group);
    m = G.buildMap('hospital', false); out.hospitalDistrict = m.districtPlaced; G.disposeMapGroup(m.group);
    return out;
  })())`));
  chk('缩放大战场 resort:big 禁用通用街区建筑（districtPlaced=0），基础版仍保留街区建筑（>0）', st.resortBigDistrict === 0 && st.resortBaseDistrict > 0, st);
  chk('农田通用街区仍正常落位（>0）；医院禁建区避开停机坪后不再有街区建筑压停机坪（districtPlaced=0）', st.farmBaseDistrict > 0 && st.hospitalDistrict === 0, st);

  // 全量 62 个地图规格 Z-fighting 扫描
  const specs = J(await ev(`JSON.stringify((()=>{ const out=[]; for (const m of G.MAPS) { out.push(m.id); if (G.WAR_MAPS.includes(m.id)) out.push(m.id+':big'); } return out; })())`));
  chk('扫描规格覆盖全部地图及大战场 big 版（≥62 个规格）', specs.length >= 62, { n: specs.length });
  const bad = []; let allTris = 0;
  for (const spec of specs) {
    const [id, big] = spec.split(':');
    const o = J(await ev(`JSON.stringify((()=>{ const map = G.buildMap(${JSON.stringify(id)}, ${big === 'big'}); const hasTerrain = !!(map && (map.terrain || (map.meta && map.meta.id === 'riverbend') || ${JSON.stringify(id)} === 'riverbend')); const r = ${DETECT_SRC}(map.group, hasTerrain); G.disposeMapGroup(map.group); return r; })())`));
    allTris += o.totalTris;
    if (o.conflicts.length) bad.push({ spec, conflicts: o.conflicts.slice(0, 4) });
  }
  chk(`全量地面 Z-fighting 审计：${specs.length} 个规格、共 ${allTris} 个贴地朝上三角面，近共面重叠冲突 0 处`, bad.length === 0, bad.slice(0, 6));

  // 实机：溪谷山镇地面视角截图（验证地面/村屋台基/坡面修复后正常渲染）
  await ev(`(()=>{ const g = G.Game; g.startBattle({ mode:'tdm', mapId:'riverbend', diff:1, ranked:false, training:false, weather:'clear' });
    g.frozenAI = true; g.subState = 'playing'; g.countdown = 0; g.playerLocked = false; g.paused = false;
    const p = g.player; G.S.settings.thirdPerson = true; p.alive = true; p.hp = 100; p.spawnProtect = 0;
    p.pos.set(18, 0, -16); p.onGround = true; p.vy = 0; p.yaw = 0.6; p.pitch = -0.36;
    const ui = document.getElementById('ui'); if (ui) ui.style.display = 'none';
    const bar = document.getElementById('chatBar'); if (bar) bar.style.display = 'none';
    document.querySelectorAll('.toast').forEach(e => e.style.display = 'none'); return 1; })()`);
  await wait(600);
  await b.shot(DIR + 't217_riverbend_eastbank_pc.png');
  chk('实机渲染无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
} finally { await b.close(); }
console.log(`\nRESULT: ${pass} PASS / ${fail} FAIL`);
if (fail) { console.log('FAILS: ' + fails.join(' | ')); process.exit(1); }
