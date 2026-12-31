// 第 59 批验收：枪械改装 360° 模型预览 / 无上限聊天词库 / 450 把新枪 / 10 投掷物 / 10 被动 / 60 改装件 / 250 角色 / 生存模式全面重构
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

const p = await launch({ width: 1280, height: 768 });
try {
  await p.ev(`localStorage.removeItem('cod_op_save_v1')`).catch(() => {});
  await p.nav(url);
  for (let i = 0; i < 150; i++) { if (await p.ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await p.wait(100); }
  chk('启动无脚本错误', p.errors.length === 0, p.errors.slice(0, 3));

  // ---------- 1. 数据大扩充 ----------
  const d = J(await p.ev(`JSON.stringify((()=>{
    const new59 = G.WEAPONS.filter(w => w.id.indexOf('w59_') === 0);
    const by = {}; new59.forEach(w => by[w.cls] = (by[w.cls] || 0) + 1);
    const tags = {}; G.OUTFITS.forEach(o => { const t = o.tag || '经典'; tags[t] = (tags[t] || 0) + 1; });
    const newOut = G.OUTFITS.filter((o, i) => i >= 136 && ['经典','战术','战地','使命','其它'].indexOf(o.tag || '经典') >= 0);
    const nTags = {}; newOut.forEach(o => { const t = o.tag || '经典'; nTags[t] = (nTags[t] || 0) + 1; });
    const slots = {}; const newAtts = [];
    for (const id in G.GS_ATTS) { if (/^(m59_|b59_|g59_|mg59_|s59_)/.test(id)) { newAtts.push(id); const sl = G.GS_ATTS[id].slot; slots[sl] = (slots[sl] || 0) + 1; } }
    const newOpt = G.OPTIC_IDS.filter(id => id.indexOf('o59_') === 0);
    const newPerks = G.PERKS.filter(x => ['bastion','plates','stabilizer','sleight','supply','vengeance','demolitionist','hardbody','vitality','killerTempo'].indexOf(x.id) >= 0);
    const newLeth = G.LETHALS.filter(x => ['sunfire','thunder','inferno','frost','oxalic','bomblets','gravity','gauss','tremor','fusion'].indexOf(x.id) >= 0);
    return { total: G.WEAPONS.length, newN: new59.length, by, newOutN: newOut.length, nTags, totalOut: G.OUTFITS.length,
      newAtts: newAtts.length, slots, newOpt: newOpt.length, newPerks: newPerks.length, newLeth: newLeth.length,
      badW: new59.filter(w => !w.id || !w.name || !w.dmg || !w.rpm || w.unlock !== 1).length,
      badO: newOut.filter(o => !o.name || !o.sex || !o.accent).length,
      badA: newAtts.filter(id => { const a = G.GS_ATTS[id]; return !a.name || !a.slot || !a.fx; }).length,
      newOptAll: G.OPTIC_IDS.length, perkAll: G.PERKS.length, lethalAll: G.LETHALS.length };
  })())`));
  chk('第 59 批新增武器经第 62 批同名去重后保留 110 把（9 大枪系齐全、全部可用）', d.newN === 110 && Object.keys(d.by).length === 9 && Object.values(d.by).every(n => n >= 5) && d.badW === 0, d);
  chk('新增 10 个瞄准镜（第 151 批再加夜视仪，总 26 个）', d.newOpt === 10 && d.newOptAll === 26, d);
  chk('新增 5 类配件各 10 个（共 50 个 + 10 瞄具 = 60 改装件）', d.newAtts === 50 && Object.keys(d.slots).length === 5 && Object.values(d.slots).every(n => n === 10) && d.badA === 0, d);
  chk('新增 10 个致命投掷物（总 28 个）', d.newLeth === 10 && d.lethalAll === 28, d);
  chk('新增 10 个被动技能（总 28 个）', d.newPerks === 10 && d.perkAll === 28, d);
  chk('新增 250 名男女角色（5 类各 50，总 386 名）', d.newOutN === 250 && Object.keys(d.nTags).length === 5 && Object.values(d.nTags).every(n => n === 50) && d.totalOut === 386 && d.badO === 0, d);

  // ---------- 2. 聊天词库无上限不重复 ----------
  const chat = J(await p.ev(`JSON.stringify((()=>{
    if (G.resetChatBag) G.resetChatBag(); G._chatUsed = new Set();
    const kinds = ['replyAlly','replyEnemy','push','niceTry','tauntPlayer','team','askCover','teamTalk','mode:sd','kill','cheer','funny','supply','arty','heli'];
    const langs = ['zh','py','en','es','ja','ru'], seen = new Set(); let dup = 0, nul = 0;
    for (let i = 0; i < 6000; i++) { const k = kinds[i % kinds.length], lg = langs[i % langs.length]; const t = G.botLine(k, lg); if (!t) nul++; else { const key = lg + '|' + t; if (seen.has(key)) dup++; seen.add(key); } }
    // 再验证纯中文连续生成 300 条也唯一
    const z = new Set(); let zd = 0; for (let i = 0; i < 300; i++) { const t = G.botLine('replyAlly', 'zh'); if (z.has(t)) zd++; z.add(t); }
    return { nul, dup, uniq: seen.size, zd, zuniq: z.size, modeChat: !!MODE_CHAT.tdm, hasGen: !!CHAT_GEN };
  })())`));
  chk('聊天组合词库覆盖全部语境（缺失语境不再返回 null）', chat.nul === 0 && chat.hasGen && chat.modeChat, chat);
  chk('6000 条多语言聊天全局零重复', chat.dup === 0 && chat.uniq === 6000, chat);
  chk('同语境中文连续 300 条零重复', chat.zd === 0 && chat.zuniq === 300, chat);

  // ---------- 3. 模型 / 配件 / 瞄具构建 ----------
  const mdl = J(await p.ev(`JSON.stringify((()=>{
    const optErrs = [], attErrs = [], gunErrs = [], ids = ['w59_ar01','w59_ar47','w59_smg47','w59_sg01','w59_sr07','w59_dmr46','w59_lmg47','w59_rl47','w59_pistol02','w59_melee01'];
    for (const gid of ids) { try { const m = G.buildGun(gid, null, G.rollOptic(gid), []); if (!m) gunErrs.push(gid); } catch (e) { gunErrs.push(gid + ':' + e); } }
    const guns = ['w59_ar01','w59_sg01','w59_sr07','w59_rl47','w59_dmr46','w59_pistol02'];
    for (const gid of guns) for (const oid of G.OPTIC_IDS) { try { const m = G.buildGun(gid, null, oid, []); if (!m) optErrs.push(gid + ':' + oid); } catch (e) { optErrs.push(gid + ':' + oid + ':' + e); } }
    for (const aid in G.GS_ATTS) { if (!/^(m59_|b59_|g59_|mg59_|s59_)/.test(aid)) continue; try { const m = G.buildGun('w59_ar01', null, 'o59_4xhd', [aid]); if (!m) attErrs.push(aid); } catch (e) { attErrs.push(aid + ':' + e); } }
    const rollBad = G.WEAPONS.filter(w => !w.melee).slice(0, 160).filter(w => { const o = G.rollOptic(w.id); return !G.OPTICS[o]; }).length;
    return { gunErrs: gunErrs.slice(0, 4), optErrs: optErrs.slice(0, 4), attErrs: attErrs.slice(0, 4), rollBad };
  })())`));
  chk('新增 9 大枪系模型全部可构建 + 随机瞄具有效', mdl.gunErrs.length === 0 && mdl.rollBad === 0, mdl);
  chk('全部 26 种瞄具 × 代表枪械模型构建无异常', mdl.optErrs.length === 0, mdl);
  chk('全部新增 50 个改装配件模型构建无异常', mdl.attErrs.length === 0, mdl);

  // ---------- 4. 枪械改装 360° 预览（第 91 批：已移除选择枪械，固定当前主武器） ----------
  await p.ev(`(()=>{ G.S.loadout.primary='w59_ar01'; G.UI.gsSlot='optic'; G.UI.openGunsmith(); })()`);
  await p.wait(650);
  const pv1 = J(await p.ev(`JSON.stringify((()=>{ const pv = G.UI._gsPv, cv = document.getElementById('gsPv'); const mb=document.getElementById('modalBody'); return { modal: document.getElementById('modal').classList.contains('on'), hasPv: !!pv, canvas: !!cv && cv.width === 640 && cv.height === 340, calls: pv && pv.renderer ? pv.renderer.info.render.calls : 0, yaw: pv ? pv.yaw : null, auto: pv ? pv.auto : null, tip: !!document.querySelector('#gsPvWrap .gsPvTip'), gunName: mb ? mb.innerText.indexOf('W59')>=0 || mb.innerText.indexOf('w59')>=0 || mb.innerText.indexOf('雷霆')>=0 : false, slotTabs: mb ? mb.querySelectorAll('[data-act="gsSlot"]').length : 0, pickBtns: mb ? mb.querySelectorAll('[data-act="gsPick"]').length : 0, gunBtns: mb ? mb.querySelectorAll('[data-act="gsGun"],.gsGunBtn,.gsCat').length : -1 }; })())`));
  chk('枪械改装弹窗出现 360° 模型预览画布并持续渲染', pv1.modal && pv1.hasPv && pv1.canvas && pv1.calls > 0 && pv1.tip, pv1);
  chk('第 91/111/142 批改版：选择枪械板块已移除，左栏为 11 分类标签（六类配件+三色技能+皮肤+连杀技能）+ 下方选项列表（当前主武器 w59_ar01）', pv1.slotTabs === 11 && pv1.pickBtns >= 5 && pv1.gunBtns === 0, pv1);
  await p.ev(`(()=>{ const b = document.querySelector('.gsPvOps button[data-val="45"]'); if (b) b.click(); })()`);
  await p.wait(160);
  const pv2 = J(await p.ev(`JSON.stringify((()=>{ const pv = G.UI._gsPv; return { yaw: pv ? pv.yaw : null, auto: pv ? pv.auto : null }; })())`));
  chk('预览支持按钮旋转 360°（+45° 且暂停自动旋转）', pv2.yaw != null && Math.abs(pv2.yaw - pv1.yaw - Math.PI / 4) < 0.25 && pv2.auto === false, { pv1, pv2 });
  await p.ev(`(()=>{ const cv = document.getElementById('gsPv'), r = cv.getBoundingClientRect(); const mk = (t, x) => cv.dispatchEvent(new PointerEvent(t, { clientX: x, clientY: r.top + 80, pointerId: 1, bubbles: true })); mk('pointerdown', r.left + 100); mk('pointermove', r.left + 180); mk('pointerup', r.left + 180); })()`);
  await p.wait(120);
  const pv3 = J(await p.ev(`JSON.stringify((()=>{ const pv = G.UI._gsPv; return { yaw: pv ? pv.yaw : null, auto: pv ? pv.auto : null }; })())`));
  chk('预览支持鼠标 / 手指拖动旋转 360°', pv3.yaw != null && pv3.yaw > pv2.yaw + 0.5, { pv2, pv3 });
  await p.ev(`(()=>{ const b = document.querySelector('.gsPvOps button[data-act="gsSpinReset"]'); if (b) b.click(); })()`);
  await p.wait(120);
  const pv4 = J(await p.ev(`JSON.stringify((()=>{ const pv = G.UI._gsPv; return { yaw: pv ? pv.yaw : null, auto: pv ? pv.auto : null }; })())`));
  chk('预览「归位」恢复初始角度并重新自动 360° 旋转', pv4.auto === true && pv4.yaw != null && Math.abs(pv4.yaw - 0.55) < 0.1, pv4);
  await p.ev(`G.UI.closeModal()`); await p.wait(150);
  const pv5 = J(await p.ev(`JSON.stringify({ pvNull: G.UI._gsPv === null, modal: document.getElementById('modal').classList.contains('on') })`));
  chk('关闭弹窗释放预览渲染器与动画循环', pv5.pvNull && !pv5.modal, pv5);
  // 切换配件后预览重建
  await p.ev(`(()=>{ G.UI.gsSlot='muzzle'; G.UI.openGunsmith(); const b=document.querySelector('#modalBody [data-act="gsPick"][data-slot="muzzle"]'); if(b) b.click(); })()`); await p.wait(400);
  const sw = J(await p.ev(`JSON.stringify((()=>{ const btn = document.querySelector('.gsPvOps button[data-val="-45"]'); if (btn) btn.click(); return { hasPv: !!G.UI._gsPv, slot: G.UI.gsSlot, gun: G.UI.gsWid }; })())`));
  chk('重新打开枪械改装并在同一枪口列表点选配件后预览正常重建', sw.hasPv && sw.gun === 'w59_ar01' && sw.slot === 'muzzle', sw);
  await p.ev(`G.UI.closeModal()`);

  // ---------- 5. 大厅弹窗性能（分批渲染） ----------
  await p.ev(`G.UI.loadoutCat='突击步枪'; G.UI.openLoadout();`); await p.wait(150);
  const lo = J(await p.ev(`JSON.stringify({ cards: document.querySelectorAll('#modalBody .wcard').length, perks: document.querySelectorAll('#modalBody .chip[data-act="pickPerk"]').length, lethals: document.querySelectorAll('#modalBody .chip[data-act="pickLethal"]').length })`));
  chk('背包按默认组「突击步枪」分类渲染（不再有「全部」，≤200 张武器卡）并显示全部 28 个被动 / 28 个投掷物', lo.cards > 0 && lo.cards <= 200 && lo.perks === 28 && lo.lethals === 28, lo);
  await p.ev(`G.UI.closeModal()`); await p.wait(100);
  await p.ev(`G.UI.charTag='全部'; G.UI._charTagCur=null; G.UI.openChar();`); await p.wait(280);
  const ch = J(await p.ev(`JSON.stringify({ cards: document.querySelectorAll('#modalBody .outCard').length, more: !!document.querySelector('[data-act="charMore"]'), tabs: Array.from(document.querySelectorAll('#modalBody .catTab')).map(x => x.getAttribute('data-val')) })`));
  chk('角色「全部」分批渲染（≤120 张 + 更多按钮）并包含 5 大新分类标签', ch.cards <= 120 && ch.more && ['经典','战术','战地','使命','其它'].every(t => ch.tabs.indexOf(t) >= 0), ch);
  await p.ev(`G.UI.closeModal()`); await p.wait(100);

  // ---------- 6. 生存模式重构 ----------
  await p.ev(`G.S.settings.thirdPerson=false; G.S.settings.smart=false; G.S.settings.autoBattle=false; G.S.settings.autoPath=false; G.S.settings.smartADS=false; G.S.settings.smartFire=false; G.Game.startBattle({mode:'surv',mapId:'desert',diff:1,ranked:false});`);
  for (let i = 0; i < 150; i++) { if (await p.ev("G.Game.subState==='playing' && G.Game.ms.wave>=1 && G.Game.ms.waveBots.length>0")) break; await p.wait(100); }
  const sv = J(await p.ev(`JSON.stringify((()=>{
    const g = G.Game, ms = g.ms, a = g.survAlly, p = g.player;
    return { actors: g.actors.length, hasAlly: !!a, allyTeam: a ? a.team : -1, allyFlag: !!(a && a.isSurvAlly), allyAlive: a ? a.alive : false,
      allyOutfit: a ? a.outfit : -1, allySkin: a ? a.skin : 'x', allyPerks: a ? a.perks.length : 0, allyHex: a ? (a.hexStacks ? Object.keys(a.hexStacks).length : -1) : -2, allySkill: !!(a && a.botSkills && (a.botSkills.skillB || a.botSkills.skillG || a.botSkills.skillR)),
      allyNear: a ? Math.hypot(a.pos.x - p.pos.x, a.pos.z - p.pos.z) : 999, lives: ms.survLives, allyLives: ms.allyLives, sub: g.subState, obj: g.getHudScore ? g.getHudScore().obj : '' };
  })())`));
  chk('生存模式开局：玩家 + 1 名智能队友（随机角色 / 随机枪皮肤 / 4 被动 / 随机技能、无海克斯）', sv.actors >= 2 && sv.hasAlly && sv.allyTeam === 0 && sv.allyFlag && sv.allyAlive && sv.allySkin && sv.allyPerks === 4 && sv.allyHex === -1 && sv.allySkill, sv);
  chk('玩家与智能队友各 5 次复活机会 + 战况栏提示', sv.lives === 5 && sv.allyLives === 5 && sv.obj.indexOf('复活 5/5') >= 0 && sv.obj.indexOf('队友 5/5') >= 0, sv);

  const wv = J(await p.ev(`JSON.stringify((()=>{
    const g = G.Game, ms = g.ms; g.paused = true; g.frozenAI = true; const res = [];
    for (const w of [1, 5, 10]) { ms.wave = w; g.spawnWaveBot(); const b = g.actors[g.actors.length - 1]; const fz = b.perks ? b.perks.length : 0; res.push({ w, hp: b.maxHp, dmg: b.dmgScale, rate: b.rateScale, outfit: b.outfit, skin: b.skin, card: b.card, nade: b.nadeSkill, tac: b.tacSkill, streaks: b.botStreaks.length, hex: Object.keys(b.hexStacks || {}).length, team: b.team }); }
    return res;
  })())`));
  chk('波次敌人：默认角色 / 默认枪皮肤 / 无技能 / 无海克斯 / 无连杀', wv.every(x => x.outfit === 0 && x.skin === null && x.nade === false && x.tac === false && x.streaks === 0 && x.hex === 0 && x.team === 1), wv);
  chk('波次成长：第 5 / 10 波生命、伤害递增，射速倍率递减（更快开火）', wv[0].hp === 100 && wv[1].hp > wv[0].hp && wv[2].hp > wv[1].hp && wv[2].dmg > wv[1].dmg && wv[2].rate < wv[1].rate && wv[1].rate < wv[0].rate, wv);

  // 清空本波 → 投放 4 个补给箱
  const sup = J(await p.ev(`JSON.stringify((()=>{
    const g = G.Game, ms = g.ms; g.paused = true; g.frozenAI = true;
    // 第 60 批：生存模式改为随机总波数（6~10）并最终波通关，这里用非最终波测试波间整备与补给投放
    ms.wave = Math.min(4, Math.max(1, (ms.survTotal || 8) - 1));
    g.supplyDrops = []; ms.pending = 0; ms.waveBots.forEach(b => { b.alive = false; b.hp = 0; }); ms.phase = 'live';
    g.updateMode(0.016);
    return { phase: ms.phase, interT: ms.interT, n: g.supplyDrops.length, types: g.supplyDrops.map(d => d.type), lives: g.supplyDrops.map(d => d.life), waveBumped: g.pMatch.waves };
  })())`));
  chk('每波肃清投放 2 个武器箱 + 2 个补给箱，倒计时 24 秒', sup.phase === 'inter' && sup.n === 4 && sup.types.filter(t => t === 'weapon').length === 2 && sup.types.filter(t => t === 'supply').length === 2 && sup.lives.every(x => x === 24) && sup.waveBumped >= 1, sup);

  const pick = J(await p.ev(`JSON.stringify((()=>{
    const g = G.Game, p = g.player, a = g.survAlly;
    // 玩家拾取补给箱
    g.supplyDrops = []; const s1 = g._spawnSupplyDrop('supply', 5, 5, null); p.pos.x = 5; p.pos.z = 5; p.hp = 20; p.medUses = 0; p.medMax = 3;
    g.updateSupplyDrops(0.02); const supP = { hp: p.hp, med: p.medUses, n: g.supplyDrops.length };
    // 玩家拾取武器箱（替换较弱槽位）
    const w1 = g._spawnSupplyDrop('weapon', 8, 8, 'w59_ar01'); p.pos.x = 8; p.pos.z = 8; g.updateSupplyDrops(0.02);
    const gunP = { s0: p.defForSlot(0).id, s1: p.defForSlot(1).id, picked: !!(p.pickedSlots && (p.pickedSlots[0] || p.pickedSlots[1])) };
    // 队友拾取武器箱
    g.supplyDrops = []; a.alive = true; a.pos.set(12, 0, 12); const aw = g._spawnSupplyDrop('weapon', 12, 12, 'w59_ar06'); const aw0 = a.weapon; g.updateSupplyDrops(0.02);
    const gunA = { before: aw0, after: a.weapon, picked: !!a._pickedWeapon };
    // 过期消失
    const ex = g._spawnSupplyDrop('supply', 20, 20, null); ex.t = 99; g.updateSupplyDrops(0.02); const expired = g.supplyDrops.indexOf(ex) < 0;
    return { supP, gunP, gunA, expired };
  })())`));
  chk('玩家拾取补给箱：生命 +65 / 医疗针 +1 / 弹药补满并移除', pick.supP.hp === 85 && pick.supP.med === 1 && pick.supP.n === 0, pick);
  chk('玩家与智能队友均可拾取武器箱更换武器', (pick.gunP.s0 === 'w59_ar01' || pick.gunP.s1 === 'w59_ar01') && pick.gunP.picked && pick.gunA.after === 'w59_ar06' && pick.gunA.picked, pick);
  chk('补给箱倒计时结束自动消失', pick.expired === true, pick);

  // 新投掷物实战
  const leth = J(await p.ev(`JSON.stringify((()=>{
    const g = G.Game, p = g.player; g.actors.filter(a => a.team === 1).forEach(a => { a.alive = false; });
    const ids = ['sunfire','thunder','inferno','frost','oxalic','bomblets','gravity','gauss','tremor','fusion'], res = [];
    for (const id of ids) {
      const b = new Actor(g, { name: 'T', team: 1, weapon: 'm4a1', skin: null, outfit: 0 }); b.alive = true; b.hp = 100; b.maxHp = 100; b.spawnProtect = 0; b.pos.set(p.pos.x + 2.2, 0, p.pos.z); g.actors.push(b);
      const fz0 = g.fxZones.length, cb0 = g.clusterBombs.length; let err = null;
      try { g[id + 'At'](p.pos.x + 2.2, p.pos.z, p); } catch (e) { err = String(e); }
      const fxNow = { zones: g.fxZones.length - fz0, cb: g.clusterBombs.length - cb0 };
      for (let i = 0; i < 12; i++) g.updateWorldFx(0.25);
      res.push({ id, err, hp: Math.round(b.hp), alive: b.alive, zones: fxNow.zones, cb: fxNow.cb });
      b.alive = false;
    }
    return res;
  })())`));
  chk('10 种新致命投掷物全部可引爆并产生伤害 / 区域特效（零报错）', leth.every(x => !x.err) && leth.every(x => x.zones > 0 || x.cb > 0) && leth.filter(x => x.hp < 100 || !x.alive).length >= 8, leth);

  // 智能队友技能 / 海克斯允许，敌人禁用
  const sk = J(await p.ev(`JSON.stringify((()=>{
    const g = G.Game, p = g.player, a = g.survAlly; g.paused = true; g.frozenAI = true; g.time = 100; g.globalSkillUntil = 0; p.alive = true; p.hp = p.maxHp;
    a.alive = true; a.hp = a.maxHp; a.streakCd = 0; a.lethalCd = 10; a.botStreaks = ['arty']; a.blindT = 0;
    const tgt = new Actor(g, { name: 'T', team: 1, weapon: 'm4a1', skin: null, outfit: 0 }); tgt.alive = true; tgt.hp = 100; tgt.maxHp = 100; tgt.spawnProtect = 0; tgt.pos.set(p.pos.x + 8, 0, p.pos.z); g.actors.push(tgt);
    const art0 = g.artillery.length;
    a.updateBotSkills(0.1, true, p); const ally = { streaks: a.botStreaks.length, artGrew: g.artillery.length > art0, cdMoved: a.lethalCd < 10 };
    const hexBefore = Object.keys(a.hexStacks || {}).length; a.updateBotSkills(0.1, true, p); const hexGrew = a.hexStacks ? Object.keys(a.hexStacks).length > hexBefore : false;
    let e = tgt;
    e.alive = true; e.botStreaks = ['arty']; e.lethalCd = 10; e.blindT = 0; const art1 = g.artillery.length; e.updateBotSkills(0.1, true, p);
    const foe = { streaks: e.botStreaks.length, artSame: g.artillery.length === art1, cdSame: e.lethalCd === 10 };
    return { ally, hexGrew, foe, hasSkill: !!(a.botSkills && (a.botSkills.skillB || a.botSkills.skillG || a.botSkills.skillR)) };
  })())`));
  chk('智能队友可用连杀 / 投掷物，敌人被禁用；海克斯已删除（队友保留随机枪械技能）', sk.ally.streaks === 0 && sk.ally.artGrew && sk.ally.cdMoved && !sk.hexGrew && sk.hasSkill && sk.foe.streaks === 0 && sk.foe.artSame && sk.foe.cdSame, sk);

  // 玩家 5 次复活 + 第 6 次结算
  const rev = J(await p.ev(`JSON.stringify((()=>{
    const g = G.Game, ms = g.ms; g.paused = false; g.frozenAI = false; ms.waveBots.forEach(b => { if (b.waveMob) b.alive = false; }); ms.pending = 0; ms.survLives = 5; const seq = [];
    for (let k = 0; k < 6; k++) {
      g.subState = 'playing'; g.playerLocked = false; g.player.alive = true; g.player.hp = 100;
      g.startKillcam(null, { weapon: 'ak47' }); g.killcam.t = 9; g.updateKillcam(0.02);
      seq.push({ k, sub: g.subState, lives: ms.survLives, state: g.state });
      if (g.subState === 'respawning') g.doRespawn();
      if (g.state === 'results' || g.subState === 'ended') break;
    }
    return seq;
  })())`));
  chk('玩家 5 次阵亡均触发复活提示并倒计时复活，第 6 次才结算', rev.length === 6 && rev.slice(0, 5).every((x, i) => x.sub === 'respawning' && x.lives === 4 - i && x.state === 'battle') && rev[5].sub === 'ended' && rev[5].state === 'results', rev);

  // 队友 5 次复活 + 第 6 次无法再部署
  await p.ev(`G.Game.startBattle({mode:'surv',mapId:'desert',diff:1,ranked:false});`);
  for (let i = 0; i < 150; i++) { if (await p.ev("G.Game.subState==='playing'")) break; await p.wait(100); }
  const arev = J(await p.ev(`JSON.stringify((()=>{
    const g = G.Game, ms = g.ms, a = g.survAlly; g.paused = true; g.frozenAI = true; const res = [];
    ms.allyLives = 5;
    for (let k = 0; k < 6; k++) { a.alive = false; a.hp = 0; a.respawnT = 0; a._survNoMore = false; g.updateRespawns(2.5); g.updateRespawns(2.0); res.push({ k, alive: a.alive, lives: ms.allyLives, noMore: !!a._survNoMore, prot: a.alive ? a.spawnProtect : 0 }); }
    return res;
  })())`));
  chk('智能队友 5 次 4 秒倒计时复活（带 3 秒保护），第 6 次提示用尽无法再部署', arev.slice(0, 5).every((x, i) => x.alive && x.lives === 4 - i && !x.noMore && x.prot >= 3) && arev[5].alive === false && arev[5].noMore && arev[5].lives === 0, arev);

  // 玩家新被动：壁垒 +20 生命 / 补给弹匣 +10% 备弹 +30% / 活力回复
  await p.ev(`G.Game.startBattle({mode:'tdm',mapId:'desert',diff:1,ranked:false});`);
  for (let i = 0; i < 150; i++) { if (await p.ev("G.Game.subState==='playing'")) break; await p.wait(100); }
  const pk = J(await p.ev(`JSON.stringify((()=>{
    const g = G.Game, p = g.player; g.paused = true; g.frozenAI = true;
    p.perks = ['bastion', 'supply']; p.maxHp = 100; p.hp = 100; p.mods = G.baseMods(); p.recalcMods();
    p.respawnFull(p.pos.x, p.pos.z, 0); p.recalcMods();
    const a = { maxHp: p.maxHp, mag: p.slotW[0].mag, baseMag: WMAP[p.slots[0]].mag, res: p.slotStates[0].res, baseRes: WMAP[p.slots[0]].res, ammoMul: p.mods.ammo };
    p.perks = ['vitality']; p.lastDamageT = -99; p.hp = 40; p.regen(0.1); const vit = p.hp - 40;
    p.perks = ['vitality']; p.lastDamageT = g.time; p.hp = 40; p.regen(0.1); const blocked = p.hp - 40;
    return { a, vit, blocked };
  })())`));
  chk('新被动玩家生效：生命固定 100（壁垒不再加血）/ 补给弹匣 +10% / 活力脱战回血', pk.a.maxHp === 100 && pk.a.mag === Math.round(pk.a.baseMag * 1.1) && pk.a.res === Math.round(pk.a.baseRes * 1.3) && pk.vit > 0.9 && pk.blocked === 0, pk);

  chk('全程无 JS 脚本错误', p.errors.length === 0, p.errors.slice(0, 5));
  console.log(`\nSUMMARY pass=${pass} fail=${fail} fails=${JSON.stringify(fails)}`);
} catch (e) {
  console.log('TEST ERROR', e); console.log('errors:', p.errors.slice(0, 5));
  console.log(`\nSUMMARY pass=${pass} fail=${fail + 1} fails=${JSON.stringify(fails.concat(['EXCEPTION']))}`);
} finally { await p.close(); }
