// 第 164–165 批（v94.70 → v94.71）：护目镜最终样式验收 —— 撤销霓虹随机护目镜，按参考图改回深色暗青蓝镜片（0x111b22 + 0x1e5f73×0.5），补鼻梁与双耳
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
let pass = 0, fail = 0; const fails = [];
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info === undefined ? null : info).slice(0, 1200))); if (ok) pass++; else { fail++; fails.push(n); } };

chk('源码：固定暗青蓝护目镜（已删除随机霓虹调色板）', /const visorM = opMat\('visor', 0x111b22, 0x1e5f73, 20\)/.test(HTML) && !/OP_VISOR_PALETTE/.test(HTML));
chk('源码：战术角色补鼻梁 + 双耳（与参考图面部一致）', /box\(headG, 0\.058, 0\.082, 0\.07, skinM, 0, -0\.028, 0\.155\)/.test(HTML) && /box\(headG, 0\.042, 0\.085, 0\.06, skinM, -0\.148, -0\.005, 0\.0\)/.test(HTML));

const b = await launch({ width: 1280, height: 720, mobile: false });
const ev = b.ev, wait = b.wait;
try {
  await b.nav(url);
  for (let i = 0; i < 240; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
  chk('启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  const d = J(await ev(`JSON.stringify((()=>{
    const hex = m => '#' + m.color.getHexString();
    const visors = g => { const s = new Set(); g.traverse(o => { if (!o.isMesh) return; const ms = Array.isArray(o.material) ? o.material : [o.material]; for (const m of ms) if (m && m.emissive && m.emissive.getHexString() === '1e5f73' && (hex(m) === '#111b22' || hex(m) === '#3a94ad')) s.add(hex(m) + '/' + '#' + m.emissive.getHexString() + '/' + m.emissiveIntensity); }); return [...s]; };
    const all = [];
    for (let i = 0; i < 12; i++) { const g = G.buildOperator({ outfit: i * 11 % 40, gender: i % 2 ? 'male' : 'female', weapon: 'm4a1', seed: i + 1 }); all.push(...visors(g)); }
    const rnd = []; for (let i = 0; i < 6; i++) { const g = G.buildOperator({ outfit: 0, gender: 'male', weapon: 'm4a1' }); rnd.push(...visors(g)); }
    const g0 = G.buildOperator({ outfit: 0, gender: 'male', weapon: 'm4a1', seed: 1 });
    let bright = 0; g0.traverse(o => { if (o.isMesh) { const ms = Array.isArray(o.material) ? o.material : [o.material]; for (const m of ms) if (m && m.emissiveIntensity === 0.75) bright++; } });
    return { all: [...new Set(all)], rnd: [...new Set(rnd)], bright };
  })())`));
  chk('所有角色护目镜统一为 #111b22 镜片底 + #1e5f73 自发光 0.5（另仅固定 #3a94ad 高光条，不再随机霓虹色）', d.all.includes('#111b22/#1e5f73/0.5') && d.all.every(x => x === '#111b22/#1e5f73/0.5' || x === '#3a94ad/#1e5f73/0.5') && d.rnd.includes('#111b22/#1e5f73/0.5') && d.rnd.every(x => x === '#111b22/#1e5f73/0.5' || x === '#3a94ad/#1e5f73/0.5'), d);
  chk('角色身上不再出现旧版 0.75 高自发光镜片', d.bright === 0, d);
} finally { await b.close(); }
console.log(`\nRESULT: ${pass} PASS / ${fail} FAIL`);
if (fail) { console.log('FAILS: ' + fails.join(' | ')); process.exit(1); }
