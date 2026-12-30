/* ============================================================
 * g8_tacz.js — 第 93 批：TaCZ 运行时（第一人称视模 / 第三人称 LOD / 原始音效 / 状态机 / 本地 ZIP 导入 / 空间音频）
 *   - 依赖 G.TaczCore（g8_tacz_core.js）；不依赖具体图形后端
 *   - 公开仓库/线上构建默认不含任何 TaCZ 资源；资源通过 --tacz-bundle 本地构建或设置内本地 ZIP 导入
 * ============================================================ */
'use strict';
(function () {
  const CORE = G.TaczCore;
  /* v96-M2：不再维护 200+ 旧 ID/名称猜测别名表。正式游戏 ID → 官方枪 id 只认 G.TACZ_WEAPON_MAP（32 把白名单），
     本地 ZIP 导入只接受白名单目标枪或包内与枪 id 同名的条目，避免错配与非白名单枪混入正式战斗。 */
  const rosterMap = () => ((typeof G.TACZ_WEAPON_MAP !== 'undefined' && G.TACZ_WEAPON_MAP) ? G.TACZ_WEAPON_MAP : {});
  const activeRosterCount = () => (typeof G.ACTIVE_WEAPON_ROSTER !== 'undefined' ? G.ACTIVE_WEAPON_ROSTER.length : 0);
  const RT = G.TaczRuntime = {
    ready: false, guns: {}, bundles: [], events: {}, warnings: [], errors: [],
    active: false, imported: 0, _vmRec: null, _actorCache: new Map(), _models: new Map(),
    cacheState: 'idle', cacheError: '', cacheReady: Promise.resolve(null), _cacheDB: 'tacz_rt_cache_v1',
    anchor: { pos: [0.17, -0.15, -0.40], rot: [0.02, -0.055, 0.015], ads: [-0.012, -0.105, -0.34] },
    /* v96-M8.0：第一人称诊断默认关闭；开启后仅记录轻量环形缓冲 + 可选只读覆盖层，不向控制台逐帧输出 */
    debug: { enabled: false, overlay: false, recording: false, maxFrames: 240, frames: [], last: null, el: null, helperRec: null, helper: null, _lastDomT: 0 },

    setDebug(opts) {
      opts = opts || {}; const D = this.debug;
      if (opts.enabled != null) D.enabled = !!opts.enabled;
      if (opts.overlay != null) D.overlay = !!opts.overlay;
      if (opts.recording != null) D.recording = !!opts.recording;
      if (opts.maxFrames != null) D.maxFrames = Math.max(1, Math.min(3600, opts.maxFrames | 0));
      if (!D.enabled && !D.overlay) D.overlay = false;
      if (D.overlay) this._ensureDebugOverlay(); else if (D.el) D.el.style.display = 'none';
      if (this._vmRec) this._syncDebugHelper(this._vmRec);
      return this.debugMeta();
    },
    debugMeta() { const D = this.debug; return { enabled: D.enabled, overlay: D.overlay, recording: D.recording, maxFrames: D.maxFrames, frames: D.frames.length }; },
    debugClear() { this.debug.frames.length = 0; this.debug.last = null; },
    debugStart(maxFrames) { this.setDebug({ enabled: true, recording: true, maxFrames: maxFrames || 600 }); this.debugClear(); return this.debugMeta(); },
    debugStop() { this.debug.recording = false; return this.debugMeta(); },
    debugFrames() { return this.debug.frames.slice(); },
    _ensureDebugOverlay() {
      if (typeof document === 'undefined') return null;
      let el = this.debug.el || document.getElementById('taczVmDebug');
      if (!el) {
        el = document.createElement('pre'); el.id = 'taczVmDebug';
        el.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:9999;margin:0;padding:6px 8px;background:rgba(4,9,14,.78);color:#8ff6ff;font:10px/1.35 ui-monospace,Consolas,monospace;border:1px solid rgba(120,230,255,.45);border-radius:5px;pointer-events:none;white-space:pre;max-width:390px;text-shadow:0 1px 2px #000';
        document.body.appendChild(el);
      }
      el.style.display = 'block'; this.debug.el = el; return el;
    },
    _syncDebugHelper(rec) {
      const D = this.debug;
      if (!rec) return;
      const on = !!D.overlay;
      if (D.helperRec && D.helperRec !== rec) { try { if (D.helper && D.helper.parent) D.helper.parent.remove(D.helper); } catch (e) {} D.helper = null; D.helperRec = null; }
      if (!on) { if (D.helper) D.helper.visible = false; return; }
      if (D.helper && D.helperRec === rec) { D.helper.visible = true; return; }
      if (typeof THREE === 'undefined') return;
      try {
        const root = new THREE.Group(); root.name = 'tacz_vm_debug_helpers';
        const mkMat = c => new THREE.MeshBasicMaterial({ color: c, depthTest: false, depthWrite: false, transparent: true, opacity: .95 });
        const marker = (color, size, name) => { const m = new THREE.Mesh(new THREE.SphereGeometry(size, 8, 6), mkMat(color)); m.name = name; m.renderOrder = 9999; m.frustumCulled = false; m.userData.vmDebug = true; return m; };
        // 模型包围盒（原始局部坐标，随 fit 缩放）
        const bb = new THREE.Box3(new THREE.Vector3().fromArray(rec.geo.bounds.min), new THREE.Vector3().fromArray(rec.geo.bounds.max));
        const box = new THREE.Box3Helper(bb, 0x33ff99); box.userData.vmDebug = true; box.material.depthTest = false; box.renderOrder = 9998; rec.geo.root.add(box);
        // 枪口 locator（动态骨骼）
        const mm = marker(0xff4d4d, 0.035, 'dbg_muzzle_marker'); rec.geo.muzzle.add(mm);
        // 瞄具 locator
        const sm = marker(0x4dd2ff, 0.028, 'dbg_sight_marker');
        if (rec.sightNode) rec.sightNode.add(sm); else { sm.position.fromArray(rec.calib ? rec.calib.sightRaw : [0, .7, -.2]); rec.geo.root.add(sm); }
        // 右/左握持 locator
        const rh = marker(0xffd24a, 0.030, 'dbg_grip_r'); rh.position.fromArray(rec.calib ? rec.calib.gripRaw : [0, .5, 0]); rec.geo.root.add(rh);
        const lh = marker(0x9cff4d, 0.026, 'dbg_grip_l'); lh.position.fromArray(rec.calib ? rec.calib.leftRaw : [-.02, .55, -.8]); rec.geo.root.add(lh);
        // Anchor 轴：红 X / 绿 Y / 蓝 Z
        const ax = new THREE.AxesHelper(0.16); ax.name = 'dbg_anchor_axes'; ax.material.depthTest = false; ax.renderOrder = 9997; root.add(ax);
        rec.anchor.add(root);
        D.helper = root; D.helperRec = rec;
      } catch (e) { D.helper = null; D.helperRec = null; }
    },
    debugSnapshot(game, p) {
      const rec = this._vmRec; if (!game || !p) return null;
      const A = rec && rec.animator; const cam = game.camera;
      const wp = new THREE.Vector3(); let mw = null;
      try { if (rec && rec.geo && rec.geo.muzzle) { rec.geo.muzzle.updateWorldMatrix(true, false); rec.geo.muzzle.getWorldPosition(wp); mw = wp.toArray().map(v => +v.toFixed(4)); } } catch (e) {}
      const f = (v, n) => +Number(v || 0).toFixed(n == null ? 4 : n);
      return {
        t: f(game.time, 3), alive: !!p.alive, subState: game.subState || '', paused: !!game.paused,
        speedNow: f(p.speedNow, 3), bobT: f(p.bobT, 3), adsK: f(p.adsK, 3), reloading: !!p.reloading, switchT: f(p.switchT, 3),
        state: rec ? rec.state : 'none', clip: A ? A.currentName : '', animTime: A ? f(A.time, 3) : 0, finished: A ? !!A.finished : false,
        anchorPos: rec ? rec.anchor.position.toArray().map(v => f(v)) : null, anchorRot: rec ? [f(rec.anchor.rotation.x), f(rec.anchor.rotation.y), f(rec.anchor.rotation.z)] : null,
        camPos: cam ? cam.position.toArray().map(v => f(v)) : null, camRot: cam ? [f(cam.rotation.x), f(cam.rotation.y), f(cam.rotation.z)] : null,
        muzzleWorld: mw, pointerLocked: !!(typeof document !== 'undefined' && game.canvas && document.pointerLockElement === game.canvas),
        anchorVisible: !!(rec && rec.anchor.visible), flashVisible: !!(rec && rec.flash && rec.flash.visible),
        moving: !!(rec && rec.moving), sprint: f(p._sprintVis, 3), width: typeof innerWidth !== 'undefined' ? innerWidth : 0, height: typeof innerHeight !== 'undefined' ? innerHeight : 0
      };
    },
    _updateDebug(game, p, rec) {
      const D = this.debug;
      if (!D.enabled && !D.overlay) return;
      const snap = this.debugSnapshot(game, p); D.last = snap;
      if (D.recording) { D.frames.push(snap); if (D.frames.length > D.maxFrames) D.frames.shift(); }
      if (D.overlay) {
        this._syncDebugHelper(rec);
        const now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
        if (now - D._lastDomT > 60) {
          D._lastDomT = now; const el = D.el || this._ensureDebugOverlay();
          if (el) {
            const cl = snap.clip || '—'; const st = snap.state || '—';
            el.style.display = 'block';
            el.textContent = 'VM DEBUG  ' + (rec ? rec.lastWid : '—') + '\n' +
              'alive ' + snap.alive + '  sub ' + snap.subState + '  paused ' + snap.paused + '  lock ' + snap.pointerLocked + '\n' +
              'state ' + st + ' / ' + cl + '  t=' + snap.animTime.toFixed(2) + (snap.finished ? ' END' : '') + '  moving ' + snap.moving + '\n' +
              'spd ' + snap.speedNow.toFixed(2) + '  bobT ' + snap.bobT.toFixed(2) + '  ads ' + snap.adsK.toFixed(2) + '  reload ' + snap.reloading + '  sw ' + snap.switchT.toFixed(2) + '\n' +
              'anchor ' + (snap.anchorPos ? snap.anchorPos.map(v => v.toFixed(3)).join(', ') : '—') + '\n' +
              'rot    ' + (snap.anchorRot ? snap.anchorRot.map(v => v.toFixed(3)).join(', ') : '—') + '\n' +
              'muzzle ' + (snap.muzzleWorld ? snap.muzzleWorld.map(v => v.toFixed(3)).join(', ') : '—') + '\n' +
              'red=Muzzle  cyan=Sight  yellow=GripR  green=GripL  box=Bounds  axes=Anchor';
          }
        }
      }
    },

    init() {
      if (this.ready) return this;
      this.ready = true;
      try {
        const el = document.getElementById('tacz-bundle');
        if (el && el.textContent && el.textContent.trim().length > 10) {
          const b = JSON.parse(el.textContent);
          this.registerBundle(b, { source: 'inline-bundle' });
        }
      } catch (e) { this.errors.push('bundle: ' + String(e && e.message || e)); }
      // v96：公开构建无内联资源时，尝试从 IndexedDB 恢复此前本地导入过的官方枪包（离线可用）。
      try { if (!this.hasAllActiveResources() && typeof indexedDB !== 'undefined') { this.cacheState = 'loading'; this.cacheReady = this._loadCachedBundle(); } } catch (e2) { this.cacheState = 'unavailable'; this.cacheError = String(e2 && e2.message || e2); }
      return this;
    },

    activeMissing() {
      const map = (typeof G.TACZ_WEAPON_MAP !== 'undefined') ? G.TACZ_WEAPON_MAP : {};
      const out = [];
      for (const game of Object.keys(map)) {
        const tz = map[game];
        if (!this.guns[tz]) { const w = G.WMAP && G.WMAP[game]; out.push({ game, tacz: tz, name: (w && w.name) || game }); }
      }
      return out;
    },
    hasAllActiveResources() { return this.active && this.activeMissing().length === 0; },

    /* 显式缺失占位标记：仅用于开发/异常诊断，绝不伪装成程序化旧枪模。正式战斗入口在缺资源时会被拦截。 */
    buildMissingMarker(wid) {
      const wrap = new THREE.Group(); wrap.name = 'missing_tacz_' + wid;
      const geo = new THREE.BoxGeometry(0.36, 0.055, 0.10);
      const mat = new THREE.MeshBasicMaterial({ color: 0xff00aa, wireframe: false });
      const box = new THREE.Mesh(geo, mat); box.name = 'MISSING_TACZ_PLACEHOLDER'; wrap.add(box);
      const geo2 = new THREE.BoxGeometry(0.12, 0.075, 0.115); const mat2 = new THREE.MeshBasicMaterial({ color: 0x111111 });
      const grp = new THREE.Mesh(geo2, mat2); grp.position.set(0.05, -0.025, 0); wrap.add(grp);
      const mz = new THREE.Object3D(); mz.name = 'muzzle'; mz.position.set(0, 0, -0.30); wrap.add(mz);
      wrap.userData.missingTacz = true; wrap.userData.tacz = false; wrap.userData.wid = wid; wrap.userData.muzzle = mz;
      return wrap;
    },

    /* UI 预览：只返回真实 TaCZ 模型；无资源返回 null 由 UI 显示导入提示，不生成旧枪模 */
    buildPreviewGun(wid, opts) { return this.buildActorGun(wid, opts || {}); },

    _idbOpen() {
      return new Promise((resolve, reject) => {
        if (typeof indexedDB === 'undefined') return reject(new Error('IndexedDB 不可用'));
        let req; try { req = indexedDB.open(this._cacheDB, 1); } catch (e) { return reject(e); }
        req.onupgradeneeded = () => { try { if (!req.result.objectStoreNames.contains('bundles')) req.result.createObjectStore('bundles', { keyPath: 'key' }); } catch (e) {} };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error || new Error('IndexedDB open failed'));
      });
    },
    async cacheBundle(bundle) {
      if (!bundle || !bundle.guns || typeof indexedDB === 'undefined') return false;
      try {
        const db = await this._idbOpen();
        await new Promise((resolve, reject) => {
          const tx = db.transaction('bundles', 'readwrite'); const st = tx.objectStore('bundles');
          const key = String((bundle.source && bundle.source.pack) || 'local') + ':' + Object.keys(bundle.guns).sort().join(',');
          st.put({ key, at: Date.now(), bundle });
          tx.oncomplete = () => resolve(true); tx.onerror = () => reject(tx.error || new Error('cache put failed')); tx.onabort = () => reject(tx.error || new Error('cache aborted'));
        });
        try { db.close(); } catch (e) {}
        this.cacheState = 'saved'; this.cacheError = '';
        return true;
      } catch (e) { this.cacheState = 'save-failed'; this.cacheError = String(e && e.message || e); this.errors.push('cacheBundle: ' + this.cacheError); return false; }
    },
    async _loadCachedBundle() {
      try {
        const db = await this._idbOpen();
        const rows = await new Promise((resolve, reject) => {
          const tx = db.transaction('bundles', 'readonly'); const rq = tx.objectStore('bundles').getAll();
          rq.onsuccess = () => resolve(rq.result || []); rq.onerror = () => reject(rq.error || new Error('cache read failed'));
        });
        try { db.close(); } catch (e) {}
        rows.sort((a, b) => (b.at || 0) - (a.at || 0));
        let loaded = 0;
        for (const row of rows) { if (row && row.bundle && row.bundle.guns && this.activeMissing().length) { const r = this.registerBundle(row.bundle, { source: 'indexeddb-cache' }); if (r && r.ok) loaded += r.guns; } }
        this.cacheState = loaded ? 'restored' : 'empty';
        const st = (typeof document !== 'undefined') ? document.getElementById('taczImportStatus') : null;
        if (st) st.textContent = this.hasAllActiveResources() ? ('✓ 已从本机缓存恢复 TaCZ 枪械资源：' + Object.keys(this.guns).length + ' 把（离线可用；模型/动画/原始音效）') : this._importStatusText();
        return loaded;
      } catch (e) { this.cacheState = 'unavailable'; this.cacheError = String(e && e.message || e); return 0; }
    },
    async clearBundleCache() {
      try {
        if (typeof indexedDB === 'undefined') return false;
        const db = await this._idbOpen(); db.close();
        await new Promise((resolve, reject) => { const rq = indexedDB.deleteDatabase(this._cacheDB); rq.onsuccess = () => resolve(true); rq.onerror = () => reject(rq.error || new Error('delete failed')); rq.onblocked = () => resolve(false); });
        this.cacheState = 'cleared'; return true;
      } catch (e) { this.errors.push('clearBundleCache: ' + String(e && e.message || e)); return false; }
    },
    _importStatusText() {
      const miss = this.activeMissing();
      if (this.hasAllActiveResources()) return '✓ 已启用 TaCZ 正式枪械资源：' + Object.keys(this.guns).length + ' 把已载入，当前正式白名单 ' + activeRosterCount() + ' 把全部就绪（模型/骨骼动画/原始音效；伤害与射速仍由本游戏管理）';
      if (this.active && miss.length) return '⚠ 已载入 ' + Object.keys(this.guns).length + ' 把，但仍缺少正式武器：' + miss.map(m => m.name + '（' + m.tacz + '）').join('、') + '；请导入包含这些枪械的官方 TaCZ 枪包。';
      return '未加载 TaCZ 枪械资源（正式战斗已禁用旧程序化枪模）。请在下方导入官方 TaCZ 1.20.1 默认枪包 ZIP / JAR；导入成功后将保存在本机 IndexedDB，断网刷新仍可用。';
    },

    registerBundle(bundle, info) {
      if (!bundle || bundle.format !== CORE.FORMAT || !bundle.guns) { this.errors.push('registerBundle: 格式不是 ' + CORE.FORMAT); return { ok: false, guns: 0 }; }
      const meta = { ...(info || {}), source: (info && info.source) || bundle.source || 'bundle' };
      const metaKey = JSON.stringify(meta);
      if (!this.bundles.some(x => JSON.stringify(x) === metaKey)) this.bundles.push(meta);
      let n = 0;
      const soundPool = bundle.soundData || {}, attachmentPool = bundle.attachments || {};
      const resolveSound = v => typeof v === 'string' ? v : (v && v.$sound && soundPool[v.$sound]) || '';
      const resolveSounds = obj => Object.fromEntries(Object.entries(obj || {}).map(([k, v]) => [k, (Array.isArray(v) ? v : [v]).map(resolveSound).filter(Boolean)]));
      for (const id of Object.keys(bundle.guns)) {
        const raw = bundle.guns[id]; if (!raw || !raw.id) continue;
        const g = Object.assign({}, raw);
        g.sounds = resolveSounds(g.sounds); g.events = resolveSounds(g.events);
        if (!g.anim) g.anim = { clips: {} };
        g.attachments = Object.fromEntries(Object.entries(g.attachments || {}).map(([slot, arr]) => [slot, (arr || []).map(a => {
          const ref = a && a.$attachment, full = ref && attachmentPool[ref]; if (!full) return a;
          return Object.assign({}, full, { sounds: Object.fromEntries(Object.entries(full.sounds || {}).map(([k, v]) => [k, resolveSound(v)]).filter(x => x[1])) });
        }).filter(a => a && a.id && (a.model || (a.display && a.display.adapter) || slot === 'extended_mag'))]));
        g._warnings = (g._warnings || []).slice();
        this.guns[g.id] = g; n++;
      }
      if (bundle.events) { const be = resolveSounds(bundle.events); for (const k of Object.keys(be)) { if (!this.events[k]) this.events[k] = []; this.events[k].push(...be[k].filter(x => !this.events[k].includes(x))); } }
      if (bundle.warnings && bundle.warnings.length) this.warnings.push(...bundle.warnings.slice(0, 80));
      this.active = n > 0;
      this.imported = Object.keys(this.guns).length;
      // 仅登记资源；音频在实际取用枪械时按需预解码，避免导入整包即解码数百个 OGG 挤爆手机内存。
      // 战斗中导入也必须卸载旧视模，不能只清空记录而把几何体留在相机上。
      if (this._vmRec) this._destroyVm(); else this._vmRec = null;
      return { ok: true, guns: n };
    },

    resolveId(wid) {
      if (!wid) return null;
      const map = rosterMap();
      if (map[wid]) return this.guns[map[wid]] ? map[wid] : null;
      // 允许测试/本地资源预览直接以官方枪 id（如 m4a1 / demo_carbine）访问已登记资源
      if (this.guns[wid]) return wid;
      return null;
    },
    hasGun(wid) { return !!this.resolveId(wid); },
    getGun(wid) { const id = this.resolveId(wid); return id ? this.guns[id] : null; },
    mappedGuns() { const W = (typeof WEAPONS !== 'undefined') ? WEAPONS : []; const out = []; for (const w of W) { if (w.melee) continue; const g = this.getGun(w.id); if (g) out.push({ game: w.id, name: w.name, cls: w.cls, tacz: g.id }); } return out; },

    /* 构建模型（第一人称高模 / 第三人称 LOD），带缓存键 */
    buildModel(wid, opts) {
      opts = opts || {};
      const key = wid + '|' + (opts.lod ? 'lod' : 'hi') + '|' + (opts.cache === false ? Math.random() : '');
      if (opts.cache !== false && this._models.has(key)) return this._models.get(key);
      const gun = this.getGun(wid); if (!gun) return null;
      try { G.TaczAudio.preloadGun(gun); } catch (e) {}
      const src = opts.lod && gun.lod && gun.lod.model ? gun.lod : gun;
      const tex = (opts.lod && gun.lod && gun.lod.texture) ? gun.lod.texture : gun.texture;
      const texOwner = 'gun:' + gun.id + ':' + ((opts.lod && gun.lod && gun.lod.texture) ? 'lod' : 'hi');
      let geo = null;
      try { geo = CORE.buildGeometry(src.model, tex, { lod: !!opts.lod, anisotropy: opts.lod ? 2 : 4, frustumCulled: opts.frustumCulled, cacheKey: texOwner, protect: true, owner: texOwner }); } catch (e) { this.errors.push('buildModel ' + wid + ': ' + String(e && e.message || e)); return null; }
      geo.modelKey = key; geo.gunId = gun.id; geo.isLod = !!opts.lod;
      this.resetIntegratedBones(geo);
      // v96：官方 TaCZ 模型原始几何单位约为米（四枪实测 长/原长 比值 0.30–0.35），统一 0.32 保持真实枪长比例；
      // 旧逻辑把所有枪强行归一成最长 0.62m，导致 0.20m 的格洛克被放大 3 倍、步枪反而偏短。
      geo.autoScale = opts.scale != null ? opts.scale : 0.32;
      if (opts.cache !== false) this._models.set(key, geo);
      return geo;
    },

    /* 官方部分弹匣/枪托是枪体内骨骼而非独立附件：默认只显示标准弹匣，避免多个变体重叠。 */
    resetIntegratedBones(geo) {
      if (!geo || !geo.boneMap) return;
      for (const [name, bone] of Object.entries(geo.boneMap)) {
        if (/^mag_standard$/.test(name)) bone.visible = true;
        else if (/^mag_extended_\d+$/.test(name)) bone.visible = false;
        if (/^oem_stock_(tactical|heavy|light)$/.test(name)) bone.visible = false;
      }
    },
    applyIntegratedPart(geo, ad, slot) {
      if (!ad || !geo || !geo.boneMap) return null;
      let boneName = null;
      if (slot === 'extended_mag') {
        const m = /extended_mag_(\d+)/.exec(ad.id || ''); if (!m) return null;
        const n = m[1], candidates = ['mag_extended_' + n, 'extd_mag' + (n === '1' ? '' : n)];
        boneName = candidates.find(x => geo.boneMap[x]) || null;
        if (boneName) { this.resetIntegratedBones(geo); geo.boneMap[boneName].visible = true; if (geo.boneMap.mag_standard) geo.boneMap.mag_standard.visible = false; }
      } else {
        const adapter = ad.display && ad.display.adapter;
        if (adapter && geo.boneMap[adapter]) { boneName = adapter; geo.boneMap[adapter].visible = true; }
      }
      return boneName;
    },

    /* 为模型附加配件（按槽位把附件 geo 挂到枪械骨骼节点）；返回 {group, attached:[]} */
    attachParts(geo, gun, optIds) {
      const out = { group: new THREE.Group(), attached: [], bones: [], skipped: [] };
      const atts = gun.attachments || {};
      const list = optIds || {};
      // 附件-骨骼映射（TaCZ 模型的通用槽位骨骼名；v96-M6 补入 LOD 模型常见别名，避免第三人称挂枪静默丢配件）
      const SLOT_BONES = { scope: ['scope_pos', 'sight_illuminated', 'sight', 'attachment_adapter', 'positioning_attachment'], muzzle: ['muzzle_pos', 'muzzle_flash', 'attachment_adapter'], grip: ['grip_pos', 'ld_grip', 'grip', 'attachment_adapter'], stock: ['stock_pos', 'ld_stock', 'Stock', 'attachment_adapter'], laser: ['laser_pos', 'attachment_adapter'], extended_mag: ['mag_standard', 'attachment_adapter'] };
      for (const slot of Object.keys(list)) {
        const aid = list[slot]; if (!aid) continue;
        const arr = atts[slot] || []; const ad = arr.find(x => x && (x.id === aid || x.short === aid));
        if (ad && (!ad.model || !ad.model.bones || !ad.model.bones.length)) {
          const integratedBone = this.applyIntegratedPart(geo, ad, slot);
          if (integratedBone) {
            out.attached.push({ slot, id: ad.id, name: ad.name || ad.id, bone: integratedBone, integrated: true, display: ad.display || {}, sounds: ad.sounds || {} });
            try { G.TaczAudio.playAttachment(out.attached[out.attached.length - 1], 'install'); } catch (e) {}
          } else out.skipped.push({ slot, id: aid, reason: '附件没有独立模型，枪体也没有对应内嵌骨骼' });
          continue;
        }
        if (!ad) { out.skipped.push({ slot, id: aid, reason: '附件不存在' }); continue; }
        const boneName = (SLOT_BONES[slot] || ['attachment_adapter']).find(bn => geo.boneMap[bn]); if (!boneName) { out.skipped.push({ slot, id: aid, reason: '模型缺少安装骨骼' }); continue; }
        const attOwner = 'att:' + (ad.namespace || 'tacz') + ':' + ad.id;
        let ag = null; try { ag = CORE.buildGeometry(ad.model, ad.texture, { anisotropy: 2, cacheKey: attOwner, protect: true, owner: attOwner }); } catch (e) { this.errors.push('attach ' + ad.id + ': ' + String(e && e.message || e)); continue; }
        ag.root.scale.setScalar(1); ag.root.name = 'tacz_att_' + ad.id;
        // division* 是 TaCZ 瞄镜内分划板（含 100×100 的远平面），不是普通外观；当前游戏用独立开镜画面，不能随腰射模型渲染。
        ag.reticleBones = [];
        for (const [bn, bo] of Object.entries(ag.boneMap || {})) if (/^(?:division.*|views?|frustum_\d+|scope_view|red_illuminated|dot_illuminated)$/i.test(bn)) { bo.visible = false; ag.reticleBones.push(bo); }
        geo.boneMap[boneName].add(ag.root);
        if (slot === 'scope') {
          // 安装独立瞄具后隐藏原枪机械瞄具网格，避免准星/照门遮挡镜窗或与红点争抢瞄准轴
          const ironRx = /(?:^|_)(?:rear_?sight\d*|fore_?sight\d*|iron_?sight\d*|sights?\d*|back_?sight|foresight|rare_sight|front_?sight|sight_illuminated|foresight_illuminated|sight_front_illuminated|rear_sight_illuminated)\b/i;
          for (const [bn, bo] of Object.entries(geo.boneMap || {})) if (ironRx.test(bn) && !/folded/i.test(bn)) bo.visible = false;
        }
        out.attached.push({ slot, id: ad.id, name: ad.name || ad.id, bone: boneName, geo: ag, display: ad.display || {}, sounds: ad.sounds || {} });
        try { G.TaczAudio.playAttachment(out.attached[out.attached.length - 1], 'install'); } catch (e) {}
      }
      return out;
    },

    /* 游戏六槽改装 → TaCZ 标准配件 id（通用语义匹配，不按枪特判；没有原配件时明确 skipped，不拿错误模型冒充） */
    presentationKey(p) { return [p && p.weapon || '', p && p.optic || 'iron', ((p && p.atts) || []).slice().sort().join(',')].join('|'); },
    isSuppressed(atts) {
      return (atts || []).some(id => { const a = G.GS_ATTS && G.GS_ATTS[id]; return /suppress|shroud|silence/i.test(String(id)) || !!(a && /suppress|shroud|silence/i.test(String(a.vis || a.id))); });
    },
    attachmentIdsFor(gun, p) {
      const out = {}, atts = (p && p.atts) || [], at = gun.attachments || {};
      const pick = (slot, regex, exact) => { const a = at[slot] || []; return (exact && a.find(x => x.id === exact)) || a.find(x => regex && regex.test(x.id)) || null; };
      const optMap = (G.TACZ_OPTIC_MAP || { holo: 'sight_rmr_dot', reddot: 'sight_rmr_dot', reflex: 'sight_rmr_dot', micro: 'sight_rmr_dot', acog: 'scope_acog_ta31', scope8: 'scope_standard_8x', sniper: 'scope_standard_8x' });
      const oid = p && p.optic && optMap[p.optic]; if (oid && (at.scope || []).some(a => a.id === oid)) out.scope = oid;
      for (const id of atts) {
        const a = (G.GS_ATTS && G.GS_ATTS[id]) || {}; const kind = a.slot || String(id).split('_')[0]; const vis = a.vis || id;
        if (kind === 'muzzle' && !a.none) {
          const rx = /suppress|shroud/.test(vis) ? /silencer|suppress/ : /compensator/.test(vis) ? /compensator/ : /brake/.test(vis) ? /brake/ : /flash/.test(vis) ? /flash/ : null;
          const ad = pick('muzzle', rx); if (ad) out.muzzle = ad.id;
        } else if (kind === 'grip' && !a.none) {
          if (/laser/.test(vis)) { const ad = pick('laser', /laser/); if (ad) out.laser = ad.id; }
          else { const ad = pick('grip', /angled|cqb|cqr/.test(vis) ? /cqr|angled/ : /heavy/.test(vis) ? /ranger|heavy|vertical/ : /vertical|ranger|cobra/); if (ad) out.grip = ad.id; }
        } else if (kind === 'stock' && !a.none) {
          const ad = pick('stock', null, /heavy/.test(vis) ? 'oem_stock_heavy' : /light/.test(vis) ? 'oem_stock_light' : 'oem_stock_tactical'); if (ad) out.stock = ad.id;
        } else if (kind === 'mag' && /high|drum|ext|titan|split/.test(vis)) {
          const ad = pick('extended_mag', /drum/.test(vis) ? /extended_mag_2|drum/ : /extended_mag/); if (ad) out.extended_mag = ad.id;
        }
      }
      return out;
    },
    /* 官方默认包没有独立 barrel 槽：仅在游戏选择长/重枪管时附加通用参数化外观（明确标 proxy，不宣称原始资源） */
    addBarrelProxy(geo, p) {
      const ids = (p && p.atts) || []; const a = ids.map(id => G.GS_ATTS && G.GS_ATTS[id]).find(x => x && x.slot === 'barrel' && !x.none);
      if (!a || !/long|heavy|sniper|titan|marks/.test(a.vis || a.id)) return null;
      const heavy = /heavy|titan|sniper/.test(a.vis || a.id), len = heavy ? 0.18 : 0.14;
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(heavy ? 0.036 : 0.026, heavy ? 0.036 : 0.026, len, 8), new THREE.MeshLambertMaterial({ color: heavy ? 0x30353a : 0x4b5155 }));
      mesh.name = 'tacz_barrel_proxy'; mesh.rotation.x = Math.PI / 2; mesh.position.z = -len * 0.5; mesh.userData.proxy = true;
      (geo.muzzle || geo.root).add(mesh); return mesh;
    },
    requestPutAway(wid) {
      const rec = this._vmRec; if (!rec || rec.lastWid !== this.resolveId(wid) || !rec.animator) return false;
      const hasClip = !!(rec.gun.anim && rec.gun.anim.clips && rec.gun.anim.clips.put_away);
      if (hasClip) rec.animator.play('put_away', { loop: false, fade: 0.06, restart: true });
      rec.state = 'put_away';
      if (!G.TaczAudio.hasClipAudio(rec.gun, 'put_away')) G.TaczAudio.playDisplay(rec.gun, 'put_away');
      return true;
    },
    requestInspect(wid, mag) {
      const rec = this._vmRec; if (!rec || rec.lastWid !== this.resolveId(wid) || !rec.animator) return false;
      const name = (mag <= 0 && rec.gun.anim.clips.inspect_empty) ? 'inspect_empty' : 'inspect';
      if (!rec.animator.play(name, { loop: false, fade: 0.10, restart: true })) return false;
      rec.state = 'inspect'; rec.inspectClip = name;
      if (!G.TaczAudio.hasClipAudio(rec.gun, name)) G.TaczAudio.playDisplay(rec.gun, name);
      return true;
    },

    /* v96-M8.3：按真实网格/附件包围盒解析握把、瞄具、枪口与 ADS 校准，不依赖 TaCZ 动画枢轴（部分枢轴是动画转轴而非视觉位置） */
    _taczMeshBox(node, outBox) {
      const box = outBox || new THREE.Box3(); box.makeEmpty(); let n = 0; const tmp = new THREE.Box3();
      if (!node) return { box, n };
      node.traverse(o => {
        if (!o.isMesh || !o.visible || o.userData.taczHelper || !o.geometry) return;
        // 检查祖先骨骼可见性：隐藏骨骼（分划板/备用弹匣等）的子网格虽自身 visible=true 也不能计入
        let vis = true, pn = o;
        while (vis && pn && pn !== node) { pn = pn.parent; if (pn && pn.visible === false) vis = false; }
        if (!vis) return;
        if (!o.geometry.boundingBox) { try { o.geometry.computeBoundingBox(); } catch (e) { return; } }
        if (!o.geometry.boundingBox) return;
        tmp.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);
        if (isFinite(tmp.min.x) && isFinite(tmp.max.x)) { box.union(tmp); n++; }
      });
      return { box, n };
    },
    _calibrateFirstPerson(geo, att, gun) {
      const b = geo.bounds, s = geo.autoScale || 0.32;
      const min = b.min, max = b.max, size = b.size;
      geo.root.updateMatrixWorld(true);
      const center = new THREE.Vector3((min[0] + max[0]) * 0.5, (min[1] + max[1]) * 0.5, (min[2] + max[2]) * 0.5);
      const isPistol = size[2] < 1.25;
      // 1) 右手握把：优先真实 grip 网格中心（grip_lower 优先，兼容手枪/步枪不同命名）
      let grip = null, gb = null;
      for (const name of ['grip_lower', 'grip', 'grip2', 'grip_standard', 'grip_main', 'pistol_grip']) {
        const node = geo.boneMap[name]; if (!node) continue;
        const r = this._taczMeshBox(node); if (r.n && !r.box.isEmpty()) { gb = r.box; break; }
      }
      if (gb) grip = gb.getCenter(new THREE.Vector3());
      else {
        const rearOff = isPistol ? Math.min(0.40, size[2] * 0.44) : Math.min(0.95, Math.max(0.55, size[2] * 0.30));
        grip = new THREE.Vector3(0, center.y + (isPistol ? 0 : -size[1] * 0.04), max[2] - rearOff);
      }
      grip.x = Math.max(min[0], Math.min(max[0], grip.x));
      grip.y = Math.max(min[1], Math.min(max[1], grip.y));
      grip.z = Math.max(min[2], Math.min(max[2], grip.z));
      // 2) 瞄具：已安装独立瞄具时取附件可见网格中心；机械瞄具取前后瞄具骨骼可见网格顶部共轴；缺失时用中轴最高网格
      let sight = null;
      const scopeAtt = att && att.attached ? att.attached.find(a => a.slot === 'scope' && a.geo) : null;
      if (scopeAtt && scopeAtt.geo) {
        scopeAtt.geo.root.updateMatrixWorld(true);
        const r = this._taczMeshBox(scopeAtt.geo.root);
        if (r.n && !r.box.isEmpty()) sight = r.box.getCenter(new THREE.Vector3());
      }
      if (!sight) {
        const sb = new THREE.Box3(); let n = 0; const tmp = new THREE.Box3();
        const sightRx = /(?:^|_)(?:rear_?sight\d*|fore_?sight\d*|iron_?sight\d*|sights?\d*|back_?sight|foresight|rare_sight|front_?sight|sight_illuminated|foresight_illuminated|sight_front_illuminated|rear_sight_illuminated)\b/i;
        for (const [bn, node] of Object.entries(geo.boneMap || {})) {
          if (!sightRx.test(bn) || /folded/i.test(bn)) continue;
          const r = this._taczMeshBox(node); if (r.n && !r.box.isEmpty()) { sb.union(r.box); n += r.n; }
        }
        if (n && !sb.isEmpty()) sight = new THREE.Vector3(0, sb.max.y - Math.min(0.02, size[1] * 0.03), (sb.min.z + sb.max.z) * 0.5);
      }
      if (!sight) {
        // 无 sight 骨骼（如 AUG/P90）：扫描中轴附近最高可见顶点作为准星基线
        let bestY = -1e9, sumX = 0, sumZ = 0, cnt = 0; const v = new THREE.Vector3(); const halfW = Math.max(0.10, size[0] * 0.18);
        geo.root.updateMatrixWorld(true);
        geo.root.traverse(o => {
          if (!o.isMesh || !o.visible || o.userData.taczHelper || !o.geometry || !o.geometry.attributes || !o.geometry.attributes.position) return;
          const pa = o.geometry.attributes.position;
          for (let i = 0; i < pa.count; i++) {
            v.fromBufferAttribute(pa, i).applyMatrix4(o.matrixWorld);
            if (Math.abs(v.x) > halfW || v.z < min[2] + size[2] * 0.08 || v.z > max[2] - size[2] * 0.12) continue;
            if (v.y > bestY + 0.015) { bestY = v.y; sumX = v.x; sumZ = v.z; cnt = 1; }
            else if (v.y > bestY - 0.015) { sumX += v.x; sumZ += v.z; cnt++; }
          }
        });
        sight = cnt ? new THREE.Vector3(sumX / cnt, bestY - 0.006, sumZ / cnt) : new THREE.Vector3(0, max[1] - 0.02, grip.z - size[2] * 0.08);
      }
      // 3) 枪口：TaCZ muzzle 骨骼 + 已安装枪口附件/枪管代理的真实前端
      const mv = new THREE.Vector3();
      let muzzleNode = geo.muzzle || null;
      try { if (muzzleNode) muzzleNode.getWorldPosition(mv); } catch (e) {}
      if (!muzzleNode || !isFinite(mv.x) || mv.z > min[2] + size[2] * 0.12) { mv.set(0, center.y, min[2]); muzzleNode = null; }
      let muzzleCustom = false;
      const muzzleAtt = att && att.attached ? att.attached.find(a => a.slot === 'muzzle' && a.geo) : null;
      if (muzzleAtt && muzzleAtt.geo) {
        const ag = muzzleAtt.geo; ag.root.updateMatrixWorld(true);
        let am = null;
        for (const nm of ['muzzle_pos', 'muzzle', 'muzzle_flash']) if (ag.boneMap && ag.boneMap[nm]) { am = ag.boneMap[nm]; break; }
        if (am) { am.getWorldPosition(mv); muzzleNode = am; }
        else { const r = this._taczMeshBox(ag.root); if (r.n && !r.box.isEmpty()) { mv.z = r.box.min.z; muzzleCustom = true; } }
      }
      if (att && att.proxyBarrel) {
        geo.root.updateMatrixWorld(true);
        const r = this._taczMeshBox(att.proxyBarrel);
        if (r.n && !r.box.isEmpty() && r.box.min.z < mv.z) { mv.z = r.box.min.z; muzzleCustom = true; }
      }
      if (muzzleCustom) {
        // 无独立 locator 的末端附件/枪管代理：在真实枪口骨骼下建本地标记，随骨骼动画移动
        const par = geo.muzzle || geo.root; geo.root.updateMatrixWorld(true);
        const mk = new THREE.Object3D(); mk.name = 'tacz_muzzle_marker'; par.add(mk);
        par.updateMatrixWorld(true); const lp = mv.clone(); par.worldToLocal(lp); mk.position.copy(lp); muzzleNode = mk;
      }
      if (!muzzleNode) { const par = geo.root; const mk = new THREE.Object3D(); mk.name = 'tacz_muzzle_marker'; mk.position.set(mv.x, mv.y, mv.z); par.add(mk); muzzleNode = mk; }
      grip.x = Math.max(min[0] - 0.05, Math.min(max[0] + 0.05, grip.x));
      const gripV = grip.clone(), sightV = sight.clone(), muzzleV = mv.clone();
      const sOff = [(sightV.x - gripV.x) * s, (sightV.y - gripV.y) * s, (sightV.z - gripV.z) * s];
      const relief = isPistol ? 0.34 : 0.38;
      const scaledLen = size[2] * s;
      const hipZ = isPistol ? -0.34 : -(0.40 + Math.max(0, scaledLen - 0.90) * 0.42);
      const hipPos = isPistol ? [0.145, -0.125, hipZ] : [0.17, -0.185, hipZ];
      const hipRot = isPistol ? [0.02, 0.10, 0.0] : [0.02, 0.14, 0.025];
      const adsPos = [-sOff[0], -sOff[1], -relief - sOff[2]];
      const hold = { pos: hipPos, rot: hipRot, ads: adsPos, adsRot: [0, 0, 0] };
      // 左手护木/前握把基准（安装独立握把附件时优先其网格中心；否则用 grip_pos 定位骨骼；再否则按枪型估算）
      let leftGrip = null;
      const gripAtt = att && att.attached ? att.attached.find(a => a.slot === 'grip' && a.geo) : null;
      if (gripAtt && gripAtt.geo) {
        gripAtt.geo.root.updateMatrixWorld(true);
        const r = this._taczMeshBox(gripAtt.geo.root); if (r.n && !r.box.isEmpty()) leftGrip = r.box.getCenter(new THREE.Vector3());
      }
      if (!leftGrip && geo.boneMap.grip_pos) {
        try {
          const gp = new THREE.Vector3(); geo.root.updateMatrixWorld(true); geo.boneMap.grip_pos.getWorldPosition(gp);
          if (gp.z >= min[2] - 0.25 && gp.z <= max[2] + 0.25 && gp.z < grip.z - Math.max(0.12, size[2] * 0.10)) leftGrip = gp;
        } catch (e) {}
      }
      if (!leftGrip) {
        if (isPistol) leftGrip = grip.clone().add(new THREE.Vector3(-0.030, -0.022, 0.025));
        else leftGrip = new THREE.Vector3(0, center.y - size[1] * 0.02, Math.max(min[2] + size[2] * 0.18, grip.z - Math.min(0.62, size[2] * 0.24)));
      }
      // 动画根骨骼（root/gun_and_righthand）及附属标记：随动画姿态移动，供 ADS/枪口/手臂/换弹每帧对齐
      let sightNode = null, gripNode = null, leftNode = null, magNode = null, boltNode = null;
      let sightParent = geo.boneMap.root || geo.boneMap.gun_and_righthand || null;
      try {
        if (!sightParent) {
          let best = null, bestN = -1;
          for (const it of geo.bones) {
            if (it.grp.parent && it.grp.parent !== geo.root) continue;
            let c = 0; it.grp.traverse(o => { if (o.isMesh && o.visible && !o.userData.taczHelper) c++; });
            if (c > bestN) { bestN = c; best = it.grp; }
          }
          sightParent = best || geo.root;
        }
        geo.root.updateMatrixWorld(true); sightParent.updateMatrixWorld(true);
        const mkAt = (parent, raw, name) => {
          const mk = new THREE.Object3D(); mk.name = name; const lp = raw.clone(); parent.worldToLocal(lp); mk.position.copy(lp); parent.add(mk); return mk;
        };
        sightNode = mkAt(sightParent, sightV, 'tacz_sight_marker');
        gripNode = mkAt(sightParent, gripV, 'tacz_grip_marker');
        leftNode = mkAt(sightParent, leftGrip, 'tacz_left_marker');
        // 弹匣/枪栓：挂到实际对应骨骼，跟随换弹/拉栓动画
        const pickBoneBox = (rx, preferTop) => {
          let best = null, score = -1e9;
          for (const [bn, node] of Object.entries(geo.boneMap || {})) {
            if (!rx.test(bn) || /release|and_|bullet|catch|mag_pos|size/i.test(bn)) continue;
            let vis = true, pn = node; while (vis && pn && pn !== geo.root) { pn = pn.parent; if (pn && pn.visible === false) vis = false; }
            if (!vis) continue;
            const r = this._taczMeshBox(node); if (!r.n || r.box.isEmpty()) continue;
            const c = r.box.getCenter(new THREE.Vector3()), sz = r.box.getSize(new THREE.Vector3());
            const sc = (preferTop ? c.y : 0) + sz.x * sz.y * sz.z * 40 + c.z * 0.01;
            if (sc > score) { score = sc; best = { node, raw: c }; }
          }
          return best;
        };
        const mb = pickBoneBox(/^mag(?:_standard|azine|_extended_\d+|extd_mag\d*)?$/i, false);
        if (mb) { mb.node.updateMatrixWorld(true); magNode = mkAt(mb.node, mb.raw, 'tacz_mag_marker'); }
        const bb = pickBoneBox(/bolt|charging|slide/i, true);
        if (bb) { bb.node.updateMatrixWorld(true); boltNode = mkAt(bb.node, bb.raw, 'tacz_bolt_marker'); }
      } catch (e) { sightNode = sightNode || null; }
      return { grip: gripV, sight: sightV, leftGrip, muzzle: muzzleV, sOff, relief, isPistol, hold, muzzleNode, sightNode, gripNode, leftNode, magNode, boltNode, sightParent, scale: s };
    },


    /* ===================== v96-M8.6：统一高质量第一人称手臂（程序化+顶点色合并，低 draw call，移动端友好） ===================== */
    _coloredGeom(geom, mat4, hex) {
      const g = geom.index ? geom.toNonIndexed() : geom.clone();
      if (geom.index) { try { geom.dispose(); } catch (e) {} }
      g.applyMatrix4(mat4);
      const col = new THREE.Color(hex), n = g.attributes.position.count, arr = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { arr[i * 3] = col.r; arr[i * 3 + 1] = col.g; arr[i * 3 + 2] = col.b; }
      g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
      return g;
    },
    _mergeColored(list) {
      let n = 0; for (const g of list) n += g.attributes.position.count;
      const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
      let o = 0;
      for (const g of list) {
        const cnt = g.attributes.position.count;
        pos.set(g.attributes.position.array, o); nor.set(g.attributes.normal.array, o); col.set(g.attributes.color.array, o);
        o += cnt * 3;
        try { g.dispose(); } catch (e) {}
      }
      const out = new THREE.BufferGeometry();
      out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      out.setAttribute('color', new THREE.BufferAttribute(col, 3));
      out.computeBoundingSphere(); out.computeBoundingBox();
      return out;
    },
    _armCapsule(a, b, r, color, out, scale) {
      const va = new THREE.Vector3(a[0], a[1], a[2]), vb = new THREE.Vector3(b[0], b[1], b[2]);
      const d = vb.clone().sub(va), len = d.length(); if (len < 1e-5) return;
      const mid = va.clone().add(vb).multiplyScalar(0.5), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
      const g = THREE.CapsuleGeometry ? new THREE.CapsuleGeometry(r, Math.max(0.002, len - r * 1.3), 3, 7) : new THREE.CylinderGeometry(r, r, len, 7, 1, false);
      const sc = scale || [1, 1, 1];
      out.push(this._coloredGeom(g, new THREE.Matrix4().compose(mid, q, new THREE.Vector3(sc[0], sc[1], sc[2])), color));
      try { g.dispose(); } catch (e) {}
    },
    _armEllipsoid(p, sc, color, out) {
      const g = new THREE.SphereGeometry(1, 9, 7);
      out.push(this._coloredGeom(g, new THREE.Matrix4().compose(new THREE.Vector3(p[0], p[1], p[2]), new THREE.Quaternion(), new THREE.Vector3(sc[0], sc[1], sc[2])), color));
      try { g.dispose(); } catch (e) {}
    },
    _makeHandGeo(kind, side) {
      const C = { glove: 0x1d2329, glove2: 0x232a31, pad: 0x2a343d, seam: 0x171c21 };
      const parts = []; const G1 = C.glove, G2 = C.glove2, P = C.pad;
      let wrist = [side * 0.022, -0.052, 0.033];
      if (kind === 'rail') {
        // 左手托护木：掌面在下，四指沿枪管方向排开向上包覆左侧，拇指从右侧扣住
        this._armEllipsoid([0, -0.037, 0.002], [0.032, 0.021, 0.049], G1, parts);
        this._armEllipsoid([0.006, -0.031, 0.004], [0.024, 0.014, 0.038], G2, parts);
        const zs = [0.033, 0.011, -0.011, -0.033];
        for (let i = 0; i < 4; i++) {
          const z = zs[i], r = 0.0084 - i * 0.0003;
          this._armCapsule([-0.002, -0.036, z], [-0.036, -0.023, z], r, G1, parts);
          this._armCapsule([-0.036, -0.023, z], [-0.030, 0.011, z - 0.002], r * 0.92, G2, parts);
          this._armEllipsoid([-0.040, -0.014, z], [0.0075, 0.010, 0.009], P, parts);
        }
        // 拇指
        this._armCapsule([0.019, -0.030, 0.029], [0.038, -0.010, 0.022], 0.0092, G1, parts);
        this._armCapsule([0.038, -0.010, 0.022], [0.032, 0.013, 0.010], 0.0086, G2, parts);
        // 腕口包边
        this._armEllipsoid([0, -0.050, 0.050], [0.030, 0.023, 0.030], 0x161b20, parts);
        wrist = [0, -0.050, 0.050];
      } else {
        // 握持手枪握把/垂直握把：掌背在侧，四指绕前方包覆至对侧，拇指扣在上方
        const sx = side * 0.031;
        this._armEllipsoid([sx, 0.010, 0.000], [0.025, 0.044, 0.034], G1, parts);
        this._armEllipsoid([sx + side * 0.010, 0.012, 0.002], [0.018, 0.036, 0.029], G2, parts);
        const ys = [0.044, 0.019, -0.006, -0.031];
        for (let i = 0; i < 4; i++) {
          const y = ys[i], r = 0.0088 - i * 0.0003;
          this._armCapsule([sx, y, -0.008], [side * 0.013, y - 0.002, -0.043], r, G1, parts);
          this._armCapsule([side * 0.013, y - 0.002, -0.043], [-side * 0.019, y - 0.006, -0.021], r * 0.92, G2, parts);
          // 指背/指节护垫
          this._armEllipsoid([sx + side * 0.007, y, -0.005], [0.008, 0.010, 0.014], P, parts);
        }
        // 拇指
        this._armCapsule([sx * 0.85, 0.053, 0.012], [side * 0.018, 0.055, -0.019], 0.0095, G1, parts);
        this._armCapsule([side * 0.018, 0.055, -0.019], [-side * 0.007, 0.047, -0.033], 0.0088, G2, parts);
        this._armEllipsoid([side * 0.024, 0.046, 0.019], [0.013, 0.017, 0.018], P, parts);
        this._armEllipsoid([side * 0.022, -0.052, 0.033], [0.030, 0.023, 0.030], 0x161b20, parts);
        wrist = [side * 0.022, -0.052, 0.033];
      }
      return { geo: this._mergeColored(parts), wrist };
    },
    _makeForearmGeo() {
      const C = { sleeve: 0x333c30, sleeve2: 0x293227, cuff: 0x13181c, pad: 0x252d35 };
      const parts = [];
      // 沿 +Y 从肘部(0)到腕部(1)；袖管略呈锥形
      const sleeve = new THREE.CylinderGeometry(0.032, 0.048, 1, 10, 3, false); sleeve.translate(0, 0.5, 0);
      parts.push(this._coloredGeom(sleeve, new THREE.Matrix4(), C.sleeve));
      // 战术袖口罗纹 + 腕带
      for (const it of [[0.84, 0.035, 0.017, C.sleeve2], [0.885, 0.036, 0.018, C.cuff], [0.93, 0.034, 0.020, C.cuff]]) {
        const y = it[0], r = it[1], h = it[2], col = it[3];
        const ring = new THREE.CylinderGeometry(r - 0.0015, r + 0.002, h, 10, 1, false); ring.translate(0, y, 0);
        parts.push(this._coloredGeom(ring, new THREE.Matrix4(), col));
      }
      // 前臂护肘贴片
      this._armEllipsoid([0.016, 0.26, 0.034], [0.030, 0.060, 0.016], C.pad, parts);
      return this._mergeColored(parts);
    },
    _buildHandRig(cal, gun) {
      const isPistol = !!cal.isPistol;
      const rHand = this._makeHandGeo('grip', 1);
      const lHand = isPistol ? this._makeHandGeo('pistolSupport', -1) : this._makeHandGeo('rail', 1);
      const forearmGeo = this._makeForearmGeo();
      // 单材质+顶点色：整只手/手臂合并为 1 个网格，整个 rig 仅 4 个 draw call（手机端友好）
      const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
      const group = new THREE.Group(); group.name = 'tacz_fp_arms';
      const handR = new THREE.Mesh(rHand.geo, mat); handR.name = 'tacz_arm_hand_r'; handR.frustumCulled = false;
      const handL = new THREE.Mesh(lHand.geo, mat); handL.name = 'tacz_arm_hand_l'; handL.frustumCulled = false;
      const armR = new THREE.Mesh(forearmGeo, mat); armR.name = 'tacz_arm_fore_r'; armR.frustumCulled = false;
      const armL = new THREE.Mesh(forearmGeo, mat); armL.name = 'tacz_arm_fore_l'; armL.frustumCulled = false;
      group.add(armR, armL, handR, handL);
      // anchor 本地肘部（进入画面右下/左下，位于镜头近处之外）
      const elbowR = isPistol ? [0.370, -0.370, 0.230] : [0.405, -0.375, 0.215];
      const elbowL = isPistol ? [-0.360, -0.370, 0.230] : [-0.400, -0.380, 0.215];
      return {
        group, mat, handR, handL, armR, armL, wristR: rHand.wrist, wristL: lHand.wrist, wristRVec: new THREE.Vector3(rHand.wrist[0], rHand.wrist[1], rHand.wrist[2]), wristLVec: new THREE.Vector3(lHand.wrist[0], lHand.wrist[1], lHand.wrist[2]), elbowR, elbowL,
        isPistol, kindL: isPistol ? 'pistolSupport' : 'rail', gunWid: gun.id,
        _aq: new THREE.Quaternion(), _qRoot: new THREE.Quaternion(), _qL: new THREE.Quaternion(), _qTmp: new THREE.Quaternion(),
        _v1: new THREE.Vector3(), _v2: new THREE.Vector3(), _v3: new THREE.Vector3(), _v4: new THREE.Vector3(), _v5: new THREE.Vector3(), _v6: new THREE.Vector3(),
        _v7: new THREE.Vector3(), _v8: new THREE.Vector3(), _v9: new THREE.Vector3(), _v10: new THREE.Vector3(), _v11: new THREE.Vector3(), _v12: new THREE.Vector3(),
        _qReload: new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.22, 0.16, isPistol ? 0.18 : -0.95, 'XYZ')),
        _qSprint: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.18, 0.10, -0.18, 'XYZ')),
        _qDown: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, -1, 0)),
        _up: new THREE.Vector3(0, 1, 0)
      };
    },
    _setForearmMesh(mesh, elbow, wrist) {
      const d = wrist.clone().sub(elbow), dist = d.length();
      if (dist < 1e-4) { mesh.visible = false; return; }
      mesh.visible = true;
      mesh.position.copy(elbow);
      mesh.quaternion.setFromUnitVectors(this._fpHookUp || (this._fpHookUp = new THREE.Vector3(0, 1, 0)), d.normalize());
      mesh.scale.set(1, dist, 1);
    },
    _updateHandRig(rec, p, ads, sf) {
      const rig = rec.handRig, a = rec.anchor; if (!rig || !rig.group) return;
      try {
        a.updateWorldMatrix(true, true);
        const rootBone = rec.sightParent || rec.geo.root; if (!rootBone) return;
        a.getWorldQuaternion(rig._aq); rig._aq.invert();
        const qRoot = rig._qRoot; rootBone.getWorldQuaternion(qRoot); qRoot.premultiply(rig._aq);
        const localPos = (node, out) => { node.getWorldPosition(out); a.worldToLocal(out); return out; };
        const gripP = rec.calibrate && rec.calibrate.gripNode ? localPos(rec.calibrate.gripNode, rig._v1) : rig._v1.set(0, 0, 0);
        const baseL = rec.calibrate && rec.calibrate.leftNode ? localPos(rec.calibrate.leftNode, rig._v2) : rig._v2.set(0, -0.05, -0.18);
        // 右手：始终贴住真实握把标记，随 root/后坐/换弹动画移动
        rig.handR.position.copy(gripP); rig.handR.quaternion.copy(qRoot);
        // 左手：默认护木/前握把；换弹时按弹匣/枪栓标记做过渡；冲刺单手持枪时略收
        const qL = rig._qL.copy(qRoot);
        const targetL = rig._v4.copy(baseL);
        const reloading = !!p.reloading && !(p.medT > 0);
        if (reloading) {
          const u = clamp(1 - (p.reloadT || 0) / (p.reloadT0 || 1), 0, 1);
          const smooth = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
          const magP = rec.magNode ? localPos(rec.magNode, rig._v5) : rig._v5.copy(gripP).add(rig._v9.set(0, -0.07, -0.06).applyQuaternion(qRoot));
          const boltP = rec.boltNode ? localPos(rec.boltNode, rig._v6) : rig._v6.copy(magP).add(rig._v10.set(0, 0.06, -0.05).applyQuaternion(qRoot));
          const offGrip = rig._v7.set(-0.030, -0.020, 0.024).applyQuaternion(qRoot);
          const downV = rig._v8.set(0, -1, 0).applyQuaternion(qRoot);
          const backV = rig._v9.set(0, 0, 1).applyQuaternion(qRoot);
          const magHand = rig._v10.copy(magP).add(offGrip);
          const boltHand = rig._v11.copy(boltP);
          const ease = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
          if (u < 0.18) targetL.copy(baseL).lerp(magHand, ease(u / 0.18));
          else if (u < 0.42) targetL.copy(magHand).addScaledVector(downV, 0.070 * Math.sin(Math.PI * clamp((u - 0.18) / 0.24, 0, 1)));
          else if (u < 0.62) targetL.copy(magHand);
          else if (u < 0.82 && rec.reloadEmpty) targetL.copy(boltHand).addScaledVector(backV, 0.052 * Math.sin(Math.PI * clamp((u - 0.62) / 0.20, 0, 1)));
          else if (u < 0.84) targetL.copy(magHand);
          else targetL.copy(magHand).lerp(baseL, ease((u - 0.84) / 0.16));
          // 换弹手部翻转：托举/抓握弹匣更自然
          const rotK = u < 0.18 ? ease(u / 0.18) : (u > 0.84 ? 1 - ease((u - 0.84) / 0.16) : 1);
          rig._qTmp.copy(qRoot).multiply(rig._qReload); qL.slerp(rig._qTmp, rotK);
        } else if (sf > 0.01 && !rig.isPistol && p._sprintStyle === 0) {
          // 单手举枪冲刺：左手略向下后收，避免手臂横挡准星
          const k = clamp(sf, 0, 1) * 0.72;
          targetL.copy(baseL).addScaledVector(rig._v8.set(0, -1, 0).applyQuaternion(qRoot), 0.045 * k).addScaledVector(rig._v9.set(0, 0, 1).applyQuaternion(qRoot), 0.030 * k);
          rig._qTmp.copy(qRoot).multiply(rig._qSprint); qL.slerp(rig._qTmp, k);
        }
        rig.handL.position.copy(targetL); rig.handL.quaternion.copy(qL);
        // 前臂：肘部固定在 anchor 本地，每一帧朝向腕部（手腕点随手部姿态变换）
        const wR = rig._v11.copy(rig.wristRVec || rig._v11.set(0, -0.05, 0.03)).applyQuaternion(rig.handR.quaternion).add(gripP);
        const wL = rig._v12.copy(rig.wristLVec || rig._v12.set(0, -0.05, 0.03)).applyQuaternion(qL).add(targetL);
        this._setForearmMesh(rig.armR, rig._v7.set(rig.elbowR[0], rig.elbowR[1], rig.elbowR[2]), wR);
        this._setForearmMesh(rig.armL, rig._v8.set(rig.elbowL[0], rig.elbowL[1], rig.elbowL[2]), wL);
      } catch (e) { this.errors.push('arms: ' + String(e && e.message || e)); }
    },

    /* 第一人称视模：模型组挂在相机上（独立层，不依赖游戏原有程序化枪模）；返回记录对象 */
    makeFirstPerson(wid, opts) {
      opts = opts || {};
      const gun = this.getGun(wid); if (!gun) return null;
      const geo = this.buildModel(gun.id, { lod: false, cache: false, anisotropy: 4 }); if (!geo) return null;
      // 配件：通用映射游戏六槽改装；缺失项记录 skipped，不静默丢关键配置（先装配再校准握把/瞄具/枪口）
      const attIds = this.attachmentIdsFor(gun, opts);
      const att = this.attachParts(geo, gun, attIds); att.proxyBarrel = this.addBarrelProxy(geo, opts);
      const cal = this._calibrateFirstPerson(geo, att, gun);
      const anchor = new THREE.Group(); anchor.name = 'tacz_fp_anchor';
      const fit = new THREE.Group(); fit.name = 'tacz_fp_fit';
      const s = geo.autoScale;
      fit.scale.setScalar(s);
      // 以真实握把为 WeaponAnchor 原点：modelWrap 内平移抵消握把坐标（raw 单位，随 fit.scale 缩放）
      const modelWrap = new THREE.Group(); modelWrap.position.set(-cal.grip.x, -cal.grip.y, -cal.grip.z); modelWrap.add(geo.root);
      fit.add(modelWrap); anchor.add(fit);
      // 世界坐标下枪口位置（用于火光/音效定位）；每帧由 muzzleNode 世界矩阵更新，兼容动画与附件
      const muzzle = new THREE.Object3D(); muzzle.name = 'tacz_fp_muzzle';
      muzzle.position.set((cal.muzzle.x - cal.grip.x) * s, (cal.muzzle.y - cal.grip.y) * s, (cal.muzzle.z - cal.grip.z) * s);
      anchor.add(muzzle);
      // v96：第一人称枪口火光挂在 TACZ 锚点枪口上，供 game.viewRoot.userData.flash / 弹道曳光取世界坐标
      let flash = null;
      try {
        const fmat = new THREE.SpriteMaterial({ map: (typeof muzzleTex === 'function' ? muzzleTex() : null), color: 0xffd28a, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
        flash = new THREE.Sprite(fmat); flash.name = 'tacz_fp_flash'; flash.scale.setScalar(0.42); flash.position.copy(muzzle.position); flash.visible = false; anchor.add(flash);
      } catch (e) {}
      const animator = CORE.createAnimator(geo, gun.anim ? gun.anim.clips : {}, (effect, clipName, ev) => { G.TaczAudio.playEvent(gun, effect, { spatial: null, clip: clipName }); });
      // v96-M8.6：统一第一人称手臂（低 draw call 顶点色合并网格，随握把/护木/弹匣/枪栓标记运动）
      let handRig = null;
      try { handRig = this._buildHandRig(cal, gun); anchor.add(handRig.group); } catch (e) { handRig = null; this.errors.push('buildArms: ' + String(e && e.message || e)); }
      // 初始姿态：static_idle / idle
      const idleName = ['static_idle', 'idle', 'idle_stand'].find(n => gun.anim && gun.anim.clips[n]);
      if (idleName) animator.play(idleName, { loop: true, silent: true });
      return { gun, geo, anchor, fit, muzzle, muzzleNode: cal.muzzleNode, sightNode: cal.sightNode, gripNode: cal.gripNode, leftNode: cal.leftNode, magNode: cal.magNode, boltNode: cal.boltNode, sightParent: cal.sightParent, calibrate: cal, flash, animator, idleName, state: 'idle', lastFireT: (opts.lastFireT != null ? opts.lastFireT : -99), lastReloading: false, lastWid: gun.id, att, autoScale: s, isPistol: cal.isPistol, hold: cal.hold, arms: handRig ? handRig.group : null, handRig, presentationKey: this.presentationKey(opts), created: performance.now(), moving: false, moveHoldT: 0, lifecycle: 'alive' };
    },

    /* v96-M8.1：第一人称生命周期（死亡/死亡镜头/观战/暂停隐藏，复活安全复用或重建，退出销毁） */
    setFirstPersonVisible(visible, reason) {
      const rec = this._vmRec;
      if (rec) {
        if (rec.anchor) rec.anchor.visible = !!visible;
        if (rec.flash) rec.flash.visible = false;
        if (rec.arms) rec.arms.visible = !!visible;
      }
      this._fpVisible = !!visible; this._fpHideReason = reason || '';
      return this._fpVisible;
    },
    onPlayerDeath(game, p, reason) {
      const rec = this._vmRec;
      if (this._fpLifecycle === 'dead' && rec && rec.anchor && !rec.anchor.visible) return false;
      this._fpLifecycle = 'dead'; this._fpHideReason = reason || 'death';
      this.setFirstPersonVisible(false, reason || 'death');
      if (rec) {
        rec.state = 'idle';
        try { if (rec.animator && rec.animator.stop) rec.animator.stop(); } catch (e) {}
        rec.lastReloading = false; rec.lastFireT = p ? (p.lastFireT != null ? p.lastFireT : -99) : -99;
        rec.moving = false; rec.moveHoldT = 0;
      }
      if (p) {
        p.fireHeld = false; p.adsHeld = false; p.adsK = 0; p.reloading = false; p.reloadT = 0; p._sprintVis = 0;
      }
      return true;
    },
    onPlayerRespawn(game, p) {
      this._fpLifecycle = 'alive'; this._fpHideReason = '';
      const rec = this._vmRec;
      if (rec && p) {
        const key = this.presentationKey(p);
        const wid = this.resolveId(p.weapon);
        if (rec.lastWid === wid && rec.presentationKey === key) {
          try { rec.animator.stop(); } catch (e) {}
          rec.state = 'idle'; rec.lastReloading = false; rec.lastFireT = -99; rec.moving = false; rec.moveHoldT = 0;
          if (rec.idleName) { try { rec.animator.play(rec.idleName, { loop: true, silent: true, restart: true }); } catch (e2) {} }
          if (rec.animator.play('draw', { loop: false, fade: 0.08, restart: true })) rec.state = 'draw';
          rec.anchor.visible = true; if (rec.flash) rec.flash.visible = false;
          if (rec.arms) rec.arms.visible = true;
          this._fpVisible = true;
          return true;
        }
        this._destroyVm();
      }
      this._fpVisible = true;
      return false;
    },
    releaseFirstPerson() { try { this._destroyVm(); } catch (e) {} this._fpLifecycle = 'idle'; this._fpVisible = false; this._fpHideReason = 'release'; },

    /* 第一人称每帧更新：由 Game.syncViewmodel 末尾调用；返回 true 表示已接管显示（隐藏原程序化枪模） */
    updateFirstPerson(game, dt, p, vm, scoped, third) {
      if (!this.active) return false;
      const gun = this.getGun(p.weapon); if (!gun) { if (this._vmRec) { this._destroyVm(); } return false; }
      const w = p.wdef; if (w && w.melee) { this._destroyVm(); return false; }
      // 第三人称：第一人称视模不显示，交由角色模型的 TaCZ LOD 挂枪（见 buildActorGun）
      if (third) { if (this._vmRec && this._vmRec.anchor) this._vmRec.anchor.visible = false; if (this._vmRec && this._vmRec.flash) this._vmRec.flash.visible = false; return false; }
      // v96-M8.1：仅存活 + 战斗 playing + 未暂停时允许显示/推进第一人称枪械；死亡/结束/观战/暂停立即隐藏且不推进动画
      const aliveOk = !!p.alive && game.state === 'battle' && game.subState === 'playing' && !game.paused;
      if (!aliveOk) {
        if (!p.alive) this.onPlayerDeath(game, p, game.subState || 'dead');
        else if (this._fpLifecycle === 'alive') { this._fpLifecycle = 'hidden'; this.setFirstPersonVisible(false, game.paused ? 'paused' : (game.subState || game.state || 'inactive')); }
        return true;
      }
      if (this._fpLifecycle === 'dead') this.onPlayerRespawn(game, p);
      else if (this._fpLifecycle === 'hidden') { this._fpLifecycle = 'alive'; this._fpHideReason = ''; this._fpVisible = true; }
      const presKey = this.presentationKey(p);
      if (!this._vmRec || this._vmRec.lastWid !== gun.id || this._vmRec.presentationKey !== presKey) {
        if (this._vmRec && this._vmRec.state !== 'put_away') G.TaczAudio.playDisplay(this._vmRec.gun, 'put_away');
        this._destroyVm();
        const rec = this.makeFirstPerson(gun.id, { weapon: p.weapon, optic: p.optic, atts: p.atts, lastFireT: p.lastFireT }); if (!rec) return false;
        game.camera.add(rec.anchor);
        this._vmRec = rec;
        if (vm) vm.userData.flash = rec.flash;
        // 首次取出播放 draw 动画与 display 原始 draw 音效（事件音存在时不重复）
        if (rec.animator.play('draw', { loop: false, fade: 0.08 })) { rec.state = 'draw'; if (!G.TaczAudio.hasClipAudio(gun, 'draw')) G.TaczAudio.playDisplay(gun, 'draw'); }
      }
      const rec = this._vmRec; const a = rec.anchor;
      // v96-M8.2：帧时长安全钳制（不处理负 dt/异常大 dt，避免动画时间倒退或瞬移）；顺序固定：读状态→移动迟滞→决定动画→Animator 单次 update→姿态→anchor→附着物
      const stepDt = Math.max(0, Math.min(0.05, Number.isFinite(dt) ? dt : 0));
      const ads = clamp(p.adsK || 0, 0, 1);
      const hold = rec.hold || this.anchor; const basePos = hold.pos, adsPos = hold.ads, baseRot = hold.rot;
      // 背景/状态偏移（轻量低频叠加；TaCZ 原始动画负责骨骼，anchor 仅保留很轻的整体呼吸感且 ADS 明显降低）
      const t = game.time || 0;
      const spd = Math.max(0, Number.isFinite(p.speedNow) ? p.speedNow : 0);
      const canStride = p.stance === 'stand';
      if (rec.moving && !canStride) { rec.moving = false; rec.moveHoldT = 0; }
      else if (!rec.moving && canStride && spd > 0.32) { rec.moving = true; rec.moveHoldT = 0; }
      if (rec.moving) {
        if (spd < 0.16 || !canStride) { rec.moveHoldT = (rec.moveHoldT || 0) + stepDt; if (rec.moveHoldT >= 0.14) { rec.moving = false; rec.moveHoldT = 0; } }
        else rec.moveHoldT = 0;
      }
      const moving = rec.moving;
      const sf = clamp(p._sprintVis || 0, 0, 1);
      // 冲刺视觉迟滞（进入 0.34 / 退出 0.18），避免贴墙/减速时 run 与 walk 来回切闪
      const sprintVis = spd > 2.0 && sf > (rec.sprintVis ? 0.18 : 0.34);
      rec.sprintVis = sprintVis;
      const bobAmp = moving ? Math.min(1, spd / 5) * (1 - ads * 0.84) * (1 - sf * 0.55) : 0;
      const bobT = Number.isFinite(p.bobT) ? p.bobT : 0;
      const bx = Math.cos(bobT) * 0.0018 * bobAmp, by = Math.sin(bobT * 2) * 0.0015 * bobAmp;
      const kick = Number.isFinite(p.kick) ? p.kick : 0;
      let px = lerp(basePos[0], adsPos[0], ads), py = lerp(basePos[1], adsPos[1], ads), pz = lerp(basePos[2], adsPos[2], ads);
      px += bx; py += by - Math.abs(kick) * 0.10; pz += kick * 1.0;
      const adsRot = hold.adsRot || [0, 0, 0];
      let rx = lerp(baseRot[0], adsRot[0], ads) + kick * 2.6, ry = lerp(baseRot[1], adsRot[1], ads), rz = lerp(baseRot[2], adsRot[2], ads);
      // 冲刺姿态（单手/双手与游戏既有 p._sprintVis / p._sprintStyle 一致）：压低/抬起视模
      if (sf > 0.01 && !p.reloading && !(p.medT > 0)) {
        const one = (p._sprintStyle === 0);
        if (one) { rx -= sf * 0.48; ry += sf * 0.36; rz += sf * 0.18; py += sf * 0.045; px -= sf * 0.02; }
        else { rx += sf * 0.10; ry += sf * 0.48; rz -= sf * 0.10; py -= sf * 0.065; px -= sf * 0.055; }
      }
      if (p.medT > 0) { const mk = 1 - clamp(p.medT / (p.medT0 || 1.45), 0, 1); const up = Math.sin(clamp(mk / 0.18, 0, 1) * Math.PI * 0.5) * Math.min(1, Math.max(0, (1 - mk) / 0.16)); rz += up * 0.58; rx += up * 0.22; py -= up * 0.19; px += up * 0.06; }
      if (p.vaultT > 0) { const vk = 1 - clamp(p.vaultT / (p.vaultDur || 0.55), 0, 1); const vsw = Math.sin(vk * Math.PI); rx -= vsw * 0.38; ry += vsw * 0.16; py -= vsw * 0.08; }
      if (p.throwAnimT > 0) { rx -= 0.2; rz += 0.25; }
      a.position.set(px, py, pz); a.rotation.set(rx, ry, rz);
      // 状态机（动画 + 事件）
      const A = rec.animator, clips = gun.anim ? gun.anim.clips : {};
      const has = n => !!(n && clips[n]);
      const reloading = !!p.reloading;
      if (reloading && !rec.lastReloading) {
        // 战术/空仓换弹：仍按弹药量选择；若缺省用通用程序化姿态
        const empty = (p.mag <= 0), xmag = !!(rec.att && rec.att.attached && rec.att.attached.some(a => a.slot === 'extended_mag'));
        const names = empty ? (xmag ? ['reload_empty_xmag', 'reload_empty', 'reload_tactical_xmag', 'reload_tactical'] : ['reload_empty', 'reload_tactical']) : (xmag ? ['reload_tactical_xmag', 'reload_tactical', 'reload_empty_xmag', 'reload_empty'] : ['reload_tactical', 'reload_empty']);
        const rn = names.find(has);
        rec.reloadEmpty = empty;
        if (rn) { A.play(rn, { loop: false, fade: 0.08 }); rec.state = 'reload'; if (!G.TaczAudio.hasClipAudio(gun, rn)) G.TaczAudio.playDisplay(gun, rn.replace(/_xmag$/, '')); } else rec.state = 'reload';
      } else if (!reloading && rec.lastReloading) {
        if (has(rec.idleName)) { A.play(rec.idleName, { loop: true, fade: 0.12 }); rec.state = 'idle'; }
      }
      rec.lastReloading = reloading;
      // 开火：p.lastFireT 更新时播放 shoot（非循环）；换弹/切枪期间不打断换弹动画
      const fireDt = (p.lastFireT != null) ? (t - p.lastFireT) : 99;
      if (p.lastFireT !== rec.lastFireT) {
        rec.lastFireT = p.lastFireT;
        if (fireDt < 0.14 && !reloading && rec.state !== 'draw') {
          if (has('shoot')) { A.play('shoot', { loop: false, restart: true, fade: 0.02 }); rec.state = 'fire'; }
          else rec.state = 'fire';
        }
      }
      // 原始行走/奔跑/开镜/检视状态机：换弹/切枪优先；开镜 > 奔跑 > 行走 > idle，ADS_up 播完保持瞄准末帧等待 ADS_down
      if (!reloading && rec.state !== 'draw') {
        if (rec.state === 'put_away') { /* 等收枪动画播完或切枪计时到点换新枪 */ }
        else if (rec.state === 'inspect' && (fireDt < 0.12 || p.switchT > 0 || moving || ads > 0.56 || sprintVis)) { if (has(rec.idleName)) A.play(rec.idleName, { loop: true, fade: 0.08 }); rec.state = 'idle'; }
        if (rec.state !== 'inspect' && rec.state !== 'put_away') {
          const aimOn = ads > (rec.state === 'ads' || rec.state === 'adsDown' ? 0.56 : 0.72);
          const holdingAim = rec.state === 'ads' && ads > 0.56;
          const playingAimDown = rec.state === 'adsDown' && A.currentName === 'ADS_down' && !A.finished;
          const playingShoot = rec.state === 'fire' && A.currentName === 'shoot' && !A.finished;
          let desired = null, nextState = 'idle', loop = true;
          if (fireDt < 0.14) { /* shoot 保持 */ }
          else if (playingShoot || playingAimDown || holdingAim) { /* 等当前非循环动作播完 / 保持瞄准末帧 */ }
          else if (aimOn) {
            if (has('ADS_up')) { desired = 'ADS_up'; nextState = 'ads'; loop = false; }
            else { desired = rec.idleName; nextState = 'ads'; loop = true; }
          } else if (rec.state === 'ads' || rec.state === 'adsDown') {
            if (has('ADS_down')) { desired = 'ADS_down'; nextState = 'adsDown'; loop = false; }
            else { desired = rec.idleName; nextState = 'idle'; loop = true; }
          } else if (sprintVis && has('run')) { desired = 'run'; nextState = 'move'; loop = true; }
          else if (moving && has('walk_forward')) { desired = 'walk_forward'; nextState = 'move'; loop = true; }
          else { desired = rec.idleName; nextState = 'idle'; loop = true; }
          if (desired) {
            if (A.currentName !== desired || (!A.current && !A.finished)) A.play(desired, { loop, fade: 0.10 });
            if (rec.state !== nextState) rec.state = nextState;
          }
        }
      }
      let evOut = null;
      try { evOut = A.update(stepDt); } catch (e) { this.errors.push('anim: ' + String(e && e.message || e)); }
      // 非循环动画结束回落 idle（draw / fire / reload 结束后）
      if (A.finished && rec.state !== 'idle') {
        if (rec.state === 'reload' && reloading) { /* 换弹动画比游戏换弹时长略短时保持末帧（Animator 已 clamp 并应用末帧，不重复采样/应用） */ }
        else if (rec.state === 'ads' && ads > 0.5 && A.currentName === 'ADS_up') { /* 开镜保持 ADS_up 末帧，等待松镜播 ADS_down（Animator 已应用末帧，不重复应用） */ }
        else if (rec.state !== 'reload' || !reloading) {
          if (has(rec.idleName)) A.play(rec.idleName, { loop: true, fade: 0.12 });
          rec.state = 'idle';
        }
      }
      // 没有换弹动画时：程序化下压 + 弹匣偏移（保留原始武器逻辑手感；不覆盖有完整动画的枪械）
      if (reloading && !has('reload_tactical') && !has('reload_empty')) {
        const k = 1 - clamp(p.reloadT / (p.reloadT0 || 1), 0, 1); const dip = Math.sin(Math.min(1, k * 1.6) * Math.PI);
        a.rotation.x -= dip * 0.34; a.rotation.z += dip * 0.46; a.position.y -= dip * 0.10; a.position.x -= dip * 0.03;
      }
      // 程序化弹匣（没有 reload 动画且模型有 mag 骨骼时）——不单独实现，原始动画覆盖
      // v96-M8.5：ADS 使用当前动画姿态下的真实 sight marker 动态对齐相机中心轴（含 root 动画偏移），保持平滑
      if (ads > 0.001 && rec.sightNode) {
        try {
          if (!rec._sightLocal) { rec._sightLocal = new THREE.Vector3(); rec._adsTarget = new THREE.Vector3(); rec._adsRotV = new THREE.Vector3(); }
          rec.anchor.updateWorldMatrix(false, true);
          rec.sightNode.getWorldPosition(rec._sightLocal); rec.anchor.worldToLocal(rec._sightLocal);
          const ar = hold.adsRot || [0, 0, 0];
          rec._adsTarget.set(rec._sightLocal.x, rec._sightLocal.y, rec._sightLocal.z).applyEuler(new THREE.Euler(ar[0], ar[1], ar[2], 'XYZ'));
          const tx = -rec._adsTarget.x, ty = -rec._adsTarget.y, tz = -(rec.calibrate ? rec.calibrate.relief : 0.38) - rec._adsTarget.z;
          a.position.x = lerp(a.position.x, tx, ads);
          a.position.y = lerp(a.position.y, ty, ads);
          a.position.z = lerp(a.position.z, tz, ads);
        } catch (e) {}
      }
      // 显示规则：高倍镜开镜隐藏视模（与旧逻辑一致）；机瞄保持
      const iron = !p.optic || p.optic === 'iron';
      const show = !(scoped && ads > 0.78 && !iron);
      a.visible = show;
      rec.geo.root.visible = true;
      // v96-M8.4：每帧按当前姿态/附件骨骼世界矩阵更新真实枪口，火光不再使用创建时静态位置
      try {
        if (rec.muzzleNode) {
          rec.anchor.updateWorldMatrix(true, true);
          if (!rec._muzzleWorld) rec._muzzleWorld = new THREE.Vector3();
          rec.muzzleNode.getWorldPosition(rec._muzzleWorld);
          rec.anchor.worldToLocal(rec._muzzleWorld); rec.muzzle.position.copy(rec._muzzleWorld);
        }
      } catch (e) {}
      if (rec.flash) {
        const fm = (p.lastFireT != null && t - p.lastFireT >= 0 && t - p.lastFireT < 0.055 && !reloading && rec.state !== 'draw');
        rec.flash.visible = show && fm;
        if (fm) { rec.flash.position.copy(rec.muzzle.position); rec.flash.material.rotation = (p.lastFireT * 97.0) % 6.28318; }
      }
      if (vm) vm.userData.flash = rec.flash;
      // v96-M8.6：手臂跟随真实握把/护木/弹匣/枪栓标记（低 draw call）
      this._updateHandRig(rec, p, ads, sf);
      // 记录调试指标（仅诊断开关开启时记录，正式运行不产生日志/环形缓存）
      rec.lastPos = [px, py, pz]; rec.lastAds = ads;
      const _dbg = this.debug;
      const _dbgWanted = !!(G.S && G.S.settings && G.S.settings.vmDebug);
      if (_dbg._settingWanted === undefined) _dbg._settingWanted = _dbgWanted;
      if (_dbgWanted !== _dbg._settingWanted) { _dbg._settingWanted = _dbgWanted; this.setDebug({ enabled: _dbgWanted, overlay: _dbgWanted }); }
      if (_dbg.enabled || _dbg.overlay) this._updateDebug(game, p, rec);
      return true;
    },

    _destroyVm() {
      const rec = this._vmRec; if (!rec) return;
      try { if (rec.anchor) { if (rec.anchor.parent) rec.anchor.parent.remove(rec.anchor); rec.anchor.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.isSprite && o.material) o.material.dispose(); else if (o.material && !o.isSprite) { const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach(m => { try { m.dispose(); } catch (e) {} }); } }); } } catch (e) {}
      this._vmRec = null;
    },

    /* 第三人称/角色挂枪：返回含 userData.muzzle 的轻量 Group（使用 LOD 模型并合并渲染）；正式无资源时由调用方显式放缺失标记，绝不回退旧程序化枪模 */
    _disposeGunGeo(geo) {
      if (!geo || !geo.root) return;
      try { geo.root.traverse(o => { if (o.geometry) { try { o.geometry.dispose(); } catch (e) {} } if (o.material && !o.isSprite) { const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach(m => { try { m.dispose(); } catch (e) {} }); } }); } catch (e) {}
    },
    _actorFit(geo, wrap) {
      const s = Math.max(0.18, Math.min(2.4, 0.95 / Math.max(geo.bounds.size[0], geo.bounds.size[1], geo.bounds.size[2], 0.01)));
      const c = geo.bounds; const cx = (c.min[0] + c.max[0]) * 0.5, cy = (c.min[1] + c.max[1]) * 0.5, cz = (c.min[2] + c.max[2]) * 0.5;
      geo.root.scale.setScalar(s); geo.root.position.set(-cx * s, -cy * s, -cz * s);
      if (wrap) wrap.add(geo.root);
      const mz = new THREE.Object3D(); mz.name = 'muzzle';
      try { const wp = new THREE.Vector3(); geo.root.updateMatrixWorld(true); geo.muzzle.getWorldPosition(wp); wp.multiplyScalar(s); mz.position.set(wp.x - cx * s, wp.y - cy * s, wp.z - cz * s); } catch (e) { mz.position.set(0, 0, -0.5); }
      return { s, mz };
    },
    buildActorGun(wid, opts) {
      opts = opts || {};
      if (!this.active) return null;
      const gun = this.getGun(wid); if (!gun) return null;
      let geo = null; try { geo = this.buildModel(gun.id, { lod: true, cache: false, anisotropy: 1, frustumCulled: false }); } catch (e) { return null; }
      if (!geo) return null;
      const wrap = new THREE.Group(); wrap.name = 'tacz_actor_' + gun.id;
      const req = this.attachmentIdsFor(gun, { weapon: wid, optic: opts.optic, atts: opts.atts || [] });
      let fit = this._actorFit(geo, wrap);
      // 第三人称沿用同一配件语义；LOD 缺安装点时按需回退到官方全模型（仅当请求了配件且 LOD 一个也挂不上），避免静默丢配件。
      let att = this.attachParts(geo, gun, req);
      let usedLod = true, fallback = false;
      const requested = Object.keys(req).length;
      if (requested > 0 && att.attached.length === 0) {
        let full = null; try { full = this.buildModel(gun.id, { lod: false, cache: false, anisotropy: 1, frustumCulled: false }); } catch (e) {}
        if (full) {
          if (geo.root.parent) geo.root.parent.remove(geo.root); this._disposeGunGeo(geo);
          geo = full; fit = this._actorFit(geo, wrap);
          att = this.attachParts(geo, gun, req);
          usedLod = false; fallback = true;
        }
      }
      wrap.userData.attachments = { attached: att.attached.map(a => ({ slot: a.slot, id: a.id, integrated: !!a.integrated })), skipped: att.skipped, requested, fallback };
      wrap.add(fit.mz); wrap.userData.muzzle = fit.mz; wrap.userData.tacz = true; wrap.userData.wid = gun.id; wrap.userData.lod = usedLod; wrap.userData.lodFallback = fallback;
      return wrap;
    },

    /* 本地 ZIP 导入（设置面板按钮调用）：只保留与现有武器库匹配/映射的枪械，避免一次解析全部资源占用内存 */
    async importZip(file, opts) {
      opts = opts || {};
      try {
        const buf = await file.arrayBuffer();
        const files = await unpkgZip(buf);
        return await this.importFiles(files, opts);
      } catch (e) { this.errors.push('importZip: ' + String(e && e.message || e)); return { ok: false, error: String(e && e.message || e), guns: 0 }; }
    },

    async importFiles(files, opts) {
      opts = opts || {};
      try {
        const bundle = await packToBundle(files, opts);
        const r = this.registerBundle(bundle, { source: 'local-import' });
        if (r && r.ok) { try { r.cached = await this.cacheBundle(bundle); } catch (eC) { r.cached = false; } }
        this.lastImport = { source: bundle.source, guns: Object.fromEntries(Object.entries(bundle.guns).map(([id, g]) => { const rg = this.guns[id] || g; return [id, { namespace: CORE.splitRef(g.display && g.display.model || '').ns, clips: Object.keys(g.anim && g.anim.clips || {}).length, soundRefs: Object.values(g.sounds || {}).reduce((n, a) => n + (Array.isArray(a) ? a.length : 0), 0), sounds: Object.values(rg.sounds || {}).reduce((n, a) => n + (Array.isArray(a) ? a.length : 0), 0), attachments: Object.values(g.attachments || {}).reduce((n, a) => n + a.length, 0), warnings: g.warnings || [] }]; })) };
        r.source = bundle.source; r.report = this.lastImport;
        return r;
      } catch (e) { this.errors.push('importFiles: ' + String(e && e.message || e)); return { ok: false, error: String(e && e.message || e), guns: 0 }; }
    },

    stats() {
      const ids = Object.keys(this.guns);
      return { active: this.active, guns: ids.length, ids, mapped: this.mappedGuns(), missingActive: this.activeMissing(), readyActive: this.hasAllActiveResources(), cacheState: this.cacheState, bundles: this.bundles.length, warnings: this.warnings.length, errors: this.errors.slice(0, 8), audio: G.TaczAudio ? G.TaczAudio.stats() : null, texCache: CORE.texCacheStats ? CORE.texCacheStats() : null, vm: this._vmRec ? { wid: this._vmRec.lastWid, state: this._vmRec.state, clip: this._vmRec.animator.currentName, bones: this._vmRec.geo.stats } : null };
    }
  };

  /* ============================================================
   * G.TaczAudio — WebAudio 原始 OGG 样本层：3D 定位/低通/距离/声部池/压缩限幅/后台恢复
   * ============================================================ */
  const TA = G.TaczAudio = {
    buffers: new Map(), loading: new Map(), failed: new Map(),
    maxVoices: 24, voices: 0, played: 0, dropped: 0, decoded: 0, failedCount: 0, lastOther: 0, _bus: null, _preT: 0,
    _voiceRegs: new Set(), _preempted: 0,
    // 解码后的 PCM 远大于 OGG；设置 LRU 上限，整包逐枪使用时不会无限增长。
    _bytes: 0, _lastUse: new Map(), _evictions: 0, _pin: new Set(), maxBytes: (G.Game && G.Game.isTouch ? 96 : 192) * 1024 * 1024,
    ensure() {
      const ctx = (G.AUD && G.AUD.ctx) || null; if (!ctx) return null;
      if (!this._bus || this._busCtx !== ctx) {
        try {
          const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -12; comp.knee.value = 18; comp.ratio.value = 6; comp.attack.value = 0.003; comp.release.value = 0.2;
          const g = ctx.createGain(); g.gain.value = 0.95; comp.connect(g); g.connect((G.AUD && G.AUD.master) || ctx.destination);
          this._bus = comp; this._busCtx = ctx;
          if (!this._visHooked) {
            this._visHooked = true;
            document.addEventListener('visibilitychange', () => { try { if (!document.hidden && ctx.state === 'suspended') ctx.resume(); } catch (e) {} });
          }
        } catch (e) { this._bus = null; }
      }
      return { ctx, out: this._bus || (G.AUD && G.AUD.master) || ctx.destination };
    },
    _storeBuffer(url, buf) {
      const old = this.buffers.get(url); if (old) this._bytes -= (old.length || 0) * (old.numberOfChannels || 1) * 4;
      this.buffers.set(url, buf); this._lastUse.set(url, performance.now());
      this._bytes = Math.max(0, this._bytes) + (buf.length || 0) * (buf.numberOfChannels || 1) * 4;
      const cap = (navigator.maxTouchPoints > 0 ? 96 : 192) * 1024 * 1024; this.maxBytes = cap;
      while (this._bytes > cap && this.buffers.size > 1) {
        // v96-M2：当前持枪的 shoot/draw 主样本优先保留（手机 96MB 上限下，换枪事件音/第三人称声不会把玩家自己的枪声挤出 LRU）
        let oldest = null, ts = Infinity, fb = null, ft = Infinity;
        for (const [u, t] of this._lastUse) {
          if (u === url || !this.buffers.has(u)) continue;
          if (t < ft) { fb = u; ft = t; }
          if (!this._pin.has(u) && t < ts) { oldest = u; ts = t; }
        }
        if (!oldest) oldest = fb;
        if (!oldest) break;
        const b = this.buffers.get(oldest); this._bytes -= (b.length || 0) * (b.numberOfChannels || 1) * 4;
        this.buffers.delete(oldest); this._lastUse.delete(oldest); this._evictions++;
      }
      this._bytes = Math.max(0, this._bytes);
    },
    getBuffer(url) {
      if (this.buffers.has(url)) { this._lastUse.set(url, performance.now()); return this.buffers.get(url); }
      if (this.loading.has(url) || this.failed.has(url)) return null;
      const ctx = (G.AUD && G.AUD.ctx) || null; if (!ctx || !url) return null;
      this.loading.set(url, true);
      const p = fetch(url).then(r => r.arrayBuffer()).then(ab => new Promise((res, rej) => {
        // 兼容旧 Safari：回调式 decodeAudioData
        let done = false; const ok = b => { if (!done) { done = true; res(b); } }; const bad = e => { if (!done) { done = true; rej(e); } };
        try { const pr = ctx.decodeAudioData(ab, ok, bad); if (pr && pr.then) pr.then(ok, bad); } catch (e) { bad(e); }
      })).then(buf => { this.loading.delete(url); this._storeBuffer(url, buf); this.decoded++; return buf; }).catch(err => { this.loading.delete(url); this.failed.set(url, String(err && err.message || err)); this.failedCount++; return null; });
      this.loading.set(url, p);
      return null;
    },
    onAudioReady() { if (!RT.active) return; try { const p = G.game && G.game.player; if (p) this.preloadGun(RT.getGun(p.weapon)); } catch (e) {} },
    preloadGun(gun) {
      if (!gun || !gun.sounds) return;
      // 只预解码主要事件，避免本地导入时一次解码数百个文件；其他事件播放时按需懒解码
      const main = ['shoot', 'shoot_3p', 'draw', 'put_away'];
      const mainUrls = [];
      for (const k of main) { const a = gun.sounds[k]; if (!Array.isArray(a)) continue; for (const u of a) { if (mainUrls.length < 12 && typeof u === 'string' && u.startsWith('data:')) mainUrls.push(u); } }
      // v96-M2：锁定当前枪的主样本，先排队事件音，最后刷新主样本的 LRU 时间；手机缓存见底时也不会把自己的枪声挤掉。
      this._pin = new Set(mainUrls);
      let n = 0;
      if (gun.events) { for (const ek of Object.keys(gun.events)) { const a = gun.events[ek]; if (Array.isArray(a) && a.length && n++ < 16) this.getBuffer(a[0]); } }
      for (const u of mainUrls) this.getBuffer(u);
    },
    _list(gun, key) {
      if (!gun) return null;
      const s = gun.sounds || {};
      let a = s[key];
      if ((!a || !a.length) && key === 'shoot_3p') a = s.shoot;
      if ((!a || !a.length) && key === 'shoot') a = s.shoot_3p;
      if (typeof a === 'string') a = [a];
      return (a && a.length) ? a : null;
    },
    playSampleList(list, opt) {
      if (!list || !list.length) return false;
      const E = this.ensure(); if (!E) return false;
      const ctx = E.ctx; if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} }
      const maxV = (G.Game && G.Game.isTouch) ? 16 : this.maxVoices;
      const priority = opt && opt.priority || 0;
      if (this.voices >= maxV) {
        // 玩家枪声可抢占其他角色枪声/展示音；其他角色枪声可抢占展示音。同级仍严格限流。
        let victim = null;
        if (priority > 0) for (const rec of this._voiceRegs) if (!rec.done && rec.priority < priority && (!victim || rec.priority < victim.priority || (rec.priority === victim.priority && rec.started < victim.started))) victim = rec;
        if (victim) {
          victim.done = true; this._voiceRegs.delete(victim); this.voices = Math.max(0, this.voices - 1); this._preempted++;
          try { victim.src.stop(); } catch (e) {}
        } else { this.dropped++; return true; }
      }
      // 随机变体（原始多 take 变体）；按播放顺序轮换兜底
      let url = null, buf = null;
      for (let k = 0; k < list.length; k++) {
        const u = list[(this._rr = ((this._rr || 0) + 1) % list.length)];
        const b = this.getBuffer(u); if (b) { url = u; buf = b; break; }
      }
      if (!buf) {
        // 已识别为原始资源时，不再让第一枪退回合成音；短窗口内解码完成即补播，超时放弃避免“迟到枪声”。
        if (!opt._retry) {
          const pending = []; for (const u of list) { this.getBuffer(u); const pr = this.loading.get(u); if (pr && typeof pr.then === 'function') pending.push(pr); }
          if (pending.length) { const started = performance.now(); Promise.any(pending).then(() => { if (performance.now() - started < 450) this.playSampleList(list, Object.assign({}, opt, { _retry: true })); }).catch(() => {}); }
        }
        return true;
      }
      const sp = opt && opt.spatial;
      let gainVal = 0.92, cutoff = 0, pan = 0, dist = 0, maxD = 95;
      if (sp && typeof sp.x === 'number' && typeof sp.z === 'number') {
        const gm = G.Game, pl = gm && gm.player;
        if (pl && pl.pos) {
          const dx = sp.x - pl.pos.x, dz = sp.z - pl.pos.z; dist = Math.hypot(dx, dz); maxD = sp.maxDist || 95;
          if (dist > maxD) return true;
          const now = (typeof performance !== 'undefined' ? performance.now() : Date.now());
          if (now - this.lastOther < 26) return true;
          this.lastOther = now;
          gainVal = dist <= 6 ? 0.95 : Math.max(0.06, Math.min(0.9, Math.pow(6 / dist, 1.08) * 0.9));
          const farK = Math.max(0, Math.min(1, (dist - 5) / Math.max(1, maxD - 5)));
          cutoff = Math.max(520, 12000 * Math.pow(1 - farK, 2.2) + 420);
          // 简化遮挡：同一条视线被建筑挡住时降低音量并低通，避免隔墙枪声与空旷地同样清晰
          try {
            if (gm.map && gm.map.colliders && G.losClear && pl.pos && !G.losClear(gm.map.colliders, { x: sp.x, y: sp.y || 1.45, z: sp.z }, { x: pl.pos.x, y: pl.pos.y + 1.45, z: pl.pos.z })) {
              gainVal *= 0.42; cutoff = Math.min(cutoff, 1250); this.occluded = (this.occluded || 0) + 1;
            }
          } catch (e) {}
          let rx = 1, rz = 0; const cam = gm.camera;
          if (cam && cam.matrixWorld && cam.matrixWorld.elements) { const el = cam.matrixWorld.elements; rx = el[0]; rz = el[2]; }
          const rl = Math.hypot(rx, rz) || 1;
          pan = Math.max(-0.9, Math.min(0.9, ((dx * rx + dz * rz) / rl / Math.max(dist, 0.001)) * 0.88 * Math.min(1, 22 / Math.max(dist, 5))));
        }
      }
      try {
        const src = ctx.createBufferSource(); src.buffer = buf;
        const g = ctx.createGain(); g.gain.value = gainVal;
        let tail = g;
        if (cutoff > 0) { const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = cutoff; fl.Q.value = 0.6; g.connect(fl); tail = fl; }
        if (sp && typeof ctx.createStereoPanner === 'function') { const pn = ctx.createStereoPanner(); pn.pan.value = pan; tail.connect(pn); tail = pn; }
        src.connect(g); tail.connect(E.out);
        const rec = { src, priority, started: performance.now(), done: false };
        this._voiceRegs.add(rec); this.voices++; this.played++;
        src.onended = () => { if (!rec.done) { rec.done = true; this._voiceRegs.delete(rec); this.voices = Math.max(0, this.voices - 1); } try { src.disconnect(); g.disconnect(); } catch (e) {} };
        try { src.start(ctx.currentTime + 0.001); } catch (e) { rec.done = true; this._voiceRegs.delete(rec); this.voices = Math.max(0, this.voices - 1); this.played = Math.max(0, this.played - 1); throw e; }
        return true;
      } catch (e) { this.failedCount++; return false; }
    },
    eventList(gun, effect) {
      if (!gun || !effect) return null;
      const s = gun.sounds || {}; let list = s[effect] ? this._list(gun, effect) : null;
      if (!list) {
        const evs = gun.events || {}, allEv = RT.events || {};
        if (evs[effect]) list = evs[effect];
        else if (allEv[effect]) list = allEv[effect];
        else {
          const base = String(effect).split('/').pop();
          for (const k of Object.keys(allEv)) { if (k === effect || k.split('/').pop() === base) { list = allEv[k]; break; } }
          if (!list) for (const k of Object.keys(evs)) { if (k === effect || k.split('/').pop() === base) { list = evs[k]; break; } }
        }
      }
      return list && list.length ? list : null;
    },
    hasClipAudio(gun, clipName) {
      const clip = gun && gun.anim && gun.anim.clips && gun.anim.clips[clipName];
      return !!clip && (clip.events || []).some(ev => !!this.eventList(gun, ev.effect));
    },
    playEvent(gun, effect, opt) { const list = this.eventList(gun, effect); return list ? this.playSampleList(list, opt || {}) : false; },
    playDisplay(gun, key, opt) { const list = this._list(gun, key); return list ? this.playSampleList(list, opt || {}) : false; },
    playAttachment(att, key) {
      if (!att || !att.sounds) return false; const u = att.sounds[key]; const list = Array.isArray(u) ? u : (u ? [u] : []);
      return list.length ? this.playSampleList(list, {}) : false;
    },
    /* 由 sfx() 首行调用：接管已映射枪械的 gunshot（第一/第三人称选择原始 shoot / shoot_3p；未命中返回 false 走合成） */
    tryPlay(name, opt) {
      if (name !== 'gunshot' || !RT.active) return false;
      const wid = opt && opt.wid; if (!wid) return false;
      const gun = RT.getGun(wid); if (!gun) return false;
      const sp = opt && opt.spatial;
      const sil = RT.isSuppressed(opt.atts || (!sp && G.Game && G.Game.player && G.Game.player.atts));
      const key = sil ? (sp ? 'silence_3p' : 'silence') : (sp ? 'shoot_3p' : 'shoot');
      const list = this._list(gun, key) || this._list(gun, sp ? 'shoot_3p' : 'shoot'); if (!list || !list.length) return false;
      const played = this.playSampleList(list, Object.assign({ priority: sp ? 1 : 2 }, opt || {}));
      return played;
    },
    stats() { return { buffers: this.buffers.size, loading: this.loading.size, failed: this.failed.size, voices: this.voices, played: this.played, dropped: this.dropped, preempted: this._preempted, decoded: this.decoded, failedCount: this.failedCount, bytes: Math.round(this._bytes), maxBytes: this.maxBytes, evictions: this._evictions }; }
  };

  /* ============================================================
   * 本地 ZIP 解析（不依赖库）：EOCD → 中央目录 → stored/deflate（DecompressionStream）
   * ============================================================ */
  async function unpkgZip(arrayBuffer) {
    const dv = new DataView(arrayBuffer), u8 = new Uint8Array(arrayBuffer);
    let eocd = -1;
    for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) { if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; } }
    if (eocd < 0) throw new Error('不是有效 ZIP（找不到 EOCD）');
    const count = dv.getUint16(eocd + 10, true), cdOff = dv.getUint32(eocd + 16, true);
    const dec = new TextDecoder('utf-8'); const out = new Map(); let p = cdOff;
    const inflateRaw = async (bytes) => {
      if (typeof DecompressionStream === 'undefined') throw new Error('当前浏览器不支持 DecompressionStream，无法解压 ZIP');
      const ds = new DecompressionStream('deflate-raw');
      const stream = new Blob([bytes]).stream().pipeThrough(ds);
      return new Uint8Array(await new Response(stream).arrayBuffer());
    };
    for (let k = 0; k < count; k++) {
      if (dv.getUint32(p, true) !== 0x02014b50) break;
      const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), usize = dv.getUint32(p + 24, true);
      const nlen = dv.getUint16(p + 28, true), elen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true), loff = dv.getUint32(p + 42, true);
      const name = dec.decode(u8.subarray(p + 46, p + 46 + nlen));
      p += 46 + nlen + elen + clen;
      if (name.endsWith('/')) continue;
      if (dv.getUint32(loff, true) !== 0x04034b50) continue;
      const ln = dv.getUint16(loff + 26, true), le = dv.getUint16(loff + 28, true);
      const ds0 = loff + 30 + ln + le; const raw = u8.subarray(ds0, ds0 + csize);
      let data;
      if (method === 0) data = raw.slice();
      else if (method === 8) data = await inflateRaw(raw);
      else continue; // 不支持压缩方法（如 bzip2）跳过并记录
      out.set(name, { bytes: data, size: usize || data.length });
    }
    return out;
  }

  function b64FromBytes(bytes) {
    let bin = ''; const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    return btoa(bin);
  }
  function mimeOfPath(p) { const s = String(p).toLowerCase(); return s.endsWith('.ogg') ? 'audio/ogg' : s.endsWith('.png') ? 'image/png' : s.endsWith('.wav') ? 'audio/wav' : 'application/octet-stream'; }
  function dataUrlOf(rec, p) { return 'data:' + mimeOfPath(p) + ';base64,' + b64FromBytes(rec.bytes); }
  function txtOf(rec) { return new TextDecoder('utf-8').decode(rec.bytes); }

  /* 浏览器本地导入：ZIP/文件夹文件表 → tacz-web-bundle/1（只处理与现有武器库匹配的枪械 + opts.guns 指定） */
  async function packToBundle(files, opts) {
    opts = opts || {};
    // files: Map<path, {bytes} | Uint8Array>
    const norm = new Map();
    for (const [k, v] of files.entries()) { const bytes = v && v.bytes ? v.bytes : v; if (bytes && bytes.length != null) norm.set(String(k).replace(/\\/g, '/'), { bytes }); }
    const paths = [...norm.keys()];
    // 识别包根：包含 data/<ns>/data/guns 的路径前缀
    let root = '', ns = 'tacz';
    for (const p of paths) {
      const m = /^(.*?)(?:^|\/)data\/([^/]+)\/data\/guns\/[^/]+\.json$/.exec(p);
      if (m) { root = m[1] ? m[1].replace(/\/$/, '') + '/' : ''; ns = m[2]; break; }
    }
    if (!paths.some(p => /\/data\/[^/]+\/data\/guns\//.test(p) || p.startsWith('data/'))) throw new Error('枪包内找不到 data/<namespace>/data/guns/ 目录');
    const rel = (p) => root && p.startsWith(root) ? p.slice(root.length) : p;
    const find = (cands) => { for (const c of cands) { if (norm.has(root + c)) return root + c; for (const p of paths) { if (p.endsWith('/' + c) || p === c) return p; } } return null; };
    const refFind = (ref, kinds) => {
      const r = CORE.splitRef(ref); // ns, path
      for (const k of kinds) { const hit = find([k.replace('{ns}', r.ns).replace('{path}', r.path)]); if (hit) return hit; }
      return null;
    };
    const parseFile = (p) => { const r = norm.get(p); if (!r) return null; const j = CORE.parseJSON(txtOf(r)); return j.ok ? j.value : null; };
    // 一个 JAR 可包含多个 namespace（例如 lradd 与 lrl）；索引和引用必须分别解析。
    let entries = paths.map(p => { const m = /^data\/([^/]+)\/index\/guns\/([^/]+)\.json$/.exec(rel(p)); return m ? { path: p, ns: m[1], id: m[2] } : null; }).filter(Boolean);
    const _rmap = rosterMap(), _rtz = new Set(Object.values(_rmap));
    if (opts.guns && opts.guns.length) { const want = new Set(opts.guns.concat(Object.values(_rmap))); entries = entries.filter(e => want.has(e.id) || _rtz.has(e.id)); }
    else if (opts.onlyMapped !== false) {
      // 默认只导入与游戏武器库匹配的枪（避免一次解码 100MB）；显式 onlyMapped:false 时全包
      entries = entries.filter(e => _rtz.has(e.id));
    }
    const seenIds = new Set(); let duplicateIds = false; entries = entries.filter(e => { if (seenIds.has(e.id)) { duplicateIds = true; return false; } seenIds.add(e.id); return true; });
    const bundle = { format: CORE.FORMAT, source: { pack: 'local-import', importedAt: new Date().toISOString(), indexedGuns: entries.length, namespaces: [...new Set(entries.map(e => e.ns))], gltfAnimations: [], reusedSounds: [], reusedAnimations: [], unresolvedSounds: [] }, guns: {}, events: {}, warnings: [] };
    if (duplicateIds) bundle.warnings.push('不同 namespace 存在同名枪械，仅导入首个条目');
    const externalGuns = Object.values(RT.guns || {});
    const attachmentEntries = paths.map(p => { const m = /^data\/([^/]+)\/index\/attachments\/([^/]+)\.json$/.exec(rel(p)); return m ? { path: p, ns: m[1], id: m[2] } : null; }).filter(Boolean);
    const eventCache = new Map();
    const pushEvent = (ref, data) => { if (!ref) return; if (!eventCache.has(ref)) { eventCache.set(ref, 1); if (!bundle.events[ref]) bundle.events[ref] = []; bundle.events[ref].push(data); } };
    const soundRefToData = (ref) => {
      // 音效目录：assets/<ns>/tacz_sounds/<path>.ogg；兼容 assets/<ns>/sounds/...
      const hit = refFind(ref, ['assets/{ns}/tacz_sounds/{path}.ogg', 'assets/{ns}/tacz_sounds/{path}.wav', 'assets/{ns}/sounds/{path}.ogg']);
      if (hit) return dataUrlOf(norm.get(hit), hit);
      // 显式跨包依赖：仅在对应官方/其他包已加载时复用，不把缺失文件算作包内资源。
      for (const g of externalGuns) {
        const defs = g.display && g.display.sounds || {};
        for (const k of Object.keys(defs)) if (defs[k] === ref && g.sounds && g.sounds[k] && g.sounds[k].length) {
          if (!bundle.source.reusedSounds.includes(ref)) bundle.source.reusedSounds.push(ref);
          return g.sounds[k][0];
        }
      }
      if (ref && !bundle.source.unresolvedSounds.includes(ref)) bundle.source.unresolvedSounds.push(ref);
      return null;
    };
    for (const entry of entries) {
      const id = entry.id, idxNs = entry.ns;
      try {
        const idx = parseFile(entry.path) || {};
        const dispRef = idx.display || (idxNs + ':' + id + '_display'), dataRef = idx.data || (idxNs + ':' + id + '_data');
        const dispP = refFind(dispRef, ['assets/{ns}/display/guns/{path}.json', 'assets/{ns}/display/{path}.json']);
        const dataP = refFind(dataRef, ['data/{ns}/data/guns/{path}.json']);
        const display = dispP ? parseFile(dispP) : null; const data = dataP ? parseFile(dataP) : null;
        if (!display) { bundle.warnings.push(id + ': 缺少 display JSON'); continue; }
        const warnings = [];
        const modelP = refFind(display.model, ['assets/{ns}/geo_models/{path}.json']);
        const geoRaw = modelP ? parseFile(modelP) : null; const model = geoRaw ? CORE.normalizeGeometry(geoRaw, { warnings }) : null;
        const texP = refFind(display.texture, ['assets/{ns}/textures/{path}.png']);
        const texture = texP ? dataUrlOf(norm.get(texP), texP) : '';
        let lod = null;
        if (display.lod && display.lod.model) { const lp = refFind(display.lod.model, ['assets/{ns}/geo_models/{path}.json']); const lr = lp ? parseFile(lp) : null; const lm = lr ? CORE.normalizeGeometry(lr, { warnings }) : null; const lt = display.lod.texture ? refFind(display.lod.texture, ['assets/{ns}/textures/{path}.png']) : null; if (lm) lod = { model: lm, texture: lt ? dataUrlOf(norm.get(lt), lt) : texture }; }
        // 动画：gun 自己的 animation + 共享 default 动画合并（后者提供缺失 clip）
        let anim = { clips: {}, warnings: [] }; const reusedAnimGuns = [];
        const mergeAnimFile = (p) => { if (!p) return false; const raw = parseFile(p); if (!raw) return false; const n = CORE.normalizeAnimations(raw, { warnings }); for (const k of Object.keys(n.clips)) if (!anim.clips[k]) anim.clips[k] = n.clips[k]; return true; };
        const mergeAnimRef = (ref) => {
          if (!ref) return;
          const p = refFind(ref, ['assets/{ns}/animations/{path}.animation.json', 'assets/{ns}/animations/{path}.json']);
          if (mergeAnimFile(p)) return;
          const gltf = refFind(ref, ['assets/{ns}/animations/{path}.gltf', 'assets/{ns}/animations/{path}.glb']);
          if (gltf) { bundle.source.gltfAnimations.push(id + ':' + gltf); warnings.push('glTF 动画暂未支持：' + ref); return; }
          const dep = externalGuns.find(g => g.display && g.display.animation === ref && g.anim && Object.keys(g.anim.clips || {}).length);
          if (dep) { for (const k of Object.keys(dep.anim.clips)) if (!anim.clips[k]) anim.clips[k] = dep.anim.clips[k]; reusedAnimGuns.push(dep); bundle.source.reusedAnimations.push(id + '←' + ref); }
        };
        if (display.animation) mergeAnimRef(display.animation);
        if (display.use_default_animation) { const defName = String(display.use_default_animation).replace(/_default$/, '') + '_default'; mergeAnimFile(find(['assets/' + idxNs + '/animations/' + defName + '.animation.json', 'assets/tacz/animations/' + defName + '.animation.json'])); }
        // 音效
        const sounds = {};
        const snd = display.sounds || {};
        for (const k of Object.keys(snd)) { const u = soundRefToData(snd[k]); if (u) { if (!sounds[k]) sounds[k] = []; sounds[k].push(u); } }
        // 附加音效事件：扫描动画 sound_effects → bundle.events（共享映射，按引用去重）
        // 枪事件表：给本枪保存一份直接可查的 events（避免不同枪共享引用但 bundle.events 去重）
        const evMap = {}; const evsRefs = new Set();
        for (const dep of reusedAnimGuns) for (const [ek, arr] of Object.entries(dep.events || {})) if (!evMap[ek]) evMap[ek] = arr.slice();
        for (const cn of Object.keys(anim.clips)) { const clip = CORE.normalizeClipForEvents ? null : null; }
        // 直接从原始动画重新收集事件耗时；从归一 anim 的 clip 事件（若 normalizeAnimations 提供 events）：遍历每个 clip 的事件
        // （normalizeAnimations 未保留 clip 级 events 字段时从原 JSON 再取：简单扫描 raw files）
        const animFiles = [];
        if (display.animation) { const ap = refFind(display.animation, ['assets/{ns}/animations/{path}.animation.json', 'assets/{ns}/animations/{path}.json']); if (ap) animFiles.push(ap); }
        for (const ap of animFiles) { const raw = parseFile(ap); const as = raw && raw.animations ? raw.animations : {}; for (const cn of Object.keys(as)) { const se = as[cn] && as[cn].sound_effects; if (!se) continue; for (const tk of Object.keys(se)) { const arr = Array.isArray(se[tk]) ? se[tk] : [se[tk]]; for (const e of arr) { const ef = e && typeof e === 'object' ? e.effect : e; if (typeof ef !== 'string' || !ef) continue; if (evsRefs.has(ef)) continue; evsRefs.add(ef); const du = soundRefToData(ef); if (du) { evMap[ef] = [du]; pushEvent(ef, du); } } } } }
        // 配件：可装配类型 → 收集该类型所有 attachment（仅解析有 display 的；限制数量以控制 bundle）
        const attachments = {};
        const allow = Array.isArray(data && data.allow_attachment_types) ? data.allow_attachment_types : (Array.isArray(display.allow_attachments) ? display.allow_attachments : []);
        let attBudget = 48;
        for (const ae of attachmentEntries) {
          if (attBudget <= 0) break;
          const aid = ae.id, attNs = ae.ns, ai = parseFile(ae.path); if (!ai) continue;
          const adDispP = refFind(ai.display || (attNs + ':' + aid + '_display'), ['assets/{ns}/display/attachments/{path}.json', 'assets/{ns}/display/{path}.json']); const adDisp = adDispP ? parseFile(adDispP) : null; if (!adDisp) continue;
          // TaCZ slot 名如 scope_acog_ta31 / muzzle_silencer_phantom_s1 / grip_vertical_ranger；按前缀归类到武器允许类型
          const slotKind = /^scope|^sight/.test(aid) || adDisp.scope || (adDisp.zoom && adDisp.zoom.length) ? 'scope' : /^muzzle/.test(aid) ? 'muzzle' : /^grip/.test(aid) ? 'grip' : /^stock/.test(aid) ? 'stock' : /laser/.test(aid) ? 'laser' : /extended_mag|^mag/.test(aid) ? 'extended_mag' : '';
          if (!slotKind || (allow.length && allow.indexOf(slotKind) < 0)) continue;
          if (!attachments[slotKind]) attachments[slotKind] = [];
          if (attachments[slotKind].length >= 6 || attachments[slotKind].some(a => a.id === aid)) continue;
          let am = null, at = '';
          if (adDisp.model) { const amp = refFind(adDisp.model, ['assets/{ns}/geo_models/{path}.json']); const ar = amp ? parseFile(amp) : null; am = ar ? CORE.normalizeGeometry(ar, { warnings }) : null; }
          if (adDisp.texture) { const atp = refFind(adDisp.texture, ['assets/{ns}/textures/{path}.png']); if (atp) at = dataUrlOf(norm.get(atp), atp); }
          const asounds = {}; for (const [sk, sr] of Object.entries(adDisp.sounds || {})) { const su = soundRefToData(sr); if (su) asounds[sk] = su; }
          attachments[slotKind].push({ id: aid, namespace: attNs, name: aid, slot: slotKind, display: adDisp, data: parseFile(refFind(ai.data || (attNs + ':' + aid + '_data'), ['data/{ns}/data/attachments/{path}.json'])) || null, model: am, texture: at, sounds: asounds });
          attBudget--;
        }
        bundle.guns[id] = { id, name: idx.name || id, type: idx.type || '', index: idx, display, data, model, texture, lod, anim, sounds, events: evMap, attachments, luaScript: display.state_machine || '', warnings };
      } catch (e) { bundle.warnings.push(id + ': ' + String(e && e.message || e)); }
    }
    if (!Object.keys(bundle.guns).length) throw new Error('未解析到匹配的枪械（需要本地 TaCZ 枪包 ZIP 且包含允许的枪械）');
    // 与 CLI 相同的共享池格式：声音和配件在不同枪/皮肤间只保存一份，显著降低整包导入内存。
    const soundData = {}, soundKeys = new Map(); let soundN = 0;
    const internSound = u => { if (typeof u !== 'string' || !u) return ''; if (!soundKeys.has(u)) { const k = 's' + (++soundN); soundKeys.set(u, k); soundData[k] = u; } return { $sound: soundKeys.get(u) }; };
    const compactSounds = obj => Object.fromEntries(Object.entries(obj || {}).map(([k, v]) => [k, (Array.isArray(v) ? v : [v]).map(internSound).filter(x => x && x.$sound)]));
    const attachmentData = {};
    for (const g of Object.values(bundle.guns)) {
      g.sounds = compactSounds(g.sounds); g.events = compactSounds(g.events);
      for (const [slot, arr] of Object.entries(g.attachments || {})) g.attachments[slot] = arr.map(a => {
        a.sounds = compactSounds(a.sounds);
        const key = (a.namespace || ns) + ':' + a.id;
        if (!attachmentData[key]) attachmentData[key] = a;
        return { $attachment: key, id: a.id, slot };
      });
    }
    bundle.events = compactSounds(bundle.events); bundle.soundData = soundData; bundle.attachments = attachmentData;
    bundle.source.convertedGuns = Object.keys(bundle.guns).length; bundle.source.sharedSounds = soundN; bundle.source.sharedAttachments = Object.keys(attachmentData).length;
    return bundle;
  }

  /* 设置面板：绑定本地导入按钮（若页面存在 #taczZipInput）；由 g5_ui 调用 */
  RT.bindImportUI = function () {
    const inp = document.getElementById('taczZipInput'); if (!inp || inp._taczBound) return; inp._taczBound = true;
    inp.addEventListener('change', async () => {
      const f = inp.files && inp.files[0]; if (!f) return;
      if (G.UI && G.UI.toast) G.UI.toast('📦 正在解析本地 TaCZ 枪包…');
      const r = await RT.importZip(f, {});
      const miss = RT.activeMissing();
      if (G.UI && G.UI.toast) {
        if (!r.ok) G.UI.toast('✗ 导入失败：' + (r.error || '未知错误'));
        else if (miss.length) G.UI.toast('⚠ 已导入 ' + Object.keys(RT.guns).length + ' 把，但仍缺少正式武器：' + miss.map(m => m.name).join('、'));
        else G.UI.toast('✓ TaCZ 官方枪械已导入：' + Object.keys(RT.guns).length + ' 把可用' + (r.cached ? '（已缓存，断网刷新仍可用）' : ''));
      }
      const st = document.getElementById('taczImportStatus'); if (st) st.textContent = r.ok ? RT._importStatusText() : ('导入失败：' + (r.error || ''));
      inp.value = '';
      try { RT.bindImportUI(); } catch (e) {}
      if (G.UI && G.UI.refreshMenu && r.ok && !miss.length) { try { G.UI.refreshMenu(); } catch (e2) {} }
    });
  };

  /* 自动初始化（脚本在 DOM 尾部加载）：读取内联 bundle 并绑定导入 */
  try { RT.init(); } catch (e) { RT.errors.push(String(e && e.message || e)); }
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { try { RT.bindImportUI(); } catch (e) {} });
    else setTimeout(() => { try { RT.bindImportUI(); } catch (e) {} }, 0);
  }
})();
