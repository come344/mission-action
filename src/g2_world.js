/* ============================================================
 * g2_world.js —— 地图生成 / 碰撞 / 导航网格 / 人物与枪械模型
 * ============================================================ */
'use strict';

const CELL = 1.0;
const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);
const UNIT_CYL = new THREE.CylinderGeometry(0.5, 0.5, 1, 8);
const UNIT_CONE = new THREE.ConeGeometry(0.5, 1, 8);
const UNIT_SPH = new THREE.SphereGeometry(0.5, 8, 6);
// 第 86 批：单位基础几何体全局共享，地图释放（disposeMapGroup）时跳过
[UNIT_BOX, UNIT_CYL, UNIT_CONE, UNIT_SPH].forEach(g => { g.__shared = true; });

/* ============================================================
 * 第 161 批（v94.67）：Ravenfield 式切角高模 —— 人物 / 武器 / 载具统一使用
 * 多段切角方块 + 高段切角圆柱：保留高清像素 / TaCZ / YSM 贴图，几何升级为圆润倒角高模。
 *  - CH_BOX：6 平面 2×2 细分 + 12 棱 2×3 段倒角 + 8 角 3×3 球面切角（约 300+ 三角面，法线平滑）
 *  - CH_BOX_MULTI：同几何带 6 面材质组（+X,-X,+Y,-Y,+Z,-Z），用于二次元脸贴图头盒
 *  - CH_CYL：18 段圆柱 + 上下端 3 段切角
 * ============================================================ */
function _chamferMakeBox(reps, opt) {
  opt = opt || {};
  const h = 0.5, b = opt.bevel != null ? opt.bevel : 0.105, q = h - b;
  const nF = opt.faceSeg || 2, nL = opt.edgeSeg || 2, nB = opt.bevelSeg || 3, nC = opt.cornerSeg || 3;
  reps = reps || [[1,1],[1,1],[1,1],[1,1],[1,1],[1,1]];
  const rw = reps[2][0], rd = reps[2][1], rh = reps[0][1];
  const rBevel = Math.max(1, Math.round(Math.max(rw, rh, rd) * 0.25));
  const buckets = []; for (let k = 0; k < 6; k++) buckets.push({ pos: [], nor: [], uv: [] });
  const pushTri = (g, a, bb, c, na, nb, nc, ua, ub, uc) => {
    const e1x = bb[0]-a[0], e1y = bb[1]-a[1], e1z = bb[2]-a[2];
    const e2x = c[0]-a[0], e2y = c[1]-a[1], e2z = c[2]-a[2];
    const nx = e1y*e2z - e1z*e2y, ny = e1z*e2x - e1x*e2z, nz = e1x*e2y - e1y*e2x;
    if (Math.hypot(nx, ny, nz) < 1e-10) return;
    const hx = na[0]+nb[0]+nc[0], hy = na[1]+nb[1]+nc[1], hz = na[2]+nb[2]+nc[2];
    if (nx*hx + ny*hy + nz*hz < 0) { const t = bb; bb = c; c = t; const tn = nb; nb = nc; nc = tn; const tu = ub; ub = uc; uc = tu; }
    const B = buckets[g];
    B.pos.push(a[0],a[1],a[2], bb[0],bb[1],bb[2], c[0],c[1],c[2]);
    B.nor.push(na[0],na[1],na[2], nb[0],nb[1],nb[2], nc[0],nc[1],nc[2]);
    B.uv.push(ua[0],ua[1], ub[0],ub[1], uc[0],uc[1]);
  };
  const quad = (g, p00, p10, p11, p01, n00, n10, n11, n01, u00, u10, u11, u01) => {
    pushTri(g, p00, p10, p11, n00, n10, n11, u00, u10, u11);
    pushTri(g, p00, p11, p01, n00, n11, n01, u00, u11, u01);
  };
  const domGroup = (n, fallback) => {
    const ax = Math.abs(n[0]), ay = Math.abs(n[1]), az = Math.abs(n[2]);
    if (ax >= ay && ax >= az) return n[0] >= 0 ? 0 : 1;
    if (ay >= az) return n[1] >= 0 ? 2 : 3;
    return n[2] >= 0 ? 4 : 5;
  };
  // 6 个主平面（保留 BoxGeometry 材质组顺序 + 贴图朝向）
  const faceDefs = [
    { g: 0, pos: (a, c) => [h, c, -a], n: [1, 0, 0], u: (a, c) => [((a + q) / (2 * q)) * reps[0][0], ((c + q) / (2 * q)) * reps[0][1]] },
    { g: 1, pos: (a, c) => [-h, c, a], n: [-1, 0, 0], u: (a, c) => [((a + q) / (2 * q)) * reps[1][0], ((c + q) / (2 * q)) * reps[1][1]] },
    { g: 2, pos: (a, c) => [a, h, -c], n: [0, 1, 0], u: (a, c) => [((a + q) / (2 * q)) * reps[2][0], ((c + q) / (2 * q)) * reps[2][1]] },
    { g: 3, pos: (a, c) => [a, -h, c], n: [0, -1, 0], u: (a, c) => [((a + q) / (2 * q)) * reps[3][0], ((c + q) / (2 * q)) * reps[3][1]] },
    { g: 4, pos: (a, c) => [a, c, h], n: [0, 0, 1], u: (a, c) => [((a + q) / (2 * q)) * reps[4][0], ((c + q) / (2 * q)) * reps[4][1]] },
    { g: 5, pos: (a, c) => [-a, c, -h], n: [0, 0, -1], u: (a, c) => [((a + q) / (2 * q)) * reps[5][0], ((c + q) / (2 * q)) * reps[5][1]] }
  ];
  for (const f of faceDefs) {
    const P = [], N = [], U = [];
    for (let i = 0; i <= nF; i++) { P.push([]); N.push([]); U.push([]); for (let j = 0; j <= nF; j++) { const a = -q + 2 * q * i / nF, c = -q + 2 * q * j / nF; P[i].push(f.pos(a, c)); N[i].push(f.n); U[i].push(f.u(a, c)); } }
    for (let i = 0; i < nF; i++) for (let j = 0; j < nF; j++) quad(f.g, P[i][j], P[i+1][j], P[i+1][j+1], P[i][j+1], N[i][j], N[i+1][j], N[i+1][j+1], N[i][j+1], U[i][j], U[i+1][j], U[i+1][j+1], U[i][j+1]);
  }
  // 第 173 批：二次元脸贴图不再外溢到切角面 —— 朝 +Z 的前半球倒角（前上/前下/前左/前右棱 + 前四角）统一归 +Z 材质组（组 4），
  // 但 UV 钳制到脸贴图四条边（U/V 取 0 或 1 的边缘列/行），只采样额头/脸颊/下巴边缘肤色，不再用 0..1 整幅贴图重复画出多余眼睛；
  // 主 +Z 平面仍保持完整 0..1 UV（正脸五官只出现一次），后/侧/顶/底倒角沿用原分组逻辑，战术单材质角色不受影响
  // 12 条棱倒角（四分之一圆弧，法线径向平滑）
  const repAlongX = rw, repAlongY = rh, repAlongZ = rd;
  for (const s1 of [-1, 1]) for (const s2 of [-1, 1]) {
    // 沿 X 的棱：y=s1, z=s2
    {
      const P = [], N = [], U = [];
      for (let i = 0; i <= nL; i++) { P.push([]); N.push([]); U.push([]); const t = -q + 2 * q * i / nL;
        for (let j = 0; j <= nB; j++) { const th = (Math.PI / 2) * j / nB, cs = Math.cos(th), sn = Math.sin(th);
          P[i].push([t, s1 * (q + b * cs), s2 * (q + b * sn)]); N[i].push([0, s1 * cs, s2 * sn]);
          U[i].push([((t + q) / (2 * q)) * repAlongX, s2 > 0 ? (s1 > 0 ? repAlongY : 0) : (j / nB) * rBevel]); } }
      for (let i = 0; i < nL; i++) for (let j = 0; j < nB; j++) { const nm = [0, s1 * Math.cos((j + 0.5) * Math.PI / 2 / nB), s2 * Math.sin((j + 0.5) * Math.PI / 2 / nB)]; const g = s2 > 0 ? 4 : domGroup(nm, s1 > 0 ? 2 : 3); quad(g, P[i][j], P[i+1][j], P[i+1][j+1], P[i][j+1], N[i][j], N[i+1][j], N[i+1][j+1], N[i][j+1], U[i][j], U[i+1][j], U[i+1][j+1], U[i][j+1]); }
    }
    // 沿 Y 的棱：x=s1, z=s2
    {
      const P = [], N = [], U = [];
      for (let i = 0; i <= nL; i++) { P.push([]); N.push([]); U.push([]); const t = -q + 2 * q * i / nL;
        for (let j = 0; j <= nB; j++) { const th = (Math.PI / 2) * j / nB, cs = Math.cos(th), sn = Math.sin(th);
          P[i].push([s1 * (q + b * cs), t, s2 * (q + b * sn)]); N[i].push([s1 * cs, 0, s2 * sn]);
          U[i].push(s2 > 0 ? [s1 > 0 ? repAlongX : 0, ((t + q) / (2 * q)) * repAlongY] : [((t + q) / (2 * q)) * repAlongY, (j / nB) * rBevel]); } }
      for (let i = 0; i < nL; i++) for (let j = 0; j < nB; j++) { const nm = [s1 * Math.cos((j + 0.5) * Math.PI / 2 / nB), 0, s2 * Math.sin((j + 0.5) * Math.PI / 2 / nB)]; const g = s2 > 0 ? 4 : domGroup(nm, s1 > 0 ? 0 : 1); quad(g, P[i][j], P[i+1][j], P[i+1][j+1], P[i][j+1], N[i][j], N[i+1][j], N[i+1][j+1], N[i][j+1], U[i][j], U[i+1][j], U[i+1][j+1], U[i][j+1]); }
    }
    // 沿 Z 的棱：x=s1, y=s2
    {
      const P = [], N = [], U = [];
      for (let i = 0; i <= nL; i++) { P.push([]); N.push([]); U.push([]); const t = -q + 2 * q * i / nL;
        for (let j = 0; j <= nB; j++) { const th = (Math.PI / 2) * j / nB, cs = Math.cos(th), sn = Math.sin(th);
          P[i].push([s1 * (q + b * cs), s2 * (q + b * sn), t]); N[i].push([s1 * cs, s2 * sn, 0]); U[i].push([((t + q) / (2 * q)) * repAlongZ, (j / nB) * rBevel]); } }
      for (let i = 0; i < nL; i++) for (let j = 0; j < nB; j++) { const nm = [s1 * Math.cos((j + 0.5) * Math.PI / 2 / nB), s2 * Math.sin((j + 0.5) * Math.PI / 2 / nB), 0]; const g = domGroup(nm, s1 > 0 ? 0 : 1); quad(g, P[i][j], P[i+1][j], P[i+1][j+1], P[i][j+1], N[i][j], N[i+1][j], N[i+1][j+1], N[i][j+1], U[i][j], U[i+1][j], U[i+1][j+1], U[i][j+1]); }
    }
  }
  // 8 个角球面切角
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    const cx = sx * q, cy = sy * q, cz = sz * q;
    const P = [], N = [], U = [];
    for (let i = 0; i <= nC; i++) { P.push([]); N.push([]); U.push([]); const uAng = (Math.PI / 2) * i / nC;
      for (let j = 0; j <= nC; j++) { const vAng = (Math.PI / 2) * j / nC;
        const dx = sx * Math.cos(uAng), dy = sy * Math.sin(uAng) * Math.cos(vAng), dz = sz * Math.sin(uAng) * Math.sin(vAng);
        P[i].push([cx + b * dx, cy + b * dy, cz + b * dz]); N[i].push([dx, dy, dz]);
        U[i].push(sz > 0 ? [sx > 0 ? repAlongX : 0, sy > 0 ? repAlongY : 0] : [(j / nC) * rBevel, (i / nC) * rBevel]); } }
    for (let i = 0; i < nC; i++) for (let j = 0; j < nC; j++) {
      const um = (Math.PI / 2) * (i + 0.5) / nC, vm = (Math.PI / 2) * (j + 0.5) / nC;
      const nm = [sx * Math.cos(um), sy * Math.sin(um) * Math.cos(vm), sz * Math.sin(um) * Math.sin(vm)];
      const g = sz > 0 ? 4 : domGroup(nm, 4);
      quad(g, P[i][j], P[i+1][j], P[i+1][j+1], P[i][j+1], N[i][j], N[i+1][j], N[i+1][j+1], N[i][j+1], U[i][j], U[i+1][j], U[i+1][j+1], U[i][j+1]);
    }
  }
  // 合并 6 个材质组
  const pos = [], nor = [], uv = [], groups = [];
  for (let k = 0; k < 6; k++) {
    const B = buckets[k]; const start = pos.length / 3;
    for (let i = 0; i < B.pos.length; i++) pos.push(B.pos[i]);
    for (let i = 0; i < B.nor.length; i++) nor.push(B.nor[i]);
    for (let i = 0; i < B.uv.length; i++) uv.push(B.uv[i]);
    const count = pos.length / 3 - start;
    if (count > 0) groups.push({ start, count, mat: k });
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nor), 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2));
  for (const gr of groups) geo.addGroup(gr.start, gr.count, gr.mat);
  geo.computeBoundingSphere(); geo.computeBoundingBox();
  geo.__shared = true;
  geo.userData = { chamferHi: true, tris: pos.length / 9, bevel: b, seg: [nF, nL, nB, nC] };
  return geo;
}
function _chamferMakeCyl(seg, b, capSeg, uvRep) {
  seg = seg || 18; b = b == null ? 0.13 : b; capSeg = capSeg || 3; uvRep = uvRep || 1;
  const r = 0.5, h = 0.5, pts = [];
  pts.push(new THREE.Vector2(0, -h));
  pts.push(new THREE.Vector2(r - b, -h));
  for (let i = 1; i <= capSeg; i++) { const a = -Math.PI / 2 + (Math.PI / 2) * i / capSeg; pts.push(new THREE.Vector2((r - b) + b * Math.cos(a), (-h + b) + b * Math.sin(a))); }
  for (let i = 0; i <= 1; i++) pts.push(new THREE.Vector2(r, -h + b + i * (1 - 2 * b)));
  for (let i = 1; i <= capSeg; i++) { const a = (Math.PI / 2) * i / capSeg; pts.push(new THREE.Vector2((r - b) + b * Math.cos(a), (h - b) + b * Math.sin(a))); }
  pts.push(new THREE.Vector2(0, h));
  const geo = new THREE.LatheGeometry(pts, seg);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2 * uvRep, uv.getY(i) * 2 * uvRep);
  uv.needsUpdate = true;
  geo.computeVertexNormals(); geo.computeBoundingSphere(); geo.computeBoundingBox();
  geo.__shared = true; geo.userData = { chamferHi: true, seg, bevel: b, cyl: true };
  return geo;
}
const CH_BOX_REPS = [[1,1],[1,1],[1,1],[1,1],[1,1],[1,1]];
const CH_BOX = _chamferMakeBox(CH_BOX_REPS);
// 第 166 批：圆润切角头型 CH_HEAD —— 更大倒角（0.24）+ 更细分段，脸颊/下颌/额头明显圆润；第 168 批起全部角色（战术 / 二次元 / 远距 LOD rig）统一使用 CH_HEAD，6 面材质组与 UV 保留
const CH_HEAD = _chamferMakeBox(CH_BOX_REPS, { bevel: 0.24, faceSeg: 3, edgeSeg: 3, bevelSeg: 4, cornerSeg: 4 }); CH_HEAD.__shared = true;
const CH_CYL = _chamferMakeCyl(18, 0.13, 3, 1);
const CH_CYL_PIX = _chamferMakeCyl(18, 0.13, 3, 1);
const _CH_SPH = new THREE.SphereGeometry(0.5, 16, 12); _CH_SPH.__shared = true; _CH_SPH.userData = { chamferHi: true, hiSphere: true };
const _CH_GEO_CACHE = new Map();
function chamferBoxGeo(repsKey) {
  const k = repsKey.join(';');
  let g = _CH_GEO_CACHE.get(k);
  if (!g) { g = _chamferMakeBox(repsKey); _CH_GEO_CACHE.set(k, g); }
  return g;
}
function chamferBoxGeoFor(w, h, d, repFn) {
  const rep = repFn || (n => Math.max(1, Math.min(10, Math.round(n / 0.19))));
  const reps = [[rep(d), rep(h)], [rep(d), rep(h)], [rep(w), rep(d)], [rep(w), rep(d)], [rep(w), rep(h)], [rep(w), rep(h)]];
  return chamferBoxGeo(reps);
}
const MATC = {};
function mat(color, opt) {
  const key = color + (opt && (opt.emissive || opt.transparent) ? 'e' + (opt.emissive || 0) + 't' + (opt.transparent ? opt.opacity : 0) : '');
  if (!MATC[key]) {
    const o = { color };
    if (opt && opt.emissive) { o.emissive = opt.emissive; o.emissiveIntensity = opt.ei || 0.6; }
    if (opt && opt.transparent) { o.transparent = true; o.opacity = opt.opacity; }
    MATC[key] = new THREE.MeshLambertMaterial(o);
    MATC[key].__shared = true;   // 第 86 批：全局缓存材质标记，地图释放时不 dispose
  }
  return MATC[key];
}
G.mat = mat;
G.ART_STYLE = { characters: 'ysm', scenes: 'polygon', lighting: 'lightweight-pbr', guns: 'tacz', version: 'v96', geometry: 'ravenfield-chamfer-hi', chamferHi: true };   // 第 161 批：三类模型统一 Ravenfield 式切角高模   // 第 115/116 批美术风格标记

/* ============================================================
 * 第 13 批：像素方块风材质系统（参考《像素射击》《迷你世界》）
 * 每张地图先产出「三视图」（tools/map_threeview.html 生成像素风正/侧/俯视图），
 * 再按三视图里的体块 + 配色落地：16 色阶以内的像素格贴图、硬边描边、暗缝、高光块。
 *  - pixelSet(color)      ：按主色生成 256×256 像素图集（2×2 分区：棋盘平铺 / 砖块 / 金属板 / 警示斜纹）
 *  - pixelGeo(quad,w,h,d) ：按方块三向尺寸把图集平铺成 0.25m 像素格（NearestFilter 锯齿硬边）
 *  - pixelGround(base,kind)：16×16 像素地面（棋盘块 + 碎石/雪点/沙砾）
 *  - pixelSky(meta)       ：64×32 像素天空盒（色带渐变 + 方块云 + 日月 + 夜景星点 + 剪影）
 * ============================================================ */
const PIXC = {}, PIXGEO = {}, PIX_MAT = {};
const PIX_TILE = 2.0;                         // 贴图块覆盖 2 米（高清图集 512²，细节线宽 1~6px）
// 第 106 批性能优化：触屏/移动端 128² 分区贴图 + 4x 各向异性（显存/采样带宽约为 256²+8x 的 1/4），桌面保留 256²+8x 高清观感
const _PIX_TOUCH = (() => { try { return (('ontouchstart' in window) || navigator.maxTouchPoints > 0) && window.matchMedia('(pointer: coarse)').matches; } catch (e) { return false; } })();
const PIX_Q_SIZE_EFF = _PIX_TOUCH ? 128 : 256;
const PIX_ANISO_EFF = _PIX_TOUCH ? 4 : 8;
let _pixStyle = 'metal';                      // 当前贴图主题（地图构建期由 buildMap 切换，其余默认金属工业风）
let _pixMapKeys = null;                       // 构建当前地图时创建的贴图 key 集合，随地图释放统一回收显存
const PIX_LRU = [];                           // 超过上限时淘汰最久未使用的地图贴图，避免切图累积显存
const PIX_CACHE_MAX = 96;                     // 第 106 批：保持 96（手机端单纹理像素已降为 1/4，无需再缩缓存；64 会导致全图连续构建时反复重绘）
/* 第 104 批：高清主题建筑贴图 —— 44 张地图按建筑风格映射到 10 套主题（砖墙/石砌/混凝土/工业钢构/金属波纹板/木构/灰泥/砂岩/雪地/现代玻璃幕墙） */
const PIX_STYLE_MAP = {
  oldtown: 'brick', campus: 'brick', school: 'brick', railway: 'brick', armorruins: 'brick',
  museum: 'stone', quarry: 'stone', ruins: 'sandstone', canyon: 'sandstone', desert: 'sandstone',
  armordunes: 'sandstone', armorairbase: 'sandstone', farmland: 'sandstone', vineyard: 'wood',
  jungle: 'wood', armorjungle: 'wood', island: 'plaster', resort: 'plaster', ski: 'snow', snow: 'snow',
  armorsnow: 'snow', arcticport: 'snow', harbor: 'metal', docks: 'metal', shipyard: 'metal',
  armorport: 'metal', armornaval: 'metal', armorsolar: 'metal', skyport: 'metal', train: 'concrete',
  metro: 'concrete', bunker: 'concrete', armorvalley: 'concrete', factory: 'industrial',
  reactor: 'industrial', fortress: 'industrial', volcano: 'industrial', armorfield: 'industrial',
  airport: 'modern', casino: 'modern', megacity: 'modern', night: 'modern', hospital: 'modern',
  stadium: 'modern', skycarrier: 'metal', amusepark: 'plaster', stormbridge: 'metal', icecamp: 'snow',
  armorvolcano: 'industrial', armorspace: 'modern', riverbend: 'wood', nuketown: 'wood'
};
function pixelStyleForMap(meta) {
  const id = (meta && meta.id) || '';
  if (PIX_STYLE_MAP[id]) return PIX_STYLE_MAP[id];
  return ({
    night: 'modern', urban: 'brick', desert: 'sandstone', snow: 'snow', jungle: 'wood', island: 'plaster',
    harbor: 'metal', metro: 'concrete', factory: 'industrial', train: 'brick'
  })[meta && meta.kind] || 'concrete';
}
function rgbOf(c) { return [(c >> 16) & 255, (c >> 8) & 255, c & 255]; }
function hexOf(r, g, b) { r = Math.round(clamp(r, 0, 255)); g = Math.round(clamp(g, 0, 255)); b = Math.round(clamp(b, 0, 255)); return (r << 16) | (g << 8) | b; }
function shade(c, f) { const a = rgbOf(c); return hexOf(a[0] * f, a[1] * f, a[2] * f); }
function mixColor(a, b, t) { const A = rgbOf(a), B = rgbOf(b); return hexOf(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t); }
function cssHex(c) { return '#' + ('000000' + (c >>> 0).toString(16)).slice(-6); }
function cssA(c, a) { const v = rgbOf(c); return 'rgba(' + v[0] + ',' + v[1] + ',' + v[2] + ',' + a + ')'; }

/* 高清 2×2 图集（每个分区 256²）：Q0 地面/板砖  Q1 墙体  Q2 金属板/木箱  Q3 斜纹警示/沙袋
 * 每套主题的 Q1/Q2 使用不同纹理结构（砖缝 / 砌石块 / 模板孔 / 波纹钢 / 木板 / 灰泥 / 砂岩层 / 雪霜冰棱 / 玻璃幕墙），
 * 同一主色在不同地图会自动套用该地图主题，避免所有地图看起来都是同一种方块。 */
function pixDrawAtlas(cv, color, style) {
  const c = cv.getContext('2d');
  const Q = 256, W = 512;
  const R = mulberry32((color * 2654435761 + 0x9e3779b9 + style.length * 7919 + style.charCodeAt(0) * 131) >>> 0);
  const rnd = (a, b) => a + R() * (b - a);
  const line = (x1, y1, x2, y2, col, a, w) => { c.strokeStyle = cssA(col, a == null ? 1 : a); c.lineWidth = w || 1; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); };
  const poly = pts => { c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]); c.closePath(); };
  const speckle = (ox, oy, n, dark, light, maxS) => {
    for (let i = 0; i < n; i++) {
      const x = ox + R() * Q, y = oy + R() * Q, s = rnd(1, maxS || 2.6);
      c.fillStyle = cssA(R() < 0.5 ? dark : light, rnd(0.05, 0.16));
      c.fillRect(x, y, s, s);
    }
  };
  const crack = (ox, oy, col, alpha) => {
    let x = ox + rnd(20, Q - 20), y = oy + rnd(10, Q - 60);
    c.strokeStyle = cssA(col, alpha); c.lineWidth = 1.3; c.beginPath(); c.moveTo(x, y);
    for (let i = 0; i < 7; i++) { x += rnd(-16, 18); y += rnd(8, 22); c.lineTo(x, y); }
    c.stroke();
  };
  const grime = (ox, oy, h, col, a) => {
    const g = c.createLinearGradient(0, oy + Q - h, 0, oy + Q);
    g.addColorStop(0, cssA(col, 0)); g.addColorStop(1, cssA(col, a));
    c.fillStyle = g; c.fillRect(ox, oy + Q - h, Q, h);
  };

  // ============ Q0：地面 / 地砖 / 木板 / 花纹钢板 ============
  (function q0() {
    const ox = 0, oy = 0;
    if (style === 'vehicle') {
      // 第 106 批：载具专属贴图 —— 履带/轮胎防滑纹 + 橡胶磨损，不再复用建筑/地砖贴图
      c.fillStyle = cssHex(shade(color, 0.70)); c.fillRect(ox, oy, Q, Q);
      for (let r = 0; r < 8; r++) {
        const y = oy + r * 32;
        for (let k = 0; k < 6; k++) {
          const x = ox + k * 44 + (r % 2 ? 18 : 0) - 8;
          c.fillStyle = cssHex(shade(color, 1.02 + R() * 0.12)); c.fillRect(x, y + 5, 34, 20);
          c.fillStyle = cssA(0xffffff, 0.16); c.fillRect(x, y + 5, 34, 2.5);
          c.fillStyle = cssA(0x000000, 0.5); c.fillRect(x, y + 23, 34, 4.5);
          c.fillStyle = cssA(0x000000, 0.32); c.fillRect(x + 32, y + 5, 3, 20);
        }
      }
      for (let i = 0; i < 24; i++) { c.fillStyle = cssA(0x8a6a3e, rnd(0.10, 0.26)); c.beginPath(); c.ellipse(ox + rnd(0, Q), oy + rnd(0, Q), rnd(3, 10), rnd(2, 5), 0, 0, 6.3); c.fill(); }
      speckle(ox, oy, 90, 0x000000, 0xffffff, 2.2); grime(ox, oy, 34, 0x1a1410, 0.34);
      return;
    }
    c.fillStyle = cssHex(shade(color, 0.92)); c.fillRect(ox, oy, Q, Q);
    if (style === 'wood') {
      for (let r = 0; r < 8; r++) {
        const y = oy + r * 32, tone = 0.92 + R() * 0.16;
        c.fillStyle = cssHex(shade(color, tone)); c.fillRect(ox, y, Q, 32);
        c.fillStyle = cssA(0x000000, 0.32); c.fillRect(ox, y, Q, 2.5);
        c.fillStyle = cssA(0xffffff, 0.10); c.fillRect(ox, y + 3, Q, 1.5);
        for (let k = 0; k < 9; k++) {
          const gy = y + rnd(5, 29); c.strokeStyle = cssA(R() < 0.5 ? 0x000000 : 0xffffff, rnd(0.05, 0.13)); c.lineWidth = 1;
          c.beginPath(); c.moveTo(ox + rnd(0, 60), gy);
          for (let x = 20; x <= Q; x += 32) c.lineTo(ox + x, gy + Math.sin(x * 0.05 + r) * 2.2);
          c.stroke();
        }
        const jx = ox + ((r * 97 + 41) % (Q - 30)) + 10; c.fillStyle = cssA(0x000000, 0.45); c.fillRect(jx, y + 2, 3, 28);
        c.fillStyle = cssA(0xffe7b0, 0.16); c.fillRect(jx + 3, y + 2, 1, 28);
      }
    } else if (style === 'metal' || style === 'industrial' || style === 'modern') {
      c.fillStyle = cssHex(shade(color, 0.97)); c.fillRect(ox, oy, Q, Q);
      // 2×2 钢板 + 菱形防滑凸纹
      for (let gy = 0; gy < 2; gy++) for (let gx = 0; gx < 2; gx++) {
        const tx = ox + gx * 128, ty = oy + gy * 128;
        c.fillStyle = cssHex(shade(color, 0.95 + ((gx + gy) % 2) * 0.05)); c.fillRect(tx + 2, ty + 2, 124, 124);
        c.fillStyle = cssA(0x000000, 0.34); c.fillRect(tx, ty, 128, 2); c.fillRect(tx, ty, 2, 128);
        c.fillStyle = cssA(0xffffff, 0.10); c.fillRect(tx + 2, ty + 2, 124, 1.5);
        for (let ry = 10; ry < 122; ry += 14) for (let rx = 10; rx < 122; rx += 14) {
          const dir = ((rx + ry) / 14 | 0) % 2 === 0;
          c.strokeStyle = cssA(dir ? 0xffffff : 0x000000, dir ? 0.16 : 0.22); c.lineWidth = 2.2;
          c.beginPath(); c.moveTo(tx + rx - 3, ty + ry + (dir ? 2 : -2)); c.lineTo(tx + rx + 3, ty + ry + (dir ? -2 : 2)); c.stroke();
        }
        c.fillStyle = cssA(0x000000, 0.45);
        [[8, 8], [120, 8], [8, 120], [120, 120]].forEach(p => { c.beginPath(); c.arc(tx + p[0], ty + p[1], 3.2, 0, 6.3); c.fill(); });
      }
      for (let i = 0; i < 5; i++) { const sx = ox + rnd(10, 240), sy = oy + rnd(10, 240); line(sx, sy, sx + rnd(-40, 40), sy + rnd(-40, 40), 0xffffff, 0.13, 1.2); }
      speckle(ox, oy, 140, 0x000000, 0xffffff, 2);
    } else {
      // 石砖 / 混凝土 / 灰泥 / 砂岩 / 雪地：4×4 石板错缝
      const rows = 8, bh = 32;
      for (let r = 0; r < rows; r++) {
        const off = (r % 2) * 32;
        for (let j = -1; j < 5; j++) {
          const bx = ox + off + j * 64, by = oy + r * bh;
          if (bx >= ox + Q) continue;
          const t = 0.9 + R() * 0.16;
          c.fillStyle = cssHex(shade(color, t));
          c.fillRect(Math.max(ox, bx + 1.5), by + 1.5, Math.min(61, Q - (bx - ox)), bh - 3);
          if (bx >= ox - 1) { c.fillStyle = cssA(0xffffff, 0.09); c.fillRect(bx + 2, by + 2, 58, 1.5); }
          c.fillStyle = cssA(0x000000, 0.16); c.fillRect(bx + 2, by + bh - 4, 58, 2);
          if (R() < 0.22) poly([[bx + 3, by + 2], [bx + 13, by + 2], [bx + 3, by + 13]]), (c.fillStyle = cssHex(shade(color, 0.62)), c.fill());
        }
      }
      c.strokeStyle = cssA(0x000000, 0.34); c.lineWidth = 1.5;
      for (let r = 0; r <= 8; r++) { c.beginPath(); c.moveTo(ox, oy + r * 32); c.lineTo(ox + Q, oy + r * 32); c.stroke(); }
      speckle(ox, oy, 420, 0x000000, 0xffffff, 3);
      crack(ox, oy, 0x000000, 0.32); crack(ox, oy, 0x000000, 0.22);
      if (style === 'modern') { c.save(); c.beginPath(); c.rect(ox, oy, Q, Q); c.clip(); const g = c.createLinearGradient(ox, oy, ox + Q, oy + Q); g.addColorStop(0.25, 'rgba(255,255,255,0)'); g.addColorStop(0.42, 'rgba(255,255,255,0.18)'); g.addColorStop(0.5, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(ox, oy, Q, Q); c.restore(); }
      if (style === 'sandstone') { for (let y = 6; y < Q; y += 11) { c.strokeStyle = cssA(0x6b4a22, 0.12); c.lineWidth = 1.5; c.beginPath(); for (let x = 0; x <= Q; x += 16) c.lineTo(ox + x, oy + y + Math.sin(x * 0.06 + y) * 2.4); c.stroke(); } }
    }
  })();

  // ============ Q1：墙体（按主题区分结构） ============
  (function q1() {
    const ox = Q, oy = 0;   // 图集右上分区（pixelGeo q=1: qx=0.5, qy=0）
    if (style === 'vehicle') {
      // 第 106 批：载具顶面/机翼蒙皮 —— 铆接装甲板 + 散热槽 + 迷彩块（按底色冷暖取军用迷彩）
      const rc = rgbOf(color), lum = rc[0] * 0.3 + rc[1] * 0.59 + rc[2] * 0.11;
      const camoA = lum > 72 ? (rc[2] > rc[1] + 4 ? 0x2e3b46 : 0x222c1d) : shade(color, 0.62);
      const camoB = lum > 72 ? (rc[2] > rc[1] + 4 ? 0x8795a1 : 0x7c6b48) : shade(color, 1.22);
      c.fillStyle = cssHex(shade(color, 0.88)); c.fillRect(ox, oy, Q, Q);
      for (let i = 0; i < 14 && lum > 72; i++) {
        c.fillStyle = cssA(i % 2 ? camoA : camoB, rnd(0.28, 0.52));
        c.beginPath(); c.ellipse(ox + rnd(10, Q - 10), oy + rnd(10, Q - 10), rnd(18, 48), rnd(10, 24), rnd(0, 3.1), 0, 6.3); c.fill();
      }
      for (let gy = 0; gy < 2; gy++) for (let gx = 0; gx < 2; gx++) {
        const px = ox + gx * 128, py = oy + gy * 128;
        c.strokeStyle = cssA(0x000000, 0.5); c.lineWidth = 5; c.strokeRect(px + 3, py + 3, 121, 121);
        c.strokeStyle = cssA(0xffffff, 0.13); c.lineWidth = 2; c.beginPath(); c.moveTo(px + 5, py + 124); c.lineTo(px + 5, py + 5); c.lineTo(px + 124, py + 5); c.stroke();
        for (const p of [[13, 13], [115, 13], [13, 115], [115, 115], [64, 13], [64, 115]]) {
          c.fillStyle = cssA(0x111417, 0.72); c.beginPath(); c.arc(px + p[0], py + p[1], 4, 0, 6.3); c.fill();
          c.fillStyle = cssA(0xffffff, 0.35); c.beginPath(); c.arc(px + p[0] - 1.2, py + p[1] - 1.2, 1.5, 0, 6.3); c.fill();
        }
      }
      c.fillStyle = cssA(0x101417, 0.55); c.fillRect(ox + 72, oy + 42, 112, 42);
      for (let i = 0; i < 7; i++) { c.fillStyle = cssHex(shade(color, 0.50)); c.fillRect(ox + 76, oy + 45 + i * 5.5, 104, 3); }
      for (let i = 0; i < 10; i++) { const x = ox + rnd(14, 238), y = oy + rnd(16, 236); line(x, y, x + rnd(-24, 24), y + rnd(-14, 14), 0xffffff, rnd(0.06, 0.16), 1.4); }
      speckle(ox, oy, 130, 0x000000, 0xffffff, 2.4); grime(ox, oy, 32, 0x241b12, 0.3);
      return;
    }
    c.fillStyle = cssHex(shade(color, 0.56)); c.fillRect(ox, oy, Q, Q);
    if (style === 'brick') {
      const bh = 32, bw = 64;
      for (let r = 0; r < 8; r++) {
        const off = (r % 2) * 32;
        for (let j = -1; j < 5; j++) {
          const bx = ox + off + j * bw + 2, by = oy + r * bh + 2, w = bw - 4, h = bh - 4;
          if (bx > ox + Q) continue;
          let tc = color; if (R() < 0.12) tc = mixColor(color, 0x9a5a3c, 0.35); else if (R() < 0.1) tc = mixColor(color, 0x3c3a42, 0.3);
          c.fillStyle = cssHex(shade(tc, 0.84 + R() * 0.28)); c.fillRect(bx, by, w, h);
          c.fillStyle = cssA(0xffffff, 0.13); c.fillRect(bx + 1, by + 1, w - 2, 2);
          c.fillStyle = cssA(0x000000, 0.22); c.fillRect(bx + 1, by + h - 3, w - 2, 3);
          if (R() < 0.12) { c.fillStyle = cssHex(shade(color, 0.55)); c.fillRect(bx + rnd(2, w - 10), by + rnd(2, h - 8), rnd(3, 8), rnd(2, 5)); }
        }
      }
      for (let i = 0; i < 6; i++) { const x = ox + rnd(10, 246); const g = c.createLinearGradient(0, oy, 0, oy + Q); g.addColorStop(0, cssA(0x000000, 0)); g.addColorStop(1, cssA(0x000000, rnd(0.10, 0.2))); c.fillStyle = g; c.fillRect(x, oy, rnd(4, 12), Q); }
      grime(ox, oy, 44, 0x1c2018, 0.28);
      for (let i = 0; i < 3; i++) { c.fillStyle = cssA(0x3f5a30, 0.14); c.beginPath(); c.ellipse(ox + rnd(10, 240), oy + Q - rnd(4, 26), rnd(12, 30), rnd(4, 10), 0, 0, 6.3); c.fill(); }
      speckle(ox, oy, 190, 0x000000, 0xffffff, 2.4);
    } else if (style === 'stone') {
      for (let r = 0; r < 4; r++) {
        const by = oy + r * 64; let x = ox - (r % 2) * 28;
        while (x < ox + Q) {
          const w = [76, 58, 88, 66][((R() * 4) | 0)];
          const t = 0.82 + R() * 0.26;
          c.fillStyle = cssHex(shade(color, t)); c.fillRect(x + 2, by + 2, w - 4, 60);
          c.fillStyle = cssA(0xffffff, 0.13); c.fillRect(x + 3, by + 3, w - 6, 2);
          c.fillStyle = cssA(0x000000, 0.25); c.fillRect(x + 3, by + 57, w - 6, 3);
          c.fillStyle = cssA(0x000000, 0.08); c.fillRect(x + w - 6, by + 4, 3, 56);
          for (let k = 0; k < 5; k++) { const cxx = x + rnd(6, w - 8), cyy = by + rnd(8, 54); line(cxx, cyy, cxx + rnd(-8, 10), cyy + rnd(-8, 10), R() < 0.5 ? 0x000000 : 0xffffff, 0.12, 1.2); }
          x += w;
        }
      }
      speckle(ox, oy, 280, 0x000000, 0xffffff, 3);
      crack(ox, oy, 0x000000, 0.34); grime(ox, oy, 52, 0x1a201c, 0.30);
      for (let i = 0; i < 5; i++) { c.fillStyle = cssA(0x3b5a34, 0.13); c.beginPath(); c.ellipse(ox + rnd(0, 250), oy + rnd(Q - 34, Q), rnd(16, 34), rnd(6, 14), 0, 0, 6.3); c.fill(); }
    } else if (style === 'concrete' || style === 'industrial') {
      c.fillStyle = cssHex(shade(color, 0.96));
      for (let gx = 0; gx < 4; gx++) { c.fillStyle = cssHex(shade(color, 0.91 + (gx % 2) * 0.07)); c.fillRect(ox + gx * 64 + 1, oy, 62, Q); }
      for (let gy = 0; gy <= 4; gy++) { c.fillStyle = cssA(0x000000, 0.32); c.fillRect(ox, oy + gy * 64, Q, 2.5); c.fillStyle = cssA(0xffffff, 0.09); c.fillRect(ox, oy + gy * 64 + 2.5, Q, 1.5); }
      for (let gy = 0; gy < 4; gy++) for (let gx = 0; gx < 4; gx++) {
        const hx = ox + gx * 64 + 32, hy = oy + gy * 64 + 22;
        c.fillStyle = cssA(0x000000, 0.5); c.beginPath(); c.arc(hx, hy, 4, 0, 6.3); c.fill();
        c.fillStyle = cssA(0xffffff, 0.16); c.beginPath(); c.arc(hx - 1, hy - 1, 1.6, 0, 6.3); c.fill();
        if (R() < 0.6) { const g = c.createLinearGradient(0, hy, 0, hy + rnd(30, 64)); g.addColorStop(0, cssA(0x1b1d1c, 0.22)); g.addColorStop(1, cssA(0x1b1d1c, 0)); c.fillStyle = g; c.fillRect(hx - 3, hy, 6, 60); }
      }
      if (style === 'industrial') {
        // 工业钢构：中部钢梁腰线 + 铆钉
        c.fillStyle = cssHex(shade(color, 0.52)); c.fillRect(ox, oy + 108, Q, 40);
        c.fillStyle = cssA(0xffffff, 0.16); c.fillRect(ox, oy + 108, Q, 3);
        c.fillStyle = cssA(0x000000, 0.42); c.fillRect(ox, oy + 144, Q, 4);
        for (let rx = 12; rx < Q; rx += 24) { c.fillStyle = cssA(0x000000, 0.55); c.beginPath(); c.arc(ox + rx, oy + 128, 4, 0, 6.3); c.fill(); c.fillStyle = cssA(0xffffff, 0.22); c.beginPath(); c.arc(ox + rx - 1.2, oy + 126.8, 1.6, 0, 6.3); c.fill(); }
        for (let i = 0; i < 4; i++) { const sx = ox + rnd(10, 240), sy = oy + rnd(20, 100); line(sx, sy, sx + rnd(-30, 30), sy + rnd(12, 40), 0x7a4a22, 0.22, 2); }
      }
      for (let i = 0; i < 5; i++) { const sx = ox + rnd(10, 240), sy = oy + rnd(10, 240); line(sx, sy, sx + rnd(-36, 36), sy + rnd(-24, 24), 0x000000, 0.14, 1.4); }
      speckle(ox, oy, 500, 0x000000, 0xffffff, 2.8); crack(ox, oy, 0x000000, 0.32); grime(ox, oy, 46, 0x181a1a, 0.26);
    } else if (style === 'metal') {
      // 竖向波纹钢板：亮暗竖条 + 水平接缝 + 铆钉 + 锈迹
      for (let x = 0; x < Q; x += 16) {
        const g = c.createLinearGradient(ox + x, 0, ox + x + 16, 0);
        g.addColorStop(0, cssHex(shade(color, 0.72))); g.addColorStop(0.28, cssHex(shade(color, 1.06)));
        g.addColorStop(0.55, cssHex(shade(color, 0.98))); g.addColorStop(0.82, cssHex(shade(color, 0.78))); g.addColorStop(1, cssHex(shade(color, 0.66)));
        c.fillStyle = g; c.fillRect(ox + x, oy, 16, Q);
      }
      for (let gy = 0; gy < 2; gy++) {
        const sy = oy + gy * 128; c.fillStyle = cssA(0x000000, 0.45); c.fillRect(ox, sy, Q, 4); c.fillStyle = cssA(0xffffff, 0.16); c.fillRect(ox, sy + 4, Q, 1.5);
        for (let rx = 8; rx < Q; rx += 24) { c.fillStyle = cssA(0x000000, 0.5); c.beginPath(); c.arc(ox + rx, sy + 14, 3.4, 0, 6.3); c.fill(); c.fillStyle = cssA(0xffffff, 0.25); c.beginPath(); c.arc(ox + rx - 1, sy + 13, 1.2, 0, 6.3); c.fill(); }
      }
      for (let i = 0; i < 6; i++) { const rx = ox + rnd(8, 246), ry = oy + rnd(0, 170); const g = c.createLinearGradient(0, ry, 0, ry + rnd(30, 90)); g.addColorStop(0, cssA(0x8a4a1c, 0.32)); g.addColorStop(1, cssA(0x6b3a1a, 0)); c.fillStyle = g; c.fillRect(rx, ry, rnd(3, 9), 90); }
      for (let i = 0; i < 5; i++) { const sx = ox + rnd(8, 240), sy = oy + rnd(10, 240); line(sx, sy, sx + rnd(-26, 26), sy + rnd(-18, 18), 0xffffff, 0.15, 1.1); }
      grime(ox, oy, 30, 0x101418, 0.34);
    } else if (style === 'wood') {
      for (let r = 0; r < 8; r++) {
        const y = oy + r * 32, tone = 0.84 + R() * 0.26;
        const g = c.createLinearGradient(0, y, 0, y + 32); g.addColorStop(0, cssHex(shade(color, tone * 1.12))); g.addColorStop(1, cssHex(shade(color, tone * 0.78)));
        c.fillStyle = g; c.fillRect(ox, y, Q, 32);
        c.fillStyle = cssA(0x000000, 0.42); c.fillRect(ox, y, Q, 3.5); c.fillStyle = cssA(0xffe2b0, 0.13); c.fillRect(ox, y + 3.5, Q, 1.5);
        for (let k = 0; k < 6; k++) { const gy = y + rnd(7, 28); c.strokeStyle = cssA(R() < 0.55 ? 0x000000 : 0xffffff, rnd(0.06, 0.15)); c.lineWidth = 1; c.beginPath(); c.moveTo(ox, gy); for (let x = 16; x <= Q; x += 16) c.lineTo(ox + x, gy + Math.sin(x * 0.045 + r * 1.3 + k) * 2.4); c.stroke(); }
        if (R() < 0.5) { const kx = ox + rnd(24, 220), ky = y + rnd(10, 24); c.fillStyle = cssA(0x000000, 0.32); c.beginPath(); c.ellipse(kx, ky, 5.5, 3.2, 0, 0, 6.3); c.fill(); c.strokeStyle = cssA(0x000000, 0.22); c.lineWidth = 1; c.beginPath(); c.ellipse(kx, ky, 10, 5.6, 0, 0, 6.3); c.stroke(); }
        c.fillStyle = cssA(0x000000, 0.5); c.beginPath(); c.arc(ox + 10, y + 16, 2.2, 0, 6.3); c.fill(); c.beginPath(); c.arc(ox + Q - 10, y + 16, 2.2, 0, 6.3); c.fill();
      }
      grime(ox, oy, 34, 0x14180f, 0.30);
    } else if (style === 'plaster') {
      c.fillStyle = cssHex(shade(color, 0.97)); c.fillRect(ox, oy, Q, Q);
      for (let i = 0; i < 70; i++) { c.fillStyle = cssA(R() < 0.5 ? 0xffffff : 0x000000, rnd(0.025, 0.07)); c.beginPath(); c.ellipse(ox + rnd(0, Q), oy + rnd(0, Q), rnd(8, 34), rnd(5, 18), rnd(0, 3), 0, 6.3); c.fill(); }
      c.strokeStyle = cssA(0x3a2f22, 0.45); c.lineWidth = 1.4; c.beginPath(); c.moveTo(ox + 38, oy + 24); c.lineTo(ox + 52, oy + 50); c.lineTo(ox + 44, oy + 76); c.lineTo(ox + 62, oy + 98); c.stroke();
      c.beginPath(); c.moveTo(ox + 176, oy + 130); c.lineTo(ox + 190, oy + 154); c.lineTo(ox + 174, oy + 180); c.stroke();
      // 剥落灰泥露出红砖
      c.save(); c.beginPath(); c.moveTo(ox + 142, oy + 190); c.lineTo(ox + 180, oy + 172); c.lineTo(ox + 226, oy + 186); c.lineTo(ox + 240, oy + 232); c.lineTo(ox + 148, oy + 244); c.closePath(); c.clip();
      c.fillStyle = cssHex(mixColor(color, 0x9c5540, 0.62)); c.fillRect(ox + 140, oy + 168, 104, 88);
      for (let r = 0; r < 4; r++) for (let j = -1; j < 4; j++) { c.fillStyle = cssA(0x000000, 0.28); c.fillRect(ox + 142 + j * 30 + (r % 2) * 14, oy + 174 + r * 18, 26, 2); }
      c.restore();
      c.strokeStyle = cssA(0x000000, 0.35); c.lineWidth = 2; c.beginPath(); c.moveTo(ox + 142, oy + 190); c.lineTo(ox + 180, oy + 172); c.lineTo(ox + 226, oy + 186); c.lineTo(ox + 240, oy + 232); c.lineTo(ox + 148, oy + 244); c.stroke();
      speckle(ox, oy, 300, 0x000000, 0xffffff, 2.4); grime(ox, oy, 40, 0x2a241a, 0.22);
    } else if (style === 'sandstone') {
      for (let r = 0; r < 4; r++) {
        const by = oy + r * 64; let x = ox - (r % 2) * 36;
        while (x < ox + Q) {
          const w = [92, 72, 108, 80][((R() * 4) | 0)];
          c.fillStyle = cssHex(shade(color, 0.84 + R() * 0.24)); c.fillRect(x + 2, by + 2, w - 4, 60);
          c.fillStyle = cssA(0xffffff, 0.10); c.fillRect(x + 2, by + 2, w - 4, 2.5); c.fillStyle = cssA(0x000000, 0.22); c.fillRect(x + 2, by + 58, w - 4, 4);
          for (let yy = by + 10; yy < by + 58; yy += 9) { c.strokeStyle = cssA(0x6d4a20, 0.16); c.lineWidth = 1.4; c.beginPath(); for (let xx = x + 2; xx <= x + w - 4; xx += 12) c.lineTo(xx, yy + Math.sin(xx * 0.08 + yy) * 2.2); c.stroke(); }
          x += w;
        }
      }
      speckle(ox, oy, 480, 0x3a2a14, 0xffffff, 3.2); crack(ox, oy, 0x3a2814, 0.35); grime(ox, oy, 46, 0x5a3f1e, 0.28);
    } else if (style === 'snow') {
      c.fillStyle = cssHex(mixColor(color, 0xd8e6f2, 0.32)); c.fillRect(ox, oy, Q, Q);
      for (let gx = 0; gx < 4; gx++) { c.fillStyle = cssA(gx % 2 ? 0xffffff : 0x8fa6bc, 0.10); c.fillRect(ox + gx * 64, oy, 64, Q); c.fillStyle = cssA(0x243a52, 0.32); c.fillRect(ox + gx * 64, oy, 2.5, Q); }
      for (let gy = 0; gy < 4; gy++) { c.fillStyle = cssA(0x243a52, 0.28); c.fillRect(ox, oy + gy * 64, Q, 2.5); c.fillStyle = cssA(0xffffff, 0.22); c.fillRect(ox, oy + gy * 64 + 2.5, Q, 2); }
      for (let i = 0; i < 150; i++) { c.fillStyle = cssA(0xffffff, rnd(0.12, 0.4)); c.beginPath(); c.arc(ox + rnd(0, Q), oy + rnd(0, Q), rnd(1, 3.2), 0, 6.3); c.fill(); }
      speckle(ox, oy, 220, 0x30506e, 0xffffff, 2.6); crack(ox, oy, 0x2b4763, 0.3);
      // 檐口冰棱
      for (let i = 0; i < 16; i++) { const ix = ox + 6 + i * 16 + rnd(-4, 4), len = rnd(12, 34); poly([[ix - 4, oy + Q - 4], [ix + 4, oy + Q - 4], [ix + rnd(-2, 2), oy + Q - 4 + len]]); c.fillStyle = cssA(0xdff2ff, 0.6); c.fill(); }
      grime(ox, oy, 30, 0x4a6a86, 0.18);
    } else if (style === 'modern') {
      // 现代幕墙：4×4 玻璃窗格 + 深色窗框 + 反光斜纹 + 少量暖色亮灯
      const pane = 64;
      for (let gy = 0; gy < 4; gy++) for (let gx = 0; gx < 4; gx++) {
        const px = ox + gx * pane + 3, py = oy + gy * pane + 3, pw = pane - 6, ph = pane - 6;
        const lit = R() < 0.18;
        const g = c.createLinearGradient(px, py, px + pw, py + ph);
        const glass = lit ? mixColor(color, 0xffd98a, 0.55) : mixColor(color, 0x7fb2e0, 0.34);
        g.addColorStop(0, cssHex(shade(glass, 1.30))); g.addColorStop(0.5, cssHex(shade(glass, 0.94))); g.addColorStop(1, cssHex(shade(glass, 0.66)));
        c.fillStyle = g; c.fillRect(px, py, pw, ph);
        c.save(); c.beginPath(); c.rect(px, py, pw, ph); c.clip();
        c.fillStyle = cssA(0xffffff, 0.20); c.beginPath(); c.moveTo(px - 10, py + 30); c.lineTo(px + 22, py - 8); c.lineTo(px + 42, py - 8); c.lineTo(px - 10, py + 58); c.closePath(); c.fill();
        c.fillStyle = cssA(0x0c1a26, 0.25); c.fillRect(px, py + ph - 8, pw, 8);
        c.restore();
        c.fillStyle = cssA(0xffffff, 0.16); c.fillRect(px, py, pw, 1.6); c.fillRect(px, py, 1.6, ph);
        c.fillStyle = cssA(0x000000, 0.4); c.fillRect(px, py + ph - 1.6, pw, 2); c.fillRect(px + pw - 1.6, py, 2, ph);
      }
      for (let gx = 0; gx <= 4; gx++) { c.fillStyle = cssHex(shade(color, 0.36)); c.fillRect(ox + gx * pane - 2, oy, 5, Q); }
      for (let gy = 0; gy <= 4; gy++) { c.fillStyle = cssHex(shade(color, 0.32)); c.fillRect(ox, oy + gy * pane - 2, Q, 5); c.fillStyle = cssA(0xffffff, 0.13); c.fillRect(ox, oy + gy * pane - 2, Q, 1.2); }
      grime(ox, oy, 36, 0x0a121a, 0.22);
    } else {
      // 未知主题兜底：原有像素砖
      for (let r = 0; r < 8; r++) for (let j = 0; j < 4; j++) { c.fillStyle = cssHex(shade(color, (r + j) % 2 ? 0.96 : 0.86)); c.fillRect(ox + j * 64 + 2, oy + r * 32 + 2, 60, 28); }
    }
  })();

  // ============ Q2：金属板 / 木箱 / 预制板（通用道具面） ============
  (function q2() {
    const ox = Q, oy = Q;
    if (style === 'vehicle') {
      // 第 106 批：载具侧面/炮塔/车轮 —— 车体装甲板：迷彩 + 铆钉 + 焊缝 + 掉漆锈迹；深色件（轮胎/枪管）为细密金属/橡胶纹
      const rc = rgbOf(color), lum = rc[0] * 0.3 + rc[1] * 0.59 + rc[2] * 0.11;
      if (lum < 68) {
        c.fillStyle = cssHex(shade(color, 0.86)); c.fillRect(ox, oy, Q, Q);
        for (let r = 0; r < 8; r++) for (let k = 0; k < 8; k++) {
          const x = ox + k * 32 + (r % 2 ? 16 : 0), y = oy + r * 32;
          c.fillStyle = cssA(0x000000, 0.22); c.fillRect(x + 2, y + 2, 27, 27);
          c.fillStyle = cssA(0xffffff, 0.08); c.fillRect(x + 2, y + 2, 27, 2); c.fillRect(x + 2, y + 2, 2, 27);
          c.fillStyle = cssA(0x000000, 0.35); c.fillRect(x, y, 3, 32); c.fillRect(x, y, 32, 3);
        }
        for (let i = 0; i < 6; i++) { const y = oy + 20 + i * 42; c.fillStyle = cssA(0x8a6a3e, 0.14); c.fillRect(ox, y, Q, 5); }
        speckle(ox, oy, 160, 0x000000, 0xffffff, 2); grime(ox, oy, 28, 0x0d0f11, 0.24);
        return;
      }
      const camoA = rc[2] > rc[1] + 4 ? 0x2e3b46 : 0x222c1d;
      const camoB = rc[2] > rc[1] + 4 ? 0x8795a1 : 0x7c6b48;
      c.fillStyle = cssHex(shade(color, 0.88)); c.fillRect(ox, oy, Q, Q);
      for (let i = 0; i < 16; i++) {
        c.fillStyle = cssA(i % 2 ? camoA : camoB, rnd(0.30, 0.56));
        c.beginPath(); c.ellipse(ox + rnd(8, Q - 8), oy + rnd(8, Q - 8), rnd(16, 46), rnd(9, 22), rnd(0, 3.1), 0, 6.3); c.fill();
      }
      for (let gy = 0; gy < 2; gy++) for (let gx = 0; gx < 2; gx++) {
        const px = ox + gx * 128, py = oy + gy * 128;
        c.strokeStyle = cssA(0x000000, 0.46); c.lineWidth = 4; c.strokeRect(px + 2.5, py + 2.5, 123, 123);
        c.strokeStyle = cssA(0xffffff, 0.12); c.lineWidth = 1.6; c.strokeRect(px + 6, py + 6, 116, 116);
        for (const p of [[14, 14], [114, 14], [14, 114], [114, 114]]) {
          c.fillStyle = cssA(0x111417, 0.76); c.beginPath(); c.arc(px + p[0], py + p[1], 4.2, 0, 6.3); c.fill();
          c.fillStyle = cssA(0xffffff, 0.32); c.beginPath(); c.arc(px + p[0] - 1.2, py + p[1] - 1.2, 1.5, 0, 6.3); c.fill();
        }
      }
      c.fillStyle = cssA(0x000000, 0.16); c.fillRect(ox + 88, oy + 86, 82, 64);
      c.strokeStyle = cssA(0x15181a, 0.7); c.lineWidth = 3; c.strokeRect(ox + 88, oy + 86, 82, 64);
      for (let i = 0; i < 12; i++) { c.fillStyle = cssA(0xffffff, 0.14); c.fillRect(ox + 92 + i * 6.5, oy + 84, 3, 4); }
      for (let i = 0; i < 12; i++) { const x = ox + rnd(8, Q - 12), y = oy + rnd(8, Q - 28); c.fillStyle = cssA(0x6b6458, rnd(0.25, 0.55)); c.fillRect(x, y, rnd(3, 9), rnd(2, 5)); }
      for (let i = 0; i < 7; i++) { const x = ox + rnd(16, Q - 16); const g = c.createLinearGradient(0, oy + 180, 0, oy + Q); g.addColorStop(0, cssA(0x3a2c1c, 0)); g.addColorStop(1, cssA(0x3a2c1c, 0.42)); c.fillStyle = g; c.fillRect(x, oy + 180, rnd(3, 10), 76); }
      for (let i = 0; i < 3; i++) { const x = ox + rnd(30, Q - 30), y = oy + rnd(30, Q - 30); c.fillStyle = cssA(0x101214, 0.6); c.beginPath(); c.arc(x, y, 3.4, 0, 6.3); c.fill(); c.strokeStyle = cssA(0xffffff, 0.28); c.lineWidth = 1.2; c.beginPath(); c.arc(x - 0.8, y - 0.8, 3.4, 3.3, 5.6); c.stroke(); }
      speckle(ox, oy, 150, 0x000000, 0xffffff, 2.2); grime(ox, oy, 28, 0x2a1f14, 0.28);
      return;
    }
    if (style === 'wood') {
      // 木箱：竖板 + 上下横档 + 铆钉
      c.fillStyle = cssHex(shade(color, 0.86)); c.fillRect(ox, oy, Q, Q);
      for (let gx = 0; gx < 6; gx++) {
        const x = ox + gx * 43, t = 0.86 + R() * 0.22;
        c.fillStyle = cssHex(shade(color, t)); c.fillRect(x + 1.5, oy, 40, Q);
        c.fillStyle = cssA(0x000000, 0.38); c.fillRect(x, oy, 3, Q);
        for (let k = 0; k < 5; k++) { const gxp = x + rnd(6, 36); c.strokeStyle = cssA(0x000000, rnd(0.05, 0.12)); c.lineWidth = 1; c.beginPath(); c.moveTo(gxp, oy); for (let y = 12; y <= Q; y += 18) c.lineTo(gxp + Math.sin(y * 0.05 + gx) * 2, oy + y); c.stroke(); }
      }
      for (const by of [oy + 14, oy + Q - 38]) { c.fillStyle = cssHex(shade(color, 0.66)); c.fillRect(ox, by, Q, 24); c.fillStyle = cssA(0xffffff, 0.14); c.fillRect(ox, by, Q, 2.4); c.fillStyle = cssA(0x000000, 0.4); c.fillRect(ox, by + 22, Q, 3); for (let nx = 14; nx < Q; nx += 32) { c.fillStyle = cssA(0x1c1c1c, 0.7); c.beginPath(); c.arc(ox + nx, by + 12, 3, 0, 6.3); c.fill(); } }
      c.strokeStyle = cssA(0x000000, 0.45); c.lineWidth = 6; c.strokeRect(ox + 3, oy + 3, Q - 6, Q - 6);
    } else if (style === 'stone' || style === 'sandstone') {
      // 石/砂岩：粗砌块 + 铁箍铆钉
      for (let r = 0; r < 4; r++) for (let j = 0; j < 2; j++) { const bx = ox + j * 128 + (r % 2 ? 0 : 0), by = oy + r * 64; c.fillStyle = cssHex(shade(color, 0.84 + R() * 0.24)); c.fillRect(bx + 2, by + 2, 124, 60); c.fillStyle = cssA(0xffffff, 0.10); c.fillRect(bx + 2, by + 2, 124, 2.5); c.fillStyle = cssA(0x000000, 0.26); c.fillRect(bx + 2, by + 58, 124, 4); }
      c.fillStyle = cssA(0x2e2a24, 0.55); c.fillRect(ox + 10, oy + 96, Q - 20, 18); c.fillRect(ox + 10, oy + 184, Q - 20, 18);
      for (let nx = 30; nx < Q - 14; nx += 42) for (const ny of [oy + 105, oy + 193]) { c.fillStyle = cssA(0x111111, 0.6); c.beginPath(); c.arc(ox + nx, ny, 3.2, 0, 6.3); c.fill(); c.fillStyle = cssA(0xffffff, 0.25); c.beginPath(); c.arc(ox + nx - 1, ny - 1, 1.2, 0, 6.3); c.fill(); }
      speckle(ox, oy, 260, 0x000000, 0xffffff, 2.6);
    } else if (style === 'concrete') {
      // 预制混凝土板：2×2 板缝 + 吊装孔 + 水渍
      c.fillStyle = cssHex(shade(color, 0.95)); c.fillRect(ox, oy, Q, Q);
      for (let gy = 0; gy < 2; gy++) for (let gx = 0; gx < 2; gx++) {
        const px = ox + gx * 128, py = oy + gy * 128;
        c.fillStyle = cssHex(shade(color, 0.9 + R() * 0.12)); c.fillRect(px + 2, py + 2, 124, 124);
        c.fillStyle = cssA(0x000000, 0.36); c.fillRect(px, py, 128, 3); c.fillRect(px, py, 3, 128);
        c.fillStyle = cssA(0xffffff, 0.10); c.fillRect(px + 3, py + 3, 122, 1.6);
        for (const hx of [px + 24, px + 104]) for (const hy of [py + 24, py + 104]) { c.fillStyle = cssA(0x000000, 0.45); c.beginPath(); c.arc(hx, hy, 4.2, 0, 6.3); c.fill(); c.fillStyle = cssA(0xffffff, 0.16); c.beginPath(); c.arc(hx - 1, hy - 1, 1.5, 0, 6.3); c.fill(); }
        for (let i = 0; i < 2; i++) { const g = c.createLinearGradient(0, py + 28, 0, py + 110); g.addColorStop(0, cssA(0x222426, 0.18)); g.addColorStop(1, cssA(0x222426, 0)); c.fillStyle = g; c.fillRect(px + rnd(18, 100), py + 26, rnd(4, 8), 86); }
      }
      speckle(ox, oy, 360, 0x000000, 0xffffff, 2.4); crack(ox, oy, 0x000000, 0.3);
    } else if (style === 'plaster') {
      c.fillStyle = cssHex(shade(color, 0.95)); c.fillRect(ox, oy, Q, Q);
      for (let i = 0; i < 46; i++) { c.fillStyle = cssA(R() < 0.5 ? 0xffffff : 0x000000, rnd(0.03, 0.08)); c.beginPath(); c.ellipse(ox + rnd(0, Q), oy + rnd(0, Q), rnd(10, 36), rnd(6, 20), rnd(0, 3), 0, 6.3); c.fill(); }
      c.strokeStyle = cssA(0x3a2f22, 0.4); c.lineWidth = 1.4; c.beginPath(); c.moveTo(ox + 60, oy + 30); c.lineTo(ox + 72, oy + 66); c.lineTo(ox + 58, oy + 94); c.stroke();
      for (let nx = 16; nx < Q; nx += 56) for (const ny of [oy + 14, oy + Q - 14]) { c.fillStyle = cssA(0x000000, 0.5); c.beginPath(); c.arc(ox + nx, ny, 2.6, 0, 6.3); c.fill(); c.fillStyle = cssA(0xffffff, 0.2); c.beginPath(); c.arc(ox + nx - 1, ny - 1, 1, 0, 6.3); c.fill(); }
      speckle(ox, oy, 260, 0x000000, 0xffffff, 2.4);
    } else if (style === 'snow') {
      c.fillStyle = cssHex(mixColor(color, 0xcfe2f2, 0.26)); c.fillRect(ox, oy, Q, Q);
      c.fillStyle = cssA(0x26435e, 0.3); c.fillRect(ox, oy + 126, Q, 3); c.fillRect(ox + 126, oy, 3, Q);
      c.fillStyle = cssA(0xffffff, 0.14); c.fillRect(ox, oy + 129, Q, 2); c.fillRect(ox + 129, oy, 2, Q);
      for (let i = 0; i < 80; i++) { c.fillStyle = cssA(0xffffff, rnd(0.12, 0.36)); c.beginPath(); c.ellipse(ox + rnd(0, Q), oy + rnd(0, Q), rnd(4, 18), rnd(2, 8), 0, 0, 6.3); c.fill(); }
      for (let i = 0; i < 6; i++) { c.fillStyle = cssA(0x7a9ab6, 0.2); c.beginPath(); c.ellipse(ox + rnd(0, Q), oy + rnd(0, Q), rnd(12, 30), rnd(4, 9), 0, 0, 6.3); c.fill(); }
      speckle(ox, oy, 160, 0x3c5c7a, 0xffffff, 2.4);
    } else if (style === 'modern') {
      // 铝塑板/金属幕墙：2×2 分格 + 竖向拉丝 + 反光渐变
      for (let gy = 0; gy < 2; gy++) for (let gx = 0; gx < 2; gx++) {
        const px = ox + gx * 128, py = oy + gy * 128;
        const g = c.createLinearGradient(px, py, px, py + 128);
        g.addColorStop(0, cssHex(shade(mixColor(color, 0xdfeaf4, 0.2), 1.22))); g.addColorStop(0.5, cssHex(shade(color, 0.98))); g.addColorStop(1, cssHex(shade(color, 0.72)));
        c.fillStyle = g; c.fillRect(px + 2, py + 2, 124, 124);
        for (let k = 0; k < 40; k++) { c.strokeStyle = cssA(R() < 0.5 ? 0xffffff : 0x000000, rnd(0.03, 0.09)); c.lineWidth = 1; const lx = px + rnd(4, 124); c.beginPath(); c.moveTo(lx, py + 3); c.lineTo(lx, py + 127); c.stroke(); }
        c.fillStyle = cssA(0x000000, 0.4); c.fillRect(px, py, 128, 3); c.fillRect(px, py, 3, 128);
        c.fillStyle = cssA(0xffffff, 0.22); c.fillRect(px + 3, py + 3, 122, 2);
      }
      for (const p of [[10, 10], [118, 10], [10, 118], [118, 118], [10, 74], [118, 74], [74, 10], [74, 118], [74, 74]]) { c.fillStyle = cssA(0x000000, 0.45); c.beginPath(); c.arc(ox + p[0] + 20, oy + p[1] + 20, 2.4, 0, 6.3); c.fill(); }
      grime(ox, oy, 30, 0x0b1620, 0.16);
    } else {
      // 金属板（brick/metal/industrial/sandstone）：2×2 钢板 + 折边 + 铆钉 + 划痕/锈迹
      for (let gy = 0; gy < 2; gy++) for (let gx = 0; gx < 2; gx++) {
        const px = ox + gx * 128, py = oy + gy * 128;
        const g = c.createLinearGradient(px, py, px, py + 128);
        g.addColorStop(0, cssHex(shade(color, 1.14))); g.addColorStop(0.5, cssHex(shade(color, 0.97))); g.addColorStop(1, cssHex(shade(color, 0.78)));
        c.fillStyle = g; c.fillRect(px + 2, py + 2, 124, 124);
        c.fillStyle = cssA(0x000000, 0.42); c.fillRect(px, py, 128, 3); c.fillRect(px, py, 3, 128);
        c.fillStyle = cssA(0xffffff, 0.18); c.fillRect(px + 3, py + 3, 122, 2); c.fillRect(px + 3, py + 3, 2, 122);
        for (const p of [[14, 14], [112, 14], [14, 112], [112, 112]]) { c.fillStyle = cssA(0x000000, 0.52); c.beginPath(); c.arc(px + p[0], py + p[1], 3.4, 0, 6.3); c.fill(); c.fillStyle = cssA(0xffffff, 0.28); c.beginPath(); c.arc(px + p[0] - 1.1, py + p[1] - 1.1, 1.4, 0, 6.3); c.fill(); }
        c.fillStyle = cssA(0x000000, 0.25); c.fillRect(px + 64, py + 3, 2, 122);
      }
      for (let i = 0; i < 6; i++) { const sx = ox + rnd(10, 240), sy = oy + rnd(10, 240); line(sx, sy, sx + rnd(-36, 36), sy + rnd(-28, 28), 0xffffff, rnd(0.08, 0.2), 1.2); }
      for (let i = 0; i < 4; i++) { const rx = ox + rnd(12, 234), ry = oy + rnd(30, 200); const g = c.createLinearGradient(0, ry, 0, ry + rnd(24, 60)); g.addColorStop(0, cssA(0x7a421a, 0.3)); g.addColorStop(1, cssA(0x5c3318, 0)); c.fillStyle = g; c.fillRect(rx, ry, rnd(3, 8), 62); }
      speckle(ox, oy, 220, 0x000000, 0xffffff, 2.4); grime(ox, oy, 26, 0x101214, 0.28);
    }
  })();

  // ============ Q3：警示斜纹 / 沙袋编织（斜纹 + 麻布经纬 + 磨损） ============
  (function q3() {
    const ox = 0, oy = Q;   // 图集左下分区（pixelGeo q=3: qx=0, qy=0.5）
    if (style === 'vehicle') {
      // 第 106 批：载具阵营识别条 / 警示条 —— 斜纹 + 金属包边 + 铆钉 + 磨损
      c.fillStyle = cssHex(shade(color, 0.34)); c.fillRect(ox, oy, Q, Q);
      c.save(); c.beginPath(); c.rect(ox, oy, Q, Q); c.clip();
      c.translate(ox + Q / 2, oy + Q / 2); c.rotate(-Math.PI / 4);
      for (let x = -320; x < 320; x += 58) {
        c.fillStyle = cssHex(shade(color, 1.10)); c.fillRect(x, -320, 28, 640);
        c.fillStyle = cssA(0xffffff, 0.22); c.fillRect(x + 2, -320, 3, 640);
        c.fillStyle = cssA(0x000000, 0.32); c.fillRect(x + 26, -320, 3, 640);
      }
      c.restore();
      c.fillStyle = cssHex(shade(color, 0.26)); c.fillRect(ox, oy, Q, 14); c.fillRect(ox, oy + Q - 14, Q, 14);
      for (let i = 16; i < Q; i += 32) for (const yy of [oy + 7, oy + Q - 7]) { c.fillStyle = cssA(0x0c0f12, 0.8); c.beginPath(); c.arc(ox + i, yy, 3.2, 0, 6.3); c.fill(); c.fillStyle = cssA(0xffffff, 0.32); c.beginPath(); c.arc(ox + i - 1, yy - 1, 1.2, 0, 6.3); c.fill(); }
      for (let i = 0; i < 12; i++) { c.fillStyle = cssA(0x2a2218, rnd(0.16, 0.36)); c.fillRect(ox + rnd(0, Q), oy + rnd(0, Q), rnd(4, 16), rnd(2, 5)); }
      speckle(ox, oy, 90, 0x000000, 0xffffff, 2); grime(ox, oy, 26, 0x14100c, 0.3);
      return;
    }
    c.fillStyle = cssHex(shade(color, 0.58)); c.fillRect(ox, oy, Q, Q);
    c.save(); c.beginPath(); c.rect(ox, oy, Q, Q); c.clip();
    c.translate(ox + Q / 2, oy + Q / 2); c.rotate(-Math.PI / 4);
    for (let x = -320; x < 320; x += 64) {
      c.fillStyle = cssHex(shade(color, 1.04)); c.fillRect(x, -320, 32, 640);
      c.fillStyle = cssA(0xffffff, 0.12); c.fillRect(x + 2, -320, 3, 640);
      c.fillStyle = cssA(0x000000, 0.22); c.fillRect(x + 29, -320, 3, 640);
    }
    c.restore();
    // 麻布经纬
    for (let i = 0; i < Q; i += 6) {
      c.fillStyle = cssA(0x000000, 0.08); c.fillRect(ox, oy + i, Q, 1.4);
      c.fillStyle = cssA(0xffffff, 0.06); c.fillRect(ox + i, oy, 1.4, Q);
    }
    for (let i = 0; i < 26; i++) { c.fillStyle = cssA(0x000000, rnd(0.06, 0.16)); c.beginPath(); c.ellipse(ox + rnd(0, Q), oy + rnd(0, Q), rnd(6, 26), rnd(3, 10), rnd(0, 3), 0, 6.3); c.fill(); }
    for (let i = 0; i < 7; i++) { const sx = ox + rnd(6, 250), sy = oy + rnd(6, 250); line(sx, sy, sx + rnd(-28, 28), sy + rnd(-18, 18), 0x000000, 0.25, 1.5); }
    c.fillStyle = cssA(0x000000, 0.34); c.fillRect(ox, oy, Q, 4); c.fillRect(ox, oy + Q - 5, Q, 5);
    grime(ox, oy, 30, 0x141410, 0.25);
  })();
}
function pixelSet(color, style) {
  style = style || _pixStyle || 'metal';
  const key = style + '|' + color;
  let e = PIXC[key];
  if (!e) {
    // 第 104 批：高清主题贴图 —— 512² 图集绘制后拆成 4 张 256² 独立可平铺贴图（总像素不变）。
    // 这样几何体 UV 可以直接按面尺寸重复（RepeatWrapping），修复此前图集 UV 取模后整面只采样到 1 个像素、墙面看起来纯色的问题。
    const atlas = document.createElement('canvas'); atlas.width = atlas.height = 512;
    pixDrawAtlas(atlas, color, style);
    const mats = [];
    const TS = PIX_Q_SIZE_EFF;
    for (let q = 0; q < 4; q++) {
      const cv = document.createElement('canvas'); cv.width = cv.height = TS;
      const cx = cv.getContext('2d'); cx.imageSmoothingEnabled = false;
      const sx = (q & 1) * 256, sy = (q >> 1) * 256;
      cx.drawImage(atlas, sx, sy, 256, 256, 0, 0, TS, TS);
      const tex = new THREE.CanvasTexture(cv);
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.magFilter = THREE.LinearFilter;
      tex.minFilter = THREE.NearestMipmapLinearFilter;
      tex.generateMipmaps = true;
      tex.anisotropy = PIX_ANISO_EFF;
      // 第 115 批：场景 Polygon 低多边形 + 轻量 PBR —— 金属/载具类更亮更硬，墙面/地面偏粗糙，全部平直着色
      const _metal = (style === 'metal' || style === 'vehicle' || style === 'panel');
      const mm = new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex, roughness: _metal ? 0.50 : 0.88, metalness: _metal ? 0.18 : 0.03, flatShading: true });
      mm.__shared = true; mm.__pbr = true; mm.__poly = true; mats.push(mm);
    }
    e = { tex: mats[0].map, mats, style, color, __shared: true };
    PIXC[key] = e;
    PIX_LRU.push(key);
    // LRU：仅淘汰非当前地图构建中的旧贴图
    let guard = 0;
    while (PIX_LRU.length > PIX_CACHE_MAX && guard++ < 512) {
      const old = PIX_LRU.shift();
      if (!old || old === key) continue;
      if (_pixMapKeys && _pixMapKeys.has(old)) { PIX_LRU.push(old); if (PIX_LRU.length > PIX_CACHE_MAX + 32) break; continue; }
      const oe = PIXC[old]; if (!oe) continue;
      try { oe.mats.forEach(m => { if (m.map) m.map.dispose(); m.dispose(); }); } catch (err) { }
      delete PIXC[old];
    }
  } else if (_pixMapKeys && !_pixMapKeys.has(key)) {
    const li = PIX_LRU.indexOf(key); if (li >= 0) { PIX_LRU.splice(li, 1); PIX_LRU.push(key); }
  }
  if (_pixMapKeys) _pixMapKeys.add(key);
  return e;
}
/* 8 个固定象限，避免像素出血 */
let _pixShared = null;
function pixelShared() {
  if (_pixShared) return _pixShared;
  _pixShared = { cyl: [], cone: [], sph: [] };
  for (let q = 0; q < 4; q++) {
    const mk = (unit, ru, rv) => {
      const g = unit.clone(); const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * ru, uv.getY(i) * rv);   // 独立贴图直接平铺（RepeatWrapping）
      uv.needsUpdate = true; g.__shared = true; return g;
    };
    _pixShared.cyl.push(mk(UNIT_CYL, 2, 2));
    _pixShared.cone.push(mk(UNIT_CONE, 2, 1));
    _pixShared.sph.push(mk(UNIT_SPH, 2, 1));
  }
  return _pixShared;
}
function pixelGeo(quad, w, h, d) {
  const key = quad + '|' + w.toFixed(2) + '|' + h.toFixed(2) + '|' + d.toFixed(2);
  if (PIXGEO[key]) return PIXGEO[key];
  const geo = UNIT_BOX.clone();
  const uv = geo.attributes.uv;
  const rep = n => Math.max(1, Math.min(14, Math.round(n / PIX_TILE)));
  const rx = rep(d), ry = rep(h), rz = rep(w), rd = rep(d);
  // BoxGeometry 面序：+X -X +Y -Y +Z -Z，每面 4 个顶点；UV 直接按面尺寸重复（0..ru / 0..rv），由贴图 RepeatWrapping 平铺
  const reps = [[rx, ry], [rx, ry], [rz, rd], [rz, rd], [rz, ry], [rz, ry]];
  for (let f = 0; f < 6; f++) {
    const ru = reps[f][0], rv = reps[f][1];
    for (let k = 0; k < 4; k++) {
      const i = f * 4 + k;
      uv.setXY(i, uv.getX(i) * ru, uv.getY(i) * rv);
    }
  }
  uv.needsUpdate = true;
  geo.__shared = true;   // 第 86 批：像素尺寸几何体按 key 全局缓存，不随地图释放
  PIXGEO[key] = geo;
  return geo;
}
const PIX_Q = { solid: 2, panel: 2, pillar: 2, container: 2, floor: 0, crate: 0, tree: 0, wall: 1, brick: 1, roof: 1, bag: 3, stripe: 3 };
function pixelQuad(kind) { return PIX_Q[kind] !== undefined ? PIX_Q[kind] : 2; }
function pixelBox(w, h, d, color, kind, style) {
  const q = pixelQuad(kind), set = pixelSet(color, style);
  return new THREE.Mesh(pixelGeo(q, w, h, d), set.mats[q]);
}
function pixelCyl(color, kind, style) {
  const q = pixelQuad(kind), set = pixelSet(color, style);
  return new THREE.Mesh(pixelShared().cyl[q], set.mats[q]);
}
function pixelCone(color, style) {
  const set = pixelSet(color, style);
  return new THREE.Mesh(pixelShared().cone[0], set.mats[0]);
}
function pixelSphere(color, style) {
  const set = pixelSet(color, style);
  return new THREE.Mesh(pixelShared().sph[0], set.mats[0]);
}
/* 第 161 批：载具专用切角高模像素件 —— 单位几何 + 原像素平铺密度，保留 vehicle 贴图 */
const _CH_PIX_CACHE = {};
function pixelGeoHi(w, h, d) {
  const k = 'ch|' + w.toFixed(2) + '|' + h.toFixed(2) + '|' + d.toFixed(2);
  if (_CH_PIX_CACHE[k]) return _CH_PIX_CACHE[k];
  const g = chamferBoxGeoFor(w, h, d, n => Math.max(1, Math.min(14, Math.round(n / PIX_TILE))));
  g.__shared = true; _CH_PIX_CACHE[k] = g; return g;
}
const _RF_VEH_MATS = {};
function _rfVehMat(color, kind) {
  color = (color >>> 0) & 0xffffff; kind = kind || 'panel';
  const key = color + '|' + kind;
  if (_RF_VEH_MATS[key]) return _RF_VEH_MATS[key];
  const isGlass = (kind === 'glass'), isMetal = (kind === 'metal' || kind === 'steel' || kind === 'rail');
  const m = new THREE.MeshStandardMaterial({
    color: color,
    roughness: isGlass ? 0.22 : (isMetal ? 0.34 : 0.76),
    metalness: isGlass ? 0.35 : (isMetal ? 0.66 : 0.10),
    flatShading: true
  });
  if (kind === 'stripe') { m.emissive = new THREE.Color(color); m.emissiveIntensity = 0.28; }
  m.__shared = true; m.userData.lpRole = 'veh';
  _RF_VEH_MATS[key] = m; return m;
}
function pixelBoxHi(w, h, d, color, kind, style) {
  return new THREE.Mesh(pixelGeoHi(w, h, d), _rfVehMat(color, kind));
}
function pixelCylHi(color, kind, style) {
  return new THREE.Mesh(CH_CYL_PIX, _rfVehMat(color, kind));
}
function pixelSphereHi(color, style) {
  if (!G._chSphPix) { const g = new THREE.SphereGeometry(0.5, 16, 12); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2, uv.getY(i)); g.__shared = true; g.userData = { chamferHi: true, hiSphere: true }; G._chSphPix = g; }
  return new THREE.Mesh(G._chSphPix, _rfVehMat(color, 'panel'));
}
G.pixelSet = pixelSet; G.pixelBox = pixelBox; G.pixelBoxHi = pixelBoxHi; G.pixelCylHi = pixelCylHi; G.pixelSphereHi = pixelSphereHi; G.PIX_Q = PIX_Q;
G.CH_BOX = CH_BOX; G.CH_HEAD = CH_HEAD; G.CH_CYL = CH_CYL; G.CH_SPH = _CH_SPH; G.chamferBoxGeoFor = chamferBoxGeoFor; G.CHAMFER = { box: CH_BOX, cyl: CH_CYL, tris: CH_BOX.userData.tris, bevel: CH_BOX.userData.bevel, seg: CH_BOX.userData.seg };

/* 第 13 批：主题布置完成后，把布局函数里直接用 mat() 创建的不透明装饰方块 / 圆柱 / 圆锥统一换成像素贴图版本
 * （霓虹灯、熔岩、信标等自发光件与透明件保留原材质；保证整张地图的像素方块画风统一） */
function pixelizeGroup(group) {
  const swaps = [];
  group.traverse(o => {
    if (!o.isMesh || !o.material || o.material.map || o.material.transparent || !o.material.isMeshLambertMaterial) return;
    const em = o.material.emissive;
    if (em && em.getHex && em.getHex() !== 0 && o.material.emissiveIntensity > 0.05) return;  // 发光件保留
    if (o.geometry !== UNIT_BOX && o.geometry !== UNIT_CYL && o.geometry !== UNIT_CONE && o.geometry !== UNIT_SPH && !(o.geometry && o.geometry.type === 'SphereGeometry')) return;
    swaps.push(o);
  });
  for (const o of swaps) {
    const col = (o.material.color && o.material.color.getHex) ? o.material.color.getHex() : 0x8a8f96;
    let nm;
    if (o.geometry === UNIT_BOX) {
      const sx = Math.abs(o.scale.x), sy = Math.abs(o.scale.y), sz = Math.abs(o.scale.z);
      // 又扁又薄 → 台面/地砖；又薄又高 → 砖墙；其余 → 铆接金属板
      const kind = sy < 0.34 ? 'floor' : (Math.min(sx, sz) < 0.5 && sy > 1.2 ? 'wall' : 'panel');
      nm = pixelBox(sx, sy, sz, col, kind);
    } else if (o.geometry === UNIT_CYL) {
      nm = pixelCyl(col, 'pillar'); nm.scale.copy(o.scale);
    } else if (o.geometry === UNIT_CONE) {
      nm = pixelCone(col); nm.scale.copy(o.scale);
    } else {
      nm = pixelSphere(col); nm.scale.copy(o.scale);
    }
    nm.position.copy(o.position); nm.rotation.copy(o.rotation);
    nm.renderOrder = o.renderOrder; nm.frustumCulled = o.frustumCulled;
    if (o.userData && o.userData.destId != null) nm.userData.destId = o.userData.destId;   // 第 15 批：保留可破坏物标记
    const par = o.parent; if (par) { par.add(nm); par.remove(o); }
  }
  return swaps.length;
}
G.pixelizeGroup = pixelizeGroup;

/* 第 19 批：静态网格按材质合批 —— 把同一容器里成百上千个小方块按材质合并为 1 个 Mesh，draw call 直降
 *  opt.skip(o): 返回 true 的 mesh 不参与合并（如可破坏物 / 动态件）
 *  opt.skipGroups: 子树整体不参与合并（如干员四肢 / 头部 / 枪械 / 弹匣等会独立做动作的分组）
 *  opt.chunk: >0 时按空间网格分块合批（保留视锥裁剪，避免整张地图永远全量绘制） */
const _MG_INV = new THREE.Matrix4(), _MG_REL = new THREE.Matrix4(), _MG_M3 = new THREE.Matrix3(), _MG_V = new THREE.Vector3();
function mergeStaticMeshes(root, opt) {
  if (!root || !root.isObject3D || !root.traverse) return 0;
  opt = opt || {};
  const skipFn = opt.skip || null;
  const skipSet = new Set();
  for (const sg of (opt.skipGroups || [])) if (sg && sg.traverse) sg.traverse(o => skipSet.add(o));
  root.updateMatrixWorld(true);
  _MG_INV.copy(root.matrixWorld).invert();
  const buckets = new Map(); const taken = [];
  const meshes = [];
  root.traverse(o => { if (o !== root && o.isMesh) meshes.push(o); });
  for (const o of meshes) {
    if (skipSet.has(o) || o.isInstancedMesh || o.isSkinnedMesh) continue;
    if (o.visible === false) continue;
    if (skipFn && skipFn(o)) continue;
    const mat = o.material;
    if (!mat || Array.isArray(mat) || mat.transparent || mat.visible === false || (mat.opacity != null && mat.opacity < 1)) continue;
    const geo = o.geometry;
    // 注意：BoxGeometry 即使单材质也会自带 6 个 groups，不能用 groups 判断多材质；多材质材质数组在上面已跳过
    if (!geo || !geo.attributes || !geo.attributes.position || (geo.morphAttributes && geo.morphAttributes.position)) continue;
    _MG_REL.multiplyMatrices(_MG_INV, o.matrixWorld);
    const flip = _MG_REL.determinant() < 0;
    _MG_M3.getNormalMatrix(_MG_REL);
    let key = mat.uuid;
    if (opt.chunk > 0) {
      const we = o.matrixWorld.elements;
      key += '|' + Math.floor(we[12] / opt.chunk) + '|' + Math.floor(we[14] / opt.chunk);
    }
    let b = buckets.get(key);
    if (!b) { b = { mat, pos: [], nor: [], uv: [], col: [], useCol: !!mat.vertexColors, n: 0, chamfer: false }; buckets.set(key, b); }
    if (geo.userData && geo.userData.chamferHi) b.chamfer = true;
    const pA = geo.attributes.position, nA = geo.attributes.normal, uA = geo.attributes.uv, cA = geo.attributes.color;
    const idx = geo.index ? geo.index.array : null;
    const triN = Math.floor((idx ? idx.length : pA.count) / 3);
    const pushV = (vi) => {
      _MG_V.fromBufferAttribute(pA, vi).applyMatrix4(_MG_REL);
      b.pos.push(_MG_V.x, _MG_V.y, _MG_V.z);
      if (nA) { _MG_V.fromBufferAttribute(nA, vi).applyMatrix3(_MG_M3).normalize(); b.nor.push(_MG_V.x, _MG_V.y, _MG_V.z); }
      else b.nor.push(0, 1, 0);
      if (uA) b.uv.push(uA.getX(vi), uA.getY(vi)); else b.uv.push(0, 0);
      if (b.useCol) {
        // 第 170 批：合批保留顶点色（无贴图叶簇 / 顶点色静态件的叶面明暗斑驳不会因合批丢失）
        if (cA) b.col.push(cA.getX(vi), cA.getY(vi), cA.getZ(vi)); else b.col.push(1, 1, 1);
      }
      b.n++;
    };
    for (let t = 0; t < triN; t++) {
      const i0 = idx ? idx[t * 3] : t * 3, i1 = idx ? idx[t * 3 + 1] : t * 3 + 1, i2 = idx ? idx[t * 3 + 2] : t * 3 + 2;
      pushV(i0);
      if (flip) { pushV(i2); pushV(i1); } else { pushV(i1); pushV(i2); }
    }
    taken.push(o);
  }
  if (!taken.length) return 0;
  for (const b of buckets.values()) {
    if (b.n < 3) continue;
    const g2 = new THREE.BufferGeometry();
    g2.setAttribute('position', new THREE.BufferAttribute(new Float32Array(b.pos), 3));
    g2.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(b.nor), 3));
    g2.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(b.uv), 2));
    if (b.useCol) g2.setAttribute('color', new THREE.BufferAttribute(new Float32Array(b.col), 3));
    g2.computeBoundingSphere(); g2.computeBoundingBox();
    const m = new THREE.Mesh(g2, b.mat);
    m.matrixAutoUpdate = false;
    m.frustumCulled = true;
    m.name = 'mg_' + b.n;
    g2.userData.mergedStatic = true; g2.userData.chamferHi = !!b.chamfer;   // 第 49 批：标记为合批新建几何体（大厅换人时可直接 dispose，不影响共享缓存几何体）
    root.add(m);
  }
  for (const o of taken) { const par = o.parent; if (par) par.remove(o); }
  if (opt.stats) { opt.stats.merged = (opt.stats.merged || 0) + taken.length; opt.stats.into = (opt.stats.into || 0) + buckets.size; }
  return taken.length;
}
G.mergeStaticMeshes = mergeStaticMeshes;
/* 第 49 批性能优化：释放大厅展示干员独占的合批几何体 / 阴影面片，避免每次回大厅换人生成新缓冲后旧 GPU 缓冲长期堆积 */
G.disposeMenuOperator = function (group) {
  if (!group || !group.traverse) return;
  const mats = new Set();
  group.traverse(o => {
    if (!o.isMesh) return;
    const g = o.geometry;
    if (g) {
      const ownMerged = g.userData && g.userData.mergedStatic;
      const ownShadow = g.type === 'PlaneGeometry' && g.parameters && Math.abs((g.parameters.width || 0) - 1.3) < 0.01;
      const ownLod = o.name === 'actorLod' || o.name === 'actorLodBak';
      if ((ownMerged || ownShadow || ownLod) && !g.__shared) { try { g.dispose(); } catch (e) {} }
    }
    const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
    for (const m of ms) if (m && !m.__shared) mats.add(m);   // 第 109 批：释放每把枪独立生成的瞄具玻璃/红点材质
  });
  for (const m of mats) { try { m.dispose(); } catch (e) {} }
};
/* 第 109 批性能修复：第一人称枪模每次切枪都重建，旧 viewRoot 以前仅从相机移除、从未 dispose；
 * 改为统一释放独占几何体（合批枪身 / 枪口火光）与独占材质（瞄具玻璃 / 红点 / 手臂），共享 UNIT_* / skinGeo / 缓存材质跳过。 */
G.disposeViewmodel = function (root) {
  if (!root || !root.traverse) return;
  const mats = new Set();
  root.traverse(o => {
    if (!o.isMesh) return;
    const g = o.geometry;
    if (g && !g.__shared) { try { g.dispose(); } catch (e) {} }
    const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
    for (const m of ms) if (m && !m.__shared) mats.add(m);
  });
  for (const m of mats) { try { m.dispose(); } catch (e) {} }
};
G.disposeOwnedGeometry = G.disposeMenuOperator;   // 战斗实体（干员 / 枪械 / 载具）退出时释放独占几何体；共享 UNIT_BOX / 皮肤缓存不释放
/* 第 86 批：整张地图退出时释放独占 GPU 资源（合批几何体 / 独立几何体 / 非共享材质 / 地面与天穹贴图），共享缓存材质几何体与全局云贴图不释放 */
G.disposeMapGroup = function (group) {
  if (!group || !group.traverse) return;
  const doneMat = new Set(), doneTex = new Set();
  group.traverse(o => {
    const g = o.geometry;
    if (g && !g.__shared) { try { g.dispose(); } catch (e) { } }
    const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
    for (const m of ms) {
      if (!m || doneMat.has(m)) continue; doneMat.add(m);
      if (m.map && m.map.__owned && !doneTex.has(m.map)) { doneTex.add(m.map); try { m.map.dispose(); } catch (e) { } }
      // 第 172 批：同步回收高清地形法线贴图，避免切换地图显存累积
      if (m.normalMap && m.normalMap.__owned && !doneTex.has(m.normalMap)) { doneTex.add(m.normalMap); try { m.normalMap.dispose(); } catch (e) { } }
      // 第 186 批：ShaderMaterial 自定义 uniform 贴图（河水深度图）同步释放
      if (m.uniforms) for (const uk in m.uniforms) { const uv = m.uniforms[uk] && m.uniforms[uk].value; if (uv && uv.isTexture && uv.__owned && !doneTex.has(uv)) { doneTex.add(uv); try { uv.dispose(); } catch (e) { } } }
      if (!m.__shared) { try { m.dispose(); } catch (e) { } }
    }
  });
  // 第 104 批：回收本张地图生成的高清主题贴图缓存，避免切换地图后显存累积
  const pk = group.userData && group.userData.pixKeys;
  if (pk && pk.length) {
    pk.forEach(k => {
      const e = PIXC[k]; if (!e) return;
      try { e.mats.forEach(m => { if (m.map) m.map.dispose(); m.dispose(); }); } catch (err) { }
      delete PIXC[k];
      const li = PIX_LRU.indexOf(k); if (li >= 0) PIX_LRU.splice(li, 1);
    });
  }
};
/* 枪械合批：枪身所有刚性小件合并，保留 muzzle（枪口参考点 Object3D）与 mag（换弹时独立移动的弹匣组） */
function mergeGunParts(gun) {
  if (!gun) return;
  const mg = gun.userData && gun.userData.mag;
  mergeStaticMeshes(gun, mg ? { skipGroups: [mg] } : null);
  if (mg) mergeStaticMeshes(mg);
}
G.mergeGunParts = mergeGunParts;

/* 第 19 批：材质平均色（按贴图平均 RGB × 材质色）—— 用于远处干员单网格 LOD 的顶点色烘焙 */
function texAvgColor(tex) {
  if (!tex || !tex.image) return null;
  if (tex.__avg !== undefined) return tex.__avg;
  try {
    const cv = document.createElement('canvas'); cv.width = cv.height = 8;
    const c = cv.getContext('2d'); c.drawImage(tex.image, 0, 0, 8, 8);
    const d = c.getImageData(0, 0, 8, 8).data; let r = 0, g = 0, b = 0, n = 0;
    for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 8) continue; r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
    tex.__avg = n ? [r / n / 255, g / n / 255, b / n / 255] : null;
    return tex.__avg;
  } catch (e) { tex.__avg = null; return null; }
}
let _lodMat = null;
/* 将整个干员（身体 + 四肢 + 持枪姿态 + 枪械）烘焙为 1 个顶点色网格，供远距离 LOD 使用（1 次 draw call） */
/* 第 149 批：角色头发摆动（仅二次元露脸角色的 hairG；按移动速度增强风摆，停止时回落，轻量无额外网格/材质） */
G.updateOperatorHair = function (group, dt, speed) {
  const h = group && group.userData && group.userData.hair;
  if (!h || !h.grp) return false;
  if (dt > 0) h.t += dt;
  const sp = Math.max(0, Math.min(1, (speed || 0) / 6.4));
  const wind = 0.65 + sp * 1.25;
  const t = h.t || 0;
  h.grp.rotation.x = (Math.sin(t * 2.15 + h.phase) * 0.036 + Math.sin(t * 5.3 + h.phase * 1.7) * 0.010) * wind - sp * 0.045;
  h.grp.rotation.z = (Math.sin(t * 1.82 + h.phase + 1.1) * 0.044 + Math.sin(t * 4.4 + h.phase * 0.6) * 0.012) * wind;
  return true;
};

function buildOperatorLOD(group) {
  group.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const rel = new THREE.Matrix4(), m3 = new THREE.Matrix3(), v = new THREE.Vector3();
  const pos = [], nor = [], col = [];
  group.traverse(o => {
    if (!o.isMesh || o.visible === false) return;
    if (o.userData && o.userData.noLod) return;
    let mat = o.material; if (Array.isArray(mat)) mat = mat[0];
    if (!mat || mat.transparent || (mat.opacity != null && mat.opacity < 1)) return;
    const geo = o.geometry; const pA = geo && geo.attributes && geo.attributes.position; if (!pA) return;
    rel.multiplyMatrices(inv, o.matrixWorld);
    m3.getNormalMatrix(rel);
    const flip = rel.determinant() < 0;
    const c = mat.color || { r: 1, g: 1, b: 1 };
    let tr = 1, tg = 1, tb = 1;
    if (mat.map) { const a = texAvgColor(mat.map); if (a) { tr = a[0]; tg = a[1]; tb = a[2]; } }
    // 第 75 批：低模顶点色做 gamma 提亮（暗部抬得更多），避免远处角色变成一团暗色剪影
    const _lift = v => clamp(0.05 + Math.pow(clamp(v, 0, 1), 0.75) * 1.10, 0, 1);   // 先抬 5% 底噪，再按 gamma 提亮，纯黑角色也不会糊成剪影
    const cr = _lift(c.r * tr), cg = _lift(c.g * tg), cb = _lift(c.b * tb);
    const nA = geo.attributes.normal, idx = geo.index ? geo.index.array : null;
    const triN = Math.floor((idx ? idx.length : pA.count) / 3);
    const pushV = (vi) => {
      v.fromBufferAttribute(pA, vi).applyMatrix4(rel); pos.push(v.x, v.y, v.z);
      if (nA) { v.fromBufferAttribute(nA, vi).applyMatrix3(m3).normalize(); nor.push(v.x, v.y, v.z); } else nor.push(0, 1, 0);
      col.push(cr, cg, cb);
    };
    for (let t = 0; t < triN; t++) {
      const i0 = idx ? idx[t * 3] : t * 3, i1 = idx ? idx[t * 3 + 1] : t * 3 + 1, i2 = idx ? idx[t * 3 + 2] : t * 3 + 2;
      pushV(i0); if (flip) { pushV(i2); pushV(i1); } else { pushV(i1); pushV(i2); }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nor), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 3));
  g.computeBoundingSphere();
  if (!_lodMat) _lodMat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x101418 });   // 第 75 批：低模补一点环境自发光，远处不糊成黑影
  const m = new THREE.Mesh(g, _lodMat);
  m.visible = false; m.name = 'actorLod';
  return m;
}

/* 第 104 批：高清地面主题贴图 —— 512²（低画质/省电 256²）可平铺纹理：
 * 16×16 铺装格 + 大板缝 + 细砂/碎石颗粒 + 裂缝/水渍/油渍 + 各主题（雪地/沙漠/丛林/海岛/城市硬地）专属细节 */
function pixelGround(base, kind) {
  const q = (G.S && G.S.settings && G.S.settings.quality) || 'mid';
  const low = q === 'low' || _skyPowerSave() || _PIX_TOUCH;
  const W = low ? 256 : 512, N = 16, CELL = W / N;
  const cv = document.createElement('canvas'); cv.width = cv.height = W;
  const c = cv.getContext('2d');
  const R = mulberry32((base * 2246822519 + 0x51ed27) >>> 0);
  const snow = kind === 'snow', desert = kind === 'desert', jungle = kind === 'jungle', island = kind === 'island';
  const urban = kind === 'urban' || kind === 'metro' || kind === 'factory' || kind === 'harbor' || kind === 'train';
  const night = kind === 'night';
  const accent = snow ? 0xc6d4df : desert ? 0xe6cfa0 : jungle ? 0x9fc46a : island ? 0xf2e0b0 : urban ? 0x9aa6b2 : mixColor(base, 0xffffff, 0.25);
  const aCss = (col, a) => { const v = rgbOf(col); return 'rgba(' + v[0] + ',' + v[1] + ',' + v[2] + ',' + a + ')'; };
  // 底色 + 16×16 铺装格
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let f = (x + y) % 2 === 0 ? 1.0 : 0.94;
    if (R() < 0.10) f += 0.05; else if (R() > 0.90) f -= 0.06;
    const col = shade(base, f);
    c.fillStyle = cssHex(col); c.fillRect(x * CELL, y * CELL, CELL + 1, CELL + 1);
  }
  const px = W / 512; // 细节尺寸按分辨率缩放（256 时 0.5）
  // 大板缝（每 8 格 = 1 米铺装） + 细格缝
  for (let i = 0; i <= N; i += 8) {
    c.fillStyle = cssA(0x000000, 0.34); c.fillRect(0, i * CELL, W, 3 * px);
    c.fillStyle = cssA(0x000000, 0.34); c.fillRect(i * CELL, 0, 3 * px, W);
    c.fillStyle = cssA(0xffffff, 0.10); c.fillRect(0, i * CELL + 3 * px, W, 1.5 * px);
    c.fillStyle = cssA(0xffffff, 0.10); c.fillRect(i * CELL + 3 * px, 0, 1.5 * px, W);
  }
  for (let i = 0; i < N; i++) {
    c.fillStyle = cssA(0x000000, 0.09); c.fillRect(0, i * CELL, W, 1 * px);
    c.fillStyle = cssA(0x000000, 0.09); c.fillRect(i * CELL, 0, 1 * px, W);
  }
  // 细砂 / 碎石颗粒（每格内 3 颗，按格定位避免接缝）
  const grain = snow ? 18 : desert ? 16 : jungle ? 20 : urban ? 22 : 16;
  for (let gy = 0; gy < N; gy++) for (let gx = 0; gx < N; gx++) {
    for (let k = 0; k < grain; k++) {
      const x = gx * CELL + R() * CELL, y = gy * CELL + R() * CELL, s = rnd(1, 3.4) * px;
      const r = R();
      let col, a;
      if (r < 0.45) { col = 0x000000; a = 0.10 + R() * 0.12; }
      else if (r < 0.82) { col = accent; a = 0.12 + R() * 0.16; }
      else { col = 0xffffff; a = 0.10 + R() * 0.12; }
      c.fillStyle = cssA(col, a); c.fillRect(x, y, s, s);
      if (r > 0.94) { c.fillStyle = cssA(0x000000, 0.18); c.fillRect(x, y + s, s * 1.2, 1 * px); }
    }
  }
  // 主题大块变化
  if (snow) {
    for (let i = 0; i < 24; i++) { c.fillStyle = cssA(0xe8f1f7, 0.06 + R() * 0.09); c.beginPath(); c.ellipse(R() * W, R() * W, rnd(14, 48) * px, rnd(5, 16) * px, R() * 3, 0, 6.3); c.fill(); }
    for (let i = 0; i < 18; i++) { c.fillStyle = cssA(0x4f687c, 0.10 + R() * 0.08); c.beginPath(); c.ellipse(R() * W, R() * W, rnd(10, 34) * px, rnd(4, 10) * px, R() * 3, 0, 6.3); c.fill(); }
  } else if (desert) {
    for (let i = 0; i < 20; i++) {
      const y = R() * W; c.strokeStyle = cssA(0x8a6a3a, 0.12); c.lineWidth = rnd(1.5, 4) * px;
      c.beginPath(); for (let x = 0; x <= W; x += 16 * px) c.lineTo(x, y + Math.sin(x / W * Math.PI * 2 * 3 + i) * 7 * px); c.stroke();
      c.strokeStyle = cssA(0xfff0c8, 0.10); c.lineWidth = rnd(1, 2.5) * px;
      c.beginPath(); for (let x = 0; x <= W; x += 16 * px) c.lineTo(x, y + 5 * px + Math.sin(x / W * Math.PI * 2 * 3 + i) * 7 * px); c.stroke();
    }
  } else if (jungle) {
    for (let i = 0; i < 26; i++) { c.fillStyle = cssA(R() < 0.6 ? 0x3e6b2c : 0x7fa84a, 0.14 + R() * 0.12); c.beginPath(); c.ellipse(R() * W, R() * W, rnd(12, 44) * px, rnd(8, 22) * px, R() * 3, 0, 6.3); c.fill(); }
    for (let i = 0; i < 18; i++) { const gx = R() * W, gy = R() * W; for (let k = 0; k < 5; k++) { c.strokeStyle = cssA(0x86b656, 0.26); c.lineWidth = 1.6 * px; c.beginPath(); c.moveTo(gx, gy); c.lineTo(gx + rnd(-9, 9) * px, gy - rnd(5, 14) * px); c.stroke(); } }
  } else if (island) {
    for (let i = 0; i < 18; i++) { c.fillStyle = cssA(R() < 0.5 ? 0xe8d7a8 : 0x8a9a5a, 0.13); c.beginPath(); c.ellipse(R() * W, R() * W, rnd(16, 46) * px, rnd(8, 16) * px, R() * 3, 0, 6.3); c.fill(); }
  } else if (urban || night) {
    // 硬地：油渍、水渍、细裂缝
    for (let i = 0; i < 12; i++) { c.fillStyle = cssA(0x15191d, 0.12 + R() * 0.1); c.beginPath(); c.ellipse(R() * W, R() * W, rnd(10, 38) * px, rnd(6, 18) * px, R() * 3, 0, 6.3); c.fill(); }
    for (let i = 0; i < 8; i++) { c.fillStyle = cssA(0x9ec4e2, 0.08 + R() * 0.06); c.beginPath(); c.ellipse(R() * W, R() * W, rnd(10, 32) * px, rnd(5, 14) * px, R() * 3, 0, 6.3); c.fill(); }
  } else {
    for (let i = 0; i < 10; i++) { c.fillStyle = cssA(R() < 0.5 ? 0x000000 : 0xffffff, 0.05 + R() * 0.05); c.beginPath(); c.ellipse(R() * W, R() * W, rnd(16, 44) * px, rnd(8, 20) * px, R() * 3, 0, 6.3); c.fill(); }
  }
  // 细裂缝（限制在内部避免跨图接缝）
  for (let k = 0; k < 5; k++) {
    let x = rnd(30, W - 30), y = rnd(30, W - 90);
    c.strokeStyle = cssA(0x000000, 0.30); c.lineWidth = 1.4 * px; c.beginPath(); c.moveTo(x, y);
    for (let i = 0; i < 6; i++) { x += rnd(-24, 24) * px; y += rnd(8, 18) * px; if (x < 16 || x > W - 16) x = clamp(x, 16, W - 16); c.lineTo(x, y); }
    c.stroke();
  }
  const t = new THREE.CanvasTexture(cv);
  t.__owned = true;   // 第 86 批：每张地图独立地面贴图，换图/退出时 dispose 释放显存
  t.__hiRes = W;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.NearestMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = PIX_ANISO_EFF;   // 第 106 批：地面贴图各向异性桌面 8x / 移动端 4x
  return t;
}

/* 天空：64×32 像素画，映射到天空穹顶（画布 y=15 即地平线 / 穹顶赤道，y<15 为可见天空；
 * 水平 repeat×4 环绕 360°，所以云、日月、城市天际线/沙丘/雪山剪影有像素颗粒感而不会被拉成巨幅色块） */
function _skyPowerSave() { return !!(G.Game && G.Game.isTouch && G.S && G.S.settings && G.S.settings.powerSave !== false); }
/* 第 83 批：天空改为「轻量渐变天穹 + 2D 云片」——
 * 天穹贴图不再画云（原来 1024/2048 宽多层体积云 canvas 又大又拖性能），只保留五段渐变 / 太阳 / 地平线剪影，
 * 尺寸压到 512×256（低画质或省电 256×128）、各向异性 1 + 线性 mipmap；
 * 云改为 2D 云 Sprite（billboard 面片 + 96×48 小云贴图，按画质 4~12 片，缓慢漂移），显存与每帧采样开销都大幅降低。 */
function pixelSky(meta) {
  const sky = meta.sky, kind = meta.kind || 'urban';
  const q = (G.S && G.S.settings && G.S.settings.quality) || 'mid';
  const ps = _skyPowerSave();
  const isLow = q === 'low' || ps;
  let W = isLow ? 256 : 512, H = W / 2;
  const HOR = Math.round(H * 15 / 32);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d');
  const night = kind === 'night' || kind === 'metro';
  const overcast = !!meta.overcast;
  const R = mulberry32(((sky * 7349) ^ (kind.length * 977)) >>> 0);
  const top = shade(sky, night ? 0.52 : 0.72);
  const topDeep = shade(top, 0.80);
  const mid = sky;
  const horC = mixColor(sky, night ? 0x6f7fd0 : (kind === 'desert' || kind === 'island' ? 0xffe3b4 : 0xf3f7ff), 0.48);
  const sil = mixColor(sky, night ? 0x141b2c : shade(meta.gnd, 0.60), night ? 0.76 : 0.62);
  const sil2 = shade(sil, 0.82);
  const hexA = (hex, a) => { const r = (hex >> 16) & 255, g = (hex >> 8) & 255, b = hex & 255; return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')'; };

  // —— 天空垂直渐变（天顶 → 地平线，五段加深纵深）——
  const lg = c.createLinearGradient(0, 0, 0, HOR);
  lg.addColorStop(0, cssHex(topDeep));
  lg.addColorStop(0.22, cssHex(top));
  lg.addColorStop(0.5, cssHex(mixColor(top, mid, 0.55)));
  lg.addColorStop(0.78, cssHex(mid));
  lg.addColorStop(1, cssHex(horC));
  c.fillStyle = lg; c.fillRect(0, 0, W, HOR + 1);

  // —— 太阳：双层柔和光晕 + 暖色圆盘（阴天 / 夜晚不画）——
  if (!night && !overcast) {
    const sx = W * 0.6875, sy = H * 0.156, sr = W * 0.030;
    const sunC = (kind === 'desert' || kind === 'island') ? 0xffe27a : 0xfff6c8;
    const glow = c.createRadialGradient(sx, sy, sr * 0.2, sx, sy, sr * 10);
    glow.addColorStop(0, hexA(sunC, 0.42));
    glow.addColorStop(0.25, hexA(sunC, 0.18));
    glow.addColorStop(0.6, hexA(sunC, 0.06));
    glow.addColorStop(1, hexA(sunC, 0));
    c.fillStyle = glow; c.fillRect(sx - sr * 10, sy - sr * 10, sr * 20, sr * 20);
    const ring = c.createRadialGradient(sx, sy, sr * 1.1, sx, sy, sr * 2.4);
    ring.addColorStop(0, hexA(sunC, 0.20));
    ring.addColorStop(1, hexA(sunC, 0));
    c.fillStyle = ring; c.fillRect(sx - sr * 2.4, sy - sr * 2.4, sr * 4.8, sr * 4.8);
    const dg = c.createRadialGradient(sx - sr * 0.25, sy - sr * 0.25, sr * 0.1, sx, sy, sr);
    dg.addColorStop(0, '#fffdf2');
    dg.addColorStop(0.65, cssHex(sunC));
    dg.addColorStop(1, cssHex(shade(sunC, 0.9)));
    c.fillStyle = dg; c.beginPath(); c.arc(sx, sy, sr, 0, Math.PI * 2); c.fill();
  }

  // —— 阴天：仅在天空上部叠一层淡灰压顶雾（不再往天穹贴图画云；云由 2D 云片承担）——
  if (!night && overcast) {
    const hg = c.createLinearGradient(0, 0, 0, HOR);
    hg.addColorStop(0, hexA(mixColor(sky, 0x9aa4ad, 0.5), 0.35));
    hg.addColorStop(0.6, hexA(mixColor(sky, 0xb9c1c8, 0.35), 0.18));
    hg.addColorStop(1, hexA(horC, 0));
    c.fillStyle = hg; c.fillRect(0, 0, W, HOR);
  }

  // —— 地平线剪影 ——
  const drawCity = () => {
    let x = -W * 0.02, i = 0;
    while (x < W * 1.02) {
      const bw = W * (0.016 + R() * 0.030);
      const bh = H * (0.045 + R() * 0.115);
      c.fillStyle = cssHex(i % 2 ? sil2 : sil);
      c.fillRect(x, HOR - bh, bw, bh);
      if (R() < 0.4) { c.fillStyle = cssHex(shade(sil, 0.8)); c.fillRect(x + bw * 0.4, HOR - bh - H * 0.012, Math.max(1, bw * 0.08), H * 0.012); }
      if (night) {
        const cols = bw > W * 0.022 ? Math.max(2, Math.floor(bw / (W * 0.006))) : 1;
        const rows = Math.max(2, Math.floor(bh / (H * 0.018)));
        for (let wy = 0; wy < rows; wy++) for (let wx = 0; wx < cols; wx++) {
          if (R() < 0.30) {
            c.fillStyle = R() < 0.55 ? 'rgba(255,214,107,0.9)' : 'rgba(111,230,255,0.8)';
            const ww = Math.max(1, bw / (cols * 2.4)), wh = Math.max(1, bh / (rows * 2.6));
            c.fillRect(x + bw * (0.18 + 0.64 * wx / Math.max(1, cols - 1)), HOR - bh + bh * (0.16 + 0.72 * wy / Math.max(1, rows - 1)), ww, wh);
          }
        }
      } else if (R() < 0.5) {
        c.fillStyle = cssHex(shade(sil, 1.16));
        c.fillRect(x + bw * 0.12, HOR - bh + H * 0.006, bw * 0.7, Math.max(1, H * 0.004));
      }
      x += bw + W * (0.004 + R() * 0.012); i++;
    }
  };
  const drawMountains = (snow) => {
    const peaks = 5;
    for (let i = 0; i < peaks; i++) {
      const bx = W * (i / peaks) - W * 0.03, bw = W * (0.20 + R() * 0.10), bh = H * (0.07 + R() * 0.09);
      c.fillStyle = cssHex(i % 2 ? sil2 : sil);
      c.beginPath();
      c.moveTo(bx, HOR); c.lineTo(bx + bw * 0.5, HOR - bh); c.lineTo(bx + bw, HOR); c.closePath(); c.fill();
      if (snow) {
        c.fillStyle = cssHex(mixColor(sil, 0xdce8f2, 0.30));
        c.beginPath();
        c.moveTo(bx + bw * 0.5, HOR - bh);
        c.lineTo(bx + bw * 0.38, HOR - bh * 0.62);
        c.lineTo(bx + bw * 0.5, HOR - bh * 0.72);
        c.lineTo(bx + bw * 0.62, HOR - bh * 0.62);
        c.closePath(); c.fill();
      }
    }
  };
  const drawDunes = () => {
    for (let i = 0; i < 5; i++) {
      const bx = W * (i / 5) - W * 0.05, bw = W * (0.26 + R() * 0.10), bh = H * (0.025 + R() * 0.035);
      c.fillStyle = cssHex(i % 2 ? sil2 : sil);
      c.beginPath();
      c.moveTo(bx, HOR);
      c.quadraticCurveTo(bx + bw * 0.5, HOR - bh * 1.4, bx + bw, HOR);
      c.closePath(); c.fill();
    }
  };
  if (kind === 'snow' || kind === 'ski' || kind === 'arcticport') drawMountains(true);
  else if (kind === 'desert' || kind === 'island' || kind === 'jungle') drawDunes();
  else drawCity();

  // 地平线大气雾带（远山融入天际）
  const haze = c.createLinearGradient(0, HOR - H * 0.05, 0, HOR + H * 0.01);
  haze.addColorStop(0, hexA(horC, 0));
  haze.addColorStop(1, hexA(horC, 0.55));
  c.fillStyle = haze; c.fillRect(0, HOR - H * 0.05, W, H * 0.06);

  c.fillStyle = cssHex(shade(sil, 0.72)); c.fillRect(0, HOR, W, Math.max(1, H * 0.004));

  // 地平线以下（穹顶下半球）：地平线色向地面色渐变，避免黑边
  for (let y = HOR + 1; y < H; y++) {
    const k = (y - HOR - 1) / Math.max(1, H - 1 - HOR);
    const col = mixColor(horC, shade(meta.gnd, 0.94 - 0.12 * k), Math.min(1, 0.30 + 0.70 * k));
    c.fillStyle = cssHex(col); c.fillRect(0, y, W, 1);
  }

  const t = new THREE.CanvasTexture(cv);
  t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  // 第 83 批：轻量天空 —— 线性过滤 + mipmap，各向异性 1（天穹不需要 8x 各向异性采样，省显存带宽）
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 1;
  t._noAniso = true;   // 天穹不参加 anisoDeep 的 8x 各向异性补齐（省采样开销）
  t.__owned = true;    // 第 86 批：每张地图独立天穹贴图，释放时 dispose
  t.repeat.set(4, 1);
  return t;
}
G.pixelGround = pixelGround; G.pixelSky = pixelSky;

/* ============ 第 83 批：2D 云（billboard 云片） ============ */
/* 一张 96×48 的 2D 云贴图（多枚云泡拼成扁底三峰卡通云，边缘柔和）；白天白 / 阴天灰两套共用 */
function skyCloudTexture(overcast) {
  const key = overcast ? 'dark' : 'white';
  G._cloudTexCache = G._cloudTexCache || {};
  if (G._cloudTexCache[key]) return G._cloudTexCache[key];
  const W = 96, H = 48, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d');
  const col = overcast ? '208,215,220' : '255,255,255';
  const R = mulberry32(overcast ? 0x51c1 : 0x51c2);
  const puffs = overcast ? 10 : 8;
  for (let i = 0; i < puffs; i++) {
    const t = i / (puffs - 1);
    const px = W * (0.17 + 0.66 * t) + (R() - 0.5) * W * 0.05;
    const py = H * (0.62 - 0.24 * Math.sin(t * Math.PI)) + (R() - 0.5) * H * 0.10;
    const r = H * (0.20 + 0.15 * R() + 0.14 * Math.sin(t * Math.PI));
    const g = c.createRadialGradient(px, py - r * 0.22, r * 0.12, px, py, r);
    g.addColorStop(0, 'rgba(' + col + ',0.95)');
    g.addColorStop(0.68, 'rgba(' + col + ',0.82)');
    g.addColorStop(1, 'rgba(' + col + ',0)');
    c.fillStyle = g; c.beginPath(); c.arc(px, py, r, 0, Math.PI * 2); c.fill();
  }
  const g2 = c.createLinearGradient(0, H * 0.56, 0, H * 0.84);
  g2.addColorStop(0, 'rgba(' + col + ',0.82)');
  g2.addColorStop(1, 'rgba(' + col + ',0)');
  c.fillStyle = g2; c.beginPath(); c.ellipse(W * 0.5, H * 0.66, W * 0.36, H * 0.15, 0, 0, Math.PI * 2); c.fill();
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t._noAniso = true;
  G._cloudTexCache[key] = t;
  return t;
}
/* 2D 云组：绕地图一圈的 Sprite 云片（billboard 永远面向镜头）；夜景返回 null 不建云；阴天灰云更密更暗 */
function skyClouds2D(meta, S) {
  const kind = meta.kind || 'urban';
  if (kind === 'night' || kind === 'metro') return null;
  const q = (G.S && G.S.settings && G.S.settings.quality) || 'mid';
  const ps = _skyPowerSave();
  const overcast = !!meta.overcast;
  const isLow = q === 'low' || ps;
  const isHigh = q === 'high' || q === 'ultra' || q === 'cinematic';
  const n = isLow ? (overcast ? 5 : 4) : (isHigh ? (overcast ? 12 : 9) : (overcast ? 9 : 7));
  const tex = skyCloudTexture(overcast);
  const grp = new THREE.Group(); grp.name = 'clouds2d'; grp.userData.cloud = true;
  const R = mulberry32(((meta.sky * 4099) ^ (S * 131)) >>> 0);
  const baseR = S * 0.60 + 42;
  // 每片云独立材质（颜色/透明度/倾角不同），贴图共享一张 → 显存只有一张 96×48
  for (let i = 0; i < n; i++) {
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: true });
    mat.color.setHex(kind === 'snow' ? 0xaebbc7 : (overcast ? 0xd9dfe4 : mixColor(meta.sky, 0xffffff, 0.78)));
    mat.opacity = kind === 'snow' ? (0.52 + R() * 0.14) : (overcast ? (0.70 + R() * 0.16) : (0.68 + R() * 0.18));
    const sp = new THREE.Sprite(mat);
    const a = (i / n) * Math.PI * 2 + (R() - 0.5) * 0.55;
    const rad = baseR * (0.82 + R() * 0.32);
    const wid = 44 + R() * 54 + S * 0.15;
    const hgtScale = wid * (0.42 + R() * 0.10);
    // 第 99 批：按地图尺寸与云片自身高度抬升云层——先保证云底至少高于 S*0.32（≥42m），再加随机抬升，
    // 装甲 200×200 大图不再出现云底贴近建筑/塔吊的低云；同时保持云顶在天穹球内。
    const cloudBottom = Math.max(42, S * 0.32);
    const cloudLift = Math.max(28, S * 0.16);
    const hgt = cloudBottom + hgtScale * 0.5 + R() * cloudLift;
    sp.position.set(Math.cos(a) * rad, hgt, Math.sin(a) * rad);
    sp.scale.set(wid, hgtScale, 1);
    mat.rotation = (R() - 0.5) * 0.12;
    grp.add(sp);
  }
  return grp;
}
G.skyCloudTexture = skyCloudTexture; G.skyClouds2D = skyClouds2D;

function noiseTexture(base, dark, light) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const c = cv.getContext('2d');
  c.fillStyle = '#' + base.toString(16).padStart(6, '0'); c.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 260; i++) {
    c.fillStyle = 'rgba(' + (i % 3 ? dark : light) + ',' + rnd(0.03, 0.10).toFixed(3) + ')';
    c.fillRect(rnd(64) | 0, rnd(64) | 0, rnd(1, 4) | 0 || 1, rnd(1, 4) | 0 || 1);
  }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = PIX_ANISO_EFF;   // 第 106 批：移动端 4x，减少斜视角采样发热
  return t;
}

/* 第 66 批：全局贴图各向异性过滤 8x 补齐（所有带贴图的材质统一享有斜视角清晰度） */
G.anisoDeep = function (root) {
  if (!root || !root.traverse) return;
  root.traverse(o => {
    if (!o.material) return;
    const ms = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of ms) {
      if (m && m.map && m.map.isTexture && !m.map._noAniso) {
        try {
          let ch = false;
          // 第 106 批：统一按端自适应（桌面 8x / 移动端 4x），避免手机端被强制拉回 8x 导致发热掉帧
          if (m.map.anisotropy !== PIX_ANISO_EFF) { m.map.anisotropy = PIX_ANISO_EFF; ch = true; }
          const mf = m.map.minFilter;
          if (mf === THREE.NearestFilter || mf === THREE.NearestMipmapNearestFilter) {
            m.map.minFilter = THREE.NearestMipmapLinearFilter; m.map.generateMipmaps = true; ch = true;
          }
          if (ch) m.map.needsUpdate = true;
        } catch (e) { }
      }
    }
  });
};

/* ------------------------------ 射线 / 碰撞 ------------------------------ */
function rayBox(o, d, c, maxT) {
  let tmin = 0, tmax = maxT, axis = 0, sign = 1;
  // X
  if (Math.abs(d.x) < 1e-8) { if (o.x < c.minx || o.x > c.maxx) return null; }
  else {
    let t1 = (c.minx - o.x) / d.x, t2 = (c.maxx - o.x) / d.x;
    let s = -1;
    if (t1 > t2) { const tt = t1; t1 = t2; t2 = tt; s = 1; }
    if (t1 > tmin) { tmin = t1; axis = 0; sign = s; }
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return null;
  }
  // Y
  if (Math.abs(d.y) < 1e-8) { if (o.y < c.miny || o.y > c.maxy) return null; }
  else {
    let t1 = (c.miny - o.y) / d.y, t2 = (c.maxy - o.y) / d.y;
    let s = -1;
    if (t1 > t2) { const tt = t1; t1 = t2; t2 = tt; s = 1; }
    if (t1 > tmin) { tmin = t1; axis = 1; sign = s; }
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return null;
  }
  // Z
  if (Math.abs(d.z) < 1e-8) { if (o.z < c.minz || o.z > c.maxz) return null; }
  else {
    let t1 = (c.minz - o.z) / d.z, t2 = (c.maxz - o.z) / d.z;
    let s = -1;
    if (t1 > t2) { const tt = t1; t1 = t2; t2 = tt; s = 1; }
    if (t1 > tmin) { tmin = t1; axis = 2; sign = s; }
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return null;
  }
  return { t: tmin, axis, sign };
}
G.rayBox = rayBox;
/* 第 21 批：射线 vs 竖直圆柱（储罐 / 水塔 / 冷却塔 / 灯塔 / 岩石 / 树干 / 喷泉 / 柱子）—— 圆形截面，四角不再是空气墙 */
function rayCyl(o, d, c, maxT) {
  const ox = o.x - c.x, oz = o.z - c.z, r = c.r || (c.w * 0.5);
  const A = d.x * d.x + d.z * d.z;
  let tmin = 0, tmax = maxT;
  if (A < 1e-8) {
    if (ox * ox + oz * oz > r * r) return null;
  } else {
    const B = 2 * (ox * d.x + oz * d.z), C = ox * ox + oz * oz - r * r;
    const disc = B * B - 4 * A * C;
    if (disc < 0) return null;
    const sq = Math.sqrt(disc);
    tmin = (-B - sq) / (2 * A); tmax = (-B + sq) / (2 * A);
    if (tmax < 0) return null;
    if (tmin < 0) tmin = 0;
    if (tmax > maxT) tmax = maxT;
    if (tmin > tmax) return null;
  }
  const y0 = c.miny || 0, y1 = c.maxy != null ? c.maxy : c.top;
  if (Math.abs(d.y) < 1e-8) { if (o.y < y0 || o.y > y1) return null; }
  else {
    let t1 = (y0 - o.y) / d.y, t2 = (y1 - o.y) / d.y;
    if (t1 > t2) { const tt = t1; t1 = t2; t2 = tt; }
    if (t1 > tmin) tmin = t1;
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return null;
  }
  return { t: tmin, axis: 3, sign: 1 };
}
function rayCollider(o, d, c, maxT) { return c.shape === 'cyl' ? rayCyl(o, d, c, maxT) : rayBox(o, d, c, maxT); }
/* 第 21 批：2D 点是否落在碰撞体内（带外扩 margin）—— box 用矩形，cyl 用真圆，供寻路 / 障碍检测 / 火箭 / 爆炸统一调用 */
function colPointHit(c, x, z, m) {
  m = m || 0;
  if (c.shape === 'cyl') { const dx = x - c.x, dz = z - c.z, rr = (c.r || c.w * 0.5) + m; return dx * dx + dz * dz < rr * rr; }
  return x > c.minx - m && x < c.maxx + m && z > c.minz - m && z < c.maxz + m;
}
G.rayCyl = rayCyl; G.rayCollider = rayCollider; G.colPointHit = colPointHit;

/* ------------------------------ 地图构造器 ------------------------------ */
function MapBuilder(meta) {
  this.meta = meta;
  this.size = meta.size;
  this.group = new THREE.Group();
  this.colliders = [];
  this.decor = [];
  this.rng = mulberry32((meta.size * 7919 + meta.name.length * 131) | 0);
  this.paint = [];
  this.destructibles = [];   // 第 15 批：可破坏建筑 / 树木
  this.vehPads = [];         // 第 15 批：载具停机坪
  this.ladders = [];         // 第 121 批：可攀爬梯子（航母登舰梯）
  this.platforms = [];       // 第 121 批：高处可行走平台（航母飞行甲板）
}
/* 第 15 批：登记一处可破坏物 —— 把 buildFn 新产出的 mesh / collider 归到同一 id，
 * 摧毁时隐藏全部 mesh、从 map.colliders 移除这些 collider 并让寻路 carve 开路。 */
MapBuilder.prototype.addDestructible = function (kind, name, x, z, w, d, h, hp, buildFn, opt) {
  opt = opt || {};
  const m0 = this.group.children.length, c0 = this.colliders.length;
  buildFn(this);
  const id = this.destructibles.length;
  for (let i = m0; i < this.group.children.length; i++) {
    const m = this.group.children[i]; m.userData = m.userData || {}; m.userData.destId = id;
  }
  const cols = this.colliders.slice(c0);
  const rec = { id, kind, name, x, z, w, d, h, r: Math.max(w, d) * 0.5, hp, maxHp: hp, cols, meshes: [], alive: true, burning: 0, smokeT: rnd(0.2, 1.2), hitT: 0, boom: opt.boom || null, score: opt.score || 25, baseScore: opt.baseScore || 15 };
  this.destructibles.push(rec);
  return rec;
};
MapBuilder.prototype.addBox = function (x, z, w, d, h, color, opt) {
  opt = opt || {};
  // 第 13 批：像素方块贴图（发光件仍走 mat 纯色自发光）
  let m;
  if (opt.emissive) { m = new THREE.Mesh(UNIT_BOX, mat(color, { emissive: color, ei: opt.ei || 0.95 })); m.scale.set(w, h, d); }
  else {
    // 第 21 批修复：pixelBox 返回 1m 单位方块（w/h/d 只用于 UV 像素密度），此前漏了 scale 导致所有墙 / 建筑 / 掩体只显示成 1×1×1 小方块，
    // 而碰撞体仍是完整尺寸 → 满地图「看不见的空气墙」挡子弹、挡人机。这里统一按真实尺寸缩放，可视网格与碰撞体对齐。
    m = pixelBox(w, h, d, color, opt.kind || 'solid');
    m.scale.set(w, h, d);
  }
  m.position.set(x, h / 2 + (opt.y || 0), z);
  this.group.add(m);
  if (!opt.noCollide) {
    this.colliders.push({
      x, z, w, d, h: h + (opt.y || 0), top: h + (opt.y || 0),
      minx: x - w / 2, maxx: x + w / 2, miny: opt.y || 0, maxy: h + (opt.y || 0),
      minz: z - d / 2, maxz: z + d / 2, kind: opt.kind || 'solid'
    });
  }
  return m;
};
MapBuilder.prototype.addCyl = function (x, z, r, h, color, opt) {
  opt = opt || {};
  const m = pixelCyl(color, opt.kind || 'pillar');
  m.scale.set(r * 2, h, r * 2);
  m.position.set(x, h / 2 + (opt.y || 0), z);
  this.group.add(m);
  if (!opt.noCollide) {
    const y0 = opt.y || 0;
    // 第 21 批：圆柱类物体（储罐 / 水塔 / 冷却塔 / 灯塔 / 岩石 / 树干 / 喷泉 / 柱子）改用真正的圆形碰撞体，
    // 不再用外接正方形 AABB —— 消除四个角上「看得见空气、打不中 / 走不进」的假墙。
    this.colliders.push({
      x, z, w: r * 2, d: r * 2, h: h + y0, top: h + y0, shape: 'cyl', r,
      minx: x - r, maxx: x + r, miny: y0, maxy: h + y0, minz: z - r, maxz: z + r, kind: 'cyl'
    });
  }
  return m;
};
/* 第 21 批：只为可视物体补一个碰撞体（不新增网格），用于火山锥、破冰船船艏等直接用几何体拼出来的大型实体 */
MapBuilder.prototype.addColCyl = function (x, z, r, h, kind, y0) {
  y0 = y0 || 0;
  this.colliders.push({ x, z, w: r * 2, d: r * 2, h: h, top: y0 + h, shape: 'cyl', r, minx: x - r, maxx: x + r, miny: y0, maxy: y0 + h, minz: z - r, maxz: z + r, kind: kind || 'cyl' });
};
MapBuilder.prototype.addColBox = function (x, z, w, d, h, kind) {
  this.colliders.push({ x, z, w, d, h: h, top: h, minx: x - w / 2, maxx: x + w / 2, miny: 0, maxy: h, minz: z - d / 2, maxz: z + d / 2, kind: kind || 'solid' });
};
MapBuilder.prototype.addCone = function (x, z, r, h, color, y) {
  const m = pixelCone(color);
  m.scale.set(r * 2, h, r * 2);
  m.position.set(x, (y || 0) + h / 2, z);
  this.group.add(m);
  return m;
};
MapBuilder.prototype.addCrate = function (x, z, s, h, color) {
  this.addBox(x, z, s, s, h || s, color || 0x6b5334, { kind: 'crate' });
  // 细节条
  const strip = new THREE.Mesh(UNIT_BOX, mat(0x3d2f1c));
  strip.scale.set(s * 0.94, 0.06, s * 0.94);
  strip.position.set(x, (h || s) * 0.55, z);
  this.group.add(strip);
};
MapBuilder.prototype.addContainer = function (x, z, w, d, h, color, opt) {
  // 第 22 批：支持叠放（opt.y）与 noCollide —— 此前第二层集装箱参数被忽略，同位置重复生成一份（z-fighting + 双倍碰撞体）
  opt = opt || {};
  const y0 = opt.y || 0;
  this.addBox(x, z, w, d, h, color, { kind: 'container', y: y0, noCollide: !!opt.noCollide });
  const rib = new THREE.Mesh(UNIT_BOX, mat(0x2f353a));
  rib.scale.set(w * 0.96, h * 0.9, 0.06);
  rib.position.set(x, h * 0.5 + y0, z - d / 2 - 0.01);
  this.group.add(rib);
};
MapBuilder.prototype.addSandbag = function (x, z, len, h, vertical) {
  const t = 0.7;
  if (vertical) this.addBox(x, z, t, len, h, 0x8c7d5c, { kind: 'bag' });
  else this.addBox(x, z, len, t, h, 0x8c7d5c, { kind: 'bag' });
};
/* 第 170 批：树冠改用无贴图的多团块低模叶簇（顶点色明暗斑驳），彻底去掉旧 pixelCone 复用地面/木板贴图造成的砖块横条纹；
 * 4 个共享树冠变体按树坐标哈希随机旋转/缩放/微倾，轮廓更凌乱自然；无纹理、仅 1 个树冠网格/棵（树干净减少） */
const _FOLIAGE_GEOS = [];
const _FOLIAGE_MATS = {};
function _foliageGeoVariant(seed) {
  const rng = mulberry32(seed | 0);
  const src = new THREE.IcosahedronGeometry(1, 1);
  const base = src.index ? src.toNonIndexed() : src;
  const bp = base.attributes.position;
  const blobs = [
    { x: 0, y: 0.78, z: 0, sx: 1.02, sy: 0.86, sz: 1.0 },
    { x: -0.55, y: 0.5, z: 0.18, sx: 0.72, sy: 0.62, sz: 0.70 },
    { x: 0.52, y: 0.58, z: -0.22, sx: 0.78, sy: 0.64, sz: 0.72 },
    { x: 0.04, y: 1.4, z: 0.08, sx: 0.72, sy: 0.62, sz: 0.70 },
    { x: -0.24, y: 1.12, z: -0.42, sx: 0.58, sy: 0.52, sz: 0.60 },
    { x: 0.22, y: 1.08, z: 0.46, sx: 0.5, sy: 0.46, sz: 0.54 }
  ];
  const pos = [], col = [];
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sv = new THREE.Vector3();
  for (const bl of blobs) {
    const jx = (rng() - 0.5) * 0.22, jy = (rng() - 0.5) * 0.18, jz = (rng() - 0.5) * 0.22;
    const sf = 0.9 + rng() * 0.22;
    q.setFromEuler(e.set((rng() - 0.5) * 0.9, rng() * Math.PI * 2, (rng() - 0.5) * 0.9));
    m4.compose(new THREE.Vector3(bl.x + jx, bl.y + jy, bl.z + jz), q, sv.set(bl.sx * sf, bl.sy * sf, bl.sz * sf));
    for (let i = 0; i < bp.count; i += 3) {
      const b = 0.82 + rng() * 0.34;
      const cr = Math.min(1.08, b * (0.9 + rng() * 0.12)), cg = Math.min(1.1, b * (0.93 + rng() * 0.1)), cb = Math.min(1.02, b * (0.82 + rng() * 0.15));
      for (let k = 0; k < 3; k++) {
        v.fromBufferAttribute(bp, i + k).applyMatrix4(m4);
        pos.push(v.x, v.y, v.z);
        col.push(cr, cg, cb);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals(); g.computeBoundingSphere();
  g.__shared = true; g.userData = { foliage: true };
  if (src !== base) { try { src.dispose(); } catch (err) { } }
  return g;
}
function _foliageVariant(i) {
  if (!_FOLIAGE_GEOS.length) for (let k = 0; k < 4; k++) _FOLIAGE_GEOS.push(_foliageGeoVariant(0x170 * 131 + k * 997 + 17));
  return _FOLIAGE_GEOS[((i % 4) + 4) % 4];
}
function _foliageMat(color) {
  const c = (color >>> 0) & 0xffffff;
  if (!_FOLIAGE_MATS[c]) {
    const m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.96, metalness: 0.0, flatShading: true, vertexColors: true });
    m.__shared = true; m.__poly = true; m.userData = { foliage: true };
    _FOLIAGE_MATS[c] = m;
  }
  return _FOLIAGE_MATS[c];
}
G._foliageVariant = _foliageVariant; G._foliageMat = _foliageMat;
MapBuilder.prototype.addTree = function (x, z, trunkH, r, leafColor, baseY) {
  // 第 159 批：支持 baseY（多地形地图的山坡树木落在真实地形高度上）
  // 第 170 批：树冠 = 无贴图多团块低模叶簇（顶点色叶面斑驳 + 变体/旋转/缩放/微倾随机），无砖块条纹
  const by = baseY || 0, th = trunkH || 3, rr = r || 1.2;
  this.addCyl(x, z, 0.28, th, 0x4a3a26, { kind: 'tree', y: by });
  const hv = Math.abs(Math.sin(x * 12.9898 + z * 78.233 + th * 3.17) * 43758.5453);
  const h1 = hv - Math.floor(hv), h2 = Math.abs(Math.sin(x * 4.13 + z * 9.71 + 1.37) * 15731.743) % 1;
  const canopy = new THREE.Mesh(_foliageVariant(Math.floor(h1 * 4)), _foliageMat(leafColor || 0x3f6b3a));
  const sc = rr * (0.86 + h2 * 0.24);
  canopy.scale.set(sc * (0.94 + h1 * 0.14), sc * (0.92 + h2 * 0.18), sc * (0.94 + (1 - h1) * 0.14));
  canopy.rotation.set((h2 - 0.5) * 0.22, h1 * Math.PI * 2, (h1 - 0.5) * 0.22);
  canopy.position.set(x, by + th - 0.06, z);
  this.group.add(canopy);
};
MapBuilder.prototype.addPillar = function (x, z, r, h) {
  this.addCyl(x, z, r, h, 0x545a5f, { kind: 'pillar' });
  const cap = pixelBox(r * 2.6, 0.2, r * 2.6, 0x43484d, 'roof');
  cap.scale.set(r * 2.6, 0.2, r * 2.6);   // 第 21 批：补上缩放（与 addBox 同一处漏缩放问题）
  cap.position.set(x, h - 0.1, z);
  this.group.add(cap);
};
MapBuilder.prototype.addWallX = function (x1, x2, z, h, t, color, y) {
  return this.addBox((x1 + x2) / 2, z, Math.abs(x2 - x1), t, h, color, { y: y || 0, kind: 'wall' });
};
MapBuilder.prototype.addWallZ = function (z1, z2, x, h, t, color, y) {
  return this.addBox(x, (z1 + z2) / 2, t, Math.abs(z2 - z1), h, color, { y: y || 0, kind: 'wall' });
};
/* 房间：四壁 + 可选缺口的门 */
MapBuilder.prototype.addRoom = function (cx, cz, w, d, h, color, doors, t) {
  doors = doors || {};
  t = t || 0.55;
  const gap = 4.2;
  const x1 = cx - w / 2, x2 = cx + w / 2, z1 = cz - d / 2, z2 = cz + d / 2;
  // 上下墙（沿 X）
  if (doors.n) { this.addWallX(x1, cx - gap / 2, z1, h, t, color); this.addWallX(cx + gap / 2, x2, z1, h, t, color); }
  else this.addWallX(x1, x2, z1, h, t, color);
  if (doors.s) { this.addWallX(x1, cx - gap / 2, z2, h, t, color); this.addWallX(cx + gap / 2, x2, z2, h, t, color); }
  else this.addWallX(x1, x2, z2, h, t, color);
  // 左右墙（沿 Z）
  if (doors.w) { this.addWallZ(z1, cz - gap / 2, x1, h, t, color); this.addWallZ(cz + gap / 2, z2, x1, h, t, color); }
  else this.addWallZ(z1, z2, x1, h, t, color);
  if (doors.e) { this.addWallZ(z1, cz - gap / 2, x2, h, t, color); this.addWallZ(cz + gap / 2, z2, x2, h, t, color); }
  else this.addWallZ(z1, z2, x2, h, t, color);
};

/* ============ 第 22 批：合理建筑系统 ============
 * 旧布局大量用 rnd() 随机撒箱子 / 石头 / 沙袋：会压在房屋、集装箱、出生点上，拼出不规则怪形与夹角，
 * 看起来像随机障碍 + 空气墙。本批新增：
 *   1) rectFree / tryCrate / trySandbag / tryCyl / tryTree：所有随机散落改为固定车道 / 院落排布，且落位前检测不与其他碰撞体重叠；
 *   2) addBuilding：正规正交建筑 —— 门洞（2.7m 高，门楣在头顶不挡人 / 不挡寻路）、窗洞（1.08~2.3m 可架枪射击，窗台是腰高掩体）、
 *      整块屋顶（有碰撞，挡住从高处打下来的子弹；对地面移动 / 寻路属于头顶体自动忽略）、可选内部隔墙；
 *   3) addDistrict：每张地图主题建筑之后，按固定网格尝试补建 2~4 栋带门窗屋顶的主题建筑，自动避开已有建筑、出生走廊、载具停机坪。
 */
MapBuilder.prototype.rectFree = function (x, z, w, d, m) {
  m = m || 0;
  const S = this.size, lim = S / 2 - 2.2;
  if (Math.abs(x) + w / 2 > lim || Math.abs(z) + d / 2 > lim) return false;
  const x0 = x - w / 2 - m, x1 = x + w / 2 + m, z0 = z - d / 2 - m, z1 = z + d / 2 + m;
  for (const c of this.colliders) {
    if (c.top < 0.45 || (c.miny || 0) >= 1.9) continue;   // 忽略地面薄装饰与头顶体积（屋顶 / 门楣 / 天桥）
    if (c.shape === 'cyl') {
      const px = clamp(c.x, x0, x1), pz = clamp(c.z, z0, z1);
      const dx = c.x - px, dz = c.z - pz, rr = (c.r || c.w * 0.5) + m * 0.5;
      if (dx * dx + dz * dz < rr * rr) return false;
    } else if (x1 > c.minx && x0 < c.maxx && z1 > c.minz && z0 < c.maxz) return false;
  }
  return true;
};
MapBuilder.prototype.tryCrate = function (x, z, s, h, color) {
  s = s || 2; h = h || s;
  if (!this.rectFree(x, z, s, s, 1.2)) return false;
  this.addCrate(x, z, s, h, color); return true;
};
MapBuilder.prototype.trySandbag = function (x, z, len, h, vertical) {
  const w = vertical ? 0.7 : len, d = vertical ? len : 0.7;
  if (!this.rectFree(x, z, w, d, 0.9)) return false;
  this.addSandbag(x, z, len, h || 1.15, vertical); return true;
};
MapBuilder.prototype.tryCyl = function (x, z, r, h, color, kind) {
  if (!this.rectFree(x, z, r * 2, r * 2, 0.9)) return false;
  this.addCyl(x, z, r, h, color, { kind: kind || 'cyl' }); return true;
};
MapBuilder.prototype.tryTree = function (x, z, th, r, lc, baseY) {
  if (!this.rectFree(x, z, r * 1.1, r * 1.1, 1.2)) return false;
  this.addTree(x, z, th, r, lc, baseY); return true;
};
MapBuilder.prototype.addBuilding = function (opt) {
  const x = opt.x, z = opt.z, w = opt.w, d = opt.d, h = opt.h || 5.0;
  const col = opt.color != null ? opt.color : 0x8a9096;
  const roofC = opt.roof != null ? opt.roof : 0x4a5058;
  const floorC = opt.floor != null ? opt.floor : 0x6e747a;
  const t = opt.t || 0.6, kind = opt.kind || 'wall';
  const by = Number(opt.baseY) || 0;   // 第 159 批：建筑基础高度（多地形地图依山/台地建房）；0 时与原坐标完全一致
  const doors = opt.doors || {};
  const doorW = opt.doorW || 3.4, doorH = Math.min(2.7, h - 1.3);
  const winLo = 1.08, winHi = Math.min(2.3, h - 1.4), winW = opt.winW || 2.3;
  const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2;
  const wallSeg = (horiz, fixed, a, b, yb, yt, th) => {
    if (b - a < 0.12 || yt - yb < 0.05) return;
    if (horiz) this.addBox((a + b) / 2, fixed, b - a, th, yt - yb, col, { y: yb + by, kind });
    else this.addBox(fixed, (a + b) / 2, th, b - a, yt - yb, col, { y: yb + by, kind });
  };
  const buildWall = (horiz, fixed, a, b, side) => {
    const L = b - a, mid = (a + b) / 2, ops = [];
    if (doors[side]) {
      if (L > 2.6) {
        const dv = doors[side];
        const dw = Math.max(2.2, Math.min(doorW, L - 1.2));   // 窄边（5m 级进深）门洞自适应收窄到 3.0m，保证两侧仍有实体墙垛
        const c = typeof dv === 'number' ? clamp(mid + dv, a + dw / 2 + 0.35, b - dw / 2 - 0.35) : mid;
        ops.push({ c, hw: dw / 2, y0: 0, y1: doorH });
      }
    }
    if (opt.win !== false && L >= 7.6) {
      const nW = L >= 12.6 ? 2 : 1;
      for (let k = 0; k < nW; k++) {
        const c = mid + (k - (nW - 1) / 2) * (L * 0.42);
        let clash = false;
        for (const o of ops) if (Math.abs(o.c - c) < o.hw + winW / 2 + 0.9) clash = true;
        if (!clash && c - winW / 2 > a + 0.9 && c + winW / 2 < b - 0.9) ops.push({ c, hw: winW / 2, y0: winLo, y1: winHi });
      }
    }
    ops.sort((p, q) => p.c - q.c);
    let cur = a;
    for (const o of ops) {
      const oa = Math.max(a + 0.3, o.c - o.hw), ob = Math.min(b - 0.3, o.c + o.hw);
      if (oa > cur + 0.05) wallSeg(horiz, fixed, cur, oa, 0, h, t);
      if (o.y0 > 0.06) wallSeg(horiz, fixed, oa, ob, 0, o.y0, t);            // 窗台：腰高实心掩体（子弹被挡、人不能穿过）
      if (o.y1 < h - 0.06) wallSeg(horiz, fixed, oa, ob, o.y1, h, t);         // 门楣 / 窗楣：miny≥2.3，属头顶体积，不挡地面移动与寻路
      cur = ob;
    }
    if (b - cur > 0.05) wallSeg(horiz, fixed, cur, b, 0, h, t);
  };
  // 南北墙通长（含转角），东西墙接在南北墙内侧（端面贴合，无重叠碰撞体）
  buildWall(true, z0, x0, x1, 'n'); buildWall(true, z1, x0, x1, 's');
  buildWall(false, x0, z0 + t / 2, z1 - t / 2, 'w'); buildWall(false, x1, z0 + t / 2, z1 - t / 2, 'e');
  // 地板（薄，不碰撞）与屋顶（整块碰撞：挡住高处打下来的子弹；miny=h 属头顶体积）
  this.addBox(x, z, w - 0.2, d - 0.2, 0.12, floorC, { kind: 'floor', noCollide: true, y: by });
  this.addBox(x, z, w + 0.5, d + 0.5, 0.3, roofC, { kind: 'roof', y: h + by });
  // 可选内部隔墙（带 2.4m 门洞，把大建筑分成前后两间）
  if (opt.inner) {
    const inn = opt.inner, ix = x + (inn.dx || 0), iz = z + (inn.dz || 0);
    const gap = 2.4, innerH = h - 0.15, it = 0.45;
    if (inn.axis === 'z') {
      const a = z0 + t / 2 + 0.02, b = z1 - t / 2 - 0.02;
      wallSeg(false, ix, a, iz - gap / 2, 0, innerH, it); wallSeg(false, ix, iz + gap / 2, b, 0, innerH, it);
      wallSeg(false, ix, iz - gap / 2, iz + gap / 2, 2.4, innerH, it);
    } else {
      const a = x0 + t / 2 + 0.02, b = x1 - t / 2 - 0.02;
      wallSeg(true, iz, a, ix - gap / 2, 0, innerH, it); wallSeg(true, iz, ix + gap / 2, b, 0, innerH, it);
      wallSeg(true, iz, ix - gap / 2, ix + gap / 2, 2.4, innerH, it);
    }
  }
  return true;
};
/* 候选位置是否落在已有建筑 / 大厅的地板范围内（避免在航站楼、站厅、厂房里面再套小房子） */
MapBuilder.prototype.onFloor = function (x, z) {
  for (const c of this.colliders) {
    if (c.shape === 'cyl' || c.top > 0.5) continue;
    if ((c.maxx - c.minx) * (c.maxz - c.minz) < 24) continue;
    if (x > c.minx && x < c.maxx && z > c.minz && z < c.maxz) return true;
  }
  return false;
};
/* 2D 四向探测：候选位置是否被已有墙体四面包围（保留作备用诊断） */
MapBuilder.prototype.enclosedAt = function (x, z, range) {
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (const dd of dirs) {
    let hit = false;
    for (const c of this.colliders) {
      if (c.top < 1.4 || (c.miny || 0) > 1.4) continue;
      const r = rayCollider({ x, y: 1.4, z }, { x: dd[0], y: 0, z: dd[1] }, c, range);
      if (r && r.t > 0.15 && r.t < range) { hit = true; break; }
    }
    if (!hit) return false;
  }
  return true;
};
const BLD_STYLE = {
  train: [0x6a737a, 0x454c53, 0x6e777e], desert: [0xc2a06a, 0x8f7346, 0xb39a72], snow: [0x9aa7b0, 0x6b7881, 0xa9b6bf],
  harbor: [0x6f7b83, 0x4b5560, 0x5e6970], jungle: [0x6d5a3c, 0x46341f, 0x7a6a4a], metro: [0x565e65, 0x363c42, 0x5b6369],
  factory: [0x7a6455, 0x4a4440, 0x5b564e], island: [0xe9dcc0, 0xb85c3a, 0xc9b892], night: [0x2f3640, 0x191e25, 0x3b424c],
  airport: [0x9fb2c2, 0x54626e, 0x8b969e], school: [0x9a6b55, 0x6f4a3a, 0x8a8072], quarry: [0x7d6a4e, 0x54452f, 0x8a7a5e],
  bunker: [0x555e63, 0x3a4146, 0x4f575c], vineyard: [0xb0a184, 0xa2502f, 0x8f8068], docks: [0x77828a, 0x4f5b66, 0x5d6770],
  ruins: [0xc9b48a, 0x9c845c, 0xb09a72], reactor: [0x8e9599, 0x5e6a72, 0x6c7378], ski: [0x7a5a3a, 0x8a4a3a, 0xcbb99a],
  casino: [0x3a2a44, 0x241b2e, 0x4a3a52], megacity: [0x3a4658, 0x232c3a, 0x424b57], canyon: [0xb5723f, 0x7a5636, 0x9a6a44],
  arcticport: [0x5d6a74, 0x3c4852, 0x4a5660], volcano: [0x596066, 0x353c43, 0x4a5158], fortress: [0x6a6f73, 0x43484d, 0x565c61],
  armorfield: [0x8b8f7e, 0x4a4f54, 0x5b6268],
  armorport: [0x7d8a92, 0x4d5860, 0x69757d], armorsnow: [0x9fb1bd, 0x6b7d89, 0xaebfca],
  armordunes: [0xb39a72, 0x8a7350, 0xc2aa82], armorruins: [0x7d7a78, 0x4c4947, 0x66625f],
  armorjungle: [0x6d5a3c, 0x46341f, 0x7a6a4a],
  oldtown: [0xc2b293, 0x8a4a3a, 0x9a927e],
  armorairbase: [0xb58e5e, 0x7a5e3c, 0xc4a676],
  campus: [0xc8b6a4, 0x8a4f42, 0xa89888],
  skyport: [0x8a98a4, 0x3f4a54, 0x6a7478],
  armorsolar: [0xa6a8a2, 0x4a5866, 0xb8b4a6],
  stormbridge: [0x8a98a4, 0x3f4a54, 0x6a7478], icecamp: [0xc6d6e0, 0x5e7482, 0xaebfca],
  armorvolcano: [0x5a4e48, 0x2e2624, 0x6a5a50], armorspace: [0xb2bcc2, 0x4e5b66, 0x8e9aa2],
  riverbend: [0xc9b693, 0x86483a, 0x8d887c],
  nuketown: [0xcab06a, 0x7a5544, 0x8a6b4a]
};
MapBuilder.prototype.addDistrict = function (baseId, S, opt) {
  opt = opt || {};
  const pal = BLD_STYLE[baseId] || [0x8a9096, 0x4a5058, 0x6e747a];
  const sizes = opt.sizes || (S >= 130 ? [[12.4, 9.2], [10.4, 8.2], [9.4, 7.6]] : S < 66 ? [[8.0, 6.2], [7.4, 5.8], [8.8, 6.8]] : [[10.4, 8.2], [9.2, 7.4], [11.4, 8.4]]);
  let want = opt.count != null ? opt.count : (S >= 130 ? 3 : (S >= 76 ? 4 : 3));
  const jit = [[0, 0], [2.2, 0], [-2.2, 0], [0, 2.2], [0, -2.2], [1.4, 0], [-1.4, 0], [0, 1.4], [0, -1.4], [2.2, 2.2], [-2.2, -2.2], [-2.2, 2.2], [2.2, -2.2]];
  const anchors = [];
  for (const sz of [-1, 1]) for (const sx of [-1, 1]) anchors.push([sx, 0.335, sz]);
  for (const sz of [-1, 1]) for (const sx of [-1, 1]) anchors.push([sx * 0.55, 0.375, sz]);
  anchors.push([-1, 0, 0], [1, 0, 0], [0, 0.41, 1], [0, 0.41, -1]);
  let placed = 0;
  const pads = this.vehPads || [];
  const avoid = this.buildAvoid || [];
  const sc = S * 0.36;
  for (const a of anchors) {
    if (placed >= want) break;
    let done = false;
    for (let si = 0; si < sizes.length && !done; si++) {
      const sz = sizes[(si + placed) % sizes.length], w = sz[0], d = sz[1];
      const ax = S * 0.295 - w / 2 - 1.0;
      if (ax < 4) continue;
      for (let ji = 0; ji < jit.length && !done; ji++) {
        const bx = (Math.abs(a[0]) <= 0.55 ? a[0] * ax : Math.sign(a[0]) * ax) + jit[ji][0];
        const bz = a[1] * S * (a[2] || 0) + jit[ji][1];
        // 避开左右两条出生走廊（A 在左列 / B 在右列，横向 ±6m、纵向按 8 个出生点分布）
        if (S < 150) {
          const rx0 = bx - w / 2 - 2.4, rx1 = bx + w / 2 + 2.4, rz0 = bz - d / 2 - 2.4, rz1 = bz + d / 2 + 2.4;
          const corA = rx0 < -sc + 6 && rx1 > -sc - 6 && rz0 < -sc * 0.7 + 17 && rz1 > -sc * 0.7 - 22;
          const corB = rx0 < sc + 6 && rx1 > sc - 6 && rz0 < sc * 0.7 + 17 && rz1 > sc * 0.7 - 22;
          if (corA || corB) continue;
        }
        let okPad = true;
        for (const p of pads) if (Math.hypot(p.x - bx, p.z - bz) < w / 2 + 9) { okPad = false; break; }
        if (!okPad) continue;
        let okAvoid = true;
        for (const r of avoid) if (bx + w / 2 > r[0] && bx - w / 2 < r[1] && bz + d / 2 > r[2] && bz - d / 2 < r[3]) { okAvoid = false; break; }
        if (!okAvoid) continue;
        if (!this.rectFree(bx, bz, w, d, 1.5)) continue;
        if (this.onFloor(bx, bz)) continue;
        const ns = placed % 2 === 0;
        const inner = (opt.inner !== false && w >= 10.2 && placed % 3 === 1) ? { axis: ns ? 'x' : 'z', dx: 0, dz: 0 } : null;
        this.addBuilding({ x: bx, z: bz, w, d, h: 4.6 + (placed % 3) * 0.45, color: pal[0], roof: pal[1], floor: pal[2], doors: ns ? { n: true, s: true } : { e: true, w: true }, inner });
        // 规范前院：门洞两侧各一段矮沙袋 + 一只补给箱（自动避让已有建筑，不挡门口通道）
        for (const sgn of [-1, 1]) {
          if (ns) this.trySandbag(bx + sgn * (w * 0.3), bz + (sgn > 0 ? 1 : -1) * (d / 2 + 1.9), 3.2, 1.15, false);
          else this.trySandbag(bx + (sgn > 0 ? 1 : -1) * (w / 2 + 1.9), bz + sgn * (d * 0.3), 3.2, 1.15, true);
        }
        if (ns) this.tryCrate(bx + (placed % 2 ? 1 : -1) * (w / 2 + 1.7), bz + (d / 2 + 1.5), 1.6, 1.6, pal[2]);
        else this.tryCrate(bx + (w / 2 + 1.5), bz + (placed % 2 ? 1 : -1) * (d / 2 + 1.7), 1.6, 1.6, pal[2]);
        placed++; done = true;
      }
    }
  }
  this._districtPlaced = (this._districtPlaced || 0) + placed;
  return placed;
};

/* 第 8 批：各主题地图的 D / E 据点候选坐标（占地图尺寸比例；经 freeSpot + 寻路自检迁移到可达开阔处） */
const DOM_EXTRA = {
  train: [[-0.30, 0.24], [0.30, 0.24]], desert: [[-0.32, 0.22], [0.32, 0.22]], snow: [[-0.30, 0.26], [0.30, 0.26]],
  harbor: [[-0.31, 0.18], [0.31, 0.18]], jungle: [[-0.30, 0.26], [0.30, 0.26]], metro: [[-0.26, 0.22], [0.26, 0.22]],
  factory: [[-0.31, 0.20], [0.31, 0.20]], island: [[-0.31, 0.26], [0.31, 0.26]], night: [[-0.28, 0.24], [0.28, 0.24]],
  airport: [[-0.32, 0.22], [0.32, 0.22]], school: [[-0.29, 0.22], [0.29, 0.22]], quarry: [[-0.32, 0.24], [0.32, 0.24]],
  bunker: [[-0.25, 0.24], [0.25, 0.24]], vineyard: [[-0.31, 0.24], [0.31, 0.24]], docks: [[-0.32, 0.20], [0.32, 0.20]],
  ruins: [[-0.30, 0.26], [0.30, 0.26]], reactor: [[-0.30, 0.22], [0.30, 0.22]], ski: [[-0.30, 0.26], [0.30, 0.26]],
  casino: [[-0.27, 0.22], [0.27, 0.22]], megacity: [[-0.30, 0.28], [0.30, 0.28]], canyon: [[-0.33, 0.24], [0.33, 0.24]],
  arcticport: [[-0.31, 0.22], [0.31, 0.22]], volcano: [[-0.31, 0.24], [0.31, 0.24]], fortress: [[-0.30, 0.26], [0.30, 0.26]],
  armorfield: [[-0.34, 0.28], [0.34, 0.28]],
  armorport: [[-0.33, 0.27], [0.33, 0.27]], armorsnow: [[-0.34, 0.26], [0.34, 0.26]],
  armordunes: [[-0.32, 0.28], [0.32, 0.28]], armorruins: [[-0.30, 0.29], [0.30, 0.29]],
  armorjungle: [[-0.33, 0.26], [0.33, 0.26]],
  oldtown: [[-0.30, 0.24], [0.30, 0.24]],
  armorairbase: [[-0.31, 0.25], [0.31, 0.25]],
  campus: [[-0.30, 0.24], [0.30, 0.24]],
  skyport: [[-0.30, 0.24], [0.30, 0.24]],
  armorsolar: [[-0.31, 0.25], [0.31, 0.25]],
  skycarrier: [[-0.27, 0.30], [0.27, 0.30]], amusepark: [[-0.27, 0.28], [0.27, 0.28]],
  stormbridge: [[-0.38, 0.28], [0.38, -0.34]], icecamp: [[-0.27, 0.02], [0.25, -0.29]],
  armorvolcano: [[-0.30, 0.26], [0.30, 0.26]], armorspace: [[-0.30, 0.25], [0.30, 0.25]],
  riverbend: [[-0.30, 0.28], [0.30, 0.28]],
  nuketown: [[-0.30, 0.24], [0.30, 0.24]]
};
G.DOM_EXTRA = DOM_EXTRA;
function _buildMapInner(mapId, big, opt) {
  const _perfT0 = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
  opt = opt || {};
  // big = true：大战场专属超宽版（全图 1.45 倍，布局按 S 等比放大，寻路网格自适应重建）
  const baseMeta = MMAPD[mapId] || MAPS[0];
  let meta = baseMeta;
  if (big) {
    const bs = Math.round(baseMeta.size * 1.45);
    meta = Object.assign({}, baseMeta, { size: bs, big: true, sub: bs + ' × ' + bs + ' 米 · 大战场超宽图（+45%）', desc: (baseMeta.desc || '') + ' 大战场加宽版：全图 1.45 倍、八人三阵营会战更开阔。' });
  }
  const B = new MapBuilder(meta);
  const S = meta.size;
  const ZR = meta.zoneR || Math.max(8, +(S * 0.1).toFixed(1)), SR = Math.max(5, +(S * 0.0625).toFixed(1)), HR = Math.max(7.2, +(S * 0.09).toFixed(1));
  const g = B.group;
  // 地面（第 13 批：16×16 像素格贴图 + NearestFilter 硬边，1 像素 ≈ 0.25m）
  const gTex = pixelGround(meta.gnd, meta.kind);
  const gRep = Math.max(2, Math.round((S + 8) / 4));
  gTex.repeat.set(gRep, gRep);
  const gMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: gTex, roughness: 0.94, metalness: 0.02 });   // 第 115 批：轻量 PBR 地面
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(S + 8, S + 8), gMat);
  ground.rotation.x = -Math.PI / 2;
  g.add(ground);
  // 像素风天空穹顶（64×32 像素画：色带 + 方块云 + 白天太阳 + 主题剪影；夜景星点由 3D 星空承担）
  const skyTex = pixelSky(meta);
  const skyMat = new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false, depthWrite: false });
  // 第 72 批：天穹 UV 由球面等距投影改为「柱面水平色带」投影——v 与顶点高度成线性关系。
  // 原球面 UV 在上下极点把整行贴图压缩到一点，抬头看天顶时色带 / 云层 / 亮色像素全部被拉成放射状长条；
  // 改后色带与云层沿水平环带自然分布，天顶只保留均匀的顶部底色，彻底消除抬头时的白色拉丝与闪烁。
  const skyGeo = new THREE.SphereGeometry(S * 0.9 + 70, 20, 12);
  {
    const sr = S * 0.9 + 70, sp = skyGeo.attributes.position, su = skyGeo.attributes.uv;
    for (let i = 0; i < sp.count; i++) {
      const vy = Math.max(0, Math.min(1, 0.5 + 0.5 * (sp.getY(i) / sr)));
      su.setY(i, vy);
    }
    su.needsUpdate = true;
    skyGeo.computeBoundingSphere();
  }
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  skyDome.name = 'skyDome';
  skyDome.renderOrder = -5; skyDome.position.y = -6; skyDome.frustumCulled = false;
  g.add(skyDome);
  // 第 83 批：2D 云片（billboard）—— 夜景不建，晴天/阴天按画质 4~12 片
  const clouds = skyClouds2D(meta, S);
  if (clouds) g.add(clouds);
  // 边界
  const H = 9, T = 2.0;
  // 第 75 批：外围围墙原来是 0x3b4147 的深色混凝土，在大地图（大战场 / 装甲 200×200）上离得远，
  // 整条墙在地平线糊成一条纯黑「虚空带」，看着像没渲染出来。改成随天色提亮的浅色围墙 + 一点环境自发光，
  // 远处读成「雾里的混凝土外墙」，与地面 / 天空自然过渡。
  const perimCol = meta.kind === 'snow' || meta.kind === 'ski' ? 0x94a6b5
    : meta.kind === 'night' || meta.kind === 'metro' ? 0x6e7a90
      : mixColor(meta.fog, 0xc9d2d9, 0.62);
  const perimWalls = [
    B.addWallX(-S / 2, S / 2, -S / 2, H, T, perimCol),
    B.addWallX(-S / 2, S / 2, S / 2, H, T, perimCol),
    // 第 193 批：东西围墙在南北墙之间收口，消除四角 1×1×9 共面重叠导致的边缘闪烁
    B.addWallZ(-S / 2 + T / 2, S / 2 - T / 2, -S / 2, H, T, perimCol),
    B.addWallZ(-S / 2 + T / 2, S / 2 - T / 2, S / 2, H, T, perimCol)
  ];
  {
    const pm = pixelBox(4, 4, 4, perimCol, 'wall').material;
    if (pm && pm.isMaterial) {
      pm.emissive = new THREE.Color(perimCol).multiplyScalar(0.34);
      pm.emissiveIntensity = 1;
      pm.fog = true;
      perimWalls.forEach(m => { if (m) m.material = pm; });
    }
  }
  // 主题
  const theme = {
    train: layTrain, desert: layDesert, snow: laySnow, harbor: layHarbor, jungle: layJungle, metro: layMetro,
    factory: layFactory, island: layIsland, night: layNight,
    airport: layAirport, school: laySchool, quarry: layQuarry, bunker: layBunker, vineyard: layVineyard,
    docks: layDocks, ruins: layRuins, reactor: layReactor, ski: laySki, casino: layCasino,
    megacity: layMegacity, canyon: layCanyon, arcticport: layArcticport, volcano: layVolcano, fortress: layFortress,
    armorfield: layArmorfield, armorport: layArmorport, armorsnow: layArmorsnow,
    armordunes: layArmordunes, armorruins: layArmorruins, armorjungle: layArmorjungle,
    oldtown: layOldtown, armorairbase: layArmorairbase, campus: layCampus, skyport: laySkyport, armorsolar: layArmorsolar,
    hospital: layHospital, museum: layMuseum, railway: layRailway, shipyard: layShipyard, farmland: layFarmland,
    resort: layResort, stadium: layStadium, armorvalley: layArmorvalley, armornaval: layArmornaval,
    skycarrier: laySkycarrier, amusepark: layAmusepark, stormbridge: layStormbridge, icecamp: layIcecamp,
    armorvolcano: layArmorvolcano, armorspace: layArmorspace, riverbend: layRiverbend,
    nuketown: layNuketown
  }[meta.id] || layTrain;
  theme(B, S, B.rng);
  // 第 159 批：多地形地图（山坡 / 河床 / 水面 / 桥台）—— 真实地形高度写入 colliders 供射线 / 视线 / 子弹遮挡；原平面地面下沉作兜底
  if (B.terrainY) {
    B.colliders.terrainY = B.terrainY;
    ground.position.y = -2.6;
  }
  // 第 22 批：主题建筑之后，按固定网格补建带门 / 窗 / 屋顶的正规建筑与前院（自动避开已有建筑、出生走廊、停机坪）
  // 第 141 批：天空母舰 / 星环游乐园为主题专用布局，不再叠加通用网格建筑
  // 第 176 批：4 张按基准尺寸整体放大的大战场图（resort/stadium/stormbridge/icecamp）不再叠未缩放的通用街区建筑，避免楼层与缩放后的沙滩/雪面错位闪烁
  const scaledBig = big && (meta.id === 'resort' || meta.id === 'stadium' || meta.id === 'stormbridge' || meta.id === 'icecamp');
  const districtPlaced = (opt.noDistrict || meta.noDistrict || meta.id === 'skycarrier' || meta.id === 'amusepark' || scaledBig) ? 0 : B.addDistrict(meta.id, S);
  // 第 13 批：统一像素材质（布局中的纯色装饰方块 → 像素贴图方块）
  const pixelized = pixelizeGroup(g);
  // 第 19 批：静态地图网格按材质 + 空间分块合批（可破坏物 destId 保留独立），大幅降低 draw call，同时保留视锥裁剪
  const _mapMerge = { merged: 0, into: 0 };
  // 第 72 批：天穹不参与静态合批（保留其 renderOrder=-5 / depthWrite=false / 独立穹顶网格，避免与场景静态块混排后失去层级控制）
  const mergedStatic = mergeStaticMeshes(g, { skip: o => o === skyDome || o.isSprite || !!(o.userData && (o.userData.destId != null || o.userData.cloud || o.userData.noMerge)), chunk: Math.max(36, S / 3), stats: _mapMerge });
  // 灯光
  const hemi = new THREE.HemisphereLight(meta.sky, meta.gnd, 1.05);
  g.add(hemi);
  const litMap = { metro: [0.55, 0.55], night: [0.56, 0.62], factory: [0.86, 0.36], island: [0.92, 0.3], snow: [0.78, 0.24] };
  const lit = litMap[meta.kind] || [1.0, 0.32];
  const dir = new THREE.DirectionalLight((meta.kind === 'island' || meta.id === 'nuketown') ? 0xffd7a8 : 0xffffff, meta.id === 'nuketown' ? 0.95 : lit[0]);
  dir.position.set(S * 0.5, S * 0.9, S * 0.25);
  g.add(dir);
  const amb = new THREE.AmbientLight(meta.kind === 'night' ? 0x8f9cff : 0xffffff, lit[1]);
  g.add(amb);
  // 第 27 批：余烬都会·装甲废墟 是 200×200 夜晚大战场，原夜景亮度在手机屏幕上过暗（几乎看不清建筑/载具），单独提亮三路灯光
  if (meta.id === 'armorruins') { hemi.intensity = 1.55; dir.intensity = 0.95; amb.intensity = 0.92; }

  // 轮换出生点
  const spawnsA = [], spawnsB = [], spawnsC = [];
  if (meta.armor) {
    // 第 15/26 批：200×200 装甲大战场（全部 6 张装甲图）—— 三阵营各 12 个出生点（对应参战人数 10 人/阵营，人数结合地图规模）
    for (let i = 0; i < 12; i++) {
      const off = (i - 5.5) * 4.8;
      spawnsA.push(freeSpot(B, -S * 0.40 + rnd(-4, 4), off + rnd(-1.5, 1.5)));
      spawnsB.push(freeSpot(B, S * 0.40 + rnd(-4, 4), -off + rnd(-1.5, 1.5)));
      spawnsC.push(freeSpot(B, -off + rnd(-1.5, 1.5), S * 0.40 + rnd(-4, 4)));
    }
  } else {
    const sc = S * 0.36;
    for (let i = 0; i < 8; i++) {
      spawnsA.push(freeSpot(B, -sc + rnd(-6, 6), -sc * 0.7 + (i - 4) * 5));
      spawnsB.push(freeSpot(B, sc + rnd(-6, 6), sc * 0.7 + (i - 4) * 5));
    }
  }
  // 据点 / 炸弹点（第 8 批：每张地图 5 处据点 A–E，D/E 点位按地图主题单独布点）
  const zones = [];
  const extraDom = DOM_EXTRA[meta.id] || [[-0.30, 0.24], [0.30, 0.24]];
  const domPos = [[-S * 0.28, -S * 0.22], [0, S * 0.06], [S * 0.28, -S * 0.22], [S * extraDom[0][0], S * extraDom[0][1]], [S * extraDom[1][0], S * extraDom[1][1]]];
  domPos.forEach((p, i) => {
    const f = freeSpot(B, p[0], p[1], 3);
    zones.push({ x: f.x, z: f.z, r: ZR, name: ['A', 'B', 'C', 'D', 'E'][i], owner: 0, prog: [0, 0], mesh: null });
  });
  const sites = [
    { name: 'A', x: freeSpot(B, -S * 0.26, S * 0.2, 3).x, z: freeSpot(B, -S * 0.26, S * 0.2, 3).z, r: SR },
    { name: 'B', x: freeSpot(B, S * 0.26, -S * 0.2, 3).x, z: freeSpot(B, S * 0.26, -S * 0.2, 3).z, r: SR }
  ];

  // 热点争夺：5 个轮转点位（复用 3 个据点位 + 2 个侧翼点位）
  const hpExtra = [freeSpot(B, S * 0.3, S * 0.24, 3.5), freeSpot(B, -S * 0.3, S * 0.24, 3.5)];
  const hpSpots = [
    { x: zones[0].x, z: zones[0].z, r: HR, name: 'A 点' },
    { x: zones[1].x, z: zones[1].z, r: HR, name: 'B 点' },
    { x: hpExtra[0].x, z: hpExtra[0].z, r: HR, name: 'C 点' },
    { x: zones[2].x, z: zones[2].z, r: HR, name: 'D 点' },
    { x: hpExtra[1].x, z: hpExtra[1].z, r: HR, name: 'E 点' }
  ];

  const nav = makeNav(B.colliders, S, S >= 150 ? 1.6 : CELL);   // 第 15 批：200×200 大图用 1.6m 网格，A* 更省
  // 点位自检：被墙体 / 沙袋封死、寻路走不到的点（例如训练场 B 点原本被沙袋封在训练楼里）自动迁移到附近开阔可达处
  try {
    const seenA = nav.reachFrom(spawnsA[0].x, spawnsA[0].z);
    const seenB = nav.reachFrom(spawnsB[0].x, spawnsB[0].z);
    const cntOf = arr => { let n = 0; for (let k = 0; k < arr.length; k++) n += arr[k]; return n; };
    // 取面积更大的连通域作为“主战区”，所有点位都必须在主战区内可走到
    const main = cntOf(seenA) >= cntOf(seenB) ? seenA : seenB;
    // 出生点：若落在集装箱缝隙等封闭死角，就近挪到主战区内的开阔格
    const fixSpawn = sp => nav.relocate(sp, main, 2.6, { ratio: 0.5, min: 4, inner: 0.9, maxR: 12 });
    spawnsA.forEach(fixSpawn); spawnsB.forEach(fixSpawn); spawnsC.forEach(fixSpawn);
    for (let zi = 0; zi < zones.length; zi++) {
      const avoids = zones.filter((_, j) => j !== zi);
      nav.relocate(zones[zi], main, ZR, { ratio: 0.4, avoid: avoids, minSep: 10 });
    }
    hpSpots[0].x = zones[0].x; hpSpots[0].z = zones[0].z;
    hpSpots[1].x = zones[1].x; hpSpots[1].z = zones[1].z;
    hpSpots[3].x = zones[2].x; hpSpots[3].z = zones[2].z;
    nav.relocate(hpSpots[2], main, HR, { ratio: 0.42, min: 16, avoid: zones, minSep: ZR + 2 });
    nav.relocate(hpSpots[4], main, HR, { ratio: 0.42, min: 16, avoid: zones, minSep: ZR + 2 });
    sites.forEach(st => nav.relocate(st, main, st.r, { ratio: 0.36, min: 8, inner: 0.85 }));
  } catch (e) { /* 自检失败不影响地图构建 */ }
  // 第 194 批：核弹小镇对调双方出生点 —— 我方（team 0 / spawns.a）换到左路，对方（team 1 / spawns.b）换到右路；
  // 只互换出生点位置数组，出生/复活的朝向仍由 dirToYaw(-x,-z) 指向地图中心前方，不反向。
  if (meta.id === 'nuketown') {
    const _nkOldA = spawnsA.slice(), _nkOldB = spawnsB.slice();
    spawnsA.length = 0; spawnsB.length = 0;
    _nkOldB.forEach(p => spawnsA.push(p));
    _nkOldA.forEach(p => spawnsB.push(p));
  }
  // 第 15 批：可破坏物像素化后重新收集 mesh（pixelizeGroup 会替换几何体，但保留 userData.destId）
  const destructibles = B.destructibles || [];
  if (destructibles.length) {
    const byId = {}; destructibles.forEach(d => { d.meshes = []; byId[d.id] = d; });
    g.traverse(o => { if (o.isMesh && o.userData && o.userData.destId != null && byId[o.userData.destId]) byId[o.userData.destId].meshes.push(o); });
  }
  const map = {
    id: meta.id + (big ? '#war' : ''), baseId: meta.id, big: !!big, meta, size: S, group: g, colliders: B.colliders, allColliders: B.colliders,
    spawns: { a: spawnsA, b: spawnsB, c: spawnsC }, zones, sites, nav, hpSpots,
    destructibles, vehPads: B.vehPads || [], ladders: B.ladders || [], platforms: B.platforms || [],
    terrainY: B.terrainY || null, terrainInfo: B.terrainInfo || null, waterY: B.waterY != null ? B.waterY : null, waterMat: B.waterMat || null,
    mergedStatic, mergeInfo: _mapMerge, districtPlaced,
    hemi, dir, ground, gTex, gMat, skyDome, skyTex, skyMat, clouds, pixelized,
    rocketLaunch: B.rocketLaunch || null
  };
  // 第 156 批：给多层地图（航母甲板 / 天桥 / 平台）建立分层导航与梯子门户，供人机与自动寻路上下层
  try { if (nav.buildLayers) nav.buildLayers(map.platforms, map.ladders, map.colliders); } catch (e) { }
  g.visible = false;
  try { if (G.anisoDeep) G.anisoDeep(g); } catch (e) { }
  if (G.Perf && G.Perf.mark) { try { G.Perf.mark('mapBuild:' + map.id, +(((typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now()) - _perfT0).toFixed(1)); } catch (e) { } }
  return map;
}
/* ============ 第 192 批：核弹小镇（72×72 黄昏环形死胡同 + 黄/绿双层小楼 + 中央巴士/车辆 + 后院木栅栏） ============ */
function layNuketown(B, S, R) {
  const asph = 0x464749, asphD = 0x3a3b3d, curbC = 0xb6ae9f, conc = 0xa69d8e, concD = 0x8a8377;
  const iron = 0x3a3d42, wood = 0x8a6a44, woodD = 0x5f4530, lineW = 0xd9d2bd, lineY = 0xd0aa45;
  const glassD = 0x26343e;

  // ---- 基准地面：前后院草坪 / 侧院干土（低高度纯装饰，不参与碰撞）----
  B.addBox(0, -25.0, 33, 18.6, 0.03, 0x6d7848, { kind: 'floor', noCollide: true });
  B.addBox(0, 25.0, 33, 18.6, 0.03, 0x677345, { kind: 'floor', noCollide: true });
  B.addBox(-27, -2, 12, 22, 0.02, 0x9e8d62, { kind: 'floor', noCollide: true });
  B.addBox(27, 2, 12, 22, 0.02, 0x9e8d62, { kind: 'floor', noCollide: true });

  // ---- 中央环形沥青场地 + 东西出入道路 ----
  B.addBox(0, 0, 31, 23.6, 0.08, asph, { kind: 'floor', noCollide: true });
  // 第 193 批：东西道路改为中心 ±25 / 宽 18（与路缘相接不共面，消除侧边闪烁）
  B.addBox(-25.0, 0, 18.5, 6.4, 0.08, asph, { kind: 'floor', noCollide: true });
  B.addBox(25.0, 0, 18.5, 6.4, 0.08, asph, { kind: 'floor', noCollide: true });
  // 宽人行道（南北两侧 top .12）+ 东西路缘（top .12），互不重叠避免闪烁
  B.addBox(0, -12.5, 31, 1.4, 0.12, conc, { kind: 'floor', noCollide: true });
  B.addBox(0, 12.5, 31, 1.4, 0.12, conc, { kind: 'floor', noCollide: true });
  B.addBox(-15.75, 0, 0.5, 23.6, 0.12, curbC, { kind: 'floor', noCollide: true });
  B.addBox(15.75, 0, 0.5, 23.6, 0.12, curbC, { kind: 'floor', noCollide: true });
  B.addBox(-25, -3.45, 18, 0.5, 0.12, curbC, { kind: 'floor', noCollide: true });
  B.addBox(-25, 3.45, 18, 0.5, 0.12, curbC, { kind: 'floor', noCollide: true });
  B.addBox(25, -3.45, 18, 0.5, 0.12, curbC, { kind: 'floor', noCollide: true });
  B.addBox(25, 3.45, 18, 0.5, 0.12, curbC, { kind: 'floor', noCollide: true });
  // 中央水泥安全岛（top .16，高过沥青 .08 留 8cm 防闪）
  B.addBox(0, 0, 16.8, 6.2, 0.16, conc, { kind: 'floor', noCollide: true });
  // 路缘白线 + 东西道路黄色虚线（top .10，比沥青 .08 高 2cm）
  B.addBox(0, -11.3, 27.2, 0.14, 0.02, lineW, { kind: 'stripe', noCollide: true, y: 0.08 });
  B.addBox(0, 11.3, 27.2, 0.14, 0.02, lineW, { kind: 'stripe', noCollide: true, y: 0.08 });
  for (const sx of [-1, 1]) for (let k = 0; k < 5; k++) {
    B.addBox(sx * (18.2 + k * 3.5), 0, 1.9, 0.18, 0.02, lineY, { kind: 'stripe', noCollide: true, y: 0.08 });
  }
  // 两条车道入口斑马线（白色短条，top .10）
  for (const sx of [-1, 1]) for (let k = 0; k < 5; k++) {
    B.addBox(sx * 17.4, -2.4 + k * 1.2, 1.6, 0.52, 0.02, lineW, { kind: 'stripe', noCollide: true, y: 0.08 });
  }

  // ---- 工具：可旋转车轮（noCollide 装饰，几何体与车身合并）----
  function wheel(x, y, z, r, w, alongZ) {
    const rot = alongZ ? Math.PI / 2 : 0;   // alongZ=true：轮轴沿 Z（车头沿 X 的巴士）；false：轮轴沿 X（车头沿 Z 的轿车/货车）
    const m = new THREE.Mesh(UNIT_CYL, mat(0x1b1d21));
    m.scale.set(r * 2, w, r * 2); if (alongZ) m.rotation.x = Math.PI / 2; else m.rotation.z = Math.PI / 2;
    m.position.set(x, y, z); B.group.add(m);
    const h = new THREE.Mesh(UNIT_CYL, mat(0x878c91));
    h.scale.set(r * 1.08, w + 0.04, r * 1.08); if (alongZ) h.rotation.x = Math.PI / 2; else h.rotation.z = Math.PI / 2;
    h.position.set(x, y, z); B.group.add(h);
  }

  // ---- 中央标志物：横在环岛上的废弃巴士（横跨东西向，挡在南北两楼之间）----
  (function bus(cx, cz) {
    const bC = 0xb8a35c, bD = 0x8d7a43, strC = 0x4c6a6a;
    B.addBox(cx, cz, 10.6, 2.65, 2.32, bC, { y: 0.48, kind: 'container' });
    B.addBox(cx, cz, 10.1, 2.72, 0.26, bD, { y: 2.8, noCollide: true });
    B.addBox(cx + 0.4, cz, 3.8, 1.8, 0.26, 0x8a9298, { y: 3.06, noCollide: true });
    for (const sz of [-1, 1]) {
      B.addBox(cx, cz + sz * 1.35, 8.8, 0.06, 0.62, glassD, { y: 1.72, noCollide: true });
      B.addBox(cx, cz + sz * 1.35, 10.3, 0.06, 0.20, strC, { y: 1.16, noCollide: true });
      for (let i = -3; i <= 3; i++) B.addBox(cx + i * 1.24, cz + sz * 1.36, 0.14, 0.09, 0.66, bC, { y: 1.70, noCollide: true });
      for (const wx of [-3.45, 3.35]) wheel(cx + wx, 0.65, cz + sz * 1.23, 0.5, 0.34, true);
    }
    B.addBox(cx + 5.34, cz, 0.06, 2.0, 0.70, glassD, { y: 1.62, noCollide: true });
    B.addBox(cx - 5.34, cz, 0.06, 2.05, 0.58, glassD, { y: 1.76, noCollide: true });
    B.addBox(cx + 5.42, cz, 0.18, 2.5, 0.26, 0x555a60, { y: 0.42, noCollide: true });
    B.addBox(cx + 5.40, cz - 0.85, 0.10, 0.38, 0.18, 0xf2dc9a, { y: 0.84, noCollide: true });
    B.addBox(cx + 5.40, cz + 0.85, 0.10, 0.38, 0.18, 0xf2dc9a, { y: 0.84, noCollide: true });
    B.addBox(cx + 5.37, cz, 0.07, 1.65, 0.26, 0x2a2d30, { y: 2.42, noCollide: true });
    B.addBox(cx - 0.6, cz + 1.34, 3.4, 0.05, 0.34, 0x8a6a44, { y: 0.58, noCollide: true });
    B.addBox(cx - 0.6, cz - 1.34, 3.4, 0.05, 0.34, 0x8a6a44, { y: 0.58, noCollide: true });
  })(0, 0);

  // ---- 轿车（车头沿 Z）----
  function sedan(cx, cz, col, roofCol) {
    B.addBox(cx, cz, 1.92, 4.45, 0.62, col, { y: 0.38, kind: 'container' });
    B.addBox(cx, cz - 0.15, 1.68, 2.35, 0.58, col, { y: 1.0, kind: 'panel' });
    B.addBox(cx, cz - 0.15, 1.72, 2.05, 0.06, roofCol, { y: 1.56, noCollide: true });
    for (const sx of [-1, 1]) {
      B.addBox(cx + sx * 0.85, cz - 0.15, 0.06, 1.8, 0.36, glassD, { y: 1.12, noCollide: true });
      for (const wz of [-1.38, 1.38]) wheel(cx + sx * 0.92, 0.42, cz + wz, 0.36, 0.24, false);
    }
    B.addBox(cx, cz + 1.03, 1.48, 0.06, 0.34, glassD, { y: 1.15, noCollide: true });
    B.addBox(cx, cz - 1.33, 1.48, 0.06, 0.34, glassD, { y: 1.15, noCollide: true });
    B.addBox(cx, cz + 2.24, 1.88, 0.14, 0.16, 0x555a60, { y: 0.42, noCollide: true });
    B.addBox(cx, cz - 2.24, 1.88, 0.14, 0.16, 0x555a60, { y: 0.42, noCollide: true });
    for (const sx of [-0.65, 0.65]) B.addBox(cx + sx, cz + 2.23, 0.30, 0.07, 0.15, 0xe8d9a0, { y: 0.72, noCollide: true });
    // 车门缝 / 锈斑
    B.addBox(cx + 0.96, cz + 0.25, 0.04, 1.55, 0.05, 0x6a4a32, { y: 0.82, noCollide: true });
    B.addBox(cx - 0.53, cz + 2.25, 0.34, 0.05, 0.20, 0x7a4f35, { y: 0.55, noCollide: true });
  }
  sedan(-11.9, -6.3, 0x4f6b7a, 0x3f5866);
  sedan(11.9, 6.3, 0x9a4a40, 0x7a3830);

  // ---- 皮卡（车头沿 +Z，后斗敞开）----
  function pickup(cx, cz, col) {
    B.addBox(cx, cz, 2.0, 4.9, 0.58, col, { y: 0.42, kind: 'container' });
    B.addBox(cx, cz + 0.55, 1.86, 1.95, 0.78, col, { y: 1.0, kind: 'panel' });
    B.addBox(cx, cz + 0.55, 1.9, 1.72, 0.06, 0x3a4a52, { y: 1.78, noCollide: true });
    B.addBox(cx, cz - 2.32, 1.92, 0.12, 0.62, col, { y: 1.0, kind: 'panel' });
    for (const sx of [-1, 1]) {
      B.addBox(cx + sx * 0.92, cz - 1.05, 0.09, 2.2, 0.33, col, { y: 1.03, noCollide: true });
      B.addBox(cx + sx * 0.94, cz + 0.55, 0.06, 1.6, 0.36, glassD, { y: 1.16, noCollide: true });
      for (const wz of [-1.52, 1.58]) wheel(cx + sx * 0.98, 0.45, cz + wz, 0.42, 0.28, false);
    }
    B.addBox(cx, cz + 1.54, 1.62, 0.06, 0.38, glassD, { y: 1.14, noCollide: true });
    B.addBox(cx, cz + 2.46, 1.98, 0.14, 0.2, 0x50555a, { y: 0.46, noCollide: true });
    for (const sx of [-0.68, 0.68]) B.addBox(cx + sx, cz + 2.45, 0.32, 0.07, 0.16, 0xe8d9a0, { y: 0.78, noCollide: true });
    B.addBox(cx - 0.28, cz - 1.15, 1.2, 1.25, 0.55, 0x6a5a42, { y: 1.02, noCollide: true });
    B.addBox(cx + 0.63, cz - 1.25, 0.6, 0.9, 0.5, 0x5a5f66, { y: 1.02, noCollide: true });
  }
  pickup(-12.3, 6.7, 0x5f7480);

  // ---- 厢式货车（车头沿 +Z）----
  function boxTruck(cx, cz, cabCol, boxCol) {
    B.addBox(cx, cz - 0.9, 2.24, 3.45, 2.25, boxCol, { y: 0.55, kind: 'container' });
    B.addBox(cx, cz + 1.95, 2.08, 1.62, 1.36, cabCol, { y: 0.55, kind: 'container' });
    B.addBox(cx, cz + 1.95, 2.12, 1.35, 0.06, 0x5a6a70, { y: 1.91, noCollide: true });
    B.addBox(cx, cz, 2.28, 3.3, 0.24, 0x8a5a42, { y: 1.12, noCollide: true });
    B.addBox(cx, cz - 2.63, 2.1, 0.06, 1.82, 0x7a7468, { y: 0.74, noCollide: true });
    B.addBox(cx, cz - 2.705, 0.08, 0.09, 1.82, 0x4a4338, { y: 0.74, noCollide: true });
    for (const sx of [-1, 1]) {
      B.addBox(cx + sx * 1.02, cz + 1.95, 0.06, 1.15, 0.46, glassD, { y: 1.20, noCollide: true });
      for (const wz of [-1.95, 1.65]) wheel(cx + sx * 1.08, 0.48, cz + wz, 0.46, 0.3, false);
    }
    B.addBox(cx, cz + 2.77, 1.86, 0.06, 0.48, glassD, { y: 1.18, noCollide: true });
    B.addBox(cx, cz + 2.8, 2.14, 0.15, 0.22, 0x50555a, { y: 0.44, noCollide: true });
    for (const sx of [-0.72, 0.72]) B.addBox(cx + sx, cz + 2.79, 0.34, 0.07, 0.16, 0xe8d9a0, { y: 0.80, noCollide: true });
    B.addBox(cx - 0.5, cz + 1.08, 0.5, 0.9, 0.28, 0x4a4a4a, { y: 1.68, noCollide: true });
  }
  boxTruck(12.3, -6.7, 0xb8a98a, 0xcfc4a8);

  // ---- 双层小楼（底层可进 + 上层平台/阳台 + 外侧铁梯可达）----
  const floorY = 3.76, upTop = 6.38;
  function house(hx, hz, frontDir, wallCol, trimCol, roofCol, shutCol, accentCol) {
    const w = 15.2, d = 8.8, h = 3.42;
    const zFront = hz + frontDir * d / 2, zBack = hz - frontDir * d / 2;
    const x0 = hx - w / 2, x1 = hx + w / 2;
    // 底层：门洞 + 窗 + 内隔墙（前厅 / 后厨）
    B.addBuilding({ x: hx, z: hz, w, d, h, color: wallCol, roof: roofCol, floor: 0x8a6b4a, doors: { n: true, s: true }, inner: { axis: 'x', dx: 0, dz: 0 }, winW: 2.0, doorW: 2.6 });
    // 二楼楼板装饰（木地板 + 前挑阳台，top = floorY）
    B.addBox(hx, hz, w - 1.0, d - 0.9, 0.04, 0x9a7a52, { kind: 'floor', noCollide: true, y: floorY - 0.04 });
    B.addBox(hx, zFront + frontDir * 0.95, 15.0, 1.9, 0.18, 0x8a6a48, { kind: 'floor', noCollide: true, y: floorY - 0.18 });
    // 上层可行走平台（整层室内 + 前阳台一条完整矩形，供分层导航）
    const pz0 = Math.min(zBack - frontDir * 0.25, zFront + frontDir * 1.9);
    const pz1 = Math.max(zBack - frontDir * 0.25, zFront + frontDir * 1.9);
    B.platforms.push({ minx: hx - 7.45, maxx: hx + 7.45, minz: pz0, maxz: pz1, y: floorY });
    // 阳台支撑柱
    for (const sx of [-1, 1]) B.addCyl(hx + sx * 7.0, zFront + frontDir * 1.55, 0.13, floorY - 0.18, woodD, { kind: 'pillar' });

    // 上层墙体（带门窗洞，碰撞 miny=floorY）
    const t = 0.5, bh = upTop - floorY;
    const seg = (horiz, fixed, a, b, yb, yt) => {
      if (b - a < 0.12 || yt - yb < 0.05) return;
      if (horiz) B.addBox((a + b) / 2, fixed, b - a, t, yt - yb, wallCol, { y: floorY + yb, kind: 'wall' });
      else B.addBox(fixed, (a + b) / 2, t, b - a, yt - yb, wallCol, { y: floorY + yb, kind: 'wall' });
    };
    const upWall = (horiz, fixed, a, b, ops) => {
      ops.sort((p, q) => p.c - q.c); let cur = a;
      for (const o of ops) {
        const oa = Math.max(a + 0.28, o.c - o.hw), ob = Math.min(b - 0.28, o.c + o.hw);
        if (oa > cur + 0.04) seg(horiz, fixed, cur, oa, 0, bh);
        if (o.y0 > 0.05) seg(horiz, fixed, oa, ob, 0, o.y0);
        if (o.y1 < bh - 0.05) seg(horiz, fixed, oa, ob, o.y1, bh);
        cur = ob;
      }
      if (b - cur > 0.04) seg(horiz, fixed, cur, b, 0, bh);
    };
    const frontOps = [{ c: hx, hw: 1.05, y0: 0, y1: 2.25 }, { c: hx - 4.8, hw: 1.05, y0: 0.95, y1: 2.0 }, { c: hx + 4.8, hw: 1.05, y0: 0.95, y1: 2.0 }];
    const backOps = [{ c: hx - 3.5, hw: 1.05, y0: 0.95, y1: 2.0 }, { c: hx + 3.5, hw: 1.05, y0: 0.95, y1: 2.0 }];
    const sideOps = [{ c: hz, hw: 1.2, y0: 0.95, y1: 2.0 }];
    // 前后墙（通长，含转角）；东西墙接在南北墙内侧
    upWall(true, zFront, x0, x1, frontOps); upWall(true, zBack, x0, x1, backOps);
    const zs0 = Math.min(zFront, zBack) + t / 2, zs1 = Math.max(zFront, zBack) - t / 2;
    upWall(false, x0, zs0, zs1, sideOps);
    upWall(false, x1, zs0, zs1, sideOps);
    // 窗台/百叶装饰（贴墙外侧，不碰撞）
    const trimWin = (horiz, fixed, c, hw, out) => {
      if (horiz) {
        B.addBox(c, fixed + out * 0.28, hw * 2 + 0.36, 0.15, 0.12, trimCol, { y: floorY + 0.86, kind: 'panel', noCollide: true });
        for (const sx of [-1, 1]) B.addBox(c + sx * (hw + 0.19), fixed + out * 0.27, 0.34, 0.09, 1.08, shutCol, { y: floorY + 0.92, kind: 'panel', noCollide: true });
      } else {
        B.addBox(fixed + out * 0.28, c, 0.15, hw * 2 + 0.36, 0.12, trimCol, { y: floorY + 0.86, kind: 'panel', noCollide: true });
        for (const sz of [-1, 1]) B.addBox(fixed + out * 0.27, c + sz * (hw + 0.19), 0.09, 0.34, 1.08, shutCol, { y: floorY + 0.92, kind: 'panel', noCollide: true });
      }
    };
    trimWin(true, zFront, hx - 4.8, 1.05, frontDir);
    trimWin(true, zFront, hx + 4.8, 1.05, frontDir);
    trimWin(true, zBack, hx - 3.5, 1.05, -frontDir);
    trimWin(true, zBack, hx + 3.5, 1.05, -frontDir);
    trimWin(false, x0, hz, 1.2, -1);
    trimWin(false, x1, hz, 1.2, 1);
    // 上层屋顶（平顶碰撞 + 四坡屋顶视觉 + 烟囱）
    B.addBox(hx, hz, w + 1.1, d + 1.1, 0.3, roofCol, { y: upTop, kind: 'roof' });
    const cone = pixelCone(roofCol);
    cone.scale.set(w + 1.8, 2.5, d + 1.8);
    cone.position.set(hx, upTop + 0.3 + 1.25, hz);
    B.group.add(cone);
    B.addBox(hx + 3.8, hz - frontDir * 1.8, 0.8, 0.8, 1.35, 0x8a6a58, { y: upTop + 1.05, noCollide: true, kind: 'wall' });
    B.addBox(hx + 3.8, hz - frontDir * 1.8, 0.95, 0.95, 0.14, 0x5a5550, { y: upTop + 2.4, noCollide: true });
    // 阳台栏杆（视觉，不碰撞；平台边缘由导航/地面高度处理）
    // 第 193 批：阳台栏杆转角收口（正面栏杆缩短 0.2m、侧立柱只留外端一根并避开正面栏杆），消除转角共面闪烁
    for (const sx of [-1, 1]) {
      B.addBox(hx + sx * 7.32, zFront + frontDir * 0.95, 0.12, 1.9, 0.1, trimCol, { y: floorY + 0.95, noCollide: true });
      B.addBox(hx + sx * 7.32, zFront + frontDir * 1.78, 0.14, 0.14, 0.98, trimCol, { y: floorY, noCollide: true });
    }
    B.addBox(hx, zFront + frontDir * 1.86, 14.5, 0.12, 0.1, trimCol, { y: floorY + 0.95, noCollide: true });
    B.addBox(hx, zFront + frontDir * 1.86, 14.5, 0.1, 0.08, trimCol, { y: floorY + 0.25, noCollide: true });
    for (let k = -3; k <= 3; k++) B.addBox(hx + k * 2.1, zFront + frontDir * 1.86, 0.14, 0.14, 0.98, trimCol, { y: floorY, noCollide: true });

    // 门廊（木地板 top .2 + 台阶 + 两根柱 + 雨棚 + 暖灯）
    B.addBox(hx, zFront + frontDir * 0.75, 7.4, 1.5, 0.2, 0x8a6a48, { kind: 'floor', noCollide: true });
    B.addBox(hx, zFront + frontDir * 1.62, 4.1, 0.55, 0.14, conc, { kind: 'floor', noCollide: true });
    for (const sx of [-1, 1]) B.addCyl(hx + sx * 3.4, zFront + frontDir * 1.28, 0.14, 2.9, woodD, { kind: 'pillar' });
    B.addBox(hx, zFront + frontDir * 0.86, 7.6, 1.85, 0.14, roofCol, { y: 2.9, noCollide: true });
    B.addBox(hx - 1.85, zFront + frontDir * 0.40, 0.22, 0.2, 0.26, 0xffd27a, { y: 2.3, emissive: true, ei: 1.0, noCollide: true });
    B.addBox(hx + 1.85, zFront + frontDir * 0.40, 0.22, 0.2, 0.26, 0xffd27a, { y: 2.3, emissive: true, ei: 1.0, noCollide: true });
    // 门前花坛 / 灌木
    for (const sx of [-1, 1]) {
      B.addBox(hx + sx * 5.7, zFront + frontDir * 0.48, 2.3, 0.7, 0.42, 0x4f6a3a, { kind: 'crate', noCollide: true });
      B.addBox(hx + sx * 5.7, zFront + frontDir * 0.48, 1.8, 0.5, 0.1, accentCol, { y: 0.42, noCollide: true });
    }

    // 底层室内家具：厨房台面 / 冰箱 / 沙发 / 茶几 / 电视柜
    B.addBox(hx - 4.8, hz - frontDir * 3.35, 3.6, 0.72, 0.95, 0xd0c4a8, { kind: 'crate' });
    B.addBox(hx - 4.8, hz - frontDir * 3.35, 3.6, 0.42, 0.7, 0xb8ac90, { y: 1.65, noCollide: true });
    B.addBox(hx + 5.8, hz - frontDir * 3.35, 1.05, 0.8, 2.0, 0xb8c0c0, { kind: 'panel' });
    B.addBox(hx - 6.5, hz + frontDir * 2.35, 0.95, 2.35, 0.85, accentCol, { kind: 'crate' });
    B.addBox(hx - 7.095, hz + frontDir * 2.35, 0.22, 2.35, 1.18, shade(accentCol, 0.82), { noCollide: true });
    B.addBox(hx + 2.6, hz + frontDir * 2.15, 1.4, 0.8, 0.45, 0x8a6a48, { kind: 'crate' });
    B.addBox(hx + 2.6, zFront - frontDir * 0.62, 1.6, 0.32, 0.5, 0x6a5038, { kind: 'crate' });
    B.addBox(hx + 2.6, zFront - frontDir * 0.52, 1.25, 0.08, 0.66, glassD, { y: 0.8, noCollide: true });
    // 二楼掩体箱
    B.addBox(hx - 4.7, hz - frontDir * 3.05, 1.25, 1.15, 0.8, 0x6f5a3c, { kind: 'crate', y: floorY });
    B.addBox(hx + 5.2, hz - frontDir * 0.35, 1.15, 1.15, 0.78, 0x5c5f55, { kind: 'crate', y: floorY });

    // 外侧铁梯：地面 → 二楼平台（玩家与分层导航共用）
    const lx = hx + (frontDir > 0 ? -8.55 : 8.55), lz = zFront - frontDir * 0.9;
    const topX = hx + (frontDir > 0 ? -6.35 : 6.35), topZ = lz;
    B.ladders.push({ x: lx, z: lz, y0: 0, y1: floorY, topX, topZ });
    const toWall = Math.sign(hx - lx);
    for (const side of [-0.32, 0.32]) {
      const rail = new THREE.Mesh(UNIT_BOX, mat(0x4a4e54)); rail.scale.set(0.09, floorY + 1.05, 0.09); rail.position.set(lx, (floorY + 1.05) / 2, lz + side); B.group.add(rail);
    }
    for (let i = 0; i < 9; i++) {
      const rung = new THREE.Mesh(UNIT_BOX, mat(0x8a8f94)); rung.scale.set(0.07, 0.07, 0.68); rung.position.set(lx, 0.36 + i * 0.4, lz); B.group.add(rung);
    }
    for (const yy of [1.2, 2.75]) {
      const br = new THREE.Mesh(UNIT_BOX, mat(0x4a4e54)); br.scale.set(0.6, 0.08, 0.08); br.position.set(lx + toWall * 0.33, yy, lz); B.group.add(br);
    }
    // 二楼入口扶手 + 墙面门洞装饰
    B.addBox(lx + toWall * 0.15, lz, 0.12, 1.0, 0.08, trimCol, { y: floorY + 0.02, noCollide: true });
  }

  // 北侧黄色小楼（门朝南面向中央）+ 东侧车库；南侧绿色小楼（门朝北）+ 西侧车库
  house(0, -19.5, 1, 0xd0b76a, 0xf0e4c4, 0x7a5544, 0x55604e, 0x4a6a7a);
  house(0, 19.5, -1, 0x8ca886, 0xe2e8d2, 0x485a50, 0x4a3d36, 0x8a4a3a);
  // 车库（单层，前门敞开）
  function garage(gx, gz, frontDir, col, roof, accent) {
    const w = 6.2, d = 7.2, h = 3.45;
    B.addBuilding({ x: gx, z: gz, w, d, h, color: col, roof, floor: concD, doors: frontDir > 0 ? { s: true } : { n: true }, win: false, doorW: 4.6 });
    const zF = gz + frontDir * d / 2;
    // 卷帘门上方导轨盒 + 侧柱暖灯
    B.addBox(gx, zF + frontDir * 0.32, 5.2, 0.14, 0.42, 0x918a7c, { y: 2.3, noCollide: true });
    B.addBox(gx + 2.62, zF + frontDir * 0.40, 0.18, 0.18, 0.24, 0xffd27a, { y: 2.25, emissive: true, ei: 1.0, noCollide: true });
    B.addBox(gx + 2.35, gz - frontDir * 0.8, 0.55, 2.1, 1.05, accent, { kind: 'crate' });
    B.addBox(gx - 2.45, gz + frontDir * 0.3, 0.45, 1.8, 0.75, 0x5a5f66, { noCollide: true });
    // 车库顶水箱/杂物
    B.addBox(gx - 1.6, gz - 1.2, 1.0, 1.0, 0.6, 0x6f7378, { y: h + 0.3, noCollide: true });
  }
  garage(11.05, -20.0, 1, 0xc9ae64, 0x6f4c3c, 0x556b7a);
  garage(-11.05, 20.0, -1, 0x86a080, 0x405248, 0x7a463a);
  // 车道（top .16，压过路缘/人行道 .12 不闪）+ 油渍
  // 第 193 批：车道起点延到 ±11.68（宽 4.72），与南北人行道错开 .12m 不共面
  B.addBox(11.05, -14.04, 5.4, 4.72, 0.16, 0x9a9488, { kind: 'floor', noCollide: true });
  B.addBox(-11.05, 14.04, 5.4, 4.72, 0.16, 0x9a9488, { kind: 'floor', noCollide: true });
  B.addBox(10.6, -14.0, 1.4, 1.1, 0.02, 0x424244, { kind: 'floor', noCollide: true, y: 0.16 });
  B.addBox(-11.5, 14.3, 1.2, 1.4, 0.02, 0x424244, { kind: 'floor', noCollide: true, y: 0.16 });

  // ---- 后院可破坏木栅栏（左右两段，中间留 2.2m 通道）----
  function fenceLine(fz, sign) {
    for (const fx of [-10.2, -7.0, -3.8, 3.8, 7.0, 10.2]) {
      B.addDestructible('fence', '木栅栏', fx, fz, 3.0, 0.35, 1.55, 36, b => {
        b.addBox(fx, fz, 3.0, 0.35, 1.35, wood, { kind: 'crate' });
        b.addBox(fx, fz, 3.06, 0.42, 0.16, woodD, { y: 1.35, noCollide: true });
        b.addBox(fx, fz, 0.18, 0.45, 1.72, woodD, { y: 0, noCollide: true });
        b.addBox(fx, fz, 2.9, 0.38, 0.13, 0x9a7a50, { y: 0.62, noCollide: true });
      });
    }
    // 第 193 批：外端柱外移 0.1m，避免与 3.06m 顶横档端面重叠共面
    for (const px of [-11.9, -2.15, 2.15, 11.9]) B.addBox(px, fz, 0.22, 0.42, 1.85, woodD, { kind: 'pillar' });
    // 栅栏旁辐射警示牌（画布纹理，双面显示）
    B.addBox(-8.2, fz + sign * 0.22, 0.95, 0.06, 0.95, 0xd6b43a, { y: 0.45, noCollide: true });
  }
  fenceLine(-28.4, 1);
  fenceLine(28.4, -1);

  // ---- 花径画布纹理：广告牌 + 辐射警示牌（纯装饰，随地图释放）----
  const signTex = (function () {
    if (typeof document === 'undefined') return null;
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 192; const c = cv.getContext('2d');
    c.fillStyle = '#d8c7a0'; c.fillRect(0, 0, 512, 192);
    for (let i = 0; i < 14; i++) { c.fillStyle = 'rgba(108,82,52,' + (0.05 + (i % 4) * 0.025) + ')'; c.fillRect(0, 20 + i * 12 + (i % 3) * 4, 512, 3 + (i % 2) * 3); }
    c.strokeStyle = '#3c3024'; c.lineWidth = 10; c.strokeRect(5, 5, 502, 182);
    c.strokeStyle = 'rgba(120,80,40,0.35)'; c.lineWidth = 2; c.strokeRect(15, 15, 482, 162);
    // 辐射三叶草
    const cx = 86, cy = 96, RR = 46, ink = '#2c241c';
    c.fillStyle = '#e7d48a'; c.beginPath(); c.arc(cx, cy, RR * 1.2, 0, 6.3); c.fill();
    c.lineWidth = 6; c.strokeStyle = ink; c.beginPath(); c.arc(cx, cy, RR * 1.13, 0, 6.3); c.stroke();
    c.fillStyle = ink;
    for (let k = 0; k < 3; k++) {
      const a = -Math.PI / 2 + k * 2 * Math.PI / 3, a0 = a - Math.PI / 6, a1 = a + Math.PI / 6;
      c.beginPath(); c.arc(cx, cy, RR, a0, a1); c.arc(cx, cy, RR * 0.33, a1, a0, true); c.closePath(); c.fill();
    }
    c.beginPath(); c.arc(cx, cy, RR * 0.25, 0, 6.3); c.fill();
    // 文字
    c.fillStyle = '#2c241c'; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    c.font = '900 62px Impact, "Arial Black", "Microsoft YaHei", sans-serif';
    c.fillText('NUKETOWN', 154, 104);
    c.fillStyle = '#5a3a24'; c.font = '700 34px "Microsoft YaHei", "PingFang SC", sans-serif';
    c.fillText('核 弹 小 镇', 158, 148);
    c.fillStyle = 'rgba(60,48,36,0.65)'; c.font = '700 17px Arial, sans-serif';
    c.fillText('WELCOME HOME  ·  POP. 1962', 160, 172);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.__owned = true; t.name = 'nuketownSign'; t.anisotropy = (typeof PIX_ANISO_EFF !== 'undefined' ? PIX_ANISO_EFF : 4);
    return t;
  })();
  const warnTex = (function () {
    if (typeof document === 'undefined') return null;
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256; const c = cv.getContext('2d');
    c.fillStyle = '#d9b53a'; c.fillRect(0, 0, 256, 256);
    c.strokeStyle = '#2a241a'; c.lineWidth = 14; c.strokeRect(7, 7, 242, 242);
    const cx = 128, cy = 104, RR = 58, ink = '#2a241a';
    for (let k = 0; k < 3; k++) {
      const a = -Math.PI / 2 + k * 2 * Math.PI / 3, a0 = a - Math.PI / 6, a1 = a + Math.PI / 6;
      c.fillStyle = ink; c.beginPath(); c.arc(cx, cy, RR, a0, a1); c.arc(cx, cy, RR * 0.33, a1, a0, true); c.closePath(); c.fill();
    }
    c.beginPath(); c.arc(cx, cy, RR * 0.25, 0, 6.3); c.fill();
    c.fillStyle = '#2a241a'; c.textAlign = 'center'; c.font = '900 34px "Microsoft YaHei", "PingFang SC", sans-serif';
    c.fillText('辐射危险', 128, 224);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.__owned = true; t.name = 'nuketownWarn'; t.anisotropy = (typeof PIX_ANISO_EFF !== 'undefined' ? PIX_ANISO_EFF : 4);
    return t;
  })();
  if (signTex) {
    B.addBox(24.5, -30.55, 11.4, 0.28, 4.7, 0x6a5544, { y: 5.55, noCollide: true, kind: 'panel' });
    const board = new THREE.Mesh(new THREE.PlaneGeometry(10.8, 4.0), new THREE.MeshBasicMaterial({ map: signTex }));
    board.position.set(24.5, 7.9, -30.4); B.group.add(board);
    for (const px of [20.6, 28.4]) B.addCyl(px, -30.85, 0.24, 10.0, 0x5a6068, { kind: 'pillar' });
    B.addBox(24.5, -30.88, 8.4, 0.14, 0.3, 0x4a5058, { y: 5.35, noCollide: true });
  }
  if (warnTex) {
    const wm = new THREE.MeshBasicMaterial({ map: warnTex, side: THREE.DoubleSide });
    const mkSign = (x, y, z, s, ry) => {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(s, s), wm); p.position.set(x, y, z); p.rotation.y = ry || 0; B.group.add(p);
    };
    mkSign(16.0, 1.5, -28.02, 0.95, 0);        // 靶场后挡墙
    mkSign(-10.2, 1.35, -28.14, 0.72, 0);      // 北后院栅栏
    mkSign(10.2, 1.35, 28.14, 0.72, Math.PI);  // 南后院栅栏
    // 东侧入口辐射警示立牌
    B.addCyl(19.8, -11.4, 0.09, 2.0, iron, { kind: 'pillar' });
    mkSign(19.8, 1.75, -11.28, 0.85, 0);
  }

  // ---- 北后院：工具棚 / 晾衣绳 / 杂物 ----
  B.addBuilding({ x: -8.2, z: -31.2, w: 3.2, d: 2.8, h: 3.35, color: 0xa88f6a, roof: 0x6a5038, floor: 0x7a7468, doors: { s: true }, win: false, doorW: 2.2 });
  B.addBox(-8.9, -31.4, 1.0, 0.8, 0.9, 0x6a7076, { y: 0.12, noCollide: true });
  B.addBox(-7.5, -31.9, 0.9, 0.5, 0.3, 0x7a5a3a, { y: 0.12, noCollide: true });
  B.addCyl(5.0, -30.8, 0.09, 2.15, woodD, { kind: 'pillar' });
  B.addCyl(8.8, -30.8, 0.09, 2.15, woodD, { kind: 'pillar' });
  for (const zz of [-31.12, -30.8, -30.48]) {
    const line = new THREE.Mesh(UNIT_BOX, mat(0xcfc8b8)); line.scale.set(3.8, 0.03, 0.03); line.position.set(6.9, 2.05, zz); B.group.add(line);
  }
  B.addBox(6.0, -31.12, 0.85, 0.05, 0.7, 0xc9d8e0, { y: 1.33, noCollide: true });
  B.addBox(7.2, -30.8, 0.75, 0.05, 0.62, 0x9a5a4a, { y: 1.4, noCollide: true });
  B.addBox(8.0, -30.48, 0.55, 0.05, 0.55, 0xd8c89a, { y: 1.45, noCollide: true });
  B.tryCrate(-4.9, -31.0, 1.6, 1.5, 0x6f5a3c);
  B.tryCyl(-3.6, -31.4, 0.42, 1.0, 0x4a5a66);

  // ---- 南后院：秋千 / 小狗屋 / 杂物 ----
  (function swing(sx, sz) {
    for (const dx of [-1.9, 1.9]) for (const dz of [-0.55, 0.55]) B.addCyl(sx + dx, sz + dz, 0.07, 2.35, iron, { kind: 'pillar' });
    B.addBox(sx, sz, 4.2, 0.14, 0.14, 0x6a7078, { y: 2.28, noCollide: true });
    for (const dx of [-0.75, 0.75]) {
      for (const dz of [-0.2, 0.2]) {
        const rope = new THREE.Mesh(UNIT_BOX, mat(0xb8b2a2)); rope.scale.set(0.04, 1.55, 0.04); rope.position.set(sx + dx, 1.5, sz + dz); B.group.add(rope);
      }
      B.addBox(sx + dx, sz, 0.55, 0.42, 0.08, 0x3a3d42, { y: 0.72, noCollide: true });
    }
  })(8.7, 30.4);
  // 小狗屋（纯装饰，不碰撞）
  B.addBox(-8.4, 31.6, 1.5, 1.7, 1.25, 0x9a7a52, { kind: 'crate', noCollide: true });
  B.addBox(-8.4, 31.6, 1.8, 2.0, 0.22, 0x6a4a36, { y: 1.25, noCollide: true });
  B.addBox(-8.4, 32.46, 0.66, 0.08, 0.78, 0x2e2a26, { y: 0.06, noCollide: true });
  B.tryCrate(-4.6, 31.2, 1.55, 1.45, 0x6a5a40);

  // ---- 东北后院：混凝土挡墙 + 三个靶场假人 ----
  B.addBox(15.8, -28.4, 7.2, 0.5, 2.25, 0x9a9488, { kind: 'wall' });
  function dummy(x, z) {
    B.addCyl(x, z, 0.32, 0.12, 0x5a5d60, { kind: 'floor', noCollide: true });
    B.addBox(x - 0.18, z, 0.17, 0.22, 0.86, 0x8a8f96, { y: 0.12, noCollide: true });
    B.addBox(x + 0.18, z, 0.17, 0.22, 0.86, 0x8a8f96, { y: 0.12, noCollide: true });
    B.addBox(x, z, 0.58, 0.32, 0.8, 0xd8cfc0, { y: 0.96, noCollide: true });
    B.addBox(x - 0.42, z, 0.16, 0.2, 0.72, 0xd8cfc0, { y: 1.05, noCollide: true });
    B.addBox(x + 0.42, z, 0.16, 0.2, 0.72, 0xd8cfc0, { y: 1.05, noCollide: true });
    B.addBox(x, z + 0.18, 0.3, 0.06, 0.34, 0xb84a3a, { y: 1.2, noCollide: true });
    const hd = new THREE.Mesh(UNIT_SPH, mat(0xd8cfc0)); hd.scale.set(0.36, 0.4, 0.36); hd.position.set(x, 2.02, z); B.group.add(hd);
    const eye = new THREE.Mesh(UNIT_BOX, mat(0x3a3a3a)); eye.scale.set(0.08, 0.04, 0.04); eye.position.set(x, 2.06, z + 0.18); B.group.add(eye);
  }
  dummy(13.6, -27.35); dummy(15.8, -27.35); dummy(18.0, -27.35);

  // ---- 路边生活细节：消防栓 / 信箱 / 垃圾桶 / 自行车 / 花圃 ----
  B.addCyl(-14.9, -13.0, 0.17, 0.62, 0xa84232, { kind: 'pillar' });
  B.addBox(-14.9, -13.0, 0.46, 0.24, 0.16, 0xa84232, { y: 0.46, noCollide: true });
  B.addBox(14.9, 13.0, 0.34, 0.3, 0.14, 0xa84232, { y: 0.55, noCollide: true });
  B.addCyl(14.9, 13.0, 0.15, 0.55, 0xa84232, { kind: 'pillar' });
  for (const mb of [[-5.1, -13.42], [5.1, 13.42]]) {
    B.addBox(mb[0], mb[1], 0.13, 0.13, 1.02, woodD, { kind: 'pillar' });
    B.addBox(mb[0], mb[1], 0.5, 0.28, 0.28, 0x6a7a8a, { y: 1.02, noCollide: true });
  }
  B.tryCyl(14.2, -14.2, 0.42, 1.0, 0x4f5f52);
  B.tryCyl(-14.2, 14.2, 0.42, 1.0, 0x4f5f52);
  (function bike(bx, bz) {
    for (const dx of [-0.55, 0.55]) {
      const wm = new THREE.Mesh(UNIT_CYL, mat(0x24262a)); wm.scale.set(0.68, 0.07, 0.68); wm.rotation.x = Math.PI / 2; wm.position.set(bx + dx, 0.34, bz); B.group.add(wm);
    }
    const fr = new THREE.Mesh(UNIT_BOX, mat(0x8a4a3a)); fr.scale.set(1.05, 0.08, 0.08); fr.position.set(bx, 0.62, bz); B.group.add(fr);
    const sp = new THREE.Mesh(UNIT_BOX, mat(0x3a3d42)); sp.scale.set(0.08, 0.55, 0.08); sp.position.set(bx - 0.15, 0.78, bz); B.group.add(sp);
    const hp = new THREE.Mesh(UNIT_BOX, mat(0x3a3d42)); hp.scale.set(0.08, 0.55, 0.08); hp.position.set(bx + 0.45, 0.82, bz); B.group.add(hp);
    B.addBox(bx - 0.15, bz, 0.32, 0.12, 0.08, 0x2a2d30, { y: 1.05, noCollide: true });
    const hb = new THREE.Mesh(UNIT_BOX, mat(0x3a3d42)); hb.scale.set(0.08, 0.08, 0.52); hb.position.set(bx + 0.45, 1.08, bz); B.group.add(hb);
  })(6.4, -14.55);

  // ---- 沙袋 / 木箱 / 油桶：中央场地与侧院掩体（自动避让已有碰撞体）----
  [[-7.8, -11.1, 4.2, false], [7.8, -11.1, 4.2, false], [-7.8, 11.1, 4.2, false], [7.8, 11.1, 4.2, false],
   [-14.5, 1.2, 3.2, true], [14.5, -1.2, 3.2, true], [-4.4, -8.5, 3.0, true], [4.4, 8.5, 3.0, true]].forEach(b => B.trySandbag(b[0], b[1], b[2], 1.15, b[3]));
  [[-9.4, -10.2], [9.4, 10.2], [14.6, -12.4], [-14.6, 12.4], [10.5, 24.8], [-10.5, -24.8], [-15.0, -26.2], [15.0, 25.8]].forEach((c, i) => B.tryCrate(c[0], c[1], 1.75, 1.65, i % 2 ? 0x6f5a3c : 0x5c6a5e));
  [[-13.2, -16.2], [13.2, 16.2], [10.8, -27.0], [-11.8, 27.1], [-15.2, 19.4], [15.2, -19.4]].forEach((b, i) => B.tryCyl(b[0], b[1], 0.5, 1.12, i % 2 ? 0x6a4a32 : 0x4a5a66));

  // ---- 庭院树（无砖块条纹的多团块树冠；自动避让建筑/掩体/通道）----
  [[-30, -28, 4.2, 1.9, 0x6b7a3a], [30, -25, 3.8, 1.7, 0x8a7a3a], [-29, 24, 4.0, 1.8, 0x5f7038],
   [30, 29, 4.3, 1.9, 0x8a7a3a], [-16.5, -32, 3.6, 1.6, 0x6b7a3a], [19.5, -32.4, 3.8, 1.7, 0x7a7a3a],
   [-20, 32, 4.0, 1.8, 0x5f7038], [20.5, 31.8, 3.7, 1.7, 0x6b7a3a], [-30, 8, 3.7, 1.6, 0x8a7a3a],
   [29.5, -8, 3.6, 1.6, 0x5f7038]].forEach(t => B.tryTree(t[0], t[1], t[2], t[3], t[4]));

  // ---- 庭院散落枯叶/土斑（纯地面装饰，高度略高于草皮低于路面）----
  [[-20, -29, 2.2, 1.3, 0x9a6a3a], [22, 26, 2.0, 1.2, 0xb07a3a], [-25, 18, 1.8, 1.0, 0x8a6a3a],
   [24, -20, 1.6, 1.1, 0xa06a3a], [-11, -33, 1.7, 0.9, 0x9a7a3a], [11, 33, 1.6, 0.9, 0x8a6a3a]].forEach((p, i) => {
    B.addBox(p[0], p[1], p[2], p[3], 0.025 + i * 0.002, p[4], { kind: 'floor', noCollide: true });
  });
}
G.layNuketown = layNuketown;

/* 第 104 批：构建地图时切换该图专属高清贴图主题，并记录本次生成的贴图以便换图时释放显存 */
function buildMap(mapId, big, opt) {
  const baseMeta = MMAPD[mapId] || MAPS[0];
  const prevStyle = _pixStyle, prevKeys = _pixMapKeys;
  _pixStyle = pixelStyleForMap(big ? Object.assign({}, baseMeta, { big: true }) : baseMeta);
  _pixMapKeys = new Set();
  try {
    const map = _buildMapInner(mapId, big, opt);
    if (map && map.group) {
      map.group.userData = map.group.userData || {};
      map.group.userData.pixStyle = _pixStyle;
      map.group.userData.pixKeys = Array.from(_pixMapKeys);
    }
    return map;
  } finally {
    _pixStyle = prevStyle; _pixMapKeys = prevKeys;
  }
}
G.buildMap = buildMap;

/* ============ 第 89 批：地图连通性与公平性自动校验 ============
 * 用于新地图/改布局后的自动质量门禁（tests/regression/t140_batch89.mjs 会对全部地图 + 大战场加宽版执行）。
 * 检查：主连通域覆盖率、全部出生点 / 据点 / 炸弹点 / 热点是否可达、出生基地到最近目标点是否存在路径、基地到目标点距离公平性。
 * 返回 { ok, issues, reachRatio, openCells, reachCells, fairness, spawnDist }。
 */
G.validateMapConnectivity = function (map) {
  const issues = [];
  if (!map || !map.nav) return { ok: false, issues: ['missing_nav'] };
  const nav = map.nav, gw = nav.gw;
  const starts = (map.spawns && map.spawns.a && map.spawns.a[0]) || (map.spawns && map.spawns.b && map.spawns.b[0]);
  if (!starts) return { ok: false, issues: ['missing_spawn'] };
  const ref = nav.reachFrom(starts.x, starts.z);
  let openCells = 0, reachCells = 0;
  for (let j = 0; j < gw; j++) for (let i = 0; i < gw; i++) if (nav.open(i, j)) { openCells++; if (ref[j * gw + i]) reachCells++; }
  const reachRatio = openCells ? reachCells / openCells : 0;
  const isReach = (p, r) => {
    if (!p || !isFinite(p.x) || !isFinite(p.z)) return false;
    const f = nav.nearestOpen(p.x, p.z, r || 4);
    const c = nav.toCell(f.x, f.z);
    return !!(c && c.i >= 0 && c.j >= 0 && c.i < gw && c.j < gw && ref[c.j * gw + c.i]);
  };
  for (const k of ['a', 'b', 'c']) (map.spawns[k] || []).forEach((sp, i) => { if (!isReach(sp, 3)) issues.push('spawn_' + k + '_' + i + '_unreachable'); });
  (map.zones || []).forEach((z, i) => { if (!isReach(z, 4)) issues.push('zone_' + i + '_unreachable'); });
  (map.sites || []).forEach((z, i) => { if (!isReach(z, 4)) issues.push('site_' + i + '_unreachable'); });
  (map.hpSpots || []).forEach((z, i) => { if (!isReach(z, 4)) issues.push('hp_' + i + '_unreachable'); });
  if (reachRatio < 0.60) issues.push('low_reachable_ratio:' + reachRatio.toFixed(3));
  if (!(map.zones && map.zones.length)) issues.push('missing_zones');
  // 路径连通抽样：每个阵营基地到它最近的据点/热点中心
  const centers = [];
  for (const k of ['a', 'b', 'c']) {
    const arr = (map.spawns[k] || []).filter(p => isFinite(p.x) && isFinite(p.z));
    if (!arr.length) continue;
    centers.push({ k, x: arr.reduce((a, p) => a + p.x, 0) / arr.length, z: arr.reduce((a, p) => a + p.z, 0) / arr.length });
  }
  const targets = [].concat(map.zones || [], map.hpSpots || []).filter(t => t && isFinite(t.x) && isFinite(t.z));
  const spawnDist = {};
  for (const c of centers) {
    if (!targets.length) { issues.push('no_target_for_' + c.k); continue; }
    // 基地中心可能在建筑/掩体上：先吸附到最近开放导航格再寻路
    const cf = nav.nearestOpen(c.x, c.z, 10);
    // 公平性 = 基地中心到全部目标点（据点+热点）的平均直线距离，避免“只算最近一个点”造成的误判
    let sum = 0, best = null;
    for (const t of targets) {
      const d = Math.hypot(c.x - t.x, c.z - t.z); sum += d;
      if (!best || d < best.d) best = { d, t };
    }
    const tf = nav.nearestOpen(best.t.x, best.t.z, 6);
    let path = null;
    try { path = nav.findPath({ x: cf.x, z: cf.z }, { x: tf.x, z: tf.z }); } catch (e) { path = null; }
    const endPt = path && path.length ? path[path.length - 1] : null;
    if (!path || !path.length || !endPt || Math.hypot(endPt.x - tf.x, endPt.z - tf.z) > 3.2) issues.push('no_path_' + c.k + '_to_target');
    spawnDist[c.k] = +(sum / targets.length).toFixed(1);
  }
  const ds = Object.values(spawnDist);
  const fairness = ds.length >= 2 ? +(Math.max.apply(null, ds) / Math.max(1, Math.min.apply(null, ds))).toFixed(2) : 1;
  if (fairness > 2.6) issues.push('spawn_target_distance_unfair:' + fairness);
  return { ok: issues.length === 0, issues: issues.slice(0, 8), reachRatio: +reachRatio.toFixed(3), openCells, reachCells, fairness, spawnDist };
};

function freeSpot(B, x, z, r) {
  const S = B.size, lim = S / 2 - 3;
  x = clamp(x, -lim, lim); z = clamp(z, -lim, lim);
  const rad = r || 1;
  for (let step = 0; step < 25; step++) {
    let ok = true;
    for (const c of B.colliders) {
      if (c.top < 0.6 || (c.miny || 0) >= 1.9) continue;   // 第 22 批：门楣 / 屋顶 / 天桥等头顶碰撞体不影响地面开阔点判定
      if (colPointHit(c, x, z, rad)) { ok = false; break; }
    }
    if (ok) return { x, z };
    x += (step % 2 ? 1 : -1) * (2 + step * 0.4);
    z += (step % 3 === 0 ? 1 : -1) * (1.6 + step * 0.3);
    x = clamp(x, -lim, lim); z = clamp(z, -lim, lim);
  }
  return { x, z };
}
G.freeSpot = freeSpot;

/* ------------------------------ 各主题布局 ------------------------------ */
const CON_COLORS = [0x8a4a3a, 0x2f6472, 0x6d7a41, 0x8a6a2f, 0x455a6b, 0x7a3a4a];

function layTrain(B, S, R) {
  const wall = 0x555f66, dark = 0x3a4249;
  // 第 134 批：训练基地扩容为 160×160 载具训练场 —— 中央训练楼保留，其余障碍按 S 环形铺开，中间与外围都留出开阔跑道
  // 中央训练楼
  B.addRoom(0, 0, 20, 16, 5, wall, { n: true, s: true }, 0.7);
  B.addBox(0, 0, 20, 16, 0.25, 0x5e666d, { kind: 'floor' });
  B.addCrate(-6, -4, 2.2); B.addCrate(-3.2, -4.4, 1.8); B.addCrate(6.5, 3.5, 2.2);
  B.addSandbag(-11, 4, 6, 1.2); B.addSandbag(11, -3, 6, 1.2, true);
  // 中圈：12 个等距集装箱 / 木箱靶位，围成半径 0.30S 的环形障碍带（留出 4 条大通道给载具穿行）
  const ringR = S * 0.30;
  for (let i = 0; i < 12; i++) {
    if (i % 3 === 2) continue;                      // 每 3 个空 1 个 → 4 条穿行缺口
    const ang = i * Math.PI / 6 + Math.PI / 12;
    const x = Math.round(Math.cos(ang) * ringR * 10) / 10, z = Math.round(Math.sin(ang) * ringR * 10) / 10;
    if (i % 2 === 0) B.addContainer(x, z, 8, 4.2, 3.2, CON_COLORS[i % CON_COLORS.length]);
    else B.tryCrate(x, z, 2.2, 2.2, 0x6b5334);
  }
  // 外圈：8 组沙袋掩体（等距，位于 0.41S 处，避开载具主跑道）
  for (let i = 0; i < 8; i++) {
    const ang = i * Math.PI / 4 + Math.PI / 8, rr = S * 0.41;
    B.trySandbag(Math.cos(ang) * rr, Math.sin(ang) * rr, 6.5, 1.15, Math.abs(Math.sin(ang)) > Math.abs(Math.cos(ang)));
  }
  // 四角训练高台
  [[-1, -1], [1, 1], [-1, 1], [1, -1]].forEach(q => { B.addBox(q[0] * S * 0.38, q[1] * S * 0.38, 10, 10, 3.0, dark); });
  // 四角灌木（固定位置装饰，不碰撞）
  for (let i = 0; i < 8; i++) { const ang = i * Math.PI / 4; B.addCyl(Math.cos(ang) * S * 0.462, Math.sin(ang) * S * 0.462, 0.55, 1.1, 0x3f6b47, { noCollide: true }); }
}
function layDesert(B, S, R) {
  const mud = 0x9c7b4f, wall = 0xc2a06a;
  // 街区
  const blocks = [[-S * 0.28, -S * 0.26], [S * 0.3, -S * 0.3], [-S * 0.3, S * 0.28], [S * 0.28, S * 0.26]];
  blocks.forEach((b, bi) => {
    B.addRoom(b[0], b[1], 16, 14, 6.5, wall, { n: bi % 2 === 0, e: bi % 2 === 1, s: bi > 1 }, 0.8);
    B.addBox(b[0], b[1], 16, 14, 0.2, 0xb39a72, { kind: 'floor' });
    B.addCrate(b[0] + 4, b[1] - 3, 2); B.addCrate(b[0] - 4.5, b[1] + 3, 2.4);
    // 屋顶
    B.addBox(b[0], b[1], 16.4, 14.4, 0.35, 0x8f7346, { y: 6.5, noCollide: true });
    B.addBox(b[0], b[1] - 7, 16, 0.4, 1.1, 0x8f7346, { y: 6.8, noCollide: true });
  });
  // 市场摊位（固定两列三点位，不再随机偏移）
  for (let i = 0; i < 6; i++) {
    const sx = i < 3 ? -1 : 1, sz = i % 3 - 1;
    B.addBox(sx * S * 0.16, sz * 12, 3.2, 2.4, 1.4, 0x8a6b3f);
  }
  // 矮墙掩体：街道中轴 / 两翼对称布点（落位前避让建筑）
  const desertBags = [[0, -S * 0.2, 6, false], [0, S * 0.2, 6, false], [-S * 0.14, -S * 0.08, 5, true], [S * 0.14, S * 0.08, 5, true],
    [-S * 0.1, S * 0.16, 5, false], [S * 0.1, -S * 0.16, 5, false], [-S * 0.36, 0, 5, true], [S * 0.36, 0, 5, true]];
  for (const b of desertBags) B.trySandbag(b[0], b[1], b[2], 1.12, b[3]);
  // 棕榈树：外圈规则行道树（固定点位，避开街区与掩体）
  const desertPalms = [[-0.43, -0.1], [-0.43, 0.1], [0.43, -0.1], [0.43, 0.1], [-0.12, -0.43], [0.12, -0.43], [-0.12, 0.43], [0.12, 0.43], [-0.24, -0.41], [0.24, 0.41]];
  for (const p of desertPalms) B.tryTree(p[0] * S, p[1] * S, 3.2, 1.6, 0x5b6b33);
  // 中央水塔
  B.addCyl(0, -S * 0.1, 1.5, 5, 0x9c8b6f);
  B.addBox(0, -S * 0.1, 8, 8, 1.6, 0x7d6440);
  B.addCone(0, -S * 0.1, 4.2, 2.2, 0x7d6440, 6.2);
}
function laySnow(B, S, R) {
  const wall = 0x9aa7b0, white = 0xdde7ee;
  // 机库
  B.addRoom(-S * 0.26, -S * 0.05, 24, 18, 7.5, wall, { n: true, s: true, e: true }, 0.9);
  B.addBox(-S * 0.26, -S * 0.05, 24, 18, 0.25, 0xa9b6bf, { kind: 'floor' });
  for (let i = 0; i < 4; i++) B.addCrate(-S * 0.26 - 8 + i * 4.2, -S * 0.05 + 3, 2.2, 2.2, 0x8a9299);
  // 集装箱堆
  for (let i = 0; i < 8; i++) {
    const x = S * 0.1 + (i % 2) * 9, z = -S * 0.3 + Math.floor(i / 2) * 8;
    B.addContainer(x, z, 8, 4, 3.2, i % 3 === 0 ? 0x5d7f8a : 0x7c5a5a);
    if (i % 3 === 0) B.addContainer(x, z, 8, 4, 3.2, 0x6b7c88, { y: 3.2, noCollide: true });
  }
  // 雪墙 / 掩体：沿雪原通道规则排布的固定点位（不再随机乱撒）
  const snowWalls = [[-S * 0.14, -S * 0.2, 5, 2, 1.6], [S * 0.3, -S * 0.08, 4.5, 2, 1.5], [S * 0.32, S * 0.1, 4, 2, 1.4],
    [-S * 0.1, S * 0.16, 5.5, 2, 1.5], [-S * 0.12, S * 0.34, 4.5, 2, 1.4], [S * 0.14, S * 0.36, 4, 2, 1.5],
    [-S * 0.36, S * 0.12, 4.5, 2, 1.5], [-S * 0.34, -S * 0.3, 4, 2, 1.5], [S * 0.02, -S * 0.36, 5, 2, 1.4], [S * 0.06, S * 0.12, 4, 1.6, 1.4]];
  for (const w of snowWalls) if (B.rectFree(w[0], w[1], w[2], w[3], 1.4)) B.addBox(w[0], w[1], w[2], w[3], w[4], white, { kind: 'snow' });
  // 瞭望塔
  const tx = S * 0.36, tz = S * 0.3;
  B.addBox(tx, tz, 1.0, 1.0, 6, 0x6d7a83);
  B.addBox(tx, tz, 5, 5, 0.4, 0x77848d, { y: 6 });
  B.addBox(tx, tz, 5, 0.4, 1.4, 0x8d9aa3, { y: 6.4 });
  // 松树：雪场外圈规则林带（固定点位）
  const pines = [[-0.42, -0.12], [-0.42, 0.06], [0.42, -0.1], [0.42, 0.08], [-0.15, -0.43], [0.06, -0.43], [-0.12, 0.43], [0.1, 0.43],
    [-0.24, -0.4], [0.24, -0.4], [-0.24, 0.41], [0.24, 0.41], [-0.42, 0.3], [0.42, -0.3], [-0.3, -0.14], [0.28, 0.22]];
  for (const p of pines) B.tryTree(p[0] * S, p[1] * S, 4, 1.6, 0x2c4a3a);
}
function layHarbor(B, S, R) {
  const wall = 0x6f7b83;
  // 仓库
  B.addRoom(-S * 0.28, S * 0.24, 26, 16, 7, wall, { n: true, w: true }, 0.8);
  B.addBox(-S * 0.28, S * 0.24, 26, 16, 0.2, 0x5e6970, { kind: 'floor' });
  // 集装箱迷宫（中心）
  for (let i = 0; i < 10; i++) {
    const x = -S * 0.2 + (i % 5) * 8.8, z = -S * 0.16 + Math.floor(i / 5) * 16;
    B.addContainer(x, z, 8, 4.2, 3.4, CON_COLORS[i % CON_COLORS.length]);
    if (i % 2) B.addContainer(x, z, 8, 4.2, 3.4, CON_COLORS[(i + 2) % CON_COLORS.length], { y: 3.4, noCollide: true });
  }
  // 码头（第 22 批：外移到集装箱列东侧 0.4m 留出通道，不再与货柜重叠）
  B.addBox(S * 0.385, 0, 5.0, S * 0.7, 1.4, 0x6c6257);
  for (let i = 0; i < 4; i++) B.addCyl(S * 0.385 + 1.4, -S * 0.25 + i * 12, 0.5, 1.2, 0x3f464b);
  // 龙门吊装饰
  B.addBox(-S * 0.42, -S * 0.4, 1.4, 1.4, 12, 0x9aa33f);
  B.addBox(-S * 0.42 + 8, -S * 0.4, 1.4, 1.4, 12, 0x9aa33f);
  B.addBox(-S * 0.42 + 4, -S * 0.4, 10, 1.2, 1.2, 0x9aa33f, { y: 11.4, noCollide: true });
  // 零星货箱：沿仓库 / 集装箱列端头固定点位（不压建筑）
  const harborCrates = [[-S * 0.08, S * 0.08], [S * 0.06, -S * 0.05], [-S * 0.32, S * 0.12], [-S * 0.22, S * 0.2], [S * 0.22, -S * 0.3],
    [S * 0.28, -S * 0.16], [-S * 0.36, -S * 0.2], [S * 0.18, S * 0.36]];
  for (const c of harborCrates) B.tryCrate(c[0], c[1], 2.4, 2.2, 0x7a6041);
}
function layJungle(B, S, R) {
  const wood = 0x5c4a2e;
  // 木屋群
  B.addRoom(-S * 0.28, -S * 0.28, 14, 12, 4.5, wood, { s: true, e: true }, 0.6);
  B.addRoom(S * 0.26, S * 0.26, 13, 13, 4.5, wood, { n: true, w: true }, 0.6);
  B.addRoom(S * 0.24, -S * 0.3, 12, 10, 4.2, wood, { n: true, w: true }, 0.6);
  // 神殿废墟 / 中央掩体（L 形转角端面贴合，不再交叉重叠）
  B.addBox(-2, 2, 18, 3, 1.6, 0x6d7361);
  B.addBox(6, 8.5, 3, 10, 1.6, 0x6d7361);
  for (let i = 0; i < 6; i++) B.addPillar(-12 + (i % 3) * 12, -S * 0.05 + Math.floor(i / 3) * 10, 0.9, 6);
  // 树：外圈 + 四角规则林带（固定点位，避开木屋 / 神殿 / 掩体）
  const jungleTrees = [[-0.43, -0.1], [-0.43, 0.08], [0.43, -0.08], [0.43, 0.1], [-0.1, -0.43], [0.08, -0.43], [-0.08, 0.43], [0.1, 0.43],
    [-0.22, -0.4], [0.22, -0.4], [-0.22, 0.4], [0.22, 0.4], [-0.42, -0.28], [0.42, 0.28], [-0.42, 0.3], [0.42, -0.3],
    [-0.3, -0.16], [0.3, 0.16], [-0.16, 0.3], [0.16, -0.3], [-0.4, 0.2], [0.4, -0.2], [-0.2, -0.3], [0.2, 0.3]];
  for (const p of jungleTrees) B.tryTree(p[0] * S, p[1] * S, 3.8, 1.8, 0x2c4a24);
  // 岩石：外圈固定 8 块（圆柱碰撞）
  const jungleRocks = [[-0.41, 0.22, 1.5], [0.41, -0.22, 1.6], [-0.2, -0.42, 1.4], [0.2, 0.42, 1.5], [-0.42, -0.2, 1.3], [0.42, 0.2, 1.4], [0.02, -0.44, 1.5], [-0.02, 0.44, 1.4]];
  for (const r of jungleRocks) B.tryCyl(r[0] * S, r[1] * S, r[2], 1.8, 0x5a6055);
  // 沙袋：神殿四角 + 东西侧通道（固定点位）
  const jungleBags = [[-9.5, -1, 4.5, true], [9, -1, 4.5, true], [-9.5, 6, 4.5, true], [9.5, 6.5, 4.5, true], [-S * 0.14, 0.2 * S, 4.5, false], [S * 0.14, -0.18 * S, 4.5, true]];
  for (const b of jungleBags) B.trySandbag(b[0], b[1], b[2], 1.12, b[3]);
}
function layMetro(B, S, R) {
  const wall = 0x4d545a, tile = 0x5b6369;
  // 站厅
  B.addBox(0, 0, 24, 16, 0.3, tile, { kind: 'floor' });
  B.addRoom(0, 0, 24, 16, 5.5, wall, { n: true, s: true }, 0.6);
  // 甬道
  for (let i = 0; i < 4; i++) {
    const z = -S * 0.32 + i * 12;
    B.addWallX(-S * 0.42, -6, z, 4.2, 0.8, wall);
    B.addWallX(6, S * 0.42, z, 4.2, 0.8, wall);
    B.addBox((i % 2 ? 1 : -1) * S * 0.2, z + 4, 8, 1.2, 2.6, 0x5c6469);
  }
  // 支柱阵列
  for (let i = 0; i < 14; i++) B.addPillar(-S * 0.34 + (i % 4) * 11, -S * 0.3 + Math.floor(i / 4) * 11, 0.7, 4.6);
  // 坍塌残骸：沿甬道两侧 / 站厅外固定点位（不再随机埋进墙体）
  const metroDebris = [[-S * 0.36, -S * 0.2, 3, 1.6, 1.2], [S * 0.36, -S * 0.12, 3.6, 1.8, 1.0], [-S * 0.34, 0.04 * S, 3.2, 1.6, 1.4], [S * 0.35, 0.2 * S, 3, 2, 0.9],
    [-S * 0.12, -S * 0.4, 3.4, 1.8, 1.1], [S * 0.14, -S * 0.4, 3, 1.8, 1.3], [-S * 0.13, S * 0.14, 2.8, 1.6, 1.0], [S * 0.15, S * 0.12, 3, 1.6, 1.2],
    [-S * 0.3, S * 0.32, 2.6, 1.6, 1.0], [S * 0.3, -S * 0.3, 2.6, 1.6, 1.2]];
  for (const d of metroDebris) if (B.rectFree(d[0], d[1], d[2], d[3], 1.3)) B.addBox(d[0], d[1], d[2], d[3], d[4], 0x5f666b, { kind: 'crate' });
  // 列车残骸（第 22 批：略东移，给西南角新建站务楼让出位置）
  B.addBox(S * 0.08, S * 0.36, 22, 4.4, 3.4, 0x495b66);
  B.addBox(S * 0.08, S * 0.36, 22, 0.2, 0.9, 0x33424c, { y: 3.4, noCollide: true });
  // 第 22 批：南北两端各建一栋带门窗 / 屋顶的地铁站务楼（避开站厅、甬道墙、出生点与列车残骸）
  if (B.rectFree(17, -27.2, 9, 5.4, 1.2)) B.addBuilding({ x: 17, z: -27.2, w: 9, d: 5.4, h: 4.6, color: 0x565e65, roof: 0x363c42, floor: 0x5b6369, doors: { e: true, s: true } });
  if (B.rectFree(-18, 28.2, 9, 5.4, 1.2)) B.addBuilding({ x: -18, z: 28.2, w: 9, d: 5.4, h: 4.6, color: 0x4d545a, roof: 0x363c42, floor: 0x5b6369, doors: { w: true, n: true } });
}

/* 钢铁厂区：主厂房 + 烟囱 + 储罐区 + 集装箱堆场 */
function layFactory(B, S, R) {
  const brick = 0x6a5c50, steel = 0x59636b, rust = 0x7a4a34, dark = 0x4a4440;
  // 中央主厂房（东西长厅，南北 + 东侧开门）
  B.addRoom(-6, 2, 26, 18, 6.5, brick, { n: true, s: true, e: true }, 0.8);
  B.addBox(-6, 2, 26, 18, 0.22, 0x5b564e, { kind: 'floor' });
  B.addBox(-6, 2, 26.6, 18.6, 0.45, dark, { y: 6.5, noCollide: true });
  // 厂房内机床 / 料架掩体
  B.addBox(-15, 0, 4, 2.2, 1.6, steel, { kind: 'crate' });
  B.addBox(-1, 7, 2.2, 5, 1.8, steel, { kind: 'crate' });
  B.addBox(-9, 8.5, 5, 1.8, 1.5, rust, { kind: 'crate' });
  B.addCrate(1.5, -2, 2.0, 2.2, 0x77552f);
  B.addCrate(-13, 6.5, 1.8, 1.8, 0x77552f);
  // 屋顶通风管（装饰）
  B.addBox(-6, -4.8, 24, 0.6, 0.6, rust, { y: 7.1, noCollide: true });
  B.addBox(-6, 9.2, 24, 0.6, 0.6, rust, { y: 7.1, noCollide: true });
  B.addCyl(-15, 2, 1.2, 1.2, 0x8a8f93, { y: 7, noCollide: true });
  B.addCyl(4, 2, 1.2, 1.2, 0x8a8f93, { y: 7, noCollide: true });
  // 大烟囱（西北角，避开出生点列）
  B.addCyl(-S * 0.24, -S * 0.36, 2.1, 17, 0x7b675c);
  B.addCyl(-S * 0.24 + 5.4, -S * 0.36, 2.1, 13, 0x7b675c);
  // 储罐区（东北）
  for (let i = 0; i < 4; i++) B.addCyl(S * 0.16 + (i % 2) * 7.6, -S * 0.32 + Math.floor(i / 2) * 8.2, 3.1, 7, i % 2 ? 0x8b9296 : 0x7f878c);
  B.addBox(S * 0.2, -S * 0.27, 13, 1.2, 0.9, steel, { kind: 'wall' });
  // 高架传送带廊（南侧，柱列 + 顶部连廊）
  for (let i = 0; i < 4; i++) B.addCyl(-S * 0.34 + i * 9, S * 0.3, 0.5, 4.4, 0x4d4a44);
  B.addBox(-S * 0.34 + 13.5, S * 0.3, 29, 2.6, 0.8, 0x55504a, { y: 4.4, kind: 'wall' });
  // 集装箱堆场（中部偏东南）
  for (let i = 0; i < 8; i++) {
    const x = -S * 0.07 + (i % 4) * 7.2, z = S * 0.22 - Math.floor(i / 4) * 6.8;
    B.addContainer(x, z, 3.4, 6.8, 3.2, CON_COLORS[(i + 1) % CON_COLORS.length]);
    if (i % 3 === 0) B.addContainer(x, z, 3.4, 6.8, 3.2, CON_COLORS[(i + 3) % CON_COLORS.length], { y: 3.2, noCollide: true });
  }
  // 零散料箱 / 沙袋掩体：厂区主通道与堆场边固定点位（落位检测，不压厂房 / 储罐 / 集装箱）
  const factoryCrates = [[-S * 0.02, -S * 0.12], [S * 0.08, -S * 0.08], [-S * 0.3, S * 0.1], [-S * 0.32, -S * 0.02], [S * 0.28, S * 0.06],
    [S * 0.3, -S * 0.14], [S * 0.02, S * 0.38], [S * 0.34, S * 0.36], [-S * 0.06, -S * 0.26], [S * 0.24, 0.4 * S]];
  for (const c of factoryCrates) B.tryCrate(c[0], c[1], 2.2, 2.0, 0x6b5a3c);
  const factoryBags = [[-S * 0.08, -S * 0.3, 5.5, false], [S * 0.2, -S * 0.14, 5, false], [-S * 0.32, S * 0.02, 5, true], [S * 0.34, S * 0.12, 5, true],
    [-S * 0.18, S * 0.22, 5, false], [S * 0.16, S * 0.4, 5, false]];
  for (const b of factoryBags) B.trySandbag(b[0], b[1], b[2], 1.15, b[3]);
}

/* 落日海岛：别墅 + 栈桥 + 椰林 + 礁石 + 瞭望塔 */
function layIsland(B, S, R) {
  const wood = 0x7a5a3a, roof = 0xb85c3a, sand = 0xe0cfa2;
  // 中央度假别墅（四面开门）
  B.addRoom(0, 0, 24, 16, 5.6, 0xe9dcc0, { n: true, s: true, w: true, e: true }, 0.7);
  B.addBox(0, 0, 24, 16, 0.22, 0xc9b892, { kind: 'floor' });
  B.addBox(0, 0, 24.8, 16.8, 0.45, roof, { y: 5.6, noCollide: true });
  B.addCrate(-7, -3, 2.0, 2.0, wood); B.addCrate(7, 3.5, 2.2, 2.0, wood);
  // 栈桥（南侧，通往浅滩）
  B.addBox(0, S * 0.34, 7, S * 0.24, 0.5, 0x8a6a44, { noCollide: true });
  for (let i = 0; i < 5; i++) {
    B.addCyl(-3.3, S * 0.26 + i * 3.6, 0.35, 1.3, 0x5d452c);
    B.addCyl(3.3, S * 0.26 + i * 3.6, 0.35, 1.3, 0x5d452c);
  }
  // 小木屋（西南 / 正北）
  B.addRoom(-S * 0.32, S * 0.2, 10, 9, 4.2, wood, { e: true, n: true }, 0.6);
  B.addBox(-S * 0.32, S * 0.2, 10.5, 9.5, 0.35, roof, { y: 4.2, noCollide: true });
  B.addRoom(S * 0.1, -S * 0.34, 11, 8, 4.2, wood, { s: true, w: true }, 0.6);
  B.addBox(S * 0.1, -S * 0.34, 11.5, 8.5, 0.35, roof, { y: 4.2, noCollide: true });
  // 瞭望塔（西北内侧）
  const tx = -S * 0.12, tz = -S * 0.36;
  B.addBox(tx, tz, 1.0, 1.0, 6.2, 0x6d5a40);
  B.addBox(tx, tz, 4.6, 4.6, 0.4, 0x8a6a44, { y: 6.2 });
  B.addBox(tx, tz, 4.6, 0.35, 1.3, 0x9c7a50, { y: 6.6 });
  // 搁浅小船残骸
  B.addBox(-S * 0.14, S * 0.36, 12, 4.2, 2.4, 0x5d6a70);
  B.addBox(-S * 0.14, S * 0.36, 11.4, 4.2, 0.25, 0x33424c, { y: 2.4, noCollide: true });
  B.addBox(-S * 0.14 - 3, S * 0.36, 1.4, 3.0, 1.6, 0xc9cfd2, { y: 2.6, noCollide: true });
  // 第 22 批：北侧椰林旁补建一栋门朝南北的岛民小屋（带窗洞 / 屋顶），与别墅 / 木屋连成建筑群
  if (B.rectFree(26, -20, 8.4, 5.6, 1.2)) B.addBuilding({ x: 26, z: -20, w: 8.4, d: 5.6, h: 4.4, color: 0xe9dcc0, roof: 0xb85c3a, floor: 0xc9b892, doors: { w: true, n: true }, winW: 2.0 });
  // 沙滩矮墙掩体：环岛主路两侧对称布点（落位检测，不压别墅 / 栈桥 / 木屋）
  const isleWalls = [[-S * 0.3, -S * 0.08, 5, 1.8, 1.5], [S * 0.3, -S * 0.1, 5, 1.8, 1.5], [-S * 0.32, S * 0.34, 5, 1.8, 1.4], [S * 0.32, S * 0.32, 5, 1.8, 1.5],
    [-S * 0.04, -S * 0.24, 4.5, 1.8, 1.4], [S * 0.04, -S * 0.24, 4.5, 1.8, 1.4], [-S * 0.36, S * 0.02, 4.5, 1.8, 1.4], [S * 0.36, S * 0.06, 4.5, 1.8, 1.4]];
  for (const w of isleWalls) if (B.rectFree(w[0], w[1], w[2], w[3], 1.4)) B.addBox(w[0], w[1], w[2], w[3], w[4], sand, { kind: 'snow' });
  // 礁石：环岛外圈固定 10 块（圆柱碰撞）
  const isleRocks = [[-0.42, 0.06, 1.6], [0.42, 0.1, 1.7], [-0.3, -0.42, 1.5], [0.3, -0.42, 1.6], [-0.44, 0.3, 1.4], [0.44, 0.34, 1.5],
    [-0.18, 0.44, 1.4], [0.2, 0.44, 1.3], [-0.42, -0.26, 1.4], [0.42, -0.3, 1.5]];
  for (const r of isleRocks) B.tryCyl(r[0] * S, r[1] * S, r[2], 2.0, 0x6b6f72);
  // 椰林：外圈行道椰树（固定点位）
  const islePalms = [[-0.43, -0.12], [-0.43, 0.16], [0.43, -0.14], [0.43, 0.2], [-0.18, -0.43], [0.0, -0.43], [0.2, -0.43], [-0.2, 0.43], [0.22, 0.43],
    [-0.34, -0.32], [0.34, -0.32], [-0.34, 0.34], [0.34, 0.34], [0.16, 0.24]];
  for (const p of islePalms) B.tryTree(p[0] * S, p[1] * S, 4.2, 1.8, 0x4f7a3a);
  // 沙袋：别墅四周 + 码头入口（固定点位）
  const isleBags = [[-13.5, -5, 5, true], [13.5, 5, 5, true], [-8, -11.5, 5, false], [8, 11.5, 5, false], [-2.5, S * 0.25, 5, true], [2.5, S * 0.25, 5, true]];
  for (const b of isleBags) B.trySandbag(b[0], b[1], b[2], 1.1, b[3]);
}

/* 霓虹夜城：十字街区 + 霓虹招牌 + 路灯 + 车辆掩体 */
function layNight(B, S, R) {
  const bld = 0x2a3038, bld2 = 0x343b45;
  const neon = (c) => mat(c, { emissive: c, ei: 0.95 });
  // 四栋街区建筑（各留门洞）
  B.addRoom(-S * 0.2, -S * 0.18, 13, 12, 8.5, bld, { s: true, e: true }, 0.75);
  B.addRoom(S * 0.2, S * 0.19, 13, 12, 8.5, bld2, { n: true, w: true }, 0.75);
  B.addRoom(S * 0.18, -S * 0.2, 12, 11, 7.5, bld2, { s: true, w: true }, 0.75);
  B.addRoom(-S * 0.19, S * 0.2, 12, 11, 7.5, bld, { n: true, e: true }, 0.75);
  [[-S * 0.2, -S * 0.18], [S * 0.2, S * 0.19], [S * 0.18, -S * 0.2], [-S * 0.19, S * 0.2]].forEach((b, i) => {
    B.addBox(b[0], b[1], 13.2, 12.2, 0.4, 0x1e232a, { y: i < 2 ? 8.5 : 7.5, noCollide: true });
    B.addCrate(b[0] + 3.2, b[1] - 2.6, 1.8, 1.8, 0x3d3a36);
    B.addCrate(b[0] - 3.4, b[1] + 2.8, 2.0, 1.8, 0x3d3a36);
  });
  // 第 22 批：南北街口各补一栋带门窗 / 屋顶的正规商铺（避开四栋街区楼与左右出生走廊）
  [[7, -S * 0.386 + 0.6, 0x343b45, { n: true, e: true }], [-7, S * 0.386 - 0.6, 0x2a3038, { s: true, w: true }]].forEach(b => {
    if (B.rectFree(b[0], b[1], 9, 6.2, 1.4)) B.addBuilding({ x: b[0], z: b[1], w: 9, d: 6.2, h: 4.8, color: b[2], roof: 0x1e232a, floor: 0x3b424c, doors: b[3] });
  });
  // 中央喷泉广场
  B.addCyl(0, 0, 2.0, 1.15, 0x4a5058);
  B.addCyl(0, 0, 1.3, 1.7, 0x5d6772, { noCollide: true });
  B.addBox(0, 0, 9, 9, 0.08, 0x3b424c, { kind: 'floor', noCollide: true });
  // 第 108 批：霓虹灯牌整体离开墙面 0.08m（原灯牌前表面与墙体外面完全共面 → 整面墙闪烁 z-fighting）
  // 墙面外皮：bld1(13×12) 北/东 ±6.875 / ±6.375；bld2(13×12) 南/西 ±6.375 / ±6.875；bld3/4(12×11) 外墙 ±6.375 / ±5.875
  const signGap = 0.08;
  const signs = [
    [-S * 0.2, -S * 0.18 - 6.375 - 0.175 - signGap, 7, 0.35, 1.4, 0xff3da6],
    [-S * 0.2 + 6.875 + 0.175 + signGap, -S * 0.18, 0.35, 6.5, 1.6, 0x30e0ff],
    [S * 0.2, S * 0.19 + 6.375 + 0.175 + signGap, 7.5, 0.35, 1.4, 0xffc040],
    [S * 0.2 - 6.875 - 0.175 - signGap, S * 0.19, 0.35, 7, 1.6, 0x4dff9a],
    [S * 0.18 - 6.375 - 0.175 - signGap, -S * 0.2, 0.35, 6.5, 1.5, 0xff5a3c],
    [S * 0.18, -S * 0.2 - 5.875 - 0.175 - signGap, 6.5, 0.35, 1.3, 0xb46bff],
    [-S * 0.19 + 6.375 + 0.175 + signGap, S * 0.2, 0.35, 6.2, 1.5, 0x30e0ff],
    [-S * 0.19, S * 0.2 + 5.875 + 0.175 + signGap, 6.5, 0.35, 1.3, 0xff3da6]
  ];
  signs.forEach((q, i) => {
    const m = new THREE.Mesh(UNIT_BOX, neon(q[5]));
    m.scale.set(q[2], q[4], q[3]); m.position.set(q[0], q[1] < 0 ? 4.6 : 4.4, q[1]);
    B.group.add(m);
  });
  // 街道路灯
  const lamps = [[-10, 0], [10, 0], [0, -9], [0, 9], [-S * 0.36, -S * 0.34], [S * 0.36, S * 0.34], [-S * 0.34, S * 0.34], [S * 0.34, -S * 0.34]];
  lamps.forEach((l, i) => {
    B.addCyl(l[0], l[1], 0.2, 4.6, 0x22272e);
    const m = new THREE.Mesh(UNIT_BOX, neon(i % 2 ? 0xffd28a : 0xbfe6ff));
    m.scale.set(0.9, 0.22, 0.9); m.position.set(l[0], 4.75, l[1]); B.group.add(m);
  });
  // 路边车辆掩体
  const cars = [[-S * 0.05, -9, 0x8a3d3a], [S * 0.05, 9.5, 0x2f5f7a], [-9.5, S * 0.06, 0x4a5240], [10, -S * 0.05, 0x6b6f75]];
  cars.forEach(c => {
    B.addBox(c[0], c[1], 2.0, 4.4, 1.25, c[2], { kind: 'crate' });
    B.addBox(c[0], c[1] + 0.25, 1.8, 2.2, 0.62, 0x1b2128, { y: 1.25, noCollide: true });
  });
  // 垃圾箱 / 货柜 / 掩体：固定四街 + 外圈点位（不再随机压进街区建筑）
  const nightBoxes = [[-S * 0.2, -S * 0.37], [S * 0.2, S * 0.37], [-S * 0.36, S * 0.05], [S * 0.36, -S * 0.05], [-S * 0.36, -S * 0.08], [S * 0.36, S * 0.08]];
  for (const b of nightBoxes) if (B.rectFree(b[0], b[1], 2.4, 4.6, 1.3)) B.addContainer(b[0], b[1], 2.4, 4.6, 2.4, CON_COLORS[Math.abs(Math.round(b[0] + b[1])) % CON_COLORS.length]);
  const nightBags = [[-S * 0.1, 0, 4.5, true], [S * 0.1, 0, 4.5, true], [0, -S * 0.13, 4.5, false], [0, S * 0.13, 4.5, false],
    [-S * 0.3, -S * 0.03, 4, false], [S * 0.3, 0.03 * S, 4, false], [-S * 0.08, -S * 0.36, 4, false], [S * 0.08, S * 0.36, 4, false]];
  for (const b of nightBags) B.trySandbag(b[0], b[1], b[2], 1.15, b[3]);
  const nightCrates = [[-S * 0.2, -S * 0.08], [S * 0.2, S * 0.08], [-S * 0.08, -S * 0.2], [S * 0.08, S * 0.2], [-S * 0.32, S * 0.16], [S * 0.32, -0.16 * S],
    [-S * 0.14, S * 0.34], [S * 0.14, -S * 0.34]];
  for (const c of nightCrates) B.tryCrate(c[0], c[1], 2.0, 1.8, 0x3f3b36);
}

/* ============ 第二批扩展地图（10 张） ============ */
/* 1. 晴空机场：航站楼 + 塔台 + 两架迫降客机 + 行李车阵 */
function layAirport(B, S, R) {
  const wall = 0x9fb2c2, glass = 0x5d86a3, floor = 0x8b969e;
  B.addRoom(0, 0, 28, 16, 6.5, wall, { n: true, s: true, w: true, e: true }, 0.8);
  B.addBox(0, 0, 28, 16, 0.24, floor, { kind: 'floor' });
  B.addBox(0, 0, 28.8, 16.8, 0.5, 0x54626e, { y: 6.5, noCollide: true });
  for (let i = 0; i < 4; i++) B.addBox(-9 + i * 6, -6.4, 3.6, 1.6, 1.5, 0x6f5a3e, { kind: 'crate' }); // 值机柜台
  B.addBox(0, 5.5, 10, 1.4, 1.3, 0x6f5a3e, { kind: 'crate' });
  for (let i = 0; i < 6; i++) B.addPillar(-10 + (i % 3) * 10, i < 3 ? -2 : 2.4, 0.5, 6.2);
  // 塔台
  const tx = -S * 0.3, tz = -S * 0.32;
  B.addCyl(tx, tz, 2.2, 14, 0xb7c2ca);
  B.addBox(tx, tz, 6.2, 6.2, 2.4, 0x5d86a3, { y: 14 });
  B.addBox(tx, tz, 6.8, 6.8, 0.5, 0x4f5b66, { y: 16.4, noCollide: true });
  // 两架迫降客机残骸
  [[S * 0.27, -S * 0.3, 0xd9dfe4, 0x3a6ea5], [S * 0.3, S * 0.26, 0xc9d3da, 0xb54a3a]].forEach((a, i) => {
    B.addBox(a[0], a[1], 22, 3.6, 3.4, a[2], { kind: 'container' });
    B.addBox(a[0] - 2, a[1] + 5.2, 7, 7, 0.5, a[2], { y: 1.3 });      // 机翼
    B.addBox(a[0] - 2, a[1] - 5.2, 7, 7, 0.5, a[2], { y: 1.3 });
    B.addBox(a[0] + 10.2, a[1], 2.2, 1.0, 4.6, a[3], { kind: 'wall' }); // 尾翼
  });
  // 行李拖车 / 货物：停机坪两侧规则列（落位检测，不压航站楼 / 客机）
  const airCrates = [[-S * 0.3, -S * 0.1], [-S * 0.26, S * 0.02], [-S * 0.32, S * 0.14], [-S * 0.18, S * 0.34], [-S * 0.34, 0.04], [S * 0.02, S * 0.26],
    [S * 0.02, -S * 0.26], [-S * 0.12, S * 0.32], [S * 0.3, S * 0.36], [S * 0.34, S * 0.2]];
  for (const c of airCrates) B.tryCrate(c[0], c[1], 2.1, 1.8, 0x6e7f8c);
  const airBags = [[-S * 0.2, -S * 0.16, 5, false], [-S * 0.2, S * 0.18, 5, false], [-S * 0.34, S * 0.06, 4.5, true], [-S * 0.04, S * 0.2, 5, false],
    [-S * 0.04, -S * 0.2, 5, false], [-S * 0.26, -S * 0.3, 4.5, false]];
  for (const b of airBags) B.trySandbag(b[0], b[1], b[2], 1.12, b[3]);
}
/* 2. 废弃学院：主教学楼 + 东西厢楼 + 体育馆 + 中央广场 */
function laySchool(B, S, R) {
  const brick = 0x9a6b55, wall2 = 0xb8a68c, floor = 0x8a8072;
  B.addRoom(0, -S * 0.27, 32, 10, 7, brick, { s: true, e: true }, 0.7);
  B.addBox(0, -S * 0.27, 32, 10, 0.22, floor, { kind: 'floor' });
  B.addRoom(-S * 0.2, S * 0.08, 8, 18, 6.5, wall2, { e: true, n: true }, 0.65);
  B.addRoom(S * 0.2, S * 0.08, 8, 18, 6.5, wall2, { w: true, n: true }, 0.65);
  B.addRoom(0, S * 0.3, 20, 10, 5.2, 0x7b8891, { n: true }, 0.65); // 体育馆
  B.addBox(0, 0, 12, 12, 0.16, 0x9c9484, { kind: 'floor', noCollide: true });
  B.addCyl(0, 0, 0.35, 7, 0x9aa3aa); // 旗杆
  B.addBox(0, 0, 3, 3, 0.6, 0x8a8274, { kind: 'crate' });
  for (let i = 0; i < 4; i++) { B.addCrate(-10 + (i % 2) * 20, -6 + Math.floor(i / 2) * 12, 2.0, 1.6, 0x7a6a52); }
  // 第 22 批：体育馆南侧新建一栋门朝北 / 东的传达室兼器材室（带窗洞 / 屋顶），补齐南侧建筑群
  if (B.rectFree(0, 30.6, 9, 4.8, 1.1)) B.addBuilding({ x: 0, z: 30.6, w: 9, d: 4.8, h: 4.2, color: 0xa5765d, roof: 0x6f4a3a, floor: 0x8a8072, doors: { e: true, w: true }, winW: 1.8 });
  // 沙袋：广场四边 + 校门通道固定点位（落位检测）
  const schoolBags = [[-7, 0, 4.5, true], [7, 0, 4.5, true], [0, -7, 4.5, false], [0, 7, 4.5, false],
    [-S * 0.12, S * 0.18, 5, false], [S * 0.12, S * 0.16, 5, false], [-S * 0.06, -S * 0.18, 5, false], [S * 0.08, -S * 0.18, 5, false]];
  for (const b of schoolBags) B.trySandbag(b[0], b[1], b[2], 1.15, b[3]);
  // 树：校园外圈规则行道树（固定点位）
  const schoolTrees = [[-0.42, -0.1], [-0.42, 0.06], [0.42, -0.08], [0.42, 0.1], [-0.2, -0.42], [0.0, -0.42], [0.2, -0.42], [-0.24, 0.42], [0.02, 0.42], [0.26, 0.42]];
  for (const p of schoolTrees) B.tryTree(p[0] * S, p[1] * S, 3.4, 1.7, 0x4a6b35);
}
/* 3. 采石场：阶梯岩台 + 龙门吊 + 碎石堆 + 工棚 */
function layQuarry(B, S, R) {
  const rock = 0xa59680, rock2 = 0x8b7d68, dust = 0xb8a88e;
  for (let i = 0; i < 4; i++) {
    const x = -S * 0.16 + i * 10.5, z = -S * 0.18 + (i % 2) * 4;
    B.addBox(x, z, 12, 3.2, 2.6 + (i % 2), rock, { kind: 'wall' });
    B.addBox(x + 2, z + 9, 9, 3.0, 1.8 + ((i + 1) % 2), rock2, { kind: 'wall' });
  }
  // 中央岩台
  B.addBox(0, S * 0.08, 16, 8, 4.2, rock2);
  B.addBox(0, S * 0.08, 10, 6, 0.8, rock, { y: 4.2, noCollide: true });
  // 龙门吊
  B.addCyl(-S * 0.3, S * 0.3, 0.7, 12, 0xc2a13c); B.addCyl(-S * 0.3 + 12, S * 0.3, 0.7, 12, 0xc2a13c);
  B.addBox(-S * 0.3 + 6, S * 0.3, 14, 1.4, 1.2, 0xc2a13c, { y: 12, noCollide: true });
  // 工棚
  B.addRoom(-S * 0.19, -S * 0.19, 11, 9, 4.2, 0x7d6a4e, { e: true, s: true }, 0.6);
  // 碎石堆 / 石块 / 料箱 / 沙袋：采石场外圈与台阶脚固定点位（落位检测，不压岩台 / 工棚 / 龙门吊）
  const quarryRocks = [[-0.4, 0.06, 1.5], [0.4, -0.06, 1.6], [-0.38, -0.34, 1.4], [0.38, 0.34, 1.5], [-0.12, 0.42, 1.4], [0.16, 0.42, 1.3],
    [-0.24, -0.42, 1.5], [0.26, -0.4, 1.4], [0.42, 0.16, 1.3], [-0.42, 0.24, 1.4]];
  for (const r of quarryRocks) B.tryCyl(r[0] * S, r[1] * S, r[2], 2.0, dust);
  const quarryCrates = [[-S * 0.08, -S * 0.06], [S * 0.08, S * 0.22], [-S * 0.3, S * 0.1], [S * 0.3, -S * 0.16], [0.02 * S, -S * 0.3], [-S * 0.2, 0.02 * S], [S * 0.2, 0.32 * S], [-S * 0.06, S * 0.38]];
  for (const c of quarryCrates) B.tryCrate(c[0], c[1], 2.2, 2.0, 0x6f6047);
  const quarryBags = [[-S * 0.1, -S * 0.32, 5, false], [S * 0.12, -S * 0.1, 5, false], [-S * 0.34, -0.16 * S, 5, true], [S * 0.34, 0.14 * S, 5, true], [-S * 0.04, 0.36 * S, 5, true], [S * 0.1, 0.06 * S, 4.5, false]];
  for (const b of quarryBags) B.trySandbag(b[0], b[1], b[2], 1.2, b[3]);
}
/* 4. 地下掩体：外廊 + 十字甬道 + 立柱大厅 + 侧舱 */
function layBunker(B, S, R) {
  const c = 0x555e63, c2 = 0x464f54, floor = 0x4f575c;
  B.addRoom(0, 0, S * 0.52, S * 0.44, 5.2, c, { n: true, s: true, w: true, e: true }, 0.9);
  B.addBox(0, 0, S * 0.52, S * 0.44, 0.16, floor, { kind: 'floor' });
  // 十字内墙（留过道）
  B.addWallX(-S * 0.2, -3.2, -S * 0.1, 4.6, 0.7, c2); B.addWallX(3.2, S * 0.2, -S * 0.1, 4.6, 0.7, c2);
  B.addWallX(-S * 0.2, -3.2, S * 0.1, 4.6, 0.7, c2); B.addWallX(3.2, S * 0.2, S * 0.1, 4.6, 0.7, c2);
  B.addWallZ(-S * 0.16, -2.4, -S * 0.064, 4.6, 0.7, c2); B.addWallZ(2.4, S * 0.16, -S * 0.064, 4.6, 0.7, c2); // 立柱大厅
  B.addWallZ(-S * 0.16, -2.4, S * 0.064, 4.6, 0.7, c2); B.addWallZ(2.4, S * 0.16, S * 0.064, 4.6, 0.7, c2);
  for (let i = 0; i < 8; i++) B.addPillar(-6 + (i % 4) * 4, i < 4 ? -3.4 : 3.4, 0.45, 4.4);
  // 四角补给舱（实心掩体，避开出生走廊）
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(q => {
    B.addBox(q[0] * S * 0.19, q[1] * S * 0.15, 6.5, 4.6, 2.6, q[0] * q[1] > 0 ? c2 : 0x5d6a62, { kind: 'crate' });
    B.addSandbag(q[0] * S * 0.19 + 4.2, q[1] * S * 0.15, 4.5, 1.2, true);
  });
  // 第 22 批：补给箱 / 屏障改为沿十字甬道四象限对称排布（落位检测，不堵门 / 不压内墙 / 不压补给舱）
  const bunkerCrates = [[-9.5, -4.6, 2.4, 1.8], [9.5, -4.6, 2.4, 1.8], [-9.5, 4.6, 2.4, 1.8], [9.5, 4.6, 2.4, 1.8],
    [-2.1, -5.4, 2.0, 1.6], [2.1, 5.4, 2.0, 1.6], [-2.1, 5.0, 2.0, 1.6], [2.1, -5.0, 2.0, 1.6]];
  for (let i = 0; i < bunkerCrates.length; i++) {
    const b = bunkerCrates[i];
    if (B.rectFree(b[0], b[1], b[2], b[3], 1.1)) B.addBox(b[0], b[1], b[2], b[3], b[3], i % 2 ? 0x60696e : 0x4b5d4e, { kind: 'crate' });
  }
  const bunkerBags = [[-1.9, -5.2, 3.6, true], [1.9, 5.2, 3.6, true], [-11, 5.2, 4, true], [11, -5.2, 4, true], [0, -S * 0.27, 5, false], [0, S * 0.27, 5, false]];
  for (const b of bunkerBags) B.trySandbag(b[0], b[1], b[2], 1.15, b[3]);
}
/* 5. 葡萄庄园：成排葡萄架 + 农舍 + 谷仓 + 筒仓 + 酒桶 */
function layVineyard(B, S, R) {
  const wood = 0x7a5a3c, post = 0x5e4630, leaf = 0x4c7a34, stone = 0xb0a184;
  // 农舍（西北侧）与谷仓（东南侧）
  const fx = -S * 0.188, fz = -S * 0.2, bx = S * 0.185, bz = S * 0.2;
  B.addRoom(fx, fz, 12, 11, 5.6, stone, { e: true, s: true }, 0.65);
  B.addBox(fx, fz, 12.6, 11.6, 0.4, 0xa2502f, { y: 5.6, noCollide: true });
  B.addRoom(bx, bz, 12, 11, 6.2, wood, { w: true, n: true }, 0.65);
  B.addBox(bx, bz, 12.6, 11.6, 0.4, 0x5d4630, { y: 6.2, noCollide: true });
  // 筒仓
  B.addCyl(bx - 8.5, bz + 1, 2.2, 11, 0xc2b08e); B.addCyl(bx - 8.5, bz + 1, 2.4, 1.2, 0x8f7d5c, { y: 11, noCollide: true });
  // 葡萄架（南北成行，每行中间留过道）
  for (let r = 0; r < 6; r++) {
    const x = -S * 0.2 + r * 6.2;
    if (r === 2 || r === 3) continue;
    for (let k = 0; k < 3; k++) {
      const z = -S * 0.16 + k * 9.5;
      B.addBox(x, z, 1.6, 7.2, 1.9, leaf, { kind: 'crate' });
      B.addCyl(x, z - 3.8, 0.16, 2.3, post, { noCollide: true });
      B.addCyl(x, z + 3.8, 0.16, 2.3, post, { noCollide: true });
    }
  }
  // 酒桶：沿农舍 / 谷仓外墙与庄园主路固定点位（圆柱碰撞，落位检测）
  const vineBarrels = [[fx + 7.6, fz - 3.5], [fx + 7.6, fz + 3], [bx - 7.3, bz - 3], [bx - 7.3, bz + 3],
    [-S * 0.06, -S * 0.24], [S * 0.06, S * 0.26], [-S * 0.3, S * 0.06], [S * 0.3, -S * 0.04]];
  for (const b of vineBarrels) B.tryCyl(b[0], b[1], 0.5, 1.2, 0x8a5a32);
  // 树：庄园外圈规则树带（固定点位）
  const vineTrees = [[-0.43, -0.1], [-0.43, 0.08], [0.43, -0.08], [0.43, 0.1], [-0.1, -0.43], [0.08, -0.43], [-0.08, 0.43], [0.1, 0.43], [-0.24, -0.41], [0.24, 0.41]];
  for (const p of vineTrees) B.tryTree(p[0] * S, p[1] * S, 3.4, 1.8, 0x3f6a32);
  // 沙袋：庄园主路两侧固定点位
  const vineBags = [[0, -S * 0.12, 5, false], [0, S * 0.12, 5, false], [-S * 0.13, -S * 0.02, 4.5, true], [S * 0.13, S * 0.02, 4.5, true], [-S * 0.06, S * 0.32, 4.5, false], [S * 0.06, -S * 0.32, 4.5, false]];
  for (const b of vineBags) B.trySandbag(b[0], b[1], b[2], 1.12, b[3]);
}
/* 6. 货运码头：两艘货轮 + 岸桥 + 货柜列 + 堆场仓库 */
function layDocks(B, S, R) {
  const conc = 0x77828a, steel = 0x4f6b7a;
  B.addBox(0, -S * 0.34, S * 0.62, 0.22, 0.06, conc, { kind: 'floor', noCollide: true });
  B.addBox(0, S * 0.34, S * 0.62, 0.22, 0.06, conc, { kind: 'floor', noCollide: true });
  // 两艘货轮（泊位在南北边缘）
  [[-S * 0.1, -S * 0.38, 0x3d5666], [S * 0.12, S * 0.38, 0x6b3a3a]].forEach(s => {
    B.addBox(s[0], s[1], 26, 6.4, 5.2, s[2], { kind: 'container' });
    B.addBox(s[0] + 9, s[1], 5, 4.6, 3.4, 0xcfd6da, { y: 5.2, kind: 'crate' });
    B.addBox(s[0] - 6, s[1], 9, 4.2, 2.6, 0x8a6a3a, { y: 5.2, kind: 'crate' });
    B.addBox(s[0] + 2, s[1], 7, 4.0, 2.4, 0x3a7a6a, { y: 5.2, kind: 'crate' });
  });
  // 岸桥（东西各一座）
  [-S * 0.3, S * 0.3].forEach((x, i) => {
    B.addBox(x, -S * 0.16, 1.4, 1.4, 13, 0xd8a53a); B.addBox(x, -S * 0.16 + 9, 1.4, 1.4, 13, 0xd8a53a);
    B.addBox(x, -S * 0.16 + 4.5, 1.6, 13, 1.4, 0xd8a53a, { y: 13, noCollide: true });
  });
  // 货柜列（中央）
  for (let i = 0; i < 12; i++) {
    const x = -S * 0.2 + (i % 4) * 9.2, z = -S * 0.1 + Math.floor(i / 4) * 7.4;
    B.addContainer(x, z, 8.4, 3.4, 3.2, CON_COLORS[(i + 2) % CON_COLORS.length]);
    if (i % 4 === 1) B.addContainer(x, z, 8.4, 3.4, 3.2, CON_COLORS[(i + 4) % CON_COLORS.length], { y: 3.2, noCollide: true });
  }
  // 仓库
  B.addRoom(-S * 0.135, S * 0.2, 18, 12, 6, steel, { n: true, e: true }, 0.7);
  // 货箱 / 缆桩 / 沙袋：货柜列端头与南北码头沿固定点位（不再随机压船 / 堆场）
  const dockCrates = [[-S * 0.34, -S * 0.24], [-S * 0.4, -S * 0.06], [-S * 0.36, S * 0.1], [-S * 0.02, S * 0.1], [S * 0.02, -S * 0.1], [S * 0.22, S * 0.12],
    [S * 0.36, S * 0.04], [S * 0.4, -S * 0.1], [-S * 0.04, -S * 0.22], [S * 0.04, S * 0.22], [-S * 0.32, S * 0.28]];
  for (const c of dockCrates) B.tryCrate(c[0], c[1], 2.2, 2.0, 0x7a643f);
  const dockBollards = [[-0.4, -0.29], [-0.2, -0.29], [0.0, -0.29], [0.2, -0.29], [0.4, -0.29], [-0.4, 0.29], [-0.2, 0.29], [0.0, 0.29], [0.2, 0.29], [0.4, 0.29]];
  for (const p of dockBollards) B.tryCyl(p[0] * S, p[1] * S, 0.32, 0.9, 0x3e4448);
  const dockBags = [[-S * 0.05, -S * 0.02, 5, false], [S * 0.08, S * 0.04, 5, false], [-S * 0.3, S * 0.06, 4.5, true], [S * 0.3, -S * 0.08, 4.5, true], [-S * 0.12, -S * 0.26, 5, false], [S * 0.12, S * 0.28, 5, false]];
  for (const b of dockBags) B.trySandbag(b[0], b[1], b[2], 1.12, b[3]);
}
/* 7. 古城遗迹：双环石柱阵 + 中央祭坛 + 方尖碑 + 断墙 */
function layRuins(B, S, R) {
  const stone = 0xb9a57e, stone2 = 0xa08c66, dark = 0x8a7856;
  // 中央祭坛（阶梯）
  B.addBox(0, 0, 12, 12, 0.5, dark, { kind: 'floor' });
  B.addBox(0, 0, 8.4, 8.4, 0.5, stone2, { y: 0.5, kind: 'floor' });
  B.addBox(0, 0, 4.2, 4.2, 1.8, stone);
  // 双环石柱阵
  for (let ring = 0; ring < 2; ring++) {
    const rad = S * (ring ? 0.34 : 0.21), n = ring ? 16 : 12;
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU + (ring ? 0.2 : 0);
      const x = Math.cos(a) * rad, z = Math.sin(a) * rad;
      B.addPillar(x, z, ring ? 0.75 : 0.62, ring ? 7.2 : 6.0);
      if (i % 4 === 0) B.addBox(x, z + 2.6, ring ? 5.2 : 4.2, 0.8, 2.2, stone2, { kind: 'wall' });
    }
  }
  // 四角方尖碑
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(q => {
    B.addBox(q[0] * S * 0.4, q[1] * S * 0.4, 1.8, 1.8, 9.5, stone);
    B.addCone(q[0] * S * 0.4, q[1] * S * 0.4, 1.0, 1.8, 0xd9c690, 9.5);
  });
  // 第 22 批：外环东北 / 西南各一座石砌神庙配殿（正交石墙 + 门洞 + 窗洞 + 石板屋顶）
  if (B.rectFree(17, 29.2, 8, 6, 1.2)) B.addBuilding({ x: 17, z: 29.2, w: 8, d: 6, h: 4.4, color: 0xc9b48a, roof: 0x8f7a56, floor: 0xb09a72, doors: { w: true, s: true }, winW: 1.9 });
  if (B.rectFree(-17, -29.2, 8, 6, 1.2)) B.addBuilding({ x: -17, z: -29.2, w: 8, d: 6, h: 4.4, color: 0xbfa97f, roof: 0x8f7a56, floor: 0xb09a72, doors: { e: true, n: true }, winW: 1.9 });
  // 断墙：四向轴线 + 四角回廊残垣，全部正交对称（落位检测，不压石柱阵 / 祭坛）
  const ruinWalls = [[-S * 0.276, 0, 1.4, 5.2, 2.4, true], [S * 0.276, 0, 1.4, 5.2, 2.4, true], [0, -S * 0.276, 5.2, 1.4, 2.4, false], [0, S * 0.276, 5.2, 1.4, 2.4, false],
    [-0.2 * S, -0.2 * S, 4.4, 1.2, 2.0, false], [0.2 * S, -0.2 * S, 4.4, 1.2, 2.0, false], [-0.2 * S, 0.2 * S, 4.4, 1.2, 2.0, false], [0.2 * S, 0.2 * S, 4.4, 1.2, 2.0, false]];
  for (const w of ruinWalls) if (B.rectFree(w[0], w[1], w[2], w[3], 1.1)) B.addBox(w[0], w[1], w[2], w[3], w[4], w[5] ? stone : stone2, { kind: 'wall' });
  // 碎石柱：外圈固定 8 处（圆柱碰撞）
  const ruinRocks = [[-0.4, 0.1, 1.4], [0.4, -0.1, 1.5], [-0.38, -0.32, 1.3], [0.38, 0.32, 1.4], [-0.08, 0.42, 1.3], [0.1, 0.42, 1.4], [-0.24, -0.42, 1.4], [0.24, -0.42, 1.3]];
  for (const r of ruinRocks) B.tryCyl(r[0] * S, r[1] * S, r[2], 1.5, dark);
  // 沙袋：祭坛四门外侧固定点位
  const ruinBags = [[-6.2, 6.2, 4.5, false], [6.2, -6.2, 4.5, false], [-6.2, -6.2, 4.5, true], [6.2, 6.2, 4.5, true], [-S * 0.14, 0, 4.5, true], [S * 0.14, 0, 4.5, true]];
  for (const b of ruinBags) B.trySandbag(b[0], b[1], b[2], 1.15, b[3]);
}
/* 8. 核电站：反应堆穹顶 + 两座冷却塔 + 汽轮机厂房 + 管线 */
function layReactor(B, S, R) {
  const conc = 0x8e9599, steel = 0x5e6a72, pipe = 0x4a7a86, hazard = 0xc2a13c;
  // 反应堆安全壳
  B.addCyl(0, 0, 6.2, 10, conc);
  B.addCyl(0, 0, 6.6, 1.2, steel, { y: 10, noCollide: true });
  B.addBox(0, 0, 15, 15, 0.3, 0x6c7378, { kind: 'floor', noCollide: true });
  // 冷却塔（西北 / 东北）
  [[-S * 0.3, -S * 0.3], [S * 0.3, -S * 0.3]].forEach(p => {
    B.addCyl(p[0], p[1], 5.2, 13, 0xb3bcc0);
    B.addCyl(p[0], p[1], 4.6, 1.4, 0x8d979c, { y: 13, noCollide: true });
  });
  // 汽轮机厂房
  B.addRoom(10.5, S * 0.2, 18, 13, 7, steel, { n: true, w: true, s: true }, 0.75);
  B.addBox(10.5, S * 0.2, 18, 13, 0.2, 0x596268, { kind: 'floor' });
  for (let i = 0; i < 4; i++) B.addBox(4 + i * 4.4, S * 0.2, 2.8, 2.8, 2.2, hazard, { kind: 'crate' });
  // 管线（低矮掩体，可翻越射击）
  [-S * 0.12, S * 0.1].forEach(z => B.addBox(-S * 0.02, z, S * 0.34, 1.2, 1.25, pipe, { kind: 'crate' }));
  B.addBox(-S * 0.26, S * 0.06, 1.2, S * 0.3, 1.25, pipe, { kind: 'crate' });
  // 控制楼
  B.addRoom(-11, S * 0.21, 12, 9, 5, conc, { n: true, e: true }, 0.65);
  // 油桶 / 变电箱：罐区与厂房外墙固定点位（圆柱 / 箱体落位检测）
  const reacBarrels = [[-0.4, 0.02, 0.56], [-0.43, 0.1, 0.56], [0.4, 0.06, 0.56], [0.42, 0.14, 0.56], [-0.06, 0.41, 0.56], [0.04, 0.43, 0.56], [-0.34, 0.4, 0.56], [0.34, 0.4, 0.56]];
  for (let i = 0; i < reacBarrels.length; i++) { const b = reacBarrels[i]; B.tryCyl(b[0] * S, b[1] * S, b[2], 1.2, i % 3 ? hazard : 0x8a4a3a); }
  const reacCrates = [[-S * 0.3, -0.04 * S], [-S * 0.2, 0.06 * S], [S * 0.02, 0.4 * S], [S * 0.12, 0.42 * S], [-S * 0.36, -0.16 * S], [S * 0.36, -0.14 * S], [0.24 * S, 0.06 * S], [-0.24 * S, 0.05 * S]];
  for (const c of reacCrates) B.tryCrate(c[0], c[1], 2.0, 1.8, 0x5d6770);
}
/* 9. 滑雪场：雪屋 + 缆车塔架 + 雪坡掩体 + 松林 + 雪地摩托 */
function laySki(B, S, R) {
  const snow = 0xe6eef4, wood = 0x7a5a3a, steel = 0x64727c, roof = 0x8a4a3a;
  B.addRoom(-S * 0.163, -S * 0.2, 16, 12, 5.6, wood, { s: true, e: true }, 0.7);
  B.addBox(-S * 0.163, -S * 0.2, 16.6, 12.6, 0.45, roof, { y: 5.6, noCollide: true });
  B.addBox(-S * 0.163, -S * 0.2, 16, 12, 0.2, 0xcbb99a, { kind: 'floor' });
  B.addRoom(13, S * 0.225, 13, 11, 5, 0xc9d3da, { n: true, w: true }, 0.7);
  // 缆车塔架（斜线排布）
  for (let i = 0; i < 5; i++) {
    const x = S * 0.04 + i * 5.2, z = -S * 0.3 + i * (S * 0.12);
    B.addBox(x, z, 0.9, 0.9, 8.5, steel);
    B.addBox(x, z, 3.4, 0.5, 0.5, steel, { y: 8.2, noCollide: true });
  }
  // 雪坡 / 跳台（低矮雪墙掩体）：沿雪道两侧固定点位 + 中轴掩体
  const skiWalls = [[-0.3, -0.06, 5, 2.2, 1.5], [0.28, -0.12, 5, 2.2, 1.5], [-0.28, 0.14, 4.5, 2.0, 1.4], [0.3, 0.08, 4.5, 2.0, 1.4],
    [-0.1, 0.24, 5, 2.0, 1.5], [0.12, 0.28, 5, 2.0, 1.4], [-0.08, -0.32, 4.5, 2.0, 1.4], [0.1, -0.34, 4.5, 2.0, 1.4]];
  for (const w of skiWalls) if (B.rectFree(w[0] * S, w[1] * S, w[2], w[3], 1.4)) B.addBox(w[0] * S, w[1] * S, w[2], w[3], w[4], snow, { kind: 'snow' });
  B.addBox(0, S * 0.02, 14, 5, 1.6, snow); B.addBox(0, S * 0.02 - 3, 14, 1.2, 1.0, 0xd2dee8, { kind: 'snow' });
  // 雪地摩托 / 补给箱：雪屋与缆车塔沿线固定点位
  const skiCrates = [[-S * 0.06, -S * 0.1], [S * 0.06, 0.04 * S], [-S * 0.3, 0.06 * S], [S * 0.3, -0.06 * S], [-0.02 * S, 0.32 * S], [0.2 * S, 0.34 * S], [-0.2 * S, -0.34 * S], [0.34 * S, 0.2 * S]];
  for (let i = 0; i < skiCrates.length; i++) B.tryCrate(skiCrates[i][0], skiCrates[i][1], 2.0, 1.5, i % 2 ? 0x2f3f4c : 0x8a3b32);
  // 松林：雪场外圈固定林带
  const skiPines = [[-0.43, -0.12], [-0.43, 0.06], [0.43, -0.1], [0.43, 0.08], [-0.15, -0.43], [0.02, -0.43], [-0.12, 0.43], [0.1, 0.43],
    [-0.24, -0.41], [0.24, -0.41], [-0.24, 0.41], [0.24, 0.41], [-0.42, 0.3], [0.42, -0.3], [-0.36, 0.22], [0.36, 0.24]];
  for (const p of skiPines) B.tryTree(p[0] * S, p[1] * S, 4.2, 1.85, 0x2a4a3c);
  const skiBags = [[-0.16, 0.0, 4.5, false], [0.16, 0.0, 4.5, false], [0, -0.12, 4.5, false], [0, 0.18, 4.5, false], [-0.32, 0.02, 4.5, true], [0.32, -0.02, 4.5, true]];
  for (const b of skiBags) B.trySandbag(b[0] * S, b[1] * S, b[2], 1.15, b[3]);
}
/* 10. 赌城之夜：娱乐厅 + 老虎机排 + 赌桌 + 霓虹灯牌 + 喷泉 */
function layCasino(B, S, R) {
  const hall = 0x3a2a44, hall2 = 0x2c2236, gold = 0xd9a63a;
  const neon = (c) => mat(c, { emissive: c, ei: 0.95 });
  // 中央娱乐大厅
  B.addRoom(0, 0, 30, 20, 8, hall, { n: true, s: true, w: true, e: true }, 0.8);
  B.addBox(0, 0, 30, 20, 0.24, 0x4a3a52, { kind: 'floor' });
  B.addBox(0, 0, 30.8, 20.8, 0.5, hall2, { y: 8, noCollide: true });
  // 老虎机排（东西两侧成列）
  for (let i = 0; i < 6; i++) {
    B.addBox(-12, -7.5 + i * 3, 1.6, 1.8, 2.2, gold, { kind: 'crate' });
    B.addBox(12, -7.5 + i * 3, 1.6, 1.8, 2.2, gold, { kind: 'crate' });
  }
  // 赌桌（中央两排）
  for (let i = 0; i < 4; i++) { B.addCyl(-6 + (i % 2) * 12, i < 2 ? -3.2 : 3.4, 1.5, 1.1, 0x1f6a4a); }
  B.addBox(0, 0, 3.2, 3.2, 1.6, gold, { kind: 'crate' }); // 金库柱
  B.addCyl(0, 0, 2.0, 1.5, 0x6a4a8a, { noCollide: true });
  // 霓虹灯牌（厅外四向，装饰）
  [[0, -10.6, 16, 0.4, 1.6, 0xff3da6], [0, 10.6, 16, 0.4, 1.6, 0x30e0ff], [-15.6, 0, 0.4, 14, 1.8, 0xffc040], [15.6, 0, 0.4, 14, 1.8, 0x4dff9a]].forEach(q => {
    const m = new THREE.Mesh(UNIT_BOX, neon(q[5])); m.scale.set(q[2], q[4], q[3]); m.position.set(q[0], 5.2, q[1]); B.group.add(m);
  });
  // 酒店翼楼（贴大厅外侧四角）
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach((q, i) => {
    const x = q[0] * 11.2, z = q[1] * 14.4;
    B.addRoom(x, z, 9, 7, 7.5, i % 2 ? 0x33304a : 0x2e2a40, { n: q[1] > 0, s: q[1] < 0 }, 0.7);
  });
  // 霓虹灯柱
  const lamps = [[-10, -10], [10, -10], [-10, 10], [10, 10], [-S * 0.38, 0], [S * 0.38, 0]];
  lamps.forEach((l, i) => { B.addCyl(l[0], l[1], 0.22, 5, 0x22272e); const m = new THREE.Mesh(UNIT_BOX, neon(i % 2 ? 0xffd28a : 0xbfe6ff)); m.scale.set(1.0, 0.26, 1.0); m.position.set(l[0], 5.15, l[1]); B.group.add(m); });
  // 车辆与掩体：外围停车场 / 街道对称固定点位（落位检测，不压大厅 / 酒店翼楼 / 灯柱）
  const casinoCars = [[-S * 0.34, -S * 0.06, 2.2, 1.5], [S * 0.34, S * 0.06, 2.2, 1.5], [-S * 0.06, S * 0.36, 2.4, 1.4], [S * 0.06, -S * 0.36, 2.4, 1.4], [-S * 0.36, S * 0.08, 2.2, 1.5], [S * 0.36, -0.08 * S, 2.2, 1.5]];
  for (const c of casinoCars) B.tryCrate(c[0], c[1], c[2], c[3], 0x3d3548);
  const casinoBags = [[-S * 0.2, 0, 4.5, true], [S * 0.2, 0, 4.5, true], [0, -S * 0.2, 4.5, false], [0, S * 0.2, 4.5, false],
    [-S * 0.32, -S * 0.32, 4.5, false], [S * 0.32, S * 0.32, 4.5, false], [-S * 0.32, S * 0.32, 4.5, false], [S * 0.32, -S * 0.32, 4.5, false]];
  for (const b of casinoBags) B.trySandbag(b[0], b[1], b[2], 1.15, b[3]);
}

/* ------------------------------ 导航网格 + A* ------------------------------ */
/* 第 156 批：低矮可翻越掩体（沙袋 / 矮墙 / 木箱 / 油桶）—— 寻路可穿行但代价更高，人机走到跟前会自动翻越，不再被低掩体堵死绕远 */
function navLowVaultCol(c) {
  const top = c.top != null ? c.top : c.h, miny = c.miny || 0;
  if (top < 0.45 || miny >= 0.5 || top > 2.3) return false;
  if (c.shape === 'cyl') return (c.r || c.w * 0.5 || 0) <= 1.0;
  const w = (typeof c.w === 'number' ? c.w : (c.maxx - c.minx)), d = (typeof c.d === 'number' ? c.d : (c.maxz - c.minz));
  return Math.min(w, d) <= 2.0 && Math.max(w, d) <= 12.0;   // 长矮墙可垂直翻越；巨型低台 / 建筑不算
}
function makeNav(colliders, size, cellSize) {
  const CS = cellSize || CELL;                 // 第 15 批：大地图（200×200 装甲战场）用 1.6m 粗网格，A* 更快
  const gw = Math.round(size / CS);
  const blocked = new Uint8Array(gw * gw);
  const soft = new Uint8Array(gw * gw);        // 第 156 批：1=仅低矮可翻越掩体阻挡（A* 可通过但加代价）
  const half = size / 2;
  const R = Math.max(0.55, CS * 0.34);
  const classifyCell = (x, z) => {
    let low = false;
    for (const c of colliders) {
      if (c.top < 0.45 || (c.miny || 0) >= 1.9) continue;   // 第 22 批：门楣 / 屋顶 / 高架连廊属头顶体积，地面寻路可从下方通过
      if (!colPointHit(c, x, z, R)) continue;
      if (navLowVaultCol(c)) low = true; else return 2;      // 2=硬阻挡
    }
    return low ? 1 : 0;                                      // 1=软阻挡（可翻越）
  };
  for (let j = 0; j < gw; j++) {
    for (let i = 0; i < gw; i++) {
      const x = -half + (i + 0.5) * CS, z = -half + (j + 0.5) * CS;
      const k = classifyCell(x, z);
      if (k === 2) blocked[j * gw + i] = 1; else if (k === 1) soft[j * gw + i] = 1;
    }
  }
  const toCell = (x, z) => ({ i: clamp(Math.floor((x + half) / CS), 0, gw - 1), j: clamp(Math.floor((z + half) / CS), 0, gw - 1) });
  const toWorld = (i, j) => ({ x: -half + (i + 0.5) * CS, z: -half + (j + 0.5) * CS });
  /* 第 15 批：可破坏建筑/树木被摧毁后，按当前剩余碰撞体重算该矩形内的格子（废墟开路） */
  function carve(rect) {
    const c0 = toCell(rect.minx - R, rect.minz - R), c1 = toCell(rect.maxx + R, rect.maxz + R);
    for (let j = c0.j; j <= c1.j; j++) for (let i = c0.i; i <= c1.i; i++) {
      const x = -half + (i + 0.5) * CS, z = -half + (j + 0.5) * CS;
      const k = classifyCell(x, z);
      blocked[j * gw + i] = k === 2 ? 1 : 0;
      soft[j * gw + i] = k === 1 ? 1 : 0;
    }
  }
  const open = (i, j) => i >= 0 && j >= 0 && i < gw && j < gw && !blocked[j * gw + i] && !soft[j * gw + i];
  const passable = (i, j) => i >= 0 && j >= 0 && i < gw && j < gw && !blocked[j * gw + i];

  function nearestOpen(x, z, rad) {
    const c = toCell(x, z);
    if (open(c.i, c.j)) return toWorld(c.i, c.j);
    rad = rad || 12;
    for (let r = 1; r <= rad; r++) {
      for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
        if (Math.abs(di) !== r && Math.abs(dj) !== r) continue;
        if (open(c.i + di, c.j + dj)) return toWorld(c.i + di, c.j + dj);
      }
    }
    return { x, z };
  }

  function clear2D(a, b) {
    // 走查碰撞：线段是否穿过实体（带半径）
    return clearXZ(a.x, a.z, b);
  }
  function clearXZ(ax, az, b) {
    const dx = b.x - ax, dz = b.z - az, len = Math.hypot(dx, dz);
    if (len < 0.4) return true;
    const steps = Math.max(1, Math.ceil(len / 0.45));
    for (let k = 1; k <= steps; k++) {
      const t = k / steps, px = ax + dx * t, pz = az + dz * t;
      const c = toCell(px, pz);
      if (!open(c.i, c.j)) return false;
    }
    return true;
  }

  function smooth(path) {
    if (path.length <= 2) return path;
    const out = [path[0]];
    let i = 0;
    while (i < path.length - 1) {
      let j = path.length - 1;
      for (; j > i + 1; j--) if (clear2D(path[i], path[j])) break;
      out.push(path[j]); i = j;
    }
    return out;
  }

  const gScore = new Float32Array(gw * gw);
  const fScore = new Float32Array(gw * gw);
  const came = new Int32Array(gw * gw);
  const state = new Uint8Array(gw * gw); // 0 未访问 1 open 2 closed
  const heap = [];
  function hpush(n) {
    heap.push(n);
    let i = heap.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (fScore[heap[p]] <= fScore[heap[i]]) break;
      const t = heap[p]; heap[p] = heap[i]; heap[i] = t; i = p;
    }
  }
  function hpop() {
    const top = heap[0], last = heap.pop();
    if (heap.length) {
      heap[0] = last; let i = 0;
      while (true) {
        let l = i * 2 + 1, r = l + 1, m = i;
        if (l < heap.length && fScore[heap[l]] < fScore[heap[m]]) m = l;
        if (r < heap.length && fScore[heap[r]] < fScore[heap[m]]) m = r;
        if (m === i) break;
        const t = heap[m]; heap[m] = heap[i]; heap[i] = t; i = m;
      }
    }
    return top;
  }

  const HW = 1.08; // 轻微加权的启发函数：路径接近最短，同时大幅减少扩展格数
  function findPathGround(from, to) {
    const A = toCell(from.x, from.z), Bc = toCell(to.x, to.z);
    let si = A.j * gw + A.i, ti = Bc.j * gw + Bc.i;
    if (!open(A.i, A.j)) { const f = nearestOpen(from.x, from.z, 12); const c = toCell(f.x, f.z); si = c.j * gw + c.i; }
    let endPt = { x: to.x, z: to.z };
    if (!open(Bc.i, Bc.j)) { const f = nearestOpen(to.x, to.z, 12); const c = toCell(f.x, f.z); ti = c.j * gw + c.i; endPt = f; }
    // 起终点之间直线可走：无需 A*，直接一条直线
    if (clearXZ(from.x, from.z, endPt)) return [{ x: endPt.x, z: endPt.z }];
    if (si === ti) return [{ x: endPt.x, z: endPt.z }];
    state.fill(0); heap.length = 0;
    gScore[si] = 0;
    fScore[si] = Math.hypot(A.i - Bc.i, A.j - Bc.j) * HW;
    state[si] = 1; hpush(si);
    let expanded = 0;
    const maxExpand = gw * gw;
    while (heap.length && expanded < maxExpand) {
      const cur = hpop();
      if (state[cur] === 2) continue;
      if (cur === ti) { state[cur] = 2; break; } // 终点出堆即视为已确定（此前直接 break 会让 state 停在 1 而被误判为不可达）
      state[cur] = 2; expanded++;
      const ci = cur % gw, cj = (cur / gw) | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const ni = ci + di, nj = cj + dj;
        if (!passable(ni, nj)) continue;
        if (di && dj && (!passable(ci + di, cj) || !passable(ci, cj + dj))) continue; // 不切角
        const n = nj * gw + ni;
        if (state[n] === 2) continue;
        // 第 156 批：穿过低掩体（软格）代价 ×6.5，绕路更近则绕行，只有明显更短/唯一通路时才翻越
        const cost = gScore[cur] + (di && dj ? 1.414 : 1) * (soft[n] ? 6.5 : 1);
        if (state[n] !== 1 || cost < gScore[n]) {
          gScore[n] = cost; came[n] = cur;
          fScore[n] = cost + Math.hypot(ni - Bc.i, nj - Bc.j) * HW;
          if (state[n] !== 1) { state[n] = 1; hpush(n); } else { hpush(n); }
        }
      }
    }
    if (state[ti] !== 2) return null;
    const cells = [];
    let cur = ti, guard = 0;
    while (cur !== si && guard++ < gw * gw) {
      const ci = cur % gw, cj = (cur / gw) | 0;
      const wp = toWorld(ci, cj); if (soft[cur]) wp.vault = true;
      cells.push(wp);
      cur = came[cur];
    }
    const sp = toWorld(si % gw, (si / gw) | 0); if (soft[si]) sp.vault = true;
    cells.push(sp);
    cells.reverse();
    const sm = smooth(cells);
    // 终点必须是可到达的落点，避免把人机往墙里引
    if (sm.length > 1) sm[sm.length - 1] = endPt; else sm[0] = endPt;
    return sm;
  }

  /* ---------- 可达性校验：从某点出发的全图 BFS（供据点/热点/炸弹点/出生点自检） ---------- */
  function reachFrom(x, z) {
    const f = nearestOpen(x, z, 16), c = toCell(f.x, f.z);
    const seen = new Uint8Array(gw * gw), q = new Int32Array(gw * gw); let qh = 0, qt = 0;
    const s0 = c.j * gw + c.i; seen[s0] = 1; q[qt++] = s0;
    while (qh < qt) {
      const cur = q[qh++], ci = cur % gw, cj = (cur / gw) | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const ni = ci + di, nj = cj + dj;
        if (ni < 0 || nj < 0 || ni >= gw || nj >= gw || !open(ni, nj)) continue;
        if (di && dj && (!open(ci + di, cj) || !open(ci, cj + dj))) continue;   // 不切角，与 findPath 保持一致
        const n = nj * gw + ni; if (seen[n]) continue;
        seen[n] = 1; q[qt++] = n;
      }
    }
    return seen;
  }
  // 统计以 (x,z) 为圆心、半径 r 的圆内“可达格”数量（用来判断这个点是不是被墙 / 沙袋封死）
  function reachArea(seen, x, z, r) {
    let n = 0; const rr = r * r;
    const c0 = toCell(x - r, z - r), c1 = toCell(x + r, z + r);
    for (let j = c0.j; j <= c1.j; j++) for (let i = c0.i; i <= c1.i; i++) {
      if (!seen[j * gw + i]) continue;
      const w = toWorld(i, j), dx = w.x - x, dz = w.z - z;
      if (dx * dx + dz * dz <= rr) n++;
    }
    return n;
  }
  // 若点位可达面积不足，则就近迁移到“圆内可达面积足够、且周围 3×3 全开阔”的位置（返回是否迁移）
  function relocate(spot, seen, r, opts) {
    opts = opts || {};
    const inner = r * (opts.inner || 0.75);
    const areaNeed = Math.max(1, Math.ceil(Math.PI * inner * inner / (CS * CS)));
    const need = Math.max(opts.min || 16, Math.round(areaNeed * (opts.ratio || 0.42)));
    const avoid = opts.avoid || [], minSep = opts.minSep || 0;
    const sepOk = (x, z) => !avoid.some(p => Math.hypot(p.x - x, p.z - z) < minSep);
    // 第 21 批：点位正中心所在导航格也必须可通行（此前只看圆内可达面积，个别据点中心恰好压在墙边被占格 → 人机占点 / 玩家进圈别扭）
    const cc0 = toCell(spot.x, spot.z);
    if (open(cc0.i, cc0.j) && reachArea(seen, spot.x, spot.z, inner) >= need && sepOk(spot.x, spot.z)) return false;
    const c = toCell(spot.x, spot.z), maxR = opts.maxR || 30;
    let best = null, bd = 1e9;
    for (let rad = 1; rad <= maxR; rad++) {
      for (let dj = -rad; dj <= rad; dj++) for (let di = -rad; di <= rad; di++) {
        if (Math.max(Math.abs(di), Math.abs(dj)) !== rad) continue;
        const i = c.i + di, j = c.j + dj;
        if (i < 2 || j < 2 || i >= gw - 2 || j >= gw - 2 || !seen[j * gw + i]) continue;
        let ok = true;
        for (let a = -1; a <= 1 && ok; a++) for (let b = -1; b <= 1; b++) if (!open(i + a, j + b)) { ok = false; break; }
        if (!ok) continue;
        const w = toWorld(i, j);
        if (!sepOk(w.x, w.z)) continue;
        if (reachArea(seen, w.x, w.z, inner) < need) continue;
        const d = Math.hypot(w.x - spot.x, w.z - spot.z);
        if (d < bd) { bd = d; best = w; }
      }
      if (best) break;   // 取最近一圈里最合适的点
    }
    if (!best) return false;
    spot.x = Math.round(best.x * 10) / 10; spot.z = Math.round(best.z * 10) / 10;
    return true;
  }

  /* ============================================================
   * 第 156 批：多层导航（航母甲板 / 天桥 / 多层楼 / 塔架平台）
   *  - 地面网格仍为 layer 0；地图 platforms 每块高处可行走面生成一层独立网格（按该层高度过滤碰撞体）
   *  - map.ladders 作为层间门户：地面/下层 ↔ 高处平台，A* 自动规划「走到梯脚→攀爬→到达目标层」
   *  - 从高层去地面走同一条门户反向（下梯），不再只用于人机登舰载机
   * ============================================================ */
  const layers = [];
  const portals = [];

  function makeLayerNav(p, cols) {
    const cs = 1.0;
    const minx = p.minx, maxx = p.maxx, minz = p.minz, maxz = p.maxz, y = p.y;
    const gw = Math.max(1, Math.ceil((maxx - minx) / cs));
    const gh = Math.max(1, Math.ceil((maxz - minz) / cs));
    const lb = new Uint8Array(gw * gh);
    const edge = 0.38;
    for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
      const x = minx + (i + 0.5) * cs, z = minz + (j + 0.5) * cs;
      if (x < minx + edge || x > maxx - edge || z < minz + edge || z > maxz - edge) { lb[j * gw + i] = 1; continue; }
      for (const c of cols) {
        const ctop = c.top != null ? c.top : c.h, cmin = c.miny || 0;
        if (ctop <= y + 0.45 || cmin >= y + 1.9) continue;   // 脚下平台/地面碰撞不挡高处；只有与人物身高重叠的物体才挡
        if (colPointHit(c, x, z, 0.42)) { lb[j * gw + i] = 1; break; }
      }
    }
    const lToCell = (x, z) => ({ i: clamp(Math.floor((x - minx) / cs), 0, gw - 1), j: clamp(Math.floor((z - minz) / cs), 0, gh - 1) });
    const lToWorld = (i, j) => ({ x: minx + (i + 0.5) * cs, z: minz + (j + 0.5) * cs });
    const lOpen = (i, j) => i >= 0 && j >= 0 && i < gw && j < gh && !lb[j * gw + i];
    function lNearest(x, z, rad) {
      const c = lToCell(x, z);
      if (lOpen(c.i, c.j)) return lToWorld(c.i, c.j);
      rad = rad || Math.max(gw, gh);
      for (let r = 1; r <= rad; r++) {
        let best = null, bd = 1e9;
        for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
          if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
          const i = c.i + di, j = c.j + dj;
          if (!lOpen(i, j)) continue;
          const w = lToWorld(i, j), d = Math.hypot(w.x - x, w.z - z);
          if (d < bd) { bd = d; best = w; }
        }
        if (best) return best;
      }
      return { x: clamp(x, minx + 0.5, maxx - 0.5), z: clamp(z, minz + 0.5, maxz - 0.5) };
    }
    function lClear(ax, az, b) {
      const dx = b.x - ax, dz = b.z - az, len = Math.hypot(dx, dz);
      if (len < 0.4) return true;
      const steps = Math.max(1, Math.ceil(len / 0.45));
      for (let k = 1; k <= steps; k++) {
        const t = k / steps, c = lToCell(ax + dx * t, az + dz * t);
        if (!lOpen(c.i, c.j)) return false;
      }
      return true;
    }
    function lFindPath(from, to) {
      const sf = lNearest(from.x, from.z), tf = lNearest(to.x, to.z);
      if (lClear(sf.x, sf.z, tf)) return [{ x: tf.x, z: tf.z }];
      const A = lToCell(sf.x, sf.z), Bc = lToCell(tf.x, tf.z);
      const si = A.j * gw + A.i, ti = Bc.j * gw + Bc.i;
      if (si === ti) return [{ x: tf.x, z: tf.z }];
      const n = gw * gh;
      const gS = new Float32Array(n), fS = new Float32Array(n), came = new Int32Array(n), st = new Uint8Array(n), hp = [];
      const push = (x) => {
        hp.push(x); let i = hp.length - 1;
        while (i > 0) { const p2 = (i - 1) >> 1; if (fS[hp[p2]] <= fS[hp[i]]) break; const t = hp[p2]; hp[p2] = hp[i]; hp[i] = t; i = p2; }
      };
      const pop = () => {
        const top = hp[0], last = hp.pop();
        if (hp.length) { hp[0] = last; let i = 0; while (true) { let l = i * 2 + 1, r = l + 1, m = i; if (l < hp.length && fS[hp[l]] < fS[hp[m]]) m = l; if (r < hp.length && fS[hp[r]] < fS[hp[m]]) m = r; if (m === i) break; const t = hp[m]; hp[m] = hp[i]; hp[i] = t; i = m; } }
        return top;
      };
      gS[si] = 0; fS[si] = Math.hypot(A.i - Bc.i, A.j - Bc.j) * 1.08; st[si] = 1; push(si);
      let exp = 0;
      while (hp.length && exp < n) {
        const cur = pop();
        if (st[cur] === 2) continue;
        if (cur === ti) { st[cur] = 2; break; }
        st[cur] = 2; exp++;
        const ci = cur % gw, cj = (cur / gw) | 0;
        for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
          if (!di && !dj) continue;
          const ni = ci + di, nj = cj + dj;
          if (!lOpen(ni, nj)) continue;
          if (di && dj && (!lOpen(ci + di, cj) || !lOpen(ci, cj + dj))) continue;
          const nn = nj * gw + ni; if (st[nn] === 2) continue;
          const cost = gS[cur] + (di && dj ? 1.414 : 1);
          if (st[nn] !== 1 || cost < gS[nn]) {
            gS[nn] = cost; came[nn] = cur;
            fS[nn] = cost + Math.hypot(ni - Bc.i, nj - Bc.j) * 1.08;
            st[nn] = 1; push(nn);
          }
        }
      }
      if (st[ti] !== 2) return null;
      const cells = []; let cur = ti, guard = 0;
      while (cur !== si && guard++ < n) { cells.push(lToWorld(cur % gw, (cur / gw) | 0)); cur = came[cur]; }
      cells.push(lToWorld(si % gw, (si / gw) | 0)); cells.reverse();
      // 视线拉直（与地面一致的切角平滑）
      const out = [cells[0]]; let i = 0;
      while (i < cells.length - 1) {
        let j = cells.length - 1;
        for (; j > i + 1; j--) if (lClear(cells[i].x, cells[i].z, cells[j])) break;
        out.push(cells[j]); i = j;
      }
      out[out.length - 1] = tf;
      return out;
    }
    return { gw, gh, open: lOpen, nearestOpen: lNearest, findPath: lFindPath, clearXZ: lClear, toCell: lToCell, toWorld: lToWorld, blocked: lb };
  }

  function layerContaining(x, z, y, tol) {
    let best = -1, bd = 1e9;
    for (let k = 0; k < layers.length; k++) {
      const L = layers[k], p = L.platform;
      if (x < p.minx - 0.05 || x > p.maxx + 0.05 || z < p.minz - 0.05 || z > p.maxz + 0.05) continue;
      if (y == null) continue;
      const d = Math.abs(L.y - y);
      if (d <= tol && d < bd) { bd = d; best = L.idx; }
    }
    return best;
  }
  function buildLayers(platforms, ladders, cols) {
    layers.length = 0; portals.length = 0;
    const ps = (platforms || []).filter(p => p && p.maxx > p.minx && p.maxz > p.minz).slice().sort((a, b) => a.y - b.y);
    for (const p of ps) layers.push({ idx: layers.length + 1, y: p.y, platform: p, nav: makeLayerNav(p, cols || colliders) });
    (ladders || []).forEach((l, li) => {
      if (!l) return;
      let a = 0;
      const bl = layerContaining(l.x, l.z, l.y0 || 0, 0.8); if (bl > 0) a = bl;
      const b = layerContaining(l.topX, l.topZ, l.y1, 0.8);
      if (b > 0 && b !== a) portals.push({ ladder: li, l, a, b, ax: l.x, az: l.z, ay: l.y0 || 0, bx: l.topX, bz: l.topZ, by: l.y1 });
    });
  }
  function layerNavOf(idx) {
    if (idx === 0) return { findPath: findPathGround, nearestOpen, clearXZ, open, toCell, toWorld };
    return layers[idx - 1].nav;
  }
  function layerOfPos(pos, isTarget) {
    if (!layers.length || !pos) return 0;
    const hasY = typeof pos.y === 'number';
    const y = hasY ? pos.y : 0;
    if (hasY && y > 0.8) { const li = layerContaining(pos.x, pos.z, y, 1.25); return li > 0 ? li : 0; }
    if (isTarget) {
      // 目标没带高度：若目标落在高处平台投影内（如航母甲板 / 舰载机停机坪），优先判定为高处目标：
      // 地面格不可走，或平台层在目标 2.2m 内有可走格（外飘甲板下方为水面/不可达，不能当成地面目标）
      for (const L of layers) {
        const p = L.platform;
        if (pos.x >= p.minx && pos.x <= p.maxx && pos.z >= p.minz && pos.z <= p.maxz) {
          const c = toCell(pos.x, pos.z);
          if (!open(c.i, c.j)) return L.idx;
          const ln = L.nav.nearestOpen(pos.x, pos.z, 2);
          if (ln && Math.hypot(ln.x - pos.x, ln.z - pos.z) < 2.2) return L.idx;
        }
      }
    }
    return 0;
  }
  function findPathLayered(from, to) {
    const sl = layerOfPos(from, false), tl = layerOfPos(to, true);
    if (sl === tl) return layerNavOf(sl).findPath(from, to);
    const N = layers.length + 1;
    const dist = new Array(N).fill(Infinity), prev = new Array(N).fill(null), done = new Array(N).fill(false), entry = new Array(N).fill(null);
    dist[sl] = 0; entry[sl] = { x: from.x, z: from.z, y: (typeof from.y === 'number' ? from.y : 0) };
    for (let iter = 0; iter < N; iter++) {
      let cur = -1, cd = Infinity;
      for (let k = 0; k < N; k++) if (!done[k] && dist[k] < cd) { cd = dist[k]; cur = k; }
      if (cur < 0 || cur === tl) break;
      done[cur] = true;
      const navCur = layerNavOf(cur), ent = entry[cur] || { x: from.x, z: from.z };
      for (const po of portals) {
        let toLayer, ep, xp, dir;
        if (po.a === cur) { toLayer = po.b; ep = { x: po.ax, z: po.az }; xp = { x: po.bx, z: po.bz, y: po.by }; dir = 1; }
        else if (po.b === cur) { toLayer = po.a; ep = { x: po.bx, z: po.bz }; xp = { x: po.ax, z: po.az, y: po.ay }; dir = -1; }
        else continue;
        if (done[toLayer]) continue;
        const seg = navCur.findPath(ent, ep);
        if (!seg || !seg.length) continue;
        let len = 0, px = ent.x, pz = ent.z;
        for (const q of seg) { len += Math.hypot(q.x - px, q.z - pz); px = q.x; pz = q.z; }
        len += Math.abs(po.by - po.ay) * 0.65 + 2.0;   // 攀爬时间成本
        const nd = dist[cur] + len;
        if (nd < dist[toLayer]) { dist[toLayer] = nd; entry[toLayer] = xp; prev[toLayer] = { fromLayer: cur, seg, po, dir }; }
      }
    }
    if (!prev[tl] || !isFinite(dist[tl])) return findPathGround(from, to);
    const chain = []; let cur = tl; let guard = 0;
    while (cur !== sl && prev[cur] && guard++ < N) { chain.push(Object.assign({ toLayer: cur }, prev[cur])); cur = prev[cur].fromLayer; }
    chain.reverse();
    const out = [];
    const pushPt = (pt) => {
      if (!pt) return;
      const last = out[out.length - 1];
      if (last && Math.hypot(last.x - pt.x, last.z - pt.z) < 0.25) { Object.assign(last, pt); return; }
      out.push(pt);
    };
    for (const st of chain) {
      for (const q of (st.seg || [])) { const w = { x: q.x, z: q.z }; if (q.vault) w.vault = true; pushPt(w); }
      const po = st.po, l = po.l;
      if (st.dir > 0) pushPt({ x: l.x, z: l.z, climb: 1, ladder: po.ladder, y0: po.ay, y1: po.by });
      else pushPt({ x: l.topX, z: l.topZ, climb: -1, ladder: po.ladder, y0: po.ay, y1: po.by });
    }
    const lastSt = chain[chain.length - 1], lpo = lastSt.po;
    const exitPt = lastSt.dir > 0 ? { x: lpo.bx, z: lpo.bz, y: lpo.by } : { x: lpo.ax, z: lpo.az, y: lpo.ay };
    const fin = layerNavOf(tl).findPath(exitPt, to);
    if (fin && fin.length) for (const q of fin) {
      if (Math.hypot(q.x - exitPt.x, q.z - exitPt.z) < 0.2 && out.length && out[out.length - 1].climb) continue;
      const w = { x: q.x, z: q.z }; if (q.vault) w.vault = true; pushPt(w);
    }
    return out.length ? out : findPathGround(from, to);
  }
  function findPath(from, to) {
    if (!layers.length) return findPathGround(from, to);
    return findPathLayered(from, to);
  }

  return { gw, size, cell: CS, blocked, soft, passable, open, nearestOpen, findPath, findPathGround, findPathLayered, buildLayers, layers, portals, layerOfPos, toCell, toWorld, clear2D, clearXZ, half, reachFrom, reachArea, relocate, carve };
}

/* ============================================================
 * 第 15 批：装甲模式 200×200 会战地图「钢铁洪流·装甲战场」
 *  - 三条主干道 + 三阵营基地（蓝隼西 / 赤焰东 / 沙暴南，各 12 出生点）
 *  - 可破坏物：4 座建筑（营房 / 军械库 / 指挥所 / 补给仓库）、2 座中央哨塔、2 个燃料罐（连锁爆炸）、34 棵树木
 *  - 10 处载具停机坪（5 种载具循环：坦克 / 直升机 / 步战车 / 突击车 / 火箭炮车）
 * ============================================================ */
/* 第 176 批：装甲系地图道路 / 停机坪分层（消除同高共面 Z-fighting） */
function armorSegsExcluding(lo, hi, bands) {
  let segs = [[lo, hi]];
  (bands || []).forEach(b => {
    const a = b[0], c = b[1], nx = [];
    segs.forEach(s => {
      if (c <= s[0] || a >= s[1]) { nx.push(s); return; }
      if (a > s[0]) nx.push([s[0], a]);
      if (c < s[1]) nx.push([c, s[1]]);
    });
    segs = nx;
  });
  return segs.filter(s => s[1] - s[0] > 0.3);
}
function armorSegCovers(segs, c, w) {
  const a = c - w / 2, b = c + w / 2;
  return segs.some(s => s[0] <= a + 1e-6 && s[1] >= b - 1e-6);
}
function armorRoadNetwork(B, S, roadC, rings) {
  const halfM = (S - 22) / 2, halfR = (S - 42) / 2, rds = rings || [];
  const ringXBands = [], ringZBands = [];
  rds.forEach(rd => { ringXBands.push([-rd - 4, -rd + 4], [rd - 4, rd + 4]); ringZBands.push([-rd - 4, -rd + 4], [rd - 4, rd + 4]); });
  // 顶层高度 0.05：主路 X 向（避开纵向环路带），主路 Z 向（避开中心与横向环路带）
  const hMainSegs = armorSegsExcluding(-halfM, halfM, ringXBands);
  const vMainSegs = armorSegsExcluding(-halfM, halfM, [[-5.5, 5.5]].concat(ringZBands));
  hMainSegs.forEach(s => B.addBox((s[0] + s[1]) / 2, 0, s[1] - s[0], 11, 0.05, roadC, { kind: 'floor', noCollide: true }));
  vMainSegs.forEach(s => B.addBox(0, (s[0] + s[1]) / 2, 11, s[1] - s[0], 0.05, roadC, { kind: 'floor', noCollide: true }));
  // 中央方块：保留给 X 向主路覆盖（vMain 已避开 (-5.5..5.5)）
  const stripeOpt = { kind: 'stripe', noCollide: true, y: 0.05 };
  for (let i = -4; i <= 4; i++) {
    if (armorSegCovers(hMainSegs, i * 20, 5)) B.addBox(i * 20, 0, 5, 0.5, 0.06, 0xd8c47a, stripeOpt);
    if (armorSegCovers(vMainSegs, i * 20, 5)) B.addBox(0, i * 20, 0.5, 5, 0.06, 0xd8c47a, stripeOpt);
  }
  rds.forEach(rd => {
    const vX = [[-5.5, 5.5]].concat(ringXBands);   // 横向环路 X 段需要避开的带（中心主路 + 两侧纵向环路）
    const hZ = [[-5.5, 5.5]].concat(ringZBands);   // 纵向环路 Z 段需要避开的带
    const hRingSegs = armorSegsExcluding(-halfR, halfR, vX);
    const vRingSegs = armorSegsExcluding(-halfR, halfR, hZ);
    [rd, -rd].forEach(zz => hRingSegs.forEach(s => B.addBox((s[0] + s[1]) / 2, zz, s[1] - s[0], 8, 0.05, roadC, { kind: 'floor', noCollide: true })));
    [rd, -rd].forEach(xx => vRingSegs.forEach(s => B.addBox(xx, (s[0] + s[1]) / 2, 8, s[1] - s[0], 0.05, roadC, { kind: 'floor', noCollide: true })));
    for (let i = -2; i <= 2; i++) {
      [rd, -rd].forEach(zz => { if (armorSegCovers(hRingSegs, i * 18, 5)) B.addBox(i * 18, zz, 5, 0.5, 0.06, 0xd8c47a, stripeOpt); });
      [rd, -rd].forEach(xx => { if (armorSegCovers(vRingSegs, i * 18, 5)) B.addBox(xx, i * 18, 0.5, 5, 0.06, 0xd8c47a, stripeOpt); });
    }
  });
}
function armorPadDeco(B, x, z, padC) {
  // 第 176 批：停机坪圆台顶 .11（高于道路 .05 留 6cm）→ 黄色十字条顶 .17（留 6cm；低于建筑地板 .24 留 7cm，贴邻车间时不再同高闪烁）
  B.addCyl(x, z, 3.2, 0.11, padC, { kind: 'floor', noCollide: true });
  B.addBox(x, z, 7.4, 0.35, 0.06, 0xf0b43a, { kind: 'stripe', noCollide: true, y: 0.11 });
  B.addBox(x, z - 1.9375, 0.35, 3.525, 0.06, 0xf0b43a, { kind: 'stripe', noCollide: true, y: 0.11 });
  B.addBox(x, z + 1.9375, 0.35, 3.525, 0.06, 0xf0b43a, { kind: 'stripe', noCollide: true, y: 0.11 });
}
function layArmorfield(B, S, R) {
  const roadC = 0x4c5057, padC = 0x5a636c, conC = 0x6d7a41;
  // 主干道（分层地面装饰，不参与碰撞 / 寻路）
  armorRoadNetwork(B, S, roadC, []);
  // 中央混凝土环岛掩体
  B.addBox(0, 0, 9, 9, 1.0, 0x6d747a, { kind: 'wall' });
  B.addBox(0, 0, 5.2, 5.2, 1.35, 0x7b8389, { kind: 'panel' });
  B.addBox(0, 0, 1.6, 1.6, 0.5, 0x3c434a, { kind: 'stripe', y: 1.35, noCollide: true });

  // ---------- 三阵营基地围栏与掩体（出生通道保持畅通） ----------
  const bag = (x, z, len, vertical) => B.addSandbag(x, z, len, 1.15, vertical);
  bag(-66, -25, 5, true); bag(-66, 25, 5, true); bag(66, -25, 5, true); bag(66, 25, 5, true);
  bag(-25, 66, 5, false); bag(25, 66, 5, false);
  B.addBox(-88, -31, 4, 4, 2.2, 0x515a61, { kind: 'panel' }); B.addBox(-88, 31, 4, 4, 2.2, 0x515a61, { kind: 'panel' });
  B.addBox(88, -31, 4, 4, 2.2, 0x515a61, { kind: 'panel' }); B.addBox(88, 31, 4, 4, 2.2, 0x515a61, { kind: 'panel' });
  B.addBox(-31, 88, 4, 4, 2.2, 0x515a61, { kind: 'panel' });

  // ---------- 可破坏建筑（炮火可拆，拆后寻路自动开路） ----------
  const mkBld = (name, cx, cz, w, d, h, color, doors, hp) => B.addDestructible('building', name, cx, cz, w, d, h, hp, b => {
    b.addRoom(cx, cz, w, d, h, color, doors, 0.75);
    b.addBox(cx, cz, w, d, 0.24, 0x5b6268, { kind: 'floor', noCollide: true });
    // 屋顶装饰（不碰撞）：通风箱 + 警示条
    b.addBox(cx - w * 0.2, cz - d * 0.15, 2.2, 1.8, 0.55, 0x3e464c, { kind: 'panel', y: h, noCollide: true });
    b.addBox(cx + w * 0.22, cz, 1.6, d * 0.5, 0.22, 0xd8a43a, { kind: 'stripe', y: h, noCollide: true });
    b.addBox(cx, cz, w * 0.46, d * 0.34, 0.2, 0x46505a, { kind: 'panel', y: h + 0.55, noCollide: true });
  }, { baseScore: 20 });
  mkBld('西营房', -40, -42, 12, 7.5, 4.2, 0x8b8f7e, { e: true, s: true }, 300);
  mkBld('红军械库', 40, -42, 14, 8.5, 5.0, 0x7c8a92, { w: true, n: true }, 380);
  mkBld('蓝指挥所', -42, 40, 10, 10, 5.4, 0x9a8b70, { e: true, n: true }, 340);
  mkBld('南部补给仓', 40, 40, 13, 8, 4.6, 0x8d7d6a, { w: true, s: true }, 320);

  // 中央哨塔（实心可破坏高塔）
  const mkTower = (name, x, z) => B.addDestructible('tower', name, x, z, 4.2, 4.2, 6.8, 250, b => {
    b.addBox(x, z, 3.8, 3.8, 6.0, 0x6c6a5f, { kind: 'brick' });
    b.addBox(x, z, 4.8, 4.8, 0.55, 0x494e52, { kind: 'roof', y: 6.0, noCollide: true });
    b.addBox(x, z, 1.3, 1.3, 1.3, 0x8e2f2f, { kind: 'panel', y: 6.55, noCollide: true });
    b.addBox(x, z - 1.96, 2.2, 0.12, 0.5, 0x1c1f22, { kind: 'panel', y: 4.9, noCollide: true });
  });
  mkTower('西瞭望塔', -17, -17); mkTower('东瞭望塔', 17, 17);

  // 燃料罐（可破坏 + 殉爆）
  const mkFuel = (name, x, z) => B.addDestructible('fuel', name, x, z, 4.2, 4.2, 4.4, 110, b => {
    b.addCyl(x, z, 2.0, 4.2, 0xb3683a, { kind: 'stripe' });
    b.addCyl(x, z, 0.55, 0.9, 0x8a8f96, { kind: 'pillar', y: 4.2, noCollide: true });
    b.addBox(x, z, 4.6, 4.6, 0.22, 0x555c62, { kind: 'panel', noCollide: true });
  }, { boom: { r: 5.4, dmg: 95 }, score: 20, baseScore: 10 });
  mkFuel('北燃料罐', -20, 52); mkFuel('南燃料罐', 20, -52);

  // ---------- 不可破坏掩体：集装箱 + 防爆矮墙 ----------
  B.addContainer(-56, -27, 6.4, 3.2, 2.8, CON_COLORS[1]);
  B.addContainer(56, 27, 6.4, 3.2, 2.8, CON_COLORS[0]);
  B.addContainer(-56, 27, 3.2, 6.4, 2.8, CON_COLORS[3]);
  B.addContainer(56, -27, 3.2, 6.4, 2.8, CON_COLORS[2]);
  const lowWall = (x, z, w, d) => { B.addBox(x, z, w, d, 1.25, 0x777d82, { kind: 'wall' }); B.addBox(x, z, w * 0.7, d * 0.7, 0.18, 0xd8a43a, { kind: 'stripe', y: 1.25, noCollide: true }); };
  lowWall(-27, -12, 6, 0.8); lowWall(27, 12, 6, 0.8); lowWall(-12, 27, 0.8, 6); lowWall(12, -27, 0.8, 6);
  lowWall(-27, 12, 6, 0.8); lowWall(27, -12, 6, 0.8);

  // ---------- 载具停机坪（10 处，5 种载具） ----------
  // 第 86 批：钢铁洪流专属载具编成（3 主战坦克 / 2 步战 / 2 突击 / 2 直升机 / 1 火箭炮）—— 7 张装甲图每张编成各不相同
  const pads = [
    [-62, -17, 'tank', 1.57], [-62, 17, 'ifv', 1.57], [62, -17, 'tank', -1.57], [62, 17, 'jeep', -1.57],
    [-17, 62, 'jeep', 0], [17, 62, 'tank', 0], [0, -46, 'mlrs', 0], [0, 46, 'ifv', 3.14],
    [-34, 30, 'heli', 0.8], [36, -34, 'heli', -0.8]
  ];
  pads.forEach((p, i) => {
    const x = p[0], z = p[1];
    B.vehPads.push({ x, z, type: p[2], yaw: p[3] });
    armorPadDeco(B, x, z, padC);
    // 停机坪角灯（不碰撞的发光柱）
    for (const sgn of [-1, 1]) B.addCyl(x + sgn * 3.0, z + sgn * 3.0, 0.14, 0.9, G.teamHex ? (i % 2 ? 0x3ad7ff : 0xff7a2a) : 0xff7a2a, { kind: 'pillar', noCollide: true, emissive: true });
  });

  // ---------- 可破坏树木（34 棵，炮火与坦克可直接碾平开路） ----------
  const nearCollider = (x, z, m) => {
    for (const c of B.colliders) if (c.top >= 0.45 && (c.miny || 0) < 1.9 && colPointHit(c, x, z, m)) return true;
    return false;
  };
  const leafCols = [0x33502c, 0x3f6b3a, 0x4a6e35, 0x2f5a3d];
  let trees = 0;
  for (let k = 0; k < 420 && trees < 34; k++) {
    const x = (R() - 0.5) * (S - 22), z = (R() - 0.5) * (S - 22);
    if (Math.abs(x) < 9.5 || Math.abs(z) < 9.5) continue;                 // 主干道
    if (x < -60 && Math.abs(z) < 33) continue;                            // 蓝隼出生通道
    if (x > 60 && Math.abs(z) < 33) continue;                             // 赤焰出生通道
    if (z > 60 && Math.abs(x) < 33) continue;                             // 沙暴出生通道
    if (nearCollider(x, z, 2.6)) continue;
    let okPad = true; for (const p of B.vehPads) if (Math.hypot(p.x - x, p.z - z) < 8.5) { okPad = false; break; }
    if (!okPad) continue;
    let okZone = true; for (const zp of [[-56, -44], [0, 12], [56, -44], [-68, 56], [68, 56]]) if (Math.hypot(zp[0] - x, zp[1] - z) < 7) { okZone = false; break; }
    if (!okZone) continue;
    const th = 2.6 + R() * 1.8, tr = 1.1 + R() * 0.7, lc = leafCols[trees % leafCols.length];
    B.addDestructible('tree', '树木', x, z, tr * 1.5, tr * 1.5, th + tr * 1.8, 55, b => { b.addTree(x, z, th, tr, lc); }, { score: 5, baseScore: 5 });
    trees++;
  }
}

/* ============================================================
 * 第 26 批：装甲模式 5 张 200×200 新图（港区 / 雪岭 / 沙海油田 / 余烬都会 / 雨林前哨）
 * 统一由 armorVariantLayout 搭建：合理规整的可破坏建筑 + 瞭望塔 + 殉爆燃料罐 + 掩体 + 停机坪 + 可推平树木
 * ============================================================ */
function armorVariantLayout(B, S, R, cfg) {
  const roadC = cfg.roadC || 0x4c5057, padC = cfg.padC || 0x5a636c;
  const bPal0 = cfg.pal[0], bPal1 = cfg.pal[1], bPal2 = cfg.pal[2];
  // 主干道 + 可选环状道路（分层铺设，交叉口按带断开，避免同高重叠）
  armorRoadNetwork(B, S, roadC, cfg.rings);
  // 中央地标（不可破坏）
  const cf = cfg.center || 'roundabout';
  if (cf === 'plaza') {
    B.addBox(0, 0, 24, 24, 0.18, 0x777d82, { kind: 'floor', noCollide: true });
    B.addBox(0, 0, 7.2, 7.2, 1.45, 0x6d747a, { kind: 'wall' });
    B.addBox(0, 0, 4.2, 4.2, 0.9, 0x7b8389, { kind: 'panel', y: 1.45 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.addBox(sx * 9, sz * 9, 2.0, 2.0, 1.2, bPal2, { kind: 'panel' });
  } else if (cf === 'ring') {
    // 环形掩体：四向留出缺口，中央放补给箱
    B.addBox(0, 0, 20, 20, 0.18, 0x70767b, { kind: 'floor', noCollide: true });
    const seg = (x, z, w, d) => B.addBox(x, z, w, d, 1.25, 0x777d82, { kind: 'wall' });
    seg(-6, -7.5, 6, 0.8); seg(6, -7.5, 6, 0.8); seg(-6, 7.5, 6, 0.8); seg(6, 7.5, 6, 0.8);
    seg(-7.5, -6, 0.8, 6); seg(-7.5, 6, 0.8, 6); seg(7.5, -6, 0.8, 6); seg(7.5, 6, 0.8, 6);
    B.tryCrate(0, 0, 1.7, 1.7, bPal2);
  } else if (cf === 'towerplaza') {
    B.addBox(0, 0, 28, 28, 0.18, 0x77716a, { kind: 'floor', noCollide: true });
    B.addBox(0, 0, 5.2, 5.2, 2.3, 0x646160, { kind: 'panel' });
    B.addBox(0, 0, 3.4, 3.4, 0.5, 0x3d3b3a, { kind: 'stripe', y: 2.3, noCollide: true });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.addBox(sx * 10, sz * 10, 2.2, 2.2, 1.3, bPal2, { kind: 'panel' });
  } else {
    B.addBox(0, 0, 9, 9, 1.0, 0x6d747a, { kind: 'wall' });
    B.addBox(0, 0, 5.2, 5.2, 1.35, 0x7b8389, { kind: 'panel' });
    B.addBox(0, 0, 1.6, 1.6, 0.5, 0x3c434a, { kind: 'stripe', y: 1.35, noCollide: true });
  }

  // 三阵营基地围栏与掩体（与钢铁洪流同构，保持出生通道畅通）
  const bag = (x, z, len, vertical) => B.addSandbag(x, z, len, 1.15, vertical);
  (cfg.bags || [[-66, -25, 5, true], [-66, 25, 5, true], [66, -25, 5, true], [66, 25, 5, true], [-25, 66, 5, false], [25, 66, 5, false]]).forEach(q => bag(q[0], q[1], q[2], q[3]));
  (cfg.basePanels || [[-88, -31], [-88, 31], [88, -31], [88, 31], [-31, 88]]).forEach(q => B.addBox(q[0], q[1], 4, 4, 2.2, 0x515a61, { kind: 'panel' }));

  // 可破坏建筑（炮火可拆，拆后寻路自动开路）
  const mkBld = (name, cx, cz, w, d, h, color, doors, hp) => B.addDestructible('building', name, cx, cz, w, d, h, hp, b => {
    b.addRoom(cx, cz, w, d, h, color, doors, 0.75);
    b.addBox(cx, cz, w, d, 0.24, 0x5b6268, { kind: 'floor', noCollide: true });
    b.addBox(cx - w * 0.2, cz - d * 0.15, 2.2, 1.8, 0.55, 0x3e464c, { kind: 'panel', y: h, noCollide: true });
    b.addBox(cx + w * 0.22, cz, 1.6, d * 0.5, 0.22, 0xd8a43a, { kind: 'stripe', y: h, noCollide: true });
    b.addBox(cx, cz, w * 0.46, d * 0.34, 0.2, 0x46505a, { kind: 'panel', y: h + 0.55, noCollide: true });
  }, { baseScore: 20 });
  cfg.buildings.forEach(q => mkBld(q[0], q[1], q[2], q[3], q[4], q[5], q[6], q[7], q[8]));

  // 可破坏瞭望塔 / 井架
  const tc = cfg.towerColor || 0x6c6a5f, trc = cfg.towerRoof || 0x494e52;
  const mkTower = (name, x, z) => B.addDestructible('tower', name, x, z, 4.2, 4.2, 6.8, 250, b => {
    b.addBox(x, z, 3.8, 3.8, 6.0, tc, { kind: cfg.towerKind || 'brick' });
    b.addBox(x, z, 4.8, 4.8, 0.55, trc, { kind: 'roof', y: 6.0, noCollide: true });
    b.addBox(x, z, 1.3, 1.3, 1.3, cfg.towerTopC || 0x8e2f2f, { kind: 'panel', y: 6.55, noCollide: true });
    b.addBox(x, z - 1.96, 2.2, 0.12, 0.5, 0x1c1f22, { kind: 'panel', y: 4.9, noCollide: true });
  });
  cfg.towers.forEach(q => mkTower(q[2], q[0], q[1]));   // 第 27 批修复：配置顺序为 [x, z, 名称]，此前误按 (名称,x,z) 传参导致 z 变成字符串产生 NaN 网格

  // 燃料罐（可破坏 + 殉爆）
  const mkFuel = (name, x, z) => B.addDestructible('fuel', name, x, z, 4.2, 4.2, 4.4, 110, b => {
    b.addCyl(x, z, 2.0, 4.2, 0xb3683a, { kind: 'stripe' });
    b.addCyl(x, z, 0.55, 0.9, 0x8a8f96, { kind: 'pillar', y: 4.2, noCollide: true });
    b.addBox(x, z, 4.6, 4.6, 0.22, 0x555c62, { kind: 'panel', noCollide: true });
  }, { boom: { r: 5.4, dmg: 95 }, score: 20, baseScore: 10 });
  (cfg.fuels || []).forEach(q => mkFuel(q[2], q[0], q[1]));   // 第 27 批修复：配置顺序为 [x, z, 名称]

  // 不可破坏掩体：集装箱 + 防爆矮墙
  (cfg.containers || []).forEach(q => B.addContainer(q[0], q[1], q[2], q[3], q[4], CON_COLORS[q[5] % CON_COLORS.length]));
  const lowWall = (x, z, w, d) => { B.addBox(x, z, w, d, 1.25, cfg.lowWallC || 0x777d82, { kind: 'wall' }); B.addBox(x, z, w * 0.7, d * 0.7, 0.18, 0xd8a43a, { kind: 'stripe', y: 1.25, noCollide: true }); };
  (cfg.lowWalls || []).forEach(q => lowWall(q[0], q[1], q[2], q[3]));

  // 载具停机坪（10 处，覆盖全部 5 种载具）
  cfg.pads.forEach((p, i) => {
    const x = p[0], z = p[1];
    const py = Number(p[4]) || 0;   // 第 98 批：可选的甲板 / 高层停机坪高度（航母舰载机用）
    B.vehPads.push({ x, z, type: p[2], yaw: p[3], y: py, deckY: py });
    if (py <= 0) {
      armorPadDeco(B, x, z, padC);
      for (const sgn of [-1, 1]) B.addCyl(x + sgn * 3.0, z + sgn * 3.0, 0.14, 0.9, (i % 2 ? 0x3ad7ff : 0xff7a2a), { kind: 'pillar', noCollide: true, emissive: true });
    }
  });

  // 地图专属工事 / 地标
  if (cfg.extra) cfg.extra(B);

  // 可破坏树木（炮火与坦克可直接碾平开路；位置自动避让建筑 / 停机坪 / 据点 / 出生走廊）
  const nearCollider = (x, z, m) => {
    for (const c of B.colliders) if (c.top >= 0.45 && (c.miny || 0) < 1.9 && colPointHit(c, x, z, m)) return true;
    return false;
  };
  const tcfg = cfg.trees || { n: 30, cols: [0x33502c, 0x3f6b3a, 0x4a6e35, 0x2f5a3d] };
  const leafCols = tcfg.cols;
  let trees = 0;
  for (let k = 0; k < 900 && trees < tcfg.n; k++) {
    const x = (R() - 0.5) * (S - 22), z = (R() - 0.5) * (S - 22);
    if (Math.abs(x) < 9.5 || Math.abs(z) < 9.5) continue;
    if (x < -60 && Math.abs(z) < 33) continue;
    if (x > 60 && Math.abs(z) < 33) continue;
    if (z > 60 && Math.abs(x) < 33) continue;
    if (nearCollider(x, z, 2.6)) continue;
    let okPad = true; for (const p of B.vehPads) if (Math.hypot(p.x - x, p.z - z) < 8.5) { okPad = false; break; }
    if (!okPad) continue;
    let okZone = true; for (const zp of [[-56, -44], [0, 12], [56, -44], [-68, 56], [68, 56]]) if (Math.hypot(zp[0] - x, zp[1] - z) < 7) { okZone = false; break; }
    if (!okZone) continue;
    const th = 2.6 + R() * 1.8, tr = 1.1 + R() * 0.7, lc = leafCols[trees % leafCols.length];
    B.addDestructible('tree', '树木', x, z, tr * 1.5, tr * 1.5, th + tr * 1.8, 55, b => { b.addTree(x, z, th, tr, lc); }, { score: 5, baseScore: 5 });
    trees++;
  }
}

function layArmorport(B, S, R) {
  armorVariantLayout(B, S, R, {
    roadC: 0x4b5259, padC: 0x5f6a72, pal: [0x7d8a92, 0x4d5860, 0x69757d], rings: [42], center: 'ring', lowWallC: 0x737b82,
    buildings: [
      ['西仓库', -40, -42, 14, 8.5, 5.0, 0x7d8a92, { e: true, s: true }, 320],
      ['东仓库', 40, -42, 14, 8.5, 5.0, 0x74838c, { w: true, n: true }, 320],
      ['港务指挥楼', -42, 40, 11, 10, 6.0, 0x8d8e7a, { e: true, n: true }, 350],
      ['北港仓', 40, 40, 14, 9, 5.4, 0x867a6a, { w: true, s: true }, 330],
      ['海关货栈', 14, -40, 10, 8, 4.6, 0x7f868c, { e: true, n: true }, 280]
    ],
    towers: [[-17, -17, '西瞭望塔'], [17, 17, '东瞭望塔']],
    fuels: [[-20, 52, '北燃料罐'], [20, -52, '南燃料罐'], [58, 52, '港区燃料罐']],
    containers: [
      [-74, -44, 3.2, 9.5, 2.8, 0], [-78, -38, 9.5, 3.2, 2.8, 1], [-74, 44, 3.2, 9.5, 2.8, 2], [-78, 38, 9.5, 3.2, 2.8, 3],
      [74, -44, 3.2, 9.5, 2.8, 4], [74, 44, 3.2, 9.5, 2.8, 5], [-52, -24, 6.4, 3.2, 2.8, 0], [52, 24, 6.4, 3.2, 2.8, 1],
      [-52, 24, 3.2, 6.4, 2.8, 2], [52, -24, 3.2, 6.4, 2.8, 3], [-12, -62, 6.4, 3.2, 2.8, 4], [12, 62, 6.4, 3.2, 2.8, 5]
    ],
    lowWalls: [[-27, -12, 6, 0.8], [27, 12, 6, 0.8], [-12, 27, 0.8, 6], [12, -27, 0.8, 6], [-27, 12, 6, 0.8], [27, -12, 6, 0.8]],
    pads: [[-62, -27, 'tank', 1.57], [-62, -8, 'ifv', 1.57], [62, 27, 'ifv', -1.57], [62, 8, 'jeep', -1.57], [-26, 62, 'jeep', 0], [26, 62, 'heli', 0], [0, -46, 'mlrs', 0], [0, 46, 'ifv', 3.14], [-46, -62, 'heli', 1.57], [46, 62, 'ifv', 3.14]],   // 第 86 批：港区编成 1 坦克 / 4 步战 / 2 突击 / 2 直升机 / 1 火箭炮
    trees: { n: 26, cols: [0x33502c, 0x3f6b3a, 0x4a6e35, 0x2f5a3d] },
    extra: b => {
      [[-72, -52], [72, -52], [-72, 52], [72, 52]].forEach(([x, z]) => {
        b.addBox(x, z, 2.4, 2.4, 15, 0xd8a43a, { kind: 'panel' });
        b.addBox(x, z + (z < 0 ? 4.5 : -4.5), 2.2, 9, 0.5, 0xd8a43a, { kind: 'stripe', y: 15, noCollide: true });
        b.addBox(x, z, 3.4, 3.4, 1.0, 0x3e464c, { kind: 'panel', noCollide: true });
      });
      [[-78, -50], [-78, 50], [78, -50], [78, 50]].forEach(([x, z], i) => b.tryCrate(x, z, 2.0, 2.0, CON_COLORS[i % 6]));
    }
  });
}

function layArmorsnow(B, S, R) {
  armorVariantLayout(B, S, R, {
    roadC: 0x7f8f9b, padC: 0x74848f, pal: [0x9fb1bd, 0x6b7d89, 0xaebfca], center: 'plaza', lowWallC: 0x8799a6, towerColor: 0x7b8b96, towerRoof: 0x4e5c66, towerTopC: 0x2f6fa8,
    buildings: [
      ['雪地机库', -40, -42, 15, 9, 5.6, 0x9fb1bd, { e: true, s: true }, 360],
      ['红军械库', 40, -42, 14, 8.5, 5.0, 0x8fa0ad, { w: true, n: true }, 340],
      ['蓝指挥所', -42, 40, 11, 11, 5.6, 0xa7b6c0, { e: true, n: true }, 340],
      ['南部补给仓', 40, 40, 13, 8, 4.8, 0x93a3ae, { w: true, s: true }, 320],
      ['雪地雷达站', -14, -40, 11, 8, 4.8, 0x8b9aa6, { e: true, s: true }, 300]
    ],
    towers: [[-18, -18, '西瞭望塔'], [18, 18, '东瞭望塔'], [50, -20, '雪岭哨塔']],
    fuels: [[-20, 52, '北燃料罐'], [20, -52, '南燃料罐']],
    containers: [[-56, -27, 6.4, 3.2, 2.8, 0], [56, 27, 6.4, 3.2, 2.8, 1], [-56, 27, 3.2, 6.4, 2.8, 2], [56, -27, 3.2, 6.4, 2.8, 3], [24, -62, 6.4, 3.2, 2.8, 4]],
    lowWalls: [[-27, -12, 6, 0.8], [27, 12, 6, 0.8], [-12, 27, 0.8, 6], [12, -27, 0.8, 6], [-27, 12, 6, 0.8], [27, -12, 6, 0.8], [14, 14, 6, 0.8], [-14, -14, 6, 0.8]],
    pads: [[-62, -17, 'tank', 1.57], [-62, 17, 'mlrs', 1.57], [62, -17, 'tank', -1.57], [62, 17, 'mlrs', -1.57], [-17, 62, 'jeep', 0], [17, 62, 'mlrs', 0], [0, -46, 'heli', 0], [0, 46, 'heli', 3.14], [-34, 30, 'jeep', 0.6], [38, -34, 'heli', -0.7]],   // 第 86 批：雪岭编成 2 坦克 / 3 火箭炮 / 2 突击 / 3 直升机（无步战车）
    trees: { n: 46, cols: [0x2f5147, 0x3a6255, 0x4a7360, 0x2c4a40] },
    extra: b => {
      // 可破坏雪墙 / 冰垒
      const mkIce = (name, x, z, w, d, h) => b.addDestructible('ice', name, x, z, w, d, h, 85, bb => {
        bb.addBox(x, z, w, d, h, 0xa9cfe0, { kind: 'solid' });
        bb.addBox(x, z, w * 0.84, 0.3, 0.12, 0xe6f5fc, { kind: 'solid', y: h, noCollide: true });
        const iceSeg = (d * 0.84 - 0.3) / 2;
        bb.addBox(x, z - 0.15 - iceSeg / 2, 0.3, iceSeg, 0.12, 0xe6f5fc, { kind: 'solid', y: h, noCollide: true });
        bb.addBox(x, z + 0.15 + iceSeg / 2, 0.3, iceSeg, 0.12, 0xe6f5fc, { kind: 'solid', y: h, noCollide: true });
      }, { score: 8, baseScore: 8 });
      mkIce('西雪墙', -9, -29, 8, 1.3, 1.8); mkIce('东雪墙', 9, 29, 8, 1.3, 1.8);
      mkIce('南雪墙', 29, -7, 1.3, 8, 1.8); mkIce('北雪墙', -29, 7, 1.3, 8, 1.8);
      mkIce('雪岭冰垒 A', -4, 44, 5, 1.2, 1.6); mkIce('雪岭冰垒 B', 4, -44, 5, 1.2, 1.6);
      // 冰湖面装饰
      b.addBox(-48, 12, 10, 8, 0.18, 0xbfe2ee, { kind: 'floor', noCollide: true });
      b.addBox(48, -12, 10, 8, 0.18, 0xbfe2ee, { kind: 'floor', noCollide: true });
    }
  });
}

function layArmordunes(B, S, R) {
  armorVariantLayout(B, S, R, {
    roadC: 0x7a6a52, padC: 0x8a7a62, pal: [0xb39a72, 0x8a7350, 0xc2aa82], center: 'roundabout', lowWallC: 0x9c815e, towerColor: 0x8a6a45, towerRoof: 0x5b4329, towerTopC: 0xd06a2a, towerKind: 'brick',
    buildings: [
      ['油田仓库', -40, -42, 14, 8.5, 5.0, 0xb39a72, { e: true, s: true }, 320],
      ['钻井工房', 40, -42, 12, 8, 4.6, 0xa48a63, { w: true, n: true }, 300],
      ['炼油控制楼', -42, 40, 11, 10, 5.4, 0xbda67e, { e: true, n: true }, 340],
      ['补给仓', 40, 40, 13, 8, 4.8, 0xa9906a, { w: true, s: true }, 320],
      ['赤沙调度站', 14, -40, 10, 8, 4.4, 0x9c8460, { e: true, n: true }, 280]
    ],
    towers: [[-17, -17, '西井架'], [17, 17, '东井架'], [-48, 22, '赤沙井架']],
    fuels: [[-20, 52, '北炼油罐'], [20, -52, '南炼油罐'], [52, 22, '东炼油罐'], [-52, -22, '西炼油罐']],
    containers: [[-56, -27, 6.4, 3.2, 2.8, 0], [56, 27, 6.4, 3.2, 2.8, 1], [-56, 27, 3.2, 6.4, 2.8, 2], [56, -27, 3.2, 6.4, 2.8, 3]],
    lowWalls: [[-27, -12, 6, 0.8], [27, 12, 6, 0.8], [-12, 27, 0.8, 6], [12, -27, 0.8, 6], [-27, 12, 6, 0.8], [27, -12, 6, 0.8]],
    pads: [[-62, -18, 'tank', 1.57], [-62, 18, 'jeep', 1.57], [62, -18, 'tank', -1.57], [62, 18, 'ifv', -1.57], [-18, 62, 'jeep', 0], [18, 62, 'mlrs', 0], [0, -46, 'heli', 0], [0, 46, 'jeep', 3.14], [-36, 31, 'jeep', 0.6], [38, -31, 'ifv', -0.6]],   // 第 86 批：油田编成 2 坦克 / 2 步战 / 4 突击 / 1 直升机 / 1 火箭炮
    trees: { n: 18, cols: [0x8a7a4a, 0x7a6a3c, 0x6d5f34] },
    extra: b => {
      const mkRock = (name, x, z, w, d, h) => b.addDestructible('rock', name, x, z, w, d, h, 120, bb => {
        bb.addBox(x, z, w, d, h, 0xb28d63, { kind: 'solid' });
        bb.addBox(x - w * 0.12, z + d * 0.08, w * 0.62, d * 0.62, h * 0.55, 0xc2a077, { kind: 'solid', y: h, noCollide: true });
      }, { score: 10, baseScore: 10 });
      mkRock('风蚀岩 A', -29, -29, 5.2, 4.6, 3.2); mkRock('风蚀岩 B', -29, 29, 4.6, 5.0, 2.9);
      mkRock('风蚀岩 C', 29, 29, 5.0, 4.8, 3.1); mkRock('风蚀岩 D', 52, 6, 4.4, 5.2, 2.8);
      mkRock('风蚀岩 E', -52, -6, 4.8, 4.2, 3.0);
      // 沙袋阵
      b.addSandbag(-34, -8, 5, 1.15, true); b.addSandbag(34, 8, 5, 1.15, true);
    }
  });
}

function layArmorruins(B, S, R) {
  armorVariantLayout(B, S, R, {
    roadC: 0x3b3f48, padC: 0x545a63, pal: [0x7d7a78, 0x4c4947, 0x66625f], rings: [28], center: 'towerplaza', lowWallC: 0x7b7773,
    buildings: [
      ['西街区公寓', -42, -42, 13, 9, 6.2, 0x7d7a78, { e: true, s: true }, 360],
      ['东街区写字楼', 42, -42, 13, 9, 6.2, 0x75797e, { w: true, n: true }, 360],
      ['北侧商场', -42, 40, 14, 10, 6.6, 0x847c74, { e: true, n: true }, 380],
      ['南侧公寓', 42, 40, 12, 9, 5.8, 0x7b7671, { w: true, s: true }, 340],
      ['西二排商铺', -40, 14, 11, 8, 5.2, 0x807a75, { e: true, s: true }, 300],
      ['东二排商铺', 40, -14, 11, 8, 5.2, 0x787a80, { w: true, n: true }, 300]
    ],
    towers: [[-56, -56, '西南瞭望塔'], [56, 56, '东北瞭望塔'], [56, -56, '东南瞭望塔']],
    fuels: [[-20, 52, '北燃料罐'], [20, -52, '南燃料罐']],
    containers: [[-56, -27, 6.4, 3.2, 2.8, 0], [56, 27, 6.4, 3.2, 2.8, 1], [-56, 27, 3.2, 6.4, 2.8, 2], [56, -27, 3.2, 6.4, 2.8, 3]],
    lowWalls: [[-27, -12, 6, 0.8], [27, 12, 6, 0.8], [-12, 27, 0.8, 6], [12, -27, 0.8, 6], [-27, 12, 6, 0.8], [27, -12, 6, 0.8], [-30, -32, 6, 0.8], [30, 32, 6, 0.8], [-32, 26, 0.8, 6], [32, -26, 0.8, 6]],
    pads: [[-62, -17, 'tank', 1.57], [-62, 17, 'jeep', 1.57], [62, -17, 'ifv', -1.57], [62, 17, 'tank', -1.57], [-17, 62, 'jeep', 0], [17, 62, 'ifv', 0], [0, -46, 'heli', 0], [0, 46, 'heli', 3.14], [-28, 28, 'ifv', 0.8], [28, -28, 'jeep', -0.8]],   // 第 86 批：都会编成 2 坦克 / 3 步战 / 3 突击 / 2 直升机（无火箭炮）
    trees: { n: 14, cols: [0x3a5240, 0x415a44, 0x35493a] },
    extra: b => {
      const mkRubble = (name, x, z, w, d) => b.addDestructible('rubble', name, x, z, w, d, 2.0, 90, bb => {
        bb.addBox(x, z, w, d, 1.9, 0x8a8580, { kind: 'brick' });
        bb.addBox(x, z, w * 0.86, d * 0.86, 0.18, 0x5f5a55, { kind: 'solid', y: 1.9, noCollide: true });
        bb.addBox(x + w * 0.2, z, 0.18, 0.18, 0.9, 0xb0663a, { kind: 'solid', y: 2.0, noCollide: true });
      }, { score: 8, baseScore: 8 });
      mkRubble('残垣 A', -26, -10, 5, 0.9); mkRubble('残垣 B', 26, 10, 5, 0.9);
      mkRubble('残垣 C', -10, 26, 0.9, 5); mkRubble('残垣 D', 10, -26, 0.9, 5);
      mkRubble('残垣 E', -22, 22, 4.4, 0.9); mkRubble('残垣 F', 22, -22, 4.4, 0.9);
      // 纪念广场灯柱（不可破坏装饰）
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.addCyl(sx * 8, sz * 8, 0.22, 4.2, 0x9a958e, { kind: 'pillar', emissive: true });
    }
  });
}

function layArmorjungle(B, S, R) {
  armorVariantLayout(B, S, R, {
    roadC: 0x5f5238, padC: 0x5a5f48, pal: [0x6d5a3c, 0x46341f, 0x7a6a4a], center: 'ring', lowWallC: 0x6f684f, towerColor: 0x5b4630, towerRoof: 0x3a2c1d, towerTopC: 0x3f7a4a,
    buildings: [
      ['高脚营房', -40, -42, 13, 8, 4.4, 0x6d5a3c, { e: true, s: true }, 300],
      ['弹药库', 40, -42, 12, 8, 4.2, 0x66553a, { w: true, n: true }, 300],
      ['前哨指挥所', -42, 40, 11, 9, 5.0, 0x766346, { e: true, n: true }, 330],
      ['雨林补给仓', 40, 40, 12, 8, 4.4, 0x6a583c, { w: true, s: true }, 300],
      ['木制哨屋', 14, -40, 10, 7.5, 4.0, 0x725e40, { e: true, n: true }, 260]
    ],
    towers: [[-17, -17, '西木哨塔'], [17, 17, '东木哨塔'], [48, 52, '雨林哨塔']],
    fuels: [[-20, 52, '北燃料罐'], [20, -52, '南燃料罐']],
    containers: [[-56, -27, 6.4, 3.2, 2.8, 2], [56, 27, 3.2, 6.4, 2.8, 3]],
    lowWalls: [[-27, -12, 6, 0.8], [27, 12, 6, 0.8], [-12, 27, 0.8, 6], [12, -27, 0.8, 6]],
    pads: [[-62, -17, 'tank', 1.57], [-62, 17, 'jeep', 1.57], [62, -17, 'mlrs', -1.57], [62, 17, 'jeep', -1.57], [-17, 62, 'ifv', 0], [17, 62, 'jeep', 0], [0, -46, 'heli', 0], [0, 46, 'heli', 3.14], [-34, 30, 'heli', 0.8], [36, -34, 'ifv', -0.8]],   // 第 86 批：雨林编成 1 坦克 / 2 步战 / 3 突击 / 3 直升机 / 1 火箭炮
    trees: { n: 56, cols: [0x2c4a2a, 0x3a5f33, 0x476b39, 0x244226] },
    extra: b => {
      const mkBamboo = (name, x, z, w, d) => b.addDestructible('bamboo', name, x, z, w, d, 2.1, 75, bb => {
        bb.addBox(x, z, w, d, 0.5, 0x6f7a3c, { kind: 'solid' });
        bb.addBox(x, z, w, d, 0.5, 0x7f8a44, { kind: 'solid', y: 0.5 });
        bb.addBox(x, z, w, d, 0.5, 0x6f7a3c, { kind: 'solid', y: 1.0 });
        bb.addBox(x, z, w, d, 0.5, 0x818c46, { kind: 'solid', y: 1.5 });
        bb.addBox(x, z, w * 0.9, 0.16, 0.14, 0x4c5828, { kind: 'solid', y: 2.0, noCollide: true });
      }, { score: 8, baseScore: 6 });
      mkBamboo('竹墙 A', -9, -28, 7, 1.2); mkBamboo('竹墙 B', 9, 28, 7, 1.2);
      mkBamboo('竹墙 C', 28, -8, 1.2, 7); mkBamboo('竹墙 D', -28, 8, 1.2, 7);
      mkBamboo('竹墙 E', -4, 42, 5, 1.1); mkBamboo('竹墙 F', 4, -42, 5, 1.1);
      // 原木堆（不可破坏）
      b.tryCrate(-34, -10, 2.2, 2.0, 0x6b4f2e); b.tryCrate(34, 10, 2.2, 2.0, 0x6b4f2e);
      b.tryCrate(-10, 34, 2.2, 2.0, 0x6b4f2e); b.tryCrate(10, -34, 2.2, 2.0, 0x6b4f2e);
    }
  });
}

G.layArmorfield = layArmorfield;
G.layArmorport = layArmorport; G.layArmorsnow = layArmorsnow; G.layArmordunes = layArmordunes; G.layArmorruins = layArmorruins; G.layArmorjungle = layArmorjungle;


/* ============================================================
 * 第 159 批：多地形试水图「溪谷山镇」—— 山坡 / 河流 / 石桥 / 木桥 / 村屋 / 山坡木屋
 *  - 真实地形高度函数 terrainH(x,z)：河床（中心 -1.75m，水面 -0.72m）+ 四角紧凑支撑山丘（峰值 4.4~6.0m）
 *  - 地形网格按 2m 格三角面位移 + 每面纯色顶点色 + flatShading 低多边形风格；水面为全图透明平面（只露出河床低于水面处）
 *  - 桥面写入 platforms（G.groundY 可站立），桥下河道可涉水通行；房屋/山坡木屋用 addBuilding baseY 依地形落地
 * ============================================================ */
const RIVERBEND_HILLS = [[-28, -36, 6.0, 13], [35, -36, 5.2, 11.5], [-37, 37, 4.4, 11], [37, 37, 4.8, 11]];
/* 第 170 批：两座山顶木屋的平整台地 [x, z, 平整半径, 外圈过渡宽度, 台地高度]
 * 把坡顶削成与木屋 baseY 同高的实体平台，地形高度 = 室内地面 = 墙底，墙体碰撞体从地面起生效，无法再贴坡穿墙 */
const RIVERBEND_HILL_PADS = [[-28, -36, 3.35, 2.8, 6.0], [35, -36, 3.3, 2.8, 5.2]];
function riverbendRiverCx(z) { return 13 + 3 * Math.sin((z - 5.5) * 0.06); }
function riverbendHeight(x, z) {
  const cx = riverbendRiverCx(z), d = Math.abs(x - cx);
  let h = 0;
  if (d < 5.6) {
    const u = clamp((d - 2.8) / 2.8, 0, 1);
    const s = 1 - u * u * (3 - 2 * u);
    h += -1.75 * s;
  }
  for (let i = 0; i < RIVERBEND_HILLS.length; i++) {
    const H = RIVERBEND_HILLS[i], dd = Math.hypot(x - H[0], z - H[1]);
    if (dd < H[3]) { const t = 1 - dd / H[3], sm = t * t * (3 - 2 * t); h += H[2] * sm; }
  }
  for (let i = 0; i < RIVERBEND_HILL_PADS.length; i++) {
    const P = RIVERBEND_HILL_PADS[i], pd = Math.hypot(x - P[0], z - P[1]);
    if (pd < P[2] + P[3]) {
      const u = clamp((pd - P[2]) / P[3], 0, 1), w = 1 - u * u * (3 - 2 * u);
      h = h * (1 - w) + P[4] * w;
    }
  }
  return Math.round(h * 1000) / 1000;
}
function layRiverbend(B, S, R) {
  const waterY = -0.72, terrainH = riverbendHeight;
  const stone = 0xb3ab97, stoneD = 0x8a8373, stoneL = 0xc3bda9, wood = 0x8a6a44, woodD = 0x5f4630, roofR = 0x8a4636, roofB = 0x515760;
  B.terrainY = terrainH; B.waterY = waterY;
  B.terrainInfo = { riverCx: riverbendRiverCx, hills: RIVERBEND_HILLS, hillPads: RIVERBEND_HILL_PADS, waterY: waterY };

  // ---- 1. 低多边形地形网格（非索引三角面 → 每面纯色 + 平直法线；顶点高度取真实 terrainH）----
  // 第 172 批：地形网格加密（低画质 56 / 触屏 60 / 桌面 76 段），配合高清地表贴图与法线细节，仍保持平直着色切角低模风格
  let _qT = 'mid'; try { _qT = (G.S && G.S.settings && G.S.settings.quality) || 'mid'; } catch (e) {}
  const seg = _qT === 'low' ? 56 : (_PIX_TOUCH ? 60 : 76);
  let tg = new THREE.PlaneGeometry(S, S, seg, seg);
  tg.rotateX(-Math.PI / 2);
  tg = tg.toNonIndexed();
  {
    const pos = tg.attributes.position, colArr = new Float32Array(pos.count * 3);
    const cTmp = new THREE.Color();
    const hash2 = (a, b) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };
    // 第 167 批：草坪质感升级 —— 多尺度平滑噪声驱动草地色块（而不是每面随机棋盘格），加入阳光浅绿/茂密深绿/枯黄草斑
    const vnoise = (x, z, cell, seed) => {
      const sx = x / cell + seed * 1.37, sz = z / cell + seed * 2.11, ix = Math.floor(sx), iz = Math.floor(sz), fx = sx - ix, fz = sz - iz;
      const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
      const hv = (i, j) => hash2(i * 17.13 + seed * 3.7, j * 9.71 - seed * 1.9);
      const a = hv(ix, iz), b = hv(ix + 1, iz), c = hv(ix, iz + 1), d = hv(ix + 1, iz + 1);
      const top = a + (b - a) * u, bot = c + (d - c) * u; return top + (bot - top) * v;
    };
    const colAt = (x, z, h) => {
      const cxr = riverbendRiverCx(z), d = Math.abs(x - cxr), rv = hash2(x, z);
      // 第 172 批：地形坡度（中心差分）驱动裸岩/崖壁混合，高清材质下坡面不再是整片草色
      const gx = (terrainH(x + 0.55, z) - terrainH(x - 0.55, z)) / 1.1, gz = (terrainH(x, z + 0.55) - terrainH(x, z - 0.55)) / 1.1;
      const slope = Math.hypot(gx, gz);
      const rn = vnoise(x, z, 3.2, 4.4), rn2 = vnoise(x * 0.42, z * 1.35, 2.1, 8.3);
      const rockC = mixColor(mixColor(0x8d897a, 0x666557, rn), 0x747b62, clamp((h - 2.0) * 0.24, 0, 0.35));
      const rockStrata = mixColor(rockC, 0x9a9585, clamp((rn2 - 0.46) * 1.4, 0, 0.5));
      let c;
      if (d < 3.9) {
        // 河床：湿泥 + 青灰卵石 + 深水藻斑
        const wet = vnoise(x, z, 1.8, 12.4), peb = vnoise(x, z, 0.95, 15.7);
        c = mixColor(0x67604c, 0x46554f, clamp((3.9 - d) / 3.9, 0, 1) * 0.85 + rv * 0.08);
        c = mixColor(c, 0x748078, clamp((peb - 0.56) * 1.5, 0, 0.45));
        if (wet > 0.64) c = mixColor(c, 0x3a4d44, (wet - 0.64) * 1.3);
      } else if (d < 6.4) {
        // 河滩：浅色细砂 + 卵石带 + 潮湿暗边
        const peb2 = vnoise(x, z, 1.3, 18.2), bankN = vnoise(x, z, 2.8, 2.1);
        c = mixColor(0xbca979, 0x948a6a, rv * 0.42 + bankN * 0.34);
        if (peb2 > 0.62) c = mixColor(c, 0x8a8a80, clamp((peb2 - 0.62) * 1.8, 0, 0.55));
        if (d > 5.5) c = mixColor(c, 0x8c916a, clamp((d - 5.5) / 0.9, 0, 1) * 0.4);
      } else if (h > 2.55) {
        c = rockStrata;
        // 峰顶残草/苔藓斑块（增加岩顶层次）
        const moss = vnoise(x, z, 1.8, 21.3);
        if (moss > 0.69 && slope < 0.72) c = mixColor(c, 0x68795a, clamp((moss - 0.69) * 1.7, 0, 0.55));
        if (rn2 > 0.62) c = mixColor(c, 0xa19b88, (rn2 - 0.62) * 0.8);
      } else if (h > 0.38) {
        const n1 = vnoise(x, z, 9.5, 3.2), n2 = vnoise(x, z, 3.8, 7.1), n4 = vnoise(x, z, 1.45, 23.6), sl = clamp((h - 0.38) / 2.1, 0, 1);
        c = mixColor(mixColor(0x6e8b53, 0x597648, n1), mixColor(0x7e9b5c, 0x62814b, n2), 0.35 + 0.3 * n2);
        if (n1 > 0.68) c = mixColor(c, 0x8d8b60, (n1 - 0.68) * 1.1);       // 坡地枯草斑
        if (n4 > 0.58) c = mixColor(c, 0x5b7a47, (n4 - 0.58) * 0.7);        // 坡面深绿草簇
        if (sl > 0.32) c = mixColor(c, 0x7b7f6c, (sl - 0.32) * 0.5);        // 靠近山顶过渡裸岩
        const rockW = clamp((slope - 0.38) * 1.05 + (h - 2.1) * 0.16, 0, 0.82);
        if (rockW > 0) c = mixColor(c, rockStrata, rockW);                  // 陡坡裸岩露头
      } else {
        const n1 = vnoise(x, z, 11.0, 1.3), n2 = vnoise(x, z, 4.6, 5.7), n3 = vnoise(x, z, 19.0, 9.4), n4 = vnoise(x, z, 1.7, 25.1);
        c = mixColor(mixColor(0x6f9254, 0x5c7e49, clamp(n1 * 0.72 + n2 * 0.34, 0, 1)), 0x80a460, clamp((n3 - 0.42) * 1.15, 0, 0.55)); // 阳光浅绿
        if (n2 > 0.71) c = mixColor(c, 0x96915f, clamp((n2 - 0.71) * 2.1, 0, 0.55));   // 枯黄草斑（大块平滑过渡）
        if (n1 < 0.34) c = mixColor(c, 0x4d7040, clamp((0.34 - n1) * 1.7, 0, 0.5));     // 茂密深绿草窝
        if (n4 > 0.6) c = mixColor(c, 0x7da05c, (n4 - 0.6) * 0.55);                    // 细腻亮草小斑
        if (rv > 0.90) c = mixColor(c, 0x79a05e, 0.22);                                 // 偶发嫩草亮点
      }
      return c;
    };
    for (let i = 0; i < pos.count; i += 3) {
      let sx = 0, sz = 0;
      for (let k = 0; k < 3; k++) {
        const vi = i + k, vx = pos.getX(vi), vz = pos.getZ(vi);
        pos.setY(vi, terrainH(vx, vz)); sx += vx; sz += vz;
      }
      const cx2 = sx / 3, cz2 = sz / 3, hh = terrainH(cx2, cz2);
      const f = 0.935 + hash2(cx2 * 1.7 + 3.1, cz2 * 1.3 - 1.7) * 0.125 + (vnoise(cx2, cz2, 1.8, 6.2) - 0.5) * 0.05;
      cTmp.setHex(colAt(cx2, cz2, hh)).multiplyScalar(f);
      for (let k = 0; k < 3; k++) { const vi = i + k; colArr[vi * 3] = cTmp.r; colArr[vi * 3 + 1] = cTmp.g; colArr[vi * 3 + 2] = cTmp.b; }
    }
    tg.setAttribute('color', new THREE.BufferAttribute(colArr, 3));
    tg.computeVertexNormals(); tg.computeBoundingSphere(); tg.computeBoundingBox();
  }
  // 第 172 批：高清地表材质 —— 程序化 1024²（桌面高画质 2048² / 低画质与省电 512²）无缝地表细节贴图 + Sobel 法线贴图
  //    · 多尺度柔和草斑 / 苔藓 / 枯草 / 泥土斑块（低对比，近景细腻、远景不破坏顶点色分区）
  //    · 数千条弯曲草叶长纹 + 密集短绒纤维 + 草尖高光 / 三叶草与野花微点 / 土粒（按贴图分辨率等比加密）
  //    · 法线贴图由高清贴图亮度 Sobel 生成，让平直着色地形在近景光照下呈现真实草叶/颗粒起伏
  const grassTex = (() => {
    let q = 'mid'; try { q = (G.S && G.S.settings && G.S.settings.quality) || 'mid'; } catch (e) {}
    const lowQ = q === 'low';
    const TS = lowQ ? 512 : (_PIX_TOUCH ? 1024 : (q === 'high' ? 2048 : 1024));
    const k = TS / 512;
    const cv = document.createElement('canvas'); cv.width = cv.height = TS; const g = cv.getContext('2d');
    g.fillStyle = '#edf1e4'; g.fillRect(0, 0, TS, TS);
    let sd = 1671; const gr = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
    const wrapDraw = (x, y, pad, fn) => { for (let dx = -TS; dx <= TS; dx += TS) for (let dy = -TS; dy <= TS; dy += TS) { const px = x + dx, py = y + dy; if (px + pad < 0 || px - pad > TS || py + pad < 0 || py - pad > TS) continue; fn(px, py); } };
    // 1) 大尺度柔和草色明暗斑块（低对比，衔接顶点色色块）
    const patchCols = ['rgba(255,255,226,', 'rgba(56,96,46,', 'rgba(176,166,104,', 'rgba(96,132,74,', 'rgba(40,72,38,'];
    for (let i = 0; i < 120; i++) {
      const x = gr() * TS, y = gr() * TS, r = (24 + gr() * 62) * k, col = patchCols[Math.floor(gr() * patchCols.length)], al = 0.045 + gr() * 0.065;
      wrapDraw(x, y, r, (px, py) => {
        const rad = g.createRadialGradient(px, py, 0, px, py, r);
        rad.addColorStop(0, col + al.toFixed(3) + ')'); rad.addColorStop(0.62, col + (al * 0.45).toFixed(3) + ')'); rad.addColorStop(1, col + '0)');
        g.fillStyle = rad; g.fillRect(px - r, py - r, r * 2, r * 2);
      });
    }
    // 2) 中型草簇/苔藓/枯草小斑（增加近景层次）
    for (let i = 0; i < 300; i++) {
      const x = gr() * TS, y = gr() * TS, rx = (7 + gr() * 20) * k, ry = rx * (0.45 + gr() * 0.55), rot = gr() * Math.PI, col = patchCols[Math.floor(gr() * patchCols.length)], al = 0.04 + gr() * 0.07;
      wrapDraw(x, y, rx + 2, (px, py) => {
        g.save(); g.translate(px, py); g.rotate(rot);
        const rad = g.createRadialGradient(0, 0, 0, 0, 0, rx);
        rad.addColorStop(0, col + al.toFixed(3) + ')'); rad.addColorStop(1, col + '0)');
        g.fillStyle = rad; g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); g.fill(); g.restore();
      });
    }
    // 3) 弯曲草叶长纹（明/暗/枯黄绿三系，按分辨率加密；部分用二次曲线更自然）
    const bladeCols = ['rgba(255,252,226,', 'rgba(48,84,38,', 'rgba(28,58,26,', 'rgba(168,170,96,', 'rgba(104,136,74,'];
    const bladeN = Math.min(46000, Math.round(4200 * k * k));
    g.lineCap = 'round';
    for (let i = 0; i < bladeN; i++) {
      const x = gr() * TS, y = gr() * TS, len = (3.2 + gr() * 8.8) * k, ang = -1.35 + gr() * 2.7;
      const col = bladeCols[Math.floor(gr() * bladeCols.length)], al = 0.075 + gr() * 0.18;
      const lw = (0.62 + gr() * 1.25) * k, ex = Math.cos(ang) * len, ey = Math.sin(ang) * len;
      const curved = gr() > 0.42, cx = ex * 0.5 + (-ey) * (gr() - 0.5) * 0.55, cy = ey * 0.5 + ex * (gr() - 0.5) * 0.55;
      wrapDraw(x, y, len + lw + 3, (px, py) => {
        g.strokeStyle = col + al.toFixed(3) + ')'; g.lineWidth = lw; g.beginPath(); g.moveTo(px, py);
        if (curved) g.quadraticCurveTo(px + cx, py + cy, px + ex, py + ey); else g.lineTo(px + ex, py + ey);
        g.stroke();
      });
    }
    // 4) 密集短绒纤维（细碎草丝，近景颗粒感）
    const fuzzN = Math.min(60000, Math.round(5600 * k * k));
    for (let i = 0; i < fuzzN; i++) {
      const x = gr() * TS, y = gr() * TS, len = (1.0 + gr() * 2.6) * k, ang = -1.4 + gr() * 2.8;
      const light = gr() > 0.5, al = 0.055 + gr() * 0.09, lw = (0.42 + gr() * 0.55) * k, ex = Math.cos(ang) * len, ey = Math.sin(ang) * len;
      wrapDraw(x, y, len + 2, (px, py) => {
        g.strokeStyle = (light ? 'rgba(255,252,228,' : 'rgba(52,82,42,') + al.toFixed(3) + ')';
        g.lineWidth = lw; g.beginPath(); g.moveTo(px, py); g.lineTo(px + ex, py + ey); g.stroke();
      });
    }
    // 5) 草尖亮点 / 三叶草与野花微点 / 泥土小颗粒
    const dotCols = ['rgba(255,250,222,', 'rgba(236,224,132,', 'rgba(248,246,232,', 'rgba(84,72,48,', 'rgba(58,94,46,', 'rgba(196,188,128,'];
    const dotN = Math.min(16000, Math.round(1200 * k * k));
    for (let i = 0; i < dotN; i++) {
      const x = gr() * TS, y = gr() * TS, sz = (0.7 + gr() * 1.9) * k, col = dotCols[Math.floor(gr() * dotCols.length)], al = 0.08 + gr() * 0.15;
      wrapDraw(x, y, sz + 2, (px, py) => { g.fillStyle = col + al.toFixed(3) + ')'; g.beginPath(); g.arc(px, py, sz * 0.55, 0, Math.PI * 2); g.fill(); });
    }
    const t = new THREE.CanvasTexture(cv); t.name = 'riverbendGrassDetail'; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(12, 12); t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = _PIX_TOUCH ? 4 : 8; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
    t.__owned = true; t.userData.hdTerrain = true; t.userData.res = TS; t.userData.blades = bladeN;
    // Sobel 法线贴图（从亮度高度场生成无缝切线空间法线，最大 1024² 控制显存）
    const NS = Math.min(TS, 1024), ncv = document.createElement('canvas'); ncv.width = ncv.height = NS; const ng = ncv.getContext('2d');
    ng.drawImage(cv, 0, 0, NS, NS);
    const src = ng.getImageData(0, 0, NS, NS), outImg = ng.createImageData(NS, NS);
    const lum = new Float32Array(NS * NS);
    for (let i = 0, p = 0; i < lum.length; i++, p += 4) lum[i] = (src.data[p] * 0.299 + src.data[p + 1] * 0.587 + src.data[p + 2] * 0.114) / 255;
    const strength = 2.9;
    for (let y = 0; y < NS; y++) {
      const yu = (y - 1 + NS) % NS, yd = (y + 1) % NS;
      for (let x = 0; x < NS; x++) {
        const xl = (x - 1 + NS) % NS, xr = (x + 1) % NS;
        const dx = (lum[y * NS + xr] - lum[y * NS + xl]) * strength;
        const dy = (lum[yd * NS + x] - lum[yu * NS + x]) * strength;
        let nx = -dx, ny = dy, nz = 1; const il = 1 / Math.hypot(nx, ny, nz); nx *= il; ny *= il; nz *= il;
        const p = (y * NS + x) * 4;
        outImg.data[p] = (nx * 0.5 + 0.5) * 255; outImg.data[p + 1] = (ny * 0.5 + 0.5) * 255; outImg.data[p + 2] = (nz * 0.5 + 0.5) * 255; outImg.data[p + 3] = 255;
      }
    }
    ng.putImageData(outImg, 0, 0);
    const nt = new THREE.CanvasTexture(ncv); nt.name = 'riverbendGrassNormal'; nt.wrapS = nt.wrapT = THREE.RepeatWrapping; nt.repeat.set(12, 12); nt.colorSpace = THREE.NoColorSpace;
    nt.anisotropy = _PIX_TOUCH ? 4 : 8; nt.magFilter = THREE.LinearFilter; nt.minFilter = THREE.LinearMipmapLinearFilter; nt.generateMipmaps = true;
    nt.__owned = true; nt.userData = { hdTerrainNormal: true, res: NS };
    t.userData.normalMap = nt;
    return t;
  })();
  const terrainNormal = grassTex.userData.normalMap;
  const terrainMat = new THREE.MeshStandardMaterial({ vertexColors: true, map: grassTex, bumpMap: grassTex, bumpScale: 0.035, normalMap: terrainNormal, normalScale: new THREE.Vector2(1.05, 1.05), roughness: 0.88, metalness: 0.02, flatShading: true, dithering: true });
  // 第 172 批：同一高清贴图在片元阶段按 3.1× / 7.3× 频率二级采样（亮度调制），近景草叶/颗粒清晰、远景自动经 mipmap 平滑，不改 map.repeat=12×12 约定
  terrainMat.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
#ifdef USE_MAP
    vec4 gDet1 = texture2D( map, vMapUv * 3.1 + vec2( 0.23, 0.41 ) );
    float gLum1 = dot( gDet1.rgb, vec3( 0.2126, 0.7152, 0.0722 ) );
    diffuseColor.rgb *= mix( 0.84, 1.16, smoothstep( 0.42, 0.90, gLum1 ) );
    vec4 gDet2 = texture2D( map, vMapUv * 7.3 + vec2( 0.61, 0.07 ) );
    float gLum2 = dot( gDet2.rgb, vec3( 0.2126, 0.7152, 0.0722 ) );
    diffuseColor.rgb *= mix( 0.93, 1.07, smoothstep( 0.45, 0.88, gLum2 ) );
#endif`);
  };
  terrainMat.customProgramCacheKey = () => 'riverbendTerrainHD172';
  const terrain = new THREE.Mesh(tg, terrainMat);
  terrain.name = 'terrain'; terrain.userData.noMerge = true;
  B.group.add(terrain);

  // ---- 2. 河水（第 186 批：真实感动态水面 —— 深度图浅滩/深水渐变、流动法线、菲涅尔天空反射、日光高光、岸线/桥墩泡沫；桥上桥下均可见）----
  const _wLite = _PIX_TOUCH || _qT === 'low';
  const _wDN = _wLite ? 96 : 128;
  const _wDepthCv = document.createElement('canvas'); _wDepthCv.width = _wDepthCv.height = _wDN;
  const _wDepthCtx = _wDepthCv.getContext('2d');
  const _wDepthImg = _wDepthCtx.createImageData(_wDN, _wDN);
  for (let iz = 0; iz < _wDN; iz++) for (let ix = 0; ix < _wDN; ix++) {
    const wx = ((ix + 0.5) / _wDN - 0.5) * S, wz = ((iz + 0.5) / _wDN - 0.5) * S;
    const dep = clamp((waterY - terrainH(wx, wz)) / 1.05, 0, 1);
    const o = (iz * _wDN + ix) * 4, v = Math.round(dep * 255);
    _wDepthImg.data[o] = v; _wDepthImg.data[o + 1] = v; _wDepthImg.data[o + 2] = v; _wDepthImg.data[o + 3] = 255;
  }
  _wDepthCtx.putImageData(_wDepthImg, 0, 0);
  const _wDepthTex = new THREE.CanvasTexture(_wDepthCv);
  _wDepthTex.name = 'riverbendWaterDepth'; _wDepthTex.colorSpace = THREE.NoColorSpace; _wDepthTex.flipY = false;
  _wDepthTex.wrapS = _wDepthTex.wrapT = THREE.ClampToEdgeWrapping; _wDepthTex.minFilter = THREE.LinearFilter; _wDepthTex.magFilter = THREE.LinearFilter; _wDepthTex.generateMipmaps = false;
  _wDepthTex.__owned = true;
  const wMat = new THREE.ShaderMaterial({
    name: 'riverWaterMat', transparent: true, depthWrite: false, depthTest: true,
    defines: _wLite ? { WATER_LITE: 1 } : {},
    uniforms: {
      uTime: { value: 0 }, uMapSize: { value: S }, uDepthTex: { value: _wDepthTex },
      uSunDir: { value: new THREE.Vector3(0.4, 0.5, 0.76).normalize() },
      uSunCol: { value: new THREE.Vector3(1.0, 0.93, 0.82) },
      uSkyTop: { value: new THREE.Vector3(0.38, 0.60, 0.80) },
      uSkyHorizon: { value: new THREE.Vector3(0.74, 0.84, 0.92) },
      uSkyLow: { value: new THREE.Vector3(0.20, 0.32, 0.22) },
      uNight: { value: 0 }, uRain: { value: 0 }
    },
    vertexShader: `
      varying vec3 vWorld;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `
      precision highp float;
      uniform float uTime, uMapSize, uNight, uRain;
      uniform sampler2D uDepthTex;
      uniform vec3 uSunDir, uSunCol, uSkyTop, uSkyHorizon, uSkyLow;
      varying vec3 vWorld;
      float hash21(vec2 p) { p = fract(p * vec2(127.1, 311.7)); p += dot(p, p + 34.5); return fract(p.x * p.y); }
      float vnoise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i), b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0)), d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }
      void addWave(vec2 q, vec2 dir, float freq, float spd, float amp, float fade, inout vec2 grad) {
        float ph = dot(q, dir) * freq + uTime * spd;
        grad += dir * (amp * freq * cos(ph) * fade);
      }
      float pierRing(vec2 p, vec2 c, vec2 hm, float t) {
        vec2 d = abs(p - c) / hm;
        float m = max(d.x, d.y);
        float ring = smoothstep(0.90, 1.04, m) * (1.0 - smoothstep(1.10, 1.80, m));
        return ring * (0.72 + 0.28 * sin(t * 2.3 + c.x * 1.9 + c.y * 0.7));
      }
      void main() {
        vec2 duv = (vWorld.xz + vec2(uMapSize * 0.5)) / uMapSize;
        float depth = texture2D(uDepthTex, duv).r * 1.05;
        if (depth < 0.002) discard;
        float cx = 13.0 + 3.0 * sin((vWorld.z - 5.5) * 0.06);
        vec2 q = vec2(vWorld.x - cx, vWorld.z);
        float camDist = length(cameraPosition - vWorld);
        float nearK = clamp(1.0 - camDist / 58.0, 0.10, 1.0);
        float t = uTime;
        vec2 grad = vec2(0.0);
        addWave(q, normalize(vec2(0.18, 1.0)), 0.95, 0.85, 0.075, 1.0, grad);
        addWave(q, normalize(vec2(-0.55, 0.83)), 1.55, 1.25, 0.040, 1.0, grad);
        addWave(q, normalize(vec2(0.72, 0.69)), 2.45, 1.9, 0.020, nearK + 0.22, grad);
        addWave(q, normalize(vec2(-0.92, 0.38)), 3.8, 2.6, 0.009, nearK, grad);
        addWave(q, normalize(vec2(0.35, 0.94)), 5.6, 3.4, 0.0038, nearK, grad);
        // 水流噪声 + 细碎法线：沿下游方向漂移
        vec2 fp = vec2(q.x * 1.25, q.y * 0.72 - t * 0.95);
        float n0 = vnoise(fp);
        float flowDetail = 0.5;
#ifndef WATER_LITE
        float nx = vnoise(fp + vec2(0.22, 0.0));
        float nz = vnoise(fp + vec2(0.0, 0.22));
        grad += vec2(n0 - nx, n0 - nz) / 0.22 * 0.085 * nearK;
        flowDetail = vnoise(vec2(q.x * 3.1, q.y * 1.85 - t * 1.15) + vec2(7.3, 2.1));
#endif
#ifdef WATER_LITE
        flowDetail = vnoise(fp * 2.3 + vec2(7.3, 2.1));
#endif
        if (uRain > 0.5) {
          vec2 rp = vWorld.xz * 2.4 + vec2(t * 0.7, -t * 0.9);
          float r0 = vnoise(rp), r1 = vnoise(rp + vec2(0.35, 0.0)), r2 = vnoise(rp + vec2(0.0, 0.35));
          grad += vec2(r0 - r1, r0 - r2) * 1.45;
        }
        vec3 N = normalize(vec3(-grad.x, 1.0, -grad.y));
        vec3 V = normalize(cameraPosition - vWorld);
        float NdV = max(dot(N, V), 0.0);
        float fres = clamp(0.025 + 0.975 * pow(1.0 - NdV, 5.0), 0.0, 1.0);
        // 反射：天空渐变 + 太阳/月光高光
        vec3 R = reflect(-V, N);
        R.y = abs(R.y) + 0.015; R = normalize(R);
        float ry = clamp(R.y, 0.0, 1.0);
        vec3 skyRef = mix(uSkyHorizon, uSkyTop, pow(ry, 0.55));
        skyRef = mix(uSkyLow, skyRef, smoothstep(0.0, 0.20, ry));
        vec3 sunD = normalize(uSunDir);
        float sd = max(dot(R, sunD), 0.0);
        // 第 187 批：夜晚保留月光反射带（冷色高光 + 宽银带），不再被夜色压没
        float specK = mix(1.0 - uNight * 0.72, 1.68, uNight);
        skyRef += uSunCol * (pow(sd, 240.0) * 3.6 + pow(sd, 28.0) * 0.24 + pow(sd, 5.0) * 0.035 + pow(sd, 11.0) * 0.085 * uNight) * specK;
        // 水体色：浅水青绿透出河床，深水蓝绿，含水下光斑与浑浊变化
        float depthK = smoothstep(0.03, 0.62, depth);
        vec3 shallowC = vec3(0.24, 0.55, 0.52);
        vec3 deepC = vec3(0.030, 0.165, 0.205);
        vec3 body = mix(shallowC, deepC, depthK);
#ifndef WATER_LITE
        float caust = vnoise(q * vec2(1.9, 1.35) + vec2(t * 0.16, -t * 0.55));
        body += vec3(0.34, 0.48, 0.40) * (smoothstep(0.56, 0.86, caust) * (1.0 - depthK) * 0.55);
#endif
        float turb = vnoise(q * vec2(0.42, 0.26) + vec2(3.1, -t * 0.12));
        body *= mix(0.84, 1.12, turb);
        body *= mix(1.0, 0.24, uNight);
        // 岸边浪花泡沫（深度带 + 流动噪声呼吸）
        float foamN = n0 * 0.58 + flowDetail * 0.42;
        float shoreBand = smoothstep(0.36, 0.03, depth) * smoothstep(0.004, 0.045, depth);
        float shoreFoam = shoreBand * smoothstep(0.36, 0.68, foamN + shoreBand * 0.16);
        // 河道中流线泡沫（软边稀疏，不形成条纹）
        float streak = smoothstep(0.72, 0.90, foamN) * smoothstep(0.18, 0.58, depth) * 0.42;
        // 桥墩周围环形浪花
        float c1 = 13.0 + 3.0 * sin((-4.0 - 5.5) * 0.06);
        float c2 = 13.0 + 3.0 * sin((-24.0 - 5.5) * 0.06);
        float pf = 0.0;
        pf += pierRing(vWorld.xz, vec2(c1 - 6.72, -4.0), vec2(1.18, 2.35), t);
        pf += pierRing(vWorld.xz, vec2(c1 - 2.24, -4.0), vec2(1.18, 2.35), t);
        pf += pierRing(vWorld.xz, vec2(c1 + 2.24, -4.0), vec2(1.18, 2.35), t);
        pf += pierRing(vWorld.xz, vec2(c1 + 6.72, -4.0), vec2(1.18, 2.35), t);
        pf += pierRing(vWorld.xz, vec2(c2 - 5.12, -24.0), vec2(0.62, 1.35), t);
        pf += pierRing(vWorld.xz, vec2(c2 + 5.12, -24.0), vec2(0.62, 1.35), t);
        pf *= smoothstep(0.22, 0.62, foamN);
        float foam = clamp(shoreFoam * 0.92 + streak + pf * 0.88, 0.0, 0.92);
        vec3 col = mix(body, skyRef, clamp(fres * 0.88, 0.0, 0.92));
        col *= mix(0.70, 1.0, smoothstep(0.0, 0.14, depth));
        vec3 foamCol = vec3(0.90, 0.96, 0.99) * mix(1.0, 0.46, uNight);
        col = mix(col, foamCol, foam);
        float alpha = mix(0.36, 0.93, smoothstep(0.0, 0.44, depth));
        alpha = clamp(alpha + fres * 0.42 + foam * 0.42, 0.0, 0.985);
        alpha *= smoothstep(0.0, 0.045, depth);
        gl_FragColor = vec4(col, alpha);
      }`
  });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(S - 0.4, S - 0.4), wMat);
  water.name = 'riverWater'; water.rotation.x = -Math.PI / 2; water.position.y = waterY; water.renderOrder = 2;
  water.userData.noMerge = true; B.group.add(water);
  B.waterMat = wMat; B.waterDepthTex = _wDepthTex;

  // ---- 3. 中央五孔石桥（z=-4）+ 北侧木桥（z=-24）：桥面写入 platforms 便于站立/通行 ----
  const addBridge = (bz, span, depth, deckY, col, colD, railH, nPiers, woodBridge) => {
    const bcx = riverbendRiverCx(bz);
    B.addBox(bcx, bz, span, depth, deckY, col, { kind: 'floor', noCollide: true });
    B.platforms.push({ minx: bcx - span / 2, maxx: bcx + span / 2, minz: bz - depth / 2, maxz: bz + depth / 2, y: deckY });
    // 桥面石板/木板分缝
    const stripN = woodBridge ? Math.floor(span / 1.1) : 0;
    for (let i = 0; i < stripN; i++) {
      B.addBox(bcx - span / 2 + 0.55 + i * 1.1, bz, 0.07, depth - 0.12, 0.06, woodD, { kind: 'floor', noCollide: true, y: deckY });
    }
    for (const sz of [-1, 1]) {
      const rz = bz + sz * (depth / 2 - 0.14);
      if (woodBridge) {
        B.addBox(bcx, rz, span, 0.16, 0.22, woodD, { kind: 'floor', noCollide: true, y: deckY + railH - 0.22 });
        for (let i = 0; i <= 8; i++) B.addCyl(bcx - span / 2 + 0.4 + i * (span - 0.8) / 8, rz, 0.09, railH, woodD, { kind: 'pillar', y: deckY, noCollide: true });
      } else {
        B.addBox(bcx, rz, span, 0.24, 0.24, stoneL, { kind: 'wall', y: deckY + railH - 0.24 });
        for (let i = 0; i <= 6; i++) B.addBox(bcx - span / 2 + 0.5 + i * (span - 1.0) / 6, rz, 0.5, 0.42, railH + 0.12, stone, { kind: 'wall', y: deckY });
      }
      // 栏杆碰撞（仅桥面高度生效：miny=deckY，涉水/桥下角色因 y 远低于 miny 被 circleResolveOnce 放行）
      B.colliders.push({
        x: bcx, z: rz, w: span, d: 0.24, h: deckY + railH, top: deckY + railH,
        minx: bcx - span / 2, maxx: bcx + span / 2, miny: deckY, maxy: deckY + railH,
        minz: rz - 0.12, maxz: rz + 0.12, kind: 'rail'
      });
    }
    // 桥墩（入水石墩/木桩；不阻挡桥面通行，碰撞体仅作视觉与桥下遮挡用 noCollide + 独立立柱碰撞简化）
    for (let i = 0; i < nPiers; i++) {
      const px = bcx - span * 0.32 + i * (span * 0.64 / Math.max(1, nPiers - 1));
      if (woodBridge) {
        for (const dz of [-depth * 0.28, depth * 0.28]) B.addCyl(px, bz + dz, 0.22, deckY + 2.25, woodD, { kind: 'pillar', y: -2.25, noCollide: true });
        B.addBox(px, bz, 0.34, depth * 0.86, 0.26, woodD, { kind: 'floor', y: deckY - 0.32, noCollide: true });
      } else {
        B.addBox(px, bz, 1.9, depth - 0.7, 2.18, stoneD, { kind: 'solid', y: -2.25 });
        B.addBox(px, bz, 2.25, depth - 0.3, 0.34, stone, { kind: 'floor', y: deckY - 0.42, noCollide: true });
        B.addBox(px, bz, 1.5, depth - 0.95, 2.4, stoneD, { kind: 'solid', y: -2.25 });
      }
    }
    // 桥头石阶坡（两侧岸上，视觉过渡）
    for (const sx of [-1, 1]) {
      B.addBox(bcx + sx * (span / 2 + 0.82), bz, 1.65, depth + 0.5, Math.max(0.08, deckY), stoneD, { kind: 'floor', noCollide: true });
    }
  };
  addBridge(-4, 21, 5.2, 0.35, stone, stoneD, 0.86, 4, false);
  addBridge(-24, 16, 3.0, 0.16, wood, woodD, 0.76, 2, true);

  // ---- 4. 村屋与山坡木屋（addBuilding 支持 baseY；地形基础石板补平坡地缝隙）----
  const addHouse = (x, z, w, d, h, col, roof, doors, opt) => {
    opt = opt || {};
    const by = Math.round(terrainH(x, z) * 10) / 10 + (opt.dy || 0);
    B.addBuilding({ x, z, w, d, h, color: col, roof: roof, floor: opt.floor || 0x8d887c, doors: doors, baseY: by, win: opt.win, winW: opt.winW, inner: opt.inner, t: opt.t, doorW: opt.doorW });
    // 石砌台基（嵌入坡地，顶部略高于室内地板下沿；不参与碰撞）
    B.addBox(x, z, w + 1.6, d + 1.6, 1.75, 0x8a8577, { kind: 'floor', noCollide: true, y: by - 1.68 });
    // 门口石阶（南/北/东/西四向任选，统一在门前铺一块低台阶）
    B.addBox(x, z + d / 2 + 0.75, 2.4, 1.3, 0.14, 0x9a9484, { kind: 'floor', noCollide: true, y: Math.max(0, by - 0.02) });
    if (by > 1.5) B.addBox(x, z + d / 2 + 1.85, 2.6, 1.4, 0.5, 0x8a8577, { kind: 'floor', noCollide: true, y: Math.max(0, terrainH(x, z + d / 2 + 2.2) - 0.2) });
    return by;
  };
  // 西岸村屋
  addHouse(-12, -10, 8.0, 7.4, 4.4, 0xc9b693, roofR, { e: true, n: true }, { winW: 2.1 });
  addHouse(-13, 10, 7.6, 8.2, 4.9, 0xb97a58, roofB, { e: true, s: true }, { winW: 2.1, inner: { axis: 'z', dx: 0, dz: 0 } });
  addHouse(-11, 27, 8.0, 7.0, 4.2, 0xcbb891, roofR, { n: true, e: true }, { winW: 2.0 });
  addHouse(-10, -27, 7.6, 7.0, 4.0, 0x9e6b4c, 0x7a3f34, { e: true, s: true }, { winW: 2.0 });
  // 东岸村屋
  addHouse(23.2, -12.5, 7.0, 7.6, 4.5, 0xc4ae8a, roofB, { w: true, n: true }, { winW: 2.0 });
  addHouse(23.5, -21.8, 7.0, 6.5, 4.0, 0xc7b28e, roofB, { n: true, w: true }, { winW: 2.0 });   // 第 176 批：西移到坡脚外平地，石基台面不再切山坡等高线
  // 山顶瞭望木屋（山坡地形，依山而建）
  addHouse(-28, -36, 4.4, 4.4, 3.2, 0x9c7a52, 0x6b3f30, { s: true }, { win: false, floor: 0x7a6a55, doorW: 2.4, t: 0.5 });
  addHouse(35, -36, 4.2, 4.2, 3.0, 0x947250, 0x6b3f30, { s: true }, { win: false, floor: 0x7a6a55, doorW: 2.3, t: 0.5 });

  // ---- 5. 山坡与河岸树木 / 岩石（依地形 baseY 落地；避开出生走廊、据点中心与建筑）----
  const avoidPts = [[0, 5.52], [-S * 0.28, -S * 0.22], [S * 0.28, -S * 0.22], [-S * 0.30, S * 0.28], [S * 0.30, S * 0.28],
    [-S * 0.26, S * 0.2], [S * 0.26, -S * 0.2], [S * 0.30, S * 0.24], [-S * 0.30, S * 0.24]];
  const nearAvoid = (x, z, r) => { for (const a of avoidPts) if (Math.hypot(x - a[0], z - a[1]) < r) return true; return false; };
  const leafCols = [0x3d6338, 0x497446, 0x345934, 0x56804a];
  let planted = 0;
  for (let k = 0; k < 520 && planted < 54; k++) {
    const x = (R() - 0.5) * (S - 6), z = (R() - 0.5) * (S - 6);
    if (Math.abs(x - riverbendRiverCx(z)) < 7.0) continue;   // 河道与河滩不种树
    if (x < -24 && z > -26 && z < 15) continue;                // 西侧出生走廊
    if (x > 24 && z > -26 && z < 15) continue;                 // 东侧出生走廊
    if (nearAvoid(x, z, 5.5)) continue;
    const th = 2.4 + R() * 1.5, rr = 1.15 + R() * 0.6;
    if (!B.rectFree(x, z, rr * 1.2, rr * 1.2, 1.2)) continue;
    B.addTree(x, z, th, rr, leafCols[(k + planted) % leafCols.length], Math.max(0, terrainH(x, z) - 0.12));
    planted++;
  }
  // 岩石（河滩与坡地散石，带碰撞）
  [[-20, -31], [-36, -33], [-24, -41], [30, -33], [40, -32], [29, -39], [-33, 33], [-41, 35], [-35, 41], [32, 33], [41, 32], [35, 41],
    [-1, -14], [19, 4], [8, 16], [-6, 20], [20, -35]].forEach((q, i) => {
    if (!B.rectFree(q[0], q[1], 2.4, 2.4, 1.2)) return;
    const by = Math.max(0, terrainH(q[0], q[1]) - 0.15), rr = 0.75 + (i % 3) * 0.24, hh = 0.9 + (i % 4) * 0.3;
    B.addCyl(q[0], q[1], rr, hh, i % 2 ? 0x858074 : 0x777468, { kind: 'solid', y: by - 0.2 });
  });
  // ---- 5b. 第 167 批：草坪植被（草丛 / 河岸芦苇 / 野花 / 低矮灌木）—— 纯视觉无碰撞，3 个合批网格，移动端开销极小 ----
  {
    let vs = 167; const vr = () => { vs = (vs * 1664525 + 1013904223) >>> 0; return vs / 4294967296; };
    const cTmp = new THREE.Color(), cHi = new THREE.Color(), c2 = new THREE.Color();
    const buildColored = (pos, col, mat, name) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
      g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 3));
      g.computeVertexNormals(); g.computeBoundingSphere();
      const m = new THREE.Mesh(g, mat); m.name = name; m.userData.noMerge = true; B.group.add(m); return m;
    };
    const vegMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, flatShading: true });
    const gPos = [], gCol = [];
    const pushTri = (arrP, arrC, ax, ay, az, bx, by, bz, cx, cy, cz, col) => {
      arrP.push(ax, ay, az, bx, by, bz, cx, cy, cz);
      arrC.push(col.r, col.g, col.b, col.r, col.g, col.b, col.r, col.g, col.b);
    };
    const addBlade = (x, y, z, ang, lean, h, w, col) => {
      const lx = Math.cos(ang), lz = Math.sin(ang), px = -lz * w / 2, pz = lx * w / 2;
      pushTri(gPos, gCol, x + px, y, z + pz, x - px, y, z - pz, x + lx * lean, y + h, z + lz * lean, col);
    };
    // 草丛（每丛 3~5 片草叶）+ 河岸芦苇
    let tuftN = 0, reedN = 0;
    const tuftCols = [0x557b45, 0x678b4e, 0x739a58, 0x4c7040, 0x5f884b];
    const tipCols = [0x88aa62, 0x7b9f5a, 0x95b36b];
    for (let k = 0; k < 1800 && tuftN < 620; k++) {
      const x = (vr() - 0.5) * (S - 5), z = (vr() - 0.5) * (S - 5);
      if (Math.abs(x - riverbendRiverCx(z)) < 6.75) continue;
      const h = terrainH(x, z); if (h > 2.25) continue;
      if (!B.rectFree(x, z, 0.5, 0.5, 0.8)) continue;
      const n = 3 + Math.floor(vr() * 3);
      for (let b = 0; b < n; b++) {
        cTmp.setHex(tuftCols[Math.floor(vr() * tuftCols.length)]); cHi.setHex(tipCols[Math.floor(vr() * tipCols.length)]);
        c2.copy(cTmp).lerp(cHi, 0.22 + vr() * 0.58);
        addBlade(x + (vr() - 0.5) * 0.3, h - 0.02, z + (vr() - 0.5) * 0.3, vr() * 6.283, 0.08 + vr() * 0.2, 0.2 + vr() * 0.26, 0.05 + vr() * 0.045, c2);
      }
      tuftN++;
    }
    const reedCols = [0x718a4c, 0x849c58, 0x617b44];
    for (let k = 0; k < 600 && reedN < 86; k++) {
      const z = (vr() - 0.5) * (S - 8), cxr = riverbendRiverCx(z), side = vr() < 0.5 ? -1 : 1;
      const x = cxr + side * (5.7 + vr() * 1.25);
      if (Math.abs(x) > S / 2 - 3) continue;
      const h = terrainH(x, z); if (h < -1.0 || h > 0.38) continue;
      if (!B.rectFree(x, z, 0.4, 0.4, 0.8)) continue;
      for (let b = 0; b < 3; b++) {
        cTmp.setHex(reedCols[b]); cHi.setHex(0xa6b070); c2.copy(cTmp).lerp(cHi, vr() * 0.28);
        addBlade(x + (vr() - 0.5) * 0.26, Math.max(h, waterY - 0.05), z + (vr() - 0.5) * 0.26, vr() * 6.283, 0.09 + vr() * 0.14, 0.55 + vr() * 0.48, 0.038 + vr() * 0.025, c2);
      }
      reedN++;
    }
    const tuftMesh = buildColored(gPos, gCol, vegMat, 'riverbendGrassTufts');
    tuftMesh.userData.tufts = tuftN; tuftMesh.userData.reeds = reedN;
    // 野花（细茎 + 顶部彩色花瓣点缀）
    const fPos = [], fCol = []; let flowerN = 0;
    const petalCols = [0xfff6e8, 0xffe066, 0xf2a6d8, 0xb9a6ff, 0x9fd8ff, 0xffffff];
    for (let k = 0; k < 900 && flowerN < 92; k++) {
      const x = (vr() - 0.5) * (S - 9), z = (vr() - 0.5) * (S - 9);
      if (Math.abs(x - riverbendRiverCx(z)) < 7.4) continue;
      const h = terrainH(x, z); if (h > 1.5) continue;
      if (!B.rectFree(x, z, 0.45, 0.45, 0.8)) continue;
      const n = 2 + Math.floor(vr() * 3);
      for (let f = 0; f < n; f++) {
        const fx = x + (vr() - 0.5) * 0.5, fz = z + (vr() - 0.5) * 0.5, fh = terrainH(fx, fz) - 0.02, hh = 0.18 + vr() * 0.22;
        cTmp.setHex(0x4e7a42);
        pushTri(fPos, fCol, fx - 0.012, fh, fz, fx + 0.012, fh, fz, fx + (vr() - 0.5) * 0.06, fh + hh, fz + (vr() - 0.5) * 0.06, cTmp);
        const py = fh + hh, r = 0.042 + vr() * 0.026; cTmp.setHex(petalCols[Math.floor(vr() * petalCols.length)]);
        pushTri(fPos, fCol, fx - r, py, fz, fx, py + 0.012, fz - r, fx + r, py, fz, cTmp);
        pushTri(fPos, fCol, fx - r, py, fz, fx + r, py, fz, fx, py + 0.012, fz + r, cTmp);
      }
      flowerN++;
    }
    const flMesh = buildColored(fPos, fCol, vegMat, 'riverbendFlowers'); flMesh.userData.flowers = flowerN;
    // 低矮灌木丛（低面数二十面体 2 瓣，依地形落地）
    const bPos = [], bCol = []; let bushN = 0;
    const icoG = new THREE.IcosahedronGeometry(1, 0); const icoA = icoG.index ? icoG.toNonIndexed().attributes.position : icoG.attributes.position;
    const bushCols = [0x3f6b3a, 0x4a7943, 0x365f33, 0x557f46];
    for (let k = 0; k < 600 && bushN < 34; k++) {
      const x = (vr() - 0.5) * (S - 12), z = (vr() - 0.5) * (S - 12);
      if (Math.abs(x - riverbendRiverCx(z)) < 8.0) continue;
      const h = terrainH(x, z); if (h > 1.8) continue;
      if (!B.rectFree(x, z, 1.5, 1.5, 1.2) || nearAvoid(x, z, 4)) continue;
      const sc = 0.38 + vr() * 0.34;
      for (let l = 0; l < 2; l++) {
        const ox = l ? (vr() - 0.5) * 0.7 * sc : 0, oz = l ? (vr() - 0.5) * 0.7 * sc : 0, ss = sc * (l ? 0.72 : 1), sy = ss * (0.75 + vr() * 0.2);
        const cx = x + ox, cz = z + oz, cy = terrainH(cx, cz) + sy * 0.72;
        cTmp.setHex(bushCols[Math.floor(vr() * bushCols.length)]);
        for (let i = 0; i < icoA.count; i += 3) {
          cHi.copy(cTmp).multiplyScalar(0.82 + vr() * 0.32);
          for (let j = 0; j < 3; j++) { bPos.push(icoA.getX(i + j) * ss + cx, icoA.getY(i + j) * sy + cy, icoA.getZ(i + j) * ss + cz); bCol.push(cHi.r, cHi.g, cHi.b); }
        }
      }
      bushN++;
    }
    const bMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    const bMesh = buildColored(bPos, bCol, bMat, 'riverbendBushes'); bMesh.userData.bushes = bushN;
  }
  // 桥头与村口的沙袋 / 木箱矮掩体（只放在平地上）
  [[-2.5, -7.9, 4.0, false], [22.0, -7.6, 3.8, false], [5.0, 1.8, 3.8, true], [18.6, -28.2, 3.6, false],
    [-18.5, -11.0, 3.6, true], [-16.5, 12.5, 3.8, false], [-6.5, 22.5, 3.6, true], [-5.2, -22.0, 3.4, false], [19.0, -17.8, 3.4, true]].forEach(b => {
    if (Math.abs(terrainH(b[0], b[1])) < 0.25) B.trySandbag(b[0], b[1], b[2], 1.12, b[3]);
  });
  [[-6.5, -8.5, 1.9, 1.7, 0x7a6048], [20.0, -6.5, 1.8, 1.6, 0x6c7a86], [-15.8, 5.0, 1.9, 1.7, 0x9a7a52], [-15.2, 17.0, 1.8, 1.6, 0x7a6048],
    [-4.5, -17.5, 1.8, 1.6, 0x6c7a86], [19.0, -14.5, 1.9, 1.7, 0x7a6048], [-2.0, 10.5, 1.8, 1.6, 0x9a7a52]].forEach(c => {
    if (Math.abs(terrainH(c[0], c[1])) < 0.25) B.tryCrate(c[0], c[1], c[2], c[3], c[4]);
  });
}
G.layRiverbend = layRiverbend;

G.makeNav = makeNav;

/* ------------------------------ 全局世界射线 ------------------------------ */
function rayWorld(colliders, o, d, maxT) {
  let best = null;
  for (const c of colliders) {
    const r = rayCollider(o, d, c, maxT);
    if (r && r.t >= 0 && r.t < (best ? best.t : maxT)) {
      best = { t: r.t, axis: r.axis, sign: r.sign, collider: c };
    }
  }
  // 第 159 批：多地形地图 —— 射线与起伏地形（山坡 / 河床）求交：1m 粗采样 + 4 次二分细化；仅对带 terrainY 的地图启用
  const ty = colliders && colliders.terrainY;
  if (typeof ty === 'function' && maxT > 0) {
    const lim = best ? best.t : maxT;
    let pt = 0, ph = o.y - ty(o.x, o.z);
    if (ph > 0.001) {
      const step = 1.0;
      let found = -1;
      while (pt < lim) {
        const nt = Math.min(lim, pt + step);
        const nx = o.x + d.x * nt, ny = o.y + d.y * nt, nz = o.z + d.z * nt;
        const nh = ny - ty(nx, nz);
        if (nh <= 0) {
          let lo = pt, hi = nt;
          for (let k = 0; k < 4; k++) {
            const mid = (lo + hi) * 0.5;
            const mh = (o.y + d.y * mid) - ty(o.x + d.x * mid, o.z + d.z * mid);
            if (mh <= 0) hi = mid; else lo = mid;
          }
          found = hi; break;
        }
        pt = nt; ph = nh;
      }
      if (found >= 0 && found <= lim) best = { t: found, axis: 'terrain', sign: -1, collider: null };
    }
  }
  return best;
}
G.rayWorld = rayWorld;
/* 第 186 批：溪谷山镇水面判定 / 射线求交 —— 仅在地图带 waterY 且落点位于可见河道（terrainY < waterY）时生效 */
G.waterVisibleAt = function (map, x, z) {
  if (!map || map.waterY == null) return false;
  const ti = map.terrainInfo;
  if (ti && ti.riverCx) { if (Math.abs(x - ti.riverCx(z)) > 5.6) return false; }
  if (typeof map.terrainY === 'function') return map.terrainY(x, z) < map.waterY - 0.002;
  return true;
};
G.rayWater = function (map, o, d, maxT) {
  if (!map || map.waterY == null || !o || !d || d.y >= -1e-4) return null;
  const wy = map.waterY;
  if (o.y <= wy) return null;
  const t = (wy - o.y) / d.y;
  if (t <= 0.02 || t > maxT) return null;
  const x = o.x + d.x * t, z = o.z + d.z * t;
  if (!G.waterVisibleAt(map, x, z)) return null;
  return { t: t, x: x, y: wy, z: z };
};
/* 第 187 批：涉水 / 地表材质 / 材质脚步 公共判定 */
G.waterDepthAt = function (map, x, z, y) {
  if (!map || map.waterY == null || !G.waterVisibleAt(map, x, z)) return 0;
  if (y != null && y > map.waterY - 0.22) return 0;   // 站在桥面/水面之上，不算涉水
  const g = (typeof map.terrainY === 'function') ? map.terrainY(x, z) : (map.waterY - 1);
  return Math.max(0, map.waterY - g);
};
G.wadingSpeedMul = function (map, x, z, y) {
  const d = G.waterDepthAt(map, x, z, y);
  if (d < 0.10) return 1;
  return clamp(1 - d * 0.42, 0.42, 0.90);   // 溪谷山镇河心约 1.03m 深 → 0.57 倍移速
};
/* 第 190 批：游泳系统公共判定 —— 水深超过 SWIM_DEPTH 自动收枪漂浮游泳；浅水仍按涉水行走 */
G.SWIM_DEPTH = 0.78;          // 触发游泳的最小水深（溪谷山镇河心约 1.03m，河道中央约 7.3m 宽为游泳区）
G.SWIM_FLOAT_Y = 0.88;        // 漂浮时身体基准点位于水面下方的距离（躯干贴水面，眼位在水面上方约 0.24m）
G.canSwimAt = function (map, x, z, y) {
  return G.waterDepthAt(map, x, z, y) > G.SWIM_DEPTH;
};
G.swimFloatY = function (map, x, z) {
  if (!map || map.waterY == null) return 0;
  const gy = (G.groundY ? G.groundY(map, x, z, map.waterY - 0.4) : ((typeof map.terrainY === 'function') ? map.terrainY(x, z) : 0));
  return Math.max(gy, map.waterY - G.SWIM_FLOAT_Y);
};
G.surfaceTypeAt = function (map, x, y, z) {
  if (!map) return 'stone';
  const wy = map.waterY;
  if (wy != null && G.waterVisibleAt(map, x, z)) {
    if (y == null || y <= wy - 0.16) return 'water';
  }
  const id = map.id || (map.meta && map.meta.id) || '';
  if (id === 'riverbend') {
    if (y != null && map.platforms) {
      for (let i = 0; i < map.platforms.length; i++) {
        const q = map.platforms[i];
        if (x >= q.minx && x <= q.maxx && z >= q.minz && z <= q.maxz && Math.abs(y - q.y) < 0.35) return q.y < 0.25 ? 'wood' : 'stone';   // 木桥 / 石桥
      }
    }
    return 'grass';
  }
  const k = (map.meta && (map.meta.kind || map.meta.theme)) || '';
  if (k === 'snow') return 'snow';
  if (k === 'desert') return (id === 'island') ? 'sand' : 'sand';
  if (k === 'island') return 'sand';
  if (k === 'jungle') return 'grass';
  if (k === 'harbor') return (id === 'docks' || id === 'arcticport') ? 'wood' : 'stone';
  if (k === 'factory' || k === 'metro') return (id === 'factory' || id === 'reactor') ? 'metal' : 'stone';
  if (k === 'train') return 'stone';
  if (k === 'urban' || k === 'night') return 'stone';
  return 'dirt';
};
G.footstepSound = function (surf) {
  return ({ water: 'stepWater', wood: 'stepWood', stone: 'stepStone', grass: 'stepGrass', dirt: 'stepDirt', sand: 'stepSand', snow: 'stepSnow', metal: 'stepMetal' })[surf] || 'step';
};
/* 统一脚步：按地表材质选择音色 + 声音空间化 + 水面涟漪/草地尘土；返回地表类型 */
G.playFootstep = function (game, actor, opt) {
  const map = game && game.map; if (!map || !actor || !actor.pos) return 'stone';
  const p = actor.pos, y = p.y;
  const surf = G.surfaceTypeAt(map, p.x, y, p.z);
  const nm = G.footstepSound(surf);
  const o = opt || {};
  const sp = (o.spatial || o.isBot) ? { x: p.x, z: p.z, maxDist: 26, minDist: 1.2 } : null;
  if (sp) sfx(nm, { spatial: sp, vol: o.vol || 1 }); else sfx(nm, { vol: o.vol || 1 });
  if (surf === 'water') {
    if (G.waterSplash) G.waterSplash(game, p.x, map.waterY, p.z, o.splash || 0.42, { sfx: false });
    if (typeof FX !== 'undefined' && FX.burst && Math.random() < 0.45) FX.burst(p.x, map.waterY + 0.04, p.z, 1, 0xd8eef8, 0.9, 0.035, 0.3, { up: 0.9, g: 9, floor: map.waterY + 0.01 });
  } else if (surf === 'grass' || surf === 'sand' || surf === 'snow' || surf === 'dirt') {
    if (typeof FX !== 'undefined' && FX.burst && Math.random() < 0.45) {
      const col = surf === 'snow' ? 0xe9f1f9 : (surf === 'sand' ? 0xd8c58f : (surf === 'dirt' ? 0x826a4e : 0x507a3e));
      FX.burst(p.x, y + 0.04, p.z, 1, col, 0.5, 0.045, 0.32, { up: 0.5, g: 6, floor: y + 0.01 });
    }
  }
  actor._surface = surf;
  return surf;
};
/* 第 57 批：第三人称相机 3D 防穿 —— 从角色眼位向理想越肩机位做「带半径球体」的等距扫掠：
 * 每一小步都检查相机近裁剪球（margin≈0.26m）是否碰到墙体 / 门楣 / 低顶 / 掩体 / 圆柱，
 * 一旦碰到就停在上一安全步；这样既不会穿进墙里，也能在低门楣下提前收近，不会卡在门槛中间。 */
function camSphereHits(cols, x, y, z, r) {
  const r2 = r * r;
  for (let i = 0; i < cols.length; i++) {
    const c = cols[i];
    if (c.shape === 'cyl') {
      const rr = c.r || (c.w * 0.5) || 0.3;
      const hx = x - c.x, hz = z - c.z, hr = Math.hypot(hx, hz) - rr;
      const y0 = c.miny || 0, y1 = c.maxy != null ? c.maxy : c.top;
      const vy = y < y0 ? y0 - y : (y > y1 ? y - y1 : 0);
      const hd = hr > 0 ? hr : 0;
      if (hd * hd + vy * vy < r2) return true;
    } else {
      const cx = x < c.minx ? c.minx - x : (x > c.maxx ? x - c.maxx : 0);
      const cy = y < c.miny ? c.miny - y : (y > c.maxy ? y - c.maxy : 0);
      const cz = z < c.minz ? c.minz - z : (z > c.maxz ? z - c.maxz : 0);
      if (cx * cx + cy * cy + cz * cz < r2) return true;
    }
  }
  return false;
}
function camSweep(cols, from, to, margin) {
  margin = margin == null ? 0.26 : margin;
  const vx = to.x - from.x, vy = to.y - from.y, vz = to.z - from.z;
  const L = Math.hypot(vx, vy, vz);
  if (!cols || !cols.length || L < 1e-4) return { x: to.x, y: to.y, z: to.z, frac: 1, hit: false };
  const steps = Math.max(2, Math.ceil(L / 0.14));
  let safe = 1;
  for (let i = 1; i <= steps; i++) {
    const f = i / steps;
    if (camSphereHits(cols, from.x + vx * f, from.y + vy * f, from.z + vz * f, margin)) { safe = (i - 1) / steps; break; }
  }
  if (safe >= 0.9999) return { x: to.x, y: to.y, z: to.z, frac: 1, hit: false };
  const dist = Math.max(0, L * safe - 0.04);
  const ux = vx / L, uy = vy / L, uz = vz / L;
  return { x: from.x + ux * dist, y: from.y + uy * dist, z: from.z + uz * dist, frac: dist / L, hit: true };
}
G.camSweep = camSweep;

function losClear(colliders, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
  const len = Math.hypot(dx, dy, dz);
  if (len < 0.2) return true;
  const o = { x: a.x, y: a.y, z: a.z }, d = { x: dx / len, y: dy / len, z: dz / len };
  const hit = rayWorld(colliders, o, d, len);
  return !hit;
}
G.losClear = losClear;

/* ------------------------------ 第 14 批：像素方块干员模型（与像素地图同画风） ------------------------------ */
const OP_TEX_CACHE = new Map(), OP_MAT_CACHE = new Map();
function opShade(hex, f) {
  hex = (hex >>> 0) & 0xffffff;
  const r = (hex >> 16) & 255, g = (hex >> 8) & 255, b = hex & 255;
  const m = v => clamp(Math.round(f >= 0 ? v + (255 - v) * f : v * (1 + f)), 0, 255);
  return (m(r) << 16) | (m(g) << 8) | m(b);
}
/* 16×16 硬边像素贴图（NearestFilter）：迷彩军服 / 战术背心 / 头盔 / 二次元正脸 / 护目镜等 */
/* 第 149 批：角色材质细腻化 —— 高清贴图分辨率按设备降级（桌面 64×64 / 手机或低画质 32×32，原 16×16） */
function opTexN() {
  let lowQ = false;
  try { const q = G.S && G.S.settings && G.S.settings.quality; lowQ = q === 'low'; } catch (e) {}
  return (_PIX_TOUCH || lowQ) ? 32 : 64;
}
/* 高清程序化角色贴图（线性过滤 + mipmap）：布纹 / 皮革 / 金属高光 / 皮肤色阶，保留方块造型与像素级配色规则 */
function opPixelTex(kind, a, b, seed) {
  const N = opTexN();
  const key = kind + '|' + a + '|' + b + '|' + (seed || 0) + '@' + N;
  let t = OP_TEX_CACHE.get(key); if (t) return t;
  const cv = document.createElement('canvas'); cv.width = cv.height = N;
  const c = cv.getContext('2d');
  const rng = mulberry32((a * 131 + b * 17 + (seed || 1) * 997) | 0);
  const U = N / 16;
  const H = col => '#' + ((col >>> 0) & 0xffffff).toString(16).padStart(6, '0');
  const P = (x, y, col, w, h) => { c.fillStyle = H(col); c.fillRect(Math.round(x * U), Math.round(y * U), Math.max(1, Math.round((w || 1) * U)), Math.max(1, Math.round((h || 1) * U))); };
  const fa = (x, y, w, h, col, alpha) => { c.globalAlpha = alpha == null ? 1 : alpha; P(x, y, col, w, h); c.globalAlpha = 1; };
  const grad = (c0, c1) => { const gr = c.createLinearGradient(0, 0, N * 0.35, N); gr.addColorStop(0, H(c0)); gr.addColorStop(1, H(c1)); c.fillStyle = gr; c.fillRect(0, 0, N, N); };
  const weave = (step, alpha) => {
    c.save();
    for (let y = 0; y < N; y += step) { c.fillStyle = 'rgba(255,255,255,' + alpha + ')'; c.fillRect(0, y, N, 1); c.fillStyle = 'rgba(0,0,0,' + (alpha * 1.15) + ')'; c.fillRect(0, y + 1, N, 1); }
    for (let x = 0; x < N; x += step) { c.fillStyle = 'rgba(0,0,0,' + (alpha * 0.55) + ')'; c.fillRect(x, 0, 1, N); }
    c.restore();
  };
  const specks = (base, n, amt, alpha) => {
    for (let i = 0; i < n; i++) {
      const x = rng() * N, y = rng() * N, w = 1 + rng() * U * 0.8, h = 1 + rng() * U * 0.45;
      const col = rng() < 0.5 ? opShade(base, -amt) : opShade(base, amt);
      c.fillStyle = 'rgba(' + rgbOf(col).join(',') + ',' + alpha + ')';
      c.fillRect(x, y, w, h);
    }
  };
  const stitch = (x, y, w, col) => {
    c.fillStyle = H(col);
    const yPx = Math.round(y * U), hPx = Math.max(1, Math.round(U * 0.18));
    for (let i = 0; i < w; i += 1.5) c.fillRect(Math.round((x + i) * U), yPx, Math.max(1, Math.round(U * 0.75)), hPx);
  };
  // 基础：渐变底色
  grad(opShade(a, 0.12), opShade(a, -0.14));
  if (kind === 'uni') {
    // 迷彩军服：渐变迷彩块 + 细密斜纹/织纹 + 缝线与口袋暗线
    grad(opShade(a, 0.14), opShade(a, -0.14));
    weave(Math.max(2, Math.round(N / 20)), 0.045);
    for (let i = 0; i < 24; i++) {
      const x = rng() * 15, y = rng() * 15, w = 1.1 + rng() * 2.5, h = 0.9 + rng() * 2.0;
      const col = rng() < 0.5 ? opShade(a, -0.26) : opShade(a, 0.19);
      fa(x, y, w, h, col, 0.4);
    }
    fa(0, 3.1, 16, 0.16, 0x000000, 0.2); fa(0, 3.42, 16, 0.12, opShade(a, 0.48), 0.32);
    fa(9.6, 6.0, 5.8, 0.14, 0x000000, 0.22); stitch(10.0, 5.2, 4.8, opShade(a, 0.5));
    P(0, 15, b, 16, 1);
    fa(0, 0, 16, 0.9, opShade(a, 0.24), 0.5);
    specks(a, 20, 0.12, 0.15);
  } else if (kind === 'vest') {
    // 战术背心：织带横条 + 胸袋 + 金属扣具高光 + 缝线
    grad(opShade(a, 0.15), opShade(a, -0.22));
    weave(3, 0.055);
    for (let y = 0; y < 16; y += 4) { fa(0, y, 16, 0.55, opShade(a, -0.34), 0.72); fa(0, y + 0.55, 16, 0.22, opShade(a, 0.30), 0.38); }
    fa(1.6, 4.2, 4.8, 4.8, opShade(a, -0.18), 0.55); fa(9.6, 4.2, 4.8, 4.8, opShade(a, -0.18), 0.55);
    fa(1.9, 4.5, 4.2, 0.25, opShade(a, 0.4), 0.5); fa(9.9, 4.5, 4.2, 0.25, opShade(a, 0.4), 0.5);
    P(2.4, 5.4, b, 2.3, 0.55); P(10.3, 5.4, b, 2.3, 0.55);
    fa(2.6, 5.35, 1.0, 0.16, 0xffffff, 0.5); fa(10.5, 5.35, 1.0, 0.16, 0xffffff, 0.5);
    fa(7.1, 0, 1.8, 16, opShade(a, -0.46), 0.78);
    P(0, 15, opShade(a, -0.42), 16, 1);
    stitch(0.5, 2.0, 15, opShade(a, 0.55));
    stitch(0.5, 12.2, 15, opShade(a, 0.42));
  } else if (kind === 'skin') {
    // 皮肤：柔和肤色渐变 + 毛孔细噪 + 边缘暖阴影，去掉块状像素斑
    grad(opShade(a, 0.14), opShade(a, -0.11));
    fa(0, 14.2, 16, 1.8, opShade(a, -0.14), 0.55);
    fa(2.0, 1.8, 5.2, 1.5, opShade(a, 0.16), 0.3);
    specks(a, 30, 0.05, 0.16);
  } else if (kind === 'face' || kind === 'face_closed') {
    // 第 152 批：二次元正脸眼睛可爱化——缩小圆眼/去掉大块黑眼眶，柔和弯眉、水润高光、腮红与猫嘴；闭眼为弯弯睫毛
    // （保持逻辑坐标 16 格，像素取样点 (3.5,7.5) 仍为纯白高光，(3.5,7.5) 闭眼仍为深色睫毛）
    const closed = kind === 'face_closed';
    const ell = (x, y, rx, ry, fill, alpha) => {
      c.save(); c.globalAlpha = alpha == null ? 1 : alpha;
      c.fillStyle = typeof fill === 'string' ? fill : H(fill);
      c.beginPath(); c.ellipse(x * U, y * U, rx * U, ry * U, 0, 0, Math.PI * 2); c.fill(); c.restore();
    };
    const curve = (x0, y0, qx, qy, x1, y1, col, lw, alpha) => {
      c.save(); c.globalAlpha = alpha == null ? 1 : alpha; c.strokeStyle = H(col);
      c.lineWidth = Math.max(1, lw * U); c.lineCap = 'round'; c.lineJoin = 'round';
      c.beginPath(); c.moveTo(x0 * U, y0 * U); c.quadraticCurveTo(qx * U, qy * U, x1 * U, y1 * U); c.stroke(); c.restore();
    };
    grad(opShade(a, 0.13), opShade(a, -0.10));
    // 腮红柔光（去掉硬边色块）
    for (const bx of [3.0, 13.0]) {
      const rg = c.createRadialGradient(bx * U, 10.45 * U, 0.2 * U, bx * U, 10.45 * U, 2.6 * U);
      rg.addColorStop(0, 'rgba(255,150,175,0.52)'); rg.addColorStop(1, 'rgba(255,150,175,0)');
      c.fillStyle = rg; c.fillRect((bx - 2.9) * U, 7.5 * U, 5.8 * U, 6.0 * U);
    }
    // 顶部发际/刘海投影
    fa(0, 0, 16, 1.7, opShade(a, 0.02), 0.62); fa(0, 0, 16, 0.8, opShade(a, -0.15), 0.32);
    // 小嘴边：猫嘴 ω + 腮红斜线
    curve(6.92, 12.0, 7.46, 12.88, 8.0, 12.0, opShade(a, -0.48), 0.30, 0.86);
    curve(8.0, 12.0, 8.54, 12.88, 9.08, 12.0, opShade(a, -0.48), 0.30, 0.86);
    for (const bx of [2.45, 2.95, 3.45]) curve(bx, 10.15, bx + 0.12, 10.42, bx + 0.22, 10.68, 0xff8fa8, 0.17, 0.34);
    for (const bx of [12.55, 13.05, 13.55]) curve(bx, 10.15, bx - 0.12, 10.42, bx - 0.22, 10.68, 0xff8fa8, 0.17, 0.34);
    // 柔和弯眉（细弧线，替代粗直眉条）
    curve(3.15, 4.15, 4.5, 3.62, 5.95, 4.15, opShade(a, -0.38), 0.30, 0.62);
    curve(10.05, 4.15, 11.5, 3.62, 12.85, 4.15, opShade(a, -0.38), 0.30, 0.62);
    if (!closed) {
      for (const cx of [4.55, 11.45]) {
        // 柔和眼白 + 缩小虹膜（纵向约 3 格，旧版约 5 格）
        ell(cx, 7.05, 1.58, 1.48, 0xfffaf4, 0.96);
        ell(cx, 7.14, 1.33, 1.38, 0x2c222b, 0.96);
        const eg = c.createRadialGradient(cx * U, 6.78 * U, 0.15 * U, cx * U, 7.32 * U, 1.55 * U);
        eg.addColorStop(0, H(opShade(b, 0.48))); eg.addColorStop(0.48, H(opShade(b, 0.06))); eg.addColorStop(1, H(opShade(b, -0.42)));
        c.save(); c.fillStyle = eg; c.beginPath(); c.ellipse(cx * U, 7.18 * U, 1.12 * U, 1.20 * U, 0, 0, Math.PI * 2); c.fill(); c.restore();
        ell(cx, 7.28, 0.55, 0.70, 0x241c28, 0.90);
        // 上眼睑弧线 + 外眼角小睫毛（圆润不生硬）
        curve(cx - 1.62, 6.85, cx, 4.55, cx + 1.62, 6.85, 0x2a2029, 0.38, 0.95);
        const side = cx < 8 ? -1 : 1;
        curve(cx + side * 1.42, 6.28, cx + side * 1.72, 6.22, cx + side * 1.96, 6.42, 0x2a2029, 0.26, 0.90);
        // 主高光（覆盖 (3.5,7.5) 取样点，桌面/手机分辨率均为纯白）+ 小高光
        ell(cx - 0.77, 7.68, 0.68, 0.65, 0xffffff, 1);
        ell(cx + 0.52, 6.55, 0.22, 0.22, 0xffffff, 0.92);
        ell(cx + 0.26, 8.12, 0.13, 0.13, 0xffffff, 0.70);
      }
    } else {
      // 闭眼：柔和眼皮阴影 + 弯弯下眼睑睫毛弧线（(3.5,6.5) 仍为肤色眼皮，(3.5,7.5) 仍为深色睫毛）
      for (const cx of [4.55, 11.45]) {
        ell(cx, 6.92, 1.42, 0.56, opShade(a, -0.20), 0.50);
        curve(cx - 1.55, 6.95, cx, 9.55, cx + 1.55, 6.95, 0x2a2029, 0.86, 0.95);
        const side = cx < 8 ? -1 : 1;
        curve(cx + side * 1.45, 6.95, cx + side * 1.74, 6.82, cx + side * 1.96, 7.02, 0x2a2029, 0.26, 0.90);
      }
    }
  } else if (kind === 'helm') {
    // 头盔/帽子：硬壳渐变 + 细纹 + 漆面高光 + 金属/帽带
    grad(opShade(a, 0.22), opShade(a, -0.22));
    weave(Math.max(2, Math.round(N / 24)), 0.03);
    specks(a, 26, 0.18, 0.2);
    fa(0, 7, b, 16, 1, 0.9); fa(0, 7.85, 16, 0.26, 0xf0f0f0, 0.28);
    P(0, 13, opShade(a, -0.38), 16, 2); P(0, 0, opShade(a, 0.16), 16, 0.7);
    fa(3.5, 2.2, 4.5, 0.9, 0xffffff, 0.22); fa(11.3, 8.8, 2.4, 0.35, 0xffffff, 0.14);
  } else if (kind === 'visor') {
    // 护目镜：深色玻璃 + 青色扫描带渐变 + 斜向镜面反光
    grad(0x182532, 0x070c12);
    const vg = c.createLinearGradient(0, 5 * U, 0, 10 * U);
    vg.addColorStop(0, H(opShade(b, 0.35))); vg.addColorStop(0.45, H(opShade(b, -0.1))); vg.addColorStop(1, H(opShade(b, -0.55)));
    c.fillStyle = vg; c.fillRect(0, Math.round(5 * U), N, Math.round(5 * U));
    c.save(); c.globalAlpha = 0.26; c.fillStyle = '#ffffff';
    c.beginPath(); c.moveTo(2 * U, 5 * U); c.lineTo(6.2 * U, 5 * U); c.lineTo(3.5 * U, 10 * U); c.lineTo(0.5 * U, 10 * U); c.closePath(); c.fill(); c.restore();
    fa(2, 6, 5, 0.7, 0xd9f6ff, 0.75);
    P(0, 11, opShade(b, -0.55), 16, 2); P(2, 13, 0x0c141c, 12, 2);
  } else if (kind === 'boot') {
    // 战靴：皮革渐变 + 鞋头高光 + 缝线 + 鞋底
    grad(opShade(a, 0.14), opShade(a, -0.3)); weave(3, 0.04);
    P(0, 10, opShade(a, -0.42), 16, 6); P(0, 10, b, 16, 0.8); P(0, 14, opShade(a, -0.6), 16, 2);
    stitch(0.5, 9.2, 15, opShade(a, 0.38)); fa(2, 2, 4, 1, 0xffffff, 0.14);
  } else if (kind === 'glove') {
    // 战术手套：皮革/织物 + 指节高光 + 缝线
    grad(opShade(a, 0.13), opShade(a, -0.24)); weave(2, 0.05);
    fa(0, 3, 16, 0.7, opShade(a, 0.25), 0.55); fa(0, 9, 16, 0.7, opShade(a, -0.35), 0.55);
    P(0, 14, b, 16, 1.4); P(0, 15.2, opShade(a, -0.42), 16, 0.8);
  } else {
    grad(opShade(a, 0.1), opShade(a, -0.12)); weave(3, 0.03);
  }
  c.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(cv);
  // 第 149 批：高清细致贴图用线性过滤 + mipmap 保平滑细节；各向异性沿用桌面 8x / 手机 4x
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.anisotropy = PIX_ANISO_EFF;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  // 第 104 批性能：角色贴图以底色 a 为主，直接给出平均色缓存（低模 rig / LOD 顶点色取平均用）
  { const ac = rgbOf(a); tex.__avg = [ac[0] / 255, ac[1] / 255, ac[2] / 255]; }
  OP_TEX_CACHE.set(key, tex);
  return tex;
}
function opMat(kind, a, b, seed, emissive) {
  const textured = (kind === 'face' || kind === 'face_closed');
  const key = kind + '|' + a + '|' + b + '|' + (seed || 0) + '|' + (emissive != null ? 1 : 0) + '@' + (textured ? opTexN() : 'flat');
  let m = OP_MAT_CACHE.get(key); if (m) return m;
  if (textured) {
    const opt = { map: opPixelTex(kind, a, b, seed) };
    if (emissive != null) { opt.emissive = new THREE.Color(emissive); opt.emissiveIntensity = 0.55; }
    m = new THREE.MeshLambertMaterial(opt);
  } else {
    // 第 163 批：战地模拟器（Ravenfield）式纯色平直着色 —— 战术服/背心/头盔/皮肤/靴子全部平涂纯色，不再叠像素噪点贴图
    // 第 165 批：护目镜改回参考图样式 —— 深色镜片底 + 暗青蓝自发光 0.5（不随角色变色、不刺眼）
    const col = a;
    m = new THREE.MeshLambertMaterial({ color: col, flatShading: true });
    if (kind === 'visor') { m.emissive = new THREE.Color(b); m.emissiveIntensity = 0.5; }
    else if (emissive != null) { m.emissive = new THREE.Color(emissive); m.emissiveIntensity = 0.5; }
    else { m.emissive = new THREE.Color(col).multiplyScalar(0.10); }
  }
  m.__shared = true;   // 第 109 批：缓存材质在干员/枪模销毁时不得 dispose
  OP_MAT_CACHE.set(key, m); return m;
}
G.opPixelTex = opPixelTex;


/* ---- 第 24 批：远距离 LOD 低模「可动手脚架」—— 不是单网格冻住的立正模型，而是带髋/肩枢轴的 Q 版方块小人（躯干/头/双腿/双臂/简化枪，约 8 个网格），
 * 远距离继续复用 Actor.animate 的走跑/蹲趴/滑铲/换弹/近战/投掷动作 → 远看也在迈步走路，不再「立正滑行」 ---- */
const _rigMatCache = {};
function rigMat(color) {
  const k = (color >>> 0);
  if (!_rigMatCache[k]) {
    /* 第 78 批：修「角色远看是一团黑，靠近才恢复颜色」——
       远距离显示的是这具可动手脚架，原来直接用角色原始配色 + 纯 Lambert（没有任何自发光）。
       深色战术服 / 头盔在无直射光时只剩一点环境光 → 远看就像黑剪影。
       和近景精细模型（像素贴图本身带亮部 + 部件带 emissive）对齐：gamma 提亮 + 同色自发光。 */
    const c = new THREE.Color(k);
    const _rgb = { r: c.r, g: c.g, b: c.b };
    try { c.getRGB(_rgb, THREE.SRGBColorSpace); } catch (e) {}   // 在 sRGB 显示域里提亮（r157 支持；不支持的版本退回原值）
    const lift = v => clamp(v * 0.86 + 0.14, 0, 1);              // 暗色抬升明显、亮色/肤色不炸白
    // 第 89 批：靴子/护目镜等由深色混黑得到的配件，抬升后仍可能低于亮度阈值 → 统一拉向白色保证 sRGB 感知亮度 ≥ 0.24（固定种子回归 t128 稳定通过）
    let lr = lift(_rgb.r), lg = lift(_rgb.g), lb = lift(_rgb.b);
    const lum0 = 0.2126 * lr + 0.7152 * lg + 0.0722 * lb, MIN_LUM = 0.24;
    if (lum0 < MIN_LUM) { const k = (MIN_LUM - lum0) / (1 - lum0); lr += (1 - lr) * k; lg += (1 - lg) * k; lb += (1 - lb) * k; }
    const out = new THREE.Color();
    try { out.setRGB(lr, lg, lb, THREE.SRGBColorSpace); } catch (e) { out.setRGB(lr, lg, lb); }
    _rigMatCache[k] = new THREE.MeshLambertMaterial({
      color: out,
      emissive: out.clone().multiplyScalar(0.22)                  // 同色弱自发光：背光面/阴影里也不至于变成黑剪影
    });
    _rigMatCache[k].__shared = true;                              // 第 109 批：低模材质缓存共享
  }
  return _rigMatCache[k];
}
/* 第 104 批：二次元 / 动漫角色专属鞋子（6 款随机：运动鞋 / 短靴 / 玛丽珍 / 毛绒便鞋 / 轻甲战靴 / 凉鞋）；
   只有 of.anime 角色调用，其他角色保持原战术战靴不变；玩家 / 人机 / 大厅均按 seed + 角色哈希可复现随机 */
const ANIME_SHOE_STYLES = [
  { style: 'sport', name: '运动鞋', main: 0xf4f6fa, acc: 0xff5a7a, sole: 0x20242b },
  { style: 'boot', name: '短靴', main: 0x2a2f3a, acc: 0xd8a72c, sole: 0x121418 },
  { style: 'mary', name: '玛丽珍', main: 0x1e2430, acc: 0xf2f4f8, sole: 0x0f1115 },
  { style: 'slipper', name: '毛绒便鞋', main: 0xffc7dd, acc: 0xffffff, sole: 0xe9d9df },
  { style: 'armor', name: '轻甲战靴', main: 0xd7dde5, acc: 0xff6b3d, sole: 0x333942 },
  { style: 'sandal', name: '凉鞋', main: 0x8a5a3c, acc: 0xf1d7b0, sole: 0x3b2a1e }
];
function animeShoePick(of, seed) {
  of = of || OUTFITS[0];
  let h = ((Number(seed) || 0) * 2654435761) ^ ((of.name || '').length * 97) ^ ((of.hair != null ? of.hair : of.helm) & 0xffff) ^ ((of.uni || 0) & 0xffff);
  h = (h ^ (h >>> 15)) >>> 0; h = Math.imul(h, 2246822519) >>> 0; h = (h ^ (h >>> 13)) >>> 0;
  const idx = h % ANIME_SHOE_STYLES.length, base = ANIME_SHOE_STYLES[idx];
  return { idx, style: base.style, name: base.name,
    main: mixColor(base.main, of.accent, 0.20), acc: mixColor(base.acc, of.hair != null ? of.hair : of.helm, 0.25), sole: base.sole };
}
function addAnimeShoe(hip, s, of, seed, box, makeMat, low) {
  const p = animeShoePick(of, seed), idx = p.idx;
  const put = (parent, w, h, d, mat, x, y, z) => box(parent, w, h, d, mat, x, y + 0.035, z || 0);   // 整体抬高 3.5cm，使鞋底与旧战靴地面接触一致
  const mainM = makeMat(p.main, 41 + idx), accM = makeMat(p.acc, 48 + idx), soleM = makeMat(p.sole, 55 + idx);
  // 鞋底 + 中底
  put(hip, 0.215 * s, 0.065, 0.35, soleM, 0, -0.945, -0.05);
  if (!low) put(hip, 0.205 * s, 0.022, 0.335, accM, 0, -0.905, -0.05);
  // 鞋跟 + 鞋面 + 鞋头
  put(hip, 0.2 * s, 0.115, 0.16, mainM, 0, -0.868, 0.04);
  put(hip, 0.195 * s, 0.095, 0.19, mainM, 0, -0.878, -0.105);
  put(hip, 0.18 * s, 0.07, 0.11, accM, 0, -0.895, -0.175);
  if (idx === 0) {                       // 运动鞋：侧条 + 鞋舌 + 鞋带
    put(hip, 0.03 * s, 0.07, 0.22, accM, 0.102 * s, -0.878, -0.05);
    put(hip, 0.03 * s, 0.07, 0.22, accM, -0.102 * s, -0.878, -0.05);
    put(hip, 0.1 * s, 0.055, 0.05, accM, 0, -0.825, 0.02);
    if (!low) for (let k = 0; k < 3; k++) put(hip, 0.12 * s, 0.018, 0.018, accM, 0, -0.872 - k * 0.022, -0.055 - k * 0.038);
  } else if (idx === 1) {                // 短靴：加高鞋筒 + 翻边 + 搭扣
    put(hip, 0.175 * s, 0.2, 0.19, mainM, 0, -0.8, 0.025);
    put(hip, 0.195 * s, 0.055, 0.215, accM, 0, -0.705, 0.025);
    if (!low) { put(hip, 0.2 * s, 0.035, 0.06, accM, 0, -0.82, -0.07); put(hip, 0.05, 0.018, 0.05, soleM, 0.108 * s, -0.82, -0.07); put(hip, 0.05, 0.018, 0.05, soleM, -0.108 * s, -0.82, -0.07); }
  } else if (idx === 2) {                // 玛丽珍：脚背横带 + 小方跟
    put(hip, 0.212 * s, 0.038, 0.055, accM, 0, -0.842, -0.085);
    put(hip, 0.06, 0.03, 0.065, mainM, 0.105 * s, -0.842, -0.085);
    put(hip, 0.06, 0.03, 0.065, mainM, -0.105 * s, -0.842, -0.085);
    put(hip, 0.16 * s, 0.05, 0.11, soleM, 0, -0.975, 0.08);
  } else if (idx === 3) {                // 毛绒便鞋：厚毛绒鞋口 + 圆头
    put(hip, 0.22 * s, 0.09, 0.16, accM, 0, -0.838, 0.055);
    put(hip, 0.215 * s, 0.055, 0.115, accM, 0, -0.858, -0.145);
    if (!low) for (let k = 0; k < 4; k++) put(hip, 0.045 * s, 0.05, 0.05, accM, (k % 2 ? 0.075 : -0.075) * s, -0.79, k < 2 ? 0.085 : -0.005);
  } else if (idx === 4) {                // 轻甲战靴：厚护甲片 + 侧甲 + 后跟甲
    put(hip, 0.205 * s, 0.085, 0.115, accM, 0, -0.892, -0.165);
    put(hip, 0.04 * s, 0.09, 0.22, accM, 0.104 * s, -0.865, -0.04);
    put(hip, 0.04 * s, 0.09, 0.22, accM, -0.104 * s, -0.865, -0.04);
    put(hip, 0.19 * s, 0.17, 0.055, mainM, 0, -0.835, 0.135);
    if (!low) put(hip, 0.16 * s, 0.05, 0.15, mainM, 0, -0.78, 0.04);
  } else {                               // 凉鞋：鞋底 + 三条绑带
    put(hip, 0.2 * s, 0.045, 0.06, accM, 0, -0.866, -0.12);
    put(hip, 0.2 * s, 0.045, 0.05, accM, 0, -0.862, -0.005);
    put(hip, 0.205 * s, 0.055, 0.07, accM, 0, -0.865, 0.095);
    put(hip, 0.17 * s, 0.05, 0.17, mainM, 0, -0.825, 0.085);
    if (!low) put(hip, 0.07 * s, 0.04, 0.055, accM, 0, -0.86, -0.06);
  }
}
function buildOperatorRig(of, gender, gear) {
  of = of || OUTFITS[0];
  const s = gender === 'female' ? 0.93 : 1.0;
  const root = new THREE.Group(); root.name = 'actorRig'; root.visible = false;
  const mUni = rigMat(of.uni), mVest = rigMat(of.vest), mHelm = rigMat(of.helm), mBoot = rigMat(mixColor(of.helm, 0x000000, 0.36)), mDark = rigMat(0x1a2026);
  const hairC = of.hair != null ? of.hair : of.helm;
  const mHair = rigMat(hairC);
  const box = (parent, w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(CH_BOX, mat); m.scale.set(w, h, d); m.position.set(x || 0, y || 0, z || 0); parent.add(m); return m; };
  // 躯干 + 战术背心 + 骨盆（第 87 批：角色正面为 -Z，背心前板与背包按真实前后方向摆放；整体下移避免挡脸）
  box(root, 0.5 * s, 0.5, 0.3, mUni, 0, 1.3, 0);
  box(root, 0.54 * s, 0.38, 0.35, mVest, 0, 1.32, 0);
  box(root, 0.46 * s, 0.2, 0.29, mUni, 0, 0.97, 0);
  /* 第 82 批：远距低模同步带战斗背心前板 + 战术背包（与近景同款随机）；不传 gear 时给默认款 */
  const mGear = rigMat(mixColor(of.vest, 0x000000, 0.26));
  const _pk = mixColor(of.vest, of.helm, 0.38);
  const mPack = rigMat(_pk), mPackDk = rigMat(mixColor(_pk, 0x000000, 0.32));
  const vs = (gear && gear.vest != null) ? (gear.vest | 0) : 1, ps = (gear && gear.pack != null) ? (gear.pack | 0) : 1;
  if (vs === 2) { box(root, 0.46 * s, 0.28, 0.07, mGear, 0, 1.32, -0.17); box(root, 0.5 * s, 0.065, 0.26, mGear, 0, 1.51, 0); }
  else if (vs === 1) { box(root, 0.38 * s, 0.25, 0.07, mGear, 0, 1.33, -0.17); box(root, 0.28 * s, 0.05, 0.05, mPackDk, 0, 1.27, -0.2); }
  else { box(root, 0.34 * s, 0.16, 0.06, mGear, 0, 1.33, -0.17); }
  if (ps === 0) box(root, 0.28 * s, 0.32, 0.12, mPack, 0, 1.36, 0.22);
  else if (ps === 1) { box(root, 0.36 * s, 0.4, 0.16, mPack, 0, 1.35, 0.25); box(root, 0.3 * s, 0.07, 0.05, mPackDk, 0, 1.47, 0.34); }
  else if (ps === 2) { box(root, 0.42 * s, 0.5, 0.2, mPack, 0, 1.37, 0.265); box(root, 0.44 * s, 0.08, 0.22, mPackDk, 0, 1.63, 0.265); }
  else { box(root, 0.3 * s, 0.32, 0.14, mPack, 0, 1.36, 0.24); box(root, 0.024, 0.28, 0.024, mPackDk, -0.12 * s, 1.68, 0.26); }
  // 头：第 168 批全部角色（含二次元与远距 LOD rig）统一使用圆润切角头型 CH_HEAD
  const rhead = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(CH_HEAD, mat); m.scale.set(w, h, d); m.position.set(x || 0, y || 0, z || 0); m.userData.roundHead = true; root.add(m); return m; };
  if (of.anime) {
    rhead(0.3, 0.3, 0.29, rigMat(of.skin), 0, 1.7, 0);
    box(root, 0.335, 0.14, 0.33, mHair, 0, 1.85, 0);
    box(root, 0.36, 0.34, 0.1, mHair, 0, 1.62, 0.14);
    if (of.hairStyle === 'twin' || of.hairStyle === 'drill') { box(root, 0.1, 0.34, 0.11, mHair, -0.235, 1.56, 0.1); box(root, 0.1, 0.34, 0.11, mHair, 0.235, 1.56, 0.1); }
    if (of.hairStyle === 'wolf') { box(root, 0.09, 0.14, 0.08, mHair, -0.12, 1.94, 0.02); box(root, 0.09, 0.14, 0.08, mHair, 0.12, 1.94, 0.02); }
    if (of.hairStyle === 'hime' || of.hairStyle === 'long') { box(root, 0.3, 0.42, 0.1, mHair, 0, 1.48, 0.145); }
    if (of.hairStyle === 'ahoge') { box(root, 0.05, 0.16, 0.05, mHair, 0, 2.02, 0.02); }
  } else {
    rhead(0.3, 0.3, 0.29, mHelm, 0, 1.7, 0);
    box(root, 0.09, 0.08, 0.04, mDark, 0, 1.71, -0.155);
  }
  // 双腿（髋部枢轴 y=0.9 → 大腿 + 膝关节 + 小腿，支持屈膝 / 下蹲 / 奔跑）
  const legs = [], knees = [];
  for (let i = 0; i < 2; i++) {
    const sx = i ? 1 : -1; const lg = new THREE.Group(); lg.position.set(sx * 0.125 * s, 0.9, 0);
    box(lg, 0.2 * s, 0.42, 0.23, mUni, 0, -0.21, 0);          // 大腿
    box(lg, 0.21 * s, 0.08, 0.24, mBoot, 0, -0.42, -0.015);   // 护膝
    const kn = new THREE.Group(); kn.position.set(0, -0.42, 0); lg.add(kn);
    box(kn, 0.18 * s, 0.4, 0.21, mUni, 0, -0.24, 0);          // 小腿
    if (of.anime) { const shw = new THREE.Group(); shw.position.y = 0.42; kn.add(shw); addAnimeShoe(shw, s, of, (gear && gear.seed) || 0, box, (c) => rigMat(mixColor(c, of.accent, 0.10)), true); }
    else box(kn, 0.2 * s, 0.16, 0.31, mBoot, 0, -0.44, -0.045);
    root.add(lg); legs.push(lg); knees.push(kn);
  }
  // 双臂（肩部枢轴 y=1.46 → 上臂 + 肘关节 + 前臂 + 手掌/四指/拇指）
  const arms = [], elbows = [], hands = [];
  for (let i = 0; i < 2; i++) {
    const sx = i ? 1 : -1; const sh = new THREE.Group(); sh.position.set(sx * 0.31 * s, 1.46, 0);
    box(sh, 0.19 * s, 0.24, 0.24, mUni, 0, -0.02, 0);          // 上臂
    const el = new THREE.Group(); el.position.set((i ? 0.02 : 0.12) * s, -0.24, i ? -0.05 : -0.10); sh.add(el);
    box(el, 0.17 * s, 0.28, 0.19, mUni, (i ? -0.03 : 0.11) * s, -0.12, i ? -0.11 : -0.16);
    const hx = (i ? -0.13 : 0.30) * s, hy = i ? -0.22 : -0.16, hz = i ? -0.28 : -0.38;
    const hand = new THREE.Group(); hand.position.set(hx, hy, hz); el.add(hand);
    box(hand, 0.12 * s, 0.13, 0.12, mUni, 0, 0, 0);           // 手掌
    for (let f = 0; f < 4; f++) box(hand, 0.024 * s, 0.03, 0.075, mDark, (f - 1.5) * 0.028 * s, 0, -0.075);  // 四指
    box(hand, 0.035 * s, 0.055, 0.05, mDark, (i ? 0.065 : -0.065) * s, -0.005, -0.01);
    hand.userData.hand = { palm: true, fingers: 4, thumb: 1, side: i ? 'R' : 'L', rig: true };
    root.add(sh); arms.push(sh); elbows.push(el); hands.push(hand);
  }
  // 简化枪械（与精细枪同锚点，随换弹/奔跑/滑铲同样摆动）
  const gun = new THREE.Group(); gun.position.set(0.17, 1.2, -0.24);
  const gm = rigMat(0x232a32), gm2 = rigMat(0x3c4650);
  // 第 24 批：简化枪械 2 个盒（枪身+枪管一体 / 弹匣+枪托一体）
  box(gun, 0.085, 0.13, 0.9, gm, 0, 0.01, -0.2);
  box(gun, 0.072, 0.2, 0.24, gm2, 0, -0.12, 0.05);
  root.add(gun);
  root.userData.shoes = of.anime ? animeShoePick(of, (gear && gear.seed) || 0) : null;
  root.userData.style = 'ysm'; root.userData.visualStyle = 'ravenfield-chamfer'; root.userData.chamferHi = true;
  return { root, parts: { legs, arms, elbows, knees, hands, gun, head: null, gunHand: hands[1] }, gun };
}

function buildOperator(opt) {
  opt = opt || {};
  const gender = opt.gender || 'male';
  const of = OUTFITS[clamp(opt.outfit || 0, 0, OUTFITS.length - 1)] || OUTFITS[0];
  const group = new THREE.Group();
  const female = gender === 'female', anime = !!of.anime;
  const s = female ? 0.93 : 1.0;
  // 像素方块材质（硬边 16×16 贴图，全部走缓存复用）
  const uniM = opMat('uni', of.uni, of.accent, 11);
  const vestM = opMat('vest', of.vest, of.accent, 12);
  const skinM = opMat('skin', of.skin, of.skin, 13);
  const helmM = opMat('helm', of.helm, of.accent, 14);
  const accM = opMat('uni', of.accent, of.accent, 15, 0x2a1500);
  const bootM = opMat('boot', opShade(of.helm, -0.22), of.accent, 16);
  const gloveM = opMat('glove', opShade(of.vest, -0.08), of.accent, 17);
  const beardM = opMat('uni', of.hair != null ? of.hair : 0x35281c, of.accent, 27);   // 第 16 批：胡须 / 发色
  const hairM = opMat('uni', of.hair != null ? of.hair : of.helm, of.accent, 18);
  const faceM = opMat('face', of.skin, of.eye != null ? of.eye : 0x3fb8ff, 19);
  const closedFaceM = anime ? opMat('face_closed', of.skin, of.eye != null ? of.eye : 0x3fb8ff, 19) : null;   // 第 148 批：露脸角色闭眼材质（共享缓存）
  // 第 165 批：按参考图改回深色暗青蓝护目镜（固定色、低自发光），配鼻梁 + 耳朵，不再是霓虹随机色
  const visorM = opMat('visor', 0x111b22, 0x1e5f73, 20);
  const parts = { legs: [], arms: [], elbows: [], knees: [], hands: [], palms: [], head: null, gunHand: null };
  const _shoePick = anime ? animeShoePick(of, opt.seed != null ? opt.seed : 0) : null;
  const box = (parent, w, h, d, mat, x, y, z, rx, ry, rz) => {
    const m = new THREE.Mesh(CH_BOX, mat); m.scale.set(w, h, d); m.position.set(x || 0, y || 0, z || 0); if (rx) m.rotation.x = rx; if (ry) m.rotation.y = ry; if (rz) m.rotation.z = rz; parent.add(m); return m;
  };

  // 骨盆 + 战术腰带（银扣 / 腿挂枪套 / 弹匣袋）
  box(group, 0.46 * s, 0.22, 0.3, uniM, 0, 0.96, 0);
  box(group, 0.49 * s, 0.075, 0.33, vestM, 0, 1.075, 0);
  box(group, 0.1, 0.085, 0.045, accM, 0, 1.075, -0.17);
  box(group, 0.1, 0.15, 0.1, vestM, 0.255 * s, 0.94, -0.04);
  box(group, 0.07, 0.06, 0.11, accM, -0.25 * s, 0.98, -0.03);

  // 第 162 批：双腿改为髋关节 + 膝关节两段可动结构（大腿 / 护膝 / 小腿 / 战靴），支持奔跑屈膝、下蹲、跪姿、匍匐等动作
  for (let i = 0; i < 2; i++) {
    const sx = i ? 1 : -1;
    const hip = new THREE.Group();
    hip.position.set(sx * 0.125 * s, 0.9, 0);
    box(hip, 0.2 * s, 0.42, 0.23, uniM, 0, -0.21, 0);                    // 大腿
    box(hip, 0.215 * s, 0.085, 0.25, helmM, 0, -0.42, -0.01);           // 护膝
    const knee = new THREE.Group(); knee.position.set(0, -0.42, 0); hip.add(knee);
    box(knee, 0.18 * s, 0.4, 0.21, uniM, 0, -0.24, 0);                  // 小腿（相对膝关节 y=-0.24 → 世界 y≈0.24）
    if (anime) { const shw = new THREE.Group(); shw.position.y = 0.42; knee.add(shw); addAnimeShoe(shw, s, of, opt.seed != null ? opt.seed : 0, box, (c, k) => opMat('shoe' + k, c, of.accent, k), false); }
    else box(knee, 0.2 * s, 0.16, 0.32, bootM, 0, -0.44, -0.045);       // 战靴（相对膝关节 -0.44 → 世界 -0.86）
    group.add(hip); parts.legs.push(hip); parts.knees.push(knee);
  }

  // 躯干 + 战术背心 + 三联弹匣袋 + 肩章肩甲（第 87 批：模型正面为 -Z，前胸挂袋移到 -Z；背心下摆/领口下压不挡脸）
  box(group, 0.52 * s, 0.5, 0.31, uniM, 0, 1.3, 0);
  box(group, 0.55 * s, 0.38, 0.36, vestM, 0, 1.32, 0);
  for (let i = -1; i <= 1; i++) {
    box(group, 0.12, 0.14, 0.065, vestM, i * 0.15 * s, 1.2, -0.2);
    box(group, 0.1, 0.03, 0.07, accM, i * 0.15 * s, 1.245, -0.2);
  }
  box(group, 0.2 * s, 0.09, 0.3, accM, -0.34 * s, 1.54, 0);
  box(group, 0.2 * s, 0.09, 0.3, helmM, 0.34 * s, 1.54, 0);
  /* 第 82 批：战斗背心 + 战术背包 —— 玩家与人机共用同一套模型；按角色/装备哈希随机款式（3 款背心 × 4 款背包）：
   *   背心 0 轻型胸挂 / 1 防弹插板背心 / 2 重型突击背心；背包 0 水袋包 / 1 突击包 / 2 大型行军包 / 3 战术电台包 */
  const gearSeed = (((opt.outfit | 0) * 131 + ((opt.seed | 0) * 17) + (female ? 7 : 0) + ((of.vest & 0xff) * 3) + ((of.helm & 0xff) * 5)) >>> 0);
  const vestStyle = gearSeed % 3, packStyle = (gearSeed >> 3) % 4;
  const gearM = opMat('uni', opShade(of.vest, -0.28), of.accent, 30);                       // 织带 / 插板滚边
  const strapM = opMat('uni', mixColor(of.vest, 0x14181c, 0.34), of.accent, 31);            // 肩带 / 护肩
  const packM = opMat('uni', mixColor(of.vest, of.helm, 0.38), of.accent, 32);              // 背包主色
  const packDk = opMat('uni', opShade(mixColor(of.vest, of.helm, 0.38), -0.32), of.accent, 33);  // 背包盖 / 侧袋
  const packAcc = opMat('uni', of.accent, of.accent, 34, 0x2a1500);                        // 搭扣 / 拉链亮色
  if (vestStyle === 0) {
    // 轻型胸挂：前胸挂板 + 双肩 H 带 + 腰封（前 = -Z；肩带外移不遮脸）
    box(group, 0.42 * s, 0.26, 0.05, gearM, 0, 1.32, -0.2);
    for (const sx of [-1, 1]) box(group, 0.075, 0.26, 0.3, strapM, sx * 0.205 * s, 1.47, 0.02);
    box(group, 0.52 * s, 0.1, 0.25, gearM, 0, 1.14, 0.02);
    box(group, 0.1, 0.1, 0.06, packDk, 0.2 * s, 1.22, -0.2);
  } else if (vestStyle === 1) {
    // 防弹插板背心：前后插板 + 肩带 + 侧围腰封 + MOLLE 织带 + 对讲机 + 侧挂医疗包（前 = -Z）
    box(group, 0.38, 0.3, 0.045, gearM, 0, 1.34, -0.205);
    box(group, 0.32, 0.15, 0.04, packDk, 0, 1.16, -0.2);
    for (const sx of [-1, 1]) {
      box(group, 0.08, 0.22, 0.28, strapM, sx * 0.21 * s, 1.47, 0.02);
      box(group, 0.09, 0.26, 0.2, gearM, sx * 0.3 * s, 1.3, 0.02);
    }
    for (const yy of [1.43, 1.33]) box(group, 0.3, 0.025, 0.02, packAcc, 0, yy, -0.232);
    box(group, 0.075, 0.14, 0.055, packDk, -0.21 * s, 1.47, -0.14);
    box(group, 0.02, 0.1, 0.02, packDk, -0.235 * s, 1.585, -0.14);
    box(group, 0.11, 0.13, 0.075, strapM, 0.2 * s, 1.2, -0.2);
    box(group, 0.05, 0.022, 0.014, packAcc, 0.2 * s, 1.225, -0.24);
  } else {
    // 重型突击背心：加厚护肩 + 后颈护领（避开面部）+ 前大插板 + 侧挂杂物袋
    box(group, 0.42, 0.34, 0.04, gearM, 0, 1.34, -0.193);   // 第 106 批：重型胸板嵌入背心面并退到弹匣袋/标识条后方（间隙 7mm/29mm），消除共面闪烁
    // 肩轭下压到锁骨下方（顶 1.55 以下，不遮下巴/嘴/眼），两侧护肩在外侧
    box(group, 0.5 * s, 0.07, 0.25, strapM, 0, 1.505, 0.0);
    for (const sx of [-1, 1]) {
      box(group, 0.13, 0.14, 0.28, strapM, sx * 0.29 * s, 1.56, 0.0);   // 第 106 批：护肩进深 0.28≠竖带 0.30，消除双肩共面闪烁
      box(group, 0.075, 0.42, 0.3, strapM, sx * 0.21 * s, 1.4, 0.02);
      box(group, 0.11, 0.22, 0.18, gearM, sx * 0.315 * s, 1.27, 0.02);
    }
    // 后颈护领（只在后侧 +Z，前脸完全露出）
    box(group, 0.28 * s, 0.055, 0.07, packDk, 0, 1.52, 0.15);
    box(group, 0.3, 0.06, 0.02, packAcc, 0, 1.2, -0.24);
  }
  // 战术背包（背后 +Z）
  if (packStyle === 0) {
    // 水袋包：贴背薄包 + 顶部盖 + 饮水软管绕右肩
    box(group, 0.3, 0.34, 0.13, packM, 0, 1.36, 0.235);
    box(group, 0.22, 0.07, 0.05, packDk, 0, 1.52, 0.305);
    box(group, 0.028, 0.028, 0.26, packDk, 0.15 * s, 1.64, 0.09);
    box(group, 0.028, 0.17, 0.028, packDk, 0.15 * s, 1.57, -0.035);
    box(group, 0.045, 0.05, 0.04, packAcc, 0.15 * s, 1.48, -0.045);
  } else if (packStyle === 1) {
    // 突击包：主仓 + 顶盖 + 两侧袋 + 双竖绑带 + 提手
    box(group, 0.36, 0.4, 0.16, packM, 0, 1.35, 0.255);
    box(group, 0.3, 0.075, 0.05, packDk, 0, 1.47, 0.345);
    for (const sx of [-1, 1]) {
      box(group, 0.09, 0.2, 0.12, packDk, sx * 0.2, 1.26, 0.25);
      box(group, 0.045, 0.42, 0.02, packAcc, sx * 0.1, 1.37, 0.34);
    }
    box(group, 0.16, 0.06, 0.05, packDk, 0, 1.58, 0.24);
  } else if (packStyle === 2) {
    // 大型行军包：高仓 + 顶部卷盖 + 侧袋 + 两条横绑带 + 底部睡袋卷
    box(group, 0.42, 0.52, 0.22, packM, 0, 1.37, 0.285);
    box(group, 0.44, 0.1, 0.24, packDk, 0, 1.66, 0.285);
    box(group, 0.44, 0.12, 0.24, packDk, 0, 1.07, 0.285);   // 第 106 批：底部睡袋卷加宽加深，不再与主仓背面共面
    for (const sx of [-1, 1]) box(group, 0.11, 0.26, 0.16, packDk, sx * 0.26, 1.32, 0.29);
    box(group, 0.43, 0.045, 0.23, packAcc, 0, 1.42, 0.29);
    box(group, 0.43, 0.045, 0.23, packAcc, 0, 1.24, 0.29);
  } else {
    // 战术电台包：主仓 + 顶盖 + 前袋 + 侧袋 + 电台天线
    box(group, 0.32, 0.34, 0.14, packM, 0, 1.36, 0.24);
    box(group, 0.34, 0.08, 0.16, packDk, 0, 1.55, 0.24);
    box(group, 0.16, 0.13, 0.04, packDk, 0, 1.4, 0.31);
    for (const sx of [-1, 1]) box(group, 0.08, 0.16, 0.1, packDk, sx * 0.19, 1.28, 0.24);
    box(group, 0.022, 0.36, 0.022, packDk, -0.13, 1.76, 0.27);
    box(group, 0.06, 0.05, 0.03, packAcc, 0.09, 1.37, 0.318);
  }

  // 头：像素方块；二次元角色使用大眼正脸贴图 + 像素发型，战术角色使用头盔 / 护目镜 / 面罩
  const headG = new THREE.Group();
  headG.position.y = 1.7;
  headG.rotation.y = Math.PI;   // 第 14 批修正：枪口 / 前进方向为 -Z，头部细节建在 +Z，整体旋转 180° 让正脸、刘海、护目镜朝前
  let wrapGog = false;
  const faceMats = anime ? [skinM, skinM, hairM, skinM, faceM, hairM] : null;
  // 第 168 批：所有角色（含二次元）统一使用圆润切角头型 CH_HEAD；二次元仍保留 6 面材质组与 UV 贴图/眨眼
  const head = new THREE.Mesh(CH_HEAD, anime ? faceMats : skinM);
  head.userData.roundHead = true;
  head.scale.set(anime ? 0.3 : 0.315, anime ? 0.3 : 0.315, anime ? 0.29 : 0.305); headG.add(head);
  if (anime) {
    box(headG, 0.33, 0.12, 0.33, hairM, 0, 0.14, 0);                   // 头顶（第 106 批：略缩，避免与 bob/ahoge/wolf 发型外罩共面）
    box(headG, 0.31, 0.075, 0.05, hairM, 0, 0.085, 0.16);              // 齐刘海
    box(headG, 0.05, 0.05, 0.055, hairM, -0.1, 0.085, 0.165); box(headG, 0.05, 0.05, 0.055, hairM, 0.1, 0.085, 0.165);
    box(headG, 0.075, 0.26, 0.1, hairM, -0.17, -0.03, 0.03); box(headG, 0.075, 0.26, 0.1, hairM, 0.17, -0.03, 0.03);   // 鬓发
    box(headG, 0.32, 0.3, 0.09, hairM, 0, -0.05, -0.15);               // 后发
    if (of.hairStyle === 'twin') {
      box(headG, 0.1, 0.34, 0.11, hairM, -0.235, -0.2, -0.1); box(headG, 0.1, 0.34, 0.11, hairM, 0.235, -0.2, -0.1);
      box(headG, 0.125, 0.075, 0.125, accM, -0.225, -0.03, -0.1); box(headG, 0.125, 0.075, 0.125, accM, 0.225, -0.03, -0.1);
      box(headG, 0.12, 0.07, 0.125, accM, -0.24, -0.365, -0.1); box(headG, 0.12, 0.07, 0.125, accM, 0.24, -0.365, -0.1);
    } else if (of.hairStyle === 'long') {
      box(headG, 0.27, 0.54, 0.095, hairM, 0, -0.37, -0.175);
      box(headG, 0.08, 0.32, 0.1, hairM, -0.17, -0.25, 0.02); box(headG, 0.08, 0.32, 0.1, hairM, 0.17, -0.25, 0.02);
      box(headG, 0.3, 0.06, 0.11, accM, 0, -0.13, -0.175);
      box(headG, 0.08, 0.08, 0.08, accM, 0.17, 0.06, 0.12);
    } else if (of.hairStyle === 'cat') {
      // 猫耳机甲：像素猫耳 + 发光耳机
      box(headG, 0.1, 0.12, 0.075, accM, -0.1, 0.235, 0); box(headG, 0.1, 0.12, 0.075, accM, 0.1, 0.235, 0);
      box(headG, 0.075, 0.055, 0.08, accM, -0.105, 0.29, 0); box(headG, 0.075, 0.055, 0.08, accM, 0.105, 0.29, 0);
      box(headG, 0.065, 0.15, 0.17, visorM, -0.185, 0.02, 0); box(headG, 0.065, 0.15, 0.17, visorM, 0.185, 0.02, 0);
      box(headG, 0.39, 0.04, 0.055, visorM, 0, 0.145, -0.02);
      box(headG, 0.05, 0.05, 0.05, accM, -0.15, 0.105, 0.16);
    } else if (of.hairStyle === 'bunny') {
      // 第 16 批：兔耳发箍 + 侧发
      box(headG, 0.095, 0.3, 0.075, hairM, -0.1, 0.31, 0.0); box(headG, 0.095, 0.3, 0.075, hairM, 0.1, 0.31, 0.0);
      box(headG, 0.06, 0.25, 0.05, accM, -0.1, 0.33, 0.028); box(headG, 0.06, 0.25, 0.05, accM, 0.1, 0.33, 0.028);
      box(headG, 0.34, 0.05, 0.07, accM, 0, 0.19, 0.01);
      box(headG, 0.335, 0.32, 0.10, hairM, 0, -0.06, -0.155);   // 第 106 批：后发加厚外包，消除共面
      box(headG, 0.08, 0.3, 0.1, hairM, -0.175, -0.2, -0.01); box(headG, 0.08, 0.3, 0.1, hairM, 0.175, -0.2, -0.01);
      box(headG, 0.11, 0.07, 0.11, accM, -0.1, 0.05, -0.16); box(headG, 0.11, 0.07, 0.11, accM, 0.1, 0.05, -0.16);
    } else if (of.hairStyle === 'pony') {
      // 第 16 批：高马尾
      box(headG, 0.14, 0.14, 0.14, hairM, 0, 0.15, -0.19);
      box(headG, 0.12, 0.42, 0.1, hairM, 0.02, -0.09, -0.235);
      box(headG, 0.15, 0.06, 0.15, accM, 0, 0.1, -0.19);
      box(headG, 0.08, 0.3, 0.09, hairM, -0.17, -0.16, 0.0); box(headG, 0.08, 0.3, 0.09, hairM, 0.17, -0.16, 0.0);
    } else if (of.hairStyle === 'spiky') {
      // 第 16 批：二次元刺猬头
      for (let i = -1; i <= 1; i++) box(headG, 0.095, 0.13, 0.11, hairM, i * 0.11, 0.235, 0.01);
      box(headG, 0.085, 0.11, 0.11, hairM, -0.15, 0.09, -0.01); box(headG, 0.085, 0.11, 0.11, hairM, 0.15, 0.09, -0.01);
      box(headG, 0.3, 0.06, 0.065, hairM, 0, 0.12, 0.155);
      box(headG, 0.07, 0.2, 0.06, accM, 0, 0.27, 0.12);
    } else if (of.hairStyle === 'wings') {
      // 第 16 批：天使小翅膀发饰 + 长发
      for (const sx of [-1, 1]) {
        box(headG, 0.17, 0.05, 0.06, accM, sx * 0.24, 0.14, -0.05, 0, 0, sx * -0.42);
        box(headG, 0.13, 0.045, 0.055, accM, sx * 0.26, 0.07, -0.05, 0, 0, sx * -0.78);
      }
      box(headG, 0.3, 0.5, 0.095, hairM, 0, -0.34, -0.165);
      box(headG, 0.355, 0.055, 0.355, accM, 0, 0.19, 0);   // 第 106 批：加宽包住头顶，消除共面
      box(headG, 0.08, 0.3, 0.09, hairM, -0.17, -0.2, 0.0); box(headG, 0.08, 0.3, 0.09, hairM, 0.17, -0.2, 0.0);
      box(headG, 0.09, 0.09, 0.09, accM, 0, 0.11, -0.175);
    } else if (of.hairStyle === 'bob') {
      // 第 16 批：短发波波头 + 发卡
      box(headG, 0.35, 0.145, 0.35, hairM, 0, 0.155, 0);   // 第 106 批：外罩一层，消除与基础头顶共面
      box(headG, 0.1, 0.24, 0.34, hairM, -0.175, -0.05, -0.01); box(headG, 0.1, 0.24, 0.34, hairM, 0.175, -0.05, -0.01);
      box(headG, 0.3, 0.2, 0.09, hairM, 0, -0.08, -0.155);
      box(headG, 0.075, 0.075, 0.075, accM, 0.15, 0.16, 0.14);
    } else if (of.hairStyle === 'drill') {
      // 第 32 批：螺旋双马尾（3 段卷发 + 发带）
      for (const sx of [-1, 1]) {
        box(headG, 0.11, 0.17, 0.12, hairM, sx * 0.235, -0.02, -0.08);
        box(headG, 0.14, 0.085, 0.14, hairM, sx * 0.245, -0.14, -0.08, 0, 0, sx * 0.35);
        box(headG, 0.16, 0.085, 0.16, hairM, sx * 0.255, -0.24, -0.08, 0, 0, sx * -0.35);
        box(headG, 0.14, 0.085, 0.15, hairM, sx * 0.245, -0.34, -0.08, 0, 0, sx * 0.35);
        box(headG, 0.13, 0.06, 0.13, accM, sx * 0.23, 0.07, -0.08);
      }
      box(headG, 0.07, 0.055, 0.07, accM, -0.11, 0.13, 0.155); box(headG, 0.07, 0.055, 0.07, accM, 0.11, 0.13, 0.155);
    } else if (of.hairStyle === 'hime') {
      // 第 32 批：姬发式（长直发 + 齐切侧发 + 发饰）
      box(headG, 0.33, 0.62, 0.095, hairM, 0, -0.36, -0.17);
      box(headG, 0.085, 0.46, 0.12, hairM, -0.185, -0.17, 0.03); box(headG, 0.085, 0.46, 0.12, hairM, 0.185, -0.17, 0.03);
      box(headG, 0.09, 0.07, 0.125, accM, -0.185, -0.39, 0.03); box(headG, 0.09, 0.07, 0.125, accM, 0.185, -0.39, 0.03);
      box(headG, 0.32, 0.075, 0.06, hairM, 0, 0.085, 0.16);
      box(headG, 0.065, 0.065, 0.065, accM, 0.13, 0.125, 0.14);
    } else if (of.hairStyle === 'ahoge') {
      // 第 32 批：呆毛短发 + 翘发
      box(headG, 0.35, 0.145, 0.35, hairM, 0, 0.155, 0);   // 第 106 批：外罩一层，消除与基础头顶共面
      box(headG, 0.3, 0.18, 0.09, hairM, 0, -0.03, -0.155);
      box(headG, 0.08, 0.22, 0.1, hairM, -0.17, -0.05, 0.0); box(headG, 0.08, 0.22, 0.1, hairM, 0.17, -0.05, 0.0);
      box(headG, 0.05, 0.19, 0.05, hairM, 0.0, 0.31, 0.02, 0, 0, 0.35);
      box(headG, 0.085, 0.085, 0.085, accM, -0.03, 0.4, 0.02);
      box(headG, 0.07, 0.05, 0.06, accM, -0.12, 0.13, 0.155);
    } else if (of.hairStyle === 'wolf') {
      // 第 32 批：狼耳长发 + 发尾挑染
      for (const sx of [-1, 1]) {
        box(headG, 0.105, 0.17, 0.075, hairM, sx * 0.115, 0.27, 0.0, 0, 0, sx * -0.18);
        box(headG, 0.06, 0.1, 0.08, accM, sx * 0.115, 0.26, 0.035, 0, 0, sx * -0.18);
      }
      box(headG, 0.31, 0.56, 0.095, hairM, 0, -0.33, -0.17);
      box(headG, 0.085, 0.38, 0.1, hairM, -0.175, -0.2, -0.01); box(headG, 0.085, 0.38, 0.1, hairM, 0.175, -0.2, -0.01);
      box(headG, 0.31, 0.07, 0.1, accM, 0, -0.56, -0.17);
      box(headG, 0.355, 0.045, 0.355, accM, 0, 0.19, 0);   // 第 106 批：加宽包住头顶，消除共面
    } else {
      box(headG, 0.3, 0.44, 0.09, hairM, 0, -0.3, -0.16);
    }
  } else {
    // 第 16 批：战地 / 使命风角色区分头饰（奔尼帽 / 鸭舌帽 / 贝雷帽 / 兜帽 / 骷髅面罩 / 防毒面具 / 科技护目镜 / 通讯耳机 / 战术头盔）
    const hat = of.hat || 'helmet';
    // 第 166 批：写实战术护目镜 —— 中央镜片 + 两侧包覆镜翼 + 深色镜框上下沿/侧扣 + 绕头绑带 + 镜片高光条（替代单块贴片护目镜）
    const frameM = opMat('uni', 0x151a1e, of.accent, 35);
    const lensHiM = opMat('uni', 0x3a94ad, of.accent, 36, 0x1e5f73);
    const gog = (gy, gz, gw, gh) => {
      wrapGog = true;
      box(headG, gw, gh, 0.032, visorM, 0, gy, gz + 0.008);
      box(headG, gw + 0.03, 0.018, 0.042, frameM, 0, gy + gh / 2 + 0.008, gz + 0.006);
      box(headG, gw + 0.02, 0.013, 0.038, frameM, 0, gy - gh / 2 - 0.006, gz + 0.006);
      for (const sx of [-1, 1]) {
        box(headG, 0.026, gh + 0.045, 0.048, frameM, sx * (gw / 2 + 0.028), gy, gz + 0.004);
        box(headG, 0.068, gh * 0.86, 0.03, visorM, sx * (gw / 2 + 0.062), gy, gz - 0.018, 0, sx * 0.68, 0);
        box(headG, 0.022, 0.034, 0.285, frameM, sx * 0.158, gy, -0.026);
      }
      box(headG, 0.325, 0.034, 0.022, frameM, 0, gy, -0.168);
      box(headG, gw * 0.68, 0.01, 0.012, lensHiM, -gw * 0.1, gy + gh * 0.27, gz + 0.026);
    };
    if (hat === 'boonie') {
      box(headG, 0.43, 0.06, 0.43, helmM, 0, 0.15, 0);
      box(headG, 0.3, 0.14, 0.3, helmM, 0, 0.235, 0);
      box(headG, 0.315, 0.04, 0.315, accM, 0, 0.17, 0);
      gog(0.03, 0.155, 0.20, 0.08);
      if (of.beard) box(headG, 0.28, 0.12, 0.1, beardM, 0, -0.095, 0.125);
    } else if (hat === 'cap') {
      box(headG, 0.34, 0.1, 0.34, hairM, 0, 0.1, 0);
      box(headG, 0.33, 0.14, 0.33, helmM, 0, 0.2, 0);
      box(headG, 0.3, 0.035, 0.16, helmM, 0, 0.14, 0.22);
      box(headG, 0.055, 0.06, 0.05, accM, 0, 0.235, 0.15);
      gog(0.03, 0.155, 0.20, 0.075);
      if (of.beard) box(headG, 0.28, 0.12, 0.1, beardM, 0, -0.095, 0.125);
      if (female) { box(headG, 0.09, 0.3, 0.1, hairM, -0.185, -0.18, -0.08); box(headG, 0.09, 0.3, 0.1, hairM, 0.185, -0.18, -0.08); }
    } else if (hat === 'beret') {
      box(headG, 0.34, 0.1, 0.34, hairM, 0, 0.1, 0);
      box(headG, 0.37, 0.11, 0.35, helmM, 0.03, 0.19, 0, 0, 0, -0.14);
      box(headG, 0.075, 0.07, 0.045, accM, 0.1, 0.2, 0.155);
      gog(0.03, 0.155, 0.20, 0.075);
      if (of.beard) box(headG, 0.28, 0.12, 0.1, beardM, 0, -0.095, 0.125);
      if (female) { box(headG, 0.09, 0.32, 0.1, hairM, -0.185, -0.18, -0.08); box(headG, 0.09, 0.32, 0.1, hairM, 0.185, -0.18, -0.08); }
    } else if (hat === 'hood') {
      box(headG, 0.37, 0.35, 0.35, helmM, 0, 0.05, -0.04);   // 第 106 批：兜帽前缘后移 5mm，不再与脸部共面闪烁
      box(headG, 0.29, 0.19, 0.05, visorM, 0, 0.02, 0.155);
      box(headG, 0.31, 0.055, 0.055, accM, 0, -0.09, 0.16);
      box(headG, 0.3, 0.24, 0.07, helmM, 0, -0.25, -0.15);
      if (of.hair != null) { box(headG, 0.085, 0.28, 0.1, hairM, -0.175, -0.22, 0.03); box(headG, 0.085, 0.28, 0.1, hairM, 0.175, -0.22, 0.03); }
    } else if (hat === 'skull') {
      box(headG, 0.34, 0.1, 0.34, hairM, 0, 0.1, 0);
      box(headG, 0.33, 0.14, 0.33, helmM, 0, 0.2, 0);
      box(headG, 0.27, 0.21, 0.045, accM, 0, 0.02, 0.158);
      box(headG, 0.06, 0.07, 0.05, 0x0c1014, -0.065, 0.06, 0.162); box(headG, 0.06, 0.07, 0.05, 0x0c1014, 0.065, 0.06, 0.162);
      box(headG, 0.036, 0.05, 0.05, 0x0c1014, 0, 0.0, 0.162);
      for (let i = -2; i <= 2; i++) box(headG, 0.028, 0.05, 0.05, 0x0c1014, i * 0.045, -0.07, 0.162);
      box(headG, 0.065, 0.15, 0.165, visorM, -0.185, 0.04, 0); box(headG, 0.065, 0.15, 0.165, visorM, 0.185, 0.04, 0);
      box(headG, 0.05, 0.055, 0.15, accM, 0.205, 0.05, -0.05);
    } else if (hat === 'gasmask') {
      box(headG, 0.35, 0.17, 0.34, helmM, 0, 0.1, -0.01);
      box(headG, 0.37, 0.055, 0.37, helmM, 0, 0.035, 0);
      box(headG, 0.28, 0.23, 0.1, accM, 0, -0.03, 0.13);
      box(headG, 0.22, 0.075, 0.05, visorM, 0, 0.045, 0.17);
      const gmM = opMat('uni', 0x8a949c, of.accent, 29);
      for (const sx of [-1, 1]) { const fl = new THREE.Mesh(CH_CYL, gmM); fl.rotation.x = Math.PI / 2; fl.scale.set(0.11, 0.085, 0.11); fl.position.set(sx * 0.125, -0.095, 0.17); headG.add(fl); }
      box(headG, 0.07, 0.07, 0.07, gmM, 0, -0.105, 0.19);
    } else if (hat === 'visor') {
      box(headG, 0.34, 0.12, 0.34, hairM, 0, 0.1, 0);
      box(headG, 0.34, 0.1, 0.35, helmM, 0, 0.21, 0);
      box(headG, 0.36, 0.12, 0.08, visorM, 0, 0.05, 0.15);
      box(headG, 0.385, 0.03, 0.065, accM, 0, 0.115, 0.15);
      box(headG, 0.055, 0.09, 0.055, accM, 0.185, 0.05, 0.05);
      box(headG, 0.29, 0.055, 0.06, helmM, 0, -0.09, 0.15);
      box(headG, 0.085, 0.32, 0.1, hairM, -0.175, -0.2, 0.0); box(headG, 0.085, 0.32, 0.1, hairM, 0.175, -0.2, 0.0);
    } else if (hat === 'headset') {
      box(headG, 0.33, 0.12, 0.33, hairM, 0, 0.12, 0);
      box(headG, 0.34, 0.07, 0.34, hairM, 0, 0.2, -0.02);
      if (female) { box(headG, 0.1, 0.32, 0.1, hairM, -0.19, -0.18, -0.08); box(headG, 0.1, 0.32, 0.1, hairM, 0.19, -0.18, -0.08); }
      box(headG, 0.39, 0.045, 0.07, helmM, 0, 0.245, 0);
      box(headG, 0.07, 0.15, 0.17, helmM, -0.19, 0.04, 0); box(headG, 0.07, 0.15, 0.17, helmM, 0.19, 0.04, 0);
      box(headG, 0.045, 0.045, 0.045, accM, 0.2, 0.04, 0.03);
      box(headG, 0.036, 0.036, 0.14, helmM, 0.13, -0.05, 0.13);
      box(headG, 0.055, 0.055, 0.055, accM, 0.13, -0.05, 0.2);
      gog(0.03, 0.155, 0.20, 0.075);
    } else {
      // 默认：战术头盔
      box(headG, 0.35, 0.17, 0.34, helmM, 0, 0.11, -0.01);
      box(headG, 0.37, 0.055, 0.37, helmM, 0, 0.035, 0);
      gog(0.015, 0.155, 0.20, 0.085);
      box(headG, 0.1, 0.06, 0.07, accM, 0, 0.2, 0.09);
      box(headG, 0.06, 0.1, 0.08, accM, -0.195, 0.1, 0); box(headG, 0.06, 0.1, 0.08, accM, 0.195, 0.1, 0);
      if (of.heavy) {
        box(headG, 0.39, 0.06, 0.06, helmM, 0, -0.115, 0.15);
        box(headG, 0.05, 0.12, 0.05, helmM, -0.185, -0.045, 0.125); box(headG, 0.05, 0.12, 0.05, helmM, 0.185, -0.045, 0.125);
        box(headG, 0.375, 0.05, 0.36, accM, 0, 0.155, 0);
      }
      if (female) {
        box(headG, 0.1, 0.36, 0.11, hairM, -0.19, -0.19, -0.1); box(headG, 0.1, 0.36, 0.11, hairM, 0.19, -0.19, -0.1);
      } else if (of.beard) {
        box(headG, 0.28, 0.115, 0.095, beardM, 0, -0.095, 0.125);
      } else {
        box(headG, 0.05, 0.12, 0.13, helmM, 0.155, -0.03, 0.095);
      }
    }
  }
  // 第 166 批：头部/护目镜元数据（圆润头型 + 写实包覆框式护目镜）；第 168 批：全部角色统一圆润切角头型
  group.userData.headStyle = 'round-chamfer';
  group.userData.headGeo = 'CH_HEAD';
  if (!anime) {
    group.userData.goggles = { style: wrapGog ? 'tactical-wrap-frame' : ((of.hat || 'helmet') === 'gasmask' ? 'gasmask' : 'special'), wrapWings: wrapGog ? 2 : 0, frame: wrapGog, strap: wrapGog };
  } else {
    group.userData.goggles = null;
  }
  // 第 165 批：参考图头部细节 —— 战术角色补鼻梁 + 双耳，鼻子凸出于暗青蓝护目镜前形成图中的缺口轮廓
  if (!anime) {
    const hatL = of.hat || 'helmet';
    if (hatL === 'helmet' || hatL === 'cap' || hatL === 'boonie' || hatL === 'beret' || hatL === 'headset') {
      box(headG, 0.058, 0.082, 0.07, skinM, 0, -0.028, 0.155);
      box(headG, 0.042, 0.085, 0.06, skinM, -0.148, -0.005, 0.0); box(headG, 0.042, 0.085, 0.06, skinM, 0.148, -0.005, 0.0);
    }
  }
  // 第 115 批：全角色 YSM 方块大头比例（头身比放大、像素脸/刘海更醒目）
  headG.scale.setScalar(1.22); headG.position.y = 1.74;
  // 第 149 批：二次元头发独立毛束组（刘海/侧发/马尾/呆毛等以发根为轴轻摆，大厅与局内均生效）
  let hairG = null;
  if (anime) {
    const hairKids = headG.children.filter(o => o.isMesh && o.material === hairM);
    if (hairKids.length) {
      hairG = new THREE.Group(); hairG.name = 'hairSway';
      hairG.position.set(0, 0.12, -0.015);
      for (const o of hairKids) { const px = o.position.x, py = o.position.y, pz = o.position.z; hairG.add(o); o.position.set(px - hairG.position.x, py - hairG.position.y, pz - hairG.position.z); }
      headG.add(hairG);
      try { mergeStaticMeshes(hairG); } catch (e) { /* 合并失败保留独立盒子 */ }
      group.userData.hair = { grp: hairG, phase: (((opt.seed != null ? opt.seed : 0) * 0.73 + (opt.outfit != null ? opt.outfit : 0) * 0.41) % 6.283 + 6.283) % 6.283, t: 0 };
    }
  }
  // 头部其余单材质配件合批（多材质头盒与 hairG 独立保留；大厅 menuOnly 跳过 head 后仍保持低 draw call）
  try { mergeStaticMeshes(headG, hairG ? { skipGroups: [hairG] } : undefined); } catch (e) { /* 合批失败保留原网格 */ }
  group.add(headG); parts.head = headG;

  // 手臂（肩部为轴的两段式：上臂 → 前臂 → 像素手套，右手握握把、左手托护木）
  const _fwd = new THREE.Vector3(0, 0, 1), _dv = new THREE.Vector3();
  const seg = (grp, ax, ay, az, bx, by, bz, tx, ty, material) => {
    const dx = bx - ax, dy = by - ay, dz = bz - az, len = Math.hypot(dx, dy, dz);
    const m = new THREE.Mesh(CH_BOX, material);
    m.scale.set(tx, ty, len); m.position.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
    m.quaternion.setFromUnitVectors(_fwd, _dv.set(dx / len, dy / len, dz / len));
    grp.add(m); return m;
  };
  // 第 162 批：手臂改为肩关节 + 肘关节两段可动；手部由方块手套升级为「手掌 + 四指 + 拇指」手掌模型
  for (let i = 0; i < 2; i++) {
    const sh = new THREE.Group();
    sh.position.set((i ? 0.31 : -0.31) * s, 1.46, 0);
    box(sh, 0.19 * s, 0.2, 0.24, uniM, 0, 0, 0);                 // 肩甲 / 上臂根
    const ex = (i ? 0.02 : 0.14), ey = -0.24, ez = (i ? -0.04 : -0.12);
    const hx = (i ? -0.13 : 0.36), hy = (i ? -0.36 : -0.28), hz = (i ? -0.26 : -0.46);
    seg(sh, 0, 0, 0, ex, ey, ez, 0.17, 0.18, uniM);              // 上臂
    box(sh, 0.175, 0.075, 0.185, accM, ex * 0.75, ey * 0.72, ez * 0.72);   // 臂环
    const elbow = new THREE.Group(); elbow.position.set(ex, ey, ez); sh.add(elbow);
    const rx = hx - ex, ry = hy - ey, rz = hz - ez;
    seg(elbow, 0, 0, 0, rx, ry, rz, 0.155, 0.165, gloveM);       // 前臂 / 战术袖套
    const hand = new THREE.Group(); hand.position.set(rx, ry, rz); elbow.add(hand);
    const hlen = Math.hypot(rx, ry, rz) || 1;
    hand.quaternion.setFromUnitVectors(_fwd, _dv.set(rx / hlen, ry / hlen, rz / hlen));
    // 手掌（掌心 + 手背护垫）+ 4 根手指 + 拇指（Ravenfield 切角高模方块件）
    box(hand, 0.115, 0.12, 0.115, gloveM, 0, 0, 0);
    box(hand, 0.095, 0.035, 0.075, accM, 0, 0.068, 0.005);       // 手背护垫
    for (let f = 0; f < 4; f++) {
      const fx = (f - 1.5) * 0.028;
      box(hand, 0.022, 0.028, 0.075, gloveM, fx, 0.006, 0.09);
      box(hand, 0.02, 0.026, 0.04, gloveM, fx, -0.004, 0.14);    // 指节微屈
    }
    box(hand, 0.035, 0.042, 0.062, gloveM, i ? -0.07 : 0.07, -0.012, 0.03);   // 拇指
    hand.userData.hand = { palm: true, fingers: 4, thumb: 1, side: i ? 'R' : 'L', joints: 2 };
    parts.hands.push(hand); parts.palms.push(hand);
    if (i === 1) parts.gunHand = hand;
    group.add(sh); parts.arms.push(sh); parts.elbows.push(elbow);
  }
  // 枪（贴在右胸前，枪托抵肩）
  const gun = buildGun(opt.weapon || 'm4a1', opt.skin, opt.optic, opt.atts);
  gun.position.set(0.17, 1.2, -0.24);
  gun.rotation.y = 0.02;
  group.add(gun);
  parts.gun = gun;

  // 影子
  const shadow = blobShadowMesh();
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.02; group.add(shadow);

  // 第 19 批：干员合批 —— 躯干 / 腿 / 头 / 手臂各自按材质合并（四肢、头部、枪械保持独立分组做动作），
  // 单个干员 draw call 从 ~80-100 降到 ~25-35
  try {
    const skip = [].concat(parts.legs, parts.knees, parts.head, parts.arms, parts.elbows, parts.hands, [gun]).filter(Boolean);
    mergeStaticMeshes(group, { skipGroups: skip });
    for (let i = 0; i < parts.legs.length; i++) mergeStaticMeshes(parts.legs[i], { skipGroups: [parts.knees[i]].filter(Boolean) });
    for (const kn of parts.knees) mergeStaticMeshes(kn);
    for (let i = 0; i < parts.arms.length; i++) mergeStaticMeshes(parts.arms[i], { skipGroups: [parts.elbows[i]].filter(Boolean) });
    for (let i = 0; i < parts.elbows.length; i++) mergeStaticMeshes(parts.elbows[i], { skipGroups: [parts.hands[i]].filter(Boolean) });
    for (const hd of parts.hands) mergeStaticMeshes(hd);
    // 头部保留独立造型件不合批（发型/头饰/二次元脸细节多，近景更精细；头部本就只在近处细节模型里）
  } catch (e) { /* 合批失败时保留原网格，不影响功能 */ }
  // 大厅展示模型（menuOnly）：不做动作，也不需要远距 LOD / 低模骨架 —— 跳过昂贵的整身烘焙（buildOperatorLOD 会逐张贴图取平均色），
  // 并把整身静态件按材质合批为少量网格，既省构建时间又降低大厅 draw call（第 49 批性能优化）
  if (opt.menuOnly) {
    // 第 149 批：保留头部（含可摆动头发 hairG，已在头内单独合批），其余身体件继续合批
    try { mergeStaticMeshes(group, parts.head ? { skipGroups: [parts.head] } : undefined); } catch (e) { /* 合批失败保留原网格 */ }
    group.userData.hi = group.children.filter(c => c !== shadow && !c.isSprite);
  } else {
  // 第 19 批：整身单网格 LOD（远距离显示）→ 第 24 批改为「可动手脚低模」优先（远看也在走路），单网格 LOD 仅作降级备份
  try {
    const rig = buildOperatorRig(of, gender, { vest: vestStyle, pack: packStyle, seed: opt.seed != null ? opt.seed : 0 });
    group.add(rig.root);
    group.userData.rig = rig;
    try { const lodMesh = buildOperatorLOD(group); lodMesh.name = 'actorLodBak'; group.add(lodMesh); group.userData.lodBak = lodMesh; } catch (e2) {}
    group.userData.hi = group.children.filter(c => c !== shadow && !c.isSprite && c !== rig.root && c.name !== 'actorLodBak');
  } catch (e) {
    try {
      const lodMesh = buildOperatorLOD(group);
      group.add(lodMesh);
      group.userData.lod = lodMesh;
      group.userData.hi = group.children.filter(c => c !== lodMesh && c !== shadow && !c.isSprite);
    } catch (e2) { /* LOD 构建失败则始终使用精细模型 */ }
  }
  }

  group.userData.parts = parts;
  group.userData.gender = gender;
  group.userData.outfit = of.name; group.userData.anime = anime; group.userData.style = 'ysm'; group.userData.poly = true; group.userData.visualStyle = 'ravenfield-chamfer'; group.userData.chamferHi = true;
  group.userData.gear = { vest: vestStyle, pack: packStyle };   // 第 82 批：战斗背心 / 战术背包款式（0-2 / 0-3）
  group.userData.joints = { elbows: 2, knees: 2, hands: 2, palms: 2, fingersPerHand: 4, thumbsPerHand: 1 }; group.userData.handPalm = true;
  group.userData.shoes = _shoePick ? { idx: _shoePick.idx, style: _shoePick.style, name: _shoePick.name, count: 2 } : null;   // 第 104 批：二次元专属鞋
  if (anime && faceMats && closedFaceM) {
    // 第 148 批：二次元露脸角色眨眼状态（头盒第 5 面 faceM ↔ face_closed 材质切换，共用缓存不增 draw call）
    const _bs = Math.abs((((opt.seed || 0) * 37 + (opt.outfit || 0) * 53 + (female ? 19 : 0)) | 0)) % 28;
    group.userData.blink = { head, openM: faceM, closedM: closedFaceM, mats: faceMats, next: 1.4 + _bs * 0.11, closed: false, t: 0, dur: 0.13, blinks: 0 };
  }
  return group;
}
G.buildOperator = buildOperator;
/* ============================================================
 * 第 162 批：Ravenfield 切角高模人物 —— 多关节姿势库 + 手掌模型系统
 *   · 每名干员/远距骨架均具备：肩、肘、髋、膝 4 对可动关节 + 双手「手掌 + 四指 + 拇指」
 *   · G.OPERATOR_POSES 内置 15 种动作姿势：待机 / 瞄准 / 冲刺 / 下蹲 / 跪射 / 匍匐 / 挥手 /
 *     指向 / 敬礼 / 欢呼 / 换弹 / 投掷 / 近战 / 打针 / 半跪射击，可供大厅展示、动作测试与扩展动作调用
 *   · G.setOperatorPose(group, poseName, opt) 应用姿势；G.updateOperatorLimbs 在局内行走 / 冲刺 /
 *     滑铲 / 翻越 / 换弹 / 近战 / 打针时驱动肘膝自动弯曲，人物动作更自然
 * ============================================================ */
G.OPERATOR_POSES = {
  idle:   { label: '待机',   arms: [[0.05, 0, 0], [0.05, 0, 0]], elbows: [[0.12, 0, 0], [0.12, 0, 0]], legs: [[0, 0, 0], [0, 0, 0]], knees: [[-0.04, 0, 0], [-0.04, 0, 0]], head: [0, 0, 0] },
  aim:    { label: '瞄准',   arms: [[1.25, 0.10, 0], [1.16, -0.04, 0]], elbows: [[0.52, 0, 0], [0.58, 0, 0]], legs: [[0.12, 0, 0], [-0.08, 0, 0]], knees: [[-0.10, 0, 0], [-0.14, 0, 0]], head: [-0.05, 0, 0] },
  sprint: { label: '冲刺',   arms: [[0.55, 0, 0], [1.15, 0, -0.12]], elbows: [[1.15, 0, 0], [1.22, 0, 0]], legs: [[0.58, 0, 0], [-0.50, 0, 0]], knees: [[-0.58, 0, 0], [-0.88, 0, 0]], head: [-0.06, 0, 0], rootRX: -0.12 },
  crouch: { label: '下蹲',   arms: [[1.05, 0.08, 0], [1.08, -0.05, 0]], elbows: [[0.62, 0, 0], [0.58, 0, 0]], legs: [[0.95, 0, 0], [-0.18, 0, 0]], knees: [[-1.42, 0, 0], [-1.05, 0, 0]], head: [0.04, 0, 0], rootY: -0.26 },
  kneel:  { label: '跪射',   arms: [[1.20, 0.10, 0], [1.15, -0.04, 0]], elbows: [[0.55, 0, 0], [0.60, 0, 0]], legs: [[1.12, 0, 0], [-0.36, 0, 0]], knees: [[-0.48, 0, 0], [-1.88, 0, 0]], head: [-0.03, 0, 0], rootY: -0.36 },
  prone:  { label: '匍匐',   arms: [[1.46, 0.12, 0], [1.34, -0.06, 0]], elbows: [[0.42, 0, 0], [0.38, 0, 0]], legs: [[0.08, 0, 0], [-0.08, 0, 0]], knees: [[-0.16, 0, 0], [-0.12, 0, 0]], head: [0.36, 0, 0], rootRX: -1.34, rootY: 0.26 },
  wave:   { label: '挥手',   arms: [[0.05, 0, 0], [0.15, -0.15, 2.35]], elbows: [[0.12, 0, 0], [0.30, 0, 0.35]], legs: [[0, 0, 0], [0, 0, 0]], knees: [[-0.04, 0, 0], [-0.04, 0, 0]], head: [0, 0.15, 0] },
  point:  { label: '指向',   arms: [[0.05, 0, 0], [1.48, -0.08, 0.04]], elbows: [[0.12, 0, 0], [0.08, 0, 0]], legs: [[0, 0, 0], [0, 0, 0]], knees: [[-0.04, 0, 0], [-0.04, 0, 0]], head: [0, -0.12, 0] },
  salute: { label: '敬礼',   arms: [[0.05, 0, 0], [1.12, 0.28, 1.05]], elbows: [[0.12, 0, 0], [1.72, 0, 0.35]], legs: [[0, 0, 0], [0, 0, 0]], knees: [[-0.04, 0, 0], [-0.04, 0, 0]], head: [0, 0, 0] },
  cheer:  { label: '欢呼',   arms: [[0.25, 0, -2.35], [0.25, 0, 2.35]], elbows: [[0.35, 0, -0.20], [0.35, 0, 0.20]], legs: [[0.12, 0, 0], [-0.12, 0, 0]], knees: [[-0.10, 0, 0], [-0.10, 0, 0]], head: [-0.12, 0, 0] },
  reload: { label: '换弹',   arms: [[1.14, 0.22, 0], [1.08, -0.10, 0]], elbows: [[0.98, 0, 0], [1.05, 0, 0]], legs: [[0.10, 0, 0], [-0.06, 0, 0]], knees: [[-0.10, 0, 0], [-0.12, 0, 0]], head: [0.24, 0, 0] },
  throw:  { label: '投掷',   arms: [[0.98, 0.24, 0], [-0.82, 0.06, 0.12]], elbows: [[0.62, 0, 0], [0.72, 0, 0]], legs: [[0.28, 0, 0], [-0.22, 0, 0]], knees: [[-0.22, 0, 0], [-0.32, 0, 0]], head: [0, 0.12, 0] },
  melee:  { label: '近战',   arms: [[0.68, 0.12, 0], [1.28, 0.10, 0.10]], elbows: [[0.82, 0, 0], [0.38, 0, 0]], legs: [[0.38, 0, 0], [-0.26, 0, 0]], knees: [[-0.32, 0, 0], [-0.46, 0, 0]], head: [0.05, -0.10, 0] },
  medic:  { label: '打针',   arms: [[0.90, 0.95, 0], [0.56, 0.0, 0.38]], elbows: [[0.52, 0, 0], [1.05, 0, 0]], legs: [[0.06, 0, 0], [-0.06, 0, 0]], knees: [[-0.06, 0, 0], [-0.08, 0, 0]], head: [0.18, -0.18, 0] },
  medic_kneel: { label: '半跪打针', arms: [[0.90, 0.95, 0], [0.56, 0.0, 0.38]], elbows: [[0.52, 0, 0], [1.05, 0, 0]], legs: [[0.98, 0, 0], [-0.30, 0, 0]], knees: [[-1.28, 0, 0], [-1.72, 0, 0]], head: [0.18, -0.18, 0], rootY: -0.30 }
};
G.OPERATOR_POSE_NAMES = Object.keys(G.OPERATOR_POSES);
G.setOperatorPose = function (group, pose, opt) {
  if (!group || !group.userData || !group.userData.parts) return false;
  const parts = group.userData.parts;
  const name = (typeof pose === 'string' && G.OPERATOR_POSES[pose]) ? pose : 'idle';
  const def = G.OPERATOR_POSES[name];
  const setRot = (o, r) => { if (o && o.rotation && r) o.rotation.set(r[0] || 0, r[1] || 0, r[2] || 0); };
  for (let i = 0; i < 2; i++) {
    setRot(parts.arms && parts.arms[i], def.arms[i]); setRot(parts.elbows && parts.elbows[i], def.elbows[i]);
    setRot(parts.legs && parts.legs[i], def.legs[i]); setRot(parts.knees && parts.knees[i], def.knees[i]);
  }
  setRot(parts.head, def.head);
  const base = group.userData._poseBase || (group.userData._poseBase = { y: group.position.y, rx: group.rotation.x, ry: group.rotation.y, rz: group.rotation.z, sx: group.scale.x, sy: group.scale.y, sz: group.scale.z });
  if (!opt || opt.root !== false) {
    group.position.y = base.y + (def.rootY || 0);
    group.rotation.x = base.rx + (def.rootRX || 0);
    group.rotation.y = base.ry; group.rotation.z = base.rz;
    group.scale.set(base.sx, base.sy * (def.scaleY || 1), base.sz);
  }
  group.userData.pose = name; group.userData.poseLabel = def.label;
  return true;
};
/* 局内肘 / 膝 / 头部联动：Actor.animate 每帧调用；只写肘、膝、头旋转，不覆盖原有手臂 / 腿部动作 */
G.updateOperatorLimbs = function (parts, dt, st) {
  if (!parts) return;
  const kn = parts.knees || [], el = parts.elbows || [], hd = parts.head;
  const d = Math.max(0, dt || 0), k = Math.min(1, d * 11), sp = st && st.speed || 0, spv = st && st.sprintVis || 0;
  const slide = st && st.slide || 0, vault = st && st.vault || 0, med = st && st.med || 0, reload = st && st.reload || 0, melee = st && st.melee || 0, thr = st && st.throw || 0, swim = st && st.swim || 0;
  const animT = st && st.animT || 0;
  // 第 190 批：游泳划水驱动的膝 / 肘联动相位
  const swPhase = st && st.swimT || 0, swC = Math.sin(swPhase * 1.55), swK = Math.sin(swPhase * 2.1 + 0.9);
  // 膝关节：大腿后摆 / 奔跑 / 滑铲 / 翻越 / 游泳打水时屈膝（负角 = 小腿向后收）
  for (let i = 0; i < 2; i++) {
    const hipR = (parts.legs && parts.legs[i]) ? parts.legs[i].rotation.x : 0;
    let tgt = -0.06;
    if (swim > 0.05) tgt = -0.22 - 0.30 * swim + (i === 0 ? swK : -swK) * 0.28 * swim;
    else if (slide > 0.05) tgt = i === 0 ? -0.10 : -0.38 * slide;
    else if (vault > 0) tgt = -0.25 - Math.max(0, hipR) * 0.55;
    else if (spv > 0.05) tgt = -0.26 - Math.max(0, -hipR) * 0.92 - Math.max(0, hipR) * 0.36;
    else if (sp > 0.35) tgt = -0.08 - Math.max(0, -hipR) * 0.88 - Math.max(0, hipR) * 0.26;
    if (med > 0) tgt *= 0.8;
    if (kn[i]) kn[i].rotation.x += (tgt - kn[i].rotation.x) * k;
  }
  // 肘关节：持枪 / 冲刺摆臂 / 换弹 / 近战 / 投掷 / 打针自动弯曲
  let eL = 0.12 + Math.max(0, (parts.arms && parts.arms[0]) ? parts.arms[0].rotation.x : 0) * 0.18;
  let eR = 0.12 + Math.max(0, (parts.arms && parts.arms[1]) ? parts.arms[1].rotation.x : 0) * 0.18;
  if (swim > 0.05) { eL = 0.66 + Math.max(0, swC) * 0.34; eR = 0.66 + Math.max(0, swC) * 0.34; }
  else if (med > 0) { eL = 0.52; eR = 0.92; }
  else if (melee > 0) { eR = 0.42; eL = 0.72; }
  else if (thr > 0) { eR = 0.62; eL = 0.42; }
  else if (reload > 0) { eL = 0.96; eR = 1.02; }
  else if (spv > 0.05) { const sw = Math.sin(animT || 0); eR = 1.06 + sw * 0.16; eL = (st && st.oneHand ? 0.48 : 1.02 - sw * 0.16); }
  else if (sp > 0.35) { const sw = Math.sin((animT || 0) * 2); eR = 0.36 + sw * 0.15; eL = 0.36 - sw * 0.15; }
  if (el[0]) el[0].rotation.x += (eL - el[0].rotation.x) * k;
  if (el[1]) el[1].rotation.x += (eR - el[1].rotation.x) * k;
  // 头部随俯仰轻微点头（不覆盖眨眼 / 头发）
  if (hd && st && st.pitch != null) hd.rotation.x += ((st.pitch * 0.26) - hd.rotation.x) * Math.min(1, d * 7);
};
/* 第 148 批：角色眨眼（仅露脸二次元角色带 userData.blink；头盔/护目镜/面罩角色无此状态）
 * 每 2.4–6.6 秒随机眨一次（18% 概率 0.26 秒后补眨一次），每次闭眼 0.13 秒；
 * 只切头盒正脸材质索引 4，不新建几何 / 不增加 draw call；大厅展示与局内玩家/人机共用。 */
G.updateOperatorBlink = function (group, dt) {
  const bl = group && group.userData && group.userData.blink;
  if (!bl) return false;
  if (!(dt > 0)) dt = 0;
  if (bl.closed) {
    bl.t -= dt;
    if (bl.t <= 0) { bl.closed = false; bl.mats[4] = bl.openM; }
  } else {
    bl.next -= dt;
    if (bl.next <= 0) {
      bl.closed = true; bl.t = bl.dur || 0.13; bl.mats[4] = bl.closedM; bl.blinks = (bl.blinks || 0) + 1;
      bl.next = (Math.random() < 0.18 ? 0.26 : 2.4 + Math.random() * 4.2);
    }
  }
  return true;
};

let _blob = null;
/* 第 109 批性能修复：每个角色/干员的脚下阴影此前都新建一份 PlaneGeometry + MeshBasicMaterial，
 * 且 disposeMenuOperator 用了不存在的 g.isPlaneGeometry，导致大厅换人与每局战斗退出都残留 4–20 份显存几何体/材质。
 * 改为全角色共享同一份阴影几何体与材质（单个平面+同一张 blob 贴图），只保留每个角色自己的 Mesh 节点。 */
let _blobShadowGeo = null, _blobShadowMat = null;
function blobShadowMesh() {
  if (!_blobShadowGeo) { _blobShadowGeo = new THREE.PlaneGeometry(1.3, 1.3); _blobShadowGeo.__shared = true; }
  if (!_blobShadowMat) { _blobShadowMat = new THREE.MeshBasicMaterial({ map: blobShadow(), transparent: true, opacity: 0.55, depthWrite: false }); _blobShadowMat.__shared = true; }
  return new THREE.Mesh(_blobShadowGeo, _blobShadowMat);
}
function blobShadow() {
  if (_blob) return _blob;
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const c = cv.getContext('2d');
  const gr = c.createRadialGradient(32, 32, 2, 32, 32, 31);
  gr.addColorStop(0, 'rgba(0,0,0,0.85)'); gr.addColorStop(0.55, 'rgba(0,0,0,0.4)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = gr; c.fillRect(0, 0, 64, 64);
  _blob = new THREE.CanvasTexture(cv);
  return _blob;
}

/* ------------------------------ 枪械模型 ------------------------------ */
/* ============ 第 16 批：枪械皮肤（100 款）—— 共享 16×16 硬边像素图案绘制（3D 纹理 / 背包预览共用） ============ */
const SKIN_TEX = new Map(), SKIN_MATS = new Map(), SGEO_CACHE = {}, _SKIN_LAST = {};
function _skSeed(sk) { return (((sk && sk.idx != null ? sk.idx : 0) + 1) * 2654435761) % 2147483647; }
function _hex2(n) { return '#' + ((n >>> 0) & 0xffffff).toString(16).padStart(6, '0'); }
function _mixHex(h1, h2, t) {
  const r1 = (h1 >> 16) & 255, g1 = (h1 >> 8) & 255, b1 = h1 & 255, r2 = (h2 >> 16) & 255, g2 = (h2 >> 8) & 255, b2 = h2 & 255;
  return ((Math.round(r1 + (r2 - r1) * t) << 16) | (Math.round(g1 + (g2 - g1) * t) << 8) | Math.round(b1 + (b2 - b1) * t));
}
function skinPaint(ctx, sk, S) {
  // 在 S×S 画布（S 为 16 的倍数）上按 16×16 像素格绘制皮肤图案
  const c = S / 16;
  const P = (x, y, w, h, col) => { ctx.fillStyle = _hex2(col); ctx.fillRect(x * c, y * c, (w || 1) * c, (h || 1) * c); };
  const rng = mulberry32(_skSeed(sk) | 0);
  const a = sk.a, b = sk.b, m = sk.c, d = sk.d, pat = sk.pat || 'carbon';
  P(0, 0, 16, 16, a);
  const pal = [0xff5a6a, 0xffb03c, 0xffe66a, 0x7dff8a, 0x63e2ff, 0x9b6cff, 0xff6cc8];
  if (pat === 'camo') {
    for (let i = 0; i < 9; i++) { const x = Math.floor(rng() * 14), y = Math.floor(rng() * 14), w = 2 + Math.floor(rng() * 3), h = 1 + Math.floor(rng() * 2); P(x, y, w, h, i % 3 === 0 ? m : b); }
    for (let i = 0; i < 6; i++) P(Math.floor(rng() * 16), Math.floor(rng() * 16), 1, 1, d);
  } else if (pat === 'digit') {
    for (let y = 0; y < 16; y += 2) for (let x = 0; x < 16; x += 2) { const r = rng(); P(x, y, 2, 2, r < 0.42 ? a : r < 0.75 ? b : r < 0.9 ? m : d); }
  } else if (pat === 'leaf') {
    for (let i = 0; i < 10; i++) { const x = Math.floor(rng() * 14), y = 1 + Math.floor(rng() * 14); P(x, y, 2, 1, b); P(x + 1, y + 1, 1, 1, m); if (i < 4) P(x, y - 1, 1, 1, d); }
  } else if (pat === 'stripe') {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const k = (x + y * 2) % 8; if (k === 0) P(x, y, 1, 1, m); else if (k < 3) P(x, y, 1, 1, b); else if (k === 4 && sk.tag !== '几何') P(x, y, 1, 1, d); }
  } else if (pat === 'checker') {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { if (((x >> 1) + (y >> 1)) & 1) P(x, y, 1, 1, b); if (x === 0 || y === 0) P(x, y, 1, 1, (x + y) % 3 === 0 ? d : m); }
  } else if (pat === 'hex') {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const hx = ((x + (y & 2 ? 2 : 0)) % 4), hy = y % 4; if (hx === 0 || hy === 0) P(x, y, 1, 1, m); else if (hx === 2 && hy === 2) P(x, y, 1, 1, d); else if ((x + y) % 5 === 0) P(x, y, 1, 1, b); }
  } else if (pat === 'circuit') {
    for (let x = 1; x < 16; x++) { if (x % 5 !== 0) { P(x, 3, 1, 1, b); P(x, 9, 1, 1, b); P(x, 13, 1, 1, b); } }
    for (let y = 1; y < 16; y++) { if (y % 4 !== 0) { P(5, y, 1, 1, b); P(11, y, 1, 1, b); } }
    [[5, 3], [11, 3], [5, 9], [11, 9], [5, 13], [11, 13], [5, 7], [11, 11]].forEach(p => P(p[0], p[1], 1, 1, d));
    P(7, 7, 2, 2, m);
  } else if (pat === 'wave') {
    for (let x = 0; x < 16; x++) { const off = Math.round(Math.sin(x * 0.85 + (sk.idx || 0)) * 2); for (let y = 0; y < 16; y++) { const k = (y + off + 16) % 6; if (k === 0) P(x, y, 1, 1, m); else if (k < 2) P(x, y, 1, 1, b); else if (k === 3) P(x, y, 1, 1, d); } }
  } else if (pat === 'grid') {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { if (x % 4 === 0 || y % 4 === 0) P(x, y, 1, 1, b); else if (x % 4 === 2 && y % 4 === 2) P(x, y, 1, 1, d); }
  } else if (pat === 'sakura') {
    for (let i = 0; i < 5; i++) { const fx = 1 + Math.floor(rng() * 12), fy = 1 + Math.floor(rng() * 12);
      P(fx, fy, 1, 1, d); P(fx - 1, fy, 1, 1, b); P(fx + 1, fy, 1, 1, b); P(fx, fy - 1, 1, 1, b); P(fx, fy + 1, 1, 1, b); }
    for (let i = 0; i < 8; i++) P(Math.floor(rng() * 16), Math.floor(rng() * 16), 1, 1, 0xffffff);
    P(0, 0, 16, 1, b); P(0, 15, 16, 1, m);
  } else if (pat === 'stars') {
    [[2, 2], [10, 3], [5, 9], [12, 10], [8, 13]].forEach(q => { const sx = q[0], sy = q[1]; P(sx, sy, 1, 1, 0xffffff); P(sx - 1, sy, 1, 1, d); P(sx + 1, sy, 1, 1, d); P(sx, sy - 1, 1, 1, d); P(sx, sy + 1, 1, 1, d); });
    for (let i = 0; i < 14; i++) P(Math.floor(rng() * 16), Math.floor(rng() * 16), 1, 1, i % 2 ? b : d);
  } else if (pat === 'cat') {
    P(2, 0, 3, 3, d); P(2, 0, 1, 1, a); P(4, 0, 1, 1, a); P(1, 1, 1, 1, d); P(5, 1, 1, 1, d);
    P(11, 0, 3, 3, d); P(11, 0, 1, 1, a); P(13, 0, 1, 1, a); P(10, 1, 1, 1, d); P(14, 1, 1, 1, d);
    P(4, 7, 2, 2, 0x1a1420); P(10, 7, 2, 2, 0x1a1420); P(5, 7, 1, 1, d); P(11, 7, 1, 1, d);
    P(7, 10, 2, 1, b); P(3, 10, 2, 1, m); P(11, 10, 2, 1, m);
    P(0, 13, 16, 3, b); P(0, 13, 16, 1, d);
  } else if (pat === 'eyes') {
    // 二次元大眼：左右各一只大眼睛
    for (const e of [[2, 5], [9, 5]]) {
      const ex = e[0], ey = e[1];
      P(ex, ey, 5, 6, 0x1a1420); P(ex + 1, ey + 1, 3, 4, d); P(ex + 1, ey + 1, 1, 2, 0xffffff); P(ex + 3, ey + 3, 1, 2, m);
    }
    P(6, 12, 4, 1, b); P(1, 12, 2, 1, 0xff9db0); P(13, 12, 2, 1, 0xff9db0); P(0, 0, 16, 2, b);
  } else if (pat === 'heart') {
    const heart = [[1, 0, 3], [0, 1, 5], [0, 2, 5], [1, 3, 3], [2, 4, 1]];
    [[1, 1], [9, 8], [3, 9]].forEach((q, k) => heart.forEach(r => P(q[0] + r[0], q[1] + r[1], r[2], 1, k === 1 ? d : b)));
    for (let i = 0; i < 8; i++) P(Math.floor(rng() * 16), Math.floor(rng() * 16), 1, 1, m);
  } else if (pat === 'ribbon') {
    [[2, 2], [9, 9]].forEach((q, k) => {
      const rx = q[0], ry = q[1], col = k ? d : b, c2 = k ? b : d;
      P(rx, ry + 1, 2, 1, col); P(rx + 3, ry + 1, 2, 1, col); P(rx + 2, ry + 2, 1, 1, c2);
      P(rx + 1, ry + 3, 1, 2, col); P(rx + 3, ry + 3, 1, 2, col); P(rx + 4, ry, 1, 1, c2);
    });
    for (let x = 0; x < 16; x += 4) P(x, 14, 2, 2, m);
  } else if (pat === 'flame') {
    for (let x = 0; x < 16; x++) { const h = 5 + ((x * 5 + (sk.idx || 0)) % 7); for (let y = 16 - h; y < 16; y++) P(x, y, 1, 1, y > 13 ? d : y > 10 ? b : a); }
    for (let i = 0; i < 8; i++) P(Math.floor(rng() * 16), Math.floor(rng() * 6), 1, 1, d);
  } else if (pat === 'ice') {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { if ((x + y) % 7 === 0 || (x - y + 16) % 9 === 0) P(x, y, 1, 1, d); else if ((x + y) % 7 === 1) P(x, y, 1, 1, b); }
    [[3, 2], [12, 5], [7, 11]].forEach(q => { P(q[0], q[1], 1, 3, 0xffffff); P(q[0] - 1, q[1] + 1, 3, 1, 0xffffff); });
  } else if (pat === 'bolt') {
    for (let y = 0; y < 16; y++) { const x = (y % 5 < 2 ? 3 + y : y % 5 < 3 ? 8 : 5) % 14; P(x, y, 2, 1, d); P((x + 1) % 15, y, 1, 1, 0xffffff); }
    for (let i = 0; i < 6; i++) P(Math.floor(rng() * 16), Math.floor(rng() * 16), 1, 1, b);
  } else if (pat === 'gold') {
    for (let y = 0; y < 16; y++) { const col = y === 1 || y === 8 || y === 14 ? d : y === 5 || y === 11 || y === 15 ? m : (y % 3 === 0 ? b : a); P(0, y, 16, 1, col); }
    for (let i = 0; i < 6; i++) P(Math.floor(rng() * 14), Math.floor(rng() * 14), 2, 1, b);
  } else if (pat === 'carbon') {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { if (((x >> 1) + (y >> 1)) & 1) P(x, y, 1, 1, b); }
    P(0, 0, 16, 1, m); P(0, 15, 16, 1, m); P(7, 0, 2, 16, d); P(0, 7, 16, 1, _mixHex(a, d, 0.35));
  } else if (pat === 'skull') {
    [[2, 3], [9, 8]].forEach((q, k) => {
      const sx = q[0], sy = q[1], col = k ? d : b;
      P(sx + 1, sy, 4, 1, col); P(sx, sy + 1, 6, 4, col); P(sx + 1, sy + 5, 4, 1, col);
      P(sx + 1, sy + 2, 1, 2, a); P(sx + 4, sy + 2, 1, 2, a); P(sx + 2, sy + 4, 2, 1, a); P(sx + 2, sy + 5, 1, 1, a); P(sx + 3, sy + 5, 1, 1, a);
    });
    for (let i = 0; i < 7; i++) P(Math.floor(rng() * 16), Math.floor(rng() * 16), 1, 1, m);
  } else if (pat === 'candy') {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const k = (x + y) % 6; if (k === 0 || k === 1) P(x, y, 1, 1, b); else if (k === 3) P(x, y, 1, 1, d); }
    [[2, 2], [9, 5], [5, 11], [12, 12]].forEach(q => { P(q[0], q[1], 2, 2, 0xffffff); P(q[0] + 1, q[1] + 1, 1, 1, d); });
  } else if (pat === 'galaxy') {
    for (let i = 0; i < 5; i++) P(Math.floor(rng() * 12), Math.floor(rng() * 12), 3 + Math.floor(rng() * 3), 2 + Math.floor(rng() * 2), i % 2 ? b : m);
    for (let i = 0; i < 18; i++) P(Math.floor(rng() * 16), Math.floor(rng() * 16), 1, 1, i % 3 === 0 ? d : 0xffffff);
  } else if (pat === 'rainbow') {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const k = ((x + y) >> 1) % pal.length; P(x, y, 1, 1, pal[k]); }
    P(0, 0, 16, 2, m); P(0, 14, 16, 2, m);
  } else if (pat === 'blood') {
    for (let i = 0; i < 10; i++) { const x = Math.floor(rng() * 13), y = Math.floor(rng() * 14); P(x, y, 2 + Math.floor(rng() * 2), 2, i % 3 === 0 ? b : m); }
    for (let i = 0; i < 7; i++) P(Math.floor(rng() * 16), Math.floor(rng() * 12), 1, 2 + Math.floor(rng() * 3), d);
  } else if (pat === 'neon') {
    for (let y = 0; y < 16; y += 4) { P(0, y, 16, 1, d); P(0, y + 2, 16, 1, b); }
    for (let x = 0; x < 16; x += 6) P(x, 0, 1, 16, m);
    [[1, 1], [8, 1], [13, 5], [4, 9], [10, 13]].forEach(q => P(q[0], q[1], 2, 2, d));
  } else if (pat === 'snow') {
    for (let i = 0; i < 9; i++) { const x = 1 + Math.floor(rng() * 13), y = 1 + Math.floor(rng() * 13); P(x, y, 1, 1, 0xffffff); P(x - 1, y, 1, 1, d); P(x + 1, y, 1, 1, d); P(x, y - 1, 1, 1, d); P(x, y + 1, 1, 1, d); }
    P(0, 14, 16, 2, b); P(0, 0, 16, 1, b);
  }
  if (pat === 'halo') {
    // 第 31 批：天使光环与双翼
    for (let x = 4; x < 12; x++) { P(x, 2, 1, 1, d); P(x, 3, 1, 1, 0xffffff); }
    for (let k = 0; k < 5; k++) { P(1 + k, 6 + k, 1, 2, b); P(14 - k, 6 + k, 1, 2, b); P(2 + k, 5 + k, 1, 1, d); P(13 - k, 5 + k, 1, 1, d); }
    for (let i = 0; i < 10; i++) P(Math.floor(rng() * 16), Math.floor(rng() * 16), 1, 1, 0xffe9a8);
  } else if (pat === 'moon') {
    // 第 31 批：弯月与星屑
    for (let y = 2; y < 13; y++) for (let x = 2; x < 12; x++) { const dx = x - 7, dy = y - 7; if (dx * dx + dy * dy <= 18) P(x, y, 1, 1, 0xfff2b0); }
    for (let y = 1; y < 12; y++) for (let x = 5; x < 15; x++) { const dx = x - 9, dy = y - 6; if (dx * dx + dy * dy <= 14) P(x, y, 1, 1, a); }
    [[1, 2], [2, 10], [13, 2], [14, 11], [12, 14], [4, 14]].forEach(q => { P(q[0], q[1], 1, 1, 0xffffff); P(q[0], q[1] - 1, 1, 1, d); });
  } else if (pat === 'fox') {
    // 第 31 批：狐面与狐耳
    P(2, 1, 4, 4, b); P(10, 1, 4, 4, b); P(3, 2, 2, 2, d); P(11, 2, 2, 2, d); P(3, 0, 1, 1, d); P(12, 0, 1, 1, d);
    P(3, 5, 10, 7, 0xfff4e8); P(4, 6, 2, 2, 0x1a1420); P(10, 6, 2, 2, 0x1a1420); P(4, 6, 1, 1, d); P(11, 6, 1, 1, d);
    P(7, 9, 2, 2, d); P(1, 8, 2, 1, 0xff9ab0); P(13, 8, 2, 1, 0xff9ab0); P(5, 11, 1, 1, 0x1a1420); P(10, 11, 1, 1, 0x1a1420);
  } else if (pat === 'dragon') {
    // 第 31 批：龙鳞与龙角
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { if ((x + y) % 4 === 0) P(x, y, 1, 1, b); else if ((x - y + 16) % 4 === 0) P(x, y, 1, 1, m); }
    P(3, 1, 2, 5, d); P(11, 1, 2, 5, d); P(4, 7, 2, 2, 0xffffff); P(10, 7, 2, 2, 0xffffff); P(4, 8, 1, 1, 0x101010); P(11, 8, 1, 1, 0x101010);
    P(6, 11, 4, 1, d); P(5, 12, 6, 1, m); P(0, 0, 16, 1, d);
  }
  if (sk.anime) { P(0, 0, 16, 1, 0xffffff); P(0, 1, 1, 14, d); }
}
function skinTexture(sk) {
  let t = SKIN_TEX.get(sk.id); if (t) return t;
  const cv = document.createElement('canvas'); cv.width = cv.height = 16;
  skinPaint(cv.getContext('2d'), sk, 16);
  t = new THREE.CanvasTexture(cv); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = PIX_ANISO_EFF; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  SKIN_TEX.set(sk.id, t); return t;
}
const SKIN_ANIMS = [];   // 第 25 批：动态皮肤材质表（同一皮肤共享材质，全场同步流光 / 呼吸 / 脉冲）
function _rfGunPbr(color, roughness, metalness, role, emissiveI) {
  const c = (color >>> 0) & 0xffffff;
  const mat = new THREE.MeshStandardMaterial({ color: c, roughness: roughness, metalness: metalness, flatShading: true });
  if (emissiveI) { mat.emissive = new THREE.Color(c); mat.emissiveIntensity = emissiveI; }
  mat.__shared = true; mat.userData.lpRole = role || 'gun';
  return mat;
}
function skinMats(sk) {
  let m = SKIN_MATS.get(sk.id); if (m) return m;
  // 第 163 批：战地模拟器式纯色平直着色枪械（去掉噪点贴图，保留 PBR 金属/木/胶质感）
  m = {
    body: _rfGunPbr(mixColor(sk.a, 0x20272d, 0.18), 0.66, 0.26, 'body'),
    sec: _rfGunPbr(mixColor(sk.b, 0x39424a, 0.22), 0.72, 0.16, 'sec'),
    metal: _rfGunPbr(mixColor(sk.c, 0x8e99a3, 0.58), 0.28, 0.85, 'metal'),
    acc: _rfGunPbr(mixColor(sk.d, 0x3a434b, 0.34), 0.46, 0.55, 'acc', sk.anime ? 0.45 : 0.18),
    wood: _rfGunPbr(mixColor(0x7f4f2d, sk.b, 0.12), 0.64, 0.05, 'wood'),
    rubber: _rfGunPbr(0x1b1f22, 0.72, 0.06, 'rubber'),
    dark: _rfGunPbr(mixColor(sk.a, 0x0b0e11, 0.52), 0.68, 0.22, 'dark'),
    glow: new THREE.MeshBasicMaterial({ color: sk.d })
  };
  m.body.__shared = true; m.sec.__shared = true; m.metal.__shared = true; m.acc.__shared = true; m.glow.__shared = true;
  m.wood.__shared = true; m.rubber.__shared = true; m.dark.__shared = true;
  if (sk.dyn) SKIN_ANIMS.push({ sk, m });
  SKIN_MATS.set(sk.id, m); return m;
}
const _dynTmpC = new THREE.Color();
G.tickDynSkins = function (t) {
  if (!SKIN_ANIMS.length) return;
  for (let i = 0; i < SKIN_ANIMS.length; i++) {
    const a = SKIN_ANIMS[i], m = a.m, sk = a.sk, ph = i * 0.77;
    const body = m.body, map = body.map;
    if (map) {
      if (sk.anim === 'aurora') { map.offset.x = (t * 0.22 + ph) % 1; map.offset.y = Math.sin(t * 0.9 + ph) * 0.08; body.emissiveIntensity = 0.24 + 0.16 * Math.sin(t * 2.4 + ph); }
      else if (sk.anim === 'flow') { map.offset.x = (t * 0.55 + ph) % 1; map.offset.y = (t * 0.28 + ph * 0.3) % 1; body.emissiveIntensity = 0.28 + 0.14 * Math.sin(t * 3.2 + ph); }
      else if (sk.anim === 'pulse') { body.emissiveIntensity = 0.28 + 0.32 * (0.5 + 0.5 * Math.sin(t * 4.2 + ph)); }
      else { map.offset.x = (Math.floor(t * 6 + ph) % 4) * 0.25; body.emissiveIntensity = (((t * 5 + ph) % 1) < 0.35) ? 0.6 : 0.16; }
    }
    if (m.acc) m.acc.emissiveIntensity = 0.5 + 0.4 * (0.5 + 0.5 * Math.sin(t * 3.6 + ph * 1.7));
    if (m.glow) { _dynTmpC.setHSL((t * 0.12 + ph * 0.11) % 1, 0.9, 0.62); m.glow.color.copy(_dynTmpC); }
  }
};
function skinGeo(w, h, d) {
  const k = w.toFixed(2) + '|' + h.toFixed(2) + '|' + d.toFixed(2);
  if (SGEO_CACHE[k]) return SGEO_CACHE[k];
  // 第 161 批：枪械全部改用切角高模方块（同一 UV 平铺重复率共享几何，控制内存）
  const g = chamferBoxGeoFor(w, h, d, n => Math.max(1, Math.min(10, Math.round(n / 0.19))));
  g.__shared = true; SGEO_CACHE[k] = g; return g;
}
function resolveGunSkin(arg, w) {
  if (arg && typeof arg === 'object' && arg.pat) return arg;
  if (typeof arg === 'string' && GUN_SKIN_MAP[arg]) return GUN_SKIN_MAP[arg];
  const r = (w && w.rarity) || 'common';
  const col = (typeof arg === 'number') ? arg : (RARITY[r] ? parseInt(RARITY[r].slice(1), 16) : 0x9fb0bd);
  const key = 'default|' + r + '|' + col;
  if (_SKIN_LAST[key]) return _SKIN_LAST[key];
  return (_SKIN_LAST[key] = { id: key, idx: 7, name: '原厂涂装', tag: '原厂', rarity: r, pat: 'carbon', a: 0x262b30, b: 0x3a4148, c: 0x15181c, d: col, anime: false });
}
G.skinPaint = skinPaint; G.skinTexture = skinTexture; G.resolveGunSkin = resolveGunSkin; G.skinMats = skinMats; G.skinGeo = skinGeo;

/* 第 60 批：每把武器独立外观变体 —— 按武器序号 5 位四进制特征码组合枪口 / 枪托 / 握把 / 弹匣 / 导轨细节 + 唯一铭牌，
   保证 668 把武器模型各不相同（近战按护手 / 柄尾 / 刀身饰件组合区分） */
function applyWeaponVariant(g, w, add, mats, ctx) {
  const v = (w && w._vi != null) ? w._vi : 0;
  const d0 = v % 4, d1 = Math.floor(v / 4) % 4, d2 = Math.floor(v / 16) % 4, d3 = Math.floor(v / 64) % 4, d4 = Math.floor(v / 256) % 4;
  const B = mats.bodyM, S = mats.secM, M = mats.metal, A = mats.accM;
  const sig = [d0, d1, d2, d3, d4, v].join('|');
  g.userData.wid = w && w.id; g.userData.variant = sig; g.userData.variantCode = [d0, d1, d2, d3, d4].join('');
  if (ctx.melee) {
    const L = ctx.len || 0.45, y = 0.002;
    // 护手宽度 / 柄尾 / 刀身卡箍 / 握柄纹路
    add(g, A, 0.062 + d0 * 0.012, 0.02, 0.018, 0, y + 0.006, -0.015);
    add(g, d1 % 2 ? S : M, 0.05 + d1 * 0.008, 0.04 + d1 * 0.01, 0.03 + d1 * 0.012, 0, y - 0.008, 0.135 + d1 * 0.02);
    for (let k = 0; k < 1 + d2; k++) add(g, A, 0.05 + d3 * 0.006, 0.012, 0.014, 0, y + 0.024, 0.015 + k * 0.035);
    add(g, d4 % 2 ? M : A, 0.05 + d4 * 0.01, 0.012, 0.03 + d4 * 0.02, 0, y + 0.028, -0.09 - d4 * 0.05);
    return;
  }
  const len = ctx.len || 0.7, wide = ctx.wide || 0.06, thick = ctx.thick || 0.09;
  const my = ctx.muzzleY || 0, mz = ctx.muzzleZ || -len, cls = ctx.cls || '';
  const small = (cls === '手枪' || cls === '火箭筒');
  // 1) 枪口装置变体（所有枪系）
  const r = small ? 0.6 : 1;
  if (d0 === 0) { // 双室制退器
    add(g, A, 0.052 * r, 0.052 * r, 0.07 * r, 0, my, mz - 0.03 * r);
    add(g, M, 0.06 * r, 0.016 * r, 0.014 * r, 0, my, mz - 0.045 * r);
    add(g, M, 0.06 * r, 0.016 * r, 0.014 * r, 0, my, mz - 0.02 * r);
  } else if (d0 === 1) { // 消音器 / 加长消焰筒
    add(g, M, 0.052 * r, 0.052 * r, (small ? 0.1 : 0.18) * r, 0, my, mz - (small ? 0.06 : 0.1) * r);
    add(g, A, 0.058 * r, 0.058 * r, 0.018 * r, 0, my, mz - (small ? 0.11 : 0.195) * r);
  } else if (d0 === 2) { // 三环消焰器
    for (let k = 0; k < 3; k++) add(g, A, 0.046 * r, 0.046 * r, 0.016 * r, 0, my, mz - 0.015 * r - k * 0.026 * r);
  } else { // 重型枪管套箍
    add(g, M, 0.075 * r, 0.075 * r, 0.045 * r, 0, my, mz + 0.012 * r);
    add(g, A, 0.082 * r, 0.018 * r, 0.02 * r, 0, my, mz - 0.012 * r);
  }
  // 2) 枪托 / 尾部变体（手枪与火箭筒改为机匣尾盖）
  const sz = len * 0.44, sy = 0.012;
  if (small) {
    if (d1 === 0) add(g, A, wide + 0.012, 0.032, 0.05, 0, sy, sz * 0.7);
    else if (d1 === 1) add(g, M, wide + 0.02, thick * 0.55, 0.09, 0, sy, sz * 0.7);
    else if (d1 === 2) add(g, S, wide * 0.6, 0.04, 0.11, 0, sy + 0.035, sz * 0.6);
    else { add(g, A, wide + 0.01, 0.06, 0.06, 0, sy, sz * 0.65); add(g, M, 0.03, 0.03, 0.045, 0, sy + 0.04, sz * 0.65); }
  } else {
    if (d1 === 0) { // 骨架托
      add(g, M, 0.03, 0.026, 0.18, 0, sy + 0.045, sz + 0.08);
      add(g, M, 0.03, 0.026, 0.18, 0, sy - 0.045, sz + 0.08);
      add(g, A, 0.04, 0.11, 0.03, 0, sy, sz + 0.17);
    } else if (d1 === 1) { // 重型贴腮托
      add(g, S, 0.062, 0.115, 0.19, 0, sy, sz + 0.08);
      add(g, A, 0.07, 0.032, 0.045, 0, sy + 0.055, sz + 0.13);
    } else if (d1 === 2) { // 折叠托
      add(g, M, 0.036, 0.036, 0.2, 0, sy + 0.02, sz + 0.05, 0, 0, 0);
      add(g, A, 0.05, 0.07, 0.02, 0, sy, sz + 0.16);
      add(g, S, 0.024, 0.1, 0.03, -(wide * 0.5 + 0.02), sy, sz + 0.03);
    } else { // 精确射手可调托
      add(g, B, 0.05, 0.09, 0.16, 0, sy, sz + 0.06);
      add(g, M, 0.058, 0.03, 0.045, 0, sy + 0.065, sz + 0.1);
      add(g, A, 0.066, 0.13, 0.026, 0, sy, sz + 0.155);
    }
  }
  // 3) 前握把 / 战术附件（手枪改为枪管下配重或战术灯）
  const gz = -len * (small ? 0.42 : 0.27), gy = small ? my - 0.052 : (ctx.muzzleY || 0) - 0.065;
  if (d2 === 0) add(g, S, 0.032, small ? 0.045 : 0.095, 0.034, 0, gy - 0.02, gz);
  else if (d2 === 1) { add(g, M, 0.034, 0.04, 0.12, 0, gy - 0.015, gz + 0.035, 0.55, 0, 0); add(g, A, 0.04, 0.018, 0.022, 0, gy + 0.008, gz + 0.08); }
  else if (d2 === 2) { add(g, M, 0.026, 0.03, 0.07, wide * 0.5 + 0.014, 0.012, gz + 0.03); add(g, A, 0.014, 0.014, 0.02, wide * 0.5 + 0.032, 0.012, gz + 0.065); }
  else { if (small) add(g, M, 0.036, 0.036, 0.085, 0, gy - 0.01, gz + 0.02); else { for (const sx of [-1, 1]) add(g, M, 0.014, 0.11, 0.016, sx * 0.03, gy - 0.035, gz + 0.05, 0, 0, sx * -0.16); add(g, A, 0.042, 0.022, 0.03, 0, gy + 0.015, gz); } }
  // 4) 弹匣 / 机匣下部变体
  if (ctx.mag && ctx.mag.children && ctx.mag.children.length) {
    if (d3 === 0) add(ctx.mag, A, 0.06, 0.026, 0.1, 0, -0.165, 0.005);
    else if (d3 === 1) { add(ctx.mag, M, 0.05, 0.1, 0.07, 0.058, -0.09, 0.0); add(ctx.mag, A, 0.052, 0.024, 0.074, 0.058, -0.145, 0.0); }
    else if (d3 === 2) { add(ctx.mag, M, 0.064, 0.028, 0.064, 0, -0.17, 0.008); add(ctx.mag, A, 0.07, 0.02, 0.07, 0, -0.17, 0.008); }
    else add(ctx.mag, A, 0.066, 0.03, 0.02, 0, -0.06, 0.07);
  } else {
    const by = -thick * 0.3, bz = len * 0.06;
    if (d3 === 0) add(g, A, wide + 0.012, 0.03, 0.07, 0, by, bz);
    else if (d3 === 1) add(g, S, 0.026, 0.05, 0.09, -(wide * 0.5 + 0.012), by, bz);
    else if (d3 === 2) { add(g, M, 0.04, 0.04, 0.06, 0, by - 0.04, bz); add(g, A, 0.046, 0.014, 0.066, 0, by - 0.03, bz); }
    else add(g, A, wide + 0.008, 0.016, 0.11, 0, by - 0.02, bz - 0.04);
  }
  // 5) 顶部 / 侧面装饰与战术灯、铭牌
  const ty = thick * 0.55;
  if (d4 === 0) { for (let k = 0; k < 3; k++) add(g, A, 0.03, 0.012, 0.028, 0, ty + 0.016, -len * 0.12 - k * 0.055); }
  else if (d4 === 1) { add(g, M, 0.034, 0.034, 0.085, -(wide * 0.5 + 0.018), 0.025, -len * 0.16); add(g, A, 0.02, 0.02, 0.016, -(wide * 0.5 + 0.036), 0.025, -len * 0.16 - 0.05); }
  else if (d4 === 2) { add(g, A, wide + 0.014, 0.02, 0.03, 0, 0, sz - 0.045); add(g, M, 0.016, 0.03, 0.03, wide * 0.5 + 0.01, 0.03, -len * 0.05); }
  else { add(g, S, 0.03, 0.05, 0.1, -(wide * 0.5 + 0.012), -0.01, 0.0); add(g, A, 0.034, 0.014, 0.06, -(wide * 0.5 + 0.014), 0.018, 0.0); }
  // 唯一铭牌：尺寸随武器序号变化，确保任意两把枪几何不完全一致
  const pw = 0.008 + (v % 7) * 0.0012, ph = 0.016 + (v % 5) * 0.0016, pd = 0.024 + (v % 11) * 0.002;
  add(g, A, pw, ph, pd, wide * 0.5 + 0.006, 0.005, len * 0.03);
}

/* ============================================================
 * 第 162 批：现实原型枪械模型系统
 *   · 按真实武器家族建立独立轮廓：AR / AK / SCAR / 无托 / MP5 / Uzi / P90 / Vector / MP7 /
 *     霰弹枪（泵动/半自动/双管/左轮）/ 栓动狙击 / 重型反器材 / 经典木托狙击 / 精确射手（现代/SVD/VSS/木托）/
 *     轻机枪（M249/M60/MG42/苏系弹链）/ 手枪（Glock/沙鹰/左轮/1911/通用）/ 火箭筒（RPG-7/AT-4/古斯塔夫/标枪毒刺/M202/通用）
 *   · 每把枪输出 userData.realModel（家族代号）与 userData.realName（现实原型名），保留 TaCZ PBR 材质桶与全部配件
 * ============================================================ */
function gunRealSpec(w) {
  const id = (w && w.id || '').toLowerCase();
  const raw = ((w && (w._base || w.name)) || (w && w.id) || '') + '';
  const key = (id + ' ' + raw).toLowerCase();
  const cls = (w && w.cls) || '';
  const label = raw.replace(/\s+[\u4e00-\u9fff].*$/, '').trim() || raw;
  let kind = 'ar_m4';
  if (cls === '火箭筒') {
    if (/rpg-?7\b|rpg7/.test(key)) kind = 'rpg7';
    else if (/at-?4\b/.test(key)) kind = 'at4';
    else if (/carl|gustaf/.test(key)) kind = 'carl';
    else if (/javelin|fgm|stinger|igla|kornet|milan|nlaw|9k38|9m133/.test(key)) kind = 'launcher_clu';
    else if (/m202/.test(key)) kind = 'm202';
    else kind = 'launcher_tube';
  } else if (cls === '手枪') {
    if (/glock|格洛克|g18/.test(key)) kind = 'pistol_glock';
    else if (/deagle|desert eagle|沙漠之鹰/.test(key)) kind = 'pistol_deagle';
    else if (/revolver|python|左轮/.test(key)) kind = 'pistol_revolver';
    else if (/m1911|1911|colt/.test(key)) kind = 'pistol_1911';
    else kind = 'pistol_generic';
  } else if (cls === '狙击枪') {
    if (/barrett|m82|m107|ntw/.test(key)) kind = 'sniper_heavy';
    else if (/mosin|kar98|莫辛|98k/.test(key)) kind = 'sniper_classic';
    else kind = 'sniper_bolt';
  } else if (cls === '射手步枪') {
    if (/svd|dragunov/.test(key)) kind = 'dmr_svd';
    else if (/vss|vintorez/.test(key)) kind = 'dmr_vss';
    else if (/sks|m1a|m14|qbu|88式/.test(key) && !/mk14/.test(key)) kind = 'dmr_classic';
    else kind = 'dmr_modern';
  } else if (cls === '轻机枪') {
    if (/m249|mk48|minimi/.test(key)) kind = 'lmg_m249';
    else if (/m60/.test(key)) kind = 'lmg_m60';
    else if (/mg42/.test(key)) kind = 'lmg_mg42';
    else if (/pkm|rpk|dp-?28|negev|qjy|bren|lsat|stoner|ultimax|hbar/.test(key)) kind = 'lmg_ak';
    else kind = 'lmg_generic';
  } else if (cls === '霰弹枪') {
    if (/double|双管/.test(key)) kind = 'shotgun_double';
    else if (/judge|判官/.test(key)) kind = 'shotgun_judge';
    else if (/m870|m590|spas|ksg|ks-?23/.test(key)) kind = 'shotgun_pump';
    else kind = 'shotgun_semi';
  } else if (cls === '冲锋枪') {
    if (/mp5/.test(key)) kind = 'smg_mp5';
    else if (/uzi/.test(key)) kind = 'smg_uzi';
    else if (/p90/.test(key)) kind = 'smg_p90';
    else if (/vector|kriss/.test(key)) kind = 'smg_vector';
    else if (/mp7|mp9/.test(key)) kind = 'smg_mp7';
    else if (/tommy|thompson/.test(key)) kind = 'smg_tommy';
    else if (/bizon|pp-19/.test(key)) kind = 'smg_bizon';
    else if (/mac-?10|mac10/.test(key)) kind = 'smg_mac10';
    else if (/ump/.test(key)) kind = 'smg_ump';
    else kind = 'smg_generic';
  } else if (cls === '突击步枪') {
    if (/scar/.test(key)) kind = 'ar_scar';
    else if (/ak-?47|ak47|akm|ak-?12|ak12|galil|an-?94|aek|beryl|\bak\b/.test(key)) kind = 'ar_ak';
    else if (/aug|famas|tar-?21|tavor|f2000|vhs|mdr|l85|qbz|groza|asval/.test(key)) kind = 'ar_bullpup';
    else kind = 'ar_m4';
  }
  return { kind, label: label || w.name || w.id, family: cls };
}
G.gunRealSpec = gunRealSpec;

function buildRealGunModel(g, w, add, mats, spec) {
  const bodyM = mats.bodyM, secM = mats.secM, metal = mats.metal, accM = mats.accM;
  const B = (m, ww, hh, dd, x, y, z, rx, ry, rz) => add(g, m, ww, hh, dd, x, y, z, rx, ry, rz);
  const mag = new THREE.Group(); g.add(mag);
  const M = (m, ww, hh, dd, x, y, z, rx, ry, rz) => add(mag, m, ww, hh, dd, x, y, z, rx, ry, rz);
  const rail = (y, zA, zB, step, mat) => { const n = Math.max(2, Math.round(Math.abs(zB - zA) / (step || 0.045))); for (let i = 0; i <= n; i++) B(mat || metal, 0.038, 0.008, 0.022, 0, y, zA + (zB - zA) * i / n); };
  const vents = (x, y, zStart, n, gap, mat) => { for (let i = 0; i < n; i++) B(mat || accM, x, 0.012, 0.022, 0, y, zStart - i * gap); };
  const eye = (z, y) => { for (const sx of [-1, 1]) B(accM, 0.012, 0.036, 0.016, sx * 0.014, y, z); };
  const kind = spec.kind;
  let len = 0.72, thick = 0.095, wide = 0.064, muzzleY = 0.02, muzzleZ = -0.64;

  if (kind === 'ar_m4') {
    len = 0.74; thick = 0.095; wide = 0.064; muzzleY = 0.02; muzzleZ = -0.67;
    // AR-15 / M4 上下分体机匣 + 拉机柄 + 辅助推机柄 + 抛壳窗
    B(bodyM, 0.066, 0.074, 0.30, 0, 0.026, -0.04);
    B(secM, 0.060, 0.055, 0.24, 0, -0.034, -0.025);
    B(metal, 0.014, 0.016, 0.09, 0.028, 0.045, -0.055, 0, 0, 0.2);
    B(metal, 0.05, 0.032, 0.09, -0.004, -0.03, -0.02);
    B(metal, 0.052, 0.012, 0.11, 0, -0.078, -0.045);
    B(metal, 0.014, 0.034, 0.014, 0, -0.058, -0.072, 0.2);
    B(secM, 0.04, 0.115, 0.058, 0, -0.108, 0.04, -0.30);
    B(secM, 0.046, 0.035, 0.07, 0, -0.086, 0.028, -0.30);
    // 四面皮卡汀尼护木 + 散热孔
    B(secM, 0.060, 0.072, 0.28, 0, 0.018, -0.33);
    B(metal, 0.064, 0.018, 0.22, 0, -0.022, -0.33);
    rail(0.062, -0.21, -0.45, 0.04);
    for (const dz of [-0.25, -0.31, -0.37, -0.43]) B(accM, 0.064, 0.016, 0.028, 0, 0.02, dz);
    for (const sx of [-1, 1]) for (const dz of [-0.26, -0.34, -0.42]) B(metal, 0.008, 0.016, 0.03, sx * 0.033, 0.0, dz);
    // 枪管 / 导气箍 / A2 前准星 / 鸟笼消焰器
    B(metal, 0.025, 0.025, 0.25, 0, 0.02, -0.54);
    B(metal, 0.026, 0.052, 0.03, 0, 0.055, -0.50);
    B(metal, 0.018, 0.072, 0.022, 0, 0.076, -0.585);
    B(metal, 0.042, 0.042, 0.075, 0, 0.02, -0.665);
    for (let i = 0; i < 3; i++) B(accM, 0.046, 0.012, 0.012, 0, 0.02, -0.64 - i * 0.022);
    // 缓冲管 + 伸缩枪托 + 托底板 + 贴腮板
    B(metal, 0.034, 0.034, 0.22, 0, 0.026, 0.24);
    B(secM, 0.056, 0.09, 0.16, 0, 0.004, 0.355);
    B(bodyM, 0.06, 0.108, 0.024, 0, 0.002, 0.445);
    B(secM, 0.048, 0.032, 0.10, 0, 0.058, 0.36);
    B(accM, 0.02, 0.05, 0.03, 0, 0.006, 0.28);
    // STANAG 30 发弹匣（双段微弯）
    M(metal, 0.042, 0.12, 0.072, 0, -0.065, -0.085, 0.08, 0, 0);
    M(metal, 0.04, 0.10, 0.068, 0, -0.165, -0.10, 0.18, 0, 0);
    M(accM, 0.046, 0.016, 0.076, 0, -0.225, -0.108, 0.18, 0, 0);
    M(metal, 0.044, 0.018, 0.078, 0, 0.004, -0.078, 0.08, 0, 0);
    // 弹匣井 / 空仓挂机 / 散热护片
    B(metal, 0.07, 0.022, 0.09, 0, -0.06, -0.085);
  } else if (kind === 'ar_ak') {
    len = 0.74; thick = 0.1; wide = 0.066; muzzleY = 0.016; muzzleZ = -0.72;
    // AK 冲压机匣 + 机匣盖 + 抛壳窗 / 快慢机
    B(bodyM, 0.068, 0.086, 0.36, 0, 0.002, -0.02);
    B(metal, 0.062, 0.036, 0.27, 0, 0.064, -0.035, 0.04);
    B(accM, 0.012, 0.05, 0.10, 0.038, 0.012, -0.06);
    B(metal, 0.008, 0.09, 0.025, 0.04, 0.015, 0.08);
    B(metal, 0.052, 0.014, 0.12, 0, -0.075, -0.04);
    B(metal, 0.014, 0.04, 0.014, 0, -0.055, -0.07, 0.2);
    B(bodyM, 0.042, 0.12, 0.06, 0, -0.105, 0.075, -0.32);
    // 木托 + 木护木 + 导气管 + 枪管 + 准星 / 斜切制退器
    B(secM, 0.058, 0.095, 0.28, 0, -0.005, 0.31, 0.03);
    B(metal, 0.06, 0.108, 0.026, 0, -0.008, 0.455);
    B(secM, 0.064, 0.07, 0.23, 0, 0.012, -0.31);
    B(secM, 0.058, 0.03, 0.16, 0, 0.064, -0.30);
    B(metal, 0.03, 0.03, 0.20, 0, 0.052, -0.36);
    B(metal, 0.026, 0.026, 0.28, 0, 0.016, -0.57);
    B(metal, 0.036, 0.036, 0.05, 0, 0.016, -0.70, 0, 0, 0);
    B(accM, 0.044, 0.044, 0.04, 0, 0.016, -0.735, 0.18);
    B(metal, 0.016, 0.07, 0.02, 0, 0.07, -0.62);
    for (const sx of [-1, 1]) B(metal, 0.01, 0.045, 0.016, sx * 0.018, 0.088, -0.62);
    B(metal, 0.045, 0.02, 0.12, 0, 0.062, -0.12);
    B(metal, 0.012, 0.012, 0.30, 0, 0.045, -0.44);
    // 7.62 弧形弹匣（三段香蕉弯）
    M(metal, 0.04, 0.11, 0.075, 0, -0.055, -0.075, 0.08, 0, 0);
    M(metal, 0.038, 0.10, 0.072, 0, -0.145, -0.105, 0.26, 0, 0);
    M(metal, 0.036, 0.085, 0.070, 0, -0.225, -0.16, 0.45, 0, 0);
    M(accM, 0.04, 0.018, 0.074, 0, -0.265, -0.195, 0.45, 0, 0);
    for (let i = 0; i < 3; i++) M(accM, 0.044, 0.012, 0.02, 0, -0.06 - i * 0.07, -0.078 - i * 0.035);
  } else if (kind === 'ar_scar') {
    len = 0.76; thick = 0.105; wide = 0.07; muzzleY = 0.02; muzzleZ = -0.69;
    // SCAR 一体化上机匣 + 折叠枪托 + U 形弹匣 + 侧导轨
    B(bodyM, 0.07, 0.09, 0.44, 0, 0.022, -0.09);
    B(secM, 0.062, 0.06, 0.20, 0, -0.04, -0.01);
    B(secM, 0.06, 0.06, 0.24, 0, 0.01, -0.38);
    B(metal, 0.064, 0.028, 0.22, 0, -0.03, -0.38);
    rail(0.074, -0.12, -0.46, 0.042);
    for (const sx of [-1, 1]) for (const dz of [-0.26, -0.36, -0.46]) B(accM, 0.01, 0.022, 0.035, sx * 0.034, 0.012, dz);
    B(metal, 0.026, 0.026, 0.24, 0, 0.02, -0.57);
    B(metal, 0.028, 0.05, 0.035, 0, 0.055, -0.53);
    B(metal, 0.044, 0.044, 0.075, 0, 0.02, -0.69);
    for (let i = 0; i < 2; i++) B(accM, 0.048, 0.012, 0.014, 0, 0.02, -0.665 - i * 0.025);
    // 折叠托
    B(metal, 0.04, 0.06, 0.10, 0, 0.026, 0.23);
    B(secM, 0.058, 0.095, 0.18, 0, 0.01, 0.345);
    B(bodyM, 0.064, 0.112, 0.028, 0, 0.006, 0.445);
    B(secM, 0.05, 0.03, 0.11, 0, 0.066, 0.35);
    B(accM, 0.022, 0.055, 0.035, 0, 0.004, 0.295);
    B(secM, 0.042, 0.118, 0.06, 0, -0.11, 0.06, -0.30);
    B(metal, 0.052, 0.014, 0.11, 0, -0.078, -0.03);
    // SCAR 靴形弹匣
    M(metal, 0.046, 0.13, 0.075, 0, -0.075, -0.13, 0.06);
    M(metal, 0.043, 0.10, 0.072, 0, -0.175, -0.15, 0.15);
    M(accM, 0.048, 0.024, 0.082, 0, -0.23, -0.175, 0.18);
    B(metal, 0.05, 0.03, 0.05, 0.038, 0.035, -0.04);
  } else if (kind === 'ar_bullpup') {
    len = 0.64; thick = 0.1; wide = 0.068; muzzleY = 0.02; muzzleZ = -0.53;
    // 无托布局：机匣/托腮一体后壳 + 后置弹匣 + 前置握把与扳机
    B(bodyM, 0.072, 0.115, 0.42, 0, 0.005, 0.04);
    B(secM, 0.065, 0.06, 0.28, 0, 0.075, 0.04);
    B(secM, 0.058, 0.075, 0.18, 0, -0.01, -0.30);
    B(metal, 0.062, 0.02, 0.16, 0, -0.045, -0.30);
    rail(0.086, -0.12, -0.29, 0.042);
    B(metal, 0.026, 0.026, 0.26, 0, 0.022, -0.46);
    B(metal, 0.04, 0.04, 0.07, 0, 0.022, -0.58);
    for (let i = 0; i < 2; i++) B(accM, 0.044, 0.012, 0.014, 0, 0.022, -0.555 - i * 0.024);
    B(secM, 0.042, 0.11, 0.06, 0, -0.09, -0.13, 0.28);
    B(metal, 0.05, 0.014, 0.13, 0, -0.068, -0.12);
    B(metal, 0.014, 0.036, 0.014, 0, -0.05, -0.155, 0.25);
    // 无托弹匣位于握把后方
    M(metal, 0.044, 0.13, 0.072, 0, -0.095, 0.12, -0.10);
    M(metal, 0.042, 0.09, 0.068, 0, -0.195, 0.135, 0.06);
    M(accM, 0.047, 0.022, 0.078, 0, -0.245, 0.14);
    // 托底板 / 抛壳口 / 提把 / 前握把
    B(bodyM, 0.072, 0.12, 0.025, 0, 0.01, 0.26);
    B(metal, 0.05, 0.045, 0.10, -0.038, 0.035, 0.02);
    B(metal, 0.03, 0.05, 0.10, 0, 0.15, -0.12);
    B(accM, 0.045, 0.03, 0.08, 0, 0.12, -0.27);
    B(secM, 0.034, 0.075, 0.04, 0, -0.085, -0.30, 0.15);
    // AUG/FAMAS/QBZ 特征：贴腮 / 两脚架 / 散热孔
    B(secM, 0.05, 0.035, 0.16, 0, 0.105, 0.05);
    for (let i = 0; i < 3; i++) B(accM, 0.065, 0.016, 0.024, 0, 0.02, -0.24 - i * 0.04);
  } else if (kind === 'smg_mp5') {
    len = 0.5; thick = 0.09; wide = 0.062; muzzleY = 0.018; muzzleZ = -0.42;
    B(bodyM, 0.06, 0.082, 0.27, 0, 0.004, -0.02);
    B(metal, 0.052, 0.048, 0.14, 0, 0.012, -0.23);
    B(metal, 0.03, 0.03, 0.14, 0, 0.018, -0.36);
    B(metal, 0.022, 0.022, 0.10, 0, 0.018, -0.45);
    B(accM, 0.036, 0.034, 0.03, 0, 0.018, -0.415);
    rail(0.05, -0.02, -0.25, 0.04);
    // 环形护木 + 前握把
    B(secM, 0.066, 0.068, 0.035, 0, 0.006, -0.29);
    B(secM, 0.045, 0.085, 0.045, 0, -0.065, -0.25, 0.12);
    // 固定枪托 + 托底板 + 贴腮
    B(secM, 0.052, 0.085, 0.22, 0, -0.002, 0.29);
    B(bodyM, 0.058, 0.105, 0.025, 0, -0.006, 0.415);
    B(metal, 0.04, 0.03, 0.12, 0, 0.046, 0.27);
    // MP5 弧形弹匣
    M(metal, 0.04, 0.14, 0.06, 0, -0.075, -0.03, 0.05);
    M(metal, 0.038, 0.09, 0.058, 0, -0.185, -0.045, 0.22);
    M(accM, 0.043, 0.018, 0.064, 0, -0.24, -0.065, 0.24);
    B(secM, 0.04, 0.118, 0.055, 0, -0.095, 0.07, -0.33);
    B(metal, 0.05, 0.014, 0.10, 0, -0.068, -0.01);
    B(metal, 0.014, 0.036, 0.014, 0, -0.05, -0.03, 0.2);
    // 前照门环（方块环）
    for (const sx of [-1, 1]) B(metal, 0.008, 0.05, 0.016, sx * 0.024, 0.075, -0.34);
    B(metal, 0.06, 0.012, 0.018, 0, 0.105, -0.34);
    // 弹匣井加强
    B(metal, 0.068, 0.02, 0.085, 0, -0.045, -0.03);
  } else if (kind === 'smg_uzi') {
    len = 0.44; thick = 0.1; wide = 0.07; muzzleY = 0.02; muzzleZ = -0.34;
    // Uzi 方盒机匣 + 握把内置弹匣 + 短枪管 + 折叠钢丝托
    B(bodyM, 0.068, 0.095, 0.25, 0, 0.012, -0.02);
    B(secM, 0.056, 0.055, 0.10, 0, -0.03, -0.02);
    B(metal, 0.03, 0.03, 0.12, 0, 0.022, -0.22);
    B(metal, 0.044, 0.044, 0.04, 0, 0.022, -0.32);
    B(accM, 0.05, 0.05, 0.016, 0, 0.022, -0.285);
    B(metal, 0.018, 0.028, 0.06, 0.035, 0.058, -0.02);   // 顶部拉机柄
    B(metal, 0.04, 0.02, 0.11, 0, 0.062, -0.03);
    B(metal, 0.052, 0.014, 0.10, 0, -0.072, -0.03);
    B(metal, 0.014, 0.036, 0.014, 0, -0.052, -0.065, 0.2);
    // 握把内置弹匣
    B(secM, 0.046, 0.16, 0.062, 0, -0.10, 0.035, -0.10);
    M(metal, 0.036, 0.15, 0.05, 0, -0.14, 0.035, -0.10);
    M(accM, 0.042, 0.02, 0.058, 0, -0.215, 0.043, -0.10);
    B(accM, 0.045, 0.02, 0.055, 0, -0.02, 0.035);
    // 折叠钢丝枪托（两根金属杆 + 托板）
    for (const sx of [-1, 1]) B(metal, 0.015, 0.015, 0.24, sx * 0.028, 0.03, 0.24);
    B(bodyM, 0.06, 0.10, 0.026, 0, 0.025, 0.37);
    B(secM, 0.04, 0.07, 0.10, 0, -0.08, 0.035, -0.10);
    // 散热槽
    for (let i = 0; i < 3; i++) B(accM, 0.072, 0.014, 0.02, 0, 0.04, -0.09 - i * 0.035);
  } else if (kind === 'smg_p90') {
    len = 0.46; thick = 0.105; wide = 0.076; muzzleY = 0.02; muzzleZ = -0.34;
    // P90 无托拇指孔枪身 + 顶部弹匣 + 下抛壳
    B(bodyM, 0.075, 0.11, 0.38, 0, 0.0, 0.0);
    B(secM, 0.07, 0.095, 0.13, 0, -0.035, -0.09);
    B(secM, 0.072, 0.075, 0.10, 0, 0.02, 0.13);
    // 侧握把与扳机护圈（形成拇指孔）
    for (const sx of [-1, 1]) {
      B(secM, 0.018, 0.10, 0.075, sx * 0.045, -0.025, -0.01);
      B(metal, 0.016, 0.016, 0.12, sx * 0.045, 0.08, -0.14);
    }
    B(metal, 0.06, 0.014, 0.06, 0, -0.078, -0.07);
    B(metal, 0.012, 0.032, 0.012, 0, -0.055, -0.11, 0.2);
    B(secM, 0.035, 0.09, 0.06, 0, -0.09, 0.095, -0.12);
    // 顶部 50 发弹匣
    M(metal, 0.055, 0.035, 0.23, 0, 0.09, -0.05);
    M(accM, 0.058, 0.018, 0.06, 0, 0.088, 0.065);
    M(metal, 0.045, 0.03, 0.04, 0, 0.088, -0.175);
    // 短枪管 + 消焰器
    B(metal, 0.028, 0.028, 0.10, 0, 0.02, -0.25);
    B(metal, 0.042, 0.042, 0.055, 0, 0.02, -0.315);
    B(accM, 0.048, 0.016, 0.02, 0, 0.02, -0.285);
    // 顶导轨 / 瞄具 / 托底
    rail(0.112, -0.12, 0.03, 0.04);
    B(metal, 0.03, 0.04, 0.03, 0, 0.14, -0.15);
    B(bodyM, 0.078, 0.115, 0.024, 0, 0.0, 0.19);
    // 侧面弹匣窗
    B(accM, 0.06, 0.012, 0.15, 0, 0.072, -0.04);
  } else if (kind === 'smg_vector') {
    len = 0.5; thick = 0.1; wide = 0.068; muzzleY = 0.02; muzzleZ = -0.42;
    B(bodyM, 0.07, 0.105, 0.28, 0, 0.01, -0.03);
    B(secM, 0.06, 0.07, 0.18, 0, 0.005, -0.24);
    B(metal, 0.062, 0.02, 0.16, 0, -0.045, -0.24);
    rail(0.07, -0.06, -0.32, 0.04);
    B(metal, 0.026, 0.026, 0.20, 0, 0.02, -0.44);
    B(metal, 0.044, 0.044, 0.075, 0, 0.02, -0.53);
    B(accM, 0.05, 0.014, 0.02, 0, 0.02, -0.495);
    B(secM, 0.042, 0.125, 0.058, 0, -0.105, 0.06, -0.28);
    B(metal, 0.052, 0.014, 0.12, 0, -0.052, -0.04);
    // 前部斜置弹匣（Vector 特征）
    M(metal, 0.046, 0.16, 0.07, 0, -0.10, -0.17, -0.25);
    M(accM, 0.05, 0.022, 0.076, 0, -0.18, -0.195, -0.25);
    // 折叠/伸缩托
    B(secM, 0.05, 0.09, 0.18, 0, 0.01, 0.28);
    B(bodyM, 0.058, 0.11, 0.026, 0, 0.004, 0.385);
    B(metal, 0.035, 0.035, 0.12, 0, 0.04, 0.20);
    // 顶部导轨与散热口
    for (let i = 0; i < 4; i++) B(accM, 0.066, 0.014, 0.03, 0, 0.035, -0.18 - i * 0.04);
  } else if (kind === 'smg_mp7') {
    len = 0.44; thick = 0.09; wide = 0.062; muzzleY = 0.02; muzzleZ = -0.36;
    B(bodyM, 0.062, 0.09, 0.24, 0, 0.008, -0.03);
    B(secM, 0.055, 0.05, 0.12, 0, -0.03, -0.09);
    rail(0.058, -0.02, -0.24, 0.04);
    B(metal, 0.028, 0.028, 0.14, 0, 0.022, -0.27);
    B(metal, 0.04, 0.04, 0.06, 0, 0.022, -0.36);
    B(accM, 0.044, 0.012, 0.016, 0, 0.022, -0.33);
    B(secM, 0.04, 0.115, 0.055, 0, -0.085, 0.0, -0.22);
    B(metal, 0.05, 0.014, 0.10, 0, -0.05, -0.02);
    M(metal, 0.038, 0.15, 0.056, 0, -0.09, 0.0, -0.22);
    M(accM, 0.043, 0.02, 0.062, 0, -0.165, 0.018, -0.22);
    // 前握把 + 伸缩托
    B(secM, 0.036, 0.085, 0.04, 0, -0.075, -0.20, 0.1);
    B(metal, 0.03, 0.03, 0.12, 0, 0.03, 0.18);
    B(secM, 0.052, 0.085, 0.12, 0, 0.025, 0.28);
    B(bodyM, 0.058, 0.105, 0.025, 0, 0.02, 0.35);
    for (let i = 0; i < 3; i++) B(accM, 0.066, 0.014, 0.02, 0, 0.04, -0.09 - i * 0.035);
  } else if (kind === 'smg_tommy') {
    len = 0.62; thick = 0.105; wide = 0.07; muzzleY = 0.03; muzzleZ = -0.48;
    // 汤姆逊：木质枪托 + 前握把 + 弹鼓
    B(bodyM, 0.064, 0.085, 0.26, 0, 0.02, -0.03);
    B(metal, 0.05, 0.05, 0.25, 0, 0.045, -0.28);
    for (let i = 0; i < 5; i++) B(accM, 0.054, 0.01, 0.02, 0, 0.073, -0.12 - i * 0.04);
    B(metal, 0.022, 0.022, 0.15, 0, 0.04, -0.47);
    B(metal, 0.036, 0.036, 0.05, 0, 0.04, -0.55);
    B(secM, 0.058, 0.095, 0.26, 0, 0.0, 0.30);
    B(bodyM, 0.062, 0.11, 0.028, 0, -0.005, 0.44);
    B(secM, 0.04, 0.115, 0.055, 0, -0.095, 0.05, -0.3);
    B(secM, 0.04, 0.095, 0.05, 0, -0.10, -0.23, 0.08);   // 前握把
    B(metal, 0.052, 0.014, 0.11, 0, -0.052, -0.05);
    // 弹鼓（圆柱形用方块拼叠）
    M(metal, 0.09, 0.12, 0.08, 0, -0.10, -0.07);
    for (const sx of [-1, 1]) { M(accM, 0.014, 0.13, 0.07, sx * 0.047, -0.10, -0.07); M(accM, 0.08, 0.014, 0.07, 0, -0.10 + sx * 0.055, -0.07); }
    B(metal, 0.04, 0.035, 0.03, 0, 0.078, -0.42);
  } else if (kind === 'smg_bizon') {
    len = 0.5; thick = 0.095; wide = 0.064; muzzleY = 0.02; muzzleZ = -0.38;
    B(bodyM, 0.062, 0.088, 0.26, 0, 0.008, -0.03);
    B(secM, 0.058, 0.058, 0.14, 0, 0.0, -0.23);
    B(metal, 0.026, 0.026, 0.12, 0, 0.02, -0.37);
    B(metal, 0.04, 0.04, 0.05, 0, 0.02, -0.43);
    rail(0.055, -0.05, -0.26, 0.04);
    B(secM, 0.04, 0.11, 0.055, 0, -0.09, 0.04, -0.3);
    B(metal, 0.05, 0.014, 0.10, 0, -0.052, -0.02);
    // 圆柱螺旋弹筒（盒拼）
    M(metal, 0.085, 0.085, 0.26, 0, -0.10, -0.20);
    M(accM, 0.09, 0.018, 0.24, 0, -0.10, -0.20);
    M(accM, 0.075, 0.075, 0.02, 0, -0.10, -0.335);
    for (let i = 0; i < 3; i++) M(metal, 0.07, 0.012, 0.016, 0, -0.10, -0.13 - i * 0.06);
    B(secM, 0.052, 0.085, 0.18, 0, 0.01, 0.28);
    B(bodyM, 0.058, 0.11, 0.026, 0, 0.004, 0.385);
  } else if (kind === 'smg_mac10') {
    len = 0.4; thick = 0.105; wide = 0.07; muzzleY = 0.02; muzzleZ = -0.32;
    B(bodyM, 0.066, 0.098, 0.24, 0, 0.01, -0.02);
    B(metal, 0.03, 0.03, 0.10, 0, 0.02, -0.19);
    B(metal, 0.042, 0.042, 0.04, 0, 0.02, -0.27);
    B(accM, 0.046, 0.012, 0.018, 0, 0.02, -0.245);
    B(secM, 0.04, 0.125, 0.055, 0, -0.10, 0.04, -0.05);
    M(metal, 0.036, 0.18, 0.05, 0, -0.15, 0.045, -0.05);
    M(accM, 0.042, 0.02, 0.056, 0, -0.245, 0.05, -0.05);
    B(metal, 0.05, 0.014, 0.10, 0, -0.055, -0.02);
    B(metal, 0.014, 0.036, 0.014, 0, -0.04, -0.055, 0.2);
    // 折叠钢丝托
    for (const sx of [-1, 1]) B(metal, 0.014, 0.014, 0.20, sx * 0.025, 0.03, 0.20);
    B(bodyM, 0.055, 0.10, 0.024, 0, 0.02, 0.31);
    B(accM, 0.02, 0.03, 0.08, 0, 0.065, -0.02);
  } else if (kind === 'smg_ump') {
    len = 0.54; thick = 0.095; wide = 0.064; muzzleY = 0.02; muzzleZ = -0.43;
    B(bodyM, 0.062, 0.095, 0.28, 0, 0.01, -0.03);
    B(secM, 0.058, 0.06, 0.16, 0, 0.0, -0.24);
    B(metal, 0.062, 0.018, 0.15, 0, -0.038, -0.24);
    rail(0.06, -0.06, -0.32, 0.04);
    B(metal, 0.026, 0.026, 0.18, 0, 0.02, -0.40);
    B(metal, 0.042, 0.042, 0.06, 0, 0.02, -0.47);
    B(secM, 0.042, 0.115, 0.058, 0, -0.095, 0.06, -0.28);
    B(metal, 0.052, 0.014, 0.11, 0, -0.05, -0.02);
    // UMP 直弹匣
    M(metal, 0.045, 0.18, 0.066, 0, -0.10, -0.075, 0.04);
    M(accM, 0.05, 0.02, 0.072, 0, -0.195, -0.082, 0.04);
    // 折叠托
    B(metal, 0.035, 0.035, 0.14, 0, 0.03, 0.20);
    B(secM, 0.056, 0.09, 0.16, 0, 0.012, 0.31);
    B(bodyM, 0.06, 0.105, 0.026, 0, 0.008, 0.40);
  } else if (kind === 'smg_generic') {
    len = 0.48; thick = 0.09; wide = 0.062; muzzleY = 0.018; muzzleZ = -0.36;
    B(bodyM, 0.062, 0.084, 0.27, 0, 0.004, -0.02);
    B(secM, 0.058, 0.05, 0.14, 0, -0.04, -0.03);
    B(metal, 0.03, 0.03, 0.12, 0, 0.02, -0.24);
    B(metal, 0.04, 0.04, 0.06, 0, 0.02, -0.34);
    B(accM, 0.046, 0.044, 0.016, 0, 0.02, -0.30);
    rail(0.05, 0.02, -0.24, 0.04);
    B(secM, 0.04, 0.115, 0.055, 0, -0.095, 0.06, -0.3);
    B(metal, 0.05, 0.014, 0.10, 0, -0.055, -0.02);
    M(metal, 0.04, 0.16, 0.06, 0, -0.085, -0.03, 0.06);
    M(accM, 0.044, 0.018, 0.066, 0, -0.175, -0.04, 0.08);
    // 折叠/伸缩托
    for (const sx of [-1, 1]) B(metal, 0.015, 0.015, 0.18, sx * 0.025, 0.03, 0.21);
    B(bodyM, 0.055, 0.095, 0.026, 0, 0.02, 0.32);
    B(secM, 0.04, 0.075, 0.10, 0, 0.025, 0.24);
    B(metal, 0.02, 0.022, 0.05, 0, 0.056, -0.30);
  } else if (kind === 'shotgun_pump') {
    len = 0.66; thick = 0.105; wide = 0.072; muzzleY = 0.026; muzzleZ = -0.62;
    B(bodyM, 0.07, 0.088, 0.24, 0, 0.006, 0.0);
    B(metal, 0.036, 0.036, 0.45, 0, 0.028, -0.36);
    B(metal, 0.03, 0.03, 0.36, 0, -0.02, -0.33);
    B(metal, 0.044, 0.044, 0.05, 0, 0.028, -0.60);
    B(accM, 0.05, 0.056, 0.022, 0, 0.004, -0.53);
    B(metal, 0.016, 0.016, 0.36, 0, 0.052, -0.34);
    for (const dz of [-0.25, -0.35, -0.46]) B(accM, 0.018, 0.018, 0.028, 0, 0.052, dz);
    // 泵动护木（mag 组随换弹后拉）
    M(secM, 0.068, 0.062, 0.16, 0, -0.03, -0.27);
    for (const dz of [-0.22, -0.27, -0.32]) M(accM, 0.072, 0.018, 0.022, 0, -0.03, dz);
    M(metal, 0.07, 0.06, 0.022, 0, -0.03, -0.19);
    // 枪托 / 托底 / 握把
    B(secM, 0.06, 0.095, 0.24, 0, -0.006, 0.27);
    B(bodyM, 0.064, 0.112, 0.03, 0, -0.014, 0.405);
    B(secM, 0.052, 0.03, 0.10, 0, 0.052, 0.26);
    B(bodyM, 0.044, 0.12, 0.06, 0, -0.095, 0.085, -0.34);
    B(metal, 0.052, 0.012, 0.10, 0, -0.06, -0.01);
    B(metal, 0.014, 0.036, 0.014, 0, -0.04, -0.045, 0.2);
    // 侧弹壳挂架
    for (let i = 0; i < 4; i++) { B(accM, 0.018, 0.055, 0.02, -0.044, 0.006, -0.05 - i * 0.035); B(metal, 0.02, 0.016, 0.022, -0.044, -0.028, -0.05 - i * 0.035); }
  } else if (kind === 'shotgun_semi') {
    len = 0.64; thick = 0.108; wide = 0.072; muzzleY = 0.026; muzzleZ = -0.58;
    B(bodyM, 0.074, 0.105, 0.28, 0, 0.008, -0.02);
    B(secM, 0.062, 0.055, 0.20, 0, 0.065, -0.05);
    B(metal, 0.036, 0.036, 0.33, 0, 0.03, -0.40);
    B(metal, 0.046, 0.046, 0.055, 0, 0.03, -0.56);
    for (let i = 0; i < 3; i++) B(accM, 0.05, 0.014, 0.016, 0, 0.03, -0.53 - i * 0.02);
    B(metal, 0.066, 0.022, 0.24, 0, -0.025, -0.34);
    for (const dz of [-0.25, -0.32, -0.39, -0.46]) B(accM, 0.07, 0.018, 0.022, 0, 0.0, dz);
    B(secM, 0.042, 0.115, 0.058, 0, -0.09, 0.065, -0.30);
    B(metal, 0.052, 0.014, 0.11, 0, -0.058, -0.01);
    B(secM, 0.06, 0.095, 0.22, 0, -0.004, 0.25);
    B(bodyM, 0.064, 0.112, 0.028, 0, -0.01, 0.385);
    // 弹鼓 / 弹匣 + 前握把
    if (/aa12|usas|origin|striker|dao-?12/i.test((w && (w._base || w.name) || '') + '')) {
      M(metal, 0.075, 0.14, 0.09, 0, -0.11, -0.12);
      M(accM, 0.078, 0.022, 0.094, 0, -0.185, -0.12);
      M(metal, 0.07, 0.02, 0.085, 0, -0.035, -0.12);
    } else {
      M(metal, 0.042, 0.17, 0.062, 0, -0.105, -0.08, 0.06);
      M(accM, 0.046, 0.02, 0.068, 0, -0.195, -0.09, 0.06);
    }
    B(secM, 0.036, 0.085, 0.042, 0, -0.09, -0.29, 0.1);
    B(metal, 0.03, 0.028, 0.03, 0, 0.09, -0.05);
  } else if (kind === 'shotgun_double') {
    len = 0.58; thick = 0.095; wide = 0.07; muzzleY = 0.028; muzzleZ = -0.56;
    B(bodyM, 0.07, 0.08, 0.18, 0, 0.004, -0.03);
    for (const sx of [-1, 1]) { B(metal, 0.03, 0.032, 0.44, sx * 0.018, 0.03, -0.34); B(metal, 0.034, 0.034, 0.028, sx * 0.018, 0.03, -0.565); }
    B(accM, 0.075, 0.018, 0.03, 0, 0.03, -0.05);
    B(metal, 0.012, 0.022, 0.10, 0, 0.058, -0.02, 0.25);
    B(secM, 0.058, 0.095, 0.26, 0, -0.012, 0.25, 0.08);
    B(bodyM, 0.064, 0.115, 0.03, 0, -0.035, 0.39);
    B(accM, 0.05, 0.03, 0.08, 0, 0.045, 0.22);
    B(metal, 0.052, 0.014, 0.10, 0, -0.062, -0.01);
    B(secM, 0.04, 0.06, 0.10, 0, -0.055, -0.13, 0.15);
    B(metal, 0.012, 0.03, 0.012, 0, -0.04, -0.075, 0.2);
    M(metal, 0.05, 0.02, 0.03, 0, 0, 0);
    // 双管箍 + 散热片
    B(accM, 0.08, 0.022, 0.025, 0, 0.03, -0.32);
    B(accM, 0.08, 0.022, 0.025, 0, 0.03, -0.47);
  } else if (kind === 'shotgun_judge') {
    len = 0.32; thick = 0.095; wide = 0.06; muzzleY = 0.028; muzzleZ = -0.28;
    B(bodyM, 0.06, 0.075, 0.17, 0, 0.018, -0.01);
    B(metal, 0.035, 0.035, 0.24, 0, 0.03, -0.18);
    B(metal, 0.045, 0.045, 0.055, 0, 0.03, -0.30);
    // 大型转轮
    M(metal, 0.075, 0.085, 0.13, 0, -0.01, -0.03);
    M(accM, 0.08, 0.016, 0.115, 0, 0.03, -0.03);
    M(accM, 0.08, 0.016, 0.115, 0, -0.05, -0.03);
    B(accM, 0.04, 0.022, 0.022, 0, 0.072, -0.04);
    B(secM, 0.048, 0.11, 0.06, 0, -0.10, 0.04, -0.16);
    B(accM, 0.052, 0.02, 0.066, 0, -0.155, 0.05, -0.16);
    B(metal, 0.042, 0.012, 0.09, 0, -0.052, -0.04);
    B(metal, 0.012, 0.032, 0.012, 0, -0.035, -0.075, 0.2);
    B(metal, 0.04, 0.03, 0.02, 0, 0.055, 0.06, -0.4);
  } else if (kind === 'sniper_bolt' || kind === 'sniper_classic') {
    const classic = kind === 'sniper_classic';
    len = classic ? 0.92 : 0.88; thick = 0.09; wide = 0.064; muzzleY = 0.018; muzzleZ = classic ? -0.96 : -0.92;
    B(bodyM, 0.06, 0.085, 0.28, 0, 0.008, -0.02);
    B(metal, 0.036, 0.036, 0.22, 0, 0.016, -0.25);
    B(metal, 0.024, 0.024, 0.60, 0, 0.018, -0.58);
    B(metal, 0.045, 0.045, 0.085, 0, 0.018, -0.86);
    for (let i = 0; i < 3; i++) B(accM, 0.05, 0.016, 0.016, 0, 0.018, -0.83 - i * 0.028);
    if (classic) {
      // 莫辛/98k 木托通长 + 木护木 + 弧形拉机柄 + 机械照门
      B(secM, 0.066, 0.10, 0.50, 0, 0.005, 0.25, 0.03);
      B(secM, 0.062, 0.06, 0.42, 0, 0.012, -0.45);
      B(secM, 0.066, 0.115, 0.03, 0, -0.015, 0.51);
      B(metal, 0.014, 0.014, 0.12, 0.045, 0.032, 0.04);
      B(metal, 0.03, 0.03, 0.03, 0.09, 0.02, 0.04);
      B(metal, 0.02, 0.05, 0.02, 0, 0.07, -0.75);
      B(metal, 0.05, 0.02, 0.04, 0, 0.068, 0.02);
      B(metal, 0.03, 0.012, 0.18, 0, 0.055, -0.04);
    } else {
      // 现代栓动：战术枪托 + 可调贴腮 + 托底缓冲垫 + 两脚架 + 盒式弹匣
      B(secM, 0.06, 0.095, 0.26, 0, -0.005, 0.27);
      B(secM, 0.055, 0.06, 0.16, 0, 0.053, 0.27);
      B(accM, 0.058, 0.03, 0.10, 0, 0.088, 0.30);
      B(bodyM, 0.062, 0.115, 0.03, 0, 0.002, 0.41);
      B(accM, 0.05, 0.06, 0.035, 0, -0.015, 0.43);
      B(metal, 0.018, 0.018, 0.12, 0.05, 0.032, 0.045);
      B(accM, 0.032, 0.032, 0.032, 0.10, 0.028, 0.045);
      B(secM, 0.042, 0.115, 0.058, 0, -0.09, 0.075, -0.32);
      B(metal, 0.052, 0.012, 0.10, 0, -0.064, -0.015);
      B(metal, 0.014, 0.036, 0.014, 0, -0.045, -0.05, 0.2);
      B(metal, 0.03, 0.016, 0.24, 0, 0.06, -0.05);
      for (const sx of [-1, 1]) B(metal, 0.012, 0.014, 0.26, sx * 0.035, -0.035, -0.44, 0.45);
      B(metal, 0.032, 0.032, 0.05, 0, 0.018, -0.56);
      // 盒式弹匣
      M(metal, 0.04, 0.10, 0.075, 0, -0.055, -0.03, 0.08);
      M(accM, 0.044, 0.018, 0.08, 0, -0.112, -0.035, 0.08);
    }
    B(metal, 0.03, 0.03, 0.03, 0, 0.068, -0.36);
  } else if (kind === 'sniper_heavy') {
    len = 0.96; thick = 0.115; wide = 0.078; muzzleY = 0.022; muzzleZ = -1.02;
    B(bodyM, 0.078, 0.105, 0.40, 0, 0.012, -0.02);
    B(secM, 0.07, 0.06, 0.18, 0, -0.045, -0.02);
    B(metal, 0.036, 0.036, 0.52, 0, 0.022, -0.61);
    B(metal, 0.048, 0.048, 0.10, 0, 0.022, -0.90);
    for (let i = 0; i < 4; i++) B(accM, 0.06, 0.014, 0.022, 0, 0.022, -0.86 - i * 0.028);
    // 巴雷特特征：大号矩形机匣 + 提把 + 肩托 + 大型盒式弹匣 + 长导轨 + 两脚架
    B(metal, 0.032, 0.07, 0.22, 0, 0.08, -0.05);
    B(metal, 0.016, 0.045, 0.02, 0, 0.10, -0.14);
    B(secM, 0.072, 0.105, 0.28, 0, 0.0, 0.31);
    B(bodyM, 0.08, 0.125, 0.03, 0, -0.005, 0.465);
    B(accM, 0.068, 0.055, 0.08, 0, -0.035, 0.48);
    B(secM, 0.06, 0.05, 0.16, 0, 0.068, 0.28);
    B(metal, 0.052, 0.014, 0.11, 0, -0.065, -0.02);
    B(secM, 0.044, 0.118, 0.06, 0, -0.095, 0.075, -0.3);
    B(metal, 0.03, 0.016, 0.28, 0, 0.072, -0.06);
    M(metal, 0.056, 0.16, 0.10, 0, -0.085, -0.08, 0.03);
    M(accM, 0.06, 0.022, 0.105, 0, -0.17, -0.08, 0.03);
    for (const sx of [-1, 1]) B(metal, 0.014, 0.018, 0.32, sx * 0.045, -0.045, -0.52, 0.5);
    B(metal, 0.06, 0.02, 0.025, 0, -0.02, -0.68);
    B(accM, 0.05, 0.028, 0.025, 0, 0.0, -0.48);
  } else if (kind === 'dmr_modern' || kind === 'dmr_classic' || kind === 'dmr_svd' || kind === 'dmr_vss') {
    const wood = kind === 'dmr_classic' || kind === 'dmr_vss';
    const svd = kind === 'dmr_svd';
    len = kind === 'dmr_vss' ? 0.74 : 0.80; thick = 0.1; wide = 0.068; muzzleY = 0.02; muzzleZ = kind === 'dmr_vss' ? -0.52 : -0.80;
    B(bodyM, 0.064, 0.09, 0.30, 0, 0.008, -0.02);
    if (kind === 'dmr_vss') {
      // VSS 整体消音枪管 + 木托骨架
      B(metal, 0.058, 0.058, 0.36, 0, 0.02, -0.34);
      for (let i = 0; i < 4; i++) B(accM, 0.062, 0.062, 0.018, 0, 0.02, -0.22 - i * 0.065);
      B(metal, 0.03, 0.03, 0.06, 0, 0.02, -0.53);
      B(secM, 0.062, 0.095, 0.28, 0, -0.008, 0.24);
      B(secM, 0.055, 0.07, 0.22, 0, 0.02, -0.20);
      B(secM, 0.056, 0.06, 0.16, 0, 0.01, -0.36);
      B(metal, 0.02, 0.05, 0.02, 0, 0.075, -0.20);
      B(metal, 0.018, 0.018, 0.14, 0.046, 0.032, 0.05);
      B(metal, 0.032, 0.032, 0.03, 0.09, 0.025, 0.05);
      B(bodyM, 0.06, 0.11, 0.026, 0, 0.002, 0.385);
      B(metal, 0.03, 0.016, 0.18, 0, 0.06, -0.02);
      M(metal, 0.042, 0.13, 0.07, 0, -0.07, -0.06, 0.06);
      M(accM, 0.046, 0.018, 0.075, 0, -0.14, -0.07, 0.06);
      for (const dz of [-0.16, -0.26, -0.36]) B(accM, 0.05, 0.012, 0.024, 0, 0.0, dz);
    } else {
      // 长枪管 + 消焰/制退器
      B(secM, 0.06, 0.065, 0.26, 0, 0.012, -0.29);
      B(metal, 0.03, 0.03, 0.26, 0, 0.02, -0.51);
      B(metal, svd ? 0.04 : 0.042, svd ? 0.04 : 0.042, 0.08, svd ? 0.032 : 0.042, 0.02, -0.78);
      B(accM, 0.045, 0.014, 0.02, 0, 0.02, -0.74);
      for (let i = 0; i < 3; i++) B(accM, 0.062, 0.014, 0.028, 0, 0.052, -0.20 - i * 0.055);
      B(metal, 0.03, 0.016, 0.20, 0, 0.064, -0.06);
      // 枪托
      if (wood) {
        B(secM, 0.062, 0.10, 0.28, 0, -0.006, 0.28);
        B(secM, 0.055, 0.065, 0.22, 0, 0.012, -0.28);
        B(secM, 0.056, 0.065, 0.18, 0, 0.005, 0.15);
        if (kind === 'dmr_classic') { B(metal, 0.03, 0.03, 0.18, 0, 0.05, -0.15); B(metal, 0.018, 0.05, 0.02, 0, 0.09, -0.30); }
      } else {
        B(secM, 0.058, 0.09, 0.24, 0, 0.01, 0.28);
        B(bodyM, 0.062, 0.11, 0.028, 0, 0.006, 0.405);
        B(secM, 0.05, 0.035, 0.14, 0, 0.068, 0.28);
        B(accM, 0.022, 0.05, 0.03, 0, 0.012, 0.25);
        B(metal, 0.016, 0.016, 0.10, 0.05, 0.032, 0.05);
        B(accM, 0.026, 0.026, 0.026, 0.095, 0.026, 0.05);
      }
      B(metal, 0.05, 0.014, 0.11, 0, -0.06, -0.02);
      B(secM, 0.042, 0.115, 0.058, 0, -0.095, 0.075, -0.32);
      // 20 发盒式弹匣
      M(metal, 0.044, 0.14, 0.075, 0, -0.075, -0.075, 0.07);
      M(accM, 0.048, 0.018, 0.08, 0, -0.155, -0.082, 0.07);
      if (svd) {
        // SVD 标志性镂空木托 + 长消焰器
        B(secM, 0.06, 0.055, 0.14, 0, 0.04, 0.28);
        B(secM, 0.06, 0.04, 0.14, 0, -0.065, 0.28);
        B(secM, 0.055, 0.10, 0.05, 0, -0.01, 0.37);
        B(metal, 0.026, 0.026, 0.26, 0, 0.02, -0.58);
        B(metal, 0.038, 0.038, 0.12, 0, 0.02, -0.85);
        B(accM, 0.052, 0.022, 0.04, 0, 0.02, -0.80);
      }
    }
  } else if (kind === 'lmg_m249' || kind === 'lmg_m60' || kind === 'lmg_mg42' || kind === 'lmg_ak' || kind === 'lmg_generic') {
    const m60 = kind === 'lmg_m60', mg42 = kind === 'lmg_mg42', ak = kind === 'lmg_ak';
    len = 0.78; thick = 0.12; wide = 0.078; muzzleY = 0.02; muzzleZ = -0.80;
    // 通用重机匣 + 护木 + 长枪管 + 消焰器
    B(bodyM, 0.08, 0.105, 0.34, 0, 0.012, -0.02);
    B(metal, 0.07, 0.03, 0.22, 0, 0.075, -0.03);
    B(accM, 0.078, 0.016, 0.06, 0, 0.088, 0.02);
    if (mg42) {
      B(metal, 0.068, 0.068, 0.28, 0, 0.02, -0.35);
      for (let i = 0; i < 6; i++) B(accM, 0.074, 0.014, 0.022, 0, 0.02, -0.24 - i * 0.045);
      B(metal, 0.034, 0.034, 0.24, 0, 0.02, -0.58);
      B(metal, 0.046, 0.046, 0.08, 0, 0.02, -0.76);
    } else if (ak) {
      B(secM, 0.067, 0.07, 0.24, 0, 0.012, -0.32);
      B(metal, 0.034, 0.034, 0.30, 0, 0.02, -0.58);
      B(metal, 0.046, 0.046, 0.07, 0, 0.02, -0.78);
      B(metal, 0.028, 0.028, 0.12, 0, 0.075, -0.42);
    } else {
      B(metal, 0.066, 0.06, 0.26, 0, 0.018, -0.34);
      for (let i = 0; i < 4; i++) B(accM, 0.07, 0.016, 0.03, 0, 0.02, -0.24 - i * 0.055);
      B(metal, 0.034, 0.034, 0.28, 0, 0.02, -0.60);
      B(metal, 0.05, 0.05, 0.08, 0, 0.02, -0.79);
      B(accM, 0.056, 0.014, 0.02, 0, 0.02, -0.75);
    }
    // 提把 + 两脚架 + 握把
    B(metal, 0.026, 0.055, 0.16, 0, 0.115, -0.36);
    for (const sx of [-1, 1]) { B(metal, 0.016, 0.016, 0.26, sx * 0.05, -0.03, -0.48, 0.4); B(accM, 0.04, 0.028, 0.03, sx * 0.05, -0.10, -0.58); }
    B(secM, 0.045, 0.12, 0.06, 0, -0.10, 0.075, -0.28);
    B(metal, 0.055, 0.014, 0.12, 0, -0.06, -0.01);
    // 枪托
    if (m60 || mg42) {
      B(secM, 0.064, 0.10, 0.26, 0, 0.015, 0.32);
      B(bodyM, 0.068, 0.118, 0.03, 0, 0.01, 0.46);
      B(secM, 0.052, 0.035, 0.12, 0, 0.075, 0.30);
    } else {
      B(secM, 0.062, 0.095, 0.24, 0, 0.006, 0.30);
      B(bodyM, 0.066, 0.115, 0.03, 0, 0.004, 0.43);
      B(secM, 0.05, 0.035, 0.12, 0, 0.07, 0.30);
    }
    // 弹链箱 / 弹鼓（mag 组）
    if (ak && /dp-?28|pkm|rpk/i.test(((w && (w._base || w.name)) || '') + '')) {
      M(metal, 0.09, 0.10, 0.22, 0, -0.09, -0.06);
      M(accM, 0.094, 0.018, 0.23, 0, -0.14, -0.06);
      M(accM, 0.08, 0.08, 0.02, 0, -0.09, -0.18);
    } else {
      M(metal, 0.12, 0.13, 0.18, -0.06, -0.11, -0.05);
      M(accM, 0.125, 0.022, 0.185, -0.06, -0.18, -0.05);
      M(metal, 0.05, 0.025, 0.04, -0.02, -0.04, -0.05);
      for (let i = 0; i < 4; i++) M(accM, 0.03, 0.022, 0.022, 0.03, -0.04 - i * 0.032, -0.05);
    }
    B(metal, 0.03, 0.065, 0.025, 0, 0.118, -0.05);
  } else if (kind === 'pistol_glock' || kind === 'pistol_generic' || kind === 'pistol_1911' || kind === 'pistol_deagle' || kind === 'pistol_revolver') {
    len = 0.28; thick = 0.095; wide = 0.056; muzzleY = 0.032; muzzleZ = -0.20;
    if (kind === 'pistol_revolver') {
      len = 0.3; muzzleZ = -0.24;
      B(bodyM, 0.05, 0.07, 0.17, 0, 0.022, 0.0);
      B(metal, 0.04, 0.042, 0.26, 0, 0.032, -0.10);
      B(metal, 0.016, 0.022, 0.28, 0, 0.062, -0.10);
      B(metal, 0.014, 0.018, 0.055, 0, 0.036, -0.235);
      B(metal, 0.034, 0.038, 0.022, 0, 0.068, 0.055, 0.4);
      B(secM, 0.048, 0.115, 0.06, 0, -0.065, 0.06, -0.22);
      B(accM, 0.052, 0.02, 0.025, 0, -0.02, 0.10);
      B(metal, 0.044, 0.012, 0.085, 0, -0.045, -0.035);
      B(metal, 0.012, 0.032, 0.012, 0, -0.028, -0.07, 0.2);
      // 转轮（mag 组）：六弹膛
      M(metal, 0.062, 0.07, 0.085, 0, 0.006, -0.015);
      for (let i = 0; i < 3; i++) { M(accM, 0.064, 0.014, 0.07, 0, 0.006 + (i - 1) * 0.022, -0.015); M(accM, 0.064, 0.07, 0.01, 0, 0.006, -0.015 + (i - 1) * 0.03); }
    } else {
      const de = kind === 'pistol_deagle', c1911 = kind === 'pistol_1911', glk = kind === 'pistol_glock';
      // 套筒 / 套筒座 / 握把
      const sw = de ? 0.062 : (c1911 ? 0.052 : 0.054), sl = de ? 0.27 : 0.22;
      B(bodyM, sw, de ? 0.075 : 0.06, sl, 0, 0.032, -0.045);
      B(secM, sw - 0.004, 0.045, sl - 0.06, 0, -0.02, 0.0);
      B(metal, 0.026, 0.026, de ? 0.08 : 0.06, 0, 0.032, -0.165);
      B(accM, 0.04, 0.032, 0.026, 0, 0.032, de ? -0.195 : -0.185);
      B(metal, 0.042, 0.012, 0.09, 0, -0.058, -0.03);
      B(metal, 0.012, 0.032, 0.014, 0, -0.042, -0.068);
      B(accM, 0.038, 0.016, 0.018, 0, 0.067, 0.052);
      B(accM, 0.012, 0.02, 0.018, 0, 0.065, -0.145);
      B(secM, glk ? 0.05 : 0.052, 0.095, 0.06, 0, -0.085, 0.022, glk ? -0.14 : -0.18);
      B(accM, 0.054, 0.018, 0.062, 0, -0.132, 0.03, glk ? -0.14 : -0.18);
      // 套筒防滑纹 / 抛壳窗 / 外露击锤 / 战术导轨
      for (let i = 0; i < 4; i++) B(accM, 0.056, 0.038, 0.012, 0, 0.032, 0.01 + i * 0.02);
      B(metal, 0.052, 0.02, 0.045, 0, 0.043, -0.03);
      if (!glk) B(metal, 0.016, 0.028, 0.02, 0, 0.055, 0.065, 0.5);
      if (de) { B(metal, 0.05, 0.02, 0.14, 0, 0.075, -0.06); for (let i = 0; i < 3; i++) B(accM, 0.053, 0.01, 0.02, 0, 0.075, -0.02 - i * 0.045); }
      if (c1911) { B(secM, 0.04, 0.07, 0.045, 0, -0.085, 0.022, -0.18); B(accM, 0.014, 0.024, 0.03, 0, 0.0, -0.01); }
      if (glk) { B(accM, 0.044, 0.014, 0.02, 0, 0.066, 0.045); B(secM, 0.046, 0.02, 0.055, 0, -0.058, -0.11); }
      // 弹匣（握把内）
      M(metal, 0.034, 0.11, 0.046, 0, -0.06, 0.024, glk ? -0.14 : -0.18);
      M(accM, 0.04, 0.02, 0.052, 0, -0.115, 0.032, glk ? -0.14 : -0.18);
    }
  } else if (kind === 'rpg7' || kind === 'at4' || kind === 'carl' || kind === 'launcher_clu' || kind === 'm202' || kind === 'launcher_tube') {
    len = 0.86; thick = 0.15; wide = 0.08; muzzleY = 0.02; muzzleZ = -0.78;
    if (kind === 'rpg7') {
      // RPG-7：发射筒 + 前部喇叭口 + 木制隔热套 + 双握把 + 锥形战斗部 + 尾喷口
      B(secM, 0.105, 0.105, 0.55, 0, 0.02, 0.02);
      B(metal, 0.135, 0.135, 0.10, 0, 0.02, -0.28);
      B(metal, 0.15, 0.15, 0.075, 0, 0.02, 0.32);
      B(accM, 0.115, 0.115, 0.025, 0, 0.02, 0.365);
      B(metal, 0.12, 0.12, 0.035, 0, 0.02, -0.34);
      B(secM, 0.12, 0.12, 0.14, 0, 0.02, -0.04);
      // 战斗部：粗弹体 + 锥形弹头（分段缩径）
      B(metal, 0.095, 0.095, 0.14, 0, 0.02, -0.44);
      B(bodyM, 0.13, 0.13, 0.14, 0, 0.02, -0.55);
      B(bodyM, 0.105, 0.105, 0.10, 0, 0.02, -0.66);
      B(bodyM, 0.075, 0.075, 0.07, 0, 0.02, -0.735);
      B(accM, 0.045, 0.045, 0.045, 0, 0.02, -0.785);
      for (let i = 0; i < 3; i++) B(accM, 0.136, 0.136, 0.015, 0, 0.02, -0.50 - i * 0.03);
      // 瞄具 / 握把 / 扳机
      B(metal, 0.03, 0.07, 0.03, 0, 0.105, -0.18);
      B(metal, 0.045, 0.035, 0.05, 0, 0.115, -0.18);
      B(secM, 0.046, 0.12, 0.06, 0, -0.08, 0.18, 0.25);
      B(secM, 0.044, 0.10, 0.055, 0, -0.08, -0.14, 0.12);
      B(metal, 0.05, 0.014, 0.10, 0, -0.055, -0.01);
      B(metal, 0.016, 0.04, 0.016, 0, -0.035, -0.06, 0.2);
      B(accM, 0.018, 0.05, 0.22, -0.06, 0.02, 0.04);
      M(metal, 0.04, 0.045, 0.04, 0, 0, 0);
    } else if (kind === 'at4') {
      // AT-4 一次性发射筒：长玻璃钢筒 + 前后护盖 + 瞄准具 + 肩托握把
      B(secM, 0.115, 0.115, 0.80, 0, 0.02, 0.0);
      B(metal, 0.135, 0.135, 0.06, 0, 0.02, -0.37);
      B(bodyM, 0.14, 0.14, 0.08, 0, 0.02, 0.37);
      B(accM, 0.12, 0.12, 0.02, 0, 0.02, -0.41);
      B(accM, 0.12, 0.12, 0.02, 0, 0.02, 0.415);
      B(metal, 0.06, 0.085, 0.12, 0, 0.095, -0.04);
      B(accM, 0.03, 0.03, 0.04, 0, 0.15, -0.04);
      B(secM, 0.06, 0.09, 0.16, 0, -0.04, 0.16);
      B(secM, 0.04, 0.12, 0.06, 0, -0.085, 0.05, 0.2);
      B(metal, 0.05, 0.03, 0.07, 0, -0.02, -0.18);
      B(accM, 0.025, 0.04, 0.06, 0.07, 0.02, 0.0);
      B(accM, 0.124, 0.124, 0.025, 0, 0.02, 0.18);
      M(metal, 0.05, 0.04, 0.05, 0, 0, 0);
    } else if (kind === 'carl') {
      // 卡尔·古斯塔夫：粗管 + 后部文丘里喷口 + 前部火箭弹 + 提把 / 两脚架
      B(secM, 0.13, 0.13, 0.72, 0, 0.02, 0.0);
      B(metal, 0.155, 0.155, 0.09, 0, 0.02, -0.32);
      B(metal, 0.175, 0.175, 0.10, 0, 0.02, 0.36);
      B(accM, 0.15, 0.15, 0.02, 0, 0.02, 0.415);
      B(bodyM, 0.095, 0.095, 0.18, 0, 0.02, -0.49);
      B(accM, 0.07, 0.07, 0.09, 0, 0.02, -0.60);
      B(accM, 0.05, 0.05, 0.035, 0, 0.02, -0.655);
      B(metal, 0.035, 0.07, 0.18, 0, 0.115, -0.02);
      B(metal, 0.05, 0.04, 0.05, 0, 0.15, -0.06);
      B(secM, 0.05, 0.12, 0.06, 0, -0.085, 0.16, 0.22);
      B(secM, 0.044, 0.10, 0.055, 0, -0.08, -0.14, 0.12);
      B(metal, 0.052, 0.014, 0.10, 0, -0.06, 0.02);
      for (const sx of [-1, 1]) B(metal, 0.016, 0.016, 0.22, sx * 0.04, -0.06, -0.42, 0.4);
      B(accM, 0.126, 0.126, 0.03, 0, 0.02, 0.18);
      M(metal, 0.045, 0.045, 0.045, 0, 0, 0);
    } else if (kind === 'm202') {
      // M202 四联火箭发射器：四联方箱 + 四个发射管口 + 肩托 + 瞄具
      B(secM, 0.19, 0.19, 0.62, 0, 0.02, 0.0);
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
        B(metal, 0.075, 0.075, 0.06, sx * 0.048, 0.02 + sy * 0.048, -0.33);
        B(accM, 0.06, 0.06, 0.02, sx * 0.048, 0.02 + sy * 0.048, -0.365);
        B(bodyM, 0.07, 0.07, 0.05, sx * 0.048, 0.02 + sy * 0.048, 0.32);
      }
      B(metal, 0.085, 0.07, 0.16, 0, 0.17, -0.08);
      B(accM, 0.04, 0.04, 0.04, 0, 0.22, -0.12);
      B(secM, 0.06, 0.12, 0.06, 0, -0.12, 0.18, 0.2);
      B(secM, 0.05, 0.10, 0.055, 0, -0.12, -0.10, 0.1);
      B(metal, 0.05, 0.03, 0.12, 0, -0.11, 0.02);
      B(accM, 0.20, 0.02, 0.025, 0, 0.12, 0.15);
      B(accM, 0.20, 0.02, 0.025, 0, -0.08, 0.15);
      M(metal, 0.05, 0.05, 0.05, 0, 0, 0);
    } else if (kind === 'launcher_clu') {
      // 标枪 / 毒刺 / 伊格拉 / 短号：发射筒 + 大型观瞄发射单元（CLU）+ 镜头 + 电池/握把
      B(secM, 0.105, 0.105, 0.76, 0.02, 0.02, 0.0);
      B(metal, 0.135, 0.135, 0.05, 0.02, 0.02, -0.36);
      B(accM, 0.13, 0.13, 0.02, 0.02, 0.02, -0.395);
      B(bodyM, 0.14, 0.14, 0.07, 0.02, 0.02, 0.37);
      B(accM, 0.08, 0.08, 0.04, 0.02, 0.02, 0.42);
      // CLU 观瞄盒
      B(bodyM, 0.11, 0.17, 0.20, 0.06, 0.19, -0.02);
      B(metal, 0.09, 0.09, 0.04, 0.06, 0.20, -0.35);
      B(accM, 0.04, 0.04, 0.02, 0.06, 0.20, -0.375);
      B(metal, 0.085, 0.085, 0.04, 0.06, 0.14, 0.08);
      B(accM, 0.032, 0.032, 0.02, 0.06, 0.26, 0.03);
      // 握把 / 肩托 / 电池
      B(secM, 0.05, 0.12, 0.06, 0.0, -0.07, 0.16, 0.2);
      B(secM, 0.045, 0.095, 0.055, 0.0, -0.07, -0.12, 0.1);
      B(metal, 0.05, 0.014, 0.11, 0.0, -0.045, 0.02);
      B(secM, 0.06, 0.09, 0.12, 0.0, -0.06, 0.28);
      B(accM, 0.048, 0.07, 0.04, 0.10, 0.10, 0.10);
      M(metal, 0.05, 0.05, 0.05, 0, 0, 0);
    } else {
      // 通用一次性/中型火箭筒：RPG-26/29/30/75、SMAW、M72、NLAW 等
      B(secM, 0.115, 0.115, 0.72, 0, 0.02, 0.0);
      B(metal, 0.14, 0.14, 0.07, 0, 0.02, -0.32);
      B(bodyM, 0.145, 0.145, 0.08, 0, 0.02, 0.34);
      B(accM, 0.125, 0.125, 0.02, 0, 0.02, -0.365);
      B(accM, 0.13, 0.13, 0.02, 0, 0.02, 0.385);
      B(metal, 0.11, 0.11, 0.09, 0, 0.02, -0.43);
      B(bodyM, 0.13, 0.13, 0.08, 0, 0.02, -0.52);
      B(accM, 0.06, 0.06, 0.05, 0, 0.02, -0.59);
      B(metal, 0.04, 0.075, 0.13, 0, 0.105, -0.08);
      B(metal, 0.05, 0.04, 0.05, 0, 0.14, -0.10);
      B(secM, 0.05, 0.12, 0.06, 0, -0.085, 0.16, 0.22);
      B(secM, 0.044, 0.10, 0.055, 0, -0.08, -0.12, 0.12);
      B(metal, 0.052, 0.014, 0.10, 0, -0.06, 0.02);
      B(accM, 0.02, 0.05, 0.22, -0.065, 0.02, 0.04);
      M(metal, 0.045, 0.045, 0.045, 0, 0, 0);
    }
  }

  return { len, thick, wide, muzzleY, muzzleZ, mag };
}

/* 第 175 批：第一人称左手握枪支点（枪械局部坐标：x 左右 / y 上下 / z 前后，hw 为护木半宽；style=fore 托前护木 / pistol 双手握持 / none 近战隐藏） */
function gunSupportGrip(kind, cls, len, wide) {
  const T = {
    ar_m4: [0, -0.035, -0.33, 0.045], ar_ak: [0, -0.028, -0.31, 0.045], ar_scar: [0, -0.049, -0.37, 0.045], ar_bullpup: [0, -0.060, -0.30, 0.040],
    smg_mp5: [0, -0.112, -0.25, 0.024, 'vgrip'], smg_uzi: [0, -0.060, -0.105, 0.038], smg_p90: [0, -0.088, -0.095, 0.047], smg_vector: [0, -0.060, -0.24, 0.043],
    smg_mp7: [0, -0.118, -0.20, 0.022, 'vgrip'], smg_tommy: [0, -0.152, -0.23, 0.027, 'vgrip'], smg_bizon: [0, -0.145, -0.24, 0.045, 'vgrip'], smg_mac10: [0, -0.060, -0.095, 0.042],
    smg_ump: [0, -0.052, -0.235, 0.042], smg_generic: [0, -0.060, -0.14, 0.042],
    shotgun_pump: [0, -0.065, -0.27, 0.042], shotgun_semi: [0, -0.055, -0.34, 0.045], shotgun_double: [0, -0.088, -0.13, 0.040],
    shotgun_judge: [-0.006, -0.075, 0.018, 0.030, 'pistol'],
    sniper_bolt: [0, -0.030, -0.30, 0.038], sniper_classic: [0, -0.026, -0.32, 0.040], sniper_heavy: [0, -0.036, -0.23, 0.045],
    dmr_modern: [0, -0.032, -0.29, 0.043], dmr_classic: [0, -0.032, -0.29, 0.043], dmr_svd: [0, -0.032, -0.29, 0.043], dmr_vss: [0, -0.028, -0.31, 0.042],
    lmg_m249: [0, -0.040, -0.32, 0.048], lmg_m60: [0, -0.040, -0.32, 0.048], lmg_mg42: [0, -0.040, -0.32, 0.048], lmg_ak: [0, -0.040, -0.32, 0.048], lmg_generic: [0, -0.040, -0.32, 0.048],
    rpg7: [0, -0.132, -0.14, 0.030, 'vgrip'], at4: [0, -0.128, -0.14, 0.030, 'vgrip'], carl: [0, -0.128, -0.14, 0.030, 'vgrip'], m202: [0, -0.172, -0.10, 0.030, 'vgrip'],
    launcher_clu: [0, -0.120, -0.12, 0.028, 'vgrip'], launcher_tube: [0, -0.132, -0.12, 0.028, 'vgrip']
  };
  let a = T[kind];
  if (!a && (cls === '手枪' || /^pistol_/.test(kind || ''))) a = [-0.006, -0.075, 0.018, 0.030, 'pistol'];
  if (!a && cls === '火箭筒') a = [0, -0.13, -0.13, 0.030];
  if (!a) a = [0, -0.05, -(len || 0.6) * 0.40, 0.042];
  return { x: a[0], y: a[1], z: a[2], hw: a[3], style: a[4] || 'fore' };
}
G.gunSupportGrip = gunSupportGrip;

function buildGun(wid, skinArg, opticId, attsArg) {
  const w = WMAP[wid] || WMAP.m4a1;
  // 瞄具：未指定时狙击枪默认高倍镜、其余默认机瞄
  const opId = OPTICS[opticId] ? opticId : (w.melee ? 'iron' : (w.zoom > 2 ? 'sniper' : 'iron'));
  const _gAtts = Array.isArray(attsArg) ? attsArg : [];
  // 第 59 批：新改装配件通过 vis 字段复用对应外观（消音/制退/补偿/长管/扩容/弹鼓/战术托）
  const _hasAtt = id => _gAtts.indexOf(id) >= 0 || _gAtts.some(a => { const ga = (typeof GS_ATTS !== 'undefined' && GS_ATTS[a]); return !!(ga && ga.vis === id); });
  const g = new THREE.Group();
  // 第 16 批：皮肤材质（100 款像素贴图皮肤 / 未装备时为原厂涂装，仍按品质着色点缀）
  const skin = resolveGunSkin(skinArg, w);
  const SM = skinMats(skin);
  const bodyM = SM.body, secM = SM.sec, metal = SM.metal, accM = SM.acc;
  // 像素方块部件（按真实尺寸缩放 + 像素贴图平铺）
  const add = (par, mat, ww, hh, dd, x, y, z, rx, ry, rz) => {
    const m = new THREE.Mesh(skinGeo(ww, hh, dd), mat);
    m.scale.set(ww, hh, dd);   // 第 16 批修复：skinGeo 只负责 UV 平铺，几何尺寸必须按 w/h/d 缩放（否则变成 1m 方块）
    m.position.set(x || 0, y || 0, z || 0);
    if (rx) m.rotation.x = rx; if (ry) m.rotation.y = ry; if (rz) m.rotation.z = rz;
    par.add(m); return m;
  };
  const melee = !!w.melee;
  if (melee) {
    // 第 25 批：11 把近战武器独立像素模型（按 w.model 区分：匕首 / 砍刀 / 武士刀 / 战斧 / 战锤 / 弯刀 / 镰刀 / 链锯 / 拐棍 / 军铲 / 钉锤）
    const mk = w.model || 'knife';
    let mLen = 0.4, mReach = -0.2;
    if (mk === 'machete') {
      mLen = 0.52; mReach = -0.26;
      add(g, metal, 0.075, 0.024, 0.38, 0, 0.006, -0.23); add(g, accM, 0.079, 0.010, 0.05, 0, 0.018, -0.41);
      add(g, secM, 0.07, 0.03, 0.03, 0, 0.0, -0.03); add(g, secM, 0.046, 0.046, 0.14, 0, -0.006, 0.06);
      add(g, accM, 0.05, 0.014, 0.10, 0, -0.006, 0.06);
    } else if (mk === 'katana') {
      mLen = 0.86; mReach = -0.42;
      add(g, metal, 0.03, 0.012, 0.62, 0, 0.008, -0.36); add(g, accM, 0.032, 0.008, 0.06, 0, 0.012, -0.69);
      add(g, accM, 0.09, 0.018, 0.028, 0, 0.004, -0.05); add(g, secM, 0.04, 0.04, 0.22, 0, -0.004, 0.08);
      for (let i = 0; i < 4; i++) add(g, bodyM, 0.043, 0.012, 0.02, 0, 0.002, 0.0 + i * 0.045);
    } else if (mk === 'axe' || mk === 'hammer' || mk === 'mace') {
      mLen = 0.62; mReach = -0.2;
      add(g, secM, 0.036, 0.036, 0.5, 0, 0.0, -0.12); add(g, accM, 0.04, 0.04, 0.04, 0, 0.0, -0.38);
      add(g, bodyM, 0.044, 0.044, 0.06, 0, 0, 0.12);
      if (mk === 'axe') { add(g, metal, 0.026, 0.16, 0.2, 0, 0.085, -0.34, 0.22, 0, 0); add(g, accM, 0.012, 0.15, 0.035, 0, 0.1, -0.445, 0.22, 0, 0); }
      else if (mk === 'hammer') { add(g, metal, 0.13, 0.13, 0.26, 0, 0.03, -0.34); add(g, accM, 0.136, 0.03, 0.27, 0, 0.03, -0.34); add(g, metal, 0.06, 0.06, 0.06, 0, 0.0, -0.03); }
      else { add(g, metal, 0.13, 0.13, 0.13, 0, 0.045, -0.34); for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(g, accM, 0.03, 0.1, 0.03, sx * 0.075, 0.045, -0.34 + sz * 0.075); add(g, accM, 0.03, 0.12, 0.03, 0, 0.12, -0.34); }
    } else if (mk === 'kukri') {
      mLen = 0.46; mReach = -0.22;
      add(g, metal, 0.062, 0.022, 0.3, 0, 0.004, -0.2); add(g, metal, 0.05, 0.024, 0.14, -0.028, 0.02, -0.35, 0, 0.35, 0); add(g, accM, 0.056, 0.01, 0.04, -0.034, 0.032, -0.41, 0, 0.35, 0);
      add(g, secM, 0.05, 0.05, 0.13, 0, -0.006, 0.05); add(g, accM, 0.054, 0.016, 0.02, 0, 0.004, -0.02);
    } else if (mk === 'scythe') {
      mLen = 0.92; mReach = -0.34;
      add(g, secM, 0.036, 0.036, 0.66, 0, 0.0, -0.16); add(g, accM, 0.04, 0.04, 0.04, 0, 0.0, -0.49);
      add(g, metal, 0.022, 0.05, 0.44, -0.18, 0.1, -0.5, 0, 0.55, 0.12); add(g, accM, 0.026, 0.022, 0.44, -0.18, 0.125, -0.5, 0, 0.55, 0.12);
      add(g, accM, 0.024, 0.16, 0.024, 0.0, 0.06, -0.44, 0, 0, 0.3);
      add(g, bodyM, 0.044, 0.044, 0.1, 0, 0, 0.16);
    } else if (mk === 'chainsaw') {
      mLen = 0.68; mReach = -0.3;
      add(g, bodyM, 0.07, 0.11, 0.26, 0, 0.0, -0.02); add(g, secM, 0.04, 0.05, 0.22, 0, 0.03, 0.14);
      add(g, metal, 0.024, 0.09, 0.42, 0, -0.005, -0.34);
      for (let i = 0; i < 9; i++) add(g, accM, 0.034, 0.018, 0.028, (i % 2 ? 1 : -1) * 0.012, 0.046, -0.15 - i * 0.045);
      add(g, accM, 0.016, 0.07, 0.05, 0, -0.07, -0.02);
    } else if (mk === 'tonfa') {
      mLen = 0.4; mReach = -0.18;
      add(g, bodyM, 0.034, 0.034, 0.36, 0, 0.0, -0.16); add(g, accM, 0.04, 0.04, 0.04, 0, 0, -0.34);
      add(g, metal, 0.03, 0.11, 0.032, 0, -0.06, 0.03); add(g, secM, 0.036, 0.036, 0.04, 0, -0.115, 0.03);
    } else if (mk === 'shovel') {
      mLen = 0.58; mReach = -0.24;
      add(g, secM, 0.034, 0.034, 0.5, 0, 0.0, -0.14); add(g, bodyM, 0.044, 0.044, 0.1, 0, 0, 0.12);
      add(g, metal, 0.1, 0.02, 0.19, 0, 0.0, -0.42); add(g, metal, 0.07, 0.02, 0.07, 0, 0.0, -0.54, 0, 0, 0.78);
      add(g, accM, 0.104, 0.012, 0.03, 0, 0.008, -0.33);
    } else {
      // 战术匕首
      add(g, metal, 0.058, 0.022, 0.34, 0, 0.004, -0.2);
      add(g, secM, 0.05, 0.016, 0.12, 0, 0.028, -0.1, -0.18, 0, 0);
      add(g, accM, 0.07, 0.018, 0.03, 0, 0.0, -0.03);
      add(g, secM, 0.048, 0.048, 0.13, 0, -0.008, 0.06);
      for (let i = 0; i < 3; i++) add(g, accM, 0.052, 0.014, 0.016, 0, -0.008, 0.02 + i * 0.035);
    }
    g.userData.muzzle = new THREE.Object3D(); g.userData.muzzle.position.set(0, 0, -mLen); g.add(g.userData.muzzle);
    g.userData.sight = new THREE.Vector3(0, 0, mReach);
    g.userData.len = mLen; g.userData.skin = skin.id; g.userData.optic = 'iron'; g.userData.mag = null; g.userData.visualStyle = 'ravenfield-chamfer'; g.userData.chamferHi = true;
    g.userData.supportGrip = { x: 0, y: 0, z: 0, hw: 0.03, style: 'none' };
    applyWeaponVariant(g, w, add, { bodyM, secM, metal, accM }, { melee: true, len: mLen, reach: mReach });
    mergeGunParts(g);   // 第 19 批：枪身刚性部件按材质合批
    return g;
  }
  const cls = (w && w.cls) || '';
  const realSpec = gunRealSpec(w);
  const woodSpec = (realSpec.kind === 'ar_ak' || realSpec.kind === 'dmr_svd' || realSpec.kind === 'dmr_vss' || realSpec.kind === 'rpg7');
  const realSec = woodSpec && SM.wood ? SM.wood : secM;
  const realBuilt = buildRealGunModel(g, w, add, { bodyM, secM: realSec, metal, accM }, realSpec);
  let len = realBuilt.len, thick = realBuilt.thick, wide = realBuilt.wide, muzzleY = realBuilt.muzzleY, muzzleZ = realBuilt.muzzleZ;
  let mag = realBuilt.mag;
  if (!mag) { mag = new THREE.Group(); g.add(mag); }
  // ===== 第 56 批：枪械改装配件实体外观（消音器 / 枪管延长 / 弹夹容量 / 战术枪托贴片）=====
  if (!melee) {
    if (_hasAtt('muzzle_suppressor') && cls !== '火箭筒') {
      const _sd = cls === '手枪' ? 0.042 : 0.054, _sl = cls === '手枪' ? 0.105 : 0.17;
      const _sm = new THREE.Mesh(new THREE.CylinderGeometry(_sd * 0.5, _sd * 0.5, _sl, 12), metal);
      _sm.rotation.x = Math.PI / 2; _sm.position.set(0, muzzleY, muzzleZ - _sl * 0.32); g.add(_sm);
      const _sr = new THREE.Mesh(new THREE.CylinderGeometry(_sd * 0.54, _sd * 0.54, 0.018, 12), accM);
      _sr.rotation.x = Math.PI / 2; _sr.position.set(0, muzzleY, muzzleZ - _sl * 0.82); g.add(_sr);
    } else if (_hasAtt('muzzle_compensator') || _hasAtt('muzzle_brake') || _hasAtt('muzzle_flash')) {
      const _md = cls === '手枪' ? 0.036 : 0.046;
      const _mm = new THREE.Mesh(new THREE.CylinderGeometry(_md * 0.5, _md * 0.46, 0.07, 10), _hasAtt('muzzle_flash') ? accM : metal);
      _mm.rotation.x = Math.PI / 2; _mm.position.set(0, muzzleY, muzzleZ - 0.028); g.add(_mm);
      if (_hasAtt('muzzle_brake')) for (let _i = 0; _i < 2; _i++) add(g, accM, _md + 0.008, 0.012, 0.01, 0, muzzleY, muzzleZ - 0.03 - _i * 0.024);
    }
    if (_hasAtt('barrel_long') && cls !== '火箭筒') add(g, metal, 0.022, 0.022, 0.12, 0, muzzleY, muzzleZ + 0.03);
    if (mag && mag.children && mag.children.length) {
      if (_hasAtt('mag_high')) mag.scale.y = 1.24;
      else if (_hasAtt('mag_drum')) mag.scale.y = 1.38, mag.scale.x = 1.18, mag.scale.z = 1.18;
      else if (_hasAtt('mag_low')) mag.scale.y = 0.8;
    }
    if (_hasAtt('stock_tactical') || _hasAtt('stock_heavy') || _hasAtt('stock_carbon')) {
      add(g, accM, wide + 0.012, 0.036, 0.09, 0, 0.02, len * 0.40);
    }
  }
  // 二次元皮肤专属像素挂饰（枪身左侧的心形 / 猫耳挂件，随皮肤发光）
  if (skin.anime) {
    const cx = -(wide * 0.5 + 0.024), cz = cls === '手枪' ? -0.07 : -0.15, cy = cls === '手枪' ? 0.022 : 0.03;
    add(g, SM.glow, 0.024, 0.024, 0.024, cx, cy, cz);
    add(g, SM.glow, 0.024, 0.024, 0.024, cx, cy + 0.026, cz + 0.024);
    add(g, SM.glow, 0.024, 0.024, 0.024, cx, cy + 0.026, cz - 0.024);
    add(g, secM, 0.014, 0.05, 0.014, cx + 0.016, cy, cz);
  }
  // ===== 瞄具模型（随机瞄具系统）=====
  const topY = thick * 0.72, lensM = new THREE.MeshLambertMaterial({ color: 0x0b2a35, emissive: 0x3ad7ff, emissiveIntensity: 0.35, transparent: true, opacity: 0.38, depthWrite: false });
  // 第 175 批：记录握持区段（supportGrip 前后各 5.5cm）的真实包围盒，供第一人称左手按枪型贴合护木/护手（仅在合并、加瞄具前统计）
  try {
    const _sgm = gunSupportGrip(realSpec.kind, cls, len, wide);
    if ((_sgm.style || 'fore') === 'fore') {
      g.updateMatrixWorld(true);
      const _sb = new THREE.Box3(), _gb = new THREE.Box3(); _gb.makeEmpty();
      g.traverse(o => {
        if (!o.isMesh || !o.geometry) return;
        if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
        _sb.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);
        if (_sb.max.z < _sgm.z - 0.055 || _sb.min.z > _sgm.z + 0.055) return;
        if (_sb.max.y > _sgm.y + 0.145) return; // 排除高置提把/附件
        _gb.union(_sb);
      });
      if (!_gb.isEmpty()) g.userData.gripBox = { minX: _gb.min.x, maxX: _gb.max.x, minY: _gb.min.y, maxY: _gb.max.y };
    }
  } catch (e) { }
  const dotM = (c) => new THREE.MeshBasicMaterial({ color: c });
  const _newOpen = (opId === 'micro' || opId === 'reflex' || opId === 'rv' || opId === 'nvg' || opId === 'o59_canted' || opId === 'o59_dotx' || opId === 'o59_wide' || opId === 'o59_ironx' || opId === 'o59_quad');
  const _newScope = (opId === '2x' || opId === 'lpv' || opId === 'prism' || opId === 'thermal' || opId === 'o59_2xhd' || opId === 'o59_3xhd' || opId === 'o59_4xhd' || opId === 'o59_5xhd' || opId === 'o59_8xhd');
  const _tubeScope = (opId === 'sniper' || opId === 'acog' || opId === '3x' || opId === '5x' || opId === '6x');
  // 第 109 批：高倍镜透明镜片几何体按尺寸缓存共享，避免每次建枪（每局人机/切枪/回大厅）都泄漏独立 GPU 缓冲
  const _scopeCylGeo = (rR, rF, len, seg) => {
    const k = rR + '|' + rF + '|' + len + '|' + seg; let cg = G._scopeCylGeoCache || (G._scopeCylGeoCache = new Map());
    let cgeo = cg.get(k); if (!cgeo) { cgeo = new THREE.CylinderGeometry(rR, rF, len, seg); cgeo.__shared = true; cg.set(k, cgeo); } return cgeo;
  };
  const _scopeCircleGeo = (rad, seg) => {
    const k = rad + '|' + seg; let cg = G._scopeCircleGeoCache || (G._scopeCircleGeoCache = new Map());
    let cgeo = cg.get(k); if (!cgeo) { cgeo = new THREE.CircleGeometry(rad, seg); cgeo.__shared = true; cg.set(k, cgeo); } return cgeo;
  };
  // ===== 第 56 批：高倍镜合理化 —— 真实瞄准镜结构：主镜筒 + 物镜喇叭口/物镜片 + 目镜喇叭口/目镜片 + 变倍环 + 俯仰/风偏调节塔 + 双镜环支架 =====
  const _addScopeTube = (spec) => {
    const ry = topY + spec.h, rz = spec.rz, L = spec.len, r = spec.r, rO = spec.rO, rE = spec.rE, lO = spec.lO, lE = spec.lE;
    const lensHex = spec.lens || 0x7fe6ff, dotHex = spec.dot != null ? spec.dot : 0xff3a3a;
    const glass = new THREE.MeshLambertMaterial({ color: lensHex, emissive: lensHex, emissiveIntensity: 0.42, transparent: true, opacity: 0.24, depthWrite: false });
    const darkGlass = new THREE.MeshLambertMaterial({ color: 0x0b2a35, emissive: lensHex, emissiveIntensity: 0.30, transparent: true, opacity: 0.42, depthWrite: false });
    const frust = (rRear, rFront, length, y, z, mat) => {
      // 旋转后 +Y → +Z（后方/目镜侧），-Y → -Z（前方/物镜侧）
      const m = new THREE.Mesh(_scopeCylGeo(rRear, rFront, length, 12), mat);
      m.rotation.x = Math.PI / 2; m.position.set(0, y, z); g.add(m); return m;
    };
    const disc = (rad, thick, y, z, mat) => {
      const m = new THREE.Mesh(_scopeCylGeo(rad, rad, thick, 14), mat);
      m.rotation.x = Math.PI / 2; m.position.set(0, y, z); g.add(m); return m;
    };
    const zObj = rz - L * 0.5 - lO * 0.5, zObjEnd = rz - L * 0.5 - lO;
    const zEye = rz + L * 0.5 + lE * 0.5, zEyeEnd = rz + L * 0.5 + lE;
    frust(r, r, L, ry, rz, metal);                                  // 主镜筒
    frust(r, rO, lO, ry, zObj, metal);                              // 物镜喇叭口（前宽后窄）
    frust(rE, r, lE, ry, zEye, metal);                              // 目镜喇叭口（后宽前窄）
    disc(rO + 0.004, 0.016, ry, zObjEnd + 0.004, accM);             // 物镜前圈
    disc(rO * 0.9, 0.008, ry, zObjEnd - 0.008, glass);              // 物镜片
    disc(rE + 0.003, 0.014, ry, zEyeEnd - 0.004, bodyM);            // 目镜眼罩圈
    disc(rE * 0.82, 0.008, ry, zEyeEnd + 0.005, darkGlass);         // 目镜片
    disc(r + 0.003, 0.012, ry, rz - L * 0.30, accM);                // 变倍环
    disc(r + 0.003, 0.010, ry, rz + L * 0.30, accM);                // 目镜调焦环
    // 调节塔（顶部俯仰 + 右侧风偏 + 左侧视差）
    add(g, bodyM, 0.038, 0.030, 0.050, 0, ry + r + 0.010, rz);
    const kTopM = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.022, 10), metal); kTopM.position.set(0, ry + r + 0.034, rz); g.add(kTopM);
    const kTopC = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.006, 10), accM); kTopC.position.set(0, ry + r + 0.047, rz); g.add(kTopC);
    const kSide = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.022, 10), metal); kSide.rotation.z = Math.PI / 2; kSide.position.set(r + 0.018, ry, rz); g.add(kSide);
    const kSideC = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.006, 10), accM); kSideC.rotation.z = Math.PI / 2; kSideC.position.set(r + 0.031, ry, rz); g.add(kSideC);
    const kLeft = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.016, 10), bodyM); kLeft.rotation.z = Math.PI / 2; kLeft.position.set(-(r + 0.014), ry, rz); g.add(kLeft);
    // 镜环支架 + 导轨底座
    add(g, bodyM, 0.036, 0.014, L + 0.04, 0, topY + 0.006, rz);
    for (const dz of [-L * 0.28, L * 0.28]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r + 0.004, 0.008, 6, 16), metal); ring.position.set(0, ry, rz + dz); g.add(ring);
      const bh = Math.max(0.02, ry - r - topY);
      add(g, bodyM, 0.048, bh + 0.012, 0.034, 0, topY + bh * 0.5, rz + dz);
      add(g, accM, 0.062, 0.012, 0.046, 0, topY + 0.007, rz + dz);
    }
    // 前镜片内十字分划（实心细线 + 中心点），ADS 高倍视野由 HUD 镜内分划接管
    const retM = new THREE.MeshBasicMaterial({ color: dotHex });
    const zRet = rz - L * 0.5 + 0.012;
    const rh = new THREE.Mesh(CH_BOX, retM); rh.scale.set(rO * 1.25, 0.0024, 0.0024); rh.position.set(0, ry, zRet); g.add(rh);
    const rv2 = new THREE.Mesh(CH_BOX, retM); rv2.scale.set(0.0024, rO * 1.1, 0.0024); rv2.position.set(0, ry + rO * 0.08, zRet); g.add(rv2);
    const rdot = new THREE.Mesh(UNIT_SPH, retM); rdot.scale.setScalar(spec.dotSize || 0.004); rdot.position.set(0, ry, zRet); g.add(rdot);
    // 战术配件：ACOG 顶部光纤管
    if (spec.fiber) {
      add(g, bodyM, 0.020, 0.018, L * 0.9, 0, ry + r + 0.026, rz);
      const fb = new THREE.Mesh(CH_BOX, new THREE.MeshBasicMaterial({ color: 0xffb03c })); fb.scale.set(0.008, 0.008, L * 0.55); fb.position.set(0, ry + r + 0.034, rz - L * 0.1); g.add(fb);
    }
    g.userData.sight = new THREE.Vector3(0, ry, zObjEnd - 0.016);
    g.userData.scope = { kind: 'tube', main: true, objective: true, ocular: true, rings: 2, turrets: 3, len: L, rO, rE };
  };
  if (_tubeScope) {
    const _o = OPTICS[opId] || {};
    if (opId === 'sniper') _addScopeTube({ h: 0.078, rz: -len * 0.20, len: 0.18, r: 0.026, rO: 0.044, rE: 0.040, lO: 0.085, lE: 0.065, lens: _o.lens || 0x7fe6ff, dot: _o.dot, dotSize: 0.0042 });
    else if (opId === '6x') _addScopeTube({ h: 0.078, rz: -len * 0.20, len: 0.17, r: 0.025, rO: 0.042, rE: 0.038, lO: 0.080, lE: 0.060, lens: _o.lens || 0xa8f0ff, dot: _o.dot, dotSize: 0.0038 });
    else if (opId === '5x') _addScopeTube({ h: 0.074, rz: -len * 0.20, len: 0.155, r: 0.025, rO: 0.040, rE: 0.036, lO: 0.072, lE: 0.056, lens: _o.lens || 0x9fe8ff, dot: _o.dot, dotSize: 0.0040 });
    else if (opId === '3x') _addScopeTube({ h: 0.068, rz: -len * 0.22, len: 0.130, r: 0.024, rO: 0.037, rE: 0.033, lO: 0.058, lE: 0.050, lens: _o.lens || 0x8fe6ff, dot: _o.dot, dotSize: 0.0040 });
    else _addScopeTube({ h: 0.062, rz: -len * 0.22, len: 0.115, r: 0.024, rO: 0.036, rE: 0.031, lO: 0.050, lE: 0.042, lens: _o.lens || 0x9fe8ff, dot: 0xff6a3a, fiber: true, dotSize: 0.0042 });
  } else if (_newOpen) {
    // 第 9 批：新增镂空红点 / 反射 / 竞速全息 —— 与红点、全息相同的中心透空结构，只改变外框尺寸、镜片色调与准点颜色
    const _o = OPTICS[opId] || {};
    const glassM = new THREE.MeshLambertMaterial({ color: _o.lens || 0x7fe6ff, emissive: _o.lens || 0x3ad7ff, emissiveIntensity: 0.26, transparent: true, opacity: 0.13, depthWrite: false });
    const hz = -len * 0.32, hy = topY + 0.065;
    const hw = opId === 'reflex' ? 0.054 : opId === 'rv' ? 0.048 : opId === 'o59_wide' ? 0.052 : opId === 'o59_quad' ? 0.046 : opId === 'o59_dotx' ? 0.043 : 0.038;
    const hh = opId === 'reflex' ? 0.046 : opId === 'rv' ? 0.042 : opId === 'o59_wide' ? 0.044 : opId === 'o59_quad' ? 0.040 : 0.034;
    const base = new THREE.Mesh(CH_BOX, bodyM); base.scale.set(hw * 1.5, 0.032, 0.12); base.position.set(0, topY + 0.012, hz); g.add(base);
    for (const sx of [-1, 1]) { const post = new THREE.Mesh(CH_BOX, metal); post.scale.set(0.012, hh * 2, 0.045); post.position.set(sx * hw, hy, hz); g.add(post); }
    for (const sy of [-1, 1]) { const bar = new THREE.Mesh(CH_BOX, metal); bar.scale.set(hw * 2 + 0.014, 0.012, 0.045); bar.position.set(0, hy + sy * hh, hz); g.add(bar); }
    const pane = new THREE.Mesh(CH_BOX, glassM); pane.scale.set(hw * 1.72, hh * 1.72, 0.006); pane.position.set(0, hy, hz - 0.024); g.add(pane);
    // 第 12 批：红点缩小到 ~4–5px（原 0.015~0.018 太大挡人），并记录准点位置供开镜对齐
    const dot = new THREE.Mesh(UNIT_SPH, dotM(parseInt((_o.dot || '#ff3a3a').slice(1), 16))); dot.scale.setScalar(opId === 'reflex' ? 0.0044 : 0.0048); dot.position.set(0, hy, hz - 0.032); g.add(dot);
    g.userData.sight = new THREE.Vector3(0, hy, hz - 0.032);
    if (opId === 'rv') { const hood = new THREE.Mesh(CH_BOX, accM); hood.scale.set(hw * 2.3, 0.016, 0.09); hood.position.set(0, hy + hh + 0.016, hz + 0.01); g.add(hood); }
    if (opId === 'reflex') { for (const sx of [-1, 1]) { const fin = new THREE.Mesh(CH_BOX, accM); fin.scale.set(0.014, 0.05, 0.06); fin.position.set(sx * (hw + 0.01), hy + 0.012, hz); g.add(fin); } }
  } else if (_newScope) {
    // 第 9 批：2x / 3x / 5x / 6x / 棱镜 / 热成像 —— 环形细镜框 + 透明镜片 + 外圈分划（中心完全透空，不挡十字准星）
    const _o = OPTICS[opId] || {};
    const rr = _o.ring || 0.075, rz = -len * 0.30, ry = topY + 0.055;
    const lensHex = _o.lens || 0x8fe6ff, dotHex = _o.dot != null ? _o.dot : 0xff4a4a;
    const glassM = new THREE.MeshLambertMaterial({ color: lensHex, emissive: lensHex, emissiveIntensity: 0.28, transparent: true, opacity: opId === 'thermal' ? 0.16 : 0.11, depthWrite: false, side: THREE.DoubleSide });
    const tube = new THREE.Mesh(new THREE.TorusGeometry(rr + 0.01, 0.016, 6, 20), metal); tube.position.set(0, ry, rz); g.add(tube);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(rr + 0.024, 0.008, 5, 20), accM); rim.position.set(0, ry, rz + 0.004); g.add(rim);
    const lens = new THREE.Mesh(_scopeCircleGeo(rr * 0.92, 20), glassM); lens.position.set(0, ry, rz - 0.018); g.add(lens);
    const mount = new THREE.Mesh(CH_BOX, bodyM); mount.scale.set(0.07, 0.045, 0.14); mount.position.set(0, topY + 0.01, rz); g.add(mount);
    for (const dz of [-0.065, 0.055]) { const foot = new THREE.Mesh(CH_BOX, metal); foot.scale.set(0.045, 0.05, 0.032); foot.position.set(0, topY + 0.02, rz + dz); g.add(foot); }
    // 外圈分划：只在靠近镜框处画短线，中心留空
    const retM = new THREE.MeshBasicMaterial({ color: dotHex });
    for (const sx of [-1, 1]) { const h = new THREE.Mesh(CH_BOX, retM); h.scale.set(rr * 0.36, 0.006, 0.006); h.position.set(sx * rr * 0.62, ry, rz - 0.024); g.add(h); }
    for (const sy of [-1, 1]) { const v = new THREE.Mesh(CH_BOX, retM); v.scale.set(0.006, rr * 0.36, 0.006); v.position.set(0, ry + sy * rr * 0.62, rz - 0.024); g.add(v); }
    const dot = new THREE.Mesh(UNIT_SPH, retM); dot.scale.setScalar(opId === '6x' ? 0.0036 : 0.0042); dot.position.set(0, ry, rz - 0.028); g.add(dot);
    g.userData.sight = new THREE.Vector3(0, ry, rz - 0.028);
    if (opId === 'prism') { const tri = new THREE.Mesh(new THREE.TorusGeometry(rr * 0.52, 0.005, 4, 3), retM); tri.position.set(0, ry, rz - 0.021); g.add(tri); }
    if (opId === 'thermal') { const l1 = new THREE.Mesh(CH_BOX, retM); l1.scale.set(rr * 1.1, 0.004, 0.004); l1.position.set(0, ry - rr * 0.72, rz - 0.021); g.add(l1); const l2 = l1.clone(); l2.position.y = ry + rr * 0.72; g.add(l2); }
    const lensCap = new THREE.Mesh(CH_CYL, bodyM); lensCap.rotation.x = Math.PI / 2; lensCap.scale.set(rr * 0.72, 0.055, rr * 1.1); lensCap.position.set(0, topY + 0.015, rz + 0.04); g.add(lensCap);
  } else if (opId === 'holo') {
    // 第 7 批：全息瞄具改为「镂空窗口」——四根细边框 + 淡玻璃 + 中心红点，中心完全透空不再挡准星
    const glassM = new THREE.MeshLambertMaterial({ color: 0x7fe6ff, emissive: 0x3ad7ff, emissiveIntensity: 0.25, transparent: true, opacity: 0.14, depthWrite: false });
    const hz = -len * 0.32, hy = topY + 0.065;
    const base = new THREE.Mesh(CH_BOX, bodyM); base.scale.set(0.07, 0.035, 0.12); base.position.set(0, topY + 0.012, hz); g.add(base);
    for (const sx of [-1, 1]) { const post = new THREE.Mesh(CH_BOX, metal); post.scale.set(0.013, 0.092, 0.04); post.position.set(sx * 0.046, hy, hz); g.add(post); }
    for (const sy of [-1, 1]) { const bar = new THREE.Mesh(CH_BOX, metal); bar.scale.set(0.105, 0.012, 0.04); bar.position.set(0, hy + sy * 0.046, hz); g.add(bar); }
    const pane = new THREE.Mesh(CH_BOX, glassM); pane.scale.set(0.078, 0.08, 0.006); pane.position.set(0, hy, hz - 0.022); g.add(pane);
    const dot = new THREE.Mesh(UNIT_SPH, dotM(0xff4a4a)); dot.scale.setScalar(0.0048); dot.position.set(0, hy, hz - 0.03); g.add(dot);
    g.userData.sight = new THREE.Vector3(0, hy, hz - 0.03);
  } else if (opId === 'reddot') {
    // 第 7 批：红点镜改为镂空方框（原实心圆柱会挡住准星）
    const glassM = new THREE.MeshLambertMaterial({ color: 0x7fe6ff, emissive: 0x3ad7ff, emissiveIntensity: 0.25, transparent: true, opacity: 0.14, depthWrite: false });
    const rz = -len * 0.4, ry = topY + 0.06;
    const base = new THREE.Mesh(CH_BOX, bodyM); base.scale.set(0.05, 0.03, 0.1); base.position.set(0, topY + 0.01, rz); g.add(base);
    for (const sx of [-1, 1]) { const post = new THREE.Mesh(CH_BOX, metal); post.scale.set(0.012, 0.082, 0.07); post.position.set(sx * 0.039, ry, rz); g.add(post); }
    for (const sy of [-1, 1]) { const bar = new THREE.Mesh(CH_BOX, metal); bar.scale.set(0.09, 0.012, 0.07); bar.position.set(0, ry + sy * 0.04, rz); g.add(bar); }
    const pane = new THREE.Mesh(CH_CYL, glassM); pane.rotation.x = Math.PI / 2; pane.scale.set(0.072, 0.006, 0.072); pane.position.set(0, ry, rz - 0.036); g.add(pane);
    const dot = new THREE.Mesh(UNIT_SPH, dotM(0xff3a3a)); dot.scale.setScalar(0.0046); dot.position.set(0, ry, rz - 0.042); g.add(dot);
    g.userData.sight = new THREE.Vector3(0, ry, rz - 0.042);
  } else if (w.cls !== '手枪' && w.cls !== '火箭筒') {
    const sight = new THREE.Mesh(CH_BOX, accM);
    sight.scale.set(0.02, 0.05, 0.02); sight.position.set(0, thick * 0.8, -len * 0.45); g.add(sight);
    // 第 12 批：机瞄准星加一颗小亮点，开镜时枪模按该准点精确对正屏幕中心
    const fd = new THREE.Mesh(UNIT_SPH, dotM(0xffe066)); fd.scale.setScalar(0.0046); fd.position.set(0, thick * 0.8 + 0.027, -len * 0.45 - 0.012); g.add(fd);
    g.userData.sight = new THREE.Vector3(0, thick * 0.8 + 0.027, -len * 0.45 - 0.012);
  } else if (w.cls === '火箭筒') {
    const sight = new THREE.Mesh(CH_BOX, accM);
    sight.scale.set(0.025, 0.06, 0.025); sight.position.set(0, topY + 0.06, -len * 0.25); g.add(sight);
    g.userData.sight = new THREE.Vector3(0, topY + 0.06, -len * 0.25);
  } else {
    // 手枪机瞄：准星柱 + 小亮点
    const sight = new THREE.Mesh(CH_BOX, accM);
    sight.scale.set(0.018, 0.036, 0.018); sight.position.set(0, thick * 0.82, -len * 0.42); g.add(sight);
    const fd = new THREE.Mesh(UNIT_SPH, dotM(0xffe066)); fd.scale.setScalar(0.0044); fd.position.set(0, thick * 0.82 + 0.019, -len * 0.42 - 0.01); g.add(fd);
    g.userData.sight = new THREE.Vector3(0, thick * 0.82 + 0.019, -len * 0.42 - 0.01);
  }
  if (!g.userData.sight) g.userData.sight = new THREE.Vector3(0, topY + 0.05, -len * 0.3);
  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, muzzleY, muzzleZ);
  g.add(muzzle);
  g.userData.muzzle = muzzle;
  g.userData.len = len;
  g.userData.optic = opId;
  g.userData.mag = mag;
  g.userData.skin = skin.id;
  g.userData.style = 'tacz'; g.userData.visualStyle = 'ravenfield-chamfer'; g.userData.chamferHi = true;   // 第 116 批：TaCZ 风格现代战术枪械
  g.userData.realModel = realSpec.kind; g.userData.realName = realSpec.label;   // 第 162 批：现实原型枪械模型
  g.userData.supportGrip = gunSupportGrip(realSpec.kind, cls, len, wide);       // 第 175 批：第一人称左手支点
  // 第 116 批：TaCZ 风格现代战术细节层（顶部导轨齿 / 机匣销钉 / 拉机柄 / 快慢机 / 枪托缓冲垫 / 侧导轨战术盒）
  if (cls === '手枪') {
    for (let i = 0; i < 5; i++) add(g, accM, 0.006, 0.012, 0.012, 0, 0.042, -len * 0.36 + i * 0.026);   // 套筒防滑纹
    add(g, metal, 0.014, 0.014, 0.04, wide * 0.5 + 0.006, 0.022, -len * 0.12);                         // 外露击锤/机柄
  } else if (cls === '火箭筒') {
    add(g, metal, 0.03, 0.03, 0.12, 0, topY + 0.05, -len * 0.12);
    add(g, accM, 0.04, 0.02, 0.04, 0, topY + 0.045, len * 0.22);                                       // 发射筒后箍
  } else {
    const rA = -len * 0.30, rB = len * 0.18, rn = Math.max(6, Math.min(12, Math.round((rB - rA) / 0.045)));
    for (let i = 0; i < rn; i++) add(g, metal, 0.036, 0.007, 0.021, 0, topY + 0.014, rA + (rB - rA) * (i / (rn - 1)));   // 皮卡汀尼导轨齿
    for (const zz of [-0.075, 0.055]) for (const sx of [-1, 1]) add(g, accM, 0.006, 0.011, 0.011, sx * (wide * 0.5 + 0.002), 0.006, zz * len);   // 机匣销钉
    add(g, metal, 0.014, 0.014, 0.052, wide * 0.5 + 0.012, 0.016, -len * 0.15);                          // 拉机柄杆
    add(g, accM, 0.022, 0.022, 0.018, wide * 0.5 + 0.038, 0.016, -len * 0.15);                           // 拉机柄头
    add(g, secM, 0.02, 0.02, 0.062, wide * 0.5 + 0.012, -0.014, -len * 0.24);                           // 侧导轨战术盒
    add(g, accM, 0.012, 0.012, 0.012, wide * 0.5 + 0.023, -0.014, -len * 0.24);
    add(g, secM, wide * 1.02, thick * 0.86, 0.016, 0, -0.004, len * 0.515);                              // 枪托缓冲垫
    add(g, accM, 0.012, 0.028, 0.03, -wide * 0.5 - 0.004, 0.012, len * 0.04);                            // 快慢机旋钮
  }
  applyWeaponVariant(g, w, add, { bodyM, secM, metal, accM }, { len, wide, thick, muzzleY, muzzleZ, cls, mag });
  mergeGunParts(g);   // 第 19 批：枪身刚性部件按材质合批（保留 muzzle / mag 引用）
  try { if (G.anisoDeep) G.anisoDeep(g); } catch (e) { }
  return g;
}
G.buildGun = buildGun;

/* ------------------------------ 第一人称枪模 + 特效 ------------------------------ */
function buildViewmodel(wid, skinColor, opticId, attsArg) {
  const root = new THREE.Group();
  const gun = buildGun(wid, skinColor, opticId, attsArg);
  gun.position.set(0, -0.02, 0);
  gun.scale.setScalar(1.35);
  root.add(gun);
  // 供换弹动作使用：弹匣与左手引用
  root.userData.mag = gun.userData.mag || null;
  if (gun.userData.mag) { root.userData.magY = gun.userData.mag.position.y; root.userData.magZ = gun.userData.mag.position.z; root.userData.magRX = gun.userData.mag.rotation.x; }
  root.userData.optic = gun.userData.optic;
  root.userData.skin = gun.userData.skin || null;   // 第 16 批：当前装备皮肤 id（测试 / 调试）
  root.userData.gun = gun;
  // 手臂（第 109 批：共用材质/火光几何体，避免每次切枪重复创建）
  const _vmSleeveM = G._vmSleeveMat || (G._vmSleeveMat = new THREE.MeshLambertMaterial({ color: 0x2f3a44 }));
  const _vmGloveM = G._vmGloveMat || (G._vmGloveMat = new THREE.MeshLambertMaterial({ color: 0x3b4334 }));
  const _vmFlashGeo = G._vmFlashGeo || (G._vmFlashGeo = (() => { const fg = new THREE.PlaneGeometry(0.4, 0.4); fg.__shared = true; return fg; })());
  _vmSleeveM.__shared = true; _vmGloveM.__shared = true;
  const _vmSleeveDkM = G._vmSleeveDarkMat || (G._vmSleeveDarkMat = new THREE.MeshLambertMaterial({ color: 0x232c34 }));
  _vmSleeveDkM.__shared = true;
  const sleeve = new THREE.Mesh(CH_BOX, _vmSleeveM);
  sleeve.scale.set(0.075, 0.075, 0.34); sleeve.position.set(0.02, -0.075, 0.18); sleeve.rotation.x = 0.25; root.add(sleeve);
  // 第 193 批：补齐第一人称右臂后半截（肘垫 + 上臂）—— 原来只有一小截小臂在镜头前截断；上臂继续向后下方延伸越过近裁剪面，手臂从画面边缘自然伸出
  const elbowR = new THREE.Mesh(CH_BOX, _vmSleeveDkM);
  elbowR.scale.set(0.090, 0.090, 0.105); elbowR.position.set(0.02, -0.117, 0.345); elbowR.rotation.x = 0.25;
  elbowR.userData.elbow = true; elbowR.userData.armSide = 'R'; root.add(elbowR);
  const upperR = new THREE.Mesh(CH_BOX, _vmSleeveM);
  upperR.scale.set(0.092, 0.092, 0.56); upperR.position.set(0.045, -0.223, 0.585); upperR.rotation.set(0.42, 0, -0.08);
  upperR.userData.armUpper = true; upperR.userData.armSide = 'R'; root.add(upperR);
  // 第 162 批：第一人称右手同样带手掌 + 四指 + 拇指（与第三人称手掌模型一致）
  const handR = new THREE.Group(); handR.position.set(0.005, -0.07, 0.02); root.add(handR);
  const glove = new THREE.Mesh(CH_BOX, _vmGloveM);
  glove.scale.set(0.085, 0.1, 0.11); handR.add(glove);
  for (let f = 0; f < 4; f++) {
    const fg = new THREE.Mesh(CH_BOX, _vmGloveM); fg.scale.set(0.018, 0.026, 0.075);
    fg.position.set((f - 1.5) * 0.021, -0.012, -0.082); fg.rotation.x = -0.35; handR.add(fg);
  }
  const thR = new THREE.Mesh(CH_BOX, _vmGloveM); thR.scale.set(0.026, 0.03, 0.06); thR.position.set(0.05, -0.012, -0.035); thR.rotation.z = 0.4; handR.add(thR);
  handR.userData.hand = { palm: true, fingers: 4, thumb: 1, side: 'R' };
  // 第 55 批：保存右手袖口 / 手掌基准，用于第一人称两套冲刺动作（单手举枪 / 双手拿枪）
  root.userData.handR = sleeve; root.userData.gloveR = handR;
  root.userData.armRElbow = elbowR; root.userData.armRUpper = upperR;
  root.userData.handRY = sleeve.position.y; root.userData.handRZ = sleeve.position.z; root.userData.handRX = sleeve.rotation.x;
  root.userData.gloveRY = handR.position.y; root.userData.gloveRZ = handR.position.z;
  // 第 175 批：第一人称左手合理握枪姿势（按枪型独立建模，不再悬空；手套两段配色便于看清手指）
  //  - fore：长枪/霰弹枪托握护木——掌心贴枪身左侧，四指并拢越过护木顶面向右扣住，拇指沿左上侧前伸，小臂从左下斜入
  //  - vgrip：MP5/MP7/汤姆逊等竖前握把及火箭筒前握把——掌心包左侧，四指上下排列绕前侧扣到右侧，拇指绕后侧
  //  - pistol：手枪双手托握——左手掌背贴握把左侧，四指并排横扣握把前侧，拇指贴套筒下左前伸
  //  - none：近战/刀械第一人称不出现托枪左手
  const _vmBox = (par, mat, w, h, d, x, y, z, rx, ry, rz) => {
    const m = new THREE.Mesh(CH_BOX, mat); m.scale.set(w, h, d); m.position.set(x, y, z);
    if (rx) m.rotation.x = rx; if (ry) m.rotation.y = ry; if (rz) m.rotation.z = rz;
    par.add(m); return m;
  };
  const _vmGlovePadM = G._vmGlovePadMat || (G._vmGlovePadMat = new THREE.MeshLambertMaterial({ color: 0x849268 }));
  _vmGlovePadM.__shared = true;
  const _sup = gun.userData.supportGrip || { x: 0, y: -0.05, z: -(gun.userData.len || 0.6) * 0.40, hw: 0.042, style: 'fore' };
  const _supRoot = { x: 1.35 * _sup.x, y: -0.02 + 1.35 * _sup.y, z: 1.35 * _sup.z, hw: 1.35 * _sup.hw, style: _sup.style || 'fore' };
  const handL = new THREE.Group(); handL.position.set(_supRoot.x, _supRoot.y, _supRoot.z); root.add(handL);
  const _foreDir = new THREE.Vector3(-0.56, -0.40, 0.75).normalize();
  const _vmQuatZ = new THREE.Vector3(0, 0, 1);
  const _vmGripLimb = (wrist, dir, cuffW, cuffH, slW, slH, slLen) => {
    const cuff = _vmBox(handL, _vmGloveM, cuffW, cuffH, 0.056, wrist.x + dir.x * 0.020, wrist.y + dir.y * 0.020, wrist.z + dir.z * 0.020);
    cuff.quaternion.setFromUnitVectors(_vmQuatZ, dir);
    const sl = _vmBox(handL, _vmSleeveM, slW, slH, slLen, wrist.x + dir.x * (0.028 + slLen * 0.5), wrist.y + dir.y * (0.028 + slLen * 0.5), wrist.z + dir.z * (0.028 + slLen * 0.5));
    sl.quaternion.setFromUnitVectors(_vmQuatZ, dir);
    // 第 193 批：补齐第一人称左臂后半截（肘垫 + 上臂）—— 小臂末端不再悬空截断，上臂沿左下后方向继续延伸出画面
    const _ex = wrist.x + dir.x * (0.028 + slLen), _ey = wrist.y + dir.y * (0.028 + slLen), _ez = wrist.z + dir.z * (0.028 + slLen);
    const ep = _vmBox(handL, _vmSleeveDkM, slW * 1.06, slH * 1.06, 0.10, _ex + dir.x * 0.012, _ey + dir.y * 0.012, _ez + dir.z * 0.012);
    ep.quaternion.setFromUnitVectors(_vmQuatZ, dir); ep.userData.elbow = true; ep.userData.armSide = 'L';
    const upDir = new THREE.Vector3(dir.x * 0.92, dir.y - 0.22, dir.z * 1.06).normalize();
    const upLen = 0.58;
    const up = _vmBox(handL, _vmSleeveM, slW * 1.04, slH * 1.04, upLen,
      _ex + upDir.x * (0.045 + upLen * 0.5), _ey + upDir.y * (0.045 + upLen * 0.5), _ez + upDir.z * (0.045 + upLen * 0.5));
    up.quaternion.setFromUnitVectors(_vmQuatZ, upDir); up.userData.armUpper = true; up.userData.armSide = 'L';
  };
  if (_supRoot.style === 'pistol') {
    // 手枪：握把在枪局部 (0,-.085,.022) 略后倾；handL 原点在握把左后下方
    // 左手掌背/大鱼际贴握把左侧（近镜头侧可见）
    _vmBox(handL, _vmGloveM, 0.044, 0.106, 0.090, -0.050, -0.018, 0.006, -0.12, 0.02, -0.06);
    _vmBox(handL, _vmGlovePadM, 0.014, 0.066, 0.064, -0.075, -0.015, 0.004, -0.12, 0.02, -0.06);
    // 掌根向手腕收拢
    _vmBox(handL, _vmGloveM, 0.050, 0.058, 0.078, -0.041, -0.062, 0.032, -0.26, 0, 0.10);
    // 四指上下排列，从掌背绕到握把前侧（-Z）横扣，指尖勾向右侧
    const fys = [0.014, -0.010, -0.034, -0.058];
    for (let f = 0; f < 4; f++) {
      const fy = fys[f], fz = -0.043 + (0.010 - fy) * 0.14;
      _vmBox(handL, _vmGlovePadM, 0.078, 0.021, 0.024, -0.002, fy, fz, -0.14, 0, -0.04);
      _vmBox(handL, _vmGloveM, 0.022, 0.020, 0.036, 0.034, fy, fz + 0.028, -0.14, 0.25, 0);
    }
    // 拇指沿握把左侧、套筒下方向前指
    _vmBox(handL, _vmGloveM, 0.032, 0.036, 0.068, -0.049, 0.022, -0.032, 0.06, 0.02, 0.06);
    _vmBox(handL, _vmGlovePadM, 0.028, 0.028, 0.046, -0.042, 0.034, -0.077, 0.02, 0.18, 0);
    // 第 193 批：手枪左臂改从画面左下方斜入（原来手腕贴着底边，小臂/上臂全部掉出画面只剩半只手）
    _vmGripLimb(new THREE.Vector3(-0.050, -0.064, 0.042), new THREE.Vector3(-0.95, 0.08, -0.20).normalize(), 0.076, 0.068, 0.074, 0.068, 0.38);
  } else if (_supRoot.style === 'vgrip') {
    // 竖前握把：握把横截面约 ±gw，高约 0..0.115m（相对 handL 原点）
    const gw = Math.max(0.024, Math.min(_supRoot.hw, 0.040));
    const gh = 0.115;
    // 掌背贴握把左侧（加厚并外移，近镜头侧清楚可见）
    _vmBox(handL, _vmGloveM, 0.046, 0.096, 0.098, -gw - 0.032, gh * 0.52, 0.002, 0, 0, -0.05);
    _vmBox(handL, _vmGlovePadM, 0.014, 0.064, 0.074, -gw - 0.061, gh * 0.54, 0.002, 0, 0, -0.05);
    // 掌根收窄
    _vmBox(handL, _vmGloveM, 0.048, 0.050, 0.078, -gw - 0.025, gh * 0.25, 0.014, 0.08, 0, 0.08);
    // 四指自上而下排列，从掌背左侧绕前侧（-Z）横扣到右侧
    const ys = [0.100, 0.077, 0.054, 0.031];
    for (let f = 0; f < 4; f++) {
      const yi = ys[f];
      _vmBox(handL, _vmGlovePadM, 0.024, 0.022, 0.036, -gw - 0.007, yi, -gw + 0.004, 0, 0.35, 0);
      _vmBox(handL, _vmGlovePadM, gw * 2 + 0.018, 0.022, 0.024, 0, yi, -gw - 0.011, 0, 0, 0);
      _vmBox(handL, _vmGloveM, 0.022, 0.021, 0.036, gw + 0.007, yi, -gw + 0.007, 0, 0.35, 0);
    }
    // 拇指从上方向后绕住握把后侧
    _vmBox(handL, _vmGloveM, 0.030, 0.044, 0.050, -gw - 0.026, 0.078, gw + 0.006, -0.35, 0, -0.10);
    _vmBox(handL, _vmGlovePadM, 0.028, 0.040, 0.028, -gw - 0.009, 0.104, gw * 0.55, -0.20, 0, 0.05);
    _vmGripLimb(new THREE.Vector3(-gw - 0.027, 0.032, gw + 0.020), _foreDir.clone(), 0.088, 0.078, 0.086, 0.086, 0.40);
  } else if (_supRoot.style !== 'none') {
    // 长枪/霰弹枪：护木区段按真实包围盒贴合（未包围则用默认 0.115m）
    const gb = gun.userData.gripBox;
    let gw = Math.min(_supRoot.hw, 0.042), bottom = 0.008, top = 0.115;
    if (gb) {
      const hLy = handL.position.y;
      bottom = Math.max(0.002, (-0.02 + 1.35 * gb.minY) - hLy);
      top = (-0.02 + 1.35 * gb.maxY) - hLy;
      const gx = 1.35 * Math.max(Math.abs(gb.minX), Math.abs(gb.maxX));
      gw = Math.max(0.024, Math.min(0.044, gx));
    }
    if (top - bottom < 0.080) top = bottom + 0.080;
    const span = top - bottom;
    const palmH = Math.max(0.096, Math.min(0.122, span - 0.010));
    const palmY = top - palmH * 0.5 - 0.008;
    const palmBottom = palmY - palmH * 0.5;
    const heelH = Math.max(0.042, Math.min(0.064, (palmBottom - bottom) + 0.026));
    const heelY = bottom + heelH * 0.5;
    // 掌背（加厚外移，贴住护木左侧且向近镜头侧突出）
    _vmBox(handL, _vmGloveM, 0.050, palmH, 0.106, -gw - 0.033, palmY, 0.002, -0.03, 0, -0.06);
    // 手背防护垫（亮灰蓝，分层更清楚）
    _vmBox(handL, _vmGlovePadM, 0.014, palmH * 0.62, 0.080, -gw - 0.065, palmY + 0.004, 0.002, -0.03, 0, -0.06);
    // 掌根/大鱼际向手腕收窄
    _vmBox(handL, _vmGloveM, 0.050, heelH, 0.088, -gw - 0.026, heelY, 0.028, 0.08, 0, 0.08);
    // 拇指：沿护木左上侧前伸扣住（外移，形成清楚轮廓）
    _vmBox(handL, _vmGloveM, 0.034, 0.054, 0.042, -gw - 0.032, top - 0.082, -0.012, 0.14, 0.04, -0.16);
    _vmBox(handL, _vmGlovePadM, 0.030, 0.030, 0.072, -gw - 0.025, top - 0.037, -0.058, -0.10, 0.02, -0.05);
    // 四指：掌指关节跨过左上棱，指背横越顶面，指尖向下扣住右侧面
    const zs = [-0.039, -0.013, 0.013, 0.039];
    const topW = Math.min(0.108, gw * 2 + 0.020);
    for (let f = 0; f < 4; f++) {
      const zi = zs[f];
      _vmBox(handL, _vmGlovePadM, 0.044, 0.026, 0.023, -gw - 0.017, top - 0.007, zi, 0, 0, -0.55);
      _vmBox(handL, _vmGlovePadM, topW, 0.026, 0.022, 0.001, top + 0.017, zi, 0, 0, -0.04);
      _vmBox(handL, _vmGloveM, 0.024, 0.048, 0.021, gw + 0.006, top - 0.006, zi, 0, 0, 0.16);
      _vmBox(handL, _vmGloveM, 0.012, 0.012, 0.026, -gw + 0.032, top + 0.035, zi, 0, 0, 0);
    }
    // 腕口 + 小臂自左下斜入
    _vmGripLimb(new THREE.Vector3(-gw - 0.030, bottom + 0.012, 0.068), _foreDir.clone(), 0.094, 0.082, 0.090, 0.090, 0.44);
  } else {
    // 近战：第一人称左手不托枪，仅保留隐藏占位
    _vmBox(handL, _vmGloveM, 0.08, 0.08, 0.08, 0, -0.1, 0);
  }
  handL.userData.rig = _supRoot.style;
  handL.userData.hand = { palm: true, fingers: 4, thumb: 1, side: 'L' };
  root.userData.handL = handL; root.userData.handLY = _supRoot.y; root.userData.handLZ = _supRoot.z; root.userData.handLX = _supRoot.x;
  // 第 195 批：单手战术冲刺专用左手（自由手，半握拳 + 小臂前半截，无肘垫/上臂；原点在手掌中心，局部坐标按相机朝向建好）
  const sprintArmL = new THREE.Group(); sprintArmL.visible = false; sprintArmL.userData.sprintArm = true;
  {
    const _faDir = new THREE.Vector3(-0.62, -0.72, 0.32).normalize();
    const _faQ = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), _faDir);
    const _wX = 0.0, _wY = -0.050, _wZ = 0.006;
    // 手套腕口
    const _cuff = new THREE.Mesh(CH_BOX, _vmGloveM); _cuff.scale.set(0.080, 0.080, 0.070);
    _cuff.position.set(_wX + _faDir.x * 0.018, _wY + _faDir.y * 0.018, _wZ + _faDir.z * 0.018); _cuff.quaternion.copy(_faQ); sprintArmL.add(_cuff);
    // 小臂袖（只做前半截：从腕口向左下后方伸出画面，末端不再接肘垫/上臂）
    const _sl = new THREE.Mesh(CH_BOX, _vmSleeveM); _sl.scale.set(0.088, 0.088, 0.38);
    const _slC = 0.040 + 0.19;
    _sl.position.set(_wX + _faDir.x * _slC, _wY + _faDir.y * _slC, _wZ + _faDir.z * _slC); _sl.quaternion.copy(_faQ); sprintArmL.add(_sl);
    // 小臂束带（深色分段，增强织物层次）
    const _band = new THREE.Mesh(CH_BOX, _vmSleeveDkM); _band.scale.set(0.093, 0.093, 0.055);
    const _bC = 0.070 + 0.050;
    _band.position.set(_wX + _faDir.x * _bC, _wY + _faDir.y * _bC, _wZ + _faDir.z * _bC); _band.quaternion.copy(_faQ); sprintArmL.add(_band);
    // 手掌（手背朝向镜头 +Z）与手背护垫
    _vmBox(sprintArmL, _vmGloveM, 0.076, 0.092, 0.052, 0, 0.004, 0, 0, 0, 0.04);
    _vmBox(sprintArmL, _vmGlovePadM, 0.054, 0.058, 0.014, 0, 0.012, 0.030, 0, 0, 0.04);
    // 掌根/腕背连接
    _vmBox(sprintArmL, _vmGloveM, 0.062, 0.052, 0.062, 0, -0.050, 0.008, -0.12, 0, 0.04);
    // 四指半握拳：近节立起、中节前弯、末节回收（手背侧可见指节起伏）
    const _fx = [-0.0285, -0.0095, 0.0095, 0.0285];
    for (let f = 0; f < 4; f++) {
      const x = _fx[f], k = Math.abs(f - 1.5) * 0.006;
      _vmBox(sprintArmL, _vmGloveM, 0.017, 0.042, 0.050, x, 0.070 - k, -0.004, -0.35, 0, 0.04);
      _vmBox(sprintArmL, _vmGlovePadM, 0.017, 0.020, 0.044, x, 0.090 - k, -0.034, -0.85, 0, 0.04);
      _vmBox(sprintArmL, _vmGloveM, 0.016, 0.042, 0.020, x, 0.068 - k, -0.057, 0.35, 0, 0.04);
    }
    // 拇指（+X 靠近枪一侧，半屈贴掌前）
    _vmBox(sprintArmL, _vmGloveM, 0.028, 0.038, 0.050, 0.045, 0.010, -0.010, -0.20, 0.15, -0.28);
    _vmBox(sprintArmL, _vmGlovePadM, 0.024, 0.030, 0.034, 0.052, -0.014, -0.032, -0.25, 0.10, -0.20);
  }
  root.add(sprintArmL); root.userData.sprintArmL = sprintArmL;
  root.userData.handLStyle = _supRoot.style; root.userData.supportGrip = _supRoot;
  root.userData.handPalm = true; root.userData.hands = { left: true, right: true, palms: 2, fingers: 8, thumbs: 2 };
  // 枪口火光
  const flash = new THREE.Mesh(_vmFlashGeo,
    new THREE.MeshBasicMaterial({ color: 0xffd08a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  flash.position.copy(gun.userData.muzzle.position);
  gun.userData.muzzle.parent.add(flash);
  root.userData.flash = flash;
  // 第 175 批：手枪双手托握时枪身略抬高内收，让双手与握把完整进入画面
  // 第 193 批：手枪枪模再抬高 3.5cm，让左手腕/袖口完整入镜（原来左手在画面底边被截断，只露半只手看不到手臂）
  root.userData.basePos = _supRoot.style === 'pistol' ? new THREE.Vector3(0.205, -0.120, -0.40) : new THREE.Vector3(0.24, -0.2, -0.42);
  // 第 7 / 9 批：按瞄具类型调整开镜枪模位置 —— 镂空红点/全息/微红点/反射/竞速镜中心精确对到屏幕中心
  const _op = gun.userData.optic || 'iron';
  const _opDef = OPTICS[_op] || {};
  const _isOpen = !!_opDef.open;
  // 第 12 批：开镜位置由瞄具真实准点坐标反推 —— 准点精确落在相机中心轴上，子弹沿相机中心射出，做到「瞄哪打哪」
  const _sg = gun.userData.sight || new THREE.Vector3(0, 0, -0.25);
  const _adsZ = (_isOpen || _op === 'iron' || !_opDef.scoped) ? -0.42 : -0.34;
  root.userData.adsPos = new THREE.Vector3(-(gun.position.x + 1.35 * _sg.x), -(gun.position.y + 1.35 * _sg.y), _adsZ);
  root.userData.sight = _sg.clone();
  root.position.copy(root.userData.basePos);
  try { if (G.anisoDeep) G.anisoDeep(root); } catch (e) { }
  return root;
}

/* ================================================================
   第 9 批：确认击杀掉落物 —— 立体金属军牌（狗牌）+ 珠链 + 阵营色细边，替换旧红色方块
   ================================================================ */
function buildDogTagMesh(accentHex) {
  const grp = new THREE.Group();
  const steel = new THREE.MeshLambertMaterial({ color: 0xc9d0d8, emissive: 0x1e262e, emissiveIntensity: 0.45 });
  const steelDark = new THREE.MeshLambertMaterial({ color: 0x7e8892, emissive: 0x101418, emissiveIntensity: 0.35 });
  const gold = new THREE.MeshLambertMaterial({ color: 0xe6bf62, emissive: 0x3a2a08, emissiveIntensity: 0.55 });
  const accentM = new THREE.MeshBasicMaterial({ color: accentHex || 0x3ad7ff });
  // 底色轮廓（圆角金属牌）：外层深色描边 + 内层亮钢面
  const rim = new THREE.Mesh(CH_BOX, steelDark); rim.scale.set(0.33, 0.43, 0.035); grp.add(rim);
  const plate = new THREE.Mesh(CH_BOX, steel); plate.scale.set(0.285, 0.385, 0.05); plate.position.z = 0.012; grp.add(plate);
  const groove = new THREE.Mesh(CH_BOX, steelDark); groove.scale.set(0.235, 0.335, 0.008); groove.position.z = 0.04; grp.add(groove);
  const face = new THREE.Mesh(CH_BOX, steel); face.scale.set(0.215, 0.315, 0.012); face.position.z = 0.046; grp.add(face);
  // 军衔浮雕（三道金色 V 形条纹）
  for (let i = 0; i < 3; i++) {
    const w = 0.13 - i * 0.022;
    for (const sx of [-1, 1]) {
      const bar = new THREE.Mesh(CH_BOX, gold); bar.scale.set(w * 0.62, 0.028, 0.014);
      bar.position.set(sx * w * 0.28, 0.035 - i * 0.055 - 0.03, 0.056); bar.rotation.z = sx * 0.55; grp.add(bar);
    }
  }
  // 编号刻线 + 阵营色小铭条
  const stripe = new THREE.Mesh(CH_BOX, accentM); stripe.scale.set(0.15, 0.022, 0.012); stripe.position.set(0, -0.115, 0.056); grp.add(stripe);
  const line = new THREE.Mesh(CH_BOX, steelDark); line.scale.set(0.11, 0.012, 0.01); line.position.set(0, -0.148, 0.054); grp.add(line);
  // 顶部挂孔
  const hole = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.014, 6, 14), gold); hole.position.set(0, 0.228, 0.02); grp.add(hole);
  // 珠链：沿弧线排布的小金属珠 + 链环
  for (let i = 0; i < 9; i++) {
    const t = i / 8, ang = Math.PI * (0.12 + t * 0.78);
    const bx = Math.cos(ang) * 0.17 + t * 0.04, by = 0.27 + Math.sin(ang) * 0.14 - t * 0.01;
    const bead = new THREE.Mesh(i % 2 ? UNIT_SPH : new THREE.TorusGeometry(0.022, 0.009, 5, 10), i % 2 ? gold : steelDark);
    bead.scale.setScalar(i % 2 ? 0.052 : 1); bead.position.set(bx, by, 0.01); if (i % 2 === 0) bead.rotation.y = 0.6 + i * 0.4;
    grp.add(bead);
  }
  // 地面阵营色光环（提示可拾取）
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.022, 6, 22), new THREE.MeshBasicMaterial({ color: accentHex || 0x3ad7ff, transparent: true, opacity: 0.65 }));
  ring.rotation.x = Math.PI / 2; ring.position.y = -0.92; grp.add(ring);
  grp.userData._ring = ring;
  return grp;
}
G.buildDogTagMesh = buildDogTagMesh;
G.buildViewmodel = buildViewmodel;

/* ------------------------------ 小地图底图 ------------------------------ */
function mapTexture(map) {
  const px = 512;
  const cv = document.createElement('canvas'); cv.width = cv.height = px;
  const c = cv.getContext('2d');
  c.fillStyle = '#0b1216'; c.fillRect(0, 0, px, px);
  const k = px / map.size;
  // 地面网格
  c.strokeStyle = 'rgba(120,170,190,0.10)'; c.lineWidth = 1;
  for (let i = 0; i <= 8; i++) {
    const p = i / 8 * px;
    c.beginPath(); c.moveTo(p, 0); c.lineTo(p, px); c.stroke();
    c.beginPath(); c.moveTo(0, p); c.lineTo(px, p); c.stroke();
  }
  const cols = { wall: '#3a4a55', container: '#54636e', crate: '#4a4238', tree: '#2e4030', pillar: '#48515a', snow: '#7d8b96', cyl: '#465058', bag: '#5c5844', floor: '#20282e' };
  map.colliders.forEach(cl => {
    if (cl.top < 0.6) return;
    c.fillStyle = cols[cl.kind] || '#3a434c';
    if (cl.shape === 'cyl') { c.beginPath(); c.arc((cl.x + map.size / 2) * k, (cl.z + map.size / 2) * k, Math.max(1.2, cl.r * k), 0, TAU); c.fill(); }
    else c.fillRect((cl.x + map.size / 2 - cl.w / 2) * k, (cl.z + map.size / 2 - cl.d / 2) * k, cl.w * k, cl.d * k);
  });
  return cv;
}
G.mapTexture = mapTexture;

/* ================================================================
   第五批：5 张 96~104 米超大型地图布局
   ================================================================ */
/* ---------- 天际大都会（night，100 米）：四座摩天楼 + 中央广场 + 高架天桥 ---------- */
function layMegacity(B, S, R) {
  const glassA = 0x2a3550, glassB = 0x34284e, glassC = 0x223f4a, road = 0x2b2f36, neonC = 0x3ad7ff, neonP = 0xff3da6, neonY = 0xffc040;
  const neon = c => mat(c, { emissive: c, ei: 0.95 });
  // 中央广场（喷泉 + 环形步道）
  B.addBox(0, 2, 26, 34, 0.12, 0x3a414c, { kind: 'floor', noCollide: true });
  B.addCyl(0, 2, 3.4, 1.25, 0x56606c);
  B.addCyl(0, 2, 3.0, 0.3, neonC, { y: 1.25, noCollide: true });
  B.addCyl(0, 2, 0.55, 3.4, 0x6d7885, { noCollide: true });
  B.addCyl(0, 2, 1.1, 0.35, neonC, { y: 3.4, noCollide: true });
  // 四座摩天楼（避开主出生区与中心广场）
  const towers = [
    [-30, 2, 13, 12, 26, glassA, neonC], [30, 0, 13, 13, 22, glassB, neonP],
    [-13, -32, 15, 10, 24, glassC, neonY], [13, -31, 13, 10, 30, glassA, neonC]
  ];
  towers.forEach((t, i) => {
    const x = t[0], z = t[1], w = t[2], d = t[3], h = t[4];
    B.addBox(x, z, w, d, h, t[5], { kind: 'solid' });
    // 顶部退台 + 天线
    B.addBox(x, z, w * 0.66, d * 0.66, 3.2, 0x2c3440, { y: h, noCollide: true });
    B.addCyl(x, z, 0.28, 6, 0x77808a, { y: h + 3, noCollide: true });
    // 霓虹灯带（四面）
    for (let f = 0; f < 4; f++) {
      const m = new THREE.Mesh(UNIT_BOX, neon(t[6])); const yy = 4 + (i % 2) * 2;
      if (f < 2) m.scale.set(w * 0.86, 0.34, 0.16); else m.scale.set(0.16, 0.34, d * 0.86);
      m.position.set(x + (f < 2 ? 0 : (f === 2 ? -w / 2 - 0.08 : w / 2 + 0.08)), yy, z + (f < 2 ? (f === 0 ? -d / 2 - 0.08 : d / 2 + 0.08) : 0));
      B.group.add(m);
    }
    // 底层入口雨棚
    const aw = new THREE.Mesh(UNIT_BOX, neon(0x9fe8ff)); aw.scale.set(w * 0.4, 0.22, 1.6);
    aw.position.set(x, 4.2, z + (i < 2 ? d / 2 + 0.9 : 0)); B.group.add(aw);
  });
  // 空中玻璃天桥（装饰，横跨中央大道）
  [[-19.5, 2, 9, 2.2], [19.5, 0, 9, 2.2]].forEach(q => {
    B.addBox(q[0], q[1], q[2], q[3], 1.4, 0x3d5870, { y: 8.5, noCollide: true, kind: 'floor' });
    const e1 = new THREE.Mesh(UNIT_BOX, neon(neonC)); e1.scale.set(q[2], 0.14, 0.18); e1.position.set(q[0], 8.6, q[1] - q[3] / 2); B.group.add(e1);
    const e2 = new THREE.Mesh(UNIT_BOX, neon(neonP)); e2.scale.set(q[2], 0.14, 0.18); e2.position.set(q[0], 8.6, q[1] + q[3] / 2); B.group.add(e2);
  });
  // 公交 / 出租车掩体（车身横在街心）
  const cars = [[-18, 22, 2.4, 6.8, 0x2f8f9a], [18, -18, 2.4, 6.8, 0xd9a63a], [0, 26, 7.0, 2.4, 0x9a3a4a], [0, -20, 7.0, 2.4, 0x3a6a9a], [-34, -18, 6.8, 2.4, 0x3c8a5a], [34, 26, 6.8, 2.4, 0x7a6a9a]];
  cars.forEach(c => {
    B.addBox(c[0], c[1], c[2], c[3], 1.25, c[4], { kind: 'crate' });
    B.addBox(c[0], c[1], c[2] * 0.86, c[3] * 0.86, 0.85, 0x1b2026, { y: 1.25, noCollide: true });
  });
  // 街灯
  const lamps = [[-9, -12], [9, -12], [-9, 16], [9, 16], [-24, -8], [24, -8], [-24, 16], [24, 16], [0, -34], [0, 40], [-40, 6], [40, 8]];
  lamps.forEach((l, i) => {
    B.addCyl(l[0], l[1], 0.2, 5.2, 0x1e232a);
    const m = new THREE.Mesh(UNIT_BOX, neon(i % 2 ? neonC : neonY)); m.scale.set(1.15, 0.22, 1.15); m.position.set(l[0], 5.3, l[1]); B.group.add(m);
  });
  // 霓虹广告牌
  [[-12, 40, 8, 2.4, neonP], [12, 40, 8, 2.4, neonC], [-42, -26, 2.4, 7, neonY], [42, -30, 2.4, 7, neonC]].forEach(q => {
    const m = new THREE.Mesh(UNIT_BOX, neon(q[4])); m.scale.set(q[2], q[3], 0.3); m.position.set(q[0], 6.2, q[1]); B.group.add(m);
  });
  // 街边报亭与掩体
  [[-22, 12], [22, 14], [-22, -24], [22, -10]].forEach(p => B.addBox(p[0], p[1], 3.6, 2.8, 2.8, 0x3a4350, { kind: 'crate' }));
  // 街边货箱 / 沙袋：四条大街与广场外沿固定点位（落位检测，不压摩天楼 / 车辆 / 喷泉）
  const megaCrates = [[-14, 24], [14, 24], [-14, -22], [14, -22], [-24, 6], [24, 4], [-36, -8], [36, -4], [-8, 34], [8, -36], [-44, 16], [44, 20]];
  for (let i = 0; i < megaCrates.length; i++) B.tryCrate(megaCrates[i][0], megaCrates[i][1], 2.2, 1.9, i % 3 ? 0x3a4350 : 0x4a3f5a);
  const megaBags = [[-10, 20, 5, false], [10, 20, 5, false], [-10, -22, 5, false], [10, -22, 5, false], [-20, -10, 5, true], [20, 10, 5, true], [-2, 36, 5, false], [2, -36, 5, false]];
  for (const b of megaBags) B.trySandbag(b[0], b[1], b[2], 1.15, b[3]);
}

/* ---------- 赤金大峡谷（desert，104 米）：岩台 + 干涸河道 + 吊桥 + 风蚀拱门 ---------- */
function layCanyon(B, S, R) {
  const rock1 = 0xb5723f, rock2 = 0x9a5c34, rock3 = 0xcc8a52, sand = 0xdcb784, wood = 0x7a5636, dark = 0x5c3a22;
  // 干涸河道（浅色沙带，横贯东西）
  B.addBox(0, 20, S - 12, 9, 0.06, 0xe6c896, { kind: 'floor', noCollide: true });
  B.addBox(0, 20, S - 12, 0.5, 0.12, 0xb89a6a, { y: 0.02, noCollide: true });
  // 两侧峡谷岩壁（留缺口形成峡口）
  const wallZ = (x, z1, z2, h, th, c) => B.addWallZ(z1, z2, x, h, th, c || rock1);
  wallZ(-14, -46, -10, 6.2, 3.2, rock1); wallZ(-14, -2, 30, 7.0, 3.4, rock2); wallZ(-14, 38, 48, 5.6, 3.0, rock1);
  wallZ(14, -46, -26, 6.4, 3.2, rock2); wallZ(14, -18, 12, 7.2, 3.4, rock1); wallZ(14, 20, 34, 6.0, 3.0, rock3); wallZ(14, 42, 48, 5.4, 3.0, rock2);
  // 岩台（大块方山，高低错落）
  [[-32, -4, 17, 13, 8, rock2], [31, -2, 16, 13, 9, rock1], [-30, -33, 16, 12, 7, rock3], [30, 45, 16, 8, 6, rock2], [-34, 43, 18, 10, 7, rock1], [36, -38, 14, 9, 8, rock3]].forEach(q => {
    B.addBox(q[0], q[1], q[2], q[3], q[4], q[5], { kind: 'solid' });
    B.addBox(q[0], q[1], q[2] * 0.7, q[3] * 0.7, 1.6, rock3, { y: q[4], noCollide: true });
  });
  // 吊桥：连接两侧高台（装饰可见，桥头立柱 + 桥板 + 绳索）
  const ropeBridge = (x1, z1, x2, z2, y) => {
    const cx = (x1 + x2) / 2, cz = (z1 + z2) / 2, len = Math.hypot(x2 - x1, z2 - z1), ang = Math.atan2(x2 - x1, z2 - z1);
    const deck = new THREE.Mesh(UNIT_BOX, mat(wood)); deck.scale.set(2.2, 0.22, len); deck.position.set(cx, y, cz); deck.rotation.y = ang; B.group.add(deck);
    for (const side of [-1, 1]) {
      const rope = new THREE.Mesh(UNIT_BOX, mat(dark)); rope.scale.set(0.12, 0.12, len); rope.position.set(cx + Math.cos(ang) * side * 1.1, y + 1.15, cz - Math.sin(ang) * side * 1.1); rope.rotation.y = ang; B.group.add(rope);
    }
    [[x1, z1], [x2, z2]].forEach(p => { B.addCyl(p[0], p[1], 0.28, y + 1.8, dark); });
    for (let i = 1; i < 6; i++) {
      const t = i / 6;
      B.addCyl(x1 + (x2 - x1) * t, z1 + (z2 - z1) * t, 0.14, y + 1.2, dark, { noCollide: true });
    }
  };
  ropeBridge(-24, -30, -24, 43, 6.4);
  ropeBridge(24, 42, 24, -37, 6.8);
  // 木栈桥（可通行坡道造型，贴近河面）
  B.addBox(0, 20, 10, 3.4, 0.3, wood, { noCollide: true });
  for (let i = -2; i <= 2; i++) B.addCyl(i * 2.2, 17.9, 0.16, 1.6, dark, { noCollide: true });
  // 风蚀拱门（东西各一座，双柱 + 顶梁，可穿行）
  const arch = (x, z, w, h, rot) => {
    if (rot) { B.addBox(x, z - w / 2, 2.4, 2.4, h, rock1); B.addBox(x, z + w / 2, 2.4, 2.4, h, rock1); B.addBox(x, z, 3.0, w + 2.6, 1.6, rock3, { y: h, noCollide: true }); }
    else { B.addBox(x - w / 2, z, 2.4, 2.4, h, rock1); B.addBox(x + w / 2, z, 2.4, 2.4, h, rock1); B.addBox(x, z, w + 2.6, 3.0, 1.6, rock3, { y: h, noCollide: true }); }
  };
  arch(0, -40, 6.5, 5.6, false);
  arch(0, 42, 6.5, 5.8, false);
  arch(-40, 18, 6.0, 5.2, true);
  arch(40, 16, 6.0, 5.4, true);
  // 第 22 批：南北峡口各建一栋土坯驿站（带门洞 / 窗洞 / 平顶，避开风蚀拱门与河谷）
  if (B.rectFree(0, -30, 8.4, 6, 1.3)) B.addBuilding({ x: 0, z: -30, w: 8.4, d: 6, h: 4.6, color: 0xb5723f, roof: 0x6e4a2c, floor: 0x9a6a44, doors: { n: true, s: true }, winW: 2.0 });
  if (B.rectFree(0, 34, 8, 5.6, 1.3)) B.addBuilding({ x: 0, z: 34, w: 8, d: 5.6, h: 4.2, color: 0xc08a54, roof: 0x6e4a2c, floor: 0x9a6a44, doors: { s: true, e: true }, winW: 2.0 });
  // 岩石掩体与巨石：峡谷两侧台地边缘固定点位（避开河道 z≈20 与岩台，落位检测）
  const canyonRocks = [[-20, -36, 3.2, 2.8, 2.0], [20, -36, 3.0, 2.4, 1.8], [-4, -32, 2.8, 2.2, 2.2], [4, -22, 2.8, 2.6, 1.8],
    [-20, 6, 3.0, 2.4, 2.0], [20, 4, 3.2, 2.4, 2.2], [-4, 32, 3.0, 2.6, 1.8], [4, 36, 2.8, 2.4, 2.0],
    [-38, 6, 3.0, 2.4, 2.2], [38, 4, 2.8, 2.4, 1.8], [-22, 32, 3.2, 2.4, 2.0], [22, 34, 2.8, 2.4, 2.0]];
  for (let i = 0; i < canyonRocks.length; i++) { const r = canyonRocks[i]; if (B.rectFree(r[0], r[1], r[2], r[3], 1.2)) B.addBox(r[0], r[1], r[2], r[3], r[4], i % 3 ? rock1 : rock2, { kind: 'solid' }); }
  const canyonBoulders = [[-24, -14, 1.5], [24, -12, 1.6], [-26, 40, 1.5], [26, 40, 1.4], [-42, -14, 1.6], [42, -18, 1.4], [-6, -44, 1.4], [6, 44, 1.3]];
  for (const b of canyonBoulders) B.tryCyl(b[0], b[1], b[2], 2.4, rock3);
  // 废旧矿场木屋（西北）
  B.addRoom(-33, -20, 11, 9, 4.4, wood, { s: true, e: true }, 0.6);
  B.addBox(-33, -20, 11.8, 9.8, 0.3, dark, { y: 4.4, noCollide: true });
  B.addCrate(-35, -21, 1.8, 1.6, dark); B.addCrate(-31, -18, 1.8, 1.6, dark);
  // 仙人掌：沿峡谷通道固定点位（圆柱碰撞 + 无碰撞分枝）
  const cacti = [[-8, -38], [8, -30], [-8, -16], [8, -6], [-8, 12], [8, 28], [-8, 40], [30, 18], [-30, 18], [0, 44]];
  for (const c of cacti) {
    if (!B.rectFree(c[0], c[1], 0.6, 0.6, 1.2)) continue;
    B.addCyl(c[0], c[1], 0.2, 2.6, 0x4a7a4a, { kind: 'tree' });
    B.addCyl(c[0] + 0.5, c[1], 0.14, 1.2, 0x4a7a4a, { noCollide: true, y: 1.2 });
  }
  const canyonBags = [[-6, -38, 5, false], [6, -38, 5, false], [-18, 20, 5, true], [18, 20, 5, true], [-6, 44, 5, false], [6, 44, 5, false]];
  for (const b of canyonBags) B.trySandbag(b[0], b[1], b[2], 1.2, b[3]);
}

/* ---------- 极地军港（snow，98 米）：破冰船 + 仓库 + 集装箱 + 吊机 ---------- */
function layArcticport(B, S, R) {
  const snow = 0xe2ebf1, ice = 0xbcd8e6, steel = 0x5d6a74, red = 0x8a3a3a, blu = 0x2f5a7a, gre = 0x3a6a5a, whe = 0xd8dee2, dk = 0x2c343c;
  // 破冰船（北侧停泊，船体 + 舰桥 + 桅杆 + 烟囱）
  const bx = 0, bz = 36;
  B.addBox(bx, bz, 32, 9.5, 5.2, red, { kind: 'solid' });
  B.addBox(bx, bz, 32.4, 9.9, 0.5, 0xe8eef2, { y: 5.2, noCollide: true });
  const bow = new THREE.Mesh(UNIT_CONE, mat(red)); bow.rotation.set(0, 0, -Math.PI / 2); bow.scale.set(9.5, 7, 5.2); bow.position.set(-19.5, 2.6, bz); B.group.add(bow);
  // 第 21 批：破冰船船艏锥体补碰撞（此前可穿过船头）—— 三段内切圆台贴合船艏弧面，不产生空气墙
  B.addColCyl(-21.4, bz, 1.5, 3.6, 'solid'); B.addColCyl(-19.9, bz, 0.9, 4.2, 'solid'); B.addColCyl(-18.6, bz, 0.55, 3.6, 'solid');
  B.addBox(bx - 2, bz, 11, 6.4, 4.2, whe, { y: 5.2, kind: 'solid' });
  B.addBox(bx - 2, bz, 11.8, 7.0, 0.4, blu, { y: 9.4, noCollide: true });
  B.addBox(bx - 2, bz - 3.3, 9, 0.2, 0.9, 0x1b2a3a, { y: 7.4, noCollide: true });
  B.addCyl(bx + 7, bz, 0.4, 6.5, whe, { y: 5.2, noCollide: true });
  B.addCyl(bx + 3, bz, 1.25, 3.4, dk, { y: 5.2, noCollide: true });
  B.addBox(bx - 9, bz, 2.6, 4.6, 2.6, 0xd9a63a, { y: 5.2, noCollide: true });
  // 栈桥（连接码头与船）
  B.addBox(0, 28.4, 9, 6.5, 0.9, 0x7a6a58, { kind: 'floor' });
  for (let i = 0; i < 4; i++) { B.addCyl(-3.6, 26 + i * 2.2, 0.26, 2.2, dk); B.addCyl(3.6, 26 + i * 2.2, 0.26, 2.2, dk); }
  // 两座大仓库（西 / 东）
  B.addRoom(-31, -8, 18, 22, 8.4, steel, { n: true, s: true, e: true }, 0.8);
  B.addBox(-31, -8, 18.6, 22.6, 0.5, 0x4a5660, { y: 8.4, noCollide: true });
  B.addRoom(-31, -8, 15.6, 2.2, 2.6, whe, { n: false, s: false }, 0.4);
  for (let i = 0; i < 4; i++) B.addCrate(-35 + (i % 2) * 7, -16 + Math.floor(i / 2) * 12, 2.2, 2.0, 0x7a6a4a);
  B.addRoom(31, -8, 16, 20, 7.4, 0x4a5a66, { n: true, s: true, w: true }, 0.8);
  B.addBox(31, -8, 16.6, 20.6, 0.5, 0x3c4852, { y: 7.4, noCollide: true });
  B.addRoom(31, -8, 13.6, 2.2, 2.4, blu, { n: false, s: false }, 0.4);
  for (let i = 0; i < 4; i++) B.addCrate(27 + (i % 2) * 7, -14 + Math.floor(i / 2) * 10, 2.0, 1.9, 0x5a6a7a);
  // 集装箱堆场（成列带通道，部分上下叠放）
  const cols = [0x2f5a7a, 0x8a3a3a, 0x3a6a5a, 0xd0a03a, 0x6a4a7a];
  for (let r = -3; r <= 2; r++) {
    for (const side of [-1, 1]) {
      const x = side * (15 + (r % 2 ? 2.2 : 0)), z = r * 9.4 + (side > 0 ? 2 : 0);
      B.addContainer(x, z, 3.2, 8.2, 2.9, cols[(r + (side > 0 ? 2 : 0) + 5) % 5]);
      if ((r + (side > 0 ? 1 : 0)) % 3 === 0) B.addContainer(x, z, 3.2, 8.2, 2.9, cols[(r + 2 + 5) % 5], { y: 2.9, noCollide: true });
    }
  }
  // 岸桥吊机 ×2（巨型门架 + 横梁 + 吊臂）
  const crane = (x, z, ang) => {
    const col = 0xe0b03a;
    B.addBox(x - 4, z, 1.2, 1.2, 14, col); B.addBox(x + 4, z, 1.2, 1.2, 14, col);
    B.addBox(x, z, 9.6, 1.6, 1.2, col, { y: 14, noCollide: true });
    B.addBox(x, z, 1.2, 26, 1.2, col, { y: 14, noCollide: true });
    B.addBox(x, z - 12, 0.7, 0.7, 9, dk, { y: 5, noCollide: true });
    B.addBox(x, z + 10, 3.4, 1.4, 1.4, 0x55606a, { y: 9.6, noCollide: true });
  };
  crane(-20, 14, 0); crane(20, 16, 0);
  // 灯塔（西南角高塔）
  B.addCyl(-40, 36, 2.6, 15, whe);
  B.addCyl(-40, 36, 3.0, 2.2, 0xd9a63a, { y: 15, noCollide: true });
  const lamp = new THREE.Mesh(UNIT_BOX, mat(0xfff0a0, { emissive: 0xffe27a, ei: 1.0 })); lamp.scale.set(2.2, 1.8, 2.2); lamp.position.set(-40, 18.2, 36); B.group.add(lamp);
  // 冰面（东侧冻结水域与浮冰）：浮冰固定 6 块成列
  B.addBox(38, 22, 16, 30, 0.08, ice, { kind: 'floor', noCollide: true });
  const iceBlocks = [[33, 12, 3.4, 3.0, 1.2], [41, 14, 3.0, 3.2, 1.0], [34, 22, 3.6, 3.0, 1.4], [42, 26, 3.2, 3.0, 1.2], [34, 32, 3.0, 3.2, 1.0], [41, 34, 3.4, 3.0, 1.3]];
  for (const b of iceBlocks) if (B.rectFree(b[0], b[1], b[2], b[3], 1.2)) B.addBox(b[0], b[1], b[2], b[3], b[4], 0xa8cfe0, { kind: 'snow' });
  // 雪堆、掩体、油桶：码头外圈与仓库前沿固定点位（落位检测）
  const arcSnow = [[-0.4, -0.2, 5, 2.6, 1.5], [0.4, -0.22, 5, 2.6, 1.5], [-0.42, 0.22, 4.5, 2.4, 1.4], [0.42, 0.22, 4.5, 2.4, 1.4],
    [-0.2, 0.07, 4.5, 2.4, 1.4], [0.2, 0.07, 4.5, 2.4, 1.4], [-0.06, 0.08, 4.5, 2.4, 1.4], [0.06, 0.08, 4.5, 2.4, 1.4], [-0.3, 0.44, 4.5, 2.4, 1.4], [0.3, 0.44, 4.5, 2.4, 1.4]];
  for (const w of arcSnow) if (B.rectFree(w[0] * S, w[1] * S, w[2], w[3], 1.4)) B.addBox(w[0] * S, w[1] * S, w[2], w[3], w[4], snow, { kind: 'snow' });
  const arcBarrels = [[-0.42, -0.06, 0.56], [-0.42, 0.02, 0.56], [0.42, -0.08, 0.56], [0.42, 0.0, 0.56], [-0.24, -0.2, 0.56], [0.24, -0.2, 0.56], [-0.04, 0.2, 0.56], [0.04, 0.2, 0.56]];
  for (let i = 0; i < arcBarrels.length; i++) { const b = arcBarrels[i]; B.tryCyl(b[0] * S, b[1] * S, b[2], 1.25, i % 3 ? 0x3a6a8a : 0x9a4a3a); }
  const arcBags = [[-0.26, 0.1, 5, false], [0.26, 0.1, 5, false], [-0.08, 0.26, 5, false], [0.08, 0.26, 5, false], [-0.42, 0.1, 4.5, true], [0.42, 0.1, 4.5, true], [-0.14, -0.36, 4.5, false], [0.14, -0.36, 4.5, false]];
  for (const b of arcBags) B.trySandbag(b[0] * S, b[1] * S, b[2], 1.15, b[3]);
  // 两座通信塔（雪地标志物）
  [[-12, -34], [38, -30]].forEach(p => { B.addCyl(p[0], p[1], 0.35, 9, dk); B.addBox(p[0], p[1], 2.2, 2.2, 0.25, 0xd9a63a, { y: 8.8, noCollide: true }); });
}

/* ---------- 火山基地（factory，102 米）：科研穹顶 + 管道长廊 + 熔岩沟 + 火山锥 ---------- */
function layVolcano(B, S, R) {
  const bas = 0x3c3a3c, rock = 0x2e2a2a, hot = 0x5a3a30, steel = 0x596066, pipeC = 0x8a5a3a, glow = 0xff7a2a, glowY = 0xffc040, wh = 0xb8bcc0;
  const hotM = c => mat(c, { emissive: c, ei: 0.95 });
  // 南侧火山口（大型锥体装饰 + 熔岩湖）—— 第 22 批：中心由 z=40 北移到 z=31，锥底 r17 落在南边界墙内（此前锥体穿出边界墙 6m）
  B.addCone(0, 31, 17, 13, 0x3a2c2a, 0);
  // 第 21 批：火山锥此前完全没有碰撞（人机 / 子弹 / 玩家都能穿过山体）。用多层内切圆台逼近圆锥，全部包在可视山体内，不会产生空气墙
  [[15, 1.4], [12, 3.7], [9.2, 5.9], [6.3, 8.2], [3.2, 10.6]].forEach(q => B.addColCyl(0, 31, q[0], q[1], 'solid'));
  B.addCyl(0, 31, 5.2, 13.4, glow, { noCollide: true });
  B.addCyl(0, 31, 4.0, 13.8, glowY, { noCollide: true });
  B.addCone(0, 31, 18, 1.0, 0x2a2220, 12.6);
  // 熔岩沟：两条发光沟壑（东西各一），上架钢板桥
  for (const sx of [-11, 11]) {
    B.addBox(sx, -2, 2.4, 44, 0.1, glow, { kind: 'floor', noCollide: true });
    const core = new THREE.Mesh(UNIT_BOX, hotM(glowY)); core.scale.set(0.9, 0.06, 42); core.position.set(sx, 0.12, -2); B.group.add(core);
    for (const z of [-18, -4, 10]) {
      B.addBox(sx, z, 4.2, 3.0, 0.28, steel, { kind: 'floor', y: 0.14 });
      B.addBox(sx, z - 1.55, 4.2, 0.22, 0.7, pipeC, { y: 0.36, noCollide: true });
      B.addBox(sx, z + 1.55, 4.2, 0.22, 0.7, pipeC, { y: 0.36, noCollide: true });
    }
    for (let i = 0; i < 6; i++) B.addBox(sx + (i % 2 ? 1.9 : -1.9), -22 + i * 7.6, 1.2, 1.8, i % 2 ? 0.8 : 1.0, rock, { kind: 'solid' });
  }
  // 中央科研穹顶
  B.addCyl(0, 2, 8.2, 4.8, wh);
  B.addCyl(0, 2, 8.6, 0.8, steel, { y: 4.8, noCollide: true });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 10), mat(0x8a9aa8)); dome.scale.set(8.0, 3.2, 8.0); dome.position.set(0, 4.8, 2); B.group.add(dome);
  // 穹顶四向门廊
  [[0, 8.2], [0, -8.2], [-8.2, 0], [8.2, 0]].forEach((p, i) => {
    const m = new THREE.Mesh(UNIT_BOX, hotM(0x3ad7ff)); m.scale.set(i < 2 ? 4.2 : 0.25, 2.6, i < 2 ? 0.25 : 4.2); m.position.set(p[0] === 0 ? 0 : p[0] + Math.sign(p[0]) * 0.1, 2.6, p[1] === 0 ? 2 : 2 + p[1] + Math.sign(p[1]) * 0.1); B.group.add(m);
  });
  // 实验楼 A（西北，带内部隔间与掩体）
  B.addRoom(-29, -18, 16, 11, 6, steel, { n: true, s: true, e: true }, 0.8);
  B.addBox(-29, -18, 16.6, 11.6, 0.5, 0x444c54, { y: 6, noCollide: true });
  B.addBox(-32, -18, 2.2, 1.0, 2.8, wh, { kind: 'crate' }); B.addBox(-26, -15, 2.2, 1.0, 2.8, wh, { kind: 'crate' });
  // 实验楼 B（东北）
  B.addRoom(29, -20, 15, 11, 5.6, 0x4a545c, { n: true, s: true, w: true }, 0.8);
  B.addBox(29, -20, 15.6, 11.6, 0.5, 0x3e464e, { y: 5.6, noCollide: true });
  B.addCrate(27, -22, 2.0, 2.2, pipeC); B.addCrate(32, -18, 2.0, 2.2, 0x5a6068);
  // 冷却塔（西南 / 东侧）
  B.addCyl(-32, 30, 4.2, 11, 0x9aa2a8); B.addCyl(-32, 30, 3.6, 1.2, 0x7a8288, { y: 11, noCollide: true });
  B.addCyl(34, 20, 3.6, 9.5, 0x9aa2a8); B.addCyl(34, 20, 3.1, 1.1, 0x7a8288, { y: 9.5, noCollide: true });
  // 高架管道长廊（东西向主管道 + 支架 + 低矮管道掩体）
  [-20, 20].forEach(x => { B.addCyl(x, -8, 0.42, 3.8, steel); B.addCyl(x, -30, 0.42, 3.8, steel); });
  const mainPipe = new THREE.Mesh(UNIT_CYL, mat(pipeC)); mainPipe.rotation.z = Math.PI / 2; mainPipe.scale.set(1.5, 44, 1.5); mainPipe.position.set(0, 4.2, -8); B.group.add(mainPipe);
  const mainPipe2 = new THREE.Mesh(UNIT_CYL, mat(0x6a7a6a)); mainPipe2.rotation.z = Math.PI / 2; mainPipe2.scale.set(1.1, 40, 1.1); mainPipe2.position.set(0, 4.4, -30); B.group.add(mainPipe2);
  [-19, -7, 7, 19].forEach(x => B.addCyl(x, -8, 0.42, 4.2, steel));
  [-17, 0, 17].forEach(x => B.addCyl(x, -30, 0.42, 4.2, steel));
  // 控制中心（中央偏北，小楼）
  B.addRoom(0, -26, 13, 9, 4.6, wh, { s: true, w: true, e: true }, 0.7);
  B.addBox(0, -26, 13.6, 9.6, 0.4, 0x3e464e, { y: 4.6, noCollide: true });
  // 岩块、储罐、矿石车：基地外圈固定点位（落位检测，不压实验楼 / 冷却塔 / 熔岩沟）
  const volRocks = [[-0.3, 0.02, 3.2, 2.6, 2.0], [0.3, 0.02, 3.2, 2.6, 2.0], [-0.24, 0.42, 3.0, 2.6, 1.8], [0.24, 0.42, 3.0, 2.6, 2.0],
    [-0.42, 0.12, 2.6, 2.4, 1.8], [0.42, 0.12, 2.6, 2.4, 1.8], [-0.4, -0.32, 2.8, 2.4, 2.0], [0.4, -0.34, 2.8, 2.4, 1.8], [-0.3, -0.08, 2.6, 2.2, 1.8], [0.3, -0.08, 2.6, 2.2, 1.8]];
  for (let i = 0; i < volRocks.length; i++) { const r = volRocks[i]; if (B.rectFree(r[0] * S, r[1] * S, r[2], r[3], 1.3)) B.addBox(r[0] * S, r[1] * S, r[2], r[3], r[4], i % 2 ? rock : hot, { kind: 'solid' }); }
  const volBarrels = [[-0.42, 0.26, 1.1], [0.42, 0.26, 1.1], [-0.42, -0.04, 1.0], [0.42, -0.04, 1.0], [-0.16, 0.36, 1.1], [0.16, 0.36, 1.0], [-0.34, 0.4, 1.0], [0.34, 0.4, 1.1]];
  for (let i = 0; i < volBarrels.length; i++) { const b = volBarrels[i]; B.tryCyl(b[0] * S, b[1] * S, b[2], 2.4, i % 3 ? pipeC : glow); }
  const volBags = [[-0.08, -0.36, 5, false], [0.08, -0.36, 5, false], [-0.26, 0.34, 5, false], [0.26, 0.34, 5, false], [-0.4, -0.1, 4.5, true], [0.4, -0.12, 4.5, true], [-0.2, 0.0, 4.5, false], [0.2, 0.0, 4.5, false]];
  for (const b of volBags) B.trySandbag(b[0] * S, b[1] * S, b[2], 1.15, b[3]);
}

/* ---------- 钢铁要塞（factory，100 米）：外城墙四门 + 四角炮楼 + 中央内堡 ---------- */
function layFortress(B, S, R) {
  const wallC = 0x6a6f73, wallD = 0x4e5459, keepC = 0x5d6469, steel = 0x3d454c, rust = 0x7a4a34, sand = 0x9a8a64, yel = 0xc2a13c;
  // 外城墙：方形城圈 R=32，四向各留 8 米城门
  const FR = 32, H = 6.4, T = 2.4, gate = 4.6, gw = gate + 1.65;
  // 第 22 批：城墙止于门楼塔柱外缘（gw），与门楼不再大块重叠
  B.addWallX(-FR, -gw, -FR, H, T, wallC); B.addWallX(gw, FR, -FR, H, T, wallC);
  B.addWallX(-FR, -gw, FR, H, T, wallC); B.addWallX(gw, FR, FR, H, T, wallC);
  B.addWallZ(-FR, -gw, -FR, H, T, wallC); B.addWallZ(gw, FR, -FR, H, T, wallC);
  B.addWallZ(-FR, -gw, FR, H, T, wallC); B.addWallZ(gw, FR, FR, H, T, wallC);
  // 城墙垛口（装饰）+ 墙顶走道沿
  for (const s of [-1, 1]) {
    B.addBox(0, s * FR, FR * 2, T + 0.5, 0.3, wallD, { y: H, noCollide: true });
    B.addBox(s * FR, 0, T + 0.5, FR * 2, 0.3, wallD, { y: H, noCollide: true });
  }
  // 门楼（城门两侧加高塔柱 + 门楣横梁）
  [[0, -FR, true], [0, FR, true], [-FR, 0, false], [FR, 0, false]].forEach(g => {
    const horiz = g[2];
    if (horiz) {
      B.addBox(g[0] - gate - 0.8, g[1], 1.8, T + 1.2, H + 2.4, wallD); B.addBox(g[0] + gate + 0.8, g[1], 1.8, T + 1.2, H + 2.4, wallD);
      B.addBox(g[0], g[1], gate * 2 + 1.6, T + 1.0, 1.6, wallD, { y: H + 2.4, noCollide: true });
      B.addBox(g[0], g[1], 3.2, 0.3, 1.2, yel, { y: H + 4.0, noCollide: true });
    } else {
      B.addBox(g[0], g[1] - gate - 0.8, T + 1.2, 1.8, H + 2.4, wallD); B.addBox(g[0], g[1] + gate + 0.8, T + 1.2, 1.8, H + 2.4, wallD);
      B.addBox(g[0], g[1], T + 1.0, gate * 2 + 1.6, 1.6, wallD, { y: H + 2.4, noCollide: true });
      B.addBox(g[0], g[1], 0.3, 3.2, 1.2, yel, { y: H + 4.0, noCollide: true });
    }
  });
  // 四角炮楼
  [[-FR, -FR], [FR, -FR], [-FR, FR], [FR, FR]].forEach(p => {
    B.addCyl(p[0], p[1], 3.4, 10.5, wallD);
    B.addCyl(p[0], p[1], 4.0, 1.2, wallC, { y: 10.5, noCollide: true });
    B.addBox(p[0], p[1], 4.6, 4.6, 0.5, steel, { y: 11.7, noCollide: true });
    const sl = new THREE.Mesh(UNIT_BOX, mat(0xffe27a, { emissive: 0xffd24a, ei: 0.9 })); sl.scale.set(0.9, 0.7, 0.3); sl.position.set(p[0], 8.5, p[1] + (p[1] < 0 ? -3.45 : 3.45)); B.group.add(sl);
  });
  // 中央内堡（四方开门，内部立柱大厅）
  B.addRoom(0, 0, 24, 19, 8, keepC, { n: true, s: true, e: true, w: true }, 1.1);
  B.addBox(0, 0, 25, 20, 0.5, steel, { y: 8, noCollide: true });
  B.addBox(0, 0, 24, 19, 0.16, 0x4a5258, { kind: 'floor', noCollide: true });
  [[-7, -4.5], [7, -4.5], [-7, 4.5], [7, 4.5]].forEach(p => B.addPillar(p[0], p[1], 0.9, 8));
  B.addCrate(-3.4, 0, 2.2, 2.0, rust); B.addCrate(3.4, 0, 2.2, 2.0, rust);
  B.addSandbag(0, -3, 5.0, 1.3, false); B.addSandbag(0, 3, 5.0, 1.3, false);
  // 内堡顶部信号塔
  B.addCyl(0, 0, 0.5, 6, steel, { y: 8.5, noCollide: true });
  const beacon = new THREE.Mesh(UNIT_BOX, mat(0xff5a4a, { emissive: 0xff3a2a, ei: 1.0 })); beacon.scale.set(1.1, 0.9, 1.1); beacon.position.set(0, 14.8, 0); B.group.add(beacon);
  // 瓮城隔墙（内堡与外墙之间的矮掩体墙，留出环形通道）
  [[-15, 15, 11, true], [15, -15, 11, true], [-15, -15, 9, false], [15, 15, 9, false]].forEach(q => {
    if (q[3]) B.addWallX(q[0] - q[2] / 2, q[0] + q[2] / 2, q[1], 2.4, 1.2, wallD);
    else B.addWallZ(q[0] - q[2] / 2, q[0] + q[2] / 2, q[1], 2.4, 1.2, wallD);
  });
  // 装甲车 / 坦克掩体（内院四角）
  const tank = (x, z, col) => {
    B.addBox(x, z, 5.6, 3.2, 1.6, col, { kind: 'crate' });
    B.addBox(x, z, 3.0, 2.4, 1.2, 0x2f363c, { y: 1.6, noCollide: true });
    B.addBox(x, z - 2.6, 0.45, 3.6, 0.45, steel, { y: 1.8, noCollide: true });
  };
  tank(-22, 0, 0x4a5a44); tank(22, 0, 0x5a4a44); tank(0, -24, 0x44545a); tank(0, 24, 0x4a4a5a);
  // 城门外围：沙袋阵地 + 补给箱 + 拒马（固定对称点位）
  [[-8, -36], [8, -36], [-8, 36], [8, 36], [-36, -8], [-36, 8], [36, -8], [36, 8]].forEach(p => B.addSandbag(p[0], p[1], 5.2, 1.25, Math.abs(p[0]) > Math.abs(p[1])));
  // 城门内外补给：沿四门与四角固定点位（落位检测，不再随机撒进墙体）
  const fortCrates = [[-10, -39], [10, -39], [-10, 39], [10, 39], [-39, -10], [-39, 10], [39, -10], [39, 10], [-20, -40], [20, 40], [-40, 20], [40, -20]];
  for (let i = 0; i < fortCrates.length; i++) B.tryCrate(fortCrates[i][0], fortCrates[i][1], 2.2, 2.0, i % 3 ? rust : 0x586068);
  const fortBarrels = [[-28.6, -18], [-11, -28.4], [28.6, 18], [11, 28.4], [-11, 28.4], [11, -28.4], [-28.6, 16], [28.6, -16], [-4, -34], [4, 34]];
  for (let i = 0; i < fortBarrels.length; i++) B.tryCyl(fortBarrels[i][0], fortBarrels[i][1], 0.56, 1.2, i % 3 ? yel : 0x7a3a32);
  // 城内散落集装箱（轴对称固定）
  [[-13, -12, 3.0, 7.0], [13, 12, 3.0, 7.0], [13, -13, 6.4, 2.8], [-13, 13, 6.4, 2.8]].forEach((c, i) => B.addContainer(c[0], c[1], c[2], c[3], 2.8, i % 2 ? 0x4a5a66 : 0x6a4a3a));
  // 第 22 批：内堡与外城墙之间的四角院落，各建一栋正规营房（门朝内院、带窗洞与屋顶）
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach((q, i) => {
    const bx = q[0] * 22.0, bz = q[1] * 25.0, w = 8.2, d = 5.2;
    if (!B.rectFree(bx, bz, w, d, 1.8)) return;
    B.addBuilding({ x: bx, z: bz, w, d, h: 4.4, color: i % 2 ? wallC : keepC, roof: wallD, floor: steel,
      doors: { n: q[1] > 0, s: q[1] < 0 }, winW: 2.0 });
  });
}


/* ============ 第 84 批：临河古镇（排位地图池）—— 规整城镇：钟楼 / 镇政厅 / 联排商铺 / 民居 / 石板广场与喷泉 ============ */
/* 所有建筑都用 addBuilding 生成（真实门洞 / 窗洞 / 屋顶 / 内隔间），广场与街道铺石板，配长椅、路灯、摊位、沙袋与行道树 */
function layOldtown(B, S, R) {
  const stone = 0xb9ad97, stoneD = 0x8f8571, brick = 0xa8694a, tan = 0xc9b48c, wood = 0x6b4e33,
    roofR = 0x8a4a36, roofB = 0x5a5e66, iron = 0x3a3d42, water = 0x4f86a8;
  // ---- 中央石板广场（20×18）----
  B.addBox(0, 0, 20, 18, 0.1, stoneD, { kind: 'floor', noCollide: true });
  // 广场中心喷泉：圆形石盆 + 水面 + 石柱 + 顶盆（碰撞体为真圆柱）
  B.addCyl(0, 0, 2.5, 0.8, stone, { kind: 'pillar' });
  {
    const wm = new THREE.Mesh(new THREE.CircleGeometry(2.15, 20), mat(water, { emissive: 0x2a5c7a, ei: 0.35 }));
    wm.rotation.x = -Math.PI / 2; wm.position.set(0, 0.84, 0); B.group.add(wm);
  }
  B.addCyl(0, 0, 0.42, 2.7, stoneD, { kind: 'pillar' });
  B.addCyl(0, 0, 1.05, 0.24, stone, { y: 2.7, kind: 'pillar', noCollide: true });
  // 广场四角木质长椅（矮掩体）
  [[-6.2, -4.6], [6.2, -4.6], [-6.2, 4.6], [6.2, 4.6]].forEach(p => {
    B.addBox(p[0], p[1], 2.2, 0.62, 0.52, wood, { kind: 'crate' });
  });
  // ---- 钟楼（广场南侧地标）：真实门洞建筑 + 四面发光钟面 + 台阶尖顶 ----
  const twX = 0, twZ = 19.5, twW = 6.4, twH = 13.2;
  if (B.rectFree(twX, twZ, twW, twW, 2.0)) {
    B.addBuilding({ x: twX, z: twZ, w: twW, d: twW, h: twH, color: stone, roof: roofR, floor: stoneD, doors: { n: true, s: true }, win: false });
    B.addBox(twX, twZ, twW + 1.0, twW + 1.0, 0.45, roofB, { y: twH, noCollide: true });
    B.addBox(twX, twZ, twW - 0.8, twW - 0.8, 0.9, roofR, { y: twH + 0.45, noCollide: true });
    B.addBox(twX, twZ, twW - 2.4, twW - 2.4, 0.9, roofR, { y: twH + 1.35, noCollide: true });
    B.addBox(twX, twZ, 1.4, 1.4, 0.7, roofB, { y: twH + 2.25, noCollide: true });
    // 四面钟面（朝外）：奶白发光表盘 + 深色指针
    const faceG = new THREE.CircleGeometry(1.5, 24), faceM = mat(0xf5eed8, { emissive: 0xfff0c0, ei: 0.4 }), handM = mat(0x22252a);
    const mkFace = (nx, nz, ry) => {
      const gp = new THREE.Group(); gp.position.set(twX + nx, 10.4, twZ + nz); gp.rotation.y = ry;
      const f = new THREE.Mesh(faceG, faceM); f.position.z = 0.05; gp.add(f);
      const h1 = new THREE.Mesh(UNIT_BOX, handM); h1.scale.set(0.14, 1.05, 0.06); h1.position.set(0, 0.44, 0.10); gp.add(h1);
      const h2 = new THREE.Mesh(UNIT_BOX, handM); h2.scale.set(0.8, 0.12, 0.06); h2.position.set(0.32, 0.02, 0.10); gp.add(h2);
      B.group.add(gp);
    };
    const off = twW / 2 + 0.36;   // 贴到墙体外表面之外（墙厚 0.6，中心落在 ±twW/2）
    mkFace(0, off, 0); mkFace(0, -off, Math.PI);
    mkFace(off, 0, Math.PI / 2); mkFace(-off, 0, -Math.PI / 2);
    // 钟楼北门口石阶
    B.addBox(twX, twZ - twW / 2 - 0.9, 4.4, 1.8, 0.22, stoneD, { kind: 'floor', noCollide: true });
  }
  // ---- 镇政厅（广场西侧，大门朝东面向广场）：双侧窗 + 内隔间 + 门廊石柱与门楣 ----
  const thX = -16.5, thZ = -1, thW = 15, thD = 11;
  if (B.rectFree(thX, thZ, thW, thD, 1.8)) {
    B.addBuilding({ x: thX, z: thZ, w: thW, d: thD, h: 6.8, color: tan, roof: roofR, floor: stoneD, doors: { e: true, n: true, s: true }, inner: { axis: 'z', dx: 0, dz: 0 }, winW: 2.2 });
    const px = thX + thW / 2;
    B.addBox(px + 1.4, thZ, 3.2, 5.6, 0.24, stone, { kind: 'floor', noCollide: true });
    B.addCyl(px + 2.2, thZ - 2.2, 0.34, 5.2, stoneD, { kind: 'pillar' });
    B.addCyl(px + 2.2, thZ + 2.2, 0.34, 5.2, stoneD, { kind: 'pillar' });
    B.addBox(px + 1.6, thZ, 3.6, 6.2, 0.5, roofB, { y: 5.6, noCollide: true });
  }
  // ---- 东侧联排商铺（三栋，铺面朝西面向广场，带门洞/橱窗/屋顶）----
  const shops = [
    { z: -14, w: 8.4, d: 9.0, h: 5.4, color: brick, roof: roofR, aw: 0x9a3a30 },
    { z: 0, w: 8.4, d: 9.0, h: 6.0, color: tan, roof: roofB, aw: 0x3a6a8a },
    { z: 14, w: 8.4, d: 9.0, h: 5.0, color: 0xa8946e, roof: roofR, aw: 0x9a3a30 }
  ];
  const shX = 18.2;
  shops.forEach((s, i) => {
    if (!B.rectFree(shX, s.z, s.w, s.d, 1.4)) return;
    B.addBuilding({ x: shX, z: s.z, w: s.w, d: s.d, h: s.h, color: s.color, roof: s.roof, floor: 0x9a8f7a, doors: { w: true, e: true }, inner: i === 1 ? { axis: 'z', dx: 0, dz: 0 } : null, winW: 2.0 });
    // 店面遮阳篷（装饰，不挡路）
    B.addBox(shX - s.w / 2 - 0.65, s.z, 1.3, 3.6, 0.16, s.aw, { y: 2.95, noCollide: true });
  });
  // ---- 北侧民居两栋（门朝南/北）----
  [[-11.5, -22.5, 9.4, 7.4, 4.9, 0xb7a58a, roofR], [10.5, -22.5, 9.0, 7.2, 5.3, 0xa98f6e, roofB]].forEach(h => {
    if (!B.rectFree(h[0], h[1], h[2], h[3], 1.5)) return;
    B.addBuilding({ x: h[0], z: h[1], w: h[2], d: h[3], h: h[4], color: h[5], roof: h[6], floor: 0x978d7a, doors: { s: true, n: true }, winW: 2.0 });
  });
  // ---- 西南 / 东南民居（补齐街区轮廓）----
  if (B.rectFree(-17.5, 21, 8.6, 6.8, 1.5)) B.addBuilding({ x: -17.5, z: 21, w: 8.6, d: 6.8, h: 4.6, color: 0xb59a76, roof: roofR, floor: 0x978d7a, doors: { n: true, e: true }, winW: 2.0 });
  if (B.rectFree(15.5, 26.5, 7.6, 6.2, 1.5)) B.addBuilding({ x: 15.5, z: 26.5, w: 7.6, d: 6.2, h: 4.4, color: 0xbfa984, roof: roofB, floor: 0x978d7a, doors: { w: true, n: true }, winW: 2.0 });
  // ---- 街灯（铁柱 + 暖光灯笼）----
  const lamp = (x, z) => {
    if (!B.rectFree(x, z, 0.9, 0.9, 0.4)) return;
    B.addCyl(x, z, 0.16, 3.7, iron, { kind: 'pillar' });
    const lb = new THREE.Mesh(UNIT_BOX, mat(0xffe6a0, { emissive: 0xffcf66, ei: 0.95 })); lb.scale.set(0.55, 0.6, 0.55); lb.position.set(x, 4.0, z); B.group.add(lb);
    B.addBox(x, z, 0.72, 0.72, 0.14, iron, { y: 4.3, noCollide: true });
  };
  [[-9.4, -8.4], [9.4, -8.4], [-9.4, 8.4], [9.4, 8.4], [-12.4, 0], [12.4, 0], [0, -11.4], [0, 7.9]].forEach(p => lamp(p[0], p[1]));
  // ---- 集市摊位（木柱 + 彩色遮阳篷 + 货箱）----
  const stall = (x, z, col) => {
    if (!B.rectFree(x, z, 3.8, 2.6, 0.8)) return;
    B.addCrate(x - 0.8, z, 1.3, 1.0, 0x7a5c3a); B.addCrate(x + 0.7, z + 0.15, 1.25, 0.95, 0x8a6a44);
    [[-1.5, -0.9], [1.5, -0.9], [-1.5, 0.9], [1.5, 0.9]].forEach(q => B.addCyl(x + q[0], z + q[1], 0.09, 2.5, wood, { kind: 'pillar' }));
    B.addBox(x, z, 3.6, 2.4, 0.16, col, { y: 2.5, noCollide: true });
  };
  stall(-7.6, 6.6, 0xa8463a); stall(7.6, -6.6, 0x3a7a8a);
  // ---- 广场出入口沙袋掩体 + 街角补给箱 / 木桶 ----
  [[-4.4, 10.6, 4.6, false], [4.4, 10.6, 4.6, false], [-4.4, -10.4, 4.6, false], [4.4, -10.4, 4.6, false],
   [11.4, 6.6, 4.2, true], [-11.4, -6.6, 4.2, true], [-11.6, 16.5, 4.2, false], [11.6, -16.5, 4.2, false]].forEach(b => B.trySandbag(b[0], b[1], b[2], 1.15, b[3]));
  [[-22, -12], [22, 22], [-22, 4], [24, -6], [-11.5, 10.6], [11.5, -10.6], [0, 30], [-27, -26], [27, 26]].forEach((c, i) => B.tryCrate(c[0], c[1], 2.1, 1.9, i % 2 ? 0x6f5a3c : 0x5c6a5e));
  [[-13.8, 8.6], [13.8, -8.6], [-22.6, -3], [22.6, 4], [9.6, 22.6], [-9.4, -30], [28, 14], [-28, -14]].forEach((b, i) => B.tryCyl(b[0], b[1], 0.56, 1.2, i % 3 ? 0x6a4a32 : 0x4a5a66));
  // ---- 行道树（广场外围对称分布）----
  [[-23, -22], [23, -22], [-23.5, 12], [23.5, 12], [-6.5, 30.5], [7.5, 30.5], [-30.5, -8], [30.5, 8]].forEach(p => B.tryTree(p[0], p[1], 3.6, 1.8, 0x4a7a3a));
}


/* ============ 第 86 批：装甲模式第 7 张图「赤岩机场·装甲战场」—— 跑道 / 机库 / 塔台 / 油罐 / 五类载具各两处 ============ */
function layArmorairbase(B, S, R) {
  armorVariantLayout(B, S, R, {
    roadC: 0x57504a, padC: 0x6b6258, pal: [0xb58e5e, 0x7a5e3c, 0xc4a676], rings: [46], center: 'towerplaza', lowWallC: 0x8f7a5a,
    towerColor: 0x9a8058, towerRoof: 0x5e4a30, towerTopC: 0xd85a2a, towerKind: 'panel',
    buildings: [
      ['西机库', -40, -42, 16, 9.5, 5.6, 0xb08a5a, { e: true, s: true }, 360],
      ['东机库', 40, -42, 16, 9.5, 5.6, 0xa88457, { w: true, n: true }, 360],
      ['机务楼', -42, 40, 12, 10, 6.2, 0xbfa676, { e: true, n: true }, 350],
      ['航材仓库', 40, 40, 14, 8.5, 5.2, 0xa99066, { w: true, s: true }, 330],
      ['塔台指挥所', 14, -40, 10, 8, 4.8, 0xc2ab7e, { e: true, n: true }, 300],
      ['北候机棚', -14, 42, 12, 7, 4.4, 0xb79b6b, { s: true, n: true }, 300]
    ],
    towers: [[-17, -17, '西塔台'], [17, 17, '东塔台']],
    fuels: [[-20, 52, '北航空油罐'], [20, -52, '南航空油罐'], [58, -52, '东油罐']],
    containers: [[-56, -27, 6.4, 3.2, 2.8, 0], [56, 27, 6.4, 3.2, 2.8, 1], [-56, 27, 3.2, 6.4, 2.8, 2], [56, -27, 3.2, 6.4, 2.8, 3]],
    lowWalls: [[-27, -12, 6, 0.8], [27, 12, 6, 0.8], [-12, 27, 0.8, 6], [12, -27, 0.8, 6], [-27, 12, 6, 0.8], [27, -12, 6, 0.8]],
    // 第 86 批：本图专属载具编成 —— 五类载具各 2 处（唯一一张五类全双份的装甲图）
    pads: [[-62, -18, 'tank', 1.57], [-62, 18, 'ifv', 1.57], [62, -18, 'ifv', -1.57], [62, 18, 'tank', -1.57], [-18, 62, 'jeep', 0], [18, 62, 'mlrs', 0], [0, -46, 'heli', 0], [0, 46, 'mlrs', 3.14], [-34, 30, 'jeep', 0.8], [36, -34, 'heli', -0.8]],
    trees: { n: 10, cols: [0x8a7a4a, 0x7a6a3c, 0x6d5f34] },
    extra: b => {
      // 混凝土主跑道（东西向）+ 跑道白线 + 边灯；第 176 批：跑道面 .23 / 白线 .29，比主干道 .05、标线 .11、停机坪圆台 .11、停机坪黄条 .17 各留 6cm，交叉与停机坪边缘不再同高闪烁
      b.addBox(0, -28, S - 46, 9, 0.23, 0x4f4b45, { kind: 'floor', noCollide: true });
      for (let i = -3; i <= 3; i++) b.addBox(i * 22, -28, 9, 0.45, 0.06, 0xe8e2d0, { kind: 'stripe', noCollide: true, y: 0.23 });
      for (let i = -3; i <= 3; i++) b.addCyl(i * 22, -33.4, 0.12, 0.7, 0x3ad7ff, { kind: 'pillar', noCollide: true, emissive: true });
      // 雷达站（不可破坏地标）
      b.addCyl(-56, 4, 0.5, 6.5, 0x7a766c, { kind: 'pillar' });
      b.addBox(-56, 4, 4.4, 0.35, 1.8, 0xb9c2c8, { kind: 'panel', y: 6.6, noCollide: true });
      b.addBox(-56, 4, 3.2, 3.2, 0.5, 0x5a5650, { kind: 'panel', y: 6.1, noCollide: true });
      [[-28, -8, 4.6, true], [28, 8, 4.6, true], [-8, 28, 4.6, false], [8, -28, 4.6, false]].forEach(q => b.trySandbag(q[0], q[1], q[2], 1.15, q[3]));
      [[-50, -2], [50, 2], [-24, 34], [24, -34]].forEach((q, i) => b.tryCrate(q[0], q[1], 2.0, 1.8, i % 2 ? 0x7a5c3a : 0x6a6a60));
    }
  });
}


/* ============ 第 88 批：星海大学城（常规/排位新图）—— 教学楼 / 图书馆 / 宿舍 / 食堂 / 体育馆 / 操场 ============ */
function layCampus(B, S, R) {
  const stone = 0xb8b2a6, stoneD = 0x8a8478, tan = 0xc8b29a, brick = 0x9a5a48, roofD = 0x4c5058, roofR = 0x8a4a3a, green = 0x4f7a4a, track = 0xb5533e, wood = 0x6b4e33, iron = 0x3a3d42;
  // 中央广场 + 旗杆
  B.addBox(0, 0, 18, 14, 0.1, stoneD, { kind: 'floor', noCollide: true });
  B.addCyl(0, 0, 0.22, 6.2, 0xb8c0c8, { kind: 'pillar' });
  B.addBox(0.9, 0, 1.5, 0.08, 0.95, 0xb83a32, { y: 5.2, noCollide: true });
  B.addCyl(0, 0, 0.95, 0.32, stone, { kind: 'pillar' });
  [[-5.5, -3.6], [5.5, -3.6], [-5.5, 3.6], [5.5, 3.6]].forEach(p => B.addBox(p[0], p[1], 2.0, 0.55, 0.48, wood, { kind: 'crate' }));
  // 北侧主教学楼（门朝南）+ 门廊雨棚
  if (B.rectFree(0, -22, 18, 9, 1.8)) {
    B.addBuilding({ x: 0, z: -22, w: 18, d: 9, h: 6.6, color: tan, roof: roofR, floor: stoneD, doors: { s: true }, inner: { axis: 'z', dx: 0, dz: 0 }, winW: 2.2 });
    B.addBox(0, -16.8, 8, 2.4, 0.24, stone, { kind: 'floor', noCollide: true });
    B.addBox(0, -17.4, 6.2, 1.8, 0.5, roofD, { y: 4.3, noCollide: true });
    [[-2.9, -17.4], [2.9, -17.4]].forEach(p => B.addCyl(p[0], p[1], 0.26, 4.3, stoneD, { kind: 'pillar' }));
  }
  // 东侧图书馆（门朝西）+ 柱廊
  if (B.rectFree(23, 2, 12, 15, 1.8)) {
    B.addBuilding({ x: 23, z: 2, w: 12, d: 15, h: 7.4, color: brick, roof: roofD, floor: stoneD, doors: { w: true }, inner: { axis: 'z', dx: 0, dz: 0 }, winW: 2.4 });
    B.addCyl(17.2, -2.4, 0.3, 5.4, stoneD, { kind: 'pillar' }); B.addCyl(17.2, 6.4, 0.3, 5.4, stoneD, { kind: 'pillar' });
    B.addBox(17.4, 2, 2.6, 10.4, 0.45, roofD, { y: 5.4, noCollide: true });
  }
  // 西侧两栋宿舍楼
  [[-23, -7, 10, 8, 5.8, 0xb7a58a, roofR], [-23, 8, 10, 8, 5.8, 0xa98f6e, roofD]].forEach(h => {
    if (!B.rectFree(h[0], h[1], h[2], h[3], 1.5)) return;
    B.addBuilding({ x: h[0], z: h[1], w: h[2], d: h[3], h: h[4], color: h[5], roof: h[6], floor: stoneD, doors: { e: true, n: true, s: true }, winW: 2.0 });
  });
  // 南侧食堂 + 遮阳篷
  if (B.rectFree(0, 23, 15, 8.5, 1.8)) {
    B.addBuilding({ x: 0, z: 23, w: 15, d: 8.5, h: 5.2, color: 0xc9a878, roof: roofR, floor: stoneD, doors: { n: true, s: true }, winW: 2.2 });
    B.addBox(0, 17.6, 8.5, 1.5, 0.14, 0x3a7a8a, { y: 3.0, noCollide: true });
  }
  // 东南体育馆
  if (B.rectFree(23, 22, 12, 10, 1.8)) B.addBuilding({ x: 23, z: 22, w: 12, d: 10, h: 6.2, color: 0xa87058, roof: roofD, floor: stoneD, doors: { w: true, n: true }, inner: { axis: 'x', dx: 0, dz: 0 }, winW: 2.2 });
  // 西南操场（塑胶跑道 + 草坪）
  B.addBox(-23, 23, 15, 10, 0.06, track, { kind: 'floor', noCollide: true });
  B.addBox(-23, 23, 11, 6.4, 0.12, green, { kind: 'floor', noCollide: true });
  // 自行车棚
  [[-17.5, 30], [-24.5, 30]].forEach(p => B.addCyl(p[0], p[1], 0.12, 2.6, iron, { kind: 'pillar' }));
  B.addBox(-21, 30.4, 9.5, 2.8, 0.15, 0x3a7a8a, { y: 2.65, noCollide: true });
  // 路灯
  const lamp = (x, z) => {
    if (!B.rectFree(x, z, 0.9, 0.9, 0.4)) return;
    B.addCyl(x, z, 0.15, 3.6, iron, { kind: 'pillar' });
    const lb = new THREE.Mesh(UNIT_BOX, mat(0xffe6a0, { emissive: 0xffcf66, ei: 0.9 })); lb.scale.set(0.5, 0.55, 0.5); lb.position.set(x, 3.95, z); B.group.add(lb);
    B.addBox(x, z, 0.68, 0.68, 0.12, iron, { y: 4.24, noCollide: true });
  };
  [[-8.4, -6.8], [8.4, -6.8], [-8.4, 6.8], [8.4, 6.8], [-10.5, 0], [10.5, 0], [0, -12.5], [0, 14.5]].forEach(p => lamp(p[0], p[1]));
  // 沙袋掩体 / 补给箱 / 油桶 / 行道树
  [[-5, 11, 4.4, false], [5, 11, 4.4, false], [-5, -11.5, 4.4, false], [5, -11.5, 4.4, false], [13.5, 9, 4.2, true], [-13.5, -9, 4.2, true]].forEach(b => B.trySandbag(b[0], b[1], b[2], 1.15, b[3]));
  [[-29, -20], [29, 20], [-14, -10.5], [14, 10.5], [-32, 0], [32, -4], [-9, 28], [10, -28]].forEach((c, i) => B.tryCrate(c[0], c[1], 2.0, 1.8, i % 2 ? 0x7a5c3a : 0x5c6a5e));
  [[-16, 15], [16, -15], [-30, 12], [30, -12]].forEach((p, i) => B.tryCyl(p[0], p[1], 0.52, 1.1, i % 2 ? 0x6a4a32 : 0x4a5a66));
  [[-32, -24], [32, -24], [-32, 26], [32, 26], [-13, 33], [13, 33], [-34, 8], [34, -8]].forEach(p => B.tryTree(p[0], p[1], 3.4, 1.6, 0x4a7a3a));
}

/* ============ 第 88 批：云港物流城（大战场新图）—— 分拣中心 / 东西仓库 / 调度塔台 / 货运月台 / 充电站 ============ */
function laySkyport(B, S, R) {
  // 大战场超宽版会按 1.45 倍放大整图（S=136），布局坐标按 94 基准等比缩放，建筑同步放大，避免建筑全挤在中央、出生点在空圈看边界剪影
  const _k = S / 94; const _B0 = B;
  if (Math.abs(_k - 1) > 0.02) {
    B = {
      get group() { return _B0.group; },
      rectFree: (x, z, w, d, pad) => _B0.rectFree(x * _k, z * _k, w * _k, d * _k, (pad || 0) * _k),
      addBuilding: o => { const q = Object.assign({}, o, { x: o.x * _k, z: o.z * _k, w: o.w * _k, d: o.d * _k, h: o.h * _k }); if (q.baseY != null) q.baseY *= _k; if (q.winW) q.winW *= _k; if (q.doorW) q.doorW *= _k; if (q.t) q.t *= _k; if (q.inner) q.inner = Object.assign({}, q.inner, { dx: (q.inner.dx || 0) * _k, dz: (q.inner.dz || 0) * _k }); return _B0.addBuilding(q); },
      addBox: (x, z, w, d, h, color, opt) => { const q = Object.assign({}, opt || {}); if (q.y != null) q.y *= _k; return _B0.addBox(x * _k, z * _k, w * _k, d * _k, h * _k, color, q); },
      addCyl: (x, z, r, h, color, opt) => { const q = Object.assign({}, opt || {}); if (q.y != null) q.y *= _k; return _B0.addCyl(x * _k, z * _k, r * _k, h * _k, color, q); },
      trySandbag: (x, z, len, h, rot) => _B0.trySandbag(x * _k, z * _k, len * _k, h, rot),
      tryCrate: (x, z, w, h, color) => _B0.tryCrate(x * _k, z * _k, w * _k, h * _k, color),
      tryCyl: (x, z, r, h, color) => _B0.tryCyl(x * _k, z * _k, r * _k, h * _k, color),
      tryTree: (x, z, h, r, color) => _B0.tryTree(x * _k, z * _k, h * _k, r * _k, color)
    };
  }
  const steel = 0xa6b4c0, steelD = 0x6c7a86, deck = 0x8a9094, roofD = 0x5a6874, roofR = 0x9a5546, tan = 0xc4b8a2, iron = 0x4a4e54, yellow = 0xe8bc4a, blue = 0x3268aa;
  // 中央装卸广场
  B.addBox(0, 2.2, 22, 28.8, 0.08, 0x7d8082, { kind: 'floor', noCollide: true });
  // 北侧主分拣中心（南/东/西三门 + 内隔间）+ 装卸雨棚
  if (B.rectFree(0, -18, 20, 11, 1.8)) {
    B.addBuilding({ x: 0, z: -18, w: 20, d: 11, h: 7.2, color: steel, roof: roofD, floor: 0x6a7478, doors: { s: true, e: true, w: true }, inner: { axis: 'z', dx: 0, dz: 0 }, winW: 2.4 });
    B.addBox(0, -11.6, 10, 2.2, 0.22, steelD, { kind: 'floor', noCollide: true });
    [[-4.6, -11.4], [4.6, -11.4]].forEach(p => B.addCyl(p[0], p[1], 0.26, 4.4, steelD, { kind: 'pillar' }));
    B.addBox(0, -12, 7.2, 2.6, 0.4, 0x9a5546, { y: 4.4, noCollide: true });
  }
  // 西仓库 / 东仓库
  if (B.rectFree(-23, 5, 13, 17, 1.8)) B.addBuilding({ x: -23, z: 5, w: 13, d: 17, h: 6.4, color: 0xb0a28c, roof: 0x6a5a4e, floor: 0x7a7468, doors: { e: true, n: true, s: true }, inner: { axis: 'z', dx: 0, dz: 0 }, winW: 2.0 });
  if (B.rectFree(23, 5, 13, 17, 1.8)) B.addBuilding({ x: 23, z: 5, w: 13, d: 17, h: 6.8, color: 0x96a6b2, roof: roofD, floor: 0x6a747a, doors: { w: true, n: true, s: true }, inner: { axis: 'z', dx: 0, dz: 0 }, winW: 2.0 });
  // 东北调度塔台（发光玻璃带 + 天线）
  if (B.rectFree(17, -32, 6, 6, 1.4)) {
    B.addBuilding({ x: 17, z: -32, w: 5.2, d: 5.2, h: 10.5, color: tan, roof: roofD, floor: steelD, doors: { s: true }, win: false });
    const band = new THREE.Mesh(UNIT_BOX, mat(0x9fe6ff, { emissive: 0x63e2ff, ei: 0.6 })); band.scale.set(5.46, 1.15, 5.46); band.position.set(17, 9.7, -32); B.group.add(band);
    B.addBox(17, -32, 5.9, 5.9, 0.35, roofD, { y: 10.5, noCollide: true });
    B.addBox(17, -32, 0.14, 0.14, 3.6, 0x9aa4ac, { y: 12.4, noCollide: true });
  }
  // 南侧货运月台 + 雨棚 + 卷帘装卸口
  B.addBox(0, 27, 20, 6.5, 0.55, deck, { kind: 'crate' });
  [[-8.5, 29.2], [-3, 29.2], [3, 29.2], [8.5, 29.2]].forEach(p => B.addCyl(p[0], p[1], 0.18, 4.6, steelD, { kind: 'pillar' }));
  B.addBox(0, 28.6, 19, 4.6, 0.2, 0x9aa8b4, { y: 4.6, noCollide: true });
  [[-6.4, 23.9], [0, 23.9], [6.4, 23.9]].forEach(p => { B.addBox(p[0], p[1], 3.2, 0.3, 3.0, 0x4a5460, { y: 0.55, noCollide: true }); B.addBox(p[0], p[1] - 0.1, 2.8, 0.12, 2.4, 0x2a3038, { y: 0.8, noCollide: true }); });
  // 西南充电站（顶棚 + 充电桩）
  if (B.rectFree(-23, -24, 8, 7, 1.2)) {
    [[-26, -26.4], [-20, -26.4], [-26, -21.6], [-20, -21.6]].forEach(p => B.addCyl(p[0], p[1], 0.14, 4.2, steelD, { kind: 'pillar' }));
    B.addBox(-23, -24, 8.4, 7.2, 0.24, yellow, { y: 4.2, noCollide: true });
    B.tryCrate(-25.4, -23.2, 1.3, 1.2, 0x3c4854); B.tryCrate(-20.6, -23.2, 1.3, 1.2, 0x3c4854);
  }
  // 地面导流线 / 分拣传送带（装饰）
  // 第 94 批：修复云港物流城黄色横条闪烁 —— 原先横条高 0.08 与中央混凝土地台顶面 y=0.08 完全共面导致 Z-fighting；
  // 抬高成独立贴地层（底 > 地台顶 0.02m，灰色传送带更低一层，互不共面），大战场 1.45× 缩放后间距同步放大。
  // 第 176 批：广场 .08 → 黄条 .14 → 钢带 .20（各留 6cm 层差；钢带截到雨棚南侧避免与雨棚 .22 共面）
  for (let i = 0; i < 5; i++) B.addBox(0, -4 + i * 4.4, 6.2, 0.5, 0.06, yellow, { y: 0.08, kind: 'floor', noCollide: true });
  B.addBox(0, -4.7, 1.2, 11.4, 0.06, steelD, { y: 0.14, kind: 'floor', noCollide: true });
  // 集装箱 / 沙袋 / 木箱 / 油桶 / 树
  [[-14, 10, 6.4, 3.0, 2.7, 0], [-14, 14.5, 6.4, 3.0, 2.7, 2], [14, 10, 6.4, 3.0, 2.7, 1], [14, 14.5, 6.4, 3.0, 2.7, 3], [-34, -4, 3.0, 6.4, 2.7, 1], [34, -4, 3.0, 6.4, 2.7, 0]].forEach(q => B.addBox(q[0], q[1], q[2], q[3], q[4], q[5] === 0 ? 0x2a5c9a : q[5] === 1 ? 0x9a3a30 : q[5] === 2 ? 0x3a7a5a : 0x8a6a2a, { kind: 'crate' }));
  [[-8, 15, 4.6, false], [8, 15, 4.6, false], [-10, -8, 4.4, true], [10, -8, 4.4, true], [-18, 0, 4.6, true], [18, 0, 4.6, true]].forEach(b => B.trySandbag(b[0], b[1], b[2], 1.15, b[3]));
  [[-30, -30], [30, -24], [-12, 21], [12, 21], [-32, 10], [32, 10], [-6, -4], [7, 4], [-28, 18], [28, -18]].forEach((c, i) => B.tryCrate(c[0], c[1], 2.1, 2.0, i % 2 ? 0x7a5c3a : 0x6a6a60));
  [[-17, -14], [17, 15], [-30, 25], [30, 25], [-36, -22], [36, -22]].forEach((b, i) => B.tryCyl(b[0], b[1], 0.56, 1.2, i % 2 ? 0x6a4a32 : blue));
  [[-36, -10], [36, -10], [-36, 22], [36, 22], [-12, -33], [26, -36]].forEach(p => B.tryTree(p[0], p[1], 3.2, 1.5, 0x5a7a4a));
}


/* ============================================================
 * 第 98 批：9 张新地图布局（标准 5 / 大战场 2 / 装甲 2）
 *  - 标准图：医院 / 博物馆 / 铁路枢纽 / 船厂 / 农庄
 *  - 大战场：碧湾度假村 / 星耀体育城（大版 S≈1.45× 时按基准坐标等比缩放）
 *  - 装甲图：云岭水电坝 / 蓝鲸军港（含航母甲板 2 架可驾驶 F/A-18 舰载战机）
 * ============================================================ */

/* 大战场加宽版缩放代理：按基准尺寸 base 等比放大坐标和建筑尺寸，布局写一次即可 */
function layScaledB(B0, S, base) {
  const k = S / base;
  if (Math.abs(k - 1) < 0.02) return B0;
  return {
    get group() { return B0.group; },
    rectFree: (x, z, w, d, pad) => B0.rectFree(x * k, z * k, w * k, d * k, (pad || 0) * k),
    addBuilding: o => { const q = Object.assign({}, o, { x: o.x * k, z: o.z * k, w: o.w * k, d: o.d * k, h: o.h * k }); if (q.baseY != null) q.baseY *= k; if (q.winW) q.winW *= k; if (q.doorW) q.doorW *= k; if (q.t) q.t *= k; if (q.inner) q.inner = Object.assign({}, q.inner, { dx: (q.inner.dx || 0) * k, dz: (q.inner.dz || 0) * k }); return B0.addBuilding(q); },
    addBox: (x, z, w, d, h, color, opt) => { const q = Object.assign({}, opt || {}); if (q.y != null) q.y *= k; return B0.addBox(x * k, z * k, w * k, d * k, h * k, color, q); },
    addCyl: (x, z, r, h, color, opt) => { const q = Object.assign({}, opt || {}); if (q.y != null) q.y *= k; return B0.addCyl(x * k, z * k, r * k, h * k, color, q); },
    trySandbag: (x, z, len, h, rot) => B0.trySandbag(x * k, z * k, len * k, h, rot),
    tryCrate: (x, z, w, h, color) => B0.tryCrate(x * k, z * k, w * k, h * k, color),
    tryCyl: (x, z, r, h, color) => B0.tryCyl(x * k, z * k, r * k, h * k, color),
    tryTree: (x, z, h, r, color) => B0.tryTree(x * k, z * k, h * k, r * k, color)
  };
}
function _stdProps(B, list, lamp) {
  // 通用街道设施：沙袋 / 木箱 / 油桶 / 树 / 路灯
  (list.sandbags || []).forEach(b => B.trySandbag(b[0], b[1], b[2], 1.15, b[3]));
  (list.crates || []).forEach((c, i) => B.tryCrate(c[0], c[1], 2.0, 1.8, i % 2 ? 0x7a5c3a : 0x5c6a5e));
  (list.barrels || []).forEach((c, i) => B.tryCyl(c[0], c[1], 0.52, 1.1, i % 2 ? 0x6a4a32 : 0x4a5a66));
  (list.trees || []).forEach((p, i) => B.tryTree(p[0], p[1], p[2] || 3.4, p[3] || 1.5, p[4] || 0x4a7a3a));
  if (lamp) (list.lamps || []).forEach(p => lamp(p[0], p[1]));
}

/* ---- 1. 晨曦医院 88×88 urban：门诊楼 / 急诊楼 / 住院部 / 药房 / 连廊 / 直升机坪 ---- */
function layHospital(B, S, R) {
  const white = 0xd4d8d8, mint = 0xa8c4bc, brick = 0xb8705c, roofD = 0x4e5b66, red = 0xc84a42, grey = 0x8a949a, floorC = 0xa6b2b6, iron = 0x3e454c, wood = 0x7a6048;
  // 第 176 批：西南停机坪禁建（防通用街区建筑落位压到 H 标志同高闪烁）
  B.buildAvoid = [[-36.5, -21.5, 24, 38]];
  // 中央门诊大厅前广场（地砖 + 红十字标志）
  B.addBox(0, 4, 26, 22, 0.06, floorC, { kind: 'floor', noCollide: true });
  B.addBox(0, 4, 6.0, 2.0, 0.08, red, { kind: 'floor', noCollide: true, y: 0.06 });
  B.addBox(0, 4, 2.0, 6.0, 0.16, red, { kind: 'floor', noCollide: true, y: 0.06 });
  // 北侧住院部主楼（门朝南）+ 入口雨棚 + 立柱
  if (B.rectFree(0, -29, 24, 11, 1.8)) {
    B.addBuilding({ x: 0, z: -29, w: 24, d: 11, h: 8.2, color: white, roof: roofD, floor: 0x6a747a, doors: { s: true, e: true, w: true }, inner: { axis: 'z', dx: 0, dz: 0 }, winW: 2.4 });
    B.addBox(0, -22.6, 10, 2.6, 0.24, grey, { kind: 'floor', noCollide: true });
    [[-4.6, -22.4], [4.6, -22.4]].forEach(p => B.addCyl(p[0], p[1], 0.26, 4.6, grey, { kind: 'pillar' }));
    B.addBox(0, -23, 7.6, 3.0, 0.42, roofD, { y: 4.6, noCollide: true });
    B.addBox(0, -34.55, 8, 0.12, 2.2, red, { y: 5.4, noCollide: true });
  }
  // 西侧门诊楼（门朝东）+ 无障碍坡道
  if (B.rectFree(-31, -3, 10, 22, 1.6)) {
    B.addBuilding({ x: -31, z: -3, w: 10, d: 22, h: 6.4, color: mint, roof: roofD, floor: 0x6a747a, doors: { e: true, n: true, s: true }, inner: { axis: 'z', dx: 0, dz: 0 }, winW: 2.2 });
    B.addBox(-25.2, -3, 1.8, 5.5, 0.32, grey, { kind: 'floor', noCollide: true });
    B.addBox(-25.0, -3, 2.0, 6.4, 0.3, roofD, { y: 3.7, noCollide: true });
  }
  // 东侧急诊中心（门朝西）+ 急诊雨棚 + 救护车通道
  if (B.rectFree(31, -3, 10, 20, 1.6)) {
    B.addBuilding({ x: 31, z: -3, w: 10, d: 20, h: 6.8, color: white, roof: roofD, floor: 0x6a747a, doors: { w: true, n: true, s: true }, inner: { axis: 'z', dx: 0, dz: 0 }, winW: 2.2 });
    B.addBox(25.2, -3, 2.2, 6.0, 0.3, 0xc85048, { y: 3.9, noCollide: true });
    [[25.2, -6.2], [25.2, 0.2]].forEach(p => B.addCyl(p[0], p[1], 0.18, 3.9, red, { kind: 'pillar' }));
    B.addBox(24.05, -3, 3.8, 1.4, 0.08, 0x3d8ed0, { kind: 'floor', noCollide: true });
  }
  // 南侧药房 + 收费处（门朝北）
  if (B.rectFree(0, 30, 17, 8.5, 1.8)) {
    B.addBuilding({ x: 0, z: 30, w: 17, d: 8.5, h: 5.4, color: 0xc8cfc8, roof: 0x3f7a68, floor: 0x6a747a, doors: { n: true, s: true, e: true, w: true }, inner: { axis: 'x', dx: 0, dz: 0 }, winW: 2.2 });
    B.addBox(0, 24.9, 8.5, 1.7, 0.16, 0x3f7a68, { y: 3.2, noCollide: true });
  }
  // 两条风雨连廊：住院部 ↔ 门诊 / 急诊（高架顶棚，不挡地面通行）
  for (const sx of [-1, 1]) {
    [[sx * 16.8, -14], [sx * 20.2, -11], [sx * 22.8, -7.5]].forEach(p => B.addCyl(p[0], p[1], 0.2, 4.2, grey, { kind: 'pillar' }));
    B.addBox(sx * 19.5, -11, 11, 2.5, 0.22, 0x9ec8c0, { y: 4.2, noCollide: true });
    B.addBox(sx * 19.5, -11, 11.2, 0.18, 0.34, roofD, { y: 4.42, noCollide: true });
  }
  // 西南直升机坪（圆形 H 标志，地面装饰）
  // 第 176 批：停机坪外圈 .05 → 内圈 .11 → 白色 H 条 .17（横条只连两竖条内缘，避免同高相交）
  B.addCyl(-29, 31, 6.4, 0.05, 0x566068, { kind: 'floor', noCollide: true });
  B.addCyl(-29, 31, 5.5, 0.06, 0x444d54, { kind: 'floor', noCollide: true, y: 0.05 });
  B.addBox(-29, 31, 1.55, 0.85, 0.06, 0xe8eef2, { kind: 'floor', noCollide: true, y: 0.11 });
  B.addBox(-30.2, 31, 0.85, 3.4, 0.06, 0xe8eef2, { kind: 'floor', noCollide: true, y: 0.11 });
  B.addBox(-27.8, 31, 0.85, 3.4, 0.06, 0xe8eef2, { kind: 'floor', noCollide: true, y: 0.11 });
  // 东南救护车停车棚（顶棚 + 立柱 + 油桶）
  [[21, 22], [31, 22], [21, 31], [31, 31]].forEach(p => B.addCyl(p[0], p[1], 0.18, 4.0, grey, { kind: 'pillar' }));
  B.addBox(26, 26.5, 11.5, 10.2, 0.22, 0x8ab8c8, { y: 4.0, noCollide: true });
  B.addBox(26, 26.5, 6.8, 0.35, 2.35, 0xd8dde0, { kind: 'crate' });
  B.addBox(25.4, 26.5, 1.8, 0.4, 0.85, 0xc8463e, { kind: 'panel', y: 2.36, noCollide: true });
  // 院内花坛 / 长椅 / 绿植
  [[-10, 8], [10, 8], [-11, -8], [11, -8]].forEach(p => {
    B.addBox(p[0], p[1], 0.9, 4.4, 0.55, wood, { kind: 'crate' });
    B.addBox(p[0] + 0.5, p[1], 0.9, 4.4, 0.9, 0x3f7a4a, { kind: 'floor', noCollide: true });
  });
  // 路灯
  const lamp = (x, z) => {
    if (!B.rectFree(x, z, 0.9, 0.9, 0.4)) return;
    B.addCyl(x, z, 0.14, 3.6, iron, { kind: 'pillar' });
    const lb = new THREE.Mesh(UNIT_BOX, mat(0xfff1c8, { emissive: 0xffd98a, ei: 0.8 })); lb.scale.set(0.5, 0.5, 0.5); lb.position.set(x, 3.9, z); B.group.add(lb);
    B.addBox(x, z, 0.66, 0.66, 0.12, iron, { y: 4.2, noCollide: true });
  };
  [[-9, -10], [9, -10], [-9, 16], [9, 16], [-15, 4], [15, 4], [0, -14], [0, 14]].forEach(p => lamp(p[0], p[1]));
  _stdProps(B, {
    sandbags: [[-12, -16, 4.4, false], [12, -16, 4.4, false], [-11, 18, 4.2, true], [11, 18, 4.2, true], [-19, 12, 4.0, false], [19, 12, 4.0, false]],
    crates: [[-37, -19], [37, -19], [-38, 14], [38, 12], [-11, 34], [12, 34], [-18, -31], [19, -30]],
    barrels: [[34, 24], [35, 28], [-36, 22], [38, 26], [-14, 37], [14, 37]],
    trees: [[-38, -34], [38, -34], [-38, 34], [38, 34], [-17, 38], [17, 38], [-39, 6], [39, 6]]
  }, lamp);
}

/* ---- 2. 星辉博物馆 86×86 urban overcast：中央主馆 / 东西翼 / 库房 / 柱廊 / 喷泉 ---- */
function layMuseum(B, S, R) {
  const marble = 0xd6d0c2, marbleD = 0x9a9488, stone = 0xb8b0a2, brick = 0xa86750, roofD = 0x4a5058, gold = 0xc8a24a, floorC = 0x8e9298, iron = 0x3e444a, green = 0x3f7a52, teal = 0x3a7a8a;
  // 中央礼仪广场（石砖 + 圆形喷泉）
  B.addBox(0, 6, 26, 26, 0.06, 0xa6a29a, { kind: 'floor', noCollide: true });
  B.addCyl(0, 6, 6.2, 0.5, marbleD, { kind: 'pillar' });
  B.addCyl(0, 6, 5.4, 0.22, 0x3f8ac8, { kind: 'floor', noCollide: true, y: 0.5 });
  B.addCyl(0, 6, 1.1, 2.4, marble, { kind: 'pillar' });
  B.addCyl(0, 6, 1.7, 0.3, marbleD, { kind: 'pillar', y: 2.4 });
  const jet = new THREE.Mesh(UNIT_SPH, mat(0xa8e0ff, { emissive: 0x6ec8ff, ei: 0.45 })); jet.scale.set(0.32, 0.9, 0.32); jet.position.set(0, 3.2, 6); B.group.add(jet);
  // 北侧中央博物馆主馆（南门 + 四柱柱廊 + 三角楣 + 采光天窗）
  if (B.rectFree(0, -28, 22, 12, 1.8)) {
    B.addBuilding({ x: 0, z: -28, w: 22, d: 12, h: 8.4, color: marble, roof: roofD, floor: 0x6a6f76, doors: { s: true, e: true, w: true }, inner: { axis: 'z', dx: 0, dz: 0 }, winW: 2.4 });
    [[-7.2, -21.2], [-2.4, -21.2], [2.4, -21.2], [7.2, -21.2]].forEach(p => B.addCyl(p[0], p[1], 0.38, 7.2, marble, { kind: 'pillar' }));
    B.addBox(0, -21.3, 17, 3.0, 0.42, marbleD, { y: 7.2, noCollide: true });
    B.addBox(0, -21.3, 15.5, 2.2, 0.72, marble, { y: 7.62, noCollide: true });
    B.addBox(0, -21.0, 11.4, 0.12, 0.55, gold, { y: 8.42, noCollide: true });
    B.addBox(0, -30, 9.5, 5.2, 0.26, 0x9ecdf0, { y: 8.6, noCollide: true });
    B.addBox(0, -20.85, 6.4, 2.2, 0.1, marbleD, { kind: 'floor', noCollide: true });
  }
  // 西翼展厅（门朝东）
  if (B.rectFree(-31, 6, 11, 20, 1.6)) {
    B.addBuilding({ x: -31, z: 6, w: 11, d: 20, h: 6.4, color: brick, roof: roofD, floor: 0x6a6f76, doors: { e: true, n: true, s: true }, inner: { axis: 'z', dx: 0, dz: 0 }, winW: 2.2 });
    B.addBox(-24.8, 6, 1.6, 5.2, 0.32, marble, { y: 3.8, noCollide: true });
    [[-25.2, 3.4], [-25.2, 8.6]].forEach(p => B.addCyl(p[0], p[1], 0.2, 3.8, marble, { kind: 'pillar' }));
    B.addBox(-31, 6, 8.6, 16, 0.22, 0x9ecdf0, { y: 6.4, noCollide: true });
  }
  // 东翼展厅（门朝西）+ 侧门柱廊
  if (B.rectFree(31, 6, 11, 20, 1.6)) {
    B.addBuilding({ x: 31, z: 6, w: 11, d: 20, h: 6.8, color: stone, roof: roofD, floor: 0x6a6f76, doors: { w: true, n: true, s: true }, inner: { axis: 'z', dx: 0, dz: 0 }, winW: 2.2 });
    [[25.2, 0.5], [25.2, 4.0], [25.2, 8.5], [25.2, 11.5]].forEach(p => B.addCyl(p[0], p[1], 0.28, 4.4, stone, { kind: 'pillar' }));
    B.addBox(25.0, 6, 2.2, 12.5, 0.36, marbleD, { y: 4.4, noCollide: true });
    B.addBox(31, 6, 8.6, 16, 0.22, 0x9ecdf0, { y: 6.8, noCollide: true });
  }
  // 南侧文物库房（门朝北）+ 装卸棚
  if (B.rectFree(0, 30, 18, 8.5, 1.8)) {
    B.addBuilding({ x: 0, z: 30, w: 18, d: 8.5, h: 5.6, color: 0xb4aa98, roof: 0x5a5148, floor: 0x6a6f76, doors: { n: true, s: true, e: true, w: true }, inner: { axis: 'x', dx: 0, dz: 0 }, winW: 1.8 });
    B.addBox(0, 24.8, 9.0, 1.8, 0.16, roofD, { y: 3.5, noCollide: true });
  }
  // 东南雕塑花园：玻璃金字塔展亭 + 基座
  const px = 27, pz = 27;
  B.addBox(px, pz, 7.5, 7.5, 0.35, marbleD, { kind: 'wall' });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.addCyl(px + sx * 3.4, pz + sz * 3.4, 0.16, 4.4, marble, { kind: 'pillar' });
  B.addBox(px, pz, 6.6, 6.6, 0.2, 0xa8d8ee, { y: 4.4, noCollide: true });
  B.addBox(px, pz, 3.6, 3.6, 0.42, 0x9ecdf0, { y: 4.6, noCollide: true });
  B.addBox(px, pz, 1.3, 1.3, 0.36, 0x9ecdf0, { y: 5.02, noCollide: true });
  // 西南露天茶座 / 长廊
  [[-27, 27], [-25, 31], [-21, 27], [-19, 31]].forEach(p => B.addCyl(p[0], p[1], 0.14, 3.0, teal, { kind: 'pillar' }));
  B.addBox(-23, 29, 9.5, 6.5, 0.18, 0x3a7a8a, { y: 3.0, noCollide: true });
  [[-26, 25], [-20, 33]].forEach(p => B.tryCrate(p[0], p[1], 2.0, 1.8, 0x7a5c3a));
  // 东西长廊柱廊连接主馆与两翼
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 4; i++) B.addCyl(sx * (13 + i * 3.2), -18, 0.26, 4.8, marble, { kind: 'pillar' });
    B.addBox(sx * 17.8, -18, 11.2, 2.4, 0.28, marbleD, { y: 4.8, noCollide: true });
  }
  // 广场景观灯柱 + 主题雕塑座
  const lamp = (x, z) => {
    if (!B.rectFree(x, z, 0.9, 0.9, 0.4)) return;
    B.addCyl(x, z, 0.16, 3.4, iron, { kind: 'pillar' });
    const lb = new THREE.Mesh(UNIT_BOX, mat(0xffe9b0, { emissive: 0xffd27a, ei: 0.85 })); lb.scale.set(0.56, 0.56, 0.56); lb.position.set(x, 3.75, z); B.group.add(lb);
    B.addBox(x, z, 0.7, 0.7, 0.12, iron, { y: 4.05, noCollide: true });
  };
  [[-9, 10], [9, 10], [-9, 2], [9, 2], [-13, -7], [13, -7], [0, -12], [0, 18]].forEach(p => lamp(p[0], p[1]));
  _stdProps(B, {
    sandbags: [[-11, -14, 4.4, false], [11, -14, 4.4, false], [-13, 17, 4.0, true], [13, 17, 4.0, true], [-20, 2, 4.2, true], [20, 2, 4.2, true]],
    crates: [[-37, -20], [37, -20], [-38, 14], [38, 14], [-12, 34], [12, 34], [-18, -30], [18, -30]],
    barrels: [[34, 22], [36, 26], [-36, 22], [-34, 33], [14, 38], [-14, 38]],
    trees: [[-37, -33], [37, -33], [-37, 32], [37, 33], [-17, 38], [17, 38], [37, 2], [-37, 2]],
    lamps: []
  }, lamp);
}

/* ---- 3. 银轨枢纽站 94×94 train：候车大厅 / 月台雨棚 / 两列列车 / 天桥 / 调度楼 ---- */
function layRailway(B, S, R) {
  const concrete = 0xb0b4b6, concreteD = 0x6e767c, roofD = 0x44525e, roofB = 0x3a6a9a, floorC = 0x888e92, iron = 0x3c444c, yellow = 0xe0b43a, trainA = 0x2f6faa, trainB = 0xb54438, steel = 0x8a949e, wood = 0x7a5e42, green = 0x3f7a55;
  // 站前广场（大厅南侧）
  B.addBox(0, 34, 28, 12, 0.06, 0xa2a6a8, { kind: 'floor', noCollide: true });
  // 南侧候车大厅（北门 + 东/西门 + 售票口雨棚）
  if (B.rectFree(0, 28, 26, 10.5, 1.8)) {
    B.addBuilding({ x: 0, z: 28, w: 26, d: 10.5, h: 8.2, color: concrete, roof: roofB, floor: 0x6a7076, doors: { n: true, s: true, e: true, w: true }, inner: { axis: 'x', dx: 0, dz: 0 }, winW: 2.6 });
    B.addBox(0, 22.2, 12, 2.4, 0.26, concreteD, { kind: 'floor', noCollide: true });
    B.addBox(0, 22.6, 9.0, 2.8, 0.4, roofB, { y: 4.8, noCollide: true });
    [[-4.6, 22.5], [4.6, 22.5]].forEach(p => B.addCyl(p[0], p[1], 0.26, 4.8, concreteD, { kind: 'pillar' }));
    // 站名竖排标识 + 时钟
    B.addBox(0, 33.3, 7.2, 0.12, 1.5, roofB, { y: 6.6, noCollide: true });
    B.addCyl(0, 33.2, 0.75, 0.16, 0xf0f2f4, { kind: 'pillar', y: 5.4 });
  }
  // 站台（2 座高台，不阻挡行走的视觉平台）+ 黄色安全线 + 雨棚立柱
  [-7.5, -19].forEach(pz => {
    B.addBox(0, pz, 58, 4.4, 0.16, 0x8a8e92, { kind: 'floor', noCollide: true });
    B.addBox(0, pz - 2.0, 56, 0.22, 0.06, yellow, { kind: 'floor', noCollide: true, y: 0.16 });
    for (let i = -3; i <= 3; i++) {
      B.addCyl(i * 8.5, pz, 0.18, 4.5, steel, { kind: 'pillar' });
      if (i < 3) B.addBox(i * 8.5 + 4.25, pz, 8.6, 4.6, 0.18, 0x6e8aa4, { y: 4.5, noCollide: true });
    }
    B.addBox(0, pz, 56, 0.16, 0.36, 0x9ab8d0, { y: 4.68, noCollide: true });
  });
  // 两条铁轨（道砟 + 枕木 + 钢轨）
  [-13, -25].forEach(tz => {
    B.addBox(0, tz, 70, 3.0, 0.045, 0x5a5650, { kind: 'floor', noCollide: true });
    for (let i = -16; i <= 16; i++) B.addBox(i * 2.0, tz, 1.9, 0.28, 0.08, 0x4a4038, { kind: 'floor', noCollide: true, y: 0.045 });
    [-0.75, 0.75].forEach(dz => B.addBox(0, tz + dz, 68, 0.14, 0.14, 0x9aa4ae, { kind: 'floor', noCollide: true, y: 0.125 }));
  });
  // 西侧 1 号列车（蓝白涂装，停靠 1 站台；避开左侧 A 方出生走廊 x≈-34）
  {
    const tz = -12.2, tx = -11;
    B.addBox(tx, tz, 34, 2.7, 3.1, trainA, { kind: 'crate' });
    B.addBox(tx, tz, 34.3, 2.85, 0.42, 0xd8dde0, { kind: 'floor', noCollide: true, y: 2.3 });
    B.addBox(tx, tz, 34.35, 0.14, 0.42, 0xe6c24a, { kind: 'floor', noCollide: true, y: 1.5 });
    for (let i = 0; i < 8; i++) B.addBox(tx - 15 + i * 4.2, tz - 1.38, 2.3, 0.08, 0.72, 0x9fd2ee, { kind: 'floor', noCollide: true, y: 2.15 });
    B.addBox(tx + 14.6, tz, 0.8, 2.72, 2.55, 0x22303a, { kind: 'crate' });
    B.addBox(tx + 14.6, tz, 0.1, 2.4, 1.15, 0x9fd2ee, { kind: 'floor', noCollide: true, y: 2.1 });
  }
  // 东侧 2 号列车（红白涂装，停靠 2 站台；避开右侧 B 方出生走廊 x≈+34）
  {
    const tz = -24.4, tx = 17;
    B.addBox(tx, tz, 26, 2.7, 3.1, trainB, { kind: 'crate' });
    B.addBox(tx, tz, 26.3, 2.85, 0.42, 0xd8dde0, { kind: 'floor', noCollide: true, y: 2.3 });
    B.addBox(tx, tz, 26.35, 0.14, 0.42, 0xe6c24a, { kind: 'floor', noCollide: true, y: 1.5 });
    for (let i = 0; i < 7; i++) B.addBox(tx - 11 + i * 3.6, tz - 1.38, 2.1, 0.08, 0.72, 0x9fd2ee, { kind: 'floor', noCollide: true, y: 2.15 });
    B.addBox(tx - 10.6, tz, 0.8, 2.72, 2.55, 0x22303a, { kind: 'crate' });
  }
  // 横跨两站台的人行天桥（高架装饰 + 台阶柱 + 蓝色栏杆）
  {
    const bx = 27;
    B.addBox(bx, -17.5, 4.4, 22, 0.38, 0x4e7ea8, { y: 5.6, noCollide: true });
    [-0.0, 0.0].forEach(() => { });
    for (const sz of [-28, -17.5, -7]) {
      [[-2.0, 2.0]].forEach(o => { B.addCyl(bx + o[0], sz, 0.28, 5.6, steel, { kind: 'pillar' }); B.addCyl(bx - o[0], sz, 0.28, 5.6, steel, { kind: 'pillar' }); });
    }
    for (const dx of [-2.0, 2.0]) {
      B.addBox(bx + dx, -17.5, 0.16, 22, 0.72, 0xa8d0e8, { y: 6.4, noCollide: true });
      B.addBox(bx + dx, -17.5, 0.16, 22, 0.14, 0xe0b43a, { y: 5.6, noCollide: true });
    }
    // 两侧楼梯（斜梁，视觉）
    B.addBox(bx - 4.4, -8.4, 4.6, 0.32, 0.2, 0x4e7ea8, { y: 4.6, noCollide: true });
    B.addBox(bx + 4.4, -26.6, 4.6, 0.32, 0.2, 0x4e7ea8, { y: 4.8, noCollide: true });
  }
  // 东北角调度楼（玻璃带 + 天线）
  if (B.rectFree(32, -36, 8, 8, 1.4)) {
    B.addBuilding({ x: 32, z: -36, w: 7.2, d: 7.2, h: 12.5, color: concrete, roof: roofD, floor: concreteD, doors: { s: true, w: true }, win: false });
    const band = new THREE.Mesh(UNIT_BOX, mat(0x9fe6ff, { emissive: 0x63e2ff, ei: 0.55 })); band.scale.set(7.5, 1.3, 7.5); band.position.set(32, 11.4, -36); B.group.add(band);
    B.addBox(32, -36, 8.2, 8.2, 0.36, roofD, { y: 12.5, noCollide: true });
    B.addBox(32, -36, 0.14, 0.14, 4.2, 0xb0b8be, { y: 14.6, noCollide: true });
  }
  // 中北机务段检修库（门朝南 + 大屋顶；让开左侧 A 方出生走廊）
  if (B.rectFree(-10, -35, 14, 8.5, 1.6)) {
    B.addBuilding({ x: -10, z: -35, w: 14, d: 8.5, h: 6.6, color: 0xb8a68c, roof: 0x6a5a4a, floor: 0x6a7076, doors: { s: true, e: true, n: true }, inner: { axis: 'x', dx: 0, dz: 0 }, winW: 2.0 });
    B.addBox(-13.5, -30.4, 3.4, 0.2, 3.6, 0x3a4248, { y: 1.4, noCollide: true });
    B.addBox(-6.5, -30.4, 3.4, 0.2, 3.6, 0x3a4248, { y: 1.4, noCollide: true });
  }
  // 西南行李房 + 货运棚
  [[-33, 22], [-24, 22], [-33, 31], [-24, 31]].forEach(p => B.addCyl(p[0], p[1], 0.18, 4.0, steel, { kind: 'pillar' }));
  B.addBox(-28.5, 26.5, 10.5, 10.2, 0.22, roofD, { y: 4.0, noCollide: true });
  B.addBox(-31.5, 26.5, 3.8, 2.0, 2.0, 0x7a5c3a, { kind: 'crate' });
  B.addBox(-26.2, 27.0, 2.8, 2.6, 1.5, trainA, { kind: 'crate' });
  // 东侧出租车/落客区雨棚
  [[22, 30], [32, 30], [22, 38], [32, 38]].forEach(p => B.addCyl(p[0], p[1], 0.16, 3.8, concreteD, { kind: 'pillar' }));
  B.addBox(27, 34, 11, 9.2, 0.2, green, { y: 3.8, noCollide: true });
  // 路灯
  const lamp = (x, z) => {
    if (!B.rectFree(x, z, 0.9, 0.9, 0.4)) return;
    B.addCyl(x, z, 0.14, 3.8, iron, { kind: 'pillar' });
    const lb = new THREE.Mesh(UNIT_BOX, mat(0xfff0c0, { emissive: 0xffd27a, ei: 0.9 })); lb.scale.set(0.52, 0.5, 0.52); lb.position.set(x, 4.1, z); B.group.add(lb);
    B.addBox(x, z, 0.7, 0.7, 0.12, iron, { y: 4.4, noCollide: true });
  };
  [[-9, 35], [9, 35], [-12, 21], [12, 21], [-9, -2], [9, -2], [-12, -17], [38, -8], [38, 8]].forEach(p => lamp(p[0], p[1]));
  // 绿色垃圾桶 / 长椅 / 行包车 / 小树
  [[-11, 11], [11, 11], [-11, -8], [11, -8]].forEach(p => { B.addBox(p[0], p[1], 0.9, 4.2, 0.5, wood, { kind: 'crate' }); });
  _stdProps(B, {
    sandbags: [[-14, 14, 4.4, false], [14, 14, 4.4, false], [-14, -18, 4.2, true], [14, -18, 4.2, true], [-38, -18, 4.4, true], [38, 20, 4.4, true]],
    crates: [[-39, -20], [39, -18], [-40, 12], [40, 12], [-14, 40], [14, 40], [-39, 2], [18, -38], [-18, -38], [6, 38]],
    barrels: [[-36, 35], [-31, 36], [38, 26], [37, 35], [-14, -26], [14, -32]],
    trees: [[-40, -42], [42, -42], [-40, 42], [42, 42], [-16, 41], [16, 41], [40, 6], [-42, 4]]
  }, lamp);
}

/* ---- 4. 潮汐船厂 92×92 harbor overcast：干船坞船体 / 两座龙门吊 / 焊接车间 / 仓库 / 调度楼 ---- */
function layShipyard(B, S, R) {
  const concrete = 0xa2a8aa, concreteD = 0x626a70, steel = 0x7a8a96, steelD = 0x46525c, hullR = 0xa84838, hullD = 0x2f3a42, hullW = 0xd0d6d8, yellow = 0xe6b43a, roofD = 0x4a5862, roofB = 0x3a6a94, floorC = 0x80888c, iron = 0x363e44, wood = 0x7a5e42, blue = 0x2f6faa;
  // 中央船坞广场 + 装配通道
  B.addBox(0, 4, 16, 32, 0.06, concreteD, { kind: 'floor', noCollide: true });
  // 西侧干船坞：坞墙 + 船体（船艏朝北）+ 甲板上层建筑
  {
    const dx = -25, dz = 4, len = 27;
    B.addBox(dx, dz, 15.5, len + 3.2, 0.35, 0x596166, { kind: 'floor', noCollide: true });
    // 两侧坞壁（低墙）
    B.addBox(dx - 6.2, dz, 1.0, len, 1.6, concrete, { kind: 'wall' });
    B.addBox(dx + 6.2, dz - 3, 1.0, len - 6, 1.6, concrete, { kind: 'wall' });
    B.addBox(dx - 6.2, dz, 1.0, len, 0.18, yellow, { kind: 'floor', noCollide: true, y: 1.6 });
    B.addBox(dx + 6.2, dz - 3, 1.0, len - 6, 0.18, yellow, { kind: 'floor', noCollide: true, y: 1.6 });
    // 船体：主船壳 + 艏部收窄 + 红色水线 + 白色上层 + 舷窗
    B.addBox(dx, dz + 1, 9.2, len - 5, 5.4, hullD, { kind: 'crate' });
    B.addBox(dx, dz - 15.5, 6.2, 5.0, 4.4, hullD, { kind: 'crate' });
    B.addBox(dx, dz - 17.8, 3.0, 2.4, 3.0, hullD, { kind: 'crate' });
    B.addBox(dx, dz + 1, 9.4, len - 5, 0.9, hullR, { kind: 'floor', noCollide: true, y: 0.55 });
    B.addBox(dx, dz - 15.5, 6.4, 5.0, 0.8, hullR, { kind: 'floor', noCollide: true, y: 0.55 });
    B.addBox(dx, dz + 1, 9.3, len - 5.2, 0.18, hullW, { kind: 'floor', noCollide: true, y: 5.35 });
    // 上层建筑 / 舰桥 / 烟囱 / 桅杆
    B.addBox(dx, dz + 7, 6.8, 9.0, 4.6, hullW, { kind: 'crate' });
    B.addBox(dx, dz + 7, 6.9, 9.1, 0.42, roofB, { kind: 'floor', noCollide: true, y: 5.2 });
    B.addBox(dx, dz + 2.2, 4.6, 2.4, 2.2, 0x8a969e, { kind: 'crate' });
    for (let i = 0; i < 5; i++) B.addBox(dx - 2.75, dz - 5 + i * 3.2, 4.4, 0.08, 0.55, 0x27323a, { kind: 'floor', noCollide: true, y: 4.2 });
    B.addCyl(dx, dz + 10.0, 1.15, 3.2, 0x3c464e, { kind: 'pillar' });
    B.addCyl(dx, dz + 10.0, 1.24, 0.6, 0xc84a38, { kind: 'pillar', y: 3.2 });
    B.addBox(dx, dz + 4.6, 0.18, 0.18, 5.4, 0x8a949c, { y: 11.4, noCollide: true });
    B.addBox(dx, dz + 4.6, 3.0, 0.12, 0.12, 0x8a949c, { y: 13.2, noCollide: true });
    // 船艏吊臂
    B.addCyl(dx, dz - 14, 0.22, 6.2, yellow, { kind: 'pillar', y: 4.6 });
  }
  // 两座巨型龙门吊（跨干船坞，黄色桁架 + 吊钩）
  for (const gz of [-9, 17]) {
    for (const sx of [-1, 1]) {
      B.addBox(-25 + sx * 9.0, gz, 1.0, 1.4, 13.0, yellow, { kind: 'wall' });
      B.addBox(-25 + sx * 9.0, gz, 2.2, 4.6, 0.55, 0x6e5a2a, { kind: 'floor', noCollide: true });
      B.addBox(-25 + sx * 9.0, gz, 0.2, 0.9, 12.4, 0xb08a2a, { kind: 'floor', noCollide: true });
    }
    B.addBox(-25, gz, 19.4, 1.8, 1.3, yellow, { y: 12.8, noCollide: true });
    B.addBox(-25, gz, 16.5, 0.9, 0.8, 0xb08a2a, { y: 14.1, noCollide: true });
    B.addBox(-25, gz, 3.4, 2.4, 1.4, 0xf0c040, { y: 14.9, noCollide: true });
    B.addBox(-25, gz, 0.12, 0.12, 5.2, 0x30383e, { y: 10.0, noCollide: true });
    B.addBox(-25, gz, 1.0, 0.8, 0.55, 0x30383e, { y: 6.6, noCollide: true });
    const wl = new THREE.Mesh(UNIT_BOX, mat(0xffe28a, { emissive: 0xffcf5a, ei: 0.9 })); wl.scale.set(0.42, 0.42, 0.42); wl.position.set(-25, 13.4, gz); B.group.add(wl);
  }
  // 东侧焊接车间（门朝西 + 北门 + 通风管 + 屋顶天窗）
  if (B.rectFree(28, 2, 14, 20, 1.8)) {
    B.addBuilding({ x: 28, z: 2, w: 14, d: 20, h: 6.8, color: steel, roof: roofD, floor: 0x646e76, doors: { w: true, n: true, s: true }, inner: { axis: 'z', dx: 0, dz: 0 }, winW: 2.2 });
    B.addBox(28, 2, 9.6, 12.4, 0.22, 0x9ed0e8, { y: 6.8, noCollide: true });
    for (const pz of [-5, 0, 5]) B.addCyl(34.0, pz, 0.7, 2.2, 0x6a747c, { kind: 'pillar', y: 6.8 });
    B.addBox(20.9, 2, 2.6, 4.6, 0.28, roofB, { y: 4.2, noCollide: true });
    [[20.8, 0], [20.8, 4]].forEach(p => B.addCyl(p[0], p[1], 0.2, 4.2, steelD, { kind: 'pillar' }));
  }
  // 北侧仓库（门朝南 + 装卸口）
  if (B.rectFree(0, -33, 20, 9.5, 1.8)) {
    B.addBuilding({ x: 0, z: -33, w: 20, d: 9.5, h: 5.8, color: 0xb0a694, roof: 0x6a5a4e, floor: 0x6a7076, doors: { s: true, e: true, w: true }, inner: { axis: 'x', dx: 0, dz: 0 }, winW: 2.0 });
    B.addBox(0, -27.9, 10.5, 1.8, 0.2, roofD, { y: 3.8, noCollide: true });
  }
  // 东北港务调度楼（玻璃带）
  if (B.rectFree(28, -31, 11, 8, 1.4)) {
    B.addBuilding({ x: 28, z: -31, w: 10.4, d: 7.6, h: 9.2, color: concrete, roof: roofD, floor: steelD, doors: { s: true, w: true }, winW: 2.2 });
    const band = new THREE.Mesh(UNIT_BOX, mat(0x9fe6ff, { emissive: 0x63e2ff, ei: 0.55 })); band.scale.set(10.8, 1.2, 8.0); band.position.set(28, 8.1, -31); B.group.add(band);
  }
  // 西北小仓库 + 工具房
  if (B.rectFree(-32, -32, 12, 8, 1.4)) B.addBuilding({ x: -32, z: -32, w: 12, d: 8, h: 5.2, color: 0x9aa6a0, roof: roofB, floor: 0x646e76, doors: { s: true, e: true, w: true }, winW: 2.0 });
  // 南侧油漆库 / 氧气瓶棚（棚顶 + 立柱 + 桶）
  [[-8, 32], [8, 32], [-8, 39], [8, 39]].forEach(p => B.addCyl(p[0], p[1], 0.18, 3.8, steelD, { kind: 'pillar' }));
  B.addBox(0, 35.5, 17, 8.2, 0.22, 0x8a6a4a, { y: 3.8, noCollide: true });
  [[-4.8, 35], [-2.4, 35], [0, 35], [2.4, 35], [4.8, 35]].forEach((p, i) => B.addCyl(p[0], p[1], 0.62, 1.35, i % 2 ? 0x3a78b0 : 0xc85a3a, { kind: 'pillar' }));
  // 集装箱堆 / 船用部件（螺旋桨、舵）装饰
  B.addCyl(-4, 26, 2.2, 0.4, 0xb08a3a, { kind: 'floor', noCollide: true, y: 1.2 });
  B.addCyl(-4, 26, 0.7, 1.0, 0x6a5a2a, { kind: 'floor', noCollide: true, y: 0.4 });
  [[12, -18, 6.4, 3.0, 2.7, 0], [12, -13.6, 6.4, 3.0, 2.7, 2], [39, 22, 3.0, 6.4, 2.7, 1], [-9, -22, 6.4, 3.0, 2.7, 3], [8, 20, 5.6, 2.8, 2.5, 1]].forEach(q => B.addBox(q[0], q[1], q[2], q[3], q[4], q[5] === 0 ? blue : q[5] === 1 ? 0x9a3a30 : q[5] === 2 ? 0x3a7a5a : 0x8a6a2a, { kind: 'crate' }));
  // 路灯 + 系缆桩
  const lamp = (x, z) => {
    if (!B.rectFree(x, z, 0.9, 0.9, 0.4)) return;
    B.addCyl(x, z, 0.14, 4.0, iron, { kind: 'pillar' });
    const lb = new THREE.Mesh(UNIT_BOX, mat(0xdff2ff, { emissive: 0x9ed8ff, ei: 0.85 })); lb.scale.set(0.55, 0.46, 0.55); lb.position.set(x, 4.35, z); B.group.add(lb);
    B.addBox(x, z, 0.72, 0.72, 0.12, iron, { y: 4.62, noCollide: true });
  };
  [[-7, -8], [7, -8], [-7, 14], [7, 14], [-12, 24], [13, -22], [-12, -16], [38, -12]].forEach(p => lamp(p[0], p[1]));
  _stdProps(B, {
    sandbags: [[-7, 5, 4.6, true], [7, 5, 4.6, true], [-8, 22, 4.4, false], [8, 22, 4.4, false], [14, -6, 4.4, true], [-12, 10, 4.2, true]],
    crates: [[-39, 12], [-39, 20], [40, 12], [40, 34], [-14, 42], [14, 42], [-42, -10], [-40, -40], [40, -40], [20, -10]],
    barrels: [[-19, 22], [-20, 25], [20, 22], [38, 5], [38, 8], [-38, 36], [38, 38]],
    trees: [[-42, -42], [42, -42], [-42, 40], [42, 40], [-20, -40], [20, -40], [-40, -22], [41, -22]]
  }, lamp);
}

/* ---- 5. 金穗农庄 90×90 desert：红顶谷仓 / 筒仓 / 农舍 / 温室 / 风车 / 草垛 ---- */
function layFarmland(B, S, R) {
  const red = 0xa84432, redD = 0x7a3328, cream = 0xd4c4a4, tan = 0xc4a878, wood = 0x7a5c3a, woodD = 0x5e462c, roofD = 0x5a4a3e, roofR = 0x8a3a2c, steel = 0xa8b0b4, steelD = 0x6a747a, yellow = 0xd8b84a, green = 0x4f8a4a, hay = 0xd8b85a, dirt = 0xb09a70, iron = 0x3e444a, blue = 0x4a90c0;
  // 中央泥土地院落
  B.addBox(0, 4, 26, 24, 0.05, dirt, { kind: 'floor', noCollide: true });
  // 北侧红顶大谷仓（南门 + 大双开门 + 门顶草叉标志）
  if (B.rectFree(0, -30, 18, 11, 1.8)) {
    B.addBuilding({ x: 0, z: -30, w: 18, d: 11, h: 7.4, color: red, roof: roofD, floor: 0x6a5a48, doors: { s: true, e: true, w: true }, inner: { axis: 'z', dx: 0, dz: 0 }, winW: 2.0 });
    B.addBox(0, -24.4, 9.2, 2.2, 0.3, 0x9a3a2c, { y: 4.6, noCollide: true });
    B.addBox(0, -24.45, 3.8, 0.14, 4.4, 0x6e2c22, { y: 0, noCollide: true });
    B.addBox(0, -24.5, 0.14, 0.16, 4.4, 0x6e2c22, { y: 0, noCollide: true });
    B.addBox(0, -34.6, 10.5, 0.12, 3.6, cream, { y: 8.2, noCollide: true });
    B.addBox(0, -30, 13, 7.2, 0.24, 0x3a3a3a, { y: 7.4, noCollide: true });
  }
  // 西北两座筒仓（圆筒 + 锥顶 + 外爬梯 + 输送管）
  [[-27, -23], [-33, -16]].forEach((p, i) => {
    B.addCyl(p[0], p[1], 3.2, 9.2, steel, { kind: 'pillar' });
    B.addCyl(p[0], p[1], 3.5, 0.35, steelD, { kind: 'pillar', y: 9.2 });
    B.addCyl(p[0], p[1], 2.0, 1.8, roofD, { kind: 'pillar', y: 9.55 });
    B.addCyl(p[0], p[1], 0.52, 1.0, 9.2, { kind: 'pillar', y: 11.3 });
    B.addBox(p[0] + 2.9, p[1], 0.25, 0.55, 8.2, steelD, { kind: 'floor', noCollide: true });
    B.addBox(p[0] + 2.9, p[1], 0.7, 0.7, 0.22, yellow, { kind: 'floor', noCollide: true, y: 8.2 });
  });
  B.addBox(-30, -19.5, 9.4, 1.0, 0.9, steelD, { y: 7.4, noCollide: true });
  // 东侧农舍（门朝西 + 门廊 + 烟囱 + 花圃）
  if (B.rectFree(29, -10, 12, 11, 1.6)) {
    B.addBuilding({ x: 29, z: -10, w: 12, d: 11, h: 6.0, color: cream, roof: roofR, floor: 0x8a7258, doors: { w: true, s: true, n: true }, inner: { axis: 'x', dx: 0, dz: 0 }, winW: 2.2 });
    B.addBox(22.6, -10, 2.2, 6.0, 0.22, 0x8a6a4a, { y: 3.6, noCollide: true });
    [[22.2, -12.4], [22.2, -7.6]].forEach(p => B.addCyl(p[0], p[1], 0.18, 3.6, wood, { kind: 'pillar' }));
    B.addBox(31.5, -13, 1.4, 1.4, 2.6, 0x8a6a5a, { y: 6.4, noCollide: true });
    B.addBox(26, -4.4, 5.0, 1.2, 0.45, 0x5a8a4a, { kind: 'floor', noCollide: true });
  }
  // 西侧温室大棚（玻璃棚 + 骨架 + 菜畦）
  if (B.rectFree(-29, 8, 11, 20, 1.4)) {
    B.addBox(-29, 8, 10.6, 19.0, 0.12, 0x8a7a5a, { kind: 'floor', noCollide: true });
    for (let i = 0; i < 6; i++) {
      for (const sx of [-1, 1]) B.addCyl(-29 + sx * 5.0, -1 + i * 3.6, 0.12, 3.4, steel, { kind: 'pillar' });
      B.addBox(-29, -1 + i * 3.6, 10.2, 0.16, 0.16, steel, { y: 3.4, noCollide: true });
    }
    B.addBox(-29, 8, 10.8, 19.4, 0.16, 0xbfe4ee, { y: 3.45, noCollide: true });
    B.addBox(-29, 8, 2.0, 17.5, 0.14, 0xd2eef4, { y: 3.7, noCollide: true });
    for (let i = 0; i < 4; i++) B.addBox(-30.8, -0.5 + i * 5.4, 3.0, 3.8, 0.22, i % 2 ? 0x4a8a3e : 0x5a9a4a, { kind: 'floor', noCollide: true, y: 0.16 });
  }
  // 东南风车（石塔 + 四叶风轮 + 尾桁）
  {
    const wx = 28, wz = 27;
    B.addCyl(wx, wz, 2.2, 2.0, 0x9a948a, { kind: 'pillar' });
    B.addCyl(wx, wz, 1.7, 9.6, cream, { kind: 'pillar', y: 1.7 });
    B.addCyl(wx, wz, 2.1, 0.4, roofR, { kind: 'pillar', y: 11.0 });
    B.addCyl(wx, wz, 0.3, 1.4, wood, { kind: 'pillar', y: 11.4 });
    // 风轮：4 片木叶（朝西/朝东，用竖板 + 横板拼）
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2 + 0.4;
      B.addBox(wx + Math.cos(a) * 3.1, wz - 1.5 + Math.sin(a) * 0.5, 6.2, 0.16, 1.5, 0xe0d0a8, { y: 10.4 + Math.sin(a) * 2.4, noCollide: true });
    }
    B.addCyl(wx - 1.7, wz, 0.36, 0.8, wood, { kind: 'pillar', y: 10.4 });
  }
  // 南侧牲口棚（敞开式棚顶 + 干草 + 木栏）+ 水槽
  if (B.rectFree(0, 32, 20, 8, 1.6)) {
    B.addBuilding({ x: 0, z: 32, w: 18, d: 7.6, h: 4.6, color: wood, roof: roofD, floor: 0x7a6a52, doors: { n: true, e: true, w: true, s: true }, winW: 1.6 });
    B.addBox(0, 27.7, 10, 1.6, 0.16, 0x4a3c2e, { y: 3.4, noCollide: true });
    B.addBox(-10.6, 31, 2.2, 4.2, 0.7, woodD, { kind: 'crate' });
    B.addBox(10.6, 31, 2.2, 4.2, 0.7, woodD, { kind: 'crate' });
  }
  // 麦田 / 玉米地（条纹垄田，装饰不阻挡；第 176 批登记禁建区，避免补建街区房屋压到田垄上同高闪烁）
  B.buildAvoid = [[14, 28, 2, 18]];
  for (let i = 0; i < 6; i++) B.addBox(-5 + i * 2.0, -12, 1.35, 14, 0.12, i % 2 ? 0x8a9a42 : 0xb0a44a, { kind: 'floor', noCollide: true });
  for (let i = 0; i < 5; i++) B.addBox(17 + i * 2.0, 10, 1.3, 12, 0.12, i % 2 ? 0x8a9a42 : 0xb0a44a, { kind: 'floor', noCollide: true });
  // 筒仓到谷仓的架空输送管
  B.addBox(-22, -27, 14, 0.55, 0.55, steelD, { y: 6.8, noCollide: true });
  B.addBox(-15.5, -26.2, 0.25, 0.25, 6.8, steel, { kind: 'pillar' });
  // 干草垛（圆捆 + 方捆）、水塘、拖拉机棚
  [[8, -16], [11, -14], [9.4, -12.6], [-6, 20], [-2.6, 21.5], [6, 22]].forEach((p, i) => {
    if (i < 3) { B.addCyl(p[0], p[1], 1.15, 1.5, hay, { kind: 'pillar' }); B.addCyl(p[0], p[1], 1.2, 0.12, 0xb89a3e, { kind: 'floor', noCollide: true, y: 1.5 }); }
    else B.addBox(p[0], p[1], 2.6, 1.5, 1.25, hay, { kind: 'crate' });
  });
  // 西南池塘（水面 + 木栈桥 + 岸边芦苇）
  B.addCyl(-28, 31, 5.6, 0.08, 0x3f86b8, { kind: 'floor', noCollide: true, y: 0.06 });
  B.addCyl(-28, 31, 6.4, 0.06, 0x6a8a4a, { kind: 'floor', noCollide: true });
  B.addBox(-24, 31, 8.2, 1.4, 0.18, wood, { y: 0.3, noCollide: true });
  [[-20.2, 30.0], [-20.2, 32.0]].forEach(p => B.addCyl(p[0], p[1], 0.12, 1.0, woodD, { kind: 'pillar' }));
  // 院门 / 木栅栏（低木栏，留出中间通道）
  for (const sx of [-1, 1]) {
    [[sx * 12, -8], [sx * 12, 13]].forEach(p => B.addCyl(p[0], p[1], 0.2, 1.6, woodD, { kind: 'pillar' }));
    B.addBox(sx * 12, 2.5, 0.22, 19, 0.95, wood, { kind: 'wall' });
    B.addBox(sx * 12, 2.5, 0.28, 19, 0.14, woodD, { kind: 'floor', noCollide: true, y: 0.95 });
  }
  // 路灯（农庄马灯）
  const lamp = (x, z) => {
    if (!B.rectFree(x, z, 0.9, 0.9, 0.4)) return;
    B.addCyl(x, z, 0.14, 3.4, iron, { kind: 'pillar' });
    const lb = new THREE.Mesh(UNIT_BOX, mat(0xffe6a0, { emissive: 0xffc85a, ei: 0.9 })); lb.scale.set(0.46, 0.56, 0.46); lb.position.set(x, 3.6, z); B.group.add(lb);
    B.addBox(x, z, 0.64, 0.64, 0.12, iron, { y: 4.0, noCollide: true });
  };
  [[-8, 9], [8, 9], [-8, -8], [8, -8], [-15, 16], [15, -4]].forEach(p => lamp(p[0], p[1]));
  _stdProps(B, {
    sandbags: [[-9, 15, 4.2, false], [9, -21, 4.2, true], [-14, -14, 4.0, false], [15, 18, 4.2, true]],
    crates: [[-38, -38], [38, -36], [-38, 38], [38, 40], [-8, 39], [8, 40], [-20, 22], [15, 32]],
    barrels: [[-11, -24], [-9.5, -22.6], [18, -24], [-38, -8], [40, 4], [-18, 36]],
    trees: [[-40, -30], [40, -22], [-40, 20], [40, 22], [-14, -38], [14, -38], [-40, 6], [40, 34]]
  }, lamp);
}

/* ---- 6. 碧湾度假村 92×92 island（大战场）：主酒店 / 泳池 / 餐厅 / 别墅 / 栈桥 ---- */
function layResort(B0, S, R) {
  const B = layScaledB(B0, S, 92);
  const white = 0xe0dcd0, cream = 0xd8c8a8, sand = 0xd8c49a, roofT = 0xb8664a, roofD = 0x4a5a66, wood = 0x8a6a44, woodD = 0x5e462c, pool = 0x3a9ad4, poolD = 0x2a7ab0, green = 0x4f8a4a, palmC = 0x3f7a42, iron = 0x3e444a, teal = 0x3e8a94, yellow = 0xe0b84a, deck = 0xa8845a;
  // 南部浅湾海水 + 沙滩 + 木质栈桥（全部贴地装饰，不阻挡行走）
  // 第 176 批：海水 .06 → 沙滩 .14 → 木栈桥 .42 分层
  B.addBox(0, 37, 86, 13, 0.06, 0x2f86bc, { kind: 'floor', noCollide: true });
  B.addBox(0, 33.5, 60, 5.0, 0.08, sand, { kind: 'floor', noCollide: true, y: 0.06 });
  B.addBox(0, 39, 7.0, 16, 0.20, wood, { kind: 'floor', noCollide: true, y: 0.22 });
  for (let i = 0; i < 4; i++) for (const sx of [-1, 1]) B.addCyl(sx * 3.2, 32.5 + i * 4.4, 0.18, 1.8, woodD, { kind: 'pillar' });
  B.addBox(0, 46.5, 9.0, 2.4, 0.5, wood, { y: 0.3, noCollide: true });
  B.addBox(0, 46.5, 2.4, 2.4, 1.4, teal, { y: 0.8, noCollide: true });
  // 北侧主酒店（南门 + 东/西门 + 接待雨棚 + 屋顶泳池露台 + 侧面客房翼）
  if (B.rectFree(0, -29, 26, 12, 1.8)) {
    B.addBuilding({ x: 0, z: -29, w: 26, d: 12, h: 9.0, color: white, roof: roofT, floor: 0x7a7066, doors: { s: true, e: true, w: true }, inner: { axis: 'x', dx: 0, dz: 0 }, winW: 2.6 });
    B.addBox(0, -22.4, 12, 2.8, 0.24, roofT, { y: 4.8, noCollide: true });
    [[-5.0, -22.3], [5.0, -22.3]].forEach(p => B.addCyl(p[0], p[1], 0.28, 4.8, cream, { kind: 'pillar' }));
    B.addBox(0, -21.6, 8.8, 2.0, 0.10, 0xc8a878, { kind: 'floor', noCollide: true });
    // 屋顶露台 + 小泳池 + 棕榈盆栽
    B.addBox(0, -31, 14, 5.4, 0.22, deck, { y: 9.0, noCollide: true });
    B.addBox(0, -31, 8.8, 3.2, 0.14, pool, { y: 9.22, noCollide: true });
    B.addBox(0, -31, 9.4, 3.8, 0.08, 0xf0ece0, { y: 9.0, noCollide: true });
    for (const sx of [-1, 1]) { B.addBox(sx * 8.0, -34.6, 7.4, 0.12, 2.4, 0x8ab0c4, { y: 8.2, noCollide: true }); for (let i = 0; i < 6; i++) B.addBox(sx * (4.9 + i * 1.25), -34.6, 0.9, 0.08, 0.9 + (i % 2) * 0.3, 0x6a8ea2, { y: 7.7, noCollide: true }); }
  }
  // 西侧海景餐厅（门朝东 + 遮阳棚 + 露台餐桌）
  if (B.rectFree(-29, -1, 12, 18, 1.6)) {
    B.addBuilding({ x: -29, z: -1, w: 12, d: 18, h: 5.6, color: cream, roof: roofD, floor: 0x8a7a66, doors: { e: true, n: true, s: true }, inner: { axis: 'z', dx: 0, dz: 0 }, winW: 2.4 });
    B.addBox(-22.2, -1, 2.6, 9.0, 0.20, teal, { y: 3.5, noCollide: true });
    [[-21.4, -4.6], [-21.4, 2.6]].forEach(p => B.addCyl(p[0], p[1], 0.18, 3.5, woodD, { kind: 'pillar' }));
    [[-19.2, -5], [-19.2, 2], [-17.4, -2]].forEach(p => { B.addCyl(p[0], p[1], 0.06, 1.5, iron, { kind: 'pillar' }); B.addCyl(p[0], p[1], 0.8, 0.12, white, { kind: 'floor', noCollide: true, y: 1.5 }); });
  }
  // 东侧三栋独栋别墅（门朝西 + 私人小院 + 坡屋顶）
  [[-11, 0xa8d4d0, roofT], [-1, 0xe0c8a0, roofD], [9, 0xd4b8a8, roofT]].forEach((q, i) => {
    const vz = q[0];
    if (!B.rectFree(29, vz, 10, 9, 1.2)) return;
    B.addBuilding({ x: 29, z: vz, w: 9.4, d: 8.1, h: 4.8, color: q[1], roof: q[2], floor: 0x8a7a66, doors: { w: true, s: true }, winW: 2.0 });
    B.addBox(23.4, vz, 2.6, 5.2, 0.18, q[2], { y: 3.1, noCollide: true });
    [[22.4, vz - 2.2], [22.4, vz + 2.2]].forEach(p => B.addCyl(p[0], p[1], 0.14, 3.1, woodD, { kind: 'pillar' }));
    B.addBox(22.2, vz, 2.0, 2.0, 0.12, pool, { kind: 'floor', noCollide: true });
    B.addBox(35.0, vz, 3.4, 3.2, 0.65, 0xf0ece4, { kind: 'crate' });
  });
  // 中央泳池综合体：大泳池 + 浅水儿童池 + 池畔甲板 + 躺椅 + 遮阳伞 + 池中喷泉
  // 第 176 批：池畔甲板 .06 → 池沿 .12 → 水面 .18 分层
  B.addBox(0, 3, 20.5, 14.5, 0.06, deck, { kind: 'floor', noCollide: true });
  B.addBox(-2.2, 3, 12.6, 9.4, 0.06, 0xf0ece0, { kind: 'floor', noCollide: true, y: 0.06 });
  B.addBox(-2.2, 3, 12.0, 8.8, 0.06, pool, { kind: 'floor', noCollide: true, y: 0.12 });
  B.addCyl(7.6, 1.8, 2.5, 0.12, 0xf0ece0, { kind: 'floor', noCollide: true });
  B.addCyl(7.6, 1.8, 2.1, 0.06, 0x69c0e4, { kind: 'floor', noCollide: true, y: 0.12 });
  // 泳池中央喷泉 + 水滑梯
  B.addCyl(-2.2, 3, 1.3, 1.6, 0xe8e2d4, { kind: 'pillar' });
  B.addCyl(-2.2, 3, 1.8, 0.25, 0xd0c8b8, { kind: 'pillar', y: 1.6 });
  const fw = new THREE.Mesh(UNIT_SPH, mat(0xa8e0ff, { emissive: 0x6ec8ff, ei: 0.45 })); fw.scale.set(0.26, 1.2, 0.26); fw.position.set(-2.2, 2.6, 3); B.group.add(fw);
  B.addBox(15.0, 3, 2.6, 8.5, 0.9, 0xe66a4a, { kind: 'crate' });
  B.addBox(15.0, 3, 1.2, 8.9, 0.35, yellow, { y: 0.9, noCollide: true });
  // 池畔躺椅与遮阳伞（木架 + 彩伞）
  const umbCols = [0xe8b84a, 0x3e8a94, 0xe66a5a, 0xe8e4d8];
  [[-11.5, -2.6], [-11.5, 3], [-11.5, 8.6], [9.4, -2.6], [12.6, -2.6], [9.4, 8.4], [12.6, 8.4]].forEach((p, i) => {
    B.addBox(p[0], p[1], 2.6, 0.85, 0.28, 0xe8e2d4, { kind: 'floor', noCollide: true, y: 0.35 });
    B.addCyl(p[0], p[1] + 0.9, 0.06, 2.5, 0x8a8f94, { kind: 'pillar' });
    B.addCyl(p[0], p[1] + 0.9, 1.7, 0.12, umbCols[i % umbCols.length], { kind: 'floor', noCollide: true, y: 2.7 });
  });
  // 泳池南侧池畔酒吧（弧形吧台 + 茅草顶）
  [[-8, 11.7], [-4, 12.6], [0, 13], [4, 12.6], [8, 11.7]].forEach(p => B.addCyl(p[0], p[1], 0.14, 2.8, woodD, { kind: 'pillar' }));
  B.addBox(0, 11.2, 14, 3.2, 0.24, 0xc8a45a, { y: 2.8, noCollide: true });
  B.addBox(0, 11.0, 10.6, 0.95, 1.05, wood, { kind: 'crate' });
  B.addBox(0, 10.45, 10.8, 0.18, 0.22, 0xe8e4d8, { y: 1.05, noCollide: true });
  [[-4.4, 11.3], [0, 12.6], [4.4, 11.3]].forEach((p, i) => B.addCyl(p[0], p[1], 0.34, 1.25, i % 2 ? 0xd85a4a : 0x3e8a94, { kind: 'pillar' }));
  // 西南海滩吧 / 更衣小屋一排
  [[-33, 24, 0x8ad0c8], [-27.5, 27, 0xe0b878], [-22, 24, 0xe89a8a]].forEach((q, i) => {
    if (!B.rectFree(q[0], q[1], 3.6, 3.2, 0.8)) return;
    B.addBuilding({ x: q[0], z: q[1], w: 3.4, d: 3.0, h: 2.8, color: q[2], roof: 0x8a6a44, floor: 0xb09a78, doors: { n: true, e: true }, winW: 1.0 });
  });
  // 东南沙滩排球场（沙地 + 球网柱 + 网带）+ 遮阳伞
  B.addBox(25, 25, 15, 9.5, 0.05, sand, { kind: 'floor', noCollide: true });
  [[25, 30], [25, 20]].forEach(p => B.addCyl(p[0], p[1], 0.12, 2.4, 0xe8e4d8, { kind: 'pillar' }));
  B.addBox(25, 25, 0.1, 9.8, 0.78, 0xe8e4d8, { y: 1.65, noCollide: true });
  [[18, 28.5], [18, 22], [32, 28.5]].forEach((p, i) => { B.addCyl(p[0], p[1], 0.07, 2.4, 0x8a8f94, { kind: 'pillar' }); B.addCyl(p[0], p[1], 1.65, 0.12, umbCols[i % 4], { kind: 'floor', noCollide: true, y: 2.6 }); });
  // 园林棕榈树 / 花坛 / 灌木
  [[-17, -17], [17, -17], [-17, 17], [17, 17], [-34, -12], [36, -15], [-36, 10], [38, 3], [-12, 28], [12, 28], [-35, 32], [35, 32], [-12, -16], [12, -16]].forEach(p => B.tryTree(p[0], p[1], 4.4, 1.7, palmC));
  [[-16, 3, 2.6], [18, -9, 2.4], [-37, 18, 2.4], [37, 20, 2.6]].forEach(p => { B.addBox(p[0], p[1], p[2] * 2, p[2] * 2, 0.5, 0xe0d8c8, { kind: 'floor', noCollide: true }); B.addBox(p[0], p[1], p[2] * 1.7, p[2] * 1.7, 0.62, 0x4f8a4a, { kind: 'floor', noCollide: true, y: 0.04 }); });
  // 度假村入口景观大门（南侧西/东柱 + 横梁）
  [[-10.5, 29.5], [10.5, 29.5]].forEach(p => B.addBox(p[0], p[1], 1.7, 1.7, 5.2, cream, { kind: 'wall' }));
  B.addBox(0, 29.5, 22.7, 1.3, 0.8, 0xb8664a, { y: 5.2, noCollide: true });
  B.addBox(0, 29.5, 6.4, 0.14, 1.2, 0xf0ece0, { y: 5.6, noCollide: true });
  _stdProps(B, {
    sandbags: [[-11, -12, 4.2, false], [11, -12, 4.2, false], [-14, 20, 4.2, true], [14, 20, 4.2, true]],
    crates: [[-38, -36], [38, -36], [-38, 30], [38, 34], [-15, 36], [18, 36]],
    barrels: [[-15, 30], [-18, 30.5], [20, 30], [-38, -6], [38, -6], [-39, 14]],
    trees: []
  });
}

/* ---- 7. 星耀体育城 96×96 urban（大战场）：主体育场环形看台 + 球场 / 游泳馆 / 训练馆 / 商业楼 ---- */
function layStadium(B0, S, R) {
  const B = layScaledB(B0, S, 96);
  const concrete = 0xc4c8cc, concreteD = 0x7a8288, roofD = 0x46525c, roofB = 0x2f6aa8, green = 0x3f8a44, greenD = 0x2f6f3a, trackC = 0xb5533e, white = 0xf0f2f4, steel = 0x8a969e, gold = 0xe8b43e, red = 0xc84a42, blue = 0x3a8ac8, seat = 0x2f6aa8, seat2 = 0xd85a48, iron = 0x3a4248, wood = 0x7a6048, glass = 0x9ed0e8;
  // 中央足球场 + 跑道（全部贴地装饰）
  // 第 176 批：外跑道 .06 → 内跑道 .12 → 草坪 .18 → 草皮条纹 .24 → 白线 .30 → 中圈 .36（逐层 6cm）
  B.addBox(0, 4, 44, 18, 0.06, trackC, { kind: 'floor', noCollide: true, y: 0.06 });
  B.addBox(0, 4, 64, 40, 0.06, 0x8f3c2e, { kind: 'floor', noCollide: true });
  B.addBox(0, 4, 40, 26, 0.06, greenD, { kind: 'floor', noCollide: true, y: 0.12 });
  for (let i = 0; i < 6; i++) B.addBox(0, -7 + i * 4.4, 39, 2.2, 0.06, i % 2 ? green : 0x469a4c, { kind: 'floor', noCollide: true, y: 0.18 });
  // 球场白线（中线 / 中圈 / 禁区 / 边线）
  B.addBox(0, 4, 0.35, 25.6, 0.06, white, { kind: 'floor', noCollide: true, y: 0.24 });
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.8, 3.3, 32), mat(white, { emissive: 0xffffff, ei: 0.05 })); ring.rotation.x = -Math.PI / 2; ring.position.set(0, 0.36, 4); B.group.add(ring);
  for (const sx of [-1, 1]) { B.addBox(sx * 18.5, 4, 0.35, 16.5, 0.06, white, { kind: 'floor', noCollide: true, y: 0.24 }); B.addBox(sx * 13.5, 4, 0.35, 9.6, 0.06, white, { kind: 'floor', noCollide: true, y: 0.24 }); }
  // 四座看台（围合球场，四角留入口通道）：北 / 南 / 西 / 东看台 + 顶棚 + 座椅色带 + 记分牌
  const stands = [
    { x: 0, z: -18.5, w: 36, d: 9.5, side: 's' }, { x: 0, z: 26.5, w: 36, d: 9.5, side: 'n' },
    { x: -29, z: 4, w: 9.5, d: 26.5, side: 'e' }, { x: 29, z: 4, w: 9.5, d: 26.5, side: 'w' }
  ];
  stands.forEach((st, i) => {
    if (!B.rectFree(st.x, st.z, st.w, st.d, 1.2)) return;
    // 看台主体（层叠台阶 + 顶棚）
    B.addBox(st.x, st.z, st.w, st.d, 3.2, concrete, { kind: 'wall' });
    B.addBox(st.x, st.z, st.w + 0.6, st.d + 0.6, 0.8, roofD, { y: 8.2, noCollide: true });
    const cols = [seat, white, seat2, white, seat];
    for (let k = 0; k < 5; k++) {
      const off = (k - 2) * 1.55;
      if (st.w > st.d) B.addBox(st.x, st.z + off, st.w - 1.2, 1.15, 0.45, cols[k], { y: 3.2 + (2 - Math.abs(k - 2)) * 0.8, noCollide: true });
      else B.addBox(st.x + off, st.z, 1.15, st.d - 1.2, 0.45, cols[k], { y: 3.2 + (2 - Math.abs(k - 2)) * 0.8, noCollide: true });
    }
    // 顶棚支撑柱
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.addCyl(st.x + sx * (st.w / 2 - 1.0), st.z + sz * (st.d / 2 - 1.0), 0.26, 8.2, steel, { kind: 'pillar' });
    B.addBox(st.x, st.z, st.w > st.d ? 10 : 2.2, st.w > st.d ? 2.2 : 10, 1.3, roofB, { y: 8.8, noCollide: true });
  });
  // 北看台记分牌（朝向球场南侧）
  B.addBox(0, -23.2, 11.5, 0.6, 4.2, 0x1c2228, { y: 6.2, noCollide: true });
  const scr = new THREE.Mesh(UNIT_BOX, mat(0x9fe6ff, { emissive: 0x63e2ff, ei: 0.6 })); scr.scale.set(9.8, 2.6, 0.16); scr.position.set(0, 8.2, -22.8); B.group.add(scr);
  // 四角高杆泛光灯（16 盏灯阵）
  [[-32, -20], [32, -20], [-32, 28], [32, 28]].forEach((p, i) => {
    if (!B.rectFree(p[0], p[1], 3.2, 3.2, 0.5)) return;
    B.addCyl(p[0], p[1], 0.42, 17.5, steel, { kind: 'pillar' });
    B.addBox(p[0], p[1], 4.2, 0.55, 2.4, iron, { y: 17.5, noCollide: true });
    for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) { const lm = new THREE.Mesh(UNIT_BOX, mat(0xfff4c8, { emissive: 0xffe08a, ei: 1.1 })); lm.scale.set(0.75, 0.68, 0.28); lm.position.set(p[0] - 1.45 + c * 0.96, 18.05 + r * 0.92, p[1] + (i < 2 ? 0.42 : -0.42)); B.group.add(lm); }
  });
  // 体育场外围入口大门：东西南北 4 个安检拱门（两侧柱 + 横梁，中间留 4m 走道）
  [[0, -37], [0, 37], [-40, 4], [40, 4]].forEach((p, i) => {
    const horiz = i < 2;
    for (const s of [-1, 1]) B.addBox(p[0] + (horiz ? s * 3.4 : 0), p[1] + (horiz ? 0 : s * 3.4), 1.6, 1.9, 4.0, concrete, { kind: 'wall' });
    B.addBox(p[0], p[1], horiz ? 8.6 : 1.9, horiz ? 1.9 : 8.6, 0.7, gold, { y: 4.0, noCollide: true });
  });
  // 东侧游泳馆（门朝西 + 玻璃拱顶 + 泳池天窗 + 跳台）
  if (B.rectFree(34, -32, 11, 12, 1.4)) {
    B.addBuilding({ x: 34, z: -32, w: 11, d: 12, h: 6.4, color: white, roof: roofB, floor: 0x7a8a90, doors: { w: true, s: true }, inner: { axis: 'z', dx: 0, dz: 0 }, winW: 2.2 });
    B.addBox(34, -32, 7.8, 8.8, 0.18, glass, { y: 6.4, noCollide: true });
    B.addBox(34, -32, 4.4, 5.2, 0.2, blue, { y: 6.58, noCollide: true });
    B.addBox(34, -32, 2.2, 2.2, 0.5, gold, { y: 6.8, noCollide: true });
  }
  // 西侧训练馆（门朝东 + 大屋顶 + 天窗 + 侧廊）
  if (B.rectFree(-34, -32, 12, 12, 1.4)) {
    B.addBuilding({ x: -34, z: -32, w: 12, d: 12, h: 6.2, color: 0xb8c0c4, roof: roofD, floor: 0x7a8288, doors: { e: true, s: true }, inner: { axis: 'x', dx: 0, dz: 0 }, winW: 2.2 });
    B.addBox(-34, -32, 9.2, 7.2, 0.2, glass, { y: 6.2, noCollide: true });
    B.addBox(-26.8, -32, 2.4, 6.2, 0.2, roofB, { y: 3.8, noCollide: true });
    [[-26.8, -34.4], [-26.8, -29.6]].forEach(p => B.addCyl(p[0], p[1], 0.18, 3.8, steel, { kind: 'pillar' }));
  }
  // 西侧体育用品商场（门朝东 + 广告牌）+ 东南餐饮楼（门朝西）
  if (B.rectFree(-34, 32, 12, 11, 1.4)) {
    B.addBuilding({ x: -34, z: 32, w: 12, d: 11, h: 5.6, color: 0xd8c8b0, roof: 0x9a4a3a, floor: 0x7a8288, doors: { e: true, n: true }, inner: { axis: 'x', dx: 0, dz: 0 }, winW: 2.2 });
    B.addBox(-27.5, 32, 1.2, 7.0, 2.2, red, { y: 4.6, noCollide: true });
    B.addBox(-27.4, 32, 0.14, 4.6, 0.5, white, { y: 5.1, noCollide: true });
  }
  if (B.rectFree(34, 34, 11, 10, 1.4)) {
    B.addBuilding({ x: 34, z: 34, w: 11, d: 10, h: 5.4, color: 0xd8b898, roof: roofD, floor: 0x7a8288, doors: { w: true, n: true }, inner: { axis: 'x', dx: 0, dz: 0 }, winW: 2.2 });
    B.addBox(28.8, 34, 2.2, 6.0, 0.22, gold, { y: 3.8, noCollide: true });
    [[28.6, 32], [28.6, 36]].forEach(p => B.addCyl(p[0], p[1], 0.16, 3.8, steel, { kind: 'pillar' }));
  }
  // 南北商业步行街：遮阳廊架 + 长椅 + 小售卖亭
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 3; i++) B.addCyl(sx * 13.0, -32 - i * 4.2, 0.16, 3.4, steel, { kind: 'pillar' });
    B.addBox(sx * 13.0, -36.2, 3.4, 12.6, 0.2, gold, { y: 3.4, noCollide: true });
  }
  [[-16, -34, 0x3a8ac8], [16, -34, 0xc85a4a], [-16, 36, 0x4a9a5a], [16, 36, 0xe0a83a]].forEach((q, i) => { B.addBox(q[0], q[1], 2.8, 2.8, 2.6, q[2], { kind: 'crate' }); B.addBox(q[0], q[1], 3.2, 3.2, 0.24, roofD, { y: 2.6, noCollide: true }); });
  // 场馆外绿化带 + 花坛 + 路灯
  [[-20, -40], [20, -40], [-20, 40], [20, 40], [-42, -12], [42, -12], [-42, 18], [42, 18]].forEach(p => B.tryTree(p[0], p[1], 3.2, 1.5, 0x4a7a3a));
  [[-22, -37], [22, -37], [-22, 37], [22, 37]].forEach(p => { B.addBox(p[0], p[1], 3.0, 3.0, 0.45, white, { kind: 'floor', noCollide: true }); B.addBox(p[0], p[1], 2.4, 2.4, 0.55, 0x4f8a4a, { kind: 'floor', noCollide: true, y: 0.04 }); });
  const lamp = (x, z) => {
    if (!B.rectFree(x, z, 0.9, 0.9, 0.4)) return;
    B.addCyl(x, z, 0.14, 4.2, iron, { kind: 'pillar' });
    const lb = new THREE.Mesh(UNIT_BOX, mat(0xfff4d0, { emissive: 0xffd98a, ei: 0.9 })); lb.scale.set(0.56, 0.5, 0.56); lb.position.set(x, 4.5, z); B.group.add(lb);
    B.addBox(x, z, 0.76, 0.76, 0.12, iron, { y: 4.8, noCollide: true });
  };
  [[-9, -9], [9, -9], [-9, 16], [9, 16], [-14, -26], [14, -26], [-14, 26], [14, 26], [-34, -8], [34, -8], [-34, 16], [34, 16]].forEach(p => lamp(p[0], p[1]));
  _stdProps(B, {
    sandbags: [[-12, -6, 4.4, false], [12, -6, 4.4, false], [-18, 14, 4.0, false], [18, 14, 4.0, false], [-8, 32, 4.2, true], [8, 32, 4.2, true]],
    crates: [[-38, -40], [38, -40], [-38, 40], [38, 40], [-24, -31], [24, -31], [-24, 32], [24, 32]],
    barrels: [[-17, -28], [-15.4, -26.6], [18, -28], [17, 27], [-37, 26], [37, -20]],
    trees: []
  }, lamp);
}

/* ---- 8. 云岭水电坝·装甲战场 200×200 jungle overcast：大坝泄洪道 / 水电调度楼 / 机修 / 变电站 / 物资库 / 瞭望塔 / 油罐 ---- */
function layArmorvalley(B, S, R) {
  armorVariantLayout(B, S, R, {
    roadC: 0x565a52, padC: 0x666c62, pal: [0xa6aa9c, 0x4e5e68, 0xb8b2a0], rings: [46], center: 'plaza', lowWallC: 0x969a8a,
    towerColor: 0x9aa69a, towerRoof: 0x3f4c52, towerTopC: 0x58d0ff, towerKind: 'panel',
    buildings: [
      ['水电调度楼', -42, -40, 14, 9, 6.0, 0xb0b6ae, { e: true, s: true }, 360],
      ['机修车间', 42, -40, 14, 9, 5.6, 0xa8a294, { w: true, s: true }, 340],
      ['物资库', -42, 40, 13, 9, 5.2, 0xa2aa9e, { e: true, n: true }, 330],
      ['变电站主楼', 40, 40, 13, 9, 5.8, 0x98a6aa, { w: true, n: true }, 330],
      ['泄洪闸控室', 14, -40, 11, 8, 5.4, 0xb4ae9c, { w: true, s: true }, 300],
      ['南配电房', -14, 42, 12, 7.5, 4.8, 0xacaa98, { n: true, s: true }, 300]
    ],
    towers: [[-17, -17, '大坝西瞭望塔'], [17, 17, '大坝东瞭望塔']],
    fuels: [[-20, 52, '南油罐'], [20, -52, '北油罐']],
    containers: [[-56, -27, 6.4, 3.2, 2.8, 0], [56, 27, 6.4, 3.2, 2.8, 2], [-56, 27, 3.2, 6.4, 2.8, 1], [56, -27, 3.2, 6.4, 2.8, 3]],
    lowWalls: [[-27, -12, 6, 0.8], [27, 12, 6, 0.8], [-12, 27, 0.8, 6], [12, -27, 0.8, 6], [-27, 12, 6, 0.8], [27, -12, 6, 0.8]],
    // 第 98 批：云岭水电坝载具编成 —— 2 坦克 / 2 步兵战车 / 2 自行高炮 / 1 舰载战机 / 1 火箭炮 / 2 直升机（10 处）
    pads: [[-62, -18, 'tank', 1.57], [-62, 18, 'apc', 1.57], [62, -18, 'tank', -1.57], [62, 18, 'apc', -1.57], [-18, 62, 'spaa', 0], [18, 62, 'spaa', 0], [0, -46, 'jet', 0], [0, 46, 'mlrs', 3.14], [-34, 30, 'heli', 0.8], [36, -34, 'heli', -0.8]],
    trees: { n: 12, cols: [0x3a5a3a, 0x447048, 0x2f5238] },
    extra: b => {
      const conc = 0x8e9490, concD = 0x626a68, steel = 0x7a8a94, water = 0x2f7ab0, foam = 0xd8eef8, gateC = 0xd8a43a;
      // 北侧巨型水电大坝（横跨北部 z≈-74，避开出生基地与据点）
      b.addBox(0, -74, 104, 10, 7.6, conc, { kind: 'wall' });
      b.addBox(0, -74, 106, 11, 0.5, concD, { kind: 'floor', noCollide: true, y: 7.6 });
      b.addBox(0, -68.4, 102, 1.2, 0.7, gateC, { kind: 'floor', noCollide: true, y: 7.6 });
      // 坝顶护栏与 4 座泄洪闸门（黄色启闭机 + 蓝色水帘）
      for (let i = 0; i < 4; i++) {
        const gx = -33 + i * 22;
        b.addBox(gx, -68.6, 9.0, 0.35, 5.6, 0x4a5a66, { kind: 'floor', noCollide: true, y: 1.0 });
        b.addBox(gx, -68.0, 7.0, 0.3, 1.4, foam, { kind: 'floor', noCollide: true, y: 2.2 });
        b.addBox(gx, -68.0, 0.5, 0.34, 4.6, foam, { kind: 'floor', noCollide: true, y: 1.4 });
        b.addBox(gx, -74, 3.2, 4.0, 2.0, gateC, { y: 8.1, noCollide: true });
        b.addCyl(gx, -75.8, 0.26, 2.4, steel, { kind: 'pillar', y: 8.1 });
        // 坝下消力池水花（第 176 批分层：水面 .30 → 白沫 .36 → 高光 .42）
        b.addBox(gx, -60, 12, 7.0, 0.06, water, { kind: 'floor', noCollide: true, y: 0.24 });
        b.addBox(gx, -62, 9.5, 2.2, 0.06, foam, { kind: 'floor', noCollide: true, y: 0.30 });
        b.addBox(gx, -62, 4.0, 1.0, 0.06, 0xbfe6ff, { kind: 'floor', noCollide: true, y: 0.36 });
      }
      // 大坝下游河道（向南延伸，避开中央据点 B；水面 .30 / 浪纹 .36 高于道路与建筑地板）
      b.addBox(0, -52, 88, 9.0, 0.06, water, { kind: 'floor', noCollide: true, y: 0.24 });
      for (let i = 0; i < 8; i++) b.addBox(-40 + i * 11.4, -52 + (i % 2 ? 2.4 : -2.4), 4.0, 0.6, 0.06, foam, { kind: 'floor', noCollide: true, y: 0.30 });
      // 水电站厂房（坝下西侧，靠近观察窗 + 屋顶行车）
      b.addBox(-30, -58, 15, 7.0, 4.4, 0xa4aea6, { kind: 'wall' });
      b.addBox(-30, -58, 15.6, 7.6, 0.4, concD, { kind: 'floor', noCollide: true, y: 4.4 });
      b.addBox(-34, -58, 4.2, 0.2, 2.0, 0x9fe6ff, { kind: 'floor', noCollide: true, y: 2.4 });
      for (let i = 0; i < 3; i++) b.addCyl(-35 + i * 5.0, -58, 0.65, 3.2, steel, { kind: 'pillar', y: 4.8 });
      // 东岸输电铁塔 + 变压器组（装饰）
      [[38, -58], [48, -50], [58, -64]].forEach((q, i) => {
        b.addCyl(q[0], q[1], 0.24, 15.0, steel, { kind: 'pillar' });
        b.addBox(q[0], q[1], 4.6, 0.16, 0.16, steel, { kind: 'floor', noCollide: true, y: 12.6 });
        b.addBox(q[0], q[1], 3.0, 0.16, 0.16, steel, { kind: 'floor', noCollide: true, y: 13.8 });
      });
      [[-48, 0], [-52, 6], [49, -4], [54, 4]].forEach((q, i) => { b.addBox(q[0], q[1], 2.4, 1.8, 1.6, 0x6a7278, { kind: 'crate' }); b.addCyl(q[0] + 1.3, q[1], 0.09, 5.2, 0x8a9298, { kind: 'pillar', noCollide: true }); });
      // 泄洪道两侧水工导墙 + 警示牌
      for (const sx of [-1, 1]) { b.addBox(sx * 44, -52, 1.6, 10, 1.4, conc, { kind: 'wall' }); b.addBox(sx * 44, -52, 1.9, 10.3, 0.2, gateC, { kind: 'floor', noCollide: true, y: 1.4 }); }
      [[-26, -42], [26, -42], [-8, 30], [10, 28]].forEach(q => b.trySandbag(q[0], q[1], 4.6, 1.15, q[1] < 0));
      [[-50, -56], [50, -56], [0, -40], [-28, 34], [28, 34], [-50, 10], [50, 12]].forEach((q, i) => b.tryCrate(q[0], q[1], 2.0, 1.8, i % 2 ? 0x7a5c3a : 0x5a6470));
    }
  });
}

/* ---- 9. 蓝鲸军港·装甲战场 200×200 harbor：北侧航母 + 甲板 2 架舰载机 / 机库 / 仓库 / 塔楼 / 油罐 / 防爆墙 ---- */
function layArmornaval(B, S, R) {
  armorVariantLayout(B, S, R, {
    roadC: 0x525a5e, padC: 0x626c72, pal: [0xa6b0b4, 0x465868, 0xb8b4a4], rings: [46], center: 'towerplaza', lowWallC: 0x939a9c,
    towerColor: 0x9aa8ae, towerRoof: 0x3d4a54, towerTopC: 0xff7a4a, towerKind: 'panel',
    buildings: [
      ['机库', -42, -42, 16, 11, 6.2, 0xa2aeb4, { e: true, n: true }, 360],
      ['军港仓库', 42, -42, 14, 10, 5.6, 0xa8a698, { w: true, n: true }, 340],
      ['舰艇维修车间', -42, 40, 14, 10, 5.8, 0x92a2aa, { e: true, s: true }, 340],
      ['港务调度楼', 40, 40, 12, 9, 6.4, 0xb2b6aa, { w: true, s: true }, 330],
      ['弹药库', 14, -42, 10, 8, 5.0, 0xa8ac9c, { w: true, s: true }, 300],
      ['北码头库房', -14, 42, 12, 8, 5.0, 0xa6aa9a, { n: true, s: true }, 300]
    ],
    towers: [[-17, -17, '港区西瞭望塔'], [17, 17, '港区东瞭望塔']],
    fuels: [[-20, 52, '南油罐'], [20, -52, '北油罐']],
    containers: [[-56, -27, 6.4, 3.2, 2.8, 0], [56, 27, 6.4, 3.2, 2.8, 2], [-56, 27, 3.2, 6.4, 2.8, 1], [56, -27, 3.2, 6.4, 2.8, 3]],
    lowWalls: [[-27, -12, 6, 0.8], [27, 12, 6, 0.8], [-12, 27, 0.8, 6], [12, -27, 0.8, 6], [-27, 12, 6, 0.8], [27, -12, 6, 0.8]],
    // 第 98 批：蓝鲸军港载具编成 —— 8 处陆上 + 航母甲板 2 处 F/A-18 舰载战机（共 10 处）：2 坦克 / 2 步战车 / 1 高炮 / 1 火箭炮 / 2 直升机 / 2 战机
    pads: [[-62, -18, 'tank', 1.57], [-62, 18, 'apc', 1.57], [62, -18, 'tank', -1.57], [62, 18, 'apc', -1.57], [-18, 62, 'spaa', 0], [18, 62, 'mlrs', 0], [-34, 30, 'heli', 1.0], [36, -34, 'heli', -1.0], [-15.5, -62, 'jet', 0, 8.4], [15.5, -62, 'jet', 0, 8.4]],
    trees: { n: 8, cols: [0x3f6a42, 0x4a7a4a, 0x355c3c] },
    extra: b => {
      const hullC = 0x566270, hullD = 0x3c4650, deckC = 0x6c7880, deckD = 0x4c565e, steel = 0x8a98a2, yellow = 0xe8bc3e, white = 0xe8edf0, red = 0xc84a42, islandC = 0x9aa8b0, water = 0x286f9e, foam = 0xcfeaf8;
      const dxC = 0, dzC = -62, deckH = 8.4;
      // 军港水域（第 176 批：水面 .30 高于建筑地板 .24 / 广场 .18；白沫 .36）
      b.addBox(0, -67, 96, 58, 0.30, water, { kind: 'floor', noCollide: true });
      for (let i = 0; i < 7; i++) b.addBox(-42 + i * 14, -47 + (i % 2 ? 1.5 : -1.2), 6.0, 0.7, 0.06, foam, { kind: 'floor', noCollide: true, y: 0.30 });
      // 航母主船体（碰撞体 x±13，长 40：z -82..-42）+ 外飘飞行甲板（宽 60，纯视觉，玩家可从两侧舷下靠近甲板上的舰载机圆环登机）
      b.addBox(dxC, dzC - 2, 26, 36, deckH - 0.12, hullD, { kind: 'wall' });
      b.addBox(dxC, dzC - 4, 20, 4.0, 4.6, hullD, { kind: 'wall' });
      b.addBox(dxC, dzC + 6, 30, 6.0, 6.8, hullC, { kind: 'floor', noCollide: true });
      b.addBox(dxC - 0.8, dzC - 5, 61, 42, 0.42, deckC, { kind: 'floor', noCollide: true, y: deckH - 0.42 });
      // 第 121 批：航母飞行甲板登记为可行走高处平台（x -31.3..29.7，z -88..-46，y=8.4），甲板南舷左右各加 1 部登舰梯（玩家 / 人机均可攀爬上下甲板，登舰梯旁可登舰载机）
      B.platforms.push({ minx: dxC - 0.8 - 30.5, maxx: dxC - 0.8 + 30.5, minz: dzC - 5 - 21, maxz: dzC - 5 + 21, y: deckH });
      for (const sx of [-1, 1]) {
        const lx = sx * 19.5, lz = dzC + 17.0;   // 梯脚在甲板南舷外侧，梯顶落在甲板内侧
        B.ladders.push({ x: lx, z: lz, y0: 0, y1: deckH, topX: lx, topZ: lz - 1.8 });
        for (const side of [-0.45, 0.45]) {
          const rail = new THREE.Mesh(UNIT_BOX, mat(steel)); rail.scale.set(0.10, deckH + 1.1, 0.10); rail.position.set(lx + side, (deckH + 1.1) / 2, lz); B.group.add(rail);
        }
        for (let i = 0; i < 15; i++) {
          const rung = new THREE.Mesh(UNIT_BOX, mat(yellow)); rung.scale.set(1.0, 0.075, 0.075); rung.position.set(lx, 0.5 + i * 0.56, lz); B.group.add(rung);
        }
        // 甲板梯口扶手护栏（左右两根立柱 + 横杆，留出中间攀爬口）
        for (const side of [-1.35, 1.35]) {
          const post = new THREE.Mesh(UNIT_BOX, mat(white)); post.scale.set(0.09, 1.1, 0.09); post.position.set(lx + side, deckH + 0.55, lz - 0.1); B.group.add(post);
        }
      }
      // 斜角飞行甲板（左舷延伸）+ 甲板边缘白线 + 黄黑警示条
      b.addBox(dxC - 9, dzC - 4, 40, 40.4, 0.36, 0x77838b, { kind: 'floor', noCollide: true, y: deckH - 0.30 });
      // 第 176 批：飞行甲板分层（主甲板 8.40 / 斜角甲板 8.46 / 标线 8.52 → 8.58 → 8.64 → 8.70 → 8.76，每层 ≥6cm）
      b.addBox(dxC, dzC - 4, 2.4, 40.6, 0.06, yellow, { kind: 'floor', noCollide: true, y: deckH + 0.06 });
      for (let i = 0; i < 9; i++) b.addBox(dxC, dzC - 22 + i * 4.5, 6.2, 0.42, 0.12, white, { kind: 'floor', noCollide: true, y: deckH + 0.06 });
      for (const sx of [-1, 1]) {
        b.addBox(dxC + sx * 29.2, dzC - 4, 0.42, 40.4, 0.12, white, { kind: 'floor', noCollide: true, y: deckH });
        // 甲板边缘灯（红绿交替）
        for (let i = 0; i < 10; i++) { const lm = new THREE.Mesh(UNIT_BOX, mat(i % 2 ? 0x58e0a0 : 0xff5a48, { emissive: i % 2 ? 0x38c888 : 0xff4a38, ei: 1.0 })); lm.scale.set(0.55, 0.34, 0.55); lm.position.set(dxC + sx * 29.8, deckH + 0.27, dzC - 23 + i * 4.2); B.group.add(lm); }
      }
      for (let i = 0; i < 8; i++) { const lm = new THREE.Mesh(UNIT_BOX, mat(0xffd65a, { emissive: 0xffc43a, ei: 1.0 })); lm.scale.set(0.62, 0.34, 0.62); lm.position.set(dxC - 20 + i * 5.6, deckH + 0.27, dzC - 27.0); B.group.add(lm); }
      // 甲板中线标识（顶 8.64）/ 黄色横线（顶 8.70）
      for (let i = 0; i < 7; i++) { const supY = i <= 5 ? deckH + 0.06 : deckH; b.addBox(dxC - 16 + i * 5.3, dzC - 8, 2.4, 9.0, (deckH + 0.24) - supY, white, { kind: 'floor', noCollide: true, y: supY }); }
      b.addBox(dxC + 2, dzC + 9, 22, 0.45, 0.24, yellow, { kind: 'floor', noCollide: true, y: deckH + 0.06 });
      // 右舷舰岛（层叠舰桥 + 相控阵雷达 + 桅杆 + 烟囱 + 玻璃带 + 栏杆）
      const ix = 0.5, iz = dzC - 6;
      b.addBox(ix, iz, 8.2, 15.0, 6.4, islandC, { kind: 'floor', noCollide: true, y: deckH });
      b.addBox(ix, iz - 1, 9.0, 10.5, 2.3, 0xaab8c0, { kind: 'floor', noCollide: true, y: deckH + 6.4 });
      b.addBox(ix, iz - 1.8, 9.4, 3.4, 1.25, 0x26343e, { kind: 'floor', noCollide: true, y: deckH + 8.7 });
      b.addBox(ix, iz - 1.2, 10.0, 0.28, 0.5, 0x9fe6ff, { kind: 'floor', noCollide: true, y: deckH + 9.25 });
      b.addBox(ix, iz + 4.2, 5.2, 3.6, 1.8, 0x7a8892, { kind: 'floor', noCollide: true, y: deckH + 8.7 });
      b.addBox(ix, iz + 4.2, 4.6, 3.0, 0.28, hullD, { kind: 'floor', noCollide: true, y: deckH + 10.5 });
      b.addCyl(ix, iz + 1.0, 0.3, 8.6, steel, { kind: 'floor', noCollide: true, y: deckH + 9.6 });
      b.addBox(ix, iz + 1.0, 4.8, 0.16, 0.16, steel, { kind: 'floor', noCollide: true, y: deckH + 16.2 });
      b.addBox(ix - 0.6, iz - 3.0, 2.0, 0.2, 2.6, 0x56646e, { kind: 'floor', noCollide: true, y: deckH + 10.4 });
      // 相控阵雷达面板（左右各两块亮蓝）
      for (const sx of [-1, 1]) for (const sz of [-2.2, 0.8]) { const rd = new THREE.Mesh(UNIT_BOX, mat(0x7ad4ff, { emissive: 0x3aa8e0, ei: 0.55 })); rd.scale.set(0.12, 1.45, 1.55); rd.position.set(ix + sx * 4.55, deckH + 7.2, iz + sz); B.group.add(rd); }
      // 舰岛舷侧救生艇 / 舷号 98 / 尾部干扰弹发射器
      for (let i = 0; i < 3; i++) b.addCyl(ix - 4.3, iz - 3.6 + i * 3.4, 0.62, 2.0, 0xe6e8e6, { kind: 'floor', noCollide: true, y: deckH + 2.2 });
      b.addBox(ix - 3.9, iz + 0.5, 0.16, 3.6, 1.6, white, { kind: 'floor', noCollide: true, y: deckH + 4.8 });
      // 两架舰载机的喷气偏流板（甲板边缘 + 停机位标线）
      for (const sx of [-15.5, 15.5]) {
        const supY = sx < 0 ? deckH + 0.06 : deckH;   // 左停机位在斜角甲板上，右停机位在主甲板上
        b.addBox(sx, dzC + 7.8, 5.6, 0.42, 2.6, 0x4e5a62, { kind: 'floor', noCollide: true, y: deckH + 0.35 });
        b.addBox(sx, dzC + 7.8, 5.9, 0.5, 0.35, yellow, { kind: 'floor', noCollide: true, y: deckH + 2.95 });
        // 停机位黄色十字（顶 8.76；竖条拆两段避开横条，避免同高相交）
        b.addBox(sx, dzC - 6.0, 7.0, 0.35, (deckH + 0.36) - supY, yellow, { kind: 'floor', noCollide: true, y: supY });
        b.addBox(sx, dzC - 6.0 - 1.7125, 0.35, 3.075, (deckH + 0.36) - supY, yellow, { kind: 'floor', noCollide: true, y: supY });
        b.addBox(sx, dzC - 6.0 + 1.7125, 0.35, 3.075, (deckH + 0.36) - supY, yellow, { kind: 'floor', noCollide: true, y: supY });
        b.addBox(sx, dzC, 5.6, 5.6, (deckH + 0.12) - supY, 0x4a565e, { kind: 'floor', noCollide: true, y: supY });
      }
      // 航母甲板安全网 / 锚链 / 舰艏护栏（装饰）
      b.addCyl(dxC, dzC - 24, 1.5, 1.6, 0x2f3a42, { kind: 'floor', noCollide: true, y: deckH - 0.4 });
      for (const sx of [-1, 1]) {
        b.addCyl(sx * 26, dzC - 24, 0.7, 0.8, 0x303a42, { kind: 'floor', noCollide: true, y: deckH });
        b.addBox(sx * 14, dzC - 28, 4.0, 0.45, 1.1, 0x3c4850, { kind: 'floor', noCollide: true, y: deckH + 0.5 });
      }
      // 港区岸桥（左右各一座，跨码头集装箱区）+ 防爆土墙 + 集装箱堆场
      [[-42, -58], [42, -58]].forEach((q, i) => {
        const sx = Math.sign(q[0]);
        for (const zz of [-6.5, 6.5]) b.addBox(q[0] + sx * 4.8, q[1] + zz, 1.4, 1.8, 16.5, yellow, { kind: 'wall' });
        b.addBox(q[0], q[1] - 6.5, 14.5, 1.5, 1.3, yellow, { y: 15.8, noCollide: true });
        b.addBox(q[0], q[1] + 6.5, 14.5, 1.5, 1.3, yellow, { y: 15.8, noCollide: true });
        b.addBox(q[0] - sx * 1.0, q[1], 3.6, 3.0, 2.2, 0xe8c040, { y: 17.0, noCollide: true });
        b.addBox(q[0] - sx * 3.4, q[1], 0.18, 0.18, 6.4, 0x30383e, { y: 11.0, noCollide: true });
      });
      // 码头岸线 / 浮桥（水面装饰）+ 仓库前装卸集装箱
      b.addBox(0, -39.5, 100, 1.6, 1.3, 0x8e989e, { kind: 'wall' });
      for (const q of [[-18, -36, 6.4, 3.0, 2.7, 0], [18, -36, 6.4, 3.0, 2.7, 2], [-30, -36, 3.0, 6.4, 2.7, 1], [30, -36, 3.0, 6.4, 2.7, 3]]) { b.addBox(q[0], q[1], q[2], q[3], q[4], q[5] === 0 ? 0x2a5c9a : q[5] === 1 ? 0x9a3a30 : q[5] === 2 ? 0x3a7a5a : 0x8a6a2a, { kind: 'crate' }); }
      // 港区防爆矮墙 / 沙袋 / 补给箱
      [[-28, -8, 5, 0.9], [28, 8, 5, 0.9], [-8, 28, 0.9, 5], [8, -28, 0.9, 5]].forEach(q => { b.addBox(q[0], q[1], q[2], q[3], 1.5, 0x8a9296, { kind: 'wall' }); b.addBox(q[0], q[1], q[2] * 0.7, q[3] * 0.7, 0.2, yellow, { kind: 'floor', noCollide: true, y: 1.5 }); });
      [[-24, -30, 4.6, true], [24, -30, 4.6, true], [-30, 22, 4.6, false], [30, 22, 4.6, false], [0, 34, 5.0, false]].forEach(q => b.trySandbag(q[0], q[1], q[2], 1.15, q[3]));
      [[-52, 8], [52, 8], [-28, -30], [28, -30], [8, 32], [-10, 32], [-52, -34], [52, -34]].forEach((q, i) => b.tryCrate(q[0], q[1], 2.0, 1.8, i % 2 ? 0x7a5c3a : 0x5a6470));
    }
  });
}

/* ============ 第 88 批：装甲模式第 8 张图「曜日光伏站·装甲战场」—— 光伏板阵列 / 控制楼 / 储能舱 / 升压站 / 检修车间 ============ */
function layArmorsolar(B, S, R) {
  armorVariantLayout(B, S, R, {
    roadC: 0x59544c, padC: 0x6a665c, pal: [0xa6a8a2, 0x4a5866, 0xb8b4a6], rings: [46], center: 'towerplaza', lowWallC: 0x9a9484,
    towerColor: 0x9aa6b0, towerRoof: 0x43505c, towerTopC: 0xffb03a, towerKind: 'panel',
    buildings: [
      ['光伏控制楼', -42, -40, 14, 9, 5.4, 0xb0b4ae, { e: true, s: true }, 340],
      ['储能电池舱', 42, -40, 13, 9, 5.0, 0x8a9aa6, { w: true, n: true }, 320],
      ['检修车间', -42, 40, 13, 9.5, 5.2, 0xa8a294, { e: true, n: true }, 340],
      ['逆变器机房', 40, 40, 12, 8.5, 4.8, 0x98a4a8, { w: true, s: true }, 300],
      ['升压站主楼', 14, -40, 10, 8, 5.6, 0xb8b2a2, { e: true, n: true }, 300],
      ['北配电楼', -14, 42, 12, 7.5, 4.6, 0xaaa698, { s: true, n: true }, 300]
    ],
    towers: [[-17, -17, '西光伏塔'], [17, 17, '东光伏塔']],
    fuels: [[-20, 52, '北冷却液罐'], [20, -52, '南冷却液罐']],
    containers: [[-56, -27, 6.4, 3.2, 2.8, 0], [56, 27, 6.4, 3.2, 2.8, 2], [-56, 27, 3.2, 6.4, 2.8, 1], [56, -27, 3.2, 6.4, 2.8, 3]],
    lowWalls: [[-27, -12, 6, 0.8], [27, 12, 6, 0.8], [-12, 27, 0.8, 6], [12, -27, 0.8, 6], [-27, 12, 6, 0.8], [27, -12, 6, 0.8]],
    // 第 88 批：本图专属载具编成 —— 2 坦克 / 1 步战 / 3 突击 / 2 直升机 / 2 火箭炮（8 图两两不同）
    pads: [[-62, -18, 'tank', 1.57], [-62, 18, 'jeep', 1.57], [62, -18, 'tank', -1.57], [62, 18, 'jeep', -1.57], [-18, 62, 'ifv', 0], [18, 62, 'mlrs', 0], [0, -46, 'heli', 0], [0, 46, 'mlrs', 3.14], [-34, 30, 'jeep', 0.8], [36, -34, 'heli', -0.8]],
    trees: { n: 8, cols: [0x8a7a4e, 0x7a6a40, 0x6d6038] },
    extra: b => {
      // 光伏板阵列（装饰，不阻挡移动）：左右两块光伏场，每块 4×3 排蓝色电池板 + 亮色边框
      for (const side of [-1, 1]) for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
        const px = side * (-22.8 - i * 4.4), pz = side * (10 + j * 3.8);
        b.addBox(px, pz, 3.8, 2.3, 0.14, 0x173e66, { kind: 'floor', noCollide: true, y: 0.45 });
        b.addBox(px, pz, 4.0, 0.12, 0.10, 0xd8dee2, { kind: 'floor', noCollide: true, y: 0.53 });
        b.addBox(px, pz, 0.12, 2.3, 0.10, 0xd8dee2, { kind: 'floor', noCollide: true, y: 0.53 });
      }
      // 变压器与输电杆
      [[-24, -8], [24, 8], [-8, 24], [8, -24]].forEach((q, i) => {
        b.addBox(q[0], q[1], 2.4, 1.8, 1.5, 0x6a7278, { kind: 'crate' });
        b.addCyl(q[0] + 1.4, q[1], 0.09, 5.6, 0x8a9298, { kind: 'pillar', noCollide: true });
        b.addBox(q[0] + 1.4, q[1], 1.9, 0.15, 0.14, 0x4a5258, { kind: 'floor', noCollide: true, y: 5.4 });
      });
      [[-28, -8, 4.6, true], [28, 8, 4.6, true], [-8, 28, 4.6, false], [8, -28, 4.6, false]].forEach(q => b.trySandbag(q[0], q[1], q[2], 1.15, q[3]));
      [[-50, -2], [50, 2], [-24, 34], [24, -34]].forEach((q, i) => b.tryCrate(q[0], q[1], 2.0, 1.8, i % 2 ? 0x7a5c3a : 0x5a6470));
    }
  });
}


/* ============================================================
 * 第 146 批：装甲模式新增 2 张 200×200 专属主题地图
 *  - armorvolcano 熔岩火山要塞（北侧活火山口 + 东西/东南熔岩裂谷与钢板桥 + 玄武岩柱林/加固地堡）
 *  - armorspace 航天发射场（中央运载火箭/发射塔架/避雷塔/双轨运输道 + 总装厂房/测控雷达/低温储罐）
 * ============================================================ */
function layArmorvolcano(B, S, R) {
  const lavaC = 0xff6a24, lavaY = 0xffc24a, steam = 0x9a948e;
  armorVariantLayout(B, S, R, {
    roadC: 0x3b3432, padC: 0x4a403a, pal: [0x4a4442, 0x2e2a28, 0x5a504a], rings: [46], center: 'ring', lowWallC: 0x4e4440,
    towerColor: 0x4b403c, towerRoof: 0x2b2524, towerTopC: 0xff7a2a, towerKind: 'panel',
    buildings: [
      ['要塞指挥楼', -42, -40, 16, 10, 6.2, 0x5a4e48, { e: true, s: true }, 420],
      ['黑曜军械库', 42, -40, 15, 10, 6.0, 0x4e4a4e, { w: true, n: true }, 400],
      ['熔炉车间', -42, 40, 15, 10, 6.4, 0x56463e, { e: true, n: true }, 420],
      ['地热机房', 40, 40, 14, 9.5, 5.8, 0x4a4644, { w: true, s: true }, 380],
      ['北观测站', 26, -44, 10, 8, 5.2, 0x5c5650, { w: true, s: true }, 300]
    ],
    towers: [[-20, -20, '西玄武塔'], [20, 20, '东玄武塔']],
    fuels: [[-60, -50, '北油料罐'], [64, 50, '南油料罐']],
    containers: [[-56, -27, 6.4, 3.2, 2.8, 0], [56, 27, 6.4, 3.2, 2.8, 2], [-56, 27, 3.2, 6.4, 2.8, 1], [56, -27, 3.2, 6.4, 2.8, 3]],
    lowWalls: [[-27, -12, 6, 0.8], [27, 12, 6, 0.8], [-12, 27, 0.8, 6], [12, -27, 0.8, 6], [-27, 12, 6, 0.8], [27, -12, 6, 0.8]],
    // 第 146 批：本图编成 —— 3 主战坦克 / 2 八轮步战 / 1 步战车 / 1 火箭炮 / 1 自行高炮 / 1 武装直升机 / 1 舰载战机（12 图两两不同）
    pads: [[-62, -18, 'tank', 1.57], [-62, 18, 'apc', 1.57], [62, -18, 'tank', -1.57], [62, 18, 'apc', -1.57], [-18, 62, 'ifv', 0], [18, 62, 'mlrs', 0], [0, -46, 'jet', 0], [0, 46, 'spaa', 3.14], [30, -30, 'heli', -0.8], [-30, 30, 'tank', 0.8]],
    trees: { n: 0, cols: [0x3a2e28, 0x4a342a] },
    extra: b => {
      // ---------- 北侧巨型活火山口（(0,-72)，r16，中心熔岩盘发光） ----------
      b.addCone(0, -72, 16.5, 12.5, 0x2e2624, 0);
      [[14.6, 1.5], [12.4, 3.4], [10.2, 5.3], [8.0, 7.2], [5.8, 9.1], [3.6, 11.0], [2.2, 12.2]].forEach(q => b.addColCyl(0, -72, q[0], q[1], 'solid'));
      b.addCyl(0, -72, 3.4, 0.5, 0x2a2220, { y: 12.2, noCollide: true });
      const lavTop = new THREE.Mesh(UNIT_CYL, mat(lavaC, { emissive: 0xff5716, ei: 0.95 }));
      lavTop.scale.set(6.4, 0.14, 6.4); lavTop.position.set(0, 12.66, -72); b.group.add(lavTop);
      const lavHot = new THREE.Mesh(UNIT_CYL, mat(lavaY, { emissive: 0xffb42a, ei: 0.98 }));
      lavHot.scale.set(3.8, 0.18, 3.8); lavHot.position.set(0, 12.68, -72); b.group.add(lavHot);
      // 火山口发光熔岩环（Torus 贴地）与南坡三条熔岩瀑流（贴锥面发光条）
      const rim = new THREE.Mesh(new THREE.TorusGeometry(3.55, 0.36, 8, 30), mat(lavaY, { emissive: 0xff9a1e, ei: 0.95 }));
      rim.rotation.x = Math.PI / 2; rim.position.set(0, 12.64, -72); b.group.add(rim);
      [[-2.5, 0.85, 0xff7a2a], [0.2, 1.15, 0xff6a24], [2.8, 0.8, 0xff8a32]].forEach(q => {
        const st = new THREE.Mesh(UNIT_BOX, mat(q[2], { emissive: 0xff5a18, ei: 0.9 }));
        st.scale.set(q[1], 0.07, 15.6); st.position.set(q[0], 6.35, -61.3); st.rotation.x = 0.755; b.group.add(st);
      });

      // ---------- 熔岩裂谷：北线东西两条（z=-56，接火山口南侧熔岩池）+ 东南折线 ----------
      const floorBox = (x, z, w, d, h, c, y, em) => b.addBox(x, z, w, d, h, c, em ? { kind: 'floor', noCollide: true, y, emissive: true, ei: em } : { kind: 'floor', noCollide: true, y });
      // 暗色玄武岩裂谷底
      // 第 176 批：裂谷底 .30 → 熔岩主带 .36 → 亮芯 .42（各留 6cm；熔岩池同层）
      // 第 176 批：三段（底 .30 / 熔岩 .36 / 亮芯 .42）各段首尾相接不重叠，熔岩池圆盘两侧留 0.1m 空隙
      for (const q of [[-45.125, -56, 78.25, 6.4], [45.125, -56, 78.25, 6.4], [36, 58, 25, 6.4], [59.5, 62, 22, 6.4], [77, 66, 13, 6.4]]) floorBox(q[0], q[1], q[2], q[3], 0.06, 0x1a1514, 0.24, 0);
      const poolBase = new THREE.Mesh(new THREE.CircleGeometry(5.9, 32), mat(0x1a1514));
      poolBase.rotation.x = -Math.PI / 2; poolBase.position.set(0, 0.30, -56); b.group.add(poolBase);
      // 熔岩主带与亮芯
      for (const q of [[-49, -56, 70, 5.2], [-9.5, -56, 9, 5.2], [9.5, -56, 9, 5.2], [49, -56, 70, 5.2], [36, 58, 24, 5.2], [58, 62, 20, 5.2], [74, 66, 12, 5.2]]) floorBox(q[0], q[1], q[2], q[3], 0.06, lavaC, 0.30, 0.86);
      for (const q of [[-49, -56, 70, 1.7], [-9.5, -56, 9, 1.7], [9.5, -56, 9, 1.7], [49, -56, 70, 1.7], [36, 58, 24, 1.6], [58, 62, 20, 1.6], [74, 66, 12, 1.6]]) floorBox(q[0], q[1], q[2], q[3], 0.06, lavaY, 0.36, 0.95);
      const poolLav = new THREE.Mesh(new THREE.CircleGeometry(4.9, 32), mat(lavaC, { emissive: 0xff5716, ei: 0.9 }));
      poolLav.rotation.x = -Math.PI / 2; poolLav.position.set(0, 0.36, -56); b.group.add(poolLav);
      const poolHot = new THREE.Mesh(new THREE.CircleGeometry(2.3, 28), mat(lavaY, { emissive: 0xffb42a, ei: 0.95 }));
      poolHot.rotation.x = -Math.PI / 2; poolHot.position.set(0, 0.42, -56); b.group.add(poolHot);
      // 熔岩裂谷上的钢板桥（桥面 .48 高于亮芯 .42；警示条 .54，低矮可通行）
      const bridgeX = (x, z) => {
        b.addBox(x, z, 7.8, 8.2, 0.36, 0x5a6168, { kind: 'floor', y: 0.12 });
        for (const sx of [-3.65, 3.65]) b.addBox(x + sx, z, 0.28, 8.2, 0.72, 0x3b434a, { kind: 'wall', y: 0.48, noCollide: true });
        for (let i = 0; i < 3; i++) b.addBox(x - 2.3 + i * 2.3, z, 1.4, 8.0, 0.06, 0xd8a43a, { kind: 'stripe', y: 0.48, noCollide: true });
      };
      [[-46, -56], [-28, -56], [28, -56], [46, -56], [46, 58], [70, 64]].forEach(q => bridgeX(q[0], q[1]));
      // 裂谷边缘焦岩碎块
      [[-78, -53], [-66, -59], [-36, -53], [-22, -59], [22, -59], [36, -53], [66, -59], [78, -53], [28, 55], [44, 61], [54, 58], [66, 65], [72, 61], [82, 69]].forEach((q, i) => {
        if (b.rectFree(q[0], q[1], 2.4, 2.4, 0.4)) b.addBox(q[0], q[1], 1.9 + (i % 2) * 0.6, 1.7 + (i % 3) * 0.3, 0.55 + (i % 3) * 0.25, i % 2 ? 0x2a2422 : 0x3b3230, { kind: 'solid' });
      });

      // ---------- 玄武岩柱林（六边形感圆柱，错落高度；避开道路/建筑/停机坪） ----------
      const cols = [[-70, -68, 2.0, 7.2], [-75, -61, 1.5, 5.0], [-63, -70, 1.7, 6.0], [-68, -77, 1.3, 4.4], [-80, -72, 1.6, 5.4],
        [68, -70, 1.9, 6.8], [73, -63, 1.5, 5.0], [61, -72, 1.6, 5.6], [75, -75, 1.3, 4.2], [82, -68, 1.2, 3.8],
        [-72, 68, 1.8, 6.2], [-77, 75, 1.4, 4.8], [-63, 73, 1.6, 5.4], [-69, 80, 1.2, 4.0], [-82, 66, 1.3, 4.2],
        [82, 80, 1.7, 5.6], [76, 86, 1.4, 4.4], [86, 74, 1.2, 3.8], [24, -26, 1.3, 4.6], [-26, -24, 1.3, 4.8],
        [26, 26, 1.3, 4.4], [-28, 24, 1.2, 4.2], [72, 36, 1.4, 4.8], [-74, 38, 1.3, 4.4], [50, -36, 1.2, 4.2], [-50, 16, 1.2, 4.0]];
      cols.forEach((q, i) => b.tryCyl(q[0], q[1], q[2], q[3], i % 3 ? 0x322c2b : 0x3f3836, 'pillar'));

      // ---------- 加固地堡（低矮玄武岩堡垒 + 沙袋圈） ----------
      [[-56, -34], [56, -36], [-64, 38], [66, 42], [-12, 34], [14, -32]].forEach((q, i) => {
        if (b.rectFree(q[0], q[1], 4.4, 4.4, 0.8)) {
          b.addBox(q[0], q[1], 4.2, 4.2, 2.3, 0x4c4642, { kind: 'wall' });
          b.addBox(q[0], q[1], 2.4, 2.4, 0.4, 0x2d2928, { kind: 'panel', y: 2.3, noCollide: true });
          b.addBox(q[0], q[1], 1.5, 0.18, 0.42, 0xff7a2a, { kind: 'stripe', y: 1.35, noCollide: true, emissive: true, ei: 0.6 });
          b.trySandbag(q[0], q[1] + 3.5, 4.4, 1.15, false); b.trySandbag(q[0] + 3.5, q[1], 3.8, 1.15, true);
        }
      });

      // ---------- 熔岩喷气孔（地面发光小圆盘，纯装饰） ----------
      [[-10, 72], [12, 74], [-70, -40], [70, -40], [84, 10]].forEach((q, i) => {   // 第 176 批：最东喷气孔移出主干道/标线，底盘不再压在路面上闪烁
        const ring = new THREE.Mesh(new THREE.CircleGeometry(1.7, 20), mat(0x241c1a));
        ring.rotation.x = -Math.PI / 2; ring.position.set(q[0], 0.06, q[1]); b.group.add(ring);
        const glow = new THREE.Mesh(new THREE.CircleGeometry(1.0 + (i % 2) * 0.25, 18), mat(i % 2 ? lavaY : lavaC, { emissive: i % 2 ? 0xffb42a : 0xff5716, ei: 0.95 }));
        glow.rotation.x = -Math.PI / 2; glow.position.set(q[0], 0.12, q[1]); b.group.add(glow);
      });
      // 灰烬/余烬桶与补给箱（可作掩体）
      [[-36, -30], [38, 30], [-52, 34], [52, -34], [-14, -34], [18, 34]].forEach((q, i) => b.tryCyl(q[0], q[1], 1.05, 2.2, i % 2 ? 0x7a4a30 : 0x5a5a5e, 'stripe'));
      [[-48, -22], [46, 22], [-22, 42], [22, -40]].forEach((q, i) => b.tryCrate(q[0], q[1], 2.0, 1.8, i % 2 ? 0x4a4440 : 0x5a504a));
    }
  });
}

function layArmorspace(B, S, R) {
  const wh = 0xe8edf0, whD = 0xd2dbe0, steel = 0x58636d, steelD = 0x3d474f, solar = 0x274f83, yel = 0xe6bf46, red = 0xc4472f;
  armorVariantLayout(B, S, R, {
    roadC: 0x596067, padC: 0x666f75, pal: [0xb2bcc2, 0x4e5b66, 0x8e9aa2], rings: [46], center: 'towerplaza', lowWallC: 0x8a949a,
    towerColor: 0xa8b4bc, towerRoof: 0x45525c, towerTopC: 0x45c8ff, towerKind: 'panel',
    buildings: [
      ['垂直总装厂房', -44, -40, 24, 15, 11.0, 0xaab6be, { e: true, s: true, n: true }, 520],
      ['发射控制中心', 42, -40, 16, 10, 6.4, 0xc2cbd0, { w: true, n: true }, 420],
      ['航天员训练楼', -42, 40, 14, 10, 6.0, 0xbcc6cc, { e: true, n: true }, 380],
      ['卫星测试车间', 42, 40, 14, 9, 5.6, 0x9fb0bc, { w: true, s: true }, 360],
      ['测控楼', 68, 66, 10, 8, 6.0, 0xb6c0c6, { w: true, n: true }, 340]
    ],
    towers: [[-22, -22, '西发射塔'], [22, 22, '东发射塔']],
    fuels: [[-20, 52, '液氧储罐'], [20, -52, '液氢储罐'], [64, -48, '推进剂储罐']],
    containers: [[-58, -27, 6.4, 3.2, 2.8, 0], [52, 22, 6.4, 3.2, 2.8, 2], [-56, 27, 3.2, 6.4, 2.8, 1], [54, -27, 3.2, 6.4, 2.8, 3]],
    lowWalls: [[-27, -12, 6, 0.8], [27, 12, 6, 0.8], [-12, 27, 0.8, 6], [12, -27, 0.8, 6], [-27, 12, 6, 0.8], [27, -12, 6, 0.8]],
    // 第 146 批：本图编成 —— 2 舰载战机 / 2 武装直升机 / 1 主战坦克 / 1 八轮步战 / 1 步战车 / 1 自行高炮 / 1 突击车 / 1 火箭炮（12 图两两不同）
    pads: [[-62, -18, 'tank', 1.57], [-62, 18, 'apc', 1.57], [62, -18, 'ifv', -1.57], [62, 18, 'spaa', -1.57], [-18, 62, 'mlrs', 0], [18, 62, 'jeep', 0], [0, -46, 'jet', 0], [0, 46, 'heli', 3.14], [-30, 30, 'heli', 0.8], [62, 30, 'jet', -1.57]],
    trees: { n: 0, cols: [0x4a6b46, 0x587a48] },
    extra: b => {
      // ---------- 中央发射坪：圆形沥青场 + 黄白标线（纯装饰贴地） ----------
      // 第 176 批：中央广场 .18 → 发射坪圆盘 .24 → 双环 .30 → 导流槽/黄边 .36
      const disc = new THREE.Mesh(new THREE.CircleGeometry(9.7, 44), mat(0x3f474d));
      disc.rotation.x = -Math.PI / 2; disc.position.set(0, 0.24, 0); b.group.add(disc);
      const ringY = new THREE.Mesh(new THREE.RingGeometry(8.5, 9.25, 44), mat(yel, { emissive: 0xc49a26, ei: 0.25 }));
      ringY.rotation.x = -Math.PI / 2; ringY.position.set(0, 0.30, 0); b.group.add(ringY);
      const ringW = new THREE.Mesh(new THREE.RingGeometry(4.6, 4.95, 36), mat(0xe9edf0));
      ringW.rotation.x = -Math.PI / 2; ringW.position.set(0, 0.30, 0); b.group.add(ringW);
      // 导流槽（东西两侧暗槽 + 黄边）
      for (const sz of [-4.5, 4.5]) {
        b.addBox(0, sz, 13.2, 1.5, 0.06, 0x20262b, { kind: 'floor', noCollide: true, y: 0.30 });
        b.addBox(0, sz - 0.86, 13.2, 0.16, 0.06, yel, { kind: 'stripe', noCollide: true, y: 0.30 });
        b.addBox(0, sz + 0.86, 13.2, 0.16, 0.06, yel, { kind: 'stripe', noCollide: true, y: 0.30 });
      }

      // ---------- 中央运载火箭 + 发射塔架（y 从中心台 2.3 起，塔架 x=-5.4） ----------
      b.addColBox(0, 0, 7.4, 7.4, 3.3, 'solid');
      b.addColBox(-5.4, 0, 2.6, 2.2, 30, 'solid');
      const meshAdd = (geo, color, x, y, z, rot) => { const m = new THREE.Mesh(geo, mat(color)); m.position.set(x, y, z); if (rot) m.rotation.set(rot[0], rot[1], rot[2]); b.group.add(m); return m; };
      const cylG = (rt, rb, h, seg) => new THREE.CylinderGeometry(rt, rb, h, seg || 20);
      // 发射底座（固定在地面）
      b.addCyl(0, 0, 3.6, 0.7, 0x353d44, { kind: 'panel', y: 2.3, noCollide: true });
      // 第 147 批：运载火箭整体装入可动画 Group（noMerge 不参与静态合批，可整体升空）+ 尾焰 Group
      const rocketG = new THREE.Group(); rocketG.name = 'launchRocket'; rocketG.userData.noMerge = true; b.group.add(rocketG);
      const rMesh = (geo, color, x, y, z) => { const m = new THREE.Mesh(geo, mat(color)); m.position.set(x, y, z); m.userData = { noMerge: true }; rocketG.add(m); return m; };
      const rCyl = (rt, rb, h, color, x, y, z, seg) => rMesh(cylG(rt, rb, h, seg || 22), color, x, y, z);
      rCyl(2.08, 2.08, 1.2, 0x2b3238, 0, 3.8, 0, 20);
      // 芯一级 / 级间段 / 芯二级 / 整流罩（与静态版同尺寸同色）
      rCyl(1.72, 1.82, 21.5, wh, 0, 13.95, 0, 22);
      rCyl(1.55, 1.72, 1.9, steel, 0, 25.65, 0, 22);
      rCyl(1.42, 1.55, 7.2, whD, 0, 30.2, 0, 22);
      rMesh(new THREE.ConeGeometry(1.42, 5.8, 22), wh, 0, 36.7, 0);
      rMesh(new THREE.ConeGeometry(0.34, 1.3, 14), 0x2f383f, 0, 39.95, 0);
      // 红色/深色环带与舷窗细节
      rCyl(1.86, 1.86, 1.35, red, 0, 8.475, 0, 22);
      rCyl(1.86, 1.86, 0.85, 0x2c333a, 0, 19.625, 0, 22);
      rCyl(1.5, 1.5, 0.75, red, 0, 32.175, 0, 22);
      // 两枚助推器（红头白身）
      for (const sx of [-2.55, 2.55]) {
        rCyl(0.82, 0.82, 0.9, 0x2b3238, sx, 3.55, 0, 14);
        rCyl(0.72, 0.78, 15.0, wh, sx, 10.7, 0, 14);
        rMesh(new THREE.ConeGeometry(0.74, 3.2, 14), red, sx, 19.8, 0);
        rCyl(0.79, 0.79, 0.7, 0x2c333a, sx, 13.15, 0, 14);
      }
      // 尾焰：三簇倒锥（芯级 + 双助推器），点火后显示并随箭体上升
      const flameG = new THREE.Group(); flameG.name = 'launchFlame'; flameG.visible = false; rocketG.add(flameG);
      const flameMat = mat(0xffc45a, { emissive: 0xff9a2e, ei: 0.95 });
      const flameCore = mat(0xfff0b8, { emissive: 0xffdf7a, ei: 0.95 });
      const mkFlame = (fx, r, h) => {
        const fg = new THREE.Group(); fg.position.set(fx, 3.15, 0);
        const outer = new THREE.Mesh(new THREE.ConeGeometry(r, h, 12), flameMat); outer.rotation.x = Math.PI; outer.position.y = -h / 2; fg.add(outer);
        const inner = new THREE.Mesh(new THREE.ConeGeometry(r * 0.55, h * 0.62, 10), flameCore); inner.rotation.x = Math.PI; inner.position.y = -h * 0.31; fg.add(inner);
        flameG.add(fg);
      };
      mkFlame(0, 1.28, 4.6); mkFlame(-2.55, 0.62, 3.5); mkFlame(2.55, 0.62, 3.5);
      rocketG.traverse(o => { if (o.isMesh) o.userData.noMerge = true; });
      b.rocketLaunch = { group: rocketG, flame: flameG, padX: 0, padZ: 0, padR: 16 };
      // 发射塔架：四腿 + 五层平台 + 回转臂 + 白色工作间 + 顶部红色航标
      const gx = -5.4;
      for (const dx of [-0.72, 0.72]) for (const dz of [-0.82, 0.82]) b.addBox(gx + dx, dz, 0.42, 0.42, 31.0, 0x4d565d, { kind: 'panel', noCollide: true });
      [5.6, 11.4, 17.2, 23.0, 28.8].forEach(y => b.addBox(gx, 0, 2.1, 2.3, 0.36, 0x5b666e, { kind: 'panel', y, noCollide: true }));
      [10.6, 18.4, 25.8, 30.0].forEach(y => { b.addBox(gx + 2.1, 0, 3.0, 0.7, 0.3, 0x5b666e, { kind: 'panel', y, noCollide: true }); b.addBox(gx + 3.45, 0, 0.36, 1.5, 0.36, 0x5b666e, { kind: 'panel', y: y - 0.05, noCollide: true }); });
      b.addBox(gx + 2.3, 0, 3.2, 1.9, 1.55, 0xdde4e8, { kind: 'panel', y: 19.4, noCollide: true });
      b.addBox(gx + 3.9, 0, 0.18, 1.3, 0.95, 0x8fe6ff, { kind: 'panel', y: 19.7, noCollide: true, emissive: true, ei: 0.65 });
      const gb = new THREE.Mesh(UNIT_SPH, mat(0xff4a3a, { emissive: 0xff3a22, ei: 0.95 })); gb.scale.setScalar(0.42); gb.position.set(gx, 31.45, 0); b.group.add(gb);

      // ---------- 四角避雷塔（(±12.8,±12.8)，23m 细杆 + 红航标 + 照明灯） ----------
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const mx = sx * 12.8, mz = sz * 12.8;
        const pole = meshAdd(new THREE.CylinderGeometry(0.16, 0.26, 23, 8), 0x9aa5ad, mx, 11.55, mz);
        b.addBox(mx, mz, 1.0, 1.0, 0.8, 0x5c666d, { kind: 'panel', noCollide: true });
        const bc = new THREE.Mesh(UNIT_SPH, mat(0xff4a3a, { emissive: 0xff3a22, ei: 0.95 })); bc.scale.setScalar(0.34); bc.position.set(mx, 23.5, mz); b.group.add(bc);
        const lamp = new THREE.Mesh(UNIT_BOX, mat(0xfff2c0, { emissive: 0xffe6a0, ei: 0.85 })); lamp.scale.set(0.5, 0.42, 0.5); lamp.position.set(mx - sx * 0.35, 21.4, mz - sz * 0.35); b.group.add(lamp);
      }

      // ---------- 双轨运输道：从垂直总装厂房东侧斜向中央发射坪（纯装饰贴地） ----------
      // 第 176 批：宽轨顶 .24 → 窄轨顶 .30（各 6cm 间隔）
      const track = (x1, z1, x2, z2, w, c, cy) => { const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz); const m = new THREE.Mesh(UNIT_BOX, mat(c)); m.scale.set(len, 0.06, w); m.position.set((x1 + x2) / 2, cy, (z1 + z2) / 2); m.rotation.y = -Math.atan2(dz, dx); b.group.add(m); };
      const ux = 19, uz = 27, ul = Math.hypot(ux, uz), nx = -uz / ul, nz = ux / ul;
      for (const off of [-2.3, 2.3]) {
        track(-31 + nx * off, -40 + nz * off, -12 + nx * off, -13 + nz * off, 1.35, 0x9aa4aa, 0.21);
        track(-31 + nx * off, -40 + nz * off, -12 + nx * off, -13 + nz * off, 0.28, 0x3f474d, 0.27);
      }
      // 厂房前混凝土坪（顶 .18：低于建筑地板 .24 与轨道，高于道路 .05/标线 .11）
      b.addBox(-44, -40, 30, 20, 0.18, 0x7a848a, { kind: 'floor', noCollide: true });

      // ---------- 测控雷达站（(72,-64)：基座 + 桅杆 + 大抛物面天线 + 航标） ----------
      if (b.rectFree(72, -64, 5.2, 5.2, 1.0)) {
        b.addCyl(72, -64, 2.3, 3.0, 0xb6bec4, { kind: 'panel' });
        b.addCyl(72, -64, 0.38, 7.6, 0x7a858c, { kind: 'pillar', y: 3.0 });
        const dish = new THREE.Mesh(UNIT_CYL, mat(0xdde4e8)); dish.scale.set(6.6, 0.36, 4.8); dish.position.set(72, 11.6, -64); dish.rotation.x = 0.52; b.group.add(dish);
        const dishD = new THREE.Mesh(UNIT_CYL, mat(0x8fa0ac)); dishD.scale.set(4.6, 0.2, 3.2); dishD.position.set(72, 11.9, -63.5); dishD.rotation.x = 0.52; b.group.add(dishD);
        const feed = new THREE.Mesh(UNIT_BOX, mat(0x5c666d)); feed.scale.set(0.28, 0.28, 2.6); feed.position.set(72, 13.3, -63.0); feed.rotation.x = 0.52; b.group.add(feed);
        const rb = new THREE.Mesh(UNIT_SPH, mat(0x45c8ff, { emissive: 0x2fb4f0, ei: 0.9 })); rb.scale.setScalar(0.34); rb.position.set(72, 10.9, -64); b.group.add(rb);
      }
      // ---------- 低温推进剂储罐（两只白罐 + 蓝色环带，含碰撞） ----------
      [[-28, -56], [32, -56]].forEach(q => {
        if (b.rectFree(q[0], q[1], 4.8, 4.8, 0.8)) {
          b.addCyl(q[0], q[1], 2.25, 4.8, 0xe3e9ec, { kind: 'panel' });
          b.addCyl(q[0], q[1], 2.31, 0.55, 0x3d7fa8, { kind: 'stripe', y: 2.8, noCollide: true });
          const cap = new THREE.Mesh(UNIT_SPH, mat(0xe3e9ec)); cap.scale.set(4.2, 3.0, 4.2); cap.position.set(q[0], 4.85, q[1]); b.group.add(cap);
        }
      });
      // ---------- 发射场灯柱 / 管线箱 / 沙袋 ----------
      [[-50, 14], [50, -14], [-14, -30], [14, 30], [58, 44], [-58, -44]].forEach((q, i) => {
        if (b.rectFree(q[0], q[1], 1.2, 1.2, 0.6)) {
          b.addCyl(q[0], q[1], 0.14, 6.4, 0x8a969e, { kind: 'pillar', noCollide: true });
          b.addBox(q[0], q[1], 1.1, 0.5, 0.24, 0xfff2c0, { kind: 'panel', y: 6.4, noCollide: true, emissive: true, ei: 0.7 });
        }
      });
      [[-36, 32, 4.6, true], [36, -32, 4.6, true], [-32, -32, 4.6, false], [32, 32, 4.6, false]].forEach(q => b.trySandbag(q[0], q[1], q[2], 1.15, q[3]));
      [[-48, 28], [48, -28], [-24, -40], [24, 40]].forEach((q, i) => b.tryCrate(q[0], q[1], 2.0, 1.8, i % 2 ? 0x7a5c3a : 0x5a6470));
      // 太阳能阵列（装饰小片，位于南侧空地）
      for (let i = 0; i < 4; i++) b.addBox(-8 + i * 4.4, 78, 3.6, 2.2, 0.12, solar, { kind: 'floor', noCollide: true, y: 0.5, emissive: false });
      for (let i = 0; i < 4; i++) b.addBox(-8 + i * 4.4, 78, 3.8, 0.1, 0.1, 0xd8dee2, { kind: 'floor', noCollide: true, y: 0.62 });
    }
  });
}


/* ============================================================
 * 第 141 批：2 张新常规地图（标准/排位地图池）
 *  - 天空母舰 skycarrier（88×88）：云海航母甲板 / 飞行跑道 / 舰桥 / 两条连接天桥 / 机库 / 停机坪舰载机
 *  - 星环游乐园 amusepark（92×92）：摩天轮 / 过山车 / 旋转木马 / 鬼屋 / 碰碰车场 / 中心星环广场
 * ============================================================ */
function laySkycarrier(B, S, R) {
  const steel = 0x8a97a3, steelD = 0x58646f, deck = 0x555f68, deckD = 0x434c54, run = 0x3e464e, white = 0xd9dee1, yellow = 0xe6bf46, red = 0xc44a3a, iron = 0x343c44;
  // 整块飞行甲板铺装（略高于地面，避免共面）
  B.addBox(0, 0, S * 0.92, S * 0.92, 0.06, deck, { kind: 'floor', noCollide: true });
  // 甲板边缘黄黑警戒带
  for (let i = 0; i < 18; i++) {
    const z = -37.4 + i * 4.4, c = i % 2 ? yellow : 0x272c31;
    B.addBox(-39.6, z, 1.6, 2.2, 0.06, c, { kind: 'floor', noCollide: true, y: 0.06 });
    B.addBox(39.6, z, 1.6, 2.2, 0.06, c, { kind: 'floor', noCollide: true, y: 0.06 });
  }
  // 纵向飞行跑道 + 中心虚线 + 两端斑马线 + 跑道边灯
  // 第 176 批：甲板 .06 → 跑道/警示带 .12 → 跑道白线 .18 → 拦阻索 .24 → 停机坪 .18/.24/.30
  B.addBox(-3, 0, 17, 72, 0.06, run, { kind: 'floor', noCollide: true, y: 0.06 });
  for (let z = -32; z <= 32; z += 8) B.addBox(-3, z, 0.62, 3.6, 0.06, white, { kind: 'floor', noCollide: true, y: 0.12 });
  for (let i = 0; i < 6; i++) {
    B.addBox(-11 + i * 3.1, -34.6, 1.4, 2.8, 0.06, white, { kind: 'floor', noCollide: true, y: 0.12 });
    B.addBox(-11 + i * 3.1, 34.6, 1.4, 2.8, 0.06, white, { kind: 'floor', noCollide: true, y: 0.12 });
  }
  for (let z = -30; z <= 30; z += 10) for (const x of [-12.3, 6.3]) {
    const l = new THREE.Mesh(UNIT_SPH, mat(0xffd66a, { emissive: 0xffb43a, ei: 0.9 })); l.scale.setScalar(0.32); l.position.set(x, 0.42, z); B.group.add(l);
  }
  // 东侧舰桥主塔：主楼 + 上层指挥室 + 发光舷窗带 + 桅杆雷达 + 红色航标灯
  if (B.rectFree(24.5, -8, 11, 20, 1.5)) {
    B.addBuilding({ x: 24.5, z: -8, w: 11, d: 20, h: 11.5, color: steel, roof: steelD, floor: 0x525d67, doors: { w: true, n: true, s: true }, winW: 2.2 });
    B.addBox(24.5, -8, 8.4, 15, 3.2, steelD, { y: 11.5, noCollide: true });
    B.addBox(24.5, -11.5, 6.2, 5.6, 2.4, 0x6b7884, { y: 14.7, noCollide: true });
    B.addBox(18.92, -8, 0.14, 17.6, 1.5, 0x8fe6ff, { y: 8.2, noCollide: true, emissive: true, ei: 0.7 });
    B.addBox(24.5, -12.6, 8.46, 0.14, 1.5, 0x8fe6ff, { y: 8.2, noCollide: true, emissive: true, ei: 0.66 });
    B.addCyl(24.5, -8, 0.16, 7.4, steelD, { kind: 'pillar', y: 17.1, noCollide: true });
    const dish = new THREE.Mesh(UNIT_CYL, mat(0xcdd6dc, { emissive: 0x8fa8ba, ei: 0.2 })); dish.scale.set(3.4, 0.18, 1.25); dish.position.set(24.5, 22.6, -8); dish.rotation.x = 0.38; B.group.add(dish);
    const bc = new THREE.Mesh(UNIT_SPH, mat(0xff5a4a, { emissive: 0xff4030, ei: 0.95 })); bc.scale.setScalar(0.36); bc.position.set(24.5, 24.9, -8); B.group.add(bc);
  }
  // 两条连接天桥：从舰桥南北两端通向两座悬空警戒平台（含栏杆、支撑柱、发光观察窗）
  for (const sgn of [-1, 1]) {
    const pz = sgn < 0 ? -28 : 12, bz = (sgn < 0 ? -18 : 2) + sgn * 4.6;
    B.addBox(24.5, bz, 2.6, 9.0, 0.42, steelD, { y: 5.6, noCollide: true });
    B.addBox(23.1, bz, 0.14, 9.0, 0.55, steel, { y: 6.02, noCollide: true });
    B.addBox(25.9, bz, 0.14, 9.0, 0.55, steel, { y: 6.02, noCollide: true });
    B.addBox(24.5, pz, 6.2, 6.2, 0.45, steelD, { y: 5.4, noCollide: true });
    B.addCyl(24.5, pz, 0.55, 5.4, steel, { kind: 'pillar' });
    B.addBox(24.5, pz, 0.16, 6.2, 0.5, steel, { y: 5.85, noCollide: true });
    B.addBox(21.4, pz, 0.16, 6.2, 0.7, steel, { y: 5.85, noCollide: true });
    B.addBox(27.6, pz, 0.16, 6.2, 0.7, steel, { y: 5.85, noCollide: true });
    B.addBox(24.5, pz - 3.1, 6.2, 0.16, 0.7, steel, { y: 5.85, noCollide: true });
    B.addBox(24.5, pz + 3.1, 6.2, 0.16, 0.7, steel, { y: 5.85, noCollide: true });
    const gl = new THREE.Mesh(UNIT_BOX, mat(0x8fe6ff, { emissive: 0x5fd8ff, ei: 0.6 })); gl.scale.set(2.2, 0.5, 0.18); gl.position.set(24.5, 7.3, pz - sgn * 3.15); B.group.add(gl);
  }
  // 西侧机库（大门朝东，面向甲板）+ 屋顶天窗
  if (B.rectFree(-25, 18, 18, 13, 1.5)) {
    B.addBuilding({ x: -25, z: 18, w: 18, d: 13, h: 7.2, color: 0x82909c, roof: steelD, floor: 0x555f68, doors: { e: true, n: true }, winW: 2.4 });
    B.addBox(-25, 18, 14, 0.95, 0.2, 0x9fe6ff, { y: 7.26, noCollide: true, emissive: true, ei: 0.5 });
    B.addBox(-16.5, 18, 0.22, 9.0, 5.6, iron, { y: 0.4, noCollide: true });
    B.addBox(-16.38, 18, 0.16, 7.6, 0.5, yellow, { y: 5.5, noCollide: true });
  }
  // 停机坪 + 停放的舰载机 / 舰载直升机（装饰实体带碰撞）
  const pad = (x, z) => {
    B.addCyl(x, z, 4.7, 0.12, yellow, { kind: 'floor', noCollide: true, y: 0.06 });   // 顶 .18
    B.addCyl(x, z, 4.2, 0.06, run, { kind: 'floor', noCollide: true, y: 0.18 });      // 顶 .24
    B.addBox(x - 1.1, z, 0.5, 2.6, 0.06, white, { kind: 'floor', noCollide: true, y: 0.24 });   // 顶 .30
    B.addBox(x + 1.1, z, 0.5, 2.6, 0.06, white, { kind: 'floor', noCollide: true, y: 0.24 });
    B.addBox(x, z, 1.7, 0.5, 0.06, white, { kind: 'floor', noCollide: true, y: 0.24 });         // 横条只连两竖条内缘
  };
  const parkedJet = (x, z, col) => {
    B.addBox(x, z, 1.7, 7.2, 1.25, col, { kind: 'solid' });
    B.addBox(x, z - 4.1, 1.1, 1.6, 0.72, col, { kind: 'solid' });
    B.addBox(x, z + 0.7, 7.4, 1.5, 0.28, col, { y: 0.72, noCollide: true });
    B.addBox(x, z + 3.1, 2.9, 0.8, 0.22, col, { y: 0.95, noCollide: true });
    B.addBox(x, z + 3.45, 0.22, 1.1, 1.7, col, { y: 1.2, noCollide: true });
    B.addBox(x, z - 3.3, 1.0, 1.4, 0.32, 0x2c3a44, { y: 1.25, noCollide: true });
    const ck = new THREE.Mesh(UNIT_BOX, mat(0x66d8ff, { emissive: 0x4fc8ff, ei: 0.65 })); ck.scale.set(0.95, 0.3, 1.3); ck.position.set(x, 1.86, z - 2.4); B.group.add(ck);
    B.addCyl(x, z + 2.0, 0.62, 0.55, iron, { kind: 'pillar' });
  };
  const parkedHeli = (x, z, col) => {
    B.addBox(x, z, 2.2, 4.8, 1.5, col, { kind: 'solid' });
    B.addBox(x, z + 3.4, 0.65, 2.8, 0.65, col, { y: 0.75, noCollide: true });
    B.addBox(x, z + 4.9, 0.25, 1.2, 1.3, col, { y: 0.85, noCollide: true });
    const rotor = new THREE.Mesh(UNIT_BOX, mat(0x2a3036)); rotor.scale.set(9.4, 0.16, 0.5); rotor.position.set(x, 2.66, z); rotor.rotation.y = 0.5; B.group.add(rotor);
    B.addCyl(x, z, 0.22, 1.1, iron, { y: 1.5, kind: 'pillar', noCollide: true });
    B.addBox(x - 1.25, z, 0.3, 3.4, 0.22, iron, { y: 0.18, noCollide: true });
    B.addBox(x + 1.25, z, 0.3, 3.4, 0.22, iron, { y: 0.18, noCollide: true });
    const ck = new THREE.Mesh(UNIT_BOX, mat(0x66d8ff, { emissive: 0x4fc8ff, ei: 0.6 })); ck.scale.set(1.5, 0.5, 0.4); ck.position.set(x, 1.5, z - 1.75); B.group.add(ck);
  };
  pad(-25, -25); parkedJet(-25, -25, 0x7f93a4);
  pad(13, -31); parkedJet(13, -31, 0x8d6a5a);
  pad(-25, 33); parkedHeli(-25, 33, 0x4f6a52);
  pad(14, 28); parkedHeli(14, 28, 0x6a5e50);
  // 舰载机偏流板（跑道南端）
  B.addBox(-3, 37, 15, 0.9, 3.2, steelD, { kind: 'solid' });
  B.addBox(-3, 37, 13, 0.16, 0.5, yellow, { y: 3.2, noCollide: true });
  // 甲板掩体：沙袋 / 弹药箱 / 油桶 / 拦阻索装饰
  [[-13.5, -12, 4.6, true], [12, 8, 4.6, false], [-13, 8, 4.4, false], [9.5, 22, 4.6, true], [-10, -30, 4.6, false], [8, -10, 4.4, true]].forEach(b => B.trySandbag(b[0], b[1], b[2], 1.15, b[3]));
  [[-19, -6, 2.2, 1.7, yellow], [-17, 8, 2.0, 1.6, red], [16, 13, 2.2, 1.7, 0x566472], [8.5, -21, 2.3, 1.8, yellow], [-33, 8, 2.0, 1.6, red], [-8, 24, 2.2, 1.8, 0x566472]].forEach(c => B.tryCrate(c[0], c[1], c[2], c[3], c[4]));
  [[-34, 11], [-17.5, 26], [19, 35], [-36, -13], [30, 34], [19, -22]].forEach((q, i) => B.tryCyl(q[0], q[1], 0.52, 1.15, i % 2 ? red : 0x4a5a66));
  for (let z = -16; z <= 16; z += 16) { B.addBox(-3, z, 0.22, 14.5, 0.06, 0x2c3238, { kind: 'floor', noCollide: true, y: 0.18 }); }
}

function layAmusepark(B, S, R) {
  const pave = 0x9a8f7e, plaza = 0x6d6a7a, rose = 0xd85a6a, pink = 0xe86a9a, cyan = 0x35c6d6, gold = 0xf0c04a, purple = 0x5a3a6a, cream = 0xf0e0c0, red = 0xc84a3a, green = 0x4a8a4a, iron = 0x3a4048, blue = 0x3a6a9a;
  // 地面：中心广场 + 十字主路
  // 第 176 批：主路 .06 → 广场 .12 → 星环 .18（竖路在十字口断开，避免同高重叠）
  B.addBox(0, 4, 26, 30, 0.12, plaza, { kind: 'floor', noCollide: true });
  B.addBox(0, 4, 74, 5.6, 0.06, pave, { kind: 'floor', noCollide: true });
  B.addBox(0, -18.9, 5.6, 40.2, 0.06, pave, { kind: 'floor', noCollide: true });
  B.addBox(0, 22.9, 5.6, 32.2, 0.06, pave, { kind: 'floor', noCollide: true });
  // 中心「星环」地标（发光同心圆环，地面装饰）
  const ringFloor = (ro, ri, col, ei) => { const m = new THREE.Mesh(new THREE.RingGeometry(ri, ro, 44), mat(col, ei ? { emissive: col, ei } : {})); m.rotation.x = -Math.PI / 2; m.position.set(0, 0.18, 4); B.group.add(m); };
  ringFloor(9.4, 8.4, gold, 0.22); ringFloor(7.8, 6.8, pink, 0.18); ringFloor(5.4, 4.8, cyan, 0.4); ringFloor(2.4, 1.9, gold, 0.25);
  // 摩天轮「星环之眼」（北侧，高 28m 地标；带碰撞的 A 字支架）
  const fx = 0, fz = -28, R1 = 12.4, hy = 15.8;
  const wheelRing = new THREE.Mesh(new THREE.TorusGeometry(R1, 0.55, 8, 44), mat(cyan, { emissive: cyan, ei: 0.4 })); wheelRing.position.set(fx, hy, fz); B.group.add(wheelRing);
  const wheelRing2 = new THREE.Mesh(new THREE.TorusGeometry(R1 * 0.6, 0.28, 6, 36), mat(pink, { emissive: pink, ei: 0.32 })); wheelRing2.position.set(fx, hy, fz + 0.26); B.group.add(wheelRing2);
  const hub = new THREE.Mesh(UNIT_CYL, mat(cream)); hub.scale.set(2.5, 1.8, 2.5); hub.rotation.x = Math.PI / 2; hub.position.set(fx, hy, fz); B.group.add(hub);
  const showHub = new THREE.Mesh(UNIT_CYL, mat(gold, { emissive: gold, ei: 0.45 })); showHub.scale.set(1.4, 2.0, 1.4); showHub.rotation.x = Math.PI / 2; showHub.position.set(fx, hy, fz); B.group.add(showHub);
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * TAU;
    const spoke = new THREE.Mesh(UNIT_BOX, mat(0xd9dee1)); spoke.scale.set(R1, 0.18, 0.18); spoke.position.set(fx + Math.cos(a) * R1 / 2, hy + Math.sin(a) * R1 / 2, fz - 0.18); spoke.rotation.z = a; B.group.add(spoke);
    const gc = [gold, rose, cyan, pink][i % 4];
    const gond = new THREE.Mesh(UNIT_BOX, mat(gc, { emissive: gc, ei: 0.22 })); gond.scale.set(2.0, 1.7, 1.9); gond.position.set(fx + Math.cos(a) * (R1 + 1.05), hy + Math.sin(a) * (R1 + 1.05) - 0.35, fz); B.group.add(gond);
    const hanger = new THREE.Mesh(UNIT_BOX, mat(iron)); hanger.scale.set(0.14, 1.05, 0.14); hanger.position.set(fx + Math.cos(a) * (R1 + 1.05), hy + Math.sin(a) * (R1 + 0.4), fz); B.group.add(hanger);
  }
  for (const sx of [-6.8, 6.8]) {
    B.addCyl(fx + sx, fz, 0.45, hy, iron, { kind: 'pillar' });
    const legLen = Math.hypot(6.8, hy), legA = Math.atan2(hy, 6.8);
    const leg = new THREE.Mesh(UNIT_BOX, mat(0x8a97a3)); leg.scale.set(legLen, 0.34, 0.42); leg.position.set(fx + sx / 2, hy / 2, fz - 0.55); leg.rotation.z = sx < 0 ? legA : Math.PI - legA; B.group.add(leg);
  }
  B.addBox(fx, fz - 0.9, 14.6, 0.5, 0.5, 0x8a97a3, { y: 4.2, noCollide: true });
  B.addBox(fx, fz + 5.0, 11.5, 2.4, 0.25, cyan, { y: 3.0, noCollide: true, emissive: true, ei: 0.35 });   // 入口雨棚
  // 过山车「星环飞车」：西侧环形起伏轨道 + 双色轨道 + 枕木 + 支撑柱
  const cx = -22, cz = -12, rx = 4.8, rz = 19.4, N = 40;
  for (let i = 0; i < N; i++) {
    const t = i / N * TAU, t2 = (i + 1) / N * TAU;
    const x1 = cx + Math.cos(t) * rx, z1 = cz + Math.sin(t) * rz, y1 = 5.6 + 3.0 * Math.sin(t * 2);
    const x2 = cx + Math.cos(t2) * rx, z2 = cz + Math.sin(t2) * rz, y2 = 5.6 + 3.0 * Math.sin(t2 * 2);
    const mx = (x1 + x2) / 2, mz = (z1 + z2) / 2, my = (y1 + y2) / 2;
    const len = Math.hypot(x2 - x1, z2 - z1), ang = Math.atan2(z2 - z1, x2 - x1);
    const seg = new THREE.Mesh(UNIT_BOX, mat(i % 2 ? red : gold, { emissive: i % 2 ? 0x4a1810 : 0x4a3a10, ei: 0.16 })); seg.scale.set(len + 0.3, 0.3, 0.95); seg.position.set(mx, my, mz); seg.rotation.y = -ang; B.group.add(seg);
    const tie = new THREE.Mesh(UNIT_BOX, mat(cream)); tie.scale.set(0.35, 0.14, 1.5); tie.position.set(mx, my - 0.1, mz); tie.rotation.y = -ang; B.group.add(tie);
    if (i % 5 === 0) B.addCyl(x1, z1, 0.18, y1 - 0.2, iron, { kind: 'pillar' });
  }
  // 过山车列车（轨道上 3 节车厢，纯装饰）
  for (let k = 0; k < 3; k++) {
    const t = 0.6 + k * 0.105, xx = cx + Math.cos(t) * rx, zz = cz + Math.sin(t) * rz, yy = 5.6 + 3.0 * Math.sin(t * 2) + 0.45;
    const car = new THREE.Mesh(UNIT_BOX, mat([gold, red, cyan][k], { emissive: [gold, red, cyan][k], ei: 0.22 })); car.scale.set(1.3, 0.85, 1.1); car.position.set(xx, yy, zz); car.rotation.y = -(t + Math.PI / 2); B.group.add(car);
  }
  // 鬼屋（东北）：深紫主楼 + 双尖塔 + 发光窗与招牌
  if (B.rectFree(23, -12, 13, 12, 1.5)) {
    B.addBuilding({ x: 23, z: -12, w: 13, d: 12, h: 7.2, color: purple, roof: 0x2a2038, floor: 0x4a4258, doors: { s: true, w: true }, winW: 2.2 });
    [[17.4, -17.4], [28.6, -17.4]].forEach((p, i) => {
      B.addCyl(p[0], p[1], 1.05, 9.6 + i * 0.8, 0x4a2e5a, { kind: 'pillar' });
      const cone = new THREE.Mesh(UNIT_CONE, mat(0x2a2038)); cone.scale.set(3.0, 2.2, 3.0); cone.position.set(p[0], 10.4 + i * 0.8, p[1]); B.group.add(cone);
    });
    B.addBox(23, -5.94, 4.0, 0.14, 1.4, pink, { y: 3.3, noCollide: true, emissive: true, ei: 0.6 });
    B.addBox(16.44, -12, 0.14, 4.4, 1.4, cyan, { y: 3.3, noCollide: true, emissive: true, ei: 0.55 });
    B.addBox(23, -5.9, 6.4, 0.2, 1.0, 0x2a2038, { y: 5.6, noCollide: true });
    const sign = new THREE.Mesh(UNIT_BOX, mat(rose, { emissive: rose, ei: 0.55 })); sign.scale.set(4.6, 0.55, 0.18); sign.position.set(23, 5.75, -5.86); B.group.add(sign);
  }
  // 旋转木马（东南）：圆台 + 中心柱 + 锥顶 + 金环 + 木马与立杆
  const mx0 = 17, mz0 = 28;
  B.addCyl(mx0, mz0, 6.1, 0.20, cream, { kind: 'floor', noCollide: true });
  B.addCyl(mx0, mz0, 5.0, 0.06, pink, { kind: 'floor', noCollide: true, y: 0.20 });
  B.addCyl(mx0, mz0, 0.55, 3.6, cream, { kind: 'pillar' });
  B.addCyl(mx0, mz0, 6.9, 0.28, gold, { kind: 'floor', noCollide: true, y: 3.55 });
  const topCone = new THREE.Mesh(UNIT_CONE, mat(pink, { emissive: pink, ei: 0.16 })); topCone.scale.set(14.0, 2.8, 14.0); topCone.position.set(mx0, 5.2, mz0); B.group.add(topCone);
  const topBall = new THREE.Mesh(UNIT_SPH, mat(gold, { emissive: gold, ei: 0.5 })); topBall.scale.setScalar(0.9); topBall.position.set(mx0, 7.0, mz0); B.group.add(topBall);
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * TAU, hx = mx0 + Math.cos(a) * 4.2, hz = mz0 + Math.sin(a) * 4.2, hc = [gold, cyan, pink, cream][i % 4];
    const pole = new THREE.Mesh(UNIT_CYL, mat(gold, { emissive: gold, ei: 0.25 })); pole.scale.set(0.1, 2.6, 0.1); pole.position.set(hx, 1.55, hz); B.group.add(pole);
    const horse = new THREE.Mesh(UNIT_BOX, mat(hc, { emissive: hc, ei: 0.14 })); horse.scale.set(1.5, 0.8, 0.55); horse.position.set(hx, 1.55 + (i % 2 ? 0.25 : -0.2), hz); horse.rotation.y = -a; B.group.add(horse);
    const head = new THREE.Mesh(UNIT_BOX, mat(hc)); head.scale.set(0.4, 0.65, 0.42); head.position.set(hx + Math.cos(a) * 0.65, 2.15 + (i % 2 ? 0.25 : -0.2), hz + Math.sin(a) * 0.65); B.group.add(head);
  }
  // 碰碰车场（西南）：蓝色地台 + 带缺口的红白围栏 + 6 辆碰碰车 + 轮胎堆
  const bx = -22, bz = 17;
  B.addBox(bx, bz, 14.5, 10.5, 0.08, blue, { kind: 'floor', noCollide: true });
  for (const zz of [11.8, 22.2]) for (const sx of [-1, 1]) B.addBox(bx + sx * 3.7, zz, 7.1, 0.36, 0.85, sx > 0 ? cream : red, { kind: 'crate' });
  for (const xx of [bx - 7.25, bx + 7.25]) for (const sz of [-1, 1]) B.addBox(xx, bz + sz * 2.75, 0.36, 5.9, 0.85, sz > 0 ? red : cream, { kind: 'crate' });
  [[-25.5, 14.5, gold], [-21.4, 14.2, pink], [-18.2, 16.0, cyan], [-25.0, 19.4, red], [-20.6, 20.2, green], [-17.4, 19.0, gold]].forEach((c, i) => {
    const car = new THREE.Mesh(UNIT_BOX, mat(c[2], { emissive: c[2], ei: 0.16 })); car.scale.set(2.1, 0.75, 1.35); car.position.set(c[0], 0.68, c[1]); car.rotation.y = i * 0.55; B.group.add(car);
    const seat = new THREE.Mesh(UNIT_BOX, mat(0x2a2e34)); seat.scale.set(1.1, 0.5, 0.8); seat.position.set(c[0], 1.25, c[1]); seat.rotation.y = i * 0.55; B.group.add(seat);
    const ant = new THREE.Mesh(UNIT_CYL, mat(iron)); ant.scale.set(0.08, 1.6, 0.08); ant.position.set(c[0] + 0.6, 1.5, c[1] + 0.3); B.group.add(ant);
    const tip = new THREE.Mesh(UNIT_SPH, mat(gold, { emissive: gold, ei: 0.7 })); tip.scale.setScalar(0.22); tip.position.set(c[0] + 0.6, 2.35, c[1] + 0.3); B.group.add(tip);
  });
  [[bx - 6.4, bz - 4.2], [bx + 6.4, bz + 4.2], [bx + 6.2, bz - 4.1]].forEach((p, i) => B.tryCyl(p[0], p[1], 0.52, 0.8, i % 2 ? 0x2a2e34 : red));
  // 南入口「星环门」：双柱 + 发光圆环 + 横梁
  [[-4.2, 37], [4.2, 37]].forEach(p => B.addCyl(p[0], p[1], 0.5, 5.2, purple, { kind: 'pillar' }));
  B.addBox(0, 37, 10.4, 0.8, 0.8, cyan, { y: 5.2, noCollide: true, emissive: true, ei: 0.35 });
  const gateRing = new THREE.Mesh(new THREE.TorusGeometry(2.7, 0.34, 8, 30), mat(gold, { emissive: gold, ei: 0.45 })); gateRing.position.set(0, 7.6, 37); B.group.add(gateRing);
  // 售票亭 / 小吃摊（南侧两座 · 带条纹遮阳篷）
  for (const sx of [-10.5, 10.5]) {
    if (!B.rectFree(sx, 34, 4.6, 3.4, 1.2)) continue;
    B.addBuilding({ x: sx, z: 34, w: 4.6, d: 3.4, h: 2.9, color: cream, roof: sx < 0 ? red : cyan, floor: 0x7a7068, doors: { n: true }, winW: 1.8 });
    for (let k = 0; k < 3; k++) B.addBox(sx - 2.0 + k * 2.0, 31.9, 2.0, 1.8, 0.14, k % 2 ? cream : (sx < 0 ? red : cyan), { y: 3.0, noCollide: true });
  }
  // 中央广场周边：路灯 / 长椅 / 沙袋 / 气球摊 / 木箱与彩树
  const lamp = (x, z, c) => {
    if (!B.rectFree(x, z, 0.8, 0.8, 0.3)) return;
    B.addCyl(x, z, 0.13, 3.8, iron, { kind: 'pillar' });
    const l = new THREE.Mesh(UNIT_SPH, mat(c, { emissive: c, ei: 0.85 })); l.scale.setScalar(0.48); l.position.set(x, 4.05, z); B.group.add(l);
  };
  [[-9.5, -9], [9.5, -9], [-9.5, 17], [9.5, 17], [-20, 4], [20, 4], [0, 20], [0, -11]].forEach((p, i) => lamp(p[0], p[1], i % 3 === 0 ? gold : (i % 3 === 1 ? pink : cyan)));
  [[-7.6, 8.0, 0, 0], [7.6, 8.0, 0, 0], [-7.6, 0.0, 0, 0], [7.6, 0.0, 0, 0]].forEach(p => { B.addBox(p[0], p[1], 3.0, 0.8, 0.45, 0x7a5c3a, { kind: 'crate' }); B.addBox(p[0], p[1] - 0.38, 3.0, 0.16, 0.7, 0x7a5c3a, { y: 0.45, noCollide: true }); });
  [[-11.5, 5.2, 4.4, true], [11.5, 2.6, 4.4, true], [-5, -12, 4.8, false], [5, 12, 4.6, false], [-14, 26, 4.4, true], [26, 18, 4.4, false], [-14, -24, 4.4, false], [14, 4, 4.2, true]].forEach(b => B.trySandbag(b[0], b[1], b[2], 1.15, b[3]));
  [[-15, 4, 2.0, 1.7, red], [15, 12, 2.0, 1.6, cyan], [5, -14, 2.2, 1.7, gold], [-6, 24, 2.0, 1.6, pink], [30, 2, 2.0, 1.7, 0x7a5c3a], [-30, -2, 2.1, 1.7, 0x7a5c3a], [12, -20, 2.0, 1.6, purple], [-11, 30, 1.9, 1.5, blue]].forEach(c => B.tryCrate(c[0], c[1], c[2], c[3], c[4]));
  // 气球架（彩球串，纯装饰）
  [[-13, 31.5], [13, 31.5], [6, 21], [-6, 21]].forEach((p, i) => {
    if (!B.rectFree(p[0], p[1], 0.6, 0.6, 0.2)) return;
    B.addCyl(p[0], p[1], 0.06, 2.5, iron, { kind: 'pillar', noCollide: true });
    [[0, 0.0, pink], [0.45, -0.3, cyan], [-0.4, -0.25, gold]].forEach((b, k) => { const s = new THREE.Mesh(UNIT_SPH, mat(b[2], { emissive: b[2], ei: 0.35 })); s.scale.setScalar(0.52); s.position.set(p[0] + b[0], 2.9 + k * 0.35, p[1] + b[1]); B.group.add(s); });
  });
  [[-35, -34], [35, -34], [-35, 34], [35, 34], [-10, -12], [10, -24], [-33, 6], [33, -6]].forEach(p => B.tryTree(p[0], p[1], 3.4, 1.5, 0x4f8a42));
}

/* ============================================================
 * 第 145 批：2 张大战场新图（专属主题布局，大战场 1.45 倍超宽版按基准尺寸等比缩放）
 *  - 跨海大桥·风暴湾（100×100 基准）：双塔斜拉桥 + 东西港区 + 中央人工岛 + 海上货轮
 *  - 极地破冰科考站（96×96 基准）：穹顶主站 + 东西实验楼 + 冻港破冰船 + 油罐区 + 冰裂带
 * ============================================================ */
function layStormbridge(B0, S, R) {
  const k = S / 100, B = layScaledB(B0, S, 100);
  const concrete = 0x9da6ab, concreteD = 0x69737b, asphalt = 0x4d555c, sea = 0x2c607e, seaD = 0x24516b, foam = 0xa6cad8;
  const steel = 0x8f9ba5, steelD = 0x5d6a75, rail = 0xc2cbd0, yellow = 0xe4b93e, white = 0xe8edef, red = 0xb8483a;
  const blue = 0x2f6092, green = 0x3c7a5a, orange = 0xdb7a2c, cream = 0xb8ab98, roofD = 0x46535d, glass = 0x9fe6ff;
  const rawBox = (x, y, z, w, h, d, color, rot, opt) => {
    const m = new THREE.Mesh(UNIT_BOX, mat(color, opt && opt.emissive ? { emissive: color, ei: opt.ei || 0.85 } : null));
    m.scale.set(w * k, h * k, d * k); m.position.set(x * k, y * k, z * k); if (rot) m.rotation.y = rot; B.group.add(m); return m;
  };
  const cable = (x1, y1, z1, x2, y2, z2, r) => {
    const a = new THREE.Vector3(x1 * k, y1 * k, z1 * k), b = new THREE.Vector3(x2 * k, y2 * k, z2 * k);
    const m = new THREE.Mesh(UNIT_BOX, mat(0xd2dbe0));
    m.scale.set(r * k, r * k, a.distanceTo(b)); m.position.copy(a).lerp(b, 0.5); m.lookAt(b); B.group.add(m);
  };
  // 第 176 批：海面 .06 → 浪纹 .12 → 港区陆地/人工岛 .18 → 港区沥青 .24 → 桥面 .30 → 桥内混凝土 .36 → 桥标线 .42
  B.addBox(0, 0, 100, 100, 0.06, sea, { kind: 'floor', noCollide: true });
  [[-18, -30, 16, 0.8], [14, 26, 20, 0.7], [-19, 18, 10, 0.6], [19, -8, 8, 0.6], [0, -39, 13, 0.6], [-8, 38, 12, 0.7], [18, 40, 9, 0.6]].forEach(q => B.addBox(q[0], q[1], q[2], q[3], 0.06, foam, { kind: 'floor', noCollide: true, y: 0.06 }));
  // 东西港区陆地 + 中央人工岛 + 桥面（贴地装饰，不阻挡行走）
  B.addBox(-37, 0, 26, 100, 0.18, concrete, { kind: 'floor', noCollide: true });
  B.addBox(37, 0, 26, 100, 0.18, concrete, { kind: 'floor', noCollide: true });
  B.addBox(-37, -36, 20, 8, 0.06, asphalt, { kind: 'floor', noCollide: true, y: 0.18 });
  B.addBox(-37, 34, 20, 8, 0.06, asphalt, { kind: 'floor', noCollide: true, y: 0.18 });
  B.addBox(37, -34, 20, 8, 0.06, asphalt, { kind: 'floor', noCollide: true, y: 0.18 });
  B.addBox(37, 32, 20, 8, 0.06, asphalt, { kind: 'floor', noCollide: true, y: 0.18 });
  B.addBox(0, 0, 30, 40, 0.18, concrete, { kind: 'floor', noCollide: true });
  B.addBox(0, 0, 52, 10, 0.30, asphalt, { kind: 'floor', noCollide: true });
  B.addBox(0, 0, 30, 8.4, 0.06, concreteD, { kind: 'floor', noCollide: true, y: 0.30 });
  // 桥面标线：中央黄色虚线 + 两侧白色边线（顶 .42）
  for (let x = -24; x <= 24; x += 4) { if (Math.abs(x) < 3) continue; B.addBox(x, 0, 2.0, 0.16, 0.06, yellow, { kind: 'floor', noCollide: true, y: 0.36 }); }
  for (const z of [-3.75, 3.75]) B.addBox(0, z, 50, 0.14, 0.06, white, { kind: 'floor', noCollide: true, y: 0.36 });
  // 桥缘护栏（碰撞）与港区/人工岛临海护栏：把可通行主战区封闭在 港区+大桥+人工岛
  const parapetX = (x1, x2, z, c) => {
    B.addBox((x1 + x2) / 2, z, x2 - x1, 0.42, 1.05, c || rail, { kind: 'wall' });
    B.addBox((x1 + x2) / 2, z, x2 - x1, 0.22, 0.14, steelD, { kind: 'wall', y: 1.05, noCollide: true });
  };
  const parapetZ = (z1, z2, x, c) => {
    B.addBox(x, (z1 + z2) / 2, 0.46, z2 - z1, 1.08, c || concreteD, { kind: 'wall' });
    B.addBox(x, (z1 + z2) / 2, 0.22, z2 - z1, 0.16, steel, { kind: 'wall', y: 1.08, noCollide: true });
  };
  for (const sx of [-1, 1]) {
    const a = sx > 0 ? 15 : -24, b = sx > 0 ? 24 : -15;
    parapetX(a, b, -5.0); parapetX(a, b, 5.0);
    parapetZ(-50, -5, sx * 24); parapetZ(5, 50, sx * 24);
    parapetZ(-20, -5, sx * 15); parapetZ(5, 20, sx * 15);
  }
  parapetX(-15, 15, -20); parapetX(-15, 15, 20);
  // 第 149 批严格检查：外海为不可达水域（护栏外），补无网格碰撞块，避免开放海面把主战区可达覆盖率拉到 60% 门禁边缘
  [[0, -35, 48, 30], [0, 35, 48, 30], [-19.5, -12.5, 9, 15], [-19.5, 12.5, 9, 15], [19.5, -12.5, 9, 15], [19.5, 12.5, 9, 15]]
    .forEach(q => B0.addColBox(q[0] * k, q[1] * k, q[2] * k, q[3] * k, 1.2, 'water'));
  // 西港：主仓库（东门 + 南北门 + 雨棚）/ 北仓 / 南仓 / 岗亭
  if (B.rectFree(-42, 0, 10, 18, 1.6)) {
    B.addBuilding({ baseY: 0.18, x: -42, z: 0, w: 10, d: 18, h: 6.6, color: cream, roof: roofD, floor: 0x727a82, doors: { e: true, n: true, s: true }, inner: { axis: 'z', dx: 0, dz: 0 }, winW: 2.6 });
    B.addBox(-35.8, 0, 3.0, 6.0, 0.22, roofD, { y: 3.7, noCollide: true });
    [[-35.8, -2.6], [-35.8, 2.6]].forEach(p => B.addCyl(p[0], p[1], 0.2, 3.7, steelD, { kind: 'pillar' }));
    B.addBox(-36.6, 0, 2.2, 3.2, 0.06, concreteD, { kind: 'floor', noCollide: true, y: 0.18 });
  }
  if (B.rectFree(-42, -30, 10, 16, 1.5)) {
    B.addBuilding({ baseY: 0.18, x: -42, z: -30, w: 10, d: 16, h: 5.9, color: 0x9ba9b4, roof: 0x43505a, floor: 0x707880, doors: { e: true, n: true, s: true }, inner: { axis: 'z', dx: 0, dz: 0 }, winW: 2.4 });
    B.addBox(-37.8, -30, 2.4, 0.16, 3.4, 0x39444e, { kind: 'panel', noCollide: true, y: 0.5 });
  }
  if (B.rectFree(-42, 30, 10, 16, 1.5)) {
    B.addBuilding({ baseY: 0.18, x: -42, z: 30, w: 10, d: 16, h: 5.9, color: 0xa7b19c, roof: 0x47584d, floor: 0x727a78, doors: { e: true, n: true, s: true }, inner: { axis: 'z', dx: 0, dz: 0 }, winW: 2.4 });
    B.addBox(-44, 30, 2.4, 4.6, 0.22, orange, { y: 5.9, noCollide: true });
  }
  if (B.rectFree(-29, -36, 5.0, 5.0, 1.2)) {
    B.addBuilding({ baseY: 0.18, x: -29, z: -36, w: 5.0, d: 5.0, h: 3.3, color: 0xcfd6d8, roof: 0x4d5a64, floor: 0x7b8488, doors: { s: true, e: true }, winW: 1.8 });
  }
  // 东港：冷链仓 / 保税仓 / 调度楼（带发光窗带与天线）
  if (B.rectFree(42, -28, 10, 16, 1.5)) {
    B.addBuilding({ baseY: 0.18, x: 42, z: -28, w: 10, d: 16, h: 6.2, color: 0xa6b8c4, roof: 0x43525e, floor: 0x6f7880, doors: { w: true, n: true, s: true }, inner: { axis: 'z', dx: 0, dz: 0 }, winW: 2.4 });
    B.addBox(37.8, -28, 2.4, 0.16, 3.4, 0x39444e, { kind: 'panel', noCollide: true, y: 0.5 });
  }
  if (B.rectFree(42, 26, 10, 18, 1.5)) {
    B.addBuilding({ baseY: 0.18, x: 42, z: 26, w: 10, d: 18, h: 6.6, color: 0xb8a88e, roof: 0x5a4638, floor: 0x727a80, doors: { w: true, n: true, s: true }, inner: { axis: 'z', dx: 0, dz: 0 }, winW: 2.6 });
    B.addBox(35.9, 26, 2.8, 5.6, 0.22, 0x5a4638, { y: 3.7, noCollide: true });
    [[35.9, 23.6], [35.9, 28.4]].forEach(p => B.addCyl(p[0], p[1], 0.2, 3.7, steelD, { kind: 'pillar' }));
  }
  if (B.rectFree(32, -44, 11, 6, 1.4)) {
    B.addBuilding({ baseY: 0.18, x: 32, z: -44, w: 11, d: 6, h: 8.8, color: cream, roof: roofD, floor: 0x707a82, doors: { s: true, e: true, w: true }, winW: 2.2 });
    rawBox(32, 9.2, -44, 11.2, 1.1, 6.2, glass, 0, { emissive: true, ei: 0.55 });
    B.addBox(32, -44, 11.4, 0.5, 0.35, roofD, { y: 8.8, noCollide: true });
    B.addBox(32, -44, 0.16, 0.16, 3.2, 0x9aa4ac, { y: 11.5, noCollide: true });
  }
  // 集装箱堆场：西港内缘 / 东港内缘（上下叠放，留出桥口通道）
  const stackC = [[-27, -19, 2.8, 6.4, blue, true], [-27, -26, 2.8, 6.4, red, false], [-27, 18, 2.8, 6.4, green, true], [-27, 25, 2.8, 6.4, orange, false],
    [27, -18, 2.8, 6.4, orange, true], [27, -25, 2.8, 6.4, blue, false], [27, 19, 2.8, 6.4, red, true], [27, 26, 2.8, 6.4, green, false]];
  stackC.forEach((q, i) => {
    B.addBox(q[0], q[1], q[2], q[3], 2.7, q[4], { kind: 'container' });
    if (q[5]) B.addBox(q[0], q[1], q[2], q[3], 2.7, i % 2 ? blue : red, { kind: 'container', y: 2.7 });
  });
  // 港口龙门吊（西港北 / 东港南）：双立柱 + 横梁 + 吊具
  [[-27, -36, yellow], [27, 34, orange]].forEach(g => {
    const gx = g[0], gz = g[1], c = g[2];
    B.addCyl(gx, gz - 4.2, 0.34, 12.5, c, { kind: 'pillar' });
    B.addCyl(gx, gz + 4.2, 0.34, 12.5, c, { kind: 'pillar' });
    B.addBox(gx, gz, 0.55, 12.4, 0.6, c, { y: 12.5, noCollide: true });
    B.addBox(gx, gz, 0.22, 3.2, 0.34, steelD, { y: 11.4, noCollide: true });
    B.addBox(gx, gz + 0.4, 0.12, 0.12, 4.2, steelD, { y: 7.2, noCollide: true });
    B.addBox(gx, gz + 0.4, 1.4, 1.4, 0.5, steelD, { y: 6.9, noCollide: true });
  });
  // 桥头门架（西桥头 / 东桥头）：双柱 + 发光横梁
  [[-31, 0], [31, 0]].forEach(g => {
    [[-6.2], [6.2]].forEach(z => B.addBox(g[0], g[1] + z[0], 0.9, 0.9, 7.2, steel, { kind: 'pillar' }));
    B.addBox(g[0], g[1], 0.95, 13.2, 0.85, steelD, { y: 7.2, noCollide: true });
    rawBox(g[0], 7.56, g[1], 0.28, 0.34, 11.2, glass, 0, { emissive: true, ei: 0.7 });
  });
  // 中央人工岛：调度塔（发光玻璃带 + 天线）/ 两座补给亭 / 旗杆
  if (B.rectFree(0, -13, 6.6, 6.6, 1.4)) {
    B.addBuilding({ baseY: 0.18, x: 0, z: -13, w: 6.0, d: 6.0, h: 10.8, color: 0xc2c9cc, roof: roofD, floor: steelD, doors: { s: true }, win: false });
    rawBox(0, 9.7, -13, 6.3, 1.15, 6.3, glass, 0, { emissive: true, ei: 0.6 });
    B.addBox(0, -13, 6.8, 6.8, 0.35, roofD, { y: 10.8, noCollide: true });
    B.addBox(0, -13, 0.16, 0.16, 3.4, 0x9aa4ac, { y: 12.6, noCollide: true });
    B.addBox(0, -13, 0.5, 0.5, 0.5, red, { y: 14.2, noCollide: true, emissive: true, ei: 0.85 });
  }
  if (B.rectFree(-8.8, 14, 6.0, 4.4, 1.2)) {
    B.addBuilding({ baseY: 0.18, x: -8.8, z: 14, w: 5.6, d: 4.2, h: 3.1, color: 0xb7aa92, roof: 0x7c4a3a, floor: 0x777f82, doors: { e: true, s: true }, winW: 1.8 });
  }
  if (B.rectFree(8.8, 14, 6.0, 4.4, 1.2)) {
    B.addBuilding({ baseY: 0.18, x: 8.8, z: 14, w: 5.6, d: 4.2, h: 3.1, color: 0x9eacb5, roof: 0x43525c, floor: 0x777f82, doors: { w: true, s: true }, winW: 1.8 });
  }
  B.addCyl(0, 11.2, 0.1, 6.0, steel, { kind: 'pillar', noCollide: true });
  B.addBox(0.75, 11.2, 1.3, 0.08, 0.72, red, { y: 4.9, noCollide: true });
  // 双塔斜拉桥：两座桥塔（人工岛两侧）+ 横梁 + 发光带 + 斜拉索
  [[-13, 1], [13, 1]].forEach(tw => {
    const tx = tw[0];
    for (const sz of [-1, 1]) {
      B.addBox(tx, sz * 6.4, 1.4, 1.4, 21.5, concreteD, { kind: 'wall' });
      B.addBox(tx, sz * 6.4, 1.7, 1.7, 0.5, concrete, { y: 21.5, noCollide: true });
      B.addBox(tx, sz * 6.4, 0.5, 0.5, 0.5, red, { y: 22.0, noCollide: true, emissive: true, ei: 0.85 });
    }
    B.addBox(tx, 0, 1.05, 14.2, 1.0, concreteD, { y: 18.6, noCollide: true });
    B.addBox(tx, 0, 0.8, 13.4, 0.7, concreteD, { y: 11.6, noCollide: true });
    rawBox(tx, 19.25, 0, 0.3, 0.32, 12.6, glass, 0, { emissive: true, ei: 0.6 });
    for (const sz of [-1, 1]) {
      for (const dx of [-9, -5, 5, 9]) cable(tx, 19.1, sz * 6.3, tx + dx, 1.0, sz * 4.7, 0.085);
      cable(tx, 12.0, sz * 6.2, tx + (tx < 0 ? -6 : 6), 1.0, sz * 4.7, 0.07);
    }
  });
  // 桥面与人工岛掩体：沙袋 / 木箱 / 油桶（保留中央车道通行）
  [[-21, 2.6, 4.4, false], [-21, -2.6, 4.4, false], [21, 2.6, 4.4, false], [21, -2.6, 4.4, false], [-9, 3.0, 3.8, true], [9, -3.0, 3.8, true], [-6, 16.8, 4.2, false], [6, 16.8, 4.2, false]].forEach(b => B.trySandbag(b[0], b[1], b[2], 1.15, b[3]));
  [[-19, 0.2], [19, -0.2], [-5, 17.5], [5, 17.5], [-12, -17.5], [12, -17.5], [-34, -18], [-34, 18], [34, -18], [34, 18], [-24, 10], [24, 10], [-24, -10], [24, -10]].forEach((c, i) => B.tryCrate(c[0], c[1], 2.1, 2.0, i % 2 ? 0x7a5c3a : 0x66707a));
  [[-33, -8], [-33, 12], [33, -12], [33, 8], [-27, 8], [27, -8], [-30, 28], [30, -28], [8, -16], [-8, -16]].forEach((b, i) => B.tryCyl(b[0], b[1], 0.54, 1.15, i % 2 ? 0x6a4a32 : blue));
  // 海上货轮（海面装饰，主战区不可达，无碰撞）：东侧北湾大型货轮 / 西侧南湾散货轮
  [[19.6, -26, 1], [-19.6, 26, 0]].forEach(sh => {
    const sx = sh[0], sz = sh[1], big = sh[2];
    const len = big ? 22 : 18, wd = big ? 6.8 : 6.2, hullC = big ? 0x9a3c32 : 0x2d4f63;
    B.addBox(sx, sz, wd, len, 2.7, hullC, { kind: 'container', noCollide: true });
    B.addBox(sx, sz - (big ? 12.1 : 10.1), wd * 0.68, 2.6, 2.5, hullC, { kind: 'container', noCollide: true });
    B.addBox(sx, sz, wd - 0.5, len - 0.8, 0.24, 0x9aa4aa, { y: 2.7, noCollide: true });
    B.addBox(sx, sz + (big ? 7.0 : 5.6), wd - 1.2, 4.6, 3.2, white, { y: 2.94, noCollide: true });
    rawBox(sx, 5.25, sz + (big ? 7.4 : 6.0), wd - 1.0, 0.8, 1.1, glass, 0, { emissive: true, ei: 0.55 });
    B.addCyl(sx, sz + (big ? 4.2 : 3.3), 0.72, 3.0, orange, { y: 6.1, noCollide: true });
    [[sx, sz - 4, 2.6, 5.4, blue], [sx, sz - 7.2, 2.6, 5.4, red], [sx + 0.2, sz - 5.6, 2.2, 4.8, orange]].forEach(c => B.addBox(c[0], c[1], c[2], c[3], 2.4, c[4], { kind: 'container', y: 2.94, noCollide: true }));
    B.addCyl(sx, sz - (big ? 9.8 : 8.0), 0.16, 7.2, steel, { kind: 'pillar', noCollide: true });
    B.addBox(sx, sz - (big ? 9.8 : 8.0), 0.45, 0.45, 0.45, red, { y: 10.1, noCollide: true, emissive: true, ei: 0.75 });
  });
  // 港区路灯（发光灯头）
  [[-31, -16], [-31, 22], [31, -22], [31, 16], [-20, 10], [20, -10], [-20, -10], [20, 10]].forEach(p => {
    if (!B.rectFree(p[0], p[1], 0.7, 0.7, 0.4)) return;
    B.addCyl(p[0], p[1], 0.12, 5.2, steelD, { kind: 'pillar' });
    B.addBox(p[0], p[1], 0.85, 0.85, 0.28, 0xfff1c2, { y: 5.2, noCollide: true, emissive: true, ei: 0.85 });
  });
}

function layIcecamp(B0, S, R) {
  const k = S / 96, B = layScaledB(B0, S, 96);
  const snow = 0xd8e7ef, ice = 0xb9dcea, iceD = 0x8fbfd6, water = 0x2f7390, waterD = 0x255d77, hull = 0xb43c32, hullD = 0x7a2822;
  const white = 0xe6edf1, steel = 0x8d9ba5, steelD = 0x5c6b76, orange = 0xe07a2c, yellow = 0xe6bc44, red = 0xc8483c, glass = 0x9fe6ff;
  const concrete = 0xc2d0d8, concreteD = 0x7b8a94, wood = 0x806448, dark = 0x3d4850, green = 0x3f7f68, blue = 0x2f6092;
  const rawBox = (x, y, z, w, h, d, color, rot, opt) => {
    const m = new THREE.Mesh(UNIT_BOX, mat(color, opt && opt.emissive ? { emissive: color, ei: opt.ei || 0.85 } : null));
    m.scale.set(w * k, h * k, d * k); m.position.set(x * k, y * k, z * k); if (rot) m.rotation.y = rot; B.group.add(m); return m;
  };
  const crack = (x1, z1, x2, z2, w, color, y, tile) => {
    const dx = (x2 - x1) * k, dz = (z2 - z1) * k, len = Math.hypot(dx, dz);
    const m = new THREE.Mesh(UNIT_BOX, mat(color));
    m.scale.set(len, (tile || 0.03) * k, w * k); m.position.set((x1 + x2) * 0.5 * k, y * k, (z1 + z2) * 0.5 * k);
    m.rotation.y = -Math.atan2(dz, dx); B.group.add(m); return m;
  };
  // 冰原雪面反光层 / 冻湖浅冰 / 码头地面（均为贴地装饰）
  // 第 176 批：雪面 .06 → 浅冰/外水域 .12 → 内深水/浮冰 .24 → 栈桥 .36；裂缝逐层 .18/.24/.30
  B.addBox(0, 0, 96, 96, 0.06, 0xdbe9f1, { kind: 'floor', noCollide: true });
  [[-10, 8, 26, 12, ice], [13, 14, 20, 10, 0xcee4ef], [-31, 34, 8, 5, ice], [-8, -8, 20, 8, 0xd0e5ef]].forEach(q => B.addBox(q[0], q[1], q[2], q[3], 0.06, q[4], { kind: 'floor', noCollide: true, y: 0.06 }));   // 第 2 片浅冰东移收窄，边缘与第 1 片相接不重叠
  // 东侧冻港水域 + 浮冰
  B.addBox(34, -14, 22, 28, 0.06, water, { kind: 'floor', noCollide: true, y: 0.06 });     // 顶 .12
  B.addBox(34, -14, 20, 26, 0.06, waterD, { kind: 'floor', noCollide: true, y: 0.12 });    // 顶 .18（内缩 1m 避开同尺寸叠层）
  [[24.8, -3, 3.2, 2.2], [23.5, -25, 2.6, 2.0], [42.5, -22, 3.0, 2.4], [41.8, 1.0, 2.5, 1.8], [26.2, -9.5, 2.2, 1.6], [43.0, -5, 2.8, 1.6], [29.5, 0.2, 2.4, 1.4]].forEach((q, i) => B.addBox(q[0], q[1], q[2], q[3], 0.06, i % 2 ? 0xd4e8f2 : iceD, { kind: 'floor', noCollide: true, y: 0.18 }));   // 浮冰顶 .24
  // 破冰船栈桥（冻港西侧，避开 C 点中心；顶 .36 高于浮冰 .24）
  B.addBox(26, -14, 4.8, 27, 0.36, wood, { kind: 'floor', noCollide: true });
  for (let z = -27; z <= -1; z += 6.5) { B.addCyl(24.0, z, 0.16, 0.95, wood, { kind: 'pillar', noCollide: true }); B.addCyl(28.0, z, 0.16, 0.95, wood, { kind: 'pillar', noCollide: true }); }
  [[24.6, -27, 0.2, 0.65, dark], [24.6, -8, 0.2, 0.65, dark], [27.8, -28, 0.2, 0.65, dark], [27.8, -2.2, 0.2, 0.65, dark]].forEach(p => B.addCyl(p[0], p[1], p[2], p[3], p[4], { kind: 'pillar' }));
  // 红色破冰船（冻港地标，船体为完整碰撞掩体）
  {
    const sx = 35.4, sz = -14;
    B.addBox(sx, sz - 0.8, 8.8, 22.8, 2.9, hull, { kind: 'crate' });
    B.addBox(sx, sz - 12.9, 6.0, 3.0, 2.5, hull, { kind: 'crate' });
    B.addBox(sx, sz - 14.6, 3.4, 1.6, 2.1, hullD, { kind: 'crate' });
    B.addBox(sx, sz - 0.8, 8.2, 22.2, 0.28, 0xb8c4cb, { y: 2.9, noCollide: true });
    B.addBox(sx, sz - 1.0, 8.4, 0.5, 0.55, hullD, { y: 2.9, noCollide: true });
    B.addBox(sx, sz + 4.4, 7.2, 7.4, 3.4, white, { y: 3.18, noCollide: true });
    rawBox(sx, 5.55, sz + 4.8, 7.4, 0.78, 5.8, glass, 0, { emissive: true, ei: 0.55 });
    B.addBox(sx, sz + 4.6, 5.4, 4.6, 2.0, white, { y: 6.58, noCollide: true });
    rawBox(sx, 7.35, sz + 5.0, 5.6, 0.72, 4.0, glass, 0, { emissive: true, ei: 0.6 });
    B.addBox(sx, sz + 5.0, 6.0, 4.9, 0.3, concreteD, { y: 8.58, noCollide: true });
    B.addCyl(sx, sz + 8.2, 0.95, 3.9, orange, { y: 6.8, noCollide: true });
    B.addCyl(sx, sz + 8.2, 1.0, 0.55, dark, { y: 10.7, noCollide: true });
    B.addCyl(sx, sz + 1.6, 0.14, 4.2, steel, { y: 8.5, noCollide: true });
    B.addBox(sx, sz + 1.6, 0.4, 0.4, 0.4, red, { y: 12.7, noCollide: true, emissive: true, ei: 0.8 });
    [[sx - 1.8, sz - 5.4, 2.6, 5.4, blue], [sx + 1.5, sz - 6.0, 2.4, 4.8, orange], [sx - 1.4, sz - 9.2, 2.5, 4.6, green]].forEach(c => B.addBox(c[0], c[1], c[2], c[3], 2.3, c[4], { kind: 'container', y: 3.18, noCollide: true }));
    B.addBox(sx + 2.2, sz - 10.6, 0.32, 0.32, 7.6, orange, { y: 3.2, noCollide: true });
    B.addBox(sx - 0.6, sz - 12.0, 4.6, 0.3, 0.3, orange, { y: 9.4, noCollide: true });
  }
  // 穹顶科考站主楼（南/东/西三门）+ 入口雨棚 + 玻璃穹顶
  if (B.rectFree(0, -24, 20, 11, 1.8)) {
    B.addBuilding({ baseY: 0.06, x: 0, z: -24, w: 20, d: 11, h: 5.8, color: 0xe0e8ec, roof: 0x5e7482, floor: 0x8b99a2, doors: { s: true, e: true, w: true }, inner: { axis: 'x', dx: 0, dz: 0 }, winW: 2.4 });
    B.addBox(0, -17.3, 8.4, 2.8, 0.24, 0x5e7482, { y: 3.8, noCollide: true });
    [[-3.8, -17.5], [3.8, -17.5]].forEach(p => B.addCyl(p[0], p[1], 0.22, 3.8, steelD, { kind: 'pillar' }));
    B.addBox(0, -16.4, 6.0, 2.2, 0.06, concrete, { kind: 'floor', noCollide: true, y: 0.06 });   // 顶 .12
  }
  {
    const dm = new THREE.Mesh(new THREE.SphereGeometry(7.3 * k, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat(0x9fd2e4));
    dm.scale.set(1, 0.55, 0.76); dm.position.set(0, 5.82 * k, -24 * k); B.group.add(dm);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(7.42 * k, 0.2 * k, 6, 28), mat(0xd7edf6));
    ring.rotation.x = Math.PI / 2; ring.scale.set(1, 0.76, 1); ring.position.set(0, 5.95 * k, -24 * k); B.group.add(ring);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(5.9 * k, 0.11 * k, 6, 24), mat(0xbfe4f2));
    ring2.rotation.x = Math.PI / 2; ring2.scale.set(1, 0.76, 1); ring2.position.set(0, 8.1 * k, -24 * k); B.group.add(ring2);
    const beacon = new THREE.Mesh(UNIT_BOX, mat(red, { emissive: red, ei: 0.8 })); beacon.scale.set(0.5 * k, 0.5 * k, 0.5 * k); beacon.position.set(0, 10.2 * k, -24 * k); B.group.add(beacon);
    B.addBox(0, -24, 0.14, 0.14, 1.2, steel, { y: 9.85, noCollide: true });
  }
  // 东西实验楼 + 连廊（顶棚不挡通行）
  [[-17, 1], [17, -1]].forEach(lw => {
    const lx = lw[0];
    if (B.rectFree(lx, -23, 9, 13, 1.4)) {
      B.addBuilding({ baseY: 0.06, x: lx, z: -23, w: 9, d: 13, h: 4.8, color: 0xcfdde4, roof: 0x4f6472, floor: 0x8b99a2, doors: lw[1] > 0 ? { e: true, s: true, n: true } : { w: true, s: true, n: true }, inner: { axis: 'z', dx: 0, dz: 0 }, winW: 2.2 });
      B.addBox(lx, -23, 5.0, 4.0, 0.22, 0x8296a2, { y: 4.8, noCollide: true });
      B.addCyl(lx + lw[1] * 1.6, -23.5, 0.52, 1.3, steel, { y: 5.02, noCollide: true });
      rawBox(lx, 4.72, -23 + lw[1] * 3.6, 5.6, 0.18, 1.2, glass, 0, { emissive: true, ei: 0.45 });
    }
    const cx = Math.sign(lx) * 11.25;
    B.addBox(cx, -21.5, 2.5, 4.2, 0.24, 0x5e7482, { y: 3.5, noCollide: true });
    [[-1.1, -19.6], [1.1, -19.6]].forEach(p => B.addCyl(cx + p[0], p[1], 0.16, 3.5, steelD, { kind: 'pillar' }));
    B.addBox(cx, -21.5, 2.5, 4.2, 0.06, concrete, { kind: 'floor', noCollide: true, y: 0.06 });   // 顶 .12
  });
  // 站前广场：旗杆 / 补给木箱 / 沙袋（保留中央通道与 B 点空地）
  [[-6.2, -13.2], [6.2, -13.2]].forEach((p, i) => {
    if (!B.rectFree(p[0], p[1], 0.4, 0.4, 0.3)) return;
    B.addCyl(p[0], p[1], 0.09, 6.4, steel, { kind: 'pillar', noCollide: true });
    B.addBox(p[0] + 0.72, p[1], 1.34, 0.08, 0.76, i ? 0x3f6fb4 : red, { y: 5.1, noCollide: true });
  });
  [[-7.8, -15.5], [7.8, -15.5], [-4.6, -10.8], [4.6, -10.8], [-11.5, -12.5], [11.5, -12.5]].forEach((c, i) => B.tryCrate(c[0], c[1], 2.0, 1.8, i % 2 ? 0x7a5e44 : 0x5e6e7a));
  // 气象雷达塔（东侧站前）
  if (B.rectFree(11.2, -11.8, 2.2, 2.2, 0.8)) {
    B.addCyl(11.2, -11.8, 0.42, 11.5, steel, { kind: 'pillar' });
    for (const y of [4.2, 6.6, 9.0]) B.addBox(11.2, -11.8, 2.4, 0.22, 0.22, steelD, { y, noCollide: true });
    const dish = new THREE.Mesh(UNIT_SPH, mat(0xe9eff2)); dish.scale.set(3.4 * k, 2.3 * k, 0.36 * k); dish.position.set(11.2 * k, 10.4 * k, -11.5 * k); dish.rotation.x = -0.42; B.group.add(dish);
    B.addBox(11.2, -11.8, 0.42, 0.42, 0.42, red, { y: 12.1, noCollide: true, emissive: true, ei: 0.85 });
  }
  // 油罐区（西南，四只储罐 + 围堰留缺口 + 管线 + 油桶）
  {
    const tanks = [[-22, 23], [-13.5, 23], [-22, 32], [-13.5, 32]];
    tanks.forEach((t, i) => {
      B.addCyl(t[0], t[1], 2.45, 3.5, i % 2 ? 0xa9b4bc : 0x9ea9b1, { kind: 'cyl' });
      B.addCyl(t[0], t[1], 2.55, 0.22, i % 2 ? 0x8a969f : 0x74818a, { kind: 'cyl', y: 3.5, noCollide: true });
      B.addCyl(t[0], t[1], 1.2, 0.06, yellow, { kind: 'cyl', y: 3.56, noCollide: true });
      B.addBox(t[0], t[1], 0.24, 2.4, 0.3, orange, { y: 2.1, noCollide: true });
    });
    B.addBox(-17.75, 26.2, 9.0, 0.26, 0.26, 0x8a6a4a, { y: 2.1, noCollide: true });
    B.addBox(-17.75, 27.5, 0.26, 2.8, 0.26, 0x8a6a4a, { y: 2.1, noCollide: true });
    const bund = 0.5, bh = 1.05, c = concreteD;
    B.addBox(-17.75, 19.0, 17.0 - 4.0, bund, bh, c, { kind: 'wall' });
    B.addBox(-17.75, 36.0, 17.0 - 4.0, bund, bh, c, { kind: 'wall' });
    B.addBox(-26.0, 27.5, bund, 17.0, bh, c, { kind: 'wall' });
    B.addBox(-9.5, 27.5, bund, 17.0, bh, c, { kind: 'wall' });
    // 围堰缺口两侧的低矮护柱
    B.addCyl(-17.75, 19.0, 0.24, 0.85, yellow, { kind: 'pillar' });
    [[-7.6, 21.2], [-7.6, 22.4], [-7.4, 34.2], [-7.2, 35.2], [-17.2, 37.2], [-16.0, 37.4]].forEach((p, i) => B.tryCyl(p[0], p[1], 0.52, 1.1, i % 2 ? 0x6a4a32 : 0x3f5566));
    B.addBox(-20.5, 18.5, 3.4, 1.5, 1.3, 0x5a6872, { kind: 'crate', noCollide: false });
  }
  // 冰裂带：浅冰边缘 + 深蓝冰缝 + 高光细线（西侧至南侧蜿蜒，无碰撞不切断寻路）
  const cracks = [[-44, 9, -35, 14], [-35, 14, -26, 8], [-26, 8, -17, 12], [-17, 12, -9, 20], [-9, 20, 1, 23], [1, 23, 10, 18],
    [-26, 8, -20, 2], [-20, 2, -13, 0.8], [-9, 20, -13.5, 28], [1, 23, 5, 30], [-35, 14, -39, 22], [10, 18, 15.5, 21]];
  cracks.forEach(q => {
    crack(q[0], q[1], q[2], q[3], 2.2, 0xa9d4e4, 0.15, 0.06);   // 顶 .18（高于浅冰 .12）
    crack(q[0], q[1], q[2], q[3], 1.0, 0x2f6f8c, 0.21, 0.06);   // 顶 .24
    crack(q[0], q[1], q[2], q[3], 0.26, 0x7fc8e2, 0.27, 0.06);  // 顶 .30
  });
  [[-30, 10.5, 1.4, 0.8, 1.1], [-21, 5.6, 1.0, 0.7, 0.9], [-13, 16.2, 1.5, 0.9, 1.2], [-3, 21.4, 1.2, 0.7, 1.0], [6, 20.6, 1.4, 0.8, 1.0], [-36, 18.5, 1.2, 0.8, 1.1], [13, 19.4, 1.1, 0.7, 1.0], [-25.5, 9.4, 1.0, 0.7, 0.8]].forEach(q => B.addBox(q[0], q[1], q[2], q[3], q[4], iceD, { kind: 'snow', noCollide: true, y: 0.03 }));
  // 雪地掩体冰墙（避开主干道与占点中心，落位检测不叠压）
  const iceWalls = [[-7, -7, 4.4, 0.9, 0], [7, -7, 4.4, 0.9, 0], [-12, 1.5, 3.8, 0.9, 1], [12, 1.5, 3.8, 0.9, 1], [-8, 11.5, 4.2, 0.9, 0], [8, 11.5, 4.2, 0.9, 0], [-2, 17.8, 4.4, 0.95, 0], [4.5, -10.5, 3.4, 0.85, 1], [-15, -8, 3.6, 0.9, 0], [16, -5.5, 3.2, 0.85, 1], [16.5, 20.5, 3.6, 0.9, 0], [-4, 29.5, 3.8, 0.9, 0], [8.5, 30.5, 3.4, 0.85, 1], [-16.5, 15.5, 3.2, 0.85, 1], [23, 10, 3.8, 0.9, 1], [-23, 12, 3.6, 0.9, 1], [22, 24, 3.4, 0.9, 0], [-28, 18, 3.4, 0.9, 0]];
  iceWalls.forEach(q => {
    const w = q[4] ? 0.95 : q[2], d = q[4] ? q[2] : 0.95;
    if (B.rectFree(q[0], q[1], w, d, 0.7)) B.addBox(q[0], q[1], w, d, 1.45, q[4] ? ice : iceD, { kind: 'snow' });
  });
  // 雪地科考车库 / 观测小屋 / 雪地摩托与补给堆
  if (B.rectFree(-17, -38.5, 11, 7, 1.4)) {
    B.addBuilding({ baseY: 0.06, x: -17, z: -38.5, w: 11, d: 7, h: 4.2, color: 0xb9c8d1, roof: 0x4c6070, floor: 0x8b99a2, doors: { n: true, e: true }, inner: { axis: 'x', dx: 0, dz: 0 }, winW: 2.2 });
    B.addBox(-17, -38.5, 6.4, 0.18, 2.8, 0x516472, { kind: 'panel', y: 0.4, noCollide: true });
    B.addBox(-14.2, -42.2, 2.2, 2.2, 0.8, steelD, { y: 4.2, noCollide: true });
  }
  if (B.rectFree(14, 39, 9.5, 6.5, 1.4)) {
    B.addBuilding({ baseY: 0.06, x: 14, z: 39, w: 9, d: 6, h: 3.8, color: 0xc6d3da, roof: 0x526776, floor: 0x8b99a2, doors: { n: true, w: true }, winW: 2.0 });
    B.addCyl(17.6, 40.6, 0.12, 4.6, steel, { y: 3.8, noCollide: true });
    B.addBox(17.6, 40.6, 0.36, 0.36, 0.36, red, { y: 8.3, noCollide: true, emissive: true, ei: 0.8 });
  }
  if (B.rectFree(-35, 28, 8, 6, 1.2)) {
    B.addBuilding({ baseY: 0.06, x: -35, z: 28, w: 7.6, d: 5.6, h: 3.4, color: 0xbccbd3, roof: 0x536876, floor: 0x8b99a2, doors: { e: true, n: true }, winW: 1.8 });
    B.addCyl(-37.8, 30.2, 0.12, 4.2, steel, { y: 3.4, noCollide: true });
  }
  // 雪地摩托 / 货物 / 沙袋 / 油桶 / 雪堆
  [[9.5, 38.6, 1], [-5.8, 36.8, 0]].forEach(m => {
    const mx = m[0], mz = m[1];
    // 第 176 批：整车抬到雪面/观测小屋地板上 6cm，滑橇不再与地板顶面同高
    B.addBox(mx, mz, 3.2, 1.2, 1.0, 0x2f3a44, { kind: 'crate', y: 0.06, noCollide: true });
    B.addBox(mx - 0.2, mz, 1.4, 1.0, 0.45, 0xc85a3c, { kind: 'crate', y: 0.42, noCollide: true });
    B.addBox(mx + 1.6, mz, 1.7, 0.2, 0.16, 0x1f272d, { y: 0.08, noCollide: true });
    B.addBox(mx + 0.8, mz, 0.72, 0.86, 1.55, 0x3a4854, { y: 0.86, noCollide: true });
    B.addBox(mx + 0.8, mz, 0.64, 0.7, 0.36, 0x9fe6ff, { y: 1.31, noCollide: true, emissive: true, ei: 0.35 });
  });
  [[-5.5, -17.3, 4.2, false], [5.5, -17.3, 4.2, false], [-10, -5.5, 4.0, true], [10, -5.5, 4.0, true], [-4, 12, 3.8, false], [4, 12, 3.8, false],
    [22.5, -4, 3.8, false], [-28.5, 0, 4.0, true], [-13, 15, 4.0, false], [20, 14, 3.8, true], [-39, 20, 3.6, false], [23, 27, 3.8, false]].forEach(b => B.trySandbag(b[0], b[1], b[2], 1.15, b[3]));
  [[-31, -10], [-32.4, -9.2], [-30.6, 34], [-9, 40], [-2, 38.5], [18, 34.5], [23, 6], [23, 5], [-44, 0], [-44, 1], [42, 12], [42.5, 13], [-39, 34], [-39, 35]].forEach((c, i) => B.tryCrate(c[0], c[1], 1.9, 1.7, i % 3 === 0 ? 0x9a4a38 : (i % 3 === 1 ? 0x5e6e7a : 0x7a6048)));
  [[-8, 19.5], [-8.8, 20.2], [-9.2, 19.4], [-7.4, 34], [-7, 33.3], [22, -8.5], [22.6, -9.4], [-30, 24], [-29.4, 25], [20, 28], [20.8, 28.6], [31.5, 2.2]].forEach((b, i) => B.tryCyl(b[0], b[1], 0.52, 1.1, i % 2 ? 0x6a4a32 : 0x3f5566));
  [[-29, 15, 1.6, 0.8], [20, 32, 1.8, 0.9], [-8, 33.5, 1.4, 0.7], [26, 14, 1.6, 0.8], [-40, 8, 1.5, 0.8], [10, 28, 1.4, 0.7], [-12, -8.5, 1.5, 0.8], [28, 38, 1.5, 0.8]].forEach(q => B.tryCyl(q[0], q[1], q[2], q[3], 0xd6e8f1, 'snow'));
  // 站区与码头路灯（暖白灯头，风雪中点亮）
  [[-11, -15.5], [11, -15.5], [-22, -14], [22, -14], [-6, 8], [6, 8], [-18, 18], [18, 26], [7, 32], [-29, -6]].forEach((p, i) => {
    if (!B.rectFree(p[0], p[1], 0.7, 0.7, 0.4)) return;
    B.addCyl(p[0], p[1], 0.12, 5.0, steelD, { kind: 'pillar' });
    B.addBox(p[0], p[1], 0.82, 0.82, 0.26, 0xfff1c2, { y: 5.0, noCollide: true, emissive: true, ei: 0.85 });
  });
}
