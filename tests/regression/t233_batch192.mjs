// 第 192 批（v94.98）：COD 核弹小镇风格地图「核弹小镇」（nuketown，72×72）
//   - 72×72 黄昏环形死胡同：南北黄/绿双层小楼、车库、二楼阳台 + 外侧铁梯、中央巴士/轿车/皮卡/货车
//   - 可破坏木栅栏 12 片、后院工具棚/秋千/晾衣绳、靶场假人、辐射警示牌与广告牌
//   - 进入标准 40 图池与 12 个常规模式推荐池；双层导航 + 梯子攀爬实测；桌面/手机实机截图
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

chk('源码：nuketown 地图元数据（核弹小镇 / 72 / 环形死胡同与双层民居 / urban / noDistrict / zoneR 6.5）+ layNuketown 布局与分派',
  /\{ id: 'nuketown', name: '核弹小镇', size: 72, sub: '72 × 72 · 环形死胡同与双层民居', kind: 'urban', zoneR: 6.5, noDistrict: true,/.test(HTML)
  && /function layNuketown\(B, S, R\)/.test(HTML) && /nuketown: layNuketown/.test(HTML) && /G\.layNuketown = layNuketown;/.test(HTML)
  && /nuketown: 'wood'/.test(HTML) && /addDestructible\('fence'/.test(HTML) && /NUKETOWN/.test(HTML));
chk('源码：52 张地图静态文案（15 种模式 · 52 张地图）+ PIX_STYLE_MAP 52 键 + 暖色黄昏方向光',
  /选择模式与地图 · 15 种模式 · 52 张地图/.test(HTML)
  && ((HTML.match(/const PIX_STYLE_MAP = \{([\s\S]*?)\n\};/) || ['', ''])[1].match(/[A-Za-z0-9_]+\s*:\s*'[a-z]+'/g) || []).length === 52
  && /0xffd7a8/.test(HTML));

for (const cfg of [{ w: 1280, h: 720, m: false, tag: '桌面' }, { w: 844, h: 390, m: true, tag: '手机' }]) {
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait, tag = cfg.tag;
  try {
    await b.nav(url);
    for (let i = 0; i < 260; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    chk(tag + ' 启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

    const d = J(await ev(`JSON.stringify((()=>{
      const out = {}; const g = G.Game;
      out.pools = { maps: G.MAPS.length, std: G.STD_MAPS.length, armor: G.ARMOR_MAPS.length, war: G.WAR_MAPS.length,
        inStd: G.STD_MAPS.some(x => x.id === 'nuketown'), inArmor: G.ARMOR_MAPS.includes('nuketown'), inWar: G.WAR_MAPS.includes('nuketown'),
        meta: G.MMAPD.nuketown ? { name: G.MMAPD.nuketown.name, size: G.MMAPD.nuketown.size, kind: G.MMAPD.nuketown.kind, zoneR: G.MMAPD.nuketown.zoneR, noDistrict: !!G.MMAPD.nuketown.noDistrict, descLen: (G.MMAPD.nuketown.desc || '').length } : null };
      out.quick = (document.querySelector('#btnQuick span') || {}).textContent || '';
      const inc = ['tdm','dom','sd','koth','kc','ffa','gg','sniper','melee','pistol','shotgun','roulette'];
      out.modePools = { inc: inc.filter(m => G.modeMaps(m).includes('nuketown')), miss: inc.filter(m => !G.modeMaps(m).includes('nuketown')),
        war: G.modeMaps('war').includes('nuketown'), armor: G.modeMaps('armor').includes('nuketown'), guard: G.modeMaps('guard').includes('nuketown'),
        tdmLen: G.modeMaps('tdm').length, tdmHas: G.modeMaps('tdm').includes('nuketown'), tdmOld: G.modeMaps('tdm').includes('megacity') };
      const m = G.buildMap('nuketown');
      out.map = { id: m.id, size: m.size, pl: m.platforms.map(p => ({ minx: +p.minx.toFixed(2), maxx: +p.maxx.toFixed(2), minz: +p.minz.toFixed(2), maxz: +p.maxz.toFixed(2), y: p.y })),
        ladders: (m.ladders || []).map(l => ({ x: l.x, z: l.z, y0: l.y0, y1: l.y1, topX: l.topX, topZ: l.topZ })),
        dest: (m.destructibles || []).length, fences: (m.destructibles || []).filter(x => x.kind === 'fence').length,
        wallCols: m.colliders.filter(c => c.kind === 'wall').length, cols: m.colliders.length,
        zones: m.zones.map(z => z.name), sites: m.sites.map(s => s.name), spawns: { a: m.spawns.a.length, b: m.spawns.b.length },
        conn: G.validateMapConnectivity(m) };
      let sign = 0, warn = 0, signDims = '', warnDims = '', warnMat = new Set();
      m.group.traverse(o => {
        if (!o.isMesh || !o.material || !o.material.map || !o.material.map.image) return;
        const im = o.material.map.image; const w = im.width || 0, h = im.height || 0;
        if (o.material.map.name === 'nuketownSign') { sign++; signDims = w + 'x' + h; }
        if (o.material.map.name === 'nuketownWarn') { warn++; warnDims = w + 'x' + h; warnMat.add(o.material.uuid); }
      });
      out.tex = { sign, warn, signDims, warnDims, warnMats: warnMat.size };
      // 碰撞：北楼门洞进入 / 北楼墙体阻挡 / 北车库门进入 / 栅栏中央缺口通过 / 栅栏板阻挡（按真实移动逐段 collideStep）
      const walk = (x0,z0,x1,z1,y=0.45) => { let x=x0, z=z0; const n=140, sx=(x1-x0)/n, sz=(z1-z0)/n; for (let i=1;i<=n;i++) { const q=G.collideStep(m,x,z,0.45,x+sx,z+sz,y); x=q.x; z=q.z; } return { x: +x.toFixed(2), z: +z.toFixed(2) }; };
      out.coll = { doorIn: walk(0,-14.3,0,-17.6,0.5), wall: walk(3,-14.3,3,-17.6,0.5), garageIn: walk(11.05,-14.3,11.05,-18.8,0.5),
        gap: walk(0,-29.8,0,-27.0), fencePanel: walk(-3.8,-29.8,-3.8,-27.0) };
      window.__nkMap = m; window.__nkGame = g;
      return out;
    })())`));

    chk(tag + ' 地图池：全 52 / 标准 40 / 装甲 12 / 大战场 11；nuketown 入标准池、不入装甲/大战场；元数据 核弹小镇 72×72 urban zoneR 6.5 noDistrict；快速匹配文案 52 张',
      d.pools.maps === 52 && d.pools.std === 40 && d.pools.armor === 12 && d.pools.war === 11 && d.pools.inStd && !d.pools.inArmor && !d.pools.inWar
      && d.pools.meta && d.pools.meta.name === '核弹小镇' && d.pools.meta.size === 72 && d.pools.meta.kind === 'urban' && d.pools.meta.zoneR === 6.5 && d.pools.meta.noDistrict && d.pools.meta.descLen > 60
      && /52 张地图/.test(d.quick) && /15 种模式/.test(d.quick), { pools: d.pools, quick: d.quick });
    chk(tag + ' 模式推荐池：12 个常规/排位模式全部含 nuketown，大战场/装甲/守卫战不含；TDM 保持 13 张（nuketown 替换 megacity）',
      d.modePools.miss.length === 0 && d.modePools.inc.length === 12 && !d.modePools.war && !d.modePools.armor && !d.modePools.guard && d.modePools.tdmLen === 13 && d.modePools.tdmHas && !d.modePools.tdmOld, d.modePools);
    chk(tag + ' 双层结构：2 个二层平台（y=3.76，含室内与阳台）+ 2 部外侧铁梯（北楼/南楼，y0=0→y1=3.76）+ 12 片可破坏木栅栏',
      d.map.pl.length === 2 && d.map.pl.every(p => p.y === 3.76 && p.maxx - p.minx >= 14 && p.maxz - p.minz >= 10)
      && d.map.ladders.length === 2 && d.map.ladders.some(l => Math.abs(l.x + 8.55) < 0.08 && Math.abs(l.z + 16) < 0.08 && l.y1 === 3.76 && Math.abs(l.topX + 6.35) < 0.08)
      && d.map.ladders.some(l => Math.abs(l.x - 8.55) < 0.08 && Math.abs(l.z - 16) < 0.08 && l.y1 === 3.76 && Math.abs(l.topX - 6.35) < 0.08)
      && d.map.dest >= 12 && d.map.fences === 12, d.map);
    chk(tag + ' 连通性门禁：全部出生点 / 5 据点 / 2 炸弹点 / 5 热点可达，可达率 ≥0.98，公平度 ≤2.6',
      d.map.conn && d.map.conn.ok === true && d.map.conn.issues.length === 0 && d.map.conn.reachRatio >= 0.98 && d.map.conn.fairness <= 2.6
      && d.map.zones.join('') === 'ABCDE' && d.map.sites.join('') === 'AB' && d.map.spawns.a === 8 && d.map.spawns.b === 8, d.map.conn);
    chk(tag + ' 建筑与碰撞：≥30 面墙体，北楼门洞可进、墙体阻挡、车库卷帘门可进；栅栏中央缺口 2.2m 可过、栅栏板阻挡',
      d.map.wallCols >= 30 && Math.abs(d.coll.doorIn.x) < 0.25 && d.coll.doorIn.z < -17.0 && d.coll.wall.z > -14.8 && d.coll.wall.z < -14.15
      && Math.abs(d.coll.garageIn.x - 11.05) < 0.25 && d.coll.garageIn.z < -18.0 && Math.abs(d.coll.gap.z + 27.0) < 0.4 && d.coll.fencePanel.z > -29.25 && d.coll.fencePanel.z < -28.75, d.coll);
    chk(tag + ' 画布贴图：512×192 NUKETOWN 广告牌 + 256×256 辐射警示牌（4 处标识共享 1 个材质、经合批渲染）正常生成',
      d.tex.sign === 1 && d.tex.warn >= 1 && d.tex.signDims === '512x192' && d.tex.warnDims === '256x256' && d.tex.warnMats === 1, d.tex);

    // ---------- 分层导航与铁梯攀爬实测 ----------
    const nav = J(await ev(`JSON.stringify((()=>{
      const out = {}; const g = G.Game;
      g.startBattle({ mode:'tdm', mapId:'nuketown', diff:1, ranked:false, training:false, weather:'clear' });
      g.frozenAI = true; g.subState = 'playing'; g.countdown = 0; g.playerLocked = false; g.paused = false;
      const m = g.map, p = g.player;
      const p1 = m.nav.findPath({ x: -13, z: -16, y: 0 }, { x: 0, z: -19, y: 3.76 });
      const p2 = m.nav.findPath({ x: 0, z: -18, y: 3.76 }, { x: 13, z: 0, y: 0 });
      const near = (pts, x, z, r) => (pts || []).some(q => Math.hypot(q.x - x, q.z - z) <= r);
      out.paths = { n1: (p1 || []).length, foot1: near(p1, -8.55, -16, 1.4), n2: (p2 || []).length, ladder2: near(p2, -8.55, -16, 1.8) };
      window.__nkSaved = { x: p.pos.x, y: p.pos.y, z: p.pos.z };
      p.alive = true; p.hp = 100; p.pos.set(-9.35, 0, -16); p.vy = 0; p.onGround = true; p._ladder = null; p.vel.x = 0; p.vel.z = 0;
      let steps = 0, moving = false;
      for (let i = 0; i < 180; i++) { moving = G.playerLadder(m, p, 1 / 60, 1, 0); steps++; if (!moving && i > 2) break; }
      out.climb = { steps, x: +p.pos.x.toFixed(2), y: +p.pos.y.toFixed(2), z: +p.pos.z.toFixed(2), ladder: p._ladder, onGround: !!p.onGround };
      return out;
    })())`));
    chk(tag + ' 分层寻路：地面→北楼二层经铁梯脚（-8.55,-16），二层→地面经铁梯下到地面，路径有效',
      nav.paths.n1 >= 2 && nav.paths.foot1 && nav.paths.n2 >= 2 && nav.paths.ladder2, nav.paths);
    chk(tag + ' 铁梯攀爬：从梯脚向梯子移动后到达二层 y≈3.76、脱离梯子并站稳（onGround）',
      nav.climb.y >= 3.7 && Math.abs(nav.climb.y - 3.76) < 0.06 && Math.abs(nav.climb.x + 6.35) < 0.6 && Math.abs(nav.climb.z + 16) < 0.6 && nav.climb.ladder === null && nav.climb.onGround, nav.climb);

    // ---------- 实机：开局 nuketown + 第三人称地面 + 俯瞰截图 ----------
    const st = J(await ev(`JSON.stringify((()=>{
      const g = G.Game; g.startBattle({ mode:'tdm', mapId:'nuketown', diff:1, ranked:false, training:false, weather:'clear' });
      g.frozenAI = true; g.subState = 'playing'; g.countdown = 0; g.playerLocked = false; g.paused = false;
      const p = g.player; G.S.settings.thirdPerson = true; p.alive = true; p.hp = 100; p.spawnProtect = 0;
      p.pos.set(-2.5, 0.1, 8.5); p.onGround = true; p.vy = 0; p.yaw = 0.05; p.pitch = 0.04;
      const ui = document.getElementById('ui'); if (ui) ui.style.display = 'none';
      const bar = document.getElementById('chatBar'); if (bar) bar.style.display = 'none';
      document.querySelectorAll('.toast').forEach(e => e.style.display = 'none');
      return { map: g.map.id, mode: g.cfg.mode, actors: g.actors.length, player: !!g.player };
    })())`));
    chk(tag + ' 实机开局核弹小镇（tdm）：地图/模式/参战者正常', st.map === 'nuketown' && st.mode === 'tdm' && st.actors >= 8 && st.player, st);
    await wait(480);
    await b.shot(DIR + 't233_nuketown_ground_' + (cfg.m ? 'mb' : 'pc') + '.png');
    await ev(`(()=>{ const g = G.Game; g.paused = true; const cam = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 500);
      cam.position.set(30, 28, 42); cam.lookAt(0, 1.5, 0); g.renderer.setRenderTarget(null); g.renderer.render(g.scene, cam); return 1; })()`);
    await wait(280);
    await b.shot(DIR + 't233_nuketown_overview_' + (cfg.m ? 'mb' : 'pc') + '.png');
    chk(tag + ' 核弹小镇实机截图后无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } catch (e) {
    fail++; fails.push(tag + ' 异常 ' + (e && e.message || e));
    console.log('  FAIL ' + tag + ' 异常 :: ' + (e && e.stack || e));
  } finally { try { await b.close(); } catch (e) {} }
}
console.log('\n==== t233 第192批（核弹小镇 nuketown）: ' + pass + ' PASS / ' + fail + ' FAIL ====');
if (fails.length) console.log('FAILS: ' + fails.join(' | '));
process.exit(fail ? 1 : 0);
