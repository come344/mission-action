// 第 87 批验收：
// ① 角色背心 / 背包方向修正：前胸挂板与弹匣袋在模型正面（-Z）、战术背包在背后（+Z）；重型突击背心肩轭与护领下压/后移，面部区域没有任何背心顶点遮挡（自动化顶点扫描）；
// ② 注射器：玩家 / 人机打针不再播放任何音效与人声（sfx('med') / voiceSay 'med' 全部移除）；第一人称左臂上臂删除白色圆贴与红色加号（仅保留针眼红点），回血与 3 次次数逻辑不变；
// ③ 新增模式「近战对决」(melee)：4v4 纯近战、全模式统一规则（仅近战随机武器、无枪械/投掷物/技能/海克斯/被动养成、100 血），玩家与人机每局/每次复活随机近战武器，击杀计分 / HUD / 排位池 / 大厅模式格全部接入。
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const __HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__HERE, '../..');
const FILE = path.join(ROOT, '使命行动.html');
const DIR = path.join(ROOT, 'tests', 'screenshots') + path.sep;
const url = pathToFileURL(FILE).href;
const HTML = fs.readFileSync(FILE, 'utf8');
let pass = 0, fail = 0; const fails = [];
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info))); if (ok) pass++; else { fail++; fails.push(n); } };
const J = s => JSON.parse(s);

// ---------- 静态源码检查（两套模型都改到） ----------
chk('源码：近战对决已注册进 MODES / MODE_WEAPON.melee / NO_SKILL_MODES', /id: 'melee', name: '近战对决'/.test(HTML) && /melee: WEAPONS\.filter\(w => w\.melee\)/.test(HTML) && /NO_SKILL_MODES = \[[^\]]*'melee'[^\]]*\]/.test(HTML));
chk('源码：高模背心前沿 = -Z / 背包背后 = +Z，重型背心改用下压肩轭(1.505)+后颈护领，不再有 1.6 高整片领板', /前 = -Z/.test(HTML) && /战术背包（背后 \+Z）/.test(HTML) && /0\.5 \* s, 0\.07, 0\.25, strapM, 0, 1\.505, 0\.0/.test(HTML) && /后颈护领/.test(HTML) && !/0\.44, 0\.1, 0\.32, strapM, 0, 1\.6, 0\.0/.test(HTML));
chk('源码：低模骨架同步（前板 -0.17 / 背包 +0.22~+0.26 / 重甲肩轭 0.065 高压到 1.51）', /box\(root, 0\.5 \* s, 0\.065, 0\.26, mGear, 0, 1\.51, 0\)/.test(HTML) && /0\.46 \* s, 0\.28, 0\.07, mGear, 0, 1\.32, -0\.17/.test(HTML) && /0\.28 \* s, 0\.32, 0\.12, mPack, 0, 1\.36, 0\.22/.test(HTML));
chk('源码：sfx(\'med\') 与 voiceSay(..., \'med\') 调用全部删除；白色圆贴 padM 与红十字 crH/crV 已删除', !/sfx\('med'/.test(HTML) && !/voiceSay\([^)]*'med'/.test(HTML) && !/padM/.test(HTML) && !/const crH|const crV/.test(HTML) && /第 87 批：去掉注射器使用音效与人声/.test(HTML));

for (const cfg of [{ w: 1280, h: 680, m: false, tag: '桌面' }, { w: 844, h: 390, m: true, tag: '手机' }]) {
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait, tag = cfg.tag;
  try {
    await b.nav(url);
    for (let i = 0; i < 240; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    chk(tag + ' 启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

    // ---------- ① 角色背心 / 背包：三维顶点扫描 ----------
    const gear = J(await ev(`JSON.stringify((()=>{
      const g = G.Game; const seenV = {}, seenP = {}; const per = []; let bad = [];
      for (let seed = 1; seed <= 48; seed++) {
        const of = 1 + (seed % 5), gender = (seed % 2) ? 'male' : 'female';
        const grp = G.buildOperator({ gender, outfit: of, weapon: 'm4a1', seed });
        const ge = grp.userData.gear; seenV[ge.vest] = (seenV[ge.vest] || 0) + 1; seenP[ge.pack] = (seenP[ge.pack] || 0) + 1;
        if (per.length >= 7) { continue; }
        // 找到覆盖 vest 0/1/2 与 pack 0/1/2/3 的样本
        per.push({ grp, ge, seed });
      }
      // 选样：每个背心款一个 + 每个背包款一个
      const pick = []; const haveV = {}, haveP = {};
      for (const it of per) { if (!haveV[it.ge.vest]) { haveV[it.ge.vest] = 1; pick.push(it); } }
      for (const it of per) { if (!haveP[it.ge.pack]) { haveP[it.ge.pack] = 1; if (!pick.includes(it)) pick.push(it); } if (Object.keys(haveP).length >= 4) break; }
      // per 只有 7 个样本可能盖不全 7 种 → 重新在全部 48 个里找齐
      if (Object.keys(haveV).length < 3 || Object.keys(haveP).length < 4) {
        for (let seed = 1; seed <= 48; seed++) {
          const of = 1 + (seed % 5), gender = (seed % 2) ? 'male' : 'female';
          const grp = G.buildOperator({ gender, outfit: of, weapon: 'm4a1', seed }); const ge = grp.userData.gear;
          if ((!haveV[ge.vest] && Object.keys(haveV).length < 3) || (!haveP[ge.pack] && Object.keys(haveP).length < 4)) { haveV[ge.vest] = 1; haveP[ge.pack] = 1; pick.push({ grp, ge, seed }); }
          if (Object.keys(haveV).length >= 3 && Object.keys(haveP).length >= 4) break;
        }
      }
      const v = new THREE.Vector3();
      for (const it of pick) {
        const grp = it.grp, parts = grp.userData.parts || {}; grp.updateMatrixWorld(true);
        const skip = new Set([parts.gun, parts.head, ...(parts.legs || []), ...(parts.arms || [])].filter(Boolean));
        let face = 0, front = 0, back = 0, tris = 0; const scanList = [];
        (grp.userData.hi || []).forEach(h => { h.traverse(o => { let q = o, sk = false; while (q) { if (skip.has(q)) { sk = true; break; } q = q.parent; } if (!sk) scanList.push(o); }); });
        scanList.forEach(o => {
          if (!o.isMesh || !o.geometry || !o.geometry.attributes || !o.geometry.attributes.position) return;
          const pa = o.geometry.attributes.position;
          if (pa.count > 6000) return;   // 跳过大合批之外的超大网格
          for (let i = 0; i < pa.count; i++) {
            v.fromBufferAttribute(pa, i).applyMatrix4(o.matrixWorld);
            if (v.y > 1.555 && v.y < 1.83 && Math.abs(v.x) < 0.09 && v.z < -0.15) face++;
            if (v.y > 1.1 && v.y < 1.52 && Math.abs(v.x) < 0.24 && v.z < -0.165) front++;
            if (v.y > 1.12 && v.y < 1.72 && Math.abs(v.x) < 0.24 && v.z > 0.17) back++;
            tris++;
          }
        });
        per.push({ ok: true });
        if (face > 0) bad.push(it.ge.vest + ':face:' + face);
        if (front === 0) bad.push(it.ge.vest + ':noFrontVest');
        if (it.ge.vest !== 2 && front === 0) bad.push(it.ge.vest + ':front');
        if (back === 0) bad.push('pack' + it.ge.pack + ':noBackPack');
      }
      // 单独验证每个背心款正面有挂具、每个背包款背后有包体
      const styleCheck = {};
      let guard = 0;
      for (let seed = 1; seed <= 60 && guard < 30; seed++) {
        const grp = G.buildOperator({ gender: 'male', outfit: 1, weapon: 'm4a1', seed }); const ge = grp.userData.gear; const key = 'v' + ge.vest + 'p' + ge.pack;
        if (styleCheck[key]) continue;
        const parts = grp.userData.parts || {}; grp.updateMatrixWorld(true);
        const skip = new Set([parts.gun, parts.head, ...(parts.legs || []), ...(parts.arms || [])].filter(Boolean));
        let face = 0, front = 0, back = 0; const scanList = [];
        (grp.userData.hi || []).forEach(h => { h.traverse(o => { let q = o, sk = false; while (q) { if (skip.has(q)) { sk = true; break; } q = q.parent; } if (!sk) scanList.push(o); }); });
        scanList.forEach(o => {
          if (!o.isMesh || !o.geometry || !o.geometry.attributes || !o.geometry.attributes.position) return;
          const pa = o.geometry.attributes.position; if (pa.count > 9000) return;
          for (let i = 0; i < pa.count; i++) { v.fromBufferAttribute(pa, i).applyMatrix4(o.matrixWorld);
            if (v.y > 1.555 && v.y < 1.83 && Math.abs(v.x) < 0.09 && v.z < -0.15) face++;
            if (v.y > 1.1 && v.y < 1.52 && Math.abs(v.x) < 0.24 && v.z < -0.165) front++;
            if (v.y > 1.12 && v.y < 1.72 && Math.abs(v.x) < 0.24 && v.z > 0.17) back++;
          }
        });
        styleCheck[key] = { face, front, back };
        guard++;
      }
      const badStyle = [];
      Object.keys(styleCheck).forEach(k => { const c = styleCheck[k]; if (c.face > 0 || c.front === 0 || c.back === 0) badStyle.push(k + ':' + JSON.stringify(c)); });
      return { seenV, seenP, pick: per.filter(x => x.ok).length, bad, styles: Object.keys(styleCheck).length, badStyle, detail: styleCheck };
    })())`));
    chk(tag + ' 随机背心 3 款 / 背包 4 款全部可生成（userData.gear 完整）', Object.keys(gear.seenV).length === 3 && Object.keys(gear.seenP).length === 4, { v: gear.seenV, p: gear.seenP });
    chk(tag + ' 顶点扫描：所有背心/背包款式的面部安全区（|x|<0.09, y1.555–1.83, z<-0.15）无任何遮挡顶点；前胸挂具在前(-Z)、背包在背后(+Z)', gear.bad.length === 0 && gear.badStyle.length === 0 && gear.styles >= 6, { bad: gear.bad, badStyle: gear.badStyle, styles: gear.styles, detail: gear.detail });

    // ---------- ② 注射器：静音 + 去除白圆贴/红十字 ----------
    await ev(`(()=>{ const g=G.Game; g.startBattle({mode:'tdm',mapId:'desert',diff:1,ranked:false,training:false}); g.frozenAI=true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false; return 1; })()`);
    await wait(350);
    const med = J(await ev(`JSON.stringify((()=>{
      const g = G.Game, p = g.player; p.alive = true; p.vehicle = null; p.medT = 0; p.medUses = 3; p.hp = 40;
      const rec = [], vr = []; const oldS = window.sfx, oldV = G.voiceSay;
      window.sfx = (n, o) => { rec.push(n); }; G.voiceSay = (v, k, d) => { vr.push(k); };
      const ok = p.startMedInject(true);
      window.sfx = oldS; G.voiceSay = oldV;
      // 近处人机打针同样静音
      const bot = g.actors.find(a => a.isBot); if (bot) { bot.alive = true; bot.vehicle = null; bot.medT = 0; bot.medUses = 3; bot.hp = 40; bot.pos.x = p.pos.x + 1.5; bot.pos.z = p.pos.z; const r2 = [], v2 = []; window.sfx = (n) => { r2.push(n); }; G.voiceSay = (v, k) => { v2.push(k); }; bot.startMedInject(); window.sfx = oldS; G.voiceSay = oldV; window._botMed = { r2, v2, ok2: true }; }
      // 第一人称左臂网格：无白色圆贴、无红十字
      let white = 0, redCross = 0, redDot = 0; const arm = g._medArm;
      if (arm) arm.traverse(o => { if (!o.isMesh) return; const c = (o.material && o.material.color) ? o.material.color.getHex() : -1; if (c === 0xf4f7fa) white++; if (c === 0xd8343e) { redDot++; if (Math.abs(o.scale.x - 0.036) < 0.003 || Math.abs(o.scale.y - 0.036) < 0.003) redCross++; } });
      const hp0 = p.hp; for (let i = 0; i < 20; i++) p.tickMed(0.05);
      const bm = window._botMed;
      return { ok, rec, vr, botRec: bm.r2, botVr: bm.v2, white, redCross, redDot, hp0, hp1: Math.round(p.hp), medUses: p.medUses, hasMedArm: !!arm };
    })())`));
    chk(tag + ' 玩家打针：sfx / 人声均不再触发任何音效（无 med），回血与 3 次次数正常', med.ok && med.rec.length === 0 && med.vr.length === 0 && med.hp1 > med.hp0 + 20 && med.medUses === 2, med);
    chk(tag + ' 近处人机打针同样完全静音（无 sfx / 人声）', med.botRec.length === 0 && med.botVr.length === 0, med);
    chk(tag + ' 第一人称左臂：无白色圆贴材料 0xf4f7fa、无红十字方块（仅保留一个红色针眼圆点）', med.hasMedArm && med.white === 0 && med.redCross === 0 && med.redDot === 1, med);
    if (!cfg.m) {
      const gd = J(await ev(`JSON.stringify((()=>{ const g=G.Game, p=g.player; p.alive=true; p.vehicle=null; p.hp=40; p.medT=0; p.medUses=1; p.startMedInject(true); p.medT=0.95; g.subState='playing'; g.playerLocked=false; g.frozenAI=true; for(let i=0;i<3;i++){ g.updatePlayer(0.05); } g.render3D(g.scene, g.camera); return 1; })())`).catch(() => 1));
    }
    await ev(`(()=>{ G.Game.quitBattle(true); return 1; })()`); await wait(120);

    // ---------- ③ 快速匹配新增模式：近战对决（第103批模式选择移入部署页） ----------
    await ev(`document.getElementById('btnQuick').click()`); await wait(160);
    const mp = J(await ev(`JSON.stringify((()=>{ const m = G.MMAP.melee || {}; const pool = G.MODE_WEAPON.melee || [];
      const chips = [...document.querySelectorAll('#modeChips .chip')].map(x => x.dataset.mode);
      const ranked = G.MODES.filter(x => x.ranked).map(x => x.id);
      const r = G.Game.rollRoster({ mode: 'melee', mapId: 'desert', diff: 1, ranked: false });
      return { n: G.MODES.length, id: m.id, name: m.name, short: m.short, team: m.team, time: m.time, target: m.target, ranked: !!m.ranked, desc: m.desc || '',
        pool: pool.length, allMelee: pool.length > 0 && pool.every(id => !!(WMAP[id] && WMAP[id].melee)), skillsOff: G.skillsOff('melee'),
        sub: G.UI.modeSub(m), hasChip: chips.includes('melee'), chips: chips.length, inRanked: ranked.includes('melee'), quickTxt: document.getElementById('btnQuick').innerText,
        allyWeapons: (r.allies || []).map(p => p.weapon), foeWeapons: (r.foes || []).map(p => p.weapon), allRosterMelee: [].concat(r.allies || [], r.foes || []).every(p => WMAP[p.weapon] && WMAP[p.weapon].melee) }; })())`));
    chk(tag + ' 模式元数据：近战对决 / MELEE / 4v4 / 5 分钟 / 40 杀 / 排位可用，快速匹配部署页模式列表与大厅文案同步（14 种）', mp.id === 'melee' && mp.name === '近战对决' && mp.short === 'MELEE' && mp.team === 4 && mp.time === 300 && mp.target === 40 && mp.ranked && mp.n === 15 && mp.hasChip && mp.chips === 15 && /15 种模式 · 51 张地图/.test(mp.quickTxt || '') && mp.sub.includes('近战') && mp.inRanked, mp);
    await ev(`document.getElementById('btnDeployBack').click()`); await wait(100);
    chk(tag + ' 近战武器池：全部为近战武器（' + mp.pool + ' 把）、技能关闭、部署预览玩家/人机武器全为近战', mp.pool >= 30 && mp.allMelee && mp.skillsOff && mp.allRosterMelee && mp.allyWeapons.length === 3 && mp.foeWeapons.length === 4, { pool: mp.pool, all: mp.allMelee, ally: mp.allyWeapons, foe: mp.foeWeapons });

    await ev(`(()=>{ const g = G.Game; g.startBattle({ mode: 'melee', mapId: 'desert', diff: 1, ranked: false, training: false }); g.frozenAI = true; g.subState = 'playing'; g.countdown = 0; g.playerLocked = false; g.paused = false; return 1; })()`);
    await wait(400);
    const mb = J(await ev(`JSON.stringify((()=>{ const g = G.Game, p = g.player; const bots = g.actors.filter(a => a.isBot);
      const h = g.getHudScore();
      return { mode: g.mode, modeName: G.MMAP[g.mode].name, pw: p.weapon, pMelee: p.wdef.melee, slots: p.slots, noSkills: g.noSkills, noHex: g.noHex, ggFair: g.ggFair, hp: p.hp, maxHp: p.maxHp, perks: (p.perks || []).length,
        bots: bots.map(b => ({ w: b.weapon, melee: !!(WMAP[b.weapon] && WMAP[b.weapon].melee), hp: b.hp, maxHp: b.maxHp, perks: (b.perks || []).length })),
        hud: h, hexStacks: Object.keys(p.hexStacks || {}).length, startHex: g.startHex, slotsMelee: (p.slots || []).every(id => !!(WMAP[id] && WMAP[id].melee)) }; })())`));
    chk(tag + ' 开局：玩家近战武器（三槽同近战）、全图无枪械；统一规则（无技能/无海克斯/无被动养成/100 血）', mb.mode === 'melee' && mb.pMelee && mb.slotsMelee && mb.noSkills && mb.noHex && mb.ggFair && mb.hp === 100 && mb.maxHp === 100 && mb.perks === 0 && mb.hexStacks === 0 && mb.startHex === null, mb);
    chk(tag + ' 开局：所有人机均为近战武器、100 血、无被动；HUD 显示「近战对决 · 目标 40 击杀」', mb.bots.length === 7 && mb.bots.every(b => b.melee && b.hp === 100 && b.maxHp === 100 && b.perks === 0) && /近战对决/.test(mb.hud.obj || '') && /40/.test(mb.hud.obj || '') && mb.hud.a === 0 && mb.hud.b === 0, { bots: mb.bots, hud: mb.hud });

    const mk = J(await ev(`JSON.stringify((()=>{ const g = G.Game, p = g.player; const foe = g.actors.find(a => a.isBot && a.alive && g.isEnemy(p, a)); const s0 = g.ms.scoreA; foe.spawnProtect = 0; foe.maxHp = 100; foe.hp = 100; foe.takeDamage(9999, p, { weapon: p.weapon, melee: true });
      return { s0, s1: g.ms.scoreA, dead: !foe.alive, hudA: g.getHudScore().a }; })())`));
    chk(tag + ' 近战击杀计分：击杀敌人后我方比分 +1 且 HUD 同步', mk.s1 === mk.s0 + 1 && mk.dead && mk.hudA === mk.s1, mk);

    const mr = J(await ev(`JSON.stringify((()=>{ const g = G.Game, p = g.player; const ids = []; let tipCalls = 0; const oldTip = G.UI.showGroupTip; G.UI.showGroupTip = function () { tipCalls++; };
      for (let i = 0; i < 12; i++) { p.alive = false; g.doRespawn(); g.frozenAI = true; ids.push(p.weapon); }
      G.UI.showGroupTip = oldTip;
      return { ids: [...new Set(ids)], allMelee: ids.every(id => WMAP[id] && WMAP[id].melee), slotsOk: p.slots.every(id => WMAP[id] && WMAP[id].melee), hp: p.hp, maxHp: p.maxHp, perks: (p.perks || []).length, hex: Object.keys(p.hexStacks || {}).length, tipCalls }; })())`));
    chk(tag + ' 每次复活随机换近战武器（12 次复活出现 ≥3 把不同近战）、三槽仍统一、100 血无技能加成、不显示配装切换提示', mr.allMelee && mr.ids.length >= 3 && mr.slotsOk && mr.hp === 100 && mr.perks === 0 && mr.hex === 0 && mr.tipCalls === 0, mr);

    const mx = J(await ev(`JSON.stringify((()=>{ const g = G.Game, p = g.player;
      const drop = g.applyGunDrop(p, { wid: 'm4a1', atts: [], optic: 'iron' }, true); const wAfter = p.weapon;
      const ag0 = g.activeGroup, pg0 = g.pendingGroup; let toastTxt = ''; const oldToast = G.UI.toast; G.UI.toast = (t) => { toastTxt += t + ' '; };
      g.cycleLoadoutGroup(); g.cycleLoadoutGroup(); G.UI.toast = oldToast;
      const ps = []; const oldSfx = window.sfx; window.sfx = () => {}; for (let i = 0; i < 5; i++) { p.scanCd = 0; p.scanT = 0; p.medT = 0; ps.push(g.useScan ? g.useScan(true) : false); } window.sfx = oldSfx;
      return { drop, wAfter, wMelee: !!(WMAP[wAfter] && WMAP[wAfter].melee), ag0, pg0, ag1: g.activeGroup, pg1: g.pendingGroup, toastTxt, scanBlocked: ps.every(v => v === false || v === undefined || v === null) }; })())`));
    chk(tag + ' 近战对决禁止拾枪 / 禁止切换配装组 / 技能被禁用（统一规则）', mx.drop === false && mx.wMelee && mx.ag0 === mx.ag1 && mx.pg0 === mx.pg1 && mx.pg1 === null && /近战对决|本模式已禁用/.test(mx.toastTxt) && mx.scanBlocked, mx);

    if (!cfg.m) await b.shot(DIR + 't138_melee_pc.png');

    // 常规模式不受影响
    await ev(`(()=>{ G.Game.quitBattle(true); const g = G.Game; g.startBattle({ mode: 'tdm', mapId: 'desert', diff: 1, ranked: false, training: false }); g.frozenAI = true; g.subState = 'playing'; g.countdown = 0; g.playerLocked = false; g.paused = false; return 1; })()`);
    await wait(350);
    const nm = J(await ev(`JSON.stringify((()=>{ const g = G.Game, p = g.player; return { w: p.weapon, melee: !!p.wdef.melee, noSkills: g.noSkills, ggFair: g.ggFair, botsGun: g.actors.filter(a => a.isBot).some(a => !WMAP[a.weapon].melee), hp: p.maxHp }; })())`));
    chk(tag + ' 常规团队死斗不受影响：玩家持枪、技能可用、非统一规则、人机正常持枪', !nm.melee && !nm.noSkills && !nm.ggFair && nm.botsGun && nm.hp >= 100, nm);

    chk(tag + ' 全程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } catch (e) {
    console.log('  EXCEPTION ' + (e.stack || e.message)); fail++; fails.push(tag + ':exception:' + e.message);
  }
  await b.close();
}
console.log(`\n== 第 87 批专项：${pass} 通过 / ${fail} 失败 ==`);
if (fail) { console.log('FAILS:', fails); process.exitCode = 1; }
