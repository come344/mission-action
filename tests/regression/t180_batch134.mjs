// 第 134 批（v94.40）：训练场单一地图「训练基地」160×160 扩容 + 进入/手动重置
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
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info === undefined ? null : info).slice(0, 1200))); if (ok) pass++; else fail++; };
chk('源码：第 134 批训练场扩容与锁定标记存在',
  /id: 'train', name: '训练基地', size: 160/.test(HTML) && /第 134 批：训练基地扩容为 160×160 载具训练场/.test(HTML) &&
  /第 134 批：训练场锁定为单地图/.test(HTML) && /第 134 批：训练场只有一张图/.test(HTML) && /data-act="trainReset"/.test(HTML));

async function run(tag, cfg) {
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait;
  try {
    await ev(`localStorage.removeItem('cod_op_save_v1');`).catch(() => {});
    await b.nav(url);
    for (let i = 0; i < 300; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    const R = await ev(`(async()=>{
      const out = {}; const g = G.Game, UI = G.UI;
      // 地图元数据
      const m = G.MMAPD.train;
      out.meta = { size: m && m.size, sub: m && m.sub, name: m && m.name };
      // 普通部署页仍可多图多模式自选
      UI.openDeploy('tdm', { ranked: false });
      out.normalMaps = document.querySelectorAll('#mapChips .chip').length;
      out.normalModes = document.querySelectorAll('#modeChips .chip').length;
      // 训练场入口：锁定唯一地图 + 唯一模式 + 隐藏难度下拉
      UI.openDeploy('tdm', { training: true, mapId: 'train', diff: 0 });
      const d = UI.deploy;
      out.deploy = { mode: d.mode, mapId: d.mapId, diff: d.diff, training: d.training };
      out.trMapChips = Array.from(document.querySelectorAll('#mapChips .chip')).map(x => x.dataset.map);
      out.trModeChips = Array.from(document.querySelectorAll('#modeChips .chip')).map(x => x.dataset.mode);
      out.trDiffHidden = UI.$('diffDrop') ? (UI.$('diffDrop').style.display === 'none') : false;
      out.trMapName = (UI.$('dpMapName') && UI.$('dpMapName').textContent) || '';
      out.trSub = (UI.$('dpMapSub') && UI.$('dpMapSub').textContent) || '';
      // 强行传别的图/模式/难度也必须锁定到训练基地
      g.startBattle({ mode: 'dom', mapId: 'desert', diff: 2, ranked: false, training: true });
      g.frozenAI = true; g.subState = 'playing'; g.countdown = 0; g.playerLocked = false; g.paused = false;
      await new Promise(r => setTimeout(r, 60));
      out.force = { mode: g.cfg.mode, mapId: g.cfg.mapId, diff: g.cfg.diff, size: g.map && g.map.size, state: g.state };
      out.openNav = !!(g.map && g.map.nav && g.map.nav.nearestOpen);
      out.timeInf = g.ms.timeLeft > 90000;
      // 大图里生成各种载具（含坦克与直升机）都应成功且落在开放地面附近
      const ids = ['jeep', 'tank', 'heli'].filter(id => (typeof VEHICLES !== 'undefined') && VEHICLES.some(v => v.id === id));
      out.veh = {};
      for (const id of ids) { const v = g.trainSpawnVehicle(id); out.veh[id] = !!(v && v.group && isFinite(v.pos.x) && Math.abs(v.pos.x) < 85 && Math.abs(v.pos.z) < 85); }
      // 手动重置：玩家扣血 + 离开原位 + 生成载具后点击「重置训练场」
      const p = g.player; p.hp = 12; const oldX = p.pos.x; p.pos.x = Math.min(60, oldX + 30); p.pos.z = 20;
      const vBefore = g.vehicles.length, cfg0 = Object.assign({}, g.cfg);
      UI.pauseGame();
      const rbtn = document.querySelector('#modalBody [data-act="trainReset"]');
      out.hasResetBtn = !!rbtn;
      if (rbtn) rbtn.click();
      await new Promise(r => setTimeout(r, 260));
      const p2 = g.player;
      out.reset = { state: g.state, training: !!(g.cfg && g.cfg.training), mode: g.cfg && g.cfg.mode, mapId: g.cfg && g.cfg.mapId,
        hpFull: !!(p2 && p2.hp >= (p2.maxHp || 100) - 0.01), vehicles: (g.vehicles || []).length, timeInf: g.ms && g.ms.timeLeft > 90000,
        modalClosed: !UI.modalOpen, vBefore };
      out.err = null;
      return JSON.parse(JSON.stringify(out));
    })()`);
    chk(tag + ' 训练基地已扩容为 160×160（名称/副标题更新）', R.meta.size === 160 && R.meta.name === '训练基地' && /160 × 160/.test(R.meta.sub), R.meta);
    chk(tag + ' 普通部署页按本模式推荐地图池展示（第 177 批：多张但少于全量标准地图）且仍可选多个模式', R.normalMaps >= 5 && R.normalMaps < 39 && R.normalModes >= 5, R);
    chk(tag + ' 训练场入口只显示唯一地图「训练基地」+ 唯一模式 TDM，隐藏难度下拉', R.trMapChips.length === 1 && R.trMapChips[0] === 'train' && R.trModeChips.length === 1 && R.trModeChips[0] === 'tdm' && R.trDiffHidden && R.deploy.mapId === 'train' && R.deploy.mode === 'tdm' && R.deploy.diff === 0, R);
    chk(tag + ' 部署页训练场标题显示 160×160 训练基地', R.trMapName === '训练基地' && /160/.test(R.trSub), { n: R.trMapName, s: R.trSub });
    chk(tag + ' 强行传别的图/模式/难度进入训练场仍锁定 训练基地·TDM·新兵', R.force.mode === 'tdm' && R.force.mapId === 'train' && R.force.diff === 0 && R.force.size === 160 && R.force.state === 'battle', R.force);
    chk(tag + ' 扩容地图导航可用、训练不计时、大图内生成 jeep / tank / heli 全部成功', R.openNav && R.timeInf && Object.values(R.veh).length >= 2 && Object.values(R.veh).every(Boolean), R.veh);
    chk(tag + ' 暂停面板有「重置训练场」：点击后重新开一场满血、无旧载具、不计时的全新训练场', R.hasResetBtn && R.reset.state === 'battle' && R.reset.training && R.reset.mode === 'tdm' && R.reset.mapId === 'train' && R.reset.hpFull && R.reset.vehicles === 0 && R.reset.timeInf && R.reset.modalClosed, R.reset);
    chk(tag + ' 全程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } finally { await b.close(); }
}
await run('桌面', { w: 1280, h: 680, m: false });
await run('手机', { w: 844, h: 390, m: true });
console.log(`\n== 第 134 批结果：${pass}/${fail} ==`);
process.exit(fail ? 1 : 0);
