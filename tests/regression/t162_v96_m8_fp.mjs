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
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info).slice(0, 1400))); if (ok) pass++; else { fail++; fails.push(n); } };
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

if (fail) { console.log('\nM8 FP FAILED ' + fail + ' / ' + (pass + fail)); process.exit(1); }
console.log('\nM8 FP PASS ' + pass + ' / ' + (pass + fail));
