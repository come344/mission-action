// 第 74 批验收：
// ⑤ 击杀骷髅头移到分数提示上方：右→左滑入、与分数同寿命、最多 3 个（最新在右、最旧先消失），命中标记不再自带骷髅；
// ⑥ 天空云改为不规则蓬松云团（多列起伏 + 亮顶暗底），不再是直边矩形；
// ⑦ 枪械改装面板由纵向长条改为横向长条（左：选枪+属性 / 右：模型预览+配件），模型预览板块保持原样；
// ③+ 人机聊天智能 @玩家**和其他角色名**：按对方行为（击杀/连杀/阵亡/打针/残血/占点/空闲）选语气，敌友频道正确、多语言、限频、不暴露“人机”。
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
  await b.nav(url);
  for (let i = 0; i < 200; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
  chk('启动进入大厅无脚本错误', b.errors.length === 0, b.errors.slice(0, 4));

  // ================= ⑤ 击杀骷髅头 =================
  const sk1 = J(await ev(`JSON.stringify((()=>{
    const g=G.Game;
    g.startBattle({mode:'tdm',mapId:'train',diff:1,ranked:false,training:false});
    g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false; g.frozenAI=true;
    const box=document.getElementById('killSkull');
    const out={ hasBox:!!box, initEmpty:box?box.children.length:null };
    if(!box) return out;
    const cs=getComputedStyle(box); out.display=cs.display; out.dir=cs.flexDirection;
    // 命中（非击杀）不出骷髅
    G.UI.hitmarker(false,false,20,10);
    out.afterHit=box.children.length;
    G.UI.hitmarker(false,true,120,12);
    out.afterKill=box.children.length; out.firstTxt=box.children.length?box.children[0].textContent:null;
    out.firstSvg=box.children.length?!!box.children[0].querySelector('svg path'):false;   // 第 82 批：实体头骨 SVG（不再用 ☠ 字符）
    // 连续 4 次击杀 => 最多 3 个，且最新在最右
    G.UI.hitmarker(false,true,120,12); G.UI.hitmarker(false,true,120,18); G.UI.hitmarker(true,true,150,30);
    out.after4=box.children.length;
    out.lastIsNewest=box.children[box.children.length-1].className.indexOf('hs')>=0;   // 最后一个是爆头（最新）
    out.order=[...box.children].map(x=>x.className);
    // 伪元素骷髅已移除
    const hm=document.getElementById('hitmarker');
    out.afterContent=getComputedStyle(hm,'::after').content;
    out.hmKill=!!hm; 
    return out;
  })())`));
  chk('#killSkull 骷髅堆叠容器存在且水平排列（位于分数提示上方）', sk1.hasBox && sk1.initEmpty === 0 && sk1.display !== 'none' && sk1.dir === 'row', sk1);
  chk('普通命中不出骷髅；击杀瞬间出现 1 个头骨图标（第 82 批：实体头骨 SVG，无交叉骨）', sk1.afterHit === 0 && sk1.afterKill === 1 && sk1.firstSvg === true && !/☠/.test(sk1.firstTxt || ''), sk1);
  chk('连续击杀最多堆叠 3 个，最新一个在最右（旧的被往前推），爆头骷髅带高亮样式', sk1.after4 === 3 && sk1.lastIsNewest === true, { n: sk1.after4, order: sk1.order });
  chk('命中标记 #hitmarker 不再自带骷髅伪元素（骷髅只出现在分数上方）', !/☠/.test(String(sk1.afterContent || '')), sk1.afterContent);
  // 与分数同寿命：约 2.6 秒后自动消失（无头低帧下计时器可能延后 → 轮询采样最多 6 秒）
  let sk2 = { n: -1 };
  for (let i = 0; i < 60; i++) { await wait(100); sk2 = J(await ev(`JSON.stringify({ n: document.getElementById('killSkull').children.length })`)); if (sk2.n === 0) break; }
  chk('骷髅与分数提示同样存在时间后自动消失（2.6 秒后清空）', sk2.n === 0, sk2);

  // ================= ⑥ 云层不规则（第 83 批：改 2D 云片 Sprite，云贴图轮廓不规则） =================
  const cl = J(await ev(`JSON.stringify((()=>{
    // 云贴图轮廓不规则：把云贴图 alpha 逐列统计高度，确认轮廓有多种高度、不是矩形
    // 第 104 批：大厅背景改为室内训练场后不再预生成晴/阴云贴图；测试显式触发两张云贴图，避免依赖旧大厅背景
    G.skyCloudTexture(false); G.skyCloudTexture(true);
    const texProf = (key) => {
      const t = G._cloudTexCache && G._cloudTexCache[key]; if (!t) return null;
      const c = t.image.getContext('2d'), W = t.image.width, H = t.image.height, d = c.getImageData(0, 0, W, H).data;
      const col = []; let px = 0;
      for (let x = 0; x < W; x++) { let h = 0; for (let y = 0; y < H; y++) { if (d[(y * W + x) * 4 + 3] > 40) h++; } col.push(h); if (h > 0) px++; }
      const nz = col.filter(v => v > 0); const uniq = new Set(nz);
      let steps = 0; for (let i = 1; i < col.length; i++) if (Math.abs(col[i] - col[i - 1]) >= 2) steps++;
      return { W, H, px, uniq: uniq.size, maxH: Math.max(...nz), minH: Math.min(...nz), steps };
    };
    // 地图 2D 云片：buildMap 返回 clouds（Group of Sprite）
    const mapClouds = (id) => {
      const m = G.MAPS.find(x => x.id === id); if (!m) return null;
      const r = G.buildMap(id);
      const g = r.clouds || (r.group && r.group.children.find(c => c.isGroup && c.children.some(o => o.isSprite)));
      if (!g) return { none: true };
      const sp = g.children.filter(o => o.isSprite);
      return { n: sp.length, shared: sp.every(o => o.material && o.material.map && o.material.transparent), w: sp[0] ? Math.round(sp[0].scale.x) : 0, rot: new Set(sp.map(o => o.material.rotation.toFixed(3))).size };
    };
    return { white: texProf('white'), dark: texProf('dark'), island: mapClouds('island'), night: mapClouds('night'), overcast: mapClouds('snow') };
  })())`));
  const okTex = o => o && o.px >= o.W * 0.35 && o.uniq >= 5 && o.maxH > o.minH + 5 && o.steps >= 8;
  chk('2D 云贴图非矩形：轮廓高度多种、逐列高度起伏明显（white/dark）', okTex(cl.white) && okTex(cl.dark), { w: cl.white, d: cl.dark });
  chk('白天地图为 2D 云片 Sprite 群（≥4 片、共享透明贴图、各自旋转角度不同）', cl.island && cl.island.n >= 4 && cl.island.shared && cl.island.rot >= 3, cl.island);
  chk('夜晚地图无云（不生成云片）', cl.night && (cl.night.none || cl.night.n === 0), cl.night);

  // ================= ⑦ 改枪面板横向 =================
  const gs = J(await ev(`JSON.stringify((()=>{
    G.UI.openGunsmith ? G.UI.openGunsmith() : null;
    const box=document.querySelector('#modal .modalBox');
    const wrap=document.querySelector('#modalBody .gsWrapH');
    const L=document.querySelector('#modalBody .gsColL'), R=document.querySelector('#modalBody .gsColR');
    const pv=document.getElementById('gsPvWrap'), cv=document.getElementById('gsPv');
    const out={ open:!!wrap, wideGs: !!(box&&box.classList.contains('wideGs')), cols: wrap?getComputedStyle(wrap).gridTemplateColumns:null };
    if(wrap&&L&&R){
      const a=L.getBoundingClientRect(), c=R.getBoundingClientRect();
      out.lr={ lx:Math.round(a.left), rx:Math.round(c.left), lt:Math.round(a.top), rt:Math.round(c.top), lw:Math.round(a.width), rw:Math.round(c.width) };
      out.sideBySide = c.left > a.left + 100 && Math.abs(c.top-a.top) < 40;
    }
    out.pvInR = !!(R&&pv&&R.contains(pv));
    out.pvSize = pv?{ w:Math.round(pv.getBoundingClientRect().width), h:Math.round(pv.getBoundingClientRect().height) }:null;
    out.pvCanvas = !!(cv&&cv.width===640&&cv.height===340);
    out.pvOps = !!(pv&&pv.querySelector('.gsPvOps'));
    out.tabsInL = !!(L&&L.querySelector('.gsSlotTabs')&&L.querySelectorAll('[data-act="gsSlot"]').length===10);
    out.statsInL = !!(L&&L.querySelector('.gsStats'));
    out.optsInL = !!(L&&L.querySelector('.gsOptList')&&L.querySelectorAll('[data-act="gsPick"]').length>=5);
    out.noChips = !document.querySelector('#modalBody .gsChips') && !document.querySelector('#modalBody .gsArrow');
    out.noGunSel = !document.querySelector('#modalBody [data-act="gsGun"]') && !document.querySelector('#modalBody [data-act="gsCat"]') && document.getElementById('modalBody').innerText.indexOf('选择枪械')<0;
    out.panelH = box?Math.round(box.getBoundingClientRect().height):null;
    out.panelW = box?Math.round(box.getBoundingClientRect().width):null;
    G.UI.closeModal();
    // 关闭后再开别的弹窗不应残留宽体
    G.UI.openModal('测试','', '<div>x</div>',[{label:'关闭',fn:()=>G.UI.closeModal()}]);
    out.leak = !!document.querySelector('#modal .modalBox.wideGs');
    G.UI.closeModal();
    return out;
  })())`));
  chk('改枪面板保持横向长条：宽体弹窗 + 左右两栏网格（第 91 批：左 配件类型+列表 / 右 预览+信息）', gs.open && gs.wideGs && gs.sideBySide && gs.cols && gs.cols.split(' ').length === 2, gs);
  chk('左栏为配件类型标签 + 点开后的配件列表 + 属性对比；已删除选择枪械与旧横向配件条', gs.tabsInL && gs.statsInL && gs.optsInL && gs.noChips && gs.noGunSel, gs);
  chk('枪械模型预览板块保持原样（仍在右栏、画布 640×340、旋转按钮齐全、尺寸正常）', gs.pvInR && gs.pvCanvas && gs.pvOps && gs.pvSize && gs.pvSize.w > 260 && gs.pvSize.h > 120, gs.pvSize);
  chk('改枪面板整体为横向宽版（宽度 ≥900 且宽 > 高），关闭后宽体样式不残留到其他弹窗', gs.panelW >= 900 && gs.panelW > gs.panelH && gs.leak === false, { w: gs.panelW, h: gs.panelH, leak: gs.leak });

  // ================= ③+ 人机 @玩家 与 @其他角色 =================
  const bm = J(await ev(`JSON.stringify((()=>{
    const g=G.Game, p=g.player; g.frozenAI=true; g.mode='war'; g.time=8000; g.ffa=false;
    p.alive=true; p.name='阿虎'; p.team=0; p.hp=p.maxHp; p.medT=0; p.pos.set(0,0,0);
    const bots=g.actors.filter(a=>a&&a.isBot&&a.name);
    const ally=bots.find(a=>a.team===0)||bots[0];
    const foe=bots.find(a=>a.team!==0)||bots[1];
    const mate2=bots.find(a=>a.team===ally.team&&a!==ally)||ally;
    const foe2=bots.find(a=>a.team!==ally.team&&a!==foe)||foe;
    const nm=a=>String(a.name||'').replace(/^@+/,'').trim();
    const clr=()=>{ for(const a of bots){ a._botKillT=null; a._botDeathT=null; a._botVictim=null; a._botVictimT=null; a._botBy=null; a._botByT=null; a._botMedT=null; a._botMT=null; a.streak=0; a.medT=0; a.alive=true; a.hp=a.maxHp; a.lang='zh'; }
      g._bMTimes=[]; g._bMLastT=-99; g._bMentionUsed=new Set(); g._bMentionLog=[]; g.mode='war'; };
    const tryBM=(actor,setup,ch,lang)=>{ let r=null; const c=ch||(actor.team===p.team?'team':'all'); for(let i=0;i<24;i++){ clr(); if(setup) setup(); g._bMTimes=[]; g._bMLastT=-99; r=g.buildBotMention(actor,'kill','kill',c,lang||'zh',actor.team===p.team); if(r) break; } return r; };
    // 隔离：把与目标无关的角色挪到远处并标记为刚被 @ 过，确保断言只验证目标角色的行为
    const iso=(keep)=>{ for(const a of bots){ if(a===keep) continue; a.pos.set(-88,0,-88); a._botMT=g.time; } };
    const out={ names:{ ally:nm(ally), foe:nm(foe) } };
    // A 队友击杀 → 队友夸 @击杀者（团队频道）
    out.killA=tryBM(ally,()=>{ iso(mate2); mate2._botKillT=g.time-1; },'team');
    out.killA_target=nm(mate2);
    // B 敌方击杀 → 敌人 @被击杀的对手（敌人视角的敌方角色 = 我方队友）
    out.killF=tryBM(foe,()=>{ iso(ally); ally._botKillT=g.time-1; },'all');
    // C 连杀（4 连）
    out.streakA=tryBM(ally,()=>{ iso(mate2); mate2._botKillT=g.time-1; mate2.streak=4; },'team');
    // D 阵亡：队友 @他倒了 / 敌人 @对手倒了
    out.diedA=tryBM(ally,()=>{ iso(mate2); mate2._botDeathT=g.time-1; mate2.alive=false; },'team');
    out.diedF=tryBM(foe,()=>{ iso(ally); ally._botDeathT=g.time-1; ally.alive=false; },'all');
    // E 打针
    out.medA=tryBM(ally,()=>{ iso(mate2); mate2._botMedT=g.time-1; },'team');
    // F 残血敌人（敌人视角的对手 = 我方队友）
    out.lowF=tryBM(foe,()=>{ iso(ally); ally.hp=ally.maxHp*0.25; },'all');
    // G 占点
    if(g.map&&g.map.zones&&g.map.zones.length){
      const z=g.map.zones[0];
      out.objA=tryBM(ally,()=>{ iso(mate2); g.mode='dom'; mate2.pos.set(z.x,0,z.z); },'team');
      g.mode='war';
    }
    // H 空闲搭话（无行为时也可能 @ 队友闲聊）
    let idle=null; for(let i=0;i<30;i++){ clr(); const r=g.buildBotMention(ally,'idle','idle','team','zh',true); if(r){ idle=r; break; } } out.idle=idle;
    // I 多语言
    const langs={}; for(const L of ['en','es','ja','ru','py']){ const r=tryBM(foe,()=>{ iso(ally); ally._botKillT=g.time-1; ally.lang=L; },'all',L); langs[L]=r; } ally.lang='zh';
    out.langs=langs;
    // J 限频：刚 @ 过后 7 秒内不再 @
    const first=tryBM(ally,()=>{ iso(mate2); mate2._botKillT=g.time-1; },'team');
    let blocked=true; for(let i=0;i<8;i++){ mate2._botMT=null; g.time=(first&&g._bMLastT?g._bMLastT:g.time)+1.5; if(g.buildBotMention(ally,'kill','kill','team','zh',true)) blocked=false; }
    out.rate={ first:!!first, blocked };
    // K 提到敌人必须走【全部】频道
    const fch=tryBM(ally,()=>{ iso(foe2); foe2._botKillT=g.time-1; },'team'); out.enemyForceAll = fch ? fch.channel==='all' : null;
    // L 文案里 @ 的名字与目标一致，且不含“人机”、不出现 @@
    const all=[out.killA,out.killF,out.streakA,out.diedA,out.diedF,out.medA,out.lowF,out.objA,out.idle].concat(Object.values(langs)).filter(Boolean);
    out.anyRenji=/人机/.test(JSON.stringify(all));
    out.dblAt=all.some(x=>x.text.indexOf('@@')>=0);
    out.nameOk=!!(out.killA && out.killA.text.indexOf('@'+out.killA_target)>=0);
    out.logCount=(g._bMentionLog||[]).length; out.sample=all.slice(0,4).map(x=>({tag:x.tag,txt:x.text,ch:x.channel}));
    return out;
  })())`));
  chk('队友击杀后：队友 @该角色名 夸赞（bKillA，团队频道，名字与目标一致）', bm.killA && bm.killA.tag === 'bKillA' && bm.nameOk && bm.killA.channel === 'team', bm.killA);
  chk('敌人击杀后：敌方 @该角色名 回怼（bKillF，走【全部】）', bm.killF && bm.killF.tag === 'bKillF' && bm.killF.channel === 'all', bm.killF);
  chk('连杀（4 连）：队友用连杀台词 @该角色名 并带数字', bm.streakA && bm.streakA.tag === 'bStreakA' && /4/.test(bm.streakA.text), bm.streakA);
  chk('阵亡行为：队友 @他“倒了”（bDiedA）、敌人 @他嘲讽（bDiedF）', bm.diedA && bm.diedA.tag === 'bDiedA' && bm.diedF && bm.diedF.tag === 'bDiedF', { a: bm.diedA, f: bm.diedF });
  chk('打针行为：队友 @该角色名 掩护打针（bMedA）', bm.medA && bm.medA.tag === 'bMedA', bm.medA);
  chk('残血敌人：敌方 @该角色名 催队友压上（bLowF）', bm.lowF && bm.lowF.tag === 'bLowF', bm.lowF);
  if (bm.objA) chk('占点行为：队友 @该角色名 帮忙架枪（bObjA）', bm.objA.tag === 'bObjA', bm.objA);
  chk('空闲时也会 @队友 搭话（bIdleA/bIdleF，不刷屏）', bm.idle && /^bIdle[AF]$/.test(bm.idle.tag), bm.idle);
  chk('多语言 @角色名：en / es / ja / ru / 拼音(zh) 都生效并保留 @名字', ['en','es','ja','ru','py'].every(L => { const m = bm.langs[L]; return m && m.text.indexOf('@') === 0 && !m.text.includes('@@'); }), bm.langs);
  chk('@角色 限频：刚 @ 过后 7 秒内不再 @（防刷屏）', bm.rate.first === true && bm.rate.blocked === true, bm.rate);
  chk('@敌方角色时强制走【全部】频道（团队频道不外泄）', bm.enemyForceAll === true, bm.enemyForceAll);
  chk('所有 @ 台词不含“人机”字样、不出现 @@、且写入记录', bm.anyRenji === false && bm.dblAt === false && bm.logCount >= 1, { renji: bm.anyRenji, dbl: bm.dblAt, n: bm.logCount, sample: bm.sample });

  // 集成：botEvent 输出带 @角色名 的台词并进入聊天框
  const integ = J(await ev(`JSON.stringify((()=>{
    const g=G.Game, p=g.player; g.frozenAI=true; g.mode='war'; g.time=9000; g.ffa=false;
    const bots=g.actors.filter(a=>a&&a.isBot&&a.name);
    const ally=bots.find(a=>a.team===0)||bots[0];
    const mate2=bots.find(a=>a.team===ally.team&&a!==ally)||ally;
    for(const a of bots){ a._botKillT=null; a._botDeathT=null; a._botMedT=null; a._botMT=null; a.streak=0; a.medT=0; a.alive=true; a.hp=a.maxHp; }
    mate2._botKillT=g.time-1;
    const pushes=[]; const orig=G.UI.chatPush; G.UI.chatPush=function(n,t,side,lang,ch){ pushes.push({n,t,ch}); return orig.call(G.UI,n,t,side,lang,ch); };
    let hit=null;
    try{
      for(let i=0;i<40 && !hit;i++){
        g._chatTimes=[]; g._chatLastT=-99; g._chatReserve=new Map(); g._recentChatters=[];
        g._bMTimes=[]; g._bMLastT=-99; g._bMentionUsed=new Set(); g._mentionTimes=[]; g._mentionLastT=-99;
        mate2._botMT=null; mate2._botKillT=g.time-1; ally.lang='zh';
        g.botEvent(ally,'idle','team');
        const m=(g._bMentionLog||[]).slice(-1)[0];
        if(m && m.time===g.time) hit=m;
      }
    } finally { G.UI.chatPush=orig; }
    return { hit, pushes:pushes.filter(x=>String(x.t).indexOf('@')===0).slice(0,4) };
  })())`));
  chk('botEvent 集成：聊天框实际收到带 @角色名 的台词（按对方击杀行为）', !!integ.hit && integ.pushes.length >= 1 && String(integ.pushes[0].t).indexOf('@') === 0, integ);

  // 回归：@玩家 仍然工作（本轮改动未破坏）
  const pm = J(await ev(`JSON.stringify((()=>{
    const g=G.Game, p=g.player; p.name='阿虎'; p.alive=true; p.hp=p.maxHp; p.medT=0; p.streak=0; p.team=0;
    g.frozenAI=true; g.mode='war'; g.time=12000;
    const bots=g.actors.filter(a=>a&&a.isBot);
    const ally=bots.find(a=>a.team===0)||bots[0];
    for(const a of bots){ a._botKillT=null; a._botDeathT=null; a._botMedT=null; a._botMT=null; a.streak=0; a.medT=0; a.alive=true; }
    let r=null;
    for(let i=0;i<20;i++){ g._mentionTimes=[]; g._mentionLastT=-99; ally._mentionT=null; g._lastMention=null; g._pKillT=g.time-1; g._pKillBurst=1; g._pDeathT=-99; p.streak=2; g.pMatch.kills=3;
      const lm=g.buildPlayerMention(ally,'kill','kill','all','zh',true); if(lm){ r=lm; break; } }
    return { r, ok: !!(r && r.text.indexOf('@阿虎')>=0 && r.tag==='pKillAlly') };
  })())`));
  chk('回归：@玩家名 的智能台词仍正常（pKillAlly @阿虎）', pm.ok === true, pm.r);

  // 截图：改枪面板 + 天空云
  const shot = async (file, fn) => { await ev(fn); await wait(700); await b.shot(DIR + file); };
  await ev(`(()=>{ G.UI.closeModal && G.UI.closeModal(); })()`);
  await shot('t124_gunsmith.png', `(()=>{ const g=G.Game; if(g.state==='battle'){ g.endBattle && g.endBattle(); } G.UI.openGunsmith(); })()`);
  await shot('t124_sky_cloud.png', `(()=>{ const g=G.Game; G.UI.closeModal(); g.startBattle({mode:'tdm',mapId:'train',diff:1,ranked:false,training:false}); g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false; g.frozenAI=true; const p=g.player; let q={x:0,z:0}; try{q=g.map.nav.nearestOpen(0,0,6)||q;}catch(e){} p.pos.set(q.x,0,q.z); p.yaw=2.2; p.pitch=0.42; p.hp=p.maxHp; })()`);
  chk('第 74 批验收截图已生成（改枪横向面板 / 天空云）且无脚本错误', b.errors.length === 0, b.errors.slice(0, 4));

  console.log('\\n==== 第 74 批专项结果: ' + pass + ' PASS / ' + fail + ' FAIL ====' + (fail ? '  FAILS: ' + fails.join(' | ') : ''));
  process.exitCode = fail ? 1 : 0;
} catch (e) {
  console.log('TEST RUN ERROR', e && e.stack || e);
  process.exitCode = 2;
} finally {
  await b.close();
}
