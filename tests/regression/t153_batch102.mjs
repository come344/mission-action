// 第 102 批（v94.8）验收：排位可见界面不再暴露内部难度档位（新兵/老兵/精英/噩梦）
//  - 内部 diff/diffName 仍保留用于强度计算与存档；公开 label/boostLabel 改为「标准竞技 / 段位加成」
//  - 排位部署页隐藏难度选择条；匹配遮罩段位行、随机模式行、暂停面板均不出现难度档位
//  - 结算标题/回放标题在排位下省略难度档位；普通娱乐模式仍保留玩家自选难度
import { launch } from '../lib/cdp.mjs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';

const __HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__HERE, '../..');
const FILE = path.join(ROOT, '使命行动.html');
const url = pathToFileURL(FILE).href;
const HTML = fs.readFileSync(FILE, 'utf8');
const DIFF_WORDS = ['新兵', '老兵', '精英', '噩梦'];
let pass = 0, fail = 0; const fails = [];
const chk = (n, ok, info) => { console.log((ok ? '  PASS ' : '  FAIL ') + n + (ok ? '' : ' :: ' + JSON.stringify(info))); if (ok) pass++; else { fail++; fails.push(n); } };
const J = s => JSON.parse(s);
const hasDiff = text => DIFF_WORDS.some(w => String(text || '').includes(w));

chk('源码：排位规则公开标签不再拼接「难度 噩梦/精英/老兵/新兵」',
  !/label:\s*'难度 '\s*\+/.test(HTML) && !/难度 ' \+ diffNames/.test(HTML));
chk('源码：排位部署/匹配/暂停/结算/回放均按 ranked 分支隐藏难度档位',
  /d\.ranked \? '标准竞技'/.test(HTML) && /rec\.ranked \? '' : \(' · '/.test(HTML)
  && /res\.ranked \? '' : \(' · '/.test(HTML) && /(rankedMode \? '标准竞技'|Game\.cfg && Game\.cfg\.ranked\) \? '标准竞技')/.test(HTML));

for (const cfg of [{ w: 1280, h: 680, m: false, tag: '桌面' }, { w: 844, h: 390, m: true, tag: '手机' }]) {
  const b = await launch({ width: cfg.w, height: cfg.h, mobile: cfg.m });
  const ev = b.ev, wait = b.wait, tag = cfg.tag;
  try {
    await b.nav(url);
    for (let i = 0; i < 240; i++) { if (await ev('!!(window.G&&G.Game&&G.UI&&G.UI.screen==="menu")')) break; await wait(100); }
    chk(tag + ' 启动无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));

    const unit = J(await ev(`(()=>{
      const out = {};
      const hi = G.rankedRule(3000);
      const lo = G.rankedRule(0);
      out.hiDiff = hi.diff; out.hiDiffName = hi.diffName; out.hiLabel = hi.label; out.hiBoost = hi.boostLabel;
      out.loDiff = lo.diff; out.loDiffName = lo.diffName; out.loLabel = lo.label; out.loBoost = lo.boostLabel;
      return JSON.stringify(out);
    })()`));
    chk(tag + ' 内部排位强度字段仍随段位变化，但公开标签不含难度档位',
      unit.hiDiff === 3 && unit.loDiff === 0 && unit.hiDiffName === '噩梦' && unit.loDiffName === '新兵'
      && !hasDiff(unit.hiLabel) && !hasDiff(unit.hiBoost) && !hasDiff(unit.loLabel) && !hasDiff(unit.loBoost), unit);

    const deploy = J(await ev(`(()=>{
      const out = {};
      G.S.rp = 3000;
      const ui = G.UI;
      ui.openDeploy(null, { ranked: true });
      const chips = ui.$('diffChips');
      const title = chips ? chips.previousElementSibling : null;
      out.chipsHidden = chips ? chips.style.display === 'none' : false;
      out.titleHidden = title ? title.style.display === 'none' : false;
      out.tag = ui.$('dpDiffTag').textContent;
      out.sub = ui.$('deploySub').textContent;
      out.chipsText = chips ? chips.innerText : '';
      return JSON.stringify(out);
    })()`));
    chk(tag + ' 排位部署页隐藏难度选择条与标题，顶部标签为「标准竞技」',
      deploy.chipsHidden && deploy.titleHidden && deploy.tag === '标准竞技' && !hasDiff(deploy.sub), deploy);

    const match = J(await ev(`(()=>{
      const out = {};
      const ui = G.UI;
      ui.startRankedMatch({ avoidMapId: '' });
      out.started = !!ui.mmRunning;
      return JSON.stringify(out);
    })()`));
    await wait(650);
    const overlay = J(await ev(`(()=>{
      const out = { found: false };
      const ov = G.UI.mmEl;
      if (ov) {
        const lines = ov.querySelectorAll('.mmLines div');
        out.found = true;
        out.tier = ov.querySelector('.mmTier').textContent;
        out.modeLine = lines[1] ? lines[1].querySelector('b').textContent : '';
        out.state = ov.querySelector('.mmState').textContent;
      }
      return JSON.stringify(out);
    })()`));
    chk(tag + ' 排位匹配遮罩：段位行与随机模式行不出现难度档位（可保留段位加成）',
      match.started && overlay.found && !hasDiff(overlay.tier) && !hasDiff(overlay.modeLine), overlay);
    await ev(`(()=>{ G.UI.stopMatchmaking(true); return 1; })()`);

    const paused = J(await ev(`(()=>{
      const out = {};
      const g = G.Game;
      g.startBattle({ mode: 'tdm', mapId: 'desert', diff: 3, ranked: true, training: false });
      g.subState = 'playing'; g.playerLocked = false; g.paused = false; g.frozenAI = true; g.countdown = 0;
      G.UI.pauseGame();
      const body = document.getElementById('modalBody');
      const row = [...(body ? body.querySelectorAll('.setRow') : [])].find(x => x.innerText.includes('竞技规则') || x.innerText.includes('对局难度'));
      out.modal = !!G.UI.modalOpen;
      out.body = body ? body.innerText : '';
      out.diffRow = row ? row.innerText : '';
      return JSON.stringify(out);
    })()`));
    chk(tag + ' 排位暂停面板难度行显示「标准竞技」，不暴露内部噩梦/精英等档位',
      paused.modal && /标准竞技/.test(paused.diffRow) && !hasDiff(paused.body), paused);
    await ev(`(()=>{ G.UI.closeModal(); return 1; })()`);

    chk(tag + ' 全流程无脚本错误', b.errors.length === 0, b.errors.slice(0, 3));
  } catch (e) { fail++; fails.push(tag + ' 异常 ' + e.message); console.log('  FAIL ' + tag + ' 异常 :: ' + e.message); }
  finally { await b.close(); }
}
console.log('\n==== t153 第102批：' + pass + ' PASS / ' + fail + ' FAIL ====');
if (fails.length) console.log('FAILS: ' + fails.join(' | '));
process.exit(fail ? 1 : 0);
