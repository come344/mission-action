// 第 61 批验收：阵亡中下方敌人名片 · 排位段位名片回归 + 设置开关 · 冲刺动作（单手 75° / 双手恢复原动作）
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
const rectFn = `const rect=e=>{if(!e)return null;const x=e.getBoundingClientRect();return {l:+x.left.toFixed(1),t:+x.top.toFixed(1),r:+x.right.toFixed(1),b:+x.bottom.toFixed(1),w:+x.width.toFixed(1),h:+x.height.toFixed(1)}};`;
const popMeasure = `JSON.stringify((()=>{ ${rectFn}
  const box=document.getElementById('killPop'); const card=box.querySelector('.dynCard'); const em=box.querySelector('.kpL em'), sub=box.querySelector('.dynCard .dcTxt span'), wb=box.querySelector('.kpW'), kpl=box.querySelector('.kpL'); const cr=rect(card), br=rect(box), er=rect(em), tip=document.getElementById('deathCamTip');
  const cs=getComputedStyle(box);
  return {on:box.classList.contains('on'),death:box.classList.contains('death'),display:cs.display,opacity:+cs.opacity,vis:cs.display!=='none'&&cs.visibility!=='hidden',text:box.innerText,card:cr,box:br,kpl:kpl?rect(kpl):null,weapon:wb?wb.textContent:'',em:em?em.textContent:'',subText:sub?sub.textContent:'',centerX:cr.l+cr.w/2,insetVp:cr.l>=0&&cr.t>=0&&cr.r<=innerWidth+0.5&&cr.b<=innerHeight+0.5,tip:rect(tip)};
})())`;
async function startBattle(p, mode, ranked) {
  await p.ev(`G.Game.startBattle({mode:'${mode}',mapId:'desert',diff:1,ranked:${ranked}})`);
  for (let i = 0; i < 150; i++) { if (await p.ev("G.Game.subState==='playing'")) break; await p.wait(100); }
  await p.wait(550);
}
async function run(tag, opts) {
  console.log('==== ' + tag + ' ====');
  const p = await launch(opts);
  await p.nav(url);
  for (let i = 0; i < 150; i++) { if (await p.ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await p.wait(100); }
  // 0) 默认设置、设置页开关、文案不含「人机」
  const cfg = J(await p.ev(`JSON.stringify((()=>{ G.UI.openSettings(); const btns=[...document.querySelectorAll('[data-act="setOpt"][data-val="nameCard"]')]; const row=btns[0]?btns[0].closest('.setRow'):null; const rowTxt=row?row.innerText:''; const txt=document.getElementById('modal')?document.getElementById('modal').innerText:''; return {def:G.S.settings.nameCard,txt:rowTxt,hasRow:!!row,n:btns.length,off:btns[1]?btns[1].dataset.opt:null,on:btns[0]?btns[0].dataset.opt:null,hasRenji:rowTxt.includes('人机')};})())`));
  chk(tag + ' 设置默认开启「击杀 / 阵亡名片提示」且设置页有开/关按钮', cfg.def === true && cfg.hasRow && cfg.n === 2 && cfg.on === '1' && cfg.off === '0', cfg);
  chk(tag + ' 设置项文案不含「人机」且说明排位段位名片', !cfg.hasRenji && cfg.txt.includes('排位') && cfg.txt.includes('段位名片'), cfg);
  await p.ev(`G.UI.closeModal();`);

  // 1) 排位模式：击杀敌人→中下方敌人名片含段位；真实敌方 Actor
  await startBattle(p, 'tdm', true);
  const real = J(await p.ev(`JSON.stringify((()=>{ const g=G.Game, pl=g.player; const b=(g.actors||[]).find(x=>x&&!x.isPlayer&&x.team!==pl.team); if(!b) return {none:true}; G.UI.killCard(b,{weapon:'M4A1',head:true}); return {name:b.name,level:b.level,rank:b.rankName,tier:b.tierLabel,gender:b.gender,playerTier:pl.tierLabel}; })())`));
  await p.wait(300);
  let m = J(await p.ev(popMeasure));
  await p.shot(DIR + 't111_' + tag + '_kills_card.png');
  chk(tag + ' 排位敌方单位带段位标签', !real.none && !!real.tier && !!real.playerTier, real);
  chk(tag + ' 玩家击杀敌人：屏幕中下方弹出被击杀敌人名片，含等级/军衔/◆段位/性别', m.on && !m.death && m.vis && m.em.includes('击杀') && m.subText.includes('Lv.' + real.level) && m.subText.includes(real.rank) && m.subText.includes('◆ ' + real.tier) && m.text.includes(real.name), { m, real });
  chk(tag + ' 击杀名片水平居中且完整显示在屏幕内（不裁切）', m.insetVp && Math.abs(m.centerX - opts.width / 2) < 14, { cx: m.centerX, w: opts.width, m });
  chk(tag + ' 击杀名片文案不含「人机」', !m.text.includes('人机'), m.text);

  // 2) 玩家阵亡：真实 onKill → 第三人称倒地 + 屏幕中下方敌人名片（含段位），不挡底部提示
  const death = J(await p.ev(`JSON.stringify((()=>{ const g=G.Game, pl=g.player; const b=(g.actors||[]).find(x=>x&&!x.isPlayer&&x.team!==pl.team&&x.alive!==false); if(!b) return {none:true}; g.onKill(b,pl,{weapon:'ak47',head:true}); return {killer:b.name,tier:b.tierLabel,level:b.level,rank:b.rankName,sub:g.subState,dc:document.getElementById('hud').classList.contains('deathCam')}; })())`));
  await p.wait(320);
  m = J(await p.ev(popMeasure));
  await p.shot(DIR + 't111_' + tag + '_death_card.png');
  chk(tag + ' 玩家阵亡进入第三人称倒地镜头并弹出敌人名片（.death，触发 onKill 真实路径）', !death.none && death.dc && death.sub === 'killcam' && m.on && m.death && m.vis, { death, m });
  chk(tag + ' 阵亡敌人名片：含「阵亡」、武器名、敌人等级/军衔/◆段位', m.em.includes('阵亡') && m.weapon.includes('AK') && m.text.includes(death.killer) && m.subText.includes('Lv.' + death.level) && m.subText.includes(death.rank) && m.subText.includes('◆ ' + death.tier), { m, death });
  chk(tag + ' 阵亡名片位于屏幕中下方居中，且在 deathCam 下保持可见', m.insetVp && Math.abs(m.centerX - opts.width / 2) < 14 && m.box.b > opts.height * 0.52 && m.box.b < opts.height * 0.82, { m, h: opts.height });
  chk(tag + ' 阵亡名片不遮挡底部倒地提示 #deathCamTip', !!m.tip && m.box.b < m.tip.t - 4, { boxB: m.box.b, tipT: m.tip && m.tip.t, tip: m.tip });
  chk(tag + ' 阵亡名片文案不含「人机」', !m.text.includes('人机'), m.text);
  const afterEnd = J(await p.ev(`JSON.stringify((()=>{ G.Game.endKillcam(); return {on:document.getElementById('killPop').classList.contains('on'),death:document.getElementById('killPop').classList.contains('death'),dc:document.getElementById('hud').classList.contains('deathCam')};})())`));
  chk(tag + ' 倒地结束/重生后阵亡名片与倒地状态一并清理', !afterEnd.on && !afterEnd.death && !afterEnd.dc, afterEnd);

  // 3) 设置开关关闭：击杀/阵亡名片都不显示；再打开恢复
  const offRes = J(await p.ev(`JSON.stringify((()=>{ const g=G.Game,pl=g.player; G.UI.openSettings(); const btn=[...document.querySelectorAll('[data-act="setOpt"][data-val="nameCard"]')].find(b=>b.dataset.opt==='0'); btn.click(); const state1=G.S.settings.nameCard; const offDom=!![...document.querySelectorAll('[data-act="setOpt"][data-val="nameCard"]')].find(b=>b.dataset.opt==='0'&&b.classList.contains('on')); G.UI.closeModal(); g.player.alive=true; pl.alive=true; const b=(g.actors||[]).find(x=>x&&!x.isPlayer&&x.team!==pl.team&&x.alive!==false); g.onKill(b,pl,{weapon:'m4a1'}); G.UI.killCard(b,{weapon:'M4A1'}); const onAfter=document.getElementById('killPop').classList.contains('on'); const dc=document.getElementById('hud').classList.contains('deathCam'); return {state1,offDom,onAfter,dc};})())`));
  await p.wait(150);
  m = J(await p.ev(popMeasure));
  await p.shot(DIR + 't111_' + tag + '_off.png');
  chk(tag + ' 设置关闭「名片提示」后：开关状态为关、击杀/阵亡名片均不弹出', offRes.state1 === false && offRes.offDom && offRes.onAfter === false && offRes.dc === true && !m.on, { offRes, m });
  chk(tag + ' 关闭名片不影响第三人称倒地镜头本身', offRes.dc === true, offRes);
  const endOff = J(await p.ev(`JSON.stringify((()=>{ const g=G.Game,pl=g.player; g.endKillcam(); G.UI.openSettings(); const btn=[...document.querySelectorAll('[data-act="setOpt"][data-val="nameCard"]')].find(b=>b.dataset.opt==='1'); btn.click(); const state=G.S.settings.nameCard; G.UI.closeModal(); const b=(g.actors||[]).find(x=>x&&!x.isPlayer&&x.team!==pl.team); G.UI.killCard(b,{weapon:'M4A1'}); return {state,on:document.getElementById('killPop').classList.contains('on')};})())`));
  chk(tag + ' 重新开启「名片提示」后击杀名片恢复显示', endOff.state === true && endOff.on === true, endOff);

  // 4) 非排位不显示 ◆ 段位；生存模式不显示名片
  const nonRank = J(await p.ev(`JSON.stringify((()=>{ const g=G.Game,pl=g.player; G.UI.killCard({name:'普通对手',level:12,rankName:'中士',tierLabel:'',gender:'male',card:1},{weapon:'M4A1'}); const sub=document.querySelector('#killPop .dynCard .dcTxt span').textContent; const has=sub.includes('◆'); return {sub,has};})())`));
  chk(tag + ' 非排位模式击杀名片不误显 ◆ 段位', nonRank.has === false, nonRank);
  await startBattle(p, 'surv', false);
  const survRes = J(await p.ev(`JSON.stringify((()=>{ const g=G.Game,pl=g.player; const b=(g.actors||[]).find(x=>x&&!x.isPlayer&&x.team!==pl.team); G.UI.killCard(b,{weapon:'M4A1'}); G.UI.deathCard(b,{weapon:'ak47'}); return {on:document.getElementById('killPop').classList.contains('on')};})())`));
  chk(tag + ' 生存模式不弹击杀/阵亡名片', survRes.on === false, survRes);

  // 5) 冲刺两套动作：单手举枪 75°，双手恢复原先低姿；FP+TP 玩家（人机同源由 t105 覆盖）
  await startBattle(p, 'tdm', false);
  await p.ev(`G.Game.paused=true;`);
  // 5a) 第一人称单手举枪 style=0
  await p.ev(`(()=>{const g=G.Game,p=g.player; g.toggleView(false); g._wallTuckOff=true; p.pos.set(-12,0,-18); p.yaw=0; p.pitch=0; p.vel.x=0; p.vel.z=0; p.stance='stand'; p.slideT=0; p.medT=0; p.reloading=false; p.switchT=0; p.vaultT=0; p.meleeAnimT=0; p.throwAnimT=0; p.adsK=0; p.fireHeld=false; p.speedNow=6; p.sprinting=true; p.bobT=0; p.kick=0; p._sprintVis=1; p._sprintStyVis=0; p._sprintStyle=0; p._sprintWas=true; g.updateCamera(0.05); g.renderer.render(g.scene,g.camera);})()`);
  const fp0 = J(await p.ev(`JSON.stringify((()=>{const p=G.Game.player,vm=G.Game.viewRoot,u=vm.userData||{};return {style:p._sprintStyle,one:+(u._spOne||0).toFixed(2),two:+(u._spTwo||0).toFixed(2),off:u._spOff,hl:u.handL?u.handL.visible:null,pos:vm.position.toArray().map(x=>+x.toFixed(3))};})())`));
  await p.shot(DIR + 't111_' + tag + '_sprint_one.png');
  // 5b) 第一人称双手持枪 style=1
  await p.ev(`(()=>{const g=G.Game,p=g.player; p.bobT=0; p.kick=0; p._sprintVis=1; p._sprintStyVis=1; p._sprintStyle=1; p._sprintWas=true; p.sprinting=true; g.updateCamera(0.05); g.renderer.render(g.scene,g.camera);})()`);
  const fp1 = J(await p.ev(`JSON.stringify((()=>{const p=G.Game.player,vm=G.Game.viewRoot,u=vm.userData||{};return {style:p._sprintStyle,one:+(u._spOne||0).toFixed(2),two:+(u._spTwo||0).toFixed(2),off:u._spOff,hl:u.handL?u.handL.visible:null,pos:vm.position.toArray().map(x=>+x.toFixed(3))};})())`));
  await p.shot(DIR + 't111_' + tag + '_sprint_two.png');
  const D75 = Math.PI * 75 / 180;
  chk(tag + ' 冲刺「单手举枪」第一人称枪口朝上 75°（_spRX≈1.309），左手隐藏', fp0.style === 0 && fp0.one > 0.95 && Math.abs(fp0.off.rx - D75) < 0.01 && fp0.hl === false, fp0);
  chk(tag + ' 冲刺「双手持枪」恢复原先低姿动作（枪压低、左手托枪可见、不再横抱胸前）', fp1.style === 1 && fp1.two > 0.95 && fp1.hl === true && fp1.off.y < -0.04 && fp1.off.x < 0 && fp1.off.rx < 0 && Math.abs(fp1.off.rx - (-0.14)) < 0.02, fp1);
  chk(tag + ' 两套冲刺姿态明显不同（位置/俯仰均不同）', Math.abs(fp1.pos[0] - fp0.pos[0]) > 0.08 && Math.abs(fp1.pos[1] - fp0.pos[1]) > 0.03 && Math.abs(fp1.off.rx - fp0.off.rx) > 1.0, { fp0, fp1 });
  // 5c) 第三人称单手举枪 / 双手持枪
  const tpPose = async (style) => J(await p.ev(`JSON.stringify((()=>{const g=G.Game,p=g.player; g.toggleView(true); p.pos.set(-12,0,-18); p.yaw=0; p.pitch=0; p.vel.x=0; p.vel.z=0; p.stance='stand'; p.slideT=0; p.medT=0; p.reloading=false; p.switchT=0; p.vaultT=0; p.meleeAnimT=0; p.throwAnimT=0; p.adsK=0; p.speedNow=6; p.sprinting=true; p.animT=0; p._sprintVis=1; p._sprintStyVis=${style}; p._sprintStyle=${style}; p._sprintWas=true; p.animate(0.05); g.updateCamera(0.05); g.renderer.render(g.scene,g.camera); const gn=p.mesh.userData.parts.gun; return {style:p._sprintStyle,gp:gn.position.toArray().map(x=>+x.toFixed(3)),gr:[gn.rotation.x,gn.rotation.y,gn.rotation.z].map(x=>+x.toFixed(3))};})())`));
  const tp0 = await tpPose(0); await p.shot(DIR + 't111_' + tag + '_sprint_tp_one.png');
  const tp1 = await tpPose(1); await p.shot(DIR + 't111_' + tag + '_sprint_tp_two.png');
  chk(tag + ' 第三人称「单手举枪」枪口朝上 75°（rotX≈1.309）', tp0.style === 0 && tp0.gp[1] > 1.4 && Math.abs(tp0.gr[0] - D75) < 0.08, tp0);
  chk(tag + ' 第三人称「双手持枪」恢复原先奔跑低姿（枪压低右腰前、枪口近水平，不横抱）', tp1.style === 1 && Math.abs(tp1.gp[0] - 0.19) < 0.09 && Math.abs(tp1.gp[1] - 1.15) < 0.12 && Math.abs(tp1.gr[1] - 0.06) < 0.1 && tp1.gr[0] < 0.4, tp1);
  chk(tag + ' 全程无 JS 报错', p.errors.length === 0, p.errors);
  await p.close();
}
await run('pc', { width: 1280, height: 680, mobile: false });
await run('mobile', { width: 844, height: 390, mobile: true });
console.log('\nRESULT: ' + pass + ' PASS / ' + fail + ' FAIL' + (fails.length ? '\nFAILS: ' + JSON.stringify(fails) : ''));
process.exit(fail ? 1 : 0);
