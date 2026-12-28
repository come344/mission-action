// 第 97 批（v94.3）验收：大厅模式格统一黑底 ——
// 近战对决 / 手枪对决 / 霰弹对决取消橙色（暖色）底色与专属左边线，未选中时与其他模式格同为黑色底 + 默认灰色左线；
// 选中态（.qchip.on）仍保留橙色渐变选中指示；双端计算样式实测 + 截图人工复核。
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

// 静态源码：三种模式不再有专属背景/左边线选择器，底样式保持黑色半透明
chk('源码：近战/手枪/霰弹三种模式不再有专属 qchip 高亮规则，统一使用 .qchip 黑色底', !/qchip\[data-mode="(melee|pistol|shotgun)"\]/.test(HTML) && /\.qchip\{[^}]*background:rgba\(10,15,20,\.88\)/.test(HTML) && /\.qchip\.on\{background:linear-gradient/.test(HTML));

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
      const chips = [...document.querySelectorAll('.qchip')];
      const pick = (sel) => { const c = chips.find(x => x.dataset.mode === sel); if (!c) return null; const cs = getComputedStyle(c); return { on: c.classList.contains('on'), bg: cs.backgroundColor, img: cs.backgroundImage, bl: cs.borderLeftColor, color: cs.color }; };
      const special = {}; for (const id of ['melee', 'pistol', 'shotgun']) special[id] = pick(id);
      const on = pick((G.Game && G.Game.quickMode) || 'tdm');
      const others = chips.filter(x => !['melee', 'pistol', 'shotgun'].includes(x.dataset.mode) && !x.classList.contains('on')).map(x => ({ id: x.dataset.mode, ...(() => { const cs = getComputedStyle(x); return { bg: cs.backgroundColor, img: cs.backgroundImage, bl: cs.borderLeftColor }; })() }));
      return { n: chips.length, special, on, others };
    })())`));

    const BLACK = 'rgba(10, 15, 20, 0.88)', GRAY = 'rgb(91, 107, 122)';
    chk(tag + ' 大厅共 14 个模式格，近战/手枪/霰弹三个模式格均存在', res.n === 14 && res.special.melee && res.special.pistol && res.special.shotgun, { n: res.n, special: res.special });
    for (const id of ['melee', 'pistol', 'shotgun']) {
      const s = res.special[id];
      chk(tag + ' 模式格「' + id + '」未选中时为统一黑色底、无渐变、默认灰色左线（不再橙色高亮）', s && s.on === false && s.bg === BLACK && s.img === 'none' && s.bl === GRAY, s);
    }
    chk(tag + ' 其余未选中模式格均为黑色底且无渐变；选中态仍保留橙色渐变选中指示', res.others.length === 10 && res.others.every(o => o.bg === BLACK && o.img === 'none') && res.on && res.on.on === true && /linear-gradient/.test(res.on.img), { others: res.others.length, on: res.on });

    const sc = await b.shot(DIR + 't148_hall_modes_' + (cfg.m ? 'mb' : 'pc') + '.png');
    chk(tag + ' 大厅截图已生成（人工复核模式格配色）', sc !== false, sc);
    chk(tag + ' 全程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } finally {
    await b.close();
  }
}

await run('桌面', { w: 1280, h: 680, m: false });
await run('手机', { w: 844, h: 390, m: true });
console.log(`\n== 第 97 批专项：${pass} 通过 / ${fail} 失败 ==`);
if (fails.length) console.log('FAILS:', fails);
process.exit(fail ? 1 : 0);
