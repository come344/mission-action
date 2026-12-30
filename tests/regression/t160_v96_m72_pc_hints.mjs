// v96 M7.2 验收：电脑端游戏内取消操作提示 toast（开镜/开镜关闭、双击 W 奔跑、长按 G 握雷、V 视角切换、右键载具变焦、载具登车键位说明），
// 保留事件/战斗提示与手机端触控反馈；公开版做静态断言，本地 31 枪完整版做桌面 + 手机双端真实开局回归（无本地构建时明确 SKIP）。
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
const __HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__HERE, '../..');
const PUB = path.join(ROOT, '使命行动.html');
const LOCAL = process.env.COD_TACZ_TEST_HTML || path.join(ROOT, 'dist-local', 'mission-action-v96-m6.html');
const DIR = path.join(ROOT, 'tests', 'screenshots') + path.sep;
let pass = 0, fail = 0, skip = 0; const fails = [];
const chk = (n, ok, info) => { const tail = info === undefined ? '' : ' :: ' + String(JSON.stringify(info) ?? info).slice(0, 2000); console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : tail)); if (ok) pass++; else { fail++; fails.push(n); } };
const skp = (n, why) => { console.log('  SKIP ' + n + ' :: ' + why); skip++; };
const J = s => (typeof s === 'string' ? JSON.parse(s) : s);

const GAME_SRC = fs.readFileSync(path.join(ROOT, 'src/g4_game.js'), 'utf8');
const VEH_SRC = fs.readFileSync(path.join(ROOT, 'src/g4_vehicles.js'), 'utf8');
const UI_SRC = fs.readFileSync(path.join(ROOT, 'src/g5_ui.js'), 'utf8');
const PUB_HTML = fs.readFileSync(PUB, 'utf8');

// ---------- ① 静态：电脑端操作提示 toast 已移除，触屏分支保留 ----------
chk('静态：电脑端右键开镜/收镜不再弹出 toast（「🔭 开镜」「开镜关闭」文案与调用已移除）',
  !GAME_SRC.includes('开镜关闭') && !/G\.UI\.toast\([^\n]*'🔭 开镜'/.test(GAME_SRC));
chk('静态：电脑端双击 W 奔跑、长按 G 握雷提示 toast 已移除，投掷冷却状态提示与按键功能保留',
  !GAME_SRC.includes('🏃 奔跑！') && !GAME_SRC.includes('手雷已握紧') && GAME_SRC.includes('投掷物冷却中') &&
  /sprintLatch = true; this\.input\.wTapT = 0; sfx\('step'\)/.test(GAME_SRC) &&
  /this\.input\.grenadeHold = true; p\.adsHeld = false; p\.fireHeld = false; sfx\('ui'\)/.test(GAME_SRC));
chk('静态：视角切换与载具变焦 toast 仅在触屏端触发；电脑端登车 toast 不再包含键位说明',
  /if \(G\.UI && G\.UI\.toast && this\.isTouch\) G\.UI\.toast\(next \?/.test(GAME_SRC) &&
  /if \(G\.UI && G\.UI\.toast && this\.isTouch\) G\.UI\.toast\(v\.zoomOn/.test(VEH_SRC) &&
  /G\.UI\.toast\(this\.isTouch \? '🚗 已登上/.test(VEH_SRC) && !/W\/S 前进\/后退/.test(VEH_SRC));
chk('静态：其余电脑端游戏内键位提示已清理（配装条「按 ~ 切换」、载具 HUD 左键/右键/F、海克斯「按 Alt」、连杀「按 E」）',
  !UI_SRC.includes('左键开火 · 1/2/3 切武器') && !UI_SRC.includes('右键变焦 · F 下车') &&
  !UI_SRC.includes('~ 继续切换') && !UI_SRC.includes('· 按 ~ 切换') &&
  !GAME_SRC.includes('按 Alt') && !GAME_SRC.includes('按 E 使用') &&
  !GAME_SRC.includes('按 F / 点「上车」') && !VEH_SRC.includes('按 F / 点「上车」') && !VEH_SRC.includes('左键发射地狱火'),
  { uiNoVehicleHud: !UI_SRC.includes('左键开火 · 1/2/3 切武器'), uiNoZoomHud: !UI_SRC.includes('右键变焦 · F 下车'), uiNoGroupKey: !UI_SRC.includes('~ 继续切换') && !UI_SRC.includes('· 按 ~ 切换'), gameNoAlt: !GAME_SRC.includes('按 Alt'), gameNoE: !GAME_SRC.includes('按 E 使用'), gameNoF: !GAME_SRC.includes('按 F / 点「上车」'), vehNoF: !VEH_SRC.includes('按 F / 点「上车」'), vehNoLockKey: !VEH_SRC.includes('左键发射地狱火') });
chk('公开构建：不含已移除的电脑端操作提示 toast 文案（开镜关闭 / 奔跑！ / 手雷已握紧）',
  !PUB_HTML.includes('开镜关闭') && !PUB_HTML.includes('🏃 奔跑！') && !PUB_HTML.includes('手雷已握紧'));

// ---------- ② 本地 31 枪完整版：桌面端实测 ----------
if (!fs.existsSync(LOCAL)) skp('本地 31 枪完整版：桌面端取消 PC 操作提示 toast（真实开局 + 输入模拟）', '未找到 ' + path.relative(ROOT, LOCAL) + '（公开仓库/CI 不携带受限 TaCZ 资源）');
else {
  const b = await launch({ width: 1280, height: 680, mobile: false });
  try {
    await b.nav(pathToFileURL(LOCAL).href + '?m72pc=' + Date.now());
    let ready = false;
    for (let i = 0; i < 600; i++) {
      ready = await b.ev('!!(window.G&&G.Game&&G.UI&&G.TaczRuntime&&G.TaczRuntime.ready&&document.getElementById("menu")&&document.getElementById("menu").classList.contains("on"))');
      if (ready) break;
      await b.wait(100);
    }
    chk('桌面：本地 31 枪完整版启动就绪、0 脚本错误', ready && b.errors.length === 0, { ready, errors: b.errors.slice(0, 3) });

    const setup = J(await b.ev(`JSON.stringify((()=>{
      audioInit();
      G.S.loadouts[0].primary='m4a1'; G.S.loadouts[0].secondary='glock'; G.S.loadouts[0].melee='knife';
      G.S.loadoutIdx=0; G.S.loadout=G.S.loadouts[0];
      const g=G.Game;
      const ok=g.startBattle({mode:'tdm',mapId:'desert',diff:1,ranked:false,training:true});
      g.frozenAI=true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false;
      const p=g.player;
      if(p){ p.alive=true; p.hp=100; p.switchT=0; p.pendingSlot=-1; p.slot=0; p.applySlot(0); p.lastFireT=-99; p.adsK=0; p.adsHeld=false; }
      return {ok:ok!==false,state:g.state,hasP:!!p,touch:!!g.isTouch,slots:p?p.slots:null,third:!!G.S.settings.thirdPerson};
    })())`));
    chk('桌面：真实 TDM 开局成功，isTouch=false，玩家与配装就绪',
      setup.ok && setup.state === 'battle' && setup.hasP && setup.touch === false && Array.isArray(setup.slots) && setup.slots[0] === 'm4a1', setup);
    await b.wait(500);

    const acts = J(await b.ev(`JSON.stringify((()=>{
      const g=G.Game, p=g.player, cv=g.canvas, out={};
      const ui=G.UI;
      if(!ui.__t160){
        const orig=ui.toast.bind(ui);
        ui.__t160={orig,calls:[]};
        ui.toast=function(m){ ui.__t160.calls.push(String(m)); return orig(m); };
      }
      ui.__t160.calls.length=0;
      const box=document.getElementById('toast'); if(box) box.innerHTML='';
      const mouse=(t)=>cv.dispatchEvent(new MouseEvent(t,{button:2,bubbles:true,cancelable:true}));
      const key=(t,code,key)=>window.dispatchEvent(new KeyboardEvent(t,{code,key,bubbles:true,cancelable:true}));

      // M8.7：桌面端仅在 Pointer Lock 已锁定时响应鼠标开镜/射击；无头环境无法真实锁定，测试中模拟已锁定
      const _origIsLocked=g.isPointerLocked; g.isPointerLocked=()=>true;
      // 右键开镜 / 收镜
      out.ads0=!!p.adsHeld;
      mouse('mousedown'); mouse('mouseup');
      out.ads1=!!p.adsHeld;
      mouse('mousedown'); mouse('mouseup');
      out.ads2=!!p.adsHeld;
      g.isPointerLocked=_origIsLocked;

      // 双击 W 奔跑
      key('keydown','KeyW','w'); key('keyup','KeyW','w'); key('keydown','KeyW','w');
      out.sprintLatch=!!g.input.sprintLatch;
      key('keyup','KeyW','w');

      // 长按 G 握雷 + 松开投出
      key('keydown','KeyG','g');
      out.grenadeHold=!!g.input.grenadeHold;
      key('keyup','KeyG','g');

      // V 切换视角
      out.view0=!!G.S.settings.thirdPerson;
      key('keydown','KeyV','v');
      out.view1=!!G.S.settings.thirdPerson;

      // 载具 0.5× 变焦（右键 / HUD 共用的方法）
      const zv={alive:true,zoomOn:false};
      out.zoom=!!g.toggleVehicleZoom(zv) && !!zv.zoomOn;

      out.calls=ui.__t160.calls.slice();
      out.toastDom=(document.getElementById('toast')||{innerText:''}).innerText||'';
      // 配装提示条（重生/开局 5 秒）仍显示配装信息，但 PC 不再出现「按 ~ 切换」键位文案
      ui.showGroupTip(5); ui.refreshGroupTip();
      out.groupTip=(document.getElementById('groupTip')||{innerText:''}).innerText||'';
      out.pcHint=(()=>{ const h=document.getElementById('pcHint'); const cs=getComputedStyle(h); return {disp:cs.display,txt:(h.textContent||'').trim(),vis:h.offsetWidth>0&&h.offsetHeight>0}; })();
      out.autoHint=(()=>{ const h=document.getElementById('autoHint'); const cs=getComputedStyle(h); return {disp:cs.display,txt:(h.textContent||'').trim(),vis:h.offsetWidth>0&&h.offsetHeight>0}; })();
      return out;
    })())`));
    chk('桌面：输入功能全部正常（右键开/收镜、双击 W 进入奔跑、长按 G 握雷、V 切换视角、载具变焦）',
      acts.ads0 === false && acts.ads1 === true && acts.ads2 === false && acts.sprintLatch === true && acts.grenadeHold === true &&
      acts.view0 !== acts.view1 && acts.zoom === true, acts);
    chk('桌面：上述操作不产生任何 toast 提示（无开镜/开镜关闭/奔跑/握雷/视角/变焦提示盒）',
      Array.isArray(acts.calls) && acts.calls.length === 0 && acts.toastDom.trim() === '', { calls: acts.calls, dom: acts.toastDom });
    chk('桌面：#pcHint / #autoHint 仍隐藏且无提示文字',
      acts.pcHint.disp === 'none' && acts.pcHint.txt === '' && !acts.pcHint.vis && acts.autoHint.disp === 'none' && !acts.autoHint.vis,
      { pc: acts.pcHint, auto: acts.autoHint });
    chk('桌面：配装提示条保留配装信息（5 秒显示逻辑不变），PC 文案不含「按 ~ 切换 / ~ 继续切换」',
      acts.groupTip.includes('配装') && !acts.groupTip.includes('按 ~') && !acts.groupTip.includes('~'), acts.groupTip);
    await b.shot(DIR + 't160_pc_no_hints.png');

    // 事件/战斗提示不受影响：真实触发配装切换 toast（~ 键功能）
    const eventToast = J(await b.ev(`JSON.stringify((()=>{
      const ui=G.UI, box=document.getElementById('toast'); if(box) box.innerHTML=''; ui.__t160.calls.length=0;
      G.Game.cycleLoadoutGroup();
      return {calls:ui.__t160.calls.slice(), dom:(document.getElementById('toast')||{innerText:''}).innerText||''};
    })())`));
    chk('桌面：事件类提示保留（配装切换仍显示一次 toast，未被误删；PC 文案不含「再按 ~」）',
      eventToast.calls.length > 0 && eventToast.calls.some(x => x.includes('配装')) && eventToast.dom.includes('配装') &&
      !eventToast.dom.includes('按 ~') && !eventToast.calls.some(x => x.includes('按 ~')), eventToast);
    chk('桌面：全流程 0 页面异常、0 TaCZ 运行时错误',
      b.errors.length === 0 && J(await b.ev('JSON.stringify(G.TaczRuntime.errors)')).length === 0,
      { errors: b.errors.slice(0, 3), rt: await b.ev('JSON.stringify(G.TaczRuntime.errors)') });
  } catch (e) { chk('桌面 PC 提示回归流程无异常', false, String(e && e.stack || e)); }
  await b.close();
}

// ---------- ③ 本地 31 枪完整版：手机端触控与 toast 保留 ----------
if (!fs.existsSync(LOCAL)) skp('本地 31 枪完整版：手机端触控按钮与提示保留', '未找到 ' + path.relative(ROOT, LOCAL) + '（公开仓库/CI 不携带受限 TaCZ 资源）');
else {
  const b = await launch({ width: 844, height: 390, mobile: true });
  try {
    await b.nav(pathToFileURL(LOCAL).href + '?m72mb=' + Date.now());
    let ready = false;
    for (let i = 0; i < 600; i++) {
      ready = await b.ev('!!(window.G&&G.Game&&G.UI&&G.TaczRuntime&&G.TaczRuntime.ready&&document.getElementById("menu")&&document.getElementById("menu").classList.contains("on"))');
      if (ready) break;
      await b.wait(100);
    }
    chk('手机：本地 31 枪完整版启动就绪、0 脚本错误', ready && b.errors.length === 0, { ready, errors: b.errors.slice(0, 3) });
    const setup = J(await b.ev(`JSON.stringify((()=>{
      audioInit();
      G.S.loadouts[0].primary='m4a1'; G.S.loadouts[0].secondary='glock'; G.S.loadouts[0].melee='knife';
      G.S.loadoutIdx=0; G.S.loadout=G.S.loadouts[0];
      const g=G.Game;
      const ok=g.startBattle({mode:'tdm',mapId:'desert',diff:1,ranked:false,training:true});
      g.frozenAI=true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false;
      const p=g.player;
      if(p){ p.alive=true; p.hp=100; p.switchT=0; p.pendingSlot=-1; p.slot=0; p.applySlot(0); p.lastFireT=-99; p.adsK=0; p.adsHeld=false; }
      return {ok:ok!==false,state:g.state,hasP:!!p,touch:!!g.isTouch};
    })())`));
    chk('手机：真实 TDM 开局成功，isTouch=true', setup.ok && setup.state === 'battle' && setup.hasP && setup.touch === true, setup);
    await b.wait(500);

    const mob = J(await b.ev(`JSON.stringify((()=>{
      const g=G.Game, p=g.player, ui=G.UI, out={};
      if(!ui.__t160){
        const orig=ui.toast.bind(ui);
        ui.__t160={orig,calls:[]};
        ui.toast=function(m){ ui.__t160.calls.push(String(m)); return orig(m); };
      }
      ui.__t160.calls.length=0;
      const box=document.getElementById('toast'); if(box) box.innerHTML='';
      const ba=document.getElementById('btnADS');
      out.touchOn=document.getElementById('touch').classList.contains('on');
      out.btnAdsVisible=!!(ba && getComputedStyle(ba).display!=='none' && ba.offsetWidth>0);
      // 触屏开镜键仍可切换 ADS 状态与高亮
      out.ads0=!!p.adsHeld;
      ba.click(); out.ads1=!!p.adsHeld; out.adsOn1=ba.classList.contains('on');
      ba.click(); out.ads2=!!p.adsHeld; out.adsOn2=ba.classList.contains('on');
      // 手机端既有提示保留
      ui.__t160.calls.length=0;
      g.toggleView();
      out.viewCalls=ui.__t160.calls.slice();
      ui.__t160.calls.length=0;
      g.toggleVehicleZoom({alive:true,zoomOn:false});
      out.zoomOnCalls=ui.__t160.calls.slice();
      ui.__t160.calls.length=0;
      g.toggleVehicleZoom({alive:true,zoomOn:true});
      out.zoomOffCalls=ui.__t160.calls.slice();
      out.dom=(document.getElementById('toast')||{innerText:''}).innerText||'';
      return out;
    })())`));
    chk('手机：触屏 HUD 与「开镜」按钮正常显示，点击可切换 ADS 与高亮状态',
      mob.touchOn && mob.btnAdsVisible && mob.ads0 === false && mob.ads1 === true && mob.adsOn1 === true && mob.ads2 === false && mob.adsOn2 === false, mob);
    chk('手机：视角切换与载具 0.5× 变焦提示保留（未误删触屏反馈）',
      mob.viewCalls.some(x => x.includes('已切换第')) &&
      mob.zoomOnCalls.some(x => x.includes('0.5× 变焦开启')) &&
      mob.zoomOffCalls.some(x => x.includes('0.5× 变焦关闭')), { view: mob.viewCalls, on: mob.zoomOnCalls, off: mob.zoomOffCalls });
    await b.shot(DIR + 't160_mobile_touch.png');
    chk('手机：全流程 0 页面异常、0 TaCZ 运行时错误',
      b.errors.length === 0 && J(await b.ev('JSON.stringify(G.TaczRuntime.errors)')).length === 0,
      { errors: b.errors.slice(0, 3), rt: await b.ev('JSON.stringify(G.TaczRuntime.errors)') });
  } catch (e) { chk('手机触控回归流程无异常', false, String(e && e.stack || e)); }
  await b.close();
}

console.log(`\n[t160] PASS ${pass} / FAIL ${fail} / SKIP ${skip}`);
if (fail) { console.error('FAILED:', fails.join(' | ')); process.exit(1); }