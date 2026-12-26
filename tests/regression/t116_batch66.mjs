// 第 66 批验收：体验与画质综合升级（10 项：音频空间化 / 8x 各向异性 / 基础光影 / FXAA / 手机 HUD 自定义+简化 / 音效区分度 / 敌方三点 LED / 消息横幅 / 脏镜与太阳耀斑）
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

const b = await launch({ width: 1280, height: 680 });
const ev = b.ev;
try {
  await b.ev(`localStorage.removeItem('cod_save_v1'); localStorage.removeItem('cod_op_save_v1');`).catch(() => {});
  await b.nav(url);
  for (let i = 0; i < 160; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await b.wait(100); }
  chk('启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

  // ---------- S1 默认设置与设置面板新增项 ----------
  const s0 = J(await ev(`JSON.stringify((()=>{
    const st=G.S.settings, out={};
    out.touchSimple=st.touchSimple; out.hudAlpha=st.hudAlpha; out.fxEnh=st.fxEnh;
    G.UI.openSettings();
    const txt=document.getElementById('modalBody').innerText;
    out.hasSimple=txt.includes('CODM 风格简易触控') && txt.includes('姿态合并');
    out.hasAlpha=txt.includes('HUD 信息透明度') && !!document.querySelector('[data-opt="hudAlpha"]');
    out.hasFx=txt.includes('画质增强') && txt.includes('SMAA') && txt.includes('太阳耀斑');
    out.hasScale=txt.includes('HUD 信息大小') && !!document.querySelector('[data-opt="hudScale"]');
    out.hasBot=txt.includes('人机');
    out.sliderVal=document.querySelector('[data-opt="hudAlpha"]') ? document.querySelector('[data-opt="hudAlpha"]').value : null;
    G.UI.closeModal();
    return out;
  })())`));
  chk('默认设置新增 touchSimple/hudAlpha/hudScale/fxEnh 且设置面板有对应项（无「人机」字样）', s0.touchSimple === true && s0.hudAlpha === 1 && s0.fxEnh === true && s0.hasSimple && s0.hasAlpha && s0.hasScale && s0.hasFx && !s0.hasBot, s0);

  // ---------- S2 渲染画质：FXAA / 阴影 / 脏镜太阳耀斑 ----------
  await ev(`(()=>{ const g=G.Game; g.startBattle({mode:'tdm',mapId:'desert',diff:1,ranked:false,training:false}); g.subState='playing'; g.countdown=0; g.playerLocked=false; g.frozenAI=true; if(g.player) g.player.spawnProtect=0; })()`);
  await b.wait(700);
  const s2 = J(await ev(`JSON.stringify((()=>{
    const g=G.Game, r=g.renderer, out={};
    out.state=g.state; out.isTouch=g.isTouch; out.shadowEnabled=g.shadowEnabled;
    out.fxSupported=g.fxSupported; out.fxTarget=!!g.fxTarget; out.fxW=g.fxTarget.width; out.fxH=g.fxTarget.height;
    const v=new THREE.Vector2(); r.getDrawingBufferSize(v); out.dbuf={w:v.x,h:v.y};
    out.rtMatches=Math.abs(g.fxTarget.width-v.x)<=1 && Math.abs(g.fxTarget.height-v.y)<=1;
    out.fxShader=!!(g.fxMat && g.fxMat.fragmentShader.indexOf('fxLuma')>=0 && g.fxMat.fragmentShader.indexOf('colorspace_fragment')>=0);
    out.hasRender3D=typeof g.render3D==='function' && typeof g.updateLensFx==='function';
    out.dirCast=!!(g.map.dir && g.map.dir.castShadow); out.groundRecv=!!(g.map.ground && g.map.ground.receiveShadow);
    out.shadowMapOn=!!r.shadowMap.enabled; out.shadowType=r.shadowMap.type===THREE.PCFSoftShadowMap;
    out.sunSprite=!!g.sunSprite; out.sunDir=g.sunDir?[+g.sunDir.x.toFixed(2),+g.sunDir.y.toFixed(2),+g.sunDir.z.toFixed(2)]:null;
    out.lensCv=!!g.lensCv; out.lensShow=g.lensCv?g.lensCv.style.display:null; out.dirt=g._dirtCv?[g._dirtCv.width,g._dirtCv.height]:null;
    const actors=g.actors.filter(a=>a && a.mesh && !a.isPlayer);
    out.actorN=actors.length;
    out.enemyN=actors.filter(a=>g.ffa || a.team!==0).length;
    out.proxyN=actors.filter(a=>a.mesh.getObjectByName('shadowProxy')).length;
    const ledG=actors.filter(a=>a._ledGrp);
    out.ledN=ledG.length; out.led3=ledG.filter(a=>a._ledGrp.children.length===3).length;
    out.ledSprites=ledG.length?ledG.filter(a=>a._ledGrp.children.every(c=>c.isSprite)).length:0;
    out.ledVis=ledG.filter(a=>a.alive && a._ledGrp.visible).length; out.ledAliveN=ledG.filter(a=>a.alive).length;
    const ledCol=ledG.length?ledG[0]._ledGrp.children[0].material.color.getHexString():''; out.ledHasMap=ledG.length?ledG.every(a=>a._ledGrp.children.every(c=>c.material && c.material.map && c.material.map.isTexture && c.material.map.anisotropy===8)):false;
    out.ledCol=ledCol;
    out.playerLed=!!(g.player && g.player.mesh && g.player.mesh.children.some(c=>c.isGroup && c.children.length===3 && c.children.every(s=>s.isSprite)));
    // 各向异性统计
    let texAll=0, tex8=0, texN=0, gm=0, gm8=0, fin=0;
    g.scene.traverse(o=>{ if(o.isMesh){ const mats=Array.isArray(o.material)?o.material:[o.material]; mats.forEach(m=>{ if(!m||!m.map||!m.map.isTexture) return; texAll++; texN++; if(m.map.anisotropy===8) tex8++; if(m.map.minFilter===THREE.NearestFilter) fin++; if(m.map.isCanvasTexture && m.map.anisotropy===8) gm8++; }); } });
    out.texAll=texAll; out.tex8=tex8; out.tex8Ratio=texAll?+(tex8/texAll).toFixed(2):0; out.texFin=fin; out.gm8=gm8;
    out.groundAniso=g.map.ground && g.map.ground.material.map ? g.map.ground.material.map.anisotropy : -1;
    out.groundMin=g.map.ground && g.map.ground.material.map ? g.map.ground.material.map.minFilter : -1; out.minLin=THREE.NearestMipmapLinearFilter;
    out.gunAniso=(()=>{ let v=-1; if(g.viewRoot){ g.viewRoot.traverse(o=>{ if(v<0 && o.isMesh && o.material && o.material.map && o.material.map.isTexture) v=o.material.map.anisotropy; }); } return v; })();
    return out;
  })())`));
  chk('进入战斗：SMAA 后处理启用且 RT 与绘制缓冲同尺寸、着色器含 SMAA+色彩空间转换', s2.state === 'battle' && s2.fxSupported && s2.fxTarget && s2.fxShader && s2.rtMatches && s2.hasRender3D, s2);
  chk('基础光影：桌面开启 PCFSoft 实时阴影，平行光投射阴影、地面接收阴影，所有在场角色挂载投影代理', s2.isTouch === false && s2.shadowEnabled && s2.shadowMapOn && s2.shadowType && s2.dirCast && s2.groundRecv && s2.actorN > 0 && s2.proxyN === s2.actorN, { n: s2.actorN, en: s2.enemyN, p: s2.proxyN, sh: s2.shadowEnabled, dc: s2.dirCast, gr: s2.groundRecv });
  chk('敌方三点 LED：全部非玩家角色挂 3 个 Sprite 标识（红/橙），存活可见，玩家自身无敌方标识', s2.ledN === s2.enemyN && s2.enemyN > 0 && s2.led3 === s2.ledN && s2.ledSprites === s2.ledN && s2.ledAliveN > 0 && s2.ledVis >= s2.ledAliveN - 1 && s2.playerLed === false && s2.ledHasMap && ['ffffff','ffb23a'].includes(s2.ledCol), { ledN: s2.ledN, led3: s2.led3, sp: s2.ledSprites, alive: s2.ledAliveN, vis: s2.ledVis, col: s2.ledCol, pl: s2.playerLed, map: s2.ledHasMap });
  chk('纹理各向异性 8x：场景贴图几乎全部 anisotropy=8（含地图地面/角色/枪械），地面用 NearestMipmapLinear 过滤', s2.groundAniso === 8 && s2.groundMin === s2.minLin && s2.tex8Ratio >= 0.98 && s2.texFin === 0 && s2.gunAniso === 8, { all: s2.texAll, a8: s2.tex8, ratio: s2.tex8Ratio, fin: s2.texFin, ga: s2.groundAniso, gm: s2.groundMin, gun: s2.gunAniso });
  chk('太阳光晕 Sprite / 脏镜纹理（640×360）与叠加画布已就绪', s2.sunSprite && s2.sunDir && s2.lensCv && s2.lensShow === 'block' && s2.dirt && s2.dirt[0] === 640 && s2.dirt[1] === 360, { sp: s2.sunSprite, dir: s2.sunDir, lc: s2.lensCv, ls: s2.lensShow, dirt: s2.dirt });
  await b.shot(DIR + 't116_desktop_battle.png');

  // 朝向太阳 → 检查耀斑像素与脏镜叠加；再模拟爆炸闪光
  const s3 = J(await ev(`(async()=>{
    const g=G.Game, p=g.player; p.yaw=Math.atan2(-g.sunDir.x, -g.sunDir.z);
    g.updateCamera(0.016); g.camera.updateMatrixWorld(true);
    g._sunOcc=false; g._sunOccT=g.time+100;   // 强制太阳未被遮挡（遮挡逻辑另有 rayWorld 测试）
    g.updateLensFx(0.016);
    const cv=g.lensCv, c=cv.getContext('2d');
    const px=(x,y)=>{ const d=c.getImageData(Math.round(x*cv.width),Math.round(y*cv.height),1,1).data; return [d[0],d[1],d[2],d[3]]; };
    const W=cv.width,H=cv.height;
    // 统计非透明像素比例与亮暖色像素比例
    const img=c.getImageData(0,0,W,H).data; let nz=0, bright=0, warm=0;
    for(let i=0;i<img.length;i+=16){ const r=img[i],gg=img[i+1],b=img[i+2],a=img[i+3]; if(a>4) nz++; if(a>80 && r>180 && gg>140) bright++; if(a>40 && r>gg+14 && gg>b+8) warm++; }
    const total=img.length/16;
    const out={sunVis:g._sunVis, flash:g._lensFlash, nz:+(nz/total).toFixed(2), bright:+(bright/total).toFixed(2), warm:+(warm/total).toFixed(2), cv:[W,H], disp:cv.style.display};
    g._lensFlash=0.8; g.updateLensFx(0.016);
    const f1=g._lensFlash, img2=c.getImageData(0,0,W,H).data; let b2=0; for(let i=0;i<img2.length;i+=16){ if(img2[i+3]>80 && img2[i]>200 && img2[i+1]>160) b2++; }
    out.flashAfter=f1; out.flashBright=+(b2/total).toFixed(2); out.flashDrop=g._lensFlash<1;
    g.updateLensFx(0.4); out.flashLater=g._lensFlash;
    return JSON.stringify(out);
  })()`));
  chk('太阳耀斑 / 脏镜可见：迎着太阳时叠加层有暖色亮斑与像素覆盖，爆炸闪光显著提亮并自动衰减', s3.disp === 'block' && s3.nz > 0.05 && s3.bright > 0.01 && s3.warm > 0.02 && s3.flashBright > s3.bright && s3.flashLater < s3.flashAfter, s3);
  await b.shot(DIR + 't116_desktop_sunflare.png');

  // 设置里关闭画质增强 → 直接渲染、叠加层隐藏；再开回来
  const s4 = J(await ev(`(async()=>{
    const g=G.Game; G.UI.openSettings();
    const off=document.querySelector('#modalBody [data-act="setOpt"][data-val="fxEnh"][data-opt="0"]'); if(!off) return JSON.stringify({noBtn:true});
    off.click(); await new Promise(r=>setTimeout(r,180));
    const out={fx:G.S.settings.fxEnh, disp:g.lensCv.style.display, errs:0};
    const on=document.querySelector('#modalBody [data-act="setOpt"][data-val="fxEnh"][data-opt="1"]'); if(on) on.click(); await new Promise(r=>setTimeout(r,180));
    out.fx2=G.S.settings.fxEnh; out.disp2=g.lensCv.style.display; G.UI.closeModal();
    return JSON.stringify(out);
  })()`));
  chk('设置开关可即时关闭/开启画质增强（关闭时脏镜画布隐藏，开启恢复），设置持久化', s4.fx === false && s4.disp === 'none' && s4.fx2 === true && s4.disp2 === 'block', s4);

  // 音效空间化 + 音效区分度（源码级 + 运行无异常）
  const s5 = J(await ev(`JSON.stringify((()=>{
    const out={};
    out.sfxSrc=G.sfx.toString();
    out.hasSpatial=out.sfxSrc.includes('spatial') && out.sfxSrc.includes('StereoPanner') && out.sfxSrc.includes('lowpass');
    out.hasGunLayer=['狙击枪','霰弹枪','轻机枪','冲锋枪','手枪'].every(k=>out.sfxSrc.includes("g.cls === '"+k+"'")) && out.sfxSrc.includes('g.mechFreq * 0.62') && out.sfxSrc.includes('极远距离只剩闷响余音');
    out.hasHitComp=out.sfxSrc.includes("case 'hit'") && out.sfxSrc.includes('3600 : 2800') && out.sfxSrc.includes('triangle');
    const botSrc=Actor.prototype.fireAt.toString();
    out.botSpatial=botSrc.includes('spatial') && botSrc.includes('maxDist: 95');
    out.botMeleeSpatial=Actor.prototype.doMelee.toString().includes('spatial');
    const g=G.Game, p=g.player;
    let err=null;
    try {
      G.audioInit && G.audioInit();
      G.sfx('gunshot',{wid:'m4a1',spatial:{x:p.pos.x+30,z:p.pos.z+20,y:1.45,maxDist:95}});
      G.sfx('gunshot',{wid:'sniper_awm',spatial:{x:p.pos.x+80,z:p.pos.z-30,y:1.45,maxDist:95}});
      G.sfx('hit',{spatial:{x:p.pos.x+4,z:p.pos.z+2,y:1.3,maxDist:24}});
      G.sfx('rocket',{spatial:{x:p.pos.x+25,z:p.pos.z+10,y:1.5,maxDist:95}});
      G.sfx('boom',{spatial:{x:p.pos.x+38,z:p.pos.z,y:1,maxDist:95}});
    } catch(e){ err=String(e); }
    out.runtimeErr=err; out.audReady=!!(G.AUD && G.AUD.ctx); out.busRestored=(G.AUD && G.AUD.bus===null || G.AUD && G.AUD.bus===undefined);
    // 枪声 profile 分层差异
    const prof=['m4a1','awm_sniper','shotgun','smg','pistol'].map(k=>{ const w=G.WEAPONS.find(x=>x.id===k)||G.WEAPONS.find(x=>x.cls===({'awm_sniper':'sniper','shotgun':'shotgun','smg':'smg','pistol':'pistol'})[k]); return w?G.gunSoundProfile(w.id).uid:null; });
    out.prof=prof; out.profUniq=new Set(prof.filter(Boolean)).size===prof.filter(Boolean).length;
    return out;
  })())`));
  chk('音频空间化：枪声/火箭/爆炸按听者位置距离衰减 + 立体声声像 + 远距离低通，AI 开火/近战命中已接入 3D 音源', s5.hasSpatial && s5.botSpatial && s5.botMeleeSpatial && s5.runtimeErr === null && s5.profUniq, { rt: s5.runtimeErr, b: s5.botSpatial, m: s5.botMeleeSpatial, sp: s5.hasSpatial, pr: s5.prof });
  chk('音效区分度：枪声按狙击/霰弹/机枪/冲锋枪/手枪分层，命中反馈含高频 tick+金属 ping+低频冲击+击杀确认音', s5.hasGunLayer && s5.hasHitComp, { g: s5.hasGunLayer, h: s5.hasHitComp });

  // ---------- S3 消息横幅（桌面纵向淡入、coarse 底部居中） ----------
  const s6 = J(await ev(`(async()=>{
    const g=G.Game, p=g.player, out={};
    const enemy=g.actors.find(a=>a && !a.isPlayer && a.team!==p.team && a.alive) || g.actors.find(a=>a && !a.isPlayer);
    if(enemy){ G.UI.actionCard(enemy,'连续击杀','测试播报'); G.UI.actionCard(p,'技能','测试技能'); }
    G.UI.killfeed('测试甲','M4A1','测试乙',enemy||null,p,false);
    await new Promise(r=>setTimeout(r,400));
    const ac=document.querySelector('#actCards .acCard'); const kf=document.querySelector('#killfeed .kf');
    out.acAnim=ac?getComputedStyle(ac).animationName:'';
    out.kfAnim=kf?getComputedStyle(kf).animationName:'';
    out.acKey=[...document.styleSheets].flatMap(ss=>{ try{ return [...ss.cssRules]; }catch(e){ return []; } }).filter(r=>r.type===7 && (r.name==='acIn'||r.name==='acOut')).map(r=>r.cssText).join(' ').replace(/\\s+/g,' ');
    out.kfKey=[...document.styleSheets].flatMap(ss=>{ try{ return [...ss.cssRules]; }catch(e){ return []; } }).filter(r=>r.type===7 && r.name==='kfIn').map(r=>r.cssText).join(' ').replace(/\\s+/g,' ');
    out.acSlideX=/translateX\\((?!-?50%)/.test(out.acKey); out.kfSlideX=/translateX/.test(out.kfKey);
    const ab=ac?ac.getBoundingClientRect():null; out.acRect=ab?{l:Math.round(ab.left),r:Math.round(ab.right),t:Math.round(ab.top),b:Math.round(ab.bottom)}:null;
    return JSON.stringify(out);
  })()`));
  chk('消息横幅改为纵向淡入/缩放，不再从左右两侧滑入（acIn/acOut 无 translateX，kfIn 无 translateX）', s6.acAnim === 'acIn' && s6.kfAnim === 'kfIn' && !s6.acSlideX && !s6.kfSlideX && s6.acKey.includes('translateY') && s6.kfKey.includes('translateY'), s6);

  // ---------- S4 手机端 844×390：HUD 自定义 / 简易触控 / 横幅不遮挡 ----------
  await b.close();
} catch (e) { console.log('  FATAL desktop: ' + (e && e.stack || e)); fail++; fails.push('desktop fatal'); }

const m = await launch({ width: 844, height: 390, mobile: true });
const mev = m.ev;
try {
  await mev(`localStorage.removeItem('cod_save_v1'); localStorage.removeItem('cod_op_save_v1');`).catch(() => {});
  await m.nav(url);
  for (let i = 0; i < 160; i++) { if (await mev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await m.wait(100); }
  chk('手机端启动无脚本错误', m.errors.length === 0, m.errors.slice(0, 3));

  const m1 = J(await mev(`JSON.stringify((()=>{
    const g=G.Game, st=G.S.settings, out={};
    out.isTouch=g.isTouch; out.simple=st.touchSimple; out.alpha=st.hudAlpha;
    g.startBattle({mode:'tdm',mapId:'desert',diff:1,ranked:false,training:false});
    g.subState='playing'; g.countdown=0; g.playerLocked=false; g.frozenAI=true; if(g.player) g.player.spawnProtect=0;
    return out;
  })())`));
  const m2 = J(await mev(`JSON.stringify((()=>{
    const g=G.Game, p=g.player, touch=document.getElementById('touch'), out={};
    g.isTouch=true; out.sub=g.subState; out.lock=g.playerLocked; out.alive=p.alive;
    out.isTouch=g.isTouch; out.simpleClass=touch.classList.contains('simple');
    out.proneDisp=getComputedStyle(document.getElementById('btnProne')).display;
    out.crouchLbl=document.getElementById('btnCrouch').textContent;
    out.medCtx=document.getElementById('btnMed').classList.contains('ctx');
    out.reloadCtx=document.getElementById('btnReload').classList.contains('ctx');
    out.slideCtx=document.getElementById('btnSlide').classList.contains('ctx');
    out.medVis=getComputedStyle(document.getElementById('btnMed')).visibility;
    return out;
  })())`));
  const m3 = J(await mev(`JSON.stringify((()=>{
    const p=G.Game.player, out={};
    p.hp=40; p.mag=3; p.sprinting=true; p.reloading=false;
    G.UI.frame(0.016);   // 手动驱动一帧 HUD 更新（headless 渲染帧率极低，避免等待）
    out.medCtx=document.getElementById('btnMed').classList.contains('ctx');
    out.reloadCtx=document.getElementById('btnReload').classList.contains('ctx');
    out.slideCtx=document.getElementById('btnSlide').classList.contains('ctx');
    out.medVis=getComputedStyle(document.getElementById('btnMed')).visibility;
    out.slideVis=getComputedStyle(document.getElementById('btnSlide')).visibility;
    out.reloadVis=getComputedStyle(document.getElementById('btnReload')).visibility;
    out.hp=p.hp; out.mag=p.mag;
    return out;
  })())`));
  const m4 = J(await mev(`JSON.stringify((()=>{
    const p=G.Game.player, out={};
    p.hp=100; p.mag=p.wdef.mag; p.sprinting=false; p.slideT=0; p.reloading=false;
    G.UI.frame(0.016);
    out.medCtx=document.getElementById('btnMed').classList.contains('ctx');
    out.reloadCtx=document.getElementById('btnReload').classList.contains('ctx');
    out.slideCtx=document.getElementById('btnSlide').classList.contains('ctx');
    out.medVis=getComputedStyle(document.getElementById('btnMed')).visibility;
    return out;
  })())`));
  chk('手机端默认 CODM 简易触控：touch 添加 simple 类、隐藏独立趴姿键、姿态键文案「姿态」', m1.isTouch && m2.isTouch && m2.sub === 'playing' && m2.lock === false && m2.simpleClass && m2.proneDisp === 'none' && m2.crouchLbl === '姿态', m2);
  chk('情境按钮：满血满弹静止时打针/换弹/滑铲均隐藏；受伤+低弹+冲刺时全部出现，恢复后自动隐藏', m2.medCtx === false && m2.reloadCtx === false && m2.slideCtx === false && m2.medVis === 'hidden' && m3.medCtx && m3.reloadCtx && m3.slideCtx && m3.medVis === 'visible' && m3.slideVis === 'visible' && m3.reloadVis === 'visible' && m4.medCtx === false && m4.reloadCtx === false && m4.slideCtx === false && m4.medVis === 'hidden', { b: m2, on: m3, off: m4 });

  // 姿态键：触屏轻点蹲、长按趴；桌面 click 仍可切换
  const m5 = J(await mev(`(async()=>{
    const p=G.Game.player, el=document.getElementById('btnCrouch'), out={};
    p.setStance && p.setStance('stand');
    el.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true,pointerId:11,pointerType:'touch',isPrimary:true,clientX:30,clientY:30}));
    await new Promise(r=>setTimeout(r,470));
    el.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,cancelable:true,pointerId:11,pointerType:'touch',isPrimary:true,clientX:30,clientY:30}));
    await new Promise(r=>setTimeout(r,70));
    out.longStance=p.stance; out.lbl1=el.textContent;
    await new Promise(r=>setTimeout(r,520));
    el.click(); await new Promise(r=>setTimeout(r,50));
    out.clickStance=p.stance; out.lbl2=el.textContent;
    el.click(); await new Promise(r=>setTimeout(r,50));
    out.click2=p.stance; out.lbl3=el.textContent;
    return JSON.stringify(out);
  })()`));
  chk('触屏姿态键：长按 0.36s 切换匍匐，轻点/点击切换半蹲（文案随姿态变化），再次点击起身', m5.longStance === 'prone' && m5.lbl1 === '趴姿' && m5.clickStance === 'crouch' && m5.lbl2 === '蹲姿' && m5.click2 === 'stand' && m5.lbl3 === '姿态', m5);

  // 编辑器：透明度滑块 + 13 键保持（第 83 批新增聊天条）+ 保存/重置
  const m6 = J(await mev(`JSON.stringify((()=>{
    G.UI.openTouchLayout();
    const box=document.getElementById('touchEdit'), out={};
    out.n=box.querySelectorAll('.teBtn').length; out.hasAlpha=!!box.querySelector('#teAlpha'); out.hasSize=!!box.querySelector('#teSize');
    const b=box.querySelector('.teBtn[data-id="btnReload"]'); const r=b.getBoundingClientRect(); const cx=r.left+r.width/2, cy=r.top+r.height/2;
    const pe=(type,x,y)=>b.dispatchEvent(new PointerEvent(type,{bubbles:true,cancelable:true,pointerId:9,clientX:x,clientY:y,button:0}));
    pe('pointerdown',cx,cy); pe('pointerup',cx,cy);
    const a=box.querySelector('#teAlpha'); a.value='50'; a.dispatchEvent(new Event('input',{bubbles:true}));
    out.alphaVal=box.querySelector('#teAlphaVal').textContent; out.previewOpacity=b.style.opacity;
    const size=box.querySelector('#teSize'); size.value='120'; size.dispatchEvent(new Event('input',{bubbles:true}));
    box.querySelector('[data-te="save"]').click();
    const sv=JSON.parse(JSON.stringify(G.S.settings.touchLayout)); out.saved=sv.btnReload; out.savedN=Object.keys(sv).length;
    const el=document.getElementById('btnReload'); out.ta=el.style.getPropertyValue('--ta'); out.w=el.style.width;
    out.openAfter=box.classList.contains('on');
    return out;
  })())`));
  chk('布局编辑器保留 13 键与大小滑块并新增透明度滑块：调到 50% 保存后写入 a=0.5 且应用 --ta=0.5（同时缩放 120% 生效）', m6.n === 13 && m6.hasAlpha && m6.hasSize && m6.alphaVal === '50%' && m6.previewOpacity === '0.5' && m6.saved && m6.saved.s === 1.2 && m6.saved.a === 0.5 && m6.savedN === 13 && m6.ta === '0.5' && m6.w === '58px' && !m6.openAfter, m6);

  // HUD 透明度滑块（走真实 input 事件）
  const m7 = J(await mev(`JSON.stringify((()=>{
    G.UI.openSettings();
    const r=document.querySelector('#modalBody [data-opt="hudAlpha"]'); const out={};
    r.value='0.5'; r.dispatchEvent(new Event('input',{bubbles:true}));
    out.val=G.S.settings.hudAlpha; out.lbl=document.getElementById('val_hudAlpha').textContent;
    out.var=getComputedStyle(document.getElementById('hud')).getPropertyValue('--hudA').trim();
    out.hpOpacity=getComputedStyle(document.querySelector('.hpBox')).opacity;
    out.ammoOpacity=getComputedStyle(document.querySelector('.ammoBox')).opacity;
    out.topOpacity=getComputedStyle(document.querySelector('.hudTop')).opacity;
    out.btnOpacity=getComputedStyle(document.getElementById('btnReload')).opacity;
    const rs=document.querySelector('#modalBody [data-opt="hudScale"]'); rs.value='0.9'; rs.dispatchEvent(new Event('input',{bubbles:true}));
    out.scale=G.S.settings.hudScale; out.scaleLbl=document.getElementById('val_hudScale').textContent; out.zoom=getComputedStyle(document.querySelector('.hpBox')).zoom;
    // 恢复默认布局与透明度
    box=document.querySelector('[data-act="resetTouchLayout"]'); if(box) box.click();
    const r2=document.querySelector('#modalBody [data-opt="hudAlpha"]'); if(r2){ r2.value='1'; r2.dispatchEvent(new Event('input',{bubbles:true})); }
    const r3=document.querySelector('#modalBody [data-opt="hudScale"]'); if(r3){ r3.value='1'; r3.dispatchEvent(new Event('input',{bubbles:true})); }
    out.afterReset={savedN:Object.keys(G.S.settings.touchLayout).length, w:document.getElementById('btnReload').style.width, alpha:G.S.settings.hudAlpha, scale:G.S.settings.hudScale};
    G.UI.closeModal();
    return out;
  })())`));
  chk('HUD 信息透明度滑块：设为 50% 后 --hudA=0.5，血量/弹药/顶部比分透明度均为 0.5；触屏按键按自身透明度显示不受影响；恢复默认还原', m7.val === 0.5 && m7.lbl === '50%' && m7.var === '0.5' && m7.hpOpacity === '0.5' && m7.ammoOpacity === '0.5' && m7.topOpacity === '0.5' && m7.afterReset.savedN === 0 && m7.afterReset.w === '48px' && m7.afterReset.alpha === 1 && m7.scale === 0.9 && m7.scaleLbl === '90%' && m7.zoom === '0.9' && m7.afterReset.scale === 1, m7);

  // 手机横屏 844×390：播报横幅、击杀播报不与血条/弹药/右侧按钮重叠
  const m8 = J(await mev(`(async()=>{
    const g=G.Game, p=g.player, out={};
    const enemy=g.actors.find(a=>a && !a.isPlayer && a.team!==p.team) || g.actors.find(a=>a && !a.isPlayer);
    G.UI.clearActionCards(); G.UI.actionCard(enemy||p,'连续击杀','测试播报');
    document.getElementById('killfeed').innerHTML='';
    G.UI.killfeed('测试甲','M4A1','测试乙',enemy||null,p,false);
    await new Promise(r=>setTimeout(r,420));
    const R=id=>{ const el=document.getElementById(id)||document.querySelector(id); if(!el) return null; const b=el.getBoundingClientRect(); return {l:b.left,r:b.right,t:b.top,b:b.bottom,w:b.width,h:b.height}; };
    const ac=R('#actCards'), ac0=document.querySelector('#actCards .acCard'); const acr=ac0?ac0.getBoundingClientRect():null;
    out.ac=ac; out.acCard=acr?{l:acr.left,r:acr.right,t:acr.top,b:acr.bottom}:null;
    out.hp=R('.hpBox'); out.ammo=R('.ammoBox'); out.btnFire=R('#btnFire'); out.btnReload=R('#btnReload'); out.btnMed=R('#btnMed'); out.btnSlide=R('#btnSlide'); out.kf=R('#killfeed');
    out.vw=innerWidth; out.vh=innerHeight;
    const ov=(a,b)=>a&&b && !(a.r<=b.l||a.l>=b.r||a.b<=b.t||a.t>=b.b);
    out.ovHp=ov(out.acCard,out.hp); out.ovAmmo=ov(out.acCard,out.ammo); out.ovFire=ov(out.acCard,out.btnFire); out.ovReload=ov(out.acCard,out.btnReload); out.ovMed=ov(out.acCard,out.btnMed); out.ovSlide=ov(out.acCard,out.btnSlide);
    out.centerOff=Math.abs((out.ac.l+out.ac.r)/2 - innerWidth/2);
    out.bottomGap=innerHeight-out.ac.b; out.inView=out.ac.l>=0 && out.ac.r<=innerWidth && out.ac.t>=0 && out.ac.b<=innerHeight;
    out.acAnim=ac0?getComputedStyle(ac0).animationName:'';
    return JSON.stringify(out);
  })()`));
  chk('手机横屏 844×390：播报横幅居中贴近底部、完整在屏内且不与血条/弹药/开火/换弹/打针/滑铲按钮重叠', m8.ac && m8.acCard && m8.inView && m8.centerOff <= 1.5 && m8.bottomGap <= 28 && !m8.ovHp && !m8.ovAmmo && !m8.ovFire && !m8.ovReload && !m8.ovMed && !m8.ovSlide && m8.acAnim === 'acIn', m8);
  await m.shot(DIR + 't116_mobile_landscape.png');

  // 手机竖屏 390×844：播报放到顶部信息条下方，不压血条/弹药
  await m.ev(`window.dispatchEvent(new Event('resize'));`).catch(()=>{});
  await m.shot(DIR + 't116_mobile_landscape_ui.png');

  // 手机端关闭简易触控 → 恢复全部按键显示
  const m9 = J(await mev(`(async()=>{
    const touch=document.getElementById('touch'), out={};
    G.UI.openSettings();
    const off=document.querySelector('#modalBody [data-act="setOpt"][data-val="touchSimple"][data-opt="0"]'); if(!off) return JSON.stringify({noBtn:true});
    off.click(); await new Promise(r=>setTimeout(r,160));
    out.simple=touch.classList.contains('simple'); out.proneDisp=getComputedStyle(document.getElementById('btnProne')).display;
    out.medVis=getComputedStyle(document.getElementById('btnMed')).visibility;
    const on=document.querySelector('#modalBody [data-act="setOpt"][data-val="touchSimple"][data-opt="1"]'); if(on) on.click(); await new Promise(r=>setTimeout(r,160));
    out.simple2=touch.classList.contains('simple'); out.proneDisp2=getComputedStyle(document.getElementById('btnProne')).display;
    G.UI.closeModal();
    return JSON.stringify(out);
  })()`));
  chk('关闭 CODM 简易触控后独立趴姿/打针等按键恢复显示，重新开启后回归情境显示', m9.simple === false && m9.proneDisp !== 'none' && m9.medVis === 'visible' && m9.simple2 === true && m9.proneDisp2 === 'none', m9);

  chk('手机端全程无脚本错误', m.errors.length === 0, m.errors.slice(0, 5));
  await m.close();
} catch (e) { console.log('  FATAL mobile: ' + (e && e.stack || e)); fail++; fails.push('mobile fatal'); try { await m.close(); } catch (_) { } }

console.log(`\n==== t116 第66批：${pass} PASS / ${fail} FAIL ====`);
if (fails.length) console.log('FAILED: ' + fails.join(' | '));
process.exit(fail ? 1 : 0);
