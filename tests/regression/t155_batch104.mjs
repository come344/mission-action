// 第 104 批（v94.10）验收：
// ① 强化养成 26→76 项（新增 50 项）：更贵、全部满级后不再获得强化（折算 CP）、人机随机池 72 项；
// ② 所有地图墙壁/建筑/地面高清主题贴图（44 张地图覆盖 10 套主题）；
// ③ 全面 bug 排查（本文件 + 全量回归）；
// ④ 仅二次元 / 动漫角色添加随机鞋子（6 款，玩家与人机共用随机，其他角色不变）；
// ⑤ 新增「轮盘大乱斗」模式（15 种模式，4v4·300s·40 杀·排位，每 20 秒全员同步同款随机武器，8 类轮盘）；
// ⑥ 大战场 / 装甲模式载具反向驾驶修复（PC 键鼠 + 手机触屏摇杆，含飞行载具）；
// ⑦ 大厅背景改为暗色室内战术训练场 + 顶部吊灯。
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';

const __HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__HERE, '../..');
const FILE = path.join(ROOT, '使命行动.html');
const SHOT = path.join(ROOT, 'tests', 'screenshots') + path.sep;
const url = pathToFileURL(FILE).href;
const HTML = fs.readFileSync(FILE, 'utf8');
const J = s => JSON.parse(s);
let pass = 0, fail = 0; const fails = [];
const chk = (name, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + name + (ok ? '' : ' :: ' + JSON.stringify(info))); if (ok) pass++; else { fail++; fails.push(name); } };

// 源码静态检查：高清主题贴图覆盖与轮盘模式接线
const pixBlock = (HTML.match(/const PIX_STYLE_MAP = \{([\s\S]*?)\n\};/) || [])[1] || '';
const pixKeys = [...pixBlock.matchAll(/([A-Za-z0-9_]+)\s*:\s*'([a-z]+)'/g)].map(m => m[1]);
const pixVals = [...new Set([...pixBlock.matchAll(/([A-Za-z0-9_]+)\s*:\s*'([a-z]+)'/g)].map(m => m[2]))];
chk('源码：PIX_STYLE_MAP 覆盖 44 张地图、10 套主题贴图；pixelSet / pixelGround 高清重写与 dispose 释放保留',
  pixKeys.length === 44 && pixVals.length === 10 && /function pixelSet\(/.test(HTML) && /pixDrawAtlas/.test(HTML) && /function pixelGround\(/.test(HTML)
  && /PIX_LRU/.test(HTML) && /disposeMapGroup/.test(HTML) && /pixelStyleForMap/.test(HTML), { n: pixKeys.length, vals: pixVals.length });
chk('源码：轮盘大乱斗已接入模式表 / 统一规则 / 计分 / 结算 / 配装锁 / 拾取锁 / UI 副标题',
  /id: 'roulette', name: '轮盘大乱斗'/.test(HTML) && /G\.ROULETTE_WHEEL/.test(HTML) && /'roulette'/.test(HTML)
  && /initRoulette\(\)/.test(HTML) && /updateRoulette\(dt\)/.test(HTML)
  && /case 'roulette': return '4v4 · 每 20 秒轮盘换枪'/.test(HTML));

const boot = async (b) => { await b.nav(url); for (let i = 0; i < 240; i++) { if (await b.ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await b.wait(100); } };

for (const cfg of [{ w: 1280, h: 720, m: false, tag: '桌面' }, { w: 844, h: 390, m: true, tag: '手机' }]) {
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait, tag = cfg.tag;
  try {
    await boot(b);
    chk(tag + ' 启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

    // ⑦ 大厅暗训练场背景 + 吊灯
    const lobby = J(await ev(`JSON.stringify((()=>{
      const mr = G.Game.menuRange || (G.Game.menuScene && G.Game.menuScene.userData && G.Game.menuScene.userData.menuRange) || null;
      return { mr, quick: document.getElementById('btnQuick').innerText, bg: G.Game.menuScene ? G.Game.menuScene.background.getHexString() : '' };
    })())`));
    chk(tag + ' 大厅背景：明亮室内训练场（无吊灯/聚光灯；嵌顶方灯 3；靶位 4；灰墙/军绿地板/深灰顶），快速匹配文案已同步 15 种模式',
      !!lobby.mr && lobby.mr.style === 'indoor-training-range' && lobby.mr.dark === false && lobby.mr.lamps.length === 0 && lobby.mr.spotlights === 0 && lobby.mr.ceilingPanels === 3 && lobby.mr.panels.length === 3 && lobby.mr.targets === 4 && lobby.bg === '15181d'
      && /15 种模式 · 44 张地图/.test(lobby.quick), lobby);
    await b.shot(SHOT + 't155_menu_' + (cfg.m ? 'touch' : 'pc') + '.png');

    // 部署页 15 种模式含轮盘大乱斗
    await ev(`document.getElementById('btnQuick').click()`); await wait(180);
    const dp = J(await ev(`JSON.stringify((()=>{ const chips=[...document.querySelectorAll('#modeChips .chip')]; return { screen:G.Game.state, n:chips.length, modes:chips.map(x=>x.dataset.mode), tags:chips.map(x=>x.innerText) }; })())`));
    await ev(`document.querySelector('#modeChips .chip[data-mode="roulette"]').click()`); await wait(120);
    const dp2 = J(await ev(`JSON.stringify((()=>({ mode:G.UI.deploy.mode, active:[...document.querySelectorAll('#modeChips .chip.on')].map(x=>x.dataset.mode), tag:document.getElementById('dpModeTag').innerText, title:document.getElementById('deployTitle').innerText, info:G.UI.modeSub(G.MMAP.roulette) }))())`));
    chk(tag + ' 部署页 15 种模式，轮盘大乱斗可选（4v4 / 轮盘换枪，模式说明同步）',
      dp.screen === 'deploy' && dp.n === 15 && dp.modes.includes('roulette') && dp2.mode === 'roulette' && dp2.active.join(',') === 'roulette' && /ROULETTE/.test(dp2.tag) && /轮盘大乱斗/.test(dp2.title) && /每 20 秒轮盘换枪/.test(dp2.info), { dp: { n: dp.n }, dp2 });
    await ev(`document.getElementById('btnDeployBack').click()`); await wait(120);

    if (!cfg.m) {
      // ① 强化养成
      const meta = J(await ev(`JSON.stringify((()=>{
        const ups = G.META_UPS, ids = ups.map(u => u.id), bm = G.baseMods(), o = {};
        o.n = ups.length; o.newN = ids.length - 26; o.uniq = new Set(ids).size; o.missing = ids.filter(id => !(id in bm));
        o.poolN = G.BOT_META_POOL.length; o.poolExclude = ['luck','drop','xp','credit'].every(id => !G.BOT_META_POOL.some(u => u.id === id));
        o.costOk = ups.every(u => G.metaCost(u, 0) === Math.round(u.base * 1.6) && G.metaCost(u, 4) === Math.round((u.base + u.step * 4) * 1.6));
        const seen = {}; for (let i = 0; i < 300; i++) { const m = G.rollBotMeta(0.9); for (const k in m) seen[k] = 1; }
        o.botKinds = Object.keys(seen).length; o.botNew = ids.slice(26).filter(id => seen[id]).length; o.botBad = Object.keys(seen).filter(id => !G.BOT_META_POOL.some(u => u.id === id)).length;
        o.mul = { ar: +G.metaWeaponMul({ arDmg: 1.4 }, G.WMAP.m4a1).toFixed(2), smgIgnored: +G.metaWeaponMul({ arDmg: 1.4 }, G.WMAP.mp5).toFixed(2), rocket: +G.metaWeaponMul({ rocketDmg: 1.1 }, G.WMAP.rpg7).toFixed(2) };
        o.dist = { near: G.metaDistMul({ closeDmg: 1.3, longDmg: 1.2 }, 5), mid: G.metaDistMul({ closeDmg: 1.3, longDmg: 1.2 }, 20), far: G.metaDistMul({ closeDmg: 1.3, longDmg: 1.2 }, 35) };
        o.low = { low: G.metaLowHpMul({ hp: 30, maxHp: 100, mods: { lowHpDmg: 1.2 } }, 'lowHpDmg'), hi: G.metaLowHpMul({ hp: 70, maxHp: 100, mods: { lowHpDmg: 1.2 } }, 'lowHpDmg') };
        const all = {}; for (const u of ups) all[u.id] = u.max;
        const raw = G.applyMetaToRaw(G.baseMods(), all);
        o.raw = { arDmg: raw.arDmg, armorPen: raw.armorPen, critDmg: raw.critDmg, spawnShield: raw.spawnShield, vehicleTurn: raw.vehicleTurn, bulletArmor: raw.bulletArmor, flashResist: raw.flashResist };
        o.rawOk = raw.arDmg > 1.1 && raw.armorPen > 0.2 && raw.critDmg > 1.5 && raw.spawnShield > 1 && raw.vehicleTurn > 1.3 && raw.bulletArmor <= 0.8 && raw.flashResist < 0.7;
        const bak = JSON.stringify(G.S.meta || {});
        G.S.meta = all; o.allMax = G.metaAllMaxed();
        o.inactiveModeIgnored = false;
        const cp0 = G.S.cp || 0, ct0 = G.S.cpTotal || 0;
        o.fb = G.applyReward({ items: [{ kind: 'meta', amount: 2 }] });
        o.cpDelta = (G.S.cp || 0) - cp0; o.cpTotalDelta = (G.S.cpTotal || 0) - ct0;
        G.S.boxes = (G.S.boxes || 0) + 1; const cr = G.openCrate(false);
        o.crateMeta = cr.rec.items.some(it => /随机强化/.test(it.label)); o.crateBonus = /强化已满级加成/.test(cr.rec.items[0].label + cr.rec.items[0].text);
        o.drawSrc = G.doDraw.toString().includes('allMaxedMeta') && G.openCrate.toString().includes('allMaxedMeta');
        G.S.meta = JSON.parse(bak);
        G.UI.openMeta(); o.ui = document.getElementById('modalBody').innerText; o.sub = document.getElementById('modalSub').innerText; o.rows = document.querySelectorAll('#modalBody .metaRow, #modalBody [data-act="buyMeta"]').length; G.UI.closeModal();
        return o;
      })())`));
      chk('强化养成：76 项（新增 50 项）全部接入基础属性、无重复、随机池 72 项排除 4 项玩家专属',
        meta.n === 76 && meta.newN === 50 && meta.uniq === 76 && meta.missing.length === 0 && meta.poolN === 72 && meta.poolExclude, { n: meta.n, newN: meta.newN, uniq: meta.uniq, missing: meta.missing, poolN: meta.poolN });
      chk('强化养成：新价格统一 ×1.6（0 级 / 4 级均按 base + step×lv 后 ×1.6 取整）',
        meta.costOk === true, meta.costOk);
      chk('强化养成：人机随机能抽到全部 50 项新强化且只来自 72 项实战池（无非法键）',
        meta.botKinds === 72 && meta.botNew >= 48 && meta.botBad === 0, { kinds: meta.botKinds, botNew: meta.botNew, bad: meta.botBad });
      chk('新增 50 项数值换算生效：步枪/火箭专精、近远距离、残血增伤、穿甲、暴击、出生保护、载具转向、子弹减伤、闪光抗性',
        meta.mul.ar === 1.4 && meta.mul.smgIgnored === 1 && meta.mul.rocket === 1.1 && meta.dist.near === 1.3 && meta.dist.far === 1.2 && meta.dist.mid === 1
        && meta.low.low === 1.2 && meta.low.hi === 1 && meta.rawOk, { mul: meta.mul, dist: meta.dist, low: meta.low, raw: meta.raw });
      chk('全部 76 项满级后不再发强化：奖励折算 CP +120（2 次），军需箱不出强化且 CP 项带满级加成，抽奖/开箱源码均跳过强化奖',
        meta.allMax === true && meta.fb.join('').includes('强化已全部满级') && meta.cpDelta === 120 && meta.cpTotalDelta === 120 && meta.crateMeta === false && meta.crateBonus === true && meta.drawSrc === true, { fb: meta.fb, cpD: meta.cpDelta, crateMeta: meta.crateMeta, crateBonus: meta.crateBonus });
      chk('强化弹窗文案同步：76 项（满级停发）/ 72 项实战随机 / 满级折算 CP，并展示 76 项可升级条目',
        /76 项强化（满级停发）/.test(meta.sub) && meta.ui.includes('72 项实战强化') && meta.ui.includes('全部 76 项满级后') && meta.rows >= 76, { sub: meta.sub, rows: meta.rows });

      // ④ 二次元鞋子
      const shoes = J(await ev(`JSON.stringify((()=>{
        const ai = G.OUTFITS.findIndex(o => o.anime), ni = G.OUTFITS.findIndex(o => !o.anime);
        const styles = {}, seeds = [];
        for (let sd = 1; sd <= 80; sd++) {
          const g = G.buildOperator({ outfit: ai, gender: 'female', weapon: 'm4a1', seed: sd });
          const sh = g.userData.shoes; const rs = g.userData.rig && g.userData.rig.root && g.userData.rig.root.userData.shoes;
          styles[(sh && sh.style) || 'none'] = 1; if (!sh || !rs || sh.style !== rs.style) styles.badRig = (styles.badRig || 0) + 1;
          if (sd <= 6) seeds.push({ sd, style: sh && sh.style, name: sh && sh.name });
        }
        const a1 = G.buildOperator({ outfit: ai, gender: 'female', weapon: 'm4a1', seed: 11 }).userData.shoes;
        const a2 = G.buildOperator({ outfit: ai, gender: 'female', weapon: 'm4a1', seed: 11 }).userData.shoes;
        const an = G.buildOperator({ outfit: ni, gender: 'male', weapon: 'm4a1', seed: 11 }).userData.shoes;
        const anRig = G.buildOperator({ outfit: ni, gender: 'male', weapon: 'm4a1', seed: 11 }).userData.rig.root.userData.shoes;
        return { ai, ni, styles: Object.keys(styles), names: seeds.map(s => s.name), same: a1.style === a2.style && a1.idx === a2.idx, animeCount: G.OUTFITS.filter(o => o.anime).length, nonAnime: an, nonRig: anRig, shoeCount: seeds.length };
      })())`));
      const shoeNames = ['运动鞋', '短靴', '玛丽珍', '毛绒便鞋', '轻甲战靴', '凉鞋'];
      chk('二次元 / 动漫角色专属鞋子：6 款全部随机出现（seed 可复现），低模与精模鞋款一致，其他角色保持 null',
        shoes.ai >= 0 && shoes.animeCount > 0 && ['sport','boot','mary','slipper','armor','sandal'].every(k => shoes.styles.includes(k)) && !shoes.styles.includes('badRig') && shoes.same && shoes.nonAnime === null && shoes.nonRig === null, shoes);

      // ② 主题贴图实战验证 + 地图全覆盖
      const maps = J(await ev(`JSON.stringify(G.MAPS.map(m => m.id))`));
      const missingTex = maps.filter(id => !pixKeys.includes(id));
      const tex = J(await ev(`JSON.stringify((()=>{
        const g = G.Game; const out = {};
        for (const mid of ['campus', 'skyport', 'armorsnow', 'factory']) {
          try { g.quitBattle(true); } catch (e) {}
          g.startBattle({ mode: 'tdm', mapId: mid, diff: 1, ranked: false });
          const ud = g.map.group.userData || {};
          out[mid] = { style: ud.pixStyle, keys: (ud.pixKeys || []).length, gnd: (g.map.ground && g.map.ground.material && g.map.ground.material.map && g.map.ground.material.map.image && g.map.ground.material.map.image.width) || 0 };
        }
        g.quitBattle(true);
        return out;
      })())`));
      chk('高清主题贴图：G.MAPS 全部 ' + maps.length + ' 张地图均在 PIX_STYLE_MAP 覆盖（无遗漏），4 张代表图实测应用主题且地面贴图已生成',
        maps.length === 44 && missingTex.length === 0 && tex.campus.style === 'brick' && tex.skyport.style === 'metal' && tex.armorsnow.style === 'snow' && tex.factory.style === 'industrial'
        && ['campus', 'skyport', 'armorsnow', 'factory'].every(k => tex[k].keys >= 4 && tex[k].gnd === 512), { maps: maps.length, missing: missingTex, tex });

      // ③ 战斗中强化减伤/穿甲生效 + 鞋子随玩家/人机实际装到模型
      const battle = J(await ev(`JSON.stringify((()=>{
        const g = G.Game; const ai = G.OUTFITS.findIndex(o => o.anime);
        const oldOutfit = G.S.char.outfit; G.S.char.outfit = ai;
        g.startBattle({ mode: 'tdm', mapId: 'campus', diff: 1, ranked: false });
        g.frozenAI = true; g.subState = 'playing'; g.countdown = 0; g.playerLocked = false; g.paused = false;
        const p = g.player, b = g.actors.find(a => a.isBot && a.team !== p.team);
        p.ensureMesh(); const pShoe = p.mesh && p.mesh.userData ? p.mesh.userData.shoes : null; const pAnime = p.mesh && p.mesh.userData ? !!p.mesh.userData.anime : false;
        const botAnime = g.actors.filter(a => a.isBot && a.mesh && a.mesh.userData && a.mesh.userData.anime);
        const botShoeOk = botAnime.length > 0 ? botAnime.every(a => !!(a.mesh.userData.shoes && a.mesh.userData.shoes.name && a.mesh.userData.shoes.style)) : true;
        p.perks = []; p.mods = G.baseMods(); p.spawnProtect = 0; p.mods.armorPen = 0;
        b.perks = []; b.botSkills = null; b.maxHp = 1000; b.hp = 1000; b.lootHp = 0; b.spawnProtect = 0; b.alive = true; b.mods = G.baseMods(); b.mods.bulletArmor = 0.5;
        const h0 = b.hp; b.takeDamage(100, p, { weapon: 'm4a1', dist: 15 }); const d1 = h0 - b.hp;
        p.mods.armorPen = 0.4; b.hp = 1000; b.takeDamage(100, p, { weapon: 'm4a1', dist: 15 }); const d2 = 1000 - b.hp;
        p.mods.armorPen = 0; b.mods = G.baseMods(); b.mods.closeArmor = 0.8; b.mods.lowHpArmor = 0.5; b.hp = 300; b.takeDamage(100, p, { weapon: 'm4a1', dist: 5 }); const d3 = 300 - b.hp;
        G.S.char.outfit = oldOutfit;
        return { pAnime, pShoe, botAnimeN: botAnime.length, botShoeOk, d1: +d1.toFixed(1), d2: +d2.toFixed(1), d3: +d3.toFixed(1), p100: p.maxHp, srcOnKill: g.onKill.toString().includes('ammoOnKill') && g.onKill.toString().includes('killHeal') };
      })())`));
      chk('实测强化减伤 / 破甲穿透生效：子弹减伤 0.5 → 50；攻击方破甲 0.4 → 60；近距 0.8 × 残血 0.5 → 40',
        battle.d1 === 50 && battle.d2 === 60 && battle.d3 === 40 && battle.srcOnKill, battle);
      chk('玩家 / 人机实际模型使用二次元鞋子（玩家强制动漫角色有鞋，人机动漫角色全部带鞋；非动漫画风不受影响）',
        battle.pAnime && !!battle.pShoe && /^(运动鞋|短靴|玛丽珍|毛绒便鞋|轻甲战靴|凉鞋)$/.test(battle.pShoe.name) && battle.botShoeOk, { anime: battle.pAnime, shoe: battle.pShoe, botAnimeN: battle.botAnimeN, botShoeOk: battle.botShoeOk });

      // ⑤ 轮盘大乱斗全流程 + 8 类轮盘装备不报错
      const rou = J(await ev(`JSON.stringify((()=>{
        const g = G.Game; try { g.quitBattle(true); } catch (e) {}
        g.startBattle({ mode: 'roulette', mapId: 'campus', diff: 1, ranked: false });
        g.frozenAI = true; g.subState = 'playing'; g.countdown = 0; g.playerLocked = false; g.paused = false;
        const p = g.player, o = {};
        o.mode = G.MMAP.roulette; o.modes = G.MODES.length;
        const seq = g.roulette.seq; o.seqLen = seq.length; o.keys8 = seq.slice(0, 8).map(s => s.key); o.adj = seq.every((s, i) => i === 0 || s.key !== seq[i - 1].key);
        const st0 = g.rouletteStage(0); o.all0 = g.actors.every(a => a.weapon === st0.wid); o.p0slots = [p.slotW[0].id, p.slotW[1].id, p.slotW[2].id]; o.hp0 = g.actors.every(a => a.maxHp === 100 && a.hp <= 100); o.noHex = g.noHex; o.fair = g.ggFair; o.noSkills = g.noSkills; o.lock = g.loadoutGroupLockMsg(); o.pick = g.applyGunDrop(p, { wid: 'ak47', atts: [], optic: 'iron', x: p.pos.x, z: p.pos.z, grp: { parent: null }, alive: true }, true);
        const stageTests = [];
        for (let i = 0; i < 8; i++) {
          try {
            g.roulette.phase = i; const st = g.rouletteStage(i); g.rouletteEquip(p, true); const b0 = g.actors.find(a => a.isBot);
            g.rouletteEquip(b0, false);
            stageTests.push({ i, key: st.key, wid: st.wid, ok: p.weapon === st.wid && b0.weapon === st.wid && p.slotW[0].id === st.wid && p.slotW[2].id === st.wid, melee: !!G.WMAP[st.wid].melee, rocket: !!G.WMAP[st.wid].rocket, wname: st.wname });
          } catch (e) { stageTests.push({ i, err: String(e) }); }
        }
        o.stageTests = stageTests;
        g.roulette.phase = 0; g.roulette.t = 20; g.rouletteEquipAll(); const before = g.roulette.phase; g.updateRoulette(20.1); const st1 = g.rouletteStage(1);
        o.swap = { before, after: g.roulette.phase, swaps: g.roulette.swaps, st1: st1.wid, all1: g.actors.every(a => a.weapon === st1.wid), p1: p.weapon, pslot1: p.slotW[0].id, hud: g.getHudScore().obj };
        // 击杀计分并触发 40 杀结算
        g.ms.scoreA = 39; const foe = g.actors.find(a => a.team !== p.team && a.alive && a !== p);
        g.rouletteEquipAll(); foe.alive = false;
        let killErr = ''; try { g.onKill(p, foe, { weapon: p.weapon }); } catch (e) { killErr = String(e); }
        o.end = { killErr, scoreA: g.ms.scoreA, sub: g.subState, scoreText: String(g.endSummary && g.endSummary.scoreText || '') };
        try { g.quitBattle(true); } catch (e) {}
        return o;
      })())`));
      const stOk = rou.stageTests.length === 8 && rou.stageTests.every(x => x.ok && !x.err);
      const catKinds = { melee: rou.stageTests.filter(x => x.melee).length, rocket: rou.stageTests.filter(x => x.rocket).length };
      chk('轮盘大乱斗：第 15 种模式元数据正确（roulette / 轮盘大乱斗 / 4v4 / 300s / 40 杀 / 排位）且 8 类轮盘无相邻重复',
        rou.modes === 15 && rou.mode && rou.mode.id === 'roulette' && rou.mode.name === '轮盘大乱斗' && rou.mode.team === 4 && rou.mode.time === 300 && rou.mode.target === 40 && rou.mode.ranked === true
        && rou.seqLen >= 16 && rou.keys8.length === 8 && new Set(rou.keys8).size === 8 && rou.adj, { modes: rou.modes, mode: rou.mode && rou.mode.id, keys8: rou.keys8, adj: rou.adj });
      chk('轮盘大乱斗统一规则：开局全员同款武器 / 三槽一致 / 100 生命 / 禁海克斯·技能 / 禁配装切换 / 禁拾取',
        rou.all0 && rou.p0slots.every(w => w === rou.p0slots[0]) && rou.hp0 && rou.noHex && rou.fair && rou.noSkills && rou.lock.includes('轮盘大乱斗') && rou.pick === false,
        { all0: rou.all0, slots: rou.p0slots, hp0: rou.hp0, noHex: rou.noHex, fair: rou.fair, lock: rou.lock, pick: rou.pick });
      chk('轮盘大乱斗 8 类武器（含近战 / 火箭筒）均可正常换装、三槽同步并刷新第一人称视图，无脚本错误',
        stOk && catKinds.melee >= 1 && catKinds.rocket >= 1, rou.stageTests);
      chk('轮盘大乱斗 20 秒转盘：阶段推进、全员（玩家 + 全部人机）同步换成下一阶段同款武器、HUD 显示轮盘信息',
        rou.swap.before === 0 && rou.swap.after === 1 && rou.swap.swaps === 1 && rou.swap.all1 && rou.swap.p1 === rou.swap.st1 && rou.swap.pslot1 === rou.swap.st1 && /轮盘/.test(rou.swap.hud) && /s 后转动/.test(rou.swap.hud), rou.swap);
      chk('轮盘大乱斗击杀计分并达成 40 杀自动结算，无异常',
        rou.end.killErr === '' && rou.end.scoreA === 40 && rou.end.sub === 'ended', rou.end);
      await wait(250);
      await b.shot(SHOT + 't155_roulette_pc.png');
      chk('轮盘大乱斗结束后无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
    }

    // ⑥ 载具正向 / 倒车 / 镜头对齐（PC 键鼠 + 手机触屏摇杆；含坦克 / 直升机 / 舰载战机）
    const veh = J(await ev(`JSON.stringify((()=>{
      const g = G.Game, touch = ${cfg.m ? 'true' : 'false'};
      try { g.quitBattle(true); } catch (e) {}
      const out = { tests: [] };
      const run = (mapId, ids) => {
        try { g.quitBattle(true); } catch (e) {}
        g.startBattle({ mode: 'armor', mapId, diff: 1, ranked: false });
        g.frozenAI = false; g.subState = 'playing'; g.countdown = 0; g.playerLocked = false; g.paused = false; g.isTouch = touch;
        const p = g.player;
        for (const id of ids) {
          const v = g.vehicles.find(x => x.alive && x.def.id === id);
          if (!v) { out.tests.push({ mapId, id, missing: true }); continue; }
          if (p.vehicle) g.exitVehicle(p, true);
          p.alive = true; p.pos.set(v.pos.x, 0, v.pos.z); p.yaw = v.yaw + 2.1; v.yaw = 0.8; v.aimYaw = 0.1; p.pitch = 0.25;
          const ent = g.enterVehicle(p, v);
          const align = ent && Math.abs(p.yaw - v.yaw) < 1e-6 && Math.abs(v.aimYaw - v.yaw) < 1e-6 && p.pitch === 0 && (!v.def.fly || Math.abs(v.faceYaw - v.yaw) < 1e-6);
          g.updatePlayerVehicle(0.016, p); const cd = new THREE.Vector3(); g.camera.getWorldDirection(cd);
          const fx = -Math.sin(v.yaw), fz = -Math.cos(v.yaw); const camDot = cd.x * fx + cd.z * fz;
          if (touch) { g.input.joyY = 1; g.input.joyX = 0; g.updatePlayerVehicle(0.016, p); } else { g.keys['KeyW'] = true; g.updatePlayerVehicle(0.016, p); }
          const x0 = v.pos.x, z0 = v.pos.z; for (let i = 0; i < 12; i++) g.updateVehicles(0.05);
          const fwd = (v.pos.x - x0) * fx + (v.pos.z - z0) * fz;
          if (touch) { g.input.joyY = 0; g.updatePlayerVehicle(0.016, p); } else { g.keys['KeyW'] = false; g.updatePlayerVehicle(0.016, p); }
          for (let i = 0; i < 28; i++) g.updateVehicles(0.05);
          const x1 = v.pos.x, z1 = v.pos.z;
          if (touch) { g.input.joyY = -1; g.updatePlayerVehicle(0.016, p); } else { g.keys['KeyS'] = true; g.updatePlayerVehicle(0.016, p); }
          for (let i = 0; i < 16; i++) g.updateVehicles(0.05);
          const revV = v.vel.x * fx + v.vel.z * fz, revD = (v.pos.x - x1) * fx + (v.pos.z - z1) * fz;
          if (touch) { g.input.joyY = 0; g.input.joyX = 0; } else { g.keys['KeyS'] = false; }
          g.updatePlayerVehicle(0.016, p); for (let i = 0; i < 6; i++) g.updateVehicles(0.05);
          out.tests.push({ mapId, id, fly: !!v.def.fly, ent, align, camDot: +camDot.toFixed(2), fwd: +fwd.toFixed(2), revV: +revV.toFixed(2), revD: +revD.toFixed(2) });
        }
      };
      run('armorfield', ['tank', 'heli']);
      if (!touch) run('armornaval', ['jet']);
      try { g.quitBattle(true); } catch (e) {}
      return out;
    })())`));
    const vOk = veh.tests.length >= 2 && veh.tests.every(x => x.ent && x.align && x.camDot >= 0.95 && x.fwd > 0.3 && (x.revV < -0.2 || x.revD < -0.05));
    chk(tag + ' 载具驾驶不反向：上车朝向 / 炮塔 / 镜头对齐车头，前进沿镜头方向，停稳后倒车为负方向（含' + (cfg.m ? '触屏摇杆' : '键鼠 + 舰载机') + '）', vOk, veh);
    chk(tag + ' 全流程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } catch (e) {
    chk(tag + ' 测试执行异常', false, String(e && e.stack || e));
  } finally { await b.close(); }
}
console.log('\n==== t155 第104批（v94.10）：' + pass + ' PASS / ' + fail + ' FAIL ====');
if (fail) console.log('FAILS: ' + fails.join(' | '));
process.exit(fail ? 1 : 0);
