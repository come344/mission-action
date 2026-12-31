// 第 135 批（v94.41）：训练场默认无人、暂停面板手动添加 / 清空人机
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
const __HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__HERE, '../..');
const FILE = path.join(ROOT, '使命行动.html');
const url = pathToFileURL(FILE).href;
const HTML = fs.readFileSync(FILE, 'utf8');
let pass = 0, fail = 0;
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info === undefined ? null : info).slice(0, 1200))); if (ok) pass++; else fail++; };
chk('源码：第 135 批训练场无人化 + 暂停添加人机标记存在',
  /第 135 批：训练场默认不生成任何人机/.test(HTML) && /trainAddBot\(team\)/.test(HTML) && /data-act="trainAddEnemy"/.test(HTML) && /data-act="trainAddAlly"/.test(HTML) && /data-act="trainClearBots"/.test(HTML));

async function run(tag, cfg) {
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait;
  try {
    await ev(`localStorage.removeItem('cod_op_save_v1');`).catch(() => {});
    await b.nav(url);
    for (let i = 0; i < 300; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    const R = await ev(`(async()=>{
      const out = {}; const g = G.Game, UI = G.UI;
      // 训练场部署页：不展示人机名单
      UI.openDeploy('tdm', { training: true, mapId: 'train', diff: 0 });
      out.deployFoe = (UI.$('foeCount') && UI.$('foeCount').textContent) || '';
      out.deployFoeRows = document.querySelectorAll('#dpTeamsFoe .roster').length;
      out.deployAllyRows = document.querySelectorAll('#dpTeamsAlly .roster').length;
      // 进训练场：只有玩家，没有任何人机
      g.startBattle({ mode: 'tdm', mapId: 'train', diff: 0, training: true });
      g.frozenAI = true; g.subState = 'playing'; g.countdown = 0; g.playerLocked = false; g.paused = false;
      await new Promise(r => setTimeout(r, 60));
      const botsOf = () => (g.actors || []).filter(a => a && a.isBot);
      out.start = { actors: g.actors.length, bots: botsOf().length, player: !!g.player && !g.player.isBot, alone: g.actors.length === 1 };
      // 暂停面板：有添加敌方 / 添加友方 / 清空人机按钮 + 当前人机计数
      UI.pauseGame();
      const mb = () => (UI.$('modalBody') && UI.$('modalBody').innerHTML) || '';
      out.btns = /data-act="trainAddEnemy"/.test(mb()) && /data-act="trainAddAlly"/.test(mb()) && /data-act="trainClearBots"/.test(mb()) && /当前人机/.test(mb());
      out.count0 = mb().includes('当前人机</span><b>0 名');
      // 点击「添加敌方人机」→ 暂停保持、新增 1 名敌方人机，刷在玩家附近开阔地
      const p = g.player; const px = p.pos.x, pz = p.pos.z;
      document.querySelector('#modalBody [data-act="trainAddEnemy"]').click();
      await new Promise(r => setTimeout(r, 30));
      const eb = botsOf();
      out.enemy = { n: eb.length, team: eb[0] && eb[0].team, alive: eb[0] && eb[0].alive, dist: eb[0] ? Math.round(Math.hypot(eb[0].pos.x - px, eb[0].pos.z - pz)) : -1,
        paused: g.paused, modal: UI.modalOpen, count1: /敌方 1 · 友方 0/.test(mb()) };
      // 再来一个敌方 + 一个友方
      document.querySelector('#modalBody [data-act="trainAddEnemy"]').click(); await new Promise(r => setTimeout(r, 20));
      document.querySelector('#modalBody [data-act="trainAddAlly"]').click(); await new Promise(r => setTimeout(r, 20));
      const ab = botsOf();
      out.ally = { total: ab.length, enemies: ab.filter(x => x.team !== p.team).length, allies: ab.filter(x => x.team === p.team).length, count: /敌方 2 · 友方 1/.test(mb()) };
      // 清空人机 → 回到只有玩家
      document.querySelector('#modalBody [data-act="trainClearBots"]').click(); await new Promise(r => setTimeout(r, 30));
      out.clear = { actors: g.actors.length, bots: botsOf().length };
      // 恢复战斗后新增人机确实在运行（AI 更新不报错）
      UI.closeModal(); g.frozenAI = false; await new Promise(r => setTimeout(r, 220));
      out.afterResume = { state: g.state, paused: g.paused, modal: UI.modalOpen };
      // 重置训练场后仍然是空白训练场
      g.trainAddBot(1); UI.pauseGame();
      document.querySelector('#modalBody [data-act="trainReset"]').click();
      await new Promise(r => setTimeout(r, 240));
      out.reset = { bots: botsOf().length, actors: g.actors.length, training: !!(g.cfg && g.cfg.training) };
      // 非训练场模式人机机制不受影响（常规 TDM 仍有满编人机）
      g.startBattle({ mode: 'tdm', mapId: 'desert', diff: 1, ranked: false, training: false });
      out.normal = { bots: botsOf().length, actors: g.actors.length };
      return JSON.parse(JSON.stringify(out));
    })()`);
    chk(tag + ' 训练场部署页不展示人机名单（敌方 0、仅玩家 1 人）', R.deployFoe === '0' && R.deployFoeRows === 0 && R.deployAllyRows === 1, { f: R.deployFoe, fr: R.deployFoeRows, ar: R.deployAllyRows });
    chk(tag + ' 进入训练场只有玩家自己，默认 0 人机', R.start.alone && R.start.bots === 0 && R.start.player, R.start);
    chk(tag + ' 暂停面板有 添加敌方人机 / 添加友方人机 / 清空人机 与当前人机计数', R.btns && R.count0, R);
    chk(tag + ' 点击「添加敌方人机」：暂停保持、新增 1 名敌方人机并刷在玩家附近', R.enemy.n === 1 && R.enemy.team === 1 && R.enemy.alive && R.enemy.dist >= 3 && R.enemy.dist <= 30 && R.enemy.paused && R.enemy.modal && R.enemy.count1, R.enemy);
    chk(tag + ' 可继续添加敌方与友方人机（2 敌 + 1 友），计数同步', R.ally.total === 3 && R.ally.enemies === 2 && R.ally.allies === 1 && R.ally.count, R.ally);
    chk(tag + ' 「清空人机」后回到只有玩家', R.clear.actors === 1 && R.clear.bots === 0, R.clear);
    chk(tag + ' 恢复战斗无报错；「重置训练场」后仍为空训练场', R.afterResume.state === 'battle' && !R.afterResume.paused && !R.afterResume.modal && R.reset.bots === 0 && R.reset.training, { a: R.afterResume, r: R.reset });
    chk(tag + ' 常规 TDM 不受影响（仍生成满编人机）', R.normal.bots >= 4 && R.normal.actors >= 5, R.normal);
    chk(tag + ' 全程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } finally { await b.close(); }
}
await run('桌面', { w: 1280, h: 680, m: false });
await run('手机', { w: 844, h: 390, m: true });
console.log(`\n== 第 135 批结果：${pass}/${fail} ==`);
process.exit(fail ? 1 : 0);
