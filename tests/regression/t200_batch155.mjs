// 第 155 批（v94.61）：① 连杀技能按连杀数分类，每一类只能选择 1 种（同类互斥替换、按配装组保存、旧存档自动归并）；
// ② （第 180 批删除感染模式，本测试保留连杀技能单选与战斗内解锁校验，并校验感染代码/文案已移除）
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
chk('源码：感染模式已彻底删除（无感染平衡/转化/横幅/结算文案残留，MODES 无 infect）',
  !/_infectSpeed|_infectConvert|updateInfect\(dt\)|mode === 'infect'/.test(HTML)
  && !/感染模式|感染者|初始感染者|感染扩散|人类全员被感染/.test(HTML));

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
