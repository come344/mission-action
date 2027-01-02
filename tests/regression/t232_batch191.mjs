// 第 191 批（v94.97）验收：夜视仪白天关闭 + 敌方热能剪影 ——
// ① 夜视仪只在夜间/夜战/夜间地图（_night）生效，白天（晴/雨/雪/雾）即使自动战斗装备夜视仪也不开启绿色夜视；
// ② 夜视仪与热成像开镜激活时显示敌方热能剪影（品红标记精灵 → 后处理橙黄热源），只标敌人、不标友军/尸体、跳过载具乘员、深度遮挡、背后/超距剔除；
// ③ 精灵池 PC 24 / 手机 16，共享材质与缓存纹理，cleanupBattle 清理 group 与材质。
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
const __HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__HERE, '../..');
const FILE = path.join(ROOT, '使命行动.html');
const DIR = path.join(ROOT, 'tests', 'screenshots') + path.sep;
const url = pathToFileURL(FILE).href;
const HTML = fs.readFileSync(FILE, 'utf8');
const J = s => JSON.parse(s);
let pass = 0, fail = 0; const fails = [];
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info === undefined ? null : info).slice(0, 2400))); if (ok) pass++; else { fail++; fails.push(n); } };

// ---------- A. 源码断言 ----------
chk('源码：夜视仪只在 _night（黑夜/夜战/夜间地图）生效，白天不再自动开启（含自动战斗）',
  /if \(op\.vision === 'nvg'\) \{ if \(this\._night\) vt = 1; \}/.test(HTML)
  && /第 191 批：夜视仪只在黑夜 \/ 夜战 \/ 夜间地图/.test(HTML)
  && /白天（含自动战斗切到夜视枪）不再开启绿色夜视/.test(HTML));
chk('源码：夜视仪描述同步 —— 仅黑夜/夜战自动开启（白天不启用）+ 敌方热能橙红高亮',
  /id: 'nvg'[\s\S]{0,520}仅黑夜\/夜战自动开启（白天不启用）· 敌方热能橙红高亮/.test(HTML));
chk('源码：后处理热能检测 —— 品红标记 min(r,b)-g 提取 heatM，夜视绿色底叠加橙红→琥珀 nhot，热成像叠加 thot',
  /float heatM = clamp\(min\(outc\.r, outc\.b\) - outc\.g, 0\.0, 1\.0\);/.test(HTML)
  && /heatM = smoothstep\(0\.08, 0\.52, heatM\);/.test(HTML)
  && /vec3 nhot = mix\(vec3\(1\.0, 0\.10, 0\.005\), vec3\(1\.0, 0\.36, 0\.06\), smoothstep\(0\.15, 0\.85, heatM\)\);/.test(HTML)
  && /vis = mix\(vis, nhot, heatM \* 0\.96\);/.test(HTML)
  && /vec3 thot = mix\(vec3\(1\.0, 0\.36, 0\.08\), vec3\(1\.0, 0\.98, 0\.82\), smoothstep\(0\.35, 0\.95, heatM\)\);/.test(HTML)
  && /vis = mix\(vis, thot, heatM \* 0\.94\);/.test(HTML));
chk('源码：热能精灵池 —— G.heatSilhouetteTex 64×128 人体剪影缓存；SpriteMaterial 品红 0xff00ff / depthTest:true / depthWrite:false / fog:false / toneMapped:false；PC 24 / 手机 16',
  /G\.heatSilhouetteTex = function \(\) \{/.test(HTML)
  && /cv\.width = 64; cv\.height = 128;/.test(HTML)
  && /tex\.name = 'heatSilhouette'/.test(HTML)
  && /color: 0xff00ff, transparent: true, opacity: 1,\s*depthTest: true, depthWrite: false, fog: false, toneMapped: false, blending: THREE\.NormalBlending/.test(HTML)
  && /const maxN = this\.isTouch \? 16 : 24;/.test(HTML)
  && /sp\.renderOrder = 7; sp\.frustumCulled = false; sp\.name = 'heatEnemy';/.test(HTML));
chk('源码：updateEnemyHeat —— 仅 state=battle 且玩家存活非载具、visionTarget>0 且 visionK>=0.99 显示；只选 isEnemy 且 !o.vehicle；96m / 手机 64m；背后剔除；朝相机偏移 0.42m；站/蹲/趴/游泳缩放',
  /updateEnemyHeat\(dt\) \{/.test(HTML)
  && /this\._visionTarget > 0 && \(this\._visionK \|\| 0\) >= 0\.99/.test(HTML)
  && /if \(!o \|\| o === p \|\| !o\.isBot \|\| !o\.alive \|\| o\.vehicle \|\| !this\.isEnemy\(p, o\)\) continue;/.test(HTML)
  && /const maxD = this\.isTouch \? 64 : 96, maxD2 = maxD \* maxD;/.test(HTML)
  && /if \(\(dx \* fx \+ dy \* fy \+ dz \* fz\) \* inv < 0\.05\) continue;/.test(HTML)
  && /const off = 0\.42 \* inv;/.test(HTML)
  && /if \(o\.swimming\) \{ w = 0\.64; h = 0\.58;/.test(HTML)
  && /else if \(o\.stance === 'prone'\) \{ w = 1\.50; h = 0\.72; yOff = 0\.32; \}/.test(HTML)
  && /else if \(o\.stance === 'crouch'\) \{ w = 0\.96; h = 1\.30; yOff = 0\.65; \}/.test(HTML));
chk('源码：接入与清理 —— updateWeather 调用 updateEnemyHeat；applyWeather 隐藏热能组；cleanupBattle 调用 _clearHeatFx；_clearHeatFx dispose 共享材质并置空 pool/group',
  /this\.updateEnemyHeat\(dt\);/.test(HTML)
  && /if \(this\._heatGrp\) \{ this\._heatGrp\.visible = false; this\._heatShown = 0; \}/.test(HTML)
  && /this\._clearHeatFx\(\);\s*try \{ if \(this\.fxMat && this\.fxMat\.uniforms\) \{ this\.fxMat\.uniforms\.uVision\.value = 0;/.test(HTML)
  && /if \(this\._heatMat\) \{ try \{ this\._heatMat\.dispose\(\); \} catch \(e\) \{ \} \}/.test(HTML)
  && /this\._heatGrp = null; this\._heatSprites = null; this\._heatMat = null; this\._heatShown = 0;/.test(HTML));

// ---------- B. 运行时 ----------
const b = await launch({ width: 1280, height: 720 });
const ev = b.ev, wait = b.wait;
try {
  await ev(`localStorage.removeItem('cod_op_save_v1');`).catch(() => { });
  await b.nav(url);
  for (let i = 0; i < 240; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
  chk('启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

  const start = async (weather, setup) => {
    await ev(`(()=>{ ${setup || ''} const g=G.Game; const cfg={mode:'tdm',mapId:'desert',diff:1,ranked:false,training:false,weather:${JSON.stringify(weather)}}; g.startBattle(cfg); g.paused=true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.frozenAI=true; if(g.player){ g.player.spawnProtect=0; g.player.alive=true; } })()`);
    await wait(150);
  };
  const daySetup = `G.S.settings.autoBattle=true; G.S.settings.smart=true; G.S.loadout.primary='m4a1'; G.S.gunsmith.m4a1=Object.assign({}, G.S.gunsmith.m4a1||{}, { optic:'nvg' });`;
  const nightSetup = `G.S.settings.autoBattle=true; G.S.settings.smart=true; G.S.loadout.primary='m4a1'; G.S.gunsmith.m4a1=Object.assign({}, G.S.gunsmith.m4a1||{}, { optic:'nvg' });`;

  // B1. 全部白天天气：自动战斗 + 夜视枪 → 夜视保持关闭
  const dayRes = [];
  for (const wid of ['clear', 'rain', 'snow', 'fog']) {
    await start(wid, daySetup);
    dayRes.push(J(await ev(`JSON.stringify((()=>{ const g=G.Game,p=g.player,u=g.fxMat.uniforms; for(let i=0;i<30;i++) g.updateWeather(0.05); return { wid:g.weatherId, night:!!g._night, optic:p.wdef.optic, auto:!!p.autoBattle, smart:!!p.smart, target:g._visionTarget, mode:g._visionMode, k:+g._visionK.toFixed(2), uVision:u.uVision.value, uVisionK:+u.uVisionK.value.toFixed(2), shown:g._heatShown||0, grpVis:g._heatGrp?!!g._heatGrp.visible:false }; })())`)));
  }
  chk('白天晴/雨/雪/雾 + 自动战斗 + 夜视仪：目标视觉全部为 0（uVision=0 / uVisionK=0 / 不显示热能）',
    dayRes.length === 4 && dayRes.every(r => r.wid && r.night === false && r.optic === 'nvg' && r.auto === true && r.smart === true && r.target === 0 && r.mode === 0 && r.k === 0 && r.uVision === 0 && r.uVisionK === 0 && r.shown === 0 && r.grpVis === false), dayRes);

  // B2. 夜间 + 自动战斗 + 夜视仪：绿色夜视开启，敌方热能剪影显示（只标 3 个活敌，不标前方友军）
  await start('night', nightSetup);
  const scene = J(await ev(`JSON.stringify((()=>{
    const g=G.Game,p=g.player,map=g.map,o={};
    o.night=!!g._night; o.optic=p.wdef.optic; o.auto=!!p.autoBattle;
    const bx=p.pos.x, bz=p.pos.z, gy=(x,z)=>G.groundY?G.groundY(map,x,z,2.5):0;
    const c=(map.nav&&map.nav.nearestOpen)?map.nav.nearestOpen(0,0,8):{x:0,z:0};
    const dx=c.x-bx, dz=c.z-bz, yaw=Math.atan2(-dx,-dz);
    const fx=-Math.sin(yaw), fz=-Math.cos(yaw), rx=Math.cos(yaw), rz=-Math.sin(yaw);
    p.pos.set(bx, gy(bx,bz), bz); p.yaw=yaw; p.pitch=0; p.vehicle=null; p.alive=true; p.autoBattle=true; p.smart=true;
    const foes=g.actors.filter(a=>a.isBot&&g.isEnemy(p,a));
    foes.forEach(f=>{ f.alive=false; f.vehicle=null; });
    const show=foes.slice(0,3); const extra=foes[3]||null;
    const ally=g.actors.find(a=>a.isBot&&!g.isEnemy(p,a))||null;
    const place=(bt,lat,fwd,st)=>{ if(!bt) return; const x=bx+rx*lat+fx*fwd, z=bz+rz*lat+fz*fwd; bt.alive=true; bt.hp=100; bt.pos.set(x, gy(x,z), z); bt.vehicle=null; bt.swimming=false; bt.yaw=yaw+Math.PI; if(bt.setStance) bt.setStance(st); bt._stVis=st==='prone'?2:st==='crouch'?1:0; if(bt.mesh) bt.mesh.visible=true; };
    place(show[0],-1.9,6,'stand'); place(show[1],0.1,9,'crouch'); place(show[2],1.9,12,'prone');
    place(ally,0.9,4.5,'stand');
    window._t232 = { bx, bz, gy, yaw, fx, fz, rx, rz, show, extra, ally };
    g.camSnap=true; g.updateCamera(0.05);
    for(let i=0;i<45;i++) g.updateWeather(0.05);
    const pool=g._heatSprites||[], vis=pool.filter(s=>s.visible), mat=vis[0]&&vis[0].material;
    o.foeN=foes.length; o.allyOk=!!ally; o.target=g._visionTarget; o.mode=g._visionMode; o.k=+g._visionK.toFixed(2); o.uV=g.fxMat.uniforms.uVision.value; o.uK=+g.fxMat.uniforms.uVisionK.value.toFixed(2);
    o.shown=g._heatShown; o.poolLen=pool.length; o.grp=!!g._heatGrp; o.grpParent=!!(g._heatGrp&&g._heatGrp.parent===g.scene); o.grpVis=!!(g._heatGrp&&g._heatGrp.visible);
    o.visN=vis.length; o.scales=vis.map(s=>[+s.scale.x.toFixed(2),+s.scale.y.toFixed(2)]);
    o.mat=mat?{ color:mat.color.getHex(), depthTest:mat.depthTest, depthWrite:mat.depthWrite, fog:mat.fog, toneMapped:mat.toneMapped, transparent:mat.transparent, mapName:mat.map&&mat.map.name, mapW:mat.map&&mat.map.image&&mat.map.image.width, mapH:mat.map&&mat.map.image&&mat.map.image.height, shared:vis.every(s=>s.material===mat) }:null;
    const sp0=vis[0], bt0=show[0];
    if(sp0&&bt0){ const cx=bt0.pos.x, cy=bt0.pos.y+0.96, cz=bt0.pos.z; o.offDist=+Math.hypot(sp0.position.x-cx, sp0.position.y-cy, sp0.position.z-cz).toFixed(2); o.spriteY=+sp0.position.y.toFixed(2); }
    o.renderOrder=vis[0]?vis[0].renderOrder:null;
    return o;
  })())`));
  chk('夜间自动战斗 + 夜视仪：绿色夜视开启（uVision=1 / uVisionK=1）', scene.night === true && scene.optic === 'nvg' && scene.auto === true && scene.target === 1 && scene.mode === 1 && scene.k === 1 && scene.uV === 1 && scene.uK === 1, scene);
  chk('敌方热能剪影：3 个活敌全部显示（前方友军不算），PC 池 24、共享品红材质（0xff00ff / 深度遮挡 / 无雾 / toneMapped=false）64×128 heatSilhouette 贴图',
    scene.foeN >= 4 && scene.allyOk && scene.shown === 3 && scene.visN === 3 && scene.poolLen === 24 && scene.grp && scene.grpParent && scene.grpVis && scene.renderOrder === 7 && scene.mat && scene.mat.color === 0xff00ff && scene.mat.depthTest === true && scene.mat.depthWrite === false && scene.mat.fog === false && scene.mat.toneMapped === false && scene.mat.transparent === true && scene.mat.shared && scene.mat.mapName === 'heatSilhouette' && scene.mat.mapW === 64 && scene.mat.mapH === 128, scene);
  chk('热能精灵姿态缩放与偏移：站立 0.92×1.92 / 半蹲 0.96×1.30 / 匍匐 1.50×0.72；精灵位于角色朝相机方向 0.42m 处（不越过碰撞半径 0.46m 的掩体）',
    JSON.stringify(scene.scales) === JSON.stringify([[0.92,1.92],[0.96,1.30],[1.50,0.72]]) && scene.offDist >= 0.36 && scene.offDist <= 0.48, scene);

  // B3. 剔除规则：背后 / 超距 / 尸体 / 载具乘员 不计入；移除载具后恢复
  const cull = J(await ev(`JSON.stringify((()=>{
    const g=G.Game,p=g.player,T=window._t232,o={}; const place=(bt,lat,fwd,st)=>{ const x=T.bx+T.rx*lat+T.fx*fwd, z=T.bz+T.rz*lat+T.fz*fwd; bt.alive=true; bt.hp=100; bt.pos.set(x,T.gy(x,z),z); bt.vehicle=null; bt.swimming=false; bt.yaw=T.yaw+Math.PI; if(bt.setStance) bt.setStance(st); bt._stVis=st==='prone'?2:st==='crouch'?1:0; };
    for(let i=0;i<30;i++) g.updateWeather(0.05); const base=g._heatShown;
    const ex=T.extra;
    if(ex){
      place(ex,0,-6,'stand'); g.updateWeather(0.05); o.behind=g._heatShown;
      place(ex,0,140,'stand'); g.updateWeather(0.05); o.far=g._heatShown;
      place(ex,0,7,'stand'); ex.alive=false; g.updateWeather(0.05); o.dead=g._heatShown;
      place(ex,0,7,'stand'); ex.vehicle={dummy:true}; g.updateWeather(0.05); o.inVeh=g._heatShown;
      ex.vehicle=null; g.updateWeather(0.05); o.restored=g._heatShown;
      // 载具乘员在近处同样被跳过（借用 extra，位置放近一点）
      place(ex,1.0,5,'stand'); ex.vehicle={dummy:true}; g.updateWeather(0.05); o.inVehNear=g._heatShown; ex.vehicle=null; ex.alive=false;
    }
    o.base=base; o.final=g._heatShown;
    return o;
  })())`));
  chk('热能剔除规则：背后 / 140m 超距 / 尸体 / 载具乘员都不显示（保持 3 人），移除载具后同一位置立刻计入（4 人）',
    cull.base === 3 && cull.behind === 3 && cull.far === 3 && cull.dead === 3 && cull.inVeh === 3 && cull.inVehNear === 3 && cull.restored === 4 && cull.final === 3, cull);

  // B4. 阵亡 / 关闭视觉后：夜视目标归零，热能组隐藏、_heatShown 清零
  const off = J(await ev(`JSON.stringify((()=>{
    const g=G.Game,p=g.player; p.alive=false; for(let i=0;i<30;i++) g.updateWeather(0.05); const u=g.fxMat.uniforms;
    const o={ target:g._visionTarget, mode:g._visionMode, k:+g._visionK.toFixed(2), uV:u.uVision.value, uK:+u.uVisionK.value.toFixed(2), shown:g._heatShown, grpVis:!!(g._heatGrp&&g._heatGrp.visible) };
    p.alive=true; for(let i=0;i<4;i++) g.updateWeather(0.05); // 缓存部分淡入
    return o;
  })())`));
  chk('夜视激活条件消失（玩家阵亡）：_visionTarget/mode/k 归零、uVisionK=0、热能组隐藏且 _heatShown=0',
    off.target === 0 && off.mode === 0 && off.k === 0 && off.uV === 0 && off.uK === 0 && off.shown === 0 && off.grpVis === false, off);

  // B5. 热成像开镜同样显示敌方热能（uVision=2）
  const th = J(await ev(`JSON.stringify((()=>{
    const g=G.Game,p=g.player; p.wdef.optic='thermal'; p.adsHeld=true; p.adsK=0.8; g.camSnap=true;
    for(let i=0;i<35;i++){ g.updateCamera(0.05); g.updateWeather(0.05); }
    const o={ optic:p.wdef.optic, target:g._visionTarget, mode:g._visionMode, k:+g._visionK.toFixed(2), uV:g.fxMat.uniforms.uVision.value, shown:g._heatShown, grpVis:!!(g._heatGrp&&g._heatGrp.visible) };
    p.adsHeld=false; p.adsK=0; p.wdef.optic='nvg';
    return o;
  })())`));
  chk('热成像开镜（ADS 0.8）：uVision=2 橙黄热源，同时显示 3 个敌方热能剪影', th.optic === 'thermal' && th.target === 2 && th.mode === 2 && th.k === 1 && th.uV === 2 && th.shown === 3 && th.grpVis === true, th);

  // B6. 实机截图：夜间沙漠 + 夜视仪绿色视野 + 前方 3 名敌人橙黄热能剪影
  await ev(`(()=>{ const g=G.Game,p=g.player; p.autoBattle=false; p.smart=false; p.fireHeld=false; p.adsHeld=false; p.adsK=0; p.alive=true; p.pos.set(window._t232.bx, window._t232.gy(window._t232.bx,window._t232.bz), window._t232.bz); p.yaw=window._t232.yaw; p.pitch=0; g.camSnap=true; if(G.UI&&G.UI.hideGroupTip) G.UI.hideGroupTip(); g.paused=false; })()`);
  await wait(1100);
  const shot = J(await ev(`JSON.stringify((()=>{ const g=G.Game; return { shown:g._heatShown, k:+g._visionK.toFixed(2), mode:g._visionMode, target:g._visionTarget, err:0 }; })())`));
  await b.shot(DIR + 't232_night_nvg_heat_pc.png');
  chk('实机循环 1.1s 截图：夜视激活且 3 个敌方热能剪影仍显示（无脚本错误）', shot.mode === 1 && shot.k === 1 && shot.shown === 3 && b.errors.length === 0, { shot, errs: b.errors.slice(0, 3) });

  // B7. cleanupBattle 清理 + 手机池上限 16 + 纹理缓存复用
  const cl = J(await ev(`JSON.stringify((()=>{
    const g=G.Game; const t1=G.heatSilhouetteTex(), t2=G.heatSilhouetteTex();
    g.paused=true; g.cleanupBattle();
    const o={ grp:g._heatGrp, sprites:g._heatSprites, mat:g._heatMat, shown:g._heatShown, k:g._visionK, mode:g._visionMode, uV:g.fxMat.uniforms.uVision.value, uK:g.fxMat.uniforms.uVisionK.value, sameTex:t1===t2, texName:t1&&t1.name, texW:t1&&t1.image&&t1.image.width, texH:t1&&t1.image&&t1.image.height };
    g.isTouch=true; const pool=g._ensureHeatPool(); o.mobilePool=pool.length; o.mobileMat=pool[0]&&pool[0].material&&pool[0].material.name; g._clearHeatFx(); g.isTouch=false;
    o.afterClear=!g._heatGrp && !g._heatSprites && g._heatShown===0;
    return o;
  })())`));
  chk('cleanupBattle 清理热能组/池/材质与视觉状态；纹理缓存复用（64×128 heatSilhouette）；手机池 16',
    cl.grp === null && cl.sprites === null && cl.mat === null && cl.shown === 0 && cl.k === 0 && cl.mode === 0 && cl.uV === 0 && cl.uK === 0 && cl.sameTex === true && cl.texName === 'heatSilhouette' && cl.texW === 64 && cl.texH === 128 && cl.mobilePool === 16 && cl.mobileMat === 'heatMarkerMat' && cl.afterClear === true, cl);

  chk('运行全程无脚本错误', b.errors.length === 0, b.errors.slice(0, 5));
} finally {
  try { await b.close(); } catch (e) { }
}
console.log(`\n== t232_batch191: ${pass} pass / ${fail} fail ==`);
if (fail) { console.log('FAILS: ' + fails.join(' | ')); process.exit(1); }
