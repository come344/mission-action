// 第 164 批（v94.70）：角色护目镜随机配色验收 —— 10 色霓虹调色板、不同 seed 角色颜色不同、玩家/预览随机、仍为自发光护目镜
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

chk('源码：第 164 批护目镜随机调色板与取色逻辑存在', /G\.OP_VISOR_PALETTE = \[0x63e2ff/.test(HTML) && /_vCol = _vp\[_vSeed % _vp\.length\]/.test(HTML));

const b = await launch({ width: 1280, height: 720, mobile: false });
const ev = b.ev, wait = b.wait;
try {
  await b.nav(url);
  for (let i = 0; i < 240; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
  chk('启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  const d = J(await ev(`JSON.stringify((()=>{
    const pal = G.OP_VISOR_PALETTE;
    const hex = m => '#' + m.color.getHexString();
    const visors = g => { const s = new Set(); g.traverse(o => { if (!o.isMesh) return; const ms = Array.isArray(o.material) ? o.material : [o.material]; for (const m of ms) if (m && m.emissiveIntensity === 0.75) s.add(hex(m)); }); return [...s]; };
    const bySeed = [], seedColors = {};
    for (let i = 1; i <= 24; i++) {
      const g = G.buildOperator({ outfit: (i * 7) % 4, gender: i % 2 ? 'male' : 'female', weapon: 'm4a1', seed: i });
      const v = visors(g); bySeed.push(v); seedColors[i] = v;
    }
    const all = new Set(bySeed.flat());
    const rand = new Set();
    for (let i = 0; i < 16; i++) { const g = G.buildOperator({ outfit: 0, gender: 'male', weapon: 'm4a1' }); visors(g).forEach(c => rand.add(c)); }
    const palHex = pal.map(c => '#' + c.toString(16).padStart(6, '0'));
    return { pal, nPal: pal.length, all: [...all], rand: [...rand], seed11: seedColors[11], seed12: seedColors[12], everyValid: bySeed.flat().length > 0 && bySeed.flat().every(c => palHex.includes(c)) && [...rand].every(c => palHex.includes(c)), allHaveOne: bySeed.every(v => v.length >= 1) };
  })())`));
  chk('调色板 10 色且均不重复（非统一青色）', d.nPal === 10 && new Set(d.pal).size === 10 && !(d.all.length === 1 && d.all[0] === '#63e2ff'), d);
  chk('24 个不同 seed 角色护目镜颜色分散（≥6 种）', d.all.length >= 6, d.all);
  chk('相邻 seed 颜色不同', JSON.stringify(d.seed11) !== JSON.stringify(d.seed12), { a: d.seed11, b: d.seed12 });
  chk('无 seed 的玩家/大厅预览也随机出多种颜色（≥2 种）', d.rand.length >= 2, d.rand);
  chk('颜色全部来自调色板且每个角色均有护目镜自发光材质', d.everyValid && d.allHaveOne, d);
} finally { await b.close(); }
console.log(`\nRESULT: ${pass} PASS / ${fail} FAIL`);
if (fail) { console.log('FAILS: ' + fails.join(' | ')); process.exit(1); }
