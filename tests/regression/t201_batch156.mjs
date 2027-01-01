// 第 156 批（v94.62）：复杂场景导航 —— ① 多层地图（航母甲板/天桥/平台）分层寻路 + 梯子门户自动上下梯（人机/玩家通用）；
// ② 低矮可翻越掩体（沙袋/矮墙/木箱/油桶）软阻挡寻路 + 人机主动翻越；③ 连续卡墙角/塔架二次脱困绕行
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
const __HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__HERE, '../..');
const FILE = path.join(ROOT, '使命行动.html');
const DIR = path.join(ROOT, 'tests/screenshots') + path.sep;
const url = pathToFileURL(FILE).href;
const HTML = fs.readFileSync(FILE, 'utf8');
let pass = 0, fail = 0; const fails = [];
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info === undefined ? null : info).slice(0, 1800))); if (ok) pass++; else { fail++; fails.push(n); } };
const J = s => JSON.parse(s);

chk('源码：第 156 批分层导航（makeNav layers/portals/buildLayers/findPathLayered）+ 航母等平台自动建层',
  /function navLowVaultCol\(c\)/.test(HTML) && /const soft = new Uint8Array\(gw \* gw\)/.test(HTML)
  && /const passable = \(i, j\) =>/.test(HTML) && /function findPathGround\(from, to\)/.test(HTML)
  && /function makeLayerNav\(p, cols\)/.test(HTML) && /function buildLayers\(platforms, ladders, cols\)/.test(HTML)
  && /function findPathLayered\(from, to\)/.test(HTML) && /function findPath\(from, to\)[\s\S]*?return findPathLayered/.test(HTML)
  && /if \(nav\.buildLayers\) nav\.buildLayers\(map\.platforms, map\.ladders, map\.colliders\)/.test(HTML)
  && /return \{ gw, size, cell: CS, blocked, soft, passable, open, nearestOpen, findPath, findPathGround, findPathLayered, buildLayers, layers, portals, layerOfPos/.test(HTML));
chk('源码：人机上下梯（tickBotClimb / _climbBot kind nav / 不跳过梯子航点）+ 低掩体自动翻越 + 二次卡住绕行 + 高处翻越落点按 groundY',
  /tickBotClimb\(dt\)/.test(HTML) && /_climbBot = \{ i: wp\.ladder, dir, kind: 'nav' \}/.test(HTML)
  && /if \(this\._climbBot && this\._climbBot\.kind === 'nav'\)/.test(HTML) && /!this\.path\[0\]\.climb && dist2/.test(HTML)
  && /!this\.path\[this\.pathIdx\]\.climb && !this\.path\[this\.pathIdx \+ 1\]\.climb/.test(HTML)
  && /this\.vaultBaseY = this\.pos\.y \|\| 0/.test(HTML) && /G\.groundY\(this\.game\.map, this\.pos\.x, this\.pos\.z, baseY \+ 0\.2\)/.test(HTML)
  && /wp\.vault = true/.test(HTML) && /soft\[n\] \? 6\.5 : 1/.test(HTML)
  && /this\._lowBlockT > 0\.22/.test(HTML) && /_unstickN >= 2/.test(HTML)
  && /if \(a\._climbBot && a\._climbBot\.kind === 'nav'\) continue;/.test(HTML));

async function run(tag, cfg) {
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait;
  try {
    await ev(`localStorage.removeItem('cod_op_save_v1');`).catch(() => {});
    await b.nav(url);
    for (let i = 0; i < 320; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    chk(tag + ' 启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

    const res = J(await ev(`JSON.stringify((()=>{
      const out = {}; const g = G.Game;
      const setup = (mapId) => {
        g.startBattle({ mode:'armor', mapId, diff:1, ranked:false, training:false });
        g.frozenAI = true; g.subState = 'playing'; g.countdown = 0; g.playerLocked = false; g.paused = false;
        return g.map;
      };
      const mkBot = (pos, goal) => {
        const all = g.actors.slice();
        const bot = all.find(a => a.isBot && !a.vehicle) || all.find(a => a.isBot);
        for (const a of all) { if (a !== bot) a.alive = false; }
        bot.alive = true; bot.hp = 100; bot.vehicle = null;
        bot.pos.set(pos.x, pos.y, pos.z); bot.onGround = true; bot.vy = 0; bot.vel.x = 0; bot.vel.z = 0;
        bot.vaultT = 0; bot.vaultCd = 0; bot._climbBot = null; bot.target = null; bot.seesTarget = false;
        bot.thinkT = 99; bot._route = null; bot._holdT = 0; bot._routeT = 99; bot._planT = 99;
        bot.path = null; bot._goal = null; bot.goalT = 0; bot.arriveT = 0; bot._lowBlockT = 0; bot._unstickN = 0;
        g.aiGoal = (a) => (a === bot ? { x:goal.x, z:goal.z, ...(goal.y != null ? { y:goal.y } : {}) } : { x:0, z:0 });
        g.frozenAI = false;
        return bot;
      };
      // ---------- ① 航母分层寻路 ----------
      let map = setup('armornaval'); let nav = map.nav; const ladders = map.ladders || []; const lg = ladders[0];
      out.map = { platforms: (map.platforms || []).length, ladders: ladders.length,
        layers: nav.layers.map(l => ({ idx:l.idx, y:l.y, gw:l.nav.gw, gh:l.nav.gh })),
        portals: nav.portals.map(p => ({ a:p.a, b:p.b, ladder:p.ladder, ay:p.ay, by:p.by })) };
      const pUp = nav.findPath({ x:lg.x, z:lg.z - 5, y:0 }, { x:0.5, z:-61.5, y:8.4 });
      const pDown = nav.findPath({ x:lg.topX, z:lg.topZ, y:8.4 }, { x:0, z:-20, y:0 });
      const pDeck = nav.findPath({ x:15.5, z:-62, y:8.4 }, { x:0, z:-70, y:8.4 });
      const pJet = nav.findPath({ x:lg.x, z:lg.z - 5, y:0 }, { x:-15.5, z:-62 });   // 目标不带高度：甲板投影内且地面不可走 → 判定为甲板目标
      out.paths = {
        up: pUp.map(q => ({ x:+q.x.toFixed(1), z:+q.z.toFixed(1), c:q.climb || 0, l:q.ladder })),
        down: pDown.map(q => ({ x:+q.x.toFixed(1), z:+q.z.toFixed(1), c:q.climb || 0, l:q.ladder })),
        deckClimb: pDeck.filter(q => q.climb).length, deckLast: pDeck.length ? [ +pDeck[pDeck.length - 1].x.toFixed(1), +pDeck[pDeck.length - 1].z.toFixed(1) ] : null,
        jetClimb: pJet.filter(q => q.climb > 0).length, jetLadders: pJet.filter(q => q.climb).map(q => q.ladder)
      };
      // 人机从地面走到梯脚 → 上梯 → 甲板目标
      let bot = mkBot({ x:lg.x, y:0, z:lg.z - 4 }, { x:0, z:-62, y:8.4 });
      let maxY = 0, sawUp = false, upDone = false, upT = 0, upPos = null;
      for (let i = 0; i < 900; i++) {
        bot._routeT = 99; bot._holdT = 0;
        if (bot._climbBot && bot._climbBot.kind === 'nav' && bot._climbBot.dir > 0) sawUp = true;
        bot.updateBot(1/30); maxY = Math.max(maxY, bot.pos.y);
        if (bot.pos.y > 8.0 && Math.hypot(bot.pos.x - 0, bot.pos.z + 62) < 3) { upDone = true; upT = i; upPos = [ +bot.pos.x.toFixed(1), +bot.pos.y.toFixed(2), +bot.pos.z.toFixed(1) ]; break; }
      }
      out.up = { maxY:+maxY.toFixed(2), sawUp, upDone, upT, upPos };
      // 新开一局：人机从梯顶下梯 → 地面目标（验证不会跳过 climb 航点直接走出甲板坠落）
      map = setup('armornaval'); nav = map.nav; const lg2 = map.ladders[0];
      bot = mkBot({ x:lg2.topX, y:lg2.y1, z:lg2.topZ }, { x:0, z:-20, y:0 });
      let sawDown = false, downDone = false, downT = 0, downPos = null, minY = 99;
      for (let i = 0; i < 900; i++) {
        bot._routeT = 99; bot._holdT = 0;
        if (bot._climbBot && bot._climbBot.kind === 'nav' && bot._climbBot.dir < 0) sawDown = true;
        bot.updateBot(1/30); minY = Math.min(minY, bot.pos.y);
        if (bot.pos.y < 0.05 && Math.hypot(bot.pos.x - 0, bot.pos.z + 20) < 2.5) { downDone = true; downT = i; downPos = [ +bot.pos.x.toFixed(1), +bot.pos.y.toFixed(2), +bot.pos.z.toFixed(1) ]; break; }
      }
      out.down = { minY:+minY.toFixed(2), sawDown, downDone, downT, downPos, pos:[ +bot.pos.x.toFixed(1), +bot.pos.y.toFixed(2), +bot.pos.z.toFixed(1) ] };
      out.shotReady = true;
      return out;
    })())`));
    // 截图：把刚下梯后/或重新上梯后的人机放到甲板拍一张；先直接重开并等一帧
    await b.shot(DIR + 't201_nav_' + (cfg.m ? 'mb' : 'pc') + '.png');

    chk(tag + ' 航母多层导航：1 块甲板平台生成 1 层导航（y=8.4，61×42 格），2 部登舰梯生成 2 个地面↔甲板门户',
      res.map.platforms === 1 && res.map.ladders === 2 && res.map.layers.length === 1 && res.map.layers[0].y === 8.4 && res.map.layers[0].idx === 1
      && res.map.layers[0].gw >= 55 && res.map.layers[0].gh >= 38 && res.map.portals.length === 2
      && res.map.portals.every(p => p.a === 0 && p.b === 1 && p.ay === 0 && p.by === 8.4), res.map);
    chk(tag + ' 分层寻路：地面→甲板规划上梯（climb +1）、甲板→地面规划下梯（climb -1）、甲板内移动不绕梯；带舰载机目标无高度也识别为甲板并规划上梯',
      res.paths.up.some(q => q.c === 1) && res.paths.up.filter(q => q.c === 1).length === 1
      && res.paths.down.some(q => q.c === -1) && res.paths.down.filter(q => q.c === -1).length === 1
      && res.paths.deckClimb === 0 && res.paths.deckLast && Math.hypot(res.paths.deckLast[0] - 0, res.paths.deckLast[1] + 70) < 1.5
      && res.paths.jetClimb >= 1 && res.paths.jetLadders.length >= 1, res.paths);
    chk(tag + ' 人机上梯：自动走到梯脚并进入 nav 攀爬，到达 y=8.4 甲板目标附近（≤30 秒模拟）',
      res.up.sawUp === true && res.up.upDone === true && res.up.maxY >= 8.35 && res.up.upPos && Math.abs(res.up.upPos[1] - 8.4) < 0.1, res.up);
    chk(tag + ' 人机下梯：从梯顶沿梯下降到 y=0 并抵达地面目标，不再跳过梯子航点走出甲板坠落',
      res.down.sawDown === true && res.down.downDone === true && res.down.minY <= 0.05 && res.down.downPos && Math.abs(res.down.downPos[1]) < 0.05, res.down);

    // ---------- ② 低矮掩体软阻挡 + 人机主动翻越（沙漠） ----------
    const V = J(await ev(`JSON.stringify((()=>{
      const out = {}; const g = G.Game;
      g.startBattle({ mode:'tdm', mapId:'desert', diff:1, ranked:false, training:false });
      g.frozenAI = true; g.subState = 'playing'; g.countdown = 0; g.playerLocked = false; g.paused = false;
      const nav = g.map.nav; let softN = 0;
      for (let i = 0; i < nav.soft.length; i++) if (nav.soft[i]) softN++;
      out.desertSoft = softN; out.hasLayers = nav.layers.length;
      let pick = null;
      for (const c of g.map.colliders) {
        if (c.shape === 'cyl') continue;
        const top = c.top != null ? c.top : c.h, miny = c.miny || 0;
        if (!(top >= 0.45 && top <= 2.2 && miny < 0.5)) continue;
        const w = c.maxx - c.minx, d = c.maxz - c.minz;
        if (Math.min(w, d) > 1.8 || Math.max(w, d) > 8 || Math.max(w, d) < 2.4) continue;
        if (w > d) {
          const cx = (c.minx + c.maxx) / 2, cz = (c.minz + c.maxz) / 2;
          const ax = cx, az = c.minz - 1.2, bx = cx, bz = c.maxz + 1.5;
          const ca = nav.toCell(ax, az), cb = nav.toCell(bx, bz);
          if (nav.open(ca.i, ca.j) && nav.open(cb.i, cb.j)) { pick = { c, ax, az, bx, bz, axis:'z' }; break; }
        } else {
          const cx = (c.minx + c.maxx) / 2, cz = (c.minz + c.maxz) / 2;
          const ax = c.minx - 1.2, az = cz, bx = c.maxx + 1.5, bz = cz;
          const ca = nav.toCell(ax, az), cb = nav.toCell(bx, bz);
          if (nav.open(ca.i, ca.j) && nav.open(cb.i, cb.j)) { pick = { c, ax, az, bx, bz, axis:'x' }; break; }
        }
      }
      out.pick = pick ? { axis:pick.axis, top:+pick.c.top, ax:pick.ax, az:pick.az, bx:pick.bx, bz:pick.bz } : null;
      if (pick) {
        const pth = nav.findPath({ x:pick.ax, z:pick.az, y:0 }, { x:pick.bx, z:pick.bz, y:0 });
        out.path = pth.map(q => ({ x:+q.x.toFixed(1), z:+q.z.toFixed(1), v:!!q.vault }));
        out.softWalkable = pth.some(q => q.vault);
        const all = g.actors.slice(); const bot = all.find(a => a.isBot && !a.vehicle) || all.find(a => a.isBot);
        for (const a of all) { if (a !== bot) a.alive = false; }
        bot.alive = true; bot.hp = 100; bot.vehicle = null; bot.pos.set(pick.ax, 0, pick.az); bot.onGround = true; bot.vy = 0; bot.vel.x = 0; bot.vel.z = 0;
        bot.target = null; bot.seesTarget = false; bot.hp = 100; bot.vaultT = 0; bot.vaultCd = 0; bot.stance = 'stand';
        bot.thinkT = 99; bot._route = null; bot._holdT = 0; bot._routeT = 99; bot._planT = 99; bot._climbBot = null;
        bot.path = null; bot._goal = null; bot.goalT = 0; bot.arriveT = 0; bot._lowBlockT = 0; bot._unstickN = 0;
        g.aiGoal = (a) => (a === bot ? { x:pick.bx, z:pick.bz, y:0 } : { x:0, z:0 });
        g.frozenAI = false;
        let vaultSeen = false, crossed = false, ticks = 0;
        for (let i = 0; i < 240; i++) {
          bot._routeT = 99; bot._holdT = 0;
          const beforeV = bot.vaultT;
          bot.updateBot(1/30);
          if (beforeV <= 0 && bot.vaultT > 0) vaultSeen = true;
          const beyond = pick.axis === 'z' ? (bot.pos.z > pick.c.maxz + 0.3) : (bot.pos.x > pick.c.maxx + 0.3);
          if (beyond && Math.abs(bot.pos.y) < 0.15) { crossed = true; ticks = i; out.after = [ +bot.pos.x.toFixed(1), +bot.pos.z.toFixed(1) ]; break; }
        }
        out.vault = { vaultSeen, crossed, ticks };
      }
      return out;
    })())`));
    chk(tag + ' 低矮可翻越掩体进入软阻挡：沙漠地图识别出低掩体软格、软格不可作为普通 open、寻路穿墙航点带 vault 标记（代价高，能绕则绕）',
      V.desertSoft > 30 && V.hasLayers === 0 && V.softWalkable === true && V.path && V.path.some(q => q.v) && V.pick !== null, { soft:V.desertSoft, path:V.path, pick:V.pick });
    chk(tag + ' 人机遇到低掩体不再死顶：自动触发翻越动作并落到掩体另一侧（翻越后按 groundY 落地，y≈0）',
      V.vault && V.vault.vaultSeen === true && V.vault.crossed === true && V.vault.ticks > 0, V.vault);

    chk(tag + ' 全程无脚本错误', b.errors.length === 0, b.errors.slice(0, 4));
  } catch (e) {
    console.log('  EXCEPTION ' + (e.stack || e.message)); fail++; fails.push(tag + ':exception:' + e.message);
  } finally { await b.close(); }
}
await run('桌面', { w: 1280, h: 720, m: false });
await run('手机', { w: 844, h: 390, m: true });
console.log(`\n== 第 156 批结果：${pass}/${fail} ==`);
if (fail) console.log('FAILS:', fails);
process.exit(fail ? 1 : 0);
