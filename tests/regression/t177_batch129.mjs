// 第 129 批（v94.35）：游戏内按各种键不触发浏览器 / Windows 快捷键
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
const __HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__HERE, '../..');
const FILE = path.join(ROOT, '使命行动.html');
const url = pathToFileURL(FILE).href;
const HTML = fs.readFileSync(FILE, 'utf8');
const J = s => JSON.parse(s);
let pass = 0, fail = 0;
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info === undefined ? null : info).slice(0, 1200))); if (ok) pass++; else fail++; };
chk('源码：游戏内全键 preventDefault + 键盘锁定 API（lock/unlock 挂钩开局/结算/退出/全屏）', /第 129 批：游戏内吞掉按键默认行为/.test(HTML) && /navigator\.keyboard\.lock\(\)/.test(HTML) && /unlockGameKeys\(\)/.test(HTML) && /this\.lockGameKeys\(\);   \/\/ 第 129 批：进战场即锁定键盘/.test(HTML));
async function run(tag, cfg) {
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait;
  try {
    await ev(`localStorage.removeItem('cod_op_save_v1');`).catch(() => {});
    await b.nav(url);
    for (let i = 0; i < 300; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    const R = await ev(`(async()=>{
      window.__kb = { lock: 0, unlock: 0 };
      try { Object.defineProperty(navigator, 'keyboard', { value: { lock() { window.__kb.lock++; return Promise.resolve(); }, unlock() { window.__kb.unlock++; } }, configurable: true }); } catch (e) { window.__kbErr = String(e); }
      const g = G.Game;
      g.startBattle({ mode: 'tdm', mapId: 'dust', diff: 1, ranked: false, training: false });
      g.frozenAI = true; g.subState = 'playing'; g.countdown = 0; g.playerLocked = false; g.paused = false;
      await new Promise(r => setTimeout(r, 30));
      const out = { startLock: window.__kb.lock, kbErr: window.__kbErr || '' };
      const fire = (init) => { const e = new KeyboardEvent('keydown', Object.assign({ bubbles: true, cancelable: true }, init)); window.dispatchEvent(e); return e.defaultPrevented; };
      out.pTab = fire({ code: 'Tab', key: 'Tab' });
      out.pF5 = fire({ code: 'F5', key: 'F5' });
      out.pF12 = fire({ code: 'F12', key: 'F12' });
      out.pAltLeft = fire({ code: 'ArrowLeft', key: 'ArrowLeft', altKey: true });
      out.pCtrlS = fire({ code: 'KeyS', key: 's', ctrlKey: true });
      out.pMetaD = fire({ code: 'KeyD', key: 'd', metaKey: true });
      out.pAltF4 = fire({ code: 'F4', key: 'F4', altKey: true });
      out.pSpace = fire({ code: 'Space', key: ' ' });
      out.pSlash = fire({ code: 'Slash', key: '/' });
      out.pQuote = fire({ code: 'Quote', key: "'" });
      // 聊天输入中：不拦截，正常输入
      G.UI.chatTyping = true;
      out.chatW = fire({ code: 'KeyW', key: 'w' });
      G.UI.chatTyping = false;
      // 退出战场：解锁，且大厅快捷键恢复默认
      g.quitBattle(true);
      out.quitUnlock = window.__kb.unlock;
      out.menuF5 = fire({ code: 'F5', key: 'F5' });
      return out;
    })()`);
    chk(tag + (cfg.m ? ' 触屏端不调用键盘锁定（无物理键盘）' : ' 进入战场调用浏览器键盘锁定 API（navigator.keyboard.lock）'), (cfg.m ? R.startLock === 0 : R.startLock >= 1) && !R.kbErr, R);
    chk(tag + ' 战斗内 Tab / F5 / F12 / Alt+← / Ctrl+S / Win+D / Alt+F4 默认行为全部被拦截', R.pTab && R.pF5 && R.pF12 && R.pAltLeft && R.pCtrlS && R.pMetaD && R.pAltF4, R);
    chk(tag + ' 战斗内 空格 / 斜杠 / 引号 不再触发页面滚动与快速查找', R.pSpace && R.pSlash && R.pQuote, R);
    chk(tag + ' 聊天输入中不拦截按键（可正常打字）', R.chatW === false, R);
    chk(tag + ' 退出战场后解除键盘锁定，大厅快捷键恢复', R.quitUnlock >= 1 && R.menuF5 === false, R);
    chk(tag + ' 全程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } finally { await b.close(); }
}
await run('桌面', { w: 1280, h: 680, m: false });
await run('手机', { w: 844, h: 390, m: true });
console.log(`\n== 第 129 批结果：${pass}/${fail} ==`);
process.exit(fail ? 1 : 0);
