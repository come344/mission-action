// 第 69 批验收：手机端降温省电（省电模式默认开启：60 帧上限 / 渲染精度 1.0× / 精简后处理 / 镜头画布降采样+静止不重绘 / 大厅 3D 30 帧 / 切后台暂停）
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

// ============ 桌面端：不受手机省电模式影响 ============
const d = await launch({ width: 1280, height: 680 });
const dev = d.ev;
try {
  await dev(`localStorage.removeItem('cod_save_v1');`).catch(() => {});
  await d.nav(url);
  for (let i = 0; i < 160; i++) { if (await dev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await d.wait(100); }
  const d1 = J(await dev(`JSON.stringify((()=>{
    const g=G.Game,st=G.S.settings,out={};
    out.isTouch=g.isTouch; out.ps=st.powerSave; out.psOn=g.powerSaveOn(); out.ms=g.fpsCapMs(); out.cap=st.fpsCap;
    G.UI.openSettings(); const txt=document.getElementById('modalBody').innerText;
    out.hasRow=txt.includes('手机省电模式'); out.hasBot=txt.includes('人机'); out.btns=document.querySelectorAll('#modalBody [data-act="setOpt"][data-val="powerSave"]').length;
    G.UI.closeModal(); return out;
  })())`));
  chk('桌面端：省电开关默认值存在但不生效（powerSaveOn=false，帧数仍为无限帧），设置面板不显示手机省电项且无「人机」字样', d1.isTouch === false && d1.ps === true && d1.psOn === false && d1.ms === 0 && d1.cap === 'unlimited' && d1.hasRow === false && d1.btns === 0 && !d1.hasBot, d1);
  chk('桌面端全程无脚本错误', d.errors.length === 0, d.errors.slice(0, 3));
} catch (e) { console.log('  FATAL desktop: ' + (e && e.stack || e)); fail++; fails.push('desktop fatal'); }
try { await d.close(); } catch (_) { }

// ============ 手机端 844×390 ============
const m = await launch({ width: 844, height: 390, mobile: true });
const ev = m.ev;
try {
  await ev(`localStorage.removeItem('cod_save_v1');`).catch(() => {});
  await m.nav(url);
  for (let i = 0; i < 160; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await m.wait(100); }
  await ev(`(()=>{ window.__dpr0 = window.devicePixelRatio; try { Object.defineProperty(window,'devicePixelRatio',{value:3,configurable:true}); } catch(e){} })()`);

  // M1 默认省电与帧数上限
  const m1 = J(await ev(`JSON.stringify((()=>{
    const g=G.Game,st=G.S.settings,out={};
    out.isTouch=g.isTouch; out.ps=st.powerSave; out.psOn=g.powerSaveOn(); out.setCap=st.fpsCap;
    out.msUnl=+g.fpsCapMs().toFixed(3);
    st.fpsCap='30'; out.ms30=+g.fpsCapMs().toFixed(3);
    st.fpsCap='90'; out.ms90=+g.fpsCapMs().toFixed(3);
    st.fpsCap='60'; out.ms60=+g.fpsCapMs().toFixed(3);
    st.fpsCap='unlimited'; g._nextFrameT=null;
    G.UI.openSettings();
    const body=document.getElementById('modalBody');
    const bs=[...body.querySelectorAll('[data-act="setOpt"][data-val="powerSave"]')];
    out.btnN=bs.length; out.on=bs.filter(x=>x.classList.contains('on')).map(x=>x.textContent.trim()).join(',');
    bs[0].scrollIntoView({block:'center'});
    const rr=bs[0].closest('.setRow').getBoundingClientRect();
    out.rowVisible=rr.top>=0&&rr.bottom<=innerHeight; out.hasNote=body.innerText.includes('渲染精度上限降至')&&body.innerText.includes('60 帧'); out.hasBot=body.innerText.includes('人机');
    return out;
  })())`));
  await m.shot(DIR + 't119_mobile_powersave_settings.png');
  chk('手机端默认开启省电模式：设置仍为「无限帧」，但实际帧间隔强制 ≤ 60 帧（16.67ms）；选 30 帧更省电、60/90/无限帧均按 60 封顶', m1.isTouch === true && m1.ps === true && m1.psOn === true && m1.setCap === 'unlimited' && Math.abs(m1.msUnl - 16.667) < 0.05 && Math.abs(m1.ms30 - 33.333) < 0.05 && Math.abs(m1.ms60 - 16.667) < 0.05 && Math.abs(m1.ms90 - 16.667) < 0.05, m1);
  chk('手机端设置面板显示「手机省电模式」开关与说明（默认高亮开启、完整可见），无「人机」字样', m1.btnN === 2 && m1.on === '开启' && m1.rowVisible && m1.hasNote && !m1.hasBot, m1);

  // 进入战斗后关闭设置弹窗
  await ev(`(()=>{ G.UI.closeModal(); const g=G.Game; g.startBattle({mode:'tdm',mapId:'desert',diff:1,ranked:false,training:false}); g.subState='playing'; g.countdown=0; g.playerLocked=false; g.frozenAI=true; if(g.player) g.player.spawnProtect=0; g._perf.scale=1; g.applyDpr(); })()`);
  await m.wait(500);

  // M2 渲染精度（省电 1.0× vs 关闭 1.4×）+ 后处理精简
  const m2 = J(await ev(`JSON.stringify((()=>{
    const g=G.Game,p=g.player,out={}; const u=g.fxMat.uniforms;
    g.state='battle'; g._perf.scale=1; g.applyDpr();
    out.on={base:+g.baseDpr.toFixed(2),pr:+g.renderer.getPixelRatio().toFixed(3),now:+g._dprNow.toFixed(3),dbuf:(()=>{const v=new THREE.Vector2();g.renderer.getDrawingBufferSize(v);return [v.x,v.y];})(),sh:u.uSharpen.value,bl:u.uBloom.value,gr:u.uGrain.value,vig:+u.uVignette.value.toFixed(3),sat:+u.uGrade.value.x.toFixed(2),fx:g.fxSupported};
    // 关闭省电：恢复 1.4× 精度与泛光/锐化/颗粒
    G.S.settings.powerSave=false; g.refreshGfx(); g._perf.scale=1; g.applyDpr();
    out.off={base:+g.baseDpr.toFixed(2),pr:+g.renderer.getPixelRatio().toFixed(3),dbuf:(()=>{const v=new THREE.Vector2();g.renderer.getDrawingBufferSize(v);return [v.x,v.y];})(),sh:+u.uSharpen.value.toFixed(2),bl:+u.uBloom.value.toFixed(2),gr:+u.uGrain.value.toFixed(3),vig:+u.uVignette.value.toFixed(2),sat:+u.uGrade.value.x.toFixed(2)};
    // 恢复省电
    G.S.settings.powerSave=true; g.refreshGfx(); g._perf.scale=1; g.applyDpr();
    out.back={base:+g.baseDpr.toFixed(2),pr:+g.renderer.getPixelRatio().toFixed(3),sh:u.uSharpen.value,bl:u.uBloom.value};
    return out;
  })())`));
  chk('省电模式渲染精度：3× DPR 手机在战斗中像素比上限压到 1.0×（关闭省电恢复 1.4×），绘制缓冲像素约减少 49%', m2.on.base === 1 && Math.abs(m2.on.pr - 1.0) < 0.01 && m2.on.dbuf[0] === 844 && m2.on.dbuf[1] === 390 && m2.off.base === 1.4 && Math.abs(m2.off.pr - 1.4) < 0.01 && Math.abs(m2.off.dbuf[0] - 844 * 1.4) <= 1 && Math.abs(m2.off.dbuf[1] - 390 * 1.4) <= 1 && m2.back.base === 1 && Math.abs(m2.back.pr - 1.0) < 0.01, m2);
  chk('省电模式后处理精简：保留 FXAA 与轻调色，锐化/泛光/颗粒归零、暗角 ≤0.05；关闭省电后恢复均衡档 0.08/0.06/0.002', m2.on.fx === true && m2.on.sh === 0 && m2.on.bl === 0 && m2.on.gr === 0 && m2.on.vig <= 0.05 && Math.abs(m2.on.sat - 1.06) < 0.011 && Math.abs(m2.off.sh - 0.08) < 0.011 && Math.abs(m2.off.bl - 0.06) < 0.011 && Math.abs(m2.off.gr - 0.002) < 0.001 && m2.back.sh === 0 && m2.back.bl === 0, m2);

  // M3 动态分辨率更早降档且可降到 0.42×
  const m3 = J(await ev(`JSON.stringify((()=>{
    const g=G.Game,out={}; G.S.settings.res='auto'; g._perf={scale:1,ema:30,acc:0,cool:0,good:0,lodK:1};
    for(let i=0;i<130;i++){ g.perfTick(0.03); }
    out.psOn={scale:+g._perf.scale.toFixed(3)}; out.pr=+g.renderer.getPixelRatio().toFixed(3);
    // 低到 0.42× 不再继续下降
    g._perf={scale:0.42,ema:40,acc:0.79,cool:0,good:0,lodK:1}; g.perfTick(0.02);
    out.floor=+g._perf.scale.toFixed(3);
    // 关闭省电：相同约 30ms 帧（cap 60 → 旧阈值 downAt=32ms）不会降档
    G.S.settings.powerSave=false; g.refreshGfx(); g._perf={scale:0.5,ema:30,acc:0.79,cool:0,good:0,lodK:1}; g.perfTick(0.03);
    out.offScale=+g._perf.scale.toFixed(3); out.offFloorTest=0.5;
    G.S.settings.powerSave=true; g.refreshGfx(); g._perf={scale:1,ema:16.7,acc:0,cool:0,good:0,lodK:1}; g.applyDpr();
    return out;
  })())`));
  chk('手机省电动态分辨率：帧时约 30ms 时主动降档到 0.82× 以下、最低保留 0.42× 清晰底线；关闭省电后旧阈值不变', m3.psOn.scale <= 0.82 && m3.psOn.scale >= 0.42 && m3.floor === 0.42 && m3.offScale === 0.5, m3);

  // M4 镜头 2D 画布：省电降采样 + 静止脏镜只画一次
  const m4 = J(await ev(`JSON.stringify((()=>{
    const g=G.Game,p=g.player,out={}; const ctx=g.lensCtx;
    const W=g.vw,H=g.vh; g._lensFlash=0; g._lensIdle=false; g._lensIdleA=-1; g._sunOccT=-99; g._sunOcc=null;
    // 背向太阳（无耀斑）
    const away=Math.atan2(g.sunDir.x,g.sunDir.z); p.pitch=0; p.yaw=away; g.updateCamera(0.016); g.camera.updateMatrixWorld(true);
    let di=0,cr=0; const oD=ctx.drawImage,oC=ctx.clearRect; ctx.drawImage=function(){di++;return oD.apply(ctx,arguments)}; ctx.clearRect=function(){cr++;return oC.apply(ctx,arguments)};
    g.updateLensFx(0.016); out.idle1={di,cr,idle:!!g._lensIdle,cv:[g.lensCv.width,g.lensCv.height],vw:W,vh:H};
    g.updateLensFx(0.016); out.idle2={di,cr};
    // 朝向太阳（有耀斑）
    p.yaw=Math.atan2(-g.sunDir.x,-g.sunDir.z); g.updateCamera(0.016); g.camera.updateMatrixWorld(true); g._sunOcc=false; g._sunOccT=g.time+100; g.updateLensFx(0.016);
    out.sun={di,cr,idle:!!g._lensIdle,vis:+g._sunVis.toFixed(2)};
    // 再背向太阳
    p.yaw=away; p.pitch=0; g.updateCamera(0.016); g.camera.updateMatrixWorld(true); g._lensFlash=0; g.updateLensFx(0.016); out.back1={di,cr,idle:!!g._lensIdle};
    g.updateLensFx(0.016); out.back2={di,cr};
    ctx.drawImage=oD; ctx.clearRect=oC;
    // 关闭省电 → 镜头画布应放大到 1.5×
    G.S.settings.powerSave=false; g.refreshGfx(); p.pitch=0; p.yaw=away; g.updateCamera(0.016); g.camera.updateMatrixWorld(true); g._lensFlash=0; g.updateLensFx(0.016);
    out.cvOff=[g.lensCv.width,g.lensCv.height];
    G.S.settings.powerSave=true; g.refreshGfx(); p.pitch=0; p.yaw=away; g.updateCamera(0.016); g.camera.updateMatrixWorld(true); g._lensFlash=0; g.updateLensFx(0.016);
    out.cvOn=[g.lensCv.width,g.lensCv.height];
    return out;
  })())`));
  chk('省电模式镜头叠加画布降采样：3× DPR 手机画布为逻辑尺寸 1.0×（844×390），关闭省电为 1.5×（1266×585）', m4.idle1.cv[0] === Math.round(m4.idle1.vw * 1.0) && m4.idle1.cv[1] === Math.round(m4.idle1.vh * 1.0) && m4.cvOff[0] === Math.round(m4.idle1.vw * 1.5) && m4.cvOn[0] === Math.round(m4.idle1.vw * 1.0), m4);
  chk('静止脏镜不逐帧重绘：无耀斑/闪光时首帧绘制 1 次、第二帧 0 次；有太阳耀斑时正常重绘；离开太阳后再画一次即停止', m4.idle1.di === 1 && m4.idle1.cr === 1 && m4.idle2.di === 1 && m4.idle2.cr === 1 && m4.sun.di === 2 && m4.sun.cr === 2 && m4.sun.vis > 0.2 && m4.back1.di === 3 && m4.back2.di === 3 && m4.back2.cr === 3, m4);

  // M5 大厅 3D 背景 30fps 节流（省电）vs 全帧（关闭省电）
  const m5 = J(await ev(`JSON.stringify((()=>{
    const g=G.Game,out={};
    const oR=g.render3D,oU=g.updateMenu; let r=0,u=0; g.render3D=function(){r++;}; g.updateMenu=function(){u++;};
    g.cleanupBattle(); g.state='menu'; G.UI.screen='menu'; G.UI.modalOpen=false; G.UI.toast&&0;
    g._menu3dT=null; g._menuDtAcc=0; r=0; u=0;
    [1000,1010,1020,1034,1044,1070].forEach(t=>g.loop(t)); out.on={r,u};
    G.S.settings.powerSave=false; g._menu3dT=null; g._menuDtAcc=0; r=0; u=0;
    [2000,2010,2020,2032].forEach(t=>g.loop(t)); out.off={r,u};
    G.S.settings.powerSave=true; g.render3D=oR; g.updateMenu=oU;
    return out;
  })())`));
  chk('大厅 3D 背景：手机省电模式节流至约 30 帧（6 帧内仅渲染 3 次），关闭省电后恢复与设置帧数上限一致（4 帧渲染 4 次）', m5.on && m5.on.r === 3 && m5.on.u === 3 && m5.off && m5.off.r === 4 && m5.off.u === 4, m5);

  // M6 切后台 / 熄屏整帧跳过
  const m6 = J(await ev(`JSON.stringify((()=>{
    const g=G.Game,out={}; const oR=g.render3D,oU=g.updateMenu,oS=G.tickDynSkins; let r=0,u=0,s=0;
    g.render3D=function(){r++;}; g.updateMenu=function(){u++;}; G.tickDynSkins=function(){s++;};
    g.state='menu'; G.UI.screen='menu'; G.UI.modalOpen=false; g._menu3dT=null;
    try { Object.defineProperty(document,'hidden',{value:true,configurable:true}); } catch(e){ out.err=String(e); }
    g.loop(3000); g.loop(3016); out.hidden={r,u,s,hidden:document.hidden};
    try { Object.defineProperty(document,'hidden',{value:false,configurable:true}); } catch(e){}
    g.loop(3100); out.shown={r,u,s,hidden:document.hidden};
    g.render3D=oR; g.updateMenu=oU; G.tickDynSkins=oS;
    try { delete document.hidden; } catch(e){}
    return out;
  })())`));
  chk('切后台 / 熄屏：整帧跳过（动态皮肤、大厅更新与 3D 渲染次数均不再增加）；回到前台恢复渲染', m6.hidden && m6.hidden.r === 0 && m6.hidden.u === 0 && m6.hidden.s === 0 && m6.hidden.hidden === true && m6.shown && m6.shown.r >= 1 && m6.shown.s >= 1 && m6.shown.hidden === false, m6);

  // M7 设置面板按钮切换关闭/开启省电，即时生效并持久化
  const m7 = J(await ev(`(async()=>{
    const g=G.Game,out={}; G.UI.openSettings();
    const body=document.getElementById('modalBody');
    const off=body.querySelector('[data-act="setOpt"][data-val="powerSave"][data-opt="0"]'); off.click(); await new Promise(r=>setTimeout(r,140));
    out.off={ps:G.S.settings.powerSave,on:g.powerSaveOn(),ms:+g.fpsCapMs().toFixed(3),ls:G.S.settings.powerSave};
    const body2=document.getElementById('modalBody'); const on=body2.querySelector('[data-act="setOpt"][data-val="powerSave"][data-opt="1"]'); on.click(); await new Promise(r=>setTimeout(r,140));
    out.on={ps:G.S.settings.powerSave,on:g.powerSaveOn(),ms:+g.fpsCapMs().toFixed(3)};
    const body3=document.getElementById('modalBody'); const bb=[...body3.querySelectorAll('[data-act="setOpt"][data-val="powerSave"]')]; bb[0].scrollIntoView({block:'center'});
    G.UI.closeModal();
    return JSON.stringify(out);
  })()`));
  await m.wait(150);
  await m.shot(DIR + 't119_mobile_desert_powersave.png');
  chk('设置内切换省电开关即时生效：关闭后回到无限帧（fpsCapMs=0），重新开启恢复 60 帧封顶', m7.off && m7.off.ps === false && m7.off.on === false && m7.off.ms === 0 && m7.on && m7.on.ps === true && m7.on.on === true && Math.abs(m7.on.ms - 16.667) < 0.05, m7);
  chk('手机端全程无脚本错误', m.errors.length === 0, m.errors.slice(0, 5));
  await ev(`(()=>{ try { Object.defineProperty(window,'devicePixelRatio',{value:window.__dpr0||1,configurable:true}); } catch(e){} })()`);
} catch (e) { console.log('  FATAL mobile: ' + (e && e.stack || e)); fail++; fails.push('mobile fatal'); }
try { await m.close(); } catch (_) { }

console.log(`\n==== t119 第69批：${pass} PASS / ${fail} FAIL ====`);
if (fails.length) console.log('FAILED: ' + fails.join(' | '));
process.exit(fail ? 1 : 0);
