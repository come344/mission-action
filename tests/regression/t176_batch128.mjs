// 第 128 批（v94.34）：大战场三项升级 —— 三方据点拉锯 / 通缉令 / 空投武器箱
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
const __HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__HERE, '../..');
const FILE = path.join(ROOT, '使命行动.html');
const url = pathToFileURL(FILE).href;
const HTML = fs.readFileSync(FILE, 'utf8');
const J = s => JSON.parse(s);
let pass = 0, fail = 0;
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info === undefined ? null : info).slice(0, 1400))); if (ok) pass++; else fail++; };
chk('源码：大战场据点 / 通缉令 / 空投武器箱均已写入', /第 128 批：大战场·三方据点拉锯/.test(HTML) && /captureWarZone\(/.test(HTML) && /warWanted/.test(HTML) && /CRATE_POOL/.test(HTML) && /大战场通缉令/.test(HTML));
chk('源码：据点 HUD 显示占点数量与通缉标记、小地图绘制大战场据点', /占' \+ zo\[i\]/.test(HTML) && /wb\.wanted/.test(HTML) && /G_\.mode === 'war' && map\.zones/.test(HTML));

async function run(tag, cfg) {
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait;
  try {
    await ev(`localStorage.removeItem('cod_op_save_v1');`).catch(() => {});
    await b.nav(url);
    for (let i = 0; i < 300; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    const R = J(await ev(`JSON.stringify((()=>{
      const g = G.Game;
      g.startBattle({ mode: 'war', mapId: 'island', diff: 1, ranked: false, training: false });
      g.frozenAI = true; g.subState = 'playing'; g.countdown = 0; g.playerLocked = false; g.paused = false;
      const out = { target: g.ms.target, timeLeft: Math.round(g.ms.timeLeft) };
      const zs = g.map.zones || [];
      out.zones = zs.length; out.big = !!g.map.big;
      out.allNeutral = zs.every(z => z.owner === -1);
      out.allMesh = zs.every(z => !!(z.mesh && z.mesh.grp && z.mesh.grp.parent === g.wzGroup));
      out.names = zs.map(z => z.name).join('');
      const S = g.map.size, p = g.player;
      // 把人机挪到角落，玩家单人站 A 点
      for (const a of g.actors) if (a !== p) { a.pos.x = S * 0.43; a.pos.z = S * 0.43; a.alive = true; }
      p.alive = true; p.hp = p.maxHp;
      const zA = zs[0];
      p.pos.x = zA.x; p.pos.z = zA.z;
      const sc0 = (g.ms.warScores || [0,0,0]).slice();
      g.ms.warZoneTick = 0;
      for (let i = 0; i < 26; i++) g.updateWarZones(0.5);
      out.zoneAOwner = zA.owner;
      out.capGain = g.ms.warScores[0] - sc0[0];
      out.zoneAColor = zA.mesh ? zA.mesh.ringMat.color.getHex() : 0;
      // 据点持续产分：玩家离开后 3.1 秒，每个已占据点 +1
      p.pos.x = S * 0.43; p.pos.z = S * 0.43;
      g.ms.warZoneTick = 0;
      const sc1 = g.ms.warScores.slice();
      g.updateWarZones(3.1);
      out.tickGain = g.ms.warScores[0] - sc1[0];
      out.ownCount = zs.filter(z => z.owner === 0).length;
      // 通缉令：领先 ≥10 触发，差距缩到 <7 解除
      g.ms.warZoneTick = 0;
      g.ms.warScores = [30, 12, 8]; g.ms.warWanted = -1; g.updateWarZones(0.01);
      out.wantedOn = g.ms.warWanted;
      g.ms.warScores = [30, 25, 8]; g.updateWarZones(0.01);
      out.wantedOff = g.ms.warWanted;
      // 通缉击杀额外 +2（基础 +1 → 共 +3）
      g.ms.warScores = [10, 20, 5]; g.ms.warWanted = 1;
      const victim = g.actors.find(a => a.isBot && a.team === 1 && a !== p);
      let beforeKill = g.ms.warScores[0];
      try { victim.alive = true; g.onKill(p, victim, {}); } catch (e) { out.killErr = String(e); }
      out.bountyDelta = g.ms.warScores[0] - beforeKill;
      // 空投武器箱
      g.airdrop = null; g.nextAirdropT = 0; g.ms.warZoneTick = 0;
      g.spawnAirdrop();
      out.airdropWar = !!(g.airdrop && g.airdrop.war);
      out.airdropBeam = !!(g.airdrop && g.airdrop.beam);
      if (g.airdrop) {
        const ad = g.airdrop; p.pos.x = ad.x; p.pos.z = ad.z; p.alive = true; p.hp = 100;
        const adBefore = g.ms.warScores[0], wBefore = p.weapon;
        g.takeAirdrop(p, ad);
        out.crateGain = g.ms.warScores[0] - adBefore;
        out.crateWeapon = p.weapon; out.wasWeapon = wBefore;
        out.cratePool = ['m249','groza','mk14','awm','barrett','rpg7','at4'].indexOf(p.weapon) >= 0;
        out.cratePicked = !!(p.pickedSlots && p.pickedSlots.some(Boolean));
        out.crateAmmoFull = p.slotStates.every((st, i) => { const d = p.defForSlot(i); return !d || d.melee || (st.mag === d.mag && st.res === d.res); });
      }
      // 人机据点目标
      const bot = g.actors.find(a => a.isBot && a.team === 2 && a.alive);
      if (bot) out.botZone = !!g.pickWarZoneFor(bot);
      // 小地图通缉暴露：通缉方全员可见，非通缉方静默不显示
      if (bot && G.minimapEnemyShow) {
        p.scanT = 0; p.uavT = 0; bot.lastFireT = -99; g.time = 50;
        g.ms.warWanted = 2; out.showWanted = G.minimapEnemyShow(p, bot);
        g.ms.warWanted = 1; out.showNotWanted = G.minimapEnemyShow(p, bot);
      }
      return out;
    })())`));
    chk(tag + ' 大战场目标分已提高到 300、时长 600 秒（避免据点产分导致过快结束）', R.target === 300 && R.timeLeft === 600, R);
    chk(tag + ' 大战场 5 个中立据点已生成（A~E，含 3D 圈与字母）', R.zones === 5 && R.big && R.allNeutral && R.allMesh && R.names === 'ABCDE', R);
    chk(tag + ' 单独占点成功并 +2 分、圈变色为蓝方', R.zoneAOwner === 0 && R.capGain >= 2 && R.zoneAColor === 0x3ad7ff, R);
    chk(tag + ' 已占据点每 3 秒产 1 分（按占据点数）', R.ownCount >= 1 && R.tickGain === R.ownCount, R);
    chk(tag + ' 领先 ≥10 分触发通缉，差距 <7 分解除', R.wantedOn === 0 && R.wantedOff === -1, R);
    chk(tag + ' 击杀通缉目标额外 +2 分（共 +3）', R.killErr === undefined && R.bountyDelta === 3, R);
    chk(tag + ' 大战场空投为武器箱（金红箱 + 光柱），拾取 +80 分并换到池内强力枪', R.airdropWar && R.airdropBeam && R.crateGain === 80 && R.cratePool && R.cratePicked, R);
    chk(tag + ' 空投武器箱拾取后全部弹药补满', R.crateAmmoFull === true, R);
    chk(tag + ' 人机具备据点目标（pickWarZoneFor 返回据点）', R.botZone === true, R);
    chk(tag + ' 小地图：通缉方位置强制暴露，非通缉方仍遵守未开火不显示', R.showWanted === true && R.showNotWanted === false, R);
    chk(tag + ' 全程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } finally { await b.close(); }
}
await run('桌面', { w: 1280, h: 680, m: false });
await run('手机', { w: 844, h: 390, m: true });
console.log(`\n== 第 128 批结果：${pass}/${fail} ==`);
process.exit(fail ? 1 : 0);
