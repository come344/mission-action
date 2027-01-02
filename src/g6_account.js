/* ============================================================================
 * 第 26 批：账号与云同步（g6_account.js）
 * - 注册 / 登录 / 记住密码（本机设备密钥包裹，不存明文密码）/ 退出
 * - 忘记密码：找回码恢复旧密钥 + 绑定邮箱验证码（演示环境验证码直接显示）
 * - 绑定 / 更换邮箱
 * - 云端同步：AES-GCM 加密存档 → 分块上传到公共 ntfy 中转（ntfy.mzte.de，浏览器 CORS 可用）
 *   + 数据本地缓存 + 永久备份码导出/导入（云端缓存约 12 小时，每次登录/对局/定时自动续期）
 * ========================================================================== */
(function () {
  // 第 26 批：多公共 ntfy 中转节点（浏览器 CORS 可用）；上传轮询均衡，拉取并行汇总取最新，避免单节点限流/故障导致云同步失败
  const CLOUDS = ['https://ntfy.tedomum.fr', 'https://notify.utilibre.org', 'https://push.tchncs.de', 'https://ntfy.mzte.de'];
  const PREFIX = 'CODSYNC2';
  const ACC_KEY = 'cod_op_account_v1';        // 当前登录状态 {u, remember}
  const ACCS_KEY = 'cod_op_accounts_v1';      // 本机已保存的账号记录表
  const DEV_KEY = 'cod_op_acc_dev_v1';        // 本机设备密钥（用于「记住密码」自动解锁）
  const IT = 120000;                          // PBKDF2 迭代次数
  const CHUNK = 1400;                         // 单条云端消息分块大小（字符）
  // 第 89 批：持久化云存档服务（server/cloud-sync.mjs）优先于公共 ntfy 中转。
  // 配置方式：<meta name="cod-cloud-api" content="https://your-server"> 或 window.COD_CLOUD_API / 构建 --cloud-api
  function cloudApiBase() {
    try {
      const w = (typeof window !== 'undefined' && window.COD_CLOUD_API) ? String(window.COD_CLOUD_API) : '';
      const m = document.querySelector ? document.querySelector('meta[name="cod-cloud-api"]') : null;
      const v = (w || (m && m.content) || '').trim();
      return v ? v.replace(/\/+$/, '') : '';
    } catch (e) { return ''; }
  }

  const ACC = {};
  let _enc = null, _dec = null;
  const enc = () => (_enc || (_enc = new TextEncoder()));
  const dec = () => (_dec || (_dec = new TextDecoder()));

  function b64(buf) {
    const u = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
    let s = ''; const step = 0x8000;
    for (let i = 0; i < u.length; i += step) s += String.fromCharCode.apply(null, u.subarray(i, i + step));
    return btoa(s);
  }
  function unb64(str) {
    const bin = atob(String(str || '')); const u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return u;
  }
  function randBytes(n) { const u = new Uint8Array(n); crypto.getRandomValues(u); return u; }
  function randB64(n) { return b64(randBytes(n)); }
  function genRecCode() {
    const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; const u = randBytes(8);
    let s = ''; for (let i = 0; i < 8; i++) s += A[u[i] % A.length];
    return s.slice(0, 4) + '-' + s.slice(4);
  }
  function normRecCode(s) { return String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
  function normUser(s) { return String(s || '').trim(); }
  function clone(o) { try { return JSON.parse(JSON.stringify(o)); } catch (e) { return null; } }
  function storeGet(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function storeSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function storeDel(k) { try { localStorage.removeItem(k); } catch (e) { } }
  /* 第 86 批：自动云同步开关按账号持久化在本机（刷新/重新打开后保持用户选择，不再被初始化重置为开启） */
  const AUTOSYNC_KEY = 'cod_op_autosync_v1';
  function autoPrefMap() { const m = storeGet(AUTOSYNC_KEY, {}); return (m && typeof m === 'object') ? m : {}; }
  function autoPrefFor(u) { const m = autoPrefMap(); return m[normUser(u)] !== false; }
  function saveAutoPref(u, on) { const m = autoPrefMap(); m[normUser(u)] = !!on; storeSet(AUTOSYNC_KEY, m); }

  async function sha256Hex(str) {
    const d = await crypto.subtle.digest('SHA-256', enc().encode(str));
    return Array.from(new Uint8Array(d)).map(b => b.toString(16).padStart(2, '0')).join('');
  }
  async function topicOf(u) { return 'codops_a26_' + (await sha256Hex('codops-account-v1|' + normUser(u))).slice(0, 32); }

  async function deriveKey(secret, saltB64, it) {
    const base = await crypto.subtle.importKey('raw', enc().encode(String(secret)), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: unb64(saltB64), iterations: it || IT, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function importDek(dekBytes) { return crypto.subtle.importKey('raw', dekBytes, 'AES-GCM', false, ['encrypt', 'decrypt']); }
  async function aesEnc(key, bytes) {
    const iv = randBytes(12);
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes);
    return { iv: b64(iv), ct: b64(ct) };
  }
  async function aesDec(key, obj) {
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(obj.iv) }, key, unb64(obj.ct));
    return new Uint8Array(pt);
  }
  async function wrapWithPassword(secret, saltB64, dekBytes) {
    const k = await deriveKey(secret, saltB64);
    return aesEnc(k, dekBytes);
  }
  async function unwrapWithPassword(secret, saltB64, wrapped) {
    const k = await deriveKey(secret, saltB64);
    return new Uint8Array(await aesDec(k, wrapped));
  }
  async function encryptSave(rec, dekBytes, save) {
    const k = await importDek(dekBytes);
    const payload = JSON.stringify({ v: 1, save: save, email: rec.email || '', updatedAt: Date.now() });
    return aesEnc(k, enc().encode(payload));
  }
  async function decryptSave(rec, dekBytes) {
    if (!rec || !rec.data) return null;
    try {
      const k = await importDek(dekBytes);
      const pt = await aesDec(k, rec.data);
      const obj = JSON.parse(dec().decode(pt));
      return obj && obj.save ? obj : null;
    } catch (e) { return null; }
  }

  /* 本机设备密钥（记住密码：用设备随机密钥包裹 DEK，本地不保存明文密码） */
  function devSecret() {
    let s = null; try { s = localStorage.getItem(DEV_KEY); } catch (e) { }
    if (!s || s.length < 20) { s = randB64(32); try { localStorage.setItem(DEV_KEY, s); } catch (e) { } }
    return s;
  }

  /* 云端记录：去掉仅限本机的找回码 / 设备包裹；保留账号名便于备份码恢复 */
  function cloudRecord(rec) {
    const c = Object.assign({}, rec);
    delete c.recCode; delete c.wrappedDev; delete c.saltDev; delete c.remember; delete c.localOnly;
    return c;
  }

  function loadAccounts() { const a = storeGet(ACCS_KEY, {}); return (a && typeof a === 'object') ? a : {}; }
  function saveAccounts() { storeSet(ACCS_KEY, ACC._accounts || {}); }
  function loadActive() { const a = storeGet(ACC_KEY, null); return (a && a.u) ? a : null; }
  function saveActive() { if (ACC._active) storeSet(ACC_KEY, ACC._active); else storeDel(ACC_KEY); }

  function saveScore(s) {
    if (!s || typeof s !== 'object') return 0;
    const ach = s.ach && typeof s.ach === 'object' ? Object.keys(s.ach).length : 0;
    const hist = s.stats && Array.isArray(s.stats.history) ? s.stats.history.length : 0;
    return (s.totalXP || 0) * 2 + (s.matches || 0) * 100 + (s.kills || 0) * 3 + (s.wins || 0) * 20 +
      (s.cpTotal || 0) * 0.1 + (s.credits || 0) * 0.05 + ach * 30 + hist * 15 + (s.stats && s.stats.weaponKills ? Object.keys(s.stats.weaponKills).length * 10 : 0);
  }

  ACC.saveScore = saveScore;

  /* 第 98 批：立即把当前存档写入本机账号缓存（只加密写本机，不上传），防止大厅开关类状态在 2.5s 防抖前退出丢失 */
  ACC._localVer = 0; ACC._localDone = 0; ACC._localT = null;
  ACC.flushLocal = async function () {
    if (!ACC.session || ACC._applying) return false;
    const u = ACC.session.u, dek = ACC.session.dek;
    const rec = (ACC._accounts || {})[u];
    if (!rec || !dek) return false;
    const ver = ++ACC._localVer;
    try {
      const data = await encryptSave(rec, dek, G.S);
      if (ver < (ACC._localDone || 0)) return false;
      ACC._localDone = ver;
      rec.data = data; rec.updatedAt = Date.now();
      storeLocal(u, rec);
      return true;
    } catch (e) { return false; }
  };

  /* ============ 第 86 批：双端存档合并（取并集 / 取最大值），避免「后上传覆盖先上传」导致另一台设备进度丢失 ============ */
  ACC.mergeSaves = function (a, b) {
    a = a || {}; b = b || {};
    const out = clone(a) || {};
    const numMax = k => { out[k] = Math.max(Number(a[k]) || 0, Number(b[k]) || 0); };
    const unionArr = k => {
      const A = Array.isArray(a[k]) ? a[k] : [], B = Array.isArray(b[k]) ? b[k] : [];
      const seen = {}; const r = [];
      A.concat(B).forEach(x => { const key = (x && typeof x === 'object') ? JSON.stringify(x) : String(x); if (!seen[key]) { seen[key] = 1; r.push(x); } });
      out[k] = r;
    };
    ['totalXP', 'matches', 'wins', 'kills', 'deaths', 'headshots', 'bestStreak', 'bestWinStreak', 'bestWave', 'rp', 'rankedWins', 'rankedMatches', 'tokens', 'cp', 'cpTotal', 'boxes', 'cratesTotal', 'credits', 'rank', 'rankedPeak', 'killsTotal'].forEach(k => { if (k in a || k in b) numMax(k); });
    // 第 98 批：双倍经验开关属于「已消费卡片后的待生效状态」，任一端开启就保留，避免云端/本地旧档合并后自动关闭
    out.boostNext = !!(a.boostNext || b.boostNext);
    // 未读成就提示队列取并集
    ['achNew', 'achQueue'].forEach(k => {
      const seen = {}; const r = [];
      (Array.isArray(a[k]) ? a[k] : []).concat(Array.isArray(b[k]) ? b[k] : []).forEach(x => { const key = String(x); if (!seen[key]) { seen[key] = 1; r.push(x); } });
      if (r.length) out[k] = r;
    });
    if ((a.weekKey || '') === (b.weekKey || '')) numMax('weekKills');
    // 第 193 批：军需箱每日开启次数合并 —— 同一天取较大已用次数（防双端各开一轮绕过上限），不同天取较新日期记录
    const _cda = a.crateDaily || {}, _cdb = b.crateDaily || {};
    if (_cda.date || _cdb.date) {
      const _da = String(_cda.date || ''), _db = String(_cdb.date || '');
      out.crateDaily = _da > _db ? Object.assign({}, _cda) : _db > _da ? Object.assign({}, _cdb) : { date: _da, used: Math.max(Number(_cda.used) || 0, Number(_cdb.used) || 0) };
    }
    ['unlockedOutfits', 'unlockedSkins', 'unlockedCards', 'outfits', 'skinsList'].forEach(k => { if (Array.isArray(a[k]) || Array.isArray(b[k])) unionArr(k); });
    // 第 93 批：已取消隐藏发现奖励，合并时清理旧存档遗留字段，避免双端继续携带
    delete out.hiddenFound; delete out.hiddenLog;
    // 第 114 批：随机强化养成已删除，云存档合并丢弃旧 meta / credits 字段
    delete out.meta; delete out.credits; delete out.freeCrateDate;
    if (a.bpWeapons || b.bpWeapons) { out.bpWeapons = Object.assign({}, a.bpWeapons || {}); Object.keys(b.bpWeapons || {}).forEach(k => { if (b.bpWeapons[k]) out.bpWeapons[k] = true; }); }
    // 第 98 批：黑市 — 已购历史/已拥有并集，当前周取较新周的商品与已购记录
    if (a.bmWeapons || b.bmWeapons) { out.bmWeapons = Object.assign({}, a.bmWeapons || {}); Object.keys(b.bmWeapons || {}).forEach(k => { if (b.bmWeapons[k]) out.bmWeapons[k] = true; }); }
    if (a.bm || b.bm) {
      const ma = a.bm || {}, mb = b.bm || {};
      const wnum = k => parseInt(String(k || '').replace(/\D/g, ''), 10) || 0;
      const pick = wnum(mb.week) > wnum(ma.week) ? mb : ma;
      const other = pick === ma ? mb : ma;
      const bm = Object.assign({}, pick);
      const uni = (x, y) => { const seen = {}; return [].concat(Array.isArray(x) ? x : [], Array.isArray(y) ? y : []).filter(v => seen[String(v)] ? false : (seen[String(v)] = 1)); };
      bm.owned = uni(ma.owned, mb.owned);
      bm.bought = (ma.week === mb.week) ? uni(ma.bought, mb.bought) : (Array.isArray(pick.bought) ? pick.bought.slice() : []);
      bm.weapons = Object.assign({}, other.weapons || {}, pick.weapons || {});
      const logs = [].concat(Array.isArray(ma.log) ? ma.log : [], Array.isArray(mb.log) ? mb.log : []);
      const seenL = {}; bm.log = logs.filter(r => { const k = r && r.at ? (r.week + '|' + r.at + '|' + r.name) : JSON.stringify(r); return seenL[k] ? false : (seenL[k] = 1); }).sort((x, y) => (y.at || 0) - (x.at || 0)).slice(0, 30);
      if (!Array.isArray(bm.offers) || !bm.offers.length) bm.offers = (Array.isArray(other.offers) ? other.offers : []).slice();
      out.bm = bm;
    }
    if (Array.isArray(a.ach) || Array.isArray(b.ach)) unionArr('ach');
    else if (a.ach || b.ach) { out.ach = Object.assign({}, a.ach || {}); Object.keys(b.ach || {}).forEach(k => { if (!out.ach[k]) out.ach[k] = b.ach[k]; }); }
    // 第 178 批：成就提示已确认集合取并集；云/本地旧档中已完成且已展示的通知不再并集复活（修复成就反复弹窗）
    out.achSeen = {};
    [a, b].forEach(x => {
      const o = x && x.achSeen;
      if (Array.isArray(o)) o.forEach(id => { out.achSeen[id] = 1; });
      else if (o && typeof o === 'object') Object.keys(o).forEach(id => { if (o[id]) out.achSeen[id] = 1; });
    });
    ['achNew', 'achQueue'].forEach(k => {
      if (!Array.isArray(out[k])) return;
      const seen = {};
      out[k] = out[k].filter(id => { const s = String(id); if (seen[s]) return false; seen[s] = 1; return !!(out.ach && out.ach[id]) && !out.achSeen[id]; });
    });
    if (a.stats || b.stats) {
      const sa = a.stats || {}, sb = b.stats || {}; const st = Object.assign({}, sa);
      Object.keys(sb).forEach(k => {
        const va = sa[k], vb = sb[k];
        if (typeof va === 'number' || typeof vb === 'number') st[k] = Math.max(Number(va) || 0, Number(vb) || 0);
        else if (va && vb && typeof va === 'object' && typeof vb === 'object' && !Array.isArray(va) && !Array.isArray(vb)) {
          const o2 = Object.assign({}, va); Object.keys(vb).forEach(kk => { if (typeof vb[kk] === 'number' || typeof va[kk] === 'number') o2[kk] = Math.max(Number(va[kk]) || 0, Number(vb[kk]) || 0); else if (!(kk in o2)) o2[kk] = vb[kk]; }); st[k] = o2;
        } else if (!(k in st)) st[k] = vb;
      });
      if (Array.isArray(sa.history) || Array.isArray(sb.history)) {
        const hA = (sa.history || []).slice(-20), hB = (sb.history || []).slice(-20);
        const segs = hA.concat(hB); const uniq = []; const seen = {};
        segs.forEach(r => { const k2 = (r && r.at) ? ('t' + r.at + '_' + (r.mode || '') + '_' + (r.score || '')) : JSON.stringify(r); if (!seen[k2]) { seen[k2] = 1; uniq.push(r); } });
        uniq.sort((x, y) => ((x && x.at) || 0) - ((y && y.at) || 0)); st.history = uniq.slice(-30);
      }
      out.stats = st;
    }
    // 通行证：同赛季取较优进度并合并收藏；跨赛季取当前存档的
    if (a.bp && b.bp && a.bp.season === b.bp.season) {
      const ba = a.bp, bb = b.bp; const bp = Object.assign({}, ba);
      bp.lv = Math.max(ba.lv || 1, bb.lv || 1); bp.xp = Math.max(ba.xp || 0, bb.xp || 0);
      bp.bought = !!(ba.bought || bb.bought); bp.granted = Math.max(ba.granted || 0, bb.granted || 0);
      bp.extraLv = Math.max(ba.extraLv || 0, bb.extraLv || 0); bp.extraGranted = Math.max(ba.extraGranted || 0, bb.extraGranted || 0);
      bp.notice = (ba.notice || bb.notice) ? ((ba.lv || 1) >= (bb.lv || 1) ? (ba.notice || bb.notice) : (bb.notice || ba.notice)) : null;
      bp.unread = Math.max(Number(ba.unread) || 0, Number(bb.unread) || 0);
      const collA = ba.coll || {}, collB = bb.coll || {}; const coll = {};
      ['chars', 'skins', 'cards', 'weapons'].forEach(k => { const seen = {}; coll[k] = [].concat(collA[k] || [], collB[k] || []).filter(x => seen[x] ? false : (seen[x] = 1)); });
      bp.coll = coll;
      const logs = [].concat(Array.isArray(ba.log) ? ba.log : [], Array.isArray(bb.log) ? bb.log : []);
      logs.sort((x, y) => (y && y.at || 0) - (x && x.at || 0)); bp.log = logs.slice(0, 24);
      const his = [].concat(Array.isArray(ba.history) ? ba.history : [], Array.isArray(bb.history) ? bb.history : []);
      bp.history = his.slice(-8);
      out.bp = bp;
    }
    // 赛季：同一 start 取更高峰值；取较新开始的那个
    if (a.season && b.season) {
      const sa = a.season, sb = b.season; const pickSeason = (sb.start || 0) > (sa.start || 0) ? sb : sa;
      const ss = Object.assign({}, pickSeason);
      if (sa.start === sb.start) {
        ss.peakRp = Math.max(sa.peakRp || 0, sb.peakRp || 0);
        ss.peakStars = Math.max(sa.peakStars || 0, sb.peakStars || 0);
        ss.peakTierIdx = Math.max(sa.peakTierIdx || 0, sb.peakTierIdx || 0);
        const rs = [].concat(sa.resets || [], sb.resets || []); ss.resets = rs.slice(-6);
      }
      out.season = ss;
    }
    // 每月签到：累计取最大；同月进度取较多、记录合并
    if (a.sign || b.sign) {
      const ga = a.sign || {}, gb = b.sign || {};
      const pickG = (ga.month === gb.month) ? ((ga.count || 0) >= (gb.count || 0) ? ga : gb) : ((ga.total || 0) >= (gb.total || 0) ? ga : gb);
      const sg = Object.assign({}, pickG); sg.total = Math.max(ga.total || 0, gb.total || 0);
      if (ga.month === gb.month) { sg.count = Math.max(ga.count || 0, gb.count || 0); sg.last = String(ga.last || '') > String(gb.last || '') ? ga.last : gb.last; }
      out.sign = sg;
    }
    // 每日任务 / 抽奖 / 周榜：取当天/当周更完整的一份
    if (a.daily && b.daily) out.daily = ((b.daily.date || '') > (a.daily.date || '')) ? b.daily : (((a.daily.date || '') === (b.daily.date || '') && (b.daily.items || []).length > (a.daily.items || []).length) ? b.daily : a.daily);
    if (a.draw && b.draw && (b.draw.week || '') > (a.draw.week || '')) out.draw = b.draw;
    // 周榜：取较新周并按数值合并名次，保留本周是否已弹过周榜提示
    if (a.board || b.board) {
      const ba = a.board || {}, bb = b.board || {};
      const wnum = k => parseInt(String(k || '').replace(/\D/g, ''), 10) || 0;
      const newer = wnum(bb.week) > wnum(ba.week) ? bb : ba, older = newer === ba ? bb : ba;
      const bd = Object.assign({}, newer);
      bd.noticeWeek = wnum(bb.noticeWeek) >= wnum(ba.noticeWeek) ? (bb.noticeWeek || '') : (ba.noticeWeek || '');
      if (ba.week === bb.week) {
        bd.myRank = Math.max(Number(ba.myRank) || 0, Number(bb.myRank) || 0) || 0;
        bd.bestRank = Math.max(Number(ba.bestRank) || 0, Number(bb.bestRank) || 0) || 0;
        bd.prevRank = Math.max(Number(ba.prevRank) || 0, Number(bb.prevRank) || 0) || 0;
      }
      out.board = bd;
      if (!out.weekKey) out.weekKey = newer.week || older.week || '';
    }
    if (typeof G.migrateSave === 'function') { try { G.migrateSave(out); } catch (e) { } }
    return out;
  };

  /* 把云端/备份存档原地合并进 G.S（保持 G.S 对象引用不变，所有模块都读同一份） */
  ACC.applySave = function (raw) {
    if (!raw || typeof raw !== 'object') return false;
    const def = G.defaultSave();
    const merge = (d, r) => {
      if (r === undefined || r === null) return clone(d);
      if (Array.isArray(r)) return clone(r);
      if (typeof r !== 'object') return r;
      if (!d || typeof d !== 'object' || Array.isArray(d)) return clone(r);
      const out = {};
      Object.keys(d).forEach(k => { out[k] = (r[k] === undefined) ? clone(d[k]) : merge(d[k], r[k]); });
      Object.keys(r).forEach(k => { if (!(k in out)) out[k] = clone(r[k]); });
      return out;
    };
    const merged = merge(def, raw);
    // 校正已失效的装备（防止旧数据异常）
    if (!merged.loadout || !CARDS.some(c => c.id === merged.loadout.card)) {
      merged.loadout = merged.loadout || def.loadout; merged.loadout.card = CARDS[0].id;
    }
    if (!merged.skins || typeof merged.skins !== 'object') merged.skins = {};
    if (typeof G.migrateSave === 'function') { try { G.migrateSave(merged); } catch (e) { } }
    if (typeof G.scrubMetaLogs === 'function') { try { G.scrubMetaLogs(merged); } catch (e) { } }
    if (typeof G.normalizeUnlockSave === 'function') G.normalizeUnlockSave(merged);
    // 第 46 批：云存档 / 旧备份同样规范化三组自定义配装，并恢复 loadout ↔ loadouts[loadoutIdx] 引用
    if (typeof G.normalizeLoadouts === 'function') G.normalizeLoadouts(merged);
    ACC._applying = true;
    try {
      const cur = G.S;
      Object.keys(cur).forEach(k => { delete cur[k]; });
      Object.assign(cur, merged);
      if (typeof G.normalizeLoadouts === 'function') G.normalizeLoadouts(cur);
      if (typeof G.applyVolume === 'function') G.applyVolume();   // 第 79 批：云存档恢复后按存档里的音量大小重新应用主增益
      G.persist();
    } catch (e) {
      console.warn('[账号] 应用存档失败', e);
      return false;
    } finally { ACC._applying = false; }
    try {
      if (G.UI) {
        if (G.UI.syncAutoButtons) G.UI.syncAutoButtons();
        if (G.UI.refreshMenu) G.UI.refreshMenu();
      }
    } catch (e) { }
    return true;
  };

  /* ---------------- 云端中转（多节点 ntfy） ---------------- */
  async function fetchT(url, opt, ms) {
    const ctl = new AbortController();
    const tm = setTimeout(() => { try { ctl.abort(); } catch (e) { } }, ms || 7000);
    try { return await fetch(url, Object.assign({ cache: 'no-store', signal: ctl.signal }, opt || {})); }
    finally { clearTimeout(tm); }
  }
  function parseCloudText(text) {
    const groups = new Map();
    for (const line of String(text || '').split('\n')) {
      if (!line || line.indexOf(PREFIX) < 0) continue;
      let ev; try { ev = JSON.parse(line); } catch (e) { continue; }
      const m = ev && ev.message; if (!m || m.indexOf(PREFIX + '|') !== 0) continue;
      const p = m.split('|'); if (p.length < 5) continue;
      const sid = p[1], idx = parseInt(p[2], 10), total = parseInt(p[3], 10), data = p.slice(4).join('|');
      if (!sid || !(idx >= 0) || !(total > 0) || idx >= total) continue;
      let g = groups.get(sid); if (!g) { g = { sid, total, parts: {}, time: 0 }; groups.set(sid, g); }
      g.parts[idx] = data; g.total = total; g.time = Math.max(g.time, ev.time || 0);
    }
    const out = [];
    for (const g of groups.values()) {
      if (Object.keys(g.parts).length !== g.total) continue;
      let json = ''; for (let i = 0; i < g.total; i++) json += (g.parts[i] || '');
      try { const rec = JSON.parse(json); if (rec && rec.u && rec.saltPw && rec.wrappedPw) out.push({ sid: g.sid, time: g.time, rec }); } catch (e) { }
    }
    return out;
  }
  async function fetchCloudRecord(u) {
    const topic = await topicOf(u);
    const _api = cloudApiBase();
    if (_api) {
      // 持久化后端：保存客户端 AES-GCM 加密记录；无过期时间，支持跨设备恢复
      let res;
      try { res = await fetchT(_api + '/api/records/' + encodeURIComponent(topic), null, 8000); }
      catch (e) { throw new Error('云存档服务无法连接（' + _api + '），请检查网络或稍后重试'); }
      if (res.status === 404) return null;
      if (!res.ok) throw new Error('云存档服务返回 HTTP ' + res.status + (res.status === 429 ? '（请求过于频繁，请稍后重试）' : ''));
      let rec; try { rec = await res.json(); } catch (e) { throw new Error('云存档数据损坏，无法解析'); }
      return (rec && rec.u && rec.saltPw && rec.wrappedPw) ? rec : null;
    }
    // 兼容回退：未配置持久化后端时使用旧版公共 ntfy 中转（第三方节点，可能限流/过期）
    // 并行向全部节点查询（单个节点失败/限流不影响其它节点），按 sid 降序取最新完整记录
    const lists = await Promise.all(CLOUDS.map(async (base) => {
      try {
        const res = await fetchT(base + '/' + topic + '/json?poll=1&since=all', null, 6500);
        if (!res.ok) { if (res.status === 429) ACC._down[base] = Date.now() + 60000; return []; }
        return parseCloudText(await res.text());
      } catch (e) { return []; }
    }));
    const all = []; lists.forEach(l => l.forEach(x => all.push(x)));
    if (!all.length) return null;
    all.sort((a, b) => (a.sid < b.sid ? 1 : a.sid > b.sid ? -1 : (b.time - a.time)));
    return all[0].rec;
  }
  async function putCloudRecord(u, rec) {
    const topic = await topicOf(u);
    const clean = cloudRecord(rec);
    const json = JSON.stringify(clean);
    const _api = cloudApiBase();
    if (_api) {
      let res;
      try { res = await fetchT(_api + '/api/records/' + encodeURIComponent(topic), { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: json }, 10000); }
      catch (e) { throw new Error('云存档服务无法连接（' + _api + '），本机存档已保留，稍后会自动重试'); }
      if (!res.ok) throw new Error('云端上传失败 HTTP ' + res.status + (res.status === 429 ? '（请求过于频繁，请稍后重试）' : ''));
      let out = null; try { out = await res.json(); } catch (e) { }
      return { sid: (out && out.topic) || topic, total: 1, bytes: json.length, server: _api };
    }
    // 兼容回退：旧版公共 ntfy 中转（第三方节点，消息会过期/限流）
    const chunks = []; for (let i = 0; i < json.length; i += CHUNK) chunks.push(json.slice(i, i + CHUNK));
    const total = chunks.length;
    const sid = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const now = Date.now();
    // 候选顺序：从轮询游标开始；处于 429 冷却中的节点放到最后
    const n = CLOUDS.length; const cur = ACC._srvCursor || 0; const order = [];
    for (let k = 0; k < n; k++) order.push((cur + k) % n);
    order.sort((a, b) => ((ACC._down[CLOUDS[a]] || 0) > now ? 1 : 0) - ((ACC._down[CLOUDS[b]] || 0) > now ? 1 : 0));
    let lastErr = '';
    for (const idx of order) {
      const base = CLOUDS[idx]; let ok = true;
      for (let i = 0; i < total; i++) {
        const body = PREFIX + '|' + sid + '|' + i + '|' + total + '|' + chunks[i];
        let r;
        try { r = await fetchT(base + '/' + topic, { method: 'POST', body, headers: { 'X-Message-Expire': '7d' } }, 8000); }
        catch (e) { ok = false; lastErr = '云端上传失败（网络不可用）'; break; }
        if (!r.ok) { ok = false; lastErr = '云端上传失败 HTTP ' + r.status; if (r.status === 429) ACC._down[base] = Date.now() + 90000; break; }
      }
      if (ok) {
        delete ACC._down[base];
        ACC._srvCursor = (idx + 1) % n;   // 成功后轮换到下一个节点，均衡负载避免单节点限流
        return { sid, total, bytes: json.length, server: base };
      }
    }
    throw new Error(lastErr || '云端上传失败（所有中转节点暂不可用，请稍后重试）');
  }

  /* ---------------- 内部：写入本机账号 / 会话 ---------------- */
  function storeLocal(u, rec) { ACC._accounts[normUser(u)] = rec; saveAccounts(); }
  function setSession(u, dekBytes, key, remember) {
    const uu = normUser(u);
    ACC.session = { u: uu, dek: dekBytes, key, autoSync: autoPrefFor(uu), since: Date.now() };   // 第 86 批：读取本机保存的自动云同步开关
    ACC._active = { u: uu, remember: !!remember, autoSync: autoPrefFor(uu) };
    saveActive();
  }
  ACC.setAutoSync = function (on) {
    on = !!on;
    if (ACC.session) { ACC.session.autoSync = on; saveAutoPref(ACC.session.u, on); }
    if (ACC._active) { ACC._active.autoSync = on; saveActive(); }
    if (!on) {
      if (ACC._timer) { clearTimeout(ACC._timer); ACC._timer = null; }
      if (ACC._retryTimer) { clearTimeout(ACC._retryTimer); ACC._retryTimer = null; }
    }
    return on;
  };
  ACC.cloudMode = function () {
    const api = cloudApiBase();
    return { mode: api ? 'persistent' : 'legacy', api, label: api ? '持久化云存档' : '旧版公共中转' };
  };
  ACC.status = function () {
    const s = ACC.session; const a = s ? (ACC._accounts || {})[s.u] : null; const act = ACC._active || {};
    return {
      logged: !!s, u: s ? s.u : '', email: a ? (a.email || '') : '', remember: !!(s && act.remember),
      autoSync: !!(s && s.autoSync), hasRec: !!(a && a.recCode), recCode: a ? (a.recCode || '') : '',
      lastSync: ACC._lastSync || (a && a.updatedAt) || 0, uploading: !!ACC._uploading, dirty: !!ACC._dirty,
      lastError: ACC._lastError || ''
    };
  };

  /* 异步初始化：读取本机账号；若上次勾选「记住密码」且设备密钥存在，自动解锁登录 */
  ACC.init = async function () {
    ACC._accounts = loadAccounts();
    ACC._active = loadActive();
    ACC.session = null; ACC._uploading = false; ACC._dirty = false; ACC._lastError = ''; ACC._saveVer = ACC._saveVer || 0;
    const act = ACC._active, rec = act && ACC._accounts[act.u];
    if (act && act.remember && rec && rec.wrappedDev && rec.saltDev) {
      try {
        const ds = devSecret();
        const dek = await unwrapWithPassword(ds, rec.saltDev, rec.wrappedDev);
        const key = await importDek(dek);
        ACC.session = { u: act.u, dek, key, autoSync: autoPrefFor(act.u), since: Date.now() };   // 第 86 批：保持上次关闭自动云同步的选择
      } catch (e) { ACC.session = null; }
    }
    ACC._inited = true;
    return ACC.status();
  };

  async function wrapRemember(u, rec, dek, on) {
    if (on) {
      const ds = devSecret();
      rec.saltDev = rec.saltDev || randB64(16);
      rec.wrappedDev = await wrapWithPassword(ds, rec.saltDev, dek);
      rec.remember = true;
    } else { delete rec.wrappedDev; delete rec.saltDev; rec.remember = false; }
  }

  /* 查询云端 / 本机账号（忘记密码第一步） */
  ACC.findAccount = async function (uRaw) {
    const u = normUser(uRaw);
    if (u.length < 2) return { ok: false, error: '请输入账号（至少 2 个字符）' };
    let cloud = null, cloudErr = '';
    try { cloud = await fetchCloudRecord(u); } catch (e) { cloudErr = String(e.message || e); }
    const local = (ACC._accounts || {})[u] || null;
    const rec = cloud || local;
    if (!rec) return { ok: false, error: cloudErr ? ('查询失败：' + cloudErr + '，本机也没有该账号') : '未找到该账号（请检查账号名，或先在原设备登录并上传云端）', cloudErr };
    return { ok: true, u, rec, email: (local && local.email) || (cloud && cloud.email) || '', fromCloud: !!cloud, fromLocal: !cloud && !!local, cloudErr };
  };

  /* 注册：生成随机 DEK，用密码和找回码分别包裹；加密当前存档并上传 */
  ACC.register = async function (uRaw, pw, remember) {
    const u = normUser(uRaw); pw = String(pw || '');
    if (u.length < 2 || u.length > 20) return { ok: false, error: '账号需为 2-20 个字符（字母 / 数字 / 中文 / 下划线）' };
    if (!/^[A-Za-z0-9_\u4e00-\u9fa5]+$/.test(u)) return { ok: false, error: '账号只能包含字母、数字、中文或下划线' };
    if (pw.length < 4) return { ok: false, error: '密码至少 4 位' };
    if ((ACC._accounts || {})[u]) return { ok: false, error: '该账号已在本机注册，请直接登录' };
    let existingCloud = null, cloudErr = '';
    try { existingCloud = await fetchCloudRecord(u); } catch (e) { cloudErr = String(e.message || e); }
    if (existingCloud) return { ok: false, error: '该账号已在云端存在，请直接登录或换一个账号名' };

    const saltPw = randB64(16), saltRec = randB64(16), dek = randBytes(32);
    const recCode = genRecCode();
    const rec = {
      v: 1, u, email: '', it: IT, saltPw, saltRec,
      wrappedPw: await wrapWithPassword(pw, saltPw, dek),
      wrappedRec: await wrapWithPassword(normRecCode(recCode), saltRec, dek),
      recCode, createdAt: Date.now(), updatedAt: Date.now(), data: null
    };
    rec.data = await encryptSave(rec, dek, G.S);
    const key = await importDek(dek);
    await wrapRemember(u, rec, dek, remember);
    storeLocal(u, rec);
    setSession(u, dek, key, remember);
    saveAutoPref(u, true); ACC.session.autoSync = true; ACC._active.autoSync = true; saveActive();
    let cloudOk = true, cloudError = cloudErr || '';
    try { await putCloudRecord(u, rec); ACC._lastSync = Date.now(); ACC._dirty = false; ACC._lastError = ''; }
    catch (e) { cloudOk = false; cloudError = String(e.message || e); ACC._dirty = true; ACC._lastError = cloudError; }
    rec.updatedAt = Date.now(); storeLocal(u, rec);
    return { ok: true, u, recCode, remember: !!remember, cloudOk, cloudError, email: '' };
  };

  /* 登录：优先云端与本地记录中能解开密码且较新的一个；解密云端/本地存档并按进度较新者应用 */
  ACC.login = async function (uRaw, pw, remember) {
    const u = normUser(uRaw); pw = String(pw || '');
    if (u.length < 2) return { ok: false, error: '请输入账号' };
    if (!pw) return { ok: false, error: '请输入密码' };
    let cloud = null, cloudErr = '';
    try { cloud = await fetchCloudRecord(u); } catch (e) { cloudErr = String(e.message || e); }
    const local = (ACC._accounts || {})[u] || null;
    if (!cloud && !local) return { ok: false, error: cloudErr ? ('登录失败：' + cloudErr + '，且本机未保存该账号') : '账号不存在（云端与本机均未找到，请检查账号名或先注册）' };
    const cands = []; if (cloud) cands.push(cloud); if (local) cands.push(local);
    // 把找回码/设备包裹/本机缓存从同源记录里合并（云端的 saltRec 与本地相同才保留本地找回码）
    let rec = null, dek = null;
    for (const c of cands) {
      try { const d = await unwrapWithPassword(pw, c.saltPw, c.wrappedPw); rec = c; dek = d; break; } catch (e) { }
    }
    if (!rec) return { ok: false, error: '密码错误，请重新输入（忘记密码可点下方「忘记密码」用找回码重设）' };
    // 合并本地辅助字段
    const useLocalAux = local && local.saltRec === rec.saltRec;
    const merged = Object.assign({}, rec);
    if (useLocalAux && local.recCode) merged.recCode = local.recCode;
    if (local) {
      if (local.recCode && !merged.recCode) merged.recCode = local.recCode;
      if (local.wrappedDev && local.saltDev) { merged.wrappedDev = local.wrappedDev; merged.saltDev = local.saltDev; }
      if (local.email && !merged.email) merged.email = local.email;
    }
    const key = await importDek(dek);
    // 第 86 批：云端与本地缓存都解出 → 逐项合并（钱/进度取最大、收藏取并集），不再二选一覆盖
    const cloudData = await decryptSave(rec, dek);
    const localData = (local && local !== rec) ? await decryptSave(local, dek) : null;
    const curScore = saveScore(G.S);
    let applied = 'local';
    let pick = null;
    if (cloudData && localData) pick = { save: ACC.mergeSaves(ACC.mergeSaves(localData.save, cloudData.save), G.S) };
    else if (cloudData || localData) pick = { save: ACC.mergeSaves((cloudData || localData).save, G.S) };
    // 第 89 批：新设备仅云端有存档时无条件恢复（避免默认存档与云端分数接近时被跳过）；双端都有则按合并后较优恢复
    if (pick && ((cloudData && !localData) || saveScore(pick.save) > curScore + 1 || (cloudData && localData && cloudData.save && localData.save))) {
      if (ACC.applySave(pick.save)) applied = cloudData ? 'cloud' : 'local';
    }
    // 记住密码
    await wrapRemember(u, merged, dek, remember);
    merged.updatedAt = Math.max(merged.updatedAt || 0, Date.now());
    merged.data = await encryptSave(merged, dek, G.S);
    storeLocal(u, merged);
    setSession(u, dek, key, remember);
    ACC._dirty = true;
    ACC.scheduleSync(350);
    return { ok: true, u, applied, cloud: !!cloud, cloudErr, email: merged.email || '', recCode: merged.recCode || '', remember: !!remember };
  };

  /* 退出登录：保留账号记录；清除记住密码，避免下次自动登录 */
  ACC.logout = function () {
    try { if (ACC.session) ACC.flushLocal(); } catch (e) { }
    const s = ACC.session; const u = s ? s.u : (ACC._active && ACC._active.u);
    if (u && ACC._accounts[u]) {
      const rec = ACC._accounts[u];
      delete rec.wrappedDev; delete rec.saltDev; rec.remember = false;
      try { rec.data = rec.data; } catch (e) { }
      storeLocal(u, rec);
    }
    ACC.session = null; ACC._active = null; saveActive();
    ACC._dirty = false; ACC._retryN = 0;
    if (ACC._timer) { clearTimeout(ACC._timer); ACC._timer = null; }
    if (ACC._retryTimer) { clearTimeout(ACC._retryTimer); ACC._retryTimer = null; }
    return { ok: true };
  };

  /* ---------------- 云端同步 ---------------- */
  ACC.scheduleSync = function (ms) {
    if (!ACC.session || !ACC.session.autoSync) return;
    if (ACC._timer) clearTimeout(ACC._timer);
    ACC._timer = setTimeout(() => { ACC._timer = null; ACC.syncNow('auto').catch(() => { }); }, ms == null ? 2500 : ms);
  };
  /* persist() 每次本地保存后调用（带 2.5 秒防抖） */
  ACC.onSave = function () {
    if (!ACC.session || ACC._applying) return;
    ACC._saveVer = (ACC._saveVer || 0) + 1;   // 保存版本号：上传期间又有新保存时不会被误标为已同步
    ACC._dirty = true;
    // 第 98 批：本地账号缓存快速落盘（200ms），不再只等 2.5s 云端同步；退出重进也不会回退开关 / 存档
    if (ACC._localT) clearTimeout(ACC._localT);
    ACC._localT = setTimeout(() => { ACC._localT = null; try { ACC.flushLocal(); } catch (e) { } }, 200);
    ACC.scheduleSync(2500);
  };
  ACC.syncNow = async function (reason) {
    if (!ACC.session) return { ok: false, error: '尚未登录账号' };
    if (!ACC.session.autoSync && reason === 'auto') return { ok: false, error: '自动云同步已关闭' };
    if (ACC._uploading) { ACC._dirty = true; return { ok: false, pending: true, error: '正在上传中，请稍候' }; }
    const u = ACC.session.u, dek = ACC.session.dek;
    const rec = (ACC._accounts || {})[u];
    if (!rec) return { ok: false, error: '本机账号记录缺失，请重新登录' };
    ACC._uploading = true; ACC._lastError = '';
    const _ver = ACC._saveVer || 0;
    try {
      // 第 86 批：上传前先拉云端最新记录并与本机合并（另一台设备的进度也会并入），再上传合并结果 —— 双端最终一致
      try {
        const cloud = await fetchCloudRecord(u);
        if (cloud) {
          const cdata = await decryptSave(cloud, dek);
          if (cdata && cdata.save) {
            const merged = ACC.mergeSaves(G.S, cdata.save);
            if (saveScore(merged) > saveScore(G.S) + 1 || JSON.stringify(merged.unlockedSkins || []) !== JSON.stringify(G.S.unlockedSkins || []) || JSON.stringify(merged.unlockedOutfits || []) !== JSON.stringify(G.S.unlockedOutfits || []) || JSON.stringify(merged.unlockedCards || []) !== JSON.stringify(G.S.unlockedCards || [])) {
              ACC.applySave(merged);
              if (G.persist) { try { G.persist(); } catch (e0) { } }
            }
          }
        }
      } catch (ePull) { /* 云端暂不可达：继续用本机存档上传 */ }
      rec.data = await encryptSave(rec, dek, G.S);
      rec.updatedAt = Date.now();
      const out = await putCloudRecord(u, rec);
      ACC._lastSync = Date.now(); ACC._retryN = 0;
      storeLocal(u, rec);
      if ((ACC._saveVer || 0) === _ver) {
        ACC._dirty = false;
        if (ACC._timer) { clearTimeout(ACC._timer); ACC._timer = null; }
      } else {
        // 上传期间本地又有新改动：保持待上传并尽快补传，绝不丢进度
        ACC._dirty = true; ACC.scheduleSync(700);
      }
      return { ok: true, sid: out.sid, chunks: out.total, bytes: out.bytes, at: ACC._lastSync, pending: ACC._dirty };
    } catch (e) {
      ACC._lastError = String(e.message || e); ACC._dirty = true;
      // 第 86 批：自动云同步失败自动重试（2.5s → 5s → 10s），网络恢复后自动补传，不再需要手动点上传
      if (ACC.session && ACC.session.autoSync) {
        ACC._retryN = (ACC._retryN || 0) + 1;
        if (ACC._retryN <= 3) {
          if (ACC._retryTimer) clearTimeout(ACC._retryTimer);
          ACC._retryTimer = setTimeout(() => { ACC._retryTimer = null; if (ACC.session && ACC.session.autoSync) ACC.syncNow('auto').catch(() => { }); }, 2500 * Math.pow(2, ACC._retryN - 1));
        }
      }
      return { ok: false, error: ACC._lastError, retry: (ACC._retryN || 0) <= 3 };
    } finally { ACC._uploading = false; }
  };
  ACC.pull = async function () {
    if (!ACC.session) return { ok: false, error: '尚未登录账号' };
    const u = ACC.session.u, dek = ACC.session.dek;
    let cloud = null;
    try { cloud = await fetchCloudRecord(u); } catch (e) { return { ok: false, error: String(e.message || e) }; }
    if (!cloud) return { ok: false, error: '云端暂无可拉取的存档（可能已过期，请在本机点「立即上传云端」重新上传）' };
    const data = await decryptSave(cloud, dek);
    if (!data || !data.save) return { ok: false, error: '云端存档无法解密（账号密钥不匹配，请重新登录后再试）' };
    // 第 86 批：拉取时与本机未上传的进度合并（取并集 / 最大值），不丢本机数据
    const mergedSave = ACC.mergeSaves(G.S, data.save);
    if (!ACC.applySave(mergedSave)) return { ok: false, error: '应用云端存档失败' };
    const rec = (ACC._accounts || {})[u] || {};
    cloud.recCode = rec.recCode || cloud.recCode || ''; cloud.wrappedDev = rec.wrappedDev; cloud.saltDev = rec.saltDev;
    cloud.data = await encryptSave(cloud, dek, G.S); cloud.updatedAt = Date.now();
    storeLocal(u, cloud); ACC._lastSync = cloud.updatedAt; ACC._dirty = false;
    return { ok: true, at: cloud.updatedAt, saveScore: saveScore(G.S) };
  };

  /* ---------------- 绑定邮箱（演示环境：无邮件服务器，验证码直接显示在设置面板） ---------------- */
  ACC.validEmail = function (em) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(em || '').trim()); };
  ACC.setEmail = async function (email) {
    const s = ACC.session; if (!s) return { ok: false, error: '请先登录账号' };
    email = String(email || '').trim();
    if (email && !ACC.validEmail(email)) return { ok: false, error: '邮箱格式不正确' };
    const rec = (ACC._accounts || {})[s.u]; if (!rec) return { ok: false, error: '本机账号记录缺失' };
    rec.email = email; rec.emailAt = Date.now(); rec.updatedAt = Date.now();
    try { rec.data = await encryptSave(rec, s.dek, G.S); } catch (e) { }
    storeLocal(s.u, rec);
    const up = await ACC.syncNow('email');
    return { ok: true, email, cloudOk: up.ok, cloudError: up.error || '' };
  };

  /* ---------------- 忘记密码 / 重置密码 ---------------- */
  /* 方案 A：用找回码解出原 DEK，保留云端旧存档，重设密码后重新包裹并上传
   * 方案 B：没有找回码（必须已绑定邮箱且通过邮箱验证码）→ 生成全新密钥并覆盖云端记录（旧加密存档作废，使用当前设备存档） */
  ACC.forgotReset = async function (opts) {
    opts = opts || {};
    const u = normUser(opts.u), newPw = String(opts.newPw || '');
    if (u.length < 2) return { ok: false, error: '请输入账号' };
    if (newPw.length < 4) return { ok: false, error: '新密码至少 4 位' };
    let cloud = null;
    try { cloud = await fetchCloudRecord(u); } catch (e) { }
    const local = (ACC._accounts || {})[u] || null;
    const rec = cloud || local;
    if (!rec) return { ok: false, error: '未找到该账号的云端或本机记录' };
    const email = (cloud && cloud.email) || (local && local.email) || '';
    const rc = normRecCode(opts.recCode || '');
    let dek = null, mode = '';
    if (rc) {
      if (rc.length !== 8) return { ok: false, error: '找回码应为 8 位（形如 ABCD-EFGH）' };
      try { dek = await unwrapWithPassword(rc, rec.saltRec, rec.wrappedRec); mode = 'code'; }
      catch (e) { return { ok: false, error: '找回码不正确，无法解开账号密钥' }; }
    } else {
      // 无找回码：必须邮箱验证
      if (!email) return { ok: false, error: '该账号未绑定邮箱，请使用找回码找回；若找回码也遗失只能重建账号' };
      if (!opts.emailVerified) return { ok: false, error: '请先通过绑定邮箱验证码验证身份，或输入找回码' };
      mode = 'reset';
    }
    const now = Date.now();
    if (mode === 'code') {
      const saltPw = randB64(16);
      rec.saltPw = saltPw;
      rec.wrappedPw = await wrapWithPassword(newPw, saltPw, dek);
      rec.it = IT; rec.updatedAt = now; rec.v = 1;
      if (email) rec.email = email;
      const key = await importDek(dek);
      // 优先应用云端存档（较新者）
      const data = await decryptSave(rec, dek);
      const localDek = local && local.saltRec === rec.saltRec ? await decryptSave(local, dek) : null;
      let pick = data;
      if (localDek && (!pick || saveScore(localDek.save) > saveScore(pick.save))) pick = localDek;
      if (pick && saveScore(pick.save) > saveScore(G.S) + 1) ACC.applySave(pick.save);
      const full = Object.assign({}, rec);
      if (local && local.saltRec === rec.saltRec && local.recCode) full.recCode = local.recCode;
      full.data = await encryptSave(full, dek, G.S);
      await wrapRemember(u, full, dek, opts.remember !== false);
      storeLocal(u, full);
      setSession(u, dek, key, opts.remember !== false);
      ACC._lastError = ''; ACC._dirty = false;
      let cloudOk = true, cloudError = '';
      try { await putCloudRecord(u, full); ACC._lastSync = Date.now(); }
      catch (e) { cloudOk = false; cloudError = String(e.message || e); ACC._dirty = true; }
      return { ok: true, mode: 'code', u, email: full.email || '', cloudOk, cloudError, recCode: full.recCode || '' };
    }
    // 方案 B：无找回码，邮箱验证后重建密钥（旧云端加密存档作废）
    const saltPw = randB64(16), saltRec = randB64(16), newDek = randBytes(32), recCode = genRecCode();
    const rec2 = {
      v: 1, u, email, emailAt: now, it: IT, saltPw, saltRec,
      wrappedPw: await wrapWithPassword(newPw, saltPw, newDek),
      wrappedRec: await wrapWithPassword(normRecCode(recCode), saltRec, newDek),
      recCode, createdAt: (rec.createdAt || now), updatedAt: now, data: null
    };
    rec2.data = await encryptSave(rec2, newDek, G.S);
    const key = await importDek(newDek);
    await wrapRemember(u, rec2, newDek, opts.remember !== false);
    storeLocal(u, rec2);
    setSession(u, newDek, key, opts.remember !== false);
    let cloudOk = true, cloudError = '';
    try { await putCloudRecord(u, rec2); ACC._lastSync = Date.now(); }
    catch (e) { cloudOk = false; cloudError = String(e.message || e); ACC._dirty = true; }
    return { ok: true, mode: 'reset', u, email, cloudOk, cloudError, recCode };
  };

  /* ---------------- 永久备份码（把加密账号记录导出为文本；导入后凭密码/找回码即可恢复） ---------------- */
  ACC.exportBackup = async function () {
    const s = ACC.session; if (!s) return { ok: false, error: '请先登录账号再导出备份' };
    const rec = (ACC._accounts || {})[s.u]; if (!rec) return { ok: false, error: '本机账号记录缺失' };
    try { rec.data = await encryptSave(rec, s.dek, G.S); } catch (e) { }
    const text = 'CODBAK1:' + b64(enc().encode(JSON.stringify(rec)));
    return { ok: true, text, bytes: text.length };
  };
  ACC.importBackup = function (text) {
    let t = String(text || '').trim(); if (!t) return { ok: false, error: '请先把备份码粘贴到文本框' };
    if (t.indexOf('CODBAK1:') === 0) t = t.slice(8);
    t = t.replace(/\s+/g, '');
    let rec;
    try { rec = JSON.parse(dec().decode(unb64(t))); } catch (e) { return { ok: false, error: '备份码格式不正确（粘贴不完整？）' }; }
    if (!rec || !rec.u || !rec.saltPw || !rec.wrappedPw || !rec.saltRec || !rec.wrappedRec) return { ok: false, error: '备份码内容缺失，无法导入' };
    const u = normUser(rec.u);
    const cur = (ACC._accounts || {})[u];
    if (cur && (cur.updatedAt || 0) > (rec.updatedAt || 0) && cur.data) return { ok: false, error: '本机已有更新的同账号记录，未覆盖' };
    rec.u = u; storeLocal(u, rec);
    return { ok: true, u, hasCode: !!rec.recCode, updatedAt: rec.updatedAt || 0 };
  };

  /* 定时续期：页面保持打开时每 5 小时自动上传一次，防止云端缓存过期 */
  ACC._keepTimer = setInterval(() => {
    if (ACC.session && ACC.session.autoSync && !ACC._uploading) ACC.syncNow('keepalive').catch(() => { });
  }, 5 * 3600 * 1000);

  /* 第 86 批：网络恢复 / 页面重新可见时自动补同步（上传前会合并云端，另一端更新也能拉回来） */
  try {
    if (typeof window !== 'undefined' && window.addEventListener) {
      window.addEventListener('online', () => { ACC._retryN = 0; if (ACC.session && ACC.session.autoSync) { ACC.syncNow('auto').catch(() => { }); } });
      if (typeof document !== 'undefined' && document.addEventListener) {
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible' && ACC.session && ACC.session.autoSync) {
            const now = Date.now(); if (now - (ACC._lastAutoPullT || 0) < 6000) return; ACC._lastAutoPullT = now;
            ACC.syncNow('auto').catch(() => { });
          }
        });
      }
    }
  } catch (e) { }

  ACC._down = {}; ACC._srvCursor = 0; ACC._retryN = 0; ACC._retryTimer = null;
  ACC._debug = { CLOUDS, topicOf, fetchCloudRecord, putCloudRecord, cloudRecord, normRecCode, CHUNK, decryptSave, encryptSave, autoPrefFor, saveAutoPref };
  G.Acc = ACC;
})();