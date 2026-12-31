// 第 144 批（v94.50）：训练场手动添加的人机统一改名「Bot」（暂停面板添加敌方 / 友方与 trainAddBot 均生效）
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
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info === undefined ? null : info).slice(0, 1400))); if (ok) pass++; else fail++; };
chk('源码：trainAddBot 统一将人机名称设为 Bot（仅训练场手动添加路径）',
  /prof\.name = 'Bot';   \/\/ 第 144 批：训练场手动添加的人机统一改名/.test(HTML));

async function run(tag, cfg) {
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait;
  try {
    await ev(`localStorage.removeItem('cod_op_save_v1');`).catch(() => {});
    await b.nav(url);
    for (let i = 0; i < 300; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    const R = await ev(`(async()=>{
      const out = {}; const g = G.Game, UI = G.UI;
      g.startBattle({ mode: 'tdm', mapId: 'train', diff: 0, training: true });
      g.frozenAI = true; g.subState = 'playing'; g.countdown = 0; g.playerLocked = false; g.paused = false;
      await new Promise(r => setTimeout(r, 60));
      const botsOf = () => (g.actors || []).filter(a => a && a.isBot);
      out.startBots = botsOf().length;
      // 暂停面板：添加敌方 / 友方人机
      UI.pauseGame();
      document.querySelector('#modalBody [data-act="trainAddEnemy"]').click(); await new Promise(r => setTimeout(r, 30));
      document.querySelector('#modalBody [data-act="trainAddEnemy"]').click(); await new Promise(r => setTimeout(r, 20));
      document.querySelector('#modalBody [data-act="trainAddAlly"]').click(); await new Promise(r => setTimeout(r, 20));
      const bs = botsOf();
      out.added = { n: bs.length, names: bs.map(x => x.name), allBot: bs.length === 3 && bs.every(x => x.name === 'Bot'), teams: bs.map(x => x.team === g.player.team ? 'ally' : 'foe') };
      // 直接调用 trainAddBot 也命名为 Bot；重复创建不会改名成其它
      UI.closeModal();
      const b1 = g.trainAddBot(1), b2 = g.trainAddBot(0);
      out.direct = { n1: b1 && b1.name, n2: b2 && b2.name, allBot: botsOf().every(x => x.name === 'Bot') };
      // 清空再添加仍是 Bot
      document.querySelector('#modalBody [data-act="trainClearBots"]') && null;
      g.trainClearBots(); const b3 = g.trainAddBot(1);
      out.afterClear = { n: botsOf().length, name: b3 && b3.name };
      // 普通模式（非训练场）人机名字不被改为 Bot
      g.startBattle({ mode: 'tdm', mapId: 'desert', diff: 1, ranked: false, training: false });
      const nb = botsOf();
      out.normal = { n: nb.length, names: nb.slice(0, 6).map(x => x.name), notAllBot: nb.length > 0 && !nb.every(x => x.name === 'Bot') };
      return JSON.parse(JSON.stringify(out));
    })()`);
    chk(tag + ' 训练场初始无人；暂停面板添加 2 名敌方 + 1 名友方人机，名称全部为「Bot」',
      R.startBots === 0 && R.added.n === 3 && R.added.allBot === true && R.added.names.join(',') === 'Bot,Bot,Bot', R.added);
    chk(tag + ' trainAddBot 直接添加（敌方 / 友方）同样命名为 Bot，清空后重新添加仍为 Bot',
      R.direct.n1 === 'Bot' && R.direct.n2 === 'Bot' && R.direct.allBot === true && R.afterClear.n === 1 && R.afterClear.name === 'Bot', { d: R.direct, c: R.afterClear });
    chk(tag + ' 仅训练场手动人机改名：普通模式人机保持随机昵称（非全部 Bot）',
      R.normal.n > 0 && R.normal.notAllBot === true, R.normal);
    chk(tag + ' 全程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } finally { await b.close(); }
}
await run('桌面', { w: 1280, h: 680, m: false });
await run('手机', { w: 844, h: 390, m: true });
console.log(`\n== 第 144 批结果：${pass}/${fail} ==`);
process.exit(fail ? 1 : 0);
