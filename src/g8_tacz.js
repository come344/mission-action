/* ============================================================
 * g8_tacz.js — 第 93 批：TaCZ 运行时（第一人称视模 / 第三人称 LOD / 原始音效 / 状态机 / 本地 ZIP 导入 / 空间音频）
 *   - 依赖 G.TaczCore（g8_tacz_core.js）；不依赖具体图形后端
 *   - 公开仓库/线上构建默认不含任何 TaCZ 资源；资源通过 --tacz-bundle 本地构建或设置内本地 ZIP 导入
 * ============================================================ */
'use strict';
(function () {
  const CORE = G.TaczCore;
  /* 游戏武器 id → TaCZ 枪 id（精确同名自动匹配；仅记录语义等价别名，避免错配） */
  const ALIAS = {
    glock: 'glock_17', mp5: 'hk_mp5a5', scarl: 'scar_h', awm: 'ai_awp', barrett: 'm107',
    revolver: 'rhino357', vector: 'vector45', hk416: 'hk416d', scar: 'scar_h', scarh: 'scar_h', scarl_: 'scar_l',
    qbz191: 'qbz_191', ak74: 'ak74m', m16: 'm16a4', m4: 'm4a1', p320_: 'p320',
    ump: 'ump45', g3: 'hk_g3', mk23: 'hk_mk23', rpg: 'rpg7', pkm: 'pkm', rpk: 'rpk',
    svd: 'svd', sks: 'sks_tactical', m1014_: 'm1014', m870_: 'm870', m249_: 'm249', deagle_: 'deagle',
    m9: 'm9a4', beretta: 'm9a4', m1911_: 'm1911', tec9: 'tec_9', cz75_: 'cz75', b93r_: 'b93r', m95_: 'm95', m200: 'mrad', qbz95: 'qbz_95', mp7: 'hk_mp7a1'
  };

  const RT = G.TaczRuntime = {
    ready: false, guns: {}, bundles: [], events: {}, warnings: [], errors: [],
    active: false, imported: 0, _vmRec: null, _actorCache: new Map(), _models: new Map(),
    anchor: { pos: [0.17, -0.15, -0.40], rot: [0.02, -0.055, 0.015], ads: [-0.012, -0.105, -0.34] },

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
      return this;
    },

    registerBundle(bundle, info) {
      if (!bundle || bundle.format !== CORE.FORMAT || !bundle.guns) { this.errors.push('registerBundle: 格式不是 ' + CORE.FORMAT); return { ok: false, guns: 0 }; }
      this.bundles.push({ ...info, source: (info && info.source) || bundle.source || 'bundle' });
      let n = 0;
      for (const id of Object.keys(bundle.guns)) {
        const raw = bundle.guns[id]; if (!raw || !raw.id) continue;
        const g = Object.assign({}, raw);
        // 补齐字符串基 → sound 列表
        if (g.sounds) { for (const k of Object.keys(g.sounds)) { if (typeof g.sounds[k] === 'string') g.sounds[k] = [g.sounds[k]]; } }
        if (!g.anim) g.anim = { clips: {} };
        if (!g.attachments) g.attachments = {};
        g._bundle = bundle; g._warnings = (g._warnings || []).slice();
        this.guns[g.id] = g; n++;
      }
      if (bundle.events) for (const k of Object.keys(bundle.events)) { if (!this.events[k]) this.events[k] = []; if (Array.isArray(bundle.events[k])) this.events[k].push(...bundle.events[k]); }
      if (bundle.warnings && bundle.warnings.length) this.warnings.push(...bundle.warnings.slice(0, 80));
      this.active = n > 0;
      this.imported = Object.keys(this.guns).length;
      // 预解码已导入枪械的样本（异步，失败不阻断）
      for (const id of Object.keys(this.guns)) { try { G.TaczAudio.preloadGun(this.guns[id]); } catch (e) {} }
      // 如果游戏里玩家当前武器命中新枪，重置视模记录以应用新模型
      this._vmRec = null;
      return { ok: true, guns: n };
    },

    resolveId(wid) {
      if (!wid) return null;
      if (this.guns[wid]) return wid;
      const k = String(wid).toLowerCase();
      const a = ALIAS[k]; if (a && this.guns[a]) return a;
      // 常见后缀/前缀宽松匹配（仅当唯一）
      const cands = Object.keys(this.guns).filter(id => id === k || id.replace(/_/g, '') === k.replace(/_/g, ''));
      return cands.length === 1 ? cands[0] : null;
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
      const src = opts.lod && gun.lod && gun.lod.model ? gun.lod : gun;
      const tex = (opts.lod && gun.lod && gun.lod.texture) ? gun.lod.texture : gun.texture;
      let geo = null;
      try { geo = CORE.buildGeometry(src.model, tex, { lod: !!opts.lod, anisotropy: opts.lod ? 2 : 4, frustumCulled: opts.frustumCulled }); } catch (e) { this.errors.push('buildModel ' + wid + ': ' + String(e && e.message || e)); return null; }
      geo.modelKey = key; geo.gunId = gun.id; geo.isLod = !!opts.lod;
      // 自动归一缩放：以模型最大尺寸计（不同枪模型单位均为 1/16 方块，范围接近，仅做温和归一）
      const sz = geo.bounds.size; const maxDim = Math.max(sz[0], sz[1], sz[2]) || 1;
      geo.autoScale = opts.scale != null ? opts.scale : Math.max(0.18, Math.min(2.4, 0.62 / maxDim));
      if (opts.cache !== false) this._models.set(key, geo);
      return geo;
    },

    /* 为模型附加配件（按槽位把附件 geo 挂到枪械骨骼节点）；返回 {group, attached:[]} */
    attachParts(geo, gun, optIds) {
      const out = { group: new THREE.Group(), attached: [], bones: [] };
      const atts = gun.attachments || {};
      const list = optIds || {};
      // 附件-骨骼映射（TaCZ 模型的通用槽位骨骼名）
      const SLOT_BONES = { scope: ['scope_pos', 'sight_illuminated', 'sight', 'attachment_adapter'], muzzle: ['muzzle_pos', 'attachment_adapter'], grip: ['grip_pos', 'attachment_adapter'], stock: ['stock_pos', 'attachment_adapter'], laser: ['laser_pos', 'attachment_adapter'], extended_mag: ['mag_standard', 'attachment_adapter'] };
      for (const slot of Object.keys(list)) {
        const aid = list[slot]; if (!aid) continue;
        const arr = atts[slot] || []; const ad = arr.find(x => x && (x.id === aid || x.short === aid)); if (!ad || !ad.model || !ad.model.bones || !ad.model.bones.length) continue;
        const boneName = (SLOT_BONES[slot] || ['attachment_adapter']).find(bn => geo.boneMap[bn]); if (!boneName) continue;
        let ag = null; try { ag = CORE.buildGeometry(ad.model, ad.texture, { anisotropy: 2 }); } catch (e) { this.errors.push('attach ' + ad.id + ': ' + String(e && e.message || e)); continue; }
        ag.root.scale.setScalar(1); ag.root.name = 'tacz_att_' + ad.id;
        geo.boneMap[boneName].add(ag.root);
        out.attached.push({ slot, id: ad.id, name: ad.name || ad.id, bone: boneName, geo: ag, display: ad.display || {} });
      }
      return out;
    },

    /* 第一人称视模：模型组挂在相机上（独立层，不依赖游戏原有程序化枪模）；返回记录对象 */
    makeFirstPerson(wid, opts) {
      opts = opts || {};
      const gun = this.getGun(wid); if (!gun) return null;
      const geo = this.buildModel(gun.id, { lod: false, cache: false, anisotropy: 4 }); if (!geo) return null;
      const anchor = new THREE.Group(); anchor.name = 'tacz_fp_anchor';
      const fit = new THREE.Group(); fit.name = 'tacz_fp_fit';
      const s = geo.autoScale;
      fit.scale.setScalar(s);
      const c = geo.bounds; const cx = (c.min[0] + c.max[0]) * 0.5, cy = (c.min[1] + c.max[1]) * 0.5, cz = (c.min[2] + c.max[2]) * 0.5;
      // 居中位移必须放在被缩放组内部（position 不随 fit.scale 缩放）
      const modelWrap = new THREE.Group(); modelWrap.position.set(-cx, -cy, -cz); modelWrap.add(geo.root);
      fit.add(modelWrap); anchor.add(fit);
      // 世界坐标下枪口位置（用于火光/音效定位，可选）
      const muzzle = new THREE.Object3D(); muzzle.name = 'tacz_fp_muzzle';
      try {
        geo.root.updateMatrixWorld(true);
        const wp = new THREE.Vector3(); geo.muzzle.getWorldPosition(wp);
        // 相对 fit 局部（未缩放）：wp + fit.position；换算到 anchor 局部需 * s - center*s
        const local = new THREE.Vector3((wp.x - cx) * s, (wp.y - cy) * s, (wp.z - cz) * s);
        muzzle.position.copy(local);
      } catch (e) { muzzle.position.set(0, 0, -0.5); }
      anchor.add(muzzle);
      // 配件：只附加当前改造里存在的 TaCZ 配件（游戏 optic 名称做映射）
      const optMap = (G.TACZ_OPTIC_MAP || { holo: 'sight_rmr_dot', reddot: 'sight_rmr_dot', reflex: 'sight_rmr_dot', micro: 'sight_rmr_dot', acog: 'scope_acog_ta31', scope8: 'scope_standard_8x' });
      const attIds = {};
      const oid = opts.optic && optMap[opts.optic]; if (oid && (gun.attachments.scope || []).some(a => a.id === oid)) attIds.scope = oid;
      const att = this.attachParts(geo, gun, attIds);
      const animator = CORE.createAnimator(geo, gun.anim ? gun.anim.clips : {}, (effect, clipName, ev) => { G.TaczAudio.playEvent(gun, effect, { spatial: null, clip: clipName }); });
      // 初始姿态：static_idle / idle
      const idleName = ['static_idle', 'idle', 'idle_stand'].find(n => gun.anim && gun.anim.clips[n]);
      if (idleName) animator.play(idleName, { loop: true, silent: true });
      return { gun, geo, anchor, fit, muzzle, animator, idleName, state: 'idle', lastFireT: -99, lastReloading: false, lastWid: gun.id, att, autoScale: s, created: performance.now() };
    },

    /* 第一人称每帧更新：由 Game.syncViewmodel 末尾调用；返回 true 表示已接管显示（隐藏原程序化枪模） */
    updateFirstPerson(game, dt, p, vm, scoped, third) {
      if (!this.active) return false;
      const gun = this.getGun(p.weapon); if (!gun) { if (this._vmRec) { this._destroyVm(); } return false; }
      const w = p.wdef; if (w && w.melee) { this._destroyVm(); return false; }
      // 第三人称：第一人称视模不显示，交由角色模型的 TaCZ LOD 挂枪（见 buildActorGun）
      if (third) { if (this._vmRec && this._vmRec.anchor) this._vmRec.anchor.visible = false; return false; }
      if (!this._vmRec || this._vmRec.lastWid !== gun.id) {
        this._destroyVm();
        const rec = this.makeFirstPerson(gun.id, { optic: p.optic, atts: p.atts }); if (!rec) return false;
        game.camera.add(rec.anchor);
        this._vmRec = rec;
        // 首次取出播放 draw 动画（若存在）
        if (rec.animator.play('draw', { loop: false, fade: 0.08 })) rec.state = 'draw';
      }
      const rec = this._vmRec; const a = rec.anchor;
      const ads = clamp(p.adsK || 0, 0, 1);
      const basePos = this.anchor.pos, adsPos = this.anchor.ads, baseRot = this.anchor.rot;
      // 背景/状态偏移（轻量程序化叠加，保留原游戏操作手感；原始动画负责机械部件与换弹/拉栓）
      const t = game.time || 0;
      const moving = p.speedNow > 0.4 && p.stance === 'stand';
      const bobAmp = moving ? Math.min(1, p.speedNow / 5) : 0;
      let bx = Math.sin(p.bobT * 9.5) * 0.0045 * bobAmp, by = Math.abs(Math.cos(p.bobT * 9.5)) * 0.004 * bobAmp;
      const kick = p.kick || 0;
      let px = lerp(basePos[0], adsPos[0], ads), py = lerp(basePos[1], adsPos[1], ads), pz = lerp(basePos[2], adsPos[2], ads);
      px += bx; py += by - Math.abs(kick) * 0.10; pz += kick * 1.0;
      let rx = lerp(baseRot[0], 0, ads) + kick * 2.6, ry = lerp(baseRot[1], 0, ads), rz = lerp(baseRot[2], 0, ads);
      // 冲刺姿态（单手/双手与游戏既有 p._sprintVis / p._sprintStyle 一致）：压低/抬起视模
      const sf = clamp(p._sprintVis || 0, 0, 1);
      if (sf > 0.01 && !p.reloading && !(p.medT > 0)) {
        const one = (p._sprintStyle === 0);
        if (one) { rx -= sf * 0.48; ry += sf * 0.36; rz += sf * 0.18; py += sf * 0.045; px -= sf * 0.02; }
        else { rx += sf * 0.10; ry += sf * 0.48; rz -= sf * 0.10; py -= sf * 0.065; px -= sf * 0.055; }
      }
      if (p.medT > 0) { const mk = 1 - clamp(p.medT / (p.medT0 || 1.45), 0, 1); const up = Math.sin(clamp(mk / 0.18, 0, 1) * Math.PI * 0.5) * Math.min(1, Math.max(0, (1 - mk) / 0.16)); rz += up * 0.58; rx += up * 0.22; py -= up * 0.19; px += up * 0.06; }
      if (p.vaultT > 0) { const vk = 1 - clamp(p.vaultT / (p.vaultDur || 0.55), 0, 1); const vsw = Math.sin(vk * Math.PI); rx -= vsw * 0.38; ry += vsw * 0.16; py -= vsw * 0.08; }
      if (p.throwAnimT > 0) { rx -= 0.2; rz += 0.25; }
      // 墙体贴近收枪（与旧视模同样避免枪管穿墙）
      const wb = clamp(p._wallBlockVis || 0, 0, 1);
      if (wb > 0.01) { py -= wb * 0.12; pz += wb * 0.34; rx -= wb * 1.2; rz += wb * 0.18; }
      a.position.set(px, py, pz); a.rotation.set(rx, ry, rz);
      // 状态机（动画 + 事件）
      const A = rec.animator, clips = gun.anim ? gun.anim.clips : {};
      const has = n => !!(n && clips[n]);
      const reloading = !!p.reloading;
      if (reloading && !rec.lastReloading) {
        // 战术/空仓换弹：仍按弹药量选择；若缺省用通用程序化姿态
        const empty = (p.mag <= 0);
        const names = empty ? ['reload_empty', 'reload_tactical'] : ['reload_tactical', 'reload_empty'];
        const rn = names.find(has);
        if (rn) { A.play(rn, { loop: false, fade: 0.08 }); rec.state = 'reload'; } else rec.state = 'reload';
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
      let evOut = null;
      try { evOut = A.update(dt); } catch (e) { this.errors.push('anim: ' + String(e && e.message || e)); }
      // 非循环动画结束回落 idle（draw / fire / reload 结束后）
      if (A.finished && rec.state !== 'idle') {
        if (rec.state === 'reload' && reloading) { /* 换弹动画比游戏换弹时长略短时保持末帧 */ if (A.current && A.time < (A.current.length || 0) - 1e-3) { /* still */ } else { A.time = A.current ? A.current.length : 0; CORE.applyPose(rec.geo, CORE.sampleClip(A.current, A.time), 1); } }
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
      // 显示规则：高倍镜开镜隐藏视模（与旧逻辑一致）；机瞄保持
      const iron = !p.optic || p.optic === 'iron';
      const show = !(scoped && ads > 0.78 && !iron);
      a.visible = show;
      rec.geo.root.visible = true;
      // 记录调试指标
      rec.lastPos = [px, py, pz]; rec.lastAds = ads;
      return true;
    },

    releaseFirstPerson() { try { this._destroyVm(); } catch (e) {} },
    _destroyVm() {
      const rec = this._vmRec; if (!rec) return;
      try { if (rec.anchor && rec.anchor.parent) rec.anchor.parent.remove(rec.anchor); } catch (e) {}
      try { if (rec.geo && rec.geo.root) rec.geo.root.traverse(o => { if (o.geometry) o.geometry.dispose(); }); } catch (e2) {}
      this._vmRec = null;
    },

    /* 第三人称/角色挂枪：返回含 userData.muzzle 的轻量 Group（使用 LOD 模型并合并渲染）；无资源返回 null 由旧 buildGun 兜底 */
    buildActorGun(wid, opts) {
      if (!this.active) return null;
      const gun = this.getGun(wid); if (!gun) return null;
      let geo = null; try { geo = this.buildModel(gun.id, { lod: true, cache: false, anisotropy: 1, frustumCulled: false }); } catch (e) { return null; }
      if (!geo) return null;
      const wrap = new THREE.Group(); wrap.name = 'tacz_actor_' + gun.id;
      const s = Math.max(0.18, Math.min(2.4, 0.95 / Math.max(geo.bounds.size[0], geo.bounds.size[1], geo.bounds.size[2], 0.01)));
      const c = geo.bounds; const cx = (c.min[0] + c.max[0]) * 0.5, cy = (c.min[1] + c.max[1]) * 0.5, cz = (c.min[2] + c.max[2]) * 0.5;
      geo.root.scale.setScalar(s); geo.root.position.set(-cx * s, -cy * s, -cz * s);
      wrap.add(geo.root);
      const mz = new THREE.Object3D(); mz.name = 'muzzle';
      try { const wp = new THREE.Vector3(); geo.root.updateMatrixWorld(true); geo.muzzle.getWorldPosition(wp); wp.multiplyScalar(s); mz.position.set(wp.x - cx * s, wp.y - cy * s, wp.z - cz * s); } catch (e) { mz.position.set(0, 0, -0.5); }
      wrap.add(mz); wrap.userData.muzzle = mz; wrap.userData.tacz = true; wrap.userData.wid = gun.id; wrap.userData.lod = true;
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
        return r;
      } catch (e) { this.errors.push('importFiles: ' + String(e && e.message || e)); return { ok: false, error: String(e && e.message || e), guns: 0 }; }
    },

    stats() {
      const ids = Object.keys(this.guns);
      return { active: this.active, guns: ids.length, ids, mapped: this.mappedGuns(), bundles: this.bundles.length, warnings: this.warnings.length, errors: this.errors.slice(0, 8), audio: G.TaczAudio ? G.TaczAudio.stats() : null, vm: this._vmRec ? { wid: this._vmRec.lastWid, state: this._vmRec.state, clip: this._vmRec.animator.currentName, bones: this._vmRec.geo.stats } : null };
    }
  };

  /* ============================================================
   * G.TaczAudio — WebAudio 原始 OGG 样本层：3D 定位/低通/距离/声部池/压缩限幅/后台恢复
   * ============================================================ */
  const TA = G.TaczAudio = {
    buffers: new Map(), loading: new Map(), failed: new Map(),
    maxVoices: 24, voices: 0, played: 0, dropped: 0, decoded: 0, failedCount: 0, lastOther: 0, _bus: null, _preT: 0,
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
    getBuffer(url) {
      if (this.buffers.has(url)) return this.buffers.get(url);
      if (this.loading.has(url) || this.failed.has(url)) return null;
      const ctx = (G.AUD && G.AUD.ctx) || null; if (!ctx || !url) return null;
      this.loading.set(url, true);
      const p = fetch(url).then(r => r.arrayBuffer()).then(ab => new Promise((res, rej) => {
        // 兼容旧 Safari：回调式 decodeAudioData
        let done = false; const ok = b => { if (!done) { done = true; res(b); } }; const bad = e => { if (!done) { done = true; rej(e); } };
        try { const pr = ctx.decodeAudioData(ab, ok, bad); if (pr && pr.then) pr.then(ok, bad); } catch (e) { bad(e); }
      })).then(buf => { this.loading.delete(url); this.buffers.set(url, buf); this.decoded++; return buf; }).catch(err => { this.loading.delete(url); this.failed.set(url, String(err && err.message || err)); this.failedCount++; return null; });
      this.loading.set(url, p);
      return null;
    },
    onAudioReady() { if (!RT.active) return; for (const id of Object.keys(RT.guns)) { try { this.preloadGun(RT.guns[id]); } catch (e) {} } },
    preloadGun(gun) {
      if (!gun || !gun.sounds) return;
      const urls = [];
      for (const k of Object.keys(gun.sounds)) { const a = gun.sounds[k]; if (Array.isArray(a)) for (const u of a) if (typeof u === 'string' && u.startsWith('data:')) urls.push(u); }
      // 只预解码主要事件，避免本地导入时一次解码数百个文件；其他事件播放时按需懒解码
      const main = ['shoot', 'shoot_3p', 'draw', 'put_away'];
      let n = 0;
      for (const k of main) { const a = gun.sounds[k]; if (!Array.isArray(a)) continue; for (const u of a) { if (n++ < 12) this.getBuffer(u); } }
      if (gun.events) { for (const ek of Object.keys(gun.events)) { const a = gun.events[ek]; if (Array.isArray(a) && a.length && n++ < 24) this.getBuffer(a[0]); } }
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
      if (this.voices >= maxV) { this.dropped++; return true; }
      // 随机变体（原始多 take 变体）；按播放顺序轮换兜底
      let url = null, buf = null;
      for (let k = 0; k < list.length; k++) {
        const u = list[(this._rr = ((this._rr || 0) + 1) % list.length)];
        const b = this.getBuffer(u); if (b) { url = u; buf = b; break; }
      }
      if (!buf) return false;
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
        this.voices++; this.played++;
        src.onended = () => { this.voices = Math.max(0, this.voices - 1); try { src.disconnect(); g.disconnect(); } catch (e) {} };
        src.start(ctx.currentTime + 0.001);
        return true;
      } catch (e) { this.failedCount++; return false; }
    },
    playEvent(gun, effect, opt) {
      if (!gun || !effect) return false;
      let list = null;
      const s = gun.sounds || {};
      if (s[effect]) list = this._list(gun, effect);
      if (!list) {
        // 优先本枪事件表，其次全局 bundle events（按 tacz:xxx 或 basename 匹配）
        const evs = gun.events || {};
        const allEv = (gun._bundle && gun._bundle.events) || {};
        if (evs[effect]) list = evs[effect];
        else if (allEv[effect]) list = allEv[effect];
        else {
          const base = String(effect).split('/').pop();
          for (const k of Object.keys(allEv)) { if (k === effect || k.split('/').pop() === base) { list = allEv[k]; break; } }
          if (!list) for (const k of Object.keys(evs)) { if (k === effect || k.split('/').pop() === base) { list = evs[k]; break; } }
        }
      }
      if (!list || !list.length) return false;
      return this.playSampleList(list, opt || {});
    },
    /* 由 sfx() 首行调用：接管已映射枪械的 gunshot（第一/第三人称选择原始 shoot / shoot_3p；未命中返回 false 走合成） */
    tryPlay(name, opt) {
      if (name !== 'gunshot' || !RT.active) return false;
      const wid = opt && opt.wid; if (!wid) return false;
      const gun = RT.getGun(wid); if (!gun) return false;
      const sp = opt && opt.spatial;
      const key = sp ? 'shoot_3p' : 'shoot';
      const list = this._list(gun, key); if (!list || !list.length) return false;
      const played = this.playSampleList(list, opt || {});
      return played;
    },
    stats() { return { buffers: this.buffers.size, loading: this.loading.size, failed: this.failed.size, voices: this.voices, played: this.played, dropped: this.dropped, decoded: this.decoded, failedCount: this.failedCount }; }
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
    const indexDir = 'data/' + ns + '/index/guns';
    const idxPaths = paths.filter(p => rel(p).startsWith(indexDir + '/') && rel(p).endsWith('.json'));
    let ids = idxPaths.map(p => rel(p).slice(indexDir.length + 1).replace(/\.json$/, ''));
    if (opts.guns && opts.guns.length) { const want = new Set(opts.guns.concat(Object.values(ALIAS))); ids = ids.filter(id => want.has(id) || want.has(ALIAS[id])); }
    else if (opts.onlyMapped !== false) {
      // 默认只导入与游戏武器库匹配的枪（避免一次解码 100MB）；显式 onlyMapped:false 时全包
      const W = (typeof WEAPONS !== 'undefined') ? WEAPONS : [];
      const gm = new Set(); for (const w of W) { if (w.melee) continue; gm.add(w.id); if (ALIAS[w.id]) gm.add(ALIAS[w.id]); }
      ids = ids.filter(id => gm.has(id));
    }
    const bundle = { format: CORE.FORMAT, source: { pack: 'local-import', importedAt: new Date().toISOString() }, guns: {}, events: {}, warnings: [] };
    const eventCache = new Map();
    const pushEvent = (ref, data) => { if (!ref) return; if (!eventCache.has(ref)) { eventCache.set(ref, 1); if (!bundle.events[ref]) bundle.events[ref] = []; bundle.events[ref].push(data); } };
    const soundRefToData = (ref) => {
      const r = CORE.splitRef(ref);
      // 音效目录：assets/<ns>/tacz_sounds/<path>.ogg；兼容 assets/<ns>/sounds/...
      const hit = refFind(ref, ['assets/{ns}/tacz_sounds/{path}.ogg', 'assets/{ns}/tacz_sounds/{path}.wav', 'assets/{ns}/sounds/{path}.ogg']);
      return hit ? dataUrlOf(norm.get(hit), hit) : null;
    };
    for (const id of ids) {
      try {
        const idx = parseFile(root + indexDir + '/' + id + '.json') || {};
        const dispRef = idx.display || (ns + ':' + id + '_display'), dataRef = idx.data || (ns + ':' + id + '_data');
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
        let anim = { clips: {}, warnings: [] };
        const mergeAnimFile = (p) => { if (!p) return; const raw = parseFile(p); if (!raw) return; const n = CORE.normalizeAnimations(raw, { warnings }); for (const k of Object.keys(n.clips)) if (!anim.clips[k]) anim.clips[k] = n.clips[k]; };
        if (display.animation) mergeAnimFile(refFind(display.animation, ['assets/{ns}/animations/{path}.animation.json', 'assets/{ns}/animations/{path}.json']));
        if (display.use_default_animation) { const defName = String(display.use_default_animation).replace(/_default$/, '') + '_default'; mergeAnimFile(find(['assets/' + ns + '/animations/' + defName + '.animation.json'])); }
        // 音效
        const sounds = {};
        const snd = display.sounds || {};
        for (const k of Object.keys(snd)) { const u = soundRefToData(snd[k]); if (u) { if (!sounds[k]) sounds[k] = []; sounds[k].push(u); } }
        // 附加音效事件：扫描动画 sound_effects → bundle.events（共享映射，按引用去重）
        // 枪事件表：给本枪保存一份直接可查的 events（避免不同枪共享引用但 bundle.events 去重）
        const evMap = {}; const evsRefs = new Set();
        for (const cn of Object.keys(anim.clips)) { const clip = CORE.normalizeClipForEvents ? null : null; }
        // 直接从原始动画重新收集事件耗时；从归一 anim 的 clip 事件（若 normalizeAnimations 提供 events）：遍历每个 clip 的事件
        // （normalizeAnimations 未保留 clip 级 events 字段时从原 JSON 再取：简单扫描 raw files）
        const animFiles = [];
        if (display.animation) { const ap = refFind(display.animation, ['assets/{ns}/animations/{path}.animation.json', 'assets/{ns}/animations/{path}.json']); if (ap) animFiles.push(ap); }
        for (const ap of animFiles) { const raw = parseFile(ap); const as = raw && raw.animations ? raw.animations : {}; for (const cn of Object.keys(as)) { const se = as[cn] && as[cn].sound_effects; if (!se) continue; for (const tk of Object.keys(se)) { const arr = Array.isArray(se[tk]) ? se[tk] : [se[tk]]; for (const e of arr) { const ef = e && typeof e === 'object' ? e.effect : e; if (typeof ef !== 'string' || !ef) continue; if (evsRefs.has(ef)) continue; evsRefs.add(ef); const du = soundRefToData(ef); if (du) { evMap[ef] = [du]; pushEvent(ef, du); } } } } }
        // 配件：可装配类型 → 收集该类型所有 attachment（仅解析有 display 的；限制数量以控制 bundle）
        const attachments = {};
        const allow = Array.isArray(data && data.allow_attachment_types) ? data.allow_attachment_types : (Array.isArray(display.allow_attachments) ? display.allow_attachments : []);
        const attIdxDir = 'data/' + ns + '/index/attachments/';
        const attPaths = paths.filter(p => rel(p).startsWith(attIdxDir) && rel(p).endsWith('.json'));
        let attBudget = 48;
        for (const ap of attPaths) {
          if (attBudget <= 0) break;
          const aid = rel(ap).slice(attIdxDir.length).replace(/\.json$/, ''); const ai = parseFile(ap); if (!ai) continue;
          const adDispP = refFind(ai.display || (ns + ':' + aid + '_display'), ['assets/{ns}/display/attachments/{path}.json', 'assets/{ns}/display/{path}.json']); const adDisp = adDispP ? parseFile(adDispP) : null; if (!adDisp) continue;
          const slot = String(adDisp.slot || ai.slot || '').split('/').pop();
          // TaCZ slot 名如 scope_acog_ta31 / muzzle_silencer_phantom_s1 / grip_vertical_ranger；按前缀归类到武器允许类型
          const slotKind = /^scope|^sight/.test(aid) || adDisp.scope || (adDisp.zoom && adDisp.zoom.length) ? 'scope' : /^muzzle/.test(aid) ? 'muzzle' : /^grip/.test(aid) ? 'grip' : /^stock/.test(aid) ? 'stock' : /laser/.test(aid) ? 'laser' : /extended_mag|^mag/.test(aid) ? 'extended_mag' : '';
          if (!slotKind || (allow.length && allow.indexOf(slotKind) < 0 && !(slotKind === 'extended_mag' && allow.indexOf('extended_mag') >= 0))) continue;
          if (!attachments[slotKind]) attachments[slotKind] = [];
          if (attachments[slotKind].length >= 6) continue;
          let am = null, at = '';
          if (adDisp.model) { const amp = refFind(adDisp.model, ['assets/{ns}/geo_models/{path}.json']); const ar = amp ? parseFile(amp) : null; am = ar ? CORE.normalizeGeometry(ar, { warnings }) : null; }
          if (adDisp.texture) { const atp = refFind(adDisp.texture, ['assets/{ns}/textures/{path}.png']); if (atp) at = dataUrlOf(norm.get(atp), atp); }
          attachments[slotKind].push({ id: aid, name: aid, slot: slotKind, display: adDisp, data: parseFile(refFind(ai.data || (ns + ':' + aid + '_data'), ['data/{ns}/data/attachments/{path}.json'])) || null, model: am, texture: at });
          attBudget--;
        }
        bundle.guns[id] = { id, name: idx.name || id, type: idx.type || '', index: idx, display, data, model, texture, lod, anim, sounds, events: evMap, attachments, luaScript: display.state_machine || '', warnings };
      } catch (e) { bundle.warnings.push(id + ': ' + String(e && e.message || e)); }
    }
    if (!Object.keys(bundle.guns).length) throw new Error('未解析到匹配的枪械（需要本地 TaCZ 枪包 ZIP 且包含允许的枪械）');
    return bundle;
  }

  /* 设置面板：绑定本地导入按钮（若页面存在 #taczZipInput）；由 g5_ui 调用 */
  RT.bindImportUI = function () {
    const inp = document.getElementById('taczZipInput'); if (!inp || inp._taczBound) return; inp._taczBound = true;
    inp.addEventListener('change', async () => {
      const f = inp.files && inp.files[0]; if (!f) return;
      if (G.UI && G.UI.toast) G.UI.toast('📦 正在解析本地 TaCZ 枪包…');
      const r = await RT.importZip(f, {});
      if (G.UI && G.UI.toast) G.UI.toast(r.ok ? ('✓ TaCZ 枪包已导入：' + r.guns + ' 把武器模型/动画/音效已启用') : ('✗ 导入失败：' + (r.error || '未知错误')));
      const st = document.getElementById('taczImportStatus'); if (st) st.textContent = r.ok ? ('已导入 ' + Object.keys(RT.guns).length + ' 把 · 映射 ' + RT.mappedGuns().length + ' 把') : ('导入失败：' + (r.error || ''));
      inp.value = '';
    });
  };

  /* 自动初始化（脚本在 DOM 尾部加载）：读取内联 bundle 并绑定导入 */
  try { RT.init(); } catch (e) { RT.errors.push(String(e && e.message || e)); }
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { try { RT.bindImportUI(); } catch (e) {} });
    else setTimeout(() => { try { RT.bindImportUI(); } catch (e) {} }, 0);
  }
})();
