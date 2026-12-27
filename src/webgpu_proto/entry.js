/* v96 M5 WebGPU 最小真实原型（独立运行，不影响主游戏 WebGL2 默认后端）
 * 同一 Three.js r157 资源体系：WebGLRenderer 与官方 WebGPURenderer 共用同一场景/几何/贴图/材质/相机/灯光。
 * 真实资产：TaCZ 官方 m4a1（G.TaczCore 解析实际 bundle 几何/贴图/骨骼姿态）+ 沙漠小镇地图片段 + Bot 士兵。
 */
import * as THREE from 'three/webgpu'; // 锁定 Three.js r180 官方 WebGPU 构建（WebGPURenderer + TSL + WebGL2 fallback；与主游戏 r157 经典 WebGL 版本解耦，原型独立运行）
const WebGPURenderer = THREE.WebGPURenderer;

(function () {
  'use strict';
  window.THREE = THREE;
  window.G = window.G || {};
  // 复用正式游戏的 TaCZ 核心解析器（同一份 g8_tacz_core.js 源码）
  try { new Function(window.__TACZ_CORE_SRC__ || '')(); } catch (e) { console.error('[proto] TaczCore load failed', e); }
  const TC = window.G.TaczCore;
  const $ = id => document.getElementById(id);
  const state = { backend: '', ready: false, initErr: '', fallbackReason: '', renderer: null, canvas: null, scene: null, camera: null, gun: null, gunGeo: null, gunClip: null, gunT: 0, bot: null, anim: true, lostInfo: null, lastDevice: null, renderStart: 0, frame: 0, meshes: 0, triangles: 0, textures: 0 };
  const proto = window.__proto = { state, THREE, api: { getStatus, setBackend, benchmark, simulateDeviceLost, renderOnce, probe } };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])); }
  function setHud(html) { const el = $('protoHud'); if (el) el.innerHTML = html; }
  function log(s) { const el = $('protoLog'); if (!el) return; const d = document.createElement('div'); d.textContent = '[' + new Date().toLocaleTimeString() + '] ' + s; el.prepend(d); while (el.children.length > 40) el.removeChild(el.lastChild); }

  /* ---------- 场景资产（同一场景同时给 WebGLRenderer / WebGPURenderer 使用） ---------- */
  function makeCanvasTex(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  }
  function sandTexture() {
    const t = makeCanvasTex(128, 128, (g, w, h) => {
      g.fillStyle = '#c9a874'; g.fillRect(0, 0, w, h);
      let sd = 12345; const rnd = () => (sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296;
      for (let i = 0; i < 1400; i++) { g.fillStyle = 'rgba(' + (130 + rnd() * 70 | 0) + ',' + (100 + rnd() * 50 | 0) + ',' + (55 + rnd() * 40 | 0) + ',' + (0.08 + rnd() * 0.12).toFixed(2) + ')'; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2.6, 1); }
      g.strokeStyle = 'rgba(120,92,55,.16)'; g.lineWidth = 2; for (let y = 18; y < h; y += 36) { g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= w; x += 8) g.lineTo(x, y + Math.sin(x * 0.09 + y) * 3); g.stroke(); }
    });
    t.repeat.set(10, 10); return t;
  }
  function wallTexture() {
    return makeCanvasTex(128, 128, (g, w, h) => {
      g.fillStyle = '#bf9c68'; g.fillRect(0, 0, w, h);
      let sd = 777; const rnd = () => (sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296;
      for (let i = 0; i < 500; i++) { g.fillStyle = 'rgba(' + (90 + rnd() * 80 | 0) + ',' + (66 + rnd() * 55 | 0) + ',' + (32 + rnd() * 35 | 0) + ',' + (0.06 + rnd() * 0.1).toFixed(2) + ')'; g.beginPath(); g.arc(rnd() * w, rnd() * h, 1 + rnd() * 4, 0, 6.3); g.fill(); }
      g.strokeStyle = 'rgba(92,68,38,.26)'; g.lineWidth = 1; for (let y = 0; y < h; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); g.beginPath(); for (let x = 0; x < w; x += 16) { g.moveTo(x + (y / 16 % 2 ? 8 : 0), y); g.lineTo(x + (y / 16 % 2 ? 8 : 0), y + 16); } g.stroke(); }
    });
  }
  function camoTexture(base, dark, light) {
    return makeCanvasTex(64, 64, (g, w, h) => {
      g.fillStyle = base; g.fillRect(0, 0, w, h);
      let sd = 2024; const rnd = () => (sd = (sd * 1103515245 + 12345) >>> 0) / 4294967296;
      for (let i = 0; i < 26; i++) { g.fillStyle = i % 2 ? dark : light; g.beginPath(); const x = rnd() * w, y = rnd() * h; g.ellipse(x, y, 4 + rnd() * 9, 2 + rnd() * 5, rnd() * 3.1, 0, 6.3); g.fill(); }
    });
  }
  function mat(color, opts) { return new THREE.MeshLambertMaterial(Object.assign({ color }, opts || {})); }
  function addBox(parent, wx, hy, dz, color, x, y, z, material) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(wx, hy, dz), material || mat(color));
    m.position.set(x, y, z); parent.add(m); return m;
  }

  /* 地图静态几何：按正式游戏 layDesert（沙漠小镇）街区 16×14 / 墙高 6.5、配色 0xc2a06a / 0x9c7b4f / 木箱 0x8a6b3f 重建的最小地图片段 */
  function buildMapSegment(scene) {
    const grp = new THREE.Group(); grp.name = 'DesertTownSegment';
    const sand = sandTexture();
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(64, 64), mat(0xffffff, { map: sand }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = 0; grp.add(ground);
    const wm = mat(0xffffff, { map: wallTexture() });
    const mud = mat(0x9c7b4f), wall = wm, roof = mat(0x8f7346), wood = mat(0x8a6b3f), dark = mat(0x5e4627), steel = mat(0x8a929a);
    // 后方街区建筑（参考 layDesert blocks 16×14×6.5，留出正面开口便于观察内部）
    addBox(grp, 18, 6.5, 0.8, 0, -1.5, 3.25, -8.4, wall);
    addBox(grp, 0.8, 6.5, 10.5, 0, 8.1, 3.25, -3.4, wall);
    addBox(grp, 0.8, 6.5, 10.5, 0, -11.1, 3.25, -3.4, mud);
    addBox(grp, 18.4, 0.4, 11.2, 0, -1.5, 6.7, -3.3, roof);
    addBox(grp, 18.4, 1.0, 0.4, 0, -1.5, 7.1, -2.2, roof);
    // 门口/窗洞装饰
    addBox(grp, 3.2, 3.6, 0.9, 0, 2.2, 1.8, -8.35, dark);
    addBox(grp, 1.6, 1.2, 0.95, 0, -4.5, 3.4, -8.35, dark);
    // 木箱与沙袋掩体（街道中轴，参考 desertBags / addCrate）
    addBox(grp, 1.6, 1.2, 1.4, 0, -3.8, 0.6, 0.2, wood);
    addBox(grp, 1.2, 1.0, 1.2, 0, -3.9, 1.7, 0.15, wood).rotation.y = 0.15;
    addBox(grp, 1.5, 1.1, 1.3, 0, 3.3, 0.55, -1.4, wood);
    for (let i = 0; i < 4; i++) { const b = addBox(grp, 1.25, 0.46, 0.7, 0, 0.55 + i * 1.28, 0.36 + (i % 2) * 0.42, 1.55, mud); b.rotation.y = 0.05 * (i % 2 ? -1 : 1); }
    for (let i = 0; i < 3; i++) addBox(grp, 1.25, 0.46, 0.7, 0, -8.0 + i * 1.28, 0.36, -1.3, mud);
    // 中央水塔（layDesert addCyl/addCone）
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.2, 5.2, 18), steel); tower.position.set(-6.5, 2.6, -4.4); grp.add(tower);
    const roofCone = new THREE.Mesh(new THREE.ConeGeometry(1.55, 1.3, 18), mat(0x7d6440)); roofCone.position.set(-6.5, 5.85, -4.4); grp.add(roofCone);
    // 远处棕榈树剪影（低模，轻量）
    for (const [px, pz] of [[7.8, -4.2], [-9.5, -2.5]]) {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 3.8, 7), mat(0x6b5132)); trunk.position.set(px, 1.9, pz); grp.add(trunk);
      for (let i = 0; i < 6; i++) { const leaf = addBox(grp, 2.3, 0.12, 0.5, 0, px + Math.cos(i * 1.047) * 0.85, 3.75 + (i % 2) * 0.12, pz + Math.sin(i * 1.047) * 0.85, mat(0x536b2e)); leaf.rotation.y = -i * 1.047; leaf.rotation.z = -0.32; }
    }
    scene.add(grp); return grp;
  }

  /* Bot 角色：按正式士兵比例/军绿迷彩/战术背心/头盔重建的原型角色（正式自定义角色装备与骨骼动画留待后续迁移） */
  function buildBot(scene) {
    const g = new THREE.Group(); g.name = 'BotOperator';
    const clothTex = camoTexture('#5e6a45', '#3c452c', '#7a8455');
    const cloth = mat(0xffffff, { map: clothTex });
    const vest = mat(0x2d3330), plate = mat(0x3d463c), skin = mat(0xc79a76), boot = mat(0x1f2222), helmet = mat(0x4a5439), dark = mat(0x141718);
    // 腿 + 靴
    for (const sx of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.56, 4, 10), cloth); leg.position.set(sx * 0.15, 0.52, 0); g.add(leg);
      addBox(g, 0.23, 0.24, 0.34, 0, sx * 0.15, 0.13, 0.05, boot);
      addBox(g, 0.27, 0.25, 0.2, 0, sx * 0.15, 0.5, 0.06, plate); // 护膝/腿包
    }
    // 躯干、战术背心、前后护板、弹匣包、背包
    addBox(g, 0.56, 0.62, 0.3, 0, 0, 1.13, 0, cloth);
    addBox(g, 0.6, 0.48, 0.36, 0, 0, 1.17, 0.01, vest);
    addBox(g, 0.38, 0.32, 0.06, 0, 0, 1.2, 0.205, plate);
    addBox(g, 0.44, 0.42, 0.18, 0, 0, 1.18, -0.25, mat(0x3a4234));
    for (let i = -1; i <= 1; i++) addBox(g, 0.13, 0.2, 0.1, 0, i * 0.17, 0.96, 0.24, mat(0x262b27));
    addBox(g, 0.52, 0.1, 0.4, 0, 0, 0.84, 0, mat(0x202422)); // 腰带
    // 肩甲
    for (const sx of [-1, 1]) addBox(g, 0.24, 0.15, 0.34, 0, sx * 0.36, 1.39, 0, plate);
    // 手臂：左上臂自然下垂，右臂前抬持枪；前臂迷彩+手套
    const armGeo = new THREE.CapsuleGeometry(0.085, 0.4, 4, 8);
    const lArm = new THREE.Mesh(armGeo, cloth); lArm.position.set(-0.43, 1.08, 0.04); lArm.rotation.z = -0.12; lArm.rotation.x = -0.2; g.add(lArm);
    addBox(g, 0.17, 0.17, 0.2, 0, -0.46, 0.77, 0.11, dark);
    const rUpper = new THREE.Mesh(armGeo, cloth); rUpper.position.set(0.42, 1.25, 0.1); rUpper.rotation.x = -1.0; rUpper.rotation.z = 0.16; g.add(rUpper);
    const rFore = new THREE.Mesh(armGeo, cloth); rFore.position.set(0.34, 1.23, 0.36); rFore.rotation.x = -1.42; rFore.rotation.z = 0.55; g.add(rFore);
    addBox(g, 0.16, 0.16, 0.18, 0, 0.25, 1.18, 0.55, dark);
    addBox(g, 0.15, 0.15, 0.18, 0, 0.26, 1.16, 0.24, dark);
    // 脖颈、头部、五官、头盔、护目镜、耳机
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.1, 0.14, 10), skin); neck.position.set(0, 1.49, 0); g.add(neck);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.155, 16, 12), skin); head.position.set(0, 1.65, 0.01); g.add(head);
    addBox(g, 0.2, 0.055, 0.06, 0, 0, 1.62, 0.15, mat(0x1b2022)); // 护目镜/墨镜
    addBox(g, 0.12, 0.05, 0.04, 0, 0, 1.55, 0.16, mat(0x8f6d55)); // 嘴/面罩阴影
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.19, 16, 12), helmet); helm.scale.set(1, 0.82, 1.06); helm.position.set(0, 1.73, -0.01); g.add(helm);
    addBox(g, 0.32, 0.05, 0.18, 0, 0, 1.78, 0.15, mat(0x343c2a)); // 帽檐/夜视座
    for (const sx of [-1, 1]) addBox(g, 0.05, 0.14, 0.12, 0, sx * 0.19, 1.66, 0, mat(0x222624)); // 战术耳机
    // 敌我识别三点 LED（呼应正式版在暗处的辨识方式）
    for (let i = -1; i <= 1; i++) addBox(g, 0.035, 0.035, 0.02, 0, i * 0.085, 1.33, -0.2, new THREE.MeshBasicMaterial({ color: 0xff3b2f }));
    g.userData.parts = { head, helm };
    scene.add(g); return g;
  }

  function loadGun(scene) {
    if (!TC) throw new Error('G.TaczCore 未加载');
    const el = $('tacz-proto-bundle'); const bundle = JSON.parse(el.textContent);
    const id = Object.keys(bundle.guns || {})[0]; const gdef = bundle.guns[id]; if (!gdef) throw new Error('bundle 内没有枪械');
    // WebGPU 规范要求各向异性采样时 min/mag/mipmap 全为 Linear，而 TaCZ 官方像素风贴图为 Nearest；原型中关闭各向异性以兼容（r157 实验后端与 r180 官方后端均如此）
    const geo = TC.buildGeometry(gdef.model, gdef.texture, { anisotropy: 0 });
    geo.root.name = 'TaCZ_' + id;
    geo.root.traverse(o => { if (o.isMesh) { o.frustumCulled = false; } });
    const clips = gdef.anim && gdef.anim.clips ? gdef.anim.clips : {};
    const clip = clips.idle || clips.static_idle || null;
    if (clip) TC.applyPose(geo, TC.sampleClip(clip, 0), 1);
    // 主展示枪：右下前景，枪口朝左前
    const hero = new THREE.Group(); hero.name = 'HeroGun';
    const scale = (gdef.display && gdef.display.scale) || 0.82;
    geo.root.scale.setScalar(scale);
    hero.add(geo.root);
    hero.position.set(1.12, 1.02, 1.45); hero.rotation.set(0.08, -1.08, 0.06);
    // 自动用包围盒微调中心（避免骨骼模型离轴）
    try { const box = new THREE.Box3().setFromObject(geo.root); const c = box.getCenter(new THREE.Vector3()); geo.root.position.sub(c); } catch (e) {}
    scene.add(hero);
    // Bot 手持同款枪：克隆共享几何/贴图（保持真实比例）
    let botGun = null;
    if (state.bot) {
      botGun = geo.root.clone(true); botGun.scale.setScalar(scale * 0.62); botGun.position.set(0, 0, 0);
      const h = new THREE.Group(); h.name = 'BotGun'; h.add(botGun);
      h.position.set(0.18, 1.13, 0.5); h.rotation.set(0.02, -1.32, -0.02); state.bot.add(h);
      // 以 Bot 空间再校正中心
      try { botGun.position.set(0, 0, 0); const b2 = new THREE.Box3().setFromObject(botGun); const c2 = b2.getCenter(new THREE.Vector3()); botGun.position.sub(c2); } catch (e) {}
    }
    // r157 WGSL 节点构建器对 alphaTest>0 的 Lambert 材质有已知缺陷（lessThanEqual(...).discard 未实现）；原型中枪械贴图本身为不透明 PNG，关闭 alphaTest 以规避（记录为已知迁移边界）
    geo.root.traverse(o => { if (o.isMesh && o.material) { if (o.material.alphaTest) { o.material.alphaTest = 0; o.material.needsUpdate = true; } } });
    state.gun = hero; state.gunGeo = geo; state.gunClip = clip; state.gunId = id;
    return { id, boneCount: Object.keys(geo.boneMap || {}).length || geo.stats.bones || 0, cubes: geo.stats.cubes || 0, meshes: geo.stats.meshes, triangles: geo.stats.triangles, clip: clip ? (clip.name || 'clip') : '', tex: gdef.model.texW + 'x' + gdef.model.texH };
  }

  function buildScene() {
    if (state.scene) return state.scene;
    const scene = new THREE.Scene(); scene.background = new THREE.Color(0x9ec4e0);
    const camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.05, 120);
    camera.position.set(0.25, 1.58, 4.9); camera.lookAt(-0.15, 1.02, -0.5);
    scene.add(new THREE.HemisphereLight(0xdceaff, 0x8a6c49, 1.35));
    const sun = new THREE.DirectionalLight(0xfff1d4, 2.35); sun.position.set(4.5, 7.5, 5.5); scene.add(sun);
    const fill = new THREE.DirectionalLight(0x9fb9ff, 0.45); fill.position.set(-5, 3, 2); scene.add(fill);
    state.scene = scene; state.camera = camera;
    buildMapSegment(scene);
    state.bot = buildBot(scene); state.bot.position.set(-1.1, 0, 0.25); state.bot.rotation.y = 0.26;
    state.gunInfo = loadGun(scene);
    scene.updateMatrixWorld(true);
    // 统计真实场景资产
    let meshes = 0, tris = 0; const mats = new Set(), geos = new Set();
    scene.traverse(o => { if (o.isMesh) { meshes++; geos.add(o.geometry); mats.add(o.material); const g = o.geometry; if (g && g.index) tris += g.index.count / 3; else if (g && g.attributes && g.attributes.position) tris += g.attributes.position.count / 3; } });
    state.meshes = meshes; state.triangles = Math.round(tris); state.materialCount = mats.size; state.geometryCount = geos.size;
    return scene;
  }

  /* ---------- 渲染器创建/切换：销毁旧 context 并新建 canvas（WebGPU 与 WebGL 不共用同一 canvas） ---------- */
  function newCanvas(w, h) {
    const host = $('protoStage'); if (!host) return null;
    if (state.canvas && state.canvas.parentNode) state.canvas.parentNode.removeChild(state.canvas);
    const oldWrap = $('protoCanvasWrap'); if (oldWrap) oldWrap.innerHTML = '';
    const c = document.createElement('canvas'); c.id = 'protoCanvas'; c.width = w; c.height = h; c.style.width = '100%'; c.style.height = '100%'; c.style.display = 'block';
    (oldWrap || host).appendChild(c); state.canvas = c; return c;
  }
  async function initBackend(backend, opts) {
    opts = opts || {}; const w = opts.width || 960, h = opts.height || 540;
    const scene = buildScene(); const cam = state.camera; cam.aspect = w / h; cam.updateProjectionMatrix();
    if (state.renderer) { try { state.renderer.dispose(); } catch (e) {} try { if (state.lostHooked) { state.lostHooked = false; } } catch (e) {} state.renderer = null; }
    const c = newCanvas(w, h);
    state.backend = backend; state.initErr = ''; state.fallbackReason = ''; state.ready = false; state.lostInfo = null;
    const t0 = performance.now();
    if (backend === 'webgpu') {
      let adapter = null;
      try { if (!navigator.gpu) throw new Error('navigator.gpu 不存在（浏览器不支持 WebGPU API）'); adapter = await navigator.gpu.requestAdapter(); if (!adapter) throw new Error('requestAdapter() 返回 null（无可用 GPU 适配器）'); } catch (e) { state.initErr = String(e && e.message || e); throw e; }
      state.adapter = adapter; state.adapterInfo = adapter.info ? { vendor: adapter.info.vendor || '', architecture: adapter.info.architecture || '', device: adapter.info.device || '', description: adapter.info.description || '' } : {};
      const gpuDevice = await adapter.requestDevice();
      state.deviceRequested = true; state.precreatedDevice = gpuDevice;
      const r = new WebGPURenderer({ canvas: c, device: gpuDevice, antialias: true, alpha: false, powerPreference: 'high-performance' });
      await r.init();
      if (!r.backend || !r.backend.isWebGPUBackend) throw new Error('WebGPURenderer 未启用 WebGPU 后端（后端：' + (r.backend && r.backend.constructor && r.backend.constructor.name || 'unknown') + '）');
      r.setPixelRatio(1); r.setSize(w, h, false);
      r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
      state.renderer = r; state.lastDevice = r.backend && r.backend.device ? r.backend.device : null; state.isWebGpuBackend = true;
      state.gpuErrors = [];
      if (state.lastDevice && state.lastDevice.addEventListener) state.lastDevice.addEventListener('uncapturederror', ev => { const msg = ev && ev.error ? (ev.error.message || String(ev.error)) : 'unknown GPU error'; state.gpuErrors.push(msg); log('GPU 校验错误：' + msg); });
      if (state.lastDevice && state.lastDevice.lost) {
        state.lostHooked = true; const dev = state.lastDevice;
        try { dev.lost.then(info => { if (state.lastDevice === dev) { state.lostInfo = { reason: info.reason || '', message: info.message || '' }; log('⚠ WebGPU device.lost：' + (state.lostInfo.reason || 'destroyed') + ' ' + (state.lostInfo.message || '')); handleDeviceLost(); } }).catch(() => {}); } catch (e) {}
      }
    } else {
      // 同一 Three.js r180 官方 WebGPURenderer 的 WebGL2 后端（forceWebGL）：与 WebGPU 共用同一场景/资源/材质体系
      const r = new WebGPURenderer({ canvas: c, antialias: true, alpha: false, powerPreference: 'high-performance', forceWebGL: true });
      await r.init();
      r.setPixelRatio(1); r.setSize(w, h, false);
      r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
      state.renderer = r; state.isWebGpuBackend = false; state.lastDevice = null;
      if (r.backend && r.backend.isWebGPUBackend) throw new Error('forceWebGL 未生效（意外使用 WebGPU 后端）');
    }
    state.initMs = +(performance.now() - t0).toFixed(1); state.ready = true; state.width = w; state.height = h;
    await renderOnce(); updateHud();
    log('已初始化 ' + backend + ' 后端（' + state.initMs + ' ms）');
    return true;
  }
  async function setBackend(backend, opts) {
    opts = opts || {};
    try {
      if (backend === 'webgpu') {
        try { return await initBackend('webgpu', opts); }
        catch (e) { const _reason = state.initErr || String(e && e.message || e); state.fallbackReason = _reason; log('WebGPU 初始化失败，自动回退 WebGL：' + _reason); await initBackend('webgl', opts); state.fallbackReason = _reason; state.backend = 'webgl-fallback'; updateHud(); log('WebGPU 初始化失败，已自动回退 WebGL（' + _reason + '）'); return false; }
      }
      return await initBackend('webgl', opts);
    } catch (e) { state.initErr = String(e && e.message || e); updateHud(); log('初始化失败：' + state.initErr); return false; }
  }
  async function handleDeviceLost() {
    if (state.backend !== 'webgpu') return;
    const info = state.lostInfo || { reason: 'destroyed', message: 'GPU device lost' };
    log('device.lost 后退出实验后端并重建 WebGL 画布…');
    state.backend = 'lost'; state.ready = false;
    try { await initBackend('webgl', { width: state.width || 960, height: state.height || 540 }); state.backend = 'webgl-fallback'; state.lostInfo = info; state.fallbackReason = 'device_lost: ' + (info.message || info.reason || 'GPU device lost'); updateHud(); log('已恢复到 WebGL 后端，场景可继续渲染'); } catch (e) { log('恢复 WebGL 失败：' + String(e && e.message || e)); }
  }
  async function simulateDeviceLost() { if (state.backend !== 'webgpu' || !state.lastDevice) return { ok: false, reason: '当前不是 WebGPU 后端' }; try { state.lastDevice.destroy(); } catch (e) {} await new Promise(r => setTimeout(r, 450)); if (state.backend === 'webgpu') { state.lostInfo = { reason: 'destroyed', message: '模拟 device lost（无头 SwiftShader 未回调 GPUDevice.lost，手动进入恢复流程）' }; await handleDeviceLost(); } return { ok: state.backend === 'webgl-fallback', backend: state.backend, lostInfo: state.lostInfo, fallbackReason: state.fallbackReason }; }
  proto.api.simulateDeviceLost = simulateDeviceLost;
  proto.api.setBackend = setBackend;
  proto.api.getStatus = getStatus;

  async function renderOnce() {
    if (!state.renderer || !state.scene || !state.camera) return false;
    const r = state.renderer;
    if (r.renderAsync) await r.renderAsync(state.scene, state.camera); else r.render(state.scene, state.camera);
    state.frame++; return true;
  }
  proto.api.renderOnce = renderOnce;
  proto.api.setAnimation = function (on) { state.anim = !!on; return state.anim; };

  function updateGunAnim(dt) {
    if (!state.gunGeo || !state.gunClip) return;
    if (state.gunClip.loop) { state.gunT = (state.gunT + dt) % Math.max(0.001, state.gunClip.length || 1); try { TC.applyPose(state.gunGeo, TC.sampleClip(state.gunClip, state.gunT), 1); } catch (e) {} }
  }
  let lastT = 0, rafId = 0;
  function loop(ts) {
    rafId = requestAnimationFrame(loop);
    const dt = Math.min(0.05, Math.max(0, (ts - lastT) / 1000 || 0.016)); lastT = ts;
    if (!state.ready || !state.renderer) return;
    if (state.anim) { updateGunAnim(dt); if (state.bot) state.bot.position.y = Math.sin(ts * 0.0018) * 0.012; }
    try { if (!state._rendering) { state._rendering = true; const rr = state.renderer; const p = rr.renderAsync ? rr.renderAsync(state.scene, state.camera) : rr.render(state.scene, state.camera); Promise.resolve(p).then(() => { state.frame++; }).catch(e => { if (!state._loopErr) { state._loopErr = String(e && e.message || e); log('渲染错误：' + state._loopErr); } }).finally(() => { state._rendering = false; }); } } catch (e) { if (!state._loopErr) { state._loopErr = String(e && e.message || e); log('渲染错误：' + state._loopErr); } }
  }
  function startLoop() { if (!rafId) rafId = requestAnimationFrame(loop); }

  /* ---------- 探针/状态/对照基准 ---------- */
  async function probe() {
    const out = { hasApi: !!navigator.gpu, secureContext: !!window.isSecureContext, adapter: null, adapterInfo: null, error: '' };
    try { if (navigator.gpu) { const ad = await navigator.gpu.requestAdapter(); out.adapter = !!ad; if (ad && ad.info) out.adapterInfo = { vendor: ad.info.vendor, architecture: ad.info.architecture, device: ad.info.device, description: ad.info.description }; } } catch (e) { out.error = String(e && e.message || e); }
    return out;
  }
  proto.api.probe = probe;
  function percentile(a, p) { if (!a.length) return 0; const s = a.slice().sort((x, y) => x - y); const i = Math.min(s.length - 1, Math.max(0, Math.ceil(p * s.length) - 1)); return +s[i].toFixed(2); }
  async function benchmark(opts) {
    opts = opts || {}; const frames = Math.max(10, opts.frames || 60), warmup = Math.max(2, opts.warmup || 8);
    if (opts.backend && state.backend !== opts.backend) { const ok = await setBackend(opts.backend, { width: state.width, height: state.height }); if (opts.backend === 'webgpu' && !ok) return { ok: false, error: state.fallbackReason || 'webgpu init failed', backend: state.backend }; }
    const r = state.renderer, isGpu = !!(state.isWebGpuBackend && r && r.backend && r.backend.device); const dev = isGpu ? r.backend.device : null;
    for (let i = 0; i < warmup; i++) { if (r.renderAsync) await r.renderAsync(state.scene, state.camera); else r.render(state.scene, state.camera); }
    if (dev && dev.queue && dev.queue.onSubmittedWorkDone) { try { await dev.queue.onSubmittedWorkDone(); } catch (e) {} }
    const cpu = [], gpu = []; let calls = 0, tri = 0;
    const info = r.info || {}; try { if (info.reset) info.reset(); } catch (e) {}
    for (let i = 0; i < frames; i++) {
      const t0 = performance.now();
      if (r.renderAsync) await r.renderAsync(state.scene, state.camera); else r.render(state.scene, state.camera);
      const t1 = performance.now(); cpu.push(t1 - t0);
      if (dev && dev.queue && dev.queue.onSubmittedWorkDone) { try { await dev.queue.onSubmittedWorkDone(); gpu.push(performance.now() - t1); } catch (e) {} }
      try { if (info.render) { calls = Math.max(calls, info.render.calls || info.render.drawCalls || 0); tri = Math.max(tri, info.render.triangles || 0); } } catch (e) {}
    }
    let glErr = ''; try { if (!isGpu && r.backend && r.backend.gl) { const gl = r.backend.gl; if (gl.finish) gl.finish(); glErr = String(gl.getError ? gl.getError() : 0); } } catch (e) {}
    const avg = a => a.length ? +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(2) : 0;
    return { ok: true, backend: isGpu ? 'webgpu' : 'webgl', backendKind: isGpu ? 'WebGPUBackend' : 'WebGLBackend (forceWebGL)', renderer: 'THREE.WebGPURenderer (r' + THREE.REVISION + ')', frames, initMs: state.initMs, cpuMs: { avg: avg(cpu), p50: percentile(cpu, 0.5), p95: percentile(cpu, 0.95), p99: percentile(cpu, 0.99), max: +Math.max(...cpu).toFixed(2) }, gpuQueueWaitMs: gpu.length ? { avg: avg(gpu), p50: percentile(gpu, 0.5), p95: percentile(gpu, 0.95), p99: percentile(gpu, 0.99) } : null, drawCalls: calls || (info.render && info.render.calls) || 0, triangles: tri || state.triangles, sceneTriangles: state.triangles, meshes: state.meshes, geometries: info.memory ? info.memory.geometries : state.geometryCount, textures: info.memory ? info.memory.textures : 0, materials: state.materialCount, glError: glErr, adapterInfo: state.adapterInfo || null, canvas: [state.canvas ? state.canvas.width : 0, state.canvas ? state.canvas.height : 0] };
  }
  proto.api.benchmark = benchmark;
  function getStatus() {
    return { ready: state.ready, backend: state.backend, backendKind: state.isWebGpuBackend ? 'WebGPUBackend' : (state.renderer ? 'WebGLBackend (forceWebGL)' : ''), renderer: state.renderer ? (state.renderer.isWebGPURenderer ? 'THREE.WebGPURenderer' : 'THREE.WebGLRenderer') : '', threeRevision: THREE.REVISION, initMs: state.initMs || 0, initErr: state.initErr, fallbackReason: state.fallbackReason, adapterInfo: state.adapterInfo || null, lostInfo: state.lostInfo, gun: state.gunInfo || null, bot: !!state.bot, map: 'DesertTownSegment (layDesert 16×14×6.5 最小片段)', meshes: state.meshes, triangles: state.triangles, materials: state.materialCount, geometries: state.geometryCount, canvas: state.canvas ? [state.canvas.width, state.canvas.height] : [0, 0], animations: state.anim, frame: state.frame, gpuErrors: (state.gpuErrors || []).slice(-5), deviceLostHooked: !!state.lostHooked, deviceRequested: !!state.deviceRequested, sameDeviceAsRequested: !!(state.precreatedDevice && state.lastDevice === state.precreatedDevice) };
  }
  function updateHud() {
    const s = getStatus();
    const mode = s.backend === 'webgpu' ? 'WebGPU（官方 WebGPURenderer）' : (s.backend === 'webgl-fallback' ? 'WebGL2（自动回退）' : 'WebGL2（forceWebGL 对照 · 同一场景）');
    setHud('<div class="phRow"><span class="phBadge ' + (s.backend === 'webgpu' ? 'ok' : '') + '">' + esc(mode) + '</span><span>Three r' + esc(s.threeRevision) + '</span><span>初始化 ' + esc(s.initMs) + ' ms</span></div>' +
      '<div class="phRow"><span>TaCZ 枪：' + esc(s.gun ? (s.gun.id + ' · ' + s.gun.boneCount + ' 骨骼 / ' + s.gun.meshes + ' 网格 / ' + Math.round(s.gun.triangles) + ' 三角 / 贴图 ' + s.gun.tex) : '—') + '</span></div>' +
      '<div class="phRow"><span>场景：' + esc(s.meshes) + ' 网格 · ' + esc(s.triangles) + ' 三角 · ' + esc(s.materials) + ' 材质 · Bot + 沙漠小镇片段</span></div>' +
      (s.adapterInfo ? '<div class="phRow"><span>适配器：' + esc(s.adapterInfo.vendor || '') + ' / ' + esc(s.adapterInfo.architecture || '') + '</span></div>' : '') +
      (s.fallbackReason ? '<div class="phRow err"><span>回退原因：' + esc(s.fallbackReason) + '</span></div>' : ''));
  }

  async function boot() {
    if (state._bootStarted) return; state._bootStarted = true;
    const q = new URLSearchParams(location.search); const want = q.get('backend') || 'webgl';
    $('bWebGL') && ($('bWebGL').onclick = () => setBackend('webgl'));
    $('bWebGPU') && ($('bWebGPU').onclick = () => setBackend('webgpu'));
    $('bLost') && ($('bLost').onclick = async () => { const r = await simulateDeviceLost(); log('模拟 device lost：' + JSON.stringify(r)); });
    $('bAnim') && ($('bAnim').onclick = () => { state.anim = !state.anim; log('动画 ' + (state.anim ? '开启' : '暂停')); });
    $('bBench') && ($('bBench').onclick = async () => { const b = state.backend === 'webgpu' ? await benchmark({ frames: 40 }) : await benchmark({ frames: 40 }); log('基准（' + b.backend + '）：CPU avg ' + b.cpuMs.avg + 'ms / p95 ' + b.cpuMs.p95 + 'ms，DrawCalls ' + b.drawCalls + '，Triangles ' + b.triangles); $('protoBench').textContent = JSON.stringify(b, null, 1); });
    try { await setBackend(want === 'webgpu' ? 'webgpu' : 'webgl', { width: 960, height: 540 }); } catch (e) { state.initErr = String(e && e.message || e); setHud('初始化失败：' + esc(state.initErr)); }
    startLoop(); state._bootDone = true;
  }
  window.addEventListener('DOMContentLoaded', boot);
  if (document.readyState !== 'loading') boot();
})();
