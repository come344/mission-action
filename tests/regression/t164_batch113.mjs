// 第 113 批（v94.19）验收：
// ① 爆破组 1 号键主武器（仅冲锋枪/霰弹枪）+ 5 号键独立火箭筒槽，局内自由切换；
// ② 海克斯系统彻底删除（双端无按钮/无 HUD/无机制/无数据），所有角色生命统一 100；
// ③ 4 张雪地地图整体压暗，不再过白；
// ④ 人机每局随机枪械技能，且技能效果对人机生效。
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const FILE = path.join(ROOT, '使命行动.html');
const HTML = fs.readFileSync(FILE, 'utf8');
let pass = 0, fail = 0; const fails = [];
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info))); if (ok) pass++; else { fail++; fails.push(n); } };

chk('源码：爆破组同时装备 1 号主武器 + 5 号火箭筒槽；UI 独立 pickRocket 分类；5 号键切槽 3',
  /id: 'panzerfaust'/.test(HTML) && /primary: 'w31_smg01', rocket: 'panzerfaust'/.test(HTML)
  && /wcard\(w, 'pickRocket'/.test(HTML) && /p\.slots && p\.slots\[3\]/.test(HTML)
  && /setLoadout\(primary, secondary, melee, rocket\)/.test(HTML) && /Math\.max\(1, \(p\.slots && p\.slots\.length\) \|\| 3\)/.test(HTML));
chk('源码：海克斯系统已彻底删除（无按钮 / HUD / 打开函数 / 数据 / 抽选函数）',
  !/id="btnHex"/.test(HTML) && !/id="hexHud"/.test(HTML) && !/openHexChoice\s*\(/.test(HTML) && /G\.playerSkillOn = playerSkillOn/.test(HTML)
  && !/G\.hexOnHit|hexOnHit\s*\(/.test(HTML) && !/rollRandomHex/.test(HTML) && !/G\.WHEX/.test(HTML) && !/HEX_KILL_STEP/.test(HTML)
  && !/grantHex/.test(HTML));
chk('源码：人机随机技能 rollBotSkills + 通用 playerSkillOn + 4 张雪地配色压暗',
  /G\.rollBotSkills = function/.test(HTML) && /p\.isBot.*p\.botSkills/s.test(HTML.replace(/\n/g, ' '))
  && /sky: 0x8499ad, fog: 0x98adbd, gnd: 0xa8b8c6/.test(HTML) && /sky: 0x8fa5b8, fog: 0xa6bac8, gnd: 0xb2c2cf/.test(HTML)
  && /sky: 0x8398ac, fog: 0x97abbc, gnd: 0xa7b8c6/.test(HTML) && /sky: 0x8599ab, fog: 0x99adbd, gnd: 0xa7b7c4/.test(HTML)
  && /snow: \[0\.78, 0\.24\]/.test(HTML));

const CASES = [
  { tag: '电脑端', w: 1280, h: 720, m: false, seed: 0x113BEEF },
  { tag: '手机端', w: 844, h: 390, m: true, seed: 0x113CAFE }
];
for (const cfg of CASES) {
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m, seed: cfg.seed });
  const ev = b.ev, wait = b.wait; const J = x => JSON.parse(x);
  try {
    await b.nav(pathToFileURL(FILE).href);
    for (let i = 0; i < 360; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    chk(cfg.tag + ' 启动加载无脚本错误', await ev('!!(window.G&&G.Game&&G.UI)') && b.errors.length === 0, b.errors.slice(0, 3));

    // ---------- 大厅 / 配装 UI / 删除海克斯 / 雪地颜色 ----------
    const ui = J(await ev(`JSON.stringify((()=>{
      const U=G.UI, S=G.S, out={};
      out.loadout0 = S.loadouts.map(l=>({name:l.name, primary:l.primary, rocket:l.rocket||'', pcls:(G.WMAP[l.primary]||{}).cls||'', rcls:(G.WMAP[l.rocket]||{}).cls||''}));
      out.noHexDom = !document.getElementById('btnHex') && !document.getElementById('hexHud');
      out.noHexData = !G.WHEX && !G.HEXES && !G.rollRandomHex && !G.HEX_KILL_STEP;
      out.noHexFns = typeof U.openHexChoice === 'undefined' && typeof U.chooseHex === 'undefined';
      // 雪地地图配色亮度
      out.snow = ['snow','ski','arcticport','armorsnow'].map(id=>{
        const m=G.Game.getMap(id).meta; const lum=c=>{const r=(c>>16)&255,g=(c>>8)&255,bl=c&255;return Math.round((r+g+bl)/3);};
        const tex = G.pixelGround ? G.pixelGround(m.gnd, m.kind) : null;
        let avg = 999;
        if(tex && tex.image && tex.image.getContext){ const cv=tex.image, cx=cv.getContext('2d'), d=cx.getImageData(0,0,cv.width,cv.height).data; let sm=0,n=0; for(let i=0;i<d.length;i+=64){ sm += d[i]+d[i+1]+d[i+2]; n+=3; } avg=Math.round(sm/n); }
        return {id, sky:lum(m.sky), fog:lum(m.fog), gnd:lum(m.gnd), avg};
      });
      // 背包 UI：爆破组 -> 火箭筒分类为独立槽位
      U.keepScroll = (fn)=>fn();
      U.openLoadout();
      const gbtn=[...document.querySelectorAll('#modalBody .loGroup')].find(x=>x.dataset.val==='1'); if(gbtn) gbtn.click();
      const rtab=[...document.querySelectorAll('#modalBody .catTab')].find(x=>x.dataset.val==='火箭筒'); if(rtab) rtab.click();
      const cards=[...document.querySelectorAll('#modalBody .mGrid .wcard')];
      out.rocketTab = {
        cards: cards.map(x=>x.dataset.val),
        acts: cards.map(x=>x.dataset.act||''),
        allRocket: cards.every(x=>(G.WMAP[x.dataset.val]||{}).cls==='火箭筒'),
        hasPrimaryRocket: [...document.querySelectorAll('#modalBody .catTab')].filter(x=>x.dataset.val==='火箭筒').length===1,
        head: (document.querySelector('#modalBody .catHead')||{}).innerText||''
      };
      // 选一把火箭筒
      const pick = cards.find(x=>G.weaponUnlocked(G.WMAP[x.dataset.val]));
      if (pick) pick.click();
      out.afterPick = { rocket: S.loadout.rocket, cls: (G.WMAP[S.loadout.rocket]||{}).cls, primary: S.loadout.primary };
      U.closeModal();
      // 点击配装组切换、开始战斗会读取该组；再切回第一组确认无火箭筒
      const gbtn2=[...document.querySelectorAll('#modalBody .loGroup')].find(x=>x.dataset.val==='1');
      return out;
    })())`));
    chk(cfg.tag + ' 大厅无海克斯按钮/HUD、数据与打开函数已删除', ui.noHexDom && ui.noHexData && ui.noHexFns, { dom: ui.noHexDom, data: ui.noHexData, fns: ui.noHexFns });
    chk(cfg.tag + ' 默认四配装组：爆破组主武器为冲锋枪且独立 rocket=火箭筒，其余组无 rocket',
      ui.loadout0[1].rocket === 'panzerfaust' && ui.loadout0[1].rcls === '火箭筒' && (ui.loadout0[1].pcls === '冲锋枪' || ui.loadout0[1].pcls === '霰弹枪')
      && ui.loadout0[0].rocket === '' && ui.loadout0[2].rocket === '' && ui.loadout0[3].rocket === '', ui.loadout0);
    chk(cfg.tag + ' 雪地 4 图天空/雾/地面/地面贴图均压暗（平均亮度 < 200）',
      ui.snow.length === 4 && ui.snow.every(x => x.sky < 190 && x.fog < 195 && x.gnd < 200 && x.avg < 200), ui.snow);
    chk(cfg.tag + ' 背包爆破组「火箭筒」为独立 5 号槽分类（仅火箭筒、按钮为 pickRocket）',
      ui.rocketTab.cards.length > 0 && ui.rocketTab.allRocket && ui.rocketTab.acts.every(a => a === 'pickRocket') && /5 号键/.test(ui.rocketTab.head), ui.rocketTab);

    // ---------- 运行时：4 槽切换 / 100 血 / 无海克斯 / 人机随机技能 ----------
    const rt = J(await ev(`JSON.stringify((()=>{
      const g=G.Game, S=G.S, out={};
      S.settings.sfx=false; S.settings.autoPath=false; S.settings.autoBattle=false; S.settings.smart=false; S.settings.smartADS=false; S.settings.smartFire=false;
      const K=(type,code)=>window.dispatchEvent(new KeyboardEvent(type,{code,key:code,bubbles:true,cancelable:true}));
      // 选爆破组并进入普通对战
      G.selectLoadout(1); S.loadout.rocket='panzerfaust';
      S.meta = S.meta || {}; S.meta.hp = 20; S.meta.startArmor = 10; // 生命养成 / 护甲不应突破 100
      g.startBattle({mode:'tdm',mapId:'oldtown',diff:1,ranked:false,training:false});
      g.frozenAI=true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false; g.isTouch=false;
      const p=g.player;
      const cls = id => (G.WMAP[id]||{}).cls || '';
      out.slots = { n:p.slots.length, ids:p.slots.slice(), cls:p.slots.map(cls), rocket:p.slots[3] };
      out.hp = { hp:p.hp, maxHp:p.maxHp, metaHp:S.meta.hp, armor:p.lootHp||0 };
      out.noHex = { noHex:!!g.noHex, startHex:g.startHex, stacks:p.hexStacks, grantHex:typeof p.grantHex, hexOnHit:typeof g.hexOnHit };
      // 1/2/3/5 键切槽
      const keySlot = (code) => { p.pendingSlot=-1; p.switchT=0; p.applySlot(code==='Digit1'?1:0); K('keydown',code); return p.pendingSlot; };
      out.keys = { d1:keySlot('Digit1'), d2:keySlot('Digit2'), d3:keySlot('Digit3'), d5:keySlot('Digit5') };
      // 直接切火箭筒槽
      p.pendingSlot=-1; p.switchT=0; p.applySlot(3); out.rocketActive = { id:p.weapon, cls:cls(p.weapon), rocket:!!(p.wdef&&p.wdef.rocket), slot:p.slot };
      // 循环切枪包含 4 槽
      p.pendingSlot=-1; p.switchT=0; p.applySlot(3); p.switchWeapon(undefined, true); out.cycleFrom3 = p.pendingSlot;
      p.pendingSlot=-1; p.switchT=0; p.applySlot(0); p.switchWeapon(undefined, true); out.cycleFrom0 = p.pendingSlot;
      // 非爆破组 3 槽，限制模式不带火箭筒
      G.selectLoadout(0); g.startBattle({mode:'tdm',mapId:'oldtown',diff:1,ranked:false,training:false}); g.frozenAI=true; g.subState='playing'; g.countdown=0; g.playerLocked=false;
      out.normal3 = { n:g.player.slots.length, hasRocket:g.player.slots.some(w=>cls(w)==='火箭筒') };
      G.selectLoadout(1); g.startBattle({mode:'pistol',mapId:'oldtown',diff:1,ranked:false,training:false}); g.frozenAI=true; g.subState='playing'; g.countdown=0; g.playerLocked=false;
      out.pistol = { n:g.player.slots.length, hasRocket:g.player.slots.some(w=>cls(w)==='火箭筒'), hp:g.player.maxHp };
      // 人机随机技能：统计 3 局所有 bot 的技能组合，并验证技能效果（护甲 -30%）
      G.selectLoadout(1); g.startBattle({mode:'tdm',mapId:'oldtown',diff:1,ranked:false,training:false}); g.frozenAI=true; g.subState='playing'; g.countdown=0; g.playerLocked=false;
      const bots = g.actors.filter(a=>a.isBot);
      let variants = new Set(), anySkill = 0, bad = 0, validIds = new Set();
      for (let round=0; round<3; round++) {
        if (round>0) { g.startBattle({mode:'tdm',mapId:'oldtown',diff:1,ranked:false,training:false}); g.frozenAI=true; g.subState='playing'; g.countdown=0; g.playerLocked=false; }
        for (const b of g.actors.filter(a=>a.isBot)) {
          const bs = b.botSkills || {}; const arr=[bs.skillB,bs.skillG,bs.skillR].filter(Boolean);
          if (arr.length) anySkill++;
          for (const id of arr) { validIds.add(id); if (!G.GS_SKILLS.skillB.concat(G.GS_SKILLS.skillG, G.GS_SKILLS.skillR).some(x => x.id === id)) bad++; }
          const gs=[bs.skillB,bs.skillG,bs.skillR].filter(Boolean);
          if (new Set(gs).size !== gs.length) bad++;
          variants.add(gs.slice().sort().join('+'));
        }
      }
      out.botSkills = { anySkill, variants: variants.size, bad, ids:[...validIds] };
      // 技能效果：护甲机器人中一枪 100->70
      const g2 = (()=>{ g.startBattle({mode:'tdm',mapId:'oldtown',diff:1,ranked:false,training:false}); g.frozenAI=true; g.subState='playing'; g.countdown=0; g.playerLocked=false; return g; })();
      const b2 = g2.actors.find(a=>a.isBot);
      b2.botSkills = { skillB:'', skillG:'armor', skillR:'' }; b2.perks=[]; b2.mods=G.baseMods(); b2.metaLv=null; b2.maxHp=100; b2.hp=100; b2.spawnProtect=0; b2.alive=true;
      out.skillOn = { armor:G.playerSkillOn(b2,'armor'), light:G.playerSkillOn(b2,'light') };
      b2.takeDamage(100, null, { weapon:'m4a1' });
      out.armorHp = b2.hp;
      // 统一规则模式人机不带技能
      g2.startBattle({mode:'melee',mapId:'oldtown',diff:1,ranked:false,training:false}); g2.frozenAI=true; g2.subState='playing'; g2.countdown=0; g2.playerLocked=false;
      const mb = g2.actors.filter(a=>a.isBot);
      out.fairSkills = mb.length>0 && mb.every(b=>!b.botSkills);
      out.fairHp = g2.player.maxHp;
      // 按 Alt 不再弹海克斯
      G.UI.closeModal(); g2.paused=false; g2.playerLocked=false;
      K('keydown','AltLeft'); out.altModal = !!G.UI.modalOpen;
      return out;
    })())`));
    chk(cfg.tag + ' 爆破组 4 槽同时装备：1 号主武器(冲锋枪/霰弹) + 2 手枪 + 3 近战 + 5 火箭筒',
      rt.slots.n === 4 && (rt.slots.cls[0] === '冲锋枪' || rt.slots.cls[0] === '霰弹枪') && rt.slots.cls[1] === '手枪' && rt.slots.cls[2] === '近战' && rt.slots.cls[3] === '火箭筒', rt.slots);
    chk(cfg.tag + ' 所有模式生命恢复 100（局外生命/护甲不突破）', rt.hp.hp === 100 && rt.hp.maxHp === 100 && rt.pistol.hp === 100 && rt.fairHp === 100, rt.hp);
    chk(cfg.tag + ' 海克斯彻底移除：noHex 恒真、无开局/函数/命中回调，按 Alt 不弹窗',
      rt.noHex.noHex && rt.noHex.startHex === null && typeof rt.noHex.stacks === 'undefined' && rt.noHex.grantHex === 'undefined' && rt.noHex.hexOnHit === 'undefined' && rt.altModal === false, rt.noHex);
    chk(cfg.tag + ' 键位 1/2/3/5 与滚轮循环对应 4 槽，火箭筒槽可正常激活',
      rt.keys.d1 === 0 && rt.keys.d2 === 1 && rt.keys.d3 === 2 && rt.keys.d5 === 3 && rt.cycleFrom3 === 0 && rt.cycleFrom0 === 1
      && rt.rocketActive.slot === 3 && rt.rocketActive.rocket && rt.rocketActive.cls === '火箭筒', { keys: rt.keys, cycle: [rt.cycleFrom3, rt.cycleFrom0], active: rt.rocketActive });
    chk(cfg.tag + ' 非爆破组与手枪对决模式不携带火箭筒', rt.normal3.n === 3 && !rt.normal3.hasRocket && rt.pistol.n === 3 && !rt.pistol.hasRocket, { normal: rt.normal3, pistol: rt.pistol });
    chk(cfg.tag + ' 人机每局随机技能：多组合、三色各最多 1 个、ID 合法，统一规则模式禁用',
      rt.botSkills.anySkill >= 4 && rt.botSkills.variants >= 2 && rt.botSkills.bad === 0 && rt.botSkills.ids.length >= 2 && rt.fairSkills, rt.botSkills);
    chk(cfg.tag + ' 人机技能效果生效：护甲抵消 30% 子弹伤害（100 伤害→70，生命 100→30）', rt.skillOn.armor === true && rt.skillOn.light === false && rt.armorHp === 30, { on: rt.skillOn, hp: rt.armorHp });
  } catch (e) { fail++; fails.push(cfg.tag + ' 异常: ' + e.message); console.log('  FAIL ' + cfg.tag + ' 异常 ' + e.stack); }
  finally { await b.close(); }
}
console.log(`\n[第113批] 通过 ${pass} / 失败 ${fail}` + (fail ? ' :: ' + fails.join(' | ') : ''));
process.exit(fail ? 1 : 0);
