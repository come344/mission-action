// 第 63 批验收（第 91 批改版）：枪械改装弹窗 —— 左栏为六大配件类型标签 + 点开后在下方列表选配件（沿用旧选择枪械模式）；删除选择枪械板块；360° 模型预览板块位置/尺寸/交互保持不变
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

async function run(tag, opts) {
  console.log('==== ' + tag + ' ====');
  const p = await launch(opts);
  const isMobile = !!opts.mobile;
  try {
    await p.nav(url);
    for (let i = 0; i < 160; i++) { if (await p.ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await p.wait(100); }
    chk(tag + ' 启动无脚本错误', p.errors.length === 0, p.errors.slice(0, 3));

    // 通过大厅真实入口打开，当前主武器 m4a1
    await p.ev(`(()=>{ G.S.loadout.primary='m4a1'; G.UI.openLoadout(); const b=document.querySelector('#modalBody .wSkinBtn[data-val="m4a1"]'); if(b) b.click(); })()`);
    await p.wait(420);
    const top = J(await p.ev(`JSON.stringify((()=>{
      const mb=document.getElementById('modalBody'), modal=document.getElementById('modal');
      const L=mb.querySelector('.gsColL'), R=mb.querySelector('.gsColR'), pv=document.getElementById('gsPvWrap'), cv=document.getElementById('gsPv');
      const tabs=[...mb.querySelectorAll('.catTab[data-act="gsSlot"]')];
      const cvR=cv?cv.getBoundingClientRect():null, pvR=pv?pv.getBoundingClientRect():null, box=document.querySelector('#modal .modalBox');
      return { on:modal.classList.contains('on'), title:document.getElementById('modalTitle').innerText, sub:document.getElementById('modalSub').innerText,
        boxW:box?Math.round(box.getBoundingClientRect().width):0, mw:Math.round(modal.getBoundingClientRect().width), vw:innerWidth, vh:innerHeight,
        mbSw:mb.scrollWidth, mbCw:mb.clientWidth, mbScrollH:mb.scrollHeight, mbClientH:mb.clientHeight,
        tabsN:tabs.length, tabIds:tabs.map(x=>x.dataset.val), active:mb.querySelector('.gsSlotTab.on')?.dataset.val,
        gunBtns:mb.querySelectorAll('[data-act="gsGun"],.gsGunBtn,[data-act="gsCat"]').length, oldStrips:mb.querySelectorAll('.gsChips,.gsArrow').length,
        noSelectText:mb.innerText.indexOf('选择枪械')<0, optList:!!(L&&L.querySelector('.gsOptList')), optsN:mb.querySelectorAll('[data-act="gsPick"]').length,
        optsInL:!!(L&&L.querySelector('.gsOptList')&&L.querySelectorAll('[data-act="gsPick"]').length>=20), tabsInL:!!(L&&L.querySelectorAll('[data-act="gsSlot"]').length===11),
        statsInL:!!(L&&L.querySelector('.gsStats')), listInR:!!(R&&R.querySelector('.gsOptList,.gsChips')), tabsInR:!!(R&&R.querySelector('.gsSlotTabs')),
        previewInR:!!(R&&pv&&R.contains(pv)), pv:{w:Math.round(pvR?pvR.width:0),h:Math.round(pvR?pvR.height:0), cw:cv?Math.round(cvR.width):0, ch:cv?Math.round(cvR.height):0, attrW:cv?cv.width:0, attrH:cv?cv.height:0, ops:pv?pv.querySelectorAll('.gsPvOps button').length:0, has3d:!!(G.UI._gsPv&&G.UI._gsPv.renderer&&G.UI._gsPv.gun&&G.UI._gsPv.raf)},
        tip:mb.querySelector('.gsAttTip')?mb.querySelector('.gsAttTip').innerText:'', headText:mb.querySelector('.gsHead')?mb.querySelector('.gsHead').innerText:'' };
    })())`));
    chk(tag + ' 枪械改装弹窗正常打开（真实入口按钮）', top.on && top.title.indexOf('枪械改装') >= 0, { on: top.on, title: top.title });
    chk(tag + ' 已删除选择枪械板块：无枪械分类/枪械按钮/旧横向配件条，左栏为六类配件+三色技能+枪械皮肤+连杀技能分类（第142批）、选项列表+属性对比', top.tabsN === 11 && top.tabIds.join(',') === 'optic,muzzle,barrel,grip,mag,stock,skillB,skillG,skillR,skins,streaks' && top.active === 'optic' && top.gunBtns === 0 && top.oldStrips === 0 && top.noSelectText && top.tabsInL && top.optsInL && top.statsInL, top);
    chk(tag + ' 配件板块位于原选择枪械的左栏；右栏仅保留模型预览与枪械信息（无配件列表）', top.optList && top.optsInL && !top.listInR && !top.tabsInR && top.previewInR, top);
    chk(tag + ' 模型预览板块保持原样：右栏 640×340 画布、CSS 高 236、四个旋转控件、3D 持续渲染', top.previewInR && top.pv.attrW === 640 && top.pv.attrH === 340 && top.pv.ch === 236 && top.pv.ops === 4 && top.pv.has3d && top.pv.w > 260, top.pv);
    chk(tag + ' 弹窗无横向溢出且不超出视口（宽体面板 ≤ 视口）', top.mbSw <= top.mbCw + 4 && top.mw <= top.vw + 1 && top.boxW <= top.vw + 1, { sw: top.mbSw, cw: top.mbCw, mw: top.mw, vw: top.vw, boxW: top.boxW });

    await p.shot(DIR + `t113_${tag}_top.png`);

    // 六类标签逐一点开：下方列表只显示该类配件，点开后列表选项有对应内容
    const cats = {};
    for (const sl of ['optic', 'muzzle', 'barrel', 'grip', 'mag', 'stock']) {
      const r = J(await p.ev(`JSON.stringify((()=>{
        const tab=document.querySelector('#modalBody [data-act="gsSlot"][data-val="${sl}"]'); if(!tab) return {noTab:true};
        tab.click(); const mb=document.getElementById('modalBody'); const opts=[...mb.querySelectorAll('[data-act="gsPick"]')].map(x=>({slot:x.dataset.slot,val:x.dataset.val,on:x.classList.contains('on'),txt:x.innerText}));
        return { active: mb.querySelector('.gsSlotTab.on')?.dataset.val, title: (mb.querySelector('.gsSecTitle')||{innerText:''}).innerText, opts };
      })())`));
      cats[sl] = r;
      await p.wait(80);
    }
    chk(tag + ' 点开任一配件类型：标签高亮切换，下方列表只显示该槽位配件且选项 ≥2', ['optic','muzzle','barrel','grip','mag','stock'].every(k => cats[k].active === k && cats[k].opts && cats[k].opts.length >= 2 && cats[k].opts.every(o => o.slot === k)), Object.fromEntries(Object.entries(cats).map(([k,v]) => [k, { n: v.opts ? v.opts.length : 0, active: v.active }])));
    chk(tag + ' 六类列表内容正确：消音器/长枪管/垂直握把/高容量弹匣/战术枪托/4倍镜均出现',
      cats.muzzle.opts.some(o => o.val === 'muzzle_suppressor') && cats.barrel.opts.some(o => o.val === 'barrel_long') && cats.grip.opts.some(o => o.val === 'grip_vertical') && cats.mag.opts.some(o => o.val === 'mag_high') && cats.stock.opts.some(o => o.val === 'stock_tactical') && cats.optic.opts.some(o => /4倍镜|ACOG/.test(o.txt)),
      Object.fromEntries(Object.entries(cats).map(([k,v]) => [k, v.opts ? v.opts.slice(0,3).map(o=>o.val) : []])));
    await p.ev(`(()=>{ document.querySelector('#modalBody [data-act="gsSlot"][data-val="muzzle"]').click(); })()`); await p.wait(150);
    await p.shot(DIR + `t113_${tag}_att.png`);

    // 点选配件：点开「枪口」→ 下方点「消音器」；再点「瞄准镜」→ 选「ACOG」
    const pickRes = J(await p.ev(`JSON.stringify((()=>{
      const clickSlot=(sl)=>document.querySelector('#modalBody [data-act="gsSlot"][data-val="'+sl+'"]').click();
      clickSlot('muzzle');
      const opt=document.querySelector('#modalBody [data-act="gsPick"][data-slot="muzzle"][data-val="muzzle_suppressor"]'); if(!opt) return {noOpt:true};
      const r=opt.getBoundingClientRect(); opt.click();
      const mid={ saved: JSON.parse(JSON.stringify(G.S.gunsmith.m4a1||{})), active:G.UI.gsSlot, on:[...document.querySelectorAll('#modalBody [data-act="gsPick"].on')].map(x=>x.dataset.val), title:(document.querySelector('.gsSecTitle')||{innerText:''}).innerText, pv:!!(G.UI._gsPv&&G.UI._gsPv.raf) };
      return { r:{x:Math.round(r.left),y:Math.round(r.top),w:Math.round(r.width)}, mid };
    })())`));
    chk(tag + ' 点「枪口」后在下方列表点「消音器」：立即写入存档、默认瞄具 iron 不丢、标签保持枪口、选中项高亮且预览重建',
      pickRes.mid && pickRes.mid.saved.muzzle === 'muzzle_suppressor' && pickRes.mid.saved.optic === 'iron' && pickRes.mid.active === 'muzzle' && pickRes.mid.on.join(',') === 'muzzle_suppressor' && /消音器/.test(pickRes.mid.title) && pickRes.mid.pv, pickRes);
    await p.ev(`(()=>{ document.querySelector('#modalBody [data-act="gsSlot"][data-val="optic"]').click(); })()`); await p.wait(130);
    const opticRes = J(await p.ev(`JSON.stringify((()=>{
      const el=document.querySelector('#modalBody [data-act="gsPick"][data-slot="optic"][data-val="acog"]'); if(!el) return {noOpt:true};
      el.click();
      const mb=document.getElementById('modalBody'); const saved=JSON.parse(localStorage.getItem('cod_op_save_v1')||'{}').gunsmith||{};
      return { saved:G.S.gunsmith.m4a1, store:saved.m4a1, active:G.UI.gsSlot, on:[...mb.querySelectorAll('[data-act="gsPick"].on')].map(x=>x.dataset.val), summary:mb.querySelector('.gsHead')?.innerText||'', pv:!!(G.UI._gsPv&&G.UI._gsPv.raf) };
    })())`));
    chk(tag + ' 点「瞄准镜」后在下方列表选 ACOG：配置持久化（枪口保留 + 4倍镜），模型预览同步重建并显示 4倍镜',
      opticRes.saved && opticRes.saved.muzzle === 'muzzle_suppressor' && opticRes.saved.optic === 'acog' && opticRes.store && opticRes.store.optic === 'acog' && opticRes.active === 'optic' && opticRes.on.join(',') === 'acog' && /ACOG|4\s*倍镜/.test(opticRes.summary) && opticRes.pv, opticRes);
    await p.shot(DIR + `t113_${tag}_picked.png`);

    // 枪械选择确实删除：第103批改由背包每把武器的「🔧 改装」按钮指定对象
    const switchRes = J(await p.ev(`JSON.stringify((()=>{
      G.UI.closeModal();
      const S=G.S; S.loadouts[0].primary='awm'; S.loadouts[0].secondary='glock'; G.selectLoadout(0); G.persist();
      G.S.loadoutIdx=2; G.selectLoadout(2); G.UI.loadoutCat='狙击枪'; G.UI.openLoadout();
      const b=document.querySelector('#modalBody .wSkinBtn[data-val="awm"]'); const hasBtn=!!b; if(b) b.click();
      const mb=document.getElementById('modalBody');
      return { hasBtn, wid:G.UI.gsWid, head:(mb.querySelector('.gsHead')||{innerText:''}).innerText, hasGunPick:mb.querySelectorAll('[data-act="gsGun"],.gsGunBtn').length, slot:mb.querySelector('.gsSlotTab.on')?.dataset.val };
    })())`));
    chk(tag + ' 关闭改装返回背包，点击 AWM 卡片「🔧 改装」按钮：改装对象变为 AWM（面板内无选枪入口）', switchRes.hasBtn && switchRes.wid === 'awm' && /AWM/i.test(switchRes.head) && switchRes.hasGunPick === 0 && switchRes.slot === 'optic', switchRes);
    await p.ev(`(()=>{ G.UI.closeModal(); G.S.loadouts[0].primary='m4a1'; G.selectLoadout(0); G.UI.openGunsmith(); })()`); await p.wait(220);
    await p.ev(`(()=>{ const b=document.querySelector('#modalBody [data-act="gsReset"]'); if(b) b.click(); })()`); await p.wait(150);
    const resetRes = J(await p.ev(`JSON.stringify((()=>{ const S=G.S, mb=document.getElementById('modalBody'); return { raw:S.gunsmith&&S.gunsmith.m4a1, wid:G.UI.gsWid, active:G.UI.gsSlot, pv:!!(G.UI._gsPv&&G.UI._gsPv.raf), title:(mb.querySelector('.gsSecTitle')||{innerText:''}).innerText }; })())`));
    chk(tag + ' 「恢复原厂」清空当前主武器改装并保持当前配件标签/预览正常', resetRes.wid === 'm4a1' && resetRes.active === 'optic' && !resetRes.raw && resetRes.pv && /当前：/.test(resetRes.title), resetRes);
    await p.ev(`G.UI.closeModal()`); await p.wait(160);
    const closed = J(await p.ev(`JSON.stringify((()=>{ const a={ pvNull: G.UI._gsPv === null, modal: document.getElementById('modal').classList.contains('on') }; G.UI.openModal('测试','', '<div>x</div>',[{label:'关闭',fn:()=>G.UI.closeModal()}]); a.leak=!!document.querySelector('#modal .modalBox.wideGs'); G.UI.closeModal(); return a; })())`));
    chk(tag + ' 关闭弹窗释放预览渲染器，再开其它弹窗无宽体样式残留', closed.pvNull && !closed.modal && !closed.leak, closed);
    chk(tag + ' 全流程无脚本错误', p.errors.length === 0, p.errors.slice(0, 3));
  } catch (e) {
    chk(tag + ' 运行异常', false, String(e && e.stack || e));
  } finally { await p.close(); }
}

await run('pc', { width: 1280, height: 680 });
await run('mobile', { width: 844, height: 390, mobile: true });
console.log(`\n==== 汇总：PASS ${pass} / FAIL ${fail} ====`);
if (fail) console.log('失败项：' + fails.join(' | '));
process.exit(fail ? 1 : 0);
