// 第 82 批验收：
// ① 装甲模式 16 人（蓝隼 6 含玩家 / 赤焰 5 / 沙暴 5）+ 五类载具至少能挨 3 发主炮 / 火箭筒；
// ② 士兵战斗背心 + 战术背包：玩家与人机共用模型，3 款背心 × 4 款背包按角色哈希随机，远距 LOD 同步；
// ③ 击杀骷髅图标：只有头骨（无交叉骨）实体填充 SVG，眼窝镂空；第 96 批起采用战地 V 风格（普通白色 / 爆头橙色带闪电镂空）。
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const __HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__HERE, '../..');
const FILE = path.join(ROOT, '使命行动.html');
const DIR = path.join(ROOT, 'tests', 'screenshots') + path.sep;
const url = pathToFileURL(FILE).href;
let pass = 0, fail = 0; const fails = [];
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info))); if (ok) pass++; else { fail++; fails.push(n); } };

for (const cfg of [{ w: 1280, h: 680, m: false, tag: '桌面' }, { w: 844, h: 390, m: true, tag: '手机' }]) {
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait, tag = cfg.tag;
  try {
    await b.nav(url);
    for (let i = 0; i < 240; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    chk(tag + ' 启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

    // ---------- ① 装甲模式 12 人 6v6（第 183 批）+ 载具耐久 ----------
    const d = await ev(`(()=>{
      const m = G.MMAP.armor;
      const mulExp = { tank: 0.72, heli: 1.0, ifv: 0.9, jeep: 1.15, mlrs: 1.0, apc: 1.0, spaa: 1.0, jet: 1.0 };   // damageVehicle 对 explosive 的倍率
      const veh = G.VEHICLES.map(v => ({ id: v.id, hp: v.hp, tankShots: +(v.hp / (210 * mulExp[v.id])).toFixed(2), at4Shots: +(v.hp / 272).toFixed(2) }));
      G.UI.openDeploy('armor', {});
      const ally = (document.getElementById('allyCount') || {}).textContent;
      const foeCount = (document.getElementById('foeCount') || {}).textContent;
      const foes = document.querySelectorAll('#dpTeamsFoe .roster').length;
      const label = [...document.querySelectorAll('#modeChips .chip')].filter(x => x.dataset.mode === 'armor').map(x => x.textContent)[0] || '';
      return { team: m.team, target: m.target, time: m.time, desc: m.desc, veh, ally, foeCount, foes, label };
    })()`);
    chk(tag + ' 装甲模式参数：12 人 6v6（team 6）/ 目标 60 杀 / 10 分钟', d.team === 6 && d.target === 60 && d.time === 600 && /12 人/.test(d.desc || '') && /6v6/.test(d.desc || ''), { team: d.team, target: d.target, time: d.time });
    chk(tag + ' 部署页：我方 6 / 敌方 6（赤焰 6，无沙暴），模式芯片含 12 人',
      d.ally === '6' && /赤焰 6/.test(d.foeCount) && !/沙暴/.test(d.foeCount) && d.foes === 6 && /12 人/.test(d.label), d);
    chk(tag + ' 全部载具能挨 ≥3 发坦克主炮（hp / 单发伤害 > 3）', d.veh.every(v => v.tankShots > 3), d.veh);
    chk(tag + ' 全部载具能挨 ≥3 发 AT4 火箭筒（272 / 发）', d.veh.every(v => v.at4Shots > 3), d.veh);

    await ev(`(()=>{ const g=G.Game; g.startBattle({mode:'armor',mapId:'armorfield',diff:1,ranked:false,training:false}); g.frozenAI=true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false; return 1; })()`);
    await wait(700);

    const bt = await ev(`(()=>{
      const g=G.Game, p=g.player, teams={};
      g.actors.forEach(a=>{ teams[a.team]=(teams[a.team]||0)+1; });
      try { if (p.ensureMesh) p.ensureMesh(); } catch (e) {}      // 玩家第三人称模型懒创建：先构建以核对背心/背包
      const gear = g.actors.every(a => a.mesh && a.mesh.userData && a.mesh.userData.gear && a.mesh.userData.gear.vest != null && a.mesh.userData.gear.pack != null);
      const gearKinds = { vest: new Set(), pack: new Set() };
      g.actors.forEach(a => { const mm = a.mesh, q = mm && mm.userData && mm.userData.gear; if (!q) return; gearKinds.vest.add(q.vest); gearKinds.pack.add(q.pack); });
      // 实测：每类载具连挨 3 发 120mm 主炮（210 伤害，爆炸倍率）仍存活，再挨 1 发后摧毁
      // 第 104 批：攻击方用无强化中立假人，避免第 104 批新增的「载具猎手」随机强化污染基础装甲耐久断言
      const foe = { team: -1, mods: {}, alive: false };
      const hits = {};
      for (const id of ['tank','ifv','jeep','mlrs','heli']) {
        const v = (g.vehicles||[]).find(x => x.def.id === id); if (!v) continue;
        v.alive = true; v.hp = v.maxHp; v.driver = null;
        g.damageVehicle(v, 210, foe, { explosive: true }); g.damageVehicle(v, 210, foe, { explosive: true }); g.damageVehicle(v, 210, foe, { explosive: true });
        const survived3 = v.alive; const hpAfter3 = Math.round(v.hp);
        // 第 92 批：tank/ifv/mlrs 装甲 ×3 后需 30+ 发，循环上限放宽到 80 发（仍验证 ≥3 发存活）
        let n = 4; while (v.alive && n < 80) { g.damageVehicle(v, 210, foe, { explosive: true }); n++; }
        hits[id] = { survived3, hpAfter3, downAt: v.alive ? -1 : n };
      }
      const vehTeams = {}; (g.vehicles||[]).forEach(v => { vehTeams[v.team] = (vehTeams[v.team] || 0) + 1; });
      return { actors: g.actors.length, teams, enemies: g.actors.filter(a => g.isEnemy(p, a)).length, allies: g.actors.filter(a => a !== p && a.team === 0).length,
        veh: (g.vehicles||[]).length, types: [...new Set((g.vehicles||[]).map(v => v.type))].sort(), vehTeams, gear, vestKinds: [...gearKinds.vest].sort(), packKinds: [...gearKinds.pack].sort(), hits };
    })()`);
    chk(tag + ' 装甲模式 12 人两阵营 6v6（蓝隼 6 / 赤焰 6；6 敌人 / 5 队友 / 无沙暴队）',
      bt.actors === 12 && bt.teams[0] === 6 && bt.teams[1] === 6 && !bt.teams[2] && bt.enemies === 6 && bt.allies === 5, bt.teams);
    chk(tag + ' 装甲载具归属两方（蓝隼 / 赤焰都有可用载具，无无人可用的沙暴载具）',
      !bt.vehTeams[2] && bt.vehTeams[0] > 0 && bt.vehTeams[1] > 0, bt.vehTeams);
    chk(tag + ' 仍生成 10 辆载具覆盖 5 种', bt.veh === 10 && bt.types.length === 5, bt.types);
    chk(tag + ' 五类载具实测都扛住 3 发主炮，第 4 发以后才被击毁', ['tank','ifv','jeep','mlrs','heli'].every(id => bt.hits[id] && bt.hits[id].survived3 && bt.hits[id].hpAfter3 > 0 && bt.hits[id].downAt >= 4), bt.hits);
    chk(tag + ' 场上全部 12 名角色模型都带战斗背心 / 战术背包款式', bt.gear === true, bt.gear);
    chk(tag + ' 人机背心 / 背包款式随机（同局内多款并存）', bt.vestKinds.length >= 2 && bt.packKinds.length >= 2, { v: bt.vestKinds, p: bt.packKinds });

    // 顺手修复的历史 bug：催泪瓦斯 tearAt 引用未定义变量 o → ReferenceError
    const tearOk = await ev(`(()=>{ try { const g=G.Game,p=g.player; g.tearAt(p.pos.x+2, p.pos.z-2, p); return { ok: true }; } catch(e) { return { ok: false, err: String(e) }; } })()`);
    chk(tag + ' 催泪瓦斯 tearAt 正常引爆（历史 ReferenceError 已修）', tearOk.ok, tearOk);

    // ---------- ② 背心 / 背包随机库 + 远距 LOD ----------
    const gl = await ev(`(()=>{
      const n = G.OUTFITS.length, vSet = {}, pSet = {}; let bad = 0, minMesh = 999;
      for (let i = 0; i < n; i += 5) for (const gd of ['male','female']) {
        try {
          const m = G.buildOperator({ gender: gd, outfit: i, weapon: 'm4a1', seed: i * 3 + 1 });
          const q = m.userData.gear; vSet[q.vest] = (vSet[q.vest]||0)+1; pSet[q.pack] = (pSet[q.pack]||0)+1;
          let cnt = 0; m.traverse(o => { if (o.isMesh) cnt++; }); minMesh = Math.min(minMesh, cnt);
        } catch (e) { bad++; }
      }
      // 远距 LOD：带背包 / 背心前板 + 提亮材质
      const r = buildOperatorRig(G.OUTFITS[0], 'male', { vest: 2, pack: 2 });
      let rm = 0, emis = true; r.root.traverse(o => { if (o.isMesh) { rm++; if (o.material && o.material.emissive && o.material.emissive.getHex() === 0) emis = false; } });
      const r0 = buildOperatorRig(G.OUTFITS[1], 'female'); let rm0 = 0; r0.root.traverse(o => { if (o.isMesh) rm0++; });
      return { vSet, pSet, bad, minMesh, rigMeshes: rm, rigEmis: emis, rigDefault: rm0 };
    })()`);
    chk(tag + ' 200+ 角色随机取样：3 款背心全部出现且无构建异常', !gl.bad && Object.keys(gl.vSet).length === 3 && gl.vSet[0] > 0 && gl.vSet[1] > 0 && gl.vSet[2] > 0, gl.vSet);
    chk(tag + ' 200+ 角色随机取样：4 款背包全部出现（水袋/突击/大型/电台）', Object.keys(gl.pSet).length === 4 && [0,1,2,3].every(k => gl.pSet[k] > 0), gl.pSet);
    chk(tag + ' 角色模型件数正常（合批后仍有充足细节）', gl.minMesh >= 20, gl.minMesh);
    chk(tag + ' 远距 LOD 低模同步带背心前板 + 背包（网格 ≥ 11、材质带自发光提亮，默认参数兼容）', gl.rigMeshes >= 11 && gl.rigEmis && gl.rigDefault >= 11, gl);

    // ---------- ③ 击杀骷髅头（实体头骨 SVG） ----------
    const sk = await ev(`(()=>{
      const box = document.getElementById('killSkull'); box.innerHTML = '';
      const svgStr = G.SKULL_SVG || '';
      G.UI.killSkullIcon(false); G.UI.killSkullIcon(false); G.UI.killSkullIcon(true);
      const it0 = box.children[0], itH = box.children[2];
      const cs0 = getComputedStyle(it0), csH = getComputedStyle(itH);
      const path0 = it0.querySelector('svg path');
      const dstr = path0 ? path0.getAttribute('d') : '';
      const sub = (dstr.match(/M/g) || []).length;   // 子路径数：外轮廓 + 2 眼 + 鼻 + 3 牙缝 = 7
      let inSkull = null, inEye = null, inNose = null, inGap = null, hsBoltOpen = null, hsBody = null;
      const pathH = itH.querySelector('svg path');
      try {
        inSkull = path0.isPointInFill(new DOMPoint(12, 8)); inEye = path0.isPointInFill(new DOMPoint(8.08, 14.7)); inNose = path0.isPointInFill(new DOMPoint(12, 17.4));
        inGap = path0.isPointInFill(new DOMPoint(9.7, 21));
        hsBoltOpen = pathH.isPointInFill(new DOMPoint(12, 7.2)); hsBody = pathH.isPointInFill(new DOMPoint(15.2, 8.5));
      } catch (e) { inSkull = 'err'; }
      return { svg: /<svg/.test(svgStr), paths: (svgStr.match(/<path/g) || []).length, evenodd: /fill-rule="evenodd"/.test(svgStr),
        hasSkullChar: /☠/.test(svgStr + box.textContent), n: box.children.length,
        cls0: it0.className, clsh: itH.className, color0: cs0.color, colorH: csH.color,
        w0: cs0.width, h0: cs0.height, svgW: path0 ? parseFloat(getComputedStyle(path0.ownerSVGElement).width) : 0,
        fill: path0 ? getComputedStyle(path0).fill : '', sub, inSkull, inEye, inNose, inGap, hsBoltOpen, hsBody };
    })()`);
    chk(tag + ' 骷髅 SVG 只含 1 个头骨 path（无交叉骨、无 ☠ 字符），evenodd 镂空', sk.svg && sk.paths === 1 && sk.evenodd && !sk.hasSkullChar && sk.sub === 7, sk);
    chk(tag + ' 击杀堆叠 3 枚：普通为白色实体、爆头为橙色且额头闪电镂空', sk.n === 3 && sk.cls0 === 'ksItem' && sk.clsh === 'ksItem hs' && sk.color0 === 'rgb(255, 255, 255)' && sk.colorH === 'rgb(247, 140, 11)' && sk.fill === 'rgb(255, 255, 255)' && sk.hsBoltOpen === false && sk.hsBody === true, { c0: sk.color0, ch: sk.colorH, f: sk.fill, a: sk.cls0, b: sk.clsh, bolt: sk.hsBoltOpen, body: sk.hsBody });
    chk(tag + ' 头骨实体区填充、眼窝 / 鼻孔 / 牙缝镂空（isPointInFill 实测）', sk.inSkull === true && sk.inEye === false && sk.inNose === false && sk.inGap === false, { skull: sk.inSkull, eye: sk.inEye, nose: sk.inNose, gap: sk.inGap });
    chk(tag + ' 图标尺寸正常（约 22px，手机 18px）', sk.svgW >= 16 && sk.svgW <= 24, { w: sk.svgW, css: sk.w0 });

    await wait(300);
    await b.shot(DIR + 't133_skull_' + (cfg.m ? 'mb' : 'pc') + '.png');
    // 角色背心 / 背包展示：3 个面向镜头（背心）+ 1 个背对（背包）—— 按玩家当前位置动态摆到镜头前 2.6m
    // 截图前临时切原生分辨率（无头软件渲染的动态分辨率会把画面压糊）
    await ev(`(()=>{ try { G.S.settings.res = 'high'; G.Game.applyDpr(true); } catch(e){} const g=G.Game, p=g.player; p.pos.set(0, 0, 0); p.vel.x=0; p.vel.z=0; p.yaw=0; p.pitch=-0.07; p.stance='stand';
      try { G.S.settings.thirdPerson = false; } catch(e) {} return 1; })()`);
    await wait(500);
    await ev(`(()=>{
      const g=G.Game, p=g.player;
      const fx=-Math.sin(p.yaw), fz=-Math.cos(p.yaw), rx=Math.cos(p.yaw), rz=-Math.sin(p.yaw);
      const demos = []; window.__t133demos = demos;
      const spots = [ { off: -1.0, back: false, o: 0, v: 0, pk: 0 }, { off: 0.0, back: false, o: 1, v: 1, pk: 1 }, { off: 1.0, back: false, o: 4, v: 2, pk: 2 } ];
      for (const s of spots) {
        const m = G.buildOperator({ gender: s.o === 4 ? 'female' : 'male', outfit: s.o, weapon: 'm4a1', seed: s.v * 11 + s.pk });
        m.position.set(p.pos.x + fx * 2.6 + rx * s.off, 0, p.pos.z + fz * 2.6 + rz * s.off);
        m.rotation.y = p.yaw + (s.back ? 0 : Math.PI); m.visible = true;
        g.scene.add(m); demos.push(m);
      }
      return { n: demos.length, px: +p.pos.x.toFixed(2), pz: +p.pos.z.toFixed(2) };
    })()`);
    await wait(800);
    await b.shot(DIR + 't133_gear_' + (cfg.m ? 'mb' : 'pc') + '.png');
    // 背包背面特写：outfit 2 + seed 1 → 重型突击背心 + 大型行军包，背对镜头 2.2m
    await ev(`(()=>{ (window.__t133demos||[]).forEach(m=>{ if(m.parent) m.parent.remove(m); }); const g=G.Game, p=g.player;
      const fx=-Math.sin(p.yaw), fz=-Math.cos(p.yaw);
      const m = G.buildOperator({ gender: 'male', outfit: 2, weapon: 'm4a1', seed: 1 });
      m.position.set(p.pos.x + fx * 2.2, 0, p.pos.z + fz * 2.2); m.rotation.y = p.yaw; m.visible = true;
      g.scene.add(m); window.__t133demos = [m]; return m.userData.gear; })()`);
    await wait(600);
    await b.shot(DIR + 't133_back_' + (cfg.m ? 'mb' : 'pc') + '.png');
    await ev(`(()=>{ (window.__t133demos||[]).forEach(m=>{ if(m.parent) m.parent.remove(m); }); window.__t133demos=[]; try { G.S.settings.res = 'auto'; G.Game.applyDpr(true); } catch(e){} return 1; })()`);

    chk(tag + ' 全程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } catch (e) { fail++; fails.push(tag + ' 异常 ' + e.message); console.log('  FAIL ' + tag + ' 异常 :: ' + e.message); }
  finally { await b.close(); }
}
console.log('\n==== t133 第82批：' + pass + ' PASS / ' + fail + ' FAIL ====');
if (fails.length) console.log('FAILS: ' + fails.join(' | '));
process.exit(fail ? 1 : 0);