// 第 98 批专项：双倍持久化 / 黑市规则 / 100+ 成就与弹窗红点 / 通行证升级弹窗红点 / 每周排行榜弹窗 / 9 新图 / 3 新载具（含航母舰载机）/ 聊天降 @ 频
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
let pass = 0, fail = 0; const fails = [];
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info))); if (ok) pass++; else { fail++; fails.push(n); } };
const J = s => JSON.parse(s);

chk('源码：第98批 9 张新图 / 3 新载具 / 黑市 / 成就 / 弹窗 / 降@频 均进入产物', ['hospital','museum','railway','shipyard','farmland','resort','stadium','armorvalley','armornaval'].every(id => HTML.includes("id: '" + id + "'")) && /function layArmornaval/.test(HTML) && /id: 'jet'/.test(HTML) && /id: 'apc'/.test(HTML) && /id: 'spaa'/.test(HTML) && /openBlackMarket\(\)\s*\{/.test(HTML) && /G\.bmBuy = bmBuy/.test(HTML) && /_autoPopups\(\)/.test(HTML));
chk('源码：黑市 CSS 已进入 <style> 标签内（市场卡片/弹窗/红点样式生效）', /<style>[\s\S]*\.bmCard[\s\S]*<\/style>/.test(HTML) && /<style>[\s\S]*\.mRed[\s\S]*<\/style>/.test(HTML));
chk('源码：聊天 @ 降频参数（玩家 70s/2 次/18s 冷却/26s 单角色，人机 75s/1 次/20s 冷却）', /now - mt\[0\] > 70/.test(HTML) && /_mentionLastT[^\n]*< 18/.test(HTML) && /_mentionT[^\n]*< 26/.test(HTML) && /now - bt\[0\] > 75/.test(HTML) && /_bMLastT[^\n]*< 20/.test(HTML));

for (const cfg of [{ w: 1280, h: 680, m: false, tag: '桌面' }, { w: 844, h: 390, m: true, tag: '手机' }]) {
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait, tag = cfg.tag;
  try {
    await b.nav(url);
    for (let i = 0; i < 240; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    chk(tag + ' 启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

    // ---------- ① 大厅入口 / 红点 / 样式 ----------
    const lob = J(await ev(`JSON.stringify((()=>{ const side=[...document.querySelectorAll('#menu .mSide .mSideBtn')].map(x=>x.id);
      const vis=id=>{const e=document.getElementById(id); if(!e) return false; const r=e.getBoundingClientRect(); return e.offsetParent!==null&&r.width>0&&r.top>=0&&r.bottom<=innerHeight+1;};
      return { side, allVis:side.every(vis), hasBM:side.includes('btnBM'), n:side.length,
        bmLabel:(document.getElementById('btnBM')||{}).textContent||'', passDot:!!document.getElementById('passDot'), achDot:!!document.getElementById('achDot'), achBadge:!!document.getElementById('achBadge'),
        bmCss:getComputedStyle(document.getElementById('btnBM')).borderColor, bmDisplay:getComputedStyle(document.getElementById('btnBM')).display }; })())`));
    chk(tag + ' 大厅 13 个侧栏入口含黑市/战绩（第111批已移除强化养成），全部在视口内可见（手机无裁切；第103批已移除独立枪械改装入口）', lob.allVis && lob.hasBM && lob.n === 13 && lob.side.includes('btnStats') && !lob.side.includes('btnMeta') && !lob.side.includes('btnGunsmith') && /黑市/.test(lob.bmLabel), lob);
    chk(tag + ' 黑市 CSS 实际生效（#btnBM 有非默认边框样式），通行证/成就红点元素存在', lob.bmCss && lob.bmCss !== 'rgb(0, 0, 0)' && lob.bmDisplay !== 'inline' && lob.passDot && lob.achDot && lob.achBadge, lob);

    // 打开黑市 UI 并截图
    await ev(`(()=>{ document.getElementById('btnBM').click(); return 1; })()`); await wait(250);
    const bmUI = J(await ev(`JSON.stringify((()=>{ const m=document.getElementById('modal'), t=(document.getElementById('modalTitle')||{}).textContent||'', body=(document.getElementById('modalBody')||{}).innerText||'';
      return { open:!!(m&&m.offsetParent!==null), title:t, cards:document.querySelectorAll('.bmCard').length, btns:document.querySelectorAll('.bmBuy').length, noBot:!body.includes('人机'), items:[...document.querySelectorAll('.bmCard .bmName')].map(x=>x.textContent) }; })())`));
    chk(tag + ' 黑市界面：标题/6 件商品卡/购买按钮/说明完整，文案不出现「人机」', bmUI.open && /黑市/.test(bmUI.title) && bmUI.cards === 6 && bmUI.btns === 6 && bmUI.noBot, bmUI);
    await b.shot(DIR + `t149_${cfg.m ? 'mb' : 'pc'}_blackmarket.png`);
    await ev(`(()=>{ G.UI.closeModal(); return 1; })()`); await wait(350);

    // ---------- ② 双倍经验持久化：开启→退出/刷新→仍开启 ----------
    const boost1 = J(await ev(`JSON.stringify((()=>{ const S=G.S; S.boostNext=false; S.tokens=2; G.UI.refreshMenu(); G.UI.toggleBoost(); return { on:S.boostNext, tokens:S.tokens, label:(document.getElementById('boostLabel')||{}).textContent||'' }; })())`));
    await wait(450);
    chk(tag + ' 开启双倍：状态开启、卡数扣除、按钮文案更新', boost1.on === true && boost1.tokens === 1 && /开/.test(boost1.label) && !/关/.test(boost1.label), boost1);
    await b.nav(url);
    for (let i = 0; i < 240; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    const boost2 = J(await ev(`JSON.stringify((()=>({ on:G.S.boostNext, tokens:G.S.tokens, label:(document.getElementById('boostLabel')||{}).textContent||'', merge1:G.Acc.mergeSaves({v:3,boostNext:true,name:'a'},{v:3,boostNext:false,name:'a'}).boostNext, merge2:G.Acc.mergeSaves({v:3,boostNext:false,name:'a'},{v:3,boostNext:true,name:'a'}).boostNext, flush:typeof G.Acc.flushLocal==='function' }))())`));
    chk(tag + ' 双倍持久化：刷新/重新进入大厅后双倍仍开启（不再自动关闭）；云合并保留 boostNext', boost2.on === true && boost2.tokens === 1 && boost2.merge1 === true && boost2.merge2 === true && boost2.flush, boost2);
    chk(tag + ' 刷新后无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

    // ---------- ③ 黑市规则：6 件不重复未拥有 / 价格昂贵随机 / 扣CP且不发CP / 不重复购买 / 每周换新 ----------
    const bm = J(await ev(`JSON.stringify((()=>{
      const S=G.S; const wi=G.bmWeekInfo(); S.cp=30000; S.bm={week:'',prevWeek:'',offers:[],bought:[],owned:[],weapons:{},log:[],refreshedAt:0};
      const b=G.bmEnsure(S); const ofs=b.offers.slice(); const kinds={}; ofs.forEach(o=>kinds[o.kind]=(kinds[o.kind]||0)+1);
      const uids=new Set(ofs.map(o=>o.uid)); const unowned=ofs.every(o=>!G.bmIsOwned(S,o.kind,o.id)); const uidUniq=uids.size===ofs.length;
      const prices=ofs.map(o=>o.price); const minP=Math.min(...prices), maxP=Math.max(...prices);
      const sameWeek=G.bmOffersFor(S,wi.week).map(o=>o.uid).join(',')===ofs.map(o=>o.uid).join(',');
      const target=ofs.find(o=>o.kind!=='xp'); const cp0=S.cp; const beforeOwn=G.bmIsOwned(S,target.kind,target.id);
      const r1=G.bmBuy(S,target.uid); const cpAfter=S.cp; const nowOwn=G.bmIsOwned(S,target.kind,target.id);
      const r2=G.bmBuy(S,target.uid);
      // 经验卡：扣 CP 但绝不增加 CP（在本周商品中验证，避免跨周 ensure 刷新下架）
      const xp=ofs.find(o=>o.kind==='xp'); let xpOk=null;
      if(xp){ const c0=S.cp; const rx=G.bmBuy(S,xp.uid); xpOk={ ok:rx.ok, cpDiff:S.cp-c0, price:xp.price, cpDeltaExpected:-xp.price }; }
      const future=G.bmOffersFor(S,'2099-W52'); const noRepeat=future.every(o=>!(o.kind===target.kind&&o.id===target.id));
      // 模拟下周刷新：bought 清空、商品换新且仍排除已购/已拥有
      const b2=G.bmEnsure(S, Date.now()+8*86400000); const nextNoRepeat=b2.offers.every(o=>!(o.kind===target.kind&&o.id===target.id)); const weekChanged=b2.week!==wi.week;
      return { n:ofs.length, kinds, unowned, uidUniq, minP, maxP, sameWeek, beforeOwn, r1:r1.ok, cpSpent:cp0-cpAfter, price:target.price, kind:target.kind, nowOwn, r2:r2.ok, r2reason:r2.reason, noRepeat, weekChanged, nextNoRepeat, nextN:b2.offers.length, nextUnowned:b2.offers.every(o=>!G.bmIsOwned(S,o.kind,o.id)||o.kind==='xp'), xpOk };
    })())`));
    chk(tag + ' 黑市：每周 6 件、不重复、全部未拥有、含武器/皮肤/角色/名片/经验等品类、同周结果固定', bm.n === 6 && bm.unowned && bm.uidUniq && bm.sameWeek && bm.kinds && Object.keys(bm.kinds).length >= 4 && bm.minP >= 180 && bm.maxP <= 6000, bm);
    chk(tag + ' 黑市：购买按标价扣 CP 并永久拥有（不发 CP），同一商品不可重复购买', bm.beforeOwn === false && bm.r1 === true && bm.cpSpent === bm.price && bm.nowOwn === true && bm.r2 === false && (bm.r2reason === 'bought' || bm.r2reason === 'owned'), bm);
    chk(tag + ' 黑市：跨周刷新商品换新，已购/已拥有物品绝不再出现', bm.weekChanged && bm.nextN === 6 && bm.nextNoRepeat && bm.nextUnowned && bm.noRepeat, bm);
    if (bm.xpOk) chk(tag + ' 黑市经验卡：扣 CP 且不发放 CP（无 CP 增值）', bm.xpOk.ok && bm.xpOk.cpDiff === -bm.xpOk.price, bm.xpOk);

    // ---------- ④ 100 个新成就 + 红点 + 弹窗 ----------
    await b.nav(url);
    for (let i = 0; i < 240; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    const ach = await ev(`(async()=>{ const J=JSON.stringify; const S=G.S; const out={};
      out.n=G.ACHS.length; out.uniqIds=new Set(G.ACHS.map(a=>a.id)).size; out.uniqNames=new Set(G.ACHS.map(a=>a.name)).size; out.noBot=G.ACHS.every(a=>!String(a.name+a.desc).includes('人机'));
      S.kills=3; S.ach={}; S.achNew=[]; S.achQueue=[]; const got=G.checkAchs(); out.got=got.length; out.queued=S.achQueue.length; out.newN=S.achNew.length;
      G.UI.refreshMenu(); const dot=document.getElementById('achDot'), bd=document.getElementById('achBadge');
      out.dotShown=!!(dot&&!dot.hidden); out.badge=bd?bd.textContent:'';
      G.UI._autoPopups(); await new Promise(r=>setTimeout(r,60));
      const m=document.getElementById('modal'), t=(document.getElementById('modalTitle')||{}).textContent||''; out.modalOpen=!!(m&&m.offsetParent!==null); out.title=t; out.bodyHas=((document.getElementById('modalBody')||{}).innerText||'').includes('新成就');
      return out; })()`);
    chk(tag + ' 成就系统：总数 130（新增 100），id/名称均不重复，文案不出现「人机」', ach.n === 130 && ach.uniqIds === 130 && ach.uniqNames === 130 && ach.noBot, ach);
    chk(tag + ' 成就解锁：完成条件即写入 achNew/achQueue，侧栏红点与「新 N」徽标显示，自动弹窗提示', ach.got >= 2 && ach.queued === ach.got && ach.newN === ach.got && ach.dotShown && /新 \d+/.test(ach.badge) && ach.modalOpen && /成就/.test(ach.title) && ach.bodyHas, ach);
    await b.shot(DIR + `t149_${cfg.m ? 'mb' : 'pc'}_ach_popup.png`);
    await ev(`(async()=>{ for(let i=0;i<12&&document.getElementById('modal').offsetParent!==null;i++){ G.UI.closeModal(); await new Promise(r=>setTimeout(r,40)); } return 1; })()`); await wait(350);

    // ---------- ⑤ 通行证等级奖励弹窗 + 红点 ----------
    const pass = await ev(`(async()=>{ const S=G.S; S.achQueue=[]; const b=G.bpEnsure(S); b.notice=null; b.unread=0; const lv0=b.lv; const r=G.bpAddXP(S,6000); const b1=G.bpEnsure(S);
      G.UI.refreshMenu(); const dot=document.getElementById('passDot'); const out={ lv0, lv1:b1.lv, up:r.up, notice:!!b1.notice, unread:b1.unread, dotShown:!!(dot&&!dot.hidden) };
      G.UI._autoPopups(); await new Promise(r=>setTimeout(r,60)); const m=document.getElementById('modal'), t=(document.getElementById('modalTitle')||{}).textContent||''; out.modalOpen=!!(m&&m.offsetParent!==null); out.title=t; out.body=((document.getElementById('modalBody')||{}).innerText||'').slice(0,80);
      out.noticeAfter=!!G.bpEnsure(S).notice; out.unreadAfter=G.bpEnsure(S).unread||0; return out; })()`);
    chk(tag + ' 赛季通行证升级：产出升级/红点/奖励通知，自动弹窗展示等级奖励并清除未读', pass.lv1 > pass.lv0 && pass.up > 0 && pass.notice && pass.unread > 0 && pass.dotShown && pass.modalOpen && /通行证/.test(pass.title) && pass.noticeAfter === false && pass.unreadAfter === 0, pass);
    await b.shot(DIR + `t149_${cfg.m ? 'mb' : 'pc'}_pass_popup.png`);
    await ev(`(()=>{ G.UI.closeModal(); return 1; })()`); await wait(350);

    // ---------- ⑥ 每周排行榜弹窗（每周一次） ----------
    const wb = await ev(`(async()=>{ const S=G.S; S.achQueue=[]; const b=G.bpEnsure(S); b.notice=null; b.unread=0; const wk=G.bmWeekInfo().week; S.matches=Math.max(1,S.matches||0); S.weekKills=7; S.board.noticeWeek=''; S.board.prevRank=12; S.board.prevWeek='PREV';
      G.UI._autoPopups(); await new Promise(r=>setTimeout(r,60)); const m=document.getElementById('modal'), t=(document.getElementById('modalTitle')||{}).textContent||''; const body=(document.getElementById('modalBody')||{}).innerText||'';
      const out={ wk, open:!!(m&&m.offsetParent!==null), title:t, bodyHas:body.includes('周榜')&&body.includes('本周击杀'), noticed:S.board.noticeWeek };
      return out; })()`);
    chk(tag + ' 每周排行榜：首次进入大厅弹出周榜提示（名次/本周击杀/排名变化/刷新时间）并记录本周已提示', wb.open && /每周排行榜/.test(wb.title) && wb.bodyHas && wb.noticed === wb.wk, wb);
    await b.shot(DIR + `t149_${cfg.m ? 'mb' : 'pc'}_weekboard_popup.png`);
    const wb2 = await ev(`(async()=>{ G.UI.closeModal(); await new Promise(r=>setTimeout(r,450)); const m=document.getElementById('modal'); return { openAfter:!!(m&&m.offsetParent!==null), title:(document.getElementById('modalTitle')||{}).textContent||'' }; })()`);
    chk(tag + ' 每周排行榜：同一周关闭后不再重复弹窗', wb2.openAfter === false, wb2);

    // ---------- ⑦ 9 张新图 + 3 种新载具（含航母甲板舰载机） ----------
    const cnt = J(await ev(`JSON.stringify((()=>{ const ids=['hospital','museum','railway','shipyard','farmland','resort','stadium','armorvalley','armornaval'];
      const maps=G.MAPS.length, meta=ids.filter(id=>G.MAPS.some(m=>m.id===id)); const vids=['apc','spaa','jet']; const vs=vids.filter(id=>G.VMAP[id]);
      const jet=G.VMAP.jet||{}; const slots=Object.fromEntries(vids.map(id=>[id,(G.VEH_WEAPONS[id]||[]).map(x=>x.name)]));
      const sfx=['apc','spaa','jet'].every(id=>G.VEH_SFX[id]&&G.VEH_SFX[id].engine&&G.VEH_SFX[id].fire);
      return { maps, meta, vs, jetFly:jet.fly===true, jetAlt:jet.alt, slots, sfx, dry:typeof G.buildVehicleMesh==='function' }; })())`));
    chk(tag + ' 内容扩展：当前 51 图含第 98 批 9 张新图、3 种新载具定义/武器槽/独立音效齐全', cnt.maps === 51 && cnt.meta.length === 9 && cnt.vs.length === 3 && cnt.jetFly && cnt.sfx && cnt.slots.apc && cnt.slots.apc.length === 2 && cnt.slots.spaa.length === 2 && cnt.slots.jet.length === 3, cnt);

    const armNav = J(await ev(`JSON.stringify((()=>{ const m=G.buildMap('armornaval'); const pads=(m.vehPads||[]).map(p=>({ type:p.type||p[2], y:(p.y!=null?p.y:p[4]||0) }));
      const jets=pads.filter(p=>p.type==='jet'); const m2=G.buildMap('railway'); const badSpawn=[]; for(const k of ['a','b','c']) for(const sp of (m2.spawns[k]||[])){ const r=G.collideStep(m2,sp.x,sp.z,0.46,sp.x,sp.z); if(Math.hypot(r.x-sp.x,r.z-sp.z)>0.05) badSpawn.push(k+':'+sp.x.toFixed(1)+','+sp.z.toFixed(1)); }
      const m3=G.buildMap('armorvalley'); const sig=s=>(s.vehPads||[]).map(p=>p.type||p[2]).sort().join(',');
      return { n:pads.length, jets, jetDeck:jets.every(j=>j.y>5), navalCols:m.colliders.length, badSpawn, railSpawn:m2.spawns.a.length+m2.spawns.b.length, valleySig:sig(m3), navalSig:sig(m), distinct:sig(m3)!==sig(m) }; })())`));
    chk(tag + ' 蓝鲸军港：10 处停机坪含 2 架航母甲板上的 F/A-18（甲板高度 >5m），与云岭水电坝编成不同', armNav.n === 10 && armNav.jets.length === 2 && armNav.jetDeck && armNav.distinct && armNav.navalCols > 80, armNav);
    chk(tag + ' 银轨枢纽站：出生点 0.46m 净空全部通过（无卡墙/穿墙）', armNav.badSpawn.length === 0 && armNav.railSpawn > 10, armNav);
    chk(tag + ' 全程脚本错误为 0（含新图/新载具无 THREE NaN）', b.errors.length === 0, b.errors.slice(0, 15));
  } catch (e) {
    chk(tag + ' 未捕获异常', false, String(e && e.stack || e).slice(0, 500));
  } finally { await b.close(); }
}
console.log(`\n== 第 98 批专项：${pass} 通过 / ${fail} 失败 ==`);
if (fail) { console.log('FAILS:', fails); process.exit(1); }
