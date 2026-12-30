// 第 115 批验收：人机拟人随机路线 + 新增 10 个技能 + YSM 角色 + Polygon 场景 + 轻量 PBR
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
  const art = J(await ev(`JSON.stringify((()=>{
    const o = {};
    o.style = G.ART_STYLE;
    const sk = G.GS_SKILLS;
    o.counts = { B: sk.skillB.length, G: sk.skillG.length, R: sk.skillR.length };
    o.total = o.counts.B + o.counts.G + o.counts.R;
    o.newIds = sk.skillB.slice(2).concat(sk.skillG.slice(2), sk.skillR.slice(2)).map(x => x.id);
    o.newN = o.newIds.length;
    const op = G.buildOperator({ outfit: 0, gender: 'male', weapon: 'm4a1', seed: 3 });
    o.ysm = op.userData.style === 'ysm';
    o.headScale = op.userData.parts && op.userData.parts.head ? +op.userData.parts.head.scale.x.toFixed(2) : 0;
    o.rigStyle = !!(op.userData.rig && op.userData.rig.root && op.userData.rig.root.userData.style === 'ysm');
    // 技能挂载/效果函数可调用
    const bot = { isBot: true, weapon: 'm4a1', botSkills: { skillB: 'sprint', skillG: 'blastarmor', skillR: 'firerate' } };
    o.skillOn = G.playerSkillOn(bot, 'sprint') && G.playerSkillOn(bot, 'blastarmor') && G.playerSkillOn(bot, 'firerate');
    const fake = { isPlayer: true, weapon: 'm4a1', mods: G.baseMods(), maxHp: 100, hp: 100, lootHp: 0, medUses: 3, medT: 0, vaultT: 0, vehicle: null, alive: true, spawnProtect: 0, perks: [], botSkills: null, team: 1, reloading: false };
    fake.game = { paused: false, time: 0, map: null };
    G.S.gunsmith['m4a1'] = { skillB: 'medic', skillG: 'blastarmor', skillR: 'headhunter' };
    o.skills = { medic: G.playerSkillOn(fake, 'medic'), blast: G.playerSkillOn(fake, 'blastarmor'), head: G.playerSkillOn(fake, 'headhunter') };
    G.S.gunsmith['m4a1'] = { skillB: '', skillG: '', skillR: '' };
    return o;
  })())`));
  chk('美术风格标记：YSM 角色 / Polygon 场景 / 轻量 PBR', art.style && art.style.characters === 'ysm' && art.style.scenes === 'polygon' && art.style.lighting === 'lightweight-pbr', art.style);
  chk('所有技能新增 10 个：共 16 个（蓝 6 / 绿 5 / 红 5），10 个新技能 id 齐全',
    art.total === 16 && art.counts.B === 6 && art.counts.G === 5 && art.counts.R === 5 && art.newN === 10
    && ['sprint','scavenger','thrower','medic','blastarmor','evade','resilient','headhunter','closerange','firerate'].every(id => art.newIds.includes(id)), art);
  chk('全角色 YSM 风格：主模型/低模 rig 均标记 ysm，方块头部放大 1.22 倍', art.ysm && art.rigStyle && art.headScale === 1.22, art);
  chk('新技能可挂载到玩家/人机（蓝绿红通道）', art.skillOn && art.skills.medic && art.skills.blast && art.skills.head, art);

  // 进战斗：检查场景 PBR 材质 / 平面着色 + 人机随机路线运行
  const battle = J(await ev(`JSON.stringify((()=>{
    const g = G.Game, S = G.S;
    S.settings.sfx = false; S.settings.smart = false; S.settings.autoBattle = false; S.settings.smartADS = false; S.settings.smartFire = false;
    g.startBattle({ mode: 'tdm', mapId: 'campus', diff: 1, ranked: false, training: false });
    g.frozenAI = false; g.subState = 'playing'; g.countdown = 0; g.playerLocked = false; g.paused = false;
    const out = {};
    let std = 0, flat = 0, pbr = 0, total = 0;
    g.scene.traverse(o => { if (!o.isMesh || !o.material) return; const ms = Array.isArray(o.material) ? o.material : [o.material]; for (const m of ms) { total++; if (m && m.isMeshStandardMaterial) { std++; if (m.flatShading) flat++; if (m.__pbr) pbr++; } } });
    out.mat = { total, std, flat, pbr };
    out.botFields = g.actors.filter(a => a.isBot).every(a => 'humanSeed' in a && '_routeT' in a);
    return out;
  })())`));
  chk('场景 Polygon + 轻量 PBR：地图结构材质为 MeshStandardMaterial 且开启 flatShading（含 __pbr 标记）',
    battle.mat.std >= battle.mat.pbr && battle.mat.flat >= battle.mat.pbr - 2 && battle.mat.pbr > 40, battle.mat);
  await b.wait(1500);
  const rt = J(await ev(`JSON.stringify((()=>{
    const g = G.Game; const bots = g.actors.filter(a => a.isBot);
    return { n: bots.length, plans: bots.map(a => a._humanPlan), hasRoute: bots.some(a => a._route), errs: g.subState, active: bots.filter(a => a.alive).length };
  })())`));
  chk('人机拟人决策运行：随机路线/观察/绕行计划字段生效，无异常', rt.n > 0 && rt.plans.every(x => ['advance','flank','observe','reroute'].includes(x)) && rt.active > 0, rt);
  await b.shot(DIR + 't165_battle.png');
  chk('全流程无 JS 报错', b.errors.length === 0, b.errors.slice(0, 5));
} catch (e) {
  console.log('TEST EXCEPTION', e && e.stack || e); fail++; fails.push('exception');
} finally { try { await b.close(); } catch (e) {} }
console.log('\nRESULT: ' + pass + ' PASS / ' + fail + ' FAIL' + (fails.length ? ' :: ' + fails.join(' | ') : ''));
process.exit(fail ? 1 : 0);
