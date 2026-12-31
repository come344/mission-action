// 第 143 批（v94.49）：禁用技能的模式（狙击 / 爆破 / 军备竞赛 / 近战 / 手枪 / 霰弹 / 轮盘）不再显示「连杀奖励 ⛔ 本模式禁用技能 · 连杀 N/3」提示条 —— 连杀按钮直接常驻隐藏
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
chk('源码：第 143 批 noSkills 模式隐藏连杀按钮（tip 置空、_stUntil 归零、_stShow 强制 false）',
  /const _noSkill = !!G_\.noSkills;/.test(HTML) && /sb\._stUntil = _noSkill \? 0 :/.test(HTML) &&
  /const _stShow = !_noSkill && !!p\.alive/.test(HTML) && !/本模式禁用技能 · 连杀/.test(HTML.replace(/\/\/[^\n]*/g, '')));

async function run(tag, cfg) {
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait;
  try {
    await b.nav(url);
    for (let i = 0; i < 300; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    const R = await ev(`(async()=>{
      const out = {}; const g = G.Game, UI = G.UI;
      window.sfx = () => {}; if (G.voiceSay) G.voiceSay = () => {};
      // 1) 狙击模式：14 连杀也不能出现禁用提示条
      g.startBattle({ mode: 'sniper', mapId: 'desert', diff: 0, ranked: false });
      g.frozenAI = true; g.subState = 'playing'; g.countdown = 0; g.playerLocked = false; g.paused = false;
      await new Promise(r => setTimeout(r, 80));
      const p = g.player; p.alive = true; p.hp = p.maxHp;
      const sb = document.getElementById('streakBtn'), tipEl = document.getElementById('streakTip');
      p.streak = 14; p.streaksReady = []; sb._tip = 'x'; sb._stUntil = performance.now() / 1000 + 99; UI.frameHud(0.016); UI.frameHud(0.016);
      const cs = getComputedStyle(sb);
      out.sniper = { noSkills: !!g.noSkills, stHide: sb.classList.contains('stHide'), display: cs.display, opacity: cs.opacity, vis: cs.visibility, tip: tipEl.textContent, ready: sb.classList.contains('ready'), stUntil: sb._stUntil || 0, text: sb.innerText };
      // 2) 连续帧 + 击杀数变化（3/5/7/9）仍保持隐藏
      let everShown = false;
      for (const ks of [3, 5, 7, 9, 14]) { p.streak = ks; UI.frameHud(0.016); if (!sb.classList.contains('stHide')) everShown = true; }
      for (let i = 0; i < 60; i++) { UI.frameHud(0.033); if (!sb.classList.contains('stHide')) everShown = true; }
      out.sniperLoopShown = everShown; out.sniperTipAfter = tipEl.textContent;
      // 3) 通用禁用技能（爆破等）：g.noSkills=true 同样隐藏；关闭 noSkills 后恢复正常
      g.noSkills = true; p.streak = 5; p.streaksReady = ['sentry']; UI.frameHud(0.016);
      out.disableHide = sb.classList.contains('stHide') === true && !sb.classList.contains('ready');
      g.noSkills = false; UI.frameHud(0.016);
      out.restoreShow = sb.classList.contains('stHide') === false && sb.classList.contains('ready') === true && /哨戒机枪/.test(tipEl.textContent);
      // 4) 普通团队死斗：未禁用技能，连杀按钮正常短暂提示 / 就绪常驻逻辑不受影响
      g.startBattle({ mode: 'tdm', mapId: 'train', diff: 0, training: true });
      g.frozenAI = true; g.subState = 'playing'; g.countdown = 0; g.playerLocked = false; g.paused = false;
      await new Promise(r => setTimeout(r, 80));
      const p2 = g.player; p2.alive = true; p2.hp = 100; p2.streaksReady = ['sentry']; p2.streak = 5; sb._tip = null; UI.frameHud(0.016);
      out.tdm = { noSkills: !!g.noSkills, stHide: sb.classList.contains('stHide'), ready: sb.classList.contains('ready'), tip: tipEl.textContent };
      return JSON.parse(JSON.stringify(out));
    })()`);
    chk(tag + ' 狙击模式禁用技能：连杀按钮常驻隐藏（stHide + display:none / opacity 0），提示文字为空，不出现「本模式禁用技能 · 连杀 14/3」',
      R.sniper.noSkills === true && R.sniper.stHide === true && R.sniper.tip === '' && !/禁用技能/.test(R.sniper.text) && !/14\/3/.test(R.sniper.text) && (R.sniper.display === 'none' || parseFloat(R.sniper.opacity) < 0.05), R.sniper);
    chk(tag + ' 狙击模式击杀数变化（3/5/7/9/14 杀）与持续多帧都不会闪出提示条',
      R.sniperLoopShown === false && R.sniperTipAfter === '', { everShown: R.sniperLoopShown, tip: R.sniperTipAfter });
    chk(tag + ' 任意禁用技能模式（noSkills）都隐藏按钮；解除禁用后恢复就绪常驻显示',
      R.disableHide === true && R.restoreShow === true, { hide: R.disableHide, restore: R.restoreShow });
    chk(tag + ' 普通模式（团队死斗）连杀奖励就绪按钮正常显示，不受影响',
      R.tdm.noSkills === false && R.tdm.stHide === false && R.tdm.ready === true && /哨戒机枪/.test(R.tdm.tip), R.tdm);
    chk(tag + ' 全程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } finally { await b.close(); }
}
await run('桌面', { w: 1280, h: 680, m: false });
await run('手机', { w: 844, h: 390, m: true });
console.log(`\n== 第 143 批结果：${pass}/${fail} ==`);
process.exit(fail ? 1 : 0);
