// 第 62 批验收：① 机械瞄准（机瞄）开镜不显示任何准星；② 去掉同名武器，同一基础型号最多保留 2 把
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

const baseOfFn = `(w)=>{
  const ALIAS = {'M110 SASS':'M110','VSS VINTOREZ':'VSS','AWM-L':'AWM','PSG1':'PSG-1','SV98':'SV-98','CZ805':'CZ 805','MK153 SMAW':'SMAW','ULTIMAX':'ULTIMAX 100','STRIKER':'STRIKER 12','起源-12':'ORIGIN-12','赛加-12':'SAIGA-12','打击者 12':'STRIKER 12','格洛克':'GLOCK','GLOCK 17':'GLOCK','GLOCK 19X':'GLOCK','沙漠之鹰':'DESERT EAGLE','DESERT EAGLE L5':'DESERT EAGLE','P226 MK25':'P226','M1911A1':'M1911','USP MATCH':'USP','USP-S':'USP'};
  const norm = s => { let k = String(s || '').toUpperCase().replace(/·/g, ' ').replace(/\\s+/g, ' ').trim(); return ALIAS[k] || k; };
  if (w._base) return norm(w._base);
  let n = String(w.name || ''); if (n.indexOf(' / ') >= 0) n = n.split(' / ')[0].trim();
  if (w.id.indexOf('w31_') === 0) { if (!w.melee) { const li = n.lastIndexOf(' '); if (li > 0) n = n.slice(0, li); } return norm(n); }
  const toks = n.split(/\\s+/);
  if (toks.length >= 2 && /^[\\u4e00-\\u9fa5·]+$/.test(toks[toks.length - 1]) && /[A-Za-z0-9]/.test(n)) toks.pop();
  return norm(toks.join(' '));
}`;

async function run(tag, opts) {
  console.log('==== ' + tag + ' ====');
  const p = await launch(opts);
  await p.nav(url);
  for (let i = 0; i < 150; i++) { if (await p.ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await p.wait(100); }
  chk(tag + ' 启动无脚本错误', p.errors.length === 0, p.errors.slice(0, 3));

  // ---------- A. 同名武器去重（同一基础型号最多 2 把） ----------
  const d = J(await p.ev(`JSON.stringify((()=>{
    const baseOf = ${baseOfFn};
    const W = G.WEAPONS, cnt = {}, groups = {}, names = {}, ens = {}, ids = {}, cls = {};
    let dupName = 0, dupEn = 0, noEn = 0, bad = 0, dupId = 0;
    W.forEach(w => {
      const k = baseOf(w); cnt[k] = (cnt[k] || 0) + 1; (groups[k] = groups[k] || []).push(w.id + '|' + w.name);
      if (names[w.name]) dupName++; names[w.name] = 1;
      if (!w.en) noEn++; else { if (ens[w.en]) dupEn++; ens[w.en] = 1; }
      if (ids[w.id]) dupId++; ids[w.id] = 1;
      if (!w.dmg || !w.rpm) bad++;
      cls[w.cls] = (cls[w.cls] || 0) + 1;
    });
    const over = Object.keys(cnt).filter(k => cnt[k] > 2).map(k => k + ':' + cnt[k]);
    const two = Object.values(cnt).filter(n => n === 2).length;
    const mapN = Object.keys(G.WMAP).length;
    const w59N = W.filter(w => w.id.indexOf('w59_') === 0).length;
    const w31N = W.filter(w => w.id.indexOf('w31_') === 0).length;
    const removed = ['w59_ar02','w59_ar50','w59_sg04','w59_smg13','w59_dm04','w59_lmg09','w59_rl09','w59_melee05'];
    const gone = removed.filter(id => !G.WMAP[id]);
    const ex = id => W.filter(w => baseOf(w) === baseOf(G.WMAP[id] || { name: id })).map(w => w.name);
    return { total: W.length, w59N, w31N, dupName, dupEn, noEn, dupId, bad, cls, over, two, mapN, gone,
      hk416: ex('hk416'), mp7: ex('mp7'), spas: ex('w31_sg01'), glock: ex('glock'), m110: ex('w31_dmr02'), awm: ex('awm') };
  })())`));
  chk(tag + ' 同名武器去重后总量 328 把（原 668 把，移除 340 把重复型号）', d.total === 328 && d.w59N === 110 && d.w31N === 100, d);
  chk(tag + ' 所有武器显示名 / 英文名 / ID 唯一且完整', d.dupName === 0 && d.dupEn === 0 && d.noEn === 0 && d.dupId === 0 && d.bad === 0, d);
  chk(tag + ' 同一基础型号最多保留 2 把（无任何型号超过 2 把）', d.over.length === 0 && d.two >= 80, { over: d.over.slice(0, 10), two: d.two });
  chk(tag + ' 9 大枪系均保留充足武器（每类 ≥30 把）', Object.keys(d.cls).length === 9 && Object.values(d.cls).every(n => n >= 30), d.cls);
  chk(tag + ' 已移除重复变体 ID（如 w59_ar02 / w59_ar50 / w59_melee05）不在武器表', d.gone.length === 8, d.gone);
  chk(tag + ' 代表同名枪族最多 2 把（HK416 / MP7 / SPAS-12 / Glock / M110 / AWM）', [d.hk416, d.mp7, d.spas, d.glock, d.m110, d.awm].every(a => a.length <= 2 && a.length >= 1), { hk416: d.hk416, mp7: d.mp7, spas: d.spas, glock: d.glock, m110: d.m110, awm: d.awm });
  chk(tag + ' 武器映射表 WMAP 与武器表一致', d.mapN === d.total, { mapN: d.mapN, total: d.total });

  const b = J(await p.ev(`JSON.stringify((()=>{
    let errs = [], built = 0, pickBad = 0;
    G.WEAPONS.forEach(w => { try { const m = G.buildGun(w.id, null, w.melee ? 'iron' : G.rollOptic(w.id), []); if (!m) errs.push(w.id); else built++; } catch (e) { errs.push(w.id + ':' + e.message); } });
    const pool = G.WEAPONS.filter(w => !w.melee);
    for (let i = 0; i < 200; i++) { const pre = G.BOT_FEEL_PREFS[i % G.BOT_FEEL_PREFS.length]; const w = G.pickBotWeapon(pool, pre); if (!w || !G.WMAP[w.id]) pickBad++; }
    // 旧存档引用已删除的枪：规范化回退
    const tmp = G.defaultSave(); tmp.loadout = Object.assign({}, tmp.loadout, { primary: 'w59_ar02', secondary: 'glock' });
    tmp.loadouts = [tmp.loadout, Object.assign({}, tmp.loadout, { name: '组二', primary: 'w59_ar50' }), Object.assign({}, tmp.loadout, { name: '组三' })];
    G.normalizeLoadouts(tmp);
    const fbOk = tmp.loadouts.every(lo => !!G.WMAP[lo.primary] && !G.WMAP[lo.primary].melee && !!G.WMAP[lo.secondary]);
    // 武器解锁 / 皮肤槽不会因去重失效
    const lockedOk = G.WEAPONS.every(w => typeof G.weaponUnlocked(w) === 'boolean');
    const skinOk = G.WEAPONS.filter(w => !w.melee).every(w => { const sk = G.rollGunSkin ? G.rollGunSkin(w) : null; return sk === null || !!G.GUN_SKIN_MAP[sk]; });
    return { errs: errs.slice(0, 5), built, pickBad, fbOk, fbP: tmp.loadouts.map(lo => lo.primary), lockedOk, skinOk };
  })())`));
  chk(tag + ' 去重后全部 328 把武器均可构建模型（无报错）', b.errs.length === 0 && b.built === 328, b);
  chk(tag + ' 人机随机选枪 200 次全部命中有效武器', b.pickBad === 0, b);
  chk(tag + ' 旧存档配装引用已删除武器时自动回退到有效主武器', b.fbOk, b);
  chk(tag + ' 去重后武器解锁判定与随机皮肤仍正常', b.lockedOk && b.skinOk, b);

  // 枪械改装（第 91 批改版）：选择枪械板块已删除，左栏改为「配件类型标签 → 下方配件列表」
  const gs = J(await p.ev(`JSON.stringify((()=>{ G.S.loadout.primary='m4a1'; G.UI.gsSlot='optic'; G.UI.openGunsmith(); const mb=document.getElementById('modalBody'); const slotTabs=[...mb.querySelectorAll('.catTab[data-act="gsSlot"]')].map(x=>({id:x.dataset.val,name:x.innerText.replace(/\\s+/g,' ').trim()})); const pickN=mb.querySelectorAll('[data-act="gsPick"]').length; const gunN=mb.querySelectorAll('[data-act="gsGun"],.gsGunBtn,.gsCat').length; const noSelect=mb.innerText.indexOf('选择枪械')<0; let counts={}; for(const sl of G.GS_SLOTS){ G.UI.gsSlot=sl.id; G.UI.openGunsmith(); const b=document.getElementById('modalBody'); const ids=[...b.querySelectorAll('[data-act="gsPick"]')].map(x=>x.dataset.val); counts[sl.id]={n:ids.length,uniq:new Set(ids).size}; } G.UI.gsSlot='optic'; G.UI.openGunsmith(); return {tabs:slotTabs.length, ids:slotTabs.map(x=>x.id), pickN, gunN, noSelect, counts, total:Object.values(counts).reduce((s,x)=>s+x.n,0), allUniq:Object.values(counts).every(x=>x.n>0&&x.n===x.uniq)}; })())`));
  await p.wait(200);
  await p.shot(DIR + 't112_' + tag + '_gunsmith.png');
  chk(tag + ' 枪械改装已移除选择枪械板块：左栏六类配件标签 + 枪械皮肤分类，点开后在下方列表选配件（无枪械分类/枪械按钮）', gs.tabs===11 && gs.ids.join(',')==='optic,muzzle,barrel,grip,mag,stock,skillB,skillG,skillR,skins,streaks' && gs.pickN>=5 && gs.gunN===0 && gs.noSelect, gs);
  chk(tag + ' 六大配件类型均有独立、不重复的选项列表（去重后 ≥60 个配件/瞄具可选）', gs.total>=60 && gs.allUniq, gs);
  await p.ev(`G.UI.closeModal(); G.UI.showScreen('menu');`);

  // ---------- B. 机械瞄准无准星 / 光学瞄具正常 ----------
  await p.ev(`(()=>{ G.Game.startBattle({mode:'tdm',mapId:'desert',diff:1,ranked:false}); })()`);
  for (let i = 0; i < 120; i++) { if (await p.ev('!!(G.Game.player && G.Game.subState===\'playing\')')) break; await p.wait(100); }
  await p.wait(350);
  const adsCase = async (wid, optic, third) => J(await p.ev(`(()=>{const g=G.Game,p=g.player; g.paused=true; g.frozenAI=true; g.subState='playing'; g.playerLocked=false; p.alive=true; p.hp=p.maxHp=100; p.vehicle=null; p.pos.set(0,0,-16.42); p.yaw=Math.PI; p.pitch=0; p.adsHeld=true; p.adsK=1; p.fireHeld=false; G.S.settings.thirdPerson=${third ? 'true' : 'false'};
    p.equipSlot(0,'${wid}',[], '${optic}'); p.applySlot(0); g.buildViewmodel(); p.mag=p.wdef.mag;
    g.updateCamera(0.016); G.UI.frameHud(0.016); g.renderer.render(g.scene,g.camera);
    const cs=getComputedStyle(document.getElementById('crosshair')); const sr=document.getElementById('sightRet'); const sv=getComputedStyle(document.getElementById('scopeVig')); const rd=document.querySelector('#scopeVig .rd');
    const r={wid:p.weapon,opt:p.wdef.optic,zoom:+p.wdef.zoom.toFixed(2),ch:document.getElementById('crosshair').style.opacity,chDisp:cs.opacity,scopeDisp:sv.display,scopeVis:sv.display!=='none',vmVis:g.viewRoot&&g.viewRoot.visible,fov:+g.camera.fov.toFixed(1),srOn:sr.classList.contains('on'),srDisp:getComputedStyle(sr).display,srKind:sr.getAttribute('data-kind'),rdDisp:rd?getComputedStyle(rd).display:''}; return JSON.stringify(r);})()`));
  const hipCase = async (wid, optic) => J(await p.ev(`(()=>{const g=G.Game,p=g.player; g.paused=true; g.frozenAI=true; g.subState='playing'; p.alive=true; p.hp=p.maxHp=100; p.vehicle=null; p.pos.set(0,0,-16.42); p.yaw=Math.PI; p.pitch=0; p.adsHeld=false; p.adsK=0; G.S.settings.thirdPerson=false;
    p.equipSlot(0,'${wid}',[], '${optic}'); p.applySlot(0); g.buildViewmodel(); p.mag=p.wdef.mag;
    g.updateCamera(0.016); G.UI.frameHud(0.016); g.renderer.render(g.scene,g.camera);
    const cs=getComputedStyle(document.getElementById('crosshair')); const sr=document.getElementById('sightRet'); const sv=getComputedStyle(document.getElementById('scopeVig'));
    return JSON.stringify({ch:document.getElementById('crosshair').style.opacity,chDisp:cs.opacity,scopeDisp:sv.display,srOn:sr.classList.contains('on'),srDisp:getComputedStyle(sr).display});})()`));
  const midCase = async (wid, optic, k) => J(await p.ev(`(()=>{const g=G.Game,p=g.player; g.paused=true; g.frozenAI=true; g.subState='playing'; p.alive=true; p.hp=p.maxHp=100; p.vehicle=null; p.pos.set(0,0,-16.42); p.yaw=Math.PI; p.pitch=0; p.adsHeld=true; p.adsK=${k}; G.S.settings.thirdPerson=false;
    p.equipSlot(0,'${wid}',[], '${optic}'); p.applySlot(0); g.buildViewmodel(); p.mag=p.wdef.mag;
    g.updateCamera(0.016); G.UI.frameHud(0.016); g.renderer.render(g.scene,g.camera);
    const cs=getComputedStyle(document.getElementById('crosshair')); const sr=document.getElementById('sightRet');
    return JSON.stringify({k:p.adsK,ch:document.getElementById('crosshair').style.opacity,chDisp:cs.opacity,srOn:sr.classList.contains('on'),scopeDisp:getComputedStyle(document.getElementById('scopeVig')).display});})()`));

  // 机瞄：腰射有准星；ADS 全程无准星（HUD、镜上准点、镜内黑圈全部不显示）
  const hipIron = await hipCase('m4a1', 'iron');
  chk(tag + ' 机瞄腰射：正常显示 HUD 十字准心，无镜上准星', hipIron.ch === '1' && parseFloat(hipIron.chDisp) > 0.9 && !hipIron.srOn && hipIron.scopeDisp === 'none', hipIron);
  const midIron = await midCase('m4a1', 'iron', 0.4);
  chk(tag + ' 机瞄举镜过渡（adsK=0.4）：HUD 准心已隐藏、无镜上准星', midIron.ch === '0' && parseFloat(midIron.chDisp) < 0.03 && !midIron.srOn && midIron.scopeDisp === 'none', midIron);
  const adIron = await adsCase('m4a1', 'iron', false);
  await p.shot(DIR + 't112_' + tag + '_iron_ads.png');
  chk(tag + ' 第一人称机瞄 ADS（M4A1）：不显示任何准星（HUD 准心隐藏 + #sightRet 关闭 + 无镜内分划），枪模可见', adIron.opt === 'iron' && adIron.ch === '0' && adIron.chDisp === '0' && !adIron.srOn && adIron.srDisp === 'none' && adIron.scopeDisp === 'none' && adIron.vmVis === true, adIron);
  const adIron2 = await adsCase('ak47', 'iron', false);
  chk(tag + ' 第一人称机瞄 ADS（AK-47 / 未装瞄具）：同样不显示任何准星', adIron2.opt === 'iron' && adIron2.ch === '0' && !adIron2.srOn && adIron2.scopeDisp === 'none', adIron2);
  // 高倍狙击枪装回机瞄：仍然不显示镜内准星与黑圈，只靠机瞄瞄准
  const adSniperIron = await adsCase('awm', 'iron', false);
  await p.shot(DIR + 't112_' + tag + '_sniper_iron_ads.png');
  chk(tag + ' 高倍狙击枪装回机瞄 ADS：不显示镜内准星/黑圈，仅机瞄（无任何准星）', adSniperIron.opt === 'iron' && adSniperIron.ch === '0' && !adSniperIron.srOn && adSniperIron.scopeDisp === 'none' && adSniperIron.vmVis === true, adSniperIron);

  // 光学瞄具不受影响：红点仍显示红点准星；高倍镜仍显示镜内分划
  const adRed = await adsCase('m4a1', 'reddot', false);
  await p.shot(DIR + 't112_' + tag + '_reddot_ads.png');
  chk(tag + ' 第一人称红点镜 ADS：仍显示镜上红点准星、HUD 十字准心隐藏、无黑圈', adRed.opt === 'reddot' && adRed.ch === '0' && adRed.scopeDisp === 'none' && adRed.srOn && adRed.srDisp === 'block' && adRed.srKind === 'dot' && adRed.vmVis === true, adRed);
  const adHolo = await adsCase('m4a1', 'holo', false);
  chk(tag + ' 第一人称全息镜 ADS：仍显示镜上准星', adHolo.opt === 'holo' && adHolo.ch === '0' && adHolo.srOn && adHolo.srKind === 'dot' && adHolo.scopeDisp === 'none', adHolo);
  const adScope = await adsCase('awm', 'sniper', false);
  await p.shot(DIR + 't112_' + tag + '_sniper_scope_ads.png');
  chk(tag + ' 第一人称狙击镜 ADS：仍显示镜内黑圈 + 分划 + 中心点，HUD 与镜外准星隐藏', adScope.opt === 'sniper' && adScope.ch === '0' && adScope.scopeDisp === 'block' && adScope.rdDisp === 'block' && !adScope.srOn && adScope.vmVis === false, adScope);
  const adAcog = await adsCase('m4a1', 'acog', false);
  chk(tag + ' 第一人称 ACOG 倍镜 ADS：仍显示镜内分划', adAcog.opt === 'acog' && adAcog.ch === '0' && adAcog.scopeDisp === 'block' && adAcog.rdDisp === 'block' && !adAcog.srOn, adAcog);
  // 第三人称保持 HUD 十字准心（无镜内视野）
  const adThird = await adsCase('m4a1', 'iron', true);
  chk(tag + ' 第三人称机瞄 ADS：保持 HUD 十字准心、不显示镜上准星', adThird.opt === 'iron' && parseFloat(adThird.chDisp) > 0.9 && !adThird.srOn, adThird);
  await p.ev(`G.S.settings.thirdPerson=false;`);
  // 命中标记不受影响
  const hm = J(await p.ev(`JSON.stringify((()=>{ G.UI.hitmarker(false,false); const el=document.getElementById('hitmarker'); return {op:el.style.opacity, cls:el.className}; })())`));
  chk(tag + ' 命中标记不受机瞄准星调整影响', parseFloat(hm.op) > 0.9, hm);
  const errs = p.errors || [];
  chk(tag + ' 全程无 JS 报错', errs.length === 0, errs.slice(0, 3));
  await p.close();
}

await run('pc', { width: 1280, height: 680, mobile: false });
await run('mobile', { width: 844, height: 390, mobile: true });
console.log('\n== 第 62 批验收：PASS ' + pass + ' / FAIL ' + fail + (fail ? ' :: ' + fails.join(' | ') : '') + ' ==');
process.exit(fail ? 1 : 0);
