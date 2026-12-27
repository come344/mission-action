// v96 M6 验收：31 把官方 TaCZ 精选枪逐枪深验（资源解析 / FP / TP / 基础动画 / 战术+空仓换弹 / ADS / 原始核心声音 / 常用配件 / 玩家与 Bot 实际使用 / 连续切枪进退 / 资源释放 / 双端）
// 白名单变更：doublebarrel→db_long 因官方模型无任何可见/可挂载常用配件，按“数量服从质量”移出正式白名单（31 把，仍在 24–36 区间），迁移映射到 aa12。
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
const __HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__HERE, '../..');
const FILE = path.join(ROOT, '使命行动.html');
const LOCAL = process.env.COD_TACZ_TEST_HTML || path.join(ROOT, 'dist-local', 'mission-action-v96-m6.html');
const DIR = path.join(ROOT, 'tests', 'screenshots') + path.sep;
const LOGDIR = path.join(ROOT, 'tests', 'logs') + path.sep;
const HTML = fs.readFileSync(FILE, 'utf8');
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
const M6_ATTS = ['muzzle_suppressor', 'grip_vertical', 'stock_heavy'];
const PISTOLS = new Set(['glock', 'deagle', 'm1911', 'p320', 'beretta']);
let pass = 0, fail = 0; const fails = [];
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info).slice(0, 1400))); if (ok) pass++; else { fail++; fails.push(n); } };
const J = s => JSON.parse(s);
const short = a => a.slice(0, 8);

// ---------- ① 静态与公开版 ----------
{
  const g1 = fs.readFileSync(path.join(ROOT, 'src/g1_data.js'), 'utf8');
  const g8 = fs.readFileSync(path.join(ROOT, 'src/g8_tacz.js'), 'utf8');
  const mapSrc = g1.slice(g1.indexOf('const TACZ_WEAPON_MAP'), g1.indexOf('});', g1.indexOf('const TACZ_WEAPON_MAP')) + 3);
  chk('静态：TACZ_WEAPON_MAP 为 31 把（24–36 区间），已剔除 doublebarrel→db_long，保留 6 大枪系（8 突击/7 冲锋/3 轻机/3 狙击/4 射手/1 霰弹/5 手枪）',
    ROSTER.length === 31 && !/doublebarrel\s*:/.test(mapSrc) && !/db_long/.test(mapSrc) && ROSTER.every(id => new RegExp('(^|[,\\s{])' + id + ":\\s*'").test(mapSrc)), { n: ROSTER.length });
  chk('静态：g8 第三人称挂枪通用修复（LOD 配件骨骼别名、全模型按需回退、资源释放辅助函数），无单枪硬编码特例',
    /SLOT_BONES/.test(g8) && /muzzle_flash/.test(g8) && /ld_grip/.test(g8) && /_actorFit/.test(g8) && /_disposeGunGeo/.test(g8) && /lodFallback/.test(g8) && !/db_long/.test(g8));
  chk('合规：公开 使命行动.html 不含 TaCZ 内联 bundle / OGG 资源', !/id="tacz-bundle"/.test(HTML) && !HTML.includes('data:audio/ogg;base64,'));
  const b = await launch({ width: 1280, height: 680, mobile: false });
  try {
    await b.nav(pathToFileURL(FILE).href + '?m6pub=' + Date.now());
    for (let i = 0; i < 300; i++) { if (await b.ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await b.wait(100); }
    const pub = J(await b.ev(`JSON.stringify((()=>{ const r=G.ACTIVE_WEAPON_ROSTER; const classes={}; for(const w of G.WEAPONS){ if(w.melee) continue; classes[w.cls]=(classes[w.cls]||0)+1; } return {roster:r,n:r.length,map:G.TACZ_WEAPON_MAP,classes,db:!!r.includes('doublebarrel')&&r.includes('doublebarrel'),mig:G.migrateWeaponId('doublebarrel'),active:G.WEAPONS.some(w=>w.id==='doublebarrel'),missing:G.TaczRuntime.activeMissing().length,aa12:G.migrateWeaponId('doublebarrel')}; })())`));
    chk('公开：31 枪白名单/枪系构成正确，doublebarrel 退出正式 WEAPONS 且迁移为 aa12；无资源拦截缺 31 把',
      pub.n === 31 && JSON.stringify(pub.roster) === JSON.stringify(ROSTER) && !pub.active && !pub.db && pub.mig === 'aa12' && pub.missing === 31 && pub.classes['突击步枪'] === 8 && pub.classes['冲锋枪'] === 7 && pub.classes['轻机枪'] === 3 && pub.classes['狙击枪'] === 3 && pub.classes['射手步枪'] === 4 && pub.classes['霰弹枪'] === 1 && pub.classes['手枪'] === 5, pub);
    chk('公开：启动无脚本错误且白名单逐项精确映射', b.errors.length === 0 && ROSTER.every(id => pub.map[id] === MAP[id]), pub.map);
  } catch (e) { chk('公开流程无异常', false, String(e && e.stack || e)); }
  await b.close();
}

// ---------- ② 本地 31 枪完整版：桌面 + 手机 双端逐枪深验 ----------
if (!fs.existsSync(LOCAL)) console.log('  SKIP 本地 31 枪完整版逐枪深验 :: 未找到 ' + path.relative(ROOT, LOCAL) + '（公开仓库/CI 不携带受限 TaCZ 资源）');
else for (const cfg of [{ w: 1280, h: 680, m: false, tag: '桌面', key: 'desktop' }, { w: 844, h: 390, m: true, tag: '手机', key: 'mobile' }]) {
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait, tag = cfg.tag;
  try {
    await b.nav(pathToFileURL(LOCAL).href + '?m6=' + cfg.key + Date.now());
    for (let i = 0; i < 800; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu"&&G.TaczRuntime)')) break; await wait(100); }
    chk(tag + ' 启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

    const boot = J(await ev(`JSON.stringify((()=>{ const s=G.TaczRuntime.stats(); const T=G.TaczRuntime; const bad=[]; for(const id of G.ACTIVE_WEAPON_ROSTER){ const g=T.getGun(id), t=G.TACZ_WEAPON_MAP[id]; if(!g){bad.push({id,noGun:1});continue;} const c=g.anim.clips||{}, has=k=>!!c[k]; const req=['idle','draw','shoot','put_away']; const okTac=has('reload_tactical')||has('reload_tactical_xmag'), okEmpty=has('reload_empty')||has('reload_empty_xmag'); const snd=g.sounds||{}; const okSnd=['shoot','shoot_3p'].every(k=>Array.isArray(snd[k])&&snd[k].length>0&&snd[k].every(u=>String(u).startsWith('data:audio/ogg'))); const reloadSnd=G.TaczAudio.hasClipAudio(g,'reload_tactical')||G.TaczAudio.hasClipAudio(g,'reload_tactical_xmag')||G.TaczAudio.hasClipAudio(g,'reload_empty')||G.TaczAudio.hasClipAudio(g,'reload_empty_xmag')||!!snd.reload_tactical||!!snd.reload_empty; if(!(req.every(has)&&okTac&&okEmpty&&okSnd&&reloadSnd&&(g.model&&g.model.bones&&g.model.bones.length>0)&&g.texture&&T.resolveId(id)===t&&T.resolveId(t)===t)) bad.push({id,t,clips:Object.keys(c),okTac,okEmpty,okSnd,reloadSnd,bones:g.model&&g.model.bones&&g.model.bones.length,tex:!!g.texture,r1:T.resolveId(id),r2:T.resolveId(t)}); } return {active:s.active,guns:s.guns,ready:s.readyActive,miss:s.missingActive.length,err:s.errors,warn:s.warnings,roster:G.ACTIVE_WEAPON_ROSTER,ids:s.ids,bad,db:T.resolveId('doublebarrel'),dbActive:G.ACTIVE_WEAPON_ROSTER.includes('doublebarrel'),mig:G.migrateWeaponId('doublebarrel'),mapDb:Object.prototype.hasOwnProperty.call(G.TACZ_WEAPON_MAP,'doublebarrel'),bundles:s.bundles}; })())`));
    chk(tag + ' 本地 bundle：31 枪全部资源就绪（0 错误/0 警告），doublebarrel 不可解析且迁移 aa12；每枪具备模型/贴图/idle/draw/shoot/put_away/战术换弹/空仓换弹/原始 shoot OGG/换弹音效',
      boot.active && boot.guns === 31 && boot.ready === true && boot.miss === 0 && boot.err.length === 0 && boot.warn === 0 && boot.roster.length === 31 && TACZ_IDS.every(x => boot.ids.includes(x)) && boot.bad.length === 0 && boot.db === null && !boot.dbActive && !boot.mapDb && boot.mig === 'aa12', boot);

    // 全部枪的动作清单（ADS 独立 clip 统计；5 把手枪官方无 ADS_up/down，如实记录为 idle 兜底）
    const clips = J(await ev(`JSON.stringify((()=>{ const T=G.TaczRuntime; const out=[]; for(const id of G.ACTIVE_WEAPON_ROSTER){ const g=T.getGun(id), c=g.anim.clips||{}; const has=k=>!!c[k]; out.push({id, tacz:g.id, clips:Object.keys(c).length, bones:(g.model.bones||[]).length, hasIdle:has('idle'), hasStaticIdle:has('static_idle'), hasDraw:has('draw'), hasPut:has('put_away'), hasShoot:has('shoot'), hasTac:has('reload_tactical')||has('reload_tactical_xmag'), hasEmpty:has('reload_empty')||has('reload_empty_xmag'), hasXmag:has('reload_tactical_xmag')||has('reload_empty_xmag'), adsClip:has('ADS_up')&&has('ADS_down'), hasRun:has('run'), hasWalk:has('walk_forward'), warn:(g.warnings||[]).length}); } return out; })())`));
    const noAds = clips.filter(x => !x.adsClip).map(x => x.id);
    const expectedNoAds = ['glock', 'deagle', 'm1911', 'p320', 'beretta'];
    chk(tag + ' 逐枪基础动作清单：31/31 有 idle/draw/put_away/shoot/战术+空仓换弹（xmag 可选）；26/31 有独立 ADS_up+ADS_down，5 把手枪按官方资源 idle 兜底（已如实记录）',
      clips.length === 31 && clips.every(x => x.hasIdle && x.hasDraw && x.hasPut && x.hasShoot && x.hasTac && x.hasEmpty && x.bones > 0 && x.clips >= 20) && noAds.length === 5 && expectedNoAds.every(id => noAds.includes(id)) && clips.filter(x => x.hasRun && x.hasWalk).length === 31, { noAds, short: clips.filter(x => !(x.hasIdle && x.hasDraw && x.hasPut && x.hasShoot && x.hasTac && x.hasEmpty && x.bones > 0)) });

    // 全 31 枪 FP/TP 模型 + 常用配件组合（第一人称视模将在实战循环逐枪验证，这里先验证第三人称与配件映射）
    const mods = J(await ev(`JSON.stringify((()=>{ const T=G.TaczRuntime, atts=${JSON.stringify(M6_ATTS)}; const out=[]; for(const id of G.ACTIVE_WEAPON_ROSTER){ const gun=T.getGun(id); const req=T.attachmentIdsFor(gun,{weapon:id,optic:'reddot',atts}); const ag=T.buildActorGun(id,{optic:'reddot',atts}); let meshes=0; if(ag) ag.traverse(o=>{ if(o.isMesh||o.isSkinnedMesh) meshes++; }); const at=ag&&ag.userData&&ag.userData.attachments||{attached:[],skipped:[]}; const nonInt=at.attached.filter(a=>!a.integrated).length; out.push({id,tacz:gun.id,req:Object.keys(req).length,attached:at.attached.map(a=>a.slot+':'+a.id+(a.integrated?'(i)':'')),nonInt,skipped:at.skipped.map(s=>s.slot),meshes,taczFlag:!!(ag&&ag.userData&&ag.userData.tacz),muzzle:!!(ag&&ag.userData&&ag.userData.muzzle),fallback:!!(at.fallback),lod:!!(ag&&ag.userData&&ag.userData.lod)}); try{ ag.traverse(o=>{ if(o.geometry) o.geometry.dispose(); if(o.material){ const ms=Array.isArray(o.material)?o.material:[o.material]; ms.forEach(m=>{try{m.dispose();}catch(e){}}); } }); }catch(e){} } return {out,errs:T.errors.slice(0,5)}; })())`));
    const modBad = mods.out.filter(x => !(x.req >= 1 && x.attached.length >= 1 && x.nonInt >= 1 && x.meshes > 0 && x.taczFlag && x.muzzle && !x.fallback));
    chk(tag + ' 31 枪第三人称 LOD 挂枪 + 常用配件组合：逐枪真实可见配件（非 integrated）≥1（抑制器/瞄具/握把等）、模型网格与枪口挂点齐全，无需回退且 0 异常',
      mods.out.length === 31 && modBad.length === 0 && mods.errs.length === 0 && mods.out.every(x => x.lod === true), { bad: modBad, short: mods.out.map(x => x.id + ':' + x.attached.join('+')) });
    console.log('  [M6 TP-ATT] ' + mods.out.map(x => x.id + '=' + (x.attached.join('+') || 'none')).join(' | '));

    // 开局训练 TDM（冻结 AI，便于逐枪精确验证）
    const start = J(await ev(`JSON.stringify((()=>{ audioInit(); G.S.loadouts[0].primary='m4a1'; G.S.loadouts[0].secondary='glock'; G.S.loadouts[0].melee='knife'; G.S.loadoutIdx=0; G.S.loadout=G.S.loadouts[0]; const g=G.Game; const ok=g.startBattle({mode:'tdm',mapId:'desert',diff:1,ranked:false,training:true}); if(ok===false) return {ok:false}; g.frozenAI=true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false; const p=g.player; p.alive=true; p.hp=100; p.maxHp=100; p.switchT=0; p.pendingSlot=-1; p.slot=0; p.applySlot(0); p.lastFireT=-99; p.adsK=0; return {ok:true,actors:g.actors.length,bots:g.actors.filter(a=>a.isBot).length,p:!!p,dpr:g.dpr}; })())`));
    chk(tag + ' 本地正式开战：训练 TDM 开局成功，玩家与 Bot 就绪，音频上下文可用', start.ok !== false && start.p && start.actors >= 6 && start.bots >= 4, start);
    await ev(`(()=>{ G.TaczRuntime.errors.length=0; G.TaczRuntime.warnings.length=0; })()`);

    // ===== 逐枪深验（音频缓冲按需解码 → 玩家 FP 全动作 + Bot 实际开火 + 配件） =====
    const perGun = [];
    for (const id of ROSTER) {
      // 预解码当前枪的 4 个核心射击样本（有/无消音器 × 第一/第三人称）+ 战术/空仓换弹事件音样本（手机 96MB 缓存按当前枪轮换）
      const urlsExpr = `(()=>{ const T=G.TaczAudio, gun=G.TaczRuntime.getGun('${id}'); const out=[]; for(const k of ['shoot','shoot_3p','silence','silence_3p']){ const l=T._list(gun,k)||[]; if(l[0]) out.push(l[0]); } const pick=(clipNames,sndKey)=>{ let list=null; for(const cn of clipNames){ const c=gun.anim.clips[cn]; if(c&&c.events){ for(const ev of c.events){ const l=T.eventList(gun,ev.effect); if(l&&l.length){ list=l; break; } } } if(list) break; } if(!list) list=T._list(gun,sndKey)||[]; if(list[0]) out.push(list[0]); }; pick(['reload_tactical','reload_tactical_xmag'],'reload_tactical'); pick(['reload_empty','reload_empty_xmag'],'reload_empty'); return out; })()`;
      const urls = J(await ev(`JSON.stringify(${urlsExpr})`));
      const loadExpr = `(()=>{ const T=G.TaczAudio; ${JSON.stringify(urls)}.forEach(u=>T.getBuffer(u)); })()`;
      await ev(loadExpr);
      let ready = false;
      for (let i = 0; i < 180; i++) {
        ready = await ev(`(()=>{ const T=G.TaczAudio; return ${JSON.stringify(urls)}.every(u=>T.buffers.has(u)); })()`);
        if (ready) break;
        if (i % 10 === 0) await ev(loadExpr);
        await wait(60);
      }
      const raw = await ev(`(()=>{
        const g=G.Game, p=g.player, T=G.TaczRuntime, A=G.TaczAudio, wid='${id}', atts=${JSON.stringify(M6_ATTS)};
        const gun=T.getGun(wid), w=G.WMAP[wid];
        const step=(n,dt)=>{ for(let i=0;i<n;i++){ g.time+=dt; g.syncViewmodel(dt,false); } };
        const clearVoices=()=>{ try{ A._voiceRegs.forEach(r=>{r.done=true;try{r.src.stop();}catch(e){}}); A._voiceRegs.clear(); A.voices=0; }catch(e){} };
        const out={wid, tacz:MAP_SENTINEL, readyA:${'${ready}'}};
        // --- 玩家第一人称：建视模/切枪 draw ---
        p.weapon=wid; p.wdef=w; p.optic='reddot'; p.atts=atts.slice(); p.reloading=false; p.reloadT=0; p.adsK=0; p.adsHeld=false; p.lastFireT=-99; p.switchT=0; p.pendingSlot=-1; p.mag=w.mag; p.res=w.res; p.fireCd=0; p.semiLatch=false; p.alive=true; p.hp=100; p.maxHp=100; p._sprintVis=0;
        g.viewWeaponId=null; g.buildViewmodel(); step(1,0.02);
        let rec=T._vmRec;
        out.fp={exists:!!rec,wid:rec&&rec.lastWid,anchorOnCam:!!(rec&&rec.anchor&&rec.anchor.parent===g.camera),meshes:0,att:rec&&rec.att?rec.att.attached.map(a=>({slot:a.slot,id:a.id,integrated:!!a.integrated})):[],skip:rec&&rec.att?rec.att.skipped.map(s=>s.slot):[],drawState:rec&&rec.state,drawClip:rec&&rec.animator&&rec.animator.currentName,viewRootVis:g.viewRoot?g.viewRoot.visible:null,flash:!!(rec&&rec.flash)};
        if(rec&&rec.anchor) rec.anchor.traverse(o=>{ if(o.isMesh||o.isSkinnedMesh) out.fp.meshes++; });
        step(55,0.05); rec=T._vmRec;
        out.idle={state:rec&&rec.state,clip:rec&&rec.animator&&rec.animator.currentName};
        // --- ADS 开镜（有原始 ADS_up/down 用 clip；5 手枪 idle 兜底）---
        p.adsK=1; step(2,0.05); rec=T._vmRec; out.ads={state:rec&&rec.state,clip:rec&&rec.animator&&rec.animator.currentName};
        p.adsK=0; step(2,0.05); rec=T._vmRec; out.adsRel={state:rec&&rec.state,clip:rec&&rec.animator&&rec.animator.currentName};
        step(25,0.05); rec=T._vmRec; out.adsAfter={state:rec&&rec.state,clip:rec&&rec.animator&&rec.animator.currentName};
        // --- 玩家实际开火（真实 tryFire + Game.playerShoot + 原始 OGG + 火光）---
        clearVoices(); const a0=A.played, d0=A.dropped||0;
        p.fireCd=0; p.semiLatch=false; p.mag=w.mag; p.reloading=false; p.reloadT=0; p.adsK=0;
        const fired=p.tryFire();
        const magAfter=p.mag;
        step(1,0.02); rec=T._vmRec;
        out.fire={fired:!!fired,magAfter,mag0:w.mag,state:rec&&rec.state,clip:rec&&rec.animator&&rec.animator.currentName,flash:!!(rec&&rec.flash&&rec.flash.visible),audio:(A.played-a0)+((A.dropped||0)-d0)};
        step(25,0.05); rec=T._vmRec; out.fire.after=rec&&(rec.state+':'+rec.animator.currentName); out.fire.flashAfter=!!(rec&&rec.flash&&rec.flash.visible);
        // --- 战术换弹 / 空仓换弹（本循环不带扩展弹匣，验证标准 reload_tactical / reload_empty）---
        clearVoices(); const ra0=A.played, rd0=A.dropped||0;
        p.mag=Math.max(1,Math.floor(w.mag/2)); p.reloading=true; p.reloadT=1.2; p.reloadT0=1.2; step(2,0.03); rec=T._vmRec;
        out.tac={state:rec&&rec.state,clip:rec&&rec.animator&&rec.animator.currentName};
        step(16,0.05); out.tac.audio=(A.played-ra0)+((A.dropped||0)-rd0);
        p.reloading=false; p.reloadT=0; step(20,0.05); rec=T._vmRec; out.tac.after=rec&&rec.animator&&rec.animator.currentName;
        clearVoices(); const ea0=A.played, ed0=A.dropped||0;
        p.mag=0; p.reloading=true; p.reloadT=1.2; p.reloadT0=1.2; step(2,0.03); rec=T._vmRec;
        out.empty={state:rec&&rec.state,clip:rec&&rec.animator&&rec.animator.currentName};
        step(16,0.05); out.empty.audio=(A.played-ea0)+((A.dropped||0)-ed0);
        p.reloading=false; p.reloadT=0; step(20,0.05); rec=T._vmRec; out.empty.after=rec&&rec.animator&&rec.animator.currentName;
        // --- 收枪 / put_away ---
        const put=T.requestPutAway(wid); step(1,0.02); rec=T._vmRec;
        out.put={ok:!!put,state:rec&&rec.state,clip:rec&&rec.animator&&rec.animator.currentName};
        // --- Bot 实际使用：切枪/挂配件/真实 fireAt（第三人称 OGG + 枪口火光 + 耗弹）---
        const bot=g.actors.find(a=>a.isBot);
        if(bot){
          bot.alive=true; bot.hp=100; bot.reloading=false; bot.fireCd=0; bot.burstLeft=0;
          bot.setWeapon(wid, atts.slice(), 'reddot');
          bot.mag=bot.wdef.mag; bot.res=bot.wdef.res; bot.reloadT=0;
          bot.pos.x=p.pos.x+1.6; bot.pos.z=p.pos.z-1.6; bot.pos.y=p.pos.y;
          if(bot.mesh){ bot.pos.y=(g.map&&g.map.spawnY)?g.map.spawnY(p.pos.x,p.pos.z):p.pos.y; bot.mesh.position.copy(bot.pos); bot.mesh.visible=true; }
          const bg=bot.gun; let bm=0; if(bg) bg.traverse(o=>{ if(o.isMesh||o.isSkinnedMesh) bm++; });
          const bat=bg&&bg.userData&&bg.userData.attachments||{attached:[],skipped:[]};
          const mhp0=p.maxHp; p.maxHp=100000; p.hp=100000; p.alive=true;
          clearVoices(); const ba0=A.played, bd0=A.dropped||0; const bm0=bot.mag; let be=null;
          try{ bot.fireAt(p, 3); }catch(e){ be=String(e&&e.message||e); }
          out.bot={has:!!bg,tacz:!!(bg&&bg.userData&&bg.userData.tacz),muzzle:!!(bg&&bg.userData&&bg.userData.muzzle),meshes:bm,att:bat.attached.map(a=>({slot:a.slot,id:a.id,integrated:!!a.integrated})),req:bat.requested||0,lodFallback:!!(bg&&bg.userData&&bg.userData.lodFallback),magDec:bm0-bot.mag,flash:!!(bot.flashT>0),flashVis:!!(bot.flash&&bot.flash.visible),audio:(A.played-ba0)+((A.dropped||0)-bd0),err:be};
          p.maxHp=100; p.hp=100; p.alive=true;
        }
        out.errs=T.errors.slice(0,4);
        return JSON.stringify(out);
      })()`.replace('MAP_SENTINEL', JSON.stringify(MAP[id])).replace('${ready}', String(ready)));
      perGun.push(J(raw));
    }
    fs.writeFileSync(LOGDIR + 'v96_m6_matrix_' + cfg.key + '.json', JSON.stringify({ viewport: cfg.key, readyAll: perGun.filter(x => x.readyA).length, guns: perGun }, null, 1));

    const failOf = (fn) => perGun.filter(fn).map(x => ({ id: x.wid, fp: x.fp, idle: x.idle, ads: x.ads, fire: x.fire, tac: x.tac, empty: x.empty, put: x.put, bot: x.bot, errs: x.errs }));
    chk(tag + ' 31 枪原始核心 OGG 逐枪解码就绪（shoot/shoot_3p/silence/silence_3p + 战术/空仓换弹事件音），0 解码失败', perGun.every(x => x.readyA) && J(await ev('JSON.stringify(G.TaczAudio.stats())')).failedCount === 0, { notReady: perGun.filter(x => !x.readyA).map(x => x.wid), au: await ev('JSON.stringify(G.TaczAudio.stats())') });

    const fpBad = failOf(x => !(x.fp.exists && x.fp.wid === MAP[x.wid] && x.fp.anchorOnCam && x.fp.meshes > 0 && x.fp.att.some(a => !a.integrated) && x.fp.drawState === 'draw' && x.fp.drawClip === 'draw' && x.fp.viewRootVis === false && x.fp.flash && x.idle.state === 'idle' && x.idle.clip === 'static_idle'));
    chk(tag + ' 31 枪第一人称：真实模型挂相机、draw→idle（static_idle）、常用配件真实挂载、旧枪盒隐藏、枪口火光对象就绪', fpBad.length === 0, short(fpBad));

    const adsBad = failOf(x => !(x.ads.state === 'ads' && (x.ads.clip === 'ADS_up' || (PISTOLS.has(x.wid) && x.ads.clip === 'static_idle')) && x.adsAfter.state === 'idle' && x.adsAfter.clip === 'static_idle'));
    chk(tag + ' 31 枪开镜状态：进入 ADS_up（5 手枪按官方资源 idle 姿态兜底）→ 保持 → 松镜 ADS_down/回落 idle', adsBad.length === 0, short(adsBad));

    const fireBad = failOf(x => !(x.fire.fired && x.fire.magAfter === x.fire.mag0 - 1 && x.fire.state === 'fire' && x.fire.clip === 'shoot' && x.fire.flash === true && x.fire.audio >= 1 && x.fire.flashAfter === false && /^(idle|draw):/.test(x.fire.after || '')));
    chk(tag + ' 31 枪玩家实际开火：tryFire+playerShoot 成功、耗弹 1、state=fire/shoot、枪口火光出现后熄灭、播放原始 shoot OGG（played+dropped≥1）', fireBad.length === 0, short(fireBad));

    const reloadBad = failOf(x => !(x.tac.state === 'reload' && /reload_tactical/.test(x.tac.clip || '') && x.tac.audio >= 1 && x.tac.after === 'static_idle' && x.empty.state === 'reload' && /reload_empty/.test(x.empty.clip || '') && x.empty.audio >= 1 && x.empty.after === 'static_idle'));
    chk(tag + ' 31 枪战术换弹 + 空仓换弹：真实 reload_tactical / reload_empty clip 触发、播放原始换弹事件音并回落 idle；收枪 put_away 动画与状态正确', reloadBad.length === 0 && perGun.every(x => x.put.ok && x.put.state === 'put_away' && x.put.clip === 'put_away'), { reloadBad: short(reloadBad), putBad: short(failOf(x => !(x.put.ok && x.put.state === 'put_away' && x.put.clip === 'put_away'))) });

    const botBad = failOf(x => !(x.bot && x.bot.has && x.bot.tacz && x.bot.muzzle && x.bot.meshes > 0 && x.bot.att.some(a => !a.integrated) && x.bot.lodFallback === false && x.bot.magDec === 1 && x.bot.flash === true && x.bot.flashVis === true && x.bot.audio >= 1 && !x.bot.err));
    chk(tag + ' 31 枪 Bot 实际使用：逐枪 setWeapon→真实第三人称挂枪+可见配件→fireAt 耗弹 1/闪火光/播放原始第三人称 OGG，0 异常', botBad.length === 0, short(botBad));
    chk(tag + ' 逐枪深验全程 TaczRuntime/TaczAudio 0 错误、0 解码失败', perGun.every(x => !x.errs || x.errs.length === 0) && J(await ev('JSON.stringify(G.TaczRuntime.errors)')).length === 0 && J(await ev('JSON.stringify(G.TaczAudio.stats())')).failedCount === 0, { errs: await ev('JSON.stringify(G.TaczRuntime.errors)'), au: await ev('JSON.stringify(G.TaczAudio.stats())') });
    console.log('  [M6 MATRIX] ' + perGun.map(x => x.wid + ':' + (x.fp.att.filter(a => !a.integrated).map(a => a.slot).join('+') || 'none') + '/ads=' + (x.ads.clip === 'ADS_up' ? 'clip' : 'idle') + '/audio=' + x.fire.audio + '/bot=' + x.bot.audio).join(' '));

    // 截图：持有带配件 m4a1 的第一人称
    await ev(`(()=>{ const g=G.Game,p=g.player; p.weapon='m4a1'; p.wdef=G.WMAP.m4a1; p.optic='reddot'; p.atts=${JSON.stringify(M6_ATTS)}; p.reloading=false; p.reloadT=0; p.adsK=0; p.lastFireT=-99; p.switchT=0; p.pendingSlot=-1; p.mag=p.wdef.mag; p.res=p.wdef.res; g.viewWeaponId=null; g.buildViewmodel(); for(let i=0;i<55;i++){ g.time+=0.05; g.syncViewmodel(0.05,false); } })()`);
    await wait(250); await b.shot(DIR + 'v96_m6_' + cfg.key + '.png');

    // ===== 连续快速切枪（31 枪无等待轮切）+ 真实双槽切枪 + 退出释放 + 反复进退无累计增长 =====
    const cont = J(await ev(`JSON.stringify((()=>{
      const g=G.Game,p=g.player,T=G.TaczRuntime,A=G.TaczAudio,atts=${JSON.stringify(M6_ATTS)};
      const step=(n,dt)=>{ for(let i=0;i<n;i++){ g.time+=dt; g.syncViewmodel(dt,false); } };
      let err=null, switched=0;
      try{
        // 31 枪急速轮切（每把只渲染 1 帧，不等 draw 完成，模拟连续切枪）
        for(const id of G.ACTIVE_WEAPON_ROSTER){ p.weapon=id; p.wdef=G.WMAP[id]; p.optic='reddot'; p.atts=atts.slice(); p.reloading=false; p.reloadT=0; p.adsK=0; p.lastFireT=-99; p.switchT=0; p.pendingSlot=-1; p.mag=p.wdef.mag; p.res=p.wdef.res; p.fireCd=0; p.semiLatch=false; g.viewWeaponId=null; g.buildViewmodel(); g.syncViewmodel(0.02,false); switched++; }
        // 真实槽位切换：1号位 m4a1 → 2号位 glock → 回 1号位
        p.setLoadout('m4a1','glock','knife');
        p.weapon='m4a1'; p.wdef=G.WMAP.m4a1; p.optic='reddot'; p.atts=atts.slice(); p.mag=30; p.res=120; p.switchT=0; p.pendingSlot=-1; p.reloading=false; p.adsK=0; p.lastFireT=-99; g.viewWeaponId=null; g.buildViewmodel(); step(35,0.05);
        p.switchWeapon(1,true); step(1,0.02); const midClip=T._vmRec&&T._vmRec.state; p.updateTimers(0.42); step(35,0.05); const sw1={weapon:p.weapon,rec:T._vmRec&&T._vmRec.lastWid,slot:p.slot};
        p.switchWeapon(0,true); step(1,0.02); p.updateTimers(0.42); step(35,0.05); const sw2={weapon:p.weapon,rec:T._vmRec&&T._vmRec.lastWid,slot:p.slot};
        p.weapon='m4a1'; p.wdef=G.WMAP.m4a1; p.optic='reddot'; p.atts=atts.slice(); p.mag=30; p.res=120; p.reloading=false; p.switchT=0; p.pendingSlot=-1; p.adsK=0; p.lastFireT=-99; g.viewWeaponId=null; g.buildViewmodel(); step(35,0.05);
        // 真实一局进退（不立即退出：连打 3 发 + 切 Glock 开 1 枪 + 收枪后退出）
        const s0=A.played+A.dropped; p.fireCd=0; p.semiLatch=false; for(let i=0;i<3;i++){ p.fireCd=0; p.semiLatch=false; p.tryFire(); step(3,0.05); }
        p.switchWeapon(1,true); p.updateTimers(0.42); step(30,0.05); p.fireCd=0; p.semiLatch=false; p.tryFire(); step(5,0.05);
        const audioDelta=(A.played+A.dropped)-s0;
        const before={geo:g.renderer.info.memory.geometries,tex:g.renderer.info.memory.textures,models:T._models.size,anchors:g.camera.children.filter(x=>x.name==='tacz_fp_anchor').length,vm:!!T._vmRec};
        g.quitBattle(true);
        const after={state:g.state,player:g.player===null,vm:!!T._vmRec,anchors:g.camera.children.filter(x=>x.name==='tacz_fp_anchor').length,models:T._models.size,views:g.uiViews!==undefined};
        return {switched,sw1,sw2,midClip,audioDelta,before,after,err};
      }catch(e){ return {err:String(e&&e.stack||e).slice(0,300),switched}; }
    })())`));
    chk(tag + ' 连续切枪：31 枪无等待急速轮切 + 真实 1↔2 槽位切换（m4a1↔glock）状态/视模正确；退出战斗立即释放第一人称视模/相机挂点（0 残留），退出前真实连续开火音效正常',
      !cont.err && cont.switched === 31 && cont.sw1 && cont.sw1.weapon === 'glock' && cont.sw1.rec === 'glock_17' && cont.sw2 && cont.sw2.weapon === 'm4a1' && cont.sw2.rec === 'm4a1' && cont.before.vm === true && cont.before.anchors === 1 && cont.audioDelta >= 2 && cont.after.state === 'menu' && cont.after.player === true && cont.after.vm === false && cont.after.anchors === 0, cont);

    // 反复进退 3 轮：渲染几何/贴图/LOD/视模无累计增长（第 2→3 轮稳定）
    // 测试隔离：此处只验证“战斗场景逐进退是否累积泄漏”。临时固定 Bot 武器/配件/瞄具/皮肤与回大厅轮换，
    // 避免每轮随机遇到的新枪/新配件/新大厅干员首次懒加载贴图（共享 _texCache 有界、非泄漏）污染 2→3 轮差分；
    // 31 枪/随机 Bot/大厅真实随机仍由逐枪深验段与实机清单覆盖。
    await ev(`(()=>{ const g=G.Game; window.__m7Orig={rollRoster:g.rollRoster,rollAtts:G.rollAtts,rollOptic:G.rollOptic,randSkin:G.randomGunSkin,randMenu:g.randomizeMenuSquad};
      g.rollRoster=function(cfg,force){ const r=window.__m7Orig.rollRoster.call(g,cfg,force); const fix=p=>{ p.weapon='m4a1'; p.feelPref='steady'; p.outfit=0; p.gender='male'; p.card=0; }; (r.allies||[]).forEach(fix); (r.foes||[]).forEach(fix); (r.third||[]).forEach(fix); return r; };
      G.rollAtts=function(){ return ${JSON.stringify(M6_ATTS)}.slice(); };
      G.rollOptic=function(){ return 'reddot'; };
      G.randomGunSkin=function(){ return null; };
      g.randomizeMenuSquad=function(){};
      return 1; })()`);
    const cycles = [];
    for (let k = 0; k < 3; k++) {
      const r = J(await ev(`JSON.stringify((()=>{ const g=G.Game,T=G.TaczRuntime; try{ const ok=g.startBattle({mode:'tdm',mapId:'desert',diff:1,ranked:false,training:true}); if(ok===false) return {ok:false}; g.frozenAI=true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false; const p=g.player; p.alive=true; p.hp=100; p.switchT=0; p.pendingSlot=-1; p.slot=0; p.applySlot(0); p.lastFireT=-99; p.adsK=0; for(const a of g.actors){ if(a&&a.isBot&&a.mesh){ a.setWeapon('m4a1',${JSON.stringify(M6_ATTS)},'reddot'); a.mag=a.wdef.mag; a.res=a.wdef.res; } } const step=(n,dt)=>{ for(let i=0;i<n;i++){ g.time+=dt; g.syncViewmodel(dt,false); } }; for(const id of ['m4a1','ak12','awm','glock','aa12']){ p.weapon=id; p.wdef=G.WMAP[id]; p.optic='reddot'; p.atts=${JSON.stringify(M6_ATTS)}; p.reloading=false; p.reloadT=0; p.adsK=0; p.lastFireT=-99; p.switchT=0; p.pendingSlot=-1; p.mag=p.wdef.mag; p.res=p.wdef.res; p.fireCd=0; g.viewWeaponId=null; g.buildViewmodel(); step(4,0.03); p.fireCd=0; p.semiLatch=false; p.tryFire(); step(2,0.03); } const bot=g.actors.find(a=>a.isBot); if(bot){ bot.setWeapon('ak12',${JSON.stringify(M6_ATTS)},'reddot'); bot.mag=bot.wdef.mag; bot.fireCd=0; bot.fireAt(p,3); } const vmBefore=!!T._vmRec; g.quitBattle(true); return {ok:true,vmBefore,state:g.state,vm:!!T._vmRec,models:T._models.size,geo:g.renderer.info.memory.geometries,tex:g.renderer.info.memory.textures,anchors:g.camera.children.filter(x=>x.name==='tacz_fp_anchor').length,heaps:performance.memory?performance.memory.usedJSHeapSize:null}; }catch(e){ return {ok:false,err:String(e&&e.stack||e).slice(0,200)}; } })())`));
      cycles.push(r);
      await wait(120);
    }
    const g0 = cycles[2].geo - cycles[1].geo, t0 = cycles[2].tex - cycles[1].tex;
    chk(tag + ' 反复进退战斗 3 轮：每轮开局/5 枪切换开火/Bot 实射/退出；第 2→3 轮渲染几何与贴图稳定（无持续累积），退出后视模/相机挂点清零',
      cycles.every(x => x.ok && x.vmBefore && x.state === 'menu' && x.vm === false && x.anchors === 0) && g0 <= 8 && t0 <= 6, { cycles, geoDelta23: g0, texDelta23: t0 });
    await ev(`(()=>{ const g=G.Game,o=window.__m7Orig; if(o){ g.rollRoster=o.rollRoster; G.rollAtts=o.rollAtts; G.rollOptic=o.rollOptic; G.randomGunSkin=o.randSkin; g.randomizeMenuSquad=o.randMenu; delete window.__m7Orig; } return 1; })()`);
    const fin = J(await ev('JSON.stringify({rt:G.TaczRuntime.errors.slice(0,5),au:G.TaczAudio.stats(),models:G.TaczRuntime._models.size,anchors:G.TaczRuntime._vmRec?1:0})'));
    chk(tag + ' 双端 M6 收尾：运行时 0 错误、音频 0 解码失败、无残留视模缓存', fin.rt.length === 0 && fin.au.failedCount === 0 && fin.models === 0 && fin.anchors === 0 && b.errors.length === 0, { fin, pageErrs: b.errors.slice(0, 3) });
  } catch (e) { chk(tag + ' M6 流程无异常', false, String(e && e.stack || e)); }
  await b.close();
}
console.log('\n[v96-m6] ' + pass + ' / ' + (pass + fail) + ' PASS' + (fail ? ', ' + fail + ' FAIL' : ''));
process.exit(fail ? 1 : 0);
