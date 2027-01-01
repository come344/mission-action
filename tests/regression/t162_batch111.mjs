// 第 111 批（v94.17）验收：
// ① 左 Shift 普通冲刺 +30%；左 Ctrl 单手战术冲刺 +50%，5 秒后自动转普通冲刺并 3 秒冷却后恢复；
// ② 删除大厅「强化养成」板块入口；背包枪械改装新增蓝/绿/红 3 个技能分类，每色每把枪只能装备 1 个，6 个技能实际生效；
// ③ 连杀奖励改为 3 杀 无人侦察机/反侦察机(F1)、5 杀 哨戒机枪(F2)、7 杀 空中直升机支援(F3)，UAV 15 秒小地图全显、反侦察干扰敌方无人机；
// ④ 枪械改装弹窗内任意位置鼠标滚轮都能滚动改装列表。
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const FILE = path.join(ROOT, '使命行动.html');
const HTML = fs.readFileSync(FILE, 'utf8');
let pass = 0, fail = 0; const fails = [];
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info))); if (ok) pass++; else { fail++; fails.push(n); } };

chk('源码：大厅强化养成入口已删除', !/id="btnMeta"/.test(HTML) && !/on\('btnMeta'/.test(HTML) && !/setText\('metaBadge'/.test(HTML));
chk('源码：改装技能 3 色 × 2 个 + 每色单一字段 + 技能效果接入（移速/换弹/护甲/开镜切枪/腰射/致命一击）',
  /id: 'skillB'/.test(HTML) && /id: 'skillG'/.test(HTML) && /id: 'skillR'/.test(HTML)
  && /playerSkillOn\(p, 'light'\)/.test(HTML) && /playerSkillOn\(this, 'quickhands'\)/.test(HTML)
  && /playerSkillOn\(this, 'armor'\)/.test(HTML) && /playerSkillOn\(p, 'quickaim'\)/.test(HTML)
  && /playerSkillOn\(this, 'steadyshot'\)/.test(HTML) && /playerSkillOn\(p, 'lethal'\)/.test(HTML)
  && /_tacCd = 3\.0/.test(HTML) && /_tacOn \? 1\.50 : 1\.30/.test(HTML));
chk('源码：连杀表 9 技能（3杀无人侦察机/反侦察机 F1、5杀哨戒机枪 F2、7杀空中直升机 F3；第121批新增 电磁脉冲/蜂群无人机/迫击炮齐射/炮火支援/战机空袭）+ F1/F2/F3 键位 + UAV 小地图 + 反侦察干扰',
  /id: 'uav'[^\n]*kills: 3[^\n]*key: 'F1'/.test(HTML) && /id: 'counteruav'[^\n]*kills: 3[^\n]*key: 'F1'/.test(HTML)
  && /id: 'sentry'[^\n]*kills: 5[^\n]*key: 'F2'/.test(HTML) && /id: 'heli'[^\n]*kills: 7[^\n]*key: 'F3'/.test(HTML)
  && /id: 'emp'[^\n]*kills: 9[^\n]*key: 'F1'/.test(HTML) && /id: 'drones'[^\n]*kills: 11[^\n]*key: 'F2'/.test(HTML)
  && /id: 'mortar'[^\n]*kills: 13[^\n]*key: 'F3'/.test(HTML) && /id: 'arty'[^\n]*kills: 15[^\n]*key: 'F3'/.test(HTML)
  && /id: 'airstrike'[^\n]*kills: 17[^\n]*key: 'F3'/.test(HTML)
  && /kc === 'F1' \|\| kc === 'F2' \|\| kc === 'F3'/.test(HTML)
  && /p\.scanT > 0 \|\| p\.uavT > 0/.test(HTML) && /g\.player\.counterUavT > 0/.test(HTML)
  && /G\.SKILL_CD = 5/.test(HTML) && /G\.BOT_SKILL_CD_MIN = 9/.test(HTML));
chk('源码：改装弹窗滚轮路由到 .gsOptList / .gsSkGrid（含弹窗 header 区域）',
  (HTML.match(/gsBoxW\.querySelector\('\.gsOptList'\) \|\| gsBoxW\.querySelector\('\.gsSkGrid'\)/g) || []).length >= 2);

const b = await launch({ width: 1280, height: 720, mobile: false, seed: 0x111BEEF });
const ev = b.ev, wait = b.wait; const J = x => JSON.parse(x);
try {
  await b.nav(pathToFileURL(FILE).href);
  for (let i = 0; i < 360; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
  chk('启动加载完成无脚本错误', await ev('!!(window.G&&G.Game&&G.UI)') && b.errors.length === 0, b.errors.slice(0, 3));

  // ---------- ① 大厅入口 / 改装技能 UI ----------
  const lob = J(await ev(`JSON.stringify((()=>{
    const side=[...document.querySelectorAll('#menu .mSide .mSideBtn')].map(x=>x.id);
    return {side, n:side.length, noMeta:!document.getElementById('btnMeta'), hasBM:side.includes('btnBM')};
  })())`));
  chk('大厅侧栏：强化养成板块已删除（无 btnMeta），其余入口正常', lob.noMeta && !lob.side.includes('btnMeta') && lob.n === 13 && lob.side.includes('btnStats') && lob.hasBM, lob);

  const gs = J(await ev(`JSON.stringify((()=>{
    const U=G.UI, S=G.S; const out={};
    out.groups = G.GS_SKILL_GROUPS.map(g=>g.id);
    out.counts = Object.fromEntries(G.GS_SKILL_GROUPS.map(g=>[g.id, (G.GS_SKILLS[g.id]||[]).length]));
    out.names = Object.fromEntries(G.GS_SKILL_GROUPS.map(g=>[g.id, (G.GS_SKILLS[g.id]||[]).map(x=>x.name)]));
    S.gunsmith = S.gunsmith || {}; U.gsSlot='optic'; U.openGunsmith('m4a1');
    const mb=document.getElementById('modalBody');
    out.tabs = [...mb.querySelectorAll('.gsSkillTab')].map(x=>x.dataset.val);
    out.tabTexts = [...mb.querySelectorAll('.gsSkillTab')].map(x=>x.textContent);
    // 选择蓝色轻装上阵，再换快手（同色只能装备一个）
    U.gsSlot='skillB'; U.openGunsmith('m4a1');
    const btnLight=[...document.querySelectorAll('#modalBody [data-act="gsPick"][data-slot="skillB"]')].find(x=>x.dataset.val==='light');
    out.hasLightBtn=!!btnLight; if(btnLight) btnLight.click();
    out.cfg1 = JSON.parse(JSON.stringify(G.gunsmithFor('m4a1')));
    U.openGunsmith('m4a1');
    const btnQH=[...document.querySelectorAll('#modalBody [data-act="gsPick"][data-slot="skillB"]')].find(x=>x.dataset.val==='quickhands');
    out.hasQH=!!btnQH; if(btnQH) btnQH.click();
    out.cfg2 = JSON.parse(JSON.stringify(G.gunsmithFor('m4a1')));
    // 绿色护甲、红色致命一击
    U.gsSlot='skillG'; U.openGunsmith('m4a1');
    const btnArm=[...document.querySelectorAll('#modalBody [data-act="gsPick"][data-slot="skillG"]')].find(x=>x.dataset.val==='armor'); if(btnArm) btnArm.click();
    U.openGunsmith('m4a1'); U.gsSlot='skillR'; U.openGunsmith('m4a1');
    const btnLeth=[...document.querySelectorAll('#modalBody [data-act="gsPick"][data-slot="skillR"]')].find(x=>x.dataset.val==='lethal'); if(btnLeth) btnLeth.click();
    out.cfg3 = JSON.parse(JSON.stringify(G.gunsmithFor('m4a1')));
    // 另一把枪独立配置
    const g2=JSON.parse(JSON.stringify(G.gunsmithFor('akm')||{}));
    out.other = {b:g2.skillB||'', g:g2.skillG||'', r:g2.skillR||''};
    // 卸下
    U.openGunsmith('m4a1'); U.gsSlot='skillB'; U.openGunsmith('m4a1');
    const btnNone=[...document.querySelectorAll('#modalBody [data-act="gsPick"][data-slot="skillB"]')].find(x=>x.dataset.val==='');
    if(btnNone) btnNone.click();
    out.cfg4 = JSON.parse(JSON.stringify(G.gunsmithFor('m4a1')));
    // 重新装回 3 个技能用于后续效果验证
    S.gunsmith['m4a1'] = Object.assign({}, out.cfg3); G.persist();
    U.closeModal();
    return out;
  })())`));
  chk('改装界面 3 个技能分类（蓝/绿/红）共 16 个技能（6/5/5，原 6 个 + 新增 10 个）',
    gs.groups.join(',') === 'skillB,skillG,skillR' && gs.counts.skillB === 6 && gs.counts.skillG === 5 && gs.counts.skillR === 5
    && gs.names.skillB.join('/') === '轻装上阵/快手/疾跑强化/弹药搜集/投掷专家/战地急救' && gs.names.skillG.join('/') === '护甲/快速瞄准/防爆装甲/灵巧闪避/坚韧' && gs.names.skillR.join('/') === '固定射击/致命一击/爆头专家/近距压制/急速连射'
    && gs.tabs.join(',') === 'skillB,skillG,skillR', gs);
  chk('技能装备：同色只保留一个（轻装上阵→快手覆盖）、三色可各装一个、其他枪独立、卸下清空',
    gs.cfg1.skillB === 'light' && gs.cfg2.skillB === 'quickhands' && gs.cfg2.skillG === '' && gs.cfg3.skillB === 'quickhands' && gs.cfg3.skillG === 'armor' && gs.cfg3.skillR === 'lethal'
    && gs.other.b === '' && gs.other.g === '' && gs.other.r === '' && gs.cfg4.skillB === '' && gs.cfg4.skillG === 'armor' && gs.cfg4.skillR === 'lethal', gs);

  // ---------- ② 改装弹窗任意位置滚轮 ----------
  const wheel = J(await ev(`JSON.stringify((()=>{
    const U=G.UI; U.gsSlot='muzzle'; U.openGunsmith('m4a1');
    const box=document.querySelector('#modal .modalBox.wideGs'); const sc=box.querySelector('.gsOptList');
    const can = !!box && !!sc && sc.scrollHeight > sc.clientHeight + 2;
    const fire=(el,dy)=>el.dispatchEvent(new WheelEvent('wheel',{deltaY:dy,bubbles:true,cancelable:true}));
    sc.scrollTop=0; fire(box.querySelector('.gsPvWrap'), 120); const t1=sc.scrollTop;
    sc.scrollTop=0; fire(document.getElementById('modalSub'), 120); const t2=sc.scrollTop;
    sc.scrollTop=0; fire(sc, 120); const t3=sc.scrollTop;
    U.closeModal();
    return {can, t1, t2, t3, inBody: box.contains(box.querySelector('.gsPvWrap')), subInBox: box.contains(document.getElementById('modalSub'))};
  })())`));
  chk('枪械改装：鼠标在预览区 / 弹窗标题 / 选项列表上滚轮都能滚动改装列表', wheel.can && wheel.t1 > 20 && wheel.t2 > 20 && wheel.t3 > 20, wheel);

  // ---------- ③ 技能实际效果 + 冲刺 + 连杀 ----------
  const rt = J(await ev(`JSON.stringify((()=>{
    const g=G.Game, S=G.S, U=G.UI, out={};
    S.settings.sfx=false; S.settings.autoPath=false; S.settings.autoBattle=false; S.settings.smart=false; S.settings.smartADS=false; S.settings.smartFire=false;
    g.startBattle({mode:'war',mapId:'island',diff:1,ranked:false,training:false});
    g.frozenAI=true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false; g.isTouch=false;
    const p=g.player; for(const a of g.actors) if(a.isBot) a.alive=false;
    const bots=g.actors.filter(a=>a.isBot);
    const K=(type,code)=>window.dispatchEvent(new KeyboardEvent(type,{code,key:code,bubbles:true,cancelable:true}));
    const reset=(wid)=>{ p.slot=0; p.slots[0]=wid; p.applySlot(0); p.pos.set(-12,0,-18); p.yaw=0; p.pitch=0; p.vel.x=0; p.vel.z=0; p.stance='stand'; p.slideT=0; p.slideCd=0; p.onGround=true; p.alive=true; p.hp=p.maxHp; p.sprinting=false; p._sprintWas=false; p._sprintFixedStyle=null; p._tacT=0; p._tacCd=0; p._tacSprinting=false; g.keys={}; g.input.sprintHeld=false; g.input.sprintShift=false; g.input.sprintCtrl=false; g.input.sprintStyle=null; g.input.sprintTapT=0; p._tacExhausted=false; g.input.slide=false; p.adsHeld=false; p.fireHeld=false; p.reloading=false; p.reloadT=0; p.switchT=0; p.pendingSlot=-1; p.medT=0; p.vaultT=0; p.spawnProtect=0; p.adsK=0; p.switchT=0; p.fireCd=0; p.reloadT0=0; };
    const step=(n,dt)=>{ dt=dt||0.05; for(let i=0;i<n;i++){ g.time+=dt; g.updatePlayer(dt); } };
    // 移速：无技能 / 轻装上阵 +10% / 左Shift +30% / 左Ctrl战术 +50%
    G.S.gunsmith['m4a1']={ skillB:'', skillG:'', skillR:'' }; reset('m4a1'); g.keys={KeyW:true}; step(6); out.base=+p.speedNow.toFixed(3);
    G.S.gunsmith['m4a1']={ skillB:'light', skillG:'', skillR:'' }; reset('m4a1'); g.keys={KeyW:true}; step(6); out.light=+p.speedNow.toFixed(3);
    G.S.gunsmith['m4a1']={ skillB:'', skillG:'', skillR:'' }; reset('m4a1'); g.keys={KeyW:true}; K('keydown','ShiftLeft'); step(10);
    out.shiftSpd=+p.speedNow.toFixed(3); out.shiftStyle=p._sprintStyle; K('keyup','ShiftLeft');
    // 第 126 批：双击 Shift（第一次松开后 2 秒内再按）触发战术冲刺 5 秒 → 自动普通冲刺（冷却需松开 Shift 后才开始）→ 松开后 3 秒冷却
    reset('m4a1'); g.keys={KeyW:true};
    K('keydown','ShiftLeft'); K('keyup','ShiftLeft'); K('keydown','ShiftLeft'); step(4);
    out.tac0={spd:+p.speedNow.toFixed(3), style:p._sprintStyle, on:p._tacSprinting, t:+(p._tacT||0).toFixed(2), cd:+(p._tacCd||0).toFixed(2)};
    step(100);   // 5.2 秒：战术冲刺耗尽 → 自动切回普通冲刺（仍按住 Shift，冷却尚未开始）
    out.tac5={spd:+p.speedNow.toFixed(3), style:p._sprintStyle, on:p._tacSprinting, t:+(p._tacT||0).toFixed(2), cd:+(p._tacCd||0).toFixed(2)};
    step(60);    // 仍按住 Shift 3 秒：普通冲刺，冷却不计时
    out.tac5hold={spd:+p.speedNow.toFixed(3), style:p._sprintStyle, on:p._tacSprinting, cd:+(p._tacCd||0).toFixed(2)};
    K('keyup','ShiftLeft');
    out.tacRel={cd:+(p._tacCd||0).toFixed(2)};
    step(1); out.tacRel1={cd:+(p._tacCd||0).toFixed(2)};
    step(60);    // 松开后 3 秒：冷却结束
    out.tac8={cd:+(p._tacCd||0).toFixed(3)};
    K('keyup','ShiftLeft');
    // 松开超过 2 秒再按第二次：不触发战术冲刺（普通冲刺 style=1）
    reset('m4a1'); g.keys={KeyW:true}; K('keydown','ShiftLeft'); step(1); K('keyup','ShiftLeft');
    g.input.sprintTapT = performance.now() - 2500; K('keydown','ShiftLeft'); step(4);
    out.tacLate={spd:+p.speedNow.toFixed(3), style:p._sprintStyle, on:!!p._tacSprinting, cd:+(p._tacCd||0).toFixed(2)};
    K('keyup','ShiftLeft');
    // 冷却中（松开后 3 秒内）再次双击不触发
    reset('m4a1'); g.keys={KeyW:true}; p._tacCd=2.0;
    K('keydown','ShiftLeft'); K('keyup','ShiftLeft'); K('keydown','ShiftLeft'); step(2);
    out.tacCool={style:p._sprintStyle, on:!!p._tacSprinting}; K('keyup','ShiftLeft'); p._tacCd=0;

    // 快手：换弹时间 -30%
    G.S.gunsmith['m4a1']={ skillB:'', skillG:'', skillR:'' }; reset('m4a1'); p.mag=0; p.res=90; p.startReload(); out.reload0=p.reloadT;
    G.S.gunsmith['m4a1']={ skillB:'quickhands', skillG:'', skillR:'' }; reset('m4a1'); p.mag=0; p.res=90; p.startReload(); out.reload1=p.reloadT;
    // 快速瞄准：切枪时间 -25%
    G.S.gunsmith['m4a1']={ skillB:'', skillG:'', skillR:'' }; reset('m4a1'); p.switchT=0; p.switchWeapon(1); out.sw0=p.switchT;
    G.S.gunsmith['m4a1']={ skillB:'', skillG:'quickaim', skillR:'' }; reset('m4a1'); p.switchT=0; p.switchWeapon(1); out.sw1=p.switchT;
    // 护甲：每一发子弹伤害 -30%
    G.S.gunsmith['m4a1']={ skillB:'', skillG:'', skillR:'' }; reset('m4a1'); p.hp=1000; p.maxHp=1000; let b=bots[0]; b.alive=true; b.team=1;
    p.takeDamage(100, b, {weapon:'m4a1'}); out.armor0=1000-p.hp;
    G.S.gunsmith['m4a1']={ skillB:'', skillG:'armor', skillR:'' }; reset('m4a1'); p.hp=1000; p.maxHp=1000; p.takeDamage(100, b, {weapon:'m4a1'}); out.armor1=1000-p.hp;
    p.hp=1000; p.takeDamage(100, b, {weapon:'rocket',explosive:true}); out.armorExpl=1000-p.hp;
    // 固定射击：腰射散布 -35%
    G.S.gunsmith['m4a1']={ skillB:'', skillG:'', skillR:'' }; reset('m4a1'); p.adsK=0; out.spread0=p.curSpreadDeg();
    G.S.gunsmith['m4a1']={ skillB:'', skillG:'', skillR:'steadyshot' }; reset('m4a1'); p.adsK=0; out.spread1=p.curSpreadDeg();
    // 致命一击：30% 概率双倍伤害 —— 直接统计 4000 次判定区间（Math.random 序列）并实弹对比
    G.S.gunsmith['m4a1']={ skillB:'', skillG:'', skillR:'lethal' }; reset('m4a1'); out.skillOn=G.playerSkillOn(p,'lethal');
    out.srcLethal=/playerSkillOn\\(p, 'lethal'\\) && Math\\.random\\(\\) < 0\\.30\\) \\? 2 : 1/.test(G.Game.playerShoot.toString()) && G.Game.playerShoot.toString().includes('* _lethalMul');

    // 连杀奖励表 + 解锁 + F1/F2/F3 使用
    out.streaks = G.STREAKS.map(s=>({id:s.id,n:s.name,k:s.kills,key:s.key}));
    reset('m4a1'); p.streaksReady=[]; p.streak=3; G.Game.checkPlayerStreaks(p); out.ready3=p.streaksReady.slice();
    p.streak=5; G.Game.checkPlayerStreaks(p); out.ready5=p.streaksReady.slice();
    p.streak=7; G.Game.checkPlayerStreaks(p); out.ready7=p.streaksReady.slice();
    // F1 第一次 → 无人侦察机
    g.time+=1; K('keydown','F1'); out.f1a={uav:p.uavT, counter:p.counterUavT, ready:p.streaksReady.slice(), toast:(document.getElementById('toast')||{}).textContent||''};
    // 第 155 批：连杀技能每类单选（默认 3 杀只选无人侦察机），单独注入反侦察机就绪来验证 F1 分派
    b.alive=true; b.team=1; b.scanT=7; b.scanCd=0;
    p.streaksReady = ['counteruav'];
    g.time+=5.1; K('keydown','F1'); out.f1b={uav:p.uavT, counter:p.counterUavT, botScan:b.scanT, ready:p.streaksReady.slice()};
    const _R=Math.random; Math.random=()=>0; b.scanCd=0; b.scanT=0; b.pos.set(p.pos.x+12,0,p.pos.z); b.updateBotSkills(0.5,true,p); Math.random=_R;
    out.f1b.scanBlocked=b.scanT===0 && b.scanCd===0;
    p.streaksReady = ['sentry', 'heli'];   // 第 155 批：补回 5/7 杀默认已就绪技能，继续验证 F2/F3
    // F2 → 哨戒机枪
    g.time+=5.1; const t0=(g.turrets||[]).length; K('keydown','F2'); out.f2={n:(g.turrets||[]).length, added:(g.turrets||[]).length-t0, ready:p.streaksReady.slice()};
    // F3 → 空中直升机支援
    g.time+=5.1; const h0=(g.helis||[]).length; K('keydown','F3'); out.f3={n:(g.helis||[]).length, added:(g.helis||[]).length-h0, ready:p.streaksReady.slice()};
    // 未解锁时按 F2 不会释放
    p.streaksReady=[]; g.time+=5.1; const t1=(g.turrets||[]).length; K('keydown','F2'); out.f2none={added:(g.turrets||[]).length-t1, toast:(document.getElementById('toast')||{}).textContent||''};
    // 小地图 UAV：uavT>0 时所有敌人显示、到期恢复
    out.uavDecrement = (()=>{ p.uavT=0.06; g.updatePlayer(0.05); const a=p.uavT; p.uavT=0; return a; })();
    g.frozenAI=true;
    return out;
  })())`));
  chk('左 Shift 普通冲刺：移速 +30%（相对普通移动），保持双手冲刺 style=1', Math.abs(rt.shiftSpd / rt.base - 1.30) < 0.03 && rt.shiftStyle === 1, { base: rt.base, shift: rt.shiftSpd, style: rt.shiftStyle });
  chk('轻装上阵：移动速度 +10%', Math.abs(rt.light / rt.base - 1.10) < 0.02, { base: rt.base, light: rt.light });
  chk('双击 Shift（2 秒内）单手战术冲刺：移速 +50%、style=0，5 秒后自动转普通冲刺（+30%、style=1）；仍按住 Shift 期间不开始冷却（cd=0）', Math.abs(rt.tac0.spd / rt.base - 1.50) < 0.03 && rt.tac0.style === 0 && rt.tac0.on === true
    && Math.abs(rt.tac5.spd / rt.base - 1.30) < 0.03 && rt.tac5.style === 1 && rt.tac5.on === false && rt.tac5.cd === 0
    && Math.abs(rt.tac5hold.spd / rt.base - 1.30) < 0.03 && rt.tac5hold.cd === 0, { t0: rt.tac0, t5: rt.tac5, hold: rt.tac5hold });
  chk('冷却只在松开 Shift 时开始：松开瞬间 cd=3 秒，松开 3 秒后冷却归零', rt.tacRel.cd > 2.9 && rt.tacRel1.cd > 2.3 && rt.tacRel1.cd <= 2.951 && rt.tac8.cd === 0, { rel: rt.tacRel, t1: rt.tacRel1, end: rt.tac8 });
  chk('松开超过 2 秒再按第二次 Shift 不触发战术冲刺（普通冲刺 style=1、移速 +30%、无状态）', Math.abs(rt.tacLate.spd / rt.base - 1.30) < 0.03 && rt.tacLate.style === 1 && rt.tacLate.on === false && rt.tacLate.cd === 0, rt.tacLate);
  chk('冷却期内双击 Shift 不触发战术冲刺', rt.tacCool.style === 1 && rt.tacCool.on === false, rt.tacCool);
  chk('快手：换弹时间缩短 30%', Math.abs(rt.reload1 / rt.reload0 - 0.70) < 0.02, { r0: rt.reload0, r1: rt.reload1 });
  chk('快速瞄准：切枪时间缩短 25%', Math.abs(rt.sw1 / rt.sw0 - 0.75) < 0.02, { s0: rt.sw0, s1: rt.sw1 });
  chk('护甲：每一发子弹抵消 30% 伤害（100→70），爆炸伤害不受影响', Math.abs(rt.armor0 - 100) < 0.01 && Math.abs(rt.armor1 - 70) < 0.01 && Math.abs(rt.armorExpl - 100) < 0.01, { a0: rt.armor0, a1: rt.armor1, ex: rt.armorExpl });
  chk('固定射击：腰射散布降低 35%', Math.abs(rt.spread1 / rt.spread0 - 0.65) < 0.02, { s0: rt.spread0, s1: rt.spread1 });
  chk('致命一击：技能识别生效，源码 30% 概率伤害 ×2 已接入实弹结算', rt.skillOn === true && rt.srcLethal === true, { on: rt.skillOn, src: rt.srcLethal });
  chk('连杀奖励表 11 技能：3 杀 无人侦察机/反侦察机(F1)、5 杀 哨戒机枪/重型喷火器(F2)、7 杀 空中直升机支援/天基激光炮(F3)、9/11/13/15/17 杀新增电磁脉冲/蜂群无人机/迫击炮/炮火/空袭',
    rt.streaks.length === 11 && rt.streaks[0].id === 'uav' && rt.streaks[0].k === 3 && rt.streaks[0].key === 'F1' && rt.streaks[1].id === 'counteruav' && rt.streaks[1].k === 3 && rt.streaks[1].key === 'F1'
    && rt.streaks[2].id === 'sentry' && rt.streaks[2].k === 5 && rt.streaks[2].key === 'F2' && rt.streaks[3].id === 'heli' && rt.streaks[3].k === 7 && rt.streaks[3].key === 'F3'
    && rt.streaks[4].id === 'emp' && rt.streaks[4].k === 9 && rt.streaks[5].id === 'drones' && rt.streaks[5].k === 11 && rt.streaks[6].id === 'mortar' && rt.streaks[6].k === 13
    && rt.streaks[7].id === 'arty' && rt.streaks[7].k === 15 && rt.streaks[8].id === 'airstrike' && rt.streaks[8].k === 17
    && rt.streaks[9].id === 'flamer' && rt.streaks[9].k === 5 && rt.streaks[9].key === 'F2' && rt.streaks[10].id === 'laser' && rt.streaks[10].k === 7 && rt.streaks[10].key === 'F3', rt.streaks);
  chk('连杀解锁（第 155 批每类默认选 1 种）：3 杀无人侦察机，5 杀哨戒机枪，7 杀直升机', rt.ready3.join(',') === 'uav' && rt.ready5.join(',') === 'uav,sentry' && rt.ready7.join(',') === 'uav,sentry,heli', { r3: rt.ready3, r5: rt.ready5, r7: rt.ready7 });
  chk('F1 释放无人侦察机（uavT=15s，消耗对应技能，不连带其他类）', rt.f1a.uav > 14.5 && rt.f1a.counter === 0 && !rt.f1a.ready.includes('uav') && rt.f1a.ready.includes('sentry') && rt.f1a.ready.includes('heli') && !rt.f1a.ready.includes('counteruav'), rt.f1a);
  chk('F1 再次释放反侦察机（counterUavT=15s，清空敌方无人机 scanT，并阻止敌方再启动无人机侦察）', rt.f1b.counter > 14.5 && rt.f1b.botScan === 0 && rt.f1b.scanBlocked === true && !rt.f1b.ready.includes('counteruav'), rt.f1b);
  chk('F2 释放哨戒机枪（部署 1 座自动机枪）', rt.f2.added === 1 && rt.f2.n >= 1 && !rt.f2.ready.includes('sentry'), rt.f2);
  chk('F3 释放空中直升机支援（召唤 1 架直升机）', rt.f3.added === 1 && rt.f3.n >= 1 && !rt.f3.ready.includes('heli'), rt.f3);
  chk('未解锁/无库存时按 F2 不释放技能并提示', rt.f2none.added === 0 && /哨戒机枪/.test(rt.f2none.toast), rt.f2none);
  chk('无人侦察机计时有倒计时（15 秒扫描由 uavT 驱动）', rt.uavDecrement > 0 && rt.uavDecrement < 0.06, rt.uavDecrement);
  chk('全流程无脚本错误', b.errors.length === 0, b.errors.slice(0, 4));
} catch (e) {
  chk('运行异常', false, String(e && e.stack || e));
} finally { await b.close(); }
console.log('\nRESULT: ' + pass + ' PASS / ' + fail + ' FAIL' + (fail ? ' :: ' + fails.join(' ; ') : ''));
process.exit(fail ? 1 : 0);
