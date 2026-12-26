// 第 58 批验收：自动战斗 / 人机不再无脑冲进敌方出生基地 ——
// ① 敌方基地胶囊保护区 helper 完整；② 30 张地图基地归属、尺寸、中心/前线落点在基地外；
// ③ clampPursuitGoal 基地内/缓冲区/横穿基地（绕行包抄）；④ 人机 aiGoal 不追基地内目标、误入先撤、目标点允许进入；
// ⑤ 玩家自动战斗 playerGoal 不追基地内目标、误入退出、目标点模式不受限；⑥ war/armor 过滤、装甲三方基地；
// ⑦ FFA 离开重生区；⑧ kc 跳过基地内狗牌、war 跳过基地内战利品；⑨ 真实模拟人机交火不压进基地、自动战斗不冲家。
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
  for (let i = 0; i < 150; i++) { if (await p.ev("G.Game.subState==='playing'")) break; await p.wait(100); }

  // ---------- 1. helper 完整性 ----------
  const helpers = J(await p.ev(`JSON.stringify((()=>{
    const g=G.Game, names=['xzSegNearest','spawnPoolHome','teamSpawnHome','enemySpawnHomes','homeDist','inSpawnHome','inEnemyHome','homeExitPoint','exitEnemyHomeGoal','clampPursuitGoal','frontlineGoal','fieldTargetFor'];
    const out={exists:{},types:{}};
    for(const n of names){ out.exists[n]=typeof g[n]==='function'; out.types[n]=typeof g[n]; }
    return out;
  })())`));
  chk('第 58 批基地保护辅助函数全部存在', Object.values(helpers.exists).every(Boolean), helpers);

  // ---------- 2. 30 张地图：基地胶囊、归属、中心/前线、目标点落点 ----------
  const mapRes = J(await p.ev(`JSON.stringify((()=>{
    const g=G.Game, old={map:g.map,ms:g.ms,mode:g.mode,ffa:g.ffa,time:g.time};
    const out={n:0,bad:[],sizes:{},ranges:[999,0],centerIn:[],frontIn:[],ownBad:[]};
    for(const M of G.MAPS){
      const map=G.buildMap(M.id); g.map=map; map._spawnHomes=null; g.ms={}; g.ffa=false; g.time=3.3;
      const armor=/^armor/.test(M.id); g.mode=armor?'armor':'tdm';
      const S=map.size||120; out.sizes[S]=(out.sizes[S]||0)+1;
      const A=g.teamSpawnHome(0), B=g.teamSpawnHome(1);
      if(!A||!B){ out.bad.push({id:M.id,why:'noHome'}); continue; }
      out.n++; out.ranges[0]=Math.min(out.ranges[0],A.r); out.ranges[1]=Math.max(out.ranges[1],A.r);
      if(A.r<8||A.r>16||B.r<8||B.r>16) out.bad.push({id:M.id,why:'r',r:A.r});
      // 本家出生点都在自家胶囊内，且不在敌方家
      for(const pt of map.spawns.a||[]) if(g.homeDist(A,pt.x,pt.z)>A.r+0.01||g.inEnemyHome(0,pt.x,pt.z,0)) out.ownBad.push({id:M.id,side:0});
      for(const pt of map.spawns.b||[]) if(g.homeDist(B,pt.x,pt.z)>B.r+0.01||g.inEnemyHome(1,pt.x,pt.z,0)) out.ownBad.push({id:M.id,side:1});
      // 地图中心 + 各目标点不在敌方家（目标点本身若在基地内属于模式允许，这里只查 default 战场中心）
      if(g.inEnemyHome(0,0,0,0)) out.centerIn.push({id:M.id,team:0});
      if(g.inEnemyHome(1,0,0,0)) out.centerIn.push({id:M.id,team:1});
      // 两支队伍的 frontline 落点
      for(const tm of [0,1]){
        const fake={id:tm*3+1,team:tm,pos:{x:0,y:0,z:0}};
        const fg=g.frontlineGoal(fake);
        if(!fg||g.inEnemyHome(tm,fg.x,fg.z,0)) out.frontIn.push({id:M.id,team:tm,fg});
      }
      // 装甲：三方基地
      if(armor){
        const C=g.teamSpawnHome(2);
        if(!C) out.bad.push({id:M.id,why:'noC'});
        else {
          if(g.homeDist(C,0,0)<C.r) (out.centerInArmor=out.centerInArmor||[]).push({id:M.id,team:2});   // 第 74 批：三方装甲图中央基地本身允许覆盖中心，仅记录不算失败
          if(!g.enemySpawnHomes(0).some(h=>h.key==='c')) out.bad.push({id:M.id,why:'t0noC'});
          if(!g.enemySpawnHomes(1).some(h=>h.key==='c')) out.bad.push({id:M.id,why:'t1noC'});
          if(g.enemySpawnHomes(2).some(h=>h.key==='c')) out.bad.push({id:M.id,why:'t2selfC'});
          if(g.enemySpawnHomes(2).length!==2) out.bad.push({id:M.id,why:'t2homes',n:g.enemySpawnHomes(2).length});
        }
      } else if(g.teamSpawnHome(2)!==null) out.bad.push({id:M.id,why:'nonArmorC'});
    }
    g.map=old.map; g.ms=old.ms; g.mode=old.mode; g.ffa=old.ffa; g.time=old.time;
    return out;
  })())`));
  chk('35 张地图（第 84 批临河古镇 + 第 86 批赤岩机场 + 第 88 批 3 张新图）全部生成双方出生基地胶囊（覆盖全部本家出生点，半径 8~16m 且不越界）', mapRes.n === 35 && mapRes.bad.length === 0 && mapRes.ownBad.length === 0 && mapRes.ranges[0] >= 8 && mapRes.ranges[1] <= 16, mapRes);
  chk('35 张地图中心点不在任何一方敌方基地保护区内', mapRes.centerIn.length === 0, mapRes.centerIn);
  chk('35 张地图双方 frontlineGoal 落点都在敌方基地保护区之外', mapRes.frontIn.length === 0, mapRes.frontIn);
  chk('装甲 200×200 地图三方基地：team0/1 都避开 C，team2 只避开 A/B', Object.keys(mapRes.sizes).some(s => +s === 200) && mapRes.bad.every(b => !/C$/.test(b.why || '')), mapRes.bad);

  // ---------- 3. clampPursuitGoal / 横穿绕行 / 误入退出 ----------
  const clampRes = J(await p.ev(`JSON.stringify((()=>{
    const g=G.Game,p=g.player; const A=g.teamSpawnHome(0), B=g.teamSpawnHome(1);
    const r={};
    // 目标在 B 基地内 → 不返回基地内
    let c=g.clampPursuitGoal(0,0,0,B.x,B.z,3); r.inTarget={x:+c.x.toFixed(1),z:+c.z.toFixed(1),blocked:!!c.blocked,inB:!!g.inEnemyHome(0,c.x,c.z,0)};
    // 起点在 B 基地内 → 返回出口，离开基地
    c=g.clampPursuitGoal(0,B.x,B.z,0,0,3); r.escaped={x:+c.x.toFixed(1),z:+c.z.toFixed(1),esc:!!c.escaped,inB:!!g.inEnemyHome(0,c.x,c.z,0)};
    // 目标在缓冲区（基地边缘外 1m）→ 停在缓冲区外
    const q=g.xzSegNearest(B.x+1,B.z+1,B.x1,B.z1,B.x2,B.z2); const ux=(B.x+1-q.x),uz=(B.z+1-q.z),ul=Math.hypot(ux,uz)||1;
    const tx=q.x+ux/ul*(B.r+1.0), tz=q.z+uz/ul*(B.r+1.0);
    c=g.clampPursuitGoal(0,0,0,tx,tz,3); r.edge={x:+c.x.toFixed(1),z:+c.z.toFixed(1),blocked:!!c.blocked,inB:!!g.inEnemyHome(0,c.x,c.z,0)};
    // 横穿基地：目标在基地另一侧，路线穿过保护区 → 返回端头外侧绕行点（用大战场 200×200 的中路可控基地做几何单测）
    const mc=G.buildMap('armorfield'); mc._spawnHomes=null; const o={map:g.map,mode:g.mode,ms:g.ms};
    g.map=mc; g.mode='armor';
    g.ms={warSpawns:{2:[{x:-8,z:60},{x:8,z:60}]}};
    const C2=g.teamSpawnHome(2); const lim=mc.size/2-3; const txF=0, tzF=97;
    const f1=g.clampPursuitGoal(1,0,0,txF,tzF,3);
    r.flank={rx:+C2.x.toFixed(1),rz:+C2.z.toFixed(1),rr:+C2.r.toFixed(1),tdist:+g.homeDist(C2,txF,tzF).toFixed(1),x:+f1.x.toFixed(1),z:+f1.z.toFixed(1),flank:!!f1.flank,blocked:!!f1.blocked,inB:!!g.inEnemyHome(1,f1.x,f1.z,0),onPathDir:f1.z>0&&f1.z<tzF};
    g.map=o.map; g.mode=o.mode; g.ms=o.ms;
    // FFA 视 A/B 均为重生区
    g.ffa=true; r.ffa={A:!!g.inEnemyHome(0,A.x,A.z,0),B:!!g.inEnemyHome(0,B.x,B.z,0),homeNull:g.teamSpawnHome(0)===null}; g.ffa=false;
    return r;
  })())`));
  chk('追击目标缩在敌方基地内：clampPursuitGoal 不返回基地内坐标', clampRes.inTarget.blocked && !clampRes.inTarget.inB, clampRes);
  chk('自己误入敌方基地：clampPursuitGoal 返回出口且出口在基地外', clampRes.escaped.esc && !clampRes.escaped.inB, clampRes.escaped);
  chk('目标在基地缓冲区：停在缓冲区外，不贴脸压进出生点', clampRes.edge.blocked && !clampRes.edge.inB, clampRes.edge);
  chk('目标在基地另一侧且路线横穿基地：自动改走端头外侧绕行包抄点（不穿基地）', !!clampRes.flank && clampRes.flank.flank && !clampRes.flank.inB && !clampRes.flank.blocked, clampRes.flank);
  chk('FFA 把 A/B 两条重生走廊都视为中立重生区，teamSpawnHome 返回 null', clampRes.ffa.A && clampRes.ffa.B && clampRes.ffa.homeNull, clampRes.ffa);

  // ---------- 4. aiGoal：不追基地内目标 / 误入先撤 / 目标点允许进入 ----------
  const aiRes = J(await p.ev(`JSON.stringify((()=>{
    const g=G.Game,p=g.player; g.paused=true; g.frozenAI=true; g.playerLocked=false;
    const A=g.teamSpawnHome(0), B=g.teamSpawnHome(1);
    const bots=g.actors.filter(a=>a.isBot); const b0=bots.find(b=>b.team===0)||bots[0], b1=bots.find(b=>b.team===1&&b!==b0)||bots[0];
    const r={};
    const setPos=(a,x,z)=>{ a.pos.set(x,0,z); a.y=0; a.alive=true; a.hp=a.maxHp; a.target=null; a.lastSeenT=-99; a.seesTarget=false; a.huntTarget=null; a.lootTarget=null; a.investigate=null; a.vehGoal=null; a._zoneTgt=null; a._zoneTgtT=-99; a._jOff=null; };
    // 关卡 1：TDM，team1 人机在中心，唯一敌人玩家缩在 A 基地内
    g.mode='tdm'; g.ms=Object.assign({},g.ms||{});
    for(const a of g.actors) if(a.isBot && a!==b1) a.alive=false;
    p.alive=true; p.pos.set(A.x,0,A.z); p.hp=p.maxHp; p.spawnProtect=2;
    setPos(b1,0,4); b1.target=p; b1.lastSeenT=g.time;
    let g1=g.aiGoal(b1); r.tgtInHome={x:+g1.x.toFixed(1),z:+g1.z.toFixed(1),inA:!!g.inEnemyHome(1,g1.x,g1.z,0)};
    // 关卡 2：人机自己误入 A 基地 → 先撤出
    setPos(b1,A.x,A.z); b1.target=null; let g2=g.aiGoal(b1); r.botInside={x:+g2.x.toFixed(1),z:+g2.z.toFixed(1),inA:!!g.inEnemyHome(1,g2.x,g2.z,0),dist:+g.homeDist(A,g2.x,g2.z).toFixed(1),r:A.r};
    // 关卡 3：目标在基地外（场地中央）→ 正常追
    setPos(b1,0,4); p.pos.set(6,0,10); b1.target=p; b1.lastSeenT=g.time; let g3=g.aiGoal(b1);
    r.tgtOut={x:+g3.x.toFixed(1),z:+g3.z.toFixed(1),d:+Math.hypot(g3.x-6,g3.z-10).toFixed(2)};
    // 关卡 4：dom，目标点被放在敌方基地内 → 人机仍可进点占点
    g.mode='dom'; const z0=g.map.zones[0]; const oz={x:z0.x,z:z0.z}; z0.x=B.x; z0.z=B.z;
    const oldPick=g.pickZoneFor; g.pickZoneFor=()=>z0;
    setPos(b0,0,4); b0.team=0; b0.target=null; b0._zoneTgt=z0; b0._zoneTgtT=g.time+9;
    let g4=g.aiGoal(b0); r.domObj={x:+g4.x.toFixed(1),z:+g4.z.toFixed(1),dToZone:+Math.hypot(g4.x-B.x,g4.z-B.z).toFixed(1),zoneR:Math.min(z0.r-2,4.6)+0.01,inB:!!g.inEnemyHome(0,g4.x,g4.z,0)};
    g.pickZoneFor=oldPick; z0.x=oz.x; z0.z=oz.z;
    // 关卡 5：koth，热点在基地内 → 人机仍可进热点
    g.mode='koth'; g.ms.kothIdx=0; const sp=g.map.hpSpots[0]; const os={x:sp.x,z:sp.z}; sp.x=B.x; sp.z=B.z;
    setPos(b0,0,4); b0.team=0; b0.target=null; let g5=g.aiGoal(b0);
    r.kothObj={x:+g5.x.toFixed(1),z:+g5.z.toFixed(1),dToSpot:+Math.hypot(g5.x-B.x,g5.z-B.z).toFixed(1),maxR:Math.max(1.2,sp.r*0.52)+0.01,inB:!!g.inEnemyHome(0,g5.x,g5.z,0)};
    sp.x=os.x; sp.z=os.z;
    // 关卡 6：war，唯一敌人在 B 基地内，人机不追，回中场；team0装甲人机同样避开 C
    g.mode='war'; for(const a of g.actors) if(a.isBot && a!==b0) a.alive=false; p.alive=true; p.pos.set(B.x,0,B.z); p.team=1;
    setPos(b0,0,4); b0.target=p; b0.lastSeenT=g.time; let g6=g.aiGoal(b0);
    r.war={x:+g6.x.toFixed(1),z:+g6.z.toFixed(1),inB:!!g.inEnemyHome(0,g6.x,g6.z,0)};
    // 关卡 7：sd 安放目标在基地内 → 允许
    g.mode='sd'; g.ms=Object.assign({},g.ms||{}, {atkTeam:0,roundPhase:'planting',bomb:null,planterId:0,defuserId:1});
    const site=g.map.sites[g.ms.plantSite]; const os2={x:site.x,z:site.z}; site.x=B.x; site.z=B.z;
    setPos(b0,0,4); b0.team=0; b0.target=null; b0.id=0; let g7=g.aiGoal(b0);
    r.sdObj={x:+g7.x.toFixed(1),z:+g7.z.toFixed(1),dToSite:+Math.hypot(g7.x-B.x,g7.z-B.z).toFixed(1),maxR:Math.max(1.2,site.r-2)+0.01};
    site.x=os2.x; site.z=os2.z;
    return r;
  })())`));
  chk('TDM 人机：唯一敌人缩在敌方基地内时放弃追击，转去中场/目标点（不把基地当追击目标）', !aiRes.tgtInHome.inA, aiRes.tgtInHome);
  chk('人机误入敌方基地：aiGoal 优先返回基地外出口', !aiRes.botInside.inA && aiRes.botInside.dist > aiRes.botInside.r, aiRes.botInside);
  chk('TDM 人机：敌人在基地外时仍正常追击', aiRes.tgtOut.d <= 2.0, aiRes.tgtOut);
  chk('占点模式：目标点本身在基地内时人机仍允许进入占点', aiRes.domObj.inB && aiRes.domObj.dToZone <= aiRes.domObj.zoneR + 0.5, aiRes.domObj);
  chk('热点模式：热点本身在基地内时人机仍允许进入争夺', aiRes.kothObj.inB && aiRes.kothObj.dToSpot <= aiRes.kothObj.maxR + 0.5, aiRes.kothObj);
  chk('大战场：敌人在基地内时人机不追、回到中场区域', !aiRes.war.inB, aiRes.war);
  chk('爆破模式：安放点本身在基地内时仍允许进入安放', aiRes.sdObj.dToSite <= aiRes.sdObj.maxR + 0.5, aiRes.sdObj);

  // ---------- 5. playerGoal：自动战斗不追基地内目标 / 误入先撤 / 目标点允许 ----------
  const pgRes = J(await p.ev(`JSON.stringify((()=>{
    const g=G.Game,p=g.player; const A=g.teamSpawnHome(0), B=g.teamSpawnHome(1);
    const bots=g.actors.filter(a=>a.isBot); const eb=bots.find(b=>b.team===1);
    const r={}; g.paused=true; g.frozenAI=true;
    for(const a of g.actors) if(a.isBot) { a.alive=false; a.smartTarget=null; }
    g.mode='tdm'; p.team=0; p.alive=true; p.pos.set(0,0,0); p.smart=true; p.autoBattle=true; p.autoPath=false; p.autoGoal=null; p.path=null; p.goalT=0;
    // 唯一敌人位于 B 基地内
    eb.alive=true; eb.team=1; eb.pos.set(B.x,0,B.z); p.smartTarget=eb;
    let g1=g.playerGoal(); r.inHome={x:+g1.x.toFixed(1),z:+g1.z.toFixed(1),inB:!!g.inEnemyHome(0,g1.x,g1.z,0)};
    // 自己误入 B 基地 → 退出
    p.pos.set(B.x,0,B.z); p.smartTarget=eb; let g2=g.playerGoal(); r.inside={x:+g2.x.toFixed(1),z:+g2.z.toFixed(1),inB:!!g.inEnemyHome(0,g2.x,g2.z,0),dist:+g.homeDist(B,g2.x,g2.z).toFixed(1),r:B.r};
    // 目标在基地外 → 正常追
    p.pos.set(0,0,0); eb.pos.set(8,0,8); p.smartTarget=eb; let g3=g.playerGoal(); r.out={x:+g3.x.toFixed(1),z:+g3.z.toFixed(1),d:+Math.hypot(g3.x-8,g3.z-8).toFixed(2)};
    // 无基地外目标时去中场（不在 B）
    eb.pos.set(B.x,0,B.z); p.smartTarget=eb; let g4=g.playerGoal(); r.front={x:+g4.x.toFixed(1),z:+g4.z.toFixed(1),inB:!!g.inEnemyHome(0,g4.x,g4.z,0)};
    // kc 狗牌：B 基地内狗牌跳过，选场地内狗牌
    g.mode='kc'; g.kcTags=[{x:B.x,z:B.z,team:1},{x:9,z:-7,team:1}]; p.pos.set(0,0,0); p.smartTarget=null;
    let g5=g.playerGoal(); r.kc={x:+g5.x.toFixed(1),z:+g5.z.toFixed(1),dGood:+Math.hypot(g5.x-9,g5.z+7).toFixed(2),inB:!!g.inEnemyHome(0,g5.x,g5.z,0)};
    // war 战利品：基地内战利品跳过，选场地内战利品
    g.mode='war'; g.kcTags=[]; p.smartTarget=null; for(const o of g.actors) if(o.isBot) o.alive=false;
    const oldLU=g.lootUseful; g.lootUseful=()=>true;
    g.loots=[{x:B.x,z:B.z,alive:true,kind:'ammo'},{x:7,z:6,alive:true,kind:'ammo'}];
    let g6=g.playerGoal(); g.lootUseful=oldLU; g.loots=[];
    r.warLoot={x:+g6.x.toFixed(1),z:+g6.z.toFixed(1),dGood:+Math.hypot(g6.x-7,g6.z-6).toFixed(2),inB:!!g.inEnemyHome(0,g6.x,g6.z,0)};
    // dom / koth 目标点被放到 B 基地内 → playerGoal 仍指向目标点
    g.mode='dom'; const z0=g.map.zones[0], oz={x:z0.x,z:z0.z}, ozs=g.map.zones; z0.x=B.x; z0.z=B.z; g.map.zones=[z0]; p.pos.set(0,0,0);
    let g7=g.playerGoal(); r.dom={dToZone:+Math.hypot(g7.x-B.x,g7.z-B.z).toFixed(1),inB:!!g.inEnemyHome(0,g7.x,g7.z,0),zoneR:2.85}; z0.x=oz.x; z0.z=oz.z; g.map.zones=ozs;
    g.mode='koth'; g.ms.kothIdx=0; const sp=g.map.hpSpots[0], os={x:sp.x,z:sp.z}; sp.x=B.x; sp.z=B.z; p.pos.set(0,0,0);
    let g8=g.playerGoal(); r.koth={dToSpot:+Math.hypot(g8.x-B.x,g8.z-B.z).toFixed(1),inB:!!g.inEnemyHome(0,g8.x,g8.z,0),spotR:2.25}; sp.x=os.x; sp.z=os.z;
    return r;
  })())`));
  chk('自动战斗：敌人缩在敌方基地内时 playerGoal 不指向基地内，改去中场', !pgRes.inHome.inB, pgRes.inHome);
  chk('自动战斗：玩家误入敌方基地时 playerGoal 返回基地外出口', !pgRes.inside.inB && pgRes.inside.dist > pgRes.inside.r, pgRes.inside);
  chk('自动战斗：敌人在基地外时仍正常追击', pgRes.out.d <= 2.0, pgRes.out);
  chk('自动战斗：没有可追目标时巡控中场且落点在敌方基地外', !pgRes.front.inB, pgRes.front);
  chk('确认击杀：playerGoal 跳过敌方基地内的狗牌，选场地内狗牌', !pgRes.kc.inB && pgRes.kc.dGood <= 1.2, pgRes.kc);
  chk('大战场：playerGoal 跳过敌方基地内的战利品，选场地内战利品', !pgRes.warLoot.inB && pgRes.warLoot.dGood <= 1.2, pgRes.warLoot);
  chk('占点/热点：目标点本身在基地内时自动战斗仍前往目标点', pgRes.dom.inB && pgRes.dom.dToZone <= 3.2 && pgRes.koth.inB && pgRes.koth.dToSpot <= 2.8, { dom: pgRes.dom, koth: pgRes.koth });

  // ---------- 6. 真实模拟：自动战斗走位 + 人机交火走位不压进基地 ----------
  const simRes = J(await p.ev(`JSON.stringify((()=>{
    const g=G.Game,p=g.player; const A=g.teamSpawnHome(0), B=g.teamSpawnHome(1);
    const r={}; g.paused=true; g.frozenAI=false; g.playerLocked=false; g.keys={}; g.input.jump=false; g.input.slide=false;
    // 清理敌人：只留一个 team1 人机缩在 B 基地内，带出生保护
    for(const a of g.actors) if(a.isBot) a.alive=false;
    const eb=g.actors.find(a=>a.isBot&&a.team===1);
    g.mode='tdm'; p.alive=true; p.hp=p.maxHp; p.team=0; p.pos.set(0,0,0); p.yaw=0; p.pitch=0; p.vel.x=0; p.vel.z=0; p.vehicle=null;
    p.smart=true; p.autoBattle=true; p.autoPath=true; p.autoGoal=null; p.path=null; p.goalT=0; p.repathT=0; p.smartTarget=null; p.smartThinkT=0; p.stance='stand'; p.vaultT=0; p.medT=0; p.deadT=0;
    eb.alive=true; eb.hp=eb.maxHp; eb.pos.set(B.x,0,B.z); eb.spawnProtect=99; eb.team=1; eb.smartTarget=null; eb.target=null; eb.seesTarget=false;
    const sx=p.pos.x, sz=p.pos.z; let minB=1e9, maxMove=0, enterT=0;
    for(let i=0;i<320;i++){ g.updatePlayer(0.04); const d=g.homeDist(B,p.pos.x,p.pos.z); minB=Math.min(minB,d); maxMove=Math.max(maxMove,Math.hypot(p.pos.x-sx,p.pos.z-sz)); if(d<=B.r) enterT++; }
    r.autoMove={minB:+minB.toFixed(2),r:B.r,maxMove:+maxMove.toFixed(2),enterT,px:+p.pos.x.toFixed(1),pz:+p.pos.z.toFixed(1)};
    // 玩家在 B 基地内，自动战斗 → 先走出去
    p.pos.set(B.x,0,B.z); p.autoGoal=null; p.path=null; p.goalT=0; p.arriveT=0; p.goalT=0; p.autoBattle=true; p.autoPath=true;
    for(let i=0;i<220;i++){ g.updatePlayer(0.04); }
    r.autoExit={dist:+g.homeDist(B,p.pos.x,p.pos.z).toFixed(2),r:B.r,px:+p.pos.x.toFixed(1),pz:+p.pos.z.toFixed(1)};
    // 人机交火走位：玩家缩在 B 基地内，人机从基地外接近，模拟 5 秒不应压进基地
    const bot=g.actors.find(a=>a.isBot&&a.team===0)||g.actors.find(a=>a.isBot);
    p.alive=true; p.hp=p.maxHp; p.pos.set(B.x,0,B.z); p.team=1; p.stance='stand'; p.vel.x=0; p.vel.z=0;
    bot.alive=true; bot.hp=bot.maxHp; bot.team=0; bot.vehicle=null; bot.target=p; bot.lastSeenT=g.time; bot.seesTarget=true; bot.thinkT=999; bot.fireCd=999; bot._zoneTgt=null; bot._zoneTgtT=-99; bot.stance='stand';
    // 在 B 基地外 6m 处面向基地
    const q=g.xzSegNearest(B.x,B.z,B.x1,B.z1,B.x2,B.z2); let ox=q.x,oz=q.z; const ol=Math.hypot(ox,oz)||1; ox/=ol; oz/=ol;
    const startD=B.r+6; let bx=ox*startD, bz=oz*startD; bot.pos.set(bx,0,bz); bot.yaw=Math.atan2(-(B.x-bx),-(B.z-bz));
    // 清空掩体避免被墙挡视线，直接验证交火走位分支
    const oldCols=g.map.colliders; g.map.colliders=[]; g.frozenAI=false;
    let minBD=1e9, enterB=0;
    for(let i=0;i<140;i++){ bot.thinkT=999; bot.target=p; bot.lastSeenT=g.time; bot.seesTarget=true; bot.updateBot(0.035); const d=g.homeDist(B,bot.pos.x,bot.pos.z); minBD=Math.min(minBD,d); if(d<=B.r) enterB++; }
    g.map.colliders=oldCols;
    r.botGuard={minD:+minBD.toFixed(2),r:B.r,enterB,bx:+bot.pos.x.toFixed(1),bz:+bot.pos.z.toFixed(1),startD:+startD.toFixed(1)};
    return r;
  })())`));
  chk('自动战斗实跑 12.8 秒：不会走进敌方出生基地（也不会把基地内目标当追击点）', simRes.autoMove.minB > simRes.autoMove.r && simRes.autoMove.enterT === 0 && simRes.autoMove.maxMove > 1.5, simRes.autoMove);
  chk('自动战斗实跑：玩家误入敌方基地后会主动走出基地', simRes.autoExit.dist > simRes.autoExit.r, simRes.autoExit);
  chk('人机交火走位：目标缩在基地内时人机不压进基地（5 秒模拟 0 帧进入基地）', simRes.botGuard.enterB === 0 && simRes.botGuard.minD > simRes.botGuard.r, simRes.botGuard);
  chk('桌面全程无脚本错误', p.errors.length === 0, p.errors.slice(0, 5));
} catch (e) {
  console.error('TEST EXCEPTION', e && e.stack || e); fail++;
} finally { await p.close(); }

console.log('\nSUMMARY pass=' + pass + ' fail=' + fail + (fail ? ' fails=' + JSON.stringify(fails) : ''));
process.exit(fail ? 1 : 0);
