/* ============================================================
 * 第 15 批：载具系统（玩家 + 人机共用）
 *  - 5 种载具：主战坦克 / 武装直升机 / 步战车 / 突击车 / 火箭炮车
 *  - 载具停在停机坪，摧毁后 5 秒原地刷新（G.VEH_RESPAWN_T）
 *  - F / 触屏「上车·下车」上下车；玩家：追尾镜头 + 主武器开火；人机：自动寻车、
 *    智能瞄准开火、残血 / 卡住 / 被贴脸时跳车
 *  - 可破坏建筑 / 树木：被爆炸与炮火摧毁后隐藏模型、移除碰撞体、寻路 carve 开路
 * ============================================================ */
G.rayVehicle = function (origin, dir, v, maxT) {
  if (!v || !v.alive) return null;
  const c = v.hitC(), r = v.def.radius + 0.45;
  const cx = c.x - origin.x, cy = c.y - origin.y, cz = c.z - origin.z;
  const b = cx * dir.x + cy * dir.y + cz * dir.z;
  const cc = cx * cx + cy * cy + cz * cz - r * r;
  const disc = b * b - cc;
  if (disc <= 0) return null;
  const tt = b - Math.sqrt(disc);
  if (tt > 0.15 && tt < maxT) return { t: tt, head: false, part: 'veh' };
  return null;
};

/* 第 80 批：装甲模式载具精细化 —— 在原有像素方块车体上叠加装甲板 / 轮毂 / 履带板 / 观察窗 /
 * 炮口制退器 / 烟幕弹 / 天线 / 尾灯 / 备胎 / 储物箱等细节。静态件随合批，轮毂随车轮旋转，炮塔件随炮塔转动。 */
function addVehicleDetails(grp, turret, def, wheels, P, put, lamp, pixelCyl, pixelSphere) {
  const box = (par, w, h, d, c, x, y, z, rx, ry, rz, k) => put(par, P(w, h, d, c, k), x, y, z, rx, ry, rz);
  const cyl = (par, r, h, c, x, y, z, rx, ry, rz, k) => { const m = pixelCyl(c, k || 'pillar'); m.scale.set(r, h, r); return put(par, m, x, y, z, rx, ry, rz); };
  const glass = 0x16202a, metal = 0x5a626a, dark = 0x202428, rubber = 0x14171a;
  const tail = (x, y, z) => lamp(grp, x, y, z, 0xff4030, 0.16, 0.11, 0.08);
  const antenna = (x, y, z, h) => cyl(grp, 0.018, h, dark, x, y + h / 2, z, 0, 0, 0.10);
  // 轮毂（外侧突出，随车轮一起转）；out = 轮胎半厚 + 少量突出
  const hubs = (xs, y, zs, r, out) => {
    for (const sx of xs) for (const z of zs) {
      const h = pixelCyl(metal, 'pillar'); h.scale.set(r, 0.08, r); h.rotation.z = Math.PI / 2;
      put(grp, h, sx + Math.sign(sx) * out, y, z); wheels.push(h);
    }
  };
  if (def.id === 'tank') {
    hubs([-1.95, 1.95], 0.56, [-1.8, -0.6, 0.6, 1.8], 0.34, 0.12);
    for (const sx of [-1, 1]) for (let i = 0; i < 9; i++) box(grp, 0.10, 0.30, 0.34, rubber, sx * 2.08, 0.62, -2.2 + i * 0.55);
    box(grp, 0.52, 0.16, 0.08, glass, 0, 1.30, -2.55);
    box(grp, 2.1, 0.42, 0.5, 0x4a533c, 0, 1.18, 2.08);
    cyl(grp, 0.09, 0.5, 0x2b3034, 1.25, 1.35, 1.95);
    // 第 81 批：首上斜装甲板 + 正面反应装甲瓦片 + 挡泥板 + 排气管 + 迷彩斑块
    box(grp, 2.5, 0.42, 0.10, 0x55603f, 0, 1.06, -1.74, -0.20);
    for (const sx of [-1, 1]) {
      for (let i = 0; i < 3; i++) box(grp, 0.34, 0.20, 0.08, 0x6d7852, sx * 0.72, 0.95, -1.80);
      cyl(grp, 0.09, 0.55, dark, sx * 1.1, 0.65, 2.5);
      box(grp, 0.30, 0.05, 0.55, 0x55603f, sx * 1.2, 1.51, 0.9);
      box(grp, 0.30, 0.05, 0.45, 0x55603f, sx * 1.2, 1.51, -0.3);
      box(grp, 0.12, 0.18, 0.5, dark, sx * 1.95, 1.15, -2.2);
      box(grp, 0.12, 0.18, 0.5, dark, sx * 1.95, 1.15, 2.1);
    }
    for (const sx of [-1, 1]) {
      box(grp, 0.04, 0.34, 1.15, 0x55603f, sx * 1.69, 1.36, 0.35);
      box(grp, 0.04, 0.26, 0.8, 0x6d7852, sx * 1.69, 1.30, -0.85);
      tail(sx * 1.0, 1.15, 2.55);
    }
    cyl(turret, 0.34, 0.22, 0x555e44, 0.45, 0.86, 0.5);
    box(turret, 0.5, 0.06, 0.5, 0x4a533c, 0.45, 0.99, 0.5);
    box(turret, 0.18, 0.12, 0.12, glass, 0.45, 1.0, 0.28);
    cyl(turret, 0.19, 0.5, 0x33383d, 0, 0.35, -4.35, Math.PI / 2);
    cyl(turret, 0.05, 0.9, dark, 0.3, 0.42, -2.7, Math.PI / 2);
    // 第 81 批：炮塔储物篮 / 炮盾 / 炮管热护套分段 / 车长舱盖 / 观瞄镜
    box(turret, 1.8, 0.30, 0.30, dark, 0, 0.25, 1.30);
    box(turret, 0.62, 0.46, 0.22, 0x3a4046, 0, 0.32, -1.10);
    cyl(turret, 0.105, 0.70, 0x5a626a, 0, 0.35, -2.00, Math.PI / 2);
    cyl(turret, 0.105, 0.50, 0x5a626a, 0, 0.35, -3.05, Math.PI / 2);
    cyl(turret, 0.20, 0.07, 0x4a533c, -0.50, 0.80, 0.30);
    box(turret, 0.15, 0.13, 0.12, glass, 0.50, 0.80, 0.10);
    for (const sx of [-1, 1]) {
      for (let i = 0; i < 3; i++) cyl(turret, 0.07, 0.26, 0x3a4046, sx * 1.02, 0.55 + i * 0.12, -0.55 - i * 0.05, -0.5);
      box(turret, 0.5, 0.3, 0.8, 0x4a533c, sx * 1.18, 0.32, 0.55);
    }
    antenna(-0.82, 0.8, 0.95, 1.7);
  } else if (def.id === 'ifv') {
    hubs([-1.45, 1.45], 0.58, [-1.55, 0, 1.55], 0.30, 0.24);
    for (const sx of [-1, 1]) {
      box(grp, 0.10, 0.55, 4.3, 0x6b654d, sx * 1.52, 0.92, 0);
      tail(sx * 0.95, 1.3, 2.24);
    }
    box(grp, 2.2, 0.9, 0.08, 0x6f6a52, 0, 1.3, 2.22);
    box(grp, 0.5, 0.16, 0.08, glass, 0, 1.55, -2.18);
    cyl(grp, 0.08, 0.45, 0x2b3034, 1.1, 1.5, 1.9);
    // 第 81 批：尾跳门 / 车顶舱盖 / 侧装甲瓦 / 观瞄镜 / 迷彩斑块
    box(grp, 1.9, 0.85, 0.10, 0x5f5a44, 0, 1.05, 2.24);
    box(grp, 0.60, 0.06, 0.60, 0x7d785e, 0.50, 1.82, 0.20);
    for (const sx of [-1, 1]) {
      for (let i = 0; i < 3; i++) box(grp, 0.08, 0.30, 0.50, 0x6b654d, sx * 1.46, 1.15, -1.2 + i * 1.1);
      box(grp, 0.30, 0.05, 0.50, 0x8b8468, sx * 1.2, 1.82, -0.6);
    }
    box(turret, 0.16, 0.14, 0.14, glass, -0.42, 0.72, 0.30);
    cyl(turret, 0.07, 0.70, 0x33383d, -0.55, 0.42, 0.10, 0, 0, Math.PI / 2);
    cyl(turret, 0.13, 0.4, 0x2c3033, 0, 0.36, -3.45, Math.PI / 2);
    box(turret, 0.2, 0.12, 0.1, glass, 0, 0.78, -0.55);
    cyl(turret, 0.05, 0.8, dark, 0.42, 0.78, -0.9, Math.PI / 2);
    for (const sx of [-1, 1]) for (let i = 0; i < 2; i++) cyl(turret, 0.06, 0.22, 0x3a4046, sx * 0.82, 0.5 + i * 0.12, -0.5, -0.5);
    antenna(-0.7, 0.85, 0.8, 1.5);
  } else if (def.id === 'jeep') {
    hubs([-1.06, 1.06], 0.52, [-1.18, 1.2], 0.26, 0.23);
    for (const sx of [-1, 1]) {
      box(grp, 0.5, 0.5, 0.5, 0x2b3033, sx * 0.45, 1.35, 0.55);
      box(grp, 0.42, 0.45, 0.10, 0x2b3033, sx * 0.45, 1.55, 0.78);
      box(grp, 0.16, 0.12, 0.06, dark, sx * 1.12, 1.78, -0.75);
      box(grp, 0.05, 0.28, 0.05, dark, sx * 1.12, 1.62, -0.75);
      box(grp, 0.12, 0.05, 0.05, dark, sx * 1.08, 1.35, 0.1);
      tail(sx * 0.85, 1.15, 1.82);
    }
    box(grp, 2.1, 0.16, 0.16, 0x3a3f42, 0, 0.72, -1.9);
    cyl(grp, 0.42, 0.24, rubber, 0, 1.15, 1.95, Math.PI / 2);
    cyl(grp, 0.2, 0.26, metal, 0, 1.15, 1.95, Math.PI / 2);
    // 第 81 批：前后保险杠 / 绞盘盒 / 后视镜 / 挡泥板 / 轮毂盖
    box(grp, 2.0, 0.16, 0.14, dark, 0, 0.55, -1.86);
    box(grp, 2.0, 0.16, 0.14, dark, 0, 0.55, 1.82);
    box(grp, 0.50, 0.22, 0.20, dark, 0, 0.62, -1.86);
    for (const sx of [-1, 1]) {
      box(grp, 0.06, 0.10, 0.14, glass, sx * 1.12, 1.82, -0.78);
      box(grp, 0.10, 0.14, 0.40, dark, sx * 1.10, 0.55, -1.18);
      box(grp, 0.10, 0.14, 0.40, dark, sx * 1.10, 0.55, 1.20);
      const cap1 = pixelCyl(metal, 'pillar'); cap1.scale.set(0.12, 0.09, 0.12); cap1.rotation.z = Math.PI / 2;
      put(grp, cap1, sx * 1.30, 0.52, -1.18);
      const cap2 = pixelCyl(metal, 'pillar'); cap2.scale.set(0.12, 0.09, 0.12); cap2.rotation.z = Math.PI / 2;
      put(grp, cap2, sx * 1.30, 0.52, 1.20);
    }
    antenna(1.0, 2.3, 1.4, 1.2);
  } else if (def.id === 'heli') {
    for (const sx of [-1, 1]) {
      box(grp, 0.06, 0.34, 0.7, glass, sx * 0.89, 1.28, -1.15);
      box(grp, 0.05, 0.3, 1.0, 0x3d4a37, sx * 0.88, 1.05, 0.55);
      cyl(grp, 0.09, 1.1, 0x3a4046, sx * 1.72, 0.55, -0.2, Math.PI / 2);
    }
    const sensor = pixelSphere(0x2b3034); sensor.scale.set(0.18, 0.18, 0.18); put(grp, sensor, 0, 0.95, -2.45);
    cyl(grp, 0.1, 0.3, 0x2b3034, 0, 1.5, 2.0, Math.PI / 2);
    // 第 81 批：发动机进气口 / 排气 / 旋翼毂 / 尾翼端板 / 挂弹筒口环 / 座舱框
    for (const sx of [-1, 1]) {
      box(grp, 0.10, 0.30, 0.60, dark, sx * 0.90, 1.35, 0.60);
      cyl(grp, 0.08, 0.40, dark, sx * 0.85, 1.20, 1.40, Math.PI / 2);
      cyl(grp, 0.07, 0.80, 0x2b3034, sx * 1.72, 0.82, -0.2, Math.PI / 2);
    }
    box(grp, 0.30, 0.18, 0.30, dark, 0, 2.00, 0.20);
    box(grp, 0.06, 0.50, 0.40, 0x424e3c, 0, 1.95, 4.40);
    box(grp, 1.50, 0.20, 0.10, glass, 0, 1.30, -1.78);
    antenna(0, 1.7, 1.6, 0.9);
  } else if (def.id === 'mlrs') { // mlrs 火箭炮车
    hubs([-1.22, 1.22], 0.58, [-1.75, 0, 1.75], 0.30, 0.25);
    for (const sx of [-1, 1]) {
      box(grp, 0.08, 0.5, 1.4, glass, sx * 1.08, 2.0, -2.05);
      box(grp, 0.16, 0.12, 0.06, dark, sx * 1.12, 1.78, -2.95);
      tail(sx * 0.8, 1.2, 2.58);
    }
    box(grp, 2.2, 0.16, 0.16, 0x343936, 0, 0.78, -2.6);
    cyl(grp, 0.4, 0.22, rubber, 0, 1.1, 2.62, Math.PI / 2);
    cyl(grp, 0.19, 0.24, metal, 0, 1.1, 2.62, Math.PI / 2);
    cyl(grp, 0.09, 0.45, 0x2b3034, 1.0, 1.55, -2.2);
    // 第 81 批：驾驶室格栅 / 后挡板 / 液压撑杆 / 发射箱侧筋 / 迷彩斑块
    box(grp, 1.60, 0.50, 0.10, dark, 0, 1.60, -2.92);
    box(grp, 2.00, 0.40, 0.10, 0x343936, 0, 1.00, 2.55);
    for (const sx of [-1, 1]) {
      cyl(grp, 0.05, 0.90, dark, sx * 0.95, 1.10, 2.20, 0.35, 0, 0);
      box(grp, 0.30, 0.05, 0.55, 0x5f6c54, sx * 1.0, 1.55, -1.2);
    }
    for (let i = 0; i < 3; i++) box(turret, 2.42, 0.07, 0.1, 0x33393e, 0, 0.55, -0.9 + i * 0.95);
    box(turret, 0.10, 0.42, 2.30, 0x33393e, -1.20, 0.10, 0.15);
    box(turret, 0.10, 0.42, 2.30, 0x33393e, 1.20, 0.10, 0.15);
    antenna(-0.9, 2.5, -1.9, 1.4);
  }
}

/* ============================================================
 * 第 162 批：两派现实型号载具（切角高模 + 像素贴图桶）
 *   蓝方(team 0/2)：M1A2 Abrams / LAV-25 / LAV-AD / M151 MUTT / AH-64 Apache / F/A-18 Hornet
 *   红方(team 1)：  T-90 / BTR-90 / 2K22 Tunguska / GAZ-69 / AH-64 Apache / F/A-18 Hornet
 * ============================================================ */
G.VEHICLE_FACTIONS = {
  0: { id: 'us', label: '蓝方 · 美军', models: { tank: 'M1A2 Abrams', apc: 'LAV-25', spaa: 'LAV-AD', jeep: 'M151 MUTT', heli: 'AH-64 Apache', jet: 'F/A-18 Hornet', ifv: 'CV-90', mlrs: 'M270' } },
  1: { id: 'ru', label: '红方 · 俄军', models: { tank: 'T-90', apc: 'BTR-90', spaa: '2K22 Tunguska', jeep: 'GAZ-69', heli: 'AH-64 Apache', jet: 'F/A-18 Hornet', ifv: 'CV-90', mlrs: 'M270' } },
  2: { id: 'us', label: '黄方 · 美军', models: { tank: 'M1A2 Abrams', apc: 'LAV-25', spaa: 'LAV-AD', jeep: 'M151 MUTT', heli: 'AH-64 Apache', jet: 'F/A-18 Hornet', ifv: 'CV-90', mlrs: 'M270' } }
};
G.vehicleFactionModel = function (def, team) {
  const fac = G.VEHICLE_FACTIONS[team === 1 ? 1 : 0] || G.VEHICLE_FACTIONS[0];
  const id = def && def.id || '';
  return { faction: fac.id, label: fac.label, model: (fac.models && fac.models[id]) || (def && def.name) || id, team: team === 1 ? 1 : 0 };
};
G.vehicleDisplayName = function (def, team) {
  const id = def && def.id || '';
  if (id === 'heli' || id === 'jet') return G.vehicleFactionModel(def, team).model;
  const m = G.vehicleFactionModel(def, team).model;
  return m || (def && def.name) || id;
};
G.vehicleLabel = function (v) {
  if (!v || !v.def) return '';
  const t = (v.ownerTeam != null && v.ownerTeam >= 0) ? v.ownerTeam : (v.team >= 0 ? v.team : 0);
  return G.vehicleDisplayName(v.def, t);
};

/* 第 171 批：车轮可见旋转细节（切角轮胎花纹 + 轮辐）——
 * 轮胎本体是共轴圆柱，仅旋转看不出变化；额外挂载共享花纹网格（径向凸齿 + 两侧轮辐），随轮组 rotation.x 正反转。
 * 单位几何：轴向 X（宽 1）、径向 Y/Z（直径 1），与 _vWheel 的 tire.scale.set(r,w,r) 配套；不改变 wheels 子节点前 2 位（tire/rim）。 */
function _buildWheelDetailGeo() {
  const parts = [];
  const pushBox = (x, y, z, sx, sy, sz, rx) => {
    const g = new THREE.BoxGeometry(sx, sy, sz);
    const m = new THREE.Matrix4().makeRotationX(rx || 0); m.setPosition(x, y, z);
    g.applyMatrix4(m); parts.push(g);
  };
  // 圆周 12 条凸起胎纹（外缘略超出轮胎半径，颜色对比明显）
  for (let k = 0; k < 12; k++) {
    const a = k * Math.PI / 6;
    pushBox(0, Math.cos(a) * 0.502, Math.sin(a) * 0.502, 0.985, 0.072, 0.16, a);
  }
  // 两侧面各 4 条贯穿轮辐（8 辐条），位于胎侧外缘，旋转时肉眼可辨
  for (const sx of [-1, 1]) for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 4;
    pushBox(sx * 0.52, 0, 0, 0.036, 0.78, 0.075, a);
  }
  let total = 0; const bufs = [];
  for (const g of parts) { const ng = g.index ? g.toNonIndexed() : g; bufs.push(ng); total += ng.attributes.position.count; }
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3);
  let o = 0;
  for (const g of bufs) {
    pos.set(g.attributes.position.array, o * 3);
    nor.set(g.attributes.normal.array, o * 3);
    o += g.attributes.position.count;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.computeBoundingSphere();
  out.userData.chamferHi = true; out.__shared = true;
  return out;
}
const _WHEEL_DETAIL_GEO = _buildWheelDetailGeo();
const _WHEEL_DETAIL_MAT = _rfVehMat(0x626b72, 'pillar');

function _vWheel(grp, put, vCyl, wheels, x, y, z, r, w, tireC, hubC, hubOnly) {
  const g = new THREE.Group(); put(grp, g, x, y, z);
  if (!hubOnly) {
    const tire = vCyl(tireC || 0x181c1f, 'pillar'); tire.scale.set(r, w, r); tire.rotation.z = Math.PI / 2; g.add(tire);
    const rim = vCyl(hubC || 0x5f676d, 'pillar'); rim.scale.set(r * 0.56, w * 1.04, r * 0.56); rim.rotation.z = Math.PI / 2; g.add(rim);
    const cap = vCyl(0x2a2f33, 'pillar'); cap.scale.set(r * 0.22, w * 1.08, r * 0.22); cap.rotation.z = Math.PI / 2; g.add(cap);
    // 花纹 / 轮辐细节追加在子节点末尾（tire、rim 仍为 children[0]/[1]）；scale.x=胎宽 w < 轮胎 scale.x=r，不影响既有轮胎尺寸推断
    const det = new THREE.Mesh(_WHEEL_DETAIL_GEO, _WHEEL_DETAIL_MAT); det.scale.set(w, r, r); det.userData.noLod = true; det.userData.wheelDetail = 1; g.add(det);
  } else {
    const hub = vCyl(hubC || 0x6f777d, 'pillar'); hub.scale.set(r * 0.42, w * 1.10, r * 0.42); hub.rotation.z = Math.PI / 2; g.add(hub);
    const cap = vCyl(0x2a2f33, 'pillar'); cap.scale.set(r * 0.18, w * 1.14, r * 0.18); cap.rotation.z = Math.PI / 2; g.add(cap);
  }
  g.userData.wheelD = r; g.userData.isHub = !!hubOnly;
  if (wheels) wheels.push(g);
  return g;
}
/* 旧分支（ifv/mlrs）轮子本体是 Mesh 且已有 rotation.z=Math.PI/2：挂子网格并反向抵消 z 旋转，父级 rotation.x 仍绕轮轴转动 */
function _attachLegacyWheelDetail(wm) {
  if (!wm) return;
  const _d = new THREE.Mesh(_WHEEL_DETAIL_GEO, _WHEEL_DETAIL_MAT);
  _d.rotation.z = -Math.PI / 2; _d.userData.wheelDetail = 1; _d.userData.noLod = true; wm.add(_d);
  if (!wm.userData.wheelD) wm.userData.wheelD = wm.scale.x || 1;
}

/* 第 171 批：履带闭环路径（跑道形：前/后半圆包角 + 上下直线），单位米，s 从车头下缘沿前进滚动方向绕行 */
function _trackLoopSpec(len, yBot, yTop) {
  const yB = yBot - 0.085, yT = yTop + 0.085;                 // 履带齿中心线（贴在带体外表面）
  const Rc = Math.max(0.25, (yT - yB) / 2), mid = (yT + yB) / 2;
  const Zr = Math.max(0.5, len / 2 - Rc);                     // 直线段半长；前后最远点 = len/2
  const Rb = Math.max(0.18, (yTop - yBot) / 2);
  const Lb = 2 * Zr, arc = Math.PI * Rc, L = 2 * Lb + 2 * arc;
  return { len, yBot, yTop, yB, yT, Rc, Rb, mid, Zr, Lb, arc, L };
}
function _trackPathAt(spec, s) {
  const L = spec.L, Lb = spec.Lb, arc = spec.arc, Rc = spec.Rc, Zr = spec.Zr, mid = spec.mid;
  s = ((s % L) + L) % L;
  let y, z, a;
  if (s < Lb) {                                             // 底缘：车头 → 车尾（+Z）
    z = -Zr + s; y = spec.yB; a = 0;
  } else if (s < Lb + arc) {                                // 后包角：底 → 顶
    const th = -Math.PI / 2 + (s - Lb) / Rc;
    z = Zr + Math.cos(th) * Rc; y = mid + Math.sin(th) * Rc;
    a = -Math.atan2(Math.cos(th), -Math.sin(th));
  } else if (s < 2 * Lb + arc) {                            // 顶缘：车尾 → 车头（-Z）
    z = Zr - (s - Lb - arc); y = spec.yT; a = Math.PI;
  } else {                                                  // 前包角：顶 → 底
    const th = Math.PI / 2 + (s - 2 * Lb - arc) / Rc;
    z = -Zr + Math.cos(th) * Rc; y = mid + Math.sin(th) * Rc;
    a = -Math.atan2(Math.cos(th), -Math.sin(th));
  }
  return { y, z, a };
}
const _TRK_OBJ = new THREE.Object3D();
function _poseTrackState(tr) {
  const inst = tr.inst; if (!inst) return;
  const L = tr.L, step = L / tr.N;
  for (let j = 0; j < tr.N; j++) {
    const pt = _trackPathAt(tr, j * step + tr.phase);
    _TRK_OBJ.position.set(tr.x, pt.y, pt.z);
    _TRK_OBJ.rotation.set(pt.a, 0, 0);
    _TRK_OBJ.scale.set(tr.w, tr.h, tr.d);
    _TRK_OBJ.updateMatrix();
    inst.setMatrixAt(j, _TRK_OBJ.matrix);
  }
  inst.instanceMatrix.needsUpdate = true;
}

/* 第 171 批：车轮 / 链轮 / 履带统一按「沿车头有符号速度 × dt」驱动 —— 前进正向滚转、倒车反向滚转，停车停止 */
function _animateVehicleRoll(v, dt) {
  const p = v && v.parts; if (!p) return;
  const roll = v.vel ? (v.vel.x * (-Math.sin(v.yaw)) + v.vel.z * (-Math.cos(v.yaw))) : 0;
  const ds = roll * dt;
  if (!(Math.abs(ds) > 1e-7)) return;
  if (p.wheels) for (const wm of p.wheels) {
    const d = (wm.userData && wm.userData.wheelD) || (wm.isMesh && wm.scale && Math.abs(wm.scale.x) > 0.2 ? Math.abs(wm.scale.x) : 1.0);
    wm.rotation.x -= ds * (2 / Math.max(0.25, d));
  }
  if (p.spinners) for (const sp of p.spinners) {
    const d = (sp.userData && sp.userData.wheelD) || 0.52;
    sp.rotation.x -= ds * (2 / Math.max(0.25, d));
  }
  if (p.tracks) for (const tr of p.tracks) {
    tr.phase = (tr.phase + ds) % tr.L; if (tr.phase < 0) tr.phase += tr.L;
    _poseTrackState(tr);
  }
}
G.animateVehicleRoll = _animateVehicleRoll;

/* 第 166 批 → 第 171 批：坦克履带重做 —— 连续履带带体（上下直带 + 前后半圆包角）+ 可动 InstancedMesh 履带齿块（随有符号里程正反转） */
function _vTankTrack(c, sx, o) {
  const { grp, put, P, tracks } = c;
  const x = sx * (o.x || 1.62), w = o.w || 0.62, len = o.len || 5.02;
  const yBot = o.yBot != null ? o.yBot : 0.11, yTop = o.yTop != null ? o.yTop : 0.84;
  const track = o.track || 0x25292b, tread = o.tread || 0x3b4247;
  if (grp) grp.userData.track = { style: 'continuous-cleats', loop: true, cleats: true, width: w, animated: true };
  const spec = _trackLoopSpec(len, yBot, yTop);
  const midY = (yTop + yBot) / 2, bodyH = Math.max(0.2, yTop - yBot);
  // 内侧承重梁（遮住车底空隙；第 193 批支持内缩/减窄，让轮组落在履带环内部可见，用于 Tunguska 重新包覆履带）
  const beamW = o.beamW || w * 0.9, beamX = x - sx * (o.beamInset || 0);
  put(grp, P(beamW, bodyH * (o.beamH || 0.9), len - 0.12, track, 'pillar'), beamX, midY, 0);
  // 上下履带主带（与可动齿块路径对齐）
  put(grp, P(w, 0.15, spec.Lb, track, 'pillar'), x, yBot, 0);
  put(grp, P(w, 0.15, spec.Lb, track, 'pillar'), x, yTop, 0);
  // 前（-Z）/ 后（+Z）半圆包角带体（5 段近似光滑圆弧，与可动齿块同心）
  const Rb = spec.Rb, Zarc = spec.Zr, segA = Math.PI / 5, segLen = 2 * Rb * Math.sin(segA / 2) * 1.04;
  for (const sd of [-1, 1]) {
    for (let k = 0; k < 5; k++) {
      const th = (sd > 0 ? -Math.PI / 2 : Math.PI / 2) + (k + 0.5) * segA;
      const cz = sd * Zarc + Math.cos(th) * Rb, cy = midY + Math.sin(th) * Rb;
      const ang = -Math.atan2(Math.cos(th), -Math.sin(th));
      put(grp, P(w, 0.15, segLen, track, 'pillar'), x, cy, cz, ang, 0, 0);
    }
  }
  // 可动履带齿块：旧版静态齿块 P(w + 0.035, 0.05, 0.13, tread, 'pillar') 改为 InstancedMesh（约 40 齿，尺寸略放大），由 _animateVehicleRoll 按 signedDist 推进 phase
  const N = Math.max(24, Math.round(spec.L / 0.26));
  const mat = _rfVehMat(tread, 'pillar');
  const inst = new THREE.InstancedMesh(UNIT_BOX, mat, N);
  inst.userData.noLod = true; inst.userData.trackBelt = true;
  inst.frustumCulled = false;
  inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  grp.add(inst);
  const st = { kind: 'track', inst, N, x, w: w + 0.035, h: 0.055, d: 0.14, phase: 0, L: spec.L, Lb: spec.Lb, arc: spec.arc, Rc: spec.Rc, Rb: spec.Rb, Zr: spec.Zr, mid: spec.mid, yB: spec.yB, yT: spec.yT };
  _poseTrackState(st);
  if (tracks) tracks.push(st);
  return st;
}

function _vBuildM1A2(c) {
  const { grp, turret, muzzle, team, ac, P, vCyl, vSphere, put, lamp, cyl, antenna, wheels, glass, dark } = c;
  const body = 0x76775a, bodyL = 0x868769, dk = 0x4c4f3f, track = 0x25292b, metal = 0x3d4144;
  // 车体：低矮宽体 + 楔形首上装甲 + 炮塔尾舱
  put(grp, P(2.3, 0.55, 4.8, dk), 0, 0.72, 0);
  put(grp, P(2.9, 0.6, 4.3, body, 'roof'), 0, 1.13, 0.05);
  put(grp, P(2.74, 0.16, 1.45, bodyL, 'roof'), 0, 1.17, -2.02, -0.26, 0, 0);
  put(grp, P(2.42, 0.32, 0.28, dk), 0, 0.86, -2.38);
  put(grp, P(2.5, 0.14, 1.25, dk), 0, 1.49, 1.48);
  for (const dz of [1.22, 1.6, 1.94]) put(grp, P(1.45, 0.05, 0.25, metal), 0, 1.57, dz);
  for (const sx of [-1, 1]) {
    // 履带重做：连续履带环 + 齿块；随后是 7 路轮 + 主动轮 = 8 旋转件/侧
    _vTankTrack(c, sx, { x: 1.62, w: 0.62, len: 5.05, yBot: 0.11, yTop: 0.84, track, tread: 0x3b4247 });
    put(grp, P(0.5, 0.12, 4.65, dk, 'roof'), sx * 1.62, 1.06, 0);
    put(grp, P(0.16, 0.5, 4.1, body), sx * 1.48, 0.86, 0.02);
    put(grp, P(0.17, 0.18, 2.4, ac, 'stripe'), sx * 1.49, 1.02, -0.35);
    put(grp, P(0.24, 0.2, 0.55, body), sx * 1.45, 1.12, -2.28);
    for (let i = 0; i < 7; i++) _vWheel(grp, put, vCyl, wheels, sx * 1.94, 0.36, -1.86 + i * 0.62, 0.64, 0.24, 0x1b1f21, 0x62696c);
    _vWheel(grp, put, vCyl, wheels, sx * 1.94, 0.46, 2.33, 0.56, 0.24, 0x1b1f21, 0x62696c);
    // 尾部排气 / 尾灯 / 工具箱
    put(grp, P(0.55, 0.35, 0.25, track), sx * 1.0, 0.98, 2.3);
    lamp(grp, sx * 1.15, 1.15, 2.36, 0xff5544, 0.16, 0.1, 0.05);
  }
  put(grp, P(0.85, 0.3, 0.9, dk, 'roof'), 0, 1.36, 1.02);   // 驾驶员舱盖
  lamp(grp, -1.15, 1.34, -2.62, 0xffe8b0, 0.26, 0.16, 0.08);
  lamp(grp, 1.15, 1.34, -2.62, 0xffe8b0, 0.26, 0.16, 0.08);
  put(grp, P(2.05, 0.13, 0.45, dk), 0, 1.44, -2.28);
  antenna(0.85, 1.62, 1.25, 1.35); antenna(-0.85, 1.62, 1.25, 1.25);
  // 炮塔
  turret.position.set(0, 1.55, -0.12);
  put(turret, P(2.35, 0.5, 2.6, body, 'roof'), 0, 0.25, 0);
  for (const sx of [-1, 1]) put(turret, P(0.95, 0.46, 1.45, bodyL, 'roof'), sx * 0.72, 0.29, -0.98, 0, sx * 0.24, 0);
  put(turret, P(1.9, 0.28, 1.75, bodyL, 'roof'), 0, 0.6, 0.16);
  put(turret, P(1.8, 0.44, 0.95, body), 0, 0.34, 1.55);
  put(turret, P(1.92, 0.08, 0.82, dk), 0, 0.58, 1.98);
  for (const sx of [-1, 1]) put(turret, P(0.06, 0.32, 0.9, dk), sx * 0.92, 0.42, 1.95);
  put(turret, P(0.6, 0.06, 1.25, ac, 'stripe'), 0, 0.755, 0.65);
  // 第 182 批：炮塔只负责左右旋转，120mm 滑膛炮独立炮管组绕耳轴俯仰（+X 正转 = 抬头）
  const barrel = new THREE.Group(); barrel.position.set(0, 0.37, -1.25); turret.add(barrel); barrel.add(muzzle); c.setBarrel(barrel);
  put(barrel, P(0.62, 0.42, 0.72, dk), 0, 0, 0);
  cyl(barrel, 0.115, 3.35, metal, 0, 0, -1.67, Math.PI / 2);
  cyl(barrel, 0.155, 0.85, dk, 0, 0, -1.30, Math.PI / 2);
  for (let i = 0; i < 3; i++) cyl(barrel, 0.135, 0.12, bodyL, 0, 0, -0.60 - i * 0.35, Math.PI / 2);
  cyl(barrel, 0.135, 0.3, metal, 0, 0, -3.23, Math.PI / 2);
  put(barrel, P(0.3, 0.09, 0.42, dark), 0, 0, -3.31);
  muzzle.position.set(0, 0, -3.53);
  // 车长塔 + M2 机枪
  cyl(turret, 0.33, 0.2, bodyL, -0.55, 0.84, 0.3);
  put(turret, P(0.5, 0.08, 0.52, dk), -0.55, 0.97, 0.3);
  put(turret, P(0.13, 0.13, 0.72, dark), -0.55, 1.12, 0.0);
  put(turret, P(0.055, 0.055, 0.95, metal), -0.55, 1.14, -0.78);
  put(turret, P(0.22, 0.26, 0.3, dk), -0.36, 1.02, -0.02);
  cyl(turret, 0.07, 0.36, dark, -0.55, 1.02, 0.22);
  // 装填手舱盖 / CITV / 横风传感器
  put(turret, P(0.52, 0.1, 0.52, bodyL), 0.55, 0.78, 0.28);
  put(turret, P(0.28, 0.24, 0.32, metal), -0.78, 0.86, -0.5);
  put(turret, P(0.18, 0.16, 0.08, glass), -0.78, 0.88, -0.68);
  put(turret, P(0.12, 0.3, 0.12, dk), 0.8, 0.86, 0.75);
  // 6 联烟雾发射器
  for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) put(turret, P(0.12, 0.12, 0.3, dk), sx * (1.04 + k * 0.015), 0.48 + (k % 2) * 0.1, -0.38 - k * 0.14, -0.3, sx * 0.3, 0);
  antenna(0.6, 0.75, 1.75, 1.15);
}

function _vBuildT90(c) {
  const { grp, turret, muzzle, team, ac, P, vCyl, vSphere, put, lamp, cyl, antenna, wheels, glass, dark } = c;
  const body = 0x4e5a44, bodyL = 0x5d6a50, dk = 0x333d30, era = 0x5a644c, track = 0x23272a, metal = 0x3c4144;
  // 车体：紧凑低矮 + 大倾角首上 + 爆炸反应装甲 + 车尾外挂油桶
  put(grp, P(2.25, 0.55, 4.65, dk), 0, 0.68, 0);
  put(grp, P(2.82, 0.56, 4.02, body, 'roof'), 0, 1.07, 0.1);
  put(grp, P(2.68, 0.17, 1.45, bodyL, 'roof'), 0, 1.08, -1.94, -0.46, 0, 0);
  put(grp, P(2.34, 0.3, 0.26, dk), 0, 0.8, -2.3);
  // 首上接触-5 反应装甲块
  for (let i = 0; i < 4; i++) for (let r = 0; r < 2; r++) put(grp, P(0.5, 0.09, 0.34, era), (i - 1.5) * 0.6, 1.29 - r * 0.17, -1.68 - r * 0.33, -0.44, 0, 0);
  put(grp, P(2.5, 0.14, 1.12, dk), 0, 1.4, 1.55);
  for (let i = 0; i < 2; i++) put(grp, P(1.8, 0.05, 0.3, metal), 0, 1.49, 1.35 + i * 0.45);
  for (const sx of [-1, 1]) {
    // 履带重做：连续履带环 + 齿块；随后是 6 路轮 + 主动轮 + 诱导轮 = 8 旋转件/侧
    _vTankTrack(c, sx, { x: 1.6, w: 0.6, len: 4.98, yBot: 0.11, yTop: 0.82, track, tread: 0x3a4146 });
    put(grp, P(0.5, 0.12, 4.55, dk, 'roof'), sx * 1.6, 1.03, 0);
    put(grp, P(0.15, 0.48, 3.9, body), sx * 1.47, 0.83, 0.02);
    for (let k = 0; k < 6; k++) put(grp, P(0.17, 0.42, 0.52, era), sx * 1.49, 0.93, -1.65 + k * 0.66);
    put(grp, P(0.17, 0.15, 2.2, ac, 'stripe'), sx * 1.5, 1.1, -0.1);
    for (let i = 0; i < 6; i++) _vWheel(grp, put, vCyl, wheels, sx * 1.92, 0.35, -1.72 + i * 0.69, 0.66, 0.23, 0x1a1e20, 0x5d6468);
    _vWheel(grp, put, vCyl, wheels, sx * 1.92, 0.46, 2.25, 0.56, 0.23, 0x1a1e20, 0x5d6468);
    _vWheel(grp, put, vCyl, wheels, sx * 1.92, 0.46, -2.25, 0.56, 0.23, 0x1a1e20, 0x5d6468);
    // 外挂油桶（水平圆柱）
    cyl(grp, 0.3, 1.55, body, sx * 0.86, 1.34, 2.42, Math.PI / 2);
    cyl(grp, 0.32, 0.08, dk, sx * 0.86, 1.34, 1.65, Math.PI / 2);
    cyl(grp, 0.32, 0.08, dk, sx * 0.86, 1.34, 3.19, Math.PI / 2);
    // 尾灯 / 挡泥板
    lamp(grp, sx * 1.15, 1.14, 2.2, 0xff5544, 0.15, 0.1, 0.05);
    put(grp, P(0.25, 0.22, 0.55, body), sx * 1.42, 1.08, -2.2);
  }
  put(grp, P(0.8, 0.32, 0.9, dk, 'roof'), 0, 1.3, 1.05);
  lamp(grp, -1.1, 1.24, -2.46, 0xffe8b0, 0.26, 0.16, 0.08);
  lamp(grp, 1.1, 1.24, -2.46, 0xffe8b0, 0.26, 0.16, 0.08);
  put(grp, P(1.85, 0.12, 0.42, dk), 0, 1.66, 1.25);
  antenna(0.8, 1.46, 1.3, 1.25);
  // 炮塔：紧凑半球形焊接炮塔 + 楔形附加装甲 + 窗帘-1 干扰箱 + 125mm 炮
  turret.position.set(0, 1.46, -0.12);
  put(turret, P(2.12, 0.5, 2.18, body, 'roof'), 0, 0.24, 0.02);
  for (const sx of [-1, 1]) put(turret, P(0.86, 0.44, 1.18, era, 'roof'), sx * 0.62, 0.3, -0.96, 0, sx * 0.26, 0);
  put(turret, P(1.68, 0.26, 1.52, bodyL, 'roof'), 0, 0.58, 0.12);
  put(turret, P(1.68, 0.44, 0.76, body), 0, 0.33, 1.32);
  put(turret, P(1.74, 0.09, 0.68, dk), 0, 0.58, 1.72);
  put(turret, P(0.54, 0.055, 1.12, ac, 'stripe'), 0, 0.725, 0.55);
  // 第 182 批：125mm 2A46 滑膛炮独立俯仰，炮塔仅左右旋转
  const barrel = new THREE.Group(); barrel.position.set(0, 0.35, -1.14); turret.add(barrel); barrel.add(muzzle); c.setBarrel(barrel);
  put(barrel, P(0.56, 0.4, 0.62, dk), 0, 0, 0);
  cyl(barrel, 0.105, 3.45, metal, 0, 0, -1.74, Math.PI / 2);
  cyl(barrel, 0.145, 1.45, bodyL, 0, 0, -1.28, Math.PI / 2);
  for (let i = 0; i < 3; i++) cyl(barrel, 0.132, 0.1, dk, 0, 0, -0.78 - i * 0.42, Math.PI / 2);
  put(barrel, P(0.27, 0.23, 0.46, metal), 0, 0, -3.41);
  put(barrel, P(0.29, 0.1, 0.12, dark), 0, 0, -3.48);
  muzzle.position.set(0, 0, -3.68);
  // 窗帘-1 光电干扰箱（红方特色，两个带橙红镜片）
  for (const sx of [-1, 1]) {
    put(turret, P(0.32, 0.26, 0.36, dk), sx * 0.76, 0.52, -1.22);
    lamp(turret, sx * 0.76, 0.52, -1.41, 0xff6a3a, 0.18, 0.15, 0.03);
    put(turret, P(0.36, 0.08, 0.4, metal), sx * 0.76, 0.66, -1.22);
  }
  // 车长塔 + NSVT 重机枪 / 装填手机枪 / 观瞄
  cyl(turret, 0.3, 0.2, bodyL, -0.46, 0.8, 0.26);
  put(turret, P(0.46, 0.08, 0.48, dk), -0.46, 0.93, 0.26);
  put(turret, P(0.12, 0.12, 0.62, dark), -0.46, 1.06, 0.02);
  put(turret, P(0.05, 0.05, 0.85, metal), -0.46, 1.07, -0.7);
  put(turret, P(0.36, 0.085, 0.36, bodyL), 0.48, 0.73, 0.3);
  put(turret, P(0.24, 0.2, 0.26, metal), -0.62, 0.76, -0.42);
  put(turret, P(0.15, 0.12, 0.06, glass), -0.62, 0.78, -0.57);
  // 炮塔烟雾弹
  for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) put(turret, P(0.12, 0.12, 0.28, dk), sx * (0.95 + k * 0.015), 0.46 + (k % 2) * 0.09, -0.32 - k * 0.13, -0.3, sx * 0.3, 0);
  antenna(0.5, 0.72, 1.5, 1.1);
}

function _vBuildLav25(c) {
  const { grp, turret, muzzle, team, ac, P, vCyl, vSphere, put, lamp, cyl, antenna, wheels, glass, dark } = c;
  const body = 0x66735e, bodyL = 0x78856e, dk = 0x414b3d, metal = 0x424b4f, tire = 0x1b1f21;
  // 8×8 船形车体
  put(grp, P(1.95, 0.55, 4.85, dk), 0, 0.82, 0);
  put(grp, P(2.32, 0.7, 4.25, body, 'roof'), 0, 1.32, 0.1);
  put(grp, P(2.28, 0.2, 1.3, bodyL, 'roof'), 0, 1.02, -2.3, -0.52, 0, 0);
  put(grp, P(1.95, 0.34, 0.7, dk), 0, 0.9, -2.35);
  put(grp, P(2.05, 0.07, 0.62, dk), 0, 1.4, -2.86, -0.28, 0, 0);
  put(grp, P(2.15, 0.1, 0.42, ac, 'stripe'), 0, 1.28, -2.7, -0.3, 0, 0);
  put(grp, P(1.65, 0.72, 0.1, bodyL), 0, 1.18, 2.24);
  for (const sx of [-1, 1]) {
    put(grp, P(0.16, 0.52, 4.02, bodyL), sx * 1.27, 1.06, 0.05);
    put(grp, P(0.2, 0.46, 0.78, dk), sx * 1.33, 1.25, -1.78);
    put(grp, P(0.2, 0.46, 0.78, dk), sx * 1.33, 1.25, 1.76);
    put(grp, P(0.18, 0.14, 2.3, ac, 'stripe'), sx * 1.26, 1.22, -0.15);
    put(grp, P(0.34, 0.1, 1.06, body), sx * 1.3, 1.08, -1.78);
    put(grp, P(0.34, 0.1, 1.06, body), sx * 1.3, 1.08, 1.76);
    // 第 166 批：APC 轮胎放大（直径 0.5→1.0m，胎宽 0.34→0.42）
    for (let z of [-1.78, -0.6, 0.58, 1.76]) _vWheel(grp, put, vCyl, wheels, sx * 1.33, 0.52, z, 1.0, 0.42, tire, 0x5d6568);
    lamp(grp, sx * 1.02, 1.4, -2.68, 0xffe8b0, 0.24, 0.14, 0.08);
  }
  // 车顶舱盖 / 观瞄 / 天线 / 排气管
  put(grp, P(0.76, 0.09, 0.8, bodyL), -0.46, 1.7, 1.0);
  put(grp, P(0.76, 0.09, 0.8, bodyL), 0.46, 1.7, 1.0);
  put(grp, P(0.4, 0.18, 0.3, metal), 0.88, 1.68, 0.35);
  put(grp, P(0.28, 0.16, 0.06, glass), 0.88, 1.7, 0.19);
  put(grp, P(0.55, 0.25, 0.4, dk), 0.86, 1.42, 1.95);
  antenna(0.82, 1.72, 1.45, 1.3); antenna(-0.82, 1.72, 1.45, 1.2);
  // 25mm 炮塔
  turret.position.set(0, 1.82, -0.32);
  put(turret, P(1.45, 0.5, 1.55, body, 'roof'), 0, 0.26, 0);
  put(turret, P(1.05, 0.25, 1.0, bodyL, 'roof'), 0, 0.59, 0.12);
  put(turret, P(0.95, 0.055, 0.55, ac, 'stripe'), 0, 0.725, 0.32);
  // 第 182 批：25mm 炮管独立俯仰（炮塔仅左右旋转）
  const barrel = new THREE.Group(); barrel.position.set(0, 0.35, -0.85); turret.add(barrel); barrel.add(muzzle); c.setBarrel(barrel);
  put(barrel, P(0.4, 0.32, 0.5, dk), 0, 0, 0);
  cyl(barrel, 0.065, 2.45, metal, 0, 0, -1.20, Math.PI / 2);
  put(barrel, P(0.16, 0.16, 0.36, dk), 0, 0, -2.37);
  cyl(barrel, 0.095, 0.55, dk, 0, 0, -0.70, Math.PI / 2);
  put(barrel, P(0.085, 0.085, 0.75, dark), 0.28, 0.10, -0.57);
  muzzle.position.set(0, 0, -2.57);
  put(turret, P(0.26, 0.22, 0.28, metal), -0.36, 0.78, -0.42);
  put(turret, P(0.18, 0.15, 0.06, glass), -0.36, 0.8, -0.58);
  for (const sx of [-1, 1]) {
    put(turret, P(0.42, 0.08, 0.42, dk), sx * 0.62, 0.62, 0.4);
    for (let k = 0; k < 3; k++) put(turret, P(0.12, 0.12, 0.28, dk), sx * (0.98 + k * 0.01), 0.45 + (k % 2) * 0.08, -0.3 - k * 0.12, -0.3, sx * 0.35, 0);
  }
  put(turret, P(0.16, 0.34, 0.16, dk), 0.5, 0.82, 0.55);
}

function _vBuildBtr90(c) {
  const { grp, turret, muzzle, team, ac, P, vCyl, vSphere, put, lamp, cyl, antenna, wheels, glass, dark } = c;
  const body = 0x46543f, bodyL = 0x56654e, dk = 0x313b2e, era = 0x526048, metal = 0x3d4448, tire = 0x1a1e20;
  // 8×8 尖锐船首 + 侧反应装甲
  put(grp, P(1.95, 0.58, 4.8, dk), 0, 0.84, 0);
  put(grp, P(2.3, 0.66, 3.85, body, 'roof'), 0, 1.34, 0.2);
  put(grp, P(2.26, 0.22, 1.5, bodyL, 'roof'), 0, 1.06, -2.12, -0.5, 0, 0);
  put(grp, P(1.95, 0.2, 1.05, bodyL, 'roof'), 0, 1.32, -2.45, -0.58, 0, 0);
  put(grp, P(1.85, 0.34, 0.75, dk), 0, 0.86, -2.28);
  put(grp, P(2.15, 0.55, 0.68, body), 0, 1.28, 2.2);
  put(grp, P(1.4, 0.06, 0.32, dk), 0, 1.32, 2.55);
  for (const sx of [-1, 1]) {
    for (let k = 0; k < 5; k++) put(grp, P(0.15, 0.42, 0.62, era), sx * 1.29, 1.08, -1.55 + k * 0.75);
    put(grp, P(0.18, 0.12, 2.5, ac, 'stripe'), sx * 1.28, 1.26, -0.7);
    put(grp, P(0.16, 0.4, 0.8, dk), sx * 1.34, 1.32, 0.75);
    put(grp, P(0.34, 0.1, 1.04, body), sx * 1.3, 1.08, -1.78);
    put(grp, P(0.34, 0.1, 1.04, body), sx * 1.3, 1.08, 1.76);
    for (let z of [-1.78, -0.6, 0.58, 1.76]) _vWheel(grp, put, vCyl, wheels, sx * 1.34, 0.53, z, 1.04, 0.44, tire, 0x5a6266);
    lamp(grp, sx * 1.0, 1.38, -2.78, 0xffe8b0, 0.22, 0.13, 0.08);
    // 车首波纹防浪板
    put(grp, P(0.85, 0.07, 0.06, metal), sx * 0.55, 1.62, -2.48, -0.5, 0, 0);
  }
  for (const dz of [0.5, 1.1]) put(grp, P(0.68, 0.09, 0.72, bodyL), 0, 1.69, dz);
  put(grp, P(0.34, 0.16, 0.26, glass), -0.9, 1.62, -2.25, -0.35, 0, 0);
  antenna(0.85, 1.7, 1.55, 1.25);
  // 30mm 炮塔 + 侧置反坦克导弹箱
  turret.position.set(0, 1.82, -0.15);
  put(turret, P(1.55, 0.52, 1.76, body, 'roof'), 0, 0.27, 0);
  put(turret, P(1.15, 0.26, 1.15, bodyL, 'roof'), 0, 0.63, 0.12);
  put(turret, P(0.95, 0.06, 0.62, ac, 'stripe'), 0, 0.785, 0.35);
  // 第 182 批：30mm 炮管独立俯仰（炮塔仅左右旋转）
  const barrel = new THREE.Group(); barrel.position.set(0, 0.37, -0.9); turret.add(barrel); barrel.add(muzzle); c.setBarrel(barrel);
  put(barrel, P(0.38, 0.32, 0.5, dk), 0, 0, 0);
  cyl(barrel, 0.072, 2.75, metal, 0, 0, -1.32, Math.PI / 2);
  cyl(barrel, 0.11, 0.62, dk, 0, 0, -0.65, Math.PI / 2);
  put(barrel, P(0.18, 0.18, 0.42, dk), 0, 0, -2.58);
  put(barrel, P(0.3, 0.09, 0.55, ac, 'stripe'), 0, 0.09, -0.80);
  muzzle.position.set(0, 0, -2.82);
  // 右舷双联反坦克导弹发射箱
  put(turret, P(0.38, 0.32, 1.2, metal), 0.82, 0.46, -0.42);
  for (let k = 0; k < 2; k++) { cyl(turret, 0.085, 0.12, dark, 0.73 + k * 0.18, 0.46, -1.04, Math.PI / 2); put(turret, P(0.13, 0.13, 0.2, dk), 0.73 + k * 0.18, 0.46, -1.15); }
  put(turret, P(0.26, 0.22, 0.28, metal), -0.36, 0.8, -0.45);
  put(turret, P(0.18, 0.15, 0.06, glass), -0.36, 0.82, -0.61);
  for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) put(turret, P(0.12, 0.12, 0.28, dk), sx * (0.99 + k * 0.012), 0.46 + (k % 2) * 0.085, -0.28 - k * 0.12, -0.3, sx * 0.35, 0);
  put(turret, P(0.28, 0.06, 0.28, dk), 0.38, 0.8, 0.35);
  put(turret, P(0.16, 0.3, 0.16, dk), -0.48, 0.82, 0.55);
}

function _vBuildLavAD(c) {
  const { grp, turret, muzzle, team, ac, P, vCyl, vSphere, put, lamp, cyl, antenna, wheels, glass, dark } = c;
  const body = 0x6d7962, bodyL = 0x7d8a70, dk = 0x444f3f, metal = 0x41494d, dark2 = 0x282d30, tire = 0x1b1f21;
  // 8×8 底盘（LAV-AD）
  put(grp, P(1.95, 0.55, 4.85, dk), 0, 0.82, 0);
  put(grp, P(2.32, 0.68, 4.2, body, 'roof'), 0, 1.32, 0.1);
  put(grp, P(2.26, 0.2, 1.3, bodyL, 'roof'), 0, 1.04, -2.26, -0.48, 0, 0);
  put(grp, P(1.95, 0.32, 0.7, dk), 0, 0.9, -2.32);
  put(grp, P(2.1, 0.08, 0.48, ac, 'stripe'), 0, 1.3, -2.72, -0.32, 0, 0);
  put(grp, P(1.6, 0.68, 0.1, bodyL), 0, 1.16, 2.22);
  const wpos = [-1.78, -0.6, 0.58, 1.76];
  for (const sx of [-1, 1]) {
    put(grp, P(0.16, 0.5, 4.0, bodyL), sx * 1.27, 1.06, 0.05);
    put(grp, P(0.18, 0.14, 2.2, ac, 'stripe'), sx * 1.26, 1.22, -0.15);
    for (let k = 0; k < 4; k++) {
      _vWheel(grp, put, vCyl, wheels, sx * 1.31, 0.56, wpos[k], 0.5, 0.34, tire, 0x5d6568);
      if (k === 0) _vWheel(grp, put, vCyl, wheels, sx * 1.31, 0.56, wpos[k], 0.5, 0.34, tire, 0x5d6568, true);   // 补齐轮毂旋转件至 10
      put(grp, P(0.34, 0.1, 1.04, body), sx * 1.3, 1.08, wpos[k]);
    }
    lamp(grp, sx * 1.02, 1.38, -2.62, 0xffe8b0, 0.22, 0.13, 0.08);
    // 四联毒刺发射箱（左右各一）
    put(grp, P(0.48, 0.52, 1.25, dk), sx * 1.02, 1.62, 0.35);
    for (const py of [-0.1, 0.1]) for (const px of [-0.1, 0.1]) {
      put(grp, P(0.15, 0.15, 1.1, dark2), sx * 1.02 + px, 1.62 + py, 0.32);
      lamp(grp, sx * 1.02 + px, 1.62 + py, -0.265, 0x9fd8ff, 0.1, 0.1, 0.02);
    }
    put(grp, P(0.12, 0.34, 0.24, dk), sx * 0.82, 1.38, 0.35);
  }
  put(grp, P(0.76, 0.09, 0.78, bodyL), -0.44, 1.68, 1.0);
  put(grp, P(0.76, 0.09, 0.78, bodyL), 0.44, 1.68, 1.0);
  antenna(0.86, 1.7, 1.5, 1.25);
  // 炮塔：25mm 加特林机炮 + 两侧四联毒刺（炮塔版）+ 搜索雷达
  turret.position.set(0, 1.82, -0.28);
  put(turret, P(1.62, 0.48, 1.72, body, 'roof'), 0, 0.25, 0);
  put(turret, P(1.15, 0.28, 1.1, bodyL, 'roof'), 0, 0.59, 0.12);
  put(turret, P(0.95, 0.06, 0.58, ac, 'stripe'), 0, 0.745, 0.32);
  // 第 182 批：25mm 六管加特林炮管独立俯仰（炮塔仅左右旋转）
  const barrel = new THREE.Group(); barrel.position.set(0, 0.5, -0.74); turret.add(barrel); barrel.add(muzzle); c.setBarrel(barrel);
  put(barrel, P(0.66, 0.42, 0.62, dk), 0, 0, 0);
  cyl(barrel, 0.24, 0.72, dark2, 0, 0, -0.43, Math.PI / 2);
  for (let k = 0; k < 6; k++) {
    const a = k * Math.PI / 3;
    cyl(barrel, 0.038, 2.25, metal, Math.cos(a) * 0.105, Math.sin(a) * 0.105, -1.42, Math.PI / 2);
  }
  cyl(barrel, 0.155, 0.16, dk, 0, 0, -2.46, Math.PI / 2);
  muzzle.position.set(0, 0, -2.64);
  // 左右各一具四联毒刺发射箱（炮塔两侧，短箱外挂）
  for (const sx of [-1, 1]) {
    put(turret, P(0.42, 0.46, 1.05, dk), sx * 1.02, 0.52, -0.05);
    for (let k = 0; k < 4; k++) {
      const ox = (k % 2 ? 0.095 : -0.095), oy = (k < 2 ? 0.105 : -0.105);
      put(turret, P(0.14, 0.14, 0.9, dark2), sx * 1.02 + ox, 0.52 + oy, -0.03);
      lamp(turret, sx * 1.02 + ox, 0.52 + oy, -0.53, 0x9fd8d8, 0.09, 0.09, 0.02);
    }
    put(turret, P(0.14, 0.36, 0.22, dk), sx * 0.8, 0.32, -0.05);
  }
  put(turret, P(0.28, 0.24, 0.3, metal), -0.38, 0.86, -0.42);
  put(turret, P(0.2, 0.16, 0.06, glass), -0.38, 0.88, -0.59);
  // 搜索雷达（引用 rotor 慢速旋转）
  c.setRotor(new THREE.Group());
  const radar = c.getRotor(); radar.position.set(0, 2.95, 0.45); grp.add(radar);
  put(radar, P(0.18, 0.34, 0.18, dk), 0, 0.17, 0);
  put(radar, P(1.72, 0.45, 0.11, metal, 'roof'), 0, 0.48, 0);
  put(radar, P(1.6, 0.08, 0.14, ac, 'stripe'), 0, 0.75, 0);
  put(radar, P(0.5, 0.3, 0.2, dk), 0, 0.48, 0.14);
}

function _vBuildTunguska(c) {
  const { grp, turret, muzzle, team, ac, P, vCyl, vSphere, put, lamp, cyl, antenna, wheels, glass, dark } = c;
  const body = 0x4b5943, bodyL = 0x5a6950, dk = 0x333d30, metal = 0x3d4448, dark2 = 0x262b2e, track = 0x24282a;
  // 履带底盘：5 路轮/侧 = 10 旋转件
  put(grp, P(2.3, 0.58, 4.8, dk), 0, 0.74, 0);
  put(grp, P(2.8, 0.66, 4.45, body, 'roof'), 0, 1.3, 0.05);
  put(grp, P(2.72, 0.17, 1.35, bodyL, 'roof'), 0, 1.24, -1.96, -0.3, 0, 0);
  put(grp, P(2.5, 0.14, 1.1, dk), 0, 1.62, 1.55);
  for (let i = 0; i < 3; i++) put(grp, P(1.8, 0.05, 0.24, metal), 0, 1.71, 1.3 + i * 0.3);
  for (const sx of [-1, 1]) {
    // 第 169 批：履带防空车 2K22 Tunguska 履带重做 —— 连续履带环 + 上下/斜段齿块（与主战坦克同款 _vTankTrack，加宽履带 0.46m + 齿纹 0x3a4146），
    // 5 路轮/侧外露放大（r0.39→0.46）落地，前后主动轮/诱导轮改带 8 齿的链轮视觉件，轮组仍 10 旋转件
    // 第 193 批：履带重新包覆轮组 —— 承重梁内缩减窄，5 路轮/主动轮收进履带环内部（履带外侧带体在轮面之外），
    // 车体两侧补上外置履带护板（挡泥侧裙）+ 前后挡泥板 + 车首备用履带板，远中近距离都能明确读成履带防空车
    _vTankTrack(c, sx, { x: 1.58, w: 0.46, len: 4.95, yBot: 0.11, yTop: 0.87, track, tread: 0x3a4146, beamW: 0.22, beamInset: 0.15 });
    grp.userData.track.spockets = 2; grp.userData.track.sprocketTeeth = 8; grp.userData.track.roadWheels = 5; grp.userData.track.reworked = 193;
    put(grp, P(0.54, 0.12, 4.7, dk, 'roof'), sx * 1.6, 1.07, 0);
    put(grp, P(0.09, 0.23, 4.35, bodyL, 'roof'), sx * 1.905, 1.10, 0.02);
    put(grp, P(0.035, 0.075, 2.2, ac, 'stripe'), sx * 1.968, 1.105, -0.3);
    put(grp, P(0.50, 0.24, 0.075, dark2), sx * 1.58, 0.90, 2.50);
    put(grp, P(0.50, 0.24, 0.075, dark2), sx * 1.58, 0.90, -2.50);
    for (let i = 0; i < 5; i++) _vWheel(grp, put, vCyl, wheels, sx * 1.58, 0.36, -1.7 + i * 0.85, 0.46, 0.25, 0x1b1f21, 0x5f666a);
    // 前主动轮 / 后诱导轮：带 8 齿的链轮（第 171 批：独立旋转组装入 c.spinners，随履带同向正反转；不增减 built.wheels 数量）
    for (const sz of [-2.08, 2.08]) {
      const sp = new THREE.Group(); put(grp, sp, sx * 1.58, 0.49, sz);
      cyl(sp, 0.52, 0.28, 0x2d3236, 0, 0, 0, 0, 0, Math.PI / 2);
      cyl(sp, 0.24, 0.32, 0x4b5256, 0, 0, 0, 0, 0, Math.PI / 2);
      for (let k = 0; k < 8; k++) {
        const a = k * Math.PI / 4;
        put(sp, P(0.24, 0.11, 0.18, metal), 0, Math.cos(a) * 0.32, Math.sin(a) * 0.32, a, 0, 0);
      }
      sp.userData.wheelD = 0.52; sp.userData.sprocket = 1;
      if (c.spinners) c.spinners.push(sp);
    }
    lamp(grp, sx * 1.08, 1.36, -2.58, 0xffe8b0, 0.22, 0.13, 0.08);
    put(grp, P(0.25, 0.2, 0.5, body), sx * 1.42, 1.35, -2.2);
  }
  put(grp, P(0.76, 0.09, 0.8, bodyL), 0, 1.68, 0.95);
  // 第 193 批：车首备用履带板（4 块，加强履带车识别）
  for (const bx of [-0.5, 0.5]) { put(grp, P(0.42, 0.055, 0.34, 0x3a4146, 'pillar'), bx, 1.665, -1.92); put(grp, P(0.42, 0.055, 0.34, 0x3a4146, 'pillar'), bx, 1.665, -1.50); }
  antenna(0.86, 1.62, 1.4, 1.3);
  // 炮塔：双联 30mm 高炮 + 两侧各 4 联防空导弹 + 搜索雷达/跟踪雷达
  turret.position.set(0, 1.68, -0.2);
  put(turret, P(2.12, 0.6, 2.28, body, 'roof'), 0, 0.3, 0);
  put(turret, P(1.8, 0.34, 1.8, bodyL, 'roof'), 0, 0.74, 0.14);
  put(turret, P(1.35, 0.06, 0.9, ac, 'stripe'), 0, 0.925, 0.5);
  // 第 182 批：双联 2A38 30mm 机炮独立俯仰（炮塔仅左右旋转）
  const barrel = new THREE.Group(); barrel.position.set(0, 0.5, -0.95); turret.add(barrel); barrel.add(muzzle); c.setBarrel(barrel);
  for (const sx of [-1, 1]) {
    put(barrel, P(0.38, 0.34, 0.66, dk), sx * 0.2, 0, 0);
    cyl(barrel, 0.06, 3.05, metal, sx * 0.2, 0, -1.67, Math.PI / 2);
    cyl(barrel, 0.105, 0.8, dk, sx * 0.2, 0, -0.90, Math.PI / 2);
    put(barrel, P(0.17, 0.17, 0.34, dk), sx * 0.2, 0, -3.21);
  }
  muzzle.position.set(0, 0, -3.47);
  // 两侧各一具 4 联防空导弹箱
  for (const sx of [-1, 1]) {
    put(turret, P(0.56, 0.58, 1.65, dk), sx * 1.17, 0.55, 0.05);
    put(turret, P(0.62, 0.14, 1.55, ac, 'stripe'), sx * 1.17, 0.88, 0.05);
    for (let r = 0; r < 2; r++) for (let k = 0; k < 2; k++) {
      const ox = sx * 1.17 + (k - 0.5) * 0.26, oy = 0.43 + r * 0.26;
      cyl(turret, 0.085, 1.45, dark2, ox, oy, -0.42, Math.PI / 2);
      put(turret, P(0.13, 0.13, 0.16, dark), ox, oy, -1.15);
      lamp(turret, ox, oy, -1.24, 0xff6a3a, 0.09, 0.09, 0.02);
    }
    put(turret, P(0.16, 0.3, 0.36, dk), sx * 0.86, 0.4, 0.1);
  }
  // 跟踪制导雷达（炮塔前上方）
  put(turret, P(0.34, 0.35, 0.3, metal), 0.38, 1.04, -0.9);
  put(turret, P(0.62, 0.45, 0.12, metal), 0.38, 1.34, -0.98, -0.2, 0, 0);
  put(turret, P(0.1, 0.1, 0.05, glass), 0.38, 1.36, -1.06);
  // 搜索雷达（rotor 组，慢速旋转）
  c.setRotor(new THREE.Group());
  const radar = c.getRotor(); radar.position.set(0, 2.86, 0.72); grp.add(radar);
  put(radar, P(0.26, 0.56, 0.26, dk), 0, 0.28, 0);
  put(radar, P(2.15, 0.12, 0.78, metal, 'roof'), 0, 0.62, 0);
  put(radar, P(2.05, 0.07, 0.18, ac, 'stripe'), 0, 0.62, -0.3);
  put(radar, P(0.7, 0.18, 0.22, dk), 0, 0.42, 0.15);
}

function _vBuildM151(c) {
  const { grp, turret, muzzle, team, ac, P, vCyl, vSphere, put, lamp, cyl, antenna, wheels, glass, dark } = c;
  const body = 0x6b7150, bodyL = 0x7b815d, dk = 0x444a37, metal = 0x3f4447, dark2 = 0x252a2c, tire = 0x1a1e20;
  // 底盘 / 引擎盖 / 平直格栅 / 圆灯
  put(grp, P(1.34, 0.22, 3.2, dark2), 0, 0.55, 0);
  put(grp, P(1.45, 0.42, 1.25, body, 'roof'), 0, 0.94, -1.05);
  put(grp, P(1.12, 0.06, 0.95, bodyL), 0, 1.17, -1.05);
  for (const sx of [-1, 1]) put(grp, P(0.06, 0.18, 1.15, bodyL), sx * 0.47, 1.08, -1.05);
  put(grp, P(1.1, 0.3, 0.08, dark2), 0, 0.92, -1.69);
  for (let i = 0; i < 5; i++) put(grp, P(0.07, 0.26, 0.03, metal), (i - 2) * 0.18, 0.92, -1.74);
  put(grp, P(1.55, 0.13, 0.14, metal), 0, 0.62, -1.78);
  for (const sx of [-1, 1]) {
    put(grp, P(0.24, 0.1, 1.28, body), sx * 0.7, 0.82, -1.05);
    // 第 179 批：吉普轮胎直径再放大（胎宽保持 0.36m 不变）—— M151 直径 0.62→0.72m，轮心落地 y=0.375，轮组仍 8 旋转件
    _vWheel(grp, put, vCyl, wheels, sx * 0.87, 0.375, -1.15, 0.72, 0.36, tire, 0x666d70);
    _vWheel(grp, put, vCyl, wheels, sx * 0.87, 0.375, -1.15, 0.72, 0.36, tire, 0x70777a, true);
    _vWheel(grp, put, vCyl, wheels, sx * 0.87, 0.375, 1.15, 0.72, 0.36, tire, 0x666d70);
    _vWheel(grp, put, vCyl, wheels, sx * 0.87, 0.375, 1.15, 0.72, 0.36, tire, 0x70777a, true);
    cyl(grp, 0.13, 0.07, 0xfff2c4, sx * 0.56, 0.95, -1.63, Math.PI / 2);
    cyl(grp, 0.08, 0.08, 0x2a3034, sx * 0.56, 0.95, -1.60, Math.PI / 2);
    put(grp, P(0.18, 0.06, 0.5, ac, 'stripe'), sx * 0.73, 0.93, -1.05);
    lamp(grp, sx * 0.62, 0.82, 1.62, 0xff5544, 0.13, 0.08, 0.04);
  }
  // 敞篷座舱 / 座椅 / 方向盘
  put(grp, P(1.45, 0.42, 1.45, body, 'roof'), 0, 0.8, -0.02);
  put(grp, P(1.32, 0.12, 0.5, dark2), 0, 1.04, 0.4);
  for (const sx of [-1, 1]) {
    put(grp, P(0.46, 0.14, 0.44, dk), sx * 0.34, 1.02, 0.12);
    put(grp, P(0.46, 0.42, 0.14, dk), sx * 0.34, 1.25, 0.32, -0.15, 0, 0);
  }
  cyl(grp, 0.18, 0.05, dark2, -0.34, 1.22, -0.32, 0.45);
  // 可折叠前风挡框架 + 玻璃
  for (const sx of [-1, 1]) put(grp, P(0.06, 0.52, 0.06, dark2), sx * 0.64, 1.38, -0.36, -0.15, 0, 0);
  put(grp, P(1.32, 0.06, 0.06, dark2), 0, 1.65, -0.40, -0.15, 0, 0);
  put(grp, P(1.18, 0.42, 0.04, glass), 0, 1.4, -0.39, -0.15, 0, 0);
  // 后货斗 / 侧栏 / 帆布卷 / 备胎
  put(grp, P(1.45, 0.35, 1.15, body, 'roof'), 0, 0.8, 1.18);
  for (const sx of [-1, 1]) put(grp, P(0.07, 0.25, 1.15, bodyL), sx * 0.71, 1.05, 1.18);
  put(grp, P(1.35, 0.12, 0.42, 0x6f6c4c), 0, 1.22, 1.5);
  put(grp, P(0.28, 0.35, 0.42, dk), 0.45, 1.08, 1.0);
  put(grp, P(0.18, 0.36, 0.12, 0x3e4a35), -0.44, 1.12, 1.62);
  cyl(grp, 0.46, 0.26, tire, -0.5, 1.15, 1.82, Math.PI / 2);
  cyl(grp, 0.24, 0.28, 0x6b7274, -0.5, 1.15, 1.82, Math.PI / 2);
  antenna(0.64, 1.2, 1.0, 1.35);
  // 环形枪架 + M2 12.7mm 重机枪
  turret.position.set(0, 1.65, 0.42);
  cyl(turret, 0.07, 0.82, dark2, 0, 0.38, 0);
  put(turret, P(0.78, 0.5, 0.06, bodyL), 0, 0.82, -0.18);
  put(turret, P(0.17, 0.17, 0.98, dark2), 0, 0.88, -0.38);
  put(turret, P(0.07, 0.07, 1.25, metal), 0, 0.9, -1.38);
  cyl(turret, 0.11, 0.45, metal, 0, 0.9, -0.9, Math.PI / 2);
  put(turret, P(0.12, 0.12, 0.28, dark2), 0, 0.9, -1.95);
  put(turret, P(0.24, 0.24, 0.42, 0x4b523c), 0.24, 0.78, -0.38);
  put(turret, P(0.16, 0.1, 0.16, metal), 0, 0.74, 0.02);
  muzzle.position.set(0, 0.9, -2.12);
}

function _vBuildGaz69(c) {
  const { grp, turret, muzzle, team, ac, P, vCyl, vSphere, put, lamp, cyl, antenna, wheels, glass, dark } = c;
  const body = 0x58674a, bodyL = 0x68785a, dk = 0x3b4734, metal = 0x3f4548, dark2 = 0x252a2c, tire = 0x1a1e20, wood = 0x7c6b48;
  // 底盘 / 圆润引擎盖 / 横条格栅
  put(grp, P(1.34, 0.22, 3.2, dark2), 0, 0.56, 0);
  put(grp, P(1.3, 0.36, 1.28, body, 'roof'), 0, 0.96, -1.0);
  put(grp, P(1.04, 0.18, 1.12, bodyL, 'roof'), 0, 1.22, -1.0);
  for (const sx of [-1, 1]) put(grp, P(0.12, 0.16, 1.15, bodyL), sx * 0.6, 1.08, -1.0, 0, 0, sx * -0.5);
  put(grp, P(0.95, 0.42, 0.08, dark2), 0, 0.98, -1.63);
  for (let i = 0; i < 4; i++) put(grp, P(0.86, 0.055, 0.04, metal), 0, 0.84 + i * 0.1, -1.68);
  put(grp, P(1.5, 0.13, 0.14, metal), 0, 0.64, -1.76);
  for (const sx of [-1, 1]) {
    put(grp, P(0.24, 0.1, 1.28, body), sx * 0.7, 0.84, -1.0);
    // 第 179 批：吉普轮胎直径再放大（胎宽保持 0.36m 不变）—— GAZ-69 直径 0.64→0.74m，轮心落地 y=0.385，轮组仍 8 旋转件
    _vWheel(grp, put, vCyl, wheels, sx * 0.88, 0.385, -1.2, 0.74, 0.36, tire, 0x666d70);
    _vWheel(grp, put, vCyl, wheels, sx * 0.88, 0.385, -1.2, 0.74, 0.36, tire, 0x70777a, true);
    _vWheel(grp, put, vCyl, wheels, sx * 0.88, 0.385, 1.2, 0.74, 0.36, tire, 0x666d70);
    _vWheel(grp, put, vCyl, wheels, sx * 0.88, 0.385, 1.2, 0.74, 0.36, tire, 0x70777a, true);
    // 圆形大灯（方块圆筒 + 灯罩）
    cyl(grp, 0.15, 0.08, 0xfff2c4, sx * 0.58, 1.06, -1.61, Math.PI / 2);
    cyl(grp, 0.19, 0.05, bodyL, sx * 0.58, 1.06, -1.57, Math.PI / 2);
    put(grp, P(0.18, 0.06, 0.55, ac, 'stripe'), sx * 0.72, 0.95, -0.85);
    lamp(grp, sx * 0.62, 0.85, 1.9, 0xff5544, 0.12, 0.08, 0.04);
  }
  // 驾驶室 / 帆布顶 / 木制货斗
  put(grp, P(1.36, 0.46, 1.35, body, 'roof'), 0, 0.83, 0.02);
  for (const sx of [-1, 1]) {
    put(grp, P(0.46, 0.14, 0.42, dk), sx * 0.34, 1.05, 0.08);
    put(grp, P(0.46, 0.42, 0.13, dk), sx * 0.34, 1.27, 0.28, -0.15, 0, 0);
  }
  cyl(grp, 0.17, 0.05, dark2, -0.34, 1.22, -0.32, 0.45);
  for (const sx of [-1, 1]) put(grp, P(0.055, 0.62, 0.055, dark2), sx * 0.63, 1.45, -0.32, -0.14, 0, 0);
  put(grp, P(1.3, 0.06, 0.06, dark2), 0, 1.73, -0.36, -0.14, 0, 0);
  put(grp, P(1.15, 0.42, 0.04, glass), 0, 1.47, -0.35, -0.14, 0, 0);
  // 帆布车顶 + 支架
  put(grp, P(1.34, 0.08, 1.12, 0x6d6844, 'roof'), 0, 1.72, 0.25);
  for (const sx of [-1, 1]) { put(grp, P(0.04, 0.52, 0.04, dark2), sx * 0.62, 1.43, 0.75); put(grp, P(0.04, 0.52, 0.04, dark2), sx * 0.62, 1.43, -0.15); }
  // 木制货斗 + 备胎 + 油桶
  put(grp, P(1.4, 0.1, 1.45, wood, 'roof'), 0, 1.0, 1.28);
  for (const sx of [-1, 1]) put(grp, P(0.07, 0.4, 1.45, wood), sx * 0.69, 1.22, 1.28);
  put(grp, P(1.36, 0.4, 0.07, wood), 0, 1.22, 1.99);
  put(grp, P(1.32, 0.16, 0.08, body), 0, 0.9, 1.98);
  put(grp, P(0.22, 0.4, 0.16, 0x3e4a35), -0.52, 1.25, 1.72);
  put(grp, P(0.22, 0.4, 0.16, 0x3e4a35), -0.25, 1.25, 1.72);
  cyl(grp, 0.47, 0.25, tire, 0.66, 1.32, 0.83, 0, 0, Math.PI / 2);
  cyl(grp, 0.24, 0.27, 0x6b7274, 0.66, 1.32, 0.83, 0, 0, Math.PI / 2);
  antenna(0.62, 1.35, 0.9, 1.25);
  // 货斗 DShK 12.7mm 高射机枪
  turret.position.set(0, 1.62, 1.18);
  cyl(turret, 0.07, 0.82, dark2, 0, 0.4, 0);
  put(turret, P(0.66, 0.5, 0.06, bodyL), 0, 0.82, -0.16);
  put(turret, P(0.16, 0.16, 0.98, dark2), 0, 0.86, -0.38);
  put(turret, P(0.065, 0.065, 1.32, metal), 0, 0.9, -1.4);
  // DShK 散热片 + 枪口制退器
  for (let i = 0; i < 5; i++) cyl(turret, 0.09, 0.06, metal, 0, 0.9, -0.88 - i * 0.1, Math.PI / 2);
  put(turret, P(0.15, 0.15, 0.24, dark2), 0, 0.9, -2.02);
  cyl(turret, 0.21, 0.2, dark2, -0.26, 0.84, -0.3, 0, 0, Math.PI / 2);
  put(turret, P(0.46, 0.08, 0.16, metal), 0, 0.75, 0.1);
  muzzle.position.set(0, 0.9, -2.18);
}

function _vBuildApache(c) {
  const { grp, turret, muzzle, team, ac, P, vCyl, vSphere, put, lamp, cyl, antenna, wheels, glass, dark } = c;
  const body = 0x4f5a44, bodyL = 0x5f6b52, bodyD = 0x394232, dark2 = 0x23272a, metal = 0x4a5157, glassC = 0x152530;
  // 串列座舱机身 + 机鼻 TADS/PNVS 传感器
  put(grp, P(1.35, 1.05, 2.75, body, 'roof'), 0, 1.26, 0.12);
  put(grp, P(0.95, 0.76, 1.32, body), 0, 1.14, -1.62);
  put(grp, P(0.58, 0.46, 0.56, bodyD), 0, 1.08, -2.28);
  put(grp, P(0.42, 0.32, 0.3, dark2), 0, 1.02, -2.52);
  cyl(grp, 0.13, 0.12, glassC, 0.32, 1.02, -2.5, Math.PI / 2);
  cyl(grp, 0.13, 0.12, glassC, -0.32, 1.02, -2.5, Math.PI / 2);
  cyl(grp, 0.1, 0.14, glassC, 0, 1.24, -2.52, Math.PI / 2);
  // 串列泡形座舱盖（前后两座）
  put(grp, P(0.66, 0.42, 0.86, glassC), 0, 1.62, -1.52, -0.2, 0, 0);
  put(grp, P(0.74, 0.46, 0.96, glassC), 0, 1.78, -0.74, -0.12, 0, 0);
  put(grp, P(0.78, 0.1, 1.84, bodyD, 'roof'), 0, 1.76, -1.14);
  for (const z of [-1.98, -1.38, -0.82]) put(grp, P(0.72, 0.08, 0.12, bodyD), 0, 1.76, z, -0.15, 0, 0);
  for (const sx of [-1, 1]) put(grp, P(0.08, 0.5, 1.9, bodyD), sx * 0.38, 1.58, -1.15);
  // 机鼻 30mm M230 链炮（turret 随瞄准）
  turret.position.set(0, 0.74, -1.86);
  cyl(turret, 0.25, 0.2, dark2, 0, 0.02, 0);
  put(turret, P(0.34, 0.28, 0.86, dark2), 0, 0.02, -0.36);
  cyl(turret, 0.085, 1.2, metal, 0, 0.02, -1.05, Math.PI / 2);
  put(turret, P(0.16, 0.16, 0.26, dark2), 0, 0.02, -1.58);
  put(turret, P(0.22, 0.2, 0.3, 0x4b523c), 0.22, -0.06, -0.2);
  muzzle.position.set(0, 0.02, -1.76);
  // 两侧发动机舱 + 进气口 + 排气
  for (const sx of [-1, 1]) {
    put(grp, P(0.54, 0.5, 1.6, bodyL, 'roof'), sx * 0.94, 1.54, 0.24);
    put(grp, P(0.42, 0.32, 0.3, dark2), sx * 0.94, 1.58, -0.62);
    put(grp, P(0.3, 0.22, 0.42, metal), sx * 0.94, 1.66, 1.05, -0.25, 0, 0);
    put(grp, P(0.2, 0.16, 0.12, dark2), sx * 0.94, 1.64, 1.28, -0.25, 0, 0);
    // 短翼 + 挂架 + 地狱火四联发射架 + 19 联火箭巢
    put(grp, P(1.38, 0.1, 0.98, body, 'roof'), sx * 1.36, 1.3, 0.02);
    put(grp, P(0.12, 0.26, 0.74, dark2), sx * 1.42, 1.13, 0.02);
    // 内侧：地狱火四联
    put(grp, P(0.34, 0.36, 1.1, dark2), sx * 1.32, 0.86, -0.02);
    for (let r = 0; r < 2; r++) for (let k = 0; k < 2; k++) {
      put(grp, P(0.13, 0.13, 0.86, metal), sx * 1.32 + (k - 0.5) * 0.15, 0.86 + (r - 0.5) * 0.16, -0.12);
      lamp(grp, sx * 1.32 + (k - 0.5) * 0.15, 0.86 + (r - 0.5) * 0.16, -0.56, 0x9ad4ff, 0.09, 0.09, 0.03);
    }
    // 外侧：火箭巢
    cyl(grp, 0.25, 1.45, bodyD, sx * 1.94, 0.92, 0.2, Math.PI / 2);
    cyl(grp, 0.21, 0.08, dark2, sx * 1.94, 0.92, -0.54, Math.PI / 2);
    cyl(grp, 0.26, 0.14, ac, sx * 1.94, 0.92, 0.78, Math.PI / 2);
    put(grp, P(0.12, 0.2, 0.55, dark2), sx * 1.9, 1.14, 0.12);
    // 短翼队徽色条
    put(grp, P(0.5, 0.06, 0.94, ac, 'stripe'), sx * 1.28, 1.36, 0.02);
    // 主起落架静态轮
    put(grp, P(0.08, 0.56, 0.08, metal), sx * 0.82, 0.62, -0.72, 0, 0, sx * 0.18);
    _vWheel(grp, put, vCyl, null, sx * 0.88, 0.28, -0.74, 0.28, 0.17, 0x181c1f, 0x5d6468);
  }
  // 尾梁 / 垂尾 / 平尾 / 尾桨
  put(grp, P(0.74, 0.68, 2.2, body, 'roof'), 0, 1.38, 2.3);
  put(grp, P(0.52, 0.52, 1.25, bodyL), 0, 1.5, 3.72);
  put(grp, P(0.18, 1.45, 1.0, bodyD, 'roof'), 0, 2.2, 4.3, -0.2, 0, 0);
  put(grp, P(0.22, 0.35, 0.65, ac, 'stripe'), 0, 2.55, 4.42, -0.2, 0, 0);
  put(grp, P(1.65, 0.08, 0.54, bodyD), 0, 1.6, 3.95);
  put(grp, P(0.75, 0.45, 0.5, bodyD), 0, 1.5, 4.35);
  // 尾轮
  put(grp, P(0.07, 0.34, 0.07, metal), 0, 0.36, 3.82);
  _vWheel(grp, put, vCyl, null, 0, 0.2, 3.84, 0.2, 0.12, 0x181c1f, 0x5d6468);
  // 尾桨（rotor2，绕 X 轴）
  c.setRotor2(new THREE.Group());
  const tr = c.getRotor2(); tr.position.set(0.34, 2.02, 4.48); grp.add(tr);
  cyl(tr, 0.1, 0.18, dark2, 0, 0, 0, 0, 0, Math.PI / 2);
  put(tr, P(0.06, 1.22, 0.14, dark2), 0, 0, 0);
  put(tr, P(0.06, 0.14, 1.22, dark2), 0, 0, 0);
  // 主旋翼（rotor，绕 Y 轴）：4 片独立桨叶 + 桅杆 + 长弓雷达罩
  c.setRotor(new THREE.Group());
  const rot = c.getRotor(); rot.position.set(0, 2.34, -0.06); grp.add(rot);
  cyl(rot, 0.2, 0.28, dark2, 0, 0.08, 0);
  cyl(rot, 0.3, 0.12, metal, 0, 0.24, 0);
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2;
    const bl = P(0.25, 0.055, 2.95, dark2, 'roof');
    bl.rotation.y = a; bl.position.set(-Math.sin(a) * 1.52, 0.24, -Math.cos(a) * 1.52); rot.add(bl);
    const tip = P(0.26, 0.06, 0.22, ac, 'stripe');
    tip.rotation.y = a; tip.position.set(-Math.sin(a) * 2.95, 0.24, -Math.cos(a) * 2.95); rot.add(tip);
    put(rot, P(0.16, 0.08, 0.34, metal), -Math.sin(a) * 0.42, 0.26, -Math.cos(a) * 0.42, 0, a, 0);
  }
  // 长弓毫米波雷达罩（桅顶，位于桨叶上方）
  cyl(grp, 0.2, 0.18, bodyD, 0, 2.58, -0.06);
  cyl(grp, 0.32, 0.16, 0x4a5244, 0, 2.76, -0.06);
  cyl(grp, 0.12, 0.2, metal, 0, 2.9, -0.06);
  // 机头灯 / 航行灯 / 天线
  lamp(grp, 0, 0.95, -2.66, 0xc8e8ff, 0.16, 0.1, 0.06);
  lamp(grp, -2.0, 1.03, 0.2, 0xff4455, 0.12, 0.1, 0.1);
  lamp(grp, 2.0, 1.03, 0.2, 0x44ff88, 0.12, 0.1, 0.1);
  lamp(grp, 0, 2.42, 4.78, 0xfff0c0, 0.1, 0.1, 0.06);
  antenna(0.3, 1.9, 2.4, 1.0); antenna(-0.3, 1.9, 2.4, 1.0);
}

function _vBuildHornet(c) {
  const { grp, turret, muzzle, team, ac, P, vCyl, vSphere, put, lamp, cyl, antenna, wheels, glass, dark } = c;
  const body = 0x7b8993, bodyL = 0x93a0a8, bodyD = 0x515e68, dark2 = 0x252b2f, metal = 0x4a5258, glassC = 0x162b39, white = 0xdde2e4;
  // 机头雷达罩 + 前机身 + 中机身 + 后机身
  put(grp, P(0.18, 0.18, 0.42, bodyD), 0, 1.24, -3.58);
  put(grp, P(0.42, 0.32, 0.8, bodyD, 'roof'), 0, 1.24, -3.05);
  put(grp, P(0.66, 0.52, 1.05, body, 'roof'), 0, 1.26, -2.35);
  put(grp, P(1.06, 0.78, 2.5, body, 'roof'), 0, 1.24, -0.62);
  put(grp, P(1.26, 0.68, 1.55, body, 'roof'), 0, 1.24, 1.35);
  put(grp, P(0.86, 0.46, 0.62, bodyD), 0, 1.22, 2.2);
  // 单座泡形座舱 + 座舱框 + 弹射座椅头靠
  put(grp, P(0.62, 0.42, 1.0, glassC), 0, 1.72, -1.72, -0.16, 0, 0);
  put(grp, P(0.72, 0.36, 0.9, glassC), 0, 1.73, -0.92, -0.06, 0, 0);
  for (const z of [-2.12, -1.52, -1.0, -0.5]) put(grp, P(0.7, 0.09, 0.1, bodyD), 0, 1.73, z, -0.12, 0, 0);
  put(grp, P(0.3, 0.16, 0.34, dark2), 0, 1.66, -1.12);
  // 边条翼 LEX + 主翼（后掠）+ 外翼 + 翼尖
  for (const sx of [-1, 1]) {
    put(grp, P(0.46, 0.08, 1.62, bodyL, 'roof'), sx * 0.62, 1.22, -1.18, 0, sx * -0.22, 0);
    put(grp, P(1.72, 0.12, 1.68, bodyL, 'roof'), sx * 1.56, 1.2, 0.34, 0, sx * -0.27, 0);
    put(grp, P(1.32, 0.1, 1.12, bodyL, 'roof'), sx * 2.5, 1.19, 0.86, 0, sx * -0.42, 0);
    put(grp, P(0.18, 0.2, 1.0, bodyD), sx * 3.03, 1.19, 1.14, 0, sx * -0.42, 0);
    put(grp, P(0.34, 0.13, 0.9, ac, 'stripe'), sx * 2.74, 1.245, 0.83, 0, sx * -0.42, 0);
    // 翼刀 / 襟翼
    put(grp, P(0.045, 0.15, 1.25, dark2), sx * 1.3, 1.32, 0.22, 0, sx * -0.27, 0);
    put(grp, P(0.9, 0.07, 0.28, bodyD), sx * 1.2, 1.16, 1.14, 0, sx * -0.27, 0);
    // 双垂尾（外倾）+ 队徽色条 + 平尾
    put(grp, P(0.16, 0.95, 1.12, body, 'roof'), sx * 0.62, 1.94, 1.6, -0.3, 0, sx * 0.22);
    put(grp, P(0.18, 0.2, 0.8, ac, 'stripe'), sx * 0.66, 2.22, 1.7, -0.3, 0, sx * 0.22);
    put(grp, P(0.12, 0.2, 0.5, dark2), sx * 0.60, 1.6, 1.45, -0.3, 0, sx * 0.22);
    put(grp, P(1.2, 0.08, 0.56, bodyL), sx * 0.58, 1.18, 2.62, 0, sx * -0.24, 0);
    // 双进气道
    put(grp, P(0.5, 0.42, 0.96, dark2), sx * 0.62, 1.06, -0.98);
    put(grp, P(0.56, 0.13, 0.18, bodyL), sx * 0.62, 1.25, -1.44);
    put(grp, P(0.54, 0.1, 0.95, bodyD), sx * 0.62, 0.86, -0.98);
    // 双发动机喷口 + 加力尾焰
    cyl(grp, 0.3, 0.95, 0x373e44, sx * 0.4, 1.22, 2.58, Math.PI / 2);
    cyl(grp, 0.34, 0.26, metal, sx * 0.4, 1.22, 3.08, Math.PI / 2);
    cyl(grp, 0.24, 0.12, dark2, sx * 0.4, 1.22, 3.22, Math.PI / 2);
    const fl = new THREE.Mesh(G.CH_SPH, new THREE.MeshBasicMaterial({ color: 0x6fc8ff, transparent: true, opacity: 0.85 }));
    fl.scale.set(0.26, 0.26, 0.72); put(grp, fl, sx * 0.4, 1.22, 3.44);
    // 挂架 / AIM-9 / 火箭巢
    put(grp, P(0.1, 0.24, 0.62, dark2), sx * 1.6, 1.1, 0.2);
    cyl(grp, 0.08, 1.5, white, sx * 2.72, 1.02, 0.55, Math.PI / 2);   // 翼尖/外侧 AIM-9
    put(grp, P(0.24, 0.24, 0.16, dark2), sx * 2.72, 1.02, -0.26);
    for (const fy of [-1, 1]) put(grp, P(0.03, 0.22, 0.26, white), sx * 2.72, 1.02 + fy * 0.12, 0.2);
    put(grp, P(0.12, 0.22, 0.56, dark2), sx * 1.98, 1.06, 0.25);
    cyl(grp, 0.22, 1.25, dark2, sx * 2.02, 0.92, 0.35, Math.PI / 2);   // 火箭巢
    cyl(grp, 0.18, 0.06, ac, sx * 2.02, 0.92, -0.25, Math.PI / 2);
    // 主起落架
    put(grp, P(0.08, 0.62, 0.08, metal), sx * 0.66, 0.66, 0.15, 0, 0, sx * 0.12);
    _vWheel(grp, put, vCyl, null, sx * 0.7, 0.32, 0.15, 0.28, 0.17, 0x181c1f, 0x5d6468);
    put(grp, P(0.4, 0.08, 0.5, bodyL), sx * 0.52, 0.7, 0.5);
    // 航行灯
    lamp(grp, sx * 3.05, 1.3, 1.14, sx < 0 ? 0xff4455 : 0x44ff88, 0.1, 0.08, 0.1);
    // 尾钩
    put(grp, P(0.06, 0.08, 0.72, dark2), sx * 0.3, 0.88, 2.25, 0.35, 0, 0);
  }
  // 机腹中线副油箱 + 机腹 20mm M61 转管炮
  cyl(grp, 0.29, 2.15, 0x8e99a1, 0, 0.94, 0.18, Math.PI / 2);
  cyl(grp, 0.2, 0.3, 0x8e99a1, 0, 0.94, -0.95, Math.PI / 2);
  cyl(grp, 0.2, 0.3, 0x8e99a1, 0, 0.94, 1.3, Math.PI / 2);
  put(grp, P(0.08, 0.24, 0.65, dark2), 0, 1.04, 0.1);
  // 前起落架
  put(grp, P(0.08, 0.55, 0.08, metal), 0, 0.68, -1.95, 0.12, 0, 0);
  _vWheel(grp, put, vCyl, null, 0, 0.31, -1.98, 0.24, 0.15, 0x181c1f, 0x5d6468);
  put(grp, P(0.42, 0.07, 0.5, bodyL), 0, 0.92, -1.92);
  // 机头空速管 / 受油探杆
  cyl(grp, 0.03, 0.55, metal, 0, 1.24, -3.86, Math.PI / 2);
  put(grp, P(0.05, 0.05, 0.62, metal), 0.32, 1.32, -2.95, 0, 0.18, 0);
  // 机腹 20mm M61 Vulcan（turret 随瞄准转动）
  turret.position.set(0, 0.94, -1.38);
  put(turret, P(0.42, 0.28, 0.9, dark2), 0, 0, -0.2);
  cyl(turret, 0.14, 0.4, metal, 0, -0.02, -0.78, Math.PI / 2);
  for (let k = 0; k < 3; k++) {
    const a = k * Math.PI * 2 / 3;
    put(turret, P(0.07, 0.07, 1.2, 0x1b2023), Math.cos(a) * 0.095, -0.02 + Math.sin(a) * 0.095, -1.22);
  }
  put(turret, P(0.3, 0.12, 0.2, ac, 'stripe'), 0, 0.15, 0.02);
  muzzle.position.set(0, -0.02, -1.88);
  turret.rotation.x = 0;
  antenna(0, 1.78, -0.5, 0.9); antenna(0.42, 1.5, 0.9, 0.7);
}


Object.assign(Game, {
  /* ---------------- 载具外观：像素方块模型（车头 / 炮口朝 -Z） ---------------- */
  buildVehicleMesh(def, team) {
    const ac = team === 0 ? 0x3ad7ff : team === 1 ? 0xff5560 : team === 2 ? 0xffd24a : 0xcfd6dd;
    const grp = new THREE.Group();
    // 第 106 批：载具使用专属「vehicle」贴图（装甲迷彩/铆钉/散热槽/轮胎纹），不再与建筑砖墙/木板/地砖共用贴图
    const VS = 'vehicle';
    // 第 15 批修复：pixelBox 返回的是 1m 单位方块（w/h/d 仅用于 UV 像素密度），必须再 scale 成真实尺寸
    // 第 161 批：全车改用 Ravenfield 式切角高模（像素贴图不变）
    const P = (w, h, d, c, k) => { const m = pixelBoxHi(w, h, d, c, k || 'panel', VS); m.scale.set(w, h, d); return m; };
    const vCyl = (c, k) => pixelCylHi(c, k || 'pillar', VS);
    const vSphere = c => pixelSphereHi(c, VS);
    const put = (par, m, x, y, z, rx, ry, rz) => { m.position.set(x, y, z); if (rx) m.rotation.x = rx; if (ry) m.rotation.y = ry; if (rz) m.rotation.z = rz; par.add(m); return m; };
    const lamp = (par, x, y, z, c, w, h, d) => { const m = new THREE.Mesh(G.CH_BOX, new THREE.MeshBasicMaterial({ color: c })); m.scale.set(w, h, d || w); m.position.set(x, y, z); par.add(m); return m; };
    const turret = new THREE.Group(); turret.rotation.order = 'YXZ'; grp.add(turret);   // 先偏航后俯仰：炮管/枪架始终沿准星方向抬头/下压
    const muzzle = new THREE.Object3D(); turret.add(muzzle);
    const glass = 0x16202a, dark = 0x202428;
    const cyl = (par, r, h, c, x, y, z, rx, ry, rz, k) => { const m = vCyl(c, k || 'pillar'); m.scale.set(r, h, r); return put(par, m, x, y, z, rx, ry, rz); };
    const antenna = (x, y, z, h) => cyl(grp, 0.018, h, dark, x, y + h / 2, z, 0, 0, 0.10);
    let wheels = [], rotor = null, rotor2 = null, tracks = [], spinners = [], barrel = null;
    // 第 162 批：两派现实型号载具（坦克 M1A2/T-90、APC LAV-25/BTR-90、防空 LAV-AD/通古斯卡、吉普 M151/GAZ-69、武直阿帕奇、战机 F/A-18）
    const _newVeh = ['tank', 'apc', 'spaa', 'jeep', 'heli', 'jet'];
    if (_newVeh.indexOf(def.id) >= 0) {
      let _rot = null, _rot2 = null;
      const ctx = { grp, turret, muzzle, team, ac, P, vCyl, vSphere, put, lamp, cyl, antenna, wheels, tracks, spinners, glass, dark,
        setRotor(g) { _rot = g; }, getRotor() { return _rot; }, setRotor2(g) { _rot2 = g; }, getRotor2() { return _rot2; }, setBarrel(g) { barrel = g; } };
      if (def.id === 'tank') { if (team === 1) _vBuildT90(ctx); else _vBuildM1A2(ctx); }
      else if (def.id === 'apc') { if (team === 1) _vBuildBtr90(ctx); else _vBuildLav25(ctx); }
      else if (def.id === 'spaa') { if (team === 1) _vBuildTunguska(ctx); else _vBuildLavAD(ctx); }
      else if (def.id === 'jeep') { if (team === 1) _vBuildGaz69(ctx); else _vBuildM151(ctx); }
      else if (def.id === 'heli') { _vBuildApache(ctx); }
      else if (def.id === 'jet') { _vBuildHornet(ctx); }
      rotor = _rot; rotor2 = _rot2;
    } else if (def.id === 'jet') {
      // 第 98 批：F/A-18 舰载战机 —— 流线机身 + 后掠主翼 + 双垂尾 + 座舱 + 双发喷口 + 导弹挂架 + 起落架
      const bodyC = 0x6f7d88, bodyD = 0x4c5861, wingC = 0x8a97a1, stripe = ac;
      put(grp, P(1.15, 0.82, 5.4, bodyC), 0, 1.22, 0.1);
      put(grp, P(0.72, 0.5, 1.5, bodyD, 'roof'), 0, 1.18, -2.65, -0.26, 0, 0);
      put(grp, P(0.58, 0.32, 1.25, 0x1b2a36), 0, 1.58, -1.55, -0.16, 0, 0);
      for (const sx of [-1, 1]) {
        put(grp, P(2.35, 0.14, 1.15, wingC, 'roof'), sx * 1.62, 1.14, 0.35, 0, sx * -0.16, sx * 0.04);
        put(grp, P(1.45, 0.10, 0.82, wingC, 'roof'), sx * 2.55, 1.12, 0.72, 0, sx * -0.26, 0);
        put(grp, P(0.22, 0.72, 1.1, bodyD, 'roof'), sx * 0.56, 1.85, 1.5, -0.2, 0, sx * 0.16);
        put(grp, P(0.08, 0.42, 0.9, stripe, 'stripe'), sx * 0.68, 1.9, 1.45, -0.2, 0, sx * 0.16);
        put(grp, P(0.48, 0.09, 0.95, 0x4b555d), sx * 0.56, 0.68, 0.0);
        put(grp, P(0.28, 0.5, 0.2, 0x2b3136), sx * 0.56, 0.95, 2.62, -0.08, 0, 0);
        put(grp, P(0.16, 0.34, 0.2, 0x242a2e), sx * 0.56, 0.42, 2.6);
        // 挂载导弹 / 火箭巢
        put(grp, P(0.22, 0.22, 1.65, 0xe1e5e7), sx * 1.94, 0.86, 0.38);
        put(grp, P(0.25, 0.25, 0.3, 0xd04a3a), sx * 1.94, 0.86, -0.36);
        put(grp, P(0.26, 0.26, 1.05, 0x343b40), sx * 2.62, 0.82, 0.72);
        put(grp, P(0.28, 0.28, 0.18, ac, 'stripe'), sx * 2.62, 0.82, 0.28);
      }
      put(grp, P(0.18, 0.26, 1.7, 0x7d8a94), 0, 1.08, 2.85);
      put(grp, P(1.08, 0.8, 0.35, 0x22282d), 0, 1.24, 2.95);
      for (const sx of [-1, 1]) {
        cyl(grp, 0.3, 0.5, 0x2a3035, sx * 0.34, 1.24, 3.05, Math.PI / 2);
        const fl = new THREE.Mesh(G.CH_SPH, new THREE.MeshBasicMaterial({ color: 0x67c8ff, transparent: true, opacity: 0.85 })); fl.scale.set(0.3, 0.3, 0.75); put(grp, fl, sx * 0.34, 1.24, 3.32);
        put(grp, P(0.1, 0.2, 1.25, 0x39444c), sx * 1.08, 1.24, 0.4);
      }
      lamp(grp, -0.34, 1.3, -3.35, 0xd8f3ff, 0.22, 0.13, 0.08); lamp(grp, 0.34, 1.3, -3.35, 0xd8f3ff, 0.22, 0.13, 0.08);
      // 机腹 30mm 转管机炮（随瞄准转动）
      turret.position.set(0, 0.85, -1.1);
      put(turret, P(0.55, 0.32, 1.15, 0x48535b), 0, 0, 0);
      put(turret, P(0.24, 0.24, 0.45, 0x2a3035), 0, -0.04, -0.7);
      for (let k = 0; k < 3; k++) {
        const ang = k * Math.PI * 2 / 3;
        put(turret, P(0.075, 0.075, 1.45, 0x1c2226), Math.cos(ang) * 0.1, -0.04 + Math.sin(ang) * 0.095, -1.35);
      }
      muzzle.position.set(0, -0.04, -2.15);
      turret.rotation.x = 0;
      // 双垂尾 / 引擎喷口静态细节
      antenna(0, 1.65, -0.8, 0.85);
    } else if (def.id === 'apc') {
      // 第 98 批：ZBL-08 八轮步战车 —— 八轮底盘 + 楔形车体 + 30mm 炮塔 + 观瞄 / 格栅 / 侧裙 / 天线
      const hullC = 0x66705c, hullD = 0x4b5447, steel = 0x394148;
      put(grp, P(2.35, 0.52, 5.35, hullD), 0, 0.86, 0);
      put(grp, P(2.62, 0.9, 4.75, hullC), 0, 1.42, 0.15);
      put(grp, P(2.38, 0.5, 1.15, 0x77836a, 'roof'), 0, 1.55, -2.35, -0.36, 0, 0);
      put(grp, P(2.3, 0.1, 0.1, steel), 0, 1.72, -2.78);
      lamp(grp, -0.86, 1.58, -2.72, 0xfff1bf, 0.38, 0.19, 0.1); lamp(grp, 0.86, 1.58, -2.72, 0xfff1bf, 0.38, 0.19, 0.1);
      for (const sx of [-1, 1]) {
        for (let i = 0; i < 4; i++) {
          const wm = vCyl(0x1b1f22); wm.scale.set(1.0, 0.44, 1.0); wm.rotation.z = Math.PI / 2; put(grp, wm, sx * 1.38, 0.56, -1.95 + i * 1.3); wheels.push(wm);
          const hub = vCyl(0x687178, 'pillar'); hub.scale.set(0.4, 0.1, 0.4); hub.rotation.z = Math.PI / 2; put(grp, hub, sx * 1.6, 0.56, -1.95 + i * 1.3);
        }
        put(grp, P(0.26, 0.42, 4.1, 0x57614f), sx * 1.4, 1.46, 0.05);
        put(grp, P(0.12, 0.22, 3.4, ac, 'stripe'), sx * 1.59, 1.58, 0.35);
        put(grp, P(0.36, 0.07, 0.7, 0x4e5847), sx * 1.47, 1.92, 0.75);
        put(grp, P(0.34, 0.34, 0.42, 0x3d4640), sx * 1.36, 1.92, 1.8);
        put(grp, P(0.44, 0.16, 0.16, 0xff4332), sx * 1.0, 1.32, 2.7);
      }
      put(grp, P(1.55, 0.72, 0.1, hullD), 0, 1.35, 2.68);
      put(grp, P(1.15, 0.08, 0.55, 0x3d4640), 0, 1.95, 1.95);
      put(grp, P(0.7, 0.26, 0.1, 0x252c30), 0, 1.72, 2.6);
      turret.position.set(0, 2.05, -0.35);
      put(turret, P(1.72, 0.56, 2.0, 0x75806a), 0, 0.12, 0.05);
      put(turret, P(1.2, 0.34, 1.32, 0x88937b), 0, 0.48, 0.18);
      put(turret, P(0.38, 0.26, 0.58, ac, 'stripe'), 0.5, 0.68, 0.45);
      put(turret, P(0.68, 0.2, 0.42, 0x2c3338), -0.54, 0.62, -0.35);
      put(turret, P(0.16, 0.16, 3.15, steel), 0, 0.35, -2.0);
      put(turret, P(0.26, 0.26, 0.36, 0x252b2f), 0, 0.35, -3.6);
      put(turret, P(0.08, 0.09, 0.95, steel), 0.3, 0.42, -1.45);
      muzzle.position.set(0, 0.35, -3.85);
      turret.rotation.x = 0;
      antenna(0.8, 2.25, 1.9, 1.55);
    } else if (def.id === 'spaa') {
      // 第 98 批：PGZ-09 自行高炮 —— 履带底盘 + 双联 35mm 高炮 + 四联防空导弹 + 旋转搜索雷达
      put(grp, P(2.85, 0.62, 5.2, 0x30363a), 0, 0.52, 0);
      put(grp, P(3.05, 0.95, 3.25, 0x68705a), 0, 1.18, 0.6);
      put(grp, P(2.75, 0.6, 1.35, 0x747d62, 'roof'), 0, 1.18, -2.05, -0.22, 0, 0);
      put(grp, P(0.55, 0.16, 0.08, glass), 0, 1.62, -2.58);
      for (const sx of [-1, 1]) {
        put(grp, P(0.72, 1.05, 5.32, 0x24292d), sx * 1.48, 0.64, 0);
        put(grp, P(0.82, 0.16, 5.38, 0x3b4247, 'stripe'), sx * 1.48, 1.18, 0);
        put(grp, P(0.32, 0.2, 1.4, ac, 'stripe'), sx * 1.52, 1.02, -1.4);
        for (let i = 0; i < 5; i++) { const wm = vCyl(0x42494e); wm.scale.set(0.56, 0.18, 0.56); wm.rotation.z = Math.PI / 2; put(grp, wm, sx * 1.86, 0.55, -2.0 + i * 1.0); wheels.push(wm); }
        put(grp, P(0.3, 0.34, 0.48, 0x30363a), sx * 1.18, 1.55, 2.12);
        put(grp, P(0.36, 0.08, 0.85, 0x4e5748), sx * 1.34, 1.84, 0.45);
        lamp(grp, sx * 0.92, 1.6, -2.74, 0xfff2c4, 0.34, 0.2, 0.1);
      }
      turret.position.set(0, 1.9, -0.1);
      put(turret, P(2.05, 0.62, 2.1, 0x727b62), 0, 0.1, 0.15);
      put(turret, P(1.45, 0.34, 1.4, 0x858f73), 0, 0.52, 0.28);
      // 双联 35mm 高炮
      for (const sx of [-1, 1]) {
        put(turret, P(0.16, 0.16, 2.9, 0x343b3f), sx * 0.28, 0.52, -1.82);
        put(turret, P(0.3, 0.3, 0.42, 0x262c30), sx * 0.28, 0.52, -3.25);
        put(turret, P(0.22, 0.18, 0.45, ac, 'stripe'), sx * 0.28, 0.52, -0.72);
        // 两侧防空导弹发射筒（各两联）
        for (let j = 0; j < 2; j++) {
          const tube = vCyl(0x4d5850, 'pillar'); tube.scale.set(0.32, 1.85, 0.32); tube.rotation.x = Math.PI / 2; put(turret, tube, sx * (0.92 + j * 0.0), 0.48 + j * 0.42, 0.18);
          put(turret, P(0.38, 0.38, 0.14, 0x23292c), sx * 0.92, 0.48 + j * 0.42, -0.74);
        }
      }
      put(turret, P(0.42, 0.3, 0.42, glass), -0.55, 0.78, 0.55);
      muzzle.position.set(0, 0.52, -3.65);
      turret.rotation.x = 0;
      // 旋转搜索雷达（放在 rotor，由 updateVehicles 旋转）
      rotor = new THREE.Group(); rotor.position.set(0, 2.68, 1.05); grp.add(rotor);
      put(rotor, P(0.36, 0.62, 0.36, 0x2a3034), 0, 0, 0);
      put(rotor, P(2.05, 0.13, 0.62, 0x5b6660, 'roof'), 0, 0.46, 0, 0.18, 0, 0);
      put(rotor, P(1.7, 0.05, 0.1, ac, 'stripe'), 0, 0.54, 0.2);
      antenna(-0.98, 1.72, 1.65, 1.35);
    } else if (def.id === 'tank') {
      // 履带 + 车体 + 炮塔
      put(grp, P(3.05, 0.55, 4.9, 0x30353a), 0, 0.45, 0);
      put(grp, P(3.35, 0.95, 3.2, 0x67714f), 0, 1.02, 0.55);
      put(grp, P(2.9, 0.55, 1.2, 0x67714f, 'roof'), 0, 0.95, -2.0, -0.22, 0, 0);
      for (const sx of [-1, 1]) {
        put(grp, P(0.82, 1.12, 5.05, 0x262a2e), sx * 1.62, 0.62, 0);
        put(grp, P(0.92, 0.2, 5.15, 0x3a4046, 'stripe'), sx * 1.62, 1.2, 0);
        put(grp, P(0.62, 0.5, 0.5, 0x3c4349), sx * 1.3, 1.62, 1.95);
        put(grp, P(0.3, 0.28, 1.4, ac, 'stripe'), sx * 1.5, 1.05, -1.4);
        // 负重轮（可见 4 个，随速度滚动）
        for (let i = 0; i < 4; i++) { const wm = vCyl(0x3d4348); wm.scale.set(0.62, 0.2, 0.62); wm.rotation.z = Math.PI / 2; put(grp, wm, sx * 1.95, 0.56, -1.8 + i * 1.2); wheels.push(wm); }
      }
      lamp(grp, -1.05, 1.18, -2.62, 0xfff2c0, 0.42, 0.24, 0.1); lamp(grp, 1.05, 1.18, -2.62, 0xfff2c0, 0.42, 0.24, 0.1);
      // 炮塔
      turret.position.set(0, 1.58, -0.15);
      put(turret, P(2.25, 0.55, 2.55, 0x5b6446), 0, 0.1, 0.1);
      put(turret, P(1.65, 0.42, 1.9, 0x6b7550), 0, 0.55, 0.25);
      put(turret, P(0.52, 0.22, 0.52, ac, 'stripe'), -0.5, 0.86, 0.45); put(turret, P(0.52, 0.22, 0.52, ac, 'stripe'), 0.5, 0.86, 0.45);
      put(turret, P(0.3, 0.3, 3.1, 0x454b51), 0, 0.35, -2.35);
      put(turret, P(0.44, 0.44, 0.55, 0x33383d), 0, 0.35, -4.1);
      put(turret, P(0.14, 0.14, 2.8, 0x33383d), 0.32, 0.72, -1.5);
      muzzle.position.set(0, 0.35, -4.45);
      turret.rotation.x = 0;
    } else if (def.id === 'heli') {
      // 机身 + 尾梁 + 主旋翼 + 尾桨 + 短翼火箭巢 + 起落橇
      put(grp, P(1.75, 1.3, 3.5, 0x4c5a44), 0, 1.05, 0.1);
      put(grp, P(1.25, 0.8, 1.2, 0x22323c), 0, 1.1, -1.95, -0.16, 0, 0);
      lamp(grp, 0, 0.86, -2.5, 0xa8e6ff, 0.55, 0.16, 0.12);
      put(grp, P(0.52, 0.52, 3.2, 0x4c5a44), 0, 1.25, 3.15);
      put(grp, P(0.16, 1.35, 0.95, 0x424e3c, 'roof'), 0, 1.95, 4.4);
      put(grp, P(0.95, 0.2, 1.1, 0x3a4440), 0, 1.38, 4.35);
      rotor2 = new THREE.Group(); rotor2.position.set(0.36, 1.95, 4.5); grp.add(rotor2);
      put(rotor2, P(0.08, 1.55, 0.16, 0x1f2428), 0, 0, 0); put(rotor2, P(0.08, 0.16, 1.55, 0x1f2428), 0, 0, 0);
      for (const sx of [-1, 1]) {
        put(grp, P(1.05, 0.24, 1.0, 0x424e3c), sx * 1.28, 1.02, -0.15);
        put(grp, P(0.5, 0.5, 1.3, 0x2e353a), sx * 1.72, 0.82, -0.2);
        put(grp, P(0.3, 0.2, 0.8, ac, 'stripe'), sx * 1.55, 1.16, -0.2);
        put(grp, P(0.72, 0.42, 1.1, 0x3a4440), sx * 0.92, 1.72, 0.5);
        // 起落橇
        put(grp, P(0.12, 0.12, 3.2, 0x2a2f33), sx * 0.95, 0.14, -0.1);
        put(grp, P(0.1, 0.55, 0.1, 0x2a2f33), sx * 0.95, 0.42, -1.0); put(grp, P(0.1, 0.55, 0.1, 0x2a2f33), sx * 0.95, 0.42, 0.8);
      }
      put(grp, P(0.34, 0.5, 0.34, 0x2c3236), 0, 1.95, 0.2);
      rotor = new THREE.Group(); rotor.position.set(0, 2.28, 0.2); grp.add(rotor);
      put(rotor, P(0.42, 0.26, 0.42, 0x2c3236), 0, 0, 0);
      for (let i = 0; i < 4; i++) { const b = P(0.3, 0.06, 5.4, 0x202428); b.rotation.y = i * Math.PI / 4; rotor.add(b); }
      // 机头机炮塔
      turret.position.set(0, 0.72, -2.05);
      put(turret, vCyl(0x2b3034, 'pillar'), 0, 0, 0, 0, 0, 0).scale.set(0.7, 0.45, 0.7);
      put(turret, P(0.16, 0.16, 1.3, 0x22262a), 0, -0.02, -0.72);
      muzzle.position.set(0, -0.02, -1.4);
      turret.rotation.x = 0;
    } else if (def.id === 'ifv') {
      put(grp, P(2.5, 0.55, 4.4, 0x3a3f3d), 0, 0.62, 0);
      put(grp, P(2.8, 1.05, 4.4, 0x8b8468), 0, 1.28, 0);
      put(grp, P(2.55, 0.38, 1.3, 0x9a9376, 'roof'), 0, 1.2, -1.95, -0.34, 0, 0);
      for (const sx of [-1, 1]) {
        for (let i = 0; i < 3; i++) { const wm = vCyl(0x1e2225); wm.scale.set(1.12, 0.44, 1.12); wm.rotation.z = Math.PI / 2; put(grp, wm, sx * 1.45, 0.58, -1.55 + i * 1.55); wm.userData.wheelD = 1.12; _attachLegacyWheelDetail(wm); wheels.push(wm); }
        put(grp, P(0.26, 0.3, 2.2, ac, 'stripe'), sx * 1.44, 1.45, -0.4);
        put(grp, P(0.3, 0.3, 0.5, 0x3a3f42), sx * 1.2, 1.5, 2.05);
      }
      lamp(grp, -0.95, 1.35, -2.22, 0xfff2c0, 0.38, 0.2, 0.1); lamp(grp, 0.95, 1.35, -2.22, 0xfff2c0, 0.38, 0.2, 0.1);
      turret.position.set(0, 1.84, -0.2);
      put(turret, P(1.55, 0.55, 1.85, 0x6f6a52), 0, 0.14, 0.1);
      put(turret, P(0.95, 0.34, 1.2, 0x7d785e), 0, 0.52, 0.2);
      put(turret, P(0.3, 0.24, 0.6, ac, 'stripe'), 0.42, 0.74, 0.5);
      // 第 182 批：IFV 炮管独立俯仰（炮塔仅左右旋转）
      barrel = new THREE.Group(); barrel.position.set(0, 0.36, -1.1); turret.add(barrel); barrel.add(muzzle);
      put(barrel, P(0.17, 0.17, 2.7, 0x3a3f42), 0, 0, -0.85);
      put(barrel, P(0.3, 0.3, 0.42, 0x2c3033), 0, 0, -2.15);
      muzzle.position.set(0, 0, -2.4);
      turret.rotation.x = 0;
    } else if (def.id === 'jeep') {
      put(grp, P(2.0, 0.5, 3.6, 0x3a3f3d), 0, 0.62, 0);
      put(grp, P(2.15, 0.72, 3.55, 0x7c8a62), 0, 1.1, 0);
      put(grp, P(2.0, 0.34, 1.3, 0x8b9a6e), 0, 1.55, -1.05);
      put(grp, P(1.7, 0.55, 0.12, 0x26333b), 0, 1.72, -0.36, -0.24, 0, 0);
      for (const sx of [-1, 1]) {
        put(grp, P(0.1, 0.95, 0.1, 0x2b3033), sx * 0.92, 1.85, 0.35);
        put(grp, P(0.1, 0.95, 0.1, 0x2b3033), sx * 0.92, 1.85, 1.5);
        put(grp, P(0.12, 0.12, 1.3, 0x2b3033), sx * 0.92, 2.33, 0.92);
        put(grp, P(0.22, 0.26, 1.6, ac, 'stripe'), sx * 1.1, 1.2, 0.1);
        for (const zz of [-1.18, 1.2]) { const wm = vCyl(0x1d2124); wm.scale.set(1.04, 0.42, 1.04); wm.rotation.z = Math.PI / 2; put(grp, wm, sx * 1.06, 0.52, zz); wheels.push(wm); }
      }
      lamp(grp, -0.65, 1.45, -1.8, 0xfff2c0, 0.32, 0.18, 0.1); lamp(grp, 0.65, 1.45, -1.8, 0xfff2c0, 0.32, 0.18, 0.1);
      // 车载 12.7mm 重机枪
      turret.position.set(0, 1.78, 0.78);
      put(turret, vCyl(0x4a4f54, 'pillar'), 0, 0.25, 0, 0, 0, 0).scale.set(0.34, 0.5, 0.34);
      put(turret, P(0.26, 0.26, 1.65, 0x24282c), 0, 0.62, -0.7);
      put(turret, P(0.5, 0.3, 0.5, 0x505960), 0, 0.62, 0.1);
      put(turret, P(0.34, 0.24, 0.34, ac, 'stripe'), 0.34, 0.52, 0.1);
      put(turret, P(0.46, 0.46, 0.16, 0x30353a), 0, 0.62, -1.5);
      muzzle.position.set(0, 0.62, -1.72);
      turret.rotation.x = 0;
    } else { // mlrs 火箭炮车
      put(grp, P(2.15, 0.62, 5.1, 0x343936), 0, 0.72, 0);
      put(grp, P(2.15, 1.5, 1.7, 0x5f6c54), 0, 1.75, -2.05);
      put(grp, P(1.85, 0.6, 0.14, 0x22323b), 0, 1.98, -2.92, -0.18, 0, 0);
      lamp(grp, -0.7, 1.2, -2.95, 0xfff2c0, 0.34, 0.2, 0.1); lamp(grp, 0.7, 1.2, -2.95, 0xfff2c0, 0.34, 0.2, 0.1);
      for (const sx of [-1, 1]) {
        for (let i = 0; i < 3; i++) { const wm = vCyl(0x1d2124); wm.scale.set(1.16, 0.46, 1.16); wm.rotation.z = Math.PI / 2; put(grp, wm, sx * 1.22, 0.58, -1.75 + i * 1.75); wm.userData.wheelD = 1.16; _attachLegacyWheelDetail(wm); wheels.push(wm); }
        put(grp, P(0.24, 0.26, 2.6, ac, 'stripe'), sx * 1.12, 1.0, 0.9);
      }
      // 发射箱（多管火箭）
      turret.position.set(0, 2.0, 1.05);
      put(turret, P(2.35, 0.42, 2.5, 0x3c4246), 0, -0.3, 0);
      for (let r = 0; r < 2; r++) for (let cidx = 0; cidx < 4; cidx++) {
        const tube = vCyl(0x2b3034, 'pillar'); tube.scale.set(0.46, 2.5, 0.46); tube.rotation.x = Math.PI / 2;
        tube.position.set((cidx - 1.5) * 0.55, -0.1 + r * 0.56, 0.15); turret.add(tube);
        const ring = vCyl(ac, 'stripe'); ring.scale.set(0.5, 0.16, 0.5); ring.rotation.x = Math.PI / 2; ring.position.set((cidx - 1.5) * 0.55, -0.1 + r * 0.56, -1.0); turret.add(ring);
      }
      put(turret, P(2.4, 0.16, 2.5, 0x495056), 0, 0.5, 0.15);
      muzzle.position.set(0, 0.1, -1.35);
      turret.rotation.x = 0.16;   // 炮管朝 -Z，绕 X 正转才是抬头
    }
    // 第 80 批：载具精细化细节（轮毂随轮转、炮塔件随炮塔转；静态件随后一起合批）
    if (def.id === 'ifv' || def.id === 'mlrs') addVehicleDetails(grp, turret, def, wheels, P, put, lamp, vCyl, vSphere);
    // 第 19 批：载具网格合批 —— 车体/炮塔/旋翼分别按材质合并，保留炮塔、旋翼、车轮独立转动
    try {
      const _trkInst = tracks.map(t => t.inst);
      mergeStaticMeshes(grp, { skipGroups: [turret, barrel, rotor, rotor2].concat(wheels, tracks.map(t => t.inst), spinners).filter(Boolean) });
      mergeStaticMeshes(turret, { skipGroups: barrel ? [barrel] : [] });
      if (barrel) mergeStaticMeshes(barrel);
      if (rotor) mergeStaticMeshes(rotor);
      if (rotor2) mergeStaticMeshes(rotor2);
      for (const sp of spinners) mergeStaticMeshes(sp);
    } catch (e) { /* 合批失败保留原网格 */ }
    // 第 19 批：载具整身单网格 LOD（远距离使用）
    try {
      const lodm = buildOperatorLOD(grp);
      grp.add(lodm);
      grp.userData.lod = lodm;
      grp.userData.hi = grp.children.filter(c => c !== lodm);
    } catch (e) { /* 忽略 */ }
    grp.userData.visualStyle = 'ravenfield-chamfer'; grp.userData.chamferHi = true;
    const _vm = G.vehicleFactionModel(def, team);
    grp.userData.realModel = _vm.model; grp.userData.vehicleModel = _vm.model; grp.userData.faction = _vm.faction; grp.userData.modelTeam = _vm.team;
    return { group: grp, turret, barrel, muzzle, rotor, rotor2, wheels, tracks, spinners };
  },

  initVehicles() {
    this.vehicles = [];
    const pads = (this.map && this.map.vehPads) || [];
    // 第 183 批：装甲模式改为两阵营 6v6 —— 东西基地各归蓝隼/赤焰，南部前哨营地停机坪按 x 左右分给两方（不再产生无人可用的沙暴第三方载具）
    const padTeam = pt => (pt.x < -30 && Math.abs(pt.z) < 36) ? 0 : ((pt.x > 30 && Math.abs(pt.z) < 36) ? 1 : ((pt.z > 50 && Math.abs(pt.x) < 30) ? (pt.x < 0 ? 0 : 1) : -1));
    pads.forEach((pt, i) => {
      const def = VMAP[pt.type] || VMAP.jeep;
      const team = padTeam(pt);
      const built = this.buildVehicleMesh(def, team);
      const grp = built.group;
      const _padT = (this.map && typeof this.map.terrainY === 'function') ? Math.max(0, this.map.terrainY(pt.x, pt.z)) : 0;   // 第 159 批：地形图停机坪随地面高度
      const padY = Number(pt.y) || _padT;   // 第 98 批：航母甲板 / 高层停机坪高度（普通停机坪为 0）
      const spawnY = (def.fly && !def.vtol) ? def.alt : padY;   // 第 123 批：vtol 直升机地面停放（padY），登机后才升空
      grp.position.set(pt.x, spawnY, pt.z); grp.rotation.y = pt.yaw;
      this.scene.add(grp);
      const ring = new THREE.Mesh(new THREE.RingGeometry(def.radius + 0.65, def.radius + 1.05, 26),
        new THREE.MeshBasicMaterial({ color: team >= 0 ? G.teamHex(team) : 0xcfd6dd, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2; ring.position.set(pt.x, padY + 0.08, pt.z); ring.userData.col = team >= 0 ? G.teamHex(team) : 0xcfd6dd;
      this.scene.add(ring);
      const v = {
        id: i, def, type: def.id, team, ownerTeam: team,
        spawnX: pt.x, spawnZ: pt.z, spawnYaw: pt.yaw, spawnY: padY, padY: padY,
        pos: new THREE.Vector3(pt.x, spawnY, pt.z),
        air: !!(def.fly && !def.vtol), liftT: 0, landY: null, spoolT: 0,   // 第 123 批：air=是否处于空中（vtol 起飞后 true，落地 false）
        rkAmmo: (G.ROCKET_POD ? G.ROCKET_POD.mag : 12), rkCd: 0, rkReload: 0,   // 第 124 批：2 号键火箭巢弹舱（12 发 / 300 发/分 / 换弹 4s）
        yaw: pt.yaw, aimYaw: pt.yaw, aimPitch: 0, faceYaw: null,
        hp: def.hp, maxHp: def.hp, alive: true, driver: null,
        group: grp, parts: built, ring, vel: { x: 0, z: 0 }, speedNow: 0,
        fireCd: rnd(0.2, 0.8), mainCd: rnd(1.0, 2.0), mgCd: 0, hellfireCd: 0, burstLeft: 0, burstT: 0,
        selWeapon: 1, zoomOn: false, zoomK: 0, lockTarget: null, lockType: null, lockT: 0, lockProg: 0, locked: false, lockName: '',
        respawnT: 0, hitFlash: 0, engineT: rnd(0, 0.3), stuckT: 0, aiT: rnd(0.1, 0.5),
        pMoveX: 0, pMoveZ: 0, pManual: false, pThrottle: 0, pSteer: 0, ctrlX: 0, ctrlZ: 0, dmgFxT: 0, lastAttacker: null, lastHitT: -99,
        hitC() { return { x: v.pos.x, y: v.pos.y + (def.fly ? 1.1 : 1.25), z: v.pos.z }; },
        dist2D(x, z) { return Math.hypot(v.pos.x - x, v.pos.z - z); }
      };
      this.vehicles.push(v);
    });
    // 错开人机找车节奏
    for (const a of this.actors) if (a.isBot) { a.vehCheckT = this.time + rnd(1.2, 4.5); a.vehCd = 0; a.vehGoal = null; }
  },

  findNearVehicle(actor, maxD) {
    let best = null, bd = maxD == null ? 4.4 : maxD;
    for (const v of (this.vehicles || [])) {
      if (!v.alive || v.driver) continue;
      if (actor.isBot && v.team !== -1 && v.team !== actor.team) continue;
      // 第 121 批：甲板上的舰载机必须站在飞行甲板上（同一高度）才能登机，不再能从甲板正下方隔空登机
      if (Math.abs(((actor.pos && actor.pos.y) || 0) - (v.padY || 0)) > 1.8) continue;
      const d = Math.hypot(v.pos.x - actor.pos.x, v.pos.z - actor.pos.z);
      if (!G.vehBoardable(v)) continue;   // 第 123 批：升空中的直升机不能从地面隔空登机
      if (d < bd) { bd = d; best = v; }
    }
    return best;
  },

  tryToggleVehicle() {
    const p = this.player; if (!p || !p.alive) return;
    if (p.medT > 0) { G.UI.toast('💉 正在注射治疗，完成后才能上车'); return; }
    if (p.vehicle) { this.exitVehicle(p, false); return; }
    const v = this.findNearVehicle(p, 5.2);
    if (!v) { G.UI.toast('🚗 附近没有可驾驶的载具（找到彩色圆环停机坪；军港航母甲板舰载机也可登机）'); return; }
    this.enterVehicle(p, v);
  },

  enterVehicle(actor, v) {
    if (!actor || !actor.alive || !v || !v.alive || v.driver) return false;
    if (actor.vehicle) this.exitVehicle(actor, false);
    v.driver = actor; actor.vehicle = v;
    if (v.def && v.def.vtol) { v.spoolT = 0; v.liftT = 0; v.air = true; v.landY = null; }   // 第 123 批：登机 → 旋翼加速 → 升空
    v.rkAmmo = (G.ROCKET_POD ? G.ROCKET_POD.mag : 12); v.rkCd = 0; v.rkReload = 0;   // 第 124 批：登机即满弹舱
    /* 第 104 批：修复“反向开车” —— 上次车辆时把玩家视角/炮塔朝向对齐车头（-Z 前进），镜头立即追尾到车尾；
       原先沿用上车前人物朝向，会出现镜头看车头、按 W 却朝镜头方向开的反向错觉（PC / 触屏同源） */
    actor.yaw = v.yaw; actor.pitch = 0; v.aimYaw = v.yaw; v.aimPitch = 0; if (v.def && v.def.fly) v.faceYaw = v.yaw;
    if (!actor.isBot) { actor.sprinting = false; this.camSnap = true; }
    v.engineT = 0;   // 第 86 批：上车立即触发一次引擎 / 旋翼声，不必等随机冷却
    if (actor.medT > 0) { actor.medT = 0; if (actor._medProp) actor._medProp.visible = false; if (actor.isPlayer) this.hideFpMed(); }
    v.team = actor.team;
    v.fireCd = Math.max(v.fireCd, 0.3);
    // 第 92 批：每次上车重置武器槽 / 变焦 / 地狱火锁定状态
    v.selWeapon = 1; v.zoomOn = false; v.zoomK = 0; v.lockTarget = null; v.lockType = null; v.lockT = 0; v.lockProg = 0; v.locked = false; v.lockName = '';
    v.pManual = false; v.pThrottle = 0; v.pSteer = 0; v.pMoveX = 0; v.pMoveZ = 0;   // 第 90 批：每次上车从静止重新接管，避免残留旧输入
    v._aiMoveCache = null; v._aiSteerT = 0; v._aiStuckT = 0; v._aiDeadT = 0; v._aiAvoidSide = 0; v._aiFlipT = 0; v._aiSideKeep = 0;   // 第 185 批：上车重置避障缓存
    v.bound = true;
    actor.pos.set(v.pos.x, v.def.fly ? v.pos.y : 0, v.pos.z);
    actor.vel.x = 0; actor.vel.z = 0; actor.stance = 'stand'; actor.slideT = 0;
    actor.swimming = false; actor._wading = false; actor._swimVis = 0; actor.eyeH = actor.isBot ? 1.46 : 1.56;   // 第 190 批：登车清空游泳状态，恢复站立眼高
    actor.target = null; actor.path = null; actor.vehGoal = null; actor.lootTarget = null;
    if (actor.isBot) {
      actor.mesh && (actor.mesh.visible = false); actor.plate && (actor.plate.visible = false);
      actor.vehCheckT = this.time + rnd(1.0, 2.0);
    } else {
      actor.fireHeld = false; actor.adsHeld = false; actor.adsK = 0; actor.smartTarget = null; actor.smartADS = false;
      if (this.viewRoot) this.viewRoot.visible = false;
      if (actor.mesh) actor.mesh.visible = false;
      this.camSnap = true;
      // 第 92 批：按车型显示武器槽位（坦克/步战车 1 主炮 2 同轴机枪；直升机 1 机炮 2 火箭弹 3 地狱火；右键 0.5× 变焦）
      G.UI.toast(this.isTouch ? '🚗 已登上「' + v.def.name + '」 · 摇杆上下前进/后退、左右转向 · 点武器键切换 · F 下车' : '🚗 已登上「' + v.def.name + '」');
      G.UI.medal(v.def.icon + ' 登上 ' + v.def.name, 'cy');
    }
    sfx('vehEnter', v.def && v.def.id ? { veh: v.def.id } : undefined);   // 第 85 批：上下车音按载具类型叠加专属音色
    const pd = this.player ? dist2(this.player.pos.x, this.player.pos.z, v.pos.x, v.pos.z) : 0;
    if (pd < 36) FX.burst(v.pos.x, v.pos.y + 0.8, v.pos.z, 10, G.teamHex(actor.team), 3.2, 0.06, 0.4, { up: 0.9 });
    return true;
  },

  exitVehicle(actor, force, smart) {
    const v = actor && actor.vehicle; if (!v) return false;
    v.driver = null; actor.vehicle = null;
    actor.swimming = false; actor._wading = false; actor._swimVis = 0; actor.eyeH = actor.isBot ? 1.46 : 1.56;   // 第 190 批：下车清空游泳状态，落水后由下一帧自动重新判定
    // 第 92 批：下车复位变焦 / 锁定 / 当前武器槽
    v.zoomOn = false; v.zoomK = 0; v.selWeapon = 1; v.lockTarget = null; v.lockType = null; v.lockT = 0; v.lockProg = 0; v.locked = false; v.lockName = '';
    if (actor.isPlayer) actor.adsK = 0;
    if (v.bound) { v.team = v.ownerTeam; v.bound = false; }
    if (!force) {
      // 在载具侧面找一处开阔落点（不下车穿墙 / 不悬空）
      const r = v.def.radius + 1.4;
      const nav = this.map.nav;
      let ox = v.pos.x + r, oz = v.pos.z;
      for (let k = 0; k < 8; k++) {
        const ang = v.yaw + Math.PI / 2 + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * 0.7;
        const tx = v.pos.x + Math.cos(ang) * r * 1.4, tz = v.pos.z - Math.sin(ang) * r * 1.4;
        const c = nav && nav.nearestOpen ? nav.nearestOpen(tx, tz, 6) : { x: tx, z: tz };
        if (nav && nav.clearXZ && nav.clearXZ(v.pos.x, v.pos.z, c.x, c.z)) { ox = c.x; oz = c.z; break; }
      }
      const _ey = (v.padY > 1) ? v.padY : 0;   // 第 121 批：从航母甲板上的舰载机下车时落回甲板高度，不掉到地面
      actor.pos.set(ox, _ey, oz); actor.yaw = v.yaw; actor.pitch = 0;
      actor.vy = 0; actor.onGround = true; actor.speedNow = 0;
      if (actor.isBot) {
        actor.mesh && (actor.mesh.visible = true); actor.plate && (actor.plate.visible = true);
        if (actor.mesh) { actor.mesh.rotation.set(0, actor.yaw, 0); actor.mesh.position.set(ox, _ey, oz); }
        actor.thinkT = 0; actor.repathT = 0; actor.path = null; actor._goal = null; actor.stuckT = 0;
        actor.vehCd = this.time + (smart ? 7 : 4); actor.vehGoal = null; actor.vehCheckT = this.time + rnd(1.5, 3.5);
        actor.mesh && (actor.mesh.visible = true);
        // 跳车后短暂加速逃跑，更接近真人反应
        if (smart) actor.adrenalineT = Math.max(actor.adrenalineT || 0, 1.2);
      } else {
        if (actor.mesh) { actor.mesh.position.set(ox, _ey, oz); actor.mesh.rotation.set(0, actor.yaw, 0); actor.mesh.visible = !!G.S.settings.thirdPerson; }
        if (this.viewRoot) this.viewRoot.visible = !G.S.settings.thirdPerson;
        this.camSnap = true;
        actor.fireHeld = false; actor.adsHeld = false;
        G.UI.toast('🚶 已离开「' + G.vehicleLabel(v) + '」');
      }
    } else if (actor.isPlayer) {
      // 第 20 批：载具被摧毁强制弹出时，把载具内较大的俯仰角收回水平附近，避免落地后仍朝天看
      actor.pitch = clamp(actor.pitch || 0, -0.45, 0.45);
      this.camSnap = true;
    }
    sfx('vehExit', v.def && v.def.id ? { veh: v.def.id } : undefined);
    return true;
  },

  ejectFromVehicle(actor, force) { if (actor && actor.vehicle) return this.exitVehicle(actor, true); return false; },

  damageVehicle(v, dmg, attacker, opts) {
    opts = opts || {};
    if (!v || !v.alive) return false;
    if (v.driver === attacker || (attacker && attacker.vehicle === v)) return false;
    const def = v.def;
    if (v.driver && attacker && attacker !== v.driver && attacker.team === v.driver.team) return false;   // 队友不误伤己方载具
    // 第 105 批：步兵轻武器（步枪/手枪/冲锋枪/霰弹枪/狙击等非火箭筒）不能伤害装甲类载具（坦克/步战/导弹车/武直等）
    if (opts.bullet && G.isArmoredVehicle(def) && !(opts.weapon && String(opts.weapon).indexOf('veh_') === 0)) {
      const _wd = opts.weapon && G.WMAP ? G.WMAP[opts.weapon] : null;
      if (!(_wd && _wd.rocket)) return false;
    }
    let mul = 1;
    if (opts.bullet) mul = ({ tank: 0.14, heli: 0.5, ifv: 0.24, jeep: 1.0, mlrs: 0.3 }[def.id] || 0.5);
    else if (opts.explosive || opts.direct) mul = ({ tank: 0.72, heli: 1.0, ifv: 0.9, jeep: 1.15, mlrs: 1.0 }[def.id] || 1);
    dmg = Math.max(1, dmg * mul);
    /* 第 104 批：载具猎手（攻击方对载具加伤）/ 载具装甲（驾驶方载具减伤） */
    if (attacker && attacker.mods && attacker.mods.vehicleDmg) dmg *= attacker.mods.vehicleDmg;
    if (v.driver && v.driver.mods && v.driver.mods.vehicleResist < 1) dmg *= v.driver.mods.vehicleResist;
    v.hp -= dmg; v.hitFlash = 0.25; v.lastHitT = this.time;
    if (attacker && attacker.alive) v.lastAttacker = attacker;
    // 受击火花（限流）
    if (this.time - (v._sparkT || -9) > 0.08) {
      v._sparkT = this.time;
      const c = v.hitC();
      FX.burst(c.x + rnd(-0.6, 0.6), c.y + rnd(-0.3, 0.4), c.z + rnd(-0.6, 0.6), 3, opts.bullet ? 0xffe0a0 : 0xffa050, 2.6, 0.06, 0.3, { up: 0.8 });
    }
    if (v.hp <= 0) { this.destroyVehicle(v, attacker || v.lastAttacker); return true; }
    return true;
  },

  destroyVehicle(v, attacker) {
    if (!v.alive) return;
    const def = v.def, x = v.pos.x, y = v.pos.y, z = v.pos.z, _vlabel = G.vehicleLabel(v);
    v.alive = false; v.hp = 0; v.respawnT = v._guardBoss ? 1e9 : (G.VEH_RESPAWN_T || 5);
    v.group.visible = false;
    if (v.ring) { v.ring.material.opacity = 0.16; }
    // 大爆炸特效 + 音效
    FX.flash(x, y + 1.4, z, 10.5, 0.45);
    FX.burst(x, y + 1.2, z, 36, 0xffa040, 10.5, 0.2, 0.8, { up: 2.4 });
    FX.burst(x, y + 1.0, z, 18, 0x4a4a4a, 6.5, 0.3, 1.0, { up: 2.0, g: 1.6 });
    FX.smoke(x, y + 2.0, z, 5.2, 4.2);
    // 第 189 批：载具爆炸金属碎片（PC 26 块 / 手机减半；存活 3~5s / 手机 2~3s 后缩小淡出；不参与碰撞与寻路）
    try {
      const _vcols = [0x3a4046, 0x4a5140, 0x5a626a, 0x7d735a, 0x2a2e33];
      if (def.id === 'jeep') _vcols.push(0x6b5a3a, 0x3f4a35);
      if (v.ownerTeam != null && v.ownerTeam >= 0 && G.teamHex) _vcols.push(G.teamHex(v.ownerTeam));
      FX.debrisBurst(x, y + 1.05, z, 22, { colors: _vcols, kind: 'vehicle', restMode: false, lifeMin: this.isTouch ? 2 : 3, lifeMax: this.isTouch ? 3 : 5, sizeMin: 0.34, sizeMax: 0.86, speed: 9.0, upMin: 0.5, upMax: 1.15, spread: 0.85, outMin: 0.4, outMax: 1.05, dust: true, slabChance: 0.4, fade: 0.75 });
      FX.debrisBurst(x, y + 0.75, z, 4, { colors: _vcols, kind: 'vehicle', restMode: false, lifeMin: this.isTouch ? 2 : 3.2, lifeMax: this.isTouch ? 3 : 4.6, sizeMin: 0.9, sizeMax: 1.35, speed: 5.4, upMin: 0.45, upMax: 0.95, spread: 0.55, outMin: 0.3, outMax: 0.75, dust: false, slabChance: 0.75, fade: 0.9 });
    } catch (e) { }
    const pl = this.player;
    const pd = pl ? dist2(pl.pos.x, pl.pos.z, x, z) : 999;
    if (pd < 600) sfx('vehBoom', { veh: def.id });
    if (pd < 60) this.shake = Math.max(this.shake, clamp(1 - pd / 60, 0.2, 1) * 0.9);
    const drv = v.driver;
    if (drv) {
      this.exitVehicle(drv, true);
      if (drv.alive) {
        const drvProt = drv.spawnProtect;
        if (!(drvProt > 0)) {
          if (drv.isBot) drv.takeDamage(99999, attacker || null, { weapon: 'veh_boom', explosive: true, dist: 0 });
          else drv.takeDamage(52, attacker || null, { weapon: 'veh_boom', explosive: true, dist: 0 });
        }
      }
    }
    if (attacker && attacker.isPlayer) {
      this.pmScore(120);
      G.UI.medal('💥 击毁 ' + _vlabel + ' +120', 'gold');
      G.S.stats.vehKills = (G.S.stats.vehKills || 0) + 1;
    }
    if (this.mode === 'armor' && pd < 70) G.UI.toast('💥 ' + _vlabel + ' 被摧毁！5 秒后原地刷新');
  },

  pmScore(v) { if (this.player) { this.pMatch.score += v; } },

  respawnVehicle(v) {
    v.alive = true; v.hp = v.maxHp; v.lastHitT = -99; v.driver = null; v.bound = false; v.team = v.ownerTeam;
    v.pos.set(v.spawnX, (v.def.fly && !v.def.vtol) ? v.def.alt : (v.spawnY || 0), v.spawnZ);
    v.air = !!(v.def.fly && !v.def.vtol); v.liftT = 0; v.spoolT = 0; v.landY = null;
    v.rkAmmo = (G.ROCKET_POD ? G.ROCKET_POD.mag : 12); v.rkCd = 0; v.rkReload = 0;
    v.yaw = v.aimYaw = v.spawnYaw; v.aimPitch = 0; v.faceYaw = null;
    v.vel.x = 0; v.vel.z = 0; v.speedNow = 0; v.fireCd = 0.7; v.mainCd = 1.4; v.burstLeft = 0; v.stuckT = 0;
    v.group.visible = true; v.group.position.copy(v.pos); v.group.rotation.set(0, v.yaw, 0);
    if (v.ring) { v.ring.material.opacity = 1; v.ring.scale.set(1.7, 1.7, 1); }
    FX.flash(v.pos.x, v.pos.y + 1.2, v.pos.z, 4.2, 0.32);
    FX.burst(v.pos.x, v.pos.y + 0.6, v.pos.z, 18, v.ownerTeam >= 0 ? G.teamHex(v.ownerTeam) : 0xcfd6dd, 6, 0.07, 0.6, { up: 1.1 });
    const p = this.player;
    if (p && dist2(p.pos.x, p.pos.z, v.pos.x, v.pos.z) < 75 * 75) {
      sfx('vehSpawn', { veh: v.def.id });
      if (p.pos.x !== undefined) G.UI.toast('🔄 ' + G.vehicleLabel(v) + ' 已刷新（停机坪原地重生 · 5 秒）');
    }
  },

  /* ---------------- 可破坏建筑 / 树木 ---------------- */
  damageDestructibles(x, y, z, radius, dmg, owner, opts) {
    const list = this.map && this.map.destructibles; if (!list || !list.length) return;
    opts = opts || {};
    for (const d of list.slice()) {
      if (!d.alive) continue;
      const hw = d.w / 2, hd = d.d / 2;
      const cx = clamp(x, d.x - hw, d.x + hw), cz = clamp(z, d.z - hd, d.z + hd);
      const dist = Math.hypot(x - cx, z - cz);
      const rr = radius * (opts.crush ? 1.0 : 1.0);
      if (dist > rr) continue;
      if (!opts.crush && y > d.h + 2.5) continue;   // 高空爆炸不拆楼
      const fall = 1 - clamp(dist / Math.max(0.2, rr), 0, 1) * 0.68;
      this.damageDestructible(d, dmg * fall, owner, opts);
    }
  },
  damageDestructible(d, dmg, owner, opts) {
    if (!d || !d.alive) return false;
    d.hp -= Math.max(1, dmg); d.hitT = 0.25;
    if (this.time - (d.fxT || -9) > 0.3) {
      d.fxT = this.time;
      const fy = Math.min(d.h * 0.7, 3.2);
      FX.burst(d.x + rnd(-d.w * 0.3, d.w * 0.3), fy, d.z + rnd(-d.d * 0.3, d.d * 0.3), 4, d.kind === 'tree' ? 0x4a6e35 : 0xb7ad9c, 2.6, 0.08, 0.45, { up: 0.9, g: 1.5 });
    }
    if (d.hp <= 0) { this.destroyDestructible(d, owner, opts); return true; }
    return false;
  },
  destroyDestructible(d, owner, opts) {
    if (!d.alive) return;
    d.alive = false; d.hp = 0;
    for (const m of d.meshes) m.visible = false;
    // 注意：必须原地移除碰撞体 —— nav.carve 闭包持有同一个 colliders 数组引用
    const cols = this.map.colliders;
    for (const c of d.cols) { const i = cols.indexOf(c); if (i >= 0) cols.splice(i, 1); }
    if (this.map.nav && this.map.nav.carve) for (const c of d.cols) this.map.nav.carve(c);
    const isTree = d.kind === 'tree';
    const cy = Math.min(d.h * 0.55, 3.4);
    FX.flash(d.x, cy, d.z, isTree ? 2.4 : 4.4, 0.28);
    FX.burst(d.x, cy * 0.7, d.z, isTree ? 14 : 28, isTree ? 0x4a6e35 : 0xb7ad9c, isTree ? 5 : 7.2, 0.16, 0.72, { up: 1.7, g: 1.4 });
    FX.smoke(d.x, cy, d.z, isTree ? 2.2 : 3.8, 3.2);
    // 第 189 批：建筑/树木破坏碎片（墙体屋顶大块 + 断墙底座残骸；落地停留 6~10s 后缩小淡出，手机数量减半；纯视觉）
    try {
      const _dcols = [], _dms = d.meshes || [];
      for (let i = 0; i < _dms.length && _dcols.length < 6; i++) {
        const mm = _dms[i] && _dms[i].material;
        if (mm && mm.color && typeof mm.color.getHex === 'function') { const hx = mm.color.getHex(); if (hx !== 0xffffff && _dcols.indexOf(hx) < 0) _dcols.push(hx); }
      }
      if (isTree) { [0x4a6e35, 0x5f7d3d, 0x3b5a2c, 0x6b5334].forEach(c => { if (_dcols.indexOf(c) < 0) _dcols.push(c); }); }
      else if (d.kind === 'fuel') { [0xb3683a, 0x8a8f96, 0x555c62, 0x3a4046].forEach(c => { if (_dcols.indexOf(c) < 0) _dcols.push(c); }); }
      else { [0x5b6268, 0x8b8f7e, 0x6f7468, 0x9a8b70].forEach(c => { if (_dcols.indexOf(c) < 0) _dcols.push(c); }); }
      const _gy = G.groundY ? G.groundY(this.map, d.x, d.z, d.h * 0.4) : 0;
      const _by = Math.max(_gy, 0.12);
      if (isTree) {
        FX.debrisBurst(d.x, _by + Math.min(d.h * 0.45, 2.3), d.z, 14, { colors: _dcols, kind: 'build', restMode: true, lifeMin: 6, lifeMax: 9, sizeMin: 0.28, sizeMax: 0.72, speed: 4.6, upMin: 0.55, upMax: 1.05, spread: 0.9, outMin: 0.35, outMax: 0.85, dust: true, slabChance: 0.25 });
      } else {
        FX.debrisBurst(d.x, _by + Math.min(d.h * 0.5, 3.2), d.z, 24, { colors: _dcols, kind: 'build', restMode: true, lifeMin: 6, lifeMax: 10, sizeMin: 0.55, sizeMax: 1.25, speed: 6.4, upMin: 0.48, upMax: 1.05, boxW: d.w, boxD: d.d, boxH: Math.min(d.h, 4.2), outMin: 0.55, outMax: 1.1, dust: true, slabChance: 0.5 });
        FX.debrisBurst(d.x, _by + 0.4, d.z, 4, { colors: _dcols, kind: 'build', restMode: true, lifeMin: 8, lifeMax: 10, sizeMin: 1.4, sizeMax: 2.3, speed: 2.2, upMin: 0.5, upMax: 0.95, spread: Math.max(0.8, Math.min(d.w, d.d) * 0.3), outMin: 0.2, outMax: 0.5, dust: false, slabChance: 0.85, fade: 1.3 });
      }
    } catch (e) { }
    const pd = this.player ? dist2(this.player.pos.x, this.player.pos.z, d.x, d.z) : 999;
    if (pd < 48) sfx('break');
    if (pd < 28) this.shake = Math.max(this.shake, 0.32);
    if (owner && owner.isPlayer && owner.alive) {
      this.pmScore(d.score || 15);
      G.UI.medal((isTree ? '🌲 摧毁树木 +' : '🧱 摧毁 ' + d.name + ' +') + (d.score || 15), 'cy');
    }
    if (this.mode === 'armor') G.S.stats.destrKills = (G.S.stats.destrKills || 0) + 1;
    if (d.boom) {
      // 燃料罐殉爆：延迟 0.35 秒二次爆炸（可连锁拆楼 / 炸载具）
      if (!this._chainBooms) this._chainBooms = [];
      this._chainBooms.push({ x: d.x, z: d.z, t: 0.35, r: d.boom.r, dmg: d.boom.dmg, owner: owner || null });
    }
  },

  /* ---------------- 驾驶物理（玩家与人机共用） ---------------- */
  driveVehicle(v, dt, mx, mz, opt) {
    const def = v.def, map = this.map;
    const _vm = (v.driver && v.driver.mods && v.driver.mods.vehicleSpeed) || 1, _vt = (v.driver && v.driver.mods && v.driver.mods.vehicleTurn) || 1;   // 第 104 批：引擎调校 / 转向调校
    let sp = 0;
    if (opt && opt.heading) {
      /* 第 90 批：玩家载具改为车体朝向驾驶（坦克式）——
         参数 mx 为油门（W/↑ = +1 前进，S/↓ = -1 后退，摇杆上下支持模拟量）；
         车头 yaw 只由左右方向输入在 updatePlayerVehicle 中旋转，这里不再让车头自动追速度方向，
         所以倒车保持车头方向、不会掉头「用前进的方式后退」，左右转向也不会产生任何平移。 */
      const thr = clamp(Number(mx) || 0, -1, 1);
      const fx = -Math.sin(v.yaw), fz = -Math.cos(v.yaw);
      const cur = v.vel.x * fx + v.vel.z * fz;                 // 沿车头的有符号速度（负值 = 倒车）
      const target = thr * def.speed * _vm;
      const acc = def.accel * (Math.abs(thr) > 0.05 ? 1 : 1.8);
      const nsp = cur + clamp(target - cur, -acc * dt, acc * dt);
      const latX = v.vel.x - fx * cur, latZ = v.vel.z - fz * cur;   // 转向残留的横向速度快速收敛，避免侧滑
      const latK = Math.max(0, 1 - Math.min(1, dt * 9));
      v.vel.x = fx * nsp + latX * latK; v.vel.z = fz * nsp + latZ * latK;
      sp = Math.hypot(v.vel.x, v.vel.z);
      if (sp < 0.05) { v.vel.x = 0; v.vel.z = 0; sp = 0; }
      // 直升机仅平滑机头到 p.yaw / faceYaw（转向与镜头同步），不做地面那套自动朝速度方向转身
      if (def.fly && v.faceYaw != null) v.yaw += clamp(angDiff(v.yaw, v.faceYaw), -def.turn * _vt * dt, def.turn * _vt * dt);
    } else {
      // 人机 / 自动战斗 / 历史测试接口：mx,mz 仍是世界空间方向向量（行为不变）
      const len = Math.hypot(mx, mz);
      let tvx = 0, tvz = 0;
      if (len > 0.06) { const k = Math.min(1, len) / len; tvx = mx * k * def.speed * _vm; tvz = mz * k * def.speed * _vm; }
      const acc = def.accel * (len > 0.06 ? 1 : 1.8);
      v.vel.x += clamp(tvx - v.vel.x, -acc * dt, acc * dt);
      v.vel.z += clamp(tvz - v.vel.z, -acc * dt, acc * dt);
      sp = Math.hypot(v.vel.x, v.vel.z);
      if (sp < 0.05) { v.vel.x = 0; v.vel.z = 0; }
      // 车体朝向：直升机用 faceYaw（机头对准镜头 / 目标）；地面载具朝行进方向缓慢转身
      let wantYaw = v.yaw;
      if (def.fly) { if (v.faceYaw != null) wantYaw = v.faceYaw; }
      else if (sp > 1.1) wantYaw = Math.atan2(-v.vel.x, -v.vel.z);
      v.yaw += clamp(angDiff(v.yaw, wantYaw), -def.turn * _vt * dt, def.turn * _vt * dt);
    }
    const ox = v.pos.x, oz = v.pos.z;
    let nx = ox + v.vel.x * dt, nz = oz + v.vel.z * dt;
    if (def.fly) {
      const lim = map.size / 2 - 5;
      nx = clamp(nx, -lim, lim); nz = clamp(nz, -lim, lim);
      if (def.vtol) {
        // 第 123 批：垂直起降直升机 —— 登机后先原地旋翼起转 0.55 秒，再平滑爬升到 alt 空中飞行（玩家 / 人机通用）
        v.spoolT = (v.spoolT || 0) + dt;
        if (v.spoolT < 0.55) { nx = ox; nz = oz; v.vel.x = 0; v.vel.z = 0; sp = 0; }
        else v.pos.y = lerp(v.pos.y, def.alt || 10.5, Math.min(1, dt * 0.85));
      } else v.pos.y = lerp(v.pos.y, def.alt || 10.5, Math.min(1, dt * 2.2));
    } else {
      // 第 15 批：载具碾过可破坏树木 / 矮建筑 → 直接撞毁（碰撞体移除后再做碰撞推出）
      if (sp > 2.0 && map.destructibles && map.destructibles.length) {
        const r = def.radius * 0.92;
        for (const d of map.destructibles.slice()) {
          if (!d.alive) continue;
          const dx = clamp(nx, d.x - d.w / 2, d.x + d.w / 2) - nx, dz = clamp(nz, d.z - d.d / 2, d.z + d.d / 2) - nz;
          if (dx * dx + dz * dz > r * r) continue;
          if (d.kind === 'building' && def.id !== 'tank') continue;   // 只有坦克能硬碾建筑
          if (d.kind === 'tree' || d.kind === 'fuel' || def.id === 'tank') {
            const crushDmg = (d.kind === 'tree' ? 140 : 90) * dt * Math.max(2, sp) * 0.4;
            this.damageDestructible(d, crushDmg, v.driver, { crush: true, ownerRef: v.driver });
          }
        }
      }
      let res = collideStep(map, ox, oz, def.radius * 0.8, nx, nz);
      const lim = map.size / 2 - 4;
      res.x = clamp(res.x, -lim, lim); res.z = clamp(res.z, -lim, lim);
      nx = res.x; nz = res.z;
      // 第 123 批：载具实体碰撞 —— 地面载具之间也不能互相穿过（按车身 3 圆推出；升空的直升机 / 战机不挡地面载具）
      const _allV = this.vehicles;
      if (_allV && _allV.length) {
        const _r1 = def.radius * 0.8;
        for (let _it = 0; _it < 2; _it++) {
          for (const ov of _allV) {
            if (ov === v || !ov.alive || !ov.def || !G.vehGrounded(ov)) continue;
            if (Math.abs((ov.pos.y || 0) - 0) > 1.8) continue;
            const rad2 = Math.max(0.9, (ov.def.radius || 2) * 0.82);
            const fx2 = -Math.sin(ov.yaw), fz2 = -Math.cos(ov.yaw);
            for (let s2 = -1; s2 <= 1; s2++) {
              const cx = ov.pos.x + fx2 * rad2 * 0.72 * s2, cz = ov.pos.z + fz2 * rad2 * 0.72 * s2, rr = rad2 + _r1 + 0.12;
              const dx = nx - cx, dz = nz - cz, d2 = dx * dx + dz * dz;
              if (d2 < rr * rr) {
                const d = Math.sqrt(d2) || 0.001, push = rr - d;
                nx += (dx / d) * push; nz += (dz / d) * push;
              }
            }
          }
          nx = clamp(nx, -lim, lim); nz = clamp(nz, -lim, lim);
        }
      }
      // 第 159 批：地面载具随地形起伏（上坡/下坡/桥面/河床），普通平面地图仍为 0
      v.pos.y = (typeof map.terrainY === 'function' && G.groundY) ? G.groundY(map, nx, nz, Math.max(0.5, (v.pos.y || 0) + 0.6)) : 0;
    }
    v.pos.x = nx; v.pos.z = nz;
    // 第 187 批：载具涉水 —— 地面载具进入溪谷山镇河道后受水阻限速至 40%，车身随河床下沉，轮后持续溅起水花
    v._inWater = false;
    if (!def.fly && map.waterY != null && G.waterVisibleAt && G.waterVisibleAt(map, v.pos.x, v.pos.z)) {
      const wy = map.waterY, gy = (typeof map.terrainY === 'function') ? map.terrainY(v.pos.x, v.pos.z) : (v.pos.y || 0);
      if (wy - gy > 0.12 && (v.pos.y || 0) <= wy + 0.25) {
        v._inWater = true;
        const cap = def.speed * 0.40;
        const csp = Math.hypot(v.vel.x, v.vel.z);
        if (csp > cap) { const k = Math.max(cap / csp, 1 - dt * 2.2); v.vel.x *= k; v.vel.z *= k; }
      }
    }
    if (v._inWater) v._splashSfxT = Math.max(0, (v._splashSfxT || 0) - dt); else v._splashSfxT = 0;
    const moved = Math.hypot(nx - ox, nz - oz);
    v.speedNow = moved / Math.max(dt, 1e-4);
    const exp = sp * dt;
    if (exp > 0.02 && moved < exp * 0.22) v.stuckT += dt; else v.stuckT = Math.max(0, v.stuckT - dt * 1.6);
    // 行驶尘烟 / 尾气（靠近玩家才生成，节省性能；涉水时改为车轮水花）
    const pl = this.player;
    if (sp > 2.2 && pl && (!def.fly || true)) {
      const pd = dist2(pl.pos.x, pl.pos.z, v.pos.x, v.pos.z);
      if (pd < 2500) {
        if (!v._inWater) {
          v.fxT = (v.fxT || 0) - dt;
          if (v.fxT <= 0) {
            v.fxT = def.fly ? 0.09 : 0.07;
            const fx0 = v.pos.x + Math.sin(v.yaw) * def.radius * 0.7, fz0 = v.pos.z + Math.cos(v.yaw) * def.radius * 0.7;
            FX.burst(fx0, v.pos.y + (def.fly ? 0.2 : 0.25), fz0, 2, def.fly ? 0x9aa4ad : 0xcfc3a8, 1.3, def.fly ? 0.2 : 0.12, def.fly ? 0.9 : 0.5, { up: def.fly ? -0.6 : 0.5 });
          }
        }
      }
    }
    if (v._inWater && sp > 0.8) {
      const pdw = pl ? dist2(pl.pos.x, pl.pos.z, v.pos.x, v.pos.z) : 0;
      if (pdw < 3600) {
        v.waterFxT = (v.waterFxT || 0) - dt;
        if (v.waterFxT <= 0) {
          v.waterFxT = 0.11;
          const fx0 = -Math.sin(v.yaw), fz0 = -Math.cos(v.yaw);
          const wx0 = v.pos.x - fx0 * def.radius * 0.55, wz0 = v.pos.z - fz0 * def.radius * 0.55;
          const sc = def.id === 'tank' ? 0.95 : (def.id === 'jeep' ? 0.52 : 0.72);
          if (G.waterSplash) G.waterSplash(this, wx0 + rnd(-0.4, 0.4), map.waterY, wz0 + rnd(-0.4, 0.4), sc, { sfx: false });
          FX.burst(v.pos.x + fx0 * def.radius * 0.75 + rnd(-0.5, 0.5), map.waterY + 0.08, v.pos.z + fz0 * def.radius * 0.75 + rnd(-0.5, 0.5), 3, 0xe4f6ff, 1.9 + sp * 0.07, 0.09, 0.42, { up: 0.95, g: 10, floor: map.waterY + 0.02 });
          if (v._splashSfxT <= 0) { v._splashSfxT = 0.34; try { sfx('splash', { spatial: { x: v.pos.x, z: v.pos.z, y: map.waterY + 0.3, maxDist: 55 } }); } catch (e) { } }
        }
      }
    }
  },

  /* 第 185 批：载具 AI 前瞻避障辅助 —— 点/前瞻位置是否被静态障碍、其他地面载具或地图边界挡住（带 0.55×tau 他车速度预测，跟车时不乱变道） */
  aiVehicleBlockedAt(v, x, z, tau) {
    const map = this.map, def = v.def;
    const lim = map.size / 2 - def.radius * 0.8 - 0.8;
    if (Math.abs(x) > lim || Math.abs(z) > lim) return true;
    const rad = def.radius * 0.76;   // 略小于真实碰撞半径 0.8，贴墙沿切线行驶时不会被误判为全堵
    const cols = map.colliders;
    if (cols) {
      for (let i = 0; i < cols.length; i++) {
        const c = cols[i];
        if (c.top < 0.45 || (c.miny || 0) >= 1.9) continue;
        if (colPointHit(c, x, z, rad)) return true;
      }
    }
    const vs = this.vehicles;
    if (vs) {
      const vy = v.pos.y || 0;
      for (let i = 0; i < vs.length; i++) {
        const ov = vs[i];
        if (ov === v || !ov.alive || !ov.def || !G.vehGrounded(ov)) continue;
        if (Math.abs((ov.pos.y || 0) - vy) > 2.0) continue;
        const r2 = Math.max(0.9, (ov.def.radius || 2) * 0.82);
        const k = (tau || 0) * 0.55;
        const px = ov.pos.x + (ov.vel.x || 0) * k, pz = ov.pos.z + (ov.vel.z || 0) * k;
        const fx = -Math.sin(ov.yaw), fz = -Math.cos(ov.yaw);
        const rr = r2 + rad + 0.06;
        for (let s = -1; s <= 1; s++) {
          const cx = px + fx * r2 * 0.72 * s, cz = pz + fz * r2 * 0.72 * s;
          const dx = x - cx, dz = z - cz;
          if (dx * dx + dz * dz < rr * rr) return true;
        }
      }
    }
    return false;
  },
  /* 第 185 批：载具 AI 方向决策 —— 前方畅通直行；被墙/载具挡住时按 12 个候选方向采样选最空的绕行方向，
     约 10Hz 重算（卡住时 18Hz 快速换边脱困）；大角度倒车/绕行自动收油，完全堵死时先刹停再重试 */
  aiVehicleSteer(v, dt, dx, dz, magScale) {
    const def = v.def;
    const l = Math.hypot(dx, dz);
    const ms = magScale == null ? 1 : magScale;
    if (l < 1e-4) { v._aiStuckT = Math.max(0, (v._aiStuckT || 0) - dt * 2.0); v._aiDeadT = Math.max(0, (v._aiDeadT || 0) - dt * 3.0); v._aiSteerT = 0; v._aiMoveCache = null; return { x: 0, z: 0 }; }
    const wantMag = Math.min(1, l) * ms;
    const dxn = dx / l, dzn = dz / l;
    if (def.fly) return { x: dxn * wantMag, z: dzn * wantMag };
    const spNow = v.speedNow || 0;
    if (spNow < 0.6) v._aiStuckT = (v._aiStuckT || 0) + dt;
    else v._aiStuckT = Math.max(0, (v._aiStuckT || 0) - dt * 2.4);
    if (spNow < 0.45) v._aiDeadT = (v._aiDeadT || 0) + dt; else v._aiDeadT = Math.max(0, (v._aiDeadT || 0) - dt * 2.0);   // 持续无法移动计时（完全堵死/楔住时用于弃车，静止刹停时衰减）
    v._aiSteerT = (v._aiSteerT || 0) - dt;
    const cache = v._aiMoveCache;
    const changed = !cache || Math.abs(cache.wx - dxn) + Math.abs(cache.wz - dzn) > 0.6;
    let stuckNow = (spNow < 0.8 && v.stuckT > 0.3) || (v._aiStuckT || 0) > 0.55;
    if (cache && !changed && v._aiSteerT > 0 && !stuckNow) return { x: cache.x * wantMag, z: cache.z * wantMag };
    v._aiSteerT = stuckNow ? 0.055 : (0.085 + Math.random() * 0.02);
    if (stuckNow) {
      // 卡住时快速换边绕行，但每 0.8s 最多换一次，避免左右来回抖动
      if (this.time > (v._aiFlipT || 0)) { v._aiAvoidSide = -(v._aiAvoidSide || 1); v._aiFlipT = this.time + 0.8; }
      v._aiStuckT = 0.12;
    }
    const sp0 = Math.max(3.6, spNow, def.speed * 0.45);
    const look = clamp(def.radius * 2.0 + sp0 * 0.8, 5.0, 19.0);
    const fr = [0.16, 0.32, 0.52, 0.76, 1.0];
    const hitAt = (gx, gz) => {
      let n = 0;
      for (let j = 0; j < fr.length; j++) {
        const ds = fr[j] * look;
        if (this.aiVehicleBlockedAt(v, v.pos.x + gx * ds, v.pos.z + gz * ds, ds / sp0)) n += (j < 2 ? 1.6 : 1);
      }
      return n;
    };
    const fBlock = hitAt(dxn, dzn);
    let chosen = null;
    if (fBlock === 0 && !stuckNow) {
      chosen = { x: dxn, z: dzn, deg: 0, bl: 0 };
    } else {
      const angles = [0, 24, -24, 48, -48, 76, -76, 112, -112, 150, -150, 180];
      const side = v._aiAvoidSide || 0;
      let best = 1e9;
      for (let k = 0; k < angles.length; k++) {
        const deg = angles[k], a = deg * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
        const gx = dxn * ca - dzn * sa, gz = dxn * sa + dzn * ca;
        const bl = k === 0 ? fBlock : hitAt(gx, gz);
        let sc = bl * 100 + Math.abs(deg) * 0.9 + (Math.abs(deg) > 100 ? 26 : 0);
        if (side && deg * side > 0) sc -= 12;
        if (stuckNow && Math.abs(deg) < 48) sc += 35;
        else if (stuckNow && Math.abs(deg) >= 48) sc -= 30;
        if (sc < best) { best = sc; chosen = { x: gx, z: gz, deg, bl }; }
      }
    }
    if (!chosen) chosen = { x: dxn, z: dzn, deg: 0, bl: fBlock };
    if (chosen.bl != null && chosen.bl >= 4) { v._aiSteerT = 0.05; v._aiMoveCache = null; return { x: 0, z: 0 }; }   // 全方向堵死：先刹停，稍后重试
    if (chosen.deg && Math.abs(chosen.deg) >= 20) { v._aiAvoidSide = Math.sign(chosen.deg); v._aiSideKeep = this.time + 1.3; }
    else if (this.time > (v._aiSideKeep || 0)) v._aiAvoidSide = 0;
    const mul = Math.abs(chosen.deg) >= 100 ? 0.85 : 1;   // 大角度绕行 / 倒车时收一点油，车体转得更快
    v._aiMoveCache = { x: chosen.x, z: chosen.z, wx: dxn, wz: dzn };
    return { x: chosen.x * wantMag * mul, z: chosen.z * wantMag * mul };
  },

  /* ============================ 第 86 批：装甲模式智能战斗 · 自动载具 ============================ */
  playerAutoVehicleOn(p) {
    return !!(p && p.alive && (p.smart || p.autoBattle || p.autoPath) && (this.mode === 'armor' || this.mode === 'war') && !this.frozenAI && !this.playerLocked);
  },
  /* 步行时：挑选附近空闲友方载具 → 自动寻路靠过去 → 进入；刚下车躲避期间冷却不再抢车 */
  updatePlayerAutoVehicleScan(dt, p) {
    if (p.vehicle) return;
    if (p.medT > 0) { p._vehWant = null; return; }   // 打针中不抢车
    if ((p._vehAvoidT || 0) > this.time) { p._vehWant = null; return; }
    p._vehScanT = (p._vehScanT == null ? 0.35 : p._vehScanT) - dt;
    let v = p._vehWant;
    if (v && (!v.alive || v.driver || !G.vehBoardable(v) || (v.team !== -1 && v.team !== p.team) || Math.hypot(v.pos.x - p.pos.x, v.pos.z - p.pos.z) > 72)) { p._vehWant = null; v = null; }
    if (v) {
      const dv = Math.hypot(v.pos.x - p.pos.x, v.pos.z - p.pos.z);
      if (dv < 4.4) {   // 第 124 批：载具为实体后角色会被车身挡在 ~3.8m 外，登车判定放宽到 4.4m
        if (this.enterVehicle(p, v)) { p._vehWant = null; p._vehExitT = this.time + 2.0; p.path = null; p.autoGoal = null; p.goalT = 0; p._vehGoal = null; }
        return;
      }
    }
    if (p._vehScanT > 0) return;
    p._vehScanT = 0.85;
    if (v) return;
    let best = null, bsc = 46;
    for (const c of (this.vehicles || [])) {
      if (!c.alive || c.driver || !G.vehBoardable(c)) continue;   // 第 123 批：只抢地面/停放的载具，不追升空中的直升机
      if (c.team !== -1 && c.team !== p.team) continue;
      if (c.hp < c.maxHp * 0.32) continue;
      const d = Math.hypot(c.pos.x - p.pos.x, c.pos.z - p.pos.z);
      if (d > 46) continue;
      // 载具旁有敌人蹲守就先不抢车（避免送人头）
      let hot = false;
      for (const a of this.actors) { if (a.alive && this.isEnemy(p, a) && Math.hypot(a.pos.x - c.pos.x, a.pos.z - c.pos.z) < 7.5) { hot = true; break; } }
      if (hot) continue;
      const sc = d - (c.hp / Math.max(1, c.maxHp)) * 4;
      if (sc < bsc) { bsc = sc; best = c; }
    }
    if (best) { p._vehWant = best; p.goalT = 0; p.arriveT = 0; p.autoGoal = { x: best.pos.x, z: best.pos.z }; p.path = null; p.pathIdx = 0; p.repathT = 0; }
  },
  /* 车内：AI 接管驾驶 / 炮塔瞄准 / 开火；残血、被击中重伤、卡死、步兵贴脸时自动下车并朝反方向躲避 */
  updatePlayerVehicleAI(dt, p, v) {
    const def = v.def;
    let tgt = (p.smartTarget && p.smartTarget.alive) ? p.smartTarget : null;
    if (!tgt) {
      let bd = def.botRange * 1.3;
      const eyeY = v.pos.y + (def.fly ? 0.6 : 2.0);
      for (const o of this.actors) {
        if (!o.alive || !this.isEnemy(p, o)) continue;
        const d = Math.hypot(o.pos.x - v.pos.x, o.pos.z - v.pos.z);
        if (d > bd) continue;
        if (!this.losBetween(v.pos.x, eyeY, v.pos.z, o.pos.x, o.pos.y + 1.25, o.pos.z)) continue;
        bd = d; tgt = o;
      }
    }
    const td = tgt ? Math.hypot(tgt.pos.x - v.pos.x, tgt.pos.z - v.pos.z) : 1e9;
    const hpK = v.hp / Math.max(1, v.maxHp);
    const recentHit = (this.time - (v.lastHitT || -99)) < 1.3;
    const lowHp = hpK < 0.34;
    const hurtBad = recentHit && hpK < 0.62;
    const stuck = v.stuckT > 2.8 || (v._aiDeadT || 0) > 2.4;   // 第 185 批：先由避障脱困，长时间完全无法移动才弃车
    const infantryClose = !def.fly && tgt && !tgt.vehicle && td < 9.5 && hpK < 0.7;
    if (lowHp || hurtBad || stuck || infantryClose) {
      const tx = tgt ? tgt.pos.x : v.pos.x + Math.sin(v.yaw) * 10, tz = tgt ? tgt.pos.z : v.pos.z + Math.cos(v.yaw) * 10;
      this.exitVehicle(p, false, true);
      p._vehWant = null; p._vehAvoidT = this.time + 4.5; p._vehDodgeT = this.time + 2.8; p._vehScanT = 1.2; p._vehExitT = this.time + 2.0;
      const dx = p.pos.x - tx, dz = p.pos.z - tz, dl = Math.hypot(dx, dz) || 1;
      const lim = this.map.size / 2 - 6;
      p.autoGoal = { x: clamp(p.pos.x + dx / dl * 13, -lim, lim), z: clamp(p.pos.z + dz / dl * 13, -lim, lim) };
      p.goalT = 0; p.arriveT = 0; p.path = null; p.pathIdx = 0; p.repathT = 0;
      p._vehExitWhy = lowHp ? '低血量' : hurtBad ? '被击中' : stuck ? '车辆卡住' : '敌人贴近';
      if (G.UI && G.UI.toast) { try { G.UI.toast('🚪 智能战斗：载具危险（' + p._vehExitWhy + '），自动下车躲避'); } catch (e) {} }
      return;
    }
    let mx = 0, mz = 0, aimY = p.yaw, aimP = p.pitch;
    if (tgt && tgt.alive && !this.inEnemyHome(p.team, tgt.pos.x, tgt.pos.z, 0.2)) {
      const dx = tgt.pos.x - v.pos.x, dz = tgt.pos.z - v.pos.z, d = Math.hypot(dx, dz) || 1;
      aimY = dirToYaw(dx, dz);
      const dy = (tgt.pos.y + 1.1) - (v.pos.y + (def.fly ? 0.3 : 1.75));
      aimP = clamp(Math.atan2(dy, d) + 0.015, -0.35, 0.55);
      const pref = def.id === 'mlrs' ? 46 : def.id === 'jet' ? 34 : def.id === 'spaa' ? 30 : def.id === 'tank' ? 27 : def.id === 'heli' ? 22 : def.id === 'apc' ? 19 : def.id === 'jeep' ? 14 : 17;
      if (Math.random() < dt * 0.45) p._vehStrafe = -(p._vehStrafe || 1);
      if (d > pref * 1.22) { mx = dx / d; mz = dz / d; }
      else if (d < pref * 0.5) { mx = -dx / d * 0.85; mz = -dz / d * 0.85; }
      else { mx = (-dz / d) * (p._vehStrafe || 1) * 0.7; mz = (dx / d) * (p._vehStrafe || 1) * 0.7; }
      const ad = Math.abs(angDiff(p.yaw, aimY));
      p.fireHeld = ad < 0.3 && Math.abs(p.pitch - aimP) < 0.22 && d < def.botRange * 1.05;
    } else {
      p._vehGoalT = (p._vehGoalT || 0) - dt;
      if (!p._vehGoal || p._vehGoalT <= 0) {
        p._vehGoalT = 5 + Math.random() * 3;
        const zs = this.map.zones || [];
        const z = zs.length ? choice(zs) : null;
        p._vehGoal = (p.autoGoal && isFinite(p.autoGoal.x)) ? { x: p.autoGoal.x, z: p.autoGoal.z }
          : (z ? { x: z.x + rnd(-12, 12), z: z.z + rnd(-12, 12) } : { x: rnd(-40, 40), z: rnd(-40, 40) });
        // 第 185 批：随机目标点若落在建筑/障碍里，先吸附到最近可通行格，避免 AI 对着墙里的点死顶
        if (this.map.nav && this.map.nav.nearestOpen) { const ng = this.map.nav.nearestOpen(p._vehGoal.x, p._vehGoal.z, 12); if (ng) p._vehGoal = { x: ng.x, z: ng.z }; }
      }
      const dx = p._vehGoal.x - v.pos.x, dz = p._vehGoal.z - v.pos.z, d = Math.hypot(dx, dz) || 1;
      if (d > 6) { mx = dx / d; mz = dz / d; aimY = dirToYaw(dx, dz); aimP = 0; }
      p.fireHeld = false;
    }
    // 第 185 批：统一前瞻避障（墙体 / 其他载具 / 边界）与快速换边脱困，交战时横移后撤同样生效
    { const mv = this.aiVehicleSteer(v, dt, mx, mz); mx = mv.x; mz = mv.z; }
    p.yaw += clamp(angDiff(p.yaw, aimY), -2.4 * dt, 2.4 * dt);
    p.pitch = lerp(p.pitch, aimP, Math.min(1, dt * 2.4));
    p.adsHeld = false;
    v.aimYaw = p.yaw; v.aimPitch = p.pitch;
    v.pManual = false; v.pThrottle = 0; v.pSteer = 0;   // 第 90 批：AI 接管时走世界方向驱动，不套用玩家车体朝向逻辑
    v.pMoveX = mx; v.pMoveZ = mz;
    if (def.fly) v.faceYaw = p.yaw;
  },

  /* ---------------- 玩家驾驶：输入 + 追尾镜头 ---------------- */
  updatePlayerVehicle(dt, p) {
    const v = p.vehicle, def = v.def;
    if (!v.alive) { this.exitVehicle(p, true); return; }
    const locked = this.playerLocked || this.frozenAI;
    // 第 86 批：装甲模式智能战斗 —— AI 接管载具驾驶 / 瞄准 / 开火，并在危险时自动下车躲避
    const autoAI = this.playerAutoVehicleOn(p) && !locked;
    if (autoAI) { this.updatePlayerVehicleAI(dt, p, v); if (!p.vehicle || !v.alive) return; }
    // 第 90 批：玩家载具输入 —— 车体朝向驾驶（W/↑ 前进、S/↓ 后退、A/D 与 ←/→ 只旋转方向，不产生位移）
    let mx = 0, mz = 0;
    if (!autoAI) {
      let th = 0, st = 0;
      if (this.isTouch) {
        // 触屏：左摇杆上下控制前进/后退，左右只控制车头转向（轻推死区 12%）
        const jx = this.input.joyX || 0, jy = this.input.joyY || 0;
        st = Math.abs(jx) > 0.12 ? clamp(jx, -1, 1) : 0;
        th = Math.abs(jy) > 0.12 ? clamp(jy, -1, 1) : 0;
      } else {
        th = ((this.keys['KeyW'] || this.keys['ArrowUp']) ? 1 : 0) - ((this.keys['KeyS'] || this.keys['ArrowDown']) ? 1 : 0);
        st = ((this.keys['KeyD'] || this.keys['ArrowRight']) ? 1 : 0) - ((this.keys['KeyA'] || this.keys['ArrowLeft']) ? 1 : 0);
      }
      if (locked) { th = 0; st = 0; p.fireHeld = false; p.adsHeld = false; }
      // 转向只改变车头与追尾镜头/炮塔朝向；即使原地按左右也只转身不移动
      if (st) {
        const dyaw = st * def.turn * dt * ((p.mods && p.mods.vehicleTurn) || 1);
        v.yaw -= dyaw; p.yaw -= dyaw;
        if (def.fly) { v.faceYaw = p.yaw; }
      }
      v.pManual = true; v.pThrottle = th; v.pSteer = st;
      v.pMoveX = 0; v.pMoveZ = 0;
      mx = th; mz = 0;   // 仅用于下方调试/行为保持（driveVehicle 的 heading 分支只看 mx 油门）
    } else { v.pManual = false; v.pThrottle = 0; v.pSteer = 0; }
    // 第 92 批：载具右键 0.5× 变焦（FOV ×0.5，平滑过渡；不再使用人物 ADS）
    p.adsK = 0; p.adsHeld = false;
    v.zoomK = lerp(v.zoomK || 0, (v.zoomOn && !locked && !autoAI) ? 1 : 0, Math.min(1, dt * 12));
    // 追尾镜头
    const cam = this.camera, baseFov = (G.S.settings.fov || 76) * 1.04;
    cam.fov = lerp(cam.fov, baseFov * (1 - (v.zoomK || 0) * 0.5), Math.min(1, dt * 14));
    cam.updateProjectionMatrix();
    const yaw = p.yaw, pitch = clamp(p.pitch, -0.62, 0.8);
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    // 第 15 批：追尾镜头严格沿「瞄准方向」反向偏移 —— 屏幕中心准星射线 = 载具武器实际射向（所见即所打）
    const fx = -Math.sin(yaw) * cp, fy = sp, fz = -Math.cos(yaw) * cp;
    const dxz = Math.hypot(fx, fz) || 1e-4, hx = fx / dxz, hz = fz / dxz;
    let distC = def.camDist * (1 - (v.zoomK || 0) * 0.08);
    const hC = def.camH * (1 - (v.zoomK || 0) * 0.05);
    const nav = this.map && this.map.nav;
    if (!def.fly && nav && nav.clearXZ) { let guard = 0; while (distC > 4 && guard++ < 20 && !nav.clearXZ(v.pos.x, v.pos.z, v.pos.x - hx * distC, v.pos.z - hz * distC)) distC -= 0.5; }
    const sh = this.shake;
    const ax = v.pos.x, ay = v.pos.y + hC + (def.fly ? 0.4 : 0.6), az = v.pos.z;   // 瞄准锚点
    cam.position.set(
      ax - fx * distC + (sh > 0 ? rnd(-1, 1) * sh * 0.1 : 0),
      ay - fy * distC + (sh > 0 ? rnd(-1, 1) * sh * 0.08 : 0),
      az - fz * distC + (sh > 0 ? rnd(-1, 1) * sh * 0.1 : 0)
    );
    cam.lookAt(ax + fx * 30, ay + fy * 30, az + fz * 30);
    cam.rotation.z = 0;
    this.camSnap = false;
    if (this.viewRoot) this.viewRoot.visible = false;
    if (p.mesh) p.mesh.visible = false;
    G.UI.setScope(false);
    p.bobT += dt;
  },

  /* ---------------- 人机驾驶 AI：自动寻敌 / 智能开火 / 跳车 ---------------- */
  updateBotVehicle(v, dt) {
    const bot = v.driver, def = v.def;
    if (!bot || !bot.alive) return;
    bot.aiT = (bot.aiT || 0) - dt;
    if (bot.aiT <= 0) {
      bot.aiT = rnd(0.22, 0.42);
      let best = null, bd = 1e9;
      const eyeY = v.pos.y + (def.fly ? 0.6 : 2.0);
      for (const o of this.actors) {
        if (o === bot || !o.alive || !this.isEnemy(bot, o)) continue;
        const d = Math.hypot(o.pos.x - v.pos.x, o.pos.z - v.pos.z);
        if (d > def.botRange * 1.25) continue;
        // 优先打敌方载具（威胁大），其次才是步兵
        const score = d - (o.vehicle ? 12 : 0);
        if (score >= bd) continue;
        if (!this.losBetween(v.pos.x, eyeY, v.pos.z, o.pos.x, o.pos.y + 1.25, o.pos.z)) continue;
        bd = score; best = o;
      }
      bot.vehTarget = best; bot.vehDist = bd;
      // 跳车：残血 / 卡住 / 步兵贴脸（地面载具）
      const lowHp = v.hp < v.maxHp * 0.33;
      const stuck = v.stuckT > 2.8 || (v._aiDeadT || 0) > 2.4;
      const enemyClose = !def.fly && best && bd < 8.5 && Math.random() < 0.55;
      if (!v._guardBoss && (lowHp || stuck || enemyClose)) {
        this.exitVehicle(bot, false, true);
        if (lowHp && Math.random() < 0.6) this.queueChat(bot, 'tauntAlly', rnd(0.2, 0.9));
        return;
      }
      // 低血但还在车里：偶尔跟队友/敌人喊话
      if (v.hp < v.maxHp * 0.5 && Math.random() < 0.2) this.queueChat(bot, 'nade', rnd(0.3, 1.2));
    }
    const tgt = bot.vehTarget;
    let mx = 0, mz = 0;
    if (tgt && tgt.alive) {
      const dx = tgt.pos.x - v.pos.x, dz = tgt.pos.z - v.pos.z, d = Math.hypot(dx, dz) || 1;
      let aimY = dirToYaw(dx, dz);
      const dy = (tgt.pos.y + 1.1) - (v.pos.y + (def.fly ? 0.3 : 1.75));
      let aimP = clamp(Math.atan2(dy, d) + 0.015, -0.3, 0.55);
      bot.aimWobbleT = (bot.aimWobbleT || 0) + dt;
      const sk = bot.skill || DIFFS[1];
      const err = (sk.acc || 1) * 0.03;
      aimY += Math.sin(bot.aimWobbleT * 2.1 + bot.humanSeed) * err;
      aimP += Math.sin(bot.aimWobbleT * 2.9 + bot.humanSeed * 1.3) * err * 0.6;
      v.aimYaw += clamp(angDiff(v.aimYaw, aimY), -2.6 * dt, 2.6 * dt);
      v.aimPitch = lerp(v.aimPitch, aimP, Math.min(1, dt * 2.6));
      const pref = def.id === 'mlrs' ? 46 : def.id === 'jet' ? 34 : def.id === 'spaa' ? 30 : def.id === 'tank' ? 27 : def.id === 'heli' ? 22 : def.id === 'apc' ? 19 : def.id === 'jeep' ? 14 : 17;
      if (d > pref * 1.22) { mx = dx / d; mz = dz / d; }
      else if (d < pref * 0.5) { mx = -dx / d * 0.85; mz = -dz / d * 0.85; }
      else {
        bot.vehStrafe = bot.vehStrafe || (Math.random() < 0.5 ? -1 : 1);
        if (Math.random() < dt * 0.45) bot.vehStrafe *= -1;
        mx = (-dz / d) * bot.vehStrafe * 0.75; mz = (dx / d) * bot.vehStrafe * 0.75;
      }
      const ad = Math.abs(angDiff(v.aimYaw, aimY));
      if (ad < 0.3 && d < def.botRange) this.vehicleFire(v, bot, true);
    } else {
      // 巡逻：前往随机据点 / 地图中央
      bot.vehPatrolT = (bot.vehPatrolT || 0) - dt;
      if (!bot.vehPatrol || bot.vehPatrolT <= 0 || Math.hypot(bot.vehPatrol.x - v.pos.x, bot.vehPatrol.z - v.pos.z) < 7) {
        bot.vehPatrolT = rnd(6, 11);
        const zs = this.map.zones || [];
        const z = zs.length ? choice(zs) : null;
        bot.vehPatrol = z ? { x: z.x + rnd(-10, 10), z: z.z + rnd(-10, 10) } : { x: rnd(-40, 40), z: rnd(-40, 40) };
        if (this.map.nav && this.map.nav.nearestOpen) { const ng = this.map.nav.nearestOpen(bot.vehPatrol.x, bot.vehPatrol.z, 12); if (ng) bot.vehPatrol = { x: ng.x, z: ng.z }; }   // 第 185 批：避免巡逻点落在障碍里
      }
      const dx = bot.vehPatrol.x - v.pos.x, dz = bot.vehPatrol.z - v.pos.z, d = Math.hypot(dx, dz) || 1;
      if (d > 5) { mx = dx / d; mz = dz / d; }
      v.aimYaw += clamp(angDiff(v.aimYaw, v.yaw), -1.8 * dt, 1.8 * dt);
      v.aimPitch = lerp(v.aimPitch, 0, Math.min(1, dt * 2));
    }
    // 第 185 批：统一前瞻避障（墙体 / 其他载具 / 边界）与快速换边脱困
    { const mv = this.aiVehicleSteer(v, dt, mx, mz); mx = mv.x; mz = mv.z; }
    if (def.fly) v.faceYaw = (tgt && tgt.alive) ? v.aimYaw : (Math.hypot(mx, mz) > 0.1 ? Math.atan2(-mx, -mz) : v.yaw);
    else v.faceYaw = null;
    v.ctrlX = mx; v.ctrlZ = mz;
    this.driveVehicle(v, dt, mx, mz);
  },

  /* ---------------- 第 92 批：载具武器槽 / 变焦 / 地狱火锁定 ---------------- */
  vehicleWeapons(v) {
    const id = v && v.def && v.def.id;
    const list = (G.VEH_WEAPONS && G.VEH_WEAPONS[id]) || null;
    return list || [{ slot: 1, name: (v && v.def && v.def.wName) || '主武器', short: '主武器' }];
  },
  selectVehicleWeapon(v, slot, silent) {
    if (!v || !v.alive) return false;
    slot = slot | 0;
    const list = this.vehicleWeapons(v);
    const w = list.find(x => x.slot === slot);
    if (!w) {
      if (!silent && G.UI && G.UI.toast) G.UI.toast('本载具可用武器：' + list.map(x => x.slot + ' 号 ' + x.short).join(' / '));
      return false;
    }
    if (v.selWeapon !== slot) {
      v.selWeapon = slot;
      if (slot !== 3) { v.lockTarget = null; v.lockType = null; v.lockT = 0; v.lockProg = 0; v.locked = false; v.lockName = ''; }
      if (!silent && G.UI && G.UI.toast) G.UI.toast('🔫 ' + w.slot + ' 号 · ' + w.name + (w.lock ? '（自动锁定敌方目标）' : ''));
      if (!silent) sfx('ui');
    }
    return true;
  },
  toggleVehicleZoom(v) {
    if (!v || !v.alive) return false;
    v.zoomOn = !v.zoomOn;
    if (G.UI && G.UI.toast && this.isTouch) G.UI.toast(v.zoomOn ? '🔭 0.5× 变焦开启' : '0.5× 变焦关闭');
    sfx('ui');
    return v.zoomOn;
  },
  heliLockInfo(v) {
    if (!v || !v.alive) return null;
    const w = this.vehicleWeapons(v).find(x => x.slot === 3);
    if (!w) return null;
    let target = v.lockTarget || null, kind = v.lockType || '', name = v.lockName || '';
    if (target) {
      if (kind === 'veh') { if (!target.alive) target = null; else name = '敌方 ' + G.vehicleDisplayName(target.def, target.ownerTeam >= 0 ? target.ownerTeam : target.team); }
      else if (!target.alive || target.vehicle) target = null;
      else name = name || target.name || '敌方目标';
    }
    return { weapon: w, active: (v.selWeapon || 1) === 3, target, kind, name: target ? name : '', prog: Math.max(0, Math.min(1, v.lockProg || 0)), locked: !!(v.locked && target), range: v.def.hellfireRange || 170 };
  },
  updateHeliLock(dt, v, p) {
    if (!v || !v.alive) return;
    const _lk = this.vehicleWeapons(v).find(x => x.slot === 3);
    if ((v.def.id !== 'heli' && v.def.id !== 'jet') || !_lk || !p || v.driver !== p || (v.selWeapon || 1) !== 3) {
      v.lockTarget = null; v.lockType = null; v.lockT = 0; v.lockProg = 0; v.locked = false; v.lockName = '';
      return;
    }
    const def = v.def, maxR = def.hellfireRange || 170, lockT = def.hellfireLockT || 0.55;
    const dir = dirFromAngles(v.aimYaw != null ? v.aimYaw : p.yaw, v.aimPitch != null ? v.aimPitch : p.pitch);
    const ox = v.pos.x, oy = v.pos.y + 0.6, oz = v.pos.z;
    const coneCos = Math.cos(0.17), keepCos = Math.cos(0.4);
    const targetInfo = (kind, ref) => {
      if (!ref) return null;
      let cx, cy, cz, name;
      if (kind === 'veh') {
        if (!ref.alive) return null;
        const c = ref.hitC(); cx = c.x; cy = c.y; cz = c.z; name = '敌方 ' + G.vehicleDisplayName(ref.def, ref.ownerTeam >= 0 ? ref.ownerTeam : ref.team);
      } else {
        if (!ref.alive || ref.vehicle) return null;
        cx = ref.pos.x; cy = ref.pos.y + 1.15; cz = ref.pos.z; name = ref.name || '敌方目标';
      }
      const dx = cx - ox, dy = cy - oy, dz = cz - oz, d = Math.hypot(dx, dy, dz) || 1e-4;
      if (d > maxR + 12) return null;
      const dot = (dx * dir.x + dy * dir.y + dz * dir.z) / d;
      if (this.losBetween && !this.losBetween(ox, oy, oz, cx, cy, cz)) return null;
      return { kind, ref, name, dist: d, dot, score: (1 - dot) * 100 + d * 0.03 - (kind === 'veh' ? 8 : 0) };
    };
    // 已锁定：只要目标仍在保持锥 / 距离内且可见，就保持锁定（不因旁边出现新目标而抖动）
    if (v.locked && v.lockTarget) {
      const cur = targetInfo(v.lockType, v.lockTarget);
      if (cur && cur.dot >= keepCos && cur.dist <= maxR * 1.25) {
        v.lockName = cur.name; v.lockT = lockT; v.lockProg = 1;
        return;
      }
      v.locked = false; v.lockT = lockT * 0.45; v.lockProg = 0.45;
      if (!cur) { v.lockTarget = null; v.lockType = null; v.lockName = ''; v.lockT = 0; v.lockProg = 0; }
    }
    let best = null;
    if (p.team != null) {
      for (const vv of (this.vehicles || [])) {
        if (!vv || !vv.alive || vv === v) continue;
        if (!(vv.team >= 0 && vv.team !== p.team)) continue;
        if (vv.driver && vv.driver.team === p.team) continue;
        const cand = targetInfo('veh', vv);
        if (cand && cand.dot >= coneCos && (!best || cand.score < best.score)) best = cand;
      }
      for (const a of (this.actors || [])) {
        if (!a || a === p || !a.alive || a.vehicle) continue;
        if (!this.isEnemy(p, a)) continue;
        const cand = targetInfo('actor', a);
        if (cand && cand.dot >= coneCos && (!best || cand.score < best.score)) best = cand;
      }
    }
    if (best) {
      if (v.lockTarget !== best.ref || v.lockType !== best.kind) {
        v.lockTarget = best.ref; v.lockType = best.kind; v.lockT = 0; v.lockProg = 0; v.locked = false;
      }
      v.lockName = best.name;
      if (!v.locked) {
        v.lockT = (v.lockT || 0) + dt;
        v.lockProg = Math.min(1, v.lockT / lockT);
        if (v.lockProg >= 1) {
          v.locked = true;
          if (this.player === p) { if (G.UI && G.UI.toast) G.UI.toast('🔒 已锁定：' + best.name + (this.isTouch ? ' · 点发射地狱火' : '')); sfx('ui'); }
        }
      } else { v.lockT = lockT; v.lockProg = 1; }
    } else if (!v.locked) {
      v.lockT = Math.max(0, (v.lockT || 0) - dt * 1.6);
      v.lockProg = Math.min(1, v.lockT / lockT);
      if (v.lockProg <= 0.02) { v.lockTarget = null; v.lockType = null; v.lockName = ''; }
    }
  },

  /* ---------------- 载具开火（第 92 批：按槽位独立冷却与弹种） ---------------- */
  vehicleFire(v, actor, isBot, slot) {
    if (!v || !v.alive || !actor || v.driver !== actor) return false;
    const def = v.def;
    // 人机武装直升机：保持旧版「机炮 + 火箭弹」自动连携（无需切槽）；发现敌方载具时用锁定地狱火
    if (isBot && (def.id === 'heli' || def.id === 'jet') && slot == null) {
      let any = false;
      if (v.fireCd <= 0) any = this._vehFireSlot(v, actor, 1, true) || any;
      if (v.mainCd <= 0) any = this._vehFireSlot(v, actor, 2, true) || any;
      const tg = actor.vehTarget;
      if (v.hellfireCd <= 0 && tg && tg.alive) {
        if (tg.vehicle && tg.vehicle.alive && tg.vehicle.team !== actor.team) any = this._vehFireSlot(v, actor, 3, true, { homing: tg.vehicle, homingKind: 'veh' }) || any;
        else if (def.id === 'jet' && !tg.vehicle && Math.hypot(tg.pos.x - v.pos.x, tg.pos.z - v.pos.z) > 30) any = this._vehFireSlot(v, actor, 3, true) || any;
      }
      return any;
    }
    // 第 98 批：人机自行高炮 —— 1 号双联高炮持续扫射，2 号防空导弹对载具 / 远距离目标发射
    if (isBot && def.id === 'spaa' && slot == null) {
      let any = false;
      if (v.fireCd <= 0) any = this._vehFireSlot(v, actor, 1, true) || any;
      const tg = actor.vehTarget;
      if (v.mainCd <= 0 && tg && tg.alive && (tg.vehicle || Math.hypot(tg.pos.x - v.pos.x, tg.pos.z - v.pos.z) > 22)) any = this._vehFireSlot(v, actor, 2, true) || any;
      return any;
    }
    // 人机地面载具：主炮优先；近距离步兵且同轴机枪就绪时切机枪
    if (isBot && slot == null) {
      const tg = actor.vehTarget;
      if (def.mgCd && v.mgCd <= 0 && tg && !tg.vehicle && tg.alive && Math.hypot(tg.pos.x - v.pos.x, tg.pos.z - v.pos.z) < 38) return this._vehFireSlot(v, actor, 2, true);
      return this._vehFireSlot(v, actor, 1, true);
    }
    if (slot == null) slot = (def.id === 'heli' || def.id === 'jet' || def.id === 'spaa' || def.id === 'apc' || def.id === 'tank' || def.id === 'ifv') ? (v.selWeapon || 1) : 1;
    return this._vehFireSlot(v, actor, slot | 0, !!isBot);
  },

  /* 第 105 批：玩家载具准星落点 —— 沿追尾镜头中心射线找首个世界/角色/载具命中点，再从炮口指向该点，保证指哪打哪 */
  vehicleAimPoint(v) {
    const p = this.player, def = v && v.def;
    if (!p || !p.alive || v.driver !== p || !def) return null;
    const pitch = clamp(Number.isFinite(v.aimPitch) ? v.aimPitch : p.pitch, -0.62, 0.8);
    const f = dirFromAngles(v.aimYaw, pitch);
    const k = 1 - ((v.zoomK || 0) * 0.05);
    const anchor = { x: v.pos.x, y: v.pos.y + def.camH * k + (def.fly ? 0.4 : 0.6), z: v.pos.z };
    let bestT = 280;
    const wh = (G.rayWorld && this.map && this.map.colliders) ? G.rayWorld(this.map.colliders, anchor, f, bestT) : null;
    if (wh && wh.t < bestT) bestT = wh.t;
    if (G.rayActor) for (const a of this.actors || []) {
      if (!a || a === p || !a.alive || a.vehicle) continue;
      const h = G.rayActor(anchor, f, a, bestT);
      if (h && h.t < bestT) bestT = h.t;
    }
    if (G.rayVehicle) for (const vv of this.vehicles || []) {
      if (!vv || vv === v || !vv.alive) continue;
      const h = G.rayVehicle(anchor, f, vv, bestT);
      if (h && h.t < bestT) bestT = h.t;
    }
    return { x: anchor.x + f.x * bestT, y: anchor.y + f.y * bestT, z: anchor.z + f.z * bestT };
  },

  _vehFireSlot(v, actor, slot, isBot, fireOpts) {
    const def = v.def;
    const w = this.vehicleWeapons(v).find(x => x.slot === slot);
    if (!w) return false;
    // 每个槽位独立冷却；主炮 / 火箭弹 / 地狱火 / 同轴机枪互不阻塞
    if (slot === 1 && v.fireCd > 0) return false;
    if (slot === 2 && def.mgCd && v.mgCd > 0) return false;
    if (def.id === 'spaa' && slot === 2 && v.mainCd > 0) return false;
    // 第 124 批：武直 / 战机 2 号键改为左键连发火箭巢（12 发弹舱 / 300 发/分 / 打空换弹 4 秒）
    if ((def.id === 'heli' || def.id === 'jet') && slot === 2) {
      if ((v.rkCd || 0) > 0 || (v.rkReload || 0) > 0) return false;
      if (v.rkAmmo == null) v.rkAmmo = G.ROCKET_POD ? G.ROCKET_POD.mag : 12;
      if (v.rkAmmo <= 0) { v.rkReload = (G.ROCKET_POD ? G.ROCKET_POD.reload : 4); return false; }
    }
    if ((def.id === 'heli' || def.id === 'jet') && slot === 3 && (v.hellfireCd || 0) > 0) return false;
    let aimY = v.aimYaw, aimP = v.aimPitch;
    if (isBot) {
      const sk = actor.skill || DIFFS[1];
      const err = (sk.acc || 1) * 1.9 * DEG;
      aimY += rnd(-1, 1) * err; aimP += rnd(-1, 1) * err * 0.55;
    }
    v.group.updateMatrixWorld(true);
    const org = new THREE.Vector3(); v.parts.muzzle.getWorldPosition(org);
    const dir = dirFromAngles(aimY, aimP);
    const aimPoint = (!isBot && actor.isPlayer) ? this.vehicleAimPoint(v) : null;
    const aimAt = (o, fb) => {
      if (!aimPoint) return fb;
      const dx = aimPoint.x - o.x, dy = aimPoint.y - o.y, dz = aimPoint.z - o.z, L = Math.hypot(dx, dy, dz) || 1e-4;
      return { x: dx / L, y: dy / L, z: dz / L };
    };
    const p = this.player;
    const pd = p ? Math.sqrt(dist2(p.pos.x, p.pos.z, v.pos.x, v.pos.z)) : 0;
    const audible = actor.isPlayer || pd < 60;
    const vfx = (G.VEH_SFX && G.VEH_SFX[def.id]) || null;   // 第 85/92 批：每类载具专属开火 / 机枪 / 火箭 / 导弹音
    const spOpt = { spatial: { x: v.pos.x, z: v.pos.z, y: 1.5, maxDist: 95 } };
    let fired = false, big = false;
    if (def.id === 'tank') {
      if (slot === 1) {
        this.spawnVehShot(v, 'shell', org, aimAt(org, dir), def.dmg, def.splash, actor);
        v.fireCd = def.fireCd * (isBot ? rnd(1.25, 1.7) : 1);
        if (audible) sfx(vfx ? vfx.fire : 'tankShot', actor.isPlayer ? undefined : spOpt);
        if (actor.isPlayer) { this.shake = Math.max(this.shake, 0.42); actor.kick = Math.min(0.05, (actor.kick || 0) + 0.03); }
        fired = true; big = true;
      } else if (slot === 2) {
        const o2 = org.clone(); o2.y += 0.45;
        this.spawnVehShot(v, 'racer', o2, aimAt(o2, dir), def.mgDmg || 18, 0, actor, { speed: def.mgSpeed || 150 });
        v.mgCd = (def.mgCd || 0.085) * (isBot ? rnd(1.3, 1.9) : 1);
        if (audible) sfx(vfx && vfx.mg ? vfx.mg : 'vehTankMg', actor.isPlayer ? undefined : spOpt);
        if (actor.isPlayer) this.shake = Math.max(this.shake, 0.03);
        fired = true;
      }
    } else if (def.id === 'ifv') {
      if (slot === 1) {
        this.spawnVehShot(v, 'shell', org, aimAt(org, dir), def.dmg, def.splash, actor);
        v.fireCd = def.fireCd * (isBot ? rnd(1.3, 1.9) : 1);
        if (audible) sfx(vfx ? vfx.fire : 'autocannon', actor.isPlayer ? undefined : spOpt);
        if (actor.isPlayer) this.shake = Math.max(this.shake, 0.08);
        fired = true; big = true;
      } else if (slot === 2) {
        const o2 = org.clone(); o2.y += 0.4;
        this.spawnVehShot(v, 'racer', o2, aimAt(o2, dir), def.mgDmg || 15, 0, actor, { speed: def.mgSpeed || 160 });
        v.mgCd = (def.mgCd || 0.075) * (isBot ? rnd(1.3, 1.9) : 1);
        if (audible) sfx(vfx && vfx.mg ? vfx.mg : 'vehIfvMg', actor.isPlayer ? undefined : spOpt);
        if (actor.isPlayer) this.shake = Math.max(this.shake, 0.025);
        fired = true;
      }
    } else if (def.id === 'jeep') {
      this.spawnVehShot(v, 'racer', org, aimAt(org, dir), def.dmg, 0, actor);
      v.fireCd = def.fireCd * (isBot ? rnd(1.3, 1.8) : 1);
      if (audible) sfx(vfx ? vfx.fire : 'autocannon', actor.isPlayer ? undefined : spOpt);
      if (actor.isPlayer) this.shake = Math.max(this.shake, 0.025);
      fired = true;
    } else if (def.id === 'heli') {
      if (slot === 1) {
        // 1 号：30mm 机炮（racer 弹道，独立冷却 fireCd）
        this.spawnVehShot(v, 'racer', org, aimAt(org, dir), def.dmg, def.splash || 0.9, actor);
        v.fireCd = def.fireCd * (isBot ? rnd(1.3, 1.9) : 1);
        if (audible) sfx(vfx ? vfx.fire : 'autocannon', actor.isPlayer ? undefined : spOpt);
        if (actor.isPlayer) this.shake = Math.max(this.shake, 0.04);
        fired = true;
      } else if (slot === 2) {
        // 2 号：火箭巢连发（第 124 批）—— 左键按住 300 发/分（0.2s/发）左右挂架交替，最多连射 12 发，打空换弹 4 秒
        const pod = G.ROCKET_POD || { mag: 12, interval: 0.2, reload: 4 };
        const side = (v._rocketSide = -(v._rocketSide || 1));
        const o2 = org.clone(); o2.x += Math.cos(aimY) * 0.62 * side; o2.y -= 0.25; o2.z -= Math.sin(aimY) * 0.62 * side;
        const d2 = dirFromAngles(aimY + rnd(-0.02, 0.02), aimP - 0.035);
        this.spawnVehShot(v, 'rocket', o2, aimAt(o2, d2), def.rocketDmg || 95, def.rocketSplash || 4.6, actor, { speed: def.projSpeed, life: 5.2 });
        v.rkAmmo = Math.max(0, (v.rkAmmo == null ? pod.mag : v.rkAmmo) - 1); v.rkCd = pod.interval;
        if (v.rkAmmo <= 0) v.rkReload = pod.reload;
        if (audible) sfx(vfx && vfx.rocket ? vfx.rocket : 'vehRocket', actor.isPlayer ? undefined : spOpt);
        if (actor.isPlayer) this.shake = Math.max(this.shake, 0.12);
        fired = true; big = true;
      } else if (slot === 3) {
        // 3 号：AGM-114 地狱火导弹（锁定后追踪；未锁定可直射）
        let homing = null, homingKind = '';
        if (fireOpts && fireOpts.homing) { homing = fireOpts.homing; homingKind = fireOpts.homingKind || 'veh'; }
        else if (!isBot && v.locked && v.lockTarget) {
          const still = v.lockType === 'veh' ? v.lockTarget.alive : (v.lockTarget.alive && !v.lockTarget.vehicle);
          if (still) { homing = v.lockTarget; homingKind = v.lockType; }
        }
        const o2 = org.clone(); o2.y -= 0.38;
        this.spawnVehShot(v, 'hellfire', o2, aimAt(o2, dir), def.hellfireDmg || 340, def.hellfireSplash || 5.4, actor, {
          speed: 24, maxSpeed: def.hellfireSpeed || 48, accel: 36, life: 8.0, turnRate: 2.9,
          homing, homingKind, vehMul: 1.5, wid: 'hellfire'
        });
        v.hellfireCd = (def.hellfireCd || 4.2) * (isBot ? rnd(1.25, 1.8) : 1);
        if (audible) sfx(vfx && vfx.missile ? vfx.missile : 'vehHeliMissile', actor.isPlayer ? undefined : spOpt);
        if (actor.isPlayer) {
          this.shake = Math.max(this.shake, 0.22);
          if (G.UI && G.UI.toast) G.UI.toast(homing ? '🚀 地狱火已发射 · 追踪锁定目标' : '🚀 地狱火已发射 · 未锁定（直射）');
        }
        fired = true; big = true;
      }
    } else if (def.id === 'apc') {
      // 第 98 批：ZBL-08 轮式步战车 —— 1 号 30mm 机关炮 / 2 号 7.62mm 并列机枪（按槽位独立冷却）
      if (slot === 1) {
        this.spawnVehShot(v, 'shell', org, aimAt(org, dir), def.dmg, def.splash, actor);
        v.fireCd = def.fireCd * (isBot ? rnd(1.25, 1.8) : 1);
        if (audible) sfx(vfx ? vfx.fire : 'autocannon', actor.isPlayer ? undefined : spOpt);
        if (actor.isPlayer) this.shake = Math.max(this.shake, 0.12);
        fired = true; big = true;
      } else if (slot === 2) {
        const o2 = org.clone(); o2.y += 0.4;
        this.spawnVehShot(v, 'racer', o2, aimAt(o2, dir), def.mgDmg || 17, 0, actor, { speed: def.mgSpeed || 165 });
        v.mgCd = (def.mgCd || 0.075) * (isBot ? rnd(1.3, 1.9) : 1);
        if (audible) sfx(vfx && vfx.mg ? vfx.mg : 'vehApcMg', actor.isPlayer ? undefined : spOpt);
        if (actor.isPlayer) this.shake = Math.max(this.shake, 0.03);
        fired = true;
      }
    } else if (def.id === 'spaa') {
      // 第 98 批：PGZ-09 自行高炮 —— 1 号双联 35mm 高射炮（左/右管交替）/ 2 号防空导弹
      if (slot === 1) {
        const side = (v._rocketSide = -(v._rocketSide || 1));
        const o2 = org.clone(); o2.x += Math.cos(aimY) * 0.28 * side; o2.z -= Math.sin(aimY) * 0.28 * side;
        this.spawnVehShot(v, 'racer', o2, aimAt(o2, dir), def.dmg, def.splash || 0, actor, { speed: def.projSpeed || 170 });
        v.fireCd = def.fireCd * (isBot ? rnd(1.25, 1.8) : 1);
        if (audible) sfx(vfx ? vfx.fire : 'vehSpaaFire', actor.isPlayer ? undefined : spOpt);
        if (actor.isPlayer) this.shake = Math.max(this.shake, 0.025);
        fired = true;
      } else if (slot === 2) {
        const o2 = org.clone(); o2.y += 0.35;
        this.spawnVehShot(v, 'rocket', o2, aimAt(o2, dir), def.rocketDmg || 175, def.rocketSplash || 7.2, actor, { speed: def.projSpeed || 102, life: 4.6 });
        v.mainCd = (def.rocketCd || 2.4) * (isBot ? rnd(1.2, 1.7) : 1);
        if (audible) sfx(vfx && vfx.rocket ? vfx.rocket : 'vehSpaaMissile', actor.isPlayer ? undefined : spOpt);
        if (actor.isPlayer) this.shake = Math.max(this.shake, 0.15);
        fired = true; big = true;
      }
    } else if (def.id === 'jet') {
      // 第 98 批：F/A-18 舰载战机 —— 1 号 30mm 机炮 / 2 号空对地火箭弹（双翼交替）/ 3 号可锁定地狱火
      if (slot === 1) {
        const side = (v._gunSide = -(v._gunSide || 1));
        const o2 = org.clone(); o2.x += Math.cos(aimY) * 0.08 * side; o2.z -= Math.sin(aimY) * 0.08 * side;
        this.spawnVehShot(v, 'racer', o2, aimAt(o2, dir), def.dmg, def.splash || 0, actor, { speed: def.projSpeed || 210, life: 0.62 });
        v.fireCd = def.fireCd * (isBot ? rnd(1.25, 1.8) : 1);
        if (audible) sfx(vfx ? vfx.fire : 'vehJetCannon', actor.isPlayer ? undefined : spOpt);
        if (actor.isPlayer) this.shake = Math.max(this.shake, 0.025);
        fired = true;
      } else if (slot === 2) {
        // 2 号：火箭巢连发（第 124 批）—— 左键按住 300 发/分（0.2s/发）双翼交替，最多连射 12 发，打空换弹 4 秒
        const pod = G.ROCKET_POD || { mag: 12, interval: 0.2, reload: 4 };
        const side = (v._rocketSide = -(v._rocketSide || 1));
        const o2 = org.clone(); o2.x += Math.cos(aimY) * 1.94 * side; o2.y -= 0.2; o2.z -= Math.sin(aimY) * 1.94 * side;
        const d2 = dirFromAngles(aimY + rnd(-0.015, 0.015), aimP - 0.025);
        this.spawnVehShot(v, 'rocket', o2, aimAt(o2, d2), def.rocketDmg || 150, def.rocketSplash || 5.6, actor, { speed: def.rocketSpeed || 150, life: 4.8 });
        v.rkAmmo = Math.max(0, (v.rkAmmo == null ? pod.mag : v.rkAmmo) - 1); v.rkCd = pod.interval;
        if (v.rkAmmo <= 0) v.rkReload = pod.reload;
        if (audible) sfx(vfx && vfx.rocket ? vfx.rocket : 'vehJetRocket', actor.isPlayer ? undefined : spOpt);
        if (actor.isPlayer) this.shake = Math.max(this.shake, 0.09);
        fired = true; big = true;
      } else if (slot === 3) {
        let homing = null, homingKind = '';
        if (fireOpts && fireOpts.homing) { homing = fireOpts.homing; homingKind = fireOpts.homingKind || 'veh'; }
        else if (!isBot && v.locked && v.lockTarget) {
          const still = v.lockType === 'veh' ? v.lockTarget.alive : (v.lockTarget.alive && !v.lockTarget.vehicle);
          if (still) { homing = v.lockTarget; homingKind = v.lockType; }
        }
        const side = (v._sidewinderSide = -(v._sidewinderSide || 1));
        const o2 = org.clone(); o2.x += Math.cos(aimY) * 1.94 * side; o2.y -= 0.45; o2.z -= Math.sin(aimY) * 1.94 * side;
        this.spawnVehShot(v, 'hellfire', o2, aimAt(o2, dir), def.hellfireDmg || 340, def.hellfireSplash || 5.4, actor, {
          speed: 46, maxSpeed: def.hellfireSpeed || 62, accel: 36, life: 8.5, turnRate: 2.75,
          homing, homingKind, vehMul: 1.5, wid: 'hellfire'
        });
        v.hellfireCd = (def.hellfireCd || 3.6) * (isBot ? rnd(1.25, 1.8) : 1);
        if (audible) sfx(vfx && vfx.missile ? vfx.missile : 'vehJetMissile', actor.isPlayer ? undefined : spOpt);
        if (actor.isPlayer) {
          this.shake = Math.max(this.shake, 0.18);
          if (G.UI && G.UI.toast) G.UI.toast(homing ? '🚀 空射地狱火已发射 · 追踪锁定目标' : '🚀 空射地狱火已发射 · 未锁定（直射）');
        }
        fired = true; big = true;
      }
    } else if (def.id === 'mlrs') {
      v.burstLeft = def.salvo || 4; v.burstT = 0;
      v.fireCd = def.fireCd + 0.55;
      if (audible) sfx(vfx ? vfx.fire : 'vehRocket', actor.isPlayer ? undefined : spOpt);
      if (actor.isPlayer) this.shake = Math.max(this.shake, 0.2);
      fired = true; big = true;
    }
    if (!fired) return false;
    FX.burst(org.x + dir.x * 0.5, org.y, org.z + dir.z * 0.5, big ? 8 : 3, 0xffc070, big ? 4.6 : 2.2, 0.06, 0.25, { up: 0.5 });
    return true;
  },

  spawnVehShot(v, kind, org, dir, dmg, splash, owner, opts) {
    if (!this.vehShots) this.vehShots = [];
    opts = opts || {};
    const def = v.def;
    const grp = new THREE.Group();
    let mesh;
    if (kind === 'racer') {
      mesh = new THREE.Mesh(UNIT_BOX, new THREE.MeshBasicMaterial({ color: 0xffe08a }));
      mesh.scale.set(0.07, 0.07, 1.1); grp.add(mesh);
    } else if (kind === 'shell') {
      mesh = new THREE.Mesh(UNIT_SPH, new THREE.MeshBasicMaterial({ color: 0xffb050 }));
      mesh.scale.setScalar(0.36); grp.add(mesh);
      const halo = new THREE.Mesh(UNIT_SPH, new THREE.MeshBasicMaterial({ color: 0xffe2a8, transparent: true, opacity: 0.55 }));
      halo.scale.setScalar(0.72); grp.add(halo);
    } else if (kind === 'hellfire') {
      // 第 92 批：地狱火导弹 —— 橄榄绿弹体 + 深色导引头 + 黄环 + 尾翼 + 蓝白尾焰
      mesh = new THREE.Group();
      const body = new THREE.Mesh(UNIT_CYL, mat(0x4d5a3d)); body.rotation.x = Math.PI / 2; body.scale.set(0.17, 0.8, 0.17); mesh.add(body);
      const nose = new THREE.Mesh(UNIT_CONE, mat(0x22282a)); nose.rotation.x = -Math.PI / 2; nose.scale.set(0.18, 0.38, 0.18); nose.position.z = -0.58; mesh.add(nose);
      const band = new THREE.Mesh(UNIT_CYL, new THREE.MeshBasicMaterial({ color: 0xffc84a })); band.rotation.x = Math.PI / 2; band.scale.set(0.185, 0.1, 0.185); band.position.z = -0.18; mesh.add(band);
      for (let k = 0; k < 4; k++) { const fin = new THREE.Mesh(UNIT_BOX, mat(0x2a2e30)); fin.scale.set(0.4, 0.045, 0.24); fin.position.z = 0.62; fin.rotation.z = k * Math.PI / 2; mesh.add(fin); }
      const fl = new THREE.Mesh(UNIT_SPH, new THREE.MeshBasicMaterial({ color: 0x8fe6ff, transparent: true, opacity: 0.92 })); fl.scale.set(0.22, 0.22, 0.88); fl.position.z = 0.88; mesh.add(fl);
      grp.add(mesh);
    } else {
      mesh = new THREE.Group();
      const body = new THREE.Mesh(UNIT_CYL, mat(0x3a4247)); body.rotation.x = Math.PI / 2; body.scale.set(0.18, 0.95, 0.18); mesh.add(body);
      const nose = new THREE.Mesh(UNIT_CONE, mat(0xd6dde3)); nose.rotation.x = -Math.PI / 2; nose.scale.set(0.2, 0.4, 0.2); nose.position.z = -0.66; mesh.add(nose);
      const fl = new THREE.Mesh(UNIT_SPH, new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.92 })); fl.scale.set(0.24, 0.24, 0.7); fl.position.z = 0.7; mesh.add(fl);
      grp.add(mesh);
    }
    grp.position.copy(org);
    grp.lookAt(org.x + dir.x, org.y + dir.y, org.z + dir.z);
    this.fxGroup.add(grp);
    const speed = opts.speed != null ? opts.speed : def.projSpeed;
    const life = opts.life != null ? opts.life : (kind === 'racer' ? 1.15 : (kind === 'rocket' ? 5.2 : 3.2));
    this.vehShots.push({
      kind, pos: org.clone(), dir: new THREE.Vector3(dir.x, dir.y, dir.z), speed, maxSpeed: opts.maxSpeed != null ? opts.maxSpeed : speed, accel: opts.accel || 0,
      dmg, splash, owner, veh: v, team: owner ? owner.team : v.team, t: 0, life, grp, trailT: 0,
      homing: opts.homing || null, homingKind: opts.homingKind || '', vehMul: opts.vehMul != null ? opts.vehMul : 1, turnRate: opts.turnRate || 0, wid: opts.wid || ''
    });
  },

  updateVehShots(dt) {
    const shots = this.vehShots; if (!shots || !shots.length) return;
    const p = this.player, cols = this.map.colliders, lim = this.map.size / 2 - 1.2;
    for (let i = shots.length - 1; i >= 0; i--) {
      const sh = shots[i]; sh.t += dt;
      const kind = sh.kind, v = sh.veh, owner = sh.owner;
      // 第 92 批：地狱火追踪 —— 每帧向锁定目标缓慢转向（turnRate 弧度/秒）并加速到 maxSpeed；目标失效后直飞
      if (sh.homing && sh.turnRate > 0) {
        const ref = sh.homing; let tx = 0, ty = 0, tz = 0, ok = false;
        if (sh.homingKind === 'veh') { if (ref && ref.alive) { const c = ref.hitC(); tx = c.x; ty = c.y; tz = c.z; ok = true; } }
        else if (ref && ref.alive && !ref.vehicle) { tx = ref.pos.x; ty = ref.pos.y + 1.15; tz = ref.pos.z; ok = true; }
        if (!ok) sh.homing = null;
        else {
          const wx = tx - sh.pos.x, wy = ty - sh.pos.y, wz = tz - sh.pos.z, wl = Math.hypot(wx, wy, wz) || 1e-4;
          const want = new THREE.Vector3(wx / wl, wy / wl, wz / wl);
          const ang = Math.acos(clamp(sh.dir.dot(want), -1, 1));
          if (ang > 1e-4) sh.dir.lerp(want, Math.min(1, (sh.turnRate * dt) / ang)).normalize();
        }
      }
      if (sh.accel && sh.speed < sh.maxSpeed) sh.speed = Math.min(sh.maxSpeed, sh.speed + sh.accel * dt);
      let dead = false, boom = false, bx = sh.pos.x, by = sh.pos.y, bz = sh.pos.z, hitRef = null, hitType = null;
      const stepLen = sh.speed * dt;
      const sub = Math.max(1, Math.ceil(stepLen / (kind === 'racer' ? 4.0 : 1.3)));
      const _wyV = (this.map && this.map.waterY != null) ? this.map.waterY : null;
      for (let s = 0; s < sub && !dead && !boom; s++) {
        const sd = dt / sub;
        const nx = sh.pos.x + sh.dir.x * sh.speed * sd, ny = sh.pos.y + sh.dir.y * sh.speed * sd, nz = sh.pos.z + sh.dir.z * sh.speed * sd;
        // 第 186 批：载具机炮/炮弹/火箭弹打到河面（河面在河床之前）：机炮溅水花，炮弹/火箭炸开水柱
        if (_wyV != null && sh.pos.y > _wyV && ny <= _wyV && G.waterVisibleAt && G.waterVisibleAt(this.map, nx, nz)) {
          bx = nx; by = _wyV; bz = nz;
          if (kind === 'racer') { hitType = 'water'; boom = false; } else { boom = true; hitType = 'water'; }
          break;
        }
        if (ny <= 0.14) { boom = kind !== 'racer'; hitType = 'ground'; hitRef = null; bx = nx; by = 0.2; bz = nz; break; }
        if (Math.abs(nx) > lim || Math.abs(nz) > lim) { boom = kind !== 'racer'; hitType = 'wall'; bx = nx; by = Math.max(0.2, ny); bz = nz; break; }
        // 建筑 / 掩体 / 未倒的可破坏物（碰撞体里）
        if (ny < 12) {
          let wallHit = false;
          for (let k = 0; k < cols.length; k++) {
            const c = cols[k]; if (c.top < 0.5) continue;
            if (G.colPointHit(c, nx, nz, 0.16) && ny < c.top + 0.12 && ny > (c.miny || 0) - 0.15) { wallHit = true; break; }
          }
          if (wallHit) { bx = nx; by = Math.max(0.25, ny); bz = nz; hitType = 'wall'; boom = kind !== 'racer'; break; }
        }
        if (kind === 'racer') {
          // 轻武器：直击步兵 / 载具 / 可破坏物
          for (const a of this.actors) {
            if (!a.alive || a === owner || a.vehicle) continue;
            if (owner && !this.isEnemy(owner, a)) continue;
            if (Math.abs(a.pos.x - nx) < 0.95 && Math.abs(a.pos.z - nz) < 0.95 && ny > a.pos.y - 0.15 && ny < a.pos.y + 2.15) { hitType = 'actor'; hitRef = a; bx = nx; by = ny; bz = nz; break; }
          }
          if (hitType) break;
          for (const vv of this.vehicles) {
            if (!vv.alive || vv === v || (vv.driver && owner && vv.driver.team === owner.team)) continue;
            const c = vv.hitC(), r2 = vv.def.radius + 0.25;
            const dx = nx - c.x, dy = ny - c.y, dz = nz - c.z;
            if (dx * dx + dy * dy + dz * dz < r2 * r2) { hitType = 'veh'; hitRef = vv; bx = nx; by = ny; bz = nz; break; }
          }
          if (hitType) break;
          const dl = this.map.destructibles;
          if (dl && dl.length) for (const d of dl) {
            if (!d.alive) continue;
            if (nx > d.x - d.w / 2 - 0.25 && nx < d.x + d.w / 2 + 0.25 && nz > d.z - d.d / 2 - 0.25 && nz < d.z + d.d / 2 + 0.25 && ny < d.h + 0.2) { hitType = 'destr'; hitRef = d; bx = nx; by = ny; bz = nz; break; }
          }
          if (hitType) break;
          sh.pos.set(nx, ny, nz);
        } else {
          // 炮弹 / 火箭：直击步兵或载具即爆炸
          for (const a of this.actors) {
            if (!a.alive || a === owner || a.vehicle) continue;
            if (owner && !this.isEnemy(owner, a)) continue;
            const dx = a.pos.x - nx, dz = a.pos.z - nz;
            if (dx * dx + dz * dz < 1.44 && ny > a.pos.y - 0.25 && ny < a.pos.y + 2.25) { boom = true; hitType = 'actor'; hitRef = a; bx = nx; by = ny; bz = nz; break; }
          }
          if (boom) break;
          for (const vv of this.vehicles) {
            if (!vv.alive || vv === v || (vv.driver && owner && vv.driver.team === owner.team)) continue;
            const c = vv.hitC(), r2 = vv.def.radius + 0.5;
            const dx = nx - c.x, dy = ny - c.y, dz = nz - c.z;
            if (dx * dx + dy * dy + dz * dz < r2 * r2) { boom = true; hitType = 'veh'; hitRef = vv; bx = nx; by = ny; bz = nz; break; }
          }
          if (boom) break;
          sh.pos.set(nx, ny, nz);
        }
      }
      // 视觉：朝向 + 拖尾
      sh.grp.position.copy(sh.pos);
      sh.grp.lookAt(sh.pos.x + sh.dir.x, sh.pos.y + sh.dir.y, sh.pos.z + sh.dir.z);
      if (kind !== 'racer') {
        sh.trailT -= dt;
        if (sh.trailT <= 0) {
          if (kind === 'hellfire') {
            sh.trailT = 0.028;
            const pd = p ? dist2(p.pos.x, p.pos.z, sh.pos.x, sh.pos.z) : 0;
            if (pd < 6400) {
              FX.burst(sh.pos.x - sh.dir.x * 0.7, sh.pos.y - sh.dir.y * 0.7, sh.pos.z - sh.dir.z * 0.7, 2, 0xc4ccd2, 0.95, 0.14, 0.42, { up: 0.18, g: -0.04 });
              if (sh.t > 0.05) FX.burst(sh.pos.x - sh.dir.x * 0.95, sh.pos.y - sh.dir.y * 0.95, sh.pos.z - sh.dir.z * 0.95, 1, 0xffa64a, 0.55, 0.1, 0.22, { up: 0.1, g: -0.05 });
            }
          } else {
            sh.trailT = 0.045;
            const pd = p ? dist2(p.pos.x, p.pos.z, sh.pos.x, sh.pos.z) : 0;
            if (pd < 4900) FX.burst(sh.pos.x - sh.dir.x * 0.6, sh.pos.y - sh.dir.y * 0.6, sh.pos.z - sh.dir.z * 0.6, 1, kind === 'rocket' ? 0x9aa4ad : 0xffd08a, 0.5, 0.12, kind === 'rocket' ? 0.55 : 0.3, { up: 0.15, g: -0.15 });
          }
        }
      }
      if (!dead && sh.t > sh.life) { boom = kind !== 'racer'; if (!boom) dead = true; }
      if (hitType === 'actor' || hitType === 'veh' || hitType === 'destr' || hitType === 'wall' || hitType === 'ground' || hitType === 'water' || boom) {
        if (hitType === 'wall' || hitType === 'destr') dead = true;
        if (hitType === 'ground') dead = true;
        // 轻武器命中结算（无爆炸）
        if (kind === 'racer') {
          if (hitType === 'water') {
            if (G.waterSplash) G.waterSplash(this, bx, by, bz, 0.6, { kind: 'bullet', sfx: true });
            this.fxGroup.remove(sh.grp); shots.splice(i, 1); continue;
          }
          if (hitType === 'actor' && hitRef) hitRef.takeDamage(sh.dmg, owner, { weapon: 'veh_' + v.type, dist: sh.t * 40 });
          else if (hitType === 'veh' && hitRef) this.damageVehicle(hitRef, sh.dmg * 0.55, owner, { weapon: 'veh_' + v.type, bullet: true });
          else if (hitType === 'destr' && hitRef) this.damageDestructible(hitRef, sh.dmg * 0.9, owner, { weapon: 'veh_' + v.type });
          if (p && dist2(p.pos.x, p.pos.z, bx, bz) < 3600) FX.burst(bx, by, bz, 3, 0xffe0a0, 2.4, 0.05, 0.26, { up: 0.6 });
          this.fxGroup.remove(sh.grp); shots.splice(i, 1); continue;
        }
        if (boom || hitType) {
          // 爆炸：范围伤害（步兵 / 载具 / 可破坏物）+ 特效
          const _wetB = hitType === 'water' || (_wyV != null && G.waterVisibleAt && G.waterVisibleAt(this.map, bx, bz));
          if (p && dist2(p.pos.x, p.pos.z, bx, bz) < 6400 && !_wetB) {
            if (kind === 'rocket' || kind === 'hellfire') FX.smoke(bx, Math.max(0.4, by), bz, kind === 'hellfire' ? 4.4 : 3.0, kind === 'hellfire' ? 4.6 : 3.4);
          }
          this.explodeAt(bx, Math.max(0.3, by), bz, sh.splash || 4, sh.dmg, owner, 'veh_' + v.type, { explosive: true, destructMul: kind === 'hellfire' ? 2.4 : (kind === 'rocket' ? 2.1 : 1.7), vehMul: kind === 'hellfire' ? (sh.vehMul || 1.5) : 1.0, fx: kind === 'hellfire' ? 1.7 : (kind === 'rocket' ? 1.25 : 1.5) });
        }
        this.fxGroup.remove(sh.grp); shots.splice(i, 1);
      }
    }
  },

  /* ---------------- 每帧载具更新总入口 ---------------- */
  updateVehicles(dt) {
    // 燃料罐殉爆队列
    if (this._chainBooms && this._chainBooms.length) {
      for (let i = this._chainBooms.length - 1; i >= 0; i--) {
        const cb = this._chainBooms[i]; cb.t -= dt;
        if (cb.t <= 0) { this._chainBooms.splice(i, 1); FX.flash(cb.x, 1.4, cb.z, 5.5, 0.3); this.explodeAt(cb.x, 1.2, cb.z, cb.r, cb.dmg, cb.owner, 'veh_boom', { explosive: true, destructMul: 1.8, vehMul: 1.1 }); }
      }
    }
    const vs = this.vehicles; if (!vs || !vs.length) return;
    // 第 19 批：载具距离 LOD（>48m 行程/静止载具切单网格低模）
    if (this.camera) {
      const _cp = this.camera.position;
      for (const v of vs) {
        const ud = v.group && v.group.userData; if (!ud || !ud.lod) continue;
        let far = false;
        if (v.alive) { const dx = v.pos.x - _cp.x, dz = v.pos.z - _cp.z; far = (dx * dx + dz * dz) > 2304; }
        if (far !== !!v._lodFar) {
          v._lodFar = far; ud.lod.visible = far;
          const hi = ud.hi || []; for (let i = 0; i < hi.length; i++) hi[i].visible = !far;
        }
      }
    }
    const p = this.player;
    // 人机寻车 / 上车调度（装甲模式）
    if (this.actors && this.subState === 'playing') {
      for (const a of this.actors) {
        if (!a.isBot) continue;
        if (this.mode === 'guard') continue;   // 第 154 批：守卫战队友不抢车离岗
        if (!a.alive || a.vehicle) { a._climbBot = null; continue; }
        if (a.vehGoal && a.vehGoal.veh) {
          const gv = a.vehGoal.veh;
          if (!gv.alive || gv.driver || !G.vehBoardable(gv) || (gv.team !== -1 && gv.team !== a.team) || this.time > a.vehGoal.until) { a.vehGoal = null; a._goal = null; a._climbBot = null; }
        }
        if (a.vehGoal && a.vehGoal.veh) {
          const gv = a.vehGoal.veh;
          if (a._climbBot && a._climbBot.kind === 'nav') continue;   // 第 156 批：通用分层寻路正在走梯子，交给 updateBot.tickBotClimb 驱动，避免同帧双倍爬升
          const padY = gv.padY || 0;
          const inCombat = a.target && a.target.alive && a.seesTarget && Math.hypot(a.target.pos.x - a.pos.x, a.target.pos.z - a.pos.z) < 24;
          // 第 121 批：目标舰载机在航母甲板（padY>1）—— 人机先走到最近登舰梯，攀爬梯子上到甲板后再去登机
          if (padY > 1 && (a._climbBot != null || a.pos.y < padY - 0.05)) {
            const ladders = this.map.ladders || [];
            let li = -1, ld = 1e9;
            for (let k = 0; k < ladders.length; k++) { const dd = Math.hypot(ladders[k].x - a.pos.x, ladders[k].z - a.pos.z); if (dd < ld) { ld = dd; li = k; } }
            if (li >= 0) {
              const lad = ladders[li];
              if (a._climbBot == null && ld < 1.3) a._climbBot = { i: li };
              if (a._climbBot != null) {
                const l2 = ladders[a._climbBot.i] || lad;
                a.pos.x = l2.x; a.pos.z = l2.z; a.vel.x = 0; a.vel.z = 0; a.speedNow = 0; a.sprinting = false;
                a.pos.y = Math.min(l2.y1, a.pos.y + 4.8 * dt);
                a.onGround = false;
                if (a.pos.y >= l2.y1 - 0.02) { a.pos.set(l2.topX, l2.y1, l2.topZ); a.onGround = true; a._climbBot = null; a.vehGoal.x = gv.spawnX; a.vehGoal.z = gv.spawnZ; a._goal = null; }
                continue;
              } else { a.vehGoal.x = lad.x; a.vehGoal.z = lad.z; a._goal = null; }
            }
          }
          const d = Math.hypot(gv.pos.x - a.pos.x, gv.pos.z - a.pos.z);
          if (d < 4.4 && G.vehBoardable(gv) && Math.abs(a.pos.y - padY) < 1.8 && !inCombat && !this.frozenAI) { if (this.enterVehicle(a, gv)) { a.vehGoal = null; a._goal = null; } }   // 第 124 批：人机登车判定 3.4→4.4（实体车身阻挡半径）
        } else if (this.time >= (a.vehCheckT || 0) && this.time >= (a.vehCd || 0) && !this.frozenAI) {
          a.vehCheckT = this.time + rnd(1.0, 2.0);
          if (Math.random() < 0.62) {
            let bv = null, bs = 1e9;
            for (const v of vs) {
              if (!v.alive || v.driver || !G.vehBoardable(v)) continue;   // 第 123 批：升空中的直升机不可被地面人机选中
              if (v.team !== -1 && v.team !== a.team) continue;
              const d = Math.hypot(v.pos.x - a.pos.x, v.pos.z - a.pos.z);
              if (d > 60) continue;
              const sc = d + (v.team === -1 ? 10 : 0);
              if (sc < bs) { bs = sc; bv = v; }
            }
            const driven = vs.filter(v => v.alive && v.driver).length;
            if (bv && driven < 8) { a.vehGoal = { x: bv.spawnX, z: bv.spawnZ, veh: bv, until: this.time + rnd(9, 16) }; a._goal = null; }
          }
        }
      }
    }
    for (const v of vs) {
      const def = v.def;
      if (!v.alive) {
        if (v._guardBoss) continue;
        v.respawnT -= dt;
        if (v.ring) { const sc = 1 + 0.1 * Math.sin(this.time * 6); v.ring.scale.set(sc, sc, 1); v.ring.rotation.z += dt * 0.9; }
        if (v.respawnT <= 0) this.respawnVehicle(v);
        continue;
      }
      v.hitFlash = Math.max(0, v.hitFlash - dt);
      // 第 112 批：载具受损 10 秒后每秒恢复 5% 最大生命
      if (v.hp < v.maxHp && this.time - (v.lastHitT == null ? -99 : v.lastHitT) >= 10) v.hp = Math.min(v.maxHp, v.hp + v.maxHp * 0.05 * dt);
      v.fireCd = Math.max(0, v.fireCd - dt);
      v.mainCd = Math.max(0, (v.mainCd || 0) - dt);
      v.mgCd = Math.max(0, (v.mgCd || 0) - dt);
      v.hellfireCd = Math.max(0, (v.hellfireCd || 0) - dt);
      // 第 124 批：火箭巢弹舱冷却 / 换弹计时（打空后 4 秒回满 12 发）
      v.rkCd = Math.max(0, (v.rkCd || 0) - dt);
      if (v.rkReload > 0) { v.rkReload -= dt; if (v.rkReload <= 0) { v.rkReload = 0; v.rkAmmo = G.ROCKET_POD ? G.ROCKET_POD.mag : 12; } }
      if (v.driver && (!v.driver.alive || v.driver.vehicle !== v)) v.driver = null;
      const drv = v.driver;
      const pd2 = p ? dist2(p.pos.x, p.pos.z, v.pos.x, v.pos.z) : 1e9;
      const pd = Math.sqrt(pd2);
      const isMine = drv && drv.isPlayer;
      // 引擎 / 旋翼音（节流）
      v.engineT -= dt;
      if (drv && v.engineT <= 0) {
        // 第 85 批：五类载具各自专属引擎 / 旋翼音（G.VEH_SFX），不再共用同一段 engine / heliRotor
        const vfx = (G.VEH_SFX && G.VEH_SFX[def.id]) || null;
        const ename = vfx ? vfx.engine : (def.fly ? 'heliRotor' : 'engine');
        const et = vfx ? vfx.engineT : (def.fly ? 0.52 : 0.3);
        v.engineT = et;
        if (isMine) sfx(ename);
        else if (def.fly ? pd < 80 : (pd < 55 && (Math.abs(v.vel.x) + Math.abs(v.vel.z)) > 0.5)) sfx(ename, { spatial: { x: v.pos.x, z: v.pos.z, y: def.fly ? v.pos.y + 1.5 : 1.0, maxDist: def.fly ? 80 : 55 } });
      }
      if (drv) {
        if (drv.isPlayer) {
          v.aimYaw = drv.yaw; v.aimPitch = drv.pitch;
          if (def.fly) v.faceYaw = drv.yaw;
          if (v.pManual) this.driveVehicle(v, dt, v.pThrottle || 0, 0, { heading: true });
          else this.driveVehicle(v, dt, v.pMoveX || 0, v.pMoveZ || 0);
          // 第 92/98 批：直升机 / 舰载战机 3 号地狱火自动锁定（每帧更新）；其余载具清理锁定残留
          if (def.id === 'heli' || def.id === 'jet') this.updateHeliLock(dt, v, drv);
          else if (v.lockTarget) { v.lockTarget = null; v.lockType = null; v.lockProg = 0; v.locked = false; }
          if (drv.fireHeld && !this.playerLocked) this.vehicleFire(v, drv, false, v.selWeapon || 1);
        } else {
          this.updateBotVehicle(v, dt);
        }
        if (v.driver === drv) {   // 第 15 批：人机跳车后不能再把位置 / 隐藏状态写回，否则刚跳车就被拉回车里
          drv.pos.x = v.pos.x; drv.pos.z = v.pos.z; drv.pos.y = def.fly ? v.pos.y : 0;
          drv.vel.x = v.vel.x; drv.vel.z = v.vel.z; drv.speedNow = v.speedNow;
          drv.yaw = v.aimYaw; drv.pitch = v.aimPitch;
          if (drv.isBot && drv.mesh) drv.mesh.visible = false;
          if (drv.isBot && drv.plate) drv.plate.visible = false;
        }
      } else {
        v.vel.x = lerp(v.vel.x, 0, Math.min(1, dt * 2.2)); v.vel.z = lerp(v.vel.z, 0, Math.min(1, dt * 2.2));
        v.speedNow = 0; v.stuckT = Math.max(0, v.stuckT - dt);
        if (def.fly) {
          if (def.vtol) {
            // 第 123 批：无人驾驶的直升机自动降落并停回地面（航母甲板上的落回甲板 padY）
            if (v.landY == null) v.landY = (v.padY > 1 && Math.hypot(v.pos.x - v.spawnX, v.pos.z - v.spawnZ) < 14) ? v.padY : 0;
            v.pos.y = lerp(v.pos.y, v.landY, Math.min(1, dt * 1.6));
            if (v.pos.y <= v.landY + 0.03) { v.pos.y = v.landY; v.air = false; v.landY = null; v.spoolT = 0; }
          } else v.pos.y = lerp(v.pos.y, def.alt || 10.5, Math.min(1, dt * 1.2));
        }
      }
      // MLRS 齐射逐发发射
      if (v.burstLeft > 0) {
        v.burstT -= dt;
        if (v.burstT <= 0) {
          v.burstT = 0.16; v.burstLeft--;
          v.group.updateMatrixWorld(true);
          const org = new THREE.Vector3(); v.parts.muzzle.getWorldPosition(org);
          let dir;
          if (drv && drv.isPlayer) {
            const ap = this.vehicleAimPoint(v), fb = dirFromAngles(v.aimYaw, v.aimPitch);
            if (ap) { const dx = ap.x - org.x, dy = ap.y - org.y, dz = ap.z - org.z, L = Math.hypot(dx, dy, dz) || 1e-4; dir = { x: dx / L, y: dy / L, z: dz / L }; }
            else dir = fb;
          } else dir = dirFromAngles(v.aimYaw + rnd(-0.075, 0.075), v.aimPitch + 0.12 + rnd(-0.03, 0.035));
          this.spawnVehShot(v, 'rocket', org, dir, def.dmg, def.splash, drv || null);
          const pdn = p ? Math.sqrt(dist2(p.pos.x, p.pos.z, v.pos.x, v.pos.z)) : 0;
          const isP = drv && drv.isPlayer;
          if (isP || pdn < 85) sfx((G.VEH_SFX && G.VEH_SFX.mlrs && G.VEH_SFX.mlrs.rocket) || 'vehRocket', isP ? undefined : { spatial: { x: v.pos.x, z: v.pos.z, y: 1.5, maxDist: 85 } });
          // 第 85 批：MLRS 逐发离架音走专属 vehMlrsRocket（低沉拖尾），与直升机火箭的 vehHeliRocket 区分
          if (drv && drv.isPlayer) this.shake = Math.max(this.shake, 0.14);
        }
      }
      // 视觉同步
      const _vmap = this.map;
      const bob = def.fly ? Math.sin(this.time * 1.7 + v.id) * 0.22 : 0;
      let _visY = v.pos.y + bob;
      if (v.group.rotation.order !== 'YXZ') v.group.rotation.order = 'YXZ';
      if (!def.fly) {
        // 第 187 批：悬挂姿态 —— 按地形前后/左右车轮高度差倾斜车身，并随速度叠加轻微路面颠簸
        let _tp = 0, _tr = 0;
        if (_vmap && typeof _vmap.terrainY === 'function' && G.groundY) {
          const fx = -Math.sin(v.yaw), fz = -Math.cos(v.yaw), rx = Math.cos(v.yaw), rz = -Math.sin(v.yaw);
          const rr = Math.max(1.2, def.radius * 0.72), yy = (v.pos.y || 0) + 0.65;
          const hF = G.groundY(_vmap, v.pos.x + fx * rr, v.pos.z + fz * rr, yy);
          const hB = G.groundY(_vmap, v.pos.x - fx * rr, v.pos.z - fz * rr, yy);
          const hR = G.groundY(_vmap, v.pos.x + rx * rr, v.pos.z + rz * rr, yy);
          const hL = G.groundY(_vmap, v.pos.x - rx * rr, v.pos.z - rz * rr, yy);
          _tp = clamp(Math.atan2(hF - hB, rr * 2), -0.16, 0.16);
          _tr = clamp(Math.atan2(hR - hL, rr * 2), -0.14, 0.14);
        }
        v._tiltP = lerp(v._tiltP || 0, _tp, Math.min(1, dt * 5.5));
        v._tiltR = lerp(v._tiltR || 0, _tr, Math.min(1, dt * 5.5));
        v.group.rotation.x = v._tiltP; v.group.rotation.z = v._tiltR;
        if (v.speedNow > 0.6) _visY += Math.sin(this.time * 12.5 + v.id * 2.7) * 0.018 * Math.min(1, v.speedNow / 6);
      } else {
        v.group.rotation.x = lerp(v.group.rotation.x, 0, Math.min(1, dt * 5));
        v.group.rotation.z = lerp(v.group.rotation.z, 0, Math.min(1, dt * 5));
      }
      v.group.position.set(v.pos.x, _visY, v.pos.z);
      v.group.rotation.y = v.yaw;
      // 第 187 批：直升机低空旋翼下洗气流 —— 水面吹出扩散涟漪与水雾，地面吹起环形尘土
      if (def.fly && def.vtol && v.pos.y < 9 && pd < 3600) {
        v.downFxT = (v.downFxT || 0) - dt;
        if (v.downFxT <= 0) {
          v.downFxT = 0.13;
          if (_vmap && _vmap.waterY != null && G.waterVisibleAt && G.waterVisibleAt(_vmap, v.pos.x, v.pos.z)) {
            const wx0 = v.pos.x + rnd(-1.7, 1.7), wz0 = v.pos.z + rnd(-1.7, 1.7);
            if (FX.ripple) FX.ripple(wx0, _vmap.waterY, wz0, 1.15 + Math.random() * 0.55, 0.75, 0);
            FX.burst(wx0, _vmap.waterY + 0.06, wz0, 2, 0xe0f3ff, 1.2, 0.05, 0.36, { up: 1.5, g: 7, floor: _vmap.waterY + 0.01 });
          } else {
            for (let k = 0; k < 3; k++) {
              const a = rnd(TAU), rr2 = rnd(1.2, 3.2);
              FX.burst(v.pos.x + Math.cos(a) * rr2, (v.pos.y > 4 ? 0.12 : (v.pos.y + 0.1)), v.pos.z + Math.sin(a) * rr2, 1, 0xcfc6b2, 1.6, 0.11, 0.5, { up: 0.3, g: 4.5 });
            }
          }
        }
      }
      if (v.parts) {
        if (v.parts.rotor) v.parts.rotor.rotation.y += dt * (def.id === 'spaa' ? 3.4 : 27);   // 第 98 批：自行高炮搜索雷达慢速旋转，直升机旋翼保持高速
        // 第 98 批：舰载战机高速飞行时双发尾喷蓝橙尾焰
        if (def.id === 'jet') {
          v.trailT = (v.trailT || 0) - dt;
          if (v.trailT <= 0 && drv && v.speedNow > 6 && pd < 72) {
            v.trailT = 0.055;
            const bx = v.pos.x + Math.sin(v.yaw) * 3.1, bz = v.pos.z + Math.cos(v.yaw) * 3.1, by = v.pos.y + 1.48;
            FX.burst(bx + Math.cos(v.yaw) * 0.34, by, bz - Math.sin(v.yaw) * 0.34, 2, 0x7fd8ff, 1.5, 0.05, 0.26, { up: 0.2 });
            FX.burst(bx - Math.cos(v.yaw) * 0.34, by, bz + Math.sin(v.yaw) * 0.34, 2, 0xffa24a, 1.5, 0.05, 0.28, { up: 0.2 });
          }
        }
        if (v.parts.rotor2) v.parts.rotor2.rotation.x += dt * 36;
        G.animateVehicleRoll(v, dt);   // 第 171 批：车轮轮辐/胎纹、Tunguska 链轮与坦克履带齿块随有符号速度正反转
        if (v.parts.turret) {
          const ty = clamp(angDiff(v.yaw, v.aimYaw), -Math.PI, Math.PI);
          // 第 182 批：坦克/步战/APC/防空炮塔只负责左右旋转（rotation.x 恒 0），炮管独立绕耳轴俯仰跟随准星；
          // 炮管朝 -Z，绕 +X 正转 = 炮口上抬，aimPitch>0 为上仰，直接取同号（不能反方向）
          if (v.parts.barrel) {
            v.parts.turret.rotation.y = ty;
            v.parts.turret.rotation.x = 0;
            v.parts.barrel.rotation.x = clamp(v.aimPitch, -0.42, 0.42);
          } else if (def.id === 'heli') { v.parts.turret.rotation.y = clamp(ty, -1.15, 1.15); v.parts.turret.rotation.x = clamp(v.aimPitch, -0.45, 0.45); }
          else if (def.id === 'mlrs') { v.parts.turret.rotation.y = clamp(ty, -0.9, 0.9); v.parts.turret.rotation.x = 0.16 + clamp(v.aimPitch, -0.2, 0.38); }
          else { v.parts.turret.rotation.y = ty; v.parts.turret.rotation.x = clamp(v.aimPitch, -0.42, 0.42); }
        }
      }
      // 受损冒烟 / 残血起火
      if (v.hp < v.maxHp * 0.45) {
        v.dmgFxT -= dt;
        if (v.dmgFxT <= 0) {
          v.dmgFxT = 0.13;
          if (pd < 70) {
            FX.burst(v.pos.x + rnd(-0.7, 0.7), v.pos.y + 1.5, v.pos.z + rnd(-0.7, 0.7), 2, v.hp < v.maxHp * 0.22 ? 0x333333 : 0x6b6b6b, 1.7, 0.2, 0.9, { up: 1.5, g: -0.25 });
            if (v.hp < v.maxHp * 0.22 && Math.random() < 0.45) FX.burst(v.pos.x + rnd(-0.3, 0.3), v.pos.y + 1.2, v.pos.z + rnd(-0.3, 0.3), 2, 0xff8a30, 1.9, 0.1, 0.4, { up: 1.5 });
          }
        }
      }
      // 停机坪圆环：队伍色 + 靠近高亮脉冲（车内隐藏 / 重生转圈）
      if (v.ring) {
        const nearP = p && p.alive && !drv && pd < 5.5;
        const need = !!isMine;
        const sc = 1 + ((need || nearP) ? 0.07 * Math.sin(this.time * 5.2) : 0);
        v.ring.scale.set(sc, sc, 1);
        const want = need ? 0.2 : (nearP ? 0.9 : 0.42);
        v.ring.material.opacity = lerp(v.ring.material.opacity, want, Math.min(1, dt * 6));
        const col = v.team >= 0 ? G.teamHex(v.team) : 0xcfd6dd;
        if (v.ring.userData.col !== col) { v.ring.userData.col = col; v.ring.material.color.setHex(col); }
      }
    }
    // 第 121 批：载具是实体 —— 行驶中的载具把重叠的步行角色（玩家 / 人机）推到车身外
    if (this.actors && G.vehicleResolve) {
      for (const a of this.actors) {
        if (!a.alive || a.vehicle) continue;
        const q = G.vehicleResolve(this, a.pos.x, a.pos.z, 0.45, a);
        if (q.x !== a.pos.x || q.z !== a.pos.z) { a.pos.x = q.x; a.pos.z = q.z; }
      }
    }
  }
});

