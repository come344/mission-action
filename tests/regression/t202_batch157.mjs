// 第 157 批（v94.63）：确认击杀（狗牌模式）全地图检查与修复 ——
// ① 军牌落点：掉在己方出生保护圈内 → 挪到缓冲区外双方可争抢；掉进墙体/障碍 → 吸附最近可走格；贴地高度按 groundY；
// ② 人机/自动战斗选牌：敌牌优先（不再被身边队友牌抢走注意力），按剩余时效估算能否跑到，仍跳过敌方基地内军牌；
// ③ 交火中沿寻路持续推进军牌（修复天空母舰等开阔图人机永远原地对枪、双方都不捡敌牌）；
// ④ 38 张标准地图落点自检 + 实机模拟双方人机都能捡到敌牌得分（PC + 手机端）。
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

chk('源码：第 157 批狗牌修复（kcPickTag 敌牌优先/时效估算 + dropTag 落点迁出基地与吸附可走格 + 交火寻路抢牌 + 贴地高度）',
  /kcPickTag\(actor\)[\s\S]*?const foeTag = tg\.team !== actor\.team;[\s\S]*?if \(foeTag\) \{ if \(d > 78 \|\| d > reach\) continue; \}[\s\S]*?const sc = foeTag \? d - 60 : d \+ 30;/.test(HTML)
  && /第 157 批：狗牌落点修正[\s\S]*?落在己方出生保护圈内 → 沿出生线法线（朝地图中心一侧）推到胶囊外[\s\S]*?const need = home\.r \+ 2\.4 \+ k \* 1\.6/.test(HTML)
  && /const snapOpen = \(x, z, radii\) =>/.test(HTML) && /const sn = snapOpen\(tx, tz, \[6, 12, 22\]\)/.test(HTML)
  && /mesh\.position\.set\(tx, gy \+ 0\.95, tz\)/.test(HTML)
  && /第 18\/157 批：确认击杀[\s\S]*?g\.kcPickTag\(this\)[\s\S]*?g\.map\.nav\.findPath\(this\.pos, oK\)/.test(HTML)
  && /\(tg\._baseY \|\| 0\.95\) \+ Math\.sin/.test(HTML)
  && /this\._kcTag = null; this\._kcPath = null; this\._kcPathIdx = 0; this\._kcPathT = 0;/.test(HTML));

async function run(tag, cfg) {
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait;
  try {
    await ev(`localStorage.removeItem('cod_op_save_v1');`).catch(() => {});
    await b.nav(url);
    for (let i = 0; i < 320; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    chk(tag + ' 启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

    // ---------- ① 选牌优先级 / 基地内跳过 / 时效估算（单元） ----------
    const U = J(await ev(`JSON.stringify((()=>{
      const out = {}; const g = G.Game;
      g.startBattle({ mode:'kc', mapId:'desert', diff:1, ranked:false });
      g.frozenAI = true; g.subState = 'playing'; g.countdown = 0; g.playerLocked = false;
      const p = g.player, B = g.teamSpawnHome(1);
      const actor = { team:0, pos:{ x:0, y:0, z:0 } };
      // 随机出生点可能让固定坐标落进敌方基地 → 动态挑选基地外候选点
      const pickCand = (list) => { for (const c of list) { const d = Math.hypot(c[0], c[1]); if (d >= 8 && d <= 30 && !g.inEnemyHome(0, c[0], c[1], 0.8)) return c; } return list[0]; };
      const fc = pickCand([[12,0],[0,12],[-12,0],[0,-12],[10,10],[-10,10],[10,-10],[-10,-10]]);
      const sc2 = pickCand([[8,-6],[-8,6],[8,6],[-8,-6],[6,8],[-6,-8],[6,-10],[-6,10]]);
      let pc = [12,0];
      for (const c of [[12,0],[0,12],[-12,0],[0,-12],[10,10],[-10,10],[10,-10],[-10,-10]]) {
        const x = p.pos.x + c[0], z = p.pos.z + c[1];
        if (Math.abs(x) < 34 && Math.abs(z) < 34 && !g.inEnemyHome(p.team, x, z, 0.8)) { pc = c; break; }
      }
      out.fc = fc; out.sc2 = sc2; out.pc = pc;
      // 敌牌 ~12m 与队友牌 2m 同时存在 → 必须去捡敌牌
      g.kcTags = [{ x:2, z:0, team:0, t:14 }, { x:fc[0], z:fc[1], team:1, t:14 }];
      const a = g.kcPickTag(actor); out.preferFoe = { x:a && a.x, z:a && a.z, team:a && a.team };
      // 敌牌在敌方出生基地内 → 跳过，改去场地内敌牌
      g.kcTags = [{ x:B.x, z:B.z, team:1, t:14 }, { x:sc2[0], z:sc2[1], team:1, t:14 }];
      const b2 = g.kcPickTag(actor); out.skipHome = { x:b2 && b2.x, z:b2 && b2.z, inHome:b2 ? !!g.inEnemyHome(0,b2.x,b2.z,0) : null };
      // 只有基地内敌牌 → 返回 null，不冲基地
      g.kcTags = [{ x:B.x, z:B.z, team:1, t:14 }]; out.onlyHome = g.kcPickTag(actor) === null;
      // 远处敌牌剩余时间不足（t=1s，距离 40m）→ 不追；缺 t 的旧测试对象仍按 15s 计
      g.kcTags = [{ x:40, z:0, team:1, t:1 }]; out.tooLate = g.kcPickTag(actor) === null;
      g.kcTags = [{ x:sc2[0], z:sc2[1], team:1 }]; const c2 = g.kcPickTag(actor); out.noT = { x:c2 && c2.x, z:c2 && c2.z };
      // 只剩 16m 外队友牌 → 不顺路追
      g.kcTags = [{ x:30, z:0, team:0, t:14 }]; out.ownFar = g.kcPickTag(actor) === null;
      g.kcTags = [];
      // playerGoal 同样优先敌牌
      g.kcTags = [{ x:p.pos.x + 2, z:p.pos.z, team:p.team, t:14 }, { x:p.pos.x + pc[0], z:p.pos.z + pc[1], team:1 - p.team, t:14 }];
      p.smartTarget = null; const pg = g.playerGoal(); out.playerGoal = { x:+pg.x.toFixed(1), z:+pg.z.toFixed(1), px:+p.pos.x.toFixed(1), pz:+p.pos.z.toFixed(1) };
      g.kcTags = [];
      return out;
    })())`));
    chk(tag + ' 选牌：敌牌优先于身边队友牌；跳过敌方基地内敌牌、只剩基地内牌不冲家；剩余时效不足的远牌不追；缺 t 兼容旧数据；队友牌 16m 内才顺路回收',
      U.preferFoe.team === 1 && Math.abs(U.preferFoe.x - U.fc[0]) < 0.01 && Math.abs(U.preferFoe.z - U.fc[1]) < 0.01 && Math.abs(U.skipHome.x - U.sc2[0]) < 0.01 && Math.abs(U.skipHome.z - U.sc2[1]) < 0.01 && U.skipHome.inHome === false
      && U.onlyHome === true && U.tooLate === true && Math.abs(U.noT.x - U.sc2[0]) < 0.01 && U.ownFar === true
      && Math.abs(U.playerGoal.x - U.playerGoal.px - U.pc[0]) < 0.6 && Math.abs(U.playerGoal.z - U.playerGoal.pz - U.pc[1]) < 0.6, U);

    // ---------- ② 39 张标准地图：狗牌落点全部可争抢且可通行 ----------
    const M = J(await ev(`JSON.stringify((()=>{
      const out = { n:0, bad:[], own:[], maps:[], stdCount:G.STD_MAPS.length };
      const g = G.Game;
      const saved = { map:g.map, ms:g.ms, mode:g.mode, ffa:g.ffa, kcTags:g.kcTags, wz:g.wzGroup };
      g.ms = {}; g.ffa = false; g.mode = 'kc';
      if (!g.wzGroup) g.wzGroup = { add(){} };
      for (const M of G.STD_MAPS) {
        const map = G.buildMap(M.id); g.map = map; map._spawnHomes = null; g.kcTags = [];
        const A = g.teamSpawnHome(0), B = g.teamSpawnHome(1);
        if (!A || !B) { out.bad.push({ id:M.id, why:'noHome' }); continue; }
        out.n++;
        // 在己方出生基地正中心阵亡 → 军牌必须被挪出该基地（对手可进、且自己也不在保护圈内）
        const v0 = { team:0, pos:{ x:A.x, y:0, z:A.z }, id:1 }; g.dropTag(v0); const t0 = g.kcTags[0];
        const c0 = map.nav.toCell(t0.x, t0.z), open0 = map.nav.open(c0.i, c0.j), inA0 = g.inSpawnHome(A, t0.x, t0.z, 0.2), inB0 = !!g.inEnemyHome(0, t0.x, t0.z, 0.4);
        if (!open0 || inA0 || inB0 || !isFinite(t0._baseY)) out.bad.push({ id:M.id, side:0, open:open0, inA:inA0, inB:inB0 });
        g.kcTags = [];
        const v1 = { team:1, pos:{ x:B.x, y:0, z:B.z }, id:2 }; g.dropTag(v1); const t1 = g.kcTags[0];
        const c1 = map.nav.toCell(t1.x, t1.z), open1 = map.nav.open(c1.i, c1.j), inB1 = g.inSpawnHome(B, t1.x, t1.z, 0.2), inA1 = !!g.inEnemyHome(1, t1.x, t1.z, 0.4);
        if (!open1 || inB1 || inA1 || !isFinite(t1._baseY)) out.bad.push({ id:M.id, side:1, open:open1, inB:inB1, inA:inA1 });
        // 场地中央正常阵亡 → 两方人机选牌都能拿到该牌；基地内的牌被跳过
        g.kcTags = [{ x:0, z:0, team:1, t:14 }, { x:B.x, z:B.z, team:1, t:14 }];
        const a0 = g.kcPickTag({ team:0, pos:{ x:0, y:0, z:0.5 } });
        g.kcTags = [{ x:0, z:0, team:0, t:14 }, { x:A.x, z:A.z, team:0, t:14 }];
        const a1 = g.kcPickTag({ team:1, pos:{ x:-20, y:0, z:-20 } });
        if (!a0 || Math.abs(a0.x) > 0.01 || !a1 || Math.abs(a1.x) > 0.01) out.bad.push({ id:M.id, why:'pick', a0:!!a0, a1:!!a1 });
        g.kcTags = [];
        out.maps.push({ id:M.id, size:map.size, homeR:+A.r.toFixed(1) });
      }
      g.map = saved.map; g.ms = saved.ms; g.mode = saved.mode; g.ffa = saved.ffa; g.kcTags = saved.kcTags; g.wzGroup = saved.wz;
      return out;
    })())`));
    chk(tag + ' 全部 39 张标准地图：己方基地内阵亡的军牌被挪到基地外可通行格（双方均可争抢），场地中央军牌双方人机都能选中',
      M.stdCount === 39 && M.n === 39 && M.bad.length === 0, M.bad);

    // ---------- ③ 实机模拟：双方人机都能捡到敌方军牌得分 ----------
    const maps = cfg.fullAudit ? ['skycarrier', 'hospital', 'desert', 'campus', 'train', 'harbor'] : ['skycarrier', 'hospital', 'desert'];
    const S = J(await ev(`JSON.stringify((()=>{
      const g = G.Game; const out = [];
      for (const mapId of ${JSON.stringify(maps)}) {
        g.startBattle({ mode:'kc', mapId, diff:1, ranked:false, training:false });
        g.frozenAI = false; g.subState = 'playing'; g.countdown = 0; g.playerLocked = false; g.paused = false;
        const log = []; const oc = g.collectTag.bind(g);
        g.collectTag = function(tag, a) { log.push({ team:a.team, foe:a.team !== tag.team, isP:!!a.isPlayer }); return oc(tag, a); };
        for (let i = 0; i < 3200; i++) { g.updateBattle(0.05); if (g.ms.timeLeft <= 0 || g.subState === 'ended') break; }
        g.collectTag = oc;
        out.push({ map:mapId, t:+(g.ms.timeLeft).toFixed(0), scoreA:g.ms.scoreA, scoreB:g.ms.scoreB,
          foeA:log.filter(x => x.team === 0 && x.foe).length, foeB:log.filter(x => x.team === 1 && x.foe).length,
          ownA:log.filter(x => x.team === 0 && !x.foe).length, ownB:log.filter(x => x.team === 1 && !x.foe).length });
      }
      return out;
    })())`));
    console.log('  ' + tag + ' KC 模拟：' + S.map(s => s.map + ' A' + s.scoreA + '/B' + s.scoreB + '(抢牌 A' + s.foeA + '/B' + s.foeB + ')').join(' | '));
    chk(tag + ' 实机模拟（160 秒/图）：双方人机都能捡到敌方军牌并得分（' + maps.join('/') + '）',
      S.length === maps.length && S.every(s => s.scoreA > 0 && s.scoreB > 0 && s.foeA > 0 && s.foeB > 0), S);
    await wait(100);
    await b.shot(DIR + 't202_kc_pick_' + (cfg.m ? 'mb' : 'pc') + '.png');
  } finally { await b.close(); }
}

await run('PC', { w: 1280, h: 720, m: false, fullAudit: true });
await run('手机端', { w: 844, h: 390, m: true, fullAudit: false });
console.log('\n===== t202_batch157 汇总: ' + pass + '/' + (pass + fail) + ' 通过' + (fail ? '，失败 ' + fail + ' 项：' + fails.join('；') : '') + ' =====');
process.exit(fail ? 1 : 0);
