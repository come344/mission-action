// 第 193 批（v94.99）：① 1P 手臂补齐后半截（肘垫+上臂，含丢雷/打针手模）；② Tunguska 履带重做包覆轮组；
//   ③ 核弹小镇墙面共面闪烁清理；④ 军需箱每日开启次数上限（10 次/日，库存与 CP 共用，跨端合并防绕过）
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
const __HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__HERE, '../..');
const FILE = path.join(ROOT, '使命行动.html');
const DIR = path.join(ROOT, 'tests', 'screenshots') + path.sep;
const url = pathToFileURL(FILE).href;
const HTML = fs.readFileSync(FILE, 'utf8');
const J = s => JSON.parse(s);
let pass = 0, fail = 0; const fails = [];
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info === undefined ? null : info).slice(0, 1800))); if (ok) pass++; else { fail++; fails.push(n); } };

chk('源码：1P 右臂/左臂补齐标记（第 193 批 armRUpper/armRElbow/_vmGripLimb 上臂+肘垫）',
  /第 193 批：补齐第一人称右臂后半截[\s\S]{0,700}upperR\.userData\.armUpper = true/.test(HTML)
  && /root\.userData\.armRUpper = upperR/.test(HTML) && /root\.userData\.armRElbow = elbowR/.test(HTML)
  && /第 193 批：补齐第一人称左臂后半截[\s\S]{0,900}up\.userData\.armUpper = true/.test(HTML)
  && /第 193 批：丢雷手模补齐肘垫/.test(HTML) && /第 193 批：打针持针手模补齐肘垫/.test(HTML));
chk('源码：Tunguska 履带重做（承重梁内缩减窄 + 侧裙/挡泥板/备用履带板 + 轮组收进履带环）',
  /第 193 批：履带重新包覆轮组[\s\S]{0,500}beamW: 0\.22, beamInset: 0\.15/.test(HTML)
  && /reworked = 193/.test(HTML) && /bodyL, 'roof'\), sx \* 1\.905/.test(HTML)
  && /sx \* 1\.58, 0\.90, 2\.50/.test(HTML) && /sx \* 1\.58, 0\.90, -2\.50/.test(HTML)
  && /第 193 批：车首备用履带板/.test(HTML) && /beamW = o\.beamW \|\| w \* 0\.9, beamX = x - sx \* \(o\.beamInset \|\| 0\)/.test(HTML));
chk('源码：核弹小镇共面修复 + 外围围墙转角收口 + 军需箱每日上限 UI/数据/合并',
  /第 193 批：东西围墙在南北墙之间收口/.test(HTML) && /第 193 批：东西道路改为中心 ±25/.test(HTML)
  && /第 193 批：阳台栏杆转角收口/.test(HTML) && /第 193 批：车道起点延到 ±11\.68/.test(HTML)
  && /const CRATE_DAILY_MAX = 10;/.test(HTML) && /function crateDailyInfo\(now\)/.test(HTML)
  && /第 193 批：军需箱每日开启次数上限/.test(HTML) && /第 193 批：军需箱每日开启次数合并/.test(HTML));

const b = await launch({ width: 1280, height: 720, mobile: false });
const ev = b.ev, wait = b.wait;
try {
  await b.nav(url);
  for (let i = 0; i < 260; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
  chk('启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

  // ---------- ① 1P 手臂模型：左右臂均有肘垫 + 上臂并越过近裁剪面 ----------
  const arm = J(await ev(`JSON.stringify((()=>{
    const out = {};
    for (const wid of ['m4a1','mp5','glock','awm','m870','knife']) {
      const vm = G.buildViewmodel(wid, null, 'iron', []);
      const hL = vm.userData.handL;
      let upL = null, epL = null;
      hL.traverse(o => { if (o.userData.armUpper) upL = o; if (o.userData.elbow) epL = o; });
      const upR = vm.userData.armRUpper || null, epR = vm.userData.armRElbow || null;
      vm.position.copy(vm.userData.basePos); vm.updateMatrixWorld(true);
      const box = o => { if (!o) return null; const bb = new THREE.Box3().setFromObject(o); return { minX: +bb.min.x.toFixed(3), maxX: +bb.max.x.toFixed(3), minZ: +bb.min.z.toFixed(3), maxZ: +bb.max.z.toFixed(3), minY: +bb.min.y.toFixed(3), maxY: +bb.max.y.toFixed(3) }; };
      out[wid] = { style: vm.userData.handLStyle, upR: !!upR, epR: !!epR, upRParentRoot: !!(upR && upR.parent === vm), epRParentRoot: !!(epR && epR.parent === vm),
        upL: !!upL, epL: !!epL, upLParentHandL: !!(upL && upL.parent === hL), epLParentHandL: !!(epL && epL.parent === hL),
        upRBox: box(upR), epRBox: box(epR), upLBox: box(upL), epLBox: box(epL),
        upLen: upL ? +upL.scale.z.toFixed(3) : 0, upRLen: upR ? +upR.scale.z.toFixed(3) : 0,
        upRMark: upR ? { up: upR.userData.armUpper === true, side: upR.userData.armSide } : null,
        upLMark: upL ? { up: upL.userData.armUpper === true, side: upL.userData.armSide } : null };
    }
    return out;
  })())`));
  for (const wid of ['m4a1', 'mp5', 'glock', 'awm', 'm870']) {
    const a = arm[wid];
    const lOk = wid === 'glock'
      ? (a.upLBox.minX < -0.45 && a.upLBox.maxZ < -0.15 && a.upLBox.maxY < -0.15 && a.epLBox.minX < -0.20)
      : (a.upLBox.maxZ > 0.0 && a.epLBox.minZ < 0.12);
    chk('1P ' + wid + '：右臂上臂(0.56m)/肘垫存在并挂在 root，左臂上臂(≥0.55m)/肘垫存在并挂在 handL；长枪左臂后端延伸到镜头后，手枪左臂从左下斜入且整条在镜头前可见',
      a.upR && a.epR && a.upRParentRoot && a.epRParentRoot && a.upRBox.maxZ > 0.38 && a.upRBox.minZ < -0.05 && a.upRLen === 0.56
      && a.upL && a.epL && a.upLParentHandL && a.epLParentHandL && a.upLen >= 0.55 && lOk
      && a.upRMark.up && a.upRMark.side === 'R' && a.upLMark.up && a.upLMark.side === 'L', a);
  }
  chk('1P 匕首：左手仍按近战规则隐藏占位（style=none），右臂后半截仍补齐；所有枪型右臂部件不被破坏',
    arm.knife.style === 'none' && !arm.knife.upL && arm.knife.upR && arm.knife.upRBox.maxZ > 0.38, arm.knife);

  // ---------- ④ 军需箱每日次数上限（含 UI 展示 / 双端合并） ----------
  const crate = J(await ev(`JSON.stringify((()=>{
    const out = {}; const S = G.S; const G_ = G;
    const old = { boxes: S.boxes, cp: S.cp, crateDaily: S.crateDaily, crateLog: S.crateLog, crateLast: S.crateLast, cratesTotal: S.cratesTotal, statsCrates: S.stats && S.stats.crates };
    const t0 = Date.now(), t1 = t0 + 86400000;
    S.boxes = 15; S.cp = 5000; S.crateDaily = { date: '', used: 0 }; S.crateLog = []; S.crateLast = null; S.cratesTotal = 0;
    out.max = G.CRATE_DAILY_MAX; out.cost = G.CP_CRATE_COST;
    out.day0 = G.crateDailyInfo(t0);
    const seq = [];
    const _mr = Math.random; Math.random = () => 0.5;   // 固定不出额外军需箱，便于精确核对库存扣减
    try {
      for (let i = 0; i < 12; i++) {
        const r = G.openCrate(false, t0);
        seq.push({ ok: !!r.ok, msg: (r.msg || '').slice(0, 22), used: r.daily ? r.daily.used : null, left: r.daily ? r.daily.left : null, boxes: S.boxes });
        if (i === 9 || i === 10 || i === 11) out['open' + (i + 1)] = seq[seq.length - 1];
      }
      out.tenOk = seq.slice(0, 10).every(x => x.ok) && seq.slice(10).every(x => !x.ok);
      out.cap = { boxesLeft: S.boxes, used: S.crateDaily.used, date: S.crateDaily.date, info: G.crateDailyInfo(t0) };
      const cp0 = S.cp; const rCp = G.openCrate(true, t0);
      out.cpBlocked = { ok: !!rCp.ok, msg: (rCp.msg || ''), cpUnchanged: S.cp === cp0, used: S.crateDaily.used, boxesUnchanged: S.boxes === 5 };
      const rNext = G.openCrate(false, t1);
      out.nextDay = { ok: !!rNext.ok, used: rNext.daily && rNext.daily.used, left: rNext.daily && rNext.daily.left, date: rNext.daily && rNext.daily.date, boxes: S.boxes };
    } finally { Math.random = _mr; }
    // UI：达到上限时按钮禁用 + 文案；未达上限显示剩余次数
    S.crateDaily = { date: G.crateDailyInfo(t0).date, used: 10 }; S.boxes = 3; S.cp = 1000; G.UI.openCrate();
    const m1 = document.querySelector('#modal') || document.querySelector('.modal');
    const txt1 = m1 ? m1.textContent.replace(/\\s+/g, ' ') : '';
    const bf1 = document.querySelector('[data-act="openCrateFree"]'), bc1 = document.querySelector('[data-act="openCrateCp"]');
    out.uiCap = { txt: txt1.slice(0, 260), hasUsed: /今日开箱\\s*10\\/10/.test(txt1), hasLimit: /次数已用完/.test(txt1), freeDisabled: !!(bf1 && bf1.disabled), cpDisabled: !!(bc1 && bc1.disabled) };
    if (G.UI.closeModal) G.UI.closeModal();
    S.crateDaily = { date: G.crateDailyInfo(t0).date, used: 3 }; G.UI.openCrate();
    const m2 = document.querySelector('#modal') || document.querySelector('.modal');
    const txt2 = m2 ? m2.textContent.replace(/\\s+/g, ' ') : '';
    const bf2 = document.querySelector('[data-act="openCrateFree"]'), bc2 = document.querySelector('[data-act="openCrateCp"]');
    out.uiLeft = { txt: txt2.slice(0, 260), has3: /今日开箱\\s*3\\/10/.test(txt2), hasLeft7: /余 7 次/.test(txt2), freeEnabled: !!(bf2 && !bf2.disabled), cpEnabled: !!(bc2 && !bc2.disabled) };
    if (G.UI.closeModal) G.UI.closeModal();
    // 合并：同日取较大 used，防双端各开一轮绕过；不同日取较新日期
    const A = { crateDaily: { date: '2027-01-02', used: 10 } }, B = { crateDaily: { date: '2027-01-02', used: 4 } };
    const M = G.Acc && G.Acc.mergeSaves ? G.Acc.mergeSaves(A, B) : null;
    const M2 = G.Acc && G.Acc.mergeSaves ? G.Acc.mergeSaves({ crateDaily: { date: '2027-01-02', used: 10 } }, { crateDaily: { date: '2027-01-03', used: 1 } }) : null;
    out.merge = { same: M && M.crateDaily, newer: M2 && M2.crateDaily };
    // 清理现场（测试浏览器存档不带到别处）
    S.boxes = old.boxes; S.cp = old.cp; S.crateDaily = old.crateDaily; S.crateLog = old.crateLog; S.crateLast = old.crateLast; S.cratesTotal = old.cratesTotal;
    if (S.stats) S.stats.crates = old.statsCrates;
    try { G.persist(); } catch (e) {}
    return out;
  })())`));
  chk('军需箱每日上限常量 = 10，初始余 10 次；连续开 10 次全部成功（库存 15→5），第 11/12 次被拒且不扣库存',
    crate.max === 10 && crate.day0.used === 0 && crate.day0.left === 10 && crate.tenOk && crate.open10 && crate.open10.ok === true
    && crate.open11 && crate.open11.ok === false && crate.open12 && crate.open12.ok === false && /次数已用完/.test(crate.open11.msg)
    && crate.cap.boxesLeft === 5 && crate.cap.used === 10 && crate.cap.info.left === 0, crate);
  chk('军需箱达到上限后 CP 开启同样被拒且 CP/库存不扣；次日 0 点自动重置并可继续开箱（used=1，余 9）',
    crate.cpBlocked.ok === false && /次数已用完/.test(crate.cpBlocked.msg) && crate.cpBlocked.cpUnchanged && crate.cpBlocked.used === 10 && crate.cpBlocked.boxesUnchanged
    && crate.nextDay.ok === true && crate.nextDay.used === 1 && crate.nextDay.left === 9 && crate.nextDay.boxes === 4 && /2027|2026|2028/.test(crate.nextDay.date), crate);
  chk('军需箱 UI：顶部显示 今日开箱 x/10；用完后两个按钮禁用并提示次数已用完；未用完显示剩余次数与按钮可用',
    crate.uiCap.hasUsed && crate.uiCap.hasLimit && crate.uiCap.freeDisabled && crate.uiCap.cpDisabled
    && crate.uiLeft.has3 && crate.uiLeft.hasLeft7 && crate.uiLeft.freeEnabled && crate.uiLeft.cpEnabled, { cap: crate.uiCap, left: crate.uiLeft });
  chk('云存档合并：同日军需箱次数取 max（10 vs 4 → 10），跨日取较新日期记录',
    crate.merge.same && crate.merge.same.used === 10 && crate.merge.newer && crate.merge.newer.date === '2027-01-03' && crate.merge.newer.used === 1, crate.merge);

  // ---------- ② Tunguska 履带：轮组收进履带环，承重梁内缩，新增护板/挡泥板/备用履带板 ----------
  const tg = J(await ev(`JSON.stringify((()=>{
    const g = G.Game, def = G.VEHICLES.find(v => v.id === 'spaa');
    const built = g.buildVehicleMesh(def, 1), grp = built.group;
    const tr = grp.userData.track || {};
    const wheels = (built.wheels || []).map(w => ({ x: +w.position.x.toFixed(3), y: +w.position.y.toFixed(3) }));
    const spins = (built.spinners || []).map(s => ({ x: +s.position.x.toFixed(3), y: +s.position.y.toFixed(3), d: s.userData.wheelD, sp: !!s.userData.sprocket }));
    const tracks = (built.tracks || []).map(t => ({ x: t.x, w: t.w, h: t.h, d: t.d, N: t.N, kind: t.kind, L: +t.L.toFixed(2) }));
    let meshCount = 0; grp.traverse(o => { if (o.isMesh) meshCount++; });
    return { model: G.vehicleFactionModel(def, 1).model, meta: { style: tr.style, loop: tr.loop, cleats: tr.cleats, width: tr.width, spockets: tr.spockets, sprocketTeeth: tr.sprocketTeeth, roadWheels: tr.roadWheels, reworked: tr.reworked },
      nWheels: wheels.length, wheels, nSpin: spins.length, spins, nTracks: tracks.length, tracks, meshCount };
  })())`));
  const trOuter = tg.tracks[0] ? Math.abs(tg.tracks[0].x) + tg.tracks[0].w / 2 : 0;
  const maxWheelOuter = Math.max(...tg.wheels.map(w => Math.abs(w.x) + 0.125));
  const maxSpinOuter = Math.max(...tg.spins.map(s => Math.abs(s.x) + 0.14));
  chk('Tunguska（红方 spaa）：2 条履带(宽 0.46 / 齿块 N≥24) + 10 路轮 + 4 链轮；第 193 批重做标记与履带环元数据完整',
    tg.model === '2K22 Tunguska' && tg.nTracks === 2 && tg.tracks.every(t => t.w >= 0.46 && t.w <= 0.53 && t.N >= 24) && tg.nWheels === 10 && tg.nSpin === 4
    && tg.meta.style === 'continuous-cleats' && tg.meta.loop && tg.meta.cleats && tg.meta.width === 0.46 && tg.meta.spockets === 2 && tg.meta.sprocketTeeth === 8 && tg.meta.roadWheels === 5 && tg.meta.reworked === 193
    && tg.spins.every(s => s.d === 0.52 && s.sp), tg);
  chk('Tunguska 履带包覆：路轮中心 ±1.58（原 ±1.88）、链轮中心 ±1.58（原 ±1.87），轮组外缘全部落在履带外缘(1.81m)以内',
    tg.wheels.every(w => Math.abs(Math.abs(w.x) - 1.58) < 0.01) && tg.spins.every(s => Math.abs(Math.abs(s.x) - 1.58) < 0.01)
    && maxWheelOuter < trOuter && maxSpinOuter < trOuter && trOuter >= 1.80 && tg.wheels.every(w => Math.abs(w.y - 0.36) < 0.01), { trOuter, maxWheelOuter, maxSpinOuter, wheels: tg.wheels, spins: tg.spins, tracks: tg.tracks });

  // ---------- ③ 核弹小镇：共面重叠检测（同朝向 + 重叠面积 >0.025㎡） ----------
  const nk = J(await ev(`JSON.stringify((()=>{
    const _orig = MapBuilder.prototype.addBox; const rec = [];
    MapBuilder.prototype.addBox = function(x, z, w, d, h, color, opt) { rec.push({ x: +x, z: +z, w: +w, d: +d, h: +h, color: color, y: +((opt && opt.y) || 0), kind: (opt && opt.kind) || '', nc: !!(opt && opt.noCollide) }); return _orig.apply(this, arguments); };
    try { G.buildMap('nuketown', false); } finally { MapBuilder.prototype.addBox = _orig; }
    const ov = (a0, a1, b0, b1) => Math.min(a1, b1) - Math.max(a0, b0);
    const pairs = [];
    for (let i = 0; i < rec.length; i++) for (let j = i + 1; j < rec.length; j++) {
      const A = rec[i], B = rec[j];
      const tests = [
        ['+x', A.x + A.w / 2, B.x + B.w / 2, A.z - A.d / 2, A.z + A.d / 2, B.z - B.d / 2, B.z + B.d / 2, A.y, A.y + A.h, B.y, B.y + B.h],
        ['-x', A.x - A.w / 2, B.x - B.w / 2, A.z - A.d / 2, A.z + A.d / 2, B.z - B.d / 2, B.z + B.d / 2, A.y, A.y + A.h, B.y, B.y + B.h],
        ['+z', A.z + A.d / 2, B.z + B.d / 2, A.x - A.w / 2, A.x + A.w / 2, B.x - B.w / 2, B.x + B.w / 2, A.y, A.y + A.h, B.y, B.y + B.h],
        ['-z', A.z - A.d / 2, B.z - B.d / 2, A.x - A.w / 2, A.x + A.w / 2, B.x - B.w / 2, B.x + B.w / 2, A.y, A.y + A.h, B.y, B.y + B.h],
        ['+y', A.y + A.h, B.y + B.h, A.x - A.w / 2, A.x + A.w / 2, B.x - B.w / 2, B.x + B.w / 2, A.z - A.d / 2, A.z + A.d / 2, B.z - B.d / 2, B.z + B.d / 2],
        ['-y', A.y, B.y, A.x - A.w / 2, A.x + A.w / 2, B.x - B.w / 2, B.x + B.w / 2, A.z - A.d / 2, A.z + A.d / 2, B.z - B.d / 2, B.z + B.d / 2]
      ];
      for (const t of tests) {
        if (Math.abs(t[1] - t[2]) > 0.004) continue;
        const o1 = ov(t[3], t[4], t[5], t[6]), o2 = ov(t[7], t[8], t[9], t[10]);
        if (o1 > 0.025 && o2 > 0.025) pairs.push({ f: t[0], plane: +t[1].toFixed(3), o1: +o1.toFixed(2), o2: +o2.toFixed(2),
          a: { x: +A.x.toFixed(2), y: +A.y.toFixed(2), z: +A.z.toFixed(2), w: +A.w.toFixed(2), d: +A.d.toFixed(2), h: +A.h.toFixed(2), k: A.kind }, b: { x: +B.x.toFixed(2), y: +B.y.toFixed(2), z: +B.z.toFixed(2), w: +B.w.toFixed(2), d: +B.d.toFixed(2), h: +B.h.toFixed(2), k: B.kind } });
      }
    }
    const filt = pairs.filter(p => !(p.plane <= 0.001 || (p.f === '-y' && p.a.y === 0 && p.b.y === 0) || ((p.a.k === 'floor' || p.a.k === 'stripe') && (p.b.k === 'floor' || p.b.k === 'stripe') && p.plane < 1.5)));
    const map = G.buildMap('nuketown', false);
    return { boxes: rec.length, totalPairs: pairs.length, filtered: filt.length, list: filt.slice(0, 8), connOk: !!(G.validateMapConnectivity(map) && G.validateMapConnectivity(map).ok) };
  })())`));
  chk('核弹小镇墙/建筑/车辆/栏杆等可见面共面重叠 = 0（仅剩地面类低高度层及 y=0 隐藏底面允许项）；地图连通性仍通过',
    nk.filtered === 0 && nk.connOk, nk);

  // ---------- 实机：1P 手臂截图 + Tunguska 履带截图 ----------
  await ev(`(()=>{ const g = G.Game; g.startBattle({ mode:'tdm', mapId:'desert', diff:1, ranked:false }); })()`);
  for (let i = 0; i < 220; i++) { if (await ev(`!!(G.Game.player && G.Game.subState==='playing')`)) break; await wait(100); }
  const aux = J(await ev(`JSON.stringify((()=>{
    const g = G.Game, p = g.player; g.paused = true; g.frozenAI = true; g.subState = 'playing'; g.playerLocked = false; p.alive = true; p.hp = p.maxHp = 100; p.vehicle = null;
    g.buildViewmodel(); g.syncViewmodel(0.016, false);
    const find = (root, key) => { let n = 0; if (root) root.traverse(o => { if (o.userData && o.userData[key]) n++; }); return n; };
    return { nade: !!g._nadeHand, med: !!g._medHand, nadeUp: find(g._nadeHand, 'armUpper'), nadeElbow: find(g._nadeHand, 'elbow'), medUp: find(g._medHand, 'armUpper'), medElbow: find(g._medHand, 'elbow') };
  })())`));
  chk('实机 1P 辅助手模：丢雷手模与打针持针手模均补齐上臂 + 肘垫各 1 件', aux.nade && aux.med && aux.nadeUp === 1 && aux.nadeElbow === 1 && aux.medUp === 1 && aux.medElbow === 1, aux);

  for (const wid of ['m4a1', 'glock']) {
    await ev(`(()=>{const g=G.Game,p=g.player; g.paused=true; g.frozenAI=true; g.subState='playing'; g.playerLocked=false; p.alive=true; p.hp=p.maxHp=100; p.vehicle=null; p.pos.set(0,0,-16.42); p.yaw=Math.PI; p.pitch=0; p.adsHeld=false; p.adsK=0; p.fireHeld=false; p.reloading=false; p.reloadT=0; G.S.settings.thirdPerson=false;
      p.equipSlot(0,'${wid}',[],'iron'); p.applySlot(0); g.buildViewmodel(); p.mag=p.wdef.mag; g.updateCamera(0.016); G.UI.frameHud(0.016); g.renderer.render(g.scene,g.camera); return 1;})()`);
    await wait(220); await b.shot(DIR + 't234_batch193_arm_' + wid + '_pc.png');
  }
  // Tunguska 侧面 & 3/4 特写
  await ev(`(()=>{
    const g = G.Game; g.paused = true;
    const ui = document.getElementById('ui'), lf = document.getElementById('lensFx');
    if (ui) ui.style.display = 'none'; if (lf) lf.style.display = 'none';
    const sc = new THREE.Scene(); sc.background = new THREE.Color(0x1b242c);
    sc.add(new THREE.HemisphereLight(0xbcc8d8, 0x3a423e, 0.78));
    sc.add(new THREE.AmbientLight(0x9aa6b2, 0.2));
    const key = new THREE.DirectionalLight(0xfff1dc, 0.95); key.position.set(-4, 9, 7); sc.add(key);
    const rim = new THREE.DirectionalLight(0x8fc7ff, 0.3); rim.position.set(5, 5, -6); sc.add(rim);
    const floor = new THREE.Mesh(new THREE.CylinderGeometry(28, 28, 0.2, 48), new THREE.MeshStandardMaterial({ color: 0x3d474e, roughness: 0.95, metalness: 0.02 })); floor.position.y = -0.1; sc.add(floor);
    const cam = new THREE.PerspectiveCamera(28, innerWidth / innerHeight, 0.05, 140);
    const grp = new THREE.Group(); sc.add(grp);
    const def = G.VEHICLES.find(v => v.id === 'spaa');
    const bt = g.buildVehicleMesh(def, 1); bt.group.rotation.y = Math.PI / 2; grp.add(bt.group);
    cam.position.set(0, 1.45, 8.4); cam.lookAt(0, 0.82, 0); cam.updateProjectionMatrix();
    g.renderer.setRenderTarget(null); g.renderer.render(sc, cam);
    window.__t234 = { g, sc, cam, grp, def };
    return 1;
  })()`);
  await wait(220); await b.shot(DIR + 't234_batch193_tunguska_side_pc.png');
  await ev(`(()=>{ const T = window.__t234, { g, sc, cam } = T; cam.fov = 32; cam.aspect = innerWidth / innerHeight; cam.position.set(4.6, 2.1, 5.4); cam.lookAt(0, 0.72, 0); cam.updateProjectionMatrix(); g.renderer.setRenderTarget(null); g.renderer.render(sc, cam); return 1; })()`);
  await wait(220); await b.shot(DIR + 't234_batch193_tunguska_34_pc.png');
  chk('实机截图后无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
} catch (e) {
  fail++; fails.push('异常 ' + (e && e.message || e));
  console.log('  FAIL 异常 :: ' + (e && e.stack || e));
} finally { try { await b.close(); } catch (e) {} }
console.log('\n==== t234 第193批（1P手臂 / Tunguska履带 / 核弹小镇闪烁 / 军需箱每日上限）: ' + pass + ' PASS / ' + fail + ' FAIL ====');
if (fails.length) console.log('FAILS: ' + fails.join(' | '));
process.exit(fail ? 1 : 0);
