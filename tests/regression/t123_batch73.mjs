// 第 73 批验收：
// ① 大战场步枪远距离命中：命中框与肩宽对齐（0.36→0.46）、大图开镜散布收敛、远距伤害保底 0.76、命中伤害数字+距离反馈、人机受击晃动/变向；
// ② 人机路线与智能：frontlineGoal 动态随机游走（无固定循环）、jitterNear 定时重随机、大战场侧翼包抄、交火战术（压进/包抄/拉枪线/假撤退/残血脱战打针）、小跳物理、受击反应；
// ③ 人机聊天智能 @玩家名：敌友双方、多语言、按玩家行为（击杀/连杀/阵亡/打针/残血/占点/回话）、限频不刷屏、不暴露“人机”；
// ④ 阴天/灰霾/暴雪地图去太阳：meta.overcast、像素天空无太阳、无 sunSprite、无日晕脏镜，同时不误伤晴天太阳与夜晚月亮。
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
const ev = b.ev, wait = b.wait;
try {
  await ev(`localStorage.removeItem('cod_op_save_v1');`).catch(() => {});
  await b.nav(url);
  for (let i = 0; i < 160; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
  chk('启动进入大厅无脚本错误', b.errors.length === 0, b.errors.slice(0, 4));

  // ================= 1. 阴天地图数据 / 像素天空 / 运行时太阳 =================
  const s1 = J(await ev(`JSON.stringify((()=>{
    const over = G.MAPS.filter(m=>m.overcast).map(m=>m.id);
    const cntWarm = (m) => { const cv=G.pixelSky(m).image, c=cv.getContext('2d'), W=cv.width,H=cv.height;
      const x0=Math.floor(W*0.58),x1=Math.floor(W*0.80),y0=Math.floor(H*0.04),y1=Math.floor(H*0.30);
      const d=c.getImageData(x0,y0,x1-x0,y1-y0).data; let w=0;
      for(let i=0;i<d.length;i+=4){const r=d[i],g=d[i+1],b=d[i+2]; if(r>=225&&g>=190&&b>=80&&b<=225&&r>b+15) w++;} return w; };
    const overWarm={}, sunWarm={}, nightWarm={};
    for(const id of over){ const m=G.MAPS.find(x=>x.id===id); overWarm[id]=cntWarm(m); }
    for(const id of ['desert','island','airport','quarry','ruins','vineyard','canyon','armordunes','armorfield']){ const m=G.MAPS.find(x=>x.id===id); if(m && !m.overcast) sunWarm[id]=cntWarm(m); }
    for(const id of ['megacity','night','casino','armorruins','metro','bunker']){ const m=G.MAPS.find(x=>x.id===id); if(m) nightWarm[id]=cntWarm(m); }
    return { overCount: over.length, over, overWarm, sunWarm, nightWarm, total: G.MAPS.length };
  })())`));
  chk('22 张阴天/灰霾/暴雪地图标记 meta.overcast（train/harbor/jungle/snow/factory/school/docks/reactor/ski/arcticport/volcano/fortress/armorfield/armorport/armorsnow/armorjungle + 后续新增 armorvolcano/museum/shipyard/armorvalley/stormbridge/icecamp）',
    s1.overCount === 22 && ['train','harbor','jungle','snow','factory','school','docks','reactor','ski','arcticport','volcano','fortress','armorfield','armorport','armorsnow','armorjungle','armorvolcano','museum','shipyard','armorvalley','stormbridge','icecamp'].every(id => s1.over.includes(id)), s1);
  chk('阴天地图像素天空完全不再绘制暖色太阳（22 张全部 warm=0）', Object.values(s1.overWarm).every(v => v === 0), s1.overWarm);
  chk('晴天地图（沙漠/海岛/机场/采石场/遗迹/葡萄园/峡谷/装甲沙丘）仍保留像素太阳，夜晚地图无太阳', Object.keys(s1.sunWarm).length >= 6 && Object.values(s1.sunWarm).every(v => v >= 150) && Object.values(s1.nightWarm).every(v => v === 0), { sun: s1.sunWarm, night: s1.nightWarm });

  const s2 = J(await ev(`JSON.stringify((()=>{
    const g=G.Game;
    const snap=()=>({ over:!!g._overcast, night:!!g._night, sun:!!g.sunSprite, sunVis:g.sunSprite?g.sunSprite.visible:null, lens:g.lensCv?g.lensCv.style.display:null, fxEnh:G.S.settings.fxEnh!==false });
    const out={};
    g.startBattle({mode:'tdm',mapId:'train',diff:1,ranked:false,training:false}); out.train=snap();
    g.startBattle({mode:'tdm',mapId:'island',diff:1,ranked:false,training:false}); out.island=snap();
    g.startBattle({mode:'tdm',mapId:'megacity',diff:1,ranked:false,training:false}); out.megacity=snap();
    g.startBattle({mode:'tdm',mapId:'harbor',diff:1,ranked:false,training:false}); out.harbor=snap();
    return out;
  })())`));
  chk('阴天地图（train）：_overcast=true、不创建太阳 Sprite、脏镜/日晕画布隐藏', s2.train.over === true && s2.train.sun === false && s2.train.lens === 'none', s2.train);
  chk('切回晴天（island）：_overcast 重置 false、太阳 Sprite 恢复且可见、镜头画布恢复显示', s2.island.over === false && s2.island.sun === true && s2.island.sunVis === true && s2.island.lens !== 'none', s2.island);
  chk('夜图（megacity）：走月亮（_night=true、_overcast=false、有天体 Sprite），夜晚地图不被误判成阴天', s2.megacity.night === true && s2.megacity.over === false && s2.megacity.sun === true, s2.megacity);
  chk('从夜图切到阴天（harbor）：旧月亮/太阳清掉且 _overcast=true、sunSprite=null（无状态残留）', s2.harbor.over === true && s2.harbor.sun === false && s2.harbor.night === false, s2.harbor);

  // ================= 2. 大战场步枪远距离命中 / 伤害 / 受击反馈 =================
  await ev(`(()=>{const g=G.Game; g.startBattle({mode:'war',mapId:'island',diff:1,ranked:false,training:false}); g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false; g.frozenAI=true; g.noHex=true;})()`);
  await wait(350);
  const shoot = J(await ev(`JSON.stringify((()=>{
    const g=G.Game, p=g.player;
    // 运行时找一条 100m+ 的“子弹弹道完全无遮挡”直线（地图随机布置的建筑/掩体可能挡住固定坐标线，避免偶发）
    const S0=g.map.size, lim0=S0/2-7; let bestL=null; const ptsL=[]; for(let x=-lim0;x<=lim0;x+=5) for(let z=-lim0;z<=lim0;z+=5) ptsL.push({x,z});
    for(const A of ptsL) for(const C of ptsL){ if(C.x<=A.x) continue; const dd=Math.hypot(C.x-A.x,C.z-A.z); if(dd<128||(bestL&&dd<=bestL.d)) continue; const dx=(C.x-A.x)/dd,dz=(C.z-A.z)/dd; const w0=G.rayWorld(g.map.colliders,{x:A.x,y:1.62,z:A.z},{x:dx,y:(1.15-1.62)/dd,z:dz},dd); if(w0&&w0.t<dd-2) continue; bestL={a:A,c:C,d:dd}; }
    const a=bestL?bestL.a:{x:-42.5,z:-47.5}, c=bestL?bestL.c:{x:52.5,z:37.5}; const len=Math.hypot(c.x-a.x,c.z-a.z), ux=(c.x-a.x)/len, uz=(c.z-a.z)/len;
    const foe=g.actors.find(o=>o.alive&&g.isEnemy(p,o));
    // 第 104 批：固定弹道测试前移走/移除其余人机，避免其他敌人（尤其开局无敌保护中的）横穿射线吃掉子弹导致 120m 偶发 0 命中
    for(const o of g.actors){ if(o!==p&&o!==foe) o.alive=false; }
    p.setWeapon('m4a1',p.atts,p.optic,true); p.mag=999; p.res=999; p.reloading=false; p.spawnProtect=0; p.adsK=1; p.adsHeld=true; p.hexStacks={};
    const hmLog=[]; const oldHM=G.UI.hitmarker.bind(G.UI); G.UI.hitmarker=(h,k,d,di)=>{ hmLog.push([!!h,!!k,Math.round(d||0),Math.round(di||0)]); oldHM(h,k,d,di); };
    const res=[];
    for(const dist of [20,40,80,120]){
      p.pos.set(a.x,0,a.z); p.kick=0; p.kickYaw=0; p.stance='stand';
      foe.alive=true; foe.spawnProtect=0; foe.maxHp=99999; foe.hp=99999; foe.pos.set(a.x+ux*dist,0,a.z+uz*dist); foe.stance='stand'; foe.vehicle=null; foe.vel.x=0; foe.vel.z=0; foe.slideT=0;
      const eyeY=p.pos.y+(p.eyeH||1.56)+0.06; p.yaw=Math.atan2(-ux,-uz); p.pitch=Math.atan2(1.15-eyeY,dist);
      const sp=p.curSpreadDeg();
      const orig=p.curSpreadDeg.bind(p); p.curSpreadDeg=()=>0; let he=0,de=0;
      for(let k=0;k<8;k++){ foe.alive=true; foe.spawnProtect=0; foe.maxHp=99999; foe.hp=99999; p.kick=0; p.kickYaw=0; p.semiLatch=false; p.fireCd=0; p.mag=999; g.playerShoot(); const d=99999-foe.hp; if(d>0){ he++; de=Math.round(d); } }
      p.curSpreadDeg=orig;
      let hn=0, dn=0; foLog0=hmLog.length;
      for(let k=0;k<16;k++){ foe.alive=true; foe.spawnProtect=0; foe.maxHp=99999; foe.hp=99999; p.kick=0; p.kickYaw=0; p.semiLatch=false; p.fireCd=0; p.mag=999; g.playerShoot(); const d=99999-foe.hp; if(d>0){ hn++; dn=Math.round(d); } }
      res.push({dist, he, de, hn, dn, sp:Math.round(sp*100)/100, hitLog:hmLog.slice(foLog0,foLog0+3)});
    }
    G.UI.hitmarker=oldHM;
    // 命中框边缘：站立肩侧 0.43m（旧半径 0.36 会漏，新半径 0.46 应命中）
    foe.alive=true; foe.spawnProtect=0; foe.maxHp=100; foe.hp=100; foe.stance='stand'; foe.slideT=0;
    const ax=a.x, az=a.z, bx=ax+ux*80+(-uz)*0.43, bz=az+uz*80+ux*0.43; foe.pos.set(bx,0,bz);
    const eye={x:ax,y:1.62,z:az}, dx=bx-ax, dz=bz-az, dd=Math.hypot(dx,dz), dir={x:dx/dd,y:(1.15-eye.y)/dd,z:dz/dd}; const edge=G.rayActor(eye,dir,foe,200);
    // 受击反应
    foe.pos.set(ax+ux*30,0,az+uz*30); foe.hp=100; foe.maxHp=100; foe.strafeT=0.6; foe.strafeDir=1; foe.hitReactT=0;
    foe.takeDamage(3,p,{weapon:'m4a1'});
    const react={hitReactT:+((foe.hitReactT||0)).toFixed(3), hitDir:foe._hitDir||0, strafeT:+(( foe.strafeT||0)).toFixed(3), strafeDir:foe.strafeDir};
    // 伤害数字 DOM
    G.UI.hitmarker(false,false,21,96); const hm=document.getElementById('hitDmg');
    return { res, edge: !!edge, edgeT: edge?+edge.t.toFixed(1):0, react, hmHTML: hm?hm.innerHTML:'', hmAnim: hm?hm.style.animation:'', hmText: hm?hm.textContent:'' };
  })())`));
  chk('大战场 M4A1 20/40/80/120m 精确命中 8/8（120m 仍能稳定打中，不再“打中没伤害”）', shoot.res.length === 4 && shoot.res.every(r => r.he === 8), shoot.res);
  chk('远距伤害不再断崖：120m 伤害 ≥ 15（0.76 保底，较旧版 ~12 明显提升），80m→120m 不再继续掉伤害，20m 伤害 > 120m', shoot.res[3].de >= 15 && shoot.res[0].de > shoot.res[3].de && shoot.res[2].de >= 15 && shoot.res[3].de >= shoot.res[2].de - 1, shoot.res.map(r => ({ d: r.dist, exactDmg: r.de, natDmg: r.dn })));
  chk('大战场开镜散布从旧 0.52° 收敛到 ≤0.30°（ADS 精度提升），80/120m 自然射击均能命中', shoot.res.every(r => r.sp <= 0.30) && shoot.res[2].hn > 0 && shoot.res[3].hn > 0, shoot.res.map(r => ({ d: r.dist, sp: r.sp, hn: r.hn })));
  chk('自然命中时命中反馈带伤害与距离（hitmarker 第 3/4 参数 >0，≥45m 记录距离）', shoot.res[2].hitLog.some(h => h[2] > 0 && h[3] >= 45) || shoot.res[3].hitLog.some(h => h[2] > 0 && h[3] >= 80), shoot.res.map(r => r.hitLog));
  chk('命中伤害数字 DOM #hitDmg 显示“-21 96m”并播放 hitDmgPop 动画', /^-21<small>96m<\/small>$/.test(shoot.hmHTML) && /hitDmgPop/.test(shoot.hmAnim) && /-21/.test(shoot.hmText), shoot);
  chk('命中框与角色肩宽对齐：80m 处约 0.43m 侧肩/手臂仍能判定命中', shoot.edge === true && shoot.edgeT > 75, { edge: shoot.edge, t: shoot.edgeT });
  chk('人机受击反应：hitReactT 置 0.18s、记录左右受击方向、强制缩短横移并换向', shoot.react.hitReactT >= 0.14 && Math.abs(shoot.react.hitDir) === 1 && shoot.react.strafeT <= 0.12 && shoot.react.strafeDir === shoot.react.hitDir, shoot.react);

  // ================= 3. 人机路线随机 / 包抄 / 战术 / 小跳 =================
  const ai = J(await ev(`JSON.stringify((()=>{
    const g=G.Game; g.frozenAI=true; g.paused=false; g.mode='war'; g.ffa=false; g.time=500;
    // A) frontlineGoal 同一个 bot 随时间反复选点不固定循环
    const fake={id:3,team:0,pos:{x:0,y:0,z:0}}; const pts=[]; let badHome=0;
    for(let i=0;i<14;i++){
      g.time=500+i*17; const q=g.frontlineGoal(fake); pts.push([+q.x.toFixed(1),+q.z.toFixed(1),q.kind||'']);
      if(g.inEnemyHome(0,q.x,q.z,0)) badHome++;
    }
    const uniqPts=new Set(pts.map(p=>p[0]+','+p[1])).size;
    // B) 多名 bot 同一时刻落点分散
    const multi=[]; for(let i=0;i<8;i++){ const a={id:20+i,team:1,pos:{x:0,y:0,z:0}}; g.time=900; const q=g.frontlineGoal(a); multi.push(q.x.toFixed(1)+','+q.z.toFixed(1)); }
    // C) jitterNear 定时重随机（同一 actor 不同时间偏移不同）
    const ja={id:77}; g.time=1000; const j1=g.jitterNear(10,10,3,ja); const u1=ja._jOffUntil; g.time=1007; const j2=g.jitterNear(10,10,3,ja);
    const jitObj={u1:u1||0, after:ja._jOffUntil||0, diff:Math.hypot(j2.x-j1.x,j2.z-j1.z)};
    // D) 多地图随机游走都不进敌方基地
    const oldMap=g.map, oldMode=g.mode, oldMs=g.ms, oldActors=g.actors;
    const maps=['desert','snow','harbor','factory','island','armorfield','armorport','armorsnow']; const mapBad=[]; let mapSample=0;
    for(const id of maps){ let m; try{ m=G.buildMap(id); }catch(e){ continue; } g.map=m; m._spawnHomes=null; g.mode=/^armor/.test(id)?'armor':'war'; g.ms={}; g.ffa=false;
      for(const tm of [0,1]){ const fa={id:tm+5,team:tm,pos:{x:0,y:0,z:0}}; for(let k=0;k<3;k++){ g.time=50+k*20; const q=g.frontlineGoal(fa); mapSample++; if(!q||g.inEnemyHome(tm,q.x,q.z,0)||Math.abs(q.x)>m.size/2||Math.abs(q.z)>m.size/2) mapBad.push({id,tm,q}); } }
      if(m.group&&m.group.parent) m.group.parent.remove(m.group);
    }
    g.map=oldMap; g.mode=oldMode; g.ms=oldMs; g.ffa=false; g.time=1200;
    // E) 大战场未看见敌人时 hunt 目标走左/右侧翼包抄（不是直线），多次换边
    const bot={id:5,team:1,pos:{x:0,y:0,z:0},alive:true,lastSeenT:-99,target:null,huntT:0,lootTarget:null,investigate:null,vehGoal:null};
    let fp=null; try{ fp=oldMap.nav.nearestOpen(14,9,5); }catch(e){ fp=null; } if(!fp) fp={x:14,z:9};
    const pf={id:6,team:0,pos:{x:fp.x,y:0,z:fp.z},alive:true};
    g.actors=[bot,pf]; g.mode='war'; g.map=oldMap; g.ms=oldMs; g.time=1400;
    const flanks=[]; let flankCount=0;
    for(let i=0;i<16;i++){ bot.huntTarget=null; bot.huntT=0; g.time=1400+i*9; const q=g.aiGoal(bot); flanks.push({x:+q.x.toFixed(1),z:+q.z.toFixed(1),flank:!!q.flank,side:bot.flankSide||0}); if(q.flank) flankCount++; }
    const sides=new Set(flanks.map(f=>f.side).filter(Boolean)); const flankUniq=new Set(flanks.filter(f=>f.flank).map(f=>f.x+','+f.z)).size;
    g.actors=oldActors; g.time=3000;
    return { uniqPts, badHome, pts, multiUniq:new Set(multi).size, jitObj, mapSample, mapBad, flankCount, flankSides:[...sides], flankUniq, flanks:flanks.slice(0,6) };
  })())`));
  chk('frontlineGoal 动态随机游走：同一个角色 14 次选点至少 8 个不同点、不循环固定 6 点、且不落入敌方基地', ai.uniqPts >= 8 && ai.badHome === 0, { uniq: ai.uniqPts, bad: ai.badHome, pts: ai.pts });
  chk('8 名同阵营角色同一时刻选点至少 5 个不同位置（不再扎堆同一点）', ai.multiUniq >= 5, ai.multiUniq);
  chk('jitterNear 落点偏移每 2.2~5.4 秒重新随机（同一角色不同时间偏移不同）', ai.jitObj.diff > 0.05 && ai.jitObj.after > ai.jitObj.u1 && ai.jitObj.u1 > 0, ai.jitObj);
  chk('8 张代表地图（含 200×200 装甲图）双方随机游走 48 次全部在界内且避开敌方基地保护区', ai.mapSample >= 40 && ai.mapBad.length === 0, { n: ai.mapSample, bad: ai.mapBad.slice(0, 3) });
  chk('大战场巡猎（未看见敌人）改走侧翼包抄：16 次中 ≥10 次带 flank，左右两侧都会换边、包抄点 ≥3 个不同位置', ai.flankCount >= 10 && ai.flankSides.includes(-1) && ai.flankSides.includes(1) && ai.flankUniq >= 3, { c: ai.flankCount, sides: ai.flankSides, uniq: ai.flankUniq, sample: ai.flanks });

  // F) 实时交火战术 / 残血脱战打针 / 小跳物理
  const tact = J(await ev(`JSON.stringify((()=>{
    const g=G.Game, p=g.player; g.frozenAI=true; g.mode='war'; g.time=4000; g.noHex=true;
    const bots=g.actors.filter(a=>a&&a.isBot&&a.alive); const b=bots.find(x=>x.team!==p.team)||bots[0];
    for(const x of g.actors) if(x&&x.isBot&&x!==b) x.alive=false;
    const open=(()=>{ try{ return g.map.nav.nearestOpen(-8,0,6); }catch(e){ return null; } })()||{x:-8,z:0};
    b.pos.set(open.x,0,open.z); b.vehicle=null; b.vaultT=0; b.medT=0; b.slideT=0; b.onGround=true; b.pos.y=0; b.alive=true; b.hp=b.maxHp=100; b.maxHp=100; b.medUses=3; b.stance='stand'; b.slideCd=99; b.vaultCd=99; b.reloading=false; b.mag=30; b.res=999;
    p.alive=true; p.team=0; p.hp=p.maxHp=999; p.maxHp=999; p.spawnProtect=99; p.pos.set(open.x+13,0,open.z); p.stance='stand';
    b.target=p; b.seesTarget=true; b.lastSeenT=g.time; b.reactT=999; b.fireCd=999; b._tacT=0;
    const modes=new Set(); let sawFallback=false, sawMed=false, moveAfter=0;
    for(let i=0;i<26;i++){ g.time+=0.05; b.thinkT=999; b.target=p; b.seesTarget=true; b.lastSeenT=g.time; b.reactT=999; b.fireCd=999; b.spawnProtect=0; p.alive=true; p.hp=999; p.spawnProtect=99; g.frozenAI=false; b.updateBot(0.05); if(b._tacMode) modes.add(b._tacMode); if(i===0) moveAfter=Math.hypot(b.vel.x,b.vel.z); }
    // 残血脱战：切 fallback 并在拉开距离后打针
    b.hp=30; b.maxHp=100; b.lastDamageT=-99; b.medT=0; b._tacMode=''; b._tacT=0; b._medThinkT=0; b.medUses=3; b.hitReactT=0; b.fireCd=999; b.reactT=999;
    for(let i=0;i<70;i++){ g.time+=0.05; b.thinkT=999; b.target=p; b.seesTarget=true; b.lastSeenT=g.time; b.reactT=999; b.fireCd=999; p.alive=true; p.hp=999; p.spawnProtect=99; g.frozenAI=false;
      if(b.medT<=0 && i<30) b.hp=Math.min(b.hp,36);   // 保持残血触发撤退决策；起针后让 tickMed 正常回血
      b.updateBot(0.05);
      if(b._tacMode==='fallback') sawFallback=true; if(b.medT>0) { sawMed=true; break; } }
    // 小跳物理
    g.frozenAI=true; b.medT=0; b.vaultT=0; b.slideT=0; b.onGround=false; b.vy=4.1; b.pos.y=0; b.target=null; b.seesTarget=false; b.thinkT=999; b._medThinkT=99;
    b.updateBot(0.05); const y1=b.pos.y; for(let i=0;i<28;i++) b.updateBot(0.05); const yEnd=b.pos.y, grounded=b.onGround;
    return { modes:[...modes], moveAfter:+moveAfter.toFixed(2), sawFallback, sawMed, y1:+y1.toFixed(3), yEnd:+yEnd.toFixed(3), grounded, medT:+b.medT.toFixed(2) };
  })())`));
  chk('人机交火姿态随机化：进入 _tacMode 战术（压进/包抄/拉枪线/假撤退/残血撤退之一），并产生实际位移', tact.modes.length >= 1 && tact.modes.some(m => ['push','flank','bait','fallback','dance'].includes(m)) && tact.moveAfter > 0.5, tact);
  chk('残血人机触发 fallback 撤退，并在脱离后抓住空档打针回血（medT>0）', tact.sawFallback && tact.sawMed, { fb: tact.sawFallback, med: tact.sawMed, medT: tact.medT });
  chk('人机小跳垂直物理：起跳后 y>0.05，落地回到 y=0 并恢复 onGround=true', tact.y1 > 0.05 && Math.abs(tact.yEnd) < 0.001 && tact.grounded === true, { y1: tact.y1, yEnd: tact.yEnd, g: tact.grounded });

  // ================= 4. 聊天智能 @玩家 =================
  const men = J(await ev(`JSON.stringify((()=>{
    const g=G.Game, p=g.player; g.frozenAI=true; g.mode='war'; g.time=5000; g.ffa=false;
    p.alive=true; p.hp=p.maxHp; p.medT=0; p.pos.set(0,0,0); p.name='阿虎'; p.team=0; p.streak=0;
    const bots=g.actors.filter(a=>a&&a.isBot); const ally=bots.find(a=>a.team===0)||bots[0]; const foe=bots.find(a=>a.team!==0)||bots[1];
    ally.alive=true; foe.alive=true; ally.lang='zh'; foe.lang='zh';
    const pushes=[]; const origPush=G.UI.chatPush; G.UI.chatPush=function(n,t,side,lang,ch){ pushes.push({n,t,side,lang,ch}); return origPush.call(G.UI,n,t,side,lang,ch); };
    const now=5000;
    const resetBase=()=>{ g.time=now; g._chatTimes=[]; g._chatLastT=-99; g._chatReserve=new Map(); g._recentChatters=[]; };
    // 固定随机保证触发（本段验证各行为→@台词映射与频道，不验证随机概率；限频单独在 G 段验证）
    const tryEv=(actor,kind,ch)=>{ const oRnd=Math.random; Math.random=()=>0.01; try{ for(let i=0;i<12;i++){ resetBase(); g._mentionLastT=-99; g._mentionTimes=[]; g._mentionUsed=new Set(); actor._mentionT=null; g._lastMention=null; const ok=g.botEvent(actor,kind,ch||'all'); const lm=g._lastMention; if(ok&&lm&&lm.time===now) return lm; } return null; } finally { Math.random=oRnd; } };
    const clearCtx=()=>{ g._pKillT=-99; g._pDeathT=-99; g._pMedT=-99; g._pObjT=-99; g._pChatT=-99; g._pKillBurst=0; g._pKillPrevT=-99; p.streak=0; p.hp=p.maxHp; p.medT=0; p.alive=true; g.pMatch.kills=1; };
    const out={};
    // A 回复玩家发言（敌 / 友 + 频道）
    clearCtx(); g._pChatT=now; out.replyFoe=tryEv(foe,'replyEnemy','all');
    clearCtx(); g._pChatT=now; out.replyAlly=tryEv(ally,'replyAlly','team');
    // B 玩家击杀 / 连杀
    clearCtx(); g._pKillT=now; p.streak=2; g._pKillBurst=1; g.pMatch.kills=3; out.killAlly=tryEv(ally,'kill','all'); out.killFoe=tryEv(foe,'tauntPlayer','all');
    clearCtx(); g._pKillT=now; p.streak=4; g._pKillBurst=2; g.pMatch.kills=5; out.streakAlly=tryEv(ally,'kill','all'); out.streakFoe=tryEv(foe,'tauntPlayer','all');
    // C 玩家阵亡
    clearCtx(); g._pDeathT=now; g._pDeathBy=foe; p.alive=false; out.diedAlly=tryEv(ally,'cheer','all'); out.diedFoe=tryEv(foe,'kill','all'); p.alive=true;
    // D 玩家打针 / 残血
    clearCtx(); p.hp=p.maxHp*0.5; p.medT=1.2; g._pMedT=now; out.medAlly=tryEv(ally,'idle','all'); out.medFoe=tryEv(foe,'idle','all');
    clearCtx(); p.hp=p.maxHp*0.25; out.lowAlly=tryEv(ally,'idle','all'); out.lowFoe=tryEv(foe,'idle','all');
    // E 目标点争夺
    clearCtx(); let om=null, oz=null;
    if(g.map.zones&&g.map.zones.length){ om='dom'; oz=g.map.zones[0]; } else if(g.map.hpSpots&&g.map.hpSpots.length){ om='koth'; oz=g.map.hpSpots[0]; g.ms=Object.assign({},g.ms,{kothIdx:0}); }
    if(om){ g.mode=om; p.pos.set(oz.x,0,oz.z); g._pObjT=now; out.objMode=om; out.objAlly=tryEv(ally,'idle','all'); out.objFoe=tryEv(foe,'idle','all'); g.mode='war'; }
    // F 多语言（en / ja / es / ru / py）
    clearCtx(); g._pKillT=now; p.streak=2; g._pKillBurst=1; g.pMatch.kills=3;
    const langs={}; for(const L of ['en','ja','es','ru','py']){ foe.lang=L; langs[L]=tryEv(foe,'tauntPlayer','all'); }
    foe.lang='zh';
    // G 限频（第 98 批降低 @ 频率：全局 18s 冷却，窗口 70s 最多 2 次）：刚 @ 过之后 17.5s 内不再 @，18.5s 后可再次 @
    clearCtx(); g._pKillT=now; p.streak=2; g._pKillBurst=1;
    const first=tryEv(ally,'kill','all');
    let blocked=true; for(let i=0;i<6;i++){ resetBase(); g.time=now+17.5; ally._mentionT=null; g._lastMention=null; if(g.buildPlayerMention(ally,'kill','kill','all','zh',true)) blocked=false; }
    g.time=now+18.5; g._pKillT=g.time-1; g._pKillBurst=1; g._pKillPrevT=g.time-1; let second=null; for(let i=0;i<12;i++){ resetBase(); g.time=now+18.5; g._pKillT=g.time-1; g._pKillBurst=1; ally._mentionT=null; g._lastMention=null; const lm=g.buildPlayerMention(ally,'kill','kill','all','zh',true); if(lm){ second=lm; break; } }
    out.rate={first:!!first, blocked, second:!!second};
    // H onKill 集成：玩家击杀后，敌友反应经队列在聊天框 @玩家（用固定随机保证触发）
    const beforeLog=(g._mentionLog||[]).slice(0,120);
    clearCtx(); for(const a of bots){ a.alive=true; a._mentionT=null; } ally.alive=true; foe.alive=true; p.streak=0;
    g.chatQueue=[]; g._mentionLog=[]; g._mentionTimes=[]; g._mentionLastT=-99; g.time=now+30; p.team=0; p.weapon='m4a1'; p.wdef=WMAP['m4a1'];
    const victim=bots.find(a=>a.team!==0&&a!==foe&&a.alive)||foe; victim.alive=true; victim.hp=1; victim.maxHp=100; victim.team=1;
    const origRnd=Math.random; Math.random=()=>0.01;
    try{
      g.onKill(p,victim,{weapon:'m4a1'});
      const qKinds=g.chatQueue.map(q=>q.kind+':'+(q.actor&&q.actor.team)); g._qKindsTmp=qKinds;
      for(let i=0;i<8&&g.chatQueue.length;i++){ g.time+=2.2; g._chatTimes=[]; g._chatLastT=-99; g._mentionTimes=[]; g._mentionLastT=-99; g._pKillT=g.time-0.4; g._pKillBurst=1; g._pKillPrevT=g.time-0.4; g._pDeathT=-99; g.pMatch.kills=3; for(const q of g.chatQueue) if(q.actor) q.actor._mentionT=null; g.updateChat(0); }
    } finally { Math.random=origRnd; }
    const qKinds=g._qKindsTmp||[]; const m0=0;
    out.onKill={ pKillT:g._pKillT>0, qKinds, mentions:g._mentionLog.slice(m0) };
    // 收集 UI 实际推送
    out.pushedAt=pushes.filter(x=>String(x.t).indexOf('@阿虎')>=0).map(x=>x.t).slice(0,6);
    out.pushCountAt=pushes.filter(x=>String(x.t).indexOf('@阿虎')>=0).length;
    out.langs=langs;
    out.log=beforeLog.concat(g._mentionLog.slice(0,20)).map(x=>({tag:x.tag,txt:x.text,ally:x.ally,lang:x.lang,ch:x.channel}));
    out.anyRenji=/人机/.test(JSON.stringify(beforeLog)+JSON.stringify(g._mentionLog)+JSON.stringify(pushes));
    G.UI.chatPush=origPush; clearCtx();
    return out;
  })())`));
  const mt = (o) => o && o.text ? o.text : '';
  chk('回复玩家发言：敌方回复 @阿虎（全部频道）、队友回复 @阿虎（团队频道）', men.replyFoe && men.replyFoe.tag === 'replyEnemy' && mt(men.replyFoe).includes('@阿虎') && men.replyFoe.channel === 'all' && men.replyAlly && men.replyAlly.tag === 'replyAlly' && mt(men.replyAlly).includes('@阿虎') && men.replyAlly.channel === 'team', { f: men.replyFoe, a: men.replyAlly });
  chk('玩家击杀：队友夸赞 @阿虎（pKillAlly）、敌人回怼 @阿虎（pKillFoe）', men.killAlly && men.killAlly.tag === 'pKillAlly' && mt(men.killAlly).includes('@阿虎') && men.killFoe && men.killFoe.tag === 'pKillFoe' && mt(men.killFoe).includes('@阿虎'), { ka: men.killAlly, kf: men.killFoe });
  chk('玩家连杀（4 连杀）：队友/敌人分别用连杀专属台词 @阿虎，并带连杀数 4', men.streakAlly && men.streakAlly.tag === 'pStreakAlly' && mt(men.streakAlly).includes('@阿虎') && mt(men.streakAlly).includes('4') && men.streakFoe && men.streakFoe.tag === 'pStreakFoe' && mt(men.streakFoe).includes('@阿虎') && mt(men.streakFoe).includes('4'), { sa: men.streakAlly, sf: men.streakFoe });
  chk('玩家阵亡：队友关心 @阿虎（pDiedAlly）、击杀者嘲讽 @阿虎（pDiedFoe）', men.diedAlly && men.diedAlly.tag === 'pDiedAlly' && mt(men.diedAlly).includes('@阿虎') && men.diedFoe && men.diedFoe.tag === 'pDiedFoe' && mt(men.diedFoe).includes('@阿虎'), { da: men.diedAlly, df: men.diedFoe });
  chk('玩家打针：敌友分别针对打针行为 @阿虎（pMedAlly / pMedFoe）', men.medAlly && men.medAlly.tag === 'pMedAlly' && mt(men.medAlly).includes('@阿虎') && men.medFoe && men.medFoe.tag === 'pMedFoe' && mt(men.medFoe).includes('@阿虎'), { ma: men.medAlly, mf: men.medFoe });
  chk('玩家残血：队友提醒后撤 @阿虎（pLowAlly）、敌人嘲讽残血 @阿虎（pLowFoe）', men.lowAlly && men.lowAlly.tag === 'pLowAlly' && mt(men.lowAlly).includes('@阿虎') && men.lowFoe && men.lowFoe.tag === 'pLowFoe' && mt(men.lowFoe).includes('@阿虎'), { la: men.lowAlly, lf: men.lowFoe });
  chk('玩家在目标点内：敌友都针对占点行为 @阿虎（pObjAlly / pObjFoe）', !!men.objMode && men.objAlly && men.objAlly.tag === 'pObjAlly' && mt(men.objAlly).includes('@阿虎') && men.objFoe && men.objFoe.tag === 'pObjFoe' && mt(men.objFoe).includes('@阿虎'), { m: men.objMode, oa: men.objAlly, of: men.objFoe });
  chk('多语言 @玩家：en / ja / es / ru / 拼音(zh) 都能生效且各自保留 @阿虎（只一个 @）', ['en','ja','es','ru','py'].every(L => { const m = men.langs[L]; return m && m.text.includes('@阿虎') && !m.text.includes('@@') && m.lang === (L === 'py' ? 'zh' : L); }) && men.log.every(x => !x.txt.includes('@@')), { langs: men.langs, log: men.log.slice(0, 8) });
  chk('@玩家 限频：刚 @ 过后 17.5 秒内不再触发，18.5 秒后恢复（第 98 批降低 @ 频率）', men.rate.first === true && men.rate.blocked === true && men.rate.second === true, men.rate);
  chk('onKill 集成：玩家击杀记录 _pKillT、排队敌友反应，经 updateChat 输出带 @阿虎 的台词', men.onKill.pKillT && men.onKill.qKinds.length >= 1 && men.onKill.mentions.length >= 1 && men.onKill.mentions.some(x => /@阿虎/.test(x.text)) && men.onKill.mentions.every(x => x.ally === (x.team === 0)), men.onKill);
  chk('聊天框实际收到 @阿虎 的台词（UI chatPush），且所有 @ 台词不含“人机”字样', men.pushCountAt >= 1 && men.pushedAt.length >= 1 && men.anyRenji === false, { n: men.pushCountAt, at: men.pushedAt, renji: men.anyRenji });

  // 截图：阴天 / 晴天 / 夜晚
  const shotBattle = async (mode, mapId, yaw, pitch, file, ms) => {
    await ev(`(()=>{const g=G.Game; g.startBattle({mode:'${mode}',mapId:'${mapId}',diff:1,ranked:false,training:false}); g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false; g.frozenAI=true; const p=g.player; p.yaw=${yaw}; p.pitch=${pitch}; p.hp=p.maxHp;})()`);
    await wait(ms || 500);
    await ev(`(()=>{const p=G.Game.player; p.yaw=${yaw}; p.pitch=${pitch};})()`); await wait(220);
    await b.shot(DIR + file);
  };
  await shotBattle('tdm', 'train', 2.35, -0.24, 't123_overcast_train.png', 550);
  await shotBattle('tdm', 'snow', 2.35, -0.26, 't123_overcast_snow.png', 550);
  await shotBattle('tdm', 'island', 2.35, -0.26, 't123_sunny_island.png', 550);
  await shotBattle('tdm', 'megacity', 2.35, -0.26, 't123_night_megacity.png', 550);
  chk('第 73 批验收截图已生成（train/snow 阴天 + island 晴天 + megacity 夜晚）且无新增脚本错误', b.errors.length === 0, b.errors.slice(0, 4));

  console.log('\\n==== 第 73 批专项结果: ' + pass + ' PASS / ' + fail + ' FAIL ====' + (fail ? '  FAILS: ' + fails.join(' | ') : ''));
  process.exitCode = fail ? 1 : 0;
} catch (e) {
  console.log('TEST RUN ERROR', e && e.stack || e);
  process.exitCode = 2;
} finally {
  await b.close();
}
