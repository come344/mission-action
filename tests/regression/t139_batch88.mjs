// 第 88 批验收：
// ① 常规/排位新图「星海大学城」campus；② 新增大厅模式「手枪对决」pistol；③ 大战场新图「云港物流城」skyport；
// ④ 装甲模式新图「曜日光伏站·装甲战场」armorsolar；⑤ 第 93 批验收：隐藏奖励「未知信号」/ 隐藏名片 / 大厅隐藏发现入口已彻底移除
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
chk('源码：新三图布局函数 + 主题表注册；隐藏奖励相关实现已从公开产物移除', /layCampus\s*\(B, S, R\)/.test(HTML) && /laySkyport\s*\(B, S, R\)/.test(HTML) && /layArmorsolar\s*\(B, S, R\)/.test(HTML) && !/HIDDEN_CARDS\s*=/.test(HTML) && !/spawnHiddenCache\s*\(/.test(HTML) && !/updateHiddenCache\s*\(/.test(HTML) && !/grantHiddenReward\s*\(/.test(HTML) && !/openHidden\s*\(/.test(HTML));
chk('源码：快速匹配静态文案同步 15 种模式 / 48 张地图（第145批大战场扩池），且无隐藏发现按钮', /选择模式与地图 · 15 种模式 · 48 张地图/.test(HTML) && /id="modeChips"/.test(HTML) && !/id="btnHidden"/.test(HTML) && !/hiddenBadge/.test(HTML));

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
    chk(tag + ' 地图总数 48（第145批再扩池）/ 常规 38 / 装甲 10 / 大战场 11；三张新图各入其池', mp.n === 48 && mp.std === 38 && mp.armor === 10 && mp.war === 11 && mp.inStdC && mp.inStdS && mp.inArmor && mp.inWar && !mp.armorFlagC && !mp.armorFlagS && mp.armorFlagA, { n: mp.n, std: mp.std, armor: mp.armor, war: mp.war, inStdC: mp.inStdC, inStdS: mp.inStdS, inArmor: mp.inArmor });
    chk(tag + ' 阴天地图 21 张（新增跨海大桥/极地科考站）；星海大学城 88×88 urban / 云港物流城 94×94 harbor / 曜日光伏站 200×200 armor', mp.overcast === 21 && mp.campus.size === 88 && mp.campus.kind === 'urban' && mp.skyport.size === 94 && mp.skyport.kind === 'harbor' && mp.solar.size === 200 && mp.solar.armor === true && /大学|教学楼/.test(mp.campus.desc || '') && /物流|仓库/.test(mp.skyport.desc || '') && /光伏/.test(mp.solar.desc || ''), { oc: mp.overcast, c: mp.campus, s: mp.skyport, a: mp.solar });
    for (const id of ['campus', 'skyport', 'armorsolar']) {
      const m = mp.maps[id];
      chk(tag + ' 新图 ' + id + ' 构建无 NaN / 出生点 ≥0.46m 净空且不出界 / 具备合理建筑碰撞体', m.metaSize === m.size && m.badCols === 0 && m.badSpawn.length === 0 && m.outR === 0 && !m.nanObj && m.bigCols >= 4 && m.colliders >= 45, m);
    }
    const am = mp.maps.armorsolar;
    const sigA = ['tank', 'ifv', 'jeep', 'heli', 'mlrs'].map(t => t + am.vehPads.filter(x => x === t).length).join('|');
    const live = J(await ev(`JSON.stringify((()=>{ const out={sigs:{},bad:[]}; for(const id of G.ARMOR_MAPS){ const m=G.buildMap(id); const c={}; for(const p of (m.vehPads||[])){ const t=p.type||p[2]; c[t]=(c[t]||0)+1; } out.sigs[id]=['tank','ifv','apc','jeep','spaa','heli','mlrs','jet'].map(t=>t+(c[t]||0)).join('|'); } return out; })())`));
    chk(tag + ' 曜日光伏站 10 处停机坪 / 五类载具齐全 / 编成 2/1/3/2/2 / 10 张装甲图编成两两不同', am.vehPads.length === 10 && sigA === 'tank2|ifv1|jeep3|heli2|mlrs2' && new Set(Object.values(live.sigs)).size === 10, { sigA, pads: am.vehPads, sigs: live.sigs });

    // ---------- ② 快速匹配部署页 15 种模式 + 手枪对决 ----------
    await ev(`document.getElementById('btnQuick').click()`); await wait(160);
    const lob = J(await ev(`JSON.stringify((()=>{ const chips=[...document.querySelectorAll('#modeChips .chip')].map(x=>x.dataset.mode); const m=G.MODES.find(x=>x.id==='pistol')||{};
      const hb=document.getElementById('btnHidden'); const hbVis=!!(hb && hb.offsetParent!==null);
      return { n:G.MODES.length, chips:chips.length, hasPistol:chips.includes('pistol'), hasMelee:chips.includes('melee'), ranked:G.MODES.filter(x=>x.ranked).map(x=>x.id).includes('pistol'),
        name:m.name, team:m.team, time:m.time, target:m.target, sub:G.UI.modeSub(m), hasHidBtn:!!hb, hbVis, badge:document.getElementById('hiddenBadge')?document.getElementById('hiddenBadge').textContent:'' }; })())`));
    chk(tag + ' 快速匹配部署页 15 种模式（含霰弹对决 / 手枪对决 / 近战对决）且手枪对决可排位', lob.n === 15 && lob.chips === 15 && lob.hasPistol && lob.hasMelee && lob.ranked && lob.name === '手枪对决' && lob.team === 4 && lob.time === 300 && lob.target === 40 && /手枪/.test(lob.sub || ''), lob);
    await ev(`document.getElementById('btnDeployBack').click()`); await wait(100);
    chk(tag + ' 大厅已无「❓ 隐藏发现」按钮与角标，侧栏入口数量正常', !lob.hasHidBtn && !lob.hbVis && lob.badge === '', lob);

    // ---------- ③ 取消隐藏奖励后的数据规则（第 93 批） ----------
    const hd = J(await ev(`JSON.stringify((()=>{
      const S=G.defaultSave();
      const legacy={ v:2, hiddenFound:9, hiddenLog:[{at:1,text:'legacy',name:'x'}], cp:50 };
      const mig=G.migrateSave(legacy);
      S.unlockAll=true; const unAll=G.cardsUnlocked(S);
      const merged=G.Acc.mergeSaves(Object.assign(G.defaultSave(),{hiddenFound:2,hiddenLog:[{at:2,text:'b'}],cp:500}), Object.assign(G.defaultSave(),{hiddenFound:3,hiddenLog:[{at:3,text:'c'}],cp:900}));
      const legacyHid=G.CARDS.filter(c=>c.hidden||/^hid_/.test(c.id)).length;
      return { hasHC: 'HIDDEN_CARDS' in G, hasFn: typeof G.grantHiddenReward, hasStatus: typeof G.hiddenRewardStatus,
        cards:G.CARDS.length, pub:G.PUBLIC_CARDS.length, hidCards:legacyHid, unAll:unAll.length,
        defKeys:{ hf:'hiddenFound' in S, hl:'hiddenLog' in S },
        migKeys:{ hf:'hiddenFound' in mig, hl:'hiddenLog' in mig, v:mig.v, cp:mig.cp },
        mergedKeys:{ hf:'hiddenFound' in merged, hl:'hiddenLog' in merged, v:merged.v, cp:merged.cp } }; })())`));
    chk(tag + ' 数据清理：G.HIDDEN_CARDS / grantHiddenReward / hiddenRewardStatus 全部移除，G.PUBLIC_CARDS 与 CARDS 一致且无隐藏名片残留', hd.hasHC === false && hd.hasFn === 'undefined' && hd.hasStatus === 'undefined' && hd.pub === hd.cards && hd.cards === 372 && hd.hidCards === 0 && hd.unAll === hd.cards, hd);
    chk(tag + ' 存档清理：默认存档无 hiddenFound/hiddenLog；v2→v3 迁移与 mergeSaves 会删除旧版隐藏遗留字段并保留 CP', !hd.defKeys.hf && !hd.defKeys.hl && !hd.migKeys.hf && !hd.migKeys.hl && hd.migKeys.cp === 50 && !hd.mergedKeys.hf && !hd.mergedKeys.hl && hd.mergedKeys.cp === 900, hd);
    chk(tag + ' UI：大厅无 btnHidden/hiddenBadge 节点，UI.openHidden 已移除', await ev(`!document.getElementById('btnHidden') && !document.getElementById('hiddenBadge') && typeof G.UI.openHidden === 'undefined'`));

    // ---------- ④ 战场不再生成未知信号 / 不再发隐藏奖励 ----------
    const hbattle = J(await ev(`JSON.stringify((()=>{
      const g=G.Game; g.startBattle({ mode:'tdm', mapId:'desert', diff:1, ranked:false, training:false }); g.frozenAI=true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false;
      const hasCache='hiddenCache' in g && g.hiddenCache!=null;
      const hasSpawn=typeof g.spawnHiddenCache, hasCollect=typeof g.collectHiddenCache, hasUpdate=typeof g.updateHiddenCache;
      let err=''; try { for(let i=0;i<30;i++) g.updateBattle(0.03); g.updateWorldFx(0.03); } catch(e){ err=e.message; }
      const toastTxt=(document.getElementById('toast')||{}).innerText||'';
      return { hasCache, hasSpawn, hasCollect, hasUpdate, err, toastHasSignal:/未知信号|隐藏奖励|❓/.test(toastTxt), log:('hiddenLog' in G.S), found:('hiddenFound' in G.S) }; })())`));
    chk(tag + ' 对局启动/推进不再生成隐藏缓存对象、无隐藏相关方法、无未知信号提示或发奖字段', !hbattle.hasCache && hbattle.hasSpawn === 'undefined' && hbattle.hasCollect === 'undefined' && hbattle.hasUpdate === 'undefined' && hbattle.err === '' && !hbattle.toastHasSignal && !hbattle.log && !hbattle.found, hbattle);
    const badge2 = J(await ev(`JSON.stringify((()=>{ let err=''; try { G.UI.refreshMenu(); } catch(e){ err=e.message; } return { err, btn:!!document.getElementById('btnHidden'), cardsOpen:(()=>{ try{ G.UI.openCards(); const t=document.getElementById('modalTitle'); const b=document.getElementById('modalBody'); const out={ ttl:(t&&t.textContent)||'', body:(b&&b.innerText)||'' }; G.UI.closeModal(); return out; }catch(e){ return {err:e.message}; } })() }; })())`));
    chk(tag + ' 大厅刷新/名片弹窗正常：名片数 372、无「隐藏专属/隐藏名片/未知信号」文案', !badge2.err && !badge2.btn && badge2.cardsOpen && badge2.cardsOpen.ttl === '名片' && /共 372 张/.test(badge2.cardsOpen.body || '') && !/隐藏专属|隐藏名片|未知信号|隐藏发现/.test((badge2.cardsOpen.ttl || '') + (badge2.cardsOpen.body || '')), { err: badge2.err, btn: badge2.btn, ttl: badge2.cardsOpen && badge2.cardsOpen.ttl, hit: badge2.cardsOpen && (String(badge2.cardsOpen.body || '').match(/隐藏专属|隐藏名片|未知信号|隐藏发现/g) || null), cnt: badge2.cardsOpen && /共 372 张/.test(badge2.cardsOpen.body || '') });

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

    const hcs = J(await ev(`JSON.stringify((()=>{ const out={}; for(const q of [['tdm','campus'],['war','skyport'],['armor','armorsolar']]){ const g=G.Game; g.quitBattle(true); g.startBattle({ mode:q[0], mapId:q[1], diff:1, ranked:false, training:false }); g.frozenAI=true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false; let err=''; try{ for(let i=0;i<5;i++) g.updateBattle(0.03); }catch(e){ err=e.message; } out[q[1]]={ err, noCache: !('hiddenCache' in g) || g.hiddenCache==null, noSignal: !g.fxGroup || g.fxGroup.children.every(o=>!o.userData||!o.userData.hiddenSignal) }; } return out; })())`));
    chk(tag + ' 三张新图（含大战场 136m 加宽版 / 200m 装甲图）正常开战且均不再生成未知信号', ['campus', 'skyport', 'armorsolar'].every(k => hcs[k] && hcs[k].err === '' && hcs[k].noCache && hcs[k].noSignal), hcs);

    chk(tag + ' 全程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } catch (e) {
    console.log('  EXCEPTION ' + (e.stack || e.message)); fail++; fails.push(tag + ':exception:' + e.message);
  }
  await b.close();
}
console.log(`\n== 第 88 批专项：${pass} 通过 / ${fail} 失败 ==`);
if (fail) { console.log('FAILS:', fails); process.exitCode = 1; }
