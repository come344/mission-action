// 第 167 批（v94.73）：溪谷山镇草坪质感与植被验收 —— 多尺度草色噪声 + 14×14 草坪细节贴图/凹凸 + 草丛/芦苇/野花/灌木（无碰撞、合批 3 网格）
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
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info === undefined ? null : info).slice(0, 1400))); if (ok) pass++; else { fail++; fails.push(n); } };

chk('源码：草坪多尺度噪声色块 + 程序化草叶细节贴图（14×14 + bump）+ 草丛/芦苇/野花/灌木',
  /const vnoise = \(x, z, cell, seed\) =>/.test(HTML) && /riverbendGrassDetail/.test(HTML) && /t\.repeat\.set\(12, 12\)/.test(HTML)
  && /bumpMap: grassTex, bumpScale: 0\.035/.test(HTML) && /colAt = \(x, z, h\) =>/.test(HTML)
  && /riverbendGrassTufts/.test(HTML) && /riverbendFlowers/.test(HTML) && /riverbendBushes/.test(HTML)
  && /riverbendRiverCx\(z\)\) < 6\.75/.test(HTML));

const b = await launch({ width: 1280, height: 720, mobile: false });
const ev = b.ev, wait = b.wait;
try {
  await b.nav(url);
  for (let i = 0; i < 240; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
  chk('启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  const d = J(await ev(`JSON.stringify((()=>{
    const m = G.buildMap('riverbend');
    const out = { ter: null, veg: {}, colliders: m.colliders.length };
    m.group.traverse(o => {
      if (!o.isMesh) return;
      if (o.name === 'terrain') { const mt = o.material; out.ter = { map: !!mt.map, mapName: mt.map && mt.map.name, rep: mt.map && mt.map.repeat ? [mt.map.repeat.x, mt.map.repeat.y] : null, bump: !!mt.bumpMap, bumpScale: mt.bumpScale, rough: mt.roughness, vcol: !!mt.vertexColors }; }
      if (o.name === 'riverbendGrassTufts') out.veg.grass = { tris: o.geometry.attributes.position.count / 3, tufts: o.userData.tufts, reeds: o.userData.reeds, noMerge: !!o.userData.noMerge, colors: !!o.geometry.attributes.color };
      if (o.name === 'riverbendFlowers') out.veg.flowers = { tris: o.geometry.attributes.position.count / 3, clusters: o.userData.flowers, colors: !!o.geometry.attributes.color };
      if (o.name === 'riverbendBushes') out.veg.bushes = { tris: o.geometry.attributes.position.count / 3, count: o.userData.bushes, colors: !!o.geometry.attributes.color };
    });
    return out;
  })())`));
  chk('地形草坪质感：草坪细节贴图 riverbendGrassDetail、512² 无缝平铺 12×12（约 7.7m 一循环）、凹凸 0.035、顶点色保留',
    d.ter && d.ter.map && d.ter.mapName === 'riverbendGrassDetail' && d.ter.rep && d.ter.rep[0] === 12 && d.ter.rep[1] === 12 && d.ter.bump && d.ter.bumpScale === 0.035 && d.ter.vcol, d.ter);
  chk('草丛植被：620 丛 + 86 处河岸芦苇，合并网格 ≥2700 三角面、带顶点色',
    d.veg.grass && d.veg.grass.tufts >= 600 && d.veg.grass.reeds >= 74 && d.veg.grass.tris >= 2700 && d.veg.grass.noMerge && d.veg.grass.colors, d.veg.grass);
  chk('野花点缀：≥90 簇彩色花瓣，合并网格三角面 ≥600',
    d.veg.flowers && d.veg.flowers.clusters >= 90 && d.veg.flowers.tris >= 600 && d.veg.flowers.colors, d.veg.flowers);
  chk('低矮灌木：≥28 丛双瓣低面数灌木，合并网格三角面 ≥900',
    d.veg.bushes && d.veg.bushes.count >= 28 && d.veg.bushes.tris >= 900 && d.veg.bushes.colors, d.veg.bushes);
} finally { await b.close(); }
console.log(`\nRESULT: ${pass} PASS / ${fail} FAIL`);
if (fail) { console.log('FAILS: ' + fails.join(' | ')); process.exit(1); }
