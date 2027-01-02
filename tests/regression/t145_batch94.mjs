// 第 94 批验收：
// ① 新增模式「霰弹对决」shotgun（4v4 / 300s / 40 杀 / 排位；全员仅霰弹枪；玩家优先背包主武器霰弹；禁技能/海克斯/被动；100 血；禁切配装；禁拾取非霰弹）
// ② 云港物流城（skyport）地面黄色横条闪烁修复：原先黄色导流线顶面 y=0.08 与中央地台顶面共面 Z-fighting，改为抬高独立贴地层（普通 94 与大战场 136 缩放版均验证不共面）
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const __HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__HERE, '../..');
const FILE = path.join(ROOT, '使命行动.html');
const DIR = path.join(ROOT, 'tests', 'screenshots') + path.sep;
const url = pathToFileURL(FILE).href;
const HTML = fs.readFileSync(FILE, 'utf8');
let pass = 0, fail = 0; const fails = [];
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info))); if (ok) pass++; else { fail++; fails.push(n); } };
const J = s => JSON.parse(s);

// ---------- 静态源码检查 ----------
chk('源码：MODES 新增霰弹对决 shotgun（4v4/300s/40杀/排位）；NO_SKILL_MODES 与 MODE_WEAPON.shotgun 已注册', /id: 'shotgun', name: '霰弹对决', short: 'SHOTGUN', team: 4, time: 300, target: 40, ranked: true/.test(HTML) && /NO_SKILL_MODES = \[[^\]]*'shotgun'/.test(HTML) && /shotgun: WEAPONS\.filter\(w => w\.cls === '霰弹枪'\)/.test(HTML));
chk('源码：霰弹对决统一规则/拾取限制/复活/配装禁用/模式计分/结算均已接线，大厅模式格统一黑底（第 97 批取消专属高亮）', /mode === 'shotgun'\) \{ const _sg/.test(HTML) && /applyShotgunWeapon/.test(HTML) && /霰弹对决仅可拾取霰弹枪/.test(HTML) && /霰弹对决仅限霰弹枪：本模式不能切换配装组/.test(HTML) && /霰弹对决 · 仅霰弹枪/.test(HTML) && !/qchip\[data-mode="(melee|pistol|shotgun)"\]/.test(HTML));
chk('源码：快速匹配静态文案 15 种模式 / 52 张地图（第159批溪谷山镇）+ modeSub shotgun', /选择模式与地图 · 15 种模式 · 52 张地图/.test(HTML) && /id="modeChips"/.test(HTML) && /case 'shotgun': return '4v4 · 霰弹 ' \+ n \+ ' 杀'/.test(HTML));
chk('源码（第 176 批更新）：云港物流城分层贴地：地台 .08 / 黄色导流线底 .08 高 .06（顶 .14）/ 灰色传送带底 .14 高 .06（顶 .20），逐层抬高 6cm 不共面', /B\.addBox\(0, 2\.2, 22, 28\.8, 0\.08, 0x7d8082/.test(HTML) && /B\.addBox\(0, -4 \+ i \* 4\.4, 6\.2, 0\.5, 0\.06, yellow, \{ y: 0\.08, kind: 'floor', noCollide: true \}\)/.test(HTML) && /B\.addBox\(0, -4\.7, 1\.2, 11\.4, 0\.06, steelD, \{ y: 0\.14, kind: 'floor', noCollide: true \}\)/.test(HTML));

for (const cfg of [{ w: 1280, h: 680, m: false, tag: '桌面' }, { w: 844, h: 390, m: true, tag: '手机' }]) {
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait, tag = cfg.tag;
  try {
    await b.nav(url);
    for (let i = 0; i < 240; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    chk(tag + ' 启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

    // ---------- ① 模式元数据 & 快速匹配部署页模式选择 ----------
    await ev(`document.getElementById('btnQuick').click()`); await wait(160);
    const meta = J(await ev(`JSON.stringify((()=>{ const m=G.MODES.find(x=>x.id==='shotgun')||{}; const pool=G.MODE_WEAPON.shotgun||[];
      const chips=[...document.querySelectorAll('#modeChips .chip')].map(x=>x.dataset.mode);
      const r=G.Game.rollRoster({mode:'shotgun',mapId:'desert',diff:1,ranked:false});
      const all=[].concat(r.allies||[],r.foes||[]);
      return { n:G.MODES.length, id:m.id, name:m.name, short:m.short, team:m.team, time:m.time, target:m.target, ranked:!!m.ranked, desc:m.desc||'',
        pool:pool.length, allShotgun:pool.length>0&&pool.every(id=>WMAP[id]&&WMAP[id].cls==='霰弹枪'), skillsOff:G.skillsOff('shotgun'), noHexBase:G.NO_SKILL_MODES.includes('shotgun'),
        sub:G.UI.modeSub(m), hasChip:chips.includes('shotgun'), chips:chips.length, quickTxt:(document.getElementById('btnQuick')||{}).innerText||'',
        rosterN:all.length, rosterAllShotgun:all.length===7&&all.every(p=>WMAP[p.weapon]&&WMAP[p.weapon].cls==='霰弹枪'), allyN:(r.allies||[]).length, foeN:(r.foes||[]).length }; })())`));
    chk(tag + ' 模式元数据：霰弹对决 / SHOTGUN / 4v4 / 300s / 40 杀 / 排位；共 14 种模式，快速匹配部署页模式列表与大厅文案同步', meta.n === 15 && meta.id === 'shotgun' && meta.name === '霰弹对决' && meta.short === 'SHOTGUN' && meta.team === 4 && meta.time === 300 && meta.target === 40 && meta.ranked && meta.hasChip && meta.chips === 15 && /15 种模式 · 52 张地图/.test(meta.quickTxt) && /霰弹/.test(meta.sub), meta);
    await ev(`document.getElementById('btnDeployBack').click()`); await wait(100);
    chk(tag + ' 武器池：全部为霰弹枪（' + meta.pool + ' 把），技能/海克斯禁用；部署名单 3 友 + 4 敌全部为霰弹枪', meta.pool >= 20 && meta.allShotgun && meta.skillsOff && meta.noHexBase && meta.rosterN === 7 && meta.rosterAllShotgun, { pool: meta.pool, all: meta.allShotgun, skillsOff: meta.skillsOff, roster: meta.rosterN });

    // ---------- ② 开局统一规则（玩家 + 人机） ----------
    const game = J(await ev(`JSON.stringify((()=>{
      const g=G.Game,S=G.S; S.loadout.primary='m4a1'; S.loadout.secondary='glock';
      g.startBattle({ mode:'shotgun', mapId:'desert', diff:1, ranked:true, training:false });
      g.frozenAI=true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false;
      const p=g.player; const bots=g.actors.filter(a=>a.isBot);
      return { weapon:p.weapon, wCls:(WMAP[p.weapon]||{}).cls, slots:(p.slotW||[]).map(w=>w&&w.cls), slot0:p.slots&&p.slots[0], slot1:p.slots&&p.slots[1], slot2:p.slots&&p.slots[2],
        hp:p.hp, maxHp:p.maxHp, lootHp:p.lootHp, perks:(p.perks||[]).length, ggFair:!!g.ggFair, noHex:!!g.noHex, noSkills:!!g.noSkills,
        hexStack:Object.keys(p.hexStacks||{}).length, atts:(p.slotAtts||[]).map(a=>(a||[]).length),
        bots:bots.length, botsShotgun:bots.every(b=>WMAP[b.weapon]&&WMAP[b.weapon].cls==='霰弹枪'), botsFair:bots.every(b=>(b.perks||[]).length===0&&b.maxHp===100&&b.hp===100&&Object.keys(b.hexStacks||{}).length===0&&(!b.atts||b.atts.length===0)),
        target:g.ms.target, time:g.ms.timeLeft, mode:g.mode, obj:g.getHudScore().obj, teamN:g.actors.length }; })())`));
    chk(tag + ' 玩家开局（背包非霰弹）：主副近战三槽统一随机/默认霰弹枪，100 血、无被动/无配件/无海克斯、无技能、ggFair 统一规则', meta.allShotgun && game.weapon === game.slot0 && game.slot0 === game.slot1 && game.slot1 === game.slot2 && game.wCls === '霰弹枪' && game.hp === 100 && game.maxHp === 100 && game.lootHp === 0 && game.perks === 0 && game.ggFair && game.noHex && game.noSkills && game.hexStack === 0 && game.atts.every(n => n === 0), { w: game.weapon, cls: game.wCls, hp: game.hp, perks: game.perks, gg: game.ggFair, noHex: game.noHex, noSkills: game.noSkills, atts: game.atts });
    chk(tag + ' 人机统一规则：全部仅霰弹枪、无被动/无配件/100 血、无海克斯；4v4（共 8 人）目标 40 杀 / 300 秒，HUD 目标含霰弹对决', game.bots === 7 && game.botsShotgun && game.botsFair && game.teamN === 8 && game.target === 40 && Math.abs(game.time - 300) < 2 && /霰弹对决 · 仅霰弹枪/.test(game.obj) && /目标 40/.test(game.obj), game);

    // 玩家优先使用背包主武器霰弹枪（一键解锁后测试 ksg）
    const bp = J(await ev(`JSON.stringify((()=>{ const g=G.Game,S=G.S; S.unlockAll=true; S.loadout.primary='ksg'; g.quitBattle(true); g.startBattle({ mode:'shotgun', mapId:'desert', diff:1, ranked:false, training:false }); g.frozenAI=true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false; const p=g.player; const out={ weapon:p.weapon, cls:(WMAP[p.weapon]||{}).cls, s0:p.slots[0], s1:p.slots[1], s2:p.slots[2], hp:p.hp }; S.unlockAll=false; S.loadout.primary='m4a1'; return out; })())`));
    chk(tag + ' 玩家优先背包霰弹枪：背包主武器设为 KSG 时三槽统一 KSG（100 血）', bp.weapon === 'ksg' && bp.cls === '霰弹枪' && bp.s0 === 'ksg' && bp.s1 === 'ksg' && bp.s2 === 'ksg' && bp.hp === 100, bp);

    // 禁切配装 / 禁拾取非霰弹
    const rules = J(await ev(`JSON.stringify((()=>{ const g=G.Game,p=g.player; const ag0=g.activeGroup, pg0=g.pendingGroup; let t1='',t2=''; const old=G.UI.toast; G.UI.toast=(x)=>{ t1+=x+' '; };
      g.cycleLoadoutGroup(); const ag1=g.activeGroup, pg1=g.pendingGroup; const pend=g.applyPendingGroup(); G.UI.toast=old;
      G.UI.toast=(x)=>{ t2+=x+' '; }; const dropM=g.applyGunDrop(p,{wid:'m4a1',atts:[],optic:'iron'},true); G.UI.toast=old;
      const dropS=g.applyGunDrop(p,{wid:'m870',atts:[],optic:'iron'},true);
      return { ag0,ag1,pg0,pg1,pend,t1,dropM,dropS,t2,w:p.weapon }; })())`));
    chk(tag + ' 禁切配装：~ 提示「仅限霰弹枪」且 active/pending 组不变、applyPendingGroup 返回 false', rules.ag0 === rules.ag1 && rules.pg1 === null && rules.pend === false && /霰弹对决/.test(rules.t1), { ag0: rules.ag0, ag1: rules.ag1, pg1: rules.pg1, pend: rules.pend, t1: rules.t1 });
    chk(tag + ' 禁拾取非霰弹：M4A1 被拒并提示「仅可拾取霰弹枪」，M870 可拾取更换', rules.dropM === false && rules.dropS !== false && /仅可拾取霰弹枪/.test(rules.t2), { dropM: rules.dropM, dropS: rules.dropS, t2: rules.t2 });

    // 复活后仍为霰弹枪、100 血；击杀计分
    const resp = J(await ev(`JSON.stringify((()=>{ const g=G.Game,p=g.player; p.equipSlot(0,'m870',[],'iron'); p.equipSlot(1,'m870',[],'iron'); p.equipSlot(2,'m870',[],'iron'); p.slot=0; p.applySlot(0); p.alive=false; p.hp=0; g.doRespawn(); g.frozenAI=true; g.subState='playing';
      const foe=g.actors.find(a=>a.isBot&&a.team!==p.team); const s0=g.ms.scoreA; let err=''; try{ if(foe){ foe.alive=true; g.onKill(p,foe,{head:false,weapon:p.weapon}); } }catch(e){ err=e.message; }
      return { w:p.weapon, cls:(WMAP[p.weapon]||{}).cls, s0:p.slots[0], s1:p.slots[1], s2:p.slots[2], hp:p.hp, maxHp:p.maxHp, alive:p.alive, before:s0, scoreA:g.ms.scoreA, err }; })())`));
    chk(tag + ' 霰弹对决复活：仍为统一霰弹枪三槽 + 100 血存活；击杀计分 scoreA +1 无异常', resp.alive && resp.cls === '霰弹枪' && resp.s0 === resp.w && resp.s1 === resp.w && resp.s2 === resp.w && resp.hp === 100 && resp.maxHp === 100 && resp.scoreA === resp.before + 1 && resp.err === '', resp);

    // ---------- ③ 云港物流城地面黄色横条 Z-fighting 修复（几何层面） ----------
    const sky = J(await ev(`JSON.stringify((()=>{
      // 拦截 MapBuilder.addBox 记录 skyport 实际生成的几何参数（普通 94 与大战场 136 缩放版），核对贴地层与地台是否共面
      const _orig = MapBuilder.prototype.addBox; const recs = {};
      const collect = (key, big) => { const rec=[]; MapBuilder.prototype.addBox = function(x,z,w,d,h,color,opt){ rec.push({x,z,w,d,h,color,y:(opt&&opt.y)||0}); return _orig.apply(this, arguments); };
        try { G.buildMap('skyport', big); } finally { MapBuilder.prototype.addBox = _orig; } recs[key]=rec; };
      collect('base', false); collect('wide', true);
      const inspect=(rec,k)=>{
        const near=(a,b)=>Math.abs(a-b)<0.08;
        const slab=rec.find(o=>near(o.x,0)&&near(o.z,2.2*k)&&near(o.w,22*k)&&near(o.d,28.8*k)&&near(o.h,0.08*k)&&near(o.y,0));
        const yellow=rec.filter(o=>near(o.x,0)&&near(o.w,6.2*k)&&near(o.d,0.5*k)&&near(o.h,0.06*k)&&near(o.y,0.08*k));
        const steel=rec.find(o=>near(o.x,0)&&near(o.w,1.2*k)&&near(o.d,11.4*k)&&near(o.h,0.06*k)&&near(o.y,0.14*k));
        if(!slab) return {missing:'slab', sample:rec.slice(0,4)};
        const slabTop=slab.y+slab.h;
        const yb=yellow.map(o=>o.y), yt=yellow.map(o=>o.y+o.h);
        return { slabTop:+slabTop.toFixed(4), yellowN:yellow.length, minBottomGap:+((yb.length?Math.min(...yb):-1)-slabTop).toFixed(4),
          minTopGap:+((yt.length?Math.min(...yt):-1)-slabTop).toFixed(4), steelGap:steel?+(steel.y-slabTop).toFixed(4):null,
          steelTopGap:steel?+((steel.y+steel.h)-slabTop).toFixed(4):null,
          coplanar:(yt.some(v=>Math.abs(v-slabTop)<0.004)) || (steel && Math.abs(steel.y+steel.h-slabTop)<0.004),
          yellowTopVsSteel: (yt.length&&steel)?+((yt[0])-(steel.y+steel.h)).toFixed(4):null,
          ys:yellow.map(o=>+o.y.toFixed(3)) };
      };
      return { base:inspect(recs.base,1), wide:inspect(recs.wide,136/94) }; })())`));
    chk(tag + ' 云港物流城普通 94m：地台顶 y=' + sky.base.slabTop + '，5 条黄色横条顶 .14 / 钢带底 .14 顶 .20（第 176 批 6cm 分层）、互不共面', sky.base.yellowN === 5 && sky.base.minTopGap >= 0.05 && sky.base.steelGap >= 0.05 && sky.base.steelTopGap >= 0.10 && !sky.base.coplanar && sky.base.steelTopGap > sky.base.minTopGap + 0.01, sky.base);
    chk(tag + ' 云港物流城大战场 136m（1.45×）：5 条黄色横条与钢带同步分层抬高、互不共面，钢带顶面高于黄条顶面', sky.wide.yellowN === 5 && sky.wide.minTopGap >= 0.05 && sky.wide.steelGap >= 0.05 && sky.wide.steelTopGap >= 0.10 && !sky.wide.coplanar && sky.wide.steelTopGap > sky.wide.minTopGap + 0.01, sky.wide);

    // ---------- ④ 截图（仅桌面端一次） ----------
    if (!cfg.m) {
      await ev(`(()=>{ const g=G.Game; g.quitBattle(true); g.startBattle({ mode:'tdm', mapId:'skyport', diff:1, ranked:false, training:false }); g.frozenAI=true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false; const p=g.player; p.pos.set(0,0,14); p.yaw=0; p.pitch=0.35; g.camSnap=true; for(let i=0;i<3;i++) g.updateBattle(0.03); return 1; })()`);
      await wait(250); await b.shot(DIR + 't145_skyport_ground_pc.png');
      await ev(`(()=>{ const g=G.Game; g.quitBattle(true); g.startBattle({ mode:'shotgun', mapId:'desert', diff:1, ranked:false, training:false }); g.frozenAI=true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false; for(let i=0;i<4;i++) g.updateBattle(0.03); return 1; })()`);
      await wait(250); await b.shot(DIR + 't145_shotgun_pc.png');
    }
    chk(tag + ' 全程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } catch (e) { chk(tag + ' 流程无异常', false, String(e && e.stack || e)); }
  await b.close();
}
console.log(`\n[t145] pass=${pass} fail=${fail}${fails.length ? ' | fails: ' + fails.join(' / ') : ''}`);
process.exit(fail ? 1 : 0);
