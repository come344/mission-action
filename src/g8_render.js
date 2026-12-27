/* ============================================================
 * g8_render.js — 第 93 批：渲染后端抽象 / 能力探测 / 共用基础（P1）
 *   - 游戏逻辑与 TaCZ 资源系统只依赖本接口，不直接依赖具体图形 API
 *   - 主后端：WebGL2（Three.js r157 WebGLRenderer）；能力探测 navigator.gpu 仅上报/预留
 *   - 动态内部渲染分辨率由 Game.applyDpr/perfTick 驱动；本模块统一收集统计与上下文丢失恢复
 * ============================================================ */
'use strict';
(function () {
  const RC = G.RenderCore = {
    version: '1.1.0',
    backend: 'webgl2',
    preferredBackend: 'webgl',
    webgpuRuntime: null,
    _webgpu: null,
    renderer: null,
    game: null,
    attached: false,
    capabilities: {
      webgl2: false, webgl1: false, webgpuApi: false, webgpuAdapter: false,
      maxTextureSize: 0, maxAnisotropy: 1, maxTextures: 0, deviceMemory: 0, hardwareConcurrency: 0,
      touch: false, ua: '', probed: false
    },
    state: { contextLost: false, lostCount: 0, restoredCount: 0, lastRestoreAt: 0, frame: 0, backendReason: '', lastDrawCalls: 0, lastTriangles: 0, fallbackReason: '', lastBackendError: '', backendSwitchCount: 0, backendLostCount: 0, deviceLostHooked: false },
    _acc: { t: 0, n: 0, maxDt: 0 },

    /* 同步能力探测：WebGL2 上下文 + 设备信息。WebGPU 需要异步 requestAdapter，由 probeWebGPU() 单独上报 */
    probe() {
      const c = this.capabilities;
      try {
        c.touch = (('ontouchstart' in window) || navigator.maxTouchPoints > 0) && window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
        c.deviceMemory = navigator.deviceMemory || 0;
        c.hardwareConcurrency = navigator.hardwareConcurrency || 0;
        c.ua = String(navigator.userAgent || '').slice(0, 160);
        c.webgpuApi = !!(navigator && navigator.gpu);
        c.webgl1 = false; c.webgl2 = false;
        if (typeof document !== 'undefined') {
          try {
            const cv = document.createElement('canvas');
            const gl2 = cv.getContext('webgl2', { failIfMajorPerformanceCaveat: false });
            if (gl2) {
              c.webgl2 = true;
              c.maxTextureSize = gl2.getParameter(gl2.MAX_TEXTURE_SIZE) || 0;
              c.maxTextures = gl2.getParameter(gl2.MAX_TEXTURE_IMAGE_UNITS) || 0;
              try { const ext = gl2.getExtension('EXT_texture_filter_anisotropic'); c.maxAnisotropy = ext ? (gl2.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT) || 1) : 1; } catch (e2) {}
              const lose = gl2.getExtension('WEBGL_lose_context'); if (lose) { try { lose.loseContext(); } catch (e3) {} }
            } else {
              const cv1 = document.createElement('canvas');
              c.webgl1 = !!cv1.getContext('webgl');
            }
          } catch (e) { /* 探测失败按不可用处理 */ }
        }
        c.probed = true;
      } catch (e) { c.probed = true; }
      return c;
    },

    /* 异步探测 WebGPU 适配器：仅用于能力上报/调试面板/未来后端选择依据，当前不启用实验性 WebGPU 渲染（见 TECHNICAL_DECISIONS D-001） */
    probeWebGPU() {
      const c = this.capabilities;
      if (!c.webgpuApi || !navigator.gpu || !navigator.gpu.requestAdapter) return Promise.resolve(false);
      if (this._gpuProbe) return this._gpuProbe;
      this._gpuProbe = Promise.resolve().then(() => navigator.gpu.requestAdapter()).then(ad => {
        c.webgpuAdapter = !!ad;
        try { if (ad && ad.info) { c.webgpuVendor = ad.info.vendor || ''; c.webgpuArchitecture = ad.info.architecture || ''; } } catch (e) {}
        return !!ad;
      }).catch(() => { c.webgpuAdapter = false; return false; });
      return this._gpuProbe;
    },

    /* ===== v96 M5：可选 WebGPU 后端接入点（默认仍保持稳定 WebGL2；主游戏不内嵌 WebGPU/TaCZ 运行时） ===== */
    setBackendPreference(kind) {
      this.preferredBackend = kind === 'webgpu' ? 'webgpu' : 'webgl';
      return this.backendState();
    },
    /* 外部 WebGPU 运行时协议：{ name, create(canvas, opts) -> { renderer, device?, dispose? }, dispose?(out), onLost?(cb) }
     * 主游戏公开构建不注册任何 runtime；只有显式接入并验证通过的原型/未来运行时才会尝试 webgpu。 */
    attachWebGPURuntime(runtime) {
      if (!runtime || typeof runtime.create !== 'function') return false;
      this.webgpuRuntime = runtime;
      return true;
    },
    detachWebGPURuntime() { this.webgpuRuntime = null; if (this.preferredBackend === 'webgpu') this.preferredBackend = 'webgl'; },
    resolveBackend(opts) {
      opts = opts || {};
      const want = opts.backend || this.preferredBackend || 'webgl';
      if (want !== 'webgpu') return { kind: 'webgl', fallback: !!opts.backend && opts.backend === 'webgpu', reason: '默认稳定后端 WebGL2' };
      if (!this.capabilities.probed) this.probe();
      if (!this.capabilities.webgpuApi) return { kind: 'webgl', fallback: true, reason: 'navigator.gpu 不可用，回退 WebGL2' };
      if (!this.webgpuRuntime) return { kind: 'webgl', fallback: true, reason: '未接入 WebGPU 运行时（主游戏保持 WebGL2 稳定后端；独立原型见 dist-local）' };
      return { kind: 'webgpu', fallback: false, reason: 'WebGPU 可选运行时已接入' };
    },
    backendState() {
      const st = this.state;
      return {
        preferredBackend: this.preferredBackend || 'webgl',
        activeBackend: this.backend,
        backendKind: this.backend === 'webgpu' ? 'webgpu' : 'webgl',
        runtime: this.webgpuRuntime ? String(this.webgpuRuntime.name || 'custom') : '',
        webgpuApi: !!this.capabilities.webgpuApi,
        webgpuAdapter: !!this.capabilities.webgpuAdapter,
        fallbackReason: st.fallbackReason || '',
        lastBackendError: st.lastBackendError || '',
        lostCount: st.backendLostCount || 0,
        switchCount: st.backendSwitchCount || 0,
        deviceLostHooked: !!st.deviceLostHooked
      };
    },
    _hookWebGPUDevice(out) {
      try {
        const dev = out && out.device;
        if (dev && dev.lost && typeof dev.lost.then === 'function') {
          this.state.deviceLostHooked = true;
          dev.lost.then((info) => this.handleWebGPUDeviceLost((info && (info.message || info.reason)) || 'GPU device lost')).catch(() => {});
        } else if (this.webgpuRuntime && typeof this.webgpuRuntime.onLost === 'function') {
          this.state.deviceLostHooked = true;
          this.webgpuRuntime.onLost((info) => this.handleWebGPUDeviceLost((info && (info.message || info.reason)) || String(info || 'GPU device lost')));
        }
      } catch (e) {}
    },
    /* WebGPU device lost：退出实验后端、销毁旧 renderer/context，重建画布并恢复 WebGL2 */
    handleWebGPUDeviceLost(message) {
      if (this.backend !== 'webgpu') return false;
      this.state.backendLostCount++;
      this.state.lastBackendError = 'device_lost: ' + (message || 'GPU device lost');
      return this.rebuildRenderer('webgl', this.state.lastBackendError);
    },
    /* 手动或自动切换后端：销毁旧 renderer/context → 重建 canvas → 创建新后端 renderer → 重新绑定 */
    switchBackend(kind) {
      const target = kind === 'webgpu' ? 'webgpu' : 'webgl';
      this.setBackendPreference(target);
      return this.rebuildRenderer(target, target === 'webgpu' ? '手动切换 WebGPU 实验后端' : '手动切换 WebGL2 后端', null);
    },
    rebuildRenderer(kind, reason, opts) {
      const target = kind === 'webgpu' ? 'webgpu' : 'webgl';
      const game = this.game, old = this.renderer;
      const prev = this._webgpu || {};
      const oldCanvas = (old && old.domElement) || prev.canvas || (game && game.canvas) || null;
      const mergeOpts = Object.assign({}, prev.opts || {}, opts || {}, { backend: target });
      try { if (prev.out) { if (typeof prev.out.dispose === 'function') prev.out.dispose(); else if (this.webgpuRuntime && typeof this.webgpuRuntime.dispose === 'function') this.webgpuRuntime.dispose(prev.out); } } catch (e) {}
      try { if (old && typeof old.dispose === 'function') old.dispose(); } catch (e) {}
      let newCanvas = oldCanvas;
      if (oldCanvas && oldCanvas.parentNode) {
        const nc = oldCanvas.cloneNode(false);
        try { nc.width = oldCanvas.width || nc.width; nc.height = oldCanvas.height || nc.height; if (oldCanvas.style && nc.style) nc.style.cssText = oldCanvas.style.cssText; } catch (e) {}
        oldCanvas.parentNode.replaceChild(nc, oldCanvas);
        newCanvas = nc;
      } else if (!oldCanvas && typeof document !== 'undefined') {
        newCanvas = document.createElement('canvas');
      }
      this.renderer = null; this.attached = false; this._webgpu = null;
      if (target !== 'webgpu') this.preferredBackend = 'webgl';
      if (game) game.canvas = newCanvas;
      const r = this.createRenderer(newCanvas, mergeOpts);
      if (game) { game.renderer = r; this.attach(game, r); }
      this.state.backendSwitchCount = (this.state.backendSwitchCount || 0) + 1;
      if (reason) this.state.fallbackReason = reason;
      try { if (this.backend === 'webgpu' && old && typeof old.dispose === 'function') old.dispose(); } catch (e) {}
      try { if (G.UI && G.UI.toast) G.UI.toast(this.backend === 'webgl2' ? '✓ 已恢复 WebGL2 渲染后端' : '⚡ 已切换渲染后端：' + this.backend); } catch (e) {}
      return { ok: true, backend: this.backend, canvas: newCanvas, fallbackReason: this.state.fallbackReason || '' };
    },

    /* 渲染器创建统一入口：所有 Three.js 渲染器实例经过能力探测与配置 */
    createRenderer(canvas, opts) {
      opts = opts || {};
      this.probe();
      const picked = this.resolveBackend(opts);
      if (picked.kind === 'webgpu') {
        try {
          const out = this.webgpuRuntime.create(canvas, opts);
          const rr = out && (out.renderer || out);
          if (!rr || typeof rr.render !== 'function') throw new Error('WebGPU runtime 未返回有效 renderer');
          this.renderer = rr; this.backend = 'webgpu';
          this.state.backendReason = 'webgpu (可选实验后端: ' + String(this.webgpuRuntime.name || 'runtime') + ')';
          this.state.fallbackReason = '';
          this._webgpu = { out: out && out.renderer ? out : { renderer: rr }, canvas, opts };
          this._hookWebGPUDevice(this._webgpu.out);
          return rr;
        } catch (e) {
          this.state.fallbackReason = 'WebGPU 初始化失败，已回退 WebGL2：' + String(e && e.message || e);
          this.state.lastBackendError = this.state.fallbackReason;
          this.preferredBackend = 'webgl';
          this._webgpu = null;
        }
      } else if (picked.fallback) {
        this.state.fallbackReason = picked.reason;
      }

      const quality = (opts.quality || (G.S && G.S.settings && G.S.settings.quality) || 'mid');
      const aa = opts.antialias != null ? !!opts.antialias : ['high', 'ultra', 'cinematic'].indexOf(quality) >= 0;
      const r = new THREE.WebGLRenderer({ canvas, antialias: aa, powerPreference: 'high-performance', alpha: false, stencil: false });
      this.renderer = r;
      try { if (r.info) r.info.autoReset = false; } catch (e) {}
      try {
        const gl = r.getContext && r.getContext();
        const is2 = !!(r.capabilities && r.capabilities.isWebGL2);
        this.backend = is2 ? 'webgl2' : 'webgl1';
        this.state.backendReason = is2 ? 'webgl2 (Three.js r157 WebGLRenderer)' : 'webgl1 fallback';
        if (gl) {
          try { this.capabilities.gpuRenderer = String(gl.getParameter(gl.RENDERER) || '').slice(0, 120); } catch (e) {}
          try { this.capabilities.maxAnisotropy = gl.getParameter(gl.getExtension('EXT_texture_filter_anisotropic') ? gl.getExtension('EXT_texture_filter_anisotropic').MAX_TEXTURE_MAX_ANISOTROPY_EXT : gl.RENDERER) || this.capabilities.maxAnisotropy; } catch (e) {}
          try { this.capabilities.maxTextureSize = gl.getParameter(gl.MAX_TEXTURE_SIZE) || this.capabilities.maxTextureSize; } catch (e) {}
          try { this.capabilities.maxTextures = gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS) || this.capabilities.maxTextures; } catch (e) {}
          try { r.capabilities.maxAnisotropy = Math.min(8, gl.getParameter(gl.getExtension('EXT_texture_filter_anisotropic') ? gl.getExtension('EXT_texture_filter_anisotropic').MAX_TEXTURE_MAX_ANISOTROPY_EXT : 1) || 1); } catch (e) {}
          this.capabilities.webgl2 = is2;
        }
      } catch (e) { /* 能力查询失败不阻断渲染 */ }
      // WebGPU 探测异步进行，不阻塞初始化
      try { this.probeWebGPU(); } catch (e) {}
      return r;
    },

    /* 绑定到 Game 实例：注册上下文丢失/恢复处理，统一统计入口 */
    attach(game, renderer) {
      if (!game || !renderer) return false;
      this.game = game; this.renderer = renderer;
      if (this.attached) return true;
      this.attached = true;
      const cv = game.canvas;
      if (cv && cv.addEventListener) {
        cv.addEventListener('webglcontextlost', (e) => {
          try { e.preventDefault(); } catch (e2) {}
          this.state.contextLost = true; this.state.lostCount++;
          if (G.UI && G.UI.toast) { try { G.UI.toast('⚠ 图形上下文丢失，正在尝试恢复…'); } catch (e3) {} }
        }, false);
        cv.addEventListener('webglcontextrestored', () => {
          this.state.contextLost = false; this.state.restoredCount++; this.state.lastRestoreAt = Date.now();
          try {
            if (G.anisoDeep) { if (game.scene) G.anisoDeep(game.scene); if (game.viewRoot) G.anisoDeep(game.viewRoot); }
            if (game._syncFxTarget) game._syncFxTarget();
            if (game.applyDpr) game.applyDpr(true);
            if (G.UI && G.UI.toast) G.UI.toast('✓ 图形上下文已恢复');
          } catch (e) {}
        }, false);
      }
      return true;
    },

    /* 每帧调用：记录帧时间/帧号；动态分辨率仍由 Game.perfTick 决策（共用一套） */
    frame(dt) {
      if (!(dt > 0)) return;
      this.state.frame++;
      const a = this._acc; a.t += dt; a.n++; if (dt > a.maxDt) a.maxDt = dt;
      // 累计整帧（主场景 + SMAA/后处理 pass）的 draw/triangle：renderer.info.autoReset=false，在帧首取上一帧累计并清零
      try {
        const info = this.renderer && this.renderer.info;
        if (info) {
          if (info.render) { this.state.lastDrawCalls = info.render.calls || 0; this.state.lastTriangles = info.render.triangles || 0; }
          if (typeof info.reset === 'function') info.reset();
        }
      } catch (e) {}
    },

    /* 统一渲染统计（供调试面板/性能报告/回归测试使用） */
    stats() {
      const r = this.renderer, g = this.game;
      const info = r && r.info ? r.info : null;
      const a = this._acc;
      return {
        backend: this.backend, reason: this.state.backendReason, contextLost: this.state.contextLost,
        contextLostCount: this.state.lostCount, contextRestoredCount: this.state.restoredCount,
        frame: this.state.frame, avgFrameMs: a.n ? +(a.t * 1000 / a.n).toFixed(2) : 0, maxFrameMs: +(a.maxDt * 1000).toFixed(2),
        drawCalls: this.state.lastDrawCalls != null ? this.state.lastDrawCalls : (info ? info.render.calls : 0), triangles: this.state.lastTriangles != null ? this.state.lastTriangles : (info ? info.render.triangles : 0),
        geometries: info && info.memory ? info.memory.geometries : 0, textures: info && info.memory ? info.memory.textures : 0,
        programs: info && info.programs ? info.programs.length : 0,
        dpr: g && g._dprNow ? g._dprNow : (r && r.getPixelRatio ? r.getPixelRatio() : 1),
        renderScale: g && g._perf ? g._perf.scale : 1,
        canvas: r && r.domElement ? [r.domElement.width, r.domElement.height] : [0, 0],
        preferredBackend: (this.backendState().preferredBackend), activeBackend: this.backend,
        backendKind: this.backend === 'webgpu' ? 'webgpu' : 'webgl', fallbackReason: this.state.fallbackReason || '',
        backendState: this.backendState(),
        capabilities: Object.assign({}, this.capabilities)
      };
    },

    /* 供未来/大战场扩展使用的实例化辅助：同几何/同材质合为 1 个 InstancedMesh（不改变游戏逻辑） */
    createInstanced(geometry, material, capacity, opts) {
      opts = opts || {};
      const mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, capacity | 0));
      mesh.instanceMatrix.setUsage(opts.dynamic ? THREE.DynamicDrawUsage : THREE.StaticDrawUsage);
      mesh.frustumCulled = opts.frustumCulled !== false;
      mesh.userData.instanced = true;
      return mesh;
    },

    /* 静态合批辅助：把 group 内同材质静态网格合并（复用已有 G.mergeStaticMeshes；不可用时原样返回） */
    batchStatic(group) {
      try { if (G.mergeStaticMeshes && group) { G.mergeStaticMeshes(group); return true; } } catch (e) {}
      return false;
    },

    /* 视锥剔除/LOD 诊断：返回当前相机视锥内载具/角色数量估计（用于性能报告） */
    cullStats() {
      const g = this.game; if (!g || !g.camera) return { actors: 0, vehicles: 0, inFrustum: 0 };
      try {
        g.camera.updateMatrixWorld(); const m = new THREE.Matrix4().multiplyMatrices(g.camera.projectionMatrix, g.camera.matrixWorldInverse);
        const fr = new THREE.Frustum().setFromProjectionMatrix(m); let inF = 0, tot = 0;
        for (const a of (g.actors || [])) { if (!a || !a.mesh || !a.mesh.visible) continue; tot++; if (fr.intersectsObject(a.mesh)) inF++; }
        for (const v of (g.vehicles || [])) { if (!v || !v.alive || !v.group) continue; tot++; if (fr.intersectsObject(v.group)) inF++; }
        return { actors: (g.actors || []).length, vehicles: (g.vehicles || []).length, visibleObjects: tot, inFrustum: inF };
      } catch (e) { return { actors: 0, vehicles: 0, inFrustum: 0 }; }
    },

    /* 画质档位建议（按设备能力/省电/触屏）：不强制覆盖用户设置，供首次进入/还原默认值参考 */
    recommendQuality(cfg) {
      const c = this.capabilities; const isTouch = !!(cfg && cfg.touch != null ? cfg.touch : c.touch);
      const mem = c.deviceMemory || 4, cores = c.hardwareConcurrency || 4;
      if (isTouch) return (mem >= 6 && cores >= 8) ? 'mid' : (mem >= 4 && cores >= 6 ? 'low' : 'low');
      return (mem >= 8 && cores >= 8) ? 'high' : (mem >= 4 ? 'mid' : 'low');
    },

    /* 调试/测试探针：支持强制触发上下文丢失/恢复（使用 WEBGL_lose_context 扩展） */
    debugLoseContext(restoreMs) {
      try {
        const gl = this.renderer && this.renderer.getContext && this.renderer.getContext(); if (!gl) return false;
        const ext = gl.getExtension('WEBGL_lose_context'); if (!ext) return false;
        ext.loseContext(); if (restoreMs != null) setTimeout(() => { try { ext.restoreContext(); } catch (e) {} }, Math.max(0, restoreMs | 0));
        return true;
      } catch (e) { return false; }
    }
  };
})();
