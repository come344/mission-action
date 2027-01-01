// 第 160 批（v94.66）：全量高清模型验收 —— 撤销 Ravenfield 低模，人物 / 武器 / 载具全部恢复高清原模型：
// ① 人物：全 OUTFITS 高清 YSM 方体 + 像素贴图材质，二次元大眼脸贴图 / 闭合眨眼 / 发束摆动保留；无 lowpoly 标记
// ② 武器：289 把非近战全部 TaCZ 高清皮肤（多材质桶 / PBR / 贴图 / 瞄具 / 弹匣），39 把近战高清；无 lowpoly 标记
// ③ 载具：8 种载具全部高清像素贴图模型（车体专属贴图），轮组 / 炮塔 / 炮口 / LOD / 旋翼齐全；无 lowpoly 标记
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

chk('源码：第 160 批撤销全量低模（无 lowpolyScope/lowpolyAll/buildLowPolyVehiclePilot/lowpolyGunMats/const lowpoly=true），保留高清角色/枪械/载具与像素贴图系统',
  !/G\.ART_STYLE\.lowpoly/.test(HTML) && !/lowpolyScope/.test(HTML) && !/lowpolyAll/.test(HTML)
  && !/function buildLowPolyVehiclePilot/.test(HTML) && !/function lowpolyGunMats/.test(HTML)
  && !/const lowpoly = true/.test(HTML) && !/const lowpolyGun = true/.test(HTML)
  && !/userData\.lowpoly/.test(HTML) && /function opPixelTex\(/.test(HTML) && /function skinPaint\(/.test(HTML)
  && /pixelBox\(w, h, d, c, k \|\| 'panel', VS\)/.test(HTML));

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
      out.outfits = G.OUTFITS.length;
      // ---- 人物：全量 OUTFITS 高清 YSM 模型 ----
      let oErr = 0, oLow = 0, oStyle = 0, oVs = 0, oHead = 0, oRig = 0, oTex = 0, oN = 0;
      for (let oi = 0; oi < G.OUTFITS.length; oi++) {
        try {
          const m = G.buildOperator({ outfit: oi, gender: oi % 2 ? 'female' : 'male', weapon: 'm4a1', seed: oi + 1 });
          oN++;
          if (m.userData.lowpoly) oLow++;
          if (m.userData.visualStyle) oVs++;
          if (m.userData.style === 'ysm') oStyle++;
          if (m.userData.parts && m.userData.parts.head && Math.abs(m.userData.parts.head.scale.x - 1.22) < 0.001) oHead++;
          if (m.userData.rig && m.userData.rig.root && m.userData.rig.root.userData.style === 'ysm' && !m.userData.rig.root.userData.lowpoly) oRig++;
          let maps = 0;
          m.traverse(o => { if (!o.isMesh) return; const ms = Array.isArray(o.material) ? o.material : [o.material]; for (const mm of ms) if (mm && mm.map) maps++; });
          if (maps > 0) oTex++;
        } catch (e) { oErr++; }
      }
      out.opAll = { n: oN, total: G.OUTFITS.length, err: oErr, low: oLow, vs: oVs, style: oStyle, headScale: oHead, rig: oRig, tex: oTex };
      out.idx = { yelang: idx('夜狼') >= 0 ? idx('夜狼') : 0, laobing: idx('沙场老兵'), lianbing: idx('侦察猎兵'), anime: idx('雪风') >= 0 ? idx('雪风') : G.OUTFITS.findIndex(o => o.anime) };
      const op = G.buildOperator({ outfit: out.idx.yelang, gender: 'male', weapon: 'm4a1', seed: 3 });
      out.op = { low: !!op.userData.lowpoly, vs: op.userData.visualStyle || null, legacy: op.userData.style, headScale: +(op.userData.parts.head.scale.x).toFixed(2), gear: op.userData.gear || null };
      const an = G.buildOperator({ outfit: out.idx.anime, gender: 'female', weapon: 'm4a1', seed: 5 });
      const bl = an.userData.blink || null, fm = bl && bl.openM ? bl.openM : null;
      out.anime = { low: !!an.userData.lowpoly, vs: an.userData.visualStyle || null, anime: !!an.userData.anime, blink: !!an.userData.blink, hair: !!an.userData.hair, style: an.userData.style,
        faceMap: !!(fm && fm.map), faceFlat: fm ? !!fm.flatShading : true, closedMap: !!(bl && bl.closedM && bl.closedM.map && bl.closedM.map !== fm.map), headMats: bl && bl.mats ? bl.mats.length : 0 };
      // ---- 全部武器：289 非近战 + 39 近战高清 ----
      let gErr = 0, gTacz = 0, gLow = 0, mLow = 0, nNon = 0, nMelee = 0;
      for (const w of G.WEAPONS) {
        try {
          const gg = w.melee ? G.buildGun(w.id, null, null, []) : G.buildGun(w.id, null, 'iron', []);
          if (w.melee) { nMelee++; if (gg.userData.lowpoly) mLow++; }
          else { nNon++; if (gg.userData.style === 'tacz') gTacz++; if (gg.userData.lowpoly) gLow++; }
        } catch (e) { gErr++; }
      }
      out.gunAll = { nNon, nMelee, gTacz, gLow, mLow, gErr };
      const gs = {};
      for (const id of ['m4a1', 'ak47', 'glock', 'mp5', 'awm', 'rpg7']) {
        const gg = G.buildGun(id, null, 'reddot', []);
        let std = 0, rough = 0, metal = 0, meshes = 0, maps = 0;
        gg.traverse(o => { if (!o.isMesh) return; meshes++; const m = o.material; if (m && m.isMeshStandardMaterial) { std++; if (m.roughness <= 0.75) rough++; if (m.metalness >= 0.5) metal++; if (m.map) maps++; } });
        gs[id] = { low: !!gg.userData.lowpoly, style: gg.userData.style, std, rough, metal, meshes, maps, opt: gg.userData.optic, mag: !!gg.userData.mag, sight: !!gg.userData.sight };
      }
      out.guns = gs;
      // ---- 全部载具（8 种）高清像素贴图模型 ----
      const g = G.Game, vd = {}, expW = { tank: 16, ifv: 12, jeep: 8, mlrs: 12, apc: 8, spaa: 10, heli: 0, jet: 0 };
      for (const def of G.VEHICLES) {
        const built = g.buildVehicleMesh(def, 0);
        let meshes = 0, maps = 0;
        built.group.traverse(o => { if (!o.isMesh) return; meshes++; const ms = Array.isArray(o.material) ? o.material : [o.material]; for (const m of ms) if (m && m.map) maps++; });
        vd[def.id] = { low: !!built.group.userData.lowpoly, vs: built.group.userData.visualStyle || null, wheels: built.wheels.length, expW: expW[def.id], turret: !!built.turret, muzzle: !!built.muzzle, lod: !!built.group.userData.lod, rotor: !!built.rotor, rotor2: !!built.rotor2, meshes, maps };
      }
      out.veh = vd; out.vehN = G.VEHICLES.length;
      return out;
    })())`));

    chk(tag + ' 美术风格恢复高清：ART_STYLE 无 lowpoly 字段，characters=ysm / guns=tacz / scenes=polygon / lighting=lightweight-pbr',
      d.art.characters === 'ysm' && d.art.guns === 'tacz' && d.art.scenes === 'polygon' && d.art.lighting === 'lightweight-pbr'
      && d.art.lowpoly === undefined && d.art.lowpolyScope === undefined && d.art.lowpolyAll === undefined, d.art);
    chk(tag + ' 全部干员 outfit 高清构建零异常：无 lowpoly/visualStyle、ysm 样式、头身比 1.22、rig 高清、材质带贴图（' + d.opAll.n + '/' + d.opAll.total + '）',
      d.opAll.n === d.opAll.total && d.opAll.err === 0 && d.opAll.low === 0 && d.opAll.vs === 0 && d.opAll.style === d.opAll.n && d.opAll.headScale === d.opAll.n && d.opAll.rig === d.opAll.n && d.opAll.tex === d.opAll.n, d.opAll);
    chk(tag + ' 战术干员高清：userData.style=ysm / headScale=1.22 / gear 保留，无 lowpoly 标记',
      d.op.low === false && d.op.vs === null && d.op.legacy === 'ysm' && d.op.headScale === 1.22 && d.op.gear && d.op.gear.vest != null, d.op);
    chk(tag + ' 二次元高清：64² 大眼脸贴图 + 闭眼眨眼 + 发束摆动保留，无 lowpoly 标记',
      d.anime.low === false && d.anime.vs === null && d.anime.anime === true && d.anime.blink && d.anime.hair && d.anime.style === 'ysm' && d.anime.faceMap === true && d.anime.faceFlat === false && d.anime.closedMap === true && d.anime.headMats === 6, d.anime);
    chk(tag + ' 全部非近战武器 289 把恢复高清 TaCZ style、全部 39 把近战高清，零 lowpoly、构建零异常',
      d.gunAll.nNon === 289 && d.gunAll.nMelee === 39 && d.gunAll.gTacz === 289 && d.gunAll.gLow === 0 && d.gunAll.mLow === 0 && d.gunAll.gErr === 0, d.gunAll);
    chk(tag + ' M4A1/AK-47 等代表枪械高清材质桶 + 贴图 + 瞄具/弹匣/准星齐全',
      d.guns.m4a1.low === false && d.guns.m4a1.style === 'tacz' && d.guns.m4a1.std >= 6 && d.guns.m4a1.rough >= 6 && d.guns.m4a1.metal >= 2 && d.guns.m4a1.meshes >= 5 && d.guns.m4a1.maps >= 1 && d.guns.m4a1.mag && d.guns.m4a1.sight && d.guns.m4a1.opt === 'reddot'
      && d.guns.ak47.low === false && d.guns.ak47.style === 'tacz' && d.guns.ak47.std >= 6 && d.guns.ak47.maps >= 1
      && d.guns.glock.low === false && d.guns.glock.style === 'tacz' && d.guns.glock.std >= 4
      && d.guns.mp5.low === false && d.guns.mp5.style === 'tacz' && d.guns.mp5.std >= 6
      && d.guns.awm.low === false && d.guns.awm.style === 'tacz' && d.guns.awm.std >= 6
      && d.guns.rpg7.low === false && d.guns.rpg7.style === 'tacz' && d.guns.rpg7.std >= 4, d.guns);
    const vehOk = d.vehN === 8 && Object.values(d.veh).every(v => v.low === false && v.vs === null && v.wheels === v.expW && v.turret && v.muzzle && v.lod && v.meshes >= 12 && v.maps >= 1);
    chk(tag + ' 全部 8 种载具恢复高清像素贴图模型：无 lowpoly、轮组 16/12/8/12/8/10/0/0、炮塔/炮口/LOD、≥12 网格且带贴图',
      vehOk, d.veh);
    chk(tag + ' 载具旋翼 / 雷达件保留（heli rotor + rotor2 尾桨；spaa rotor 雷达）', d.veh.heli.rotor && d.veh.heli.rotor2 && d.veh.spaa.rotor, { heli: d.veh.heli, spaa: d.veh.spaa });

    // ---------- 离屏展厅截图（暂停主循环后手动渲染，展示全量高清阵容） ----------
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
    // 1) 全员高清士兵：三名战术干员 + 一名高清二次元（雪风）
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
    await b.shot(DIR + 't203_hd_soldiers_' + (cfg.m ? 'mb' : 'pc') + '.png');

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
    await b.shot(DIR + 't203_hd_guns_' + (cfg.m ? 'mb' : 'pc') + '.png');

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
    await b.shot(DIR + 't203_hd_guns2_' + (cfg.m ? 'mb' : 'pc') + '.png');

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
    await b.shot(DIR + 't203_hd_vehicles_' + (cfg.m ? 'mb' : 'pc') + '.png');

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
    await b.shot(DIR + 't203_hd_vehicles2_' + (cfg.m ? 'mb' : 'pc') + '.png');

    chk(tag + ' 展厅五张截图后仍无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } catch (e) {
    fail++; fails.push(tag + ' 异常 ' + (e && e.message || e));
    console.log('  FAIL ' + tag + ' 异常 :: ' + (e && e.stack || e));
  } finally { try { await b.close(); } catch (e) {} }
}
console.log('\n==== t203 第160批（全量高清）: ' + pass + ' PASS / ' + fail + ' FAIL ====');
if (fails.length) console.log('FAILS: ' + fails.join(' | '));
process.exit(fail ? 1 : 0);
