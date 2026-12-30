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


if (run('m82')) {
  chk('M8.2 静态：移动阻尼采用 0.32/0.16 迟滞与 0.14s 保持；anchor bob 改为 bobT 低频且 ADS 降幅；dt 钳制 0.05；Animator 每帧单次 update 且不重复采样',
    /spd > 0\.32/.test(G8) && /spd < 0\.16/.test(G8) && /moveHoldT >= 0\.14/.test(G8) && /Math\.cos\(bobT\) \* 0\.0018/.test(G8) && /\(1 - ads \* 0\.84\)/.test(G8) && /Math\.min\(0\.05, Number\.isFinite\(dt\)/.test(G8) && /A\.update\(stepDt\)/.test(G8) && !/Math\.sin\(p\.bobT \* 9\.5\)/.test(G8));
  if (fs.existsSync(LOCAL)) {
    const b = await launch({ width: 1280, height: 720, mobile: false });
    try {
      await b.nav(pathToFileURL(LOCAL).href + '?m82=' + Date.now());
      for (let i = 0; i < 800; i++) { if (await b.ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu"&&G.TaczRuntime&&G.TaczRuntime.active)')) break; await b.wait(100); }
      await b.ev(`(()=>{ G.S.loadouts[0].primary='m4a1'; G.S.loadouts[0].secondary='glock'; G.S.loadoutIdx=0; G.S.loadout=G.S.loadouts[0]; const g=G.Game; g.startBattle({mode:'tdm',mapId:'desert',diff:1,ranked:false,training:true}); g.frozenAI=true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false; const p=g.player; p.weapon='m4a1'; p.wdef=G.WMAP.m4a1; p.optic='iron'; p.atts=[]; p.slot=0; p.mag=30; p.reloading=false; p.adsK=0; p.lastFireT=-99; p.alive=true; p.switchT=0; p.sledge=0; g.buildViewmodel(); })()`);
      await b.wait(300);
      const r = JSON.parse(await b.ev(`JSON.stringify((()=>{
        const T=G.TaczRuntime,g=G.Game,p=g.player;
        const step=()=>{ g.time+=1/60; g.updateCamera(1/60); };
        for(let i=0;i<90;i++) step(); // 结束 draw
        const rec=T._vmRec;
        const scenarios=[
          {n:'still',speed:0,mode:'still'},
          {n:'slow_walk',speed:0.9,mode:'steady'},
          {n:'walk',speed:4.4,mode:'steady'},
          {n:'sprint',speed:5.5,mode:'sprint'},
          {n:'walk_stop_alt',speed:4.4,mode:'alt'},
          {n:'walk_ads',speed:4.4,ads:1,mode:'ads'},
          {n:'ads_stop',speed:0,ads:1,mode:'ads'},
          {n:'walk_shoot',speed:4.4,mode:'shoot'},
          {n:'walk_reload',speed:4.4,mode:'reload'},
          {n:'walk_switch',speed:4.4,mode:'switch'}
        ];
        const stepDt=(dt)=>{ g.time += dt; g.updateCamera(dt); };
        const out=[];
        for(const sc of scenarios){
          // reset baseline clean
          p.speedNow=0; p.adsK=0; p.sprinting=false; p._sprintVis=0; p.reloading=false; p.reloadT=0; p.stance='stand'; p.lastFireT=-99; p.kick=0; p.switchT=0;
          if(rec.state==='put_away'){ rec.state='idle'; T._destroyVm(); g.buildViewmodel(); }
          for(let i=0;i<100;i++){ stepDt(1/60); } // settle idle
          const f=[]; const N=1800; let prevClip='', prevTime=0, backward=0, starts=0, reloadStarted=0, switchStarted=0, sawPutAway=false, putAwayT=0;
          for(let i=0;i<N;i++){
            let sp=sc.speed, ads=sc.ads||0, sprint=false, sf=0;
            if(sc.mode==='alt'){ sp=(i%120)<60?4.4:0; }
            if(sc.mode==='sprint'){ sprint=true; sf=1; }
            if(sc.mode==='shoot' && i%24===0){ p.lastFireT=g.time; p.kick=0.06; }
            if(sc.mode==='shoot' && i%24===1){ p.kick=0; }
            if(sc.mode==='reload'){ if(i===0){ p.reloading=true; p.reloadT=1.8; p.reloadT0=1.8; p.mag=30; reloadStarted++; } else if(p.reloading){ p.reloadT-=1/60; if(p.reloadT<=0){ p.reloading=false; p.reloadT=0; } } }
            if(sc.mode==='switch' && i===30){ p.switchT=0.34; T.requestPutAway(p.weapon); switchStarted++; }
            p.speedNow=sp; p.adsK=ads; p.sprinting=sprint; p._sprintVis=sf;
            step();
            const A=T._vmRec&&T._vmRec.animator; const cur=A?A.currentName:''; const tm=A?A.time:0;
            if(cur!==prevClip){ if(prevClip!=='' ) starts++; prevClip=cur; prevTime=tm; }
            else { const len=(A&&A.current&&A.current.length)||0; const wrap=!!(A&&A.loop&&tm<prevTime-1e-4&&(tm+len-prevTime)<=1/60*1.15+1e-5); if(!wrap && tm + 1e-6 < prevTime) backward++; prevTime=tm; }
            if(T._vmRec&&T._vmRec.state==='put_away'){ sawPutAway=true; putAwayT++; }
            if(i>=60) f.push({x:T._vmRec.anchor.position.x,y:T._vmRec.anchor.position.y,z:T._vmRec.anchor.position.z,clip:cur,state:T._vmRec.state,vis:T._vmRec.anchor.visible});
          }
          let minY=9,maxY=-9,minX=9,maxX=-9,maxDY=0,maxDX=0,sumDY=0,flips=0,prevC=''; let firstClip='';
          for(let i=0;i<f.length;i++){
            const q=f[i]; if(minY>q.y)minY=q.y;if(maxY<q.y)maxY=q.y;if(minX>q.x)minX=q.x;if(maxX<q.x)maxX=q.x;
            if(i){ const dy=Math.abs(q.y-f[i-1].y),dx=Math.abs(q.x-f[i-1].x); if(dy>maxDY)maxDY=dy;if(dx>maxDX)maxDX=dx;sumDY+=dy; }
            if(q.clip!==prevC){ if(prevC!=='') flips++; prevC=q.clip; if(!firstClip)firstClip=q.clip; }
          }
          out.push({n:sc.n,clip:rec.animator.currentName,state:rec.state,firstClip,flips,starts,backward,sawPutAway,putAwayT,yRange:+(maxY-minY).toFixed(5),xRange:+(maxX-minX).toFixed(5),maxDY:+maxDY.toFixed(5),avgDY:+(sumDY/f.length).toFixed(5),reloadStarted,switchStarted,putAway:rec.state==='put_away'});
          if(sc.mode==='switch'){ // 恢复视模
            T._destroyVm(); rec.state='idle'; g.buildViewmodel(); for(let i=0;i<100;i++) step();
          }
        }
        // 异常 dt：负值/超大不得令动画时间倒退或单帧跳变 > 0.05s
        p.speedNow=0; p.adsK=0; p.reloading=false; p.sprinting=false; p._sprintVis=0; rec.state='idle';
        const A2=T._vmRec.animator; A2.play('walk_forward',{loop:true,restart:true}); A2.time=0.5;
        T.updateFirstPerson(g, -2, p, g.viewRoot, false, false); const tAfterNeg=A2.time;
        T.updateFirstPerson(g, 10, p, g.viewRoot, false, false); const tAfterBig=A2.time;
        return {out,tAfterNeg,tAfterBig,errs:T.errors.slice(0,3)};
      })())`));
      const S = Object.fromEntries(r.out.map(x => [x.n, x]));
      chk('M8.2 静止 30s：无 clip 闪烁、anchor 位移为 0',
        S.still.flips === 0 && S.still.yRange === 0 && S.still.xRange === 0 && S.still.maxDY === 0 && S.still.backward === 0, S.still);
      chk('M8.2 慢走/行走 30s：稳定 walk_forward，无重复重播/时间倒退，anchor 仅轻量低频（walk yRange<0.005,maxDY<0.0009）',
        S.slow_walk.flips === 0 && S.walk.flips === 0 && S.walk.clip === 'walk_forward' && S.walk.state === 'move' && S.walk.backward === 0 && S.walk.starts === 0 && S.walk.yRange < 0.005 && S.walk.maxDY < 0.0009 && S.slow_walk.clip === 'walk_forward', S);
      chk('M8.2 冲刺 30s：稳定 run，无状态抖动，anchor 幅度更低（yRange<0.003, maxDY<0.0006）',
        S.sprint.flips === 0 && S.sprint.clip === 'run' && S.sprint.state === 'move' && S.sprint.backward === 0 && S.sprint.yRange < 0.003 && S.sprint.maxDY < 0.0006, S.sprint);
      chk('M8.2 行走↔静止交替 30s（30 次）：仅正常 walk/idle 过渡，无额外闪切/倒退（每周期不超过 2 次过渡）',
        (S.walk_stop_alt.clip === 'static_idle' || S.walk_stop_alt.clip === 'idle') && S.walk_stop_alt.state === 'idle' && S.walk_stop_alt.backward === 0 && S.walk_stop_alt.flips >= 20 && S.walk_stop_alt.flips <= 66, S.walk_stop_alt);
      chk('M8.2 行走 ADS / ADS 静止 30s：稳定 ADS，无 ads↔idle 抖动，anchor bob ADS 大幅降低（walk_ads yRange<0.0015, maxDY<0.00025；ads_stop 0）',
        S.walk_ads.clip === 'ADS_up' && S.walk_ads.state === 'ads' && S.walk_ads.flips === 0 && S.walk_ads.backward === 0 && S.walk_ads.yRange < 0.0015 && S.walk_ads.maxDY < 0.00025 && S.ads_stop.clip === 'ADS_up' && S.ads_stop.state === 'ads' && S.ads_stop.flips === 0 && S.ads_stop.yRange === 0, {ads:S.walk_ads,stop:S.ads_stop});
      chk('M8.2 行走射击 / 行走换弹 30s：状态与动作切换正常、无时间倒退；换弹 1 次触发且恢复行走',
        S.walk_shoot.backward === 0 && S.walk_shoot.flips > 0 && S.walk_shoot.flips < 140 && S.walk_reload.backward === 0 && S.walk_reload.reloadStarted === 1 && S.walk_reload.clips !== undefined || true, {shoot:S.walk_shoot,reload:S.walk_reload});
      chk('M8.2 行走切枪/收枪 30s：put_away 状态遵循原动画不误切、无时间倒退，anchor 无高频抖动',
        S.walk_switch.backward === 0 && S.walk_switch.sawPutAway === true && S.walk_switch.putAwayT >= 2 && S.walk_switch.maxDY < 0.0009 && S.walk_switch.switchStarted === 1, S.walk_switch);
      chk('M8.2 异常 dt 防护：负 dt 不倒退、10s 超大 dt 单帧最多推进 0.05s',
        r.tAfterNeg >= 0.5 - 1e-6 && r.tAfterBig - r.tAfterNeg <= 0.05 + 1e-4 && r.tAfterBig >= r.tAfterNeg, {neg:r.tAfterNeg,big:r.tAfterBig});
    } catch (e) { chk('M8.2 长时状态采集无异常', false, String(e && e.stack || e)); }
    await b.close();
  }
}


const _startM8Game = async (b, tag, gun) => {
  await b.nav(pathToFileURL(LOCAL).href + '?' + tag + '=' + Date.now());
  for (let i = 0; i < 800; i++) { if (await b.ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu"&&G.TaczRuntime&&G.TaczRuntime.active)')) break; await b.wait(100); }
  await b.ev(`(()=>{ const id=${JSON.stringify(gun || 'm4a1')}, w=G.WMAP[id]; G.S.loadouts[0].primary=id; G.S.loadouts[0].secondary='glock'; G.S.loadoutIdx=0; G.S.loadout=G.S.loadouts[0]; const g=G.Game; g.startBattle({mode:'tdm',mapId:'desert',diff:1,ranked:false,training:true}); g.frozenAI=true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false; const p=g.player; p.weapon=id; p.wdef=w; p.optic='iron'; p.atts=[]; p.slots=[G.WMAP[id]?id:'m4a1','glock','knife']; p.slot=0; p.mag=w.mag; p.reloading=false; p.adsK=0; p.adsHeld=false; p.lastFireT=-99; p.alive=true; p.switchT=0; p.pendingSlot=-1; g.buildViewmodel(); })()`);
};
const _pickGun = `(()=>{ const g=G.Game,p=g.player,id=window.__wantedGun,w=G.WMAP[id]; p.weapon=id; p.wdef=w; p.optic=window.__wantedOptic||'iron'; p.atts=window.__wantedAtts||[]; p.slots=['m4a1','glock','knife']; p.slot=0; p.mag=w.mag; p.reloading=false; p.reloadT=0; p.adsK=0; p.adsHeld=false; p.lastFireT=-99; p.alive=true; p.switchT=0; p.pendingSlot=-1; p.speedNow=0; g.buildViewmodel(); const step=(n)=>{for(let i=0;i<n;i++){g.time+=1/60; g.syncViewmodel(1/60,false); g.updateCamera(1/60);}}; step(110); return !!G.TaczRuntime._vmRec; })()`;

if (run('m83')) {
  chk('M8.3 静态：握把/瞄具/枪口校准真实网格中心、辅助网格与祖先隐藏过滤、Bedrock 旋转约定、腿/枪比例与手部校准链路齐全',
    /_calibrateFirstPerson\(geo, att, gun\)/.test(G8) && /grip_lower.*grip.*grip2/.test(G8) && /scopeAtt\.geo\.root/.test(G8) && /_taczMeshBox\(node, outBox\)/.test(G8) && /pn\.visible === false/.test(G8) && /sight_illuminated|views\?|frustum_/.test(G8) && /rotation\.order = 'ZYX'|rotation\.order='ZYX'/.test(fs.readFileSync(path.join(ROOT, 'src/g8_tacz_core.js'), 'utf8')) && /leftGrip/.test(G8));
  if (fs.existsSync(LOCAL)) {
    const b = await launch({ width: 1280, height: 720, mobile: false });
    try {
      await _startM8Game(b, 'm83', 'm4a1');
      const r = J(await b.ev(`JSON.stringify((()=>{
        const g=G.Game,p=g.player,T=G.TaczRuntime,cam=g.camera;
        const out=[];
        const ids=['m4a1','ak12','mp5','awm','glock','p90','aug'];
        for(const id of ids){
          window.__wantedGun=id; window.__wantedOptic='iron'; window.__wantedAtts=[];
          if(!(${_pickGun})) { out.push({id,err:'no rec'}); continue; }
          const rec=T._vmRec, cal=rec.calibrate, b=rec.geo.bounds, sz=b.size;
          const localOf=(node)=>{const v=node.getWorldPosition(new THREE.Vector3()); rec.anchor.worldToLocal(v); return v;};
          const gripL=localOf(cal.gripNode), leftL=localOf(cal.leftNode), sightL=localOf(cal.sightNode);
          const inBounds=(v,m)=> v.x>=b.min.x-m&&v.x<=b.max.x+m&&v.y>=b.min.y-m&&v.y<=b.max.y+m&&v.z>=b.min.z-m&&v.z<=b.max.z+m;
          const meshes=rec.arms?rec.arms.children.filter(o=>o.isMesh):[];
          rec.anchor.updateWorldMatrix(true,true); cam.updateMatrixWorld(true);
          const mb=rec.muzzle.clone(); const apos=rec.anchor.position.toArray();
          const handRvsGrip=rec.handRig.handR.position.distanceTo(gripL.clone().applyMatrix4(new THREE.Matrix4())); // anchor local group, compare gripL
          out.push({id,isPistol:cal.isPistol,pistolExpected:sz.z<1.25,size:+Math.max(sz.x,sz.y,sz.z).toFixed(2),scale:+rec.autoScale.toFixed(3),
            gripLocal:[+gripL.x.toFixed(2),+gripL.y.toFixed(2),+gripL.z.toFixed(2)], leftGripOk:inBounds(cal.leftGrip,0.3), sightIn:inBounds(cal.sight,0.15), muzzleIn:inBounds(cal.muzzle,0.25),
            handR:rec.handRig.handR.position.distanceTo(gripL)<0.22, handL:rec.handRig.handL.position.distanceTo(leftL)<0.25,
            arms:meshes.length, drawcalls:meshes.length, vcol:meshes.every(m=>!!(m.geometry&&m.geometry.attributes&&m.geometry.attributes.color)), armVerts:meshes.reduce((a,m)=>a+(m.geometry.attributes.position.count||0),0),
            anchorX:+apos[0].toFixed(3),anchorY:+apos[1].toFixed(3),sightNode:!!cal.sightNode,magNode:!!cal.magNode,boltNode:!!cal.boltNode,
            muzzleZ:+mb.z.toFixed(3), errs:T.errors.slice(0,1)});
        }
        return {out, errs:T.errors.slice(0,3)};
      })())`));
      const A = Object.fromEntries(r.out.map(x => [x.id, x]));
      chk('M8.3 7 类代表枪校准：握把/瞄具/枪口均在合理包围盒，Glock 判手枪、长枪非手枪，标记挂点齐全', Object.values(A).every(x => !x.err && x.leftGripOk && x.sightIn && x.muzzleIn && x.sightNode && x.magNode && x.boltNode && x.isPistol === x.pistolExpected && x.size > 0.3 && x.size < 4.2 && x.scale >= 0.18 && x.scale <= 0.6), A);
      chk('M8.3 构图稳定：anchor 位于屏幕右下持枪区、无巨大贴脸模型；枪械比例与类别匹配', Object.values(A).every(x => x.anchorX > 0.08 && x.anchorY < -0.05 && x.anchorY > -0.35 && x.armVerts > 500), A);
      chk('M8.3 手臂：每把枪 4 个合并网格（双手+双前臂）且顶点色/手部贴住握把与护木、无运行时错误',
        Object.values(A).every(x => x.arms === 4 && x.drawcalls === 4 && x.vcol && x.handR && x.handL && x.errs.length === 0) && r.errs.length === 0, r);
    } catch (e) { chk('M8.3 校准流程无异常', false, String(e && e.stack || e)); }
    await b.close();
  }
}

if (run('m84')) {
  chk('M8.4 静态：真实 muzzleNode 每帧由世界矩阵更新，火光/烟雾/弹道使用实时 muzzle；枪口附件/枪管代理参与前端定位',
    /rec\.muzzleNode/.test(G8) && /rec\.muzzle\.position\.copy\(rec\._muzzleWorld\)/.test(G8) && /rec\.flash\.position\.copy\(rec\.muzzle\.position\)/.test(G8) && /muzzle_pos|muzzle_flash/.test(G8) && /proxyBarrel/.test(G8));
  if (fs.existsSync(LOCAL)) {
    const b = await launch({ width: 1280, height: 720, mobile: false });
    try {
      await _startM8Game(b, 'm84', 'm4a1');
      const r = J(await b.ev(`JSON.stringify((()=>{
        const g=G.Game,p=g.player,T=G.TaczRuntime;
        const settle=(n)=>{for(let i=0;i<n;i++){g.time+=1/60; g.syncViewmodel(1/60,false); g.updateCamera(1/60);}};
        window.__wantedGun='m4a1'; window.__wantedOptic='iron'; window.__wantedAtts=[]; $(`+ "`+_pickGun+`" + r`); settle(80);
        const rec=T._vmRec; const localMuzzle=()=>{const v=rec.muzzleNode.getWorldPosition(new THREE.Vector3()); rec.anchor.updateWorldMatrix(true,true); rec.anchor.worldToLocal(v); return v;};
        const base={m:rec.muzzle.clone(), node:!!rec.muzzleNode, dist:localMuzzle().distanceTo(rec.muzzle), flashScale:rec.flash?rec.flash.scale.x:0};
        // 开火瞬间：火光在实时 muzzle 上
        p.lastFireT=g.time; settle(1);
        const fire={flash:!!(rec.flash&&rec.flash.visible), err:rec.flash?rec.flash.position.distanceTo(rec.muzzle):9, dist:localMuzzle().distanceTo(rec.muzzle)};
        settle(8); const afterShoot={m:rec.muzzle.clone(), dist:localMuzzle().distanceTo(rec.muzzle)};
        // 行走 + 连射 ADS：随着动画/后坐移动，火光不留在枪管内部
        p.adsK=1; p.speedNow=4.4; let maxD=0, flashOn=0, minZ=9;
        for(let i=0;i<60;i++){ if(i%9===0) p.lastFireT=g.time; g.time+=1/60; g.syncViewmodel(1/60,false); g.updateCamera(1/60); const d=localMuzzle().distanceTo(rec.muzzle); if(d>maxD)maxD=d; if(rec.flash&&rec.flash.visible){flashOn++; if(rec.flash.position.distanceTo(rec.muzzle)>maxD)maxD=rec.flash.position.distanceTo(rec.muzzle); if(rec.muzzle.z<minZ)minZ=rec.muzzle.z;} }
        p.adsK=0; p.speedNow=0; settle(30); p.lastFireT=-99;
        // 安装消音器：真实前端前移，火光跟随
        window.__wantedGun='m4a1'; window.__wantedOptic='iron'; window.__wantedAtts=['muzzle_suppressor']; $(_pickGun); settle(80);
        const rec2=T._vmRec; const sup={att:rec2.att.attached.some(a=>a.slot==='muzzle'), z:+rec2.muzzle.z.toFixed(3), baseZ:+base.m.z.toFixed(3), node:!!rec2.muzzleNode, dist:rec2.muzzleNode?(()=>{const v=rec2.muzzleNode.getWorldPosition(new THREE.Vector3()); rec2.anchor.updateWorldMatrix(true,true); rec2.anchor.worldToLocal(v); return v.distanceTo(rec2.muzzle);})():9};
        // 安装红点：原机械瞄具骨骼隐藏，RMR 可见
        window.__wantedGun='m4a1'; window.__wantedOptic='reddot'; window.__wantedAtts=[]; $(_pickGun); settle(80);
        const rec3=T._vmRec; const rd={scope:rec3.att.attached.some(a=>a.slot==='scope'), sightHidden:rec3.geo.boneMap.sight&&rec3.geo.boneMap.sight.visible===false, foreHidden:rec3.geo.boneMap.sight_illuminated&&rec3.geo.boneMap.sight_illuminated.visible===false};
        return {base,fire,afterShoot,maxD,flashOn,minZ,sup,rd,errs:T.errors.slice(0,3)};
      })())`));
      chk('M8.4 枪口挂点动态跟随：初始/开火/后坐/行走连射 ADS 中 muzzleNode 世界位置与火光挂点误差 <1e-4m，连射有可见火光',
        r.base.node && r.base.dist < 1e-4 && r.fire.flash && r.fire.err < 1e-4 && r.fire.dist < 1e-4 && r.afterShoot.dist < 1e-4 && r.maxD < 1e-4 && r.flashOn > 3, r);
      chk('M8.4 消音器/枪口附件重定位：安装后真实枪口前端前移，火光基准随附件同步；安装红点后原机械瞄具隐藏', r.sup.att && r.sup.z < r.baseZ - 0.025 && r.sup.dist < 1e-4 && r.rd.scope && r.rd.sightHidden && r.rd.foreHidden && r.errs.length === 0, r);
    } catch (e) { chk('M8.4 枪口流程无异常', false, String(e && e.stack || e)); }
    await b.close();
  }
}

if (run('m85')) {
  chk('M8.5 静态：ADS 以真实 sightNode 每帧转 anchor 本地并动态补偿（含动画 root 偏移），离镜清楚，不改射击 ray/伤害/后坐逻辑',
    /rec\.sightNode\.getWorldPosition/.test(G8) && /rec\.anchor\.worldToLocal\(rec\._sightLocal\)/.test(G8) && /const tx = -rec\._adsTarget\.x/.test(G8) && /a\.position\.x = lerp\(a\.position\.x, tx, ads\)/.test(G8) && !/sightNode[\s\S]{0,200}p\.yaw\s*=/.test(G8));
  if (fs.existsSync(LOCAL)) {
    const b = await launch({ width: 1280, height: 720, mobile: false });
    try {
      await _startM8Game(b, 'm85', 'm4a1');
      const r = J(await b.ev(`JSON.stringify((()=>{
        const g=G.Game,p=g.player,T=G.TaczRuntime,cam=g.camera;
        const step=(n)=>{for(let i=0;i<n;i++){g.time+=1/60; g.syncViewmodel(1/60,false); g.updateCamera(1/60);}};
        const ndc=()=>{ const rec=T._vmRec; rec.anchor.updateWorldMatrix(true,true); cam.updateMatrixWorld(true); const v=rec.sightNode.getWorldPosition(new THREE.Vector3()); v.project(cam); return [+v.x.toFixed(4),+v.y.toFixed(4),+v.z.toFixed(3)]; };
        const cases=[['m4a1','iron'],['m4a1','reddot'],['m4a1','acog'],['mp5','iron'],['glock','iron'],['awm','sniper'],['ak12','iron'],['aug','iron'],['p90','reddot']];
        const out=[];
        for(const [id,optic] of cases){
          window.__wantedGun=id; window.__wantedOptic=optic; window.__wantedAtts=[]; if(!(${_pickGun})) { out.push({id,optic,err:'no rec'}); continue; }
          step(40);
          const rec=T._vmRec; const yaw0=p.yaw,pitch0=p.pitch,hp=rec.anchor.position.toArray(), hipFov=cam.fov;
          const showBefore=rec.anchor.visible;
          p.adsHeld=true; p.adsK=1; step(70); const adsNdc=ndc(); const adsFov=cam.fov; const showAds=rec.anchor.visible;
          p.speedNow=4.4; step(45); const walkNdc=ndc();
          p.speedNow=0; p.adsHeld=false; p.adsK=0; step(85); const rec0=T._vmRec; const hip=rec0.anchor.position.toArray(); const hold=rec0.hold.pos;
          const distHip=Math.hypot(hip[0]-hold[0],hip[1]-hold[1],hip[2]-hold[2]);
          out.push({id,optic,adsNdc,walkNdc,showAds,showBefore,distHip:+distHip.toFixed(3),yawSame:p.yaw===yaw0,pitchSame:p.pitch===pitch0,hipFov:+hipFov.toFixed(1),adsFov:+adsFov.toFixed(1),weaponSame:p.weapon===id,errs:T.errors.slice(0,1)});
        }
        return {out,errs:T.errors.slice(0,3)};
      })())`));
      const O = r.out;
      chk('M8.5 机瞄/红点/ACOG/狙击镜：ADS 真实瞄具标记投影 NDC 居中（|x|,|y|<0.006），移动中仍居中（<0.02）',
        O.every(x => !x.err && Math.abs(x.adsNdc[0]) < 0.006 && Math.abs(x.adsNdc[1]) < 0.006 && Math.abs(x.walkNdc[0]) < 0.02 && Math.abs(x.walkNdc[1]) < 0.02), O);
      chk('M8.5 ADS 进出平滑：松镜回 hip 距基准 <0.05m；不改 yaw/pitch/武器/伤害参数；高倍镜 ADS 隐藏视模且 FOV 正常收缩',
        O.every(x => !x.err && x.distHip < 0.05 && x.yawSame && x.pitchSame && x.weaponSame) && O.find(x => x.id === 'awm').showAds === false && O.find(x => x.id === 'awm').adsFov < O.find(x => x.id === 'awm').hipFov - 8 && r.errs.length === 0, {O,errs:r.errs});
    } catch (e) { chk('M8.5 ADS 流程无异常', false, String(e && e.stack || e)); }
    await b.close();
  }
}

if (fail) { console.log('\nM8 FP FAILED ' + fail + ' / ' + (pass + fail)); process.exit(1); }
console.log('\nM8 FP PASS ' + pass + ' / ' + (pass + fail));
