// 第 92 批验收：
// ① 地面载具除小型突击车（jeep）外装甲强度 ×3：tank 4800 / ifv 3300 / mlrs 2550（jeep 900、heli 900 不变）；
// ② 坦克 / 步战车：1 号键主炮、2 号键同轴机枪（独立冷却与专属音效）；武装直升机：1 号机炮、2 号火箭弹、3 号可锁定目标的地狱火导弹（自动锁定敌方载具/步兵、追踪飞行、命中爆炸）；
// ③ 载具中鼠标右键切换 0.5× 变焦（FOV ×0.5），触屏「开镜」与 HUD 变焦键同效；载具 HUD 显示武器槽/变焦/锁定状态。
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
const __HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__HERE, '../..');
const FILE = path.join(ROOT, '使命行动.html');
const DIR = path.join(ROOT, 'tests', 'screenshots') + path.sep;
const url = pathToFileURL(FILE).href;
const HTML = fs.readFileSync(FILE, 'utf8');
const J = s => JSON.parse(s);
let pass = 0, fail = 0; const fails = [];
const chk = (name, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + name + (ok ? '' : ' :: ' + JSON.stringify(info))); if (ok) pass++; else { fail++; fails.push(name); } };

// ---------- 静态源码检查 ----------
chk('源码：地面非小型载具装甲 ×3（tank 4800 / ifv 3300 / mlrs 2550），jeep 900 / heli 900 保持不变',
  /id: 'tank'[^\n]*hp: 4800/.test(HTML) && /id: 'ifv'[^\n]*hp: 3300/.test(HTML) && /id: 'mlrs'[^\n]*hp: 2550/.test(HTML) && /id: 'jeep'[^\n]*hp: 900/.test(HTML) && /id: 'heli'[^\n]*hp: 900/.test(HTML));
chk('源码：载具武器槽表 VEH_WEAPONS 与 1/2/3 切换逻辑、右键 0.5× 变焦、地狱火锁定方法均已写入',
  /G\.VEH_WEAPONS = \{/.test(HTML) && /selectVehicleWeapon\(p\.vehicle/.test(HTML) && /toggleVehicleZoom\(p\.vehicle\)/.test(HTML) && /updateHeliLock\(dt, v, p\)/.test(HTML) && /hellfireDmg: 340/.test(HTML) && /kind === 'hellfire'/.test(HTML) && /0\.5× 变焦/.test(HTML));
chk('源码：新增专属音效 vehTankMg / vehIfvMg / vehHeliMissile 及 case 音色（与主炮/火箭弹区分）',
  /mg: 'vehTankMg'/.test(HTML) && /mg: 'vehIfvMg'/.test(HTML) && /missile: 'vehHeliMissile'/.test(HTML) && /case 'vehTankMg':/.test(HTML) && /case 'vehIfvMg':/.test(HTML) && /case 'vehHeliMissile':/.test(HTML));

async function run(tag, cfg) {
  console.log('==== ' + tag + ' ====');
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait;
  try {
    await ev(`localStorage.removeItem('cod_op_save_v1');`).catch(() => {});
    await b.nav(url);
    for (let i = 0; i < 200; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    chk(tag + ' 启动无脚本错误（固定随机种子）', b.errors.length === 0, b.errors.slice(0, 3));

    // ---------- ① 数据：装甲强度与武器槽定义 ----------
    const dat = J(await ev(`JSON.stringify((()=>{
      const V={}; G.VEHICLES.forEach(v=>V[v.id]=v);
      return {
        hp:{tank:V.tank.hp, ifv:V.ifv.hp, mlrs:V.mlrs.hp, jeep:V.jeep.hp, heli:V.heli.hp},
        old:{tank:1600, ifv:1100, mlrs:850},
        weapons:Object.fromEntries(Object.keys(G.VEH_WEAPONS).map(k=>[k,G.VEH_WEAPONS[k].map(w=>({slot:w.slot,name:w.name,short:w.short,lock:!!w.lock}))])),
        heli:{dmg:V.heli.dmg, rocketDmg:V.heli.rocketDmg, hfDmg:V.heli.hellfireDmg, hfCd:V.heli.hellfireCd, hfSpeed:V.heli.hellfireSpeed, hfRange:V.heli.hellfireRange, lockT:V.heli.hellfireLockT},
        tankMg:{dmg:V.tank.mgDmg, cd:V.tank.mgCd, speed:V.tank.mgSpeed}, ifvMg:{dmg:V.ifv.mgDmg, cd:V.ifv.mgCd, speed:V.ifv.mgSpeed},
        sfx:G.VEH_SFX
      };
    })())`));
    chk(tag + ' 装甲数据：tank 4800 = 1600×3、ifv 3300 = 1100×3、mlrs 2550 = 850×3；小型车 jeep 900 与直升机 heli 900 不加倍',
      dat.hp.tank === dat.old.tank * 3 && dat.hp.ifv === dat.old.ifv * 3 && dat.hp.mlrs === dat.old.mlrs * 3 && dat.hp.jeep === 900 && dat.hp.heli === 900, dat.hp);
    chk(tag + ' 武器槽定义：坦克/步战车 = 1 主炮 + 2 同轴机枪；直升机 = 1 机炮 + 2 火箭弹 + 3 地狱火导弹（lock）；jeep/mlrs 仅 1 号',
      dat.weapons.tank.length === 2 && /主炮/.test(dat.weapons.tank[0].name) && /机枪/.test(dat.weapons.tank[1].name) &&
      dat.weapons.ifv.length === 2 && /主炮/.test(dat.weapons.ifv[0].name) && /机枪/.test(dat.weapons.ifv[1].name) &&
      dat.weapons.heli.length === 3 && /机炮/.test(dat.weapons.heli[0].name) && /火箭弹/.test(dat.weapons.heli[1].name) && /地狱火/.test(dat.weapons.heli[2].name) && dat.weapons.heli[2].lock === true &&
      dat.weapons.jeep.length === 1 && dat.weapons.mlrs.length === 1, dat.weapons);
    chk(tag + ' 新增专属音效映射：tank.mg=vehTankMg、ifv.mg=vehIfvMg、heli.missile=vehHeliMissile（且与原有 fire/rocket 不同）',
      dat.sfx.tank.mg === 'vehTankMg' && dat.sfx.ifv.mg === 'vehIfvMg' && dat.sfx.heli.missile === 'vehHeliMissile' && new Set([dat.sfx.tank.fire, dat.sfx.tank.mg, dat.sfx.ifv.fire, dat.sfx.ifv.mg, dat.sfx.heli.fire, dat.sfx.heli.rocket, dat.sfx.heli.missile]).size === 7, dat.sfx);

    // 启动装甲战场（关闭智能战斗，隔离人机，便于精确驱动）
    const t1 = J(await ev(`JSON.stringify((()=>{
      const g=G.Game;
      try { if(g.state!=='menu') g.quitBattle(true); } catch(e){}
      g.startBattle({mode:'armor',mapId:'armorfield',diff:1,ranked:false,training:false});
      g.frozenAI=false; g.playerLocked=false; g.subState='playing'; g.countdown=0; g.paused=false;
      const p=g.player; p.alive=true; p.hp=p.maxHp; p.smart=false; p.autoBattle=false; p.autoPath=false;
      for(const a of g.actors) if(a.isBot) a.alive=false;
      window.__K=(type,code)=>window.dispatchEvent(new KeyboardEvent(type,{code,key:code,bubbles:true,cancelable:true}));
      window.__clearShots=()=>{ for(const s of (g.vehShots||[])) { try { g.fxGroup.remove(s.grp); } catch(e){} } if(g.vehShots) g.vehShots.length=0; };
      const res={started:g.mode==='armor'&&g.subState==='playing', pVeh:!!p.vehicle, auto:g.playerAutoVehicleOn(p), veh:g.vehicles.length, types:[...new Set(g.vehicles.map(v=>v.type))].sort()};
      return res;
    })())`));
    chk(tag + ' 装甲战场启动：10 辆载具 5 类、玩家未上车、智能战斗关闭', t1.started && !t1.pVeh && !t1.auto && t1.veh === 10 && t1.types.length === 5, t1);

    // ---------- ② 坦克 / 步战车：1 主炮、2 同轴机枪、独立冷却 ----------
    const tk = J(await ev(`JSON.stringify((()=>{
      const g=G.Game,p=g.player,out={}; const K=window.__K, clear=window.__clearShots;
      const v=g.vehicles.find(x=>x.def.id==='tank');
      out.entered=!!g.enterVehicle(p,v); out.hp0={hp:v.hp,max:v.maxHp}; out.defSel=v.selWeapon;
      // 默认 1 号：120mm 主炮
      v.fireCd=0; v.mgCd=0; v.mainCd=0; v.hellfireCd=0; clear(); g.vehicleFire(v,p,false);
      out.s1={n:g.vehShots.length, kind:g.vehShots[0]&&g.vehShots[0].kind, dmg:g.vehShots[0]&&g.vehShots[0].dmg, fcd:+v.fireCd.toFixed(3), mg:+v.mgCd.toFixed(3)};
      clear(); v.fireCd=0;
      // 2 号键切换 → 同轴机枪，且不消耗主炮冷却
      K('keydown','Digit2'); K('keyup','Digit2'); out.sel2=v.selWeapon;
      g.vehicleFire(v,p,false);
      out.s2={n:g.vehShots.length, kind:g.vehShots[0]&&g.vehShots[0].kind, dmg:g.vehShots[0]&&g.vehShots[0].dmg, splash:g.vehShots[0]&&g.vehShots[0].splash, fcd:+v.fireCd.toFixed(3), mg:+v.mgCd.toFixed(3), speed:g.vehShots[0]&&g.vehShots[0].speed};
      clear(); v.mgCd=0; v.fireCd=0;
      // 1 号键切回主炮
      K('keydown','Digit1'); K('keyup','Digit1'); out.sel1=v.selWeapon;
      // 3 号键（坦克没有 3 号槽）应被拒绝并保持 1 号
      K('keydown','Digit3'); K('keyup','Digit3'); out.selAfter3=v.selWeapon;
      // 真实帧：按住左键（fireHeld）由 updateVehicles 调用当前槽位开火
      v.selWeapon=1; v.fireCd=0; v.mgCd=0; p.fireHeld=true; g.updateVehicles(0.016); p.fireHeld=false;
      out.hold={n:g.vehShots.length, kind:g.vehShots[0]&&g.vehShots[0].kind, fcd:+v.fireCd.toFixed(2)};
      clear(); v.fireCd=0; v.mgCd=0;
      // HUD：武器按钮 / 激活态 / 变焦键
      G.UI.frameHud(0.016);
      const vh=document.getElementById('vehHint');
      out.hud={txt:vh.innerText, slots:[...vh.querySelectorAll('[data-vslot]')].map(b=>({s:b.dataset.vslot,on:b.classList.contains('on'),t:b.innerText})), zoomBtn:!!vh.querySelector('[data-vzoom]'), lock:document.getElementById('vehLock').className};
      out.pslot=p.slot;
      return out;
    })())`));
    chk(tag + ' M1 坦克上车：装甲 4800 / 4800，默认选中 1 号主炮', tk.entered && tk.hp0.hp === 4800 && tk.hp0.max === 4800 && tk.defSel === 1, tk.hp0);
    chk(tag + ' 坦克 1 号主炮：发射 120mm 炮弹（shell / 210 伤害 / 溅射 6.2），进入主炮装填且机枪冷却不受影响',
      tk.s1.n === 1 && tk.s1.kind === 'shell' && tk.s1.dmg === 210 && tk.s1.fcd > 2.2 && tk.s1.fcd <= 2.36 && tk.s1.mg === 0, tk.s1);
    chk(tag + ' 坦克 2 号键切换同轴机枪：发射 racer（18 伤害 / 无溅射 / 150 速度），独立机枪冷却且不阻塞主炮',
      tk.sel2 === 2 && tk.s2.n === 1 && tk.s2.kind === 'racer' && tk.s2.dmg === 18 && tk.s2.splash === 0 && tk.s2.speed === 150 && tk.s2.fcd === 0 && tk.s2.mg > 0.07 && tk.s2.mg <= 0.09, tk.s2);
    chk(tag + ' 坦克 1 号键切回主炮；3 号键无对应武器被拒绝（保持 1 号），1/2/3 键不再切换人物武器槽', tk.sel1 === 1 && tk.selAfter3 === 1 && tk.pslot === 0, { sel1: tk.sel1, after3: tk.selAfter3, pslot: tk.pslot });
    chk(tag + ' 坦克按住左键（fireHeld）真实帧触发主炮发射（updateVehicles → vehicleFire 当前槽位）', tk.hold.n >= 1 && tk.hold.kind === 'shell' && tk.hold.fcd > 2.2, tk.hold);
    chk(tag + ' 坦克 HUD：显示 1 主炮 / 2 机枪 / 🔭 0.5×，当前槽位高亮，电脑端不再输出键位操作提示（触屏保留点武器键切换）',
      tk.hud.slots.length === 2 && tk.hud.slots[0].s === '1' && tk.hud.slots[0].on === true && tk.hud.slots[1].s === '2' && tk.hud.slots[1].on === false && tk.hud.zoomBtn === true && /主炮/.test(tk.hud.txt) && /机枪/.test(tk.hud.txt) && /0\.5×/.test(tk.hud.txt) && !/右键变焦|左键开火/.test(tk.hud.txt), tk.hud);

    await b.shot(DIR + `t143_${cfg.m ? 'mb' : 'pc'}_tank.png`);

    // 步战车：1 主炮 / 2 同轴机枪；快捷车/火箭炮仅 1 号
    const iv = J(await ev(`JSON.stringify((()=>{
      const g=G.Game,p=g.player,out={}; const K=window.__K, clear=window.__clearShots;
      if(p.vehicle) g.exitVehicle(p,false); clear();
      const v=g.vehicles.find(x=>x.def.id==='ifv'); v.alive=true; v.hp=v.maxHp;
      g.enterVehicle(p,v); out.hp0={hp:v.hp,max:v.maxHp}; out.exitReset={tankSel:g.vehicles.find(x=>x.def.id==='tank').selWeapon, tankZoom:g.vehicles.find(x=>x.def.id==='tank').zoomOn};
      v.fireCd=0; v.mgCd=0; g.vehicleFire(v,p,false);
      out.s1={kind:g.vehShots[0]&&g.vehShots[0].kind, dmg:g.vehShots[0]&&g.vehShots[0].dmg, fcd:+v.fireCd.toFixed(2), mg:+v.mgCd.toFixed(2)};
      clear(); v.fireCd=0; K('keydown','Digit2'); K('keyup','Digit2'); out.sel2=v.selWeapon; g.vehicleFire(v,p,false);
      out.s2={kind:g.vehShots[0]&&g.vehShots[0].kind, dmg:g.vehShots[0]&&g.vehShots[0].dmg, splash:g.vehShots[0]&&g.vehShots[0].splash, speed:g.vehShots[0]&&g.vehShots[0].speed, fcd:+v.fireCd.toFixed(2), mg:+v.mgCd.toFixed(3)};
      clear(); g.exitVehicle(p,false);
      // jeep
      const jv=g.vehicles.find(x=>x.def.id==='jeep'); jv.alive=true; jv.hp=jv.maxHp; g.enterVehicle(p,jv); jv.fireCd=0; jv.mgCd=0;
      K('keydown','Digit2'); K('keyup','Digit2'); out.jeepSel2=jv.selWeapon; g.vehicleFire(jv,p,false); out.jeep={kind:g.vehShots[0]&&g.vehShots[0].kind, dmg:g.vehShots[0]&&g.vehShots[0].dmg}; clear(); g.exitVehicle(p,false);
      // mlrs
      const mv=g.vehicles.find(x=>x.def.id==='mlrs'); mv.alive=true; mv.hp=mv.maxHp; g.enterVehicle(p,mv); mv.fireCd=0; mv.burstLeft=0;
      K('keydown','Digit2'); K('keyup','Digit2'); out.mlrsSel2=mv.selWeapon; g.vehicleFire(mv,p,false); out.mlrs={burst:mv.burstLeft, fcd:+mv.fireCd.toFixed(2)}; mv.burstLeft=0; clear(); g.exitVehicle(p,false);
      return out;
    })())`));
    chk(tag + ' CV-90 步战车装甲 3300 / 3300（×3）；下车后上一辆坦克自动复位 1 号武器、变焦关闭',
      iv.hp0.hp === 3300 && iv.hp0.max === 3300 && iv.exitReset.tankSel === 1 && iv.exitReset.tankZoom === false, { hp: iv.hp0, reset: iv.exitReset });
    chk(tag + ' 步战车 1 号主炮（shell / 40 伤害 / 装填）与 2 号同轴机枪（racer / 15 伤害 / 无溅射 / 160 速度 / 独立冷却）',
      iv.s1.kind === 'shell' && iv.s1.dmg === 40 && iv.s1.fcd > 0.22 && iv.s2.kind === 'racer' && iv.s2.dmg === 15 && iv.s2.splash === 0 && iv.s2.speed === 160 && iv.s2.fcd === 0 && iv.s2.mg > 0.06 && iv.s2.mg <= 0.075, iv);
    chk(tag + ' 猛士突击车（小型车）保持单武器：2 号键被拒绝，12.7mm 重机枪正常发射；M270 保持单武器齐射（4 发待发）',
      iv.jeepSel2 === 1 && iv.jeep.kind === 'racer' && iv.jeep.dmg === 26 && iv.mlrsSel2 === 1 && iv.mlrs.burst === 4 && iv.mlrs.fcd > 2.5, { jeep: iv.jeep, jeepSel2: iv.jeepSel2, mlrs: iv.mlrs, mlrsSel2: iv.mlrsSel2 });

    // ---------- ③ 右键 0.5× 变焦（坦克） + 触屏按钮 + 步战 ADS 回归 ----------
    const zm = J(await ev(`JSON.stringify((()=>{
      const g=G.Game,p=g.player,out={}; const K=window.__K, clear=window.__clearShots;
      const v=g.vehicles.find(x=>x.def.id==='tank'); v.alive=true; v.hp=v.maxHp; g.enterVehicle(p,v);
      v.zoomOn=false; v.zoomK=0; p.adsHeld=false; g.camera.fov=(G.S.settings.fov||76)*1.04; g.playerLocked=false; g.frozenAI=false;
      const base=(G.S.settings.fov||76)*1.04; out.base=+base.toFixed(3);
      const md=()=>g.canvas.dispatchEvent(new MouseEvent('mousedown',{button:2,bubbles:true,cancelable:true}));
      // 右键第一次：开 0.5× 变焦；不改变人物 ADS
      md(); out.on1=v.zoomOn; out.ads1=p.adsHeld;
      for(let i=0;i<35;i++) g.updatePlayerVehicle(0.03,p);
      out.fov1=+g.camera.fov.toFixed(3); out.zk1=+(v.zoomK||0).toFixed(3);
      // HUD 变焦高亮
      g.updateVehicles(0.016); G.UI.frameHud(0.016); const zb=document.querySelector('#vehHint [data-vzoom]');
      out.zoomHud={on:!!(zb&&zb.classList.contains('on')), txt:zb&&zb.innerText, hint:document.getElementById('vehHint').innerText};
      // 右键第二次：关闭变焦，FOV 回到基准
      md(); out.on2=v.zoomOn;
      for(let i=0;i<45;i++) g.updatePlayerVehicle(0.03,p);
      out.fov2=+g.camera.fov.toFixed(3); out.zk2=+(v.zoomK||0).toFixed(3);
      // HUD 变焦按钮点击（触屏 / 鼠标同样可用）
      zb.click(); out.btnZoomOn=v.zoomOn; G.UI.frameHud(0.016); document.querySelector('#vehHint [data-vzoom]').click(); out.btnZoomOff=v.zoomOn;
      // HUD 武器槽按钮点击切换（触屏点选）
      G.UI.frameHud(0.016); document.querySelector('#vehHint [data-vslot="2"]').click(); out.btnSlot2=v.selWeapon; G.UI.frameHud(0.016); document.querySelector('#vehHint [data-vslot="1"]').click(); out.btnSlot1=v.selWeapon;
      // 下车后右键恢复人物开镜切换
      g.exitVehicle(p,false); out.exitZoom={zoomOn:v.zoomOn, zoomK:+v.zoomK.toFixed(2), ads:p.adsHeld};
      md(); out.footAds1=p.adsHeld; md(); out.footAds2=p.adsHeld;
      return out;
    })())`));
    chk(tag + ' 车辆中鼠标右键切换 0.5× 变焦：开启后 FOV ≈ 基准×0.5（=0.5 倍视野变焦），不改变人物 ADS 状态',
      zm.on1 === true && zm.ads1 === false && Math.abs(zm.fov1 - zm.base * 0.5) <= 0.6 && zm.zk1 > 0.98, zm);
    chk(tag + ' 再次右键关闭变焦：FOV 平滑回到基准值；HUD 变焦键同步高亮/取消并显示 0.5×',
      zm.on2 === false && Math.abs(zm.fov2 - zm.base) <= 0.6 && zm.zk2 < 0.02 && zm.zoomHud.on === true && /0\.5×/.test(zm.zoomHud.txt || '') && /0\.5×/.test(zm.zoomHud.hint || ''), { on2: zm.on2, fov2: zm.fov2, base: zm.base, zk2: zm.zk2, hud: zm.zoomHud });
    chk(tag + ' 载具 HUD 变焦按钮 / 武器槽按钮可点击：点 🔭 切换变焦、点「2 机枪」切 2 号、点「1 主炮」切回 1 号',
      zm.btnZoomOn === true && zm.btnZoomOff === false && zm.btnSlot2 === 2 && zm.btnSlot1 === 1, { zOn: zm.btnZoomOn, zOff: zm.btnZoomOff, s2: zm.btnSlot2, s1: zm.btnSlot1 });
    chk(tag + ' 下车时自动关闭载具变焦并复位；步行鼠标右键仍为人物「单击开镜 / 再按收镜」',
      zm.exitZoom.zoomOn === false && zm.exitZoom.zoomK === 0 && zm.footAds1 === true && zm.footAds2 === false, { exit: zm.exitZoom, ads1: zm.footAds1, ads2: zm.footAds2 });

    // ---------- ④ 武装直升机：1 机炮 / 2 火箭弹 / 3 地狱火锁定导弹 ----------
    const hl = J(await ev(`JSON.stringify((()=>{
      const g=G.Game,p=g.player,out={}; const K=window.__K, clear=window.__clearShots;
      if(p.vehicle) g.exitVehicle(p,false);
      p.alive=true; p.hp=p.maxHp; p.smart=false; p.autoBattle=false; p.autoPath=false;
      // 隔离目标：保留直升机与一辆敌方步战车
      for(const x of g.vehicles){ if(x.def.id!=='heli' && x.def.id!=='ifv') x.alive=false; }
      const v=g.vehicles.find(x=>x.def.id==='heli'); v.alive=true; v.hp=v.maxHp; v.pos.set(0,0,0); v.yaw=0; v.aimYaw=0; v.aimPitch=0; v.vel.x=0; v.vel.z=0; v.faceYaw=0;
      const tv=g.vehicles.find(x=>x.def.id==='ifv'); tv.alive=true; tv.hp=tv.maxHp; tv.maxHp=3300; tv.team=1; tv.driver=null; tv.pos.set(0,0,-26); tv.hitFlash=0;
      for(const a of g.actors) if(a!==p){ a.alive=false; a.vehicle=null; }
      p.yaw=0; p.pitch=0; p.adsHeld=false; p.fireHeld=false;
      out.entered=!!g.enterVehicle(p,v); out.hp0={hp:v.hp,max:v.maxHp}; out.sel=v.selWeapon;
      // 第 122 批：直升机改为地面载具（y 恒为 0）。本用例只验证锁定锥/进度/追踪，遮挡 LOS 由其它用例覆盖，故隔离视线。
      const __los=g.losBetween; g.losBetween=()=>true;
      v.pos.set(0,0,0); v.yaw=0; v.aimYaw=0; v.aimPitch=0; p.yaw=0; p.pitch=0;
      // 1 号机炮
      v.fireCd=0; v.mainCd=0; v.hellfireCd=0; v.mgCd=0; clear(); g.vehicleFire(v,p,false);
      out.s1={n:g.vehShots.length, kind:g.vehShots[0]&&g.vehShots[0].kind, dmg:g.vehShots[0]&&g.vehShots[0].dmg, fcd:+v.fireCd.toFixed(3), main:+v.mainCd.toFixed(2), hf:+v.hellfireCd.toFixed(2)};
      clear(); v.fireCd=0; v.mainCd=0; v.hellfireCd=0;
      // 2 号火箭弹
      K('keydown','Digit2'); K('keyup','Digit2'); out.sel2=v.selWeapon; g.vehicleFire(v,p,false);
      out.s2={n:g.vehShots.length, kind:g.vehShots[0]&&g.vehShots[0].kind, dmg:g.vehShots[0]&&g.vehShots[0].dmg, splash:g.vehShots[0]&&g.vehShots[0].splash, fcd:+v.fireCd.toFixed(2), main:+v.mainCd.toFixed(2), hf:+v.hellfireCd.toFixed(2), rk:+((v.rkCd||0)).toFixed(2), ammo:v.rkAmmo};
      clear(); v.fireCd=0; v.mainCd=0; v.hellfireCd=0;
      // 3 号地狱火：先瞄准
      K('keydown','Digit3'); K('keyup','Digit3'); out.sel3=v.selWeapon;
      const aimP=Math.atan2(1.25-(v.pos.y+0.6),26);
      p.yaw=0; p.pitch=aimP; v.aimYaw=0; v.aimPitch=aimP; v.yaw=0; v.faceYaw=0;
      // 锁定过程：首次 0.2s 进度约 36%，0.4s 内未锁定，≥0.55s 锁定
      g.updateHeliLock(0.01,v,p); out.l0={prog:+(v.lockProg||0).toFixed(3), locked:!!v.locked, hasT:!!v.lockTarget};
      g.updateHeliLock(0.2,v,p); out.l1={prog:+(v.lockProg||0).toFixed(3), locked:!!v.locked};
      g.updateHeliLock(0.2,v,p); out.l2={prog:+(v.lockProg||0).toFixed(3), locked:!!v.locked};
      g.updateHeliLock(0.2,v,p); out.l3={prog:+(v.lockProg||0).toFixed(3), locked:!!v.locked, type:v.lockType, isTv:v.lockTarget===tv};
      const li=g.heliLockInfo(v); out.info={name:li.name, locked:li.locked, kind:li.kind, active:li.active, prog:li.prog, hasT:!!li.target};
      g.updateVehicles(0.016); G.UI.frameHud(0.016);
      const vl=document.getElementById('vehLock'); const vh=document.getElementById('vehHint');
      out.hud={lockCls:vl.className, lockTxt:vl.innerText, hintTxt:vh.innerText, slot3:[...vh.querySelectorAll('[data-vslot]')].map(b=>({s:b.dataset.vslot,on:b.classList.contains('on'),t:b.innerText}))};
      // 发射地狱火（追踪）
      v.hellfireCd=0; clear(); const hpBefore=tv.hp; out.fire=g.vehicleFire(v,p,false);
      const sh=g.vehShots[g.vehShots.length-1];
      out.sh={n:g.vehShots.length, kind:sh&&sh.kind, dmg:sh&&sh.dmg, splash:sh&&sh.splash, vehMul:sh&&sh.vehMul, homing:!!(sh&&sh.homing), isTv:!!(sh&&sh.homing===tv), hk:sh&&sh.homingKind, turn:sh&&sh.turnRate, speed:sh&&sh.speed, maxSpeed:sh&&sh.maxSpeed, life:sh&&sh.life};
      out.reFire=g.vehicleFire(v,p,false); out.cdAfter=+v.hellfireCd.toFixed(2);
      // 让导弹偏到目标右侧 5m 且朝正北，验证追踪转向并命中
      if(sh){ sh.pos.set(5,11.2,0); sh.dir.set(0,0,-1); }
      let steps=0, turnedNeg=false, maxSpeed=0;
      for(let i=0;i<260 && g.vehShots.length;i++){ if(g.vehShots[0]){ if(g.vehShots[0].dir.x < -0.02) turnedNeg=true; if(g.vehShots[0].speed>maxSpeed) maxSpeed=g.vehShots[0].speed; } g.updateVehShots(0.05); steps++; }
      out.homing={steps, turnedNeg, maxSpeed:+maxSpeed.toFixed(2), remain:g.vehShots.length, hpBefore:+hpBefore.toFixed(1), hpAfter:+tv.hp.toFixed(1), dmg:+(hpBefore-tv.hp).toFixed(1), tvAlive:tv.alive};
      // 切换武器清除锁定
      g.selectVehicleWeapon(v,2,true); g.updateHeliLock(0.1,v,p);
      out.clearLock={sel:v.selWeapon, locked:!!v.locked, hasT:!!v.lockTarget, prog:+(v.lockProg||0).toFixed(2)};
      // 未锁定直射（瞄准远处天空/反向，确保无锁定）
      g.selectVehicleWeapon(v,3,true); v.lockTarget=null; v.lockType=null; v.lockProg=0; v.locked=false; p.pitch=-0.55; v.aimPitch=-0.55; g.updateHeliLock(0.05,v,p); clear(); v.hellfireCd=0;
      out.unguidedFire=g.vehicleFire(v,p,false); const ush=g.vehShots[g.vehShots.length-1]; out.unguided={kind:ush&&ush.kind, homing:!!(ush&&ush.homing), n:g.vehShots.length};
      clear();
      // 锁定锥拒绝：目标在身后（+Z）不锁定
      tv.alive=true; tv.hp=tv.maxHp; tv.team=1; tv.pos.set(0,0,26); p.yaw=0; p.pitch=0; v.aimYaw=0; v.aimPitch=0;
      for(let i=0;i<15;i++) g.updateHeliLock(0.08,v,p);
      out.behind={hasT:!!v.lockTarget, locked:!!v.locked, prog:+(v.lockProg||0).toFixed(2)};
      // 锁定步兵目标（敌方 actor）：先把敌方步战车移出锁定范围，避免优先锁定载具
      tv.alive=false; tv.pos.set(0,0,200); const ta=g.actors.find(a=>a!==p); if(ta){ ta.alive=true; ta.vehicle=null; ta.team=1; ta.name=ta.name||'灰狼'; ta.pos.set(0,0,-20); }
      v.pos.set(0,0,0); v.aimYaw=0; p.yaw=0;
      const aimP2=Math.atan2((ta?ta.pos.y+1.15:1.15)-(v.pos.y+0.6),20); p.pitch=aimP2; v.aimPitch=aimP2;
      g.updateHeliLock(0.01,v,p); g.updateHeliLock(0.3,v,p); g.updateHeliLock(0.3,v,p);
      out.actorLock={locked:!!v.locked, type:v.lockType, name:v.lockName, isTa:v.lockTarget===ta, info:g.heliLockInfo(v).name};
      G.UI.frameHud(0.016); out.actorLock.hud=document.getElementById('vehLock').innerText;
      // 目标被摧毁/消失 → 解锁
      if(ta){ ta.alive=false; } g.updateHeliLock(0.1,v,p);
      out.lost={locked:!!v.locked, hasT:!!v.lockTarget, prog:+(v.lockProg||0).toFixed(2)};
      g.losBetween=__los;
      g.exitVehicle(p,false);
      return out;
    })())`));
    chk(tag + ' AH-64 武装直升机装甲保持 900 / 900（非地面载具不加倍），默认 1 号机炮', hl.entered && hl.hp0.hp === 900 && hl.hp0.max === 900 && hl.sel === 1, hl.hp0);
    chk(tag + ' 直升机 1 号机炮：racer / 22 伤害，只消耗机炮冷却（火箭/地狱火冷却保持 0）',
      hl.s1.n === 1 && hl.s1.kind === 'racer' && hl.s1.dmg === 22 && hl.s1.fcd > 0.09 && hl.s1.main === 0 && hl.s1.hf === 0, hl.s1);
    chk(tag + ' 直升机 2 号键切换火箭弹：rocket / 95 伤害 / 4.6 溅射，第 124 批改为火箭巢连发：消耗 rkCd 0.2s 且弹舱 12→11（机炮/地狱火不受影响）',
      hl.sel2 === 2 && hl.s2.n === 1 && hl.s2.kind === 'rocket' && hl.s2.dmg === 95 && hl.s2.splash === 4.6 && hl.s2.rk > 0.15 && hl.s2.rk <= 0.2 && hl.s2.ammo === 11 && hl.s2.main === 0 && hl.s2.fcd === 0 && hl.s2.hf === 0, hl.s2);
    chk(tag + ' 直升机 3 号键切换地狱火导弹：对正前方敌方步战车自动锁定，0.2s 进度 36%、0.4s 未锁定、0.6s 锁定（目标=敌方 CV-90）',
      hl.sel3 === 3 && hl.l0.hasT && !hl.l0.locked && hl.l1.prog > 0.3 && hl.l1.prog < 0.5 && hl.l1.locked === false && hl.l2.locked === false && hl.l3.locked === true && hl.l3.type === 'veh' && hl.l3.isTv === true && Math.abs(hl.l3.prog - 1) < 1e-6, { l0: hl.l0, l1: hl.l1, l2: hl.l2, l3: hl.l3 });
    chk(tag + ' 锁定信息 heliLockInfo：名称「敌方 CV-90 步战车」、locked=true、kind=veh、active=true',
      hl.info.locked && hl.info.kind === 'veh' && hl.info.active && hl.info.hasT && /^敌方 CV-90 步战车$/.test(hl.info.name), hl.info);
    chk(tag + ' HUD 锁定反馈：vehLock 显示「🔒 已锁定：敌方 CV-90 步战车」并带 locked 高亮，3 号武器键高亮带 🔒（电脑端不输出「左键发射」）',
      /on/.test(hl.hud.lockCls) && /locked/.test(hl.hud.lockCls) && /已锁定：敌方 CV-90 步战车/.test(hl.hud.lockTxt) && !/左键发射/.test(hl.hud.lockTxt) && (!/地狱火/.test(hl.hud.lockTxt) || /点发射地狱火/.test(hl.hud.lockTxt)) && hl.hud.slot3.length === 3 && hl.hud.slot3[2].s === '3' && hl.hud.slot3[2].on === true && /🔒/.test(hl.hud.slot3[2].t) && /已锁定/.test(hl.hud.hintTxt), hl.hud);
    chk(tag + ' 发射地狱火：hellfire 弹种 / 340 伤害 / 5.4 溅射 / vehMul 1.5 / 追踪锁定目标 / 转向率 2.9 / 初速 24→最高 48',
      hl.fire === true && hl.sh.n === 1 && hl.sh.kind === 'hellfire' && hl.sh.dmg === 340 && hl.sh.splash === 5.4 && hl.sh.vehMul === 1.5 && hl.sh.homing && hl.sh.isTv && hl.sh.hk === 'veh' && hl.sh.turn === 2.9 && hl.sh.speed === 24 && hl.sh.maxSpeed === 48 && hl.sh.life > 7, hl.sh);
    chk(tag + ' 地狱火发射后进入独立冷却（约 4.2s），冷却中再按开火被拒绝',
      hl.reFire === false && hl.cdAfter > 4 && hl.cdAfter <= 4.25, { reFire: hl.reFire, cd: hl.cdAfter });
    chk(tag + ' 地狱火追踪实测：导弹从目标右侧 5m 向目标转向（dir.x 变负）、加速到接近 48m/s、命中造成 >500 伤害并爆炸消失',
      hl.homing.turnedNeg && hl.homing.maxSpeed > 44 && hl.homing.remain === 0 && hl.homing.dmg > 500 && hl.homing.tvAlive === true && hl.homing.steps < 200, hl.homing);
    chk(tag + ' 切换出 3 号武器立即解除锁定并清空进度；未锁定时 3 号键仍可直射地狱火（homing=false）',
      hl.clearLock.sel === 2 && !hl.clearLock.locked && !hl.clearLock.hasT && hl.clearLock.prog === 0 && hl.unguidedFire === true && hl.unguided.kind === 'hellfire' && hl.unguided.homing === false, { clear: hl.clearLock, unguided: hl.unguided });
    chk(tag + ' 锁定锥限制：敌方目标位于机身身后（+Z）不进入锁定；目标为敌方步兵时同样可锁定（lockType=actor）并显示其代号',
      !hl.behind.hasT && !hl.behind.locked && hl.actorLock.locked === true && hl.actorLock.type === 'actor' && hl.actorLock.isTa === true && hl.actorLock.name && /已锁定/.test(hl.actorLock.hud || '') && hl.actorLock.hud.includes(hl.actorLock.name), { behind: hl.behind, actorLock: hl.actorLock });
    chk(tag + ' 锁定目标被击毁/消失后自动解除锁定（不残留锁定框）', !hl.lost.locked && !hl.lost.hasT, hl.lost);

    // 截图（HUD 布局审阅）：直升机锁定 HUD
    await ev(`(()=>{ const g=G.Game,p=g.player; const __los=g.losBetween; g.losBetween=()=>true; const v=g.vehicles.find(x=>x.def.id==='heli'); v.alive=true; v.hp=v.maxHp; v.pos.set(0,0,0); v.yaw=0; v.aimYaw=0; v.aimPitch=0; const tv=g.vehicles.find(x=>x.def.id==='ifv'); tv.alive=true; tv.hp=tv.maxHp; tv.team=1; tv.pos.set(0,0,-26); g.enterVehicle(p,v); g.selectVehicleWeapon(v,3,true); const ap=Math.atan2(1.25-(v.pos.y+0.6),26); p.yaw=0; p.pitch=ap; v.aimYaw=0; v.aimPitch=ap; v.yaw=0; for(let i=0;i<4;i++) g.updateHeliLock(0.2,v,p); G.UI.frameHud(0.016); g.losBetween=__los; return 1; })()`);
    await wait(120);
    await b.shot(DIR + `t143_${cfg.m ? 'mb' : 'pc'}_heli_lock.png`);

    // ---------- ① 实测：装甲 ×3 所需炮弹数 ----------
    const hp = J(await ev(`JSON.stringify((()=>{
      const g=G.Game;
      try { g.quitBattle(true); } catch(e){}
      g.startBattle({mode:'armor',mapId:'armorfield',diff:1,ranked:false,training:false});
      g.subState='playing'; g.countdown=0; g.frozenAI=true; g.playerLocked=false;
      const p=g.player; const out={};
      const mul={tank:0.72,ifv:0.9,mlrs:1.0,jeep:1.15,heli:1.0};
      for(const id of ['tank','ifv','mlrs','jeep','heli']){
        const v=g.vehicles.find(x=>x.def.id===id); v.driver=null; v.alive=true; v.hp=v.maxHp; const max=v.maxHp;
        for(let i=0;i<3;i++) g.damageVehicle(v,210,p,{explosive:true});
        const hpAfter3=v.hp; let n=3; while(v.alive && n<120){ g.damageVehicle(v,210,p,{explosive:true}); n++; }
        out[id]={max, hpAfter3:+hpAfter3.toFixed(1), expectAfter3:+(max-3*210*mul[id]).toFixed(1), shots:n, expectShots:Math.ceil(max/(210*mul[id]))};
      }
      return out;
    })())`));
    chk(tag + ' 实测 120mm 主炮（210 伤害）打各载具：tank 需 32 发、ifv 18 发、mlrs 13 发（均为第 91 批的约 3 倍），jeep 4 发、heli 5 发不变',
      hp.tank.shots === hp.tank.expectShots && hp.ifv.shots === hp.ifv.expectShots && hp.mlrs.shots === hp.mlrs.expectShots && hp.jeep.shots === hp.jeep.expectShots && hp.heli.shots === hp.heli.expectShots &&
      hp.tank.shots === 32 && hp.ifv.shots === 18 && hp.mlrs.shots === 13 && hp.jeep.shots === 4 && hp.heli.shots === 5, hp);
    chk(tag + ' 三发主炮后仍存活且血量符合装甲倍率（tank 4346.4 / ifv 2733 / mlrs 1920；jeep 175.5 / heli 270）',
      Math.abs(hp.tank.hpAfter3 - hp.tank.expectAfter3) < 0.2 && Math.abs(hp.ifv.hpAfter3 - hp.ifv.expectAfter3) < 0.2 && Math.abs(hp.mlrs.hpAfter3 - hp.mlrs.expectAfter3) < 0.2 && Math.abs(hp.jeep.hpAfter3 - hp.jeep.expectAfter3) < 0.2 && Math.abs(hp.heli.hpAfter3 - hp.heli.expectAfter3) < 0.2, hp);
    chk(tag + ' 全程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } catch (e) {
    chk(tag + ' 运行异常', false, String(e && e.stack || e));
  } finally { await b.close(); }
}

await run('pc', { w: 1280, h: 680, m: false });
await run('mobile', { w: 844, h: 390, m: true });
console.log(`\n== 第 92 批专项：${pass} 通过 / ${fail} 失败 ==`);
if (fails.length) console.log('FAILS:', fails);
process.exit(fail ? 1 : 0);
