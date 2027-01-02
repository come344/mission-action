// 第 154 批（v94.60）：PVE 合作守卫战（15 波 / 基地核心 / 坦克·武装直升机 Boss / 队友与补给载具）；第 180 批（v94.86）删除感染模式后本测试保留守卫战并校验感染残留清理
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

chk('源码：守卫战核心代码保留、感染模式已彻底移除（MODES 15 项、无 infect 模式/逻辑/文案）',
  /id: 'guard'/.test(HTML) && !/id: 'infect'/.test(HTML)
  && /startGuardWave\(/.test(HTML) && /spawnGuardBoss\(/.test(HTML) && /updateGuard\(dt\)/.test(HTML)
  && !/updateInfect\(dt\)/.test(HTML) && !/_infectConvert/.test(HTML) && !/mode === 'infect'/.test(HTML) && !/感染模式|感染者/.test(HTML)
  && /选择模式与地图 · 15 种模式 · 52 张地图/.test(HTML));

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
      const out = { n:G.MODES.length, ids:G.MODES.map(m=>m.id), guard:ms.find(m=>m.id==='guard'), noInfect:G.MODES.every(m=>m.id!=='infect'), infectMeta:G.MMAP.infect||null, noSkill:G.NO_SKILL_MODES||[], modeMapsInfect:!!G.MODE_MAPS.infect, infectPool:G.modeMaps('infect').length };
      G.UI.openDeploy('guard', { randomMap:true });
      out.guardDeploy = { mode:G.UI.deploy.mode, chips:document.querySelectorAll('#modeChips .chip').length,
        sub:G.UI.modeSub(G.MMAP.guard), foe:document.getElementById('foeCount').innerText, foes:document.getElementById('dpTeamsFoe').innerText };
      out.infectChip = !!document.querySelector('#modeChips .chip[data-mode="infect"]');
      return out;
    })())`));
    chk(tag + ' 模式元数据：MODES 15 项，保留合作守卫战 GUARD（非排位），感染模式已移除（无元数据/推荐池/技能禁用项）',
      meta.n === 15 && meta.ids.includes('guard') && meta.noInfect && !meta.ids.includes('infect') && !meta.infectMeta && !meta.modeMapsInfect && meta.infectPool === 0
      && meta.guard && meta.guard.short === 'GUARD' && meta.guard.name === '合作守卫战'
      && !meta.noSkill.includes('infect'), meta);
    chk(tag + ' 部署页：15 个模式可选、无感染模式入口；守卫战显示 PVE 15 波 / Boss',
      meta.guardDeploy.mode === 'guard' && meta.guardDeploy.chips === 15 && /PVE/.test(meta.guardDeploy.sub) && /15 波/.test(meta.guardDeploy.foe) && /Boss/.test(meta.guardDeploy.foes)
      && !meta.infectChip, { g: meta.guardDeploy, infectChip: meta.infectChip });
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
