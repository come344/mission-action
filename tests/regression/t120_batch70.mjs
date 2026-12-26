// 第 70 批验收：设置新增「还原默认值」+ 按手机 CPU / 内存 / GPU 分级推荐默认配置，桌面端恢复原默认且不影响存档与账号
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

// ===================== 桌面端 1280×680 =====================
const d = await launch({ width: 1280, height: 680 });
const dev = d.ev;
try {
  await dev(`localStorage.removeItem('cod_op_save_v1');`).catch(() => {});
  await d.nav(url);
  for (let i = 0; i < 160; i++) { if (await dev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await d.wait(100); }
  const r0 = J(await dev(`JSON.stringify((()=>{
    const out={}; const p=G.deviceProfile(true); out.prof=p; out.saved={q:G.S.settings.quality,cap:G.S.settings.fpsCap,res:G.S.settings.res,ps:G.S.settings.powerSave};
    G.UI.openSettings(); const body=document.getElementById('modalBody'); const txt=body.innerText;
    out.hasBtn=!!body.querySelector('[data-act="restoreSettings"]'); out.hasNote=txt.includes('本机检测')&&txt.includes('推荐默认'); out.hasDesk=txt.includes('桌面端'); out.hasBot=txt.includes('人机'); out.rowText=(body.querySelector('[data-act="restoreSettings"]')||{}).innerText||'';
    const rr=body.querySelector('[data-act="restoreSettings"]').getBoundingClientRect(); out.visible=rr.top>=0&&rr.bottom<=innerHeight&&rr.left>=0&&rr.right<=innerWidth;
    return out;
  })())`));
  await d.shot(DIR + 't120_desktop_settings_defaults.png');
  chk('桌面端设备检测：识别为桌面端，推荐默认「均衡画质 · 无限帧 · 自动分辨率」；首次默认配置保持原样', r0.prof.touch === false && r0.prof.tier === 'desktop' && r0.prof.quality === 'mid' && r0.prof.fpsCap === 'unlimited' && r0.prof.res === 'auto' && r0.prof.recText === '均衡画质 · 无限帧 · 自动分辨率' && r0.saved.q === 'mid' && r0.saved.cap === 'unlimited' && r0.saved.res === 'auto' && r0.saved.ps === true, { prof: r0.prof, saved: r0.saved });
  chk('桌面端设置面板顶部显示「还原默认值」按钮与本机检测说明，完整可见，文案无「人机」字样', r0.hasBtn && r0.hasNote && r0.hasDesk && !r0.hasBot && r0.visible, r0);

  // 打乱全部设置 + 写入进度/解锁，点击还原
  await dev(`(()=>{ const S=G.S, st=S.settings; S.totalXP=12345; S.cp=2345; S.kills=88; S.unlockedOutfits=['outfit_x']; S.matches=9; S.name='测试员';
    st.quality='cinematic'; st.fpsCap='30'; st.res='ultra'; st.powerSave=false; st.fxEnh=false; st.sens=1.9; st.fov=92; st.smartPower=1;
    st.smart=true; st.smartADS=true; st.smartFire=true; st.autoPath=true; st.autoBattle=true; st.autoLoot=true; st.sfx=false; st.music=false; st.invertY=true; st.thirdPerson=true; st.autoLandscape=false;
    st.hudAlpha=0.5; st.hudScale=1.25; st.scorePop=false; st.nameCard=false; st.touchSimple=false; st.touchLayout={fire:{x:0.1,y:0.2,s:1.5,o:0.5}}; st.windowMode='fullscreen';
    G.UI.openSettings(); G.UI.closeModal(); G.UI.openSettings();
    document.querySelector('#modalBody [data-act="restoreSettings"]').click();
  })()`);
  await d.wait(350);
  const r1 = J(await dev(`JSON.stringify((()=>{
    const S=G.S, st=S.settings, g=G.Game, u=g.fxMat.uniforms, out={}; const body=document.getElementById('modalBody');
    out.st={quality:st.quality,fpsCap:st.fpsCap,res:st.res,powerSave:st.powerSave,fxEnh:st.fxEnh,sens:st.sens,fov:st.fov,smartPower:st.smartPower,smart:st.smart,smartADS:st.smartADS,smartFire:st.smartFire,autoPath:st.autoPath,autoBattle:st.autoBattle,autoLoot:st.autoLoot,sfx:st.sfx,music:st.music,invertY:st.invertY,thirdPerson:st.thirdPerson,autoLandscape:st.autoLandscape,hudAlpha:st.hudAlpha,hudScale:st.hudScale,scorePop:st.scorePop,nameCard:st.nameCard,touchSimple:st.touchSimple,touchLayout:st.touchLayout,windowMode:st.windowMode};
    out.keep={xp:S.totalXP,cp:S.cp,kills:S.kills,unl:S.unlockedOutfits.join(','),matches:S.matches,name:S.name};
    out.ms=g.fpsCapMs(); out.camFov=g.camera.fov; out.perfScale=g._perf?g._perf.scale:1; out.modal=G.UI.modalOpen&&!!body.querySelector('[data-act="restoreSettings"]');
    out.toast=document.getElementById('toast')?document.getElementById('toast').innerText:''; out.bot=body.innerText.includes('人机');
    out.stored=JSON.parse(localStorage.getItem('cod_op_save_v1')||'{}').settings||{};
    return out;
  })())`));
  const ES = { quality: 'mid', fpsCap: 'unlimited', res: 'auto', powerSave: true, fxEnh: true, sens: 1, fov: 76, smartPower: 0.55, smart: false, smartADS: false, smartFire: false, autoPath: false, autoBattle: false, autoLoot: false, sfx: true, music: true, invertY: false, thirdPerson: false, autoLandscape: true, hudAlpha: 1, hudScale: 1, scorePop: true, nameCard: true, touchSimple: true, windowMode: 'window' };
  const canon = o => JSON.stringify(Object.keys(o).sort().map(k => [k, o[k]]));
  chk('桌面端「还原默认值」：全部游戏设置恢复原默认（画质均衡 / 无限帧 / 自动分辨率 / 省电开关 true / 画质增强开 / 辅助全关 / 灵敏度 1 / FOV 76 / HUD 100% / 触屏布局清空）', canon(r1.st) === canon({ ...ES, touchLayout: {} }), { st: r1.st, toast: r1.toast, stored: r1.stored });
  chk('还原后立即生效：无限帧（fpsCapMs=0）、相机 FOV=76、动态分辨率 scale=1、设置弹窗保留并重渲染、toast 提示还原结果', r1.ms === 0 && r1.camFov === 76 && r1.perfScale === 1 && r1.modal === true && r1.toast.includes('已还原默认设置') && r1.toast.includes('均衡画质 · 无限帧'), { ms: r1.ms, fov: r1.camFov, modal: r1.modal, toast: r1.toast });
  chk('还原默认设置不删存档 / 账号 / 解锁外观（XP / CP / 击杀 / 已解锁角色 / 对局数 / 昵称均保留），并已写入 localStorage，文案无「人机」', r1.keep.xp === 12345 && r1.keep.cp === 2345 && r1.keep.kills === 88 && r1.keep.unl === 'outfit_x' && r1.keep.matches === 9 && r1.keep.name === '测试员' && r1.stored.quality === 'mid' && r1.stored.fpsCap === 'unlimited' && r1.stored.fxEnh === true && !r1.bot, { keep: r1.keep, stored: r1.stored, bot: r1.bot });

  // 刷新页面验证持久化
  await d.nav(url);
  for (let i = 0; i < 160; i++) { if (await dev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await d.wait(100); }
  const r2 = J(await dev(`JSON.stringify({q:G.S.settings.quality,cap:G.S.settings.fpsCap,res:G.S.settings.res,ps:G.S.settings.powerSave,fx:G.S.settings.fxEnh,sens:G.S.settings.sens,smart:G.S.settings.smart,xp:G.S.totalXP,cp:G.S.cp})`));
  chk('刷新后仍保持还原后的默认设置且进度未丢失', r2.q === 'mid' && r2.cap === 'unlimited' && r2.res === 'auto' && r2.ps === true && r2.fx === true && r2.sens === 1 && r2.smart === false && r2.xp === 12345 && r2.cp === 2345, r2);
  chk('桌面端全程无脚本错误', d.errors.length === 0, d.errors.slice(0, 4));
} catch (e) { console.log('  FATAL desktop: ' + (e && e.stack || e)); fail++; fails.push('desktop fatal'); }
try { await d.close(); } catch (_) { }

// ===================== 手机端 844×390 =====================
const m = await launch({ width: 844, height: 390, mobile: true });
const ev = m.ev;
try {
  await ev(`localStorage.removeItem('cod_op_save_v1');`).catch(() => {});
  await m.nav(url);
  for (let i = 0; i < 160; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await m.wait(100); }
  await ev(`(()=>{ window.__dpr0=window.devicePixelRatio; try{ Object.defineProperty(window,'devicePixelRatio',{value:3,configurable:true}); }catch(e){} })()`);
  const setHw = async (cores, mem) => ev(`(()=>{ try{ Object.defineProperty(navigator,'hardwareConcurrency',{value:${cores},configurable:true}); }catch(e){} try{ Object.defineProperty(navigator,'deviceMemory',{value:${mem},configurable:true}); }catch(e){} G.deviceProfile(true); })()`);

  // M1 三档硬件识别
  await setHw(4, 2);
  const mWeak = J(await ev(`JSON.stringify(G.deviceProfile(true))`));
  await setHw(6, 4);
  const mMid = J(await ev(`JSON.stringify(G.deviceProfile(true))`));
  await setHw(8, 8);
  const mHigh = J(await ev(`JSON.stringify(G.deviceProfile(true))`));
  chk('手机性能分级识别：入门（4 核 / 2GB）→ 低画质 + 30 帧；均衡（6 核 / 4GB）→ 均衡画质 + 60 帧；旗舰（8 核 / 8GB）→ 高画质 + 60 帧；三档均省电开启 + 自动分辨率', mWeak.touch && mWeak.tier === 'weak' && mWeak.quality === 'low' && mWeak.fpsCap === '30' && mWeak.powerSave === true && mMid.tier === 'mid' && mMid.quality === 'mid' && mMid.fpsCap === '60' && mMid.powerSave === true && mHigh.tier === 'high' && mHigh.quality === 'high' && mHigh.fpsCap === '60' && mHigh.powerSave === true && [mWeak, mMid, mHigh].every(p => p.res === 'auto' && p.touch && p.specText.includes('核')), { w: mWeak, m: mMid, h: mHigh });

  const noise = `const S=G.S, st=S.settings; S.cp=4321; S.kills=21; S.unlockedOutfits=['keep_me']; st.quality='cinematic'; st.fpsCap='unlimited'; st.res='ultra'; st.powerSave=false; st.fxEnh=false; st.sens=1.8; st.fov=90; st.smart=true; st.autoBattle=true; st.autoLoot=true; st.invertY=true; st.hudAlpha=0.4; st.hudScale=1.2; st.touchLayout={fire:{x:0.1,y:0.2,s:1.4,o:0.6}}; st.autoLandscape=false; st.scorePop=false; st.nameCard=false; st.touchSimple=false;`;

  // M2 入门机：点击还原默认值
  await setHw(4, 2);
  await ev(`(()=>{ ${noise} G.UI.closeModal(); G.UI.openSettings(); document.querySelector('#modalBody [data-act="restoreSettings"]').click(); })()`);
  await m.wait(350);
  const w1 = J(await ev(`JSON.stringify((()=>{
    const S=G.S, st=S.settings, g=G.Game, u=g.fxMat.uniforms, body=document.getElementById('modalBody'), out={};
    out.q=st.quality; out.cap=st.fpsCap; out.res=st.res; out.ps=st.powerSave; out.psOn=g.powerSaveOn(); out.ms=+g.fpsCapMs().toFixed(3); out.base=+g.baseDpr.toFixed(2); out.pr=+g.renderer.getPixelRatio().toFixed(2);
    out.fxEnh=st.fxEnh; out.sens=st.sens; out.fov=st.fov; out.smart=st.smart; out.autoBattle=st.autoBattle; out.autoLoot=st.autoLoot; out.invertY=st.invertY; out.hudAlpha=st.hudAlpha; out.hudScale=st.hudScale; out.layout=JSON.stringify(st.touchLayout); out.land=st.autoLandscape; out.score=st.scorePop; out.card=st.nameCard; out.simple=st.touchSimple;
    out.sh=u.uSharpen.value; out.bl=u.uBloom.value; out.gr=u.uGrain.value; out.vig=+u.uVignette.value.toFixed(2);
    out.keep=[S.cp,S.kills,S.unlockedOutfits[0]].join(','); out.note=body.innerText; out.modal=G.UI.modalOpen&&!!body.querySelector('[data-act="restoreSettings"]'); out.toast=document.getElementById('toast')?document.getElementById('toast').innerText:'';
    return out;
  })())`));
  chk('入门手机点击「还原默认值」：自动切到低画质 + 30 帧 + 自动分辨率 + 省电开启（fpsCapMs=33.33ms，3× DPR 下渲染精度 1.0×），后处理精简', w1.q === 'low' && w1.cap === '30' && w1.res === 'auto' && w1.ps === true && w1.psOn === true && Math.abs(w1.ms - 33.333) < 0.05 && w1.base === 1 && Math.abs(w1.pr - 0.6) < 0.01 && w1.sh === 0 && w1.bl === 0 && w1.gr === 0 && w1.vig <= 0.05, w1);
  chk('入门手机还原覆盖全部设置项（辅助全关 / 灵敏度 1 / FOV 76 / HUD 100% / 横屏恢复 / 提示开关开 / 触屏布局清空）且不删存档，弹窗保留并显示本机推荐说明', w1.fxEnh === true && w1.sens === 1 && w1.fov === 76 && w1.smart === false && w1.autoBattle === false && w1.autoLoot === false && w1.invertY === false && w1.hudAlpha === 1 && w1.hudScale === 1 && w1.layout === '{}' && w1.land === true && w1.score === true && w1.card === true && w1.simple === true && w1.keep === '4321,21,keep_me' && w1.modal && w1.note.includes('本机检测') && w1.note.includes('推荐默认') && w1.note.includes('低画质 · 30 帧') && !w1.note.includes('人机') && w1.toast.includes('已还原默认设置') && w1.toast.includes('低画质 · 30 帧'), w1);

  // M3 均衡机
  await setHw(6, 4);
  await ev(`(()=>{ ${noise} G.UI.closeModal(); G.UI.openSettings(); document.querySelector('#modalBody [data-act="restoreSettings"]').click(); })()`);
  await m.wait(350);
  const m2 = J(await ev(`JSON.stringify((()=>{ const st=G.S.settings,g=G.Game,u=g.fxMat.uniforms,body=document.getElementById('modalBody'); return {q:st.quality,cap:st.fpsCap,res:st.res,ps:st.powerSave,ms:+g.fpsCapMs().toFixed(3),base:+g.baseDpr.toFixed(2),pr:+g.renderer.getPixelRatio().toFixed(2),sh:u.uSharpen.value,bl:u.uBloom.value,gr:u.uGrain.value,sens:st.sens,fov:st.fov,smart:st.smart,note:body.innerText,toast:document.getElementById('toast')?document.getElementById('toast').innerText:''}; })())`));
  await m.shot(DIR + 't120_mobile_settings_defaults.png');
  chk('均衡手机点击「还原默认值」：均衡画质 + 60 帧（16.67ms）+ 自动分辨率 + 省电开启（3× DPR 下精度上限 1.0×、大厅像素比 0.6×、后处理关闭锐化/泛光/颗粒），说明同步为本机推荐', m2.q === 'mid' && m2.cap === '60' && m2.res === 'auto' && m2.ps === true && Math.abs(m2.ms - 16.667) < 0.05 && m2.base === 1 && Math.abs(m2.pr - 0.6) < 0.01 && m2.sh === 0 && m2.bl === 0 && m2.gr === 0 && m2.sens === 1 && m2.fov === 76 && m2.smart === false && m2.note.includes('均衡画质 · 60 帧') && m2.toast.includes('已还原默认设置'), m2);

  // M4 旗舰机 + 关闭/再还原省电
  await setHw(8, 8);
  await ev(`(()=>{ ${noise} G.UI.closeModal(); G.UI.openSettings(); document.querySelector('#modalBody [data-act="restoreSettings"]').click(); })()`);
  await m.wait(350);
  const h1 = J(await ev(`JSON.stringify((()=>{ const st=G.S.settings,g=G.Game,u=g.fxMat.uniforms,body=document.getElementById('modalBody'); const out={q:st.quality,cap:st.fpsCap,res:st.res,ps:st.powerSave,ms:+g.fpsCapMs().toFixed(3),base:+g.baseDpr.toFixed(2),pr:+g.renderer.getPixelRatio().toFixed(2),sh:u.uSharpen.value,bl:u.uBloom.value,note:body.innerText}; return out; })())`));
  chk('旗舰手机点击「还原默认值」：高性能档 高画质 + 60 帧 + 省电默认开启（3× DPR 下精度上限 1.0×、大厅像素比 0.6×、后处理精简），说明显示高画质 · 60 帧', h1.q === 'high' && h1.cap === '60' && h1.res === 'auto' && h1.ps === true && Math.abs(h1.ms - 16.667) < 0.05 && h1.base === 1 && Math.abs(h1.pr - 0.6) < 0.01 && h1.sh === 0 && h1.bl === 0 && h1.ps === true && h1.note.includes('高画质 · 60 帧') && h1.note.includes('高性能'), h1);
  // 手动关省电 → 旗舰可吃满 2.0× 精度 + 泛光/锐化；再点还原 → 回到省电推荐
  await ev(`(()=>{ const b=document.querySelector('#modalBody [data-act="setOpt"][data-val="powerSave"][data-opt="0"]'); b.click(); })()`);
  await m.wait(400);
  const h2 = J(await ev(`JSON.stringify((()=>{ const st=G.S.settings,g=G.Game,u=g.fxMat.uniforms; return {ps:st.powerSave,base:+g.baseDpr.toFixed(2),pr:+g.renderer.getPixelRatio().toFixed(2),ms:+g.fpsCapMs().toFixed(3),sh:+u.uSharpen.value.toFixed(2),bl:+u.uBloom.value.toFixed(2)}; })())`));
  await ev(`(()=>{ document.querySelector('#modalBody [data-act="restoreSettings"]').click(); })()`);
  await m.wait(400);
  const h3 = J(await ev(`JSON.stringify((()=>{ const st=G.S.settings,g=G.Game,u=g.fxMat.uniforms; return {q:st.quality,cap:st.fpsCap,ps:st.powerSave,base:+g.baseDpr.toFixed(2),pr:+g.renderer.getPixelRatio().toFixed(2),sh:u.uSharpen.value,bl:u.uBloom.value,sens:st.sens}; })())`));
  chk('旗舰机关闭省电后按高画质满血运行且大厅即时生效（精度上限 2.0×、大厅自动档像素比 1.36× / 锐化 0.26 / 泛光 0.24），再次点「还原默认值」又回到高画质 + 60 帧省电推荐', h2.ps === false && h2.base === 2 && Math.abs(h2.pr - 1.36) < 0.01 && h2.ms > 16.6 && h2.sh === 0.26 && h2.bl === 0.24 && h3.q === 'high' && h3.cap === '60' && h3.ps === true && h3.base === 1 && Math.abs(h3.pr - 0.6) < 0.01 && h3.sh === 0 && h3.bl === 0 && h3.sens === 1, { h2, h3 });
  await m.shot(DIR + 't120_mobile_settings_high.png');

  // M5 重置存档同样按当前手机性能生成新默认配置
  await ev(`(()=>{ G.S.totalXP=999; G.S.cp=77; G.UI.closeModal(); G.UI.openSettings(); document.querySelector('#modalBody [data-act="resetSave1"]').click(); })()`);
  await m.wait(120);
  await ev(`(()=>{ document.querySelector('#modalBody [data-act="resetSave2"]').click(); })()`);
  await m.wait(450);
  const rs = J(await ev(`JSON.stringify((()=>{ const S=G.S,st=S.settings,g=G.Game; return {q:st.quality,cap:st.fpsCap,res:st.res,ps:st.powerSave,xp:S.totalXP,cp:S.cp,kills:S.kills,fx:st.fxEnh,smart:st.smart,modal:G.UI.modalOpen}; })())`));
  chk('「重置存档」生成的全新默认设置也按当前手机性能适配（旗舰机 → 高画质 + 60 帧 + 省电开启），进度与 CP 回到初始值', rs.q === 'high' && rs.cap === '60' && rs.res === 'auto' && rs.ps === true && rs.xp === 0 && rs.cp === 1000 && rs.kills === 0 && rs.fx === true && rs.smart === false && rs.modal === false, rs);

  // M6 持久化：刷新后保留还原结果（旗舰档）
  await m.nav(url);
  for (let i = 0; i < 160; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await m.wait(100); }
  const p1 = J(await ev(`JSON.stringify({q:G.S.settings.quality,cap:G.S.settings.fpsCap,res:G.S.settings.res,ps:G.S.settings.powerSave,fx:G.S.settings.fxEnh,sens:G.S.settings.sens,smart:G.S.settings.smart})`));
  chk('手机端刷新后仍保留还原后的推荐设置（高画质 / 60 帧 / 自动分辨率 / 省电开启 / 画质增强开 / 灵敏度 1 / 辅助关）', p1.q === 'high' && p1.cap === '60' && p1.res === 'auto' && p1.ps === true && p1.fx === true && p1.sens === 1 && p1.smart === false, p1);
  chk('手机端全程无脚本错误', m.errors.length === 0, m.errors.slice(0, 5));
} catch (e) { console.log('  FATAL mobile: ' + (e && e.stack || e)); fail++; fails.push('mobile fatal'); }
try { await m.close(); } catch (_) { }

console.log(`\n==== t120 第70批：${pass} PASS / ${fail} FAIL ====`);
if (fails.length) console.log('FAILED: ' + fails.join(' | '));
process.exit(fail ? 1 : 0);
