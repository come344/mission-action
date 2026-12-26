/* ============================================================
 * g8_render.js — 第 93 批：渲染后端抽象 / 能力探测 / 共用基础（P1）
 *   - 游戏逻辑与 TaCZ 资源系统只依赖本接口，不直接依赖具体图形 API
 *   - 主后端：WebGL2（Three.js r157 WebGLRenderer）；能力探测 navigator.gpu 仅上报/预留
 *   - 动态内部渲染分辨率由 Game.applyDpr/perfTick 驱动；本模块统一收集统计与上下文丢失恢复
 * ============================================================ */
'use strict';
(function () {
  const RC = G.RenderCore = {
    version: '1.0.0',
    backend: 'webgl2',
    renderer: null,
    game: null,
    attached: false,
    capabilities: {
      webgl2: false, webgl1: false, webgpuApi: false, webgpuAdapter: false,
      maxTextureSize: 0, maxAnisotropy: 1, maxTextures: 0, deviceMemory: 0, hardwareConcurrency: 0,
      touch: false, ua: '', probed: false
    },
    state: { contextLost: false, lostCount: 0, restoredCount: 0, lastRestoreAt: 0, frame: 0, backendReason: '', lastDrawCalls: 0, lastTriangles: 0 },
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

    /* 渲染器创建统一入口：所有 Three.js 渲染器实例经过能力探测与配置 */
    createRenderer(canvas, opts) {
      opts = opts || {};
      this.probe();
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
