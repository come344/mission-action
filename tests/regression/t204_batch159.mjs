// 第 159 批（v94.65）：① 全量 Ravenfield 低模人物 / 武器 / 载具（专项见 t203）+ ② 多地形新图「溪谷山镇」（riverbend，92×92）：
//   - 真实起伏地形高度函数（四角山坡峰值 4.4~6.0m、河床中心 -1.75m、河岸缓坡），低多边形平直着色地形网格
//   - 蜿蜒河流水面（y=-0.72）+ 水纹、中央石桥（y=0.35）与北侧木桥（y=0.16）可行走平台
//   - 西岸 / 东岸石砌村屋 6 座 + 四角山顶木屋 2 座（依地形 baseY 抬升）、树木 / 岩石 / 沙袋 / 木箱
//   - 地形接入 groundY / 玩家与人机垂直物理 / 载具高度 / rayWorld 子弹与视线遮挡 / 连通性校验
//   - 桌面 + 手机双端实机截图（桥面第一视角第三人称 + 全图俯瞰）
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
const __HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__HERE, '../..');
const FILE = path.join(ROOT, '使命行动.html');
const DIR = path.join(ROOT, 'tests', 'screenshots') + path.sep;
const url = pathToFileURL(FILE).href;
const HTML = fs.readFileSync(FILE, 'utf8');
const J = s => JSON.parse(s);
let pass = 0, fail = 0; const fails = [];
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info === undefined ? null : info).slice(0, 1800))); if (ok) pass++; else { fail++; fails.push(n); } };

chk('源码：riverbend 地图元数据（溪谷山镇 / 92 / 山坡·石桥·河流·村屋 / noDistrict / zoneR）+ 布局函数与主题分派',
  /\{ id: 'riverbend', name: '溪谷山镇', size: 92, sub: '92 × 92 · 山坡、石桥、河流与村屋', kind: 'jungle', zoneR: 6.5, noDistrict: true,/.test(HTML)
  && /function riverbendHeight\(x, z\)/.test(HTML) && /const RIVERBEND_HILLS = \[/.test(HTML) && /function layRiverbend\(B, S, R\)/.test(HTML)
  && /riverbend: layRiverbend/.test(HTML) && /G\.layRiverbend = layRiverbend;/.test(HTML));
chk('源码：文档与静态文案已同步 51 张地图（快速匹配按钮 15 种模式 · 51 张地图）+ PIX_STYLE_MAP 覆盖 riverbend（51 键）',
  /选择模式与地图 · 15 种模式 · 51 张地图/.test(HTML) && /riverbend: 'wood'/.test(HTML)
  && ((HTML.match(/const PIX_STYLE_MAP = \{([\s\S]*?)\n\};/) || ['', ''])[1].match(/[A-Za-z0-9_]+\s*:\s*'[a-z]+'/g) || []).length === 51);
chk('源码：地形物理接入（colliders.terrainY / groundY 基础地形 / 玩家与人机上坡缓降 / 载具地形高度 / rayWorld 1m 采样 + 4 次二分 / 桥下碰撞跳过 / 建筑 baseY）',
  /B\.colliders\.terrainY = B\.terrainY;/.test(HTML) && /if \(map && typeof map\.terrainY === 'function'\) gy = map\.terrainY\(x, z\);/.test(HTML)
  && /const _sy = \(this\.game && this\.game\.map && typeof this\.game\.map\.terrainY === 'function'\) \? this\.game\.map\.terrainY\(x, z\) : 0;/.test(HTML)
  && /G\.groundY\(map, nx, nz, Math\.max\(0\.5, \(v\.pos\.y \|\| 0\) \+ 0\.6\)\)/.test(HTML)
  && /for \(let k = 0; k < 4; k\+\+\) \{[\s\S]{0,600}?found = hi; break;/.test(HTML) && /axis: 'terrain', sign: -1, collider: null/.test(HTML)
  && /\(c\.miny \|\| 0\) > y \+ 1\.15\) continue;/.test(HTML) && /const by = Number\(opt\.baseY\) \|\| 0;/.test(HTML)
  && /const by = Math\.round\(terrainH\(x, z\) \* 10\) \/ 10 \+ \(opt\.dy \|\| 0\);/.test(HTML));

for (const cfg of [{ w: 1280, h: 720, m: false, tag: '桌面' }, { w: 844, h: 390, m: true, tag: '手机' }]) {
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait, tag = cfg.tag;
  try {
    await b.nav(url);
    for (let i = 0; i < 260; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    chk(tag + ' 启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

    const d = J(await ev(`JSON.stringify((()=>{
      const out = {};
      out.pools = { maps: G.MAPS.length, std: G.STD_MAPS.length, armor: G.ARMOR_MAPS.length, war: G.WAR_MAPS.length,
        inStd: G.STD_MAPS.some(m => m.id === 'riverbend'), inArmor: G.ARMOR_MAPS.includes('riverbend'), inWar: G.WAR_MAPS.includes('riverbend'),
        last: G.MAPS[G.MAPS.length - 1].id, meta: G.MMAPD.riverbend ? { name: G.MMAPD.riverbend.name, size: G.MMAPD.riverbend.size, sub: G.MMAPD.riverbend.sub, zoneR: G.MMAPD.riverbend.zoneR, noDistrict: !!G.MMAPD.riverbend.noDistrict, kind: G.MMAPD.riverbend.kind } : null };
      // 快速匹配按钮实际文案
      out.quick = (document.querySelector('#btnQuick span') || {}).textContent || '';
      const m = G.buildMap('riverbend');
      out.map = { id: m.id, size: m.size, terrainFn: typeof m.terrainY, waterY: m.waterY, platforms: m.platforms.length, colliders: m.colliders.length,
        info: m.terrainInfo ? { hills: m.terrainInfo.hills.length, waterY: m.terrainInfo.waterY, cx0: +m.terrainInfo.riverCx(0).toFixed(2), cx30: +m.terrainInfo.riverCx(30).toFixed(2) } : null };
      out.h = { p1: +m.terrainY(-28, -36).toFixed(2), p2: +m.terrainY(35, -36).toFixed(2), p3: +m.terrainY(-37, 37).toFixed(2), p4: +m.terrainY(37, 37).toFixed(2),
        riverM4: +m.terrainY(13, 0).toFixed(2), riverM24: +m.terrainY(14, -24).toFixed(2), bank: +m.terrainY(7.4, 0).toFixed(2), flat: +m.terrainY(0, 30).toFixed(2),
        underBridgeBed: +m.terrainY(10, -4).toFixed(2) };
      // 平台（桥面）
      out.pl = m.platforms.map(p => ({ minx: +p.minx.toFixed(2), maxx: +p.maxx.toFixed(2), minz: +p.minz.toFixed(2), maxz: +p.maxz.toFixed(2), y: p.y })).sort((a, b) => a.y - b.y);
      // 地形网格 / 水面 / 水纹
      let ter = null, water = null, ripples = 0, houseCols = 0, elevatedWalls = 0, treesCyl = 0;
      m.group.traverse(o => {
        if (o.isMesh && o.name === 'terrain') {
          const pos = o.geometry.attributes.position; let ymin = 1e9, ymax = -1e9;
          for (let i = 1; i < pos.count; i += 3) { const y = pos.getY(i); if (y < ymin) ymin = y; if (y > ymax) ymax = y; }
          const mat = o.material;
          ter = { verts: pos.count, ymin: +ymin.toFixed(2), ymax: +ymax.toFixed(2), flat: !!mat.flatShading, vcol: !!mat.vertexColors, map: !!mat.map, mapRep: mat.map && mat.map.repeat ? [+mat.map.repeat.x.toFixed(1), +mat.map.repeat.y.toFixed(1)] : null, bump: !!mat.bumpMap, std: !!mat.isMeshStandardMaterial, noMerge: !!o.userData.noMerge };
        }
        if (o.isMesh && o.name === 'riverWater') {
          const um = o.material.uniforms || {};
          water = { y: o.position.y, shader: !!o.material.isShaderMaterial, tr: !!o.material.transparent, dw: o.material.depthWrite, noMerge: !!o.userData.noMerge,
            uTime: !!um.uTime, depthTex: !!(um.uDepthTex && um.uDepthTex.value), sun: !!(um.uSunDir && um.uSkyTop && um.uSkyHorizon && um.uNight && um.uRain) };
        }
        if (o.isMesh && o.material && o.material.isMeshBasicMaterial && o.material.transparent && o.material.opacity >= 0.2 && o.material.opacity <= 0.42 && o.position.y > -0.72 && o.position.y < -0.69) ripples++;
      });
      for (const c of m.colliders) {
        if (c.kind === 'wall') { houseCols++; if ((c.miny || 0) >= 3.5) elevatedWalls++; }
        if (c.shape === 'cyl' && c.r >= 0.28 && c.r <= 0.62 && c.h >= 2.2) treesCyl++;
      }
      out.ter = ter; out.water = water; out.ripples = ripples; out.cols = { houseCols, elevatedWalls, treesCyl };
      // 出生 / 据点 / 炸弹点 / 连通性
      out.spawns = { a: m.spawns.a.length, b: m.spawns.b.length, aY: m.spawns.a.slice(0, 3).map((s, i) => +s.y?.toFixed ? +s.y.toFixed(2) : s.y) };
      out.zones = m.zones.map(z => z.name); out.sites = m.sites.map(s => s.name);
      out.conn = G.validateMapConnectivity(m);
      // groundY：桥面（人物在桥面高度）/ 桥下水底（人物在水里时不被桥面吸上去）/ 山顶 / 河床
      out.gy = { bridgeHigh: G.groundY(m, 10, -4, 1.2), bridgeDeck: G.groundY(m, 10, -4, 0.2), bridgeUnder: +G.groundY(m, 10, -4, -1.75).toFixed(2),
        woodDeck: G.groundY(m, 10, -24, 0.1), woodUnder: +G.groundY(m, 14, -24, -1.75).toFixed(2), hill: G.groundY(m, -28, -36, 10), river: +G.groundY(m, 13, 5, -1.75).toFixed(2), flat: G.groundY(m, 0, 30, 0) };
      // 桥面中心线无阻挡（collideStep 从西到东沿桥面走）
      let blocked = 0; for (let x = 1.6; x <= 21.2; x += 2) { const q = G.collideStep(m, x - 0.5, -4, 0.45, x, -4, 0.35); if (Math.abs(q.x - x) > 0.3 || Math.abs(q.z + 4) > 0.3) blocked++; }
      let blockedW = 0; for (let x = 2.6; x <= 17.6; x += 2) { const q = G.collideStep(m, x - 0.5, -24, 0.45, x, -24, 0.16); if (Math.abs(q.x - x) > 0.3 || Math.abs(q.z + 24) > 0.3) blockedW++; }
      // 桥下涉水不被栏杆 / 桥墩碰撞体推出（碰撞体在角色上方 >1.15m 或低于 0.45m 忽略）
      const under = G.collideStep(m, 9.0, -4, 0.45, 10.0, -4, -1.75);
      out.walk = { blocked, blockedW, under: { x: +under.x.toFixed(2), z: +under.z.toFixed(2) } };
      // rayWorld 地形求交：在四角山坡上扫描存在无碰撞体遮挡的采样点，向下射线应命中 terrain
      let hitT = null, hitOk = 0;
      for (const [hx, hz] of [[-24, -33], [-22, -38], [-31, -32], [-19, -41], [31, -37], [26, -31], [-35, 33], [-30, 40], [32, 33], [38, 30]]) {
        const th = m.terrainY(hx, hz); if (th < 2.2) continue;
        const r = G.rayWorld(m.colliders, { x: hx, y: th + 8, z: hz }, { x: 0, y: -1, z: 0 }, 30);
        if (r && r.axis === 'terrain') { const yy = th + 8 - r.t; if (Math.abs(yy - th) < 0.08) hitOk++; if (!hitT) hitT = { at: [hx, hz], th: +th.toFixed(2), hitY: +yy.toFixed(2), t: +r.t.toFixed(2) }; }
      }
      // 水面下射线（从水面上方往下穿过河床）也应命中 terrain（若没有桥挡）
      const rr = G.rayWorld(m.colliders, { x: 13, y: 6, z: 8 }, { x: 0, y: -1, z: 0 }, 20);
      out.ray = { hitOk, hitT, river: rr ? { axis: rr.axis, y: +(6 - rr.t).toFixed(2) } : null, riverBed: +m.terrainY(13, 8).toFixed(2) };
      return out;
    })())`));

    chk(tag + ' 地图池：全 51 张 / 标准 39 张（riverbend 入标准池、不入装甲/大战场），元数据 溪谷山镇 92×92 / zoneR 6.5 / noDistrict；快速匹配按钮文案 51 张',
      d.pools.maps === 51 && d.pools.std === 39 && d.pools.armor === 12 && d.pools.war === 11 && d.pools.inStd && !d.pools.inArmor && !d.pools.inWar
      && d.pools.last === 'riverbend' && d.pools.meta && d.pools.meta.name === '溪谷山镇' && d.pools.meta.size === 92 && d.pools.meta.zoneR === 6.5 && d.pools.meta.noDistrict === true && d.pools.meta.kind === 'jungle'
      && /51 张地图/.test(d.quick) && /15 种模式/.test(d.quick), { pools: d.pools, quick: d.quick });
    chk(tag + ' 起伏地形：四角山丘峰值 6.0 / 5.2 / 4.4 / 4.8m、河床中心 -1.75m、河岸缓坡、平地 0m；地形函数与地形信息挂载',
      d.map.terrainFn === 'function' && d.map.waterY === -0.72 && d.map.info && d.map.info.hills === 4 && d.map.info.waterY === -0.72 && d.h.p1 === 6 && d.h.p2 === 5.2 && d.h.p3 >= 4.3 && d.h.p4 >= 4.7
      && d.h.riverM4 === -1.75 && d.h.bank > -0.6 && d.h.bank < -0.1 && d.h.flat === 0 && d.h.underBridgeBed === -1.75, { map: d.map, h: d.h });
    chk(tag + ' 低模地形网格 / 河流水面：地形平直着色顶点色 PBR + 第 167 批草坪细节贴图（512² 无缝平铺 12×12（约 7.7m 一循环） + 凹凸，≥1.2 万顶点、高度覆盖 -1.75~6.0），第 186 批河面升级为动态 ShaderMaterial（深度图 / 时间 / 太阳 / 天气 uniform，透明 y=-0.72、不写深度、不合并），静态水纹片已移除',
      d.ter && d.ter.verts >= 12000 && d.ter.ymin <= -1.6 && d.ter.ymax >= 5.8 && d.ter.flat && d.ter.vcol && d.ter.map && d.ter.mapRep && d.ter.mapRep[0] === 12 && d.ter.mapRep[1] === 12 && d.ter.bump && d.ter.std && d.ter.noMerge
      && d.water && d.water.y === -0.72 && d.water.tr && d.water.shader && d.water.dw === false && d.water.noMerge && d.water.uTime && d.water.depthTex && d.water.sun && d.ripples === 0, { ter: d.ter, water: d.water, ripples: d.ripples });
    chk(tag + ' 两座桥（石桥 y=0.35 跨河 21m、木桥 y=0.16 跨河 16m）+ 桥台 / 栏杆：桥面中心线 collideStep 全程无阻挡，桥下涉水不被挡',
      d.map.platforms === 2 && d.pl.length === 2 && d.pl[0].y === 0.16 && d.pl[0].maxx - d.pl[0].minx >= 15 && d.pl[1].y === 0.35 && d.pl[1].maxx - d.pl[1].minx >= 20 && d.walk.blocked === 0 && d.walk.blockedW === 0
      && Math.abs(d.walk.under.x - 10.0) < 0.3 && Math.abs(d.walk.under.z + 4) < 0.3, { pl: d.pl, walk: d.walk });
    chk(tag + ' 村屋与山坡木屋：≥8 座建筑墙体碰撞体（其中四角山顶木屋位于 ≥3.5m 高处）+ 树木立柱绕开河道',
      d.cols.houseCols >= 30 && d.cols.elevatedWalls >= 12 && d.cols.treesCyl >= 30, d.cols);
    chk(tag + ' 连通性门禁：全部出生点 / 5 据点 / 2 炸弹点 / 5 热点可达，可达率 ≥0.98，基地到目标点公平',
      d.conn && d.conn.ok === true && d.conn.issues.length === 0 && d.conn.reachRatio >= 0.98 && d.conn.fairness <= 2.6 && d.zones.join('') === 'ABCDE' && d.sites.join('') === 'AB' && d.spawns.a === 8 && d.spawns.b === 8, d.conn);
    chk(tag + ' groundY：桥上取桥面高度、桥下涉水保持河床（不被吸上桥）、山顶/河床/平地取真实地形',
      d.gy.bridgeHigh === 0.35 && d.gy.bridgeDeck === 0.35 && d.gy.bridgeUnder === -1.75 && d.gy.woodDeck === 0.16 && d.gy.woodUnder < -0.9 && d.gy.hill === 6 && d.gy.river === -1.75 && d.gy.flat === 0, d.gy);
    chk(tag + ' rayWorld 地形遮挡：山坡采样射线命中 terrain 且交点与地形高度一致（±0.08m）；河面射线下穿命中地形/桥体',
      d.ray.hitOk >= 2 && d.ray.hitT && d.ray.river && (d.ray.river.axis === 'terrain' || d.ray.river.axis === 1 || d.ray.river.axis === 'y'), d.ray);

    // ---------- 实机：玩家 / 人机垂直物理与过桥 ----------
    const phy = J(await ev(`JSON.stringify((()=>{
      const out = {}; const g = G.Game;
      g.startBattle({ mode:'tdm', mapId:'riverbend', diff:1, ranked:false, training:false, weather:'clear' });
      g.frozenAI = true; g.subState = 'playing'; g.countdown = 0; g.playerLocked = false; g.paused = false;
      const p = g.player, m = g.map;
      out.started = { map: m.id, mode: g.cfg.mode, terrain: typeof m.terrainY };
      const snap = () => ({ x: +p.pos.x.toFixed(2), y: +p.pos.y.toFixed(2), z: +p.pos.z.toFixed(2), onG: !!p.onGround });
      // 玩家：山顶
      p.alive = true; p.hp = 100; p.pos.set(-28, m.terrainY(-28, -36), -36); p.onGround = true; p.vy = 0; g._t = 0;
      // 用内部垂直更新（直接调用游戏帧无法等待，这里用 requestAnimationFrame 外置在下方 await 后再读）
      window.__phyPts = [
        { name:'hill', x:-28, z:-36, y:m.terrainY(-28,-36), exp:m.terrainY(-28,-36) },
        { name:'bridge', x:10, z:-4, y:0.05, exp:0.35 },
        { name:'river', x:13, z:5, y:m.terrainY(13,5), exp:m.terrainY(13,5) },
        { name:'flat', x:0, z:30, y:0, exp:0 }
      ];
      window.__phyIdx = 0;
      window.__phyOut = [];
      return out;
    })())`));
    chk(tag + ' 实机开局溪谷山镇：map=riverbend / 模式 tdm / terrainY 生效', phy.started.map === 'riverbend' && phy.started.mode === 'tdm' && phy.started.terrain === 'function', phy.started);
    for (let i = 0; i < 4; i++) {
      await ev(`(()=>{ const g = G.Game, p = g.player, m = g.map; const q = window.__phyPts[${i}];
        p.alive = true; p.hp = 100; p.spawnProtect = 0; p.pos.set(q.x, q.y, q.z); p.onGround = true; p.vy = 0; p.vel.x = 0; p.vel.z = 0; g.playerLocked = false; g.frozenAI = true; g.subState = 'playing'; g.countdown = 0;
        window.__phyCur = { name: q.name, expect: q.exp };
        return 1; })()`);
      let r = null;
      for (let tr = 0; tr < 16; tr++) {
        await wait(250);
        r = J(await ev(`JSON.stringify((()=>{ const p = G.Game.player, m = G.Game.map; return { name: window.__phyCur.name, expect: +window.__phyCur.expect.toFixed(2), y: +p.pos.y.toFixed(2), onG: !!p.onGround, alive: !!p.alive, gy: +G.groundY(m, p.pos.x, p.pos.z, p.pos.y).toFixed(2) }; })())`));
        if (Math.abs(r.y - r.expect) < 0.12 && r.alive) break;
      }
      const ok = Math.abs(r.y - r.expect) < 0.12 && r.alive;
      chk(tag + ' 玩家垂直物理 · ' + r.name + '：站上后 y=' + r.y + '（期望 ' + r.expect + '）且存活', ok, r);
    }

    // 人机过石桥：从西桥头走到东岸（不应掉进河里）
    const botRes = J(await ev(`JSON.stringify((()=>{
      const out = {}; const g = G.Game, m = g.map;
      g.startBattle({ mode:'tdm', mapId:'riverbend', diff:1, ranked:false, training:false, weather:'clear' });
      g.frozenAI = true; g.subState = 'playing'; g.countdown = 0; g.playerLocked = false; g.paused = false;
      const all = g.actors.slice(); const bot = all.find(a => a.isBot && !a.vehicle) || all.find(a => a.isBot);
      for (const a of all) if (a !== bot) a.alive = false;
      bot.alive = true; bot.hp = 100; bot.vehicle = null;
      bot.pos.set(-4, G.groundY(m, -4, -4, 0), -4); bot.onGround = true; bot.vy = 0; bot.vel.x = 0; bot.vel.z = 0;
      bot.vaultT = 0; bot.vaultCd = 0; bot._climbBot = null; bot.target = null; bot.seesTarget = false;
      bot.thinkT = 99; bot._route = null; bot._holdT = 0; bot._routeT = 99; bot._planT = 99;
      bot.path = null; bot._goal = null; bot.goalT = 0; bot.arriveT = 0; bot._lowBlockT = 0; bot._unstickN = 0;
      g.aiGoal = (a) => (a === bot ? { x: 25, z: -4 } : { x: 0, z: 0 });
      g.frozenAI = false;
      let minY = 99, maxY = -99, onDeck = 0, maxX = -4, done = false, step = -1;
      for (let i = 0; i < 1200; i++) {
        bot._routeT = 99; bot._holdT = 0;
        bot.updateBot(1 / 30);
        minY = Math.min(minY, bot.pos.y); maxY = Math.max(maxY, bot.pos.y); maxX = Math.max(maxX, bot.pos.x);
        if (bot.pos.x > 1 && bot.pos.x < 21 && Math.abs(bot.pos.z + 4) < 3 && bot.pos.y > 0.25) onDeck++;
        if (Math.hypot(bot.pos.x - 25, bot.pos.z + 4) < 3) { done = true; step = i; break; }
      }
      out.bot = { done, step, minY: +minY.toFixed(2), maxY: +maxY.toFixed(2), maxX: +maxX.toFixed(2), onDeck, end: [ +bot.pos.x.toFixed(1), +bot.pos.y.toFixed(2), +bot.pos.z.toFixed(1) ] };
      return out;
    })())`));
    chk(tag + ' 人机过桥：从西桥头沿石桥（y≈0.35）走到东岸目标（≤40 秒模拟），全程 y > -0.2（未掉入河床）',
      botRes.bot.done === true && botRes.bot.onDeck >= 10 && botRes.bot.maxY >= 0.3 && botRes.bot.minY > -0.2 && botRes.bot.maxX >= 22, botRes.bot);

    // ---------- 实机截图：桥面第三人称 + 全图俯瞰 ----------
    await ev(`(()=>{ const g = G.Game; g.startBattle({ mode:'tdm', mapId:'riverbend', diff:1, ranked:false, training:false, weather:'clear' });
      g.frozenAI = true; g.subState = 'playing'; g.countdown = 0; g.playerLocked = false; g.paused = false;
      const p = g.player; G.S.settings.thirdPerson = true; p.alive = true; p.hp = 100; p.spawnProtect = 0;
      p.pos.set(10, 0.35, -4); p.onGround = true; p.vy = 0; p.yaw = 0.06; p.pitch = 0.04; p.pos.y = 0.35;
      const ui = document.getElementById('ui'); if (ui) ui.style.display = 'none';
      const bar = document.getElementById('chatBar'); if (bar) bar.style.display = 'none';
      document.querySelectorAll('.toast').forEach(e => e.style.display = 'none');
      return 1; })()`);
    await wait(500);
    await b.shot(DIR + 't204_riverbend_bridge_' + (cfg.m ? 'mb' : 'pc') + '.png');
    await ev(`(()=>{ const g = G.Game; g.paused = true; const cam = new THREE.PerspectiveCamera(52, innerWidth / innerHeight, 0.1, 500);
      cam.position.set(-4, 30, 44); cam.lookAt(5, -1, -2); g.renderer.setRenderTarget(null); g.renderer.render(g.scene, cam); return 1; })()`);
    await wait(300);
    await b.shot(DIR + 't204_riverbend_overview_' + (cfg.m ? 'mb' : 'pc') + '.png');
    chk(tag + ' 溪谷山镇实机截图后无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } catch (e) {
    fail++; fails.push(tag + ' 异常 ' + (e && e.message || e));
    console.log('  FAIL ' + tag + ' 异常 :: ' + (e && e.stack || e));
  } finally { try { await b.close(); } catch (e) {} }
}
console.log('\n==== t204 第159批（多地形新图 溪谷山镇）: ' + pass + ' PASS / ' + fail + ' FAIL ====');
if (fails.length) console.log('FAILS: ' + fails.join(' | '));
process.exit(fail ? 1 : 0);
