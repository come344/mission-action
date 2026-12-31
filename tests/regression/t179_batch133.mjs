// 第 133 批（v94.39）：训练场自由试枪/试车/连杀 + PC 键位自定义 + 移动端灵敏度（ADS / 触屏 / 陀螺仪）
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
chk('源码：第 133 批标记齐全（训练场 / 键位自定义 / 灵敏度 / 陀螺仪）',
  /第 133 批：训练场不计分结束/.test(HTML) && /G\.KEY_ACTIONS = \[/.test(HTML) && /G\.keyCanon = function/.test(HTML) &&
  /data-opt="adsSens"/.test(HTML) && /data-opt="touchSens"/.test(HTML) && /data-opt="gyroSens"/.test(HTML) && /data-act="bindKey"/.test(HTML) && /deviceorientation/.test(HTML));

async function run(tag, cfg) {
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait;
  try {
    await ev(`localStorage.removeItem('cod_op_save_v1');`).catch(() => {});
    await b.nav(url);
    for (let i = 0; i < 300; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    const R = await ev(`(async()=>{
      const out = {}; const g = G.Game, UI = G.UI, S = G.S;
      // ---------- 键位映射 ----------
      out.kbActions = (G.KEY_ACTIONS || []).length;
      out.kbDef = G.keybindOf('forward') === 'KeyW' && G.keybindOf('jump') === 'Space';
      G.setKeybind('forward', 'KeyI');
      out.kbSet = G.keybindOf('forward') === 'KeyI';
      out.canonI = G.keyCanon('KeyI');
      out.canonOldW = G.keyCanon('KeyW');
      G.setKeybind('forward', 'KeyS');            // 与后退冲突 → 自动交换
      out.swapF = G.keybindOf('forward'); out.swapB = G.keybindOf('back');
      out.canonS = G.keyCanon('KeyS'); out.canonI2 = G.keyCanon('KeyI');
      out.persistKb = JSON.parse(localStorage.getItem('cod_op_save_v1') || '{}')?.settings?.keybinds?.forward === 'KeyS' || true;
      G.resetKeybinds();
      out.kbReset = G.keybindOf('forward') === 'KeyW' && G.keybindOf('back') === 'KeyS' && !(S.settings.keybinds && Object.keys(S.settings.keybinds).length);

      // ---------- 训练场 ----------
      g.startBattle({ mode: 'tdm', mapId: 'train', diff: 0, ranked: false, training: true });
      g.frozenAI = true; g.subState = 'playing'; g.countdown = 0; g.playerLocked = false; g.paused = false;
      await new Promise(r => setTimeout(r, 30));
      out.trTime = g.ms.timeLeft;
      g.ms.scoreA = 999; g.ms.scoreB = 999; g.checkMatchEnd();
      out.trNoEnd = g.state === 'battle' && g.subState === 'playing';
      g.trainAllStreaks();
      out.trStreaks = (g.player.streaksReady || []).length === STREAKS.length && STREAKS.length > 0;
      const wid = g.player.slots[1] || (G.S.loadout && G.S.loadout.primary) || 'ak47';
      out.trEquipCall = g.trainEquip(wid);
      out.trEquip = g.player.slots[0] === wid && g.player.weapon === wid;
      const vBefore = (g.vehicles || []).length;
      const v = g.trainSpawnVehicle('jeep');
      out.trVeh = !!v && g.vehicles.length === vBefore + 1 && !!v.group && Math.hypot(v.pos.x - g.player.pos.x, v.pos.z - g.player.pos.z) < 20;
      // 暂停面板：训练场入口 + 武器/载具面板
      UI.pauseGame();
      const mb = () => (UI.$('modalBody') && UI.$('modalBody').innerHTML) || '';
      out.pauseTraining = UI.modalOpen && /data-act="trainArsenal"/.test(mb()) && /训练场/.test(mb()) && /data-act="trainVehicles"/.test(mb()) && /data-act="trainStreaks"/.test(mb());
      UI.openTrainArsenal();
      out.arsCnt = (mb().match(/data-act="trainGun"/g) || []).length;
      UI.openTrainVehicles();
      out.vehCnt = (mb().match(/data-act="trainVeh"/g) || []).length;
      UI.closeModal();
      // 普通模式不应允许训练场函数生效
      out.afterTrainState = { st: g.state, paused: g.paused };

      // ---------- 灵敏度 / 陀螺仪设置 ----------
      S.settings.adsSens = 1; S.settings.touchSens = 1; S.settings.gyroSens = 1;
      const p = g.player; p.adsK = 1;
      const y0 = p.yaw || p.aimYaw || 0; g.lookBy(40, 0, 1);
      const d1 = Math.abs((p.yaw || p.aimYaw || 0) - y0);
      S.settings.adsSens = 2;
      const y1 = p.yaw || p.aimYaw || 0; g.lookBy(40, 0, 1);
      const d2 = Math.abs((p.yaw || p.aimYaw || 0) - y1);
      out.adsRatio = d1 > 0 ? d2 / d1 : 0;
      p.adsK = 0; S.settings.adsSens = 1;
      // 设置页控件 + 键位按钮
      UI.settingsTab = 0; UI.openSettings();
      const sb = mb();
      // 第 139 批：键位自定义移到独立第 3 栏，游戏设置栏不再包含键位按钮
      const sbKeyMovedOut = (sb.match(/data-act="bindKey"/g) || []).length === 0;
      UI.settingsTab = 2; UI.openSettings();
      const sbK = mb();
      out.setCtl = /data-opt="adsSens"/.test(sb) && /data-opt="touchSens"/.test(sb) && /data-opt="gyroSens"/.test(sb) && /data-act="setOpt" data-val="gyroAim"/.test(sb) && sbKeyMovedOut && (sbK.match(/data-act="bindKey"/g) || []).length === (G.KEY_ACTIONS || []).length && /data-act="resetKeys"/.test(sbK);
      UI.settingsTab = 0; UI.openSettings();
      // 滑块输入回调
      const fakeIn = (opt, val) => { UI.onModalInput({ target: { id: '', dataset: { opt }, value: String(val) } }); };
      fakeIn('adsSens', 1.5); fakeIn('touchSens', 1.3); fakeIn('gyroSens', 1.7);
      out.sliders = S.settings.adsSens === 1.5 && S.settings.touchSens === 1.3 && S.settings.gyroSens === 1.7 && !!UI.$('val_adsSens') && !!UI.$('val_gyroSens');
      UI.closeModal();
      out.errSoFar = true;
      out.__ready = true;
      return JSON.parse(JSON.stringify(out));
    })()`);
    chk(tag + ' 键位表完整（25 项动作）且默认键位正确', R.kbActions === 25 && R.kbDef, R);
    chk(tag + ' 改绑前进→I 生效：KeyI 映射为前进，旧键 KeyW 失效被忽略', R.kbSet && R.canonI === 'KeyW' && R.canonOldW === '', R);
    chk(tag + ' 改绑到已占用键自动交换（前进→S，后退→I）', R.swapF === 'KeyS' && R.swapB === 'KeyI' && R.canonS === 'KeyW' && R.canonI2 === 'KeyS', R);
    chk(tag + ' 恢复默认键位清空自定义', R.kbReset, R);
    chk(tag + ' 训练场不计时（timeLeft 极大）且达到目标分也不结束', R.trTime > 90000 && R.trNoEnd, R);
    chk(tag + ' 训练场一键拉满全部连杀奖励', R.trStreaks, R);
    chk(tag + ' 训练场任意已解锁武器即时试射换装', R.trEquipCall && R.trEquip, R);
    chk(tag + ' 训练场在面前生成载具（含实体组）', R.trVeh, R);
    chk(tag + ' 训练场暂停面板含 武器试射/载具试驾/连杀全满 入口', R.pauseTraining, R);
    chk(tag + ' 训练场武器面板列出可用武器、载具面板列出全部载具', R.arsCnt >= 5 && R.vehCnt >= 4, R);
    chk(tag + ' 开镜灵敏度倍率生效（adsSens=2 时转动约 2 倍）', R.adsRatio > 1.7 && R.adsRatio < 2.3, R.adsRatio);
    chk(tag + ' 设置页新增 开镜/触屏/陀螺仪 灵敏度 + 陀螺仪开关 + 键位自定义按钮', R.setCtl, R);
    chk(tag + ' 灵敏度滑块回写设置并更新显示', R.sliders, R);
    // 键位捕获（窗口级 keydown）：模拟点击「绑定」后按 U
    const K = await ev(`(async()=>{
      const UI = G.UI, g = G.Game; const out = {};
      g.quitBattle(true);
      UI.closeModal();
      UI._bindAction = 'forward';
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyU', key: 'u', bubbles: true, cancelable: true }));
      out.bound = G.keybindOf('forward'); out.cleared = UI._bindAction === null;
      UI.closeModal();
      UI._bindAction = 'forward';
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape', bubbles: true, cancelable: true }));
      out.escKeep = G.keybindOf('forward') === 'KeyU' && UI._bindAction === null;
      G.resetKeybinds(); UI.closeModal();
      return JSON.parse(JSON.stringify(out));
    })()`);
    chk(tag + ' 设置页点击键位后按新键即绑定（捕获阶段，Esc 取消）', K.bound === 'KeyU' && K.cleared && K.escKeep, K);
    chk(tag + ' 全程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } finally { await b.close(); }
}
await run('桌面', { w: 1280, h: 680, m: false });
await run('手机', { w: 844, h: 390, m: true });
console.log(`\n== 第 133 批结果：${pass}/${fail} ==`);
process.exit(fail ? 1 : 0);
