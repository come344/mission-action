// v96 M2 验收：旧程序化枪械表现彻底剪枝 + 近战独立模型 + 官方精选正式白名单（M6 起 31 把，本地 bundle 全枪验证）
// ① 静态：无 buildGun/buildViewmodel/旧配件变体/旧枪声合成分支/旧别名猜测表；近战独立构造器保留
// ② 公开构建：31 枪白名单与精确映射、旧表剔除、旧 ID 迁移与历史战绩保留、模式池、无资源拦截且不回退旧枪模
// ③ 本地 31 枪完整版（桌面+手机）：全资源就绪、31 枪数据/预览/角色挂枪、全枪第一人称切换、分枪系开火原始 OGG/火光、换弹动画、近战第一/第三人称模型与挥砍
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
const __HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__HERE, '../..');
const FILE = path.join(ROOT, '使命行动.html');
const LOCAL = process.env.COD_TACZ_TEST_HTML || path.join(ROOT, 'dist-local', 'mission-action-v96-m2.html');
const DIR = path.join(ROOT, 'tests', 'screenshots') + path.sep;
const HTML = fs.readFileSync(FILE, 'utf8');
let pass = 0, fail = 0, skip = 0; const fails = [];
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info))); if (ok) pass++; else { fail++; fails.push(n); } };
const skp = (n, why) => { console.log('  SKIP ' + n + ' :: ' + why); skip++; };
const J = s => JSON.parse(s);
const MAP = {
  m4a1: 'm4a1', ak47: 'ak47', scarl: 'scar_h', hk416: 'hk416d', aug: 'aug', ak12: 'ak12', qbz95: 'qbz_95', w59_ar46: 'mcx_spear_lt',
  mp5: 'hk_mp5a5', uzi: 'uzi', p90: 'p90', vector: 'vector45', mp7: 'hk_mp7a1', ump45: 'ump45', w31_smg08: 'tec_9',
  m249: 'm249', pkm: 'pkm', w59_lmg06: 'rpk',
  awm: 'ai_awp', m24: 'm700', barrett: 'm107', svd: 'svd', sks: 'sks_tactical', scarssr: 'scar_mk20', mk14: 'mk14',
  aa12: 'aa12',
  glock: 'glock_17', deagle: 'deagle', m1911: 'm1911', p320: 'p320', beretta: 'm9a4'
};
const ROSTER = Object.keys(MAP);
const TACZ_IDS = Object.values(MAP);
const CLASS_REPS = [['m4a1', 'm4a1'], ['mp5', 'hk_mp5a5'], ['m249', 'm249'], ['awm', 'ai_awp'], ['sks', 'sks_tactical'], ['aa12', 'aa12'], ['glock', 'glock_17'], ['deagle', 'deagle']];
const PISTOLS = new Set(['glock', 'deagle', 'm1911', 'p320', 'beretta']);

// ---------- ① 静态源码剪枝检查 ----------
{
  const g1 = fs.readFileSync(path.join(ROOT, 'src/g1_data.js'), 'utf8');
  const g2 = fs.readFileSync(path.join(ROOT, 'src/g2_world.js'), 'utf8');
  const g3 = fs.readFileSync(path.join(ROOT, 'src/g3_actors.js'), 'utf8');
  const g4 = fs.readFileSync(path.join(ROOT, 'src/g4_game.js'), 'utf8');
  const g5 = fs.readFileSync(path.join(ROOT, 'src/g5_ui.js'), 'utf8');
  const g8 = fs.readFileSync(path.join(ROOT, 'src/g8_tacz.js'), 'utf8');
  chk('静态：g2 已删除旧 buildGun / applyWeaponVariant / 旧第一人称 buildViewmodel；仅保留非枪械 buildMeleeMesh', !/function\s+buildGun\s*\(/.test(g2) && !/G\.buildGun\s*=/.test(g2) && !/function\s+buildViewmodel\s*\(/.test(g2) && !/G\.buildViewmodel\s*=/.test(g2) && !/function\s+applyWeaponVariant\s*\(/.test(g2) && /function\s+buildMeleeMesh\s*\(/.test(g2) && /G\.buildMeleeMesh\s*=/.test(g2) && /function\s+buildDogTagMesh\s*\(/.test(g2));
  chk('静态：g1 已删除合成 gunshot / sniper / shotgun / magOut / magIn / bolt 旧枪声分支，gunshot 仅转发 TaczAudio 后直接返回', !/case\s+'gunshot'\s*:/.test(g1) && !/case\s+'sniper'\s*:/.test(g1) && !/case\s+'shotgun'\s*:/.test(g1) && !/case\s+'magOut'\s*:/.test(g1) && !/case\s+'magIn'\s*:/.test(g1) && !/case\s+'bolt'\s*:/.test(g1) && /if\s*\(name === 'gunshot'\)\s*\{[^\n]*tryPlay[^\n]*return;\s*\}/.test(g1) && /case\s+'melee'\s*:/.test(g1) && /case\s+'shot'\s*:/.test(g1) && /case\s+'reload'\s*:/.test(g1));
  chk('静态：g8 已删除 200+ 旧别名/名称猜测表，仅按 TACZ_WEAPON_MAP 显式解析', !/const ALIAS\s*=/.test(g8) && !/NAME_ALIAS/.test(g8) && /rosterMap\(\)/.test(g8) && /map\[wid\]/.test(g8));
  chk('静态：g5 改装预览守卫改用 G.TaczRuntime；g3/g4 无旧 buildGun 调用且近战模型接入第一/第三人称', !/G\.buildGun/.test(g5) && /!G\.TaczRuntime/.test(g5) && !/buildGun\s*\(/.test(g3) && !/buildGun\s*\(/.test(g4) && /G\.buildMeleeMesh/.test(g3) && /_fpMelee/.test(g4));
  chk('静态：TACZ_WEAPON_MAP 精确为 31 把白名单（24–36 区间）', new RegExp('const TACZ_WEAPON_MAP = Object\\.freeze\\(\\{').test(g1) && ROSTER.length === 31 && ROSTER.every(id => new RegExp("(^|[,\\s{])" + id + ":\\s*'").test(g1.slice(g1.indexOf('const TACZ_WEAPON_MAP')))));
}
chk('合规：公开 使命行动.html 不含 TaCZ 内联 bundle / OGG 资源', !/id="tacz-bundle"/.test(HTML) && !HTML.includes('data:audio/ogg;base64,'));

// ---------- ② 公开构建（无资源） ----------
{
  const b = await launch({ width: 1280, height: 680, mobile: false });
  const ev = b.ev, wait = b.wait;
  try {
    await b.nav(pathToFileURL(FILE).href + '?m2pub=' + Date.now());
    for (let i = 0; i < 300; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    chk('公开：启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
    const pub = J(await ev(`JSON.stringify((()=>{ const s=G.TaczRuntime.stats(); return {active:s.active,guns:s.guns,miss:s.missingActive.length,roster:G.ACTIVE_WEAPON_ROSTER,map:G.TACZ_WEAPON_MAP,nonMelee:G.WEAPONS.filter(w=>!w.melee).map(w=>w.id),melee:G.WEAPONS.filter(w=>w.melee).length,excluded:['m870','ksg','m60','sr25','p226','rpg7','minigun','groza','tec9'].filter(id=>G.WEAPONS.some(w=>w.id===id)||G.WMAP[id]&&!G.LEGACY_WEAPON_MIGRATION[id]&&false),gg:G.MODE_WEAPON.gg,fallback:Object.keys(G.MODE_POOL_FALLBACK),buildGun:typeof G.buildGun,buildVm:typeof G.buildViewmodel,meleeFn:typeof G.buildMeleeMesh}; })())`));
    chk('公开：白名单 31 枪 + 39 近战进入正式 WEAPONS，旧枪（m870/ksg/m60/sr25/p226/rpg7/minigun/groza）全部退出正式列表', pub.roster.length === 31 && JSON.stringify(pub.roster) === JSON.stringify(ROSTER) && JSON.stringify(pub.nonMelee.slice().sort()) === JSON.stringify(ROSTER.slice().sort()) && pub.melee === 39 && pub.excluded.length === 0, pub);
    chk('公开：31 个游戏 ID → 官方枪 id 映射逐项精确；g8 旧 buildGun/buildViewmodel 不存在，近战构造器存在', ROSTER.every(id => pub.map[id] === MAP[id]) && pub.buildGun === 'undefined' && pub.buildVm === 'undefined' && pub.meleeFn === 'function', pub.map);
    chk('公开：军备竞赛 20 级阶梯全部落在新白名单（含 knife），所有模式武器池非空且无回退', pub.gg.length === 20 && pub.gg.every(id => id === 'knife' || ROSTER.includes(id)) && pub.gg.includes('knife') && pub.fallback.length === 0, { gg: pub.gg, fb: pub.fallback });
    const mig = J(await ev(`JSON.stringify((()=>{ const old={v:3, loadout:{primary:'groza',secondary:'m870',melee:'katana'}, loadouts:[{primary:'groza',secondary:'m870',melee:'katana'},{primary:'ksg',secondary:'p226',melee:'knife'},{primary:'m4a1',secondary:'deagle',melee:'knife'},{primary:'ak47',secondary:'m1911',melee:'knife'}], gunsmith:{groza:{optic:'reddot'},ksg:{optic:'acog'},ak47:{optic:'holo'},m4a1:{optic:'iron'}}, skins:{groza:'x',ksg:'y',ak47:'z'}, bpWeapons:{groza:true,ksg:true}, stats:{weaponKills:{groza:11,ak47:12,ksg:4,oldgun:7},history:[{weapon:'groza',kills:5}]}}; const s=G.migrateSave(old); const ids=['groza','m870','ksg','m60','sr25','p226','rpg7','doublebarrel','ak47','deagle','m4a1','katana','oldgun']; return {ver:s.v, lo:{p:s.loadout.primary,sec:s.loadout.secondary,m:s.loadout.melee}, los:s.loadouts.map(l=>[l.primary,l.secondary,l.melee]), gs:s.gunsmith, skins:Object.keys(s.skins||{}), bp:Object.keys(s.bpWeapons||{}), wk:s.stats.weaponKills, hist:s.stats.history, map:ids.map(id=>[id,G.migrateWeaponId(id)])}; })())`));
    const act = v => ROSTER.includes(v) || v === 'katana' || v === 'knife';
    const mapObj = Object.fromEntries(mig.map);
    chk('迁移：v3 旧配装/改装/皮肤/通行证枪引用 → 新 31 枪白名单；按类别最接近迁移（groza→m4a1、m870/ksg→aa12、p226→glock、m60→m249、sr25→svd、rpg7→m4a1）', mig.ver === 5 && mig.lo.p === 'm4a1' && mig.lo.sec === 'glock' && mig.lo.m === 'katana' && mig.los.every(l => l.every(act)) && mig.los[2][0] === 'm4a1' && mig.los[2][1] === 'deagle' && mig.los[1][1] === 'glock' && mig.los[3][0] === 'ak47' && mig.los[3][1] === 'm1911' && mig.los[3][2] === 'knife' && Object.keys(mig.gs).every(x => ROSTER.includes(x)) && mig.gs.ak47 && mig.gs.ak47.optic === 'holo' && mig.gs.m4a1 && mig.gs.m4a1.optic === 'iron' && mig.gs.aa12 && mig.gs.aa12.optic === 'acog' && Object.keys(mig.gs).length === 3 && mig.skins.every(x => ROSTER.includes(x)) && mig.bp.length === 2 && mig.bp.includes('m4a1') && mig.bp.includes('aa12') && mapObj.groza === 'm4a1' && mapObj.m870 === 'aa12' && mapObj.ksg === 'aa12' && mapObj.p226 === 'glock' && mapObj.m60 === 'm249' && mapObj.sr25 === 'svd' && mapObj.rpg7 === 'm4a1' && mapObj.doublebarrel === 'aa12' && mapObj.ak47 === 'ak47' && mapObj.deagle === 'deagle' && mapObj.oldgun === 'm4a1' && mapObj.katana === 'katana', mig);
    chk('迁移：历史战绩 weaponKills/history 原样保留不改写（含旧枪 groza/ksg/oldgun）', mig.wk.groza === 11 && mig.wk.ak47 === 12 && mig.wk.ksg === 4 && mig.wk.oldgun === 7 && mig.hist.length === 1 && mig.hist[0].weapon === 'groza' && mig.hist[0].kills === 5, { wk: mig.wk, hist: mig.hist });
    const block = J(await ev(`JSON.stringify((()=>{ const g=G.Game; const r=g.startBattle({mode:'tdm',mapId:'desert',diff:1,ranked:false,training:true}); const mb=document.getElementById('modalBody'); const body=mb?mb.innerText:''; const m=G.buildOperator({weapon:'m4a1'}); const pg=m.userData.parts.gun; let sfxOk=true; try{ audioInit(); G.TaczAudio.tryPlay=()=>false; G.sfx('gunshot',{wid:'m4a1'}); G.sfx('melee',{wid:'knife'}); }catch(e){sfxOk=false;} return {r, bodyHit:/缺少/.test(body) && /TaCZ/.test(body) && /31 把/.test(body), has31:/31/.test(body), hasAa12:body.includes('aa12'), hasM4:body.includes('m4a1'), marker:!!(pg&&pg.userData&&pg.userData.missingTacz), tacz:!!(pg&&pg.userData&&pg.userData.tacz), sfxOk}; })())`));
    chk('公开：startBattle 严格拦截（列明 31 把缺失枪/导入指引），不进入战斗；公开角色为显式缺失占位（无旧程序化枪模回退）；gunshot 转发失败后不抛错不回退合成', block.r === false && block.bodyHit && block.has31 && block.hasAa12 && block.hasM4 && block.marker && !block.tacz && block.sfxOk, block);
    chk('公开：全流程无脚本/运行时错误', b.errors.length === 0 && J(await ev('JSON.stringify(G.TaczRuntime.errors)')).length === 0, { e: b.errors.slice(0, 3), rt: await ev('JSON.stringify(G.TaczRuntime.errors)') });
  } catch (e) { chk('公开流程无异常', false, String(e && e.stack || e)); }
  await b.close();
}

// ---------- ③ 本地完整版：桌面 + 手机 ----------
if (!fs.existsSync(LOCAL)) skp('本地完整版（31 枪 bundle）', '未找到 ' + LOCAL);
else for (const cfg of [{ w: 1280, h: 680, m: false, tag: '桌面' }, { w: 844, h: 390, m: true, tag: '手机' }]) {
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait, tag = cfg.tag;
  try {
    await b.nav(pathToFileURL(LOCAL).href + '?m2=' + tag + Date.now());
    for (let i = 0; i < 600; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu"&&G.TaczRuntime)')) break; await wait(100); }
    chk(tag + ' 启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
    const boot = J(await ev(`JSON.stringify((()=>{ const s=G.TaczRuntime.stats(); const T=G.TaczRuntime; const gunsOk=G.ACTIVE_WEAPON_ROSTER.every(id=>{ const g=T.getGun(id); const gun=t=>{ const c=g.anim.clips; const has=x=>Object.prototype.hasOwnProperty.call(c,x); return t==='reload_tactical'||t==='reload_empty' ? has(t+'_xmag')||has(t) : has(t); }; return !!g && gun('idle') && gun('draw') && gun('shoot') && gun('reload_tactical') && gun('reload_empty') && (g.sounds&&g.sounds.shoot&&g.sounds.shoot.length>0) && (T.resolveId(id)===G.TACZ_WEAPON_MAP[id]) && (T.resolveId(G.TACZ_WEAPON_MAP[id])===G.TACZ_WEAPON_MAP[id]); }); const oldResolve=['groza','m870','ksg','m60','p226','rpg7'].map(id=>T.resolveId(id)); return {active:s.active,guns:s.guns,ready:s.readyActive,miss:s.missingActive.length,err:s.errors,warn:s.warnings,roster:G.ACTIVE_WEAPON_ROSTER,ids:s.ids,gunsOk,oldResolve,toast:true}; })())`));
    chk(tag + ' 内联 31 枪 bundle：31 把官方枪全部就绪、0 错误 0 警告；每把枪均具备 idle/draw/shoot/reload_tactical(或_xmag)/reload_empty(或_xmag) 与 shoot 原始音效', boot.active && boot.guns === 31 && boot.ready === true && boot.miss === 0 && boot.err.length === 0 && boot.warn === 0 && boot.gunsOk === true && boot.roster.length === 31 && TACZ_IDS.every(x => boot.ids.includes(x)), boot);
    chk(tag + ' TaczRuntime.resolveId 严格按白名单：旧 ID（groza/m870/ksg/m60/p226/rpg7）全部 null，不误配', boot.oldResolve.every(x => x === null), boot.oldResolve);

    // 31 枪：建模预览 + 第三人称挂枪（纯资源/模型/骨骼加载验证）
    const models = J(await ev(`JSON.stringify((()=>{ const T=G.TaczRuntime; const bad=[]; let okN=0; for(const id of G.ACTIVE_WEAPON_ROSTER){ try{ const g=T.getGun(id); const pv=T.buildPreviewGun(id,{optic:'iron'}); let meshes=0; if(pv) pv.traverse(o=>{ if(o.isMesh||o.isSkinnedMesh) meshes++; }); const ag=T.buildActorGun(id,{optic:'iron',atts:[]}); const ok=!!(g&&pv&&pv.children.length&&meshes>0&&ag&&ag.userData&&ag.userData.tacz&&ag.userData.muzzle); if(ok) okN++; else bad.push({id,hasG:!!g,pv:!!pv,meshes,actor:!!ag,tacz:!!(ag&&ag.userData&&ag.userData.tacz),muzzle:!!(ag&&ag.userData&&ag.userData.muzzle)}); try{ if(pv&&G.disposeMapGroup) G.disposeMapGroup(pv); ag.traverse(o=>{ if(o.geometry) o.geometry.dispose(); }); }catch(e){} }catch(e){ bad.push({id,err:String(e&&e.message||e)}); } } return {okN, bad, errs:T.errors.slice(0,5)}; })())`));
    chk(tag + ' 31 枪逐一真实建模：改装预览模型（含网格）与第三人称挂枪（tacz+muzzle）全部成功，0 异常', models.okN === 31 && models.bad.length === 0 && models.errs.length === 0, models);

    // 开局（训练 TDM，冻结 AI 便于逐帧验收）
    const start = J(await ev(`JSON.stringify((()=>{ audioInit(); G.S.loadouts[0].primary='m4a1'; G.S.loadouts[0].secondary='glock'; G.S.loadouts[0].melee='knife'; G.S.loadoutIdx=0; G.S.loadout=G.S.loadouts[0]; const g=G.Game; const ok=g.startBattle({mode:'tdm',mapId:'desert',diff:1,ranked:false,training:true}); g.frozenAI=true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false; const p=g.player; if(p){ p.alive=true; p.hp=100; p.switchT=0; p.pendingSlot=-1; p.slot=0; p.applySlot(0); p.lastFireT=-99; p.adsK=0; } return {ok, hasP:!!p, slots:p?p.slots:null, actors:g.actors.length, bots:g.actors.filter(a=>a.isBot).length}; })())`));
    chk(tag + ' 本地完整版正式开战放行：训练 TDM 开局成功，玩家/人机初始化', start.ok !== false && start.hasP && Array.isArray(start.slots) && start.slots[0] === 'm4a1' && start.actors >= 6 && start.bots >= 4, start);

    // 31 枪全量第一人称切换：模型/动画/挂在相机上/回到 idle
    const swaps = J(await ev(`JSON.stringify((()=>{ const g=G.Game,p=g.player; const bad=[]; let okN=0; const step=(n,dt)=>{ for(let i=0;i<n;i++){ g.time+=dt; g.syncViewmodel(dt,false); } }; for(const id of G.ACTIVE_WEAPON_ROSTER){ try{ p.weapon=id; p.wdef=G.WMAP[id]; p.optic=G.rollOptic(id); p.atts=[]; p.reloading=false; p.reloadT=0; p.adsK=0; p.adsHeld=false; p.lastFireT=-99; p.switchT=0; p.pendingSlot=-1; p.mag=p.wdef.mag; p.res=p.wdef.res; p.fireCd=0; p.semiLatch=false; g.viewWeaponId=null; g.buildViewmodel(); step(55,0.05); const rec=G.TaczRuntime._vmRec; const ok=!!(rec&&rec.lastWid===G.TACZ_WEAPON_MAP[id]&&rec.state==='idle'&&rec.anchor&&rec.anchor.parent===g.camera&&rec.animator&&rec.animator.currentName==='static_idle'&&!g.viewRoot.visible); if(ok) okN++; else bad.push({id,last:rec&&rec.lastWid,state:rec&&rec.state,cur:rec&&rec.animator&&rec.animator.currentName,par:!!(rec&&rec.anchor&&rec.anchor.parent===g.camera)}); }catch(e){ bad.push({id,err:String(e&&e.stack||e).slice(0,160)}); } } return {okN,bad,errs:G.TaczRuntime.errors.slice(0,5)}; })())`));
    chk(tag + ' 31 枪逐把第一人称切换：真实视模挂在相机、动画回 idle（static_idle）、旧枪盒宿主隐藏，0 异常', swaps.okN === 31 && swaps.bad.length === 0 && swaps.errs.length === 0, swaps);

    // 音效：逐枪按需预解码再开火（手机 96MB 音频缓存会 LRU 淘汰远端枪缓冲，真实玩法同样是当前持枪优先就绪）
    const fires = [];
    for (const [wid, tz] of CLASS_REPS) {
      await ev(`(()=>{ const gun=G.TaczRuntime.getGun('${wid}'); if(gun) G.TaczAudio.preloadGun(gun); })()`);
      const readyOne = async () => await ev(`(()=>{ const T=G.TaczAudio, gun=G.TaczRuntime.getGun('${wid}'); const l=T._list(gun,'shoot'); return !!(l && l.length && l.every(u=>T.buffers.has(u))); })()`);
      let ready = false;
      for (let i = 0; i < 100; i++) { if (await readyOne()) { ready = true; break; } if (i % 6 === 0) await ev(`(()=>{ const gun=G.TaczRuntime.getGun('${wid}'); if(gun) G.TaczAudio.preloadGun(gun); })()`); await wait(120); }
      const r = J(await ev(`JSON.stringify((()=>{ const g=G.Game,p=g.player; p.weapon='${wid}'; p.wdef=G.WMAP['${wid}']; p.optic=G.rollOptic('${wid}'); p.atts=[]; p.reloading=false; p.reloadT=0; p.adsK=0; p.adsHeld=false; p.lastFireT=-99; p.switchT=0; p.pendingSlot=-1; p.mag=p.wdef.mag; p.res=p.wdef.res; p.fireCd=0; g.viewWeaponId=null; g.buildViewmodel(); const step=(n,dt)=>{ for(let i=0;i<n;i++){ g.time+=dt; g.syncViewmodel(dt,false); } }; step(45,0.05); let rec=G.TaczRuntime._vmRec; const out={wid:'${wid}',id:rec&&rec.lastWid,idle:rec&&rec.animator.currentName,state0:rec&&rec.state}; try{G.TaczAudio._voiceRegs.forEach(r=>{r.done=true;try{r.src.stop();}catch(e){}}); G.TaczAudio._voiceRegs.clear(); G.TaczAudio.voices=0;}catch(e){} const a0=G.TaczAudio.played, d0=G.TaczAudio.dropped||0; p.fireCd=0; p.semiLatch=false; const fired=p.tryFire(); if(fired) g.playerShoot(); out.fired=!!fired; step(1,0.02); rec=G.TaczRuntime._vmRec; out.fireState=rec&&rec.state; out.fireClip=rec&&rec.animator&&rec.animator.currentName; out.flash=!!(rec&&rec.flash&&rec.flash.visible); out.audioFire=(G.TaczAudio.played-a0)+((G.TaczAudio.dropped||0)-d0); step(25,0.05); out.afterFire=rec&&(rec.state+':'+rec.animator.currentName); out.flashAfter=!!(rec&&rec.flash&&rec.flash.visible); out.audioReady=${'${ready}'}; return out; })())`.replace('${ready}', String(ready))));
      fires.push(r);
    }
    const au1 = J(await ev('JSON.stringify(G.TaczAudio.stats())'));
    chk(tag + ' 8 个枪系代表原始 shoot OGG 按需解码就绪（手机 96MB 缓存 LRU 下当前持枪仍命中）、0 解码失败', fires.every(r => r.audioReady === true) && au1.failedCount === 0, { au: au1, ready: fires.map(r => [r.wid, r.audioReady]) });
    chk(tag + ' 8 个枪系代表逐把开火：正确 TaCZ 视模、fired=true、state=fire/shoot、枪口火光出现并在 1.2s 后熄灭、播放原始 OGG（played+dropped≥1）', fires.every(r => r.id === MAP[r.wid] && r.idle === 'static_idle' && r.fired && r.fireState === 'fire' && r.fireClip === 'shoot' && r.flash === true && r.audioFire >= 1 && r.flashAfter === false && /^(idle|draw):/.test(r.afterFire)), fires);

    // 换弹动画：步枪/机枪/狙击/霰弹（战术 + 空仓）
    const rels = [];
    for (const wid of ['m4a1', 'm249', 'awm', 'aa12', 'mp5']) {
      const r = J(await ev(`JSON.stringify((()=>{ const g=G.Game,p=g.player; p.weapon='${wid}'; p.wdef=G.WMAP['${wid}']; p.optic='iron'; p.atts=[]; p.reloading=false; p.reloadT=0; p.adsK=0; p.adsHeld=false; p.lastFireT=-99; p.switchT=0; p.pendingSlot=-1; p.mag=p.wdef.mag; p.res=p.wdef.res; p.fireCd=0; p.semiLatch=false; const step=(n,dt)=>{ for(let i=0;i<n;i++){ g.time+=dt; g.syncViewmodel(dt,false); } }; step(40,0.05); const rec=G.TaczRuntime._vmRec; const out={wid:'${wid}'}; p.mag=Math.max(1,Math.floor(p.wdef.mag/2)); p.reloading=true; p.reloadT=1.2; p.reloadT0=1.2; step(2,0.03); out.tac=rec.state+':'+rec.animator.currentName; p.reloading=false; p.reloadT=0; step(20,0.05); p.mag=0; p.reloading=true; p.reloadT=1.2; p.reloadT0=1.2; step(2,0.03); out.empty=rec.state+':'+rec.animator.currentName; p.reloading=false; p.reloadT=0; step(25,0.05); out.after=rec.animator.currentName; return out; })())`));
      rels.push(r);
    }
    chk(tag + ' 换弹动画 5 枪（m4a1/m249/awm/aa12/mp5）：战术换弹与空仓换弹均触发真实 reload clip 并回到 idle', rels.every(r => /^reload:/.test(r.tac) && /reload_tactical/.test(r.tac) && /^reload:/.test(r.empty) && /reload_empty/.test(r.empty) && r.after === 'static_idle'), rels);

    // 近战：第一人称模型 + 挥砍动画 + 第三人称模型（玩家/Bot 均无 missing marker）
    const melee = J(await ev(`JSON.stringify((()=>{ const g=G.Game,p=g.player; p.weapon='knife'; p.wdef=G.WMAP.knife; p.optic='iron'; p.atts=[]; p.reloading=false; p.reloadT=0; p.lastFireT=-99; p.switchT=0; p.pendingSlot=-1; p.fireCd=0; p.semiLatch=false; p.swingT=0; G.S.settings.thirdPerson=false; g.viewWeaponId=null; g.buildViewmodel(); const step=(n,dt)=>{ for(let i=0;i<n;i++){ g.time+=dt; g.syncViewmodel(dt,false); } }; step(8,0.05); const fm=g._fpMelee; const fp1={vis:!!(fm&&fm.visible),kids:fm?fm.children.length:0,par:!!(fm&&fm.parent===g.camera),pos:fm?fm.position.toArray().map(x=>+x.toFixed(3)):null}; p.fireCd=0; p.semiLatch=false; const fired=p.tryFire(); p.swingT=Math.max(0,(p.swingT||0)-0.09); step(1,0.02); const fp2={vis:fm&&fm.visible,pos:fm?fm.position.toArray().map(x=>+x.toFixed(3)):null,swingT0:0.19}; p.swingT=0; p.meleeAnimT=0; step(20,0.05); const fp3={pos:fm?fm.position.toArray().map(x=>+x.toFixed(3)):null}; let tp=[]; for(const id of ['knife','shovel','katana']){ const a=g.actors.find(x=>x.isBot); if(a){ a.setWeapon(id,[],'iron'); tp.push({id,gun:!!a.gun,melee:!!(a.gun&&a.gun.userData&&a.gun.userData.melee),missing:!!(a.gun&&a.gun.userData&&a.gun.userData.missingTacz),muzzle:!!(a.gun&&a.gun.userData&&a.gun.userData.muzzle),flash:!!a.flash}); } } G.S.settings.thirdPerson=true; step(4,0.05); const fmThird=fm&&fm.visible; G.S.settings.thirdPerson=false; step(4,0.05); return {fp1,fp2,fp3,fired,tp,fmThird,fmBack:fm&&fm.visible}; })())`));
    const moved = melee.fp2.pos && melee.fp1.pos && Math.abs(melee.fp2.pos[0] - melee.fp1.pos[0]) > 0.02;
    chk(tag + ' 近战第一人称：knife 模型挂相机可见、挥砍真实改变姿态并回落；第三人称切换隐藏、切回显示', melee.fp1.vis && melee.fp1.kids === 1 && melee.fp1.par && melee.fired === true && moved && melee.fp3.pos && Math.abs(melee.fp3.pos[0] - melee.fp1.pos[0]) < 0.02 && melee.fmThird === false && melee.fmBack === true, melee);
    chk(tag + ' 近战第三人称：knife/shovel/katana 均使用独立近战模型（melee=true、无 missingTacz 占位、带 muzzle 与枪口挂点）', melee.tp.length === 3 && melee.tp.every(x => x.gun && x.melee && !x.missing && x.muzzle && x.flash), melee.tp);

    // 截图记录（桌面/手机各一张战斗内近战/枪械）
    await ev(`(()=>{ const g=G.Game,p=g.player; p.weapon='m4a1'; p.wdef=G.WMAP.m4a1; p.optic='reddot'; p.atts=[]; p.reloading=false; p.switchT=0; g.viewWeaponId=null; g.buildViewmodel(); for(let i=0;i<50;i++){ g.time+=0.05; g.syncViewmodel(0.05,false); } })()`);
    await wait(250);
    await b.shot(DIR + 'v96_m2_' + (cfg.m ? 'mobile' : 'desktop') + '.png');
    chk(tag + ' 全流程无脚本/运行时错误', b.errors.length === 0 && J(await ev('JSON.stringify(G.TaczRuntime.errors)')).length === 0, { e: b.errors.slice(0, 3), rt: await ev('JSON.stringify(G.TaczRuntime.errors)') });
  } catch (e) { chk(tag + ' 流程无异常', false, String(e && e.stack || e)); }
  await b.close();
}
console.log('\n[v96-m2] ' + pass + ' / ' + (pass + fail) + ' PASS' + (skip ? ', ' + skip + ' SKIP' : '') + (fail ? ', ' + fail + ' FAIL' : ''));
process.exit(fail ? 1 : 0);
