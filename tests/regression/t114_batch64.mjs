// 第 64 批验收（第 114 批改为：随机强化养成已彻底删除）
// 保留原测试文件编号，用于回归确认：数据池为空、函数恒不生效、默认存档无 meta、UI 无升级入口、无 JS 报错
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

  const s = J(await ev(`JSON.stringify((()=>{
    const out = {};
    const def = G.defaultSave();
    out.defMeta = !('meta' in def);
    out.metaUps = G.META_UPS.length;
    out.pool = G.BOT_META_POOL.length;
    out.growMax = G.BOT_META_GROW_MAX;
    out.sMeta = !('meta' in G.S);
    out.rollNull = G.rollBotMeta(0.9) === null && G.rollBotMeta(0) === null;
    const base = G.baseMods(), raw = G.applyMetaToRaw(base, { dmg: 50, hp: 50, arDmg: 50 });
    out.rawSame = JSON.stringify(raw) === JSON.stringify(base);
    out.allMax = G.metaAllMaxed() === true;
    out.metaLevel = G.metaLevel('dmg') === 0;
    out.mul = [G.metaWeaponMul(base, G.WMAP.m4a1), G.metaDistMul(base, 5), G.metaDistArmorMul(base, 35), G.metaLowHpMul({ hp: 10, maxHp: 100, mods: base }, 'lowHpDmg')].every(x => x === 1);
    out.ach = G.ACHS ? G.ACHS.find(a => a.id === 'n_meta3') : null;
    if (out.ach) out.ach = { name: out.ach.name, desc: out.ach.desc };
    G.UI.openMeta();
    out.ui = document.getElementById('modalBody').innerText;
    out.btns = document.querySelectorAll('[data-act="buyMeta"]').length;
    G.UI.closeModal();
    return out;
  })())`));
  chk('随机强化养成数据与随机池已清空（META_UPS / BOT_META_POOL 长度为 0、成长上限 0）',
    s.metaUps === 0 && s.pool === 0 && s.growMax === 0, { metaUps: s.metaUps, pool: s.pool, growMax: s.growMax });
  chk('默认存档与当前存档均无 meta 字段，人机随机返回空、旧强化不换算属性',
    s.defMeta && s.sMeta && s.rollNull && s.rawSame && s.allMax && s.metaLevel && s.mul, s);
  chk('旧成就已改为 CP 累计成就（不再引用 meta）', s.ach && s.ach.name === '金库大亨' && /5000 CP/.test(s.ach.desc), s.ach);
  chk('强化养成弹窗仅提示已删除，无购买/升级按钮',
    /已删除/.test(s.ui) && s.btns === 0, { ui: s.ui, btns: s.btns });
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
