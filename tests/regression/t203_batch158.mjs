// 第 161 批（v94.67）：Ravenfield 式切角高模统一验收 —— 人物 / 武器 / 载具全部换成多段切角高模几何，贴图保留：
// ① 几何：CH_BOX 312 三角面（6 面 2×2 + 12 棱 2×3 倒角 + 8 角 3×3 球面切角，bevel=0.105）；CH_CYL 18 段切角圆柱
// ② 人物：全 OUTFITS 切角高模 + YSM 像素贴图，二次元脸贴图 / 眨眼 / 发束摆动保留；rig 同步切角
// ③ 武器：289 把非近战 TaCZ + 切角高模 skinGeo；39 把近战切角高模；瞄具 / 弹匣 / 材质桶不变
// ④ 载具：8 种载具 pixelBoxHi/pixelCylHi 切角高模 + vehicle 贴图，轮组 / 炮塔 / 炮口 / LOD / 旋翼不变
// ⑤ 桌面 + 手机双端实机离屏展厅截图（士兵含二次元 / 枪械 / 载具全阵容）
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

chk('源码：第 161 批 Ravenfield 式切角高模 —— CH_BOX 多段切角几何 / skinGeo 切角枪械 / 人物头盒 CH_BOX / 载具 pixelBoxHi+pixelCylHi，无旧低模标记',
  /function _chamferMakeBox\(/.test(HTML) && /function _chamferMakeCyl\(/.test(HTML)
  && /const CH_BOX = _chamferMakeBox\(/.test(HTML) && /function pixelBoxHi\(/.test(HTML) && /function pixelCylHi\(/.test(HTML)
  && /const g = chamferBoxGeoFor\(w, h, d, n => Math\.max\(1, Math\.min\(10, Math\.round\(n \/ 0\.19\)\)\)\);/.test(HTML)
  && /const head = new THREE\.Mesh\(anime \? CH_BOX : CH_HEAD, anime \? faceMats : skinM\);/.test(HTML)
  && /const P = \(w, h, d, c, k\) => \{ const m = pixelBoxHi\(w, h, d, c, k \|\| 'panel', VS\);/.test(HTML)
  && /const vCyl = \(c, k\) => pixelCylHi\(c, k \|\| 'pillar', VS\);/.test(HTML)
  && /geometry: 'ravenfield-chamfer-hi'/.test(HTML)
  && !/G\.ART_STYLE\.lowpoly/.test(HTML) && !/lowpolyScope/.test(HTML) && !/lowpolyAll/.test(HTML)
  && !/function buildLowPolyVehiclePilot/.test(HTML) && !/function lowpolyGunMats/.test(HTML)
  && !/userData\.lowpoly/.test(HTML) && /function opPixelTex\(/.test(HTML) && /function skinPaint\(/.test(HTML));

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
      let oErr = 0, oLow = 0, oStyle = 0, oVs = 0, oHead = 0, oRig = 0, oTex = 0, oN = 0, oChMin = 1e9, oChVertsMin = 1e9, oChAll = 0;
      for (let oi = 0; oi < G.OUTFITS.length; oi++) {
        try {
          const m = G.buildOperator({ outfit: oi, gender: oi % 2 ? 'female' : 'male', weapon: 'm4a1', seed: oi + 1 });
          oN++;
          if (m.userData.lowpoly) oLow++;
          if (m.userData.visualStyle === 'ravenfield-chamfer' && m.userData.chamferHi) oVs++;
          if (m.userData.style === 'ysm') oStyle++;
          if (m.userData.parts && m.userData.parts.head && Math.abs(m.userData.parts.head.scale.x - 1.22) < 0.001) oHead++;
          if (m.userData.rig && m.userData.rig.root && m.userData.rig.root.userData.style === 'ysm' && m.userData.rig.root.userData.visualStyle === 'ravenfield-chamfer') oRig++;
          let maps = 0, ch = 0, chVerts = 0;
          m.traverse(o => { if (!o.isMesh) return; const ms = Array.isArray(o.material) ? o.material : [o.material]; for (const mm of ms) if (mm && mm.map) maps++; const gg = o.geometry; if (gg && gg.userData && gg.userData.chamferHi) { ch++; if (gg.attributes && gg.attributes.position) chVerts += gg.attributes.position.count; } });
          if (maps > 0) oTex++;
          if (ch >= 20 && chVerts >= 10000) oChAll++; oChMin = Math.min(oChMin, ch); oChVertsMin = Math.min(oChVertsMin, chVerts);
        } catch (e) { oErr++; }
      }
      out.opAll = { n: oN, total: G.OUTFITS.length, err: oErr, low: oLow, vs: oVs, style: oStyle, headScale: oHead, rig: oRig, tex: oTex, chOk: oChAll, chMin: oChMin, chVertsMin: oChVertsMin };
      out.chamfer = G.CHAMFER ? { tris: G.CHAMFER.tris, bevel: G.CHAMFER.bevel, seg: G.CHAMFER.seg, verts: G.CH_BOX.attributes.position.count } : null;
      out.idx = { yelang: idx('夜狼') >= 0 ? idx('夜狼') : 0, laobing: idx('沙场老兵'), lianbing: idx('侦察猎兵'), anime: idx('雪风') >= 0 ? idx('雪风') : G.OUTFITS.findIndex(o => o.anime) };
      const op = G.buildOperator({ outfit: out.idx.yelang, gender: 'male', weapon: 'm4a1', seed: 3 });
      const opHead = op.userData.parts && op.userData.parts.head ? op.userData.parts.head.children[0] : null;
      out.op = { low: !!op.userData.lowpoly, vs: op.userData.visualStyle || null, legacy: op.userData.style, headScale: +(op.userData.parts.head.scale.x).toFixed(2), gear: op.userData.gear || null,
        headCh: !!(opHead && opHead.geometry && opHead.geometry.userData && opHead.geometry.userData.chamferHi), headVerts: opHead && opHead.geometry && opHead.geometry.attributes && opHead.geometry.attributes.position ? opHead.geometry.attributes.position.count : 0 };
      const an = G.buildOperator({ outfit: out.idx.anime, gender: 'female', weapon: 'm4a1', seed: 5 });
      const bl = an.userData.blink || null, fm = bl && bl.openM ? bl.openM : null;
      out.anime = { low: !!an.userData.lowpoly, vs: an.userData.visualStyle || null, anime: !!an.userData.anime, blink: !!an.userData.blink, hair: !!an.userData.hair, style: an.userData.style,
        faceMap: !!(fm && fm.map), faceFlat: fm ? !!fm.flatShading : true, closedMap: !!(bl && bl.closedM && bl.closedM.map && bl.closedM.map !== fm.map), headMats: bl && bl.mats ? bl.mats.length : 0,
        headCh: !!(bl && bl.head && bl.head.geometry && bl.head.geometry.userData && bl.head.geometry.userData.chamferHi), headGroups: bl && bl.head && bl.head.geometry && bl.head.geometry.groups ? bl.head.geometry.groups.length : 0 };
      // ---- 全部武器：289 非近战 + 39 近战高清 ----
      let gErr = 0, gTacz = 0, gLow = 0, mLow = 0, nNon = 0, nMelee = 0, gCh = 0, mCh = 0;
      for (const w of G.WEAPONS) {
        try {
          const gg = w.melee ? G.buildGun(w.id, null, null, []) : G.buildGun(w.id, null, 'iron', []);
          if (w.melee) { nMelee++; if (gg.userData.lowpoly) mLow++; if (gg.userData.visualStyle === 'ravenfield-chamfer') mCh++; }
          else { nNon++; if (gg.userData.style === 'tacz') gTacz++; if (gg.userData.lowpoly) gLow++; if (gg.userData.visualStyle === 'ravenfield-chamfer') gCh++; }
        } catch (e) { gErr++; }
      }
      out.gunAll = { nNon, nMelee, gTacz, gLow, mLow, gErr, gCh, mCh };
      const gs = {};
      for (const id of ['m4a1', 'ak47', 'glock', 'mp5', 'awm', 'rpg7']) {
        const gg = G.buildGun(id, null, 'reddot', []);
        let std = 0, rough = 0, metal = 0, meshes = 0, maps = 0, ch = 0, chVerts = 0;
        gg.traverse(o => { if (!o.isMesh) return; meshes++; const geo = o.geometry; if (geo && geo.userData && geo.userData.chamferHi) { ch++; if (geo.attributes && geo.attributes.position) chVerts += geo.attributes.position.count; } const m = o.material; if (m && m.isMeshStandardMaterial) { std++; if (m.roughness <= 0.75) rough++; if (m.metalness >= 0.5) metal++; if (m.map) maps++; } });
        gs[id] = { low: !!gg.userData.lowpoly, vs: gg.userData.visualStyle || null, style: gg.userData.style, std, rough, metal, meshes, maps, ch, chVerts, opt: gg.userData.optic, mag: !!gg.userData.mag, sight: !!gg.userData.sight };
      }
      out.guns = gs;
      // ---- 全部载具（8 种）高清像素贴图模型 ----
      const g = G.Game, vd = {}, expW = { tank: 16, ifv: 12, jeep: 8, mlrs: 12, apc: 8, spaa: 10, heli: 0, jet: 0 };
      for (const def of G.VEHICLES) {
        const built = g.buildVehicleMesh(def, 0);
        let meshes = 0, maps = 0, ch = 0, chVerts = 0;
        built.group.traverse(o => { if (!o.isMesh) return; meshes++; const geo = o.geometry; if (geo && geo.userData && geo.userData.chamferHi) { ch++; if (geo.attributes && geo.attributes.position) chVerts += geo.attributes.position.count; } const ms = Array.isArray(o.material) ? o.material : [o.material]; for (const m of ms) if (m && m.map) maps++; });
        vd[def.id] = { low: !!built.group.userData.lowpoly, vs: built.group.userData.visualStyle || null, wheels: built.wheels.length, expW: expW[def.id], turret: !!built.turret, muzzle: !!built.muzzle, lod: !!built.group.userData.lod, rotor: !!built.rotor, rotor2: !!built.rotor2, meshes, maps, ch, chVerts };
      }
      out.veh = vd; out.vehN = G.VEHICLES.length;
      return out;
    })())`));

    chk(tag + ' 美术风格：Ravenfield 切角高模 geometry=ravenfield-chamfer-hi，YSM/TaCZ/Polygon/轻量 PBR 保留，无 lowpoly 字段',
      d.art.characters === 'ysm' && d.art.guns === 'tacz' && d.art.scenes === 'polygon' && d.art.lighting === 'lightweight-pbr'
      && d.art.geometry === 'ravenfield-chamfer-hi' && d.art.chamferHi === true
      && d.art.lowpoly === undefined && d.art.lowpolyScope === undefined && d.art.lowpolyAll === undefined, d.art);
    chk(tag + ' 切角高模基础件：CH_BOX ' + (d.chamfer ? d.chamfer.tris : 0) + ' 三角面 / bevel ' + (d.chamfer ? d.chamfer.bevel : 0) + ' / 分段 ' + JSON.stringify(d.chamfer ? d.chamfer.seg : null),
      d.chamfer && d.chamfer.tris >= 280 && d.chamfer.verts >= 800 && d.chamfer.bevel >= 0.09 && d.chamfer.seg && d.chamfer.seg[2] >= 3, d.chamfer);
    chk(tag + ' 全部干员 outfit 切角高模构建零异常：visualStyle/chamferHi 全覆盖、ysm 样式、头身比 1.22、rig 切角、材质带贴图、每套切角网格≥20 且顶点≥1万（' + d.opAll.n + '/' + d.opAll.total + '）',
      d.opAll.n === d.opAll.total && d.opAll.err === 0 && d.opAll.low === 0 && d.opAll.vs === d.opAll.n && d.opAll.style === d.opAll.n && d.opAll.headScale === d.opAll.n && d.opAll.rig === d.opAll.n && d.opAll.tex === d.opAll.n && d.opAll.chOk === d.opAll.n, d.opAll);
    chk(tag + ' 战术干员切角高模：style=ysm / visualStyle=ravenfield-chamfer / headScale=1.22 / CH_BOX 头盒 / gear 保留',
      d.op.low === false && d.op.vs === 'ravenfield-chamfer' && d.op.legacy === 'ysm' && d.op.headScale === 1.22 && d.op.gear && d.op.gear.vest != null && d.op.headCh && d.op.headVerts >= 800, d.op);
    chk(tag + ' 二次元切角高模：64² 大眼脸贴图 + 闭眼眨眼 + 发束摆动 + CH_BOX 六材质组头盒保留',
      d.anime.low === false && d.anime.vs === 'ravenfield-chamfer' && d.anime.anime === true && d.anime.blink && d.anime.hair && d.anime.style === 'ysm' && d.anime.faceMap === true && d.anime.faceFlat === false && d.anime.closedMap === true && d.anime.headMats === 6 && d.anime.headCh && d.anime.headGroups >= 6, d.anime);
    chk(tag + ' 全部非近战武器 289 把切角高模 TaCZ style + 全部 39 把近战切角高模，零 lowpoly、构建零异常',
      d.gunAll.nNon === 289 && d.gunAll.nMelee === 39 && d.gunAll.gTacz === 289 && d.gunAll.gCh === 289 && d.gunAll.mCh === 39 && d.gunAll.gLow === 0 && d.gunAll.mLow === 0 && d.gunAll.gErr === 0, d.gunAll);
    chk(tag + ' 代表枪械切角高模几何 + PBR 纯色材质桶 + 瞄具/弹匣/准星齐全',
      ['m4a1','ak47','glock','mp5','awm','rpg7'].every(id => d.guns[id].low === false && d.guns[id].vs === 'ravenfield-chamfer' && d.guns[id].style === 'tacz' && d.guns[id].ch >= 5 && d.guns[id].chVerts >= 15000 && d.guns[id].maps === 0 && d.guns[id].mag && d.guns[id].sight && d.guns[id].opt === 'reddot')
      && d.guns.m4a1.std >= 6 && d.guns.m4a1.rough >= 6 && d.guns.m4a1.metal >= 2 && d.guns.m4a1.meshes >= 5
      && d.guns.ak47.std >= 6 && d.guns.glock.std >= 4 && d.guns.mp5.std >= 6 && d.guns.awm.std >= 6 && d.guns.rpg7.std >= 4, d.guns);
    const vehOk = d.vehN === 8 && Object.values(d.veh).every(v => v.low === false && v.vs === 'ravenfield-chamfer' && v.wheels === v.expW && v.turret && v.muzzle && v.lod && v.meshes >= 12 && v.maps === 0 && v.ch >= 15 && v.chVerts >= 30000);
    chk(tag + ' 全部 8 种载具切角高模纯色平涂：无贴图平直着色、轮组 16/12/8/12/8/10/0/0、炮塔/炮口/LOD、切角网格≥15 且顶点≥3万',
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
    await b.shot(DIR + 't203_chamfer_soldiers_' + (cfg.m ? 'mb' : 'pc') + '.png');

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
    await b.shot(DIR + 't203_chamfer_guns_' + (cfg.m ? 'mb' : 'pc') + '.png');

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
    await b.shot(DIR + 't203_chamfer_guns2_' + (cfg.m ? 'mb' : 'pc') + '.png');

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
    await b.shot(DIR + 't203_chamfer_vehicles_' + (cfg.m ? 'mb' : 'pc') + '.png');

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
    await b.shot(DIR + 't203_chamfer_vehicles2_' + (cfg.m ? 'mb' : 'pc') + '.png');

    chk(tag + ' 展厅五张截图后仍无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } catch (e) {
    fail++; fails.push(tag + ' 异常 ' + (e && e.message || e));
    console.log('  FAIL ' + tag + ' 异常 :: ' + (e && e.stack || e));
  } finally { try { await b.close(); } catch (e) {} }
}
console.log('\n==== t203 第161批（Ravenfield 切角高模）: ' + pass + ' PASS / ' + fail + ' FAIL ====');
if (fails.length) console.log('FAILS: ' + fails.join(' | '));
process.exit(fail ? 1 : 0);
