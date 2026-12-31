/* 每日任务“最高连杀”类指标：取最大值而不是累加 */
G.setDailyMax = function (metric, val) {
  const d = G.ensureDaily();
  if ((d.counters[metric] || 0) < val) d.counters[metric] = val;
  d.items.forEach(it => { if (it.metric === metric) it.progress = Math.min(it.target, d.counters[metric]); });
};

/* 字母标识牌 */
function makeLetterSprite(text, color) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 96;
  const c = cv.getContext('2d');
  c.beginPath(); c.arc(48, 48, 40, 0, TAU);
  c.fillStyle = 'rgba(8,12,16,0.72)'; c.fill();
  c.lineWidth = 5; c.strokeStyle = color || '#fff'; c.stroke();
  c.font = '900 50px "Arial Black",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillStyle = color || '#fff'; c.fillText(text, 48, 52);
  const tex = new THREE.CanvasTexture(cv);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sp.scale.set(1.1, 1.1, 1);
  return sp;
}
/* ============================ 第 138 批：连杀技能高清贴图材质（程序化 Canvas 高清贴图 + PBR MeshStandardMaterial；失败自动回退纯色 mat） ============================ */
const _STREAK_MAT_CACHE = {};
G._streakMatCache = _STREAK_MAT_CACHE;
G._streakTexInfo = { mats: 0, kinds: {}, fallback: 0 };
G._streakTexFail = false;
function _streakTexSize() {
  try { return ((('ontouchstart' in window) || navigator.maxTouchPoints > 0) && window.matchMedia && window.matchMedia('(pointer: coarse)').matches) ? 256 : 512; } catch (e) { return 256; }
}
function _streakRng(seed) { let s = (seed >>> 0) || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function _streakColorCount(cv) {
  try {
    // 缩小到 40×40 采样统计，避免整张 512² getImageData 卡顿
    const sc = document.createElement('canvas'); sc.width = sc.height = 40;
    const x2 = sc.getContext('2d'); x2.drawImage(cv, 0, 0, 40, 40);
    const d = x2.getImageData(0, 0, 40, 40).data; const set = {}; let n = 0;
    for (let i = 0; i < d.length; i += 4) { const k = ((d[i] >> 3) << 10) | ((d[i + 1] >> 3) << 5) | (d[i + 2] >> 3); if (!set[k]) { set[k] = 1; n++; } }
    return n;
  } catch (e) { return 0; }
}
function _streakDrawTex(kind, color, size) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const c = cv.getContext('2d'); if (!c) throw new Error('no2d');
  const R = _streakRng((color >>> 0) * 2654435761 + kind.length * 977 + kind.charCodeAt(0) * 131 + kind.charCodeAt(kind.length - 1) * 53);
  const ch = (shift, f, a) => { const v = Math.max(0, Math.min(255, Math.round(((color >> shift) & 255) * f))); return a == null ? `rgb(${v},${v},${v})` : `rgba(${v},${v},${v},${a})`; };
  const rgbf = (f, a) => { const r = Math.max(0, Math.min(255, Math.round(((color >> 16) & 255) * f))), g = Math.max(0, Math.min(255, Math.round(((color >> 8) & 255) * f))), b = Math.max(0, Math.min(255, Math.round((color & 255) * f))); return a == null ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${a})`; };
  // 底色：对角渐变 + 高光/暗部
  const g = c.createLinearGradient(0, 0, size, size);
  g.addColorStop(0, rgbf(1.38)); g.addColorStop(0.45, rgbf(1.04)); g.addColorStop(1, rgbf(0.6));
  c.fillStyle = g; c.fillRect(0, 0, size, size);
  // 细颗粒磨损 / 污渍
  for (let i = 0; i < 320; i++) { const x = R() * size, y = R() * size, w = 1 + R() * size * 0.09, h = 1 + R() * 3.5; c.fillStyle = R() < 0.5 ? 'rgba(255,255,255,0.055)' : 'rgba(0,0,0,0.085)'; c.fillRect(x, y, w, h); }
  // 面板接缝（横竖 + 亮边）
  const PN = (kind === 'uav' || kind === 'jet' || kind === 'heli') ? 4 : 3, lw = Math.max(2, size * 0.006);
  for (let i = 1; i < PN; i++) {
    const p = Math.round(size * i / PN);
    c.lineWidth = lw; c.strokeStyle = 'rgba(0,0,0,0.34)'; c.beginPath(); c.moveTo(p, 0); c.lineTo(p, size); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,0.13)'; c.beginPath(); c.moveTo(p + lw, 0); c.lineTo(p + lw, size); c.stroke();
    c.strokeStyle = 'rgba(0,0,0,0.30)'; c.beginPath(); c.moveTo(0, p); c.lineTo(size, p); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,0.11)'; c.beginPath(); c.moveTo(0, p + lw); c.lineTo(size, p + lw); c.stroke();
  }
  // 铆钉
  for (let i = 1; i < PN; i++) {
    const p = Math.round(size * i / PN);
    for (let k = 0; k < 8; k++) { const y = Math.round(size * (k + 0.5) / 8), x = Math.round(size * (k + 0.5) / 8); for (const pt of [[p + lw * 3, y], [x, p + lw * 3]]) { c.fillStyle = 'rgba(255,255,255,0.28)'; c.beginPath(); c.arc(pt[0] - 1, pt[1] - 1, lw * 1.1, 0, 6.3); c.fill(); c.fillStyle = 'rgba(0,0,0,0.38)'; c.beginPath(); c.arc(pt[0] + 1, pt[1] + 1, lw * 1.1, 0, 6.3); c.fill(); } }
  }
  // 划痕
  for (let i = 0; i < 90; i++) {
    const x = R() * size, y = R() * size, a = R() * 6.28, L = 4 + R() * size * 0.09;
    c.strokeStyle = R() < 0.5 ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.22)'; c.lineWidth = 1 + R() * 1.4;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); c.stroke();
  }
  const rect = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  const stripes = (y0, h, c1, c2, step) => { c.save(); c.beginPath(); c.rect(0, y0, size, h); c.clip(); c.fillStyle = c1; c.fillRect(0, y0, size, h); c.fillStyle = c2; for (let x = -h; x < size + h; x += step) { c.beginPath(); c.moveTo(x, y0 + h); c.lineTo(x + step * 0.5, y0 + h); c.lineTo(x + step * 0.5 + h, y0); c.lineTo(x + h, y0); c.closePath(); c.fill(); } c.restore(); };
  const dot = (x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 6.3); c.fill(); };
  if (kind === 'turret' || kind === 'turretBody' || kind === 'turretBase') {
    // 哨戒机枪：上下警示黄黑斜纹 + 散热栅格 + 编号
    stripes(size * 0.40, size * 0.10, '#d8a51e', '#1b1d20', Math.max(10, size * 0.055));
    for (let i = 0; i < 6; i++) rect(size * 0.10 + i * size * 0.055, size * 0.14, size * 0.028, size * 0.2, 'rgba(0,0,0,0.55)');
    rect(size * 0.08, size * 0.08, size * 0.36, size * 0.022, 'rgba(255,255,255,0.28)');
    c.fillStyle = 'rgba(230,235,240,0.75)'; c.font = 'bold ' + Math.round(size * 0.11) + 'px monospace'; c.fillText('S-07', size * 0.62, size * 0.86);
    dot(size * 0.86, size * 0.2, size * 0.045, '#ff5a3a'); dot(size * 0.86, size * 0.2, size * 0.022, '#ffd0a0');
  } else if (kind === 'heli') {
    // 武装直升机：丛林迷彩斑块 + 旋翼警示条 + 排气口
    for (let i = 0; i < 26; i++) { c.fillStyle = i % 3 === 0 ? 'rgba(22,38,26,0.55)' : (i % 3 === 1 ? 'rgba(60,72,44,0.5)' : 'rgba(16,22,18,0.45)'); c.beginPath(); c.ellipse(R() * size, R() * size, size * (0.06 + R() * 0.12), size * (0.035 + R() * 0.06), R() * 3.14, 0, 6.3); c.fill(); }
    stripes(size * 0.86, size * 0.06, '#d8a51e', '#17191c', Math.max(8, size * 0.045));
    for (let i = 0; i < 4; i++) rect(size * 0.1, size * 0.18 + i * size * 0.055, size * 0.28, size * 0.026, 'rgba(0,0,0,0.5)');
    dot(size * 0.84, size * 0.36, size * 0.05, 'rgba(180,40,30,0.85)'); dot(size * 0.84, size * 0.36, size * 0.024, 'rgba(255,220,200,0.9)');
  } else if (kind === 'jet' || kind === 'jetWing') {
    // 战机：灰蓝迷彩斜纹 + 圆形机徽 + 进气道格栅
    for (let i = 0; i < 20; i++) { c.fillStyle = 'rgba(28,38,52,0.42)'; c.beginPath(); c.ellipse(R() * size, R() * size, size * (0.08 + R() * 0.14), size * (0.025 + R() * 0.045), -0.6 + R() * 0.4, 0, 6.3); c.fill(); }
    dot(size * 0.24, size * 0.24, size * 0.105, 'rgba(230,236,240,0.9)'); dot(size * 0.24, size * 0.24, size * 0.075, 'rgba(32,78,150,0.95)'); dot(size * 0.24, size * 0.24, size * 0.032, 'rgba(235,240,245,0.95)');
    stripes(size * 0.78, size * 0.055, '#c8452e', '#e8e8e8', Math.max(8, size * 0.04));
    for (let i = 0; i < 5; i++) rect(size * 0.68, size * 0.14 + i * size * 0.05, size * 0.25, size * 0.024, 'rgba(0,0,0,0.5)');
  } else if (kind === 'uav' || kind === 'uavWing') {
    // 无人侦察机：高空银白 + 蓝色侦察条带 + 太阳能电池格
    for (let i = 0; i < 2; i++) rect(0, size * (0.18 + i * 0.56), size, size * 0.075, 'rgba(38,116,188,0.82)');
    for (let x = 0; x < 6; x++) for (let y = 0; y < 3; y++) rect(size * 0.56 + x * size * 0.06, size * 0.34 + y * size * 0.06, size * 0.05, size * 0.05, 'rgba(18,42,88,0.85)');
    rect(size * 0.06, size * 0.34, size * 0.4, size * 0.02, 'rgba(255,255,255,0.35)');
    c.fillStyle = 'rgba(30,40,55,0.8)'; c.font = 'bold ' + Math.round(size * 0.1) + 'px monospace'; c.fillText('RQ-9', size * 0.08, size * 0.78);
  } else if (kind === 'jammer' || kind === 'jammerWing' || kind === 'jammerDish') {
    // 反侦察干扰机：石墨黑 + 铜色线圈弧纹 + 橙色警示条
    c.strokeStyle = 'rgba(190,122,62,0.75)'; c.lineWidth = Math.max(3, size * 0.012);
    for (let k = 0; k < 6; k++) { c.beginPath(); c.arc(size * 0.5, size * 0.5, size * (0.10 + k * 0.06), 0, 6.3); c.stroke(); }
    stripes(size * 0.08, size * 0.07, '#d8761e', '#101214', Math.max(8, size * 0.045));
    dot(size * 0.86, size * 0.84, size * 0.05, '#ff5a3a'); dot(size * 0.86, size * 0.84, size * 0.024, '#ffd8c0');
  } else if (kind === 'emp') {
    // 电磁脉冲发生器：暗金属 + 青色电容阵列 + 黄色警示三角
    for (let x = 0; x < 4; x++) for (let y = 0; y < 4; y++) { rect(size * 0.12 + x * size * 0.12, size * 0.5 + y * size * 0.1, size * 0.08, size * 0.06, 'rgba(60,200,240,0.75)'); rect(size * 0.12 + x * size * 0.12, size * 0.5 + y * size * 0.1, size * 0.08, size * 0.018, 'rgba(200,250,255,0.85)'); }
    c.fillStyle = '#e8b423'; c.beginPath(); c.moveTo(size * 0.5, size * 0.1); c.lineTo(size * 0.74, size * 0.42); c.lineTo(size * 0.26, size * 0.42); c.closePath(); c.fill();
    c.fillStyle = '#181a1d'; c.font = 'bold ' + Math.round(size * 0.2) + 'px monospace'; c.fillText('!', size * 0.46, size * 0.37);
  } else if (kind === 'drone' || kind === 'droneDark' || kind === 'droneRotor') {
    // 蜂群无人机：碳纤维编织纹 + 发光青色识别条
    for (let i = -size; i < size * 2; i += Math.max(8, size * 0.04)) { c.strokeStyle = 'rgba(255,255,255,0.045)'; c.lineWidth = 2; c.beginPath(); c.moveTo(i, 0); c.lineTo(i + size, size); c.stroke(); c.beginPath(); c.moveTo(i, size); c.lineTo(i + size, 0); c.stroke(); }
    rect(0, size * 0.44, size, size * 0.05, 'rgba(90,220,255,0.85)'); rect(0, size * 0.52, size, size * 0.018, 'rgba(90,220,255,0.4)');
    dot(size * 0.2, size * 0.78, size * 0.035, 'rgba(255,180,70,0.9)');
  } else if (kind === 'mortar' || kind === 'mortarTube') {
    // 迫击炮炮管：哑光军绿 + 散热环 + 热变色斑
    for (let i = 0; i < 8; i++) rect(0, size * (0.08 + i * 0.11), size, size * 0.022, 'rgba(0,0,0,0.45)');
    for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? 'rgba(110,80,40,0.32)' : 'rgba(180,150,90,0.25)'; c.beginPath(); c.ellipse(R() * size, R() * size, size * 0.1, size * 0.05, R() * 3, 0, 6.3); c.fill(); }
    rect(size * 0.08, size * 0.1, size * 0.84, size * 0.025, 'rgba(255,255,255,0.25)');
  } else if (kind === 'shell') {
    // 炮弹：黄铜弹体 + 暗色弹头带 + 拉环
    rect(0, 0, size, size * 0.2, 'rgba(45,42,36,0.85)'); rect(0, size * 0.72, size, size * 0.28, 'rgba(45,42,36,0.85)');
    stripes(size * 0.44, size * 0.1, '#c73c2a', '#e8c56a', Math.max(8, size * 0.045));
    for (let i = 0; i < 4; i++) rect(size * 0.12, size * 0.22 + i * size * 0.045, size * 0.76, size * 0.02, 'rgba(255,255,255,0.22)');
  } else if (kind === 'bomb') {
    // 航弹：军绿弹体 + 黄黑弹带 + 尾翼警示
    stripes(size * 0.16, size * 0.08, '#d8a51e', '#1a1c1e', Math.max(8, size * 0.045));
    stripes(size * 0.62, size * 0.08, '#d8a51e', '#1a1c1e', Math.max(8, size * 0.045));
    for (let i = 0; i < 10; i++) rect(size * 0.05 + i * size * 0.095, size * 0.2, size * 0.05, size * 0.36, 'rgba(0,0,0,0.14)');
    c.fillStyle = 'rgba(230,235,240,0.7)'; c.font = 'bold ' + Math.round(size * 0.09) + 'px monospace'; c.fillText('MK-84', size * 0.2, size * 0.52);
  } else if (kind === 'flamerTank') {
    // 第 142 批：重型喷火器燃料罐 —— 暗红漆面 + 黄黑警示条 + 压力表
    stripes(size * 0.44, size * 0.09, '#d8a51e', '#1a1c1e', Math.max(8, size * 0.05));
    c.fillStyle = 'rgba(255,240,210,0.85)'; c.font = 'bold ' + Math.round(size * 0.12) + 'px monospace'; c.fillText('LPG', size * 0.18, size * 0.3);
    dot(size * 0.78, size * 0.72, size * 0.08, 'rgba(20,22,24,0.85)'); dot(size * 0.78, size * 0.72, size * 0.05, 'rgba(230,235,240,0.85)');
  } else if (kind === 'flamer' || kind === 'flamerNozzle' || kind === 'flamerBase') {
    // 第 142 批：重型喷火器机体 —— 焦黑枪金属 + 燃焰橙红警示条 + 散热孔
    stripes(size * 0.46, size * 0.08, '#e0651e', '#17191c', Math.max(8, size * 0.05));
    for (let i = 0; i < 5; i++) rect(size * 0.14 + i * size * 0.07, size * 0.16, size * 0.035, size * 0.2, 'rgba(0,0,0,0.55)');
    for (let i = 0; i < 14; i++) { c.fillStyle = 'rgba(255,120,40,0.16)'; c.beginPath(); c.ellipse(R() * size, R() * size, size * 0.09, size * 0.03, R() * 3, 0, 6.3); c.fill(); }
  } else if (kind === 'hel iGlass' || kind === 'heliGlass') {
    // 座舱玻璃
    const gg = c.createLinearGradient(0, 0, size, size); gg.addColorStop(0, 'rgba(120,200,240,0.9)'); gg.addColorStop(0.5, 'rgba(22,52,78,0.92)'); gg.addColorStop(1, 'rgba(8,18,28,0.95)');
    c.fillStyle = gg; c.fillRect(0, 0, size, size);
    for (let i = 0; i < 5; i++) { c.strokeStyle = 'rgba(255,255,255,0.2)'; c.lineWidth = Math.max(2, size * 0.01); c.beginPath(); c.moveTo(R() * size, 0); c.lineTo(R() * size, size); c.stroke(); }
    rect(0, size * 0.48, size, size * 0.025, 'rgba(4,10,16,0.85)');
  } else {
    // 通用金属：斜向高光 + 编号条
    for (let i = 0; i < 3; i++) rect(size * 0.1, size * (0.2 + i * 0.22), size * 0.8, size * 0.03, 'rgba(0,0,0,0.35)');
  }
  // 四周暗角，增加体积感
  const vg = c.createRadialGradient(size * 0.5, size * 0.42, size * 0.12, size * 0.5, size * 0.5, size * 0.75);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.3)');
  c.fillStyle = vg; c.fillRect(0, 0, size, size);
  return cv;
}
function streakMat(kind, color, opt) {
  const key = kind + '|' + color + '|' + (opt ? (opt.v || '') : '');
  const cache = G._streakMatCache || (G._streakMatCache = {});
  if (cache[key]) return cache[key];
  let m = null;
  try {
    if (G._streakTexFail) throw new Error('forced_fallback');
    const size = _streakTexSize();
    const cv = _streakDrawTex(kind, color, size);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = size >= 512 ? 8 : 4; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.name = 'streakHD_' + kind; tex.needsUpdate = true;
    const glass = /glass/i.test(kind);
    m = new THREE.MeshStandardMaterial({ map: tex, roughness: glass ? 0.18 : (kind === 'uav' || kind === 'uavWing' ? 0.42 : 0.52), metalness: glass ? 0.55 : 0.74 });
    if (glass) { m.emissive = new THREE.Color(0x163a52); m.emissiveIntensity = 0.55; }
    if (opt && opt.emissive) { m.emissive = new THREE.Color(opt.emissive); m.emissiveIntensity = opt.ei || 0.5; }
    m.__streakHD = true; m.__streakKind = kind;
    const info = G._streakTexInfo || (G._streakTexInfo = { mats: 0, kinds: {}, fallback: 0 });
    info.mats++; info.kinds[kind] = { size: size, colors: _streakColorCount(cv), hd: true };
  } catch (e) {
    m = mat(color);   // 失败自动回退：退回原纯色材质，游戏不受影响
    m.__streakHD = false;
    if (G._streakTexInfo) G._streakTexInfo.fallback = (G._streakTexInfo.fallback || 0) + 1;
  }
  cache[key] = m; return m;
}
G.streakMat = streakMat;
/* 第 138 批：空闲时段分帧预热连杀高清贴图，避免首次放连杀时集中生成造成卡顿 */
G.prewarmStreakMats = function () {
  if (G._prewarmDone) return;
  const list = [
    ['uav', 0xc9d3d8], ['uavWing', 0x8fa0aa], ['uav', 0x23282e], ['jammerWing', 0x3a4048], ['jammer', 0x23282e], ['jammer', 0x3a4048], ['jammerDish', 0xb87333],
    ['drone', 0x2a3238], ['droneDark', 0x151b20], ['droneDark', 0x14181c], ['droneRotor', 0x1a2026],
    ['emp', 0x2c343a], ['mortar', 0x4a5638], ['mortar', 0x3a4046],
    ['turretBase', 0x3a4147], ['turret', 0x2c3238], ['turretBody', 0x4a3a38], ['turretBody', 0x44525c], ['turret', 0x4d5860], ['turretBody', 0x6a5a3a], ['turretBody', 0x1d2328], ['turretBody', 0x14181c],
    ['heli', 0x2c3a33], ['heliGlass', 0x14242c], ['jet', 0x2a3036], ['jetWing', 0x2a3036], ['shell', 0x9a8a5a], ['bomb', 0x4a4f44],
    ['flamer', 0x2d3338], ['flamerTank', 0xb84a2a], ['flamerNozzle', 0x1a1d20], ['flamerBase', 0x3a3f44],
  ];
  let i = 0;
  const idle = (fn) => { if (window.requestIdleCallback) window.requestIdleCallback(fn, { timeout: 800 }); else setTimeout(fn, 30); };
  const step = () => {
    try { if (i < list.length) { streakMat(list[i][0], list[i][1]); i++; } } catch (e) { i = list.length; }
    if (i < list.length) idle(step); else G._prewarmDone = true;
  };
  idle(step);
};
try { setTimeout(() => { try { G.prewarmStreakMats(); } catch (e) {} }, 1800); } catch (e) {}
