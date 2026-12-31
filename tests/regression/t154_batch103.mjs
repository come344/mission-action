// 第 103 批（v94.9）验收：
// ① 枪械改装并入背包：每把武器下方「🎨 皮肤」改为「🔧 改装」，点开直达该枪改装界面，关闭后保留背包界面与原浏览位置；右侧独立枪械改装入口移除
// ② 改装时选择配件 / 切换皮肤不再跳回列表顶部（配件列表、皮肤网格与弹窗滚动位置保持）
// ③ 大厅左下「全部模式」板块删除，快速匹配部署页内直接选择模式与地图
// ④ 大厅黑市入口与其他侧栏按钮统一黑色底，不再单独橙色高亮
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';

const __HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__HERE, '../..');
const FILE = path.join(ROOT, '使命行动.html');
const url = pathToFileURL(FILE).href;
const HTML = fs.readFileSync(FILE, 'utf8');
let pass = 0, fail = 0; const fails = [];
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info))); if (ok) pass++; else { fail++; fails.push(n); } };
const J = s => JSON.parse(s);

chk('源码：右侧无独立枪械改装入口、大厅无模式面板，背包武器卡片按钮改为 openGunsmith / 🔧 改装',
  !/id="btnGunsmith"/.test(HTML) && !/id="modePanel"/.test(HTML) && !/id="quickModes"/.test(HTML)
  && !/data-act="openSkins"/.test(HTML) && /data-act="openGunsmith" data-val="\$\{w\.id\}"/.test(HTML)
  && /🔧 改装\$\{_modTag\}/.test(HTML) && !/#btnBM\{[^}]*linear-gradient/.test(HTML));
chk('源码：改装返回背包与滚动保持逻辑已接线',
  /_gsReturnToLoadout/.test(HTML) && /_gsRenderedKey/.test(HTML) && /_prevOptTop/.test(HTML)
  && /_prevSkTop/.test(HTML) && /关闭后返回背包/.test(HTML));

for (const cfg of [{ w: 1280, h: 680, m: false, tag: '桌面' }, { w: 844, h: 390, m: true, tag: '手机' }]) {
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait, tag = cfg.tag;
  try {
    await b.nav(url);
    for (let i = 0; i < 240; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    chk(tag + ' 启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

    const lob = J(await ev(`JSON.stringify((()=>{
      const bm = document.getElementById('btnBM'), ref = document.getElementById('btnLottery');
      const cs = getComputedStyle(bm), rs = getComputedStyle(ref);
      return { hasGS:!!document.getElementById('btnGunsmith'), hasMode:!!document.getElementById('modePanel'), chips:document.querySelectorAll('.qchip').length,
        side:[...document.querySelectorAll('.mSideBtn')].map(x=>x.id), bmBg:cs.backgroundColor, refBg:rs.backgroundColor, bmImg:cs.backgroundImage, refImg:rs.backgroundImage,
        bmColor:cs.color, refColor:rs.color, quick:document.getElementById('btnQuick').innerText };
    })())`));
    chk(tag + ' 大厅：右侧无枪械改装、左下无模式板块 / 模式格，快速匹配提示选择模式',
      !lob.hasGS && !lob.hasMode && lob.chips === 0 && lob.side.slice(0, 2).join(',') === 'btnChar,btnLoadout'
      && !lob.side.includes('btnGunsmith') && /点击选择/.test(lob.quick) && /50 张地图/.test(lob.quick), lob);
    chk(tag + ' 黑市入口与其他侧栏按钮统一黑色底（背景 / 渐变 / 文字色一致，非橙色高亮）',
      lob.bmBg === lob.refBg && lob.bmImg === lob.refImg && lob.bmColor === lob.refColor && /rgba\(20, 28, 36/.test(lob.bmBg), lob);

    // 快速匹配 → 部署页直接选模式
    await ev(`document.getElementById('btnQuick').click()`); await wait(180);
    const dp = J(await ev(`JSON.stringify((()=>{ const chips=[...document.querySelectorAll('#modeChips .chip')]; return { screen:G.Game.state, on:document.getElementById('deploy').classList.contains('on'), n:chips.length, active:chips.filter(x=>x.classList.contains('on')).map(x=>x.dataset.mode) }; })())`));
    await ev(`document.querySelector('#modeChips .chip[data-mode="koth"]').click()`); await wait(100);
    const dp2 = J(await ev(`JSON.stringify((()=>({ mode:G.UI.deploy.mode, active:[...document.querySelectorAll('#modeChips .chip.on')].map(x=>x.dataset.mode), tag:document.getElementById('dpModeTag').innerText, title:document.getElementById('deployTitle').innerText }))())`));
    chk(tag + ' 快速匹配进入部署页，15 种模式可直接在其中选择并刷新地图 / 规则',
      dp.screen === 'deploy' && dp.on && dp.n === 15 && dp.active.join(',') === 'tdm' && dp2.mode === 'koth' && dp2.active.join(',') === 'koth' && /KOTH/.test(dp2.tag) && /热点/.test(dp2.title), { dp, dp2 });
    await ev(`document.getElementById('btnDeployBack').click()`); await wait(120);

    // 背包：每把武器按钮为「🔧 改装」
    await ev(`G.UI.loadoutCat='all'; document.getElementById('btnLoadout').click()`); await wait(260);
    const lo = J(await ev(`JSON.stringify((()=>{ const mb=document.getElementById('modalBody'); const btns=[...mb.querySelectorAll('.wSkinBtn')];
      return { title:document.getElementById('modalTitle').innerText, n:btns.length, acts:[...new Set(btns.map(x=>x.dataset.act))], allMod:btns.every(x=>/^🔧 改装/.test(x.innerText) && !/皮肤/.test(x.innerText)), hasM4:!!mb.querySelector('.wSkinBtn[data-val="m4a1"]') }; })())`));
    chk(tag + ' 背包每把武器下方选项已改为「🔧 改装」，不再显示「🎨 皮肤」',
      /背包/.test(lo.title) && lo.n >= 40 && lo.acts.length === 1 && lo.acts[0] === 'openGunsmith' && lo.allMod && lo.hasM4, lo);

    // 记录背包滚动位置 → 打开 M4A1 改装
    const bagScroll = J(await ev(`JSON.stringify((()=>{ const mb=document.getElementById('modalBody'); const max=Math.max(0,mb.scrollHeight-mb.clientHeight); mb.scrollTop=Math.min(120,max); const top=mb.scrollTop; mb.querySelector('.wSkinBtn[data-val="m4a1"]').click(); return { top }; })())`));
    await wait(420);
    const gs = J(await ev(`JSON.stringify((()=>{ const mb=document.getElementById('modalBody'); const ol=mb.querySelector('.gsOptList'); const pv=G.UI._gsPv; const tabs=[...mb.querySelectorAll('.gsSlotTab')].map(x=>x.dataset.val);
      return { on:document.getElementById('modal').classList.contains('on'), title:document.getElementById('modalTitle').innerText, sub:document.getElementById('modalSub').innerText, foot:document.getElementById('modalFoot').innerText,
        wid:G.UI.gsWid, active:G.UI.gsSlot, tabs, opts:mb.querySelectorAll('[data-act="gsPick"]').length, ol:!!ol, noGunSel:mb.innerText.indexOf('选择枪械')<0 && mb.querySelectorAll('[data-act="gsGun"]').length===0,
        pv:!!(pv&&pv.raf&&pv.gun), wide:document.querySelector('#modal .modalBox').classList.contains('wideGs'), ret:!!G.UI._gsReturnToLoadout }; })())`));
    chk(tag + ' 点开武器「🔧 改装」打开该枪改装界面（默认配件分类、11 分类（三色技能 + 皮肤 + 连杀技能）、预览与属性正常、关闭回背包）',
      gs.on && /枪械改装/.test(gs.title) && /关闭后返回背包/.test(gs.sub) && /返回背包/.test(gs.foot) && gs.wid === 'm4a1' && gs.active === 'optic'
      && gs.tabs.join(',') === 'optic,muzzle,barrel,grip,mag,stock,skillB,skillG,skillR,skins,streaks' && gs.opts >= 10 && gs.ol && gs.noGunSel && gs.pv && gs.wide && gs.ret, gs);

    // 选择配件后：配件列表 / 弹窗滚动位置保持，配置写入
    const pick = J(await ev(`JSON.stringify((()=>{ const mb=document.getElementById('modalBody'); const ol=mb.querySelector('.gsOptList'); const mmax=Math.max(0,mb.scrollHeight-mb.clientHeight); mb.scrollTop=Math.min(88,mmax);
      ol.scrollTop=70; const cur=ol.querySelector('.gsOptBtn.on'); const tgt=[...ol.querySelectorAll('.gsOptBtn')].find(x=>x!==cur)||ol.querySelectorAll('.gsOptBtn')[ol.querySelectorAll('.gsOptBtn').length-1];
      const out={ val:tgt.dataset.val, olTop:ol.scrollTop, mbTop:mb.scrollTop }; tgt.click(); return out; })())`));
    await wait(320);
    const afterPick = J(await ev(`JSON.stringify((()=>{ const mb=document.getElementById('modalBody'); const ol=mb.querySelector('.gsOptList'); return { title:document.getElementById('modalTitle').innerText, olTop:ol.scrollTop, mbTop:mb.scrollTop, picked:[...ol.querySelectorAll('.gsOptBtn.on')].map(x=>x.dataset.val), saved:G.S.gunsmith&&G.S.gunsmith.m4a1&&G.S.gunsmith.m4a1.optic, ret:!!G.UI._gsReturnToLoadout }; })())`));
    chk(tag + ' 选择配件后配件列表滚动位置保持（不回正到顶部），弹窗位置也不跳，配件立即保存',
      /枪械改装/.test(afterPick.title) && pick.olTop === 70 && afterPick.olTop === 70 && afterPick.mbTop === pick.mbTop && afterPick.picked.join(',') === pick.val && afterPick.saved === pick.val && afterPick.ret, { pick, afterPick });

    // 皮肤分类：切换标签重置到顶部；选皮肤保持皮肤网格滚动
    await ev(`document.querySelector('#modalBody .gsSlotTab[data-val="skins"]').click()`); await wait(320);
    const skinTab = J(await ev(`JSON.stringify((()=>{ const mb=document.getElementById('modalBody'); const sg=mb.querySelector('.gsSkGrid'); return { active:G.UI.gsSlot, cards:mb.querySelectorAll('.skCard').length, sgTop:sg?sg.scrollTop:-1 }; })())`));
    const skinPick = J(await ev(`JSON.stringify((()=>{ const sg=document.querySelector('#modalBody .gsSkGrid'); sg.scrollTop=120; const cards=[...sg.querySelectorAll('.skCard:not(.lock)')]; const cur=cards.find(x=>x.classList.contains('on')); const tgt=cards.find(x=>x!==cur)||cards[cards.length-1]; const out={ val:tgt.dataset.val, top:sg.scrollTop }; tgt.click(); return out; })())`));
    await wait(320);
    const skinAfter = J(await ev(`JSON.stringify((()=>{ const mb=document.getElementById('modalBody'); const sg=mb.querySelector('.gsSkGrid'); return { active:G.UI.gsSlot, top:sg.scrollTop, skin:G.S.skins&&G.S.skins.m4a1, on:!!mb.querySelector('.skCard.on') }; })())`));
    chk(tag + ' 皮肤分类切换后选皮肤不再跳回顶部，皮肤网格滚动保持且立即装备',
      skinTab.active === 'skins' && skinTab.cards === 320 && skinTab.sgTop === 0 && skinPick.top === 120 && skinAfter.active === 'skins' && skinAfter.top === 120 && skinAfter.skin === skinPick.val && skinAfter.on, { skinTab, skinPick, skinAfter });

    // 关闭改装（底部「← 返回背包」）→ 回到原背包与原滚动位置
    const ret1 = J(await ev(`JSON.stringify((()=>{ document.querySelector('#modalFoot .btn').click(); return { clicked:1 }; })())`));
    await wait(280);
    const back1 = J(await ev(`JSON.stringify((()=>{ const mb=document.getElementById('modalBody'); return { on:document.getElementById('modal').classList.contains('on'), title:document.getElementById('modalTitle').innerText, mbTop:mb.scrollTop, cat:G.UI.loadoutCat, ret:!!G.UI._gsReturnToLoadout, foot:document.getElementById('modalFoot').innerText, hasM4:!!mb.querySelector('.wSkinBtn[data-val="m4a1"]') }; })())`));
    chk(tag + ' 关闭改装界面后自动回到背包界面，恢复进入前的分类与滚动位置',
      back1.on && /背包/.test(back1.title) && back1.mbTop === bagScroll.top && back1.cat === '突击步枪' && !back1.ret && /完成/.test(back1.foot) && back1.hasM4, { bagScroll, back1 });

    // 换另一把武器再次打开；用右上角 ✕ 关闭同样回背包
    await ev(`(()=>{ const mb=document.getElementById('modalBody'); const max=Math.max(0,mb.scrollHeight-mb.clientHeight); mb.scrollTop=Math.min(45,max); const btn=[...mb.querySelectorAll('.wSkinBtn')].find(x=>x.dataset.val!=='m4a1' && G.WMAP[x.dataset.val] && !G.WMAP[x.dataset.val].melee); window.__w103=btn.dataset.val; btn.click(); })()`); await wait(380);
    const gs2 = J(await ev(`JSON.stringify((()=>({ wid:G.UI.gsWid, want:window.__w103, active:G.UI.gsSlot, title:document.getElementById('modalTitle').innerText }))())`));
    await ev(`document.getElementById('modalClose').click()`); await wait(280);
    const back2 = J(await ev(`JSON.stringify((()=>{ const mb=document.getElementById('modalBody'); return { on:document.getElementById('modal').classList.contains('on'), title:document.getElementById('modalTitle').innerText, mbTop:mb.scrollTop, ret:!!G.UI._gsReturnToLoadout }; })())`));
    chk(tag + ' 其他武器同样可用「🔧 改装」打开对应枪械；右上角 ✕ 关闭也返回原背包位置',
      gs2.wid === gs2.want && gs2.active === 'optic' && /枪械改装/.test(gs2.title) && back2.on && /背包/.test(back2.title) && back2.mbTop === 45 && !back2.ret, { gs2, back2 });

    // 近战武器入口：打开皮肤分类并返回「近战」分类
    await ev(`document.querySelector('#modalBody [data-act="pickCat"][data-val="近战"]').click()`); await wait(220);
    const melee0 = J(await ev(`JSON.stringify((()=>{ const mb=document.getElementById('modalBody'); const max=Math.max(0,mb.scrollHeight-mb.clientHeight); mb.scrollTop=Math.min(35,max); const top=mb.scrollTop; mb.querySelector('.wSkinBtn[data-val="knife"]').click(); return { top }; })())`));
    await wait(320);
    const meleeGs = J(await ev(`JSON.stringify((()=>({ wid:G.UI.gsWid, active:G.UI.gsSlot, title:document.getElementById('modalTitle').innerText, cards:document.querySelectorAll('#modalBody .skCard').length }))())`));
    await ev(`document.querySelector('#modalFoot .btn').click()`); await wait(260);
    const meleeBack = J(await ev(`JSON.stringify((()=>{ const mb=document.getElementById('modalBody'); return { on:document.getElementById('modal').classList.contains('on'), title:document.getElementById('modalTitle').innerText, cat:G.UI.loadoutCat, mbTop:mb.scrollTop, knife:!!mb.querySelector('.wSkinBtn[data-val="knife"]') }; })())`));
    chk(tag + ' 近战武器「🔧 改装」打开涂装 / 皮肤分类，关闭后仍回到「近战」背包位置',
      meleeGs.wid === 'knife' && meleeGs.active === 'skins' && meleeGs.cards === 320 && meleeBack.on && /背包/.test(meleeBack.title) && meleeBack.cat === '近战' && meleeBack.mbTop === melee0.top && meleeBack.knife, { melee0, meleeGs, meleeBack });

    // 真正关闭背包
    await ev(`document.querySelector('#modalFoot .btn').click()`); await wait(120);
    const closed = J(await ev(`JSON.stringify({ on:document.getElementById('modal').classList.contains('on'), open:G.UI.modalOpen, ret:!!G.UI._gsReturnToLoadout })`));
    chk(tag + ' 背包可正常完全关闭，无残留改装返回状态', !closed.on && !closed.open && !closed.ret, closed);

    chk(tag + ' 全流程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } catch (e) { fail++; fails.push(tag + ' 异常 ' + e.message); console.log('  FAIL ' + tag + ' 异常 :: ' + e.message); }
  finally { await b.close(); }
}
console.log('\n==== t154 第103批：' + pass + ' PASS / ' + fail + ' FAIL ====');
if (fails.length) console.log('FAILS: ' + fails.join(' | '));
process.exit(fail ? 1 : 0);