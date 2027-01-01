// 第 173 批（v94.79）：去掉二次元脸上其他位置多余的眼睛 —— CH_HEAD 前半球倒角 UV 钳制到脸贴图边缘，仅主 +Z 平面显示一次完整正脸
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

chk('源码：CH_HEAD 前半球倒角归 +Z 组（组 4）且 UV 钳制到脸贴图四边（前上/下棱 V=1/0、前左/右棱 U=0/1、前角点取边缘角），主平面 UV 保持 0..1',
  /s2 > 0 \? 4 : domGroup\(nm, s1 > 0 \? 2 : 3\)/.test(HTML)
  && /s2 > 0 \? 4 : domGroup\(nm, s1 > 0 \? 0 : 1\)/.test(HTML)
  && /sz > 0 \? 4 : domGroup\(nm, 4\)/.test(HTML)
  && /U\[i\]\.push\(s2 > 0 \? \[s1 > 0 \? repAlongX : 0, \(\(t \+ q\) \/ \(2 \* q\)\) \* repAlongY\]/.test(HTML)
  && /s2 > 0 \? \(s1 > 0 \? repAlongY : 0\) : \(j \/ nB\) \* rBevel/.test(HTML)
  && /U\[i\]\.push\(sz > 0 \? \[sx > 0 \? repAlongX : 0, sy > 0 \? repAlongY : 0\]/.test(HTML)
  && /const CH_HEAD = _chamferMakeBox\(CH_BOX_REPS, \{ bevel: 0\.24, faceSeg: 3, edgeSeg: 3, bevelSeg: 4, cornerSeg: 4 \}\)/.test(HTML));

const b = await launch({ width: 1280, height: 720, mobile: false });
const ev = b.ev, wait = b.wait;
try {
  await b.nav(url);
  for (let i = 0; i < 260; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
  chk('启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  const d = J(await ev(`JSON.stringify((()=>{
    const g = G.CH_HEAD, pos = g.attributes.position, uv = g.attributes.uv;
    const q = 0.5 - g.userData.bevel;
    let g4Tris = 0, mainTris = 0, bevTris = 0, clamped = 0, bad = 0, minZ = 9, maxZ = -9, mainU = [9, -9], mainV = [9, -9];
    let g4Start = -1, g4Count = 0, groups = g.groups.length;
    for (const gr of g.groups) if (gr.materialIndex === 4) { g4Start = gr.start; g4Count = gr.count; }
    for (let i = g4Start; i < g4Start + g4Count; i += 3) {
      g4Tris++;
      let allMain = true, umin = 9, umax = -9, vmin = 9, vmax = -9;
      for (let k = 0; k < 3; k++) {
        const vi = i + k, x = pos.getX(vi), y = pos.getY(vi), z = pos.getZ(vi), u = uv.getX(vi), v = uv.getY(vi);
        if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
        if (!(Math.abs(z - 0.5) < 1e-4 && Math.abs(x) <= q + 1e-3 && Math.abs(y) <= q + 1e-3)) allMain = false;
        if (u < umin) umin = u; if (u > umax) umax = u; if (v < vmin) vmin = v; if (v > vmax) vmax = v;
      }
      if (allMain) { mainTris++; if (umin < mainU[0]) mainU[0] = umin; if (umax > mainU[1]) mainU[1] = umax; if (vmin < mainV[0]) mainV[0] = vmin; if (vmax > mainV[1]) mainV[1] = vmax; }
      else {
        bevTris++;
        const uConst = (umax - umin) < 1e-5 && (Math.abs(umin) < 1e-5 || Math.abs(umin - 1) < 1e-5);
        const vConst = (vmax - vmin) < 1e-5 && (Math.abs(vmin) < 1e-5 || Math.abs(vmin - 1) < 1e-5);
        if (uConst || vConst) clamped++; else bad++;
      }
    }
    // 非组 4 的所有顶点均不应来自前半球（z 应 <= q+1e-3 之外只有主平面组 4）
    let otherFrontVerts = 0;
    for (const gr of g.groups) if (gr.materialIndex !== 4) for (let i = gr.start; i < gr.start + gr.count; i++) { if (pos.getZ(i) > q + 1e-3) otherFrontVerts++; }
    // 二次元头：6 材质组、头几何仍是 CH_HEAD、眨眼头盒与脸部材质绑定
    const oi = G.OUTFITS.findIndex(o => o.anime);
    const m = G.buildOperator({ outfit: oi, gender: 'female', weapon: 'm4a1', seed: 3, menuOnly: true });
    let head = null; m.traverse(o => { if (o.isMesh && o.geometry === G.CH_HEAD && Array.isArray(o.material)) head = o; });
    const bl = m.userData.blink;
    // 再抽查 3 种发型二次元角色
    const hairPick = ['long', 'cat', 'hime'].map(hs => G.OUTFITS.findIndex(o => o.anime && o.hairStyle === hs));
    const multi = hairPick.map((idx, k) => { const mm = G.buildOperator({ outfit: idx, gender: 'female', weapon: 'akm', seed: 7 + k, menuOnly: true }); let hd = null; mm.traverse(o => { if (o.isMesh && o.geometry === G.CH_HEAD && Array.isArray(o.material)) hd = o; }); return { idx, six: hd && hd.material.length === 6, g4: !!(hd && hd.material[4] && hd.material[4].map), blink: !!mm.userData.blink, geo: hd && hd.geometry === G.CH_HEAD }; });
    return { groups, g4Count, g4Tris, mainTris, bevTris, clamped, bad, minZ: +minZ.toFixed(3), maxZ: +maxZ.toFixed(3), mainU: mainU.map(v => +v.toFixed(3)), mainV: mainV.map(v => +v.toFixed(3)), otherFrontVerts, q: +q.toFixed(2),
      head: { geo: head && head.geometry === G.CH_HEAD, mats: head && head.material.length, openMap: !!(head && head.material[4].map), closedMap: !!(bl && bl.closedM && bl.closedM.map), mapDiff: !!(bl && bl.closedM && bl.closedM.map && head && bl.closedM.map !== head.material[4].map), blink: !!bl, blinkHead: !!(bl && bl.head === head), openIs4: !!(bl && bl.openM === head.material[4]) }, multi };
  })())`));
  chk('CH_HEAD 组 4 仅覆盖前半球（顶点 z ≥ 0.26，无前半球倒角落到其他组），6 个材质组结构与 bevel 0.24 保持不变',
    d.groups === 6 && d.g4Count > 0 && d.minZ >= 0.259 && d.otherFrontVerts === 0 && d.q === 0.26, d);
  chk('主 +Z 平面（3×3 细分=18 三角面）保留完整 0..1 正脸 UV：两只眼睛与嘴只在正脸出现一次',
    d.mainTris === 18 && d.mainU[0] === 0 && d.mainU[1] === 1 && d.mainV[0] === 0 && d.mainV[1] === 1, d);
  chk('前半球倒角 ' + d.bevTris + ' 个三角面 UV 全部钳制在脸贴图边缘（U 或 V 恒为 0/1 的边缘行列，0 个整幅 UV 重采样）→ 脸颊两侧/下巴/额头边缘不再出现多余眼睛',
    d.bevTris > 100 && d.bad === 0 && d.clamped === d.bevTris, d);
  chk('二次元角色头盒：仍为 CH_HEAD 六材质组、组 4 为睁眼脸贴图（与闭眼贴图不同），眨眼 openM/closedM 绑定不变；长发/猫耳/姬发式抽查全部正常',
    d.head.geo && d.head.mats === 6 && d.head.openMap && d.head.closedMap && d.head.mapDiff && d.head.blink && d.head.blinkHead && d.head.openIs4
    && d.multi.every(x => x.idx >= 0 && x.six && x.g4 && x.blink && x.geo), d.head);

  // 实机特写截图：二次元正脸 + 3/4 侧脸（验证无多余眼睛）
  await ev(`(()=>{ const g = G.Game; g.startBattle({ mode:'tdm', mapId:'train', diff:0, training:true }); g.frozenAI = true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false; return 1; })()`);
  await wait(500);
  const shot = yaw => `(()=>{ const g = G.Game; g.paused = true;
    const ui = document.getElementById('ui'), lf = document.getElementById('lensFx'); if (ui) ui.style.display = 'none'; if (lf) lf.style.display = 'none';
    const sc = new THREE.Scene(); sc.background = new THREE.Color(0x1b242c); window.__sc173 = sc;
    sc.add(new THREE.HemisphereLight(0xbcc8d8, 0x3a423e, 0.72)); sc.add(new THREE.AmbientLight(0x9aa6b2, 0.2));
    const key = new THREE.DirectionalLight(0xfff1dc, 0.86); key.position.set(-3.5, 8, 7); sc.add(key);
    const front = new THREE.DirectionalLight(0xffffff, 0.42); front.position.set(2, 3.2, 9); sc.add(front);
    const oi = G.OUTFITS.findIndex(o => o.anime && o.hairStyle === 'twin');
    const m = G.buildOperator({ outfit: oi, gender: 'female', weapon: 'm4a1', seed: 3, menuOnly: true }); m.rotation.y = ${yaw}; sc.add(m);
    const cam = new THREE.PerspectiveCamera(32, innerWidth / innerHeight, 0.03, 50); cam.position.set(0, 1.72, 1.55); cam.lookAt(0, 1.72, 0); cam.updateProjectionMatrix();
    g.renderer.setRenderTarget(null); g.renderer.render(sc, cam); return 1; })()`;
  await ev(shot('Math.PI')); await wait(350); await b.shot(DIR + 't214_anime_face_front_pc.png');
  await ev(shot('Math.PI + 0.62')); await wait(350); await b.shot(DIR + 't214_anime_face_q34_pc.png');
  chk('二次元正脸/3-4 特写截图后无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
} finally { await b.close(); }
console.log(`\nRESULT: ${pass} PASS / ${fail} FAIL`);
if (fail) { console.log('FAILS: ' + fails.join(' | ')); process.exit(1); }
