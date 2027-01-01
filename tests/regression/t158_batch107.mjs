// 第 107 批（v94.13）验收：大厅背景改版
// ① 移除全部吊灯、吊杆、灯泡、体积光锥、地面光斑与聚光灯（无 SpotLight，场景不再有 menuLamp/menuLight 对象）；
// ② 场景整体调亮（背景/雾提亮，环境光/半球光/主辅光增强）；
// ③ 墙面中灰色、地板军绿色、天花板深灰色；
// ④ 天花板左 / 中 / 右 3 盏方形白色平板灯嵌入顶棚（方形、白色、y 贴近顶棚，3 盏 PointLight 冷白补光）；
// ⑤ 桌面 / 手机双端运行无脚本错误，截图留档。
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';

const __HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__HERE, '../..');
const FILE = path.join(ROOT, '使命行动.html');
const SHOT = path.join(ROOT, 'tests', 'screenshots') + path.sep;
const url = pathToFileURL(FILE).href;
const HTML = fs.readFileSync(FILE, 'utf8');
const J = s => JSON.parse(s);
let pass = 0, fail = 0; const fails = [];
const chk = (name, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + name + (ok ? '' : ' :: ' + JSON.stringify(info))); if (ok) pass++; else { fail++; fails.push(name); } };

// 源码静态检查：buildMenuScene 区块
const menuSrc = (HTML.match(/buildMenuScene\(\) \{([\s\S]*?)\n  randomizeMenuSquad\(\)/) || [])[1] || '';
chk('源码：大厅已移除吊灯/吊杆/灯泡/光锥/光斑/聚光灯代码',
  menuSrc.length > 1000 && !/menuLampCable|menuLampShade|menuLampBulb|menuLightCone|menuLightPool|new THREE\.SpotLight|lampPos/.test(menuSrc), { len: menuSrc.length });
chk('源码：大厅配色为灰墙 / 军绿地板 / 深灰天花板，并有 3 盏嵌顶方形白灯与提亮照明',
  /pbox\(34, 0\.3, 32, 0x4c5b3a/.test(menuSrc) && /pbox\(32, 7\.4, 0\.6, 0x70747a/.test(menuSrc)
  && /solidBox\(32, 0\.35, 28, 0x24282d\)/.test(menuSrc)
  && /BoxGeometry\(3\.46, 0\.05, 3\.46\)/.test(menuSrc) && /menuCeilingPanel/.test(menuSrc) && /ceilingPanels\.push/.test(menuSrc)
  && /new THREE\.HemisphereLight\(0xa4afbf, 0x434a3c, 1\.0\)/.test(menuSrc)
  && /new THREE\.AmbientLight\(0x9aa3b2, 0\.48\)/.test(menuSrc) && /new THREE\.DirectionalLight\(0xe2e8f2, 0\.62\)/.test(menuSrc)
  && /sc\.background = new THREE\.Color\(0x15181d\)/.test(menuSrc), { len: menuSrc.length });

const boot = async (b) => { await b.nav(url); for (let i = 0; i < 240; i++) { if (await b.ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await b.wait(100); } };

for (const cfg of [{ w: 1280, h: 720, m: false, tag: '桌面' }, { w: 844, h: 390, m: true, tag: '手机' }]) {
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait, tag = cfg.tag;
  try {
    await boot(b);
    chk(tag + ' 启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

    const lobby = J(await ev(`JSON.stringify((()=>{
      const sc = G.Game.menuScene, mr = G.Game.menuRange || sc.userData.menuRange;
      const names = {}, points = [];
      sc.traverse(o => {
        if (o.name) names[o.name] = (names[o.name] || 0) + 1;
        if (o.isSpotLight) names.__spot = (names.__spot || 0) + 1;
        if (o.isPointLight) points.push({ x: +o.position.x.toFixed(2), y: +o.position.y.toFixed(2), z: +o.position.z.toFixed(2), color: o.color.getHexString(), intensity: o.intensity });
      });
      const bg = sc.background.getHexString();
      const lum = parseInt(bg.slice(0,2),16)*0.2126 + parseInt(bg.slice(2,4),16)*0.7152 + parseInt(bg.slice(4,6),16)*0.0722;
      const panels = [];
      sc.traverse(o => {
        if (o.name === 'menuCeilingPanel') {
          const p = o.geometry && o.geometry.parameters || {};
          panels.push({ x: +o.position.x.toFixed(2), y: +o.position.y.toFixed(2), z: +o.position.z.toFixed(2), w: p.width, h: p.height, d: p.depth, color: o.material && o.material.color ? o.material.color.getHexString() : '', basic: !!(o.material && o.material.isMeshBasicMaterial) });
        }
      });
      return { mr, bg, lum, names, points, panels, camY: G.Game.menuCam ? +G.Game.menuCam.position.y.toFixed(2) : null };
    })())`));

    chk(tag + ' 大厅已无吊灯/吊杆/灯泡/光锥/光斑与聚光灯对象，背景更亮',
      lobby.names.menuLampCable === undefined && lobby.names.menuLampShade === undefined && lobby.names.menuLampBulb === undefined
      && lobby.names.menuLightCone === undefined && lobby.names.menuLightPool === undefined && lobby.names.__spot === undefined
      && lobby.bg === '15181d' && lobby.lum > 22, { bg: lobby.bg, lum: lobby.lum, names: lobby.names });

    chk(tag + ' 天花板左/中/右 3 盏方形白色嵌顶板灯（方形/白色/贴近天花板）',
      lobby.mr && lobby.mr.ceilingPanels === 3 && lobby.mr.lamps.length === 0 && lobby.mr.spotlights === 0
      && lobby.panels.length === 3
      && lobby.panels.map(p => p.x).sort((a,b) => a-b).join(',') === '-8,0,8'
      && lobby.panels.every(p => p.w === 3.46 && p.d === 3.46 && Math.abs(p.w - p.d) < 1e-6 && p.y >= 7.25 && p.y <= 7.45 && p.z === -9 && p.color === 'f4f7ff' && p.basic)
      && lobby.points.length === 3 && lobby.points.every(p => p.color === 'f5f7ff' && p.y >= 6.7 && p.y <= 7.0), lobby);

    chk(tag + ' 大厅配色信息：中灰墙 / 军绿地板 / 深灰天花板，训练场标签与 4 靶位保留',
      lobby.mr.style === 'indoor-training-range' && lobby.mr.dark === false && lobby.mr.targets === 4
      && lobby.mr.wallColor === 0x70747a && lobby.mr.floorColor === 0x4c5b3a && lobby.mr.ceilingColor === 0x24282d
      && lobby.mr.depth === 32 && lobby.mr.backWallZ === -16 && lobby.mr.ceilingDepth === 28
      && lobby.names.menuRangeSign === 1 && lobby.names.menuTarget === 4, { mr: lobby.mr, names: lobby.names });

    await wait(300);
    await b.shot(SHOT + 't158_menu_' + (cfg.m ? 'touch' : 'pc') + '.png');
    chk(tag + ' 大厅渲染后无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } catch (e) {
    chk(tag + ' 测试执行异常', false, String(e && e.stack || e));
  } finally { await b.close(); }
}

console.log(`\n==== t158 第107批（v94.13 大厅背景改版）：${pass} PASS / ${fail} FAIL ====`);
process.exit(fail ? 1 : 0);
