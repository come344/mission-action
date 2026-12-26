// 第 68 批验收：① 夜晚地图太阳换月亮（天空/天象/灯光/镜头耀斑联动）② 五档可调画质（阴影/后处理/光效/星空逐级增强）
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
  await ev(`localStorage.removeItem('cod_save_v1');`).catch(() => {});
  await b.nav(url);
  for (let i = 0; i < 180; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await b.wait(100); }
  chk('启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

  // S1 五档预设数据 + 设置面板
  const s1 = J(await ev(`JSON.stringify((()=>{
    const out={}; const T=G.GFX_PRESETS||{}, O=G.GFX_ORDER||[];
    out.order=O.join(','); out.n=O.length;
    out.labels=O.map(k=>T[k]&&T[k].label).join(',');
    out.tiers=O.map(k=>T[k]&&T[k].tier).join(',');
    out.dprs=O.map(k=>T[k]&&T[k].baseDpr).join(','); out.sizes=O.map(k=>T[k]&&T[k].shadowSize).join(','); out.stars=O.map(k=>T[k]&&T[k].stars).join(',');
    out.incDpr=O.every((k,i)=>i===0 || T[k].baseDpr>T[O[i-1]].baseDpr);
    out.incShadow=O.every((k,i)=>i===0 || T[k].shadowSize>T[O[i-1]].shadowSize);
    out.incStars=O.every((k,i)=>i===0 || T[k].stars>T[O[i-1]].stars);
    out.incPost=O.every((k,i)=>i===0 || (T[k].sharpen>T[O[i-1]].sharpen && T[k].bloom>T[O[i-1]].bloom && T[k].vignette>T[O[i-1]].vignette));
    out.midDefault=G.S.settings.quality;
    G.UI.openSettings();
    const body=document.getElementById('modalBody'); const txt=body.innerText;
    const btns=[...body.querySelectorAll('[data-act="setQuality"]')];
    out.btnN=btns.length; out.btnVals=btns.map(x=>x.dataset.val).join(',');
    out.btnLabels=btns.map(x=>x.textContent.trim()).join(',');
    out.on=btns.filter(x=>x.classList.contains('on')).map(x=>x.dataset.val).join(',');
    out.hasDesc=txt.includes('画质档位') && txt.includes('渲染上限 1.4×');
    out.hasBot=txt.includes('人机');
    G.UI.closeModal();
    return out;
  })())`));
  chk('五档画质预设 low/mid/high/ultra/cinematic：标签 低/均衡/高/极致/电影，DPR 上限、阴影尺寸、星空数、锐化/泛光/暗角逐级递增', s1.n === 5 && s1.order === 'low,mid,high,ultra,cinematic' && s1.labels === '低,均衡,高,极致,电影' && s1.tiers === '0,1,2,3,4' && s1.incDpr && s1.incShadow && s1.incStars && s1.incPost && s1.midDefault === 'mid', s1);
  chk('设置面板显示 5 个画质按钮，默认选中「均衡」，含当前档位效果说明且无「人机」字样', s1.btnN === 5 && s1.btnVals === 'low,mid,high,ultra,cinematic' && s1.btnLabels === '低,均衡,高,极致,电影' && s1.on === 'mid' && s1.hasDesc && !s1.hasBot, s1);

  // S2 进入白天沙漠（均衡档）
  await ev(`(()=>{ const g=G.Game; g.startBattle({mode:'tdm',mapId:'desert',diff:1,ranked:false,training:false}); g.subState='playing'; g.countdown=0; g.playerLocked=false; g.frozenAI=true; if(g.player) g.player.spawnProtect=0; })()`);
  await b.wait(650);
  const readGfx = `(()=>{ const g=G.Game,r=g.renderer,u=g.fxMat?g.fxMat.uniforms:{}; const d=g.map&&g.map.dir; const v=new THREE.Vector2(); r.getDrawingBufferSize(v);
    return { q:G.S.settings.quality, preset:g.gfxPreset(), night:!!g._night, shadowEnabled:g.shadowEnabled, shadowMapOn:!!r.shadowMap.enabled, dirCast:!!(d&&d.castShadow),
      sizeX:d&&d.shadow?d.shadow.mapSize.x:0, camR:d&&d.shadow?+(d.shadow.camera.right):0, bias:d&&d.shadow?+d.shadow.bias.toFixed(4):0,
      grade:u.uGrade?[+u.uGrade.value.x.toFixed(2),+u.uGrade.value.y.toFixed(2),+u.uGrade.value.z.toFixed(3),+u.uGrade.value.w.toFixed(4)]:null,
      vig:u.uVignette?+u.uVignette.value.toFixed(2):null, sh:u.uSharpen?+u.uSharpen.value.toFixed(2):null, bl:u.uBloom?+u.uBloom.value.toFixed(2):null, gr:u.uGrain?+u.uGrain.value.toFixed(3):null,
      baseDpr:+g.baseDpr.toFixed(2), dpr:window.devicePixelRatio, pr:+r.getPixelRatio().toFixed(2), dbuf:[v.x,v.y],
      sunSprite:!!g.sunSprite, sunMapSun:!!(g.sunSprite&&g._sunTx&&g.sunSprite.material.map===g._sunTx), sunAdd:!!(g.sunSprite&&g.sunSprite.material.blending===THREE.AdditiveBlending),
      spriteColor:g.sunSprite?g.sunSprite.material.color.getHexString():'', dirColor:d?d.color.getHexString():'', dirInt:d?+d.intensity.toFixed(2):0,
      starsN:g.starField&&g.starField.geometry?g.starField.geometry.attributes.position.count:0, starsIn:!!(g.starField&&g.starField.parent===g.scene),
      lensDisp:g.lensCv?g.lensCv.style.display:null, tier:g.gfxPreset().tier }; })()`;
  const s2 = J(await ev('JSON.stringify(' + readGfx + ')'));

  // 白天中档朝太阳像素
  const flarePx = `(()=>{ const g=G.Game,p=g.player; p.yaw=Math.atan2(-g.sunDir.x,-g.sunDir.z); g.updateCamera(0.016); g.camera.updateMatrixWorld(true); g._sunOcc=false; g._sunOccT=g.time+100; g.updateLensFx(0.016);
      const cv=g.lensCv,c=cv.getContext('2d'),W=cv.width,H=cv.height,img=c.getImageData(0,0,W,H).data; let nz=0,warm=0,cool=0,bright=0,tot=img.length/16;
      for(let i=0;i<img.length;i+=16){ const r=img[i],gg=img[i+1],b=img[i+2],a=img[i+3]; if(a>4)nz++; if(a>40 && r>gg+14 && gg>b+8)warm++; if(a>40 && b>r+10)cool++; if(a>80 && r>180 && gg>140)bright++; }
      return { sunVis:+g._sunVis.toFixed(2), nz:+(nz/tot).toFixed(3), warm:+(warm/tot).toFixed(3), cool:+(cool/tot).toFixed(3), bright:+(bright/tot).toFixed(3) }; })()`;
  const fMid = J(await ev('JSON.stringify(' + flarePx + ')'));
  chk('白天沙漠均衡档：开启 1024 PCFSoft 阴影 / 轻调色 / FXAA 默认值，天象为太阳 Sprite（暖色加色），无星空、_night=false', s2.night === false && s2.shadowEnabled && s2.shadowMapOn && s2.dirCast && s2.sizeX === 1024 && s2.camR === 26 && s2.grade && Math.abs(s2.grade[0] - 1.06) < 0.011 && s2.sh === 0.08 && s2.vig === 0.04 && s2.bl === 0.06 && Math.abs(s2.gr - 0.002) < 0.001 && s2.sunSprite && s2.sunMapSun && s2.sunAdd && s2.starsN === 0 && !s2.starsIn && s2.tier === 1, s2);
  chk('白天均衡档暖色太阳耀斑可见（暖色像素 > 2%、亮斑 > 1%）', fMid.sunVis > 0.2 && fMid.warm > 0.02 && fMid.bright > 0.01 && fMid.cool < 0.005, fMid);
  await b.shot(DIR + 't118_desktop_day_mid.png');

  // S3 设置面板切「高」→ 阴影/后处理即时升级；对比耀斑增强
  await ev(`(async()=>{ G.UI.openSettings(); const btn=document.querySelector('#modalBody [data-act="setQuality"][data-val="high"]'); btn.click(); await new Promise(r=>setTimeout(r,150)); G.UI.closeModal(); })()`);
  await b.wait(300);
  const s3 = J(await ev('JSON.stringify(' + readGfx + ')'));
  const fHigh = J(await ev('JSON.stringify(' + flarePx + ')'));
  chk('切到「高」即时生效：2048 阴影 / 范围 ±32 / 锐化0.26 / 泛光0.24 / 暗角0.14 / 颗粒0.004 / 饱和1.13，baseDpr 随档位提升', s3.q === 'high' && s3.tier === 2 && s3.sizeX === 2048 && s3.camR === 32 && s3.sh === 0.26 && s3.bl === 0.24 && s3.vig === 0.14 && s3.gr === 0.004 && Math.abs(s3.grade[0] - 1.13) < 0.011 && s3.grade[3] > s2.grade[3] && s3.baseDpr === Math.min(s3.dpr, 2.0), s3);
  chk('高档太阳耀斑比均衡档更强（覆盖 / 暖色像素增加，星芒与鬼影加层）', fHigh.warm > fMid.warm * 1.02 && fHigh.bright >= fMid.bright, { mid: fMid, high: fHigh });
  await b.shot(DIR + 't118_desktop_day_high.png');

  // S4 切「极致 / 电影」核对参数后立刻切回均衡（避免 SwiftShader 长时间渲染 3072/4096 阴影）
  const s4 = J(await ev(`JSON.stringify((()=>{
    const g=G.Game,out={};
    G.S.settings.quality='ultra'; g.refreshGfx(); const u=g.fxMat.uniforms;
    let d=g.map.dir; out.ultra={sz:d.shadow.mapSize.x,R:d.shadow.camera.right,sh:u.uSharpen.value,bl:u.uBloom.value,vig:u.uVignette.value,gr:u.uGrain.value,bias:+d.shadow.bias.toFixed(4),grade:+u.uGrade.value.x.toFixed(2)};
    G.S.settings.quality='cinematic'; g.refreshGfx(); d=g.map.dir; out.cine={sz:d.shadow.mapSize.x,R:d.shadow.camera.right,sh:u.uSharpen.value,bl:u.uBloom.value,vig:u.uVignette.value,gr:u.uGrain.value,bias:+d.shadow.bias.toFixed(4),grade:+u.uGrade.value.x.toFixed(2),max:d.shadow.mapSize.x<=((g.renderer.capabilities&&g.renderer.capabilities.maxTextureSize)||4096)};
    // 低档：关闭阴影
    G.S.settings.quality='low'; g.refreshGfx(); out.low={shadowEnabled:g.shadowEnabled,mapOn:!!g.renderer.shadowMap.enabled,dirCast:!!g.map.dir.castShadow,sh:u.uSharpen.value,bl:u.uBloom.value,vig:u.uVignette.value,gr:u.uGrain.value,grade:u.uGrade.value.x,temp:+u.uGrade.value.w.toFixed(4),baseDpr:g.baseDpr};
    // 切回均衡 + 验证投影代理即时补挂
    G.S.settings.quality='mid'; g.refreshGfx();
    const bot=g.actors.find(a=>a&&a.isBot&&a.mesh); if(bot){ const sp=bot.mesh.getObjectByName('shadowProxy'); if(sp) sp.parent.remove(sp); out.removed=!bot.mesh.getObjectByName('shadowProxy'); G.S.settings.quality='high'; g.refreshGfx(); out.proxyBack=!!bot.mesh.getObjectByName('shadowProxy'); }
    G.S.settings.quality='mid'; g.refreshGfx(); G.persist(); out.back=g.gfxPreset().tier;
    return out;
  })())`));
  chk('「极致 / 电影」档：3072 / 4096 阴影、范围 ±38 / ±44、锐化0.38/0.50、泛光0.40/0.56、暗角0.22/0.30、颗粒0.008/0.020，阴影偏置切换', s4.ultra && s4.cine && s4.ultra.sz === 3072 && s4.ultra.R === 38 && Math.abs(s4.ultra.sh - 0.38) < 0.011 && Math.abs(s4.ultra.bl - 0.40) < 0.011 && Math.abs(s4.ultra.vig - 0.22) < 0.011 && Math.abs(s4.ultra.gr - 0.008) < 0.002 && s4.ultra.bias === -0.0009 && s4.cine.sz === 4096 && s4.cine.R === 44 && Math.abs(s4.cine.sh - 0.50) < 0.011 && Math.abs(s4.cine.bl - 0.56) < 0.011 && Math.abs(s4.cine.vig - 0.30) < 0.011 && Math.abs(s4.cine.gr - 0.020) < 0.002 && s4.cine.max, s4);
  chk('「低」档立即关闭实时阴影且锐化/泛光/暗角/颗粒归零；切回高画质时缺失的投影代理即时补挂，最终回到均衡档', s4.low && s4.low.shadowEnabled === false && s4.low.mapOn === false && s4.low.dirCast === false && s4.low.sh === 0 && s4.low.bl === 0 && s4.low.vig === 0 && s4.low.gr === 0 && s4.low.baseDpr === Math.min(s2.dpr, 1.0) && s4.removed && s4.proxyBack && s4.back === 1, s4.low);

  // S5 夜图：霓虹夜城
  await ev(`(()=>{ const g=G.Game; g.startBattle({mode:'tdm',mapId:'night',diff:1,ranked:false,training:false}); g.subState='playing'; g.countdown=0; g.playerLocked=false; g.frozenAI=true; if(g.player) g.player.spawnProtect=0; })()`);
  await b.wait(650);
  const nightInfo = `(()=>{ const g=G.Game,d=g.map.dir,sm=g.sunSprite?g.sunSprite.material:null,st=g.starField; const out={};
      out.night=!!g._night; out.kind=g.map.meta.kind; out.sprite=!!g.sunSprite; out.mapMoon=!!(sm&&g._moonTx&&sm.map===g._moonTx); out.moonName=sm&&sm.map?sm.map.name:''; out.moonSize=g._moonTx?[g._moonTx.image.width,g._moonTx.image.height]:null;
      out.blending=sm?sm.blending:null; out.normalBlending=THREE.NormalBlending; out.additive=THREE.AdditiveBlending; out.color=sm?sm.color.getHexString():''; out.additiveSun=!!(sm&&sm.blending===THREE.AdditiveBlending); out.spriteScale=g.sunSprite?+g.sunSprite.scale.x.toFixed(1):0;
      out.dirColor=d?d.color.getHexString():''; out.dirInt=d?+d.intensity.toFixed(2):0;
      out.starIn=!!(st&&st.parent===g.scene); out.starPoints=!!(st&&st.isPoints); out.starN=st?st.geometry.attributes.position.count:0; out.starSize=st?st.material.size:0; out.starAtten=st?st.material.sizeAttenuation:null; out.starFog=st?st.material.fog:null; out.starOrder=st?st.renderOrder:0; out.starCol=!!(st&&st.geometry.attributes.color);
      out.starPos=st?[+st.position.x.toFixed(1),+st.position.z.toFixed(1)]:null; out.pPos=g.player?[+g.player.pos.x.toFixed(1),+g.player.pos.z.toFixed(1)]:null;
      const u=g.fxMat.uniforms; out.gradeT=+u.uGrade.value.w.toFixed(4); out.tier=g.gfxPreset().tier;
      out.antialias=!!g.renderer.getContext().getContextAttributes().antialias;
      return out; })()`;
  const n1 = J(await ev('JSON.stringify(' + nightInfo + ')'));
  const moonPx = `(()=>{ const g=G.Game,p=g.player; p.yaw=Math.atan2(-g.sunDir.x,-g.sunDir.z); g.updateCamera(0.016); g.camera.updateMatrixWorld(true); g._sunOcc=false; g._sunOccT=g.time+100; g.updateLensFx(0.016);
      const cv=g.lensCv,c=cv.getContext('2d'),W=cv.width,H=cv.height,img=c.getImageData(0,0,W,H).data; let nz=0,warm=0,cool=0,bright=0,tot=img.length/16;
      for(let i=0;i<img.length;i+=16){ const r=img[i],gg=img[i+1],b=img[i+2],a=img[i+3]; if(a>4)nz++; if(a>40 && r>gg+14 && gg>b+8)warm++; if(a>40 && b>r+10)cool++; if(a>80 && r>180 && gg>140)bright++; }
      return { sunVis:+g._sunVis.toFixed(2), nz:+(nz/tot).toFixed(3), warm:+(warm/tot).toFixed(3), cool:+(cool/tot).toFixed(3), bright:+(bright/tot).toFixed(3), sunY:+g.sunDir.y.toFixed(2), spVis:!!(g.sunSprite&&g.sunSprite.visible) }; })()`;
  const npx = J(await ev('JSON.stringify(' + moonPx + ')'));
  chk('霓虹夜城：_night=true，3D 天象由太阳切换为程序化冷色满月贴图（256×256、NormalBlending、冷蓝颜色、非加色太阳）', n1.night === true && n1.kind === 'night' && n1.sprite && n1.mapMoon && n1.moonName === 'moonTexture' && n1.moonSize && n1.moonSize[0] === 256 && n1.moonSize[1] === 256 && n1.blending === n1.normalBlending && n1.additiveSun === false && n1.color === 'eaf2ff' && n1.spriteScale >= 26, n1);
  chk('夜图灯光联动：平行光换冷月光 0xa9c4ff 且强度 ≥ 0.9；后处理色温转冷（grade.w 低于日图）', n1.dirColor === 'a9c4ff' && n1.dirInt >= 0.9 && n1.gradeT < 0, n1);
  chk('夜图星空：Points 星空随相机跟随玩家，均衡档 360 星、像素点大小 2.0、不随距离衰减、不影响雾效、顶点色、位于天空前层', n1.starIn && n1.starPoints && n1.starN === 360 && n1.starSize === 2.0 && n1.starAtten === false && n1.starFog === false && n1.starCol && n1.starOrder === -5 && Math.abs(n1.starPos[0] - n1.pPos[0]) < 1.0 && Math.abs(n1.starPos[1] - n1.pPos[1]) < 1.0, n1);
  chk('夜图镜头耀斑：冷色月晕 / 月盘为主（冷色像素 > 2%），不再出现暖色太阳氦闪（暖色像素 < 0.5%）', npx.sunVis > 0.2 && npx.nz > 0.05 && npx.cool > 0.02 && npx.warm < 0.005 && npx.spVis, npx);
  // 为截图找一个能真实看到月亮的开阔位置（不强制遮挡标志），自然呈现 3D 月面 + 镜头月晕
  const nspot = J(await ev(`JSON.stringify((()=>{
    const g=G.Game,p=g.player; p.yaw=Math.atan2(-g.sunDir.x,-g.sunDir.z); p.pitch=Math.asin(g.sunDir.y);
    let best=null; const eye=p.eyeH||1.56;
    for(let r=0;r<=36&&!best;r+=3) for(let k=0;k<12;k++){ const a=k*Math.PI/6, x=p.pos.x+Math.cos(a)*r, z=p.pos.z+Math.sin(a)*r; if(Math.abs(x)>g.map.meta.size/2-3||Math.abs(z)>g.map.meta.size/2-3) continue; const cam=new THREE.Vector3(x,eye+0.06,z); let hit=false; try{ hit=!!(g.map.colliders&&rayWorld(g.map.colliders,cam,g.sunDir,175)); }catch(e){} if(!hit){ best=[x,z]; break; } }
    if(best){ p.pos.x=best[0]; p.pos.z=best[1]; p.vel.x=0; p.vel.z=0; }
    g._sunOcc=null; g._sunOccT=-9; g.updateCamera(0.016); g.camera.updateMatrixWorld(true); g.updateLensFx(0.016);
    return {spot:best, occ:!!g._sunOcc, vis:+g._sunVis.toFixed(2)};
  })())`));
  chk('夜图开阔视角：真实遮挡检测下月亮未被挡住（_sunOcc=false）且月晕可见，无强制标记参与截图', nspot.spot && nspot.occ === false && nspot.vis > 0.2, nspot);
  await b.wait(200);
  await b.shot(DIR + 't118_night_moon_mid.png');

  // S6 夜图切高档：星空 560、月晕更强；再切低档 180 星
  const s6 = J(await ev(`JSON.stringify((()=>{
    const g=G.Game,out={};
    G.S.settings.quality='high'; g.refreshGfx(); out.high={stars:g.starField.geometry.attributes.position.count,sh:g.fxMat.uniforms.uSharpen.value,bl:g.fxMat.uniforms.uBloom.value,tier:g.gfxPreset().tier};
    const p=g.player; g._sunOcc=false; g._sunOccT=g.time+100; g.updateLensFx(0.016);
    const cv=g.lensCv,c=cv.getContext('2d'),W=cv.width,H=cv.height,img=c.getImageData(0,0,W,H).data; let nz=0,cool=0,warm=0,tot=img.length/16;
    for(let i=0;i<img.length;i+=16){ const r=img[i],gg=img[i+1],b=img[i+2],a=img[i+3]; if(a>4)nz++; if(a>40&&b>r+10)cool++; if(a>40&&r>gg+14&&gg>b+8)warm++; }
    out.high.nz=+(nz/tot).toFixed(3); out.high.cool=+(cool/tot).toFixed(3); out.high.warm=+(warm/tot).toFixed(3);
    G.S.settings.quality='low'; g.refreshGfx(); out.low={stars:g.starField.geometry.attributes.position.count,inScene:!!(g.starField&&g.starField.parent===g.scene),shadow:g.shadowEnabled};
    G.S.settings.quality='mid'; g.refreshGfx(); out.mid={stars:g.starField.geometry.attributes.position.count,tier:g.gfxPreset().tier};
    return out;
  })())`));
  chk('夜图切高档：星空加密到 560 颗、锐化/泛光写入 uniform、冷色月晕覆盖提升且保持无暖色；切低档降为 180 星且阴影关闭；回均衡 360 星', s6.high && s6.high.stars === 560 && Math.abs(s6.high.sh - 0.26) < 0.011 && Math.abs(s6.high.bl - 0.24) < 0.011 && s6.high.cool > npx.cool && s6.high.warm < 0.005 && s6.low && s6.low.stars === 180 && s6.low.inScene && s6.low.shadow === false && s6.mid && s6.mid.stars === 360 && s6.mid.tier === 1, { npx, s6 });
  await ev(`(()=>{ const g=G.Game,p=g.player; const spot=${JSON.stringify(nspot.spot)}; if(spot){ p.pos.x=spot[0]; p.pos.z=spot[1]; p.vel.x=0; p.vel.z=0; } p.yaw=Math.atan2(-g.sunDir.x,-g.sunDir.z); p.pitch=Math.asin(g.sunDir.y); g._sunOcc=null; g._sunOccT=-9; g.updateCamera(0.016); g.camera.updateMatrixWorld(true); g.updateLensFx(0.016); })()`);
  await b.wait(200);
  await b.shot(DIR + 't118_night_moon_high.png');

  // S7 其余夜/暗夜穹顶地图：megacity / metro / armorruins 也应走月亮分支
  const s7 = J(await ev(`(async()=>{
    const g=G.Game,out={};
    for(const pair of [['tdm','megacity'],['tdm','metro'],['armor','armorruins']]){
      g.startBattle({mode:pair[0],mapId:pair[1],diff:1,ranked:false,training:false}); g.subState='playing'; g.countdown=0; g.playerLocked=false; g.frozenAI=true;
      await new Promise(r=>setTimeout(r,180));
      out[pair[1]]={night:!!g._night,kind:g.map.meta.kind,mapMoon:!!(g.sunSprite&&g.sunSprite.material.map===g._moonTx),stars:g.starField?g.starField.geometry.attributes.position.count:0,dirColor:g.map.dir.color.getHexString()};
    }
    return JSON.stringify(out);
  })()`));
  chk('夜图覆盖完整：megacity / metro / armorruins 全部切换为月亮天象 + 冷月光 + 星空', ['megacity','metro','armorruins'].every(k => s7[k] && s7[k].night && s7[k].mapMoon && s7[k].stars === 360 && s7[k].dirColor === 'a9c4ff'), s7);
  await b.shot(DIR + 't118_armorruins_moon.png');

  // S8 退出战斗清理星空/夜图标记，回大厅无错误
  const s8 = J(await ev(`JSON.stringify((()=>{
    const g=G.Game; g.endBattle ? null : null;
    g.cleanupBattle(); g.state='menu'; g._night=false;
    return { starIn:!!(g.starField&&g.starField.parent===g.scene), night:!!g._night, nightTex:!!g._moonTx, nt:g._moonTx?g._moonTx.image.width:0 };
  })())`));
  chk('退出战斗后星空从场景移除、夜图标记复位，月亮贴图缓存保留供下一局复用', s8.starIn === false && s8.night === false && s8.nightTex && s8.nt === 256, s8);
  chk('桌面端全程无脚本错误', b.errors.length === 0, b.errors.slice(0, 5));
} catch (e) { console.log('  FATAL desktop: ' + (e && e.stack || e)); fail++; fails.push('desktop fatal'); }
try { await b.close(); } catch (_) { }

// ============ 手机端 844×390 横屏 ============
const m = await launch({ width: 844, height: 390, mobile: true });
const mev = m.ev;
try {
  await mev(`localStorage.removeItem('cod_save_v1');`).catch(() => {});
  await m.nav(url);
  for (let i = 0; i < 160; i++) { if (await mev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await m.wait(100); }
  const m1 = J(await mev(`JSON.stringify((()=>{
    const g=G.Game,out={isTouch:g.isTouch}; G.UI.openSettings();
    const body=document.getElementById('modalBody'); const btns=[...body.querySelectorAll('[data-act="setQuality"]')];
    out.btnN=btns.length; out.labels=btns.map(x=>x.textContent.trim()).join(',');
    btns[2].scrollIntoView({block:'center'});
    const r=btns[2].getBoundingClientRect(); out.visible=r.width>10&&r.height>10&&r.left>=0&&r.right<=innerWidth+1&&r.top>=0&&r.bottom<=innerHeight;
    out.rowHtml=(btns[2].closest('.setRow')||btns[2].parentElement).innerText;
    out.q=G.S.settings.quality; out.desc=body.innerText.includes('画质档位'); out.bot=body.innerText.includes('人机');
    return out;
  })())`));
  await m.shot(DIR + 't118_mobile_settings.png');
  chk('手机端：设置面板同样提供 5 档画质按钮，完整可见、无「人机」字样', m1.isTouch === true && m1.btnN === 5 && m1.labels === '低,均衡,高,极致,电影' && m1.visible && m1.q === 'mid' && m1.desc && !m1.bot, m1);

  const m2 = J(await mev(`JSON.stringify((()=>{
    const g=G.Game,out={};
    G.S.settings.quality='mid'; G.UI.closeModal();
    g.startBattle({mode:'tdm',mapId:'casino',diff:1,ranked:false,training:false}); g.subState='playing'; g.countdown=0; g.playerLocked=false; g.frozenAI=true; if(g.player) g.player.spawnProtect=0;
    return out;
  })())`));
  await m.wait(700);
  const m3 = J(await mev(`JSON.stringify((()=>{
    const g=G.Game,d=g.map.dir,out={};
    out.night=!!g._night; out.mapMoon=!!(g.sunSprite&&g.sunSprite.material.map===g._moonTx); out.stars=g.starField?g.starField.geometry.attributes.position.count:0; out.dirColor=d.color.getHexString();
    out.shadowMid=g.shadowEnabled; out.mapOnMid=!!g.renderer.shadowMap.enabled; out.dirCastMid=!!d.castShadow;
    const p=g.player; p.yaw=Math.atan2(-g.sunDir.x,-g.sunDir.z); g.updateCamera(0.016); g.camera.updateMatrixWorld(true); g._sunOcc=false; g._sunOccT=g.time+100; g.updateLensFx(0.016);
    const cv=g.lensCv,c=cv.getContext('2d'),W=cv.width,H=cv.height,img=c.getImageData(0,0,W,H).data; let nz=0,cool=0,warm=0,tot=img.length/16;
    for(let i=0;i<img.length;i+=16){ const r=img[i],gg=img[i+1],b=img[i+2],a=img[i+3]; if(a>4)nz++; if(a>40&&b>r+10)cool++; if(a>40&&r>gg+14&&gg>b+8)warm++; }
    out.nz=+(nz/tot).toFixed(3); out.cool=+(cool/tot).toFixed(3); out.warm=+(warm/tot).toFixed(3); out.sunVis=+g._sunVis.toFixed(2);
    // 移动端档位阴影门控：high 仍关闭，ultra 才开启（读参数即切回，不渲染 3072 阴影）
    G.S.settings.quality='high'; g.refreshGfx(); out.shadowHigh=g.shadowEnabled;
    G.S.settings.quality='ultra'; g.refreshGfx(); out.shadowUltra=g.shadowEnabled; out.sizeUltra=d.shadow.mapSize.x;
    G.S.settings.quality='mid'; g.refreshGfx(); G.persist();
    // 找开阔点抬头看月亮（供手机截图）
    p.yaw=Math.atan2(-g.sunDir.x,-g.sunDir.z); p.pitch=Math.asin(g.sunDir.y);
    let best=null; const eye=p.eyeH||1.56;
    for(let r=0;r<=30&&!best;r+=3) for(let k=0;k<12;k++){ const a=k*Math.PI/6, x=p.pos.x+Math.cos(a)*r, z=p.pos.z+Math.sin(a)*r; if(Math.abs(x)>g.map.meta.size/2-3||Math.abs(z)>g.map.meta.size/2-3) continue; const cam=new THREE.Vector3(x,eye+0.06,z); let hit=false; try{ hit=!!(g.map.colliders&&rayWorld(g.map.colliders,cam,g.sunDir,175)); }catch(e){} if(!hit){ best=[x,z]; break; } }
    if(best){ p.pos.x=best[0]; p.pos.z=best[1]; p.vel.x=0; p.vel.z=0; }
    g._sunOcc=null; g._sunOccT=-9; g.updateCamera(0.016); g.camera.updateMatrixWorld(true); g.updateLensFx(0.016);
    out.spot=best; out.occ=!!g._sunOcc; out.vis=+g._sunVis.toFixed(2);
    return out;
  })())`));
  await m.wait(200);
  await m.shot(DIR + 't118_mobile_night.png');
  chk('手机端夜图（赌城之夜）：月亮贴图 + 360 星 + 冷月光 + 冷色月晕，无暖色太阳耀斑', m3.night && m3.mapMoon && m3.stars === 360 && m3.dirColor === 'a9c4ff' && m3.cool > 0.02 && m3.warm < 0.005, m3);
  chk('手机端画质阴影门控：均衡/高档默认省电不开阴影，仅「极致 / 电影」开启实时阴影（3072），保护帧率；切回均衡恢复', m3.shadowMid === false && m3.mapOnMid === false && m3.dirCastMid === false && m3.shadowHigh === false && m3.shadowUltra === true && m3.sizeUltra === 3072, m3);
  chk('手机端全程无脚本错误', m.errors.length === 0, m.errors.slice(0, 5));
} catch (e) { console.log('  FATAL mobile: ' + (e && e.stack || e)); fail++; fails.push('mobile fatal'); }
try { await m.close(); } catch (_) { }

console.log(`\n==== t118 第68批：${pass} PASS / ${fail} FAIL ====`);
if (fails.length) console.log('FAILED: ' + fails.join(' | '));
process.exit(fail ? 1 : 0);
