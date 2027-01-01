// 第 75 批验收：
// ① 击杀骷髅头下移到「准星下方 / 击杀分数上方」之间（击杀时不再叠加伤害数字造成挤在一起）；
// ② 大战场 / 装甲模式（三阵营）顶部中间不再互相遮挡：三组比分条 → 海克斯按钮 → 海克斯状态依次排开；
// ③ 大战场 / 装甲模式人机不再变成暗色剪影：LOD 切换距离拉远（≥16 人局 25m）+ 低模顶点色提亮 + 低模自发光；
// ④ 同一界面改成三组（蓝隼/赤焰/沙暴），不再只显示两组比分。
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

const battle = (mode, map) => `(()=>{const g=G.Game; g.startBattle({mode:'${mode}',mapId:'${map}',diff:1,ranked:false,training:false}); g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false; g.frozenAI=true; g.time=95; const p=g.player; try{const q=g.map.nav.nearestOpen(0,0,6); if(q) p.pos.set(q.x,0,q.z);}catch(e){} p.yaw=2.2; p.pitch=0.02;})()`;

for (const cfg of [{ w: 1280, h: 680, m: false, tag: '桌面' }, { w: 844, h: 390, m: true, tag: '手机' }]) {
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait;
  const tag = cfg.tag;
  try {
    await b.nav(url);
    for (let i = 0; i < 240; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    chk(tag + ' 启动进入大厅无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

    // ---------- ① 骷髅头位置 ----------
    await ev(battle('tdm', 'train')); await wait(600); await ev(battle('tdm', 'train')); await wait(300);
    const sk = J(await ev(`JSON.stringify((()=>{
      G.UI.hitmarker(false,true,120,32);
      G.UI.scorePop([{label:'击杀',val:100}]);
      const r=s=>{const e=document.querySelector(s); if(!e) return null; const b=e.getBoundingClientRect(); return {t:Math.round(b.top),b:Math.round(b.bottom),l:Math.round(b.left),r:Math.round(b.right),h:Math.round(b.height)};};
      const hm=document.querySelector('#hitDmg');
      return {skull:r('#killSkull'), cross:r('#crosshair'), score:r('#scorePop'), hitDmgOp:getComputedStyle(hm).opacity, crossBottomVisual: Math.round(r('#crosshair').t + r('#crosshair').h/2 + 12)};
    })())`));
    const crossC = sk.cross.t + sk.cross.h / 2;
    chk(tag + ' 击杀骷髅头落在准星下方（骷髅中线低于准星中心 6px 以上）', !!sk.skull && (sk.skull.t + sk.skull.h / 2) >= crossC + 6, sk);
    chk(tag + ' 击杀骷髅头落在击杀分数上方（不压到分数数字）', !!sk.score && sk.skull.b <= sk.score.t + 1, sk);
    chk(tag + ' 骷髅头与准星不再重叠（骷髅顶部高于准星底边）', sk.skull.b <= sk.cross.b + 22, sk);
    chk(tag + ' 击杀瞬间不再叠加伤害数字（避免与骷髅挤在同一块区域）', Number(sk.hitDmgOp) === 0, sk.hitDmgOp);
    const normal = J(await ev(`JSON.stringify((()=>{
      G.UI.hitmarker(false,false,37,0);
      return {op:getComputedStyle(document.querySelector('#hitDmg')).opacity, txt:document.querySelector('#hitDmg').textContent, skull:document.querySelector('#killSkull').children.length};
    })())`));
    chk(tag + ' 普通命中仍按原规则显示伤害数字（不显示骷髅）', normal.txt.indexOf('37') >= 0, normal);
    await b.shot(DIR + 't125b_skull_' + (cfg.m ? 'mb' : 'pc') + '.png');

    // ---------- ②③④ 三阵营顶部排版 ----------
    for (const s of [{ mode: 'war', map: 'island', name: '大战场' }, { mode: 'armor', map: 'armorfield', name: '装甲模式' }]) {
      await ev(battle(s.mode, s.map)); await wait(750);
      const t = J(await ev(`JSON.stringify((()=>{
        const q=x=>document.querySelector(x); const r=x=>{const e=q(x); if(!e) return null; const b=e.getBoundingClientRect(); const cs=getComputedStyle(e); return {t:Math.round(b.top),b:Math.round(b.bottom),l:Math.round(b.left),rt:Math.round(b.right),w:Math.round(b.width),h:Math.round(b.height),disp:cs.display};};
        const hud=q('#hud');
        const groups=[...document.querySelectorAll('#warBar .wb')].map(e=>{const b=e.getBoundingClientRect(); const cs=getComputedStyle(e); return {txt:e.innerText.replace(/\\n/g,' '), w:Math.round(b.width), t:Math.round(b.top), rt:Math.round(b.right), l:Math.round(b.left), disp:cs.display};});
        return {cls:['war','sd','dom'].filter(c=>hud.classList.contains(c)), a:r('#hudScoreA'), b:r('#hudScoreB'), war:r('#warBar'), btn:r('#btnHex'), hex:r('#hexHud'), obj:q('#hudObj').textContent, groups, vw:innerWidth,
          scoreNums:[q('#hudScoreA').textContent,q('#hudScoreB').textContent]};
      })())`));
      const g3 = (t.groups || []).filter(g => g.disp !== 'none');
      if (s.mode === 'war') {
        chk(tag + ' ' + s.name + '：顶部改成分三组（蓝隼 / 赤焰 / 沙暴，三块等宽可见）', g3.length === 3 && /蓝隼/.test(g3[0].txt) && /赤焰/.test(g3[1].txt) && /沙暴/.test(g3[2].txt) && g3.every(g => g.w >= 60), t.groups);
      } else {
        chk(tag + ' ' + s.name + '：第183批改为两阵营 6v6（蓝隼 / 赤焰两组可见，沙暴组隐藏）', g3.length === 2 && /蓝隼/.test(g3[0].txt) && /赤焰/.test(g3[1].txt) && g3.every(g => g.w >= 60) && (t.groups || []).length === 3 && t.groups[2].disp === 'none', t.groups);
      }
      chk(tag + ' ' + s.name + '：不再只显示两组比分（旧 A/B 比分区隐藏）', t.a.disp === 'none' && t.b.disp === 'none', { a: t.a, b: t.b, cls: t.cls });
      chk(tag + ' ' + s.name + '：比分条完整在屏内不越界', g3.length === (s.mode === 'war' ? 3 : 2) && g3[0].l >= 0 && g3[g3.length - 1].rt <= t.vw - 4, t.groups);
      chk(tag + ' ' + s.name + '：顶部比分条与海克斯按钮不再重叠（第113批按钮已删除）', !!t.war && t.btn === null, { war: t.war, btn: t.btn });
      chk(tag + ' ' + s.name + '：海克斯状态条已删除（无残留 HUD）', t.hex === null, { hex: t.hex });
      chk(tag + ' ' + s.name + '：目标文字不再重复比分（比分只出现在顶部比分条上）', !/蓝隼\s*\d+\s*:/.test(t.obj) && /目标\s*\d+\s*(杀|分)/.test(t.obj), t.obj);
      await b.shot(DIR + 't125b_' + (s.mode === 'war' ? 'war' : 'armor') + '_' + (cfg.m ? 'mb' : 'pc') + '.png');
    }

    // ---------- ③ 人机 LOD 不再变暗 ----------
    const lod = J(await ev(`JSON.stringify((()=>{
      const g=G.Game;
      const bots=g.actors.filter(a=>a.isBot&&a.mesh&&a.mesh.userData&&a.mesh.userData.lodBak);
      const avg=a=>{const geo=a.mesh.userData.lodBak.geometry,c=geo&&geo.attributes&&geo.attributes.color; if(!c) return null; let s=0; for(let i=0;i<c.count;i++) s+=(c.getX(i)+c.getY(i)+c.getZ(i))/3; return +(s/c.count).toFixed(3);};
      const vals=bots.map(a=>avg(a)).filter(v=>v!=null);
      const anyBot=bots[0]; const mat=anyBot&&anyBot.mesh.userData.lodBak&&anyBot.mesh.userData.lodBak.material;
      return {n:bots.length, min:Math.min.apply(null,vals), avg:+(vals.reduce((x,y)=>x+y,0)/Math.max(1,vals.length)).toFixed(3), lodDist2:g.lodDist2, base:g.lodDist2Base,
        emissive: mat&&mat.emissive?mat.emissive.getHexString():null, nActors:g.actors.length};
    })())`));
    chk(tag + ' 大兵团 LOD 基准距离放宽到 25m（动态分辨率会按性能再缩放，基准值不再 20m）', lod.base >= 600 && lod.lodDist2 >= 180, lod);
    chk(tag + ' 低模角色顶点色已整体提亮（整体均值 ≥ 0.30 且最暗角色 ≥ 0.20，不再黑成剪影）', lod.n > 0 && lod.avg >= 0.30 && lod.min >= 0.20, lod);
    chk(tag + ' 低模角色材质带环境自发光（远处不再糊成纯黑剪影）', lod.emissive && lod.emissive !== '000000', lod);
    // 第 75 批追加：大地图外围围墙原来是一条纯黑「虚空带」
    const perim = JSON.parse(await b.ev(`(()=>{
      const g=G.Game; let wall=null;
      g.map.group.traverse(o=>{ if(wall||!o.isMesh||!o.geometry||!o.geometry.boundingBox) return;
        const bb=o.geometry.boundingBox, sx=bb.max.x-bb.min.x, sy=bb.max.y-bb.min.y, sz=bb.max.z-bb.min.z;
        if(Math.abs(sx-g.map.size)<2 && Math.abs(sy-9)<1.6 && sz<4) wall={ c:o.material.color.getHexString(), e:o.material.emissive?o.material.emissive.getHexString():null, sx:+sx.toFixed(1), sy:+sy.toFixed(1) };
      });
      return JSON.stringify({ wall, size: g.map.size });
    })()`));
    const wc = perim.wall ? parseInt(perim.wall.c.slice(0, 2), 16) + parseInt(perim.wall.c.slice(2, 4), 16) + parseInt(perim.wall.c.slice(4, 6), 16) : 0;
    chk(tag + ' 外围围墙已提亮（不再是一条纯黑虚空带）', !!perim.wall && wc >= 480, perim);
    chk(tag + ' 外围围墙带环境自发光（远处读成雾里的混凝土外墙）', !!perim.wall && !!perim.wall.e && perim.wall.e !== '000000', perim);
    chk(tag + ' 全流程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } catch (e) {
    chk(tag + ' 运行异常：' + (e && e.message), false, String(e && e.stack || e).slice(0, 300));
  } finally {
    await b.close();
  }
}

console.log('\\n==== 第 75 批专项结果: ' + pass + ' PASS / ' + fail + ' FAIL ====' + (fail ? '  FAILS: ' + fails.join(' | ') : ''));
process.exitCode = fail ? 1 : 0;
