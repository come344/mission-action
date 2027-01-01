// 第 158 批（v94.64）：Ravenfield 式低多边形硬边军事风试点验收 ——
// ① 3 名战术低模士兵（夜狼 / 沙场老兵 / 侦察猎兵，含头盔圆顶 / 奔尼帽 / 贝雷帽 / 胡须）；二次元保持原样
// ② M4A1 / AK-47 低模硬边 PBR 枪模（AK 木质护木枪托 + 弧形弹匣；6+ PBR 材质桶、金属/哑光层次）
// ③ 吉普 / 坦克低模硬边军用载具（保持轮组 8/16、炮塔/炮口/LOD、合批）；其余载具不变
// ④ 桌面 + 手机双端实机离屏展厅截图（士兵 / 枪械 / 载具）
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import path from 'node:path';
const __HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__HERE, '../..');
const FILE = path.join(ROOT, '使命行动.html');
const DIR = path.join(ROOT, 'tests', 'screenshots') + path.sep;
const url = pathToFileURL(FILE).href;
const J = s => JSON.parse(s);
let pass = 0, fail = 0; const fails = [];
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info))); if (ok) pass++; else { fail++; fails.push(n); } };

for (const cfg of [{ w: 1280, h: 720, m: false, tag: '桌面' }, { w: 844, h: 390, m: true, tag: '手机' }]) {
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait, tag = cfg.tag;
  try {
    await b.nav(url);
    for (let i = 0; i < 240; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    chk(tag + ' 启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

    const d = J(await ev(`JSON.stringify((()=>{
      const out = { art: G.ART_STYLE };
      const idx = n => G.OUTFITS.findIndex(o => o.name === n);
      out.idx = { yelang: idx('夜狼'), laobing: idx('沙场老兵'), lianbing: idx('侦察猎兵'), anime: G.OUTFITS.findIndex(o => o.anime) };
      // 战术低模干员：纯色平直着色 + 无像素贴图 + 保留历史兼容 metadata / 头部 1.22
      const op = G.buildOperator({ outfit: 0, gender: 'male', weapon: 'm4a1', seed: 3 });
      let meshes = 0, flat = 0, noMap = 0, mats = new Set(), bodyMeshes = 0, bodyFlat = 0, bodyNoMap = 0;
      const skipSet = new Set();
      for (const x of [op.userData.parts.gun, op.userData.rig && op.userData.rig.root, op.userData.lodBak, op.userData.lod].filter(Boolean)) if (x.traverse) x.traverse(o => skipSet.add(o));
      op.traverse(o => { if (!o.isMesh) return; meshes++; const ms = Array.isArray(o.material) ? o.material : [o.material]; let isBody = !skipSet.has(o) && o.geometry && o.geometry.type === 'BufferGeometry' && o !== op.children[op.children.length - 1];
        for (const m of ms) { if (!m) continue; mats.add(m); if (m.flatShading) flat++; if (!m.map) noMap++; if (isBody) { if (m.flatShading) bodyFlat++; if (!m.map) bodyNoMap++; } }
        if (isBody) bodyMeshes++; });
      out.op = { low: op.userData.lowpoly, vs: op.userData.visualStyle, legacy: op.userData.style, headScale: +(op.userData.parts.head.scale.x).toFixed(2),
        meshes, flat, noMap, mats: mats.size, bodyMeshes, bodyFlat, bodyNoMap, rigLow: !!(op.userData.rig && op.userData.rig.root && op.userData.rig.root.userData.lowpoly), gear: op.userData.gear };
      // 二次元保持原样（低模关闭 + 眨眼 + 头发摆动）
      const an = G.buildOperator({ outfit: out.idx.anime, gender: 'female', weapon: 'm4a1', seed: 5 });
      out.anime = { low: !!an.userData.lowpoly, anime: an.userData.anime, blink: !!an.userData.blink, hair: !!an.userData.hair, style: an.userData.style };
      // 枪械：M4A1 / AK-47 低模 PBR；其余保持 TaCZ 原样
      const gs = {};
      for (const id of ['m4a1', 'ak47', 'glock', 'mp5']) {
        const gg = G.buildGun(id, null, 'reddot', []);
        let std = 0, rough = 0, metal = 0, mcnt = 0, roles = {};
        gg.traverse(o => { if (!o.isMesh) return; mcnt++; const m = o.material; if (m && m.isMeshStandardMaterial) { std++; if (m.roughness <= 0.75) rough++; if (m.metalness >= 0.5) metal++; } if (m && m.userData && m.userData.lpRole) roles[m.userData.lpRole] = 1; });
        gs[id] = { low: !!gg.userData.lowpoly, style: gg.userData.style, std, rough, metal, meshes: mcnt, roles: Object.keys(roles).sort(), opt: gg.userData.optic, mag: !!gg.userData.mag, sight: !!gg.userData.sight };
      }
      out.guns = gs;
      // 载具：坦克 / 吉普低模；轮组数量 / 炮塔 / 炮口 / LOD / PBR 检查
      const g = G.Game, vd = {};
      for (const id of ['tank', 'jeep', 'ifv', 'heli']) {
        const def = G.VEHICLES.find(v => v.id === id);
        const built = g.buildVehicleMesh(def, 0);
        let mc = 0, std = 0, flat = 0, noMap = 0;
        built.group.traverse(o => { if (!o.isMesh) return; mc++; const m = o.material; if (m && m.isMeshStandardMaterial) { std++; if (m.flatShading) flat++; if (!m.map) noMap++; } });
        vd[id] = { low: !!built.group.userData.lowpoly, wheels: built.wheels.length, turret: !!built.turret, muzzle: !!built.muzzle, lod: !!built.group.userData.lod, meshes: mc, std, flat, noMap };
      }
      out.veh = vd;
      return out;
    })())`));
    chk(tag + ' 美术风格标记：保留历史字段 + 新增 lowpoly=ravenfield 与试点清单',
      d.art.lowpoly === 'ravenfield' && d.art.characters === 'ysm' && d.art.guns === 'tacz' && d.art.lowpolyPilot && d.art.lowpolyPilot.guns.join(',') === 'm4a1,ak47' && d.art.lowpolyPilot.vehicles.join(',') === 'jeep,tank', d.art);
    chk(tag + ' 战术低模士兵：lowpoly 标记 / 纯色平直着色无贴图 / 历史 style+headScale+gear+rig 兼容',
      d.op.low === true && d.op.vs === 'lowpoly' && d.op.legacy === 'ysm' && d.op.headScale === 1.22 && d.op.rigLow && d.op.meshes >= 20
      && d.op.bodyMeshes >= 12 && d.op.bodyFlat === d.op.bodyMeshes && d.op.bodyNoMap === d.op.bodyMeshes && d.op.gear && d.op.gear.vest != null, d.op);
    chk(tag + ' 二次元角色不受影响：低模关闭、眨眼与头发摆动仍在、原 YSM 风格',
      d.anime.low === false && d.anime.anime === true && d.anime.blink && d.anime.hair && d.anime.style === 'ysm', d.anime);
    chk(tag + ' M4A1 / AK-47 低模硬边 PBR：6+ PBR 材质桶且满足哑光/金属层次；AK 含木质件、M4 含橡胶/深色件',
      d.guns.m4a1.low && d.guns.m4a1.style === 'tacz' && d.guns.m4a1.std >= 6 && d.guns.m4a1.rough >= 6 && d.guns.m4a1.metal >= 2 && d.guns.m4a1.meshes >= 5
      && d.guns.m4a1.roles.includes('rubber') && d.guns.m4a1.roles.includes('dark') && d.guns.m4a1.mag && d.guns.m4a1.sight && d.guns.m4a1.opt === 'reddot'
      && d.guns.ak47.low && d.guns.ak47.style === 'tacz' && d.guns.ak47.roles.includes('wood') && d.guns.ak47.std >= 6 && d.guns.ak47.meshes >= 6, { m4: d.guns.m4a1, ak: d.guns.ak47 });
    chk(tag + ' 其余枪械保持 TaCZ 原样式（glock / mp5 非 lowpoly）', !d.guns.glock.low && d.guns.glock.style === 'tacz' && !d.guns.mp5.low && d.guns.mp5.style === 'tacz', { glock: d.guns.glock, mp5: d.guns.mp5 });
    chk(tag + ' 坦克 / 吉普低模载具：轮组 16/8、炮塔/炮口/LOD、≥12 网格、PBR 平直着色无贴图',
      d.veh.tank.low && d.veh.tank.wheels === 16 && d.veh.tank.turret && d.veh.tank.muzzle && d.veh.tank.lod && d.veh.tank.meshes >= 12 && d.veh.tank.std >= 4 && d.veh.tank.flat === d.veh.tank.std && d.veh.tank.noMap >= d.veh.tank.std
      && d.veh.jeep.low && d.veh.jeep.wheels === 8 && d.veh.jeep.turret && d.veh.jeep.muzzle && d.veh.jeep.lod && d.veh.jeep.meshes >= 12 && d.veh.jeep.std >= 4 && d.veh.jeep.flat === d.veh.jeep.std, { tank: d.veh.tank, jeep: d.veh.jeep });
    chk(tag + ' 其余载具不受影响（ifv / heli 仍非 lowpoly 且部件齐全）', !d.veh.ifv.low && !d.veh.heli.low && d.veh.ifv.turret && d.veh.heli.turret, { ifv: d.veh.ifv, heli: d.veh.heli });

    // ---------- 离屏展厅截图（进入训练场后暂停主循环，再手动渲染，干净展示模型本体） ----------
    await ev(`(()=>{ const g = G.Game; g.startBattle({ mode:'tdm', mapId:'train', diff:0, training:true }); g.frozenAI = true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false; return 1; })()`);
    await wait(650);
    await ev(`(()=>{
      const g = G.Game; g.paused = true;
      const ui = document.getElementById('ui'), lf = document.getElementById('lensFx');
      if (ui) ui.style.display = 'none'; if (lf) lf.style.display = 'none';
      const sc = new THREE.Scene(); sc.background = new THREE.Color(0x1b242c);
      sc.add(new THREE.HemisphereLight(0xbcc8d8, 0x3a423e, 0.62));
      sc.add(new THREE.AmbientLight(0x9aa6b2, 0.16));
      const key = new THREE.DirectionalLight(0xfff1dc, 0.66); key.position.set(-3.5, 8, 7); sc.add(key);
      const rim = new THREE.DirectionalLight(0x8fc7ff, 0.26); rim.position.set(5, 5, -6); sc.add(rim);
      const floor = new THREE.Mesh(new THREE.CylinderGeometry(18, 18, 0.2, 40), new THREE.MeshStandardMaterial({ color: 0x3d474e, roughness: 0.95, metalness: 0.02 }));
      floor.position.y = -0.1; sc.add(floor);
      const ring = new THREE.Mesh(new THREE.RingGeometry(2.0, 2.35, 44), new THREE.MeshStandardMaterial({ color: 0x4e5b64, roughness: 0.9, metalness: 0.05 }));
      ring.rotation.x = -Math.PI / 2; ring.position.y = 0.012; sc.add(ring);
      const cam = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.05, 90);
      const grp = new THREE.Group(); sc.add(grp);
      window.__t203 = { g, sc, cam, grp };
      return 1;
    })()`);
    // 1) 三名低模士兵（夜狼 M4 / 沙场老兵 AK / 侦察猎兵 M4）
    await ev(`(()=>{
      const T = window.__t203, { g, sc, cam, grp } = T;
      while (grp.children.length) grp.remove(grp.children[0]);
      const pick = n => G.OUTFITS.findIndex(o => o.name === n);
      const list = [
        { outfit: pick('夜狼'), weapon: 'm4a1', x: -1.42, ry: Math.PI + 0.45, seed: 3 },
        { outfit: pick('沙场老兵'), weapon: 'ak47', x: 0.0, ry: Math.PI + 0.22, seed: 5 },
        { outfit: pick('侦察猎兵'), weapon: 'm4a1', x: 1.42, ry: Math.PI - 0.45, seed: 8 }
      ];
      for (const s of list) {
        const m = G.buildOperator({ outfit: s.outfit, gender: 'male', weapon: s.weapon, seed: s.seed, menuOnly: true });
        m.position.set(s.x, 0, 0); m.rotation.y = s.ry; grp.add(m);
      }
      cam.fov = 36; cam.aspect = window.innerWidth / window.innerHeight; cam.position.set(0, 1.32, 4.95); cam.lookAt(0, 1.06, 0); cam.updateProjectionMatrix();
      g.renderer.setRenderTarget(null); g.renderer.render(sc, cam);
      return 1;
    })()`);
    await wait(220);
    await b.shot(DIR + 't203_lowpoly_soldiers_' + (cfg.m ? 'mb' : 'pc') + '.png');

    // 2) 枪械特写：M4A1（右）+ AK-47（左，木质护木/枪托 + 弧形弹匣）展示台
    await ev(`(()=>{
      const T = window.__t203, { g, sc, cam, grp } = T;
      while (grp.children.length) grp.remove(grp.children[0]);
      const standM = new THREE.MeshStandardMaterial({ color: 0x2b343b, roughness: 0.7, metalness: 0.25, flatShading: true });
      for (const x of [-0.66, 0.66]) {
        const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 1.16, 8), standM); ped.position.set(x, 0.58, -0.05); grp.add(ped);
        const top = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.26, 0.08, 8), standM); top.position.set(x, 1.18, -0.05); grp.add(top);
      }
      const ak = G.buildGun('ak47', null, 'iron', []); ak.position.set(-0.66, 1.4, -0.05); ak.rotation.y = -1.74; grp.add(ak);
      const m4 = G.buildGun('m4a1', null, 'iron', []); m4.position.set(0.66, 1.4, -0.05); m4.rotation.y = -1.74; grp.add(m4);
      cam.fov = 34; cam.aspect = window.innerWidth / window.innerHeight; cam.position.set(-0.06, 1.46, cam.aspect > 1.9 ? 2.22 : 2.78); cam.lookAt(-0.06, 1.36, 0); cam.updateProjectionMatrix();
      g.renderer.setRenderTarget(null); g.renderer.render(sc, cam);
      return 1;
    })()`);
    await wait(220);
    await b.shot(DIR + 't203_lowpoly_guns_' + (cfg.m ? 'mb' : 'pc') + '.png');

    // 3) 载具特写：主战坦克 + 吉普 + 1 名低模士兵作比例参照
    await ev(`(()=>{
      const T = window.__t203, { g, sc, cam, grp } = T;
      while (grp.children.length) grp.remove(grp.children[0]);
      const tankDef = G.VEHICLES.find(v => v.id === 'tank'), jeepDef = G.VEHICLES.find(v => v.id === 'jeep');
      const tb = g.buildVehicleMesh(tankDef, 0); tb.group.position.set(-1.45, 0, -1.3); tb.group.rotation.y = Math.PI - 0.6; grp.add(tb.group);
      const jb = g.buildVehicleMesh(jeepDef, 1); jb.group.position.set(2.35, 0, 0.35); jb.group.rotation.y = Math.PI + 0.48; grp.add(jb.group);
      const op = G.buildOperator({ outfit: 0, gender: 'male', weapon: 'm4a1', seed: 3, menuOnly: true });
      op.position.set(0.72, 0, -0.55); op.rotation.y = Math.PI - 0.35; grp.add(op);
      cam.fov = 36; cam.aspect = window.innerWidth / window.innerHeight; cam.position.set(-0.1, 2.55, 10.2); cam.lookAt(-0.15, 1.22, -0.35); cam.updateProjectionMatrix();
      g.renderer.setRenderTarget(null); g.renderer.render(sc, cam);
      return 1;
    })()`);
    await wait(220);
    await b.shot(DIR + 't203_lowpoly_vehicles_' + (cfg.m ? 'mb' : 'pc') + '.png');

    chk(tag + ' 展厅三张截图后仍无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } catch (e) {
    fail++; fails.push(tag + ' 异常 ' + (e && e.message || e));
    console.log('  FAIL ' + tag + ' 异常 :: ' + (e && e.stack || e));
  } finally { try { await b.close(); } catch (e) {} }
}
console.log('\n==== t203 第158批（低模试点）: ' + pass + ' PASS / ' + fail + ' FAIL ====');
if (fails.length) console.log('FAILS: ' + fails.join(' | '));
process.exit(fail ? 1 : 0);
