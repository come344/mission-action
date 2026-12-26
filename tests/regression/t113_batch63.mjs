// 第 63 批验收：枪械改装「配件」全部改为横向预览（槽位单行横向条 + 卡片内名称/说明横向排布 + 可拖动/滑动/箭头/Shift 滚轮），枪械模型预览板块保持不变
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

async function waitFor(fn, timeout = 2800, step = 80) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    try { if (await fn()) return true; } catch (e) {}
    await new Promise(r => setTimeout(r, step));
  }
  return false;
}

async function run(tag, opts) {
  console.log('==== ' + tag + ' ====');
  const p = await launch(opts);
  const isMobile = !!opts.mobile;
  await p.nav(url);
  for (let i = 0; i < 150; i++) { if (await p.ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await p.wait(100); }
  chk(tag + ' 启动无脚本错误', p.errors.length === 0, p.errors.slice(0, 3));

  // 通过大厅真实按钮打开枪械改装
  await p.ev(`document.getElementById('btnGunsmith').click()`);
  await p.wait(350);
  const top = J(await p.ev(`JSON.stringify((()=>{
    const m=document.getElementById('modal'), mb=document.getElementById('modalBody');
    const pv=document.getElementById('gsPvWrap'), cv=document.getElementById('gsPv');
    const guns=mb.querySelector('.gsGuns'), head=mb.querySelector('.gsHead'), tip=mb.querySelector('.gsAttTip');
    const strips=[...mb.querySelectorAll('.gsChips[data-gsstrip]')];
    const chips=[...mb.querySelectorAll('.gsAttChip')];
    const rowInfo=strips.map(s=>{
      const cs=getComputedStyle(s), r=s.getBoundingClientRect();
      const tops=[...s.children].map(c=>Math.round(c.getBoundingClientRect().top));
      return {slot:s.dataset.gsstrip, wrap:cs.flexWrap, ox:cs.overflowX, sw:s.scrollWidth, cw:s.clientWidth, n:s.children.length, singleRow:Math.max(...tops)-Math.min(...tops)<=1, left:s.scrollLeft};
    });
    const textInfo=chips.map(c=>{
      const cs=getComputedStyle(c), b=c.querySelector('b'), sp=c.querySelector('span');
      const br=b.getBoundingClientRect(), sr=sp.getBoundingClientRect();
      return {dir:cs.flexDirection, w:Math.round(c.getBoundingClientRect().width), h:Math.round(c.getBoundingClientRect().height), leftOK:sr.left>=br.right-1, vdy:Math.abs((br.top+br.height/2)-(sr.top+sr.height/2))};
    });
    const cvR=cv.getBoundingClientRect(), pvR=pv.getBoundingClientRect(), gR=guns.getBoundingClientRect();
    const order=(a,b)=>{try{return (a.compareDocumentPosition(b)&Node.DOCUMENT_POSITION_FOLLOWING)!==0;}catch(e){return false;}};
    return {
      on:m.classList.contains('on'), title:document.getElementById('modalTitle').innerText,
      pv:{exists:!!pv&&!!cv, attrW:cv.width, attrH:cv.height, cssW:Math.round(cvR.width), cssH:Math.round(cvR.height), wrapH:Math.round(pvR.height), wrapW:Math.round(pvR.width), gunsW:Math.round(gR.width), has3d:!!(G.UI._gsPv&&G.UI._gsPv.renderer&&G.UI._gsPv.gun&&G.UI._gsPv.raf), tip:!!pv.querySelector('.gsPvTip'), ops:pv.querySelectorAll('.gsPvOps button').length, inSlider:!!pv.closest('.gsSlider'), afterGuns:order(guns,pv), beforeHead:order(pv,head)},
      strips:rowInfo, chipN:chips.length, chipRowAll:textInfo.every(x=>x.dir==='row'), textLeftAll:textInfo.every(x=>x.leftOK), textVAll:textInfo.every(x=>x.vdy<=2.5), widths:[...new Set(textInfo.map(x=>x.w))], heights:[...new Set(textInfo.map(x=>x.h))],
      tips:tip?tip.innerText:'', hints:[...mb.querySelectorAll('.gsHint')].map(x=>x.innerText), arrows:mb.querySelectorAll('.gsArrow').length,
      leftOff:mb.querySelectorAll('.gsArrowL.off').length, rightOff:mb.querySelectorAll('.gsArrowR.off').length,
      mw:document.getElementById('modal').getBoundingClientRect().width, vw:innerWidth, mbSw:mb.scrollWidth, mbCw:mb.clientWidth, mbScrollH:mb.scrollHeight, mbClientH:mb.clientHeight
    };})())`));
  chk(tag + ' 枪械改装弹窗正常打开（真实入口按钮）', top.on && top.title.indexOf('枪械改装') >= 0, { on: top.on, title: top.title });
  chk(tag + ' 模型预览板块保持原样：640×340 画布、桌面 CSS 高 236、控件 4 个、3D 渲染运行', top.pv.exists && top.pv.attrW === 640 && top.pv.attrH === 340 && (isMobile ? top.pv.cssH === 236 : top.pv.cssH === 236) && top.pv.wrapH === 238 && Math.abs(top.pv.wrapW - top.pv.gunsW) <= 2 && top.pv.has3d && top.pv.tip && top.pv.ops === 4, top.pv);
  chk(tag + ' 模型预览板块位置未变：仍在枪械列表之后、枪械信息之前，未被放入横向配件条', top.pv.afterGuns && top.pv.beforeHead && !top.pv.inSlider, top.pv);
  chk(tag + ' 六大槽位全部为单行横向配件条（6 条、无换行、可横向滚动）', top.strips.length === 6 && top.strips.map(x => x.slot).join(',') === 'optic,muzzle,barrel,grip,mag,stock' && top.strips.every(x => x.wrap === 'nowrap' && x.ox === 'auto' && x.sw > x.cw + 100 && x.singleRow), top.strips);
  chk(tag + ' 全部配件卡片内部为横向排布（名称在左、说明在右、垂直居中对齐）', top.chipN >= 80 && top.chipRowAll && top.textLeftAll && top.textVAll, { n: top.chipN, row: top.chipRowAll, left: top.textLeftAll, v: top.textVAll });
  chk(tag + ' 配件卡片尺寸一致（横向长卡；桌面 276×46）', top.chipN >= 80 && top.widths.length === 1 && top.widths[0] === 276 && top.heights.length === 1 && top.heights[0] === 46, { w: top.widths, h: top.heights });
  chk(tag + ' 横向滑动提示 / 箭头 / 两端状态正常', top.tips.indexOf('横向排列') >= 0 && top.tips.indexOf('左右拖动') >= 0 && top.hints.length === 6 && top.hints.every(t => t.indexOf('拖动') >= 0 && t.indexOf('滑动') >= 0) && top.arrows === 12 && top.leftOff === 6 && top.rightOff === 0, { tips: top.tips, hints: top.hints, arrows: top.arrows, lo: top.leftOff, ro: top.rightOff });
  chk(tag + ' 弹窗无横向溢出（不撑破界面）', top.mbSw <= top.mbCw + 4 && top.mw <= top.vw + 1, { sw: top.mbSw, cw: top.mbCw, mw: top.mw, vw: top.vw });

  // 顶部截图 + 配件区域截图
  await p.shot(DIR + `t113_${tag}_top.png`);
  await p.ev(`(()=>{const mb=document.getElementById('modalBody'); mb.scrollTop=${isMobile ? 500 : 430};})()`);
  await p.wait(180);
  await p.shot(DIR + `t113_${tag}_att.png`);

  // ---------- 箭头左右滑动 ----------
  const arrowR = J(await p.ev(`JSON.stringify((()=>{const a=document.querySelector('.gsArrowR[data-slot="optic"]');const r=a.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,bottom:r.bottom,fh:document.getElementById('modalFoot').getBoundingClientRect().top};})())`));
  chk(tag + ' 右侧箭头位于可视区且未被底栏遮挡', arrowR.bottom > 0 && arrowR.bottom < arrowR.fh, arrowR);
  if (isMobile) {
    await p.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: arrowR.x, y: arrowR.y, id: 1, radiusX: 4, radiusY: 4, force: 1 }] });
    await p.wait(30);
    await p.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } else {
    await p.click(arrowR.x, arrowR.y);
  }
  const movedR = await waitFor(async () => (await p.ev(`document.querySelector('.gsChips[data-gsstrip="optic"]').scrollLeft`)) > 200, 2600);
  const afterR = J(await p.ev(`JSON.stringify((()=>{const mb=document.getElementById('modalBody'),s=mb.querySelector('.gsChips[data-gsstrip="optic"]');return {sl:s.scrollLeft,leftOff:mb.querySelector('.gsArrowL[data-slot="optic"]').classList.contains('off'),rightOff:mb.querySelector('.gsArrowR[data-slot="optic"]').classList.contains('off')};})())`));
  chk(tag + ' 点右侧箭头可向右横向滑动配件', movedR && afterR.sl > 200, afterR);
  chk(tag + ' 横向滑动后左箭头激活、右箭头状态正确', !afterR.leftOff && !afterR.rightOff, afterR);
  const arrowL = J(await p.ev(`JSON.stringify((()=>{const a=document.querySelector('.gsArrowL[data-slot="optic"]');const r=a.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};})())`));
  if (isMobile) {
    await p.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: arrowL.x, y: arrowL.y, id: 2, radiusX: 4, radiusY: 4, force: 1 }] });
    await p.wait(30);
    await p.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } else {
    await p.click(arrowL.x, arrowL.y);
  }
  const movedL = await waitFor(async () => (await p.ev(`document.querySelector('.gsChips[data-gsstrip="optic"]').scrollLeft`)) < afterR.sl - 150, 2600);
  chk(tag + ' 点左侧箭头可向左横向滑动返回', movedL, { before: afterR.sl });

  // ---------- 拖动 / 触摸滑动 ----------
  await p.ev(`(()=>{const mb=document.getElementById('modalBody');const s=mb.querySelector('.gsChips[data-gsstrip="muzzle"]'); s.scrollLeft=0; const r=s.getBoundingClientRect(); const want=innerHeight>=600?300:235; mb.scrollTop += Math.round(r.top-want);})()`);
  await p.wait(180);
  const dragBox = J(await p.ev(`JSON.stringify((()=>{const s=document.querySelector('.gsChips[data-gsstrip="muzzle"]');const r=s.getBoundingClientRect();return {x:Math.round(r.left+r.width*0.65),y:Math.round(r.top+r.height*0.5),top:r.top,bottom:r.bottom};})())`));
  if (isMobile) {
    await p.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: dragBox.x, y: dragBox.y, id: 3, radiusX: 4, radiusY: 4, force: 1 }] });
    for (let i = 1; i <= 5; i++) { await p.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: dragBox.x - i * 36, y: dragBox.y, id: 3, radiusX: 4, radiusY: 4, force: 1 }] }); await p.wait(20); }
    await p.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } else {
    await p.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: dragBox.x, y: dragBox.y, button: 'left', clickCount: 1 });
    await p.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: dragBox.x - 120, y: dragBox.y, button: 'left' });
    await p.wait(40);
    await p.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: dragBox.x - 240, y: dragBox.y, button: 'left' });
    await p.wait(40);
    await p.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: dragBox.x - 240, y: dragBox.y, button: 'left', clickCount: 1 });
  }
  await p.wait(350);
  const afterDrag = J(await p.ev(`JSON.stringify((()=>{const s=document.querySelector('.gsChips[data-gsstrip="muzzle"]');return {sl:s.scrollLeft,cfg:G.S.gunsmith&&G.S.gunsmith.m4a1};})())`));
  chk(tag + (isMobile ? ' 手指横向滑动配件条生效' : ' 鼠标按住横向拖动配件条生效') + ' 且不误触选配件', afterDrag.sl > 150 && !afterDrag.cfg, afterDrag);

  // 竖向滑动配件条：应滚动整个弹窗，而不是卡住
  await p.ev(`(()=>{const mb=document.getElementById('modalBody');const s=mb.querySelector('.gsChips[data-gsstrip="optic"]'); const r=s.getBoundingClientRect(); const want=innerHeight>=600?300:235; mb.scrollTop += Math.round(r.top-want);})()`);
  await p.wait(180);
  const vBox = J(await p.ev(`JSON.stringify((()=>{const mb=document.getElementById('modalBody');const s=mb.querySelector('.gsChips[data-gsstrip="optic"]');const r=s.getBoundingClientRect();return {x:Math.round(r.left+r.width*0.42),y:Math.round(r.top+r.height*0.5),mb:mb.scrollTop,sl:s.scrollLeft,top:r.top,bottom:r.bottom};})())`));
  if (isMobile) {
    await p.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: vBox.x, y: vBox.y, id: 4, radiusX: 4, radiusY: 4, force: 1 }] });
    for (let i = 1; i <= 5; i++) { await p.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: vBox.x, y: vBox.y - i * 14, id: 4, radiusX: 4, radiusY: 4, force: 1 }] }); await p.wait(25); }
    await p.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } else {
    await p.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: vBox.x, y: vBox.y, button: 'left', clickCount: 1 });
    await p.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: vBox.x, y: vBox.y - 50, button: 'left' });
    await p.wait(40);
    await p.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: vBox.x, y: vBox.y - 100, button: 'left' });
    await p.wait(40);
    await p.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: vBox.x, y: vBox.y - 100, button: 'left', clickCount: 1 });
  }
  await p.wait(350);
  const afterV = J(await p.ev(`JSON.stringify((()=>{const mb=document.getElementById('modalBody');const s=mb.querySelector('.gsChips[data-gsstrip="optic"]');return {mb:mb.scrollTop,sl:s.scrollLeft};})())`));
  chk(tag + ' 按住配件条做竖向滑动仍可上下滚动整个弹窗（不会卡住）', afterV.mb > vBox.mb + 25, { before: vBox.mb, after: afterV.mb, sl: afterV.sl });

  // ---------- 电脑端：Shift+滚轮横滑 / 普通滚轮竖滑 ----------
  if (!isMobile) {
    await p.ev(`(()=>{const mb=document.getElementById('modalBody'); mb.scrollTop=450; const s=mb.querySelector('.gsChips[data-gsstrip="optic"]'); s.scrollLeft=400;})()`);
    await p.wait(150);
    const wb = J(await p.ev(`JSON.stringify((()=>{const mb=document.getElementById('modalBody');const s=mb.querySelector('.gsChips[data-gsstrip="optic"]');const r=s.getBoundingClientRect();const a=mb.querySelector('.gsArrowR[data-slot="optic"]');const btnY=a.getBoundingClientRect().top;return {x:Math.round(r.left+160),y:Math.round(r.top+r.height*0.5),sl:s.scrollLeft,mb:mb.scrollTop,top:r.top,bottom:r.bottom};})())`));
    await p.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: wb.x, y: wb.y, deltaX: 0, deltaY: -120, modifiers: 8 });
    await p.wait(260);
    const sh = J(await p.ev(`JSON.stringify((()=>{const mb=document.getElementById('modalBody');const s=mb.querySelector('.gsChips[data-gsstrip="optic"]');return {sl:s.scrollLeft,mb:mb.scrollTop};})())`));
    chk(tag + ' Shift＋滚轮可横向移动配件条，弹窗不上下乱跳', sh.sl < wb.sl - 50 && Math.abs(sh.mb - wb.mb) <= 1, { before: wb, after: sh });
    await p.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: wb.x, y: wb.y, deltaX: 0, deltaY: 120 });
    await p.wait(550);
    const vw = J(await p.ev(`JSON.stringify((()=>{const mb=document.getElementById('modalBody');const s=mb.querySelector('.gsChips[data-gsstrip="optic"]');return {sl:s.scrollLeft,mb:mb.scrollTop,maxS:Math.max(0,mb.scrollHeight-mb.clientHeight)};})())`));
    // 第 74 批：改枪面板改为横向两栏后内容更矮，可能已无纵向可滚空间；此时只要求配件条不被竖滚带动，弹窗不反向乱跳
    chk(tag + ' 普通滚轮在配件条上仍纵向滚动弹窗（无空间时停在底部），配件条位置不变', vw.sl === sh.sl && (vw.mb > sh.mb + 20 || vw.maxS <= sh.mb + 1), { before: sh, after: vw });
  }

  // ---------- 点选远端配件并保持横向滚动位置 ----------
  await p.ev(`(()=>{const mb=document.getElementById('modalBody'); const s=mb.querySelector('.gsChips[data-gsstrip="optic"]'); const r=s.getBoundingClientRect(); const want=innerHeight>=600?300:235; mb.scrollTop += Math.round(r.top-want); s.scrollLeft=0;})()`);
  await p.wait(200);
  // 先通过箭头/直接滚动到远端（直接设置 scrollLeft 模拟用户滑到后面）
  await p.ev(`(()=>{const s=document.querySelector('.gsChips[data-gsstrip="optic"]'); s.scrollLeft=1600;})()`);
  await p.wait(250);
  const pick = J(await p.ev(`JSON.stringify((()=>{const mb=document.getElementById('modalBody');const s=mb.querySelector('.gsChips[data-gsstrip="optic"]');const sr=s.getBoundingClientRect();const fh=document.getElementById('modalFoot').getBoundingClientRect().top;const cs=[...s.children].filter(c=>{const r=c.getBoundingClientRect(); return r.left>sr.left+16 && r.right<Math.min(sr.right,innerWidth)-16 && r.top>0 && r.bottom<fh-4;}); const c=cs[0]; if(!c) return null; const r=c.getBoundingClientRect(); return {val:c.dataset.val,x:Math.round(r.left+r.width/2),y:Math.round(r.top+r.height/2),sl:s.scrollLeft};})())`));
  if (isMobile) {
    await p.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: pick.x, y: pick.y, id: 5, radiusX: 4, radiusY: 4, force: 1 }] });
    await p.wait(30);
    await p.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } else {
    await p.click(pick.x, pick.y);
  }
  const picked = await waitFor(async () => (await p.ev(`G.S.gunsmith&&G.S.gunsmith.m4a1&&G.S.gunsmith.m4a1.optic`)) === pick.val, 1800);
  await p.wait(400);
  const afterPick = J(await p.ev(`JSON.stringify((()=>{const mb=document.getElementById('modalBody');const s=mb.querySelector('.gsChips[data-gsstrip="optic"]');const on=s.querySelector('.chip.on'); const saved=JSON.parse(localStorage.getItem('cod_op_save_v1')||'{}'); return {optic:G.S.gunsmith.m4a1&&G.S.gunsmith.m4a1.optic,on:on&&on.dataset.val,sl:s.scrollLeft,saved:saved.gunsmith&&saved.gunsmith.m4a1&&saved.gunsmith.m4a1.optic,pv:!!(G.UI._gsPv&&G.UI._gsPv.raf),scrollTop:mb.scrollTop};})())`));
  chk(tag + ' 点选横向条远端配件生效并写入存档，选中卡片高亮', picked && afterPick.optic === pick.val && afterPick.on === pick.val && afterPick.saved === pick.val && afterPick.pv, { pick, after: afterPick });
  chk(tag + ' 点选配件后重渲染不跳回最左端（保留横向滚动位置）', afterPick.sl >= 1400 && Math.abs(afterPick.sl - pick.sl) <= 80, { pickSl: pick.sl, after: afterPick.sl });
  await p.shot(DIR + `t113_${tag}_picked.png`);

  // ---------- 换枪保留滚动位置 ----------
  const prevSl = afterPick.sl;
  await p.ev(`(()=>{const b=document.querySelector('#modalBody .gsGunBtn[data-val="ak47"]'); if(b) b.click();})()`);
  await p.wait(450);
  const switched = J(await p.ev(`JSON.stringify((()=>{const s=document.querySelector('.gsChips[data-gsstrip="optic"]'); return {wid:G.UI.gsWid,sl:s?s.scrollLeft:-1,hasPv:!!(G.UI._gsPv&&G.UI._gsPv.raf)};})())`));
  chk(tag + ' 换成 AK-47 后配件条保持滚动位置、模型预览正常重建', switched.wid === 'ak47' && switched.sl >= 1300 && Math.abs(switched.sl - prevSl) <= 100 && switched.hasPv, { prevSl, sw: switched });
  chk(tag + ' 切换后无脚本错误', p.errors.length === 0, p.errors.slice(0, 3));

  // ---------- 重新打开自动定位已选的远端配件 ----------
  await p.ev(`(()=>{const S=G.S; S.gunsmith=S.gunsmith||{}; S.gunsmith.m4a1=Object.assign({},S.gunsmith.m4a1||{},{optic:'o59_8xhd'}); G.persist(); G.UI.closeModal(); G.UI.gsWid='m4a1'; G.UI.gsCat='突击步枪'; G.UI.openGunsmith();})()`);
  await p.wait(400);
  const fresh = J(await p.ev(`JSON.stringify((()=>{const mb=document.getElementById('modalBody'); mb.scrollTop=430; const s=mb.querySelector('.gsChips[data-gsstrip="optic"]');const sr=s.getBoundingClientRect();const on=s.querySelector('.chip.on');const cr=on?on.getBoundingClientRect():null;return {sl:s.scrollLeft,on:on&&on.dataset.val,visible:!!cr&&cr.left>=sr.left-2&&cr.right<=sr.right+2,rightOff:mb.querySelector('.gsArrowR[data-slot="optic"]').classList.contains('off'),pv:!!(G.UI._gsPv&&G.UI._gsPv.raf)};})())`));
  chk(tag + ' 重新打开改装面板时自动把当前已选远端瞄具滚入可视区', fresh.on === 'o59_8xhd' && fresh.sl > 4000 && fresh.visible && fresh.rightOff && fresh.pv, fresh);
  chk(tag + ' 全流程无脚本错误', p.errors.length === 0, p.errors.slice(0, 3));

  await p.close();
  return { pass, fail };
}

let pcRes, mbRes;
try { pcRes = await run('pc', { width: 1280, height: 768 }); } catch (e) { chk('pc 运行异常', false, String(e && e.stack || e)); pcRes = { pass: 0, fail: 1 }; }
try { mbRes = await run('mobile', { width: 844, height: 390, mobile: true }); } catch (e) { chk('mobile 运行异常', false, String(e && e.stack || e)); mbRes = { pass: 0, fail: 1 }; }
console.log(`\n==== 汇总：PASS ${pass} / FAIL ${fail} ====`);
if (fail) console.log('失败项：' + fails.join(' | '));
process.exit(fail ? 1 : 0);