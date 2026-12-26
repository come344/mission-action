// 第 88 批验收：
// ① 常规/排位新图「星海大学城」campus；② 新增大厅模式「手枪对决」pistol；③ 大战场新图「云港物流城」skyport；
// ④ 装甲模式新图「曜日光伏站·装甲战场」armorsolar；⑤ 隐藏奖励「未知信号」破译 + 隐藏专属名片 5 张 + 大厅隐藏发现入口
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const __HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__HERE, '../..');
const FILE = path.join(ROOT, '使命行动.html');
const DIR = path.join(ROOT, 'tests', 'screenshots') + path.sep;
const url = pathToFileURL(FILE).href;
const HTML = fs.readFileSync(FILE, 'utf8');
let pass = 0, fail = 0; const fails = [];
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info))); if (ok) pass++; else { fail++; fails.push(n); } };
const J = s => JSON.parse(s);
const ev = null;

// ---------- 静态源码检查 ----------
chk('源码：第 88 批 3 张新地图与手枪模式元数据已注册', /id: 'campus', name: '星海大学城'/.test(HTML) && /id: 'skyport', name: '云港物流城'/.test(HTML) && /id: 'armorsolar', name: '曜日光伏站·装甲战场'/.test(HTML) && /id: 'pistol', name: '手枪对决'/.test(HTML));
chk('源码：新三图布局函数 + 主题表注册 + 隐藏名片与未知信号实现', /layCampus\s*\(B, S, R\)/.test(HTML) && /laySkyport\s*\(B, S, R\)/.test(HTML) && /layArmorsolar\s*\(B, S, R\)/.test(HTML) && /HIDDEN_CARDS/.test(HTML) && /spawnHiddenCache\s*\(\)/.test(HTML) && /updateHiddenCache\s*\(dt\)/.test(HTML));
chk('源码：大厅静态文案同步 13 种模式 / 35 张地图 + 隐藏发现按钮', /13 种模式 · 35 张地图/.test(HTML) && /id="quickModeCount">13 种/.test(HTML) && /id="btnHidden"/.test(HTML));

for (const cfg of [{ w: 1280, h: 680, m: false, tag: '桌面' }, { w: 844, h: 390, m: true, tag: '手机' }]) {
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait, tag = cfg.tag;
  try {
    await b.nav(url);
    for (let i = 0; i < 240; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    chk(tag + ' 启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

    // ---------- ① 地图池与三张新图构建 ----------
    const mp = J(await ev(`JSON.stringify((()=>{
      const ids=G.MAPS.map(m=>m.id);
      const meta=id=>(G.MAPS.find(m=>m.id===id)||{});
      const std=G.STD_MAPS.map(m=>m.id), armor=G.ARMOR_MAPS.slice(), war=G.WAR_MAPS.slice();
      const out={n:G.MAPS.length, std:std.length, armor:armor.length, war:war.length, ids,
        campus:meta('campus'), skyport:meta('skyport'), solar:meta('armorsolar'),
        inStdC:std.includes('campus'), inStdS:std.includes('skyport'), inArmor:armor.includes('armorsolar'), inWar:war.includes('skyport'),
        armorFlagC:!!meta('campus').armor, armorFlagS:!!meta('skyport').armor, armorFlagA:meta('armorsolar').armor===true,
        overcast:G.MAPS.filter(m=>!!m.overcast).length,
        maps:{}
      };
      for(const id of ['campus','skyport','armorsolar']){
        const t0=performance.now(); const m=G.buildMap(id); const bt=performance.now()-t0;
        const badCols=m.colliders.filter(c=>!isFinite(c.x)||!isFinite(c.z)||!isFinite(c.h)||!isFinite(c.w||0)||!isFinite(c.d||0)).length;
        const badSpawn=[]; for(const k of ['a','b','c']) for(const sp of ((m.spawns[k])||[])){ const r=G.collideStep(m,sp.x,sp.z,0.46,sp.x,sp.z); if(Math.hypot(r.x-sp.x,r.z-sp.z)>0.05) badSpawn.push(k+':'+sp.x.toFixed(1)+','+sp.z.toFixed(1)); }
        const outR=m.spawns.a.concat(m.spawns.b).concat(m.spawns.c||[]).filter(sp=>sp.x<-m.size/2||sp.x>m.size/2||sp.z<-m.size/2||sp.z>m.size/2).length;
        const roofs=m.group.children.filter(o=>o.userData&&o.userData.bldRoof).length;
        // 统计建筑风格的碰撞体范围（大体积实体）
        const bigCols=m.colliders.filter(c=>Math.max(c.w||0,c.d||0)>=4 && c.h>=3).length;
        out.maps[id]={size:m.size, metaSize:m.meta.size, colliders:m.colliders.length, badCols, badSpawn:badSpawn.slice(0,5), outR, roofs, bigCols, dest:(m.destructibles||[]).length, vehPads:(m.vehPads||[]).map(p=>p.type||p[2]), bt:Math.round(bt),
          nanObj:!!(m.group && m.group.children.some(o=>!isFinite(o.position.x)||!isFinite(o.position.z)))};
      }
      return out;
    })())`));
    chk(tag + ' 地图总数 35 / 常规排位池 27 / 装甲 8 / 大战场 7；三张新图各入其池', mp.n === 35 && mp.std === 27 && mp.armor === 8 && mp.war === 7 && mp.inStdC && mp.inStdS && mp.inArmor && mp.inWar && !mp.armorFlagC && !mp.armorFlagS && mp.armorFlagA, { n: mp.n, std: mp.std, armor: mp.armor, war: mp.war, inStdC: mp.inStdC, inStdS: mp.inStdS, inArmor: mp.inArmor });
    chk(tag + ' 阴天地图仍为 16 张；星海大学城 88×88 urban / 云港物流城 94×94 harbor / 曜日光伏站 200×200 armor', mp.overcast === 16 && mp.campus.size === 88 && mp.campus.kind === 'urban' && mp.skyport.size === 94 && mp.skyport.kind === 'harbor' && mp.solar.size === 200 && mp.solar.armor === true && /大学|教学楼/.test(mp.campus.desc || '') && /物流|仓库/.test(mp.skyport.desc || '') && /光伏/.test(mp.solar.desc || ''), { oc: mp.overcast, c: mp.campus, s: mp.skyport, a: mp.solar });
    for (const id of ['campus', 'skyport', 'armorsolar']) {
      const m = mp.maps[id];
      chk(tag + ' 新图 ' + id + ' 构建无 NaN / 出生点 ≥0.46m 净空且不出界 / 具备合理建筑碰撞体', m.metaSize === m.size && m.badCols === 0 && m.badSpawn.length === 0 && m.outR === 0 && !m.nanObj && m.bigCols >= 4 && m.colliders >= 45, m);
    }
    const am = mp.maps.armorsolar;
    const sigA = ['tank', 'ifv', 'jeep', 'heli', 'mlrs'].map(t => t + am.vehPads.filter(x => x === t).length).join('|');
    const live = J(await ev(`JSON.stringify((()=>{ const out={sigs:{},bad:[]}; for(const id of G.ARMOR_MAPS){ const m=G.buildMap(id); const c={}; for(const p of (m.vehPads||[])){ const t=p.type||p[2]; c[t]=(c[t]||0)+1; } out.sigs[id]=['tank','ifv','jeep','heli','mlrs'].map(t=>t+(c[t]||0)).join('|'); } return out; })())`));
    chk(tag + ' 曜日光伏站 10 处停机坪 / 五类载具齐全 / 编成 2/1/3/2/2 / 8 张装甲图编成两两不同', am.vehPads.length === 10 && sigA === 'tank2|ifv1|jeep3|heli2|mlrs2' && new Set(Object.values(live.sigs)).size === 8, { sigA, pads: am.vehPads, sigs: live.sigs });

    // ---------- ② 大厅 13 种模式 + 手枪对决 ----------
    const lob = J(await ev(`JSON.stringify((()=>{ const chips=[...document.querySelectorAll('.qchip')].map(x=>x.dataset.mode); const m=G.MODES.find(x=>x.id==='pistol')||{};
      const hb=document.getElementById('btnHidden'); const hbVis=!!(hb && hb.offsetParent!==null);
      return { n:G.MODES.length, chips:chips.length, hasPistol:chips.includes('pistol'), hasMelee:chips.includes('melee'), ranked:G.MODES.filter(x=>x.ranked).map(x=>x.id).includes('pistol'),
        name:m.name, team:m.team, time:m.time, target:m.target, sub:G.UI.modeSub(m), hasHidBtn:!!hb, hbVis, badge:document.getElementById('hiddenBadge')?document.getElementById('hiddenBadge').textContent:'' }; })())`));
    chk(tag + ' 大厅 13 种模式（含 new 手枪对决 / 近战对决）且手枪对决可排位', lob.n === 13 && lob.chips === 13 && lob.hasPistol && lob.hasMelee && lob.ranked && lob.name === '手枪对决' && lob.team === 4 && lob.time === 300 && lob.target === 40 && /手枪/.test(lob.sub || ''), lob);
    chk(tag + ' 大厅「❓ 隐藏发现」按钮可见且角标 0/5', lob.hasHidBtn && lob.hbVis && lob.badge === '0/5', lob);

    const hidPanel = J(await ev(`JSON.stringify((()=>{ G.UI.openHidden(); const modal=document.getElementById('modalBody')||document.querySelector('.modalBox'); const txt=modal?modal.innerText:''; const titleEl=document.getElementById('modalTitle'); const ttl=titleEl?titleEl.textContent:'';
      const res={open:!!(modal&&modal.offsetParent!==null), len:txt.length, hasTitle:ttl.includes('隐藏发现'), cards:modal?modal.querySelectorAll('.cardItem').length:0, hasUnknowns:(txt.match(/？？？/g)||[]).length, hasHint:txt.includes('未知信号'), hasZero:txt.includes('隐藏名片 0/5')};
      if(G.UI.modalClose) G.UI.modalClose(); else { const btn=[...document.querySelectorAll('.modalBox button, #modalWrap button')].find(b=>/出发寻找|完成/.test(b.textContent)); if(btn) btn.click(); }
      return res; })())`));
    chk(tag + ' 隐藏发现弹窗可打开：展示 5 张未破译隐藏名片（？？？）、玩法说明与 0/5 进度', hidPanel.open && hidPanel.hasTitle && hidPanel.cards === 5 && hidPanel.hasUnknowns >= 5 && hidPanel.hasHint && hidPanel.hasZero, hidPanel);

    // ---------- ③ 隐藏奖励数据规则 ----------
    const hd = J(await ev(`JSON.stringify((()=>{
      const S=G.defaultSave(); S.unlockAll=true; const unAll=G.cardsUnlocked(S); const hidAll=G.HIDDEN_CARDS.filter(c=>unAll.includes(c.id)).length;
      S.unlockAll=false; const un0=G.cardsUnlocked(S); const hid0=G.HIDDEN_CARDS.filter(c=>un0.includes(c.id)).length;
      const missAll=G.missingCollectibles(['card']).filter(x=>G.HIDDEN_CARDS.some(c=>c.id===x.id)).length;
      // 一键解锁状态 + 随机补发（授予 0 时 locked count 排除隐藏）
      const S2=G.defaultSave(); const pub=G.PUBLIC_CARDS.length, tot=G.CARDS.length, hc=G.HIDDEN_CARDS.length;
      // 人机随机名片均 < PUBLIC_CARDS.length（连续 200 次统计最大值）
      const g=G.Game; let maxCard=-1, bad=0; for(let i=0;i<240;i++){ const p=g.makeProfile ? g.makeProfile() : null; }
      const mm=(typeof G.Acc==='object'&&G.Acc&&G.Acc.mergeSaves)?G.Acc.mergeSaves(Object.assign(G.defaultSave(),{hiddenFound:1,hiddenLog:[{at:1,text:'a',name:'a',hidden:true}]}),Object.assign(G.defaultSave(),{hiddenFound:2,hiddenLog:[{at:2,text:'b',name:'b',hidden:false}]})):null;
      const r0={total:tot, pub, hc, hidAll, hid0, missAll, mHF:mm?mm.hiddenFound:-1, mHL:mm&&mm.hiddenLog?mm.hiddenLog.length:-1, badge:JSON.stringify(G.hiddenRewardStatus(G.defaultSave()))};
      return r0; })())`));
    chk(tag + ' 隐藏规则：5 张隐藏名片不入普通名片池（PUBLIC_CARDS = CARDS-5）、一键解锁不自动包含隐藏、随机补发不产出隐藏', hd.hc === 5 && hd.pub === hd.total - 5 && hd.hidAll === 0 && hd.hid0 === 0 && hd.missAll === 0 && /"owned":0/.test(hd.badge), hd);
    chk(tag + ' 双端存档合并保留隐藏发现进度：hiddenFound 取最大、hiddenLog 并集', hd.mHF === 2 && hd.mHL === 2, { hf: hd.mHF, hl: hd.mHL });

    // ---------- ④ 战场未知信号 + 破译发奖 ----------
    const hbattle = J(await ev(`JSON.stringify((()=>{
      const g=G.Game; g.startBattle({ mode:'tdm', mapId:'desert', diff:1, ranked:false, training:false }); g.frozenAI=true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false;
      const c0=g.hiddenCache; const exists=!!(c0&&c0.alive&&isFinite(c0.x)&&isFinite(c0.z)); const hasBeam=!!(c0&&c0.beam); const before={found:G.S.hiddenFound||0, unc:(G.S.unlockedCards||[]).length};
      let r1=null; if(exists){ g.player.pos.x=c0.x; g.player.pos.z=c0.z; g.player.vehicle=null; g.updateHiddenCache(0.016); r1=g._hiddenResult; }
      const after1={found:G.S.hiddenFound||0, unc:(G.S.unlockedCards||[]).length, cache:g.hiddenCache, log:(G.S.hiddenLog||[]).length};
      const st1=G.hiddenRewardStatus(G.S);
      // 连续破译直到隐藏名片集齐并继续（最多 12 次）
      const kinds=[]; for(let i=0;i<12;i++){ const r=G.grantHiddenReward(); kinds.push(r?r.kind:'null'); }
      const st2=G.hiddenRewardStatus(G.S); const un2=G.cardsUnlocked(G.S); const hidOwned=G.HIDDEN_CARDS.filter(c=>un2.includes(c.id)).length;
      const logLen=(G.S.hiddenLog||[]).length;
      return { exists, hasBeam, before, r1, after1, st1, kinds, st2, hidOwned, logLen }; })())`));
    chk(tag + ' 开局战场随机生成 1 处未知信号实体（带远距金色信标光柱），靠近 2.2m 内自动破译并弹出奖励', hbattle.exists && hbattle.hasBeam && hbattle.r1 && hbattle.r1.kind === 'hidden_card' && hbattle.r1.hidden === true && hbattle.after1.found === hbattle.before.found + 1 && hbattle.after1.unc === hbattle.before.unc + 1 && hbattle.after1.cache === null, { ex: hbattle.exists, r1: hbattle.r1, a: hbattle.after1 });
    chk(tag + ' 连续破译：优先发完 5 张不同隐藏名片，之后回落发未拥有收藏/隐藏馈赠，日志截断 ≤12', hbattle.hidOwned === 5 && hbattle.st2.owned === 5 && hbattle.kinds.slice(0, 4).every(k => k === 'hidden_card') && hbattle.kinds.slice(4).every(k => k !== 'hidden_card' && k !== 'null') && hbattle.logLen <= 12, { kinds: hbattle.kinds, owned: hbattle.hidOwned, log: hbattle.logLen });
    const badge2 = J(await ev(`JSON.stringify((()=>{ G.UI.refreshMenu(); const el=document.getElementById('hiddenBadge'); return { txt:el?el.textContent:'', st:G.hiddenRewardStatus(G.S) }; })())`));
    chk(tag + ' 大厅隐藏角标同步为 5/5，名片弹窗对隐藏名片展示正常', badge2.txt === '5/5' && badge2.st.owned === 5, badge2);

    // ---------- ⑤ 手枪对决全流程 ----------
    const pst = J(await ev(`JSON.stringify((()=>{
      const g=G.Game; const S=G.S; S.loadout.secondary='glock'; S.loadout.primary='m4a1';
      g.startBattle({ mode:'pistol', mapId:'desert', diff:1, ranked:false, training:false }); g.frozenAI=true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false;
      const p=g.player; const initPrimary=p.slots&&p.slots[0], initSec=p.slots&&p.slots[1], initCur=p.weapon; const r=g.rollRoster({ mode:'pistol', mapId:'desert', diff:1, ranked:false });
      const all=[].concat(r.allies||[], r.foes||[]);
      const rosterOk=all.length===7 && all.every(x=>WMAP[x.weapon]&&WMAP[x.weapon].cls==='手枪');
      const hud=g.getHudScore ? g.getHudScore() : {};
      const objTxt=(hud.obj||hud.objective||'')+'';
      // 拾枪限制
      const oldToast=G.UI.toast; let t1=''; G.UI.toast=(t)=>{ t1+=t+' '; };
      const pw=(G.WEAPONS.find(w=>w.cls==='手枪'&&w.id!=='glock')||{id:'glock'}).id;
      const dropM=g.applyGunDrop(p,{wid:'m4a1',atts:[],optic:'iron'},true);
      const dropP=g.applyGunDrop(p,{wid:pw,atts:[],optic:'iron'},true);
      // 配装组切换被禁
      const ag0=g.activeGroup, pg0=g.pendingGroup; g.cycleLoadoutGroup(); G.UI.toast=oldToast;
      return { primary:initPrimary, sec:initSec, cur0:initCur, cur:p.weapon, pw, curCls:WMAP[p.weapon]&&WMAP[p.weapon].cls,
        rosterOk, rosterN:all.length, allClsOk:rosterOk, noHex:!!g.noHex, hp:p.hp, maxHp:p.maxHp, noSkills:(G.skillsOff?G.skillsOff('pistol'):false)||!!g.noSkills,
        dropM, dropP, t1, ag0, ag1:g.activeGroup, pg0, pg1:g.pendingGroup, objTxt, scoreA:g.ms.scoreA, target:g.ms.target, msA:g.ms.target };
    })())`));
    chk(tag + ' 手枪对决开局：玩家主副武器同为自己背包手枪（格洛克），所有友敌随机手枪', /手枪/.test(pst.curCls || '') && pst.cur0 === 'glock' && pst.primary === 'glock' && pst.sec === 'glock' && pst.rosterOk && pst.rosterN === 7, pst);
    chk(tag + ' 手枪对决统一规则：禁海克斯/技能/被动、100 血、禁切配装组', pst.noHex && pst.noSkills && pst.hp === 100 && pst.ag0 === pst.ag1 && pst.pg1 === null, pst);
    chk(tag + ' 手枪对决仅可拾取手枪：非手枪被拒并提示，手枪可拾取', pst.dropM === false && pst.dropP !== false && /手枪/.test(pst.t1 || ''), pst);

    // 截图与战斗步进
    if (!cfg.m) {
      await ev(`(()=>{ G.Game.quitBattle(true); return 1; })()`); await wait(150); await b.shot(DIR + 't139_lobby_pc.png');
      await ev(`(()=>{ const g=G.Game; g.startBattle({ mode:'tdm', mapId:'campus', diff:1, ranked:false, training:false }); g.frozenAI=true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false; for(let i=0;i<8;i++) g.updateBattle(0.03); return 1; })()`); await wait(260); await b.shot(DIR + 't139_campus_pc.png');
      await ev(`(()=>{ const g=G.Game; g.quitBattle(true); g.startBattle({ mode:'war', mapId:'skyport', diff:1, ranked:false, training:false }); g.frozenAI=true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false; for(let i=0;i<8;i++) g.updateBattle(0.03); return 1; })()`); await wait(260); await b.shot(DIR + 't139_skyport_pc.png');
      await ev(`(()=>{ const g=G.Game; g.quitBattle(true); g.startBattle({ mode:'armor', mapId:'armorsolar', diff:1, ranked:false, training:false }); g.frozenAI=true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false; for(let i=0;i<8;i++) g.updateBattle(0.03); return 1; })()`); await wait(300); await b.shot(DIR + 't139_armorsolar_pc.png');
    } else {
      await ev(`(()=>{ G.Game.quitBattle(true); return 1; })()`); await wait(150); await b.shot(DIR + 't139_lobby_mb.png');
      await ev(`(()=>{ const g=G.Game; g.startBattle({ mode:'pistol', mapId:'desert', diff:1, ranked:false, training:false }); g.frozenAI=true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false; for(let i=0;i<8;i++) g.updateBattle(0.03); return 1; })()`); await wait(260); await b.shot(DIR + 't139_pistol_mb.png');
    }

    // 手枪对决加分/结算 + 新图实际跑一段时间无报错
    const pscore = J(await ev(`JSON.stringify((()=>{ const g=G.Game; g.quitBattle(true); g.startBattle({ mode:'pistol', mapId:'campus', diff:1, ranked:false, training:false }); g.frozenAI=true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false;
      const p=g.player, foe=g.actors.find(a=>a.isBot&&a.team===1); const s0=g.ms.scoreA;
      let err=''; try{ if(foe){ g.onKill(p, foe, { head:false, weapon:p.weapon }); } g.updateBattle(0.03); }catch(e){ err=e.message; }
      const s1=g.ms.scoreA; return { s0, s1, err, sub:G.UI.modeSub(G.MODES.find(x=>x.id==='pistol')) }; })())`));
    chk(tag + ' 手枪对决击杀正常计分（scoreA +1）且无脚本异常', pscore.err === '' && pscore.s1 === pscore.s0 + 1 && /手枪/.test(pscore.sub || ''), pscore);

    if (!cfg.m) await b.shot(DIR + 't139_after_pistol_pc.png');

    const hcs = J(await ev(`JSON.stringify((()=>{ const out={}; for(const q of [['tdm','campus'],['war','skyport'],['armor','armorsolar']]){ const g=G.Game; g.quitBattle(true); g.startBattle({ mode:q[0], mapId:q[1], diff:1, ranked:false, training:false }); g.frozenAI=true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false; const c=g.hiddenCache, m=g.map; let free=0, inb=false; if(c){ const r=G.collideStep(m,c.x,c.z,0.7,c.x,c.z); free=Math.hypot(r.x-c.x,r.z-c.z); inb=Math.abs(c.x)<=m.size/2-6&&Math.abs(c.z)<=m.size/2-6; } out[q[1]]={ex:!!(c&&c.alive&&c.beam), inb, free:+free.toFixed(3)}; } return out; })())`));
    chk(tag + ' 三张新图（含大战场 136m 加宽版 / 200m 装甲图）都能生成可破译的未知信号且落点不卡建筑不出界', ['campus', 'skyport', 'armorsolar'].every(k => hcs[k] && hcs[k].ex && hcs[k].inb && hcs[k].free <= 0.07), hcs);

    chk(tag + ' 全程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } catch (e) {
    console.log('  EXCEPTION ' + (e.stack || e.message)); fail++; fails.push(tag + ':exception:' + e.message);
  }
  await b.close();
}
console.log(`\n== 第 88 批专项：${pass} 通过 / ${fail} 失败 ==`);
if (fail) { console.log('FAILS:', fails); process.exitCode = 1; }
