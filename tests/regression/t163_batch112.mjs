// 第 112 批（v94.18）验收：
// ① 载具受损 10 秒后每秒恢复 5% 最大生命；
// ② 连杀技能启动时屏幕中上方提示：无人机已启动 / 反无人机已启动 / 哨戒机枪已启动 / 武装直升机支援已启动；
// ③ 删除强化晶体道具（奖励、签到、抽奖、军需箱、通行证、结算、UI 均不再产出/显示）；
// ④ 背包装备：移除「全部」；四配装组各自限定武器分类；火箭筒改用 5 号键（1 号不再选火箭筒）。
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const FILE = path.join(ROOT, '使命行动.html');
const HTML = fs.readFileSync(FILE, 'utf8');
let pass = 0, fail = 0; const fails = [];
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info))); if (ok) pass++; else { fail++; fails.push(n); } };

chk('源码：载具 10 秒后每秒回血 5% + 连杀启动顶部提示 + 火箭筒 5 号键 + 结算不再发强化晶体',
  /this\.time - \(v\.lastHitT == null \? -99 : v\.lastHitT\) >= 10/.test(HTML) && /v\.maxHp \* 0\.05 \* dt/.test(HTML)
  && /banner\('无人机已启动'/.test(HTML) && /banner\('反无人机已启动'/.test(HTML) && /banner\('哨戒机枪已启动'/.test(HTML) && /banner\('武装直升机支援已启动'/.test(HTML)
  && /(?:e\.code|kc) === 'Digit5' \|\| (?:e\.code|kc) === 'Numpad5'/.test(HTML) && /const creditsGain = 0;/.test(HTML));
chk('源码：四配装组武器分类表 + 无「全部」分类', /cats: \['突击步枪', '射手步枪', '手枪', '近战'\]/.test(HTML) && /cats: \['冲锋枪', '霰弹枪', '火箭筒', '手枪', '近战'\]/.test(HTML)
  && /cats: \['狙击枪', '射手步枪', '手枪', '近战'\]/.test(HTML) && /cats: \['轻机枪', '手枪', '近战'\]/.test(HTML) && !/data-val="all"/.test(HTML));

const CASES = [
  { tag: '电脑端', w: 1280, h: 720, m: false, seed: 0x112BEEF },
  { tag: '手机端', w: 844, h: 390, m: true, seed: 0x112CAFE }
];
for (const cfg of CASES) {
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m, seed: cfg.seed });
  const ev = b.ev, wait = b.wait; const J = x => JSON.parse(x);
  try {
    await b.nav(pathToFileURL(FILE).href);
    for (let i = 0; i < 360; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    chk(cfg.tag + ' 启动加载无脚本错误', await ev('!!(window.G&&G.Game&&G.UI)') && b.errors.length === 0, b.errors.slice(0, 3));

    // ---------- 配装分类 UI + 强化晶体 UI ----------
    const ui = J(await ev(`JSON.stringify((()=>{
      const U=G.UI, S=G.S, out={};
      out.names = S.loadouts.map(l=>l.name);
      U.openLoadout();
      const read = () => ({
        tabs: [...document.querySelectorAll('#modalBody .catTab')].map(x=>x.dataset.val),
        labels: [...document.querySelectorAll('#modalBody .catTab')].map(x=>x.textContent.replace(/\\d+$/,'').replace(/[▮▯≋⌖➹▤✹⌐†▸]\\s*/g,'').trim()),
        cards: [...document.querySelectorAll('#modalBody .mGrid .wcard')].map(x=>x.dataset.val),
        allBtn: !!document.querySelector('#modalBody .catTab[data-val="all"]')
      });
      const res=[];
      for(let gi=0; gi<4; gi++){
        if(gi>0){ const btn=[...document.querySelectorAll('#modalBody .loGroup')].find(x=>x.dataset.val===String(gi)); if(btn) btn.click(); }
        const first=read();
        const cats=res[gi]=[];
        for(const id of first.tabs){
          const tb=[...document.querySelectorAll('#modalBody .catTab')].find(x=>x.dataset.val===id); if(tb) tb.click();
          const rr=read();
          cats.push({id, labels:rr.labels, cards:rr.cards, cls:rr.cards.map(w=>(G.WMAP[w]||{}).cls||'')});
        }
        res[gi]=Object.assign({tabs:first.tabs, labels:first.labels, allBtn:first.allBtn}, {cats});
      }
      out.groups=res; U.closeModal();
      // 强化晶体：配置/产出/UI
      out.hasCreditsField = ('credits' in S);
      out.signNoCredits = G.MONTH_SIGN_REWARDS.every(r=>!r.items.some(i=>i.kind==='credits') && !/强化晶体/.test(r.desc||''));
      out.bpNoCredits = true;
      for(let lv=1; lv<=150; lv++){ const rw=G.bpRewardAt(lv,0,'S1'); if(rw.type==='credits' || /强化晶体/.test(G.bpRewardText(rw)||'')){ out.bpNoCredits=false; break; } }
      out.crateNoCreditsCfg = Object.values(G.CRATE_RARITY).every(c=>!c.credits);
      // 文案：抽奖/军需箱/签到弹窗均无「强化晶体」
      const texts=[];
      U.openLottery(); texts.push(document.getElementById('modal').innerText); U.closeModal();
      U.openCrate(); texts.push(document.getElementById('modal').innerText); U.closeModal();
      U.openMonthlySign(); texts.push(document.getElementById('modal').innerText); U.closeModal();
      out.uiNoCredits = texts.every(t=>!/强化晶体/.test(t));
      // 抽奖 40 次、开箱 12 次都不产出强化晶体
      S.cp=999999; G.syncWeek(S); S.draw.left=50; const beforeCp=S.cp;
      let drawBad=0; for(let i=0;i<40;i++){ S.draw.left=1; const r=G.doDraw(); if(!r||!r.ok||/强化晶体/.test((r.prize.name||'')+' '+(r.prize.text||''))) drawBad++; }
      S.boxes=12; let crateBad=0; for(let i=0;i<12;i++){ if(S.crateDaily){ S.crateDaily.date='2000-01-01'; S.crateDaily.used=0; } const r=G.openCrate(false); if(!r||!r.ok||r.rec.items.some(x=>x.kind==='credits')||r.rec.items.some(x=>/强化晶体/.test(x.label||''))) crateBad++; }
      out.drawBad=drawBad; out.crateBad=crateBad; out.creditsAfter=('credits' in S) ? S.credits : 'absent';
      return out;
    })())`));
    chk(cfg.tag + ' 四配装组名称：突击组 / 爆破组 / 狙击组 / 火力组', ui.names.join(',') === '突击组,爆破组,狙击组,火力组', ui.names);
    const exp = [
      { tabs: ['突击步枪', '射手步枪', '手枪', '近战'], labels: ['步枪', '射手', '手枪', '近战'] },
      { tabs: ['冲锋枪', '霰弹枪', '火箭筒', '手枪', '近战'], labels: ['冲锋枪', '霰弹', '火箭筒', '手枪', '近战'] },
      { tabs: ['狙击枪', '射手步枪', '手枪', '近战'], labels: ['狙击', '射手', '手枪', '近战'] },
      { tabs: ['轻机枪', '手枪', '近战'], labels: ['机枪', '手枪', '近战'] }
    ];
    ui.groups.forEach((g, i) => {
      const okTabs = g.tabs.join(',') === exp[i].tabs.join(',') && g.labels.join(',') === exp[i].labels.join(',') && g.allBtn === false;
      const okCards = g.cats.every(c => c.cards.length > 0 && c.cls.every(cl => cl === c.id));
      chk(cfg.tag + ` 配装组${i + 1} 仅显示指定分类（无「全部」）且分类下武器类别匹配`, okTabs && okCards, { tabs: g.tabs, labels: g.labels, cats: g.cats.map(c => ({ id: c.id, n: c.cards.length, bad: c.cls.filter(x => x !== c.id) })) });
    });
    chk(cfg.tag + ' 强化晶体道具已删除：默认存档无字段、签到/通行证/军需箱配置无产出、抽奖/开箱/签到弹窗无相关文案',
      !ui.hasCreditsField && ui.signNoCredits && ui.bpNoCredits && ui.crateNoCreditsCfg && ui.uiNoCredits && ui.drawBad === 0 && ui.crateBad === 0 && ui.creditsAfter === 'absent',
      { field: ui.hasCreditsField, sign: ui.signNoCredits, bp: ui.bpNoCredits, crateCfg: ui.crateNoCreditsCfg, ui: ui.uiNoCredits, drawBad: ui.drawBad, crateBad: ui.crateBad, credits: ui.creditsAfter });

    // ---------- 运行时：火箭筒键位 + 载具回血 + 连杀顶部提示 ----------
    const rt = J(await ev(`JSON.stringify((()=>{
      const g=G.Game, S=G.S, out={};
      S.settings.sfx=false; S.settings.autoPath=false; S.settings.autoBattle=false; S.settings.smart=false; S.settings.smartADS=false; S.settings.smartFire=false;
      g.startBattle({mode:'armor',mapId:'armorsolar',diff:1,ranked:false,training:false});
      g.frozenAI=true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false; g.isTouch=false;
      const p=g.player; for(const a of g.actors) if(a.isBot) a.alive=false;
      const K=(type,code)=>window.dispatchEvent(new KeyboardEvent(type,{code,key:code,bubbles:true,cancelable:true}));
      const reset=()=>{ for(const a of (g.actors||[])) if(a.isBot) a.alive=false; p.alive=true; p.paused=false; p.vehicle=null; p.streaksReady=[]; p.uavT=0; p.counterUavT=0; p._streakReady=0; g.paused=false; g.skillLockUntil=0; g.globalSkillUntil=0; };
      // 第 113 批：爆破组 1 号主武器 + 5 号独立火箭筒槽，局内 1 / 5 自由切换
      reset(); p.setLoadout('w31_smg01','glock','knife','rpg7'); p.slot=1; p.pendingSlot=-1; p.switchT=0; p.applySlot(1);
      K('keydown','Digit5'); out.rocket5={pending:p.pendingSlot, from:p.slot};
      p.pendingSlot=-1; p.switchT=0; p.slot=1; p.applySlot(1);
      K('keydown','Digit1'); out.rocket1={pending:p.pendingSlot, from:p.slot};
      // 载具回血：受损后 10 秒内不回，满 10 秒开始每秒 +5% maxHp
      const v=(g.vehicles||[]).find(x=>x.alive)!==undefined?(g.vehicles||[]).find(x=>x.alive):null;
      if(v){
        v.driver=null; v.hp=v.maxHp*0.5; g.time=100; v.lastHitT=100; g.updateVehicles(0.5); out.v0=+v.hp.toFixed(3);
        g.time=109.5; g.updateVehicles(0.5); out.v95=+v.hp.toFixed(3);
        const hpBefore=v.hp; g.time=110.0; g.updateVehicles(1.0); out.vDelta=+(v.hp-hpBefore).toFixed(4); out.maxHp=v.maxHp;
        g.time=111.0; g.updateVehicles(1.0); out.vDelta2=+(v.hp-hpBefore).toFixed(4);
        g.time=112.0; v.hp=v.maxHp*0.99; g.updateVehicles(1.0); out.vCap=+(v.hp-v.maxHp).toFixed(4);
      }
      // 连杀启动顶部提示
      const bn=document.getElementById('banner');
      const btitle=()=>{ const bb=bn&&bn.querySelector('b'); return bb?bb.textContent:(bn?bn.innerText.split('\\n')[0]:''); };
      const pos=()=>{ const r=bn.getBoundingClientRect(); return {on:bn.classList.contains('on'), top:r.top, cx:r.left+r.width/2, vw:innerWidth, vh:innerHeight, text:btitle()}; };
      const fire=(key)=>{ g.time+=1; p.pendingSlot=-1; if(p.vehicle) p.vehicle=null; reset(); p.alive=true; p.vehicle=null; g.time+=1; K('keydown',key); return pos(); };
      // 直接准备库存
      const runStreak=(ready,key)=>{ reset(); p.alive=true; p.vehicle=null; p.streaksReady=ready.slice(); g.time+=1.2; p._streakUseT=0; K('keydown',key); const r=pos(); return r; };
      out.bUav=runStreak(['uav'],'F1');
      out.bCounter=runStreak(['counteruav'],'F1');
      out.bSentry=runStreak(['sentry'],'F2');
      out.bHeli=runStreak(['heli'],'F3');
      out.streakOk = p.uavT>=0 && p.counterUavT>=0;
      return out;
    })())`));
    chk(cfg.tag + ' 火箭筒键位：5 号键切换独立火箭筒槽（槽3），1 号键返回主武器槽（槽0）', rt.rocket5 && rt.rocket5.pending === 3 && rt.rocket1 && rt.rocket1.pending === 0, { rocket5: rt.rocket5, rocket1: rt.rocket1 });
    chk(cfg.tag + ' 载具回血：受损 10 秒内不回血，满 10 秒后每秒恢复 5% 最大生命且不超过上限',
      rt.maxHp > 0 && Math.abs(rt.v0 - rt.maxHp * 0.5) < 0.01 && Math.abs(rt.v95 - rt.maxHp * 0.5) < 0.01
      && Math.abs(rt.vDelta - rt.maxHp * 0.05) < 0.02 && Math.abs(rt.vDelta2 - rt.maxHp * 0.10) < 0.02 && rt.vCap === 0,
      { v0: rt.v0, v95: rt.v95, delta: rt.vDelta, delta2: rt.vDelta2, cap: rt.vCap, max: rt.maxHp });
    const bposOk = r => r && r.on === true && r.top >= 0 && r.top < r.vh * 0.45 && Math.abs(r.cx - r.vw / 2) < r.vw * 0.08;
    chk(cfg.tag + ' 连杀启动提示位于屏幕中上方：无人机已启动 / 反无人机已启动 / 哨戒机枪已启动 / 武装直升机支援已启动',
      bposOk(rt.bUav) && rt.bUav.text === '无人机已启动'
      && bposOk(rt.bCounter) && rt.bCounter.text === '反无人机已启动'
      && bposOk(rt.bSentry) && rt.bSentry.text === '哨戒机枪已启动'
      && bposOk(rt.bHeli) && rt.bHeli.text === '武装直升机支援已启动',
      { uav: rt.bUav, counter: rt.bCounter, sentry: rt.bSentry, heli: rt.bHeli });
    chk(cfg.tag + ' 全流程无脚本错误', b.errors.length === 0, b.errors.slice(0, 4));
  } catch (e) {
    chk(cfg.tag + ' 运行异常', false, String(e && e.stack || e));
  } finally { await b.close(); }
}
console.log('\nRESULT: ' + pass + ' PASS / ' + fail + ' FAIL' + (fail ? ' :: ' + fails.join(' ; ') : ''));
process.exit(fail ? 1 : 0);
