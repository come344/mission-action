// 第 155 批（v94.61）：① 连杀技能按连杀数分类，每一类只能选择 1 种（同类互斥替换、按配装组保存、旧存档自动归并）；
// ② 感染模式平衡：初始感染者强化为 450 血 / 1.7 倍速 / 近战增伤 + 65% 子弹减伤（感染体质），改为防守点外 13~18m 环形出生，人类 AI 出生保护缩短到 0.4s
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

chk('源码：第 155 批连杀技能分类单选（STREAK_CATS / sanitizeStreaks 每类 1 种）+ 界面按类分区与互斥替换',
  /G\.STREAK_CATS = STREAK_CATS/.test(HTML) && /G\.defaultStreaks = function/.test(HTML) && /G\.sanitizeStreaks = function/.test(HTML)
  && /G\.equippedStreaks = function[\s\S]*?return G\.sanitizeStreaks/.test(HTML)
  && /out\.streaks = G\.sanitizeStreaks\(/.test(HTML) && /G\.STREAK_CATS \|\| \[\]\)\.map\(cat =>/.test(HTML)
  && /同类卡片互斥，点选即替换/.test(HTML) && /已选 \$\{selIds\.length\} \/ \$\{_streakCatN\} 类/.test(HTML)
  && /o\.kills !== sk\.kills/.test(HTML));
chk('源码：第 155 批感染平衡（初始感染者 450 血 / 1.7 速 / 1.35 伤害 / 感染体质减伤 + 13~18m 环形出生 + 人类 AI 0.4s 保护）',
  /b\._infectSpeed = 1\.7; b\.dmgScale = 1\.35; b\.mods = Object\.assign\(G\.baseMods\(\), \{ bulletArmor: 0\.35, meleeArmor: 0\.7 \}\)/.test(HTML)
  && /b\.maxHp = 450; b\.hp = 450/.test(HTML)
  && /a\.spawnProtect = 0\.4;/.test(HTML)
  && /const rr = 13 \+ fi \* 2\.2 \+ rnd\(-0\.8, 0\.8\)/.test(HTML)
  && /a\.respawnAt\(rp\.x, rp\.z, dirToYaw\(inf\.defX - rp\.x, inf\.defZ - rp\.z\)\)/.test(HTML)
  && /a\.spawnProtect = 1\.6;/.test(HTML));

async function run(tag, cfg) {
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait;
  try {
    await ev(`localStorage.removeItem('cod_op_save_v1');`).catch(() => {});
    await b.nav(url);
    for (let i = 0; i < 320; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    chk(tag + ' 启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

    // ---------- ① 连杀技能：每类只能选 1 种（UI + 存档） ----------
    const K = J(await ev(`JSON.stringify((()=>{
      const out = {}; const U = G.UI, S = G.S;
      const mb = () => document.getElementById('modalBody');
      const cards = () => [...mb().querySelectorAll('[data-act="gsStreakToggle"]')];
      out.meta = { n: G.STREAKS.length, cats: G.STREAK_CATS.map(c => ({ kills:c.kills, key:c.key, ids:c.ids.slice() })), def: G.defaultStreaks() };
      U.gsSlot = 'streaks'; U.openGunsmith('m4a1');
      out.tabText = [...mb().querySelectorAll('.catTab[data-act="gsSlot"]')].pop().innerText.replace(/\\s+/g, ' ').trim();
      out.cardN = cards().length; out.onN = cards().filter(c => c.classList.contains('on')).length;
      out.groupHeads = [...mb().querySelectorAll('.gsSecTitle')].map(x => x.innerText.replace(/\\s+/g, ' ').trim()).filter(x => /连杀类/.test(x));
      out.groups = [...mb().querySelectorAll('[data-gsslot="streaks"][data-kills]')].map(x => x.dataset.kills + ':' + x.querySelectorAll('[data-act="gsStreakToggle"]').length);
      out.hint = (mb().querySelector('.miniNote') || {}).innerText || '';
      // 5 连杀：点重型喷火器 → 替换哨戒机枪
      mb().querySelector('[data-act="gsStreakToggle"][data-val="flamer"]').click();
      out.f1 = S.loadout.streaks.slice();
      out.f1ui = { flamer: cards().find(c => c.dataset.val === 'flamer').classList.contains('on'), sentry: cards().find(c => c.dataset.val === 'sentry').classList.contains('on') };
      // 点已选中的重型喷火器不取消
      mb().querySelector('[data-act="gsStreakToggle"][data-val="flamer"]').click();
      out.f1same = S.loadout.streaks.slice();
      // 3 连杀：反侦察机替换无人侦察机；7 连杀：天基激光炮替换直升机
      mb().querySelector('[data-act="gsStreakToggle"][data-val="counteruav"]').click();
      mb().querySelector('[data-act="gsStreakToggle"][data-val="laser"]').click();
      out.mix = S.loadout.streaks.slice();
      try { const raw = JSON.parse(localStorage.getItem('cod_op_save_v1') || '{}'); const lo = (raw.loadouts || [])[raw.loadoutIdx || 0] || {}; out.saved = lo.streaks || []; } catch (e) { out.savedErr = String(e); }
      // 恢复默认
      mb().querySelector('[data-act="gsStreakAll"]').click();
      out.restored = S.loadout.streaks.slice(); out.restoredOn = cards().filter(c => c.classList.contains('on')).length;
      // 旧存档归并
      out.dup = G.sanitizeStreaks(['uav', 'counteruav', 'sentry', 'flamer', 'heli', 'laser', 'emp', 'drones', 'mortar', 'arty', 'airstrike']);
      out.empty = G.sanitizeStreaks([]);
      // 配装组 2 独立
      const oi = S.loadoutIdx || 0; U.closeModal();
      S.loadoutIdx = 1; S.loadout = S.loadouts[1]; U.gsSlot = 'streaks'; U.openGunsmith('m4a1');
      mb().querySelector('[data-act="gsStreakToggle"][data-val="laser"]').click();
      out.g2 = S.loadout.streaks.slice(); out.g1 = S.loadouts[oi].streaks.slice();
      S.loadoutIdx = oi; S.loadout = S.loadouts[oi]; U.closeModal();
      return out;
    })())`));
    chk(tag + ' 连杀技能 11 种按连杀数分 8 类（3/5/7 各 2 个互斥，9/11/13/15/17 各 1 个），默认每类 1 种共 8 个',
      K.meta.n === 11 && K.meta.cats.length === 8 && K.meta.cats.map(c => c.kills + ':' + c.ids.length).join(',') === '3:2,5:2,7:2,9:1,11:1,13:1,15:1,17:1'
      && K.meta.def.join(',') === 'uav,sentry,heli,emp,drones,mortar,arty,airstrike' && K.groups.join(',') === '3:2,5:2,7:2,9:1,11:1,13:1,15:1,17:1'
      && K.groupHeads.length === 8 && K.cardN === 11 && K.onN === 8 && /8\/8/.test(K.tabText) && /只能选 1 种/.test(K.hint), K);
    chk(tag + ' 同类互斥单选：点重型喷火器自动替换哨戒机枪，点已选中不取消；反侦察机替换无人侦察机、天基激光炮替换空中直升机，存档每类恰 1 个',
      K.f1.length === 8 && K.f1.includes('flamer') && !K.f1.includes('sentry') && K.f1ui.flamer === true && K.f1ui.sentry === false
      && K.f1same.join(',') === K.f1.join(',')
      && K.mix.length === 8 && K.mix.includes('counteruav') && !K.mix.includes('uav') && K.mix.includes('flamer') && K.mix.includes('laser') && !K.mix.includes('heli')
      && K.saved.join(',') === K.mix.join(',') && K.dup.join(',') === K.meta.def.join(',') && K.empty.join(',') === K.meta.def.join(','), K);
    chk(tag + ' 「↺ 恢复默认」回到每类默认 1 种共 8 个；选择按配装组独立保存（第 2 组选激光炮不影响第 1 组）',
      K.restored.join(',') === K.meta.def.join(',') && K.restoredOn === 8 && K.g2.length === 8 && K.g2.includes('laser') && !K.g2.includes('heli')
      && K.g1.join(',') === K.meta.def.join(','), K);
    await wait(80);
    await b.shot(DIR + 't200_streak_single_' + (cfg.m ? 'mb' : 'pc') + '.png');

    // ---------- ② 战斗内解锁过滤：只解锁每类已选 1 种 ----------
    const U = J(await ev(`JSON.stringify((()=>{
      const out = {}; const g = G.Game, S = G.S;
      g.startBattle({ mode:'tdm', mapId:'train', diff:0, training:true });
      g.frozenAI = true; g.subState = 'playing'; g.countdown = 0; g.playerLocked = false; g.paused = false;
      const p = g.player;
      S.loadout.streaks = G.defaultStreaks();
      p.streaksReady = []; for (const ks of [3, 5, 7, 9]) { p.streak = ks; g.checkPlayerStreaks(p); }
      out.def = p.streaksReady.slice();
      S.loadout.streaks = G.sanitizeStreaks(['counteruav', 'flamer', 'laser']);
      p.streaksReady = []; for (const ks of [3, 5, 7, 9]) { p.streak = ks; g.checkPlayerStreaks(p); }
      out.alt = p.streaksReady.slice();
      S.loadout.streaks = ['uav', 'counteruav', 'sentry', 'flamer', 'heli', 'laser'];
      p.streaksReady = []; for (const ks of [3, 5, 7]) { p.streak = ks; g.checkPlayerStreaks(p); }
      out.dup = p.streaksReady.slice();
      return out;
    })())`));
    chk(tag + ' 战斗内按连杀数解锁：默认 3/5/7/9 杀依次解锁 uav/sentry/heli/emp；改选反侦察机/喷火器/激光炮后只解锁这 3 个；存档同类塞多个只解锁每类第 1 个',
      U.def.join(',') === 'uav,sentry,heli,emp' && U.alt.join(',') === 'counteruav,flamer,laser,emp' && U.dup.join(',') === 'uav,sentry,heli', U);

    // ---------- ③ 感染模式平衡：开局属性 / 环形出生 / 实战模拟 ----------
    const I = J(await ev(`JSON.stringify((()=>{
      const out = {}; const G1 = G.Game;
      const runOne = (mapId, diff) => {
        G1.startBattle({ mode:'infect', mapId, diff, ranked:false });
        const inf = G1.ms.infect;
        const inft = G1.actors.filter(a => a.team === 1);
        const hums = G1.actors.filter(a => !a.isPlayer && a.team === 0);
        const humanProtectInit = hums.map(a => a.spawnProtect);
        const rs = inft.map(a => ({ hp:a.maxHp, hpCur:a.hp, sp:a._infectSpeed, dmg:a.dmgScale, ba:a.mods && a.mods.bulletArmor, ma:a.mods && a.mods.meleeArmor,
          d:+Math.hypot(a.pos.x - inf.defX, a.pos.z - inf.defZ).toFixed(1), spP:a.spawnProtect, knife:!!(a.wdef && a.wdef.melee) }));
        const allKnife0 = inft.every(a => !!(a.wdef && a.wdef.melee));
        // 模拟至结束或 90 秒
        let steps = 0;
        for (let i = 0; i < 1800; i++) { G1.updateBattle(0.05); steps++; if (G1.subState === 'ended') break; }
        const r = G1._lastResult || G.UI.res || {};
        return { mapId, diff, steps, t:+(steps * 0.05).toFixed(1), sub:G1.subState,
          title:r.title || '', score:r.scoreText || '', conv:inf.converted,
          humans:G1.actors.filter(a => a.alive && a.team === 0).length, infs:G1.actors.filter(a => a.alive && a.team === 1).length,
          rs, allKnife: allKnife0, humanProtectInit: humanProtectInit.slice(), humanProtectMax: Math.max(...humanProtectInit), startH:hums.length + 1, startI:inft.length };
      };
      out.runs = [runOne('warehouse', 1), runOne('city', 2)];
      return out;
    })())`));
    chk(tag + ' 感染模式开局：2 名初始感染者 450 血 / 1.7 倍速 / 1.35 伤害 / 子弹减伤 35% / 近战减伤 70%，持近战武器，出生在防守点外 8~23m 环上（不再从最远端出生）',
      I.runs.every(r => r.startH === 8 && r.startI === 2 && r.allKnife && r.rs.length === 2 && r.rs.every(a => a.hp === 450 && a.hpCur === 450 && a.sp === 1.7 && a.dmg === 1.35 && a.ba === 0.35 && a.ma === 0.7 && a.d >= 8 && a.d <= 23 && a.spP > 0 && a.spP <= 1.6)), I.runs.map(r => ({ rs:r.rs, hp:r.humanProtectMax, sh:r.startH, si:r.startI, ak:r.allKnife })));
    chk(tag + ' 人类 AI 队友开局保护缩短到 0.4 秒（模拟范围内），防止感染者冲到面前时人类仍无敌',
      I.runs.every(r => r.humanProtectMax <= 0.4), I.runs.map(r => r.humanProtectMax));
    chk(tag + ' 感染模式实战模拟（无玩家操作，仓库/城市 2 组）：感染者能成功扩散并获胜，不再是人类一边倒',
      I.runs.every(r => r.sub === 'ended' && r.conv >= 1) && I.runs.some(r => /感染者胜利/.test(r.title)) && I.runs.every(r => !/人类胜利/.test(r.title) || r.conv >= 1),
      I.runs.map(r => ({ map:r.mapId, diff:r.diff, t:r.t, title:r.title, conv:r.conv, humans:r.humans, infs:r.infs, score:r.score })));
    await wait(80);
    await b.shot(DIR + 't200_infect_balance_' + (cfg.m ? 'mb' : 'pc') + '.png');

    chk(tag + ' 全程无脚本错误', b.errors.length === 0, b.errors.slice(0, 4));
  } catch (e) {
    console.log('  EXCEPTION ' + (e.stack || e.message)); fail++; fails.push(tag + ':exception:' + e.message);
  } finally { await b.close(); }
}
await run('桌面', { w: 1280, h: 680, m: false });
await run('手机', { w: 844, h: 390, m: true });
console.log(`\n== 第 155 批结果：${pass}/${fail} ==`);
if (fail) console.log('FAILS:', fails);
process.exit(fail ? 1 : 0);
