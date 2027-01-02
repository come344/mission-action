// 第 194 批（v94.100）：核弹小镇出生点对调 —— 我方（team 0 / spawns.a）换到左路、对方（team 1 / spawns.b）换到右路；
// 只交换位置，出生/复活仍朝向地图中心前方；验证桌面+手机实机站位、朝向、投影左右关系与其他地图不受影响。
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

chk('源码：仅 nuketown 对调 spawnsA/spawnsB 位置数组（我方=原 b 点，对方=原 a 点），朝向逻辑 dirToYaw(-x,-z) 未改',
  /第 194 批：核弹小镇对调双方出生点[\s\S]{0,320}if \(meta\.id === 'nuketown'\) \{[\s\S]{0,260}_nkOldB\.forEach\(p => spawnsA\.push\(p\)\)[\s\S]{0,120}_nkOldA\.forEach\(p => spawnsB\.push\(p\)\)/.test(HTML)
  && /dirToYaw\(-sp\.x, -sp\.z\)/.test(HTML) && /dirToYaw\(-sp\.x \+ rnd\(-3, 3\), -sp\.z \+ rnd\(-3, 3\)\)/.test(HTML));

for (const cfg of [{ w: 1280, h: 720, m: false, tag: '桌面' }, { w: 844, h: 390, m: true, tag: '手机' }]) {
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait, tag = cfg.tag;
  try {
    await b.nav(url);
    for (let i = 0; i < 260; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    chk(tag + ' 启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

    const d = J(await ev(`JSON.stringify((()=>{
      const out = {}; const m = G.buildMap('nuketown');
      const A = m.spawns.a.map(p => ({ x: +p.x.toFixed(2), z: +p.z.toFixed(2) }));
      const B = m.spawns.b.map(p => ({ x: +p.x.toFixed(2), z: +p.z.toFixed(2) }));
      const avg = (arr, k) => arr.reduce((s, p) => s + p[k], 0) / Math.max(1, arr.length);
      const yawAt = sp => G.dirToYaw(-sp.x, -sp.z);
      const fwd = y => ({ x: -Math.sin(y), z: -Math.cos(y) });
      const right = y => ({ x: Math.cos(y), z: -Math.sin(y) });
      const dotToCenter = (sp, y) => { const f = fwd(y), l = Math.hypot(sp.x, sp.z) || 1; return (f.x * (-sp.x) + f.z * (-sp.z)) / l; };
      const p0 = A[0], y0 = yawAt(p0), rt = right(y0);
      const projRight = sp => (sp.x - p0.x) * rt.x + (sp.z - p0.z) * rt.z;
      const mateDots = A.slice(1).map(sp => +projRight(sp).toFixed(2));
      const foeDots = B.map(sp => +projRight(sp).toFixed(2));
      const conn = G.validateMapConnectivity(m);
      // 其他地图不受影响：desert 仍为我方 x<0 / 对方 x>0
      const dm = G.buildMap('desert');
      out.nk = { nA: A.length, nB: B.length, A, B, avgAx: +avg(A, 'x').toFixed(2), avgBx: +avg(B, 'x').toFixed(2), avgAz: +avg(A, 'z').toFixed(2), avgBz: +avg(B, 'z').toFixed(2),
        faceA: A.map(sp => +dotToCenter(sp, yawAt(sp)).toFixed(4)), faceB: B.map(sp => +dotToCenter(sp, yawAt(sp)).toFixed(4)),
        p0, y0: +y0.toFixed(3), mateDots, foeDots, conn: { ok: conn.ok, issues: conn.issues, reachRatio: +conn.reachRatio.toFixed(3), fairness: +conn.fairness.toFixed(3) } };
      out.desert = { avgAx: +avg(dm.spawns.a, 'x').toFixed(2), avgBx: +avg(dm.spawns.b, 'x').toFixed(2) };
      return out;
    })())`));

    const nk = d.nk;
    chk(tag + ' 位置对调：我方 8 个出生点全部换到右半区（原对方点，x>10、均值 z>8），对方 8 个全部换到左半区（原我方点，x<-10、均值 z<-8）',
      nk.nA === 8 && nk.nB === 8 && nk.A.every(p => p.x > 10) && nk.B.every(p => p.x < -10)
      && nk.avgAx > 18 && nk.avgBx < -18 && nk.avgAz > 8 && nk.avgBz < -8, nk);
    chk(tag + ' 我方视角左右：从 A[0] 出生朝前看，队友出生点全部在屏幕左侧（rightDot<-1.5），对方出生点全部在屏幕右侧（rightDot>1.5）',
      nk.mateDots.length === 7 && Math.max(...nk.mateDots) < -1.5 && nk.foeDots.length === 8 && Math.min(...nk.foeDots) > 1.5, { p0: nk.p0, y0: nk.y0, mateDots: nk.mateDots, foeDots: nk.foeDots });
    chk(tag + ' 朝向不变：双方全部出生点仍朝向地图中心前方（dirToYaw(-x,-z) 与中心方向点积 >0.999）',
      nk.faceA.every(v => v > 0.999) && nk.faceB.every(v => v > 0.999), { faceA: nk.faceA, faceB: nk.faceB });
    chk(tag + ' 连通性门禁保持通过：全部出生点/据点/炸弹点/热点可达，公平度正常',
      nk.conn.ok === true && nk.conn.issues.length === 0 && nk.conn.reachRatio >= 0.98 && nk.conn.fairness <= 2.6, nk.conn);
    chk(tag + ' 仅核弹小镇对调：其他地图 desert 仍保持我方 x<0、对方 x>0',
      d.desert.avgAx < -10 && d.desert.avgBx > 10, d.desert);

    const live = J(await ev(`JSON.stringify((()=>{
      const g = G.Game; g.startBattle({ mode:'tdm', mapId:'nuketown', diff:1, ranked:false, training:false, weather:'clear' });
      g.frozenAI = true; g.subState = 'playing'; g.countdown = 0; g.playerLocked = false; g.paused = false;
      g.updateBattle(0.03);
      const p = g.player, m = g.map, out = {};
      const fwd = a => ({ x: -Math.sin(a.yaw || 0), z: -Math.cos(a.yaw || 0) });
      const dotC = a => { const f = fwd(a), l = Math.hypot(a.pos.x, a.pos.z) || 1; return (f.x * (-a.pos.x) + f.z * (-a.pos.z)) / l; };
      out.player = { team: p.team, x: +p.pos.x.toFixed(2), z: +p.pos.z.toFixed(2), yaw: +p.yaw.toFixed(3), dot: +dotC(p).toFixed(4) };
      out.allies = g.actors.filter(a => a.team === 0).map(a => ({ p: !!a.isPlayer, x: +a.pos.x.toFixed(1), z: +a.pos.z.toFixed(1), dot: +dotC(a).toFixed(3) }));
      out.foes = g.actors.filter(a => a.team === 1).map(a => ({ x: +a.pos.x.toFixed(1), z: +a.pos.z.toFixed(1), dot: +dotC(a).toFixed(3) }));
      // 模拟我方阵亡后 pickSpawn 仍从对调后的 A 池（x>10）出生
      const sp = g.pickSpawn();
      out.spawnPick = { x: +sp.x.toFixed(2), z: +sp.z.toFixed(2) };
      // 我方视角左右（实机开局玩家朝前看）
      const rt = { x: Math.cos(p.yaw), z: -Math.sin(p.yaw) };
      out.liveDots = { mates: g.actors.filter(a => a.team === 0 && !a.isPlayer).map(a => +((a.pos.x - p.pos.x) * rt.x + (a.pos.z - p.pos.z) * rt.z).toFixed(2)),
        foes: g.actors.filter(a => a.team === 1).map(a => +((a.pos.x - p.pos.x) * rt.x + (a.pos.z - p.pos.z) * rt.z).toFixed(2)) };
      return out;
    })())`));
    chk(tag + ' 实机开局：玩家 team0 出生在右半区（新我方点），全部队友 x>10、全部对方 x<-10，pickSpawn 返回新 A 池',
      live.player.team === 0 && live.player.x > 10 && live.allies.every(a => a.x > 10) && live.foes.length >= 4 && live.foes.every(a => a.x < -10)
      && live.spawnPick.x > 10, live);
    chk(tag + ' 实机朝向：玩家/队友/对方全部仍朝地图中心前方（点积 >0.9），且我方视角队友在左、对方在右',
      live.player.dot > 0.95 && live.allies.every(a => a.dot > 0.9) && live.foes.every(a => a.dot > 0.9)
      && live.liveDots.mates.every(v => v < -1.0) && live.liveDots.foes.every(v => v > 1.0), { player: live.player, allies: live.allies, foes: live.foes, liveDots: live.liveDots });
    if (!cfg.m) { await wait(260); await b.shot(DIR + 't235_nuketown_spawn_pc.png'); }
    chk(tag + ' 全程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } catch (e) {
    fail++; fails.push(tag + ' 异常 ' + (e && e.message || e));
    console.log('  FAIL ' + tag + ' 异常 :: ' + (e && e.stack || e));
  } finally { try { await b.close(); } catch (e) {} }
}
console.log('\n==== t235 第194批（核弹小镇出生点左右对调）: ' + pass + ' PASS / ' + fail + ' FAIL ====');
if (fails.length) console.log('FAILS: ' + fails.join(' | '));
process.exit(fail ? 1 : 0);
