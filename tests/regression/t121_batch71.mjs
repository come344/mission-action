// 第 71 批验收：手机端移动中无法开镜（多指触屏下按钮只绑 click 的根因）+ 同类触屏输入隐患一并修复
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

// ===================== 桌面端 1280×680：鼠标操作无回归 =====================
const d = await launch({ width: 1280, height: 680 });
const evd = d.ev;
try {
  await evd(`localStorage.removeItem('cod_op_save_v1');`).catch(() => {});
  await d.nav(url);
  for (let i = 0; i < 160; i++) { if (await evd('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await d.wait(100); }
  await evd(`(()=>{ const g=G.Game; g.startBattle({mode:'tdm',mapId:'desert',diff:1,ranked:false,training:false}); g.frozenAI=true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false; const p=g.player; p.alive=true; p.hp=100; p.spawnProtect=0; p.adsHeld=false; })()`);
  await d.wait(450);
  await d.click(640, 340, { button: 'right' });
  await d.wait(550);   // 第 89 批：350ms 在高负载时 adsK 可能停在 0.49 临界值，放宽等待避免时序误报（右键开镜逻辑未变）
  const d1 = J(await evd(`JSON.stringify((()=>{const p=G.Game.player;return {adsHeld:!!p.adsHeld,adsK:+(p.adsK||0).toFixed(2),touchDisp:getComputedStyle(document.getElementById('touch')).display};})())`));
  chk('桌面端右键单击开镜仍正常（鼠标事件未受触屏改造影响），触屏层保持隐藏', d1.adsHeld === true && d1.adsK > 0.5 && d1.touchDisp === 'none', d1);
  await d.shot(DIR + 't121_desktop_battle.png');
  await d.click(640, 340, { button: 'right' });
  await d.wait(250);
  const d2 = J(await evd(`JSON.stringify({adsHeld:!!G.Game.player.adsHeld})`));
  chk('桌面端再次右键单击收镜', d2.adsHeld === false, d2);
  await d.clickSel('#btnPause');
  await d.wait(250);
  const d3 = J(await evd(`JSON.stringify({paused:!!G.Game.paused,modal:!!G.UI.modalOpen})`));
  chk('桌面端鼠标点击暂停按钮正常弹出暂停面板（抬起触发 + click 去重，不会被尾随 click 关闭）', d3.paused === true && d3.modal === true, d3);
  chk('桌面端全程无脚本错误', d.errors.length === 0, d.errors.slice(0, 4));
} catch (e) { console.log('  FATAL desktop: ' + (e && e.stack || e)); fail++; fails.push('desktop fatal'); }
try { await d.close(); } catch (_) { }

// ===================== 手机端 844×390：摇杆按住 + 第二指同时操作全部战斗按钮 =====================
const m = await launch({ width: 844, height: 390, mobile: true });
const ev = m.ev, send = m.send, wait = m.wait;
const P = (x, y, id) => ({ x: Math.round(x), y: Math.round(y), id, radiusX: 5, radiusY: 5, force: 1 });
try {
  await ev(`localStorage.removeItem('cod_op_save_v1');`).catch(() => {});
  await m.nav(url);
  for (let i = 0; i < 160; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
  await ev(`(()=>{ const g=G.Game; g.startBattle({mode:'tdm',mapId:'desert',diff:1,ranked:false,training:false}); g.frozenAI=true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false; const p=g.player; window.__sp={x:p.pos.x,z:p.pos.z,yaw:p.yaw}; p.alive=true; p.hp=100; p.spawnProtect=0; p.visible=true; p.medUses=3; p.medT=0; p.lethalCd=0; p.scanCd=0; p.scanT=0; p.reloading=false; p.adsHeld=false; p.fireHeld=false; p.mag=p.wdef.mag; p.setStance('stand'); g.input.joyX=0; g.input.joyY=0; })()`);
  await wait(450);
  const center = async id => J(await ev(`(()=>{const el=document.getElementById('${id}');const c=el.getBoundingClientRect();return JSON.stringify([c.left+c.width/2,c.top+c.height/2]);})()`));
  const joy = J(await ev(`(()=>{const jz=document.getElementById('joyZone').getBoundingClientRect();return JSON.stringify([jz.left+70,jz.top+jz.height*0.62]);})()`));
  const A = P(joy[0], joy[1], 1), A2 = P(joy[0], joy[1] - 40, 1);
  const snap = async () => J(await ev(`JSON.stringify((()=>{const g=G.Game,p=g.player;return {joyY:+g.input.joyY.toFixed(2),speed:+(p.speedNow||0).toFixed(2),sprinting:!!p.sprinting,adsHeld:!!p.adsHeld,adsK:+(p.adsK||0).toFixed(2),mag:p.mag,reloading:!!p.reloading,stance:p.stance,fireHeld:!!p.fireHeld,y:+(p.pos.y||0).toFixed(2),vy:+(p.vy||0).toFixed(2),slideT:+(p.slideT||0).toFixed(2),weapon:p.weapon,switchT:+(p.switchT||0).toFixed(2),lethalCd:+(p.lethalCd||0).toFixed(1),medT:+(p.medT||0).toFixed(2),medUses:p.medUses,scanCd:+(p.scanCd||0).toFixed(1),scanT:+(p.scanT||0).toFixed(1)};})())`));
  const tap2 = async (id, holdMs = 70) => {
    const c = await center(id); const B = P(c[0], c[1], 2);
    await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [A2, B] });
    await wait(holdMs);
    await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [B] });
    await wait(90);
    return c;
  };
  const resetP = async () => ev(`(()=>{const p=G.Game.player; p.pos.x=window.__sp.x; p.pos.z=window.__sp.z; p.pos.y=0; p.vy=0; p.onGround=true; p.yaw=window.__sp.yaw; p.slideT=0; p.slideCd=0; p.switchT=0; p.medT=0; p.adsK=0; p.adsHeld=false; p.reloading=false; p.mag=p.wdef.mag; p.setStance('stand');})()`);

  // 按住方向键前进并触发自动冲刺
  await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [A] });
  await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [A2] });
  await wait(450);
  const s0 = await snap();
  chk('手机端方向键前推触发自动冲刺，按住期间持续前进', s0.joyY > 0.7 && s0.sprinting === true && s0.speed > 5, s0);

  // 根因回归：多指按住摇杆时第二指点按按钮不会产生 click，旧版 click-only 按钮失灵
  await ev(`(()=>{window.__adsEv={down:0,up:0,click:0};const el=document.getElementById('btnADS');el.addEventListener('pointerdown',()=>window.__adsEv.down++,true);el.addEventListener('pointerup',()=>window.__adsEv.up++,true);el.addEventListener('click',()=>window.__adsEv.click++,true);})()`);
  await tap2('btnADS'); await wait(420);
  const adsOn = await snap(), evLog = J(await ev(`JSON.stringify(window.__adsEv)`));
  await m.shot(DIR + 't121_mobile_moving_ads.png');
  chk('移动中第二指点「瞄准」：只产生 pointerdown/pointerup（无 click），开镜仍正常触发，摇杆前进未被中断', evLog.down === 1 && evLog.up === 1 && evLog.click === 0 && adsOn.adsHeld === true && adsOn.adsK > 0.6 && adsOn.joyY > 0.6 && adsOn.speed > 0.5, { evLog, adsOn });
  chk('移动中开镜生效：冲刺自动取消进入持镜移速，视角/镜面正常（adsK≈1）', adsOn.sprinting === false && adsOn.adsK > 0.85, adsOn);
  await tap2('btnADS'); await wait(430);
  const adsOff = await snap();
  chk('移动中再点「瞄准」可收镜，未出现 pointerdown+click 双重切换', adsOff.adsHeld === false && adsOff.adsK < 0.25 && adsOff.joyY > 0.6, adsOff);

  // 三指同时：摇杆 + 按住瞄准（开镜）+ 按住开火
  await resetP(); await ev(`G.Game.input.sprintTouch=true;`); await wait(120);
  const adsc = await center('btnADS'); const Bads = P(adsc[0], adsc[1], 2);
  await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [A2, Bads] });
  await wait(380);
  const aA = await snap();
  const fc = await center('btnFire'); const F = P(fc[0], fc[1], 3);
  await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [A2, Bads, F] });
  await wait(260);
  const firing = await snap();
  await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [F] });
  await wait(180);
  const afterFire = await snap();
  await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [Bads] });
  await wait(160);
  const afterAdsRel = await snap();
  chk('移动 + 开镜 + 开火三指同时按住：正常连射扣弹，松火后仍保持开镜与前进（开火不断镜、松手不误触摇杆）', aA.adsHeld && aA.adsK > 0.6 && firing.fireHeld === true && firing.mag < aA.mag && firing.adsHeld === true && afterFire.fireHeld === false && afterFire.joyY > 0.6 && afterFire.adsHeld === true && afterAdsRel.joyY > 0.6 && afterAdsRel.adsHeld === true, { aA: { adsHeld: aA.adsHeld, mag: aA.mag, adsK: aA.adsK }, firing: { fireHeld: firing.fireHeld, mag: firing.mag, adsHeld: firing.adsHeld }, afterFire: { fireHeld: afterFire.fireHeld, adsHeld: afterFire.adsHeld, joyY: afterFire.joyY }, afterAdsRel });
  await tap2('btnADS'); await wait(150); // 收镜

  // 移动中拖动右侧视角
  const lc = P(500, 150, 2), lc2 = P(560, 150, 2);
  const y0 = await ev(`+G.Game.player.yaw.toFixed(3)`);
  await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [A2, lc] });
  await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [A2, lc2] });
  await wait(160);
  const y1 = await ev(`+G.Game.player.yaw.toFixed(3)`);
  await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [lc2] });
  await wait(100);
  const lookSnap = await snap();
  chk('移动中右指同时拖动视角：视角正常转动，松手后摇杆前进不中断', Math.abs(y1 - y0) > 0.05 && lookSnap.joyY > 0.6, { y0, y1, joyY: lookSnap.joyY });

  // 移动中按住战况
  const bc = await center('btnBoard'); const Bb = P(bc[0], bc[1], 2);
  await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [A2, Bb] });
  await wait(220);
  const bDown = J(await ev(`JSON.stringify({shown:!!G.UI.boardShown,hold:!!G.UI.boardHold,joyY:+G.Game.input.joyY.toFixed(2)})`));
  await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [Bb] });
  await wait(160);
  const bUp = J(await ev(`JSON.stringify({shown:!!G.UI.boardShown,joyY:+G.Game.input.joyY.toFixed(2)})`));
  chk('移动中按住「战况」显示、松开关闭，摇杆持续生效', bDown.shown === true && bDown.hold === true && bUp.shown === false && bDown.joyY > 0.6 && bUp.joyY > 0.6, { bDown, bUp });

  // 换弹
  await resetP(); await ev(`G.Game.player.mag=3;`); await wait(140);
  await tap2('btnReload'); await wait(60);
  const rl = await snap();
  chk('移动中点击「换弹」：开始换弹，摇杆前进不中断', rl.reloading === true && rl.joyY > 0.6, rl);
  await resetP();

  // 跳跃/翻越
  await ev(`(()=>{const p=G.Game.player;p.onGround=true;p.vy=0;p.pos.y=0;})()`); await wait(80);
  await tap2('btnJump'); await wait(200);
  const jp = await snap();
  chk('移动中点击「跳/翻」：正常起跳，摇杆不中断', (jp.y > 0.05 || jp.vy > 0.1) && jp.joyY > 0.6, jp);
  await wait(900); await resetP();

  // 半蹲 / 起身 / 长按匍匐（第 83 批：简易触控奔跑中半蹲键=滑铲，这里临时关掉简易触控测传统半蹲/匍匐键）
  await ev(`G.S.settings.touchSimple=false; G.UI.applyTouchLayout();`); await wait(60);
  await tap2('btnCrouch', 60); await wait(100);
  const c1 = await snap();
  await tap2('btnCrouch', 60); await wait(100);
  const c2 = await snap();
  await ev(`window.__ccOld=G.capsuleClear; G.capsuleClear=()=>true;`);
  await tap2('btnCrouch', 470); await wait(120);
  const c3 = await snap();
  await ev(`G.capsuleClear=window.__ccOld; G.Game.player.setStance('stand');`);
  await wait(120);
  chk('移动中轻点姿态键 → 半蹲，再点 → 起身；长按 0.36s → 匍匐（多指下均生效）', c1.stance === 'crouch' && c2.stance === 'stand' && c3.stance === 'prone' && c1.joyY > 0.5 && c2.joyY > 0.5 && c3.joyY > 0.5, { c1: c1.stance, c2: c2.stance, c3: c3.stance });
  await ev(`G.S.settings.touchSimple=true; G.UI.applyTouchLayout();`); await wait(60);

  // 滑铲（第 83 批：简易触控下奔跑时半蹲键变成「滑铲」，轻点它触发滑铲；独立滑铲键已隐藏）
  await resetP(); await ev(`G.Game.input.sprintTouch=true;`); await wait(320);
  const preS = await snap();
  const slLbl = await ev(`document.getElementById('btnCrouch').textContent`);
  await tap2('btnCrouch', 60); await wait(80);
  const sl = await snap();
  chk('移动冲刺中半蹲键显示「滑铲」，轻点进入滑铲（slideT>0），摇杆不中断', preS.sprinting === true && slLbl === '滑铲' && sl.slideT > 0 && sl.joyY > 0.6, { preSp: preS.sprinting, lbl: slLbl, slideT: sl.slideT, joyY: sl.joyY });
  await resetP(); await wait(80);

  // 切枪
  const wb = (await snap()).weapon;
  await tap2('btnSwitch', 60); await wait(110);
  const sw0 = await snap();
  await wait(1500);
  const sw1 = await snap();
  chk('移动中点击「切枪」：武器正常切换到副武器，摇杆不中断', sw0.switchT >= -0.05 && sw1.weapon !== wb && sw1.joyY > 0.6, { from: wb, to: sw1.weapon, switchT0: sw0.switchT, joyY: sw1.joyY });

  // 手雷
  await ev(`G.Game.player.lethalCd=0;`); await wait(60);
  await tap2('btnGrenade', 60); await wait(120);
  const gr = await snap();
  chk('移动中点击「手雷」：投掷成功进入冷却，摇杆不中断', gr.lethalCd > 0 && gr.joyY > 0.6, { lethalCd: gr.lethalCd, joyY: gr.joyY });

  // 打针
  await ev(`(()=>{const p=G.Game.player;p.hp=35;p.medUses=3;p.medT=0;})()`); await wait(140);
  await tap2('btnMed', 60); await wait(120);
  const md = await snap();
  chk('移动中点击「打针」：注射开始，次数扣减 1，摇杆不中断', md.medT > 0 && md.medUses === 2 && md.joyY > 0.6, { medT: md.medT, medUses: md.medUses, joyY: md.joyY });
  await ev(`(()=>{const p=G.Game.player;p.medT=0;p.hp=100;p.medUses=3;if(G.Game.hideFpMed)G.Game.hideFpMed();})()`);
  await wait(120);

  // 扫描技能（旧版按钮未绑定任何事件，本次补齐）
  await ev(`(()=>{const p=G.Game.player;p.scanCd=0;p.scanT=0;})()`); await wait(60);
  await tap2('btnSkill', 60); await wait(120);
  const sk = await snap();
  chk('移动中点击「扫描」技能键：成功触发脉冲扫描（旧版该按钮未绑定事件），摇杆不中断', sk.scanT > 0 && sk.scanCd > 0 && sk.joyY > 0.6, { scanT: sk.scanT, scanCd: sk.scanCd, joyY: sk.joyY });

  // 视角切换
  const v0 = await ev(`G.S.settings.thirdPerson===true`);
  await tap2('btnView', 60); await wait(100);
  const v1 = await ev(`G.S.settings.thirdPerson===true`);
  chk('移动中点击「一人称/第三人称」视角键：视角成功切换', v0 !== v1 && (await snap()).joyY > 0.6, { before: v0, after: v1 });
  await tap2('btnView', 60); await wait(100);

  // 拾取武器提示条
  await ev(`(()=>{const g=G.Game,p=g.player; G.S.settings.autoLoot=false; p.smart=false; p.autoBattle=false; p.autoPath=false; for(const d of (g.gunDrops||[])) g.removeGunDrop(d); p.pos.x=window.__sp.x; p.pos.z=window.__sp.z; g.dropGun(p.pos.x+1.0,p.pos.z,'m4a1');})()`);
  await wait(240);
  const prePk = J(await ev(`JSON.stringify({drops:G.Game.gunDrops.length,on:document.getElementById('pickupTip').classList.contains('on')})`));
  await tap2('pickupTip', 60); await wait(180);
  const postPk = J(await ev(`JSON.stringify({drops:G.Game.gunDrops.length,on:document.getElementById('pickupTip').classList.contains('on'),wid:G.Game.player.weapon})`));
  chk('移动中点击底部拾取武器提示：正确捡起并更换地面武器', prePk.on === true && prePk.drops === 1 && postPk.drops === 0 && postPk.on === false, { prePk, postPk });

  // 配装条（第 76 批：配装条改为「阵亡重生后提示 5 秒」，所以先让它出现再点，符合真实操作时机）
  await ev(`G.Game.pendingGroup=null;G.Game.activeGroup=0;G.UI.showGroupTip(6);`);
  await wait(80);
  const gpVis = J(await ev(`JSON.stringify((()=>{const e=document.getElementById('groupTip');const r=e.getBoundingClientRect();const el=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return {w:Math.round(r.width),disp:getComputedStyle(e).display,hit:el?!!el.closest('#groupTip'):false};})())`));
  chk('配装条出现时可见且可点（触摸命中自身）', gpVis.w > 0 && gpVis.disp !== 'none' && gpVis.hit === true, gpVis);
  await tap2('groupTip', 60); await wait(180);
  const gpOpen = J(await ev(`JSON.stringify({open:!!G.UI.modalOpen,pick:!!G.UI.groupPickerOpen,cards:document.querySelectorAll('#modalBody .bgPickCard').length,wcards:document.querySelectorAll('#modalBody .wcard').length})`));
  await ev(`(()=>{const el=document.querySelector('#modalBody .bgPickCard[data-val="1"]'); if(el) el.click(); return 1;})()`); await wait(180);
  const gp = J(await ev(`JSON.stringify({pending:G.Game.pendingGroup,active:G.Game.activeGroup,modal:!!G.UI.modalOpen})`));
  chk('移动中点击「配装条」：打开配装组选择界面（4 组、不显示武器列表）并点选第 2 组', gpOpen.open && gpOpen.pick && gpOpen.cards === 4 && gpOpen.wcards === 0 && gp.pending === 1 && gp.active === 0 && !gp.modal, { gpOpen, gp });
  await ev(`G.Game.pendingGroup=null;`);

  // 连杀奖励按钮：验证不再被右侧视角层遮挡，且多指可触发
  // 第 78 批：连杀提示条平时隐藏（stHide → pointer-events:none），只在连杀进度变化时弹出 5 秒 → 点击前先让它处于弹出状态
  await ev(`(()=>{const sb=document.getElementById('streakBtn'); sb._stUntil=performance.now()/1000+5; if(G.UI&&G.UI.frame) G.UI.frame(0.016); return 1;})()`);
  await wait(420);
  const stkc = await center('streakBtn');
  const stkTop = await ev(`(()=>{const el=document.elementFromPoint(${stkc[0]},${stkc[1]});return el&&el.closest?!!el.closest('#streakBtn'):false;})()`);
  await ev(`(()=>{const g=G.Game;window.__stk=0;window.__stkOld=g.useStreak;g.useStreak=function(){window.__stk++;return true;};})()`);
  await tap2('streakBtn', 60); await wait(100);
  const stkv = await ev(`window.__stk`);
  await ev(`(()=>{const g=G.Game;if(window.__stkOld)g.useStreak=window.__stkOld;})()`);
  chk('移动中点击「连杀奖励」按钮：命中层级位于视角触控层之上（修复被遮挡），多指点击触发一次', stkTop === true && stkv === 1, { stkTop, calls: stkv });

  // 载具按钮：绑定为 pointerdown 且显示时层级高于视角层
  const veh = J(await ev(`(()=>{const g=G.Game; window.__veh=0; const old=g.tryToggleVehicle; g.tryToggleVehicle=function(){window.__veh++;}; const el=document.getElementById('btnVeh'); el.classList.add('on'); const r=el.getBoundingClientRect(); const top=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2); const hit=top&&top.id==='btnVeh'; el.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true,pointerId:9,pointerType:'touch',button:0})); const n=window.__veh; g.tryToggleVehicle=old; return JSON.stringify({hit,n});})()`));
  chk('「上车/下车」按钮：显示时可点（不被视角层遮挡），pointerdown 触发一次载具切换', veh.hit === true && veh.n === 1, veh);

  // 聊天：移动中打开团队输入 → 再点发送（不松开摇杆）
  await tap2('btnChatTeam', 60); await wait(180);
  const chatOpen = J(await ev(`JSON.stringify({typing:!!G.UI.chatTyping,ch:G.UI.chatChannel,bar:document.getElementById('chatInputBar').classList.contains('on'),joyY:+G.Game.input.joyY.toFixed(2)})`));
  await ev(`(()=>{document.getElementById('chatInput').value='测试消息';window.__sent=0;window.__sendOld=G.Game.playerSendChat;G.Game.playerSendChat=function(m,c){window.__sent++;window.__last=[m,c];return true;};})()`);
  await tap2('chatSendBtn', 60); await wait(180);
  const chatSent = J(await ev(`JSON.stringify({sent:window.__sent,last:window.__last||null,typing:!!G.UI.chatTyping,bar:document.getElementById('chatInputBar').classList.contains('on'),joyY:+G.Game.input.joyY.toFixed(2)})`));
  await ev(`(()=>{if(window.__sendOld)G.Game.playerSendChat=window.__sendOld;})()`);
  chk('移动中点击团队聊天键（抬起触发）→ 第二指点发送：消息发出并关闭输入栏，全程不松开摇杆', chatOpen.typing && chatOpen.ch === 'team' && chatOpen.bar && chatSent.sent === 1 && chatSent.last[0] === '测试消息' && chatSent.last[1] === 'team' && chatSent.typing === false && chatSent.bar === false && chatOpen.joyY > 0.6 && chatSent.joyY > 0.6, { chatOpen, chatSent });

  // 松开摇杆后停止
  await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await wait(160);
  const rel = await snap();
  chk('松开摇杆后停止移动', rel.joyY === 0, { joyY: rel.joyY, speed: rel.speed });

  // 脚本 / 键盘 click 兜底：仍可开/收镜（兼容旧交互与自动化）
  await ev(`G.Game.player.adsHeld=false; G.Game.player.adsK=0;`);
  await ev(`document.getElementById('btnADS').click();`); await wait(60);
  const f1 = await ev(`G.Game.player.adsHeld`);
  await ev(`document.getElementById('btnADS').click();`); await wait(60);
  const f2 = await ev(`G.Game.player.adsHeld`);
  chk('非触屏点击（click / 脚本 .click()）兜底仍可开关镜且不重复触发', f1 === true && f2 === false, { f1, f2 });

  // 移动中暂停（抬起触发，弹窗不闪退）
  await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [A] });
  await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [A2] });
  await wait(250);
  await tap2('btnPause', 60); await wait(220);
  const pz = J(await ev(`JSON.stringify({paused:!!G.Game.paused,modal:!!G.UI.modalOpen})`));
  await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  chk('移动中点击「暂停」：抬起触发弹出暂停面板且不被尾随 click 立即关闭', pz.paused === true && pz.modal === true, pz);

  chk('手机端全程无脚本错误（含无循环异常）', m.errors.length === 0, m.errors.slice(0, 4));
} catch (e) { console.log('  FATAL mobile: ' + (e && e.stack || e)); fail++; fails.push('mobile fatal'); }
try { await m.close(); } catch (_) { }

console.log(`\n==== t121 第71批专项：${pass} PASS / ${fail} FAIL ====`);
if (fails.length) console.log('FAILED: ' + fails.join(' | '));
process.exit(fail ? 1 : 0);
