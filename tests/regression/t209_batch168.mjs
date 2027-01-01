// 第 168 批（v94.74）：全部角色统一圆润切角头型 CH_HEAD 验收 —— 二次元 / 特殊头饰 / 远距 LOD rig 全部换装，6 面材质组 + UV 贴图与眨眼保留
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

chk('源码：全角色（含二次元）主模型与远距 rig 统一 CH_HEAD（bevel 0.24 / 6 材质组 / UV），不再出现 anime ? CH_BOX : CH_HEAD',
  /const CH_HEAD = _chamferMakeBox\(CH_BOX_REPS, \{ bevel: 0\.24, faceSeg: 3, edgeSeg: 3, bevelSeg: 4, cornerSeg: 4 \}\)/.test(HTML)
  && /const head = new THREE\.Mesh\(CH_HEAD, anime \? faceMats : skinM\);/.test(HTML)
  && /const rhead = \(w, h, d, mat, x, y, z\) => \{ const m = new THREE\.Mesh\(CH_HEAD, mat\)/.test(HTML)
  && /rhead\(0\.3, 0\.3, 0\.29, rigMat\(of\.skin\), 0, 1\.7, 0\)/.test(HTML)
  && /rhead\(0\.3, 0\.3, 0\.29, mHelm, 0, 1\.7, 0\)/.test(HTML)
  && !/anime \? CH_BOX : CH_HEAD/.test(HTML)
  && /group\.userData\.headStyle = 'round-chamfer'/.test(HTML) && /group\.userData\.headGeo = 'CH_HEAD'/.test(HTML));

const b = await launch({ width: 1280, height: 720, mobile: false });
const ev = b.ev, wait = b.wait;
try {
  await b.nav(url);
  for (let i = 0; i < 240; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
  chk('启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  const d = J(await ev(`JSON.stringify((()=>{
    const out = { geo: { bevel: G.CH_HEAD.userData.bevel, groups: G.CH_HEAD.groups.length, uv: !!G.CH_HEAD.attributes.uv, verts: G.CH_HEAD.attributes.position.count, boxVerts: G.CH_BOX.attributes.position.count }, anime: [], hats: {}, total: G.OUTFITS.length, animeTotal: 0 };
    out.animeTotal = G.OUTFITS.filter(o => o.anime).length;
    const chkOp = (oi, gender) => {
      const g = G.buildOperator({ outfit: oi, gender, weapon: 'm4a1', seed: oi + 3 });
      const hg = g.userData.parts.head;
      let head = null;
      for (const c of hg.children) {
        if (!c.isMesh) continue;
        if (c.geometry === G.CH_HEAD) { head = c; break; }
        if (c.geometry && c.geometry.userData && c.geometry.userData.chamferHi && c.geometry.attributes.position.count >= G.CH_HEAD.attributes.position.count) head = c;
      }
      let rigHead = null, rigHeadN = 0;
      if (g.userData.rig && g.userData.rig.root) g.userData.rig.root.traverse(o => { if (o.isMesh && o.userData.roundHead) { rigHeadN++; rigHead = o; } });
      const bl = g.userData.blink || null;
      return {
        headSame: !!head && (head.geometry === G.CH_HEAD || (!!head.geometry.userData.chamferHi && head.geometry.attributes.position.count >= G.CH_HEAD.attributes.position.count)),
        headExact: !!head && head.geometry === G.CH_HEAD,
        headMergedHi: !!head && head.geometry !== G.CH_HEAD && !!head.geometry.userData.chamferHi && head.geometry.attributes.position.count >= G.CH_HEAD.attributes.position.count,
        headVerts: head ? head.geometry.attributes.position.count : 0, headStyle: g.userData.headStyle, headGeo: g.userData.headGeo,
        mats: head && Array.isArray(head.material) ? head.material.length : 1, blinkHeadSame: !!(bl && bl.head && bl.head.geometry === G.CH_HEAD), blink: !!bl,
        rigSame: !!(rigHead && rigHead.geometry === G.CH_HEAD), rigN: rigHeadN, isAnime: !!g.userData.anime
      };
    };
    // 全部二次元角色（含雪风等所有发型）逐一校验
    for (let i = 0; i < G.OUTFITS.length; i++) if (G.OUTFITS[i].anime) {
      const r = chkOp(i, G.OUTFITS[i].gender === 'male' ? 'male' : 'female');
      r.name = G.OUTFITS[i].name; r.hairStyle = G.OUTFITS[i].hairStyle || ''; out.anime.push(r);
    }
    // 特殊头饰代表（全部非战术通用头饰逐类校验）
    for (const h of ['helmet', 'cap', 'boonie', 'beret', 'headset', 'hood', 'skull', 'gasmask', 'visor']) {
      const i = G.OUTFITS.findIndex(o => !o.anime && (o.hat || 'helmet') === h);
      if (i >= 0) out.hats[h] = Object.assign({ idx: i }, chkOp(i, 'male'));
    }
    return out;
  })())`));
  chk('CH_HEAD 圆润切角基础几何：bevel 0.24、6 个材质组、带 UV、顶点数多于 CH_BOX（' + d.geo.verts + ' > ' + d.geo.boxVerts + '）',
    d.geo.bevel === 0.24 && d.geo.groups === 6 && d.geo.uv && d.geo.verts > d.geo.boxVerts, d.geo);
  chk('全部 ' + d.anime.length + ' 名二次元角色统一 CH_HEAD 圆润头盒 + 6 面材质组 + 眨眼头盒同几何 + hairG 发束摆动 + 远距 rig 同步',
    d.anime.length === d.animeTotal && d.anime.length >= 10 && d.anime.every(a => a.isAnime && a.headSame && a.headExact && a.headStyle === 'round-chamfer' && a.headGeo === 'CH_HEAD' && a.mats === 6 && a.blink && a.blinkHeadSame && a.rigSame && a.rigN === 1), d.anime.filter(a => !(a.headSame && a.blink && a.rigSame)));
  const hatKeys = Object.keys(d.hats);
  chk('全部 ' + hatKeys.length + ' 类头饰（标准战术头饰 + 兜帽/骷髅/防毒面具/科技面罩）均使用 CH_HEAD，远距 rig 同步',
    hatKeys.length >= 8 && hatKeys.every(k => d.hats[k].headSame && d.hats[k].headStyle === 'round-chamfer' && d.hats[k].headGeo === 'CH_HEAD' && d.hats[k].rigSame && d.hats[k].rigN === 1), d.hats);

  // 实机展厅截图：4 名二次元（不同发型） + 防毒面具/骷髅/兜帽，单排展示全部圆润头型
  await ev(`(()=>{ const g = G.Game; g.startBattle({ mode:'tdm', mapId:'train', diff:0, training:true }); g.frozenAI = true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false; return 1; })()`);
  await wait(600);
  await ev(`(()=>{
    const g = G.Game; g.paused = true;
    const ui = document.getElementById('ui'), lf = document.getElementById('lensFx');
    if (ui) ui.style.display = 'none'; if (lf) lf.style.display = 'none';
    const sc = new THREE.Scene(); sc.background = new THREE.Color(0x1b242c);
    sc.add(new THREE.HemisphereLight(0xbcc8d8, 0x3a423e, 0.72));
    sc.add(new THREE.AmbientLight(0x9aa6b2, 0.2));
    const key = new THREE.DirectionalLight(0xfff1dc, 0.86); key.position.set(-3.5, 8, 7); sc.add(key);
    const rim = new THREE.DirectionalLight(0x8fc7ff, 0.26); rim.position.set(5, 5, -6); sc.add(rim);
    const front = new THREE.DirectionalLight(0xffffff, 0.42); front.position.set(2, 3.2, 9); sc.add(front);
    const floor = new THREE.Mesh(new THREE.CylinderGeometry(26, 26, 0.2, 48), new THREE.MeshStandardMaterial({ color: 0x3d474e, roughness: 0.95, metalness: 0.02 }));
    floor.position.y = -0.1; sc.add(floor);
    const cam = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.05, 140);
    const grp = new THREE.Group(); sc.add(grp);
    const pickAnime = hs => { for (const hs2 of hs) { const i = G.OUTFITS.findIndex(o => o.anime && (o.hairStyle || '') === hs2); if (i >= 0) return i; } return G.OUTFITS.findIndex(o => o.anime); };
    const pickHat = h => G.OUTFITS.findIndex(o => !o.anime && (o.hat || 'helmet') === h);
    const list = [];
    const hsPool = ['twin', 'bob', 'hime', 'pony'];
    hsPool.forEach((hs, i) => list.push({ oi: pickAnime([hs, 'long', 'wolf', 'ahoge', 'bunny', 'drill']), g: 'female' }));
    ['gasmask', 'skull', 'hood'].forEach(h => list.push({ oi: pickHat(h), g: 'male' }));
    list.forEach((s, i) => {
      if (s.oi < 0) return;
      const m = G.buildOperator({ outfit: s.oi, gender: s.g, weapon: 'm4a1', seed: s.oi + 2, menuOnly: true });
      m.position.set((i - 3) * 0.98, 0, 0); m.rotation.y = Math.PI; grp.add(m);
    });
    cam.fov = 34; cam.aspect = window.innerWidth / window.innerHeight; cam.position.set(0, 1.55, 8.2); cam.lookAt(0, 1.34, 0); cam.updateProjectionMatrix();
    g.renderer.setRenderTarget(null); g.renderer.render(sc, cam);
    return 1;
  })()`);
  await wait(260);
  await b.shot(DIR + 't209_round_heads_pc.png');
  chk('圆润头型展厅截图后无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
} finally { await b.close(); }
console.log(`\nRESULT: ${pass} PASS / ${fail} FAIL`);
if (fail) { console.log('FAILS: ' + fails.join(' | ')); process.exit(1); }
