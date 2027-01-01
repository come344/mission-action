// 第 158 批（v94.64）+ 第 159 批（v94.65）全量低模验收 —— Ravenfield 式硬边低多边形军事风覆盖全部人物 / 武器 / 载具：
// ① 人物：386 名干员全部低模；战术干员纯色切角 + 无贴图；二次元为「混合低模」（身体/发束切角低模，保留 64² 大眼脸贴图、眨眼与发束摆动）
// ② 武器：289 把非近战枪械全部低模硬边 PBR（保留 TaCZ 历史 style / 瞄具 / 弹匣 / 拉机柄），39 把近战武器低模
// ③ 载具：8 种载具（tank / ifv / jeep / mlrs / apc / spaa / heli / jet）全部低模，轮组 / 炮塔 / 炮口 / LOD / 旋翼齐全
// ④ 桌面 + 手机双端实机离屏展厅截图（士兵含二次元 / 枪械 / 载具全阵容）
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

chk('源码：第 159 批全量低模开关（lowpolyScope=all / lowpolyAll / 人物 lowpoly=true / 枪械 lowpolyGun=true / 全载具低模入口）',
  /G\.ART_STYLE\.lowpolyScope = 'all'/.test(HTML) && /G\.ART_STYLE\.lowpolyAll = true/.test(HTML)
  && /G\.ART_STYLE\.lowpolyPilot = \{ soldiers: \['all'\], guns: \['all'\], vehicles: \['all'\] \}/.test(HTML)
  && /const lowpoly = true;/.test(HTML) && /const lowpolyGun = true;/.test(HTML)
  && /if \(def\) return buildLowPolyVehiclePilot\(def, team\);/.test(HTML)
  && /mergeStaticMeshes\(grp, \{ skipGroups: \[turret, rotor, rotor2\]/.test(HTML));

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
      // ---- 人物：战术干员纯色切角低模 ----
      const op = G.buildOperator({ outfit: out.idx.yelang, gender: 'male', weapon: 'm4a1', seed: 3 });
      let meshes = 0, bodyMeshes = 0, bodyFlat = 0, bodyNoMap = 0, mats = new Set();
      const skipSet = new Set();
      for (const x of [op.userData.parts.gun, op.userData.rig && op.userData.rig.root, op.userData.lodBak, op.userData.lod].filter(Boolean)) if (x.traverse) x.traverse(o => skipSet.add(o));
      op.traverse(o => { if (!o.isMesh) return; meshes++; const ms = Array.isArray(o.material) ? o.material : [o.material]; let isBody = !skipSet.has(o) && o.geometry && o.geometry.type === 'BufferGeometry' && o !== op.children[op.children.length - 1];
        for (const m of ms) { if (!m) continue; mats.add(m); if (isBody) { if (m.flatShading) bodyFlat++; if (!m.map) bodyNoMap++; } }
        if (isBody) bodyMeshes++; });
      out.op = { low: op.userData.lowpoly, vs: op.userData.visualStyle, legacy: op.userData.style, headScale: +(op.userData.parts.head.scale.x).toFixed(2),
        meshes, mats: mats.size, bodyMeshes, bodyFlat, bodyNoMap, rigLow: !!(op.userData.rig && op.userData.rig.root && op.userData.rig.root.userData.lowpoly), gear: op.userData.gear };
      // ---- 人物：二次元混合低模（保留大眼脸贴图 / 眨眼 / 发束摆动）----
      const an = G.buildOperator({ outfit: out.idx.anime, gender: 'female', weapon: 'm4a1', seed: 5 });
      const bl = an.userData.blink || null;
      const fm = bl && bl.openM ? bl.openM : null;
      const faceMap = !!fm && !!fm.map, faceFlat = fm ? !!fm.flatShading : true, faceImg = !!(fm && fm.map && fm.map.image), closedMap = !!(bl && bl.closedM && bl.closedM.map && bl.closedM.map !== fm.map);
      out.anime = { low: !!an.userData.lowpoly, vs: an.userData.visualStyle, anime: an.userData.anime, blink: !!an.userData.blink, hair: !!an.userData.hair, style: an.userData.style, faceMap, faceFlat, faceImg, closedMap, headMats: bl && bl.mats ? bl.mats.length : 0, headScale: an.userData.parts && an.userData.parts.head ? +an.userData.parts.head.scale.x.toFixed(2) : null };
      // ---- 人物：抽取全部干员样本（每 29 个取 1 + 固定 3 名）均低模 ----
      const samples = [out.idx.yelang, out.idx.laobing, out.idx.lianbing, out.idx.anime];
      for (let i = 0; i < G.OUTFITS.length; i += 29) if (!samples.includes(i)) samples.push(i);
      let oErr = 0, oLow = 0;
      for (const oi of samples) { try { const m = G.buildOperator({ outfit: oi, gender: 'male', weapon: 'm4a1', seed: 2 }); if (m.userData.lowpoly) oLow++; else oErr++; } catch (e) { oErr++; } }
      out.opSample = { n: samples.length, low: oLow, err: oErr, total: G.OUTFITS.length };

      // ---- 全部武器：非近战 289 低模硬边 PBR（保留 tacz）；近战 39 低模 ----
      let gErr = 0, gLow = 0, gStyle = 0, mErr = 0, mLow = 0, mStyle = 0, nNon = 0, nMelee = 0;
      for (const w of G.WEAPONS) {
        try {
          const gg = w.melee ? G.buildGun(w.id, null, null, []) : G.buildGun(w.id, null, 'iron', []);
          if (w.melee) { nMelee++; if (gg.userData.lowpoly) mLow++; if (gg.userData.visualStyle === 'lowpoly') mStyle++; }
          else { nNon++; if (gg.userData.lowpoly) gLow++; if (gg.userData.style === 'tacz') gStyle++; }
        } catch (e) { if (w.melee) mErr++; else gErr++; }
      }
      out.gunAll = { nNon, nMelee, gLow, gStyle, gErr, mLow, mStyle, mErr };
      // 代表性枪械细节（材质桶 / 部件 / 瞄具）
      const gs = {};
      for (const id of ['m4a1', 'ak47', 'glock', 'mp5', 'awm', 'rpg7']) {
        const gg = G.buildGun(id, null, 'reddot', []);
        let std = 0, rough = 0, metal = 0, flat = 0, noMap = 0, mcnt = 0, roles = {};
        gg.traverse(o => { if (!o.isMesh) return; mcnt++; const m = o.material; if (m && m.isMeshStandardMaterial) { std++; if (m.roughness <= 0.75) rough++; if (m.metalness >= 0.5) metal++; if (m.flatShading) flat++; if (!m.map) noMap++; } if (m && m.userData && m.userData.lpRole) roles[m.userData.lpRole] = 1; });
        gs[id] = { low: !!gg.userData.lowpoly, style: gg.userData.style, std, rough, metal, flat, noMap, meshes: mcnt, roles: Object.keys(roles).sort(), opt: gg.userData.optic, mag: !!gg.userData.mag, sight: !!gg.userData.sight };
      }
      out.guns = gs;
      const mw = G.WEAPONS.find(w => w.melee);
      const mg = G.buildGun(mw.id, null, null, []);
      out.melee = { id: mw.id, low: !!mg.userData.lowpoly, vs: mg.userData.visualStyle };

      // ---- 全部载具（8 种）----
      const g = G.Game, vd = {}, expW = { tank: 16, ifv: 12, jeep: 8, mlrs: 12, apc: 16, spaa: 20, heli: 0, jet: 0 };
      for (const def of G.VEHICLES) {
        const built = g.buildVehicleMesh(def, 0);
        let mc = 0, std = 0, flat = 0, noMap = 0;
        built.group.traverse(o => { if (!o.isMesh) return; mc++; const m = o.material; if (m && m.isMeshStandardMaterial) { std++; if (m.flatShading) flat++; if (!m.map) noMap++; } });
        vd[def.id] = { low: !!built.group.userData.lowpoly, vs: built.group.userData.visualStyle, wheels: built.wheels.length, expW: expW[def.id], turret: !!built.turret, muzzle: !!built.muzzle, lod: !!built.group.userData.lod, rotor: !!built.rotor, rotor2: !!built.rotor2, meshes: mc, std, flat, noMap };
      }
      out.veh = vd; out.vehN = G.VEHICLES.length; out.vehIds = G.VEHICLES.map(v => v.id);
      return out;
    })())`));

    chk(tag + ' 美术风格：lowpoly=ravenfield / lowpolyScope=all / lowpolyAll=true / 全量清单，历史 characters=ysm·guns=tacz·scenes=polygon·lighting 保留',
      d.art.lowpoly === 'ravenfield' && d.art.lowpolyScope === 'all' && d.art.lowpolyAll === true
      && d.art.lowpolyPilot.soldiers.join(',') === 'all' && d.art.lowpolyPilot.guns.join(',') === 'all' && d.art.lowpolyPilot.vehicles.join(',') === 'all'
      && d.art.characters === 'ysm' && d.art.guns === 'tacz' && d.art.scenes === 'polygon' && d.art.lighting === 'lightweight-pbr', d.art);
    chk(tag + ' 战术干员全低模：切角方块纯色平直着色无贴图 / 历史 style+headScale+gear+rig 兼容',
      d.op.low === true && d.op.vs === 'lowpoly' && d.op.legacy === 'ysm' && d.op.headScale === 1.22 && d.op.rigLow && d.op.meshes >= 20
      && d.op.bodyMeshes >= 12 && d.op.bodyFlat === d.op.bodyMeshes && d.op.bodyNoMap === d.op.bodyMeshes && d.op.gear && d.op.gear.vest != null, d.op);
    chk(tag + ' 二次元混合低模：身体/发束低模、visualStyle=anime-lowpoly、64² 大眼脸贴图未丢失（faceFlat=false）、眨眼与发束摆动保留',
      d.anime.low === true && d.anime.vs === 'anime-lowpoly' && d.anime.anime === true && d.anime.blink && d.anime.hair && d.anime.style === 'ysm' && d.anime.faceMap === true && d.anime.faceFlat === false && d.anime.faceImg === true && d.anime.closedMap === true && d.anime.headMats === 6, d.anime);
    chk(tag + ' 干员抽样全部低模（含固定 4 名 + 每 29 取 1，共 ' + d.opSample.n + '/' + d.opSample.total + '）', d.opSample.err === 0 && d.opSample.low === d.opSample.n, d.opSample);
    chk(tag + ' 全部非近战武器 289 把低模且保留 TaCZ style；全部 39 把近战低模；构建零异常',
      d.gunAll.nNon === 289 && d.gunAll.nMelee === 39 && d.gunAll.gLow === 289 && d.gunAll.gStyle === 289 && d.gunAll.gErr === 0 && d.gunAll.mLow === 39 && d.gunAll.mStyle === 39 && d.gunAll.mErr === 0, d.gunAll);
    chk(tag + ' M4A1/AK-47 等代表枪械：≥6 PBR 材质桶且平直无贴图、满足哑光/金属层次；AK 含木质件、M4 含橡胶/深色件，瞄具/弹匣/准星保留',
      d.guns.m4a1.low && d.guns.m4a1.style === 'tacz' && d.guns.m4a1.std >= 6 && d.guns.m4a1.flat === d.guns.m4a1.std && d.guns.m4a1.rough >= 6 && d.guns.m4a1.metal >= 2 && d.guns.m4a1.meshes >= 5
      && d.guns.m4a1.roles.includes('rubber') && d.guns.m4a1.roles.includes('dark') && d.guns.m4a1.mag && d.guns.m4a1.sight && d.guns.m4a1.opt === 'reddot'
      && d.guns.ak47.low && d.guns.ak47.style === 'tacz' && d.guns.ak47.roles.includes('wood') && d.guns.ak47.std >= 6 && d.guns.ak47.flat === d.guns.ak47.std
      && d.guns.glock.low && d.guns.glock.style === 'tacz' && d.guns.glock.std >= 4 && d.guns.glock.flat === d.guns.glock.std
      && d.guns.mp5.low && d.guns.mp5.style === 'tacz' && d.guns.mp5.std >= 6 && d.guns.awm.low && d.guns.awm.style === 'tacz' && d.guns.awm.std >= 6
      && d.guns.rpg7.low && d.guns.rpg7.style === 'tacz' && d.guns.rpg7.std >= 4, { m4: d.guns.m4a1, ak: d.guns.ak47, glock: d.guns.glock, mp5: d.guns.mp5, awm: d.guns.awm, rpg7: d.guns.rpg7 });
    chk(tag + ' 近战武器低模（knife 等 39 把：userData.lowpoly + visualStyle=lowpoly）', d.melee.low === true && d.melee.vs === 'lowpoly', d.melee);
    const vehOk = d.vehN === 8 && Object.values(d.veh).every(v => v.low && v.vs === 'lowpoly' && v.wheels === v.expW && v.turret && v.muzzle && v.lod && v.meshes >= 12 && v.std >= 4 && v.flat === v.std && v.noMap >= v.std);
    chk(tag + ' 全部 8 种载具低模：轮组数量（tank16/ifv12/jeep8/mlrs12/apc16/spaa20/heli0/jet0）、炮塔/炮口/LOD、≥12 网格、PBR 平直无贴图',
      vehOk, d.veh);
    chk(tag + ' 载具旋翼 / 雷达件保留（heli rotor + rotor2 尾桨；spaa rotor 雷达）', d.veh.heli.rotor && d.veh.heli.rotor2 && d.veh.spaa.rotor, { heli: d.veh.heli, spaa: d.veh.spaa });

    // ---------- 离屏展厅截图（暂停主循环后手动渲染，展示全量低模阵容） ----------
    await ev(`(()=>{ const g = G.Game; g.startBattle({ mode:'tdm', mapId:'train', diff:0, training:true }); g.frozenAI = true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false; return 1; })()`);
    await wait(650);
    await ev(`(()=>{
      const g = G.Game; g.paused = true;
      const ui = document.getElementById('ui'), lf = document.getElementById('lensFx');
      if (ui) ui.style.display = 'none'; if (lf) lf.style.display = 'none';
      const sc = new THREE.Scene(); sc.background = new THREE.Color(0x1b242c);
      sc.add(new THREE.HemisphereLight(0xbcc8d8, 0x3a423e, 0.72));
      sc.add(new THREE.AmbientLight(0x9aa6b2, 0.2));
      const key = new THREE.DirectionalLight(0xfff1dc, 0.86); key.position.set(-3.5, 8, 7); sc.add(key);
      const rim = new THREE.DirectionalLight(0x8fc7ff, 0.26); rim.position.set(5, 5, -6); sc.add(rim);
      const front = new THREE.DirectionalLight(0xffffff, 0.4); front.position.set(2, 3.2, 9); sc.add(front);
      const floor = new THREE.Mesh(new THREE.CylinderGeometry(26, 26, 0.2, 48), new THREE.MeshStandardMaterial({ color: 0x3d474e, roughness: 0.95, metalness: 0.02 }));
      floor.position.y = -0.1; sc.add(floor);
      const ring = new THREE.Mesh(new THREE.RingGeometry(2.0, 2.35, 44), new THREE.MeshStandardMaterial({ color: 0x4e5b64, roughness: 0.9, metalness: 0.05 }));
      ring.rotation.x = -Math.PI / 2; ring.position.y = 0.012; sc.add(ring);
      const cam = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.05, 140);
      const grp = new THREE.Group(); sc.add(grp);
      window.__t203 = { g, sc, cam, grp };
      return 1;
    })()`);
    // 1) 全员低模士兵：三名战术干员 + 一名二次元混合低模（雪风）
    await ev(`(()=>{
      const T = window.__t203, { g, sc, cam, grp } = T;
      while (grp.children.length) grp.remove(grp.children[0]);
      const pick = n => G.OUTFITS.findIndex(o => o.name === n);
      const animeIdx = pick('雪风') >= 0 ? pick('雪风') : G.OUTFITS.findIndex(o => o.anime);
      const list = [
        { outfit: pick('夜狼'), weapon: 'm4a1', x: -2.05, ry: Math.PI + 0.42, seed: 3, g: 'male' },
        { outfit: pick('沙场老兵'), weapon: 'ak47', x: -0.68, ry: Math.PI + 0.2, seed: 5, g: 'male' },
        { outfit: pick('侦察猎兵'), weapon: 'm4a1', x: 0.68, ry: Math.PI - 0.2, seed: 8, g: 'male' },
        { outfit: animeIdx, weapon: 'm4a1', x: 2.05, ry: Math.PI - 0.42, seed: 5, g: 'female' }
      ];
      for (const s of list) {
        const m = G.buildOperator({ outfit: s.outfit, gender: s.g, weapon: s.weapon, seed: s.seed, menuOnly: true });
        m.position.set(s.x, 0, 0); m.rotation.y = s.ry; grp.add(m);
      }
      cam.fov = 36; cam.aspect = window.innerWidth / window.innerHeight; cam.position.set(0, 1.32, 6.35); cam.lookAt(0, 1.06, 0); cam.updateProjectionMatrix();
      g.renderer.setRenderTarget(null); g.renderer.render(sc, cam);
      return 1;
    })()`);
    await wait(220);
    await b.shot(DIR + 't203_lowpoly_soldiers_' + (cfg.m ? 'mb' : 'pc') + '.png');

    // 2) 步枪特写：AK-47（左，木质件）+ M4A1（右）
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

    // 3) 枪族全阵容：手枪 / 冲锋枪 / 狙击 / 火箭筒
    await ev(`(()=>{
      const T = window.__t203, { g, sc, cam, grp } = T;
      while (grp.children.length) grp.remove(grp.children[0]);
      const standM = new THREE.MeshStandardMaterial({ color: 0x2b343b, roughness: 0.7, metalness: 0.25, flatShading: true });
      const ids = ['glock', 'mp5', 'awm', 'rpg7'];
      ids.forEach((id, i) => {
        const x = -1.32 + i * 0.88;
        const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 0.78, 8), standM); ped.position.set(x, 0.39, -0.05); grp.add(ped);
        const gg = G.buildGun(id, null, 'iron', []); gg.position.set(x, 0.94, -0.05); gg.rotation.y = -1.74; grp.add(gg);
      });
      cam.fov = 32; cam.aspect = window.innerWidth / window.innerHeight; cam.position.set(0, 1.16, cam.aspect > 1.9 ? 2.75 : 3.35); cam.lookAt(0, 0.98, 0); cam.updateProjectionMatrix();
      g.renderer.setRenderTarget(null); g.renderer.render(sc, cam);
      return 1;
    })()`);
    await wait(220);
    await b.shot(DIR + 't203_lowpoly_guns2_' + (cfg.m ? 'mb' : 'pc') + '.png');

    // 4) 地面载具：主战坦克 + 步战车 + 吉普 + 步兵战车（APC）
    await ev(`(()=>{
      const T = window.__t203, { g, sc, cam, grp } = T;
      while (grp.children.length) grp.remove(grp.children[0]);
      const mk = (id, x, z, ry, team) => { const def = G.VEHICLES.find(v => v.id === id); const b = g.buildVehicleMesh(def, team); b.group.position.set(x, 0, z); b.group.rotation.y = ry; grp.add(b.group); };
      mk('tank', -4.6, -1.4, Math.PI - 0.55, 0);
      mk('apc', 0.4, -1.6, Math.PI - 0.1, 1);
      mk('ifv', 4.8, -1.2, Math.PI + 0.35, 0);
      mk('jeep', 2.2, 2.4, Math.PI + 0.45, 1);
      const op = G.buildOperator({ outfit: 0, gender: 'male', weapon: 'm4a1', seed: 3, menuOnly: true });
      op.position.set(-1.4, 0, 2.0); op.rotation.y = Math.PI - 0.3; grp.add(op);
      cam.fov = 38; cam.aspect = window.innerWidth / window.innerHeight; cam.position.set(0.1, 3.7, 13.8); cam.lookAt(0.0, 1.55, 0.0); cam.updateProjectionMatrix();
      g.renderer.setRenderTarget(null); g.renderer.render(sc, cam);
      return 1;
    })()`);
    await wait(220);
    await b.shot(DIR + 't203_lowpoly_vehicles_' + (cfg.m ? 'mb' : 'pc') + '.png');

    // 5) 空中 / 支援载具：武装直升机 + 战斗机 + 火箭炮 + 自行防空炮
    await ev(`(()=>{
      const T = window.__t203, { g, sc, cam, grp } = T;
      while (grp.children.length) grp.remove(grp.children[0]);
      const mk = (id, x, y, z, ry, team, rx) => { const def = G.VEHICLES.find(v => v.id === id); const b = g.buildVehicleMesh(def, team); b.group.position.set(x, y, z); b.group.rotation.set(rx || 0, ry, 0); grp.add(b.group); };
      mk('heli', -3.3, 2.65, 0.6, Math.PI - 0.45, 0, 0.12);
      mk('jet', 0.2, 2.35, -1.0, Math.PI + 0.35, 1, 0.06);
      mk('spaa', 3.4, 0, 1.0, Math.PI - 0.35, 0);
      mk('mlrs', -0.2, 0, 2.6, Math.PI + 0.25, 1);
      cam.fov = 40; cam.aspect = window.innerWidth / window.innerHeight; cam.position.set(0.0, 4.2, 13.6); cam.lookAt(-0.2, 2.1, 0.0); cam.updateProjectionMatrix();
      g.renderer.setRenderTarget(null); g.renderer.render(sc, cam);
      return 1;
    })()`);
    await wait(220);
    await b.shot(DIR + 't203_lowpoly_vehicles2_' + (cfg.m ? 'mb' : 'pc') + '.png');

    chk(tag + ' 展厅五张截图后仍无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } catch (e) {
    fail++; fails.push(tag + ' 异常 ' + (e && e.message || e));
    console.log('  FAIL ' + tag + ' 异常 :: ' + (e && e.stack || e));
  } finally { try { await b.close(); } catch (e) {} }
}
console.log('\n==== t203 第158/159批（全量低模）: ' + pass + ' PASS / ' + fail + ' FAIL ====');
if (fails.length) console.log('FAILS: ' + fails.join(' | '));
process.exit(fail ? 1 : 0);
