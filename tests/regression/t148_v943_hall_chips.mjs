// 第 103 批（v94.9）接管原第 97 批大厅模式格验收：
// 大厅左下「全部模式」板块与 14 个模式格已删除，模式与地图统一从「快速匹配」进入部署页选择；
// 双端检查无模式面板 / 模式格，快速匹配可打开部署页并直接切换 14 种模式，保留大厅截图供人工复核。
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

chk('源码：大厅左下模式面板与模式格容器已删除，快速匹配静态文案提示点击选择模式',
  !/id="modePanel"/.test(HTML) && !/id="quickModes"/.test(HTML) && !/class="modePanel"/.test(HTML)
  && /id="btnQuick"[\s\S]*?16 种模式 · 51 张地图/.test(HTML) && /id="modeChips"/.test(HTML));

async function run(tag, cfg) {
  console.log('==== ' + tag + ' ====');
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait;
  try {
    await ev(`localStorage.removeItem('cod_op_save_v1');`).catch(() => {});
    await b.nav(url);
    for (let i = 0; i < 220; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    chk(tag + ' 启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

    const res = J(await ev(`JSON.stringify((()=>{
      const q = document.getElementById('btnQuick');
      return { modePanel: !!(document.querySelector('.modePanel') || document.getElementById('modePanel')), chips: document.querySelectorAll('.qchip').length,
        quick: q ? q.innerText : '' };
    })())`));
    chk(tag + ' 大厅不再显示「全部模式」板块与 14 个模式格', !res.modePanel && res.chips === 0 && /点击选择/.test(res.quick) && /16 种模式 · 51 张地图/.test(res.quick), res);

    await ev(`document.getElementById('btnQuick').click()`); await wait(180);
    const dp = J(await ev(`JSON.stringify((()=>{ const chips=[...document.querySelectorAll('#modeChips .chip')]; return { screen:G.Game.state, on:document.getElementById('deploy').classList.contains('on'), n:chips.length, active:chips.filter(x=>x.classList.contains('on')).map(x=>x.dataset.mode) }; })())`));
    chk(tag + ' 快速匹配部署页列出 14 种模式，可直接选择', dp.screen === 'deploy' && dp.on && dp.n === 16 && dp.active.join(',') === 'tdm', dp);
    await ev(`document.querySelector('#modeChips .chip[data-mode="melee"]').click()`); await wait(100);
    const dp2 = J(await ev(`JSON.stringify((()=>({ mode:G.UI.deploy.mode, active:[...document.querySelectorAll('#modeChips .chip.on')].map(x=>x.dataset.mode), tag:document.getElementById('dpModeTag').innerText }))())`));
    chk(tag + ' 部署页内切换「近战对决」后模式与标签同步更新', dp2.mode === 'melee' && dp2.active.join(',') === 'melee' && /MELEE|近战/.test(dp2.tag), dp2);
    await ev(`document.getElementById('btnDeployBack').click()`); await wait(100);

    const sc = await b.shot(DIR + 't148_hall_modes_' + (cfg.m ? 'mb' : 'pc') + '.png');
    chk(tag + ' 大厅截图已生成（人工复核模式面板已移除）', sc !== false, sc);
    chk(tag + ' 全程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } finally {
    await b.close();
  }
}

await run('桌面', { w: 1280, h: 680, m: false });
await run('手机', { w: 844, h: 390, m: true });
console.log(`\n== 第 103 批大厅模式面板接管验收：${pass} 通过 / ${fail} 失败 ==`);
if (fails.length) console.log('FAILS:', fails);
process.exit(fail ? 1 : 0);