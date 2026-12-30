// 第 116 批验收：TaCZ 风格枪械（PBR 材质 + 现代战术细节层）+ 全枪族构建无异常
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
  const st = J(await ev(`JSON.stringify((()=>{
    const out = {};
    out.style = G.ART_STYLE;
    const g = G.buildGun('m4a1', null, 'iron', []);
    out.tag = g.userData.style;
    let std = 0, rough = 0, metal = 0, meshes = 0, verts = 0;
    g.traverse(o => { if (o.isMesh) { meshes++; if (o.geometry && o.geometry.attributes && o.geometry.attributes.position) verts += o.geometry.attributes.position.count; const m = o.material; if (m && m.isMeshStandardMaterial) { std++; if (m.roughness <= 0.75) rough++; if (m.metalness >= 0.5) metal++; } } });
    out.gun = { meshes, verts, std, rough, metal };
    const pist = G.buildGun('glock', null, 'iron', []); out.pist = pist.userData.style;
    const rpg = G.buildGun('rpg7', null, 'iron', []); out.rpg = rpg.userData.style;
    let err = 0, n = 0; for (const w of G.WEAPONS) { if (w.melee) continue; n++; try { const gg = G.buildGun(w.id, null, G.rollOptic(w.id), []); if (gg.userData.style !== 'tacz') err++; } catch (e) { err++; } }
    out.all = { n, err };
    return out;
  })())`));
  chk('美术风格扩展：guns=tacz 标记写入 ART_STYLE 与每把枪模型',
    st.style && st.style.guns === 'tacz' && st.tag === 'tacz' && st.pist === 'tacz' && st.rpg === 'tacz', { style: st.style, tag: st.tag, pist: st.pist, rpg: st.rpg });
  chk('TaCZ 风格 PBR 枪械材质：枪身/金属/点缀使用 MeshStandardMaterial（含低粗糙度金属高光）',
    st.gun.std >= 6 && st.gun.rough >= 6 && st.gun.metal >= 2 && st.gun.meshes >= 5, st.gun);
  chk('TaCZ 风格现代细节层：全枪族 ' + st.all.n + ' 把非近战武器构建无异常且均标记 tacz', st.all.err === 0, st.all);

  const shot = J(await ev(`JSON.stringify((()=>{
    const g = G.Game, S = G.S;
    S.settings.sfx = false; S.settings.smart = false; S.settings.autoBattle = false; S.settings.smartADS = false; S.settings.smartFire = false;
    g.startBattle({ mode: 'tdm', mapId: 'campus', diff: 1, ranked: false, training: false });
    g.frozenAI = true; g.subState = 'playing'; g.countdown = 0; g.playerLocked = false; g.paused = false;
    const vm = g.viewRoot, gun = vm && vm.userData && vm.userData.gun;
    return { vm: !!vm, gun: !!(gun && gun.userData && gun.userData.style === 'tacz'), style: gun && gun.userData && gun.userData.style };
  })())`));
  chk('第一人称枪模使用 TaCZ 风格模型', shot.vm && shot.gun, shot);
  await b.wait(400);
  await b.shot(DIR + 't166_tacz_gun.png');
  chk('战斗全流程无 JS 报错', b.errors.length === 0, b.errors.slice(0, 5));
} catch (e) {
  console.log('TEST EXCEPTION', e && e.stack || e); fail++; fails.push('exception');
} finally { try { await b.close(); } catch (e) {} }
console.log('\nRESULT: ' + pass + ' PASS / ' + fail + ' FAIL' + (fails.length ? ' :: ' + fails.join(' | ') : ''));
process.exit(fail ? 1 : 0);
