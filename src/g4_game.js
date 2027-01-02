/* 第 121 批：人机连杀奖励随机抽取 —— 人机达成 3/6/9/12… 连杀时随机获得 1 个技能（返回技能 id，未达门槛返回 null） */
G.botStreakReward = function (killer, ks) {
  const BOT_SK_AT = [3, 6, 9, 12, 15, 18, 21, 24, 27, 30, 34, 38];
  if (BOT_SK_AT.indexOf(ks) < 0) return null;
  const pool = G.BOT_STREAK_POOL || ['sentry', 'heli', 'drones', 'emp', 'mortar', 'arty', 'airstrike'];
  const id = choice(pool);
  if (killer && killer.botStreaks) killer.botStreaks.push(id);
  return id;
};
/* 第 121 批：航母登舰梯 —— 玩家朝梯子移动自动攀爬（底部→甲板 / 甲板→底部），攀爬期间跳过水平移动与重力 */
G.playerLadder = function (map, p, dt, wx, wz) {
  const L = map && map.ladders;
  if (!L || !L.length) return false;
  const spd = 4.9;
  if (p._ladder != null) {
    const l = L[p._ladder];
    if (!l) { p._ladder = null; p._ladderDir = 0; return false; }
    p.pos.x = l.x; p.pos.z = l.z; p.vy = 0; p.onGround = false;
    const dir = p._ladderDir || 1;
    p.pos.y += dir * spd * dt;
    if (dir > 0 && p.pos.y >= l.y1) { p.pos.set(l.topX, l.y1, l.topZ); p._ladder = null; p._ladderDir = 0; p.onGround = true; p.speedNow = 0; }
    else if (dir < 0 && p.pos.y <= 0) { p.pos.set(l.x, 0, l.z); p._ladder = null; p._ladderDir = 0; p.onGround = true; p.speedNow = 0; }
    return true;
  }
  if (Math.hypot(wx || 0, wz || 0) < 0.05) return false;
  for (let i = 0; i < L.length; i++) {
    const l = L[i];
    if (p.pos.y < 0.6 && Math.hypot(p.pos.x - l.x, p.pos.z - l.z) < 1.35) {
      if ((wx * (l.x - p.pos.x) + wz * (l.z - p.pos.z)) > 0.02) { p._ladder = i; p._ladderDir = 1; p.pos.x = l.x; p.pos.z = l.z; p.vy = 0; p.onGround = false; p.vaultT = 0; p.slideT = 0; return true; }
    } else if (Math.abs(p.pos.y - l.y1) < 0.4 && Math.hypot(p.pos.x - l.topX, p.pos.z - l.topZ) < 1.35) {
      if ((wx * (l.x - p.pos.x) + wz * (l.z - p.pos.z)) > 0.02) { p._ladder = i; p._ladderDir = -1; p.pos.x = l.x; p.pos.z = l.z; p.vy = 0; p.onGround = false; return true; }
    }
  }
  return false;
};

/* ==== 第 151 批：动态天气与夜战（每局随机） ====
 * 天气只改变大气/光照/粒子与可见度，不改写地图碰撞与平衡；startBattle 未传 weather 时默认 clear 以保持旧行为，真实开局入口随机抽取。 */
G.WEATHER_MAP = {
  clear: { id: 'clear', name: '晴朗', icon: '☀', hint: '', fogNear: 1, fogFar: 1, bgMix: 0, fogMix: 0, lightMul: 1, particle: '' },
  rain:  { id: 'rain',  name: '暴雨', icon: '🌧', hint: '视野受阻 · 雷暴闪电', fogNear: 0.62, fogFar: 0.70, bgMix: 0.55, fogMix: 0.58, fogCol: 0x5b6b78, bgCol: 0x3c4b58, lightMul: 0.76, lightTint: 0xa8bdd4, particle: 'rain', skyMeta: { sky: 0x4f5d6b, kind: 'urban', overcast: true } },
  snow:  { id: 'snow',  name: '暴雪', icon: '❄', hint: '风雪弥漫', fogNear: 0.52, fogFar: 0.62, bgMix: 0.62, fogMix: 0.66, fogCol: 0xc9d6e2, bgCol: 0xb9c6d2, lightMul: 0.90, lightTint: 0xcfe0f2, particle: 'snow', skyMeta: { sky: 0x96a5b4, kind: 'snow', overcast: true } },
  fog:   { id: 'fog',   name: '浓雾', icon: '🌫', hint: '能见度低', fogNear: 0.26, fogFar: 0.52, bgMix: 0.68, fogMix: 0.74, fogCol: 0xaab6bd, bgCol: 0x9aa7b0, lightMul: 0.82, lightTint: 0xc8d2d8, particle: '', skyMeta: { sky: 0x8f9aa2, kind: 'urban', overcast: true } },
  night: { id: 'night', name: '黑夜', icon: '🌙', hint: '夜视 / 热成像生效', night: true, fogNear: 0.52, fogFar: 0.64, bgMix: 0.86, fogMix: 0.82, fogCol: 0x0a0f1c, bgCol: 0x050811, lightMul: 0.36, lightTint: 0x9db8ff, particle: '', skyMeta: { sky: 0x0b1326, kind: 'night', overcast: false } }
};
G.WEATHER_IDS = ['clear', 'rain', 'snow', 'fog', 'night'];
G.WEATHER_WEIGHTS = { clear: 0.30, rain: 0.22, snow: 0.18, fog: 0.16, night: 0.14 };
G.rollWeatherId = function () {
  const r = Math.random(); let acc = 0;
  for (const id of G.WEATHER_IDS) { acc += G.WEATHER_WEIGHTS[id] || 0; if (r < acc) return id; }
  return 'clear';
};


/* ==== 第 191 批：夜视仪敌方热能 —— 人体热源剪影纹理；夜视/热成像激活时以品红标记色绘制，由后处理转为橙黄热源 ==== */
let _heatSilTex = null;
G.heatSilhouetteTex = function () {
  if (_heatSilTex) return _heatSilTex;
  try {
    const cv = document.createElement('canvas'); cv.width = 64; cv.height = 128;
    const c = cv.getContext('2d');
    // 外层热晕
    const gr = c.createRadialGradient(32, 64, 4, 32, 64, 62);
    gr.addColorStop(0, 'rgba(255,255,255,0.26)'); gr.addColorStop(0.62, 'rgba(255,255,255,0.10)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gr; c.fillRect(0, 0, 64, 128);
    // 头部
    c.fillStyle = 'rgba(255,255,255,0.96)';
    c.beginPath(); c.arc(32, 17, 10, 0, Math.PI * 2); c.fill();
    // 躯干
    c.beginPath(); c.moveTo(21, 29); c.lineTo(43, 29); c.lineTo(48, 62); c.lineTo(41, 86); c.lineTo(23, 86); c.lineTo(16, 62); c.closePath(); c.fill();
    // 双臂
    c.lineCap = 'round'; c.strokeStyle = 'rgba(255,255,255,0.90)'; c.lineWidth = 8;
    c.beginPath(); c.moveTo(20, 35); c.lineTo(11, 58); c.lineTo(14, 78); c.stroke();
    c.beginPath(); c.moveTo(44, 35); c.lineTo(53, 58); c.lineTo(50, 78); c.stroke();
    // 双腿
    c.lineWidth = 9;
    c.beginPath(); c.moveTo(26, 86); c.lineTo(24, 110); c.lineTo(23, 122); c.stroke();
    c.beginPath(); c.moveTo(38, 86); c.lineTo(40, 110); c.lineTo(41, 122); c.stroke();
    const tex = new THREE.CanvasTexture(cv);
    tex.name = 'heatSilhouette'; tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = false;
    _heatSilTex = tex;
    return tex;
  } catch (e) { return null; }
};

const Game = G.Game = {
  state: 'menu', quickMode: 'tdm',
  cfg: { mode: 'tdm', mapId: 'desert', diff: 1, ranked: false, training: false },
  mapCache: {}, roster: null, rosterKey: '',
  actors: [], player: null, time: 0, paused: false, frozenAI: false, playerLocked: true,
  projectiles: [], helis: [], artillery: [], fxZones: [],
  rockets: [], drones: [], turrets: [], jets: [], ammoDrops: [], gunDrops: [], nearGunDrop: null, empRings: [], clusterBombs: [], playerMesh: null,
  isTouch: false, keys: {}, input: { joyX: 0, joyY: 0, jump: false, slide: false, sprintHeld: false, sprintStyle: null, sprintShift: false, sprintCtrl: false, sprintTouch: false, sprintLatch: false, wTapT: 0, sprintTapT: 0, grenadeHold: false },
  _spawnRecent: [],
  _nextFrameT: null,
  lastT: 0, shake: 0, camSnap: true, rankUps: [],
  _heatGrp: null, _heatSprites: null, _heatMat: null, _heatShown: 0, _heatFwd: null,

  /* ============================ 初始化 ============================ */
  init() {
    G.ensureDaily(); syncRank();
    this.canvas = document.getElementById('scene');
    const r = this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: ['high', 'ultra', 'cinematic'].indexOf(G.S.settings.quality || 'mid') >= 0, powerPreference: 'high-performance' });   // 第 68 批：高 / 极致 / 电影档开启 MSAA，配合 FXAA 后处理
    try { r.useLegacyLights = true; } catch (e) {}
    r.setClearColor(0x070a0d, 1);
    this.camera = new THREE.PerspectiveCamera(76, 16 / 9, 0.06, 520);
    this.camera.rotation.order = 'YXZ';
    this.menuCamera = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 420);
    this.scene = new THREE.Scene();
    this.fxGroup = new THREE.Group(); this.scene.add(this.fxGroup);
    this.wzGroup = new THREE.Group(); this.scene.add(this.wzGroup);
    FX.init(this.scene);
    this.isTouch = (('ontouchstart' in window) || navigator.maxTouchPoints > 0) && window.matchMedia('(pointer: coarse)').matches;
    // 第 68 批：五档画质驱动基础光影 + FXAA 后处理 + 脏镜/日月耀斑初始化
    this._night = false;
    this.shadowEnabled = !this.isTouch && !!this.gfxPreset().shadow;
    try { r.shadowMap.enabled = this.shadowEnabled; r.shadowMap.type = THREE.PCFSoftShadowMap; r.shadowMap.autoUpdate = true; } catch (e) { }
    this._initPostFx(); this._initLensFx(); this._applyPostPreset();
    this.resize();
    window.addEventListener('resize', () => this.resize());
    // 第 28 批：手机横屏适配 —— 方向变化/App 进入前后台恢复布局时都重新判定（部分 WebView 延迟 250ms 才更新视口）
    window.addEventListener('orientationchange', () => { this.resize(); setTimeout(() => this.resize(), 120); setTimeout(() => this.resize(), 360); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(() => this.resize(), 80); });
    this.bindInput();
    this.buildMenuScene();
    G.onRankUp = (rank, ups) => { this.rankUps.push({ rank, name: G.rankNameOf(rank), ups }); };   // 第 14 批：军衔无上限
    this.lastT = performance.now();
    // 第 23 批：帧数上限（30 / 60 / 90 / 无限帧）—— 在 rAF 入口按目标间隔节流；lastT 只在真正执行 loop 时更新，逻辑 dt 保持真实帧间隔
    const step = (now) => {
      try {
        let run = true;
        const cap = this.fpsCapMs();
        if (cap > 0) {
          if (this._nextFrameT == null) this._nextFrameT = now;
          if (now + 0.6 < this._nextFrameT) run = false;
          else this._nextFrameT = Math.max(now - cap, this._nextFrameT) + cap;
        } else this._nextFrameT = null;
        if (run) { if (G.Perf) G.Perf.frame(now); this.loop(now); }
      } catch (err) { this._loopErr = (this._loopErr || 0) + 1; if (this._loopErr <= 5) console.error('loop error', err); }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
    // 第 23 批：窗口化 / 全屏状态同步（Esc 退出全屏时设置项自动回到「窗口化」）
    document.addEventListener('fullscreenchange', () => {
      const on = !!document.fullscreenElement;
      if (on && this.state === 'battle') this.lockGameKeys();   // 第 129 批：进入全屏后重新锁定键盘（系统级快捷键也能被网页捕获）
      if (G.S && G.S.settings && !!G.S.settings.windowMode !== on) { G.S.settings.windowMode = on ? 'fullscreen' : 'window'; G.persist(); }
      if (G.UI && G.UI.refreshSettingsIfOpen) G.UI.refreshSettingsIfOpen();
      setTimeout(() => { try { this.resize(); } catch (e) {} }, 80);
    });
    if (G.UI) G.UI.init();
    if (G.Perf && G.Perf.initOverlay) G.Perf.initOverlay();
  },
  /* ============================ 第 28 批：手机端横屏适配 ============================ */
  /* 触屏设备竖持时自动把 #stage 旋转 90° 变成横屏逻辑尺寸（解决 App 内置 WebView 不跟随系统旋转的问题） */
  applyOrientation() {
    const doc = document.documentElement;
    if (!doc) return false;
    const auto = !(G.S && G.S.settings && G.S.settings.autoLandscape === false);
    const coarse = this.isTouch || !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    const w = window.innerWidth || doc.clientWidth || 0, h = window.innerHeight || doc.clientHeight || 0;
    const portrait = h > w + 16;                       // 留 16px 容差，避免地址栏抖动误触发
    const phoneLike = Math.min(w, h) <= 1024;          // 手机 / 平板；桌面窄窗口不旋转
    const wantLand = !!(auto && coarse && portrait && phoneLike);
    // 第 30 批：横屏 / 竖屏两种模式都可直接游玩；竖屏模式不再显示拦截式横屏提示遮罩
    // 旋转后按逻辑横屏宽高（innerHeight × innerWidth）重新求值 @media；恢复竖屏时还原原始 CSS
    this.applyLandCss(wantLand, h, w);
    doc.classList.toggle('forceLand', wantLand);
    doc.classList.remove('orientHint');
    this.landRotated = wantLand;
    return wantLand;
  },
  applyLandCss(force, lw, lh) {
    const applyEl = (el, isCore) => {
      if (!el) return;
      if (!el._baseCss) el._baseCss = el.textContent;
      if (!el._landCache) el._landCache = {};
      if (force) {
        const key = lw + 'x' + lh + (isCore ? ':core' : ':dyn');
        if (!el._landCache[key]) {
          let css = _cssForLandscape(el._baseCss, lw, lh);
          css = _landViewportUnits(css, lw, lh);
          // #stage 自身必须继续使用真实视口单位（它负责把逻辑横屏宽高旋转摆放），在末尾重新写回正确规则
          if (isCore) css += '\nhtml.forceLand #stage{position:fixed;inset:auto;left:0;top:0;width:100dvh;height:100dvw;transform:translateX(100vw) rotate(90deg);transform-origin:top left}\n';
          el._landCache[key] = css;
        }
        if (el._landKey !== key) { el.textContent = el._landCache[key]; el._landKey = key; }
      } else if (el._landKey) {
        el.textContent = el._baseCss; el._landKey = null;
      }
    };
    applyEl(document.getElementById('coreCss'), true);
    applyEl(document.getElementById('uiDynCss'), false);
  },
  isLandRotated() { return !!this.landRotated && document.documentElement.classList.contains('forceLand'); },
  /* 屏幕坐标增量 → 旋转后逻辑坐标增量（顺时针转 90° 后：逻辑 X = 屏幕 Y，逻辑 Y = -屏幕 X） */
  rotDelta(dx, dy) {
    if (!this.isLandRotated()) return { dx: dx, dy: dy };
    return { dx: dy, dy: -dx };
  },
  /* 屏幕坐标 → 旋转后 #stage 内逻辑坐标（#stage 覆盖全屏，故直接以视口换算） */
  rotPoint(clientX, clientY) {
    if (!this.isLandRotated()) return { x: clientX, y: clientY };
    const vw = window.innerWidth || 0;
    return { x: clientY, y: vw - clientX };
  },
  resize(forceDpr) {
    this.applyOrientation();
    const st = document.getElementById('stage');
    const w = st.clientWidth || window.innerWidth, h = st.clientHeight || window.innerHeight;
    this.vw = w; this.vh = h;
    this.applyDpr(forceDpr);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    this.menuCamera.aspect = w / h; this.menuCamera.updateProjectionMatrix();
  },
  /* 第 69 批：手机省电模式（触屏默认开启）——限制最高 60 帧、渲染精度上限、精简后处理与静态画面重绘 */
  powerSaveOn() {
    return !!(this.isTouch && G.S && G.S.settings && G.S.settings.powerSave !== false);
  },
  /* 第 23 批：帧数上限 / 分辨率 / 窗口化 设置入口 */
  fpsCapMs() {
    const c = (G.S && G.S.settings && G.S.settings.fpsCap) || 'unlimited';
    let n = c === '30' ? 30 : c === '60' ? 60 : c === '90' ? 90 : 0;
    // 第 69 批：手机省电模式下最高 60 帧（设置仍可选 30 更省电；高刷屏不再跑 90/120/无限）
    if (this.powerSaveOn()) n = n ? Math.min(n, 60) : 60;
    return n ? 1000 / n : 0;
  },
  setFpsCap(v) {
    v = String(v);
    if (['30', '60', '90', 'unlimited'].indexOf(v) < 0) v = 'unlimited';
    G.S.settings.fpsCap = v; this._nextFrameT = null; G.persist();
  },
  setResolution(v) {
    if (['auto', 'low', 'mid', 'high', 'ultra'].indexOf(v) < 0) v = 'auto';
    G.S.settings.res = v;
    if (this._perf) { this._perf.lodK = 1; if (v === 'auto') this._perf.scale = 1; }
    G.persist(); this.applyDpr(true); this.applyLodTier();   // 第 70 批：设置内切换分辨率立即在当前位置生效（不受大厅 keepCur 延迟）
  },
  applyWindowMode(v) {
    const want = v === 'fullscreen' ? 'fullscreen' : 'window';
    if (G.S.settings.windowMode !== want) { G.S.settings.windowMode = want; G.persist(); }
    try {
      if (want === 'fullscreen') {
        const el = document.documentElement;
        if (!document.fullscreenElement && el.requestFullscreen) {
          const pr = el.requestFullscreen();
          if (pr && pr.catch) pr.catch(() => {
            G.S.settings.windowMode = 'window'; G.persist();
            if (G.UI && G.UI.toast) G.UI.toast('当前环境不允许进入全屏，已保持窗口化');
            if (G.UI && G.UI.refreshSettingsIfOpen) G.UI.refreshSettingsIfOpen();
          });
        }
      } else if (document.fullscreenElement && document.exitFullscreen) {
        const pr = document.exitFullscreen(); if (pr && pr.catch) pr.catch(() => {});
      }
    } catch (e) { G.S.settings.windowMode = 'window'; G.persist(); }
    return want;
  },
  /* 第 19 批：统一像素比 —— 大厅/部署降分辨率（0.78×）+ 战斗按动态分辨率缩放（_perf.scale，0.5~1.0）
   * 第 23 批：分辨率设置（auto 自动动态 / low 0.62× / mid 0.82× / high 原生 1.0× / ultra 1.25×）—— 固定档位时不再自动改分辨率，仅自适应 LOD */
  applyDpr(force) {
    if (!this.renderer) return;
    const q = G.S.settings.quality || 'mid';
    const res = G.S.settings.res || 'auto';
    const qp = this.gfxPreset(q);
    const ps = this.powerSaveOn();
    // 第 69 批：手机省电模式把渲染精度上限压到 1.0×（像素量约降一半，显著减少发热与耗电）
    const capDpr = ps ? Math.min(qp.baseDpr || 1.4, 1.0) : (qp.baseDpr || 1.4);
    const base = Math.min(window.devicePixelRatio || 1, capDpr);
    this.baseDpr = base;
    const RM = { auto: 1, low: 0.62, mid: 0.82, high: 1.0, ultra: 1.25 };
    const rm = RM[res] != null ? RM[res] : 1;
    let scale = 1;
    if (res === 'auto') {
      if (this.state === 'battle') scale = (this._perf && this._perf.scale) || 1;
      else if (this.state === 'menu' || this.state === 'deploy') scale = ps ? 0.60 : 0.68;   // 第 49 批：大厅自动档 0.78→0.68；第 69 批：手机省电档再降到 0.60
    }
    let pr = Math.round(Math.max(0.45, Math.min(2.6, base * rm * scale)) * 1000) / 1000;
    // 第 49 批性能优化：setPixelRatio 内部已经会调用 setSize 一次；避免「比率未变仍重建画布」和在 setPixelRatio 后再 setSize 的双重重建
    const r = this.renderer, w = this.vw | 0, h = this.vh | 0;
    const curPr = r.getPixelRatio ? r.getPixelRatio() : pr;
    const sz = this._szTmp || (this._szTmp = new THREE.Vector2());
    r.getSize(sz);
    const sizeSame = Math.abs(sz.x - w) < 0.5 && Math.abs(sz.y - h) < 0.5;
    // 自动分辨率下从战斗返回大厅：保留战斗结束时的画布像素比（不重建画布，避免切回大厅瞬间卡顿），
// 大厅立即以现有分辨率渲染；窗口尺寸变化 / 切换固定分辨率档 / 下次进战斗时再按目标值调整。
    const keepCur = !force && res === 'auto' && (this.state === 'menu' || this.state === 'deploy') && sizeSame && curPr >= 0.44;
    if (keepCur) pr = curPr;
    this._dprNow = pr; this._resMode = res;
    if (Math.abs(curPr - pr) > 0.002) {
      if (!sizeSame && w && h) { r.setSize(w, h, false); }
      r.setPixelRatio(pr);
    } else if (!sizeSame && w && h) {
      r.setSize(w, h, false);
    }
    if (this._syncFxTarget) this._syncFxTarget();
  },
  /* 第 19 批：动态分辨率 —— 按真实帧间隔 EMA 自动降/升渲染像素比（低端机、软件渲染、大战场团战时保帧率）
   * 第 23 批：阈值随帧数上限自适应（30 帧档不会把 33ms 的正常间隔误判为卡顿）；固定分辨率档只自适应 LOD 距离 */
  perfTick(raw) {
    const P = this._perf || (this._perf = { scale: 1, ema: 16.7, acc: 0, cool: 0, good: 0, lodK: 1 });
    if (!(raw > 0) || raw > 0.35) return;      // 切后台 / 加载尖峰不计入
    const capMs = this.fpsCapMs();
    const ps = this.powerSaveOn();
    // 第 69 批：手机省电模式更早降档（低于约 45 帧就降渲染像素比），最低可降到 0.42×
    const downAt = ps ? 22 : (capMs > 16.7 ? capMs * 1.6 : 32);
    const upAt = ps ? 26 : (capMs > 16.7 ? capMs * 1.16 : 20);
    const floor = ps ? 0.42 : 0.5;
    const autoRes = ((G.S.settings.res || 'auto') === 'auto');
    P.ema += (raw * 1000 - P.ema) * 0.12;
    P.acc += raw; P.cool -= raw;
    if (P.acc < 0.8) return;
    P.acc = 0;
    if (P.cool > 0) return;
    if (autoRes) {
      let s = P.scale, changed = false;
      if (P.ema > downAt && s > floor) {
        s = Math.max(floor, s * (P.ema > downAt * 1.7 ? 0.68 : 0.82));
        P.cool = 0.7; P.good = 0; changed = true;
      } else if (P.ema < upAt && s < 1) {
        P.good++;
        if (P.good >= 2) { s = Math.min(1, s + 0.08); P.cool = 0.7; P.good = 0; changed = true; }
      } else P.good = 0;
      if (changed) { P.scale = s; this.applyDpr(); this.applyLodTier(); }
    } else {
      let k = P.lodK == null ? 1 : P.lodK;
      if (P.ema > downAt && k > 0.4) { P.lodK = Math.max(0.4, k * 0.82); P.cool = 0.7; P.good = 0; this.applyLodTier(); }
      else if (P.ema < upAt && k < 1) {
        P.good++;
        if (P.good >= 2) { P.lodK = Math.min(1, k + 0.12); P.cool = 0.7; P.good = 0; this.applyLodTier(); }
      } else P.good = 0;
    }
  },
  /* 第 19 批：LOD 距离随动态分辨率档位联动（越卡越早切换单网格低模）；第 23 批：固定分辨率时用 perfTick 的 lodK 联动 */
  applyLodTier() {
    const base = this.lodDist2Base || 784;
    const autoRes = ((G.S.settings && G.S.settings.res || 'auto') === 'auto');
    const s = autoRes ? ((this._perf && this._perf.scale) || 1) : 1;
    const f0 = s <= 0.5 ? 0.36 : s <= 0.66 ? 0.55 : s <= 0.82 ? 0.78 : 1;
    const k = (this._perf && this._perf.lodK != null) ? this._perf.lodK : 1;
    this.lodDist2 = base * f0 * k;
  },

  /* ============================ 主菜单 3D 背景 ============================ */
  buildMenuScene() {
    /* 第 107 批：大厅背景改为更明亮的室内训练场——灰色墙面、军绿色地板、深灰色天花板，
     * 取消全部吊灯/光锥/光斑/聚光灯，改为左/中/右 3 盏嵌顶方形白色平板灯 + 柔和白色补光；
     * 保留射击靶道 / 木质隔板 / 武器架 / 弹药箱 / 标识牌等战术训练场陈设。 */
    const sc = this.menuScene = new THREE.Scene();
    sc.background = new THREE.Color(0x15181d);
    sc.fog = new THREE.Fog(0x1c2026, 22, 60);
    const add = (m, x, y, z, rx, ry, rz) => { m.position.set(x, y, z); if (rx) m.rotation.x = rx; if (ry) m.rotation.y = ry; if (rz) m.rotation.z = rz; sc.add(m); return m; };
    const pbox = (w, h, d, color, kind, style) => {
      const q = pixelQuad(kind || 'panel');
      const m = new THREE.Mesh(pixelGeo(q, w, h, d), pixelSet(color, style || 'concrete').mats[q]);
      m.scale.set(w, h, d); return m;
    };
    const solidBox = (w, h, d, color, opt) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial(Object.assign({ color }, opt || {}))); return m; };
    const pcyl = (r, h, color, style, kind) => { const q = pixelQuad(kind || 'pillar'); const m = new THREE.Mesh(pixelShared().cyl[q], pixelSet(color, style || 'metal').mats[q]); m.scale.set(r * 2, h, r * 2); return m; };

    // —— 地面：军绿色整铺地板 + 训练区标线 + 射击位黄黑警示条
    // 第 166 批：大厅训练场纵深加大 —— 地板/顶棚/侧墙/靶墙整体后移，靶墙由 z=-11 拉远到 z=-16
    add(pbox(34, 0.3, 32, 0x4c5b3a, 'floor', 'concrete'), 0, -0.15, -3.5);
    add(pbox(16, 0.02, 0.16, 0xd2b35a, 'floor', 'concrete'), 0, 0.012, -4.35);          // 射击线（暖黄）
    add(pbox(0.16, 0.02, 12, 0xb8c0c8, 'floor', 'concrete'), -8.6, 0.012, -0.6);
    add(pbox(0.16, 0.02, 12, 0xb8c0c8, 'floor', 'concrete'), 8.6, 0.012, -0.6);
    add(pbox(5.0, 0.035, 16.5, 0x3f4d31, 'floor', 'concrete'), 0, 0.018, 0.2);         // 展示位深军绿垫台
    add(pbox(16, 0.035, 0.55, 0xd0a22a, 'stripe', 'metal'), 0, 0.022, -3.75);          // 黄黑警示带

    // —— 后墙（远）与侧墙（高 7.4m 中灰色墙面，下部深灰墙裙 + 工字钢立柱）
    add(pbox(32, 7.4, 0.6, 0x70747a, 'wall', 'concrete'), 0, 3.7, -16.0);
    add(pbox(32, 1.25, 0.16, 0x55595e, 'wall', 'brick'), 0, 0.63, -15.62);
    add(pbox(32, 0.22, 0.14, 0xd0a22a, 'stripe', 'metal'), 0, 1.38, -15.62);
    const sideZ = -3.7, sideD = 25.6;
    for (const sx of [-15.0, 15.0]) {
      add(pbox(0.6, 7.4, sideD, 0x696d73, 'wall', 'concrete'), sx, 3.7, sideZ);
      add(pbox(0.16, 1.25, sideD, 0x52565b, 'wall', 'brick'), sx + (sx < 0 ? 0.36 : -0.36), 0.63, sideZ);
    }
    for (let i = -4; i <= 5; i++) {
      const pz = -15.2 + (i + 4) * 2.72;
      for (const sx of [-14.4, 14.4]) {
        add(pbox(0.55, 7.4, 0.45, 0x3a3f45, 'panel', 'metal'), sx, 3.7, pz);
        add(pbox(0.9, 0.22, 0.9, 0x555b61, 'panel', 'metal'), sx, 3.4, pz);
      }
    }
    // 后墙大梁与柱帽
    add(pbox(31, 0.5, 0.32, 0x3d4248, 'panel', 'metal'), 0, 6.95, -15.55);
    add(pbox(31, 0.3, 0.32, 0x3d4248, 'panel', 'metal'), 0, 3.5, -15.55);

    // —— 顶棚：深灰色屋面板 + 工字钢桁架 + 纵向系梁
    add(solidBox(32, 0.35, 28, 0x24282d), 0, 7.55, -4.0);
    for (let i = 0; i < 10; i++) {
      const z = -15.4 + i * 2.82;
      add(pbox(30, 0.30, 0.26, 0x34383e, 'panel', 'metal'), 0, 6.72, z);
      add(pbox(0.34, 0.8, 0.34, 0x3e4349, 'panel', 'metal'), 0, 7.02, z);
    }
    for (const lx of [-9.5, -3.2, 3.2, 9.5]) add(pbox(0.24, 0.26, 27.5, 0x34383e, 'panel', 'metal'), lx, 6.95, -3.0);

    // —— 后墙靶纸 / 标识牌（Canvas 贴图）
    const texCanvas = (w, h, draw) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
    const targetTex = texCanvas(256, 256, (c, w) => {
      c.fillStyle = '#d9d2c2'; c.fillRect(0, 0, w, w);
      const rings = [[116, '#20242a'], [98, '#e6dfd0'], [80, '#20242a'], [62, '#e6dfd0'], [44, '#b23a2e'], [26, '#e6dfd0'], [12, '#b23a2e']];
      rings.forEach(([r, col]) => { c.fillStyle = col; c.beginPath(); c.arc(w / 2, w / 2, r, 0, 6.3); c.fill(); });
      c.strokeStyle = 'rgba(0,0,0,0.4)'; c.lineWidth = 3; c.strokeRect(3, 3, w - 6, w - 6);
    });
    const targetMat = new THREE.MeshLambertMaterial({ map: targetTex });
    [-9.6, -5.1, 5.1, 9.6].forEach(tx => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 1.55), targetMat); m.name = 'menuTarget'; add(m, tx, 2.75, -15.64); });
    const signTex = texCanvas(1024, 192, (c, w, h) => {
      c.fillStyle = '#12161c'; c.fillRect(0, 0, w, h);
      c.strokeStyle = '#c9a24a'; c.lineWidth = 8; c.strokeRect(10, 10, w - 20, h - 20);
      c.fillStyle = '#e8c56a'; c.font = 'bold 92px "Microsoft YaHei", "PingFang SC", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('战 术 训 练 场', w / 2, h / 2 - 4);
      c.fillStyle = 'rgba(232,197,106,0.55)'; c.font = 'bold 28px sans-serif'; c.fillText('TACTICAL  TRAINING  RANGE  ·  SECTOR  07', w / 2, h - 34);
    });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(7.4, 1.38), new THREE.MeshBasicMaterial({ map: signTex, fog: false }));
    sign.name = 'menuRangeSign'; add(sign, 0, 5.35, -15.63);

    // —— 射击靶道：木隔板 + 射击台 + 枪械剪影板
    const wood = 0x4b3b2c, woodD = 0x2f251c, metal = 0x232930;
    add(pbox(23, 0.14, 1.35, wood, 'floor', 'wood'), 0, 1.02, -4.35);            // 射击台台面
    for (let i = -3; i <= 3; i++) {
      const px = i * 3.4;
      add(pbox(0.14, 1.0, 1.1, woodD, 'panel', 'wood'), px, 0.5, -4.35);
      if (i < 3) add(pbox(0.12, 1.75, 8.4, wood, 'wall', 'wood'), px + 1.7, 0.88, -8.55);   // 靶道隔板（随靶墙拉长）
    }
    add(pbox(23, 1.05, 0.12, woodD, 'wall', 'wood'), 0, 0.53, -12.95);             // 靶道尽头挡板
    for (let i = 0; i < 6; i++) {                                                  // 台面上的弹药箱 / 弹匣
      const bx = -8 + i * 3.2;
      add(pbox(0.62, 0.34, 0.42, 0x3d4a3a, 'panel', 'wood'), bx, 1.27, -4.25);
      add(pbox(0.5, 0.18, 0.3, 0x8a6a32, 'crate', 'wood'), bx + 0.5, 1.2, -4.42);
    }

    // —— 两侧道具：左墙武器架、右墙弹药箱堆 / 油桶、角落沙袋
    // 武器架（左）
    add(pbox(0.35, 0.35, 5.2, metal, 'panel', 'metal'), -13.4, 2.5, 1.2);
    add(pbox(0.35, 0.35, 5.2, metal, 'panel', 'metal'), -13.4, 1.35, 1.2);
    for (let k = 0; k < 5; k++) {
      const gz = -1.0 + k * 1.05;
      add(pbox(0.16, 1.7, 0.15, 0x191d22, 'panel', 'metal'), -13.35, 1.95, gz);
      add(pbox(0.2, 0.5, 0.3, 0x222831, 'panel', 'metal'), -13.32, 1.8, gz + 0.05);
    }
    // 弹药箱堆（右）
    [[11.4, 2.2, 0], [11.4, 2.3, 1.25], [12.5, 2.1, 0.4], [11.5, 1.25, 0.65]].forEach((p, i) => {
      add(pbox(1.15, 0.8, 0.92, i % 2 ? 0x4d5a3c : 0x5a4a32, 'panel', 'wood'), p[0], p[1], p[2]);
    });
    for (const bz of [3.6, 4.5]) { add(pcyl(0.34, 1.05, 0x3a4a52, 'metal', 'container'), 12.9, 0.525, bz); add(pcyl(0.35, 0.06, 0x22272c, 'metal', 'container'), 12.9, 1.08, bz); }
    // 沙袋掩体（后墙两角）
    for (const sx of [-12.3, 12.3]) for (let k = 0; k < 3; k++) add(pbox(2.1 - k * 0.25, 0.36, 0.72, 0x8a7a56, 'bag', 'concrete'), sx, 0.2 + k * 0.32, -14.4);
    // 近景长桌与长凳（右侧稍后，丰富画面边缘）
    add(pbox(2.8, 0.12, 0.9, wood, 'floor', 'wood'), 8.4, 0.92, 2.8);
    add(pbox(0.2, 0.85, 0.8, woodD, 'panel', 'wood'), 7.25, 0.44, 2.8);
    add(pbox(0.2, 0.85, 0.8, woodD, 'panel', 'wood'), 9.55, 0.44, 2.8);

    // —— 天花板嵌入式方形白色平板灯 ×3（左 / 中 / 右，齐平嵌入顶棚），不再有吊灯/光锥/光斑/聚光灯
    const panelFrameMat = new THREE.MeshLambertMaterial({ color: 0x3b4046 });
    const panelMat = new THREE.MeshBasicMaterial({ color: 0xf4f7ff, fog: false });
    const ceilingPanels = [];
    for (const [lx, lz] of [[-8.0, -9.0], [0, -9.0], [8.0, -9.0]]) {
      add(new THREE.Mesh(new THREE.BoxGeometry(3.86, 0.07, 3.86), panelFrameMat), lx, 7.355, lz);
      const plate = add(new THREE.Mesh(new THREE.BoxGeometry(3.46, 0.05, 3.46), panelMat), lx, 7.31, lz);
      plate.name = 'menuCeilingPanel';
      ceilingPanels.push({ x: lx, y: 7.31, z: lz });
      const pl = new THREE.PointLight(0xf5f7ff, 0.62, 20, 1.25);
      pl.position.set(lx, 6.85, lz + 3.2); sc.add(pl);
    }
    // 均匀明亮的室内冷白基础照明（取消原暗色暖光吊灯体系）
    add(new THREE.HemisphereLight(0xa4afbf, 0x434a3c, 1.0), 0, 8, 0);
    const amb = new THREE.AmbientLight(0x9aa3b2, 0.48); sc.add(amb);
    const fill = new THREE.DirectionalLight(0xe2e8f2, 0.62); fill.position.set(-4, 7, 8); sc.add(fill);
    const rearFill = new THREE.DirectionalLight(0xc7d0de, 0.28); rearFill.position.set(3, 6, -8); sc.add(rearFill);

    this.menuSpot = { x: 0, z: 0.2 };
    this.menuOps = []; this.menuSquad = [];
    this.randomizeMenuSquad();
    this.menuT = 0;
    // 供测试与后续系统识别：明亮的室内训练场（灰墙 / 军绿地板 / 深灰天花板 / 3 盏嵌顶方灯）
    const info = { style: 'indoor-training-range', dark: false, lamps: [], spotlights: 0, ceilingPanels: ceilingPanels.length, panels: ceilingPanels, targets: 4, ceiling: 7.55, depth: 32, backWallZ: -16.0, ceilingDepth: 28, floorY: 0, wallColor: 0x70747a, floorColor: 0x4c5b3a, ceilingColor: 0x24282d };
    sc.userData.menuRange = info;
    this.menuRange = info;
    this.menuMap = { id: 'menu_range', baseId: 'menu_range', group: sc, colliders: [], meta: { id: 'menu_range', name: '战术训练场', kind: 'indoor', sky: 0x15181d, fog: 0x1c2026, gnd: 0x4c5b3a }, size: 34 };
  },

  /* 第 38 批：大厅 3D 展示干员随机 —— 每次进入大厅重新随机 2 男 2 女角色 + 4 把不同枪械 + 随机枪皮，不再是写死的 4 套外观 */
  randomizeMenuSquad() {
    const sc = this.menuScene, spot = this.menuSpot;
    if (!sc || !spot) return;
    (this.menuOps || []).forEach(o => { if (o.g) { if (G.disposeMenuOperator) G.disposeMenuOperator(o.g); if (o.g.parent) o.g.parent.remove(o.g); } });
    this.menuOps = []; this.menuSquad = [];
    const shuffle = (arr) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
    const female = [], male = [];
    OUTFITS.forEach((o, i) => { if (o.sex === 'female') female.push(i); else male.push(i); });
    const outIdx = [];
    shuffle(female).slice(0, 2).forEach(i => outIdx.push({ outfit: i, gender: 'female' }));
    shuffle(male).slice(0, 2).forEach(i => outIdx.push({ outfit: i, gender: 'male' }));
    while (outIdx.length < 4) outIdx.push({ outfit: Math.floor(Math.random() * OUTFITS.length), gender: Math.random() < 0.5 ? 'female' : 'male' });
    const picks = shuffle(outIdx);
    const gunPool = (typeof WEAPONS !== 'undefined' ? WEAPONS : []).filter(w => w && !w.melee && w.cls !== '近战' && w.cls !== '火箭筒');
    const guns = shuffle(gunPool.length ? gunPool : [{ id: 'm4a1' }]).slice(0, 4);
    const skins = (G.GUN_SKINS && G.GUN_SKINS.length) ? G.GUN_SKINS : [{ id: undefined }];
    const slots = [
      { x: -1.55, z: 0.5, yaw: Math.PI + 0.35 },
      { x: -0.55, z: -0.35, yaw: Math.PI + 0.12 },
      { x: 0.5, z: -0.45, yaw: Math.PI - 0.15 },
      { x: 1.6, z: 0.55, yaw: Math.PI - 0.4 }
    ];
    slots.forEach((p, i) => {
      const pick = picks[i % picks.length];
      const w = guns[i % guns.length] || { id: 'm4a1' };
      const sk = skins[Math.floor(Math.random() * skins.length)];
      const g = buildOperator({ gender: pick.gender, outfit: pick.outfit, weapon: w.id, skin: sk ? sk.id : undefined, menuOnly: true });
      g.position.set(spot.x + p.x, 0, spot.z + p.z);
      g.rotation.y = p.yaw;
      sc.add(g);
      this.menuOps.push({ g, base: g.position.clone(), baseYaw: p.yaw, ph: i * 1.7 });
      this.menuSquad.push({ gender: pick.gender, outfit: pick.outfit, outfitName: OUTFITS[pick.outfit] ? OUTFITS[pick.outfit].name : '', weapon: w.id, weaponName: w.name || w.id, skin: sk ? sk.id : '', skinName: sk ? sk.name : '' });
    });
  },
  updateMenu(dt) {
    this.menuT += dt;
    const s = this.menuSpot;
    const a = Math.sin(this.menuT * 0.22) * 0.62 - 0.12;
    this.menuCamera.position.set(s.x + Math.sin(a) * 5.6, 1.72 + Math.sin(this.menuT * 0.3) * 0.12, s.z + Math.cos(a) * 5.6);
    this.menuCamera.lookAt(s.x, 1.42, s.z - 0.1);
    for (const o of this.menuOps) {
      o.g.position.y = o.base.y + Math.sin(this.menuT * 1.6 + o.ph) * 0.012;
      o.g.rotation.y = o.baseYaw + Math.sin(this.menuT * 0.7 + o.ph) * 0.05;
      if (G.updateOperatorBlink) G.updateOperatorBlink(o.g, dt);   // 第 148 批：大厅干员随机眨眼
      if (G.updateOperatorHair) G.updateOperatorHair(o.g, dt, 0.9 + 0.35 * Math.sin(this.menuT * 0.8 + o.ph));   // 第 149 批：大厅发型随微风轻摆
    }
  },

  /* ============================ 第 66/68 批：多档画质（FXAA + 锐化/泛光/调色 + 阴影规格 + 日夜天象） ============================ */
  gfxPreset(q) {
    const key = q || (G.S && G.S.settings && G.S.settings.quality) || 'mid';
    const T = G.GFX_PRESETS || {};
    return T[key] || T.mid || { key: 'mid', label: '均衡', tier: 1, baseDpr: 1.4, shadow: true, shadowSize: 1024, shadowRange: 26, sat: 1.05, con: 1.03, bri: 0, temp: 0, vignette: 0, sharpen: 0, bloom: 0, grain: 0, dirt: 1, flare: 1, stars: 360 };
  },
  _applyShadowPreset() {
    // 第 68 批：阴影随画质档位切换（关闭 → 1024 → 2048 → 3072 → 4096；桌面均衡档起启用，移动端极致/电影档启用）
    const qp = this.gfxPreset(), tier = qp.tier || 0;
    const want = !!qp.shadow && (!this.isTouch || tier >= 3);
    this.shadowEnabled = want;
    try { if (this.renderer && this.renderer.shadowMap) this.renderer.shadowMap.enabled = want; } catch (e) { }
    const d = this.map && this.map.dir;
    if (d) {
      d.castShadow = want;
      if (want) {
        try {
          const maxS = (this.renderer && this.renderer.capabilities && this.renderer.capabilities.maxTextureSize) || 4096;
          const sz = Math.max(512, Math.min(maxS, qp.shadowSize || 1024));
          if (d.shadow.mapSize.x !== sz) {
            d.shadow.mapSize.set(sz, sz);
            if (d.shadow.map) { try { d.shadow.map.dispose(); } catch (e) { } d.shadow.map = null; }
          }
          const sc = d.shadow.camera, R = qp.shadowRange || 26;
          sc.left = -R; sc.right = R; sc.top = R; sc.bottom = -R; sc.near = 1; sc.far = 120; sc.updateProjectionMatrix();
          d.shadow.bias = tier >= 3 ? -0.0009 : -0.0014;
          d.shadow.normalBias = tier >= 3 ? 0.018 : 0.025;
          if (d.target && d.target.parent !== this.scene) this.scene.add(d.target);
          if (this.map.ground) this.map.ground.receiveShadow = true;
          if (this.map.group) this.map.group.traverse(o => {
            if (o.isMesh && o !== this.map.ground && o.userData && o.userData.mergedStatic) { o.castShadow = true; o.receiveShadow = true; }
          });
        } catch (e) { }
      }
    }
    if (want) {
      // 对局中切到更高画质时，为尚未挂载投影代理的角色即时补上
      const ensureProxy = (mesh) => {
        if (!mesh || mesh.getObjectByName('shadowProxy') || typeof actorShadowProxy !== 'function') return;
        try { mesh.add(actorShadowProxy()); } catch (e) { }
      };
      if (this.player && this.player.mesh) ensureProxy(this.player.mesh);
      for (const a of this.actors || []) if (a && a.isBot && a.mesh) ensureProxy(a.mesh);
    }
  },
  _applyPostPreset() {
    if (!this.fxMat) return;
    const qp = this.gfxPreset(), u = this.fxMat.uniforms, ps = this.powerSaveOn();
    // 第 69 批：手机省电模式保留 FXAA 与轻调色，关闭锐化 / 泛光 / 颗粒（每像素少采样 9 次）并压低暗角
    const sharpen = ps ? 0 : (qp.sharpen || 0);
    const bloom = ps ? 0 : (qp.bloom || 0);
    const grain = ps ? 0 : (qp.grain || 0);
    const vig = ps ? Math.min(qp.vignette || 0, 0.05) : (qp.vignette || 0);
    if (u.uGrade) u.uGrade.value.set(qp.sat || 1, qp.con || 1, qp.bri || 0, (qp.temp || 0) + (this._night ? -0.016 : 0));
    if (u.uVignette) u.uVignette.value = vig;
    if (u.uSharpen) u.uSharpen.value = sharpen;
    if (u.uBloom) u.uBloom.value = bloom;
    if (u.uGrain) u.uGrain.value = grain;
    if (u.uSmaaSteps) u.uSmaaSteps.value = ps ? 6 : (qp.tier >= 2 ? 14 : 10);   // 第 83 批：SMAA 边缘搜索步数（省电 6 步 / 均衡 10 / 高画质 14）
  },
  refreshGfx() {
    // 画质档位 / 画质增强开关 / 省电模式变化后即时生效（无需重进对局）
    this._lensIdle = false; this._menuDtAcc = 0;
    const qp = this.gfxPreset();
    this._applyShadowPreset();
    this._applyPostPreset();
    if (this.lensCv) {
      const on = G.S.settings.fxEnh !== false;
      if (!on) this.clearLensFx(); else if (this.state === 'battle') this.lensCv.style.display = 'block';
    }
    if (this._night && this.state === 'battle') { try { this._ensureStarfield(qp.stars || 0); } catch (e) { } }
    this.resize(true);   // 第 70 批：画质 / 省电设置变更立即生效（强制刷新像素比，不等下次进战斗）
  },
  _initPostFx() {
    /* 第 83 批：把原来一坨 FXAA 换成 SMAA（子像素形态学抗锯齿，2 pass + 最终合成）：
     *   Pass1 边缘检测（fxEdgeMat → fxEdgeTarget，RG 两通道分别存水平 / 垂直边沿）
     *   Pass2 最终合成（fxMat）：沿边沿走到尽头 → 用三角覆盖率做形态学混合（SMAA 混合权重）
     *        随后照旧叠加锐化 / 高光泛光 / 调色 / 暗角 / 胶片颗粒 —— 保留原五档画质与省电语义。 */
    try {
      const r = this.renderer;
      this.fxTarget = new THREE.WebGLRenderTarget(256, 144, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat, depthBuffer: true, stencilBuffer: false });
      this.fxTarget.texture.generateMipmaps = false;
      this.fxTarget.texture.name = 'smaaColorTarget';
      // SMAA 边缘纹理（8bit RGBA，线性采样）
      this.fxEdgeTarget = new THREE.WebGLRenderTarget(256, 144, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat, depthBuffer: false, stencilBuffer: false });
      this.fxEdgeTarget.texture.generateMipmaps = false;
      this.fxEdgeTarget.texture.name = 'smaaEdgeTarget';
      this.fxCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      this.fxScene = new THREE.Scene();
      // ---- Pass 1：SMAA 边缘检测（亮度二阶差分，水平 / 垂直各一通道）----
      const edgeMat = new THREE.ShaderMaterial({
        depthTest: false, depthWrite: false,
        uniforms: { tDiffuse: { value: this.fxTarget.texture }, uTexel: { value: new THREE.Vector2(1 / 256, 1 / 144) } },
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: [
          'uniform sampler2D tDiffuse; uniform vec2 uTexel; varying vec2 vUv;',
          'float smaaLuma(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }',
          'void main(){',
          '  vec2 t = uTexel;',
          '  float lM = smaaLuma(texture2D(tDiffuse, vUv).rgb);',
          '  float lN = smaaLuma(texture2D(tDiffuse, vUv + vec2(0.0, -t.y)).rgb);',
          '  float lS = smaaLuma(texture2D(tDiffuse, vUv + vec2(0.0,  t.y)).rgb);',
          '  float lW = smaaLuma(texture2D(tDiffuse, vUv + vec2(-t.x, 0.0)).rgb);',
          '  float lE = smaaLuma(texture2D(tDiffuse, vUv + vec2( t.x, 0.0)).rgb);',
          '  float lNW = smaaLuma(texture2D(tDiffuse, vUv + vec2(-t.x, -t.y)).rgb);',
          '  float lNE = smaaLuma(texture2D(tDiffuse, vUv + vec2( t.x, -t.y)).rgb);',
          '  float lSW = smaaLuma(texture2D(tDiffuse, vUv + vec2(-t.x,  t.y)).rgb);',
          '  float lSE = smaaLuma(texture2D(tDiffuse, vUv + vec2( t.x,  t.y)).rgb);',
          '  // 水平边沿（线沿 x 走、亮度沿 y 跳）：上下两侧的二阶差分 + 中心上下跳变',
          '  float edgeH = abs(lNW + lNE - 2.0 * lN) + abs(lSW + lSE - 2.0 * lS) + abs(lN - lS) * 0.8;',
          '  // 垂直边沿（线沿 y 走、亮度沿 x 跳）',
          '  float edgeV = abs(lNW + lSW - 2.0 * lW) + abs(lNE + lSE - 2.0 * lE) + abs(lW - lE) * 0.8;',
          '  // 局部对比度阈值（SMAA 0.05~0.08 区间）：低对比度不处理，避免糊平细节',
          '  float vis = max(max(max(lN, lS), max(lW, lE)), lM);',
          '  float thr = 0.045 + vis * 0.06;',
          '  float eH = step(thr, edgeH); float eV = step(thr, edgeV);',
          '  if (eH > eV) eV = 0.0; else eH = 0.0;',      // 同时命中取更强的一侧，避免十字双糊
          '  gl_FragColor = vec4(eH, eV, 0.0, 1.0);',
          '}'
        ].join('\n')
      });
      this.fxEdgeMat = edgeMat;
      const edgeQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), edgeMat);
      edgeQuad.frustumCulled = false;
      this.fxEdgeScene = new THREE.Scene();
      this.fxEdgeScene.add(edgeQuad);
      // ---- Pass 2：SMAA 混合权重 + 后处理合成 ----
      const mat = new THREE.ShaderMaterial({
        depthTest: false, depthWrite: false,
        uniforms: {
          tDiffuse: { value: this.fxTarget.texture }, tEdges: { value: this.fxEdgeTarget.texture }, uTexel: { value: new THREE.Vector2(1 / 256, 1 / 144) },
          uGrade: { value: new THREE.Vector4(1, 1, 0, 0) }, uVignette: { value: 0 }, uSharpen: { value: 0 }, uBloom: { value: 0 }, uGrain: { value: 0 }, uTime: { value: 0 }, uSmaaSteps: { value: 12 }, uVision: { value: 0 }, uVisionK: { value: 0 }
        },
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: [
          'uniform sampler2D tDiffuse; uniform sampler2D tEdges; uniform vec2 uTexel; varying vec2 vUv;',
          'uniform vec4 uGrade; uniform float uVignette, uSharpen, uBloom, uGrain, uTime, uSmaaSteps, uVision, uVisionK;',
          'float fxLuma(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }',
          '// SMAA 形态学覆盖率：d = 到最近端点的距离，len = 边沿总长；端点最大 0.5，向中段线性衰减',
          'float smaaCoverage(float d, float len){ return 0.5 * clamp(1.0 - (d + 0.5) / max(len, 1.0), 0.0, 1.0); }',
          'void main(){',
          '  vec3 rgbM = texture2D(tDiffuse, vUv).rgb;',
          '  vec2 edges = texture2D(tEdges, vUv).rg;',
          '  vec3 outc = rgbM;',
          '  // ---- 水平边沿：沿 x 向两侧搜索边沿尽头 ----',
          '  if (edges.r > 0.5) {',
          '    float l = 0.0, r = 0.0;',
          '    for (int i = 1; i <= 16; i++) {',
          '      float fi = float(i); if (fi > uSmaaSteps) break;',
          '      if (texture2D(tEdges, vUv - vec2(uTexel.x * fi, 0.0)).r < 0.5) break; l = fi;',
          '    }',
          '    for (int i = 1; i <= 16; i++) {',
          '      float fi = float(i); if (fi > uSmaaSteps) break;',
          '      if (texture2D(tEdges, vUv + vec2(uTexel.x * fi, 0.0)).r < 0.5) break; r = fi;',
          '    }',
          '    float len = l + r + 1.0;',
          '    float w = smaaCoverage(min(l, r), len);',
          '    if (w > 0.002) {',
          '      vec3 cu = texture2D(tDiffuse, vUv + vec2(0.0, -uTexel.y)).rgb;',
          '      vec3 cd = texture2D(tDiffuse, vUv + vec2(0.0,  uTexel.y)).rgb;',
          '      // 跨边沿取差异更大的那一侧颜色做混合（真正的边界另一侧）',
          '      float lm = fxLuma(rgbM);',
          '      float du = abs(fxLuma(cu) - lm), dd = abs(fxLuma(cd) - lm);',
          '      vec3 other = (du >= dd) ? cu : cd;',
          '      outc = mix(outc, other, w);',
          '    }',
          '  }',
          '  // ---- 垂直边沿：沿 y 向两侧搜索边沿尽头 ----',
          '  if (edges.g > 0.5) {',
          '    float u = 0.0, d = 0.0;',
          '    for (int i = 1; i <= 16; i++) {',
          '      float fi = float(i); if (fi > uSmaaSteps) break;',
          '      if (texture2D(tEdges, vUv - vec2(0.0, uTexel.y * fi)).g < 0.5) break; u = fi;',
          '    }',
          '    for (int i = 1; i <= 16; i++) {',
          '      float fi = float(i); if (fi > uSmaaSteps) break;',
          '      if (texture2D(tEdges, vUv + vec2(0.0, uTexel.y * fi)).g < 0.5) break; d = fi;',
          '    }',
          '    float len = u + d + 1.0;',
          '    float w = smaaCoverage(min(u, d), len);',
          '    if (w > 0.002) {',
          '      vec3 cl = texture2D(tDiffuse, vUv + vec2(-uTexel.x, 0.0)).rgb;',
          '      vec3 cr = texture2D(tDiffuse, vUv + vec2( uTexel.x, 0.0)).rgb;',
          '      float lm = fxLuma(outc);',
          '      float dl = abs(fxLuma(cl) - lm), dr = abs(fxLuma(cr) - lm);',
          '      vec3 other = (dl >= dr) ? cl : cr;',
          '      outc = mix(outc, other, w);',
          '    }',
          '  }',
          '  if (uSharpen > 0.001) {',
          '    vec3 nb = 0.25 * (texture2D(tDiffuse, vUv + vec2(uTexel.x * 1.7, 0.0)).rgb + texture2D(tDiffuse, vUv - vec2(uTexel.x * 1.7, 0.0)).rgb + texture2D(tDiffuse, vUv + vec2(0.0, uTexel.y * 1.7)).rgb + texture2D(tDiffuse, vUv - vec2(0.0, uTexel.y * 1.7)).rgb);',
          '    outc = clamp(outc + (outc - nb) * uSharpen, 0.0, 1.0);',
          '  }',
          '  if (uBloom > 0.001) {',
          '    vec3 bv = 0.25 * (texture2D(tDiffuse, vUv + vec2(uTexel.x * 2.6, uTexel.y * 1.9)).rgb + texture2D(tDiffuse, vUv + vec2(-uTexel.x * 2.6, uTexel.y * 1.9)).rgb + texture2D(tDiffuse, vUv + vec2(uTexel.x * 2.6, -uTexel.y * 1.9)).rgb + texture2D(tDiffuse, vUv + vec2(-uTexel.x * 2.6, -uTexel.y * 1.9)).rgb);',
          '    float bl = max(fxLuma(bv) - 0.68, 0.0);',
          '    outc += bv * (bl * uBloom * 1.9);',
          '  }',
          '  float gl = fxLuma(outc); outc = mix(vec3(gl), outc, uGrade.x);',
          '  outc = (outc - 0.5) * uGrade.y + 0.5 + uGrade.z;',
          '  outc += vec3(uGrade.w, uGrade.w * 0.35, -uGrade.w * 0.6);',
          '  if (uVignette > 0.001) { vec2 q = vUv - 0.5; outc *= 1.0 - uVignette * smoothstep(0.06, 0.52, dot(q, q)); }',
          '  if (uGrain > 0.001) { float gn = fract(sin(dot(vUv * 91.7 + fract(uTime) * 7.3, vec2(12.9898, 78.233))) * 43758.5453); outc += (gn - 0.5) * uGrain; }',
          '  // 第 151 批：夜视仪（绿色单色增亮）/ 热成像（冷底→橙黄热源）后处理视觉',
          '  // 第 191 批：敌方热能标记 —— 场景内热源精灵用品红标记色 (r=1,g=0,b=1) 绘制，这里转为橙红→亮黄热源',
          '  if (uVision > 0.5 && uVisionK > 0.001) {',
          '    float heatM = clamp(min(outc.r, outc.b) - outc.g, 0.0, 1.0);',
          '    heatM = smoothstep(0.08, 0.52, heatM);',
          '    float vl = fxLuma(outc);',
          '    vec3 vis;',
          '    if (uVision > 1.5) {',
          '      // 热成像：先做暗场增益（夜间/浓雾下也能看到冷热层次），再映射冷蓝紫 → 暗橙 → 橙黄热源',
          '      float tv = clamp(pow(max(vl, 0.0), 0.50) * 1.15, 0.0, 1.0);',
          '      float ht = smoothstep(0.04, 0.92, tv);',
          '      vec3 cold = vec3(0.018, 0.028, 0.105);',
          '      vec3 mid = vec3(0.42, 0.11, 0.055);',
          '      vec3 hot = vec3(1.0, 0.86, 0.36);',
          '      vis = mix(cold, mix(mid, hot, smoothstep(0.42, 0.90, tv)), ht);',
          '      vis *= 0.94 + 0.06 * sin(vUv.y * 680.0);',
          '      vec3 thot = mix(vec3(1.0, 0.36, 0.08), vec3(1.0, 0.98, 0.82), smoothstep(0.35, 0.95, heatM));',
          '      vis = mix(vis, thot, heatM * 0.94);',
          '    } else {',
          '      float nt = clamp(pow(max(vl, 0.0), 0.70) * 1.65 + 0.028, 0.0, 1.0);',
          '      vis = vec3(0.055, 0.20, 0.085) * 0.35 + vec3(0.16, 1.0, 0.26) * nt;',
          '      vis *= 0.93 + 0.07 * sin(vUv.y * 900.0);',
          '      vec3 nhot = mix(vec3(1.0, 0.10, 0.005), vec3(1.0, 0.36, 0.06), smoothstep(0.15, 0.85, heatM));',
          '      vis = mix(vis, nhot, heatM * 0.96);',
          '    }',
          '    outc = mix(outc, vis, clamp(uVisionK, 0.0, 1.0));',
          '  }',
          '  gl_FragColor = vec4(clamp(outc, 0.0, 1.0), 1.0);',
          '  #include <colorspace_fragment>',
          '}'
        ].join('\n')
      });
      this.fxMat = mat;
      const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
      quad.frustumCulled = false;
      this.fxScene.add(quad);
      this.fxSupported = true;
      this._syncFxTarget();
    } catch (e) { this.fxSupported = false; }
  },
  _syncFxTarget() {
    if (!this.renderer || !this.fxTarget) return;
    try {
      const v = this._fxSizeTmp || (this._fxSizeTmp = new THREE.Vector2());
      this.renderer.getDrawingBufferSize(v);
      const w = Math.max(2, Math.round(v.x || 2)), h = Math.max(2, Math.round(v.y || 2));
      if (this.fxTarget.width !== w || this.fxTarget.height !== h) {
        this.fxTarget.setSize(w, h);
        if (this.fxEdgeTarget) this.fxEdgeTarget.setSize(w, h);
        if (this.fxMat) this.fxMat.uniforms.uTexel.value.set(1 / w, 1 / h);
        if (this.fxEdgeMat) this.fxEdgeMat.uniforms.uTexel.value.set(1 / w, 1 / h);
      }
    } catch (e) { }
  },
  render3D(scene, cam) {
    // 统一 3D 渲染入口：开启画质增强时走 FXAA 后处理，否则/失败时直接渲染
    const r = this.renderer;
    if (!r) return;
    const useFx = this.fxSupported && this.fxTarget && this.fxMat && !(G.S && G.S.settings && G.S.settings.fxEnh === false);
    if (useFx) {
      try {
        this._syncFxTarget();
        r.setRenderTarget(this.fxTarget);
        r.render(scene, cam);
        const _ri = r.info && r.info.render; this._mainRenderInfo = { calls: _ri ? _ri.calls : 0, triangles: _ri ? _ri.triangles : 0 };   // 第 109 批：记录主场景真实 draw/tri（后处理 pass 会覆盖 r.info，不能等帧末再读）
        // 第 83 批：SMAA Pass 1 —— 边缘检测（scene → fxEdgeTarget）
        if (this.fxEdgeMat && this.fxEdgeTarget && this.fxEdgeScene) {
          r.setRenderTarget(this.fxEdgeTarget);
          r.render(this.fxEdgeScene, this.fxCam);
        }
        r.setRenderTarget(null);
        if (this.fxMat.uniforms.uTime) this.fxMat.uniforms.uTime.value = this.time || 0;
        r.render(this.fxScene, this.fxCam);   // SMAA Pass 2：形态学混合 + 后处理合成
        return;
      } catch (e) {
        this.fxSupported = false;
        try { r.setRenderTarget(null); } catch (e2) { }
      }
    }
    r.render(scene, cam);
    const _ri2 = r.info && r.info.render; this._mainRenderInfo = { calls: _ri2 ? _ri2.calls : 0, triangles: _ri2 ? _ri2.triangles : 0 };
  },
  _initLensFx() {
    try {
      this.lensCv = document.getElementById('lensFx');
      if (!this.lensCv) return;
      this.lensCtx = this.lensCv.getContext('2d', { alpha: true });
      this._lensFlash = 0; this._sunVis = 0; this._lensState = '';
      // 预渲染脏镜贴图：灰尘微粒 / 指纹油渍 / 雨滴水痕 / 镜片细划痕（确定性随机，每次进入一致）
      const w = 640, h = 360, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      const c = cv.getContext('2d'); let seed = 0x51f15e;
      const R = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
      for (let i = 0; i < 14; i++) {
        const x = R() * w, y = R() * h, r = 26 + R() * 74;
        const g = c.createRadialGradient(x, y, 1, x, y, r);
        g.addColorStop(0, 'rgba(225,232,238,' + (0.022 + R() * 0.032).toFixed(3) + ')'); g.addColorStop(0.65, 'rgba(200,210,220,0.012)'); g.addColorStop(1, 'rgba(200,210,220,0)');
        c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
      }
      for (let i = 0; i < 150; i++) {
        const x = R() * w, y = R() * h, r = 0.4 + R() * R() * 2.1;
        c.fillStyle = R() < 0.28 ? 'rgba(255,250,240,' + (0.06 + R() * 0.16).toFixed(3) + ')' : 'rgba(190,200,208,' + (0.04 + R() * 0.10).toFixed(3) + ')';
        c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
      }
      for (let i = 0; i < 14; i++) {
        const x = R() * w, y = R() * h, r = 1.5 + R() * 4.8;
        c.fillStyle = 'rgba(210,220,230,0.035)'; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
        c.strokeStyle = 'rgba(255,255,255,0.09)'; c.lineWidth = 0.8; c.beginPath(); c.arc(x, y, r, Math.PI * 0.85, Math.PI * 1.6); c.stroke();
      }
      for (let i = 0; i < 16; i++) {
        const x = R() * w, y = R() * h, len = 18 + R() * 70;
        c.strokeStyle = 'rgba(235,240,245,' + (0.035 + R() * 0.075).toFixed(3) + ')'; c.lineWidth = 0.6 + R() * 0.8;
        c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + len * 0.5, y + (R() - 0.5) * 14, x + len, y + (R() - 0.5) * 20); c.stroke();
      }
      for (let k = 0; k < 3; k++) {
        const cx0 = R() * w, cy0 = R() * h;
        for (let i = 0; i < 9; i++) {
          c.strokeStyle = 'rgba(230,236,242,0.05)'; c.lineWidth = 0.9;
          c.beginPath(); c.ellipse(cx0, cy0, 10 + i * 3.3, 5 + i * 1.8, k * 1.1, Math.PI * 0.15, Math.PI * 0.95); c.stroke();
        }
      }
      this._dirtCv = cv;
      const sp = document.createElement('style'); // 保证脏镜画布位于 3D 场景之上、UI 之下
      this.lensCv.style.display = 'none';
    } catch (e) { this.lensCv = null; this.lensCtx = null; }
  },
  clearLensFx() {
    if (this.lensCv) { try { this.lensCv.style.display = 'none'; } catch (e) { } }
    if (this.lensCtx && this._lensW) { try { this.lensCtx.clearRect(0, 0, this._lensW, this._lensH); } catch (e) { } }
    this._lensState = ''; this._lensIdle = false; this._lensIdleA = -1;
  },
  _buildMoonTexture() {
    // 第 68 批：冷色满月贴图（月海 / 陨石坑 / 月晕），用于夜晚地图替换太阳
    try {
      const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c = cv.getContext('2d');
      let g = c.createRadialGradient(128, 128, 44, 128, 128, 127);
      g.addColorStop(0, 'rgba(205,224,255,0.62)'); g.addColorStop(0.3, 'rgba(155,188,255,0.30)'); g.addColorStop(0.66, 'rgba(88,128,226,0.11)'); g.addColorStop(1, 'rgba(36,64,150,0)');
      c.fillStyle = g; c.beginPath(); c.arc(128, 128, 127, 0, TAU); c.fill();
      g = c.createRadialGradient(104, 100, 4, 128, 128, 70);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.34, '#eef4ff'); g.addColorStop(0.76, '#c6d5f2'); g.addColorStop(1, '#8fa5d0');
      c.fillStyle = g; c.beginPath(); c.arc(128, 128, 68, 0, TAU); c.fill();
      c.save(); c.beginPath(); c.arc(128, 128, 67, 0, TAU); c.clip();
      const maria = [[96, 104, 22, 15, -0.35], [150, 96, 17, 12, 0.35], [154, 148, 24, 17, 0.2], [106, 162, 16, 12, -0.2], [128, 128, 11, 9, 0.1]];
      for (const m of maria) { c.fillStyle = 'rgba(74,96,142,0.42)'; c.beginPath(); c.ellipse(m[0], m[1], m[2], m[3], m[4], 0, TAU); c.fill(); }
      const craters = [[84, 132, 7], [138, 114, 5], [116, 150, 6], [160, 124, 4], [108, 86, 4], [144, 166, 5], [176, 118, 3.2]];
      for (const q of craters) {
        c.fillStyle = 'rgba(80,104,150,0.46)'; c.beginPath(); c.arc(q[0], q[1], q[2], 0, TAU); c.fill();
        c.strokeStyle = 'rgba(255,255,255,0.42)'; c.lineWidth = 1.1; c.beginPath(); c.arc(q[0] - 0.7, q[1] - 0.7, q[2], Math.PI * 0.85, Math.PI * 1.65); c.stroke();
      }
      c.restore();
      // 月面边缘冷光描边
      c.strokeStyle = 'rgba(232,242,255,0.72)'; c.lineWidth = 2.1; c.beginPath(); c.arc(128, 128, 67.5, 0, TAU); c.stroke();
      const tx = new THREE.CanvasTexture(cv); tx.anisotropy = 8; tx.needsUpdate = true; tx.name = 'moonTexture'; return tx;
    } catch (e) { return null; }
  },
  _ensureStarfield(n) {
    // 第 68 批：夜晚地图星空（随画质档位 180 / 360 / 560 / 800 / 1100 星；渲染为像素风 Points）
    n = Math.max(0, n | 0);
    if (this.starField && this.starField.parent && this.starField.parent !== this.scene) { try { this.starField.parent.remove(this.starField); } catch (e) { } }
    if (n <= 0) { if (this.starField && this.starField.parent) this.starField.parent.remove(this.starField); return; }
    try {
      if (!this._starGeo || this._starN !== n) {
        if (this._starGeo) { try { this._starGeo.dispose(); } catch (e) { } }
        const pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
        let seed = 0x7a11ce;
        const R = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
        for (let i = 0; i < n; i++) {
          const ang = R() * TAU, rad = 232 + R() * 26;
          let y = 10 + Math.pow(R(), 0.82) * 224;
          // 约 1/3 星星聚成斜向银河带，其余均匀散布
          if (i % 3 === 0) { y = 52 + Math.sin(ang * 2.0 + 0.6) * 34 + (R() - 0.5) * 44; y = Math.max(8, y); }
          pos[i * 3] = Math.cos(ang) * rad; pos[i * 3 + 1] = y; pos[i * 3 + 2] = Math.sin(ang) * rad;
          const br = 0.55 + Math.pow(R(), 2.2) * 0.45;
          if (i % 11 === 0) { col[i * 3] = 1.0 * br; col[i * 3 + 1] = 0.87 * br; col[i * 3 + 2] = 0.66 * br; }
          else if (i % 4 === 0) { col[i * 3] = 0.66 * br; col[i * 3 + 1] = 0.80 * br; col[i * 3 + 2] = 1.0 * br; }
          else { col[i * 3] = 0.92 * br; col[i * 3 + 1] = 0.95 * br; col[i * 3 + 2] = 1.0 * br; }
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
        this._starGeo = geo; this._starN = n;
      }
      if (!this.starField) {
        const mat = new THREE.PointsMaterial({ size: 2.0, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0.94, depthWrite: false, depthTest: true, fog: false });
        this.starField = new THREE.Points(this._starGeo, mat);
        this.starField.frustumCulled = false; this.starField.renderOrder = -5; this.starField.name = 'starField';
      } else if (this.starField.geometry !== this._starGeo) {
        this.starField.geometry = this._starGeo;   // 档位变化重建星图后必须挂到已有 Points 上
      }
      if (this.starField.parent !== this.scene) this.scene.add(this.starField);
      const p = this.player;
      if (p && p.pos) this.starField.position.set(p.pos.x, 0, p.pos.z);
    } catch (e) { }
  },
  setupBattleFx() {
    // 进入战斗：建立跟随玩家朝向的天体方向（白天太阳 / 夜图月亮）、3D 光晕、星空与分档实时阴影
    const p = this.player; if (!p) return;
    this._lensFlash = 0; this._sunVis = 0; this._sunOcc = null; this._sunOccT = -9; this._lensIdle = false; this._lensIdleA = -1;
    const meta = this.map && this.map.meta;
    // 与 pixelSky 保持一致：night 与 metro（地铁 / 掩体等暗夜穹顶）一律按夜间处理
    const night = !!(meta && (meta.kind === 'night' || meta.kind === 'metro'));
    this._night = night;
    // 第 73 批：阴天 / 灰霾 / 暴雪地图（meta.overcast）不生成太阳与日晕耀斑，只保留阴天散射光
    const overcast = !!(meta && meta.overcast) && !night;
    this._overcast = overcast;
    const qp = this.gfxPreset();
    // 全场景纹理统一收口：8x 各向异性 + 消除残留 NearestFilter（含角色贴图/发光贴片/合批静态物/枪械视图模型）
    try { if (G.anisoDeep) { G.anisoDeep(this.scene); if (this.viewRoot) G.anisoDeep(this.viewRoot); } } catch (e) { }
    const yaw = p.yaw || 0;
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
    this.sunDir = new THREE.Vector3(fx * 0.88 - rx * 0.26, 0.30, fz * 0.88 - rz * 0.26).normalize();
    try {
      if (!this._sunTx) {
        const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d');
        const g = c.createRadialGradient(64, 64, 1, 64, 64, 63);
        g.addColorStop(0, 'rgba(255,255,252,1)'); g.addColorStop(0.16, 'rgba(255,246,214,1)'); g.addColorStop(0.36, 'rgba(255,208,130,0.72)'); g.addColorStop(0.62, 'rgba(255,150,60,0.22)'); g.addColorStop(1, 'rgba(255,120,30,0)');
        c.fillStyle = g; c.fillRect(0, 0, 128, 128);
        this._sunTx = new THREE.CanvasTexture(cv); this._sunTx.anisotropy = 8;
      }
      if (night && !this._moonTx) this._moonTx = this._buildMoonTexture();
      if (this.sunSprite && this.sunSprite.parent) this.sunSprite.parent.remove(this.sunSprite);
      try { if (this.sunSprite && this.sunSprite.material) this.sunSprite.material.dispose(); } catch (e) { }
      this.sunSprite = null;
      if (!overcast) {
        const sm = night
          ? new THREE.SpriteMaterial({ map: this._moonTx || this._sunTx, color: 0xeaf2ff, transparent: true, blending: THREE.NormalBlending, depthWrite: false, depthTest: false, fog: false, opacity: 1 })
          : new THREE.SpriteMaterial({ map: this._sunTx, color: 0xfff3d6, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, fog: false });
        const sp = new THREE.Sprite(sm); const sc0 = night ? 46.0 : 12.5; sp.scale.set(sc0, sc0, 1); sp.renderOrder = -3; sp.frustumCulled = false;
        this.scene.add(sp); this.sunSprite = sp;
      }
    } catch (e) { this.sunSprite = null; }
    // 夜图：平行光改成偏冷月光并向场景提供更清晰的月光层次（不影响白天地图原有光照）
    try {
      const d = this.map && this.map.dir;
      if (d && night) { d.color.setHex(0xa9c4ff); d.intensity = Math.max(d.intensity, 0.9); }
      // 第 73 批：阴天地图平行光改为柔和冷灰散射光，降低硬阴影感
      else if (d && overcast) { d.color.setHex(0xcfd8de); d.intensity = Math.min(d.intensity, 1.25); }
    } catch (e) { }
    // 第 73 批：阴天不显示镜头日晕 / 脏镜耀斑画布
    if (overcast && this.lensCv) { try { this.lensCv.style.display = 'none'; } catch (e) { } }
    this._applyShadowPreset();
    this._ensureStarfield(night ? (qp.stars || 0) : 0);
    this._applyPostPreset();
    if (this.lensCv && G.S.settings.fxEnh !== false && !overcast) this.lensCv.style.display = 'block';
  },
  /* ==== 第 151 批：动态天气系统 —— 大气 / 雾距 / 光照 / 雨雪粒子 + 夜视/热成像视觉 ==== */
  _clearWeatherFx() {
    const pts = this.weatherPoints;
    if (pts) {
      try {
        if (pts.parent) pts.parent.remove(pts);
        if (pts.geometry) pts.geometry.dispose();
        if (pts.material) pts.material.dispose();
      } catch (e) { }
    }
    this.weatherPoints = null; this.weatherGeo = null;
    // 第 187 批：雷暴状态复位
    this._thunderNext = 0; this._thunderQueue = []; this._thunderLog = []; this._lightningT = 0;
    this._lightningTotal = 0.44; this._lightningPulse2 = 0; this._lightningSecond = false; this._lightningBoltX = 0.5; this._thunderAng = null;
    if (this._boltSvg) { try { this._boltSvg.style.opacity = '0'; } catch (e) { } }
    if (this._lightningEl) { try { this._lightningEl.style.opacity = '0'; } catch (e) { } }
  },
  _clearWeatherSky() {
    if (this._weatherSkyTex) { try { this._weatherSkyTex.dispose(); } catch (e) { } this._weatherSkyTex = null; }
    const map = this.map;
    if (map && map.skyMat) {
      try { map.skyMat.map = map.skyTex; map.skyMat.color.setHex(0xffffff); map.skyMat.needsUpdate = true; } catch (e) { }
    }
    if (map && map.clouds) { try { map.clouds.visible = true; } catch (e) { } }
  },
  /* 第 191 批：敌方热能精灵池（单共享材质，PC 最多 24 / 手机 16；仅视觉，不参与碰撞/伤害/AI） */
  _clearHeatFx() {
    if (this._heatGrp) { try { if (this._heatGrp.parent) this._heatGrp.parent.remove(this._heatGrp); } catch (e) { } }
    if (this._heatMat) { try { this._heatMat.dispose(); } catch (e) { } }
    this._heatGrp = null; this._heatSprites = null; this._heatMat = null; this._heatShown = 0;
  },
  _ensureHeatPool() {
    if (this._heatGrp && this._heatSprites && this._heatGrp.parent === this.scene) return this._heatSprites;
    this._clearHeatFx();
    const grp = new THREE.Group(); grp.name = 'heatFxGroup';
    const mat = new THREE.SpriteMaterial({
      map: G.heatSilhouetteTex ? G.heatSilhouetteTex() : null, color: 0xff00ff, transparent: true, opacity: 1,
      depthTest: true, depthWrite: false, fog: false, toneMapped: false, blending: THREE.NormalBlending
    });
    mat.name = 'heatMarkerMat';
    const maxN = this.isTouch ? 16 : 24;
    const arr = [];
    for (let i = 0; i < maxN; i++) {
      const sp = new THREE.Sprite(mat);
      sp.visible = false; sp.renderOrder = 7; sp.frustumCulled = false; sp.name = 'heatEnemy';
      grp.add(sp); arr.push(sp);
    }
    this.scene.add(grp);
    this._heatGrp = grp; this._heatMat = mat; this._heatSprites = arr;
    return arr;
  },
  /* 每帧更新敌方热气剪影：仅当夜视/热成像完全激活时显示；只显示敌人、不打友军；实体掩体深度遮挡；距离 96m（手机 64m） */
  updateEnemyHeat(dt) {
    const p = this.player;
    const on = !!(this.state === 'battle' && p && p.alive && !p.vehicle && this._visionTarget > 0 && (this._visionK || 0) >= 0.99);
    if (!on) {
      if (this._heatGrp) this._heatGrp.visible = false;
      this._heatShown = 0;
      return;
    }
    const cam = this.camera; if (!cam) return;
    const pool = this._ensureHeatPool();
    this._heatGrp.visible = true;
    if (!this._heatFwd) this._heatFwd = new THREE.Vector3();
    cam.getWorldDirection(this._heatFwd);
    const fx = this._heatFwd.x, fy = this._heatFwd.y, fz = this._heatFwd.z;
    const cx0 = cam.position.x, cy0 = cam.position.y, cz0 = cam.position.z;
    const maxD = this.isTouch ? 64 : 96, maxD2 = maxD * maxD;
    const map = this.map, wy = (map && map.waterY != null) ? map.waterY : null;
    let n = 0;
    for (let i = 0; i < this.actors.length && n < pool.length; i++) {
      const o = this.actors[i];
      if (!o || o === p || !o.isBot || !o.alive || o.vehicle || !this.isEnemy(p, o)) continue;
      let w = 0.92, h = 1.92, yOff = 0.96, baseY = o.pos.y;
      if (o.swimming) { w = 0.64; h = 0.58; baseY = (wy != null ? wy : o.pos.y); yOff = 0.17; }
      else if (o.stance === 'prone') { w = 1.50; h = 0.72; yOff = 0.32; }
      else if (o.stance === 'crouch') { w = 0.96; h = 1.30; yOff = 0.65; }
      const cx = o.pos.x, cy = baseY + yOff, cz = o.pos.z;
      const dx = cx - cx0, dy = cy - cy0, dz = cz - cz0;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > maxD2 || d2 < 0.04) continue;
      const inv = 1 / Math.sqrt(d2);
      if ((dx * fx + dy * fy + dz * fz) * inv < 0.05) continue;   // 背后 / 视野外剔除
      // 朝相机方向前移 0.42m：让精灵位于角色体表之前、但不越过实体掩体深度（角色碰撞半径约 0.46m）
      const off = 0.42 * inv;
      const sp = pool[n++];
      sp.position.set(cx - dx * off, cy - dy * off, cz - dz * off);
      sp.scale.set(w, h, 1);
      sp.visible = true;
    }
    for (let i = n; i < pool.length; i++) pool[i].visible = false;
    this._heatShown = n;
  },
  _spawnWeatherParticles(kind) {
    try {
      const snow = kind === 'snow';
      const n = snow ? (this.isTouch ? 190 : 320) : (this.isTouch ? 260 : 460);
      const geo = new THREE.BufferGeometry();
      let mat, pts;
      if (snow) {
        const pos = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) {
          pos[i * 3] = rnd(-18, 18); pos[i * 3 + 1] = rnd(0, 18); pos[i * 3 + 2] = rnd(-18, 18);
        }
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        mat = new THREE.PointsMaterial({
          color: 0xffffff, size: 0.20, transparent: true, opacity: 0.82,
          depthWrite: false, sizeAttenuation: true, fog: false
        });
        pts = new THREE.Points(geo, mat);
        pts.userData.streak = false;
      } else {
        // 雨丝：LineSegments 每滴 2 个端点，竖直短线更像暴雨而非方块雪粒
        const pos = new Float32Array(n * 6);
        for (let i = 0; i < n; i++) {
          const j = i * 6, x = rnd(-18, 18), y = rnd(0, 18), z = rnd(-18, 18);
          pos[j] = x; pos[j + 1] = y; pos[j + 2] = z;
          pos[j + 3] = x + 0.05; pos[j + 4] = y - 0.55; pos[j + 5] = z;
        }
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        mat = new THREE.LineBasicMaterial({ color: 0xbfe0ff, transparent: true, opacity: 0.46, depthWrite: false, fog: false });
        pts = new THREE.LineSegments(geo, mat);
        pts.userData.streak = true;
      }
      geo.name = 'weatherGeo';
      pts.frustumCulled = false; pts.name = 'weather_' + kind; pts.renderOrder = 2;
      pts.userData.kind = kind; pts.userData.n = n;
      const p = this.player; if (p && p.pos) pts.position.set(p.pos.x, 0, p.pos.z);
      this.scene.add(pts);
      this.weatherPoints = pts; this.weatherGeo = geo;
      return pts;
    } catch (e) { this.weatherPoints = null; this.weatherGeo = null; return null; }
  },
  applyWeather(id) {
    const W = (G.WEATHER_MAP && G.WEATHER_MAP[id]) || G.WEATHER_MAP.clear;
    const map = this.map; if (!map) return W;
    this._clearWeatherFx();
    this.weatherId = W.id; this.weather = W;
    // 第 151 批：天穹像素贴图按天气重绘（雨/雪/雾/夜去除太阳，夜战切换夜景天穹），离开或换天气时恢复原天穹
    this._clearWeatherSky();
    if (W.id !== 'clear' && map.skyMat && W.skyMeta) {
      try {
        const tex = G.pixelSky(Object.assign({}, map.meta, W.skyMeta));
        tex.name = 'weatherSky_' + W.id;
        map.skyMat.map = tex; map.skyMat.color.setHex(0xffffff); map.skyMat.needsUpdate = true;
        if (map.clouds) map.clouds.visible = false;
        this._weatherSkyTex = tex;
      } catch (e) { this._weatherSkyTex = null; }
    }
    if (!this._atmoBase) {
      const bgHex = (this.scene.background && this.scene.background.isColor) ? this.scene.background.getHex() : (map.meta.sky || 0x88aacc);
      const f = this.scene.fog;
      const lights = [];
      if (map.hemi) lights.push({ l: map.hemi, i: map.hemi.intensity, c: map.hemi.color.getHex() });
      if (map.dir) lights.push({ l: map.dir, i: map.dir.intensity, c: map.dir.color.getHex() });
      let amb = null;
      if (map.group && map.group.children) { for (const o of map.group.children) if (o && o.isAmbientLight) { amb = o; break; } }
      if (amb) lights.push({ l: amb, i: amb.intensity, c: amb.color.getHex() });
      this._atmoBase = { bg: bgHex, fogColor: f ? f.color.getHex() : (map.meta.fog || 0x88aacc), fogNear: f ? f.near : map.size * 0.6, fogFar: f ? f.far : map.size * 1.9, lights, night: !!this._night, overcast: !!this._overcast, metaNight: !!(map.meta && (map.meta.kind === 'night' || map.meta.kind === 'metro')) };
    }
    const B = this._atmoBase;
    if (this.scene.background && this.scene.background.isColor) this.scene.background.setHex(B.bg);
    else this.scene.background = new THREE.Color(B.bg);
    if (this.scene.fog) { this.scene.fog.color.setHex(B.fogColor); this.scene.fog.near = B.fogNear; this.scene.fog.far = B.fogFar; }
    for (const L of B.lights) { try { L.l.intensity = L.i; L.l.color.setHex(L.c); } catch (e) { } }
    let night = !!B.night, overcast = !!B.overcast;
    this._weatherFog = null;
    if (W.id !== 'clear') {
      const bgCol = new THREE.Color(B.bg).lerp(new THREE.Color(W.bgCol != null ? W.bgCol : 0x000000), W.bgMix || 0);
      if (this.scene.background && this.scene.background.isColor) this.scene.background.copy(bgCol);
      if (this.scene.fog) {
        const fc = new THREE.Color(B.fogColor).lerp(new THREE.Color(W.fogCol != null ? W.fogCol : 0x9aa7b0), W.fogMix || 0);
        this.scene.fog.color.copy(fc);
        this.scene.fog.near = Math.max(2, B.fogNear * (W.fogNear || 1));
        this.scene.fog.far = Math.max(this.scene.fog.near + 6, B.fogFar * (W.fogFar || 1));
        this._weatherFog = { near: this.scene.fog.near, far: this.scene.fog.far };
      }
      for (const L of B.lights) { try { L.l.intensity = L.i * (W.lightMul != null ? W.lightMul : 1); if (W.lightTint != null) L.l.color.setHex(W.lightTint); } catch (e) { } }
      if (W.night) night = true;
      overcast = true;   // 雨 / 雪 / 雾 / 夜均隐藏太阳与日晕耀斑
    }
    this._night = night; this._overcast = overcast;
    this._lApplied = B.lights.map(L => L.l.intensity);   // 第 187 批：记录应用后的灯光强度，闪电提亮后便于准确回落
    if (W.id === 'rain') { this._thunderQueue = []; this._lightningPulse2 = 0; this._lightningTotal = 0.44; this._lightningSecond = false; this._thunderNext = rnd(3.2, 6.5); }
    if (night) { try { const qp = this.gfxPreset(); this._ensureStarfield(qp.stars || 0); } catch (e) { } }
    else if (!B.metaNight) { try { this._ensureStarfield(0); } catch (e) { } }
    if (this.sunSprite) { try { this.sunSprite.visible = !overcast; } catch (e) { } }
    if (this.lensCv) { try { this.lensCv.style.display = (overcast) ? 'none' : (G.S.settings.fxEnh !== false ? 'block' : 'none'); } catch (e) { } }
    if (W.particle) this._spawnWeatherParticles(W.particle);
    this._visionK = 0; this._visionMode = 0; this._visionTarget = 0;
    if (this._heatGrp) { this._heatGrp.visible = false; this._heatShown = 0; }
    try { if (this.fxMat && this.fxMat.uniforms) { this.fxMat.uniforms.uVision.value = 0; this.fxMat.uniforms.uVisionK.value = 0; } } catch (e) { }
    if (G.UI && G.UI.setWeather) { try { G.UI.setWeather(W.id); } catch (e) { } }
    return W;
  },
  /* 第 187 批：雷暴闪电与真实多音色雷声；第 188 批升级：7 类雷声（近炸/中距/远距/低滚/撕裂/双响/深渊）、
   * 相机相对方位左右声像 + 滚雷缓慢漂移、夜间云层冷白强闪 + 分叉闪电折线 + 双闪二次脉冲、8~25s 随机间隔、手机端精简声层与闪电。 */
  _thunderPanFor(ang) {
    let rx = 1, rz = 0;
    try {
      const cam = this.camera;
      if (cam && cam.matrixWorld && cam.matrixWorld.elements) { const e = cam.matrixWorld.elements; rx = e[0]; rz = e[2]; }
      else if (this.player && this.player.yaw != null) { rx = Math.cos(this.player.yaw); rz = -Math.sin(this.player.yaw); }
    } catch (e) { }
    const rl = Math.hypot(rx, rz) || 1;
    const dx = Math.sin(ang), dz = -Math.cos(ang);
    return Math.max(-0.65, Math.min(0.65, ((dx * rx + dz * rz) / rl) * 0.86));
  },
  _drawLightningBolt(x) {
    try {
      const L = this._boltLine; if (!L) return;
      const mkMain = (x0, y0, y1, segs, jit) => {
        const pts = []; let px = x0, py = y0;
        for (let i = 0; i <= segs; i++) {
          const k = i / segs; py = y0 + (y1 - y0) * k;
          px = px + (i === 0 || i === segs ? (Math.random() - 0.5) * jit * 0.2 : (Math.random() - 0.5) * jit * 2);
          px = Math.max(4, Math.min(96, px));
          pts.push(px.toFixed(1) + ',' + py.toFixed(1));
        }
        return pts.join(' ');
      };
      const mkBranch = (x0, y0, y1, dir, spread, segs) => {
        const pts = [];
        for (let i = 0; i <= segs; i++) {
          const k = i / segs, py = y0 + (y1 - y0) * k;
          const px = Math.max(3, Math.min(97, x0 + dir * spread * k + (i > 0 && i < segs ? (Math.random() - 0.5) * 5 : 0)));
          pts.push(px.toFixed(1) + ',' + py.toFixed(1));
        }
        return pts.join(' ');
      };
      const bx = Math.max(8, Math.min(92, (x || 0.5) * 100));
      const main = mkMain(bx, 4, 60 + Math.random() * 12, 12, 3.6);
      L.setAttribute('points', main);
      if (this._boltHalo) this._boltHalo.setAttribute('points', main);
      const fork = Math.random() < 0.5 ? -1 : 1, by = 16 + Math.random() * 20;
      if (this._boltBranchA) this._boltBranchA.setAttribute('points', mkBranch(bx, by, by + 10 + Math.random() * 9, fork, 8 + Math.random() * 10, 5));
      if (this._boltBranchB) { const by2 = by + 5 + Math.random() * 10; this._boltBranchB.setAttribute('points', mkBranch(bx, by2, by2 + 8 + Math.random() * 8, -fork, 6 + Math.random() * 9, 4)); }
    } catch (e) { }
  },
  _spawnThunder(kind) {
    if (!this._thunderQueue) this._thunderQueue = [];
    const valid = (kind === 'near' || kind === 'mid' || kind === 'far' || kind === 'roll' || kind === 'sharp' || kind === 'double' || kind === 'deep');
    const r = Math.random();
    const k = valid ? kind : (r < 0.20 ? 'near' : r < 0.31 ? 'sharp' : r < 0.51 ? 'mid' : r < 0.69 ? 'far' : r < 0.79 ? 'roll' : r < 0.87 ? 'double' : 'deep');
    const ang = (this._thunderAng != null) ? this._thunderAng : rnd(TAU);
    this._thunderAng = null;
    const pan = this._thunderPanFor ? this._thunderPanFor(ang) : Math.sin(ang) * 0.65;
    const drift = (k === 'roll' || k === 'deep' || k === 'double') ? (Math.random() < 0.5 ? -1 : 1) * rnd(0.18, 0.38) : ((k === 'mid' || k === 'far') ? (Math.random() < 0.5 ? -1 : 1) * rnd(0.04, 0.16) : 0);
    const panTo = Math.max(-0.9, Math.min(0.9, pan + drift));
    const panDur = k === 'deep' ? 5.2 : k === 'roll' ? 4.2 : k === 'double' ? 2.6 : k === 'far' ? 3.2 : 2.0;
    this._lightningT = 0.44;
    this._lightningTotal = 0.44;
    this._lightningSecond = false;
    this._lightningPulse2 = (k === 'double') ? rnd(0.28, 0.56) : 0;
    this._lightningBoltX = 0.16 + Math.random() * 0.68;
    this._drawLightningBolt(this._lightningBoltX);
    const delay = k === 'near' ? 0.35 + rnd(0, 0.25) : k === 'sharp' ? 0.28 + rnd(0, 0.22) : k === 'mid' ? 1.1 + rnd(0, 0.9) : k === 'far' ? 2.7 + rnd(0, 1.3) : k === 'roll' ? 1.5 + rnd(0, 0.8) : k === 'double' ? 0.42 + rnd(0, 0.4) : 3.1 + rnd(0, 1.1);
    const name = k === 'near' ? 'thunderNear' : k === 'mid' ? 'thunderMid' : k === 'far' ? 'thunderFar' : k === 'roll' ? 'thunderRoll' : k === 'sharp' ? 'thunderSharp' : k === 'double' ? 'thunderDouble' : 'thunderDeep';
    const vol = k === 'near' ? 1.0 : k === 'mid' ? 0.86 : k === 'far' ? 0.72 : k === 'roll' ? 0.78 : k === 'sharp' ? 1.0 : k === 'double' ? 0.94 : 0.8;
    this._thunderQueue.push({ t: delay, name: name, pan: pan, panTo: panTo, panDur: panDur, vol: vol, lite: !!this.isTouch });
    this._lastThunder = k; this._thunderCount = (this._thunderCount || 0) + 1; this._lastThunderAt = this.time || 0;
    if (!this._thunderLog) this._thunderLog = [];
    this._thunderLog.push({ kind: k, pan: +pan.toFixed(2), to: +panTo.toFixed(2), delay: +delay.toFixed(2) });
    if (this._thunderLog.length > 12) this._thunderLog.shift();
  },
  triggerThunder(kind) { this._spawnThunder(kind); },
  triggerThunderAt(kind, ang) { this._thunderAng = ang; this._spawnThunder(kind); },
  _updateThunder(dt) {
    const rain = this.weatherId === 'rain' && this.state === 'battle';
    if (!rain) {
      const ov0 = this._lightningEl;
      if (ov0 && ov0.style.opacity !== '0') ov0.style.opacity = '0';
      if (this._boltSvg && this._boltSvg.style.opacity !== '0') this._boltSvg.style.opacity = '0';
      if (this._lightningT > 0) this._lightningT = 0;
      this._lightningPulse2 = 0; this._lightningTotal = 0.44; this._lightningSecond = false;
      if (this._thunderQueue && this._thunderQueue.length) this._thunderQueue.length = 0;
      return;
    }
    // 仅暴雨天才创建全屏闪电叠加层，避免晴天/雾天多一层全屏混合开销（手机帧率更稳）
    try {
      let ov = this._lightningEl;
      if (!ov && typeof document !== 'undefined' && document.body) {
        ov = document.getElementById('lightningFlash');
        if (!ov) {
          ov = document.createElement('div'); ov.id = 'lightningFlash';
          const blend = this.isTouch ? 'normal' : 'screen';
          ov.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:6;opacity:0;overflow:hidden;background:radial-gradient(ellipse at 42% 16%, rgba(238,246,255,0.98), rgba(155,190,235,0.62) 42%, rgba(88,118,172,0.16) 74%);mix-blend-mode:' + blend + ';transition:opacity 34ms linear;';
          document.body.appendChild(ov);
        }
        this._lightningEl = ov;
      }
      if (ov && !this._boltSvg && typeof document !== 'undefined') {
        try {
          const ns = 'http://www.w3.org/2000/svg';
          const svg = document.createElementNS(ns, 'svg');
          svg.setAttribute('viewBox', '0 0 100 100'); svg.setAttribute('preserveAspectRatio', 'none');
          svg.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;opacity:0;' + (this.isTouch ? '' : 'filter:drop-shadow(0 0 6px rgba(178,218,255,0.85));');
          const mkLine = (w, op) => {
            const pl = document.createElementNS(ns, 'polyline');
            pl.setAttribute('fill', 'none'); pl.setAttribute('stroke', 'rgb(238,247,255)');
            pl.setAttribute('stroke-width', String(w)); pl.setAttribute('stroke-opacity', String(op));
            pl.setAttribute('stroke-linejoin', 'round'); pl.setAttribute('stroke-linecap', 'round');
            pl.setAttribute('vector-effect', 'non-scaling-stroke');
            svg.appendChild(pl); return pl;
          };
          this._boltHalo = mkLine(8.5, 0.30);
          this._boltLine = mkLine(3.0, 0.98);
          this._boltBranchA = mkLine(1.7, 0.78);
          this._boltBranchB = mkLine(1.35, 0.62);
          ov.appendChild(svg);
          this._boltSvg = svg;
          this._drawLightningBolt(this._lightningBoltX || 0.5);
        } catch (e) { }
      }
    } catch (e) { }
    const ov = this._lightningEl;
    if (!this._thunderQueue) this._thunderQueue = [];
    if (!(this._thunderNext > 0)) this._thunderNext = rnd(4.0, 8.0);
    this._thunderNext -= dt;
    if (this._thunderNext <= 0) {
      this._thunderNext = rnd(8, 22);
      if (Math.random() < 0.35) this._thunderNext = Math.min(25, this._thunderNext + rnd(1.5, 3.0));
      if (this._lastThunder === 'double') this._thunderNext = Math.min(25, this._thunderNext + 2.2);
      const r = Math.random();
      const k = r < 0.20 ? 'near' : r < 0.31 ? 'sharp' : r < 0.51 ? 'mid' : r < 0.69 ? 'far' : r < 0.79 ? 'roll' : r < 0.87 ? 'double' : 'deep';
      this._spawnThunder(k);
    }
    if (this._lightningPulse2 > 0) {
      this._lightningPulse2 -= dt;
      if (this._lightningPulse2 <= 0) {
        this._lightningPulse2 = 0;
        this._lightningT = 0.24; this._lightningTotal = 0.24; this._lightningSecond = true;
        this._lightningBoltX = 0.16 + Math.random() * 0.68;
        this._drawLightningBolt(this._lightningBoltX);
      }
    }
    let fl = 0;
    if (this._lightningT > 0) {
      this._lightningT = Math.max(0, this._lightningT - dt);
      const lt = this._lightningTotal || 0.44;
      const t = lt - this._lightningT;
      const u = Math.max(0, Math.min(1, t / Math.max(0.08, lt)));
      if (u < 0.16) fl = u / 0.16;
      else if (u < 0.30) fl = Math.max(0, 1 - (u - 0.16) / 0.14);
      else if (u < 0.52) fl = ((u - 0.30) / 0.22) * 0.85;
      else fl = Math.max(0, 0.85 * (1 - (u - 0.52) / 0.48));
      fl *= 0.78 + 0.22 * Math.sin((this.time || 0) * 68);
      if (this._lightningSecond) fl *= 0.8;
    }
    if (ov) {
      const ovMax = this.isTouch ? 0.52 : (this._night ? 0.88 : 0.72);
      const op = fl > 0.006 ? (fl * ovMax) : 0;
      const txt = op > 0 ? op.toFixed(2) : '0';
      if (ov.style.opacity !== txt) ov.style.opacity = txt;
      // 夜间闪电照亮云层：把冷白亮斑移到闪电落点上方，云顶更亮更蓝
      if (fl > 0.02 && this._lightningBoltX != null && ov.style.backgroundPosition !== undefined) {
        if (ov._ltBx !== this._lightningBoltX || ov._ltNight !== !!this._night) {
          ov._ltBx = this._lightningBoltX; ov._ltNight = !!this._night;
          const px = Math.round(this._lightningBoltX * 100);
          ov.style.background = this._night
            ? 'radial-gradient(ellipse at ' + px + '% 4%, rgba(246,251,255,0.99), rgba(176,212,250,0.9) 30%, rgba(104,142,206,0.46) 60%, rgba(26,38,82,0.14) 100%)'
            : 'radial-gradient(ellipse at ' + px + '% 12%, rgba(238,246,255,0.98), rgba(155,190,235,0.64) 40%, rgba(88,118,172,0.16) 72%)';
        }
      }
      if (this._boltSvg) {
        const bMax = this.isTouch ? 0.55 : 0.95;
        const bop = fl > 0.18 ? Math.min(bMax, fl * 1.1) : 0;
        const bt = bop > 0 ? bop.toFixed(2) : '0';
        if (this._boltSvg.style.opacity !== bt) this._boltSvg.style.opacity = bt;
      }
    }
    if (this._atmoBase && this._atmoBase.lights && this._lApplied) {
      const litK = (this._night ? 1.45 : 1) * (this.isTouch ? 0.85 : 1);
      for (let i = 0; i < this._atmoBase.lights.length; i++) {
        const L = this._atmoBase.lights[i], base = this._lApplied[i] || 0;
        try { L.l.intensity = base + fl * litK * (L.l.isHemisphereLight || L.l.isAmbientLight ? 0.95 : 2.6); } catch (e) { }
      }
    }
    for (let i = this._thunderQueue.length - 1; i >= 0; i--) {
      const q = this._thunderQueue[i]; q.t -= dt;
      if (q.t <= 0) {
        this._thunderQueue.splice(i, 1);
        try { sfx(q.name, { pan: q.pan, panTo: q.panTo, panDur: q.panDur, vol: q.vol, lite: q.lite }); } catch (e) { }
      }
    }
    // 第 187 批：雨点落地小水花 / 河面雨圈（围绕玩家小范围生成，只占 1~2 个粒子池槽位）
    const pl = this.player;
    if (pl && pl.pos && this.map && (!this.isTouch || !this.powerSaveOn || !this.powerSaveOn())) {
      this._rainFxT = (this._rainFxT || 0) - dt;
      if (this._rainFxT <= 0) {
        this._rainFxT = this.isTouch ? 0.085 : 0.05;
        const map = this.map;
        const rx = pl.pos.x + rnd(-7.5, 7.5), rz = pl.pos.z + rnd(-7.5, 7.5);
        if (map.waterY != null && G.waterVisibleAt && G.waterVisibleAt(map, rx, rz)) {
          this._rainRingT = (this._rainRingT || 0) - dt;
          if (this._rainRingT <= 0) { this._rainRingT = 0.16; if (FX.ripple) FX.ripple(rx, map.waterY, rz, 0.22 + Math.random() * 0.2, 0.42, 0); }
        } else {
          const gy = G.groundY ? G.groundY(map, rx, rz, pl.pos.y + 2.5) : 0;
          FX.burst(rx, gy + 0.05, rz, 1, 0xdbe9f4, 0.65, 0.032, 0.22, { up: 0.85, g: 8.5, floor: gy + 0.01 });
        }
      }
    }
  },
  updateWeather(dt) {
    const p = this.player;
    let vt = 0;
    if (p && p.alive && !p.vehicle && p.wdef && !p.wdef.melee) {
      const op = OPTICS[p.wdef.optic] || {};
      // 第 191 批：夜视仪只在黑夜 / 夜战 / 夜间地图（this._night）自动生效；白天（含自动战斗切到夜视枪）不再开启绿色夜视
      if (op.vision === 'nvg') { if (this._night) vt = 1; }
      else if (op.vision === 'thermal' && (p.adsK || 0) > 0.55) vt = 2;
    }
    this._visionTarget = vt;
    const k = Math.min(1, Math.max(0, dt || 0) * 9);
    if (vt) {
      this._visionMode = vt;
      this._visionK = (this._visionK || 0) + (1 - (this._visionK || 0)) * k;
      if (this._visionK > 0.985) this._visionK = 1;
    } else {
      this._visionK = (this._visionK || 0) * (1 - k);
      if (this._visionK < 0.02) { this._visionK = 0; this._visionMode = 0; }
    }
    try {
      if (this.fxMat && this.fxMat.uniforms) {
        this.fxMat.uniforms.uVision.value = this._visionMode;
        this.fxMat.uniforms.uVisionK.value = this._visionK || 0;
      }
    } catch (e) { }
    // 夜视 / 热成像开启时，把天气压低的视野距离部分拉回
    if (this.scene && this.scene.fog && this._weatherFog && this._atmoBase) {
      const f = this.scene.fog, wk = this._weatherFog, B = this._atmoBase, vk = Math.min(1, Math.max(0, this._visionK || 0));
      f.near = wk.near + (B.fogNear * 0.95 - wk.near) * vk;
      f.far = wk.far + (B.fogFar * 1.12 - wk.far) * vk;
    }
    // 第 191 批：夜视 / 热成像激活时显示敌方热能剪影
    this.updateEnemyHeat(dt);
    const pts = this.weatherPoints;
    if (pts && pts.geometry) {
      const kind = pts.userData.kind || 'rain';
      const attr = pts.geometry.attributes.position;
      const arr = attr && attr.array;
      if (arr) {
        const t = this.time || 0;
        const d = Math.max(0, Math.min(0.1, dt || 0));
        const streak = !!pts.userData.streak;
        const fall = (kind === 'snow' ? 2.4 : 15.5) * d;
        const drift = kind === 'snow' ? 0.9 : 3.2;
        const n = streak ? arr.length / 6 : arr.length / 3;
        for (let i = 0; i < n; i++) {
          const j = streak ? i * 6 : i * 3;
          arr[j + 1] -= fall;
          arr[j] += Math.sin(t * 1.3 + i * 0.7) * drift * d;
          arr[j + 2] += Math.cos(t * 0.9 + i * 1.3) * drift * 0.45 * d;
          if (arr[j + 1] < 0) { arr[j + 1] += 18; arr[j] = ((i * 37) % 360) / 10 - 18; arr[j + 2] = ((i * 91) % 360) / 10 - 18; }
          if (streak) { arr[j + 3] = arr[j] + 0.05; arr[j + 4] = arr[j + 1] - 0.55; arr[j + 5] = arr[j + 2]; }
        }
        attr.needsUpdate = true;
      }
      if (p && p.pos) { pts.position.x = p.pos.x; pts.position.z = p.pos.z; }
    }
    this._updateThunder(Math.max(0, Math.min(0.1, dt || 0)));
  },
  updateLensFx(dt) {
    // 每帧：更新日/月位置、阴影灯、星空跟随，并绘制分档镜头耀斑与脏镜（白天 = 暖色氦闪；夜图 = 冷色月晕 + 月牙月盘）
    const cam = this.camera, p = this.player;
    const qp = this.gfxPreset(), night = !!this._night;
    const FS = Math.min(1.75, Math.max(0.6, qp.flare || 1));
    const DIRTK = Math.max(0.5, qp.dirt || 1);
    if (this.starField && cam) {
      this.starField.position.set(cam.position.x, 0, cam.position.z);
      if (this.starField.material) this.starField.material.opacity = 0.86 + 0.08 * Math.sin((this.time || 0) * 0.8);
    }
    if (this.sunSprite && this.sunDir && cam && !this._overcast) {
      this.sunSprite.position.set(cam.position.x + this.sunDir.x * 260, cam.position.y + this.sunDir.y * 260, cam.position.z + this.sunDir.z * 260);
      if (night) this.sunSprite.scale.setScalar(46.0 + Math.sin((this.time || 0) * 1.15) * 0.9);
      else this.sunSprite.scale.setScalar((11.2 + Math.sin((this.time || 0) * 2.2) * 0.6) * (0.92 + 0.10 * FS));
    }
    if (this.shadowEnabled && this.map && this.map.dir && p && this.sunDir) {
      const d = this.map.dir;
      d.position.set(p.pos.x + this.sunDir.x * 46, 46, p.pos.z + this.sunDir.z * 46);
      if (d.target) { d.target.position.set(p.pos.x, 0, p.pos.z); d.target.updateMatrixWorld(); }
    }
    const cv = this.lensCv, ctx = this.lensCtx;
    if (!cv || !ctx) return;
    if (this._overcast && cv.style.display !== 'none') { cv.style.display = 'none'; }
    if (this._overcast) return;
    if (G.S.settings.fxEnh === false) { if (this.sunSprite) this.sunSprite.visible = !this._overcast; this.clearLensFx(); return; }
    if (cv.style.display !== 'block') cv.style.display = 'block';
    const ps = this.powerSaveOn();
    const W = Math.max(2, this.vw || window.innerWidth || 640), H = Math.max(2, this.vh || window.innerHeight || 360);
    // 第 69 批：手机省电模式镜头叠加画布降采样到 1.0×，减少 2D 混合像素与显存上传
    const dpr = Math.min(window.devicePixelRatio || 1, ps ? 1.0 : 1.5);
    const bw = Math.round(W * dpr), bh = Math.round(H * dpr);
    const resized = cv.width !== bw || cv.height !== bh;
    if (resized) { cv.width = bw; cv.height = bh; this._lensIdle = false; }
    this._lensW = W; this._lensH = H;
    this._lensFlash = Math.max(0, (this._lensFlash || 0) - dt * 2.3);
    // 日 / 月在屏幕上的位置与遮挡
    let sunVis = 0, sx = 0, sy = 0;
    const sd = this.sunDir;
    if (sd && cam && !this._overcast) {
      const f = this._lensDir || (this._lensDir = new THREE.Vector3());
      cam.getWorldDirection(f);
      const dot = f.dot(sd);
      if (dot > 0.05) {
        const pr = this._lensProj || (this._lensProj = new THREE.Vector3());
        pr.copy(cam.position).addScaledVector(sd, 120).project(cam);
        if (pr.z > -1 && pr.z < 1 && Math.abs(pr.x) < 1.32 && Math.abs(pr.y) < 1.32) {
          if (this.time - (this._sunOccT || -9) > 0.11) {
            this._sunOccT = this.time;
            try { this._sunOcc = !!(this.map && this.map.colliders && rayWorld(this.map.colliders, cam.position, sd, 175)); } catch (e) { this._sunOcc = false; }
          }
          if (!this._sunOcc) {
            const edge = Math.max(Math.abs(pr.x), Math.abs(pr.y));
            const edgeK = clamp(1.25 - edge * 0.62, 0.22, 1);
            const t = clamp((dot - 0.05) / 0.67, 0, 1);
            sunVis = (t * t * (3 - 2 * t)) * edgeK;
            sx = (pr.x * 0.5 + 0.5) * W; sy = (-pr.y * 0.5 + 0.5) * H;
          }
        }
      }
    }
    this._sunVis = sunVis;
    // 天体 Sprite 与 2D 耀斑联动：只有未被实体建筑遮挡且进入视野（sunVis>0）时才显示，避免月亮/太阳从遮挡物后穿出；depthTest 关闭以跨过无碰撞的窗饰薄片
    if (this.sunSprite) this.sunSprite.visible = sunVis > 0.012;
    const flash = this._lensFlash || 0;
    // 脏镜：平时隐约可见，迎着日 / 月与爆炸闪光时被照亮（强度随画质档位；手机省电模式进一步减淡）
    const DIRT_PS = ps ? 0.55 : 1;
    const da = clamp((0.055 + sunVis * (night ? 0.15 : 0.22) + flash * 0.42) * DIRTK * DIRT_PS, 0, night ? 0.56 : 0.72);
    const active = sunVis > 0.012 || flash > 0.015;
    // 第 69 批：没有日月耀斑 / 爆炸闪光时，静止脏镜只绘制一次，后续帧直接复用画布（省掉每帧全屏 clear + drawImage）
    if (!active && this._lensIdle && Math.abs((this._lensIdleA == null ? -1 : this._lensIdleA) - da) < 0.0006) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    this._lensIdle = !active; this._lensIdleA = da;
    if (this._dirtCv) {
      ctx.save(); ctx.globalAlpha = da; ctx.drawImage(this._dirtCv, 0, 0, W, H); ctx.restore();
    }
    if (flash > 0.015) {
      ctx.save(); ctx.globalCompositeOperation = 'screen';
      ctx.fillStyle = 'rgba(255,226,180,' + (0.20 * flash).toFixed(3) + ')';
      ctx.fillRect(0, 0, W, H);
      const gx = W * 0.5, gy = H * 0.44, gr = Math.min(W, H) * 0.8;
      const gg = ctx.createRadialGradient(gx, gy, 0, gx, gy, gr);
      gg.addColorStop(0, 'rgba(255,235,200,' + (0.42 * flash).toFixed(3) + ')'); gg.addColorStop(0.45, 'rgba(255,180,90,' + (0.16 * flash).toFixed(3) + ')'); gg.addColorStop(1, 'rgba(255,150,60,0)');
      ctx.fillStyle = gg; ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
    if (sunVis > 0.012) {
      const I = sunVis, unit = Math.min(W, H);
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      if (night) {
        // ===== 夜晚地图：冷色月晕 / 月盘 / 月华星芒 / 冷色镜头鬼影（不再出现暖色太阳耀斑） =====
        const R = unit * 0.044 * (0.80 + 0.42 * I) * (0.90 + 0.14 * FS);
        let gr = ctx.createRadialGradient(sx, sy, 0, sx, sy, R * 4.6);
        gr.addColorStop(0, 'rgba(204,224,255,' + (0.30 * I).toFixed(3) + ')');
        gr.addColorStop(0.20, 'rgba(172,202,255,' + (0.24 * I).toFixed(3) + ')');
        gr.addColorStop(0.48, 'rgba(112,150,240,' + (0.14 * I).toFixed(3) + ')');
        gr.addColorStop(1, 'rgba(70,100,210,0)');
        ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(sx, sy, R * 4.6, 0, TAU); ctx.fill();
        // 月盘只做极轻冷色提亮，保留 3D 月面纹理（月海 / 陨石坑）不被白色冲淡
        gr = ctx.createRadialGradient(sx, sy, 0, sx, sy, R * 0.84);
        gr.addColorStop(0, 'rgba(210,230,255,' + (0.08 * I).toFixed(3) + ')');
        gr.addColorStop(0.55, 'rgba(165,200,255,' + (0.04 * I).toFixed(3) + ')');
        gr.addColorStop(1, 'rgba(120,160,255,0)');
        ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(sx, sy, R * 0.84, 0, TAU); ctx.fill();
        // 冷色横向月华拉丝
        ctx.save(); ctx.translate(sx, sy); ctx.scale(1, 0.038);
        gr = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 5.8);
        gr.addColorStop(0, 'rgba(222,236,255,' + (0.46 * I).toFixed(3) + ')'); gr.addColorStop(0.38, 'rgba(146,184,255,' + (0.17 * I).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(90,120,230,0)');
        ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, R * 5.8, 0, TAU); ctx.fill(); ctx.restore();
        // 月华十字星芒（高画质再叠加 4 道斜向细芒）
        ctx.save(); ctx.translate(sx, sy); ctx.globalAlpha = 0.32 * I;
        const rayN = qp.tier >= 2 ? 8 : 4;
        for (let i = 0; i < rayN; i++) {
          const a = (i < 4 ? i * Math.PI / 2 + Math.PI / 4 : (i - 4) * Math.PI / 2 + 0.2);
          const len = R * (i < 4 ? (i % 2 ? 1.8 : 2.9) : 1.55);
          ctx.strokeStyle = i % 2 ? 'rgba(170,204,255,0.85)' : 'rgba(232,242,255,0.95)'; ctx.lineWidth = i < 4 ? R * 0.045 : R * 0.03;
          ctx.beginPath(); ctx.moveTo(Math.cos(a) * R * 0.4, Math.sin(a) * R * 0.4); ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len); ctx.stroke();
        }
        ctx.restore();
        // 冷色月晕环
        ctx.strokeStyle = 'rgba(186,214,255,' + (0.20 * I).toFixed(3) + ')'; ctx.lineWidth = R * 0.09;
        ctx.beginPath(); ctx.arc(sx, sy, R * 1.55, 0, TAU); ctx.stroke();
        ctx.strokeStyle = 'rgba(126,236,255,' + (0.10 * I).toFixed(3) + ')'; ctx.lineWidth = R * 0.04;
        ctx.beginPath(); ctx.arc(sx, sy, R * 2.15, 0, TAU); ctx.stroke();
        if (qp.tier >= 3) { ctx.strokeStyle = 'rgba(170,150,255,' + (0.075 * I).toFixed(3) + ')'; ctx.lineWidth = R * 0.028; ctx.beginPath(); ctx.arc(sx, sy, R * 2.72, 0, TAU); ctx.stroke(); }
        // 冷色多边形镜头鬼影
        const cx = W * 0.5, cy = H * 0.5;
        const mghosts = [
          { t: 0.34, r: 0.42, col: '184,212,255', a: 0.085, n: 0 },
          { t: 0.64, r: 0.24, col: '120,220,255', a: 0.095, n: 6 },
          { t: 0.96, r: 0.60, col: '172,150,255', a: 0.052, n: 0 },
          { t: 1.28, r: 0.33, col: '220,234,255', a: 0.070, n: 6 },
          { t: 1.60, r: 0.46, col: '126,168,255', a: 0.050, n: 5 },
          { t: 1.92, r: 0.24, col: '150,206,255', a: 0.060, n: 0 }
        ];
        if (qp.tier >= 2) mghosts.push({ t: 2.22, r: 0.76, col: '120,220,236', a: 0.036, n: 7 });
        for (const gh of mghosts) {
          const gx = sx + (cx - sx) * gh.t, gy = sy + (cy - sy) * gh.t;
          if (gx < -R || gx > W + R || gy < -R || gy > H + R) continue;
          const rr = R * gh.r, al = gh.a * I * (1 - Math.abs(gh.t - 1.05) * 0.15);
          if (al <= 0.004) continue;
          ctx.fillStyle = 'rgba(' + gh.col + ',' + al.toFixed(3) + ')';
          ctx.beginPath();
          if (!gh.n) { ctx.arc(gx, gy, rr, 0, TAU); }
          else { for (let k = 0; k < gh.n; k++) { const aa = k / gh.n * TAU + gh.t; const x = gx + Math.cos(aa) * rr, y = gy + Math.sin(aa) * rr; if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); } ctx.closePath(); }
          ctx.fill();
          if (gh.n) { ctx.strokeStyle = 'rgba(' + gh.col + ',' + (al * 0.9).toFixed(3) + ')'; ctx.lineWidth = 1.1; ctx.stroke(); }
        }
        // 极淡冷色月夜空气感
        ctx.fillStyle = 'rgba(116,156,255,' + (0.020 * I).toFixed(3) + ')';
        ctx.fillRect(0, 0, W, H);
      } else {
        // ===== 白天地图：BF4 氦闪风格暖色太阳耀斑（尺寸 / 星芒 / 鬼影数量随画质档位增强） =====
        const R = unit * 0.066 * (0.74 + 0.62 * I) * (0.86 + 0.20 * FS);
        // 暖色泛光
        let gr = ctx.createRadialGradient(sx, sy, 0, sx, sy, R * 3.6);
        gr.addColorStop(0, 'rgba(255,248,226,' + (0.74 * I).toFixed(3) + ')');
        gr.addColorStop(0.16, 'rgba(255,236,180,' + (0.44 * I).toFixed(3) + ')');
        gr.addColorStop(0.42, 'rgba(255,188,98,' + (0.18 * I).toFixed(3) + ')');
        gr.addColorStop(1, 'rgba(255,130,40,0)');
        ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(sx, sy, R * 3.6, 0, TAU); ctx.fill();
        // 氦闪核心
        gr = ctx.createRadialGradient(sx, sy, 0, sx, sy, R * 0.62);
        gr.addColorStop(0, 'rgba(255,255,250,' + (0.98 * I).toFixed(3) + ')');
        gr.addColorStop(0.42, 'rgba(255,248,214,' + (0.86 * I).toFixed(3) + ')');
        gr.addColorStop(0.82, 'rgba(255,196,104,' + (0.50 * I).toFixed(3) + ')');
        gr.addColorStop(1, 'rgba(255,150,60,0)');
        ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(sx, sy, R * 0.62, 0, TAU); ctx.fill();
        // 横向变形宽银幕拉丝
        ctx.save(); ctx.translate(sx, sy); ctx.scale(1, 0.045);
        gr = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 7.4);
        gr.addColorStop(0, 'rgba(255,242,210,' + (0.56 * I).toFixed(3) + ')'); gr.addColorStop(0.35, 'rgba(255,204,130,' + (0.21 * I).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(255,160,70,0)');
        ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, R * 7.4, 0, TAU); ctx.fill(); ctx.restore();
        // 星芒（BF4 氦闪；高画质增加交叉细芒）
        ctx.save(); ctx.translate(sx, sy); ctx.globalAlpha = 0.24 * I;
        const rayN = qp.tier >= 2 ? 12 : 8;
        for (let i = 0; i < rayN; i++) {
          const a = i * Math.PI / (rayN / 2) + 0.22, far = i % 2 === 0;
          const len = R * (far ? 4.9 : (i < 8 ? 2.9 : 2.2));
          ctx.strokeStyle = far ? 'rgba(255,244,220,0.95)' : 'rgba(255,214,150,0.85)'; ctx.lineWidth = far ? R * 0.085 : R * 0.045;
          ctx.beginPath(); ctx.moveTo(Math.cos(a) * R * 0.35, Math.sin(a) * R * 0.35); ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len); ctx.stroke();
        }
        ctx.restore();
        // 镜头光环
        ctx.strokeStyle = 'rgba(255,190,120,' + (0.18 * I).toFixed(3) + ')'; ctx.lineWidth = R * 0.11;
        ctx.beginPath(); ctx.arc(sx, sy, R * 1.48, 0, TAU); ctx.stroke();
        ctx.strokeStyle = 'rgba(140,230,255,' + (0.09 * I).toFixed(3) + ')'; ctx.lineWidth = R * 0.045;
        ctx.beginPath(); ctx.arc(sx, sy, R * 2.02, 0, TAU); ctx.stroke();
        if (qp.tier >= 3) { ctx.strokeStyle = 'rgba(255,150,220,' + (0.065 * I).toFixed(3) + ')'; ctx.lineWidth = R * 0.03; ctx.beginPath(); ctx.arc(sx, sy, R * 2.58, 0, TAU); ctx.stroke(); }
        // 光圈鬼影：沿「太阳 → 画面中心」直线分布的彩色多边形光斑
        const cx = W * 0.5, cy = H * 0.5;
        const ghosts = [
          { t: 0.32, r: 0.44, col: '255,178,96', a: 0.075, n: 0 },
          { t: 0.62, r: 0.24, col: '104,224,255', a: 0.09, n: 6 },
          { t: 0.94, r: 0.62, col: '255,126,168', a: 0.05, n: 0 },
          { t: 1.26, r: 0.33, col: '255,226,130', a: 0.065, n: 6 },
          { t: 1.58, r: 0.48, col: '126,168,255', a: 0.045, n: 5 },
          { t: 1.88, r: 0.22, col: '255,154,96', a: 0.06, n: 0 },
          { t: 2.15, r: 0.78, col: '120,255,196', a: 0.032, n: 7 }
        ];
        if (qp.tier >= 2) ghosts.push({ t: 2.42, r: 0.56, col: '255,206,120', a: 0.034, n: 5 });
        for (const gh of ghosts) {
          const gx = sx + (cx - sx) * gh.t, gy = sy + (cy - sy) * gh.t;
          if (gx < -R || gx > W + R || gy < -R || gy > H + R) continue;
          const rr = R * gh.r, al = gh.a * I * (1 - Math.abs(gh.t - 1.1) * 0.16);
          if (al <= 0.004) continue;
          ctx.fillStyle = 'rgba(' + gh.col + ',' + al.toFixed(3) + ')';
          ctx.beginPath();
          if (!gh.n) { ctx.arc(gx, gy, rr, 0, TAU); }
          else { for (let k = 0; k < gh.n; k++) { const a = k / gh.n * TAU + gh.t; const x = gx + Math.cos(a) * rr, y = gy + Math.sin(a) * rr; if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); } ctx.closePath(); }
          ctx.fill();
          if (gh.n) { ctx.strokeStyle = 'rgba(' + gh.col + ',' + (al * 0.9).toFixed(3) + ')'; ctx.lineWidth = 1.1; ctx.stroke(); }
        }
        // 轻微暖色空气感（高画质更浓）
        ctx.fillStyle = 'rgba(255,186,104,' + (0.028 * I * (0.75 + 0.32 * FS)).toFixed(3) + ')';
        ctx.fillRect(0, 0, W, H);
      }
      ctx.restore();
    }
  },

  /* ============================ 主循环 ============================ */
  loop(now) {
    const raw = (now - this.lastT) / 1000;
    const dt = Math.min(0.05, Math.max(0.001, raw));
    this.lastT = now;
    const state = this.state;
    const hidden = typeof document !== 'undefined' && document.hidden;
    // 第 69 批：切后台 / 锁屏时整帧跳过（不推进对局、不跑特效与界面动画），回到前台再继续，降低熄屏耗电
    if (hidden) return;
    if (G.tickDynSkins) G.tickDynSkins(now / 1000);   // 第 25 批：动态皮肤（极光 / 呼吸 / 流光 / 频闪）逐帧动画
    if (state === 'battle') {
      if (!this.paused) {
        this.updateBattle(dt);
        this.updateProtectRings();   // 第 77 批：无敌金色光圈跟随（独立于 subState 分支，结束时自动隐藏）
        this.perfTick(raw);
        FX.update(dt);
        if (!hidden) { this.updateLensFx(dt); this.render3D(this.scene, this.camera); }
      }
      // 暂停时不重绘 3D（保留最后一帧），避免暂停界面背后仍在烧 GPU
    } else if (state === 'menu' || state === 'deploy') {
      if (this.lensCv && this.lensCv.style.display !== 'none') this.clearLensFx();
      if (G.Music) G.Music.ensure();   // 大厅 / 桌面随机背景音乐
      FX.update(dt);
      // 第 29 批：解除大厅 / 部署 30fps 节流 —— 与战斗模式一致，只受「设置 → 帧数上限（30/60/90/无限帧）」控制
      // 第 69 批：手机省电模式下大厅 3D 背景降到 30fps 且弹窗 / 其它界面覆盖时停止更新；桌面与关闭省电时仍全帧运行
      const ui = G.UI;
      const covered = state === 'deploy'
        ? (ui && (ui.modalOpen || (ui.screen && ui.screen !== 'deploy')))
        : (ui && (ui.modalOpen || (ui.screen && ui.screen !== 'menu')));
      if (!covered) {
        if (this.powerSaveOn()) {
          this._menuDtAcc = (this._menuDtAcc || 0) + dt;
          if (this._menu3dT == null || (now - this._menu3dT) >= 30) {
            this._menu3dT = now;
            const mdt = Math.min(0.1, this._menuDtAcc); this._menuDtAcc = 0;
            this.updateMenu(mdt);
            this.render3D(this.menuScene, this.menuCamera);
          }
        } else {
          this._menu3dT = now; this._menuDtAcc = 0;
          this.updateMenu(dt);
          this.render3D(this.menuScene, this.menuCamera);
        }
      } else { this._menuDtAcc = 0; }
    } else {
      // results 等：画面保持最后一帧，不再每帧重绘
      FX.update(0);
      if (this.lensCv && this.lensCv.style.display !== 'none') this.clearLensFx();
    }
    if (G.UI) G.UI.frame(dt);
  },

  /* ============================ 人机聊天 / 语音（第 32 批：模式感知 + 智能接话 + 慢节奏） ============================ */
  _chatSideOf(actor) {
    const me = this.player ? this.player.team : 0;
    if (!actor) return 'ally';
    if (actor.team === me) return 'ally';
    return actor.team === 2 ? 'foe2' : 'foe';
  },
  _pickReplyActor(relation, from, channel) {
    const me = this.player ? this.player.team : 0;
    const now = this.time || 0;
    const rsv = this._chatReserve || (this._chatReserve = new Map());
    const live = this.actors.filter(a => a && a.isBot && a.alive && (!from || a !== from));
    let pool = live.filter(a => {
      if ((rsv.get(a) || -1) > now) return false;
      if (relation === 'ally') return a.team === me;
      if (relation === 'enemy') return a.team !== me;
      return from ? a.team !== from.team : a.team !== me;
    });
    if (!pool.length) return null;
    const recent = this._recentChatters || [];
    const fresh = pool.filter(a => recent.indexOf(a) < 0);
    if (fresh.length) pool = fresh;
    // 尽量让不同语言 / 不同昵称的人机接话，更像真实房间
    const a = choice(pool);
    rsv.set(a, now + 11);
    return a;
  },
  scheduleReply(from, relation, delay, channel) {
    if (this.mode === 'surv') return null;
    if (!this.chatQueue) this.chatQueue = [];
    if (this.chatQueue.filter(q => q.reply).length >= 3) return null;   // 同时最多排队 3 条回复，绝不刷屏
    const b = this._pickReplyActor(relation, from);
    if (!b) return null;
    const kind = relation === 'ally' ? 'replyAlly' : 'replyEnemy';
    this.queueChat(b, kind, delay == null ? rnd(2.4, 4.8) : delay, true, channel || 'all');
    return b;
  },
  /* 第 73 批：根据玩家行为生成带 @玩家名 的智能台词（敌友双方 / 多语言 / 限频不刷屏） */
  buildPlayerMention(actor, kind, say, ch, lang, isAlly) {
    if (!actor || !this.player || this.mode === 'surv') return null;
    const p = this.player, now = this.time || 0;
    const nm = String(p.name || G.S.name || '指挥官').replace(/^@+/, '').replace(/[\r\n]+/g, ' ').trim().slice(0, 14);
    if (!nm) return null;
    let mt = this._mentionTimes || (this._mentionTimes = []);
    // 第 98 批：降低聊天 @ 频率 —— 窗口 28s/3 次 → 70s/2 次，冷却 6.5s → 18s，单个角色 10s → 26s
    while (mt.length && now - mt[0] > 70) mt.shift();
    if (now - (this._mentionLastT == null ? -99 : this._mentionLastT) < 18) return null;
    if (mt.length >= 2) return null;
    if (actor._mentionT != null && now - actor._mentionT < 26) return null;
    const kAge = now - (this._pKillT == null ? -99 : this._pKillT);
    const dAge = now - (this._pDeathT == null ? -99 : this._pDeathT);
    const mAge = now - (this._pMedT == null ? -99 : this._pMedT);
    const cAge = now - (this._pChatT == null ? -99 : this._pChatT);
    let inObj = false;
    try {
      if (this.mode === 'dom' && this.map && this.map.zones) {
        for (const z of this.map.zones) if (dist2(p.pos.x, p.pos.z, z.x, z.z) < z.r * z.r * 0.98) { inObj = true; break; }
      } else if (this.mode === 'koth' && this.ms && this.map && this.map.hpSpots && this.map.hpSpots[this.ms.kothIdx]) {
        const sp = this.map.hpSpots[this.ms.kothIdx];
        if (dist2(p.pos.x, p.pos.z, sp.x, sp.z) < (sp.r + 0.6) * (sp.r + 0.6)) inObj = true;
      } else if (this.mode === 'kc' && Array.isArray(this.kcTags)) {
        for (const tg of this.kcTags) if (dist2(p.pos.x, p.pos.z, tg.x, tg.z) < 4.2) { inObj = true; break; }
      }
    } catch (e) { }
    if (inObj) this._pObjT = now;
    const oAge = now - (this._pObjT == null ? -99 : this._pObjT);
    let tag = null, prob = 0;
    if (kind === 'replyAlly' || kind === 'replyEnemy') {
      tag = isAlly ? 'replyAlly' : 'replyEnemy'; prob = (cAge < 9) ? 0.82 : 0.46;
    } else if (dAge < 5.2) {
      tag = isAlly ? 'pDiedAlly' : 'pDiedFoe'; prob = isAlly ? 0.36 : 0.48;
    } else if (kAge < 6.5 && (kind === 'kill' || kind === 'tauntPlayer' || kind === 'cheer' || kind === 'tauntAlly' || kind === 'funny' || kind === 'idle')) {
      const _st = p.streak || 0;
      if (_st >= 3 || (this._pKillBurst || 0) >= 2) { tag = isAlly ? 'pStreakAlly' : 'pStreakFoe'; prob = 0.52; }
      else { tag = isAlly ? 'pKillAlly' : 'pKillFoe'; prob = 0.38; }
    } else if (p.medT > 0 || mAge < 2.0) {
      tag = isAlly ? 'pMedAlly' : 'pMedFoe'; prob = 0.28;
    } else if (inObj || oAge < 2.2) {
      tag = isAlly ? 'pObjAlly' : 'pObjFoe'; prob = 0.26;
    } else if (p.alive && p.hp < p.maxHp * 0.38) {
      tag = isAlly ? 'pLowAlly' : 'pLowFoe'; prob = 0.24;
    } else if (kind === 'idle' || kind === 'teamTalk' || kind === 'cheer' || kind === 'kill') {
      tag = isAlly ? 'pIdleAlly' : 'pIdleFoe'; prob = 0.07;
    } else return null;
    if (Math.random() > prob) return null;
    const tplAll = PLAYER_MENTION_TPL[tag]; if (!tplAll) return null;
    const lng = (lang === 'py') ? 'zh' : (lang || 'zh');
    const arr = tplAll[lng] || tplAll.en || tplAll.zh; if (!arr || !arr.length) return null;
    const used = this._mentionUsed || (this._mentionUsed = new Set());
    const pool = arr.filter(s0 => !used.has(lng + '|' + tag + '|' + s0));
    const raw = pool.length ? choice(pool) : choice(arr);
    used.add(lng + '|' + tag + '|' + raw);
    const sVal = Math.max(2, p.streak || 2), kVal = Math.max(1, (this.pMatch && this.pMatch.kills) || 1);
    const txt = raw.replace(/\{n\}/g, nm).replace(/\{s\}/g, String(sVal)).replace(/\{k\}/g, String(kVal));
    if (txt.indexOf('@' + nm) < 0) return null;
    mt.push(now); this._mentionLastT = now; actor._mentionT = now;
    this._mentionCount = (this._mentionCount || 0) + 1;
    const mch = ((kind === 'replyAlly' && ch === 'team') || kind === 'teamTalk') ? 'team' : 'all';
    const rec = { tag, text: txt, actor: actor.name || '', actorId: actor.id, team: actor.team, ally: isAlly, lang: lng, time: now, channel: mch };
    this._lastMention = rec;
    if (Array.isArray(this._mentionLog)) this._mentionLog.push(rec);
    return { tag, text: txt, channel: mch };
  },
  /* 第 74 批：@其他角色的智能台词 —— 依据对方刚发生的行为（击杀 / 连杀 / 阵亡 / 打针 / 残血 / 占点 / 空闲）挑选语气 */
  buildBotMention(actor, kind, say, ch, lang, isAlly) {
    if (!actor || !this.player || this.mode === 'surv' || !this.actors) return null;
    const now = this.time || 0;
    const bt = this._bMTimes || (this._bMTimes = []);
    // 第 98 批：人机互 @ 大幅降频 —— 窗口 24s/2 次 → 75s/1 次，冷却 7.2s → 20s
    while (bt.length && now - bt[0] > 75) bt.shift();
    if (now - (this._bMLastT == null ? -99 : this._bMLastT) < 20) return null;
    if (bt.length >= 1) return null;
    const nmOf = a => String((a && a.name) || '').replace(/^@+/, '').replace(/[\r\n]+/g, ' ').trim().slice(0, 14);
    const rec = (t, ms) => t != null && now - t <= ms;
    const inObj = a => {
      try {
        const px = a.pos.x, pz = a.pos.z;
        if (this.mode === 'dom' && this.map && this.map.zones) {
          for (const z of this.map.zones) if (dist2(px, pz, z.x, z.z) < z.r * z.r * 0.98) return true;
        } else if (this.mode === 'koth' && this.ms && this.map && this.map.hpSpots && this.map.hpSpots[this.ms.kothIdx]) {
          const sp = this.map.hpSpots[this.ms.kothIdx];
          if (dist2(px, pz, sp.x, sp.z) < (sp.r + 0.6) * (sp.r + 0.6)) return true;
        } else if (this.mode === 'kc' && Array.isArray(this.kcTags)) {
          for (const tg of this.kcTags) if (dist2(px, pz, tg.x, tg.z) < 4.2) return true;
        }
      } catch (e) { }
      return false;
    };
    // 候选打分：刚击杀 / 刚阵亡 / 打针 / 残血 / 在目标点；刚被 @ 过的人降低优先级
    const cands = [];
    for (const a of this.actors) {
      if (!a || a === actor || a.isPlayer || !nmOf(a)) continue;
      const mate = a.team === actor.team;
      let sc = 0, hint = '';
      if (rec(a._botKillT, 9)) { sc += mate ? 7 : 5; hint = 'kill'; }
      if ((a.streak || 0) >= 3 && rec(a._botKillT, 10)) { sc += 3; hint = 'streak'; }
      if (rec(a._botDeathT, 8) || !a.alive) { sc += mate ? 3 : 4; hint = hint || 'died'; }
      if (a.medT > 0 || rec(a._botMedT, 2.6)) { sc += 3; hint = hint || 'med'; }
      else if (a.alive && a.hp < a.maxHp * 0.4) { sc += mate ? 2 : 3; hint = hint || 'low'; }
      if (a.alive && inObj(a)) { sc += 2; hint = hint || 'obj'; }
      if (rec(a._botMT, 34)) sc -= 8;                       // 第 98 批：单个目标 14s → 34s 内不再重复 @                       // 短时间内不连续 @ 同一个人
      if (!a.alive && hint !== 'died' && hint !== 'streak' && hint !== 'kill') continue;
      cands.push({ a, sc, hint, mate });
    }
    cands.sort((x, y) => (y.sc + Math.random() * 2.2) - (x.sc + Math.random() * 2.2));
    let pick = cands.length && cands[0].sc > 0 ? cands[0] : null;
    if (!pick && cands.length && Math.random() < 0.12) {
      const mates = cands.filter(c => c.mate && c.a.alive);
      if (mates.length) pick = Object.assign({}, choice(mates), { hint: 'idle' });
    }
    if (!pick) return null;
    const tgt = pick.a, hint = pick.hint || 'idle';
    const mate = tgt.team === actor.team;
    const tagMap = {
      kill: ['bKillA', 'bKillF'], streak: ['bStreakA', 'bKillF'], died: ['bDiedA', 'bDiedF'],
      med: ['bMedA', 'bLowF'], low: ['bMedA', 'bLowF'], obj: ['bObjA', 'bLowF'], idle: ['bIdleA', 'bIdleF']
    };
    const pair = tagMap[hint] || tagMap.idle;
    const tag = mate ? pair[0] : pair[1];
    const tplAll = BOT_MENTION_TPL[tag]; if (!tplAll) return null;
    const lng = (lang === 'py') ? 'zh' : (lang || 'zh');
    const arr = tplAll[lng] || tplAll.en || tplAll.zh; if (!arr || !arr.length) return null;
    const used = this._bMentionUsed || (this._bMentionUsed = new Set());
    const pool = arr.filter(x => !used.has(lng + '|' + tag + '|' + x));
    const raw = pool.length ? choice(pool) : choice(arr);
    used.add(lng + '|' + tag + '|' + raw);
    const nm = nmOf(tgt);
    const txt = raw.replace(/\{n\}/g, nm).replace(/\{s\}/g, String(Math.max(3, tgt.streak || 3)));
    if (txt.indexOf('@' + nm) < 0) return null;
    bt.push(now); this._bMLastT = now; tgt._botMT = now; actor._botMT2 = now;
    this._bMentionCount = (this._bMentionCount || 0) + 1;
    // 提到敌方角色时必须走【全部】频道，提到队友沿用当前频道（团队优先）
    const mch = !mate ? 'all' : (ch === 'team' ? 'team' : 'all');
    const r = { tag, text: txt, actor: actor.name || '', target: nm, ally: mate, lang: lng, time: now, channel: mch, kind: 'bot' };
    if (Array.isArray(this._bMentionLog)) this._bMentionLog.push(r);
    return { tag, text: txt, channel: mch, target: nm };
  },
  botEvent(actor, kind, channel) {
    if (this.cfg && this.cfg.training) return false;   // 第 136 批：训练场取消人机聊天
    if (!actor || actor.isPlayer) return false;
    if (!this.player) return false;
    if (this.mode === 'surv') return false;   // 生存模式关闭人机聊天与语音
    const isAlly = actor.team === this.player.team;
    // 团队频道严格隔离：敌方人机的队伍内部聊天不会泄露给玩家
    if (channel === 'team' && !isAlly) return false;
    // 更像真人节奏：两条之间至少 4.2 秒，任意 20 秒内最多 4 条
    const now = this.time || 0;
    if (!this._chatTimes) this._chatTimes = [];
    while (this._chatTimes.length && now - this._chatTimes[0] > 20) this._chatTimes.shift();
    if (now - (this._chatLastT == null ? -99 : this._chatLastT) < 4.2) return false;
    if (this._chatTimes.length >= 4) return false;
    this._chatLastT = now; this._chatTimes.push(now);
    const mk = 'mode:' + this.mode;
    const hasMode = !!(G.MODE_CHAT && G.MODE_CHAT[this.mode]);
    let say = kind;
    if (kind === 'kill') say = choice(hasMode ? ['kill', 'kill', mk, 'tauntFoe', 'funny'] : ['kill', 'kill', 'tauntFoe', 'funny']);
    else if (kind === 'cheer') say = choice(hasMode ? ['cheer', 'cheer', mk, 'tauntAlly', 'niceTry', 'funny'] : ['cheer', 'cheer', 'tauntAlly', 'funny']);
    else if (kind === 'death') say = choice(['death', 'death', 'funny']);
    else if (kind === 'replyAlly') say = choice(hasMode ? ['replyAlly', 'replyAlly', mk, 'cheer', 'push', 'niceTry'] : ['replyAlly', 'replyAlly', 'cheer', 'push']);
    else if (kind === 'replyEnemy') say = choice(hasMode ? ['replyEnemy', 'replyEnemy', mk, 'tauntPlayer', 'tauntFoe'] : ['replyEnemy', 'replyEnemy', 'tauntPlayer', 'tauntFoe']);
    else if (kind === 'idle') say = choice(hasMode ? [mk, mk, 'spot', 'funny', 'tauntFoe', 'tauntAlly', 'push', 'askCover', 'cheer'] : ['spot', 'funny', 'tauntFoe', 'tauntAlly', 'push', 'askCover', 'cheer']);
    else if (kind === 'teamTalk') say = choice(hasMode ? ['team', 'team', 'team', 'push', 'askCover', 'spot', 'cheer', 'reload', mk] : ['team', 'team', 'team', 'push', 'askCover', 'spot', 'cheer', 'reload']);
    const lang = actor.lang || (actor.lang = G.botLang(actor.id));
    let txt = G.botLine(say, lang) || G.botLine(kind, lang); if (!txt) return false;
    // 第 34 批：队友的战术报点 / 换弹 / 安拆弹 / 鼓励与主动闲聊进入【团队】；公开击杀和嘲讽仍在【全部】
    let ch = channel === 'team' ? 'team' : 'all';
    if (!channel && isAlly) {
      const tacticalKind = ['start', 'spot', 'nade', 'tac', 'plant', 'defuse', 'reload', 'cheer', 'tauntAlly', 'push', 'askCover', 'supply', 'arty', 'heli', 'streak'].indexOf(kind) >= 0;
      const tacticalIdle = kind === 'idle' && (['spot', 'cheer', 'tauntAlly', 'push', 'askCover', 'reload'].indexOf(say) >= 0 || say === mk);
      if (tacticalKind || tacticalIdle || kind === 'teamTalk') ch = 'team';
    }
    // 第 73 批：行为感知 @玩家名（命中时替换为专属台词，并同步频道 / 语音）
    if (!this._bMentionLog) this._bMentionLog = [];
    const mn = this.buildPlayerMention(actor, kind, say, ch, lang, isAlly);
    if (mn) { txt = mn.text; ch = mn.channel; }
    else { const bm = this.buildBotMention(actor, kind, say, ch, lang, isAlly); if (bm) { txt = bm.text; ch = bm.channel; } }
    const side = this._chatSideOf(actor);
    G.UI.chatPush(actor.name, txt, side, lang, ch);
    const d = dist2(actor.pos.x, actor.pos.z, this.player.pos.x, this.player.pos.z);
    if (G.voiceSay) G.voiceSay(actor.botVoice != null ? actor.botVoice : 0, say, d);
    this._recentChatters = this._recentChatters || [];
    this._recentChatters.push(actor);
    while (this._recentChatters.length > 4) this._recentChatters.shift();
    if (kind !== 'replyAlly' && kind !== 'replyEnemy') {
      if (ch === 'team') {
        // 队友也会接队友的话：仅限我方存活人机，团队频道不会召唤敌人回复
        const p = kind === 'teamTalk' ? 0.34 : (kind === 'tauntAlly' ? 0.55 : 0.42);
        if (Math.random() < p) this.scheduleReply(actor, 'ally', rnd(2.8, 5.4), 'team');
      } else if (kind === 'tauntAlly' && isAlly && Math.random() < 0.55) {
        this.scheduleReply(actor, 'ally', rnd(2.6, 4.8), 'all');
      } else if (isAlly && (say === 'tauntFoe' || say === 'push' || kind === 'kill' || kind === 'cheer' || say.indexOf('mode:') === 0)) {
        if (Math.random() < 0.42) this.scheduleReply(actor, 'enemy', rnd(2.8, 5.2), 'all');
      } else if (!isAlly && (say === 'tauntFoe' || say === 'tauntPlayer' || kind === 'kill' || kind === 'cheer' || say.indexOf('mode:') === 0)) {
        if (Math.random() < 0.4) this.scheduleReply(actor, 'ally', rnd(2.8, 5.2), 'all');
      }
    }
    return true;
  },
  queueChat(actor, kind, delay, reply, channel) {
    if (this.cfg && this.cfg.training) return;   // 第 136 批：训练场取消人机聊天（含手动添加的人机，不排队任何发言/回复）
    if (!this.chatQueue) this.chatQueue = [];
    this.chatQueue.push({ t: this.time + (delay == null ? rnd(0.6, 2.4) : delay), actor, kind, reply: !!reply, channel: channel === 'team' ? 'team' : 'all', tries: 0 });
  },
  /* 第 32 批：玩家发送聊天（团队 / 全部），人机根据频道 + 阵营智能回复，不重复且节奏更慢 */
  playerSendChat(text, channel) {
    const msg = String(text == null ? '' : text).replace(/[\r\n]+/g, ' ').trim().slice(0, 80);
    if (!msg || !this.player) return false;
    if (this.mode === 'surv') return false;
    const ch = channel === 'team' ? 'team' : 'all';
    G.UI.chatPush(this.player.name || G.S.name || '玩家', msg, 'me', 'zh', ch);
    this._pChatT = this.time || 0;   // 第 73 批：记录玩家发言时间，回复优先 @玩家名
    this._recentChatters = [];   // 玩家发言后，人机可以接话（仍由队列控制在 2 秒后逐条出现）
    if (ch === 'team') {
      // 团队频道只有队友能看见并回复：1 名队友必回，人多时第 2 名队友稍后补充
      const b1 = this.scheduleReply(null, 'ally', rnd(1.9, 3.1), 'team');
      if (b1 && Math.random() < 0.34) this.scheduleReply(null, 'ally', rnd(5.6, 7.6), 'team');
    } else {
      // 全部频道：1 名队友 + 1 名敌人依次回复（间隔拉开，像真人轮流打字）
      this.scheduleReply(null, 'ally', rnd(1.8, 3.2), 'all');
      this.scheduleReply(null, 'enemy', rnd(3.1, 4.9), 'all');
      if (Math.random() < 0.22) this.scheduleReply(null, 'enemy', rnd(6.4, 8.6), 'all');
    }
    return true;
  },
  updateChat(dt) {
    if (this.cfg && this.cfg.training) { if (this.chatQueue) this.chatQueue.length = 0; return; }   // 第 136 批：训练场人机不主动闲聊 / 报点 / 回复
    if (this.mode === 'surv') { if (this.chatQueue) this.chatQueue.length = 0; return; }
    if (this.chatQueue && this.chatQueue.length) {
      for (let i = this.chatQueue.length - 1; i >= 0; i--) {
        const q = this.chatQueue[i];
        if (this.time >= q.t) {
          if (!q.actor || !q.actor.alive) { this.chatQueue.splice(i, 1); continue; }
          const ok = this.botEvent(q.actor, q.kind, q.channel);
          if (ok) this.chatQueue.splice(i, 1);
          else if (q.reply && (q.tries || 0) < 5) { q.tries = (q.tries || 0) + 1; q.t = this.time + rnd(1.3, 2.3); }   // 节流期间不硬刷，往后顺延，保证回复最终出现
          else this.chatQueue.splice(i, 1);
        }
      }
    }
    // 第 34 批：队友人机无需玩家先开口，也会主动在【团队】频道报点、协同和闲聊；每 32~54 秒最多发起一次
    if (this.subState === 'playing' && this.allyCount() > 0 && this.time > (this.nextTeamChatT || 10)) {
      this.nextTeamChatT = this.time + rnd(32, 54);
      const allies = this.actors.filter(a => a && a.isBot && a.alive && a.team === this.player.team);
      if (allies.length) {
        const recent = this._recentChatters || [];
        const fresh = allies.filter(a => recent.indexOf(a) < 0);
        const a = choice(fresh.length ? fresh : allies);
        if (!a.lang) a.lang = G.botLang(a.id);
        this.queueChat(a, 'teamTalk', 0, true, 'team');
      }
    }
    // 战场公开闲聊：间隔 34~62 秒，随机一名存活人机结合当前模式说一句
    if (this.subState === 'playing' && this.time > (this.nextChatT || 7)) {
      this.nextChatT = this.time + rnd(34, 62);
      const live = this.actors.filter(a => a.alive && a.isBot);
      if (live.length >= 2) {
        const recent = this._recentChatters || [];
        const fresh = live.filter(a => recent.indexOf(a) < 0);
        const a = choice(fresh.length ? fresh : live);
        if (!a.lang) a.lang = G.botLang(a.id);
        this.botEvent(a, 'idle');
      }
    }
  },
  /* ============================ 配置 / 名单 ============================ */
  // 第 82 批：装甲模式总人数 30 → 16；第 183 批：改为两阵营 12 人（蓝隼 6 人含玩家 / 赤焰 6 人，6v6）
  allyCount() { const m = this.cfg.mode; return (m === 'ffa' || m === 'gg') ? 0 : (m === 'surv' ? 1 : (m === 'war' ? 7 : (m === 'armor' ? 5 : 3))); },   // 第 59 批：生存模式配 1 名智能 AI 队友；第 154 批：守卫战 3 名 AI 队友
  foeCount() { const m = this.cfg.mode; return (m === 'ffa' || m === 'gg') ? 7 : ((m === 'surv' || m === 'guard') ? 0 : (m === 'war' ? 8 : (m === 'armor' ? 6 : 4))); },
  /* 第 25 批：军备竞赛统一规则 —— 固定瞄具（狙击枪用高倍镜，其余机瞄），不再随机配镜 */
  ggOptic(id) { const w = WMAP[id]; return (w && !w.melee && w.zoom > 2) ? 'sniper' : 'iron'; },
  makeProfile(isAlly) {
    const m = this.cfg.mode;
    const ranked = !!this.cfg.ranked;
    /* 第 60 批：每名角色随机一种手感偏好，并按偏好挑选最顺手的武器 */
    const _fp = (G.BOT_FEEL_PREFS && G.BOT_FEEL_PREFS.length) ? choice(G.BOT_FEEL_PREFS) : 'steady';
    const _pick = (pool) => { const ws = (pool || []).map(x => (typeof x === 'string' ? WMAP[x] : x)).filter(Boolean); return G.pickBotWeapon ? G.pickBotWeapon(ws, _fp) : choice(ws); };
    /* 第 59 批：生存模式 —— 敌人统一默认角色 / 默认枪皮肤 / 默认名片；智能队友随机角色与枪皮肤 */
    if (m === 'surv' && !isAlly) {
      const o0 = OUTFITS[0] || {};
      const lv0 = rndInt(3, 60);
      const _lg = choice(CHAT_LANGS); return { name: genBotName(this._nameSet, _lg), lang: _lg, card: 0, gender: o0.sex || 'male', outfit: 0, level: lv0, rankIdx: lv0, tierLabel: '', tierColor: '', tierIdx: -1, rp: 0, weapon: 'm4a1', feelPref: _fp };
    }
    // 第 14 批：人机等级 / 军衔无上限；第 40 批：排位人机等级、军衔、段位与玩家相近
    let lv, rankIdx, tierLabel = '', tierColor = '', tierIdx = -1, rpBot = 0;
    if (ranked) {
      const pr = (G.rankInfo ? G.rankInfo() : { rank: 1 });
      lv = Math.max(1, (pr.rank || 1) + rndInt(-3, 3));
      rankIdx = lv;
      const baseRp = Math.max(0, Math.round(G.S.rp || 0));
      rpBot = Math.max(0, baseRp + rndInt(-110, 110));
      const pt = tierOf(baseRp), bt0 = tierOf(rpBot);
      if (bt0.idx > pt.idx + 1) rpBot = Math.max(0, baseRp - rndInt(40, 110));
      else if (bt0.idx < pt.idx - 1) rpBot = baseRp + rndInt(40, 110);
      const tb = tierOf(rpBot);
      tierLabel = tb.label; tierColor = tb.color; tierIdx = tb.idx;
    } else {
      lv = rndInt(3, 110);
      rankIdx = lv;
    }
    const outfit = rndInt(0, OUTFITS.length - 1);
    const gender = (OUTFITS[outfit] && OUTFITS[outfit].sex) || (Math.random() < 0.46 ? 'female' : 'male');
    let weapon;
    if (m === 'sniper') weapon = _pick(MODE_WEAPON.sniper).id;
    else if (m === 'gg') weapon = MODE_WEAPON.gg[0];
    else if (m === 'melee') weapon = choice(MODE_WEAPON.melee);   // 第 87 批：近战对决全员随机近战武器
    else if (m === 'pistol') weapon = choice(MODE_WEAPON.pistol);   // 第 88 批：手枪对决全员随机手枪
    else if (m === 'shotgun') weapon = choice(MODE_WEAPON.shotgun);   // 第 94 批：霰弹对决全员随机霰弹枪
    else if (m === 'armor' || m === 'war') {
      // 第 15/60 批：大战场 / 装甲模式按手感偏好随机携带武器，并以高概率带一把随机火箭筒（可反载具、可打玩家）
      if (Math.random() < (m === 'armor' ? 0.46 : 0.26)) weapon = _pick(WEAPONS.filter(w => w.cls === '火箭筒')).id;
      else weapon = _pick(WEAPONS.filter(w => w.cls !== '近战' && w.cls !== '手枪' && w.cls !== '火箭筒')).id;
    }
    else {
      // 第 25/60 批：常规模式人机有小概率携带近战武器；其余按手感偏好从随机枪械池挑选
      if (Math.random() < 0.06) weapon = choice(WEAPONS.filter(w => w.melee)).id;
      else weapon = _pick(WEAPONS.filter(w => w.cls !== '近战' && w.cls !== '手枪')).id;
    }
    const lang = choice(CHAT_LANGS);                       // 先定聊天语言，再按该语言生成昵称
    const card = rndInt(0, Math.max(0, (G.PUBLIC_CARDS || CARDS).length - 1));   // 随机名片（第 93 批：隐藏专属名片取消，全部名片可随机）
    return { name: genBotName(this._nameSet, lang), lang, card, gender, outfit, level: lv, rankIdx, tierLabel, tierColor, tierIdx, rp: rpBot, weapon, feelPref: _fp };
  },
  rollRoster(cfg, force) {
    cfg = cfg || this.cfg;
    const key = cfg.mode + '|' + cfg.mapId + '|' + cfg.diff + '|' + (cfg.ranked ? 'R' + Math.floor((G.S && G.S.rp || 0) / 25) : 'N');
    if (!force && this.roster && this.rosterKey === key) return this.roster;
    this._nameSet = new Set([G.S.name]);
    const old = this.cfg; this.cfg = cfg;
    const nA = this.allyCount(), nB = this.foeCount();
    const allies = [], foes = [];
    for (let i = 0; i < nA; i++) { const p = this.makeProfile(cfg.mode === 'surv'); if (cfg.mode === 'sniper') p.weapon = choice(MODE_WEAPON.sniper); if (cfg.mode === 'gg') p.weapon = MODE_WEAPON.gg[0]; if (cfg.mode === 'melee') p.weapon = choice(MODE_WEAPON.melee); if (cfg.mode === 'pistol') p.weapon = choice(MODE_WEAPON.pistol); if (cfg.mode === 'shotgun') p.weapon = choice(MODE_WEAPON.shotgun); allies.push(p); }
    for (let i = 0; i < nB; i++) { const p = this.makeProfile(); if (cfg.mode === 'melee') p.weapon = choice(MODE_WEAPON.melee); if (cfg.mode === 'pistol') p.weapon = choice(MODE_WEAPON.pistol); if (cfg.mode === 'shotgun') p.weapon = choice(MODE_WEAPON.shotgun); foes.push(p); }
    const third = [];
    if (cfg.mode === 'war') for (let i = 0; i < 8; i++) third.push(this.makeProfile());
    // 第 183 批：装甲模式改为两阵营 6v6（蓝隼 6 / 赤焰 6），不再生成沙暴第三方
    this.cfg = old;
    this.roster = { allies, foes, third }; this.rosterKey = key;
    return this.roster;
  },
  getMap(id, big) {
    const key = big ? id + '#war' : id;
    // 第 86 批：地图缓存只保留最近一张；切换到另一张图时立即释放上一张的独占 GPU 资源
    if (this.mapCache && this.mapCache.__key && this.mapCache.__key !== key) {
      const old = this.mapCache.__map;
      if (old && old.group) { try { if (G.disposeMapGroup) G.disposeMapGroup(old.group); } catch (e) { } }
      this.mapCache = {};
    }
    if (!this.mapCache[key]) { this.mapCache[key] = buildMap(id, !!big); this.mapCache.__key = key; this.mapCache.__map = this.mapCache[key]; }
    return this.mapCache[key];
  },

  /* ============================ 开始战斗 ============================ */
  /* ============================ 第 77 批：出生无敌金色光圈 ============================
   * 玩家与人机处于 spawnProtect（复活 3 秒保护 / 爆破回合保护）期间，脚下显示一圈贴地金色光环，
   * 半径刚好圈住角色（身体半径 0.45m，光环外沿 0.60m），不做大圈；保护结束 / 阵亡 / 上载具即消失。
   * 用对象池 + 共享几何体，最多 48 个，平时不可见，几乎不耗性能。 */
  ensureProtectRings() {
    if (this._protRings) return this._protRings;
    const grp = new THREE.Group(); grp.name = 'protRings';
    const geo = new THREE.RingGeometry(0.42, 0.60, 44);
    const rings = [];
    for (let i = 0; i < 48; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffcf4d, transparent: true, opacity: 0.85, side: THREE.DoubleSide,
        depthWrite: false, blending: THREE.AdditiveBlending
      });
      const m = new THREE.Mesh(geo, mat);
      m.rotation.x = -Math.PI / 2; m.position.y = 0.05; m.visible = false; m.renderOrder = 6;
      grp.add(m); rings.push(m);
    }
    this.scene.add(grp);
    this._protRings = { grp, rings, geo };
    return this._protRings;
  },
  updateProtectRings() {
    if (this.state !== 'battle' || !this.scene) return;
    const R = this.ensureProtectRings();
    const list = [];
    if (this.player) list.push(this.player);
    if (this.actors) for (const a of this.actors) if (a !== this.player) list.push(a);
    const t = this.time || 0;
    let n = 0;
    const ended = this.subState === 'ended';
    for (let i = 0; i < list.length && n < R.rings.length; i++) {
      const a = list[i];
      const show = !ended && a && a.alive && (a.spawnProtect || 0) > 0 && !a.vehicle;
      const ring = R.rings[n];
      if (!show) { ring.visible = false; continue; }
      n++;
      const x = (a.isBot && a._visX != null) ? a._visX : a.pos.x;
      const z = (a.isBot && a._visZ != null) ? a._visZ : a.pos.z;
      ring.visible = true;
      ring.position.set(x, 0.05, z);
      // 轻微呼吸；保护最后 1 秒快速闪烁，提示即将失去无敌
      const remain = a.spawnProtect || 0;
      const blink = remain < 1.0 ? (0.35 + 0.65 * Math.abs(Math.sin(t * 13))) : 1;
      ring.scale.setScalar(1 + 0.04 * Math.sin(t * 5 + (a.id || 0) * 1.3));
      ring.material.opacity = 0.55 + 0.35 * blink;
    }
    for (let i = n; i < R.rings.length; i++) R.rings[i].visible = false;
  },
  clearProtectRings() {
    if (!this._protRings) return;
    for (const r of this._protRings.rings) r.visible = false;
    if (this._protRings.grp && this._protRings.grp.parent) this._protRings.grp.parent.remove(this._protRings.grp);
    try { this._protRings.geo.dispose(); for (const r of this._protRings.rings) r.material.dispose(); } catch (e) { }
    this._protRings = null;
  },

  cleanupBattle() {
    // 第 151 批：清理动态天气粒子 / 大气快照 / 夜视热成像状态
    this._clearWeatherFx();
    this._clearWeatherSky();
    this.weatherId = 'clear'; this.weather = null; this._weatherFog = null; this._atmoBase = null;
    this._visionK = 0; this._visionMode = 0; this._visionTarget = 0; this._overcast = false;
    this._clearHeatFx();
    try { if (this.fxMat && this.fxMat.uniforms) { this.fxMat.uniforms.uVision.value = 0; this.fxMat.uniforms.uVisionK.value = 0; } } catch (e) { }
    if (G.UI && G.UI.setWeather) { try { G.UI.setWeather('clear'); } catch (e) { } }
    this.clearProtectRings();   // 第 77 批：退出 / 重开战斗时销毁光圈对象池
    // 第 147 批：重置航天发射场火箭演出状态（缓存地图复用时不残留升空位置 / 尾焰）
    if (this.map && this.map.rocketLaunch) {
      const rl = this.map.rocketLaunch;
      if (rl.group) { rl.group.position.y = 0; rl.group.rotation.z = 0; rl.group.visible = true; }
      if (rl.flame) rl.flame.visible = false;
    }
    this.rocketState = null;
    const _free = (g) => { if (g && G.disposeOwnedGeometry) G.disposeOwnedGeometry(g); };
    if (this.playerMesh) { _free(this.playerMesh); this.scene.remove(this.playerMesh); this.playerMesh = null; }
    if (this.player) { this.player.mesh = null; this.player.parts = null; this.player.gun = null; this.player.flash = null; }
    for (const a of this.actors || []) if (a.mesh) { _free(a.mesh); this.scene.remove(a.mesh); }
    if (this.map) {
      if (this.map.dir && this.map.dir.target && this.map.dir.target.parent === this.scene) this.scene.remove(this.map.dir.target);
      if (this.map.dir) this.map.dir.castShadow = false;
      this.scene.remove(this.map.group);
      // 第 86 批：地图缓存只保留最近一张（避免每次开局重新建图卡顿 / 开局音乐被延迟吃掉）；
      // 切换到另一张地图时由 getMap 释放上一张独占的几何体 / 材质 / 贴图（disposeMapGroup），显存不会随对局累积
      this.map = null;
    }
    while (this.fxGroup.children.length) this.fxGroup.remove(this.fxGroup.children[0]);
    this.guardBaseView = null;   // 第 154 批：守卫战基地核心视觉随战斗清理
    while (this.wzGroup.children.length) this.wzGroup.remove(this.wzGroup.children[0]);
    FX.reset();
    if (this.viewRoot) { try { if (G.disposeViewmodel) G.disposeViewmodel(this.viewRoot); } catch (e) { } _free(this.viewRoot); this.camera.remove(this.viewRoot); this.viewRoot = null; }
    if (this._nadeHand) this._nadeHand.visible = false;
    this.hideFpMed();   // 第 47 批：退出战斗时清理第一人称打针/投掷手模
    this.actors = []; this.projectiles = []; this.helis = []; this.artillery = []; this.fxZones = [];
    this.rockets = []; this.drones = []; this.turrets = []; this.jets = []; this.empRings = []; this.streakProps = []; this.flamers = []; this.lasers = [];   // 第 138 批：连杀技能高清贴图实体（侦察机 / 干扰机 / EMP 装置 / 迫击炮管等）；第 142 批：重型喷火器 / 天基激光炮
    for (const d of (this.ammoDrops || [])) if (d.grp && d.grp.parent) d.grp.parent.remove(d.grp);
    this.ammoDrops = [];
    for (const gd of (this.gunDrops || [])) { if (gd.grp) { _free(gd.grp); if (gd.grp.parent) gd.grp.parent.remove(gd.grp); } }
    this.gunDrops = []; this.nearGunDrop = null; if (G.UI && G.UI.hidePickupTip) G.UI.hidePickupTip();
    for (const sd of (this.supplyDrops || [])) { if (sd.grp) { _free(sd.grp); if (sd.grp.parent) sd.grp.parent.remove(sd.grp); } }
    this.supplyDrops = [];
    this.clusterBombs = []; this.revealZones = [];
    this.kcTags = []; this.kothZone = null; this._mk = null;
    if (this.bombMesh) { this.bombMesh = null; }
    if (this.airdrop) { this.fxGroup.remove(this.airdrop.grp); }
    this.airdrop = null; this.nextAirdropT = 40;
    for (const lt of (this.loots || [])) if (lt.grp) this.fxGroup.remove(lt.grp);
    this.loots = []; this.lootRespawnT = 3;
    // 第 15 批：清理载具与载具弹道
    for (const v of (this.vehicles || [])) { if (v.group) { _free(v.group); if (v.group.parent) v.group.parent.remove(v.group); } if (v.ring && v.ring.parent) v.ring.parent.remove(v.ring); }
    this.vehicles = [];
    for (const sh of (this.vehShots || [])) if (sh.mesh && sh.mesh.parent) sh.mesh.parent.remove(sh.mesh);
    this.vehShots = []; this._vehFxT = 0; this._chainBooms = [];
    this.shake = 0; this.frozenAI = false; this.noSkills = false; this.lastStreakUse = -99;
    if (this.sunSprite) { try { if (this.sunSprite.parent) this.sunSprite.parent.remove(this.sunSprite); if (this.sunSprite.material) this.sunSprite.material.dispose(); } catch (e) { } this.sunSprite = null; }
    this.sunDir = null; this._lensFlash = 0; this._sunVis = 0; this._night = false;
    if (this.starField && this.starField.parent) { try { this.starField.parent.remove(this.starField); } catch (e) { } }
    if (this.map && this.map.dir) this.map.dir.castShadow = false;
    if (this.clearLensFx) this.clearLensFx();
    this._rep = null;
  },
  startBattle(cfg) {
    if (G.Perf) G.Perf.mark('battleStart:' + (cfg && cfg.mode || ''));
    if (G.UI && G.UI.$) { const _tb = G.UI.$('toast'); if (_tb) _tb.innerHTML = ''; }
    audioInit();
    // 第 153 批：生存模式已从 MODES/MMAP 删除；仅保留旧回归直接传 mode:'surv' 的兼容定义（UI 不可进入）
    const mdef0 = MMAP[cfg.mode] || (cfg.mode === 'surv' ? { id: 'surv', name: '生存模式', short: 'SURVIVAL', team: 1, time: 0, target: 0, ranked: false, desc: '' } : null);
    if (!mdef0) return;
    this.state = 'battle';
    this.lockGameKeys();   // 第 129 批：进战场即锁定键盘
    this.cfg = Object.assign({ mode: 'tdm', mapId: 'desert', diff: 1, ranked: false, training: false, weather: '' }, cfg);
    // 第 134 批：训练场锁定为单地图「训练基地」· 团队死斗 · 新兵档，每次进入重置为全新训练场
    if (this.cfg.training) { this.cfg.mode = 'tdm'; this.cfg.mapId = 'train'; this.cfg.diff = 0; this.cfg.ranked = false; this.cfg.weather = 'clear'; }
    // 第 151 批：动态天气 —— 未指定默认 clear（保持旧行为与测试兼容）；'random' 表示按权重随机抽取；训练场固定晴朗
    if (this.cfg.weather === 'random') this.cfg.weather = G.rollWeatherId();
    if (!G.WEATHER_MAP[this.cfg.weather]) this.cfg.weather = 'clear';
    const mode = this.cfg.mode, mdef = MMAP[mode] || mdef0;
    // 第 35 批：生存模式不支持排位，任何入口误传 ranked=true 也强制按普通娱乐模式结算（不计 RP / 不套用段位难度）
    if (this.cfg.ranked && !mdef.ranked) this.cfg.ranked = false;
    let mixDiff = (this.cfg.diff === 4 && !this.cfg.ranked && G.DIFF_MIX);
    let diffIdx = mixDiff ? 1 : clamp(this.cfg.diff | 0, 0, 3);
    // 第 14/102 批：排位内部强度随段位提升；公开界面不展示难度档位，传奇高段额外叠加「段位加成」
    this.rankBonus = 0; this.rankRule = null;
    if (this.cfg.ranked && G.rankedRule) {
      const rr = G.rankedRule(G.S.rp || 0);
      diffIdx = rr.diff; this.cfg.diff = rr.diff; this.rankBonus = rr.bonus; this.rankRule = rr; mixDiff = false;
    }
    const diff = mixDiff ? G.DIFF_MIX : DIFFS[diffIdx];
    this.mixDiff = !!mixDiff;
    this.mode = mode; this.mdef = mdef; this.diff = diff; this.diffIdx = diffIdx;
    // 第 46 批：三组自定义配装 —— activeGroup 为本条命正在使用的组；pendingGroup 为按 ~ 选中、下次复活生效的组
    this.activeGroup = Math.max(0, Math.min(((G.S.loadouts && G.S.loadouts.length) || 4) - 1, parseInt(G.S.loadoutIdx, 10) || 0));
    this.pendingGroup = null;
    // 第 19 批：进入战斗重置动态分辨率（1.0 起步，按帧时间自动升降）
    this._perf = { scale: 1, ema: 16.7, acc: 0, cool: 0, good: 0, lodK: 1 };
    this.lodDist2Base = 784; this.lodDist2 = 784;
    this.input.sprintHeld = false; this.input.sprintStyle = null; this.input.sprintShift = false; this.input.sprintCtrl = false; this.input.sprintTouch = false; this.input.sprintLatch = false; this.input.wTapT = 0; this.input.sprintTapT = 0; this.input.grenadeHold = false; this._spawnRecent = [];
    this.applyDpr();
    this.cleanupBattle();
    if (G.UI && G.UI.setSpectate) G.UI.setSpectate(null);   // 第 44 批：重开一局时清理上一局遗留的爆破观战条
    // 第 177 批：所有模式按推荐地图池开局（未指定 / 不在推荐池内则从该模式推荐池随机；训练场与历史 surv 兼容路径、以及旧测试显式 train 保留）
    if (!this.cfg.training && mode !== 'surv' && G.modeMaps) {
      const recPool = G.modeMaps(mode);
      const isKnown = !!(G.MMAPD && G.MMAPD[this.cfg.mapId]);
      if (recPool.length && this.cfg.mapId !== 'train' && (isKnown || mode === 'war' || mode === 'armor') && !recPool.includes(this.cfg.mapId)) this.cfg.mapId = choice(recPool);
    }
    const map = this.getMap(this.cfg.mapId, mode === 'war'); const meta = map.meta;   // 大战场模式加载 1.45 倍超宽地图
    this.map = map; this.scene.add(map.group); map.group.visible = true;
    this.scene.background = new THREE.Color(meta.sky);
    this.scene.fog = new THREE.Fog(meta.fog, meta.size * 0.6, meta.size * 1.9);
    this.time = 0; this.paused = false; this.frozenAI = true; this.playerLocked = true;
    this.chatQueue = []; this.nextChatT = 4.5; this.nextTeamChatT = rnd(8, 14); this._nameSet = new Set([G.S.name]); this.specId = 0;
    this._chatTimes = []; this._chatLastT = -99; this._recentChatters = []; this._chatReserve = new Map(); this.survAlly = null; this.supplyDrops = [];
    // 第 73 批：玩家行为时间线 / 聊天 @玩家 状态每场清空
    this._pKillT = -99; this._pDeathT = -99; this._pMedT = -99; this._pObjT = -99; this._pChatT = -99; this._pKillBurst = 0; this._pKillPrevT = -99; this._pVictim = '';
    this._mentionTimes = []; this._mentionLastT = -99; this._mentionCount = 0; this._lastMention = null; this._mentionLog = []; this._mentionUsed = new Set();
    if (G.resetChatBag) G.resetChatBag();     // 人机台词每场重新洗牌（不重复）
    if (G.Music) { G.Music.stop(); G.Music.ensure('battle'); }   // 第 38 批：开局随机背景音乐（跟随音乐开关 / 静音）
    this.airdrop = null; this.nextAirdropT = rnd(30, 46);
    this.subState = 'countdown'; this.countdown = 2.6; this.killcam = null; this.rankUps = []; this.countdownText = '';
    this.ffa = (mode === 'ffa' || mode === 'gg');
    this.usedNames = new Set([G.S.name]);
    this.pMatch = { kills: 0, deaths: 0, headshots: 0, assists: 0, score: 0, domCaptures: 0, kothCaps: 0, confirms: 0, plants: 0, defuses: 0, waves: 0, killsByWeapon: {}, streakBest: 0 };
    // 第 10 批：本局回放录制缓冲（每 0.8 秒一帧，最多 300 帧；结算时压缩写入对战记录）
    this._rep = { frames: [], events: [], nextT: 0 };
    // 模式状态
    this.ms = {
      scoreA: 0, scoreB: 0, target: mdef.target, timeLeft: mdef.time, tickT: 0,
      round: 1, winsA: 0, winsB: 0, roundPhase: 'live', bomb: null, roundEndT: 0, roundTime: 0, roundWinner: 0, roundReason: '',
      wave: 0, waveBots: [], phase: 'inter', interT: 2.6, pending: 0, spawnT: 0, plantSite: 0, defuseProg: 0, defuser: null, survLives: 5, allyLives: 5, survTotal: (mode === 'surv' ? rndInt(6, 10) : 0),
      kothIdx: 0, kothT: 30, kothOwner: 0, kothProg: [0, 0], kothTick: 0,
      warScores: [0, 0, 0], warSpawns: null, warWanted: -1, warZoneTick: 0, guard: null
    };
    // 第 154 批：PVE 合作守卫战 模式状态
    if (mode === 'guard') {
      const b0 = (map.nav && map.nav.nearestOpen) ? map.nav.nearestOpen(0, 0, 6) : { x: 0, z: 0 };
      this.ms.guard = { wave: 0, phase: 'inter', interT: 3.2, pending: 0, spawnT: 0, waveBots: [], bosses: [], total: 15, baseHp: 1000, baseMax: 1000, baseX: b0.x, baseZ: b0.z };
    }
    if (mode === 'roulette') this.initRoulette(); else this.roulette = null;   // 第 104 批：轮盘大乱斗
    if (this.cfg.training) this.ms.timeLeft = 99999;   // 第 133 批：训练场不计时结束
    // 大战场：三方出生点（蓝=spawns.a / 红=spawns.b / 黄=围绕据点外围生成）；装甲模式：两阵营仅 A/B 基地（第 183 批 6v6）
    if (mode === 'war' || mode === 'armor') {
      const wp = [];
      if (mode === 'war') {
        const nW = 8;
        for (let k = 0; k < nW; k++) {
          const h = map.hpSpots[k % map.hpSpots.length];
          const ang = k * 0.785 + rnd(0, 0.5), rr = 5.2 + rnd(0, 1.4);
          const c = map.nav.nearestOpen(h.x + Math.cos(ang) * rr, h.z + Math.sin(ang) * rr);
          wp.push(c);
        }
      }
      this.ms.warSpawns = { 0: map.spawns.a, 1: map.spawns.b, 2: wp };
    }
    // 玩家
    const player = this.player = new Player(this, {});
    player.team = 0; player.isAlive = true;
    // 第 40 批：同步玩家真实等级 / 军衔 / 段位（排位 HUD、头顶牌、记分板与回放统一展示）
    {
      const pri = (G.rankInfo ? G.rankInfo() : { rank: 1, name: rankNameOf(1) });
      const pti = tierOf(G.S.rp || 0);
      player.level = pri.rank || 1; player.rankIdx = pri.rank || 1; player.rankName = pri.name || rankNameOf(player.rankIdx);
      player.tierLabel = this.cfg.ranked ? pti.label : ''; player.tierColor = this.cfg.ranked ? pti.color : ''; player.tierIdx = this.cfg.ranked ? pti.idx : -1; player.rp = Math.round(G.S.rp || 0);
    }
    this.actors.push(player);
    let primary = G.S.loadout.primary, secondary = G.S.loadout.secondary;
    if (!WMAP[primary] || !G.weaponUnlocked(WMAP[primary])) primary = 'm4a1';
    if (!WMAP[secondary] || !G.weaponUnlocked(WMAP[secondary])) secondary = 'glock';
    // 第 25 批：狙击对决 —— 玩家可选背包里的「狙击枪」或「射手步枪」，另一把自动补为狙击枪
    const _isSniperCls = id => !!(WMAP[id] && (WMAP[id].cls === '狙击枪' || WMAP[id].cls === '射手步枪'));
    if (mode === 'sniper') {
      if (!_isSniperCls(primary)) primary = 'awm';
      if (!_isSniperCls(secondary) || secondary === primary) secondary = (primary === 'barrett' ? 'awm' : 'barrett');
    } else if (mode === 'gg') { primary = MODE_WEAPON.gg[0]; secondary = 'glock'; }
    else if (mode === 'melee') { primary = 'knife'; secondary = 'knife'; }   // 第 87 批：近战对决初始占位，下方统一换成随机近战
    else if (mode === 'pistol') { const _pist = (WMAP[secondary] && WMAP[secondary].cls === '手枪') ? secondary : 'glock'; primary = _pist; secondary = _pist; }   // 第 88 批：手枪对决 —— 主副同为自己背包里的手枪（默认格洛克）
    else if (mode === 'shotgun') { const _sg = (WMAP[primary] && WMAP[primary].cls === '霰弹枪') ? primary : choice(MODE_WEAPON.shotgun); primary = _sg; secondary = _sg; this._shotgunInitId = _sg; }   // 第 94 批：霰弹对决 —— 玩家优先背包霰弹枪，否则随机霰弹枪
    else if (mode === 'roulette') { const _rw = this.rouletteStage(0).wid; primary = _rw; secondary = _rw; }   // 第 104 批：轮盘大乱斗首阶段武器
    // 第 113 批：爆破组独立 5 号火箭筒槽（狙击/手枪/军备/近战/霰弹/轮盘等限制模式不带）
    this.ggFair = (mode === 'gg' || mode === 'melee' || mode === 'shotgun' || mode === 'roulette');
    let _rocket = (G.S.loadout.rocket && WMAP[G.S.loadout.rocket] && WMAP[G.S.loadout.rocket].cls === '火箭筒') ? G.S.loadout.rocket : '';
    if (!_rocket || _rocket === primary || ['gg','melee','shotgun','roulette','pistol','sniper'].indexOf(mode) >= 0) _rocket = '';
    if (_rocket && !G.weaponUnlocked(WMAP[_rocket])) _rocket = 'panzerfaust';
    player.setLoadout(primary, secondary, G.S.loadout.melee, _rocket);
    this.noHex = true;   // 第 113 批：全部模式永久禁用（旧机制系统已删除）
    if (this.ggFair) {
      player.setSlotAtts(0, []); player.setSlotAtts(1, []);
      player.setSlotOptic(0, this.ggOptic(primary));
      player.setSlotOptic(1, this.ggOptic(secondary));
    } else {
      // 第 56 批：枪械改装 —— 读取玩家在大厅「枪械改装」板块保存的六大槽位配件与瞄准镜（背包不再改配件）
      player.setSlotAtts(0, G.gunsmithAtts(primary));
      player.setSlotAtts(1, G.gunsmithAtts(secondary));
      player.setSlotOptic(0, G.gunsmithOptic(primary));
      player.setSlotOptic(1, G.gunsmithOptic(secondary));
      if (_rocket) {
        player.setSlotAtts(3, G.gunsmithAtts(_rocket));
        player.setSlotOptic(3, G.gunsmithOptic(_rocket));
      }
    }
    this.startAtts = { main: player.slotAtts[0].slice(), sub: player.slotAtts[1].slice() };
    this.startOptics = { main: player.slotOptics[0], sub: player.slotOptics[1], mainName: (player.slotW[0] && player.slotW[0].opticName) || '机瞄', subName: (player.slotW[1] && player.slotW[1].opticName) || '机瞄' };
    player.lethal = G.S.loadout.lethal; player.tactical = G.S.loadout.tactical;
    player.autoPath = !!G.S.settings.autoPath; player.autoBattle = !!G.S.settings.autoBattle; player.smart = !!G.S.settings.smart;
    player.smartAdsEn = !!G.S.settings.smartADS; player.smartFireEn = !!G.S.settings.smartFire;
    player.lethalKind = player.lethal;
    player.streaksReady = []; player.kills = 0; player.deaths = 0; player.assists = 0; player.score = 0; player.headshots = 0; player.streak = 0; player.ggLevel = 0;
    player.vehicle = null;
    // 第 7/113 批：技能禁用模式标记 + 局外养成初始化（旧机制已删除）
    this.noSkills = G.skillsOff(mode);
    player.lootHp = 0; player._airJumps = 0;
    player.slideT = 0; player.slideCd = 0; player._slideVis = 0; player.slideDX = 0; player.slideDZ = -1; player._slideFxT = 0;
    player.mods = G.baseMods(); player.recalcMods();
    // 第 113 批：所有模式统一 100 生命（删除旧机制 / 护甲加血后恢复标准生命值）
    player.lootHp = 0; player.maxHp = 100; player.hp = 100;
    if (this.ggFair) {
      // 第 25 批：军备竞赛统一规则 —— 玩家同样不带局外养成 / 被动 / 护甲加成，双方纯拼 20 级固定武器阶梯
      player.perks = []; player.mods = G.baseMods(); player.maxHp = 100; player.hp = 100; player.lootHp = 0;
      player.equipSlot(0, primary, [], this.ggOptic(primary)); player.equipSlot(1, secondary, [], this.ggOptic(secondary));
      if (player.slot !== 0) player.equipSlot(player.slot, player.slots[player.slot], [], this.ggOptic(player.slots[player.slot]));
      let _mainOptic = this.ggOptic(primary), _mainName = (OPTICS[_mainOptic] || {}).name || '机瞄';
      if (mode === 'melee') {
        // 第 87 批：近战对决 —— 三槽统一随机近战武器（每局随机，复活再随机）
        const _mw = choice(MODE_WEAPON.melee);
        player.equipSlot(0, _mw, [], 'iron'); player.equipSlot(1, _mw, [], 'iron'); player.equipSlot(2, _mw, [], 'iron');
        player.slot = 0; player.pendingSlot = -1; player.applySlot(0);
        _mainOptic = 'iron'; _mainName = '近战 · ' + ((WMAP[_mw] || {}).name || '随机近战');
        this._meleeInitId = _mw;
      } else if (mode === 'shotgun') {
        // 第 94 批：霰弹对决 —— 三槽统一霰弹枪（玩家优先背包主武器中的霰弹，否则随机），无配件/无被动/100 生命
        const _sg = primary;
        player.equipSlot(0, _sg, [], 'iron'); player.equipSlot(1, _sg, [], 'iron'); player.equipSlot(2, _sg, [], 'iron');
        player.slot = 0; player.pendingSlot = -1; player.applySlot(0);
        _mainOptic = 'iron'; _mainName = '霰弹 · ' + ((WMAP[_sg] || {}).name || '霰弹枪');
      } else if (mode === 'roulette') {
        // 第 104 批：轮盘大乱斗首阶段 —— 三槽统一当前轮盘武器，无配件 / 无被动 / 100 生命
        const _rs = this.rouletteStage(0), _rw = _rs.wid;
        player.equipSlot(0, _rw, [], this.ggOptic(_rw)); player.equipSlot(1, _rw, [], this.ggOptic(_rw)); player.equipSlot(2, _rw, [], this.ggOptic(_rw));
        player.slot = 0; player.pendingSlot = -1; player.applySlot(0);
        _mainOptic = this.ggOptic(_rw); _mainName = _rs.catName + ' · ' + ((WMAP[_rw] || {}).name || _rw);
        this.startRouletteInitId = _rw;
      }
      this.startAtts = { main: [], sub: [] };
      this.startOptics = { main: _mainOptic, sub: _mainOptic, mainName: _mainName, subName: _mainName };
    }
    player.snapshotOwnLoadout(true);   // 第 43/113 批：记录玩家自有主/副/近战/火箭筒配装（含配件与瞄具），拾取武器阵亡后恢复它
    this.startHex = null;
    this.lastStreakUse = -99; this.lastAutoStreak = -99;
    // 第 26 批：技能节奏锁（玩家个人冷却 + 全场公共锁），每局重置
    this.skillLockUntil = 0; this.globalSkillUntil = 0;
    // 名单 & 人机（每场重新随机昵称，同一场内绝不重名）
    // 第 135 批：训练场默认不生成任何人机（空白训练场，仅玩家本人；需要陪练时在暂停面板手动添加）
    let roster = this.rollRoster(this.cfg, true);
    if (this.cfg.training) roster = { allies: [], foes: [], third: [] };
    const _mixCounts = { 0: roster.allies ? roster.allies.length : 0, 1: roster.foes ? roster.foes.length : 0, 2: roster.third ? roster.third.length : 0 };
    const _mixQ = {};
    const _takeMix = team => { if (!_mixQ[team]) _mixQ[team] = (G.mixDiffBag ? G.mixDiffBag(_mixCounts[team] || 1) : DIFFS.map(x => Object.assign({}, x))); return _mixQ[team].pop() || choice(DIFFS); };
    const mk = (prof, team, skill) => {
      let sk = this.mixDiff ? _takeMix(team) : (skill || diff);
      // 第 14/102 批：排位「段位加成」—— 敌方（含大战场赤焰 / 沙暴）命中、反应、转向、视野随段位提升
      if (this.rankBonus > 0 && team !== 0) {
        const rb = this.rankBonus;
        sk = Object.assign({}, sk, { acc: Math.max(0.3, sk.acc * (1 - rb)), react: Math.max(0.08, sk.react * (1 - rb * 0.7)), turn: sk.turn * (1 + rb * 0.4), vision: sk.vision * (1 + rb * 0.2) });
      }
      const _bcfg = { name: prof.name, lang: prof.lang, card: prof.card, team, gender: prof.gender, outfit: prof.outfit, level: prof.level, rankIdx: prof.rankIdx, tierLabel: prof.tierLabel, tierColor: prof.tierColor, tierIdx: prof.tierIdx, rp: prof.rp, weapon: prof.weapon, feelPref: prof.feelPref, skill: sk };
      // 第 59 批：生存模式敌人默认枪皮肤（skin:null）；智能队友随机皮肤 / 随机角色
      if (this.mode === 'surv') _bcfg.skin = (team === 0) ? undefined : null;
      const b = new Actor(this, _bcfg);
      if (this.ggFair) {
        // 第 25/113 批：统一规则模式人机不带随机强化 / 被动 / 配件 / 技能
        b.perks = []; b.mods = G.baseMods(); b.metaLv = null; b.maxHp = 100; b.hp = 100; b.botSkills = null;
        b.atts = []; b.optic = this.ggOptic(prof.weapon); b.setWeapon(prof.weapon, [], this.ggOptic(prof.weapon));
      } else {
        // 第 114 批：随机强化养成已删除，人机不再获得局外强化
        // 第 9 批：人机被动 4 件套的开局加成（军需官 +25 生命 / 弹匣 +15%）
        try { b.applyPerkInit(); } catch (e) { }
        // 第 113 批：人机每局随机枪械技能（botSkills 已在 Actor 构造时生成），所有模式统一 100 生命
        b.lootHp = 0; b.maxHp = 100; b.hp = 100;
      }
      if (this.mode === 'roulette') { const _rs0 = this.rouletteStage(0); b.perks = []; b.mods = G.baseMods(); b.metaLv = null; b.maxHp = 100; b.hp = 100; b.lootHp = 0; b.setWeapon(_rs0.wid, [], this.ggOptic(_rs0.wid)); }   // 第 104 批：轮盘大乱斗全员首阶段统一武器
      try { b.markOwnWeapon(); } catch (e) { }   // 第 43 批：记录人机自有武器（拾取武器阵亡后恢复）
      this.actors.push(b);
      // 第 19 批：LOD 距离阈值 —— 大兵团/装甲大战 20m 起切换单网格低模，常规 8 人局 28m；第 183 批：装甲 12 人仍按大战场 LOD 处理
      this.lodDist2Base = (this.actors.length >= 16 || this.mode === 'war' || this.mode === 'armor') ? 624 : 784;   // 第 75 批：大兵团/装甲战 20m→25m 才切低模，减少远处角色变成暗色剪影
      this.applyLodTier();
      return b;
    };
    this._trainMk = this.cfg.training ? mk : null;   // 第 135 批：训练场「暂停添加人机」复用同一套人机构建器
    if (mode === 'surv') {
      // 第 59 批：生存模式 —— 1 名智能 AI 队友（随机角色 / 随机枪皮肤，可用技能、连杀与投掷物）
      roster.allies.forEach((prof) => { const b = mk(prof, 0, DIFFS[clamp(diffIdx + 1, 0, 3)]); b.isSurvAlly = true; this.survAlly = b; });
    }
    else if (mode === 'guard') {
      // 第 154 批：PVE 合作守卫战 —— 3 名智能 AI 队友与玩家并肩守卫基地，可用技能 / 连杀
      roster.allies.forEach((prof) => { const b = mk(prof, 0, DIFFS[clamp(diffIdx + (Math.random() < 0.5 ? 0 : 1), 0, 3)]); b.isGuardAlly = true; });
    }
    else if (this.ffa) {
      // 个人战：散布在各出生点
      const pool = map.spawns.a.concat(map.spawns.b).slice();
      for (let i = pool.length - 1; i > 0; i--) { const j = rndInt(0, i); const t = pool[i]; pool[i] = pool[j]; pool[j] = t; }
      roster.foes.forEach((prof, i) => { const b = mk(prof, 1, diff); b.spawnIdx = i; });
    } else if (mode === 'war' || mode === 'armor') {
      // 大战场 / 装甲模式：蓝隼（大战场 8 人 / 装甲 6 人含玩家）/ 赤焰（大战场 8 人 / 装甲 6 人）；大战场另有沙暴三方混战
      roster.allies.forEach((prof) => { mk(prof, 0, DIFFS[clamp(diffIdx + (Math.random() < 0.5 ? 0 : 1), 0, 3)]); });
      roster.foes.forEach((prof) => { mk(prof, 1, diff); });
      (roster.third || []).forEach((prof) => { mk(prof, 2, DIFFS[clamp(diffIdx + rndInt(-1, 0), 0, 3)]); });
    } else {
      roster.allies.forEach((prof) => { const b = mk(prof, 0, DIFFS[clamp(diffIdx + (Math.random() < 0.5 ? 0 : 1), 0, 3)]); });
      roster.foes.forEach((prof) => { mk(prof, 1, diff); });
    }
    // 初始出生
    if (mode === 'surv') {
      const sp = map.spawns.a[0], sp2 = map.spawns.a[1] || { x: sp.x + 2.4, z: sp.z };
      player.respawnFull(sp.x, sp.z, dirToYaw(-sp.x, -sp.z));
      if (this.survAlly) { this.survAlly.respawnAt(sp2.x, sp2.z, dirToYaw(-sp.x, -sp.z)); this.survAlly.spawnProtect = 3; }
      this.ms.phase = 'inter'; this.ms.interT = 3.2;
      G.UI.banner('生存模式 · 坚守阵地', '❤ 玩家复活 5 次 · 队友复活 5 次 · 每波肃清后投放武器与补给箱');
    } else if (mode === 'guard') {
      // 第 154 批：PVE 合作守卫战 —— 基地中央布防，3 名 AI 队友环绕基地出生
      const gd = this.ms.guard;
      player.respawnFull(gd.baseX + 2.2, gd.baseZ + 2.0, dirToYaw(-gd.baseX, -gd.baseZ));
      let ai = 0;
      for (const a of this.actors) {
        if (a.isPlayer) continue;
        const ang = 2.4 + (ai++) * 2.05, rr = 3.6 + (ai % 2) * 0.8;
        a.respawnAt(gd.baseX + Math.cos(ang) * rr, gd.baseZ + Math.sin(ang) * rr, dirToYaw(gd.baseX - a.pos.x, gd.baseZ - a.pos.z));
        a.spawnProtect = 3;
      }
      this.buildGuardBaseView();
      this.spawnGuardVehicle('jeep', gd.baseX + 6.5, gd.baseZ + 4.5, dirToYaw(-gd.baseX, -gd.baseZ), 0, false);
      this.spawnGuardVehicle('tank', gd.baseX - 7.5, gd.baseZ + 5.5, dirToYaw(gd.baseX, -gd.baseZ), 0, false);
      G.UI.banner('PVE 合作守卫战', '与 3 名 AI 队友守卫基地 · 抵御 15 波敌军 · 第 5 / 10 / 15 波坦克 / 直升机 Boss');
    } else if (this.ffa) {
      const pool = map.spawns.a.concat(map.spawns.b);
      const shuffled = [];
      for (let i = 0; i < pool.length; i++) shuffled.push(pool[i]);
      for (let i = shuffled.length - 1; i > 0; i--) { const j = rndInt(0, i); const t = shuffled[i]; shuffled[i] = shuffled[j]; shuffled[j] = t; }
      let bi = 0;
      this.actors.forEach(a => {
        const sp = shuffled[bi % shuffled.length]; bi++;
        const yaw = dirToYaw(-sp.x + rnd(-4, 4), -sp.z + rnd(-4, 4));
        if (a.isPlayer) a.respawnFull(sp.x, sp.z, yaw); else a.respawnAt(sp.x, sp.z, yaw);
      });
    } else if (mode === 'war' || mode === 'armor') {
      const pools = this.ms.warSpawns, idx = { 0: 0, 1: 0, 2: 0 };
      this.actors.forEach(a => {
        const pool = pools[a.team] || pools[0];
        const sp = pool[(idx[a.team]++) % pool.length];
        const yaw = dirToYaw(-sp.x + rnd(-4, 4), -sp.z + rnd(-4, 4));
        if (a.isPlayer) a.respawnFull(sp.x, sp.z, yaw); else a.respawnAt(sp.x + rnd(-0.5, 0.5), sp.z + rnd(-0.5, 0.5), yaw);
      });
    } else if (mode === 'sd') {
      this.setupSD();
    } else {
      const A = map.spawns.a, B = map.spawns.b;
      let ai = 0, fi = 0;
      this.actors.forEach(a => {
        const sp = a.team === 0 ? A[(ai++) % A.length] : B[(fi++) % B.length];
        const yaw = dirToYaw(-sp.x, -sp.z);
        if (a.isPlayer) a.respawnFull(sp.x + rnd(-0.6, 0.6), sp.z + rnd(-0.6, 0.6), yaw); else a.respawnAt(sp.x + rnd(-1.2, 1.2), sp.z + rnd(-1.2, 1.2), yaw);
      });
    }
    // 视模
    this.buildViewmodel();
    // 据点 / 炸弹点展示
    if (mode === 'dom') this.buildDomZones();
    if (mode === 'war') this.buildWarZones();   // 第 128 批：大战场三方据点（A~E）
    if (mode === 'koth') this.buildKothZone();
    if (mode === 'sd') this.buildSiteMarkers();
    if (mode === 'war' || mode === 'armor') this.initLoot();
    if (mode === 'armor') this.initVehicles();   // 第 15 批：装甲模式生成 10 处载具停机坪与 10 辆可驾驶载具
    // 开局喊话：最多 4 名人机依次发言（间隔 2.8s，避免刷屏）
    {
      const sp = this.actors.filter(a => a.isBot).sort(() => Math.random() - 0.5).slice(0, 4);
      sp.forEach((a, i) => this.queueChat(a, 'start', 1.2 + i * 2.8 + rnd(0, 0.4)));
    }
    // 难度提示
    G.UI.showScreen('hud');
    G.UI.onBattleStart();
    {
      const w0 = player.slotW[0], w1 = player.slotW[1];
      const fmtGs = w => w ? ((w.attName ? w.attName : '原厂') + '（' + (w.opticName || '机瞄') + '）') : '—';
      if (this.ggFair) {
        const _fairTip = this.mode === 'gg' ? '⚔ 军备竞赛统一规则 → 固定武器 · 固定瞄具 · 禁用一切配件与强化' : this.mode === 'roulette' ? '🎡 轮盘大乱斗 → 每 20 秒全员同步换同一把随机武器 · 100 生命 · 禁技能/被动/配件' : (this.mode === 'shotgun' ? '🔫 霰弹对决统一规则 → 仅霰弹枪 · 100 生命 · 禁用技能/被动' : '🔪 近战对决统一规则 → 随机近战 · 无养成/被动/配件');
        setTimeout(() => { try { G.UI.toast(_fairTip); } catch (e) {} }, 2900);
      } else {
        const w3 = player.slotW[3];
        const gsTxt = '🔧 本局改装 → 主武器：' + (w0 && w0.name ? w0.name : '') + ' · ' + fmtGs(w0) + '　副武器：' + (w1 && w1.name ? w1.name : '') + ' · ' + fmtGs(w1) + (w3 ? '　5号火箭筒：' + w3.name + ' · ' + fmtGs(w3) : '');
        setTimeout(() => { try { G.UI.toast(gsTxt); } catch (e) {} }, 2900);
      }
    }
    this.setupBattleFx();   // 第 66 批：战斗光照 / 太阳光晕 / 实时阴影初始化
    this.applyWeather(this.cfg.weather || 'clear');   // 第 151 批：应用本局动态天气（雨 / 雪 / 雾 / 黑夜）
    this.camSnap = true;
  },
  buildViewmodel() {
    if (this.viewRoot) { try { if (G.disposeViewmodel) G.disposeViewmodel(this.viewRoot); } catch (e) { } this.camera.remove(this.viewRoot); this.viewRoot = null; }
    const p = this.player, w = p.wdef;
    // 第 16 批：优先使用玩家在背包为该武器装备的皮肤（100 款像素皮肤），未装备则原厂涂装（按品质着色点缀）
    const skin = (G.equippedGunSkin && G.equippedGunSkin(p.weapon)) || (w.rarity !== 'common' ? parseInt(RARITY[w.rarity].slice(1), 16) : undefined);
    const vm = buildViewmodel(p.weapon, skin, w.optic, w.atts);
    this.viewWeaponId = p.weapon;
    this.camera.add(vm); this.viewRoot = vm;
    // 第 24 批：第一人称丢雷手模（右手 + 手雷 + 拉环）—— 长按 G 握雷蓄力、松开 G 甩臂抛出
    if (!this._nadeHand) {
      const nh = new THREE.Group();
      const armM = new THREE.Mesh(UNIT_BOX, new THREE.MeshLambertMaterial({ color: 0x2c343e }));
      armM.scale.set(0.085, 0.085, 0.32); armM.position.set(0.02, -0.05, 0.17); nh.add(armM);
      // 第 193 批：丢雷手模补齐肘垫 + 上臂（原来只有一截小臂，甩手时在半空截断）
      const nadeArmDk = new THREE.MeshLambertMaterial({ color: 0x232c34 });
      const nadeElbow = new THREE.Mesh(UNIT_BOX, nadeArmDk); nadeElbow.scale.set(0.10, 0.10, 0.105); nadeElbow.position.set(0.022, -0.086, 0.325); nadeElbow.rotation.x = 0.25; nadeElbow.userData.elbow = true; nh.add(nadeElbow);
      const nadeUp = new THREE.Mesh(UNIT_BOX, new THREE.MeshLambertMaterial({ color: 0x2c343e })); nadeUp.scale.set(0.104, 0.104, 0.56); nadeUp.position.set(0.048, -0.205, 0.565); nadeUp.rotation.set(0.42, 0, -0.08); nadeUp.userData.armUpper = true; nh.add(nadeUp);
      const glove = new THREE.Mesh(UNIT_BOX, new THREE.MeshLambertMaterial({ color: 0x1a2026 }));
      glove.scale.set(0.095, 0.1, 0.11); glove.position.set(0, -0.005, 0.02); nh.add(glove);
      const body = new THREE.Mesh(UNIT_SPH, new THREE.MeshLambertMaterial({ color: 0x3f4a2a }));
      body.scale.setScalar(0.078); body.position.set(0, 0.035, -0.055); nh.add(body);
      const cap = new THREE.Mesh(UNIT_CYL, new THREE.MeshLambertMaterial({ color: 0xd7b24a }));
      cap.scale.set(0.03, 0.022, 0.03); cap.position.set(0, 0.12, -0.055); nh.add(cap);
      const pin = new THREE.Mesh(UNIT_CYL, new THREE.MeshLambertMaterial({ color: 0xc8d2dc }));
      pin.scale.set(0.012, 0.06, 0.012); pin.position.set(0.045, 0.13, -0.055); pin.rotation.z = 0.9; nh.add(pin);
      nh.visible = false; nh.renderOrder = 5;
      nh.userData.body = body; nh.userData.cap = cap; nh.userData.pin = pin;
      this._nadeHand = nh; this.camera.add(nh);
    }
    // 第 31 批：第一人称打针真实动作 —— 左臂卷袖露出上臂（含注射贴/针眼），右手握针管跨过来把针头扎进上臂再推注
    if (!this._medArm) {
      const ag = new THREE.Group();
      const skinM = new THREE.MeshLambertMaterial({ color: 0xe4b08c });
      const skinM2 = new THREE.MeshLambertMaterial({ color: 0xc98f6e });
      const sleeveM = new THREE.MeshLambertMaterial({ color: 0x34424f });
      const cuffM = new THREE.MeshLambertMaterial({ color: 0x53697c });
      const redM = new THREE.MeshBasicMaterial({ color: 0xd8343e });   // 第 87 批：去掉注射贴（白色圆贴 + 红十字），只保留针眼红点
      const addSeg = (a, b, r, mat) => {
        const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], len = Math.hypot(dx, dy, dz) || 0.001;
        const m = new THREE.Mesh(UNIT_CYL, mat); m.scale.set(r * 2, len, r * 2);
        m.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
        m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx / len, dy / len, dz / len));
        ag.add(m); return m;
      };
      const E = [-0.125, -0.165, 0.02], S = [0.115, 0.155, -0.02], F = [-0.36, -0.47, 0.12];
      const dirU = [S[0] - E[0], S[1] - E[1], S[2] - E[2]];
      const midA = [E[0] + dirU[0] * 0.40, E[1] + dirU[1] * 0.40, E[2] + dirU[2] * 0.40];
      const midB = [E[0] + dirU[0] * 0.46, E[1] + dirU[1] * 0.46, E[2] + dirU[2] * 0.46];
      addSeg(E, S, 0.062, skinM);                              // 裸露上臂（皮肤）
      addSeg(E, F, 0.074, sleeveM);                            // 卷起的袖子（前臂方向）
      addSeg(E, midA, 0.082, sleeveM);                         // 袖口布料
      addSeg(midA, midB, 0.091, cuffM);                        // 卷起的厚袖口
      const bicep = new THREE.Mesh(UNIT_SPH, skinM); bicep.scale.set(0.148, 0.172, 0.15); bicep.position.set(-0.006, -0.004, 0.014); ag.add(bicep);
      const shade = new THREE.Mesh(UNIT_SPH, skinM2); shade.scale.set(0.09, 0.12, 0.11); shade.position.set(-0.045, -0.03, -0.005); ag.add(shade);
      // 第 87 批：删除上臂的白色圆贴与红色加号，只保留扎针后的针眼红点（随推注显示）
      const dot = new THREE.Mesh(UNIT_SPH, redM); dot.scale.setScalar(0.014); dot.position.set(0, 0, 0.083); dot.visible = false; ag.add(dot);
      ag.visible = false; ag.position.set(-0.215, -0.19, -0.545); ag.renderOrder = 6;
      ag.userData.siteDot = dot;
      this._medArm = ag; this.camera.add(ag);
    }
    if (!this._medHand) {
      const mh = new THREE.Group();
      const sleeveM = new THREE.MeshLambertMaterial({ color: 0x34424f });
      const cuffM = new THREE.MeshLambertMaterial({ color: 0x53697c });
      const gloveM = new THREE.MeshLambertMaterial({ color: 0x1a2026 });
      const armM = new THREE.Mesh(UNIT_BOX, sleeveM);
      armM.scale.set(0.078, 0.078, 0.34); armM.position.set(0.04, -0.075, 0.19); mh.add(armM);
      // 第 193 批：打针持针手模补齐肘垫 + 上臂（原来只有一截小臂悬空）
      const medArmDk = new THREE.MeshLambertMaterial({ color: 0x232c34 });
      const medElbow = new THREE.Mesh(UNIT_BOX, medArmDk); medElbow.scale.set(0.092, 0.092, 0.105); medElbow.position.set(0.042, -0.110, 0.355); medElbow.rotation.x = 0.25; medElbow.userData.elbow = true; mh.add(medElbow);
      const medUp = new THREE.Mesh(UNIT_BOX, sleeveM); medUp.scale.set(0.094, 0.094, 0.58); medUp.position.set(0.066, -0.224, 0.605); medUp.rotation.set(0.42, 0, -0.08); medUp.userData.armUpper = true; mh.add(medUp);
      const cuff = new THREE.Mesh(UNIT_BOX, cuffM); cuff.scale.set(0.10, 0.10, 0.055); cuff.position.set(0.012, -0.03, 0.05); mh.add(cuff);
      const glove = new THREE.Mesh(UNIT_BOX, gloveM);
      glove.scale.set(0.098, 0.104, 0.115); glove.position.set(0, -0.002, 0.012); mh.add(glove);
      // 手指环握针管 + 拇指压在推杆上
      const f1 = new THREE.Mesh(UNIT_BOX, gloveM); f1.scale.set(0.094, 0.032, 0.038); f1.position.set(0, 0.052, -0.025); mh.add(f1);
      const f2 = new THREE.Mesh(UNIT_BOX, gloveM); f2.scale.set(0.09, 0.032, 0.038); f2.position.set(0, 0.046, -0.072); mh.add(f2);
      const th = new THREE.Mesh(UNIT_BOX, gloveM); th.scale.set(0.034, 0.062, 0.07); th.position.set(0.042, 0.048, 0.035); mh.add(th);
      const barrel = new THREE.Mesh(UNIT_CYL, new THREE.MeshLambertMaterial({ color: 0x9fe6ff }));
      barrel.rotation.x = Math.PI / 2; barrel.scale.set(0.058, 0.215, 0.058); barrel.position.set(0, 0.02, -0.08); mh.add(barrel);
      const barrel2 = new THREE.Mesh(UNIT_CYL, new THREE.MeshLambertMaterial({ color: 0xd8f4ff }));
      barrel2.rotation.x = Math.PI / 2; barrel2.scale.set(0.062, 0.026, 0.062); barrel2.position.set(0, 0.02, 0.022); mh.add(barrel2);
      const medLiquid = new THREE.Mesh(UNIT_CYL, new THREE.MeshLambertMaterial({ color: 0x45e6a2, emissive: 0x1a8a5a, emissiveIntensity: 0.5 }));
      medLiquid.rotation.x = Math.PI / 2; medLiquid.scale.set(0.04, 0.15, 0.04); medLiquid.position.set(0, 0.02, -0.11); mh.add(medLiquid);
      const needleHub = new THREE.Mesh(UNIT_CYL, new THREE.MeshLambertMaterial({ color: 0x7a8a98 }));
      needleHub.rotation.x = Math.PI / 2; needleHub.scale.set(0.03, 0.035, 0.03); needleHub.position.set(0, 0.02, -0.20); mh.add(needleHub);
      const needle = new THREE.Mesh(UNIT_CYL, new THREE.MeshLambertMaterial({ color: 0xf2fbff }));
      needle.rotation.x = Math.PI / 2; needle.scale.set(0.011, 0.17, 0.011); needle.position.set(0, 0.02, -0.275); mh.add(needle);
      const rod = new THREE.Mesh(UNIT_BOX, new THREE.MeshLambertMaterial({ color: 0x9fb2c2 }));
      rod.scale.set(0.028, 0.028, 0.12); rod.position.set(0, 0.02, 0.065); mh.add(rod);
      const plunger = new THREE.Mesh(UNIT_BOX, new THREE.MeshLambertMaterial({ color: 0xff7a6a }));
      plunger.scale.set(0.08, 0.088, 0.036); plunger.position.set(0, 0.02, 0.105); mh.add(plunger);
      mh.visible = false; mh.renderOrder = 7; mh.scale.setScalar(0.48);
      mh.userData.plunger = plunger; mh.userData.rod = rod; mh.userData.liquid = medLiquid; mh.userData.barrel = barrel;
      this._medHand = mh; this.camera.add(mh);
    }
    if (this._medHand) this._medHand.visible = false;
    if (this._medArm) this._medArm.visible = false;
    if (!this.scene.children.includes(this.camera)) this.scene.add(this.camera);
    // 第三人称：同步玩家自身模型（武器 / 瞄具变化时重建）
    if (G.S.settings.thirdPerson && p.ensureMesh) {
      p.ensureMesh();
      const key = p.weapon + '|' + (w.optic || '') + '|' + (w.attName || '') + '|' + (p.gender || '') + '|' + (p.outfit || 0) + '|' + ((G.equippedGunSkin && G.equippedGunSkin(p.weapon)) || '');
      if (p._meshKey && p._meshKey !== key) p.rebuildMesh();
      p._meshKey = key;
      if (p.mesh) { p.mesh.visible = false; vm.visible = false; }
    }
  },

  /* ============================ 第 129 批：游戏内键盘锁定（屏蔽浏览器 / Windows 快捷键） ============================ */
  lockGameKeys() {
    if (this.isTouch) return;
    try {
      if (navigator.keyboard && navigator.keyboard.lock) {
        const pr = navigator.keyboard.lock();   // 全键锁定：全屏下可吞掉 Alt+Tab / Ctrl+W 等系统 / 浏览器保留组合；失败静默降级
        if (pr && pr.then) pr.then(() => { this._kbLocked = true; }).catch(() => { this._kbLocked = false; });
        else this._kbLocked = true;
      }
    } catch (e) { this._kbLocked = false; }
  },
  unlockGameKeys() {
    try { if (navigator.keyboard && navigator.keyboard.unlock) navigator.keyboard.unlock(); } catch (e) {}
    this._kbLocked = false;
  },

  /* ============================ 输入 ============================ */
  bindInput() {
    const cv = this.canvas;
    window.addEventListener('keydown', e => {
      if (this.state !== 'battle') return;
      const ui0 = G.UI;
      if (ui0 && ui0.chatTyping) return;   // 第 32 批：聊天输入中，键盘只给输入框，不触发移动 / 开火 / 技能
      const kc = G.keyCanon ? G.keyCanon(e.code) : e.code;   // 第 133 批：自定义键位 → 规范键码
      // 第 129 批：游戏内吞掉按键默认行为 —— 防止 Alt/Ctrl/Win 组合、F1~F12、Tab 切焦点、空格 / 方向键滚动、/ 与 ' 快速查找等触发浏览器 / Windows 快捷键
      {
        const _ae = document.activeElement || null, _tag = _ae && _ae.tagName ? _ae.tagName : '';
        if (_tag !== 'INPUT' && _tag !== 'TEXTAREA' && !(_ae && _ae.isContentEditable)) e.preventDefault();
      }
      this.keys[kc] = true;
      const p = this.player;
      const ui = G.UI;
      if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(kc)) e.preventDefault();
      // // 第 100 批：~ 配装组选择界面打开时，1–4 数字键直接选择对应配装组
      if (ui && ui.modalOpen && ui.groupPickerOpen && /^(Digit|Numpad)[1-4]$/.test(kc)) {
        e.preventDefault(); if (!e.repeat && ui.chooseBattleGroupByIndex) ui.chooseBattleGroupByIndex(parseInt(kc.slice(-1), 10) - 1); return;
      }
      // 第 12 批：记分板改为「长按 Tab 显示、松开立即消失」——纯覆盖层，不暂停、不弹鼠标
      if (kc === 'Tab') { if (ui && !ui.modalOpen) { if (!e.repeat) ui.boardDown(); } return; }
      // 第 32 批：J 呼出（团队）聊天、K 呼出（全部）聊天；不暂停游戏，输入时自动释放鼠标
      if (kc === 'KeyJ' || kc === 'KeyK') {
        e.preventDefault();
        if (!e.repeat && ui && !ui.modalOpen) ui.openChatInput(kc === 'KeyJ' ? 'team' : 'all');
        return;
      }
      if (e.repeat) return;
      // 第 111/121/142 批：F1 无人侦察机/反侦察机/电磁脉冲、F2 哨戒机枪/重型喷火器/蜂群无人机、F3 空中直升机支援/天基激光炮/迫击炮/炮火/空袭（3/5/7/9 连杀起解锁）
      if (kc === 'F1' || kc === 'F2' || kc === 'F3') {
        e.preventDefault();
        if (!p || this.paused || this.playerLocked || p.vehicle || !p.alive) return;
        this.useStreak(false, kc); return;
      }
      // 第 100 批：按 ~（Backquote）打开「配装组选择」界面（只显示配装组，不显示所有武器）；再次按 ~ 或 Esc 关闭
      // 旧版直接循环切换的 cycleLoadoutGroup 保留作为底层逻辑，实际由选择界面直接指定某一组（自由选择，无需循环）
      if (kc === 'Backquote' || e.key === '~' || e.key === '`') {
        e.preventDefault();
        if (ui && ui.modalOpen) {
          if (ui.groupPickerOpen) ui.closeModal();   // 再按 ~ 关闭配装组界面（不误关暂停等其他弹窗）
          return;
        }
        if (ui && ui.openLoadoutGroupPicker) ui.openLoadoutGroupPicker();
        else this.cycleLoadoutGroup();
        return;
      }
      if (kc === 'Space') this.input.jump = true;
      if (kc === 'Escape' && ui && ui.modalOpen) { ui.closeModal(); return; }
      if (!p || this.paused) return;
      if (kc === 'KeyR' && !this.playerLocked && p.alive) { if (p.mag < p.wdef.mag && !p.reloading) p.startReload(); }
      // 第 92 批：载具内 1/2/3 切换载具武器槽（坦克/步战车：1 主炮、2 同轴机枪；武装直升机：1 机炮、2 火箭弹、3 地狱火导弹）；步行仍为人物切枪
      if (p.alive && p.vehicle) {
        const vslot = /^(?:Digit|Numpad)([123])$/.exec(kc);
        if (vslot) { e.preventDefault(); this.selectVehicleWeapon(p.vehicle, parseInt(vslot[1], 10)); return; }
      } else {
        // 第 113 批：1 号主武器 / 2 号副武器 / 3 号近战 / 5 号独立火箭筒槽（仅爆破组）
        if (kc === 'Digit5' || kc === 'Numpad5') {
          const _w3 = G.WMAP[p.slots && p.slots[3]];
          if (_w3 && _w3.cls === '火箭筒') { e.preventDefault(); p.switchWeapon(3); return; }
        }
        if (kc === 'Digit1') p.switchWeapon(0);
        if (kc === 'Digit2') p.switchWeapon(1);
        if (kc === 'Digit3') p.switchWeapon(2);
      }
      // 第 41/42 批：打针回血仅 4 号键（含小键盘 4），5 键已取消；每次复活刷新 3 次，与 1/2/3 切枪、Q/G 投掷、E/X 技能、V/F/C/Z 等无冲突
      if (kc === 'Digit4' || kc === 'Numpad4') {
        e.preventDefault();
        if (!ui.modalOpen && !this.playerLocked && p.alive && !p.vehicle && this.subState === 'playing') p.tryMedInject();
        return;
      }
      // 第 24 批：长按 G 蓄力、松开再扔（轻点 G 也照常投出）；蓄力期间显示引臂姿态，松开后播放甩臂动作
      if (kc === 'KeyG' && !this.playerLocked && !p.vehicle && p.alive) {
        if (p.lethalCd <= 0 && !this.noSkills) { this.input.grenadeHold = true; p.adsHeld = false; p.fireHeld = false; sfx('ui'); }
        else if (p.lethalCd > 0) { if (G.UI && G.UI.toast) G.UI.toast('投掷物冷却中 ' + Math.ceil(p.lethalCd) + 's'); }
      }
      if (kc === 'KeyQ' && !this.playerLocked && !p.vehicle) p.throwGrenade('tactical');
      // 第 24 批：双击 W 奔跑 —— 320ms 内连按两次 W 进入奔跑（保持按住 W 维持；松开 W / 停步 / 开火 / 开镜 / 换弹 / 蹲趴 / 滑铲自动解除）
      if (kc === 'KeyW' && !this.playerLocked && p.alive && !p.vehicle) {
        const _now = performance.now();
        if (this.input.sprintLatch) { /* 已奔跑中 */ }
        else if (_now - (this.input.wTapT || 0) < 320) { this.input.sprintLatch = true; this.input.wTapT = 0; sfx('step'); }
        else this.input.wTapT = _now;
      }
      if (kc === 'KeyE' && !this.playerLocked && !p.vehicle) this.useStreak();
      if (kc === 'KeyX' && !this.playerLocked && !p.vehicle) this.useScan();
      if (kc === 'KeyC' && !this.playerLocked && p.alive && !p.vehicle) {
        // 第 91 批：按住任一冲刺键（左 Shift / 左 Ctrl）时按 C 触发滑铲；未按冲刺键时 C 仍为蹲下切换
        if (this.input.sprintHeld) {
          e.preventDefault();
          if (p.onGround && p.slideT <= 0 && p.slideCd <= 0 && p.stance === 'stand') { this.input.slide = true; sfx('step'); }
          return;
        }
        p.setStance(p.stance === 'crouch' ? 'stand' : 'crouch'); sfx('step');
      }
      if (kc === 'KeyZ' && !this.playerLocked && p.alive && !p.vehicle) { p.setStance(p.stance === 'prone' ? 'stand' : 'prone'); sfx('step'); }
      // 第 126 批：左 Shift 普通冲刺 = 双手抱枪（sprintStyle=1）；双击左 Shift（第一次松开后 2 秒内再按）= 单手举枪战术冲刺（sprintStyle=0）
      // 左 Ctrl 不再绑定战术冲刺（旧键位改为 Shift 双击）
      if (kc === 'ShiftLeft' && !this.playerLocked && p.alive && !p.vehicle) {
        if (e.repeat) return;   // 长按自动重复的 keydown 不算第二次按下
        const _nw = performance.now();
        let _tacGo = false;
        if (this.input.sprintTapT && (_nw - this.input.sprintTapT) <= 2000) {
          this.input.sprintTapT = 0;
          if (!(p._tacCd > 0) && !p._tacSprinting) { p._tacSprinting = true; p._tacT = 0; p._tacExhausted = false; _tacGo = true; }
        } else {
          this.input.sprintTapT = 0;   // 松开超过 2 秒：视为新的第一次按下，不触发
        }
        this.input.sprintShift = true; this.input.sprintHeld = true;
        this.input.sprintStyle = _tacGo ? 0 : 1;
        return;
      }
      if (kc === 'ControlLeft' && !this.playerLocked && p.alive && !p.vehicle) { e.preventDefault(); return; }
      if (kc === 'KeyV') this.toggleView();
      if (kc === 'KeyF') {
        // 第 100 批：阵亡等待复活（3 秒）期间按 F 立即复活；不影响观战切人 / 正常拾取 / 上下车
        if (this.subState === 'respawning') {
          e.preventDefault();
          if (!this.paused) this.doRespawn();
          return;
        }
        if (this.subState === 'spectate') this.spectateNext();
        else if (!this.playerLocked && p && p.alive) {
          // 第 39 批：F 优先拾取脚下掉落武器；不在掉落物旁时保持 F 上车 / 下车
          if (!p.vehicle && this.nearGunDrop && this.nearGunDrop.alive) this.tryPickupGun();
          else this.tryToggleVehicle();   // 第 15 批：F 上车 / 下车
        }
      }
      if (kc === 'Escape') G.UI.pauseGame();
    });
    window.addEventListener('keyup', e => {
      if (G.UI && G.UI.chatTyping) { this.keys[kc] = false; return; }
      const kc = G.keyCanon ? G.keyCanon(e.code) : e.code;   // 第 133 批：自定义键位 → 规范键码
      if (this.state === 'battle') { const _ae = document.activeElement || null, _tag = _ae && _ae.tagName ? _ae.tagName : ''; if (_tag !== 'INPUT' && _tag !== 'TEXTAREA' && !(_ae && _ae.isContentEditable)) e.preventDefault(); }
      this.keys[kc] = false;
      if (kc === 'ShiftLeft') {
        const _p = this.player;
        /* 第 126 批：冷却只在「停止按冲刺键」时开始 —— 战术冲刺中松开 / 5 秒耗尽后松开，均在此启动 3 秒冷却 */
        if (_p) {
          if (_p._tacSprinting) { _p._tacSprinting = false; _p._tacT = 0; if (!(_p._tacCd > 0)) _p._tacCd = 3.0; }
          else if (_p._tacExhausted) { _p._tacExhausted = false; if (!(_p._tacCd > 0)) _p._tacCd = 3.0; }
        }
        const _wasShift = this.input.sprintShift;
        this.input.sprintShift = false;
        this.input.sprintHeld = false;
        this.input.sprintStyle = null;
        this.input.sprintTapT = _wasShift ? performance.now() : 0;   // 记录松开时刻：2 秒内再按 Shift 触发战术冲刺
      }
      if (kc === 'ControlLeft') {
        this.input.sprintCtrl = false;
        this.input.sprintHeld = !!(this.input.sprintShift || this.input.sprintCtrl);
        this.input.sprintStyle = this.input.sprintShift ? 1 : null;
      }
      // 第 24 批：松开 W → 退出双击奔跑（不清 wTapT，保证第一次 W 松开后再按也能在 320ms 内触发双击）
      if (kc === 'KeyW') { this.input.sprintLatch = false; }
      // 第 24 批：松开 G → 投掷出手（蓄力越久不影响伤害，仅动作表现；死亡 / 载具 / 暂停则取消）
      if (kc === 'KeyG' && this.input.grenadeHold) {
        this.input.grenadeHold = false;
        const p = this.player;
        if (p && p.alive && this.state === 'battle' && !this.paused && !this.playerLocked && !p.vehicle && this.subState === 'playing') {
          p.throwAnimT = 0.42; p._fpThrowT = 0.42;
          p.throwGrenade('lethal');
        }
      }
      if (kc === 'Tab' && G.UI && G.UI.boardUp) G.UI.boardUp(true);
      if (kc === 'AltLeft' || kc === 'AltRight' || e.key === 'Alt') e.preventDefault();
    });
    /* 第 133 批：触屏陀螺仪瞄准（设置 → 陀螺仪瞄准；默认关闭） */
    if (typeof window !== 'undefined' && !this._gyroBound) {
      this._gyroBound = true;
      window.addEventListener('deviceorientation', e => {
        if (!(G.S && G.S.settings && G.S.settings.gyroAim)) { this._gyroPrev = null; return; }
        if (this.state !== 'battle' || this.paused || this.subState !== 'playing') { this._gyroPrev = null; return; }
        if (G.UI && G.UI.modalOpen) return;
        if (e.gamma == null || e.beta == null) return;
        const g = e.gamma, b = e.beta;
        if (!this._gyroPrev) { this._gyroPrev = { g, b }; return; }
        let dg = g - this._gyroPrev.g, db = b - this._gyroPrev.b;
        this._gyroPrev.g = g; this._gyroPrev.b = b;
        if (!isFinite(dg) || !isFinite(db) || Math.abs(dg) > 35 || Math.abs(db) > 35) return;
        if (Math.abs(dg) < 0.35) dg = 0; if (Math.abs(db) < 0.35) db = 0;
        if (!dg && !db) return;
        // 未开镜时灵敏度降为 45%，开镜后按设置灵敏度 1:1 生效（避免平时晃屏）
        const adsK = p.adsK > 0.5 ? 1 : 0.45;
        const gs = (G.S.settings.gyroSens != null ? +G.S.settings.gyroSens : 1) * adsK;
        this.lookBy(dg * 0.55 * gs, db * 0.55 * gs, 1);
      });
    }
    cv.addEventListener('contextmenu', e => e.preventDefault());
    // 第 39 批：鼠标滚轮切换武器（滚轮下 → 下一把，滚轮上 → 上一把；与 1/2/3 切枪一致）
    cv.addEventListener('wheel', e => {
      if (this.state !== 'battle' || this.paused) return;
      const p = this.player; if (!p || !p.alive || this.playerLocked || p.vehicle) return;
      if (G.UI && G.UI.modalOpen) return;
      e.preventDefault();
      if (p.medT > 0 || e.deltaY === 0) return;
      const _sn = Math.max(1, (p.slots && p.slots.length) || 3);
      const dir = e.deltaY > 0 ? 1 : _sn - 1;
      p.switchWeapon((p.slot + dir) % _sn);
    }, { passive: false });
    cv.addEventListener('mousedown', e => {
      if (this.state !== 'battle' || this.paused) return;
      const p = this.player; if (!p) return;
      if (!this._kbLocked) this.lockGameKeys();   // 第 129 批：借用户手势重试键盘锁定
      audioInit();
      if (document.pointerLockElement !== cv && cv.requestPointerLock) { try { const pl = cv.requestPointerLock(); if (pl && pl.catch) pl.catch(() => {}); } catch (err) {} }
      if (e.button === 0) { if (this.isTouch) return; this.mouseDown = true; p.fireHeld = true; }
      // 第 24 批：右键「单击切换开镜」—— 按一下开镜、再按一下收镜（不再需要按住鼠标右键）；开火 / 切枪 / 重生 / 死亡会自动收镜
      if (e.button === 2) {
        this.mouseRight = true;
        if (p.alive && !this.playerLocked && p.vehicle) {
          // 第 92 批：载具中右键 = 切换 0.5× 变焦（FOV ×0.5）；不改变人物 ADS 状态
          this.toggleVehicleZoom(p.vehicle);
        } else if (p.alive && !this.playerLocked && !p.wdef.melee && !p.reloading) {
          p.adsHeld = !p.adsHeld;
          sfx('ui');
        }
      }
    });
    window.addEventListener('mouseup', e => {
      const p = this.player; if (!p) return;
      if (e.button === 0) { this.mouseDown = false; p.fireHeld = false; }
      // 第 24 批：右键松开不再收镜（改为 toggle）；仅释放「鼠标右键按住可转视角」标志
      if (e.button === 2) { this.mouseRight = false; }
    });
    // 第 20 批：修复第一人称视角“往天上 / 背后甩” —— 指针锁定切换后的异常大位移帧直接忽略
    document.addEventListener('pointerlockchange', () => { this._plChangeT = performance.now(); });
    window.addEventListener('mousemove', e => {
      if (this.state !== 'battle' || this.paused) return;
      const p = this.player; if (!p || !p.alive || this.playerLocked) return;
      const locked = document.pointerLockElement === cv;
      if (!locked && !this.mouseDown && !this.mouseRight) return;
      // 刚锁定/解锁（如设置关闭后重新锁定）浏览器可能合成一帧巨大 movementX/Y，直接丢弃避免镜头瞬间甩飞
      if (locked && this._plChangeT && performance.now() - this._plChangeT < 140) return;
      let mx = e.movementX || 0, my = e.movementY || 0;
      if (!Number.isFinite(mx) || !Number.isFinite(my)) return;
      if (Math.abs(mx) > 1600 || Math.abs(my) > 1600) return;   // 单帧异常尖峰（指针锁定/远程桌面联调 BUG）丢弃
      // 第 28 批：横屏旋转模式下，鼠标/指针的屏幕增量换算到逻辑横屏坐标
      const rd = this.rotDelta(mx, my);
      this.lookBy(rd.dx, rd.dy, locked ? 1 : 1.2);
    });
    window.addEventListener('blur', () => { this.keys = {}; this.input.sprintHeld = false; this.input.sprintStyle = null; this.input.sprintShift = false; this.input.sprintCtrl = false; this.input.sprintLatch = false; this.input.wTapT = 0; this.input.sprintTapT = 0; this.input.grenadeHold = false; if (this.player) { this.player.fireHeld = false; this.player.adsHeld = false; this.player.sprinting = false; if (this.player.sprinting != null) this.player.sprinting = false; } if (G.UI && G.UI.boardUp) G.UI.boardUp(true); });
  },
  lookBy(dx, dy, mul) {
    const p = this.player; if (!p) return;
    if (!Number.isFinite(dx) || !Number.isFinite(dy)) return;
    // 第 20 批：单次输入限幅 —— 异常巨大的鼠标/触屏增量不能把视角一帧甩到天上或身后
    dx = clamp(dx, -600, 600); dy = clamp(dy, -600, 600);
    this.lastLookT = this.time; // 记录手动转视角的时间（智能辅助据此让出控制权）
    const w = p.wdef;
    let zoomK = 1;
    if (p.adsK > 0.5 && w && !w.melee) {
      // 开镜灵敏度补偿：狙击镜放大多少倍，转视角就慢多少，否则一动鼠标准星就甩飞
      zoomK = w.zoom > 1.8 ? 0.55 / (0.55 + (w.zoom - 1) * 0.95) : 0.55;
    }
    const _adsSens = (p.adsK > 0.5 && G.S.settings.adsSens != null) ? Math.max(0.3, Math.min(2, +G.S.settings.adsSens || 1)) : 1;   // 第 133 批：开镜灵敏度独立倍率
    const sens = (G.S.settings.sens || 1) * 0.0022 * (mul || 1) * zoomK * _adsSens;
    // 单次事件最大转角封顶（水平 ≤43°、垂直 ≤29°），正常快速甩鼠不受影响，但异常采样不会瞬间翻到天上/背后
    const dyaw = clamp(dx * sens, -0.75, 0.75), dpitch = clamp(dy * sens, -0.5, 0.5);
    p.yaw -= dyaw;
    p.pitch -= dpitch * (G.S.settings.invertY ? -1 : 1);
    // 载具内视角与追尾镜头保持一致（±[-0.62, 0.8]），下车后不会保留一个朝天/朝地的俯仰角
    p.pitch = p.vehicle ? clamp(p.pitch, -0.62, 0.8) : clamp(p.pitch, -1.35, 1.35);
    if (!Number.isFinite(p.yaw)) p.yaw = 0;
    if (Math.abs(p.yaw) > 64) p.yaw = p.yaw % TAU;
  },

  /* ============================ 战斗更新 ============================ */
  updateBattle(dt) {
    if (this.subState === 'ended') { this.updateWorldFx(dt); return; }
    this.time += dt;
    this.updateChat(dt);
    this.recordReplayTick();
    if (this.subState === 'countdown') {
      this.countdown -= dt;
      G.UI.showCountdown(this.countdown, this.countdownText);
      for (const a of this.actors) if (a.isBot) a.updateBot(dt);
      this.updateCamera(dt);
      this.updateWorldFx(dt);
      if (this.countdown <= 0) {
        this.subState = 'playing'; this.frozenAI = false; this.playerLocked = false;
        if (G.UI && G.UI.showGroupTip && this.mode !== 'melee' && this.mode !== 'pistol' && this.mode !== 'shotgun' && this.mode !== 'roulette') G.UI.showGroupTip(5);   // 第 76 批：开局提示 5 秒配装切换；第 87/88/104 批统一武器对决不显示
        G.UI.showCountdown(0);
        if (this.mode === 'sd') this.ms.roundTime = 95;
      }
      return;
    }
    if (this.subState === 'killcam') {
      this.updateKillcam(dt);
      for (const a of this.actors) if (a.isBot) a.updateBot(dt);
      this.updateWorldFx(dt);
      return;
    }
    if (this.subState === 'spectate') {
      // 爆破模式：玩家阵亡后观战存活队友，战场照常推进（剩余队友把回合打完才结算）
      for (const a of this.actors) if (a.isBot) a.updateBot(dt);
      this.updateProjectiles(dt); this.updateHelis(dt); this.updateArtillery(dt); this.updateSupport(dt);
      this.updateVehicles(dt); this.updateVehShots(dt);
      this.updateMode(dt);
      this.updateRocketLaunch(dt);
      this.updateWorldFx(dt);
      if (this.subState === 'spectate') this.updateSpectate(dt);
      return;
    }
    this.updatePlayer(dt);
    if (this.subState === 'respawning') {
      this.respawnT -= dt;
      G.UI.showSpawnOv('重新部署', this.respawnT, 3.0);
      if (this.respawnT <= 0) this.doRespawn();
    }
    for (const a of this.actors) if (a.isBot) a.updateBot(dt);
    this.updateRespawns(dt);
    this.updateProjectiles(dt);
    this.updateHelis(dt);
    this.updateArtillery(dt);
    this.updateSupport(dt);
    this.updateVehicles(dt); this.updateVehShots(dt);
    this.updateMode(dt);
    this.updateRocketLaunch(dt);
    this.updateWorldFx(dt);
    if (this.subState === 'playing' || this.subState === 'respawning') {
      if (!this.player.alive && this.camera) { /* 保持镜头 */ }
      else this.updateCamera(dt);
    }
  },
  /* 第 13/40 批：滑铲启动（玩家左 Ctrl / 触屏滑铲键，人机 AI 概率触发共用）
   *  - 时长 0.78s，初速 8.8 → 4.4 m/s 线性衰减，方向锁定（可小幅被墙挡住）
   *  - 视点与命中框降低（见 Actor.updateStanceVis / rayActor），滑行时散布 ×1.22
   *  - 冷却 1.55s（人机 1.7~3.2s），滑铲中按跳跃可取消并起跳 */
  startSlide(ent, wx, wz) {
    if (!ent || !ent.alive || ent.slideT > 0 || ent.slideCd > 0 || ent.onGround === false || ent.medT > 0 || ent.swimming || ent._wading) return false;   // 第 190 批：涉水 / 游泳中禁止滑铲
    let dx = 0, dz = 0;
    const wl = Math.hypot(wx || 0, wz || 0);
    if (wl > 0.15) { dx = wx / wl; dz = wz / wl; }
    else if (Math.hypot(ent.vel.x || 0, ent.vel.z || 0) > 0.6) { const vl = Math.hypot(ent.vel.x, ent.vel.z) || 1; dx = ent.vel.x / vl; dz = ent.vel.z / vl; }
    else { dx = -Math.sin(ent.yaw); dz = -Math.cos(ent.yaw); }
    // 第 57 批：滑铲后仰姿态会向身后/两侧多占约 0.88m —— 贴墙时先把人轻推到最近的安全身位再起滑（最多让 0.55m），
// 夹角里完全放不下才拒绝，避免像之前那样贴墙后仰直接插进墙体，同时不破坏贴墙滑铲手感。
    if (G.capsuleResolve && this.map && this.map.colliders) {
      const fix = G.capsuleResolve(this.map, ent.pos.x, ent.pos.z, ent.yaw, G.SLIDE_HALF, G.SLIDE_R);
      const shift = Math.hypot(fix.x - ent.pos.x, fix.z - ent.pos.z);
      if (shift > 0.55 || (G.capsuleClear && !G.capsuleClear(this.map, fix.x, fix.z, ent.yaw, G.SLIDE_HALF, G.SLIDE_R))) return false;
      if (shift > 0.02) {
        ent.pos.x = fix.x; ent.pos.z = fix.z;
        if (ent.isBot) { ent._visX = fix.x; ent._visZ = fix.z; }
        if (ent.isPlayer && ent.mesh) { ent.mesh.position.x = fix.x; ent.mesh.position.z = fix.z; }
      }
    }
    ent.setStance('stand');
    /* 第 104 批：滑铲冷却强化缩短冷却，滑铲爆发提高初速与滑行时长 */
    const _sbm = (ent.mods && ent.mods.slideBoost) || 1, _scd = (ent.mods && ent.mods.slideCd) || 1;
    ent.slideT = 0.78 * clamp(0.9 + _sbm * 0.1, 0.9, 1.35); ent.slideT0 = ent.slideT; ent.slideCd = 1.55 * _scd; ent.slideDX = dx; ent.slideDZ = dz;
    if (ent.isPlayer) { ent.adsHeld = false; ent.smartADS = false; ent.stance = 'stand'; }
    const pl = this.player;
    const near = ent.isPlayer || !pl || dist2(ent.pos.x, ent.pos.z, pl.pos.x, pl.pos.z) < 16;
    if (near) sfx('slide');
    FX.burst(ent.pos.x - dx * 0.3, ent.pos.y + 0.12, ent.pos.z - dz * 0.3, 8, 0xd9cfbb, 1.6, 0.11, 0.42, { up: 0.9 });
    return true;
  },
  updatePlayer(dt) {
    const p = this.player, g = this;
    p.updateTimers(dt);
    if (!p.alive) { p.fireHeld = false; p.smartTarget = null; p.smartADS = false; p.sprinting = false; p._sprintWas = false; return; }
    // 第 20 批：每帧兜底校验视角角度 —— 任何来源（输入 / 载具 / 辅助瞄准）都不会让第一人称俯仰越界或变成 NaN
    const _inVeh = !!p.vehicle;
    p.pitch = clamp(Number.isFinite(p.pitch) ? p.pitch : 0, _inVeh ? -0.62 : -1.35, _inVeh ? 0.8 : 1.35);
    if (!Number.isFinite(p.yaw)) p.yaw = 0;
    p.regen(dt);
    if (p.vehicle) { this.updatePlayerVehicle(dt, p); return; }   // 第 15 批：驾驶载具时走载具操控逻辑
    p.updateStanceVis(dt);
    if (this.playerLocked) { p.smartADS = false; p.fireHeld = false; return; }
    // 第 42 批：翻越中 —— 沿弧线越过矮障碍，暂停移动 / 瞄准 / 开火 / 打针（镜头随 pos.y 平滑起伏）
    if (p.vaultT > 0) {
      p.tickVault(dt);
      p.speedNow = 0; p.vel.x = 0; p.vel.z = 0; p.sprinting = false;
      p.fireHeld = false; p.adsHeld = false; p.smartADS = false; p.smartFire = false;
      p.adsK = lerp(p.adsK || 0, 0, Math.min(1, dt * 14));
      return;
    }
    // ---------- 移动输入 ----------
    let mx = 0, mz = 0;
    if (this.isTouch) { mx = this.input.joyX; mz = this.input.joyY; }
    else {
      mx = ((this.keys['KeyD'] || this.keys['ArrowRight']) ? 1 : 0) - ((this.keys['KeyA'] || this.keys['ArrowLeft']) ? 1 : 0);
      mz = ((this.keys['KeyW'] || this.keys['ArrowUp']) ? 1 : 0) - ((this.keys['KeyS'] || this.keys['ArrowDown']) ? 1 : 0);
    }
    // ---------- 智能瞄准 ----------
    const smartOn = p.smart || p.autoBattle;
    p.smartThinkT -= dt;
    if (smartOn) {
      if (p.smartThinkT <= 0 || !p.smartTarget || !p.smartTarget.alive) { p.smartThinkT = 0.14; this.acquireSmartTarget(); }
      if (p.smartTarget && p.smartTarget.alive) this.smartAim(dt); else { p.smartTarget = null; p.smartFire = false; p.smartADS = false; }
    } else { p.smartTarget = null; p.smartFire = false; p.smartADS = false; }
    // ---------- 第 86 批：装甲模式智能战斗 —— 自动上载具 / 下车躲避；第 185 批：大战场手动上车后智能战斗同样 AI 接管驾驶 ----------
    if (this.mode === 'armor' && this.playerAutoVehicleOn(p)) this.updatePlayerAutoVehicleScan(dt, p);
    else { p._vehWant = null; if (!this.playerAutoVehicleOn(p)) p._vehDodgeT = 0; }
    if (p.vehicle) return;   // 刚自动登车：本帧交给 updatePlayerVehicle 驾驶
    // ---------- 自动寻路 / 自动战斗移动 ----------
    const _dodging = (p._vehDodgeT || 0) > this.time;
    const autoMove = (p.autoBattle || p.autoPath || (p.smart && (p._vehWant || _dodging))) && !this.frozenAI;
    let wx = 0, wz = 0, hold = false;
    if (autoMove) {
      // 第 58 批：自动战斗不锁定/贴靠缩进敌方基地的敌人；自己误入敌方基地时先脱离（占点/爆破目标点除外）
      const _homeObjMode = (this.mode === 'dom' || this.mode === 'koth' || this.mode === 'sd');
      const _foeHomeTgt = !!(p.smartTarget && p.autoBattle && !_homeObjMode && this.inEnemyHome(p.team, p.smartTarget.pos.x, p.smartTarget.pos.z, 0.2));
      if (p.autoBattle && !_homeObjMode && this.inEnemyHome(p.team, p.pos.x, p.pos.z, 0.2)) {
        hold = false; p.autoGoal = null; p.goalT = 0; p.path = null;
      } else if (p.autoBattle && p.smartTarget && p.smartTarget.alive && !_foeHomeTgt) {
        const d = dist2(p.pos.x, p.pos.z, p.smartTarget.pos.x, p.smartTarget.pos.z), w = p.wdef;
        const pref = w.cls === '火箭筒' ? 17 : w.cls === '霰弹枪' ? 5 : w.cls === '狙击枪' ? 28 : w.cls === '射手步枪' ? 20 : w.cls === '轻机枪' ? 16 : w.cls === '冲锋枪' ? 8 : 13;
        if (d < pref) hold = true;
      }
      if (p._vehWant || _dodging) hold = false;   // 第 86 批：上车/躲避期间优先赶路
      if (hold && p.smartTarget) {
        // 自动战斗：保持理想交战距离，同时左右横移规避射击
        const t = p.smartTarget;
        p.strafeT = (p.strafeT || 0) - dt;
        if (p.strafeT <= 0) { p.strafeT = rnd(0.5, 1.15); p.strafeDir = Math.random() < 0.5 ? -1 : 1; }
        const tdx = t.pos.x - p.pos.x, tdz = t.pos.z - p.pos.z, tdd = Math.hypot(tdx, tdz) || 1;
        wx = (-tdz / tdd) * p.strafeDir; wz = (tdx / tdd) * p.strafeDir;
        const ww = p.wdef;
        const pref2 = ww.cls === '火箭筒' ? 17 : ww.cls === '霰弹枪' ? 5 : ww.cls === '狙击枪' ? 28 : ww.cls === '射手步枪' ? 20 : ww.cls === '轻机枪' ? 16 : ww.cls === '冲锋枪' ? 8 : 13;
        if (tdd < pref2 * 0.6) { wx -= (tdx / tdd) * 0.85; wz -= (tdz / tdd) * 0.85; }
        if (tdd > pref2 * 1.35) { wx += (tdx / tdd) * 0.8; wz += (tdz / tdd) * 0.8; }
      }
      if (!hold) {
        // 自动寻路：目标保持 3~5.5 秒不换（不再每次重算都随机换点导致来回折返），
        // 期间只朝同一目标刷新路径；下一个航点直线可达时直接切角过去
        p.repathT -= dt; p.goalT = (p.goalT || 0) - dt;
        const nav = this.map.nav;
        const arrived = !p.path || p.pathIdx >= p.path.length;
        if (arrived) p.arriveT = (p.arriveT || 0) + dt; else p.arriveT = 0;
        const _dodgeGoal = _dodging && !p._vehWant && p.autoGoal && isFinite(p.autoGoal.x);
        if (!p.autoGoal || p.goalT <= 0 || (arrived && p.arriveT > 0.5) || p._vehWant) {
          const goal = p._vehWant ? { x: p._vehWant.pos.x, z: p._vehWant.pos.z }
            : (_dodgeGoal ? p.autoGoal : this._clampGoalOutsideHome(p.team, this.playerGoal()));   // 第 74 批：自动战斗目标贴进敌方基地时沿径向推出去
          /* 第 74 批：自动战斗目标点避让敌方出生基地（防止贴边蹭进保护区） */
          p.goalT = _dodgeGoal ? 1.5 : (3.2 + Math.random() * 2.2); p.arriveT = 0;
          if (goal) {
            p.autoGoal = goal; p.path = nav.findPath(p.pos, goal) || [{ x: goal.x, z: goal.z }]; p.pathIdx = 0;
            if (p.path.length > 1 && dist2(p.pos.x, p.pos.z, p.path[0].x, p.path[0].z) < 0.9) p.pathIdx = 1;
          } else { p.autoGoal = null; p.path = null; }
          p.repathT = 1.0 + Math.random() * 0.4;
        } else if (p.repathT <= 0 && !hold) {
          // 目标会移动（追击 / 换点），定期朝同一目标刷新路径
          p.repathT = 0.95 + Math.random() * 0.5;
          if (p.autoGoal) {
            const np = nav.findPath(p.pos, p.autoGoal);
            if (np && np.length) {
              // 目标点动过才替换，否则保持原路径避免抖动
              const last = np[np.length - 1], old = p.path && p.path.length ? p.path[p.path.length - 1] : null;
              if (!old || dist2(last.x, last.z, old.x, old.z) > 0.4 || p.pathIdx >= p.path.length) {
                p.path = np; p.pathIdx = 0;
                if (p.path.length > 1 && dist2(p.pos.x, p.pos.z, p.path[0].x, p.path[0].z) < 0.9) p.pathIdx = 1;
              }
            }
          }
        }
        if (p.path && p.pathIdx < p.path.length) {
          while (p.pathIdx + 1 < p.path.length && nav.clearXZ(p.pos.x, p.pos.z, p.path[p.pathIdx + 1])) p.pathIdx++;
          const wp = p.path[p.pathIdx];
          const dx = wp.x - p.pos.x, dz = wp.z - p.pos.z, d = Math.hypot(dx, dz);
          if (d < 0.7) p.pathIdx++;
          else { wx = dx / d; wz = dz / d; }
        }
      }
      // 第 39/55/113 批：智能战斗 / 自动战斗全部自动行为（自动切枪 / 投雷 / 连杀 / 自动打针 / 滑铲 / 战术弹 / 换弹 / 近战 / 蹲姿 / 扫描）
      if (p.smart || p.autoBattle) this.playerAutoAssist(dt, wx, wz);
    }
    if (!autoMove && (p.smart || p.autoBattle) && p.alive && !this.frozenAI && !p.vehicle) this.playerAutoAssist(dt, 0, 0);
    // ---------- 世界方向 ----------
    if (wx === 0 && wz === 0 && (mx !== 0 || mz !== 0)) {
      const len = Math.hypot(mx, mz);
      const k = Math.min(1, len) / (len || 1);
      const lx = mx * k, lz = mz * k;
      const fwdX = -Math.sin(p.yaw), fwdZ = -Math.cos(p.yaw), rX = Math.cos(p.yaw), rZ = -Math.sin(p.yaw);
      wx = fwdX * lz + rX * lx; wz = fwdZ * lz + rZ * lx;
    }
    // 第 185 批：自动战斗被墙/障碍顶住后的短时脱困方向（优先于横移/寻路）
    if (p._autoEscT > 0) { p._autoEscT = Math.max(0, p._autoEscT - dt); wx = p._autoEscX; wz = p._autoEscZ; }
    const wl = Math.hypot(wx, wz);
    // 第 121 批：航母登舰梯 —— 朝梯子移动自动攀爬上下甲板（攀爬期间暂停射击 / 移动）
    if (G.playerLadder && G.playerLadder(this.map, p, dt, wx, wz)) {
      p.vel.x = 0; p.vel.z = 0; p.sprinting = false;
      p.adsK = lerp(p.adsK || 0, 0, Math.min(1, dt * 14)); p.fireHeld = false; p.adsHeld = false; p.smartADS = false;
      return;
    }
    // 第 55 批：自动寻路 / 自动战斗无锁定目标时，镜头平滑转向行进方向（避免横着走、也让自动冲刺判定自然生效）
    if (autoMove && wl > 0.08 && (!p.smartTarget || !p.smartTarget.alive)) {
      const _autoYaw = dirToYaw(wx, wz);
      p.yaw += clamp(angDiff(p.yaw, _autoYaw), -6.0 * dt, 6.0 * dt);
      p.pitch = lerp(p.pitch, 0, Math.min(1, dt * 4));
    }
    const w = p.wdef;
    // 第 42 批：智能战斗 / 自动战斗 / 自动寻路 自动翻越 —— 行进方向遇到矮障碍时自动跨过去
    if (p.vaultT <= 0 && p.onGround && (p.smart || p.autoBattle) && !this.frozenAI && !p.vehicle && p.vaultCd <= 0 && p.medT <= 0 && p.slideT <= 0 && wl > 0.25 && !p.swimming) {
      p._vaultScanT = (p._vaultScanT || 0) - dt;
      if (p._vaultScanT <= 0) {
        p._vaultScanT = 0.10;
        const vi = G.findVault(this.map, p, wx / wl, wz / wl);
        if (vi && p.startVault(vi)) {
          this.input.jump = false; this.input.slide = false;
          sfx('step'); FX.burst(p.pos.x, 0.15, p.pos.z, 5, 0xd9cfbb, 1.25, 0.10, 0.36, { up: 0.75 });
          return;
        }
      }
    }
    // 第 190 批：游泳判定 —— 深水（水深 > G.SWIM_DEPTH）自动进入游泳：先强制站姿再算移速，收枪漂浮、不能蹲趴 / 跳跃 / 翻越 / 滑铲
    const _wasSwim = !!p.swimming;
    p._wading = false; p.swimming = false;
    if (this.map && this.map.waterY != null && G.waterDepthAt) {
      const _wd = G.waterDepthAt(this.map, p.pos.x, p.pos.z, p.pos.y);
      if (_wd > 0.12) {
        p._wading = true;
        if (_wd > (G.SWIM_DEPTH || 0.78)) p.swimming = true;
      }
    }
    if (p.swimming) {
      if (p.stance !== 'stand') p.setStance('stand');
      if (p.slideT > 0) { p.slideT = 0; p.slideCd = Math.max(p.slideCd || 0, 0.85); }
      if (p.vaultT > 0) p.vaultT = 0;
      p._surface = 'water';
    }
    // ---------- 滑铲（第 13/40/91 批）：触屏键，或按住左 Shift / 左 Ctrl 冲刺键后按 C 触发 ----------
    if (this.input.slide) {
      this.input.slide = false;
      if (p.onGround && p.slideT <= 0 && p.slideCd <= 0 && p.switchT <= 0 && !p._wading && !p.swimming) this.startSlide(p, wx, wz);
    }
    let spd = 4.9 * (w.mob || 1) * (p.mods ? p.mods.speed : 1) * p.stanceSpeedMul();
    if (G.playerSkillOn && G.playerSkillOn(p, 'light')) spd *= 1.10;   // 第 111 批：蓝色技能「轻装上阵」移速 +10%
    const _pm = p.mods || {};   // 第 104 批：新增机动类强化
    if (p.perks.includes('sprint')) spd *= 1.13;
    if (p.perks.includes('runner') && p.adsK < 0.4) spd *= 1.15;
    if (p.perks.includes('killerTempo') && p.tempoT && this.time < p.tempoT) spd *= 1.08;   // 第 59 批：杀戮节奏击杀后 4 秒移速 +8%
    if (p.adsK > 0.5) spd *= lerp(0.62, 1, clamp(((_pm.adsMove || 1) - 1) / 0.4, 0, 1));
    if (p.reloading) spd *= lerp(0.93, 1, clamp(((_pm.reloadMove || 1) - 1) / 0.4, 0, 1));
    if (p.stance !== 'stand') spd *= (_pm.crouchSpeed || 1);
    if (p.hp <= p.maxHp * 0.4) spd *= (_pm.lowHpSpeed || 1);
    if (p._killRushT && this.time < p._killRushT) spd *= (_pm.killRush || 1);
    if (wl > 0.03) {
      const _fk = (wx * (-Math.sin(p.yaw)) + wz * (-Math.cos(p.yaw))) / wl;
      const _rk = (wx * Math.cos(p.yaw) + wz * (-Math.sin(p.yaw))) / wl;
      if (Math.abs(_rk) > 0.55 && Math.abs(_fk) < 0.45) spd *= (_pm.strafeSpeed || 1);
    }
    if (p.blindT > 0) spd *= 0.65;
    if (p.slowT > 0) spd *= (p.slowMul || 0.6);          // 第 9 批：液氮 / 催泪 / 声波减速
    if (p.adrenalineT > 0) spd *= 1.18;                 // 第 9 批：肾上腺素击杀加速
    if (p.medT > 0) spd *= 0.38;                        // 第 29 批：打针注射中移动减速（可缓慢挪动，但不能开枪 / 奔跑 / 滑铲）
    // 第 187 批：涉水系统 —— 进入溪谷山镇河水后按水深减速（河心约 0.57 倍）、禁止奔跑 / 滑铲，射击散布与后坐力惩罚
    // 第 190 批：浅水继续涉水行走；深水（> SWIM_DEPTH）自动游泳：收枪漂浮、移速约 3.35m/s、入水水花 + 划水音效
    if (p._wading && !p.swimming) {
      spd *= G.wadingSpeedMul(this.map, p.pos.x, p.pos.z, p.pos.y);
    } else if (p.swimming) {
      spd = Math.min(spd * 0.684, 3.6);   // 约 3.35 m/s 游泳速度（4.9 × 0.684，上限 3.6m/s）
      p.fireHeld = false; p.adsHeld = false; p.smartADS = false; p.smartFire = false;
      if (!_wasSwim) {
        const _fallS = Math.max(0, -(p.vy || 0));
        if (this.map && this.map.waterY != null && G.waterSplash) G.waterSplash(this, p.pos.x, this.map.waterY, p.pos.z, clamp(0.62 + _fallS * 0.09, 0.62, 1.45), { sfx: true });
        if (!p._swimTipShown) { p._swimTipShown = true; if (G.UI && G.UI.toast) G.UI.toast('🏊 进入深水区 · 自动游泳（收起武器，无法开火）'); }
      }
      p.vy = 0; p.onGround = true;
      if (this.input.jump) this.input.jump = false;
    }
    // 第 111 批：左 Shift 普通冲刺移速 +30%；左 Ctrl 单手战术冲刺移速 +50%，持续 5 秒后自动切换为普通冲刺并进入 3 秒冷却，冷却结束恢复
    {
      const fwdDot = wl > 0.03 ? (wx * (-Math.sin(p.yaw)) + wz * (-Math.cos(p.yaw))) / wl : 0;
      // 第 24/55 批：奔跑触发 = 左 Shift 按住 / 触屏奔跑键 / 双击 W（sprintLatch）/ 智能战斗·自动战斗·自动寻路自动冲刺（赶路或远距接敌）
      const _st = p.smartTarget && p.smartTarget.alive ? p.smartTarget : null;
      const _std = _st ? dist2(p.pos.x, p.pos.z, _st.pos.x, _st.pos.z) : 0;
      const autoSprint = !!(autoMove && wl > 0.35 && (!_st || _std > 15) && p.onGround && p.stance === 'stand' && p.slideT <= 0 && p.switchT <= 0 && !p.reloading && p.adsK < 0.45 && !p.fireHeld && !p.vehicle && w && !w.melee && p.medT <= 0);
      const sprintWant = (this.input.sprintHeld || this.input.sprintTouch || this.input.sprintLatch || autoSprint) && !this.playerLocked;
      const canSprint = sprintWant && p.onGround && p.stance === 'stand' && p.slideT <= 0 && p.switchT <= 0 && !p.reloading && p.adsK < 0.45 && !p.fireHeld && wl > 0.35 && fwdDot > 0.2 && !p.vehicle && !w.melee && p.medT <= 0 && !p._wading;
      // 双击 W 奔跑的自动解除：停步 / 后退 / 开火 / 开镜 / 换弹 / 蹲趴 / 滑铲 / 上载具 / 死亡
      if (this.input.sprintLatch && !canSprint) this.input.sprintLatch = false;
      p.sprinting = !!canSprint;
      /* 第 126 批：战术冲刺状态机 —— 双击 Shift 启动（5 秒），耗尽自动切回普通冲刺（双手抱枪），
         冷却 3 秒只在松开 Shift 时才开始计时；期间仍按住 Shift = 普通冲刺，不冷却 */
      if (p._tacSprinting && canSprint && p._tacCd <= 0) {
        p._tacT = (p._tacT || 0) + dt;
        if (p._tacT >= 5.0) {
          p._tacT = 0; p._tacSprinting = false; p._tacExhausted = true;
          if (this.input.sprintStyle === 0) this.input.sprintStyle = 1;   // 自动切换为「双手抱枪」普通冲刺
        }
      } else if (p._tacSprinting && (!canSprint || !this.input.sprintShift)) {
        // 中途被中断（停步 / 开火 / 开镜等）：结束战术冲刺并立即进入 3 秒冷却
        p._tacT = 0; p._tacSprinting = false;
        if (!(p._tacCd > 0)) p._tacCd = 3.0;
      }
      const _tacOn = !!p._tacSprinting && canSprint;
      p._sprintFixedStyle = (p._tacExhausted && p._tacCd <= 0 && this.input.sprintShift) ? 1 : ((this.input.sprintStyle === 0 || this.input.sprintStyle === 1) ? this.input.sprintStyle : null);
      if (p.syncSprintStyle) p.syncSprintStyle();
      if (canSprint) spd *= (_tacOn ? 1.50 : 1.30) * (_pm.sprintSpeed || 1) * ((G.playerSkillOn && G.playerSkillOn(p, 'sprint')) ? 1.15 : 1);
    }
    const _ax0 = p.pos.x, _az0 = p.pos.z;   // 第 185 批：记录移动前坐标，用于检测自动战斗被墙顶住
    if (p.slideT > 0) {
      // 滑铲移动：方向锁定 + 4.4→8.8 m/s 爆发衰减；尘烟拖尾
      // 第 57 批：滑铲用沿朝向前后加长的胶囊（覆盖后仰的上身与拖后的腿），撞墙立即收身，不再继续顶进墙里
      const sk = clamp(p.slideT / (p.slideT0 || 0.78), 0, 1);
      const ss = (4.4 + 4.4 * sk) * (p.mods ? clamp(p.mods.speed, 0.7, 1.18) : 1) * (p.slowT > 0 ? (p.slowMul || 0.6) : 1) * (_pm.slideBoost || 1);
      const vx = p.slideDX * ss, vz = p.slideDZ * ss;
      p.speedNow = ss; p.vel.x = vx; p.vel.z = vz;
      const steps = Math.max(1, Math.ceil(Math.hypot(vx, vz) * dt / 0.3));
      let nx = p.pos.x, nz = p.pos.z;
      const sx0 = nx, sz0 = nz;
      for (let s = 0; s < steps; s++) {
        const r = G.capsuleResolve(this.map, nx + vx * dt / steps, nz + vz * dt / steps, p.yaw, G.SLIDE_HALF, G.SLIDE_R, p.pos.y);
        const vr = G.vehicleResolve(this, r.x, r.z, G.SLIDE_R, p);
        nx = vr.x; nz = vr.z;
      }
      p.pos.x = nx; p.pos.z = nz;
      const wantMove = Math.hypot(vx, vz) * dt, gotMove = Math.hypot(nx - sx0, nz - sz0);
      if (steps > 0 && gotMove < wantMove * 0.42) p.slideT = 0;   // 撞墙 / 卡角提前结束滑铲
      if (p.slideT <= 0) { p.slideCd = Math.max(p.slideCd || 0, 0.45); p.speedNow = 0; }
      if (!p._slideFxT || this.time - p._slideFxT > 0.055) {
        p._slideFxT = this.time;
        if (p._wading && G.waterSplash && this.map.waterY != null) G.waterSplash(this, p.pos.x - p.slideDX * 0.45, this.map.waterY, p.pos.z - p.slideDZ * 0.45, 0.85, { sfx: false });
        else FX.burst(p.pos.x - p.slideDX * 0.45, 0.1, p.pos.z - p.slideDZ * 0.45, 4, 0xcfc6b2, 1.15, 0.10, 0.38, { up: 0.85, floor: p.pos.y + 0.03 });
      }
    } else if (wl > 0.03) {
      const vx = wx * spd, vz = wz * spd;
      p.speedNow = spd * Math.min(1, wl);
      const steps = Math.max(1, Math.ceil(Math.hypot(vx, vz) * dt / 0.3));
      let nx = p.pos.x, nz = p.pos.z;
      for (let s = 0; s < steps; s++) {
        // 第 57 批：站立 / 半蹲用 0.45m 肩宽圆；匍匐用 2m 身位胶囊（头脚都不再插墙）
        let r;
        const _br = p.stance === 'prone' ? G.PRONE_R : (G.BODY_R || 0.45);
        if (p.stance === 'prone') r = G.capsuleResolve(this.map, nx + vx * dt / steps, nz + vz * dt / steps, p.yaw, G.PRONE_HALF, G.PRONE_R, p.pos.y);
        else r = collideStep(this.map, nx, nz, G.BODY_R || 0.45, nx + vx * dt / steps, nz + vz * dt / steps, p.pos.y);
        const vr = G.vehicleResolve(this, r.x, r.z, _br, p);
        nx = vr.x; nz = vr.z;
      }
      p.pos.x = nx; p.pos.z = nz; p.vel.x = vx; p.vel.z = vz;
    } else { p.speedNow = 0; p.vel.x = 0; p.vel.z = 0; }
    // 第 185 批：自动战斗/自动寻路被墙、载具或其他障碍顶住 → 0.16s 内探测可走方向并短时脱困，不再对着墙反复摩擦
    if (autoMove && !p.vehicle && p.onGround && p.slideT <= 0 && p.vaultT <= 0 && (wl > 0.25 || p._autoEscT > 0)) {
      const _wantM = p.speedNow * dt;
      const _gotM = Math.hypot(p.pos.x - _ax0, p.pos.z - _az0);
      if (_wantM > 0.02 && _gotM < _wantM * 0.28) {
        p._autoBlockT = (p._autoBlockT || 0) + dt;
        if (p._autoBlockT > 0.16) {
          p._autoBlockT = 0;
          const _vl = Math.hypot(wx, wz) || 1, _vxn = wx / _vl, _vzn = wz / _vl;
          let _best = null, _bestSc = -1e9;
          for (let k = 1; k <= 8; k++) {
            const ang = k * Math.PI / 4, ca = Math.cos(ang), sa = Math.sin(ang);
            const ex = _vxn * ca - _vzn * sa, ez = _vxn * sa + _vzn * ca;
            const tx = p.pos.x + ex * 1.7, tz = p.pos.z + ez * 1.7;
            const rr = collideStep(this.map, p.pos.x, p.pos.z, G.BODY_R || 0.45, tx, tz, p.pos.y);
            const vr = G.vehicleResolve ? G.vehicleResolve(this, rr.x, rr.z, G.BODY_R || 0.45, p) : rr;
            const stp = Math.hypot(vr.x - p.pos.x, vr.z - p.pos.z);
            if (stp < 0.85) continue;
            let sc = stp * 1.2;
            if (k === 4) sc -= 0.55; else if (k === 2 || k === 6) sc += 0.35; else if (k === 1 || k === 7) sc += 0.15;
            if (this.map.nav && this.map.nav.passable && this.map.nav.toCell) { const cc = this.map.nav.toCell(tx, tz); if (cc && this.map.nav.passable(cc.i, cc.j)) sc += 0.3; }
            if (sc > _bestSc) { _bestSc = sc; _best = { x: vr.x - p.pos.x, z: vr.z - p.pos.z }; }
          }
          if (_best) { const bl = Math.hypot(_best.x, _best.z) || 1; p._autoEscX = _best.x / bl; p._autoEscZ = _best.z / bl; p._autoEscT = 0.5; }
          else { p._autoEscX = -_vxn; p._autoEscZ = -_vzn; p._autoEscT = 0.4; }
          if (p.strafeDir) p.strafeDir = -p.strafeDir;
          p.strafeT = rnd(0.5, 1.0);
          p.repathT = 0; p.goalT = 0; p.path = null; p.arriveT = 0;   // 脱困后重新寻路，避免继续沿撞墙路线走
        }
      } else p._autoBlockT = Math.max(0, (p._autoBlockT || 0) - dt * 3);
    } else if (p._autoBlockT) p._autoBlockT = 0;
    // 第 57 批：匍匐时原地转身 / 被推挤后同样解算胶囊，防止头脚扫进墙体
    if (p.stance === 'prone') {
      const rp = G.capsuleResolve(this.map, p.pos.x, p.pos.z, p.yaw, G.PRONE_HALF, G.PRONE_R, p.pos.y);
      const rv = G.vehicleResolve(this, rp.x, rp.z, G.PRONE_R, p);
      p.pos.x = rv.x; p.pos.z = rv.z;
    }
    // 跳跃 & 重力
    const _wantJump = this.input.jump || this.keys['Space'];
    // 第 42 批：障碍前按空格自动翻越（优先于普通跳跃 / 滑铲跳；高墙或过厚障碍仍走普通跳跃）
    if (_wantJump && p.onGround && p.vaultT <= 0 && p.vaultCd <= 0 && p.medT <= 0 && !p.swimming) {
      let vdx = 0, vdz = 0;
      if (wl > 0.12) { vdx = wx / wl; vdz = wz / wl; }
      else if (p.slideT > 0) { vdx = p.slideDX; vdz = p.slideDZ; }
      else { vdx = -Math.sin(p.yaw); vdz = -Math.cos(p.yaw); }
      // 第 77/101 批：玩家主动按跳跃时允许「跳撑翻越」稍高障碍（2.345~2.925m，原 1.55~1.95m 整体 ×1.5）；自动翻越走普通档（上限 2.325m）
      const vi = G.findVault(this.map, p, vdx, vdz, true);
      if (vi && p.startVault(vi)) {
        this.input.jump = false; this.input.slide = false; this.input.grenadeHold = false;
        sfx('step'); FX.burst(p.pos.x, 0.15, p.pos.z, vi.high ? 8 : 5, 0xd9cfbb, 1.25, 0.10, 0.36, { up: 0.75 });
        return;
      }
    }
    if (p.slideT > 0 && _wantJump && !p.swimming) { p.slideT = 0; p.slideCd = 0.85; }   // 滑铲跳：取消滑铲立即起跳
    if (_wantJump && p.onGround && !p.swimming) {
      if (p.stance !== 'stand') { p.setStance('stand'); this.input.jump = false; sfx('step'); }
      else { p.vy = 5.5 * (p.perks.includes('runner') ? 1.12 : 1); p.onGround = false; this.input.jump = false; sfx('step'); }
    } else if (this.input.jump && !p.onGround) { this.input.jump = false; }
    // 第 121 批：地面高度支持航母飞行甲板（G.groundY）；第 159 批：多地形上坡自动抬升 / 缓下坡贴地，>0.45m 落差才坠落
    const _gy = G.groundY ? G.groundY(this.map, p.pos.x, p.pos.z, p.pos.y) : 0;
    if (p.swimming) {
      // 第 190 批：游泳浮力 —— 身体平滑浮到水面（不低于河床），划水轻微上下起伏，不走落地重力
      p.onGround = true; p.vy = 0;
      const _swimY = (G.swimFloatY ? G.swimFloatY(this.map, p.pos.x, p.pos.z) : Math.max(_gy, this.map.waterY - 0.88)) + Math.sin((p._swimT || 0) * 1.7 + 0.4) * 0.022;
      p.pos.y += (_swimY - p.pos.y) * Math.min(1, dt * 6);
    } else {
    if (p.onGround) {
      if (p.pos.y < _gy - 0.002) p.pos.y = Math.min(_gy, p.pos.y + 9 * dt);
      else if (p.pos.y > _gy + 0.002) {
        if (p.pos.y - _gy > 0.45) p.onGround = false;
        else p.pos.y = Math.max(_gy, p.pos.y - 9 * dt);
      }
    }
    if (!p.onGround) {
      p.vy -= 17 * dt; p.pos.y += p.vy * dt;
      if (p.pos.y <= _gy) {
        const _landV = p.vy;
        p.pos.y = _gy; p.vy = 0; p.onGround = true;
        // 第 187 批：落地缓冲 —— 镜头下沉 + 落地扬尘 / 水面水花
        if (_landV < -4.2) {
          p.landT0 = p.landT = Math.min(0.32, 0.08 + (-_landV - 4.2) * 0.026);
          if (p._wading && G.waterSplash && this.map.waterY != null) G.waterSplash(this, p.pos.x, this.map.waterY, p.pos.z, Math.min(1.4, 0.75 + (-_landV - 4.2) * 0.08), { sfx: true });
          else { FX.burst(p.pos.x, _gy + 0.05, p.pos.z, 5, 0xcfc6b2, 1.25, 0.10, 0.4, { up: 0.6, floor: _gy + 0.02 }); sfx('step', { vol: 0.85 }); }
        }
      }
    }
    }
    if (p.landT > 0) p.landT = Math.max(0, p.landT - dt);
    if (p.onGround) p._airJumps = 0;
    // 第 187 批：材质脚步 —— 草地 / 石板 / 木桥 / 水面等不同音色、频率与粒子反馈
    if (p.onGround && p.speedNow > 1.5 && !p.swimming) {
      p.stepT -= dt;
      if (p.stepT <= 0) {
        p.stepT = p._wading ? 0.52 : (p.sprinting ? 0.27 : 0.4);
        if (G.playFootstep) G.playFootstep(this, p, { vol: 0.95, splash: p._wading ? 0.62 : 0.42 });
        else sfx('step');
      }
    }
    // 第 190 批：游泳划水 —— 水面周期性涟漪 / 水花 + 划水音效（随游速加快），静止漂浮时只留轻微波纹
    if (p.swimming) {
      p._surface = 'water';
      p._swimT = (p._swimT || 0) + dt * (0.62 + p.speedNow * 0.24);
      p._swimFxT = (p._swimFxT == null ? 0 : p._swimFxT) - dt;
      if (p._swimFxT <= 0) {
        const _movingS = p.speedNow > 0.8;
        p._swimFxT = _movingS ? 0.34 : 0.66;
        const _fwx = -Math.sin(p.yaw), _fwz = -Math.cos(p.yaw);
        if (G.waterSplash && this.map && this.map.waterY != null) G.waterSplash(this, p.pos.x + (_movingS ? _fwx * 0.22 : 0), this.map.waterY, p.pos.z + (_movingS ? _fwz * 0.22 : 0), _movingS ? 0.42 : 0.22, { sfx: false });
        sfx('swim', { vol: _movingS ? 0.62 : 0.32 });
      }
    }
    // 瞄准镜（第 6 批：智能开镜受独立开关 smartAdsEn 控制；自动战斗接管时无视开关）
    const adsAutoOn = p.autoBattle || !!p.smartAdsEn;
    const fireAutoOn = p.autoBattle || !!p.smartFireEn;
    const wantAds = (p.adsHeld || (p.smartADS && adsAutoOn)) && !p.reloading && p.switchT <= 0 && !w.melee && p.medT <= 0 && !p.swimming;
    const adsBefore = p.adsK;
    p.adsK = lerp(p.adsK, wantAds ? 1 : 0, Math.min(1, dt * 11 * ((p.mods && p.mods.ads) || 1) * (p.perks && p.perks.includes('sleight') ? 1.10 : 1) * (G.weaponFeel ? G.weaponFeel(w).ads : 1) * ((G.playerSkillOn && G.playerSkillOn(p, 'quickaim')) ? 1.25 : 1)));   // 第 59/60/111 批：战术速拔 + 技能「快速瞄准」开镜 +25%
    if (adsBefore < 0.5 && p.adsK >= 0.5 && !w.melee) sfx('scope');   // 开镜音效
    // 开火（第 6 批：自动射击受独立开关 smartFireEn 控制）
    const wantFire = (p.fireHeld || (smartOn && fireAutoOn && p.smartTarget && p.smartFire && p.smartTarget.alive)) && p.medT <= 0 && !p.swimming;
    if (!wantFire) p.semiLatch = false;
    if (p.switchT > 0 && this.viewWeaponId !== p.slots[p.pendingSlot >= 0 ? p.pendingSlot : p.slot]) {
      // 切换完成后重建视模
    }
    if (p.switchT <= 0 && p.pendingSlot < 0 && this.viewWeaponId !== p.weapon) this.buildViewmodel();
    if (wantFire) {
      if (p.wdef.auto) { p.tryFire(); }
      else {
        // 半自动武器：智能战斗 / 自动战斗时空闲即自动“再扣扳机”（自动射击关闭时不自动连点）
        if (smartOn && fireAutoOn && !p.fireHeld && p.semiLatch && p.fireCd <= 0.001) p.semiLatch = false;
        p.tryFire();
      }
    }
  },
  /* 第 39/55/113 批：智能战斗 / 自动战斗共用全部自动行为 —— 切枪、投雷、连杀、自动打针、
     自动战术投掷、自动换弹、自动近战、自动滑铲、自动蹲姿、自动脉冲扫描 */
  playerAutoAssist(dt, wx, wz) {
    const p = this.player; if (!p || !p.alive || p.vehicle || this.frozenAI) return;
    const tg = p.smartTarget && p.smartTarget.alive ? p.smartTarget : null;
    const td = tg ? dist2(p.pos.x, p.pos.z, tg.pos.x, tg.pos.z) : 99999;
    // 自动脉冲扫描（冷却好且附近存在敌人时无提示自动释放，标记 7 秒）
    if (!this.noSkills && p.scanCd <= 0 && p.scanT <= 0 && p.medT <= 0) {
      let nearE = false;
      for (const o of this.actors) { if (o.alive && this.isEnemy(p, o) && dist2(p.pos.x, p.pos.z, o.pos.x, o.pos.z) < 50) { nearE = true; break; } }
      if (nearE) this.useScan(true);
    }
    // 自动近战：残弹打空 / 换弹中且敌人贴脸 → 自动换近战武器挥砍；威胁离开后自动切回主武器
    if (p._smartMelee) {
      if (p.slot === 2) {
        if (p.switchT <= 0 && p.medT <= 0 && p.vaultT <= 0 && ((!tg || td > 20) || (p.slotStates[0] && p.slotStates[0].mag > 0))) {
          p.switchWeapon(p.slotStates[0] && p.slotStates[0].mag > 0 ? 0 : (p.slotStates[1] && p.slotStates[1].mag > 0 ? 1 : 0)); p._smartMelee = false;
        }
      } else p._smartMelee = false;
    } else if (tg && td < 2.35 && p.slot !== 2 && p.medT <= 0 && p.vaultT <= 0 && p.slideT <= 0 && p.switchT <= 0 && (p.reloading || (p.mag <= 0 && p.res <= 0)) && p.slots && p.slots[2]) {
      p.switchWeapon(2); p._smartMelee = true;
    }
    p.syncSlot();
    // 自动切枪：当前武器打空且备弹为零 → 自动找有弹药的槽位（主/副武器循环，近战槽位不参与）
    if (p.mag <= 0 && p.res <= 0 && p.switchT <= 0 && !p.wdef.melee) {
      for (let i = 1; i < 3; i++) {
        const j = (p.slot + i) % 3;
        if (j === 2) continue;
        if (p.slotStates[j].mag + p.slotStates[j].res > 0) { p.switchWeapon(j); break; }
      }
    }
    // 自动换弹（战术换弹）：不在交火或敌人较远、弹匣低于一半且还有备弹时提前换弹
    if (!p.reloading && p.switchT <= 0 && !p.wdef.melee && p.medT <= 0 && p.mag < p.wdef.mag * 0.5 && p.res > 0 && (!tg || td > 12)) p.startReload();
    // 自动丢雷（致命投掷物）：中距离有视线时投出，并播放完整第三人称 / 第一人称投掷动作
    if (!this.noSkills && p.lethalCd <= 0 && tg && p.medT <= 0 && p.switchT <= 0) {
      if ((this.time - (this._tmpGrenT || -99) > 1.2)) {
        if (td > 8 && td < 17 && this.canSee(p, tg)) {
          if (p.throwGrenade('lethal')) { p.throwAnimT = 0.42; p._fpThrowT = 0.42; this._tmpGrenT = this.time; }
        }
      }
    }
    // 自动战术投掷（Q）：中距离有视线时自动扔烟雾 / 闪光 / 声波等战术装备，并播放投掷动作
    if (!this.noSkills && p.tacCd <= 0 && tg && p.medT <= 0 && p.switchT <= 0 && this.time - (p._tmpTacT || -99) > 2.4) {
      if (td > 7 && td < 24 && this.canSee(p, tg)) {
        if (p.throwGrenade('tactical')) { p.throwAnimT = 0.42; p._fpThrowT = 0.42; p._tmpTacT = this.time; }
      }
    }
    // 自动滑铲：冲刺进点 / 被击中横移规避时按方向滑铲（带 3~5 秒间隔，近身与冷却中不触发）
    if (p.slideT <= 0 && p.slideCd <= 0 && p.onGround && p.stance === 'stand' && p.switchT <= 0 && p.medT <= 0 && p.vaultT <= 0) {
      const underFire = this.time - (p.lastDamageT || -99) < 1.4;
      const wantSlide = tg && td > 4 && ((p.sprinting && td < 32) || underFire);
      if (wantSlide && this.time >= (p._autoSlideAt || 0)) {
        let sdx = wx || 0, sdz = wz || 0;
        if (Math.hypot(sdx, sdz) < 0.2) { sdx = tg.pos.x - p.pos.x; sdz = tg.pos.z - p.pos.z; }
        if (this.startSlide(p, sdx, sdz)) p._autoSlideAt = this.time + rnd(3.0, 5.0);
      }
    }
    // 自动蹲姿：换弹交战时蹲下减小受击面；狙击 / 射手步枪远距架枪（非自动跑动）蹲姿稳枪；冲刺 / 近身 / 无目标时自动起身
    if (p.vaultT <= 0 && p.medT <= 0 && p.slideT <= 0) {
      if (p.stance !== 'stand' && (p.sprinting || !tg || td < 12 || p.hp < p.maxHp * 0.3)) p.setStance('stand');
      else if (p.stance === 'stand' && p.onGround && !p.sprinting && tg && p.medT <= 0 && p.switchT <= 0) {
        const _sniperFar = (p.wdef.cls === '狙击枪' || p.wdef.cls === '射手步枪') && td > 24 && td < 70;
        if ((p.reloading && td < 22) || (_sniperFar && !p.autoBattle && Math.abs(p.vel.x) < 0.8 && Math.abs(p.vel.z) < 0.8)) p.setStance('crouch');
      }
    }
    if (!this.noSkills && p.streaksReady.length && this.time - (this.lastAutoStreak || -99) > 3.0) { this.lastAutoStreak = this.time; this.useStreak(true); }
    // 自动打针：智能战斗 / 自动战斗下残血自动使用（每次复活刷新 3 次，完整播放扎臂注射动作与音效）
    if (p.medT <= 0 && p.vaultT <= 0 && p.medUses > 0 && p.hp < p.maxHp * 0.45 && this.subState === 'playing') {
      if (p.startMedInject(true)) { if (G.UI && G.UI.toast) G.UI.toast('💉 智能战斗：自动打针回血（本次复活剩余 ' + p.medUses + '/3 次）'); }
    }
  },
  acquireSmartTarget() {
    const p = this.player, cam = this.camera; if (!p) return;
    const w = p.wdef;
    const maxDist = w.melee ? 12 : Math.max(w.range[1] * 1.35, 26);
    const fwdX = -Math.sin(p.yaw), fwdZ = -Math.cos(p.yaw);
    const eyeY = p.pos.y + (p.eyeH || 1.56) + 0.06;
    // 第 20 批：手动 + 智能战斗只辅助“准星附近”的敌人（3D 视锥约 ±23°）——
    // 绝不再锁定侧面 / 身后 / 头顶的目标，从根上杜绝第一人称镜头被智能瞄准猛甩。
    const cp = Math.cos(p.pitch);
    const vx = fwdX * cp, vy = Math.sin(p.pitch), vz = fwdZ * cp;
    let best = null, bestScore = 1e9;
    for (const o of this.actors) {
      if (!o.alive || !this.isEnemy(p, o)) continue;
      const dx = o.pos.x - p.pos.x, dz = o.pos.z - p.pos.z, d = Math.hypot(dx, dz);
      if (d > maxDist) continue;
      const autoT = p.autoBattle;
      const cosA = (dx * fwdX + dz * fwdZ) / (d || 1);
      if (!autoT) {
        // 目标胸口相对视线的夹角：只有准星已靠近敌人（≤约 23°）才纳入辅助
        const ty = (o.pos.y + (o.stance === 'prone' ? 0.32 : o.stance === 'crouch' ? 0.78 : 1.26)) - eyeY;
        const tl = Math.hypot(dx, ty, dz) || 1;
        const dotView = (dx * vx + ty * vy + dz * vz) / tl;
        if (dotView < 0.92) continue;
      }
      if (!this.canSee(p, o)) continue;
      if (autoT && o.spawnProtect > 0 && this.inEnemyHome(p.team, o.pos.x, o.pos.z, 0.3)) continue;   // 第 58 批：不浪费火力锁出生保护中的基地内目标
      const ang = Math.acos(clamp(cosA, -1, 1));
      // 优先补刀残血
      const hpBonus = (1 - o.hp / o.maxHp) * 2.2;
      let score;
      if (autoT) {
        // 自动战斗：按威胁度选目标 —— 距离近、残血、且正在攻击自己的优先；同时大幅偏好正面目标，
        // 避免背后一个普通敌人就把镜头 180° 甩过去（真正的背后威胁由 atkBonus 补偿）
        let atkBonus = 0;
        const h = p.hits.find(q => q.attacker === o);
        if (h && this.time - h.t < 2.5) atkBonus = 6.5;
        score = d * 0.25 + ang * 2.6 - hpBonus * 1.2 - atkBonus - (o === p.smartTarget ? 2.5 : 0);
      } else {
        score = ang * 22 + d * 0.06 - (o === p.smartTarget ? 4 : 0) - hpBonus;
      }
      if (score < bestScore) { bestScore = score; best = o; }
    }
    p.smartTarget = best;
  },
  smartAim(dt) {
    const p = this.player, t = p.smartTarget, w = p.wdef;
    if (!t || !t.alive) return;
    const dx = t.pos.x - p.pos.x, dz = t.pos.z - p.pos.z, d = Math.hypot(dx, dz) || 0.01;
    // 瞄准胸口高度（原 1.48 恰好落在身体圆柱顶 1.45 与头部球底 1.42 的交界缝隙里，容易打空）
    const scopedCls = w.cls === '狙击枪' || w.cls === '射手步枪';
    const aimY = t.pos.y + (t.stance === 'prone' ? 0.32 : t.stance === 'crouch' ? 0.78 : (w.cls === '狙击枪' ? 1.55 : w.cls === '射手步枪' ? 1.42 : 1.26));
    // 预判提前量
    const lead = Math.min(0.22, d / 180) * (t.speedNow > 1 ? 1 : 0.6);
    const tx = t.pos.x + (t.vel ? t.vel.x : 0) * lead, tz = t.pos.z + (t.vel ? t.vel.z : 0) * lead;
    const wantYaw = dirToYaw(tx - p.pos.x, tz - p.pos.z);
    // 第 20 批：俯仰角统一封顶（地面目标只需微俯），自动战斗也不会把镜头抬向天空（例如空中直升机上的敌人）
    const rawPitch = Math.atan2(aimY - (p.pos.y + (p.eyeH || 1.56) + 0.06), d);
    const wantPitch = clamp(rawPitch, -0.8, p.autoBattle ? 0.42 : 0.36);
    const power = clamp(G.S.settings.smartPower || 0.55, 0.2, 1);
    // 第 20 批：手动 + 智能战斗——只做“柔和磁吸”，且目标离开前方小锥（>23°）立即放手；
    // 自动战斗——保留全向索敌，但转向速度从 12rad/s 降到 ~3rad/s，像人一样平滑转身而不是一帧甩到背后。
    if (!p.autoBattle) {
      const yd = angDiff(p.yaw, wantYaw);
      if (Math.abs(yd) > 0.46) { p.smartFire = false; p.smartADS = false; return; }
    }
    const manual = !p.autoBattle && (this.time - (this.lastLookT == null ? -9 : this.lastLookT) < 0.45);
    let rate;
    if (p.autoBattle) rate = (2.1 + power * 0.9) * dt;                 // 2.4 ~ 3.0 rad/s
    else rate = (1.1 + power * 1.2) * dt * (manual ? 0.16 : 1);        // 手动辅助: 1.3 ~ 2.3 rad/s，操作鼠标时仅 0.2~0.37
    const ystep = clamp(angDiff(p.yaw, wantYaw), -rate, rate);
    p.yaw += ystep;
    const pLimit = p.autoBattle ? rate * 0.8 : rate * 0.7;
    p.pitch += clamp(wantPitch - p.pitch, -pLimit, pLimit);
    p.pitch = clamp(p.pitch, -1.25, 1.25);
    const adY = Math.abs(angDiff(p.yaw, wantYaw)), adP = Math.abs(wantPitch - p.pitch);
    // 自动开镜
    p.smartADS = scopedCls ? d > 3 : (d > (w.cls === '霰弹枪' ? 4 : (p.autoBattle ? 3.5 : 12)));
    // 开火判定：容差按“身体半径折算成角度”计算，远距离不再出现准星偏着还硬开火打空的情况
    let tolY, tolP;
    if (p.autoBattle) { tolY = Math.max(0.012, 0.036 - d * 0.00028); tolP = Math.max(0.02, 0.09 - d * 0.0007); }
    else { const ang = 0.3 / Math.max(6, d); tolY = clamp(ang, 0.0035, 0.05); tolP = clamp(ang * 0.85, 0.003, 0.05); }
    const pk = (power - 0.55) * -0.012;
    p.smartFire = adY < Math.max(0.003, tolY + pk) && adP < Math.max(0.003, tolP + pk);
    if (p.smartFire && !p.semiLatch && scopedCls && d > 12) {
      // 狙击 / 射手步枪：等后坐恢复、镜内稳定后再开火
      if (Math.abs(p.kick) > (w.cls === '狙击枪' ? 0.004 : 0.009)) p.smartFire = false;
    }
  },
  /* 第 74 批：把自动战斗目标点推出敌方出生基地保护区（沿径向推到 r+1.6），避免贴边走进基地 */
  _clampGoalOutsideHome(team, g) {
    if (!g) return g;
    try {
      const homes = this.enemySpawnHomes(team) || [];
      for (const h of homes) {
        if (!h) continue;
        const dx = g.x - h.x, dz = g.z - h.z, d = Math.hypot(dx, dz) || 0.0001;
        const need = (h.r || 0) + 1.6;
        if (d < need) return { x: h.x + dx / d * need, z: h.z + dz / d * need };
      }
    } catch (e) { }
    return g;
  },
  playerGoal() {
    const p = this.player, mode = this.mode, ms = this.ms;
    if (mode === 'sd') {
      const site = this.map.sites[ms.plantSite];
      if (ms.roundPhase === 'planted' && ms.bomb) return { x: ms.bomb.x + rnd(-2.5, 2.5), z: ms.bomb.z + rnd(-2.5, 2.5) };
      return { x: site.x + 0.5, z: site.z + 0.5 };
    }
    if (mode === 'dom') {
      let best = null, bs = 1e9;
      for (const z of this.map.zones) {
        let s = dist2(p.pos.x, p.pos.z, z.x, z.z);
        if (z.owner === 1) s += 45;
        if (s < bs) { bs = s; best = z; }
      }
      return { x: best.x + rnd(-2, 2), z: best.z + rnd(-2, 2) };
    }
    if (mode === 'koth') {
      const z = this.map.hpSpots[ms.kothIdx] || this.map.hpSpots[0];
      return { x: z.x + rnd(-2.2, 2.2), z: z.z + rnd(-2.2, 2.2) };
    }
    if (mode === 'surv') {
      const t = p.smartTarget && p.smartTarget.alive ? p.smartTarget : this.nearestEnemyTo(p);
      if (t) return { x: t.pos.x + rnd(-3, 3), z: t.pos.z + rnd(-3, 3) };
      return { x: p.pos.x + rnd(-6, 6), z: p.pos.z + rnd(-6, 6) };
    }
    // 第 58 批：自动战斗不再冲进敌方出生基地追人；追人路线横穿基地时停在缓冲区外，没目标就巡控中场
    if (mode === 'kc') {
      const bt = this.kcPickTag ? this.kcPickTag(p) : null;
      if (bt) return { x: bt.x, z: bt.z };
      const ft = this.fieldTargetFor(p, p.smartTarget);
      if (ft) { const cg = this.clampPursuitGoal(p.team, p.pos.x, p.pos.z, ft.pos.x, ft.pos.z, 3.2); return { x: cg.x, z: cg.z }; }
      return this.frontlineGoal(p);
    }
    if (mode === 'war' || mode === 'armor') {
      const ft = this.fieldTargetFor(p, p.smartTarget);
      if (ft) { const cg = this.clampPursuitGoal(p.team, p.pos.x, p.pos.z, ft.pos.x, ft.pos.z, 3.2); return { x: cg.x, z: cg.z }; }
      let bl = null, bd = 34;
      for (const lt of (this.loots || [])) {
        if (!lt.alive || !this.lootUseful(p, lt)) continue;
        if (this.inEnemyHome(p.team, lt.x, lt.z, 1.0)) continue;
        const d = Math.sqrt(dist2(p.pos.x, p.pos.z, lt.x, lt.z)) - (lt.kind === 'weapon' ? 6 : 0);
        if (d < bd) { bd = d; bl = lt; }
      }
      if (bl) return { x: bl.x, z: bl.z };
      if (mode === 'war' && this.map && this.map.zones) {
        let wz = null, ws = 1e9;
        for (const z of this.map.zones) {
          let sc = dist2(p.pos.x, p.pos.z, z.x, z.z);
          let foes = 0; if (z.wc) for (let k = 1; k < 3; k++) foes += z.wc[k];
          if (z.owner === 0) sc += 500; else if (z.owner < 0) sc -= 180; else sc -= 360;
          if (foes > 0) sc -= 420;
          if (sc < ws) { ws = sc; wz = z; }
        }
        if (wz) { const j = this.jitterNear(wz.x, wz.z, Math.min(wz.r - 2.2, 3.6), p); return this.map.nav ? this.map.nav.nearestOpen(j.x, j.z, 4) : j; }
      }
      return this.frontlineGoal(p);
    }
    const ft = this.fieldTargetFor(p, p.smartTarget);
    if (ft) { const cg = this.clampPursuitGoal(p.team, p.pos.x, p.pos.z, ft.pos.x, ft.pos.z, 3.0); return { x: cg.x, z: cg.z }; }
    return this.frontlineGoal(p);
  },
  nearestEnemyTo(a) {
    let best = null, bd = 1e9;
    for (const o of this.actors) { if (!o.alive || o === a || !this.isEnemy(a, o)) continue; const d = dist2(a.pos.x, a.pos.z, o.pos.x, o.pos.z); if (d < bd) { bd = d; best = o; } }
    return best;
  },
  isEnemy(a, b) {
    if (!a || !b || a === b) return false;
    if (this.ffa) return true;
    return a.team !== b.team;
  },
  isEnemyTeam(team, other) { if (this.ffa) return true; return team !== other.team; },
  hasPerk(id) { return this.player && this.player.perks && this.player.perks.includes(id); },
  smokeBlocked(a, b) {
    for (const s of FX.smokes) {
      if (!s.active || s.grow < 0.35) continue;
      const r = s.r * clamp(s.grow / 0.7, 0, 1) * 0.85;
      if (segPointDist(a.x, a.y, a.z, b.x, b.y, b.z, s.pos.x, s.pos.y, s.pos.z) < r) return true;
    }
    return false;
  },
  canSee(a, b) {
    const eye = { x: a.pos.x, y: a.pos.y + (a.eyeH || 1.5) + 0.06, z: a.pos.z };
    const tgtY = b.stance === 'prone' ? 0.35 : b.stance === 'crouch' ? 0.80 : (b.isPlayer ? 1.42 : 1.2);
    const tgt = { x: b.pos.x, y: b.pos.y + tgtY, z: b.pos.z };
    if (this.smokeBlocked(eye, tgt)) return false;
    return losClear(this.map.colliders, eye, tgt);
  },
  /* ---------------- 玩家开火 ---------------- */
  playerShoot() {
    const p = this.player, w = p.wdef;
    if (!p || p.swimming) return false;   // 第 190 批：游泳中收枪，禁止开火（人机仍可单手还击但散布增大）
    this._lensFlash = Math.max(this._lensFlash || 0, 0.09);   // 第 66 批：枪口火光轻微照亮镜片灰尘
    const _trS = G.weaponTrait(w);   // 第 43 批：当前武器特性
    p.lastFireT = this.time; p.syncSlot();
    const origin = { x: p.pos.x, y: p.pos.y + (p.eyeH || 1.56) + 0.06 + Math.sin(p.bobT * 2) * 0.02, z: p.pos.z };
    const spread = p.curSpreadDeg() * DEG;
    const pellets = (w.pellets || 1);
    const pierceMax = 0;
    const maxRange = w.pellets ? 38 : 220;
    let yaw0 = p.yaw + p.kickYaw, pitch0 = p.pitch + p.kick;
    const tp = !!G.S.settings.thirdPerson;
    if (tp) {
      // 第三人称：以屏幕中心（相机视线）落点反推枪口方向，保证十字准心指哪打哪
      const ad = this.playerAimDir();
      yaw0 = Math.atan2(-ad.x, -ad.z); pitch0 = Math.asin(clamp(ad.y, -1, 1));
    }
    let anyHit = false, anyHead = false, anyKill = false, anyDmg = 0, anyDist = 0;
    if (G.S.stats) G.S.stats.shotsFired = (G.S.stats.shotsFired || 0) + 1; // 第 9 批：玩家资料命中率统计
    for (let i = 0; i < pellets; i++) {
      const er = spread * Math.sqrt(Math.random()), ea = rnd(TAU);
      const yw = yaw0 + Math.cos(ea) * er, pt = clamp(pitch0 + Math.sin(ea) * er, -1.5, 1.5);
      const dir = dirFromAngles(yw, pt);
      const wall = rayWorld(this.map.colliders, origin, dir, maxRange);
      let maxT = wall ? wall.t : maxRange;
      // 第 186 批：子弹打到河面（在河床/墙体之前）截停并溅水花
      const waterHit = (G.rayWater && this.map && this.map.waterY != null) ? G.rayWater(this.map, origin, dir, maxT) : null;
      if (waterHit) maxT = waterHit.t;
      // 沿弹道收集敌人，按最近目标结算
      const cands = [];
      for (const o of this.actors) {
        if (o === p || !o.alive || !this.isEnemy(p, o)) continue;
        const hit = rayActor(origin, dir, o, maxT);
        if (hit && hit.t < maxT) { hit.actor = o; cands.push(hit); }
      }
      // 第 15 批：玩家子弹可命中敌方 / 无人载具（对装甲载具减伤，火箭筒全额）
      if (this.vehicles && this.vehicles.length) {
        for (const v of this.vehicles) {
          if (!v.alive || v === p.vehicle) continue;
          if (v.driver && v.driver.team === p.team && v.driver !== p) continue;
          const hv = G.rayVehicle(origin, dir, v, maxT);
          if (hv && hv.t < maxT) { hv.veh = v; cands.push(hv); }
        }
      }
      cands.sort((a, b) => a.t - b.t);
      const hits = cands.slice(0, 1 + pierceMax);
      const endT = hits.length ? hits[hits.length - 1].t : maxT;
      const ex = origin.x + dir.x * endT, ey = origin.y + dir.y * endT, ez = origin.z + dir.z * endT;
      let sx = origin.x + dir.x * 0.9, sy = origin.y - 0.1, sz = origin.z + dir.z * 0.9;
      if (tp && p.flash) { const mw = p.muzzleWorld(); sx = mw.x; sy = mw.y; sz = mw.z; }
      else if (this.viewRoot && this.viewRoot.userData.flash) { this.viewRoot.userData.flash.getWorldPosition(_e2); sx = _e2.x; sy = _e2.y; sz = _e2.z; }
      // 第 187 批：曳光弹间隔（每 3 发 1 条；霰弹/狙击全曳光）+ 抛壳 + 枪口硝烟
      const _shotNo = (p._shotN = (p._shotN || 0) + 1);
      if (w.pellets || w.rocket || w.melee || w.cls === 'sniper' || _shotNo % 3 === 1) FX.tracer(sx, sy, sz, ex, ey, ez, 0xffe2a8, 0.04);
      if (i === 0 && !w.melee) {
        FX.burst(sx, sy, sz, 1, 0xc7cdd3, 0.42, 0.085, 0.40, { up: 0.30, g: -0.2, floor: p.pos.y + 0.05 });
        if (FX.casing && !w.rocket) {
          const _cyw = p.yaw || 0, _cfx = -Math.sin(_cyw), _cfz = -Math.cos(_cyw), _crx = Math.cos(_cyw), _crz = -Math.sin(_cyw);
          FX.casing(sx + _crx * 0.14 - _cfx * 0.10, sy - 0.06, sz + _crz * 0.14 - _cfz * 0.10, _crx * 1.35 + _cfx * rnd(0.1, 0.45), rnd(1.5, 2.2), _crz * 1.35 + _cfz * rnd(0.1, 0.45), p.pos.y + 0.02);
        }
      }
      if (hits.length) {
        for (const best of hits) {
          const hx = origin.x + dir.x * best.t, hy = origin.y + dir.y * best.t, hz = origin.z + dir.z * best.t;
          // 第 111 批：红色技能「致命一击」—— 玩家子弹 30% 概率伤害翻倍
          const _lethalMul = (!w.melee && !w.rocket && G.playerSkillOn && G.playerSkillOn(p, 'lethal') && Math.random() < 0.30) ? 2 : 1;
          if (best.veh) {
            const v = best.veh; if (!v.alive) continue;
            const vd = w.dmg * falloff(w, best.t) * (p.mods ? p.mods.dmg : 1) * (w.rocket ? 1.6 : 0.5) * weaponTraitDmgMul(w, best.t) * G.metaWeaponMul(p.mods, w) * G.metaDistMul(p.mods, best.t) * G.metaLowHpMul(p, 'lowHpDmg') * _lethalMul;
            if (this.damageVehicle(v, vd, p, { weapon: p.weapon, bullet: !w.rocket })) { anyHit = true; anyDmg += vd; anyDist = best.t; FX.burst(hx, hy, hz, 3, 0xffe2a0, 2.4, 0.05, 0.3, { up: 0.7 }); }
            continue;
          }
          const o = best.actor; if (!o || !o.alive) continue;
          const _wasAlive = o.alive;
          const dmg = w.dmg * falloff(w, best.t) * sniperRangeMul(w, best.t) * (p.mods ? p.mods.dmg : 1) * weaponTraitDmgMul(w, best.t) * G.metaWeaponMul(p.mods, w) * G.metaDistMul(p.mods, best.t) * G.metaLowHpMul(p, 'lowHpDmg') * (best.head ? 1.8 * weaponTraitHeadMul(w) * (p.mods ? p.mods.head : 1) : 1) * ((G.playerSkillOn && G.playerSkillOn(p, 'headhunter')) ? 1.25 : 1) * ((G.playerSkillOn && G.playerSkillOn(p, 'closerange') && best.t <= 10) ? 1.20 : 1) * ((p.mods && p.mods.crit && Math.random() < p.mods.crit) ? 1.6 * ((p.mods && p.mods.critDmg) || 1) : 1) * _lethalMul;
          const ok = o.takeDamage(dmg, p, { head: best.head, weapon: p.weapon, dist: best.t });
          if (ok) { anyHit = true; anyDmg += dmg; anyDist = Math.max(anyDist, best.t); if (best.head) anyHead = true; if (_wasAlive && !o.alive) anyKill = true; weaponTraitHit(p, w, o, dmg); FX.burst(hx, hy, hz, 5, 0xb3161b, 2.4 + Math.min(2.4, best.t * 0.03), 0.06, 0.34, { up: 0.65 }); }
        }
      } else if (waterHit) {
        if (G.waterSplash) G.waterSplash(this, waterHit.x, waterHit.y, waterHit.z, w.pellets ? 0.42 : 0.62, { sfx: i === 0, kind: 'bullet' });
      } else if (wall) {
        FX.burst(ex, ey, ez, 3, 0xffd28a, 2.2, 0.05, 0.25, { up: 0.7 });
      }
    }
    if (anyHit) { G.UI.hitmarker(anyHead, anyKill, anyDmg, anyDist); sfx('hit', { head: anyHead, kill: anyKill }); if (G.S.stats) G.S.stats.shotsHit = (G.S.stats.shotsHit || 0) + 1; }
  },
  playerMelee() {
    const p = this.player;
    if (!p || p.swimming) return;   // 第 190 批：游泳中无法近战
    const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
    const origin = { x: p.pos.x, y: p.pos.y + (p.eyeH || 1.56) - 0.16, z: p.pos.z };
    for (const o of this.actors) {
      if (!o.alive || !this.isEnemy(p, o)) continue;
      const dx = o.pos.x - p.pos.x, dz = o.pos.z - p.pos.z, d = Math.hypot(dx, dz);
      if (d > 2.6) continue;
      const dot = (dx * fx + dz * fz) / (d || 1);
      if (dot < 0.35) continue;
      const _mw = p.wdef || WMAP[p.weapon] || WMAP.knife;
      const _md = ((_mw && _mw.dmg) || 112) * ((p.mods && p.mods.melee) || 1) * weaponTraitDmgMul(_mw, d) * G.metaLowHpMul(p, 'lowHpDmg') * ((p.mods && p.mods.closeDmg) || 1);
      const _wAlive = o.alive;
      const ok = o.takeDamage(_md, p, { weapon: p.weapon || 'knife', melee: true, dist: d });
      if (ok) { weaponTraitHit(p, _mw, o, _md); G.UI.hitmarker(false, _wAlive && !o.alive, _md, d); FX.burst(o.pos.x, o.pos.y + 1.2, o.pos.z, 4, 0xb3161b, 2.2, 0.06, 0.35, { up: 0.6 }); }
      break;
    }
  },
  onPlayerHurt(dmg, attacker, opts) {
    G.UI.hurtFrom(attacker, dmg);
    sfx('hurt');
    if (this.player.autoBattle || this.player.autoPath) { /* 自动移动时被打，重新规划 */ this.player.repathT = 0; }
  },

  /* ---------------- 死亡 / 连杀 / 回放 ---------------- */
  /* ================= 第五批：第三人称视角 / 火箭筒 / 5 个新技能 / 子弹箱掉落 ================= */
  toggleView(force) {
    const S = G.S;
    const next = force != null ? !!force : !S.settings.thirdPerson;
    S.settings.thirdPerson = next; G.persist();
    const p = this.player;
    if (p && this.state === 'battle') {
      if (next) {
        if (p.ensureMesh) {
          p.ensureMesh();
          const key = p.weapon + '|' + ((p.wdef && p.wdef.optic) || '') + '|' + ((p.wdef && p.wdef.attName) || '') + '|' + ((G.equippedGunSkin && G.equippedGunSkin(p.weapon)) || '');
          if (p._meshKey && p._meshKey !== key) p.rebuildMesh();
          p._meshKey = key;
          if (p.mesh) { p.mesh.visible = p.alive && this.subState === 'playing'; p.mesh.position.set(p.pos.x, p.pos.y, p.pos.z); p.mesh.rotation.set(0, p.yaw, 0); }
        }
        if (this.viewRoot) this.viewRoot.visible = false;
      } else {
        if (p.mesh) p.mesh.visible = false;
        if (this.viewRoot) this.viewRoot.visible = !(p.adsK > 0.85 && p.wdef.zoom > 2);
      }
      this.camSnap = true;
    } else if (p && p.mesh) { p.mesh.visible = false; }
    sfx('ui');
    if (G.UI && G.UI.toast && this.isTouch) G.UI.toast(next ? '👁 已切换第三人称越肩视角' : '👁 已切换第一人称视角');
    if (G.UI && G.UI.syncViewBtn) G.UI.syncViewBtn();
    return next;
  },
  thirdOn() { return !!G.S.settings.thirdPerson; },
  playerAimDir() {
    const p = this.player;
    if (G.S.settings.thirdPerson && this.camera) {
      // 第 25 批修复：第三人称射击方向按「玩家当前 yaw/pitch + 与 updateCamera 完全一致的越肩机位」解析计算，
      // 不再读取上一帧的相机四元数 —— 开火发生在 updateCamera 之前，原来慢一帧，快速转向/测试同步瞄准时会打空。
      // 第 57 批：机位改走 thirdCamBase() 的 3D 防穿解算，相机与瞄准零偏差
      const cb = this.thirdCamBase();
      const co = { x: cb.cx, y: cb.cy, z: cb.cz };
      const py = clamp(p.pitch + p.kick * 0.35, -1.35, 1.35), yw = p.yaw + p.kickYaw * 0.35;
      const tx = p.pos.x - Math.sin(yw) * Math.cos(py) * 32, ty = cb.eyeY + Math.sin(py) * 32, tz = p.pos.z - Math.cos(yw) * Math.cos(py) * 32;
      let cdx = tx - co.x, cdy = ty - co.y, cdz = tz - co.z; const cl = Math.hypot(cdx, cdy, cdz) || 1;
      cdx /= cl; cdy /= cl; cdz /= cl;
      const cd = { x: cdx, y: cdy, z: cdz };
      const wh = rayWorld(this.map.colliders, co, cd, 180);
      const tt = wh ? wh.t + 1.5 : 80;
      const ax = co.x + cd.x * tt, ay = co.y + cd.y * tt, az = co.z + cd.z * tt;
      const ox = p.pos.x, oy = p.pos.y + (p.eyeH || 1.56) + 0.06, oz = p.pos.z;
      const dx = ax - ox, dy = ay - oy, dz = az - oz, L = Math.hypot(dx, dy, dz) || 1;
      return { x: dx / L, y: dy / L, z: dz / L };
    }
    const d = dirFromAngles(p.yaw + p.kickYaw, p.pitch + p.kick);
    return { x: d.x, y: d.y, z: d.z };
  },
  /* ---------- 火箭筒：实体火箭弹（玩家与人机共用） ---------- */
  playerRocket() {
    const p = this.player, w = p.wdef, tp = !!G.S.settings.thirdPerson;
    p.lastFireT = this.time; p.syncSlot();
    const ad = tp ? this.playerAimDir() : dirFromAngles(p.yaw + p.kickYaw, p.pitch + p.kick);
    const spread = p.curSpreadDeg() * DEG;
    const er = spread * Math.sqrt(Math.random()), ea = rnd(TAU);
    const yw = Math.atan2(-ad.x, -ad.z) + Math.cos(ea) * er;
    const pt = clamp(Math.asin(clamp(ad.y, -1, 1)) + Math.sin(ea) * er, -1.45, 1.45);
    const dir = dirFromAngles(yw, pt);
    const org = new THREE.Vector3();
    if (tp && p.flash) { const mw = p.muzzleWorld(); org.set(mw.x, mw.y, mw.z); }
    else if (this.viewRoot && this.viewRoot.userData.flash) { this.viewRoot.userData.flash.getWorldPosition(org); }
    else org.set(p.pos.x, p.pos.y + (p.eyeH || 1.56) + 0.02, p.pos.z);
    this.spawnRocket(p, org, dir, w);
    this.shake = Math.max(this.shake, 0.16);
  },
  spawnRocket(owner, origin, dir, w) {
    if (!this.rockets) this.rockets = [];
    const grp = new THREE.Group();
    const bodyC = owner && owner.isBot && owner.team !== 0 ? 0x4a3c3a : 0x3c4449;
    const body = new THREE.Mesh(UNIT_CYL, mat(bodyC)); body.rotation.x = Math.PI / 2; body.scale.set(0.11, 0.58, 0.11); grp.add(body);
    const noseC = w.rarity === 'legend' ? 0xffb03c : w.rarity === 'epic' ? 0xc68bff : 0xd6dde3;
    const nose = new THREE.Mesh(UNIT_CONE, mat(noseC)); nose.rotation.x = -Math.PI / 2; nose.scale.set(0.13, 0.24, 0.13); nose.position.z = -0.4; grp.add(nose);
    const flame = new THREE.Mesh(UNIT_SPH, new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.9 }));
    flame.scale.set(0.15, 0.15, 0.38); flame.position.z = 0.42; grp.add(flame);
    grp.position.copy(origin);
    grp.lookAt(origin.x + dir.x, origin.y + dir.y, origin.z + dir.z);
    this.fxGroup.add(grp);
    const speed = w.homing ? 30 : (w.id === 'm202' ? 36 : 40);
    this.rockets.push({ pos: origin.clone(), dir: new THREE.Vector3(dir.x, dir.y, dir.z), speed, grp, flame, owner, w, t: 0, life: 4.6, homing: !!w.homing, smokeT: 0 });
  },
  updateRockets(dt) {
    const rs = this.rockets; if (!rs || !rs.length) return;
    for (let i = rs.length - 1; i >= 0; i--) {
      const r = rs[i]; r.t += dt;
      const w = r.w;
      // 制导（标枪）：向准星前方最近的敌人缓慢转向
      if (r.homing && r.owner) {
        let tgt = null, bd = 48;
        for (const a of this.actors) {
          if (!a.alive || !this.isEnemy(r.owner, a)) continue;
          const dx = a.pos.x - r.pos.x, dy = (a.pos.y + 1.0) - r.pos.y, dz = a.pos.z - r.pos.z;
          const d = Math.hypot(dx, dy, dz) || 1;
          if (d > bd) continue;
          const dot = (dx * r.dir.x + dy * r.dir.y + dz * r.dir.z) / d;
          if (dot < 0.35) continue;
          bd = d; tgt = a;
        }
        if (tgt) {
          const dx = tgt.pos.x - r.pos.x, dy = (tgt.pos.y + 1.0) - r.pos.y, dz = tgt.pos.z - r.pos.z;
          const L = Math.hypot(dx, dy, dz) || 1, k = Math.min(1, dt * 3.4);
          r.dir.x = lerp(r.dir.x, dx / L, k); r.dir.y = lerp(r.dir.y, dy / L, k); r.dir.z = lerp(r.dir.z, dz / L, k);
          const dl = Math.hypot(r.dir.x, r.dir.y, r.dir.z) || 1; r.dir.x /= dl; r.dir.y /= dl; r.dir.z /= dl;
        }
      }
      const stepLen = r.speed * dt, sub = Math.max(1, Math.ceil(stepLen / 0.6));
      let boom = false, bx = r.pos.x, by = r.pos.y, bz = r.pos.z;
      const lim = this.map.size / 2 - 1;
      const _wyR = (this.map && this.map.waterY != null) ? this.map.waterY : null;
      for (let s = 0; s < sub && !boom; s++) {
        const sd = dt / sub;
        const nx = r.pos.x + r.dir.x * r.speed * sd, ny = r.pos.y + r.dir.y * r.speed * sd, nz = r.pos.z + r.dir.z * r.speed * sd;
        // 第 186 批：火箭弹/榴弹打到河面 → 改在河面炸开水柱
        if (_wyR != null && r.pos.y > _wyR && ny <= _wyR && G.waterVisibleAt && G.waterVisibleAt(this.map, nx, nz)) { boom = true; bx = nx; by = _wyR; bz = nz; break; }
        if (ny <= 0.15) { boom = true; bx = nx; by = 0.25; bz = nz; break; }
        if (Math.abs(nx) > lim || Math.abs(nz) > lim) { boom = true; bx = nx; by = Math.max(0.25, ny); bz = nz; break; }
        if (ny < 7.5) {
          for (const c of this.map.colliders) {
            if (c.top < 0.5) continue;
            if (G.colPointHit(c, nx, nz, 0.14) && ny < c.top + 0.1 && ny > (c.miny || 0) - 0.15) { boom = true; break; }
          }
        }
        if (boom) { bx = nx; by = Math.max(0.25, ny); bz = nz; break; }
        for (const a of this.actors) {
          if (!a.alive || a === r.owner || a.vehicle) continue;
          if (r.owner && !this.isEnemy(r.owner, a)) continue;
          const d = Math.hypot(a.pos.x - nx, a.pos.z - nz);
          if (d < 1.25 && ny > a.pos.y - 0.2 && ny < a.pos.y + 2.05) { boom = true; bx = nx; by = ny; bz = nz; break; }
        }
        // 第 15 批：火箭弹命中载具判定（命中即爆炸 → explodeAt 结算载具 / 可破坏物伤害）
        if (!boom && this.vehicles && this.vehicles.length) {
          for (const v of this.vehicles) {
            if (!v.alive) continue;
            if (r.owner && v === r.owner.vehicle) continue;
            if (r.owner && v.driver && v.driver.team === r.owner.team && v.driver !== r.owner) continue;
            const vd = v.hitC();
            const dvx = nx - vd.x, dvy = ny - vd.y, dvz = nz - vd.z, hr = v.def.radius + 0.55;
            if (dvx * dvx + dvy * dvy + dvz * dvz < hr * hr) { boom = true; bx = nx; by = ny; bz = nz; break; }
          }
        }
        r.pos.set(nx, ny, nz);
      }
      r.grp.position.copy(r.pos);
      r.grp.lookAt(r.pos.x + r.dir.x, r.pos.y + r.dir.y, r.pos.z + r.dir.z);
      r.flame.scale.set(0.14 + rnd(0, 0.05), 0.14 + rnd(0, 0.05), 0.3 + rnd(0, 0.22));
      r.flame.material.color.setHex(Math.random() < 0.5 ? 0xffa040 : 0xffd27a);
      r.smokeT -= dt;
      if (r.smokeT <= 0) { r.smokeT = 0.05; FX.burst(r.pos.x - r.dir.x * 0.5, r.pos.y - r.dir.y * 0.5, r.pos.z - r.dir.z * 0.5, 1, 0x9aa4ad, 0.45, 0.12, 0.5, { up: 0.2, g: -0.2 }); }
      if (r.t > r.life) boom = true;
      if (boom) {
        this.fxGroup.remove(r.grp); rs.splice(i, 1);
        const _wetR = _wyR != null && G.waterVisibleAt && G.waterVisibleAt(this.map, bx, bz);
        if (!_wetR) FX.smoke(bx, by + 0.5, bz, 2.8, 3.6);
        this.explodeAt(bx, Math.max(0.3, by), bz, w.blast || 6.4, w.blastDmg || w.dmg || 150, r.owner, w.id, { explosive: true, fx: 1.55 });
      }
    }
  },
  /* ---------- 新技能 1：蜂群无人机（自动追踪电击） ---------- */
  /* ============ 第 138 批：连杀技能高清贴图实体（侦察无人机 / 干扰机 / EMP 装置 / 迫击炮管 / 落点炮弹） ============ */
  spawnReconDrone(owner, jammer) {
    if (!this.streakProps) this.streakProps = [];
    const grp = new THREE.Group();
    const baseKind = jammer ? 'jammer' : 'uav', wingKind = jammer ? 'jammerWing' : 'uavWing';
    const bodyCol = jammer ? 0x23282e : 0xc9d3d8, wingCol = jammer ? 0x3a4048 : 0x8fa0aa;
    const body = new THREE.Mesh(UNIT_BOX, streakMat(baseKind, bodyCol)); body.scale.set(0.55, 0.22, 1.3); grp.add(body);
    const wing = new THREE.Mesh(UNIT_BOX, streakMat(wingKind, wingCol)); wing.scale.set(3.1, 0.08, 0.5); wing.position.z = 0.1; grp.add(wing);
    const tail = new THREE.Mesh(UNIT_BOX, streakMat(baseKind, bodyCol)); tail.scale.set(1.0, 0.07, 0.32); tail.position.z = 0.78; grp.add(tail);
    const vfin = new THREE.Mesh(UNIT_BOX, streakMat(wingKind, wingCol)); vfin.scale.set(0.07, 0.34, 0.32); vfin.position.set(0, 0.2, 0.8); grp.add(vfin);
    let dish = null;
    if (jammer) {
      dish = new THREE.Mesh(UNIT_CYL, streakMat('jammerDish', 0xb87333)); dish.scale.set(0.52, 0.07, 0.52); dish.position.set(0, -0.2, 0); dish.rotation.x = 0.45; grp.add(dish);
      const mast = new THREE.Mesh(UNIT_CYL, streakMat('jammer', 0x3a4048)); mast.scale.set(0.05, 0.5, 0.05); mast.position.set(0, 0.28, 0.5); grp.add(mast);
    } else {
      const pod = new THREE.Mesh(UNIT_CYL, streakMat('drone', 0x2a3238)); pod.rotation.x = Math.PI / 2; pod.scale.set(0.2, 0.7, 0.2); pod.position.set(0, -0.16, 0); grp.add(pod);
    }
    const eye = new THREE.Mesh(UNIT_SPH, new THREE.MeshBasicMaterial({ color: jammer ? 0xff5a3a : 0x66d8ff })); eye.scale.setScalar(0.13); eye.position.set(0, -0.04, -0.68); grp.add(eye);
    grp.position.set(owner.pos.x + 3, 11, owner.pos.z + 3);
    this.fxGroup.add(grp);
    this.streakProps.push({ kind: jammer ? 'jammer' : 'uav', grp, dish, eye, owner, t: 0, life: 15, ang: rnd(0, TAU), r: jammer ? 5.4 : 6.6, y: jammer ? 9.6 : 11.6 });
  },
  spawnEmpDevice(owner) {
    if (!this.streakProps) this.streakProps = [];
    const grp = new THREE.Group();
    const base = new THREE.Mesh(UNIT_CYL, streakMat('emp', 0x2c343a)); base.scale.set(0.7, 0.34, 0.7); base.position.y = 0.17; grp.add(base);
    const core = new THREE.Mesh(UNIT_SPH, new THREE.MeshBasicMaterial({ color: 0x66e0ff })); core.scale.setScalar(0.28); core.position.y = 0.55; grp.add(core);
    const ringM = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.045, 6, 20), new THREE.MeshBasicMaterial({ color: 0x8feaff })); ringM.rotation.x = Math.PI / 2; ringM.position.y = 0.55; grp.add(ringM);
    grp.position.set(owner.pos.x, 0, owner.pos.z);
    this.fxGroup.add(grp);
    this.streakProps.push({ kind: 'emp', grp, core, ring: ringM, owner, t: 0, life: 2.2, ang: 0, r: 0, y: 0 });
  },
  spawnMortarTubes(owner) {
    if (!this.streakProps) this.streakProps = [];
    const fx = -Math.sin(owner.yaw || 0), fz = -Math.cos(owner.yaw || 0);
    const grp = new THREE.Group();
    for (const sx of [-0.75, 0.75]) {
      const tube = new THREE.Mesh(UNIT_CYL, streakMat('mortar', 0x4a5638)); tube.scale.set(0.24, 1.7, 0.24); tube.rotation.x = -0.5; tube.rotation.z = sx * 0.12; tube.position.set(sx, 0.74, 0); grp.add(tube);
      const bip = new THREE.Mesh(UNIT_BOX, streakMat('mortar', 0x3a4046)); bip.scale.set(0.08, 0.8, 0.08); bip.position.set(sx, 0.38, 0.28); grp.add(bip);
      const plate = new THREE.Mesh(UNIT_CYL, streakMat('mortar', 0x3a4046)); plate.scale.set(0.5, 0.08, 0.5); plate.position.set(sx, 0.04, -0.25); grp.add(plate);
    }
    grp.position.set(owner.pos.x + fx * 1.6, 0, owner.pos.z + fz * 1.6);
    grp.rotation.y = owner.yaw || 0;
    this.fxGroup.add(grp);
    this.streakProps.push({ kind: 'mortar', grp, owner, t: 0, life: 7.5, ang: 0, r: 0, y: 0 });
  },
  updateStreakProps(dt) {
    const ps = this.streakProps; if (!ps || !ps.length) return;
    for (let i = ps.length - 1; i >= 0; i--) {
      const pr = ps[i]; pr.t += dt;
      if (pr.kind === 'uav' || pr.kind === 'jammer') {
        const o = pr.owner;
        if (!o) { this.fxGroup.remove(pr.grp); ps.splice(i, 1); continue; }
        pr.ang += dt * (pr.kind === 'jammer' ? 1.2 : 0.85);
        const cx = o.pos.x + Math.cos(pr.ang) * pr.r, cz = o.pos.z + Math.sin(pr.ang) * pr.r;
        pr.grp.position.set(cx, pr.y + Math.sin(pr.t * 2.1) * 0.25, cz);
        pr.grp.rotation.set(0, -pr.ang + Math.PI / 2, Math.sin(pr.t * 2.6) * 0.14);
        if (pr.dish) { pr.dish.rotation.y += dt * 4.5; pr.dish.rotation.x = 0.45 + Math.sin(pr.t * 5) * 0.2; }
        if (pr.eye) pr.eye.scale.setScalar(0.11 + 0.05 * Math.abs(Math.sin(pr.t * 6)));
      } else if (pr.kind === 'emp') {
        pr.grp.rotation.y += dt * 5;
        const k = Math.max(0.001, 1 - pr.t / pr.life);
        pr.grp.scale.setScalar(0.6 + 0.4 * Math.min(1, pr.t * 6));
        if (pr.core) pr.core.scale.setScalar(0.22 + 0.12 * Math.abs(Math.sin(pr.t * 18)) * k);
      } else if (pr.kind === 'mortar') {
        if (pr.t < 0.8) pr.grp.position.x += Math.sin(pr.t * 60) * 0.004;   // 开火后座抖动
      }
      if (pr.t >= pr.life) { this.fxGroup.remove(pr.grp); ps.splice(i, 1); }
    }
  },
  /* 第 142 批：五连杀特殊武器 —— 重型喷火器（部署后自动转向敌人，向前方扇形持续喷火灼烧） */
  spawnFlamer(owner) {
    if (!this.flamers) this.flamers = [];
    const fx = -Math.sin(owner.yaw), fz = -Math.cos(owner.yaw);
    let px = owner.pos.x + fx * 1.2, pz = owner.pos.z + fz * 1.2;
    if (this.map.nav && this.map.nav.nearestOpen) { const pt = this.map.nav.nearestOpen(px, pz, 2.5); px = pt.x; pz = pt.z; }
    const grp = new THREE.Group();
    const base = new THREE.Mesh(UNIT_CYL, streakMat('flamerBase', 0x3a3f44)); base.scale.set(0.86, 0.28, 0.86); base.position.y = 0.14; grp.add(base);
    const tank = new THREE.Mesh(UNIT_CYL, streakMat('flamerTank', owner.isBot ? 0x7a3428 : 0xb84a2a)); tank.scale.set(0.42, 0.74, 0.42); tank.position.set(0, 0.62, -0.28); grp.add(tank);
    const tank2 = new THREE.Mesh(UNIT_CYL, streakMat('flamerTank', 0xd06a32)); tank2.scale.set(0.32, 0.6, 0.32); tank2.position.set(0.3, 0.55, -0.24); grp.add(tank2);
    const post = new THREE.Mesh(UNIT_CYL, streakMat('flamer', 0x24282c)); post.scale.set(0.3, 0.5, 0.3); post.position.set(0, 0.45, 0.08); grp.add(post);
    const head = new THREE.Group(); head.position.y = 0.84;
    const body = new THREE.Mesh(UNIT_BOX, streakMat('flamer', 0x2d3338)); body.scale.set(0.36, 0.3, 0.46); head.add(body);
    const nozzle = new THREE.Mesh(UNIT_CYL, streakMat('flamerNozzle', 0x1a1d20)); nozzle.rotation.x = Math.PI / 2; nozzle.scale.set(0.17, 0.86, 0.17); nozzle.position.set(0, 0.02, 0.52); head.add(nozzle);
    const pilot = new THREE.Mesh(UNIT_SPH, new THREE.MeshBasicMaterial({ color: owner.isBot ? 0xff6a4a : 0xffb040 })); pilot.scale.setScalar(0.1); pilot.position.set(0, 0, 0.95); pilot.visible = false; head.add(pilot);
    const flame = new THREE.Mesh(UNIT_CONE, new THREE.MeshBasicMaterial({ color: owner.isBot ? 0xff5a3a : 0xff7a28, transparent: true, opacity: 0, depthWrite: false }));
    flame.rotation.x = -Math.PI / 2; flame.position.set(0, 0, 3.7); flame.scale.set(2.2, 6.4, 2.2); head.add(flame);
    const flameCore = new THREE.Mesh(UNIT_CONE, new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0, depthWrite: false }));
    flameCore.rotation.x = -Math.PI / 2; flameCore.position.set(0, 0, 2.7); flameCore.scale.set(1.0, 4.8, 1.0); head.add(flameCore);
    grp.add(head); grp.position.set(px, 0, pz); grp.rotation.y = owner.yaw;
    this.fxGroup.add(grp);
    this.flamers.push({ owner, x: px, z: pz, grp, head, flame, flameCore, pilot, ang: owner.yaw, t: 0, life: owner.isBot ? 8 : 12, cd: 0, dmg: owner.isBot ? 5 : 8, interval: owner.isBot ? 0.16 : 0.11, range: owner.isBot ? 9 : 11.5, _k: 0 });
  },
  updateFlamers(dt) {
    const fl = this.flamers; if (!fl || !fl.length) return;
    for (let i = fl.length - 1; i >= 0; i--) {
      const u = fl[i], o = u.owner; u.t += dt; u.cd -= dt;
      let tgt = null, bd = u.range;
      if (o) for (const a of this.actors) {
        if (!a.alive || !this.isEnemy(o, a)) continue;
        const dd = dist2(u.x, u.z, a.pos.x, a.pos.z);
        if (dd < bd && this.losBetween(u.x, 1.0, u.z, a.pos.x, a.pos.y + 1.1, a.pos.z)) { bd = dd; tgt = a; }
      }
      let spraying = false;
      if (tgt) {
        spraying = true;
        const ang = Math.atan2(tgt.pos.x - u.x, tgt.pos.z - u.z);
        let da = ang - u.ang; while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU;
        u.ang += clamp(da, -3.4 * dt, 3.4 * dt);
        if (u.head) u.head.rotation.y = u.ang;
        if (u.cd <= 0) {
          u.cd = u.interval;
          const fx = Math.sin(u.ang), fz = Math.cos(u.ang);
          for (const a of this.actors) {
            if (!a.alive || !this.isEnemy(o, a)) continue;
            const dx = a.pos.x - u.x, dz = a.pos.z - u.z, dd = Math.hypot(dx, dz);
            if (dd > u.range + 0.8) continue;
            const dot = (dx * fx + dz * fz) / Math.max(0.001, dd);
            if (dot < 0.86 && dd > 1.8) continue;   // 约 ±30° 扇形火舌
            if (!this.losBetween(u.x, 1.0, u.z, a.pos.x, a.pos.y + 1.0, a.pos.z)) continue;
            const dm = u.dmg * (o.isBot ? clamp((o.skill ? o.skill.dmg : 1) * 0.8, 0.5, 1) : 1);
            a.takeDamage(dm, o, { weapon: 'streak_flamer', head: false });
            if (Math.random() < 0.55) FX.burst(a.pos.x, a.pos.y + 1.0, a.pos.z, 2, o.isBot ? 0xff5a3a : 0xff8a2a, 1.4, 0.05, 0.28, { up: 0.7 });
          }
          for (let k = 0; k < 2; k++) {
            const dist = rnd(1.5, u.range * 0.8);
            FX.burst(u.x + fx * dist, 1.0, u.z + fz * dist, 2, k ? 0xffb040 : 0xff5a1a, 1.2, 0.05, 0.5, { up: 0.5 });
          }
          if (this.player && dist2(this.player.pos.x, this.player.pos.z, u.x, u.z) < 30) sfx('flamerFire');
        }
      } else if (u.cd < 0) u.cd = 0.1;
      if (u.flame) {
        u._k = lerp(u._k || 0, spraying ? 1 : 0, Math.min(1, dt * 10));
        u.flame.material.opacity = (0.34 + 0.12 * Math.sin(u.t * 26)) * u._k;
        u.flameCore.material.opacity = (0.6 + 0.15 * Math.sin(u.t * 34)) * u._k;
        u.flame.scale.set(2.2, 6.4 + 0.4 * Math.sin(u.t * 24), 2.2);
        u.flameCore.scale.set(1.0, 4.8 + 0.3 * Math.sin(u.t * 30), 1.0);
      }
      if (u.pilot) u.pilot.visible = spraying;
      if (u.t >= u.life) {
        FX.burst(u.x, 0.7, u.z, 8, 0xff9a40, 3, 0.08, 0.35, { up: 0.8 });
        this.fxGroup.remove(u.grp); fl.splice(i, 1);
        if (o && o.isPlayer) G.UI.toast('重型喷火器时间结束');
      }
    }
  },
  spawnDrones(owner) {
    if (!this.drones) this.drones = [];
    const n = owner.isBot ? 3 : 6;
    for (let i = 0; i < n; i++) {
      const grp = new THREE.Group();
      // 第 138 批：蜂群无人机改用高清碳纤维贴图材质 + 4 旋翼
      const body = new THREE.Mesh(UNIT_BOX, streakMat('drone', 0x2a3238)); body.scale.set(0.32, 0.1, 0.42); grp.add(body);
      const arm = new THREE.Mesh(UNIT_BOX, streakMat('droneDark', 0x151b20)); arm.scale.set(0.62, 0.03, 0.08); arm.position.y = 0.05; grp.add(arm);
      const arm2 = new THREE.Mesh(UNIT_BOX, streakMat('droneDark', 0x151b20)); arm2.scale.set(0.08, 0.03, 0.62); arm2.position.y = 0.05; grp.add(arm2);
      const rotors = [];
      for (const rp of [[-0.29, 0.075, -0.29], [0.29, 0.075, -0.29], [-0.29, 0.075, 0.29], [0.29, 0.075, 0.29]]) {
        const rm = new THREE.Mesh(UNIT_CYL, streakMat('droneRotor', 0x1a2026)); rm.scale.set(0.24, 0.012, 0.24); rm.position.set(rp[0], rp[1], rp[2]); grp.add(rm); rotors.push(rm);
      }
      const eye = new THREE.Mesh(UNIT_SPH, new THREE.MeshBasicMaterial({ color: owner.isBot ? 0xff6a5a : 0x7fe8ff })); eye.scale.setScalar(0.12); eye.position.set(0, -0.03, -0.22); grp.add(eye);
      grp.position.set(owner.pos.x + rnd(-1, 1), owner.pos.y + 2.4, owner.pos.z + rnd(-1, 1));
      this.fxGroup.add(grp);
      this.drones.push({ owner, grp, eye, rotors, ang: (i / n) * TAU, r: 2.0 + (i % 2) * 0.7, y: 2.2 + (i % 3) * 0.25, t: 0, life: owner.isBot ? 6.5 : 8, cd: rnd(0.15, 0.55) });
    }
  },
  updateDrones(dt) {
    const ds = this.drones; if (!ds || !ds.length) return;
    for (let i = ds.length - 1; i >= 0; i--) {
      const d = ds[i], o = d.owner; d.t += dt;
      if (!o) { this.fxGroup.remove(d.grp); ds.splice(i, 1); continue; }
      d.ang += dt * 1.5;
      const tx = o.pos.x + Math.cos(d.ang) * d.r, tz = o.pos.z + Math.sin(d.ang) * d.r;
      const k = Math.min(1, dt * 5);
      d.grp.position.x = lerp(d.grp.position.x, tx, k);
      d.grp.position.z = lerp(d.grp.position.z, tz, k);
      d.grp.position.y = o.pos.y + d.y + Math.sin(d.t * 5 + i) * 0.12;
      d.grp.rotation.y += dt * 4;
      if (d.rotors) for (const rm of d.rotors) rm.rotation.y += dt * 55;   // 第 138 批：旋翼高速旋转
      d.cd -= dt;
      if (d.cd <= 0) {
        let tgt = null, bd = 28;
        for (const a of this.actors) {
          if (!a.alive || !this.isEnemy(o, a)) continue;
          const dd = dist2(d.grp.position.x, d.grp.position.z, a.pos.x, a.pos.z);
          if (dd < bd && this.losBetween(d.grp.position.x, d.grp.position.y, d.grp.position.z, a.pos.x, a.pos.y + 1.2, a.pos.z)) { bd = dd; tgt = a; }
        }
        d.cd = o.isBot ? 0.85 : 0.42;
        if (tgt) {
          FX.tracer(d.grp.position.x, d.grp.position.y - 0.08, d.grp.position.z, tgt.pos.x, tgt.pos.y + 1.22, tgt.pos.z, 0x7fe8ff, 0.05);
          FX.burst(tgt.pos.x, tgt.pos.y + 1.2, tgt.pos.z, 3, 0x7fe8ff, 2.2, 0.06, 0.25, { up: 0.5 });
          const dm = (o.isBot ? 6.5 : 11) * (o.isBot ? clamp(o.skill ? o.skill.dmg : 1, 0.5, 1.05) : 1);
          tgt.takeDamage(dm, o, { weapon: 'streak_drone', head: false });
          if (this.player && dist2(this.player.pos.x, this.player.pos.z, tgt.pos.x, tgt.pos.z) < 32) sfx('droneZap');   // 第 137 批：蜂群无人机专属电击音
        }
      }
      if (d.t >= d.life) { this.fxGroup.remove(d.grp); ds.splice(i, 1); }
    }
  },
  /* ---------- 新技能 2：哨戒炮塔（自动扫射） ---------- */
  spawnTurret(owner) {
    if (!this.turrets) this.turrets = [];
    const fx = -Math.sin(owner.yaw), fz = -Math.cos(owner.yaw);
    let px = owner.pos.x + fx * 1.2, pz = owner.pos.z + fz * 1.2;
    if (this.map.nav && this.map.nav.nearestOpen) { const pt = this.map.nav.nearestOpen(px, pz, 2.5); px = pt.x; pz = pt.z; }
    const grp = new THREE.Group();
    // 第 138 批：哨戒机枪换高清金属贴图材质（警示斜纹 / 散热栅格 / 装甲护盾 / 弹药箱）
    const base = new THREE.Mesh(UNIT_CYL, streakMat('turretBase', 0x3a4147)); base.scale.set(0.9, 0.32, 0.9); base.position.y = 0.16; grp.add(base);
    const post = new THREE.Mesh(UNIT_CYL, streakMat('turret', 0x2c3238)); post.scale.set(0.5, 0.55, 0.5); post.position.y = 0.55; grp.add(post);
    const head = new THREE.Group(); head.position.y = 0.98;
    const body = new THREE.Mesh(UNIT_BOX, streakMat('turretBody', owner.isBot ? 0x4a3a38 : 0x44525c)); body.scale.set(0.5, 0.34, 0.58); head.add(body);
    const shield = new THREE.Mesh(UNIT_BOX, streakMat('turret', 0x4d5860)); shield.scale.set(0.68, 0.46, 0.08); shield.position.set(0, 0.04, -0.32); head.add(shield);
    const ammo = new THREE.Mesh(UNIT_BOX, streakMat('turretBody', 0x6a5a3a)); ammo.scale.set(0.22, 0.3, 0.3); ammo.position.set(0.38, -0.06, 0.02); head.add(ammo);
    const barrel = new THREE.Mesh(UNIT_CYL, streakMat('turretBody', 0x1d2328)); barrel.rotation.x = Math.PI / 2; barrel.scale.set(0.13, 0.72, 0.13); barrel.position.set(0, 0.04, 0.5); head.add(barrel);
    const eye = new THREE.Mesh(UNIT_SPH, new THREE.MeshBasicMaterial({ color: owner.isBot ? 0xff5a4a : 0x6ff0c0 })); eye.scale.setScalar(0.12); eye.position.set(0, 0.14, 0.24); head.add(eye);
    grp.add(head);
    grp.position.set(px, 0, pz);
    this.fxGroup.add(grp);
    this.turrets.push({ owner, x: px, z: pz, grp, head, eye, t: 0, life: owner.isBot ? 12 : 18, cd: 0.5, dmg: owner.isBot ? 7 : 11, interval: owner.isBot ? 0.18 : 0.1, range: owner.isBot ? 22 : 26 });
  },
  updateTurrets(dt) {
    const tu = this.turrets; if (!tu || !tu.length) return;
    for (let i = tu.length - 1; i >= 0; i--) {
      const u = tu[i], o = u.owner; u.t += dt; u.cd -= dt;
      let tgt = null, bd = u.range;
      if (o) {
        for (const a of this.actors) {
          if (!a.alive || !this.isEnemy(o, a)) continue;
          const dd = dist2(u.x, u.z, a.pos.x, a.pos.z);
          if (dd < bd && this.losBetween(u.x, 1.0, u.z, a.pos.x, a.pos.y + 1.15, a.pos.z)) { bd = dd; tgt = a; }
        }
      }
      if (tgt) {
        const ang = Math.atan2(tgt.pos.x - u.x, tgt.pos.z - u.z);
        u.head.rotation.y = ang;
        if (u.cd <= 0) {
          u.cd = u.interval;
          const mx = u.x + Math.sin(ang) * 0.85, mz = u.z + Math.cos(ang) * 0.85;
          FX.tracer(mx, 1.0, mz, tgt.pos.x + rnd(-0.25, 0.25), tgt.pos.y + 1.15, tgt.pos.z + rnd(-0.25, 0.25), o.isBot ? 0xff9a86 : 0xffe2a0, 0.045);
          FX.flash(mx, 1.0, mz, 0.55, 0.06);
          const dm = u.dmg * (o.isBot ? clamp((o.skill ? o.skill.dmg : 1) * 0.8, 0.5, 1) : 1);
          tgt.takeDamage(dm, o, { weapon: 'streak_turret', head: false });
          if (this.player && dist2(this.player.pos.x, this.player.pos.z, u.x, u.z) < 28) sfx('sentryFire');   // 第 137 批：哨戒机枪专属连发音
        }
      } else if (u.cd <= 0) u.cd = 0.12;
      if (u.eye) u.eye.material.color.setHex((u.t * 6 % 1) < 0.5 ? (o && o.isBot ? 0xff5a4a : 0x6ff0c0) : 0x222222);
      if (u.t >= u.life) {
        FX.burst(u.x, 0.7, u.z, 10, 0xffb050, 4, 0.1, 0.4, { up: 0.9 });
        this.fxGroup.remove(u.grp); tu.splice(i, 1);
        if (o && o.isPlayer) G.UI.toast('哨戒机枪时间结束');
      }
    }
  },
  /* ---------- 新技能 3：电磁脉冲（范围致盲 + 标记） ---------- */
  doEmp(owner) {
    if (!owner) return;
    const isP = !!owner.isPlayer, rad = 16;
    FX.flash(owner.pos.x, 1.5, owner.pos.z, 18, 0.42);
    FX.burst(owner.pos.x, 1.2, owner.pos.z, 36, 0x66e0ff, 13, 0.08, 0.6, { up: 0.3 });
    this.spawnEmpDevice(owner);   // 第 138 批：高清贴图 EMP 发生器实体
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.6, 1.1, 44), new THREE.MeshBasicMaterial({ color: 0x66e0ff, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(owner.pos.x, 0.14, owner.pos.z); this.fxGroup.add(ring);
    if (!this.empRings) this.empRings = [];
    this.empRings.push({ ring, t: 0, max: isP ? 46 : 26 });
    let n = 0;
    for (const a of this.actors) {
      if (!a.alive || a === owner || !this.isEnemy(owner, a)) continue;
      const dd = dist2(a.pos.x, a.pos.z, owner.pos.x, owner.pos.z);
      if (dd > rad) continue;
      a.applyBlind(isP ? 1.9 : 1.1);
      const dm = (isP ? 26 : 14) * (owner.isBot ? clamp(owner.skill ? owner.skill.dmg : 1, 0.5, 1) : 1);
      a.takeDamage(dm, owner, { weapon: 'streak_emp', explosive: true });
      FX.burst(a.pos.x, a.pos.y + 1.3, a.pos.z, 5, 0x7fe8ff, 2.4, 0.07, 0.35, { up: 0.6 });
      n++;
    }
    if (isP) {
      this.player.scanT = Math.max(this.player.scanT || 0, 10);
      this.shake = Math.max(this.shake, 0.5);
      G.UI.toast('⚡ 电磁脉冲：' + n + ' 名敌人被致盲，全场敌人位置已标记 10 秒');
    } else G.UI.toast('⚠ ' + owner.name + ' 释放了电磁脉冲！');
  },
  updateEmpRings(dt) {
    const rs = this.empRings; if (!rs || !rs.length) return;
    for (let i = rs.length - 1; i >= 0; i--) {
      const e = rs[i]; e.t += dt;
      const k = 1 + (e.t / 0.6) * e.max;
      e.ring.scale.set(k, k, 1);
      e.ring.material.opacity = Math.max(0, 0.85 * (1 - e.t / 0.6));
      if (e.t >= 0.6) { this.fxGroup.remove(e.ring); e.ring.geometry.dispose && e.ring.geometry.dispose(); rs.splice(i, 1); }
    }
  },
  /* ---------- 新技能 4：迫击炮齐射（10 发） ---------- */
  callMortar(owner) {
    const isP = !!owner.isPlayer;
    const tg = this.actors.filter(a => a.alive && this.isEnemy(owner, a))
      .sort((a, b) => dist2(a.pos.x, a.pos.z, owner.pos.x, owner.pos.z) - dist2(b.pos.x, b.pos.z, owner.pos.x, owner.pos.z)).slice(0, isP ? 4 : 3);
    if (!tg.length) return false;
    this.spawnMortarTubes(owner);   // 第 138 批：高清贴图迫击炮管实体
    const n = isP ? 10 : 6;
    for (let k = 0; k < n; k++) {
      const t = tg[k % tg.length];
      const rr = k < tg.length ? 2.2 : 4.2;
      this.artillery.push({ x: t.pos.x + rnd(-rr, rr), z: t.pos.z + rnd(-rr, rr), t: 0.4 + k * 0.17, owner, mortar: true });
    }
    return true;
  },
  /* ---------- 新技能 5：战机空袭（三机编队 + 12 枚航弹） ---------- */
  callAirstrike(owner) {
    const isP = !!owner.isPlayer, size = this.map.size;
    const tgts = this.actors.filter(a => a.alive && this.isEnemy(owner, a))
      .sort((a, b) => dist2(a.pos.x, a.pos.z, owner.pos.x, owner.pos.z) - dist2(b.pos.x, b.pos.z, owner.pos.x, owner.pos.z)).slice(0, 3);
    let cx = owner.pos.x - Math.sin(owner.yaw) * 16, cz = owner.pos.z - Math.cos(owner.yaw) * 16;
    if (tgts.length) { cx = tgts.reduce((s, a) => s + a.pos.x, 0) / tgts.length; cz = tgts.reduce((s, a) => s + a.pos.z, 0) / tgts.length; }
    const ang = owner.yaw + (Math.random() < 0.5 ? 1 : -1) * (0.5 + Math.random() * 0.7);
    const dx = -Math.sin(ang), dz = -Math.cos(ang);
    const n = isP ? 12 : 8, span = size * 0.6, t0 = 1.0;
    for (let i = 0; i < n; i++) {
      const u = (i / (n - 1) - 0.5) * span;
      this.artillery.push({ x: cx + dx * u + rnd(-3.4, 3.4), z: cz + dz * u + rnd(-3.4, 3.4), t: t0 + i * 0.1, owner, airstrike: true });
    }
    if (!this.jets) this.jets = [];
    for (let j = 0; j < 3; j++) {
      const grp = new THREE.Group();
      const col = isP ? 0x7f98b0 : 0x8a5a50;
      // 第 138 批：战机三机编队换高清迷彩/机徽/面板线贴图材质
      const fus = new THREE.Mesh(UNIT_CYL, streakMat('jet', col)); fus.rotation.x = Math.PI / 2; fus.scale.set(0.55, 5.2, 0.55); grp.add(fus);
      const wing = new THREE.Mesh(UNIT_BOX, streakMat('jetWing', col)); wing.scale.set(4.8, 0.12, 1.25); wing.position.z = 0.2; grp.add(wing);
      const tail = new THREE.Mesh(UNIT_BOX, streakMat('jet', 0x2a3036)); tail.scale.set(1.9, 0.1, 0.6); tail.position.z = 2.4; grp.add(tail);
      const fin = new THREE.Mesh(UNIT_BOX, streakMat('jet', 0x2a3036)); fin.scale.set(0.12, 1.15, 0.9); fin.position.set(0, 0.58, 2.4); grp.add(fin);
      const flame = new THREE.Mesh(UNIT_SPH, new THREE.MeshBasicMaterial({ color: 0xffb050, transparent: true, opacity: 0.85 })); flame.scale.set(0.36, 0.36, 1.15); flame.position.z = 3.15; grp.add(flame);
      const side = (j - 1) * 7.5;
      grp.position.set(cx - dx * (span * 0.95 + 34) - dz * side, 22 + j * 1.7, cz - dz * (span * 0.95 + 34) + dx * side);
      grp.rotation.y = ang;
      this.fxGroup.add(grp);
      this.jets.push({ grp, flame, dx, dz, speed: 58, t: 0, life: 5.4 });
    }
  },
  updateJets(dt) {
    const js = this.jets; if (!js || !js.length) return;
    for (let i = js.length - 1; i >= 0; i--) {
      const j = js[i]; j.t += dt;
      j.grp.position.x += j.dx * j.speed * dt; j.grp.position.z += j.dz * j.speed * dt;
      j.grp.position.y = 22 + Math.sin(j.t * 3 + i) * 0.25;
      j.flame.scale.z = 0.9 + Math.random() * 0.6;
      if (Math.random() < dt * 22) FX.burst(j.grp.position.x - j.dx * 2.6, j.grp.position.y, j.grp.position.z - j.dz * 2.6, 1, 0xcfd8e0, 0.7, 0.22, 0.7, { up: 0.1 });
      if (j.t >= j.life) { this.fxGroup.remove(j.grp); js.splice(i, 1); }
    }
  },
  updateSupport(dt) {
    this.updateRockets(dt);
    this.updateDrones(dt);
    this.updateTurrets(dt);
    this.updateJets(dt);
    this.updateFlamers(dt);       // 第 142 批：重型喷火器喷火/伤害/回收
    this.updateLasers(dt);        // 第 142 批：天基激光炮锁定光柱/伤害/回收
    this.updateStreakProps(dt);   // 第 138 批：连杀高清贴图实体更新（侦察机/干扰机环绕、EMP 装置、迫击炮后座）
  },
  losBetween(x1, y1, z1, x2, y2, z2) {
    const dx = x2 - x1, dy = y2 - y1, dz = z2 - z1, L = Math.hypot(dx, dy, dz) || 1;
    const hit = rayWorld(this.map.colliders, { x: x1, y: y1, z: z1 }, { x: dx / L, y: dy / L, z: dz / L }, L);
    return !hit || hit.t > L - 0.6;
  },
  /* ---------- 击杀掉落子弹箱：靠近自动拾取 ---------- */
  dropAmmo(x, z) {
    if (!this.ammoDrops) this.ammoDrops = [];
    let px = x, pz = z;
    if (this.map.nav && this.map.nav.nearestOpen) { const pt = this.map.nav.nearestOpen(x, z, 3); px = pt.x; pz = pt.z; }
    const grp = new THREE.Group();
    const box = new THREE.Mesh(UNIT_BOX, mat(0x3f4a2a)); box.scale.set(0.46, 0.24, 0.3); box.position.y = 0.16; grp.add(box);
    const stripe = new THREE.Mesh(UNIT_BOX, mat(0xe8b83a)); stripe.scale.set(0.48, 0.06, 0.32); stripe.position.y = 0.19; grp.add(stripe);
    for (let k = 0; k < 3; k++) { const b = new THREE.Mesh(UNIT_CYL, mat(0xd9b25a)); b.scale.set(0.06, 0.17, 0.06); b.position.set(-0.13 + k * 0.13, 0.35, 0); grp.add(b); }
    const glow = new THREE.Mesh(UNIT_SPH, new THREE.MeshBasicMaterial({ color: 0xffe27a, transparent: true, opacity: 0.85 })); glow.scale.setScalar(0.17); glow.position.y = 0.56; grp.add(glow);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.52, 0.68, 24), new THREE.MeshBasicMaterial({ color: 0xffd24a, transparent: true, opacity: 0.65, side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; grp.add(ring);
    try { mergeStaticMeshes(grp, { skipGroups: [glow, ring] }); } catch (e) {}   // 第 19 批：弹药盒合批
    grp.position.set(px, 0, pz); this.fxGroup.add(grp);
    this.ammoDrops.push({ x: px, z: pz, grp, glow, ring, t: 0, life: 30 });
    while (this.ammoDrops.length > 12) { const old = this.ammoDrops.shift(); if (old.grp && old.grp.parent) old.grp.parent.remove(old.grp); }
  },
  updateAmmoDrops(dt) {
    const ds = this.ammoDrops; if (!ds || !ds.length) return;
    const p = this.player;
    for (let i = ds.length - 1; i >= 0; i--) {
      const d = ds[i]; d.t += dt;
      d.grp.rotation.y += dt * 1.8; d.grp.position.y = Math.sin(d.t * 3.2) * 0.05;
      d.glow.position.y = 0.56 + Math.sin(d.t * 4) * 0.06;
      const k = 1 + (d.t % 1.1) * 0.95; d.ring.scale.set(k, k, 1); d.ring.material.opacity = Math.max(0.05, 0.65 - (d.t % 1.1) * 0.52);
      let done = d.t > d.life;
      if (!done && p && p.alive && !this.playerLocked && dist2(p.pos.x, p.pos.z, d.x, d.z) < 2.1) done = this.takeAmmoDrop(d);
      if (done) { if (d.grp && d.grp.parent) d.grp.parent.remove(d.grp); ds.splice(i, 1); }
    }
  },
  takeAmmoDrop(d) {
    const p = this.player; if (!p) return true;
    let any = false;
    p.slotStates.forEach((st, i) => {
      const def = p.defForSlot(i); if (!def || def.melee) return;
      const dm = (p.mods && p.mods.drop) || 1;
      const add = Math.ceil(def.res * 0.45 * dm);
      if (st.res < def.res) { st.res = Math.min(def.res, st.res + add); any = true; }
      if (st.mag < def.mag) { st.mag = Math.min(def.mag, st.mag + Math.ceil(def.mag * 0.5 * dm)); any = true; }
    });
    if (p.pendingSlot < 0) {
      const cur = p.slotStates[p.slot];
      if (cur) { p.mag = cur.mag; p.res = cur.res; if (p.mag > 0) { p.reloading = false; p.reloadT = 0; } }
    }
    sfx('ammo');
    FX.burst(d.x, 0.6, d.z, 12, 0xffd24a, 4, 0.07, 0.35, { up: 0.9 });
    if (any) G.UI.toast('🔫 自动拾取子弹箱：弹药已补充');
    return true;
  },
  /* ============ 第 39 批：阵亡掉落武器（玩家 / 人机通用） ============ */
  dropGun(x, z, wid, atts, optic, skin) {
    const w = WMAP[wid]; if (!w || w.melee || !this.fxGroup) return null;
    if (!this.gunDrops) this.gunDrops = [];
    let px = x, pz = z;
    if (this.map && this.map.nav && this.map.nav.nearestOpen) { const pt = this.map.nav.nearestOpen(x, z, 2.5); px = pt.x; pz = pt.z; }
    const grp = new THREE.Group();
    /* 第 127 批：去掉掉落武器脚下的黑色小方块底座，只保留枪械模型 + 光点 + 金色光圈 */
    const glow = new THREE.Mesh(UNIT_SPH, new THREE.MeshBasicMaterial({ color: 0xffc94a, transparent: true, opacity: 0.9 })); glow.scale.setScalar(0.16); glow.position.y = 0.86; grp.add(glow);
    const o = (optic && OPTICS[optic]) ? optic : (w.zoom > 2 ? 'sniper' : 'iron');
    try {
      const gm = buildGun(wid, skin || (G.randomGunSkin ? G.randomGunSkin(wid) : null), o);
      gm.position.set(0, 0.46, 0); gm.rotation.set(0.18, 0.55, 0); gm.scale.multiplyScalar(0.92);
      let shown = null;
      try { shown = buildOperatorLOD(gm); shown.position.copy(gm.position); shown.rotation.copy(gm.rotation); shown.scale.copy(gm.scale); shown.visible = true; } catch (e2) { shown = gm; }
      grp.add(shown);
    } catch (e) {}
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.72, 22), new THREE.MeshBasicMaterial({ color: 0xffc94a, transparent: true, opacity: 0.65, side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.04; grp.add(ring);
    grp.position.set(px, 0, pz); this.fxGroup.add(grp);
    const d = { x: px, z: pz, wid, atts: (atts || []).slice(), optic: o, skin: skin || null, grp, glow, ring, t: 0, life: 50, alive: true };
    this.gunDrops.push(d);
    while (this.gunDrops.length > 16) { const old = this.gunDrops.shift(); if (old.grp && old.grp.parent) old.grp.parent.remove(old.grp); if (this.nearGunDrop === old) this.nearGunDrop = null; }
    return d;
  },
  removeGunDrop(d) {
    if (!d) return; d.alive = false;
    if (d.grp && d.grp.parent) d.grp.parent.remove(d.grp);
    const i = (this.gunDrops || []).indexOf(d); if (i >= 0) this.gunDrops.splice(i, 1);
    if (this.nearGunDrop === d) { this.nearGunDrop = null; if (G.UI && G.UI.hidePickupTip) G.UI.hidePickupTip(); }
  },
  applyGunDrop(a, d, manual) {
    if (!a || !a.alive || !d || !d.wid) return false;
    if (this.mode === 'gg') { if (manual && a.isPlayer && G.UI && G.UI.toast) G.UI.toast('⛔ 军备竞赛统一武器规则，不能拾取更换'); return false; }
    if (this.mode === 'roulette') { if (manual && a.isPlayer && G.UI && G.UI.toast) G.UI.toast('🎡 轮盘大乱斗统一武器规则，不能拾取更换'); return false; }   // 第 104 批
    if (this.mode === 'melee') { if (manual && a.isPlayer && G.UI && G.UI.toast) G.UI.toast('🔪 近战对决仅可使用近战武器'); return false; }   // 第 87 批
    const w = WMAP[d.wid]; if (!w || w.melee) return false;
    if (this.mode === 'sniper' && w.cls !== '狙击枪' && w.cls !== '射手步枪') {
      if (manual && a.isPlayer && G.UI && G.UI.toast) G.UI.toast('⛔ 狙击对决仅可拾取狙击枪 / 射手步枪');
      return false;
    }
    if (this.mode === 'pistol' && w.cls !== '手枪') { if (manual && a.isPlayer && G.UI && G.UI.toast) G.UI.toast('🔫 手枪对决仅可拾取手枪'); return false; }   // 第 88 批
    if (this.mode === 'shotgun' && w.cls !== '霰弹枪') { if (manual && a.isPlayer && G.UI && G.UI.toast) G.UI.toast('🔫 霰弹对决仅可拾取霰弹枪'); return false; }   // 第 94 批
    const atts = (d.atts && d.atts.length) ? d.atts : (G.rollAtts ? G.rollAtts(d.wid, 1) : []);
    const tr = G.weaponTrait(w);
    if (a.isPlayer) {
      let idx;
      const nv = this.gunScore(w), s0 = this.gunScore(a.defForSlot(0)), s1 = this.gunScore(a.defForSlot(1));
      // 第 43 批：手动 F 可任意拾起更换（不比较强弱），自动拾取仍只在更强时替换
      if (manual) idx = (a.slot === 1) ? 1 : 0;
      else { if (nv <= Math.min(s0, s1) * 0.98) return false; idx = nv > s0 ? 0 : 1; }
      a.takePickedWeapon(idx, d.wid, atts, d.optic);
      sfx('reload'); if (G.voiceSay) G.voiceSay(6, 'cheer');
      const sw = a.slotW && a.slotW[idx];
      if (G.UI && G.UI.toast) G.UI.toast((manual ? '🔫 F 拾起更换：' : '🔫 自动拾取：') + w.name + (sw && sw.attName ? ' [' + sw.attName + ']' : '') + ' · ✦' + tr.name + '（' + tr.desc + '）→ ' + (idx === 0 ? '主武器' : '副武器') + ' · 弹药补满 · 阵亡后恢复原武器');
    } else {
      if (!manual && this.gunScore(w) <= this.gunScore(a.wdef) * 1.02) return false;
      a.setWeapon(d.wid, atts, d.optic);
      a._pickedWeapon = true;   // 第 43 批：人机拾取武器阵亡后消失并恢复自有武器
    }
    return true;
  },
  tryPickupGun() {
    const p = this.player; if (!p || !p.alive || this.playerLocked || p.vehicle) return false;
    const d = this.nearGunDrop;
    if (!d || !d.alive) return false;
    if (this.mode === 'gg') { if (G.UI && G.UI.toast) G.UI.toast('⛔ 军备竞赛统一武器规则，不能拾取更换'); return false; }
    if (this.mode === 'roulette') { if (G.UI && G.UI.toast) G.UI.toast('🎡 轮盘大乱斗统一武器规则，不能拾取更换'); return false; }
    if (d.loot) {   // 第 43 批：大战场 / 装甲模式武器箱也可手动拾起更换
      const lt = d.loot;
      if (!lt.alive || dist2(p.pos.x, p.pos.z, lt.x, lt.z) > 3.2) return false;
      const w = WMAP[lt.wid]; if (!w) return false;
      if (this.mode === 'sniper' && w.cls !== '狙击枪' && w.cls !== '射手步枪') { if (G.UI && G.UI.toast) G.UI.toast('⛔ 狙击对决仅可拾取狙击枪 / 射手步枪'); return false; }
      if (this.mode === 'pistol' && w.cls !== '手枪') { if (G.UI && G.UI.toast) G.UI.toast('🔫 手枪对决仅可拾取手枪'); return false; }   // 第 88 批
      if (this.mode === 'shotgun' && w.cls !== '霰弹枪') { if (G.UI && G.UI.toast) G.UI.toast('🔫 霰弹对决仅可拾取霰弹枪'); return false; }   // 第 94 批
      if (this.applyLoot(p, lt, true)) {
        FX.burst(lt.x, 0.7, lt.z, 10, 0xffc94a, 4, 0.07, 0.3, { up: 0.8 });
        this.removeLoot(lt); this.nearGunDrop = null; if (G.UI && G.UI.hidePickupTip) G.UI.hidePickupTip(); return true;
      }
      return false;
    }
    if (dist2(p.pos.x, p.pos.z, d.x, d.z) > 3.2) return false;
    if (this.applyGunDrop(p, d, true)) { FX.burst(d.x, 0.7, d.z, 10, 0xffc94a, 4, 0.07, 0.3, { up: 0.8 }); this.removeGunDrop(d); this.nearGunDrop = null; if (G.UI && G.UI.hidePickupTip) G.UI.hidePickupTip(); return true; }
    return false;
  },
  updateGunDrops(dt) {
    const ds = this.gunDrops || [];
    const p = this.player;
    const autoLoot = !!(G.S && G.S.settings && G.S.settings.autoLoot) || !!(p && (p.smart || p.autoBattle));
    let near = null, nd = 2.8;
    for (let i = ds.length - 1; i >= 0; i--) {
      const d = ds[i]; if (!d.alive) { ds.splice(i, 1); continue; }
      d.t += dt; d.grp.rotation.y += dt * 0.8; d.grp.position.y = Math.sin(d.t * 2.8) * 0.04;
      d.glow.position.y = 0.86 + Math.sin(d.t * 4) * 0.06;
      const k = 1 + (d.t % 1.1) * 0.8; d.ring.scale.set(k, k, 1); d.ring.material.opacity = Math.max(0.05, 0.65 - (d.t % 1.1) * 0.5);
      if (d.t > d.life) { this.removeGunDrop(d); continue; }
      let playerNear = false;
      if (p && p.alive && !this.playerLocked && !p.vehicle) {
        const dd = dist2(p.pos.x, p.pos.z, d.x, d.z);
        playerNear = dd < 3.2;
        if (autoLoot && dd < 2.6) {
          if (this.applyGunDrop(p, d, false)) { this.removeGunDrop(d); continue; }
          if (dd < nd) { nd = dd; near = d; }
        } else if (dd < nd) { nd = dd; near = d; }
      }
      // 人机：靠近且掉落的枪更好时自动拾取；玩家就在掉落物旁 / 刚掉落 0.5s 内不抢，优先留给玩家 F 拾取
      if (playerNear || d.t < 0.5) continue;
      for (const a of this.actors) {
        if (!a || !a.isBot || !a.alive) continue;
        if (dist2(a.pos.x, a.pos.z, d.x, d.z) < 2.3) {
          if (this.applyGunDrop(a, d, false)) { this.removeGunDrop(d); break; }
        }
      }
    }
    // 第 43 批：大战场 / 装甲模式的地面武器箱也支持 F 任意拾起更换
    if ((this.mode === 'war' || this.mode === 'armor') && this.loots && this.loots.length && p && p.alive && !this.playerLocked && !p.vehicle) {
      for (const lt of this.loots) {
        if (!lt || !lt.alive || lt.kind !== 'weapon' || !lt.wid || !WMAP[lt.wid]) continue;
        const dd = dist2(p.pos.x, p.pos.z, lt.x, lt.z);
        if (dd <= 2.8 && (!near || dd < nd)) { nd = dd; near = { loot: lt, x: lt.x, z: lt.z, wid: lt.wid, atts: lt.atts, optic: lt.optic, alive: true }; }
      }
    }
    this.nearGunDrop = near;
    if (G.UI && G.UI.setPickupTip) { if (near) G.UI.setPickupTip(near); else G.UI.hidePickupTip(); }
  },
  /* 第 47 批：统一隐藏第一人称打针手模 / 手臂（阵亡、倒地镜头、切第三人称、上车、复活、退出战斗时调用），
     修复玩家在第一人称打针过程中被敌人击杀后，挂在相机上的打针手臂残留在阵亡/倒地镜头里的问题 */
  hideFpMed() {
    const mh = this._medHand, ag = this._medArm;
    if (mh) mh.visible = false;
    if (ag) { ag.visible = false; if (ag.userData && ag.userData.siteDot) ag.userData.siteDot.visible = false; }
  },
  onKill(killer, victim, opts) {
    opts = opts || {};
    if (this.subState === 'ended') return;
    if (victim.vehicle) this.ejectFromVehicle(victim, true);   // 第 15 批：在载具里阵亡先脱离载具
    if (killer && killer.vehicle && !opts.weapon) opts.weapon = 'veh_' + killer.vehicle.def.id;
    victim.alive = false; victim.deaths++; victim.streak = 0; victim.deadT = 0; victim.corpseT = 0;
    victim.reloading = false; victim.reloadT = 0; victim.respawnT = 0; victim.speedNow = 0; victim.vel.x = 0; victim.vel.z = 0; victim.target = null;
    victim.medT = 0; if (victim._medProp) victim._medProp.visible = false; if (victim.isPlayer) this.hideFpMed();
    if (victim.isPlayer) { this.pMatch.deaths++; victim.fireHeld = false; victim.adsHeld = false; victim.smartTarget = null; if (victim.mesh) victim.mesh.visible = false; this._pDeathT = this.time || 0; this._pDeathBy = killer || null; }
    // 助攻
    if (victim.hits && victim.hits.length) {
      const seen = [];
      for (const h of victim.hits) {
        const a = h.attacker;
        if (!a || a === killer || a === victim || seen.includes(a) || this.time - h.t > 8) continue;
        if (killer && !this.ffa && a.team !== killer.team) continue;
        seen.push(a); a.assists++; a.score += 25;
        if (a.isPlayer) { this.pMatch.assists++; this.pMatch.score += 25; }
      }
    }
    if (killer && killer !== victim) {
      // 第 10 批：记录击杀事件（回放中的弹道 / 击杀播报）
      { const _rp = this._rep; if (_rp && _rp.events && _rp.events.length < 120) { const ki = this.actors.indexOf(killer), vi = this.actors.indexOf(victim); if (ki >= 0 && vi >= 0) _rp.events.push({ t: Math.round(this.time * 10) / 10, ki, vi, kx: Math.round(killer.pos.x * 10) / 10, kz: Math.round(killer.pos.z * 10) / 10, vx: Math.round(victim.pos.x * 10) / 10, vz: Math.round(victim.pos.z * 10) / 10, h: opts.head ? 1 : 0, w: opts.weapon || killer.weapon || '' }); } }
      killer.kills++; killer.streak++; killer.score += 100 + (opts.head ? 25 : 0);
      /* 第 104 批：击杀类强化（击杀回复 / 击杀换弹 / 击杀补弹 / 击杀冲刺 / 击杀护体）—— 玩家与人机通用 */
      if (killer.mods) {
        const _km = killer.mods;
        if (_km.killHeal > 0) killer.hp = Math.min(killer.maxHp, killer.hp + _km.killHeal);
        if (_km.killReload > 1) killer._killReloadT = this.time + 4;
        if (_km.killRush > 1) killer._killRushT = this.time + 3;
        if (_km.killGuard < 1) killer._killGuardT = this.time + 3;
        if (_km.ammoOnKill > 0 && killer.wdef && !killer.wdef.melee) {
          const _add = Math.max(1, Math.round((killer.wdef.mag || 1) * _km.ammoOnKill));
          killer.res = Math.min(killer.wdef.res, (killer.res || 0) + _add);
          if (killer.isPlayer && killer.slotStates && killer.slotStates[killer.slot]) killer.slotStates[killer.slot].res = killer.res;
        }
      }
      if (opts.head) killer.headshots++;
      if (killer.isPlayer) {
        const wname = opts.weapon || killer.weapon;
        // 第 73 批：记录玩家击杀 / 连杀时间线，供敌友聊天智能 @玩家
        { const _nt = this.time || 0; const _gap = _nt - (this._pKillPrevT == null ? -99 : this._pKillPrevT); this._pKillBurst = _gap < 5.5 ? (this._pKillBurst || 0) + 1 : 1; this._pKillPrevT = _nt; this._pKillT = _nt; this._pVictim = victim.name || ''; }
        this.pMatch.kills++; this.pMatch.score += 100 + (opts.head ? 25 : 0);
        if (opts.head) { this.pMatch.headshots++; G.addDaily('headshots', 1); }
        this.pMatch.killsByWeapon[wname] = (this.pMatch.killsByWeapon[wname] || 0) + 1;
        this.pMatch.streakBest = Math.max(this.pMatch.streakBest, killer.streak);
        if (opts.melee) this.pMatch.killsByWeapon['knife'] = (this.pMatch.killsByWeapon['knife'] || 0) + 1;
        G.addDaily('kills', 1);
        const w = WMAP[wname];
        if (w && (w.cls === '狙击枪' || w.cls === '射手步枪')) G.addDaily('sniperKills', 1);
        if (w && w.cls === '手枪') G.addDaily('pistolKills', 1);
        if (w && w.cls === '近战') G.addDaily('knifeKills', 1);
        if (opts.explosive) G.addDaily('grenadeKills', 1);
        G.setDailyMax('streak', killer.streak);
        // 第 7/113 批：姿态击杀统计 / 大战场击杀
        if (killer.mods && killer.mods.lifesteal > 0) killer.hp = Math.min(killer.maxHp, killer.hp + killer.mods.lifesteal);
        // 第 9 批：被动「拾荒者」击杀回血回弹、「肾上腺素」击杀后 3 秒加速回血
        if (killer.perks && killer.perks.indexOf('vulture') >= 0) {
          killer.hp = Math.min(killer.maxHp, killer.hp + 10);
          if (killer.mag !== undefined) killer.mag = Math.max(killer.mag, killer.wdef.mag);
          if (killer.res !== undefined) killer.res = Math.min(killer.wdef.res, killer.res + Math.round(killer.wdef.mag * 1.2));
        }
        if (killer.perks && killer.perks.indexOf('adrenaline') >= 0) killer.adrenalineT = 3;
        if (killer.stance !== 'stand') G.S.stats.stanceKills = (G.S.stats.stanceKills || 0) + 1;
        if (this.mode === 'war' || this.mode === 'armor') G.S.stats.warKills = (G.S.stats.warKills || 0) + 1;
        if (!this.noSkills) this.checkPlayerStreaks(killer);
        this.checkPlayerMedal(opts);
        sfx('kill');
      }
      if (killer.isBot) {
        if (killer.perks && killer.perks.indexOf('adrenaline') >= 0) killer.adrenalineT = 3;
        if (killer.perks && killer.perks.indexOf('vulture') >= 0) {
          killer.hp = Math.min(killer.maxHp, killer.hp + 10);
          if (killer.mag !== undefined) killer.mag = Math.max(killer.mag, killer.wdef.mag);
          if (killer.res !== undefined) killer.res = Math.min(killer.wdef.res, killer.res + Math.round(killer.wdef.mag * 1.2));
        }
      }
      if (this.mode === 'gg') this.ggAdvance(killer, victim);
      // 第 121 批：人机连杀奖励改为随机 —— 达到 3/6/9/12/… 连杀时从 G.BOT_STREAK_POOL 随机抽 1 个技能（与玩家一样有冷却节奏约束）
      if (killer.isBot && !this.noSkills && (this.mode !== 'surv' || killer.team === 0)) {
        const ks = killer.streak;
        const id = G.botStreakReward ? G.botStreakReward(killer, ks) : null;
        if (id) {
          const skName = (STREAKS.find(x => x.id === id) || {}).name || '技能';
          G.UI.toast('⚠ ' + killer.name + ' 达成 ' + ks + ' 连杀，即将释放「' + skName + '」！');
          if (this.botEvent) this.botEvent(killer, 'streak');
        }
      }
    }
    // 第 74 批：记录击杀 / 阵亡时间线，供聊天 @其他角色名 判断行为
    if (killer && killer !== victim) {
      killer._botKillT = this.time;
      if (victim && victim.isBot) { killer._botVictim = victim; killer._botVictimT = this.time; }
    }
    if (victim && victim.isBot) { victim._botDeathT = this.time; victim._botBy = (killer && killer !== victim) ? killer : null; victim._botByT = this.time; }
    // 击杀 / 阵亡喊话（人机进聊天框 + 语音；玩家只播自己的声音）
    if (killer && killer !== victim) { if (killer.isBot) this.botEvent(killer, 'kill'); else if (G.voiceSay) G.voiceSay(6, 'kill'); }
    if (victim.isBot) this.botEvent(victim, 'death'); else if (G.voiceSay) G.voiceSay(6, 'death');
    // 第 73 批：玩家击杀 / 阵亡时，敌友双方都会在聊天里 @玩家名 做出反应（击杀方人机已在上面优先 @）
    if (this.mode !== 'surv' && this.actors) {
      const _liveB = this.actors.filter(a => a && a.isBot && a.alive);
      if (killer && killer.isPlayer && victim && victim.isBot && victim.team !== killer.team) {
        const _mates = _liveB.filter(a => a.team === killer.team), _foes = _liveB.filter(a => a.team !== killer.team);
        if (_mates.length && Math.random() < 0.62) this.queueChat(choice(_mates), 'kill', rnd(0.9, 2.2), true, 'all');
        if (_foes.length && Math.random() < 0.68) this.queueChat(choice(_foes), 'tauntPlayer', rnd(1.8, 3.4), true, 'all');
        if ((killer.streak || 0) >= 3 && _foes.length && Math.random() < 0.55) this.queueChat(choice(_foes), 'tauntPlayer', rnd(4.8, 7.0), true, 'all');
      } else if (victim && victim.isPlayer) {
        const _mates = _liveB.filter(a => a.team === victim.team);
        if (_mates.length && Math.random() < 0.62) this.queueChat(choice(_mates), 'cheer', rnd(1.2, 2.8), true, 'all');
      }
    }
    // 队友被击杀后，存活的人机队友有概率冒泡吐槽/搞笑（对应各自昵称语言，节流不刷屏）
    if (this.mode !== 'surv' && victim.isBot && killer && killer !== victim && Math.random() < 0.4) {
      const mates = this.actors.filter(a => a.alive && a.isBot && a.team === victim.team && a !== victim);
      if (mates.length) this.queueChat(choice(mates), choice(['tauntAlly', 'tauntFoe', 'funny']), rnd(0.6, 2.6));
    }
    // 击杀播报
    const _vehW = (opts.weapon && String(opts.weapon).indexOf('veh_') === 0) ? ((VMAP[String(opts.weapon).slice(4)] || {}).wName || '载具武器') : null;
    const wn = _vehW || (opts.explosive ? ((LETHALS.find(l => l.id === opts.weapon) || {}).name || ({ frag: '破片手雷', incend: '燃烧瓶', semtex: '粘性炸药' }[opts.weapon]) || ((WMAP[opts.weapon] || {}).name) || '爆炸物') : ((WMAP[opts.weapon || (killer && killer.weapon)] || {}).name || '连杀奖励'));
    // 第 8 批：生存模式隐藏击杀播报与击杀名片（不暴露敌人名字，更真实）
    if (this.mode !== 'surv') {
      G.UI.killfeed(killer && killer !== victim ? killer.name : '', wn, victim.name, killer, victim, opts.head);
      // 第 61 批：击杀敌人后屏幕中下方重新弹出敌人名片（排位显示段位名片；可在设置中开关）
      if (killer && killer.isPlayer && victim && victim !== killer && G.UI.killCard && !(G.S.settings && G.S.settings.nameCard === false)) {
        G.UI.killCard(victim, { weapon: wn, head: opts.head, melee: opts.melee, explosive: opts.explosive });
      }
      // 第 60 批：击杀分数跳动提示（COD16 风格，可在设置中开关）
      if (killer && killer.isPlayer && victim.isBot && G.UI.scorePop) {
        const _base = 100 + (opts.head ? 25 : 0);
        const _subs = [];
        if (opts.head) _subs.push('爆头 +25');
        if (opts.melee) _subs.push('近战处决');
        if (opts.explosive) _subs.push('爆炸击杀');
        if (opts.dist > 60) _subs.push('远距离');
        if (killer.streak >= 3) _subs.push(killer.streak + ' 连杀');
        G.UI.scorePop([{ label: opts.head ? '爆头击杀' : (opts.melee ? '近战击杀' : (opts.explosive ? '爆炸击杀' : '击杀')), val: _base, subs: _subs }]);
      }
    }
    // 玩家击杀人机 → 掉落子弹箱（走近自动拾取）
    if (killer && killer.isPlayer && victim.isBot && this.dropAmmo) this.dropAmmo(victim.pos.x, victim.pos.z);
    // 第 39/43 批：阵亡掉落当前武器；但拾取来的临时武器阵亡后直接消失，不进入掉落池，并恢复自有武器
    { const _pickedW = victim.isPlayer ? !!(victim.pickedSlots && victim.pickedSlots[victim.slot]) : !!victim._pickedWeapon;
      const _vw = victim.weapon ? WMAP[victim.weapon] : null;
      if (!_pickedW && _vw && !_vw.melee && this.dropGun && this.mode !== 'roulette') {
        const _va = (victim.isPlayer && victim.slotAtts) ? victim.slotAtts[victim.slot] : victim.atts;
        const _vo = (victim.isPlayer && victim.slotOptics) ? victim.slotOptics[victim.slot] : victim.optic;
        this.dropGun(victim.pos.x, victim.pos.z, victim.weapon, _va, _vo, victim.isBot ? victim.skin : (G.equippedGunSkin ? G.equippedGunSkin(victim.weapon) : null));
      }
      if (victim.isPlayer && victim.restoreOwnLoadout) victim.restoreOwnLoadout();
      else if (victim.isBot && _pickedW && victim.restoreOwnWeapon) victim.restoreOwnWeapon();
    }
    // 模式计分
    if (killer && killer !== victim) {
      if (this.mode === 'tdm' || this.mode === 'sniper' || this.mode === 'melee' || this.mode === 'pistol' || this.mode === 'shotgun' || this.mode === 'roulette') {
        if (killer.team === 0) this.ms.scoreA++; else this.ms.scoreB++;
      }
      if (this.mode === 'war' || this.mode === 'armor') {
        const sc = this.ms.warScores || (this.ms.warScores = [0, 0, 0]);
        sc[killer.team] = (sc[killer.team] || 0) + 1;
        // 第 128 批：大战场通缉令 —— 击杀被通缉（领先）阵营成员额外 +2 分
        if (this.mode === 'war' && this.ms.warWanted != null && this.ms.warWanted >= 0 && victim.team === this.ms.warWanted) {
          sc[killer.team] = (sc[killer.team] || 0) + 2;
          if (killer.isPlayer) G.UI.toast('🎯 击杀通缉目标：额外 +2 分！');
        }
        this.ms.scoreA = sc[0]; this.ms.scoreB = Math.max(sc[1], sc[2]);
      }
      if (this.mode === 'kc') this.dropTag(victim); // 确认击杀：掉落军牌，拾取才得分
    }
    if (this.mode === 'dom') this.checkDomEnd && this.checkDomEnd();
    // 玩家阵亡 → 死亡回放
    if (victim.isPlayer) {
      this.startKillcam(killer, opts);
    }
    if (this.mode === 'sd' && this.ms.roundPhase !== 'ended' && this.subState !== 'killcam') this.sdCheckRoundEnd();
    if (this.mode === 'tdm' || this.mode === 'sniper' || this.mode === 'melee' || this.mode === 'pistol' || this.mode === 'shotgun' || this.mode === 'roulette' || this.mode === 'ffa' || this.mode === 'gg' || this.mode === 'dom' || this.mode === 'koth' || this.mode === 'kc' || this.mode === 'war' || this.mode === 'armor') this.checkMatchEnd();
  },
  checkPlayerStreaks(p) {
    if (this.noSkills) return;
    const s = p.streak;
    const _selSk = (G.equippedStreaks && !p.isBot) ? G.equippedStreaks(G.S) : null;   // 第 142 批：仅解锁玩家在枪械改装「连杀技能」分类中启用的技能
    for (const sk of STREAKS) {
      if (_selSk && _selSk.indexOf(sk.id) < 0) continue;
      // 第 9 批：被动「战地通信」—— 连杀奖励所需击杀 -20%
      const _need = (p.perks && p.perks.indexOf('hardline') >= 0) ? Math.max(1, Math.round(sk.kills * 0.8)) : sk.kills;
      if (_need !== s) continue;
      if (p.streaksReady.includes(sk.id)) continue;
      p.streaksReady.push(sk.id);
      G.UI.toast('连杀奖励就绪：' + sk.name + ' — ' + sk.desc + (this.isTouch ? '（点右侧按钮使用）' : '（按 ' + (sk.key || 'E') + ' 使用）'));
      sfx('rank');
    }
  },
  useStreak(silent, key) {
    const p = this.player; if (!p || !p.alive || this.playerLocked) return;
    if (p.medT > 0) { if (!silent && G.UI) G.UI.toast('💉 正在注射治疗，完成后才能使用技能'); return; }
    if (this.noSkills) { if (!silent) G.UI.toast('⛔ 本模式已禁用全部技能'); return; }
    if (this.time < (this.skillLockUntil || 0)) { if (!silent) G.UI.toast('⏳ 技能冷却中（' + Math.ceil(this.skillLockUntil - this.time) + ' 秒）'); return; }
    // 第 121 批：新增 5 个连杀技能按类型并入 F1/F2/F3（F1 侦察电子 / F2 部署支援 / F3 空中火力）
    const KMAP = { F1: ['uav', 'counteruav', 'emp'], F2: ['sentry', 'flamer', 'drones'], F3: ['heli', 'laser', 'mortar', 'arty', 'airstrike'] };   // 第 142 批：F2 加入重型喷火器、F3 加入天基激光炮
    const NEED = { F1: 3, F2: 5, F3: 7 };
    const KEYNAME = { F1: '无人侦察机 / 反侦察机 / 电磁脉冲', F2: '哨戒机枪 / 重型喷火器 / 蜂群无人机', F3: '空中支援（直升机 / 天基激光炮 / 迫击炮 / 炮火 / 空袭）' };
    let id = null;
    if (key && KMAP[key]) {
      id = KMAP[key].find(x => p.streaksReady.includes(x)) || null;
      if (!id) {
        if (!silent) G.UI.toast('⛔ ' + KEYNAME[key] + ' 需 ' + NEED[key] + ' 连杀解锁（当前 ' + (p.streak || 0) + ' 连杀，按 ' + key + ' 使用）');
        return;
      }
    } else {
      if (!p.streaksReady.length) { if (!silent) G.UI.toast('暂无可用连杀奖励（3 杀解锁无人侦察机/反侦察机 F1；5 杀哨戒机枪/重型喷火器 F2；7 杀直升机/天基激光炮 F3；9 杀起解锁电磁脉冲/蜂群无人机/迫击炮/炮火/空袭；可在枪械改装「🛠 连杀技能」中为每类选择 1 种）'); return; }
      id = p.streaksReady[0];
    }
    if (!p.streaksReady.includes(id)) return;
    p.streaksReady.splice(p.streaksReady.indexOf(id), 1);
    // 第 121 批：连杀技能冷却平衡 —— 玩家每次释放后进入统一个人冷却（SKILL_CD=5s），全场公共节奏锁（SKILL_GLOBAL_CD=2.5s）同时约束人机
    this.skillLockUntil = this.time + (G.SKILL_CD || 5);
    this.globalSkillUntil = this.time + (G.SKILL_GLOBAL_CD || 2.5);
    if (G.voiceSay) G.voiceSay(6, 'streak_' + id);   // 第 137 批：每种连杀奖励独立语音播报
    sfx('skill');
    const _sk = STREAKS.find(q => q.id === id);
    const _ac = () => { if (G.UI && G.UI.actionCard) G.UI.actionCard(p, '连杀奖励', (_sk && _sk.name) || id); };
    if (id === 'uav') {
      p.uavT = 15; this.spawnReconDrone(p, false);   // 第 138 批：高清贴图侦察无人机实体
      G.UI.toast('📡 无人侦察机已上线：持续 15 秒扫描小地图，全部敌人位置显示在小地图'); if (G.UI.banner) G.UI.banner('无人机已启动', '持续 15 秒 · 小地图显示全部敌人', 2600); sfx('sonar'); _ac();
    } else if (id === 'counteruav') {
      p.counterUavT = 15; this.spawnReconDrone(p, true);   // 第 138 批：高清贴图反侦察干扰机实体
      for (const a of this.actors) { if (a === p || !a.isBot || !this.isEnemy(p, a)) continue; a.scanT = 0; }
      G.UI.toast('🛰 反侦察机已上线：干扰敌方无人机侦察 15 秒'); if (G.UI.banner) G.UI.banner('反无人机已启动', '干扰敌方侦察 15 秒', 2600); sfx('counteruav'); _ac();
    } else if (id === 'sentry') {
      this.spawnTurret(p); G.UI.toast('🔫 哨戒机枪已部署！自动扫射 18 秒'); if (G.UI.banner) G.UI.banner('哨戒机枪已启动', '自动扫射 18 秒', 2600); sfx('turret'); _ac();
    } else if (id === 'flamer') {
      // 第 142 批：五连杀特殊武器 —— 重型喷火器
      this.spawnFlamer(p); G.UI.toast('🔥 重型喷火器已部署！扇形烈焰持续灼烧 12 秒'); if (G.UI.banner) G.UI.banner('重型喷火器已启动', '扇形烈焰持续灼烧 12 秒', 2600); sfx('flamer'); _ac();
    } else if (id === 'laser') {
      // 第 142 批：七连杀特殊武器 —— 天基激光炮
      if (!this.callLaser(p)) { p.streaksReady.push(id); this.skillLockUntil = 0; this.globalSkillUntil = 0; if (!silent) G.UI.toast('当前没有可打击的敌人目标'); return; }
      G.UI.toast('🎯 天基激光炮已锁定目标！轨道光柱轰击敌方阵地'); if (G.UI.banner) G.UI.banner('天基激光炮已启动', '轨道光柱轰击敌方阵地', 2600); sfx('laser'); _ac();
    } else if (id === 'heli') {
      this.spawnHeli(); G.UI.toast('🚁 空中直升机支援已抵达！自动巡猎 15 秒'); if (G.UI.banner) G.UI.banner('武装直升机支援已启动', '自动巡猎 15 秒', 2600); sfx('heli'); _ac();
    } else if (id === 'emp') {
      this.doEmp(p); if (G.UI.banner) G.UI.banner('电磁脉冲已启动', '致盲并标记敌人 10 秒', 2600); sfx('emp'); _ac();
    } else if (id === 'drones') {
      this.spawnDrones(p); G.UI.toast('✦ 蜂群无人机已释放！6 架无人机自动电击附近敌人 8 秒'); if (G.UI.banner) G.UI.banner('蜂群无人机已启动', '自动电击附近敌人 8 秒', 2600); sfx('drones'); _ac();
    } else if (id === 'mortar') {
      if (!this.callMortar(p)) { p.streaksReady.push(id); this.skillLockUntil = 0; this.globalSkillUntil = 0; if (!silent) G.UI.toast('当前没有可打击的敌人目标'); return; }
      G.UI.toast('▲ 迫击炮齐射已呼叫！10 发炮弹覆盖敌人聚集处'); if (G.UI.banner) G.UI.banner('迫击炮齐射已启动', '10 发炮弹覆盖敌人', 2600); sfx('mortar'); _ac();
    } else if (id === 'arty') {
      if (!this.callArty(p)) { p.streaksReady.push(id); this.skillLockUntil = 0; this.globalSkillUntil = 0; if (!silent) G.UI.toast('当前没有可打击的敌人目标'); return; }
      G.UI.toast('✹ 炮火支援已呼叫！8 发炮弹覆盖多名敌人'); if (G.UI.banner) G.UI.banner('炮火支援已启动', '8 发炮弹覆盖敌人', 2600); sfx('arty'); _ac();
    } else if (id === 'airstrike') {
      this.callAirstrike(p); G.UI.toast('✈ 战机空袭已呼叫！三机编队投下 12 枚航弹'); if (G.UI.banner) G.UI.banner('战机空袭已启动', '三机编队投下 12 枚航弹', 2600); sfx('jet'); _ac();
    }
  },
  /* 第 142 批：七连杀特殊武器 —— 天基激光炮（锁定最近敌人位置，降下轨道光柱造成范围爆炸伤害） */
  callLaser(owner) {
    const isP = !!owner.isPlayer;
    const tg = this.actors.filter(a => a.alive && this.isEnemy(owner, a))
      .sort((a, b) => dist2(a.pos.x, a.pos.z, owner.pos.x, owner.pos.z) - dist2(b.pos.x, b.pos.z, owner.pos.x, owner.pos.z)).slice(0, isP ? 3 : 2);
    if (!tg.length) return false;
    if (!this.lasers) this.lasers = [];
    const col = isP ? 0x8fe8ff : 0xff8a6a;
    tg.forEach((t, i) => {
      const x = t.pos.x, z = t.pos.z;
      const ring = new THREE.Mesh(new THREE.RingGeometry(2.4, 2.9, 40), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2; ring.position.set(x, 0.16, z); this.fxGroup.add(ring);
      const dot = new THREE.Mesh(new THREE.CircleGeometry(0.9, 24), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false }));
      dot.rotation.x = -Math.PI / 2; dot.position.set(x, 0.15, z); this.fxGroup.add(dot);
      this.lasers.push({ x, z, owner, t: 0.9 + i * 0.6, beamT: -1, fired: false, ring, dot, beam: null, core: null, col, rad: 5.2 });
    });
    return true;
  },
  updateLasers(dt) {
    const ls = this.lasers; if (!ls || !ls.length) return;
    for (let i = ls.length - 1; i >= 0; i--) {
      const L = ls[i], o = L.owner;
      if (!L.fired) {
        L.t -= dt;
        const k = Math.max(0.02, Math.min(1, L.t / 1.0));
        if (L.ring) { L.ring.scale.setScalar(0.55 + 0.45 * k + 0.08 * Math.sin(this.time * 18 + i)); L.ring.material.opacity = 0.55 + 0.35 * Math.abs(Math.sin(this.time * 10)); }
        if (L.dot) L.dot.material.opacity = 0.22 + 0.35 * k;
        if (L.t <= 0) {
          L.fired = true; L.beamT = 0;
          if (L.ring) { this.fxGroup.remove(L.ring); L.ring = null; }
          if (L.dot) { this.fxGroup.remove(L.dot); L.dot = null; }
          const h = 46;
          const beam = new THREE.Mesh(UNIT_CYL, new THREE.MeshBasicMaterial({ color: L.col, transparent: true, opacity: 0.85, depthWrite: false }));
          beam.position.set(L.x, h / 2, L.z); beam.scale.set(1.6, h, 1.6); this.fxGroup.add(beam); L.beam = beam;
          const core = new THREE.Mesh(UNIT_CYL, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false }));
          core.position.set(L.x, h / 2, L.z); core.scale.set(0.5, h, 0.5); this.fxGroup.add(core); L.core = core;
          FX.flash(L.x, 1.2, L.z, 16, 0.35);
          FX.burst(L.x, 0.8, L.z, 26, L.col, 10, 0.08, 0.5, { up: 1.2 });
          FX.burst(L.x, 0.6, L.z, 12, 0xffe08a, 6, 0.1, 0.45, { up: 0.9 });
          let hit = 0;
          for (const a of this.actors) {
            if (!a.alive || !o || !this.isEnemy(o, a)) continue;
            const dd = dist2(a.pos.x, a.pos.z, L.x, L.z);
            if (dd > L.rad) continue;
            const dm = ((o.isPlayer ? 115 : 55) * (1 - 0.5 * dd / L.rad)) * (o.isBot ? clamp(o.skill ? o.skill.dmg : 1, 0.5, 1) : 1);
            a.takeDamage(dm, o, { weapon: 'streak_laser', head: false, explosive: true });
            FX.burst(a.pos.x, a.pos.y + 1.1, a.pos.z, 6, 0xffe08a, 4, 0.08, 0.4, { up: 1.0 });
            hit++;
          }
          if (this.player && dist2(this.player.pos.x, this.player.pos.z, L.x, L.z) < 45) sfx('laserBeam');   // 第 142 批：天基激光炮专属命中音
          if (o && o.isPlayer) G.UI.toast('🎯 天基激光炮命中 ' + hit + ' 名敌人');
        }
      } else {
        L.beamT += dt;
        const p = Math.min(1, L.beamT / 0.5);
        if (L.beam) { L.beam.scale.x = L.beam.scale.z = 1.6 * (1 - p * 0.85); L.beam.material.opacity = 0.9 * (1 - p); }
        if (L.core) { L.core.scale.x = L.core.scale.z = 0.5 * (1 - p * 0.9); L.core.material.opacity = 0.95 * (1 - p); }
        if (p >= 1) {
          if (L.beam) this.fxGroup.remove(L.beam);
          if (L.core) this.fxGroup.remove(L.core);
          ls.splice(i, 1);
          if (o && o.isPlayer) G.UI.toast('天基激光炮打击结束');
        }
      }
    }
  },
  /* 第 121 批：玩家/人机通用 —— 炮火支援（对最多 4/3 名最近敌人各落 2 发炮弹） */
  callArty(owner) {
    const isP = !!owner.isPlayer;
    const tg = this.actors.filter(a => a.alive && this.isEnemy(owner, a))
      .sort((a, b) => dist2(a.pos.x, a.pos.z, owner.pos.x, owner.pos.z) - dist2(b.pos.x, b.pos.z, owner.pos.x, owner.pos.z)).slice(0, isP ? 4 : 3);
    if (!tg.length) return false;
    const n = isP ? 8 : 6;
    for (let k = 0; k < n; k++) {
      const t = tg[k % tg.length];
      const rr = k < tg.length ? 2.6 : 5.0;
      this.artillery.push({ x: t.pos.x + rnd(-rr, rr), z: t.pos.z + rnd(-rr, rr), t: 0.8 + k * 0.22, owner });
    }
    return true;
  },
  /* ---------------- 第 44 批：COD 风格第三人称倒地镜头（取消旧死亡回放面板） ---------------- */
  startKillcam(killer, opts) {
    opts = opts || {};
    this.subState = 'killcam';
    const p = this.player;
    const k = (killer && killer !== p && killer.alive !== undefined) ? killer : null;
    const kcSrc = k || killer || null;
    this.killcam = {
      t: 0, dur: 2.5, mode: 'downed', killer: k, side: 1, camInit: false,
      px: p ? p.pos.x : 0, py: p ? p.pos.y : 0, pz: p ? p.pos.z : 0, yaw: (p && p.yaw) || 0,
      // 兼容字段：旧版 showKillcam 仅在测试/调试显式调用时使用，正常阵亡流程不再弹出回放面板
      surv: this.mode === 'surv', killerName: killer ? killer.name : '未知', killerWeapon: opts.weapon || (killer && killer.weapon),
      head: !!opts.head, explosive: !!opts.explosive, dist: opts.dist || 0,
      rankName: killer ? killer.rankName : '', level: killer ? killer.level : 0,
      tierLabel: killer ? (killer.tierLabel || '') : '', tierColor: killer ? (killer.tierColor || '') : '',
      killerCard: kcSrc && kcSrc.card != null ? kcSrc.card : 0, killerTeam: kcSrc ? kcSrc.team : 1
    };
    this.playerLocked = true; this.frozenAI = true;
    if (this.viewRoot) this.viewRoot.visible = false;
    this.hideFpMed();   // 第 47 批：倒地镜头强制清除第一人称打针手臂/手模，避免浮在镜头前
    if (this._nadeHand) this._nadeHand.visible = false;
    // 第三人称倒地：显示玩家完整角色模型（若尚未创建则补建；复位姿态后播放向后倒地动画）
    if (p) {
      if (p.ensureMesh) p.ensureMesh();
      if (p.mesh) {
        if (p.setLod) p.setLod(false);
        p.mesh.visible = true;
        p.mesh.rotation.order = 'YXZ';
        p.mesh.position.set(p.pos.x, p.pos.y, p.pos.z);
        p.mesh.rotation.set(0, p.yaw || 0, 0);
        p.mesh.scale.set(1, 1, 1);
        if (p._rig && p._rig.root) { p._rig.root.position.y = 0; p._rig.root.rotation.set(0, 0, 0); }
        if (p.plate) p.plate.visible = false;
        if (p._medProp) p._medProp.visible = false;
        if (p.flash) p.flash.visible = false;
        if (p.gun) p.gun.visible = false;   // 第 44 批：倒地镜头隐藏角色手中竖起的枪械，避免遮挡身体
      }
    }
    G.UI.setScope(false);
    if (G.UI.hideKillcam) G.UI.hideKillcam();          // 取消回放画面：确保旧回放面板 / 遮罩隐藏
    if (G.UI.setDeathCam) G.UI.setDeathCam(true);      // COD 式极简 HUD：仅留第三人称倒地画面与简短提示
    // 第 61 批：阵亡后屏幕中下方显示击败你的敌人名片（排位含段位；受设置 nameCard 开关控制）
    if (this.mode !== 'surv' && G.UI.deathCard && kcSrc && !(G.S.settings && G.S.settings.nameCard === false)) {
      G.UI.deathCard(kcSrc, { weapon: opts.weapon || (kcSrc && kcSrc.weapon), head: !!opts.head });
    }
    sfx('kcam');
  },
  updateKillcam(dt) {
    const kc = this.killcam; if (!kc) { this.subState = 'playing'; return; }
    kc.t += dt;
    const p = this.player, cam = this.camera;
    if (!p) { if (kc.t >= (kc.dur || 2.5)) this.endKillcam(); return; }
    const dur = kc.dur || 2.5;
    const timeK = clamp(kc.t / dur, 0, 1);
    // —— 玩家角色向后倒地动画（0~0.58s 倒下，随后静止；根节点在脚底，轻微侧倒更自然） ——
    const fk = clamp(kc.t / 0.58, 0, 1), fe = fk * fk * (3 - 2 * fk);
    if (p.mesh) {
      p.mesh.visible = true;
      p.mesh.rotation.order = 'YXZ';
      p.mesh.position.set(kc.px != null ? kc.px : p.pos.x, (p.pos.y || 0) + fe * 0.14, kc.pz != null ? kc.pz : p.pos.z);
      p.mesh.rotation.set(fe * 1.42, kc.yaw || p.yaw || 0, fe * 0.12 * (kc.side || 1));
    }
    // —— 第三人称近距离倒地镜头：从击杀者方向的反侧上方看向玩家，缓慢推进 + 轻环绕 ——
    const yaw = kc.yaw || p.yaw || 0;
    let bx, bz;
    if (kc.killer && kc.killer !== p) {
      let dx = p.pos.x - kc.killer.pos.x, dz = p.pos.z - kc.killer.pos.z; const dl = Math.hypot(dx, dz);
      if (dl > 0.3) { bx = dx / dl; bz = dz / dl; } else { bx = Math.sin(yaw); bz = Math.cos(yaw); }
    } else { bx = Math.sin(yaw); bz = Math.cos(yaw); }
    const rx = -bz, rz = bx, side = kc.side || 1;
    const orbit = 0.62 + timeK * 0.38, ca = Math.cos(orbit), sa = Math.sin(orbit);
    const ox = bx * ca + rx * sa * side, oz = bz * ca + rz * sa * side;
    const dist = lerp(3.95, 3.3, timeK);
    const ch = lerp(1.98, 1.66, timeK);
    const blocked = (cx, cz, cy) => {
      if (this.map && this.map.colliders) {
        for (const c of this.map.colliders) {
          if (cy < (c.top || 99) + 0.2 && cy > (c.miny || 0) - 0.1 && G.colPointHit(c, cx, cz, 0.35)) return true;
        }
      }
      return false;
    };
    let px = p.pos.x + ox * dist, pz = p.pos.z + oz * dist, cy = p.pos.y + ch;
    for (const f of [1, 0.82, 0.66, 0.5, 0.36]) {
      const tx = p.pos.x + ox * dist * f, tz = p.pos.z + oz * dist * f, ty = p.pos.y + ch * (1 + (1 - f) * 0.35);
      if (!blocked(tx, tz, ty)) { px = tx; pz = tz; cy = ty; break; }
    }
    if (!kc.camInit) { cam.position.set(px, cy, pz); cam.fov = 50; cam.updateProjectionMatrix(); kc.camInit = true; }
    else { const sm = Math.min(1, dt * 8); cam.position.x = lerp(cam.position.x, px, sm); cam.position.y = lerp(cam.position.y, cy, sm); cam.position.z = lerp(cam.position.z, pz, sm); }
    const ty = p.pos.y + lerp(0.95, 0.5, fe);
    let tx = p.pos.x, tz = p.pos.z;
    if (kc.killer && kc.killer !== p) {
      const kd = dist2(p.pos.x, p.pos.z, kc.killer.pos.x, kc.killer.pos.z);
      if (kd < 22) { const w = clamp(1 - kd / 22, 0, 1) * 0.28; tx = lerp(tx, kc.killer.pos.x, w); tz = lerp(tz, kc.killer.pos.z, w); }
    }
    cam.lookAt(tx, ty, tz);
    cam.fov = lerp(cam.fov, 47, Math.min(1, dt * 5)); cam.updateProjectionMatrix();
    if (kc.t >= kc.dur) this.endKillcam();
  },
  endKillcam() {
    const kc = this.killcam; this.killcam = null;
    if (G.UI) {
      if (G.UI.setDeathCam) G.UI.setDeathCam(false);
      if (G.UI.hideKillcam) G.UI.hideKillcam();
      if (G.UI.hideKillCard) G.UI.hideKillCard();
    }
    const p = this.player;
    if (p && p.gun) p.gun.visible = true;
    if (p && p.mesh) {
      p.mesh.visible = false;
      p.mesh.rotation.set(0, p.yaw || 0, 0);
      p.mesh.scale.set(1, 1, 1);
      p.mesh.position.set(p.pos.x, p.pos.y, p.pos.z);
    }
    this.frozenAI = false;
    if (this.mode === 'surv') {
      // 第 59 批：玩家 5 次复活机会 —— 有剩余次数则 3 秒后在安全区复活（第 100 批：3 秒，期间 F 可立即复活），用尽才结算
      const ms = this.ms;
      if ((ms.survLives || 0) > 0) {
        ms.survLives--;
        this.subState = 'respawning'; this.respawnT = 3.0; this.playerLocked = true; this.frozenAI = false;
        if (G.UI && G.UI.showSpawnOv) G.UI.showSpawnOv('复活中 · 剩余 ' + ms.survLives + '/5', 3.0, 3.0);
        if (G.UI && G.UI.toast) G.UI.toast('❤ 你已阵亡，触发复活（剩余 ' + ms.survLives + ' / 5 次）');
        sfx('respawn');
      } else {
        this.endMatch(false, { reason: '复活次数已用尽' });
      }
      return;
    }
    if (this.mode === 'sd') {
      if (this.ms.roundPhase === 'ended') { this.subState = 'deadwait'; this.frozenAI = true; G.UI.setSpectate(null); return; }
      this.sdCheckRoundEnd();
      if (this.ms.roundPhase === 'ended' || this.subState === 'ended') { this.subState = this.subState === 'ended' ? 'ended' : 'deadwait'; G.UI.setSpectate(null); return; }
      // 还有存活队友 → 进入观战视角，由 AI 队友继续把这一回合打完
      if (this.startSpectate()) return;
      this.subState = 'deadwait'; this.playerLocked = true; this.frozenAI = false;
      G.UI.setSpectate(null);
      return;
    }
    this.subState = 'respawning'; this.respawnT = 3.0; this.playerLocked = true;
    G.UI.showSpawnOv('重新部署', 3.0, 3.0);
  },
  /* ---------------- 爆破观战：阵亡后看存活队友打完本回合 ---------------- */
  specMates() { return this.actors.filter(a => a.alive && !a.isPlayer && a.team === 0); },
  startSpectate() {
    const mates = this.specMates();
    if (!mates.length) return false;
    // 优先观战离阵亡地点最近的队友
    mates.sort((a, b) => dist2(a.pos.x, a.pos.z, this.player.pos.x, this.player.pos.z) - dist2(b.pos.x, b.pos.z, this.player.pos.x, this.player.pos.z));
    this.specId = mates[0].id;
    this.subState = 'spectate'; this.playerLocked = true; this.frozenAI = false;
    if (this.viewRoot) this.viewRoot.visible = false;
    G.UI.setScope(false);
    this.camSnap = true;
    G.UI.setSpectate(mates[0].name, mates.length, mates[0]);
    return true;
  },
  spectateNext() {
    const mates = this.specMates(); if (!mates.length) return;
    let i = mates.findIndex(a => a.id === this.specId);
    i = (i + 1) % mates.length;
    this.specId = mates[i].id; this.camSnap = true;
    G.UI.setSpectate(mates[i].name, mates.length, mates[i]);
    sfx('ui');
  },
  updateSpectate(dt) {
    if (this.subState !== 'spectate') return;
    const ms = this.ms, mates = this.specMates();
    if (!mates.length) {
      // 队友全部阵亡：原地等待回合结算 / 下一回合重生
      this.subState = 'deadwait'; this.playerLocked = true;
      G.UI.setSpectate(null);
      return;
    }
    let t = mates.find(a => a.id === this.specId);
    if (!t) { t = mates[0]; this.specId = t.id; G.UI.setSpectate(t.name, mates.length, t); }
    const cam = this.camera;
    const fx = -Math.sin(t.yaw), fz = -Math.cos(t.yaw);
    let bx = Math.sin(t.yaw), bz = Math.cos(t.yaw);
    // 相机避墙：后拉距离遇墙逐步收缩
    let d = 3.5;
    while (d > 1.1 && !this.map.nav.clearXZ(t.pos.x, t.pos.z, t.pos.x + bx * d, t.pos.z + bz * d)) d -= 0.3;
    const cx = t.pos.x + bx * d + Math.cos(t.yaw) * 0.55, cz = t.pos.z + bz * d - Math.sin(t.yaw) * 0.55, cy = t.pos.y + 2.12 + d * 0.06;
    if (this.camSnap) { cam.position.set(cx, cy, cz); this.camSnap = false; }
    else { const k = Math.min(1, dt * 10); cam.position.x = lerp(cam.position.x, cx, k); cam.position.y = lerp(cam.position.y, cy, k); cam.position.z = lerp(cam.position.z, cz, k); }
    const pv = clamp(t.pitch, -0.9, 0.9);
    cam.lookAt(t.pos.x + fx * 5.2, 1.42 + pv * 4.6, t.pos.z + fz * 5.2);
    cam.fov = lerp(cam.fov, 74, Math.min(1, dt * 6));
    cam.updateProjectionMatrix();
    G.UI.setSpectate(t.name, mates.length, t, true);
  },

  /* ---------------- 第 46 批：三组自定义配装（游戏内 ~ 选择 → 下次复活生效） ---------------- */
  // 第 100 批：统一返回当前模式是否禁止切换配装组（与 ~ 选择界面 / cycleLoadoutGroup 共用规则）
  loadoutGroupLockMsg() {
    if (this.mode === 'gg') return '🔒 军备竞赛统一规则：本模式不能切换配装组';
    if (this.mode === 'melee') return '🔒 近战对决统一规则：本模式不能切换配装组';
    if (this.mode === 'pistol') return '🔒 手枪对决仅限手枪：本模式不能切换配装组';   // 第 88 批
    if (this.mode === 'shotgun') return '🔒 霰弹对决仅限霰弹枪：本模式不能切换配装组';   // 第 94 批
    if (this.mode === 'roulette') return '🔒 轮盘大乱斗统一武器：本模式不能切换配装组';   // 第 104 批
    return '';
  },
  // 第 100 批：配装组选择界面直接指定某一组（自由选择；只改 pendingGroup，阵亡后下次复活由 applyPendingGroup 生效）
  selectLoadoutGroup(idx) {
    if (!this.player || this.state !== 'battle') return false;
    const lm = this.loadoutGroupLockMsg();
    if (lm) { if (G.UI && G.UI.toast) G.UI.toast(lm); return false; }
    const arr = (G.S && Array.isArray(G.S.loadouts) && G.S.loadouts.length) ? G.S.loadouts : null;
    if (!arr) return false;
    idx = Math.max(0, Math.min(arr.length - 1, parseInt(idx, 10) || 0));
    const cur = Math.max(0, Math.min(arr.length - 1, this.activeGroup != null ? this.activeGroup : (G.S.loadoutIdx | 0)));
    this.pendingGroup = (idx === cur) ? null : idx;
    const sel = (this.pendingGroup != null) ? this.pendingGroup : cur;
    const lo = arr[sel] || G.S.loadout || {};
    const wn = id => (WMAP[id] && WMAP[id].name) || '—';
    const nm = '配装' + (sel + 1) + '「' + (lo.name || '') + '」';
    if (this.pendingGroup != null) {
      if (G.UI && G.UI.toast) G.UI.toast('🎒 已选 ' + nm + '：主 ' + wn(lo.primary) + ' / 副 ' + wn(lo.secondary) + ' / 近战 ' + wn(lo.melee) + ' · 阵亡后下次复活生效');
    } else {
      if (G.UI && G.UI.toast) G.UI.toast('🎒 继续使用 ' + nm + '（取消切换，当前这条命不变）');
    }
    if (G.UI && G.UI.showGroupTip) G.UI.showGroupTip(5);
    if (G.UI && G.UI.refreshGroupTip) G.UI.refreshGroupTip();
    sfx('ui');
    return true;
  },
  cycleLoadoutGroup() {
    if (!this.player || this.state !== 'battle') return;
    if (this.mode === 'gg') { if (G.UI && G.UI.toast) G.UI.toast('🔒 军备竞赛统一规则：本模式不能切换配装组'); return; }
    if (this.mode === 'melee') { if (G.UI && G.UI.toast) G.UI.toast('🔒 近战对决统一规则：本模式不能切换配装组'); return; }
    if (this.mode === 'pistol') { if (G.UI && G.UI.toast) G.UI.toast('🔒 手枪对决仅限手枪：本模式不能切换配装组'); return; }   // 第 88 批
    if (this.mode === 'shotgun') { if (G.UI && G.UI.toast) G.UI.toast('🔒 霰弹对决仅限霰弹枪：本模式不能切换配装组'); return; }   // 第 94 批
    if (this.mode === 'roulette') { if (G.UI && G.UI.toast) G.UI.toast('🔒 轮盘大乱斗统一武器：本模式不能切换配装组'); return; }   // 第 104 批
    const arr = (G.S && Array.isArray(G.S.loadouts) && G.S.loadouts.length) ? G.S.loadouts : null;
    if (!arr) return;
    const cur = Math.max(0, Math.min(arr.length - 1, this.activeGroup != null ? this.activeGroup : (G.S.loadoutIdx | 0)));
    const base = (this.pendingGroup != null) ? this.pendingGroup : cur;
    const next = (base + 1) % arr.length;   // 第 78 批：四组循环（突击组 → 爆破组 → 侦察组 → 火力组）
    this.pendingGroup = (next === cur) ? null : next;
    const sel = (this.pendingGroup != null) ? this.pendingGroup : cur;
    const lo = arr[sel] || G.S.loadout;
    const wn = id => (WMAP[id] && WMAP[id].name) || '—';
    const nm = '配装' + (sel + 1) + '「' + ((lo && lo.name) || '') + '」';
    if (this.pendingGroup != null) {
      if (G.UI && G.UI.toast) G.UI.toast('🎒 已选 ' + nm + '：主 ' + wn(lo.primary) + ' / 副 ' + wn(lo.secondary) + ' / 近战 ' + wn(lo.melee) + ' · 阵亡后下次复活生效' + (this.isTouch ? '（再点配装条继续切换）' : ''));
    } else {
      if (G.UI && G.UI.toast) G.UI.toast('🎒 取消切换 · 继续使用 ' + nm + '（当前这条命不变）');
    }
    if (G.UI && G.UI.showGroupTip) G.UI.showGroupTip(5);   // 第 76 批：手动切换时同样提示 5 秒
    if (G.UI && G.UI.refreshGroupTip) G.UI.refreshGroupTip();
    sfx('ui');
  },
  // 把 pendingGroup 应用到玩家自有配装（复活前调用；返回是否切换成功）
  applyPendingGroup() {
    const p = this.player; if (!p) return false;
    const idx = this.pendingGroup;
    if (idx == null || idx === this.activeGroup) { this.pendingGroup = null; return false; }
    if (this.mode === 'gg' || this.mode === 'melee' || this.mode === 'pistol' || this.mode === 'shotgun' || this.mode === 'roulette') { this.pendingGroup = null; return false; }
    const arr = (G.S && Array.isArray(G.S.loadouts)) ? G.S.loadouts : [];
    const lo = arr[idx]; if (!lo) { this.pendingGroup = null; return false; }
    // 先切换存档当前组，使 setLoadout 读取该组的 4 个被动，并让大厅背包记住最后使用的组
    G.selectLoadout(idx);
    let primary = lo.primary, secondary = lo.secondary, melee = lo.melee;
    if (!WMAP[primary] || !G.weaponUnlocked(WMAP[primary])) primary = 'm4a1';
    if (!WMAP[secondary] || WMAP[secondary].cls !== '手枪' || !G.weaponUnlocked(WMAP[secondary])) secondary = 'glock';
    if (!WMAP[melee] || !WMAP[melee].melee) melee = 'knife';
    // 狙击对决：仍只允许背包里的狙击枪 / 射手步枪（组内不是狙击类则自动补默认狙击）
    const isSniperCls = id => !!(WMAP[id] && (WMAP[id].cls === '狙击枪' || WMAP[id].cls === '射手步枪'));
    if (this.mode === 'sniper') {
      if (!isSniperCls(primary)) primary = 'awm';
      if (!isSniperCls(secondary) || secondary === primary) secondary = (primary === 'barrett' ? 'awm' : 'barrett');
    }
    let rocket = (lo.rocket && WMAP[lo.rocket] && WMAP[lo.rocket].cls === '火箭筒') ? lo.rocket : '';
    if (!rocket || rocket === primary || this.mode === 'sniper') rocket = '';
    if (rocket && !G.weaponUnlocked(WMAP[rocket])) rocket = 'panzerfaust';
    p.pickedSlots = [false, false, false, false];
    p.setLoadout(primary, secondary, melee, rocket);
    // 第 56/113 批：换配装组后按该组主/副武器与 5 号火箭筒各自读取大厅「枪械改装」配置
    p.setSlotAtts(0, G.gunsmithAtts(primary));
    p.setSlotAtts(1, G.gunsmithAtts(secondary));
    p.setSlotOptic(0, G.gunsmithOptic(primary));
    p.setSlotOptic(1, G.gunsmithOptic(secondary));
    if (rocket) { p.setSlotAtts(3, G.gunsmithAtts(rocket)); p.setSlotOptic(3, G.gunsmithOptic(rocket)); }
    p.lethal = lo.lethal; p.tactical = lo.tactical; p.lethalKind = p.lethal; p.tacticalKind = p.tactical;
    p.lethalCd = 0; p.tacCd = 0;
    p.snapshotOwnLoadout(true);
    p.recalcMods();
    this.activeGroup = idx; this.pendingGroup = null;
    if (this.buildViewmodel) this.buildViewmodel();
    if (p.rebuildMesh && p.mesh) { p.rebuildMesh(); p.mesh.visible = !!G.S.settings.thirdPerson && !!p.alive; }
    if (this.viewRoot) this.viewRoot.visible = !G.S.settings.thirdPerson;
    return true;
  },
  doRespawn() {
    const _grpSw = this.applyPendingGroup();   // 第 46 批：阵亡后下一次复活生效（先换装再重生）
    const p = this.player, sp = this.pickSpawn();
    p.respawnFull(sp.x, sp.z, dirToYaw(-sp.x + rnd(-3, 3), -sp.z + rnd(-3, 3)));
    p.sprinting = false; this.input.sprintTouch = false; this.input.sprintLatch = false; this.input.wTapT = 0; this.input.sprintTapT = 0; this.input.grenadeHold = false;   // 第 23/24 批：重生后取消奔跑锁定与投掷蓄力
    if (this.mode === 'gg') this.applyGGWeapon(p);
    else if (this.mode === 'melee') this.applyMeleeWeapon(p);   // 第 87 批：近战对决每次复活重新随机近战武器
    else if (this.mode === 'shotgun') this.applyShotgunWeapon(p);   // 第 94 批：霰弹对决复活统一霰弹枪（优先背包霰弹，否则本局随机霰弹）
    else if (this.mode === 'roulette') this.rouletteEquip(p);   // 第 104 批：轮盘大乱斗复活拿到当前阶段轮盘武器
    this.subState = 'playing'; this.playerLocked = false; this.frozenAI = false;
    if (G.UI && G.UI.relockCursor) G.UI.relockCursor();   // 第 100 批：阵亡期间打开过配装组界面（释放过鼠标）→ 复活后重新锁定指针
    G.UI.showSpawnOv(null); G.UI.flashSpawn();
    this.camSnap = true;
    if (this.viewRoot) { this.viewRoot.visible = !G.S.settings.thirdPerson; }
    p._fpThrowT = 0; p.adsHeld = false; p.adsK = 0; if (this._nadeHand) this._nadeHand.visible = false; this.hideFpMed(); p.medT = 0;
    if (p.mesh) { p.mesh.visible = !!G.S.settings.thirdPerson && !!p.alive; if (p.mesh.visible) { p.mesh.position.set(p.pos.x, p.pos.y, p.pos.z); p.mesh.rotation.set(0, p.yaw, 0); } }
    sfx('respawn');
    if (G.UI && G.UI.medal) G.UI.medal('🛡 安全区复活 · ' + (G.SPAWN_PROTECT || 3) + ' 秒保护', 'cy');
    if (G.UI && G.UI.showGroupTip && this.mode !== 'melee' && this.mode !== 'pistol' && this.mode !== 'shotgun' && this.mode !== 'roulette') G.UI.showGroupTip(5);   // 第 76 批：重生后提示 5 秒配装切换；第 87/88/104 批对决不显示
    if (_grpSw && G.UI && G.UI.toast) {
      const _gl = (G.S.loadouts && G.S.loadouts[this.activeGroup]) || G.S.loadout || {};
      G.UI.toast('🎒 新配装已生效：配装' + (this.activeGroup + 1) + '「' + (_gl.name || '') + '」· 主武器 ' + ((WMAP[p.weapon] || {}).name || '') + ' · 投掷物 ' + ((LETHALS.find(l => l.id === p.lethal) || {}).name || ''));
    }
  },
  pickSpawn(exclude) {
    const team = (this._spawnTeam != null) ? this._spawnTeam : (exclude ? (exclude.team || 0) : 0);
    this._spawnTeam = undefined;
    // 第 154 批：合作守卫战 —— 玩家与 AI 队友均在基地核心附近重新部署
    if (this.mode === 'guard' && this.ms && this.ms.guard && team === 0) {
      const gd = this.ms.guard, ang = rnd(TAU), rr = rnd(2.2, 4.6);
      let sx = gd.baseX + Math.cos(ang) * rr, sz = gd.baseZ + Math.sin(ang) * rr;
      const half = (this.map.size || 120) / 2 - 4; sx = clamp(sx, -half, half); sz = clamp(sz, -half, half);
      if (G.collideStep) { const res = G.collideStep(this.map, sx, sz, 0.46, sx, sz); sx = res.x; sz = res.z; }
      return { x: sx, z: sz };
    }
    let pool;
    if (this.ffa || this.mode === 'surv') pool = (this.map.spawns.a || []).concat(this.map.spawns.b || []);
    else if (team === 1) pool = (this.map.spawns.b || []).slice();
    else if (team === 2) pool = (((this.ms && this.ms.warSpawns && this.ms.warSpawns[2]) || this.map.spawns.b) || []).slice();
    else pool = (this.map.spawns.a || []).slice();
    /* ---- 第 24 批：随机复活 + 安全区复活 + 已占领据点复活 + 反扎堆 ----
     *  1) 候选池 = 本方出生点 + 本方已占领据点（dom / war / koth 已占领热点）内的安全落点；
     *  2) 打分 = 离最近敌人/敌方载具越远越好 − 最近刚有人复活过的位置惩罚 − 同队扎堆惩罚 + 随机扰动；
     *  3) 从得分最高的前 5 个候选里按权重随机抽取（不再固定取前 3 的随机，也不会永远落在同一个点）。 */
    const zonePts = [];
    const canZone = !this.ffa && this.mode !== 'surv' && this.mode !== 'sd' && this.mode !== 'gg' && this.mode !== 'sniper' && this.mode !== 'gunfight' && this.mode !== 'melee' && this.mode !== 'pistol' && this.mode !== 'shotgun';
    if (canZone) {
      const own = team === 0 ? 1 : team === 1 ? 2 : 3;
      const half = (this.map.size || 120) / 2 - 4;
      const zones = (this.map.zones || []).filter(z => z.owner === own);
      for (const z of zones) {
        const tries = (this.mode === 'dom') ? 3 : 1;
        for (let k = 0; k < tries; k++) {
          const ang = Math.random() * Math.PI * 2, rr = Math.sqrt(Math.random()) * Math.min((z.r || 6) * 0.6, 7);
          const x = z.x + Math.cos(ang) * rr, zz = z.z + Math.sin(ang) * rr;
          if (Math.abs(x) > half || Math.abs(zz) > half) continue;
          const res = G.collideStep(this.map, x, zz, 0.46, x, zz);
          if (Math.hypot(res.x - x, res.z - zz) > 0.08) continue;   // 建筑 / 障碍占位不能复活
          zonePts.push({ x, z: zz, _zone: z.name });
        }
      }
      if (this.mode === 'koth' && this.ms && this.ms.kothOwner === own && this.map.hpSpots && this.map.hpSpots.length) {
        const hs = this.map.hpSpots[this.ms.kothIdx % this.map.hpSpots.length];
        for (let k = 0; k < 2; k++) {
          const ang = Math.random() * Math.PI * 2, rr = 1.5 + Math.random() * 2.5;
          const x = hs.x + Math.cos(ang) * rr, zz = hs.z + Math.sin(ang) * rr;
          const res = G.collideStep(this.map, x, zz, 0.46, x, zz);
          if (Math.hypot(res.x - x, res.z - zz) > 0.08) continue;
          zonePts.push({ x, z: zz, _zone: '热点' + hs.name });
        }
      }
    }
    if (zonePts.length) {
      // 据点点位最多占候选池 45%，避免全部复活在据点里被人堵门
      const maxZ = Math.max(1, Math.floor((pool.length + zonePts.length) * 0.45));
      for (let i = 0; i < Math.min(zonePts.length, maxZ); i++) pool.push(zonePts[i]);
    }
    if (!pool.length) pool = this.map.spawns.a || this.map.spawns.b || [{ x: 0, z: 0 }];
    // 去重：部分地图出生点有完全重合的坐标，合并为一个候选，避免同一位置被重复加权
    {
      const seenP = {}, uniq = [];
      for (const q of pool) { const k = Math.round(q.x * 2) + ',' + Math.round(q.z * 2); if (!seenP[k]) { seenP[k] = 1; uniq.push(q); } }
      if (uniq.length) pool = uniq;
    }
    // 清理 8 秒前的复活记录
    const nowT = this.time || 0;
    if (!this._spawnRecent) this._spawnRecent = [];
    this._spawnRecent = this._spawnRecent.filter(r => nowT - r.t < 8).slice(-24);
    const scored = pool.map(sp => {
      let md = 1e9;
      for (const o of this.actors) {
        if (!o.alive || o === exclude) continue;
        if (!this.ffa && exclude && o.team === exclude.team) continue;
        const d = dist2(sp.x, sp.z, o.pos.x, o.pos.z); if (d < md) md = d;
      }
      for (const v of (this.vehicles || [])) {
        if (!v.alive || !v.driver) continue;
        if (!this.ffa && exclude && v.driver.team === exclude.team) continue;
        const d = dist2(sp.x, sp.z, v.pos.x, v.pos.z) * 0.6; if (d < md) md = d;
      }
      if (md === 1e9) md = 40;
      let crowd = 0, recent = 0;
      // 反扎堆：同队（或 FFA 所有存活者）在 7.5m 内的人数惩罚；最近 8 秒刚用过的位置按距离惩罚
      for (const o of this.actors) {
        if (o === exclude) continue;
        if (!this.ffa && exclude && o.team !== exclude.team) continue;
        if (this.ffa && !o.alive) continue;
        // 同队阵亡者也会在数秒后复活，按站位计入反扎堆（避免连续多人倒在同一角落又堆在一起复活）
        const d = dist2(sp.x, sp.z, o.pos.x, o.pos.z);
        if (d < 7.5) crowd += (7.5 - d) * 0.9;
      }
      for (const r of this._spawnRecent) {
        const d = dist2(sp.x, sp.z, r.x, r.z);
        if (d < 7.5) recent += (7.5 - d) * 2.2;
      }
      crowd = Math.min(12, crowd); recent = Math.min(10, recent);
      return { sp, md, crowd, recent, score: 0 };
    });
    /* ---- 第 24 批：硬约束选点（软打分容易被随机扰动 / 连续阵亡带偏）----
     *  ① 安全约束：只保留离敌人 ≥ max(7m, 最远点 × 60%) 的候选（没有安全点时才退而求其次取最远的 1~2 个）；
     *  ② 反扎堆硬过滤：在安全候选里只保留「队友最少」的一档（有零队友点位就绝不选队友堆里的点）；
     *  ③ 轮换：候选内按 距离 + 安全加成 − 扎堆 − 最近 8 秒使用惩罚 + 随机扰动 排序，取前 3 按权重随机。 */
    scored.sort((a, b) => b.md - a.md);
    const mdBest = scored[0].md;
    let safeC = scored.filter(s => s.md >= Math.max(6.5, Math.min(15, mdBest * 0.62)));   // 安全阈值：离最远点 62% / 最低 6.5m / 封顶 15m（≥15m 同样安全）；再交给反扎堆硬过滤与轮换
    if (!safeC.length) safeC = scored.filter(s => s.md >= mdBest - 1.5);
    const minCrowd = Math.min.apply(null, safeC.map(s => s.crowd));
    let cand = safeC.filter(s => s.crowd <= minCrowd + 0.6);
    if (cand.length < 3) { const c2 = safeC.filter(s => s.crowd <= minCrowd + 3.2); if (c2.length > cand.length) cand = c2; }   // 候选太少时放宽到“轻微拥挤”，仍硬排除扎堆点（5m 内多人 crowd≥6）
    if (!cand.length) cand = safeC;
    // 反连续扎堆：优先避开 8 秒内刚复活过 / 刚被同批人机选中的点（相距 6m 内），保证多人同时复活也不重叠
    {
      let minR = 1e9; for (const s of cand) if (s.recent < minR) minR = s.recent;
      const fresh = cand.filter(s => s.recent <= Math.max(2.8, minR + 0.5));
      if (fresh.length >= 2) cand = fresh;
    }
    for (const s of cand) {
      const safe = s.md > 18 ? 8 : s.md > 11 ? 3 : 0;
      const zBias = s.sp && s.sp._zone ? 6 : 0;   // 据点复活点加权：已占领据点稳定有机会成为复活点
      s.score = s.md + safe + zBias - s.crowd - s.recent + Math.random() * 6;
    }
    // 在全部「安全 + 不扎堆」候选里按分数加权随机（不再只取前 3），保证随机性 / 不盯一个点刷 / 据点都能用到
    let lo = 1e9; for (const s of cand) if (s.score < lo) lo = s.score;
    let tw = 0; const wts = cand.map(s => { const w = Math.min(1.25, 1 + Math.max(0, s.score - lo) * 0.03); tw += w; return w; });   // 近似均匀的加权：最高分封顶 1.25 倍，避免某几个点被反复刷到
    let pick = cand[0].sp, roll = Math.random() * tw;
    for (let i = 0; i < cand.length; i++) { roll -= wts[i]; if (roll <= 0) { pick = cand[i].sp; break; } }
    this._spawnRecent.push({ x: pick.x, z: pick.z, t: nowT });
    if (this._spawnRecent.length > 24) this._spawnRecent.shift();
    return pick;
  },
  updateRespawns(dt) {
    const allow = this.mode !== 'surv' && this.mode !== 'sd';
    for (const a of this.actors) {
      if (!a.alive) {
        a.corpseT = (a.corpseT || 0) + dt;
        /* 第 59 批：生存模式智能队友 5 次复活机会（4 秒倒计时后在玩家附近安全区重新部署） */
        if (this.mode === 'surv' && a.isSurvAlly) {
          if (a._survNoMore) continue;
          a.respawnT = (a.respawnT || 0) + dt;
          if (a.respawnT >= 4.0 && this.subState !== 'ended') {
            const ms = this.ms;
            if ((ms.allyLives || 0) > 0) {
              ms.allyLives--;
              const p = this.player, base = (p && p.alive) ? p : (this.map.spawns.a && this.map.spawns.a[0]) || a.pos;
              let ang = rnd(0, TAU), rr = rnd(2.6, 4.2), sx = base.pos ? base.pos.x + Math.cos(ang) * rr : base.x + Math.cos(ang) * rr, sz = base.pos ? base.pos.z + Math.sin(ang) * rr : base.z + Math.sin(ang) * rr;
              const half = (this.map.size || 120) / 2 - 4; sx = Math.max(-half, Math.min(half, sx)); sz = Math.max(-half, Math.min(half, sz));
              const res = G.collideStep ? G.collideStep(this.map, sx, sz, 0.46, sx, sz) : { x: sx, z: sz };
              a.respawnAt(res.x, res.z, dirToYaw((base.pos ? base.pos.x : base.x) - res.x, (base.pos ? base.pos.z : base.z) - res.z));
              a.spawnProtect = 3 + ((a.mods && a.mods.spawnShield) || 0); a.respawnT = 0;
              FX.burst(res.x, 1.0, res.z, 16, 0x4fe3ff, 4.2, 0.1, 0.5, { up: 1.4 }); sfx('respawn');
              if (G.UI && G.UI.toast) G.UI.toast('🤖 智能队友已重新部署（剩余复活 ' + ms.allyLives + ' / 5 次）');
              if (G.UI && G.UI.banner) G.UI.banner('队友已复活', '剩余复活次数 ' + ms.allyLives + ' / 5 · 继续并肩作战');
            } else {
              a._survNoMore = true;
              if (G.UI && G.UI.toast) G.UI.toast('💀 智能队友复活次数已用尽，无法再部署');
            }
          }
          continue;
        }
        if (a.isBot && allow && !a.waveMob) {
          a.respawnT = (a.respawnT || 0) + dt;
          if (a.respawnT >= 3.4 && this.subState !== 'killcam' && this.subState !== 'ended') {
            this._spawnTeam = a.team;
            const sp = this.pickSpawn(a);
            a.respawnAt(sp.x, sp.z, dirToYaw(-sp.x + rnd(-3, 3), -sp.z + rnd(-3, 3)));
            if (G.UI && G.UI.showSpawnProtect) G.UI.showSpawnProtect(a);   // 人机安全区复活提示（无阻挡）
            if (this.mode === 'gg') {
              if (a.isPlayer) this.applyGGWeapon(a);
              else { const seq = MODE_WEAPON.gg; const _wid = seq[Math.min(a.ggLevel || 0, seq.length - 1)]; a.setWeapon(_wid, [], this.ggOptic(_wid)); }
            } else if (this.mode === 'melee') {
              a.setWeapon(choice(MODE_WEAPON.melee), [], 'iron');   // 第 87 批：近战对决人机复活随机近战
            } else if (this.mode === 'shotgun') {
              a.setWeapon(choice(MODE_WEAPON.shotgun), [], 'iron');   // 第 94 批：霰弹对决人机复活随机霰弹枪
            } else if (this.mode === 'roulette') {
              const _rrs = this.rouletteStage(this.roulette ? this.roulette.phase : 0); a.setWeapon(_rrs.wid, [], this.ggOptic(_rrs.wid));   // 第 104 批：轮盘大乱斗人机复活拿当前阶段武器
            }
          }
        }
      }
    }
  },


  /* ---------------- 第 104 批：轮盘大乱斗 ---------------- */
  initRoulette() {
    const wheel = G.ROULETTE_WHEEL || [];
    const seq = []; let deck = [];
    const shf = arr => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = arr[i]; arr[i] = arr[j]; arr[j] = t; } return arr; };
    let guard = 0;
    while (seq.length < 24 && wheel.length && guard++ < 200) {
      if (!deck.length) {
        deck = shf(wheel.slice());
        if (seq.length && deck.length > 1 && deck[0].key === seq[seq.length - 1].key) { const t = deck[0]; deck[0] = deck[1]; deck[1] = t; }
      }
      const def = deck.shift();
      const pool = G.rouletteWeaponPool ? G.rouletteWeaponPool(def) : [];
      if (!pool.length) continue;
      // 优先选择未在当前序列相邻重复的同类枪；同类池随机
      const wid = pool[Math.floor(Math.random() * pool.length)].id;
      seq.push({ idx: seq.length, key: def.key, icon: def.icon || '🎡', catName: def.name, wid, wname: (WMAP[wid] || {}).name || wid });
    }
    this.roulette = { seq, phase: 0, t: G.ROULETTE_STEP || 20, step: G.ROULETTE_STEP || 20, swaps: 0, history: [] };
  },
  rouletteStage(i) {
    const r = this.roulette || (this.initRoulette(), this.roulette);
    return r.seq[Math.max(0, Math.min(r.seq.length - 1, i | 0))] || { wid: 'm4a1', wname: 'M4A1', catName: '突击步枪', icon: '🔫', key: 'ar' };
  },
  rouletteEquip(a, rebuild) {
    if (!a || !this.roulette) return null;
    const st = this.rouletteStage(this.roulette.phase), id = st.wid, opt = this.ggOptic(id);
    if (a.isPlayer) {
      if (a.syncSlot) a.syncSlot();
      for (let sl = 0; sl < 3; sl++) a.equipSlot(sl, id, [], opt);
      a.slot = 0; a.pendingSlot = -1; a.applySlot(0);
      if (a.snapshotOwnLoadout) a.snapshotOwnLoadout(true);
      a.pickedSlots = [false, false, false, false];
      if (rebuild !== false && this.buildViewmodel) this.buildViewmodel();
    } else {
      a.setWeapon(id, [], opt);
      a.pickedSlots = [false, false, false, false];
      a._pickedWeapon = false;
    }
    a.rouletteWeapon = id;
    return id;
  },
  rouletteEquipAll() {
    if (!this.roulette) return;
    for (const a of this.actors) { try { this.rouletteEquip(a, a.isPlayer); } catch (e) { } }
  },
  updateRoulette(dt) {
    const r = this.roulette; if (!r) return;
    if (this.subState === 'ended') return;
    r.t -= dt;
    if (r.t <= 0) {
      if (r.phase + 1 < r.seq.length) {
        r.phase++; r.t = r.step; r.swaps++;
        r.history.push(r.phase);
        this.rouletteEquipAll();
        const st = this.rouletteStage(r.phase);
        // 换枪后重置开火 / 瞄准 / 换弹状态，避免旧枪状态卡住新枪
        try { if (this.player) { this.player.adsHeld = false; this.player.adsK = 0; this.player.reloadT = 0; this.player.switchT = 0.35; this.input.fireLatch = false; this.input.semiLatch = false; } } catch (e) { }
        try { if (G.UI && G.UI.banner) G.UI.banner((st.icon || '🎡') + ' 轮盘转动 · ' + st.catName + ' · ' + st.wname, '全员统一武器 · 下一轮 ' + r.step + ' 秒后转动'); } catch (e) { }
        try { sfx('rank'); } catch (e) { }
        if (G.UI && G.UI.toast) G.UI.toast('🎡 轮盘大乱斗：本阶段全员武器「' + st.wname + '」（' + st.catName + '）');
      } else r.t = 0;
    }
  },

  /* ---------------- GG 军备竞赛 ---------------- */
  ggAdvance(killer) {
    killer.ggLevel++;
    const seq = MODE_WEAPON.gg;
    if (killer.ggLevel >= seq.length) {
      this.checkMatchEnd();
      return;
    }
    if (killer.isPlayer) this.applyGGWeapon(killer);
    else killer.setWeapon(seq[killer.ggLevel], [], this.ggOptic(seq[killer.ggLevel]));
    if (killer.isPlayer) G.UI.toast('武器进阶：' + WMAP[seq[Math.min(killer.ggLevel, seq.length - 1)]].name + ' (' + killer.ggLevel + '/' + seq.length + ')');
  },
  applyGGWeapon(p) {
    const seq = MODE_WEAPON.gg, id = seq[Math.min(p.ggLevel, seq.length - 1)];
    p.syncSlot();
    p.equipSlot(0, id, [], this.ggOptic(id));   // 第 25 批：统一规则 —— 固定瞄具、无随机配件，20 级固定武器阶梯
    this.buildViewmodel();
  },
  /* 第 87 批：近战对决 —— 每次复活从 50 把近战武器中随机一把（三槽同步，统一规则） */
  applyMeleeWeapon(p) {
    const pool = MODE_WEAPON.melee, id = pool[Math.floor(Math.random() * pool.length)];
    if (p.isPlayer) {
      if (p.syncSlot) p.syncSlot();
      p.equipSlot(0, id, [], 'iron'); p.equipSlot(1, id, [], 'iron'); p.equipSlot(2, id, [], 'iron');
      p.slot = 0; p.pendingSlot = -1; p.applySlot(0);
      if (p.snapshotOwnLoadout) p.snapshotOwnLoadout(true);
      if (this.buildViewmodel) this.buildViewmodel();
      if (G.UI && G.UI.toast) G.UI.toast('🔪 近战对决：本次随机近战武器「' + ((WMAP[id] || {}).name || '近战') + '」');
    } else { p.setWeapon(id, [], 'iron'); }
    return id;
  },

  /* 第 94 批：霰弹对决 —— 每次复活统一霰弹枪（玩家优先背包主武器中的霰弹枪，否则沿用本局随机霰弹；三槽同步） */
  applyShotgunWeapon(p) {
    const pool = MODE_WEAPON.shotgun;
    let id = 'm870';
    if (p.isPlayer) {
      const lo = (G.S && G.S.loadouts && G.S.loadouts[this.activeGroup]) || (G.S && G.S.loadout) || {};
      const bp = lo.primary && WMAP[lo.primary] && WMAP[lo.primary].cls === '霰弹枪' ? lo.primary : '';
      id = bp || (this._shotgunInitId && WMAP[this._shotgunInitId] && WMAP[this._shotgunInitId].cls === '霰弹枪' ? this._shotgunInitId : pool[Math.floor(Math.random() * pool.length)]);
      if (p.syncSlot) p.syncSlot();
      p.equipSlot(0, id, [], 'iron'); p.equipSlot(1, id, [], 'iron'); p.equipSlot(2, id, [], 'iron');
      p.slot = 0; p.pendingSlot = -1; p.applySlot(0);
      if (p.snapshotOwnLoadout) p.snapshotOwnLoadout(true);
      if (this.buildViewmodel) this.buildViewmodel();
      if (G.UI && G.UI.toast) G.UI.toast('🔫 霰弹对决：本局武器「' + ((WMAP[id] || {}).name || '霰弹枪') + '」');
    } else { p.setWeapon(id, [], 'iron'); }
    return id;
  },

  /* ---------------- 据点 ---------------- */
  buildDomZones() {
    this.map.zones.forEach(z => {
      z.owner = 0; z.prog = [0, 0]; z.pulse = 0;
      const grp = new THREE.Group(); grp.position.set(z.x, 0, z.z);
      const ringMat = new THREE.MeshBasicMaterial({ color: 0xaebac6, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false });
      const ring = new THREE.Mesh(new THREE.RingGeometry(z.r - 0.42, z.r, 40), ringMat);
      ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06; grp.add(ring);
      const inner = new THREE.Mesh(new THREE.RingGeometry(z.r * 0.36 - 0.12, z.r * 0.36, 30), ringMat.clone());
      inner.rotation.x = -Math.PI / 2; inner.position.y = 0.06; grp.add(inner);
      const colMat = new THREE.MeshBasicMaterial({ color: 0xaebac6, transparent: true, opacity: 0.085, side: THREE.DoubleSide, depthWrite: false });
      const col = new THREE.Mesh(new THREE.CylinderGeometry(z.r, z.r, 4.2, 32, 1, true), colMat);
      col.position.y = 2.1; grp.add(col);
      const label = makeLetterSprite(z.name, '#ffffff');
      label.position.y = 3.2; grp.add(label);
      this.wzGroup.add(grp);
      z.mesh = { grp, ring, inner, col, label, ringMat, innerMat: inner.material, colMat };
      this.paintZone(z);
    });
  },
  paintZone(z) {
    const col = z.owner === 1 ? 0x3ad7ff : z.owner === 2 ? 0xff4b55 : 0xaebac6;
    const m = z.mesh; if (!m) return;
    m.ringMat.color.setHex(col); m.innerMat.color.setHex(col); m.colMat.color.setHex(col);
  },
  captureZone(z, team) {
    z.owner = team; z.prog[team - 1] = 1; z.prog[2 - team] = 0; z.pulse = 1;
    this.paintZone(z);
    const p = this.player;
    if (team === 1) {
      G.UI.toast('我方占领据点 ' + z.name); sfx('uitwo');
      if (p.alive && dist2(p.pos.x, p.pos.z, z.x, z.z) <= z.r + 1) {
        this.pMatch.domCaptures++; this.pMatch.score += 100; p.score += 100;
        G.addDaily('domCaptures', 1); G.addDaily('score', 100);
      }
    } else { G.UI.toast('敌方占领据点 ' + z.name); sfx('uitwo'); }
  },

  /* ============ 第 128 批：大战场·三方据点拉锯（A~E 五据点，占领后每秒产分） ============ */
  buildWarZones() {
    if (!this.map || !this.map.zones) return;
    this.map.zones.forEach(z => {
      z.owner = -1; z.wprog = [0, 0, 0]; z.wc = [0, 0, 0]; z.pulse = 0;
      const grp = new THREE.Group(); grp.position.set(z.x, 0, z.z);
      const ringMat = new THREE.MeshBasicMaterial({ color: 0xaebac6, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false });
      const ring = new THREE.Mesh(new THREE.RingGeometry(z.r - 0.45, z.r, 44), ringMat);
      ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06; grp.add(ring);
      const inner = new THREE.Mesh(new THREE.RingGeometry(z.r * 0.36 - 0.12, z.r * 0.36, 30), ringMat.clone());
      inner.rotation.x = -Math.PI / 2; inner.position.y = 0.06; grp.add(inner);
      const colMat = new THREE.MeshBasicMaterial({ color: 0xaebac6, transparent: true, opacity: 0.075, side: THREE.DoubleSide, depthWrite: false });
      const col = new THREE.Mesh(new THREE.CylinderGeometry(z.r, z.r, 4.2, 32, 1, true), colMat);
      col.position.y = 2.1; grp.add(col);
      const label = makeLetterSprite(z.name, '#ffffff');
      label.position.y = 3.2; grp.add(label);
      this.wzGroup.add(grp);
      z.mesh = { grp, ring, inner, col, label, ringMat, innerMat: inner.material, colMat, wcol: -99 };
      this.paintWarZone(z);
    });
  },
  paintWarZone(z) {
    const col = z.owner === 0 ? 0x3ad7ff : z.owner === 1 ? 0xff4b55 : z.owner === 2 ? 0xffd24a : 0xaebac6;
    const m = z.mesh; if (!m || m.wcol === z.owner) return;
    m.wcol = z.owner;
    m.ringMat.color.setHex(col); m.innerMat.color.setHex(col); m.colMat.color.setHex(col);
  },
  captureWarZone(z, team) {
    z.owner = team; z.wprog = [0, 0, 0]; z.pulse = 1;
    this.paintWarZone(z);
    const sc = this.ms.warScores || (this.ms.warScores = [0, 0, 0]);
    sc[team] = (sc[team] || 0) + 2;   // 占领奖励 +2 分
    const nm = team === 0 ? '蓝隼特遣队' : team === 1 ? '赤焰军团' : '沙暴佣兵';
    if (team === 0) {
      const p = this.player;
      G.UI.toast('🏁 我方占领据点 ' + z.name + '（+2 分，持续产分中）'); sfx('uitwo');
      if (p && p.alive && dist2(p.pos.x, p.pos.z, z.x, z.z) <= z.r + 1) {
        this.pMatch.score += 60; p.score += 60; G.UI.toast('🏁 抢点成功 +60 分');
      }
    } else G.UI.toast('🏴 ' + nm + ' 占领据点 ' + z.name + '（+2 分）');
  },
  pickWarZoneFor(actor) {
    const zs = (this.map && this.map.zones) || [];
    let best = null, bs = 1e9, team = actor.team;
    for (let i = 0; i < zs.length; i++) {
      const z = zs[i];
      let sc = dist2(actor.pos.x, actor.pos.z, z.x, z.z) * 0.014;
      sc += ((actor.id * 17 + i * 5 + Math.floor((actor.warZoneT || this.time) / 2)) % 5) * 14;   // 每个 bot 固定偏好，分散到不同点
      if (z.owner === team) sc += 230; else if (z.owner < 0) sc -= 80; else sc -= 125;
      let foes = 0, mates = 0;
      if (z.wc) { for (let k = 0; k < 3; k++) { if (k === team) mates += z.wc[k]; else foes += z.wc[k]; } }
      if (foes > 0) sc -= 150;             // 点里有敌人：回防 / 抢点
      if (z.owner === team && foes === 0 && mates >= 2) sc += 160;   // 已稳守：换别的点
      else if (mates > 0) sc += mates * 26;
      if (z.pulse > 0.3) sc -= 90;         // 刚被占领：立刻争夺
      if (sc < bs) { bs = sc; best = z; }
    }
    return best;
  },
  updateWarZones(dt) {
    const ms = this.ms, zs = (this.map && this.map.zones) || [];
    if (!zs.length) return;
    const sc = ms.warScores || (ms.warScores = [0, 0, 0]);
    for (const z of zs) {
      const wc = z.wc || (z.wc = [0, 0, 0]); const wp = z.wprog || (z.wprog = [0, 0, 0]);
      wc[0] = wc[1] = wc[2] = 0;
      for (const a of this.actors) if (a.alive && dist2(a.pos.x, a.pos.z, z.x, z.z) <= z.r) wc[a.team]++;
      let present = -1, nPr = 0;
      for (let k = 0; k < 3; k++) if (wc[k] > 0) { present = k; nPr++; }
      if (nPr === 1) {
        const t = present;
        if (z.owner !== t) {
          wp[t] = Math.min(1, (wp[t] || 0) + dt * (0.10 + 0.03 * Math.min(3, wc[t] - 1)));
          for (let k = 0; k < 3; k++) if (k !== t) wp[k] = Math.max(0, (wp[k] || 0) - dt * 0.05);
          if (wp[t] >= 1) this.captureWarZone(z, t);
        }
      } else if (nPr === 0) {
        for (let k = 0; k < 3; k++) if (k !== z.owner) wp[k] = Math.max(0, (wp[k] || 0) - dt * 0.025);
      }
      z.pulse = Math.max(0, (z.pulse || 0) - dt * 1.5);
      const m = z.mesh;
      if (m) {
        const k = 1 + (z.pulse || 0) * 0.5 + (nPr === 1 && z.owner !== present ? Math.sin(this.time * 6) * 0.02 : 0);
        m.ring.scale.set(k, k, 1);
        m.colMat.opacity = 0.06 + (nPr ? 0.035 : 0) + Math.sin(this.time * 2.5 + z.x) * 0.01;
        m.label.position.y = 3.2 + Math.sin(this.time * 2 + z.z) * 0.12;
      }
      this.paintWarZone(z);
    }
    // 据点产分：每 3 秒每个已占据点 +1 分（三方独立计分）
    ms.warZoneTick = (ms.warZoneTick || 0) + dt;
    if (ms.warZoneTick >= 3) {
      ms.warZoneTick -= 3;
      for (const z of zs) if (z.owner >= 0) sc[z.owner] = (sc[z.owner] || 0) + 1;
      ms.scoreA = sc[0]; ms.scoreB = Math.max(sc[1], sc[2]);
    }
    // 第 128 批：领先者通缉（领先 ≥10 分且保持 ≥7 分期间，全场通缉）
    let lead = 0; for (let k = 1; k < 3; k++) if ((sc[k] || 0) > (sc[lead] || 0)) lead = k;
    let second = 0; { let best = -1; for (let k = 0; k < 3; k++) if (k !== lead && (sc[k] || 0) > best) { best = sc[k] || 0; second = k; } }
    const gap = (sc[lead] || 0) - (sc[second] || 0);
    let w = ms.warWanted == null ? -1 : ms.warWanted;
    if (w >= 0) { if (w !== lead || gap < 7) w = -1; }
    if (w < 0 && gap >= 10 && (sc[lead] || 0) > 0) w = lead;
    if (w !== ms.warWanted) {
      ms.warWanted = w;
      if (w === 0) { G.UI.toast('🚨 我方领先 ' + gap + ' 分，已被全场通缉：全员位置暴露，被击杀额外送对手 +2 分！'); sfx('uitwo'); }
      else if (w > 0) { G.UI.toast('🎯 通缉令：' + (w === 1 ? '赤焰军团' : '沙暴佣兵') + ' 领先 ' + gap + ' 分，全员位置暴露，击杀其成员额外 +2 分！'); sfx('uitwo'); }
      else if (ms.warWanted === -1 && this.player && this.player.alive) { /* 通缉解除，静默 */ }
    }
  },
  /* ---------------- 热点争夺 ---------------- */
  buildKothZone() {
    const sp = this.map.hpSpots[this.ms.kothIdx];
    const grp = new THREE.Group(); grp.position.set(sp.x, 0, sp.z);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xffc46b, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false });
    const ring = new THREE.Mesh(new THREE.RingGeometry(sp.r - 0.5, sp.r, 44), ringMat);
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06; grp.add(ring);
    const inner = new THREE.Mesh(new THREE.RingGeometry(sp.r * 0.34 - 0.14, sp.r * 0.34, 30), ringMat.clone());
    inner.rotation.x = -Math.PI / 2; inner.position.y = 0.06; grp.add(inner);
    const colMat = new THREE.MeshBasicMaterial({ color: 0xffc46b, transparent: true, opacity: 0.085, side: THREE.DoubleSide, depthWrite: false });
    const col = new THREE.Mesh(new THREE.CylinderGeometry(sp.r, sp.r, 4.4, 36, 1, true), colMat);
    col.position.y = 2.2; grp.add(col);
    const label = makeLetterSprite('H', '#ffd28a');
    label.position.y = 3.3; grp.add(label);
    this.wzGroup.add(grp);
    this.kothZone = { grp, ring, inner, col, label, ringMat, innerMat: inner.material, colMat, pulse: 0 };
    this.paintKothZone();
  },
  paintKothZone() {
    if (!this.kothZone) return;
    const ms = this.ms, col = ms.kothOwner === 1 ? 0x3ad7ff : ms.kothOwner === 2 ? 0xff4b55 : 0xffc46b;
    const m = this.kothZone;
    m.ringMat.color.setHex(col); m.innerMat.color.setHex(col); m.colMat.color.setHex(col);
  },
  kothCapture(team, sp) {
    const ms = this.ms; ms.kothOwner = team; ms.kothProg[team - 1] = 1; ms.kothProg[2 - team] = 0;
    if (this.kothZone) this.kothZone.pulse = 1;
    this.paintKothZone();
    const p = this.player;
    if (team === 1) {
      G.UI.toast('我方占领热点 ' + sp.name); sfx('uitwo');
      if (p.alive && dist2(p.pos.x, p.pos.z, sp.x, sp.z) <= sp.r + 1) {
        this.pMatch.kothCaps = (this.pMatch.kothCaps || 0) + 1; this.pMatch.score += 100; p.score += 100;
        G.addDaily('domCaptures', 1); G.addDaily('score', 100);
        G.UI.medal('占领热点', 'cap');
      }
    } else { G.UI.toast('敌方占领热点 ' + sp.name); sfx('uitwo'); }
  },
  kothNext() {
    const ms = this.ms, spots = this.map.hpSpots;
    ms.kothIdx = (ms.kothIdx + 1) % spots.length;
    ms.kothOwner = 0; ms.kothProg = [0, 0]; ms.kothT = 30;
    const sp = spots[ms.kothIdx];
    if (this.kothZone) { this.kothZone.grp.position.set(sp.x, 0, sp.z); this.kothZone.pulse = 1; this.paintKothZone(); }
    G.UI.banner('热点转移：' + sp.name, '占领并守住新热点 · 每个热点持续 30 秒');
    sfx('uitwo');
    const p = this.player; if (p) { p.goalT = 0; p.autoGoal = null; }
    if (this.actors) for (const a of this.actors) if (a.isBot) { a._kothPath = null; a._kothPathT = 0; a.goalT = 0; }
  },

  /* ---------------- 确认击杀：军牌 ---------------- */
  dropTag(victim) {
    if (!this.kcTags) this.kcTags = [];
    let mesh = victim._tagMesh;
    const accent = victim.team === 1 ? 0xff5a62 : 0x3ad7ff;
    if (!mesh) {
      // 第 9 批：立体金属狗牌（军牌 + 珠链 + 军衔浮雕 + 地面阵营光环），不再使用红色方块
      mesh = G.buildDogTagMesh(accent);
      victim._tagMesh = mesh;
    }
    // 第 157 批：狗牌落点修正 —— 落在己方出生保护圈内的牌挪到缓冲区外，双方都能争抢；
    // 落在墙体/障碍/不可通行格内的牌吸附到最近可走格（避免掉进掩体或车体里永远捡不到）。
    let tx = victim.pos.x, tz = victim.pos.z;
    try {
      const nav = this.map && this.map.nav;
      // 第 159 批：吸附最近可走格时逐级扩大搜索半径，并复核结果确实为可通行格（避免落进海面/障碍仍判 closed）
      const snapOpen = (x, z, radii) => {
        if (!nav || !nav.toCell || !nav.open || !nav.nearestOpen) return { x, z, ok: false };
        const c0 = nav.toCell(x, z);
        if (c0 && nav.open(c0.i, c0.j)) return { x, z, ok: true };
        for (const rr of radii) {
          const n = nav.nearestOpen(x, z, rr);
          if (n && isFinite(n.x) && isFinite(n.z)) {
            const c = nav.toCell(n.x, n.z);
            if (c && nav.open(c.i, c.j)) return { x: n.x, z: n.z, ok: true };
          }
        }
        return { x, z, ok: false };
      };
      if (nav && nav.toCell && nav.open && nav.nearestOpen) {
        const c = nav.toCell(tx, tz);
        if (!c || !nav.open(c.i, c.j)) { const sn = snapOpen(tx, tz, [6, 12, 22]); if (sn.ok) { tx = sn.x; tz = sn.z; } }
      }
      // 落在己方出生保护圈内 → 沿出生线法线（朝地图中心一侧）推到胶囊外，双方都能来捡
      const home = this.teamSpawnHome(victim.team);
      if (home && this.inSpawnHome(home, tx, tz, 0.2)) {
        const q = this.xzSegNearest(tx, tz, home.x1, home.z1, home.x2, home.z2);
        const abx = home.x2 - home.x1, abz = home.z2 - home.z1, al = Math.hypot(abx, abz) || 1;
        let nx = -abz / al, nz = abx / al;
        if (nx * (-q.x) + nz * (-q.z) < 0) { nx = -nx; nz = -nz; }
        const lim = (this.map.size || 120) / 2 - 2;
        for (let k = 0; k < 8; k++) {
          const need = home.r + 2.4 + k * 1.6;
          let gx = clamp(q.x + nx * need, -lim, lim), gz = clamp(q.z + nz * need, -lim, lim);
          if (nav && nav.nearestOpen) {
            const sn = snapOpen(gx, gz, [6, 12, 22]);
            if (!sn.ok) continue;
            gx = sn.x; gz = sn.z;
          }
          tx = gx; tz = gz;
          if (!this.inSpawnHome(home, tx, tz, 0.3)) break;
        }
        // 最终保险：落点必须是可通行格
        if (nav && nav.nearestOpen) { const sn = snapOpen(tx, tz, [8, 16, 30]); if (sn.ok) { tx = sn.x; tz = sn.z; } }
      }
    } catch (e) { }
    const gy = (G.groundY ? G.groundY(this.map, tx, tz, 0.5) : 0) || 0;
    mesh.position.set(tx, gy + 0.95, tz); mesh.rotation.set(0, 0, 0);
    this.wzGroup.add(mesh);
    this.kcTags.push({ x: tx, z: tz, team: victim.team, t: 15, mesh, _baseY: gy + 0.95 });
    while (this.kcTags.length > 14) { const old = this.kcTags.shift(); if (old.mesh && old.mesh.parent) old.mesh.parent.remove(old.mesh); }
  },
  /* 第 157 批：确认击杀 —— 人机/自动战斗选牌（敌牌优先，按剩余时效估算能否跑到；队友牌仅顺路回收） */
  kcPickTag(actor) {
    const tags = this.kcTags || [];
    let bt = null, bs = 1e9;
    for (const tg of tags) {
      const d = dist2(actor.pos.x, actor.pos.z, tg.x, tg.z);
      const foeTag = tg.team !== actor.team;
      const tt = (typeof tg.t === 'number') ? tg.t : 15;
      const reach = Math.max(0, tt) * 4.8 + 2;
      if (foeTag) { if (d > 78 || d > reach) continue; }
      else if (d > 16) continue;
      if (this.inEnemyHome(actor.team, tg.x, tg.z, 0.8)) continue;
      const sc = foeTag ? d - 60 : d + 30;
      if (sc < bs) { bs = sc; bt = tg; }
    }
    return bt;
  },
  collectTag(tag, actor) {
    const idx = this.kcTags.indexOf(tag); if (idx < 0) return;
    this.kcTags.splice(idx, 1);
    if (tag.mesh && tag.mesh.parent) tag.mesh.parent.remove(tag.mesh);
    const ms = this.ms;
    if (actor.team !== tag.team) {
      // 拾取敌方军牌 → 确认得分
      if (actor.team === 0) ms.scoreA = Math.min(ms.target, ms.scoreA + 1); else ms.scoreB = Math.min(ms.target, ms.scoreB + 1);
      actor.score += 75; actor.confirms = (actor.confirms || 0) + 1;
      if (actor.isPlayer) {
        this.pMatch.confirms = (this.pMatch.confirms || 0) + 1; this.pMatch.score += 75;
        G.UI.medal('确认击杀 +1', 'tag'); sfx('hit', { head: true }); if (G.UI.scorePop) G.UI.scorePop([{ label: '确认击杀', val: 75 }]);
      }
      if (actor.isPlayer || (this.player && dist2(this.player.pos.x, this.player.pos.z, tag.x, tag.z) < 22)) sfx('ui');
    } else {
      // 回收队友军牌：阻止敌方得分
      actor.score += 20;
      if (actor.isPlayer) { this.pMatch.score += 20; G.UI.toast('已回收队友军牌 · 阻止敌方得分'); sfx('ui'); }
    }
    if (!actor.isPlayer && actor.team === 1 && this.player && this.kcTags.length) { /* 敌方回收不打扰玩家 */ }
  },
  /* 玩家击杀勋章：连杀 / 爆头 / 近战 / 远狙 */
  checkPlayerMedal(opts) {
    if (this.mode === 'surv') return;   // 第 8 批：生存模式不弹击杀勋章，界面更真实
    const p = this.player;
    if (this.time - (this._mk ? this._mk.t : -99) < 3.4) this._mk.n++; else this._mk = { n: 1, t: 0 };
    this._mk.t = this.time;
    const n = this._mk.n;
    const names = { 2: '双杀', 3: '三连杀', 4: '四连杀', 5: '五连绝世', 6: '六连绝世' };
    if (names[n]) { G.UI.medal(names[n], 'multi'); sfx('rank'); }
    const w = WMAP[opts.weapon || p.weapon];
    if (w && w.cls === '近战') G.UI.medal('近战击杀', 'melee');
    else if (opts.head) G.UI.medal('爆头', 'head');
    if (opts.dist && opts.dist >= 55 && w && w.cls === '狙击枪') G.UI.medal('远程狙杀 ' + Math.round(opts.dist) + 'm', 'long');
    if (p.streak > 0 && p.streak % 5 === 0) G.UI.medal(p.streak + ' 连杀', 'streak');
  },

  /* ---------------- 爆破模式 ---------------- */
  buildSiteMarkers() {
    this.map.sites.forEach((s, i) => {
      const grp = new THREE.Group(); grp.position.set(s.x, 0, s.z);
      const rm = new THREE.MeshBasicMaterial({ color: i === this.ms.plantSite ? 0xffb14a : 0x8fa0ad, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false });
      const ring = new THREE.Mesh(new THREE.RingGeometry(s.r - 0.3, s.r, 36), rm); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06; grp.add(ring);
      const lb = makeLetterSprite(s.name, i === this.ms.plantSite ? '#ffc46b' : '#cfd9e2'); lb.position.y = 2.4; grp.add(lb);
      this.wzGroup.add(grp);
    });
  },
  // 第 8 批爆破：4 回合换边（上半场 4 回合 + 下半场 4 回合 + 4:4 决胜加赛），9 回合 5 胜
  sdAtkTeam(round) { return (Math.floor((round - 1) / 4) % 2 === 0) ? 0 : 1; },
  sdMaxRounds() { return 9; },
  sdWinTarget() { return 5; },
  setupSD() {
    this.ms.plantSite = rndInt(0, 1);
    this.ms.round = 1; this.ms.winsA = 0; this.ms.winsB = 0; this.ms.roundPhase = 'live'; this.ms.bomb = null;
    this.ms.atkTeam = this.sdAtkTeam(1); this.ms.defTeam = 1 - this.ms.atkTeam;
    this.startRound(true);
  },
  startRound(first) {
    const ms = this.ms, map = this.map;
    const prevAtk = ms.atkTeam == null ? 0 : ms.atkTeam;
    ms.atkTeam = this.sdAtkTeam(ms.round); ms.defTeam = 1 - ms.atkTeam;
    const swapped = !first && prevAtk !== ms.atkTeam;
    const pAtk = ms.atkTeam === 0;
    ms.roundPhase = 'live'; ms.roundTime = 95; ms.defuseProg = 0; ms.defuser = null;
    ms.defuserId = 0; ms.plantCallT = -99; ms.defCallT = -99;
    this.specId = 0; G.UI.setSpectate(null);
    if (ms.bomb && ms.bomb.mesh) { this.fxGroup.remove(ms.bomb.mesh); }
    ms.bomb = null; this.bombMesh = null;
    if (!first) ms.plantSite = rndInt(0, 1);
    this.subState = 'countdown'; this.countdown = 2.6; this.playerLocked = true; this.frozenAI = true;
    // 按「进攻/防守」阵营分池出生：进攻方在 A 出生区，防守方在 B 出生区（换边后出生点/任务目标随之交换）
    let ai = 0, bi = 0;
    const A = map.spawns.a, B = map.spawns.b;
    for (const a of this.actors) {
      a.plantT = 0; a.reloading = false; a.reloadT = 0; a.hits = []; a.target = null; a.path = null; a.blindT = 0;
      const isAtk = a.team === ms.atkTeam;
      const pool = isAtk ? A : B;
      const sp = pool[(isAtk ? ai++ : bi++) % pool.length];
      if (a.isPlayer) {
        this.applyPendingGroup();   // 第 46 批：回合阵亡后新回合重生也应用 ~ 选择的配装
        a.respawnFull(sp.x, sp.z, dirToYaw(-sp.x, -sp.z));
        if (this.viewRoot) this.viewRoot.visible = true;
      } else {
        a.setWeapon(a.weapon);
        a.respawnAt(sp.x + rnd(-1, 1), sp.z + rnd(-1, 1), dirToYaw(-sp.x, -sp.z));
        a.spawnProtect = (G.SPAWN_PROTECT || 3.0) + ((a.mods && a.mods.spawnShield) || 0);   // 第 15/44/104 批：爆破回合出生 3 秒保护 + 快速部署强化
      }
    }
    // 爆破：指派一名进攻方人机为“下包手”（玩家是防守方时为敌方下包手，玩家阵亡后也能由 AI 完成安放）
    ms.planterId = 0; ms.defuserId = 0; ms.plantCallT = -99; ms.defCallT = -99;
    { const atk = this.actors.filter(a => a.team === ms.atkTeam && !a.isPlayer); if (atk.length) ms.planterId = choice(atk).id; }
    const halfTxt = ms.round <= 4 ? '上半场' : (ms.round <= 8 ? '下半场' : '决胜加赛');
    const final9 = ms.round > 8;
    if (final9 && swapped) {
      this.countdownText = '第 ' + ms.round + ' 回合 · 决胜加赛 · 换边 · ' + (pAtk ? '我方进攻' : '我方防守');
      G.UI.roundBanner('第 ' + ms.round + ' 回合 · 决胜加赛！', '4 : 4 换边加赛 · ' + (pAtk ? '我方进攻 · 在 A / B 点安放炸弹' : '我方防守 · 阻止安放并拆除炸弹'));
      G.UI.toast(pAtk ? '⚔️ 4:4 决胜加赛·换边！我方进攻（安放炸弹）' : '⚔️ 4:4 决胜加赛·换边！我方防守（拆除炸弹）');
    } else if (swapped) {
      this.countdownText = '第 ' + ms.round + ' 回合 · 换边 · ' + (pAtk ? '我方进攻' : '我方防守');
      G.UI.roundBanner('第 ' + ms.round + ' 回合 · 换边！', (pAtk ? '我方转为进攻方 · 在 A / B 点安放炸弹' : '我方转为防守方 · 阻止安放并拆除炸弹'));
      G.UI.toast(pAtk ? '🔄 换边！下半场我方改为进攻方（安放炸弹）' : '🔄 换边！下半场我方改为防守方（拆除炸弹）');
    } else if (final9) {
      this.countdownText = '第 ' + ms.round + ' 回合 · 决胜加赛 · ' + (pAtk ? '我方进攻' : '我方防守');
      G.UI.roundBanner('第 ' + ms.round + ' 回合 · 决胜加赛', '4 : 4 加赛 · ' + (pAtk ? '我方进攻 · 在 A / B 点安放炸弹' : '我方防守 · 阻止安放并拆除炸弹'));
    } else {
      this.countdownText = '第 ' + ms.round + ' 回合 · ' + halfTxt + ' · ' + (pAtk ? '进攻方' : '防守方');
      G.UI.roundBanner('第 ' + ms.round + ' 回合 · ' + halfTxt, pAtk ? '我方进攻 · 在 A / B 点安放炸弹' : '我方防守 · 阻止安放并拆除炸弹');
    }
    this.camSnap = true;
  },
  plantBomb(actor, site) {
    const ms = this.ms;
    ms.roundPhase = 'planted';
    const mesh = new THREE.Group();
    const body = new THREE.Mesh(UNIT_BOX, mat(0x2a2f33)); body.scale.set(0.34, 0.22, 0.24); body.position.y = 0.11; mesh.add(body);
    const lightMat = new THREE.MeshBasicMaterial({ color: 0xff3344 });
    const light = new THREE.Mesh(UNIT_SPH, lightMat); light.scale.setScalar(0.14); light.position.y = 0.28; mesh.add(light);
    mesh.position.set(actor.pos.x, 0, actor.pos.z);
    this.fxGroup.add(mesh); this.bombMesh = mesh;
    ms.bomb = { x: actor.pos.x, z: actor.pos.z, t: 32, mesh, lightMat, site: site.name };
    actor.plantT = 0;
    G.UI.toast((this.ms.atkTeam !== 0 ? '💣 敌方已安放炸弹（' : '💣 炸弹已安放（') + site.name + ' 点）· 32 秒' + (this.ms.atkTeam !== 0 ? ' · 快去拆除！' : ''));
    sfx('uitwo');
    if (actor.isPlayer) {
      this.pMatch.plants++; this.pMatch.score += 120; actor.score += 120;
      G.S.stats.bombPlants = (G.S.stats.bombPlants || 0) + 1;
      if (G.voiceSay) G.voiceSay(6, 'plant');
    }
  },
  defuseBomb(actor) {
    const ms = this.ms; if (ms.roundPhase !== 'planted') return;
    if (ms.bomb && ms.bomb.mesh) this.fxGroup.remove(ms.bomb.mesh);
    this.bombMesh = null;
    G.UI.toast((actor.isPlayer ? '你' : actor.name) + ' 成功拆除炸弹！');
    if (actor.isPlayer) { this.pMatch.defuses++; this.pMatch.score += 120; actor.score += 120; G.S.stats.bombDefuses = (G.S.stats.bombDefuses || 0) + 1; if (G.voiceSay) G.voiceSay(6, 'defuse'); }
    this.endRound(ms.defTeam, '炸弹已拆除');
  },
  explodeBomb() {
    const ms = this.ms, b = ms.bomb; if (!b) return;
    if (b.mesh) this.fxGroup.remove(b.mesh);
    this.bombMesh = null;
    FX.flash(b.x, 1.2, b.z, 9, 0.45); FX.burst(b.x, 0.6, b.z, 36, 0xffb050, 9, 0.16, 0.7, { up: 1.2 });
    FX.smoke(b.x, 1.5, b.z, 5, 4);
    sfx('boom'); this.shake = Math.max(this.shake, 1.2);
    this.endRound(ms.atkTeam, '炸弹引爆');
  },
  sdCheckRoundEnd() {
    const ms = this.ms; if (ms.roundPhase === 'ended') return;
    const atkAlive = this.actors.filter(a => a.team === ms.atkTeam && a.alive).length;
    const defAlive = this.actors.filter(a => a.team === ms.defTeam && a.alive).length;
    if (ms.roundPhase === 'live') {
      if (defAlive === 0) this.endRound(ms.atkTeam, '防守方全灭');
      else if (atkAlive === 0) this.endRound(ms.defTeam, '进攻方全灭');
    } else if (ms.roundPhase === 'planted') {
      // 已安放后进攻方即使全灭，只要炸弹没被拆掉仍可获胜
      if (defAlive === 0) this.endRound(ms.atkTeam, '防守方全灭');
    }
  },
  endRound(winnerTeam, reason) {
    const ms = this.ms; if (ms.roundPhase === 'ended' || this.subState === 'ended') return;
    ms.roundPhase = 'ended'; ms.roundEndT = 3.4; ms.roundWinner = winnerTeam; ms.roundReason = reason;
    if (winnerTeam === 0) ms.winsA++; else ms.winsB++;
    this.frozenAI = true; this.playerLocked = true;
    if (this.player.alive) { this.player.fireHeld = false; this.player.adsHeld = false; }
    const _side = winnerTeam === ms.atkTeam ? '进攻方胜' : '防守方胜';
    G.UI.roundBanner(winnerTeam === 0 ? '回合胜利' : '回合失败', reason + '（' + _side + '） · ' + ms.winsA + ' : ' + ms.winsB + ' · 先到 ' + this.sdWinTarget() + ' 胜');
    sfx(winnerTeam === 0 ? 'rank' : 'uitwo');
  },

  /* ---------------- 第 154 批：PVE 合作守卫战 ---------------- */
  buildGuardBaseView() {
    const gd = this.ms && this.ms.guard; if (!gd || !this.fxGroup) return;
    const grp = new THREE.Group(); grp.position.set(gd.baseX, 0, gd.baseZ);
    const coreMat = new THREE.MeshBasicMaterial({ color: 0x35d8ff });
    const core = new THREE.Mesh(UNIT_BOX, coreMat); core.scale.set(1.15, 1.15, 1.15); core.position.y = 1.0; grp.add(core);
    const ring = new THREE.Mesh(new THREE.RingGeometry(5.2, 5.85, 44), new THREE.MeshBasicMaterial({ color: 0x35d8ff, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.07; grp.add(ring);
    const beam = new THREE.Mesh(UNIT_CYL, new THREE.MeshBasicMaterial({ color: 0x7fe8ff, transparent: true, opacity: 0.16, depthWrite: false }));
    beam.scale.set(0.32, 14, 0.32); beam.position.y = 7; grp.add(beam);
    this.fxGroup.add(grp); this.guardBaseView = { grp, core, ring, beam };
  },
  spawnGuardVehicle(typeId, x, z, yaw, team, boss) {
    const def = VMAP[typeId] || VMAP.jeep; if (!def || !this.map) return null;
    const lim = (this.map.size || 120) / 2 - 6;
    x = clamp(x, -lim, lim); z = clamp(z, -lim, lim);
    if (this.map.nav && this.map.nav.nearestOpen) { const op = this.map.nav.nearestOpen(x, z, 4); if (op) { x = op.x; z = op.z; } }
    if (!this.vehicles) this.vehicles = [];
    const built = this.buildVehicleMesh(def, team), grp = built.group;
    const spawnY = (def.fly && !def.vtol) ? def.alt : 0;
    grp.position.set(x, spawnY, z); grp.rotation.y = yaw || 0; this.scene.add(grp);
    const ring = new THREE.Mesh(new THREE.RingGeometry(def.radius + 0.65, def.radius + 1.05, 26), new THREE.MeshBasicMaterial({ color: G.teamHex(team), transparent: true, opacity: boss ? 0.75 : 0.42, side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(x, 0.08, z); ring.userData.col = G.teamHex(team); this.scene.add(ring);
    const hp = boss ? (def.id === 'tank' ? def.hp * 0.55 : def.hp * 1.25) : def.hp;
    const v = {
      id: (this.vehicles.reduce((m, vv) => Math.max(m, vv.id || 0), -1) + 1), def, type: def.id, team, ownerTeam: team,
      spawnX: x, spawnZ: z, spawnYaw: yaw || 0, spawnY: 0, padY: 0, pos: new THREE.Vector3(x, spawnY, z),
      air: !!(def.fly && !def.vtol), liftT: 0, landY: null, spoolT: 0, rkAmmo: (G.ROCKET_POD ? G.ROCKET_POD.mag : 12), rkCd: 0, rkReload: 0,
      yaw: yaw || 0, aimYaw: yaw || 0, aimPitch: 0, faceYaw: null, hp, maxHp: hp, alive: true, driver: null,
      group: grp, parts: built, ring, vel: { x: 0, z: 0 }, speedNow: 0, fireCd: 0.4, mainCd: 1.0, mgCd: 0, hellfireCd: 0,
      burstLeft: 0, burstT: 0, selWeapon: 1, zoomOn: false, zoomK: 0, lockTarget: null, lockType: null, lockT: 0, lockProg: 0, locked: false, lockName: '',
      respawnT: 0, hitFlash: 0, engineT: 0, stuckT: 0, aiT: 0.15, pMoveX: 0, pMoveZ: 0, pManual: false, pThrottle: 0, pSteer: 0, ctrlX: 0, ctrlZ: 0,
      dmgFxT: 0, lastAttacker: null, lastHitT: -99, _guardBoss: !!boss,
      hitC() { return { x: v.pos.x, y: v.pos.y + (def.fly ? 1.1 : 1.25), z: v.pos.z }; },
      dist2D(xx, zz) { return Math.hypot(v.pos.x - xx, v.pos.z - zz); }
    };
    this.vehicles.push(v); return v;
  },
  startGuardWave(n) {
    const gd = this.ms.guard; gd.wave = n; gd.phase = 'live';
    const bossWave = (n === 5 || n === 10 || n === 15);
    const count = bossWave ? (n === 15 ? 4 : 3) : Math.min(10, 3 + Math.ceil(n * 0.72));
    gd.pending = count; gd.spawnT = 0.25; gd.waveBots = []; gd.bosses = [];
    if (n === 5) this.spawnGuardBoss('tank');
    else if (n === 10) this.spawnGuardBoss('heli');
    else if (n === 15) { this.spawnGuardBoss('tank'); this.spawnGuardBoss('heli'); }
    const tip = n === 5 ? ' · ⚠ 坦克 Boss 来袭！' : n === 10 ? ' · ⚠ 武装直升机 Boss 来袭！' : n === 15 ? ' · ⚠ 最终波：坦克 + 直升机双 Boss！' : (n >= 11 ? ' · 敌军精锐' : '');
    G.UI.banner('第 ' + n + ' / ' + gd.total + ' 波 来袭', '敌军 ' + count + ' 人 · 守住基地' + tip);
    sfx('uitwo');
  },
  spawnGuardBot() {
    const gd = this.ms.guard, map = this.map, wv = Math.max(1, gd.wave || 1);
    const ref = { x: gd.baseX, z: gd.baseZ };
    const pool = (map.spawns.a || []).concat(map.spawns.b || []);
    const far = pool.map(sp => ({ sp, d: dist2(sp.x, sp.z, ref.x, ref.z) + rnd(0, 10) })).sort((a, b) => b.d - a.d);
    const sp = (far.length ? far[rndInt(0, Math.min(3, far.length - 1))].sp : { x: rnd(-20, 20), z: rnd(-20, 20) });
    const prof = this.makeProfile();
    let wpool = wv <= 2 ? ['m4a1', 'mp5', 'uzi', 'ak47'] : wv <= 4 ? ['m4a1', 'mp5', 'ak47', 'm870', 'uzi', 'scarl'] : wv <= 7 ? ['m4a1', 'ak47', 'scarl', 'mp5', 'm870', 'm249', 'm24'] : ['ak47', 'scarl', 'm249', 'm24', 'awm', 'm870', 'm4a1', 'w59_ar07', 'w59_sr12', 'w59_lmg05'];
    if (wv >= 6 && Math.random() < 0.14) wpool = ['w59_rl03', 'w59_rl18', 'rpg7'].filter(id => WMAP[id]);
    prof.weapon = wpool[rndInt(0, wpool.length - 1)];
    const skill = Object.assign({}, this.mixDiff ? choice(DIFFS) : DIFFS[clamp(this.diffIdx, 0, 3)]);
    const b = new Actor(this, { name: prof.name, team: 1, gender: prof.gender, outfit: prof.outfit, level: prof.level, rankIdx: prof.rankIdx, weapon: prof.weapon, skill, skin: null, feelPref: prof.feelPref });
    b.nadeSkill = false; b.tacSkill = false; b.botStreaks.length = 0;
    b.mods = G.baseMods(); b.metaLv = null;
    const hpMul = 1 + Math.min(2.2, (wv - 1) * 0.12);
    b.maxHp = Math.round(100 * hpMul); b.hp = b.maxHp; b.dmgScale = 1 + Math.min(1.0, (wv - 1) * 0.055); b.rateScale = 1 / (1 + Math.min(0.45, (wv - 1) * 0.03));
    b.waveMob = true; b.isGuardEnemy = true;
    if (b.markOwnWeapon) b.markOwnWeapon();
    this.actors.push(b); gd.waveBots.push(b);
    b.respawnAt(sp.x + rnd(-1.5, 1.5), sp.z + rnd(-1.5, 1.5), dirToYaw(ref.x - sp.x, ref.z - sp.z));
    if (b.plate) b.plate.visible = false;
    b.respawnT = -1; b.spawnProtect = 0.6;
  },
  spawnGuardBoss(kind) {
    const gd = this.ms.guard, map = this.map, ref = { x: gd.baseX, z: gd.baseZ };
    const pool = (map.spawns.a || []).concat(map.spawns.b || []);
    let cand = pool.map(sp => ({ sp, d: Math.hypot(sp.x - ref.x, sp.z - ref.z) })).filter(o => o.d >= 22).sort((a, b) => Math.abs(a.d - 38) - Math.abs(b.d - 38));
    if (!cand.length) cand = pool.map(sp => ({ sp, d: Math.hypot(sp.x - ref.x, sp.z - ref.z) })).sort((a, b) => b.d - a.d);
    const sp = (cand[0] || { sp: { x: clamp(ref.x + 30, -40, 40), z: clamp(ref.z + 30, -40, 40) } }).sp;
    const x = sp.x, z = sp.z, yaw = dirToYaw(ref.x - x, ref.z - z);
    const v = this.spawnGuardVehicle(kind, x, z, yaw, 1, true);
    if (!v) return null;
    const prof = this.makeProfile();
    const b = new Actor(this, { name: prof.name, team: 1, gender: prof.gender, outfit: prof.outfit, level: prof.level, rankIdx: prof.rankIdx, weapon: 'm4a1', skill: DIFFS[clamp(this.diffIdx, 0, 3)], skin: null, feelPref: prof.feelPref });
    b.perks = []; b.mods = G.baseMods(); b.metaLv = null; b.nadeSkill = false; b.tacSkill = false; b.botStreaks.length = 0; b.waveMob = true; b.isGuardBoss = true;
    if (b.markOwnWeapon) b.markOwnWeapon();
    b.respawnAt(x, z, yaw);
    this.actors.push(b); gd.waveBots.push(b);
    if (b.plate) b.plate.visible = false;
    b.respawnT = -1; b.spawnProtect = 0;
    v._guardBoss = true; v._guardDriver = b;
    this.enterVehicle(b, v);
    b.spawnProtect = 0; v._guardBoss = true;
    gd.bosses.push(v);
    G.UI.toast((kind === 'tank' ? '🚜 坦克 Boss' : '🚁 武装直升机 Boss') + ' 正在逼近基地！');
    sfx(kind === 'tank' ? 'vehBoom' : 'heli');
    return v;
  },
  updateGuard(dt) {
    const gd = this.ms && this.ms.guard; if (!gd) return;
    const view = this.guardBaseView;
    if (view) {
      const hpK = clamp(gd.baseHp / gd.baseMax, 0, 1);
      view.core.material.color.setHex(hpK > 0.5 ? 0x35d8ff : hpK > 0.25 ? 0xffc04a : 0xff4455);
      view.ring.material.opacity = 0.35 + 0.25 * Math.abs(Math.sin(this.time * 2.6));
      view.core.position.y = 1.0 + Math.sin(this.time * 2.2) * 0.1;
    }
    if (gd.phase === 'inter') {
      gd.interT -= dt;
      if (gd.interT <= 0) this.startGuardWave(gd.wave + 1);
      return;
    }
    if (gd.pending > 0) {
      gd.spawnT -= dt;
      if (gd.spawnT <= 0) { gd.spawnT = 0.5; gd.pending--; this.spawnGuardBot(); }
    }
    // 敌人贴近基地核心 → 持续破坏基地
    let dmg = 0;
    for (const a of this.actors) {
      if (!a.alive || a.team !== 1) continue;
      const dd = Math.hypot(a.pos.x - gd.baseX, a.pos.z - gd.baseZ);
      const isVeh = !!a.vehicle;
      const rad = isVeh ? ((a.vehicle.def.radius || 2) + 4.5) : 6.2;
      if (dd <= rad) dmg += dt * (isVeh ? 16 : 4.5);
    }
    if (dmg > 0) gd.baseHp = Math.max(0, gd.baseHp - dmg);
    if (gd.baseHp <= 0) {
      G.UI.banner('基地被摧毁', '💥 合作守卫战失败 · 基地核心已被敌军摧毁');
      sfx('boom'); this.shake = Math.max(this.shake, 1.1);
      this.endMatch(false, { reason: '基地核心被摧毁' }); return;
    }
    const botsLeft = gd.waveBots.filter(b => b.alive).length + gd.pending;
    const bossesLeft = (gd.bosses || []).filter(v => v.alive).length;
    if (botsLeft === 0 && bossesLeft === 0) {
      this.pMatch.waves++;
      const w = gd.wave || 1;
      if (w >= gd.total) {
        G.UI.banner('全部 15 波肃清', '🎉 合作守卫战胜利 · 基地守住啦！');
        sfx('rank');
        this.endMatch(true, { reason: '合作守卫战通关' });
      } else {
        gd.phase = 'inter'; gd.interT = 5.0;
        gd.baseHp = Math.min(gd.baseMax, gd.baseHp + 100);
        for (const a of this.actors) { if (a.alive && a.team === 0) a.hp = Math.min(a.maxHp, a.hp + 45); }
        this.spawnWaveSupply();
        G.UI.banner('第 ' + w + ' / ' + gd.total + ' 波 已肃清', '🛠 基地修复 +100 · 补给装甲已投放 · 下一波即将来袭');
        sfx('rank');
      }
    }
  },
  /* ---------------- 生存模式 ---------------- */
  startWave(n) {
    const ms = this.ms; ms.wave = n; ms.phase = 'live';
    // 第 60 批：生存模式改为固定随机总波数（6~10 波，不再无尽）；控制每波人数上限 8，避免敌人过多导致卡顿
    const total = ms.survTotal || 8;
    const count = Math.min(2 + Math.ceil(n * 0.6) + Math.floor(n / 4), 8);
    ms.pending = count; ms.spawnT = 0.2; ms.waveBots = [];
    const tips = n >= total ? ' · ⚠ 最终波次' : (n >= 4 ? ' · 敌人随波次强化' : '');
    G.UI.banner('第 ' + n + ' / ' + total + ' 波 来袭', '敌军数量 ' + count + ' · 坚守阵地' + tips);
    sfx('uitwo');
  },
  spawnWaveBot() {
    const ms = this.ms, map = this.map, p = this.player;
    const wv = Math.max(1, ms.wave || 1);
    // 远离玩家的出生点（若玩家阵亡则围绕队友 / 地图外围生成）
    const ref = (p.alive ? p : (this.survAlly && this.survAlly.alive ? this.survAlly : p));
    const pool = map.spawns.a.concat(map.spawns.b);
    const far = pool.map(sp => ({ sp, d: dist2(sp.x, sp.z, ref.pos.x, ref.pos.z) + rnd(0, 8) })).sort((a, b) => b.d - a.d);
    const sp = far[rndInt(0, Math.min(3, far.length - 1))].sp;
    const prof = this.makeProfile();   // 第 59 批：生存敌人默认角色（outfit 0）/ 默认名片 / 默认枪皮肤
    // 波次武器池：前两波基础枪械；中段加入霰弹 / 射手 / 轻机枪；7 波后加狙击与火箭筒
    let wpool = wv <= 2 ? ['m4a1', 'mp5', 'uzi', 'ak47'] : wv <= 4 ? ['m4a1', 'mp5', 'ak47', 'm870', 'uzi', 'scarl'] : wv <= 7 ? ['m4a1', 'ak47', 'scarl', 'mp5', 'm870', 'm249', 'm24'] : ['ak47', 'scarl', 'm249', 'm24', 'awm', 'm870', 'm4a1', 'w59_ar07', 'w59_sr12', 'w59_lmg05'];
    if (wv >= 6 && Math.random() < 0.14) wpool = ['w59_rl03', 'w59_rl18', 'rpg7'].filter(id => WMAP[id]);
    prof.weapon = wpool[rndInt(0, wpool.length - 1)];
    const skill = Object.assign({}, this.mixDiff ? choice(DIFFS) : DIFFS[clamp(this.diffIdx, 0, 3)]);
    // 第 59 批：敌人默认枪皮肤（skin:null），不使用技能 / 养成强化 + 波次成长（越往后越耐打）
    const b = new Actor(this, { name: prof.name, team: 1, gender: prof.gender, outfit: prof.outfit, level: prof.level, rankIdx: prof.rankIdx, weapon: prof.weapon, skill, skin: null, feelPref: prof.feelPref });
    b.nadeSkill = false; b.tacSkill = false; b.botStreaks.length = 0;
    b.mods = G.baseMods(); b.metaLv = null;
    const hpMul = 1 + Math.min(2.8, (wv - 1) * 0.16);
    b.maxHp = Math.round(100 * hpMul); b.hp = b.maxHp;
    b.dmgScale = 1 + Math.min(1.25, (wv - 1) * 0.075);
    b.rateScale = 1 / (1 + Math.min(0.55, (wv - 1) * 0.035));   // fireCd 乘 rateScale，取倒数表示随波次射速更快
    b.waveMob = true;
    if (b.markOwnWeapon) b.markOwnWeapon();   // 第 43 批：记录人机自有武器
    this.actors.push(b); ms.waveBots.push(b);
    b.respawnAt(sp.x + rnd(-1.5, 1.5), sp.z + rnd(-1.5, 1.5), dirToYaw(ref.pos.x - sp.x, ref.pos.z - sp.z));
    if (b.plate) b.plate.visible = false;   // 生存模式不显示敌人名字
    b.respawnT = -1; b.spawnProtect = 0.6;
  },
  /* ---------------- 第 59 批：生存每波肃清后的武器与补给箱投放（倒计时消失，玩家与智能队友均可拾取） ---------------- */
  spawnWaveSupply() {
    const map = this.map, p = this.player;
    if (!this.supplyDrops) this.supplyDrops = [];
    if (!map || !p) return;
    const poolW = WEAPONS.filter(w => w && !w.melee && (w.cls === '步枪' || w.cls === '冲锋枪' || w.cls === '散弹枪' || w.cls === '狙击枪' || w.cls === '轻机枪' || w.cls === '射手步枪' || w.cls === '火箭筒'));
    const half = (map.size || 120) / 2 - 4;
    const baseX = (this.mode === 'guard' && this.ms && this.ms.guard) ? this.ms.guard.baseX : p.pos.x;
    const baseZ = (this.mode === 'guard' && this.ms && this.ms.guard) ? this.ms.guard.baseZ : p.pos.z;
    // 2 个武器箱 + 2 个补给箱，围绕玩家（守卫战围绕基地）4.5~9m 的合理投放
    for (let k = 0; k < 4; k++) {
      const type = k < 2 ? 'weapon' : 'supply';
      let px = baseX, pz = baseZ;
      for (let tr = 0; tr < 8; tr++) {
        const a = (k / 4) * TAU + rnd(-0.45, 0.45) + (tr * 0.37), rr = rnd(4.2, 8.8);
        let x = baseX + Math.cos(a) * rr, z = baseZ + Math.sin(a) * rr;
        x = Math.max(-half, Math.min(half, x)); z = Math.max(-half, Math.min(half, z));
        const res = G.collideStep ? G.collideStep(map, x, z, 0.5, x, z) : { x, z };
        if (Math.hypot(res.x - x, res.z - z) < 0.2) { px = x; pz = z; break; }
      }
      if (map.nav && map.nav.nearestOpen) { const q = map.nav.nearestOpen(px, pz, 2.5); px = q.x; pz = q.z; }
      const wid = type === 'weapon' ? (choice(poolW) || {}).id : null;
      this._spawnSupplyDrop(type, px, pz, wid);
    }
    while (this.supplyDrops.length > 12) this.removeSupplyDrop(this.supplyDrops[0]);
  },
  _spawnSupplyDrop(type, x, z, wid) {
    const grp = new THREE.Group();
    const isW = type === 'weapon';
    const col = isW ? 0xffc94a : 0x4fe3ff;
    const box = new THREE.Mesh(UNIT_BOX, mat(isW ? 0x4a4a26 : 0x244a5a));
    box.scale.set(0.95, 0.52, 0.78); box.position.y = 0.28; grp.add(box);
    const trim = new THREE.Mesh(UNIT_BOX, new THREE.MeshBasicMaterial({ color: col }));
    trim.scale.set(1.0, 0.07, 0.83); trim.position.y = 0.52; grp.add(trim);
    const glow = new THREE.Mesh(UNIT_SPH, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.92 }));
    glow.scale.setScalar(0.16); glow.position.y = 1.02; grp.add(glow);
    if (!isW) {
      const c1 = new THREE.Mesh(UNIT_BOX, new THREE.MeshBasicMaterial({ color: 0x8dffb0 })); c1.scale.set(0.34, 0.06, 0.11); c1.position.y = 0.78; grp.add(c1);
      const c2 = new THREE.Mesh(UNIT_BOX, new THREE.MeshBasicMaterial({ color: 0x8dffb0 })); c2.scale.set(0.11, 0.06, 0.34); c2.position.y = 0.78; grp.add(c2);
    } else if (wid && WMAP[wid]) {
      try {
        const w = WMAP[wid]; const gm = buildGun(wid, null, w.zoom > 2 ? 'sniper' : 'iron', []);
        gm.position.set(0, 0.92, 0); gm.rotation.set(0.16, 0.55, 0); gm.scale.multiplyScalar(0.84); grp.add(gm);
      } catch (e) { }
    }
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.78, 1.0, 26), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.045; grp.add(ring);
    grp.position.set(x, 0, z); this.fxGroup.add(grp);
    const d = { type, x, z, wid: wid || null, atts: wid && G.rollAtts ? G.rollAtts(wid, 1) : [], optic: wid && WMAP[wid] ? (WMAP[wid].zoom > 2 ? 'sniper' : (G.rollOptic ? G.rollOptic(wid) : 'iron')) : 'iron', grp, glow, ring, t: 0, life: 24, alive: true, baseGlowY: 1.02 };
    this.supplyDrops.push(d); return d;
  },
  removeSupplyDrop(d) {
    if (!d || !d.alive) return; d.alive = false;
    if (d.grp && d.grp.parent) d.grp.parent.remove(d.grp);
    const i = (this.supplyDrops || []).indexOf(d); if (i >= 0) this.supplyDrops.splice(i, 1);
  },
  takeSupplyDrop(a, d) {
    if (!a || !a.alive || !d) return false;
    const isP = a.isPlayer;
    if (d.type === 'weapon' && d.wid && WMAP[d.wid]) {
      if (this.mode === 'roulette') return false;   // 第 104 批：轮盘大乱斗不能从补给箱换枪
      const w = WMAP[d.wid], atts = (d.atts && d.atts.length) ? d.atts : (G.rollAtts ? G.rollAtts(d.wid, 1) : []);
      if (isP) {
        let idx = 0;
        if (this.gunScore && a.defForSlot) { const nv = this.gunScore(w); idx = nv > this.gunScore(a.defForSlot(0)) ? 0 : 1; }
        else idx = a.slot === 1 ? 1 : 0;
        a.takePickedWeapon(idx, d.wid, atts, d.optic);
        if (G.UI && G.UI.toast) G.UI.toast('🎁 武器箱：拾取 ' + w.name + ' → ' + (idx === 0 ? '主武器' : '副武器') + '（阵亡后恢复原武器）');
      } else {
        a.setWeapon(d.wid, atts, d.optic, null); a._pickedWeapon = true;
        if (G.UI && G.UI.toast) G.UI.toast('🤖 队友从武器箱拾取了 ' + w.name);
      }
      if (G.voiceSay && isP) G.voiceSay(6, 'cheer');
      FX.burst(d.x, 0.8, d.z, 12, 0xffc94a, 4.2, 0.08, 0.32, { up: 1.1 }); sfx('reload');
      return true;
    }
    if (d.type === 'supply') {
      a.hp = Math.min(a.maxHp, a.hp + 65);
      if (a.wdef && a.wdef.mag) { a.mag = a.wdef.mag; a.res = a.wdef.res; }
      if (a.medUses != null) a.medUses = Math.min(a.medMax || 3, a.medUses + 1);
      if (a.lethalCd != null) a.lethalCd = 0;
      if (isP) {
        if (G.UI && G.UI.toast) G.UI.toast('📦 补给箱：生命 +65 · 弹药补满 · 医疗针 +1');
      } else if (G.UI && G.UI.toast) G.UI.toast('🤖 队友拾取了补给箱（回血 + 补满弹药）');
      FX.burst(d.x, 0.8, d.z, 12, 0x4fe3ff, 4.2, 0.08, 0.32, { up: 1.1 }); sfx('respawn');
      return true;
    }
    return false;
  },
  updateSupplyDrops(dt) {
    const arr = this.supplyDrops; if (!arr || !arr.length) return;
    const active = this.subState === 'playing' || this.subState === 'respawning';
    for (let i = arr.length - 1; i >= 0; i--) {
      const d = arr[i]; d.t += dt;
      d.grp.rotation.y += dt * 0.55;
      if (d.glow) d.glow.position.y = d.baseGlowY + Math.sin(this.time * 3.2 + i) * 0.08;
      if (d.ring) { const k = 1 + 0.06 * Math.sin(this.time * 4 + i); d.ring.scale.set(k, k, 1); d.ring.material.opacity = 0.45 + 0.25 * Math.abs(Math.sin(this.time * 3 + i)); }
      if (d.t >= d.life) {
        FX.burst(d.x, 0.7, d.z, 10, d.type === 'weapon' ? 0xffc94a : 0x4fe3ff, 3.2, 0.07, 0.3, { up: 0.9 });
        if (G.UI && G.UI.toast && d.wid && WMAP[d.wid]) { /* 过期不刷屏 */ }
        this.removeSupplyDrop(d); continue;
      }
      if (!active) continue;
      for (const a of (this.mode === 'guard' ? this.actors.filter(x => x.team === 0) : [this.player, this.survAlly])) {
        if (!a || !a.alive) continue;
        if (dist2(a.pos.x, a.pos.z, d.x, d.z) <= 2.2) {
          if (this.takeSupplyDrop(a, d)) { this.removeSupplyDrop(d); break; }
        }
      }
    }
  },

  /* ---------------- 模式回合更新 ---------------- */
  updateMode(dt) {
    const ms = this.ms, mode = this.mode, map = this.map, p = this.player;
    if (mode !== 'sd' && mode !== 'surv' && mode !== 'guard') this.updateAirdrop(dt);
    if (mode === 'roulette') this.updateRoulette(dt);   // 第 104 批：轮盘大乱斗每 20 秒同步转盘
    if (mode === 'war' || mode === 'armor') this.updateWar(dt);
    if (mode === 'dom') {
      for (const z of map.zones) {
        let c0 = 0, c1 = 0;
        for (const a of this.actors) {
          if (!a.alive) continue;
          if (dist2(a.pos.x, a.pos.z, z.x, z.z) <= z.r) { if (a.team === 0) c0++; else c1++; }
        }
        z.c0 = c0; z.c1 = c1;
        if (c0 > 0 && c1 === 0) {
          if (z.prog[1] > 0 && z.owner !== 1) z.prog[1] = Math.max(0, z.prog[1] - dt * 0.40);
          else if (z.owner !== 1) {
            z.prog[0] = Math.min(1, z.prog[0] + dt * (0.24 + 0.04 * Math.min(2, c0 - 1)));
            if (z.prog[0] >= 1) this.captureZone(z, 1);
          }
        } else if (c1 > 0 && c0 === 0) {
          if (z.prog[0] > 0 && z.owner !== 2) z.prog[0] = Math.max(0, z.prog[0] - dt * 0.40);
          else if (z.owner !== 2) {
            // 第 8 批：敌方占点推进更快、更积极
            z.prog[1] = Math.min(1, z.prog[1] + dt * (0.36 + 0.06 * Math.min(2, c1 - 1)));
            if (z.prog[1] >= 1) this.captureZone(z, 2);
          }
        }
        z.pulse = Math.max(0, (z.pulse || 0) - dt * 1.5);
      }
      ms.tickT += dt;
      if (ms.tickT >= 1) {
        ms.tickT -= 1;
        let a = 0, b = 0;
        map.zones.forEach(z => { if (z.owner === 1) a++; else if (z.owner === 2) b++; });
        ms.scoreA = Math.min(ms.target, ms.scoreA + a); ms.scoreB = Math.min(ms.target, ms.scoreB + b);
      }
      ms.timeLeft -= dt;
    } else if (mode === 'koth') {
      const sp = map.hpSpots[ms.kothIdx];
      let c0 = 0, c1 = 0;
      for (const a of this.actors) {
        if (!a.alive) continue;
        if (dist2(a.pos.x, a.pos.z, sp.x, sp.z) <= sp.r) { if (a.team === 0) c0++; else c1++; }
      }
      if (c0 > 0 && c1 === 0) {
        if (ms.kothProg[1] > 0 && ms.kothOwner !== 1) ms.kothProg[1] = Math.max(0, ms.kothProg[1] - dt * 0.32);
        else if (ms.kothOwner !== 1) {
          ms.kothProg[0] = Math.min(1, ms.kothProg[0] + dt * (0.26 + 0.04 * Math.min(2, c0 - 1)));
          if (ms.kothProg[0] >= 1) this.kothCapture(1, sp);
        }
      } else if (c1 > 0 && c0 === 0) {
        if (ms.kothProg[0] > 0 && ms.kothOwner !== 2) ms.kothProg[0] = Math.max(0, ms.kothProg[0] - dt * 0.32);
        else if (ms.kothOwner !== 2) {
          ms.kothProg[1] = Math.min(1, ms.kothProg[1] + dt * (0.27 + 0.04 * Math.min(2, c1 - 1)));
          if (ms.kothProg[1] >= 1) this.kothCapture(2, sp);
        }
      }
      ms.tickT += dt;
      if (ms.tickT >= 1) {
        ms.tickT -= 1;
        // 第 9 批：热点争夺目标 500 分，归属方每秒 +2 分
        if (ms.kothOwner === 1) ms.scoreA = Math.min(ms.target, ms.scoreA + 2);
        else if (ms.kothOwner === 2) ms.scoreB = Math.min(ms.target, ms.scoreB + 2);
      }
      ms.kothT -= dt;
      if (ms.kothT <= 0 && ms.timeLeft > 0 && ms.scoreA < ms.target && ms.scoreB < ms.target) this.kothNext();
      const kz = this.kothZone;
      if (kz) {
        kz.pulse = Math.max(0, (kz.pulse || 0) - dt * 1.6);
        const kk = 1 + kz.pulse * 0.45;
        kz.ring.scale.set(kk, kk, 1);
        kz.colMat.opacity = 0.07 + (ms.kothOwner ? 0.05 : 0.02) + Math.sin(this.time * 3) * 0.015;
        kz.label.position.y = 3.3 + Math.sin(this.time * 2.2) * 0.12;
      }
      ms.timeLeft -= dt;
    } else if (mode === 'kc') {
      ms.timeLeft -= dt;
      const tags = this.kcTags || (this.kcTags = []);
      for (let i = tags.length - 1; i >= 0; i--) {
        const tg = tags[i]; tg.t -= dt;
        if (tg.mesh) { tg.mesh.rotation.y += dt * 2.6; tg.mesh.position.y = (tg._baseY || 0.95) + Math.sin(this.time * 3 + i) * 0.12; }
        if (tg.t <= 0) { if (tg.mesh && tg.mesh.parent) tg.mesh.parent.remove(tg.mesh); tags.splice(i, 1); continue; }
        for (const a of this.actors) {
          if (!a.alive) continue;
          if (dist2(a.pos.x, a.pos.z, tg.x, tg.z) < 4.5) { this.collectTag(tg, a); break; }
        }
      }
    } else if (mode === 'sd') {
      if (ms.roundPhase === 'live') {
        ms.roundTime -= dt;
        const site = map.sites[ms.plantSite];
        for (const a of this.actors) {
          if (!a.alive || a.team !== ms.atkTeam) continue;
          if (dist2(a.pos.x, a.pos.z, site.x, site.z) < site.r) {
            a.plantT = (a.plantT || 0) + dt;
            if (a.plantT > 0.05 && a.plantT < 0.25 && this.time - (ms.plantCallT || -99) > 4.5) {
              ms.plantCallT = this.time;
              if (!a.isPlayer) { G.UI.toast('🔧 ' + a.name + ' 正在安放炸弹！'); if (this.botEvent) this.botEvent(a, 'plant'); }
            }
            if (a.plantT >= 1.8) { this.plantBomb(a, site); break; }
          } else { a.plantT = (a.plantT > 0 && !a.isPlayer && dist2(a.pos.x, a.pos.z, site.x, site.z) < site.r + 3.5) ? Math.max(0, a.plantT - dt * 0.45) : 0; }
        }
        if (ms.roundPhase === 'live') {
          this.sdCheckRoundEnd();
          if (ms.roundPhase === 'live' && ms.roundTime <= 0) this.endRound(ms.defTeam, '时间耗尽');
        }
      } else if (ms.roundPhase === 'planted') {
        const bomb = ms.bomb;
        if (bomb) {
          bomb.t -= dt; bomb.blink = (bomb.blink || 0) + dt;
          if (bomb.lightMat) bomb.lightMat.color.setHex((Math.floor(bomb.blink * (bomb.t < 10 ? 8 : 4)) % 2) ? 0xff3344 : 0x551111);
          if (bomb.mesh) bomb.mesh.scale.setScalar(1 + Math.sin(bomb.blink * 6) * 0.04);
          // 防守方人机：指定离炸弹最近的一人主拆，其余人围绕警戒
          let defuserId = 0, bestD = 1e9;
          for (const a of this.actors) {
            if (!a.alive || a.team !== ms.defTeam) continue;
            const dd = dist2(a.pos.x, a.pos.z, bomb.x, bomb.z);
            if (dd < bestD) { bestD = dd; defuserId = a.id; }
          }
          if (defuserId && ms.defuserId !== defuserId) { ms.defuserId = defuserId; ms.defCallT = -99; }
          let defuser = null;
          for (const a of this.actors) { if (!a.alive || a.team !== ms.defTeam) continue; if (dist2(a.pos.x, a.pos.z, bomb.x, bomb.z) < 2.8) { defuser = a; break; } }
          if (defuser) {
            ms.defuseProg += dt; ms.defuser = defuser;
            if (ms.defuseProg > 0.05 && ms.defuseProg < 0.3 && this.time - (ms.defCallT || -99) > 4.5) {
              ms.defCallT = this.time;
              G.UI.toast('✂️ ' + defuser.name + ' 正在拆除炸弹！');
              if (this.botEvent) this.botEvent(defuser, 'defuse');
              if (defuser.isPlayer === false && this.sfxDefWarn !== this.time) { /* 拆弹提示音 */ }
            }
            if (ms.defuseProg >= 4.4) this.defuseBomb(defuser);
          } else { ms.defuseProg = Math.max(0, ms.defuseProg - dt * 0.6); ms.defuser = null; }
          this.sdCheckRoundEnd();
          if (ms.roundPhase === 'planted' && bomb.t <= 0) this.explodeBomb();
        }
      } else if (ms.roundPhase === 'ended') {
        ms.roundEndT -= dt;
        if (ms.roundEndT <= 0 && this.subState !== 'ended') {
          if (ms.winsA >= this.sdWinTarget() || ms.winsB >= this.sdWinTarget() || ms.round >= this.sdMaxRounds()) this.endMatch(ms.winsA > ms.winsB, { reason: '爆破模式 ' + ms.winsA + ':' + ms.winsB });
          else { ms.round++; this.startRound(false); }
        }
      }
    } else if (mode === 'guard') {
      this.updateGuard(dt);
    } else if (mode === 'surv') {
      if (ms.phase === 'inter') {
        ms.interT -= dt;
        if (ms.interT <= 0) this.startWave(ms.wave + 1);
      } else {
        if (ms.pending > 0) {
          ms.spawnT -= dt;
          if (ms.spawnT <= 0) { ms.spawnT = 0.55; ms.pending--; this.spawnWaveBot(); }
        }
        if (ms.pending === 0 && ms.waveBots.every(b => !b.alive)) {
          this.pMatch.waves++;
          G.S.bestWave = Math.max(G.S.bestWave || 0, ms.wave || 0);
          // 第 60 批：清空最终波次 → 通关胜利（不再无尽）；否则进入整备并投放补给
          if ((ms.wave || 0) >= (ms.survTotal || 8)) {
            G.UI.banner('全部波次肃清', '🎉 生存挑战通关 · 共 ' + (ms.survTotal || 8) + ' 波');
            sfx('rank');
            this.endMatch(true, { reason: '生存挑战通关' });
          } else {
            ms.phase = 'inter'; ms.interT = 5.2;
            if (p.alive) p.hp = Math.min(p.maxHp, p.hp + 40);
            this.spawnWaveSupply();   // 第 59 批：每波肃清投放 2 个武器箱 + 2 个补给箱（24 秒后消失）
            G.UI.banner('第 ' + (ms.wave || 1) + ' / ' + (ms.survTotal || 8) + ' 波 已肃清', '🎁 武器箱与补给箱已投放（24 秒后消失）· 下一波即将来袭');
            sfx('rank');
          }
        }
      }
    } else {
      ms.timeLeft -= dt;
    }
    this.checkMatchEnd();
  },
  checkDomEnd() { this.checkMatchEnd(); },
  checkMatchEnd() {
    const ms = this.ms, mode = this.mode, p = this.player;
    if (this.cfg && this.cfg.training) return;   // 第 133 批：训练场不计分结束，可自由练习（暂停 → 退出战斗离开，且不写战绩）
    if (!ms || (this.subState === 'ended' && this.state === 'results')) return;
    if (this.subState === 'ended') return;
    const timeUp = (mode !== 'sd' && mode !== 'surv') && ms.timeLeft <= 0;
    if (mode === 'tdm' || mode === 'sniper' || mode === 'melee' || mode === 'pistol' || mode === 'shotgun' || mode === 'roulette') {
      if (ms.scoreA >= ms.target) return this.endMatch(true);
      if (ms.scoreB >= ms.target) return this.endMatch(false);
      if (timeUp) this.endMatch(ms.scoreA > ms.scoreB, { draw: ms.scoreA === ms.scoreB });
    } else if (mode === 'dom' || mode === 'koth' || mode === 'kc') {
      if (ms.scoreA >= ms.target) return this.endMatch(true);
      if (ms.scoreB >= ms.target) return this.endMatch(false);
      if (timeUp) this.endMatch(ms.scoreA > ms.scoreB, { draw: ms.scoreA === ms.scoreB });
    } else if (mode === 'ffa') {
      let top = p, enemyTop = null;
      for (const a of this.actors) { if (a.kills > top.kills) top = a; if (a !== p && a.kills > (enemyTop ? enemyTop.kills : -1)) enemyTop = a; }
      if (p.kills >= ms.target) return this.endMatch(true);
      if (enemyTop && enemyTop.kills >= ms.target) return this.endMatch(false);
      if (timeUp) {
        const max = Math.max(...this.actors.map(a => a.kills));
        this.endMatch(p.kills === max && this.actors.filter(a => a.kills === max).length === 1, { draw: false });
      }
    } else if (mode === 'gg') {
      if (p.ggLevel >= MODE_WEAPON.gg.length) return this.endMatch(true);
      for (const a of this.actors) if (a !== p && a.ggLevel >= MODE_WEAPON.gg.length) return this.endMatch(false);
      if (timeUp) {
        const pv = p.ggLevel, mv = Math.max(...this.actors.map(a => a.ggLevel));
        this.endMatch(pv >= mv, { draw: false });
      }
    } else if (mode === 'war' || mode === 'armor') {
      const sc = ms.warScores || [0, 0, 0], foeTop = mode === 'armor' ? sc[1] : Math.max(sc[1], sc[2]);
      if (sc[0] >= ms.target) return this.endMatch(true);
      if (foeTop >= ms.target) return this.endMatch(false);
      if (timeUp) this.endMatch(sc[0] > foeTop, { draw: sc[0] === foeTop });
    }
  },

  /* ---------------- 投掷物 ---------------- */
  spawnProjectile(kind, isLethal, owner, target) {
    if (this.noSkills) return;
    sfx('throw');
    const p = this.player;
    const botThrower = owner && owner !== p;
    let pos, vel;
    if (botThrower) {
      // 人机投掷：解抛物线提前量（目标移动预判 + 落点误差）
      const o = owner;
      const dx = target.pos.x + (target.vel ? target.vel.x * 0.35 : 0) - o.pos.x;
      const dz = target.pos.z + (target.vel ? target.vel.z * 0.35 : 0) - o.pos.z;
      const dHor = Math.hypot(dx, dz) || 1;
      const tf = clamp(dHor / 13.5, 0.55, 1.55);
      const gAcc = 15;
      const sx = o.pos.x + dx / dHor * 0.45, sz = o.pos.z + dz / dHor * 0.45, sy = o.pos.y + (o.eyeH || 1.46) + 0.04;
      const dy = (target.pos.y + 0.1) - sy;
      pos = new THREE.Vector3(sx, sy, sz);
      vel = new THREE.Vector3(dx / tf + rnd(-0.9, 0.9), (dy + 0.5 * gAcc * tf * tf) / tf, dz / tf + rnd(-0.9, 0.9));
    } else {
      const fwd = dirFromAngles(p.yaw, p.pitch + 0.14);
      pos = new THREE.Vector3(p.pos.x + fwd.x * 0.5 + Math.cos(p.yaw) * 0.22, p.pos.y + (p.eyeH || 1.56) + 0.02, p.pos.z + fwd.z * 0.5 - Math.sin(p.yaw) * 0.22);
      vel = new THREE.Vector3(fwd.x * 14.5, fwd.y * 14.5 + 3.8, fwd.z * 14.5);
    }
    let mesh;
    if (isLethal) {
      if (kind === 'incend') { mesh = new THREE.Mesh(UNIT_BOX, mat(0x8a4a1a)); mesh.scale.set(0.12, 0.22, 0.12); }
      else if (kind === 'semtex') { mesh = new THREE.Mesh(UNIT_BOX, mat(0x2f6d3a)); mesh.scale.set(0.15, 0.1, 0.15); }
      else if (kind === 'he') { mesh = new THREE.Mesh(UNIT_SPH, mat(0xc0392b)); mesh.scale.setScalar(0.15); }
      else if (kind === 'cluster') { mesh = new THREE.Mesh(UNIT_CYL, mat(0xd7b24a)); mesh.scale.set(0.15, 0.2, 0.15); }
      else if (kind === 'thermite') { mesh = new THREE.Mesh(UNIT_CYL, mat(0xffe2a0)); mesh.scale.set(0.12, 0.22, 0.12); }
      else if (kind === 'empnade') { mesh = new THREE.Mesh(UNIT_CYL, mat(0x4aa8e8)); mesh.scale.set(0.12, 0.2, 0.12); }
      else if (kind === 'gas') { mesh = new THREE.Mesh(UNIT_CYL, mat(0x6fd05a)); mesh.scale.set(0.13, 0.21, 0.13); }
      /* 第 9 批：10 种新致命投掷物专属弹体外观 */
      else if (kind === 'napalm') { mesh = new THREE.Mesh(UNIT_CYL, mat(0xff6a1a)); mesh.scale.set(0.14, 0.24, 0.14); }
      else if (kind === 'whitephos') { mesh = new THREE.Mesh(UNIT_CYL, mat(0xfff2c8)); mesh.scale.set(0.13, 0.22, 0.13); }
      else if (kind === 'plasma') { mesh = new THREE.Mesh(UNIT_SPH, mat(0xb66bff)); mesh.scale.setScalar(0.16); }
      else if (kind === 'cryo') { mesh = new THREE.Mesh(UNIT_CYL, mat(0x8fe6ff)); mesh.scale.set(0.13, 0.22, 0.13); }
      else if (kind === 'acid') { mesh = new THREE.Mesh(UNIT_CYL, mat(0xb6ff4a)); mesh.scale.set(0.13, 0.22, 0.13); }
      else if (kind === 'sonic') { mesh = new THREE.Mesh(UNIT_SPH, mat(0x7fd2ff)); mesh.scale.setScalar(0.15); }
      else if (kind === 'tesla') { mesh = new THREE.Mesh(UNIT_SPH, mat(0x6ad8ff)); mesh.scale.setScalar(0.15); }
      else if (kind === 'magnetic') { mesh = new THREE.Mesh(UNIT_SPH, mat(0xc8d2dc)); mesh.scale.setScalar(0.16); }
      else if (kind === 'demolition') { mesh = new THREE.Mesh(UNIT_BOX, mat(0x8a5a2a)); mesh.scale.set(0.24, 0.16, 0.2); }
      else if (kind === 'swarm') { mesh = new THREE.Mesh(UNIT_SPH, mat(0xffb03c)); mesh.scale.setScalar(0.17); }
      /* 第 59 批：10 种新致命投掷物专属弹体外观 */
      else if (kind === 'sunfire') { mesh = new THREE.Mesh(UNIT_SPH, mat(0xff8a1a)); mesh.scale.setScalar(0.17); }
      else if (kind === 'thunder') { mesh = new THREE.Mesh(UNIT_SPH, mat(0xfff06a)); mesh.scale.setScalar(0.16); }
      else if (kind === 'inferno') { mesh = new THREE.Mesh(UNIT_CYL, mat(0xff3a1a)); mesh.scale.set(0.15, 0.24, 0.15); }
      else if (kind === 'frost') { mesh = new THREE.Mesh(UNIT_CYL, mat(0xb6f4ff)); mesh.scale.set(0.14, 0.22, 0.14); }
      else if (kind === 'oxalic') { mesh = new THREE.Mesh(UNIT_CYL, mat(0x9cff3c)); mesh.scale.set(0.13, 0.22, 0.13); }
      else if (kind === 'bomblets') { mesh = new THREE.Mesh(UNIT_SPH, mat(0xffd24a)); mesh.scale.setScalar(0.17); }
      else if (kind === 'gravity') { mesh = new THREE.Mesh(UNIT_SPH, mat(0x8a5cff)); mesh.scale.setScalar(0.18); }
      else if (kind === 'gauss') { mesh = new THREE.Mesh(UNIT_SPH, mat(0x4fd8ff)); mesh.scale.setScalar(0.16); }
      else if (kind === 'tremor') { mesh = new THREE.Mesh(UNIT_CYL, mat(0xd0b48a)); mesh.scale.set(0.16, 0.22, 0.16); }
      else if (kind === 'fusion') { mesh = new THREE.Mesh(UNIT_SPH, mat(0xff5fd2)); mesh.scale.setScalar(0.2); }
      else { mesh = new THREE.Mesh(UNIT_SPH, mat(0x3f4a2a)); mesh.scale.setScalar(0.13); }
    } else {
      if (kind === 'smoke') { mesh = new THREE.Mesh(UNIT_CYL, mat(0x7a8288)); mesh.scale.set(0.11, 0.2, 0.11); }
      else if (kind === 'smoke_conc') { mesh = new THREE.Mesh(UNIT_CYL, mat(0xcfd6dc)); mesh.scale.set(0.16, 0.25, 0.16); }
      else if (kind === 'trophy') { mesh = new THREE.Mesh(UNIT_CYL, mat(0x3ad7ff)); mesh.scale.set(0.13, 0.22, 0.13); }
      else if (kind === 'sonar') { mesh = new THREE.Mesh(UNIT_SPH, mat(0x6ad8ff)); mesh.scale.setScalar(0.14); }
      else if (kind === 'decoy') { mesh = new THREE.Mesh(UNIT_BOX, mat(0xffb03c)); mesh.scale.set(0.13, 0.17, 0.13); }
      else if (kind === 'tear') { mesh = new THREE.Mesh(UNIT_CYL, mat(0xd8e6c8)); mesh.scale.set(0.12, 0.21, 0.12); }
      else if (kind === 'flare') { mesh = new THREE.Mesh(UNIT_CYL, mat(0xffffff)); mesh.scale.set(0.11, 0.25, 0.11); }
      else if (kind === 'taser') { mesh = new THREE.Mesh(UNIT_BOX, mat(0xffd24a)); mesh.scale.set(0.15, 0.13, 0.15); }
      else if (kind === 'barrier') { mesh = new THREE.Mesh(UNIT_CYL, mat(0x4aa8e8)); mesh.scale.set(0.15, 0.23, 0.15); }
      else if (kind === 'motion') { mesh = new THREE.Mesh(UNIT_BOX, mat(0x7dff8a)); mesh.scale.set(0.13, 0.13, 0.13); }
      else if (kind === 'firewall') { mesh = new THREE.Mesh(UNIT_CYL, mat(0xff7a2a)); mesh.scale.set(0.12, 0.21, 0.12); }
      else { mesh = new THREE.Mesh(UNIT_CYL, mat(0xa8a394)); mesh.scale.set(0.1, 0.2, 0.1); }
    }
    mesh.position.copy(pos); this.fxGroup.add(mesh);
    const _FUSE = { semtex: 1.0, flash: 1.15, stun: 1.15, smoke: 1.25, he: 1.8, cluster: 1.75, empnade: 1.55, gas: 1.7, thermite: 1.75,
      napalm: 1.8, whitephos: 1.7, plasma: 1.6, cryo: 1.55, acid: 1.6, sonic: 1.35, tesla: 1.65, magnetic: 1.8, demolition: 2.4, swarm: 1.85,
      sunfire: 1.7, thunder: 1.45, inferno: 1.9, frost: 1.55, oxalic: 1.6, bomblets: 1.8, gravity: 1.75, gauss: 1.65, tremor: 1.4, fusion: 2.2,
      smoke_conc: 1.3, trophy: 1.3, sonar: 1.2, decoy: 1.2, tear: 1.35, flare: 1.25, taser: 1.7, barrier: 1.35, motion: 1.3, firewall: 1.4 };
    const fuse = _FUSE[kind] || 1.9;
    this.projectiles.push({ kind, lethal: isLethal, pos, vel, mesh, t: 0, fuse, owner: owner || p, bounced: 0, spin: rnd(4, 8) });
  },
  updateProjectiles(dt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.t += dt;
      // 第 9 批：主动防御弹 —— 拦截进入力场的敌方致命投掷物（触发追踪弹道自动击落）
      if (pr.lethal && pr.t > 0.22 && this.fxZones && this.fxZones.length) {
        let hitTrophy = false;
        for (const fz of this.fxZones) {
          if (fz.kind !== 'trophy' || fz.t <= 0) continue;
          if (pr.owner && fz.team === pr.owner.team) continue;
          if (dist2(pr.pos.x, pr.pos.z, fz.x, fz.z) <= fz.r) {
            FX.tracer(fz.x, 1.2, fz.z, pr.pos.x, pr.pos.y, pr.pos.z, 0x6ad8ff, 0.08);
            FX.flash(pr.pos.x, pr.pos.y, pr.pos.z, 2.0, 0.2, 0x6ad8ff); FX.burst(pr.pos.x, pr.pos.y, pr.pos.z, 10, 0x9fe8ff, 4.5, 0.1, 0.4, { up: 1 });
            sfx('trophy'); hitTrophy = true; break;
          }
        }
        if (hitTrophy) {
          this.fxGroup.remove(pr.mesh); this.projectiles.splice(i, 1);
          if (this.player && pr.owner && pr.owner.isBot) G.UI.toast('🛡 主动防御弹拦下了一枚敌方投掷物！');
          continue;
        }
      }
      pr.vel.y -= 15 * dt;
      const _wyN = (this.map && this.map.waterY != null) ? this.map.waterY : null;
      const steps = Math.max(1, Math.ceil(pr.vel.length() * dt / 0.25));
      for (let s = 0; s < steps; s++) {
        const sdt = dt / steps;
        let nx = pr.pos.x + pr.vel.x * sdt, nz = pr.pos.z + pr.vel.z * sdt;
        const r = collideStep(this.map, pr.pos.x, pr.pos.z, 0.09, nx, nz);
        if (Math.abs(r.x - nx) > 0.0005) pr.vel.x *= -0.42;
        if (Math.abs(r.z - nz) > 0.0005) pr.vel.z *= -0.42;
        pr.pos.x = r.x; pr.pos.z = r.z;
        pr.pos.y += pr.vel.y * sdt;
        // 第 186 批：投掷物落水 —— 入水溅水花、漂浮减速，引信照常计时（水面上爆炸由 explodeAt 生成水柱）
        if (_wyN != null && !pr.inWater && pr.pos.y <= _wyN && G.waterVisibleAt && G.waterVisibleAt(this.map, pr.pos.x, pr.pos.z)) {
          pr.inWater = true;
          if (G.waterSplash) G.waterSplash(this, pr.pos.x, _wyN, pr.pos.z, pr.lethal ? 0.95 : 0.8, { kind: 'nade', sfx: true });
          pr.pos.y = _wyN + 0.035; pr.vel.y = 0; pr.vel.x *= 0.16; pr.vel.z *= 0.16;
          continue;
        }
        if (pr.inWater) {
          pr.pos.y = _wyN + 0.035; pr.vel.y = 0; pr.vel.x *= Math.pow(0.03, sdt); pr.vel.z *= Math.pow(0.03, sdt);
          continue;
        }
        // 第 186 批：溪谷山镇河道上方不再被 y=0.12 硬地面托住（否则投掷物永远落不到 y=-0.72 的水面）
        const _overRiver = _wyN != null && pr.pos.y > _wyN && G.waterVisibleAt && G.waterVisibleAt(this.map, pr.pos.x, pr.pos.z);
        if (!_overRiver && pr.pos.y < 0.12) {
          pr.pos.y = 0.12;
          if (Math.abs(pr.vel.y) > 1.2) { pr.vel.y = -pr.vel.y * 0.4; pr.vel.x *= 0.68; pr.vel.z *= 0.68; pr.bounced++; if (pr.kind === 'semtex' && pr.bounced >= 1 && pr.t > 0.25) pr.t = 99; }
          else { pr.vel.y = 0; pr.vel.x *= Math.pow(0.02, sdt); pr.vel.z *= Math.pow(0.02, sdt); }
        }
      }
      pr.mesh.position.copy(pr.pos);
      if (pr.inWater && _wyN != null) pr.mesh.position.y = _wyN + 0.035 + Math.sin(pr.t * 4.2) * 0.015;
      pr.mesh.rotation.x += dt * pr.spin; pr.mesh.rotation.z += dt * pr.spin * 0.7;
      // 命中敌人立即引爆 (semtex)
      let boom = pr.t >= pr.fuse || pr.bounced >= 4 && pr.vel.length() < 2.2;
      if (!boom && pr.lethal) {
        for (const a of this.actors) {
          // 修复：旧条件优先级错误导致投掷物出手瞬间把投掷者自己当作命中目标而原地引爆
          if (!a.alive || a === pr.owner || !this.isEnemy(pr.owner, a)) continue;
          if (dist2(a.pos.x, a.pos.z, pr.pos.x, pr.pos.z) < 0.9 && pr.pos.y > a.pos.y + 0.1 && pr.pos.y < a.pos.y + (a.stance === 'prone' ? 0.9 : 1.8)) { boom = true; break; }
        }
      }
      if (boom) {
        this.fxGroup.remove(pr.mesh);
        this.projectiles.splice(i, 1);
        this.detonate(pr);
      }
    }
  },
  detonate(pr) {
    const x = pr.pos.x, z = pr.pos.z, owner = pr.owner;
    // 第 186 批：火系投掷物落入溪谷山镇河道直接熄灭（只溅水花/水汽，不生成水面火焰区）
    const _wyD = (this.map && this.map.waterY != null) ? this.map.waterY : null;
    const _wetD = _wyD != null && G.waterVisibleAt && G.waterVisibleAt(this.map, x, z);
    if (_wetD && (pr.kind === 'incend' || pr.kind === 'thermite' || pr.kind === 'napalm' || pr.kind === 'sunfire' || pr.kind === 'inferno' || pr.kind === 'firewall')) {
      if (G.waterSplash) G.waterSplash(this, x, _wyD, z, 1.5, { kind: 'blast', blast: true, sfx: true });
      FX.burst(x, _wyD + 0.15, z, 10, 0xdfeef4, 2.0, 0.12, 0.7, { up: 0.8, g: 2, floor: _wyD + 0.02 });
      if (this.player && owner === this.player) G.UI.toast('💧 火系投掷物落入水中已熄灭');
      return;
    }
    if (pr.kind === 'frag') this.explodeAt(x, 0.4, z, 6.2, 105, owner, 'frag', { explosive: true, fx: 1 });
    else if (pr.kind === 'semtex') this.explodeAt(x, 0.4, z, 7, 135, owner, 'semtex', { explosive: true, fx: 1.2 });
    else if (pr.kind === 'incend') {
      this.incendAt(x, z, owner);
    } else if (pr.kind === 'he') {
      this.explodeAt(x, 0.4, z, 8.0, 150, owner, 'he', { explosive: true, fx: 1.45 });
    } else if (pr.kind === 'cluster') {
      // 集束手雷：初次小爆后分裂 5 枚子弹药，稍作延迟在周围二次爆炸
      sfx('cluster'); FX.flash(x, 0.8, z, 3.2, 0.22); FX.burst(x, 0.6, z, 12, 0xffc860, 4, 0.13, 0.4, { up: 1.3 });
      const n = 5;
      for (let k = 0; k < n; k++) {
        const a = (k / n) * TAU + rnd(-0.3, 0.3), rr = rnd(2.2, 4.6);
        this.clusterBombs.push({ x: x + Math.cos(a) * rr, z: z + Math.sin(a) * rr, t: 0.28 + k * 0.12 + rnd(0, 0.06), owner });
      }
      if (this.player && owner === this.player) G.UI.toast('💥 集束手雷已散开 5 枚子弹药！');
    } else if (pr.kind === 'thermite') {
      this.thermiteAt(x, z, owner);
    } else if (pr.kind === 'empnade') {
      this.empNadeAt(x, z, owner);
    } else if (pr.kind === 'gas') {
      this.gasAt(x, z, owner);
    } else if (pr.kind === 'flash' || pr.kind === 'stun') {
      FX.flash(x, 1.4, z, 4, 0.25); sfx('boom'); sfx('flashbang');
      let n = 0;
      for (const a of this.actors) {
        if (!a.alive || a === owner || !this.isEnemy(owner, a)) continue;
        const d = dist2(a.pos.x, a.pos.z, x, z);
        if (d > 14) continue;
        if (!losClear(this.map.colliders, { x, y: 1.2, z }, { x: a.pos.x, y: a.pos.y + 1.5, z: a.pos.z })) continue;
        // 面向闪光更久
        const fx = -Math.sin(a.yaw), fz = -Math.cos(a.yaw);
        const dot = ((x - a.pos.x) * fx + (z - a.pos.z) * fz) / (d || 1);
        a.applyBlind((pr.kind === 'stun' ? 1.3 : 2.6) * (0.55 + 0.45 * Math.max(0, dot)));
        n++;
      }
      if (n > 0) G.UI.toast((pr.kind === 'stun' ? '震撼弹' : '闪光弹') + ' 命中 ' + n + ' 名敌人');
    } else if (pr.kind === 'smoke') {
      FX.smoke(x, 1.3, z, 3.8, 7.5); sfx('step'); G.UI.toast('烟雾弹已生效');
    }
    /* ================= 第 9 批：10 新致命投掷物 + 10 新战术投掷物 ================= */
    else if (pr.kind === 'napalm') this.napalmAt(x, z, owner);
    else if (pr.kind === 'whitephos') this.whitephosAt(x, z, owner);
    else if (pr.kind === 'plasma') this.plasmaAt(x, z, owner);
    else if (pr.kind === 'cryo') this.cryoAt(x, z, owner);
    else if (pr.kind === 'acid') this.acidAt(x, z, owner);
    else if (pr.kind === 'sonic') this.sonicAt(x, z, owner);
    else if (pr.kind === 'tesla') this.teslaAt(x, z, owner);
    else if (pr.kind === 'magnetic') this.magneticAt(x, z, owner);
    else if (pr.kind === 'demolition') this.demolitionAt(x, z, owner);
    else if (pr.kind === 'swarm') this.swarmAt(x, z, owner);
    /* 第 59 批：10 新致命投掷物专属效果 */
    else if (pr.kind === 'sunfire') this.sunfireAt(x, z, owner);
    else if (pr.kind === 'thunder') this.thunderAt(x, z, owner);
    else if (pr.kind === 'inferno') this.infernoAt(x, z, owner);
    else if (pr.kind === 'frost') this.frostAt(x, z, owner);
    else if (pr.kind === 'oxalic') this.oxalicAt(x, z, owner);
    else if (pr.kind === 'bomblets') this.bombletsAt(x, z, owner);
    else if (pr.kind === 'gravity') this.gravityAt(x, z, owner);
    else if (pr.kind === 'gauss') this.gaussAt(x, z, owner);
    else if (pr.kind === 'tremor') this.tremorAt(x, z, owner);
    else if (pr.kind === 'fusion') this.fusionAt(x, z, owner);
    else if (pr.kind === 'smoke_conc') { FX.smoke(x, 1.5, z, 7.4, 12, 0xcfd6dc); FX.burst(x, 0.8, z, 16, 0xd8e0e6, 3, 0.16, 0.9, { up: 1.2 }); sfx('smoke'); if (owner && owner.isPlayer) G.UI.toast('🌫 重型烟雾弹：超大浓烟已展开'); }
    else if (pr.kind === 'trophy') this.trophyAt(x, z, owner);
    else if (pr.kind === 'sonar') this.sonarAt(x, z, owner);
    else if (pr.kind === 'decoy') this.decoyAt(x, z, owner);
    else if (pr.kind === 'tear') this.tearAt(x, z, owner);
    else if (pr.kind === 'flare') this.flareAt(x, z, owner);
    else if (pr.kind === 'taser') this.taserAt(x, z, owner);
    else if (pr.kind === 'barrier') this.barrierAt(x, z, owner);
    else if (pr.kind === 'motion') this.motionAt(x, z, owner);
    else if (pr.kind === 'firewall') this.firewallAt(x, z, owner);
  },
  explodeAt(x, y, z, radius, dmg, owner, wId, opts) {
    opts = opts || {};
    // 第 114 批：爆炸伤害不再包含局外强化倍率
    const _wt = (wId && WMAP[wId] && G.weaponTrait) ? G.weaponTrait(wId) : null;   // 第 43 批：火箭筒等武器的特性在爆炸中生效
    if (_wt && _wt.id === 'blast') radius *= 1.18;
    const f = opts.fx || 1;
    // 第 186 批：爆炸落点在河面时改为水柱 + 水雾 + 水面闪光（陆地上仍是火光/黑烟）
    const _wy = (this.map && this.map.waterY != null) ? this.map.waterY : null;
    const _wet = _wy != null && G.waterVisibleAt && G.waterVisibleAt(this.map, x, z);
    if (_wet) {
      FX.flash(x, _wy + 0.15, z, 4.6 * f, 0.3, 0xcfeaff);
      if (G.waterSplash) G.waterSplash(this, x, _wy, z, Math.min(2.8, 1.05 + radius * 0.22), { blast: true, big: true, fx: f, sfx: true });
    } else {
      FX.flash(x, y + 0.3, z, 4.6 * f, 0.3);
      FX.burst(x, y + 0.2, z, Math.round(18 * f), 0xffb050, 7 * f, 0.14, 0.55, { up: 1.2 });
      FX.burst(x, y + 0.2, z, 8, 0x555555, 4, 0.2, 0.7, { up: 1.5, g: 2 });
    }
    // 第 137 批：连杀技能落点爆炸各自独立音效（迫击炮 / 炮火支援 / 战机空袭）
    sfx(wId === 'streak_arty' ? 'artyBoom' : (wId === 'streak_mortar' ? 'mortarBoom' : (wId === 'streak_airstrike' ? 'airstrikeBoom' : 'boom')));
    const p = this.player;
    const pd = dist2(p.pos.x, p.pos.z, x, z);
    if (pd < radius * 2.4) this.shake = Math.max(this.shake, clamp(1 - pd / (radius * 2.4), 0, 1) * 1.1 * f);
    // 第 66 批：爆炸强光照亮脏镜 / 产生短暂曝光眩光
    if (pd < 36) this._lensFlash = Math.max(this._lensFlash || 0, clamp(1 - pd / 36, 0.22, 1) * 0.9 * f);
    // 人机投出的爆炸物伤害按难度与波次缩放，避免一颗手雷直接把玩家秒了
    const oScale = owner && owner.isBot ? clamp((owner.dmgScale || 1) * (owner.skill ? owner.skill.dmg : 1) * 0.62, 0.28, 0.92) : 1;
    for (const a of this.actors.slice()) {
      if (!a.alive) continue;
      if (a.vehicle) continue;   // 第 15 批：乘员伤害由载具承担（下方统一结算，避免双重扣血）
      const d = dist2(a.pos.x, a.pos.z, x, z);
      if (d > radius) continue;
      if (a === owner) { a.takeDamage(dmg * 0.4 * (1 - d / radius) * oScale, owner, { weapon: wId, explosive: !!opts.explosive, dist: d }); continue; }
      if (owner && !this.isEnemy(owner, a)) continue;
      let dmgA = dmg * (1 - (d / radius) * 0.72) * (a.isBot && a.dmgScale ? a.dmgScale : 1) * oScale;
      if (_wt && _wt.id === 'far' && owner && dist2(owner.pos.x, owner.pos.z, a.pos.x, a.pos.z) >= 30) dmgA *= 1.15;
      if (_wt && _wt.id === 'slow' && a.alive) a.applySlow(2.0, 0.82);
      a.takeDamage(dmgA, owner, { weapon: wId, explosive: !!opts.explosive, dist: d });
    }
    // 第 15 批：爆炸范围伤害载具（对无人/被毁载具也有效）并摧毁范围内可破坏建筑与树木
    if (this.vehicles && this.vehicles.length) {
      const vm = (opts.vehMul != null ? opts.vehMul : 1.0) * (wId && String(wId).indexOf('veh_') === 0 ? 1.0 : 1.25);
      for (const v of this.vehicles.slice()) {
        if (!v.alive) continue;
        const d = Math.sqrt(dist2(v.pos.x, v.pos.z, x, z));
        if (d > radius + v.def.radius) continue;
        if (owner && v.driver && v.driver === owner) continue;
        if (owner && v.driver && v.driver.team === owner.team && v.driver !== owner) continue;
        const dv = dmg * (1 - clamp(d / (radius + v.def.radius), 0, 1) * 0.65) * vm * (opts.destructMul || 1);
        if (dv > 6) this.damageVehicle(v, dv, owner, { weapon: wId, explosive: true, noRedirect: true });
      }
    }
    if (this.damageDestructibles) this.damageDestructibles(x, y, z, radius, dmg * (opts.destructMul || 1), owner, opts);
  },
  incendAt(x, z, owner) {
    const _om = owner && owner.mods, _nr = (_om && _om.nadeRadius) || 1, _nd = (_om && _om.nadeDmg) || 1;
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(3.4 * _nr, 3.4 * _nr, 0.08, 28), new THREE.MeshBasicMaterial({ color: 0xff7a2a, transparent: true, opacity: 0.3, depthWrite: false }));
    mesh.position.set(x, 0.08, z); this.fxGroup.add(mesh);
    FX.burst(x, 0.5, z, 14, 0xff8c30, 3.2, 0.12, 0.6, { up: 1.4 });
    FX.smoke(x, 1.2, z, 2.4, 5);
    sfx('boom');
    this.fxZones.push({ x, z, r: 3.5 * _nr, t: 5, tickT: 0.2, owner, mesh, kind: 'fire', dmg: (owner && owner.isBot ? 6 : 11) * _nd, color: 0xff8a2a, wid: 'incend' });
  },
  /* 第 6 批新增手雷：铝热剂 / 毒气 / 电磁脉冲 */
  thermiteAt(x, z, owner) {
    const _om = owner && owner.mods, _nr = (_om && _om.nadeRadius) || 1, _nd = (_om && _om.nadeDmg) || 1;
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(4.0 * _nr, 4.0 * _nr, 0.08, 28), new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.3, depthWrite: false }));
    mesh.position.set(x, 0.08, z); this.fxGroup.add(mesh);
    FX.flash(x, 0.6, z, 5.2, 0.28); FX.burst(x, 0.6, z, 22, 0xffe6a8, 3.8, 0.13, 0.75, { up: 2.0 }); FX.smoke(x, 1.3, z, 3.2, 5.5);
    sfx('boom'); sfx('thermite');
    this.fxZones.push({ x, z, r: 4.1 * _nr, t: 4.6, tickT: 0.16, owner, mesh, kind: 'thermite', dmg: (owner && owner.isBot ? 8 : 19) * _nd, color: 0xffe2a0, wid: 'thermite' });
    if (owner && owner === this.player) G.UI.toast('🔥 铝热剂手雷：高温铝热区已点燃');
  },
  gasAt(x, z, owner) {
    const _om = owner && owner.mods, _nr = (_om && _om.nadeRadius) || 1, _nd = (_om && _om.nadeDmg) || 1;
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(4.3 * _nr, 4.3 * _nr, 1.0, 28), new THREE.MeshBasicMaterial({ color: 0x7ddc5a, transparent: true, opacity: 0.2, depthWrite: false }));
    mesh.position.set(x, 0.5, z); this.fxGroup.add(mesh);
    FX.smoke(x, 1.2, z, 3.6, 6.2); FX.burst(x, 0.7, z, 16, 0x8fe86a, 3.4, 0.12, 0.9, { up: 1.0, g: -0.4 });
    sfx('gas');
    this.fxZones.push({ x, z, r: 4.4 * _nr, t: 6.5, tickT: 0.42, owner, mesh, kind: 'gas', dmg: (owner && owner.isBot ? 5 : 10) * _nd, color: 0x8fe86a, wid: 'gas' });
    if (owner && owner === this.player) G.UI.toast('☠ 毒气手雷：毒气云已释放');
  },
  empNadeAt(x, z, owner) {
    FX.flash(x, 1.3, z, 7, 0.3); FX.burst(x, 1.2, z, 24, 0x6ad8ff, 9, 0.14, 0.55, { up: 1.0 }); sfx('emp');
    const R = 10, o = owner || this.player;
    for (const a of this.actors) {
      if (!a.alive || a === o || !this.isEnemy(o, a)) continue;
      const d = dist2(a.pos.x, a.pos.z, x, z);
      if (d > R) continue;
      const k = 1 - (d / R) * 0.5;
      a.applyBlind(2.2 * (0.6 + 0.4 * k));
      a.takeDamage((a.isBot ? 34 : 26) * k, o, { weapon: 'empnade', explosive: true, dist: d });
    }
    // 瘫痪范围内敌方无人机 / 哨戒炮塔
    let killed = 0;
    if (this.drones) this.drones = this.drones.filter(dr => {
      if (dr.owner !== o && dist2(dr.eye ? dr.eye.x : dr.grp.position.x, dr.eye ? dr.eye.z : dr.grp.position.z, x, z) < R) { if (dr.grp && dr.grp.parent) dr.grp.parent.remove(dr.grp); killed++; return false; }
      return true;
    });
    if (this.turrets) this.turrets = this.turrets.filter(tu => {
      if (tu.owner !== o && dist2(tu.x, tu.z, x, z) < R) { if (tu.grp && tu.grp.parent) tu.grp.parent.remove(tu.grp); killed++; return false; }
      return true;
    });
    if (o.isPlayer) {
      o.scanT = Math.max(o.scanT || 0, 7);
      G.UI.toast('⚡ 电磁脉冲雷：敌人被致盲' + (killed ? '，瘫痪 ' + killed + ' 台敌方设备' : '') + '，雷达标记 7 秒');
    }
  },
  /* ---------- 第 9 批：新投掷物的场地 / 战术效果（全部带专属特效） ---------- */
  _fxZone(opts) {
    // 通用区域特效：圆柱/圆环 + 材质动画 + 可配置伤害、减速、致盲、连锁闪电
    const _om = opts.owner && opts.owner.mods, _nr = (_om && _om.nadeRadius) || 1, _nd = (_om && _om.nadeDmg) || 1;
    const r = (opts.r || 4) * _nr;
    let mesh;
    if (opts.ring) {
      mesh = new THREE.Mesh(new THREE.TorusGeometry(r, opts.ringW || 0.09, 6, 32), new THREE.MeshBasicMaterial({ color: opts.color || 0xff8a2a, transparent: true, opacity: 0.55, depthWrite: false }));
      mesh.rotation.x = Math.PI / 2;
    } else {
      const hgt = opts.height || 0.08, rad = opts.radiusRatio ? r * opts.radiusRatio : r;
      mesh = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, hgt, 30), new THREE.MeshBasicMaterial({ color: opts.color || 0xff8a2a, transparent: true, opacity: 0.24, depthWrite: false }));
    }
    mesh.position.set(opts.x, opts.y != null ? opts.y : (opts.ring ? 0.12 : 0.08), opts.z);
    this.fxGroup.add(mesh);
    const z = Object.assign({ owner: opts.owner, mesh, r, tickT: 0.2, dmg: 0, color: opts.color || 0xff8a2a, kind: opts.kind, team: opts.owner ? opts.owner.team : 0, slowT: 0, slowMul: 1, blindT: 0 }, opts);
    z.r = r; z.tickT = opts.tick0 != null ? opts.tick0 : 0.2;
    if (z.dmg && opts.owner && opts.owner.isBot) z.dmg *= 0.62;
    if (z.dmg) z.dmg *= _nd;
    this.fxZones.push(z); return z;
  },
  napalmAt(x, z, owner) {
    FX.flash(x, 0.8, z, 7.2, 0.32, 0xff6a1a); FX.burst(x, 0.6, z, 34, 0xff7a1a, 6.2, 0.15, 0.9, { up: 2.2, g: -0.6 });
    FX.smoke(x, 1.4, z, 4.4, 7.5, 0x3a2418); sfx('napalm'); sfx('boom');
    this._fxZone({ x, z, r: 6.1, t: 7.6, tick0: 0.22, tick: 0.22, owner, kind: 'napalm', dmg: 14, color: 0xff6a1a, wid: 'napalm', height: 0.8, y: 0.4 });
    if (owner === this.player) G.UI.toast('🔥 凝固汽油弹：汽油火海覆盖大片区域');
  },
  whitephosAt(x, z, owner) {
    FX.flash(x, 0.9, z, 8.4, 0.5, 0xfff6d8); FX.burst(x, 0.7, z, 30, 0xfff2c8, 6.5, 0.14, 0.95, { up: 2.4 });
    FX.smoke(x, 1.3, z, 3.8, 6.5, 0xd8d2c0); sfx('boom'); sfx('thermite');
    this._fxZone({ x, z, r: 4.9, t: 6.4, tick0: 0.2, tick: 0.2, owner, kind: 'whitephos', dmg: 17, color: 0xfff2c8, wid: 'whitephos', height: 0.5, y: 0.3 });
    if (owner === this.player) G.UI.toast('✨ 白磷弹：刺眼白磷焰区已点燃');
  },
  plasmaAt(x, z, owner) {
    this.explodeAt(x, 0.45, z, 6.6, 122, owner, 'plasma', { explosive: true, fx: 1.2 });
    const zz = this._fxZone({ x, z, r: 4.5, t: 4.2, tick0: 0.28, tick: 0.28, owner, kind: 'plasma', dmg: 15, color: 0xb66bff, wid: 'plasma', height: 0.8, y: 0.4 });
    FX.tracer(x, 0.5, z, x + rnd(-3, 3), 2.6, z + rnd(-3, 3), 0xc89aff, 0.12); FX.tracer(x, 0.5, z, x + rnd(-3, 3), 2.8, z + rnd(-3, 3), 0xff8aff, 0.12);
    sfx('plasma');
  },
  cryoAt(x, z, owner) {
    FX.flash(x, 0.9, z, 6.2, 0.35, 0x8fe6ff); FX.burst(x, 0.6, z, 28, 0xbfefff, 5.2, 0.14, 1.0, { up: 1.6, g: 0.6 });
    FX.smoke(x, 0.9, z, 4.2, 5.2, 0xcfefff); sfx('cryo');
    this._fxZone({ x, z, r: 4.7, t: 5.0, tick0: 0.2, tick: 0.25, owner, kind: 'cryo', dmg: 9, color: 0x8fe6ff, wid: 'cryo', slowT: 1.35, slowMul: 0.55, height: 0.35, y: 0.18 });
    // 第 9 批：爆开瞬间立刻冻结范围内敌人（减速 45%），随后区域持续冻伤
    { for (const a of this.actors) { if (!a.alive || a === owner || !this.isEnemy(owner, a)) continue; if (dist2(a.pos.x, a.pos.z, x, z) <= 4.7) a.applySlow(1.4, 0.55); } }
    if (owner === this.player) G.UI.toast('❄ 液氮冷冻弹：范围内敌人被减速 45% 并持续冻伤');
  },
  acidAt(x, z, owner) {
    FX.flash(x, 0.6, z, 5.4, 0.28, 0xb6ff4a); FX.burst(x, 0.5, z, 24, 0xb6ff4a, 4.6, 0.14, 0.9, { up: 1.5, g: 0.4 });
    FX.smoke(x, 0.9, z, 3.8, 6.2, 0x5a7a2a); sfx('acid');
    this._fxZone({ x, z, r: 4.5, t: 6.2, tick0: 0.3, tick: 0.3, owner, kind: 'acid', dmg: 14, color: 0xb6ff4a, wid: 'acid', height: 0.16, y: 0.1 });
    if (owner === this.player) G.UI.toast('🧪 强酸腐蚀弹：强酸池持续腐蚀敌人');
  },
  sonicAt(x, z, owner) {
    const o = owner || this.player, R = 11;
    FX.flash(x, 1.0, z, 9.0, 0.4, 0x7fd2ff);
    for (let k = 0; k < 3; k++) FX.burst(x, 0.8, z, 18 - k * 3, 0x7fd2ff, 8 - k * 1.6, 0.12, 0.5 + k * 0.1, { up: 0.3, g: 0 });
    this._fxZone({ x, z, r: R, t: 0.5, tick0: 99, tick: 99, owner: o, kind: 'sonic_ring', dmg: 0, color: 0x7fd2ff, ring: true, ringW: 0.12 });
    for (const a of this.actors.slice()) {
      if (!a.alive || a === o || !this.isEnemy(o, a)) continue;
      const d = dist2(a.pos.x, a.pos.z, x, z);
      if (d > R) continue;
      a.applySlow(2.8, 0.5);
      a.applyBlind(1.5);
      a.takeDamage((a.isBot ? 16 : 24) * (1 - d / R * 0.5), o, { weapon: 'sonic', explosive: true, dist: d });
    }
    sfx('sonic');
    if (o === this.player) { o.scanT = Math.max(o.scanT || 0, 4); G.UI.toast('🔊 声波震爆弹：范围内敌人减速、致盲'); }
  },
  teslaAt(x, z, owner) {
    FX.flash(x, 0.9, z, 5.6, 0.3, 0x6ad8ff); FX.burst(x, 0.6, z, 24, 0x9fe8ff, 6.2, 0.12, 0.7, { up: 2.0 }); sfx('tesla'); sfx('zap');
    this._fxZone({ x, z, r: 4.9, t: 4.8, tick0: 0.25, tick: 0.45, owner, kind: 'tesla', dmg: 16, color: 0x6ad8ff, wid: 'tesla', chain: 3, height: 0.3, y: 0.2 });
    if (owner === this.player) G.UI.toast('⚡ 特斯拉电球：持续连锁闪电电击敌人');
  },
  magneticAt(x, z, owner) {
    sfx('cluster'); FX.flash(x, 0.8, z, 3.4, 0.25, 0xd8e2ec); FX.burst(x, 0.6, z, 16, 0xc8d2dc, 5, 0.13, 0.45, { up: 1.2 });
    const n = 7;
    for (let k = 0; k < n; k++) { const a = (k / n) * TAU + rnd(-0.25, 0.25), rr = rnd(2.6, 5.4); this.clusterBombs.push({ x: x + Math.cos(a) * rr, z: z + Math.sin(a) * rr, t: 0.3 + k * 0.1 + rnd(0, 0.06), owner, r: 4.4, dmg: 58, fx: 0.85, wid: 'magnetic' }); }
    if (owner === this.player) G.UI.toast('🧲 磁吸集束雷：7 枚磁吸子弹药已散开！');
  },
  demolitionAt(x, z, owner) {
    this.explodeAt(x, 0.45, z, 9.6, 190, owner, 'demolition', { explosive: true, fx: 1.7 });
    FX.flash(x, 1.2, z, 11, 0.45, 0xffe2a0); FX.burst(x, 0.8, z, 36, 0xffc060, 8.4, 0.16, 1.1, { up: 2.8 }); sfx('cluster');
    if (owner === this.player) G.UI.toast('💣 攻坚炸药包：超范围高爆引爆！');
  },
  swarmAt(x, z, owner) {
    sfx('swarm'); FX.flash(x, 0.8, z, 3.2, 0.22, 0xffb03c); FX.burst(x, 0.6, z, 20, 0xffb03c, 5.4, 0.12, 0.5, { up: 1.5 });
    const n = 9;
    for (let k = 0; k < n; k++) { const a = (k / n) * TAU + rnd(-0.3, 0.3), rr = rnd(1.8, 6.4); this.clusterBombs.push({ x: x + Math.cos(a) * rr, z: z + Math.sin(a) * rr, t: 0.24 + k * 0.085 + rnd(0, 0.05), owner, r: 3.3, dmg: 48, fx: 0.72, wid: 'swarm' }); }
    if (owner === this.player) G.UI.toast('🐝 蜂群炸弹：9 枚蜂群子弹药地毯式轰炸！');
  },
  /* ================= 第 59 批：10 个新致命投掷物专属效果 ================= */
  sunfireAt(x, z, owner) {
    const o = owner || this.player;
    this.explodeAt(x, 0.45, z, 6.6, 118, o, 'sunfire', { explosive: true, fx: 1.25, attacker: o });
    FX.flash(x, 1.0, z, 8.2, 0.42, 0xff9a2a); FX.burst(x, 0.7, z, 34, 0xffb03c, 6.8, 0.15, 1.0, { up: 2.2 }); sfx('napalm');
    this._fxZone({ x, z, r: 5.0, t: 6.2, tick0: 0.22, tick: 0.22, owner: o, kind: 'sunfire', dmg: 16, color: 0xff8a1a, wid: 'sunfire', height: 0.7, y: 0.35 });
    if (owner === this.player) G.UI.toast('🌞 日冕火球弹：爆裂火球 + 日冕火域持续灼烧');
  },
  thunderAt(x, z, owner) {
    const o = owner || this.player, R = 9.6;
    FX.flash(x, 1.2, z, 10.2, 0.45, 0xfff06a);
    for (let k = 0; k < 6; k++) FX.tracer(x, 0.6, z, x + rnd(-6, 6), rnd(0.3, 3.2), z + rnd(-6, 6), 0xfff6a0, 0.08);
    FX.burst(x, 0.9, z, 34, 0xfff06a, 8.2, 0.13, 0.7, { up: 0.4, g: 0 }); sfx('tesla'); sfx('boom');
    this._fxZone({ x, z, r: R, t: 0.55, tick0: 99, tick: 99, owner: o, kind: 'thunder_ring', dmg: 0, color: 0xfff06a, ring: true, ringW: 0.13 });
    for (const a of this.actors.slice()) {
      if (!a.alive || a === o || !this.isEnemy(o, a)) continue;
      const d = dist2(a.pos.x, a.pos.z, x, z); if (d > R) continue;
      a.applySlow(2.4, 0.55);
      a.applyBlind(1.7);
      a.takeDamage((a.isBot ? 34 : 44) * (1 - d / R * 0.45), o, { weapon: 'thunder', explosive: true });
    }
    if (o === this.player) G.UI.toast('⚡ 惊雷震撼弹：大范围震慑、减速并致盲敌人');
  },
  infernoAt(x, z, owner) {
    const o = owner || this.player;
    FX.flash(x, 1.0, z, 8.8, 0.4, 0xff4a1a); FX.burst(x, 0.7, z, 38, 0xff5a1a, 7.2, 0.16, 1.1, { up: 2.6, g: -0.5 });
    FX.smoke(x, 1.5, z, 5.0, 8.2, 0x3a1810); sfx('napalm'); sfx('boom');
    this._fxZone({ x, z, r: 6.8, t: 8.0, tick0: 0.2, tick: 0.2, owner: o, kind: 'inferno', dmg: 18, color: 0xff4a1a, wid: 'inferno', height: 0.9, y: 0.45 });
    if (owner === this.player) G.UI.toast('🔥 炼狱燃烧弹：超大炼狱火海持续灼烧');
  },
  frostAt(x, z, owner) {
    const o = owner || this.player;
    FX.flash(x, 0.9, z, 6.8, 0.4, 0xb6f4ff); FX.burst(x, 0.6, z, 32, 0xdff8ff, 5.6, 0.14, 1.1, { up: 1.7, g: 0.5 });
    FX.smoke(x, 0.9, z, 4.6, 5.8, 0xcfefff); sfx('cryo');
    this._fxZone({ x, z, r: 5.4, t: 5.2, tick0: 0.2, tick: 0.24, owner: o, kind: 'frost', dmg: 12, color: 0xb6f4ff, wid: 'frost', slowT: 1.5, slowMul: 0.45, height: 0.4, y: 0.2 });
    { for (const a of this.actors) { if (!a.alive || a === o || !this.isEnemy(o, a)) continue; if (dist2(a.pos.x, a.pos.z, x, z) <= 5.4) a.applySlow(1.8, 0.45); } }
    if (owner === this.player) G.UI.toast('❄ 极寒冰封弹：范围内敌人被冻结减速并持续冻伤');
  },
  oxalicAt(x, z, owner) {
    const o = owner || this.player;
    this.explodeAt(x, 0.35, z, 4.2, 72, o, 'oxalic', { explosive: true, fx: 0.9 });
    FX.flash(x, 0.7, z, 6.0, 0.32, 0x9cff3c); FX.burst(x, 0.6, z, 28, 0xb6ff4a, 4.8, 0.14, 0.95, { up: 1.5, g: 0.3 });
    FX.smoke(x, 0.9, z, 4.0, 6.6, 0x4a6a1a); sfx('acid');
    this._fxZone({ x, z, r: 5.0, t: 6.8, tick0: 0.26, tick: 0.26, owner: o, kind: 'oxalic', dmg: 17, color: 0x9cff3c, wid: 'oxalic', height: 0.18, y: 0.1 });
    if (owner === this.player) G.UI.toast('🧪 草酸腐蚀弹：强腐蚀酸池持续摧毁敌人');
  },
  bombletsAt(x, z, owner) {
    const o = owner || this.player;
    sfx('cluster'); FX.flash(x, 0.8, z, 3.4, 0.25, 0xffd24a); FX.burst(x, 0.6, z, 18, 0xffd24a, 5.2, 0.13, 0.45, { up: 1.3 });
    const n = 6;
    for (let k = 0; k < n; k++) { const a = (k / n) * TAU + rnd(-0.25, 0.25), rr = rnd(2.2, 5.2); this.clusterBombs.push({ x: x + Math.cos(a) * rr, z: z + Math.sin(a) * rr, t: 0.28 + k * 0.1 + rnd(0, 0.05), owner: o, r: 3.9, dmg: 60, fx: 0.82, wid: 'bomblets' }); }
    if (owner === this.player) G.UI.toast('🧨 子母爆裂雷：6 枚子母弹向四周炸开！');
  },
  gravityAt(x, z, owner) {
    const o = owner || this.player;
    FX.flash(x, 1.0, z, 6.4, 0.45, 0x8a5cff); FX.burst(x, 0.8, z, 28, 0xb58cff, -3.8, 0.16, 1.0, { up: 2.4, g: 0.2 }); sfx('plasma');
    this._fxZone({ x, z, r: 6.2, t: 4.5, tick0: 0.26, tick: 0.28, owner: o, kind: 'gravity', dmg: 13, color: 0x8a5cff, wid: 'gravity', slowT: 2.2, slowMul: 0.42, height: 1.3, y: 0.65 });
    for (const a of this.actors.slice()) {
      if (!a.alive || a === o || !this.isEnemy(o, a)) continue;
      const d = dist2(a.pos.x, a.pos.z, x, z); if (d > 6.2) continue;
      a.applySlow(2.2, 0.42);
      a.takeDamage(28 * (1 - d / 6.2 * 0.4), o, { weapon: 'gravity', explosive: true });
    }
    if (o === this.player) G.UI.toast('🌀 重力坍缩弹：重力场大幅牵制范围内敌人');
  },
  gaussAt(x, z, owner) {
    const o = owner || this.player;
    this.explodeAt(x, 0.45, z, 6.0, 95, o, 'gauss', { explosive: true, fx: 1.15 });
    FX.flash(x, 1.0, z, 7.0, 0.38, 0x4fd8ff); FX.burst(x, 0.7, z, 26, 0x9fe8ff, 6.2, 0.13, 0.8, { up: 2.0 }); sfx('tesla'); sfx('zap');
    this._fxZone({ x, z, r: 5.2, t: 4.4, tick0: 0.24, tick: 0.36, owner: o, kind: 'tesla', dmg: 17, color: 0x4fd8ff, wid: 'gauss', chain: 4, height: 0.35, y: 0.22 });
    if (owner === this.player) G.UI.toast('🌩 磁暴手雷：残留磁暴电场持续释放连锁电弧');
  },
  tremorAt(x, z, owner) {
    const o = owner || this.player, R = 10.6;
    FX.flash(x, 0.9, z, 9.4, 0.4, 0xd0b48a);
    for (let k = 0; k < 3; k++) FX.burst(x, 0.5, z, 22 - k * 4, 0xd8c4a0, 9 - k * 2, 0.12, 0.5 + k * 0.1, { up: 0.25, g: 0 });
    sfx('boom'); sfx('cluster');
    this._fxZone({ x, z, r: R, t: 0.55, tick0: 99, tick: 99, owner: o, kind: 'tremor_ring', dmg: 0, color: 0xd0b48a, ring: true, ringW: 0.14 });
    for (const a of this.actors.slice()) {
      if (!a.alive || a === o || !this.isEnemy(o, a)) continue;
      const d = dist2(a.pos.x, a.pos.z, x, z); if (d > R) continue;
      a.applySlow(2.2, 0.5);
      a.applyBlind(1.0);
      a.takeDamage((a.isBot ? 36 : 46) * (1 - d / R * 0.45), o, { weapon: 'tremor', explosive: true });
    }
    if (o === this.player) G.UI.toast('💥 震荡冲击雷：十米震荡波震慑并减速敌人');
  },
  fusionAt(x, z, owner) {
    const o = owner || this.player;
    this.explodeAt(x, 0.5, z, 10.0, 210, o, 'fusion', { explosive: true, fx: 1.8 });
    FX.flash(x, 1.4, z, 13, 0.55, 0xffd6f4); FX.burst(x, 0.9, z, 46, 0xff7fd8, 9.6, 0.16, 1.2, { up: 3.0 }); sfx('rank'); sfx('boom');
    this._fxZone({ x, z, r: 6.0, t: 2.6, tick0: 0.24, tick: 0.24, owner: o, kind: 'fusion', dmg: 20, color: 0xff5fd2, wid: 'fusion', height: 1.0, y: 0.5 });
    if (owner === this.player) G.UI.toast('☢ 聚变核心弹：超大型聚变爆心已引爆！');
  },
  trophyAt(x, z, owner) {
    const o = owner || this.player;
    FX.flash(x, 0.8, z, 4.2, 0.25, 0x6ad8ff); FX.burst(x, 0.6, z, 16, 0x9fe8ff, 4.2, 0.1, 0.6, { up: 1.4 }); sfx('trophy');
    this._fxZone({ x, z, r: 6.5, t: 9.0, tick0: 99, tick: 99, owner: o, kind: 'trophy', dmg: 0, color: 0x3ad7ff, ring: true, ringW: 0.07, team: o.team, height: 0.8, y: 0.45, radiusRatio: 0.72 });
    if (o === this.player) G.UI.toast('🛡 主动防御弹：9 秒拦截力场已展开');
  },
  sonarAt(x, z, owner) {
    const o = owner || this.player;
    FX.flash(x, 1.0, z, 5.4, 0.3, 0x6ad8ff); FX.burst(x, 0.8, z, 20, 0x6ad8ff, 8, 0.11, 0.6, { up: 0.3, g: 0 }); sfx('sonar');
    this._fxZone({ x, z, r: 26, t: 0.7, tick0: 99, tick: 99, owner: o, kind: 'sonar_ring', dmg: 0, color: 0x6ad8ff, ring: true, ringW: 0.14 });
    if (!this.revealZones) this.revealZones = [];
    this.revealZones.push({ x, z, r: 26, t: 8.0, team: o.team, kind: 'sonar' });
    if (o === this.player) o.sonarT = Math.max(o.sonarT || 0, 8);
    if (o === this.player) G.UI.toast('📡 声呐扫描弹：26 米内敌人已在小地图标记 8 秒');
  },
  decoyAt(x, z, owner) {
    const o = owner || this.player;
    FX.flash(x, 0.6, z, 2.2, 0.2, 0xffb03c); FX.burst(x, 0.5, z, 10, 0xffb03c, 3.4, 0.1, 0.4, { up: 0.8 }); sfx('decoy');
    this._fxZone({ x, z, r: 22, t: 6.0, tick0: 0.85, tick: 0.85, owner: o, kind: 'decoy', dmg: 0, color: 0xffb03c, ring: true, ringW: 0.05 });
    let n = 0;
    for (const a of this.actors) {
      if (!a.alive || a.isPlayer || a === o || !this.isEnemy(o, a)) continue;
      if (dist2(a.pos.x, a.pos.z, x, z) > 22) continue;
      a.investigate = { x: x + rnd(-1.2, 1.2), z: z + rnd(-1.2, 1.2), until: this.time + 6 }; a.thinkT = 0; n++;
    }
    if (o === this.player) G.UI.toast('📢 诱饵弹：模拟枪声，吸引 ' + n + ' 名敌人前来调查');
  },
  tearAt(x, z, owner) {
    const o = owner || this.player;   // 第 82 批修复：催泪瓦斯引爆时 tearAt 内引用了未定义的 o（ReferenceError 中断投掷物循环）
    FX.smoke(x, 1.3, z, 4.2, 7.2, 0xd8e6c8); FX.burst(x, 0.7, z, 18, 0xd8e6c8, 3.4, 0.13, 0.9, { up: 0.8, g: -0.2 }); sfx('gas');
    this._fxZone({ x, z, r: 4.7, t: 7.2, tick0: 0.3, tick: 0.4, owner, kind: 'tear', dmg: 0, color: 0xd8e6c8, slowT: 1.2, slowMul: 0.62, blindT: 1.0, height: 0.9, y: 0.45, radiusRatio: 0.9 });
    // 第 9 批：催泪烟团瞬间刺激范围内敌人的眼睛并减速
    { for (const a of this.actors) { if (!a.alive || a === o || !this.isEnemy(o, a)) continue; if (dist2(a.pos.x, a.pos.z, x, z) <= 4.7) { a.applySlow(1.2, 0.62); a.applyBlind(1.0); } } }
    if (owner === this.player) G.UI.toast('😭 催泪瓦斯弹：干扰并减速范围内的敌人');
  },
  flareAt(x, z, owner) {
    const o = owner || this.player;
    FX.flash(x, 1.4, z, 9, 0.8, 0xffffff); FX.burst(x, 0.8, z, 26, 0xfff4c8, 2.2, 0.14, 1.5, { up: 7.5, g: -0.4 }); sfx('flare');
    if (!this.revealZones) this.revealZones = [];
    this.revealZones.push({ x, z, r: 18, t: 7.0, team: o.team, kind: 'flare' });
    if (o === this.player) G.UI.toast('🌟 照明弹：强光照亮战场，18 米内敌人被标记 7 秒');
  },
  taserAt(x, z, owner) {
    const o = owner || this.player;
    FX.flash(x, 0.5, z, 2.6, 0.2, 0xffd24a); sfx('beep');
    this._fxZone({ x, z, r: 2.5, t: 18.0, tick0: 99, tick: 99, owner: o, kind: 'taser', dmg: 0, color: 0xffd24a, ring: true, ringW: 0.06, team: o.team, trap: true });
    if (o === this.player) G.UI.toast('⚡ 电击地雷已布设：持续 18 秒，敌人靠近即触发麻痹');
  },
  barrierAt(x, z, owner) {
    const o = owner || this.player;
    FX.flash(x, 0.8, z, 5.0, 0.3, 0x6ad8ff); FX.burst(x, 0.6, z, 18, 0x8fe6ff, 4.2, 0.11, 0.7, { up: 1.0 }); sfx('barrier');
    this._fxZone({ x, z, r: 5.2, t: 9.0, tick0: 99, tick: 99, owner: o, kind: 'barrier', dmg: 0, color: 0x4aa8e8, height: 1.7, y: 0.85, team: o.team });
    if (o === this.player) G.UI.toast('🛡 防爆护盾：9 秒内范围内友军爆炸伤害 -75%');
  },
  motionAt(x, z, owner) {
    const o = owner || this.player;
    FX.burst(x, 0.6, z, 14, 0x7dff8a, 3.6, 0.1, 0.5, { up: 0.6, g: 0 }); sfx('sonar');
    this._fxZone({ x, z, r: 14.0, t: 10.0, tick0: 99, tick: 99, owner: o, kind: 'motion', dmg: 0, color: 0x7dff8a, ring: true, ringW: 0.05, team: o.team });
    if (o === this.player) G.UI.toast('📶 动作感应器：10 秒内探测 14 米内移动的敌人');
  },
  firewallAt(x, z, owner) {
    FX.flash(x, 0.7, z, 5.4, 0.28, 0xff7a2a); FX.burst(x, 0.6, z, 24, 0xff7a2a, 4.8, 0.14, 0.85, { up: 2.4 }); FX.smoke(x, 1.2, z, 2.4, 4); sfx('napalm');
    this._fxZone({ x, z, r: 2.9, t: 4.6, tick0: 0.3, tick: 0.3, owner, kind: 'firewall', dmg: 14, color: 0xff7a2a, wid: 'firewall', height: 1.1, y: 0.55 });
    if (owner === this.player) G.UI.toast('🔥 烈焰封锁弹：通路已被烈焰封锁 4.5 秒');
  },
  /* 人机释放连杀奖励 */
  botUseStreak(actor, id, t) {
    if (this.noSkills || (this.mode === 'surv' && actor.team !== 0)) return false;
    if (this.time < (this.globalSkillUntil || 0)) return false;
    const _skb = STREAKS.find(q => q.id === id);
    const _ac = () => { if (G.UI && G.UI.actionCard) G.UI.actionCard(actor, '连杀奖励', (_skb && _skb.name) || id); };
    const foes = this.actors.filter(a => a.alive && this.isEnemy(actor, a));
    if (id === 'arty') {
      if (!this.callArty(actor)) { actor.botStreaks.unshift('arty'); return false; }
      G.UI.toast('⚠ ' + actor.name + ' 呼叫了炮火支援！');
      if (this.botEvent) this.botEvent(actor, 'arty');
      sfx('arty'); _ac();
    } else if (id === 'heli') {
      if (this.helis.some(h => h.owner && h.owner !== this.player && h.owner.team === actor.team)) { actor.botStreaks.unshift('heli'); return false; }
      this.spawnHeli(actor);
      G.UI.toast('⚠ ' + actor.name + ' 呼叫了武装直升机！');
      if (this.botEvent) this.botEvent(actor, 'heli');
      sfx('heli'); _ac();
    } else if (id === 'supply') {
      actor.hp = Math.min(actor.maxHp, actor.hp + 55); actor.mag = actor.wdef.mag; actor.res = actor.wdef.res;
      if (this.botEvent) this.botEvent(actor, 'supply');
      sfx('supply'); _ac();
    } else if (id === 'drones') {
      this.spawnDrones(actor); G.UI.toast('⚠ ' + actor.name + ' 释放了蜂群无人机！'); sfx('drones');
      if (this.botEvent) this.botEvent(actor, 'streak'); _ac();
    } else if (id === 'turret' || id === 'sentry') {
      this.spawnTurret(actor); G.UI.toast('⚠ ' + actor.name + ' 部署了哨戒机枪！'); sfx('turret');
      if (this.botEvent) this.botEvent(actor, 'streak'); _ac();
    } else if (id === 'emp') {
      this.doEmp(actor); sfx('emp'); _ac();
    } else if (id === 'mortar') {
      if (!this.callMortar(actor)) { actor.botStreaks.unshift('mortar'); return false; }
      G.UI.toast('⚠ ' + actor.name + ' 呼叫了迫击炮齐射！'); sfx('mortar');
      if (this.botEvent) this.botEvent(actor, 'streak'); _ac();
    } else if (id === 'airstrike') {
      this.callAirstrike(actor); G.UI.toast('⚠ ' + actor.name + ' 呼叫了战机空袭！'); sfx('jet');
      if (this.botEvent) this.botEvent(actor, 'streak'); _ac();
    }
    return true;
  },

  /* ---------------- 连杀奖励：火炮 / 直升机 ---------------- */
  updateArtillery(dt) {
    if (!this.artillery.length) return;
    for (let i = this.artillery.length - 1; i >= 0; i--) {
      const s = this.artillery[i]; s.t -= dt;
      // 第 138 批：炮弹 / 航弹高清贴图落点模型（落地前 0.6 秒从高空砸向目标点）
      if (s.t <= 0.6 && s.t > 0) {
        if (!s.grp) {
          const isBomb = !!s.airstrike;
          const m = new THREE.Mesh(UNIT_CYL, streakMat(isBomb ? 'bomb' : 'shell', isBomb ? 0x4a4f44 : 0x9a8a5a));
          m.scale.set(isBomb ? 0.3 : 0.16, isBomb ? 1.15 : 0.72, isBomb ? 0.3 : 0.16);
          m.rotation.x = isBomb ? 0.18 : 0.32; m.rotation.z = isBomb ? 0 : 0.2;
          this.fxGroup.add(m); s.grp = m;
        }
        const k = clamp(1 - s.t / 0.6, 0, 1);
        s.grp.position.set(s.x - (s.airstrike ? 1.0 : 0.35) * (1 - k), 26 * (1 - k) + 0.45, s.z - (s.airstrike ? 0.7 : 0.25) * (1 - k));
      }
      if (s.t <= 0) {
        this.artillery.splice(i, 1);
        if (s.grp) { this.fxGroup.remove(s.grp); s.grp = null; }
        const _wid = s.airstrike ? 'streak_airstrike' : (s.mortar ? 'streak_mortar' : 'streak_arty');   // 第 137 批：三种炮击落点使用各自专属爆炸音
        this.explodeAt(s.x, 0.4, s.z, 6.5, 115, s.owner || this.player, _wid, { explosive: false, fx: 1.3 });
      }
    }
  },
  spawnHeli(owner) {
    const p = owner && owner.isBot ? owner : this.player;
    const g = new THREE.Group();
    // 第 138 批：武装直升机换高清丛林迷彩 / 座舱玻璃 / 面板线贴图材质 + 火箭巢
    const body = new THREE.Mesh(UNIT_BOX, streakMat('heli', 0x2c3a33)); body.scale.set(1.3, 1.1, 3.4); g.add(body);
    const cockpit = new THREE.Mesh(UNIT_BOX, streakMat('heliGlass', 0x14242c)); cockpit.scale.set(1.05, 0.7, 1.0); cockpit.position.set(0, 0.15, -1.9); g.add(cockpit);
    const tail = new THREE.Mesh(UNIT_BOX, streakMat('heli', 0x2c3a33)); tail.scale.set(0.3, 0.35, 2.6); tail.position.set(0, 0.25, 2.8); g.add(tail);
    const fin = new THREE.Mesh(UNIT_BOX, streakMat('heli', 0x2c3a33)); fin.scale.set(0.12, 1.1, 0.8); fin.position.set(0, 0.8, 4.0); g.add(fin);
    for (const sx of [-1, 1]) { const pod = new THREE.Mesh(UNIT_CYL, streakMat('turretBase', 0x3a4147)); pod.rotation.x = Math.PI / 2; pod.scale.set(0.34, 1.0, 0.34); pod.position.set(sx * 0.92, -0.22, -0.5); g.add(pod); }
    const rotor = new THREE.Mesh(UNIT_BOX, streakMat('droneDark', 0x14181c)); rotor.scale.set(7.4, 0.05, 0.32); rotor.position.set(0, 0.85, 0); g.add(rotor);
    const trotor = new THREE.Mesh(UNIT_BOX, streakMat('droneDark', 0x14181c)); trotor.scale.set(0.08, 1.5, 0.2); trotor.position.set(0, 0.9, 4.1); g.add(trotor);
    const gun = new THREE.Mesh(UNIT_BOX, streakMat('turretBody', 0x14181c)); gun.scale.set(0.18, 0.18, 0.9); gun.position.set(0, -0.62, -1.2); g.add(gun);
    g.position.set(p.pos.x + 6, 13.5, p.pos.z - 4);
    this.fxGroup.add(g);
    const botOwner = p.isBot;
    const hDmg = botOwner ? clamp(11 * (p.skill ? p.skill.dmg : 1) * (p.dmgScale || 1), 6, 14) : 17;
    this.helis.push({ mesh: g, rotor, trotor, gun, t: botOwner ? 10 : 15, fireT: 0.6, yaw: 0, target: null, pos: g.position.clone(), owner: p, dmg: hDmg, interval: botOwner ? 0.36 : 0.24 });
  },
  updateHelis(dt) {
    for (let i = this.helis.length - 1; i >= 0; i--) {
      const h = this.helis[i]; h.t -= dt;
      h.rotor.rotation.y += dt * 26; h.trotor.rotation.x += dt * 20;
      // 找目标
      h.target = null; let bd = 1e9;
      for (const a of this.actors) { if (!a.alive || !this.isEnemy(h.owner, a)) continue; const d = dist2(a.pos.x, a.pos.z, h.mesh.position.x, h.mesh.position.z); if (d < 40 && d < bd) { bd = d; h.target = a; } }
      const goal = h.target ? { x: h.target.pos.x, z: h.target.pos.z } : { x: h.owner.pos.x, z: h.owner.pos.z };
      const dx = goal.x - h.mesh.position.x, dz = goal.z - h.mesh.position.z, d = Math.hypot(dx, dz);
      if (d > 9) { h.mesh.position.x += dx / d * 8 * dt; h.mesh.position.z += dz / d * 8 * dt; }
      h.mesh.position.y = 13 + Math.sin(this.time * 1.7) * 0.3;
      h.mesh.rotation.y = Math.atan2(dx, dz) + Math.PI;
      h.fireT -= dt;
      if (h.target && h.target.alive && h.fireT <= 0 && d < 34) {
        h.fireT = h.interval || 0.24;
        const tx = h.target.pos.x + rnd(-0.5, 0.5), ty = h.target.pos.y + 1.1, tz = h.target.pos.z + rnd(-0.5, 0.5);
        FX.tracer(h.mesh.position.x, h.mesh.position.y - 0.7, h.mesh.position.z, tx, ty, tz, h.owner.isBot ? 0xff9a86 : 0xffe2a0, 0.08);
        FX.burst(tx, ty, tz, 2, 0xb3161b, 2, 0.07, 0.3);
        h.target.takeDamage(h.dmg || 17, h.owner, { weapon: 'streak_heli', head: false });
        if (Math.random() < 0.5) sfx('heliGun');   // 第 137 批：武装直升机机炮专属开火音
      }
      if (h.t <= 0) { this.fxGroup.remove(h.mesh); this.helis.splice(i, 1); }
    }
  },

  /* ---------------- 第 147 批：航天发射场 · 运载火箭发射演出（纯视觉/音效，不影响装甲对战） ---------------- */
  triggerRocketLaunch(reason, team) {
    const rl = this.map && this.map.rocketLaunch; const st = this.rocketState;
    if (!rl || !rl.group || !st || st.phase !== 'idle') return false;
    st.phase = 'ignite'; st.t = 0; st.smokeT = 0; st.launches = (st.launches || 0) + 1; st.lastReason = reason || 'timer';
    st.padT = 0; st.padTeam = -1;
    if (rl.flame) { rl.flame.visible = true; rl.flame.scale.set(1, 1, 1); }
    FX.flash(0, 3.0, 0, 8, 0.3);
    sfx('rocketLaunch');
    if (reason === 'pad') {
      const nm = team === 0 ? '我方' : team === 1 ? '赤焰军团' : '沙暴佣兵';
      if (G.UI && G.UI.toast) G.UI.toast('🚀 ' + nm + '占领中央发射坪 · 运载火箭提前点火！');
    } else if (G.UI && G.UI.toast) G.UI.toast('🚀 航天发射场：运载火箭点火倒计时结束，开始发射！');
    return true;
  },
  updateRocketLaunch(dt) {
    const rl = this.map && this.map.rocketLaunch;
    if (!rl || !rl.group || this.mode !== 'armor') return;
    if (!this.rocketState) this.rocketState = { phase: 'idle', next: 150, t: 0, warn: false, padTeam: -1, padT: 0, smokeT: 0, launches: 0, lastReason: '' };
    const st = this.rocketState;
    if (st.phase === 'idle') {
      // 占领中央发射坪：任一队单独占据发射坪 16m 圈 6 秒 → 提前点火
      const pr = rl.padR || 16, r2 = pr * pr;
      const pc = [0, 0, 0];
      for (const a of this.actors) if (a.alive && a.pos) { if (a.pos.x * a.pos.x + a.pos.z * a.pos.z <= r2) pc[a.team] = (pc[a.team] || 0) + 1; }
      let pt = -1, np = 0; for (let k = 0; k < 3; k++) if (pc[k] > 0) { pt = k; np++; }
      if (np === 1 && !this.ffa) {
        if (st.padTeam === pt) st.padT += dt; else { st.padTeam = pt; st.padT = dt; }
        if (st.padT >= 6) { const tm = pt; st.padT = 0; st.padTeam = -1; this.triggerRocketLaunch('pad', tm); }
      } else { st.padT = Math.max(0, st.padT - dt * 0.8); if (st.padT <= 0) st.padTeam = -1; }
      if (st.phase !== 'idle') return;
      st.next -= dt;
      if (st.next <= 10 && !st.warn) { st.warn = true; if (G.UI && G.UI.toast) G.UI.toast('🚀 航天发射场：运载火箭 10 秒后自动点火升空'); }
      if (st.next <= 0) { this.triggerRocketLaunch('timer', 0); return; }
      return;
    }
    if (st.phase === 'ignite') {
      st.t += dt;
      const pd = this.player && this.player.pos ? Math.hypot(this.player.pos.x, this.player.pos.z) : 140;
      const sh = Math.max(0, 1 - pd / 120) * 0.55;
      if (sh > 0.02) this.shake = Math.max(this.shake, sh);
      st.smokeT -= dt;
      if (st.smokeT <= 0) {
        st.smokeT = 0.14;
        FX.smoke(rnd(-3.2, 3.2), rnd(0.6, 2.2), rnd(-3.2, 3.2), rnd(2.8, 4.6), rnd(3.2, 5.2), 0xe4ebf0);
      }
      if (rl.flame) { rl.flame.visible = true; const f = 0.86 + Math.random() * 0.34; rl.flame.scale.set(f, 0.86 + Math.random() * 0.3, f); }
      if (st.t >= 2.2) { st.phase = 'liftoff'; st.t = 0; if (G.UI && G.UI.banner) G.UI.banner('运载火箭发射', '航天发射场 · 点火升空', 2200); }
      return;
    }
    if (st.phase === 'liftoff') {
      st.t += dt;
      // 加速升空：前段慢、后段迅速爬升；轻微东倾形成弧线
      rl.group.position.y = 1.08 * st.t * st.t + 0.85 * st.t;
      rl.group.rotation.z = -Math.min(0.11, Math.max(0, (st.t - 3) * 0.02));
      const gy = rl.group.position.y;
      const pd = this.player && this.player.pos ? Math.hypot(this.player.pos.x, this.player.pos.z) : 140;
      const sh = Math.max(0, 1 - pd / 150) * 0.3;
      if (sh > 0.02 && st.t < 4) this.shake = Math.max(this.shake, sh);
      st.smokeT -= dt;
      if (st.smokeT <= 0) {
        st.smokeT = 0.12;
        FX.smoke(rnd(-1.4, 1.4), gy + rnd(1.0, 3.0), rnd(-1.4, 1.4), rnd(2.0, 3.8), rnd(2.2, 4.2), 0xe8eef3);
        if (st.t < 4.2) FX.smoke(rnd(-4.2, 4.2), rnd(0.5, 2.0), rnd(-4.2, 4.2), rnd(2.8, 4.8), rnd(3.0, 5.0), 0xdde5ea);
      }
      if (rl.flame) { rl.flame.visible = true; const f = 0.84 + Math.random() * 0.36; rl.flame.scale.set(f, 0.95 + Math.random() * 0.35, f); }
      if (st.t >= 10.5) {
        st.phase = 'hidden'; st.t = 0;
        rl.group.visible = false; if (rl.flame) rl.flame.visible = false;
        rl.group.position.y = 0; rl.group.rotation.z = 0;
      }
      return;
    }
    if (st.phase === 'hidden') {
      st.t += dt;
      if (st.t >= 8) {
        st.phase = 'idle'; st.t = 0; st.next = 150; st.warn = false; st.padT = 0; st.padTeam = -1;
        rl.group.visible = true; rl.group.position.y = 0; rl.group.rotation.z = 0; if (rl.flame) rl.flame.visible = false;
      }
    }
  },
  /* ---------------- 环境特效 ---------------- */
  // 第 186 批：河水 ShaderMaterial 每帧参数同步（天气调色板与昼夜；所有颜色直接按显示域 sRGB 传入）
  _updateWaterMat() {
    const m = this.map && this.map.waterMat; if (!m || !m.uniforms) return;
    const u = m.uniforms, wid = this.weatherId || 'clear';
    const night = !!this._night || wid === 'night';
    u.uTime.value = this.time || 0;
    if (this.sunDir && u.uSunDir) u.uSunDir.value.copy(this.sunDir);
    u.uNight.value = night ? 1 : 0;
    u.uRain.value = wid === 'rain' ? 1 : 0;
    let top = 0x9cc4e4, hor = 0xcfe2ee, low = 0x3a583c, sr = 1.0, sg = 0.94, sb = 0.82;
    if (night) { top = 0x0b1a31; hor = 0x263c60; low = 0x0c1726; sr = 0.56; sg = 0.67; sb = 0.88; }
    else if (wid === 'rain') { top = 0x4b5c6a; hor = 0x7f8e9a; low = 0x2e3c38; sr = 0.60; sg = 0.64; sb = 0.66; }
    else if (wid === 'fog') { top = 0x93a0a8; hor = 0xbcc6cc; low = 0x56635c; sr = 0.55; sg = 0.58; sb = 0.60; }
    else if (wid === 'snow') { top = 0x9cadbe; hor = 0xcddae5; low = 0x56645f; sr = 0.62; sg = 0.67; sb = 0.72; }
    else if (this.map && this.map.meta) {
      const meta = this.map.meta;
      if (meta.sky != null) top = meta.sky;
      hor = meta.fog != null ? mixColor(meta.fog, 0xffffff, 0.25) : 0xdceaf2;
    }
    u.uSkyTop.value.set(((top >> 16) & 255) / 255, ((top >> 8) & 255) / 255, (top & 255) / 255);
    u.uSkyHorizon.value.set(((hor >> 16) & 255) / 255, ((hor >> 8) & 255) / 255, (hor & 255) / 255);
    u.uSkyLow.value.set(((low >> 16) & 255) / 255, ((low >> 8) & 255) / 255, (low & 255) / 255);
    u.uSunCol.value.set(sr, sg, sb);
  },
  updateWorldFx(dt) {
    this.updateWeather(dt);   // 第 151 批：动态天气粒子 / 夜视热成像视觉每帧更新
    this._updateWaterMat();   // 第 186 批：溪谷山镇动态河水着色器（时间 / 太阳 / 天气 / 夜战）

    // 第 148 批：局内角色眨眼（玩家第三人称模型 + 全部人机精细模型；无 blink 状态的头盔角色自动跳过）
    if (G.updateOperatorBlink) {
      const pm = this.player && this.player.mesh;
      if (pm) G.updateOperatorBlink(pm, dt);
      for (const a of this.actors || []) if (a.mesh && a.mesh !== pm) G.updateOperatorBlink(a.mesh, dt);
    }
    // 第 149 批：局内头发摆动（随移动速度增强，停止自动回落）
    if (G.updateOperatorHair) {
      const pm = this.player && this.player.mesh;
      if (pm) G.updateOperatorHair(pm, dt, (this.player && this.player.speedNow) || 0);
      for (const a of this.actors || []) if (a.mesh && a.mesh !== pm) G.updateOperatorHair(a.mesh, dt, a.speedNow || 0);
    }
    this.shake = Math.max(0, this.shake - dt * 2.0);
    // 第 83 批：2D 云片缓慢绕场漂移（只转一个 group，零额外 draw call）
    if (this.map && this.map.clouds) this.map.clouds.rotation.y += dt * 0.0045;
    this.updateEmpRings(dt);
    this.updateAmmoDrops(dt);
    this.updateGunDrops(dt);
    this.updateSupplyDrops(dt);   // 第 59 批：生存模式每波投放的武器箱 / 补给箱倒计时与拾取
    // 第 6 / 9 批：集束 / 磁吸 / 蜂群子弹药倒计时二次爆炸（支持每枚独立半径、伤害、特效规模）
    for (let i = this.clusterBombs.length - 1; i >= 0; i--) {
      const b = this.clusterBombs[i]; b.t -= dt;
      if (b.t <= 0) { this.clusterBombs.splice(i, 1); this.explodeAt(b.x, 0.4, b.z, b.r || 3.8, b.dmg || 62, b.owner, b.wid || 'cluster', { explosive: true, fx: b.fx || 0.8 }); }
    }
    // 第 9 批：声呐 / 照明弹的小地图标记倒计时
    if (this.revealZones && this.revealZones.length) {
      for (let i = this.revealZones.length - 1; i >= 0; i--) { this.revealZones[i].t -= dt; if (this.revealZones[i].t <= 0) this.revealZones.splice(i, 1); }
    }
    // 第 9 批：全新投掷物区域 —— 火海 / 白磷 / 等离子 / 液氮 / 强酸 / 特斯拉 / 催泪 / 电击地雷 / 防爆护盾 / 诱饵 / 动作感应
    for (let i = this.fxZones.length - 1; i >= 0; i--) {
      const f = this.fxZones[i];
      f.t -= dt; f.tickT -= dt;
      const _ring = f.mesh && f.mesh.geometry && f.mesh.geometry.type === 'TorusGeometry';
      const baseOp = f.kind === 'gas' ? 0.14 : f.kind === 'thermite' ? 0.26 : f.kind === 'barrier' ? 0.13 : _ring ? 0.55 : 0.22;
      if (f.mesh && f.mesh.material) f.mesh.material.opacity = baseOp + 0.1 * Math.abs(Math.sin(this.time * (f.kind === 'plasma' ? 7 : 9) + i));
      if (f.kind === 'gas' || f.kind === 'tear') f.mesh.position.y = 0.45 + Math.sin(this.time * 2.2 + i) * 0.12;
      if (f.kind === 'barrier') { const sc = 1 + Math.sin(this.time * 4 + i) * 0.012; f.mesh.scale.set(sc, 1, sc); }
      // 电击地雷：敌人踏入即触发麻痹 + 伤害，然后消耗
      if (f.kind === 'taser' && f.trap) {
        let trig = null;
        for (const a of this.actors) {
          if (!a.alive || a === f.owner || !this.isEnemy(f.owner, a)) continue;
          if (dist2(a.pos.x, a.pos.z, f.x, f.z) <= f.r) { trig = a; break; }
        }
        if (trig) {
          trig.applySlow(2.6, 0.08); trig.applyBlind(1.0);
          for (let k = 0; k < 3; k++) FX.tracer(f.x, 0.5, f.z, trig.pos.x + rnd(-0.2, 0.2), trig.pos.y + 1.1 + rnd(-0.3, 0.3), trig.pos.z + rnd(-0.2, 0.2), 0x9fe8ff, 0.07);
          FX.flash(trig.pos.x, 1.0, trig.pos.z, 2.2, 0.25, 0xffe066); sfx('tesla'); sfx('zap');
          trig.takeDamage(trig.isBot ? 38 : 46, f.owner, { weapon: 'taser', explosive: true });
          if (f.owner === this.player) G.UI.toast('⚡ 电击地雷触发：' + trig.name + ' 被麻痹！');
          this.fxGroup.remove(f.mesh); f.mesh.material.dispose && f.mesh.material.dispose();
          this.fxZones.splice(i, 1); continue;
        }
      }
      if (f.tickT <= 0) {
        f.tickT = f.tick || 0.35;
        if (f.kind === 'decoy') {
          // 诱饵弹周期“开火声” + 枪口闪光，持续吸引敌人
          sfx('decoy'); FX.burst(f.x + rnd(-1.5, 1.5), 0.9, f.z + rnd(-1.5, 1.5), 3, 0xffc860, 2.4, 0.08, 0.25, { up: 0.6, g: 0 });
          for (const a of this.actors) {
            if (!a.alive || a.isPlayer || a === f.owner || !this.isEnemy(f.owner, a)) continue;
            if (dist2(a.pos.x, a.pos.z, f.x, f.z) > f.r) continue;
            if (!a.investigate || a.investigate.until < this.time) a.investigate = { x: f.x + rnd(-1.2, 1.2), z: f.z + rnd(-1.2, 1.2), until: f.t };
          }
        } else if (f.kind === 'tesla') {
          // 特斯拉电球：周期向最多 3 名最近敌人释放连锁闪电
          const cands = [];
          for (const a of this.actors) { if (!a.alive || a === f.owner || !this.isEnemy(f.owner, a)) continue; const d = dist2(a.pos.x, a.pos.z, f.x, f.z); if (d <= f.r * 1.35) cands.push({ a, d }); }
          cands.sort((u, v) => u.d - v.d);
          let px = f.x, py = 0.8, pz = f.z;
          cands.slice(0, f.chain || 3).forEach((c, ci) => {
            FX.tracer(px, py, pz, c.a.pos.x, c.a.pos.y + 1.1, c.a.pos.z, 0x9fe8ff, 0.07);
            px = c.a.pos.x; py = c.a.pos.y + 1.1; pz = c.a.pos.z;
            c.a.applySlow(0.5, 0.78);
            c.a.takeDamage(f.dmg || 16, f.owner, { weapon: 'tesla', explosive: true });
          });
          if (cands.length) { FX.burst(f.x, 0.8, f.z, 5, 0x9fe8ff, 4.2, 0.1, 0.3, { up: 1 }); sfx('zap'); }
        } else {
          if (f.dmg > 0 || f.slowT || f.blindT) {
            if (Math.random() < 0.7) FX.burst(f.x + rnd(-f.r, f.r) * 0.7, 0.3, f.z + rnd(-f.r, f.r) * 0.7, 2, f.color || 0xff8a2a, 1.6, 0.1, 0.5, { up: f.kind === 'gas' || f.kind === 'tear' ? 0.5 : 1.4, g: f.kind === 'gas' || f.kind === 'tear' ? -0.2 : -1 });
            if (f.kind === 'plasma' && Math.random() < 0.45) FX.tracer(f.x + rnd(-1.5, 1.5), 0.4, f.z + rnd(-1.5, 1.5), f.x + rnd(-1.5, 1.5), 2.4, f.z + rnd(-1.5, 1.5), 0xc89aff, 0.06);
            for (const a of this.actors.slice()) {
              if (!a.alive) continue;
              if (a !== f.owner && f.owner && !this.isEnemy(f.owner, a)) continue;
              if (dist2(a.pos.x, a.pos.z, f.x, f.z) >= f.r) continue;
              if (f.slowT > 0) a.applySlow(f.slowT, f.slowMul);
              if (f.blindT > 0) a.applyBlind(f.blindT);
              if (f.dmg > 0) a.takeDamage(f.dmg, f.owner, { weapon: f.wid || 'incend', explosive: true });
            }
          }
        }
      }
      if (f.t <= 0) {
        this.fxGroup.remove(f.mesh); f.mesh.material.dispose && f.mesh.material.dispose();
        this.fxZones.splice(i, 1);
        if (f.kind === 'barrier' && f.owner === this.player) G.UI.toast('🛡 防爆护盾已结束');
      }
    }
    // 据点脉冲
    if (this.mode === 'dom' && this.map && this.map.zones) {
      for (const z of this.map.zones) {
        if (!z.mesh) continue;
        const k = 1 + (z.pulse || 0) * 0.5 + (z.c0 > 0 && z.c1 === 0 || z.c1 > 0 && z.c0 === 0 ? Math.sin(this.time * 5) * 0.015 : 0);
        z.mesh.ring.scale.set(k, k, 1);
        z.mesh.colMat.opacity = 0.07 + (z.c0 || z.c1 ? 0.045 : 0) + Math.sin(this.time * 2.5 + z.x) * 0.012;
        z.mesh.label.position.y = 3.1 + Math.sin(this.time * 2 + z.z) * 0.12;
      }
    }
    this._updateNightLights(dt);   // 第 187 批：黑夜自动枪灯 / 车灯
  },
  /* 第 187 批：夜间氛围照明 —— 仅黑夜且战斗中启用 1 盏玩家枪灯 + 1 盏所乘载具前大灯（最多 2 盏聚光，手机端同样只此 2 盏） */
  _updateNightLights(dt) {
    const sc = this.scene, p = this.player, cam = this.camera;
    if (!sc || !p) return;
    const night = !!this._night && this.state === 'battle' && p.alive;
    if (!this._gunLight) {
      try {
        const gl = new THREE.SpotLight(0xfff3d8, 0, 28, 0.34, 0.55, 1.25);
        gl.visible = false; sc.add(gl);
        const gt = new THREE.Object3D(); sc.add(gt); gl.target = gt;
        this._gunLight = gl; this._gunLightTarget = gt;
      } catch (e) { return; }
    }
    if (this._gunLight.parent !== sc) { sc.add(this._gunLight); }
    if (this._gunLightTarget.parent !== sc) { sc.add(this._gunLightTarget); }
    const gunOn = night && !p.vehicle && cam;
    this._gunLight.visible = !!gunOn;
    if (gunOn) {
      cam.getWorldDirection(_e1);
      const fx = _e1.x, fy = _e1.y, fz = _e1.z;
      this._gunLight.position.set(cam.position.x + fx * 0.25, cam.position.y - 0.12 + fy * 0.25, cam.position.z + fz * 0.25);
      this._gunLightTarget.position.set(cam.position.x + fx * 14, cam.position.y + fy * 14, cam.position.z + fz * 14);
      this._gunLight.intensity = (G.S.settings.quality === 'low' || this.isTouch) ? 0.95 : 1.25;
    } else this._gunLight.intensity = 0;
    const v = p.vehicle;
    if (!this._vehLight) {
      try {
        const vl = new THREE.SpotLight(0xfff0c2, 0, 42, 0.52, 0.5, 1.2);
        vl.visible = false; sc.add(vl);
        const vt = new THREE.Object3D(); sc.add(vt); vl.target = vt;
        this._vehLight = vl; this._vehLightTarget = vt;
      } catch (e) { return; }
    }
    if (this._vehLight.parent !== sc) { sc.add(this._vehLight); }
    if (this._vehLightTarget.parent !== sc) { sc.add(this._vehLightTarget); }
    const vehOn = night && v && v.alive && v.def;
    this._vehLight.visible = !!vehOn;
    if (vehOn) {
      const def = v.def, fx = -Math.sin(v.yaw), fz = -Math.cos(v.yaw), r = (def.radius || 2) * 0.82;
      const fy0 = def.fly ? 0.15 : 1.15;
      this._vehLight.position.set(v.pos.x + fx * r, (v.pos.y || 0) + fy0, v.pos.z + fz * r);
      this._vehLightTarget.position.set(v.pos.x + fx * 22, (v.pos.y || 0) + (def.fly ? -1.8 : -0.35), v.pos.z + fz * 22);
      this._vehLight.intensity = this.isTouch ? 1.65 : 2.1;
    } else this._vehLight.intensity = 0;
  },

  /* 第 57 批：第三人称越肩机位统一解算（相机 + 瞄准方向共用，保证准星/弹道一致）
   * 从角色眼位向理想机位做 3D 扇形扫掠：背后墙体、右侧墙角、低门楣/连廊/掩体都会把相机收近并留出安全距离，
   * 不再只看中心线 2D 寻路（此前肩部 0.62m 偏移和屋顶高度完全没检查，靠墙会穿进墙里）。 */
  thirdCamBase() {
    const p = this.player;
    const ads = clamp(p.adsK || 0, 0, 1);
    const fwdX = -Math.sin(p.yaw), fwdZ = -Math.cos(p.yaw);
    const rightX = Math.cos(p.yaw), rightZ = -Math.sin(p.yaw);
    const distW = lerp(3.3, 2.2, ads), shoulder = lerp(0.62, 0.5, ads);
    const eyeY = p.pos.y + (p.eyeH || 1.56) + 0.06;
    const ax = p.pos.x, ay = eyeY, az = p.pos.z;
    let cx = ax - fwdX * distW + rightX * shoulder;
    let cy = ay + 0.42 - clamp(p._swimVis || 0, 0, 1) * 0.22;   // 第 190 批：游泳时第三人称机位略压低，贴近水面看划水动作
    let cz = az - fwdZ * distW + rightZ * shoulder;
    let frac = 1;
    const cols = this.map && this.map.colliders;
    if (cols && cols.length && G.camSweep) {
      const sw = G.camSweep(cols, { x: ax, y: ay, z: az }, { x: cx, y: cy, z: cz }, 0.26);
      cx = sw.x; cy = sw.y; cz = sw.z; frac = sw.frac;
    }
    if (cy < p.pos.y + 0.22) cy = p.pos.y + 0.22;   // 贴地 / 低机位不钻入地面
    if (p.swimming && this.map && this.map.waterY != null && cy < this.map.waterY + 0.36) cy = this.map.waterY + 0.36;   // 第 190 批：游泳相机不没入水面
    return { ax, ay, az, cx, cy, cz, eyeY, fwdX, fwdZ, rightX, rightZ, frac };
  },

  /* ---------------- 相机 ---------------- */
  updateCamera(dt) {
    const p = this.player, cam = this.camera;
    if (!p || !p.alive) return;
    if (p.vehicle) return;   // 第 15 批：驾驶载具时镜头由 updatePlayerVehicle 的追尾镜头接管
    if (this.subState === 'killcam') return;
    const third = !!G.S.settings.thirdPerson;
    const swm = clamp(p._swimVis || 0, 0, 1);   // 第 190 批：游泳镜头权重
    const baseFov = G.S.settings.fov || 76;
    const w = p.wdef, ads = p.adsK;
    // 第 7 批：ACOG / 高倍镜（含 AR、SMG、机枪等装 ACOG 后有效倍率 1.7~2×）全部进入清晰的瞄准镜视野，不再被枪模遮挡
    // 第 9 批：新倍镜（2x / 3x / 5x / 6x / 棱镜 / 热成像）同样进入清晰瞄准镜视野，并按其真实倍率缩放 FOV
    const _od = OPTICS[w.optic] || {};
    const _ovz = w.optic === '2x' ? 2.0 : w.optic === '3x' ? 3.0 : w.optic === '5x' ? 5.0 : w.optic === '6x' ? 6.0 : w.optic === 'lpv' ? 1.6 : w.optic === 'prism' ? 2.2 : w.optic === 'thermal' ? 3.2 : 0;
    const _effZoom = _ovz || w.zoom || 1;
    const scoped = ads > 0.50 && !w.melee && (!!_od.scoped || w.zoom >= 1.7 || w.optic === 'acog' || w.optic === 'sniper');
    let fov = baseFov;
    if (third) {
      if (ads > 0.01) fov = lerp(baseFov, baseFov * (scoped ? 0.62 : 0.8), ads);
    } else if (ads > 0.01) fov = lerp(baseFov, scoped ? baseFov / Math.max(1.7, _effZoom) : baseFov * 0.85, ads);
    if (!third && (p._slideVis || 0) > 0.01) fov += 3.2 * p._slideVis * (1 - ads * 0.6);   // 第 13 批：滑铲轻微广角冲刺感
    if (p.sprinting && ads < 0.5) fov += (third ? 3.6 : 4.6) * clamp((p.speedNow || 0) / 5.5, 0.3, 1) * (1 - ads * 0.8);   // 第 23 批：奔跑广角冲刺感
    let vaultRoll = 0;
    if (p.vaultT > 0) { const vk = 1 - clamp(p.vaultT / (p.vaultDur || 0.55), 0, 1); const vsw = Math.sin(vk * Math.PI); fov += vsw * 2.4; vaultRoll = vsw * 0.085; }   // 第 42 批：翻越镜头动感
    cam.fov = this.camSnap ? fov : lerp(cam.fov, fov, Math.min(1, dt * 15));
    if (this.camSnap) cam.fov = fov;
    cam.updateProjectionMatrix();
    p.bobT += dt * (p.speedNow > 0.5 && p.onGround ? p.speedNow * 1.9 : 0);
    const sh = this.shake;
    if (third) {
      // 第三人称越肩视角：后拉 + 右肩偏移，3D 扇形扫掠遇墙自动收近；视线始终指向准星方向
      const cb = this.thirdCamBase();
      const eyeY = cb.eyeY;
      const bobY = Math.sin(p.bobT * 2) * 0.02 * (p.speedNow > 0.5 && p.onGround ? 1 : 0) * (1 - ads * 0.8);
      const swimBobT = Math.sin((p._swimT || 0) * 1.7 + 0.4) * 0.024 * swm;
      const cx = cb.cx, cy = cb.cy + bobY + swimBobT, cz = cb.cz;
      // 相机贴到角色身上（近墙收近）时隐藏自身模型，避免看到模型内部/穿模；动画仍持续推进
      this._thirdCamClose = Math.hypot(cb.cx - cb.ax, cb.cy - cb.ay, cb.cz - cb.az) < 1.12;
      cam.position.set(
        cx + (sh > 0 ? rnd(-1, 1) * sh * 0.05 : 0),
        cy + (sh > 0 ? rnd(-1, 1) * sh * 0.04 : 0),
        cz + (sh > 0 ? rnd(-1, 1) * sh * 0.05 : 0)
      );
      const py = clamp(p.pitch + p.kick * 0.35, -1.35, 1.35), yw = p.yaw + p.kickYaw * 0.35;
      const tx = p.pos.x - Math.sin(yw) * Math.cos(py) * 32, ty = eyeY + Math.sin(py) * 32, tz = p.pos.z - Math.cos(yw) * Math.cos(py) * 32;
      cam.lookAt(tx, ty, tz);
    } else {
      this._thirdCamClose = false;
      const bobAmt = (p.speedNow > 0.5 && p.onGround ? 1 : 0) * (1 - ads * 0.85);
      const bobY = Math.sin(p.bobT * 2) * 0.035 * bobAmt, bobX = Math.cos(p.bobT) * 0.024 * bobAmt;
      const swimBob = Math.sin((p._swimT || 0) * 1.7 + 0.4) * 0.028 * swm;   // 第 190 批：游泳第一人称随划水轻微起伏
      cam.position.set(
        p.pos.x + Math.cos(p.yaw) * bobX + (sh > 0 ? rnd(-1, 1) * sh * 0.06 : 0),
        p.pos.y + (p.eyeH || 1.56) + 0.06 + bobY + swimBob - ((p.landT > 0) ? Math.sin((1 - p.landT / Math.max(0.05, p.landT0 || 0.2)) * Math.PI) * 0.11 : 0) + (sh > 0 ? rnd(-1, 1) * sh * 0.05 : 0),
        p.pos.z - Math.sin(p.yaw) * bobX + (sh > 0 ? rnd(-1, 1) * sh * 0.06 : 0)
      );
      if (p.swimming && this.map && this.map.waterY != null && cam.position.y < this.map.waterY + 0.14) cam.position.y = this.map.waterY + 0.14;   // 镜头始终在水面之上
      cam.rotation.set(clamp(p.pitch + p.kick, -1.45, 1.45), p.yaw + p.kickYaw, -0.065 * (p._slideVis || 0) - vaultRoll + Math.sin((p._swimT || 0) * 1.55) * 0.018 * swm);
    }
    this.camSnap = false;
    // 第 62 批：机械瞄具开镜不显示镜内准星/黑圈（即使高倍狙击枪装回机瞄，也只用机械瞄具本身瞄准）
    const ironSight = !w.optic || w.optic === 'iron';
    G.UI.setScope(!third && scoped && ads > 0.78 && !ironSight);   // 第三人称始终显示十字准心，不弹开镜黑圈
    this.syncViewmodel(dt, scoped);
  },
  syncViewmodel(dt, scoped) {
    const p = this.player, vm = this.viewRoot; if (!vm) return;
    const ads = p.adsK, w = p.wdef;
    const swm = clamp(p._swimVis || 0, 0, 1);   // 第 190 批：游泳收枪权重
    const third = !!G.S.settings.thirdPerson;
    if (third) {
      // 第三人称：隐藏第一人称枪模，显示玩家自身角色并播放持枪/行走/换弹/滑铲动作
      vm.visible = false;
      if (!p.mesh) p.ensureMesh();      // 第 13 批：直接设置第三人称（设置项 / 测试 / 第三人称死亡回放）时补建玩家角色模型
      if (p.mesh) {
        // 第 57 批：相机贴墙收近到角色身上时隐藏自身模型（避免镜头钻进后背/肩膀穿模），姿态动画仍继续推进
        const showM = !!p.alive && this.subState === 'playing' && !this._thirdCamClose;
        p.mesh.visible = showM;
        if (p.alive) p.animate(dt);
      }
      if (p.flash) p.flash.visible = false;
      if (this._nadeHand) this._nadeHand.visible = false;
      this.hideFpMed();   // 第 47 批：第三人称下同时隐藏打针手臂与针管手模（第三人称动作由角色模型播放）
      return;
    }
    if (p.mesh) p.mesh.visible = false;
    // 第 24 批：第一人称丢雷手模动画（蓄力握雷 → 引臂 → 前甩出手 → 收手）
    if (p._fpThrowT > 0) p._fpThrowT = Math.max(0, p._fpThrowT - dt);
    {
      const nh = this._nadeHand;
      if (nh) {
        const hold = !!this.input.grenadeHold, T = p._fpThrowT || 0;
        if ((hold || T > 0) && !p.swimming) {
          nh.visible = true;
          let px = 0.43, py = -0.27, pz = -0.52, rx = -0.5, ry = 0.42, rz = 0.62, bodyVis = true;
          if (hold) {
            const pulse = Math.sin(this.time * 9) * 0.012;
            py += pulse; rx -= 0.14; pz += 0.02; px += pulse * 0.6;
          } else {
            const k = 1 - clamp(T / 0.42, 0, 1);
            if (k < 0.32) { const u = k / 0.32; py -= u * 0.07; pz += u * 0.10; px -= u * 0.02; rx -= 0.14 + u * 0.55; rz += u * 0.22; }
            else if (k < 0.70) {
              const u = (k - 0.32) / 0.38, e = u * u * (3 - 2 * u);
              px = 0.41 - e * 0.30; py = -0.34 + e * 0.50; pz = -0.42 - e * 0.44;
              rx = -1.19 + e * 1.62; ry = 0.42 - e * 0.4; rz = 0.84 - e * 0.62;
              bodyVis = k < 0.54;
            } else {
              const u = clamp((k - 0.70) / 0.30, 0, 1);
              px = 0.11 + u * 0.26; py = 0.16 - u * 0.42; pz = -0.86 + u * 0.36; rx = 0.43 - u * 0.85; rz = 0.22 - u * 0.3; ry = 0.02 + u * 0.36; bodyVis = false;
            }
          }
          nh.position.set(px, py, pz); nh.rotation.set(rx, ry, rz);
          if (nh.userData.body) nh.userData.body.visible = bodyVis;
          if (nh.userData.cap) nh.userData.cap.visible = bodyVis;
          if (nh.userData.pin) nh.userData.pin.visible = bodyVis;
        } else if (nh.visible) nh.visible = false;
      }
    }
    // 第 31 批：第一人称打针 —— 左臂卷袖抬到镜头前 → 右手握针管从左下抬起 → 针头真的扎进上臂注射贴 → 推杆推药 → 拔针收回
    {
      const mh = this._medHand, ag = this._medArm;
      const sm = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
      if (p.medT > 0) {
        const mk = clamp(1 - p.medT / (p.medT0 || 1.45), 0, 1);
        const armUp = sm(clamp(mk / 0.17, 0, 1)) * (1 - sm(clamp((mk - 0.86) / 0.14, 0, 1)));
        if (ag) {
          ag.visible = armUp > 0.015;
          ag.position.set(-0.215, -0.190 - (1 - armUp) * 0.22, -0.545 + (1 - armUp) * 0.10);
          ag.rotation.set(-(1 - armUp) * 0.22, 0, -(1 - armUp) * 0.32);
          if (ag.userData.siteDot) ag.userData.siteDot.visible = mk > 0.335 && mk < 0.88;
        }
        if (mh) {
          mh.visible = mk > 0.025 && mk < 0.985;
          const bring = sm(clamp((mk - 0.05) / 0.22, 0, 1));
          const leave = 1 - sm(clamp((mk - 0.86) / 0.13, 0, 1));
          const tremble = (mk > 0.36 && mk < 0.80) ? Math.sin(this.time * 36) * 0.011 : 0;
          mh.rotation.set(lerp(-0.86, -0.18, bring), lerp(0.22, 1.06, bring), lerp(0.48, 0.26, bring) + tremble);
          // 针尖要扎入的位置 = 左臂上臂正面的注射贴（跟随左臂抬起动作）
          let sx = -0.215, sy = -0.190, sz = -0.455;
          if (ag) { _e1.set(0, 0, 0.088).applyEuler(ag.rotation).add(ag.position); sx = _e1.x; sy = _e1.y; sz = _e1.z; }
          // 针尖沿针轴方向离注射贴的“悬空距离”：>0 在皮肤外，<0 已扎入
          let out;
          if (mk < 0.05) out = 0.22;
          else if (mk < 0.30) out = lerp(0.15, 0.055, sm(clamp((mk - 0.05) / 0.25, 0, 1)));
          else if (mk < 0.345) { const j = (mk - 0.30) / 0.045; out = lerp(0.055, -0.014, j * j); }
          else if (mk < 0.82) out = -0.014 + Math.sin(this.time * 28) * 0.0012;
          else out = lerp(-0.014, 0.085, sm(clamp((mk - 0.82) / 0.055, 0, 1)));
          _e3.set(0, 0, -1).applyEuler(mh.rotation);          // 针轴方向（指向针尖）
          _e1.set(0, 0.0096, -0.1728).applyEuler(mh.rotation); // 针尖在 mh 局部（已含 0.48 缩放）
          mh.position.set(
            sx + _e3.x * out - _e1.x + (1 - bring) * 0.28,
            sy + _e3.y * out - _e1.y + (1 - bring) * -0.16,
            sz + _e3.z * out - _e1.z + (1 - bring) * -0.05
          );
          // 推注：0.40~0.78 推杆推进、药液同步缩短；注射时轻微手抖
          const push = sm(clamp((mk - 0.40) / 0.36, 0, 1));
          if (mh.userData.plunger) mh.userData.plunger.position.z = lerp(0.105, 0.022, push);
          if (mh.userData.rod) mh.userData.rod.position.z = lerp(0.075, 0.018, push);
          if (mh.userData.liquid) {
            const lq = mh.userData.liquid, sl = lerp(0.15, 0.028, push);
            lq.scale.z = sl; lq.position.z = -0.185 + sl / 2; lq.visible = push < 0.985;
          }
          if (push > 0.01 && push < 0.99) mh.position.y += Math.sin(this.time * 42) * 0.0018;
          if (mk > 0.86) mh.position.y -= (1 - leave) * 0.16;
        }
      } else {
        if (ag && ag.visible) ag.visible = false;
        if (mh && mh.visible) mh.visible = false;
      }
    }
    const moving = p.speedNow > 0.5 ? 1 : 0;
    const bobX = Math.cos(p.bobT) * 0.014 * moving * (1 - ads * 0.85);
    const bobY = Math.sin(p.bobT * 2) * 0.014 * moving * (1 - ads * 0.85);
    _e1.copy(vm.userData.basePos); _e1.lerp(vm.userData.adsPos, ads);
    // 第 12 批：删除旧的红点 / 全息 / 高倍镜额外偏移 —— adsPos 已由 buildViewmodel 按瞄具真实准点计算，准点精确落在相机中心轴
    if (p.stance === 'crouch') _e1.y -= 0.02;
    else if (p.stance === 'prone') _e1.y -= 0.045;
    // 换弹动作（三段）：低枪侧倾 → 拔/推弹匣（弹匣与左手同步运动、中段隐藏换新匣）→ 拉栓上膛震动
    let lower = 0, tiltZ = 0, tiltY = 0, magDrop = 0, boltKick = 0, relMagVis = true;
    // 第 13 批：第一人称滑铲 —— 枪模压低 3.5cm 并侧倾 0.16rad，配合 eyeH 下沉（镜头高度由 updateStanceVis 压低 0.44m）
    const slv = clamp(p._slideVis || 0, 0, 1);
    if (slv > 0.001) { _e1.y -= slv * 0.03; _e1.x += slv * 0.018; lower += slv * 0.035; tiltZ += slv * 0.16; }
    // 第 190 批：游泳第一人称收枪 —— 枪模下压侧收并淡出隐藏，双手划水视野不受遮挡
    if (swm > 0.001) { _e1.y -= swm * 0.10; _e1.x += swm * 0.06; lower += swm * 0.55; tiltZ += swm * 0.45; tiltY += swm * 0.22; }
    if (p.switchT > 0) lower = Math.sin(clamp(1 - p.switchT / 0.34, 0, 1) * Math.PI) * 0.17;
    if (p.reloading) {
      const k = clamp(1 - p.reloadT / (p.reloadT0 || 1), 0, 1);
      const sw = Math.sin(k * Math.PI);
      lower = sw * 0.17;
      tiltZ = sw * 0.62; tiltY = sw * 0.28;
      if (k >= 0.1 && k < 0.38) magDrop = (k - 0.1) / 0.28;
      else if (k >= 0.38 && k < 0.6) relMagVis = false;
      else if (k >= 0.6 && k < 0.86) magDrop = 1 - (k - 0.6) / 0.26;
      else magDrop = 0;
      if (k > 0.84) boltKick = Math.sin(clamp((k - 0.84) / 0.16, 0, 1) * Math.PI);
    }
    // 第 24 批：握雷蓄力 / 投掷时枪模下压侧倾，避免挡住手雷手模
    {
      const ng = this.input.grenadeHold ? 1 : ((p._fpThrowT || 0) > 0 ? Math.sin(clamp(1 - (p._fpThrowT || 0) / 0.42, 0, 1) * Math.PI) : 0);
      if (ng > 0.001) { lower += ng * 0.075; tiltZ += ng * 0.30; tiltY += ng * 0.10; }
    }
    // 第 29 批：打针时枪模下压侧倾，给注射手模让出视野
    if (p.medT > 0) {
      const mk = 1 - clamp(p.medT / (p.medT0 || 1.45), 0, 1);
      const mUp = Math.sin(clamp(mk / 0.18, 0, 1) * Math.PI * 0.5) * Math.min(1, Math.max(0, (1 - mk) / 0.16));
      lower += mUp * 0.19; tiltZ += mUp * 0.58; tiltY += mUp * 0.24;
    }
    // 第 42 批：翻越时第一人称枪模随身体前倾下压，避免遮挡跨越视野
    if (p.vaultT > 0) {
      const vk = 1 - clamp(p.vaultT / (p.vaultDur || 0.55), 0, 1);
      const vsw = Math.sin(vk * Math.PI);
      lower += vsw * 0.085; tiltZ += vsw * 0.42; tiltY += vsw * 0.20;
    }
    // 第 55 批：第一人称两套冲刺动作（与第三人称共用 p._sprintStyle；每次开始冲刺单手举枪 ↔ 双手拿枪交替）
    {
      const _wantSpF = (p.sprinting && p.speedNow > 1.4 && p.slideT <= 0 && p.stance === 'stand' && (p._stVis || 0) < 0.35) ? 1 : 0;
      p._sprintVis = lerp(p._sprintVis || 0, _wantSpF, Math.min(1, dt * 8));
      p._sprintStyVis = lerp(p._sprintStyVis || 0, (p._sprintStyle === 1 ? 1 : 0), Math.min(1, dt * 9));
      let _sf = clamp(p._sprintVis || 0, 0, 1);
      if (p.reloading || p.medT > 0 || p.vaultT > 0 || p.slideT > 0 || p.switchT > 0 || (p._fpThrowT || 0) > 0 || this.input.grenadeHold) _sf = 0;
      const _s1 = clamp(p._sprintStyVis || 0, 0, 1);
      vm.userData._spOne = _sf * (1 - _s1); vm.userData._spTwo = _sf * _s1;
    }
    const _oneF = vm.userData._spOne || 0, _twoF = vm.userData._spTwo || 0;
    let _spX = 0, _spY = 0, _spZ = 0, _spRX = 0, _spRY = 0, _spRZ = 0;
    const _SP_UP75 = Math.PI * 75 / 180;   // 第 61 批：单手举枪枪口朝上 75°（≈1.309 rad）
    if (_oneF > 0.001) {
      // 0 单手举枪：右手在右上方把枪举起、枪口朝上 75°，左手完全放下不露出
      const wv = Math.sin(p.bobT * 2) * 0.020;
      _spX += _oneF * 0.095; _spY += _oneF * (0.015 + wv); _spZ += _oneF * 0.03;
      _spRX += _oneF * _SP_UP75; _spRY += _oneF * 0.06; _spRZ += _oneF * 0.14;
    }
    if (_twoF > 0.001) {
      // 1 双手拿枪：第 61 批恢复原先的奔跑持枪动作——枪压低在右腰前，随跑步上下起伏，不再横抱胸前
      const wv = Math.sin(p.bobT * 2 + 0.8) * 0.016;
      _spX += _twoF * -0.045; _spY += _twoF * (-0.075 + wv); _spZ += _twoF * 0.04;
      _spRX += _twoF * -0.14; _spRY += _twoF * 0.12; _spRZ += _twoF * 0.22;
    }
    vm.userData._spOff = { x: _spX, y: _spY, z: _spZ, rx: _spRX, ry: _spRY, rz: _spRZ };
    vm.position.set(_e1.x + bobX - tiltY * 0.1 + _spX, _e1.y - lower + bobY - Math.abs(p.kick) * 0.28 + boltKick * 0.025 + _spY, _e1.z + p.kick * 2.2 + boltKick * 0.05 + _spZ);
    vm.rotation.set(p.kick * 3.0 - tiltY * 0.4 + boltKick * 0.12 + _spRX, tiltY * 0.45 + _spRY, tiltZ + _spRZ);
    // 弹匣 & 左手动作
    const gMag = vm.userData.mag;
    if (gMag) {
      const my = vm.userData.magY || 0, mz = vm.userData.magZ || 0, mr = vm.userData.magRX || 0;
      gMag.position.y = my - magDrop * 0.3;
      gMag.position.z = mz + magDrop * 0.1;
      gMag.rotation.x = mr + magDrop * 0.55;
      gMag.visible = !p.reloading || relMagVis;
    }
    const hL = vm.userData.handL;
    if (hL) {
      const _hLX = vm.userData.handLX != null ? vm.userData.handLX : -0.12;
      // 第 175 批：左手支点由枪型 supportGrip 决定（护木/前握把/手枪双手托握）；换弹时手随持枪下移并略向下收，不反向抬高
      const _rsw = p.reloading ? Math.sin(clamp(1 - p.reloadT / (p.reloadT0 || 1), 0, 1) * Math.PI) : 0;
      const _relY = p.reloading ? -(magDrop * 0.075 + _rsw * 0.030) : 0;
      const _relZ = p.reloading ? (magDrop * 0.14 + _rsw * 0.015) : 0;
      hL.position.x = _hLX - _oneF * 0.10;
      hL.position.y = (vm.userData.handLY != null ? vm.userData.handLY : -0.13) + _relY - _oneF * 0.12;
      hL.position.z = (vm.userData.handLZ != null ? vm.userData.handLZ : 0.1) + _relZ - _oneF * 0.12;
      const _hlStyle = vm.userData.handLStyle || 'fore';
      hL.visible = _hlStyle !== 'none' && _oneF < 0.55;   // 双手拿枪时左手贴在护木/握把支点；单手冲刺切到专用自由左手
    }
    // 第 195 批：单手战术冲刺 —— 左手放出来（专用半握拳自由手 + 小臂前半截，无肘部/上臂），摆在枪身左侧靠前位置，随步伐小幅摆动
    const sArm = vm.userData.sprintArmL;
    if (sArm) {
      const _hlStyleS = vm.userData.handLStyle || 'fore';
      const _showSA = _hlStyleS !== 'none' && _oneF >= 0.55;
      if (sArm.visible !== _showSA) sArm.visible = _showSA;
      if (_showSA) {
        const _sw = Math.sin((p.bobT || 0) * 2 + 0.85);
        const _saIn = clamp((_oneF - 0.55) / 0.45, 0, 1);   // 切入单手冲刺时左手从画面下缘抬起，避免突兀闪现
        // 相机空间目标（vm 挂在相机下，vm.position 即相机空间）：手掌位于枪身左侧偏下、尽量贴近枪侧
        const _px = 0.150 + _sw * 0.010 + (1 - _saIn) * 0.030;
        const _py = -0.195 + _sw * 0.020 - (1 - _saIn) * 0.200;
        const _pz = -0.50 - _sw * 0.008;
        const _iq = vm.userData._spQInv || (vm.userData._spQInv = new THREE.Quaternion());
        const _tv = vm.userData._spV || (vm.userData._spV = new THREE.Vector3());
        _iq.copy(vm.quaternion).invert();
        _tv.set(_px, _py, _pz).sub(vm.position).applyQuaternion(_iq);
        sArm.position.copy(_tv);
        // 手背朝向镜头、拇指略朝内侧枪身，随手部摆动轻微转腕
        const _qDes = vm.userData._spQDes || (vm.userData._spQDes = new THREE.Quaternion());
        const _eul = vm.userData._spEul || (vm.userData._spEul = new THREE.Euler());
        _eul.set(-0.12 + _sw * 0.035, 0.28 + _sw * 0.045, -0.22 + _sw * 0.045);
        _qDes.setFromEuler(_eul);
        sArm.quaternion.copy(_iq).multiply(_qDes);
      }
    }
    if (p.swingT > 0 && w.melee) {
      const k = 1 - clamp(p.swingT / 0.28, 0, 1);
      vm.rotation.y = -Math.sin(k * Math.PI) * 0.95; vm.rotation.z = Math.sin(k * Math.PI) * 0.55;
      vm.position.z -= Math.sin(k * Math.PI) * 0.24;
    }
    // 第 56 批：修复枪械模型穿墙（第一人称）—— 视线前方 / 右侧贴近墙体或掩体时，枪模按距离平滑下压、收向胸前，枪管不再插进墙里
    if (!w.melee && this.map && this.map.colliders && !this._wallTuckOff && this.subState === 'playing') {
      const cp = this.camera.position;
      p._wallRayT = (p._wallRayT || 0) - dt;
      if (p._wallRayT <= 0) {
        p._wallRayT = 0.055;   // 第 56 批：约 18Hz 更新墙体距离采样，降低每帧射线开销
        const _cp = Math.cos(p.pitch);
        const fx = -Math.sin(p.yaw) * _cp, fy = Math.sin(p.pitch), fz = -Math.cos(p.yaw) * _cp;
        const hitF = G.rayWorld(this.map.colliders, { x: cp.x, y: cp.y, z: cp.z }, { x: fx, y: fy, z: fz }, 1.7);
        let bk = hitF ? clamp((1.7 - hitF.t) / 0.85, 0, 1) : 0;
        const rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw);
        const hitR = G.rayWorld(this.map.colliders, { x: cp.x, y: cp.y - 0.1, z: cp.z }, { x: rx, y: 0, z: rz }, 0.5);
        if (hitR) bk = Math.max(bk, clamp((0.5 - hitR.t) / 0.3, 0, 1) * 0.7);
        p._wallBlockTgt = bk;
      }
      p._wallBlockVis = lerp(p._wallBlockVis || 0, p._wallBlockTgt || 0, Math.min(1, dt * 12));
      const wb = clamp(p._wallBlockVis || 0, 0, 1);
      if (wb > 0.01) {
        vm.position.y -= wb * 0.13;
        vm.position.z += wb * 0.37;
        vm.position.x -= wb * 0.04;
        vm.rotation.x -= wb * 1.42;
        vm.rotation.z += wb * 0.20;
      }
    } else if (p._wallBlockVis) { p._wallBlockVis = 0; p._wallBlockTgt = 0; p._wallRayT = 0; }
    const f = vm.userData.flash;
    if (f) {
      const show = (this.time - p.lastFireT) < 0.05 && p.mag >= 0 && !p.reloading;
      f.material.opacity = show ? 1 : 0;
      if (show) { f.material.rotation = (this.time * 131) % TAU; f.scale.setScalar(0.32 + (this.time * 57 % 1) * 0.3); }
    }
    // 第 62 批：机械瞄具（含高倍狙击枪装回机瞄）开镜保持枪模可见，仅靠机械瞄具瞄准
    const _ironVm = !w.optic || w.optic === 'iron';
    vm.visible = !(scoped && ads > 0.78 && !_ironVm) && swm <= 0.55;   // 第 190 批：游泳超过半程彻底隐藏第一人称枪模
  },

  /* ---------------- 人机目标（导航） ---------------- */
  /* ============ 大战场模式：三方混战 + 智能拾取 ============ */
  gunScore(w) {
    if (!w || w.melee) return 0;
    const burst = w.pellets || 1, dmg = w.dmg || 0, rpm = Math.min(w.rpm || 300, 1100);
    const dps = dmg * burst * rpm / 60;
    const rangeK = w.cls === '狙击枪' ? 1.45 : (w.cls === '射手步枪' ? 1.15 : 1);
    const burstTerm = w.cls === '狙击枪' ? dmg * 1.5 : (w.cls === '霰弹枪' ? dmg * burst * 0.45 : dmg * 0.9);
    const rar = { common: 1, rare: 1.28, epic: 1.6, legend: 2 }[w.rarity] || 1;
    return (dps * rangeK + burstTerm) * rar;
  },
  randOpenSpot() {
    const nav = this.map.nav, sp = this.map.spawns.a.concat(this.map.spawns.b);
    for (let k = 0; k < 80; k++) {
      const i = rndInt(3, nav.gw - 4), j = rndInt(3, nav.gw - 4);
      if (nav.open(i, j) && nav.open(i + 1, j) && nav.open(i - 1, j) && nav.open(i, j + 1) && nav.open(i, j - 1)) {
        const w = nav.toWorld(i, j);
        let ok = true;
        for (const q of sp) if (dist2(w.x, w.z, q.x, q.z) < 49) { ok = false; break; }
        if (ok) return w;
      }
    }
    return nav.nearestOpen(rnd(-nav.half * 0.5, nav.half * 0.5), rnd(-nav.half * 0.5, nav.half * 0.5));
  },
  lootColor(kind) { return { weapon: 0xffc94a, armor: 0x4fb6ff, medkit: 0x5fe08a, ammo: 0xc8d2dc, lethal: 0xff8a3c, tactical: 0xb98cff }[kind] || 0xffffff; },
  initLoot() {
    this.loots = [];
    const armorMode = this.mode === 'armor';
    const kinds = ['weapon', 'armor', 'weapon', 'medkit', 'ammo', 'weapon', 'lethal', 'weapon', 'tactical', 'armor'];
    const gunPool = WEAPONS.filter(w => w.cls !== '近战' && w.cls !== '手枪' && w.cls !== '火箭筒').map(w => w.id);
    const nL = armorMode ? 36 : 28;
    for (let i = 0; i < nL; i++) { const kind = kinds[i % kinds.length]; const p = this.randOpenSpot(); this.addLoot(kind, p.x, p.z, kind === 'weapon' ? choice(gunPool) : null); }
    // 第 15 批：装甲模式额外投放 8 把随机火箭筒（玩家与人机都能捡来反载具）
    if (armorMode) {
      const rpPool = WEAPONS.filter(w => w.cls === '火箭筒').map(w => w.id);
      for (let i = 0; i < 8; i++) { const p = this.randOpenSpot(); this.addLoot('weapon', p.x, p.z, choice(rpPool)); }
    }
  },
  addLoot(kind, x, z, wid) {
    if (!this.loots) this.loots = [];
    const col = this.lootColor(kind);
    const grp = new THREE.Group();
    /* 第 127 批：武器掉落不再放黑色方块底座（已有枪械模型）；其它补给（护甲/医疗/弹药等）仍保留自身方块外形 */
    if (kind !== 'weapon') {
      const base = new THREE.Mesh(UNIT_BOX, mat({ armor: 0x1f2a36, medkit: 0x1f3026, ammo: 0x262b31, lethal: 0x342318, tactical: 0x2a2236 }[kind] || 0x262b31));
      base.scale.set(0.62, 0.3, 0.62); base.position.y = 0.18; grp.add(base);
    }
    const glow = new THREE.Mesh(UNIT_SPH, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.9 }));
    glow.scale.setScalar(0.19); glow.position.y = 0.62; grp.add(glow);
    const gy = (kind === 'weapon' ? 0.98 : 0.62);
    const lOptic = kind === 'weapon' && wid && WMAP[wid] ? G.rollOptic(wid) : 'iron';
    const lSkin = kind === 'weapon' && wid && WMAP[wid] ? G.randomGunSkin(wid) : null;   // 第 16 批：掉落武器同样随机皮肤
    if (kind === 'weapon' && wid && WMAP[wid]) {
      try {
        const gm = buildGun(wid, lSkin, lOptic);
        gm.position.y = 0.56; gm.rotation.set(0.25, 0.6, 0); gm.scale.multiplyScalar(0.85);
        // 第 19 批：地面掉落武器属于纯装饰物 → 烘成单网格顶点色模型（1 次 draw call，原 5~8 次）
        let shown = null;
        try {
          shown = buildOperatorLOD(gm);
          shown.position.copy(gm.position); shown.rotation.copy(gm.rotation); shown.scale.copy(gm.scale);
          shown.visible = true;
        } catch (e2) { shown = gm; }
        grp.add(shown); glow.position.y = gy;
      } catch (e) { glow.position.y = 0.62; }
    }
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.8, 22), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; grp.add(ring);
    grp.position.set(x, 0, z); this.fxGroup.add(grp);
    const lt = { kind, x, z, wid: kind === 'weapon' ? wid : null, atts: kind === 'weapon' ? G.rollAtts(wid, rndInt(1, 2)) : [], optic: lOptic, skin: lSkin, grp, glow, ring, col, gy, t: rnd(0, 6), alive: true };
    this.loots.push(lt); return lt;
  },
  removeLoot(lt) { lt.alive = false; if (lt.grp) this.fxGroup.remove(lt.grp); const i = this.loots.indexOf(lt); if (i >= 0) this.loots.splice(i, 1); },
  lootUseful(a, lt) {
    if (!lt.alive) return false;
    if (lt.kind === 'weapon') { const w = WMAP[lt.wid]; if (!w) return false; const nv = this.gunScore(w); if (a.isPlayer) { const s0 = this.gunScore(a.defForSlot(0)), s1 = this.gunScore(a.defForSlot(1)); return nv > Math.min(s0, s1) * 1.02; } return nv > this.gunScore(a.wdef) * 1.04; }
    if (lt.kind === 'armor') return a.hp < a.maxHp;
    if (lt.kind === 'medkit') return a.hp < a.maxHp * 0.82;
    if (lt.kind === 'ammo') { if (a.isPlayer) return a.slotStates.some((st, i) => { const d = a.defForSlot(i); return d && !d.melee && (st.mag < d.mag * 0.65 || st.res < d.res * 0.5); }); return a.mag < a.wdef.mag * 0.65 || a.res < a.wdef.res * 0.5; }
    if (lt.kind === 'lethal') return a.lethalCd > 1.5;
    if (lt.kind === 'tactical') return a.tacCd > 1.5;
    return false;
  },
  applyLoot(a, lt, manual) {
    if (!lt || !lt.alive) return false;
    if (!manual && !this.lootUseful(a, lt)) return false;
    const k = lt.kind, w = lt.wid ? WMAP[lt.wid] : null;
    if (a.isPlayer) {
      if (k === 'weapon') {
        if (!w) return false;
        if (this.mode === 'gg') { if (manual && G.UI && G.UI.toast) G.UI.toast('⛔ 军备竞赛统一武器规则，不能拾取更换'); return false; }
        if (this.mode === 'roulette') { if (manual && G.UI && G.UI.toast) G.UI.toast('🎡 轮盘大乱斗统一武器规则，不能拾取更换'); return false; }
        if (this.mode === 'sniper' && w.cls !== '狙击枪' && w.cls !== '射手步枪') { if (manual && G.UI && G.UI.toast) G.UI.toast('⛔ 狙击对决仅可拾取狙击枪 / 射手步枪'); return false; }
        if (this.mode === 'pistol' && w.cls !== '手枪') { if (manual && G.UI && G.UI.toast) G.UI.toast('🔫 手枪对决仅可拾取手枪'); return false; }   // 第 88 批
        if (this.mode === 'shotgun' && w.cls !== '霰弹枪') { if (manual && G.UI && G.UI.toast) G.UI.toast('🔫 霰弹对决仅可拾取霰弹枪'); return false; }   // 第 94 批
        const s0 = this.gunScore(a.defForSlot(0)), s1 = this.gunScore(a.defForSlot(1)), nv = this.gunScore(w);
        let idx = -1;
        if (manual) idx = (a.slot === 1) ? 1 : 0;   // 第 43 批：手动 F 任意拾起更换
        else { if (nv > s0) idx = 0; else if (nv > s1) idx = 1; }
        if (idx < 0) return false;
        const atts = lt.atts && lt.atts.length ? lt.atts : G.rollAtts(lt.wid, 1);
        a.syncSlot();
        if (a.takePickedWeapon) a.takePickedWeapon(idx, lt.wid, atts, lt.optic);
        else { a.equipSlot(idx, lt.wid, atts, lt.optic); if (a.pickedSlots) a.pickedSlots[idx] = true; if (a.slot !== idx) { a.applySlot(idx); this.buildViewmodel(); } }
        const tr = G.weaponTrait(w);
        sfx('reload'); if (G.voiceSay) G.voiceSay(6, 'cheer');
        if (G.UI && G.UI.toast) G.UI.toast((manual ? '🔫 F 拾起更换：' : '🔫 智能拾取：') + w.name + (a.slotW && a.slotW[idx] && a.slotW[idx].attName ? ' [' + a.slotW[idx].attName + ']' : '') + ' · ✦' + tr.name + '（' + tr.desc + '）→ ' + (idx === 0 ? '主武器' : '副武器') + ' · 弹药补满 · 阵亡后恢复原武器');
      } else if (k === 'armor') { a.hp = Math.min(a.maxHp, a.hp + 25); sfx('ui'); G.UI.toast('🛡 智能拾取：防弹插板 · 回复 25 生命'); }
      else if (k === 'medkit') { a.hp = Math.min(a.maxHp, a.hp + 50); sfx('ui'); G.UI.toast('💉 智能拾取：急救包 · 生命 +50'); }
      else if (k === 'ammo') { a.slotStates.forEach((st, i) => { const d = a.defForSlot(i); if (d && !d.melee) { st.mag = d.mag; st.res = d.res; } }); a.applySlot(a.slot); sfx('reload'); G.UI.toast('📦 智能拾取：弹药箱 · 全部武器弹药补满'); }
      else if (k === 'lethal') { a.lethalCd = 0; sfx('ui'); G.UI.toast('💣 智能拾取：手雷补给已就绪（G 投掷）'); }
      else if (k === 'tactical') { a.tacCd = 0; sfx('ui'); G.UI.toast('🧪 智能拾取：战术装备补给已就绪（Q 投掷）'); }
    } else {
      if (k === 'weapon') { a.setWeapon(lt.wid, lt.atts, lt.optic); a._pickedWeapon = true; if (Math.random() < 0.5) this.queueChat(a, 'cheer', rnd(0.1, 0.6)); }
      else if (k === 'armor') { a.hp = Math.min(a.maxHp, a.hp + 25); }
      else if (k === 'medkit') { a.hp = Math.min(a.maxHp, a.hp + 50); }
      else if (k === 'ammo') { a.mag = a.wdef.mag; a.res = a.wdef.res; if (a.slotStates) a.slotStates.forEach((st, i) => { const d = a.defForSlot(i); if (d && !d.melee) { st.mag = d.mag; st.res = d.res; } }); }
      else if (k === 'lethal') { a.lethalCd = 0; if (a.isBot) { a.lethalKind = choice(LETHALS).id; a.tacticalKind = choice(TACTICALS).id; } }
      else if (k === 'tactical') a.tacCd = 0;
      if (Math.random() < 0.6) FX.burst(lt.x, 0.6, lt.z, 8, lt.col, 4, 0.06, 0.3, { up: 0.5 });
    }
    return true;
  },
  updateWar(dt) {
    if (this.mode === 'war') this.updateWarZones(dt);
    if (!this.loots) this.loots = [];
    const p = this.player;
    for (const lt of this.loots) {
      lt.t += dt;
      lt.grp.rotation.y += dt * 1.2;
      lt.glow.position.y = lt.gy + Math.sin(lt.t * 3 + lt.x) * 0.08;
      const k = 1 + (lt.t % 1.3) * 0.55; lt.ring.scale.set(k, k, 1); lt.ring.material.opacity = Math.max(0.06, 0.6 - (lt.t % 1.3) * 0.4);
    }
    // 玩家：走近即智能拾取（只捡对自己更有用的东西）
    if (p && p.alive && !this.playerLocked) {
      for (const lt of this.loots.slice()) { if (lt.alive && dist2(p.pos.x, p.pos.z, lt.x, lt.z) < 2.1) { if (this.applyLoot(p, lt)) { this.removeLoot(lt); break; } } }
    }
    // 人机：定期扫描附近有用战利品并智能前往拾取
    for (const a of this.actors) {
      if (!a.isBot || !a.alive) continue;
      if (this.time >= (a.lootCheckT || 0)) {
        a.lootCheckT = this.time + rnd(0.5, 0.9);
        let bl = null, bd = 26;
        for (const lt of this.loots) { if (!lt.alive || !this.lootUseful(a, lt)) continue; if (this.inEnemyHome(a.team, lt.x, lt.z, 1.0)) continue; const d = Math.sqrt(dist2(a.pos.x, a.pos.z, lt.x, lt.z)); if (d < bd) { bd = d; bl = lt; } }
        a.lootTarget = bl;
      }
      const lt = a.lootTarget;
      if (lt && lt.alive && dist2(a.pos.x, a.pos.z, lt.x, lt.z) < 1.9) { if (this.applyLoot(a, lt)) { this.removeLoot(lt); a.lastLootT = this.time; } a.lootTarget = null; }
    }
    // 持续补充战利品，保持战场约 28 个
    this.lootRespawnT = (this.lootRespawnT == null ? 2.5 : this.lootRespawnT) - dt;
    if (this.lootRespawnT <= 0) {
      this.lootRespawnT = 2.4;
      for (let n = 0; n < 2 && this.loots.length < (this.mode === 'armor' ? 42 : 28); n++) {
        const kind = choice(['weapon', 'weapon', 'weapon', 'armor', 'medkit', 'ammo', 'lethal', 'tactical']);
        const pt = this.randOpenSpot();
        this.addLoot(kind, pt.x, pt.z, kind === 'weapon' ? choice(WEAPONS.filter(w => w.cls !== '近战' && w.cls !== '手枪')).id : null);
      }
    }
  },
  /* ============ 创新玩法①：脉冲扫描（X / 扫描按钮，冷却 28s） ============ */
  useScan(silent) {
    const p = this.player; if (!p || !p.alive || this.playerLocked) return false;
    if (p.medT > 0) { if (!silent) G.UI.toast('💉 正在注射治疗，完成后才能使用扫描'); return false; }
    if (this.noSkills) { if (!silent) G.UI.toast('⛔ 本模式已禁用全部技能'); return false; }
    if (p.scanCd > 0) { if (!silent) G.UI.toast('📡 脉冲扫描冷却中：' + Math.ceil(p.scanCd) + ' 秒'); return false; }
    if (p.scanT > 0) return false;
    p.scanCd = 40; p.scanT = 7;
    FX.burst(p.pos.x, 0.6, p.pos.z, 30, 0x4fd8ff, 12, 0.05, 0.7, { up: 0.12 });
    sfx('uitwo'); sfx('skill'); this.shake = Math.max(this.shake, 0.12);
    if (G.voiceSay) G.voiceSay(6, 'spot');
    if (!silent) {
      if (this.ffa) G.UI.toast('📡 脉冲扫描：全部敌人位置已标记在小地图（7 秒）');
      else { const n = this.actors.filter(a => a.alive && this.isEnemy(p, a)).length; G.UI.toast('📡 脉冲扫描：已标记 ' + n + ' 名敌人（7 秒）'); }
      if (G.UI && G.UI.actionCard) G.UI.actionCard(p, '主动技能', '脉冲扫描');
    }
    return true;
  },
  /* ============ 创新玩法②：战场空投补给（所有常规模式，约 40s 一次） ============ */
  updateAirdrop(dt) {
    if (this.frozenAI && this.subState !== 'playing') { /* 仍在倒计时也计时不影响 */ }
    if (!this.airdrop) {
      this.nextAirdropT -= dt;
      if (this.nextAirdropT <= 0) this.spawnAirdrop();
      return;
    }
    const ad = this.airdrop; ad.life -= dt; ad.t += dt;
    if (ad.grp) {
      ad.grp.rotation.y += dt * 1.4;
      ad.grp.position.y = 0.25 + Math.sin(this.time * 3.2) * 0.12;
      if (ad.beam) ad.beam.material.opacity = 0.16 + 0.08 * Math.sin(this.time * 6);
      if (ad.ring) { const k = 1 + (ad.t % 1.2) * 1.6; ad.ring.scale.set(k, k, 1); ad.ring.material.opacity = Math.max(0, 0.85 - (ad.t % 1.2) * 0.65); }
    }
    for (const a of this.actors) {
      if (!a.alive) continue;
      if (dist2(a.pos.x, a.pos.z, ad.x, ad.z) < 2.1) { this.takeAirdrop(a, ad); break; }
    }
    if (this.airdrop && ad.life <= 0) {
      this.fxGroup.remove(ad.grp);
      this.airdrop = null; this.nextAirdropT = rnd(38, 55);
      G.UI.toast('📦 空投补给已过期撤离');
    }
  },
  spawnAirdrop() {
    const map = this.map, hs = map.hpSpots || [];
    if (!hs.length) { this.nextAirdropT = 30; return; }
    // 选离所有存活者最远的热点之一（随机取 3 个候选取最优），避免空投砸在脸上
    let best = null, bestD = -1;
    for (let k = 0; k < 3; k++) {
      const sp = hs[rndInt(0, hs.length - 1)];
      let md = 1e9;
      for (const a of this.actors) if (a.alive) md = Math.min(md, Math.sqrt(dist2(a.pos.x, a.pos.z, sp.x, sp.z)));
      if (md > bestD) { bestD = md; best = sp; }
    }
    const x = best.x + rnd(-1.2, 1.2), z = best.z + rnd(-1.2, 1.2);
    const warCrate = this.mode === 'war';   // 第 128 批：大战场空投升级为武器箱（金红配色）
    const grp = new THREE.Group();
    const body = new THREE.Mesh(UNIT_BOX, mat(warCrate ? 0xe0b33c : 0xd9a23a)); body.scale.set(1.15, 0.85, 1.15); body.position.y = 0.45; grp.add(body);
    const band = new THREE.Mesh(UNIT_BOX, mat(warCrate ? 0x9a2a1e : 0x2b2f33)); band.scale.set(1.2, 0.2, 1.2); band.position.y = 0.5; grp.add(band);
    const band2 = new THREE.Mesh(UNIT_BOX, mat(warCrate ? 0x9a2a1e : 0x2b2f33)); band2.scale.set(0.2, 0.88, 1.2); band2.position.y = 0.45; grp.add(band2);
    const lamp = new THREE.Mesh(UNIT_SPH, new THREE.MeshBasicMaterial({ color: 0x7ff0ff })); lamp.scale.setScalar(0.22); lamp.position.y = 1.05; grp.add(lamp);
    grp.position.set(x, 0.25, z);
    this.fxGroup.add(grp);
    const beam = new THREE.Mesh(UNIT_CYL, new THREE.MeshBasicMaterial({ color: 0x5fd6ff, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide }));
    beam.scale.set(1.1, 24, 1.1); beam.position.set(x, 12, z); this.fxGroup.add(beam);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xffd24a, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false });
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.95, 30), ringMat); ring.rotation.x = -Math.PI / 2; ring.position.set(x, 0.07, z); this.fxGroup.add(ring);
    this.airdrop = { x, z, t: 0, life: 38, grp, beam, ring, name: best.name, war: warCrate };
    G.UI.toast(warCrate ? '📦 空投武器箱降落于 ' + best.name + ' 附近！争夺强力武器 + 火箭筒 + 补满弹药 +80 分' : '📦 空投补给降落于 ' + best.name + ' 附近！抢先拾取可回血补弹 +60 分');
    sfx('uitwo');
  },
  takeAirdrop(a, ad) {
    this.fxGroup.remove(ad.grp); if (ad.beam) this.fxGroup.remove(ad.beam); if (ad.ring) this.fxGroup.remove(ad.ring);
    this.airdrop = null; this.nextAirdropT = rnd(40, 58);
    FX.burst(ad.x, 1.0, ad.z, 24, 0xffd24a, 8, 0.08, 0.5, { up: 0.9 });
    const warCrate = this.mode === 'war' && this.ms && this.ms.warScores && ad && ad.war;
    const CRATE_POOL = ['m249', 'groza', 'mk14', 'awm', 'barrett', 'rpg7', 'at4'];
    if (a.isPlayer) {
      let gotName = '';
      if (warCrate) {
        // 第 128 批：大战场空投武器箱 —— 替换较差槽位为随机强力武器 / 火箭筒，并补满全部弹药
        const wid = choice(CRATE_POOL), w = WMAP[wid];
        if (w) {
          const s0 = this.gunScore(a.defForSlot(0)), s1 = this.gunScore(a.defForSlot(1));
          const idx = s0 <= s1 ? 0 : 1;
          if (a.syncSlot) a.syncSlot();
          if (a.takePickedWeapon) a.takePickedWeapon(idx, wid, [], 'iron');
          else { a.equipSlot(idx, wid, [], 'iron'); if (a.pickedSlots) a.pickedSlots[idx] = true; if (a.slot !== idx) a.applySlot(idx); }
          gotName = w.name;
        }
      }
      a.hp = Math.min(a.maxHp, a.hp + 55);
      a.slotStates.forEach((st, i) => { const d = a.defForSlot(i); if (d && !d.melee) { st.mag = d.mag; st.res = d.res; } });
      const cur = a.slotStates[a.slot]; if (cur && a.wdef && !a.wdef.melee) { a.mag = cur.mag; a.res = cur.res; }
      if (this.buildViewmodel) this.buildViewmodel();
      a.lethalCd = 0; a.tacCd = 0;
      if (warCrate) {
        this.ms.warScores[0] = (this.ms.warScores[0] || 0) + 80;
        G.UI.toast('📦 空投武器箱：获得「' + (gotName || '强力武器') + '」· 生命 +55 · 弹药补满 · 得分 +80');
      } else {
        if (this.player.team === 0) this.ms.scoreA += 0;
        G.UI.toast('📦 拾取空投补给：生命 +55 · 弹药补满 · 手雷/战术装备就绪 · 得分 +60');
      }
      sfx('rank');
      if (G.voiceSay) G.voiceSay(6, 'cheer');
    } else {
      if (warCrate) {
        const wid = choice(CRATE_POOL), w = WMAP[wid];
        if (w) { a.setWeapon(wid, [], 'iron'); a._pickedWeapon = true; }
        this.ms.warScores[a.team] = (this.ms.warScores[a.team] || 0) + 80;
      }
      a.hp = Math.min(a.maxHp, a.hp + 60);
      if (a.slotStates) a.slotStates.forEach((st, i) => { const d = a.defForSlot(i); if (d && !d.melee) { st.mag = d.mag; st.res = d.res; } });
      const cur = a.slotStates && a.slotStates[a.slot]; if (cur && a.wdef && !a.wdef.melee) { a.mag = cur.mag; a.res = cur.res; }
      if (a.wdef && !a.wdef.melee) { a.mag = a.wdef.mag; a.res = a.wdef.res; }
      this.queueChat(a, 'cheer', 0.1);
    }
  },
  /* ===== 第 58 批：敌方出生基地保护区 —— 人机 / 自动战斗不再无脑冲进敌方家里 ===== */
  xzSegNearest(px, pz, ax, az, bx, bz) {
    const abx = bx - ax, abz = bz - az, l2 = abx * abx + abz * abz;
    const t = l2 > 1e-8 ? clamp(((px - ax) * abx + (pz - az) * abz) / l2, 0, 1) : 0;
    const qx = ax + abx * t, qz = az + abz * t;
    return { x: qx, z: qz, d: Math.hypot(px - qx, pz - qz), t };
  },
  spawnPoolHome(pool, key) {
    const map = this.map; if (!map || !pool || !pool.length) return null;
    map._spawnHomes = map._spawnHomes || {};
    if (map._spawnHomes[key]) return map._spawnHomes[key];
    let p1 = pool[0], p2 = p1, md = -1;
    for (const p of pool) { const d = Math.hypot(p.x - p1.x, p.z - p1.z); if (d > md) { md = d; p2 = p; } }
    md = -1; let q1 = p2;
    for (const p of pool) { const d = Math.hypot(p.x - p2.x, p.z - p2.z); if (d > md) { md = d; q1 = p; } }
    const S = map.size || 120;
    // 胶囊半径至少覆盖整个出生点池（斜向最远的出生点可能离中线 1~3m）+ 安全边距，避免有出生点落在保护区外
    let spread = 0;
    for (const p of pool) { const sd = this.xzSegNearest(p.x, p.z, q1.x, q1.z, p2.x, p2.z).d; if (sd > spread) spread = sd; }
    const baseR = clamp(S * 0.075, 8, 12);
    const h = { key, x: (q1.x + p2.x) / 2, z: (q1.z + p2.z) / 2, x1: q1.x, z1: q1.z, x2: p2.x, z2: p2.z, r: Math.min(16, Math.max(baseR, spread + 1.5)) };   // 第 70 批：半径上限收敛到 16m（随机出生点散布偶尔 >16.00 导致边界抖动）
    map._spawnHomes[key] = h; return h;
  },
  teamSpawnHome(team) {
    const map = this.map, ms = this.ms, mode = this.mode;
    if (!map || mode === 'surv' || this.ffa) return null;
    if (mode === 'sd') {
      const isAtk = !!(ms && ms.atkTeam === team);
      return this.spawnPoolHome(isAtk ? map.spawns.a : map.spawns.b, isAtk ? 'a' : 'b');
    }
    if (team === 2) return mode === 'armor' ? this.spawnPoolHome((ms && ms.warSpawns && ms.warSpawns[2]) || map.spawns.c || map.spawns.b, 'c') : null;
    if (team === 1) return this.spawnPoolHome(map.spawns.b, 'b');
    return this.spawnPoolHome(map.spawns.a, 'a');
  },
  enemySpawnHomes(team) {
    const map = this.map, mode = this.mode;
    if (!map || mode === 'surv') return [];
    if (this.ffa) { const a = this.spawnPoolHome(map.spawns.a, 'a'), b = this.spawnPoolHome(map.spawns.b, 'b'); return [a, b].filter(Boolean); }
    const out = [];
    if (team !== 1) { const h = this.teamSpawnHome(1); if (h) out.push(h); }
    if (team !== 0) { const h = this.teamSpawnHome(0); if (h) out.push(h); }
    return out;
  },
  homeDist(h, x, z) { return h ? this.xzSegNearest(x, z, h.x1, h.z1, h.x2, h.z2).d : 1e9; },
  inSpawnHome(h, x, z, pad) { return !!h && this.homeDist(h, x, z) <= h.r + (pad || 0); },
  inEnemyHome(team, x, z, pad) {
    const hs = this.enemySpawnHomes(team);
    for (const h of hs) if (this.inSpawnHome(h, x, z, pad)) return h;
    return null;
  },
  homeExitPoint(h, x, z, team, seed) {
    const q = this.xzSegNearest(x, z, h.x1, h.z1, h.x2, h.z2);
    let dx = -q.x, dz = -q.z, dl = Math.hypot(dx, dz);
    if (dl < 0.8) {
      const abx = h.x2 - h.x1, abz = h.z2 - h.z1, al = Math.hypot(abx, abz) || 1;
      dx = -abz / al; dz = abx / al; dl = 1;
      if (dx * (-q.x) + dz * (-q.z) < 0) { dx = -dx; dz = -dz; }
    } else { dx /= dl; dz /= dl; }
    const off = ((seed || 0) % 5 - 2) * 0.10;
    const ca = Math.cos(off), sa = Math.sin(off);
    const rx = dx * ca - dz * sa, rz = dx * sa + dz * ca;
    const lim = (this.map.size || 120) / 2 - 3;
    let gx = clamp(q.x + rx * (h.r + 4.2), -lim, lim), gz = clamp(q.z + rz * (h.r + 4.2), -lim, lim);
    const nav = this.map && this.map.nav;
    if (nav && nav.nearestOpen) {
      const n = nav.nearestOpen(gx, gz, 6);
      if (n && !this.inEnemyHome(team, n.x, n.z, 1.2)) { gx = n.x; gz = n.z; }
    }
    if (this.inEnemyHome(team, gx, gz, 0.4)) {
      for (let k = 0; k < 4; k++) {
        gx = clamp(gx + rx * h.r * 0.55, -lim, lim); gz = clamp(gz + rz * h.r * 0.55, -lim, lim);
        if (!this.inEnemyHome(team, gx, gz, 0.4)) break;
      }
    }
    return { x: gx, z: gz, exit: true };
  },
  exitEnemyHomeGoal(actor) {
    if (!actor) return null;
    const h = this.inEnemyHome(actor.team, actor.pos.x, actor.pos.z, 0.45);
    if (!h) return null;
    return this.homeExitPoint(h, actor.pos.x, actor.pos.z, actor.team, actor.id);
  },
  clampPursuitGoal(team, fx, fz, tx, tz, standoff) {
    const hs = this.enemySpawnHomes(team), pad = standoff == null ? 3.0 : standoff;
    for (const h of hs) {
      const R = h.r + pad;
      if (this.homeDist(h, fx, fz) <= R) {
        const out = this.homeExitPoint(h, fx, fz, team, 2);
        return { x: out.x, z: out.z, blocked: true, escaped: true, home: h };
      }
      if (this.homeDist(h, tx, tz) <= R) {
        const dx = tx - fx, dz = tz - fz, len = Math.hypot(dx, dz) || 0.001;
        const step = Math.max(0.7, Math.min(1.2, len / 24));
        let px = fx, pz = fz, hit = false;
        for (let d = step; d < len; d += step) {
          const sx = fx + dx * (d / len), sz = fz + dz * (d / len);
          if (this.homeDist(h, sx, sz) <= R) { hit = true; break; }
          px = sx; pz = sz;
        }
        if (!hit) { px = fx; pz = fz; }
        return { x: px, z: pz, blocked: true, home: h };
      }
    }
    for (const h of hs) {
      const R = h.r + pad;
      const dx = tx - fx, dz = tz - fz, len = Math.hypot(dx, dz);
      if (len < 1.5) continue;
      const step = Math.max(1.0, Math.min(1.6, len / 28));
      let cross = false, px = fx, pz = fz;
      for (let d = step; d < len; d += step) {
        const sx = fx + dx * (d / len), sz = fz + dz * (d / len);
        if (this.homeDist(h, sx, sz) <= R) { cross = true; break; }
        px = sx; pz = sz;
      }
      if (cross) {
        // 目标在基地另一侧（且不在基地内）：不直线横穿，改从基地端头外侧绕行包抄
        const abx = h.x2 - h.x1, abz = h.z2 - h.z1, al = Math.hypot(abx, abz) || 1, ux = abx / al, uz = abz / al;
        const lim = (this.map.size || 120) / 2 - 3, rr = R + 1.6;
        const caps = [{ x: h.x1 - ux * rr, z: h.z1 - uz * rr }, { x: h.x2 + ux * rr, z: h.z2 + uz * rr }];
        let best = null, bs = 1e9;
        for (const c of caps) {
          const cx = clamp(c.x, -lim, lim), cz = clamp(c.z, -lim, lim);
          if (this.inEnemyHome(team, cx, cz, 0.8)) continue;
          const sc = Math.hypot(cx - fx, cz - fz) + Math.hypot(tx - cx, tz - cz);
          if (sc < bs) { bs = sc; best = { x: cx, z: cz }; }
        }
        if (best) {
          const nav = this.map && this.map.nav;
          if (nav && nav.nearestOpen) { const n = nav.nearestOpen(best.x, best.z, 5); if (n && !this.inEnemyHome(team, n.x, n.z, 0.6)) { best.x = n.x; best.z = n.z; } }
          return { x: best.x, z: best.z, blocked: false, flank: true, home: h };
        }
        return { x: px, z: pz, blocked: true, home: h };
      }
    }
    return { x: tx, z: tz, blocked: false };
  },
  /* 第 73 批：随机游走 / 包抄选点目标 —— 不设固定循环：每次到达或超时都重新在
   * 目标点、随机开阔点、队友附近、敌人侧翼包抄点之间按权重随机挑一个；
   * 严格避开敌方基地保护区，返回前校验 nearestOpen，地图切换（测试 / 换图）自动重选。 */
  roamGoalFor(actor) {
    const map = this.map; if (!map) return null;
    const a = actor || {};
    const team = a.team != null ? a.team : 0;
    const homes = this.enemySpawnHomes(team), own = this.teamSpawnHome(team);
    const S = map.size || 120, lim = S / 2 - 5.2, now = this.time || 0;
    const prev = a._roam;
    if (prev && prev.map === map && now < prev.until && !prev.blocked && dist2(a.pos ? a.pos.x : prev.x, a.pos ? a.pos.z : prev.z, prev.x, prev.z) > 2.0) return { x: prev.x, z: prev.z, kind: prev.kind, flank: !!prev.flank };
    const okPt = (x, z) => {
      if (!isFinite(x) || !isFinite(z) || Math.abs(x) > lim || Math.abs(z) > lim) return false;
      for (const h of homes) if (this.homeDist(h, x, z) <= h.r + 3.4) return false;
      if (this.inEnemyHome(team, x, z, 0.9)) return false;
      return true;
    };
    const openAt = (x, z, rad) => {
      if (map.nav && map.nav.nearestOpen) {
        try { const n = map.nav.nearestOpen(x, z, rad || 4); if (n && okPt(n.x, n.z)) return { x: n.x, z: n.z }; } catch (e) { }
      }
      return okPt(x, z) ? { x, z } : null;
    };
    const cands = [];
    for (const z of (map.zones || [])) { const q = openAt(z.x, z.z, 3); if (q) cands.push({ x: q.x, z: q.z, kind: 'zone', w: 1.15 }); }
    for (const z of (map.hpSpots || [])) { const q = openAt(z.x, z.z, 3); if (q) cands.push({ x: q.x, z: q.z, kind: 'point', w: 1.05 }); }
    { const q = openAt(0, 0, 4); if (q) cands.push({ x: q.x, z: q.z, kind: 'center', w: 0.72 }); }
    const px = a.pos ? a.pos.x : 0, pz = a.pos ? a.pos.z : 0;
    // 随机开阔点：每次重新抽 12 个，避免永远走那 6 个固定坐标
    for (let i = 0; i < 12; i++) {
      const q = openAt(rnd(-lim, lim), rnd(-lim, lim), 4);
      if (!q) continue;
      const d = Math.hypot(q.x - px, q.z - pz);
      if (d < 7) continue;
      cands.push({ x: q.x, z: q.z, kind: 'random', w: 1.12 + Math.random() * 0.55 });
    }
    // 敌侧翼包抄点：以随机一个基地外敌人为圆心，向侧后/侧前偏移 7~13m
    if (Array.isArray(this.actors)) {
      const foes = this.actors.filter(o => o && o !== a && o.alive && this.isEnemyTeam(team, o) && !this.inEnemyHome(team, o.pos.x, o.pos.z, 0.5));
      if (foes.length) {
        const tries = Math.min(3, foes.length);
        for (let i = 0; i < tries; i++) {
          const f = foes[rndInt(0, foes.length - 1)];
          for (const side of [-1, 1]) {
            const ang = Math.random() * TAU, off = rnd(7.5, 13.5);
            const fx = f.pos.x + Math.cos(ang) * off * (Math.random() < 0.5 ? 0.8 : 1.14), fz = f.pos.z + Math.sin(ang) * off;
            const q = openAt(fx, fz, 3);
            if (q) cands.push({ x: q.x, z: q.z, kind: 'flank', w: 1.28 + Math.random() * 0.4, flank: true });
            void side;
          }
        }
      }
    }
    // 前线推进点：朝敌方基地方向 35%~65%，但停在基地缓冲区外
    if (homes.length) {
      for (let i = 0; i < 3; i++) {
        const h = homes[rndInt(0, homes.length - 1)];
        const k = rnd(0.32, 0.62);
        const q = openAt(h.x * k + rnd(-S * 0.14, S * 0.14), h.z * k + rnd(-S * 0.14, S * 0.14), 4);
        if (q && !this.inEnemyHome(team, q.x, q.z, 1.0)) cands.push({ x: q.x, z: q.z, kind: 'front', w: 0.98 + Math.random() * 0.45 });
      }
    }
    // 本家附近游走点（被压在基地里 / 刚复活时自然散开，仍避开己方出生圈）
    if (own) {
      for (let i = 0; i < 2; i++) {
        const ang = Math.random() * TAU, rr = own.r + rnd(4, 12);
        const q = openAt(own.x + Math.cos(ang) * rr, own.z + Math.sin(ang) * rr, 4);
        if (q && !this.inEnemyHome(team, q.x, q.z, 0.9)) cands.push({ x: q.x, z: q.z, kind: 'near', w: 0.72 + Math.random() * 0.35 });
      }
    }
    let best = null, bs = -1e9;
    for (const c of cands) {
      if (prev && prev.map === map && Math.hypot(c.x - prev.x, c.z - prev.z) < 9) continue;   // 不来回折返同一处
      const d = Math.hypot(c.x - px, c.z - pz);
      let sc = c.w * (0.75 + Math.random() * 0.75) - Math.min(0.55, d / (S * 1.6));
      if (d < 8) sc -= 0.6;
      if (c.kind === 'zone' || c.kind === 'point') sc += 0.12;
      if (sc > bs) { bs = sc; best = c; }
    }
    if (!best) best = { x: 0, z: 0, kind: 'center' };
    // 最后一道保险：若仍在敌方基地，退回中心 / 己方基地外侧，不把基地当游走目标
    if (this.inEnemyHome(team, best.x, best.z, 1.2)) {
      const fb = [{ x: 0, z: 0 }];
      if (own) { const ang = Math.atan2(pz - own.z, px - own.x); const rr = own.r + 8; fb.push({ x: own.x + Math.cos(ang) * rr, z: own.z + Math.sin(ang) * rr }); }
      let pick = fb[0];
      for (const f of fb) { if (!this.inEnemyHome(team, f.x, f.z, 0.8) && Math.abs(f.x) <= lim && Math.abs(f.z) <= lim) { pick = f; break; } }
      best = { x: pick.x, z: pick.z, kind: 'fallback', blocked: false };
    }
    const rm = { x: best.x, z: best.z, kind: best.kind || 'random', flank: !!best.flank, until: now + rnd(6.2, 12.5), serial: ((prev && prev.serial) || 0) + 1, map: map };
    a._roam = rm;
    return { x: rm.x, z: rm.z, kind: rm.kind, flank: rm.flank };
  },
  frontlineGoal(actor) {
    // 第 73 批：用动态随机游走替代旧的固定 6 点 + 固定 id 循环
    try { return this.roamGoalFor(actor); } catch (e) { return { x: 0, z: 0 }; }
  },
  fieldTargetFor(actor, preferred) {
    const ok = o => o && o.alive && o !== actor && this.isEnemy(actor, o) && !this.inEnemyHome(actor.team, o.pos.x, o.pos.z, 0.6);
    if (ok(preferred)) return preferred;
    let best = null, bd = 1e9;
    for (const o of this.actors) {
      if (!ok(o)) continue;
      const d = dist2(actor.pos.x, actor.pos.z, o.pos.x, o.pos.z);
      if (d < bd) { bd = d; best = o; }
    }
    return best;
  },
  aiGoal(actor) {
    const g = this, mode = this.mode, ms = this.ms, t = actor.target;
    // 第 9 批：被诱饵弹吸引的敌人优先去调查声源（到达、超时或声源在敌方基地内则作罢）
    if (actor.investigate) {
      const _iv = actor.investigate;
      if (g.time >= _iv.until || g.inEnemyHome(actor.team, _iv.x, _iv.z, 0.5)) actor.investigate = null;
      else if (dist2(actor.pos.x, actor.pos.z, _iv.x, _iv.z) > 1.6) {
        const nearEnemy = t && t.alive && g.time - actor.lastSeenT < 1.2 && dist2(actor.pos.x, actor.pos.z, t.pos.x, t.pos.z) < 7;
        if (!nearEnemy) return { x: _iv.x, z: _iv.z };
      }
    }
    if (this.airdrop && mode !== 'sd' && mode !== 'surv' && mode !== 'guard' && (actor.id % 2 === 0)) {
      const ad = this.airdrop, dd = dist2(actor.pos.x, actor.pos.z, ad.x, ad.z);
      if (dd < 38 && dd > 2.4 && !g.inEnemyHome(actor.team, ad.x, ad.z, 1.0)) {
        const nearEnemy = t && t.alive && g.time - actor.lastSeenT < 1.6 && dist2(actor.pos.x, actor.pos.z, t.pos.x, t.pos.z) < 12;
        if (!nearEnemy) { const j = this.jitterNear(ad.x, ad.z, 0.7, actor); return { x: j.x, z: j.z }; }
      }
    }
    // 第 58 批：非占点模式（团死 / 狙击 / 个人 / 大战 / 装甲 / 狗牌等）误入敌方基地先撤退，不围堵出生点
    const homeObjectiveMode = (mode === 'dom' || mode === 'koth' || mode === 'sd');
    if (!homeObjectiveMode) {
      const esc = g.exitEnemyHomeGoal(actor);
      if (esc) return esc;
    }
    if (mode === 'guard') {
      // 第 154 批：PVE 合作守卫 —— 敌军向基地核心推进；AI 队友守基地 / 捡补给，看到敌人时追击
      const gd = ms.guard;
      if (actor.team === 1) {
        if (t && t.alive) return this.jitterNear(t.pos.x, t.pos.z, 1.6, actor);
        return this.jitterNear(gd.baseX, gd.baseZ, 2.0, actor);
      }
      if (actor.isGuardAlly && g.supplyDrops && g.supplyDrops.length) {
        let best = null, bd = 1e9;
        for (const d of g.supplyDrops) { const dd = dist2(actor.pos.x, actor.pos.z, d.x, d.z); if (dd < bd) { bd = dd; best = d; } }
        if (best && bd < 28) return { x: best.x, z: best.z };
      }
      if (t && t.alive && dist2(actor.pos.x, actor.pos.z, t.pos.x, t.pos.z) < 18) return this.jitterNear(t.pos.x, t.pos.z, 2.4, actor);
      return this.jitterNear(gd.baseX, gd.baseZ, 5.2, actor);
    }
    if (mode === 'war' || mode === 'armor') {
      if (mode === 'armor' && actor.vehGoal && this.time < actor.vehGoal.until) return { x: actor.vehGoal.x, z: actor.vehGoal.z };
      // 1) 看到敌人：只在目标不在其基地内、且追击路线不横穿基地时接近
      if (t && t.alive && g.time - actor.lastSeenT < 2.8 && dist2(actor.pos.x, actor.pos.z, t.pos.x, t.pos.z) < 34 && !g.inEnemyHome(actor.team, t.pos.x, t.pos.z, 0.5)) {
        const cg = g.clampPursuitGoal(actor.team, actor.pos.x, actor.pos.z, t.pos.x, t.pos.z, 3.0);
        return { x: cg.x, z: cg.z };
      }
      // 2) 智能拾取：跳过落在敌方基地里的战利品
      if (actor.lootTarget && actor.lootTarget.alive && !g.inEnemyHome(actor.team, actor.lootTarget.x, actor.lootTarget.z, 0.8)) {
        const j = this.jitterNear(actor.lootTarget.x, actor.lootTarget.z, 0.35, actor); return { x: j.x, z: j.z };
      }
      // 2.5) 第 128 批：大战场三方据点 —— 优先抢点 / 回防；己方点稳守且人多时再去巡猎
      if (mode === 'war') {
        if (g.time >= (actor.warZonePickT || 0) || !actor.warZoneTgt) { actor.warZoneTgt = g.pickWarZoneFor(actor); actor.warZonePickT = g.time + rnd(5.0, 8.5); }
        const _wz = actor.warZoneTgt;
        if (_wz) {
          let _foesIn = 0, _matesIn = 0;
          if (_wz.wc) for (let _k = 0; _k < 3; _k++) { if (_k === actor.team) _matesIn += _wz.wc[_k]; else _foesIn += _wz.wc[_k]; }
          const _needHold = _wz.owner !== actor.team || _foesIn > 0 || _matesIn < 2;
          if (_needHold) {
            const j = this.jitterNear(_wz.x, _wz.z, Math.min(_wz.r - 2.2, 3.6), actor);
            return g.map.nav ? g.map.nav.nearestOpen(j.x, j.z, 4) : j;
          }
        }
      }
      // 3) 巡猎：只挑不在敌方基地内的敌人；没有可追目标就回中场 / 目标点巡控
      let hunt = actor.huntTarget;
      if (!hunt || !hunt.alive || g.time > (actor.huntT || 0) || g.inEnemyHome(actor.team, hunt.pos.x, hunt.pos.z, 0.5)) {
        const foes = g.actors.filter(o => o.alive && g.isEnemy(actor, o) && !g.inEnemyHome(actor.team, o.pos.x, o.pos.z, 0.5));
        if (!foes.length) return g.frontlineGoal(actor);
        foes.sort((x, y) => dist2(actor.pos.x, actor.pos.z, x.pos.x, x.pos.z) - dist2(actor.pos.x, actor.pos.z, y.pos.x, y.pos.z));
        hunt = actor.huntTarget = foes[rndInt(0, Math.min(2, foes.length - 1))];
        actor.huntT = g.time + rnd(4.5, 8.5);
      }
      const hg = g.clampPursuitGoal(actor.team, actor.pos.x, actor.pos.z, hunt.pos.x, hunt.pos.z, 2.8);
      if (g.inEnemyHome(actor.team, hg.x, hg.z, 0.3)) { actor.huntTarget = null; return g.frontlineGoal(actor); }
      // 第 73 批：没看到目标时不再直线顶上去 —— 随机选左/右侧翼绕过去（每 4~8 秒换一侧），接近后再切入
      if (g.time > (actor.flankUntil || 0)) {
        actor.flankSide = Math.random() < 0.5 ? -1 : 1;
        actor.flankRad = rnd(6.5, 12.5);
        actor.flankUntil = g.time + rnd(4.0, 8.0);
      }
      const _hdx = hunt.pos.x - actor.pos.x, _hdz = hunt.pos.z - actor.pos.z, _hl = Math.hypot(_hdx, _hdz) || 1;
      const _hDist = dist2(actor.pos.x, actor.pos.z, hunt.pos.x, hunt.pos.z);
      if (_hDist > 9 && _hDist < 42) {
        const lim = (g.map.size || 120) / 2 - 6;
        let fx = clamp(hg.x + (-_hdz / _hl) * actor.flankSide * (actor.flankRad || 8), -lim, lim);
        let fz = clamp(hg.z + (_hdx / _hl) * actor.flankSide * (actor.flankRad || 8), -lim, lim);
        if (g.map.nav && g.map.nav.nearestOpen) { const n = g.map.nav.nearestOpen(fx, fz, 3.5); if (n) { fx = n.x; fz = n.z; } }
        if (!g.inEnemyHome(actor.team, fx, fz, 0.8)) return { x: fx, z: fz, flank: true };
      }
      return { x: hg.x, z: hg.z };
    }
    if (mode === 'sd') {
      const site = this.map.sites[ms.plantSite];
      if (ms.roundPhase === 'planted' && ms.bomb) {
        const b = ms.bomb;
        if (actor.team === ms.defTeam) {
          if (actor.id === ms.defuserId) { const j = this.jitterNear(b.x, b.z, 0.5, actor); return { x: j.x, z: j.z }; }
          if (t && t.alive && g.time - actor.lastSeenT < 2.5 && dist2(actor.pos.x, actor.pos.z, t.pos.x, t.pos.z) < 14 && !g.inEnemyHome(actor.team, t.pos.x, t.pos.z, 0.5)) {
            const cg = g.clampPursuitGoal(actor.team, actor.pos.x, actor.pos.z, t.pos.x, t.pos.z, 2.6); return { x: cg.x, z: cg.z };
          }
          return this.jitterNear(b.x, b.z, 4.2, actor);
        }
        if (t && t.alive && g.time - actor.lastSeenT < 3 && dist2(actor.pos.x, actor.pos.z, t.pos.x, t.pos.z) < 15 && !g.inEnemyHome(actor.team, t.pos.x, t.pos.z, 0.5)) {
          const cg = g.clampPursuitGoal(actor.team, actor.pos.x, actor.pos.z, t.pos.x, t.pos.z, 2.8); return { x: cg.x, z: cg.z };
        }
        return this.jitterNear(b.x, b.z, 4.6, actor);
      }
      if (actor.team === ms.atkTeam) {
        if (t && t.alive && g.time - actor.lastSeenT < 3.5 && dist2(actor.pos.x, actor.pos.z, site.x, site.z) > 11 && !g.inEnemyHome(actor.team, t.pos.x, t.pos.z, 0.5)) {
          const cg = g.clampPursuitGoal(actor.team, actor.pos.x, actor.pos.z, actor.lastSeen.x, actor.lastSeen.z, 2.8); return { x: cg.x, z: cg.z };
        }
        if (actor.id === ms.planterId) { const j = this.jitterNear(site.x, site.z, 0.6, actor); return { x: j.x, z: j.z }; }
        return this.jitterNear(site.x, site.z, Math.max(1.2, site.r - 2.0), actor);
      }
      if (t && t.alive && g.time - actor.lastSeenT < 3.5 && dist2(actor.pos.x, actor.pos.z, site.x, site.z) < 26 && !g.inEnemyHome(actor.team, t.pos.x, t.pos.z, 0.5)) {
        const cg = g.clampPursuitGoal(actor.team, actor.pos.x, actor.pos.z, t.pos.x, t.pos.z, 2.8); return { x: cg.x, z: cg.z };
      }
      return this.jitterNear(site.x, site.z, 5.5, actor);
    }
    if (mode === 'dom') {
      // 第 8/58 批：占点优先；不追缩进敌方基地里的目标，追人路线也不横穿敌方基地
      const _chaseR = actor.team === 1 ? 9 : 20, _chaseT = actor.team === 1 ? 1.6 : 2.5;
      if (t && t.alive && g.time - actor.lastSeenT < _chaseT && dist2(actor.pos.x, actor.pos.z, t.pos.x, t.pos.z) < _chaseR && !g.inEnemyHome(actor.team, t.pos.x, t.pos.z, 0.5)) {
        const cg = g.clampPursuitGoal(actor.team, actor.pos.x, actor.pos.z, t.pos.x, t.pos.z, 2.6); return { x: cg.x, z: cg.z };
      }
      const z = this.pickZoneFor(actor);
      if (!z) return null;
      const j = this.jitterNear(z.x, z.z, Math.min(z.r - 2, 4.6), actor);
      return this.map.nav ? this.map.nav.nearestOpen(j.x, j.z, 6) : j;
    }
    if (mode === 'koth') {
      const sp = this.map.hpSpots[ms.kothIdx];
      if (!sp) return null;
      const dzn = dist2(actor.pos.x, actor.pos.z, sp.x, sp.z);
      const inRing = dzn <= sp.r + 0.8;
      const chaseR = inRing ? 11 : 5.5;
      if (t && t.alive && g.time - actor.lastSeenT < 1.8 && dist2(actor.pos.x, actor.pos.z, t.pos.x, t.pos.z) < chaseR && !g.inEnemyHome(actor.team, t.pos.x, t.pos.z, 0.5)) {
        const cg = g.clampPursuitGoal(actor.team, actor.pos.x, actor.pos.z, t.pos.x, t.pos.z, 2.6); return { x: cg.x, z: cg.z };
      }
      const rr = Math.max(1.2, sp.r * (actor.team === 1 ? 0.45 : 0.52));
      const j = this.jitterNear(sp.x, sp.z, rr, actor);
      return this.map.nav ? this.map.nav.nearestOpen(j.x, j.z, 4.5) : j;
    }
    if (mode === 'kc') {
      const bt = g.kcPickTag ? g.kcPickTag(actor) : null;
      if (bt) {
        const j = this.jitterNear(bt.x, bt.z, 0.35, actor);
        return this.map.nav ? this.map.nav.nearestOpen(j.x, j.z, 3) : j;
      }
      if (t && t.alive && g.time - actor.lastSeenT < 3.5 && !g.inEnemyHome(actor.team, t.pos.x, t.pos.z, 0.5)) {
        const cg = g.clampPursuitGoal(actor.team, actor.pos.x, actor.pos.z, t.pos.x, t.pos.z, 2.8); return { x: cg.x, z: cg.z };
      }
      const e = g.fieldTargetFor(actor, t);
      if (e) { const cg = g.clampPursuitGoal(actor.team, actor.pos.x, actor.pos.z, e.pos.x, e.pos.z, 2.8); return { x: cg.x, z: cg.z }; }
      return g.frontlineGoal(actor);
    }
    if (mode === 'surv') {
      if (t && t.alive) return this.jitterNear(t.pos.x, t.pos.z, 2.2, actor);
      // 第 59 批：智能队友在安全时主动去拿武器箱 / 补给箱；敌人无目标时向玩家 / 队友推进
      if (actor.isSurvAlly && g.supplyDrops && g.supplyDrops.length) {
        let best = null, bd = 1e9;
        for (const d of g.supplyDrops) { const dd = dist2(actor.pos.x, actor.pos.z, d.x, d.z); if (dd < bd) { bd = dd; best = d; } }
        if (best && bd < 34) return { x: best.x, z: best.z };
      }
      if (actor.isSurvAlly) return null;
      const h = (g.player && g.player.alive) ? g.player : (g.survAlly && g.survAlly.alive ? g.survAlly : null);
      if (h) return this.jitterNear(h.pos.x, h.pos.z, 4.2, actor);
      return null;
    }
    // 第 58 批：团队死斗 / 狙击 / 个人 / 军备等 —— 目标缩回基地就放弃追击，转而去中场占位 / 找下一个目标
    if (t && t.alive && !g.inEnemyHome(actor.team, t.pos.x, t.pos.z, 0.5)) {
      const cg = g.clampPursuitGoal(actor.team, actor.pos.x, actor.pos.z, t.pos.x, t.pos.z, 2.8);
      return { x: cg.x, z: cg.z };
    }
    return g.frontlineGoal(actor);
  },
  jitterNear(x, z, rad, actor) {
    // 第 73 批：落点偏移每 2.2~5.4 秒重新随机（旧版每个 bot 永久固定一个 _jOff，长时间站/走同一点）
    if (!actor._jOff || !actor._jOffUntil || (this.time || 0) >= actor._jOffUntil) {
      actor._jOff = { a: rnd(TAU), r: rnd(0.25, 1) };
      actor._jOffUntil = (this.time || 0) + rnd(2.2, 5.4);
    }
    return { x: x + Math.cos(actor._jOff.a) * rad * actor._jOff.r, z: z + Math.sin(actor._jOff.a) * rad * actor._jOff.r };
  },
  /* 据点模式 AI 选点：进攻 / 回防 / 换点分流，避免全队死蹲在同一个据点里 */
  pickZoneFor(actor) {
    const zs = this.map.zones, team = actor.team, own = team === 0 ? 1 : 2, foe = own === 1 ? 2 : 1;
    const t = this.time;
    const mates = [];
    for (const m of this.actors) if (m !== actor && m.alive && m.team === team && !m.isPlayer) mates.push(m);
    let best = null, bs = 1e9;
    for (const z of zs) {
      const d = dist2(actor.pos.x, actor.pos.z, z.x, z.z);
      // 基础分：离得近优先；每个 bot 带一点固定偏好，出生时自然分散到不同据点
      let s = d * (team === 1 ? 0.30 : 0.44) + ((actor.id * 37) % 11) * 0.9;
      const foeIn = (own === 1 ? z.c1 : z.c0) | 0;        // 点内敌方人数
      const mateIn = (own === 1 ? z.c0 : z.c1) | 0;       // 点内友方人数
      const foeProg = own === 1 ? z.prog[1] : z.prog[0];  // 敌方在该点的占领进度
      const isNeutral = !z.owner;
      if (team === 1) s -= 16;                            // 第 8 批：敌方天生更偏向据点而不是游走
      if (z.owner === foe) s -= 44;                       // 敌方据点：主动进攻，优先抢回
      if (isNeutral) s -= (team === 1 ? 38 : 26);         // 中立点：开局全队迅速铺开抢点（敌方更积极）
      if (team === 1 && z.owner === own) s -= 14;         // 敌方优先抢玩家的点而非守家
      if (foeIn > 0) s -= 42 + Math.min(2, foeIn) * 6;    // 有敌人在点里：冲点 / 抢回
      if (foeProg > 0.04 && z.owner === own) s -= 66;     // 己方据点正被偷：紧急回防
      if (foeProg > 0.05 && isNeutral) s -= 30;           // 敌人正在占领中立点：立刻去打断
      if (z.owner === own) s += (foeIn > 0 || foeProg > 0.04) ? -30 : 58;  // 己方据点无威胁时少蹲点，多打外线
      if (mateIn >= 2) s += (mateIn - 1) * 30;            // 点里我方人已经够多：换别的点
      else if (mateIn === 1 && z.owner === own && !foeIn && foeProg <= 0.04) s += 26;  // 已有一人驻守的己方点：去别的点
      let assigned = 0;
      for (const m of mates) if (m._zoneTgt === z && m._zoneTgtT > t - 2.5) assigned++;   // 队友刚被指派：分流到其余据点
      s += assigned * 30;
      if (s < bs) { bs = s; best = z; }
    }
    if (best) { actor._zoneTgt = best; actor._zoneTgtT = t; }
    return best;
  },

  /* ============================ HUD 数据 ============================ */
  getHudScore() {
    const ms = this.ms, mode = this.mode, p = this.player;
    let a = 0, b = 0, time = '', obj = '';
    if (mode === 'tdm' || mode === 'sniper' || mode === 'melee' || mode === 'pistol' || mode === 'shotgun' || mode === 'roulette') {
      a = ms.scoreA; b = ms.scoreB; time = (this.cfg && this.cfg.training) ? '∞' : fmtTime(ms.timeLeft);
      if (mode === 'roulette') {
        const st = this.rouletteStage(this.roulette ? this.roulette.phase : 0), left = Math.max(0, Math.ceil(this.roulette ? this.roulette.t : 0));
        obj = '🎡 轮盘 ' + (st.icon || '') + ' ' + st.catName + ' · ' + st.wname + ' · ' + left + 's 后转动 · 第 ' + ((this.roulette ? this.roulette.phase : 0) + 1) + ' 轮 · 目标 ' + ms.target + ' 击杀';
      } else {
        obj = (mode === 'sniper' ? '狙击对决' : mode === 'melee' ? '🔪 近战对决 · 随机近战武器' : mode === 'pistol' ? '🔫 手枪对决 · 仅手枪' : mode === 'shotgun' ? '🔫 霰弹对决 · 仅霰弹枪' : '团队死斗') + ' · 目标 ' + ms.target + ' 击杀';
      }
    } else if (mode === 'dom') {
      a = Math.floor(ms.scoreA); b = Math.floor(ms.scoreB); time = fmtTime(ms.timeLeft);
      const own = this.map.zones.filter(z => z.owner === 1).length, foe = this.map.zones.filter(z => z.owner === 2).length;
      obj = '据点 ' + own + ' : ' + foe + ' · 目标 ' + ms.target + ' 分';
    } else if (mode === 'koth') {
      a = Math.floor(ms.scoreA); b = Math.floor(ms.scoreB); time = fmtTime(ms.timeLeft);
      const sp = this.map.hpSpots[ms.kothIdx];
      obj = '热点 ' + sp.name + ' · ' + (ms.kothOwner === 1 ? '我方占领中' : ms.kothOwner === 2 ? '敌方占领中' : '争夺中') + ' · ' + Math.max(0, Math.ceil(ms.kothT)) + 's 后转移 · 目标 ' + ms.target + ' 分';
    } else if (mode === 'kc') {
      a = ms.scoreA; b = ms.scoreB; time = fmtTime(ms.timeLeft);
      obj = '确认击杀 · 拾取军牌才算得分 · 目标 ' + ms.target + ' 分（已确认 ' + (this.pMatch.confirms || 0) + '）';
    } else if (mode === 'sd') {
      a = ms.winsA; b = ms.winsB;
      const pAtk = ms.atkTeam === 0;
      if (ms.roundPhase === 'planted' && ms.bomb) {
        time = '💣 ' + Math.ceil(ms.bomb.t) + 's';
        obj = '炸弹已安放 · ' + (ms.defuseProg > 0 ? '拆弹中 ' + Math.round(ms.defuseProg / 4.4 * 100) + '%' : (pAtk ? '我方进攻 · 守住炸弹' : '我方防守 · 快去拆除！'));
      } else if (ms.roundPhase === 'ended') { time = '回合结束'; obj = ms.roundReason; }
      else {
        time = fmtTime(ms.roundTime);
        obj = '第 ' + ms.round + '/' + this.sdMaxRounds() + ' 回合 · ' + (pAtk ? '我方进攻 · 安放炸弹' : '我方防守 · 阻止安放/拆弹') + ' · ' + this.sdWinTarget() + ' 胜制 · 4 回合换边';
      }
    } else if (mode === 'ffa') {
      let top = 0; for (const o of this.actors) if (o !== p && o.kills > top) top = o.kills;
      a = p.kills; b = top; time = fmtTime(ms.timeLeft);
      obj = '自由混战 · 先到 ' + ms.target + ' 杀（你 ' + p.kills + ' / 最强对手 ' + top + '）';
    } else if (mode === 'gg') {
      const _ggN = MODE_WEAPON.gg.length;
      a = Math.min(p.ggLevel + 1, _ggN); b = Math.min(_ggN, Math.max(...this.actors.filter(o => o !== p).map(o => o.ggLevel + 1), 0));
      time = fmtTime(ms.timeLeft);
      obj = '当前武器：' + p.wdef.name + ' · 击杀一次进阶（' + Math.min(p.ggLevel + 1, _ggN) + '/' + _ggN + '）';
    } else if (mode === 'war' || mode === 'armor') {
      const sc = ms.warScores || [0, 0, 0], isArmor2 = mode === 'armor';
      a = sc[0]; b = isArmor2 ? sc[1] : Math.max(sc[1], sc[2]); time = fmtTime(ms.timeLeft);
      obj = (isArmor2 ? '🛡 装甲会战 · 12 人 6v6 · 5 种载具 · 建筑可拆 · ' : '🔥 三方混战 · 占领 A~E 据点持续产分 · ') + '目标 ' + ms.target + (isArmor2 ? ' 杀' : ' 分') + (this.cfg.ranked ? ' · 排位双倍' : '') + (!isArmor2 && this.ms.warWanted >= 0 ? ' · 🎯通缉：' + ['蓝隼', '赤焰', '沙暴'][this.ms.warWanted] : '') + (isArmor2 && this.cfg.mapId === 'armorspace' ? ' · 🚀 运载火箭每 150 秒自动发射 · 占领中央发射坪 6 秒提前发射' : '');   // 第 75 批：比分交给顶部比分条，避免重复占位；第 147 批：航天发射场火箭演出提示；第 183 批：装甲 12 人 6v6
    } else if (mode === 'surv') {
      a = ms.wave; b = this.actors.filter(o => o.team === 1 && o.alive).length + (ms.pending || 0);
      time = ms.phase === 'inter' ? '整备 ' + Math.max(0, Math.ceil(ms.interT)) + 's' : '第 ' + ms.wave + '/' + (ms.survTotal || 8) + ' 波';
      obj = (ms.phase === 'inter' ? '下一波即将来袭 · 抓紧补给' : '清除本波敌人（剩余 ' + b + '）') + ' · 总波数 ' + (ms.survTotal || 8) + ' · ❤ 复活 ' + (ms.survLives || 0) + '/5 · 队友 ' + (ms.allyLives || 0) + '/5';
    } else if (mode === 'guard') {
      const gd = ms.guard || { wave: 0, total: 15, baseHp: 1000, baseMax: 1000, phase: 'live', pending: 0, waveBots: [], bosses: [], interT: 0 };
      b = (gd.waveBots || []).filter(o => o.alive).length + (gd.pending || 0) + (gd.bosses || []).filter(v => v.alive).length;
      a = gd.wave;
      time = gd.phase === 'inter' ? '整备 ' + Math.max(0, Math.ceil(gd.interT)) + 's' : '第 ' + gd.wave + '/' + gd.total + ' 波';
      obj = '🛡 合作守卫战 · 基地核心 ' + Math.ceil(Math.max(0, gd.baseHp)) + ' / ' + gd.baseMax + ' · ' + (gd.phase === 'inter' ? '下一波即将来袭 · 抓紧补给' : '清除敌军（剩余 ' + b + '）') + ' · 第 5 / 10 / 15 波 Boss';
    }
    let label = mode === 'surv' ? '波次/剩余' : mode === 'guard' ? '波次/剩余' : '比分';
    return { a, b, time, obj, label };
  },

  /* ============================ 第 10 批：对战记录与战术回放录制 ============================ */
  replayScoreSnapshot() {
    const ms = this.ms || {}, p = this.player, mode = this.mode;
    if (mode === 'sd') return [ms.winsA || 0, ms.winsB || 0];
    if (mode === 'war' || mode === 'armor') { const sc = ms.warScores || [0, 0, 0]; return [Math.round(sc[0] || 0), Math.round(mode === 'armor' ? (sc[1] || 0) : Math.max(sc[1] || 0, sc[2] || 0))]; }
    if (mode === 'ffa') { let top = 0; for (const a of this.actors) if (a !== p && a.kills > top) top = a.kills; return [p ? p.kills : 0, top]; }
    if (mode === 'gg') { const n = MODE_WEAPON.gg.length; return [p ? Math.min(n, p.ggLevel + 1) : 1, n]; }
    if (mode === 'surv') return [ms.wave || 1, this.actors.filter(a => a.team === 1 && a.alive).length + (ms.pending || 0)];
    if (mode === 'guard') { const gd = ms.guard || {}; return [gd.wave || 1, (gd.pending || 0) + this.actors.filter(a => a.team === 1 && a.alive).length + ((gd.bosses || []).filter(v => v.alive).length)]; }
    return [Math.floor(ms.scoreA || 0), Math.floor(ms.scoreB || 0)];
  },
  recordReplayTick(force) {
    const rep = this._rep; if (!rep || !this.actors || !this.player) return;
    if (!force) {
      const sub = this.subState;
      if (sub !== 'playing' && sub !== 'respawning' && sub !== 'spectate' && sub !== 'killcam') return;
      if (this.time + 0.0001 < rep.nextT) return;
      rep.nextT = this.time + 0.8;
      if (rep.frames.length >= 300) return;
    }
    const snap = this.replayScoreSnapshot();
    const f = [Math.round(this.time * 10) / 10, snap[0], snap[1]];
    let n = 0;
    for (let i = 0; i < this.actors.length && n < 24; i++) {
      const a = this.actors[i]; if (!a || !a.pos || i >= 64) continue;
      if (!a.isPlayer && !a.alive) continue;
      f.push(i, Math.round(a.pos.x * 10) / 10, Math.round(a.pos.z * 10) / 10, Math.round((a.yaw || 0) * 100) / 100, Math.max(0, Math.min(100, Math.round((a.hp || 0) / Math.max(1, a.maxHp || 100) * 100))), a.alive ? 1 : 0, a.team || 0);
      n++;
    }
    if (force && rep.frames.length >= 300) rep.frames.pop();
    rep.frames.push(f);
  },
  buildReplayRecord(info) {
    const rep = this._rep; if (!rep) return null;
    this.recordReplayTick(true);
    const frames = rep.frames; if (!frames.length) return null;
    const p = this.player, pm = this.pMatch || {}, meta = this.map.meta;
    const roster = this.actors.slice(0, 64).map(a => ({ n: a.name, t: a.team || 0, p: a.isPlayer ? 1 : 0, k: a.kills || 0, d: a.deaths || 0, a: a.assists || 0, s: Math.round(a.score || 0), lv: a.level || 1, rk: a.rankName || '', w: a.weapon || '' }));
    const cols = []; const mc = this.map.colliders || [];
    for (let i = 0; i < mc.length && cols.length < 160; i++) { const c = mc[i]; if (!c || (c.top != null && c.top < 0.5)) continue; cols.push([Math.round(c.x * 10) / 10, Math.round(c.z * 10) / 10, Math.round(c.w * 10) / 10, Math.round(c.d * 10) / 10, c.shape === 'cyl' ? 1 : 0]); }
    const spots = (this.map.hpSpots || []).slice(0, 6).map((h, i) => [Math.round(h.x * 10) / 10, Math.round(h.z * 10) / 10, String(h.name || 'ABCDEF'[i] || '').slice(0, 2)]);
    const events = (rep.events || []).slice(-120);
    const id = 'm' + Date.now().toString(36) + Math.floor(Math.random() * 46656).toString(36);
    return {
      id, ts: Date.now(), mode: this.mode, modeName: this.mdef.name, mapId: this.cfg.mapId, mapName: meta.name,
      win: !!info.win, draw: !!info.draw, title: info.title, scoreText: info.scoreText || '', ranked: !!this.cfg.ranked, training: !!this.cfg.training,
      diffName: this.diff.name, dur: Math.round((this.time || 0) * 10) / 10, k: pm.kills || 0, d: pm.deaths || 0, a: pm.assists || 0, hs: pm.headshots || 0,
      score: Math.round(pm.score || 0), xp: info.total || 0, rp: info.rpDelta || 0, w: (p && (p.weapon || '')) || '', waves: pm.waves || 0,
      mapSize: meta.size, cols, spots, roster, frames, events
    };
  },

  /* ============================ 结算 ============================ */
  endMatch(win, opts) {
    if (this.subState === 'ended') return;
    opts = opts || {};
    this.subState = 'ended'; this.playerLocked = true; this.frozenAI = true;
    if (this.player) { this.player.fireHeld = false; this.player.adsHeld = false; this.player.smartADS = false; }
    G.UI.showSpawnOv(null); G.UI.showCountdown(0); G.UI.setScope(false); G.UI.setSpectate(null);
    if (this.killcam) { this.killcam = null; G.UI.hideKillcam(); }
    const p = this.player, pm = this.pMatch, mode = this.mode, mdef = this.mdef, ms = this.ms, cfg = this.cfg;
    const diff = this.diff;
    if (!win && !opts.draw) { /* nothing */ }
    // ---------- 经验明细 ----------
    const lines = [];
    let base = mode === 'surv' ? 40 : (win ? 150 : (opts.draw ? 90 : 70));
    lines.push({ k: mode === 'surv' ? '生存结算' : mode === 'guard' ? '守卫结算' : (opts.draw ? '平局' : win ? '胜利' : '失败'), v: base });
    if (pm.kills > 0) lines.push({ k: '击杀 ×' + pm.kills, v: pm.kills * 10 });
    if (pm.headshots > 0) lines.push({ k: '爆头 ×' + pm.headshots, v: pm.headshots * 4 });
    if (pm.assists > 0) lines.push({ k: '助攻 ×' + pm.assists, v: pm.assists * 5 });
    if (pm.domCaptures > 0) lines.push({ k: '占领据点 ×' + pm.domCaptures, v: pm.domCaptures * 45 });
    if (pm.kothCaps > 0) lines.push({ k: '占领热点 ×' + pm.kothCaps, v: pm.kothCaps * 45 });
    if (pm.confirms > 0) lines.push({ k: '确认击杀 ×' + pm.confirms, v: pm.confirms * 8 });
    if (pm.plants > 0) lines.push({ k: '安放炸弹 ×' + pm.plants, v: pm.plants * 60 });
    if (pm.defuses > 0) lines.push({ k: '拆除炸弹 ×' + pm.defuses, v: pm.defuses * 60 });
    if (mode === 'surv') lines.push({ k: '生存波数 ×' + pm.waves, v: pm.waves * 55 });
    if (mode === 'guard') lines.push({ k: '守卫波数 ×' + pm.waves, v: pm.waves * 45 });
    const raw = lines.reduce((s, l) => s + l.v, 0);
    const diffMul = diff.xp, trainMul = cfg.training ? 0.5 : 1, boost = !!G.S.boostNext;
    const warRankMul = ((mode === 'war' || mode === 'armor') && cfg.ranked) ? 2 : 1; // 大战场 / 装甲模式排位：经验 ×2
    const _hardline = p && p.perks && p.perks.indexOf('hardline') >= 0;
    if (_hardline) lines.push({ k: '被动「战地通信」', v: '+10% 经验' });
    const total = Math.round(raw * diffMul * trainMul * ((this.player && this.player.mods && this.player.mods.xp) || 1) * (_hardline ? 1.1 : 1)) * (boost ? 2 : 1) * warRankMul;
    // ---------- 存档更新 ----------
    const S = G.S, st = S.stats;
    if (G.syncWeek) G.syncWeek(S);                      // 第 14 批：跨周自动轮换周榜 / 抽奖次数
    const oldRank = G.rankInfo().rank;
    S.matches++; if (win) S.wins++;
    S.kills += pm.kills; S.deaths += pm.deaths; S.headshots += pm.headshots;
    S.bestStreak = Math.max(S.bestStreak || 0, pm.streakBest || 0);
    if (win) { S.winStreak = (S.winStreak || 0) + 1; S.bestWinStreak = Math.max(S.bestWinStreak || 0, S.winStreak); } else if (!opts.draw) S.winStreak = 0;
    st.modePlays[mode] = (st.modePlays[mode] || 0) + 1;
    st.totalScore = (st.totalScore || 0) + pm.score; st.assists = (st.assists || 0) + pm.assists;
    st.timePlayed = (st.timePlayed || 0) + (this.time || 0); // 第 9 批：累计游玩时长
    for (const wid in pm.killsByWeapon) { st.weaponKills[wid] = (st.weaponKills[wid] || 0) + pm.killsByWeapon[wid]; }
    if (mode === 'surv') { S.bestWave = Math.max(S.bestWave || 0, ms.wave - (ms.phase === 'live' ? 1 : 0) >= pm.waves ? pm.waves : ms.wave); }
    if (pm.waves > (S.bestWave || 0)) S.bestWave = pm.waves;
    if (mode === 'gg' && win) st.ggWins = (st.ggWins || 0) + 1;
    if (boost) { S.boostNext = false; st.doubleXpMatches = (st.doubleXpMatches || 0) + 1; }
    S.matchesToday = (S.matchesToday || 0) + 1;
    S.weekKills = (S.weekKills || 0) + pm.kills;        // 第 14 批：本周击杀计入周榜
    G.addDaily('matches', 1); if (win) G.addDaily('wins', 1);
    // 第 112 批：强化晶体道具已删除，结算不再发放
    const creditsGain = 0;
    // 第 14 批：每模式结算丰富奖励 —— CP 点数 + 军需箱（开箱奖励）+ 随机额外奖励；MVP / 胜利 / 排位 / 生存波数越多越丰厚
    const _maxScore = this.actors.reduce((mx, a) => Math.max(mx, a.score || 0), 0);
    const isMvp = (pm.score || 0) >= _maxScore && (pm.score || 0) > 0;
    let cpGain = Math.round(((win ? 36 : opts.draw ? 20 : 14) + pm.kills * 2 + pm.score / 55 + pm.domCaptures * 6 + pm.kothCaps * 5 + pm.plants * 8 + pm.defuses * 8 + pm.waves * 8 + (isMvp ? 18 : 0) + (cfg.ranked ? 12 : 0)) * (cfg.training ? 0.5 : 1));
    cpGain = Math.max(5, cpGain);
    let crateGain = cfg.training ? 1 : (1 + (win ? 1 : 0) + (isMvp ? 1 : 0) + ((mode === 'war' || mode === 'armor') && cfg.ranked ? 1 : 0));
    if (mode === 'surv') crateGain = Math.min(6, 1 + Math.floor(pm.waves / 4));
    if (mode === 'guard') crateGain = Math.min(6, 1 + Math.floor(pm.waves / 3));
    if (opts.draw) crateGain = Math.max(1, crateGain - 1);
    S.cp = (S.cp || 0) + cpGain; S.cpTotal = (S.cpTotal || 0) + cpGain; st.cpTotal = (st.cpTotal || 0) + cpGain;
    S.boxes = (S.boxes || 0) + crateGain; S.cratesTotal = (S.cratesTotal || 0) + crateGain; st.crates = (st.crates || 0) + crateGain;
    // 排位分（第 51 批：记录结算前后的段位，结果页 / 结束横幅明确显示段位晋级与 RP 进度）
    let rpDelta = 0, rpTierBefore = '', rpTierAfter = '';
    if (cfg.ranked) {
      rpTierBefore = tierOf(S.rp).label;
      const ti = tierOf(S.rp).idx;
      if (win) rpDelta = 22 + clamp(Math.round(pm.score / 70), 0, 16);
      else if (opts.draw) rpDelta = 3;
      else rpDelta = -(8 + ti * 2);
      if (mode === 'war' || mode === 'armor') rpDelta *= 2; // 大战场 / 装甲模式排位：RP 双倍
      const before = S.rp; S.rp = Math.max(0, S.rp + rpDelta); rpDelta = S.rp - before;
      rpTierAfter = tierOf(S.rp).label;
      S.rankedMatches = (S.rankedMatches || 0) + 1; if (win) S.rankedWins = (S.rankedWins || 0) + 1;
      if (G.seasonTouch) G.seasonTouch(S);              // 第 14 批：记录赛季最高段位 / 最高分（赛季 3 个月软重置依据）
    }
    // 第 24 批：通行证经验 —— 快速匹配 / 排位赛（非训练）按表现获得通行证经验（胜负 / 击杀 / 得分 / MVP / 生存波数 / 排位加成）
    let bpGain = 0, bpRes = null;
    if (!cfg.training) {
      bpGain = Math.max(20, Math.round((win ? 60 : opts.draw ? 40 : 28) + pm.kills * 3 + (pm.score || 0) / 45 + (isMvp ? 25 : 0) + pm.waves * 4 + (cfg.ranked ? 35 : 0)));
      try { bpRes = G.bpAddXP(S, bpGain); } catch (e) { bpRes = null; }
    }
    // 经验 & 晋升
    this.rankUps = [];
    const xpRes = grantXP(total);
    G.persist();
    // 解锁武器
    const newWeapons = WEAPONS.filter(w => w.unlock > oldRank && w.unlock <= xpRes.after).map(w => w.name);
    const newAchs = G.checkAchs();
    const d = G.ensureDaily();
    const tasksDone = d.items.filter(it => it.progress >= it.target && !it.claimed).map(it => it.label);
    G.persist();
    // ---------- 排行榜 ----------
    const rows = ((mode === 'surv' || mode === 'guard') ? this.actors.filter(a => a.isPlayer || (mode === 'surv' ? a.isSurvAlly : a.isGuardAlly)) : this.actors).map(a => ({
      id: a.id, name: a.name, isPlayer: a.isPlayer, team: a.team, ally: a.isPlayer || this.ffa || a.team === 0, teamName: a.isPlayer || this.ffa ? '' : (TEAMS[a.team] ? TEAMS[a.team].short : ''),
      kills: a.kills, deaths: a.deaths, assists: a.assists, headshots: a.headshots, score: a.score,
      level: a.level, rankName: a.rankName, tierLabel: a.tierLabel || '', tierColor: a.tierColor || '', tierIdx: a.tierIdx != null ? a.tierIdx : -1, rp: a.rp || 0, weapon: a.weapon, ggLevel: a.ggLevel
    }));
    rows.sort((x, y) => (y.score - x.score) || (y.kills - x.kills));
    let scoreText = '';
    if (mode === 'tdm' || mode === 'sniper' || mode === 'melee' || mode === 'pistol' || mode === 'shotgun' || mode === 'roulette' || mode === 'dom' || mode === 'koth' || mode === 'kc') scoreText = Math.floor(ms.scoreA) + ' : ' + Math.floor(ms.scoreB);
    else if (mode === 'sd') scoreText = ms.winsA + ' : ' + ms.winsB;
    else if (mode === 'ffa') { let top = 0; this.actors.forEach(a => { if (a.kills > top) top = a.kills; }); scoreText = pm.kills + ' 杀 · 全场最高 ' + top; }
    else if (mode === 'gg') scoreText = '武器等级 ' + Math.min(p.ggLevel + 1, MODE_WEAPON.gg.length) + ' / ' + MODE_WEAPON.gg.length;
    else if (mode === 'surv') scoreText = '通过 ' + pm.waves + ' / ' + (ms.survTotal || 8) + ' 波' + (win ? ' · 全部肃清' : ' · 挑战失败');
    else if (mode === 'guard') { const gd = ms.guard || {}; scoreText = '守卫 ' + pm.waves + ' / ' + (gd.total || 15) + ' 波 · 基地核心 ' + Math.ceil(Math.max(0, gd.baseHp || 0)) + ' / ' + (gd.baseMax || 1000) + (win ? ' · 守卫成功' : ' · 基地失守'); }
    else if (mode === 'war' || mode === 'armor') { const sc = ms.warScores || [0, 0, 0]; scoreText = mode === 'armor' ? ('蓝隼 ' + sc[0] + ' : 赤焰 ' + sc[1]) : ('蓝隼 ' + sc[0] + ' : 赤焰 ' + sc[1] + ' : 沙暴 ' + sc[2]); }
    // 标题
    let title = opts.draw ? '平局' : win ? '胜利' : '失败';
    if (mode === 'surv') title = (win && !opts.draw) ? '通关胜利' : '挑战失败';
    else if (mode === 'guard') title = win ? '守卫成功' : '基地失守';
    // 第 10 批：保存对战记录 + 战术回放
    let _rec = null;
    try {
      _rec = this.buildReplayRecord({ win, draw: !!opts.draw, title, scoreText, total, rpDelta });
      if (_rec) {
        // 第 11 批：完整回放帧只存内存（本次游戏会话可回放）；存档里只保留极小的战绩记录，不再因回放占满空间
        if (G.rememberReplay) G.rememberReplay(_rec);
        const recLite = Object.assign({}, _rec);
        delete recLite.frames; delete recLite.events; delete recLite.cols; delete recLite.spots; delete recLite.roster;
        st.history = Array.isArray(st.history) ? st.history : [];
        st.history.unshift(recLite);
        while (st.history.length > 8) st.history.pop();
        G.persist();
      }
    } catch (err) { _rec = null; }
    const result = {
      win, draw: !!opts.draw, title, modeName: mdef.name, mapName: this.map.meta.name, diffName: diff.name, ranked: !!cfg.ranked, training: !!cfg.training,
      scoreText, rows, xpLines: lines, raw, diffMul, trainMul, boost, warRankMul, total, rpDelta, credits: creditsGain,
      rpBefore: Math.max(0, Math.round((S.rp || 0) - rpDelta)), rpAfter: Math.round(S.rp || 0), tierBefore: rpTierBefore, tierAfter: rpTierAfter,
      tierChanged: !!(rpTierBefore && rpTierAfter && rpTierBefore !== rpTierAfter),
      cp: cpGain, crates: crateGain, isMvp, rankBonus: this.rankBonus || 0, rankRule: this.rankRule ? this.rankRule.label : '',
      seasonId: G.seasonOf ? G.seasonOf().id : '', seasonPeakRp: S.season ? S.season.peakRp : S.rp, gearScore: rows.length,
      newAchs, newWeapons, tasksDone, rankUps: this.rankUps.slice(),
      bpGain, bpLv: bpRes ? bpRes.lv : ((S.bp && S.bp.lv) || 1), bpUp: bpRes ? bpRes.up : 0, bpExtraUp: bpRes ? bpRes.extraUp : 0, bpExtraLv: bpRes ? bpRes.extraLv : 0, bpBought: !!(S.bp && S.bp.bought), bpRewards: bpRes ? bpRes.rewards : [],
      playerRow: rows.find(r => r.isPlayer), waves: pm.waves, duration: this.time
    };
    this.state = 'results';
    // 第 12 批：进入结算 / 退出战场时主动释放鼠标锁定，保证能直接点击结算按钮
    this.unlockGameKeys();   // 第 129 批：结算界面恢复快捷键
    if (document.pointerLockElement && document.exitPointerLock) { try { document.exitPointerLock(); } catch (e) {} }
    // 第 51 批：对局结束先在游戏内战场画面（保留 HUD）弹出「胜利 / 失败 / 平局」大横幅，停留约 1.75 秒后再切到结算界面；
    // 排位段位晋级 / 变化同时显示在横幅副标题中，和玩家等级（经验 / 军衔）明确区分。
    const _tierChg = cfg.ranked && rpTierBefore && rpTierAfter && rpTierBefore !== rpTierAfter
      ? ((rpDelta > 0 ? ' · 🏆 排位晋级 ' : ' · 段位下降 ') + rpTierBefore + ' → ' + rpTierAfter) : '';
    const _endSub = (mdef ? mdef.name : mode) + (scoreText ? ' · ' + scoreText : '') + _tierChg;
    try {
      if (G.UI.beginMatchEnd) G.UI.beginMatchEnd(title, !!win, !!opts.draw, _endSub, result, opts.instantResults ? 0 : 2200);
      else { G.UI.showScreen('results'); G.UI.showResults(result); }
    } catch (e) { try { G.UI.showScreen('results'); G.UI.showResults(result); } catch (e2) {} }
  },

  /* ============================ 第 135 批：训练场 · 手动添加 / 清空人机 ============================ */
  trainAddBot(team) {
    if (!(this.cfg && this.cfg.training)) return null;
    if (!this._trainMk) return null;
    const p = this.player; if (!p) return null;
    team = team === 0 ? 0 : 1;
    const prof = this.makeProfile();
    prof.name = 'Bot';   // 第 144 批：训练场手动添加的人机统一改名「Bot」
    const b = this._trainMk(prof, team, DIFFS[0]);
    const yaw = p.yaw || 0, fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    // 敌方刷在玩家正前方约 13m，友方刷在玩家身后偏左约 4m；再吸附到最近开放导航格
    let x = p.pos.x + (team === 0 ? -fx * 4 - fz * 3 : fx * 13);
    let z = p.pos.z + (team === 0 ? -fz * 4 + fx * 3 : fz * 13);
    const lim = (this.map.size || 120) / 2 - 4;
    x = clamp(x, -lim, lim); z = clamp(z, -lim, lim);
    if (this.map.nav && this.map.nav.nearestOpen) { const op = this.map.nav.nearestOpen(x, z, 7); if (op) { x = op.x; z = op.z; } }
    b.respawnAt(x, z, dirToYaw(p.pos.x - x, p.pos.z - z));
    b.spawnProtect = 1.2;
    b.isTrainBot = true;
    if (G.UI && G.UI.toast) G.UI.toast(team === 0 ? '🤝 训练场：已添加 1 名友方人机' : '🎯 训练场：已添加 1 名敌方人机');
    return b;
  },
  trainClearBots() {
    if (!(this.cfg && this.cfg.training)) return 0;
    const keep = []; let n = 0;
    for (const a of (this.actors || [])) {
      if (!a) continue;
      if (a.isBot) { if (a.mesh) { this.scene.remove(a.mesh); if (G.disposeOwnedGeometry) G.disposeOwnedGeometry(a.mesh); } n++; }
      else keep.push(a);
    }
    this.actors = keep;
    return n;
  },
  /* ============================ 第 133 批：训练场 · 自由试枪 / 试车 / 连杀 ============================ */
  trainEquip(wid) {
    if (!this.cfg || !this.cfg.training) return false;
    const w = WMAP[wid]; if (!w || !G.weaponUnlocked(w)) return false;
    const p = this.player; if (!p) return false;
    if (p.vehicle) this.exitVehicle(p, false);
    if (p.syncSlot) p.syncSlot();
    const atts = G.rollAtts ? G.rollAtts(wid, 1) : [];
    const optic = (w.melee || w.rocket) ? 'iron' : (G.gunsmithOptic ? G.gunsmithOptic(wid) : 'iron');
    p.equipSlot(0, wid, atts, optic);
    if (p.pickedSlots) p.pickedSlots[0] = true;
    p.slot = 0; p.pendingSlot = -1; p.applySlot(0);
    if (this.buildViewmodel) this.buildViewmodel();
    if (G.UI && G.UI.toast) G.UI.toast('🎯 训练场试枪：' + w.name);
    return true;
  },
  trainAllStreaks() {
    if (!this.cfg || !this.cfg.training) return false;
    const p = this.player; if (!p) return false;
    p.streaksReady = STREAKS.map(s => s.id);
    if (G.UI && G.UI.toast) G.UI.toast('⚡ 训练场：全部连杀奖励已就绪（按 E 部署 / F1~F3 快捷）');
    return true;
  },
  trainSpawnVehicle(typeId) {
    if (!this.cfg || !this.cfg.training) return null;
    const def = VMAP[typeId] || VMAP.jeep; if (!def) return null;
    const p = this.player; if (!p) return null;
    if (p.vehicle) this.exitVehicle(p, false);
    const fwdX = -Math.sin(p.yaw || 0), fwdZ = -Math.cos(p.yaw || 0), lim = (this.map.size || 120) / 2 - 8;
    let x = clamp(p.pos.x + fwdX * 7, -lim, lim), z = clamp(p.pos.z + fwdZ * 7, -lim, lim);
    if (this.map && this.map.nav && this.map.nav.nearestOpen) { const op = this.map.nav.nearestOpen(x, z, 5); if (op) { x = op.x; z = op.z; } }
    if (G.collideStep) { const res = G.collideStep(this.map, x, z, 2.4, x, z); x = res.x; z = res.z; }
    if (!this.vehicles) this.vehicles = [];
    const team = 0, built = this.buildVehicleMesh(def, team), grp = built.group;
    const spawnY = (def.fly && !def.vtol) ? def.alt : 0;
    grp.position.set(x, spawnY, z); grp.rotation.y = p.yaw || 0;
    this.scene.add(grp);
    const ring = new THREE.Mesh(new THREE.RingGeometry(def.radius + 0.65, def.radius + 1.05, 26),
      new THREE.MeshBasicMaterial({ color: G.teamHex(team), transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(x, 0.08, z); ring.userData.col = G.teamHex(team);
    this.scene.add(ring);
    const v = {
      id: (this.vehicles.reduce((m, vv) => Math.max(m, vv.id || 0), -1) + 1), def, type: def.id, team, ownerTeam: team,
      spawnX: x, spawnZ: z, spawnYaw: p.yaw || 0, spawnY: 0, padY: 0, pos: new THREE.Vector3(x, spawnY, z),
      air: !!(def.fly && !def.vtol), liftT: 0, landY: null, spoolT: 0, rkAmmo: (G.ROCKET_POD ? G.ROCKET_POD.mag : 12), rkCd: 0, rkReload: 0,
      yaw: p.yaw || 0, aimYaw: p.yaw || 0, aimPitch: 0, faceYaw: null, hp: def.hp, maxHp: def.hp, alive: true, driver: null,
      group: grp, parts: built, ring, vel: { x: 0, z: 0 }, speedNow: 0, fireCd: 0.3, mainCd: 1.0, mgCd: 0, hellfireCd: 0,
      burstLeft: 0, burstT: 0, selWeapon: 1, zoomOn: false, zoomK: 0, lockTarget: null, lockType: null, lockT: 0, lockProg: 0, locked: false, lockName: '',
      respawnT: 0, hitFlash: 0, engineT: 0, stuckT: 0, aiT: 0.2, pMoveX: 0, pMoveZ: 0, pManual: false, pThrottle: 0, pSteer: 0, ctrlX: 0, ctrlZ: 0,
      dmgFxT: 0, lastAttacker: null, lastHitT: -99,
      hitC() { return { x: v.pos.x, y: v.pos.y + (def.fly ? 1.1 : 1.25), z: v.pos.z }; },
      dist2D(xx, zz) { return Math.hypot(v.pos.x - xx, v.pos.z - zz); }
    };
    this.vehicles.push(v);
    if (G.UI && G.UI.toast) G.UI.toast('🚗 训练场载具已生成：' + (def.name || def.id) + '（走近按 F 上车）');
    return v;
  },
  /* ============================ 退出 / 返回 ============================ */
  quitBattle(silent) {
    this.paused = false;
    this.unlockGameKeys();   // 第 129 批：离开战场恢复系统 / 浏览器快捷键
    if (document.pointerLockElement && document.exitPointerLock) { try { document.exitPointerLock(); } catch (e) {} }
    if (this.state === 'battle' || this.state === 'results') {
      this.cleanupBattle();
      this.player = null; this.actors = [];
    }
    this.state = 'menu'; this.subState = '';
    this.applyDpr();
    G.UI.hideKillcam(); G.UI.showSpawnOv(null); G.UI.showCountdown(0); G.UI.setScope(false); G.UI.setSpectate(null);
    this.randomizeMenuSquad();              // 第 38 批：回到大厅重新随机角色与武器
    if (G.Music) { G.Music.stop(); G.Music.ensure('lobby'); }   // 回到大厅立刻切回随机大厅音乐
    G.UI.showScreen('menu');
    G.UI.refreshMenu();
  }
};

