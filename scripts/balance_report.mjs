#!/usr/bin/env node
/* ============================================================
 * 第 89 批：确定性平衡/数据体检脚本（无头浏览器 + 固定随机种子）
 * 输出：武器分系 DPS/TTK 概览与离群项、各模式 rollRoster 有效性、全部地图连通性、
 *       奖励池统计、以及一场确定性短时 TDM 自动模拟摘要。
 * 用法：node scripts/balance_report.mjs [--no-match] [--json] [--out tests/logs/balance_report.json]
 * 说明：不发送任何遥测数据；仅本地分析，用于调整平衡前有量化依据。
 * ============================================================ */
import { launch } from '../tests/lib/cdp.mjs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const noMatch = args.includes('--no-match');
const asJson = args.includes('--json');
const outArg = args.find(a => a.startsWith('--out=')) || (args.includes('--out') ? '--out=' + args[args.indexOf('--out') + 1] : '');
const outFile = outArg ? outArg.slice('--out='.length) : path.join(ROOT, 'tests/logs/balance_report.json');

const b = await launch({ width: 960, height: 540, mobile: false, seed: 0x89BA1A4C });
try {
  await b.nav(pathToFileURL(path.join(ROOT, '使命行动.html')).href);
  for (let i = 0; i < 240; i++) { if (await b.ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await b.wait(100); }
  if (b.errors.length) throw new Error('页面启动报错: ' + b.errors.slice(0, 3).join(' | '));
  const report = JSON.parse(await b.ev(`JSON.stringify((()=>{
    const out = { weapons:{}, pools:{}, modes:{}, maps:{}, match:null, issues:[] };
    // 1) 武器分系 DPS / TTK100 统计（枪械）
    const guns = WEAPONS.filter(w => !w.melee && w.rpm > 0 && w.dmg > 0);
    const byCls = {};
    for (const w of guns) {
      const dps = +(w.dmg * (w.rpm / 60)).toFixed(1);
      const ttk = +(2 / (w.rpm / 60)).toFixed(2); // 两枪间隔（稳定 2 发击杀参考）
      const o = byCls[w.cls] || (byCls[w.cls] = { n: 0, dps: [], dmg: [], rpm: [] });
      o.n++; o.dps.push(dps); o.dmg.push(w.dmg); o.rpm.push(w.rpm);
    }
    const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
    for (const cls in byCls) {
      const o = byCls[cls], ds = o.dps.slice().sort((a, b) => a - b);
      out.weapons[cls] = { n: o.n, avgDPS: +avg(o.dps).toFixed(1), medianDPS: +ds[Math.floor(ds.length / 2)].toFixed(1), minDPS: ds[0], maxDPS: ds[ds.length - 1], ratio: +(ds[ds.length - 1] / Math.max(0.01, ds[0])).toFixed(2), avgDMG: +avg(o.dmg).toFixed(1), avgRPM: Math.round(avg(o.rpm)) };
    }
    out.weapons.total = WEAPONS.length;
    out.weapons.guns = guns.length;
    for (const w of WEAPONS) {
      if (!w.id || !w.name || !isFinite(w.dmg) || w.dmg <= 0) out.issues.push('invalid_weapon:' + (w.id || '?'));
      if (w.rpm != null && !isFinite(w.rpm)) out.issues.push('invalid_rpm:' + w.id);
    }
    // 2) 数据池
    out.pools = { maps:G.MAPS.length, std:G.STD_MAPS.length, armor:G.ARMOR_MAPS.length, war:G.WAR_MAPS.length, modes:G.MODES.length,
      cards:G.CARDS.length, publicCards:G.PUBLIC_CARDS.length, hiddenCards:0, skins:G.GUN_SKINS.length, outfits:OUTFITS.length, weapons:WEAPONS.length };
    // 3) rollRoster：每个模式固定种子 3 次，检查全员武器均合法
    for (const m of G.MODES) {
      const mid = m.id === 'armor' ? G.ARMOR_MAPS[0] : (m.id === 'war' ? G.WAR_MAPS[0] : G.STD_MAPS[0].id);
      let ok = 0, bad = 0, nAll = 0, lastErr = '';
      for (let s = 1; s <= 3; s++) {
        try {
          if (window.__resetRandom) window.__resetRandom(1000 + s * 7919);
          const r = G.Game.rollRoster({ mode:m.id, mapId:mid, diff:1, ranked:false });
          const all = [].concat(r.allies || [], r.foes || []);
          const invalid = all.filter(a => !a || !a.weapon || !WMAP[a.weapon] || !isFinite(a.level));
          nAll += all.length; if (invalid.length) bad += invalid.length; else ok++;
        } catch (e) { lastErr = String(e.message || e); bad++; }
      }
      out.modes[m.id] = { name:m.name, ok, bad, rosterAvg:+(nAll / 3).toFixed(1), err:lastErr };
      if (bad) out.issues.push('roster_invalid:' + m.id + ':' + lastErr);
    }
    // 4) 全地图连通性 + 大战场加宽版
    let mapOk = 0, mapBad = 0; const badMaps = [];
    const checkMap = (id, big) => {
      try {
        const map = G.buildMap(id, big); const v = G.validateMapConnectivity(map);
        // 第 149 批：校验完立即释放地图几何/专属贴图，避免 50 图 + 11 大战场加宽版连续构建时显存与 GC 堆积超时
        try { if (map && map.group && G.disposeMapGroup) G.disposeMapGroup(map.group); } catch (e2) { }
        if (v.ok) mapOk++; else { mapBad++; badMaps.push({ id:id + (big?'#war':''), issues:v.issues }); }
        return v;
      } catch (e) { mapBad++; badMaps.push({ id:id + (big?'#war':''), issues:[String(e.message || e)] }); }
    };
    for (const m of G.MAPS) checkMap(m.id, false);
    for (const id of G.WAR_MAPS) checkMap(id, true);
    out.maps = { totalChecked: mapOk + mapBad, ok: mapOk, bad: mapBad, badMaps: badMaps.slice(0, 10) };
    if (mapBad) out.issues.push('map_connectivity_failed:' + mapBad);
    // 5) 确定性短时自动对局摘要（约 30 秒模拟，玩家挂机，人机正常战斗）
    if (${noMatch ? 'false' : 'true'}) {
      try {
        if (window.__resetRandom) window.__resetRandom(20261226);
        const g = G.Game; g.startBattle({ mode:'tdm', mapId:'campus', diff:1, ranked:false, training:false });
        g.frozenAI = false; g.subState = 'playing'; g.countdown = 0; g.playerLocked = false; g.paused = false;
        let steps = 0; const t0 = performance.now();
        while (steps < 600 && g.subState === 'playing') { g.updateBattle(0.05); steps++; }
        out.match = { mode:'tdm', mapId:'campus', steps, simSeconds:+(steps * 0.05).toFixed(1), wallMs:+(performance.now() - t0).toFixed(0), subState:g.subState, scoreA:g.ms.scoreA, scoreB:g.ms.scoreB, timeLeft:+g.ms.timeLeft.toFixed(1), actors:g.actors.length, loopErr:g._loopErr || 0 };
        if (out.match.loopErr) out.issues.push('match_loop_error:' + out.match.loopErr);
      } catch (e) { out.match = { error:String(e.message || e) }; out.issues.push('match_sim_error:' + out.match.error); }
    }
    return out; })())`));
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, JSON.stringify(report, null, 2));
  if (asJson) console.log(JSON.stringify(report, null, 2));
  else {
    console.log('[balance] 数据池:', JSON.stringify(report.pools));
    console.log('[balance] 武器分系:', Object.keys(report.weapons).filter(k => k !== 'total' && k !== 'guns').map(k => k + '(' + report.weapons[k].n + ' 把, 均DPS ' + report.weapons[k].avgDPS + ', 极差 ' + report.weapons[k].ratio + 'x)').join(' · '));
    console.log('[balance] 模式 rollRoster 校验:', Object.values(report.modes).filter(m => m.ok === 3).length + '/' + Object.keys(report.modes).length + ' 通过');
    console.log('[balance] 地图连通性:', report.maps.ok + '/' + report.maps.totalChecked + ' 通过');
    if (report.match) console.log('[balance] 30s 自动对局:', JSON.stringify(report.match));
    console.log('[balance] 问题数:', report.issues.length, report.issues.slice(0, 5).join(' | '));
    console.log('[balance] 报告已写入:', path.relative(ROOT, outFile));
  }
  process.exitCode = report.issues.length ? 1 : 0;
} finally { await b.close(); }
