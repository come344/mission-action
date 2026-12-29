// 第 64 批验收：人机随机强化养成 v2
// ① 72 项战斗类随机池（第104批 76 项强化 - 4 项玩家专属），每局随机 8~14 项且数量/等级随机浮动，强度随难度/等级/段位提升
// ② 对局中每 3 杀或约 35~48 秒再随机成长 1 次，每局最多 4 次（补新强化 / 满 14 项后升级）
// ③ 成长保留当前血量 / 弹匣 / 换弹状态与被动弹匣倍率；排位始终 100 血；军备竞赛仍禁止随机强化
// ④ 开局护甲 / 快速瞄准 / 幸运等强化对人机同样有实际效果；强化养成说明同步更新
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const __HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__HERE, '../..');
const FILE = path.join(ROOT, '使命行动.html');
const DIR = path.join(ROOT, 'tests', 'screenshots') + path.sep;
const url = pathToFileURL(FILE).href;
const J = s => JSON.parse(s);
let pass = 0, fail = 0; const fails = [];
const chk = (name, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + name + (ok ? '' : ' :: ' + JSON.stringify(info))); if (ok) pass++; else { fail++; fails.push(name); } };

const b = await launch({ width: 1280, height: 720 });
const ev = b.ev;
try {
  await b.nav(url);
  for (let i = 0; i < 150; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await b.wait(100); }
  chk('启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

  console.log('==== S1 随机池与随机性 ====');
  const s1 = J(await ev(`JSON.stringify((()=>{
    const out = {};
    out.poolN = G.BOT_META_POOL.length;
    out.poolIds = G.BOT_META_POOL.map(u => u.id);
    out.excluded = G.BOT_META_EXCLUDE.slice();
    out.excludeOk = ['luck','drop','xp','credit'].every(id => !G.BOT_META_POOL.some(u => u.id === id));
    out.growMax = G.BOT_META_GROW_MAX;
    const counts = {}, totals = [], cnt = {}, allKinds = {};
    let minN = 99, maxN = 0, badKey = 0, badLv = 0, distinct = {};
    for (let i = 0; i < 400; i++) {
      const m = G.rollBotMeta(0.5), ks = Object.keys(m), sum = ks.reduce((s, k) => s + m[k], 0);
      minN = Math.min(minN, ks.length); maxN = Math.max(maxN, ks.length); totals.push(sum);
      counts[ks.length] = (counts[ks.length] || 0) + 1; distinct[JSON.stringify(m)] = 1;
      ks.forEach(k => { cnt[k] = (cnt[k] || 0) + 1; allKinds[k] = 1; if (!G.BOT_META_POOL.some(u => u.id === k)) badKey++; if (!(m[k] >= 1)) badLv++; });
    }
    out.mid = { minN, maxN, countVariants: Object.keys(counts).length, counts, distinct: Object.keys(distinct).length, minSum: Math.min(...totals), maxSum: Math.max(...totals), kinds: Object.keys(allKinds).length, badKey, badLv };
    let sum0 = 0, sum1 = 0; const c0 = {}, c1 = {};
    for (let i = 0; i < 300; i++) { const m0 = G.rollBotMeta(0), m1 = G.rollBotMeta(1); sum0 += Object.values(m0).reduce((a, c) => a + c, 0); sum1 += Object.values(m1).reduce((a, c) => a + c, 0); c0[Object.keys(m0).length] = 1; c1[Object.keys(m1).length] = 1; }
    out.range0 = { min: Math.min(...Object.keys(c0).map(Number)), max: Math.max(...Object.keys(c0).map(Number)), avgSum: sum0 / 300 };
    out.range1 = { min: Math.min(...Object.keys(c1).map(Number)), max: Math.max(...Object.keys(c1).map(Number)), avgSum: sum1 / 300 };
    out.src = {
      tick: Actor.prototype.tickBotMetaGrow.toString().includes('growBotMeta(1)') && Actor.prototype.updateBot.toString().includes('tickBotMetaGrow(dt)'),
      growCap: Actor.prototype.growBotMeta.toString().includes('BOT_META_GROW_MAX'),
      kill3: G.Game.onKill.toString().includes('metaKills % 3 === 0') && G.Game.onKill.toString().includes('growBotMeta(1)'),
      perkMul: Actor.prototype.setWeapon.toString().includes('_perkMagMul') && Actor.prototype.applyPerkInit.toString().includes('_perkMagMul'),
      ads: Actor.prototype.fireAt.toString().includes('mods.ads'),
      rankedHp: Actor.prototype.recalcMods.toString().includes('_rankedHP = !!(this.game && this.game.cfg && this.game.cfg.ranked)')
    };
    G.UI.openMeta();
    out.metaText = document.getElementById('modalBody').innerText;
    out.metaSub = document.getElementById('modalSub').innerText;
    G.UI.closeModal();
    return out;
  })())`));
  chk('随机池为 72 项实战强化（排除经验/晶体/海克斯积攒/弹药补给）', s1.poolN === 72 && s1.excludeOk, { n: s1.poolN, ex: s1.excluded });
  chk('随机 8~14 项、数量与等级均有随机变化、均来自随机池', s1.mid.minN >= 8 && s1.mid.maxN <= 14 && s1.mid.countVariants >= 3 && s1.mid.distinct > 350 && s1.mid.kinds === 72 && s1.mid.badKey === 0 && s1.mid.badLv === 0, s1.mid);
  chk('强度随 power 提升：数量区间与平均等级总和都提高', s1.range0.min >= 8 && s1.range0.max <= 10 && s1.range1.min >= 12 && s1.range1.max <= 14 && s1.range1.avgSum > s1.range0.avgSum * 1.35, { r0: s1.range0, r1: s1.range1 });
  chk('关键实现已接入：定时成长 / 3杀成长 / 成长上限 / 被动弹匣倍率 / 快速瞄准生效 / 排位100血', Object.values(s1.src).every(Boolean), s1.src);
  chk('强化养成弹窗说明已同步（含随机成长、无「人机」、无过时的玩家专属海克斯）', s1.metaText.includes('随机成长') && s1.metaText.includes('8~14') && s1.metaText.includes('72 项') && s1.metaText.includes('76 项') && s1.metaText.indexOf('人机') < 0 && s1.metaText.indexOf('玩家专属') < 0, { txt: s1.metaText.slice(0, 300), sub: s1.metaSub });

  console.log('==== S2 全模式随机强化覆盖 ====');
  const s2 = J(await ev(`JSON.stringify((()=>{
    const out = {};
    const S = G.S; S.settings.autoPath = false; S.settings.autoBattle = false; S.settings.smart = false; S.settings.smartADS = false; S.settings.smartFire = false;
    const modes = ['tdm','dom','sd','koth','kc','ffa','sniper','gg','surv','war','armor'];
    for (const m of modes) {
      try {
        const g = G.Game; g.startBattle({ mode: m, mapId: 'desert', diff: 1, ranked: false, training: false });
        const bots = g.actors.filter(a => a.isBot);
        const withMeta = bots.filter(x => x.metaLv && Object.keys(x.metaLv).length);
        out[m] = {
          n: bots.length, withMeta: withMeta.length,
          cnts: bots.map(x => x.metaLv ? Object.keys(x.metaLv).length : 0),
          okPool: withMeta.every(x => Object.keys(x.metaLv).every(k => G.BOT_META_POOL.some(u => u.id === k))),
          distinctBuilds: new Set(withMeta.map(x => JSON.stringify(x.metaLv))).size,
          hpValues: [...new Set(withMeta.map(x => x.maxHp))].length
        };
      } catch (e) { out[m] = { err: String(e) }; }
    }
    // 排位：全员 100 血且重算后仍 100
    const gr = G.Game; gr.startBattle({ mode: 'dom', mapId: 'desert', diff: 1, ranked: true, training: false });
    const rb = gr.actors.filter(a => a.isBot);
    const before = rb.map(x => ({ hp: x.hp, mx: x.maxHp, loot: x.lootHp }));
    rb.forEach(x => { try { x.recalcMods(); } catch (e) {} });
    const regrow = rb[0].growBotMeta(1);
    out.ranked = { n: rb.length, all100: before.every(v => v.hp === 100 && v.mx === 100 && v.loot === 0), afterRecalc: rb.every(x => x.hp <= 100 && x.maxHp === 100), afterGrowMax: rb.slice(1).every(x => x.maxHp === 100), grow: regrow, firstMax: rb[0].maxHp, firstLoot: rb[0].lootHp, metaN: rb.map(x => Object.keys(x.metaLv || {}).length) };
    // 军备竞赛：统一规则
    const gg = G.Game; gg.startBattle({ mode: 'gg', mapId: 'desert', diff: 1, ranked: false, training: false });
    const gb = gg.actors.filter(a => a.isBot);
    const gb0 = gb[0];
    out.gg = { n: gb.length, noMeta: gb.every(x => !x.metaLv && x.maxHp === 100 && x.hp === 100), growRet: gb0 ? gb0.growBotMeta(1) : -1 };
    // 生存：智能队友有随机养成；新刷出的波次敌人没有
    const gs = G.Game; gs.startBattle({ mode: 'surv', mapId: 'desert', diff: 1, ranked: false, training: false });
    const ally = gs.survAlly;
    const beforeN = gs.actors.length;
    try { gs.spawnWaveBot && (gs.ms.wave = gs.ms.wave || 1), gs.spawnWaveBot(gs.ms.wave || 1); } catch (e) {}
    gs.ms && (gs.ms.wave = gs.ms.wave || 1);
    try { if (gs.actors.length === beforeN && gs.spawnWaveBot) gs.spawnWaveBot(2); } catch (e) {}
    const enemy = gs.actors.find(a => a.isBot && a.team === 1);
    out.surv = { allyMeta: !!(ally && ally.metaLv && Object.keys(ally.metaLv).length >= 8), allyGrow: !!(ally && ally.metaGrowMax !== 0), enemy: !!enemy, enemyNoMeta: enemy ? !enemy.metaLv : null, enemyGrowRet: enemy ? enemy.growBotMeta(1) : null };
    return out;
  })())`));
  for (const m of ['tdm', 'dom', 'sd', 'koth', 'kc', 'ffa', 'sniper', 'war', 'armor']) {
    const x = s2[m] || {};
    chk('模式 ' + m + ' 全部其他角色随机 8~14 项战斗强化且每局有差异', x.n > 0 && x.withMeta === x.n && x.cnts.every(n => n >= 8 && n <= 14) && x.okPool && (x.n <= 1 || x.distinctBuilds >= 2), x);
  }
  chk('模式 surv 智能队友拥有随机强化、波次敌人不叠加随机强化', s2.surv.allyMeta && s2.surv.enemyNoMeta && s2.surv.enemyGrowRet === 0, s2.surv);
  chk('模式 gg 保持统一规则：无随机强化、成长无效', s2.gg.n > 0 && s2.gg.noMeta && s2.gg.growRet === 0, s2.gg);
  chk('排位全员 100 生命（含 recalcMods 与成长后）、护甲不生效', s2.ranked.n > 0 && s2.ranked.all100 && s2.ranked.afterRecalc && s2.ranked.firstMax === 100 && s2.ranked.firstLoot === 0 && s2.ranked.metaN.every(n => n >= 8 && n <= 14), s2.ranked);

  console.log('==== S3 成长 / 保留状态 / 数值生效 ====');
  const s3 = J(await ev(`JSON.stringify((()=>{
    const out = {};
    const S = G.S;
    const g = G.Game; g.startBattle({ mode: 'tdm', mapId: 'desert', diff: 1, ranked: false, training: false });
    const bot = g.actors.find(a => a.isBot && a.team !== 0) || g.actors.find(a => a.isBot);
    // 第 109 批：人机随机武器可能抽到近战（res=0），保留备弹断言需固定为有备弹的枪械
    if (bot.wdef && bot.wdef.melee) { const _fw = G.WEAPONS.find(w => !w.melee && w.res >= 1 && w.unlock <= 1); if (_fw) bot.setWeapon(_fw.id, [], 'iron', bot.skin); }
    // 构造一个确定的 3 项 build，便于验证成长补新项与保留状态
    bot.applyMeta({ dmg: 2, speed: 1, hp: 1 });
    bot.metaGrows = 0; bot.metaKills = 0; bot._metaGrowT = 20;
    const magProbe = Math.min(2, bot.wdef.mag);   // 第 74 批：随机武器弹匣容量可能 < 2，用武器容量上限做探针避免误判
    bot.hp = 45; bot.mag = magProbe; bot.res = 5; bot.reloading = false; bot.reloadT = 0;
    const before = { n: Object.keys(bot.metaLv).length, sum: Object.values(bot.metaLv).reduce((a, c) => a + c, 0), maxHp: bot.maxHp, dmg: bot.mods.dmg, speed: bot.mods.speed, wmag: bot.wdef.mag, skin: bot.skin };
    const ret1 = bot.growBotMeta(1);
    const mid = { n: Object.keys(bot.metaLv).length, sum: Object.values(bot.metaLv).reduce((a, c) => a + c, 0), maxHp: bot.maxHp, hp: bot.hp, mag: bot.mag, res: bot.res, grows: bot.metaGrows, skin: bot.skin, wmag: bot.wdef.mag };
    out.grow1 = { ret1, before, mid, hpOk: mid.hp === Math.min(mid.maxHp, 45 + Math.max(0, mid.maxHp - before.maxHp)), magKept: mid.mag === magProbe, resKept: mid.res === 5 && mid.maxHp >= before.maxHp && mid.n === before.n + 1 && mid.sum > before.sum && mid.skin === before.skin };
    // 满 14 项时改为升级已有
    const fourteen = {}; G.BOT_META_POOL.slice(0, 14).forEach(u => { fourteen[u.id] = 1; });
    bot.applyMeta(fourteen); bot.metaGrows = 0;
    const sum14 = Object.values(bot.metaLv).reduce((a, c) => a + c, 0);
    const ret14 = bot.growBotMeta(1);
    const after14 = { n: Object.keys(bot.metaLv).length, sum: Object.values(bot.metaLv).reduce((a, c) => a + c, 0), grows: bot.metaGrows };
    out.cap14 = { ret14, n: after14.n, sumDelta: after14.sum - sum14, grows: after14.grows };
    // 最多 4 次成长，再调用无效果
    bot.applyMeta({ dmg: 1, hp: 1, speed: 1 }); bot.metaGrows = 0;
    const r4 = bot.growBotMeta(10);
    const snap = JSON.stringify(bot.metaLv);
    const r5 = bot.growBotMeta(1);
    out.cap4 = { r4, grows: bot.metaGrows, n: Object.keys(bot.metaLv).length, r5, unchanged: snap === JSON.stringify(bot.metaLv) };
    // 定时成长 tick
    bot.applyMeta({ dmg: 1, hp: 1 }); bot.metaGrows = 0; bot._metaGrowT = 0.01;
    try { bot.tickBotMetaGrow(1); } catch (e) { out.tickErr = String(e); }
    out.tick = { grows: bot.metaGrows, n: Object.keys(bot.metaLv).length, nextT: bot._metaGrowT };
    // 强力击杀 → 累计 3 次触发成长
    bot.applyMeta({ dmg: 2, hp: 2 }); bot.metaGrows = 0; bot.metaKills = 0;
    const victim = g.actors.find(a => a.isBot && a.team === 0) || g.actors.find(a => a.isBot && a !== bot);
    let killErr = '';
    try {
      if (victim) { victim.alive = false; victim.hp = 0; victim.deaths = victim.deaths || 0; }
      for (let k = 0; k < 3; k++) {
        if (g.onKill) g.onKill(bot, victim, {});
      }
    } catch (e) { killErr = String(e); }
    out.kill = { err: killErr, metaKills: bot.metaKills, grows: bot.metaGrows, n: Object.keys(bot.metaLv).length };
    // 开局护甲 / 减伤 / 快速瞄准 / 排位锁血
    g.startBattle({ mode: 'tdm', mapId: 'desert', diff: 1, ranked: false, training: false });
    const b2 = G.Game.actors.find(a => a.isBot);
    b2.applyMeta({ startArmor: 5, hp: 2, tough: 4, armor: 4, ads: 5, spread: 3, crit: 2, regen: 2, melee: 2, nadeDmg: 2 });
    out.eff = { lootHp: b2.lootHp, maxHp: b2.maxHp, hp: b2.hp, tough: +b2.mods.tough.toFixed(2), armor: +b2.mods.armor.toFixed(2), ads: +b2.mods.ads.toFixed(2), wmag: b2.wdef.mag, metaN: Object.keys(b2.metaLv).length };
    const gg = G.Game; gg.startBattle({ mode: 'tdm', mapId: 'desert', diff: 1, ranked: true, training: false });
    const b3 = gg.actors.find(a => a.isBot); b3.applyMeta({ startArmor: 5, hp: 2, tough: 4 });
    b3.hp = 60; const mm = b3.maxHp; b3.growBotMeta(1);
    out.rankGrow = { maxBefore: mm, maxAfter: b3.maxHp, hpAfter: b3.hp, loot: b3.lootHp };
    // 随机池无玩家专属属性残留
    out.poolHas = { xp: G.BOT_META_POOL.some(u => u.id === 'xp'), credit: G.BOT_META_POOL.some(u => u.id === 'credit'), luck: G.BOT_META_POOL.some(u => u.id === 'luck'), drop: G.BOT_META_POOL.some(u => u.id === 'drop') };
    return out;
  })())`));
  chk('成长 1 次：新增 1 项随机强化、属性/强化总和提升，保留当前血量/弹匣/备弹/皮肤', s3.grow1.ret1 === 1 && s3.grow1.hpOk && s3.grow1.magKept && s3.grow1.resKept, s3.grow1);
  chk('已满 14 项时改为随机升级已有强化（数量不变、等级总和 +1）', s3.cap14.ret14 === 1 && s3.cap14.n === 14 && s3.cap14.sumDelta === 1 && s3.cap14.grows === 1, s3.cap14);
  chk('每局成长上限 4 次，超出后不再变化', s3.cap4.r4 === 4 && s3.cap4.grows === 4 && s3.cap4.n <= 14 && s3.cap4.r5 === 0 && s3.cap4.unchanged, s3.cap4);
  chk('定时成长 tick 正常触发并重置计时', !s3.tickErr && s3.tick.grows === 1 && s3.tick.n >= 3 && s3.tick.nextT > 20, { tick: s3.tick, err: s3.tickErr });
  chk('击杀成长：每 3 次击杀额外成长 1 次', !s3.kill.err && s3.kill.metaKills === 3 && s3.kill.grows === 1, s3.kill);
  chk('开局护甲 / 减伤 / 快瞄等强化数值正确生效（+40 护甲 +20 生命 等）', s3.eff.lootHp === 40 && s3.eff.maxHp > 140 && s3.eff.hp === s3.eff.maxHp && s3.eff.tough < 1 && s3.eff.armor < 1 && s3.eff.ads > 1 && s3.eff.metaN === 10, s3.eff);
  chk('排位成长后仍 100 血且护甲为 0，消耗当前血量保持不变', s3.rankGrow.maxBefore === 100 && s3.rankGrow.maxAfter === 100 && s3.rankGrow.hpAfter === 60 && s3.rankGrow.loot === 0, s3.rankGrow);
  chk('随机池不含玩家专属强化（经验/晶体/幸运/弹药补给）', !s3.poolHas.xp && !s3.poolHas.credit && !s3.poolHas.luck && !s3.poolHas.drop, s3.poolHas);
  chk('运行过程无 JS 报错', b.errors.length === 0, b.errors.slice(0, 5));

  await b.shot(DIR + 't114_meta.png');
} catch (e) {
  console.log('TEST EXCEPTION', e && e.stack || e);
  fail++; fails.push('exception');
} finally {
  try { await b.close(); } catch (e) {}
}
console.log('\nRESULT: ' + pass + ' PASS / ' + fail + ' FAIL' + (fails.length ? ' :: ' + fails.join(' | ') : ''));
process.exit(fail ? 1 : 0);