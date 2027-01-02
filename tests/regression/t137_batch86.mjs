// 第 86 批验收：
// ① 装甲模式智能战斗自动上载具 / 危险自动下车躲避（AI 实跑：上车→驾驶移动→低血量跳车→朝安全方向躲避且冷却内不抢车）；
// ② 赛季通行证 / 抽奖 / 开箱 / 月度签到 随机补发「尚未拥有」的名片 / 枪皮 / 角色 / 武器，且不重复发放已有收藏；
// ③ 账号双端同步：mergeSaves 数值取最大、数组并集、bp/ach 并集、stats 取最大；自动同步开关本机持久化（刷新后仍保持关闭）；
// ④ 大战场新增带合理建筑的图（临河古镇 1.45 倍） + 装甲模式新增带合理建筑的图（赤岩机场）；
// ⑤ 内存清理：disposeMapGroup 释放独占几何体 / 材质 / 地面与天穹贴图，共享缓存不误释放；退出战斗清空地图缓存；奖励缓存只保留单条；
// ⑥ 装甲模式 7 张地图载具编成两两不同（各 10 台、5 类齐全）。
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const __HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__HERE, '../..');
const FILE = path.join(ROOT, '使命行动.html');
const DIR = path.join(ROOT, 'tests', 'screenshots') + path.sep;
const url = pathToFileURL(FILE).href;
let pass = 0, fail = 0; const fails = [];
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info))); if (ok) pass++; else { fail++; fails.push(n); } };
const J = s => JSON.parse(s);

for (const cfg of [{ w: 1280, h: 680, m: false, tag: '桌面' }, { w: 844, h: 390, m: true, tag: '手机' }]) {
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait, tag = cfg.tag;
  try {
    await b.nav(url);
    for (let i = 0; i < 240; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    chk(tag + ' 启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

    // ---------- ① 地图池与元数据 ----------
    const mp = J(await ev(`JSON.stringify((()=>{ const m=G.MMAPD.armorairbase||{}; return { maps:G.MAPS.length, std:G.STD_MAPS.length, armor:G.ARMOR_MAPS.length, war:G.WAR_MAPS.length,
      airArmor:G.ARMOR_MAPS.includes('armorairbase'), airInMaps:G.MAPS.some(x=>x.id==='armorairbase'), oldWar:G.WAR_MAPS.includes('oldtown'), oldStd:G.STD_MAPS.some(x=>x.id==='oldtown'),
      name:m.name, size:m.size, armorFlag:m.armor===true, kind:m.kind, desc:m.desc||'', overcast:G.MAPS.filter(x=>!!x.overcast).length }; })())`));
    chk(tag + ' 地图总数 52（第 192 批核弹小镇）/ 装甲 12 张 / 大战场 11 张（临河古镇与赤岩机场仍在新批次中保留）', mp.maps === 52 && mp.std === 40 && mp.airArmor && mp.airInMaps && mp.armor === 12 && mp.war === 11 && mp.oldWar && mp.oldStd, mp);
    chk(tag + ' 赤岩机场元数据：200×200 装甲图、含跑道/机库/塔台/油罐描述、非阴天（当前阴天地图 22 张）', mp.size === 200 && mp.armorFlag && /赤岩机场/.test(mp.name) && /跑道/.test(mp.desc) && /机库/.test(mp.desc) && mp.kind !== 'overcast' && mp.overcast === 22, mp);

    // ---------- ⑥ 七张装甲图载具编成两两不同 ----------
    const arm = J(await ev(`JSON.stringify((()=>{ const out={list:[],sigs:{},sizes:{},ok:true,bad:[]};
      for(const id of G.ARMOR_MAPS){ const m=G.buildMap(id); const c={}; let n=0; for(const p of m.vehPads){ const t=p.type||p[2]; c[t]=(c[t]||0)+1; n++; }
        const sig=['tank','ifv','apc','jeep','spaa','heli','mlrs','jet'].map(t=>t+(c[t]||0)).join('|'); out.list.push(id); out.sigs[id]=sig; out.sizes[id]={n,cols:m.colliders.length,dest:(m.destructibles||[]).length};
        if(n!==10||c.tank<1||(c.ifv<1&&c.apc<1)||(c.jeep<1&&c.spaa<1)||c.heli<1||c.mlrs<1||m.colliders.length<80||(m.destructibles||[]).length<9||m.maxX<m.size/2-1) out.bad.push(id);
        if(c.tank<1||c.heli<1||c.mlrs<1) out.bad.push(id+':empty'); }
      const uniq=Object.values(out.sigs); out.uniq=uniq.length; out.distinct=new Set(uniq).size; return out; })())`));
    chk(tag + ' 装甲 12 张图每图 10 处停机坪、主战载具齐全（含新增步战/高炮/战机）、建筑碰撞体 ≥80、可破坏物 ≥9', arm.list.length === 12 && arm.bad.length === 0, arm.bad);
    chk(tag + ' 装甲 12 张图载具编成签名两两不同（12 张各不相同）', arm.uniq === 12 && arm.distinct === 12, arm.sigs);

    // ---------- ④ 新地图建筑与出生点 ----------
    const ab = J(await ev(`JSON.stringify((()=>{ const m=G.buildMap('armorairbase'); const names=(m.destructibles||[]).map(d=>d.name);
      const sp={}; for(const k of ['a','b','c']) sp[k]=(m.spawns[k]||[]).length;
      let clear=true; for(const k of ['a','b','c']) for(const s of (m.spawns[k]||[])){ const r=G.collideStep(m,s.x,s.z,0.46,s.x,s.z); if(Math.hypot(r.x-s.x,r.z-s.z)>0.05) clear=false; }
      const c=m.colliders.filter(x=>x.maxx>m.size/2+1||x.minx<-m.size/2-1||x.maxz>m.size/2+1||x.minz<-m.size/2-1).length;
      return { cols:m.colliders.length, dest:names.length, hasHangar:names.some(n=>/机库/.test(n)), hasHao:names.some(n=>/机务楼|航材仓库/.test(n)), hasTower:names.some(n=>/塔台/.test(n)), hasFuel:names.some(n=>/油罐/.test(n)),
        hasSand:m.colliders.filter(c=>c.h>=1.08&&c.h<=1.25&&Math.max(c.w||0,c.d||0)>=2.4).length>=3, sp, clear, c, nan:m.colliders.some(x=>!isFinite(x.x)||!isFinite(x.z)||!isFinite(x.minx)||!isFinite(x.maxx)) }; })())`));
    chk(tag + ' 赤岩机场：含机库 / 机务楼 / 塔台 / 航空油罐 / 沙袋等合理建筑，碰撞体无越界无 NaN', ab.cols > 100 && ab.hasHangar && ab.hasHao && ab.hasTower && ab.hasFuel && ab.hasSand && ab.c === 0 && !ab.nan, ab);
    chk(tag + ' 赤岩机场三方出生点齐全且 0.46m 出生净空', ab.sp.a >= 4 && ab.sp.b >= 4 && ab.sp.c >= 4 && ab.clear, ab.sp);

    const ow = J(await ev(`JSON.stringify((()=>{ const m=G.buildMap('oldtown', true); let clear=true;
      for(const k of ['a','b','c']) for(const s of (m.spawns[k]||[])){ const r=G.collideStep(m,s.x,s.z,0.46,s.x,s.z); if(Math.hypot(r.x-s.x,r.z-s.z)>0.05) clear=false; }
      const roofs=m.colliders.filter(c=>c.kind==='roof').length, walls=m.colliders.filter(c=>c.kind==='wall'&&c.top>=3.5).length;
      const tower=m.colliders.find(c=>Math.abs(c.x)<1.2&&Math.abs(c.z-19.5)<1.5&&c.top>13), fountain=m.colliders.find(c=>c.shape==='cyl'&&Math.hypot(c.x,c.z)<0.8&&c.r>2.2&&c.h<1.0);
      return { size:m.size, big:!!m.big, cols:m.colliders.length, roofs, walls, hasTower:!!tower, hasFountain:!!fountain, clear, nan:m.colliders.some(x=>!isFinite(x.x)||!isFinite(x.minx)) }; })())`));
    chk(tag + ' 大战场临河古镇（1.45 倍超宽）：含钟楼/喷泉与屋顶≥10/墙体≥30 的合理建筑，出生点净空、无 NaN', ow.big && ow.size > 84 && ow.cols > 100 && ow.roofs >= 10 && ow.walls >= 30 && ow.hasTower && ow.hasFountain && ow.clear && !ow.nan, ow);

    // ---------- ⑤ 内存释放：disposeMapGroup ----------
    const dm = J(await ev(`JSON.stringify((()=>{ const m=G.buildMap('armorfield'); let g1=null, sharedMat=null, ownMat=null, tex=null;
      m.group.traverse(o=>{ if(!o.isMesh) return; if(!g1 && o.geometry && !o.geometry.__shared) g1=o.geometry; const mm=o.material; if(mm && !Array.isArray(mm)){ if(!sharedMat && mm.__shared && !mm.map) sharedMat=mm; if(!ownMat && !mm.__shared) ownMat=mm; if(!tex && mm.map && mm.map.__owned) tex=mm.map; } });
      let gd=0, od=0, sd=0, td=0; let og=g1&&g1.dispose, om=ownMat&&ownMat.dispose, sm=sharedMat&&sharedMat.dispose, ot=tex&&tex.dispose;
      if(g1) g1.dispose=function(){ gd++; };
      if(ownMat) ownMat.dispose=function(){ od++; };
      if(sharedMat) sharedMat.dispose=function(){ sd++; };
      if(tex) tex.dispose=function(){ td++; };
      G.disposeMapGroup(m.group);
      if(g1) g1.dispose=og; if(ownMat) ownMat.dispose=om; if(sharedMat) sharedMat.dispose=sm; if(tex) tex.dispose=ot;
      return { hasFn:typeof G.disposeMapGroup==='function', hasG:!!g1, hasOwn:!!ownMat, hasShared:!!sharedMat, hasTex:!!tex, gd, od, sd, td }; })())`));
    chk(tag + ' disposeMapGroup：释放独占几何体 / 非共享材质 / 独占贴图，且不误释放共享材质', dm.hasFn && dm.gd > 0 && dm.od > 0 && dm.sd === 0 && (!dm.hasTex || dm.td > 0), dm);

    // ---------- ⑤ 战斗退出清空地图 + 重开可重建 ----------
    await ev(`(()=>{ const g=G.Game; g.startBattle({mode:'armor',mapId:'armorairbase',diff:1,ranked:false,training:false}); g.frozenAI=true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false; window._oldGroup=g.map.group; return 1; })()`);
    await wait(350);
    if (!cfg.m) await b.shot(DIR + 't137_airbase_pc.png');
    const q1 = J(await ev(`JSON.stringify((()=>{ G.Game.quitBattle(true); return { state:G.Game.state, map:G.Game.map, cache:Object.keys(G.Game.mapCache||{}).filter(k=>!k.startsWith('__')).length }; })())`));
    chk(tag + ' 退出战斗后清空 map 引用，缓存只保留最近 1 张地图（不累积多图显存）', q1.state === 'menu' && q1.map === null && q1.cache === 1, q1);
    const re = J(await ev(`JSON.stringify((()=>{ const g=G.Game; g.startBattle({mode:'armor',mapId:'armorairbase',diff:1,ranked:false,training:false}); g.frozenAI=true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false; const same=g.map.group===window._oldGroup; const out={same, veh:g.vehicles.length, cols:g.map.colliders.length}; return out; })())`));
    chk(tag + ' 再次进入同一地图复用最近一张缓存（不重复建图，10 台载具正常生成）', re.same && re.veh === 10 && re.cols > 100, re);
    // 切换到另一张地图：上一张的独占资源被 disposeMapGroup 释放，缓存中只留下新图
    const sw = J(await ev(`JSON.stringify((()=>{ const g=G.Game; const m=g.map; let gg=null; m.group.traverse(o=>{ if(!gg&&o.isMesh&&o.geometry&&!o.geometry.__shared) gg=o.geometry; }); let gd=0; const og=gg.dispose; gg.dispose=function(){ gd++; };
      g.startBattle({mode:'armor',mapId:'armorfield',diff:1,ranked:false,training:false}); g.frozenAI=true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false; gg.dispose=og;
      const keys=Object.keys(g.mapCache||{}).filter(k=>!k.startsWith('__')); return { gd, sameGroup:g.map.group===m.group, keys, veh:g.vehicles.length }; })())`));
    chk(tag + ' 切换另一张装甲图：旧图独占几何体被释放、缓存只留新图（不残留旧图显存）', sw.gd > 0 && !sw.sameGroup && sw.keys.length === 1 && sw.keys[0] === 'armorfield' && sw.veh === 10, sw);

    // ---------- ① 智能战斗自动载具（AI 实跑） ----------
    if (!cfg.m) {
      const r1 = J(await ev(`JSON.stringify((()=>{ const g=G.Game,p=g.player; g.frozenAI=false; const v=g.vehicles.find(x=>x.def.id==='tank')||g.vehicles[0]; p.smart=true; p.autoBattle=true; p.alive=true; p.pos.x=v.pos.x+5; p.pos.z=v.pos.z; p.pos.y=0; p._vehScanT=0; p._vehAvoidT=0; p._vehWant=null; window._v=v;
        for(let i=0;i<14;i++) g.updateBattle(0.05);
        const inp=p.vehicle===v; let d0=0; if(inp){ const x0=v.pos.x,z0=v.pos.z; for(let i=0;i<36;i++) g.updateBattle(0.05); d0=Math.hypot(v.pos.x-x0,v.pos.z-z0); }
        return { smartOn:g.playerAutoVehicleOn(p), entered:inp, type:v.def.id, moved:+d0.toFixed(2), sp:+(v.speedNow||0).toFixed(2), fire:!!p.fireHeld, t:+g.time.toFixed(2) }; })())`));
      chk(tag + ' 智能战斗：玩家自动上车（进入坦克）并 AI 驾驶前进 ≥3m', r1.smartOn && r1.entered && r1.type === 'tank' && r1.moved >= 3, r1);
      const r2 = J(await ev(`JSON.stringify((()=>{ const g=G.Game,p=g.player,v=p.vehicle; if(!v) return {no:1}; v.hp=v.maxHp*0.2; v.lastHitT=g.time-0.1; for(let i=0;i<3;i++) g.updateBattle(0.05);
        const after={ inVeh:!!p.vehicle, alive:p.alive, why:p._vehExitWhy||'', dodgeLeft:+(p._vehDodgeT-g.time).toFixed(2), avoidLeft:+(p._vehAvoidT-g.time).toFixed(2), goalOk:!!(p.autoGoal&&isFinite(p.autoGoal.x)&&isFinite(p.autoGoal.z)) };
        const dg0=Math.hypot(p.pos.x-p.autoGoal.x,p.pos.z-p.autoGoal.z); for(let i=0;i<40;i++) g.updateBattle(0.05); const dg1=Math.hypot(p.pos.x-p.autoGoal.x,p.pos.z-p.autoGoal.z);
        return Object.assign(after,{ dg0:+dg0.toFixed(2), dg1:+dg1.toFixed(2), reentered:!!p.vehicle, movedAway:dg1<dg0-0.5, want:!!p._vehWant }); })())`));
      chk(tag + ' 智能战斗：载具低血量自动下车（提示原因「低血量」、存活、设 4.5s 避车冷却与 2.8s 躲避窗口）', !r2.no && !r2.inVeh && r2.alive && r2.why === '低血量' && r2.dodgeLeft > 1 && r2.avoidLeft > 2 && r2.goalOk, r2);
      chk(tag + ' 智能战斗：下车后朝背离威胁方向移动躲避、冷却期内不再抢车', r2.movedAway && !r2.reentered && !r2.want, r2);
      await ev(`(()=>{ G.Game.quitBattle(true); return 1; })()`); await wait(120);
    }

    // ---------- ② 奖励补发未拥有收藏 ----------
    const rw = J(await ev(`JSON.stringify((()=>{ const S=G.S; S.unlockAll=false; S.unlockedSkins=[]; S.unlockedOutfits=[]; S.unlockedCards=[]; S.bpWeapons={}; S.bp.coll={cards:[],skins:[],chars:[],weapons:[]};
      const before={ missCard:G.missingCollectibles(['card']).length, missSkin:G.missingCollectibles(['skin']).length, missChar:G.missingCollectibles(['char']).length, missWeapon:G.missingCollectibles(['weapon']).length };
      const c0=G.cardsUnlocked(S).length; const ids=[]; for(let i=0;i<12;i++){ const g=G.grantRandomMissing(['card']); if(g) ids.push(g.id); }
      const cardsAfter=G.cardsUnlocked(S).length; const uniq=new Set(ids).size;
      const s1=G.grantRandomMissing(['skin']), c1=G.grantRandomMissing(['char']), w1=G.grantRandomMissing(['weapon']);
      const skAfter=S.unlockedSkins.length, chAfter=S.unlockedOutfits.length, wpAfter=Object.keys(S.bpWeapons||{}).length;
      // 全拥有回落
      S.unlockAll=true; const allNull=G.grantRandomMissing(['card','skin','char','weapon']);
      S.unlockAll=false;
      return { before, uniq, cardsAfter, c0, n12:ids.length, skAfter, chAfter, wpAfter, s1:s1&&s1.text, c1:c1&&c1.text, w1:w1&&w1.text, allNull:allNull===null }; })())`));
    chk(tag + ' 未拥有收藏池：名片/枪皮/角色/武器均有大量未拥有项可补发', rw.before.missCard >= 10 && rw.before.missSkin > 50 && rw.before.missChar > 100 && rw.before.missWeapon > 20, rw.before);
    chk(tag + ' grantRandomMissing：连发 12 张名片全部不同且真正解锁进收藏；枪皮/角色/武器各解锁 1 个', rw.n12 === 12 && rw.uniq === 12 && rw.cardsAfter - rw.c0 === 12 && rw.skAfter === 1 && rw.chAfter === 1 && rw.wpAfter === 1 && /解锁/.test(rw.s1 || '') && /解锁/.test(rw.c1 || '') && /解锁/.test(rw.w1 || ''), rw);
    chk(tag + ' 收藏全拥有时 grantRandomMissing 返回 null（调用方回落常规奖池）', rw.allNull, rw);

    const bpz = J(await ev(`JSON.stringify((()=>{ const S=G.S; S.unlockAll=false; S.unlockedSkins=[]; S.unlockedOutfits=[]; S.unlockedCards=[]; S.bpWeapons={};
      const a1=G.bpRewardsFor('s1',0); const k1=G._bpCacheKeys().length; const sig1=JSON.stringify(a1).length;
      G.grantRandomMissing(['skin']); const a2=G.bpRewardsFor('s1',0); const k2=G._bpCacheKeys().length;
      G.bpRewardsFor('s2',1); G.bpRewardsFor('s3',2); const k3=G._bpCacheKeys().length;
      return { rebuilt:a1!==a2, k1, k2, k3, len:a1.length, sig1, sig2:JSON.stringify(a2).length }; })())`));
    chk(tag + ' 通行证奖励表：拥有状态变化后重建；缓存只保留最新 1 条（不随赛季/拥有状态无限增长）', bpz.rebuilt && bpz.k1 === 1 && bpz.k2 === 1 && bpz.k3 === 1 && bpz.len >= 100, bpz);

    const ld = J(await ev(`JSON.stringify((()=>{ const S=G.S; S.unlockAll=false; S.unlockedSkins=[]; S.unlockedOutfits=[]; S.unlockedCards=[]; S.bpWeapons={}; S.bp.coll={cards:[],skins:[],chars:[],weapons:[]};
      const cnt=()=>G.cardsUnlocked(S).length+S.unlockedSkins.length+S.unlockedOutfits.length+Object.keys(S.bpWeapons||{}).length;
      const c0=cnt(); S.cp=100000; S.draw.left=100; let granted=0, okDraws=0;
      const realRnd=Math.random; for(let i=0;i<70;i++){ const res=G.doDraw(); if(res&&res.ok){ okDraws++; const txt=((res.prize&&res.prize.text)||'')+((res.prize&&res.prize.name)||''); if(/解锁|新名片|新枪皮|新角色|新武器/.test(txt)) granted++; } }
      const c1=cnt(); S.boxes=40; let gz=0, okCrate=0;
      for(let i=0;i<40;i++){ if(S.crateDaily){ S.crateDaily.date='2000-01-01'; S.crateDaily.used=0; } const res=G.openCrate(false); if(res&&res.ok){ okCrate++; const it=(res.rec&&res.rec.items)||[]; if(it.some(x=>/随机新|解锁/.test((x.label||'')+(x.text||'')))) gz++; } }
      const c2=cnt();
      S.sign={month:'',count:0,last:'',days:{},log:[]}; let signG=0; const rr=Math.random; Math.random=()=>0.1;
      for(let d=1;d<=10;d++){ S.sign.month=''; const res=G.claimMonthlySign(new Date(2027,5,d,10)); const txt=JSON.stringify(res); if(/granted|解锁|随机惊喜/.test(txt)) signG++; }
      Math.random=rr;
      return { c0, c1, c2, granted, okDraws, gz, okCrate, signG, signC:Object.keys(S.sign.days||{}).length }; })())`));
    chk(tag + ' 抽奖 70 次：抽中未拥有收藏奖励并真实解锁（收藏总数增长）', ld.okDraws === 70 && ld.granted >= 3 && ld.c1 > ld.c0, ld);
    chk(tag + ' 开箱 40 次：抽中未拥有收藏奖励并真实解锁', ld.okCrate === 40 && ld.gz >= 3 && ld.c2 > ld.c1, ld);
    chk(tag + ' 月度签到 10 天（强制随机命中惊喜）：补发未拥有收藏 / 随机惊喜', ld.signG >= 5, ld);

    // ---------- ③ 账号同步 ----------
    const ac = J(await ev(`JSON.stringify((()=>{ const A=G.Acc, D=A._debug; D.saveAutoPref('tester_u', false); const f1=D.autoPrefFor('tester_u'); D.saveAutoPref('tester_u2', true); const f2=D.autoPrefFor('tester_u2');
      const a=G.defaultSave(), c=G.defaultSave(); a.cp=500; a.tokens=3; a.kills=10; a.unlockedSkins=['x']; a.unlockedOutfits=['o1']; a.unlockedCards=['c1']; a.bpWeapons={w1:true}; a.ach={a1:true}; a.rank=3; a.stats=Object.assign({},a.stats,{a:1,b:{c:2},history:[{at:1,mode:'tdm',score:10}]});
      c.cp=800; c.tokens=1; c.kills=7; c.unlockedSkins=['y']; c.unlockedOutfits=['o2']; c.unlockedCards=[]; c.bpWeapons={w2:true}; c.ach={a2:true}; c.rank=5; c.stats=Object.assign({},c.stats,{a:4,b:{c:1,d:3},history:[{at:2,mode:'tdm',score:20},{at:1,mode:'tdm',score:10}]});
      const m=A.mergeSaves(a,c);
      return { hasMerge:typeof A.mergeSaves==='function', hasSync:typeof A.syncNow==='function', f1, f2, ls:!!localStorage.getItem('cod_op_autosync_v1'),
        cp:m.cp, tokens:m.tokens, kills:m.kills, sk:m.unlockedSkins.slice().sort(), out:m.unlockedOutfits.slice().sort(), cd:m.unlockedCards, bw:m.bpWeapons, ach:m.ach, rank:m.rank,
        st:m.stats, hist:m.stats.history.length }; })())`));
    chk(tag + ' 自动同步开关持久化：保存后本地偏好为 false / true 并写入 localStorage', ac.f1 === false && ac.f2 === true && ac.ls && ac.hasMerge && ac.hasSync, ac);
    chk(tag + ' mergeSaves：数值取最大（cp 800 / tokens 3 / kills 10 / rank 5）、数组与 bpWeapons/ach 并集、stats 逐键取最大、history 去重', ac.cp === 800 && ac.tokens === 3 && ac.kills === 10 && ac.rank === 5 && JSON.stringify(ac.sk) === '["x","y"]' && JSON.stringify(ac.out) === '["o1","o2"]' && ac.cd.length === 1 && ac.bw.w1 && ac.bw.w2 && ac.ach.a1 && ac.ach.a2 && Object.keys(ac.ach).length === 2 && ac.st.a === 4 && ac.st.b.c === 2 && ac.st.b.d === 3 && ac.hist === 2, ac);

    // 刷新页面后偏好仍在：自动存档关闭不会被重置
    await b.nav(url);
    for (let i = 0; i < 240; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    const pf = J(await ev(`JSON.stringify({ off:G.Acc._debug.autoPrefFor('tester_u'), on:G.Acc._debug.autoPrefFor('tester_u2'), src:(G.Acc.setAutoSync||'').toString().includes('saveAutoPref') })`));
    chk(tag + ' 刷新页面后：关闭自动同步的账号仍为关闭，未关闭的仍为开启；setAutoSync 持久化偏好', pf.off === false && pf.on === true && pf.src, pf);

    chk(tag + ' 全程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } catch (e) {
    console.log('  EXCEPTION ' + e.message); fail++; fails.push(tag + ':exception:' + e.message);
  }
  await b.close();
}
console.log(`\n== 第 86 批专项：${pass} 通过 / ${fail} 失败 ==`);
if (fail) { console.log('FAILS:', fails); process.exitCode = 1; }
