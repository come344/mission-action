// 第 140 批（v94.46）：连杀奖励就绪期间，连杀按钮常驻显示（不再 5 秒淡出）；未就绪仍短暂提示 5 秒；触屏提示改为「点击释放」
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
chk('源码：第 140 批就绪期间常驻显示 + 触屏点击释放提示', /\(ready \|\| _nowS < \(sb\._stUntil \|\| 0\)\)/.test(HTML) && /点击释放/.test(HTML));

async function run(tag, cfg) {
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait;
  try {
    await b.nav(url);
    for (let i = 0; i < 300; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    const R = await ev(`(async()=>{
      const out = {}; const g = G.Game, UI = G.UI;
      g.startBattle({ mode: 'tdm', mapId: 'train', diff: 0, training: true });
      g.frozenAI = true; g.subState = 'playing'; g.countdown = 0; g.playerLocked = false; g.paused = false;
      await new Promise(r => setTimeout(r, 80));
      const p = g.player; p.alive = true; p.hp = 100;
      const sb = document.getElementById('streakBtn'), tipEl = document.getElementById('streakTip');
      window.sfx = () => {}; if (G.voiceSay) G.voiceSay = () => {};
      // 未就绪且 5 秒到期 → 仍自动隐藏
      p.streaksReady = []; p.streak = 0; sb._tip = null; UI.frameHud(0.016);
      sb._stUntil = performance.now() / 1000 - 1; UI.frameHud(0.016);
      out.hiddenNotReady = sb.classList.contains('stHide') === true;
      // 奖励就绪 → 显示 + 高亮 ready
      p.streaksReady = ['sentry']; p.streak = 5; UI.frameHud(0.016);
      out.readyShown = sb.classList.contains('stHide') === false && sb.classList.contains('ready') === true;
      out.readyTip = tipEl.textContent;
      out.tipHasRelease = ${cfg.m ? "/点击释放/.test(tipEl.textContent)" : "/按.*使用/.test(tipEl.textContent)"};
      // 5 秒倒计时到期（甚至设成很久以前）→ 就绪期间依然常驻可见
      sb._stUntil = performance.now() / 1000 - 60; UI.frameHud(0.016);
      out.stayAfterExpire = sb.classList.contains('stHide') === false && sb.classList.contains('ready') === true;
      // 多帧持续 3 秒模拟：依然可见
      for (let i = 0; i < 90; i++) UI.frameHud(0.033);
      out.stayLoop = sb.classList.contains('stHide') === false;
      // 点按按钮释放连杀 → 清空奖励后到期自动隐藏（未就绪不再常驻）
      UI._suppressModalClickUntil = 0;
      g.useStreak();
      out.used = p.streaksReady.length === 0;
      sb._stUntil = performance.now() / 1000 - 1; UI.frameHud(0.016);
      sb._tip = tipEl.textContent; sb._stUntil = performance.now() / 1000 - 1; UI.frameHud(0.016);
      out.hiddenAfterUse = sb.classList.contains('stHide') === true && sb.classList.contains('ready') === false;
      // 阵亡 → 隐藏
      p.streaksReady = ['uav']; p.streak = 3; UI.frameHud(0.016);
      const shownAlive = sb.classList.contains('stHide') === false;
      p.alive = false; UI.frameHud(0.016);
      out.deadHidden = shownAlive && sb.classList.contains('stHide') === true;
      return JSON.parse(JSON.stringify(out));
    })()`);
    chk(tag + ' 未就绪时 5 秒到期仍自动隐藏（原逻辑保留）', R.hiddenNotReady, R);
    chk(tag + ' 连杀奖励就绪 → 按钮显示并橙色高亮（' + (cfg.m ? '手机显示「点击释放」' : 'PC 显示按键提示') + '）',
      R.readyShown && R.tipHasRelease && (cfg.m ? !/按 E 使用/.test(R.readyTip) : true), R);
    chk(tag + ' 就绪期间即使 5 秒提示到期 / 持续 3 秒循环后按钮依然常驻可见', R.stayAfterExpire && R.stayLoop, R);
    chk(tag + ' 点按释放连杀后奖励清空，按钮恢复未就绪短暂提示并在到期后隐藏', R.used && R.hiddenAfterUse, R);
    chk(tag + ' 阵亡时按钮隐藏', R.deadHidden, R);
    chk(tag + ' 全程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } finally { await b.close(); }
}
await run('桌面', { w: 1280, h: 680, m: false });
await run('手机', { w: 844, h: 390, m: true });
console.log(`\n== 第 140 批结果：${pass}/${fail} ==`);
process.exit(fail ? 1 : 0);
