// 第 166 批（v94.72）：外观打磨验收 —— ① 圆润战术头型 + 写实包覆框式护目镜 ② 坦克连续履带环+履带齿 ③ APC 轮胎放大 ④ 大厅靶墙/顶棚纵深拉远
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

chk('源码：圆润战术头 CH_HEAD（bevel 0.24）+ 写实护目镜（镜翼/镜框/绑带）+ 连续履带 _vTankTrack + APC 大轮胎',
  /const CH_HEAD = _chamferMakeBox\(CH_BOX_REPS, \{ bevel: 0\.24/.test(HTML) && /G\.CH_HEAD = CH_HEAD/.test(HTML)
  && /const gog = \(gy, gz, gw, gh\) => \{/.test(HTML) && /sx \* 0\.68/.test(HTML) && /0\.022, 0\.034, 0\.285, frameM/.test(HTML)
  && /function _vTankTrack\(c, sx, o\)/.test(HTML) && /P\(w \+ 0\.035, 0\.05, 0\.13/.test(HTML)
  && /_vTankTrack\(c, sx, \{ x: 1\.62/.test(HTML) && /_vTankTrack\(c, sx, \{ x: 1\.6,/.test(HTML)
  && /_vWheel\(grp, put, vCyl, wheels, sx \* 1\.33, 0\.52, z, 1\.0, 0\.42/.test(HTML) && /sx \* 1\.34, 0\.53, z, 1\.04, 0\.44/.test(HTML));

const b = await launch({ width: 1280, height: 720, mobile: false });
const ev = b.ev, wait = b.wait;
try {
  await b.nav(url);
  for (let i = 0; i < 240; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
  chk('启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  const d = J(await ev(`JSON.stringify((()=>{
    const head = { bevel: G.CH_HEAD.userData.bevel, verts: G.CH_HEAD.attributes.position.count, hi: !!G.CH_HEAD.userData.chamferHi, boxVerts: G.CH_BOX.attributes.position.count };
    const hats = {};
    for (const h of ['helmet', 'cap', 'boonie', 'beret', 'headset', 'gasmask']) {
      const i = G.OUTFITS.findIndex(o => !o.anime && (o.hat || 'helmet') === h);
      const g = G.buildOperator({ outfit: i, gender: 'male', weapon: 'm4a1', seed: 7 });
      hats[h] = { n: i, headStyle: g.userData.headStyle, goggles: g.userData.goggles };
    }
    const vd = G.VEHICLES;
    const out = { head, hats, veh: {} };
    for (const id of ['tank', 'apc']) for (const team of [0, 1]) {
      const def = vd.find(v => v.id === id);
      const built = G.Game.buildVehicleMesh(def, team);
      const w0 = built.wheels[0];
      let tire = null, rim = null;
      if (w0) for (const ch of w0.children) { if (!tire) tire = ch; else if (!rim) rim = ch; }
      let meshes = 0, verts = 0; built.group.traverse(o => { if (o.isMesh) { meshes++; if (o.geometry && o.geometry.attributes && o.geometry.attributes.position) verts += o.geometry.attributes.position.count; } });
      out.veh[id + '_' + team] = { wheels: built.wheels.length, track: built.group.userData.track || null, tireR: tire ? +tire.scale.x.toFixed(2) : 0, tireW: tire ? +tire.scale.y.toFixed(2) : 0, meshes, verts };
    }
    const mr = G.Game.menuRange || (G.Game.menuScene && G.Game.menuScene.userData.menuRange);
    const targets = []; G.Game.menuScene.traverse(o => { if (o.name === 'menuTarget') targets.push(+o.position.z.toFixed(2)); });
    out.lobby = { depth: mr.depth, backWallZ: mr.backWallZ, ceilingDepth: mr.ceilingDepth, targets };
    return out;
  })())`));
  chk('战术头型更圆润：CH_HEAD bevel 0.24 / 细分后顶点数 > CH_BOX（' + d.head.verts + ' > ' + d.head.boxVerts + '）', d.head.bevel >= 0.23 && d.head.hi && d.head.verts > d.head.boxVerts, d.head);
  const std = ['helmet', 'cap', 'boonie', 'beret', 'headset'];
  chk('标准战术头饰全部使用写实包覆框式护目镜（2 镜翼/上下镜框/绕头绑带）', std.every(h => d.hats[h].n >= 0 && d.hats[h].headStyle === 'round-chamfer' && d.hats[h].goggles && d.hats[h].goggles.style === 'tactical-wrap-frame' && d.hats[h].goggles.wrapWings === 2 && d.hats[h].goggles.frame && d.hats[h].goggles.strap), d.hats);
  chk('防毒面具保留专属面罩样式', d.hats.gasmask.goggles && d.hats.gasmask.goggles.style === 'gasmask', d.hats.gasmask);
  chk('坦克履带重做：蓝方 M1A2 / 红方 T-90 均为连续履带环 + 履带齿，轮组仍 16',
    ['tank_0', 'tank_1'].every(k => d.veh[k].wheels === 16 && d.veh[k].track && d.veh[k].track.style === 'continuous-cleats' && d.veh[k].track.cleats === true && d.veh[k].track.width >= 0.58), d.veh);
  chk('APC 轮胎放大：LAV-25 直径 1.00m/宽 0.42，BTR-90 直径 1.04m/宽 0.44，轮组仍 8',
    d.veh.apc_0.wheels === 8 && d.veh.apc_1.wheels === 8 && d.veh.apc_0.tireR >= 0.98 && d.veh.apc_0.tireW >= 0.4 && d.veh.apc_1.tireR >= 1.02 && d.veh.apc_1.tireW >= 0.42, d.veh);
  chk('大厅靶墙与顶棚拉远：纵深 32 / 靶墙 z=-16 / 顶棚深 28 / 4 个靶纸全部位于 z=-15.64',
    d.lobby.depth === 32 && d.lobby.backWallZ === -16 && d.lobby.ceilingDepth === 28 && d.lobby.targets.length === 4 && d.lobby.targets.every(z => z === -15.64), d.lobby);
} finally { await b.close(); }
console.log(`\nRESULT: ${pass} PASS / ${fail} FAIL`);
if (fail) { console.log('FAILS: ' + fails.join(' | ')); process.exit(1); }
