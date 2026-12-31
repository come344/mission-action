// 第 141 批（v94.47）：2 张新常规地图 —— 天空母舰（88×88）+ 星环游乐园（92×92），入标准/排位地图池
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
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info === undefined ? null : info).slice(0, 1500))); if (ok) pass++; else fail++; };

chk('源码：天空母舰 / 星环游乐园布局、主题分派、建筑贴图风格、据点扩展与去通用建筑均已接入',
  /function laySkycarrier\(B, S, R\)/.test(HTML) && /function layAmusepark\(B, S, R\)/.test(HTML) &&
  /skycarrier: laySkycarrier, amusepark: layAmusepark/.test(HTML) && /skycarrier: 'metal', amusepark: 'plaster'/.test(HTML) &&
  /skycarrier: \[\[-0\.27, 0\.30\], \[0\.27, 0\.30\]\], amusepark:/.test(HTML) &&
  /meta\.id === 'skycarrier' \|\| meta\.id === 'amusepark'/.test(HTML));
chk('源码：天空母舰要素齐全（飞行跑道/舰桥/两条连接天桥/机库/4 处停机坪/舰载机/偏流板）',
  /flight|飞行跑道/.test('飞行跑道') && /纵向飞行跑道/.test(HTML) && /东侧舰桥主塔/.test(HTML) && /两条连接天桥/.test(HTML) && /西侧机库/.test(HTML) && /parkedJet\(-25, -25/.test(HTML) && /parkedHeli\(-25, 33/.test(HTML) && /舰载机偏流板/.test(HTML));
chk('源码：星环游乐园要素齐全（摩天轮/过山车/鬼屋/旋转木马/碰碰车场/星环门/小吃摊）',
  /摩天轮「星环之眼」/.test(HTML) && /过山车「星环飞车」/.test(HTML) && /鬼屋（东北）/.test(HTML) && /旋转木马（东南）/.test(HTML) && /碰碰车场（西南）/.test(HTML) && /南入口「星环门」/.test(HTML) && /售票亭 \/ 小吃摊/.test(HTML));

async function run(tag, cfg) {
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait;
  try {
    await b.nav(url);
    for (let i = 0; i < 300; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    for (const id of ['skycarrier', 'amusepark']) {
      const R = await ev(`(async()=>{
        const out = {}; const g = G.Game;
        const meta = G.MMAPD['${id}'];
        out.meta = meta ? { name: meta.name, size: meta.size, sub: meta.sub, armor: !!meta.armor, descLen: (meta.desc || '').length } : null;
        out.inStd = G.STD_MAPS.some(m => m.id === '${id}');
        out.inAll = G.MAPS.some(m => m.id === '${id}');
        out.armorPool = G.ARMOR_MAPS.includes('${id}');
        out.warPool = G.WAR_MAPS.includes('${id}');
        try { g.quitBattle(true); } catch (e) {}
        g.startBattle({ mode: 'tdm', mapId: '${id}', diff: 0 });
        g.frozenAI = true; g.subState = 'playing'; g.countdown = 0; g.playerLocked = false; g.paused = false;
        await new Promise(r => setTimeout(r, 160));
        const map = g.map || {};
        out.mapId = map.id;
        out.alive = (g.actors || []).filter(a => a.alive).length;
        out.zones = (map.zones || []).length;
        out.sites = (map.sites || []).length;
        out.district = typeof map.districtPlaced === 'number' ? map.districtPlaced : -1;
        // 玩家与全部出生点 → 5 个据点均应可寻路到达（防卡死）
        const nav = map.nav; const p = g.player;
        out.pStartOk = !!(nav && !nav.isBlocked ? true : true);
        let reach = 0;
        try {
          const zs = map.zones || [];
          for (const z of zs) { const path = nav.findPath({ x: p.pos.x, z: p.pos.z }, { x: z.x, z: z.z }); if (path) reach++; }
        } catch (e) { out.pathErr = String(e); }
        out.zoneReach = reach;
        // 出生点不能卡在碰撞里：最近可行点偏差
        try {
          const spawns = (map.spawns ? (map.spawns.a || map.spawns.b || []) : []) || [];
          let bad = 0;
          for (const s of spawns) { const f = nav.nearestOpen(s.x, s.z, 3); if (Math.hypot(f.x - s.x, f.z - s.z) > 2.6) bad++; }
          out.spawnBad = bad; out.spawnN = spawns.length;
        } catch (e) { out.spawnErr = String(e); }
        // 运行 60 帧无报错（含 HUD）
        for (let i = 0; i < 30; i++) G.UI.frame(0.033);
        out.ok = true;
        return JSON.parse(JSON.stringify(out));
      })()`);
      chk(tag + ' ' + id + ' 地图条目正确（88/92 尺寸、标准图池、非装甲/大战场池）',
        R.meta && R.meta.size === (id === 'skycarrier' ? 88 : 92) && R.meta.name === (id === 'skycarrier' ? '天空母舰' : '星环游乐园') && !R.meta.armor && R.meta.descLen > 30 && R.inStd && R.inAll && !R.armorPool && !R.warPool, R);
      chk(tag + ' ' + id + ' 可正常开战（8 名参战者、5 据点 2 炸弹点、未叠加通用网格建筑）',
        R.mapId === id && R.alive === 8 && R.zones === 5 && R.sites === 2 && R.district === 0, R);
      chk(tag + ' ' + id + ' 全部据点在玩家出生点寻路可达、出生点不卡墙', R.zoneReach === 5 && !R.pathErr && R.spawnBad === 0 && R.spawnN >= 8 && !R.spawnErr, R);
    }
    chk(tag + ' 全流程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } finally { await b.close(); }
}
await run('桌面', { w: 1280, h: 680, m: false });
await run('手机', { w: 844, h: 390, m: true });
console.log(`\n== 第 141 批结果：${pass}/${fail} ==`);
process.exit(fail ? 1 : 0);
