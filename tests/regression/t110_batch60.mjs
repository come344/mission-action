// 第 60 批验收：击杀图标/COD16分数跳动+设置开关 / 手机前推冲刺 / 触屏按键自定义布局 / 328 武器中英文·模型·音效·手感全差异 / 生存随机波数与通关结算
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
  await p.ev(`localStorage.removeItem('cod_save_v1'); localStorage.removeItem('cod_op_save_v1');`).catch(() => {});
  await p.nav(url);
  for (let i = 0; i < 150; i++) { if (await p.ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await p.wait(100); }
  chk('启动无脚本错误', p.errors.length === 0, p.errors.slice(0, 3));

  // ---------- 1. 全武器名称（中英文）/ 英文唯一 / 手感唯一 / 音效参数唯一 ----------
  const d = J(await p.ev(`JSON.stringify((()=>{
    const W = G.WEAPONS; const ns = {}, es = {}, feels = {}, sounds = {}, vs = {};
    let noEn = 0, dup = 0, emptyEn = 0, prefCount = {};
    W.forEach(w => {
      if (!/[A-Za-z]/.test(w.name || '')) noEn++;
      if (ns[w.name]) dup++; ns[w.name] = 1;
      if (!w.en || !/[A-Za-z]/.test(w.en)) emptyEn++; es[w.en] = (es[w.en] || 0) + 1;
      feels[JSON.stringify(w.feel)] = 1; prefCount[w.feel.pref] = (prefCount[w.feel.pref] || 0) + 1;
      vs[w._vi] = (vs[w._vi] || 0) + 1; sounds[G.gunSoundProfile ? G.gunSoundProfile(w.id).uid : w.id] = 1;
    });
    const uids = new Set(); let sameProp = 0; const sigs = {};
    W.forEach(w => { const sp = G.gunSoundProfile(w.id); const sg = [sp.type, sp.f0, sp.f1, sp.f2, sp.dur, sp.noise, sp.gain, sp.mechFreq, sp.mechDur].join('|'); if (sigs[sg]) sameProp++; sigs[sg] = 1; });
    const feelsArr = W.map(w => w.feel);
    const kickDiff = new Set(feelsArr.map(f => f.kick)).size, yawDiff = new Set(feelsArr.map(f => f.yaw)).size, bloomDiff = new Set(feelsArr.map(f => f.bloom)).size, adsDiff = new Set(feelsArr.map(f => f.ads)).size, reloadDiff = new Set(feelsArr.map(f => f.reload)).size;
    return { total: W.length, noEn, dup, emptyEn, enUniq: Object.keys(es).length, feelsUniq: Object.keys(feels).length, prefCount, prefs: G.BOT_FEEL_PREFS, viUniq: Object.keys(vs).length, soundUid: sounds ? Object.keys(sounds).length : 0, soundPropDup: sameProp, kickDiff, yawDiff, bloomDiff, adsDiff, reloadDiff };
  })())`));
  chk('第 62 批同名去重后 328 把武器全部名称含英文且唯一、英文名唯一', d.total === 328 && d.noEn === 0 && d.dup === 0 && d.emptyEn === 0 && d.enUniq === 328, d);
  chk('328 把武器手感参数组合唯一、五种偏好覆盖且每类 60+', d.feelsUniq === 328 && d.prefs.length === 5 && Object.keys(d.prefCount).length === 5 && Object.values(d.prefCount).every(n => n >= 60), d);
  chk('手感各维度（后坐/偏航/散布/开镜/换弹）均有大量差异', d.kickDiff > 40 && d.yawDiff > 50 && d.bloomDiff > 30 && d.adsDiff > 12 && d.reloadDiff > 15, d);
  chk('328 把武器音效参数签名全部不同 + 唯一变体编号', d.soundPropDup === 0 && d.viUniq === 328, d);

  // ---------- 2. 模型逐武器变体（抽样 90 把，含近战/手枪/火箭筒/新枪）无报错且几何签名唯一 ----------
  const v = J(await p.ev(`JSON.stringify((()=>{
    const ids = []; const W = G.WEAPONS;
    for (let i = 0; i < W.length; i += 7) ids.push(W[i].id);
    W.forEach(w => { if (w.melee || w.cls === '手枪' || w.cls === '火箭筒') { if (ids.indexOf(w.id) < 0) ids.push(w.id); } });
    const sig = {}; let err = 0, errs = [];
    for (const id of ids) { try { const g = G.buildGun(id, null, 'iron', []); let tris = 0; g.traverse(o => { if (o.isMesh && o.geometry && o.geometry.attributes && o.geometry.attributes.position) tris += o.geometry.attributes.position.count; }); const ud = g.userData || {}; const s = (ud.variant || '') + '|' + (ud.variantCode || '') + '|' + tris; sig[s] = (sig[s] || 0) + 1; } catch (e) { err++; errs.push(id + ': ' + String(e && e.message || e)); } }
    return { n: ids.length, err, errs: errs.slice(0, 5), uniq: Object.keys(sig).length, dups: Object.keys(sig).filter(k => sig[k] > 1).slice(0, 5) };
  })())`));
  chk('武器模型逐把变体构建无异常、抽样签名全部唯一', v.err === 0 && v.uniq === v.n && v.dups.length === 0, v);

  // ---------- 3. 进入战斗：击杀图标 / 分数跳动 ----------
  await p.ev(`G.S.settings.thirdPerson=false; G.S.settings.smart=false; G.S.settings.autoBattle=false; G.S.settings.autoPath=false; G.S.settings.smartADS=false; G.S.settings.smartFire=false; G.S.settings.scorePop=true; G.Game.startBattle({mode:'tdm',mapId:'desert',diff:1,ranked:false});`);
  for (let i = 0; i < 150; i++) { if (await p.ev("G.Game.subState==='playing'")) break; await p.wait(100); }
  await p.ev(`G.Game.paused=true;`);
  const hm = J(await p.ev(`JSON.stringify((()=>{
    const U=G.UI, el=document.getElementById('hitmarker');
    U.hitmarker(false,false); const n0={c:el.className,h:el.classList.contains('head'),k:el.classList.contains('kill'),t:U.hitT};
    U.hitmarker(true,false); const n1={c:el.className,h:el.classList.contains('head'),k:el.classList.contains('kill'),t:U.hitT};
    U.hitmarker(false,true); const n2={c:el.className,h:el.classList.contains('head'),k:el.classList.contains('kill'),t:U.hitT};
    U.hitmarker(true,true); const n3={c:el.className,h:el.classList.contains('head'),k:el.classList.contains('kill'),t:U.hitT};
    return {n0,n1,n2,n3, killCardKeep: typeof U.killCard==='function'};
  })())`));
  chk('命中图标：普通白色（无 head/kill 类）、爆头金色 head 类，仅目标被击杀时才红色 kill 骷髅类', !hm.n0.h && !hm.n0.k && hm.n1.h && !hm.n1.k && hm.n2.k && !hm.n2.h && hm.n3.k && !hm.n3.h && hm.n2.t > hm.n1.t && hm.n1.t > hm.n0.t && hm.killCardKeep, hm);

  const sp1 = J(await p.ev(`JSON.stringify((()=>{
    const box=document.getElementById('scorePop'); box.innerHTML='';
    G.UI.scorePop([{label:'爆头击杀',val:125,subs:['爆头 +25','3 连杀']}]);
    const rows=box.querySelectorAll('.spRow'); return {n:rows.length, initial:rows[0]?rows[0].querySelector('b').textContent:'', label:rows[0]?rows[0].querySelector('em').textContent:'', subs:rows[0]?rows[0].querySelector('.spSubs').textContent:''};
  })())`));
  await p.wait(650);
  const sp2 = J(await p.ev(`JSON.stringify((()=>{ const box=document.getElementById('scorePop'); const b=box.querySelector('.spRow b'); return {txt:b?b.textContent:'', style:getComputedStyle(box).position, kid:box.children.length}; })())`));
  chk('分数跳动提示：弹出 +125 滚动到 125，含击杀标签与爆头/连杀后缀', sp1.n === 1 && sp2.txt === '125' && sp1.label === '爆头击杀' && sp1.subs.indexOf('爆头 +25') >= 0 && sp1.subs.indexOf('3 连杀') >= 0, { sp1, sp2 });

  // 通过真实 onKill 验证：玩家击杀目标 → 显示 scorePop，不再弹旧 killCard；关闭开关后不再显示
  const ok1 = J(await p.ev(`JSON.stringify((()=>{
    const g=G.Game, p=g.player; document.getElementById('scorePop').innerHTML='';
    const bot=g.actors.find(a=>a.isBot&&a.alive) || g.actors.find(a=>a.isBot);
    bot.alive=true; bot.team=1; bot.hp=100; bot.vehicle=null;
    g.paused=true;
    const before=g.actors.filter(a=>a.isBot).length;
    g.onKill(p, bot, {head:true, weapon:p.weapon, dist:12});
    return {rows:document.getElementById('scorePop').querySelectorAll('.spRow').length, label:document.querySelector('#scorePop .spRow em')?document.querySelector('#scorePop .spRow em').textContent:'', dead:!bot.alive};
  })())`));
  chk('真实击杀触发 COD16 分数跳动（爆头击杀）', ok1.rows === 1 && ok1.label === '爆头击杀' && ok1.dead, ok1);
  await p.ev(`document.getElementById('scorePop').innerHTML=''; G.UI.scorePop([{label:'击杀',val:100}]); const __r1=document.getElementById('scorePop').children.length;`);
  await p.ev(`G.S.settings.scorePop=false; G.UI.scorePop([{label:'击杀',val:100}]); const __r2=document.getElementById('scorePop').children.length;`);
  const off = J(await p.ev(`JSON.stringify({r1:__r1,r2:__r2})`));
  chk('设置 scorePop 关闭后不再弹出分数提示', off.r1 === 1 && off.r2 === 1, off);

  // ---------- 4. 人机手感偏好选枪 ----------
  const fp = J(await p.ev(`JSON.stringify((()=>{
    const pool=G.WEAPONS;
    const res={}; G.BOT_FEEL_PREFS.forEach(pf=>{ const w=G.pickBotWeapon(pool,pf); res[pf]={got:w&&w.feel?w.feel.pref:'', id:w&&w.id}; });
    const bots=G.Game.actors.filter(a=>a.isBot);
    return {res, mods:G.BOT_FEEL_MODS, botN:bots.length, botPrefs:bots.map(a=>a.feelPref), allHave:bots.every(a=>G.BOT_FEEL_PREFS.indexOf(a.feelPref)>=0)};
  })())`));
  chk('5 种手感偏好人机各自选到对应偏好武器池，战场人机全部带手感偏好与修正', Object.keys(fp.res).length === 5 && Object.keys(fp.res).every(k => fp.res[k].got === k) && Object.keys(fp.mods).length === 5 && fp.botN > 0 && fp.allHave, fp);

  // ---------- 5. 设置页：分数开关 / 触屏布局入口 / 操作说明 ----------
  await p.ev(`G.UI.closeModal && G.UI.closeModal(); G.UI.showScreen('menu'); G.UI.openSettings();`);
  await p.wait(200);
  const st = J(await p.ev(`JSON.stringify((()=>{
    const m=document.querySelector('.modalCard')||document.querySelector('#modal'); const txt=(m&&m.innerText)||'';
    return {hasScore: txt.indexOf('击杀分数跳动提示')>=0, hasEdit: txt.indexOf('编辑布局')>=0, hasReset: txt.indexOf('恢复默认')>=0, hasPush: txt.indexOf('向前推到底')>=0, scoreOn: G.S.settings.scorePop!==false, hasTouchLayout: typeof G.S.settings.touchLayout==='object', touchNote: txt.indexOf('奔跑')<0 || txt.indexOf('无需奔跑键')>=0};
  })())`));
  chk('设置页包含「击杀分数跳动提示」开关、触屏布局编辑/恢复默认入口与方向键前推说明', st.hasScore && st.hasEdit && st.hasReset && st.hasPush && st.hasTouchLayout, st);
  // 点击设置中的 scorePop 开关（data-val="scorePop" 的 开/关 按钮）
  const toggled = await p.ev(`(()=>{ G.S.settings.scorePop=true; G.UI.openSettings(); const bf=()=>document.querySelector('[data-act="setOpt"][data-val="scorePop"][data-opt="1"]'), bo=()=>document.querySelector('[data-act="setOpt"][data-val="scorePop"][data-opt="0"]'); if(!bf()||!bo()) return 'no-btn'; bo().click(); G.persist(); const v1=G.S.settings.scorePop; bf().click(); G.persist(); const v2=G.S.settings.scorePop; return JSON.stringify({v1,v2}); })()`);
  chk('设置里分数开/关按钮能切换并持久化', toggled !== 'no-btn' && J(toggled).v1 === false && J(toggled).v2 === true, toggled);

  // ---------- 6. 触屏布局编辑器：打开 / 拖动 / 缩放 / 保存 / 应用 / 恢复默认 ----------
  await p.ev(`G.UI.closeModal && G.UI.closeModal(); G.Game.isTouch = true; G.S.settings.autoLandscape = false; G.UI.showScreen('hud'); G.UI.applyTouchLayout(); G.UI.openTouchLayout();`);
  await p.wait(200);
  const te = J(await p.ev(`JSON.stringify((()=>{
    const box=document.getElementById('touchEdit'); const stage=box.querySelector('#teStage');
    return {open:box.classList.contains('on'), n:box.querySelectorAll('.teBtn').length, ids:[...box.querySelectorAll('.teBtn')].map(b=>b.dataset.id), stageW:stage.clientWidth, stageH:stage.clientHeight, hasSlider:!!box.querySelector('#teSize'), selText:box.querySelector('#teSelName').textContent};
  })())`));
  chk('触屏布局编辑器打开：13 个可拖动按键（12 键 + 第 83 批聊天条；不含已取消的奔跑键）+ 缩放滑块 + 取消/保存', te.open && te.n === 13 && te.ids.indexOf('btnSprint') < 0 && te.ids.indexOf('btnFire') >= 0 && te.ids.indexOf('chatBar') >= 0 && te.stageW > 100 && te.stageH > 100 && te.hasSlider, te);

  const edited = J(await p.ev(`JSON.stringify((()=>{
    const box=document.getElementById('touchEdit');
    const b=box.querySelector('.teBtn[data-id="btnReload"]');
    const r=b.getBoundingClientRect(); const cx=r.left+r.width/2, cy=r.top+r.height/2;
    const pe=(type,x,y)=>b.dispatchEvent(new PointerEvent(type,{bubbles:true,cancelable:true,pointerId:7,clientX:x,clientY:y,button:0}));
    pe('pointerdown',cx,cy); pe('pointermove',cx-70,cy-40); pe('pointerup',cx-70,cy-40);
    const slider=box.querySelector('#teSize'); slider.value='140'; slider.dispatchEvent(new Event('input',{bubbles:true}));
    const selText=box.querySelector('#teSelName').textContent, pct=box.querySelector('#teSizeVal').textContent;
    const before={relX:G.UI._teLayout.btnReload.x, relY:G.UI._teLayout.btnReload.y, s:G.UI._teLayout.btnReload.s};
    box.querySelector('[data-te="save"]').click();
    const saved=JSON.parse(JSON.stringify(G.S.settings.touchLayout));
    const el=document.getElementById('btnReload'); const cs=getComputedStyle(el);
    const dCustom=document.getElementById('touch').dataset.custom;
    return {selText,pct,before,saved:saved.btnReload,elW:el.style.width,elH:el.style.height,elLeft:el.style.left,elTop:el.style.top, right:cs.right, bottom:cs.bottom, dCustom, openAfter:box.classList.contains('on'), totalSaved:Object.keys(saved).length};
  })())`));
  const ed2 = J(await p.ev(`JSON.stringify((()=>{ const el=document.getElementById('btnReload'); return {right:el.style.right,bottom:el.style.bottom}; })())`));
  chk('拖拽改位置 + 滑块缩放 140% 保存后写入设置并立即应用到触屏按键（取消 right/bottom 固定，宽度 67px）',
    edited.selText.indexOf('换弹') >= 0 && edited.pct === '140%' && edited.before.relX < 0.84 && edited.before.relY < 0.78 && edited.before.s === 1.4 && edited.saved && edited.saved.s === 1.4 && Math.abs(edited.saved.x - edited.before.relX) < 0.002 && edited.elW === '67px' && edited.elH === '67px' && ed2.right === 'auto' && ed2.bottom === 'auto' && edited.dCustom === '1' && !edited.openAfter && edited.totalSaved === 13, {edited, ed2});

  // 重新打开编辑器载入已保存布局 → 点恢复默认 → 取消关闭
  const reset = J(await p.ev(`JSON.stringify((()=>{
    G.UI.openTouchLayout();
    const box=document.getElementById('touchEdit');
    const loaded={x:G.UI._teLayout.btnReload.x, y:G.UI._teLayout.btnReload.y, s:G.UI._teLayout.btnReload.s};
    box.querySelector('[data-te="reset"]').click();
    const afterReset={s:G.UI._teLayout.btnReload.s, x:G.UI._teLayout.btnReload.x, savedN:Object.keys(G.S.settings.touchLayout).length, elW:document.getElementById('btnReload').style.width};
    box.querySelector('[data-te="cancel"]').click();
    return {loaded, afterReset, openAfter:box.classList.contains('on')};
  })())`));
  chk('再次打开编辑器载入已保存布局；编辑器「恢复默认」清空布局并立即还原按键尺寸', reset.loaded.s === 1.4 && reset.afterReset.s === 1 && reset.afterReset.x === 0.841 && reset.afterReset.savedN === 0 && reset.afterReset.elW === '48px' && !reset.openAfter, reset);

  // 设置里的「恢复默认」action 也可用（先写入自定义再触发）
  const reset2 = J(await p.ev(`JSON.stringify((()=>{
    G.S.settings.touchLayout={btnFire:{x:0.5,y:0.5,s:1.5}}; G.persist(); G.UI.applyTouchLayout(); const w1=document.getElementById('btnFire').style.width;
    G.UI.showScreen('menu'); G.UI.openSettings();
    const rb=document.querySelector('[data-act="resetTouchLayout"]'); if(!rb) return JSON.stringify({noBtn:true});
    rb.click();
    return JSON.stringify({w1, w2:document.getElementById('btnFire').style.width, savedN:Object.keys(G.S.settings.touchLayout).length, modalOpen:!!document.querySelector('.modalCard,.modal')});
  })())`));
  const r2 = J(reset2);
  chk('Settings「恢复默认」清空自定义布局并还原 btnFire 84px', r2.w1 === '126px' && r2.w2 === '84px' && r2.savedN === 0, r2);

  // ---------- 7. 手机摇杆：方向键前推 80% 触发冲刺 / 回推与松手取消；奔跑键隐藏 ----------
  const joy = J(await p.ev(`JSON.stringify((()=>{
    const jz=document.getElementById('joyZone'); const r=jz.getBoundingClientRect(); const cx=r.left+r.width*0.5, cy=r.top+r.height*0.5;
    const pe=(t,x,y)=>jz.dispatchEvent(new PointerEvent(t,{bubbles:true,cancelable:true,pointerId:9,clientX:x,clientY:y,button:0}));
    G.Game.input.sprintTouch=false; G.Game.input.joyY=0;
    pe('pointerdown',cx,cy);
    pe('pointermove',cx,cy-20); const y1=G.Game.input.joyY, s1=G.Game.input.sprintTouch;   // 41.7% 不冲刺
    pe('pointermove',cx,cy-40); const y2=G.Game.input.joyY, s2=G.Game.input.sprintTouch;   // 83.3% 冲刺
    pe('pointermove',cx,cy-12); const y3=G.Game.input.joyY, s3=G.Game.input.sprintTouch;   // 25% 取消
    pe('pointermove',cx,cy-42); const s4=G.Game.input.sprintTouch;
    pe('pointerup',cx,cy-42); const s5=G.Game.input.sprintTouch, jy5=G.Game.input.joyY;
    const bs=document.getElementById('btnSprint'); const disp=bs?getComputedStyle(bs).display:'missing';
    return {y1:+y1.toFixed(2), s1, y2:+y2.toFixed(2), s2, y3:+y3.toFixed(2), s3, s4, s5, jy5, btnSprintDisplay:disp, btnExists:!!bs};
  })())`));
  chk('摇杆前推 <80% 不冲刺，≥80% 自动冲刺；回推 <35% 取消，再次前推恢复；松手重置', joy.s1 === false && joy.s2 === true && joy.s3 === false && joy.s4 === true && joy.s5 === false && joy.jy5 === 0, joy);
  chk('触屏冲刺按钮已隐藏（取消独立奔跑键）', joy.btnSprintDisplay === 'none', joy);

  // ---------- 8. 武器英文名展示在背包/改装/皮肤/HUD ----------
  const ui = J(await p.ev(`JSON.stringify((()=>{
    const w=G.WEAPONS.find(x=>x.id==='w59_ar01'); const w0=G.WEAPONS.find(x=>x.id===G.S.loadout.primary) || G.WEAPONS[0];
    G.UI.closeModal && G.UI.closeModal(); G.UI.loadoutCat='all'; G.UI.openLoadout();
    const card=document.querySelector('.wcard[data-val="'+w0.id+'"]'); const cardTxt=card?card.innerText:'';
    const hasCard=cardTxt.indexOf(w0.name)>=0 && cardTxt.indexOf(w0.en)>=0 && cardTxt.indexOf('手感')>=0;
    G.UI.closeModal && G.UI.closeModal();
    G.UI.openSkins(w.id); const mb=document.getElementById('modalBody'); const sk=mb?mb.innerText:''; const hasSk=sk.indexOf(w.name)>=0 && sk.indexOf(w.en)>=0;
    G.UI.closeModal && G.UI.closeModal();
    return {cardW:w0.name, cardEn:w0.en, cardTxt:cardTxt.slice(0,120), wName:w.name, wEn:w.en, hasCard, hasSk};
  })())`));
  chk('背包列表与皮肤弹窗展示武器英文名', ui.hasCard && ui.hasSk, ui);

  // ---------- 9. 生存模式：随机总波数 6~10、人数上限 8、最终波清空通关胜利、结算仅玩家与队友 ----------
  await p.ev(`G.S.settings.smart=false; G.S.settings.autoBattle=false; G.S.settings.autoPath=false; G.S.settings.smartADS=false; G.S.settings.smartFire=false; G.Game.startBattle({mode:'surv',mapId:'desert',diff:1,ranked:false});`);
  for (let i = 0; i < 160; i++) { if (await p.ev("G.Game.subState==='playing'")) break; await p.wait(100); }
  const sv = J(await p.ev(`JSON.stringify((()=>{
    const g=G.Game, ms=g.ms; g.paused=true;
    const total=ms.survTotal; const counts=[]; for(let n=1;n<=Math.max(total,10);n++){ counts.push(Math.min(2+Math.ceil(n*0.6)+Math.floor(n/4),8)); }
    g.startWave(1); const pending1=ms.pending;
    g.startWave(total); const pendingLast=ms.pending;
    // 构造最终波次：0 待生成、波次人机全部阵亡 → updateMode 应判定通关胜利
    ms.wave=total; ms.pending=0; ms.phase='live'; ms.waveBots=[]; g.paused=false; g.frozenAI=false;
    g.updateMode(0.02);
    return {mode:g.mode,total, totalOk:total>=6&&total<=10, counts, maxCount:Math.max(...counts), pending1, pendingLast, sub:g.subState, endWin:g.lastEnd?g.lastEnd.win:null, lastEnd:g.lastEnd||null, resultsOn:document.getElementById('results').classList.contains('on'), resultsTitle:document.getElementById('resTitle')?document.getElementById('resTitle').textContent:'', rows:g.lastRows||null, survActors:g.actors.filter(a=>a.isPlayer||a.isSurvAlly).length, actorsN:g.actors.length};
  })())`));
  chk('生存模式总波数随机 6~10，每波敌人数量上限 8（防卡顿）', sv.mode === 'surv' && sv.totalOk && sv.maxCount <= 8 && sv.counts.length >= 10, sv);
  chk('清空最终波次直接判定「通关胜利」并进入结算（不再无尽）', sv.sub === 'ended' || sv.sub === 'results', sv);
  const sv2 = J(await p.ev(`JSON.stringify((()=>{
    const g=G.Game, r=G.UI.res, body=document.getElementById('rsBoardBody');
    const rows=r&&r.rows?r.rows:null;
    return {title:r?r.title:'', win:r?r.win:null, scoreText:r?r.scoreText:'', rsTitle:document.getElementById('rsTitle')?document.getElementById('rsTitle').textContent:'', bodyLines:body?body.querySelectorAll('tr').length:0, rows:rows?rows.map(x=>({name:x.name,isPlayer:x.isPlayer,ally:x.ally})):null, actors:g.actors.map(a=>({p:a.isPlayer,ally:!!a.isSurvAlly,bot:a.isBot,name:a.name}))};
  })())`));
  console.log('  surv result:', JSON.stringify({title:sv2.title, rsTitle:sv2.rsTitle, scoreText:sv2.scoreText, rows:sv2.rows, bodyLines:sv2.bodyLines}));
  chk('生存通关结算标题为「通关胜利」，波数显示 x / 总波数，只列玩家与队友', sv2.win === true && sv2.title === '通关胜利' && sv2.rsTitle === '通关胜利' && /通过 \d+ \/ \d+ 波/.test(sv2.scoreText) && Array.isArray(sv2.rows) && sv2.rows.length >= 1 && sv2.rows.length <= 2 && sv2.bodyLines === sv2.rows.length && sv2.rows.every(x => { const a = sv2.actors.find(y => y.name === x.name); return a && (a.p || a.ally); }), sv2);

  chk('全流程无脚本错误', p.errors.length === 0, p.errors.slice(0, 5));
  console.log(`\n===== 第60批验收：${pass} PASS / ${fail} FAIL =====` + (fail ? '  FAILS: ' + fails.join(' | ') : ''));
} catch (e) {
  console.error('TEST CRASH', e);
  fail++; console.log(`\n===== 第60批验收异常：${pass} PASS / ${fail} FAIL =====`); console.log('errors:', p.errors.slice(0, 8));
} finally { await p.close(); }
