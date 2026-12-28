// 第 57 批验收：人物各种穿模墙修复 ——
// ① 站立/半蹲碰撞半径覆盖肩宽；② 匍匐胶囊碰撞 + 模型居中 + 转身扫墙解算；
// ③ 滑铲胶囊 + 贴墙自动前移安全身位 / 夹角拒绝；④ 翻越弧线全路径校验（侧墙/低顶）；
// ⑤ 第三人称相机 3D 球扫掠防穿（背后墙/侧墙/低门楣）+ 瞄准同步；⑥ 人机可视阻尼防穿墙；
// ⑦ 全部地图出生点 0.46m 安全距离；⑧ 手机横屏回归。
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

const p = await launch({ width: 1280, height: 768 });
try {
  await p.ev(`localStorage.removeItem('cod_op_save_v1')`).catch(() => {});
  await p.nav(url);
  for (let i = 0; i < 150; i++) { if (await p.ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await p.wait(100); }
  chk('启动无脚本错误', p.errors.length === 0, p.errors.slice(0, 3));
  await p.ev(`G.S.settings.thirdPerson=false; G.S.settings.smart=false; G.S.settings.autoBattle=false; G.S.settings.autoPath=false; G.S.settings.smartADS=false; G.S.settings.smartFire=false; G.Game.startBattle({mode:'tdm',mapId:'desert',diff:1,ranked:false});`);
  for (let i = 0; i < 300; i++) { if (await p.ev("G.Game.subState==='playing'")) break; await p.wait(100); }
  await p.ev(`(()=>{const g=G.Game; if(g.subState!=='playing'){ g.subState='playing'; g.countdown=0; g.playerLocked=false; } g.paused=true; g.frozenAI=true; g.playerLocked=false; window._origCols=g.map.colliders; g.map.colliders=[]; g.shake=0; window._origSmart={smart:g.player.smart,auto:g.player.autoBattle,ap:g.player.autoPath}; g.player.smart=false; g.player.autoBattle=false; g.player.autoPath=false;})()`);

  // ---------- 1. 碰撞体与站立/半蹲贴墙 ----------
  const standRes = J(await p.ev(`JSON.stringify((()=>{
    const g=G.Game,p=g.player;
    const mk=(x1,x2,z1,z2,y0,y1)=>({minx:x1,maxx:x2,minz:z1,maxz:z2,miny:y0,maxy:y1,top:y1,shape:'box',kind:'wall'});
    const reset=(x,z,yaw,st)=>{ p.pos.set(x,0,z); p.yaw=yaw||0; p.pitch=0; p.stance=st||'stand'; p._stVis=0; p.eyeH=1.56; p.vaultT=0; p.vaultCd=0; p.slideT=0; p.slideCd=0; p.onGround=true; p.vy=0; p.medT=0; p.medUses=3; p.switchT=0; p.reloading=false; p.adsK=0; p.adsHeld=false; p.fireHeld=false; p.alive=true; p.vehicle=null; p.hp=p.maxHp; p.sprinting=false; p.vel.x=0; p.vel.z=0; p.speedNow=0; p.kick=0; p.kickYaw=0; p.bobT=0; g.keys={}; g.input.jump=false; g.input.slide=false; g.input.sprintHeld=false; g.input.sprintTouch=false; g.input.sprintLatch=false; };
    window._mkWall=mk; window._resetP=reset;
    const r={r:G.BODY_R, sr:G.SLIDE_R, sh:G.SLIDE_HALF, ph:G.PRONE_HALF, pr:G.PRONE_R, hasCamSweep:typeof G.camSweep==='function', hasCapsule:typeof g.thirdCamBase==='function'};
    // 站立贴墙
    g.map.colliders=[mk(-1.5,1.5,-0.74,-0.5,0,3)];
    reset(0,0,0,'stand'); g.keys={KeyW:true};
    for(let i=0;i<70;i++) g.updatePlayer(0.03);
    r.stand={z:+p.pos.z.toFixed(3), gap:+(p.pos.z+0.5).toFixed(3)};
    // 半蹲贴墙
    reset(0,0,0,'crouch'); g.keys={KeyW:true};
    for(let i=0;i<70;i++) g.updatePlayer(0.03);
    r.crouch={z:+p.pos.z.toFixed(3), gap:+(p.pos.z+0.5).toFixed(3), stance:p.stance};
    // 贴墙按趴下应被拒绝（趴下需要 2m 身位）
    const prDeny=p.setStance('prone');
    r.prDeny={ret:prDeny, stance:p.stance};
    // 开放区按趴下成功
    g.map.colliders=[]; reset(0,0,0,'stand'); p.setStance('prone');
    r.prOpen=p.stance;
    return r;
  })())`));
  chk('碰撞体常量：站立/半蹲 0.45m 覆盖肩宽，匍匐 2m 胶囊，滑铲加长，相机球扫掠可用', standRes.r === 0.45 && standRes.ph === 0.56 && standRes.pr === 0.44 && standRes.sh === 0.46 && standRes.sr === 0.42 && standRes.hasCamSweep && standRes.hasCapsule, standRes);
  chk('站立贴墙推进：角色被挡在墙外至少 0.45m（不再肩膀插墙）', standRes.stand.gap >= 0.44 && standRes.stand.gap < 0.47, standRes.stand);
  chk('半蹲贴墙推进：同样保持 0.45m 安全间距', standRes.crouch.stance === 'crouch' && standRes.crouch.gap >= 0.44 && standRes.crouch.gap < 0.47, standRes.crouch);
  chk('贴墙空间不足时拒绝趴下（防止头脚瞬间插墙）', standRes.prDeny.ret === false && standRes.prDeny.stance === 'crouch', standRes.prDeny);
  chk('开阔地可以正常趴下', standRes.prOpen === 'prone', standRes);

  // ---------- 2. 匍匐胶囊：前进顶墙 / 转身扫墙 / 模型居中 / 人机同样生效 ----------
  const proneRes = J(await p.ev(`JSON.stringify((()=>{
    const g=G.Game,p=g.player, mk=window._mkWall, reset=window._resetP;
    if(!p.mesh) p.ensureMesh();
    const r={};
    // 前进顶墙
    g.map.colliders=[mk(-1.5,1.5,-3.0,-2.8,0,3)];
    reset(0,0,0,'stand'); p.setStance('prone'); g.keys={KeyW:true};
    for(let i=0;i<90;i++) g.updatePlayer(0.04);
    r.fwd={z:+p.pos.z.toFixed(3), clear:G.capsuleClear(g.map,p.pos.x,p.pos.z,p.yaw,G.PRONE_HALF,G.PRONE_R), stance:p.stance};
    // 模型原点后移：头/脚以逻辑坐标为中心（yaw=0 时模型 z = pos.z + 0.82）
    for(let i=0;i<30;i++) p.updateStanceVis(0.05);
    p.animate(0.05);
    r.pose={stVis:+p._stVis.toFixed(2), meshZ:+p.mesh.position.z.toFixed(3), posZ:+p.pos.z.toFixed(3), shift:+(p.mesh.position.z-p.pos.z).toFixed(3)};
    // 转身扫墙：先沿 z 轴趴下，再转向 -x，胶囊应把整个人推离侧墙
    g.map.colliders=[mk(-1.1,-0.9,-2,2,0,3)];
    reset(0,0,0,'stand'); const ok=p.setStance('prone'); p.yaw=Math.PI/2;
    for(let i=0;i<4;i++) g.updatePlayer(0.016);
    r.sweep={ok, x:+p.pos.x.toFixed(3), clear:G.capsuleClear(g.map,p.pos.x,p.pos.z,p.yaw,G.PRONE_HALF,G.PRONE_R)};
    // 人机同样拒绝贴墙趴下 + 人机可视阻尼穿墙纠正
    const b=g.actors.find(a=>a.isBot);
    if(b){
      g.map.colliders=[mk(-1.5,1.5,-0.7,-0.4,0,3)];
      b.stance='stand'; b._stVis=0; b.pos.set(0,0,0); b.yaw=0;
      const bd=b.setStance('prone');
      g.map.colliders=[mk(0.5,0.8,-3,3,0,3)];
      b.stance='stand'; b._stVis=0; b.pos.set(0,0,0); b.yaw=0; b._visX=0.45; b._visZ=0; b.alive=true;
      b.animate(0.016);
      r.bot={deny:bd, stance:b.stance, visX:+b.mesh.position.x.toFixed(3)};
    }
    return r;
  })())`));
  chk('匍匐前进顶墙：中心停在安全线（前沿 ≥ 墙外 1.0m），胶囊无重叠', proneRes.fwd.stance === 'prone' && Math.abs(proneRes.fwd.z - (-1.8)) <= 0.04 && proneRes.fwd.clear, proneRes.fwd);
  chk('匍匐模型以逻辑坐标为中心（原点后移约 0.82m，头脚不再只向前伸）', Math.abs(proneRes.pose.shift - 0.82) < 0.08 && proneRes.pose.stVis >= 1.9, proneRes.pose);
  chk('匍匐原地转向：侧墙扫到时胶囊把人物推出，不再把头扫进墙', proneRes.sweep.ok && proneRes.sweep.x >= 0.06 && proneRes.sweep.clear, proneRes.sweep);
  chk('人机贴墙同样拒绝趴下', proneRes.bot && proneRes.bot.deny === false && proneRes.bot.stance === 'stand', proneRes.bot);
  chk('人机可视化阻尼插值也过碰撞体（不会因视觉滞后钻进墙）', proneRes.bot && proneRes.bot.visX <= 0.08, proneRes.bot);

  // ---------- 3. 滑铲：贴墙自动前移 / 夹角拒绝 / 撞墙提前收身 ----------
  const slideRes = J(await p.ev(`JSON.stringify((()=>{
    const g=G.Game,p=g.player, mk=window._mkWall, reset=window._resetP;
    const r={};
    // 3.1 滑向正前方墙
    g.map.colliders=[mk(-1.5,1.5,-3.0,-2.8,0,3)];
    reset(0,0,0,'stand'); p.slideCd=0;
    const ok=g.startSlide(p,0,-1); g.keys={};
    let minZ=0;
    for(let i=0;i<55;i++){ g.updatePlayer(0.025); if(p.pos.z<minZ) minZ=p.pos.z; }
    r.front={ok, minZ:+minZ.toFixed(3), z:+p.pos.z.toFixed(3), slideT:+p.slideT.toFixed(2), clear:G.capsuleClear(g.map,p.pos.x,p.pos.z,p.yaw,G.SLIDE_HALF,G.SLIDE_R)};
    // 3.2 背后贴墙起滑：自动前移安全身位再滑，不插墙
    g.map.colliders=[mk(-2,2,0.55,0.8,0,3)];
    reset(0,0,0,'stand'); p.slideCd=0;
    const preClear=G.capsuleClear(g.map,0,0,0,G.SLIDE_HALF,G.SLIDE_R);
    const ok2=g.startSlide(p,0,-1);
    r.nudge={preClear, ok:ok2, z:+p.pos.z.toFixed(3), clear:G.capsuleClear(g.map,p.pos.x,p.pos.z,p.yaw,G.SLIDE_HALF,G.SLIDE_R), slideT:+p.slideT.toFixed(2)};
    // 3.3 前后夹墙（滑铲身位放不下）→ 拒绝起滑
    g.map.colliders=[mk(-2,2,-0.6,-0.5,0,3), mk(-2,2,0.55,0.8,0,3)];
    reset(0,0,0,'stand'); p.slideCd=0;
    const ok3=g.startSlide(p,0,-1);
    r.pinch={ok:ok3, slideT:+p.slideT.toFixed(2), clear:G.capsuleClear(g.map,p.pos.x,p.pos.z,p.yaw,G.SLIDE_HALF,G.SLIDE_R)};
    // 3.4 人机同样规则
    const b=g.actors.find(a=>a.isBot);
    g.map.colliders=[mk(-2,2,0.55,0.8,0,3)];
    reset(0,0,0,'stand'); b.stance='stand'; b.pos.set(0,0,0); b.yaw=0; b.slideT=0; b.slideCd=0; b.onGround=true; b.medT=0; b.alive=true;
    const okb=g.startSlide(b,0,-1);
    r.bot={ok:okb, z:+b.pos.z.toFixed(3), clear:G.capsuleClear(g.map,b.pos.x,b.pos.z,b.yaw,G.SLIDE_HALF,G.SLIDE_R), slideT:+b.slideT.toFixed(2)};
    return r;
  })())`));
  chk('滑铲撞墙：整个滑铲身位（后仰上身/腿）停在墙外 0.88m，并提前收身', slideRes.front.ok && slideRes.front.minZ >= -1.97 && slideRes.front.z < -1.65 && slideRes.front.slideT === 0 && slideRes.front.clear, slideRes.front);
  chk('背后贴墙起滑：先轻推到最近安全身位再滑，不再后仰插墙', slideRes.nudge.preClear === false && slideRes.nudge.ok === true && slideRes.nudge.z <= -0.3 && slideRes.nudge.clear && slideRes.nudge.slideT > 0, slideRes.nudge);
  chk('前后夹墙空间不足：拒绝起滑，避免任何体位插墙', slideRes.pinch.ok === false && slideRes.pinch.clear === false && slideRes.pinch.slideT === 0, slideRes.pinch);
  chk('人机贴墙起滑同样自动让出安全身位', slideRes.bot.ok === true && slideRes.bot.z <= -0.3 && slideRes.bot.clear && slideRes.bot.slideT > 0, slideRes.bot);

  // ---------- 4. 翻越：正常矮箱可翻 / 侧墙挡弧线拒绝 / 低顶挡弧线拒绝 / 翻越全程落地 ----------
  const vaultRes = J(await p.ev(`JSON.stringify((()=>{
    const g=G.Game,p=g.player, mk=window._mkWall, reset=window._resetP;
    const crate=mk(-0.8,0.8,-1.5,-0.9,0,1.0);
    reset(0,0,0,'stand'); g.map.colliders=[crate];
    const v0=G.findVault(g.map,p,0,-1);
    let durRes=null;
    if(v0){
      p.vaultCd=0; p.onGround=true; const started=p.startVault(v0);
      for(let i=0;i<24;i++) p.tickVault(0.05);
      durRes={started, tx:+v0.tx.toFixed(2), x:+p.pos.x.toFixed(2), z:+p.pos.z.toFixed(2), tz:+v0.tz.toFixed(2), y:+p.pos.y.toFixed(2), vaultT:+p.vaultT.toFixed(2), onGround:p.onGround};
    }
    // 侧墙紧贴箱体旁 → 翻越弧线会蹭墙/柱子，必须取消
    g.map.colliders=[crate, mk(0.3,0.6,-1.8,-1.0,0,3)];
    reset(0,0,0,'stand');
    const vSide=G.findVault(g.map,p,0,-1);
    // 落地路径上方有低顶 → 取消
    g.map.colliders=[crate, mk(-1,1,-2.2,-1.9,2.0,2.6)];
    reset(0,0,0,'stand');
    const vTop=G.findVault(g.map,p,0,-1);
    // 正常高墙/厚墙不可翻仍然保持
    g.map.colliders=[mk(-1,1,-1.6,-0.9,0,3.2)];   // 第 101 批：翻越上限提升到 2.925m 后改用 3.2m 高墙验证不可翻
    reset(0,0,0,'stand');
    const vHigh=G.findVault(g.map,p,0,-1);
    return {
      v0: v0?{tx:+v0.tx.toFixed(2), tz:+v0.tz.toFixed(2), top:+v0.top.toFixed(2), peak:+v0.peak.toFixed(2)}:null,
      durRes, vSide:!!vSide, vTop:!!vTop, vHigh:!!vHigh
    };
  })())`));
  chk('矮箱翻越：正常找到翻越点（落点/峰值高度正确）', !!vaultRes.v0 && Math.abs(vaultRes.v0.tx) < 0.1 && vaultRes.v0.tz < -2.2 && vaultRes.v0.peak > 1.1, vaultRes.v0);
  chk('翻越推进全程正常并落到目标点（无穿墙）', vaultRes.durRes && vaultRes.durRes.started && vaultRes.durRes.vaultT === 0 && vaultRes.durRes.onGround && Math.abs(vaultRes.durRes.z - vaultRes.durRes.tz) < 0.02 && Math.abs(vaultRes.durRes.y) < 0.01, vaultRes.durRes);
  chk('翻越弧线旁有高墙/柱子挡路时取消翻越（不再插侧墙）', vaultRes.vSide === false, vaultRes);
  chk('翻越落点上方有低顶/门楣时取消翻越', vaultRes.vTop === false, vaultRes);
  chk('高墙不可翻越规则保持', vaultRes.vHigh === false, vaultRes);

  // ---------- 5. 第三人称相机 3D 防穿 + 瞄准同步 ----------
  const camRes = J(await p.ev(`JSON.stringify((()=>{
    const g=G.Game,p=g.player, mk=window._mkWall, reset=window._resetP;
    G.S.settings.thirdPerson=true;
    const snap=(cols)=>{
      g.map.colliders=cols; g.shake=0; p.speedNow=0; p.bobT=0; p.adsK=0; p.kick=0; p.kickYaw=0;
      g.updateCamera(0.016);
      const c=g.camera.position;
      return {x:+c.x.toFixed(3), y:+c.y.toFixed(3), z:+c.z.toFixed(3), close:!!g._thirdCamClose, meshVis:!!(p.mesh&&p.mesh.visible)};
    };
    const r={};
    reset(0,0,0,'stand'); p.switchT=0; p.reloading=false;
    r.open=snap([]);
    r.back=snap([mk(-3,3,1.0,1.3,0,3)]);
    // 背后墙时瞄准仍同步：thirdCamBase 与实际相机一致、playerAimDir 为单位向量且有限
    const cb=g.thirdCamBase(), c=g.camera.position;
    const ad=g.playerAimDir();
    r.aim={baseCamDist:+Math.hypot(cb.cx-c.x,cb.cy-c.y,cb.cz-c.z).toFixed(4), len:+Math.hypot(ad.x,ad.y,ad.z).toFixed(3), finite:Number.isFinite(ad.x)&&Number.isFinite(ad.y)&&Number.isFinite(ad.z), z:+ad.z.toFixed(2)};
    r.right=snap([mk(0.5,0.8,-2.0,2.5,0,3)]);
    r.lintel=snap([mk(-3,3,1.0,1.2,1.95,2.5)]);
    // 移除障碍恢复原机位
    r.open2=snap([]);
    // 匍匐 + 相机：低机位也不会钻地
    reset(0,0,0,'stand'); g.map.colliders=[]; p.setStance('prone'); for(let i=0;i<30;i++) p.updateStanceVis(0.05);
    r.prone=snap([]);
    return r;
  })())`));
  chk('第三人称空旷处：越肩机位正常（右肩 0.62 / 后拉 3.3 / 高度 2.04），角色可见', Math.abs(camRes.open.x - 0.62) < 0.05 && Math.abs(camRes.open.z - 3.3) < 0.06 && Math.abs(camRes.open.y - 2.04) < 0.06 && camRes.open.close === false && camRes.open.meshVis === true, camRes.open);
  chk('背后贴墙：相机被 3D 球扫掠收近到墙前（z < 0.8），并隐藏自身模型避免镜头钻进身体', camRes.back.z < 0.8 && camRes.back.z > 0.2 && camRes.back.close === true && camRes.back.meshVis === false, camRes.back);
  chk('右侧贴墙：右肩偏移不再把相机送进侧墙（相机 x 留在墙外并留安全距离）', camRes.right.x <= 0.30 && camRes.right.x >= -0.4 && camRes.right.y > 1.4 && camRes.right.y < 2.1, camRes.right);
  chk('低门楣/顶棚下方：相机提前收近，不再从门楣中间穿过去', camRes.lintel.z < 0.95 && camRes.lintel.close === true, camRes.lintel);
  chk('第三人称相机与 thirdCamBase 完全一致（瞄准/弹道同步，方向有限且为单位向量）', camRes.aim.baseCamDist < 0.01 && camRes.aim.len > 0.99 && camRes.aim.len < 1.01 && camRes.aim.finite && camRes.aim.z < -0.5, camRes.aim);
  chk('离开墙体：第三人称机位与角色模型自动恢复', camRes.open2.z > 3.2 && camRes.open2.meshVis === true && camRes.open2.close === false, camRes.open2);
  chk('匍匐低机位不钻地（相机 y 在地面上方）', camRes.prone.y >= 0.21 && camRes.prone.z > 0, camRes.prone);

  // ---------- 6. 全 35 张地图出生点 0.46m 安全距离 ----------
  const mapRes = J(await p.ev(`JSON.stringify((()=>{
    const out={n:0,bad:[],cols:0};
    for(const m of G.MAPS){
      out.n++;
      const map=G.buildMap(m.id); out.cols+=map.colliders.length;
      for(const k of ['a','b']) for(const sp of (map.spawns[k]||[])){
        const r=G.collideStep(map,sp.x,sp.z,0.46,sp.x,sp.z);
        if(Math.hypot(r.x-sp.x,r.z-sp.z)>0.05) out.bad.push(m.id+':'+k+':'+sp.x.toFixed(1)+','+sp.z.toFixed(1));
      }
    }
    out.bad=out.bad.slice(0,8); return out;
  })())`));
  chk('全部 44 张地图（含第 98 批 5 张常规图 + 2 张大战场图 + 2 张装甲图）的出生点均满足 0.46m 人物净空（不会一出生就卡墙/穿墙）', mapRes.n === 44 && mapRes.bad.length === 0 && mapRes.cols > 2500, mapRes);

  // 恢复
  await p.ev(`(()=>{const g=G.Game,p=g.player; g.map.colliders=window._origCols; g.paused=false; g.frozenAI=false; p.smart=window._origSmart.smart; p.autoBattle=window._origSmart.auto; p.autoPath=window._origSmart.ap; G.S.settings.thirdPerson=false; g.keys={}; p.stance='stand'; p.slideT=0; p.vaultT=0;})()`);
  await p.wait(200);
  chk('桌面全程无脚本错误', p.errors.length === 0, p.errors.slice(0, 5));
} catch (e) {
  console.error('TEST EXCEPTION', e && e.stack || e); fail++;
} finally { await p.close(); }

// ---------- 7. 手机横屏回归 ----------
const p2 = await launch({ width: 844, height: 390, mobile: true });
try {
  await p2.nav(url);
  for (let i = 0; i < 150; i++) { if (await p2.ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await p2.wait(100); }
  await p2.ev(`G.S.settings.thirdPerson=true; G.Game.startBattle({mode:'tdm',mapId:'desert',diff:1,ranked:false});`);
  for (let i = 0; i < 150; i++) { if (await p2.ev("G.Game.subState==='playing'")) break; await p2.wait(100); }
  const mob = J(await p2.ev(`JSON.stringify((()=>{
    const g=G.Game,p=g.player; g.paused=true; g.frozenAI=true;
    const orig=g.map.colliders; g.map.colliders=[{minx:-3,maxx:3,minz:1.0,maxz:1.3,miny:0,maxy:3,top:3,shape:'box',kind:'wall'}];
    p.pos.set(0,0,0); p.yaw=0; p.pitch=0; p.adsK=0; p.speedNow=0; g.shake=0; g.updateCamera(0.016);
    const c=g.camera.position; const r={z:+c.z.toFixed(3), close:!!g._thirdCamClose, y:+c.y.toFixed(3), errs:0};
    g.map.colliders=orig; g.paused=false; g.frozenAI=false; return r;
  })())`));
  chk('手机横屏：第三人称贴墙相机同样收近且不穿墙、不钻地', mob.z < 0.85 && mob.y > 0.2, mob);
  chk('手机横屏验收无脚本错误', p2.errors.length === 0, p2.errors.slice(0, 3));
  await p2.shot('/tmp/t57_mobile.png');
} catch (e) {
  console.error('MOBILE EXCEPTION', e && e.stack || e); fail++;
} finally { await p2.close(); }

console.log('\nSUMMARY pass=' + pass + ' fail=' + fail + (fail ? ' fails=' + JSON.stringify(fails) : ''));
process.exit(fail ? 1 : 0);