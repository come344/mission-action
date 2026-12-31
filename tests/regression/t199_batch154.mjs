// 第 154 批（v94.60）：新增 PVE 合作守卫战（15 波 / 基地核心 / 坦克·武装直升机 Boss / 队友与补给载具）与感染模式（近战感染扩散 / 感染不复活 / 人类或感染者胜负）
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
const __HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__HERE, '../..');
const FILE = path.join(ROOT, '使命行动.html');
const DIR = path.join(ROOT, 'tests/screenshots') + path.sep;
const url = pathToFileURL(FILE).href;
const HTML = fs.readFileSync(FILE, 'utf8');
let pass = 0, fail = 0; const fails = [];
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info === undefined ? null : info).slice(0, 1800))); if (ok) pass++; else { fail++; fails.push(n); } };
const J = s => JSON.parse(s);

chk('源码：第 154 批模式与守卫/感染核心代码已写入（MODES 16 项、guard/infect、Boss、感染转化）',
  /id: 'guard'/.test(HTML) && /id: 'infect'/.test(HTML)
  && /startGuardWave\(/.test(HTML) && /spawnGuardBoss\(/.test(HTML) && /updateGuard\(dt\)/.test(HTML)
  && /updateInfect\(dt\)/.test(HTML) && /_infectConvert/.test(HTML) && /mode === 'infect'/.test(HTML)
  && /选择模式与地图 · 16 种模式 · 50 张地图/.test(HTML));

async function run(tag, cfg) {
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait;
  try {
    await ev(`localStorage.removeItem('cod_op_save_v1');`).catch(() => {});
    await b.nav(url);
    for (let i = 0; i < 320; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    chk(tag + ' 启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

    // ---------- ① 模式元数据 + 部署页 ----------
    const meta = J(await ev(`JSON.stringify((()=>{
      const ms = G.MODES.map(m => ({ id:m.id, name:m.name, short:m.short, team:m.team, ranked:m.ranked }));
      const out = { n:G.MODES.length, ids:G.MODES.map(m=>m.id), guard:ms.find(m=>m.id==='guard'), infect:ms.find(m=>m.id==='infect'), noSkill:G.NO_SKILL_MODES||[] };
      G.UI.openDeploy('guard', { randomMap:true });
      out.guardDeploy = { mode:G.UI.deploy.mode, chips:document.querySelectorAll('#modeChips .chip').length,
        sub:G.UI.modeSub(G.MMAP.guard), foe:document.getElementById('foeCount').innerText, foes:document.getElementById('dpTeamsFoe').innerText };
      G.UI.openDeploy('infect', { randomMap:true });
      out.infectDeploy = { mode:G.UI.deploy.mode, sub:G.UI.modeSub(G.MMAP.infect), foe:document.getElementById('foeCount').innerText, foes:document.getElementById('dpTeamsFoe').innerText };
      out.infectRanked = ms.filter(m => m.ranked).some(m => m.id === 'infect');
      return out;
    })())`));
    chk(tag + ' 模式元数据：MODES 16 项，新增合作守卫战 GUARD 与感染模式 INFECT（均非排位），感染禁用技能',
      meta.n === 16 && meta.ids.includes('guard') && meta.ids.includes('infect')
      && meta.guard && meta.guard.short === 'GUARD' && meta.guard.name === '合作守卫战'
      && meta.infect && meta.infect.short === 'INFECT' && meta.infect.name === '感染模式' && meta.infect.team === 10
      && !meta.infectRanked && meta.noSkill.includes('infect'), meta);
    chk(tag + ' 部署页：16 个模式可选；守卫战显示 PVE 15 波 / Boss，感染模式显示 10 人 / 2 初始感染者',
      meta.guardDeploy.mode === 'guard' && meta.guardDeploy.chips === 16 && /PVE/.test(meta.guardDeploy.sub) && /15 波/.test(meta.guardDeploy.foe) && /Boss/.test(meta.guardDeploy.foes)
      && meta.infectDeploy.mode === 'infect' && /10 人/.test(meta.infectDeploy.sub) && /初始感染者/.test(meta.infectDeploy.foe) && /近战/.test(meta.infectDeploy.foes),
      { g: meta.guardDeploy, i: meta.infectDeploy });
    await ev(`G.UI.closeModal && G.UI.closeModal();`);

    // ---------- ② 合作守卫战：开局结构 / 波次 / 基地受损 / HUD ----------
    const g1 = J(await ev(`JSON.stringify((()=>{
      G.Game.startBattle({ mode:'guard', mapId:'desert', diff:1, ranked:false });
      const G1 = G.Game, gd = G1.ms.guard;
      const out = { state:G1.state, mode:G1.mode, actors:G1.actors.length,
        allies:G1.actors.filter(a=>a.alive && a.team===0 && a.isGuardAlly).length,
        enemies:G1.actors.filter(a=>a.alive && a.team===1).length,
        gd:{ wave:gd.wave, total:gd.total, baseHp:gd.baseHp, baseMax:gd.baseMax, phase:gd.phase },
        baseView:!!G1.guardBaseView, veh:G1.vehicles.filter(v=>v.alive && v.team===0).map(v=>v.type).sort(),
        hud:G1.getHudScore() };
      G1.startGuardWave(1);
      out.wavePending = gd.pending;
      for (let i=0;i<8;i++) G1.updateGuard(0.5);
      out.spawned = gd.waveBots.filter(b=>b.alive).length; out.pendingAfter = gd.pending;
      const first = gd.waveBots.find(b=>b.alive);
      if (first) { first.pos.x = gd.baseX; first.pos.z = gd.baseZ; }
      const hpBefore = gd.baseHp; G1.updateGuard(1.0); out.baseDamage = +(hpBefore - gd.baseHp).toFixed(2);
      out.hudWave = G1.getHudScore();
      return out;
    })())`));
    chk(tag + ' 守卫战开局：3 名队友 + 玩家在基地，2 辆己方载具（吉普/坦克），基地核心 1000，进入战场',
      g1.state === 'battle' && g1.mode === 'guard' && g1.allies === 3 && g1.enemies === 0 && g1.baseView
      && g1.gd.wave === 0 && g1.gd.total === 15 && g1.gd.baseHp === 1000 && g1.gd.baseMax === 1000
      && g1.veh.includes('jeep') && g1.veh.includes('tank') && /合作守卫战/.test(g1.hud.obj) && /基地核心 1000/.test(g1.hud.obj), g1);
    chk(tag + ' 守卫战第 1 波：敌军按波次生成（4 人）、可推进到基地并持续扣减基地核心耐久，HUD 同步剩余敌军',
      g1.wavePending === 4 && g1.spawned === 4 && g1.pendingAfter === 0 && g1.baseDamage >= 4.4 && g1.hudWave.a === 1 && g1.hudWave.b >= 3 && /第 1\/15 波/.test(g1.hudWave.time), { spawned: g1.spawned, dmg: g1.baseDamage, hud: g1.hudWave });
    await wait(120);
    await b.shot(DIR + 't199_guard_' + (cfg.m ? 'mb' : 'pc') + '.png');

    // ---------- ③ 守卫战 Boss：坦克 / 武装直升机 / 双 Boss / 击毁不重生 ----------
    const g2 = J(await ev(`JSON.stringify((()=>{
      G.Game.startBattle({ mode:'guard', mapId:'desert', diff:1, ranked:false });
      const G1 = G.Game, gd = G1.ms.guard, p = G1.player, out = {};
      G1.startGuardWave(5);
      const tank = gd.bosses[0]; const tankDrv = tank && tank.driver;
      out.tank = tank ? { type:tank.type, boss:!!tank._guardBoss, alive:tank.alive, hasDriver:!!tank.driver, drvIn:tank.driver && tank.driver.vehicle === tank, hp:tank.hp, maxHp:tank.maxHp, baseHp:tank.def.hp } : null;
      out.tankDmg = tank ? G1.damageVehicle(tank, 1e6, p, { explosive:true }) : null;
      out.tankDead = tank ? { alive:tank.alive, drvAlive:tankDrv ? tankDrv.alive : 'no-driver', respawnT:tank.respawnT } : null;
      for (let i=0;i<10;i++) G1.updateVehicles(5);
      out.tankStillDead = tank ? !tank.alive : null;
      G1.startGuardWave(10);
      const heli = gd.bosses[0];
      out.heli = heli ? { type:heli.type, boss:!!heli._guardBoss, alive:heli.alive, fly:!!heli.def.fly, hasDriver:!!heli.driver, air:!!heli.air } : null;
      const y0 = heli ? heli.pos.y : 0;
      for (let i=0;i<12;i++) G1.updateVehicles(0.5);
      out.heliAfter = heli ? { alive:heli.alive, y0:+y0.toFixed(2), y1:+heli.pos.y.toFixed(2), air:!!heli.air } : null;
      G1.startGuardWave(15);
      out.finalN = gd.bosses.length; out.finalTypes = gd.bosses.map(v=>v.type).sort();
      return out;
    })())`));
    chk(tag + ' 第 5 波坦克 Boss：血量 0.55 倍、AI 驾驶、被玩家重火力击毁后司机阵亡且永不重生',
      g2.tank && g2.tank.type === 'tank' && g2.tank.boss && g2.tank.alive && g2.tank.hasDriver && g2.tank.drvIn && Math.abs(g2.tank.hp - g2.tank.baseHp * 0.55) < 1
      && g2.tankDmg === true && g2.tankDead && !g2.tankDead.alive && !g2.tankDead.drvAlive && g2.tankDead.respawnT >= 1e5 && g2.tankStillDead === true, g2);
    chk(tag + ' 第 10 波武装直升机 Boss 可生成并进入升空流程，第 15 波为坦克 + 直升机双 Boss',
      g2.heli && g2.heli.type === 'heli' && g2.heli.boss && g2.heli.alive && g2.heli.fly && g2.heli.hasDriver && g2.heli.air
      && g2.heliAfter && g2.heliAfter.alive && g2.heliAfter.y1 >= g2.heliAfter.y0
      && g2.finalN === 2 && g2.finalTypes.join(',') === 'heli,tank', g2);

    // ---------- ④ 守卫战通关结算 ----------
    const g3 = J(await ev(`JSON.stringify((()=>{
      G.Game.startBattle({ mode:'guard', mapId:'desert', diff:1, ranked:false });
      const G1 = G.Game, gd = G1.ms.guard;
      gd.wave = 15; gd.phase = 'live'; gd.pending = 0; gd.waveBots = []; gd.bosses = []; G1.pMatch.waves = 14;
      G1.updateGuard(0.2);
      const r = G1._lastResult || (G.UI.res) || {};
      return { sub:G1.subState, win:!!r.win, title:r.title || (G.UI.res && G.UI.res.title) || '', score:r.scoreText || (G.UI.res && G.UI.res.scoreText) || '', waves:G1.pMatch.waves };
    })())`));
    chk(tag + ' 守卫战通关：第 15 波肃清后胜利结算显示「守卫成功」与守卫波数 15 / 15',
      g3.sub === 'ended' && g3.waves === 15 && /守卫成功/.test(g3.title) && /守卫 15 \/ 15 波/.test(g3.score), g3);

    // ---------- ⑤ 感染模式：开局 / 近战感染 / 1.8 秒转化 / 继续扩散 / HUD ----------
    const i1 = J(await ev(`JSON.stringify((()=>{
      G.Game.startBattle({ mode:'infect', mapId:'desert', diff:1, ranked:false });
      const G1 = G.Game, p = G1.player, inf = G1.ms.infect;
      const team0 = () => G1.actors.filter(a=>a.alive && a.team===0);
      const team1 = () => G1.actors.filter(a=>a.alive && a.team===1);
      const out = { state:G1.state, mode:G1.mode, humans0:team0().length, infect0:team1().length,
        playerHuman: p.team===0 && p.alive, knifeFoes:team1().every(a=>a.wdef && a.wdef.melee),
        infMs:{ converted:inf.converted, startHumans:inf.startHumans, startInfect:inf.startInfect }, hud:G1.getHudScore() };
      const killer = team1()[0], victim = team0().find(a=>!a.isPlayer);
      G1.onKill(killer, victim, { melee:true });
      out.pending = { convert:victim._infectConvert, alive:victim.alive, team:victim.team };
      G1.updateInfect(2.0);
      out.after1 = { team:victim.team, alive:victim.alive, isInfect:!!victim._infect, melee:!!(victim.wdef && victim.wdef.melee), hp:victim.hp, maxHp:victim.maxHp, converted:inf.converted, humans:team0().length, infect:team1().length, hud:G1.getHudScore() };
      const v2 = team0().find(a=>!a.isPlayer);
      G1.onKill(victim, v2, { melee:true });
      G1.updateInfect(2.0);
      out.after2 = { team:v2.team, alive:v2.alive, converted:inf.converted, humans:team0().length, infect:team1().length };
      return out;
    })())`));
    chk(tag + ' 感染模式开局：8 名人类（玩家 + 7 队友）持枪、2 名初始感染者仅持近战武器，HUD 显示人类/感染',
      i1.state === 'battle' && i1.mode === 'infect' && i1.humans0 === 8 && i1.infect0 === 2 && i1.playerHuman && i1.knifeFoes
      && i1.infMs.startHumans === 8 && i1.infMs.startInfect === 2 && i1.hud.a === 8 && i1.hud.b === 2 && /感染模式/.test(i1.hud.obj) && i1.hud.label === '人类/感染', i1);
    chk(tag + ' 感染扩散：近战击杀人类进入 1.8 秒转化倒计时，随后转为 130 血近战感染者并继续感染下一名人类（人类 8→6、感染 2→4）',
      i1.pending && Math.abs(i1.pending.convert - 1.8) < 0.01 && i1.pending.alive === false && i1.pending.team === 0
      && i1.after1 && i1.after1.team === 1 && i1.after1.alive && i1.after1.isInfect && i1.after1.melee && i1.after1.hp === 130 && i1.after1.maxHp === 130
      && i1.after1.converted === 1 && i1.after1.humans === 7 && i1.after1.infect === 3 && i1.after1.hud.a === 7 && i1.after1.hud.b === 3
      && i1.after2 && i1.after2.team === 1 && i1.after2.alive && i1.after2.converted === 2 && i1.after2.humans === 6 && i1.after2.infect === 4, i1);
    await wait(120);
    await b.shot(DIR + 't199_infect_' + (cfg.m ? 'mb' : 'pc') + '.png');

    // ---------- ⑥ 感染模式胜负结算 ----------
    const i2 = J(await ev(`JSON.stringify((()=>{
      const out = {};
      G.Game.startBattle({ mode:'infect', mapId:'desert', diff:1, ranked:false });
      let G1 = G.Game;
      for (const a of G1.actors) { if (a.team === 0) { a.alive = false; a._infectConvert = 0; } }
      G1.checkMatchEnd();
      let r = G1._lastResult || G.UI.res || {};
      out.defeat = { sub:G1.subState, title:r.title || (G.UI.res && G.UI.res.title) || '', score:r.scoreText || (G.UI.res && G.UI.res.scoreText) || '' };
      G.Game.startBattle({ mode:'infect', mapId:'desert', diff:1, ranked:false });
      G1 = G.Game;
      for (const a of G1.actors) { if (a.team === 1) { a.alive = false; a._infectConvert = 0; } }
      G1.checkMatchEnd();
      r = G1._lastResult || G.UI.res || {};
      out.victory = { sub:G1.subState, title:r.title || (G.UI.res && G.UI.res.title) || '', score:r.scoreText || (G.UI.res && G.UI.res.scoreText) || '' };
      return out;
    })())`));
    chk(tag + ' 感染胜负结算：人类全灭判感染者胜利，感染者全灭判人类胜利，分数行包含感染扩散人数',
      i2.defeat.sub === 'ended' && /感染者胜利/.test(i2.defeat.title) && /人类 0 : 感染者/.test(i2.defeat.score)
      && i2.victory.sub === 'ended' && /人类胜利/.test(i2.victory.title) && /感染扩散 0 人/.test(i2.victory.score), i2);

    chk(tag + ' 全流程无脚本错误', b.errors.length === 0, b.errors.slice(0, 4));
  } catch (e) {
    console.log('  EXCEPTION ' + (e.stack || e.message)); fail++; fails.push(tag + ':exception:' + e.message);
  } finally { await b.close(); }
}
await run('桌面', { w: 1280, h: 680, m: false });
await run('手机', { w: 844, h: 390, m: true });
console.log(`\n== 第 154 批结果：${pass}/${fail} ==`);
if (fail) console.log('FAILS:', fails);
process.exit(fail ? 1 : 0);
