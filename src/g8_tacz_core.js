/* ============================================================
 * g8_tacz_core.js — 第 93 批：TaCZ 通用枪包解析 / Bedrock 几何 / 骨骼动画 / 资源缓存（P2）
 *   - 不依赖具体渲染后端，不执行枪包 Lua；宽容 JSON（注释 / 尾逗号）+ 错误报告
 *   - 与 g8_tacz.js（运行时/音频/UI 集成）配合；Node CLI tools/tacz/build-bundle.mjs 生成同构 bundle
 * ============================================================ */
'use strict';
(function () {
  const TC = G.TaczCore = {
    VERSION: '1.0.0',
    UNIT: 1 / 16,
    FORMAT: 'tacz-web-bundle/1',
    _texCache: typeof Map !== 'undefined' ? new Map() : null,
    /* v96-M7.1：贴图缓存显式有界 + LRU + 资源 owner 保护；完整源内容哈希并逐字节比对，避免前缀键碰撞 */
    _texOwner: typeof Map !== 'undefined' ? new Map() : null,
    _texTick: 0,
    _texBytes: 0,
    texCacheConfig: { maxEntries: 128, maxBytes: 8 * 1024 * 1024 },
    _texStats: { hits: 0, misses: 0, evictions: 0, protectedSkipped: 0, clears: 0, disposed: 0, collisions: 0 },

    /* 宽容 JSON：去掉 //、/* *​/ 注释与尾逗号（字符串内不处理），返回 {ok,value,error} */
    parseJSON(text) {
      try {
        let s = String(text == null ? '' : text).replace(/^\uFEFF/, '');
        let out = '', i = 0, n = s.length, inStr = false, q = '';
        while (i < n) {
          const c = s[i], d = s[i + 1];
          if (inStr) {
            out += c;
            if (c === '\\') { if (i + 1 < n) { out += s[i + 1]; i += 2; continue; } }
            else if (c === q) { inStr = false; q = ''; }
            i++; continue;
          }
          if (c === '"' || c === "'") { inStr = true; q = c; out += c; i++; continue; }
          if (c === '/' && d === '/') { i += 2; while (i < n && s[i] !== '\n') i++; continue; }
          if (c === '/' && d === '*') { i += 2; while (i < n && !(s[i] === '*' && s[i + 1] === '/')) i++; i += 2; continue; }
          out += c; i++;
        }
        // 去尾逗号（保留字符串内容）
        let out2 = '', j = 0, inS = false, qq = '', m = out.length;
        while (j < m) {
          const c = out[j];
          if (inS) { out2 += c; if (c === '\\') { if (j + 1 < m) { out2 += out[j + 1]; j += 2; continue; } } else if (c === qq) { inS = false; qq = ''; } j++; continue; }
          if (c === '"' || c === "'") { inS = true; qq = c; out2 += c; j++; continue; }
          if (c === ',') {
            let k = j + 1; while (k < m && /\s/.test(out[k])) k++;
            if (out[k] === '}' || out[k] === ']') { j++; continue; }
          }
          out2 += c; j++;
        }
        // 单引号在 JSON 中不合法：宽容转换（仅当无转义复杂情况；TaCZ 官方为双引号）
        return { ok: true, value: JSON.parse(out2), error: '' };
      } catch (e) { return { ok: false, value: null, error: String(e && e.message || e) }; }
    },

    /* "tacz:gun/m4a1_geo" → {ns:'tacz', path:'gun/m4a1_geo'} */
    splitRef(ref) {
      const s = String(ref || ''), k = s.indexOf(':');
      return k >= 0 ? { ns: s.slice(0, k), path: s.slice(k + 1) } : { ns: 'tacz', path: s };
    },

    /* Bedrock 动画原始 JSON → 统一 clip 表（时间映射/数组关键帧、sound_effects 时间线；不支持 Molang 字符串则记警告） */
    normalizeAnimations(raw, ctx) {
      const warnings = ctx && ctx.warnings ? ctx.warnings : [];
      const out = { clips: {}, warnings };
      const anims = raw && raw.animations ? raw.animations : raw;
      if (!anims || typeof anims !== 'object') return out;
      const chNames = ['rotation', 'position', 'scale'];
      for (const name of Object.keys(anims)) {
        const a = anims[name]; if (!a || typeof a !== 'object') continue;
        const clip = { name, length: +a.animation_length || 0, loop: !!a.loop, bones: {}, events: [] };
        let maxT = 0;
        const bones = a.bones || {};
        for (const bn of Object.keys(bones)) {
          const b = bones[bn]; if (!b || typeof b !== 'object') continue;
          const cb = {};
          for (const ch of chNames) {
            if (b[ch] == null) continue;
            const v = b[ch];
            let keys = [];
            if (Array.isArray(v)) {
              const arr = v.map(Number); if (arr.some(x => !isFinite(x))) { warnings.push(name + '.' + bn + '.' + ch + ': 非数值静态关键帧已忽略'); continue; }
              keys = [{ t: 0, v: arr }];
            } else if (typeof v === 'object') {
              for (const tk of Object.keys(v)) {
                const t = +tk; if (!isFinite(t)) continue;
                let vv = v[tk];
                if (vv && typeof vv === 'object' && !Array.isArray(vv)) vv = vv.post != null ? vv.post : vv.pre;
                if (!Array.isArray(vv)) { if (typeof vv === 'string') warnings.push(name + '.' + bn + '.' + ch + ': Molang 表达式（' + tk + '）降级为 0'); vv = [0, 0, 0]; }
                const arr = vv.map(x => typeof x === 'number' && isFinite(x) ? x : (isFinite(+x) ? +x : 0));
                if (arr.length === 1) arr.push(arr[0], arr[0]); else if (arr.length === 2) arr.push(0);
                if (arr.length > 3) arr.length = 3;
                keys.push({ t, v: arr }); if (t > maxT) maxT = t;
              }
            } else continue;
            keys.sort((p, q) => p.t - q.t);
            if (!keys.length) continue;
            cb[ch] = keys;
          }
          if (Object.keys(cb).length) clip.bones[bn] = cb;
        }
        // 事件时间线：sound_effects / particle_effects / timeline（sound_effects 统一转事件；其余记录警告）
        const se = a.sound_effects;
        if (se && typeof se === 'object') {
          for (const tk of Object.keys(se)) {
            const t = +tk; if (!isFinite(t)) continue;
            let ef = se[tk]; if (!Array.isArray(ef)) ef = [ef];
            for (const e of ef) {
              const nameE = e && typeof e === 'object' ? e.effect : e;
              if (typeof nameE === 'string' && nameE) { clip.events.push({ t, effect: nameE }); if (t > maxT) maxT = t; }
            }
          }
        }
        if (a.timeline) warnings.push(name + ': timeline 轨道未执行（仅保留动画与声音事件）');
        if (a.particle_effects) warnings.push(name + ': particle_effects 未执行（由游戏原生枪口特效替代）');
        clip.events.sort((p, q) => p.t - q.t);
        if (!clip.length) clip.length = maxT || 0.05;
        if (a.loop && clip.length < maxT) clip.length = maxT;
        out.clips[name] = clip;
      }
      return out;
    },

    /* 归一化几何：把带注释/尾逗号/多 geometry 的 geo JSON 规范为标准结构（仍保留骨骼/立方体/面 UV） */
    normalizeGeometry(raw, ctx) {
      const warnings = ctx && ctx.warnings ? ctx.warnings : [];
      const list = raw && raw['minecraft:geometry'];
      const g = Array.isArray(list) ? list[0] : (raw && raw.description && raw.bones ? raw : null);
      if (!g) return null;
      const d = g.description || {};
      const bones = [];
      const src = Array.isArray(g.bones) ? g.bones : [];
      for (const b of src) {
        if (!b || !b.name) continue;
        const nb = { name: String(b.name), parent: b.parent ? String(b.parent) : null, pivot: Array.isArray(b.pivot) ? b.pivot.slice(0, 3) : [0, 0, 0], rotation: Array.isArray(b.rotation) ? b.rotation.slice(0, 3) : null, cubes: [] };
        for (const c of (Array.isArray(b.cubes) ? b.cubes : [])) {
          if (!c || !Array.isArray(c.origin) || !Array.isArray(c.size)) continue;
          // 兼容 Minecraft geometry 1.12（origin+size）与 1.16（min/max）写法
          let origin = c.origin.slice(0, 3), size = c.size.slice(0, 3);
          if (Array.isArray(c.min) && Array.isArray(c.max)) { origin = c.min.slice(0, 3); size = [c.max[0] - c.min[0], c.max[1] - c.min[1], c.max[2] - c.min[2]]; }
          const nc = { origin, size, inflate: +c.inflate || 0, uv: null, rotation: Array.isArray(c.rotation) ? c.rotation.slice(0, 3) : null, pivot: Array.isArray(c.pivot) ? c.pivot.slice(0, 3) : null };
          if (c.uv && typeof c.uv === 'object' && !Array.isArray(c.uv)) { nc.uv = c.uv; }
          else if (Array.isArray(c.uv)) {
            // 旧版 box UV（[u,v] + size 自动展开）：按 Bedrock 布局展开六面
            nc.boxUv = c.uv.slice(0, 2); nc.uv = null;
          }
          nb.cubes.push(nc);
        }
        bones.push(nb);
      }
      return { texW: +d.texture_width || 64, texH: +d.texture_height || 64, identifier: d.identifier || '', bones, warnings };
    },

    /* Bedrock box UV 自动展开（旧式 [u,v] + size）：返回与逐面 uv 相同结构 */
    _faceUvFromBox(u0, v0, size) {
      const w = Math.max(0, size[0]), h = Math.max(0, size[1]), d = Math.max(0, size[2]);
      // 标准 Minecraft 布局：上/下/左/前/右/后
      return {
        up: { uv: [u0 + d, v0], uv_size: [w, d] },
        down: { uv: [u0 + d + w, v0], uv_size: [w, d] },
        east: { uv: [u0, v0 + d], uv_size: [d, h] },
        north: { uv: [u0 + d, v0 + d], uv_size: [w, h] },
        west: { uv: [u0 + d + w, v0 + d], uv_size: [d, h] },
        south: { uv: [u0 + d + w + d, v0 + d], uv_size: [w, h] }
      };
    },

    /* 面定义：外法线 + 从外侧观察的 TL/TR/BR/BL 顶点（模型单位，未除 16）。坐标同 Minecraft：+X 东，+Y 上，+Z 南 */
    faceCorners(origin, size, inflate) {
      const inf = inflate || 0;
      const x0 = origin[0] - inf, y0 = origin[1] - inf, z0 = origin[2] - inf;
      const x1 = origin[0] + size[0] + inf, y1 = origin[1] + size[1] + inf, z1 = origin[2] + size[2] + inf;
      return {
        north: { n: [0, 0, -1], v: [[x1, y1, z0], [x0, y1, z0], [x0, y0, z0], [x1, y0, z0]] },
        south: { n: [0, 0, 1],  v: [[x0, y1, z1], [x1, y1, z1], [x1, y0, z1], [x0, y0, z1]] },
        east:  { n: [1, 0, 0],  v: [[x1, y1, z1], [x1, y1, z0], [x1, y0, z0], [x1, y0, z1]] },
        west:  { n: [-1, 0, 0], v: [[x0, y1, z0], [x0, y1, z1], [x0, y0, z1], [x0, y0, z0]] },
        up:    { n: [0, 1, 0],  v: [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]] },
        down:  { n: [0, -1, 0], v: [[x0, y0, z1], [x1, y0, z1], [x1, y0, z0], [x0, y0, z0]] }
      };
    },

    /* 旋转向量：Euler 角度（度）绕 pivot 旋转；返回函数应用到顶点/法线 */
    _rotator(rotDeg, pivot) {
      if (!rotDeg || (!rotDeg[0] && !rotDeg[1] && !rotDeg[2])) return null;
      const rx = rotDeg[0] * Math.PI / 180, ry = rotDeg[1] * Math.PI / 180, rz = rotDeg[2] * Math.PI / 180;
      const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
      // TaCZ BedrockModel 等价旋转（Y 向上坐标系）：Java 矩阵 T·Rz·Ry·Rx 经 Y 翻转共轭后 = Rx(-θx) 先、Ry(θy) 次、Rz(-θz) 后
      return (p, isDir) => {
        let x = p[0], y = p[1], z = p[2];
        let y1 = y * cx + z * sx, z1 = -y * sx + z * cx; y = y1; z = z1;              // Rx(-rx)
        let x1 = x * cy + z * sy; z1 = -x * sy + z * cy; x = x1; z = z1;              // Ry(ry)
        x1 = x * cz + y * sz; y1 = -x * sz + y * cz; x = x1; y = y1;                  // Rz(-rz)
        return [x, y, z];
      };
    },

    /* v96-M7.1 贴图缓存：全源双哈希 + 长度 + 渲染选项；桶内再以完整 src 比对，理论碰撞也不覆盖 */
    _texHash(src) {
      const s = String(src); let h1 = 0x811c9dc5, h2 = 0x9e3779b9;
      for (let i = 0; i < s.length; i++) {
        const c = s.charCodeAt(i);
        h1 = Math.imul(h1 ^ c, 0x01000193);
        h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b); h2 = (h2 << 13) | (h2 >>> 19);
      }
      h2 = Math.imul(h2 ^ (h2 >>> 16), 0x7feb352d); h2 = Math.imul(h2 ^ (h2 >>> 15), 0x846ca68b);
      return (h1 >>> 0).toString(36) + '.' + (h2 >>> 0).toString(36);
    },
    _texKeyBase(src, opts) {
      const o = opts || {}, s = String(src);
      const lod = o.lod ? 1 : 0, aniso = Math.max(0, Math.min(16, Number(o.anisotropy) || 0));
      return (o.cacheKey ? String(o.cacheKey) + '|' : '') + 'L' + s.length + '|' + this._texHash(s) + '|' + lod + '|' + aniso;
    },
    _texLookup(src, opts) {
      const o = opts || {}, lod = !!o.lod, aniso = Math.max(0, Math.min(16, Number(o.anisotropy) || 0));
      const base = this._texKeyBase(src, opts); let key = base, n = 0, rec = this._texCache.get(key);
      while (rec) {
        if (rec.src === src && rec.lod === lod && rec.aniso === aniso) return { rec, key };
        n++; this._texStats.collisions++; key = base + '~' + n; rec = this._texCache.get(key);
      }
      return { rec: null, key };
    },
    _texBindOwner(rec, owner) {
      if (!owner || !this._texOwner) return;
      owner = String(owner);
      const prevKey = this._texOwner.get(owner);
      if (prevKey && prevKey !== rec.key) {
        const prev = this._texCache.get(prevKey);
        if (prev && prev.owners) { prev.owners.delete(owner); if (!prev.owners.size) this._texReclaim(); }
      }
      if (!rec.owners) rec.owners = new Set();
      rec.owners.add(owner); this._texOwner.set(owner, rec.key);
    },
    _texDispose(rec) {
      if (!rec || rec.disposed) return;
      rec.disposed = true;
      try { if (rec.img) { rec.img.onload = null; rec.img.onerror = null; } } catch (e) {}
      try { if (rec.tex && rec.tex.dispose) rec.tex.dispose(); } catch (e2) {}
      this._texStats.disposed++;
    },
    _texReclaim(keepKey) {
      if (!this._texCache) return 0;
      const cfg = this.texCacheConfig || {}; let removed = 0;
      const over = () => this._texCache.size > cfg.maxEntries || this._texBytes > cfg.maxBytes;
      while (over() && this._texCache.size > 0) {
        let victim = null;
        for (const rec of this._texCache.values()) {
          if (rec.key === keepKey || (rec.owners && rec.owners.size)) continue;
          if (!victim || rec.lastUsed < victim.lastUsed) victim = rec;
        }
        if (!victim) { this._texStats.protectedSkipped++; break; }
        this._texCache.delete(victim.key); this._texBytes = Math.max(0, this._texBytes - victim.bytes);
        this._texDispose(victim); this._texStats.evictions++; removed++;
      }
      return removed;
    },
    texCacheStats() {
      let bytes = 0, protectedEntries = 0;
      if (this._texCache) for (const rec of this._texCache.values()) { bytes += rec.bytes || 0; if (rec.owners && rec.owners.size) protectedEntries++; }
      const cfg = this.texCacheConfig || { maxEntries: 0, maxBytes: 0 }, s = this._texStats, entries = this._texCache ? this._texCache.size : 0;
      return { entries, bytes, maxEntries: cfg.maxEntries, maxBytes: cfg.maxBytes, protectedEntries, protectedOwners: this._texOwner ? this._texOwner.size : 0, overCap: entries > cfg.maxEntries || bytes > cfg.maxBytes, hits: s.hits, misses: s.misses, evictions: s.evictions, protectedSkipped: s.protectedSkipped, clears: s.clears, disposed: s.disposed, collisions: s.collisions };
    },
    configureTexCache(cfg) {
      cfg = cfg || {};
      if (cfg.maxEntries != null) this.texCacheConfig.maxEntries = Math.max(1, parseInt(cfg.maxEntries, 10) || 1);
      if (cfg.maxBytes != null) this.texCacheConfig.maxBytes = Math.max(1, Math.floor(Number(cfg.maxBytes)) || 1);
      this._texReclaim();
      return this.texCacheStats();
    },
    releaseTextureOwner(owner) {
      if (!owner || !this._texOwner) return false;
      owner = String(owner); const key = this._texOwner.get(owner); if (!key) return false;
      const rec = this._texCache && this._texCache.get(key);
      if (rec && rec.owners) rec.owners.delete(owner);
      this._texOwner.delete(owner); this._texReclaim(); return true;
    },

    /* 取贴图：优先 dataURL 缓存；返回 THREE.Texture（像素风 Nearest）
     * opts: { cacheKey, lod, anisotropy, protect, owner }；owner 用于绑定正式枪械/配件资源，受保护条目不会被淘汰或默认清理 */
    makeTexture(src, opts) {
      if (!src || typeof THREE === 'undefined' || !this._texCache) return null;
      opts = opts || {};
      const fullSrc = String(src), hit = this._texLookup(fullSrc, opts);
      if (hit.rec) {
        hit.rec.lastUsed = ++this._texTick; this._texStats.hits++;
        this._texBindOwner(hit.rec, opts.owner || (opts.protect ? opts.cacheKey : ''));
        return hit.rec.tex;
      }
      const img = new Image(), lod = !!opts.lod, aniso = Math.max(0, Math.min(16, Number(opts.anisotropy) || 0));
      const rec = { key: hit.key, src: fullSrc, lod, aniso, img, tex: new THREE.Texture(img), ready: false, failed: false, disposed: false, lastUsed: ++this._texTick, bytes: Math.max(1, fullSrc.length * 2), owners: new Set() };
      rec.tex.magFilter = THREE.NearestFilter;
      rec.tex.minFilter = lod ? THREE.LinearMipmapLinearFilter : THREE.NearestFilter;
      rec.tex.generateMipmaps = lod;
      rec.tex.wrapS = rec.tex.wrapT = THREE.ClampToEdgeWrapping;
      if (aniso && rec.tex.anisotropy != null) { try { rec.tex.anisotropy = aniso; } catch (e) {} }
      if (THREE.SRGBColorSpace != null && 'colorSpace' in rec.tex) { try { rec.tex.colorSpace = THREE.SRGBColorSpace; } catch (e2) {} }
      img.onload = () => { if (rec.disposed) return; rec.ready = true; rec.tex.needsUpdate = true; };
      img.onerror = () => { if (rec.disposed) return; rec.failed = true; };
      img.src = fullSrc;
      this._texCache.set(hit.key, rec); this._texBytes += rec.bytes; this._texStats.misses++;
      this._texBindOwner(rec, opts.owner || (opts.protect ? opts.cacheKey : ''));
      this._texReclaim(hit.key);
      return rec.tex;
    },

    /* 构建 Bedrock 几何 → THREE.Group（骨骼层级 + 每骨骼合并网格 + 枢轴/旋转/UV/贴图）
     * 返回 { root, boneMap, bones, muzzle, scopeBone, bounds, stats } */
    buildGeometry(geo, textureSrc, opts) {
      opts = opts || {};
      const S = this.UNIT, root = new THREE.Group();
      const boneMap = {}, boneList = [];
      const srcBones = (geo && geo.bones) || [];
      // 1) 创建骨骼组（绝对 pivot → 相对父骨骼 pivot）
      for (const b of srcBones) {
        const grp = new THREE.Group(); grp.name = b.name;
        const p = b.pivot || [0, 0, 0];
        grp.position.set(p[0] * S, p[1] * S, p[2] * S);
        grp.rotation.order = 'ZYX';
        const _rd = b.rotation ? [b.rotation[0] || 0, b.rotation[1] || 0, b.rotation[2] || 0] : [0, 0, 0];
        // TaCZ Bedrock 旋转约定（与 _rotator 一致）：Rz(-z)·Ry(y)·Rx(-x)，对应 Three Euler('ZYX') 的 (-x, +y, -z)
        if (b.rotation) grp.rotation.set(-_rd[0] * Math.PI / 180, _rd[1] * Math.PI / 180, -_rd[2] * Math.PI / 180);
        grp.userData.taczBone = b.name; grp.userData.restPos = grp.position.clone(); grp.userData.restRotDeg = _rd; grp.userData.restRot = grp.rotation.clone(); grp.userData.restScale = grp.scale.clone();
        boneMap[b.name] = grp; boneList.push({ def: b, grp });
      }
      // 2) 父子关系
      for (const item of boneList) {
        const b = item.def; let par = b.parent ? boneMap[b.parent] : null;
        if (!par) par = root;
        if (par !== root) { const pp = (srcBones.find(x => x.name === b.parent) || {}).pivot || [0, 0, 0]; const bp = b.pivot || [0, 0, 0]; item.grp.position.set((bp[0] - pp[0]) * S, (bp[1] - pp[1]) * S, (bp[2] - pp[2]) * S); item.grp.userData.restPos = item.grp.position.clone(); }
        par.add(item.grp);
      }
      // 3) 每骨骼合并 cubes 几何
      const tex = textureSrc ? this.makeTexture(textureSrc, { lod: opts.lod, anisotropy: opts.anisotropy, cacheKey: opts.cacheKey, protect: opts.protect, owner: opts.owner }) : null;
      const mat = new THREE.MeshLambertMaterial({ map: tex || null, color: tex ? 0xffffff : 0x8b95a0, side: THREE.DoubleSide, transparent: false, alphaTest: 0.02 });
      let meshes = 0, tris = 0, cubesN = 0, helperMeshes = 0;
      // TaCZ 用带 cube 的定位骨骼保存挂点/相机/视角。官方贴图常让这些标记透明，
      // 第三方皮肤却会把它们渲染成巨大色块；只隐藏网格，保留骨骼供动画和配件定位。
      const isHelperBone = name => /(?:^|_)pos$/.test(name) || /^(?:muzzle_flash|camera|positioning2?|thirdperson_hand|ground|fixed|view|idle_view|iron_view|constraint|shell2?)$/.test(name) || /^refit_.*_view$/.test(name);
      const box = new THREE.Box3();
      for (const item of boneList) {
        const b = item.def; const bp = b.pivot || [0, 0, 0];
        const pos = [], nor = [], uvs = [], idx = [];
        const texW = geo.texW || 64, texH = geo.texH || 64;
        for (const c of (b.cubes || [])) {
          cubesN++;
          const uvMap = c.uv || (c.boxUv ? this._faceUvFromBox(c.boxUv[0], c.boxUv[1], c.size) : null);
          if (!uvMap) continue;
          const faces = this.faceCorners(c.origin, c.size, c.inflate || 0);
          const rot = this._rotator(c.rotation, c.pivot || [0, 0, 0]);
          for (const fn of Object.keys(faces)) {
            const fd = faces[fn], fuv = uvMap[fn]; if (!fuv || !Array.isArray(fuv.uv)) continue;
            const u0 = +fuv.uv[0] || 0, v0 = +fuv.uv[1] || 0;
            let us = Array.isArray(fuv.uv_size) ? fuv.uv_size : [0, 0];
            us = [+us[0] || 0, +us[1] || 0];
            const base = pos.length / 3;
            const frac = [[0, 0], [1, 0], [1, 1], [0, 1]];
            for (let k = 0; k < 4; k++) {
              let v = fd.v[k].slice();
              let lv;
              if (rot) {
                const cp = c.pivot || [0, 0, 0];
                const rv = rot([v[0] - cp[0], v[1] - cp[1], v[2] - cp[2]], false);
                lv = [rv[0] + cp[0] - bp[0], rv[1] + cp[1] - bp[1], rv[2] + cp[2] - bp[2]];
              } else {
                lv = [v[0] - bp[0], v[1] - bp[1], v[2] - bp[2]];
              }
              const lx = lv[0] * S, ly = lv[1] * S, lz = lv[2] * S;
              pos.push(lx, ly, lz);
              let n = fd.n.slice(); if (rot) n = rot(n, true);
              nor.push(n[0], n[1], n[2]);
              const px = u0 + us[0] * frac[k][0], py = v0 + us[1] * frac[k][1];
              uvs.push(px / texW, 1 - py / texH);
              // 记录局部点用于包围盒（以 root 局部近似，不乘父级旋转；仅用于自动缩放）
              box.expandByPoint(new THREE.Vector3(lx, ly, lz));
            }
            // 外法线 CCW：TL(0) TR(1) BR(2) BL(3) → (0,3,2),(0,2,1)
            idx.push(base, base + 3, base + 2, base, base + 2, base + 1);
          }
        }
        if (pos.length) {
          const g = new THREE.BufferGeometry();
          g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
          g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
          g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
          g.setIndex(idx);
          g.computeBoundingSphere(); g.computeBoundingBox();
          const m = new THREE.Mesh(g, mat);
          m.frustumCulled = opts.frustumCulled !== false;
          const helper = isHelperBone(b.name);
          m.visible = !helper; m.userData.taczMesh = true; m.userData.bone = b.name; m.userData.taczHelper = helper;
          item.grp.add(m); if (helper) helperMeshes++; else { meshes++; tris += idx.length / 3; }
        }
      }
      root.updateMatrixWorld(true);
      // 真实世界包围盒（含骨骼枢轴链 + 旋转），排除定位/视角辅助网格。
      const wbox = new THREE.Box3();
      root.traverse(o => { if (o.isMesh && !o.userData.taczHelper && o.geometry && o.geometry.boundingBox) wbox.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld)); });
      if (!wbox.isEmpty() && isFinite(wbox.min.x) && isFinite(wbox.max.x)) box.copy(wbox);
      // 4) 枪口 / 瞄具挂点（优先模型骨骼；否则按 -Z 包围盒端点）
      const findBone = (names) => { for (const n of names) if (boneMap[n]) return boneMap[n]; return null; };
      let muzzleNode = findBone(['muzzle_pos', 'muzzle', 'muzzle_flash']);
      if (!muzzleNode) {
        const sz = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
        muzzleNode = new THREE.Object3D(); muzzleNode.name = 'auto_muzzle'; muzzleNode.position.set(c.x, c.y, box.min.z - 0.02); root.add(muzzleNode);
      }
      const scopeBone = findBone(['scope_pos', 'sight_illuminated', 'sight', 'scope']);
      const lensBone = findBone(['scope', 'lens', 'ocular', 'scope_view', 'red_illuminated']);
      const bounds = { min: [box.min.x, box.min.y, box.min.z], max: [box.max.x, box.max.y, box.max.z], size: [0, 0, 0] };
      bounds.size = [Math.max(0.01, box.max.x - box.min.x), Math.max(0.01, box.max.y - box.min.y), Math.max(0.01, box.max.z - box.min.z)];
      const stats = { bones: srcBones.length, cubes: cubesN, meshes, helperMeshes, triangles: Math.round(tris), material: 1 };
      return { root, boneMap, bones: boneList, muzzle: muzzleNode, scopeBone, lensBone, bounds, stats, material: mat, texture: tex };
    },

    /* 采样动画 clip：返回 {bones:{bone:{position,rotation,scale}}, events}（rotation/position 为相对基准偏移，rotation 单位度；scale 为倍率） */
    sampleClip(clip, time) {
      if (!clip) return null;
      let t = time;
      if (clip.loop && clip.length > 0) t = ((t % clip.length) + clip.length) % clip.length;
      else if (t < 0) t = 0;
      const evalCh = (keys, tt) => {
        const n = keys.length; if (!n) return null;
        if (tt <= keys[0].t) return keys[0].v;
        if (tt >= keys[n - 1].t) return keys[n - 1].v;
        let lo = 0, hi = n - 1;
        while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (keys[mid].t <= tt) lo = mid; else hi = mid; }
        const a = keys[lo], b = keys[hi], span = b.t - a.t || 1e-6; const k = Math.max(0, Math.min(1, (tt - a.t) / span));
        // 线性插值（Bedrock 默认）；返回新数组
        return [a.v[0] + (b.v[0] - a.v[0]) * k, a.v[1] + (b.v[1] - a.v[1]) * k, a.v[2] + (b.v[2] - a.v[2]) * k];
      };
      const bones = {};
      for (const bn of Object.keys(clip.bones || {})) {
        const cb = clip.bones[bn], o = {};
        if (cb.position) o.position = evalCh(cb.position, t);
        if (cb.rotation) o.rotation = evalCh(cb.rotation, t);
        if (cb.scale) o.scale = evalCh(cb.scale, t);
        bones[bn] = o;
      }
      return { bones, time: t };
    },

    /* 把采样姿态应用到几何骨骼（叠加式：position +，rotation +，scale ×；单位换算 1/16 与弧度） */
    applyPose(geo, pose, weight) {
      const w = weight == null ? 1 : weight, S = this.UNIT;
      const RAD = Math.PI / 180;
      for (const item of geo.bones) {
        const g = item.grp, bn = item.def.name, b = pose && pose.bones ? pose.bones[bn] : null;
        const rp = g.userData.restPos, rd = g.userData.restRotDeg || [0, 0, 0], rs = g.userData.restScale;
        if (!b) { g.position.copy(rp); g.rotation.set(-rd[0] * RAD, rd[1] * RAD, -rd[2] * RAD); g.scale.copy(rs); continue; }
        if (b.position) g.position.set(rp.x + b.position[0] * S * w, rp.y + b.position[1] * S * w, rp.z + b.position[2] * S * w); else g.position.copy(rp);
        if (b.rotation) g.rotation.set(-(rd[0] + b.rotation[0] * w) * RAD, (rd[1] + b.rotation[1] * w) * RAD, -(rd[2] + b.rotation[2] * w) * RAD); else g.rotation.set(-rd[0] * RAD, rd[1] * RAD, -rd[2] * RAD);
        if (b.scale) g.scale.set(rs.x * (1 + (b.scale[0] - 1) * w), rs.y * (1 + (b.scale[1] - 1) * w), rs.z * (1 + (b.scale[2] - 1) * w)); else g.scale.copy(rs);
      }
    },

    /* 动画播放器：play(name,{loop,fade,speed,restart}) / update(dt) → {events}；支持循环、过渡混合、结束回调 */
    createAnimator(geo, clips, onEvent) {
      const A = {
        geo, clips: clips || {}, current: null, currentName: '', time: 0, loop: false, speed: 1, fade: 0, fadeDur: 0, prevPose: null, prevTime: 0, prevClip: null, finished: false, eventsFired: 0,
        play(name, opts) {
          opts = opts || {};
          const clip = this.clips[name];
          if (!clip) {
            if (!opts.silent) { this.current = null; this.currentName = name || ''; this.time = 0; this.finished = true; }
            return false;
          }
          if (this.current && !opts.restart && this.currentName === name && (clip.loop || !this.finished)) return true;
          // 记录当前姿态作为过渡起点
          if (opts.fade && this.current) {
            const old = this.current; const tt = this.time; const oldLoop = this.loop;
            this.prevPose = this.sampleAt(old, tt, oldLoop); this.prevClip = old; this.prevTime = tt; this.fadeDur = Math.max(0.01, opts.fade); this.fade = opts.fade;
          } else { this.prevPose = null; this.fade = 0; this.fadeDur = 0; }
          this.current = clip; this.currentName = name; this.time = 0; this.loop = opts.loop != null ? !!opts.loop : !!clip.loop; this.speed = opts.speed || 1; this.finished = false; this.eventsFired = 0;
          return true;
        },
        sampleAt(clip, t, loop) {
          if (!clip) return null; let tt = t; if (loop && clip.length > 0) tt = ((t % clip.length) + clip.length) % clip.length;
          return TC.sampleClip(clip, tt);
        },
        update(dt) {
          const out = { events: [] };
          if (!this.current) { if (this.prevPose) { this.prevPose = null; this.geo && TC.applyPose(this.geo, null); } return out; }
          const clip = this.current, prevT = this.time;
          this.time += dt * (this.speed || 1);
          if (this.loop) { if (clip.length > 0 && this.time >= clip.length) this.time = this.time % clip.length; }
          else if (this.time >= clip.length) { this.time = clip.length; this.finished = true; }
          const pose = TC.sampleClip(clip, this.time);
          // 事件触发（跨过时间点；循环时每轮重置）
          const evs = clip.events || [];
          if (evs.length) {
            if (this.loop && this.time < prevT - 1e-6) { this.eventsFired = 0; }
            while (this.eventsFired < evs.length && evs[this.eventsFired].t <= this.time + 1e-6) {
              const ev = evs[this.eventsFired++]; if (this.loop && ev.t < prevT - 1e-6) continue;
              out.events.push(ev); if (onEvent) { try { onEvent(ev.effect, this.currentName, ev); } catch (e) {} }
            }
          }
          if (this.fade > 0 && this.prevPose) {
            this.fade = Math.max(0, this.fade - dt); const w = 1 - this.fade / (this.fadeDur || 1);
            // 混合：逐骨骼逐通道插值
            const blended = { bones: {} };
            const names = new Set(Object.keys(this.prevPose.bones || {}).concat(Object.keys(pose.bones || {})));
            for (const bn of names) {
              const a = (this.prevPose.bones || {})[bn] || {}, b = (pose.bones || {})[bn] || {};
              const mix = (x, y, def) => {
                if (x && y) return [x[0] + (y[0] - x[0]) * w, x[1] + (y[1] - x[1]) * w, x[2] + (y[2] - x[2]) * w];
                if (x) return [x[0] * (1 - w) + def[0] * w, x[1] * (1 - w) + def[1] * w, x[2] * (1 - w) + def[2] * w];
                if (y) return [def[0] * (1 - w) + y[0] * w, def[1] * (1 - w) + y[1] * w, def[2] * (1 - w) + y[2] * w];
                return null;
              };
              const o = {};
              const p = mix(a.position, b.position, [0, 0, 0]); if (p) o.position = p;
              const r = mix(a.rotation, b.rotation, [0, 0, 0]); if (r) o.rotation = r;
              const s = mix(a.scale, b.scale, [1, 1, 1]); if (s) o.scale = s;
              if (Object.keys(o).length) blended.bones[bn] = o;
            }
            TC.applyPose(this.geo, blended, 1);
            if (this.fade <= 0) { this.prevPose = null; this.prevClip = null; }
          } else TC.applyPose(this.geo, pose, 1);
          return out;
        },
        stop() { this.current = null; this.currentName = ''; this.finished = true; this.prevPose = null; if (this.geo) TC.applyPose(this.geo, null); }
      };
      return A;
    },

    /* 兼容性检查（对单枪归一模型/动画/资源，返回问题列表）：用于 CLI 报告与导入反馈 */
    validateGun(g) {
      const errs = [], warns = [];
      if (!g || !g.id) errs.push('缺少枪械 id');
      if (!g || !g.model || !Array.isArray(g.model.bones) || !g.model.bones.length) errs.push('缺少有效模型（geo_models）');
      if (!g || !g.texture) warns.push('缺少贴图（使用纯色回退）');
      if (!g || !g.anim || !g.anim.clips || !Object.keys(g.anim.clips).length) warns.push('缺少动画（使用程序化/静态姿态）');
      else if (!g.anim.clips.static_idle && !g.anim.clips.idle) warns.push('缺少 idle 动画');
      if (g && Array.isArray(g.warnings)) warns.push.apply(warns, g.warnings);
      if (g && (!g.sounds || !g.sounds.shoot)) warns.push('缺少原始开火音效（回退合成音）');
      if (g && g.luaScript) warns.push('Lua 状态机未执行（使用统一声明式 FSM；已映射动画：' + (g.anim && g.anim.clips ? Object.keys(g.anim.clips).join(',') : '无') + '）');
      return { ok: errs.length === 0, errors: errs, warnings: warns };
    },

    /* 安全清理贴图缓存：默认仅释放未被正式资源 owner 保护的条目；显式 {force:true} 才可全量释放（须先确保无在用模型） */
    clearCache(opts) {
      const force = opts === true || !!(opts && opts.force);
      let removed = 0, kept = 0;
      if (this._texCache) {
        for (const rec of Array.from(this._texCache.values())) {
          if (!force && rec.owners && rec.owners.size) { kept++; this._texStats.protectedSkipped++; continue; }
          this._texCache.delete(rec.key); this._texBytes = Math.max(0, this._texBytes - (rec.bytes || 0));
          if (this._texOwner && rec.owners) for (const o of rec.owners) if (this._texOwner.get(o) === rec.key) this._texOwner.delete(o);
          this._texDispose(rec); removed++;
        }
        if (force && this._texOwner) this._texOwner.clear();
        this._texBytes = 0;
        for (const rec of this._texCache.values()) this._texBytes += rec.bytes || 0;
        this._texStats.clears++;
      }
      return { removed, kept, disposed: removed, forced: force, stats: this.texCacheStats() };
    }
  };
})();
