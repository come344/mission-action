// 第 127 批（v94.33）：武器掉落去掉黑色小方块底座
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
chk('源码：掉落武器不再创建黑色方块底座（阵亡掉落与地图武器补给均已移除）', !/const base = new THREE\.Mesh\(UNIT_BOX, mat\(0x2c2a22\)\)/.test(HTML) && /if \(kind !== 'weapon'\) \{/.test(HTML) && /第 127 批：去掉掉落武器脚下的黑色小方块底座/.test(HTML));
async function run(tag, cfg) {
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait;
  try {
    await ev(`localStorage.removeItem('cod_op_save_v1');`).catch(() => {});
    await b.nav(url);
    for (let i = 0; i < 300; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    const R = J(await ev(`JSON.stringify((()=>{
      const g = G.Game; g.startBattle({ mode: 'tdm', mapId: 'dust', diff: 1, ranked: false, training: false });
      g.frozenAI = true; g.subState = 'playing'; g.countdown = 0; g.playerLocked = false; g.paused = false;
      const d = g.dropGun(g.player.pos.x + 2, g.player.pos.z, 'm4a1', [], 'iron', null);
      const out = { drop: !!d };
      if (d && d.grp) {
        const boxes = [];
        d.grp.traverse(o => { if (o.isMesh && o.geometry && o.geometry.type === 'BoxGeometry') boxes.push({ w: +(o.scale.x || 1).toFixed(2), h: +(o.scale.y || 1).toFixed(2), d: +(o.scale.z || 1).toFixed(2), y: +(o.position.y || 0).toFixed(2) }); });
        // 底座特征：宽 0.5 高 0.1 深 0.42，y≈0.07
        out.baseFound = boxes.some(x => Math.abs(x.w - 0.5) < 0.05 && Math.abs(x.h - 0.1) < 0.05 && Math.abs(x.d - 0.42) < 0.05 && x.y < 0.2);
        out.hasGlow = !!d.glow; out.hasRing = !!d.ring;
        out.children = d.grp.children.length;
      }
      // 地图武器补给同样无黑色方块底座；弹药箱等其它补给仍保留方块外形
      const lt = g.addLoot('weapon', g.player.pos.x - 2, g.player.pos.z, 'm4a1');
      let lwBox = 0; if (lt && lt.grp) lt.grp.traverse(o => { if (o.isMesh && o.geometry && o.geometry.type === 'BoxGeometry' && Math.abs((o.scale.x || 1) - 0.62) < 0.06 && Math.abs((o.scale.y || 1) - 0.3) < 0.06) lwBox++; });
      out.lootWeaponBox = lwBox;
      const la = g.addLoot('ammo', g.player.pos.x - 3, g.player.pos.z, null);
      let laBox = 0; if (la && la.grp) la.grp.traverse(o => { if (o.isMesh && o.geometry && o.geometry.type === 'BoxGeometry' && Math.abs((o.scale.x || 1) - 0.62) < 0.06 && Math.abs((o.scale.y || 1) - 0.3) < 0.06) laBox++; });
      out.lootAmmoBox = laBox;
      return out;
    })())`));
    chk(tag + ' 阵亡掉落武器无黑色方块底座（保留光点 + 光圈）', R.drop && R.baseFound === false && R.hasGlow && R.hasRing, R);
    chk(tag + ' 地图武器补给无黑色方块底座；弹药补给仍保留方块外形', R.lootWeaponBox === 0 && R.lootAmmoBox === 1, R);
    chk(tag + ' 全程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } finally { await b.close(); }
}
await run('桌面', { w: 1280, h: 680, m: false });
await run('手机', { w: 844, h: 390, m: true });
console.log(`\n== 第 127 批结果：${pass}/${fail} ==`);
process.exit(fail ? 1 : 0);
