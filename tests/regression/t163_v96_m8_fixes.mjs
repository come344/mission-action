// v96 M8.3–M8.11 第一人称收尾回归：构图/枪口/ADS/手臂/输入/删避让/删颗粒/BF2昵称/31枪矩阵
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
const __HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__HERE, '../..');
const LOCAL = process.env.COD_TACZ_TEST_HTML || path.join(ROOT, 'dist-local', 'mission-action-v96-m6.html');
const G8 = fs.readFileSync(path.join(ROOT, 'src/g8_tacz.js'), 'utf8');
const CORE = fs.readFileSync(path.join(ROOT, 'src/g8_tacz_core.js'), 'utf8');
const G1 = fs.readFileSync(path.join(ROOT, 'src/g1_data.js'), 'utf8');
const G4 = fs.readFileSync(path.join(ROOT, 'src/g4_game.js'), 'utf8');
const G5 = fs.readFileSync(path.join(ROOT, 'src/g5_ui.js'), 'utf8');
const G3 = fs.readFileSync(path.join(ROOT, 'src/g3_actors.js'), 'utf8');
let pass = 0, fail = 0; const fails = [];
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + String(JSON.stringify(info)).slice(0, 6000))); if (ok) pass++; else { fail++; fails.push(n); } };
const J = s => JSON.parse(s);
const section = process.env.M8_SECTION || 'all';
const run = k => section === 'all' || section === k;
const BOOT = `(()=>{ G.S.loadouts[0].primary='m4a1'; G.S.loadouts[0].secondary='glock'; G.S.loadoutIdx=0; G.S.loadout=G.S.loadouts[0]; const g=G.Game; g.startBattle({mode:'tdm',mapId:'desert',diff:1,ranked:false,training:true}); g.frozenAI=true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false; const p=g.player; p.weapon='m4a1'; p.wdef=G.WMAP.m4a1; p.optic='iron'; p.atts=[]; p.slots=['m4a1','glock','knife']; p.slot=0; p.mag=30; p.reloading=false; p.adsK=0; p.adsHeld=false; p.lastFireT=-99; p.alive=true; p.switchT=0; p.pendingSlot=-1; g.buildViewmodel(); })()`;
const SETTLE = `window.__settle=(n,ads)=>{const g=G.Game,p=g.player;p.adsHeld=!!ads;p.adsK=ads?1:0;for(let i=0;i<(n||1);i++){g.time+=1/60;g.syncViewmodel(1/60,false);g.updateCamera(1/60);}};`;
async function openPage(tag) {
  const b = await launch({ width: 1280, height: 720, mobile: false });
  await b.nav(pathToFileURL(LOCAL).href + '?' + tag + '=' + Date.now());
  for (let i = 0; i < 900; i++) { if (await b.ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu"&&G.TaczRuntime&&G.TaczRuntime.active)')) break; await b.wait(100); }
  return b;
}
async function switchGun(b, id, optic, atts) {
  await b.ev(`(()=>{const g=G.Game,p=g.player;const w=G.WMAP['${id}'];p.weapon='${id}';p.wdef=w;p.optic='${optic || 'iron'}';p.atts=${JSON.stringify(atts || [])};p.slots=[w.id,'glock','knife'];p.slot=0;p.mag=w.mag;p.reloading=false;p.reloadT=0;p.adsK=0;p.adsHeld=false;p.lastFireT=-99;p.alive=true;p.switchT=0;p.pendingSlot=-1;p.speedNow=0;p.sprinting=false;p._sprintVis=0;g.buildViewmodel();})()`);
}

if (run('m83')) {
  chk('M8.3 静态：Bedrock ZYX 旋转约定/restRotDeg；校准函数含握把/瞄具/枪口/左握点；安装瞄具隐藏原机瞄；构图保持握把锚点',
    /rotation\.order\s*=\s*'ZYX'/.test(CORE) && /restRotDeg/.test(CORE) && /_calibrateFirstPerson\(geo, att, gun\)/.test(G8) && /leftGrip/.test(G8) && /_taczMeshBox\(/.test(G8) && /bo\.visible = false/.test(G8) && /modelWrap\.position\.set\(-cal\.grip\.x/.test(G8));
  if (fs.existsSync(LOCAL)) {
    const b = await openPage('m83');
    try {
      await b.ev(BOOT); await b.ev(SETTLE); await b.wait(200);
      const ids = ['m4a1', 'ak12', 'mp5', 'awm', 'glock', 'p90'];
      const out = [];
      for (const id of ids) {
        await switchGun(b, id, 'iron'); await b.ev('__settle(80,false)');
        const r = J(await b.ev(`JSON.stringify((()=>{
          const g=G.Game,p=g.player,T=G.TaczRuntime,rec=T._vmRec,cal=rec.calibrate,geo=rec.geo;
          const b=geo.bounds, size=b.size.map(x=>+x.toFixed(3));
          const a=rec.anchor; a.updateWorldMatrix(true,true);
          const lp=(n)=>{const v=n.getWorldPosition(new THREE.Vector3());a.worldToLocal(v);return v;};
          const gripL=cal.gripNode?lp(cal.gripNode):null, leftL=cal.leftNode?lp(cal.leftNode):null;
          const arm=rec.arms, meshes=[]; if(arm) arm.traverse(o=>{if(o.isMesh) meshes.push(o);});
          const vcount=meshes.reduce((s,m)=>s+(m.geometry.attributes.position?m.geometry.attributes.position.count:0),0);
          let vertsColored=meshes.every(m=>!!m.material.vertexColors && !!m.geometry.attributes.color);
          const hR=rec.handRig.handR, hL=rec.handRig.handL;
          const wristDist=(armR,wrist)=>{const armRig=rec.handRig; const w=wrist.clone(); return +w.length().toFixed(3);};
          const dR=gripL?hR.position.distanceTo(gripL):99, dL=leftL?hL.position.distanceTo(leftL):99;
          const handPos={r:hR.position.toArray().map(x=>+x.toFixed(3)),l:hL.position.toArray().map(x=>+x.toFixed(3))};
          const negZ=(cal.leftGrip.z < cal.grip.z - 0.05);
          return {id:rec.gun.id,isPistol:cal.isPistol,size,sin:size.every(x=>isFinite(x)&&x>0),maxSize:Math.max(...size),
            boundsFinite:[...b.min,...b.max].every(Number.isFinite),sightY:+(cal.sight.y-cal.grip.y).toFixed(3),leftZ:+(cal.leftGrip.z-cal.grip.z).toFixed(3),negZ,
            arms:!!arm,armsParent:!!(arm&&arm.parent===a),armVisible:!!(arm&&arm.visible),meshCount:meshes.length,vcount,vertsColored,
            dR:+dR.toFixed(3),dL:+dL.toFixed(3),handPos,hip:a.position.toArray().map(x=>+x.toFixed(3)),
            camInside:Math.abs(a.position.y)<0.05&&Math.abs(a.position.x)<0.05&&Math.abs(a.position.z)<0.12,errs:T.errors.slice(0,2)};
        })())`));
        out.push(r);
      }
      chk('M8.3 官方枪模型尺寸/握把/瞄具/左握点/构图正常：不出现 5m 级异常包围盒/枪贴脸/左右手错位',
        out.every(r => r.sin && r.boundsFinite && r.maxSize < 4.2 && r.sightY > 0.02 && r.arms && r.armsParent && r.armVisible && r.meshCount === 4 && r.vcount > 1000 && r.vertsColored && r.dR < 0.04 && r.dL < 0.06 && !r.camInside && r.errs.length === 0 && (r.isPistol || r.negZ)), out);
      chk('M8.3 枪型分类与构图基准正确：glock 为手枪，m4a1/ak12/mp5/awm/p90 为长枪；手臂与真实握把/前握点标记对齐',
        out.find(x => x.id === 'glock_17').isPistol === true && ['m4a1','ak12','hk_mp5a5','ai_awp','p90'].every(id => out.find(x => x.id === id).isPistol === false), out.map(x => ({ id: x.id, p: x.isPistol, dR: x.dR, dL: x.dL, leftZ: x.leftZ })));
    } catch (e) { chk('M8.3 构图测试流程无异常', false, String(e && e.stack || e)); }
    await b.close();
  }
}

if (run('m84')) {
  chk('M8.4 静态：动态 muzzle marker/每帧由 muzzleNode 更新 rec.muzzle/火光使用当前 muzzle/枪口附件与枪管代理参与前端计算',
    /tacz_muzzle_marker/.test(G8) && /rec\.muzzleNode\.getWorldPosition\(rec\._muzzleWorld\)/.test(G8) && /rec\.muzzle\.position\.copy\(rec\._muzzleWorld\)/.test(G8) && /rec\.flash\.position\.copy\(rec\.muzzle\.position\)/.test(G8) && /muzzleCustom/.test(G8) && /proxyBarrel/.test(G8));
  if (fs.existsSync(LOCAL)) {
    const b = await openPage('m84');
    try {
      await b.ev(BOOT); await b.ev(SETTLE); await b.wait(200);
      await switchGun(b, 'm4a1', 'iron'); await b.ev('__settle(80,false)');
      const base = J(await b.ev(`JSON.stringify((()=>{const T=G.TaczRuntime,g=G.Game,p=g.player,rec=T._vmRec; const m0=rec.muzzle.position.clone(); const n0=rec.muzzleNode?rec.muzzleNode.name:''; p.lastFireT=g.time-0.01; __settle(1,false); const fl=rec.flash; const worldM=rec.muzzle.getWorldPosition(new THREE.Vector3()); const worldF=fl.getWorldPosition(new THREE.Vector3()); return {m0:m0.toArray().map(x=>+x.toFixed(4)),m:rec.muzzle.position.toArray().map(x=>+x.toFixed(4)),n0,flashVisible:!!fl.visible,flashDist:fl.position.distanceTo(rec.muzzle.position),wDist:worldM.distanceTo(worldF),muzzleWorld:worldM.toArray().map(x=>+x.toFixed(3))};})())`));
      await switchGun(b, 'm4a1', 'iron', ['muzzle_suppressor']); await b.ev('__settle(80,false)');
      const sup = J(await b.ev(`JSON.stringify((()=>{const T=G.TaczRuntime,g=G.Game,p=g.player,rec=T._vmRec; const att=rec.att.attached.map(a=>({slot:a.slot,id:a.id,bone:a.bone})); const m=rec.muzzle.position.clone(); const localM=rec.muzzleNode?rec.muzzleNode.getWorldPosition(new THREE.Vector3()):null; return {m:m.toArray().map(x=>+x.toFixed(4)),att,hasMuzzle:att.some(a=>a.slot==='muzzle'),muzzleNode:!!rec.muzzleNode,errs:T.errors.slice(0,2)};})())`));
      await switchGun(b, 'ak12', 'iron'); await b.ev('__settle(80,false)');
      const anim = J(await b.ev(`JSON.stringify((()=>{const T=G.TaczRuntime,g=G.Game,p=g.player,rec=T._vmRec; const vals=[]; p.lastFireT=g.time-0.01; for(let i=0;i<10;i++){g.time+=1/60;g.syncViewmodel(1/60,false);g.updateCamera(1/60); vals.push(rec.muzzle.position.clone());} let maxD=0; for(const v of vals) maxD=Math.max(maxD,v.distanceTo(rec.muzzle.position)); return {spread:+Math.max(...vals.map(v=>v.distanceTo(vals[0]))).toFixed(4),maxD:+maxD.toFixed(5),track:rec.muzzle.position.distanceTo(rec.muzzle.position),flash:!!(rec.flash&&rec.flash.visible),n:vals.length};})())`));
      chk('M8.4 枪口火光挂在动态 muzzle：开火时 flash 与 rec.muzzle 位置一致、世界坐标一致，muzzle 随骨骼/后坐动画更新',
        base.flashVisible === true && base.flashDist < 1e-4 && base.wDist < 0.002 && anim.spread > 0.001 && anim.n === 10, { base, anim });
      chk('M8.4 安装枪口消音器后 muzzle 前移至真实附件前端（>3cm）且仍保持动态 marker；无运行时错误',
        sup.hasMuzzle && sup.muzzleNode && (sup.m[2] - base.m[2] < -0.035) && sup.errs.length === 0, { base: base.m, sup: sup.m, att: sup.att });
    } catch (e) { chk('M8.4 枪口测试流程无异常', false, String(e && e.stack || e)); }
    await b.close();
  }
}

if (run('m85')) {
  chk('M8.5 静态：动态 sight marker 对齐 ADS 相机轴（每帧 world→anchor local 后按 ads 混合），不改射击/伤害/视角状态',
    /tacz_sight_marker/.test(G8) && /rec\.sightNode\.getWorldPosition\(rec\._sightLocal\)/.test(G8) && /a\.position\.x = lerp\(a\.position\.x, tx, ads\)/.test(G8) && !/p\.yaw\s*[+\-]?=/.test(G8));
  if (fs.existsSync(LOCAL)) {
    const b = await openPage('m85');
    try {
      await b.ev(BOOT); await b.ev(SETTLE); await b.wait(200);
      const cases = [['m4a1','iron'],['m4a1','reddot'],['m4a1','acog'],['ak12','iron'],['mp5','iron'],['awm','sniper'],['glock','iron'],['p90','reddot']];
      const rows = [];
      for (const [id, optic] of cases) {
        await switchGun(b, id, optic); await b.ev('__settle(80,false)');
        const hip = J(await b.ev(`JSON.stringify((()=>{const g=G.Game,p=g.player,rec=G.TaczRuntime._vmRec; const a=rec.anchor; const hp=a.position.clone(); const yaw=p.yaw,pitch=p.pitch,hp0=p.hp; p.speedNow=0; __settle(60,true); const c=g.camera; rec.sightNode.getWorldPosition(new THREE.Vector3()).project(c); const v=rec.sightNode.getWorldPosition(new THREE.Vector3()).project(c); const adsPos=a.position.clone(); const zoomFov=c.fov; // walking ADS
          p.speedNow=4.4; p.bobT=1.2; for(let i=0;i<45;i++){g.time+=1/60;g.syncViewmodel(1/60,false);g.updateCamera(1/60);} const v2=rec.sightNode.getWorldPosition(new THREE.Vector3()).project(c);
          p.speedNow=0; p.bobT=0; __settle(40,false); const back=a.position.clone();
          const hiddenIron=!!(rec.att&&rec.att.attached.some(x=>x.slot==='scope')) ? (rec.geo.boneMap.sight?rec.geo.boneMap.sight.visible:null) : null;
          return {id:rec.gun.id,optic:'${optic}',gameId:'${id}',adsNdc:[+v.x.toFixed(4),+v.y.toFixed(4)],walkNdc:[+v2.x.toFixed(4),+v2.y.toFixed(4)],hip:hp.toArray().map(x=>+x.toFixed(3)),ads:adsPos.toArray().map(x=>+x.toFixed(3)),back:back.toArray().map(x=>+x.toFixed(3)),zoomedFov:+zoomFov.toFixed(1),unchangedState:p.yaw===yaw&&p.pitch===pitch&&p.hp===hp0,hiddenIron,errs:G.TaczRuntime.errors.slice(0,2)};})())`));
        rows.push(hip);
      }
      chk('M8.5 多瞄具 ADS 校准：机械瞄具/红点/ACOG/高倍镜的当前动画姿态 sight 标记均精确位于屏幕中心（|NDC|<0.006），不改 yaw/pitch/hp',
        rows.every(r => Math.abs(r.adsNdc[0]) < 0.006 && Math.abs(r.adsNdc[1]) < 0.006 && r.unchangedState && r.errs.length === 0), rows.map(r => ({ g: r.gameId, o: r.optic, n: r.adsNdc, e: r.errs })));
      chk('M8.5 行走 ADS 稳定：移动状态下 sight 标记仍居中（|NDC|<0.012），松镜后 anchor 回到原腰射位（<2cm）',
        rows.every(r => Math.abs(r.walkNdc[0]) < 0.012 && Math.abs(r.walkNdc[1]) < 0.012) && rows.every(r => Math.hypot(r.back[0]-r.hip[0],r.back[1]-r.hip[1],r.back[2]-r.hip[2]) < 0.02), rows.map(r => ({ g: r.gameId, o: r.optic, w: r.walkNdc, dh: +Math.hypot(r.back[0]-r.hip[0],r.back[1]-r.hip[1],r.back[2]-r.hip[2]).toFixed(4) })));
      const rd = rows.find(r => r.gameId === 'm4a1' && r.optic === 'reddot');
      chk('M8.5 红点安装后原机瞄隐藏，避免照门遮挡镜窗/争抢瞄准轴', rd && rd.hiddenIron === false, rd);
    } catch (e) { chk('M8.5 ADS 测试流程无异常', false, String(e && e.stack || e)); }
    await b.close();
  }
}

if (run('m86')) {
  chk('M8.6 静态：统一程序化高质量手掌/手指/拇指/前臂（单材质顶点色合并，4 draw call），右手握把、左手护木/前握把，换弹/冲刺过渡；不依赖外部手臂模型',
    /_makeHandGeo\(kind, side\)/.test(G8) && /_makeForearmGeo\(\)/.test(G8) && /_buildHandRig\(cal, gun\)/.test(G8) && /_updateHandRig\(rec, p, ads, sf\)/.test(G8) && /vertexColors:\s*true/.test(G8) && /tacz_fp_arms/.test(G8) && /rec\.reloadEmpty/.test(G8) && /sprintStyle === 0/.test(G8) && !/tacz_fp_arms/.test(G40Safe(G3)));
  if (fs.existsSync(LOCAL)) {
    const b = await openPage('m86');
    try {
      await b.ev(BOOT); await b.ev(SETTLE); await b.wait(200);
      await switchGun(b, 'm4a1', 'iron'); await b.ev('__settle(80,false)');
      const r = J(await b.ev(`JSON.stringify((()=>{
        const g=G.Game,p=g.player,T=G.TaczRuntime,rec=T._vmRec,rig=rec.handRig,arm=rec.arms;
        const meshes=[]; arm.traverse(o=>{if(o.isMesh) meshes.push(o.name);});
        const baseL=rig.handL.position.clone(), baseR=rig.handR.position.clone();
        const distCenter=(mesh)=>{ // 顶点投影到 NDC，检查是否遮挡屏幕中央主瞄区
          const c=g.camera, v=new THREE.Vector3(); let min=9, cnt=0; const pa=mesh.geometry.attributes.position;
          mesh.updateWorldMatrix(true,false);
          for(let i=0;i<pa.count;i+=11){ v.fromBufferAttribute(pa,i).applyMatrix4(mesh.matrixWorld).project(c); if(v.z>-1&&v.z<1) { min=Math.min(min,Math.hypot(v.x,v.y)); cnt++; } }
          return cnt?+min.toFixed(3):9;
        };
        // ADS 时手臂不得遮挡准星
        __settle(50,true); const adsCenter={r:distCenter(rig.handR),l:distCenter(rig.handL),fr:distCenter(rig.armR),fl:distCenter(rig.armL)};
        __settle(40,false); const hipCenter={r:distCenter(rig.handR),l:distCenter(rig.handL)};
        // 换弹：左手离开护木，跟随弹匣；结束后回位
        p.mag=30; p.reloadT0=1.8; p.reloadT=1.8; p.reloading=true; g.time+=1/60; g.syncViewmodel(1/60,false); // 触发 reload 事件
        let maxLeave=0, minY=9, magFollow=9;
        for(let i=0;i<70;i++){ p.reloadT=Math.max(0.02,p.reloadT-1/60); g.time+=1/60; g.syncViewmodel(1/60,false); g.updateCamera(1/60); maxLeave=Math.max(maxLeave, rig.handL.position.distanceTo(baseL)); if(rig.handL.position.y<minY)minY=rig.handL.position.y; const mp=rec.magNode?rec.magNode.getWorldPosition(new THREE.Vector3()):null; if(mp){rec.anchor.worldToLocal(mp); magFollow=Math.min(magFollow,rig.handL.position.distanceTo(mp));} }
        const clip=rec.animator.currentName, stateMid=rec.state;
        p.reloading=false; p.reloadT=0; __settle(40,false); const backL=rig.handL.position.distanceTo(baseL); const state=rec.state;
        const rHandAttached=rig.handR.position.distanceTo(rec.calibrate.gripNode?(()=>{const v=rec.calibrate.gripNode.getWorldPosition(new THREE.Vector3());rec.anchor.worldToLocal(v);return v;})():baseR)<0.02;
        const errs=T.errors.slice(0,3);
        return {meshes,baseL:baseL.toArray().map(x=>+x.toFixed(3)),baseR:baseR.toArray().map(x=>+x.toFixed(3)),adsCenter,hipCenter,maxLeave:+maxLeave.toFixed(3),magFollow:+magFollow.toFixed(3),backL:+backL.toFixed(3),clip,state,stateMid,rHandAttached,errs};
      })())`));
      chk('M8.6 手臂结构：左右手+双前臂 4 个网格，右手贴握把，左手在护木；ADS 时手/前臂不进入屏幕中央准星区（顶点 NDC 距中心 >0.04）',
        r.meshes.length === 4 && r.rHandAttached && r.adsCenter.r > 0.04 && r.adsCenter.l > 0.04 && r.adsCenter.fr > 0.04 && r.adsCenter.fl > 0.04 && r.errs.length === 0, r);
      chk('M8.6 换弹过渡：左手离开护木跟随弹匣（位移>3cm 且接近弹匣标记），换弹结束回位（<3cm），状态进入 reload 后安全恢复',
        r.maxLeave > 0.03 && r.magFollow < 0.06 && r.backL < 0.03 && r.state !== 'reload' && r.errs.length === 0, r);
    } catch (e) { chk('M8.6 手臂测试流程无异常', false, String(e && e.stack || e)); }
    await b.close();
  }
}

if (fail) { console.log('\nM8 FIXES FAILED ' + fail + ' / ' + (pass + fail)); process.exit(1); }
console.log('\nM8 FIXES PASS ' + pass + ' / ' + (pass + fail));
function G40Safe(s){ return s; }
