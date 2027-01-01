// 第 172 批（v94.78）：溪谷山镇地形高清材质 —— 1024²/2048²/512² 自适应高清地表贴图 + Sobel 法线贴图 + 多尺度细节采样 + 坡度裸岩顶点色 + 加密地形网格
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

chk('源码：高清地形贴图分辨率自适应（低 512² / 触屏 1024² / 桌面高画质 2048²）+ 草叶/短绒纤维按分辨率加密 + Sobel 法线贴图 + 多尺度片元采样',
  /const seg = _qT === 'low' \? 56 : \(_PIX_TOUCH \? 60 : 76\);/.test(HTML)
  && /const TS = lowQ \? 512 : \(_PIX_TOUCH \? 1024 : \(q === 'high' \? 2048 : 1024\)\);/.test(HTML)
  && /const bladeN = Math\.min\(46000, Math\.round\(4200 \* k \* k\)\);/.test(HTML)
  && /const fuzzN = Math\.min\(60000, Math\.round\(5600 \* k \* k\)\);/.test(HTML)
  && /const NS = Math\.min\(TS, 1024\), ncv = document\.createElement\('canvas'\);/.test(HTML)
  && /riverbendGrassNormal/.test(HTML) && /t\.userData\.normalMap = nt;/.test(HTML)
  && /normalMap: terrainNormal, normalScale: new THREE\.Vector2\(1\.05, 1\.05\)/.test(HTML)
  && /terrainMat\.onBeforeCompile = \(sh\) => \{/.test(HTML) && /vMapUv \* 3\.1/.test(HTML) && /vMapUv \* 7\.3/.test(HTML)
  && /customProgramCacheKey = \(\) => 'riverbendTerrainHD172'/.test(HTML)
  && /m\.normalMap && m\.normalMap\.__owned/.test(HTML));
chk('源码：坡度裸岩/崖壁顶点色混合（斜率高处混入 rockStrata，峰顶残草苔藓与河床卵石/河滩细砂层次）',
  /const rockW = clamp\(\(slope - 0\.38\) \* 1\.05 \+ \(h - 2\.1\) \* 0\.16, 0, 0\.82\);/.test(HTML)
  && /const rockStrata = mixColor\(rockC, 0x9a9585/.test(HTML)
  && /if \(rockW > 0\) c = mixColor\(c, rockStrata, rockW\);/.test(HTML)
  && /const peb2 = vnoise\(x, z, 1\.3, 18\.2\)/.test(HTML));

const b = await launch({ width: 1280, height: 720, mobile: false });
const ev = b.ev, wait = b.wait;
try {
  await b.nav(url);
  for (let i = 0; i < 260; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
  chk('启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  const d = J(await ev(`JSON.stringify((()=>{
    const m = G.buildMap('riverbend');
    let ter = null; m.group.traverse(o => { if (o.isMesh && o.name === 'terrain') ter = o; });
    const mt = ter.material, map = mt.map, nm = mt.normalMap;
    const gImg = map.image, mctx = gImg.getContext('2d'), md = mctx.getImageData(0, 0, gImg.width, gImg.height).data;
    let mL = 0, mL2 = 0, mn = 0; for (let i = 0; i < md.length; i += 4 * 37) { const l = md[i] * 0.299 + md[i+1] * 0.587 + md[i+2] * 0.114; mL += l; mL2 += l * l; mn++; }
    const mMean = mL / mn, mapStd = Math.sqrt(Math.max(0, mL2 / mn - mMean * mMean));
    const nImg = nm.image, nctx = nImg.getContext('2d'), nd = nctx.getImageData(0, 0, nImg.width, nImg.height).data;
    let nR = 0, nR2 = 0, nB = 0, nn = 0; for (let i = 0; i < nd.length; i += 4 * 29) { nR += nd[i]; nR2 += nd[i] * nd[i]; nB += nd[i + 2]; nn++; }
    const nMean = nR / nn, nrmStd = Math.sqrt(Math.max(0, nR2 / nn - nMean * nMean));
    // 顶点色分区统计
    const pos = ter.geometry.attributes.position, col = ter.geometry.attributes.color;
    const st = { hill: { n: 0, r: 0, g: 0, b: 0, gray: 0 }, flat: { n: 0, r: 0, g: 0, b: 0, gray: 0 } };
    for (let i = 0; i < pos.count; i += 3) {
      const cx = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3, cz = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3;
      const R = col.getX(i), Gc = col.getY(i), B = col.getZ(i);
      let k = null;
      if (Math.hypot(cx + 28, cz + 36) < 8 || Math.hypot(cx - 35, cz + 36) < 7) k = 'hill'; else if (Math.hypot(cx, cz - 28) < 8) k = 'flat';
      if (k) { const s = st[k]; s.n++; s.r += R; s.g += Gc; s.b += B; if (Math.abs(R - Gc) < 0.045 && Math.abs(Gc - B) < 0.055) s.gray++; }
    }
    for (const k in st) { const s = st[k]; s.r = +(s.r / s.n).toFixed(3); s.g = +(s.g / s.n).toFixed(3); s.b = +(s.b / s.n).toFixed(3); s.gray = +(s.gray / s.n).toFixed(3); }
    // 贴图释放：normalMap 也应随地图一起释放
    const od1 = map.dispose.bind(map), od2 = nm.dispose.bind(nm); let dMap = 0, dNrm = 0;
    map.dispose = () => { dMap++; od1(); }; nm.dispose = () => { dNrm++; od2(); };
    G.disposeMapGroup(m.group);
    const out = {
      verts: pos.count, flat: !!mt.flatShading, vcol: !!mt.vertexColors, noMerge: !!ter.userData.noMerge, std: !!mt.isMeshStandardMaterial,
      mapName: map.name, mapRes: map.image.width, mapUd: map.userData.res, hd: !!map.userData.hdTerrain, blades: map.userData.blades, rep: [map.repeat.x, map.repeat.y],
      aniso: map.anisotropy, minF: map.minFilter === THREE.LinearMipmapLinearFilter, magF: map.magFilter === THREE.LinearFilter, srgb: map.colorSpace === THREE.SRGBColorSpace,
      bump: !!mt.bumpMap, bumpScale: mt.bumpScale, rough: mt.roughness, mapStd: +mapStd.toFixed(2),
      nName: nm && nm.name, nRes: nm && nm.image.width, nUd: nm && nm.userData.res, nRep: nm && [nm.repeat.x, nm.repeat.y], nSrgb: nm && nm.colorSpace === THREE.NoColorSpace,
      nScale: mt.normalScale.x, nBumpStd: +nrmStd.toFixed(2), nBlue: +(nB / nn).toFixed(1),
      hasHook: typeof mt.onBeforeCompile === 'function', hookKey: mt.customProgramCacheKey && mt.customProgramCacheKey(), st, dMap, dNrm
    };
    // 低画质降级：512² 贴图 + 56 段网格，仍保留法线与顶点色
    G.S.settings.quality = 'low'; const ml = G.buildMap('riverbend'); let tl = null; ml.group.traverse(o => { if (o.isMesh && o.name === 'terrain') tl = o; });
    out.low = { verts: tl.geometry.attributes.position.count, res: tl.material.map.image.width, nRes: tl.material.normalMap && tl.material.normalMap.image.width, map: tl.material.map.name, flat: !!tl.material.flatShading };
    G.disposeMapGroup(ml.group); G.S.settings.quality = 'mid';
    return out;
  })())`));
  chk('PC 桌面（中画质）：地形网格加密到 76 段（34656 顶点，仍平直着色+顶点色+不合并），贴图 1024² 高清细节（riverbendGrassDetail、16800 弯曲草叶、无缝 12×12、各向异性 8、mipmap、SRGB）且贴图亮度方差丰富',
    d.verts >= 34000 && d.flat && d.vcol && d.noMerge && d.std && d.mapName === 'riverbendGrassDetail' && d.mapRes === 1024 && d.mapUd === 1024 && d.hd && d.blades >= 16000
    && d.rep[0] === 12 && d.rep[1] === 12 && d.aniso === 8 && d.minF && d.magF && d.srgb && d.bump && d.bumpScale === 0.035 && d.mapStd >= 8, d);
  chk('高清法线贴图：riverbendGrassNormal 1024² 无缝 12×12（线性非颜色空间）、Sobel 起伏方差明显（非纯平面）、normalScale 1.05，凹凸与粗糙度保留',
    d.nName === 'riverbendGrassNormal' && d.nRes === 1024 && d.nUd === 1024 && d.nRep[0] === 12 && d.nRep[1] === 12 && d.nSrgb && d.nScale === 1.05 && d.nBumpStd >= 8 && d.nBlue >= 180 && d.rough === 0.88, d);
  chk('多尺度细节采样钩子：onBeforeCompile 注入 3.1× / 7.3× 二次采样并按亮度调制（缓存键 riverbendTerrainHD172），map.repeat 维持 12×12 旧约定',
    d.hasHook && d.hookKey === 'riverbendTerrainHD172' && d.rep[0] === 12 && d.rep[1] === 12, d);
  chk('坡度裸岩顶点色：山坡区域混入灰褐岩层（灰度面占比 ≥0.25 且不再整片纯灰）、平地保持翠绿（灰度面为 0 且 G 明显高于 R）',
    d.st.hill.n > 100 && d.st.hill.gray >= 0.25 && d.st.hill.gray <= 0.92 && (d.st.hill.g - d.st.hill.r) < 0.06
    && d.st.flat.n > 50 && d.st.flat.gray < 0.03 && (d.st.flat.g - d.st.flat.r) > 0.06, d.st);
  chk('显存回收：disposeMapGroup 同时释放高清底图与法线贴图（__owned），避免切换地图累积显存',
    d.dMap >= 1 && d.dNrm >= 1, { dMap: d.dMap, dNrm: d.dNrm });
  chk('低画质降级通道：quality=low 时退化为 512² 贴图 + 512² 法线 + 56 段网格（18816 顶点），仍保留高清法线与平直着色',
    d.low.verts >= 18000 && d.low.verts < 20000 && d.low.res === 512 && d.low.nRes === 512 && d.low.map === 'riverbendGrassDetail' && d.low.flat, d.low);

  // 实机截图：第三人称地面近景 + 俯瞰 + 山顶裸岩坡
  await ev(`(()=>{ const g = G.Game; g.startBattle({ mode:'tdm', mapId:'riverbend', diff:1, ranked:false, training:false, weather:'clear' });
    g.frozenAI = true; g.subState = 'playing'; g.countdown = 0; g.playerLocked = false; g.paused = false;
    const p = g.player; G.S.settings.thirdPerson = true; p.alive = true; p.hp = 100; p.spawnProtect = 0;
    p.pos.set(0, 0, 26); p.onGround = true; p.vy = 0; p.yaw = 0; p.pitch = -0.42;
    const ui = document.getElementById('ui'); if (ui) ui.style.display = 'none';
    const bar = document.getElementById('chatBar'); if (bar) bar.style.display = 'none';
    document.querySelectorAll('.toast').forEach(e => e.style.display = 'none'); return 1; })()`);
  await wait(600);
  await b.shot(DIR + 't213_ground_fpv_pc.png');
  await ev(`(()=>{ const g = G.Game; g.paused = true; const cam = new THREE.PerspectiveCamera(52, innerWidth / innerHeight, 0.1, 500);
    cam.position.set(-4, 30, 44); cam.lookAt(5, -1, -2); g.renderer.setRenderTarget(null); g.renderer.render(g.scene, cam); return 1; })()`);
  await wait(300);
  await b.shot(DIR + 't213_riverbend_overview_pc.png');
  await ev(`(()=>{ const g = G.Game; const cam = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 500);
    cam.position.set(-19, 8.4, -24); cam.lookAt(-29, 4.0, -37); g.renderer.setRenderTarget(null); g.renderer.render(g.scene, cam); return 1; })()`);
  await wait(300);
  await b.shot(DIR + 't213_hill_slope_pc.png');
  chk('实机高清地形渲染后无脚本错误（法线/多尺度采样 shader 编译通过）', b.errors.length === 0, b.errors.slice(0, 3));
} finally { await b.close(); }

// 移动端（触屏）：60 段网格 + 1024² 高清贴图 / 法线贴图，各向异性 4
const bm = await launch({ width: 960, height: 540, mobile: true });
try {
  await bm.nav(url);
  for (let i = 0; i < 260; i++) { if (await bm.ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await bm.wait(100); }
  const dm = J(await bm.ev(`JSON.stringify((()=>{ const m = G.buildMap('riverbend'); let ter = null; m.group.traverse(o => { if (o.isMesh && o.name === 'terrain') ter = o; });
    const mt = ter.material; const out = { verts: ter.geometry.attributes.position.count, res: mt.map.image.width, nRes: mt.normalMap && mt.normalMap.image.width, map: mt.map.name, aniso: mt.map.anisotropy, flat: !!mt.flatShading, vcol: !!mt.vertexColors, touch: !!G._PIX_TOUCH }; G.disposeMapGroup(m.group); return out; })())`));
  chk('移动端：触屏 60 段网格（≥21600 顶点）+ 1024² 高清地表与法线贴图（省显存）+ 各向异性 4，平直着色与顶点色保持',
    dm.verts >= 21000 && dm.verts < 24000 && dm.res === 1024 && dm.nRes === 1024 && dm.map === 'riverbendGrassDetail' && dm.aniso === 4 && dm.flat && dm.vcol, dm);
  chk('移动端启动/建图无脚本错误', bm.errors.length === 0, bm.errors.slice(0, 3));
} finally { await bm.close(); }
console.log(`\nRESULT: ${pass} PASS / ${fail} FAIL`);
if (fail) { console.log('FAILS: ' + fails.join(' | ')); process.exit(1); }
