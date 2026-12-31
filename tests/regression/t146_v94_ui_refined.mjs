// v94 修订回归：
// ① 电脑端移除游戏内键位操作提示（开镜/收镜、奔跑、手雷蓄力、视角切换、载具变焦/锁定、配装条等），触屏反馈保留
// ② 大厅主按钮：删除配装/生存模式 → 排行榜/每日任务，每日任务与训练场对调；右侧删除排行榜/每日任务/枪皮，角色/背包/枪械改装置顶
// ③ 枪械皮肤并入枪械改装（第 7 分类）：皮肤分类切换、装备/随机/恢复原厂/筛选/持久化、背包「🎨 皮肤」直达、近战仅皮肤、无独立皮肤弹窗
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

// ---------- 静态检查 ----------
chk('源码：大厅主按钮顺序为 快速匹配→排位赛→训练场→天梯→排行榜→每日任务，且已移除 btnSurvival/btnLoadout2/btnSkins',
  /id="btnQuick"[\s\S]*?id="btnRanked"[\s\S]*?id="btnTrain"[\s\S]*?id="btnLadder"[\s\S]*?id="btnBoards"[\s\S]*?id="btnDaily"[\s\S]*?<\/div>/.test(HTML)
  && !/id="btnSurvival"/.test(HTML) && !/id="btnLoadout2"/.test(HTML) && !/id="btnSkins"/.test(HTML)
  && (HTML.match(/id="btnBoards"/g) || []).length === 1 && (HTML.match(/id="btnDaily"/g) || []).length === 1);
chk('源码：右侧 .mSide 前两位为 角色→背包，独立枪械改装入口已移除，排序中不含排行榜/每日任务/枪皮入口',
  /<div class="mSide">\s*<button[^>]*id="btnChar"[\s\S]*?id="btnLoadout"[\s\S]*?<\/div>/.test(HTML)
  && !/id="btnGunsmith"/.test(HTML)
  && !/class="btn ghost mSideBtn" id="(btnBoards|btnDaily|btnSkins)"/.test(HTML));
chk('源码：皮肤并入枪械改装（skins 第 7 分类、gsSkinTab/gsSkinOps/gsSkGrid），背包卡片按钮改为 openGunsmith，旧独立皮肤弹窗与「换一把枪」已移除',
  /data-act="gsSlot" data-val="skins"/.test(HTML) && /gsSkinTab/.test(HTML) && /gsSkinOps/.test(HTML) && /gsSkGrid/.test(HTML)
  && !/枪械皮肤 · 军械库/.test(HTML) && !/data-act="skinFor"/.test(HTML)
  && /openSkins\(wid\) \{[\s\S]*?this\.gsSlot = 'skins';[\s\S]*?this\.openGunsmith\(target\);/.test(HTML)
  && /class="wSkinBtn" data-act="openGunsmith" data-val="\$\{w\.id\}"/.test(HTML) && !/data-act="openSkins"/.test(HTML));
chk('源码：电脑端提示清理（开镜/收镜、手雷蓄力、奔跑、载具变焦/锁定等 toast 不再输出；键位提示保留触屏分支）',
  !/toast\('🔭 开镜'|toast\('开镜关闭'|🔥 手雷已握紧 · 松开 G 投出|🏃 奔跑！/.test(HTML)
  && /G\.UI\.toast && this\.isTouch\) G\.UI\.toast\(v\.zoomOn/.test(HTML)
  && /G\.UI\.toast\(this\.isTouch \? '🚗 已登上/.test(HTML));

for (const cfg of [{ w: 1280, h: 680, m: false, tag: '桌面' }, { w: 844, h: 390, m: true, tag: '手机' }]) {
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait, tag = cfg.tag;
  try {
    await b.nav(url);
    for (let i = 0; i < 240; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    chk(tag + ' 启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

    // ---------- 大厅布局 ----------
    const lob = J(await ev(`JSON.stringify((()=>{
      const vis = el => { if (!el) return false; const r=el.getBoundingClientRect(), cs=getComputedStyle(el); return r.width>0 && r.height>0 && cs.display!=='none' && cs.visibility!=='hidden'; };
      const rect = el => { const r=el.getBoundingClientRect(); return {l:Math.round(r.left),t:Math.round(r.top),r:Math.round(r.right),b:Math.round(r.bottom),w:Math.round(r.width),h:Math.round(r.height)}; };
      const main=[...document.querySelectorAll('.mBtns .btn')].map(x=>x.id);
      const mainRects=Object.fromEntries(main.map(id=>[id,rect(document.getElementById(id))]));
      const side=[...document.querySelectorAll('.mSideBtn')].map(x=>x.id);
      const sideIn = main.every(id=>!document.querySelector('.mSide #'+id));
      const sideRect = Object.fromEntries(side.map(id=>[id,rect(document.getElementById(id))]));
      const dailyInfo={has:!!document.getElementById('btnDaily'), cls:document.getElementById('btnDaily').className, txt:document.getElementById('btnDaily').innerText, small:(document.querySelector('#btnDaily small')||{}).innerText||''};
      return { main, side, sideIn, mainRects, sideRect, vw:innerWidth, vh:innerHeight,
        removed:{surv:!!document.getElementById('btnSurvival'), load2:!!document.getElementById('btnLoadout2'), skins:!!document.getElementById('btnSkins')},
        mainVis:main.every(id=>vis(document.getElementById(id))), sideVis:side.every(id=>vis(document.getElementById(id))),
        mainInView:main.every(id=>{const r=mainRects[id]; return r.l>=0&&r.t>=0&&r.r<=innerWidth+1&&r.b<=innerHeight+1;}),
        sideInView:side.every(id=>{const r=sideRect[id]; return r.l>=0&&r.t>=0&&r.r<=innerWidth+1&&r.b<=innerHeight+1;}),
        boardsBadge:(document.getElementById('boardBadge')||{}).textContent||'', dailyInfo };
    })())`));
    chk(tag + ' 大厅主按钮顺序：快速匹配 / 排位赛 / 训练场 / 天梯 / 排行榜 / 每日任务 / 周常挑战；无配装与生存模式入口', lob.main.join(',') === 'btnQuick,btnRanked,btnTrain,btnLadder,btnBoards,btnDaily,btnWeekly' && lob.removed.surv === false && lob.removed.load2 === false && lob.removed.skins === false, lob);
    chk(tag + ' 右侧菜单顺序：角色 → 背包居顶，独立枪械改装入口已移除；排行榜/每日任务/枪皮均不在右侧（含第125批战绩入口共 13 项）', lob.side.slice(0, 2).join(',') === 'btnChar,btnLoadout' && !lob.side.includes('btnGunsmith') && lob.sideIn && !lob.side.includes('btnBoards') && !lob.side.includes('btnDaily') && !lob.side.includes('btnSkins') && lob.side.length === 13 && lob.side.includes('btnBM') && lob.side.includes('btnStats') && !lob.side.includes('btnMeta'), lob.side);
    chk(tag + ' 主按钮与侧栏按钮均可见、无溢出视口（' + lob.vw + '×' + lob.vh + '）', lob.mainVis && lob.mainInView && lob.sideVis && lob.sideInView, { main: lob.mainRects, side: lob.sideRect });
    await b.shot(DIR + `t146_${tag}_lobby.png`);

    // 排行榜（主按钮）
    await ev(`document.getElementById('btnBoards').click()`); await wait(220);
    const bd = J(await ev(`JSON.stringify((()=>{ const mb=document.getElementById('modalBody'); return { on:document.getElementById('modal').classList.contains('on'), title:document.getElementById('modalTitle').innerText, sub:document.getElementById('modalSub').innerText, tabs:mb.querySelectorAll('.lbTabs .catTab').length, cards:mb.querySelectorAll('.lbGrid > *').length, grid:!!mb.querySelector('.lbGrid') }; })())`));
    chk(tag + ' 主按钮「排行榜」复用现有大厅排行榜弹窗（3 榜、101 人）', bd.on && bd.title === '大厅排行榜' && bd.tabs === 3 && bd.cards >= 50 && /101 人/.test(bd.sub), bd);
    await ev(`G.UI.closeModal()`); await wait(80);

    // 每日任务（主按钮 + 可领高亮）
    const dl = J(await ev(`JSON.stringify((()=>{ const d=G.ensureDaily(); d.items[0].progress=d.items[0].target; d.items[0].claimed=false; G.UI.ensureDailyChip(); const btn=document.getElementById('btnDaily'); const out={cls:btn.className, txt:btn.innerText, small:(btn.querySelector('small')||{}).innerText||'', title:btn.title, ready:btn.classList.contains('hasDailyReady')}; btn.click(); out.open=document.getElementById('modal').classList.contains('on'); out.mtitle=document.getElementById('modalTitle').innerText; out.rows=document.querySelectorAll('#modalBody .taskItem,#modalBody [data-act="claimTask"]').length; return out; })())`));
    chk(tag + ' 每日任务入口显示可领高亮/数量，点击打开每日任务弹窗', dl.ready && /可领/.test(dl.small) && /可领取/.test(dl.title) && dl.open && /每日任务/.test(dl.mtitle) && dl.rows > 0, dl);
    await ev(`G.UI.closeModal()`); await wait(80);

    // 枪械改装（第 103 批：从背包每把武器下方的「🔧 改装」进入）
    await ev(`G.UI.closeModal && G.UI.closeModal(); G.S.loadout.primary='m4a1'; G.UI.closeModal && G.UI.closeModal(); G.UI.openLoadout();`); await wait(280);
    const bagBtn = J(await ev(`JSON.stringify((()=>{ const btn=document.querySelector('#modalBody .wSkinBtn[data-val="m4a1"]'); return { title:document.getElementById('modalTitle').innerText, has:!!btn, act:btn?btn.dataset.act:'', text:btn?btn.innerText.trim():'', skinOld:btn?/🎨/.test(btn.innerText):true, total:document.querySelectorAll('#modalBody .wSkinBtn').length }; })())`));
    chk(tag + ' 背包每把武器的「🎨 皮肤」已改为「🔧 改装」按钮（openGunsmith），可打开对应枪械改装', /背包/.test(bagBtn.title) && bagBtn.has && bagBtn.act === 'openGunsmith' && /^🔧 改装/.test(bagBtn.text) && !bagBtn.skinOld && bagBtn.total >= 5, bagBtn);
    await ev(`document.querySelector('#modalBody .wSkinBtn[data-val="m4a1"]').click()`); await wait(450);
    const gs = J(await ev(`JSON.stringify((()=>{ const mb=document.getElementById('modalBody'); const tabs=[...mb.querySelectorAll('.gsSlotTab')].map(x=>({id:x.dataset.val,on:x.classList.contains('on'),txt:x.innerText.replace(/\\s+/g,' ').trim()})); return { on:document.getElementById('modal').classList.contains('on'), title:document.getElementById('modalTitle').innerText, sub:document.getElementById('modalSub').innerText, tabs:tabs.map(x=>x.id), active:tabs.find(x=>x.on)?.id, skinTab:!!mb.querySelector('.gsSkinTab'), opts:mb.querySelectorAll('[data-act="gsPick"]').length, noGunSel:mb.innerText.indexOf('选择枪械')<0 && mb.querySelectorAll('[data-act="gsGun"],.gsGunBtn,.gsCat').length===0, pv:!!(G.UI._gsPv&&G.UI._gsPv.raf&&G.UI._gsPv.gun), stats:!!mb.querySelector('.gsStats'), sw:mb.scrollWidth, cw:mb.clientWidth, wide:document.querySelector('#modal .modalBox').classList.contains('wideGs'), ret:!!G.UI._gsReturnToLoadout, foot:document.getElementById('modalFoot').innerText }; })())`));
    chk(tag + ' 枪械改装弹窗：由背包进入、11 分类（六类配件 + 三色技能 + 枪械皮肤 + 连杀技能）、默认瞄准镜、无选择枪械、预览/属性正常、提示返回背包', gs.on && /枪械改装/.test(gs.title) && /背包/.test(gs.sub) && /返回背包/.test(gs.foot) && gs.ret && gs.tabs.join(',') === 'optic,muzzle,barrel,grip,mag,stock,skillB,skillG,skillR,skins,streaks' && gs.active === 'optic' && gs.skinTab && gs.opts >= 10 && gs.noGunSel && gs.pv && gs.stats && gs.wide && gs.sw <= gs.cw + 4, gs);
    await b.shot(DIR + `t146_${tag}_gunsmith.png`);

    // 切到皮肤分类
    await ev(`document.querySelector('.gsSkinTab').click()`); await wait(400);
    const sk = J(await ev(`JSON.stringify((()=>{ const mb=document.getElementById('modalBody'); const cards=[...mb.querySelectorAll('.skCard')]; const free=cards.find(x=>!x.classList.contains('lock')); return { on:document.getElementById('modal').classList.contains('on'), title:document.getElementById('modalTitle').innerText, active:mb.querySelector('.gsSlotTab.on')?.dataset.val, tabs:mb.querySelectorAll('.gsSlotTab').length, cards:cards.length, unlocked:cards.filter(x=>!x.classList.contains('lock')).length, canvases:cards.filter(x=>{const cv=x.querySelector('canvas.skCv'); return cv&&cv.width===48&&cv.height===48;}).length, ops:!!mb.querySelector('.gsSkinOps'), tags:[...mb.querySelectorAll('[data-act="skinTag"]')].map(x=>x.dataset.val), tagCount:mb.querySelectorAll('[data-act="skinTag"]').length, freeId:free?free.dataset.val:null, noFor:!mb.querySelector('[data-act="skinFor"]') && mb.innerText.indexOf('换一把枪')<0, pv:!!(G.UI._gsPv&&G.UI._gsPv.raf), sw:mb.scrollWidth, cw:mb.clientWidth }; })())`));
    chk(tag + ' 皮肤并入改装：第 10 分类（皮肤，第111批后；现共 11 分类）激活、320 款皮肤卡片与缩略图齐全、无「换一把枪」独立入口、预览保持', sk.on && sk.title === gs.title && sk.active === 'skins' && sk.tabs === 11 && sk.cards === 320 && sk.unlocked >= 4 && sk.canvases === 320 && sk.ops && sk.tags.length >= 10 && sk.noFor && sk.pv && sk.sw <= sk.cw + 4, sk);
    await b.shot(DIR + `t146_${tag}_skin.png`);

    // 装备一款已解锁皮肤 → 持久化且留在皮肤分类
    await ev(`document.querySelector('#modalBody .skCard:not(.lock)').click()`); await wait(220);
    const eq = J(await ev(`JSON.stringify((()=>{ const btn=document.querySelector('#modalBody .skCard:not(.lock)'); const card=document.querySelector('#modalBody .skCard[data-val="'+btn.dataset.val+'"]'); const saved=JSON.parse(localStorage.getItem('cod_op_save_v1')||'{}'); return { equipped:G.S.skins.m4a1, expected:btn.dataset.val, onCard:!!card&&card.classList.contains('on'), active:G.UI.gsSlot, title:document.getElementById('modalTitle').innerText, saved:saved.skins&&saved.skins.m4a1, pv:!!(G.UI._gsPv&&G.UI._gsPv.raf) }; })())`));
    chk(tag + ' 点击已解锁皮肤卡片：立即装备并写入存档、弹窗仍在皮肤分类、预览不丢失', eq.equipped && eq.equipped === eq.expected && eq.onCard && eq.active === 'skins' && /枪械改装/.test(eq.title) && eq.saved === eq.equipped && eq.pv, eq);

    // 随机装备 / 恢复原厂 / 标签筛选
    await ev(`document.querySelector('#modalBody [data-act="randomSkin"]').click()`); await wait(180);
    const rnd = J(await ev(`JSON.stringify((()=>{ const sid=G.S.skins.m4a1; return { skin:sid, poolHas:!!sid&&G.GUN_SKINS.some(x=>x.id===sid&&G.skinUnlocked(x.id,G.S)), active:G.UI.gsSlot, saved:JSON.parse(localStorage.getItem('cod_op_save_v1')).skins.m4a1, title:document.getElementById('modalTitle').innerText }; })())`));
    await ev(`document.querySelector('#modalBody [data-act="unequipSkin"]').click()`); await wait(180);
    const uneq = J(await ev(`JSON.stringify((()=>{ const mb=document.getElementById('modalBody'); return { skin:G.S.skins.m4a1||null, active:G.UI.gsSlot, cards:mb.querySelectorAll('.skCard').length, title:document.getElementById('modalTitle').innerText }; })())`));
    await ev(`document.querySelector('#modalBody [data-act="skinTag"][data-val="动态"]').click()`); await wait(180);
    const tagf = J(await ev(`JSON.stringify((()=>{ const mb=document.getElementById('modalBody'); const cards=[...mb.querySelectorAll('.skCard')]; return { active:G.UI.gsSlot, tag:G.UI.skinTag, cards:cards.length, dyn:cards.every(x=>G.GUN_SKIN_MAP[x.dataset.val]&&G.GUN_SKIN_MAP[x.dataset.val].dyn), allDyn:G.GUN_SKINS.filter(x=>x.dyn).length }; })())`));
    chk(tag + ' 皮肤分类内随机装备 / 恢复原厂 / 动态标签筛选均保持同一弹窗且数据正确', rnd.skin && rnd.poolHas && rnd.active === 'skins' && rnd.saved === rnd.skin && !uneq.skin && uneq.active === 'skins' && uneq.cards === 320 && tagf.active === 'skins' && tagf.tag === '动态' && tagf.cards === tagf.allDyn && tagf.dyn, { rnd, uneq, tagf });

    // 切回配件分类并关闭，再点侧栏进入应回到瞄准镜（不记忆上次皮肤标签）；重新进入配件可改
    await ev(`document.querySelector('#modalBody [data-act="gsSlot"][data-val="optic"]').click()`); await wait(200);
    const back = J(await ev(`JSON.stringify((()=>{ const mb=document.getElementById('modalBody'); return { active:G.UI.gsSlot, opts:mb.querySelectorAll('[data-act="gsPick"]').length, pv:!!(G.UI._gsPv&&G.UI._gsPv.raf) }; })())`));
    await ev(`G.UI.closeModal();`); await wait(220);
    const ret = J(await ev(`JSON.stringify((()=>{ const mb=document.getElementById('modalBody'); return { on:document.getElementById('modal').classList.contains('on'), title:document.getElementById('modalTitle').innerText, isBag:mb.querySelectorAll('.wSkinBtn').length>=1 && mb.innerText.indexOf('配装')>=0, retFlag:!!G.UI._gsReturnToLoadout, hasBtn:!!mb.querySelector('.wSkinBtn[data-val="m4a1"]') }; })())`));
    await ev(`document.querySelector('#modalBody .wSkinBtn[data-val="m4a1"]').click()`); await wait(260);
    const reenter = J(await ev(`JSON.stringify((()=>{ const mb=document.getElementById('modalBody'); return { active:mb.querySelector('.gsSlotTab.on')?.dataset.val, title:document.getElementById('modalTitle').innerText, skin:G.S.skins.m4a1||null }; })())`));
    chk(tag + ' 配件分类可正常切回；关闭改装后保留并返回原背包，再点同枪「🔧 改装」默认回到瞄准镜且已装备皮肤仍保留', back.active === 'optic' && back.opts >= 10 && back.pv && ret.on && /背包/.test(ret.title) && ret.isBag && ret.hasBtn && !ret.retFlag && reenter.active === 'optic' && /枪械改装/.test(reenter.title) && !reenter.skin, { back, ret, reenter });

    // 背包每把枪的「🎨 皮肤」按钮直达合并后的皮肤分类（含近战）
    await ev(`G.UI.closeModal(); G.S.unlockAll=true; G.UI.loadoutCat='近战'; G.UI.openLoadout();`); await wait(260);
    const lo1 = J(await ev(`JSON.stringify((()=>{ const mb=document.getElementById('modalBody'); const btn=mb.querySelector('.wSkinBtn[data-val="knife"]'); const len=mb.querySelectorAll('.wSkinBtn').length; const out={ len, hasKnife:!!btn, act:btn?btn.dataset.act:'', text:btn?btn.innerText.trim():'' }; if(btn) btn.click(); return out; })())`));
    await wait(260);
    const melee = J(await ev(`JSON.stringify((()=>{ const mb=document.getElementById('modalBody'); return { on:document.getElementById('modal').classList.contains('on'), title:document.getElementById('modalTitle').innerText, active:mb.querySelector('.gsSlotTab.on')?.dataset.val, tabs:mb.querySelectorAll('.gsSlotTab').length, cards:mb.querySelectorAll('.skCard').length, knifeName:mb.querySelector('.gsHead')?.innerText||'', pv:!!(G.UI._gsPv&&G.UI._gsPv.raf), tip:(mb.querySelector('.gsPvTip')||{}).innerText||'', backText:mb.querySelector('.gsColT')?.innerText||'' }; })())`));
    chk(tag + ' 背包近战「🔧 改装 · 涂装」按钮直达改装皮肤分类；近战武器仅保留皮肤分类、无 3D 预览但有提示', lo1.hasKnife && lo1.act === 'openGunsmith' && /^🔧 改装/.test(lo1.text) && melee.on && /枪械改装/.test(melee.title) && melee.active === 'skins' && melee.tabs === 11 && melee.cards === 320 && /刀|匕首|knife/i.test(melee.knifeName) && !melee.pv && /近战武器暂无 3D 模型预览/.test(melee.tip), { lo1, melee });
    await ev(`G.UI.closeModal();`); await wait(220);
    const mret = J(await ev(`JSON.stringify((()=>{ const mb=document.getElementById('modalBody'); return { on:document.getElementById('modal').classList.contains('on'), title:document.getElementById('modalTitle').innerText, cat:G.UI.loadoutCat, isBag:mb.querySelectorAll('.wSkinBtn').length>=1 && mb.innerText.indexOf('近战')>=0 }; })())`));
    chk(tag + ' 关闭近战武器改装同样返回背包并保留「近战」分类', mret.on && /背包/.test(mret.title) && mret.cat === '近战' && mret.isBag, mret);

    // 手机端也验证电脑提示不影响触屏（有触屏分支）；桌面端验证 PC 提示全部静默
    await ev(`G.UI.closeModal(); G.UI.closeModal && G.UI.closeModal();`); await wait(60);
    if (!cfg.m) {
      const pc = J(await ev(`JSON.stringify((()=>{
        const g=G.Game, S=G.S, log=[]; const old=G.UI.toast; G.UI.toast=(m)=>{ log.push(String(m)); };
        g.startBattle({ mode:'tdm', mapId:'train', diff:0, training:true, ranked:false });
        g.frozenAI=true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false; g.isTouch=false;
        const p=g.player; p.alive=true; p.hp=p.maxHp; p.reloadT=0; p.medT=0;
        const md=(t)=>g.canvas.dispatchEvent(new MouseEvent(t,{button:2,bubbles:true,cancelable:true}));
        const K=(t,code)=>window.dispatchEvent(new KeyboardEvent(t,{code,key:code,bubbles:true,cancelable:true}));
        log.length=0; const ads0=!!p.adsHeld; md('mousedown'); g.mouseRight=true; const ads1=!!p.adsHeld; md('mouseup'); g.mouseRight=false; md('mousedown'); const ads2=!!p.adsHeld; md('mouseup'); g.mouseRight=false;
        const v0=g.toggleView(); const logAfterV=log.length;
        p.lethalCd=0; g.noSkills=false; g.input.grenadeHold=false; K('keydown','KeyG'); const hold=g.input.grenadeHold; g.input.grenadeHold=false; K('keyup','KeyG');
        g.input.sprintLatch=false; g.input.wTapT=performance.now()-50; K('keydown','KeyW'); const sprint=!!g.input.sprintLatch; g.input.sprintLatch=false; K('keyup','KeyW');
        const vz={alive:true,zoomOn:false}; g.toggleVehicleZoom(vz); const vzLog=log.slice(); vz.zoomOn=false;
        const lockLog=log.length;
        // 触屏分支仍保留反馈：临时切 isTouch=true
        g.isTouch=true; g.toggleView(); const touchV=log.slice(log.length-1)[0]||''; g.toggleVehicleZoom(vz); vz.zoomOn=false; const touchVz=log.slice(log.length-1)[0]||'';
        g.isTouch=false;
        G.UI.toast=old; g.quitBattle && g.quitBattle(true);
        return { ads0, ads1, ads2, viewChanged:!!(v0!==undefined), logAfterV, hold, sprint, pcLog:log.slice(0, Math.max(logAfterV, 0)), allLog:log, touchV, touchVz, vzLog, lockLog };
      })())`));
      chk('桌面端游戏内提示静默：鼠标右键开镜/收镜、V 切换视角、G 蓄力、双击 W 奔跑、载具 0.5× 变焦均不再弹 toast（操作逻辑仍生效）',
        pc.ads1 !== pc.ads0 && pc.ads2 !== pc.ads1 && pc.hold === true && pc.sprint === true && pc.logAfterV === 0 && pc.allLog.length === 2 && /切换/.test(pc.touchV) && /变焦/.test(pc.touchVz), pc);
      await wait(100);
    } else {
      const mh = J(await ev(`JSON.stringify((()=>{ const g=G.Game,log=[]; const old=G.UI.toast; G.UI.toast=(m)=>{log.push(String(m));}; g.startBattle({mode:'tdm',mapId:'train',diff:0,training:true,ranked:false}); g.frozenAI=true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false; const p=g.player; p.alive=true; p.hp=p.maxHp; const before=log.length; g.toggleView(); const after=log.slice(before); g.toggleVehicleZoom({alive:true,zoomOn:false}); const after2=log.slice(before); G.UI.toast=old; g.quitBattle&&g.quitBattle(true); return {isTouch:g.isTouch,after,after2};})())`));
      chk('手机端保留触屏操作反馈（切换视角/变焦 toast 仍触发）', mh.isTouch === true && mh.after.length >= 1 && mh.after2.length >= 2, mh);
    }
    chk(tag + ' 全流程无脚本错误', b.errors.length === 0, b.errors.slice(0, 4));
  } catch (e) {
    console.error('TEST EXCEPTION', e && e.stack || e); fail++;
  } finally {
    await b.close();
  }
}

console.log(`\n[v94 修订回归] ${pass} 通过 / ${fail} 失败` + (fails.length ? ' :: ' + fails.join(' | ') : ''));
process.exit(fail ? 1 : 0);
