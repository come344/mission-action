// 第 85 批验收：
// ① 装甲模式五类载具（tank / heli / ifv / jeep / mlrs）引擎循环音、开火音、火箭音、上下车 / 爆炸 / 刷新音全部各不相同；
// ② 通行证文案统一改为「赛季通行证」（大厅横条、弹窗标题、按钮、提示、结算文字）；
// ③ 通行证弹窗只显示当前赛季（不再列 S1–S6 轨道）；S6 结束后赛季轮换，S7、S8… 名称 / 主题 / 配色随机且各不相同，奖励表也全部不同。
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
const J = s => JSON.parse(s);

for (const cfg of [{ w: 1280, h: 680, m: false, tag: '桌面' }, { w: 844, h: 390, m: true, tag: '手机' }]) {
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait, tag = cfg.tag;
  try {
    await b.nav(url);
    for (let i = 0; i < 240; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    chk(tag + ' 启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

    // ---------- ② 大厅「赛季通行证」文案 ----------
    const rb = J(await ev(`JSON.stringify((()=>{ const r=document.getElementById('passRibbon'); const t=r.querySelector('.prTitle').textContent; const b=r.getBoundingClientRect(); return { t, title:r.getAttribute('title'), w:Math.round(b.width), overflow: r.scrollWidth > r.clientWidth + 1, fits: b.right <= innerWidth + 0.5 && b.left >= 0 }; })())`));
    chk(tag + ' 大厅横条显示「赛季通行证」且不溢出/不超出屏幕', rb.t === '赛季通行证' && /赛季通行证/.test(rb.title || '') && !rb.overflow && rb.fits, rb);

    // ---------- ③-a 通行证弹窗：标题 / 只显示当前赛季 ----------
    const bp = J(await ev(`JSON.stringify((()=>{ G.UI.openPass(); const m=document.getElementById('modal'); const mb=document.getElementById('modalBody'); const t=mb.innerText; const all=m.innerText;
      const sea=G.seasonOf(); const fixed=G.SEASONS.map(x=>x.name); const otherNames=fixed.filter(n=>n!==sea.name&&n!==(G.S.season&&G.S.season.name));
      return { head:all.split('\\n')[0].trim(), hasZhanDi:all.includes('战地通行证'), hasSeason:all.includes('赛季通行证'), trackItems:mb.querySelectorAll('.seasonTrackIt').length, trackBox:mb.querySelectorAll('.seasonTrack').length, hasTrackWord:t.includes('赛季轨道'),
        hasNowBar:!!mb.querySelector('#seasonNowBar'), nowTxt:(mb.querySelector('#seasonNowBar')||{}).textContent||'', otherShown:otherNames.filter(n=>t.includes(n)), curName:sea.name, curId:sea.id,
        buyBtn:[...m.querySelectorAll('button')].some(x=>x.textContent.includes('购买赛季通行证')), notOldBuy:[...m.querySelectorAll('button')].every(x=>!/购买通行证/.test(x.textContent.replace(/赛季通行证/g,''))),
        tip:t.includes('赛季通行证') }; })())`));
    chk(tag + ' 弹窗标题为「🎫 赛季通行证」，全文不再出现「战地通行证」', /赛季通行证/.test(bp.head) && !bp.hasZhanDi && bp.hasSeason, { head: bp.head });
    chk(tag + ' 只显示当前赛季：无赛季轨道格子（0 个）、无「赛季轨道」字样、不出现其它固定赛季名，仅「当前赛季」信息条', bp.trackItems === 0 && bp.trackBox === 0 && !bp.hasTrackWord && bp.hasNowBar && bp.nowTxt.includes(bp.curId) && bp.nowTxt.includes(bp.curName) && bp.otherShown.length === 0, bp);
    chk(tag + ' 购买按钮文案为「100 CP 购买赛季通行证」', bp.buyBtn, { buyBtn: bp.buyBtn });
    await b.shot(DIR + `t136_${cfg.m ? 'mb' : 'pc'}_pass.png`);
    await ev(`G.UI.closeModal(); 1`);

    // ---------- ③-b S6 之后赛季随机轮换（确定性 / 不重名 / 奖励全不同） ----------
    const res = J(await ev(`JSON.stringify((()=>{
      const D=86400000, E=Date.UTC(2026,0,1);
      const at=i=>G.seasonOf(E + i*90*D + 3600000);
      const fixed=at(0), seq=[]; for(let i=0;i<=14;i++){ const s=at(i); seq.push({i,id:s.id,name:s.name,en:s.en,theme:s.theme,icon:s.icon,color:s.color,total:s.total,cycle:s.cycle,cycleNo:s.cycleNo,days:s.daysLeft}); }
      const a=G.seasonOf(E+7*90*D+1000), b=G.seasonOf(E+7*90*D+5000000);
      const fixedNames=G.SEASONS.map(x=>x.name);
      const rw={}; const sigs=[];
      for(let i=0;i<=13;i++){ const id = i<6 ? 'S'+(i+1) : seq[i].id; const arr=G.bpRewardsFor(id, i); const sig=[25,50,75,100,125,150].map(lv=>arr[lv-1].name).join('|'); rw[id]=sig; sigs.push(sig); }
      // 跨季：S6 → S7（第 7 季，cycle=1）
      const fake={rp:2600,rankedWins:4,rankedMatches:9,season:{id:'S6',name:'终焉决战',start:E+5*90*D,peakRp:2600,resets:[]},bp:{season:'S6',lv:88,xp:5000,bought:true,granted:40,extraLv:2,extraGranted:2,log:[],coll:{chars:[],skins:[],cards:[],weapons:[]},history:[]}};
      const ns=G.seasonInit(fake, E + 6*90*D + 1000);
      return { seq, fixedNames, det:a.id===b.id&&a.name===b.name&&a.theme===b.theme, uniqNames:new Set(seq.slice(6).map(x=>x.name)).size, uniqRw:new Set(sigs).size, rw, newInfo:{ id:ns.id, name:ns.name, cycle:ns.cycle, cycleNo:ns.cycleNo, total:ns.total, bpSeason:fake.bp.season, bpLv:fake.bp.lv, bpBought:fake.bp.bought, hist:(fake.bp.history||[]).length, rp:fake.rp } };
    })())`));
    const s6 = res.seq.slice(0, 6), after = res.seq.slice(6);
    chk(tag + ' S1–S6 仍为固定主题（起源 / 钢铁风暴 / 暗夜猎手 / 烈焰前线 / 极地远征 / 终焉决战）', s6.map(x => x.id).join(',') === 'S1,S2,S3,S4,S5,S6' && s6.every((x, i) => x.name === res.fixedNames[i] && x.total === 6 && x.cycle === 0), s6.map(x => x.id + x.name));
    chk(tag + ' S6 结束后进入 S7、S8…：编号递增、cycle≥1、total=N+1、每季 90 天且名称 / 主题 / 配色 / 图标都有', after.every((x, k) => x.id === 'S' + (7 + k) && x.cycle >= 1 && x.total === x.i + 1 && x.days === 90 && x.name && x.theme && x.icon && x.color && x.en), after.slice(0, 4));
    chk(tag + ' 新赛季名称随机且互不相同：S7–S15 全不重名、也不与 S1–S6 固定名撞名，且同一赛季多次查询结果一致', res.uniqNames === after.length && after.every(x => !res.fixedNames.includes(x.name)) && res.det, { uniq: res.uniqNames, n: after.length, names: after.map(x => x.name) });
    chk(tag + ' 每个新赛季的通行证奖励表都不同：S1–S14 十四季 6 个里程碑奖励签名两两不同', res.uniqRw === 14, { uniq: res.uniqRw, s7: res.rw.S7, s8: res.rw.S8, s9: res.rw.S9 });
    chk(tag + ' S6→S7 跨季：赛季切换为 S7（cycle=1, cycleNo=2, total=7）、通行证重置为新赛季 Lv.1 未购买并归档上季、RP 软重置', res.newInfo.id === 'S7' && res.newInfo.cycle === 1 && res.newInfo.cycleNo === 2 && res.newInfo.total === 7 && res.newInfo.bpSeason === 'S7' && res.newInfo.bpLv === 1 && res.newInfo.bpBought === false && res.newInfo.hist >= 1 && res.newInfo.rp >= 1875 && res.newInfo.rp < 2600, res.newInfo);
    // 新赛季奖励表确实能生成奖励格（S7）
    const s7rw = J(await ev(`JSON.stringify((()=>{ const arr=G.bpRewardsFor('S7', 0); return { n:arr.length, first:arr[0] && arr[0].name, mega:arr[149] && arr[149].name }; })())`));
    chk(tag + ' S7 奖励表可正常生成 150 级奖励（首格 + 终极大奖）', s7rw.n === 150 && !!s7rw.first && /终极礼包/.test(s7rw.mega || ''), s7rw);

    // ---------- ① 载具专属音效 ----------
    const vfx = J(await ev(`JSON.stringify((()=>{ const src=G.sfx.toString(); const T=G.VEH_SFX; const ids=['tank','heli','ifv','jeep','mlrs'];
      const missingIds=ids.filter(id=>!T[id]); const engines=ids.map(id=>T[id]&&T[id].engine), fires=ids.map(id=>T[id]&&T[id].fire), rockets=['heli','mlrs'].map(id=>T[id]&&T[id].rocket);
      // 第 92 批：新增坦克 / 步战车同轴机枪 mg 与直升机地狱火 missile 专属音效
      const extra=['tank','ifv'].map(id=>T[id]&&T[id].mg).concat([T.heli&&T.heli.missile]);
      const allNames=engines.concat(fires, rockets, extra); const noCase=allNames.filter(n=>!n||src.indexOf("case '"+n+"'")<0);
      return { missingIds, eng:engines, fire:fires, rocket:rockets, extra, distinctEng:new Set(engines).size, distinctFire:new Set(fires).size, distinctAll:new Set(allNames).size, noCase, n:allNames.length }; })())`));
    chk(tag + ' G.VEH_SFX：五类载具各配独立 engine / fire（5+5 互不相同）+ 直升机/火箭炮 rocket + 坦克/步战车机枪 mg + 地狱火 missile（共 15 个音效名全不同）', vfx.missingIds.length === 0 && vfx.distinctEng === 5 && vfx.distinctFire === 5 && vfx.distinctAll === vfx.n && vfx.n === 15, vfx);
    chk(tag + ' 15 个载具专属音效名在 sfx 合成库里都有独立 case（专属音色）', vfx.noCase.length === 0, vfx.noCase);

    // 实跑装甲模式：逐类载具上车 → 引擎音；开火 → 专属开火音；下车 → 专属下车音；并采集 sfx 日志
    await ev(`(()=>{ const g=G.Game; G.audioInit && G.audioInit(); G.S.settings.sfx = true; g.startBattle({mode:'armor',mapId:'armorfield',diff:1,ranked:false,training:false}); g.frozenAI=true; g.subState='playing'; g.countdown=0; g.playerLocked=false; g.paused=false; return 1; })()`);
    await wait(700);
    await ev(`(()=>{ window.__sfxLog=[]; window.__origSfx=window.sfx; window.sfx=function(n,o){ window.__sfxLog.push(n+(o&&o.veh?':'+o.veh:'')); try { return window.__origSfx.apply(this, arguments); } catch(e){ window.__sfxLog.push('ERR:'+e.message); } }; return window.sfx !== window.__origSfx; })()`);
    const run = {};
    for (const id of ['tank', 'heli', 'ifv', 'jeep', 'mlrs']) {
      const r1 = J(await ev(`JSON.stringify((()=>{ const g=G.Game,p=g.player; const v=g.vehicles.find(x=>x.def.id==='${id}'&&x.alive); if(!v) return {missing:true}; p.alive=true; p.hp=p.maxHp; window.__sfxLog.length=0; const okIn=g.enterVehicle(p,v); if(!okIn) return {okIn:false}; v.engineT=0; return {okIn:true}; })())`));
      if (r1.missing || !r1.okIn) { run[id] = { missing: true }; continue; }
      await wait(450);
      // 第 92 批测试稳健性：等待入场音 + 引擎循环音都写入日志（headless 偶发首帧延迟；最多等待 ~2s）
      for (let k = 0; k < 12; k++) { const n = await ev('window.__sfxLog ? window.__sfxLog.length : 0'); if (n >= 2) break; await wait(150); }
      const r2 = J(await ev(`JSON.stringify((()=>{ const g=G.Game,p=g.player; const v=g.vehicles.find(x=>x.def.id==='${id}'&&x.alive); const enterLog=window.__sfxLog.slice(); const slotLogs={};
        // 第 92 批：按武器槽逐把实跑采集专属音效（坦克/步战车 1 主炮 2 同轴机枪；直升机 1 机炮 2 火箭弹 3 地狱火）
        const slots = '${id}'==='tank'||'${id}'==='ifv' ? [1,2] : ('${id}'==='heli' ? [1,2,3] : [1]);
        for(const sl of slots){ g.selectVehicleWeapon(v,sl,true); v.fireCd=0; v.mainCd=0; v.mgCd=0; v.hellfireCd=0; window.__sfxLog.length=0; const ok=g.vehicleFire(v,p,false); slotLogs[sl]={ok, log:window.__sfxLog.slice()}; }
        window.__sfxLog.length=0; if('${id}'==='mlrs'){ v.fireCd=0; g.vehicleFire(v,p,false); }
        return {enterLog, slotLogs}; })())`));
      if (id === 'mlrs') await wait(650);
      const r3 = J(await ev(`JSON.stringify((()=>{ const g=G.Game,p=g.player; const v=g.vehicles.find(x=>x.def.id==='${id}'&&x.alive); const burstLog=window.__sfxLog.slice(); g.exitVehicle(p,false); return {burstLog, exitLog:window.__sfxLog.slice()}; })())`));
      await wait(120);
      run[id] = { okIn: true, enterLog: r2.enterLog, slotLogs: r2.slotLogs, burstLog: r3.burstLog, exitLog: r3.exitLog };
    }
    await ev(`(()=>{ window.sfx=window.__origSfx; return 1; })()`);
    for (const id of ['tank', 'heli', 'ifv', 'jeep', 'mlrs']) {
      const o = run[id] || {};
      const T = { tank: ['vehEngineTank', { 1: 'vehTankFire', 2: 'vehTankMg' }], heli: ['vehHeliRotor', { 1: 'vehHeliGun', 2: 'vehHeliRocket', 3: 'vehHeliMissile' }], ifv: ['vehEngineIfv', { 1: 'vehIfvFire', 2: 'vehIfvMg' }], jeep: ['vehEngineJeep', { 1: 'vehJeepFire' }], mlrs: ['vehEngineMlrs', { 1: 'vehMlrsFire' }] }[id];
      const enterOk = o.enterLog && o.enterLog.includes('vehEnter:' + id) && o.enterLog.includes(T[0]);
      const slots = o.slotLogs || {}; const fireOk = Object.keys(T[1]).every(sl => slots[sl] && slots[sl].ok === true && slots[sl].log && slots[sl].log.includes(T[1][sl]));
      const rocketOk = id === 'mlrs' ? (o.burstLog || []).includes('vehMlrsRocket') : true;
      const exitOk = o.exitLog && o.exitLog.includes('vehExit:' + id);
      chk(tag + ` ${id} 实跑：入场音 + 引擎(${T[0]}) + 各武器槽专属开火音(${Object.values(T[1]).join('/')})${id === 'mlrs' ? ' + 齐射专属离架音' : ''} + 下车专属音`, o.okIn && enterOk && fireOk && rocketOk && exitOk, { enter: o.enterLog && o.enterLog.slice(0, 8), slots: Object.fromEntries(Object.entries(slots).map(([k,v])=>[k, v && v.log && v.log.slice(-4)])), burst: o.burstLog && o.burstLog.slice(-6), exit: o.exitLog && o.exitLog.slice(-5) });
    }
    chk(tag + ' 全程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } catch (e) { chk(tag + ' 执行异常', false, String(e && e.stack || e)); }
  finally { await b.close(); }
}
console.log(`\n===== t136_batch85: ${pass} pass / ${fail} fail =====`);
if (fail) console.log('FAILS: ' + fails.join(' || '));
process.exit(fail ? 1 : 0);