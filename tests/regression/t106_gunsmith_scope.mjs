// 第 56 批验收：① 高倍镜模型合理化（真实镜筒/物镜/目镜/调节塔/双镜环）
//               ② 修复枪械模型穿墙（第一人称 + 第三人称贴墙收枪）
//               ③ 独立「枪械改装」板块 + 背包移除配件/瞄具改装
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const __HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__HERE, '../..');
const FILE = path.join(ROOT, '使命行动.html');
const DIR = path.join(ROOT, 'tests', 'screenshots') + path.sep;
const url = pathToFileURL(FILE).href;
const J = s => JSON.parse(s);
let pass = 0, fail = 0; const fails = [];
const chk = (name, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + name + (ok ? '' : ' :: ' + JSON.stringify(info))); if (ok) pass++; else { fail++; fails.push(name); } };
const p = await launch({ width: 1280, height: 768 });
try {
  await p.ev(`localStorage.removeItem('cod_op_save_v1')`).catch(() => {});
  await p.nav(url);
  for (let i = 0; i < 150; i++) { if (await p.ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await p.wait(100); }
  const errs0 = p.errors; chk('启动无脚本错误', errs0.length === 0, errs0.slice(0, 3));
  await p.ev(`(()=>{window._toastLog=[]; const o=G.UI.toast.bind(G.UI); G.UI.toast=function(m){ window._toastLog.push(String(m)); return o(m); };})()`);

  // ---------- 1. 数据与枪械改装板块 ----------
  const base = J(await p.ev(`JSON.stringify({
    gs: G.S.gunsmith, slots: G.GS_SLOTS.map(x=>x.id), attN: Object.keys(G.GS_ATTS).length,
    gsW: G.gunsmithFor('m4a1'), gsAwm: G.gunsmithFor('awm'),
    optM4: G.gsOptions(WMAP.m4a1,'optic').length, optPistol: G.gsOptions(WMAP.glock,'optic').length,
    btn: !!document.getElementById('btnGunsmith'),
    bagEntry: document.documentElement.innerHTML.indexOf('data-act="openGunsmith"') >= 0,
    hasPickOpticAct: document.documentElement.innerHTML.indexOf('data-act="pickOptic"') >= 0
  })`));
  chk('枪械改装存档默认空对象 + 六大槽位', typeof base.gs === 'object' && base.gs && base.slots.join(',') === 'optic,muzzle,barrel,grip,mag,stock' && base.attN >= 21, base);
  chk('第103批：大厅独立「枪械改装」入口已移除，改由背包每把武器卡片「🔧 改装」按钮进入', base.btn === false && base.bagEntry === true, base);
  chk('默认配置：步枪机瞄、狙击枪默认高倍镜', base.gsW.optic === 'iron' && base.gsAwm.optic === 'sniper', base);
  chk('不同枪械瞄具池合理（手枪 13 种 / 步枪 26 种，含第 59 批 10 种 + 第 151 批夜视仪 / 热成像全枪可用）', base.optM4 === 26 && base.optPistol === 13, base);

  await p.ev(`(()=>{ G.S.loadout.primary='m4a1'; G.UI.gsSlot='optic'; G.UI.openGunsmith(); })()`); await p.wait(180);
  const ui1 = J(await p.ev(`JSON.stringify((()=>{
    const mb=document.getElementById('modalBody'), m=document.getElementById('modal');
    const tabs=[...mb.querySelectorAll('.catTab[data-act="gsSlot"]')];
    const txt=mb.innerText;
    return { on:m.classList.contains('on'), title:document.getElementById('modalTitle').innerText, sub:document.getElementById('modalSub').innerText,
      slotTabs:tabs.length, tabSlots:tabs.map(x=>x.dataset.val).join(','), pickBtns:mb.querySelectorAll('[data-act="gsPick"]').length,
      gunBtns:mb.querySelectorAll('[data-act="gsGun"],[data-act="gsCat"],.gsGunBtn').length,
      hasGunPickText: txt.indexOf('选择枪械')>=0,
      preview: !!(document.getElementById('gsPv') && mb.querySelector('#gsPvWrap')),
      sw: mb.scrollWidth, cw: mb.clientWidth
    };})())`));
  chk('「枪械改装」弹窗正常打开，左栏为六大配件类型标签 + 枪械皮肤分类（瞄准镜/枪口/枪管/握把/弹夹/枪托/皮肤）', ui1.on && ui1.title.indexOf('枪械改装') >= 0 && ui1.slotTabs === 11 && ui1.tabSlots === 'optic,muzzle,barrel,grip,mag,stock,skillB,skillG,skillR,skins,streaks', ui1);
  chk('已删除选择枪械板块，默认展示当前主武器（M4A1）瞄准镜列表与 360° 模型预览', ui1.gunBtns === 0 && ui1.hasGunPickText === false && ui1.pickBtns >= 20 && ui1.preview, ui1);
  // 点开各配件类型后在下方列表查看选项齐全（沿用旧枪械选择模式：点类型标签 → 下方选配件）
  const slotTexts = J(await p.ev(`JSON.stringify((()=>{
    const out={};
    for(const sl of G.GS_SLOTS){ G.UI.gsSlot=sl.id; G.UI.openGunsmith(); const mb=document.getElementById('modalBody'); out[sl.id]={n:mb.querySelectorAll('[data-act="gsPick"]').length, txt:mb.innerText}; }
    G.UI.gsSlot='optic'; G.UI.openGunsmith();
    return out;
  })())`));
  const hasMz = slotTexts.muzzle.txt.indexOf('消音器')>=0 && slotTexts.muzzle.txt.indexOf('补偿器')>=0;
  const hasBarrel = slotTexts.barrel.txt.indexOf('长枪管')>=0 && slotTexts.barrel.txt.indexOf('短枪管')>=0;
  const hasGrip = slotTexts.grip.txt.indexOf('垂直握把')>=0 && slotTexts.grip.txt.indexOf('激光指示器')>=0;
  const hasMag = slotTexts.mag.txt.indexOf('高容量弹匣')>=0 && slotTexts.mag.txt.indexOf('低容量弹匣')>=0;
  const hasStock = slotTexts.stock.txt.indexOf('战术枪托')>=0 && slotTexts.stock.txt.indexOf('轻量枪托')>=0;
  const hasOptic = slotTexts.optic.txt.indexOf('4倍镜')>=0 || slotTexts.optic.txt.indexOf('ACOG')>=0;
  const totalOpts = Object.values(slotTexts).reduce((s,x)=>s+x.n,0);
  chk('点开六类配件后在下方列表选项齐全（消音器/长短枪管/握把/高低容量弹夹/枪托/瞄具）', Object.values(slotTexts).every(x=>x.n>=2) && totalOpts>=60 && hasMz && hasBarrel && hasGrip && hasMag && hasStock && hasOptic, { counts:Object.fromEntries(Object.entries(slotTexts).map(([k,v])=>[k,v.n])), totalOpts });
  chk('配件面板（原选择枪械位置）与选项列表不横向溢出弹窗', ui1.sw <= ui1.cw + 4, ui1);
  await p.shot('/tmp/t56_gunsmith_desktop.png');

  // 通过点击真实 UI 配置 M4A1（消音器 + 长枪管 + 垂直握把 + 高容量弹匣 + 战术枪托 + 4倍镜）
  const clickAct = async (act, slot, val) => p.ev(`(()=>{const el=document.querySelector('#modalBody [data-act="${act}"]${slot ? `[data-slot="${slot}"]` : ''}${val ? `[data-val="${val}"]` : ''}'); if(!el) return false; el.click(); return true;})()`);
  for (const [slot, val] of [['optic', 'acog'], ['muzzle', 'muzzle_suppressor'], ['barrel', 'barrel_long'], ['grip', 'grip_vertical'], ['mag', 'mag_high'], ['stock', 'stock_tactical']]) {
    const okTab = await p.ev(`(()=>{const el=document.querySelector('#modalBody [data-act="gsSlot"][data-val="${slot}"]'); if(!el) return false; el.click(); return true;})()`); await p.wait(80);
    const ok = await clickAct('gsPick', slot, val); await p.wait(60); if (!okTab || !ok) chk('点击配件 ' + val, false, { slot, val, okTab, ok });
  }
  const cfg = J(await p.ev(`JSON.stringify({
    saved: G.S.gunsmith.m4a1, store: JSON.parse(localStorage.getItem('cod_op_save_v1')).gunsmith.m4a1,
    atts: G.gunsmithAtts('m4a1'), optic: G.gunsmithOptic('m4a1'),
    w: (()=>{const d=G.attWdef('m4a1', G.gunsmithAtts('m4a1'), G.gunsmithOptic('m4a1')); const b=WMAP.m4a1; return {dmg:[b.dmg,d.dmg],mag:[b.mag,d.mag],recoil:[b.recoil,d.recoil],spread:[b.spread,d.spread],ads:[b.ads,d.ads],reload:[b.reload,d.reload],zoom:d.zoom,attName:d.attName,opticName:d.opticName};})(),
    summaryTxt: document.getElementById('modalBody').innerText.indexOf('消音')>=0
  })`));
  chk('点击 UI 写入六大槽位配置并持久化到 localStorage', cfg.saved && cfg.saved.optic === 'acog' && cfg.saved.muzzle === 'muzzle_suppressor' && cfg.saved.barrel === 'barrel_long' && cfg.saved.grip === 'grip_vertical' && cfg.saved.mag === 'mag_high' && cfg.saved.stock === 'stock_tactical' && cfg.store && cfg.store.optic === 'acog', cfg);
  chk('枪械改装属性生效：弹匣 30→45、伤害提升、后坐力/散布降低、开镜变慢', cfg.w.mag[0] === 30 && cfg.w.mag[1] === 45 && cfg.w.dmg[1] > cfg.w.dmg[0] && cfg.w.recoil[1] < cfg.w.recoil[0] && cfg.w.spread[1] < cfg.w.spread[0] && cfg.w.ads[1] > cfg.w.ads[0], cfg.w);
  chk('配件名与瞄具名正确回显', cfg.w.attName.indexOf('消音') >= 0 && cfg.w.attName.indexOf('长管') >= 0 && cfg.w.attName.indexOf('高容量') >= 0 && cfg.w.opticName === '4倍镜', cfg.w);

  // 随机改装 / 恢复原厂
  await clickAct('gsRandom'); await p.wait(80);
  const rnd = J(await p.ev(`JSON.stringify({saved:G.S.gunsmith.m4a1, atts:G.gunsmithAtts('m4a1')})`));
  chk('「随机改装」生成完整槽位配置', rnd.saved && rnd.saved.optic && rnd.atts.length >= 1, rnd);
  await clickAct('gsReset'); await p.wait(80);
  const rst = J(await p.ev(`JSON.stringify({raw:G.S.gunsmith.m4a1, atts:G.gunsmithAtts('m4a1'), optic:G.gunsmithOptic('m4a1')})`));
  chk('「恢复原厂」清空该枪改装，回到默认机瞄/无配件', !rst.raw && rst.atts.length === 0 && rst.optic === 'iron', rst);
  // 重新配置主武器用于战斗验证
  await p.ev(`(()=>{G.S.gunsmith.m4a1={optic:'acog',muzzle:'muzzle_suppressor',barrel:'barrel_long',grip:'grip_vertical',mag:'mag_high',stock:'stock_tactical'}; G.S.gunsmith.glock={optic:'reddot',muzzle:'muzzle_compensator',barrel:'barrel_short',grip:'grip_laser',mag:'mag_low',stock:'stock_light'}; G.persist();})()`);

  // ---------- 2. 背包移除配件/瞄具改装 ----------
  await p.ev(`G.UI.openLoadout()`); await p.wait(120);
  const lo = J(await p.ev(`JSON.stringify((()=>{const mb=document.getElementById('modalBody'); const txt=mb.innerText;
    return {on:document.getElementById('modal').classList.contains('on'), hasOpticSec: txt.indexOf('武器瞄具')>=0 || txt.indexOf('每局随机配镜')>=0,
      pickOptics: mb.querySelectorAll('[data-act="pickOptic"]').length, hasPickPrimary: mb.querySelectorAll('[data-act="pickPrimary"]').length>0,
      hasPerks: txt.indexOf('被动技能')>=0, hasGsTip: txt.indexOf('枪械改装')>=0, sub:document.getElementById('modalSub').innerText};})())`));
  chk('背包不再包含瞄具/配件更换区（无 pickOptic / 无「武器瞄具」/无随机配镜）', lo.on && !lo.hasOpticSec && lo.pickOptics === 0 && lo.hasPickPrimary && lo.hasPerks && lo.hasGsTip, lo);
  chk('背包副标题不再提瞄具', lo.sub.indexOf('瞄具') < 0 && lo.sub.indexOf('枪械改装') < 0, lo);

  // ---------- 3. 进入战斗应用枪械改装 ----------
  await p.ev(`G.UI.closeModal(); G.S.settings.thirdPerson=false; G.Game.startBattle({mode:'tdm',mapId:'desert',diff:1,ranked:false});`);
  for (let i = 0; i < 150; i++) { if (await p.ev("G.Game.subState==='playing'")) break; await p.wait(100); }
  await p.wait(250);
  const bt = J(await p.ev(`JSON.stringify((()=>{const g=G.Game,p=g.player;
    return {slot0:{w:p.slots[0], atts:p.slotAtts[0], optic:p.slotOptics[0], mag:p.slotW[0].mag, dmg:p.slotW[0].dmg, attName:p.slotW[0].attName, opticName:p.slotW[0].opticName},
      slot1:{w:p.slots[1], atts:p.slotAtts[1], optic:p.slotOptics[1], attName:p.slotW[1].attName, opticName:p.slotW[1].opticName},
      vmOptic:g.viewRoot&&g.viewRoot.userData.optic, vmAtts:(g.viewRoot&&g.viewRoot.userData.gun&&g.viewRoot.userData.gun.userData)?g.viewRoot.userData.gun.userData.mag?true:true:null,
      toastTxt: document.getElementById('toast') ? document.getElementById('toast').textContent : ''
    };})())`));
  chk('开局主武器应用改装：消音/长管/垂直握把/扩容/战术托 + 4倍镜，弹匣 45', bt.slot0.atts.join(',') === 'muzzle_suppressor,barrel_long,grip_vertical,mag_high,stock_tactical' && bt.slot0.optic === 'acog' && bt.slot0.mag === 45 && bt.slot0.attName.indexOf('消音') >= 0 && bt.slot0.opticName === '4倍镜', bt.slot0);
  chk('开局副武器应用独立改装：补偿器/短管/激光/低容量/轻量托 + 红点镜', bt.slot1.atts.join(',') === 'muzzle_compensator,barrel_short,grip_laser,mag_low,stock_light' && bt.slot1.optic === 'reddot', bt.slot1);
  chk('第一人称枪模按改装配镜（viewRoot.optic = acog）', bt.vmOptic === 'acog', bt);
  await p.wait(3200);
  const toastTxt = await p.ev(`(window._toastLog||[]).join(' || ')`);
  chk('开局提示改为「本局改装」并显示配置（不再出现「随机配件」）', toastTxt.indexOf('本局改装') >= 0 && toastTxt.indexOf('随机配件') < 0 && toastTxt.indexOf('4倍镜') >= 0, toastTxt);

  // 切换配装组：应用该组枪械的改装配置（组 2 默认 m4a1? 先设为 p90 等非 m4a1）
  const grp = J(await p.ev(`JSON.stringify((()=>{const g=G.Game,p=g.player; const S=G.S;
    S.loadouts[1].primary='m4a1'; S.loadouts[1].secondary='glock'; S.gunsmith.m4a1.optic='holo'; S.gunsmith.m4a1.mag='mag_low'; G.persist();
    g.pendingGroup=1; const ok=g.applyPendingGroup();
    return {ok, atts:p.slotAtts[0], optic:p.slotOptics[0], mag:p.slotW[0].mag, active:g.activeGroup};})())`));
  chk('阵亡换配装组后按新组读取枪械改装（holo + 低容量弹匣）', grp.ok && grp.optic === 'holo' && grp.atts.indexOf('mag_low') >= 0 && grp.atts.indexOf('mag_high') < 0 && grp.mag < 30, grp);
  // 恢复改装供后续截图/测试
  await p.ev(`(()=>{G.S.gunsmith.m4a1={optic:'acog',muzzle:'muzzle_suppressor',barrel:'barrel_long',grip:'grip_vertical',mag:'mag_high',stock:'stock_tactical'}; G.Game.pendingGroup=1; G.Game.activeGroup=0; G.Game.applyPendingGroup();})()`);

  // 军备竞赛统一规则：忽略改装
  await p.ev(`G.Game.startBattle({mode:'gg',mapId:'desert',diff:1,ranked:false});`);
  for (let i = 0; i < 150; i++) { if (await p.ev("G.Game.subState==='playing'")) break; await p.wait(100); }
  const gg = J(await p.ev(`JSON.stringify((()=>{const p=G.Game.player; return {fair:G.Game.ggFair, atts0:p.slotAtts[0], atts1:p.slotAtts[1], o0:p.slotOptics[0], name0:p.slotW[0].attName};})())`));
  chk('军备竞赛统一规则下不应用枪械改装（无配件）', gg.fair && gg.atts0.length === 0 && gg.atts1.length === 0 && gg.name0 === '', gg);

  // ---------- 4. 高倍镜模型 ----------
  const scopes = J(await p.ev(`JSON.stringify((()=>{
    const out={};
    for(const id of ['sniper','acog','3x','5x','6x','2x','thermal']){
      const g=G.buildGun('awm', null, id);
      out[id]={scope:g.userData.scope||null, sight:g.userData.sight?[+g.userData.sight.x.toFixed(3),+g.userData.sight.y.toFixed(3),+g.userData.sight.z.toFixed(3)]:null, optic:g.userData.optic, children:g.children.length};
    }
    // 所有 16 种瞄具在各枪系上均可构建
    let errs=[]; let cnt=0;
    for(const w of G.WEAPONS.filter(x=>!x.melee)){
      for(const id of G.OPTIC_IDS){ try{ const g=G.buildGun(w.id, null, id, ['muzzle_suppressor','barrel_long','mag_high','stock_tactical']); if(!g.userData.sight) errs.push(w.id+':'+id); cnt++; }catch(e){ errs.push(w.id+':'+id+':'+e.message); } }
    }
    out.cnt=cnt; out.errs=errs.slice(0,5);
    return out;
  })())`));
  for (const id of ['sniper', 'acog', '3x', '5x', '6x']) {
    const s = scopes[id];
    chk(`高倍镜 ${id} 使用合理镜筒模型（主筒+物镜+目镜+双镜环+三调节塔）`, s && s.scope && s.scope.kind === 'tube' && s.scope.objective && s.scope.ocular && s.scope.rings === 2 && s.scope.turrets === 3 && s.scope.rO > s.scope.rE && s.sight && s.sight[2] < -0.25, s);
  }
  chk('全部枪械 × 全部 16 种瞄具 × 改装配件模型构建无异常', scopes.errs.length === 0 && scopes.cnt >= 1500, { cnt: scopes.cnt, errs: scopes.errs });

  // 高倍镜第一人称视角截图：AWM + 高倍镜（非开镜能看到完整镜筒）
  await p.ev(`G.S.unlockAll=true; G.S.gunsmith.awm={optic:'sniper',muzzle:'muzzle_suppressor',barrel:'barrel_long',grip:'grip_vertical',mag:'mag_high',stock:'stock_tactical'}; G.S.loadouts[0].primary='awm'; G.S.loadouts[0].secondary='glock'; G.selectLoadout(0); G.persist();`);
  await p.ev(`G.Game.startBattle({mode:'tdm',mapId:'desert',diff:1,ranked:false});`);
  for (let i = 0; i < 150; i++) { if (await p.ev("G.Game.subState==='playing'")) break; await p.wait(100); }
  await p.ev(`(()=>{const g=G.Game,p=g.player; p.stance='stand'; p.switchT=0; p.reloading=false; p.adsK=0; p.sprinting=false; g.keys={}; for(let i=0;i<6;i++){ g.time+=0.05; g.syncViewmodel(0.05,false); } })()`);
  await p.wait(300);
  await p.shot('/tmp/t56_scope_fp.png');
  const scInfo = J(await p.ev(`JSON.stringify((()=>{const g=G.Game,vm=g.viewRoot,gun=vm&&vm.userData.gun; return {optic:vm&&vm.userData.optic, hasGun:!!gun, scope:gun&&gun.userData.scope, vis:vm&&vm.visible, sight:gun&&gun.userData.sight&&gun.userData.sight.toArray().map(x=>+x.toFixed(3))};})())`));
  chk('第一人称 AWM 高倍镜模型加载并显示（scope.kind=tube）', scInfo.optic === 'sniper' && scInfo.hasGun && scInfo.scope && scInfo.scope.kind === 'tube' && scInfo.vis === true, scInfo);

  // ---------- 5. 枪械模型穿墙修复 ----------
  // 5.1 第一人称：在玩家前方 0.55m 放一个测试墙体碰撞盒，验证枪模自动下压收枪；移除后恢复
  await p.ev(`(()=>{const g=G.Game,p=g.player; G.S.settings.thirdPerson=false; p.adsK=0; p.stance='stand'; p.pos.set(0,0,0); p.yaw=0; p.pitch=0; p._wallBlockVis=0; p.switchT=0; p.reloading=false; g.camSnap=true; g.updateCamera(0.016);
    window._testWall={minx:-1.5,maxx:1.5,miny:0,maxy:3,minz:-0.95,maxz:-0.55,shape:'box',top:3,kind:'wall'}; g.map.colliders.push(window._testWall);
    for(let i=0;i<14;i++){ g.time+=0.05; p.yaw=0; p.pitch=0; g.updateCamera(0.05); }
  })()`);
  const wallFp = J(await p.ev(`JSON.stringify((()=>{const g=G.Game,p=g.player,vm=g.viewRoot; return {bk:+(p._wallBlockVis||0).toFixed(2), rotX:+vm.rotation.x.toFixed(3), posZ:+vm.position.z.toFixed(3), posY:+vm.position.y.toFixed(3), baseZ:+vm.userData.basePos.z.toFixed(2)};})())`));
  chk('第一人称贴墙（0.55m）：枪模自动下压并后收，枪管不再穿墙', wallFp.bk >= 0.95 && wallFp.rotX < -1.0 && wallFp.posZ > wallFp.baseZ + 0.25, wallFp);
  await p.ev(`(()=>{const g=G.Game,p=g.player; const i=g.map.colliders.indexOf(window._testWall); if(i>=0) g.map.colliders.splice(i,1); g.map.colliders=g.map.colliders.filter(c=>c!==window._testWall);
    p.pos.set(0,0,10); for(let i=0;i<20;i++){ g.time+=0.05; p.yaw=0; p.pitch=0; g.updateCamera(0.05); } })()`);
  const wallFpClear = J(await p.ev(`JSON.stringify((()=>{const p=G.Game.player,vm=G.Game.viewRoot; return {bk:+(p._wallBlockVis||0).toFixed(2), rotX:+vm.rotation.x.toFixed(3), posZ:+vm.position.z.toFixed(3)};})())`));
  chk('离开墙体后第一人称枪模平滑恢复原姿态', wallFpClear.bk < 0.05 && Math.abs(wallFpClear.rotX) < 0.08 && Math.abs(wallFpClear.posZ - (-0.42)) < 0.04, wallFpClear);

  // 5.2 第三人称：同样贴墙，角色枪模下压收于胸前，枪口不再插墙
  await p.ev(`(()=>{const g=G.Game,p=g.player; G.S.settings.thirdPerson=true; g.toggleView(true); p.pos.set(0,0,0); p.yaw=0; p.pitch=0; p.stance='stand'; p._wallChkT=0; p._wallBlockVis=0; if(!p.mesh) p.ensureMesh();
    g.map.colliders.push(window._testWall);
    for(let i=0;i<12;i++){ p._wallChkT=0; p.animate(0.05); }
  })()`);
  const wallTp = J(await p.ev(`JSON.stringify((()=>{const p=G.Game.player,gm=p.mesh.userData.parts.gun; return {bk:+(p._wallBlockVis||0).toFixed(2), gunPos:gm.position.toArray().map(x=>+x.toFixed(3)), gunRotX:+gm.rotation.x.toFixed(3)};})())`));
  chk('第三人称贴墙：角色枪模下压收枪（枪口朝下贴近身体，Z 收回）', wallTp.bk >= 0.7 && wallTp.gunRotX < -0.8 && wallTp.gunPos[2] > -0.2, wallTp);
  await p.ev(`(()=>{const g=G.Game,p=g.player; g.map.colliders=g.map.colliders.filter(c=>c!==window._testWall); p.pos.set(0,0,10); for(let i=0;i<20;i++){ p._wallChkT=0; p.animate(0.05); } })()`);
  const wallTpClear = J(await p.ev(`JSON.stringify((()=>{const p=G.Game.player,gm=p.mesh.userData.parts.gun; return {bk:+(p._wallBlockVis||0).toFixed(2), gunPos:gm.position.toArray().map(x=>+x.toFixed(3)), gunRotX:+gm.rotation.x.toFixed(3)};})())`));
  chk('离开墙体后第三人称角色枪模恢复持枪姿态', wallTpClear.bk < 0.08 && Math.abs(wallTpClear.gunPos[0] - 0.17) < 0.06 && Math.abs(wallTpClear.gunPos[2] - (-0.24)) < 0.08 && Math.abs(wallTpClear.gunRotX) < 0.25, wallTpClear);
  await p.ev(`G.Game.toggleView(false); G.S.settings.thirdPerson=false;`);

  const errs = p.errors;
  chk('测试全程无脚本错误', errs.length === 0, errs.slice(0, 5));
  await p.shot('/tmp/t56_final_desktop.png');
} catch (e) {
  console.error('TEST EXCEPTION', e && e.stack || e); fail++;
} finally {
  await p.close();
}

// ---------- 6. 手机横屏验收 ----------
const m = await launch({ width: 844, height: 390, mobile: true });
try {
  await m.nav(url);
  for (let i = 0; i < 150; i++) { if (await m.ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await m.wait(100); }
  await m.ev(`(()=>{ G.S.loadout.primary='m4a1'; G.UI.openLoadout(); const b=document.querySelector('#modalBody .wSkinBtn[data-val="m4a1"]'); if(b) b.click(); })()`); await m.wait(420);
  const mu = J(await m.ev(`JSON.stringify((()=>{const mb=document.getElementById('modalBody'), md=document.getElementById('modal'); const r=md.getBoundingClientRect();
    return {on:md.classList.contains('on'), modalW:Math.round(r.width), vw:innerWidth, vh:innerHeight, bodyScrollH:mb.scrollHeight, bodyClientH:mb.clientHeight, sw:mb.scrollWidth, cw:mb.clientWidth,
      tabs:mb.querySelectorAll('[data-act="gsSlot"]').length, noGun:mb.querySelectorAll('[data-act="gsGun"],.gsGunBtn,.gsCat').length, btns:mb.querySelectorAll('[data-act="gsPick"]').length};})())`));
  chk('手机横屏：枪械改装弹窗正常打开，左栏六类配件标签 + 下方列表可滚动（无选择枪械）', mu.on && mu.modalW <= mu.vw && mu.tabs === 11 && mu.noGun === 0 && mu.btns >= 10 && mu.sw <= mu.cw + 4 && mu.bodyScrollH > mu.bodyClientH, mu);
  await m.shot('/tmp/t56_gunsmith_mobile.png');
  // 手机横屏：先点「枪托」标签，再在下方列表点「轻量枪托」
  await m.ev(`(()=>{const el=document.querySelector('#modalBody [data-act="gsSlot"][data-val="stock"]'); if(el) el.click();})()`); await m.wait(160);
  await m.ev(`(()=>{const el=document.querySelector('#modalBody [data-act="gsPick"][data-slot="stock"][data-val="stock_light"]'); if(el) el.click();})()`); await m.wait(160);
  const mu2 = J(await m.ev(`JSON.stringify({stock:G.S.gunsmith.m4a1&&G.S.gunsmith.m4a1.stock, save:JSON.parse(localStorage.getItem('cod_op_save_v1')).gunsmith.m4a1.stock})`));
  chk('手机横屏触屏点「枪托」标签后选择配件可保存（战术枪托→轻量枪托）', mu2.stock === 'stock_light' && mu2.save === 'stock_light', mu2);
  const merr = m.errors;
  chk('手机横屏验收无脚本错误', merr.length === 0, merr.slice(0, 4));
} catch (e) {
  console.error('MOBILE TEST EXCEPTION', e && e.stack || e); fail++;
} finally {
  await m.close();
}
console.log('\nRESULT pass=' + pass + ' fail=' + fail + (fail ? ' :: ' + fails.join(' | ') : ''));
process.exit(fail ? 1 : 0);