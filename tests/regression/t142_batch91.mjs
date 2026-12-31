// 第 91 批验收：① 抽奖强化晶体 ≤50、单场结算强化晶体 ≤25、签到第 7/14/21 天 +50/+100/+150；② 抽奖 CP ≤80；③ 枪械改装删除选择枪械、左栏改为六类配件标签 + 点击后在下方选择配件；④ 左 Shift 双手抱枪冲刺 / 左 Ctrl 单手举枪冲刺 / 按住任一冲刺键 + C 滑铲（单独 C 仍蹲下）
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
chk('源码：强化晶体已删除（结算字段恒 0，抽奖/军需箱/通行证不再产出）',
  /const creditsGain = 0;/.test(HTML) && /Math\.min\(DRAW_CP_MAX, rndInt\(30, 80\)\)/.test(HTML) && !/kind: 'credits'/.test(HTML));
chk('源码：枪械改装已改用 gsSlotTabs/gsOptList/gsSlot，不再输出选择枪械列表（data-act="gsCat"/"gsGun" 模板已移除）',
  /gsSlotTabs/.test(HTML) && /data-act="gsSlot"/.test(HTML) && /gsOptList/.test(HTML) && !/data-act="gsCat"/.test(HTML) && !/class="catTab gsGunBtn/.test(HTML) && !/🔫 选择枪械/.test(HTML));
chk('源码：冲刺键映射（第 126 批：左 Shift 单击=1 双手抱枪，第一次松开后 2 秒内双击=0 单手战术冲刺）与 冲刺键+C 滑铲已写入输入处理',
  /sprintShift = true; this\.input\.sprintHeld = true;\s*this\.input\.sprintStyle = _tacGo \? 0 : 1/.test(HTML) &&
  /\(_nw - this\.input\.sprintTapT\) <= 2000/.test(HTML) && /if \(e\.repeat\) return;/.test(HTML) &&
  /if \(this\.input\.sprintHeld\) \{\s*e\.preventDefault\(\);/.test(HTML) && /p\._sprintFixedStyle/.test(HTML) && /p\._tacCd/.test(HTML));
chk('源码：历史按键帮助文案已同步新键位（双击左 Shift 单手举枪战术冲刺 / 按住冲刺键 + C 滑铲）',
  /双击左 Shift/.test(HTML) && /单手举枪战术冲刺/.test(HTML) && /按住冲刺键 \+ C 滑铲|按住任一冲刺键 \+ C 滑铲/.test(HTML) && !/左 Ctrl 单手举枪冲刺/.test(HTML));

async function run(tag, cfg) {
  console.log('==== ' + tag + ' ====');
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait;
  try {
    await ev(`localStorage.removeItem('cod_op_save_v1');`).catch(() => {});
    await b.nav(url);
    for (let i = 0; i < 200; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    chk(tag + ' 启动无脚本错误（固定随机种子）', b.errors.length === 0, b.errors.slice(0, 3));

    /* ---------- ①② 奖励上限 / 签到里程碑 ---------- */
    const rw = J(await ev(`JSON.stringify((()=>{
      const out={}; const S=G.S;
      out.consts={cp:G.DRAW_CP_MAX, cr:G.DRAW_CREDITS_MAX, match:G.MATCH_CREDITS_MAX};
      // 签到里程碑：第 7 / 14 / 21 天强化晶体 50 / 100 / 150
      const dayTest=(day,count,last)=>{ S.sign={month:'2027-01',count,last,total:count,log:[]}; S.unlockAll=true; const r=G.claimMonthlySign(new Date(2027,0,day,10)); return {ok:r.ok,day:r.day,hasCredits:('credits' in S),text:r.rec&&r.rec.text,desc:G.MONTH_SIGN_REWARDS[day-1].desc}; };
      out.d7=dayTest(7,6,'2027-01-06'); out.d14=dayTest(14,13,'2027-01-13'); out.d21=dayTest(21,20,'2027-01-20');
      out.signCfg=[6,13,20].map(i=>({day:i+1,cr:(G.MONTH_SIGN_REWARDS[i].items.find(x=>x.kind==='credits')||{}).amount||0,desc:G.MONTH_SIGN_REWARDS[i].desc}));
      S.unlockAll=false;
      // 抽奖 400 次统计实际到账
      G.syncWeek(S); S.cp=100000; S.cpTotal=100000; S.draw.left=5000;
      let maxCp=0,maxCr=0,cpN=0,crN=0,bad=[];
      for(let i=0;i<400;i++){ const r=G.doDraw(); if(!r||!r.ok) continue; const txt=(r.prize&&r.prize.text)||''; const m1=txt.match(/CP \\+(\\d+)/); if(m1){ const n=+m1[1]; cpN++; if(n>maxCp)maxCp=n; if(n>80) bad.push('CP '+n); } const m2=txt.match(/强化晶体 \\+(\\d+)/); if(m2){ const n=+m2[1]; crN++; if(n>maxCr)maxCr=n; if(n>50) bad.push('CR '+n); } }
      out.draw={maxCp,maxCr,cpN,crN,bad,hasCredits:('credits' in S)};
      return out;
    })())`));
    chk(tag + ' 奖励上限常量：抽奖 CP=80、抽奖强化晶体=50、单场强化晶体=25',
      rw.consts.cp === 80 && rw.consts.cr === 50 && rw.consts.match === 25, rw.consts);
    chk(tag + ' 签到第 7 / 14 / 21 天已移除强化晶体（保留原角色/枪皮奖励，改折算 CP）',
      rw.signCfg[0].cr === 0 && rw.signCfg[1].cr === 0 && rw.signCfg[2].cr === 0 && !/强化晶体/.test(rw.signCfg[0].desc + rw.signCfg[1].desc + rw.signCfg[2].desc), rw.signCfg);
    chk(tag + ' 实际签到第 7/14/21 天：不再发放强化晶体，已拥有角色/枪皮折算 CP +120/+140/+160',
      rw.d7.ok && rw.d7.day === 7 && rw.d7.hasCredits === false && rw.d14.ok && rw.d14.day === 14 && rw.d14.hasCredits === false && rw.d21.ok && rw.d21.day === 21 && rw.d21.hasCredits === false && /CP \+120/.test(rw.d7.text) && /CP \+140/.test(rw.d14.text) && /CP \+160/.test(rw.d21.text), { d7: rw.d7, d14: rw.d14, d21: rw.d21 });
    chk(tag + ' 抽奖 400 次：CP 实际到账全部 ≤80、强化晶体不再产出',
      rw.draw.cpN >= 10 && rw.draw.crN === 0 && rw.draw.maxCp <= 80 && rw.draw.maxCp > 0 && rw.draw.bad.length === 0 && rw.draw.hasCredits === false, rw.draw);

    // 单场结算强化晶体上限 25（用超高战绩触发原公式远超 25 的情况）
    const matchCap = J(await ev(`JSON.stringify((()=>{
      const g=G.Game;
      try{ if(g.state==='battle'||g.state==='results') g.quitBattle(true); }catch(e){}
      g.startBattle({mode:'tdm',mapId:'desert',diff:1,ranked:false,training:false});
      g.subState='playing'; g.countdown=0; g.playerLocked=false;
      g.pMatch={score:99999,kills:200,deaths:1,assists:20,headshots:50,streakBest:80,killsByWeapon:{m4a1:200},domCaptures:0,kothCaps:0,plants:0,defuses:0,waves:0};
      g.time=120;
      g.endMatch(true,{instantResults:true});
      const res=G.UI.res||{};
      const out={creditsField:res.credits, cap:G.MATCH_CREDITS_MAX, ended:g.subState==='ended'};
      try{ G.UI.hideMatchEnd&&G.UI.hideMatchEnd(); G.UI.closeModal&&G.UI.closeModal(); }catch(e){}
      return out;
    })())`));
    chk(tag + ' 单场结算不再发放强化晶体（字段恒为 0）',
      matchCap.ended === true && matchCap.creditsField === 0, matchCap);

    /* ---------- ③ 枪械改装新 UI ---------- */
    const gs = J(await ev(`JSON.stringify((()=>{
      const g=G.Game; try{ if(g.state!=='menu') g.quitBattle(true); }catch(e){}
      const UI=G.UI, S=G.S; S.loadout.primary='m4a1'; UI.closeModal&&UI.closeModal();
      UI.openGunsmith(); const mb=document.getElementById('modalBody');
      const tabs=[...mb.querySelectorAll('.catTab[data-act="gsSlot"]')].map(x=>({id:x.dataset.val,txt:x.innerText.replace(/\\s+/g,' ').trim()}));
      const firstPick=mb.querySelectorAll('[data-act="gsPick"]').length;
      const noGun=mb.querySelectorAll('[data-act="gsGun"],.gsGunBtn,[data-act="gsCat"]').length;
      const noOld=mb.querySelectorAll('.gsChips,.gsArrow').length;
      const slotsReady=mb.querySelectorAll('[data-act="gsSlot"]').length;
      const pickInL=!!(mb.querySelector('.gsColL .gsOptList')&&mb.querySelectorAll('.gsColL [data-act="gsPick"]').length>=20);
      const pv=!!(document.getElementById('gsPv')&&G.UI._gsPv&&G.UI._gsPv.raf);
      const noSelectTxt=mb.innerText.indexOf('选择枪械')<0;
      // 点「枪口」标签 → 下方只有枪口配件；点消音器保存
      mb.querySelector('[data-act="gsSlot"][data-val="muzzle"]').click();
      const mb2=document.getElementById('modalBody');
      const opts=[...mb2.querySelectorAll('[data-act="gsPick"]')].map(x=>x.dataset.slot+':'+x.dataset.val);
      const tabOn=mb2.querySelector('.gsSlotTab.on')?.dataset.val;
      const pickBtn=mb2.querySelector('[data-act="gsPick"][data-val="muzzle_suppressor"]'); if(pickBtn) pickBtn.click();
      const saved=S.gunsmith&&S.gunsmith.m4a1||null;
      const mb3=document.getElementById('modalBody');
      const onNow=[...mb3.querySelectorAll('[data-act="gsPick"].on')].map(x=>x.dataset.val);
      const pvAfter=!!(G.UI._gsPv&&G.UI._gsPv.raf);
      UI.closeModal();
      return {tabs,firstPick,noGun,noOld,slotsReady,pickInL,pv,noSelectTxt,opts,tabOn,saved,onNow,pvAfter,activeAfter:G.UI.gsSlot};
    })())`));
    chk(tag + ' 枪械改装弹窗：六类配件 + 三色技能 + 皮肤 + 连杀技能标签（第142批新增连杀分类），无选择枪械、无旧横向配件条',
      gs.slotsReady === 11 && gs.tabs.map(x=>x.id).join(',') === 'optic,muzzle,barrel,grip,mag,stock,skillB,skillG,skillR,skins,streaks' && gs.noGun === 0 && gs.noOld === 0 && gs.noSelectTxt === true, { tabs: gs.tabs, noGun: gs.noGun, noOld: gs.noOld, noSelectTxt: gs.noSelectTxt });
    chk(tag + ' 配件板块在原选择枪械左栏位置：上方标签 + 下方选项列表（默认瞄准镜 ≥20 项），模型预览保留',
      gs.pickInL && gs.firstPick >= 20 && gs.pv, { firstPick: gs.firstPick, pickInL: gs.pickInL, pv: gs.pv });
    chk(tag + ' 点开「枪口」标签：下方只列枪口配件，点选消音器立即生效并持久化，预览重建',
      gs.tabOn === 'muzzle' && gs.opts.length >= 2 && gs.opts.every(x=>x.startsWith('muzzle:')) && gs.saved && gs.saved.muzzle === 'muzzle_suppressor' && gs.saved.optic === 'iron' && gs.onNow.join(',') === 'muzzle_suppressor' && gs.pvAfter && gs.activeAfter === 'muzzle', { tabOn: gs.tabOn, opts: gs.opts.slice(0,4), saved: gs.saved, onNow: gs.onNow, activeAfter: gs.activeAfter });

    /* ---------- ④ Shift 双手 / Ctrl 单手 / 冲刺键+C 滑铲 ---------- */
    const sp = J(await ev(`JSON.stringify((()=>{
      const g=G.Game, out={};
      try{ if(g.state!=='menu') g.quitBattle(true); }catch(e){}
      g.startBattle({mode:'tdm',mapId:'desert',diff:1,ranked:false,training:false});
      for(let i=0;i<120;i++){ if(g.subState==='playing') break; /* 同步等待由外层处理 */ break; }
      return {started:true,state:g.state,sub:g.subState};
    })())`));
    await wait(250);
    const sp2 = J(await ev(`JSON.stringify((()=>{
      const g=G.Game, p=g.player, out={}; const origTouch=g.isTouch;
      g.frozenAI=false; g.playerLocked=false; g.paused=false; g.subState='playing'; g.countdown=0; g.isTouch=false;
      for(const a of g.actors) if(a.isBot) a.alive=false;
      const K=(type,code,extra)=>window.dispatchEvent(new KeyboardEvent(type,Object.assign({code,key:code,bubbles:true,cancelable:true},extra||{})));
      const reset=()=>{ p.pos.set(-12,0,-18); p.yaw=0; p.pitch=0; p.vel.x=0; p.vel.z=0; p.pitch=0; p.stance='stand'; p.slideT=0; p.slideCd=0; p.slideDX=0; p.slideDZ=-1; p.onGround=true; p.alive=true; p.hp=p.maxHp; p.sprinting=false; p._sprintWas=false; p._sprintFixedStyle=null; g.keys={}; g.input.sprintHeld=false; g.input.sprintShift=false; g.input.sprintCtrl=false; g.input.sprintStyle=null; g.input.slide=false; g.input.sprintTapT=0; p.adsHeld=false; p.fireHeld=false; p.reloading=false; p.switchT=0; p.medT=0; p.vaultT=0; };
      const step=(n)=>{ for(let i=0;i<n;i++){ g.time+=0.05; g.updatePlayer(0.05); if(g.syncViewmodel) g.syncViewmodel(0.05,false); } };
      const snap=()=>({sprint:!!p.sprinting, style:p._sprintStyle, sty:+((p._sprintStyVis||0)).toFixed(2), one:+((g.viewRoot&&g.viewRoot.userData._spOne)||0).toFixed(2), two:+((g.viewRoot&&g.viewRoot.userData._spTwo)||0).toFixed(2), inputStyle:g.input.sprintStyle, held:!!g.input.sprintHeld, shift:!!g.input.sprintShift, ctrl:!!g.input.sprintCtrl, slideT:+(p.slideT||0).toFixed(2), slideCd:+(p.slideCd||0).toFixed(2), stance:p.stance, alive:p.alive });
      // 1) Shift + W：双手抱枪冲刺（style=1，two 权重）
      reset(); g.keys={KeyW:true}; K('keydown','ShiftLeft'); step(24); out.shift=snap();
      // 2) 双击 Shift（第一次松开后 2 秒内再按）→ 单手举枪战术冲刺（style=0，one 权重）；左 Ctrl 不再绑定冲刺
      K('keyup','ShiftLeft'); reset(); g.keys={KeyW:true}; K('keydown','ShiftLeft'); K('keyup','ShiftLeft'); K('keydown','ShiftLeft'); step(24); out.ctrl=snap();
      // 3) 左 Ctrl 不再触发冲刺 / 不触发滑铲；按 C 仅蹲下
      K('keyup','ShiftLeft'); reset(); g.keys={KeyW:true}; K('keydown','ControlLeft'); step(8); out.ctrlNoSlide=snap();
      K('keydown','KeyC',{ctrlKey:true}); step(1); K('keyup','KeyC'); out.ctrlC=snap();
      // 4) 松开 Ctrl 后重置；Shift + W + C 触发滑铲
      K('keyup','ControlLeft'); K('keyup','KeyC'); reset(); g.keys={KeyW:true}; K('keydown','ShiftLeft'); step(20); const preShift=snap(); K('keydown','KeyC',{shiftKey:true}); step(1); out.shiftC=Object.assign({preStyle:preShift.style,preSprint:preShift.sprint},snap());
      // 5) 单独按 C（不按冲刺键）：仍为蹲下/起身切换，不滑铲
      K('keyup','ShiftLeft'); K('keyup','KeyC'); reset(); K('keydown','KeyC'); step(1); out.cCrouch=snap(); K('keyup','KeyC'); K('keydown','KeyC'); step(1); out.cStand=snap(); K('keyup','KeyC');
      // 6) 松开按键后状态复位
      reset(); out.clean=snap();
      g.isTouch=origTouch;
      return out;
    })())`));
    chk(tag + ' 左 Shift + W：进入冲刺且固定「双手抱枪」动作（style=1，第一人称 two 权重高 / one≈0，输入标记 sprintStyle=1）',
      sp2.shift.sprint === true && sp2.shift.style === 1 && sp2.shift.sty > 0.8 && sp2.shift.two > 0.7 && sp2.shift.one < 0.2 && sp2.shift.inputStyle === 1 && sp2.shift.shift === true && sp2.shift.held === true, sp2.shift);
    chk(tag + ' 双击左 Shift（2 秒内二次按下）：进入冲刺且固定「单手举枪」战术动作（style=0，第一人称 one 权重高 / two≈0，输入标记 sprintStyle=0）',
      sp2.ctrl.sprint === true && sp2.ctrl.style === 0 && sp2.ctrl.sty < 0.1 && sp2.ctrl.one > 0.7 && sp2.ctrl.two < 0.2 && sp2.ctrl.inputStyle === 0 && sp2.ctrl.held === true, sp2.ctrl);
    chk(tag + ' 左 Ctrl 已解除冲刺绑定：按住 Ctrl + W 不进入冲刺；Ctrl + C 仅蹲下不滑铲',
      sp2.ctrlNoSlide.sprint === false && sp2.ctrlNoSlide.inputStyle === null && sp2.ctrlNoSlide.held === false && sp2.ctrlNoSlide.slideT === 0 && sp2.ctrlC.slideT === 0 && sp2.ctrlC.stance === 'crouch', { ctrl: sp2.ctrlNoSlide, c: sp2.ctrlC });
    chk(tag + ' 按住左 Shift 冲刺时按 C 同样触发滑铲（并保留冲刺前的双手抱枪 style=1）',
      sp2.shiftC.preSprint === true && sp2.shiftC.preStyle === 1 && sp2.shiftC.slideT > 0.5 && sp2.shiftC.slideCd > 1, sp2.shiftC);
    chk(tag + ' 单独按 C（未按住冲刺键）仍是蹲下/起身切换，不触发滑铲',
      sp2.cCrouch.stance === 'crouch' && sp2.cCrouch.slideT === 0 && sp2.cStand.stance === 'stand' && sp2.cStand.slideT === 0, { crouch: sp2.cCrouch, stand: sp2.cStand });
    chk(tag + ' 松开冲刺键后 sprintHeld / sprintStyle 清空，不残留冲刺或滑铲状态', sp2.clean.held === false && sp2.clean.inputStyle === null && sp2.clean.sprint === false && sp2.clean.slideT === 0, sp2.clean);
    chk(tag + ' 全程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } catch (e) {
    chk(tag + ' 运行异常', false, String(e && e.stack || e));
  } finally { await b.close(); }
}

await run('pc', { w: 1280, h: 680, m: false });
await run('mobile', { w: 844, h: 390, m: true });
console.log(`\n== 第 91 批专项：${pass} 通过 / ${fail} 失败 ==`);
if (fails.length) console.log('FAILS:', fails);
process.exit(fail ? 1 : 0);
