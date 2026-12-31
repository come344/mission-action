// 第 131 批（v94.37）：大战场 · 战线推进（据点按顺序解锁 / 出生点前推到已占据点 / 逆风可打回）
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
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info === undefined ? null : info).slice(0, 1300))); if (ok) pass++; else fail++; };
chk('源码：战线推进（warFront 解锁下一据点 + 大战场出生点前推己方据点）已写入', /第 131 批：战线推进 —— 拿下当前据点后解锁下一个据点/.test(HTML) && /第 131 批：大战场战线推进 —— 已有占据点时，出生点前推到己方据点内/.test(HTML) && /warFront: 0/.test(HTML));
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
      const out = {}, zs = g.map.zones, S = g.map.size, p = g.player;
      out.front0 = g.ms.warFront;
      out.lockedKeys0 = zs.map(z => z.mesh && z.mesh.wkey ? z.mesh.wkey[0] : '?').join('');
      // 所有人机挪到角落
      const park = () => { for (const a of g.actors) if (a !== p) { a.pos.x = S * 0.43; a.pos.z = S * 0.43; a.alive = true; } };
      park(); p.alive = true; p.hp = p.maxHp;
      // 1) 未解锁的 B 点站人也不能占领
      const zA = zs[0], zB = zs[1];
      p.pos.x = zB.x; p.pos.z = zB.z; g.ms.warZoneTick = 0;
      for (let i = 0; i < 26; i++) g.updateWarZones(0.5);
      out.bBeforeOwner = zB.owner;
      // 2) 先占 A，解锁 B
      p.pos.x = zA.x; p.pos.z = zA.z;
      for (let i = 0; i < 26; i++) g.updateWarZones(0.5);
      out.aOwner = zA.owner; out.frontAfterA = g.ms.warFront; out.bKeyAfterA = zB.mesh ? zB.mesh.wkey : '';
      // 3) 再占 B，解锁 C
      p.pos.x = zB.x; p.pos.z = zB.z;
      for (let i = 0; i < 22; i++) g.updateWarZones(0.5);
      out.bOwner = zB.owner; out.frontAfterB = g.ms.warFront;
      // 4) 出生点前推：蓝方拥有 A/B 后，玩家复活点应落在己方据点圈内
      const sp0 = g.pickSpawn();
      const nearest = () => Math.min(Math.hypot(sp0.x - zA.x, sp0.z - zA.z) <= zA.r ? 1 : 9, Math.hypot(sp0.x - zB.x, sp0.z - zB.z) <= zB.r ? 1 : 9);
      out.spawnInOwnZone = Math.min(
        Math.hypot(sp0.x - zA.x, sp0.z - zA.z) <= zA.r + 0.2 ? 1 : 9,
        Math.hypot(sp0.x - zB.x, sp0.z - zB.z) <= zB.r + 0.2 ? 1 : 9
      ) === 1;
      // 5) 逆风方（赤焰 team 1）打回 A：A 可被重新占领，且战线不回退（B 仍解锁）
      park(); p.pos.x = S * 0.43; p.pos.z = S * 0.43;
      const foe = g.actors.find(a => a.isBot && a.team === 1);
      let retake = false;
      if (foe) {
        foe.alive = true; foe.pos.x = zA.x; foe.pos.z = zA.z;
        for (let i = 0; i < 26; i++) g.updateWarZones(0.5);
        retake = zA.owner === 1;
        // 赤焰拥有 A 后，赤焰出生点应落在 A 圈内
        g._spawnTeam = 1; const sp1 = g.pickSpawn();
        out.foeSpawnInA = Math.hypot(sp1.x - zA.x, sp1.z - zA.z) <= zA.r + 0.2;
      }
      out.retake = retake; out.frontAfterRetake = g.ms.warFront;
      // 6) 人机目标只选已解锁据点
      const b2 = g.actors.find(a => a.isBot && a.team === 2 && a.alive);
      const wz = b2 ? g.pickWarZoneFor(b2) : null;
      out.botZoneIdx = wz && wz._idx != null ? wz._idx : -1; out.botZoneAllowed = !!wz && wz._idx <= g.ms.warFront;
      return out;
    })())`));
    chk(tag + ' 开局仅 A 点解锁，B~E 锁定（灰暗）', R.front0 === 0 && R.lockedKeys0 === 'ULLLL', R);
    chk(tag + ' 锁定据点站人无法占领', R.bBeforeOwner === -1, R);
    chk(tag + ' 占领 A 后战线推进，解锁 B', R.aOwner === 0 && R.frontAfterA === 1 && R.bKeyAfterA[0] === 'U', R);
    chk(tag + ' 占领 B 后解锁 C（战线 2）', R.bOwner === 0 && R.frontAfterB === 2, R);
    chk(tag + ' 有己方据点后出生点前推到己方据点圈内', R.spawnInOwnZone === true, R);
    chk(tag + ' 逆风方（赤焰）可打回 A 点，且战线不回退', R.retake === true && R.frontAfterRetake >= 2 && R.foeSpawnInA === true, R);
    chk(tag + ' 人机据点目标只选已解锁据点', R.botZoneAllowed === true, R);
    chk(tag + ' 全程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } finally { await b.close(); }
}
await run('桌面', { w: 1280, h: 680, m: false });
await run('手机', { w: 844, h: 390, m: true });
console.log(`\n== 第 131 批结果：${pass}/${fail} ==`);
process.exit(fail ? 1 : 0);
