// 第 153 批（v94.59）：删除生存模式；第 180 批（v94.86）：删除感染模式——MODES/MMAP 仅 15 种模式、大厅与部署页入口/文案同步、无感染/生存残留；正常模式可进入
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
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info === undefined ? null : info).slice(0, 1600))); if (ok) pass++; else { fail++; fails.push(n); } };

const MODES_SRC = (HTML.match(/const MODES = \[([\s\S]*?)\n\];/) || ['', ''])[1];
chk('源码：MODES 已移除 surv 与 infect（15 个模式定义），快速匹配文案同步 15 种模式 · 52 张地图',
  MODES_SRC.length > 0 && !/id:\s*'surv'/.test(MODES_SRC) && !/id:\s*'infect'/.test(MODES_SRC) && !/updateInfect\(dt\)/.test(HTML) && !/_infectConvert/.test(HTML)
  && /选择模式与地图 · 15 种模式 · 52 张地图/.test(HTML)
  && !/选择模式与地图 · 16 种模式/.test(HTML)
  && !/qchip\[data-mode="surv"\]/.test(HTML));
chk('源码：生存模式相关任务/成就/名片解锁/统计文案已清理（周常/日常/成就/名片/战绩面板无残留）',
  !/生存模式撑过 3 波/.test(HTML) && !/本周生存模式撑过 20 波/.test(HTML) && !/survWave|wk_surv/.test(HTML)
  && !/生存最高波|生存每波 \+4|生存 4 波|生存 2 波|生存 3 波/.test(HTML)
  && /key: 'knifeKills', label: '使用近战武器击杀 2 人'/.test(HTML)
  && /key: 'wk_score', label: '本周累计据点\/热点得分 1000 分'/.test(HTML)
  && /id: 'streak15', name: '连杀狂人'/.test(HTML) && /id: 'kills600', name: '传奇射手'/.test(HTML));

async function run(tag, cfg) {
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait;
  try {
    await ev(`localStorage.removeItem('cod_op_save_v1');`).catch(() => {});
    await b.nav(url);
    for (let i = 0; i < 300; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    chk(tag + ' 启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

    const R = await ev(`(async()=>{
      const out = {};
      out.modes = G.MODES.length; out.ids = G.MODES.map(m => m.id);
      out.mmapHasSurv = !!G.MMAP.surv; out.modeHasSurv = G.MODES.some(m => m.id === 'surv' || /生存/.test(m.name + m.desc));
      out.mmapHasInfect = !!G.MMAP.infect; out.modeHasInfect = G.MODES.some(m => m.id === 'infect' || /感染/.test(m.name + m.desc)); out.modeMapsHasInfect = !!G.MODE_MAPS.infect; out.infectMaps = G.modeMaps('infect').length;
      out.quickBtn = (document.querySelector('#btnQuick span') || {}).textContent || '';
      G.UI.openDeploy('tdm', { randomMap: true });
      out.deploy = { n: document.querySelectorAll('#modeChips .chip').length, ids: [...document.querySelectorAll('#modeChips .chip')].map(x => x.dataset.mode),
        hasSurv: !!document.querySelector('#modeChips .chip[data-mode="surv"]'), hasInfect: !!document.querySelector('#modeChips .chip[data-mode="infect"]'), mode: G.UI.deploy.mode };
      G.UI.closeModal();
      out.cards = G.CARDS.length; out.cardSurv = G.CARDS.filter(c => /生存/.test((c.tag || '') + (c.name || '') + (c.title || ''))).length;
      const cu = G.cardsUnlocked({ kills: 100, rank: 1, bestWinStreak: 0, rp: 0, headshots: 0, bestWave: 0 });
      out.cardUnlock = { frost: cu.includes('frostbyte'), magic0: G.cardsUnlocked({ kills: 19, rank: 1, bestWinStreak: 0, rp: 0, headshots: 0, bestWave: 999 }).includes('magical'),
        magic20: cu.includes('magical'), crimson80: cu.includes('crimsonmoon') };
      out.achs = G.ACHS.length; out.achSurv = G.ACHS.filter(a => /生存模式|求生意志|绝地幸存者/.test((a.name || '') + (a.desc || ''))).length;
      out.achNew = !!(G.ACHS.find(a => a.id === 'streak15') && G.ACHS.find(a => a.id === 'kills600'));
      out.daily = (G.ensureDaily().items || []).map(it => it.label);
      out.weekly = (G.ensureWeekly().items || []).map(it => it.label);
      out.noSurvTask = [...out.daily, ...out.weekly].every(x => !/生存/.test(x));
      // 正常模式仍可进入：快速一局团队死斗
      G.Game.startBattle({ mode: 'tdm', mapId: 'desert', diff: 1, ranked: false });
      out.tdmState = G.Game.state; out.tdmMode = G.Game.mode; out.tdmActors = (G.Game.actors || []).length;
      return JSON.parse(JSON.stringify(out));
    })()`);

    chk(tag + ' 模式池：仅 15 种模式，MODES/MMAP/MODE_MAPS 无 surv 与 infect，快速匹配大厅文案已同步 15 种模式 · 52 张地图',
      R.modes === 15 && !R.modeHasSurv && !R.mmapHasSurv && !R.modeHasInfect && !R.mmapHasInfect && !R.modeMapsHasInfect && R.infectMaps === 0 && R.ids.length === 15 && R.ids.join(',') === 'tdm,dom,sd,koth,kc,ffa,gg,sniper,melee,pistol,shotgun,roulette,war,armor,guard'
      && /15 种模式 · 52 张地图/.test(R.quickBtn), R);
    chk(tag + ' 部署页：模式条 15 个、无生存/感染模式可选，默认可选团队死斗',
      R.deploy.n === 15 && R.deploy.ids.length === 15 && !R.deploy.hasSurv && !R.deploy.hasInfect && !R.deploy.ids.includes('surv') && !R.deploy.ids.includes('infect') && R.deploy.mode === 'tdm', R.deploy);
    chk(tag + ' 名片/成就：总数不变（372 名片 / 130 成就），无生存模式文案；3 张旧生存解锁名片改按累计击杀解锁',
      R.cards === 372 && R.cardSurv === 0 && R.achs === 130 && R.achSurv === 0 && R.achNew
      && R.cardUnlock.frost && !R.cardUnlock.magic0 && R.cardUnlock.magic20 && R.cardUnlock.crimson80, { cards: R.cards, cardSurv: R.cardSurv, achs: R.achs, achSurv: R.achSurv, achNew: R.achNew, cu: R.cardUnlock });
    chk(tag + ' 日常/周常任务池已替换生存波次任务（无「生存」任务项）', R.noSurvTask && R.daily.length === 3 && R.weekly.length === 3, { daily: R.daily, weekly: R.weekly });
    chk(tag + ' 正常模式可进入：团队死斗开战成功、参战人员生成', R.tdmState === 'battle' && R.tdmMode === 'tdm' && R.tdmActors >= 2, { state: R.tdmState, mode: R.tdmMode, actors: R.tdmActors });
    await wait(100);
    await b.shot(DIR + 't198_menu_' + (cfg.m ? 'mb' : 'pc') + '.png');
    chk(tag + ' 全流程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } catch (e) {
    console.log('  EXCEPTION ' + (e.stack || e.message)); fail++; fails.push(tag + ':exception:' + e.message);
  } finally { await b.close(); }
}
await run('桌面', { w: 1280, h: 680, m: false });
await run('手机', { w: 844, h: 390, m: true });
console.log(`\n== 第 153 批结果：${pass}/${fail} ==`);
if (fail) console.log('FAILS:', fails);
process.exit(fail ? 1 : 0);
