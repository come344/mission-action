// 第 55 批验收：① 冲刺两套交替动作（单手举枪 / 双手拿枪，第一人称 + 第三人称 + 人机）
//               ② 智能战斗 / 自动战斗未接入行为全部补全（含人机）
//               ③ 禁用模式（爆破/军备/生存）规则边界检查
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
  await p.ev(`localStorage.removeItem('cod_save_v1')`).catch(()=>{});
  await p.nav(url);
  for (let i = 0; i < 150; i++) { if (await p.ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await p.wait(100); }
  // ---------- 0. 默认辅助开关 ----------
  const defs = J(await p.ev(`JSON.stringify({smart:!!G.S.settings.smart, autoBattle:!!G.S.settings.autoBattle, autoPath:!!G.S.settings.autoPath, smartADS:!!G.S.settings.smartADS, smartFire:!!G.S.settings.smartFire})`));
  chk('默认全部辅助开关关闭（智能战斗/自动战斗/自动寻路/智能开镜/自动射击）', !defs.smart && !defs.autoBattle && !defs.autoPath && !defs.smartADS && !defs.smartFire, defs);

  // ---------- 1. 第一人称两套冲刺动作交替 ----------
  await p.ev(`G.S.settings.thirdPerson=false; G.S.settings.smart=true; G.S.settings.smartADS=false; G.S.settings.smartFire=false; G.S.settings.autoPath=false; G.S.settings.autoBattle=false; G.Game.startBattle({mode:'tdm',mapId:'desert',diff:1,ranked:false});`);
  for (let i = 0; i < 150; i++) { if (await p.ev("G.Game.subState==='playing'")) break; await p.wait(100); }
  // 第 104 批：软件渲染/低帧率环境下 2.6s 倒计时可能超过 15s 轮询窗口；若仍在倒计时则直接切入 playing，
  // 本用例只验证冲刺姿态与智能辅助逻辑，不依赖倒计时真实帧数（与 t155 等用例一致）。
  if (await p.ev("G.Game.subState!=='playing'")) await p.ev(`G.Game.subState='playing'; G.Game.countdown=0; G.Game.playerLocked=false; G.Game.frozenAI=false;`);
  await p.wait(200);
  const setPaused = (v) => p.ev(`G.Game.paused=${v};`);
  await setPaused(true);
  const step = (n) => p.ev(`(()=>{const g=G.Game,p=g.player; for(let i=0;i<${n};i++){ g.time+=0.05; g.updatePlayer(0.05); g.syncViewmodel(0.05,false); } return true;})()`);
  await p.ev(`(()=>{const g=G.Game,p=g.player; p.pos.set(-12,0,-18); p.yaw=0; p.pitch=0; p.sprinting=false; p._sprintWas=false; p._sprintStyle=1; g.keys={KeyW:true}; g.input.sprintHeld=true; g.input.sprintTouch=false; g.input.sprintLatch=false; p.stance='stand'; p.slideT=0; p.slideCd=0; p.medT=0; p.reloading=false; p.switchT=0; p.adsK=0; p.smartTarget=null; p.smartThinkT=99; g.canSee=()=>false; })()`);
  await step(14);
  const fp0 = J(await p.ev(`JSON.stringify((()=>{const p=G.Game.player, vm=G.Game.viewRoot; const u=vm.userData||{}; return {sprint:p.sprinting, spd:+p.speedNow.toFixed(2), style:p._sprintStyle, vis:+(p._sprintVis||0).toFixed(2), styVis:+(p._sprintStyVis||0).toFixed(2), one:+(u._spOne||0).toFixed(2), two:+(u._spTwo||0).toFixed(2), vmPos:vm.position.toArray().map(x=>+x.toFixed(3)), vmRot:vm.rotation.toArray().slice(0,3).map(x=>+x.toFixed(3)), spOff:u._spOff, hlVis:u.handL?u.handL.visible:null};})())`));
  chk('第一人称首次冲刺进入「单手举枪」动作（style=0，one 权重高，左手隐藏）', fp0.sprint && fp0.style === 0 && fp0.one > 0.7 && fp0.two < 0.2 && fp0.hlVis === false, fp0);
  await p.ev(`G.Game.input.sprintHeld=false;`); await step(9);
  await p.ev(`G.Game.input.sprintHeld=true;`); await step(14);
  const fp1 = J(await p.ev(`JSON.stringify((()=>{const p=G.Game.player, vm=G.Game.viewRoot; const u=vm.userData||{}; return {sprint:p.sprinting, style:p._sprintStyle, vis:+(p._sprintVis||0).toFixed(2), styVis:+(p._sprintStyVis||0).toFixed(2), one:+(u._spOne||0).toFixed(2), two:+(u._spTwo||0).toFixed(2), vmPos:vm.position.toArray().map(x=>+x.toFixed(3)), vmRot:vm.rotation.toArray().slice(0,3).map(x=>+x.toFixed(3)), spOff:u._spOff, hlVis:u.handL?u.handL.visible:null};})())`));
  const _D75 = 75 * Math.PI / 180;
  chk('第一人称单手举枪枪口朝上 75°（冲刺旋转增量 _spRX≈1.309）', Math.abs(fp0.spOff.rx - _D75) < 0.01 && Math.abs(fp0.spOff.ry - 0.06) < 0.02 && Math.abs(fp0.spOff.rz - 0.14) < 0.02 && fp0.one > 0.7, fp0);
  chk('第一人称再次冲刺切换为「双手拿枪」恢复原先奔跑动作（枪压低在右腰前，左手托枪可见，不再横抱）', fp1.sprint && fp1.style === 1 && fp1.two > 0.7 && fp1.one < 0.2 && fp1.hlVis === true && Math.abs(fp1.vmPos[0] - fp0.vmPos[0]) > 0.08 && Math.abs(fp1.vmPos[1] - fp0.vmPos[1]) > 0.03 && Math.abs(fp1.spOff.rx - (-0.14)) < 0.02 && Math.abs(fp1.spOff.ry - 0.12) < 0.02 && Math.abs(fp1.spOff.rz - 0.22) < 0.02, { fp0, fp1 });
  await p.shot('/tmp/t55_final_fp_style1.png');

  // ---------- 2. 第三人称两套冲刺动作交替（玩家） ----------
  // 第 56 批：贴墙收枪已上线，冲刺姿态断言前临时关闭贴墙收枪，避免玩家已冲到墙边触发收枪姿势干扰姿态判定
  await p.ev(`(()=>{const g=G.Game; window._wallTuckSave=g._wallTuckOff; g._wallTuckOff=true; g.player._wallChkT=0; g.player._wallBlockVis=0; g.player._wallBlockTgt=0; g.player._wallRayT=0;})()`);
  await p.ev(`G.Game.input.sprintHeld=false; G.Game.toggleView(true);`); await step(8);
  await p.ev(`(()=>{const p=G.Game.player; p.pos.set(-12,0,-18); p.yaw=0; p.pitch=0; p.vel.x=0; p.vel.z=0; p.sprinting=false; p._sprintWas=false; p._sprintStyle=1; p.stance='stand'; p.slideT=0; p.medT=0; p.reloading=false; p.switchT=0; G.Game.input.sprintHeld=true;})()`);
  await step(14);
  const tp0 = J(await p.ev(`JSON.stringify((()=>{const p=G.Game.player; const m=p.mesh; const g=m.userData.parts.gun, a=m.userData.parts.arms; return {third:!!G.S.settings.thirdPerson, sprint:p.sprinting, style:p._sprintStyle, styVis:+(p._sprintStyVis||0).toFixed(2), gunPos:g.position.toArray().map(x=>+x.toFixed(3)), gunRot:[g.rotation.x,g.rotation.y,g.rotation.z].map(x=>+x.toFixed(3)), arm0z:+a[0].rotation.z.toFixed(3), arm1z:+a[1].rotation.z.toFixed(3)};})())`));
  await p.ev(`G.Game.input.sprintHeld=false;`); await step(9);
  await p.ev(`(()=>{const p=G.Game.player; p.pos.set(-12,0,-18); p.yaw=0; p.pitch=0; p.vel.x=0; p.vel.z=0; G.Game.input.sprintHeld=true;})()`); await step(14);
  const tp1 = J(await p.ev(`JSON.stringify((()=>{const p=G.Game.player; const m=p.mesh; const g=m.userData.parts.gun, a=m.userData.parts.arms; return {sprint:p.sprinting, style:p._sprintStyle, styVis:+(p._sprintStyVis||0).toFixed(2), gunPos:g.position.toArray().map(x=>+x.toFixed(3)), gunRot:[g.rotation.x,g.rotation.y,g.rotation.z].map(x=>+x.toFixed(3)), arm0z:+a[0].rotation.z.toFixed(3), arm1z:+a[1].rotation.z.toFixed(3)};})())`));
  chk('第三人称首次冲刺为「单手举枪」：枪举到右肩上方且枪口朝上 75°（rotX≈1.309）', tp0.third && tp0.sprint && tp0.style === 0 && Math.abs(tp0.gunPos[0] - 0.29) < 0.08 && tp0.gunPos[1] > 1.4 && Math.abs(tp0.gunRot[0] - _D75) < 0.08 && tp0.arm0z < 0.1 && tp0.arm1z < 0.1, tp0);
  chk('第三人称再次冲刺「双手持枪」恢复原先奔跑动作：枪压低在右腰前（x≈0.19,y≈1.15,rotX≈0.04），不再横抱', tp1.sprint && tp1.style === 1 && Math.abs(tp1.gunPos[0] - 0.19) < 0.09 && Math.abs(tp1.gunPos[1] - 1.15) < 0.1 && Math.abs(tp1.gunRot[0] - 0.04) < 0.1 && Math.abs(tp1.gunRot[1] - 0.06) < 0.1 && Math.abs(tp1.arm0z) < 0.1 && Math.abs(tp1.arm1z) < 0.1, { tp0, tp1 });
  await p.shot('/tmp/t55_final_tp_style1.png');
  await p.ev(`G.Game.input.sprintHeld=false; G.Game.toggleView(false); G.Game.keys={};`); await step(6);
  await p.ev(`(()=>{const g=G.Game; g._wallTuckOff=!!window._wallTuckSave; g.player._wallChkT=0; g.player._wallBlockVis=0; g.player._wallBlockTgt=0; g.player._wallRayT=0;})()`);

  await setPaused(false);
  // ---------- 3. 智能战斗（玩家）所有自动行为：直接调用 playerAutoAssist 确定性验证 ----------
  const smart = J(await p.ev(`JSON.stringify((()=>{
    const g=G.Game,p=g.player;
    const origSee=g.canSee; g.canSee=()=>true;
    const b=g.actors.find(a=>a.isBot&&a.team===1)||g.actors.find(a=>a.isBot);
    for(const a of g.actors){ if(a.isBot){ a.thinkT=999; a.fireCd=999; a.reactT=999; a.target=null; a.seesTarget=false; a.alive=false; } }
    b.alive=true; b.hp=5000; b.maxHp=5000; b.medT=0; b.slideT=0; b.vaultT=0;
    const place=(x,z)=>{ b.pos.set(p.pos.x+x,0,p.pos.z+z); };
    const fx=-Math.sin(p.yaw), fz=-Math.cos(p.yaw);
    place(fx*14,fz*14);
    window._tb=b;
    // 基础重置
    p.alive=true; p.vehicle=null; p.medT=0; p.switchT=0; p.pendingSlot=-1; p.reloading=false; p.slideT=0; p.slideCd=0; p.stance='stand'; p.onGround=true; p.vaultT=0; p.hp=p.maxHp; p.medUses=3; p._smartMelee=false; p.smart=true; p.autoBattle=false; p.autoPath=false; p.autoPath=false;
    p.slot=0; if(p.applySlot) p.applySlot(0); p.mag=p.wdef.mag; p.res=Math.max(20,Math.round(p.wdef.mag)); p.syncSlot();
    // 1) 自动扫描
    p.scanCd=0; p.scanT=0; g.playerAutoAssist(0.016,0,0);
    const rScan={cd:+p.scanCd.toFixed(1),t:+p.scanT.toFixed(1)};
    // 2) 第 113 批：海克斯系统已删除（智能战斗不再产生任何海克斯）
    g.playerAutoAssist(0.016,0,0);
    const rHex={picks:p.hexPicks||0,charges:p.hexCharges||0,keys:p.hexStacks?Object.keys(p.hexStacks).length:-1};
    // 3) 自动打针
    p.medUses=3; p.medT=0; p.hp=20; g.playerAutoAssist(0.016,0,0);
    const rMed={medUses:p.medUses,medT:+p.medT.toFixed(2)}; p.medT=0; p.hp=p.maxHp;
    // 4) 自动换弹（无目标）
    p.smartTarget=null; p.mag=Math.max(1,Math.floor(p.wdef.mag*0.3)); p.res=30; p.reloading=false; p.switchT=0; p.syncSlot(); g.playerAutoAssist(0.016,0,0);
    const rReload={reloading:p.reloading, mag:p.mag, wmag:p.wdef.mag}; p.reloading=false; p.reloadT=0;
    // 5) 自动切枪（主武器空弹）
    p.slot=0; p.applySlot(0); p.pendingSlot=-1; p.switchT=0; p.mag=0; p.res=0; p.slotStates[0].mag=0; p.slotStates[0].res=0; p.slotStates[1].mag=10; p.slotStates[1].res=20; p._smartMelee=false; p.reloading=false; p.medT=0; p.smartTarget=null; g.playerAutoAssist(0.016,0,0);
    const rSwitch={slot:p.slot, pending:p.pendingSlot, switchT:+p.switchT.toFixed(2)}; p.pendingSlot=-1; p.switchT=0; p.slot=0; p.applySlot(0);
    // 6) 自动近战（贴脸 + 换弹中）
    place(1.4,0); p.mag=p.wdef.mag; p.res=20; p.reloading=true; p.reloadT=1; p.smartTarget=b; p.smartThinkT=99; g.playerAutoAssist(0.016,0,0);
    const rMelee={pending:p.pendingSlot, smartMelee:!!p._smartMelee, reloading:p.reloading}; p.pendingSlot=-1; p.switchT=0; p._smartMelee=false; p.reloading=false; p.slot=0; p.applySlot(0);
    // 7) 自动致命投掷 + 战术投掷（14m 有视线）
    place(fx*14,fz*14); p.mag=p.wdef.mag; p.res=30; p.medT=0; p.switchT=0; p.throwAnimT=0; p._fpThrowT=0; p.lethalCd=0; p.tacCd=0; p._tmpGrenT=-99; p._tmpTacT=-99; p.smartTarget=b; p.smartThinkT=99; g.playerAutoAssist(0.016,0,0);
    const rNade={lethalCd:+p.lethalCd.toFixed(1), tacCd:+p.tacCd.toFixed(1), anim:+p.throwAnimT.toFixed(2), fpT:+p._fpThrowT.toFixed(2)};
    // 8) 自动滑铲（受击 + 12m 敌人）
    place(fx*12,fz*12); p.slideT=0; p.slideCd=0; p.onGround=true; p.stance='stand'; p.switchT=0; p.medT=0; p.sprinting=false; p.lastDamageT=g.time; p._autoSlideAt=0; p.smartTarget=b; p.smartThinkT=99; g.playerAutoAssist(0.016,0,0);
    const rSlide={slideT:+p.slideT.toFixed(2), slideCd:+p.slideCd.toFixed(2)}; p.slideT=0; p.slideCd=5;
    // 9) 自动蹲姿（换弹且敌人 12m）
    p.lastDamageT=-99; p.stance='stand'; p.reloading=true; p.reloadT=1; p.reloadT0=1; p.smartTarget=b; p.smartThinkT=99; p.medT=0; p.switchT=0; g.playerAutoAssist(0.016,0,0);
    const rCrouch={stance:p.stance}; p.setStance('stand'); p.reloading=false; p.reloadT=0;
    // 10) 自动起身（无目标）
    p.smartTarget=null; p.stance='crouch'; g.playerAutoAssist(0.016,0,0);
    const rStand={stance:p.stance};
    g.canSee=origSee;
    return {rScan,rHex,rMed,rReload,rSwitch,rMelee,rNade,rSlide,rCrouch,rStand};
  })())`));
  chk('玩家智能战斗：自动脉冲扫描（40s 冷却 / 标记 7s）', smart.rScan.cd >= 39 && smart.rScan.cd <= 40 && smart.rScan.t >= 6.5 && smart.rScan.t <= 7, smart.rScan);
  chk('玩家智能战斗：海克斯系统已删除（不再自动三选一 / 不持有强化）', smart.rHex.picks === 0 && smart.rHex.charges === 0 && smart.rHex.keys === -1, smart.rHex);
  chk('玩家智能战斗：残血自动打针（消耗次数并进入注射动作）', smart.rMed.medUses === 2 && smart.rMed.medT > 0.5, smart.rMed);
  chk('玩家智能战斗：低弹匣且无目标时自动换弹', smart.rReload.reloading === true && smart.rReload.mag < smart.rReload.wmag, smart.rReload);
  chk('玩家智能战斗：主武器空弹自动切到有弹药槽位', smart.rSwitch.pending === 1 || smart.rSwitch.slot === 1, smart.rSwitch);
  chk('玩家智能战斗：贴脸且换弹中自动切近战并标记近战补刀', smart.rMelee.pending === 2 && smart.rMelee.smartMelee === true, smart.rMelee);
  chk('玩家智能战斗：中距离有视线自动投致命雷 + 战术弹并播放双手投掷动作', smart.rNade.lethalCd > 0 && smart.rNade.tacCd > 0 && smart.rNade.anim === 0.42 && smart.rNade.fpT === 0.42, smart.rNade);
  chk('玩家智能战斗：受击且 12m 有敌人时自动滑铲', smart.rSlide.slideT > 0.5 && smart.rSlide.slideCd > 1, smart.rSlide);
  chk('玩家智能战斗：交火换弹时自动蹲下 + 无目标自动起身', smart.rCrouch.stance === 'crouch' && smart.rStand.stance === 'stand', { crouch: smart.rCrouch, stand: smart.rStand });

  await setPaused(true);
  // ---------- 4. 自动寻路自动冲刺 + 动作交替（玩家） ----------
  const autoSprint = J(await p.ev(`JSON.stringify((()=>{
    const g=G.Game,p=g.player,b=window._tb;
    p.pos.set(-12,0,-18); p.yaw=0; p.pitch=0; p.vel.x=0; p.vel.z=0; p.sprinting=false; p._sprintWas=false; p._sprintStyle=1;
    for(const a of g.actors){ if(a.isBot&&a!==b){ a.alive=false; } }
    b.alive=true; b.hp=5000; b.pos.set(p.pos.x, 0, p.pos.z-26); b.thinkT=999; b.fireCd=999; b.reactT=999; b.target=null; b.seesTarget=false;
    g.canSee=()=>false;
    p.autoPath=true; p.autoBattle=false; p.smart=false; p.smartTarget=null; p.smartThinkT=0;
    p.slot=0; if(p.applySlot) p.applySlot(0); p.mag=p.wdef.mag; p.res=30; p.switchT=0; p.pendingSlot=-1; p.stance='stand'; p.slideT=0; p.slideCd=0; p.reloading=false; p.reloadT=0; p.medT=0; p.hp=p.maxHp; p.vaultT=0; p.onGround=true; p.autoGoal=null; p.path=null; p.goalT=0; p.repathT=0; p.yaw=0; p.pitch=0;
    g.keys={}; g.input.sprintHeld=false; g.input.sprintTouch=false; g.input.sprintLatch=false; g.input.jump=false; g.input.slide=false;
    g.playerGoal=()=>({x:p.pos.x+18,z:p.pos.z});
    const styles=[]; let sp=[];
    for(let i=0;i<16;i++){ g.time+=0.05; g.updatePlayer(0.05); sp.push(!!p.sprinting); }
    const first={sprint:p.sprinting, spd:+p.speedNow.toFixed(2), style:p._sprintStyle, yaw:+p.yaw.toFixed(2), dx:+(p.pos.x+12).toFixed(2), pathLen:p.path&&p.path.length};
    // 停一下再自动冲刺：应切换另一套动作
    for(let i=0;i<8;i++){ g.time+=0.05; p.slideT=0; g.playerGoal=()=>({x:p.pos.x,z:p.pos.z}); p.goalT=0; p.path=null; p.autoGoal=null; g.updatePlayer(0.05); }
    p.goalT=0; p.path=null; p.autoGoal=null; p.repathT=0; g.playerGoal=()=>({x:p.pos.x+18,z:p.pos.z}); p.yaw=0;
    for(let i=0;i<16;i++){ g.time+=0.05; g.updatePlayer(0.05); }
    const second={sprint:p.sprinting, spd:+p.speedNow.toFixed(2), style:p._sprintStyle, yaw:+p.yaw.toFixed(2)};
    p.autoPath=false;
    return {first, second};
  })())`));
  chk('自动寻路：自动冲刺并自动朝向行进方向（向东跑 yaw≈-π/2，速度 > 5，位移向目标）', autoSprint.first.sprint && autoSprint.first.spd > 5 && autoSprint.first.style === 0 && Math.abs(autoSprint.first.yaw + Math.PI / 2) < 0.45 && autoSprint.first.dx > 2, autoSprint.first);
  chk('自动寻路：再次起跑自动切换另一套冲刺动作（style 0 → 1）', autoSprint.second.sprint && autoSprint.second.style === 1, autoSprint.second);

  await setPaused(false);
  // ---------- 5. 人机：海克斯 / 扫描 / 投掷 / 近战 / 两套冲刺动作 ----------
  const botInit = J(await p.ev(`JSON.stringify((()=>{ const g=G.Game; const bs=g.actors.filter(a=>a.isBot); return {n:bs.length, hexed:bs.filter(b=>b.hexStacks&&Object.keys(b.hexStacks).length>=1).length, skilled:bs.filter(b=>b.botSkills&&(b.botSkills.skillB||b.botSkills.skillG||b.botSkills.skillR)).length, nade:bs.every(b=>b.nadeSkill===true), tac:bs.every(b=>b.tacSkill===true)}; })())`));
  chk('人机开局：每名敌人随机获得枪械技能（非禁用模式）、无海克斯，且全部具备致命雷 / 战术弹能力', botInit.n > 0 && botInit.hexed === 0 && botInit.skilled >= Math.max(1, botInit.n - 2) && botInit.nade && botInit.tac, botInit);
  const botSmart = J(await p.ev(`JSON.stringify((()=>{
    const g=G.Game,p=g.player,b=window._tb; const R=Math.random; const origLos=G.losClear; G.losClear=()=>true;
    const _savedPerks=b.perks; b.perks=[];
    b.alive=true; b.hp=500; b.maxHp=500; b.thinkT=999; b.fireCd=0; b.reactT=999; b.blindT=0; b.medT=0; b.slideT=0; b.vaultT=0; b.stance='stand'; b.reloading=false; b._pendThrow=null;
    // 扫描：12m 有敌人
    b.team=1; b.pos.set(p.pos.x+12,0,p.pos.z); b.scanCd=0; b.scanT=0; b.lethalCd=99; b.tacCd=99; b.streakCd=99; b.botStreaks=[]; Math.random=()=>0; b.updateBotSkills(0.5,true,p); Math.random=R;
    const rScan={scanCd:+b.scanCd.toFixed(1), scanT:+b.scanT.toFixed(1)};
    // 第 113 批：海克斯自动选取已删除
    b.scanCd=99; Math.random=()=>0; b.updateBotSkills(0.2,true,p); Math.random=R;
    const rHex={picks:b.hexPicks||0, charges:b.hexCharges||0, stacks:b.hexStacks?Object.keys(b.hexStacks).length:-1, skill:!!b.botSkills};
    // 致命雷 + 战术弹
    b._pendThrow=null; b.lethalCd=0; b.tacCd=99; Math.random=()=>0; b.updateBotSkills(0.2,true,p); Math.random=R;
    const rLethal={has:!!b._pendThrow, lethal:!!(b._pendThrow&&b._pendThrow.lethal), cd:+b.lethalCd.toFixed(0)};
    b._pendThrow=null; b.lethalCd=99; b.tacCd=0; Math.random=()=>0; b.updateBotSkills(0.2,true,p); Math.random=R;
    const rTac={has:!!b._pendThrow, lethal:b._pendThrow?b._pendThrow.lethal:null, cd:+b.tacCd.toFixed(0)}; b._pendThrow=null;
    // 近战补刀：贴脸 + 换弹
    b.pos.set(p.pos.x+1.2,0,p.pos.z); b.hp=b.maxHp; b.alive=true; b.reloading=true; b.reloadT=1; b.fireCd=0; b.blindT=0; b.thinkT=5; b.target=p; b.seesTarget=true; b.yaw=dirToYaw(p.pos.x-b.pos.x,p.pos.z-b.pos.z); b.meleeAnimT=0; b.sprinting=false; b.slideT=0; b.medT=0; b.vaultT=0; b._pendThrow=null; b.lethalCd=99; b.tacCd=99; b.scanCd=99; b.botStreaks=[];
    b.updateBot(0.05);
    const rMelee={meleeT:+b.meleeAnimT.toFixed(2), fireCd:+b.fireCd.toFixed(2)}; b.reloading=false;
    // 两套冲刺动作交替 + 第三人称姿态
    b._sprintStyle=1; b._sprintWas=false; b.sprinting=true; const st0=b.syncSprintStyle(); b.syncSprintStyle(); const stay0=b._sprintStyle;
    b.sprinting=false; b.syncSprintStyle(); b.sprinting=true; const st1=b.syncSprintStyle();
    b._sprintStyle=0; b._sprintStyVis=0; b._sprintVis=1; b._sprintWas=true; b.sprinting=true; b.speedNow=6; b.stance='stand'; b._stVis=0; b.slideT=0; b.medT=0; b.reloading=false; b.vaultT=0; b.meleeAnimT=0; b.throwAnimT=0; b._lodFar=false; b.sprinting=true;
    b.animate(0.016);
    const p0={x:+b.gun.position.x.toFixed(2), y:+b.gun.position.y.toFixed(2), ry:+b.gun.rotation.y.toFixed(2), a0z:+b.parts.arms[0].rotation.z.toFixed(2), st:b._sprintStyle, was:b._sprintWas, sv:+b._sprintStyVis.toFixed(2), s:b.sprinting};
    b._lodFar=false; if(b.setLod) b.setLod(false); b.gun.visible=true;
    b._sprintStyle=1; b._sprintStyVis=1; b._sprintVis=1; b.sprinting=true; b.speedNow=6; b.animate(0.016);
    const p1={x:+b.gun.position.x.toFixed(2), y:+b.gun.position.y.toFixed(2), ry:+b.gun.rotation.y.toFixed(2), a0z:+b.parts.arms[0].rotation.z.toFixed(2), st:b._sprintStyle, was:b._sprintWas, sv:+b._sprintStyVis.toFixed(2), s:b.sprinting};
    b.sprinting=false; b.speedNow=0;
    b.perks=_savedPerks;
    G.losClear=origLos;
    return {rScan,rHex,rLethal,rTac,rMelee,styleSeq:[st0,stay0,st1],p0,p1};
  })())`));
  chk('人机智能战斗：12m 敌人触发脉冲扫描（40s 冷却）', botSmart.rScan.scanCd === 40 && botSmart.rScan.scanT === 7, botSmart.rScan);
  chk('人机智能战斗：不获得海克斯强化，仅保留随机枪械技能', botSmart.rHex.picks === 0 && botSmart.rHex.charges === 0 && botSmart.rHex.stacks === -1 && botSmart.rHex.skill, botSmart.rHex);
  chk('人机智能战斗：中距离自动投致命雷 + 战术弹（蓄力投掷）', botSmart.rLethal.has && botSmart.rLethal.lethal === true && botSmart.rLethal.cd >= 20 && botSmart.rTac.has && botSmart.rTac.lethal === false && botSmart.rTac.cd >= 30, { l: botSmart.rLethal, t: botSmart.rTac });
  chk('人机智能战斗：贴脸且换弹时自动近战补刀', botSmart.rMelee.meleeT > 0.1 && botSmart.rMelee.fireCd >= 0.7, botSmart.rMelee);
  chk('人机冲刺两套动作：每次起跑交替（0 单手举枪 / 1 双手拿枪），持续冲刺时不会每帧乱切', botSmart.styleSeq[0] === 0 && botSmart.styleSeq[1] === 0 && botSmart.styleSeq[2] === 1, botSmart.styleSeq);
  chk('人机第三人称两套冲刺姿态：单手 x≈0.29/枪口上仰 75°；双手恢复原先低姿（x≈0.19,y≈1.15）', Math.abs(botSmart.p0.x - 0.29) < 0.06 && Math.abs(botSmart.p0.ry - 0.08) < 0.08 && Math.abs(botSmart.p0.y - 1.52) < 0.12 && Math.abs(botSmart.p1.x - 0.19) < 0.08 && Math.abs(botSmart.p1.ry - 0.06) < 0.1 && Math.abs(botSmart.p1.y - 1.15) < 0.12, { p0: botSmart.p0, p1: botSmart.p1 });

  // ---------- 6. 禁用模式与规则边界 ----------
  const limits = J(await p.ev(`JSON.stringify((()=>{
    const g=G.Game, out={};
    const probe=(mode,mapId)=>{
      g.startBattle({mode,mapId,diff:1,ranked:false}); g.subState='playing'; g.playerLocked=false;
      const p=g.player,b=g.actors.find(a=>a.isBot&&a.team===1);
      out[mode]={noHex:!!g.noHex, noSkills:!!g.noSkills, playerHex:Object.keys(p.hexStacks||{}).length, botHex:b?(b.hexStacks?Object.keys(b.hexStacks).length:0):-1, botHexPicks:b?(b.hexPicks||0):-1};
    };
    probe('sd','desert'); probe('gg','desert');
    g.startBattle({mode:'surv',mapId:'desert',diff:1,ranked:false}); g.subState='playing'; g.playerLocked=false;
    const ps=g.player; ps.hexStacks={}; ps.hexPicks=0;
    if(g.startWave) g.startWave(1); if(g.spawnWaveBot) g.spawnWaveBot();
    const sb=g.actors.find(a=>a.isBot&&a.team===1);
    out.surv={noHex:!!g.noHex, noSkills:!!g.noSkills, hasBot:!!sb, botHex:sb?(sb.hexStacks?Object.keys(sb.hexStacks).length:0):-2, botHexPicks:sb?(sb.hexPicks||0):-2};
    // 排位：禁用海克斯但不禁止技能
    g.startBattle({mode:'tdm',mapId:'desert',diff:1,ranked:true}); g.subState='playing'; g.playerLocked=false;
    const p=g.player, b=g.actors.find(a=>a.isBot&&a.team===1);
    out.ranked={noHex:!!g.noHex, noSkills:!!g.noSkills, playerHex:Object.keys(p.hexStacks||{}).length, botHex:b?(b.hexStacks?Object.keys(b.hexStacks).length:0):-1};
    return out;
  })())`));
  chk('爆破模式：玩家与人机均禁用技能与海克斯（无扫描/投掷、无海克斯）', limits.sd.noHex && limits.sd.noSkills && limits.sd.playerHex === 0 && limits.sd.botHex === 0, limits.sd);
  chk('军备竞赛：玩家与人机均禁用技能与海克斯', limits.gg.noHex && limits.gg.noSkills && limits.gg.playerHex === 0 && limits.gg.botHex === 0, limits.gg);
  chk('排位赛：海克斯禁用（玩家与人机），技能保留', limits.ranked.noHex && !limits.ranked.noSkills && limits.ranked.playerHex === 0 && limits.ranked.botHex === 0, limits.ranked);
  chk('无尽生存：人机不再获得海克斯强化', limits.surv.botHex === 0 && limits.surv.botHexPicks === 0, limits.surv);

  chk('全程无 JS 报错', p.errors.length === 0, p.errors);
} catch (e) { console.log('ERR', e.message, e.stack); fail++; fails.push('exception'); }
finally { await p.close(); }
console.log('SUMMARY pass=' + pass + ' fail=' + fail + (fail ? ' fails=' + JSON.stringify(fails) : ''));
process.exit(fail ? 1 : 0);
