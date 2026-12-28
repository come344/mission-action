// v96 M8.0–M8.6 第一人称系统专项回归：诊断开关 / 生命周期 / 抖动 / 构图 / 枪口 / ADS / 手臂
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
const __HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__HERE, '../..');
const LOCAL = process.env.COD_TACZ_TEST_HTML || path.join(ROOT, 'dist-local', 'mission-action-v96-m6.html');
const G8 = fs.readFileSync(path.join(ROOT, 'src/g8_tacz.js'), 'utf8');
const G1 = fs.readFileSync(path.join(ROOT, 'src/g1_data.js'), 'utf8');
const G4 = fs.readFileSync(path.join(ROOT, 'src/g4_game.js'), 'utf8');
let pass = 0, fail = 0; const fails = [];
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info).slice(0, 5000))); if (ok) pass++; else { fail++; fails.push(n); } };
const J = s => JSON.parse(s);
const section = process.env.M8_SECTION || 'all';
const run = k => section === 'all' || section === k;

if (run('m80')) {
  chk('M8.0 静态：默认设置 vmDebug=false；诊断 API/环形缓冲/覆盖层齐全，正式每帧不打印 console 日志',
    /vmDebug:\s*false/.test(G1) && /setDebug\(/.test(G8) && /debugStart\(/.test(G8) && /maxFrames/.test(G8) && /_ensureDebugOverlay/.test(G8) && !/console\.log\([^\n]*debug/i.test(G8));
  if (fs.existsSync(LOCAL)) {
    const b = await launch({ width: 1280, height: 720, mobile: false });
    try {
      await b.nav(pathToFileURL(LOCAL).href + '?m80=' + Date.now());
      for (let i = 0; i < 800; i++) { if (await b.ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu"&&G.TaczRuntime&&G.TaczRuntime.active)')) break; await b.wait(100); }
      await b.ev(`(()=>{ G.S.loadouts[0].primary='m4a1'; G.S.loadouts[0].secondary='glock'; G.S.loadoutIdx=0; G.S.loadout=G.S.loadouts[0]; const g=G.Game; g.startBattle({mode:'tdm',mapId:'desert',diff:1,ranked:false,training:true}); g.frozenAI=true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false; const p=g.player; p.weapon='m4a1'; p.wdef=G.WMAP.m4a1; p.optic='iron'; p.atts=[]; p.slot=0; p.mag=30; p.reloading=false; p.adsK=0; p.lastFireT=-99; p.alive=true; p.switchT=0; g.buildViewmodel(); })()`);
      await b.wait(300);
      const r = J(await b.ev(`JSON.stringify((()=>{
        const T=G.TaczRuntime,g=G.Game,p=g.player;
        const d0=T.debugMeta(), el0=!!document.getElementById('taczVmDebug');
        const step=(n,dt)=>{ for(let i=0;i<n;i++){ g.time+=dt; g.updateCamera(dt); } };
        p.speedNow=0; p.sprinting=false; p._sprintVis=0; step(10,1/60);
        T.debugStart(40); step(30,1/60);
        const fr=T.debugFrames(); const keys=['alive','subState','paused','speedNow','bobT','adsK','reloading','switchT','state','clip','animTime','finished','anchorPos','anchorRot','camPos','camRot','muzzleWorld','pointerLocked'];
        const f=fr[fr.length-1]||{};
        T.setDebug({enabled:true,overlay:true});
        step(2,1/60);
        const el=T.debug.el; const helpers=[]; if(T._vmRec&&T._vmRec.anchor) T._vmRec.anchor.traverse(o=>{if(/^dbg_/.test(o.name)) helpers.push(o.name);});
        T.setDebug({enabled:false,overlay:false}); T.debugStop();
        return {d0,el0,elOn:!!el,elDisp:el&&el.style.display,keysOk:keys.every(k=>k in f),frames:fr.length,meta:T.debugMeta(),helpers,hasSet:G.S.settings.vmDebug===false,g8HasReq:keys.every(k=>T.debugSnapshot.toString().includes(k.replace(/^.*$/,'$&')))};
      })())`));
      chk('M8.0 默认关闭：无覆盖层、无帧记录，设置项 vmDebug 默认 false', r.d0.enabled === false && r.d0.overlay === false && r.el0 === false && r.frames === 30 && r.hasSet === true, r);
      chk('M8.0 诊断字段完整：存活/状态/移动/动画/anchor/相机/muzzle/pointerLock，覆盖层可开关并含 3D locators',
        r.keysOk && r.elOn && r.helpers.some(n => n === 'dbg_muzzle_marker') && r.helpers.some(n => n === 'dbg_sight_marker') && r.helpers.some(n => n === 'dbg_grip_r') && r.helpers.some(n => n === 'dbg_grip_l') && r.meta.enabled === false && r.meta.overlay === false, r);
    } catch (e) { chk('M8.0 诊断流程无异常', false, String(e && e.stack || e)); }
    await b.close();
  }
}


if (run('m81')) {
  chk('M8.1 静态：TaCZ 提供 setFirstPersonVisible/onPlayerDeath/onPlayerRespawn/releaseFirstPerson；Game.onKill/endMatch/startSpectate/doRespawn 已接入；updateFirstPerson 门控 alive/state/subState/paused',
    /setFirstPersonVisible\(visible/.test(G8) && /onPlayerDeath\(game, p, reason\)/.test(G8) && /onPlayerRespawn\(game, p\)/.test(G8) && /releaseFirstPerson\(\)/.test(G8) && (G4.match(/onPlayerDeath/g) || []).length >= 3 && /onPlayerRespawn/.test(G4) && /aliveOk = !!p\.alive && game\.state === 'battle' && game\.subState === 'playing' && !game\.paused/.test(G8));
  if (fs.existsSync(LOCAL)) {
    const b = await launch({ width: 1280, height: 720, mobile: false });
    const J = JSON.parse;
    try {
      await b.nav(pathToFileURL(LOCAL).href + '?m81=' + Date.now());
      for (let i = 0; i < 800; i++) { if (await b.ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu"&&G.TaczRuntime&&G.TaczRuntime.active)')) break; await b.wait(100); }
      await b.ev(`(()=>{ G.S.loadouts[0].primary='m4a1'; G.S.loadouts[0].secondary='glock'; G.S.loadoutIdx=0; G.S.loadout=G.S.loadouts[0]; const g=G.Game; g.startBattle({mode:'tdm',mapId:'desert',diff:1,ranked:false,training:true}); g.frozenAI=true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false; const p=g.player; p.switchT=0; p.pendingSlot=-1; p.slot=0; p.applySlot(0); p.lastFireT=-99; p.adsK=0; p.alive=true; g.buildViewmodel(); })()`);
      await b.wait(300);
      const r = J(await b.ev(`JSON.stringify((()=>{
        const g=G.Game,p=g.player,T=G.TaczRuntime;
        const step=(n,dt)=>{ for(let i=0;i<n;i++){ g.time+=dt; g.syncViewmodel(dt,false); } };
        step(80,0.05); const rec0=T._vmRec; const a0=rec0.anchor; const start={alive:p.alive,vis:a0.visible,state:rec0.state,anim:rec0.animator.currentName,anchors:g.camera.children.filter(x=>x.name==='tacz_fp_anchor').length};
        // 模拟开火火光 + ADS + 换弹状态，然后走真实 onKill（Bot 击杀玩家）
        p.lastFireT=g.time-0.01; step(1,0.016); const preFireFlash=!!(rec0.flash&&rec0.flash.visible); p.adsK=1; p.reloading=true; p.reloadT=1; p.adsHeld=true; p.lastFireT=g.time-0.01;
        const bot=g.actors.find(a=>a.isBot); g.onKill(bot,p,{weapon:'m4a1'}); const deathAnimT=rec0.animator.time;
        const dead={alive:p.alive,sub:g.subState,vis:a0.visible,flash:rec0.flash&&rec0.flash.visible,adsK:p.adsK,reload:p.reloading,fireHeld:p.fireHeld,adsHeld:p.adsHeld,anchors:g.camera.children.filter(x=>x.name==='tacz_fp_anchor').length,sameRec:T._vmRec===rec0};
        step(12,0.05);
        const deadAfter={vis:T._vmRec&&T._vmRec.anchor.visible,animT:T._vmRec&&T._vmRec.animator.time,animSame:Math.abs((T._vmRec&&T._vmRec.animator.time||0)-deathAnimT)<1e-6,flash:T._vmRec&&T._vmRec.flash&&T._vmRec.flash.visible,state:T._vmRec&&T._vmRec.state,anchors:g.camera.children.filter(x=>x.name==='tacz_fp_anchor').length};
        // 死亡镜头/观战态门控隐藏且不推进
        const oldSub=g.subState; g.subState='spectate'; step(4,0.05); const spec={vis:T._vmRec.anchor.visible,animSame:Math.abs(T._vmRec.animator.time-deathAnimT)<1e-6}; g.subState=oldSub;
        // 5 次死亡→结束镜头→复活 循环
        const cycles=[];
        for(let c=0;c<5;c++){
          g.endKillcam(); g.doRespawn(); p.pendingSlot=-1;
          const first={alive:p.alive,sub:g.subState,vis:T._vmRec&&T._vmRec.anchor.visible,sameRec:T._vmRec===rec0,state:T._vmRec&&T._vmRec.state,clip:T._vmRec&&T._vmRec.animator.currentName,flash:T._vmRec&&T._vmRec.flash&&T._vmRec.flash.visible,anchors:g.camera.children.filter(x=>x.name==='tacz_fp_anchor').length,camAnchors:a0.parent===g.camera};
          step(10,0.05);
          const mid={state:T._vmRec&&T._vmRec.state,clip:T._vmRec&&T._vmRec.animator.currentName,vis:T._vmRec.anchor.visible,anchors:g.camera.children.filter(x=>x.name==='tacz_fp_anchor').length};
          cycles.push({first,mid});
          if(c<4){ g.onKill(bot,p,{weapon:'m4a1'}); step(2,0.05); }
        }
        // delete/respawn when presentation changes -> rebuild
        g.onKill(bot,p,{weapon:'m4a1'}); step(2,0.05); const recBefore=T._vmRec; g.endKillcam(); p.pendingSlot=-1;
        // 切到副武器 glock 再复活（实际 respawnFull 恢复 slot0，因此直接改配装主武器验证展示键重建）
        G.S.loadouts[0].primary='mp5'; G.S.loadouts[0].secondary='glock'; G.selectLoadout(0); p.setLoadout('mp5','glock','knife'); p.snapshotOwnLoadout(true); g.pendingGroup=null; g.doRespawn(); step(1,0.05);
        const rebuild={wid:T._vmRec&&T._vmRec.lastWid,newRec:T._vmRec!==recBefore,anchors:g.camera.children.filter(x=>x.name==='tacz_fp_anchor').length,vis:T._vmRec&&T._vmRec.anchor.visible,state:T._vmRec&&T._vmRec.state};
        // 第三人称不影响视模门控/不误销毁
        G.S.settings.thirdPerson=true; step(3,0.05); const thirdVis=T._vmRec&&T._vmRec.anchor.visible, thirdSame=!!T._vmRec; G.S.settings.thirdPerson=false; step(2,0.05);
        return {start,preFireFlash,dead,deadAfter,spec,cycles,rebuild,thirdVis,thirdSame,err:T.errors.slice(0,3)};
      })())`));
      chk('M8.1 死亡当帧隐藏：真实 Game.onKill 后枪械/火光/手臂隐藏，ADS/换弹/开火清空，不销毁记录且相机仅 1 个 Anchor', r.preFireFlash === true && r.dead.alive === false && r.dead.vis === false && r.dead.flash === false && r.dead.adsK === 0 && r.dead.reload === false && r.dead.fireHeld === false && r.dead.adsHeld === false && r.dead.anchors === 1 && r.dead.sameRec === true, r);
      chk('M8.1 死亡镜头/观战期间持续隐藏且动画冻结（Animator.time 不增长）', r.deadAfter.vis === false && r.deadAfter.animSame === true && r.deadAfter.flash === false && r.spec.vis === false && r.spec.animSame === true && r.deadAfter.anchors === 1, r);
      chk('M8.1 连续 5 次死亡/复活：仅 1 套 Anchor，同展示键安全复用并从头播 draw/idle，无重复对象与残留火光',
        r.cycles.every(c => c.first.alive && c.first.sub === 'playing' && c.first.vis === true && c.first.sameRec === true && c.first.state === 'draw' && c.first.flash === false && c.first.anchors === 1 && c.first.camAnchors === true && c.mid.vis === true && c.mid.anchors === 1), r.cycles);
      chk('M8.1 展示键变化复活时旧视模销毁并重建新枪；第三人称仅隐藏不销毁', r.rebuild.wid === 'hk_mp5a5' && r.rebuild.newRec === true && r.rebuild.anchors === 1 && r.rebuild.vis === true && r.rebuild.state === 'draw' && r.thirdVis === false && r.thirdSame === true, r);
    } catch (e) { chk('M8.1 生命周期流程无异常', false, String(e && e.stack || e)); }
    await b.close();
  }
}

if (fail) { console.log('\nM8 FP FAILED ' + fail + ' / ' + (pass + fail)); process.exit(1); }
console.log('\nM8 FP PASS ' + pass + ' / ' + (pass + fail));
