// 第 137 批（v94.43）：全部 9 种连杀技能独立音效 + 独立语音 + 独立开火/落点音
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
const __HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__HERE, '../..');
const FILE = path.join(ROOT, '使命行动.html');
const url = pathToFileURL(FILE).href;
const HTML = fs.readFileSync(FILE, 'utf8');
let pass = 0, fail = 0;
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info === undefined ? null : info).slice(0, 1400))); if (ok) pass++; else fail++; };
chk('源码：9 连杀各自独立部署音效 + 独立语音 streak_* + 专属开火/落点音效存在',
  ['sonar', 'counteruav', 'turret', 'heli', 'emp', 'drones', 'mortar', 'arty', 'jet', 'flamer', 'laser'].every(n => new RegExp("sfx\\('" + n + "'\\)").test(HTML)) &&
  ['streak_uav', 'streak_counteruav', 'streak_sentry', 'streak_heli', 'streak_emp', 'streak_drones', 'streak_mortar', 'streak_arty', 'streak_airstrike', 'streak_flamer', 'streak_laser'].every(k => new RegExp(k + ": \\{").test(HTML)) &&
  /case 'flamer':/.test(HTML) && /case 'flamerFire':/.test(HTML) && /case 'laser':/.test(HTML) && /case 'laserBeam':/.test(HTML) &&
  /case 'counteruav':/.test(HTML) && /case 'sentryFire':/.test(HTML) && /case 'heliGun':/.test(HTML) && /case 'droneZap':/.test(HTML) &&
  /case 'mortarBoom':/.test(HTML) && /case 'artyBoom':/.test(HTML) && /case 'airstrikeBoom':/.test(HTML) &&
  /sfx\('sentryFire'\)/.test(HTML) && /sfx\('heliGun'\)/.test(HTML) && /sfx\('droneZap'\)/.test(HTML) && /sfx\('counteruav'\)/.test(HTML));

async function run(tag, cfg) {
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait;
  try {
    await ev(`localStorage.removeItem('cod_op_save_v1');`).catch(() => {});
    await b.nav(url);
    for (let i = 0; i < 300; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    const R = await ev(`(async()=>{
      const out = {}; const g = G.Game, UI = G.UI;
      g.startBattle({ mode: 'tdm', mapId: 'train', diff: 0, training: true });
      g.frozenAI = true; g.subState = 'playing'; g.countdown = 0; g.playerLocked = false; g.paused = false;
      await new Promise(r => setTimeout(r, 60));
      const p = g.player; const foe = g.trainAddBot(1); foe.pos.set(p.pos.x + 8, 0, p.pos.z); foe.alive = true; foe.hp = 100;
      const rec = [], vr = [];
      const oldS = window.sfx, oldV = G.voiceSay;
      window.sfx = (n, o) => { rec.push(n); };
      G.voiceSay = (v, k, d) => { vr.push(k); };
      const EXPECT = { uav: 'sonar', counteruav: 'counteruav', sentry: 'turret', heli: 'heli', emp: 'emp', drones: 'drones', mortar: 'mortar', arty: 'arty', airstrike: 'jet', flamer: 'flamer', laser: 'laser' };
      out.items = {};
      for (const s of STREAKS) {
        rec.length = 0; vr.length = 0;
        p.alive = true; p.hp = 100; p.medT = 0; p.playerLocked = false;
        g.skillLockUntil = 0; g.globalSkillUntil = 0; g.lastAutoStreak = -99;
        p.streaksReady = [s.id];
        g.useStreak(true);
        out.items[s.id] = { sfx: rec.slice(), voice: vr.slice(), used: !p.streaksReady.includes(s.id), expect: EXPECT[s.id] };
        // 清掉残留的支援物，避免影响下一个技能
        g.turrets = []; g.helis = []; g.drones = []; g.jets = []; g.artillery = []; g.flamers = []; g.lasers = [];
      }
      out.ids = STREAKS.map(s => s.id);
      out.n = STREAKS.length;
      // 落点爆炸音：炮火支援 / 迫击炮 / 战机空袭 / 普通 boom 各不相同
      out.boom = {};
      for (const wid of ['streak_arty', 'streak_mortar', 'streak_airstrike', 'rpg7']) {
        rec.length = 0; g.explodeAt(p.pos.x + 200, 0.4, p.pos.z + 200, 0.2, 0.1, p, wid, { explosive: true, fx: 0.1 });
        out.boom[wid] = rec.slice();
      }
      window.sfx = oldS; G.voiceSay = oldV;
      // 音效合成器真跑一遍全部新 case 不报错
      out.casesRun = [];
      for (const nm of ['sonar', 'counteruav', 'turret', 'heli', 'emp', 'drones', 'mortar', 'arty', 'jet', 'sentryFire', 'heliGun', 'droneZap', 'mortarBoom', 'artyBoom', 'airstrikeBoom', 'flamer', 'flamerFire', 'laser', 'laserBeam']) {
        try { oldS(nm); out.casesRun.push(nm); } catch (e) { out.err = String(e); }
      }
      return JSON.parse(JSON.stringify(out));
    })()`);
    chk(tag + ' 连杀技能总数 11（新增 flamer / laser）', R.n === 11 && R.ids.length === 11 && R.ids.includes('flamer') && R.ids.includes('laser'), { n: R.n, ids: R.ids });
    const missing = [];
    for (const id of R.ids) { const it = R.items[id]; if (!it || !it.used || it.sfx.indexOf(it.expect) < 0 || it.voice.indexOf('streak_' + id) < 0) missing.push({ id, it }); }
    chk(tag + ' 11 种连杀释放后各自播放独立部署音效 + 独立语音播报 streak_<id>', missing.length === 0, missing);
    const depSfx = R.ids.map(id => R.items[id].expect), vlines = R.ids.map(id => R.items[id].voice[0]);
    chk(tag + ' 11 种部署音效互不相同、11 条语音播报互不相同', new Set(depSfx).size === 11 && new Set(vlines).size === 11, { depSfx, vlines });
    chk(tag + ' 三种炮击落点爆炸音互不相同且不同于普通爆炸 boom',
      (R.boom['streak_arty'] || []).includes('artyBoom') && (R.boom['streak_mortar'] || []).includes('mortarBoom') && (R.boom['streak_airstrike'] || []).includes('airstrikeBoom') &&
      (R.boom['rpg7'] || []).includes('boom') && !(R.boom['rpg7'] || []).includes('artyBoom'), R.boom);
    chk(tag + ' 新音效合成 case 全部可播放无报错（含专属开火音、落点爆炸音、重型喷火器 / 天基激光炮音）', R.casesRun.length === 19 && !R.err, { n: R.casesRun && R.casesRun.length, err: R.err });
    chk(tag + ' 全程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } finally { await b.close(); }
}
await run('桌面', { w: 1280, h: 680, m: false });
await run('手机', { w: 844, h: 390, m: true });
console.log(`\n== 第 137 批结果：${pass}/${fail} ==`);
process.exit(fail ? 1 : 0);
