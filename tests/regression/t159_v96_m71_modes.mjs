// v96 M7.1 轻量模式 Smoke Test：逐一初始化当前全部 14 个模式，校验玩家 / Bot / 武器池 / 模式状态 / 视模初始化 / 退出清理。
// 不打完任何模式；公开无资源版验证全部模式被正式入口拦截，本地 31 枪完整版验证真实开局与退出（无本地资源时明确 SKIP，不伪造通过）。
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
const __HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__HERE, '../..');
const FILE = path.join(ROOT, '使命行动.html');
const LOCAL = process.env.COD_TACZ_TEST_HTML || path.join(ROOT, 'dist-local', 'mission-action-v96-m6.html');
const EXPECTED = ['tdm', 'dom', 'sd', 'koth', 'kc', 'ffa', 'gg', 'sniper', 'melee', 'pistol', 'shotgun', 'surv', 'war', 'armor'];
let pass = 0, fail = 0, skip = 0; const fails = [];
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info).slice(0, 1800))); if (ok) pass++; else { fail++; fails.push(n); } };
const skp = (n, why) => { console.log('  SKIP ' + n + ' :: ' + why); skip++; };
const J = s => (typeof s === 'string' ? JSON.parse(s) : s);

// ---------- ① 公开无资源版：14 个模式逐一由正式入口拦截，不进入旧枪模战斗 ----------
{
  const b = await launch({ width: 1280, height: 680, mobile: false });
  try {
    await b.nav(pathToFileURL(FILE).href + '?m71modes_pub=' + Date.now());
    for (let i = 0; i < 350; i++) { if (await b.ev('!!(window.G&&G.Game&&G.UI&&G.TaczRuntime&&document.getElementById("menu")&&document.getElementById("menu").classList.contains("on"))')) break; await b.wait(100); }
    const pub = J(await b.ev(`(()=>{
      const g=G.Game, out=[];
      for(const m of G.MODES){
        const r={id:m.id};
        try{
          const ok=g.startBattle({mode:m.id,mapId:m.id==='war'?'island':m.id==='armor'?'armorfield':'desert',diff:0,ranked:false,training:true});
          const mb=document.getElementById('modalBody'); const body=mb?mb.innerText:'';
          r.blocked=ok===false; r.state=g.state; r.menuOn=!!(document.getElementById('menu')&&document.getElementById('menu').classList.contains('on')); r.modal=/缺少/.test(body)&&/TaCZ/.test(body)&&/31/.test(body);
          if(G.UI.closeModal) { try{G.UI.closeModal();}catch(e){} }
        }catch(e){ r.err=String(e&&e.message||e); }
        out.push(r);
      }
      return JSON.stringify({modes:G.MODES.map(m=>m.id),out,active:G.TaczRuntime.active,missing:G.TaczRuntime.activeMissing().length}); })()`));
    chk('模式清单：G.MODES 恰好为当前全部 14 个模式，无遗漏/重复', JSON.stringify(pub.modes) === JSON.stringify(EXPECTED) && new Set(pub.modes).size === EXPECTED.length, pub.modes);
    chk('公开无资源版：14 个模式逐一调用 startBattle 均被正式入口拦截（state=menu / 缺少 TaCZ 31 把提示）',
      pub.active === false && pub.missing === 31 && pub.out.length === 14 && pub.out.every(x => x.blocked && x.state === 'menu' && x.menuOn && x.modal && !x.err), pub.out);
    chk('公开拦截流程：无脚本异常', b.errors.length === 0, b.errors.slice(0, 5));
  } catch (e) { chk('公开模式拦截流程无异常', false, String(e && e.stack || e)); }
  await b.close();
}

// ---------- ② 本地 31 枪完整版：14 个模式逐一轻量初始化和退出 ----------
if (!fs.existsSync(LOCAL)) skp('本地 31 枪完整版：14 模式逐一初始化（玩家/Bot/武器池/模式状态/视模/退出）', '未找到 ' + path.relative(ROOT, LOCAL) + '（公开仓库/CI 不携带受限 TaCZ 资源）');
else {
  const b = await launch({ width: 1280, height: 680, mobile: false, extraArgs: ['--js-flags=--expose-gc'] });
  try {
    await b.nav(pathToFileURL(LOCAL).href + '?m71modes_local=' + Date.now());
    for (let i = 0; i < 400; i++) { if (await b.ev('!!(window.G&&G.Game&&G.UI&&G.TaczRuntime&&G.TaczRuntime.ready&&document.getElementById("menu")&&document.getElementById("menu").classList.contains("on"))')) break; await b.wait(100); }
    await b.wait(350);
    const boot = J(await b.ev('JSON.stringify({active:G.TaczRuntime.active,ready:G.TaczRuntime.hasAllActiveResources(),guns:Object.keys(G.TaczRuntime.guns).length,cache:G.TaczCore.texCacheStats(),modes:G.MODES.map(m=>m.id)})'));
    chk('本地 31 枪完整版启动：31 枪资源全部就绪，模式清单 14 个，贴图缓存默认有界（128 条 / 8MB）并带统计字段',
      boot.active && boot.ready && boot.guns === 31 && JSON.stringify(boot.modes) === JSON.stringify(EXPECTED) && boot.cache &&
      boot.cache.maxEntries === 128 && boot.cache.maxBytes === 8 * 1024 * 1024 && boot.cache.entries <= 128 && boot.cache.bytes <= 8 * 1024 * 1024 &&
      ['hits', 'misses', 'evictions', 'protectedEntries', 'protectedSkipped', 'disposed', 'collisions', 'overCap'].every(k => k in boot.cache), boot);

    const res = J(await b.ev(`(()=>{
      const g=G.Game, out=[], T=G.TaczRuntime, C=G.TaczCore, W=WMAP, MP=G.MODE_WEAPON;
      const expBots=id=>id==='surv'?1:id==='war'?23:id==='armor'?15:7;
      for(const m of G.MODES){
        const id=m.id, r={id};
        try{
          if(G.UI.closeModal){ try{G.UI.closeModal();}catch(e){} }
          const t0=performance.now();
          const started=g.startBattle({mode:id,mapId:id==='war'?'island':id==='armor'?'armorfield':'desert',diff:0,ranked:false,training:true});
          r.msInit=Math.round(performance.now()-t0);
          if(started===false){ r.fail='startBattle returned false'; out.push(r); continue; }
          r.state=g.state; r.mode=g.mode; r.mdef=g.mdef&&g.mdef.id;
          const p=g.player, actors=g.actors||[], bots=actors.filter(a=>a.isBot);
          r.hasPlayer=!!p && p.isPlayer===true; r.playerAlive=!!(p&&p.alive); r.playerW=p&&p.weapon; r.playerSlots=p&&p.slots?p.slots.slice():[];
          r.actors=actors.length; r.bots=bots.length; r.expBots=expBots(id);
          const teamSet=Array.from(new Set(actors.map(a=>a.team))).sort(); r.teams=teamSet;
          const validW=w=>!!(w&&W[w]);
          r.botBad=bots.filter(b=>!validW(b.weapon)||!b.wdef).map(b=>b.weapon);
          r.playerWOk=validW(p&&p.weapon)&&!!(p&&p.wdef)&&r.playerSlots.length>=2&&r.playerSlots.every(validW);
          const ps=r.playerSlots;
          if(id==='melee') r.wpoolOk=MP.melee.length>0 && actors.every(a=>W[a.weapon]&&W[a.weapon].melee===true) && ps.every(x=>W[x]&&W[x].melee===true);
          else if(id==='pistol') r.wpoolOk=MP.pistol.length>0 && actors.every(a=>W[a.weapon]&&W[a.weapon].cls==='手枪') && ps.slice(0,2).every(x=>MP.pistol.includes(x));
          else if(id==='shotgun') r.wpoolOk=MP.shotgun.length>0 && actors.every(a=>W[a.weapon]&&W[a.weapon].cls==='霰弹枪') && ps.slice(0,2).every(x=>MP.shotgun.includes(x));
          else if(id==='sniper') r.wpoolOk=MP.sniper.length>0 && bots.every(a=>MP.sniper.includes(a.weapon)) && ps.slice(0,2).every(x=>MP.sniper.includes(x));
          else if(id==='gg') r.wpoolOk=MP.gg.length===20 && bots.every(a=>a.weapon===MP.gg[0]) && p.slots[0]===MP.gg[0];
          else r.wpoolOk=validW(p&&p.weapon) && bots.every(b=>validW(b.weapon));
          r.poolLen=MP[id]?MP[id].length:null;
          const ms=g.ms||{};
          let stOk=!!g.ms && g.ms.scoreA===0 && g.ms.scoreB===0 && g.cfg.mode===id && g.ffa===(id==='ffa'||id==='gg');
          if(id==='dom') stOk=stOk && (g.map.zones||[]).length>0 && g.map.zones.every(z=>!!z.mesh);
          if(id==='koth') stOk=stOk && !!g.kothZone;
          if(id==='sd') stOk=stOk && g.ms.round===1 && (g.map.sites||[]).length>0 && g.ms.atkTeam!=null && g.ms.defTeam!=null;
          if(id==='surv') stOk=stOk && !!g.survAlly && g.survAlly.isSurvAlly===true && g.ms.survTotal>=6 && g.ms.survTotal<=10;
          if(id==='war'||id==='armor') stOk=stOk && !!g.ms.warSpawns && teamSet.join(',')==='0,1,2';
          if(id==='armor') stOk=stOk && (g.vehicles||[]).length>0;
          if(id==='ffa'||id==='gg') stOk=stOk && actors.length===8;
          if(id==='tdm'||id==='koth'||id==='kc'||id==='dom') stOk=stOk && g.ms.target===m.target && g.map && !!g.map.meta;
          r.stateOk=stOk; r.msSummary={target:ms.target,scoreA:ms.scoreA,scoreB:ms.scoreB,round:ms.round,phase:ms.phase,survTotal:ms.survTotal,warSpawns:!!ms.warSpawns,zones:(g.map.zones||[]).length,sites:(g.map.sites||[]).length,vehicles:(g.vehicles||[]).length};
          const flags={noSkills:!!g.noSkills,noHex:!!g.noHex,ggFair:!!g.ggFair};
          r.flags=flags;
          const expNS=G.NO_SKILL_MODES.includes(id), expNH=['gg','sd','melee','pistol','shotgun'].includes(id), expF=['gg','melee','shotgun'].includes(id);
          r.flagOk=flags.noSkills===expNS && flags.noHex===expNH && flags.ggFair===expF;
          // 轻量推进 2 帧：触发第一人称视模/近战模型初始化，但不开火、不跑完整对局
          g.frozenAI=true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false;
          if(p){ p.alive=true; p.switchT=0; p.pendingSlot=-1; if(p.applySlot) p.applySlot(p.slot||0); }
          for(let i=0;i<2;i++){ g.time+=0.016; g.syncViewmodel(0.016,false); }
          r.vm=id==='melee' ? (T._vmRec===null) : !!T._vmRec;
          r.fpAnchor=g.camera.children.filter(x=>x.name==='tacz_fp_anchor').length;
          r.viewOk=r.vm && (id==='melee' ? r.fpAnchor===0 : r.fpAnchor===1);
          const tc=C.texCacheStats?C.texCacheStats():null;
          r.tcOk=!!tc && tc.entries>0 && tc.entries<=tc.maxEntries && tc.bytes<=tc.maxBytes && !tc.overCap && tc.protectedEntries>0;
          r.tc=tc?{entries:tc.entries,bytes:tc.bytes,prot:tc.protectedEntries,hits:tc.hits,miss:tc.misses,ev:tc.evictions}:null;
          // 退出清理
          g.quitBattle(true);
          r.exit={state:g.state,playerNull:g.player===null,actors:g.actors.length,vm:T._vmRec===null,anchors:g.camera.children.filter(x=>x.name==='tacz_fp_anchor').length,screen:G.UI.screen,sub:g.subState};
          r.exitOk=r.exit.state==='menu' && r.exit.playerNull && r.exit.actors===0 && r.exit.vm && r.exit.anchors===0 && r.exit.screen==='menu';
          r.ok=r.hasPlayer&&r.playerAlive&&r.playerWOk&&r.bots===r.expBots&&r.actors===r.expBots+1&&r.botBad.length===0&&r.wpoolOk&&r.stateOk&&r.flagOk&&r.viewOk&&r.tcOk&&r.exitOk&&r.state==='battle'&&r.mode===id&&r.mdef===id;
        }catch(e){ r.err=String(e&&e.stack||e).slice(0,800); }
        out.push(r);
      }
      const before=C.texCacheStats?C.texCacheStats():null;
      const clearRet=C.clearCache?C.clearCache():null;
      const after=C.texCacheStats?C.texCacheStats():null;
      return JSON.stringify({list:out,poolLens:{melee:MP.melee.length,pistol:MP.pistol.length,shotgun:MP.shotgun.length,sniper:MP.sniper.length,gg:MP.gg.length},
        before,clearRet,after,rtErr:T.errors.slice(0,5),models:T._models.size,vm:!!T._vmRec,audioFailed:G.TaczAudio.stats().failedCount}); })()`));
    const list = res.list;
    const bad = list.filter(x => !x.ok);
    for (const r of list) console.log('  [MODE] ' + r.id + ' ok=' + r.ok + ' ms=' + r.msInit + ' actors=' + r.actors + '/' + r.expBots + '+' + 1 + ' playerW=' + r.playerW + ' bots=' + r.bots + ' exit=' + (r.exit && r.exit.state) + ' tc=' + JSON.stringify(r.tc));
    chk('本地 31 枪完整版：全部 14 模式逐一 startBattle 初始化成功（玩家/Bot 数量与队伍、武器池、模式状态/禁用规则、FP 视模、退出回大厅清理清零）',
      list.length === 14 && JSON.stringify(list.map(x => x.id)) === JSON.stringify(EXPECTED) && bad.length === 0,
      { badCount: bad.length, bad: bad.slice(0, 6), pools: res.poolLens });
    chk('全部模式退出后：运行时 0 错误、无残留视模/模型缓存，贴图缓存始终有界且 protectedEntries>0、overCap=false',
      res.rtErr.length === 0 && res.models === 0 && res.vm === false && res.before && res.after &&
      res.after.entries <= 128 && res.after.bytes <= 8 * 1024 * 1024 && res.after.overCap === false && res.after.protectedEntries > 0 &&
      res.before.protectedEntries > 0 && res.after.protectedEntries === res.before.protectedEntries,
      { rtErr: res.rtErr, models: res.models, vm: res.vm, before: res.before, after: res.after });
    chk('安全清理复核：全模式初始化后调用默认 clearCache() 不释放任何受保护正式枪械贴图（kept=受保护数，protectedEntries 不变）',
      res.clearRet && res.clearRet.kept === res.before.protectedEntries && res.after.protectedEntries === res.before.protectedEntries && res.after.disposed === res.before.disposed,
      { clearRet: res.clearRet, before: res.before, after: res.after });
    chk('模式 Smoke 无页面脚本异常', b.errors.length === 0, b.errors.slice(0, 5));
  } catch (e) { chk('本地模式 Smoke 流程无异常', false, String(e && e.stack || e)); }
  await b.close();
}

console.log('\n[v96-m71-modes] ' + pass + ' / ' + (pass + fail) + ' PASS' + (fail ? ', ' + fail + ' FAIL' : '') + (skip ? ', ' + skip + ' SKIP' : ''));
process.exit(fail ? 1 : 0);
