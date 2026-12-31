// 第 142 批（v94.48）：① 五连杀 / 七连杀各新增一种特殊武器连杀（重型喷火器 flamer / 天基激光炮 laser）；
// ② 枪械改装界面末尾新增「🛠 连杀技能」分类，玩家可自行启用 / 停用每种连杀技能（按配装组保存，默认全选）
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
let pass = 0, fail = 0;
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info === undefined ? null : info).slice(0, 1500))); if (ok) pass++; else fail++; };

chk('源码：第 142 批连杀表 11 条（新增强型喷火器 5 杀 F2 / 天基激光炮 7 杀 F3）+ 专属音效 / 语音 / 贴图种类 / KMAP 分派',
  /id: 'flamer'[^\n]*kills: 5[^\n]*key: 'F2'/.test(HTML) && /id: 'laser'[^\n]*kills: 7[^\n]*key: 'F3'/.test(HTML) &&
  /F2: \['sentry', 'flamer', 'drones'\], F3: \['heli', 'laser', 'mortar', 'arty', 'airstrike'\]/.test(HTML) &&
  /case 'flamer':/.test(HTML) && /case 'flamerFire':/.test(HTML) && /case 'laser':/.test(HTML) && /case 'laserBeam':/.test(HTML) &&
  /streak_flamer: \{/.test(HTML) && /streak_laser: \{/.test(HTML) &&
  /kind === 'flamer' \|\| kind === 'flamerNozzle' \|\| kind === 'flamerBase'/.test(HTML) && /kind === 'flamerTank'/.test(HTML) &&
  /spawnFlamer\(owner\)/.test(HTML) && /updateFlamers\(dt\)/.test(HTML) && /callLaser\(owner\)/.test(HTML) && /updateLasers\(dt\)/.test(HTML) &&
  /this\.flamers = \[\]; this\.lasers = \[\];/.test(HTML) && /this\.updateFlamers\(dt\);/.test(HTML) && /this\.updateLasers\(dt\);/.test(HTML));
chk('源码：连杀技能选择接入存档规范化 + 解锁过滤 + 枪械改装末尾分类「🛠 连杀技能」',
  /out\.streaks = Array\.isArray\(src\.streaks\) \? _validSk\.filter/.test(HTML) && /G\.equippedStreaks = function/.test(HTML) &&
  /G\.streakSelected = function/.test(HTML) && /if \(_selSk && _selSk\.indexOf\(sk\.id\) < 0\) continue;/.test(HTML) &&
  /data-act="gsSlot" data-val="streaks"/.test(HTML) && /data-act="gsStreakToggle"/.test(HTML) && /act === 'gsStreakToggle'/.test(HTML) && /act === 'gsStreakAll'/.test(HTML) &&
  /GS_SLOTS[\s\S]*?gsSkinTab[\s\S]*?gsStreakTab/.test(HTML));

async function run(tag, cfg) {
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait;
  try {
    await ev(`localStorage.removeItem('cod_op_save_v1');`).catch(() => {});
    await b.nav(url);
    for (let i = 0; i < 300; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    chk(tag + ' 启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

    // ---------- A. 枪械改装「🛠 连杀技能」分类（菜单界面） ----------
    const UI = await ev(`(async()=>{
      const out = {}; const U = G.UI, S = G.S;
      const mb = () => document.getElementById('modalBody');
      const cards = () => [...mb().querySelectorAll('[data-act="gsStreakToggle"]')];
      U.gsSlot = 'optic'; U.openGunsmith('m4a1');
      const tabs = [...mb().querySelectorAll('.catTab[data-act="gsSlot"]')];
      out.tabN = tabs.length; out.lastTab = tabs[tabs.length - 1].dataset.val; out.lastText = tabs[tabs.length - 1].innerText.replace(/\\s+/g, ' ').trim();
      out.idxSkin = tabs.findIndex(x => x.dataset.val === 'skins'); out.idxStreak = tabs.findIndex(x => x.dataset.val === 'streaks');
      tabs[tabs.length - 1].click();
      out.active = U.gsSlot; out.activeTabOn = mb().querySelector('.gsSlotTab.on')?.dataset.val;
      out.cards = cards().map(x => ({ id: x.dataset.val, on: x.classList.contains('on'), txt: x.innerText.replace(/\\s+/g, ' ').trim().slice(0, 70) }));
      out.onN = out.cards.filter(c => c.on).length; out.total = G.STREAKS.length;
      out.flamerTxt = (out.cards.find(c => c.id === 'flamer') || {}).txt || ''; out.laserTxt = (out.cards.find(c => c.id === 'laser') || {}).txt || '';
      // 停用重型喷火器
      mb().querySelector('[data-act="gsStreakToggle"][data-val="flamer"]').click();
      out.afterOff = S.loadout.streaks.slice(); out.afterOffLen = out.afterOff.length; out.afterOffHas = out.afterOff.includes('flamer');
      out.cardOffState = cards().find(c => c.dataset.val === 'flamer').classList.contains('on');
      // 存档已写入（localStorage）
      try { const raw = JSON.parse(localStorage.getItem('cod_op_save_v1') || '{}'); const lo = (raw.loadouts || [])[raw.loadoutIdx || 0] || {}; out.savedHasFlamer = Array.isArray(lo.streaks) && lo.streaks.includes('flamer'); out.savedLen = (lo.streaks || []).length; } catch (e) { out.savedErr = String(e); }
      // 全部启用
      mb().querySelector('[data-act="gsStreakAll"]').click();
      out.allLen = S.loadout.streaks.length; out.allOn = cards().filter(c => c.classList.contains('on')).length;
      // 逐个点掉全部 11 个 → 空选择允许
      for (const id of G.STREAKS.map(s => s.id)) { const el = mb().querySelector('[data-act="gsStreakToggle"][data-val="' + id + '"].on'); if (el) el.click(); }
      out.noneLen = S.loadout.streaks.length; out.noneOn = cards().filter(c => c.classList.contains('on')).length;
      // 全部启用恢复，并在近战武器（knife）下仍保留连杀技能分类
      mb().querySelector('[data-act="gsStreakAll"]').click();
      out.restoredLen = S.loadout.streaks.length;
      U.gsSlot = 'streaks'; U.openGunsmith('knife');
      out.meleeKeep = U.gsSlot === 'streaks'; out.meleeCards = cards().length;
      // 配装组之间独立：切换到第 2 组，停用天基激光炮不影响第 1 组
      U.closeModal();
      const origIdx = S.loadoutIdx || 0;
      S.loadoutIdx = 1; S.loadout = S.loadouts[1];
      out.g2DefaultLen = (S.loadout.streaks || []).length;
      U.gsSlot = 'streaks'; U.openGunsmith('m4a1');
      mb().querySelector('[data-act="gsStreakToggle"][data-val="laser"]').click();
      out.g2After = S.loadout.streaks.slice(); out.g2HasLaser = out.g2After.includes('laser');
      out.g1StillHasLaser = (S.loadouts[origIdx].streaks || []).includes('laser'); out.g1Len = (S.loadouts[origIdx].streaks || []).length;
      // 恢复第 1 组 + 全选并关闭
      S.loadoutIdx = origIdx; S.loadout = S.loadouts[origIdx]; S.loadout.streaks = G.STREAKS.map(s => s.id); G.persist();
      U.closeModal();
      try { U.gsSlot = 'optic'; U.openGunsmith('m4a1'); out.modalOpened = document.getElementById('modal').classList.contains('on'); U.closeModal(); } catch (e) { out.modalErr = String(e); }
      return JSON.parse(JSON.stringify(out));
    })()`);
    chk(tag + ' 改装界面分类最后一个是「🛠 连杀技能」（位于 6 配件 + 蓝绿红技能 + 枪械皮肤之后）',
      UI.tabN === 11 && UI.lastTab === 'streaks' && /连杀技能/.test(UI.lastText) && UI.idxStreak === UI.tabN - 1 && UI.idxSkin === UI.tabN - 2 && UI.active === 'streaks' && UI.activeTabOn === 'streaks', UI);
    chk(tag + ' 点进「连杀技能」列出全部 11 种（含 🔥 重型喷火器 5 连杀 F2 / 🎯 天基激光炮 7 连杀 F3），默认全部选中 ✓',
      UI.total === 11 && UI.cards.length === 11 && UI.onN === 11 && /重型喷火器/.test(UI.flamerTxt) && /5 连杀/.test(UI.flamerTxt) && /F2/.test(UI.flamerTxt) && /天基激光炮/.test(UI.laserTxt) && /7 连杀/.test(UI.laserTxt) && /F3/.test(UI.laserTxt), UI);
    chk(tag + ' 点击卡片可停用 / 重新启用并立即写入存档（localStorage 同步）',
      UI.afterOffLen === 10 && UI.afterOffHas === false && UI.cardOffState === false && UI.savedHasFlamer === false && UI.savedLen === 10 && UI.allLen === 11 && UI.allOn === 11, UI);
    chk(tag + ' 允许全部停用（0 种）与「✓ 全部启用」一键恢复；近战武器界面保留连杀技能分类',
      UI.noneLen === 0 && UI.noneOn === 0 && UI.restoredLen === 11 && UI.meleeKeep === true && UI.meleeCards === 11, UI);
    chk(tag + ' 连杀选择按配装组独立保存（第 2 组停用天基激光炮不影响第 1 组）',
      UI.g2DefaultLen === 11 && UI.g2After.length === 10 && UI.g2HasLaser === false && UI.g1StillHasLaser === true && UI.g1Len === 11, UI);
    await b.shot(DIR + 't188_streak_gunsmith_' + (cfg.m ? 'mb' : 'pc') + '.png');

    // ---------- B. 战斗内：解锁过滤 + 重型喷火器 + 天基激光炮 + F2/F3 释放 ----------
    const R = await ev(`(async()=>{
      const out = {}; const g = G.Game, S = G.S;
      g.startBattle({ mode: 'tdm', mapId: 'train', diff: 0, training: true });
      g.frozenAI = true; g.subState = 'playing'; g.countdown = 0; g.playerLocked = false; g.paused = false;
      await new Promise(r => setTimeout(r, 60));
      const p = g.player; const foe = g.trainAddBot(1);
      const oldS = window.sfx, oldV = G.voiceSay; const rec = []; window.sfx = (n) => rec.push(n); G.voiceSay = () => {};
      const allIds = G.STREAKS.map(s => s.id);
      out.ids = allIds.slice();
      // 1) 默认全选：3/5/7 杀分别解锁 uav+counteruav / sentry+flamer / heli+laser
      S.loadout.streaks = allIds.slice();
      p.streaksReady = []; for (const ks of [3, 5, 7]) { p.streak = ks; g.checkPlayerStreaks(p); } out.readyAll = p.streaksReady.slice();
      // 2) 停用 flamer / laser：达标不再解锁它们
      S.loadout.streaks = allIds.filter(id => id !== 'flamer' && id !== 'laser');
      p.streaksReady = []; for (const ks of [3, 5, 7]) { p.streak = ks; g.checkPlayerStreaks(p); } out.readyNoNew = p.streaksReady.slice();
      // 3) 全部停用：一个都不解锁
      S.loadout.streaks = [];
      p.streaksReady = []; for (const ks of [3, 5, 7]) { p.streak = ks; g.checkPlayerStreaks(p); } out.readyNone = p.streaksReady.length;
      S.loadout.streaks = allIds.slice();
      // 4) 五连杀 重型喷火器：F2 释放 → 生成喷火器 + 专属音效 + 持续灼烧 + 高清贴图 + 到时回收
      p.alive = true; p.hp = 100; p.medT = 0; p.playerLocked = false; g.skillLockUntil = 0; g.globalSkillUntil = 0;
      foe.alive = true; foe.hp = foe.maxHp; foe.spawnProtect = 0; foe.pos.set(p.pos.x + 8, 0, p.pos.z); foe.vx = 0; foe.vz = 0;
      p.streaksReady = ['flamer']; rec.length = 0;
      const K = (code) => window.dispatchEvent(new KeyboardEvent('keydown', { code, key: code, bubbles: true, cancelable: true }));
      K('F2');
      out.flamer = { n: (g.flamers || []).length, ready: p.streaksReady.slice(), sfx: rec.slice(), voice: 'streak_flamer', lock: +(g.skillLockUntil - g.time).toFixed(2) };
      const f0 = g.flamers && g.flamers[0];
      if (f0) {
        let hd = 0; f0.grp.traverse(o => { if (o.isMesh && o.material && o.material.__streakHD) hd++; });
        out.flamer.hd = hd; out.flamer.hasFlame = !!f0.flame && !!f0.flameCore; out.flamer.kind = (f0.tank && false) || true;
      }
      const hp0 = foe.hp;
      for (let i = 0; i < 16; i++) { g.time += 0.05; g.updateFlamers(0.05); }
      out.flamer.dmg = +(hp0 - foe.hp).toFixed(1);
      out.flamer.opacity = g.flamers && g.flamers[0] ? +(g.flamers[0].flame.material.opacity).toFixed(2) : 0;
      out.flamer.rot = g.flamers && g.flamers[0] ? +g.flamers[0].ang.toFixed(2) : 0;
      rec.length = 0; if (g.flamers && g.flamers[0]) { g.flamers[0].t = g.flamers[0].life - 0.01; g.updateFlamers(0.05); }
      out.flamer.after = (g.flamers || []).length;
      // 5) 七连杀 天基激光炮：F3 释放 → 锁定圈 + 光柱命中 + 范围伤害 + 专属音效 + 回收
      foe.alive = true; foe.maxHp = 300; foe.hp = 300; foe.spawnProtect = 0; foe.pos.set(p.pos.x + 8, 0, p.pos.z);
      p.alive = true; p.hp = 100; p.medT = 0; g.time += 6; g.skillLockUntil = 0; g.globalSkillUntil = 0; rec.length = 0; g.lasers = [];
      p.streaksReady = ['laser'];
      K('F3');
      out.laser = { n: (g.lasers || []).length, ready: p.streaksReady.slice(), sfx: rec.slice(), voice: 'streak_laser', lock: +(g.skillLockUntil - g.time).toFixed(2) };
      out.laser.hasRing = !!(g.lasers && g.lasers[0] && g.lasers[0].ring && g.lasers[0].dot);
      const hpL = foe.hp; let beamSeen = false, hitSfx = false;
      for (let i = 0; i < 60; i++) {
        g.time += 0.05; g.updateLasers(0.05);
        if ((g.lasers || []).some(L => L.beam && L.core)) beamSeen = true;
        if (rec.includes('laserBeam')) hitSfx = true;
        if (!(g.lasers || []).length) break;
      }
      out.laser.beamSeen = beamSeen; out.laser.hitSfx = hitSfx; out.laser.dmg = +(hpL - foe.hp).toFixed(1); out.laser.hpAfter = +foe.hp.toFixed(1);
      if (g.lasers && g.lasers.length) { for (const L of g.lasers) { if (L.fired) L.beamT = 0.6; } g.updateLasers(0.05); }
      out.laser.after = (g.lasers || []).length;
      // 6) 无目标时激光炮不消耗库存
      for (const a of g.actors) if (a.isBot && a.alive) { a.alive = false; }
      p.streaksReady = ['laser']; g.time += 6; g.skillLockUntil = 0; g.globalSkillUntil = 0;
      g.useStreak(true, 'F3');
      out.laserNoTarget = { ready: p.streaksReady.slice(), n: (g.lasers || []).length, lock: g.skillLockUntil };
      // 7) 未开枪的 sfx 合成 case 实跑不报错
      out.casesErr = null;
      try { for (const nm of ['flamer', 'flamerFire', 'laser', 'laserBeam']) oldS(nm); } catch (e) { out.casesErr = String(e); }
      window.sfx = oldS; G.voiceSay = oldV;
      return JSON.parse(JSON.stringify(out));
    })()`);
    chk(tag + ' 连杀技能表 11 条，新增 flamer(5杀/F2) 与 laser(7杀/F3) 在表内',
      R.ids.length === 11 && R.ids.includes('flamer') && R.ids.includes('laser') && R.ids.indexOf('flamer') === 9 && R.ids.indexOf('laser') === 10, R.ids);
    chk(tag + ' 解锁过滤：默认全选时 3/5/7 杀解锁 uav+counteruav / sentry+flamer / heli+laser；停用新技能后不再解锁；全部停用则一个都不解锁',
      R.readyAll.join(',') === 'uav,counteruav,sentry,flamer,heli,laser' && R.readyNoNew.join(',') === 'uav,counteruav,sentry,heli' && R.readyNone === 0, { all: R.readyAll, noNew: R.readyNoNew, none: R.readyNone });
    chk(tag + ' 五连杀·重型喷火器（F2）：部署 1 座喷火器、消耗库存、5 秒冷却、专属音效 flamer、高清贴图材质 + 火舌锥体',
      R.flamer.n === 1 && R.flamer.ready.length === 0 && R.flamer.sfx.includes('flamer') && Math.abs(R.flamer.lock - 5) < 0.1 && R.flamer.hd >= 4 && R.flamer.hasFlame === true, R.flamer);
    chk(tag + ' 重型喷火器自动转向敌人持续灼烧（0.8 秒内造成伤害 + 火舌可见），到时自动回收',
      R.flamer.dmg > 10 && R.flamer.opacity > 0.1 && R.flamer.after === 0, R.flamer);
    chk(tag + ' 七连杀·天基激光炮（F3）：锁定 1 个目标生成锁定圈、消耗库存、5 秒冷却、专属音效 laser',
      R.laser.n === 1 && R.laser.ready.length === 0 && R.laser.sfx.includes('laser') && Math.abs(R.laser.lock - 5) < 0.1 && R.laser.hasRing === true, R.laser);
    chk(tag + ' 天基激光炮降下光柱命中目标造成范围爆炸伤害（原型 115，受目标减伤影响仍 ≥60），专属命中音 laserBeam，光束消散后自动回收',
      R.laser.beamSeen === true && R.laser.hitSfx === true && R.laser.dmg >= 60 && R.laser.hpAfter < 300 && R.laser.after === 0, R.laser);
    chk(tag + ' 无敌人目标时天基激光炮不消耗库存并返还冷却；4 个新音效 case 实跑无报错',
      R.laserNoTarget.ready.length === 1 && R.laserNoTarget.n === 0 && R.laserNoTarget.lock === 0 && !R.casesErr, { nt: R.laserNoTarget, err: R.casesErr });
    chk(tag + ' 全程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } finally { await b.close(); }
}
await run('桌面', { w: 1280, h: 680, m: false });
await run('手机', { w: 844, h: 390, m: true });
console.log(`\n== 第 142 批结果：${pass}/${fail} ==`);
process.exit(fail ? 1 : 0);
