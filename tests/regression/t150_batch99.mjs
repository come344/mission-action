// 第 99 批专项：黑市入口/脏存档兜底修复 + 侧栏按钮不换行 + 装甲大图云层抬高（全图云底校验）+ 细节回归
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
const __HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__HERE, '../..');
const FILE = path.join(ROOT, '使命行动.html');
const DIR = path.join(ROOT, 'tests', 'screenshots') + path.sep;
const url = pathToFileURL(FILE).href;
const HTML = fs.readFileSync(FILE, 'utf8');
let pass = 0, fail = 0; const fails = [];
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info))); if (ok) pass++; else { fail++; fails.push(n); } };
const J = s => JSON.parse(s);

chk('源码：黑市脏数据清洗 / 按周校验 offers / 打开兜底 / 短徽标 已进入产物',
  /第 99 批：清洗云端\/旧版本可能遗留的损坏条目/.test(HTML) && /sameWeekOffers/.test(HTML) && /第 99 批：任何旧存档\/云合并脏数据都不能让黑市/.test(HTML) && /bmb\.textContent = wi\.daysLeft \+ '天'/.test(HTML) && !/天后刷新'/.test(HTML));
chk('源码：云层按地图尺寸抬升（cloudBottom/cloudLift）且侧栏按钮 nowrap 样式位于 <style> 内',
  /const cloudBottom = Math\.max\(42, S \* 0\.32\)/.test(HTML) && /const cloudLift = Math\.max\(28, S \* 0\.16\)/.test(HTML) && /hgt = cloudBottom \+ hgtScale \* 0\.5 \+ R\(\) \* cloudLift/.test(HTML) && /<style>[\s\S]*\.mSideBtn\{position:relative;white-space:nowrap!important;gap:4px\}[\s\S]*<\/style>/.test(HTML));
chk('源码：新手指引副标题缩短为「›」并带 title 说明', /id="btnGuide"[^>]*title="[^"]+"[^>]*><span>🧭 新手指引<\/span><span>›<\/span>/.test(HTML));

for (const cfg of [{ w: 1280, h: 680, m: false, tag: '桌面' }, { w: 844, h: 390, m: true, tag: '手机' }]) {
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait, tag = cfg.tag;
  const openBM = async () => {
    const pt = J(await ev(`JSON.stringify((()=>{const r=document.getElementById('btnBM').getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};})())`));
    if (cfg.m) {
      await b.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: pt.x, y: pt.y }] });
      await wait(50);
      await b.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } else await b.click(pt.x, pt.y);
    await wait(300);
    return J(await ev(`JSON.stringify((()=>{const m=document.getElementById('modal'), mb=document.getElementById('modalBody'); const cards=[...document.querySelectorAll('.bmCard')]; return { open:!!(m&&m.offsetParent!==null), title:(document.getElementById('modalTitle')||{}).textContent||'', cards:cards.length, btns:document.querySelectorAll('.bmBuy').length, names:cards.map(c=>(c.querySelector('.bmName')||{}).textContent||''), body:(mb?mb.innerText:'') };})())`));
  };
  const closeModal = async () => { await ev(`(()=>{ try{ G.UI.closeModal(); }catch(e){} return 1; })()`); await wait(250); };
  try {
    await b.nav(url);
    for (let i = 0; i < 240; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    chk(tag + ' 启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

    // ---------- ① 侧栏入口：黑市/新手指引/月签到等全部单行且不被裁切 ----------
    const side = J(await ev(`JSON.stringify((()=>{
      const bs=[...document.querySelectorAll('#menu .mSide .mSideBtn')]; const bad=[];
      bs.forEach(e=>{
        const r=e.getBoundingClientRect();
        const spans=[...e.children].filter(x=>x.tagName==='SPAN').map(s=>{const sr=s.getBoundingClientRect(); const cs=getComputedStyle(s); return {t:s.textContent,w:+sr.width.toFixed(1),h:+sr.height.toFixed(1),sl:+sr.left.toFixed(1),sr:+sr.right.toFixed(1),sw:s.scrollWidth,cw:s.clientWidth,ws:cs.whiteSpace};});
        const inside=r.left>=0&&r.right<=innerWidth+1&&r.top>=0&&r.bottom<=innerHeight+1;
        const wrapped=spans.some(x=>x.h>16);
        const clipped=spans.some(x=>x.sw>x.cw+1);
        const outside=spans.some(x=>x.sl<r.left-1||x.sr>r.right+1);
        const multi=spans.some(x=>x.ws!=='nowrap');
        if(!inside||wrapped||clipped||outside||multi) bad.push({id:e.id,inside,rect:[Math.round(r.left),Math.round(r.right),Math.round(r.top),Math.round(r.bottom)],spans});
      });
      const bm=document.getElementById('btnBM'), gg=document.getElementById('btnGuide');
      return { n:bs.length, bad, ids:bs.map(e=>e.id), bmText:bm.innerText.replace(/\\n/g,' '), bmBadge:document.getElementById('bmBadge').textContent, bmTitle:bm.title||'', guideTitle:gg.title||'',
        guideText:gg.innerText.replace(/\\n/g,' '), side:document.querySelector('.mSide').getBoundingClientRect().height };
    })())`));
    chk(tag + ' 侧栏 13 个按钮全部在视口内、单行不换行不裁切（第111批移除强化养成；黑市/新手指引/月签到/战绩等）', side.n === 13 && side.ids.includes('btnStats') && !side.ids.includes('btnGunsmith') && !side.ids.includes('btnMeta') && side.bad.length === 0, side);
    chk(tag + ' 黑市徽标为短文本「N天」+ title 完整说明；新手指引副标题为「›」+ title 说明', /^🏪 黑市 \d+天$/.test(side.bmText) && /^\d+天$/.test(side.bmBadge) && /每周一 00:00 自动刷新/.test(side.bmTitle) && /新手指引 ›/.test(side.guideText) && /3 步快速上手/.test(side.guideTitle), side);
    await b.shot(DIR + `t150_${cfg.m ? 'mb' : 'pc'}_lobby.png`);

    // ---------- ② 真实点击/触摸打开黑市 ----------
    const ui0 = await openBM();
    chk(tag + ' 真实' + (cfg.m ? '触摸' : '鼠标') + '点击大厅「黑市」按钮可打开（6 张商品卡，无「人机」字样）',
      ui0.open && /大厅黑市/.test(ui0.title) && ui0.cards === 6 && ui0.btns === 6 && !/人机/.test(ui0.body), ui0);

    // 真实点击购买按钮（滚动到可见 → 点击 → 扣 CP → 弹窗刷新仍打开）
    const p0 = J(await ev(`JSON.stringify((()=>{ const S=G.S; S.cp=30000; G.UI.closeModal(); G.UI.openBlackMarket(); return 1; })())`));
    await wait(220);
    const buyInfo = J(await ev(`JSON.stringify((()=>{
      const btn=document.querySelector('.bmBuy:not([disabled])'); if(!btn) return {none:true};
      btn.scrollIntoView({block:'center',behavior:'instant'}); const r=btn.getBoundingClientRect();
      const val=btn.dataset.val; const b=G.S.bm; const o=b.offers.find(x=>x.uid===val);
      return {x:r.left+r.width/2,y:r.top+r.height/2,uid:val,price:o.price,kind:o.kind,name:o.name,cp:G.S.cp,bought:b.bought.length,vis:r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth};
    })())`));
    await wait(450);
    if (buyInfo.none) chk(tag + ' 黑市存在可购买商品', false, buyInfo);
    else {
      if (cfg.m) {
        await b.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: buyInfo.x, y: buyInfo.y }] });
        await wait(50);
        await b.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      } else await b.click(buyInfo.x, buyInfo.y);
      await wait(450);
      const after = J(await ev(`JSON.stringify((()=>{const m=document.getElementById('modal'); const b=G.S.bm; const t=(document.getElementById('toast')||{}).textContent||''; const mb=(document.getElementById('modalBody')||{}).innerText||''; return {open:!!(m&&m.offsetParent!==null),cp:G.S.cp,bought:b.bought.length,has:b.bought.indexOf(${JSON.stringify(buyInfo.uid)})>=0,cards:document.querySelectorAll('.bmCard').length,toast:t,noUndef:!t.includes('undefined')&&!t.includes('NaN')&&!mb.includes('undefined')};})())`));
      chk(tag + ' 黑市真实点击购买：按标价扣 CP、写入已购、弹窗刷新后仍打开且 6 张卡；提示文案无 undefined/NaN',
        buyInfo.vis && after.open && after.cp === buyInfo.cp - buyInfo.price && after.bought === buyInfo.bought + 1 && after.has && after.cards === 6 && after.noUndef,
        { buyInfo, after });
    }
    await b.shot(DIR + `t150_${cfg.m ? 'mb' : 'pc'}_blackmarket.png`);
    await closeModal();

    // ---------- ③ 黑市脏存档/旧周云合并兜底 ----------
    await ev(`(()=>{ G.S.bm=[]; return 1; })()`);
    const d1 = await openBM();
    chk(tag + ' 脏存档① S.bm 为数组：仍能打开黑市并自动重建当前周 6 件商品', d1.open && d1.cards === 6 && /大厅黑市/.test(d1.title), d1);
    await closeModal();

    await ev(`(()=>{ const wk=G.bmWeekInfo().week; G.S.bm={week:wk, offers:[null, 42, 'x', {uid:'bad'}, {uid:wk+':weapon:NOPE', kind:'weapon', id:'NOPE', price:'NaN', name:'bad'}], bought:'oops', owned:null, weapons:[1,2], log:123, refreshedAt:'NaN'}; G.S.bmWeapons={}; return 1; })()`);
    const d2 = await openBM();
    const d2s = J(await ev(`JSON.stringify((()=>{const S=G.S,b=S.bm; return {arr:Array.isArray(b.offers),n:b.offers.length,boughtArr:Array.isArray(b.bought),ownedArr:Array.isArray(b.owned),logArr:Array.isArray(b.log),valid:b.offers.every(o=>o&&typeof o.uid==='string'&&typeof o.kind==='string'&&o.id!=null&&isFinite(Number(o.price))),wk:b.week,cur:G.bmWeekInfo().week,prefix:b.offers.every(o=>o.uid.indexOf(b.week+':')===0)};})())`));
    chk(tag + ' 脏存档② 含 null/数字/非法价格/非数组字段：清洗后开出当前周 6 件合法商品',
      d2.open && d2.cards === 6 && d2s.arr && d2s.n === 6 && d2s.boughtArr && d2s.ownedArr && d2s.logArr && d2s.valid && d2s.wk === d2s.cur && d2s.prefix, { d2, d2s });
    await closeModal();

    const mg = J(await ev(`JSON.stringify((()=>{
      const wk=G.bmWeekInfo().week;
      const old={v:3,name:'a',bm:{week:'2020-W01',prevWeek:'',offers:[{uid:'2020-W01:xp:600',kind:'xp',id:'xp_600',price:100}],bought:['2020-W01:xp:600'],owned:[],weapons:{},log:[]}};
      const cur={v:3,name:'a',bm:{week:wk,offers:[],bought:[],owned:[],weapons:{},log:[]}};
      const m1=G.Acc.mergeSaves(old,cur);
      const m2=G.Acc.mergeSaves({v:3,name:'a',bm:[]},{v:3,name:'a',bm:null});
      const m3=G.Acc.mergeSaves({v:3,name:'a',bm:null},{v:3,name:'a',bm:[]});
      G.S.bm=m1.bm||{week:wk,offers:[{uid:'2020-W01:xp:600',kind:'xp',id:'xp_600',price:100}],bought:[],owned:[],weapons:{},log:[]};
      const b=G.bmEnsure(G.S); const wk2=G.bmWeekInfo().week;
      return {merged:!!m1.bm, m2ok:!!m2, m3ok:!!m3, n:b.offers.length, cur:b.week===wk2, prefix:b.offers.every(o=>o.uid.indexOf(wk2+':')===0), noOld:!b.offers.some(o=>o.uid.indexOf('2020-W01:')===0), uniq:new Set(b.offers.map(o=>o.uid)).size===b.offers.length};
    })())`));
    chk(tag + ' 旧周云存档合并后：黑市自动换成当前周 6 件且不含旧周商品/重复项，异常 bm 合并不抛错',
      mg.merged && mg.m2ok && mg.m3ok && mg.n === 6 && mg.cur && mg.prefix && mg.noOld && mg.uniq, mg);
    await b.nav(url);
    for (let i = 0; i < 240; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    const d3 = await openBM();
    chk(tag + ' 刷新重进后黑市仍可打开（6 张卡）', d3.open && d3.cards === 6, d3);
    await closeModal();
    chk(tag + ' 全流程无脚本错误', b.errors.length === 0, b.errors.slice(0, 4));

    // ---------- ④ 全地图云层高度校验（含装甲 200×200 & 各画质档） ----------
    if (!cfg.m) {
      const cl = J(await ev(`JSON.stringify((()=>{
        const out=[]; const q0=(G.S.settings&&G.S.settings.quality)||'mid';
        const probe=(id,meta,S,q)=>{ if(G.S.settings) G.S.settings.quality=q; const g=G.skyClouds2D(meta,S); if(!g) return null; const arr=g.children.map(s=>({b:s.position.y-s.scale.y/2,t:s.position.y+s.scale.y/2,y:s.position.y,h:Math.hypot(s.position.x,s.position.z)})); return {n:arr.length,minB:Math.min(...arr.map(x=>x.b)),maxT:Math.max(...arr.map(x=>x.t)),maxY:Math.max(...arr.map(x=>x.y))}; };
        for(const m of Object.values(G.MAPS)){ const r=probe(m.id,m,m.size,'mid'); if(r) out.push({id:m.id,S:m.size,...r,armor:G.ARMOR_MAPS&&G.ARMOR_MAPS.indexOf(m.id)>=0}); }
        const varQ={}; for(const id of ['armorvalley','armornaval','armorsolar']){ const m=Object.values(G.MAPS).find(x=>x.id===id); varQ[id]={}; for(const q of ['low','mid','high']){ varQ[id][q]=probe(id,m,200,q); } }
        if(G.S.settings) G.S.settings.quality=q0;
        return {out,varQ};
      })())`));
      const badStd = cl.out.filter(x => !(x.n >= 4 && x.minB >= 41.5 && x.maxT <= 190));
      const arm = cl.out.filter(x => x.S === 200);
      const badArm = arm.filter(x => !(x.minB >= 63 && x.maxT <= 175 && x.maxY <= 140));
      chk('云层：全部有云地图云底 ≥42m、云顶 ≤190m（无贴地/贴建筑低云，云片数正常）', cl.out.length >= 35 && badStd.length === 0, { n: cl.out.length, bad: badStd });
      chk('云层：全部装甲 200×200 地图（' + arm.length + ' 张）云底均抬到 ≥63m（原 armorvalley 最低 12m / armornaval 23.7m）', arm.length >= 8 && arm.every(x => x.armor) && badArm.length === 0, { arm });
      const qBad = []; for (const [id, qs] of Object.entries(cl.varQ)) for (const [q, r] of Object.entries(qs)) if (!(r && r.n >= 4 && r.minB >= 63 && r.maxT <= 175)) qBad.push({ id, q, r });
      chk('云层：armorvalley/armornaval/armorsolar 低/中/高画质档云底均 ≥63m', qBad.length === 0, qBad);
      console.log('  INFO armor clouds:', JSON.stringify(arm.map(x => ({ id: x.id, minB: +x.minB.toFixed(1), maxT: +x.maxT.toFixed(1) }))));

      // 实战场景：两新装甲图云 Sprite 存在、高度正确、截图
      for (const id of ['armorvalley', 'armornaval']) {
        await ev(`(()=>{ const g=G.Game; g.startBattle({mode:'armor',mapId:'${id}',diff:1,ranked:false,training:false}); g.frozenAI=true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false; return 1; })()`);
        await wait(1500);
        const st = J(await ev(`JSON.stringify((()=>{ const g=G.Game, c=g.map&&g.map.clouds; if(!c) return {none:true}; const a=c.children.map(s=>({b:s.position.y-s.scale.y/2,t:s.position.y+s.scale.y/2})); return {n:a.length,minB:Math.min(...a.map(x=>x.b)),maxT:Math.max(...a.map(x=>x.t)),hasDome:!!g.map.group.getObjectByName('skyDome')}; })())`));
        chk('云层：' + id + ' 实战场景云片 ≥4、云底 ≥63m、云顶 ≤175m、天穹存在', !st.none && st.n >= 4 && st.minB >= 63 && st.maxT <= 175 && st.hasDome, st);
        await b.shot(DIR + `t150_pc_${id}.png`);
        await ev(`(()=>{ try{ G.Game.toMenu&&G.Game.toMenu(); }catch(e){} return 1; })()`);
        await wait(700);
      }
      const afterErr = b.errors.filter(e => !/WebGL|GPU|context/i.test(e));
      chk('云层实战场景无脚本错误', afterErr.length === 0, afterErr.slice(0, 3));
    }
  } catch (e) {
    console.log(e.stack || e); chk(tag + ' 测试执行未抛异常', false, String(e));
  }
  try { await b.close(); } catch (e) {}
}
console.log(`[t150_batch99] ${pass}/${pass + fail} 通过，失败 ${fail}` + (fail ? '：' + fails.join(' | ') : ''));
process.exit(fail ? 1 : 0);
