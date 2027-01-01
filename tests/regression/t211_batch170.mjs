// 第 170 批（v94.76）：① 树木/树叶去砖块条纹（无贴图多团块低模叶簇 + 顶点色斑驳 + 随机变体/旋转/缩放/微倾）；② 溪谷山镇山坡木屋实体化（山顶平整台地 + 碰撞头顶判定改为相对角色高度，墙体不可穿行）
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

chk('源码：addTree 改用无贴图多团块叶簇（_foliageGeoVariant/_foliageVariant/_foliageMat），不再使用 pixelCone 贴图锥',
  /function _foliageGeoVariant\(seed\)/.test(HTML) && /function _foliageVariant\(i\)/.test(HTML) && /function _foliageMat\(color\)/.test(HTML)
  && /new THREE\.IcosahedronGeometry\(1, 1\)/.test(HTML) && /flatShading: true, vertexColors: true/.test(HTML)
  && /const canopy = new THREE\.Mesh\(_foliageVariant\(Math\.floor\(h1 \* 4\)\), _foliageMat\(leafColor \|\| 0x3f6b3a\)\);/.test(HTML)
  && !/const f1 = pixelCone\(leafColor/.test(HTML) && !/const f2 = pixelCone\(leafColor/.test(HTML));
chk('源码：溪谷山镇两处山顶木屋平整台地 RIVERBEND_HILL_PADS（3.35/2.8/6.0、3.3/2.8/5.2）+ 碰撞头顶判定改为相对 y',
  /const RIVERBEND_HILL_PADS = \[\[-28, -36, 3\.35, 2\.8, 6\.0\], \[35, -36, 3\.3, 2\.8, 5\.2\]\];/.test(HTML)
  && /hillPads: RIVERBEND_HILL_PADS/.test(HTML) && /typeof map\.terrainY === 'function'/.test(HTML)
  && /if \(y != null\) \{[\s\S]{0,400}?if \(\(c\.miny \|\| 0\) > y \+ 1\.15\) continue;/.test(HTML)
  && /\} else if \(\(c\.miny \|\| 0\) >= 1\.9\) continue;/.test(HTML));

const b = await launch({ width: 1280, height: 720, mobile: false });
const ev = b.ev, wait = b.wait;
try {
  await b.nav(url);
  for (let i = 0; i < 260; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
  chk('启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

  const d = J(await ev(`JSON.stringify((()=>{
    const m = G.buildMap('riverbend');
    const out = { can: { meshes: 0, noTex: 0, vcol: 0, flat: 0, tris: 0, trisPerTree: 0, mats: 0, variants: 0, varTris: [], varCol: 0, trunks: 0 }, hills: [] };
    const ms = new Set();
    const vgs = [0,1,2,3].map(i => G._foliageVariant(i));
    out.can.variants = new Set(vgs.map(g => g.uuid)).size;
    out.can.varTris = vgs.map(g => g.attributes.position.count / 3);
    out.can.varCol = vgs.filter(g => g.attributes.color && g.attributes.color.count === g.attributes.position.count).length;
    m.group.traverse(o => {
      if (o.isMesh && o.material && o.material.userData && o.material.userData.foliage) {
        out.can.meshes++;
        const mt = o.material;
        if (!mt.map) out.can.noTex++;
        if (mt.vertexColors && o.geometry.attributes.color) out.can.vcol++;
        if (mt.flatShading) out.can.flat++;
        out.can.tris += o.geometry.attributes.position.count / 3;
        ms.add(mt.uuid);
      }
    });
    out.can.mats = ms.size;
    out.can.trunks = m.colliders.filter(c => c.shape === 'cyl' && c.r >= 0.28 && c.r <= 0.62 && c.h >= 2.2).length;
    out.can.trisPerTree = out.can.trunks ? out.can.tris / out.can.trunks : 0;
    out.can.colVar = 0;
    m.group.traverse(o => {
      if (o.isMesh && o.material && o.material.userData && o.material.userData.foliage && o.geometry.attributes.color) {
        const a = o.geometry.attributes.color; let mn = 9, mx = -9;
        for (let i = 0; i < a.count; i += 3) { const v = a.getX(i); if (v < mn) mn = v; if (v > mx) mx = v; }
        if (mx - mn > 0.12) out.can.colVar++;
      }
    });
    // 两座山顶木屋：台地平整 + 墙体碰撞落地 + 行走模拟（北/西/东三面不可穿墙，南门可进）
    const walk = (from, to, y) => {
      let x = from[0], z = from[1];
      for (let i = 0; i < 320; i++) {
        const dx = to[0] - x, dz = to[1] - z, dd = Math.hypot(dx, dz);
        if (dd < 0.04) break;
        const step = Math.min(0.09, dd);
        let nx = x + dx / dd * step, nz = z + dz / dd * step;
        for (let it = 0; it < 3; it++) { const q = G.circleResolveOnce(m, 0.32, nx, nz, y); nx = q.x; nz = q.z; }
        x = nx; z = nz;
      }
      return { x: +x.toFixed(2), z: +z.toFixed(2), dist: +Math.hypot(to[0] - x, to[1] - z).toFixed(2) };
    };
    const houses = [{ x: -28, z: -36, by: 6.0, w: 4.4, d: 4.4, h: 3.2 }, { x: 35, z: -36, by: 5.2, w: 4.2, d: 4.2, h: 3.0 }];
    for (const H of houses) {
      const hw = H.w / 2, hd = H.d / 2;
      const pts = [[-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd], [-hw - 0.5, 0], [hw + 0.5, 0], [0, -hd - 0.5], [0, hd + 0.5], [0, 0]];
      let flatMax = 0; for (const [dx, dz] of pts) flatMax = Math.max(flatMax, Math.abs(m.terrainY(H.x + dx, H.z + dz) - H.by));
      const walls = m.colliders.filter(c => c.kind === 'wall' && c.minx >= H.x - hw - 0.35 && c.maxx <= H.x + hw + 0.35 && c.minz >= H.z - hd - 0.35 && c.maxz <= H.z + hd + 0.35 && Math.abs((c.miny || 0) - H.by) < 0.05);
      const roof = m.colliders.filter(c => c.kind === 'roof' && Math.abs((c.miny || 0) - (H.by + H.h)) < 0.05 && Math.abs((c.maxx - c.minx) - (H.w + 0.5)) < 0.05);
      const y = H.by;
      const paths = {
        n: walk([H.x, H.z - hd - 2.2], [H.x, H.z], y),
        w: walk([H.x - hw - 2.2, H.z], [H.x, H.z], y),
        e: walk([H.x + hw + 2.2, H.z], [H.x, H.z], y),
        s: walk([H.x, H.z + hd + 2.2], [H.x, H.z], y)
      };
      // 直接顶墙测试：从墙外贴墙推入，仍被推回墙外（不依赖整段寻路）
      const pushN = G.circleResolveOnce(m, 0.32, H.x, H.z - hd - 0.5, y);
      out.hills.push({ by: H.by, flatMax: +flatMax.toFixed(3), walls: walls.length, roof: roof.length, paths, pushN: +Math.abs(pushN.z - (H.z - hd - 0.5)).toFixed(2) });
    }
    out.padInfo = m.terrainInfo && m.terrainInfo.hillPads ? m.terrainInfo.hillPads.length : 0;
    return out;
  })())`));
  chk('树木：树冠全部无贴图（0 map）+ 顶点色叶面斑驳 + 平直着色 + 多团块低模（4 变体共享、各 480 三角面，平均 480 三角面/棵），按叶色合批保留顶点色，树干碰撞保持 ≥30',
    d.can.meshes >= 4 && d.can.meshes <= 40 && d.can.noTex === d.can.meshes && d.can.vcol === d.can.meshes && d.can.flat === d.can.meshes
    && d.can.mats >= 3 && d.can.mats <= 4 && d.can.variants === 4 && d.can.varTris.every(n => n >= 450) && d.can.varCol === 4
    && d.can.trisPerTree >= 450 && d.can.colVar >= d.can.meshes && d.can.trunks >= 30, d.can);
  const H1 = d.hills[0], H2 = d.hills[1];
  chk('山顶木屋台地：两处坡顶削平为等高实体台地（8 角点 + 中心 ±0.02m 与 baseY 一致），hillPads 元数据 2 处',
    d.padInfo === 2 && H1.flatMax <= 0.02 && H2.flatMax <= 0.02 && H1.by === 6 && H2.by === 5.2, { padInfo: d.padInfo, H1, H2 });
  chk('实体建筑：两座山顶木屋均有落地墙体碰撞（5 段/座，miny=baseY）+ 屋顶碰撞，三面推墙被挡（距中心 >1.6m）不可穿墙',
    H1.walls >= 5 && H2.walls >= 5 && H1.roof >= 1 && H2.roof >= 1
    && H1.paths.n.dist > 1.6 && H1.paths.w.dist > 1.6 && H1.paths.e.dist > 1.6 && H2.paths.n.dist > 1.6 && H2.paths.w.dist > 1.6 && H2.paths.e.dist > 1.6
    && H1.pushN >= 0.05 && H2.pushN >= 0.05, { H1, H2 });
  chk('南门可通行：从南侧门口直线走入室内中心可达（距中心 <0.1m），门洞碰撞保留',
    H1.paths.s.dist < 0.1 && H2.paths.s.dist < 0.1, { s1: H1.paths.s, s2: H2.paths.s });

  // 实机截图：山顶木屋外观（第三人称）+ 溪谷俯瞰（树冠形态）
  await ev(`(()=>{ const g = G.Game; g.startBattle({ mode:'tdm', mapId:'riverbend', diff:1, ranked:false, training:false, weather:'clear' });
    g.frozenAI = true; g.subState = 'playing'; g.countdown = 0; g.playerLocked = false; g.paused = false;
    const p = g.player; G.S.settings.thirdPerson = true; p.alive = true; p.hp = 100; p.spawnProtect = 0;
    p.pos.set(-28, 6.0, -31.0); p.onGround = true; p.vy = 0; p.yaw = 0; p.pitch = 0.02;
    const ui = document.getElementById('ui'); if (ui) ui.style.display = 'none';
    const bar = document.getElementById('chatBar'); if (bar) bar.style.display = 'none';
    document.querySelectorAll('.toast').forEach(e => e.style.display = 'none');
    return 1; })()`);
  await wait(500);
  await b.shot(DIR + 't211_hill_house_pc.png');
  await ev(`(()=>{ const g = G.Game; g.paused = true; const cam = new THREE.PerspectiveCamera(54, innerWidth / innerHeight, 0.1, 500);
    cam.position.set(-14, 17, -13); cam.lookAt(-27, 7.2, -36); g.renderer.setRenderTarget(null); g.renderer.render(g.scene, cam); return 1; })()`);
  await wait(300);
  await b.shot(DIR + 't211_hill_house_side_pc.png');
  await ev(`(()=>{ const g = G.Game; const cam = new THREE.PerspectiveCamera(52, innerWidth / innerHeight, 0.1, 500);
    cam.position.set(-4, 30, 44); cam.lookAt(5, -1, -2); g.renderer.setRenderTarget(null); g.renderer.render(g.scene, cam); return 1; })()`);
  await wait(300);
  await b.shot(DIR + 't211_riverbend_overview_pc.png');
  chk('实机截图后无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
} finally { await b.close(); }
console.log(`\nRESULT: ${pass} PASS / ${fail} FAIL`);
if (fail) { console.log('FAILS: ' + fails.join(' | ')); process.exit(1); }
