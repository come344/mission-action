// v96 M7.3 验收：大厅入口重排 + 本地生涯排行榜 + 枪械皮肤并入枪械改装
// ① 静态：主按钮区/右侧菜单的新顺序与移除项；皮肤与改装合并代码结构
// ② 公开构建（桌面 + 手机）：大厅布局、排行榜空态/有数据态、每日任务/训练场入口、角色入口、改装 7 分类与皮肤装备/筛选/随机/恢复、背包皮肤按钮直达、侧栏进入改装默认回到配件
// ③ 本地 31 枪完整版：合并改装页模型预览仍正常初始化，皮肤分类与装备流程一致
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
const __HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__HERE, '../..');
const PUB = path.join(ROOT, '使命行动.html');
const LOCAL = process.env.COD_TACZ_TEST_HTML || path.join(ROOT, 'dist-local', 'mission-action-v96-m6.html');
const DIR = path.join(ROOT, 'tests', 'screenshots') + path.sep;
const HTML = fs.readFileSync(PUB, 'utf8');
let pass = 0, fail = 0, skip = 0; const fails = [];
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info))); if (ok) pass++; else { fail++; fails.push(n); } };
const skp = (n, why) => { console.log('  SKIP ' + n + ' :: ' + why); skip++; };
const J = s => JSON.parse(s);

// ---------- ① 静态检查 ----------
{
  const ui = fs.readFileSync(path.join(ROOT, 'src/02_ui.html'), 'utf8');
  const g5 = fs.readFileSync(path.join(ROOT, 'src/g5_ui.js'), 'utf8');
  const head = fs.readFileSync(path.join(ROOT, 'src/01_head.html'), 'utf8');
  const side = (ui.match(/<div class="mSide">[\s\S]*?<div class="mMain">/) || [''])[0];
  const btns = (ui.match(/<div class="mBtns">[\s\S]*?<div class="modePanel"/) || [''])[0];
  const sideIds = [...side.matchAll(/id="([^"]+)"/g)].map(m => m[1]);
  const mainIds = [...btns.matchAll(/id="([^"]+)"/g)].map(m => m[1]);
  chk('静态：主按钮区顺序 = 快速作战 / 排位赛 / 训练场 / 排行榜 / 每日任务，配装与生存模式旧按钮已移除', JSON.stringify(mainIds) === JSON.stringify(['btnQuick', 'btnRanked', 'btnTrain', 'btnRankBoard', 'btnDaily']) && !/btnSurvival|btnLoadout2/.test(ui), { mainIds });
  chk('静态：右侧菜单按钮前三位 = 角色 / 背包 / 枪械改装；右侧不再有枪皮、每日任务、排行榜入口；保留四组分组', JSON.stringify(sideIds.slice(0, 3)) === JSON.stringify(['btnChar', 'btnLoadout', 'btnGunsmith']) && !/btnSkins|skinBadge|btnDaily|btnRankBoard|btnSurvival|btnLoadout2/.test(side) && (side.match(/class="mSideGrp"/g) || []).length === 4, { sideIds, groups: (side.match(/class="mSideGrp"/g) || []).length });
  chk('静态：全局无枪皮独立入口 id（btnSkins/skinBadge），每日任务按钮只在主按钮区出现一次', !/id="btnSkins"|id="skinBadge"/.test(ui) && (ui.match(/id="btnDaily"/g) || []).length === 1 && /id="btnRankBoard"/.test(btns), { daily: (ui.match(/id="btnDaily"/g) || []).length, btnSkins: /id="btnSkins"/.test(ui) });
  chk('静态：g5 绑定新排行榜入口、移除 sidebar 枪皮/生存/配装绑定，新增 openRankBoard 且不含旧虚拟榜单 API', /on\('btnRankBoard'/.test(g5) && /openRankBoard\s*\(\)\s*\{/.test(g5) && !/on\('btnSkins'|on\('btnSurvival'|on\('btnLoadout2'|openLeaderboard|renderLobbyBoard|openBoards|openBotProfile|lbCardHtml/.test(g5), { bindBoard: /on\('btnRankBoard'/.test(g5), bindOld: /on\('btnSkins'|on\('btnSurvival'|on\('btnLoadout2'/.test(g5) });
  chk('静态：枪械改装内置第 7 分类 skin（data-val="skins" + equipSkin），不再有选枪/换枪按钮；openSkins 变为合并面板入口', /data-val="skins"/.test(g5) && /data-act="equipSkin"/.test(g5) && !/data-act="gsGun"|data-act="skinFor"/.test(g5) && /openSkins\(wid\)\s*\{[\s\S]{0,240}openGunsmith\(target\)/.test(g5), { skinsTab: /data-val="skins"/.test(g5), equip: /data-act="equipSkin"/.test(g5), openSkins: /openGunsmith\(target\)/.test(g5) });
  chk('静态：样式新增大厅每日任务可领高亮、排行榜组件与合并皮肤网格，且 01_head 保留旧皮肤卡片样式', /\.hasDailyReady/.test(head) && /\.rbWRow/.test(g5) && /\.gsSkGrid/.test(head) && /\.gsSkinOps/.test(head), { daily: /\.hasDailyReady/.test(head), rb: /\.rbWRow/.test(g5), sk: /\.gsSkGrid/.test(head) && /\.gsSkinOps/.test(head) });
  chk('合规：公开 使命行动.html 不含 TaCZ 内联 bundle / OGG 资源', !/id="tacz-bundle"/.test(HTML) && !HTML.includes('data:audio/ogg;base64,'), {});
}

// ---------- ② 公开构建（桌面 + 手机） ----------
for (const cfg of [{ w: 1280, h: 680, m: false, tag: 'desktop' }, { w: 844, h: 390, m: true, tag: 'mobile' }]) {
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait, tag = cfg.tag;
  try {
    await b.nav(pathToFileURL(PUB).href + '?m73=' + tag + Date.now());
    for (let i = 0; i < 300; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    await wait(500);
    chk(tag + ' 启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
    const menu = J(await ev(`JSON.stringify((()=>{
      const main=[...document.querySelectorAll('.mBtns > button')].map(x=>({id:x.id,txt:x.innerText.replace(/\\s+/g,' ').trim(),r:(()=>{const q=x.getBoundingClientRect();return [Math.round(q.left),Math.round(q.top),Math.round(q.right),Math.round(q.bottom),Math.round(q.width),Math.round(q.height)];})()}));
      const side=[...document.querySelectorAll('.mSide > button')].map(x=>({id:x.id,txt:x.innerText.replace(/\\s+/g,' ').trim(),r:(()=>{const q=x.getBoundingClientRect();return [Math.round(q.left),Math.round(q.top),Math.round(q.right),Math.round(q.bottom),Math.round(q.width),Math.round(q.height)];})()}));
      return {main,side,groups:[...document.querySelectorAll('.mSideGrp')].map(x=>x.innerText), sideTxt:document.querySelector('.mSide').innerText, dailySmall:(document.querySelector('#btnDaily small')||{}).innerText||'', ids:{skins:!!document.getElementById('btnSkins'),surv:!!document.getElementById('btnSurvival'),loadout2:!!document.getElementById('btnLoadout2'),daily:(document.querySelectorAll('#btnDaily')||[]).length,board:!!document.getElementById('btnRankBoard'),char:!!document.getElementById('btnChar')},w:innerWidth,h:innerHeight};
    })())`));
    chk(tag + ' 主按钮区：顺序为 快速作战 / 排位赛 / 训练场 / 排行榜 / 每日任务，全部可见且在视口内', JSON.stringify(menu.main.map(x => x.id)) === JSON.stringify(['btnQuick', 'btnRanked', 'btnTrain', 'btnRankBoard', 'btnDaily']) && menu.main.every(x => x.r[4] > 0 && x.r[5] > 0 && x.r[0] >= 0 && x.r[1] >= 0 && x.r[2] <= menu.w + 1 && x.r[3] <= menu.h + 1), { main: menu.main, vp: [menu.w, menu.h] });
    chk(tag + ' 主按钮文案：排行榜 / 每日任务 / 训练场 / 排位赛正确，每日任务带刷新或可领徽标', menu.main[1].txt.includes('排位赛') && menu.main[2].txt.includes('训练场') && menu.main[3].txt.includes('排行榜') && menu.main[3].txt.includes('本地生涯') && menu.main[4].txt.includes('每日任务') && /每日刷新|\d+ 可领/.test(menu.dailySmall), { texts: menu.main.map(x => x.txt), dailySmall: menu.dailySmall });
    chk(tag + ' 非主按钮区：原配装 / 生存模式按钮与右侧枪皮入口不存在，每日任务全页唯一', !menu.ids.skins && !menu.ids.surv && !menu.ids.loadout2 && menu.ids.daily === 1 && menu.ids.board && menu.ids.char, menu.ids);
    chk(tag + ' 右侧菜单：前三位为 角色 / 背包 / 枪械改装，全部按钮可见；不含枪皮 / 每日任务 / 排行榜', JSON.stringify(menu.side.slice(0, 3).map(x => x.id)) === JSON.stringify(['btnChar', 'btnLoadout', 'btnGunsmith']) && menu.side.every(x => x.r[4] > 0 && x.r[5] > 0) && !menu.side.some(x => ['btnSkins', 'btnDaily', 'btnRankBoard', 'btnSurvival', 'btnLoadout2'].includes(x.id)) && !/枪皮|每日任务|排行榜/.test(menu.sideTxt) && JSON.stringify(menu.groups) === JSON.stringify(['干员军械', '个人档案', '成长中心', '设置与管理']), { side: menu.side.map(x => x.id), groups: menu.groups });
    await b.shot(DIR + 't161_lobby_' + tag + '.png');

    // 排行榜空态
    await b.clickSel('#btnRankBoard'); await wait(300);
    const board0 = J(await ev(`JSON.stringify((()=>{const m=document.getElementById('modal');const mb=document.getElementById('modalBody');const t=mb?mb.innerText:'';return {open:!!(m&&m.classList.contains('on')),title:(document.getElementById('modalTitle')||{}).innerText||'',txt:t,sec:['本地生涯排行榜','个人最佳纪录','模式榜','武器击杀榜','近期最佳对局'].map(k=>[k,t.includes(k)]),bad:/随机档案|随机记录|周榜|段位榜|人机/.test(t),net:/联网玩家/.test(t)};})())`));
    chk(tag + ' 排行榜入口打开「排行榜 · 本地生涯榜」：空存档下各区块与空态提示齐全，声明仅本地数据且无虚构档案/人机/旧榜单字样', board0.open && board0.title.includes('排行榜') && board0.title.includes('本地生涯') && board0.sec.every(x => x[1]) && board0.net && !board0.bad && /完成任意一局对战后/.test(board0.txt), board0);
    // 写入真实结构数据 → 重开验证排序与渲染
    await ev(`(()=>{ const S=G.S, st=S.stats; S.matches=42; S.wins=25; S.kills=388; S.deaths=201; S.peakRp=2140; S.rp=1860; S.bestStreak=9; S.bestWave=8; S.bestScore=1840; st.modeStats={tdm:{matches:22,wins:14,kills:210,deaths:100,score:15200},dom:{matches:10,wins:5,kills:80,deaths:60,score:9900},koth:{matches:6,wins:4,kills:52,deaths:31,score:7400}}; st.weaponKills={m4a1:120,ak47:78,mp5:39}; st.bestMatch={kills:27,score:1840,modeName:'团队死斗',mapName:'沙漠小镇',win:true}; st.history=[{id:'h0',ts:Date.now()-1000,win:true,draw:false,mode:'tdm',modeName:'团队死斗',mapName:'沙漠小镇',k:27,d:6,a:3,score:1840,ranked:true},{id:'h1',ts:Date.now()-2000,win:false,draw:false,mode:'dom',modeName:'据点争夺',mapName:'港区',k:12,d:9,a:2,score:1100}]; G.UI.openRankBoard(); })()`);
    await wait(220);
    const board1 = J(await ev(`JSON.stringify((()=>{const mb=document.getElementById('modalBody');const t=mb.innerText;const trs=[...mb.querySelectorAll('.pcTbl tbody tr')].map(x=>x.innerText.replace(/\\s+/g,' ').trim());const wrows=[...mb.querySelectorAll('.rbWRow')].map(x=>x.innerText.replace(/\\s+/g,' ').trim());const recs=[...mb.querySelectorAll('.rbRecord')].map(x=>x.innerText.replace(/\\s+/g,' ').trim());return {title:(document.getElementById('modalTitle')||{}).innerText||'',recs,wrows,trs,hasMode:t.includes('3 个模式上榜'),hasW:t.includes('共 3 把上榜'),hero:t.includes('狼牙')&&t.includes('总场次 42')&&t.includes('历史最高 RP 2140'),topW:wrows[0]||'',modeOrder:trs.slice(0,3),bad:/随机档案|随机记录|周榜|段位榜|人机/.test(t)};})())`));
    chk(tag + ' 排行榜有数据态：玩家卡/四项纪录正确；模式榜按累计得分降序（团队死斗 15200 → 据点 9900 → 热点 7400）；武器榜按击杀降序（M4A1 120 → AK-47 78 → MP5 39）', board1.hero && board1.recs.length === 4 && board1.recs[0].includes('27') && board1.recs[1].includes('1840') && board1.recs[2].includes('9') && board1.recs[3].includes('8') && board1.hasMode && board1.hasW && board1.wrows.length === 3 && board1.topW.includes('M4A1') && board1.wrows[1].includes('AK-47') && board1.modeOrder[0].includes('团队死斗') && board1.modeOrder[0].includes('15200') && board1.modeOrder[1].includes('据点争夺') && board1.modeOrder[1].includes('9900') && board1.modeOrder[2].includes('热点争夺') && board1.modeOrder[2].includes('7400') && !board1.bad, { recs: board1.recs, wrows: board1.wrows, trs: board1.trs });
    if (tag === 'desktop') await b.shot(DIR + 't161_rank_board.png');
    // 排行榜底部按钮可跳转个人战绩中心，且个人战绩仍无榜单字样
    await b.clickSel('#modalFoot button[data-act], #modalFoot .btn, #modal .modalFoot .btn'); await wait(250);
    const toProf = J(await ev(`JSON.stringify((()=>{const t=(document.getElementById('modalTitle')||{}).innerText||'',b=(document.getElementById('modalBody')||{}).innerText||'';return {title:t,bad:/排行榜|周榜|段位榜|人机|随机档案/.test(b)};})())`));
    chk(tag + ' 排行榜「个人战绩中心」按钮可跳转，个人战绩正文仍不含榜单/人机字样', toProf.title === '个人战绩中心' && !toProf.bad, toProf);
    await ev('G.UI.closeModal()'); await wait(100);

    // 每日任务入口
    await b.clickSel('#btnDaily'); await wait(260);
    const daily = J(await ev(`JSON.stringify((()=>{const m=document.getElementById('modal');return {open:!!(m&&m.classList.contains('on')),title:(document.getElementById('modalTitle')||{}).innerText||'',txt:(document.getElementById('modalBody')||{}).innerText||''};})())`));
    chk(tag + ' 每日任务主按钮打开每日任务面板', daily.open && daily.title === '每日任务' && /任务/.test(daily.txt), { title: daily.title });
    await ev('G.UI.closeModal()'); await wait(100);

    // 训练场入口（仍进入部署页 · train 地图 · training）
    await b.clickSel('#btnTrain'); await wait(320);
    const train = J(await ev(`JSON.stringify((()=>{const d=G.UI.deploy||{};return {screen:G.UI.screen,title:(document.getElementById('deployTitle')||{}).innerText||'',sub:(document.getElementById('deploySub')||{}).innerText||'',mode:d.mode,mapId:d.mapId,training:!!d.training};})())`));
    chk(tag + ' 训练场主按钮直接进入部署页：TD • train 地图 • training=true', train.screen === 'deploy' && train.title.includes('训练场') && train.mode === 'tdm' && train.mapId === 'train' && train.training, train);
    await ev(`G.UI.showScreen('menu')`); await wait(200);

    // 角色入口（右侧第一位）
    await b.clickSel('#btnChar'); await wait(260);
    const chr = J(await ev(`JSON.stringify({title:(document.getElementById('modalTitle')||{}).innerText||'',open:document.getElementById('modal').classList.contains('on')})`));
    chk(tag + ' 右侧第一位「角色」可打开角色面板', chr.open && chr.title.includes('角色'), chr);
    await ev('G.UI.closeModal()'); await wait(100);

    // 枪械改装：7 个分类 + 皮肤并入
    await b.clickSel('#btnGunsmith'); await wait(420);
    const gs0 = J(await ev(`JSON.stringify((()=>{const mb=document.getElementById('modalBody');const tabs=[...mb.querySelectorAll('.gsSlotTab')].map(x=>({id:x.dataset.val,txt:x.innerText.replace(/\\s+/g,' ').trim()}));const t=mb.innerText;return {title:(document.getElementById('modalTitle')||{}).innerText||'',sub:(document.getElementById('modalSub')||{}).innerText||'',tabs,on:(mb.querySelector('.gsSlotTab.on')||{}).dataset?.val,noPick:!/选择枪械|换一把枪/.test(t),noGun:mb.querySelectorAll('[data-act="gsGun"],[data-act="skinFor"]').length===0,optCount:mb.querySelectorAll('[data-act="gsPick"]').length,pv:!!document.getElementById('gsPv')};})())`));
    chk(tag + ' 枪械改装弹窗：左栏 7 个分类（六大配件 + 🎨 枪械皮肤），默认选中瞄准镜，无选枪/换枪入口，配件列表保留', gs0.title.includes('枪械改装') && JSON.stringify(gs0.tabs.map(x => x.id)) === JSON.stringify(['optic', 'muzzle', 'barrel', 'grip', 'mag', 'stock', 'skins']) && gs0.tabs[6].txt.includes('枪械皮肤') && gs0.on === 'optic' && gs0.noPick && gs0.noGun && gs0.optCount >= 5 && gs0.pv, gs0);

    // 点击第 7 分类 → 皮肤网格
    await b.clickSel('#modalBody [data-act="gsSlot"][data-val="skins"]'); await wait(450);
    const sk0 = J(await ev(`JSON.stringify((()=>{const mb=document.getElementById('modalBody');const cards=[...mb.querySelectorAll('.skCard')];const cvs=[...mb.querySelectorAll('canvas.skCv')];const t=mb.innerText;return {title:(document.getElementById('modalTitle')||{}).innerText||'',on:(mb.querySelector('.gsSlotTab.on')||{}).dataset?.val,cards:cards.length,total:(G.GUN_SKINS||[]).length,cvs:cvs.length,grid:!!mb.querySelector('.skGrid.gsSkGrid'),hasOps:!!mb.querySelector('[data-act="randomSkin"]')&&!!mb.querySelector('[data-act="unequipSkin"]'),noFor:!/换一把枪/.test(t)&&mb.querySelectorAll('[data-act="skinFor"]').length===0,noGun:mb.querySelectorAll('[data-act="gsGun"]').length===0,txtHead:/共 320 款|共 \\d+ 款/.test(t)};})())`));
    chk(tag + ' 点击「🎨 枪械皮肤」分类：仍在枪械改装弹窗内，显示全部皮肤卡片与像素缩略图、随机/恢复原厂操作，无换枪按钮', sk0.title.includes('枪械改装') && sk0.on === 'skins' && sk0.cards === sk0.total && sk0.total > 0 && sk0.cvs === sk0.total && sk0.grid && sk0.hasOps && sk0.noFor && sk0.noGun && sk0.txtHead, sk0);
    if (tag === 'desktop') await b.shot(DIR + 't161_gunsmith_skins_desktop.png');
    if (tag === 'mobile') await b.shot(DIR + 't161_gunsmith_skins_mobile.png');

    // 装备一款已解锁皮肤：立即写存档，仍停留合并面板皮肤分类
    const pickId = await ev(`(()=>{const S=G.S;const sk=G.GUN_SKINS.find(x=>G.skinUnlocked(x.id,S));if(!sk)return '';const el=document.querySelector('#modalBody .skCard[data-val="'+sk.id+'"]');if(!el)return '';el.click();return sk.id;})()`);
    await wait(450);
    const eq = J(await ev(`JSON.stringify((()=>{const mb=document.getElementById('modalBody');const raw=JSON.parse(localStorage.getItem('cod_op_save_v1')||'{}');const wid=G.S.loadout.primary;return {pick:'${pickId}',saved:G.S.skins&&G.S.skins[wid],raw:raw.skins&&raw.skins[wid],title:(document.getElementById('modalTitle')||{}).innerText||'',on:(mb.querySelector('.gsSlotTab.on')||{}).dataset?.val,onCard:(mb.querySelector('.skCard.on')||{}).dataset?.val||'',tabLbl:((mb.querySelector('.gsSlotTab[data-val="skins"]')||{}).innerText||'').replace(/\\s+/g,' ').trim()};})())`));
    const primWid = await ev(`G.S.loadout.primary`);
    chk(tag + ' 点击已解锁皮肤卡片：写入 S.skins 与 localStorage，卡片高亮且仍停留「枪械改装 · 皮肤分类」', !!eq.pick && eq.saved === eq.pick && eq.raw === eq.pick && eq.title.includes('枪械改装') && eq.on === 'skins' && eq.onCard === eq.pick && eq.tabLbl.includes('枪械皮肤'), eq);

    // 皮肤分类标签筛选（动态）
    await b.clickSel('#modalBody [data-act="skinTag"][data-val="动态"]'); await wait(320);
    const dyn = J(await ev(`JSON.stringify((()=>{const mb=document.getElementById('modalBody');const cards=[...mb.querySelectorAll('.skCard')];return {onTag:(mb.querySelector('[data-act="skinTag"].on')||{}).dataset?.val||'',n:cards.length,dynN:G.GUN_SKINS.filter(x=>x.dyn).length,allDyn:cards.length>0&&cards.every(x=>x.classList.contains('dyn')),stillSkin:(mb.querySelector('.gsSlotTab.on')||{}).dataset?.val};})())`));
    chk(tag + ' 皮肤标签筛选「动态」：仅展示动态皮肤，仍保持皮肤分类', dyn.onTag === '动态' && dyn.n === dyn.dynN && dyn.allDyn && dyn.stillSkin === 'skins', dyn);
    await b.clickSel('#modalBody [data-act="skinTag"][data-val="全部"]'); await wait(280);

    // 随机装备 / 恢复原厂
    await b.clickSel('#modalBody [data-act="randomSkin"]'); await wait(360);
    const rnd = J(await ev(`JSON.stringify((()=>{const wid=G.S.loadout.primary;const sk=G.GUN_SKIN_MAP[G.S.skins[wid]];const mb=document.getElementById('modalBody');return {has:!!sk,unlocked:!!(sk&&G.skinUnlocked(sk.id,G.S)),on:(mb.querySelector('.gsSlotTab.on')||{}).dataset?.val,title:(document.getElementById('modalTitle')||{}).innerText||''};})())`));
    chk(tag + ' 皮肤「🎲 随机装备」：立即装备一款已解锁皮肤并停留在合并面板', rnd.has && rnd.unlocked && rnd.on === 'skins' && rnd.title.includes('枪械改装'), rnd);
    await b.clickSel('#modalBody [data-act="unequipSkin"]'); await wait(360);
    const uneq = J(await ev(`JSON.stringify((()=>{const wid=G.S.loadout.primary;const mb=document.getElementById('modalBody');return {saved:G.S.skins&&G.S.skins[wid],on:(mb.querySelector('.gsSlotTab.on')||{}).dataset?.val,title:(document.getElementById('modalTitle')||{}).innerText||''};})())`));
    chk(tag + ' 皮肤「↺ 恢复原厂」：移除该枪皮肤记录并停留在合并面板皮肤分类', uneq.saved === undefined && uneq.on === 'skins' && uneq.title.includes('枪械改装'), uneq);
    await ev('G.UI.closeModal()'); await wait(120);

    // 侧栏再次点击「枪械改装」应回到配件（瞄准镜）分类
    await b.clickSel('#btnGunsmith'); await wait(360);
    const resetTab = J(await ev(`JSON.stringify({on:(document.querySelector('#modalBody .gsSlotTab.on')||{}).dataset?.val||'',title:(document.getElementById('modalTitle')||{}).innerText||''})`));
    chk(tag + ' 从右侧「枪械改装」重新进入时回到配件分类（瞄准镜），不会停留在上次的皮肤分类', resetTab.on === 'optic' && resetTab.title.includes('枪械改装'), resetTab);
    await ev('G.UI.closeModal()'); await wait(120);

    // 背包每把枪「🎨 皮肤」按钮 → 直达合并面板皮肤分类并指定该枪
    await b.clickSel('#btnLoadout'); await wait(360);
    const bp = J(await ev(`JSON.stringify((()=>{const cards=[...document.querySelectorAll('#modalBody .wcard')];const cur=G.S.loadout.primary;const c=cards.find(x=>x.dataset.val!==cur&&x.querySelector('.wSkinBtn'))||cards.find(x=>x.querySelector('.wSkinBtn'));if(!c)return {err:'no-card'};const wid=c.dataset.val;c.querySelector('.wSkinBtn').click();return {wid,name:(G.WMAP&&G.WMAP[wid]&&G.WMAP[wid].name)||((typeof WMAP!=='undefined'&&WMAP[wid]&&WMAP[wid].name)||'')};})())`));
    await wait(500);
    const skFromBp = J(await ev(`JSON.stringify((()=>{const mb=document.getElementById('modalBody');const w=(typeof WMAP!=='undefined'&&WMAP['${bp.wid}'])||{};return {title:(document.getElementById('modalTitle')||{}).innerText||'',sub:(document.getElementById('modalSub')||{}).innerText||'',on:(mb.querySelector('.gsSlotTab.on')||{}).dataset?.val||'',cards:mb.querySelectorAll('.skCard').length,noFor:!/换一把枪/.test(mb.innerText),wname:w.name||''};})())`));
    chk(tag + ' 背包枪械卡片「🎨 皮肤」按钮：直达合并后的枪械改装皮肤分类，并锁定到所点枪械（不显示选枪/换枪）', !bp.err && skFromBp.title.includes('枪械改装') && skFromBp.on === 'skins' && skFromBp.cards > 0 && skFromBp.noFor && (!bp.name || skFromBp.sub.includes(bp.name)) && (!skFromBp.wname || skFromBp.sub.includes(skFromBp.wname)), { bp, skFromBp });
    await ev('G.UI.closeModal()'); await wait(120);

    chk(tag + ' 全流程无脚本/运行时错误', b.errors.length === 0 && J(await ev('JSON.stringify(G.TaczRuntime.errors)')).length === 0, { e: b.errors.slice(0, 3), rt: await ev('JSON.stringify(G.TaczRuntime.errors)') });
  } catch (e) { chk(tag + ' 流程无异常', false, String(e && e.stack || e)); }
  await b.close();
}

// ---------- ③ 本地 31 枪完整版：模型预览与合并皮肤分类 ----------
if (!fs.existsSync(LOCAL)) skp('本地 31 枪完整版 · M7.3 合并改装验证', '未找到 ' + LOCAL);
else {
  const b = await launch({ width: 1280, height: 680, mobile: false });
  const ev = b.ev, wait = b.wait;
  try {
    await b.nav(pathToFileURL(LOCAL).href + '?m73local=' + Date.now());
    for (let i = 0; i < 600; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu"&&G.TaczRuntime)')) break; await wait(100); }
    chk('本地完整版启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
    await b.clickSel('#btnGunsmith'); await wait(600);
    const gs = J(await ev(`JSON.stringify((()=>{const mb=document.getElementById('modalBody');const pv=G.UI._gsPv;return {title:(document.getElementById('modalTitle')||{}).innerText||'',on:(mb.querySelector('.gsSlotTab.on')||{}).dataset?.val||'',tabs:mb.querySelectorAll('.gsSlotTab').length,pv:!!(pv&&pv.raf&&pv.renderer&&!pv.disposed),opt:mb.querySelectorAll('[data-act="gsPick"]').length};})())`));
    chk('本地完整版：枪械改装默认配件分类，7 分类与 360° 模型预览正常初始化', gs.title.includes('枪械改装') && gs.on === 'optic' && gs.tabs === 7 && gs.pv && gs.opt >= 5, gs);
    await b.clickSel('#modalBody [data-act="gsSlot"][data-val="skins"]'); await wait(650);
    const sk = J(await ev(`JSON.stringify((()=>{const mb=document.getElementById('modalBody');const pv=G.UI._gsPv;return {on:(mb.querySelector('.gsSlotTab.on')||{}).dataset?.val||'',cards:mb.querySelectorAll('.skCard').length,total:G.GUN_SKINS.length,pv:!!(pv&&pv.raf&&pv.renderer&&!pv.disposed),title:(document.getElementById('modalTitle')||{}).innerText||'',noFor:!/换一把枪/.test(mb.innerText)};})())`));
    chk('本地完整版：切到皮肤分类后仍保留 3D 模型预览，320 款皮肤卡片与合并弹窗正常', sk.title.includes('枪械改装') && sk.on === 'skins' && sk.cards === sk.total && sk.total === 320 && sk.pv && sk.noFor, sk);
    await b.shot(DIR + 't161_local_gunsmith_skins.png');
    chk('本地完整版流程无脚本/运行时错误', b.errors.length === 0 && J(await ev('JSON.stringify(G.TaczRuntime.errors)')).length === 0, { e: b.errors.slice(0, 3), rt: await ev('JSON.stringify(G.TaczRuntime.errors)') });
  } catch (e) { chk('本地完整版流程无异常', false, String(e && e.stack || e)); }
  await b.close();
}
console.log('\n[v96-m73] ' + pass + ' / ' + (pass + fail) + ' PASS' + (skip ? ', ' + skip + ' SKIP' : '') + (fail ? ', ' + fail + ' FAIL' : ''));
process.exit(fail ? 1 : 0);