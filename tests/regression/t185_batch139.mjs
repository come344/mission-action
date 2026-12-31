// 第 139 批（v94.45）：设置里 PC 键位自定义另起一栏（第 3 栏「⌨ 键位设置」），不再挤在游戏设置中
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
chk('源码：设置第 3 栏「⌨ 键位设置」存在，键位自定义已移出游戏设置栏',
  /data-act="settingsTab" data-val="2">⌨ 键位设置<\/button>/.test(HTML) && /const keyBody = `/.test(HTML) && /tab === 2 \? keyBody : gameBody/.test(HTML));

async function run(tag, cfg) {
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait;
  try {
    await b.nav(url);
    for (let i = 0; i < 300; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    const R = await ev(`(async()=>{
      const out = {}; const UI = G.UI;
      const mb = () => (UI.$('modalBody') && UI.$('modalBody').innerHTML) || '';
      UI._suppressModalClickUntil = 0;
      const clk = (act, val) => UI.onModalClick({ target: { closest: () => ({ dataset: { act, val } }) }, preventDefault(){}, stopPropagation(){} });
      UI.closeModal(); UI.settingsTab = 0; UI.openSettings();
      const html0 = mb();
      out.tabs = (html0.match(/data-act="settingsTab"/g) || []).length;
      out.tab2Label = /data-act="settingsTab" data-val="2">⌨ 键位设置<\\/button>/.test(html0);
      out.tab0NoBind = (html0.match(/data-act="bindKey"/g) || []).length === 0 && !/data-act="resetKeys"/.test(html0);
      out.tab0HasGame = /data-opt="adsSens"/.test(html0) && /data-act="setOpt" data-val="smartFire"/.test(html0);
      // 点击第 3 栏按钮（走真实 onModalClick 路由）
      clk('settingsTab','2');
      const html2 = mb();
      out.clickedTab = UI.settingsTab === 2;
      out.tab2On = /class="setTab on"[^>]*data-act="settingsTab" data-val="2"/.test(html2) || /setTab on[^>]*data-val="2"/.test(html2);
      out.bindCount = (html2.match(/data-act="bindKey"/g) || []).length;
      out.keyActions = (G.KEY_ACTIONS || []).length;
      out.resetBtn = /data-act="resetKeys"/.test(html2);
      out.hasAllNames = (G.KEY_ACTIONS || []).every(a => html2.indexOf('⌨ ' + a.name) >= 0);
      out.hasNoGameRows = !/data-opt="adsSens"/.test(html2) && !/data-act="setOpt" data-val="smartFire"/.test(html2);
      out.tab2HasHint = /点击右侧键位按钮/.test(html2) && /Esc/.test(html2) && /互换/.test(html2);
      // 第 3 栏内点击按键改绑 → 保持在第 3 栏并进入等待新键状态
      clk('bindKey','forward');
      out.bindStayTab = UI._bindAction === 'forward' && UI.settingsTab === 2 && /按下新键…/.test(mb());
      // 捕获阶段按 U 完成绑定，仍在第 3 栏
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyU', key: 'u', bubbles: true, cancelable: true }));
      out.bindDone = G.keybindOf('forward') === 'KeyU' && UI._bindAction === null && UI.settingsTab === 2 && /data-val="forward"[^>]*>U<\\/button>/.test(mb());
      // 恢复默认键位按钮
      clk('resetKeys');
      out.resetDone = G.keybindOf('forward') === 'KeyW' && UI.settingsTab === 2;
      // 其余两栏仍可切换
      clk('settingsTab','1');
      out.tab1 = UI.settingsTab === 1 && /账号与云同步|acc/i.test(mb());
      clk('settingsTab','0');
      out.tab0 = UI.settingsTab === 0 && /data-opt="adsSens"/.test(mb());
      UI.closeModal();
      return JSON.parse(JSON.stringify(out));
    })()`);
    chk(tag + ' 设置栏共 3 个分栏，新增「⌨ 键位设置」', R.tabs === 3 && R.tab2Label, R);
    chk(tag + ' 游戏设置栏不再包含任何键位按钮（不再拥挤）', R.tab0NoBind && R.tab0HasGame, R);
    chk(tag + ' 点击第 3 栏切换生效且高亮，显示全部 ' + R.keyActions + ' 项键位 + 恢复默认 + 说明',
      R.clickedTab && R.tab2On && R.bindCount === R.keyActions && R.bindCount === 25 && R.resetBtn && R.hasAllNames && R.tab2HasHint, R);
    chk(tag + ' 第 3 栏只含键位内容（不混入游戏设置项）', R.hasNoGameRows, R);
    chk(tag + ' 第 3 栏内改绑/按新键/恢复默认后仍停留在第 3 栏并即时刷新', R.bindStayTab && R.bindDone && R.resetDone, R);
    chk(tag + ' 第 1 栏账号与云同步、第 2 栏游戏设置来回切换正常', R.tab1 && R.tab0, R);
    chk(tag + ' 全程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } finally { await b.close(); }
}
await run('桌面', { w: 1280, h: 680, m: false });
await run('手机', { w: 844, h: 390, m: true });
console.log(`\n== 第 139 批结果：${pass}/${fail} ==`);
process.exit(fail ? 1 : 0);
