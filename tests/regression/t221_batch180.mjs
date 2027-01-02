// 第 180 批（v94.86）：彻底删除感染者模式（MODES / MMAP / MODE_MAPS / NO_SKILL_MODES / 逻辑 / 部署页 / 静态文案 / 地图池）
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

const MODES_SRC = (HTML.match(/const MODES = \[([\s\S]*?)\n\];/) || ['', ''])[1];
chk('源码：MODES 无 surv / infect（15 个模式定义），感染相关逻辑、变量与文案全部清除',
  MODES_SRC.length > 0 && !/id:\s*'surv'/.test(MODES_SRC) && !/id:\s*'infect'/.test(MODES_SRC)
  && !/infect/.test(HTML) && !/感染/.test(HTML)
  && !/updateInfect|_infectSpeed|_infectConvert|ms\.infect/.test(HTML));
chk('源码：静态文案同步「15 种模式 · 52 张地图」，无「16 种模式」残留',
  /选择模式与地图 · 15 种模式 · 52 张地图/.test(HTML) && !/选择模式与地图 · 16 种模式/.test(HTML));

async function run(tag, cfg) {
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait;
  try {
    await ev(`localStorage.removeItem('cod_op_save_v1');`).catch(() => {});
    await b.nav(url);
    for (let i = 0; i < 320; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    chk(tag + ' 启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

    const R = JSON.parse(await ev(`JSON.stringify((()=>{
      const out = {};
      out.modes = G.MODES.length; out.ids = G.MODES.map(m => m.id);
      out.hasInfectMode = G.MODES.some(m => m.id === 'infect');
      out.hasInfectMap = !!G.MMAP.infect; out.hasInfectMeta = !!G.MMAPD.infect;
      out.hasInfectPool = !!G.MODE_MAPS.infect; out.infectPoolLen = G.modeMaps('infect').length;
      out.poolKeys = Object.keys(G.MODE_MAPS).length;
      out.noSkillInfect = (G.NO_SKILL_MODES || []).includes('infect');
      out.weaponInfect = !!(G.MODE_WEAPON && G.MODE_WEAPON.infect);
      out.maps = G.MAPS.length; out.std = G.STD_MAPS.length; out.armor = G.ARMOR_MAPS.length; out.war = G.WAR_MAPS.length;
      out.quick = (document.querySelector('#btnQuick span') || {}).textContent || '';
      G.UI.openDeploy('tdm', { randomMap: true });
      out.deploy = { n: document.querySelectorAll('#modeChips .chip').length,
        ids: [...document.querySelectorAll('#modeChips .chip')].map(x => x.dataset.mode),
        hasInfect: !!document.querySelector('#modeChips .chip[data-mode="infect"]'), mode: G.UI.deploy.mode };
      // 非法模式入口：部署页回退团队死斗
      G.UI.openDeploy('infect', { randomMap: true });
      out.fallback = { mode: G.UI.deploy.mode, hasInfect: !!document.querySelector('#modeChips .chip[data-mode="infect"]'), n: document.querySelectorAll('#modeChips .chip').length };
      G.UI.closeModal();
      return out;
    })())`));

    chk(tag + ' 模式池：MODES 15 项且无 infect；MMAP / MMAPD / MODE_MAPS / MODE_WEAPON / NO_SKILL_MODES 均无 infect 残留',
      R.modes === 15 && !R.hasInfectMode && R.ids.join(',') === 'tdm,dom,sd,koth,kc,ffa,gg,sniper,melee,pistol,shotgun,roulette,war,armor,guard'
      && !R.hasInfectMap && !R.hasInfectMeta && !R.hasInfectPool && R.infectPoolLen === 0 && R.poolKeys === 15
      && !R.noSkillInfect && !R.weaponInfect, R);
    chk(tag + ' 全量地图与推荐池其他模式不受影响：52 张（标准 40 / 装甲 12 / 大战场 11），推荐池 15 键',
      R.maps === 52 && R.std === 40 && R.armor === 12 && R.war === 11 && R.poolKeys === 15, { maps: R.maps, std: R.std, armor: R.armor, war: R.war });
    chk(tag + ' 大厅文案与部署页：15 种模式、模式条 15 个无感染模式，openDeploy("infect") 回退到团队死斗',
      /15 种模式 · 52 张地图/.test(R.quick) && R.deploy.n === 15 && R.deploy.ids.length === 15 && !R.deploy.hasInfect && R.deploy.mode === 'tdm'
      && R.fallback.mode === 'tdm' && !R.fallback.hasInfect && R.fallback.n === 15, { quick: R.quick, deploy: R.deploy, fallback: R.fallback });

    const B = JSON.parse(await ev(`JSON.stringify((()=>{
      const out = {}; const g = G.Game; const before = g.state;
      g.startBattle({ mode:'infect', mapId:'desert', diff:1, ranked:false });
      out.reject = { before, after:g.state, mode:g.mode || null };
      g.quitBattle(true);
      g.startBattle({ mode:'guard', mapId:'desert', diff:1, ranked:false });
      out.guard = { state:g.state, mode:g.mode, actors:g.actors.length, guard:!!g.ms.guard };
      g.quitBattle(true);
      g.startBattle({ mode:'tdm', mapId:'desert', diff:1, ranked:false });
      out.tdm = { state:g.state, mode:g.mode, actors:g.actors.length };
      return out;
    })())`));
    chk(tag + ' 运行时入口：startBattle({mode:"infect"}) 被拒绝（不进入战场）；守卫战与团队死斗仍可正常开局',
      B.reject.before === B.reject.after && B.reject.mode !== 'infect'
      && B.guard.state === 'battle' && B.guard.mode === 'guard' && B.guard.guard && B.guard.actors >= 4
      && B.tdm.state === 'battle' && B.tdm.mode === 'tdm' && B.tdm.actors >= 8, B);

    // 部署页截图（PC / 手机）供验收
    await ev(`G.Game.quitBattle(true); if (G.UI.closeModal) G.UI.closeModal(); G.UI.openDeploy('tdm', { randomMap:true });`);
    await wait(180);
    await b.shot(DIR + 't221_deploy_modes_' + (cfg.m ? 'mb' : 'pc') + '.png');
    chk(tag + ' 全流程无脚本错误', b.errors.length === 0, b.errors.slice(0, 4));
  } catch (e) {
    console.log('  EXCEPTION ' + (e.stack || e.message)); fail++; fails.push(tag + ':exception:' + e.message);
  } finally { await b.close(); }
}
await run('桌面', { w: 1280, h: 680, m: false });
await run('手机', { w: 844, h: 390, m: true });
console.log(`\n== 第 180 批结果：${pass}/${fail} ==`);
if (fail) console.log('FAILS:', fails);
process.exit(fail ? 1 : 0);
