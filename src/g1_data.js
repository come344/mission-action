/* ============================================================
 * g1_data.js —— 基础工具 / 存档 / 数据表 / 音效 / 成就 / 任务
 * ============================================================ */
'use strict';

const G = window.G = window.G || {};

/* ------------------------------ 数学 / 工具 ------------------------------ */
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const rndInt = (a, b) => Math.floor(rnd(a, b + 1));
const choice = arr => arr[Math.floor(Math.random() * arr.length)];
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const dist2 = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
const fmtTime = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const fmtNum = n => n >= 10000 ? (n / 1000).toFixed(1) + 'k' : String(Math.round(n));
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
G.mulberry32 = mulberry32;

/* ------------------------------ 军衔 / 段位 ------------------------------ */
const RANK_NAMES = ['列兵', '二等兵', '一等兵', '下士', '中士', '上士', '军士长', '少尉', '中尉', '上尉',
  '少校', '中校', '上校', '准将', '少将', '中将', '上将', '元帅'];
const MAX_RANK = RANK_NAMES.length;
/* ---- 第 14 批：等级 / 军衔彻底无上限（普通 18 级军衔之后进入「荣耀 / 不朽 / 传说 / 至尊 / 永恒」星级军衔，可无限晋升） ---- */
const RANK_TIERS_OVER = ['荣耀元帅', '不朽统帅', '传说战神', '至尊枪神', '永恒主宰'];
function xpNeed(rank) {
  rank = Math.max(1, Math.floor(rank || 1));
  if (rank <= MAX_RANK) return 240 + (rank - 1) * 150;
  return 240 + (MAX_RANK - 1) * 150 + (rank - MAX_RANK) * 260;   // 元帅之后每级 2790 + 260×超限级数，永久递增
}
function rankNameOf(rank) {
  rank = Math.max(1, Math.floor(rank || 1));
  if (rank <= MAX_RANK) return RANK_NAMES[rank - 1];
  const ex = rank - MAX_RANK - 1, grp = Math.floor(ex / 5), star = (ex % 5) + 1;
  const title = grp < RANK_TIERS_OVER.length ? RANK_TIERS_OVER[grp] : (RANK_TIERS_OVER[RANK_TIERS_OVER.length - 1] + '·' + (grp - RANK_TIERS_OVER.length + 2) + '阶');
  return title + ' ' + '★'.repeat(star);
}
function rankIconOf(rank) {
  rank = Math.max(1, Math.floor(rank || 1));
  if (rank <= MAX_RANK) {
    const g = rank <= 3 ? 0 : rank <= 7 ? 1 : rank <= 10 ? 2 : rank <= 13 ? 3 : rank <= 17 ? 4 : 5;
    return { glyph: ['▮', '▰', '◆', '✦', '✪', '♛'][g], color: ['#b9c6d2', '#7cf0d4', '#7fc8ff', '#ffc94e', '#c58bff', '#ff8f3c'][g], group: g, star: 0, over: false };
  }
  const ex = rank - MAX_RANK - 1, grp = Math.floor(ex / 5), star = (ex % 5) + 1;
  return { glyph: '★', color: ['#ff8f3c', '#ff5f8f', '#c58bff', '#63e2ff', '#ffe66b'][grp % 5], group: 6 + grp, star, over: true };
}
function rankFromXP(total) {
  let r = 1, left = Math.max(0, Math.floor(total || 0));
  while (r < 99999 && left >= xpNeed(r)) { left -= xpNeed(r); r++; }
  return { rank: r, into: left, need: xpNeed(r), name: rankNameOf(r), icon: rankIconOf(r) };
}
G.xpNeed = xpNeed; G.rankFromXP = rankFromXP; G.RANK_NAMES = RANK_NAMES; G.MAX_RANK = MAX_RANK;
G.rankNameOf = rankNameOf; G.rankIconOf = rankIconOf; G.RANK_TIERS_OVER = RANK_TIERS_OVER;

const TIERS = [
  { name: '青铜', color: '#b98a5a' }, { name: '白银', color: '#c9d6e2' }, { name: '黄金', color: '#ffc94e' },
  { name: '白金', color: '#7cf0d4' }, { name: '钻石', color: '#7fc8ff' }, { name: '大师', color: '#c58bff' },
  { name: '传奇', color: '#ff8f3c' }
];
const DIVS = ['III', 'II', 'I'];
const LEGEND_RP = 3000;          // 传奇段位起点
const LEGEND_STAR_STEP = 300;    // 传奇 I 之后每 300 RP = 1 星，永久无上限
function tierOf(rp) {
  rp = Math.max(0, Math.floor(rp || 0));
  if (rp >= LEGEND_RP + 500) {
    // 第 14 批：达到最高大段位「传奇」后继续无限升段（传奇 ★N，星数无上限）
    const over = rp - (LEGEND_RP + 500), stars = Math.floor(over / LEGEND_STAR_STEP) + 1, rem = over % LEGEND_STAR_STEP;
    const label = '传奇 ' + stars + '星';
    return { idx: 6, name: TIERS[6].name, div: '★' + stars, stars, tier: TIERS[6].name, color: TIERS[6].color, into: rem, step: LEGEND_STAR_STEP, next: LEGEND_STAR_STEP - rem, label, infinite: true };
  }
  const step = 500, i = clamp(Math.floor(rp / step), 0, TIERS.length - 1);
  const into = rp - i * step, div = into < 170 ? 0 : into < 340 ? 1 : 2;
  const label = TIERS[i].name + ' ' + DIVS[div];
  return { idx: i, name: TIERS[i].name, div: DIVS[div], stars: 0, tier: TIERS[i].name, color: TIERS[i].color, into, step, next: step - into, label, infinite: i >= 6 };
}
G.tierOf = tierOf; G.TIERS = TIERS; G.LEGEND_RP = LEGEND_RP; G.LEGEND_STAR_STEP = LEGEND_STAR_STEP;
/* 第 53 批：精确到下一小段（青铜 III→II→I→白银 III …）的晋级进度：返回还差多少 RP 与下一段位名 */
function rankProgress(rp) {
  rp = Math.max(0, Math.floor(rp || 0)); const t = tierOf(rp); let nextAt;
  if (rp >= LEGEND_RP + 500) nextAt = rp + t.next;
  else { const into = rp % 500; const th = into < 170 ? 170 : into < 340 ? 340 : 500; nextAt = rp + (th - into); }
  const need = Math.max(0, nextAt - rp), nt = tierOf(nextAt);
  return { label: t.label, color: t.color, nextAt, need, nextLabel: nt.label, infinite: !!t.infinite };
}
G.rankProgress = rankProgress;

/* ---- 第 14 批：排位规则 —— 段位越高对手越强；传奇后按星数继续叠加「段位加成」强化 ---- */
function rankedRule(rp) {
  const t = tierOf(rp);
  const diff = t.idx >= 5 ? 3 : t.idx >= 3 ? 2 : t.idx >= 1 ? 1 : 0;
  let bonus = 0;
  if (t.idx >= 5) bonus = 0.10;
  if (t.idx >= 6) bonus += Math.min(0.50, (t.stars || 0) * 0.02 + Math.max(0, (rp || 0) - LEGEND_RP) * 0.0002);
  bonus = Math.round(bonus * 1000) / 1000;
  // 第 102 批：diff/diffName 仅作内部强度与存档字段；排位可见 UI 不展示「新兵/老兵/精英/噩梦」难度档位。
  const diffNames = ['新兵', '老兵', '精英', '噩梦'];
  const boostPct = Math.round(bonus * 100);
  const boostLabel = bonus > 0 ? '段位加成 +' + boostPct + '%' : '';
  return { diff, bonus, boostPct, diffName: diffNames[diff], tier: t, label: boostLabel || '标准竞技', boostLabel };
}
G.rankedRule = rankedRule;

/* ---- 第 14 批：排位赛季（3 个月一季；按最高段位 + 分数软重置，不会跌回最低段位重新开始） ---- */
/* ---- 第 37 批：赛季固定为 S1–S6 共 6 个主题赛季，18 个月一轮循环（每季 90 天） ---- */
const SEASON_DAYS = 90;
const SEASONS = [
  { id: 'S1', name: '起源', en: 'ORIGIN', theme: '新兵启程 · 初始战区', color: '#5fd6ff', icon: '🌅' },
  { id: 'S2', name: '钢铁风暴', en: 'IRON STORM', theme: '装甲洪流 · 重火力对决', color: '#ffb45a', icon: '⚙' },
  { id: 'S3', name: '暗夜猎手', en: 'NIGHT HUNTER', theme: '夜战潜行 · 狙击对决', color: '#a98bff', icon: '🌙' },
  { id: 'S4', name: '烈焰前线', en: 'FLAME FRONT', theme: '全面交火 · 爆破与据点', color: '#ff6a5a', icon: '🔥' },
  { id: 'S5', name: '极地远征', en: 'POLAR EXPEDITION', theme: '冰原战场 · 三方大混战', color: '#7fe8ff', icon: '❄' },
  { id: 'S6', name: '终焉决战', en: 'FINAL SHOWDOWN', theme: '全模式终局 · 传奇段位', color: '#ffd24a', icon: '👑' }
];
const SEASON_COUNT = SEASONS.length;
G.SEASONS = SEASONS; G.SEASON_COUNT = SEASON_COUNT;
/* 第 85 批：S1–S6 六个固定主题赛季结束后（cycle≥1）继续轮换 —— 新赛季编号 S7、S8…，
 * 名称 / 英文名 / 主题 / 颜色 / 图标按赛季序号确定性随机生成（同一赛季所有设备一致、换季必变且不与前面赛季重名），
 * 赛季通行证奖励表以赛季 ID 为种子 → 每个新赛季奖励也全部重新随机、各不相同。 */
const SEASON_W_A = ['苍蓝', '赤焰', '霜牙', '雷鸣', '暗潮', '星陨', '铁幕', '霓虹', '荒原', '熔火', '风暴', '寂静', '洪流', '孤星', '黎明', '血色', '量子', '怒海', '苍穹', '极光', '黑曜', '银翼', '翠影', '落日'];
const SEASON_W_B = ['纪元', '战纪', '狂潮', '远征', '对决', '余烬', '协议', '前线', '裂变', '迷城', '逆袭', '觉醒'];
const SEASON_E_A = ['AZURE', 'CRIMSON', 'FROST', 'THUNDER', 'ABYSS', 'METEOR', 'IRON', 'NEON', 'WASTELAND', 'MAGMA', 'TEMPEST', 'SILENT', 'TORRENT', 'LONE', 'DAWN', 'BLOOD', 'QUANTUM', 'RAGE', 'VAULT', 'AURORA', 'OBSIDIAN', 'SILVER', 'JADE', 'DUSK'];
const SEASON_E_B = ['ERA', 'CHRONICLE', 'SURGE', 'EXPEDITION', 'SHOWDOWN', 'EMBER', 'PACT', 'FRONT', 'FISSION', 'CITADEL', 'UPRISING', 'AWAKENING'];
const SEASON_THEMES = ['全新战区 · 随机赛季', '钢铁洪流 · 重装对决', '夜战潜行 · 狙击对决', '全面交火 · 爆破与据点', '冰原战场 · 三方大混战', '全域烽火 · 终局对决', '沙暴边境 · 机动突袭', '都市霓虹 · 巷战对决', '深海前哨 · 登陆作战', '废墟余烬 · 生存突围', '高地争夺 · 火力压制', '电磁风暴 · 科技战场'];
const SEASON_ICONS = ['🌌', '⚡', '🌊', '🌪', '🛰', '☄', '🛡', '🗡', '🧭', '🎯', '🔭', '🏔'];
const SEASON_COLORS = ['#5fd6ff', '#ffb45a', '#a98bff', '#ff6a5a', '#7fe8ff', '#ffd24a', '#7dffb0', '#ff8fd0', '#b0c4ff', '#ffa07a', '#9dff6a', '#e0a0ff'];
const _seasonGenCache = {};
function _seasonRng(seed) {
  let a = ((seed | 0) + 0x6D2B79F5) >>> 0;
  return function () { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function _seasonGen(rawIdx) {
  if (_seasonGenCache[rawIdx]) return _seasonGenCache[rawIdx];
  const R = _seasonRng(Math.imul(rawIdx + 17, 0x9E3779B1) ^ 0x51ED2701);
  const ai = Math.floor(R() * SEASON_W_A.length) % SEASON_W_A.length;
  let bi = Math.floor(R() * SEASON_W_B.length) % SEASON_W_B.length;
  const pi = Math.floor(R() * SEASON_E_A.length) % SEASON_E_A.length;
  const ti = Math.floor(R() * SEASON_THEMES.length) % SEASON_THEMES.length;
  const ii = Math.floor(R() * SEASON_ICONS.length) % SEASON_ICONS.length;
  const ci = Math.floor(R() * SEASON_COLORS.length) % SEASON_COLORS.length;
  const fixedNames = SEASONS.map(x => x.name);
  const prevName = rawIdx > SEASON_COUNT ? _seasonGen(rawIdx - 1).name : '';
  let name = SEASON_W_A[ai] + SEASON_W_B[bi], guard = 0;
  while ((fixedNames.indexOf(name) >= 0 || name === prevName) && guard++ < SEASON_W_B.length) {
    bi = (bi + 1) % SEASON_W_B.length; name = SEASON_W_A[ai] + SEASON_W_B[bi];
  }
  const info = { id: 'S' + (rawIdx + 1), name, en: SEASON_E_A[pi] + ' ' + SEASON_E_B[(bi + pi) % SEASON_E_B.length], theme: SEASON_THEMES[ti], color: SEASON_COLORS[ci], icon: SEASON_ICONS[ii] };
  _seasonGenCache[rawIdx] = info;
  return info;
}
function seasonOf(now) {
  now = now || Date.now();
  const epoch = Date.UTC(2026, 0, 1);
  const rawIdx = Math.max(0, Math.floor((now - epoch) / (SEASON_DAYS * 86400000)));
  const cycle = Math.floor(rawIdx / SEASON_COUNT);        // 第几轮（第 1 轮 S1–S6 cycle=0；S6 结束后 cycle≥1 随机轮换 S7、S8…）
  const idx = rawIdx % SEASON_COUNT;                     // S1–S6 下标 0..5
  const info = cycle === 0 ? SEASONS[idx] : _seasonGen(rawIdx);   // 第 85 批：S6 之后名字 / 主题 / 配色随机不同
  const start = epoch + rawIdx * SEASON_DAYS * 86400000, end = start + SEASON_DAYS * 86400000;
  return { id: info.id, name: info.name, en: info.en, theme: info.theme, color: info.color, icon: info.icon, idx, total: cycle === 0 ? SEASON_COUNT : rawIdx + 1, cycle, cycleNo: cycle + 1, rawIdx, start, end, daysLeft: Math.max(0, Math.ceil((end - now) / 86400000)), msLeft: Math.max(0, end - now) };
}
G.SEASON_GEN = _seasonGen;   // 第 85 批：暴露随机赛季生成器（验收用）
function seasonSoftReset(peak) {
  peak = Math.max(0, Math.floor(peak || 0));
  const pt = tierOf(peak);
  let nr = Math.floor(peak * 0.5);
  if (pt.idx >= 1) nr = Math.max(nr, Math.floor(pt.idx * 500 * 0.75));   // 至少保留在峰值大段位 75% 台阶（如大师→白金 II）
  if (peak >= LEGEND_RP + 500) nr = Math.max(nr, Math.floor(2500 + (peak - (LEGEND_RP + 500)) * 0.35)); // 传奇星越高起点越高
  nr = Math.min(nr, peak);
  return nr;
}
G.seasonSoftReset = seasonSoftReset;
function seasonMeta(cur) { return { id: cur.id, name: cur.name, en: cur.en, theme: cur.theme, color: cur.color, icon: cur.icon, idx: cur.idx, total: cur.total, cycle: cur.cycle, cycleNo: cur.cycleNo, start: cur.start, end: cur.end }; }
function seasonInit(s, now) {
  now = now || Date.now();
  const cur = seasonOf(now), rp = Math.max(0, s.rp || 0), t0 = tierOf(rp);
  if (!s.season || typeof s.season !== 'object') {
    s.season = Object.assign(seasonMeta(cur), { peakRp: rp, peakTierIdx: t0.idx, peakStars: t0.stars || 0, resets: [] });
    // 第 24 批：新赛季同步重置赛季通行证（等级归零 / 需重新购买 / 新赛季奖励表按赛季种子变化）
    if (typeof bpEnsure === 'function') bpEnsure(s);
    return s.season;
  }
  const changed = s.season.id !== cur.id || (s.season.start && s.season.start !== cur.start);
  if (changed) {
    const peak = Math.max(rp, s.season.peakRp || 0), pt = tierOf(peak), nr = seasonSoftReset(peak), nt = tierOf(nr);
    const rec = { from: s.season.id, to: cur.id, fromName: (SEASONS.find(x => x.id === s.season.id) || {}).name || '', toName: cur.name, at: now, peakRp: peak, peakTier: pt.label || (pt.name + ' ' + pt.div), newRp: nr, newTier: nt.label || (nt.name + ' ' + nt.div) };
    s.season = Object.assign(seasonMeta(cur), { peakRp: nr, peakTierIdx: nt.idx, peakStars: nt.stars || 0, resets: (s.season.resets || []).concat([rec]).slice(-6), lastReset: rec });
    s.rp = nr; s.rankedWins = 0; s.rankedMatches = 0;   // 新赛季排位场次重新统计（生涯总胜场 / 击杀保留）
    s.seasonResetNotice = rec;
    // 第 24 批：赛季结束 → 赛季通行证重置（上赛季记录进 bp.history，新赛季等级 1 / 未购买 / 奖励表换新）
    if (typeof bpEnsure === 'function') bpEnsure(s);
  } else {
    // 老存档补齐赛季名 / 轮次 / 总赛季数等展示字段（不改变已有进度）
    Object.assign(s.season, seasonMeta(cur));
    if (!s.season.resets) s.season.resets = [];
  }
  return s.season;
}
function seasonTouch(s) {
  if (!s.season) seasonInit(s);
  const rp = Math.max(0, s.rp || 0);
  if (rp > (s.season.peakRp || 0)) { s.season.peakRp = rp; const t = tierOf(rp); s.season.peakTierIdx = t.idx; s.season.peakStars = t.stars || 0; }
  return s.season;
}
G.seasonOf = seasonOf; G.seasonInit = seasonInit; G.seasonTouch = seasonTouch; G.SEASON_DAYS = SEASON_DAYS;
G.ensureSeason = function (now) {
  const before = G.S.rp || 0;
  const sea = seasonInit(G.S, now);
  if (before !== (G.S.rp || 0)) persist();
  return sea;
};

/* ------------------------------ 武器数据 ------------------------------ */
/* dmg 单发伤害 / rpm 射速 / mag 弹匣 / res 备弹 / reload 换弹秒
   spread 腰射散布(度) / ads 瞄准散布系数 / recoil 后坐 / range [近,远]
   mob 机动倍率 / pellets 弹丸数 / zoom 倍镜 / auto 全自动 / unlock 解锁军衔 */
const WEAPONS = [
  { id: 'm4a1', name: 'M4A1', cls: '突击步枪', dmg: 26, rpm: 760, mag: 30, res: 120, reload: 2.0, spread: 1.5, ads: 0.32, recoil: 1.05, range: [24, 50], mob: 1.0, zoom: 1.35, auto: true, unlock: 1, rarity: 'common', desc: '稳定均衡的制式步枪，新手首选。' },
  { id: 'ak47', name: 'AK-47', cls: '突击步枪', dmg: 33, rpm: 600, mag: 30, res: 120, reload: 2.35, spread: 2.1, ads: 0.36, recoil: 1.6, range: [20, 42], mob: 0.96, zoom: 1.3, auto: true, unlock: 3, rarity: 'rare', desc: '高伤害高后坐，两枪一线的暴力美学。' },
  { id: 'scarl', name: 'SCAR-H', cls: '突击步枪', dmg: 30, rpm: 700, mag: 25, res: 100, reload: 2.2, spread: 1.7, ads: 0.3, recoil: 1.3, range: [26, 52], mob: 0.94, zoom: 1.4, auto: true, unlock: 10, rarity: 'epic', desc: '中远距离精准压制，稳准狠。' },
  { id: 'mp5', name: 'MP5', cls: '冲锋枪', dmg: 22, rpm: 860, mag: 30, res: 150, reload: 1.85, spread: 2.0, ads: 0.5, recoil: 0.75, range: [13, 30], mob: 1.08, zoom: 1.2, auto: true, unlock: 2, rarity: 'common', desc: '近距离突进的巷战利器。' },
  { id: 'uzi', name: '乌兹', cls: '冲锋枪', dmg: 18, rpm: 980, mag: 25, res: 175, reload: 1.7, spread: 2.5, ads: 0.55, recoil: 0.85, range: [10, 24], mob: 1.12, zoom: 1.15, auto: true, unlock: 6, rarity: 'rare', desc: '泼水式弹幕，机动性极高。' },
  { id: 'm870', name: 'M870', cls: '霰弹枪', dmg: 13, rpm: 95, mag: 6, res: 36, reload: 2.8, spread: 6.5, ads: 0.8, recoil: 2.5, range: [5, 15], mob: 1.02, zoom: 1.15, auto: false, pellets: 8, unlock: 4, rarity: 'rare', desc: '8 颗弹丸，转角一击必杀。' },
  { id: 'm249', name: 'M249', cls: '轻机枪', dmg: 24, rpm: 800, mag: 100, res: 200, reload: 4.3, spread: 2.8, ads: 0.55, recoil: 1.25, range: [22, 55], mob: 0.82, zoom: 1.3, auto: true, unlock: 14, rarity: 'epic', desc: '100 发弹链，火力持续压制。' },
  { id: 'm24', name: 'M24', cls: '狙击枪', dmg: 95, rpm: 55, mag: 5, res: 30, reload: 2.9, spread: 1.6, ads: 0.04, recoil: 3.2, range: [120, 260], mob: 0.9, zoom: 3.6, auto: false, unlock: 8, rarity: 'rare', desc: '轻量狙，上膛快，胸口即倒。' },
  { id: 'awm', name: 'AWM', cls: '狙击枪', dmg: 118, rpm: 45, mag: 5, res: 25, reload: 3.2, spread: 1.2, ads: 0.03, recoil: 3.6, range: [140, 300], mob: 0.86, zoom: 4.6, auto: false, unlock: 12, rarity: 'epic', desc: '经典大狙，一枪一个传说。' },
  { id: 'barrett', name: '巴雷特', cls: '狙击枪', dmg: 150, rpm: 36, mag: 5, res: 20, reload: 3.7, spread: 1.0, ads: 0.02, recoil: 4.2, range: [150, 320], mob: 0.78, zoom: 5.0, auto: false, unlock: 18, rarity: 'legend', desc: '反器材重狙，命中即为终结。' },
  { id: 'deagle', name: '沙漠之鹰', cls: '手枪', dmg: 46, rpm: 210, mag: 7, res: 42, reload: 1.9, spread: 1.8, ads: 0.5, recoil: 2.2, range: [18, 40], mob: 1.06, zoom: 1.1, auto: false, unlock: 5, rarity: 'rare', desc: '三枪带走，手枪中的重炮。' },
  { id: 'glock', name: '格洛克', cls: '手枪', dmg: 24, rpm: 420, mag: 17, res: 68, reload: 1.5, spread: 2.0, ads: 0.6, recoil: 0.8, range: [12, 28], mob: 1.12, zoom: 1.05, auto: false, unlock: 1, rarity: 'common', desc: '起步副武器，出枪极快。' },
  { id: 'knife', name: '战术匕首', cls: '近战', dmg: 110, rpm: 120, mag: 1, res: 0, reload: 0, spread: 0, ads: 1, recoil: 0.5, range: [0, 2.4], mob: 1.2, zoom: 1, auto: false, unlock: 1, rarity: 'common', melee: true, desc: '背刺与处决，无声致命。' },
  /* ---------- 第二批扩展武器（10 把） ---------- */
  { id: 'p226', name: 'P226 战术手枪', cls: '手枪', dmg: 28, rpm: 450, mag: 15, res: 60, reload: 1.6, spread: 1.9, ads: 0.55, recoil: 0.9, range: [14, 30], mob: 1.14, zoom: 1.05, auto: false, unlock: 7, rarity: 'rare', desc: '出枪快、后坐小，副武器里的万金油。' },
  { id: 'm60', name: 'M60 通用机枪', cls: '轻机枪', dmg: 30, rpm: 620, mag: 80, res: 160, reload: 4.6, spread: 2.6, ads: 0.5, recoil: 1.45, range: [24, 55], mob: 0.84, zoom: 1.3, auto: true, unlock: 6, rarity: 'rare', desc: '大威力弹链倾泻，中距离压制力惊人。' },
  { id: 'sr25', name: 'SR-25', cls: '射手步枪', dmg: 52, rpm: 260, mag: 15, res: 75, reload: 2.4, spread: 1.4, ads: 0.18, recoil: 1.9, range: [45, 95], mob: 0.95, zoom: 2.4, auto: false, unlock: 9, rarity: 'rare', desc: '半自动精确射手步枪，中远距离两枪一个。' },
  { id: 'ksg', name: 'KSG 泵动霰弹', cls: '霰弹枪', dmg: 15, rpm: 80, mag: 7, res: 35, reload: 2.7, spread: 5.8, ads: 0.75, recoil: 2.4, range: [6, 17], mob: 1.02, zoom: 1.15, auto: false, pellets: 9, unlock: 10, rarity: 'rare', desc: '9 颗弹丸、射程更远的泵动霰弹枪。' },
  { id: 'p90', name: 'P90', cls: '冲锋枪', dmg: 21, rpm: 900, mag: 50, res: 100, reload: 2.2, spread: 2.2, ads: 0.5, recoil: 0.7, range: [14, 30], mob: 1.06, zoom: 1.2, auto: true, unlock: 11, rarity: 'epic', desc: '50 发大弹匣，持续火力管饱。' },
  { id: 'revolver', name: 'TAC-357 左轮', cls: '手枪', dmg: 68, rpm: 130, mag: 6, res: 30, reload: 2.4, spread: 1.6, ads: 0.42, recoil: 2.8, range: [22, 45], mob: 1.02, zoom: 1.1, auto: false, unlock: 13, rarity: 'epic', desc: '大口径左轮，两枪带走一个敌人。' },
  { id: 'vector', name: 'Vector 维克托', cls: '冲锋枪', dmg: 20, rpm: 1050, mag: 30, res: 150, reload: 1.8, spread: 1.8, ads: 0.45, recoil: 0.6, range: [12, 28], mob: 1.1, zoom: 1.2, auto: true, unlock: 14, rarity: 'epic', desc: '超高射速且后坐极低，贴脸如同缝纫机。' },
  { id: 'mk14', name: 'MK14 EBR', cls: '射手步枪', dmg: 60, rpm: 300, mag: 12, res: 60, reload: 2.3, spread: 1.5, ads: 0.2, recoil: 2.2, range: [50, 100], mob: 0.93, zoom: 2.6, auto: false, unlock: 15, rarity: 'epic', desc: '高伤害半自动步枪，连点节奏考验手法。' },
  { id: 'aa12', name: 'AA-12 自动霰弹', cls: '霰弹枪', dmg: 11, rpm: 240, mag: 8, res: 32, reload: 3.0, spread: 7.0, ads: 0.85, recoil: 2.2, range: [5, 14], mob: 1.0, zoom: 1.15, auto: true, pellets: 8, unlock: 16, rarity: 'legend', desc: '全自动霰弹枪，屋内清扫机的恐怖火力。' },
  { id: 'groza', name: 'OTs-14 雷霆', cls: '突击步枪', dmg: 29, rpm: 820, mag: 20, res: 80, reload: 1.9, spread: 1.6, ads: 0.3, recoil: 1.1, range: [22, 46], mob: 1.02, zoom: 1.35, auto: true, unlock: 17, rarity: 'legend', desc: '紧凑无托步枪，高射速与高机动兼得。' },
  /* ---------- 第五批扩展武器（5 把火箭筒，人机也可随机装备） ---------- */
  { id: 'rpg7', name: 'RPG-7 火箭筒', cls: '火箭筒', dmg: 150, rpm: 30, mag: 1, res: 4, reload: 2.9, spread: 1.6, ads: 0.65, recoil: 3.0, range: [28, 120], mob: 0.9, zoom: 1.5, auto: false, rocket: true, blast: 6.4, blastDmg: 150, unlock: 3, rarity: 'rare', desc: '经典便携火箭筒，范围爆炸，一发清掉掩体后的敌人。' },
  { id: 'at4', name: 'AT-4 反装甲火箭', cls: '火箭筒', dmg: 170, rpm: 26, mag: 1, res: 4, reload: 3.0, spread: 1.4, ads: 0.62, recoil: 3.2, range: [30, 130], mob: 0.88, zoom: 1.6, auto: false, rocket: true, blast: 7.0, blastDmg: 170, unlock: 10, rarity: 'rare', desc: '大口径反装甲火箭，爆炸范围更大、伤害更高。' },
  { id: 'carlgustaf', name: '卡尔·古斯塔夫', cls: '火箭筒', dmg: 160, rpm: 36, mag: 1, res: 5, reload: 2.5, spread: 1.5, ads: 0.62, recoil: 2.8, range: [28, 125], mob: 0.9, zoom: 1.6, auto: false, rocket: true, blast: 7.4, blastDmg: 160, unlock: 12, rarity: 'epic', desc: '无后坐力炮，射速更快、爆炸范围最广的常规火箭筒。' },
  { id: 'javelin', name: '标枪制导火箭', cls: '火箭筒', dmg: 190, rpm: 22, mag: 1, res: 3, reload: 3.4, spread: 1.2, ads: 0.58, recoil: 3.0, range: [34, 140], mob: 0.86, zoom: 1.8, auto: false, rocket: true, homing: true, blast: 7.8, blastDmg: 190, unlock: 15, rarity: 'epic', desc: '发射后自动追踪准星附近的敌人，锁定即命中。' },
  { id: 'm202', name: 'M202 四联火箭', cls: '火箭筒', dmg: 105, rpm: 110, mag: 4, res: 8, reload: 3.6, spread: 2.2, ads: 0.72, recoil: 2.6, range: [22, 100], mob: 0.9, zoom: 1.45, auto: false, rocket: true, blast: 5.4, blastDmg: 110, unlock: 18, rarity: 'legend', desc: '四联发射管连发火箭弹，火力覆盖堪比小型炮击。' }
];
/* ---------- 第六批扩展武器（新增 10 把手枪） ---------- */
WEAPONS.push(
  { id: 'usp', name: 'USP 战术手枪', cls: '手枪', dmg: 27, rpm: 480, mag: 15, res: 64, reload: 1.55, spread: 1.8, ads: 0.55, recoil: 0.8, range: [14, 30], mob: 1.14, zoom: 1.05, auto: false, unlock: 2, rarity: 'common', desc: '稳定精准的制式手枪，新手过渡首选。' },
  { id: 'm1911', name: 'M1911 经典手枪', cls: '手枪', dmg: 36, rpm: 300, mag: 8, res: 40, reload: 1.75, spread: 1.6, ads: 0.5, recoil: 1.6, range: [16, 34], mob: 1.08, zoom: 1.08, auto: false, unlock: 3, rarity: 'common', desc: '老派大口径半自动，点射手感扎实。' },
  { id: 'five7', name: 'Five-seveN 穿透手枪', cls: '手枪', dmg: 25, rpm: 520, mag: 20, res: 80, reload: 1.6, spread: 1.7, ads: 0.54, recoil: 0.7, range: [16, 34], mob: 1.15, zoom: 1.08, auto: false, unlock: 4, rarity: 'rare', desc: '20 发大弹匣，续航最强的手枪。' },
  { id: 'beretta', name: '贝雷塔 M9', cls: '手枪', dmg: 26, rpm: 440, mag: 16, res: 64, reload: 1.5, spread: 1.9, ads: 0.56, recoil: 0.85, range: [13, 29], mob: 1.13, zoom: 1.05, auto: false, unlock: 6, rarity: 'common', desc: '均衡可靠的军用手枪，弹匣与射速兼顾。' },
  { id: 'g18', name: '格洛克 18C 全自动', cls: '手枪', dmg: 18, rpm: 900, mag: 20, res: 100, reload: 1.6, spread: 2.6, ads: 0.62, recoil: 0.7, range: [11, 24], mob: 1.16, zoom: 1.05, auto: true, unlock: 9, rarity: 'rare', desc: '全自动手枪：近战泼水，压制力惊人。' },
  { id: 'mp443', name: 'MP-443 大狼', cls: '手枪', dmg: 31, rpm: 400, mag: 17, res: 68, reload: 1.7, spread: 1.85, ads: 0.54, recoil: 1.05, range: [15, 32], mob: 1.11, zoom: 1.06, auto: false, unlock: 10, rarity: 'rare', desc: '俄式现役手枪，弹容量大、近距离止动强。' },
  { id: 'p320', name: 'SIG P320', cls: '手枪', dmg: 30, rpm: 430, mag: 15, res: 60, reload: 1.55, spread: 1.7, ads: 0.52, recoil: 0.95, range: [15, 32], mob: 1.13, zoom: 1.06, auto: false, unlock: 11, rarity: 'rare', desc: '模块化警官手枪，伤害与控枪平衡。' },
  { id: 'python', name: '蟒蛇左轮', cls: '手枪', dmg: 82, rpm: 110, mag: 6, res: 30, reload: 2.6, spread: 1.5, ads: 0.4, recoil: 3.1, range: [24, 48], mob: 1.0, zoom: 1.12, auto: false, unlock: 14, rarity: 'epic', desc: '重装六发左轮，两枪必杀，手感刚猛。' },
  { id: 'cz75', name: 'CZ 75 精准手枪', cls: '手枪', dmg: 29, rpm: 470, mag: 16, res: 64, reload: 1.65, spread: 1.65, ads: 0.5, recoil: 0.88, range: [15, 33], mob: 1.13, zoom: 1.07, auto: false, unlock: 16, rarity: 'epic', desc: '精准度极高的经典手枪，连点如丝般顺滑。' },
  { id: 'raffica', name: '贝雷塔 93R 连发', cls: '手枪', dmg: 23, rpm: 640, mag: 15, res: 60, reload: 1.75, spread: 2.0, ads: 0.55, recoil: 1.0, range: [14, 28], mob: 1.12, zoom: 1.06, auto: true, unlock: 19, rarity: 'legend', desc: '连发点射手枪，近中距离爆发极高。' }
);

/* ---------- 第 8 批扩展武器（7 大枪系各 10 把，共 70 把；人机随机与玩家均可使用） ---------- */
WEAPONS.push(
  { id: 'hk416', name: 'HK416 制式步枪', cls: '突击步枪', dmg: 27, rpm: 780, mag: 30, res: 120, reload: 2.0, spread: 1.5, ads: 0.31, recoil: 1.1, range: [24, 50], mob: 1.0, zoom: 1.35, auto: true, unlock: 3, rarity: 'rare', desc: '德系短行程活塞步枪，稳定与射速兼得。' },
  { id: 'acr', name: 'ACR 6.8 先进步枪', cls: '突击步枪', dmg: 26, rpm: 760, mag: 30, res: 120, reload: 1.95, spread: 1.4, ads: 0.3, recoil: 0.95, range: [24, 52], mob: 1.0, zoom: 1.4, auto: true, unlock: 4, rarity: 'common', desc: '低后坐模块化步枪，中距离点射极稳。' },
  { id: 'an94', name: 'AN-94 双发点射', cls: '突击步枪', dmg: 32, rpm: 620, mag: 30, res: 120, reload: 2.25, spread: 1.6, ads: 0.3, recoil: 1.35, range: [26, 54], mob: 0.96, zoom: 1.4, auto: true, unlock: 5, rarity: 'epic', desc: '高伤害双发点射，两枪一线的精准压制。' },
  { id: 'aug', name: 'AUG A3 精准步枪', cls: '突击步枪', dmg: 28, rpm: 720, mag: 30, res: 120, reload: 2.1, spread: 1.55, ads: 0.3, recoil: 1.15, range: [24, 50], mob: 0.98, zoom: 1.45, auto: true, unlock: 7, rarity: 'rare', desc: '无托结构配高倍瞄具，中远距离手感出色。' },
  { id: 'famas', name: 'FAMAS 突击步枪', cls: '突击步枪', dmg: 25, rpm: 900, mag: 25, res: 100, reload: 1.9, spread: 1.8, ads: 0.34, recoil: 1.2, range: [20, 44], mob: 1.02, zoom: 1.3, auto: true, unlock: 8, rarity: 'rare', desc: '超高射速无托步枪，近中距离爆发强。' },
  { id: 'galil', name: '加利尔 ACE', cls: '突击步枪', dmg: 31, rpm: 690, mag: 35, res: 140, reload: 2.3, spread: 1.8, ads: 0.33, recoil: 1.4, range: [22, 48], mob: 0.95, zoom: 1.35, auto: true, unlock: 9, rarity: 'rare', desc: '35 发大弹匣，中距离持续火力压制。' },
  { id: 'tar21', name: 'TAR-21 塔沃尔', cls: '突击步枪', dmg: 30, rpm: 680, mag: 30, res: 120, reload: 2.15, spread: 1.7, ads: 0.33, recoil: 1.25, range: [22, 46], mob: 0.98, zoom: 1.4, auto: true, unlock: 11, rarity: 'epic', desc: '紧凑无托设计，机动与威力平衡。' },
  { id: 'ak12', name: 'AK-12 现代化步枪', cls: '突击步枪', dmg: 29, rpm: 660, mag: 30, res: 120, reload: 2.2, spread: 1.7, ads: 0.33, recoil: 1.35, range: [24, 50], mob: 0.96, zoom: 1.35, auto: true, unlock: 12, rarity: 'epic', desc: '改进型 AK，后坐更可控的暴力美学。' },
  { id: 'qbz95', name: 'QBZ-95 无托步枪', cls: '突击步枪', dmg: 28, rpm: 700, mag: 30, res: 120, reload: 2.1, spread: 1.65, ads: 0.32, recoil: 1.2, range: [24, 50], mob: 0.97, zoom: 1.4, auto: true, unlock: 13, rarity: 'epic', desc: '无托布局换弹迅捷，中距离精准稳定。' },
  { id: 'asval', name: 'AS VAL 微声步枪', cls: '突击步枪', dmg: 24, rpm: 900, mag: 20, res: 100, reload: 1.9, spread: 1.5, ads: 0.3, recoil: 0.9, range: [18, 40], mob: 1.04, zoom: 1.3, auto: true, unlock: 15, rarity: 'legend', desc: '亚音速重弹配高射速，近距离摧枯拉朽。' },
  { id: 'ump45', name: 'UMP45 战术冲锋枪', cls: '冲锋枪', dmg: 26, rpm: 620, mag: 25, res: 125, reload: 1.9, spread: 1.9, ads: 0.48, recoil: 0.85, range: [14, 32], mob: 1.04, zoom: 1.2, auto: true, unlock: 3, rarity: 'rare', desc: '.45 大口径冲锋枪，单发威力高、控枪稳。' },
  { id: 'mp7', name: 'MP7 个人防卫武器', cls: '冲锋枪', dmg: 21, rpm: 940, mag: 30, res: 150, reload: 1.75, spread: 2.2, ads: 0.5, recoil: 0.7, range: [12, 28], mob: 1.12, zoom: 1.15, auto: true, unlock: 5, rarity: 'rare', desc: '高射速小口径，贴脸腰射如流水。' },
  { id: 'tommy', name: '汤姆逊 M1928', cls: '冲锋枪', dmg: 24, rpm: 760, mag: 30, res: 150, reload: 2.1, spread: 2.3, ads: 0.52, recoil: 0.95, range: [13, 30], mob: 1.03, zoom: 1.2, auto: true, unlock: 7, rarity: 'rare', desc: '经典黑帮冲锋枪，30 发弹匣持续压制。' },
  { id: 'bizon', name: 'PP-19 野牛', cls: '冲锋枪', dmg: 19, rpm: 800, mag: 45, res: 180, reload: 2.2, spread: 2.4, ads: 0.52, recoil: 0.7, range: [12, 26], mob: 1.08, zoom: 1.15, auto: true, unlock: 6, rarity: 'common', desc: '45 发螺旋弹筒，换弹一次打一整波。' },
  { id: 'mac10', name: 'MAC-10 微型冲锋枪', cls: '冲锋枪', dmg: 17, rpm: 1100, mag: 30, res: 165, reload: 1.7, spread: 2.8, ads: 0.58, recoil: 0.8, range: [9, 22], mob: 1.15, zoom: 1.1, auto: true, unlock: 9, rarity: 'epic', desc: '超高射速小钢炮，转角贴脸瞬间融化。' },
  { id: 'k1', name: 'K1A 制式冲锋枪', cls: '冲锋枪', dmg: 23, rpm: 820, mag: 30, res: 150, reload: 1.9, spread: 2.0, ads: 0.5, recoil: 0.8, range: [13, 30], mob: 1.07, zoom: 1.2, auto: true, unlock: 10, rarity: 'rare', desc: '均衡可靠的制式冲锋枪，新手老手皆宜。' },
  { id: 'sr2m', name: 'SR-2M 维列斯克', cls: '冲锋枪', dmg: 22, rpm: 880, mag: 25, res: 125, reload: 1.8, spread: 2.1, ads: 0.5, recoil: 0.75, range: [12, 28], mob: 1.1, zoom: 1.15, auto: true, unlock: 11, rarity: 'epic', desc: '高射速穿甲弹，近距离爆发惊人。' },
  { id: 'spectre', name: '幽灵 Spectre', cls: '冲锋枪', dmg: 20, rpm: 1000, mag: 30, res: 150, reload: 1.8, spread: 2.1, ads: 0.48, recoil: 0.65, range: [11, 26], mob: 1.13, zoom: 1.15, auto: true, unlock: 13, rarity: 'epic', desc: '低后坐超高射速，移动射击依旧精准。' },
  { id: 'scorpion', name: '蝎式 EVO 3', cls: '冲锋枪', dmg: 19, rpm: 1150, mag: 30, res: 170, reload: 1.75, spread: 2.5, ads: 0.55, recoil: 0.7, range: [10, 24], mob: 1.16, zoom: 1.1, auto: true, unlock: 15, rarity: 'legend', desc: '1150 射速的蝎子，近战泼水无死角。' },
  { id: 'cx9', name: 'CX-9 卡宾冲锋枪', cls: '冲锋枪', dmg: 21, rpm: 970, mag: 30, res: 150, reload: 1.8, spread: 2.0, ads: 0.48, recoil: 0.65, range: [12, 28], mob: 1.12, zoom: 1.15, auto: true, unlock: 17, rarity: 'legend', desc: '精密卡宾结构，高速连射依旧稳如磐石。' },
  { id: 'spas12', name: 'SPAS-12 战术霰弹', cls: '霰弹枪', dmg: 14, rpm: 110, mag: 7, res: 35, reload: 2.8, spread: 6.0, ads: 0.78, recoil: 2.4, range: [6, 17], mob: 1.02, zoom: 1.15, auto: false, unlock: 3, rarity: 'rare', desc: '9 弹丸泵动霰弹，中近距离一枪倒地。', pellets: 9 },
  { id: 'm4s90', name: '贝内利 M4 战术', cls: '霰弹枪', dmg: 13, rpm: 150, mag: 7, res: 35, reload: 2.9, spread: 6.2, ads: 0.8, recoil: 2.3, range: [6, 16], mob: 1.02, zoom: 1.15, auto: false, unlock: 5, rarity: 'epic', desc: '高射速军用霰弹，连发节奏更快。', pellets: 8 },
  { id: 'r1014', name: '雷明顿 R1014', cls: '霰弹枪', dmg: 14, rpm: 130, mag: 6, res: 30, reload: 2.6, spread: 5.9, ads: 0.78, recoil: 2.4, range: [6, 17], mob: 1.02, zoom: 1.15, auto: false, unlock: 7, rarity: 'rare', desc: '9 弹丸大威力霰弹，换弹迅速。', pellets: 9 },
  { id: 'saiga12', name: '赛加-12 自动霰弹', cls: '霰弹枪', dmg: 11, rpm: 260, mag: 8, res: 32, reload: 3.0, spread: 7.0, ads: 0.85, recoil: 2.1, range: [5, 14], mob: 1.0, zoom: 1.15, auto: true, unlock: 9, rarity: 'epic', desc: '全自动霰弹枪，屋内清扫机的代名词。', pellets: 7 },
  { id: 'striker', name: '打击者 12 弹鼓', cls: '霰弹枪', dmg: 12, rpm: 220, mag: 12, res: 36, reload: 3.2, spread: 7.2, ads: 0.86, recoil: 2.0, range: [5, 14], mob: 0.98, zoom: 1.15, auto: true, unlock: 11, rarity: 'rare', desc: '12 发弹鼓自动霰弹，持续火力管饱。', pellets: 6 },
  { id: 'usas12', name: 'USAS-12 全自动', cls: '霰弹枪', dmg: 10, rpm: 300, mag: 10, res: 40, reload: 3.1, spread: 7.4, ads: 0.88, recoil: 2.0, range: [5, 13], mob: 0.98, zoom: 1.15, auto: true, unlock: 12, rarity: 'epic', desc: '高射速全自动霰弹，贴脸弹幕覆盖。', pellets: 7 },
  { id: 'doublebarrel', name: '双管猎枪', cls: '霰弹枪', dmg: 20, rpm: 180, mag: 2, res: 18, reload: 2.2, spread: 5.5, ads: 0.75, recoil: 3.0, range: [7, 18], mob: 1.04, zoom: 1.15, auto: false, unlock: 14, rarity: 'epic', desc: '12 弹丸双管齐射，一发入魂的极致爆发。', pellets: 12 },
  { id: 'judge', name: '判官霰弹手枪', cls: '霰弹枪', dmg: 16, rpm: 160, mag: 5, res: 25, reload: 2.3, spread: 6.4, ads: 0.8, recoil: 2.6, range: [6, 16], mob: 1.05, zoom: 1.15, auto: false, unlock: 15, rarity: 'legend', desc: '左轮式霰弹手枪，近距离一枪定胜负。', pellets: 8 },
  { id: 'ks23', name: 'KS-23 重型霰弹', cls: '霰弹枪', dmg: 18, rpm: 65, mag: 4, res: 24, reload: 2.9, spread: 5.6, ads: 0.76, recoil: 3.1, range: [8, 20], mob: 1.0, zoom: 1.15, auto: false, unlock: 16, rarity: 'legend', desc: '23mm 大口径霰弹，10 弹丸射程更远。', pellets: 10 },
  { id: 'origin12', name: '起源-12 自动霰弹', cls: '霰弹枪', dmg: 11, rpm: 280, mag: 10, res: 40, reload: 3.0, spread: 7.6, ads: 0.88, recoil: 2.0, range: [5, 14], mob: 0.98, zoom: 1.15, auto: true, unlock: 18, rarity: 'legend', desc: '弹鼓全自动霰弹，近战火力无出其右。', pellets: 8 },
  { id: 'ssg08', name: 'SSG 08 轻狙', cls: '狙击枪', dmg: 90, rpm: 60, mag: 8, res: 40, reload: 2.8, spread: 1.5, ads: 0.04, recoil: 3.0, range: [110, 270], mob: 0.92, zoom: 3.2, auto: false, unlock: 4, rarity: 'rare', desc: '8 发弹匣轻狙，机动与射速出色。' },
  { id: 'sv98', name: 'SV-98 狙击步枪', cls: '狙击枪', dmg: 100, rpm: 52, mag: 5, res: 30, reload: 2.9, spread: 1.4, ads: 0.03, recoil: 3.2, range: [115, 280], mob: 0.9, zoom: 3.8, auto: false, unlock: 6, rarity: 'rare', desc: '俄式栓动狙击，胸口一枪即倒。' },
  { id: 'm40', name: 'M40 狙击步枪', cls: '狙击枪', dmg: 105, rpm: 50, mag: 5, res: 30, reload: 2.9, spread: 1.4, ads: 0.035, recoil: 3.3, range: [120, 290], mob: 0.9, zoom: 4.0, auto: false, unlock: 8, rarity: 'epic', desc: '经典军狙，远距离稳定致命。' },
  { id: 'l115', name: 'L115A3 精确狙击', cls: '狙击枪', dmg: 115, rpm: 46, mag: 5, res: 25, reload: 3.1, spread: 1.2, ads: 0.03, recoil: 3.5, range: [130, 300], mob: 0.88, zoom: 4.4, auto: false, unlock: 10, rarity: 'epic', desc: '英制精确狙击步枪，远距离一枪制敌。' },
  { id: 'dsr50', name: 'DSR-50 无托重狙', cls: '狙击枪', dmg: 120, rpm: 44, mag: 5, res: 25, reload: 3.2, spread: 1.2, ads: 0.03, recoil: 3.6, range: [130, 300], mob: 0.86, zoom: 4.2, auto: false, unlock: 12, rarity: 'epic', desc: '无托重狙，威力与换弹速度兼顾。' },
  { id: 'ax50', name: 'AX-50 战术大狙', cls: '狙击枪', dmg: 130, rpm: 42, mag: 5, res: 25, reload: 3.2, spread: 1.15, ads: 0.03, recoil: 3.6, range: [135, 310], mob: 0.86, zoom: 4.6, auto: false, unlock: 13, rarity: 'epic', desc: '远距离反器材大狙，威力惊人。' },
  { id: 'tac50', name: 'TAC-50 远程狙击', cls: '狙击枪', dmg: 140, rpm: 40, mag: 5, res: 25, reload: 3.4, spread: 1.1, ads: 0.025, recoil: 3.9, range: [140, 320], mob: 0.84, zoom: 4.8, auto: false, unlock: 14, rarity: 'legend', desc: '千米级精确狙击，远程压制力拉满。' },
  { id: 'hdr', name: 'HDR 重型狙击', cls: '狙击枪', dmg: 145, rpm: 38, mag: 4, res: 20, reload: 3.4, spread: 1.1, ads: 0.025, recoil: 4.0, range: [145, 330], mob: 0.82, zoom: 5.4, auto: false, unlock: 16, rarity: 'legend', desc: '超远射程重狙，5.4 倍镜一览无余。' },
  { id: 'ntw20', name: 'NTW-20 反器材炮', cls: '狙击枪', dmg: 160, rpm: 34, mag: 3, res: 18, reload: 3.8, spread: 1.05, ads: 0.02, recoil: 4.3, range: [150, 340], mob: 0.78, zoom: 5.2, auto: false, unlock: 17, rarity: 'legend', desc: '20mm 反器材狙击炮，擦中即残。' },
  { id: 'srs99', name: 'SRS99 北欧之矛', cls: '狙击枪', dmg: 125, rpm: 48, mag: 6, res: 30, reload: 3.0, spread: 1.15, ads: 0.03, recoil: 3.4, range: [130, 300], mob: 0.88, zoom: 4.5, auto: false, unlock: 18, rarity: 'legend', desc: '6 发高速栓动狙击，射速与威力并存。' },
  { id: 'm1a', name: 'M1A 精确射手', cls: '射手步枪', dmg: 54, rpm: 280, mag: 12, res: 60, reload: 2.3, spread: 1.5, ads: 0.18, recoil: 1.9, range: [42, 92], mob: 0.95, zoom: 2.2, auto: false, unlock: 3, rarity: 'rare', desc: '经典半自动射手步枪，中距离两枪一个。' },
  { id: 'g28', name: 'G28 精确步枪', cls: '射手步枪', dmg: 56, rpm: 260, mag: 15, res: 75, reload: 2.4, spread: 1.45, ads: 0.18, recoil: 1.85, range: [44, 95], mob: 0.95, zoom: 2.4, auto: false, unlock: 5, rarity: 'rare', desc: '15 发大弹匣精确射手，连续点名。' },
  { id: 'svd', name: 'SVD 德拉贡诺夫', cls: '射手步枪', dmg: 64, rpm: 240, mag: 10, res: 55, reload: 2.5, spread: 1.5, ads: 0.18, recoil: 2.1, range: [48, 98], mob: 0.93, zoom: 2.6, auto: false, unlock: 7, rarity: 'epic', desc: '高伤害半自动狙击，中远距离压制。' },
  { id: 'm110', name: 'M110 SASS', cls: '射手步枪', dmg: 58, rpm: 250, mag: 12, res: 60, reload: 2.35, spread: 1.45, ads: 0.18, recoil: 1.9, range: [45, 96], mob: 0.94, zoom: 2.4, auto: false, unlock: 8, rarity: 'epic', desc: '模块化精确射手步枪，稳定高效。' },
  { id: 'sks', name: 'SKS 半自动射手', cls: '射手步枪', dmg: 52, rpm: 300, mag: 10, res: 60, reload: 2.2, spread: 1.4, ads: 0.16, recoil: 1.75, range: [40, 88], mob: 0.97, zoom: 2.0, auto: false, unlock: 9, rarity: 'common', desc: '射速较快的入门射手步枪，连点顺滑。' },
  { id: 'scarssr', name: 'SCAR SSR 精确型', cls: '射手步枪', dmg: 60, rpm: 270, mag: 15, res: 75, reload: 2.4, spread: 1.45, ads: 0.17, recoil: 2.0, range: [46, 98], mob: 0.93, zoom: 2.5, auto: false, unlock: 10, rarity: 'epic', desc: '15 发精准射手步枪，中远距离全能。' },
  { id: 'vss', name: 'VSS 微声射手', cls: '射手步枪', dmg: 50, rpm: 320, mag: 10, res: 55, reload: 2.3, spread: 1.55, ads: 0.17, recoil: 1.7, range: [38, 84], mob: 0.98, zoom: 2.2, auto: false, unlock: 11, rarity: 'rare', desc: '高射速微声精确步枪，近距离同样致命。' },
  { id: 'psg1', name: 'PSG-1 精准步枪', cls: '射手步枪', dmg: 68, rpm: 210, mag: 10, res: 50, reload: 2.6, spread: 1.3, ads: 0.15, recoil: 2.2, range: [50, 105], mob: 0.9, zoom: 2.8, auto: false, unlock: 12, rarity: 'epic', desc: '警用精准步枪，高伤害高精度。' },
  { id: 'wa2000', name: 'WA2000 狙击步枪', cls: '射手步枪', dmg: 72, rpm: 200, mag: 6, res: 42, reload: 2.5, spread: 1.25, ads: 0.14, recoil: 2.3, range: [52, 108], mob: 0.9, zoom: 3.0, auto: false, unlock: 14, rarity: 'legend', desc: '传奇半自动狙击，三倍镜两枪带走。' },
  { id: 'ash12', name: 'ASH-12 重型射手', cls: '射手步枪', dmg: 70, rpm: 230, mag: 8, res: 48, reload: 2.6, spread: 1.5, ads: 0.2, recoil: 2.4, range: [45, 95], mob: 0.9, zoom: 2.4, auto: false, unlock: 17, rarity: 'legend', desc: '12.7mm 重弹半自动，威力恐怖。' },
  { id: 'rpd', name: 'RPD 轻机枪', cls: '轻机枪', dmg: 27, rpm: 720, mag: 60, res: 150, reload: 4.0, spread: 2.5, ads: 0.5, recoil: 1.2, range: [22, 54], mob: 0.88, zoom: 1.3, auto: true, unlock: 7, rarity: 'common', desc: '60 发弹链轻机枪，入门压制首选。' },
  { id: 'm240', name: 'M240B 通用机枪', cls: '轻机枪', dmg: 28, rpm: 720, mag: 80, res: 160, reload: 4.4, spread: 2.6, ads: 0.52, recoil: 1.3, range: [24, 56], mob: 0.85, zoom: 1.3, auto: true, unlock: 5, rarity: 'rare', desc: '80 发弹链通用机枪，火力持续稳定。' },
  { id: 'pkm', name: 'PKM 通用机枪', cls: '轻机枪', dmg: 32, rpm: 650, mag: 80, res: 160, reload: 4.5, spread: 2.7, ads: 0.52, recoil: 1.5, range: [24, 58], mob: 0.84, zoom: 1.3, auto: true, unlock: 9, rarity: 'rare', desc: '大威力弹链机枪，中距离压制恐怖。' },
  { id: 'qbb95', name: 'QBB-95 班用机枪', cls: '轻机枪', dmg: 26, rpm: 760, mag: 75, res: 150, reload: 4.1, spread: 2.6, ads: 0.5, recoil: 1.15, range: [22, 54], mob: 0.87, zoom: 1.3, auto: true, unlock: 10, rarity: 'rare', desc: '无托班用机枪，75 发弹鼓续航足。' },
  { id: 'mg3', name: 'MG3 通用机枪', cls: '轻机枪', dmg: 25, rpm: 900, mag: 75, res: 200, reload: 4.6, spread: 2.9, ads: 0.56, recoil: 1.35, range: [22, 55], mob: 0.83, zoom: 1.3, auto: true, unlock: 8, rarity: 'epic', desc: '900 射速弹链机枪，泼水式火力封锁。' },
  { id: 'l86', name: 'L86A2 轻机枪', cls: '轻机枪', dmg: 27, rpm: 700, mag: 60, res: 150, reload: 4.0, spread: 2.5, ads: 0.5, recoil: 1.15, range: [24, 56], mob: 0.88, zoom: 1.35, auto: true, unlock: 11, rarity: 'rare', desc: '精准轻机枪，点射连射都在行。' },
  { id: 'mg42', name: 'MG42 锯割者', cls: '轻机枪', dmg: 24, rpm: 1000, mag: 60, res: 180, reload: 4.7, spread: 3.0, ads: 0.58, recoil: 1.3, range: [22, 54], mob: 0.82, zoom: 1.3, auto: true, unlock: 12, rarity: 'epic', desc: '1000 射速电锯，火力压制无死角。' },
  { id: 'stoner', name: '斯通纳 63', cls: '轻机枪', dmg: 26, rpm: 780, mag: 90, res: 180, reload: 4.5, spread: 2.7, ads: 0.52, recoil: 1.2, range: [24, 56], mob: 0.84, zoom: 1.35, auto: true, unlock: 13, rarity: 'epic', desc: '90 发弹匣，中距离持续输出稳定。' },
  { id: 'minigun', name: 'M134 转管机枪', cls: '轻机枪', dmg: 18, rpm: 1300, mag: 150, res: 300, reload: 5.2, spread: 3.2, ads: 0.62, recoil: 1.1, range: [20, 50], mob: 0.7, zoom: 1.25, auto: true, unlock: 15, rarity: 'legend', desc: '六管转轮机枪，150 发弹链倾泻火力。' },
  { id: 'kac', name: 'KAC 弹链机枪', cls: '轻机枪', dmg: 25, rpm: 820, mag: 100, res: 200, reload: 4.4, spread: 2.6, ads: 0.5, recoil: 1.1, range: [22, 54], mob: 0.82, zoom: 1.3, auto: true, unlock: 16, rarity: 'legend', desc: '100 发弹链轻机枪，均衡全面的火力平台。' },
  { id: 'panzerfaust', name: '铁拳反坦克火箭', cls: '火箭筒', dmg: 155, rpm: 34, mag: 1, res: 4, reload: 2.9, spread: 1.6, ads: 0.64, recoil: 3.0, range: [26, 115], mob: 0.9, zoom: 1.5, auto: false, unlock: 1, rarity: 'rare', desc: '经典铁拳火箭，范围爆炸清掩体。', rocket: true, blast: 6.6, blastDmg: 155 },
  { id: 'law', name: '劳氏 M72 火箭', cls: '火箭筒', dmg: 150, rpm: 40, mag: 1, res: 4, reload: 2.6, spread: 1.5, ads: 0.62, recoil: 2.7, range: [24, 110], mob: 0.93, zoom: 1.45, auto: false, unlock: 2, rarity: 'rare', desc: '轻型单兵火箭，装填快、机动好。', rocket: true, blast: 6.0, blastDmg: 150 },
  { id: 'smaw', name: 'SMAW 多用途火箭', cls: '火箭筒', dmg: 175, rpm: 28, mag: 1, res: 4, reload: 3.0, spread: 1.4, ads: 0.62, recoil: 3.1, range: [30, 130], mob: 0.88, zoom: 1.6, auto: false, unlock: 9, rarity: 'epic', desc: '多用途突击火箭，爆炸范围大伤害高。', rocket: true, blast: 7.2, blastDmg: 175 },
  { id: 'bazooka', name: '超级巴祖卡', cls: '火箭筒', dmg: 145, rpm: 30, mag: 2, res: 6, reload: 3.4, spread: 1.9, ads: 0.7, recoil: 2.6, range: [24, 100], mob: 0.88, zoom: 1.45, auto: false, unlock: 7, rarity: 'rare', desc: '双联装巴祖卡，两发连射覆盖目标区。', rocket: true, blast: 6.4, blastDmg: 145 },
  { id: 'm72law', name: '轻型 LAW 火箭', cls: '火箭筒', dmg: 150, rpm: 44, mag: 1, res: 5, reload: 2.4, spread: 1.5, ads: 0.6, recoil: 2.6, range: [24, 105], mob: 0.95, zoom: 1.45, auto: false, unlock: 8, rarity: 'rare', desc: '超快装填的轻型火箭，游击战利器。', rocket: true, blast: 5.8, blastDmg: 150 },
  { id: 'rpg29', name: 'RPG-29 吸血鬼', cls: '火箭筒', dmg: 185, rpm: 26, mag: 1, res: 4, reload: 3.1, spread: 1.4, ads: 0.62, recoil: 3.2, range: [30, 130], mob: 0.86, zoom: 1.6, auto: false, unlock: 12, rarity: 'epic', desc: '大口径反装甲火箭，爆炸范围惊人。', rocket: true, blast: 7.8, blastDmg: 185 },
  { id: 'nlaw', name: '标枪 NLAW', cls: '火箭筒', dmg: 170, rpm: 30, mag: 1, res: 4, reload: 2.8, spread: 1.3, ads: 0.6, recoil: 2.9, range: [28, 125], mob: 0.9, zoom: 1.7, auto: false, unlock: 14, rarity: 'epic', desc: '轻型制导火箭，自动追踪准星附近敌人。', rocket: true, blast: 7.0, blastDmg: 170, homing: true },
  { id: 'rpg26', name: 'RPG-26 反装甲', cls: '火箭筒', dmg: 165, rpm: 32, mag: 1, res: 4, reload: 2.7, spread: 1.5, ads: 0.62, recoil: 2.8, range: [28, 120], mob: 0.9, zoom: 1.55, auto: false, unlock: 15, rarity: 'legend', desc: '一次性反装甲火箭，威力与射程兼备。', rocket: true, blast: 6.8, blastDmg: 165 },
  { id: 'tankbuster', name: '坦克杀手', cls: '火箭筒', dmg: 200, rpm: 20, mag: 1, res: 3, reload: 3.6, spread: 1.2, ads: 0.58, recoil: 3.6, range: [34, 145], mob: 0.82, zoom: 1.75, auto: false, unlock: 16, rarity: 'legend', desc: '重型反坦克火箭，一发摧毁掩体集群。', rocket: true, blast: 8.2, blastDmg: 200 },
  { id: 'hellfire', name: '地狱火连发', cls: '火箭筒', dmg: 120, rpm: 70, mag: 2, res: 6, reload: 3.2, spread: 2.2, ads: 0.7, recoil: 2.5, range: [26, 115], mob: 0.88, zoom: 1.55, auto: false, unlock: 18, rarity: 'legend', desc: '双发制导火箭连射，锁定即命中。', rocket: true, blast: 5.8, blastDmg: 125, homing: true }
);
/* ---------- 第 25 批扩展武器（新增 10 把近战武器；玩家背包装备 / 人机随机） ---------- */
WEAPONS.push(
  { id: 'machete', name: '开山砍刀', cls: '近战', dmg: 125, rpm: 115, mag: 1, res: 0, reload: 0, spread: 0, ads: 1, recoil: 0.6, range: [0, 2.6], mob: 1.22, zoom: 1, auto: false, unlock: 1, rarity: 'rare', melee: true, model: 'machete', desc: '加宽刀身劈砍范围更大，一刀制敌。' },
  { id: 'katana', name: '武士长刀', cls: '近战', dmg: 135, rpm: 125, mag: 1, res: 0, reload: 0, spread: 0, ads: 1, recoil: 0.5, range: [0, 2.9], mob: 1.24, zoom: 1, auto: false, unlock: 6, rarity: 'epic', melee: true, model: 'katana', desc: '长刀轻快，攻击距离最远的刀类近战。' },
  { id: 'tacaxe', name: '战术战斧', cls: '近战', dmg: 150, rpm: 100, mag: 1, res: 0, reload: 0, spread: 0, ads: 1, recoil: 0.8, range: [0, 2.5], mob: 1.16, zoom: 1, auto: false, unlock: 8, rarity: 'rare', melee: true, model: 'axe', desc: '破门战斧，厚重斧刃一击必倒。' },
  { id: 'sledge', name: '重装战锤', cls: '近战', dmg: 175, rpm: 85, mag: 1, res: 0, reload: 0, spread: 0, ads: 1, recoil: 1.0, range: [0, 2.7], mob: 1.08, zoom: 1, auto: false, unlock: 12, rarity: 'epic', melee: true, model: 'hammer', desc: '大锤砸落，任何护甲都撑不住一下。' },
  { id: 'kukri', name: '尼泊尔弯刀', cls: '近战', dmg: 130, rpm: 130, mag: 1, res: 0, reload: 0, spread: 0, ads: 1, recoil: 0.45, range: [0, 2.5], mob: 1.26, zoom: 1, auto: false, unlock: 3, rarity: 'common', melee: true, model: 'kukri', desc: '廓尔喀弯刀，轻巧顺手、出刀极快。' },
  { id: 'scythe', name: '死神镰刀', cls: '近战', dmg: 160, rpm: 95, mag: 1, res: 0, reload: 0, spread: 0, ads: 1, recoil: 0.9, range: [0, 3.1], mob: 1.12, zoom: 1, auto: false, unlock: 15, rarity: 'legend', melee: true, model: 'scythe', desc: '巨型弯镰，超长挥砍范围收割灵魂。' },
  { id: 'chainsaw', name: '链锯剑', cls: '近战', dmg: 145, rpm: 90, mag: 1, res: 0, reload: 0, spread: 0, ads: 1, recoil: 1.0, range: [0, 2.8], mob: 1.1, zoom: 1, auto: false, unlock: 10, rarity: 'epic', melee: true, model: 'chainsaw', desc: '咆哮的锯链撕开防线，威慑力十足。' },
  { id: 'tonfa', name: '警用拐棍', cls: '近战', dmg: 115, rpm: 140, mag: 1, res: 0, reload: 0, spread: 0, ads: 1, recoil: 0.4, range: [0, 2.4], mob: 1.28, zoom: 1, auto: false, unlock: 2, rarity: 'common', melee: true, model: 'tonfa', desc: '轻便拐棍，挥速最快、移速加成最高。' },
  { id: 'shovel', name: '工兵军铲', cls: '近战', dmg: 120, rpm: 120, mag: 1, res: 0, reload: 0, spread: 0, ads: 1, recoil: 0.6, range: [0, 2.6], mob: 1.2, zoom: 1, auto: false, unlock: 4, rarity: 'common', melee: true, model: 'shovel', desc: '战地工兵老伙计，拍下去照样致命。' },
  { id: 'mace', name: '破甲钉锤', cls: '近战', dmg: 165, rpm: 92, mag: 1, res: 0, reload: 0, spread: 0, ads: 1, recoil: 0.95, range: [0, 2.5], mob: 1.1, zoom: 1, auto: false, unlock: 14, rarity: 'legend', melee: true, model: 'mace', desc: '带刺钉锤专破重甲，近身缠斗的终结者。' }
);

/* ---------- 第 31 批扩展武器（新增 100 把：7 大主枪系各 12 把 + 8 手枪 + 8 近战；全部玩家可用、人机随机池直接可用） ---------- */
WEAPONS.push(
  { id: 'w31_ar01', name: 'HK433 风暴', cls: '突击步枪', dmg: 26.0, rpm: 650, mag: 30, res: 120, reload: 1.95, spread: 1.35, ads: 0.28, recoil: 0.95, range: [22, 46], mob: 0.94, zoom: 1.32, auto: true, unlock: 1, rarity: 'rare', desc: '突击步枪 · 均衡稳定 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_ar02', name: 'SC-2010 猎隼', cls: '突击步枪', dmg: 29.3, rpm: 687, mag: 35, res: 140, reload: 2.06, spread: 1.48, ads: 0.3, recoil: 1.1, range: [24, 49], mob: 0.96, zoom: 1.38, auto: true, unlock: 1, rarity: 'epic', desc: '突击步枪 · 高射速压制 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_ar03', name: 'ARX-160 先锋', cls: '突击步枪', dmg: 32.8, rpm: 724, mag: 40, res: 160, reload: 2.17, spread: 1.61, ads: 0.32, recoil: 1.25, range: [26, 52], mob: 0.99, zoom: 1.44, auto: true, unlock: 1, rarity: 'legend', desc: '突击步枪 · 中距离精准 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_ar04', name: 'CM901 重装', cls: '突击步枪', dmg: 31.6, rpm: 761, mag: 30, res: 120, reload: 2.28, spread: 1.74, ads: 0.34, recoil: 1.4, range: [22, 55], mob: 0.94, zoom: 1.32, auto: true, unlock: 1, rarity: 'common', desc: '突击步枪 · 高机动突进 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_ar05', name: 'F2000 蝰蛇', cls: '突击步枪', dmg: 26.8, rpm: 798, mag: 35, res: 140, reload: 1.95, spread: 1.87, ads: 0.28, recoil: 0.95, range: [24, 46], mob: 0.96, zoom: 1.38, auto: true, unlock: 1, rarity: 'rare', desc: '突击步枪 · 均衡稳定 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_ar06', name: 'VHS-2 狂潮', cls: '突击步枪', dmg: 30.2, rpm: 835, mag: 40, res: 160, reload: 2.06, spread: 1.35, ads: 0.3, recoil: 1.1, range: [26, 49], mob: 0.99, zoom: 1.44, auto: true, unlock: 1, rarity: 'epic', desc: '突击步枪 · 高射速压制 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_ar07', name: 'SIG556 星火', cls: '突击步枪', dmg: 33.7, rpm: 872, mag: 30, res: 120, reload: 2.17, spread: 1.48, ads: 0.32, recoil: 1.25, range: [22, 52], mob: 0.94, zoom: 1.32, auto: true, unlock: 1, rarity: 'legend', desc: '突击步枪 · 中距离精准 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_ar08', name: 'CZ805 掠影', cls: '突击步枪', dmg: 32.4, rpm: 679, mag: 35, res: 140, reload: 2.28, spread: 1.61, ads: 0.34, recoil: 1.4, range: [24, 55], mob: 0.96, zoom: 1.38, auto: true, unlock: 1, rarity: 'common', desc: '突击步枪 · 高机动突进 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_ar09', name: 'K2 白虎', cls: '突击步枪', dmg: 27.6, rpm: 716, mag: 40, res: 160, reload: 1.95, spread: 1.74, ads: 0.28, recoil: 0.95, range: [26, 46], mob: 0.99, zoom: 1.44, auto: true, unlock: 1, rarity: 'rare', desc: '突击步枪 · 均衡稳定 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_ar10', name: 'R4 赤霄', cls: '突击步枪', dmg: 31.0, rpm: 753, mag: 30, res: 120, reload: 2.06, spread: 1.87, ads: 0.3, recoil: 1.1, range: [22, 49], mob: 0.94, zoom: 1.32, auto: true, unlock: 1, rarity: 'epic', desc: '突击步枪 · 高射速压制 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_ar11', name: 'MDR 夜枭', cls: '突击步枪', dmg: 34.6, rpm: 790, mag: 35, res: 140, reload: 2.17, spread: 1.35, ads: 0.32, recoil: 1.25, range: [24, 52], mob: 0.96, zoom: 1.38, auto: true, unlock: 1, rarity: 'legend', desc: '突击步枪 · 中距离精准 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_ar12', name: 'SR-16 疾电', cls: '突击步枪', dmg: 33.2, rpm: 827, mag: 40, res: 160, reload: 2.28, spread: 1.48, ads: 0.34, recoil: 1.4, range: [26, 55], mob: 0.99, zoom: 1.44, auto: true, unlock: 1, rarity: 'common', desc: '突击步枪 · 高机动突进 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_smg01', name: 'MPX 闪电', cls: '冲锋枪', dmg: 19.0, rpm: 760, mag: 25, res: 100, reload: 1.65, spread: 1.8, ads: 0.44, recoil: 0.62, range: [10, 24], mob: 1.06, zoom: 1.15, auto: true, unlock: 1, rarity: 'rare', desc: '冲锋枪 · 近战爆发 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_smg02', name: 'MP7 蜂鸟', cls: '冲锋枪', dmg: 21.5, rpm: 813, mag: 31, res: 124, reload: 1.74, spread: 1.95, ads: 0.47, recoil: 0.74, range: [12, 27], mob: 1.09, zoom: 1.19, auto: true, unlock: 1, rarity: 'epic', desc: '冲锋枪 · 超高射速 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_smg03', name: 'SR-2M 维京', cls: '冲锋枪', dmg: 24.1, rpm: 866, mag: 37, res: 148, reload: 1.83, spread: 2.1, ads: 0.5, recoil: 0.86, range: [14, 30], mob: 1.12, zoom: 1.23, auto: true, unlock: 1, rarity: 'legend', desc: '冲锋枪 · 大弹匣续航 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_smg04', name: 'PP-2000 银狐', cls: '冲锋枪', dmg: 23.3, rpm: 919, mag: 43, res: 172, reload: 1.92, spread: 2.25, ads: 0.44, recoil: 0.98, range: [16, 33], mob: 1.06, zoom: 1.15, auto: true, unlock: 1, rarity: 'common', desc: '冲锋枪 · 灵活换弹 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_smg05', name: 'K7 夜莺', cls: '冲锋枪', dmg: 19.7, rpm: 972, mag: 25, res: 100, reload: 1.65, spread: 2.4, ads: 0.47, recoil: 0.62, range: [10, 24], mob: 1.09, zoom: 1.19, auto: true, unlock: 1, rarity: 'rare', desc: '冲锋枪 · 近战爆发 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_smg06', name: 'MAC-10 毒蜂', cls: '冲锋枪', dmg: 22.2, rpm: 765, mag: 31, res: 124, reload: 1.74, spread: 1.8, ads: 0.5, recoil: 0.74, range: [12, 27], mob: 1.12, zoom: 1.23, auto: true, unlock: 1, rarity: 'epic', desc: '冲锋枪 · 超高射速 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_smg07', name: 'Bizon 旋风', cls: '冲锋枪', dmg: 24.8, rpm: 818, mag: 37, res: 148, reload: 1.83, spread: 1.95, ads: 0.44, recoil: 0.86, range: [14, 30], mob: 1.06, zoom: 1.15, auto: true, unlock: 1, rarity: 'legend', desc: '冲锋枪 · 大弹匣续航 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_smg08', name: 'TEC-9 游侠', cls: '冲锋枪', dmg: 23.9, rpm: 871, mag: 43, res: 172, reload: 1.92, spread: 2.1, ads: 0.47, recoil: 0.98, range: [16, 33], mob: 1.09, zoom: 1.19, auto: true, unlock: 1, rarity: 'common', desc: '冲锋枪 · 灵活换弹 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_smg09', name: 'CX-9 灵动', cls: '冲锋枪', dmg: 20.3, rpm: 924, mag: 25, res: 100, reload: 1.65, spread: 2.25, ads: 0.5, recoil: 0.62, range: [10, 24], mob: 1.12, zoom: 1.23, auto: true, unlock: 1, rarity: 'rare', desc: '冲锋枪 · 近战爆发 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_smg10', name: 'Vityaz 雪豹', cls: '冲锋枪', dmg: 22.9, rpm: 977, mag: 31, res: 124, reload: 1.74, spread: 2.4, ads: 0.44, recoil: 0.74, range: [12, 27], mob: 1.06, zoom: 1.15, auto: true, unlock: 1, rarity: 'epic', desc: '冲锋枪 · 超高射速 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_smg11', name: 'MP9 蜂刺', cls: '冲锋枪', dmg: 25.5, rpm: 770, mag: 37, res: 148, reload: 1.83, spread: 1.8, ads: 0.47, recoil: 0.86, range: [14, 30], mob: 1.09, zoom: 1.19, auto: true, unlock: 1, rarity: 'legend', desc: '冲锋枪 · 大弹匣续航 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_smg12', name: 'UMP45 战狼', cls: '冲锋枪', dmg: 24.5, rpm: 823, mag: 43, res: 172, reload: 1.92, spread: 1.95, ads: 0.5, recoil: 0.98, range: [16, 33], mob: 1.12, zoom: 1.23, auto: true, unlock: 1, rarity: 'common', desc: '冲锋枪 · 灵活换弹 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_sg01', name: 'SPAS-12 破门', cls: '霰弹枪', dmg: 11.0, rpm: 78, mag: 5, res: 30, reload: 2.5, spread: 5.5, ads: 0.72, recoil: 2.1, range: [5, 14.0], mob: 0.98, zoom: 1.15, auto: true, pellets: 8, unlock: 1, rarity: 'rare', desc: '霰弹枪 · 近距离一发入魂 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_sg02', name: 'S1897 雷鸣', cls: '霰弹枪', dmg: 12.8, rpm: 91, mag: 7, res: 42, reload: 2.68, spread: 6.05, ads: 0.77, recoil: 2.35, range: [5, 15.2], mob: 1.0, zoom: 1.15, auto: false, pellets: 9, unlock: 1, rarity: 'epic', desc: '霰弹枪 · 弹丸密集 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_sg03', name: 'S686 双子', cls: '霰弹枪', dmg: 14.7, rpm: 104, mag: 9, res: 54, reload: 2.86, spread: 6.6, ads: 0.82, recoil: 2.6, range: [5, 16.4], mob: 1.02, zoom: 1.15, auto: false, pellets: 10, unlock: 1, rarity: 'legend', desc: '霰弹枪 · 半自动连喷 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_sg04', name: 'DP-12 双管', cls: '霰弹枪', dmg: 14.4, rpm: 117, mag: 5, res: 30, reload: 3.04, spread: 7.15, ads: 0.72, recoil: 2.85, range: [5, 17.6], mob: 0.98, zoom: 1.15, auto: false, pellets: 8, unlock: 1, rarity: 'common', desc: '霰弹枪 · 大容量压制 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_sg05', name: 'Saiga-12 风暴', cls: '霰弹枪', dmg: 11.4, rpm: 130, mag: 9, res: 54, reload: 2.5, spread: 5.5, ads: 0.77, recoil: 2.1, range: [5, 14.0], mob: 1.0, zoom: 1.15, auto: true, pellets: 9, unlock: 1, rarity: 'rare', desc: '霰弹枪 · 近距离一发入魂 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_sg06', name: 'Origin-12 龙息', cls: '霰弹枪', dmg: 13.2, rpm: 143, mag: 9, res: 54, reload: 2.68, spread: 6.05, ads: 0.82, recoil: 2.35, range: [5, 15.2], mob: 1.02, zoom: 1.15, auto: false, pellets: 10, unlock: 1, rarity: 'epic', desc: '霰弹枪 · 弹丸密集 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_sg07', name: 'Striker 霰弹', cls: '霰弹枪', dmg: 15.1, rpm: 156, mag: 5, res: 30, reload: 2.86, spread: 6.6, ads: 0.72, recoil: 2.6, range: [5, 16.4], mob: 0.98, zoom: 1.15, auto: false, pellets: 8, unlock: 1, rarity: 'legend', desc: '霰弹枪 · 半自动连喷 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_sg08', name: 'M1014 铁壁', cls: '霰弹枪', dmg: 14.8, rpm: 169, mag: 7, res: 42, reload: 3.04, spread: 7.15, ads: 0.77, recoil: 2.85, range: [5, 17.6], mob: 1.0, zoom: 1.15, auto: false, pellets: 9, unlock: 1, rarity: 'common', desc: '霰弹枪 · 大容量压制 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_sg09', name: 'Neostead 2000 逆流', cls: '霰弹枪', dmg: 11.7, rpm: 87, mag: 9, res: 54, reload: 2.5, spread: 5.5, ads: 0.82, recoil: 2.1, range: [5, 14.0], mob: 1.02, zoom: 1.15, auto: true, pellets: 10, unlock: 1, rarity: 'rare', desc: '霰弹枪 · 近距离一发入魂 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_sg10', name: 'R-870 猎人', cls: '霰弹枪', dmg: 13.5, rpm: 100, mag: 7, res: 42, reload: 2.68, spread: 6.05, ads: 0.72, recoil: 2.35, range: [5, 15.2], mob: 0.98, zoom: 1.15, auto: false, pellets: 8, unlock: 1, rarity: 'epic', desc: '霰弹枪 · 弹丸密集 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_sg11', name: 'Vepr-12 荒原', cls: '霰弹枪', dmg: 15.5, rpm: 113, mag: 7, res: 42, reload: 2.86, spread: 6.6, ads: 0.77, recoil: 2.6, range: [5, 16.4], mob: 1.0, zoom: 1.15, auto: false, pellets: 9, unlock: 1, rarity: 'legend', desc: '霰弹枪 · 半自动连喷 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_sg12', name: 'CMMG 霰雳', cls: '霰弹枪', dmg: 15.1, rpm: 126, mag: 9, res: 54, reload: 3.04, spread: 7.15, ads: 0.82, recoil: 2.85, range: [5, 17.6], mob: 1.02, zoom: 1.15, auto: false, pellets: 10, unlock: 1, rarity: 'common', desc: '霰弹枪 · 大容量压制 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_sr01', name: 'AWM 极光', cls: '狙击枪', dmg: 92.0, rpm: 36, mag: 5, res: 25, reload: 2.75, spread: 0.95, ads: 0.02, recoil: 3.0, range: [130, 270], mob: 0.82, zoom: 3.8, auto: false, unlock: 1, rarity: 'rare', desc: '狙击枪 · 超远距一击制胜 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_sr02', name: 'M200 幽灵', cls: '狙击枪', dmg: 107.9, rpm: 39, mag: 7, res: 35, reload: 2.91, spread: 1.07, ads: 0.03, recoil: 3.28, range: [140, 284], mob: 0.86, zoom: 4.25, auto: false, unlock: 1, rarity: 'epic', desc: '狙击枪 · 高倍镜精准 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_sr03', name: 'AX50 天穹', cls: '狙击枪', dmg: 124.7, rpm: 42, mag: 9, res: 45, reload: 3.07, spread: 1.19, ads: 0.04, recoil: 3.56, range: [150, 298], mob: 0.9, zoom: 4.7, auto: false, unlock: 1, rarity: 'legend', desc: '狙击枪 · 轻量机动手感 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_sr04', name: 'CheyTac M700 寒霜', cls: '狙击枪', dmg: 123.4, rpm: 45, mag: 5, res: 25, reload: 3.23, spread: 1.31, ads: 0.02, recoil: 3.84, range: [130, 312], mob: 0.82, zoom: 3.8, auto: false, unlock: 1, rarity: 'common', desc: '狙击枪 · 重狙穿透压制 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_sr05', name: 'SV98 狼牙', cls: '狙击枪', dmg: 94.9, rpm: 48, mag: 7, res: 35, reload: 2.75, spread: 0.95, ads: 0.03, recoil: 3.0, range: [140, 270], mob: 0.86, zoom: 4.25, auto: false, unlock: 1, rarity: 'rare', desc: '狙击枪 · 超远距一击制胜 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_sr06', name: 'TAC-50 神罚', cls: '狙击枪', dmg: 110.9, rpm: 51, mag: 9, res: 45, reload: 2.91, spread: 1.07, ads: 0.04, recoil: 3.28, range: [150, 284], mob: 0.9, zoom: 4.7, auto: false, unlock: 1, rarity: 'epic', desc: '狙击枪 · 高倍镜精准 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_sr07', name: 'DSR-50 夜刃', cls: '狙击枪', dmg: 127.8, rpm: 54, mag: 5, res: 25, reload: 3.07, spread: 1.19, ads: 0.02, recoil: 3.56, range: [130, 298], mob: 0.82, zoom: 3.8, auto: false, unlock: 1, rarity: 'legend', desc: '狙击枪 · 轻量机动手感 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_sr08', name: 'SRS 疾风', cls: '狙击枪', dmg: 126.2, rpm: 57, mag: 7, res: 35, reload: 3.23, spread: 1.31, ads: 0.03, recoil: 3.84, range: [140, 312], mob: 0.86, zoom: 4.25, auto: false, unlock: 1, rarity: 'common', desc: '狙击枪 · 重狙穿透压制 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_sr09', name: 'L115A3 星陨', cls: '狙击枪', dmg: 97.8, rpm: 38, mag: 9, res: 45, reload: 2.75, spread: 0.95, ads: 0.04, recoil: 3.0, range: [150, 270], mob: 0.9, zoom: 4.7, auto: false, unlock: 1, rarity: 'rare', desc: '狙击枪 · 超远距一击制胜 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_sr10', name: 'M82A1 裁决', cls: '狙击枪', dmg: 113.9, rpm: 41, mag: 5, res: 25, reload: 2.91, spread: 1.07, ads: 0.02, recoil: 3.28, range: [130, 284], mob: 0.82, zoom: 3.8, auto: false, unlock: 1, rarity: 'epic', desc: '狙击枪 · 高倍镜精准 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_sr11', name: 'WA2000 魅影', cls: '狙击枪', dmg: 131.0, rpm: 44, mag: 7, res: 35, reload: 3.07, spread: 1.19, ads: 0.03, recoil: 3.56, range: [140, 298], mob: 0.86, zoom: 4.25, auto: false, unlock: 1, rarity: 'legend', desc: '狙击枪 · 轻量机动手感 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_sr12', name: 'CS/LR4 苍穹', cls: '狙击枪', dmg: 129.0, rpm: 47, mag: 9, res: 45, reload: 3.23, spread: 1.31, ads: 0.04, recoil: 3.84, range: [150, 312], mob: 0.9, zoom: 4.7, auto: false, unlock: 1, rarity: 'common', desc: '狙击枪 · 重狙穿透压制 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_dmr01', name: 'G28 游骑', cls: '射手步枪', dmg: 50.0, rpm: 235, mag: 10, res: 50, reload: 2.1, spread: 1.25, ads: 0.16, recoil: 1.7, range: [45, 92], mob: 0.91, zoom: 2.3, auto: false, unlock: 1, rarity: 'rare', desc: '射手步枪 · 中远距连点 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_dmr02', name: 'M110 猎鹰', cls: '射手步枪', dmg: 57.0, rpm: 252, mag: 14, res: 70, reload: 2.22, spread: 1.37, ads: 0.18, recoil: 1.9, range: [48, 97], mob: 0.94, zoom: 2.55, auto: false, unlock: 1, rarity: 'epic', desc: '射手步枪 · 稳定精确 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_dmr03', name: 'SVD 黑龙', cls: '射手步枪', dmg: 64.3, rpm: 269, mag: 18, res: 90, reload: 2.34, spread: 1.49, ads: 0.2, recoil: 2.1, range: [51, 102], mob: 0.96, zoom: 2.8, auto: false, unlock: 1, rarity: 'legend', desc: '射手步枪 · 高伤害半自动 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_dmr04', name: 'QBU-88 青锋', cls: '射手步枪', dmg: 62.4, rpm: 286, mag: 22, res: 110, reload: 2.46, spread: 1.61, ads: 0.16, recoil: 2.3, range: [45, 107], mob: 0.91, zoom: 2.3, auto: false, unlock: 1, rarity: 'common', desc: '射手步枪 · 快速跟枪 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_dmr05', name: 'SLR 疾火', cls: '射手步枪', dmg: 51.1, rpm: 303, mag: 10, res: 50, reload: 2.1, spread: 1.25, ads: 0.18, recoil: 1.7, range: [48, 92], mob: 0.94, zoom: 2.55, auto: false, unlock: 1, rarity: 'rare', desc: '射手步枪 · 中远距连点 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_dmr06', name: 'M14 EBR 战歌', cls: '射手步枪', dmg: 58.1, rpm: 320, mag: 14, res: 70, reload: 2.22, spread: 1.37, ads: 0.2, recoil: 1.9, range: [51, 97], mob: 0.96, zoom: 2.8, auto: false, unlock: 1, rarity: 'epic', desc: '射手步枪 · 稳定精确 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_dmr07', name: 'PSG-1 冷月', cls: '射手步枪', dmg: 65.5, rpm: 242, mag: 18, res: 90, reload: 2.34, spread: 1.49, ads: 0.16, recoil: 2.1, range: [45, 102], mob: 0.91, zoom: 2.3, auto: false, unlock: 1, rarity: 'legend', desc: '射手步枪 · 高伤害半自动 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_dmr08', name: 'HKG28 精准', cls: '射手步枪', dmg: 63.4, rpm: 259, mag: 22, res: 110, reload: 2.46, spread: 1.61, ads: 0.18, recoil: 2.3, range: [48, 107], mob: 0.94, zoom: 2.55, auto: false, unlock: 1, rarity: 'common', desc: '射手步枪 · 快速跟枪 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_dmr09', name: 'AR-10 熔岩', cls: '射手步枪', dmg: 52.2, rpm: 276, mag: 10, res: 50, reload: 2.1, spread: 1.25, ads: 0.2, recoil: 1.7, range: [51, 92], mob: 0.96, zoom: 2.8, auto: false, unlock: 1, rarity: 'rare', desc: '射手步枪 · 中远距连点 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_dmr10', name: 'SCAR-20 赤隼', cls: '射手步枪', dmg: 59.2, rpm: 293, mag: 14, res: 70, reload: 2.22, spread: 1.37, ads: 0.16, recoil: 1.9, range: [45, 97], mob: 0.91, zoom: 2.3, auto: false, unlock: 1, rarity: 'epic', desc: '射手步枪 · 稳定精确 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_dmr11', name: 'VSS 暗语', cls: '射手步枪', dmg: 66.7, rpm: 310, mag: 18, res: 90, reload: 2.34, spread: 1.49, ads: 0.18, recoil: 2.1, range: [48, 102], mob: 0.94, zoom: 2.55, auto: false, unlock: 1, rarity: 'legend', desc: '射手步枪 · 高伤害半自动 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_dmr12', name: 'TCR 追光', cls: '射手步枪', dmg: 64.5, rpm: 327, mag: 22, res: 110, reload: 2.46, spread: 1.61, ads: 0.2, recoil: 2.3, range: [51, 107], mob: 0.96, zoom: 2.8, auto: false, unlock: 1, rarity: 'common', desc: '射手步枪 · 快速跟枪 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_lmg01', name: 'PKM 熊魂', cls: '轻机枪', dmg: 24.0, rpm: 590, mag: 80, res: 160, reload: 4.0, spread: 2.35, ads: 0.46, recoil: 1.15, range: [22, 52], mob: 0.8, zoom: 1.28, auto: true, unlock: 1, rarity: 'rare', desc: '轻机枪 · 弹链持续火力 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_lmg02', name: 'MG3 风暴', cls: '轻机枪', dmg: 27.5, rpm: 619, mag: 100, res: 200, reload: 4.22, spread: 2.53, ads: 0.49, recoil: 1.31, range: [24, 55], mob: 0.83, zoom: 1.33, auto: true, unlock: 1, rarity: 'epic', desc: '轻机枪 · 中远距压制 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_lmg03', name: 'RPK-16 铁流', cls: '轻机枪', dmg: 31.2, rpm: 648, mag: 120, res: 240, reload: 4.44, spread: 2.71, ads: 0.52, recoil: 1.47, range: [26, 58], mob: 0.85, zoom: 1.38, auto: true, unlock: 1, rarity: 'legend', desc: '轻机枪 · 大弹匣扫射 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_lmg04', name: 'M240B 熔炉', cls: '轻机枪', dmg: 30.3, rpm: 677, mag: 140, res: 280, reload: 4.66, spread: 2.89, ads: 0.46, recoil: 1.63, range: [22, 61], mob: 0.8, zoom: 1.28, auto: true, unlock: 1, rarity: 'common', desc: '轻机枪 · 架点防守 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_lmg05', name: 'QJY-88 山岳', cls: '轻机枪', dmg: 24.9, rpm: 706, mag: 80, res: 160, reload: 4.0, spread: 2.35, ads: 0.49, recoil: 1.15, range: [24, 52], mob: 0.83, zoom: 1.33, auto: true, unlock: 1, rarity: 'rare', desc: '轻机枪 · 弹链持续火力 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_lmg06', name: 'LSAT 先驱', cls: '轻机枪', dmg: 28.4, rpm: 735, mag: 100, res: 200, reload: 4.22, spread: 2.53, ads: 0.52, recoil: 1.31, range: [26, 55], mob: 0.85, zoom: 1.38, auto: true, unlock: 1, rarity: 'epic', desc: '轻机枪 · 中远距压制 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_lmg07', name: 'KAC 狂怒', cls: '轻机枪', dmg: 32.1, rpm: 764, mag: 120, res: 240, reload: 4.44, spread: 2.71, ads: 0.46, recoil: 1.47, range: [22, 58], mob: 0.8, zoom: 1.28, auto: true, unlock: 1, rarity: 'legend', desc: '轻机枪 · 大弹匣扫射 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_lmg08', name: 'Ultimax 百夫长', cls: '轻机枪', dmg: 31.2, rpm: 793, mag: 140, res: 280, reload: 4.66, spread: 2.89, ads: 0.49, recoil: 1.63, range: [24, 61], mob: 0.83, zoom: 1.33, auto: true, unlock: 1, rarity: 'common', desc: '轻机枪 · 架点防守 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_lmg09', name: 'Mk48 暴君', cls: '轻机枪', dmg: 25.8, rpm: 822, mag: 80, res: 160, reload: 4.0, spread: 2.35, ads: 0.52, recoil: 1.15, range: [26, 52], mob: 0.85, zoom: 1.38, auto: true, unlock: 1, rarity: 'rare', desc: '轻机枪 · 弹链持续火力 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_lmg10', name: 'DP-28 圆盘', cls: '轻机枪', dmg: 29.4, rpm: 851, mag: 100, res: 200, reload: 4.22, spread: 2.53, ads: 0.46, recoil: 1.31, range: [22, 55], mob: 0.8, zoom: 1.28, auto: true, unlock: 1, rarity: 'epic', desc: '轻机枪 · 中远距压制 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_lmg11', name: 'MG42 锯条', cls: '轻机枪', dmg: 33.1, rpm: 610, mag: 120, res: 240, reload: 4.44, spread: 2.71, ads: 0.49, recoil: 1.47, range: [24, 58], mob: 0.83, zoom: 1.33, auto: true, unlock: 1, rarity: 'legend', desc: '轻机枪 · 大弹匣扫射 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_lmg12', name: 'Negev 火神', cls: '轻机枪', dmg: 32.1, rpm: 639, mag: 140, res: 280, reload: 4.66, spread: 2.89, ads: 0.52, recoil: 1.63, range: [26, 61], mob: 0.85, zoom: 1.38, auto: true, unlock: 1, rarity: 'common', desc: '轻机枪 · 架点防守 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_rl01', name: 'RPG-30 雷霆', cls: '火箭筒', dmg: 145.0, rpm: 23, mag: 1, res: 4, reload: 2.55, spread: 1.25, ads: 0.58, recoil: 2.7, range: [28, 108], mob: 0.84, zoom: 1.45, auto: false, rocket: true, blast: 5.8, blastDmg: 145.0, unlock: 1, rarity: 'rare', desc: '火箭筒 · 范围爆炸 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_rl02', name: 'RPG-26 烈风', cls: '火箭筒', dmg: 167.5, rpm: 26, mag: 1, res: 5, reload: 2.73, spread: 1.43, ads: 0.61, recoil: 2.95, range: [30, 115], mob: 0.86, zoom: 1.53, auto: false, rocket: true, blast: 6.25, blastDmg: 167.5, unlock: 1, rarity: 'epic', desc: '火箭筒 · 反装甲重击 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_rl03', name: 'RPG-29 怒吼', cls: '火箭筒', dmg: 191.4, rpm: 29, mag: 1, res: 6, reload: 2.91, spread: 1.61, ads: 0.64, recoil: 3.2, range: [32, 122], mob: 0.89, zoom: 1.61, auto: false, rocket: true, blast: 6.7, blastDmg: 191.4, unlock: 1, rarity: 'legend', desc: '火箭筒 · 高爆溅射 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_rl04', name: 'SMAW 重锤', cls: '火箭筒', dmg: 187.5, rpm: 32, mag: 1, res: 4, reload: 3.09, spread: 1.79, ads: 0.58, recoil: 3.45, range: [28, 129], mob: 0.84, zoom: 1.45, auto: false, rocket: true, blast: 7.15, blastDmg: 187.5, unlock: 1, rarity: 'common', desc: '火箭筒 · 追踪锁定 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_rl05', name: 'Stinger 毒刺', cls: '火箭筒', dmg: 149.4, rpm: 35, mag: 4, res: 8, reload: 2.55, spread: 1.25, ads: 0.61, recoil: 2.7, range: [30, 108], mob: 0.86, zoom: 1.53, auto: false, rocket: true, blast: 5.8, blastDmg: 149.4, unlock: 1, rarity: 'rare', desc: '火箭筒 · 范围爆炸 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_rl06', name: 'NLAW 破晓', cls: '火箭筒', dmg: 172.1, rpm: 38, mag: 1, res: 6, reload: 2.73, spread: 1.43, ads: 0.64, recoil: 2.95, range: [32, 115], mob: 0.89, zoom: 1.61, auto: false, rocket: true, blast: 6.25, blastDmg: 172.1, homing: true, unlock: 1, rarity: 'epic', desc: '火箭筒 · 反装甲重击 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_rl07', name: 'Panzerfaust 3 铁拳', cls: '火箭筒', dmg: 196.1, rpm: 41, mag: 1, res: 4, reload: 2.91, spread: 1.61, ads: 0.58, recoil: 3.2, range: [28, 122], mob: 0.84, zoom: 1.45, auto: false, rocket: true, blast: 6.7, blastDmg: 196.1, unlock: 1, rarity: 'legend', desc: '火箭筒 · 高爆溅射 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_rl08', name: 'Carl Gustaf M4 北欧', cls: '火箭筒', dmg: 191.7, rpm: 24, mag: 1, res: 5, reload: 3.09, spread: 1.79, ads: 0.61, recoil: 3.45, range: [30, 129], mob: 0.86, zoom: 1.53, auto: false, rocket: true, blast: 7.15, blastDmg: 191.7, unlock: 1, rarity: 'common', desc: '火箭筒 · 追踪锁定 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_rl09', name: 'Hornet 蜂群', cls: '火箭筒', dmg: 153.7, rpm: 27, mag: 1, res: 6, reload: 2.55, spread: 1.25, ads: 0.64, recoil: 2.7, range: [32, 108], mob: 0.89, zoom: 1.61, auto: false, rocket: true, blast: 5.8, blastDmg: 153.7, unlock: 1, rarity: 'rare', desc: '火箭筒 · 范围爆炸 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_rl10', name: 'M72 LAW 轻矛', cls: '火箭筒', dmg: 176.6, rpm: 30, mag: 4, res: 8, reload: 2.73, spread: 1.43, ads: 0.58, recoil: 2.95, range: [28, 115], mob: 0.84, zoom: 1.45, auto: false, rocket: true, blast: 6.25, blastDmg: 176.6, unlock: 1, rarity: 'epic', desc: '火箭筒 · 反装甲重击 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_rl11', name: 'IGLA 天盾', cls: '火箭筒', dmg: 200.8, rpm: 33, mag: 1, res: 5, reload: 2.91, spread: 1.61, ads: 0.61, recoil: 3.2, range: [30, 122], mob: 0.86, zoom: 1.53, auto: false, rocket: true, blast: 6.7, blastDmg: 200.8, unlock: 1, rarity: 'legend', desc: '火箭筒 · 高爆溅射 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_rl12', name: 'Firefly 萤火', cls: '火箭筒', dmg: 195.9, rpm: 36, mag: 1, res: 6, reload: 3.09, spread: 1.79, ads: 0.64, recoil: 3.45, range: [32, 129], mob: 0.89, zoom: 1.61, auto: false, rocket: true, blast: 7.15, blastDmg: 195.9, homing: true, unlock: 1, rarity: 'common', desc: '火箭筒 · 追踪锁定 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_pistol01', name: 'P10-C 暗影', cls: '手枪', dmg: 25.0, rpm: 230, mag: 7, res: 21, reload: 1.5, spread: 1.55, ads: 0.48, recoil: 0.8, range: [13, 28], mob: 1.08, zoom: 1.05, auto: false, unlock: 1, rarity: 'rare', desc: '手枪 · 副武器快速补枪 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_pistol02', name: 'Glock 19X 沙暴', cls: '手枪', dmg: 35.4, rpm: 277, mag: 11, res: 33, reload: 1.64, spread: 1.69, ads: 0.51, recoil: 1.1, range: [15, 32], mob: 1.11, zoom: 1.08, auto: false, unlock: 1, rarity: 'epic', desc: '手枪 · 高机动 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_pistol03', name: 'SIG M17 制式', cls: '手枪', dmg: 46.4, rpm: 324, mag: 15, res: 45, reload: 1.78, spread: 1.83, ads: 0.54, recoil: 1.4, range: [17, 36], mob: 1.14, zoom: 1.05, auto: false, unlock: 1, rarity: 'legend', desc: '手枪 · 大口径止动 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_pistol04', name: 'Beretta 92X 银星', cls: '手枪', dmg: 50.4, rpm: 371, mag: 19, res: 57, reload: 1.92, spread: 1.97, ads: 0.48, recoil: 1.7, range: [13, 28], mob: 1.08, zoom: 1.08, auto: true, unlock: 1, rarity: 'common', desc: '手枪 · 连发爆发 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_pistol05', name: 'USP-S 寂静', cls: '手枪', dmg: 29.0, rpm: 418, mag: 7, res: 21, reload: 1.5, spread: 1.55, ads: 0.51, recoil: 0.8, range: [15, 32], mob: 1.11, zoom: 1.05, auto: false, unlock: 1, rarity: 'rare', desc: '手枪 · 副武器快速补枪 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_pistol06', name: 'Colt 1911 黑曜', cls: '手枪', dmg: 39.5, rpm: 465, mag: 11, res: 33, reload: 1.64, spread: 1.69, ads: 0.54, recoil: 1.1, range: [17, 36], mob: 1.14, zoom: 1.08, auto: false, unlock: 1, rarity: 'epic', desc: '手枪 · 高机动 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_pistol07', name: 'Rex-45 猛犸', cls: '手枪', dmg: 50.8, rpm: 512, mag: 15, res: 45, reload: 1.78, spread: 1.83, ads: 0.48, recoil: 1.4, range: [13, 28], mob: 1.08, zoom: 1.05, auto: false, unlock: 1, rarity: 'legend', desc: '手枪 · 大口径止动 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_pistol08', name: 'QSW-06 夜雨', cls: '手枪', dmg: 54.3, rpm: 559, mag: 19, res: 57, reload: 1.92, spread: 1.97, ads: 0.51, recoil: 1.7, range: [15, 32], mob: 1.11, zoom: 1.08, auto: true, unlock: 1, rarity: 'common', desc: '手枪 · 连发爆发 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_melee01', name: '双刃战刀', cls: '近战', dmg: 108.0, rpm: 88, mag: 1, res: 0, reload: 0, spread: 0, ads: 1, recoil: 0.4, range: [0, 2.4], mob: 1.14, zoom: 1, auto: false, melee: true, model: 'machete', unlock: 1, rarity: 'rare', desc: '近战 · 无声快速处决 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_melee02', name: '赛博太刀', cls: '近战', dmg: 121.0, rpm: 95, mag: 1, res: 0, reload: 0, spread: 0, ads: 1, recoil: 0.52, range: [0, 2.58], mob: 1.18, zoom: 1, auto: false, melee: true, model: 'katana', unlock: 1, rarity: 'epic', desc: '近战 · 超长挥砍距离 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_melee03', name: '破岩战斧', cls: '近战', dmg: 135.0, rpm: 102, mag: 1, res: 0, reload: 0, spread: 0, ads: 1, recoil: 0.64, range: [0, 2.76], mob: 1.22, zoom: 1, auto: false, melee: true, model: 'axe', unlock: 1, rarity: 'legend', desc: '近战 · 重击破甲 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_melee04', name: '雷神战锤', cls: '近战', dmg: 148.0, rpm: 109, mag: 1, res: 0, reload: 0, spread: 0, ads: 1, recoil: 0.76, range: [0, 2.94], mob: 1.14, zoom: 1, auto: false, melee: true, model: 'hammer', unlock: 1, rarity: 'common', desc: '近战 · 轻巧高移速 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_melee05', name: '暗影镰刃', cls: '近战', dmg: 114.0, rpm: 116, mag: 1, res: 0, reload: 0, spread: 0, ads: 1, recoil: 0.4, range: [0, 2.4], mob: 1.18, zoom: 1, auto: false, melee: true, model: 'scythe', unlock: 1, rarity: 'rare', desc: '近战 · 无声快速处决 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_melee06', name: '电锯战刃', cls: '近战', dmg: 127.0, rpm: 123, mag: 1, res: 0, reload: 0, spread: 0, ads: 1, recoil: 0.52, range: [0, 2.58], mob: 1.22, zoom: 1, auto: false, melee: true, model: 'chainsaw', unlock: 1, rarity: 'epic', desc: '近战 · 超长挥砍距离 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_melee07', name: '执法拐棍', cls: '近战', dmg: 141.0, rpm: 130, mag: 1, res: 0, reload: 0, spread: 0, ads: 1, recoil: 0.64, range: [0, 2.76], mob: 1.14, zoom: 1, auto: false, melee: true, model: 'tonfa', unlock: 1, rarity: 'legend', desc: '近战 · 重击破甲 · 第 31 批全系扩展武器，全模式均可使用。' },
  { id: 'w31_melee08', name: '工兵神铲', cls: '近战', dmg: 154.0, rpm: 137, mag: 1, res: 0, reload: 0, spread: 0, ads: 1, recoil: 0.76, range: [0, 2.94], mob: 1.18, zoom: 1, auto: false, melee: true, model: 'shovel', unlock: 1, rarity: 'common', desc: '近战 · 轻巧高移速 · 第 31 批全系扩展武器，全模式均可使用。' }
);

/* ---------- 第 59 批：9 大枪系各 50 把（共 450 把；玩家可通过军衔/一键解锁使用，人机随机池自动包含） ---------- */
(function () {
  const RAR = ['common', 'rare', 'epic', 'legend'];
  const DEF = {
    '突击步枪': { code: 'ar', bases: ['HK416', 'AUG A3', 'FAMAS', 'L85A2', 'AN-94', 'AEK-971', 'Beryl M762', 'CZ 805', 'VHS-2', 'SIG MCX'], vars: ['风暴', '烈焰', '夜枭', '雷霆', '幽灵'],
      dmg: 27, rpm: 730, mag: 30, res: 120, reload: 2.1, spread: 1.7, ads: 0.32, recoil: 1.2, rng: [24, 50], mob: 1.0, zoom: 1.35, auto: true, desc: '全自动突击步枪 · 均衡火力压制的战场主力。' },
    '冲锋枪': { code: 'smg', bases: ['MP7', 'MPX', 'UMP45', 'Kriss S10', 'PP-19 Vityaz', 'Bizon-2', 'Scorpion EVO', 'MAC-10', 'Sten Mk5', 'Type 79'], vars: ['疾影', '狂潮', '惊雷', '游隼', '夜雨'],
      dmg: 20, rpm: 900, mag: 30, res: 150, reload: 1.75, spread: 2.0, ads: 0.48, recoil: 0.72, rng: [12, 29], mob: 1.1, zoom: 1.2, auto: true, desc: '高机动冲锋枪 · 贴身缠斗与快速转点利器。' },
    '霰弹枪': { code: 'sg', bases: ['M1014', 'SPAS-12', 'Saiga-12', 'Striker 12', 'DAO-12', 'NS2000', 'M590A1', 'CZ 612', 'Origin-12', 'Jackhammer'], vars: ['近卫', '轰雷', '破门', '赤潮', '钢牙'],
      dmg: 13, rpm: 100, mag: 7, res: 36, reload: 2.7, spread: 6.2, ads: 0.8, recoil: 2.4, rng: [5, 16], mob: 1.02, zoom: 1.15, auto: false, pellets: 8, desc: '多弹丸霰弹枪 · 室内近战一击定胜负。' },
    '狙击枪': { code: 'sr', bases: ['M82A1', 'CheyTac M200', 'AS50', 'L115A3', 'TAC-50', 'SV-98', 'Mosin-Nagant', 'Kar98k', 'DSR-50', 'AWM-L'], vars: ['寂灭', '鹰眼', '断空', '霜降', '长夜'],
      dmg: 108, rpm: 46, mag: 5, res: 25, reload: 3.1, spread: 1.2, ads: 0.035, recoil: 3.5, rng: [130, 280], mob: 0.86, zoom: 4.2, auto: false, desc: '单发栓动/重型狙击枪 · 远距离一枪制敌。' },
    '射手步枪': { code: 'dmr', bases: ['G28', 'M110 SASS', 'SVD', 'VSS Vintorez', 'SKS', 'M1A', 'QBU-88', 'RSASS', 'PSG1', 'SCAR-20'], vars: ['精准', '猎手', '疾风', '重影', '星落'],
      dmg: 56, rpm: 260, mag: 15, res: 70, reload: 2.35, spread: 1.45, ads: 0.18, recoil: 1.95, rng: [46, 96], mob: 0.94, zoom: 2.4, auto: false, desc: '半自动精确射手步枪 · 中远距离稳定点射。' },
    '轻机枪': { code: 'lmg', bases: ['PKM', 'RPK-74', 'QJY-88', 'MG42', 'Ultimax 100', 'AUG HBAR', 'Stoner 63', 'Bren Mk2', 'LSAT', 'KAC LAMG'], vars: ['镇暴', '铁幕', '狂焰', '壁垒', '怒涛'],
      dmg: 27, rpm: 700, mag: 80, res: 180, reload: 4.4, spread: 2.6, ads: 0.52, recoil: 1.35, rng: [23, 56], mob: 0.83, zoom: 1.3, auto: true, desc: '大弹链轻机枪 · 架点持续输出与火力封锁。' },
    '火箭筒': { code: 'rl', bases: ['RPG-26', 'RPG-29', 'RPG-30', 'SMAW', 'Mk153 SMAW', '9K38 Igla', '9M133 Kornet', 'MILAN', 'FGM-148', 'RPG-75'], vars: ['破城', '天罚', '熔核', '裂地', '龙息'],
      dmg: 165, rpm: 30, mag: 1, res: 5, reload: 2.95, spread: 1.5, ads: 0.62, recoil: 3.0, rng: [28, 120], mob: 0.88, zoom: 1.55, auto: false, rocket: true, blast: 6.6, desc: '便携火箭筒 · 范围爆炸反装甲与清点。' },
    '手枪': { code: 'pistol', bases: ['M9A3', 'Glock 17', 'USP Match', 'Desert Eagle L5', 'P226 Mk25', 'CZ P10', 'PPQ M2', 'M1911A1', 'Ruger SR9', 'FNX-45'], vars: ['速拔', '重击', '暗刃', '银翼', '烈火'],
      dmg: 29, rpm: 400, mag: 15, res: 62, reload: 1.6, spread: 1.8, ads: 0.52, recoil: 1.0, rng: [14, 32], mob: 1.12, zoom: 1.06, auto: false, desc: '副武器手枪 · 主武器空窗期的快速补枪。' },
    '近战': { code: 'melee', bases: ['战术短刀', '军用砍刀', '居合太刀', '破阵战斧', '玄铁战锤', '弯月镰刀', '链锯刃', '防暴拐棍', '工兵铲', '钉头锤'], vars: ['·赤焰', '·寒霜', '·雷光', '·暗影', '·星辉'],
      ens: ['Tactical Knife', 'Combat Machete', 'Iai Katana', 'Breaker Axe', 'Iron Hammer', 'Crescent Scythe', 'Chain Blade', 'Riot Tonfa', 'Engineer Shovel', 'Spiked Mace'], varsEn: ['Crimson', 'Frost', 'Thunder', 'Shadow', 'Starlight'],
      dmg: 112, rpm: 96, mag: 1, res: 0, reload: 0, spread: 0, ads: 1, recoil: 0.5, rng: [0, 2.45], mob: 1.18, zoom: 1, auto: false, melee: true, desc: '近战冷兵器 · 无声近身与高机动突进。' }
  };
  const MODELS = ['knife', 'machete', 'katana', 'axe', 'hammer', 'kukri', 'scythe', 'chainsaw', 'tonfa', 'shovel', 'mace'];
  const r1 = v => Math.round(v * 10) / 10;
  Object.keys(DEF).forEach(cls => {
    const d = DEF[cls]; let n = 0;
    for (let b = 0; b < 10; b++) for (let v = 0; v < 5; v++) {
      n++; const i = n - 1;
      const w1 = (((i * 7) % 11) / 10 - 0.5), w2 = (((i * 5 + 3) % 9) / 8 - 0.5), w3 = (((i * 3 + 1) % 7) / 6);
      const id = 'w59_' + d.code + String(n).padStart(2, '0');
      const o = {
        id, name: d.bases[b] + ' ' + d.vars[v], cls, _base: d.bases[b],
        dmg: Math.max(1, r1(d.dmg * (1 + w1 * 0.16))), rpm: Math.round(d.rpm * (1 + w2 * 0.14)), mag: d.mag, res: d.res,
        reload: r1(Math.max(0.6, d.reload * (1 - w2 * 0.08))), spread: Math.max(0.2, r1(d.spread * (1 + w1 * 0.14))),
        ads: Math.max(0.02, Math.round(d.ads * (1 + w2 * 0.1) * 100) / 100), recoil: Math.max(0.2, Math.round(d.recoil * (1 - w1 * 0.15) * 100) / 100),
        range: [Math.round(d.rng[0] * (1 + w2 * 0.06)), Math.round(d.rng[1] * (1 + w1 * 0.06))], mob: Math.round(d.mob * (1 + w2 * 0.05) * 100) / 100,
        zoom: d.zoom, auto: d.auto, unlock: 1, rarity: RAR[i % RAR.length], desc: d.desc
      };
      if (d.pellets) { o.pellets = 6 + (i % 4); o.dmg = r1(d.dmg * (1 + w1 * 0.12) * (8 / o.pellets)); }
      if (d.rocket) { o.rocket = true; o.blast = Math.round((d.blast + w3 * 0.9) * 10) / 10; o.blastDmg = o.dmg; o.homing = (i % 10 === 9); if (o.homing) o.rpm = Math.max(20, o.rpm - 4); }
      if (d.melee) { o.melee = true; o.model = MODELS[(i + Math.floor(i / 11)) % MODELS.length]; o.range = [0, 2.3 + (i % 5) * 0.12]; o.range[1] = Math.round(o.range[1] * 100) / 100; o.en = d.ens[b] + ' ' + d.varsEn[v]; o.name = o.name + ' / ' + o.en; }
      if (w3 > 0.82) { const bonus = r1(o.dmg * 0.12); o.dmg = r1(o.dmg + bonus); if (o.rocket) o.blastDmg = o.dmg; }
      WEAPONS.push(o);
    }
  });
})();

/* ============ 第 62 批：同名武器去重 —— 同一基础型号最多保留 2 把（保留原厂与第 31 批优先，其余移除） ============ */
(function () {
  // 同一枪族/型号的常见写法归一（仅归一确属同一型号的写法，不跨型号合并）
  const ALIAS = {
    'M110 SASS': 'M110', 'VSS VINTOREZ': 'VSS', 'AWM-L': 'AWM', 'PSG1': 'PSG-1', 'SV98': 'SV-98',
    'CZ805': 'CZ 805', 'MK153 SMAW': 'SMAW', 'ULTIMAX': 'ULTIMAX 100', 'STRIKER': 'STRIKER 12',
    '起源-12': 'ORIGIN-12', '赛加-12': 'SAIGA-12', '打击者 12': 'STRIKER 12',
    '格洛克': 'GLOCK', 'GLOCK 17': 'GLOCK', 'GLOCK 19X': 'GLOCK',
    '沙漠之鹰': 'DESERT EAGLE', 'DESERT EAGLE L5': 'DESERT EAGLE',
    'P226 MK25': 'P226', 'M1911A1': 'M1911', 'USP MATCH': 'USP', 'USP-S': 'USP'
  };
  const norm = s => { let k = String(s || '').toUpperCase().replace(/·/g, ' ').replace(/\s+/g, ' ').trim(); return ALIAS[k] || k; };
  const baseOf = w => {
    if (w._base) return norm(w._base);
    let n = String(w.name || '');
    if (n.indexOf(' / ') >= 0) n = n.split(' / ')[0].trim();
    if (w.id.indexOf('w31_') === 0) {
      if (!w.melee) { const li = n.lastIndexOf(' '); if (li > 0) n = n.slice(0, li); }
      return norm(n);
    }
    // 原始武器：去掉末尾中文描述词，保留型号本体（如「HK416 制式步枪」→「HK416」「P226 战术手枪」→「P226」）
    const toks = n.split(/\s+/);
    if (toks.length >= 2 && /^[\u4e00-\u9fa5·]+$/.test(toks[toks.length - 1]) && /[A-Za-z0-9]/.test(n)) toks.pop();
    return norm(toks.join(' '));
  };
  const used = {};
  const kept = [];
  WEAPONS.forEach(w => {
    const k = baseOf(w);
    used[k] = (used[k] || 0) + 1;
    if (used[k] <= 2) kept.push(w);
  });
  WEAPONS.length = 0;
  kept.forEach(w => WEAPONS.push(w));
})();

const WMAP = {};
WEAPONS.forEach(w => WMAP[w.id] = w);
G.WEAPONS = WEAPONS; G.WMAP = WMAP;
/* ============ 第 60 批：全武器中英文名 / 独立手感 / 人机手感偏好 / 音频唯一化 ============ */
(function () {
  const WMAP2 = {};
  const EXACT = {
    '乌兹': 'Uzi', '巴雷特': 'Barrett', '沙漠之鹰': 'Desert Eagle', '格洛克': 'Glock', '战术匕首': 'Tactical Knife',
    '卡尔·古斯塔夫': 'Carl Gustaf', '标枪制导火箭': 'Javelin', '蟒蛇左轮': 'Python Revolver', '赛加-12 自动霰弹': 'Saiga-12 Auto Shotgun',
    '打击者 12 弹鼓': 'Striker 12 Drum', '双管猎枪': 'Double-Barrel Shotgun', '判官霰弹手枪': 'Judge Shotgun Pistol', '起源-12 自动霰弹': 'Origin-12 Auto Shotgun',
    '斯通纳 63': 'Stoner 63', '铁拳反坦克火箭': 'Panzerfaust', '超级巴祖卡': 'Super Bazooka', '坦克杀手': 'Tankbuster', '地狱火连发': 'Hellfire Burst',
    '开山砍刀': 'Machete', '武士长刀': 'Katana', '战术战斧': 'Tactical Axe', '重装战锤': 'Heavy Hammer', '尼泊尔弯刀': 'Kukri', '死神镰刀': 'Reaper Scythe',
    '链锯剑': 'Chainsword', '警用拐棍': 'Riot Tonfa', '工兵军铲': 'Engineer Shovel', '破甲钉锤': 'Armor Mace',
    '双刃战刀': 'Dual-Blade Sword', '赛博太刀': 'Cyber Katana', '破岩战斧': 'Rock Breaker Axe', '雷神战锤': 'Thunder Hammer', '暗影镰刃': 'Shadow Scythe',
    '电锯战刃': 'Chainsaw Blade', '执法拐棍': 'Enforcer Tonfa', '工兵神铲': 'Engineer Shovel'
  };
  const DICT = {
    '风暴': 'Storm', '烈焰': 'Blaze', '夜枭': 'Owl', '雷霆': 'Thunder', '幽灵': 'Ghost', '疾影': 'Rapid', '狂潮': 'Surge', '惊雷': 'Thunderclap', '游隼': 'Falcon', '夜雨': 'Nightrain',
    '近卫': 'Guard', '轰雷': 'Roar', '破门': 'Breacher', '赤潮': 'Redtide', '钢牙': 'Fang', '寂灭': 'Silence', '鹰眼': 'Hawkeye', '断空': 'Rift', '霜降': 'Frostfall', '长夜': 'Longnight',
    '精准': 'Precision', '猎手': 'Hunter', '疾风': 'Gale', '重影': 'Shade', '星落': 'Starfall', '镇暴': 'Riot', '铁幕': 'Ironwall', '狂焰': 'Blaze', '壁垒': 'Bulwark', '怒涛': 'Rage',
    '破城': 'Siege', '天罚': 'Judgement', '熔核': 'Core', '裂地': 'Quake', '龙息': 'Dragonbreath', '速拔': 'Quickdraw', '重击': 'Impact', '暗刃': 'Darkblade', '银翼': 'Silverwing', '烈火': 'Flame',
    '制式': 'Standard', '步枪': 'Rifle', '冲锋枪': 'SMG', '手枪': 'Pistol', '霰弹': 'Shotgun', '狙击枪': 'Sniper', '轻机枪': 'LMG', '通用机枪': 'GPMG', '泵动霰弹': 'Pump Shotgun',
    '自动霰弹': 'Auto Shotgun', '左轮': 'Revolver', '经典手枪': 'Classic Pistol', '战术手枪': 'Tactical Pistol', '穿透手枪': 'Penetrator', '精准手枪': 'Precision Pistol',
    '精准步枪': 'Precision Rifle', '精准狙击': 'Precision Sniper', '精确射手': 'Marksman', '精确步枪': 'DMR', '精确型': 'Precision', '轻狙': 'Light Sniper', '重型狙击': 'Heavy Sniper',
    '重型霰弹': 'Heavy Shotgun', '重型射手': 'Heavy Marksman', '战术霰弹': 'Tactical Shotgun', '战术大狙': 'Tactical Sniper', '微声步枪': 'Suppressed Rifle', '微声射手': 'Suppressed Marksman',
    '无托步枪': 'Bullpup Rifle', '无托重狙': 'Bullpup Sniper', '反器材炮': 'Anti-Materiel', '反装甲': 'Anti-Armor', '反装甲火箭': 'Anti-Armor Rocket', '火箭筒': 'Launcher',
    '四联火箭': 'Quad Rocket', '多用途火箭': 'Multi-Role Rocket', '双管': 'Double-Barrel', '双管猎枪': 'Double-Barrel Shotgun', '双发点射': 'Burst', '连发': 'Full Auto', '全自动': 'Automatic',
    '半自动射手': 'Semi-Auto DMR', '现代': 'Modern', '现代化': 'Modern', '先进': 'Advanced', '卡宾冲锋枪': 'Carbine SMG', '微型冲锋枪': 'Micro SMG', '个人防卫武器': 'PDW',
    '制式冲锋枪': 'Standard SMG', '制式步枪': 'Standard Rifle', '班用机枪': 'Squad MG', '弹链机枪': 'Belt-Fed LMG', '弹鼓': 'Drum', '转管机枪': 'Rotary MG', '远程狙击': 'Long-Range Sniper',
    '战术': 'Tactical', '重型': 'Heavy', '重装': 'Heavy', '轻型': 'Light', '轻量': 'Lightweight', '轻矛': 'Light Spear', '泵动': 'Pump', '突击步枪': 'Assault Rifle', '射手步枪': 'Marksman Rifle',
    '精确狙击': 'Precision Sniper', '精确射击': 'Precision', '生存': 'Survival', '沙漠': 'Desert', '绿色': 'Green', '紫色': 'Violet', '黄金': 'Golden', '黑曜': 'Obsidian', '星火': 'Spark',
    '赤隼': 'Red Falcon', '极光': 'Aurora', '冷月': 'Cold Moon', '暗影': 'Shadow', '夜刃': 'Nightblade', '战狼': 'Warwolf', '狼牙': 'Fang', '猎隼': 'Kestrel', '猎鹰': 'Falcon', '猛犸': 'Mammoth',
    '毒刺': 'Stinger', '毒蜂': 'Wasp', '蜂刺': 'Sting', '蜂群': 'Swarm', '蜂鸟': 'Hummingbird', '火神': 'Vulcan', '雷神': 'Thor', '旋风': 'Cyclone', '狂怒': 'Fury',
    '暴君': 'Tyrant', '破晓': 'Dawn', '裁决': 'Verdict', '天盾': 'Skyshield', '天穹': 'Skyvault', '苍穹': 'Firmament', '山岳': 'Mountain', '铁壁': 'Ironwall', '铁流': 'Ironflow', '铁拳': 'Ironfist',
    '游侠': 'Ranger', '游骑': 'Dragoon', '猎人': 'Hunter', '幻影': 'Phantom', '魅影': 'Phantom', '黑龙': 'Black Dragon', '白虎': 'White Tiger', '雪豹': 'Snow Leopard',
    '银狐': 'Silverfox', '银星': 'Silverstar', '暗语': 'Darkwhisper', '掠影': 'Shade', '追光': 'Lightchaser', '逆流': 'Backflow', '灵动': 'Agile', '战歌': 'Warsong', '自由': 'Freedom',
    '不屈': 'Unyielding', '极地': 'Polar', '远征': 'Expedition', '铁血': 'Ironblood', '青锋': 'Azureblade', '赤霄': 'Redsky', '夜莺': 'Nightingale',
    '沙暴': 'Sandstorm', '寒霜': 'Frost', '雷鸣': 'Thunder', '寂静': 'Silence', '湮灭': 'Annihilation', '终焉': 'Finale', '起源': 'Origin', '先驱': 'Harbinger', '先锋': 'Vanguard',
    '维京': 'Viking', '百夫长': 'Centurion', '吸血鬼': 'Vampire', '雷明顿': 'Remington', '贝雷塔': 'Beretta', '贝内利': 'Benelli', '赛加': 'Saiga', '斯通纳': 'Stoner', '汤姆逊': 'Thompson',
    '维克托': 'Vector', '维列斯克': 'Vityaz', '加利尔': 'Galil', '塔沃尔': 'Tavor', '德拉贡诺夫': 'Dragunov', '蝎式': 'Skorpion', '野牛': 'Bizon', '大狼': 'Grizzly', '打击者': 'Striker',
    '判官': 'Judge', '工兵': 'Engineer', '战术匕首': 'Tactical Knife', '开山': 'Mountain', '武士': 'Samurai', '重锤': 'Sledge'
  };
  const PREFS = ['steady', 'aggressive', 'precise', 'wild', 'mobile'];
  const PREF_CN = { steady: '稳控型', aggressive: '突击型', precise: '精准型', wild: '狂放型', mobile: '机动型' };
  const usedEn = new Set(), usedName = new Set(), usedFeel = new Set();
  WEAPONS.forEach((w, i) => {
    w._vi = i; w._vi1 = i + 1;
    let en = w.en || '';
    if (!en) {
      const raw = String(w.name || '');
      if (EXACT[raw]) en = EXACT[raw];
      else {
        let latin = [], rest = raw;
        const m = raw.match(/[A-Za-z0-9][A-Za-z0-9 ._\-+:/()]*/g);
        if (m) latin = m.map(x => x.trim()).filter(Boolean);
        let cn = raw.replace(/[A-Za-z0-9 ._\-+:/()·]/g, ' ').trim();
        // 先尝试整段词典，再按词翻译
        let tr = [];
        if (cn && DICT[cn]) tr.push(DICT[cn]);
        else if (cn) {
          let remain = cn;
          const keys = Object.keys(DICT).sort((a, b) => b.length - a.length);
          for (const k of keys) { if (remain.indexOf(k) >= 0) { tr.push(DICT[k]); remain = remain.split(k).join(''); } }
          if (remain.trim()) tr.push(''); // 未收录中文不进入英文名
        }
        en = (latin.join(' ') + (tr.length ? ' ' + tr.filter(Boolean).join(' ') : '')).replace(/\s+/g, ' ').trim();
      }
    }
    if (!en) en = 'Weapon ' + (i + 1);
    // 保证英文名唯一
    let baseEn = en, n = 1;
    while (usedEn.has(en)) { n++; en = baseEn + ' Mk' + n; }
    usedEn.add(en); w.en = en;
    // 名称为纯中文 → 追加英文，确保所有武器名字都包含英文
    if (!/[A-Za-z]/.test(w.name)) w.name = w.name + ' / ' + en;
    // 保证名称唯一
    let nn = w.name, k = 1;
    while (usedName.has(nn)) { k++; nn = w.name + ' Mk' + k; }
    usedName.add(nn); w.name = nn;
    // 独立手感（每把武器不同）：后坐 / 横向摆动 / 散布扩张 / 开镜速度 / 换弹节奏 / 回复
    // 用正弦哈希生成 6 维连续差异，并按偏好类型做偏移，保证 668 把武器每一项都有分布、组合唯一
    const hh = (k) => { const x = Math.sin((i + 1) * (k + 1) * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
    const pf = PREFS[i % PREFS.length];
    let kick = 0.82 + hh(1) * 0.38, yaw = 0.62 + hh(2) * 0.92, bloom = 0.74 + hh(3) * 0.56;
    let ads = 0.80 + hh(4) * 0.36, reload = 0.78 + hh(5) * 0.44, recover = 0.76 + hh(6) * 0.50;
    if (pf === 'steady') { kick *= 0.88; yaw *= 0.86; recover *= 0.88; }
    else if (pf === 'aggressive') { kick *= 1.12; ads *= 0.93; recover *= 1.04; }
    else if (pf === 'precise') { yaw *= 0.82; bloom *= 0.84; ads *= 1.05; }
    else if (pf === 'wild') { kick *= 1.14; yaw *= 1.14; bloom *= 1.10; recover *= 1.08; }
    else { ads *= 0.86; reload *= 0.86; bloom *= 1.05; }
    const r3 = (v) => Math.round(v * 1000) / 1000;
    const f = { idx: i, pref: pf, prefName: PREF_CN[pf], kick: r3(kick), yaw: r3(yaw), bloom: r3(bloom), ads: r3(ads), reload: r3(reload), recover: r3(recover) };
    // 极小概率组合碰撞时微调换弹系数，确保 668 种手感参数完全唯一
    let guard = 0; while (usedFeel.has([f.kick, f.yaw, f.bloom, f.ads, f.reload, f.recover].join('|')) && guard < 50) { guard++; f.reload = r3(f.reload + 0.001 * guard); }
    usedFeel.add([f.kick, f.yaw, f.bloom, f.ads, f.reload, f.recover].join('|'));
    w.feel = f;
    WMAP2[w.id] = w;
  });
  G.BOT_FEEL_PREFS = PREFS;
  G.BOT_FEEL_PREF_NAMES = PREF_CN;
  G.BOT_FEEL_MODS = {
    steady: { acc: 0.88, react: 1.08, move: 0.98 }, aggressive: { acc: 1.12, react: 0.88, move: 1.02 },
    precise: { acc: 0.82, react: 1.14, move: 0.98 }, wild: { acc: 1.2, react: 0.9, move: 1.04 }, mobile: { acc: 1.02, react: 0.95, move: 1.12 }
  };
  G.weaponFeel = function (w) { return (w && w.feel) || { kick: 1, yaw: 1, bloom: 1, ads: 1, reload: 1, recover: 1, pref: 'steady' }; };
  G.pickBotWeapon = function (list, pref) {
    if (!list || !list.length) return null;
    // 人机按各自手感偏好选枪：优先从同偏好武器池中按性能权重随机挑选；池太小没有同偏好再退回流派加权
    const same = list.filter(w => w && w.feel && w.feel.pref === pref);
    const src = same.length ? same : list;
    const ws = src.map(w => {
      let s = 1;
      if (w.feel && w.feel.pref === pref) s += 4.5;
      const spd = w.rpm || 300, dmg = w.dmg || 20, mob = w.mob || 1, rc = w.recoil || 1, spr = w.spread || 1;
      if (pref === 'aggressive') s += spd / 350 + dmg / 45;
      else if (pref === 'precise') s += (1 / Math.max(0.2, spr)) * 1.4 + (1 / Math.max(0.3, rc)) * 0.9;
      else if (pref === 'steady') s += (1 / Math.max(0.3, rc)) * 1.8 + (1 / Math.max(0.2, spr)) * 0.8;
      else if (pref === 'mobile') s += mob * 2.2 + spd / 600;
      else if (pref === 'wild') s += (rc * 0.8 + spd / 500) * (0.7 + Math.random() * 0.8);
      return { w, s: Math.max(0.05, s) };
    });
    let tot = 0; for (const x of ws) tot += x.s;
    let r = Math.random() * tot;
    for (const x of ws) { r -= x.s; if (r <= 0) return x.w; }
    return ws[ws.length - 1].w;
  };
  G.botFeelPrefLabel = function (id) { return PREF_CN[id] || '稳控型'; };
})();

/* ============ 第 43 批：武器特性系统 —— 每把武器稳定拥有独立实战特性，玩家与人机通用 ============ */
const WEAPON_TRAITS = {
  steady: { id: 'steady', name: '稳控', icon: '◎', desc: '散布与后坐力 -22%' },
  rapid: { id: 'rapid', name: '疾射', icon: '⚡', desc: '射速 +12%' },
  head: { id: 'head', name: '猎头', icon: '🎯', desc: '爆头伤害额外 +12%' },
  far: { id: 'far', name: '远射', icon: '📏', desc: '远距离伤害 +15%' },
  close: { id: 'close', name: '近距压制', icon: '⚔', desc: '12 米内伤害 +16%' },
  slow: { id: 'slow', name: '迟滞', icon: '❄', desc: '命中减速目标 2 秒' },
  quick: { id: 'quick', name: '速换', icon: '↻', desc: '换弹与切枪速度 +25%' },
  vamp: { id: 'vamp', name: '嗜血', icon: '✚', desc: '命中回复 4% 伤害生命' },
  blast: { id: 'blast', name: '爆破', icon: '💥', desc: '爆炸范围 +18%' }
};
const TRAIT_POOL_BY_CLS = {
  '突击步枪': ['steady', 'rapid', 'head', 'far', 'quick', 'vamp'],
  '冲锋枪': ['rapid', 'close', 'quick', 'slow', 'steady', 'vamp'],
  '霰弹枪': ['close', 'rapid', 'slow', 'quick', 'steady'],
  '狙击枪': ['head', 'far', 'steady', 'quick', 'vamp'],
  '射手步枪': ['head', 'far', 'steady', 'rapid', 'vamp'],
  '轻机枪': ['steady', 'far', 'rapid', 'slow', 'quick'],
  '火箭筒': ['blast', 'quick', 'steady', 'far', 'slow'],
  '手枪': ['quick', 'rapid', 'close', 'head', 'slow', 'vamp'],
  '近战': ['close', 'quick', 'vamp', 'slow']
};
WEAPONS.forEach(w => {
  const pool = TRAIT_POOL_BY_CLS[w.cls] || ['steady', 'rapid', 'quick'];
  let h = 7; for (let i = 0; i < w.id.length; i++) h = (h * 131 + w.id.charCodeAt(i)) >>> 0;
  w.trait = pool[h % pool.length];
});
G.WEAPON_TRAITS = WEAPON_TRAITS;
G.weaponTrait = function (x) {
  const w = (typeof x === 'string') ? WMAP[x] : x;
  return WEAPON_TRAITS[(w && w.trait) || 'steady'] || WEAPON_TRAITS.steady;
};
const RARITY = { common: '#9fb0bd', rare: '#4fc3ff', epic: '#c68bff', legend: '#ffb03c' };
G.RARITY = RARITY;
// ==== 随机配件系统：每把枪（玩家 / 人机 / 战场掉落）都会随机附带 1~2 个配件 ====
const ATTS = {
  extmag: { id: 'extmag', name: '扩容弹匣', short: '扩容', icon: '▮', desc: '弹匣容量 +40% · 备弹 +15%' },
  quickmag: { id: 'quickmag', name: '快拔弹匣', short: '快拔', icon: '↻', desc: '换弹速度 +28%' },
  foregrip: { id: 'foregrip', name: '前握把', short: '握把', icon: '⌙', desc: '后坐力 -22% · 散布 -10%' },
  laser: { id: 'laser', name: '激光指示器', short: '激光', icon: '✦', desc: '腰射散布 -20%' },
  brake: { id: 'brake', name: '枪口制退器', short: '制退', icon: '≡', desc: '后坐力 -18%' },
  heavybarrel: { id: 'heavybarrel', name: '重型枪管', short: '重管', icon: '⚙', desc: '伤害 +14% · 散布 -6%' },
  tactstock: { id: 'tactstock', name: '战术枪托', short: '枪托', icon: '◤', desc: '散布 -12% · 开镜速度 +15%' },
  reddot: { id: 'reddot', name: '红点瞄准镜', short: '红点', icon: '◎', desc: '开镜速度 +16% · 散布 -6%' }
};
const ATTS_IDS = Object.keys(ATTS);
G.ATTS = ATTS; G.ATTS_IDS = ATTS_IDS;
/* ==== 随机瞄具系统：对局中的其他角色每局随机配镜；玩家由「枪械改装」板块保存配置 ==== */
const OPTICS = {
  iron:   { id: 'iron',   name: '机瞄',        short: '机瞄',  zmul: 1.0,  zmulScope: 0.45, ads: 1.0,  spread: 1.0,  desc: '原厂机械瞄具，视野干净' },
  reddot: { id: 'reddot', name: '红点瞄准镜',  short: '红点',  zmul: 1.08, zmulScope: 0.5,  ads: 0.9,  spread: 0.98, open: true, desc: '开镜更快 · 放大 ×1.08' },
  holo:   { id: 'holo',   name: '全息瞄准镜',  short: '全息',  zmul: 1.15, zmulScope: 0.56, ads: 0.95, spread: 0.92, open: true, desc: '开镜散布 -8% · 放大 ×1.15' },
  acog:   { id: 'acog',   name: 'ACOG 4 倍镜', short: '4倍镜', zmul: 1.45, zmulScope: 0.78, ads: 1.08, spread: 0.88, scoped: true, desc: '中远距离 4 倍放大 · 散布 -12%' },
  sniper: { id: 'sniper', name: '高倍狙击镜',  short: '高倍镜', zmul: 1.75, zmulScope: 1.0,  ads: 1.12, spread: 0.85, scoped: true, desc: '远距离高倍放大 · 散布 -15%' },
  /* ---- 第 9 批：新增 10 种武器瞄具（全部镂空镜框，中心透空不挡准星；人机随机配镜与玩家都可使用） ---- */
  micro:  { id: 'micro',  name: '微型红点镜',  short: '微红点', zmul: 1.05, zmulScope: 0.48, ads: 0.86, spread: 0.97, open: true, dot: '#ff4a4a', lens: 0x7fe6ff, desc: '轻量镂空微型红点 · 开镜极快' },
  reflex: { id: 'reflex', name: '反射式瞄具',  short: '反射镜', zmul: 1.10, zmulScope: 0.52, ads: 0.87, spread: 0.95, open: true, dot: '#7dff8a', lens: 0x8fe6ff, desc: '宽幅镂空反射窗 · 开镜快 · 散布 -5%' },
  rv:     { id: 'rv',     name: '竞速全息镜',  short: '竞速镜', zmul: 1.12, zmulScope: 0.54, ads: 0.82, spread: 0.94, open: true, dot: '#ffb03c', lens: 0xffc46b, desc: '竞技级快速全息 · 开镜速度 +18%' },
  '2x':   { id: '2x',     name: '2 倍战术镜',  short: '2倍镜',  zmul: 1.28, zmulScope: 0.62, ads: 0.98, spread: 0.92, scoped: true, ring: 0.068, lens: 0x7fe6ff, dot: 0xffd24a, desc: '低倍清晰视野 · 放大 ×2 · 散布 -8%' },
  '3x':   { id: '3x',     name: '3 倍刻度镜',  short: '3倍镜',  zmul: 1.36, zmulScope: 0.70, ads: 1.02, spread: 0.89, scoped: true, ring: 0.074, lens: 0x8fe6ff, dot: 0x7dff8a, desc: '中距刻度分划 · 放大 ×3 · 散布 -11%' },
  '5x':   { id: '5x',     name: '5 倍精准镜',  short: '5倍镜',  zmul: 1.62, zmulScope: 0.88, ads: 1.08, spread: 0.86, scoped: true, ring: 0.082, lens: 0x9fe8ff, dot: 0xff5a5a, desc: '远距精准分划 · 放大 ×5 · 散布 -14%' },
  '6x':   { id: '6x',     name: '6 倍狙击镜',  short: '6倍镜',  zmul: 1.86, zmulScope: 0.96, ads: 1.12, spread: 0.82, scoped: true, ring: 0.090, lens: 0xa8f0ff, dot: 0xff3a3a, desc: '超远距狙击镜 · 放大 ×6 · 散布 -18%' },
  lpv:    { id: 'lpv',    name: '1.5 倍轻量镜', short: '1.5倍', zmul: 1.18, zmulScope: 0.56, ads: 0.90, spread: 0.93, scoped: true, ring: 0.062, lens: 0x9fffd2, dot: 0x7dff8a, desc: '轻量速瞄倍镜 · 放大 ×1.5 · 开镜快散布 -7%' },
  prism:  { id: 'prism',  name: '棱镜瞄具',    short: '棱镜',  zmul: 1.22, zmulScope: 0.58, ads: 0.92, spread: 0.90, scoped: true, ring: 0.075, lens: 0xd2a8ff, dot: 0xff5fd2, desc: '紫晶棱镜 · 放大 ×1.22 · 中近距通透' },
  thermal:{ id: 'thermal',name: '热成像镜',    short: '热成像', zmul: 1.40, zmulScope: 0.76, ads: 1.10, spread: 0.89, scoped: true, ring: 0.086, lens: 0xff9a4a, dot: '#ffb020', vision: 'thermal', desc: '琥珀热成像视野 · 放大 ×1.4 · 开镜显示热源 · 雨雾黑夜更清晰' },
  /* ---- 第 151 批：动态天气与夜战 ---- 夜视仪：绿色夜视增强，不遮镜圈，雨雾/黑夜下依然清晰 */
  nvg:    { id: 'nvg',    name: '夜视仪',      short: '夜视仪', zmul: 1.12, zmulScope: 0.55, ads: 0.94, spread: 0.94, open: true, dot: '#7dff8a', lens: 0x7dff8a, vision: 'nvg', desc: '绿色夜视增强 · 放大 ×1.12 · 仅黑夜/夜战自动开启（白天不启用）· 敌方热能橙红高亮' },
  /* ---- 第 59 批：新增 10 种瞄具（5 种速瞄/红点 + 5 种倍镜，全部中心镂空不挡视野，玩家改装 / 其他角色随机均可使用） ---- */
  o59_canted: { id: 'o59_canted', name: '斜置红点镜',   short: '斜红点', zmul: 1.06, zmulScope: 0.50, ads: 0.84, spread: 0.96, open: true, dot: '#ff5a3c', lens: 0xff9a7a, desc: '45° 斜置速瞄镜 · 开镜极快 · 近距反应先手' },
  o59_dotx:   { id: 'o59_dotx',   name: '双环红点镜',   short: '双环点', zmul: 1.08, zmulScope: 0.51, ads: 0.88, spread: 0.95, open: true, dot: '#ff3a3a', lens: 0x8fe6ff, desc: '双环护翼镂空红点 · 开镜稳 · 散布 -5%' },
  o59_wide:   { id: 'o59_wide',   name: '广角全息镜',   short: '广角全息', zmul: 1.14, zmulScope: 0.55, ads: 0.93, spread: 0.92, open: true, dot: '#7dff8a', lens: 0x9fffd2, desc: '超宽视野镂空全息 · 追踪移动目标更轻松' },
  o59_ironx:  { id: 'o59_ironx',  name: '光纤速瞄镜',   short: '光纤镜', zmul: 1.10, zmulScope: 0.53, ads: 0.85, spread: 0.94, open: true, dot: '#ffe066', lens: 0xffc46b, desc: '顶部光纤采光 · 开镜快 · 中心高亮准点' },
  o59_quad:   { id: 'o59_quad',   name: '四框竞技镜',   short: '四框镜', zmul: 1.12, zmulScope: 0.54, ads: 0.90, spread: 0.93, open: true, dot: '#3ad7ff', lens: 0x7fe6ff, desc: '竞技四框镂空镜 · 青色准点 · 开镜视野通透' },
  o59_2xhd:   { id: 'o59_2xhd',   name: '2 倍高清镜',   short: '2倍高清', zmul: 1.30, zmulScope: 0.62, ads: 0.94, spread: 0.90, scoped: true, ring: 0.070, lens: 0x9fe8ff, dot: 0x7dff8a, desc: '2 倍高清分划 · 有效射程更远 · 开镜略快' },
  o59_3xhd:   { id: 'o59_3xhd',   name: '3 倍速瞄镜',   short: '3倍速瞄', zmul: 1.40, zmulScope: 0.72, ads: 0.98, spread: 0.87, scoped: true, ring: 0.076, lens: 0x9fe8ff, dot: 0xffd24a, desc: '3 倍速瞄分划 · 中距精准控枪 · 散布 -10%' },
  o59_4xhd:   { id: 'o59_4xhd',   name: '4 倍战术镜',   short: '4倍战术', zmul: 1.52, zmulScope: 0.80, ads: 1.02, spread: 0.86, scoped: true, ring: 0.080, lens: 0xa8f0ff, dot: 0xff5a5a, desc: '4 倍战术分划 · 中远距离点射利器' },
  o59_5xhd:   { id: 'o59_5xhd',   name: '5 倍远望镜',   short: '5倍远望', zmul: 1.68, zmulScope: 0.90, ads: 1.06, spread: 0.83, scoped: true, ring: 0.086, lens: 0xa8f0ff, dot: 0xffd24a, desc: '5 倍远望分划 · 长距狙击 · 散布 -15%' },
  o59_8xhd:   { id: 'o59_8xhd',   name: '8 倍观瞄镜',   short: '8倍观瞄', zmul: 2.05, zmulScope: 1.0, ads: 1.12, spread: 0.80, scoped: true, ring: 0.092, lens: 0xb6f4ff, dot: 0xff3a3a, desc: '8 倍远距观瞄镜 · 超远距离精确锁定' }
};
const OPTIC_IDS = Object.keys(OPTICS);
G.OPTICS = OPTICS; G.OPTIC_IDS = OPTIC_IDS;
function rollOptic(wid) {
  const w = WMAP[wid]; if (!w || w.melee) return 'iron';
  let pool;
  if (w.cls === '狙击枪') pool = ['6x', '6x', '5x', '5x', 'sniper', 'sniper', '5x', '6x', '3x', 'acog', 'thermal', 'nvg', 'o59_5xhd', 'o59_8xhd', 'o59_4xhd'];
  else if (w.cls === '射手步枪') pool = ['3x', '3x', '2x', 'acog', '5x', 'sniper', 'prism', 'thermal', 'nvg', 'holo', 'o59_2xhd', 'o59_3xhd', 'o59_4xhd', 'o59_5xhd'];
  else if (w.cls === '火箭筒') pool = ['iron', 'iron', 'reddot', 'micro', 'holo', 'nvg', 'o59_canted', 'o59_ironx'];
  else if (w.cls === '手枪') pool = ['iron', 'iron', 'reddot', 'reddot', 'micro', 'reflex', 'rv', 'nvg', 'thermal', 'o59_canted', 'o59_dotx', 'o59_quad'];
  else if (w.cls === '霰弹枪' || w.cls === '冲锋枪') pool = ['iron', 'reddot', 'micro', 'reflex', 'holo', 'rv', 'holo', '2x', 'lpv', 'prism', 'nvg', 'o59_canted', 'o59_dotx', 'o59_wide', 'o59_ironx', 'o59_quad'];
  else pool = ['iron', 'reddot', 'reddot', 'micro', 'reflex', 'holo', 'holo', 'rv', 'acog', 'acog', '2x', 'lpv', '3x', 'thermal', 'nvg', 'o59_canted', 'o59_wide', 'o59_ironx', 'o59_quad', 'o59_2xhd', 'o59_3xhd'];
  return choice(pool);
}
G.rollOptic = rollOptic;

/* ==== 第 56 批：枪械改装系统（独立板块，六大槽位：瞄准镜 / 枪口 / 枪管 / 握把 / 弹夹 / 枪托） ==== */
const GS_SLOTS = [
  { id: 'optic',  name: '瞄准镜', icon: '◎' },
  { id: 'muzzle', name: '枪口',   icon: '≡' },
  { id: 'barrel', name: '枪管',   icon: '▬' },
  { id: 'grip',   name: '握把',   icon: '⌙' },
  { id: 'mag',    name: '弹夹',   icon: '▮' },
  { id: 'stock',  name: '枪托',   icon: '◤' }
];
const GS_ATTS = {
  muzzle_none:       { id: 'muzzle_none',       slot: 'muzzle', name: '原厂枪口',   short: '原厂', none: true, desc: '不安装枪口配件，保持出厂状态' },
  muzzle_suppressor: { id: 'muzzle_suppressor', slot: 'muzzle', name: '消音器',     short: '消音', fx: { recoil: 0.88, spread: 0.94 }, desc: '枪口更稳 · 后坐力 -12% · 散布 -6%' },
  muzzle_compensator:{ id: 'muzzle_compensator',slot: 'muzzle', name: '补偿器',     short: '补偿', fx: { recoil: 0.80, spread: 0.97 }, desc: '压制上扬 · 后坐力 -20% · 散布 -3%' },
  muzzle_brake:      { id: 'muzzle_brake',      slot: 'muzzle', name: '枪口制退器', short: '制退', fx: { recoil: 0.74, ads: 1.06 }, desc: '后坐力 -26% · 开镜略慢 6%' },
  muzzle_flash:      { id: 'muzzle_flash',      slot: 'muzzle', name: '消焰器',     short: '消焰', fx: { recoil: 0.90, spread: 0.95 }, desc: '后坐力 -10% · 散布 -5%' },
  barrel_none:       { id: 'barrel_none',       slot: 'barrel', name: '原厂枪管',   short: '原厂', none: true, desc: '不安装枪管配件，保持出厂状态' },
  barrel_long:       { id: 'barrel_long',       slot: 'barrel', name: '长枪管',     short: '长管', fx: { dmg: 1.12, spread: 0.90, ads: 1.08 }, desc: '伤害 +12% · 散布 -10% · 开镜慢 8%' },
  barrel_short:      { id: 'barrel_short',      slot: 'barrel', name: '短枪管',     short: '短管', fx: { ads: 0.84, spread: 1.10, recoil: 1.04, dmg: 0.95 }, desc: '开镜速度 +16% · 伤害 -5% · 散布 +10%' },
  barrel_heavy:      { id: 'barrel_heavy',      slot: 'barrel', name: '重型枪管',   short: '重管', fx: { dmg: 1.16, recoil: 0.88, ads: 1.12 }, desc: '伤害 +16% · 后坐力 -12% · 开镜慢 12%' },
  barrel_light:      { id: 'barrel_light',      slot: 'barrel', name: '轻量枪管',   short: '轻管', fx: { ads: 0.92, spread: 0.95, dmg: 0.96 }, desc: '开镜 +8% · 散布 -5% · 伤害 -4%' },
  grip_none:         { id: 'grip_none',         slot: 'grip',   name: '原厂握把',   short: '原厂', none: true, desc: '不安装握把配件，保持出厂状态' },
  grip_vertical:     { id: 'grip_vertical',     slot: 'grip',   name: '垂直握把',   short: '垂直握把', fx: { recoil: 0.78, spread: 0.95 }, desc: '后坐力 -22% · 散布 -5%' },
  grip_angled:       { id: 'grip_angled',       slot: 'grip',   name: '直角握把',   short: '直角握把', fx: { ads: 0.88, recoil: 0.94 }, desc: '开镜 +12% · 后坐力 -6%' },
  grip_laser:        { id: 'grip_laser',        slot: 'grip',   name: '激光指示器', short: '激光', fx: { spread: 0.82 }, desc: '腰射与开镜散布 -18%' },
  grip_heavy:        { id: 'grip_heavy',        slot: 'grip',   name: '重型握把',   short: '重握把', fx: { recoil: 0.70, ads: 1.08 }, desc: '后坐力 -30% · 开镜慢 8%' },
  mag_none:          { id: 'mag_none',          slot: 'mag',    name: '标准弹匣',   short: '标准', none: true, desc: '不安装弹夹配件，保持出厂容量' },
  mag_high:          { id: 'mag_high',          slot: 'mag',    name: '高容量弹匣', short: '高容量', fx: { mag: 1.5, reload: 1.12 }, desc: '弹匣容量 +50% · 换弹慢 12%' },
  mag_low:           { id: 'mag_low',           slot: 'mag',    name: '低容量弹匣', short: '低容量', fx: { mag: 0.65, reload: 0.78, ads: 0.95 }, desc: '容量 -35% · 换弹快 22% · 开镜快 5%' },
  mag_fast:          { id: 'mag_fast',          slot: 'mag',    name: '快拔弹匣',   short: '快拔', fx: { reload: 0.75 }, desc: '换弹速度 +25%' },
  mag_drum:          { id: 'mag_drum',          slot: 'mag',    name: '大容量弹鼓', short: '弹鼓', drum: true, fx: { mag: 2.0, reload: 1.28, ads: 1.06 }, desc: '容量 +100% · 换弹慢 28% · 开镜慢 6%' },
  stock_none:        { id: 'stock_none',        slot: 'stock',  name: '原厂枪托',   short: '原厂', none: true, desc: '不安装枪托配件，保持出厂状态' },
  stock_tactical:    { id: 'stock_tactical',    slot: 'stock',  name: '战术枪托',   short: '战术托', fx: { spread: 0.88, ads: 0.88, recoil: 0.93 }, desc: '散布 -12% · 开镜 +12% · 后坐力 -7%' },
  stock_heavy:       { id: 'stock_heavy',       slot: 'stock',  name: '重型枪托',   short: '重型托', fx: { recoil: 0.78, spread: 0.90, ads: 1.08 }, desc: '后坐力 -22% · 散布 -10% · 开镜慢 8%' },
  stock_light:       { id: 'stock_light',       slot: 'stock',  name: '轻量枪托',   short: '轻量托', fx: { ads: 0.82, recoil: 1.08, spread: 1.06 }, desc: '开镜 +18% · 后坐力 +8% · 散布 +6%' },
  stock_carbon:      { id: 'stock_carbon',      slot: 'stock',  name: '碳纤维枪托', short: '碳纤托', fx: { spread: 0.93, ads: 0.92, recoil: 0.96 }, desc: '均衡减重 · 散布 -7% · 开镜 +8% · 后坐力 -4%' },
  /* ---- 第 59 批：六大槽位各新增 10 个改装配件（共 60 个；所有枪械均可改装，其他角色随机改装池同步包含） ---- */
  m59_shroud:  { id: 'm59_shroud',  slot: 'muzzle', name: '消音护罩',   short: '消音罩', vis: 'muzzle_suppressor', fx: { recoil: 0.86, spread: 0.93 }, desc: '一体式消音护罩 · 后坐力 -14% · 散布 -7%' },
  m59_tank:    { id: 'm59_tank',    slot: 'muzzle', name: '重型制退器', short: '重制退', vis: 'muzzle_brake', fx: { recoil: 0.70, ads: 1.08 }, desc: '双气室重型制退 · 后坐力 -30% · 开镜慢 8%' },
  m59_jet:     { id: 'm59_jet',     slot: 'muzzle', name: '喷气补偿器', short: '喷气补', vis: 'muzzle_compensator', fx: { recoil: 0.78, spread: 0.96 }, desc: '顶部喷气抑制上扬 · 后坐力 -22% · 散布 -4%' },
  m59_dark:    { id: 'm59_dark',    slot: 'muzzle', name: '暗焰消焰器', short: '暗焰', vis: 'muzzle_flash', fx: { recoil: 0.88, spread: 0.94 }, desc: '隐藏枪口焰并稳定弹道 · 后坐力 -12% · 散布 -6%' },
  m59_tact:    { id: 'm59_tact',    slot: 'muzzle', name: '战术补偿器', short: '战术补', vis: 'muzzle_compensator', fx: { recoil: 0.82, spread: 0.97, ads: 0.98 }, desc: '均衡三向泄气 · 后坐力 -18% · 开镜略快 2%' },
  m59_prism:   { id: 'm59_prism',   slot: 'muzzle', name: '棱镜枪口',   short: '棱镜口', vis: 'muzzle_suppressor', fx: { recoil: 0.84, spread: 0.92 }, desc: '棱镜导流结构 · 后坐力 -16% · 散布 -8%' },
  m59_titan:   { id: 'm59_titan',   slot: 'muzzle', name: '泰坦制退器', short: '泰坦退', vis: 'muzzle_brake', fx: { recoil: 0.68, ads: 1.10 }, desc: '超大口径制退 · 后坐力 -32% · 开镜慢 10%' },
  m59_spark:   { id: 'm59_spark',   slot: 'muzzle', name: '火花抑制器', short: '抑火口', vis: 'muzzle_flash', fx: { recoil: 0.87, spread: 0.95 }, desc: '多重扰流抑制枪焰 · 后坐力 -13% · 散布 -5%' },
  m59_vent:    { id: 'm59_vent',    slot: 'muzzle', name: '散热枪口',   short: '散热口', vis: 'muzzle_compensator', fx: { recoil: 0.80, spread: 0.97, ads: 1.03 }, desc: '散热鳍片持续稳枪 · 后坐力 -20% · 散布 -3%' },
  m59_edge:    { id: 'm59_edge',    slot: 'muzzle', name: '极限制退器', short: '限退器', vis: 'muzzle_brake', fx: { recoil: 0.64, dmg: 1.03, ads: 1.12 }, desc: '钛合金极限制退 · 后坐力 -36% · 伤害 +3%' },
  b59_marks:   { id: 'b59_marks',   slot: 'barrel', name: '精确长枪管', short: '精确管', vis: 'barrel_long', fx: { dmg: 1.15, spread: 0.88, ads: 1.10 }, desc: '加重膛线精确长管 · 伤害 +15% · 散布 -12%' },
  b59_cqb:     { id: 'b59_cqb',     slot: 'barrel', name: '近战短枪管', short: '近战管', fx: { ads: 0.80, spread: 1.08, recoil: 1.06, dmg: 0.93 }, desc: '紧凑短管 · 开镜 +20% · 伤害 -7% · 散布 +8%' },
  b59_heavy:   { id: 'b59_heavy',   slot: 'barrel', name: '重型加长管', short: '加长管', vis: 'barrel_long', fx: { dmg: 1.18, recoil: 0.86, ads: 1.14 }, desc: '重装加长枪管 · 伤害 +18% · 后坐力 -14%' },
  b59_carbon:  { id: 'b59_carbon',  slot: 'barrel', name: '碳纤枪管',   short: '碳纤管', fx: { dmg: 1.08, spread: 0.92, ads: 0.96 }, desc: '碳纤维轻量化 · 伤害 +8% · 散布 -8% · 开镜 +4%' },
  b59_harm:    { id: 'b59_harm',    slot: 'barrel', name: '均衡枪管',   short: '均衡管', fx: { dmg: 1.05, spread: 0.90, recoil: 0.92 }, desc: '全距离均衡 · 伤害 +5% · 散布 -10% · 后坐力 -8%' },
  b59_sniper:  { id: 'b59_sniper',  slot: 'barrel', name: '狙击长枪管', short: '狙击管', vis: 'barrel_long', fx: { dmg: 1.22, spread: 0.84, ads: 1.16 }, desc: '远距重型狙击管 · 伤害 +22% · 散布 -16%' },
  b59_light:   { id: 'b59_light',   slot: 'barrel', name: '轻量化枪管', short: '轻量管', fx: { ads: 0.86, spread: 0.94, recoil: 1.04, dmg: 0.96 }, desc: '减重短行程 · 开镜 +14% · 散布 -6%' },
  b59_vent:    { id: 'b59_vent',    slot: 'barrel', name: '散热枪管',   short: '散热管', fx: { recoil: 0.84, spread: 0.93, dmg: 1.06, ads: 1.04 }, desc: '散热槽枪管 · 后坐力 -16% · 散布 -7%' },
  b59_burst:   { id: 'b59_burst',   slot: 'barrel', name: '速射枪管',   short: '速射管', fx: { dmg: 1.04, spread: 1.05, ads: 0.94, recoil: 1.05 }, desc: '短行程速射管 · 开镜 +6% · 机动灵活' },
  b59_titan:   { id: 'b59_titan',   slot: 'barrel', name: '泰坦重枪管', short: '泰坦管', vis: 'barrel_long', fx: { dmg: 1.20, recoil: 0.80, ads: 1.18 }, desc: '超重型枪管 · 伤害 +20% · 后坐力 -20%' },
  g59_ergo:    { id: 'g59_ergo',    slot: 'grip',   name: '人体工学握把', short: '工握把', fx: { recoil: 0.84, spread: 0.96, ads: 0.94 }, desc: '贴合手掌弧线 · 后坐力 -16% · 开镜 +6%' },
  g59_carbon:  { id: 'g59_carbon',  slot: 'grip',   name: '碳纤握把',   short: '碳握把', fx: { spread: 0.88, recoil: 0.92, ads: 0.96 }, desc: '碳纤轻量握把 · 散布 -12% · 后坐力 -8%' },
  g59_angled2: { id: 'g59_angled2', slot: 'grip',   name: '速角握把',   short: '速角把', fx: { ads: 0.84, recoil: 0.92 }, desc: '前倾速角设计 · 开镜 +16% · 后坐力 -8%' },
  g59_stub:    { id: 'g59_stub',    slot: 'grip',   name: '短握把',     short: '短握把', fx: { ads: 0.90, spread: 0.93 }, desc: '紧凑短握把 · 开镜 +10% · 散布 -7%' },
  g59_laser2:  { id: 'g59_laser2',  slot: 'grip',   name: '战术激光盒', short: '激光盒', fx: { spread: 0.78, ads: 0.97 }, desc: '高亮激光指示 · 散布 -22%' },
  g59_heavy2:  { id: 'g59_heavy2',  slot: 'grip',   name: '重型稳定握把', short: '重稳把', fx: { recoil: 0.72, spread: 0.94, ads: 1.06 }, desc: '重型稳定握把 · 后坐力 -28% · 散布 -6%' },
  g59_rubber:  { id: 'g59_rubber',  slot: 'grip',   name: '橡胶防滑握把', short: '防滑把', fx: { spread: 0.90, recoil: 0.90 }, desc: '高摩擦防滑 · 散布 -10% · 后坐力 -10%' },
  g59_bipod:   { id: 'g59_bipod',   slot: 'grip',   name: '两脚架握把', short: '脚架把', fx: { spread: 0.82, recoil: 0.86, ads: 1.12 }, desc: '折叠两脚架 · 散布 -18% · 后坐力 -14%' },
  g59_speed:   { id: 'g59_speed',   slot: 'grip',   name: '竞速握把',   short: '竞速把', fx: { ads: 0.86, spread: 0.94 }, desc: '竞速轻量握把 · 开镜 +14% · 散布 -6%' },
  g59_mag:     { id: 'g59_mag',     slot: 'grip',   name: '弹匣井握把', short: '井把', fx: { recoil: 0.88, spread: 0.92, reload: 0.95 }, desc: '喇叭弹匣井 · 后坐力 -12% · 换弹 +5%' },
  mg59_ext:    { id: 'mg59_ext',    slot: 'mag',    name: '加长弹匣',   short: '加长匣', vis: 'mag_high', fx: { mag: 1.65, reload: 1.16 }, desc: '加长供弹 · 弹匣 +65% · 换弹慢 16%' },
  mg59_drum2:  { id: 'mg59_drum2',  slot: 'mag',    name: '双排弹鼓',   short: '双排鼓', vis: 'mag_drum', drum: true, fx: { mag: 2.1, reload: 1.32, ads: 1.08 }, desc: '双排大弹鼓 · 弹匣 +110% · 换弹慢 32%' },
  mg59_fast2:  { id: 'mg59_fast2',  slot: 'mag',    name: '竞速弹匣',   short: '竞速匣', vis: 'mag_low', fx: { reload: 0.68, mag: 0.95 }, desc: '竞速快拔结构 · 换弹 +32%' },
  mg59_light:  { id: 'mg59_light',  slot: 'mag',    name: '轻量弹匣',   short: '轻弹匣', vis: 'mag_low', fx: { mag: 0.8, reload: 0.82, ads: 0.92 }, desc: '轻量小弹匣 · 开镜 +8% · 换弹 +18%' },
  mg59_titan:  { id: 'mg59_titan',  slot: 'mag',    name: '泰坦大弹匣', short: '泰坦匣', vis: 'mag_high', fx: { mag: 1.8, reload: 1.2 }, desc: '泰坦容量 · 弹匣 +80% · 换弹慢 20%' },
  mg59_split:  { id: 'mg59_split',  slot: 'mag',    name: '双联弹匣',   short: '双联匣', vis: 'mag_high', fx: { mag: 1.7, reload: 1.1 }, desc: '双联快换结构 · 弹匣 +70% · 换弹慢 10%' },
  mg59_quick:  { id: 'mg59_quick',  slot: 'mag',    name: '快拆弹匣',   short: '快拆匣', fx: { reload: 0.78 }, desc: '快拆卡榫 · 换弹速度 +22%' },
  mg59_heavy:  { id: 'mg59_heavy',  slot: 'mag',    name: '重型弹匣',   short: '重弹匣', vis: 'mag_high', fx: { mag: 1.4, res: 1.15, reload: 1.08 }, desc: '重型供弹 · 弹匣 +40% · 备弹 +15%' },
  mg59_cmc:    { id: 'mg59_cmc',    slot: 'mag',    name: '碳纤弹匣',   short: '碳纤匣', fx: { mag: 1.25, reload: 0.92 }, desc: '碳纤轻量弹匣 · 弹匣 +25% · 换弹 +8%' },
  mg59_ap:     { id: 'mg59_ap',     slot: 'mag',    name: '穿甲弹匣',   short: '穿甲匣', fx: { dmg: 1.08, mag: 0.9, reload: 0.96 }, desc: '穿甲弹链 · 伤害 +8% · 弹匣 -10%' },
  s59_rubber:  { id: 's59_rubber',  slot: 'stock',  name: '橡胶缓冲托', short: '缓冲托', fx: { recoil: 0.84, spread: 0.94 }, desc: '橡胶缓冲垫 · 后坐力 -16% · 散布 -6%' },
  s59_carbon:  { id: 's59_carbon',  slot: 'stock',  name: '碳纤骨架托', short: '骨架托', vis: 'stock_carbon', fx: { spread: 0.90, ads: 0.90, recoil: 0.94 }, desc: '碳纤骨架 · 散布 -10% · 开镜 +10%' },
  s59_sniper:  { id: 's59_sniper',  slot: 'stock',  name: '狙击托',     short: '狙击托', vis: 'stock_heavy', fx: { spread: 0.82, recoil: 0.86, ads: 1.08 }, desc: '贴腮狙击托 · 散布 -18% · 后坐力 -14%' },
  s59_cqb:     { id: 's59_cqb',     slot: 'stock',  name: '近战折叠托', short: '折叠托', fx: { ads: 0.80, spread: 1.04, recoil: 1.04 }, desc: '折叠近战托 · 开镜 +20% · 散布 +4%' },
  s59_heavy2:  { id: 's59_heavy2',  slot: 'stock',  name: '重型防震托', short: '防震托', vis: 'stock_heavy', fx: { recoil: 0.74, spread: 0.90, ads: 1.10 }, desc: '重型防震托 · 后坐力 -26% · 散布 -10%' },
  s59_light2:  { id: 's59_light2',  slot: 'stock',  name: '轻量化枪托', short: '轻枪托', fx: { ads: 0.84, spread: 0.98, recoil: 1.05 }, desc: '轻量化枪托 · 开镜 +16% · 机动性更佳' },
  s59_tact2:   { id: 's59_tact2',   slot: 'stock',  name: '战术伸缩托', short: '伸缩托', vis: 'stock_tactical', fx: { spread: 0.86, ads: 0.90, recoil: 0.92 }, desc: '战术伸缩托 · 散布 -14% · 后坐力 -8%' },
  s59_marks:   { id: 's59_marks',   slot: 'stock',  name: '精确射击托', short: '精射托', fx: { spread: 0.88, recoil: 0.90, ads: 0.96 }, desc: '精确射击托 · 散布 -12% · 后坐力 -10%' },
  s59_brace:   { id: 's59_brace',   slot: 'stock',  name: '稳定支撑托', short: '支撑托', vis: 'stock_heavy', fx: { recoil: 0.80, spread: 0.92, ads: 1.04 }, desc: '宽大支撑托 · 后坐力 -20% · 散布 -8%' },
  s59_ultra:   { id: 's59_ultra',   slot: 'stock',  name: '极限平衡托', short: '平衡托', vis: 'stock_carbon', fx: { spread: 0.84, ads: 0.86, recoil: 0.95 }, desc: '极限平衡设计 · 散布 -16% · 开镜 +14%' }
};
G.GS_SLOTS = GS_SLOTS; G.GS_ATTS = GS_ATTS;
/* 第 111 批：枪械改装新增 3 个技能分类（蓝 / 绿 / 红），每种颜色技能每把枪只能装备 1 个 */
const GS_SKILL_GROUPS = [
  { id: 'skillB', name: '蓝色技能', icon: '🔵', cls: 'skB', color: '#4da3ff' },
  { id: 'skillG', name: '绿色技能', icon: '🟢', cls: 'skG', color: '#4fd67a' },
  { id: 'skillR', name: '红色技能', icon: '🔴', cls: 'skR', color: '#ff5a5a' }
];
const GS_SKILLS = {
  skillB: [
    { id: 'light',      slot: 'skillB', name: '轻装上阵', icon: '⚡', desc: '移动速度增加 10%' },
    { id: 'quickhands', slot: 'skillB', name: '快手',     icon: '✋', desc: '加快换弹匣速度（换弹时间 -30%）' },
    { id: 'sprint',     slot: 'skillB', name: '疾跑强化', icon: '💨', desc: '冲刺速度额外增加 15%' },
    { id: 'scavenger',  slot: 'skillB', name: '弹药搜集', icon: '🎒', desc: '初始备弹量增加 25%' },
    { id: 'thrower',    slot: 'skillB', name: '投掷专家', icon: '💣', desc: '投掷物与战术装备冷却减少 35%' },
    { id: 'medic',      slot: 'skillB', name: '战地急救', icon: '💉', desc: '注射治疗速度加快 35%' }
  ],
  skillG: [
    { id: 'armor',    slot: 'skillG', name: '护甲',     icon: '🛡', desc: '抵消每一发子弹 30% 的伤害' },
    { id: 'quickaim', slot: 'skillG', name: '快速瞄准', icon: '🎯', desc: '加快开镜、切枪速度（+25%）' },
    { id: 'blastarmor', slot: 'skillG', name: '防爆装甲', icon: '🧱', desc: '受到的爆炸伤害减少 35%' },
    { id: 'evade',      slot: 'skillG', name: '灵巧闪避', icon: '💫', desc: '受到的近战伤害减少 40%' },
    { id: 'resilient',  slot: 'skillG', name: '坚韧',     icon: '❤️', desc: '生命低于 35% 时受到的伤害减少 25%' }
  ],
  skillR: [
    { id: 'steadyshot', slot: 'skillR', name: '固定射击', icon: '◎', desc: '提升腰射精度（腰射散布 -35%）' },
    { id: 'lethal',     slot: 'skillR', name: '致命一击', icon: '☠', desc: '有 30% 概率使子弹伤害翻倍' },
    { id: 'headhunter', slot: 'skillR', name: '爆头专家', icon: '🎯', desc: '爆头伤害增加 25%' },
    { id: 'closerange', slot: 'skillR', name: '近距压制', icon: '⚔️', desc: '10 米内造成的伤害增加 20%' },
    { id: 'firerate',   slot: 'skillR', name: '急速连射', icon: '🔥', desc: '射速提升 12%' }
  ]
};
G.GS_SKILL_GROUPS = GS_SKILL_GROUPS; G.GS_SKILLS = GS_SKILLS;
function gsOpticOptions(w) {
  if (!w || w.melee) return ['iron'];
  if (w.cls === '手枪' || w.cls === '火箭筒') return ['iron', 'reddot', 'holo', 'micro', 'reflex', 'rv', 'nvg', 'thermal', 'o59_canted', 'o59_dotx', 'o59_wide', 'o59_ironx', 'o59_quad'];
  return OPTIC_IDS.slice();
}
function gsOptions(w, slot) {
  if (!w || w.melee) return [];
  if (slot === 'optic') return gsOpticOptions(w);
  let arr = Object.keys(GS_ATTS).filter(id => GS_ATTS[id].slot === slot);
  if (slot === 'mag' && (w.cls === '手枪' || w.cls === '狙击枪' || w.cls === '火箭筒')) arr = arr.filter(id => !GS_ATTS[id].drum);
  return arr;
}
function normGunsmith(cfg) {
  const src = (cfg && typeof cfg === 'object') ? cfg : {};
  const out = { optic: OPTICS[src.optic] ? src.optic : '', muzzle: 'muzzle_none', barrel: 'barrel_none', grip: 'grip_none', mag: 'mag_none', stock: 'stock_none', skillB: '', skillG: '', skillR: '' };
  for (const sl of ['muzzle', 'barrel', 'grip', 'mag', 'stock']) {
    const id = src[sl];
    if (id && GS_ATTS[id] && GS_ATTS[id].slot === sl) out[sl] = id;
  }
  for (const sl of ['skillB', 'skillG', 'skillR']) {
    const id = src[sl];
    if (id && GS_SKILLS[sl] && GS_SKILLS[sl].some(x => x.id === id)) out[sl] = id;
  }
  return out;
}
function gunsmithFor(wid) {
  const w = WMAP[wid]; if (!w || w.melee) return null;
  const saved = (G.S && G.S.gunsmith && G.S.gunsmith[wid]) || {};
  const c = normGunsmith(saved);
  if (!OPTICS[c.optic]) c.optic = (w.zoom > 2 ? 'sniper' : 'iron');
  return c;
}
function gunsmithAtts(wid) {
  const w = WMAP[wid]; if (!w || w.melee) return [];
  const c = gunsmithFor(wid), arr = [];
  for (const sl of ['muzzle', 'barrel', 'grip', 'mag', 'stock']) {
    const id = c[sl]; if (id && GS_ATTS[id] && !GS_ATTS[id].none) arr.push(id);
  }
  return arr;
}
function gunsmithOptic(wid) {
  const w = WMAP[wid]; if (!w || w.melee) return 'iron';
  return gunsmithFor(wid).optic;
}
G.gsOptions = gsOptions; G.normGunsmith = normGunsmith;
G.gunsmithFor = gunsmithFor; G.gunsmithAtts = gunsmithAtts; G.gunsmithOptic = gunsmithOptic;
/* 第 111/113 批：当前武器是否装备指定改装技能（玩家按枪械配置；人机每局随机 1~3 个技能） */
function playerSkillOn(p, id) {
  if (!p || !p.weapon || !WMAP[p.weapon] || WMAP[p.weapon].melee) return false;
  if (p.isBot) { const bs = p.botSkills; return !!(bs && (bs.skillB === id || bs.skillG === id || bs.skillR === id)); }
  const c = (G.S && G.S.gunsmith && G.S.gunsmith[p.weapon]) ? normGunsmith(G.S.gunsmith[p.weapon]) : null;
  return !!(c && (c.skillB === id || c.skillG === id || c.skillR === id));
}
G.playerSkillOn = playerSkillOn;
G.skillAmmoMul = function (a) { return (G.playerSkillOn && G.playerSkillOn(a, 'scavenger')) ? 1.25 : 1; };
/* 第 113 批：人机每局随机技能（3 个颜色各最多 1 个，随机 1~3 个，不重复） */
G.rollBotSkills = function () {
  const out = { skillB: '', skillG: '', skillR: '' };
  const cols = ['skillB', 'skillG', 'skillR'];
  let any = false;
  for (const c of cols) {
    if (Math.random() < 0.62) {
      const arr = GS_SKILLS[c]; out[c] = arr[Math.floor(Math.random() * arr.length)].id; any = true;
    }
  }
  if (!any) { const c = cols[Math.floor(Math.random() * cols.length)]; const arr = GS_SKILLS[c]; out[c] = arr[Math.floor(Math.random() * arr.length)].id; }
  return out;
};

function rollAtts(wid, n) {
  const w = WMAP[wid];
  if (!w || w.melee) return [];               // 匕首没有配件
  let cnt = n != null ? n : (Math.random() < 0.3 ? 1 : 2);
  cnt = Math.min(cnt, ATTS_IDS.length);
  const pool = ATTS_IDS.slice(), out = [];
  for (let k = 0; k < 4 && out.length < cnt; k++) out.push(pool.splice(rndInt(0, pool.length - 1), 1)[0]);
  return out;
}
// 按配件 + 瞄具生成“强化后的武器定义”克隆（不改动 WMAP 原始数据）
function attWdef(wid, atts, optic) {
  const base = WMAP[wid]; if (!base) return null;
  const w = Object.assign({}, base);
  w.baseId = base.id; w.atts = (atts || []).slice();
  const r2 = v => Math.round(v * 100) / 100;
  // 瞄具：未指定时狙击枪默认高倍镜（保持原倍率），其它默认机瞄
  const opId = OPTICS[optic] ? optic : (base.melee ? 'iron' : (base.zoom > 2 ? 'sniper' : 'iron'));
  const op = OPTICS[opId];
  w.optic = opId; w.opticName = op.short;
  if (!base.melee) {
    w.zoom = r2(Math.min(9, (base.zoom || 1) * (base.zoom > 2 ? op.zmulScope : op.zmul)));
    w.ads = r2(w.ads * op.ads);
    w.spread = r2(w.spread * op.spread);
  }
  for (const a of w.atts) {
    if (a === 'extmag') { w.mag = Math.max(1, Math.round(w.mag * 1.4)); w.res = Math.round(w.res * 1.15); }
    else if (a === 'quickmag') w.reload = r2(w.reload * 0.72);
    else if (a === 'foregrip') { w.recoil = r2(w.recoil * 0.78); w.spread = r2(w.spread * 0.9); }
    else if (a === 'laser') w.spread = r2(w.spread * 0.8);
    else if (a === 'brake') w.recoil = r2(w.recoil * 0.82);
    else if (a === 'heavybarrel') { w.dmg = Math.round(w.dmg * 1.14); w.spread = r2(w.spread * 0.94); }
    else if (a === 'tactstock') { w.spread = r2(w.spread * 0.88); w.ads = r2(w.ads * 0.85); }
    else if (a === 'reddot') { w.ads = r2(w.ads * 0.84); w.spread = r2(w.spread * 0.94); }
    else {
      // 第 56 批：枪械改装配件（枪口 / 枪管 / 握把 / 弹夹 / 枪托）通用效果应用
      const ga = GS_ATTS[a];
      if (ga && ga.fx) {
        const fx = ga.fx;
        if (fx.dmg != null) w.dmg = Math.max(1, Math.round(w.dmg * fx.dmg));
        if (fx.mag != null) w.mag = Math.max(1, Math.round(w.mag * fx.mag));
        if (fx.res != null) w.res = Math.max(1, Math.round(w.res * fx.res));
        if (fx.recoil != null) w.recoil = r2(w.recoil * fx.recoil);
        if (fx.spread != null) w.spread = r2(w.spread * fx.spread);
        if (fx.reload != null) w.reload = r2(w.reload * fx.reload);
        if (fx.ads != null) w.ads = r2(w.ads * fx.ads);
      }
    }
  }
  w.attName = w.atts.map(id => (ATTS[id] || GS_ATTS[id]) ? (ATTS[id] || GS_ATTS[id]).short : '').filter(Boolean).join('·');
  return w;
}
G.rollAtts = rollAtts; G.attWdef = attWdef;

const PERKS = [
  { id: 'sprint', name: '轻装', desc: '移动速度 +14%' },
  { id: 'ghost', name: '幽灵', desc: '不被无人机侦测' },
  { id: 'tough', name: '铁壁', desc: '受到伤害 -12%' },
  { id: 'fast', name: '快手', desc: '换弹速度 +30%' },
  { id: 'scout', name: '侦查', desc: '敌方开火时短暂标记' },
  { id: 'medic', name: '战地医疗', desc: '脱战回血速度 +80%' },
  { id: 'deadeye', name: '神射', desc: '瞄准散布 -20%' },
  { id: 'runner', name: '疾行', desc: '冲刺速度 +22%，跳更高' },
  /* ---- 第 9 批：新增 10 个被动技能（共 18 个，可同时装备 4 个；人机每局随机 4 个，玩家与机械同效） ---- */
  { id: 'vulture', name: '拾荒者', desc: '击杀敌人回复 10 生命并补充备弹，弹药掉落更慷慨' },
  { id: 'blast', name: '防爆服', desc: '受到爆炸伤害 -35%' },
  { id: 'marksman', name: '精确射手', desc: '后坐力 -25%，移动射击散布 -15%' },
  { id: 'quickhand', name: '快投手', desc: '致命 / 战术投掷物冷却 -30%' },
  { id: 'armorer', name: '军需官', desc: '开局额外获得 25 点护甲，主武器弹匣 +15%' },
  { id: 'adrenaline', name: '肾上腺素', desc: '击杀后 3 秒内移速 +18% 并持续回血' },
  { id: 'executioner', name: '处决者', desc: '对生命低于 35% 的敌人伤害 +25%' },
  { id: 'hardline', name: '战地通信', desc: '连杀奖励所需击杀 -20%，对局经验 +10%' },
  { id: 'stealth', name: '潜行者', desc: '被敌人发现的视距 -25%，脚步更轻' },
  { id: 'lastStand', name: '背水一战', desc: '受到致命伤害时保留 1 点生命并短暂无敌（每局 1 次）' },
  /* ---- 第 59 批：新增 10 个被动技能（共 28 个，可同时装备 4 个；玩家与其他角色同效，均已接入实战计算） ---- */
  { id: 'bastion', name: '壁垒', desc: '最大生命值 +20' },
  { id: 'plates', name: '复合插板', desc: '受到的子弹伤害 -10%' },
  { id: 'stabilizer', name: '稳定器', desc: '后坐力 -18%，开镜散布 -8%' },
  { id: 'sleight', name: '战术速拔', desc: '切枪速度 +35%，开镜速度 +10%' },
  { id: 'supply', name: '弹药补给', desc: '弹匣容量 +10%，备弹 +30%' },
  { id: 'vengeance', name: '复仇怒火', desc: '受伤后 2.5 秒内对敌伤害 +18%' },
  { id: 'demolitionist', name: '爆破专家', desc: '造成的爆炸伤害 +22%，投掷物冷却 -15%' },
  { id: 'hardbody', name: '硬骨头', desc: '生命低于 35% 时受到的伤害 -20%' },
  { id: 'vitality', name: '生命活力', desc: '脱战 1.8 秒即开始回血，回血速度 +15%' },
  { id: 'killerTempo', name: '杀戮节奏', desc: '击杀后 4 秒内换弹速度 +25%、移速 +8%' }
];
function rollPerks(n) {
  n = Math.max(1, Math.min(PERKS.length, n || 4));
  const pool = PERKS.map(p => p.id), out = [];
  for (let i = 0; i < n; i++) out.push(pool.splice(rndInt(0, pool.length - 1), 1)[0]);
  return out;
}
G.rollPerks = rollPerks;
G.perkOf = function (a, id) { return !!(a && a.perks && a.perks.indexOf(id) >= 0); };
const LETHALS = [
  { id: 'frag', name: '破片手雷', desc: '范围爆炸，可反弹', cd: 30 },
  { id: 'incend', name: '燃烧瓶', desc: '燃烧区域持续伤害', cd: 32 },
  { id: 'semtex', name: '粘性炸药', desc: '粘附爆炸，高伤害', cd: 34 },
  { id: 'he', name: '高爆手雷', desc: '大范围高爆，伤害与半径都更高', cd: 36 },
  { id: 'cluster', name: '集束手雷', desc: '炸开后分裂 5 枚子弹药二次爆炸', cd: 38 },
  { id: 'thermite', name: '铝热剂手雷', desc: '点燃大片高温铝热区，持续灼烧', cd: 36 },
  { id: 'empnade', name: '电磁脉冲雷', desc: '致盲范围内敌人并瘫痪其无人机与炮塔', cd: 40 },
  { id: 'gas', name: '毒气手雷', desc: '释放大范围毒气云，持续毒伤敌人', cd: 34 },
  /* ---- 第 9 批：新增 10 个致命投掷物（共 18 个，全部带专属特效，人机随机也使用） ---- */
  { id: 'napalm', name: '凝固汽油弹', desc: '超大面积汽油火海，长时间持续灼烧', cd: 42 },
  { id: 'whitephos', name: '白磷弹', desc: '白磷焰区：刺眼白光 + 高额持续灼烧', cd: 40 },
  { id: 'plasma', name: '等离子手雷', desc: '等离子爆裂并残留紫色等离子场', cd: 38 },
  { id: 'cryo', name: '液氮冷冻弹', desc: '冰霜区：减速 45% 并持续冻伤', cd: 36 },
  { id: 'acid', name: '强酸腐蚀弹', desc: '强酸池持续腐蚀范围内的敌人', cd: 36 },
  { id: 'sonic', name: '声波震爆弹', desc: '声波冲击：大范围减速、致盲并造成少量伤害', cd: 38 },
  { id: 'tesla', name: '特斯拉电球', desc: '持续释放连锁闪电，同时电击多名敌人', cd: 40 },
  { id: 'magnetic', name: '磁吸集束雷', desc: '炸开 7 枚磁吸子弹药，覆盖范围更大', cd: 40 },
  { id: 'demolition', name: '攻坚炸药包', desc: '超远引信大范围高爆，攻坚拆掩体利器', cd: 44 },
  { id: 'swarm', name: '蜂群炸弹', desc: '释放 9 枚蜂群子弹药，地毯式连环爆炸', cd: 42 },
  /* ---- 第 59 批：新增 10 个致命投掷物（共 28 个，均带专属特效与范围效果，其他角色随机池同步） ---- */
  { id: 'sunfire', name: '日冕火球弹', desc: '爆裂火球重创范围敌人，并留下日冕火域持续灼烧', cd: 40 },
  { id: 'thunder', name: '惊雷震撼弹', desc: '大范围雷暴冲击：伤害、减速并致盲范围内敌人', cd: 38 },
  { id: 'inferno', name: '炼狱燃烧弹', desc: '超大范围炼狱火海，持续灼烧时间更长', cd: 44 },
  { id: 'frost', name: '极寒冰封弹', desc: '极寒区域冻结敌人：大幅减速并持续冻伤', cd: 38 },
  { id: 'oxalic', name: '草酸腐蚀弹', desc: '强腐蚀酸池，持续摧毁护甲并造成范围伤害', cd: 38 },
  { id: 'bomblets', name: '子母爆裂雷', desc: '炸开 6 枚子母弹，覆盖更广的连环爆炸', cd: 42 },
  { id: 'gravity', name: '重力坍缩弹', desc: '重力场牵制范围内敌人，使其大幅减速并持续受伤', cd: 42 },
  { id: 'gauss', name: '磁暴手雷', desc: '爆炸后残留磁暴电场，持续释放连锁电弧', cd: 40 },
  { id: 'tremor', name: '震荡冲击雷', desc: '十米震荡波：击退减速并震慑范围内敌人', cd: 38 },
  { id: 'fusion', name: '聚变核心弹', desc: '超大型聚变爆心，毁灭性高爆伤害与冲击范围', cd: 48 }
];
const TACTICALS = [
  { id: 'flash', name: '闪光弹', desc: '致盲敌人 2.5 秒', cd: 28 },
  { id: 'smoke', name: '烟雾弹', desc: '制造烟幕遮蔽视线', cd: 26 },
  { id: 'stun', name: '震撼弹', desc: '减速并使敌人失去准头', cd: 30 },
  /* ---- 第 9 批：新增 10 个战术投掷物（共 13 个，全部带专属特效与战术效果，人机随机也使用） ---- */
  { id: 'smoke_conc', name: '重型烟雾弹', desc: '超大范围浓烟，持续 12 秒封锁视线', cd: 30 },
  { id: 'trophy', name: '主动防御弹', desc: '展开 9 秒拦截力场，自动击落敌方飞行投掷物', cd: 34 },
  { id: 'sonar', name: '声呐扫描弹', desc: '声呐脉冲标记 26 米内敌人 8 秒（小地图显示）', cd: 32 },
  { id: 'decoy', name: '诱饵弹', desc: '模拟枪声，吸引附近敌人前来调查 6 秒', cd: 28 },
  { id: 'tear', name: '催泪瓦斯弹', desc: '催泪烟团：减速并持续干扰敌人视线', cd: 32 },
  { id: 'flare', name: '照明弹', desc: '升空强光照明，标记 18 米内敌人 7 秒', cd: 30 },
  { id: 'taser', name: '电击地雷', desc: '布设 18 秒电击陷阱，触发后麻痹并伤害敌人', cd: 34 },
  { id: 'barrier', name: '防爆护盾', desc: '展开 9 秒防爆力场，范围内友军爆炸伤害 -75%', cd: 36 },
  { id: 'motion', name: '动作感应器', desc: '持续 10 秒探测 14 米内移动敌人并显示在小地图', cd: 30 },
  { id: 'firewall', name: '烈焰封锁弹', desc: '小型燃烧封锁区，持续 4.5 秒阻挡通路的敌人', cd: 34 }
];
G.PERKS = PERKS; G.LETHALS = LETHALS; G.TACTICALS = TACTICALS;

/* ------------------------------ 第 16 批：100 款枪械皮肤（含 16 款二次元） ------------------------------ */
// [名称, 分类, 品质, 像素图案, 主色 a, 副色 b, 金属色 c, 强调色 d]
const SKIN_DEFS = [
  ['丛林迷彩', '迷彩', 'common', 'camo', 0x4c5e3a, 0x2b3822, 0x161c12, 0x9fe36a],
  ['沙漠迷彩', '迷彩', 'common', 'camo', 0xb99a63, 0x7a6038, 0x3a2e1c, 0xffd470],
  ['雪地迷彩', '迷彩', 'rare', 'camo', 0xdfe8ef, 0x9fb2c0, 0x4a5a66, 0x7fe4ff],
  ['城市数码', '迷彩', 'rare', 'digit', 0x6a737b, 0x39424a, 0x1a1f24, 0xff7a5a],
  ['夜战迷彩', '迷彩', 'rare', 'camo', 0x2c3440, 0x1a2028, 0x0c1014, 0x63e2ff],
  ['丛林毒蛇', '迷彩', 'epic', 'digit', 0x3b6a3f, 0x1d3a24, 0x101f14, 0xd4ff4a],
  ['极地狼纹', '迷彩', 'rare', 'camo', 0xcfd6de, 0x8894a0, 0x3c4650, 0xa8e8ff],
  ['沼泽猎人', '迷彩', 'common', 'leaf', 0x545c38, 0x333a20, 0x161a0e, 0xc6e05a],
  ['火山灰', '迷彩', 'common', 'camo', 0x4a4644, 0x2b2826, 0x121110, 0xff7a3c],
  ['沙漠之蝎', '迷彩', 'epic', 'digit', 0xc2a26a, 0x80673c, 0x3c2e18, 0xffb03c],
  ['霓虹青', '炫彩', 'rare', 'neon', 0x123a4a, 0x0c2530, 0x08161c, 0x3cffe0],
  ['霓虹粉', '炫彩', 'rare', 'neon', 0x4a1c3a, 0x2c1024, 0x180a14, 0xff5fc8],
  ['毒液紫', '炫彩', 'epic', 'neon', 0x2f1c4a, 0x1c1030, 0x0e081c, 0xb56cff],
  ['熔岩橙', '炫彩', 'epic', 'neon', 0x4a2412, 0x2c140a, 0x180a06, 0xff8a2c],
  ['极光', '炫彩', 'epic', 'wave', 0x123c38, 0x0c2428, 0x081418, 0x63ffc8],
  ['赛博蓝', '炫彩', 'rare', 'wave', 0x102a4a, 0x0a1a30, 0x060e1c, 0x3aa8ff],
  ['电光黄', '炫彩', 'rare', 'stripe', 0x3a3410, 0x221e0a, 0x121006, 0xffe63c],
  ['西瓜红', '炫彩', 'common', 'stripe', 0x4a1a1c, 0x2c0e10, 0x180808, 0xff5a6a],
  ['薄荷绿', '炫彩', 'common', 'stripe', 0x1c4a3c, 0x102c24, 0x081a14, 0x7dffc0],
  ['激光紫', '炫彩', 'legend', 'rainbow', 0x2c1a4a, 0x1a0e2c, 0x0e0818, 0xd06cff],
  ['黄金', '金属', 'legend', 'gold', 0xc79a2c, 0x8a6418, 0x4a3410, 0xffe27a],
  ['黑金', '金属', 'epic', 'gold', 0x24221e, 0x141210, 0x0a0908, 0xffc84a],
  ['玫瑰金', '金属', 'epic', 'gold', 0xd08a7a, 0x96574a, 0x50302a, 0xffc0a8],
  ['白金', '金属', 'legend', 'gold', 0xd8dde2, 0x9aa4ac, 0x505a62, 0xffffff],
  ['赤铜', '金属', 'rare', 'gold', 0xb06a3a, 0x744020, 0x3c2010, 0xffb878],
  ['钛合金', '金属', 'rare', 'carbon', 0x8a949c, 0x5a646c, 0x2a3238, 0x9fe8ff],
  ['黑曜石', '金属', 'epic', 'carbon', 0x22262c, 0x14171c, 0x08090c, 0x9b6cff],
  ['龙鳞金', '金属', 'legend', 'gold', 0x3a2410, 0x8a5a18, 0x1c1208, 0xffb03c],
  ['秘银', '金属', 'rare', 'carbon', 0xb8c4cc, 0x7a8892, 0x3c4850, 0x8fe6ff],
  ['星耀', '金属', 'legend', 'gold', 0x1c2040, 0x2c3470, 0x0c0e20, 0xffe66a],
  ['樱吹雪', '二次元', 'epic', 'sakura', 0xffd6e4, 0xff8fb8, 0x8a4a66, 0xff5f9f],
  ['星野梦', '二次元', 'epic', 'stars', 0x2a2a66, 0x6a6cf0, 0x14143a, 0xffe66a],
  ['猫娘耳', '二次元', 'legend', 'cat', 0xffe6f0, 0xff7fb0, 0x5a2a44, 0xff5fa8],
  ['紫电少女', '二次元', 'epic', 'eyes', 0xe6dcff, 0x8f6cff, 0x3a2a66, 0xd08aff],
  ['初恋粉', '二次元', 'rare', 'heart', 0xffe0ea, 0xff9cc0, 0x7a3a54, 0xff4f8f],
  ['水手服', '二次元', 'rare', 'stripe', 0xf2f6ff, 0x3a5fa8, 0x1a2c54, 0xff5a6a],
  ['魔法少女', '二次元', 'legend', 'stars', 0xffd8f0, 0xff6cc8, 0x6a2a5a, 0xffe66a],
  ['天使白', '二次元', 'epic', 'sakura', 0xf6f8ff, 0xcfdcff, 0x6a7a9a, 0xffe27a],
  ['恶魔黑', '二次元', 'legend', 'eyes', 0x1c1426, 0x6a2a8a, 0x0c0812, 0xff4a6a],
  ['女仆装', '二次元', 'epic', 'ribbon', 0x26222a, 0xf2f2f6, 0x101014, 0xff7fb0],
  ['和风樱', '二次元', 'epic', 'sakura', 0xf8e2d8, 0xe86a8a, 0x5a2434, 0xffd24a],
  ['洛丽塔', '二次元', 'epic', 'ribbon', 0xf0d8ea, 0x8a4a7a, 0x3a1c34, 0xffd86a],
  ['蝴蝶结', '二次元', 'rare', 'ribbon', 0xffe2ee, 0x63a8ff, 0x28507a, 0xff6ca8],
  ['清凉夏日', '二次元', 'rare', 'wave', 0x9fe6ff, 0x3aa8e0, 0x144a6a, 0xffe66a],
  ['赛博女侠', '二次元', 'legend', 'eyes', 0x1c2a3a, 0x3ad7ff, 0x0c141c, 0xff5fc8],
  ['草莓牛奶', '二次元', 'epic', 'candy', 0xffe6ec, 0xff7a9a, 0x7a3a4a, 0xff3a6a],
  ['马卡龙', '甜点', 'rare', 'candy', 0xffe0e8, 0xa8e6d0, 0x5a8a7a, 0xffb0c8],
  ['棉花糖', '甜点', 'rare', 'candy', 0xffe8f8, 0xb0c8ff, 0x6a78a8, 0xff9fd0],
  ['棒棒糖', '甜点', 'epic', 'candy', 0xffd0dc, 0xff5a8a, 0x7a2a44, 0x7dffd0],
  ['奶油蛋糕', '甜点', 'epic', 'candy', 0xfff0d8, 0xffc46a, 0x8a5a2a, 0xff5a8a],
  ['棋盘格', '几何', 'common', 'checker', 0x2a2e34, 0xc8ced6, 0x14171c, 0xffb03c],
  ['斜纹', '几何', 'common', 'stripe', 0x2c3038, 0x8a94a0, 0x14171c, 0x63e2ff],
  ['蜂窝', '几何', 'rare', 'hex', 0x2c3024, 0xffc43c, 0x14160e, 0xffe27a],
  ['电路', '几何', 'epic', 'circuit', 0x10261c, 0x1c4a34, 0x081410, 0x63ffb0],
  ['像素块', '几何', 'epic', 'checker', 0x3a2c6a, 0xff6cc8, 0x18102c, 0x63e2ff],
  ['菱形', '几何', 'rare', 'checker', 0x1c3444, 0x63c8e0, 0x0c1a24, 0xffe27a],
  ['波普', '几何', 'rare', 'stripe', 0xffd84a, 0xff4a6a, 0x6a2a1a, 0x3a6aff],
  ['故障风', '几何', 'epic', 'digit', 0x1c1c24, 0x3c2a5a, 0x0c0c12, 0xff4ad0],
  ['网格', '几何', 'common', 'grid', 0x20242c, 0x4a5560, 0x0e1014, 0x7dff8a],
  ['迷彩方块', '几何', 'common', 'digit', 0x3a4a3a, 0x8a5a3a, 0x1c241c, 0xffd470],
  ['烈焰', '元素', 'epic', 'flame', 0x4a1608, 0xff6a1a, 0x1c0a04, 0xffd24a],
  ['寒冰', '元素', 'epic', 'ice', 0x9fd8f0, 0xdff6ff, 0x2c5a78, 0x63e2ff],
  ['雷电', '元素', 'epic', 'bolt', 0x1c1c2c, 0xffe23c, 0x0c0c14, 0xfff27a],
  ['毒液', '元素', 'epic', 'flame', 0x1a3a12, 0x7dff2c, 0x0c1c08, 0xc6ff3c],
  ['暗影', '元素', 'rare', 'hex', 0x16161c, 0x3c3c50, 0x08080c, 0x9b6cff],
  ['血月', '元素', 'legend', 'hex', 0x3a0e14, 0xff3a4a, 0x1c060a, 0xff7a8a],
  ['森罗', '元素', 'rare', 'leaf', 0x1e3a1c, 0x63a83c, 0x0c1c0c, 0xd4ff5a],
  ['风暴', '元素', 'rare', 'wave', 0x2a3a4a, 0x7a9ab8, 0x121c24, 0xffe66a],
  ['水晶', '元素', 'legend', 'ice', 0xc0f0e8, 0x7fd8e0, 0x2c5a66, 0xff8fe0],
  ['沙暴', '元素', 'rare', 'camo', 0xa88a52, 0x6a5430, 0x2c2214, 0xffd470],
  ['新年红', '节日', 'legend', 'gold', 0x9a1a1c, 0xffd24a, 0x3c0a0a, 0xffe27a],
  ['春节金', '节日', 'legend', 'gold', 0xc41e20, 0xffb02c, 0x4a0e0e, 0xffe88a],
  ['圣诞雪花', '节日', 'epic', 'snow', 0x1c3a2a, 0xd82a2a, 0x0c1c14, 0xffffff],
  ['万圣节', '节日', 'epic', 'skull', 0x2c1c10, 0xff7a1a, 0x120c06, 0x9bff3c],
  ['情人节', '节日', 'epic', 'heart', 0x5a1430, 0xff5f8f, 0x260a16, 0xffc0d0],
  ['复活节', '节日', 'rare', 'candy', 0xe8f0d8, 0x8fd86a, 0x4a6a3a, 0xff8fc0],
  ['中秋节', '节日', 'epic', 'gold', 0x1c2244, 0xffd24a, 0x0c1020, 0xfff2b0],
  ['樱花季', '节日', 'epic', 'sakura', 0xffdcea, 0xff8fb8, 0x8a4a66, 0xffe27a],
  ['星空夜', '节日', 'epic', 'stars', 0x101a3a, 0x3a5ac8, 0x060a18, 0xffe66a],
  ['烟火祭', '节日', 'legend', 'wave', 0x26143c, 0xff6ca8, 0x100820, 0xffd24a],
  ['三角洲', '战术', 'rare', 'digit', 0x4a5240, 0x2c3024, 0x141810, 0xff8a3c],
  ['夜鹰', '战术', 'rare', 'carbon', 0x1c222c, 0x3a4450, 0x0a0e12, 0x63e2ff],
  ['幽灵', '战术', 'epic', 'carbon', 0x232829, 0x4a5254, 0x0e1012, 0xd8f0ff],
  ['狼群', '战术', 'rare', 'camo', 0x42484e, 0x22262a, 0x0e1012, 0xffb03c],
  ['赤焰', '战术', 'epic', 'stripe', 0x2c1c1a, 0xc83a2c, 0x140c0a, 0xffb03c],
  ['蓝隼', '战术', 'epic', 'stripe', 0x182c44, 0x3a8ad8, 0x0a1622, 0x63e2ff],
  ['沙暴阵营', '战术', 'rare', 'camo', 0x5a4a2a, 0xffd24a, 0x2a2214, 0xffe27a],
  ['钢铁', '战术', 'common', 'carbon', 0x5a646c, 0x2a3036, 0x14181c, 0xc8d0d8],
  ['猎人', '战术', 'common', 'leaf', 0x3c3a26, 0x8a6a3a, 0x1a180e, 0xffd470],
  ['特勤', '战术', 'rare', 'stripe', 0x1c1e24, 0x3c4452, 0x0a0c10, 0xff4a5a],
  ['深渊', '暗黑', 'epic', 'hex', 0x0c1424, 0x1c3a6a, 0x04080e, 0x3a8aff],
  ['冥王', '暗黑', 'epic', 'skull', 0x1a1024, 0x6a2a8a, 0x0a0610, 0xb56cff],
  ['死神', '暗黑', 'legend', 'skull', 0x141414, 0xdcdcdc, 0x060606, 0xff3a3a],
  ['暗影猎手', '暗黑', 'rare', 'hex', 0x161a14, 0x3c4a34, 0x080a06, 0x9bff3c],
  ['黑寡妇', '暗黑', 'epic', 'hex', 0x1a1218, 0x7a1a2c, 0x0a0608, 0xff3a5a],
  ['幽灵船', '暗黑', 'epic', 'carbon', 0x16201e, 0x3a5a54, 0x080e0c, 0x7dffe0],
  ['诅咒', '暗黑', 'epic', 'bolt', 0x1c1408, 0x8a5a1a, 0x0c0a04, 0x9bff3c],
  ['午夜', '暗黑', 'rare', 'blood', 0x101424, 0x2c3a66, 0x06080e, 0xffe66a],
  ['血刃', '暗黑', 'legend', 'blood', 0x2c0c10, 0xd82a3a, 0x120608, 0xff6a7a],
  ['骸骨', '暗黑', 'epic', 'skull', 0x26221c, 0xd8ccb0, 0x100e0a, 0xffb03c]
];
/* ---------- 第 25 批：新增 20 款枪械皮肤（10 款静态 + 10 款动态流光 / 呼吸 / 脉冲；玩家可装备、人机随机） ---------- */
const SKIN_DEFS_EXTRA = [
  // 静态 10 款
  ['熔岩金鳞', '元素', 'legend', 'flame', 0x2a1208, 0xff5a1a, 0x120604, 0xffd24a],
  ['冰晶蔷薇', '二次元', 'epic', 'ice', 0xdff4ff, 0x6fb8e8, 0x2a5878, 0xff8fc0],
  ['赤焰龙纹', '节日', 'legend', 'flame', 0x4a0e0c, 0xff3a1a, 0x1a0606, 0xffc84a],
  ['极夜星轨', '元素', 'legend', 'stars', 0x0c1430, 0x3a6cff, 0x060a1c, 0xffe66a],
  ['黄金时代', '金属', 'legend', 'gold', 0x3a2a0a, 0xd8a028, 0x1c1204, 0xffe08a],
  ['暗夜紫罗兰', '暗黑', 'epic', 'hex', 0x1a1030, 0x7a4aff, 0x0c0818, 0xd0a0ff],
  ['像素勇者', '二次元', 'epic', 'digit', 0x1c2a4a, 0x4ad8ff, 0x0a1222, 0xff6cc8],
  ['樱花刀语', '二次元', 'legend', 'sakura', 0xfff0f6, 0xff7fa8, 0x7a3a54, 0xff4f8f],
  ['雪境迷彩', '战术', 'rare', 'snow', 0xe8f0f8, 0x8aa8c0, 0x3a5068, 0x8fe6ff],
  ['糖果派对', '甜点', 'epic', 'candy', 0xffe0f0, 0x7ad8c0, 0x4a7070, 0xff6ca8],
  // 动态 10 款（第 9 项为动态特效类型：aurora 极光流转 / pulse 呼吸脉冲 / flow 流光扫描 / strobe 频闪充能）
  ['极光流转', '炫彩', 'legend', 'wave', 0x0c2a3a, 0x3affd0, 0x06141c, 0xff6ce0, 'aurora'],
  ['熔金脉冲', '元素', 'legend', 'hex', 0x3a1c08, 0xff8a2a, 0x180a04, 0xffd24a, 'pulse'],
  ['霓虹心跳', '二次元', 'legend', 'heart', 0x2a1030, 0xff4fa8, 0x120818, 0x63e2ff, 'pulse'],
  ['量子流光', '几何', 'epic', 'circuit', 0x0c1c2a, 0x2a8aff, 0x06101a, 0x63ffd0, 'flow'],
  ['烈焰呼吸', '元素', 'epic', 'flame', 0x3a1206, 0xff5a1a, 0x180804, 0xffe066, 'pulse'],
  ['星环梦域', '二次元', 'legend', 'stars', 0x141038, 0x6a5cff, 0x080620, 0xff8fe0, 'aurora'],
  ['雷暴充能', '元素', 'legend', 'bolt', 0x141428, 0xffe23c, 0x080814, 0x9fd8ff, 'strobe'],
  ['赛博脉冲', '炫彩', 'epic', 'grid', 0x0c1420, 0x3ad7ff, 0x060a10, 0xff5fc8, 'flow'],
  ['新年焰火', '节日', 'legend', 'gold', 0x4a0c0c, 0xffb02c, 0x1c0606, 0xffe66a, 'strobe'],
  ['深海幻境', '元素', 'epic', 'wave', 0x081c2a, 0x2ac8d8, 0x041018, 0x8fe6ff, 'flow']
];
/* ---------- 第 31 批：新增 200 款枪械皮肤（100 款二次元动漫 + 100 款不同主题；动态 100 + 静态 100；玩家可装备 / 人机随机） ---------- */
const SKIN_DEFS_B31 = [
  ['星野初雪', '二次元', 'epic', 'stars', 0xd8c4ff, 0x7b5ce0, 0x231445, 0xff9ad8, 'aurora'],
  ['月见兔姬', '二次元', 'legend', 'moon', 0xe0f8ff, 0x78c4f0, 0x1c4668, 0xffffff],
  ['樱华乱舞', '二次元', 'rare', 'sakura', 0xe8b8ff, 0x8a3fc0, 0x240a3a, 0xffd66a, 'flow'],
  ['白狐神社', '二次元', 'legend', 'fox', 0xffb8cc, 0xe64572, 0x4a1228, 0xfff0b0],
  ['苍蓝星语', '二次元', 'epic', 'moon', 0xffd0a8, 0xff7f50, 0x5a1e2a, 0xfff2c0, 'pulse'],
  ['紫苑幻梦', '二次元', 'epic', 'moon', 0xa0f0ff, 0x1f8fb8, 0x062838, 0xfff0a0],
  ['粉桃心事', '二次元', 'legend', 'ribbon', 0xffe6a8, 0xe0a43a, 0x4a2e10, 0xfff8e0, 'strobe'],
  ['薄荷猫语', '二次元', 'rare', 'cat', 0xc2b0ff, 0x5e3bd0, 0x150a3a, 0x8affea],
  ['金丝雀梦', '二次元', 'legend', 'sakura', 0xffe0f0, 0xff70b0, 0x6a2450, 0x8affd8, 'aurora'],
  ['夜樱刀影', '二次元', 'epic', 'sakura', 0x8fa6ff, 0x2d3f9e, 0x090e30, 0xffd86a],
  ['天使光环', '二次元', 'epic', 'halo', 0xfff0f5, 0xff8db8, 0x6a2a4a, 0xffe27a, 'flow'],
  ['小恶魔尾', '二次元', 'legend', 'eyes', 0xff9ecb, 0x7a4ac8, 0x2a1445, 0xffe27a],
  ['魔法星杖', '二次元', 'rare', 'stars', 0xffc0a0, 0xff6a4a, 0x4a1a14, 0xffe9a8, 'pulse'],
  ['水手银河', '二次元', 'legend', 'moon', 0xd8ff9a, 0x4fc46a, 0x0e2a1a, 0x7affff],
  ['女仆茶会', '二次元', 'epic', 'ribbon', 0x9fe8ff, 0x2f7de0, 0x0c2448, 0xffe66a, 'strobe'],
  ['和服千鹤', '二次元', 'epic', 'candy', 0xb4ffd0, 0x1fa36a, 0x073020, 0xffe66a],
  ['哥特蔷薇', '二次元', 'legend', 'sakura', 0xc8e8ff, 0x5f8cff, 0x141c5a, 0xffd0f0, 'aurora'],
  ['缎带物语', '二次元', 'rare', 'stars', 0xa8ffd6, 0x2fb58a, 0x0a3028, 0xfff2a0],
  ['猫耳咖啡', '二次元', 'legend', 'fox', 0xffb0ec, 0xc63bb0, 0x3a0e36, 0xfff0aa, 'flow'],
  ['狐面祭典', '二次元', 'epic', 'cat', 0xffd8cc, 0xd8846e, 0x4a2420, 0xfff0c0],
  ['天蓝海风', '二次元', 'epic', 'wave', 0xd8c4ff, 0x7b5ce0, 0x231445, 0xff9ad8, 'pulse'],
  ['夏祭苹果糖', '二次元', 'legend', 'heart', 0xe0f8ff, 0x78c4f0, 0x1c4668, 0xffffff],
  ['草莓大福', '二次元', 'rare', 'stripe', 0xe8b8ff, 0x8a3fc0, 0x240a3a, 0xffd66a, 'strobe'],
  ['抹茶团子', '二次元', 'legend', 'snow', 0xffb8cc, 0xe64572, 0x4a1228, 0xfff0b0],
  ['可可棉花', '二次元', 'epic', 'sakura', 0xffd0a8, 0xff7f50, 0x5a1e2a, 0xfff2c0, 'aurora'],
  ['柚子汽水', '二次元', 'epic', 'heart', 0xa0f0ff, 0x1f8fb8, 0x062838, 0xfff0a0],
  ['蜜桃冰沙', '二次元', 'legend', 'stripe', 0xffe6a8, 0xe0a43a, 0x4a2e10, 0xfff8e0, 'flow'],
  ['蓝莓慕斯', '二次元', 'rare', 'snow', 0xc2b0ff, 0x5e3bd0, 0x150a3a, 0x8affea],
  ['樱花奶盖', '二次元', 'legend', 'sakura', 0xffe0f0, 0xff70b0, 0x6a2450, 0x8affd8, 'pulse'],
  ['香草布丁', '二次元', 'epic', 'heart', 0x8fa6ff, 0x2d3f9e, 0x090e30, 0xffd86a],
  ['星尘列车', '二次元', 'epic', 'stars', 0xfff0f5, 0xff8db8, 0x6a2a4a, 0xffe27a, 'strobe'],
  ['云上鲸歌', '二次元', 'legend', 'snow', 0xff9ecb, 0x7a4ac8, 0x2a1445, 0xffe27a],
  ['月下花火', '二次元', 'rare', 'sakura', 0xffc0a0, 0xff6a4a, 0x4a1a14, 0xffe9a8, 'aurora'],
  ['极光少女', '二次元', 'legend', 'stars', 0xd8ff9a, 0x4fc46a, 0x0e2a1a, 0x7affff],
  ['天空之境', '二次元', 'epic', 'moon', 0x9fe8ff, 0x2f7de0, 0x0c2448, 0xffe66a, 'flow'],
  ['幻彩蝶翼', '二次元', 'epic', 'ribbon', 0xb4ffd0, 0x1fa36a, 0x073020, 0xffe66a],
  ['湖心镜月', '二次元', 'legend', 'stars', 0xc8e8ff, 0x5f8cff, 0x141c5a, 0xffd0f0, 'pulse'],
  ['银河邮差', '二次元', 'rare', 'moon', 0xa8ffd6, 0x2fb58a, 0x0a3028, 0xfff2a0],
  ['流星许愿', '二次元', 'legend', 'stars', 0xffb0ec, 0xc63bb0, 0x3a0e36, 0xfff0aa, 'strobe'],
  ['朝露花冠', '二次元', 'epic', 'sakura', 0xffd8cc, 0xd8846e, 0x4a2420, 0xfff0c0],
  ['苍龙巫女', '二次元', 'epic', 'dragon', 0xd8c4ff, 0x7b5ce0, 0x231445, 0xff9ad8, 'aurora'],
  ['朱雀剑姬', '二次元', 'legend', 'flame', 0xe0f8ff, 0x78c4f0, 0x1c4668, 0xffffff],
  ['白虎神使', '二次元', 'rare', 'bolt', 0xe8b8ff, 0x8a3fc0, 0x240a3a, 0xffd66a, 'flow'],
  ['玄武盾娘', '二次元', 'legend', 'ribbon', 0xffb8cc, 0xe64572, 0x4a1228, 0xfff0b0],
  ['九尾狐火', '二次元', 'epic', 'cat', 0xffd0a8, 0xff7f50, 0x5a1e2a, 0xfff2c0, 'pulse'],
  ['天狗疾风', '二次元', 'epic', 'flame', 0xa0f0ff, 0x1f8fb8, 0x062838, 0xfff0a0],
  ['雪女霜华', '二次元', 'legend', 'ribbon', 0xffe6a8, 0xe0a43a, 0x4a2e10, 0xfff8e0, 'strobe'],
  ['阴阳纸鹤', '二次元', 'rare', 'candy', 0xc2b0ff, 0x5e3bd0, 0x150a3a, 0x8affea],
  ['神社铃音', '二次元', 'legend', 'sakura', 0xffe0f0, 0xff70b0, 0x6a2450, 0x8affd8, 'aurora'],
  ['千本樱花', '二次元', 'epic', 'sakura', 0x8fa6ff, 0x2d3f9e, 0x090e30, 0xffd86a],
  ['赛博偶像', '二次元', 'epic', 'circuit', 0xfff0f5, 0xff8db8, 0x6a2a4a, 0xffe27a, 'flow'],
  ['电子歌姬', '二次元', 'legend', 'grid', 0xff9ecb, 0x7a4ac8, 0x2a1445, 0xffe27a],
  ['机甲少女', '二次元', 'rare', 'eyes', 0xffc0a0, 0xff6a4a, 0x4a1a14, 0xffe9a8, 'pulse'],
  ['像素勇者姬', '二次元', 'legend', 'bolt', 0xd8ff9a, 0x4fc46a, 0x0e2a1a, 0x7affff],
  ['霓虹舞姬', '二次元', 'epic', 'neon', 0x9fe8ff, 0x2f7de0, 0x0c2448, 0xffe66a, 'strobe'],
  ['量子猫娘', '二次元', 'epic', 'cat', 0xb4ffd0, 0x1fa36a, 0x073020, 0xffe66a],
  ['数据精灵', '二次元', 'legend', 'circuit', 0xc8e8ff, 0x5f8cff, 0x141c5a, 0xffd0f0, 'aurora'],
  ['激光甜心', '二次元', 'rare', 'grid', 0xa8ffd6, 0x2fb58a, 0x0a3028, 0xfff2a0],
  ['全息梦境', '二次元', 'legend', 'eyes', 0xffb0ec, 0xc63bb0, 0x3a0e36, 0xfff0aa, 'flow'],
  ['未来学妹', '二次元', 'epic', 'bolt', 0xffd8cc, 0xd8846e, 0x4a2420, 0xfff0c0],
  ['蔷薇骑士姬', '二次元', 'epic', 'sakura', 0xd8c4ff, 0x7b5ce0, 0x231445, 0xff9ad8, 'pulse'],
  ['百合微风', '二次元', 'legend', 'sakura', 0xe0f8ff, 0x78c4f0, 0x1c4668, 0xffffff],
  ['铃兰花嫁', '二次元', 'rare', 'sakura', 0xe8b8ff, 0x8a3fc0, 0x240a3a, 0xffd66a, 'strobe'],
  ['向日葵少女', '二次元', 'legend', 'sakura', 0xffb8cc, 0xe64572, 0x4a1228, 0xfff0b0],
  ['紫藤花语', '二次元', 'epic', 'sakura', 0xffd0a8, 0xff7f50, 0x5a1e2a, 0xfff2c0, 'aurora'],
  ['桔梗之约', '二次元', 'epic', 'sakura', 0xa0f0ff, 0x1f8fb8, 0x062838, 0xfff0a0],
  ['彼岸花火', '二次元', 'legend', 'sakura', 0xffe6a8, 0xe0a43a, 0x4a2e10, 0xfff8e0, 'flow'],
  ['红蝶之舞', '二次元', 'rare', 'ribbon', 0xc2b0ff, 0x5e3bd0, 0x150a3a, 0x8affea],
  ['青鸟信笺', '二次元', 'legend', 'halo', 0xffe0f0, 0xff70b0, 0x6a2450, 0x8affd8, 'pulse'],
  ['白鸽祈愿', '二次元', 'epic', 'halo', 0x8fa6ff, 0x2d3f9e, 0x090e30, 0xffd86a],
  ['星海双子', '二次元', 'epic', 'moon', 0xfff0f5, 0xff8db8, 0x6a2a4a, 0xffe27a, 'strobe'],
  ['月光奏鸣', '二次元', 'legend', 'stars', 0xff9ecb, 0x7a4ac8, 0x2a1445, 0xffe27a],
  ['晨曦颂歌', '二次元', 'rare', 'stars', 0xffc0a0, 0xff6a4a, 0x4a1a14, 0xffe9a8, 'aurora'],
  ['黄昏恋曲', '二次元', 'legend', 'stars', 0xd8ff9a, 0x4fc46a, 0x0e2a1a, 0x7affff],
  ['夜曲安眠', '二次元', 'epic', 'stars', 0x9fe8ff, 0x2f7de0, 0x0c2448, 0xffe66a, 'flow'],
  ['心动节拍', '二次元', 'epic', 'ribbon', 0xb4ffd0, 0x1fa36a, 0x073020, 0xffe66a],
  ['蜜糖旋律', '二次元', 'legend', 'halo', 0xc8e8ff, 0x5f8cff, 0x141c5a, 0xffd0f0, 'pulse'],
  ['电波少女', '二次元', 'rare', 'bolt', 0xa8ffd6, 0x2fb58a, 0x0a3028, 0xfff2a0],
  ['电玩少女', '二次元', 'legend', 'neon', 0xffb0ec, 0xc63bb0, 0x3a0e36, 0xfff0aa, 'strobe'],
  ['街机之星', '二次元', 'epic', 'moon', 0xffd8cc, 0xd8846e, 0x4a2420, 0xfff0c0],
  ['黑猫魔女', '二次元', 'epic', 'cat', 0xd8c4ff, 0x7b5ce0, 0x231445, 0xff9ad8, 'aurora'],
  ['白猫天使', '二次元', 'legend', 'fox', 0xe0f8ff, 0x78c4f0, 0x1c4668, 0xffffff],
  ['银狼少女', '二次元', 'rare', 'heart', 0xe8b8ff, 0x8a3fc0, 0x240a3a, 0xffd66a, 'flow'],
  ['赤瞳剑舞', '二次元', 'legend', 'ribbon', 0xffb8cc, 0xe64572, 0x4a1228, 0xfff0b0],
  ['苍翼幻想', '二次元', 'epic', 'halo', 0xffd0a8, 0xff7f50, 0x5a1e2a, 0xfff2c0, 'pulse'],
  ['翠星物语', '二次元', 'epic', 'moon', 0xa0f0ff, 0x1f8fb8, 0x062838, 0xfff0a0],
  ['金瞳星使', '二次元', 'legend', 'stars', 0xffe6a8, 0xe0a43a, 0x4a2e10, 0xfff8e0, 'strobe'],
  ['冰晶妖精', '二次元', 'rare', 'candy', 0xc2b0ff, 0x5e3bd0, 0x150a3a, 0x8affea],
  ['炎之巫女', '二次元', 'legend', 'dragon', 0xffe0f0, 0xff70b0, 0x6a2450, 0x8affd8, 'aurora'],
  ['风之精灵', '二次元', 'epic', 'stars', 0x8fa6ff, 0x2d3f9e, 0x090e30, 0xffd86a],
  ['夏日泳圈', '二次元', 'epic', 'stripe', 0xfff0f5, 0xff8db8, 0x6a2a4a, 0xffe27a, 'flow'],
  ['海盐苏打', '二次元', 'legend', 'snow', 0xff9ecb, 0x7a4ac8, 0x2a1445, 0xffe27a],
  ['柠檬气泡', '二次元', 'rare', 'candy', 0xffc0a0, 0xff6a4a, 0x4a1a14, 0xffe9a8, 'pulse'],
  ['蓝柑梦境', '二次元', 'legend', 'moon', 0xd8ff9a, 0x4fc46a, 0x0e2a1a, 0x7affff],
  ['葡萄果冻', '二次元', 'epic', 'stripe', 0x9fe8ff, 0x2f7de0, 0x0c2448, 0xffe66a, 'strobe'],
  ['樱桃蛋糕', '二次元', 'epic', 'sakura', 0xb4ffd0, 0x1fa36a, 0x073020, 0xffe66a],
  ['焦糖布丁', '二次元', 'legend', 'candy', 0xc8e8ff, 0x5f8cff, 0x141c5a, 0xffd0f0, 'aurora'],
  ['抹茶拿铁', '二次元', 'rare', 'heart', 0xa8ffd6, 0x2fb58a, 0x0a3028, 0xfff2a0],
  ['星空棒棒糖', '二次元', 'legend', 'stars', 0xffb0ec, 0xc63bb0, 0x3a0e36, 0xfff0aa, 'flow'],
  ['梦幻马卡龙', '二次元', 'epic', 'snow', 0xffd8cc, 0xd8846e, 0x4a2420, 0xfff0c0],
  ['赤霄炎龙', '元素', 'rare', 'flame', 0x2a0c06, 0xff4a12, 0x120402, 0xffd24a, 'flow'],
  ['玄冰冰魄', '元素', 'legend', 'ice', 0xd8f2ff, 0x4a9fd8, 0x0e2c4a, 0xffffff],
  ['紫霄雷帝', '元素', 'epic', 'bolt', 0x1a1830, 0x8a5aff, 0x080614, 0xfff26a, 'pulse'],
  ['青岚风神', '元素', 'epic', 'wave', 0x0c2a22, 0x1fb88a, 0x04120e, 0xc8ffe0],
  ['金乌曜日', '元素', 'legend', 'flame', 0x3a2608, 0xd8a028, 0x1a1004, 0xffe894, 'strobe'],
  ['玄冥水君', '元素', 'rare', 'wave', 0x2a0c06, 0xff4a12, 0x120402, 0xffd24a],
  ['厚土岩甲', '元素', 'legend', 'camo', 0xd8f2ff, 0x4a9fd8, 0x0e2c4a, 0xffffff, 'aurora'],
  ['星陨天火', '元素', 'epic', 'flame', 0x1a1830, 0x8a5aff, 0x080614, 0xfff26a],
  ['霜月寒潮', '元素', 'epic', 'ice', 0x0c2a22, 0x1fb88a, 0x04120e, 0xc8ffe0, 'flow'],
  ['赤雷裂空', '元素', 'legend', 'bolt', 0x3a2608, 0xd8a028, 0x1a1004, 0xffe894],
  ['碧海潮生', '元素', 'rare', 'wave', 0x2a0c06, 0xff4a12, 0x120402, 0xffd24a, 'pulse'],
  ['熔核地火', '元素', 'legend', 'flame', 0xd8f2ff, 0x4a9fd8, 0x0e2c4a, 0xffffff],
  ['极光霜羽', '元素', 'epic', 'ice', 0x1a1830, 0x8a5aff, 0x080614, 0xfff26a, 'strobe'],
  ['黑曜雷暴', '元素', 'epic', 'flame', 0x0c2a22, 0x1fb88a, 0x04120e, 0xc8ffe0],
  ['太阳耀斑', '元素', 'legend', 'flame', 0x3a2608, 0xd8a028, 0x1a1004, 0xffe894, 'aurora'],
  ['月蚀冰晶', '元素', 'rare', 'ice', 0x2a0c06, 0xff4a12, 0x120402, 0xffd24a],
  ['翡翠风暴', '元素', 'legend', 'wave', 0xd8f2ff, 0x4a9fd8, 0x0e2c4a, 0xffffff, 'flow'],
  ['血月熔岩', '元素', 'epic', 'flame', 0x1a1830, 0x8a5aff, 0x080614, 0xfff26a],
  ['沙海旋涡', '元素', 'epic', 'wave', 0x0c2a22, 0x1fb88a, 0x04120e, 0xc8ffe0, 'pulse'],
  ['苍穹雷云', '元素', 'legend', 'bolt', 0x3a2608, 0xd8a028, 0x1a1004, 0xffe894],
  ['元宵锦鲤', '节日', 'rare', 'dragon', 0x6a1210, 0xe0a028, 0x240604, 0xffe88a, 'strobe'],
  ['端午龙舟', '节日', 'legend', 'dragon', 0x3a0810, 0xd8304a, 0x140408, 0xffd86a],
  ['七夕鹊桥', '节日', 'epic', 'heart', 0x0c2438, 0x2a78b0, 0x04101a, 0xffe27a, 'aurora'],
  ['重阳金菊', '节日', 'epic', 'leaf', 0xffe0ec, 0xff6a9a, 0x6a2440, 0xfff2a8],
  ['腊八暖粥', '节日', 'legend', 'snow', 0x102a1a, 0x2fa05a, 0x06120c, 0xffe27a, 'flow'],
  ['除夕爆竹', '节日', 'rare', 'flame', 0x6a1210, 0xe0a028, 0x240604, 0xffe88a],
  ['正月醒狮', '节日', 'legend', 'stars', 0x3a0810, 0xd8304a, 0x140408, 0xffd86a, 'pulse'],
  ['二月花朝', '节日', 'epic', 'leaf', 0x0c2438, 0x2a78b0, 0x04101a, 0xffe27a],
  ['清明纸鸢', '节日', 'epic', 'sakura', 0xffe0ec, 0xff6a9a, 0x6a2440, 0xfff2a8, 'strobe'],
  ['中秋桂影', '节日', 'legend', 'leaf', 0x102a1a, 0x2fa05a, 0x06120c, 0xffe27a],
  ['国庆红旗', '节日', 'rare', 'stars', 0x6a1210, 0xe0a028, 0x240604, 0xffe88a, 'aurora'],
  ['万圣南瓜灯', '节日', 'legend', 'skull', 0x3a0810, 0xd8304a, 0x140408, 0xffd86a],
  ['感恩火鸡', '节日', 'epic', 'gold', 0x0c2438, 0x2a78b0, 0x04101a, 0xffe27a, 'flow'],
  ['圣诞雪橇', '节日', 'epic', 'snow', 0xffe0ec, 0xff6a9a, 0x6a2440, 0xfff2a8],
  ['元旦钟声', '节日', 'legend', 'stars', 0x102a1a, 0x2fa05a, 0x06120c, 0xffe27a, 'pulse'],
  ['情人节玫瑰', '节日', 'rare', 'heart', 0x6a1210, 0xe0a028, 0x240604, 0xffe88a],
  ['母亲康乃馨', '节日', 'legend', 'heart', 0x3a0810, 0xd8304a, 0x140408, 0xffd86a, 'strobe'],
  ['儿童纸飞机', '节日', 'epic', 'leaf', 0x0c2438, 0x2a78b0, 0x04101a, 0xffe27a],
  ['冬至饺子', '节日', 'epic', 'snow', 0xffe0ec, 0xff6a9a, 0x6a2440, 0xfff2a8, 'aurora'],
  ['立春新芽', '节日', 'legend', 'leaf', 0x102a1a, 0x2fa05a, 0x06120c, 0xffe27a],
  ['深渊触手', '暗黑', 'rare', 'hex', 0x141018, 0x5a2a8a, 0x060408, 0xb56cff, 'flow'],
  ['永夜君王', '暗黑', 'legend', 'carbon', 0x24080c, 0xb01a2c, 0x0c0406, 0xff7a8a],
  ['血族伯爵', '暗黑', 'epic', 'blood', 0x1c2026, 0x55606c, 0x0a0c10, 0xd8f0ff, 'pulse'],
  ['亡灵骑士', '暗黑', 'epic', 'skull', 0x0c1020, 0x26306a, 0x040610, 0xffd86a],
  ['怨灵娃娃', '暗黑', 'legend', 'eyes', 0x241408, 0x8a4a1a, 0x0e0804, 0xffb03c, 'strobe'],
  ['骸骨龙皇', '暗黑', 'rare', 'skull', 0x141018, 0x5a2a8a, 0x060408, 0xb56cff],
  ['黑雾行者', '暗黑', 'legend', 'eyes', 0x24080c, 0xb01a2c, 0x0c0406, 0xff7a8a, 'aurora'],
  ['暗影修女', '暗黑', 'epic', 'eyes', 0x1c2026, 0x55606c, 0x0a0c10, 0xd8f0ff],
  ['堕落天使', '暗黑', 'epic', 'halo', 0x0c1020, 0x26306a, 0x040610, 0xffd86a, 'flow'],
  ['炼狱魔犬', '暗黑', 'legend', 'blood', 0x241408, 0x8a4a1a, 0x0e0804, 0xffb03c],
  ['诅咒王冠', '暗黑', 'rare', 'stars', 0x141018, 0x5a2a8a, 0x060408, 0xb56cff, 'pulse'],
  ['噬魂灯影', '暗黑', 'legend', 'eyes', 0x24080c, 0xb01a2c, 0x0c0406, 0xff7a8a],
  ['午夜古堡', '暗黑', 'epic', 'hex', 0x1c2026, 0x55606c, 0x0a0c10, 0xd8f0ff, 'strobe'],
  ['幽灵船长', '暗黑', 'epic', 'skull', 0x0c1020, 0x26306a, 0x040610, 0xffd86a],
  ['死寂花园', '暗黑', 'legend', 'skull', 0x241408, 0x8a4a1a, 0x0e0804, 0xffb03c, 'aurora'],
  ['草莓千层', '甜点', 'rare', 'candy', 0xffe2ec, 0xff6a9a, 0x6a2440, 0xfff2a8],
  ['芒果班戟', '甜点', 'legend', 'heart', 0xfff0d8, 0xffb04a, 0x6a3a16, 0xff6a9a, 'flow'],
  ['提拉米苏', '甜点', 'epic', 'stripe', 0xe8d0ff, 0x9a6ae0, 0x3a205a, 0xffe27a],
  ['蓝莓芝士', '甜点', 'epic', 'snow', 0xd8f0d0, 0x7ac46a, 0x2a4a24, 0xff9ac0, 'pulse'],
  ['巧克力熔岩', '甜点', 'legend', 'checker', 0xe0f4ff, 0x6ab8e8, 0x244a6a, 0xffffff],
  ['蜂蜜松饼', '甜点', 'rare', 'candy', 0xffe2ec, 0xff6a9a, 0x6a2440, 0xfff2a8, 'strobe'],
  ['抹茶大福', '甜点', 'legend', 'heart', 0xfff0d8, 0xffb04a, 0x6a3a16, 0xff6a9a],
  ['奶油泡芙', '甜点', 'epic', 'stripe', 0xe8d0ff, 0x9a6ae0, 0x3a205a, 0xffe27a, 'aurora'],
  ['焦糖圣代', '甜点', 'epic', 'snow', 0xd8f0d0, 0x7ac46a, 0x2a4a24, 0xff9ac0],
  ['彩虹糖豆', '甜点', 'legend', 'checker', 0xe0f4ff, 0x6ab8e8, 0x244a6a, 0xffffff, 'flow'],
  ['铱金虎纹', '金属', 'rare', 'stripe', 0x30363e, 0x8c98a8, 0x10141a, 0xe8f4ff],
  ['钨钢龙鳞', '金属', 'legend', 'dragon', 0x3a2608, 0xd8a028, 0x1a1004, 0xffe894, 'pulse'],
  ['秘银星辰', '金属', 'epic', 'stars', 0x1a1e28, 0x4a5a7a, 0x080a10, 0x9fe8ff],
  ['紫金王朝', '金属', 'epic', 'gold', 0x2a1828, 0xb06a8a, 0x120a12, 0xffd8e4, 'strobe'],
  ['钛黑战机', '金属', 'legend', 'carbon', 0x1c2a3a, 0x3a78c8, 0x08101a, 0xffe27a],
  ['玫瑰铱金', '金属', 'rare', 'gold', 0x30363e, 0x8c98a8, 0x10141a, 0xe8f4ff, 'aurora'],
  ['寒铁狼牙', '金属', 'legend', 'stripe', 0x3a2608, 0xd8a028, 0x1a1004, 0xffe894],
  ['赤金凤羽', '金属', 'epic', 'stripe', 0x1a1e28, 0x4a5a7a, 0x080a10, 0x9fe8ff, 'flow'],
  ['铂金王座', '金属', 'epic', 'gold', 0x2a1828, 0xb06a8a, 0x120a12, 0xffd8e4],
  ['钴蓝装甲', '金属', 'legend', 'carbon', 0x1c2a3a, 0x3a78c8, 0x08101a, 0xffe27a, 'pulse'],
  ['棱镜光谱', '几何', 'rare', 'rainbow', 0x10141c, 0xff2f8a, 0x06080c, 0x2fffe0],
  ['像素霓虹', '几何', 'legend', 'circuit', 0x1c1c24, 0x7a5ae0, 0x0a0a10, 0xffe23c, 'strobe'],
  ['万花筒', '几何', 'epic', 'checker', 0x2a2e34, 0xc8ced6, 0x14171c, 0xffb03c],
  ['折纸王国', '几何', 'epic', 'stripe', 0x10261c, 0x23a06a, 0x06100c, 0x8affd0, 'aurora'],
  ['莫比乌斯环', '几何', 'legend', 'digit', 0x2c1a4a, 0xd06cff, 0x0e0818, 0x63e2ff],
  ['菱形矩阵', '几何', 'rare', 'grid', 0x10141c, 0xff2f8a, 0x06080c, 0x2fffe0, 'flow'],
  ['故障代码', '几何', 'legend', 'hex', 0x1c1c24, 0x7a5ae0, 0x0a0a10, 0xffe23c],
  ['极简线条', '几何', 'epic', 'rainbow', 0x2a2e34, 0xc8ced6, 0x14171c, 0xffb03c, 'pulse'],
  ['棋盘风暴', '几何', 'epic', 'circuit', 0x10261c, 0x23a06a, 0x06100c, 0x8affd0],
  ['立体方块', '几何', 'legend', 'checker', 0x2c1a4a, 0xd06cff, 0x0e0818, 0x63e2ff, 'strobe'],
  ['海豹突击', '战术', 'rare', 'camo', 0x1a2e16, 0x4f8a3a, 0x0a1608, 0xffe27a],
  ['三角洲尖兵', '战术', 'legend', 'carbon', 0x4a3a1c, 0xc89a4a, 0x1e160a, 0xffe6a0, 'aurora'],
  ['游骑兵', '战术', 'epic', 'camo', 0x0c2638, 0x1c78a8, 0x04121c, 0x9affe8],
  ['绿色贝雷帽', '战术', 'epic', 'digit', 0x1c2026, 0x4a5460, 0x0a0c10, 0xff8a3c, 'flow'],
  ['暗夜狙击', '战术', 'legend', 'carbon', 0x2a1418, 0xb03a3a, 0x100608, 0xffd86a],
  ['沙漠风暴', '战术', 'rare', 'camo', 0x1a2e16, 0x4f8a3a, 0x0a1608, 0xffe27a, 'pulse'],
  ['北极狐', '战术', 'legend', 'stripe', 0x4a3a1c, 0xc89a4a, 0x1e160a, 0xffe6a0],
  ['黑鹰坠落', '战术', 'epic', 'carbon', 0x0c2638, 0x1c78a8, 0x04121c, 0x9affe8, 'strobe'],
  ['猛虎下山', '战术', 'epic', 'stripe', 0x1c2026, 0x4a5460, 0x0a0c10, 0xff8a3c],
  ['猎豹突击', '战术', 'legend', 'stripe', 0x2a1418, 0xb03a3a, 0x100608, 0xffd86a, 'aurora'],
  ['铁血军团', '战术', 'rare', 'leaf', 0x1a2e16, 0x4f8a3a, 0x0a1608, 0xffe27a],
  ['空降先锋', '战术', 'legend', 'carbon', 0x4a3a1c, 0xc89a4a, 0x1e160a, 0xffe6a0, 'flow'],
  ['海军陆战', '战术', 'epic', 'camo', 0x0c2638, 0x1c78a8, 0x04121c, 0x9affe8],
  ['特种勤务', '战术', 'epic', 'digit', 0x1c2026, 0x4a5460, 0x0a0c10, 0xff8a3c, 'pulse'],
  ['战地先锋', '战术', 'legend', 'stripe', 0x2a1418, 0xb03a3a, 0x100608, 0xffd86a]
];
const SKIN_DEFS_ALL = SKIN_DEFS.concat(SKIN_DEFS_EXTRA, SKIN_DEFS_B31);
const GUN_SKINS = SKIN_DEFS_ALL.map((r, i) => ({ id: 'sk' + (i + 1), idx: i, name: r[0], tag: r[1], rarity: r[2], pat: r[3], a: r[4], b: r[5], c: r[6], d: r[7], anime: r[1] === '二次元', dyn: !!r[8], anim: r[8] || null }));
const GUN_SKIN_MAP = {}; GUN_SKINS.forEach(s => { GUN_SKIN_MAP[s.id] = s; });
G.GUN_SKINS = GUN_SKINS; G.GUN_SKIN_MAP = GUN_SKIN_MAP;
G.SKIN_TAGS = ['全部', '动态', '二次元', '迷彩', '炫彩', '金属', '几何', '元素', '节日', '战术', '暗黑', '甜点'];
function randomGunSkin(wid) {
  if (!GUN_SKINS.length) return null;
  // 人机随机皮肤：二次元皮肤占 16%，其余各系列均匀随机，同一局里不同人机的枪皮肤各不相同
  const r = Math.random();
  if (r < 0.16) { const pool = GUN_SKINS.filter(s => s.anime); return pool[Math.floor(Math.random() * pool.length)].id; }
  return GUN_SKINS[Math.floor(Math.random() * GUN_SKINS.length)].id;
}
function equippedGunSkin(wid) { const S = G.S; const id = S && S.skins && S.skins[wid]; if (!(id && GUN_SKIN_MAP[id])) return null; if (typeof G.skinUnlocked === 'function' && !G.skinUnlocked(id, S)) return null; return id; }
G.randomGunSkin = randomGunSkin; G.equippedGunSkin = equippedGunSkin;

/* ------------------------------ 角色（男女） ------------------------------ */
const OUTFITS = [
  { name: '夜狼', uni: 0x37424e, vest: 0x232a31, skin: 0xc79a72, accent: 0xff8f3c, helm: 0x2b333c },
  { name: '丛林猎手', uni: 0x44543a, vest: 0x2c3726, skin: 0xb98a62, accent: 0x8fe06a, helm: 0x37422e },
  { name: '沙漠之狐', uni: 0x8a7b58, vest: 0x5f5540, skin: 0xd2a479, accent: 0xffd070, helm: 0x6d6146 },
  { name: '雪原幽灵', uni: 0xcfd8de, vest: 0x8d9aa3, skin: 0xd9b48d, accent: 0x7fdcff, helm: 0xaebcc6 },
  { name: '暗夜玫瑰', sex: 'female', uni: 0x4b3a52, vest: 0x332638, skin: 0xd9ae88, accent: 0xff7fb0, helm: 0x40304a },
  { name: '钢铁元帅', uni: 0x2a2f35, vest: 0x14181c, skin: 0xbf9169, accent: 0xffc46b, helm: 0x1d2226 },
  /* ---- 第 14 批：新增 10 名角色（4 名二次元 + 6 名战术干员；玩家可选、人机随机） ---- */
  { name: '樱井·绯雪', sex: 'female', anime: true, hairStyle: 'twin', tag: '二次元', uni: 0xffe3ec, vest: 0xff5f8f, skin: 0xffe6d6, accent: 0xff8fc0, helm: 0xff7fb0, hair: 0xff9fc4, eye: 0x3fb8ff },
  { name: '星野·琉璃', anime: true, hairStyle: 'long', tag: '二次元', uni: 0xe6e9ff, vest: 0x6f7bff, skin: 0xffeadb, accent: 0x7fe6ff, helm: 0x8f9bff, hair: 0xb48cff, eye: 0x9b5cff },
  { name: '零·猫耳机甲', anime: true, hairStyle: 'cat', tag: '二次元', uni: 0x1c2230, vest: 0x39415a, skin: 0xffe3d0, accent: 0x63ffd2, helm: 0x2c3448, hair: 0x63ffd2, eye: 0x63ffd2 },
  { name: '黑羽·夜蝶', anime: true, hairStyle: 'twin', tag: '二次元', uni: 0x2a2233, vest: 0x53356b, skin: 0xffe2d2, accent: 0xffd24a, helm: 0x3a2d4a, hair: 0xb06cff, eye: 0xffd24a },
  { name: '极地先锋', tag: '战术', uni: 0xdfeaf2, vest: 0x4c7fa3, skin: 0xd8b08a, accent: 0x63e2ff, helm: 0xf2f7fb },
  { name: '熔岩重装', tag: '战术', uni: 0x3a2a26, vest: 0x8a2f1f, skin: 0xb98a62, accent: 0xff7a3c, helm: 0x241a18 },
  { name: '赛博警长', tag: '战术', uni: 0x1a2c3a, vest: 0x24485f, skin: 0xc79a72, accent: 0x3cffd2, helm: 0x10202c },
  { name: '绯红女武神', tag: '战术', uni: 0x5a1f2a, vest: 0x8f2f3f, skin: 0xd9ae88, accent: 0xffc46b, helm: 0x3a141c },
  { name: '幽影刺客', tag: '战术', uni: 0x1e2226, vest: 0x2f363d, skin: 0xc79a72, accent: 0xb58cff, helm: 0x121417 },
  { name: '金辉指挥官', tag: '战术', uni: 0x4a3a1e, vest: 0x2b2418, skin: 0xd2a479, accent: 0xffd24a, helm: 0x3a2e16 },
  /* ---- 第 16 批：新增 20 名角色（8 名二次元 + 12 名战地 / 使命风战术干员；玩家可选、人机随机） ---- */
  { name: '白羽·天使', anime: true, hairStyle: 'wings', tag: '二次元', uni: 0xf6f8ff, vest: 0xd8e4ff, skin: 0xffe9dc, accent: 0xffe27a, helm: 0xcfdcff, hair: 0xf6f0e0, eye: 0x4ab8ff },
  { name: '月见·兔绒', anime: true, hairStyle: 'bunny', tag: '二次元', uni: 0xfff0f6, vest: 0xff9fc4, skin: 0xffe9dc, accent: 0xff7fb0, helm: 0xffc0d8, hair: 0xffd6e8, eye: 0xff5f9f },
  { name: '苍井·剑星', anime: true, hairStyle: 'pony', tag: '二次元', uni: 0x1c2438, vest: 0x3a4a78, skin: 0xffe6d8, accent: 0x63e2ff, helm: 0x2a3450, hair: 0x3a4a8a, eye: 0x63e2ff },
  { name: '神威·赤刃', anime: true, hairStyle: 'spiky', tag: '二次元', uni: 0x2c1c1c, vest: 0xa82a2a, skin: 0xf2d2b8, accent: 0xffb03c, helm: 0x3a1c1c, hair: 0xd83a2c, eye: 0xffd24a },
  { name: '时雨·茶会', anime: true, hairStyle: 'bob', tag: '二次元', uni: 0xf2ece0, vest: 0x5a7a5a, skin: 0xffe9dc, accent: 0xffd24a, helm: 0x6a8a6a, hair: 0x7a5a3a, eye: 0x8fe06a },
  { name: '星尘·偶像', anime: true, hairStyle: 'twin', tag: '二次元', uni: 0xfff0fa, vest: 0xff6cc8, skin: 0xffe9dc, accent: 0x63e2ff, helm: 0xff9fd8, hair: 0xff8fd0, eye: 0xffe66a },
  { name: '龙崎·战樱', anime: true, hairStyle: 'spiky', tag: '二次元', uni: 0x241c2c, vest: 0x6a2a4a, skin: 0xf6d8c0, accent: 0xff6c9a, helm: 0x34243c, hair: 0x2c2030, eye: 0xff5f8f },
  { name: '铃音·电子猫', anime: true, hairStyle: 'cat', tag: '二次元', uni: 0x1c2a2c, vest: 0x2c5a5a, skin: 0xffe6d6, accent: 0x63ffd2, helm: 0x243c3c, hair: 0x63ffd2, eye: 0xff7fd0 },
  { name: '沙场老兵', tag: '战地', hat: 'boonie', beard: true, uni: 0x6a6248, vest: 0x3c3826, skin: 0xc79a72, accent: 0xffb03c, helm: 0x4a4430 },
  { name: '战地医疗兵', tag: '战地', hat: 'cap', uni: 0x7a8478, vest: 0x3c4a44, skin: 0xe2b896, accent: 0xff5a5a, helm: 0x8a4a44, hair: 0x5a3a28 },
  { name: '重装工兵', tag: '战地', hat: 'helmet', heavy: true, beard: true, uni: 0x3a3e42, vest: 0x1c2024, skin: 0xb98a62, accent: 0xffd24a, helm: 0x22262a },
  { name: '侦察猎兵', tag: '战地', hat: 'beret', uni: 0x3c4a3a, vest: 0x222c20, skin: 0xe2b896, accent: 0x8fe06a, helm: 0x5a1f24, hair: 0x3a2a1c },
  { name: '沙漠游骑', tag: '使命', hat: 'hood', uni: 0xb09a6a, vest: 0x5a4a2c, skin: 0xc79a72, accent: 0xffd470, helm: 0x8a7648 },
  { name: '幽灵特勤', tag: '使命', hat: 'skull', uni: 0x2a2e33, vest: 0x14171a, skin: 0xd2a479, accent: 0xc8d0d8, helm: 0x1c2024 },
  { name: '暗夜女特工', tag: '使命', hat: 'hood', uni: 0x1c2028, vest: 0x2c3240, skin: 0xe2b896, accent: 0x63e2ff, helm: 0x121620, hair: 0x1c1c24 },
  { name: '铁幕突击手', tag: '使命', hat: 'gasmask', uni: 0x4a4a3c, vest: 0x26261c, skin: 0xb98a62, accent: 0xff5a3c, helm: 0x2c2c22 },
  { name: '极光狙击手', tag: '使命', hat: 'visor', uni: 0xd8e2ec, vest: 0x4a6a8a, skin: 0xe2b896, accent: 0x63e2ff, helm: 0xe8f0f8, hair: 0xd8dce8 },
  { name: '雷霆破门手', tag: '使命', hat: 'cap', beard: true, uni: 0x2c3238, vest: 0x3c2a1c, skin: 0xc79a72, accent: 0xffb03c, helm: 0x1c2024 },
  { name: '暗影通讯官', tag: '使命', hat: 'headset', uni: 0x2a2c34, vest: 0x1c1e26, skin: 0xe2b896, accent: 0x7dff8a, helm: 0x3a3c46, hair: 0x2c2a30 },
  { name: '钢铁教官', tag: '战地', hat: 'beret', beard: true, uni: 0x3a3c40, vest: 0x22242a, skin: 0xc79a72, accent: 0xffc46b, helm: 0x7a2a2c }
];
/* ---- 第 32 批：新增 100 名动漫 / 二次元男女角色（50 女 + 50 男；玩家可选、人机随机） ---- */
const OUTFITS_B32 = [
  ["花凛·星纱", "female", "drill", 0xfff0f6, 0x6f8bff, 0xffe3d0, 0x3fb8ff, 0xffc0d8, 0xff9fc4, 0x9b5cff],
  ["雪乃·初音", "female", "hime", 0xeaf2ff, 0xffb347, 0xffeadc, 0x2fd6b8, 0x9fb6ff, 0x9fc2ff, 0xc48cff],
  ["绫濑·绯月", "female", "long", 0xf6ecff, 0x7fbf5a, 0xffeadc, 0x63e2ff, 0xc8a8ff, 0xb48cff, 0x63e2ff],
  ["七海·灯塔", "female", "twin", 0xe8fbf6, 0xff7fb0, 0xffe3d0, 0xc48cff, 0x7fe0cc, 0x7fe6d2, 0x2fd6b8],
  ["千羽·鹤", "female", "bunny", 0xfff6e6, 0x43c8b0, 0xffeadc, 0x9b5cff, 0xffd27f, 0xffd27f, 0x3fb8ff],
  ["神乐·白狐", "female", "cat", 0xfde8f2, 0x4ab8e8, 0xffeadc, 0xff6b8a, 0xffa0bf, 0xff7fb0, 0x8fe06a],
  ["雾岛·紫苑", "female", "pony", 0xe8f0ff, 0xb06cff, 0xffe3d0, 0xffd24a, 0x8fd4ff, 0x63e2ff, 0xffb03c],
  ["天音·铃兰", "female", "bob", 0xf2f7ea, 0x9b6cff, 0xffeadc, 0xff5f9f, 0xa8dc86, 0x9be07f, 0xff5f9f],
  ["露娜·银月", "female", "wings", 0xffeef0, 0xff5f8f, 0xffeadc, 0xffb03c, 0xff9f9f, 0xff8f8f, 0xffd24a],
  ["爱丽丝·梦游", "female", "ahoge", 0xf5eaff, 0xff6b6b, 0xffe3d0, 0x8fe06a, 0xd0a8ff, 0xc39bff, 0xff6b8a],
  ["诗乃·蓝羽", "female", "wolf", 0xfff0f6, 0x6f8bff, 0xffeadc, 0x3fb8ff, 0xffc0d8, 0xffe07f, 0x9b5cff],
  ["红莉栖·时砂", "female", "spiky", 0xeaf2ff, 0xffb347, 0xffeadc, 0x2fd6b8, 0x9fb6ff, 0xf6f0e0, 0xc48cff],
  ["夜见·堇", "female", "drill", 0xf6ecff, 0x7fbf5a, 0xffe3d0, 0x63e2ff, 0xc8a8ff, 0xd7d9ff, 0x63e2ff],
  ["冰室·雪绒", "female", "hime", 0xe8fbf6, 0xff7fb0, 0xffeadc, 0xc48cff, 0x7fe0cc, 0x8ff0c9, 0x2fd6b8],
  ["春野·樱歌", "female", "long", 0xfff6e6, 0x43c8b0, 0xffeadc, 0x9b5cff, 0xffd27f, 0xffb0d0, 0x3fb8ff],
  ["夏川·海沫", "female", "twin", 0xfde8f2, 0x4ab8e8, 0xffe3d0, 0xff6b8a, 0xffa0bf, 0xff9fc4, 0x8fe06a],
  ["秋山·枫铃", "female", "bunny", 0xe8f0ff, 0xb06cff, 0xffeadc, 0xffd24a, 0x8fd4ff, 0x9fc2ff, 0xffb03c],
  ["冬月·霜华", "female", "cat", 0xf2f7ea, 0x9b6cff, 0xffeadc, 0xff5f9f, 0xa8dc86, 0xb48cff, 0xff5f9f],
  ["白河·璃音", "female", "pony", 0xffeef0, 0xff5f8f, 0xffe3d0, 0xffb03c, 0xff9f9f, 0x7fe6d2, 0xffd24a],
  ["黑泽·曜", "female", "bob", 0xf5eaff, 0xff6b6b, 0xffeadc, 0x8fe06a, 0xd0a8ff, 0xffd27f, 0xff6b8a],
  ["星宫·莓", "female", "wings", 0xfff0f6, 0x6f8bff, 0xffeadc, 0x3fb8ff, 0xffc0d8, 0xff7fb0, 0x9b5cff],
  ["月城·织姬", "female", "ahoge", 0xeaf2ff, 0xffb347, 0xffe3d0, 0x2fd6b8, 0x9fb6ff, 0x63e2ff, 0xc48cff],
  ["天雾·遥", "female", "wolf", 0xf6ecff, 0x7fbf5a, 0xffeadc, 0x63e2ff, 0xc8a8ff, 0x9be07f, 0x63e2ff],
  ["苍月·潮", "female", "spiky", 0xe8fbf6, 0xff7fb0, 0xffeadc, 0xc48cff, 0x7fe0cc, 0xff8f8f, 0x2fd6b8],
  ["日向·葵", "female", "drill", 0xfff6e6, 0x43c8b0, 0xffe3d0, 0x9b5cff, 0xffd27f, 0xc39bff, 0x3fb8ff],
  ["雨宫·铃", "female", "hime", 0xfde8f2, 0x4ab8e8, 0xffeadc, 0xff6b8a, 0xffa0bf, 0xffe07f, 0x8fe06a],
  ["风间·铃奈", "female", "long", 0xe8f0ff, 0xb06cff, 0xffeadc, 0xffd24a, 0x8fd4ff, 0xf6f0e0, 0xffb03c],
  ["桐生·朱璃", "female", "twin", 0xf2f7ea, 0x9b6cff, 0xffe3d0, 0xff5f9f, 0xa8dc86, 0xd7d9ff, 0xff5f9f],
  ["九条·美琴", "female", "bunny", 0xffeef0, 0xff5f8f, 0xffeadc, 0xffb03c, 0xff9f9f, 0x8ff0c9, 0xffd24a],
  ["一之濑·千夏", "female", "cat", 0xf5eaff, 0xff6b6b, 0xffeadc, 0x8fe06a, 0xd0a8ff, 0xffb0d0, 0xff6b8a],
  ["五十岚·桃", "female", "pony", 0xfff0f6, 0x6f8bff, 0xffe3d0, 0x3fb8ff, 0xffc0d8, 0xff9fc4, 0x9b5cff],
  ["三日月·夜", "female", "bob", 0xeaf2ff, 0xffb347, 0xffeadc, 0x2fd6b8, 0x9fb6ff, 0x9fc2ff, 0xc48cff],
  ["四宫·铃音", "female", "wings", 0xf6ecff, 0x7fbf5a, 0xffeadc, 0x63e2ff, 0xc8a8ff, 0xb48cff, 0x63e2ff],
  ["神崎·亚丝", "female", "ahoge", 0xe8fbf6, 0xff7fb0, 0xffe3d0, 0xc48cff, 0x7fe0cc, 0x7fe6d2, 0x2fd6b8],
  ["片濑·雪", "female", "wolf", 0xfff6e6, 0x43c8b0, 0xffeadc, 0x9b5cff, 0xffd27f, 0xffd27f, 0x3fb8ff],
  ["藤原·红绪", "female", "spiky", 0xfde8f2, 0x4ab8e8, 0xffeadc, 0xff6b8a, 0xffa0bf, 0xff7fb0, 0x8fe06a],
  ["宝生·蓝", "female", "drill", 0xe8f0ff, 0xb06cff, 0xffe3d0, 0xffd24a, 0x8fd4ff, 0x63e2ff, 0xffb03c],
  ["久远·诗织", "female", "hime", 0xf2f7ea, 0x9b6cff, 0xffeadc, 0xff5f9f, 0xa8dc86, 0x9be07f, 0xff5f9f],
  ["水无月·萤", "female", "long", 0xffeef0, 0xff5f8f, 0xffeadc, 0xffb03c, 0xff9f9f, 0xff8f8f, 0xffd24a],
  ["如月·舞", "female", "twin", 0xf5eaff, 0xff6b6b, 0xffe3d0, 0x8fe06a, 0xd0a8ff, 0xc39bff, 0xff6b8a],
  ["卯月·桃香", "female", "bunny", 0xfff0f6, 0x6f8bff, 0xffeadc, 0x3fb8ff, 0xffc0d8, 0xffe07f, 0x9b5cff],
  ["皋月·绫", "female", "cat", 0xeaf2ff, 0xffb347, 0xffeadc, 0x2fd6b8, 0x9fb6ff, 0xf6f0e0, 0xc48cff],
  ["文月·奏", "female", "pony", 0xf6ecff, 0x7fbf5a, 0xffe3d0, 0x63e2ff, 0xc8a8ff, 0xd7d9ff, 0x63e2ff],
  ["叶月·凛", "female", "bob", 0xe8fbf6, 0xff7fb0, 0xffeadc, 0xc48cff, 0x7fe0cc, 0x8ff0c9, 0x2fd6b8],
  ["长月·纱", "female", "wings", 0xfff6e6, 0x43c8b0, 0xffeadc, 0x9b5cff, 0xffd27f, 0xffb0d0, 0x3fb8ff],
  ["神无月·雫", "female", "ahoge", 0xfde8f2, 0x4ab8e8, 0xffe3d0, 0xff6b8a, 0xffa0bf, 0xff9fc4, 0x8fe06a],
  ["霜月·灯里", "female", "wolf", 0xe8f0ff, 0xb06cff, 0xffeadc, 0xffd24a, 0x8fd4ff, 0x9fc2ff, 0xffb03c],
  ["师走·心", "female", "spiky", 0xf2f7ea, 0x9b6cff, 0xffeadc, 0xff5f9f, 0xa8dc86, 0xb48cff, 0xff5f9f],
  ["睦月·初春", "female", "drill", 0xffeef0, 0xff5f8f, 0xffe3d0, 0xffb03c, 0xff9f9f, 0x7fe6d2, 0xffd24a],
  ["弥生·绘梨", "female", "hime", 0xf5eaff, 0xff6b6b, 0xffeadc, 0x8fe06a, 0xd0a8ff, 0xffd27f, 0xff6b8a],
  ["苍真·零", "male", "spiky", 0x1c2230, 0x6a2a4a, 0xe2b896, 0xffd24a, 0x2c3448, 0x63ffd2, 0x63ffd2],
  ["黑崎·隼", "male", "wolf", 0x20262e, 0x2c5a8a, 0xf2d4bc, 0x63ffd2, 0x3a4a66, 0xb06cff, 0xffd24a],
  ["火神·燎", "male", "ahoge", 0x2a2430, 0x39415a, 0xf2d4bc, 0xff7fd0, 0x3a2d4a, 0xff6b6b, 0xffe66a],
  ["冰刃·苍", "male", "pony", 0x16262e, 0x3a5a3a, 0xe2b896, 0xb58cff, 0x243c3c, 0x63e2ff, 0xff7a3c],
  ["雷堂·迅", "male", "bob", 0x241c28, 0x5a2a7a, 0xf2d4bc, 0xff5f8f, 0x4a2a20, 0xffb03c, 0x63e2ff],
  ["风间·彻", "male", "hime", 0x1a2c2a, 0x2c5a5a, 0xf2d4bc, 0x8fe06a, 0x2e4630, 0x8fe06a, 0x7fb8ff],
  ["月咏·辉", "male", "drill", 0x2c1c24, 0x7a5a1c, 0xe2b896, 0x7fb8ff, 0x3e2a4c, 0xff8fd0, 0x8fe06a],
  ["星野·昴", "male", "long", 0x222a3a, 0x4a5a78, 0xf2d4bc, 0x63e2ff, 0x24425e, 0xffe27a, 0xff5f8f],
  ["天城·牙", "male", "cat", 0x2e2618, 0x5a2a6a, 0xf2d4bc, 0xff7a3c, 0x4a3a18, 0x9fb6ff, 0xb58cff],
  ["神谷·岳", "male", "spiky", 0x1e1e28, 0x1c4a6a, 0xe2b896, 0xffe66a, 0x363a46, 0x7ad8ff, 0xff7fd0],
  ["八神·焰", "male", "wolf", 0x281a34, 0x7a3a2a, 0xf2d4bc, 0xffd24a, 0x3e2a54, 0xd0a8ff, 0x63ffd2],
  ["九鬼·豪", "male", "ahoge", 0x14222e, 0x4a4a5a, 0xf2d4bc, 0x63ffd2, 0x1e3a50, 0xbfe8ff, 0xffd24a],
  ["十文字·彻", "male", "pony", 0x1c2230, 0x6a2a4a, 0xe2b896, 0xff7fd0, 0x2c3448, 0xffa07a, 0xffe66a],
  ["百地·幻", "male", "bob", 0x20262e, 0x2c5a8a, 0xf2d4bc, 0xb58cff, 0x3a4a66, 0x7dff8a, 0xff7a3c],
  ["千叶·迅", "male", "hime", 0x2a2430, 0x39415a, 0xf2d4bc, 0xff5f8f, 0x3a2d4a, 0xe0e8f0, 0x63e2ff],
  ["相泽·岚", "male", "drill", 0x16262e, 0x3a5a3a, 0xe2b896, 0x8fe06a, 0x243c3c, 0x63ffd2, 0x7fb8ff],
  ["绫小路·清", "male", "long", 0x241c28, 0x5a2a7a, 0xf2d4bc, 0x7fb8ff, 0x4a2a20, 0xb06cff, 0x8fe06a],
  ["结城·刃", "male", "spiky", 0x1a2c2a, 0x2c5a5a, 0xf2d4bc, 0x63e2ff, 0x2e4630, 0xff6b6b, 0xff5f8f],
  ["卫宫·朔", "male", "wolf", 0x2c1c24, 0x7a5a1c, 0xe2b896, 0xff7a3c, 0x3e2a4c, 0x63e2ff, 0xb58cff],
  ["高坂·凌", "male", "ahoge", 0x222a3a, 0x4a5a78, 0xf2d4bc, 0xffe66a, 0x24425e, 0xffb03c, 0xff7fd0],
  ["御坂·瞬", "male", "pony", 0x2e2618, 0x5a2a6a, 0xf2d4bc, 0xffd24a, 0x4a3a18, 0x8fe06a, 0x63ffd2],
  ["一方·零", "male", "bob", 0x1e1e28, 0x1c4a6a, 0xe2b896, 0x63ffd2, 0x363a46, 0xff8fd0, 0xffd24a],
  ["空条·凌", "male", "hime", 0x281a34, 0x7a3a2a, 0xf2d4bc, 0xff7fd0, 0x3e2a54, 0xffe27a, 0xffe66a],
  ["日向·翔", "male", "drill", 0x14222e, 0x4a4a5a, 0xf2d4bc, 0xb58cff, 0x1e3a50, 0x9fb6ff, 0xff7a3c],
  ["影山·律", "male", "long", 0x1c2230, 0x6a2a4a, 0xe2b896, 0xff5f8f, 0x2c3448, 0x7ad8ff, 0x63e2ff],
  ["绿川·翔", "male", "spiky", 0x20262e, 0x2c5a8a, 0xf2d4bc, 0x8fe06a, 0x3a4a66, 0xd0a8ff, 0x7fb8ff],
  ["炎堂·爆", "male", "wolf", 0x2a2430, 0x39415a, 0xf2d4bc, 0x7fb8ff, 0x3a2d4a, 0xbfe8ff, 0x8fe06a],
  ["焦堂·焰", "male", "ahoge", 0x16262e, 0x3a5a3a, 0xe2b896, 0x63e2ff, 0x243c3c, 0xffa07a, 0xff5f8f],
  ["银月·弦", "male", "pony", 0x241c28, 0x5a2a7a, 0xf2d4bc, 0xff7a3c, 0x4a2a20, 0x7dff8a, 0xb58cff],
  ["土方·凛", "male", "bob", 0x1a2c2a, 0x2c5a5a, 0xf2d4bc, 0xffe66a, 0x2e4630, 0xe0e8f0, 0xff7fd0],
  ["冲田·飒", "male", "hime", 0x2c1c24, 0x7a5a1c, 0xe2b896, 0xffd24a, 0x3e2a4c, 0x63ffd2, 0x63ffd2],
  ["斋藤·翼", "male", "drill", 0x222a3a, 0x4a5a78, 0xf2d4bc, 0x63ffd2, 0x24425e, 0xb06cff, 0xffd24a],
  ["相良·岚", "male", "long", 0x2e2618, 0x5a2a6a, 0xf2d4bc, 0xff7fd0, 0x4a3a18, 0xff6b6b, 0xffe66a],
  ["宗介·潮", "male", "spiky", 0x1e1e28, 0x1c4a6a, 0xe2b896, 0xb58cff, 0x363a46, 0x63e2ff, 0xff7a3c],
  ["碇·弦", "male", "wolf", 0x281a34, 0x7a3a2a, 0xf2d4bc, 0xff5f8f, 0x3e2a54, 0xffb03c, 0x63e2ff],
  ["雨宫·莲", "male", "ahoge", 0x14222e, 0x4a4a5a, 0xf2d4bc, 0x8fe06a, 0x1e3a50, 0x8fe06a, 0x7fb8ff],
  ["神无·月", "male", "pony", 0x1c2230, 0x6a2a4a, 0xe2b896, 0x7fb8ff, 0x2c3448, 0xff8fd0, 0x8fe06a],
  ["夜刀神·影", "male", "bob", 0x20262e, 0x2c5a8a, 0xf2d4bc, 0x63e2ff, 0x3a4a66, 0xffe27a, 0xff5f8f],
  ["御影·迅", "male", "hime", 0x2a2430, 0x39415a, 0xf2d4bc, 0xff7a3c, 0x3a2d4a, 0x9fb6ff, 0xb58cff],
  ["苍井·空", "male", "drill", 0x16262e, 0x3a5a3a, 0xe2b896, 0xffe66a, 0x243c3c, 0x7ad8ff, 0xff7fd0],
  ["白夜·刃", "male", "long", 0x241c28, 0x5a2a7a, 0xf2d4bc, 0xffd24a, 0x4a2a20, 0xd0a8ff, 0x63ffd2],
  ["赤城·隼", "male", "spiky", 0x1a2c2a, 0x2c5a5a, 0xf2d4bc, 0x63ffd2, 0x2e4630, 0xbfe8ff, 0xffd24a],
  ["真田·幸", "male", "wolf", 0x2c1c24, 0x7a5a1c, 0xe2b896, 0xff7fd0, 0x3e2a4c, 0xffa07a, 0xffe66a],
  ["武田·信", "male", "ahoge", 0x222a3a, 0x4a5a78, 0xf2d4bc, 0xb58cff, 0x24425e, 0x7dff8a, 0xff7a3c],
  ["上杉·景", "male", "pony", 0x2e2618, 0x5a2a6a, 0xf2d4bc, 0xff5f8f, 0x4a3a18, 0xe0e8f0, 0x63e2ff],
  ["伊达·政", "male", "bob", 0x1e1e28, 0x1c4a6a, 0xe2b896, 0x8fe06a, 0x363a46, 0x63ffd2, 0x7fb8ff],
  ["长宗·元", "male", "hime", 0x281a34, 0x7a3a2a, 0xf2d4bc, 0x7fb8ff, 0x3e2a54, 0xb06cff, 0x8fe06a],
  ["毛利·元", "male", "drill", 0x14222e, 0x4a4a5a, 0xf2d4bc, 0x63e2ff, 0x1e3a50, 0xff6b6b, 0xff5f8f],
  ["岛津·义", "male", "long", 0x1c2230, 0x6a2a4a, 0xe2b896, 0xff7a3c, 0x2c3448, 0x63e2ff, 0xb58cff],
  ["服部·藏", "male", "spiky", 0x20262e, 0x2c5a8a, 0xf2d4bc, 0xffe66a, 0x3a4a66, 0xffb03c, 0xff7fd0],
];
OUTFITS_B32.forEach(r => OUTFITS.push({ name: r[0], sex: r[1], anime: true, hairStyle: r[2], tag: '二次元', uni: r[3], vest: r[4], skin: r[5], accent: r[6], helm: r[7], hair: r[8], eye: r[9] }));
/* ---- 第 59 批：新增 250 名男女角色（经典 / 战术 / 战地 / 使命 / 其它 各 50 名，每类 25 女 + 25 男；玩家可选，其他角色随机） ---- */
(function () {
  const MALE = ['阿历克斯', '罗曼', '伊万', '雷恩', '柯尔', '迪恩', '卢卡', '维克', '诺亚', '埃里', '米洛', '奥斯卡', '汉克', '奥托', '朱利', '费恩', '德克', '马库斯', '伯恩', '凯尔', '莱恩', '索尔', '艾登', '加文', '托比'];
  const FEMALE = ['艾玛', '莉娜', '克拉拉', '伊莎', '诺拉', '米娅', '安娜', '索菲', '海伦', '茱莉', '黛西', '罗莎', '凯特', '薇拉', '艾达', '琳达', '蒂娜', '莫妮', '埃拉', '萨拉', '乔安', '玛丽', '贝拉', '露西', '菲比'];
  const FAM = {
    '经典': ['贝克', '肖', '摩根', '科尔', '哈特', '格雷', '伍德', '斯通', '布莱克', '里德'],
    '战术': ['沃克', '凯恩', '福特', '罗伊', '斯隆', '迈尔斯', '普莱斯', '加西亚', '雷诺', '帕克'],
    '战地': ['诺瓦', '伊戈尔', '莫罗佐夫', '沃尔科夫', '陈', '佐藤', '金', '李', '穆勒', '杜邦'],
    '使命': ['雷耶斯', '哈珀', '桑切斯', '里昂', '克罗夫', '芬奇', '麦克斯', '霍克', '布莱恩', '斯派克'],
    '其它': ['星野', '月城', '白鸟', '神川', '水无', '天海', '空木', '风间', '雾雨', '镜']
  };
  const PAL = {
    '经典': [[0x4a5a4a, 0x2a342a, 0x3a4a5a], [0x6a5a3a, 0x3c3220, 0x4a3c26], [0x3a4a5a, 0x202a34, 0x2c3a4a]],
    '战术': [[0x2a3238, 0x14181c, 0x3a444c], [0x3a4032, 0x1e2218, 0x4a5240], [0x2c3038, 0x161820, 0x3c424e]],
    '战地': [[0x5a523a, 0x34301e, 0x6a6044], [0x4a4234, 0x282418, 0x5a5040], [0x3e4a36, 0x222a1c, 0x4c5a42]],
    '使命': [[0x1e2228, 0x0e1014, 0x2a2e36], [0x2e2622, 0x181410, 0x3e342c], [0x222a32, 0x101418, 0x2e3a44]],
    '其它': [[0x3a2e4a, 0x1e1628, 0x4a3c5e], [0x2e3e4a, 0x162028, 0x3c5262], [0x4a2e3a, 0x281620, 0x5e3c4a]]
  };
  const HATS = ['helmet', 'boonie', 'cap', 'beret', 'hood', 'skull', 'gasmask', 'visor', 'headset'];
  const ACC = [0xffd24a, 0x63e2ff, 0x7dff8a, 0xff7a5a, 0xb388ff, 0xffc46b, 0x5fd8ff, 0xff5f9f];
  const SKINS = [0xe2b896, 0xd2a479, 0xc79a72, 0xb98a62, 0x9c7452, 0xf0c8a6];
  const HAIRS = [0x1c1a18, 0x2c221c, 0x3a2c20, 0x5a4030, 0x1a2028, 0x6a4a2a, 0x8a7a6a];
  const sh = (c, f) => { const r = Math.min(255, Math.max(0, Math.round(((c >> 16) & 255) * f))), g = Math.min(255, Math.max(0, Math.round(((c >> 8) & 255) * f))), b = Math.min(255, Math.max(0, Math.round((c & 255) * f))); return (r << 16) | (g << 8) | b; };
  let k = 0;
  Object.keys(FAM).forEach(tag => {
    for (let i = 0; i < 50; i++) {
      const female = i % 2 === 0, gi = Math.floor(i / 2);
      const fn = female ? FEMALE[gi] : MALE[gi], sn = FAM[tag][gi % 10];
      const p = PAL[tag][i % 3], hat = female ? ['cap', 'beret', 'headset', 'visor', 'hood', 'helmet'][gi % 6] : HATS[(gi + k) % HATS.length];
      const o = {
        name: fn + '·' + sn, sex: female ? 'female' : 'male', tag, hat,
        uni: sh(p[0], 0.86 + (gi % 5) * 0.07), vest: sh(p[1], 0.9 + (i % 4) * 0.08), helm: sh(p[2], 0.82 + (gi % 6) * 0.06),
        skin: SKINS[i % SKINS.length], accent: ACC[(gi + k) % ACC.length], hair: HAIRS[(i + k) % HAIRS.length], eye: ACC[(gi + 2) % ACC.length]
      };
      if (female && (gi % 7 === 0)) o.heavy = true;
      if (!female && (gi % 5 === 0)) o.beard = true;
      if (i % 11 === 0) o.heavy = true;
      OUTFITS.push(o); k++;
    }
  });
})();
G.OUTFITS = OUTFITS;

/* ---- 第 33 批：角色 / 枪皮肤解锁系统（初始仅开放少量新手角色与皮肤；军衔晋升 / 军需箱 / 抽奖 / 赛季通行证 / 隐藏一键解锁可获得；人机不受限制） ---- */
const STARTER_OUTFITS = [0, 1, 4, 6];   // 夜狼 / 丛林猎手 / 暗夜玫瑰 / 樱井·绯雪
const STARTER_SKINS = [0, 1, 2, 3];     // 丛林迷彩 / 沙漠迷彩 / 雪地迷彩 / 城市数码
function outfitUnlockRank(idx) {
  idx = Math.max(0, Math.floor(idx || 0));
  if (STARTER_OUTFITS.indexOf(idx) >= 0) return 1;
  return 2 + Math.floor(idx / 2);       // 军衔 2 ~ 69 逐级解锁全部角色
}
function skinUnlockRank(idx) {
  idx = Math.max(0, Math.floor(idx || 0));
  if (STARTER_SKINS.indexOf(idx) >= 0) return 1;
  return 2 + Math.floor(Math.max(0, idx - 4) / 8);   // 军衔 2 ~ 41 逐级解锁全部 320 款皮肤
}
function _collHas(S, key, val) {
  if (!S) return false;
  return !!((Array.isArray(S[key]) && S[key].indexOf(val) >= 0) ||
    (S.coll && Array.isArray(S.coll[key]) && S.coll[key].indexOf(val) >= 0) ||
    (S.bp && S.bp.coll && Array.isArray(S.bp.coll[key]) && S.bp.coll[key].indexOf(val) >= 0));
}
function outfitUnlocked(idx, st) {
  idx = parseInt(idx, 10); if (isNaN(idx) || idx < 0 || idx >= OUTFITS.length) return false;
  const S = st || G.S;
  if (S && S.unlockAll) return true;
  if (STARTER_OUTFITS.indexOf(idx) >= 0) return true;
  if (S && _collHas(S, 'unlockedOutfits', idx)) return true;
  if (S && _collHas(S, 'chars', idx)) return true;
  const rank = S ? (S.rank && S.totalXP == null ? S.rank : rankFromXP(S.totalXP || 0).rank) : 1;
  return rank >= outfitUnlockRank(idx);
}
function outfitUnlockText(idx) { return '需要军衔「' + rankNameOf(outfitUnlockRank(idx)) + '」解锁'; }
function skinUnlocked(idOrIdx, st) {
  let sk = null;
  if (typeof idOrIdx === 'number') sk = GUN_SKINS[idOrIdx];
  else if (idOrIdx && typeof idOrIdx === 'object') sk = idOrIdx;
  else sk = GUN_SKIN_MAP[idOrIdx];
  if (!sk) return false;
  const S = st || G.S;
  if (S && S.unlockAll) return true;
  if (STARTER_SKINS.indexOf(sk.idx) >= 0) return true;
  if (S && _collHas(S, 'unlockedSkins', sk.id)) return true;
  if (S && ((S.coll && Array.isArray(S.coll.skins) && S.coll.skins.indexOf(sk.id) >= 0) ||
    (S.bp && S.bp.coll && Array.isArray(S.bp.coll.skins) && S.bp.coll.skins.indexOf(sk.id) >= 0))) return true;
  const rank = S ? (S.rank && S.totalXP == null ? S.rank : rankFromXP(S.totalXP || 0).rank) : 1;
  return rank >= skinUnlockRank(sk.idx);
}
function skinUnlockText(idOrIdx) { const sk = (typeof idOrIdx === 'object') ? idOrIdx : (typeof idOrIdx === 'number' ? GUN_SKINS[idOrIdx] : GUN_SKIN_MAP[idOrIdx]); return '需要军衔「' + rankNameOf(skinUnlockRank(sk ? sk.idx : 0)) + '」解锁'; }
/* 第 65 批：把随机解锁与指定解锁拆开，供每月签到发放指定角色 / 枪皮并复用同一套收藏记录 */
function _grantOutfitIdx(idx) {
  const S = G.S; if (!S) return null;
  idx = parseInt(idx, 10);
  if (isNaN(idx) || idx < 0 || idx >= OUTFITS.length) return null;
  if (outfitUnlocked(idx, S)) return null;
  S.unlockedOutfits = Array.isArray(S.unlockedOutfits) ? S.unlockedOutfits : [];
  if (S.unlockedOutfits.indexOf(idx) < 0) S.unlockedOutfits.push(idx);
  if (S.bp && S.bp.coll) { S.bp.coll.chars = Array.isArray(S.bp.coll.chars) ? S.bp.coll.chars : []; if (S.bp.coll.chars.indexOf(idx) < 0) S.bp.coll.chars.push(idx); }
  const o = OUTFITS[idx];
  return { idx, name: o.name, anime: !!o.anime, tag: o.tag || '' };
}
function _grantSkin(sk) {
  const S = G.S; if (!S || !sk) return null;
  if (skinUnlocked(sk.id, S)) return null;
  S.unlockedSkins = Array.isArray(S.unlockedSkins) ? S.unlockedSkins : [];
  if (S.unlockedSkins.indexOf(sk.id) < 0) S.unlockedSkins.push(sk.id);
  if (S.bp && S.bp.coll) { S.bp.coll.skins = Array.isArray(S.bp.coll.skins) ? S.bp.coll.skins : []; if (S.bp.coll.skins.indexOf(sk.id) < 0) S.bp.coll.skins.push(sk.id); }
  return { id: sk.id, idx: sk.idx, name: sk.name, rarity: sk.rarity, anime: sk.anime, dyn: sk.dyn };
}
function unlockRandomChar() {
  const S = G.S; if (!S) return null;
  const locked = []; for (let i = 0; i < OUTFITS.length; i++) if (!outfitUnlocked(i, S)) locked.push(i);
  if (!locked.length) return null;
  return _grantOutfitIdx(locked[Math.floor(Math.random() * locked.length)]);
}
function unlockRandomSkin() {
  const S = G.S; if (!S) return null;
  const locked = GUN_SKINS.filter(sk => !skinUnlocked(sk.id, S));
  if (!locked.length) return null;
  return _grantSkin(locked[Math.floor(Math.random() * locked.length)]);
}
function unlockOutfitByIdx(idx) { return _grantOutfitIdx(idx); }
function unlockSkinById(idOrIdx) { const sk = (typeof idOrIdx === 'number') ? GUN_SKINS[idOrIdx] : GUN_SKIN_MAP[idOrIdx]; return _grantSkin(sk); }
G.STARTER_OUTFITS = STARTER_OUTFITS; G.STARTER_SKINS = STARTER_SKINS;
G.unlockOutfitByIdx = unlockOutfitByIdx; G.unlockSkinById = unlockSkinById;
G.outfitUnlockRank = outfitUnlockRank; G.skinUnlockRank = skinUnlockRank;
G.outfitUnlocked = outfitUnlocked; G.skinUnlocked = skinUnlocked;

/* ============ 第 86 批：随机补发「玩家尚未拥有」的收藏品（名片 / 枪皮 / 角色 / 武器） ============ */
function _grantCard(id) {
  const S = G.S; if (!S) return null;
  const c = CARDS.find(x => x.id === id); if (!c) return null;
  S.unlockedCards = Array.isArray(S.unlockedCards) ? S.unlockedCards : [];
  if (S.unlockedCards.indexOf(id) < 0) S.unlockedCards.push(id);
  if (S.bp && S.bp.coll) { S.bp.coll.cards = Array.isArray(S.bp.coll.cards) ? S.bp.coll.cards : []; if (S.bp.coll.cards.indexOf(id) < 0) S.bp.coll.cards.push(id); }
  return { id, name: c.name, title: c.title || '', static: !!c.static };
}
function _grantWeapon(id) {
  const S = G.S; if (!S) return null;
  const w = WEAPONS.find(x => x.id === id); if (!w) return null;
  S.bpWeapons = S.bpWeapons || {}; S.bpWeapons[id] = true;
  if (S.bp && S.bp.coll) { S.bp.coll.weapons = Array.isArray(S.bp.coll.weapons) ? S.bp.coll.weapons : []; if (S.bp.coll.weapons.indexOf(id) < 0) S.bp.coll.weapons.push(id); }
  return { id, name: w.name, cls: w.cls || '' };
}
/* 汇总未拥有物品：kinds 可含 'card' | 'skin' | 'char' | 'weapon' */
function missingCollectibles(kinds, S) {
  S = S || G.S; if (!S) return [];
  kinds = kinds || ['card', 'skin', 'char', 'weapon'];
  const out = [];
  if (kinds.indexOf('card') >= 0) {
    const owned = (typeof cardsUnlocked === 'function') ? cardsUnlocked(S) : [];
    for (const c of CARDS) if (owned.indexOf(c.id) < 0 && !(Array.isArray(S.unlockedCards) && S.unlockedCards.indexOf(c.id) >= 0) && !(S.unlockAll)) out.push({ kind: 'card', id: c.id, name: c.name, sub: (c.static ? '静态名片' : '动态名片'), icon: '🖼' });
  }
  if (kinds.indexOf('skin') >= 0) for (const sk of GUN_SKINS) if (!skinUnlocked(sk.id, S)) out.push({ kind: 'skin', id: sk.id, name: sk.name, rarity: sk.rarity || 'rare', dyn: !!sk.dyn, sub: (sk.dyn ? '动态' : '静态') + '枪皮', icon: '🎨' });
  if (kinds.indexOf('char') >= 0) for (let i = 0; i < OUTFITS.length; i++) if (!outfitUnlocked(i, S)) out.push({ kind: 'char', idx: i, name: OUTFITS[i].name, anime: !!OUTFITS[i].anime, sub: (OUTFITS[i].anime ? '二次元' : '战术') + '角色', icon: '🎭' });
  if (kinds.indexOf('weapon') >= 0) for (const w of WEAPONS) if (!w.melee && w.id && !G.weaponUnlocked(w)) out.push({ kind: 'weapon', id: w.id, name: w.name, cls: w.cls || '', sub: '武器', icon: '🔫' });
  return out;
}
/* 随机挑一个未拥有物品并立刻发放；返回 { kind, name, text, ... }；全部拥有时返回 null */
function grantRandomMissing(kinds, rng) {
  const S = G.S; if (!S) return null;
  const list = missingCollectibles(kinds, S);
  if (!list.length) return null;
  const r = (typeof rng === 'function') ? rng() : Math.random();
  const pick = list[Math.min(list.length - 1, Math.floor(r * list.length))];
  if (pick.kind === 'card') _grantCard(pick.id);
  else if (pick.kind === 'skin') _grantSkin(GUN_SKIN_MAP[pick.id]);
  else if (pick.kind === 'char') _grantOutfitIdx(pick.idx);
  else if (pick.kind === 'weapon') _grantWeapon(pick.id);
  pick.text = '解锁' + (pick.kind === 'card' ? '名片' : pick.kind === 'skin' ? '枪皮' : pick.kind === 'char' ? '角色' : '武器') + '「' + pick.name + '」';
  pick.unlocked = true;
  return pick;
}
G._grantCard = _grantCard; G._grantWeapon = _grantWeapon;
G.missingCollectibles = missingCollectibles; G.grantRandomMissing = grantRandomMissing;
/* 第 93 批：已取消「未知信号」隐藏奖励与隐藏专属名片（大厅隐藏发现入口一并移除）。 */
G.outfitUnlockText = outfitUnlockText; G.skinUnlockText = skinUnlockText;
G.unlockRandomChar = unlockRandomChar; G.unlockRandomSkin = unlockRandomSkin;
function normalizeUnlockSave(s) {
  if (!s || typeof s !== 'object') return s;
  if (!Array.isArray(s.unlockedOutfits)) s.unlockedOutfits = [];
  if (!Array.isArray(s.unlockedSkins)) s.unlockedSkins = [];
  if (!s.char || typeof s.char !== 'object') s.char = { gender: 'male', outfit: 0 };
  if (!OUTFITS[s.char.outfit]) s.char.outfit = 0;
  // 兼容旧存档 / 旧云端存档：保留当前已选角色与已装备皮肤，避免既有外观突然丢失
  if (!outfitUnlocked(s.char.outfit, s) && s.unlockedOutfits.indexOf(s.char.outfit) < 0) s.unlockedOutfits.push(s.char.outfit);
  if (s.skins && typeof s.skins === 'object') {
    for (const wk in s.skins) {
      const sid = s.skins[wk]; if (!GUN_SKIN_MAP[sid]) { delete s.skins[wk]; continue; }
      if (!skinUnlocked(sid, s) && s.unlockedSkins.indexOf(sid) < 0) s.unlockedSkins.push(sid);
    }
  }
  return s;
}
G.normalizeUnlockSave = normalizeUnlockSave;

/* ------------------------------ 人机随机名字 ------------------------------ */
const NAME_POOL = ['孤狼', '夜枭', '铁血', '赤瞳', '毒蜂', '残月', '钢牙', '鬼手', '北辰', '雷鸣', '霜刃', '血鹰',
  '沙暴', '沉舟', '青锋', '零度', '黑曜', '猎隼', '断刃', '荒原', '天蝎', '破晓', '疾风', '玄冰', '无名', '夜行者',
  '冷月', '赤焰', '银钩', '风切', '暴雨', '灰烬', '暮光', '烛龙', '狼毒', '白鸦', '黯星', '石佛'];
const NAME_PREFIX = ['', '', '', '【老兵】', 'xX', 'RUSH·', 'K·', 'TAC·', '幽灵·', '代号', 'SGT·', '零·'];
const NAME_SUFFIX = ['', '', '', '9', '77', '_CN', '·07', '·X', '·1', '【战队】', '·Pro', '_GG', '666'];
// 各语言专属昵称池：人机用什么语言聊天，就用对应语言的昵称
const BOT_NAMES_BY_LANG = {
  zh: { pre: NAME_PREFIX, pool: NAME_POOL, suf: NAME_SUFFIX, num: '·', fb: '特勤' },
  py: { pre: ['', '', '', 'Xiao ', 'Da ', 'Lao ', 'A ', 'Tie ', 'Ye ', 'Feng ', 'K '], pool: ['Long', 'Hu', 'Lang', 'Ying', 'Xiong', 'Bao', 'Feng', 'Lei', 'Huo', 'Yu', 'Xing', 'Kong', 'Shan', 'Hai', 'Yun', 'Zhan', 'Tiger', 'Hao'], suf: ['', '', '', '77', '_CN', '99', '666', '07', '_SG'], num: '-', fb: 'Teqin' },
  en: { pre: ['', '', '', 'SGT ', 'CPL ', 'MAJ ', 'Sgt. ', 'Cpt. ', 'Lt. '], pool: ['Ghost', 'Reaper', 'Shadow', 'Viper', 'Steel', 'Blaze', 'Frost', 'Hawk', 'Raven', 'Tank', 'Echo', 'Spike', 'Wolf', 'Storm', 'Onyx', 'Blade', 'Rogue', 'Hunter', 'Falcon', 'Titan'], suf: ['', '', '', '77', '_US', '_UK', '99', 'X', '07', '_GG'], num: '-', fb: 'Agent' },
  es: { pre: ['', '', '', 'El ', 'Don ', 'Sgto. ', 'Cabo '], pool: ['Lobo', 'Sombra', 'Rayo', 'Halcón', 'Fuego', 'Trueno', 'Espectro', 'Águila', 'Serpiente', 'Tormenta', 'Relámpago', 'Cazador', 'Fantasma', 'Dragón', 'Fénix'], suf: ['', '', '', '77', '_MX', '_ES', '99', '07', '_AR'], num: '-', fb: 'Agente' },
  ja: { pre: ['', '', '', '疾風·', '夜桜·', '軍曹·', '暁·'], pool: ['疾風', '夜桜', '蒼龍', '鉄拳', '暁', '紅蓮', '雷電', '雪月', '黒鷹', '烈火', '月光', '銀狼', '嵐', '鬼灯', '天狗', '桜花', '紫電', '白虎'], suf: ['', '', '', '77', '·零', '·参', '九', '·壱'], num: '·', fb: '兵士' },
  ru: { pre: ['', '', '', 'Серж. ', 'Кап. ', 'Ст. ', 'Лейт. '], pool: ['Волк', 'Тень', 'Гром', 'Сокол', 'Мороз', 'Змей', 'Буран', 'Клык', 'Феникс', 'Сталь', 'Вихрь', 'Кобра', 'Шторм', 'Титан', 'Призрак'], suf: ['', '', '', '77', '_RU', '99', '07', '_СССР'], num: '-', fb: 'Боец' }
};
function genBotName(used, lang) {
  const L = BOT_NAMES_BY_LANG[lang] || BOT_NAMES_BY_LANG.zh;
  // 先随机抽 80 次，抽到没被占用的就直接用
  for (let i = 0; i < 80; i++) {
    const n = choice(L.pre) + choice(L.pool) + choice(L.suf);
    if (!used || !used.has(n)) { if (used) used.add(n); return n; }
  }
  // 兜底：按固定步长遍历池子 + 编号，保证同一场里绝不重名
  for (let k = 0; k < 6000; k++) {
    const a = L.pool[(k * 7 + 3) % L.pool.length], b = L.pre[(k * 3 + 1) % L.pre.length], c = L.suf[(k * 5 + 2) % L.suf.length];
    let n = b + a + c;
    if (used && used.has(n)) n = a + L.num + (10 + (k % 90)) + (k >= 900 ? String.fromCharCode(65 + (k % 26)) : '');
    if (!used || !used.has(n)) { if (used) used.add(n); return n; }
  }
  const n = L.fb + rndInt(1000, 9999);
  if (used) used.add(n);
  return n;
}
G.BOT_NAMES_BY_LANG = BOT_NAMES_BY_LANG;
G.genBotName = genBotName;

/* ------------------------------ 人机聊天台词（中文 / 拼音 / 多语言） ------------------------------ */
/* ------------------------------ 连杀技能表（第五批新增 5 个技能：无人机 / 炮塔 / EMP / 迫击炮 / 空袭） ------------------------------ */
const STREAKS = [
  { id: 'uav',        name: '无人侦察机',      icon: '📡', kills: 3, key: 'F1', desc: '开启后持续 15 秒扫描小地图，全部敌人位置显示在小地图' },
  { id: 'counteruav', name: '反侦察机',        icon: '🛰', kills: 3, key: 'F1', desc: '开启后干扰敌方无人机侦察 15 秒，期间敌人无人侦察失效' },
  { id: 'sentry',     name: '哨戒机枪',        icon: '🔫', kills: 5, key: 'F2', desc: '部署自动哨戒机枪，高速扫射敌人 18 秒（第 123 批强化射速）' },
  { id: 'heli',       name: '空中直升机支援',  icon: '🚁', kills: 7, key: 'F3', desc: '空中直升机支援抵达战区，自动巡猎敌人 15 秒' },
  // 第 121 批：新增 5 个连杀技能（电磁脉冲 / 蜂群无人机 / 迫击炮齐射 / 炮火支援 / 战机空袭）
  { id: 'emp',        name: '电磁脉冲',        icon: '⚡', kills: 9,  key: 'F1', desc: '释放 EMP：致盲并伤害 16 米内敌人，全场敌人位置标记 10 秒' },
  { id: 'drones',     name: '蜂群无人机',      icon: '✦', kills: 11, key: 'F2', desc: '释放 6 架追踪无人机，自动电击附近敌人 8 秒' },
  { id: 'mortar',     name: '迫击炮齐射',      icon: '▲', kills: 13, key: 'F3', desc: '对敌人聚集处进行 10 发迫击炮齐射' },
  { id: 'arty',       name: '炮火支援',        icon: '✹', kills: 15, key: 'F3', desc: '对多名敌人所在位置进行 8 发炮火覆盖' },
  { id: 'airstrike',  name: '战机空袭',        icon: '✈', kills: 17, key: 'F3', desc: '三架战机编队掠场，投下 12 枚航弹' },
  // 第 142 批：五连杀 / 七连杀各新增一种特殊武器类连杀技能（重型喷火器 / 天基激光炮）
  { id: 'flamer',     name: '重型喷火器',      icon: '🔥', kills: 5,  key: 'F2', desc: '部署重型喷火器，向前方扇形喷射烈焰持续灼烧敌人 12 秒' },
  { id: 'laser',      name: '天基激光炮',      icon: '🎯', kills: 7,  key: 'F3', desc: '呼叫轨道激光炮，对最多 3 名敌人所在位置降下光柱造成范围爆炸伤害' }
];
G.STREAKS = STREAKS;
/* 第 155 批：连杀技能分类 —— 按解锁连杀数分类，每一类同时只能选择 1 种（同类多个技能为互斥选项） */
const STREAK_CATS = (() => {
  const cats = [], byKills = {};
  for (const sk of STREAKS) {
    if (!byKills[sk.kills]) { byKills[sk.kills] = { kills: sk.kills, key: sk.key, ids: [] }; cats.push(byKills[sk.kills]); }
    byKills[sk.kills].ids.push(sk.id);
  }
  return cats.sort((a, b) => a.kills - b.kills);
})();
G.STREAK_CATS = STREAK_CATS;
G.defaultStreaks = function () { return STREAK_CATS.map(c => c.ids[0]); };
G.sanitizeStreaks = function (list) {
  // 每类恰好保留 1 种：优先保留玩家已选的，未选则回退该类默认（STREAKS 中首个）技能
  const arr = Array.isArray(list) ? list : [];
  return STREAK_CATS.map(c => c.ids.find(id => arr.indexOf(id) >= 0) || c.ids[0]);
};
G.streakCategoryOf = function (id) {
  const sk = STREAKS.find(x => x.id === id);
  return sk ? (STREAK_CATS.find(c => c.kills === sk.kills) || null) : null;
};
/* 第 121 批：人机连杀奖励随机池（人机达成连杀后从该池随机抽取） */
G.BOT_STREAK_POOL = ['sentry', 'heli', 'drones', 'emp', 'mortar', 'arty', 'airstrike'];
/* 爆破 / 军备 / 狙击 三类竞技模式禁用全部主动技能（连杀奖励 / 脉冲扫描 / 投掷物） */
G.NO_SKILL_MODES = ['sd', 'gg', 'sniper', 'melee', 'pistol', 'shotgun', 'roulette'];   // 第 104 批：轮盘大乱斗同样禁用全部技能 / 投掷物 / 连杀
G.skillsOff = function (mode) { return G.NO_SKILL_MODES.indexOf(mode) >= 0; };

/* 第 113 批：系统彻底删除（保留连杀技能节奏常量）；第 121 批：连杀冷却平衡（玩家/人机统一节奏） */
G.SKILL_CD = 5;             // 玩家每次释放连杀技能后的个人冷却（秒）
G.SKILL_GLOBAL_CD = 2.5;    // 全场技能公共节奏锁：任意玩家/人机释放技能后 2.5 秒内不可再放
G.BOT_SKILL_CD_MIN = 9; G.BOT_SKILL_CD_MAX = 15;    // 人机连续两次连杀技能的间隔（秒）
G.baseMods = function () { return { dmg: 1, rpm: 1, reload: 1, speed: 1, head: 1, spread: 1, lethalCd: 1, drop: 1, mag: 1, regen: 0, lifesteal: 0, luck: 0, hp: 0,
  ads: 1, nadeDmg: 1, nadeRadius: 1, melee: 1, armor: 1, tough: 1, ammo: 1, xp: 1, credit: 1, crit: 0, tacticalCd: 1, headProtect: 1, startArmor: 0,
  arDmg: 1, smgDmg: 1, shotgunDmg: 1, lmgDmg: 1, sniperDmg: 1, pistolDmg: 1, rocketDmg: 1, closeDmg: 1, longDmg: 1, lowHpDmg: 1,
  armorPen: 0, critDmg: 1, recoilCtl: 1, adsSpread: 1, hipSpread: 1, shootMove: 1, burstCtl: 1, vehicleDmg: 1,
  bulletArmor: 1, meleeArmor: 1, closeArmor: 1, longArmor: 1, lowHpArmor: 1, vehicleResist: 1, spawnShield: 0, regenDelay: 0, healPower: 1, medSpeed: 1,
  killHeal: 0, killReload: 1, ammoOnKill: 0, sprintSpeed: 1, adsMove: 1, crouchSpeed: 1, slideBoost: 1, vaultSpeed: 1, reloadMove: 1, swapSpeed: 1, strafeSpeed: 1, lowHpSpeed: 1,
  slideCd: 1, vaultCd: 1, vehicleSpeed: 1, vehicleTurn: 1, killRush: 1, killGuard: 1, flashResist: 1, slowResist: 1, medArmor: 1, lowHpRegen: 0 }; };

/* ============ 第 114 批：随机强化养成已彻底删除（仅保留空数据与兼容占位函数） ============ */
const META_UPS = [];
G.META_UPS = META_UPS;
G.BOT_META_GROW_MAX = 0;
G.BOT_META_EXCLUDE = [];
G.BOT_META_POOL = [];
/* 第 114 批：强化养成删除后不再产生任何属性加成 */
G.applyMetaToRaw = function (m) { return m; };
G.normalizeMods = function (raw) {
  const mul = (v, lo, hi) => Math.min(hi, Math.max(lo, Number.isFinite(v) ? v : 1));
  return {
    dmg: Math.max(0.2, raw.dmg), rpm: Math.max(0.3, raw.rpm), reload: Math.min(1, Math.max(0.35, raw.reload)),
    speed: Math.max(0.5, raw.speed), head: Math.max(0.5, raw.head), spread: Math.max(0.30, raw.spread),
    lethalCd: Math.max(0.30, raw.lethalCd), drop: Math.max(0.5, raw.drop), mag: Math.max(0.5, raw.mag),
    regen: Math.max(0, raw.regen), lifesteal: Math.max(0, raw.lifesteal), luck: Math.max(0, raw.luck),
    ads: Math.min(2.2, Math.max(0.5, raw.ads)), nadeDmg: Math.max(0.4, raw.nadeDmg), nadeRadius: Math.min(2.2, Math.max(0.5, raw.nadeRadius)),
    melee: Math.max(0.4, raw.melee), armor: Math.min(1, Math.max(0.3, raw.armor)), tough: Math.min(1, Math.max(0.4, raw.tough)),
    headProtect: Math.min(1, Math.max(0.35, raw.headProtect)), ammo: Math.max(0.5, raw.ammo), xp: Math.max(0.5, raw.xp),
    credit: Math.max(0.5, raw.credit), crit: Math.min(0.75, Math.max(0, raw.crit)), tacticalCd: Math.min(1, Math.max(0.35, raw.tacticalCd)),
    startArmor: Math.max(0, raw.startArmor),
    arDmg: mul(raw.arDmg, 0.5, 2.5), smgDmg: mul(raw.smgDmg, 0.5, 2.5), shotgunDmg: mul(raw.shotgunDmg, 0.5, 2.5), lmgDmg: mul(raw.lmgDmg, 0.5, 2.5), sniperDmg: mul(raw.sniperDmg, 0.5, 2.5), pistolDmg: mul(raw.pistolDmg, 0.5, 2.5),
    rocketDmg: mul(raw.rocketDmg, 0.5, 2.5), closeDmg: mul(raw.closeDmg, 0.5, 2.2), longDmg: mul(raw.longDmg, 0.5, 2.2), lowHpDmg: mul(raw.lowHpDmg, 0.5, 2.2), armorPen: Math.min(0.8, Math.max(0, raw.armorPen || 0)), critDmg: mul(raw.critDmg, 1, 2.5),
    recoilCtl: mul(raw.recoilCtl, 0.4, 1), adsSpread: mul(raw.adsSpread, 0.35, 1), hipSpread: mul(raw.hipSpread, 0.35, 1), shootMove: mul(raw.shootMove, 0.35, 1), burstCtl: mul(raw.burstCtl, 0.35, 1), vehicleDmg: mul(raw.vehicleDmg, 0.5, 3),
    bulletArmor: mul(raw.bulletArmor, 0.35, 1), meleeArmor: mul(raw.meleeArmor, 0.35, 1), closeArmor: mul(raw.closeArmor, 0.35, 1), longArmor: mul(raw.longArmor, 0.35, 1), lowHpArmor: mul(raw.lowHpArmor, 0.35, 1), vehicleResist: mul(raw.vehicleResist, 0.35, 1),
    spawnShield: Math.min(5, Math.max(0, raw.spawnShield || 0)), regenDelay: Math.min(0, Math.max(-4, raw.regenDelay || 0)), healPower: mul(raw.healPower, 0.5, 3), medSpeed: mul(raw.medSpeed, 0.5, 2.5),
    killHeal: Math.min(30, Math.max(0, raw.killHeal || 0)), killReload: mul(raw.killReload, 1, 3), ammoOnKill: Math.min(0.5, Math.max(0, raw.ammoOnKill || 0)),
    sprintSpeed: mul(raw.sprintSpeed, 0.5, 2.5), adsMove: mul(raw.adsMove, 0.5, 2.5), crouchSpeed: mul(raw.crouchSpeed, 0.5, 2.5), slideBoost: mul(raw.slideBoost, 0.5, 2.5), vaultSpeed: mul(raw.vaultSpeed, 0.5, 2.5),
    reloadMove: mul(raw.reloadMove, 0.5, 2.5), swapSpeed: mul(raw.swapSpeed, 0.5, 2.5), strafeSpeed: mul(raw.strafeSpeed, 0.5, 2.5), lowHpSpeed: mul(raw.lowHpSpeed, 0.5, 2.5),
    slideCd: mul(raw.slideCd, 0.35, 1), vaultCd: mul(raw.vaultCd, 0.35, 1), vehicleSpeed: mul(raw.vehicleSpeed, 0.5, 2.5), vehicleTurn: mul(raw.vehicleTurn, 0.5, 2.5),
    killRush: mul(raw.killRush, 0.5, 2.5), killGuard: mul(raw.killGuard, 0.35, 1), flashResist: mul(raw.flashResist, 0.3, 1), slowResist: mul(raw.slowResist, 0.25, 1), medArmor: mul(raw.medArmor, 0.35, 1), lowHpRegen: Math.min(4, Math.max(0, raw.lowHpRegen || 0))
  };
};
/* 第 114 批：随机强化养成全部删除，以下仅保留兼容占位（恒不生效） */
G.metaWeaponMul = function () { return 1; };
G.metaDistMul = function () { return 1; };
G.metaDistArmorMul = function () { return 1; };
G.metaLowHpMul = function () { return 1; };
G.metaAllMaxed = function () { return true; };
G.META_META_CP_FALLBACK = 80;   // 旧档强化等级折算 CP（每级 80 CP）
G.rollBotMeta = function () { return null; };
G.metaCost = function () { return 0; };
G.metaLevel = function () { return 0; };

const CHAT_LINES = {
  start: {
    zh: ['准备出击，跟我走！', '全员就位，按计划行动。', '都打起精神来！'],
    py: ['Zhǔnbèi chūjī, gēn wǒ zǒu!', 'Quányuán jiùwèi, àn jìhuà xíngdòng!', 'Dōu dǎqǐ jīngshén lái!'],
    en: ['Lock and load, moving out!', 'Stay sharp, team!', 'Let\'s get this done.'],
    es: ['¡Carguen y avancen!', '¡Atentos, equipo!', '¡Vamos allá!'],
    ja: ['出撃準備、行くぞ！', 'チーム、油断するな。', '作戦開始だ！'],
    ru: ['Заряжай и вперёд!', 'Держим строй, команда!', 'Начинаем операцию!']
  },
  kill: {
    zh: ['目标已清除！', '干掉一个，继续推进。', '这枪打得漂亮吧？'],
    py: ['Mùbiāo yǐ qīngchú!', 'Gàndiào yí gè, jìxù tuījìn!', 'Zhè qiāng dǎ de piàoliang ba?'],
    en: ['Target down!', 'Got one, keep pushing.', 'Too easy!'],
    es: ['¡Objetivo abatido!', '¡Uno menos, sigan!', '¡Demasiado fácil!'],
    ja: ['ターゲット撃破！', '一人倒した、進め！', '楽勝だな！'],
    ru: ['Цель уничтожена!', 'Минус один, вперёд!', 'Слишком просто!']
  },
  death: {
    zh: ['我中弹了……', '撑住，交给你们了……', '啊！有埋伏……'],
    py: ['Wǒ zhòngdàn le…', 'Jiāogěi nǐmen le…', 'Ā! Yǒu máifú…'],
    en: ['I\'m hit…', 'Go on without me…', 'Ambush…!'],
    es: ['¡Me dieron!…', 'Sigan sin mí…', '¡Emboscada…!'],
    ja: ['やられた…', 'あとは頼んだ…', '伏兵か…！'],
    ru: ['Я ранен…', 'Продолжайте без меня…', 'Засада…!']
  },
  nade: {
    zh: ['手雷！', '吃我一颗雷！', '小心，手雷出手了！'],
    py: ['Shǒuléi!', 'Chī wǒ yì kē léi!', 'Xiǎoxīn, shǒuléi chūshǒu le!'],
    en: ['Frag out!', 'Fire in the hole!', 'Grenade away!'],
    es: ['¡Granada!', '¡Allá va una!', '¡Cuidado, granada!'],
    ja: ['手榴弾、投げる！', 'くらえ！', '手榴弾だ、逃げろ！'],
    ru: ['Граната!', 'Лови подарочек!', 'Осторожно, граната!']
  },
  tac: {
    zh: ['闪光弹来了！', '战术投掷，跟我冲！', '捂好眼睛！'],
    py: ['Shǎnguāngdàn lái le!', 'Zhànshù tóuzhì, gēn wǒ chōng!', 'Wǔ hǎo yǎnjing!'],
    en: ['Flashbang out!', 'Tactical, go go!', 'Blinded, move in!'],
    es: ['¡Luz cegadora!', '¡Táctica, vamos!', '¡Cierren los ojos!'],
    ja: ['フラッシュバン！', '行くぞ！', '目を伏せろ！'],
    ru: ['Световая, берегись!', 'Вперёд, быстро!', 'Глаза закрыть!']
  },
  plant: {
    zh: ['正在安放炸弹，掩护我！', '炸弹安装中，守住！', '我下包，你们盯住入口！'],
    py: ['Zhèngzài ānfàng zhàdàn, yǎnhù wǒ!', 'Zhàdàn ānzhuāng zhōng, shǒuzhù!', 'Wǒ xià bāo, nǐmen dīngzhù rùkǒu!'],
    en: ['Planting the bomb, cover me!', 'Bomb going down, hold them!', 'Watch the entrances!'],
    es: ['¡Colocando la bomba, cúbranme!', '¡Bomba en camino!', '¡Vigilen las entradas!'],
    ja: ['爆弾設置中、援護して！', '設置する、守れ！', '入口を見張れ！'],
    ru: ['Закладываю бомбу, прикройте!', 'Держим оборону!', 'Смотрите за входами!']
  },
  defuse: {
    zh: ['正在拆弹，帮我拖住！', '拆弹中，别让他们过来！', '掩护我，马上拆完！'],
    py: ['Zhèngzài chāidàn, bāng wǒ tuōzhù!', 'Chāidàn zhōng, bié ràng tāmen guòlái!', 'Yǎnhù wǒ, mǎshàng chāi wán!'],
    en: ['Defusing, keep them off me!', 'Cover me, defusing!', 'Almost got it, hold them!'],
    es: ['¡Desactivando, cubran la zona!', '¡Estoy desactivando!', '¡Casi termino, aguanten!'],
    ja: ['解除中、見張りを頼む！', '援護して！', 'もう少し、持ちこたえろ！'],
    ru: ['Разминирую, прикройте!', 'Не подпускайте их!', 'Почти готово, держитесь!']
  },
  streak: {
    zh: ['技能就绪，看好了！', '炮火呼叫，送他们上路！', '尝尝我的连杀奖励！'],
    py: ['Jìnéng jiùxù, kànhǎo le!', 'Pàohuǒ hūjiào, sòng tāmen shànglù!', 'Chángchang wǒ de liánshā jiǎnglì!'],
    en: ['Streak ready, watch this!', 'Fire support inbound!', 'Feel the thunder!'],
    es: ['¡Racha lista, observen!', '¡Apoyo aéreo en camino!', '¡Sientan el trueno!'],
    ja: ['スキル発動、見せてやる！', '支援要請！', '雷を味わえ！'],
    ru: ['Серия готова, смотрите!', 'Огонь с воздуха!', 'Получайте!']
  },
  reload: {
    zh: ['换弹，掩护我！', '没子弹了，稍等！'],
    py: ['Huàndàn, yǎnhù wǒ!', 'Méi zǐdàn le, shāoděng!'],
    en: ['Reloading, cover me!', 'Changing mags!'],
    es: ['¡Recargando, cúbranme!', '¡Cambiando cargador!'],
    ja: ['リロード、援護して！', '弾切れだ！'],
    ru: ['Перезарядка, прикройте!', 'Меняю магазин!']
  },
  cheer: {
    zh: ['打得漂亮！', '稳住，我们能赢！', '好配合！'],
    py: ['Dǎ de piàoliang!', 'Wěn zhù, wǒmen néng yíng!', 'Hǎo pèihé!'],
    en: ['Nice shot!', 'Stay calm, we got this!', 'Great teamwork!'],
    es: ['¡Buen disparo!', '¡Tranquilos, podemos!', '¡Buen trabajo en equipo!'],
    ja: ['ナイスショット！', '落ち着け、勝てる！', 'いい連携だ！'],
    ru: ['Отличный выстрел!', 'Спокойно, мы справимся!', 'Хорошая работа!']
  },
  spot: {
    zh: ['发现敌人，注意方位！', '那边有动静，小心！', '敌人在掩体后面！'],
    py: ['Fāxiàn dírén, zhùyì fāngwèi!', 'Nàbiān yǒu dòngjìng, xiǎoxīn!', 'Dírén zài yǎntǐ hòumiàn!'],
    en: ['Enemy spotted!', 'Contact, watch your sector!', 'Hostile behind cover!'],
    es: ['¡Enemigo a la vista!', '¡Contacto, vigilen!', '¡Hay uno tras la cobertura!'],
    ja: ['敵を発見！', '接触、警戒しろ！', '物陰に敵だ！'],
    ru: ['Вижу противника!', 'Контакт, внимание!', 'Враг за укрытием!']
  },
  /* ---- 第五批：搞笑 / 嘲讽敌人 / 调侃队友（六语种，每场不重复循环） ---- */
  tauntFoe: {
    zh: ['就这？我奶奶枪法都比你好！', '回去重练十年再来吧！', '你的瞄准镜是装饰品吗？', '谢谢你送的快递人头！', '别躲了，地图就这么大。', '菜就多练，别怪延迟。', '这波操作，建议投稿搞笑集锦。', '你是不是用脚玩的？'],
    py: ['Jiù zhè? Wǒ nǎinai qiāngfǎ dōu bǐ nǐ hǎo!', 'Huíqù chóng liàn shí nián zài lái ba!', 'Nǐ de miáozhǔnjìng shì zhuāngshìpǐn ma?', 'Xièxie nǐ sòng de kuàidì réntóu!', 'Bié duǒ le, dìtú jiù zhème dà.', 'Cài jiù duō liàn, bié guài yánchí.', 'Zhè bō cāozuò, jiànyì tóugǎo gāoxiào jíjǐn.', 'Nǐ shì bu shì yòng jiǎo wán de?'],
    en: ['Is that it? My grandma aims better!', 'Go back and practice for ten years!', 'Is your scope just for decoration?', 'Thanks for the free kill, delivery boy!', 'Stop hiding, the map is not that big.', 'Git gud, do not blame the ping.', 'That clip belongs in a fail compilation.', 'Are you playing with your feet?'],
    es: ['¿Eso es todo? ¡Mi abuela apunta mejor!', '¡Vuelve a practicar diez años!', '¿Tu mira es solo de adorno?', '¡Gracias por el regalo, repartidor!', 'Deja de esconderte, el mapa no es tan grande.', 'Entrena más y no culpes al ping.', 'Ese clip va directo a los bloopers.', '¿Estás jugando con los pies?'],
    ja: ['それだけ？うちのばあちゃんの方が上手いぞ！', '十年修行して出直せ！', 'そのスコープ、飾りか？', '無料キル届いた、ありがとう！', '隠れるな、マップは広くないぞ。', '下手なら練習しろ、ラグのせいにするな。', 'そのプレイ、爆笑集に投稿しろ。', '足で操作してるのか？'],
    ru: ['И это всё? Моя бабушка стреляет лучше!', 'Иди потренируйся лет десять!', 'У тебя прицел для красоты?', 'Спасибо за бесплатный фраг, курьер!', 'Хватит прятаться, карта не такая большая.', 'Тренируйся, а не пинг вини.', 'Этот клип попадёт в подборку фейлов.', 'Ты ногами играешь?']
  },
  tauntAlly: {
    zh: ['队友：我负责吸引火力，你们负责……看戏？', '兄弟，你是来旅游的吗？', '我方狙神，一枪不中，姿势满分。', '别乱跑，你跑得比子弹还快也没用。', '这局带你，我血压有点高。', '你站的位置真帅，就是不开枪。', '下次记得把准星对准敌人，不是天空。', '咱们能赢，只要对面比我们还菜。'],
    py: ['Duìyǒu: wǒ fùzé xīyǐn huǒlì, nǐmen fùzé……kànxì?', 'Xiōngdì, nǐ shì lái lǚyóu de ma?', 'Wǒfāng jūshén, yì qiāng bù zhòng, zīshì mǎnfēn.', 'Bié luànpǎo, nǐ pǎo de bǐ zǐdàn hái kuài yě méiyòng.', 'Zhè jú dài nǐ, wǒ xuèyā yǒudiǎn gāo.', 'Nǐ zhàn de wèizhi zhēn shuài, jiùshì bù kāiqiāng.', 'Xià cì jìde bǎ miáoxīng duìzhǔn dírén, búshì tiānkōng.', 'Zánmen néng yíng, zhǐyào duìmiàn bǐ wǒmen hái cài.'],
    en: ['Teammate: I draw fire, you guys... watch the show?', 'Bro, are you here on vacation?', 'Our sniper: zero hits, ten out of ten pose.', 'Stop running around, outrunning bullets will not help.', 'Carrying you is bad for my blood pressure.', 'You look great standing there. Shame about not shooting.', 'Next time aim at the enemy, not the sky.', 'We can win — if they are worse than us.'],
    es: ['Compañero: yo atraigo el fuego, ¿y ustedes... miran?', 'Hermano, ¿estás de vacaciones?', 'Nuestro francotirador: cero tiros, pose de diez.', 'Deja de correr, correr más rápido que las balas no sirve.', 'Cargarte me sube la presión.', 'Te ves genial ahí parado, lástima que no disparas.', 'La próxima apunta al enemigo, no al cielo.', 'Podemos ganar... si ellos son peores.'],
    ja: ['味方「俺が引きつける、お前らは……見物か？」', 'おい、観光に来たのか？', '我が軍の狙撃神、一発も当たらず姿勢は満点。', '走り回るな、弾より速くても無駄だぞ。', 'お前を連れてくと血圧が上がる。', '突っ立ってる姿はかっこいい、撃たないのが惜しい。', '次は空じゃなくて敵を狙え。', '勝てるさ、向こうがもっと下手ならな。'],
    ru: ['Союзник: я отвлекаю огонь, а вы... смотрите шоу?', 'Брат, ты сюда в отпуск приехал?', 'Наш снайпер: ноль попаданий, поза на десятку.', 'Хватит бегать, быстрее пули всё равно не убежишь.', 'Тянуть тебя — вредно для давления.', 'Красиво стоишь, жаль не стреляешь.', 'В следующий раз целься во врага, а не в небо.', 'Победим — если они ещё хуже нас.']
  },
  funny: {
    zh: ['刚吃了口饭，结果掉了个头……', '我发誓刚才那一枪是信号枪！', '老板，这敌人怎么还带锁头的？', '别催，我在思考人生和准星的关系。', '战场这么乱，不如我们先拍张合影？', '刚才那颗雷是我扔的，别问，问就是艺术。', '报告队长，我的子弹今天请假了。', '谁把掩体摆在这的？撞得我脑瓜子嗡嗡的。', '今天手感很好，就是打不中人。', '我这不是描边，是在给敌人画肖像。'],
    py: ['Gāng chī le kǒu fàn, jiéguǒ diào le gè tóu……', 'Wǒ fāshì gāngcái nà yì qiāng shì xìnhàodàn!', 'Lǎobǎn, zhè dírén zěnme hái dài suǒtóu de?', 'Bié cuī, wǒ zài sīkǎo rénshēng hé miáoxīng de guānxì.', 'Zhànchǎng zhème luàn, bùrú wǒmen xiān pāi zhāng héyǐng?', 'Gāngcái nà kē léi shì wǒ rēng de, bié wèn, wèn jiùshì yìshù.', 'Bàogào duìzhǎng, wǒ de zǐdàn jīntiān qǐngjià le.', 'Shéi bǎ yǎntǐ bǎi zài zhè de? Zhuàng de wǒ nǎoguāzi wēngwēng de.', 'Jīntiān shǒugǎn hěn hǎo, jiùshì dǎ bù zhòng rén.', 'Wǒ zhè búshì miáobian, shì zài gěi dírén huà xiàoxiàng.'],
    en: ['Took a bite of my sandwich and lost my head...', 'I swear that last shot was a flare gun!', 'Boss, why is the enemy using aimbot?', 'Hold on, I am thinking about life and crosshairs.', 'It is chaos out here — group photo first?', 'That grenade was mine. Do not ask. It is art.', 'Captain, my bullets called in sick today.', 'Who put cover here? My head is still ringing.', 'Great form today, just cannot hit anything.', 'I am not spraying — I am painting their portrait.'],
    es: ['Le di un bocado a mi sándwich y perdí la cabeza...', '¡Juro que ese disparo fue una bengala!', 'Jefe, ¿por qué el enemigo tiene aimbot?', 'Espera, estoy pensando en la vida y la mira.', 'Mucho caos aquí... ¿primero una foto grupal?', 'Esa granada fue mía. No preguntes. Es arte.', 'Capitán, mis balas se tomaron el día libre.', '¿Quién puso cobertura aquí? Me zumba la cabeza.', 'Hoy tengo buena postura, solo que no le doy a nada.', 'No estoy rociando, les estoy pintando el retrato.'],
    ja: ['ご飯を一口食べたら、頭だけ飛んだ……', 'さっきの一発は照明弾だって誓う！', '隊長、敵エイムボット使ってないか？', '待って、人生と照準の関係を考え中だ。', '戦場が騒がしい、まず記念撮影でもするか？', 'さっきの手榴弾は俺のだ。芸術だと思え。', '報告、今日うちの弾は有給休暇です。', '誰だこんな所に遮蔽物置いたの？頭がガンガンする。', '今日は調子いい、ただ当たらないだけ。', 'これは散布じゃない、敵の似顔絵を描いてるんだ。'],
    ru: ['Откусил сэндвич — и потерял голову...', 'Клянусь, последний выстрел был сигнальной ракетой!', 'Шеф, а почему у врага аимбот?', 'Погоди, я размышляю о жизни и прицеле.', 'Тут хаос — может, сначала групповое фото?', 'Та граната была моя. Не спрашивай. Это искусство.', 'Капитан, мои пули взяли отгул.', 'Кто поставил тут укрытие? Голова гудит.', 'Форма сегодня отличная, просто не попадаю.', 'Я не разбрызгиваю — я рисую их портрет.']
  }
};

/* ---- 第 34 批：人机主动团队频道台词（仅我方队友可见；六语种洗牌袋不重复） ---- */
CHAT_LINES.team = {
  zh: ['跟我走，别单独行动。', '我去看左路，你们守好右侧。', '我换弹，帮我架两秒。', '先别硬拼，等我到位一起上。', '敌人残血，跟我补一下。', '我绕后，你们正面给点压力。', '别扎堆，拉开一点枪线。', '我这里有动静，过来一个帮忙。', '保持节奏，下一波一起推进。', '收到，我掩护你，大胆往前走。'],
  py: ['Gen wo zou, bu yao dan du.', 'Wo kan zuo lu, ni men kan you.', 'Wo huan dan, bang wo liang miao.', 'Deng wo dao wei, yi qi shang.', 'Di ren can xue, gen wo bu qiang.', 'Wo rao hou, ni men zheng mian da.', 'Bu yao zhan zai yi qi.', 'Wo zhe you dong jing, lai yi ge.', 'Man man da, xia bo yi qi.', 'Shou dao, wo yan hu ni.'],
  en: ['Stay with me, do not wander off alone.', 'I will watch left, cover our right.', 'Reloading, hold the angle for two seconds.', 'Wait for me, then we push together.', 'Enemy is weak, help me finish him.', 'I am flanking, keep them busy up front.', 'Spread out, do not stack in one lane.', 'I have movement here, need one teammate.', 'Keep the pace, we push on the next wave.', 'Copy that, I have your back.'],
  es: ['Vengan conmigo, no se separen.', 'Yo cubro la izquierda, miren la derecha.', 'Recargando, cúbranme dos segundos.', 'Esperen mi llegada y avanzamos juntos.', 'Está herido, ayúdenme a rematarlo.', 'Voy por el flanco, presionen al frente.', 'Sepárense, no se junten en el mismo pasillo.', 'Hay movimiento aquí, necesito ayuda.', 'Mantengan el ritmo, avanzamos en la próxima.', 'Recibido, yo los cubro.'],
  ja: ['ついて来い、単独で突っ込むな。', '左は俺が見る、右を頼む。', 'リロードする、二秒だけ援護して。', '着くまで待って、一緒に仕掛けるぞ。', '敵は瀕死だ、トドメを頼む。', '裏に回る、正面で圧をかけてくれ。', '固まるな、射線を広げろ。', 'ここで物音がした、一人来てくれ。', '落ち着け、次の波で一緒に進む。', '了解、援護するから前へ。'],
  ru: ['Держитесь меня, по одному не лезем.', 'Я смотрю влево, прикройте правый фланг.', 'Перезарядка, подержите угол две секунды.', 'Подождите меня, пойдём вместе.', 'Враг ранен, помогите добить.', 'Я захожу сзади, давите с фронта.', 'Не толпитесь, растяните линию огня.', 'Здесь движение, нужен один напарник.', 'Держим темп, идём следующей волной.', 'Принято, я вас прикрываю.']
};

/* ---- 第 32 批：扩展人机智能聊天台词（回复队友 / 回复对手 / 玩家互动 / 战术推进 / 各模式专属）---- */
const CHAT_LINES_B32 = {
 "replyAlly": {
  "zh": [
   "收到，这就过来！",
   "明白，我帮你架枪。",
   "别慌，我掩护你。",
   "好主意，一起上！",
   "我这边安全，可以推进。",
   "收到，注意左侧敌人。",
   "没问题，跟我走。",
   "哈哈，这波配合可以。"
  ],
  "py": [
   "Shoudao, zhe jiu guolai!",
   "Mingbai, wo bang ni jia qiang.",
   "Bie huang, wo yanhu ni.",
   "Hao zhuyi, yiqi shang!",
   "Wo zhebian anquan, keyi tuijin.",
   "Shoudao, zhuyi zuoce diren.",
   "Mei wenti, gen wo zou.",
   "Haha, zhe bo peihe keyi."
  ],
  "en": [
   "Copy that, coming over!",
   "Got it, I will cover your angle.",
   "Easy, I have your back.",
   "Good call, let's move together!",
   "My side is clear, push up.",
   "Copy, watch the enemy on the left.",
   "No problem, follow me.",
   "Haha, nice teamwork."
  ],
  "es": [
   "¡Recibido, voy para allá!",
   "Entendido, te cubro el ángulo.",
   "Tranquilo, te cubro.",
   "¡Buena idea, vamos juntos!",
   "Mi zona está despejada, avancen.",
   "Recibido, cuidado con el enemigo a la izquierda.",
   "Sin problema, síganme.",
   "Jaja, buen trabajo en equipo."
  ],
  "ja": [
   "了解、すぐ行く！",
   "わかった、その角度は俺が援護する。",
   "落ち着け、背中は任せろ。",
   "いい案だ、一緒に行こう！",
   "こっちは安全だ、進め。",
   "了解、左の敵に注意しろ。",
   "問題ない、ついて来い。",
   "はは、いい連携だな。"
  ],
  "ru": [
   "Понял, уже бегу!",
   "Принято, прикрою твой сектор.",
   "Спокойно, я тебя прикрою.",
   "Хорошая идея, идём вместе!",
   "У меня чисто, можно двигаться.",
   "Принято, следи за врагом слева.",
   "Без проблем, за мной.",
   "Ха, отличная командная работа."
  ]
 },
 "replyEnemy": {
  "zh": [
   "口气不小，先活过这一枪再说！",
   "别光说，敢不敢出来对枪？",
   "收到，你的位置已经暴露了。",
   "就凭你们？再练练吧。",
   "少废话，战场上见真章！",
   "我会亲自来收你的。",
   "嘴挺硬，待会儿别跑。",
   "全队注意，对面开始叫嚣了。"
  ],
  "py": [
   "Kouqi bu xiao, xian huoguo zhe yi qiang zai shuo!",
   "Bie guang shuo, gan bu gan chulai dui qiang?",
   "Shoudao, ni de weizhi yijing baolu le.",
   "Jiu ping nimen? Zai lian lian ba.",
   "Shao feihua, zhanchang shang jian zhenzhang!",
   "Wo hui qinzi lai shou ni de.",
   "Zui ting ying, daihui'er bie pao.",
   "Quandui zhuyi, duimian kaishi jiaoxiao le."
  ],
  "en": [
   "Big talk — survive this next shot first!",
   "Stop typing and come out for a duel!",
   "Message received. Your position is exposed.",
   "You guys? Come back after more practice.",
   "Less talk, let the bullets decide!",
   "I am coming to collect you myself.",
   "Tough words. Do not run later.",
   "All units, they are trash-talking — focus up."
  ],
  "es": [
   "¡Mucha boca, primero sobrevive a este disparo!",
   "¡Deja de escribir y sal a duelar!",
   "Recibido. Tu posición está expuesta.",
   "¿Ustedes? Vuelvan cuando practiquen más.",
   "¡Menos palabras, que decidan las balas!",
   "Voy a cobrarme tu baja yo mismo.",
   "Hablas fuerte, no corras después.",
   "Atención todos, están provocando, concéntrense."
  ],
  "ja": [
   "大口を叩くな、まずこの一発を生き延びろ！",
   "口だけじゃなく出て来い、撃ち合おう！",
   "了解、お前の位置はもう割れてる。",
   "お前らごときが？もっと練習してから来い。",
   "減らず口はいい、弾で決着だ！",
   "俺が直接仕留めに行く。",
   "強気だな、後で逃げるなよ。",
   "全員注意、敵が挑発してきた。集中しろ。"
  ],
  "ru": [
   "Много слов — сначала переживи этот выстрел!",
   "Хватит печатать, выходи на дуэль!",
   "Принято. Твоя позиция раскрыта.",
   "Вы? Идите потренируйтесь сначала.",
   "Меньше слов, пусть решают пули!",
   "Я сам приду за твоим фрагом.",
   "Смелые слова. Потом не убегай.",
   "Внимание всем, они нас провоцируют — соберитесь."
  ]
 },
 "tauntPlayer": {
  "zh": [
   "玩家又倒了，看来今天手感不错。",
   "这个玩家交给我，你们去清其他人。",
   "对面那个玩家，敢不敢再来一次？",
   "又收掉一个玩家，谢谢配合。",
   "小心点，那个玩家还是有点东西的。",
   "玩家别躲了，出来堂堂正正打一场！"
  ],
  "py": [
   "Wanjia you dao le, kanlai jintian shougan bucuo.",
   "Zhege wanjia jiao gei wo, nimen qu qing qita ren.",
   "Duimian nage wanjia, gan bu gan zai lai yici?",
   "You shoudiao yi ge wanjia, xiexie peihe.",
   "Xiaoxin dian, nage wanjia haishi youdian dongxi de.",
   "Wanjia bie duo le, chulai tangtangzhengzheng da yi chang!"
  ],
  "en": [
   "Player is down again. Good day for my aim.",
   "Leave the player to me, clear the rest.",
   "Hey player, want to try that again?",
   "Another player down — thanks for playing.",
   "Careful, that player actually has some skill.",
   "Stop hiding, player — come fight fair!"
  ],
  "es": [
   "El jugador cayó otra vez. Buen día para mi puntería.",
   "Déjenme al jugador a mí, despejen el resto.",
   "Oye, jugador, ¿quieres intentarlo otra vez?",
   "Otro jugador abajo, gracias por participar.",
   "Cuidado, ese jugador sí sabe jugar.",
   "¡Deja de esconderte, jugador, pelea de frente!"
  ],
  "ja": [
   "またプレイヤーを倒した、今日は調子がいいな。",
   "プレイヤーは俺に任せろ、他を片付けろ。",
   "おいプレイヤー、もう一回やってみるか？",
   "またプレイヤーを一台、ありがとうな。",
   "油断するな、あのプレイヤーは少し腕がある。",
   "隠れてないで出てこい、正面から勝負だ！"
  ],
  "ru": [
   "Игрок снова упал. Сегодня прицел радует.",
   "Оставьте игрока мне, остальных добейте.",
   "Эй, игрок, слабо повторить?",
   "Ещё один игрок готов — спасибо за игру.",
   "Осторожно, этот игрок явно умеет играть.",
   "Хватит прятаться, игрок, выходи на честный бой!"
  ]
 },
 "push": {
  "zh": [
   "跟我推进，别停！",
   "一起压上去，他们在换弹！",
   "别分散，五秒后一起冲！",
   "左边清了，往右压！",
   "趁他们掉人，速度推进！",
   "我打头阵，你们跟上！"
  ],
  "py": [
   "Gen wo tuijin, bie ting!",
   "Yiqi ya shangqu, tamen zai huandan!",
   "Bie fensan, wu miao hou yiqi chong!",
   "Zuobian qing le, wang you ya!",
   "Chen tamen diao ren, sudu tuijin!",
   "Wo da touzhen, nimen genshang!"
  ],
  "en": [
   "Push with me, do not stop!",
   "Move up together, they are reloading!",
   "Stay together, rush in five seconds!",
   "Left is clear, push right!",
   "They are down a man, move fast!",
   "I will lead, follow me!"
  ],
  "es": [
   "¡Avancen conmigo, no paren!",
   "¡Juntos, están recargando!",
   "¡No se separen, corran en cinco segundos!",
   "¡Izquierda despejada, avancen a la derecha!",
   "¡Les falta uno, rápido!",
   "¡Yo abro paso, síganme!"
  ],
  "ja": [
   "ついて来い、止まるな！",
   "一緒に押し上げろ、敵はリロード中だ！",
   "散らばるな、5秒後に突撃！",
   "左は片付いた、右へ押せ！",
   "敵が一人減った、今だ進め！",
   "俺が先頭に立つ、続け！"
  ],
  "ru": [
   "За мной, не останавливаемся!",
   "Вперёд вместе, они перезаряжаются!",
   "Не разбегайтесь, через пять секунд рывок!",
   "Слева чисто, давим направо!",
   "У них минус один, быстрее вперёд!",
   "Я первый, прикрывайте!"
  ]
 },
 "askCover": {
  "zh": [
   "谁帮我架一下枪？我冲过去。",
   "我残血了，有没有人掩护？",
   "换弹中，帮我盯一下门口！",
   "我在安包，快来个人掩护！",
   "别追太深，留个人看家。"
  ],
  "py": [
   "Shei bang wo jia yixia qiang? Wo chong guoqu.",
   "Wo canxue le, you meiyou ren yanhu?",
   "Huandan zhong, bang wo ding yixia menkou!",
   "Wo zai anbao, kuai lai ge ren yanhu!",
   "Bie zhui tai shen, liu ge ren kanshu."
  ],
  "en": [
   "Can someone cover me? I am pushing.",
   "I am low, need backup!",
   "Reloading, watch that doorway for me!",
   "I am planting, someone cover me!",
   "Do not overextend, keep someone on defense."
  ],
  "es": [
   "¿Alguien me cubre? Voy a avanzar.",
   "¡Estoy bajo de vida, necesito apoyo!",
   "¡Recargando, vigila esa puerta!",
   "¡Estoy plantando, cúbranme!",
   "No se extiendan tanto, dejen a alguien cubriendo."
  ],
  "ja": [
   "誰か援護してくれ、突っ込む！",
   "HPが低い、助けてくれ！",
   "リロード中、入口を見ててくれ！",
   "爆弾設置中、誰か来てくれ！",
   "追い込みすぎるな、一人は残れ。"
  ],
  "ru": [
   "Кто-нибудь прикроет? Я захожу.",
   "Я на низком HP, нужна помощь!",
   "Перезарядка, посмотрите вход!",
   "Я ставлю заряд, прикройте!",
   "Не забегайтесь, оставьте кого-то в тылу."
  ]
 },
 "niceTry": {
  "zh": [
   "差一点，别灰心，再来！",
   "这波不亏，至少吸引火力了。",
   "下次瞄准一点，我们可以的。",
   "别急，节奏还在我们这边。",
   "失误正常，调整一下继续。"
  ],
  "py": [
   "Cha yidian, bie huixin, zai lai!",
   "Zhe bo bu kui, zhishao xiyin huoli le.",
   "Xia ci miaozhun yidian, women keyi de.",
   "Bie ji, jiezou haishi zai women zhebian.",
   "Shiwu zhengchang, tiaozheng yixia jixu."
  ],
  "en": [
   "So close — shake it off and go again!",
   "Worth it, you drew their fire at least.",
   "Aim a bit tighter next time, we got this.",
   "Easy, the pace is still ours.",
   "Mistakes happen. Reset and keep going."
  ],
  "es": [
   "¡Casi, ánimo, otra vez!",
   "Valió la pena, al menos distraído su fuego.",
   "Apunta mejor la próxima, podemos.",
   "Tranquilo, el ritmo sigue siendo nuestro.",
   "Los errores pasan, respira y sigue."
  ],
  "ja": [
   "惜しかった、落ち込むな、もう一回だ！",
   "悪くない、火力を引きつけただけでも十分だ。",
   "次はもっと狙いを定めよう、いける！",
   "焦るな、流れはまだこっちだ。",
   "ミスは誰でもある、立て直して続けよう。"
  ],
  "ru": [
   "Почти получилось — не унывай, ещё раз!",
   "Зато отвлёк их огонь, не зря.",
   "В следующий раз прицелься точнее, всё получится.",
   "Спокойно, темп всё ещё наш.",
   "Ошибки бывают. Соберись и продолжай."
  ]
 },
 "gg": {
  "zh": [
   "打得不错，下把继续。",
   "GG，这场很精彩！",
   "技不如人，回去再练练。",
   "下局我们一定赢回来！"
  ],
  "py": [
   "Da de bucuo, xia ba jixu.",
   "GG, zhe chang hen jingcai!",
   "Ji buru ren, huiqu zai lian lian.",
   "Xia ju women yiding ying huilai!"
  ],
  "en": [
   "Good game, run it back next round.",
   "GG, that was a close one!",
   "Outplayed us — back to practice.",
   "We will take the next one!"
  ],
  "es": [
   "Buen juego, la revancha a la próxima.",
   "¡GG, estuvo reñido!",
   "Nos superaron, a practicar más.",
   "¡La próxima la ganamos!"
  ],
  "ja": [
   "いい試合だった、次もやろう。",
   "GG、見応えある試合だった！",
   "実力負けだ、また練習しよう。",
   "次は必ず勝ち返す！"
  ],
  "ru": [
   "Хорошая игра, ещё разок в следующем матче.",
   "GG, отличная была катка!",
   "Нас переиграли — пора тренироваться.",
   "В следующий раз победим!"
  ]
 }
};
Object.assign(CHAT_LINES, CHAT_LINES_B32);
const MODE_CHAT = {
 "tdm": {
  "zh": [
   "别单走，抱团推进！",
   "再拿三个人头就赢了，稳住！",
   "对面在绕后，注意侧翼！",
   "跟我一起压中路！"
  ],
  "py": [
   "Bie dan zou, baotuan tuijin!",
   "Zai na san ge rentou jiu ying le, wen zhu!",
   "Duimian zai raohou, zhuyi ceyi!",
   "Gen wo yiqi ya zhonglu!"
  ],
  "en": [
   "Stick together, push as a team!",
   "Three more kills and we win, hold steady!",
   "They are flanking, watch the sides!",
   "Follow me down mid!"
  ],
  "es": [
   "¡Juntos, avancen en equipo!",
   "¡Tres bajas más y ganamos, aguanten!",
   "¡Están flanqueando, cuidado a los lados!",
   "¡Síganme por el centro!"
  ],
  "ja": [
   "単独行動はダメだ、固まって進め！",
   "あと3キルで勝利、落ち着け！",
   "敵が回り込んでる、側面に注意！",
   "中央を一緒に押すぞ！"
  ],
  "ru": [
   "Держимся вместе, идём командой!",
   "Ещё три фрага и победа, спокойно!",
   "Их обходят с фланга, смотрите по сторонам!",
   "За мной через центр!"
  ]
 },
 "dom": {
  "zh": [
   "A 点空了，快去占！",
   "B 点需要支援，别让它丢了！",
   "守住 C 点，我马上过来！",
   "多占一个点就多一分胜算！"
  ],
  "py": [
   "A dian kong le, kuai qu zhan!",
   "B dian xuyao zhiyuan, bie rang ta diu le!",
   "Shouzhu C dian, wo mashang guolai!",
   "Duo zhan yi ge dian jiu duo yi fen shengce!"
  ],
  "en": [
   "Point A is open, go grab it!",
   "B needs backup, do not lose it!",
   "Hold C, I am coming over!",
   "Every extra point wins us the match!"
  ],
  "es": [
   "¡El punto A está libre, tómenlo!",
   "¡B necesita apoyo, no lo pierdan!",
   "¡Aguanten C, ya voy!",
   "¡Cada punto extra nos acerca a la victoria!"
  ],
  "ja": [
   "A地点が空いてる、取れ！",
   "Bに援護を、落とすな！",
   "Cを守れ、すぐ行く！",
   "拠点を増やすほど勝ちに近づく！"
  ],
  "ru": [
   "Точка A свободна, бери её!",
   "B нужна поддержка, не отдавай!",
   "Держи C, я уже бегу!",
   "Каждая лишняя точка — шаг к победе!"
  ]
 },
 "sd": {
  "zh": [
   "炸弹在包点，快去看看！",
   "掩护我，我去安放炸弹！",
   "听着点倒计时，别让对面拆了！",
   "拆弹呢，帮我拖住他们！"
  ],
  "py": [
   "Zhadan zai baodian, kuai qu kankan!",
   "Yanhu wo, wo qu anfang zhadan!",
   "Tingzhe dian dao jishi, bie rang duimian chai le!",
   "Chaidan ne, bang wo tuozhu tamen!"
  ],
  "en": [
   "Bomb is at the site, check it now!",
   "Cover me, I am planting!",
   "Watch the timer, do not let them defuse!",
   "I am defusing, keep them off me!"
  ],
  "es": [
   "¡La bomba está en la zona, revisen!",
   "¡Cúbranme, voy a plantar!",
   "¡Miren el tiempo, no dejen que la desactiven!",
   "¡Estoy desactivando, aguántenlos!"
  ],
  "ja": [
   "爆弾はサイトだ、すぐ確認しろ！",
   "援護して、設置に行く！",
   "タイマーを見ろ、解除させるな！",
   "解除中だ、敵を引きつけてくれ！"
  ],
  "ru": [
   "Бомба на точке, быстро проверьте!",
   "Прикройте, я ставлю заряд!",
   "Следите за таймером, не дайте разминировать!",
   "Я разминирую, задержите их!"
  ]
 },
 "koth": {
  "zh": [
   "热点刷了，赶紧进圈！",
   "别追人头，先踩热点！",
   "热点要转移了，提前过去卡位！",
   "在圈里站住，别出去！"
  ],
  "py": [
   "Redian shua le, ganjin jin quan!",
   "Bie zhui rentou, xian cai redian!",
   "Redian yao zhuanyi le, tiqian guoqu kawei!",
   "Zai quan li zhanzhu, bie chuqu!"
  ],
  "en": [
   "Hot zone is up, get inside!",
   "Stop chasing kills, stand on the point!",
   "Zone is moving, rotate early!",
   "Stay inside the circle!"
  ],
  "es": [
   "¡La zona caliente está activa, entren!",
   "¡Dejen de perseguir bajas, pisen la zona!",
   "¡La zona se mueve, roten antes!",
   "¡Quédense dentro del círculo!"
  ],
  "ja": [
   "ホットゾーン出現、急げ！",
   "キルより拠点を踏め！",
   "ゾーンが移動する、先回りしろ！",
   "円の中から出るな！"
  ],
  "ru": [
   "Горячая зона открылась, внутрь!",
   "Хватит гоняться за фрагами, встань на точку!",
   "Зона смещается, ротируйтесь заранее!",
   "Не выходи из круга!"
  ]
 },
 "kc": {
  "zh": [
   "别忘了捡狗牌，捡了才算分！",
   "他掉牌了，快过去捡！",
   "抢对面狗牌，别让他们捡走！",
   "狗牌在那边，掩护我一下！"
  ],
  "py": [
   "Bie wang le jian goupai, jian le cai suan fen!",
   "Ta diao pai le, kuai guoqu jian!",
   "Qiang duimian goupai, bie rang tamen jian zou!",
   "Goupai zai nabian, yanhu wo yixia!"
  ],
  "en": [
   "Grab the dog tags, they count for points!",
   "Tags dropped, go pick them up!",
   "Steal their tags before they do!",
   "Tags over there, cover me!"
  ],
  "es": [
   "¡Recojan las placas, dan puntos!",
   "¡Cayeron placas, vayan por ellas!",
   "¡Róbenles las placas primero!",
   "¡Hay placas allí, cúbranme!"
  ],
  "ja": [
   "ドッグタグを拾え、拾って初めて得点だ！",
   "タグが落ちた、急いで拾え！",
   "敵に拾われる前に取れ！",
   "あっちにタグがある、援護して！"
  ],
  "ru": [
   "Собирайте жетоны, они дают очки!",
   "Жетоны упали, бегите за ними!",
   "Заберите их жетоны первыми!",
   "Жетоны там, прикройте меня!"
  ]
 },
 "ffa": {
  "zh": [
   "这里全是敌人，各打各的！",
   "别站在一起，小心被一锅端！",
   "谁先到 25 杀谁赢，冲！",
   "自由混战，没有队友，自己看着办！"
  ],
  "py": [
   "Zheli quan shi diren, ge da ge de!",
   "Bie zhan zai yiqi, xiaoxin bei yi guo duan!",
   "Shei xian dao 25 sha shei ying, chong!",
   "Ziyou hunzhan, meiyou duiyou, ziji kanzhe ban!"
  ],
  "en": [
   "Everyone here is hostile, watch yourself!",
   "Do not group up, easy multikill!",
   "First to 25 kills wins, push!",
   "Free-for-all, no allies, trust nobody!"
  ],
  "es": [
   "¡Aquí todos son enemigos, cuida la espalda!",
   "¡No se junten o les caerá un multi!",
   "¡El primero en 25 gana, avancen!",
   "¡Todos contra todos, sin aliados!"
  ],
  "ja": [
   "ここは全員敵だ、油断するな！",
   "固まるな、まとめてやられるぞ！",
   "先に25キルで勝利、突っ込め！",
   "個人戦だ、味方はいない！"
  ],
  "ru": [
   "Здесь все враги, смотри по сторонам!",
   "Не стойте кучей, вас всех сразу снесут!",
   "Кто первый наберёт 25 фрагов, тот и победил!",
   "Каждый сам за себя!"
  ]
 },
 "gg": {
  "zh": [
   "军备竞赛，每杀一人换一把枪！",
   "都从头开始，别抱怨手里的枪！",
   "打穿 20 级就赢，别乱冲！",
   "禁用技能和其他强化，纯拼枪法！"
  ],
  "py": [
   "Junbei jingsai, mei sha yi ren huan yi ba qiang!",
   "Dou cong tou kaishi, bie baoyuan shouli de qiang!",
   "Da chuan 20 ji jiu ying, bie luanchong!",
   "Jinyong jineng he qita qianghua, chun pin qiangfa!"
  ],
  "en": [
   "Gun Game — every kill upgrades your weapon!",
   "Everyone starts from scratch, no excuses!",
   "Reach level 20 to win, play smart!",
   "No skills or boosts, pure gunplay!"
  ],
  "es": [
   "¡Gun Game: cada baja cambia tu arma!",
   "¡Todos empiezan de cero, sin excusas!",
   "¡Llegar al nivel 20 gana, no corras!",
   "¡Sin habilidades, solo puntería!"
  ],
  "ja": [
   "ガンゲーム、1キルごとに武器が変わる！",
   "全員初期武器からだ、文句はなし！",
   "20レベル到達で勝利、慎重に行け！",
   "スキル強化なし、撃ち合いだけで勝負！"
  ],
  "ru": [
   "Ган-гейм: каждый фраг меняет оружие!",
   "Все начинают с нуля, без отговорок!",
   "Дойди до 20 уровня и победишь!",
   "Без навыков и усилений, только стрельба!"
  ]
 },
 "sniper": {
  "zh": [
   "狙击对决，一枪定胜负，别乱露头！",
   "找好掩体，开镜前先深呼吸。",
   "对面狙击手在楼顶，注意反光！",
   "别急着冲，谁先暴露谁先倒。"
  ],
  "py": [
   "Juji duijue, yi qiang ding shengfu, bie luan lutou!",
   "Zhao hao yanti, kaijing qian xian shenhuxi.",
   "Duimian jujishou zai louding, zhuyi fanguang!",
   "Bie jizhe chong, shei xian baolu shei xian dao."
  ],
  "en": [
   "Sniper duel — one shot decides it, stay low!",
   "Find cover, breathe before you scope.",
   "Enemy sniper on the roof, watch the glint!",
   "Do not rush, first one to show up drops first."
  ],
  "es": [
   "¡Duelo de francotiradores, un tiro decide, agáchate!",
   "Busca cobertura y respira antes de apuntar.",
   "¡Francotirador en el techo, mira el brillo!",
   "No corras: el primero en asomarse cae."
  ],
  "ja": [
   "狙撃対決、一発で決まる、顔を出すな！",
   "遮蔽物を見つけ、狙う前に深呼吸。",
   "屋上に敵スナイパー、光に注意！",
   "焦るな、先に姿を見せた方が倒れる。"
  ],
  "ru": [
   "Снайперская дуэль — один выстрел решает, не высовывайся!",
   "Найди укрытие и вдохни перед прицелом.",
   "Вражеский снайпер на крыше, следи за бликом!",
   "Не спеши: кто первый высунулся, тот и упал."
  ]
 },
 "war": {
  "zh": [
   "三方混战，别同时惹两边！",
   "战场上有掉落的枪，捡把顺手的！",
   "先抢分，别追着残血跑！",
   "注意身后，沙暴的人绕过来了！"
  ],
  "py": [
   "Sanfang hunzhan, bie tongshi re liang bian!",
   "Zhanchang shang you diaoluo de qiang, jian ba shunshou de!",
   "Xian qiang fen, bie zhuizhe canxue pao!",
   "Zhuyi shenhou, shabao de ren rao guolai le!"
  ],
  "en": [
   "Three-way war, do not fight both sides at once!",
   "Weapons drop on the field, grab one that fits!",
   "Score first, stop chasing low-HP targets!",
   "Watch your back, Sandstorm is flanking!"
  ],
  "es": [
   "¡Guerra de tres bandos, no luchen contra ambos!",
   "¡Hay armas tiradas en el campo, tomen una!",
   "¡Primero los puntos, no persigan heridos!",
   "¡Cuidado atrás, Sandstorm está flanqueando!"
  ],
  "ja": [
   "三つ巴の戦いだ、両方を敵に回すな！",
   "戦場に武器が落ちてる、拾え！",
   "まず得点だ、瀕死の敵を追うな！",
   "背後に注意、サンドストームが回り込んでる！"
  ],
  "ru": [
   "Война трёх сторон, не воюй сразу со всеми!",
   "На поле валяется оружие, подбери удобное!",
   "Сначала очки, не гоняйся за ранеными!",
   "Смотри назад, «Песчаная буря» обходит!"
  ]
 },
 "armor": {
  "zh": [
   "装甲模式，载具刷新了快去开！",
   "坦克交给你，我上车顶机枪！",
   "火箭筒留一辆，别全打空了！",
   "建筑能炸，找掩体别站空地！"
  ],
  "py": [
   "Zhuangjia moshi, zaiju shua xin le kuai qu kai!",
   "Tanke jiao gei ni, wo shang che ding jiji!",
   "Huojian tong liu yi liang, bie quan da kong le!",
   "Jianzhu neng zha, zhao yanti bie zhan kongdi!"
  ],
  "en": [
   "Armor mode — vehicles are up, grab one!",
   "You take the tank, I will man the top gun!",
   "Save a rocket for the armor, do not waste them!",
   "Buildings blow up — find cover, do not stand in the open!"
  ],
  "es": [
   "¡Modo blindado: hay vehículos, tomen uno!",
   "¡Tú el tanque, yo la ametralladora!",
   "¡Guarden un cohete para los blindados!",
   "¡Los edificios explotan, busquen cobertura!"
  ],
  "ja": [
   "アーマーモード、乗り物が出たぞ！",
   "戦車は任せた、俺は上の機関銃をやる！",
   "ロケットは装甲用に取っておけ！",
   "建物は壊れる、遮蔽物を見つけろ！"
  ],
  "ru": [
   "Режим бронетехники — техника появилась, забирай!",
   "Ты в танк, я за пулемёт!",
   "Прибереги РПГ для брони, не трать впустую!",
   "Здания разрушаются — найди укрытие!"
  ]
 }
};
G.MODE_CHAT = MODE_CHAT;

const CHAT_LANGS = ['zh', 'zh', 'zh', 'py', 'py', 'en', 'en', 'es', 'ja', 'ru'];
G.CHAT_LINES = CHAT_LINES;
G.botLang = function (id) { return CHAT_LANGS[Math.abs(id * 7 + 3) % CHAT_LANGS.length]; };
G._chatUsed = new Set();
G.resetChatBag = function () { G._chatBag = {}; if (G._chatUsed && G._chatUsed.size > 80000) G._chatUsed.clear(); };
/* 第 59 批：无上限组合词库 —— 静态洗牌袋抽完后自动进入「前缀 × 语气词 × 情境短句 × 结尾」四段组合，
   每种语言 / 每种语境有 2000+ 组合且随语气前缀持续扩展；用 Set 记录已用句子，同一局内绝不重复。 */
const CHAT_GEN = {
  zh: {
    leads: ['稳住别慌，', '听我指挥，', '这波有说法，', '兄弟们看好了，', '别光顾着冲，', '我认真说一句，', '说句实在话，', '注意节奏，', '都别划水，', '这把稳了，', '别问为什么，', '我先把话放这，', '冷静一点，', '看我操作，', '关键时刻到了，', '别乱跑，', '该认真了，', '你们听好，', '这回合有意思，', '枪在手跟我走，', '我数三声，', '状态拉满，', '别急着庆祝，', '都给我打起精神，'],
    fills: ['说实话，', '老实讲，', '讲真，', '我就直说了，'],
    tails: ['，谁赞成谁反对？', '，有意见憋着。', '，别让我说第二遍。', '，听懂掌声。', '，这就是战术。', '，下次别犯同样的错。', '，我可不背锅。', '，谁再送谁请客。', '，队友们跟紧了。', '，让对面见识一下。', '，这把听我的。', '，别把优势送回去。', '，稳住就能赢。', '，笑话留着赢了再讲。', '，我可不是开玩笑。', '，别逼我认真。', '，面子是自己挣的。', '，记得给我留个人头。', '，别让观众白等。', '，这操作够学一阵。', '，谁掉链子谁尴尬。', '，看我眼色行事。', '，打完再复盘。', '，别辜负这好枪。'],
    kw: { start: '全员就位准备出击|都打起精神来', kill: '目标已清除|又一个倒下了', death: '我中弹了|这次算你狠', nade: '小心手雷|尝尝这个爆炸物', tac: '战术道具就位|看我怎么控场', plant: '我在安放炸弹|掩护我安装炸药', defuse: '我来拆弹|别让炸弹炸了', streak: '连杀奖励就绪|看我表演技能', reload: '我在换弹架枪|帮我盯两秒', cheer: '漂亮，继续保持|打得好，就这么干', spot: '发现敌人位置|注意前方有动静', tauntFoe: '对面也不过如此|你们就这点本事？', tauntAlly: '队友给点力啊|别光站着看戏', funny: '刚才那枪是信号弹|我这操作有点下饭', team: '队伍跟我推进|团队频道听得到吗', replyAlly: '收到马上支援|明白我来掩护', replyEnemy: '少说废话来打|有本事单挑', tauntPlayer: '玩家你来啊|看看谁先倒下', push: '一起压上去|别停，向前推进', askCover: '谁来帮我架枪|我需要火力掩护', niceTry: '差一点而已|下次一定行', gg: '打得不错下把继续|这场挺精彩', tdm: '团队死斗拿人头|抱团推进别单走', dom: '去占据点拿分|别让对面占点', sd: '爆破模式别乱冲|这个模式禁用技能', koth: '快去抢热点|热点里站稳了', kc: '确认击杀捡狗牌|别把狗牌留给对面', ffa: '各凭本事吧|混战自己保重', sniper: '狙击对决别露头|这个模式禁用技能', war: '大战场抢点推进|注意载具和掩体', armor: '装甲模式找载具|小心火箭筒和坦克' }
  },
  py: {
    leads: ['Wen zhu, ', 'Ting wo zhihui, ', 'Zhe bo you shuofa, ', 'Kan wo caozuo, ', 'Bie guang zhe chong, ', 'Shuo ju shihua, ', 'Zhu yi jiezou, ', 'Zhe ba wen le, ', 'Bie wen weishenme, ', 'Lengjing yidian, ', 'Guanjian shike dao le, ', 'Bie luan pao, ', 'Gai renzhen le, ', 'Nimen tinghao, ', 'Qiang zai shou gen wo zou, ', 'Dou gei wo daqi jingshen, '],
    fills: ['Laoshishuo, ', 'Jiangzhen, ', 'Bie bu shuo, ', 'Wo jiu zhishuo, '],
    tails: [', shui zancheng shei fandui?', ', zhe jiu shi zhanshu.', ', bie rang wo shuo di er bian.', ', ting de dong Zhangsheng.', ', xia ci bie fan tongyang de cuo.', ', wo ke bu beiguo.', ', shei zai song shei qingke.', ', duiyou men genjin le.', ', rang duimian jianshi yixia.', ', zhe ba ting wo de.', ', wen zhu jiu neng ying.', ', xiaohua liu zhe ying le zai jiang.', ', wo ke bushi kaiwanxiao.', ', bie bi wo renzhen.', ', mianzi shi ziji zheng de.', ', ji de gei wo liu ge rentou.'],
    kw: { start: 'quanyuan jiuwei zhunbei chuji|dou daqi jingshen lai', kill: 'mubiao yi qingchu|you yi ge daoxia le', death: 'wo zhongdan le|zhe ci suan ni hen', nade: 'xiaoxin shoulei|changchang zhe ge baozhawu', tac: 'zhanshu daoju jiuwei|kan wo zenme kongchang', plant: 'wo zai anfang zhadan|yanhu wo anzhuang zhayao', defuse: 'wo lai chaidan|bie rang zhadan zha le', streak: 'liansha jiangli jiu xu|kan wo biaoyan jineng', reload: 'wo zai huandan|bang wo ding liang miao', cheer: 'piaoliang, baochi jixu|da de hao, jiu zheme gan', spot: 'faxian diren weizhi|zhuyi qianfang you dongjing', tauntFoe: 'duimian ye buguo ruci|nimen jiu zhe dian benshi', tauntAlly: 'duiyou gei dian li a|bie guang zhanzhe kanxi', funny: 'gangcai na qiang shi xinhaodan|wo zhe caozuo youdian xiafan', team: 'duiwu gen wo tuijin|tuandui pindao ting de dao ma', replyAlly: 'shoudao mashang zhiyuan|mingbai wo lai yanhu', replyEnemy: 'shao shuo feihua lai da|you benshi dan tiao', tauntPlayer: 'wanjia ni lai a|kan kan shei xian daoxia', push: 'yiqi ya shang qu|bie ting, xiang qian tuijin', askCover: 'shei lai bang wo jia qiang|wo xuyao huoli yanhu', niceTry: 'cha yidian eryi|xia ci yiding xing', gg: 'da de bucuo xia ba jixu|zhe chang ting jingcai', tdm: 'tuandui duizhan na rentou|baotuan tuijin bie dan zou', dom: 'qu zhan judian na fen|bie rang duimian zhandian', sd: 'baopo moshi bie luan chong|zhe ge moshi jin yong jineng', koth: 'kuai qu qiang redian|redian li zhanwen le', kc: 'queren jisha jian goutupai|bie ba goutupai liu gei duimian', ffa: 'ge ping benshi ba|hunzhan ziji baozhong', sniper: 'juji duijue bie lou tou|zhe ge moshi jin yong jineng', war: 'da zhanchang qiang dian tuijin|zhuyi zaiju he yanti', armor: 'zhuangjia moshi zhao zaiju|xiaoxin huojian he tank' }
  },
  en: {
    leads: ['Listen up, ', 'Hold the line, ', 'Look alive, ', 'Trust me, ', 'Watch this, ', 'Eyes up, ', 'Stay sharp, ', 'Not bad, huh? ', 'Real talk, ', 'Keep moving, ', 'Easy now, ', 'Focus, team, ', 'My turn, ', 'Here is the plan, ', 'Do not blink, ', 'Alright, '],
    fills: ['Honestly, ', 'Seriously, ', 'No cap, ', 'Just saying, '],
    tails: [', deal with it.', ' — that is the play.', ', no excuses.', ', you got that?', ', simple as that.', ', do not make me repeat it.', ', I am not carrying this alone.', ', somebody back me up.', ', let them try.', ', we take this round.', ', keep your heads.', ', save the jokes for after.', ', I mean business.', ', earn your keep.', ', leave me a kill too.', ', do not mess this up.'],
    kw: { start: 'lock and load|everyone in position', kill: 'target down|one more for the scoreboard', death: 'I am hit|you got me this time', nade: 'grenade out|catch this explosion', tac: 'tactical gear ready|watch this setup', plant: 'I am planting the charge|cover the bomb', defuse: 'I am defusing|keep them off the bomb', streak: 'streak reward ready|time for my skill', reload: 'reloading, cover me|give me two seconds', cheer: 'beautiful, keep it up|that is how we do it', spot: 'enemy spotted|movement up ahead', tauntFoe: 'is that all you got|you call that aim', tauntAlly: 'come on, teammates|stop sightseeing', funny: 'that shot was a flare gun|my aim took a coffee break', team: 'team, push with me|anyone on team chat', replyAlly: 'copy, backup incoming|on my way, cover you', replyEnemy: 'less talk, more fight|say it to my face', tauntPlayer: 'come on, player|let us see who drops first', push: 'push together|move up, do not stop', askCover: 'need someone on my angle|cover me please', niceTry: 'so close though|next one is ours', gg: 'good game, run it back|that was a fun one', tdm: 'team deathmatch, get kills|stick together in TDM', dom: 'grab the objectives|do not give them the point', sd: 'search and destroy, no rushing|no skills in this mode', koth: 'get on the hardpoint|hold the hill', kc: 'confirm the kill and grab tags|do not leave them tags', ffa: 'everyone for themselves|free for all, watch your back', sniper: 'sniper duel, keep your head down|no skills in sniper duel', war: 'big battlefield, push objectives|watch the vehicles and cover', armor: 'armor mode, find a vehicle|mind the rockets and tanks' }
  },
  es: {
    leads: ['Escuchen, ', 'Mantengan la línea, ', 'Atentos, ', 'Confíen en mí, ', 'Miren esto, ', 'Ojos arriba, ', 'Despiertos, ', 'Nada mal, ¿eh? ', 'Hablando claro, ', 'Sigan avanzando, ', 'Con calma, ', 'Equipo, atención, ', 'Es mi turno, ', 'Este es el plan, ', 'No parpadeen, ', 'Muy bien, '],
    fills: ['La verdad, ', 'En serio, ', 'Sin rodeos, ', 'Solo digo, '],
    tails: [', así es la cosa.', ' — esa es la jugada.', ', sin excusas.', ', ¿entendido?', ', así de simple.', ', no me hagan repetirlo.', ', no voy a cargar solo.', ', que alguien me cubra.', ', que lo intenten.', ', esta ronda es nuestra.', ', cabeza fría.', ', los chistes al final.', ', hablo en serio.', ', pónganse las pilas.', ', déjenme una baja.', ', no la vayan a arruinar.'],
    kw: { start: 'listos para salir|todos en posición', kill: 'objetivo eliminado|una baja más', death: '¡me dieron!|esta vez me ganaste', nade: '¡granada fuera!|prueben esta explosión', tac: 'equipo táctico listo|miren esta jugada', plant: 'estoy colocando el explosivo|cúbranme la bomba', defuse: 'estoy desactivando|no dejen que estalle', streak: 'recompensa lista|hora de usar mi habilidad', reload: 'recargando, cúbranme|denme dos segundos', cheer: '¡muy bien, sigan así!|así se hace', spot: 'enemigo a la vista|hay movimiento adelante', tauntFoe: '¿eso es todo?|¿a eso le llaman puntería?', tauntAlly: '¡vamos, equipo!|dejen de mirar el paisaje', funny: 'ese disparo fue una bengala|el café me tembló la mira', team: 'equipo, avancen conmigo|alguien en el canal de equipo', replyAlly: '¡recibido, voy!|en camino, te cubro', replyEnemy: 'menos hablar y más pelear|dímelo en la cara', tauntPlayer: '¡vamos, jugador!|veamos quién cae primero', push: 'avancen juntos|sigan, no se detengan', askCover: 'necesito apoyo en mi ángulo|cúbranme, por favor', niceTry: '¡casi, eh!|la próxima es nuestra', gg: 'buen juego, otra vez|fue una buena partida', tdm: 'duelo por equipos, a matar|manténganse juntos en TDM', dom: 'tomen los objetivos|no les regalen el punto', sd: 'búsqueda y destrucción, sin prisas|sin habilidades aquí', koth: 'suban al punto caliente|defiendan la colina', kc: 'confirmen la baja y tomen placas|no dejen las placas', ffa: 'todos contra todos|cuiden su espalda', sniper: 'duelo de francotiradores, agachen la cabeza|sin habilidades aquí', war: 'batalla grande, tomen objetivos|cuidado con vehículos y cobertura', armor: 'modo blindado, busquen vehículo|ojo con cohetes y tanques' }
  },
  ja: {
    leads: ['落ち着け、', '俺の指示を聞け、', 'これはいける、', '見とけよ、', '前を警戒しろ、', '気を抜くな、', 'なかなかだろ？', '正直に言うと、', 'その調子で進め、', '焦るな、', 'チーム、集中しろ、', '俺の番だ、', '作戦はこうだ、', '瞬きするな、', 'よし、', '聞け、'],
    fills: ['正直、', 'マジで、', '単刀直入に、', 'あのさ、'],
    tails: ['、異論は認めん。', '、これが作戦だ。', '、言い訳はなしだ。', '、わかったな？', '、単純な話だ。', '、二度言わせるな。', '、一人で背負う気はない。', '、誰か援護しろ。', '、やれるもんならやってみろ。', '、このラウンドはもらう。', '、頭は冷やせ。', '、笑い話は後だ。', '、本気だぞ。', '、貢献しろよ。', '、俺にも一人残せ。', '、台無しにするなよ。'],
    kw: { start: '出撃準備完了|全員配置につけ', kill: '目標撃破|また一人落とした', death: 'やられた|今回はお前の勝ちだ', nade: '手榴弾投げるぞ|この爆発を食らえ', tac: '戦術装備準備完了|この展開を見とけ', plant: '爆弾を設置する|設置を援護しろ', defuse: '解除に向かう|爆発させるな', streak: '連殺報酬準備完了|スキルを使うぞ', reload: 'リロード中、援護しろ|二秒だけ頼む', cheer: 'ナイス、その調子|これぞ俺たちの動き', spot: '敵を発見|前方に動きあり', tauntFoe: 'その程度か？|それを狙いと言うのか？', tauntAlly: 'おい味方、気合入れろ|観光に来たんじゃない', funny: 'さっきのは信号弾だ|コーヒーで狙いがぶれた', team: 'チーム、一緒に押すぞ|チームチャット聞こえるか', replyAlly: '了解、すぐ行く|向かう、援護する', replyEnemy: '口より手を動かせ|面と向かって言え', tauntPlayer: 'こいよプレイヤー|どっちが先に倒れるか見よう', push: '一緒に押し込め|止まるな、前へ', askCover: '俺の角度を援護して|カバー頼む', niceTry: 'おしいな|次はこっちの番だ', gg: 'いい試合、もう一回|楽しい試合だった', tdm: 'チームデスマッチ、キルを取れ|固まって動くな', dom: '拠点を取れ|相手に点を渡すな', sd: '爆破モード、突っ込むな|ここはスキル禁止だ', koth: 'ホットポイントへ急げ|丘を守れ', kc: 'キル確認してドッグタグを拾え|タグを残すな', ffa: '各自の実力勝負|背後に気をつけろ', sniper: '狙撃対決、頭を下げろ|ここはスキル禁止だ', war: '大戦場、目標を押せ|車両と掩体に注意', armor: 'アーマーモード、車両を探せ|ロケットと戦車に注意' }
  },
  ru: {
    leads: ['Слушай сюда, ', 'Держим строй, ', 'Живее, ', 'Поверь мне, ', 'Смотри, ', 'Глаза выше, ', 'Не расслабляйся, ', 'Неплохо, да? ', 'Честно говоря, ', 'Не стой, двигайся, ', 'Спокойно, ', 'Команда, внимание, ', 'Мой ход, ', 'Вот план, ', 'Не моргай, ', 'Ладно, '],
    fills: ['Честно, ', 'Серьёзно, ', 'Без шуток, ', 'Просто говорю, '],
    tails: [', и это не обсуждается.', ' — вот такая игра.', ', без оправданий.', ', понял?', ', всё просто.', ', не заставляй повторять.', ', я не потащу всё один.', ', кто-нибудь прикрой.', ', пусть попробуют.', ', этот раунд наш.', ', голову включай.', ', шутки потом.', ', я серьёзно.', ', отрабатывай.', ', мне тоже оставь фраг.', ', не испорти.'],
    kw: { start: 'заряжай, выдвигаемся|все на позиции', kill: 'цель уничтожена|ещё один в копилку', death: 'меня зацепило|в этот раз твоя взяла', nade: 'граната пошла|держи этот взрыв', tac: 'тактика готова|смотри на этот ход', plant: 'ставлю заряд|прикрой установку', defuse: 'разминирую|не дай рвануть', streak: 'награда готова|пора применить навык', reload: 'перезарядка, прикрой|дай две секунды', cheer: 'красиво, так держать|вот это по-нашему', spot: 'враг замечен|движение впереди', tauntFoe: 'это всё, на что вы способны|это ты называешь стрельбой', tauntAlly: 'давай, команда|хватит на пейзаж смотреть', funny: 'тот выстрел был сигнальной ракетой|кофе дрогнул в прицеле', team: 'команда, идём вместе|кто на командном канале', replyAlly: 'принял, уже бегу|на пути, прикрою', replyEnemy: 'меньше слов, больше боя|скажи это мне в лицо', tauntPlayer: 'давай, игрок|посмотрим, кто упадёт первым', push: 'давим вместе|вперёд, не останавливайся', askCover: 'прикрой мой угол|нужна поддержка огнём', niceTry: 'почти получилось|в следующий раз наш', gg: 'хорошая игра, ещё раз|весёлый матч был', tdm: 'командный бой, бери фраги|держимся вместе', dom: 'захватывай точки|не отдавай им очки', sd: 'закладка бомбы, без спешки|здесь навыки запрещены', koth: 'бегом на точку|держи холм', kc: 'подтверди фраг и подбери жетон|не оставляй жетоны', ffa: 'каждый сам за себя|смотри за спину', sniper: 'снайперская дуэль, ниже голову|здесь навыки запрещены', war: 'большое поле, дави цели|следи за техникой и укрытиями', armor: 'броня-режим, ищи технику|берегись ракет и танков' }
  }
};
G.CHAT_GEN = CHAT_GEN;
G.botLine = function (kind, lang) {
  let k = null, gk = kind;
  if (kind && kind.indexOf('mode:') === 0) { const mk = kind.slice(5); k = MODE_CHAT[mk] || null; gk = mk; }
  else k = CHAT_LINES[kind] || null;
  // 第 59 批：静态词库缺少该语境（如 replyAlly / push / askCover / supply / team 等）也直接交给无上限组合词库生成，不再返回 null
  if (!CHAT_GEN[lang]) lang = 'zh';
  const arr = k ? (k[lang] || k.zh || []) : [];
  if (!G._chatUsed) G._chatUsed = new Set();
  const usedKey = lang + '|';   // 第 59 批：全局按文本去重（不同语境 / 不同模式也不重复）
  if (!G._chatBag) G._chatBag = {};
  const key = kind + '|' + lang;
  let bag = arr.length ? G._chatBag[key] : null;
  if (arr.length && (!bag || !bag.length)) {
    bag = arr.map((_, i) => i);
    for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const tmp = bag[i]; bag[i] = bag[j]; bag[j] = tmp; }
    G._chatBag[key] = bag;
  }
  let tries = 0;
  while (bag && bag.length && tries++ < arr.length + 2) {
    const txt = arr[bag.pop()];
    if (txt && !G._chatUsed.has(usedKey + txt)) { G._chatUsed.add(usedKey + txt); return txt; }
  }
  /* 静态洗牌袋抽完：进入动态组合词库（无固定上限、同局不重复） */
  const gen = CHAT_GEN[lang] || CHAT_GEN.zh;
  const kwRaw = gen.kw[gk] || gen.kw[gk === 'team' ? 'cheer' : (gk === 'replyAlly' ? 'cheer' : 'kill')] || 'go go go|push up';
  const kws = kwRaw.split('|');
  for (let t = 0; t < 80; t++) {
    const lead = gen.leads[Math.floor(Math.random() * gen.leads.length)];
    const fill = Math.random() < 0.62 ? gen.fills[Math.floor(Math.random() * gen.fills.length)] : '';
    const kw = kws[Math.floor(Math.random() * kws.length)];
    const tail = gen.tails[Math.floor(Math.random() * gen.tails.length)];
    const txt = (fill + lead + kw + tail).replace(/\s+/g, ' ').trim();
    if (!G._chatUsed.has(usedKey + txt)) { G._chatUsed.add(usedKey + txt); return txt; }
  }
  // 极端情况：把已用前缀循环再加序号生成（仍不重复）
  const n = (G._chatCounter = (G._chatCounter || 0) + 1);
  const base = gen.leads[n % gen.leads.length] + kws[n % kws.length] + gen.tails[Math.floor(n / 3) % gen.tails.length];
  const txt = base + (lang === 'zh' || lang === 'ja' ? '（' + n + '）' : ' #' + n);
  G._chatUsed.add(usedKey + txt);
  return txt;
};

/* ------------------------------ 名片 ------------------------------ */
const CARDS = [
  { id: 'nova', name: '星焰新锐', title: '新兵出道即巅峰', sig: '「别问，问就是天赋。」', c1: '#0b2e46', c2: '#170d38', c3: '#5fd6ff', cls: 'cd-nova', tag: '初始拥有', unlock: { rank: 1 } },
  { id: 'blaze', name: '赤焰狂潮', title: '火力全开', sig: '「我的字典里没有撤退。」', c1: '#5c160a', c2: '#1c0603', c3: '#ff8a3c', cls: 'cd-blaze', tag: '累计击杀 60', unlock: { kills: 60 } },
  { id: 'frostbyte', name: '霜刃独行', title: '极地幽灵', sig: '「一枪，一命，一阵风。」', c1: '#0e3a52', c2: '#06131f', c3: '#8fe6ff', cls: 'cd-frost', tag: '累计击杀 100', unlock: { kills: 100 } },
  { id: 'venom', name: '幽绿毒蜂', title: '致命节奏', sig: '「比赛结束得比你想的快。」', c1: '#1d4a12', c2: '#081706', c3: '#9cff5a', cls: 'cd-venom', tag: '连胜 3 场', unlock: { winStreak: 3 } },
  { id: 'neon', name: '霓虹赛博', title: '未来战士', sig: '「电量 100%，状态 100%。」', c1: '#3a0f4c', c2: '#061a26', c3: '#ff5fd2', cls: 'cd-neon', tag: '军衔等级 5', unlock: { rank: 5 } },
  { id: 'goldwing', name: '鎏金指挥', title: '运筹帷幄', sig: '「胜利是计划好的。」', c1: '#5a4310', c2: '#1e1503', c3: '#ffd24a', cls: 'cd-gold', tag: '段位白金', unlock: { tier: 3 } },
  { id: 'phantom', name: '暗夜幽灵', title: '来无影去无踪', sig: '「看见我时已经晚了。」', c1: '#2a1648', c2: '#090514', c3: '#c68bff', cls: 'cd-phantom', tag: '军衔等级 8', unlock: { rank: 8 } },
  { id: 'headhunter', name: '猎头风暴', title: '爆头艺术家', sig: '「眉心，是最短的捷径。」', c1: '#4c0d1a', c2: '#130306', c3: '#ff4b5c', cls: 'cd-head', tag: '爆头 60', unlock: { headshots: 60 } },
  { id: 'storm', name: '雷霆战将', title: '闪电突袭', sig: '「雷声到时，人已倒地。」', c1: '#122a5c', c2: '#060c1c', c3: '#7fb6ff', cls: 'cd-storm', tag: '军衔等级 11', unlock: { rank: 11 } },
  { id: 'sakura', name: '樱吹雪', title: '刀光花影', sig: '「花开一瞬，胜负一念。」', c1: '#4c1430', c2: '#170711', c3: '#ff9bc8', cls: 'cd-sakura', tag: '连胜 6 场', unlock: { winStreak: 6 } },
  { id: 'titan', name: '钢铁泰坦', title: '钢筋铁骨', sig: '「站在我身后。」', c1: '#2b333b', c2: '#0a0e12', c3: '#ff9a3c', cls: 'cd-titan', tag: '军衔等级 14', unlock: { rank: 14 } },
  { id: 'legend', name: '不朽战神', title: '战区传奇', sig: '「传奇不是称号，是每局的结局。」', c1: '#4a2c05', c2: '#130b01', c3: '#ffdf6b', cls: 'cd-legend', tag: '传奇段位', unlock: { tier: 6 } },
  /* ---- 第 7 批：10 张个性动态名片（含 6 张二次元主题） ---- */
  { id: 'miku', name: '苍蓝歌姬', tag: '二次元 · 累计击杀 5', title: '双马尾电音姬', sig: '「把心跳调成 128 BPM！」', c1: '#063a52', c2: '#160a3a', c3: '#5ff2ff', cls: 'cd-miku', em: '♪', unlock: { kills: 5 } },
  { id: 'sakurafox', name: '狐火巫女', tag: '二次元 · 累计击杀 15', title: '神社的守夜人', sig: '「此签大吉，宜上分。」', c1: '#5a1220', c2: '#1e060c', c3: '#ff8fb0', cls: 'cd-sakurafox', em: '⛩', unlock: { kills: 15 } },
  { id: 'mecha', name: '机甲少女', tag: '二次元 · 军衔等级 2', title: '第 7 号适格者', sig: '「同步率 100%，出击！」', c1: '#1a2c42', c2: '#06101c', c3: '#ff7a3c', cls: 'cd-mecha', em: '⚙', unlock: { rank: 2 } },
  { id: 'neko', name: '猫耳咖啡', tag: '二次元 · 军衔等级 3', title: '午后三点的猫', sig: '「喵？本店只接受爆头好评。」', c1: '#4a2c1e', c2: '#1a0d08', c3: '#ffc78f', cls: 'cd-neko', em: '🐱', unlock: { rank: 3 } },
  { id: 'railgun', name: '超电磁炮', tag: '二次元 · 爆头 10', title: '电击使 Level 5', sig: '「硬币抛出，就是判决。」', c1: '#0a2860', c2: '#040c22', c3: '#8fd2ff', cls: 'cd-railgun', em: '⚡', unlock: { headshots: 10 } },
  { id: 'magical', name: '月下魔法少女', tag: '二次元 · 累计击杀 20', title: '月光契约', sig: '「以月光之名，净化战场！」', c1: '#2e1658', c2: '#0b0620', c3: '#ffb3f2', cls: 'cd-magical', em: '☪', unlock: { kills: 20 } },
  { id: 'dragon', name: '龙魂觉醒', tag: '累计击杀 30', title: '苍穹龙吟', sig: '「龙有逆鳞，触之必杀。」', c1: '#4a1a08', c2: '#160602', c3: '#ff9d3c', cls: 'cd-dragon', em: '龍', unlock: { kills: 30 } },
  { id: 'crimsonmoon', name: '血月猎手', tag: '累计击杀 80', title: '红月降临', sig: '「月上中天，猎杀开始。」', c1: '#460810', c2: '#120204', c3: '#ff4d6b', cls: 'cd-crimsonmoon', em: '☾', unlock: { kills: 80 } },
  { id: 'holo', name: '全息矩阵', tag: '军衔等级 4', title: '数字降维打击', sig: '「你的准星，在我的矩阵里。」', c1: '#06363e', c2: '#03131a', c3: '#3cffd2', cls: 'cd-holo', em: '◈', unlock: { rank: 4 } },
  { id: 'pixel', name: '像素战场', tag: '初始即可用', title: '8-bit 老兵', sig: '「READY? GAME ON!」', c1: '#2a2a5c', c2: '#0c0c1e', c3: '#ffe66b', cls: 'cd-pixel', em: '▦', unlock: { rank: 1 } }
];

/* ---- 第 9 批：50 张新年 / 节日 / 个性静态与动态名片（人机随机 + 玩家均可使用） ---- */
const CARDS_B9 = [
  { id: 'cny_daji', name: '新春大吉', title: '开年第一枪', sig: '「新年第一发，必中红心！」', c1: '#6a0d12', c2: '#2a0407', c3: '#ffd24a', cls: 'cd-cny', em: '🧧', tag: '春节限定 · 动态', unlock: { rank: 1 } },
  { id: 'cny_hongyun', name: '鸿运当头', title: '好运连连', sig: '「红运来了，挡都挡不住。」', c1: '#7a0f0f', c2: '#240303', c3: '#ffb03c', cls: 'cd-cny', em: '🏮', tag: '春节限定 · 动态', unlock: { rank: 1 } },
  { id: 'cny_longteng', name: '龙腾贺岁', title: '祥龙献瑞', sig: '「龙抬头，敌人低头。」', c1: '#5a1a04', c2: '#1a0802', c3: '#ffcf4a', cls: 'cd-dragon9', em: '🐉', tag: '春节限定 · 动态', unlock: { rank: 1 } },
  { id: 'cny_baozhu', name: '爆竹迎春', title: '噼里啪啦', sig: '「鞭炮声里，胜负已分。」', c1: '#7a1010', c2: '#2c0505', c3: '#ff8a3c', cls: 'cd-firework', em: '🧨', tag: '春节限定 · 动态', unlock: { rank: 1 } },
  { id: 'cny_hongbao', name: '红包装满', title: '压岁钱到手', sig: '「红包拿来，胜利留下。」', c1: '#7a1218', c2: '#30060a', c3: '#ffd86b', cls: 'dc-st-red', em: '🧧', static: true, tag: '春节限定 · 静态', unlock: { rank: 1 } },
  { id: 'cny_menshen', name: '门神守岁', title: '一夫当关', sig: '「门在，阵地在。」', c1: '#5e0e12', c2: '#220406', c3: '#ffcf6b', cls: 'dc-st-red', em: '🛡', static: true, tag: '春节限定 · 静态', unlock: { rank: 1 } },
  { id: 'cny_nianye', name: '年夜饭王', title: '团圆饭主厨', sig: '「吃完这顿，再战三百回合。」', c1: '#5c2a0c', c2: '#1e0d04', c3: '#ffcf8a', cls: 'dc-st-warm', em: '🥟', static: true, tag: '春节限定 · 静态', unlock: { rank: 1 } },
  { id: 'cny_zodiac', name: '生肖瑞兽', title: '十二辰守护', sig: '「岁岁平安，枪枪如意。」', c1: '#4a1670', c2: '#140628', c3: '#ffd24a', cls: 'cd-zodiac', em: '🐲', tag: '春节限定 · 动态', unlock: { rank: 1 } },
  { id: 'cny_caishen', name: '财神到', title: '财运亨通', sig: '「恭喜发财，晶体拿来。」', c1: '#6a3a05', c2: '#1f1001', c3: '#ffe06b', cls: 'cd-gold9', em: '💰', tag: '春节限定 · 动态', unlock: { rank: 1 } },
  { id: 'cny_yanhua', name: '烟花盛典', title: '火树银花', sig: '「夜空最亮的那一发，是我的。」', c1: '#1a1440', c2: '#060314', c3: '#ff5fd2', cls: 'cd-firework', em: '🎆', tag: '春节限定 · 动态', unlock: { rank: 1 } },
  { id: 'cny_yuanxiao', name: '元宵灯会', title: '花灯如昼', sig: '「灯谜的答案，是胜利。」', c1: '#5a1018', c2: '#1a0608', c3: '#ffb84a', cls: 'cd-lantern', em: '🏮', tag: '元宵限定 · 动态', unlock: { rank: 1 } },
  { id: 'cny_shousui', name: '守岁长明', title: '一夜连双岁', sig: '「守到零点，也守到最后。」', c1: '#1c1a36', c2: '#07060f', c3: '#ffc46b', cls: 'dc-st-night', em: '🕯', static: true, tag: '春节限定 · 静态', unlock: { rank: 1 } },
  { id: 'cny_fu', name: '福气满满', title: '福星高照', sig: '「福到，枪到，胜利到。」', c1: '#6e0f14', c2: '#260406', c3: '#ffdf7a', cls: 'dc-st-red', em: '福', static: true, tag: '春节限定 · 静态', unlock: { rank: 1 } },
  { id: 'cny_kaiyue', name: '开工大吉', title: '满血复工', sig: '「假期结束，战斗力拉满。」', c1: '#5c3a0a', c2: '#1b1003', c3: '#ffd24a', cls: 'dc-st-gold', em: '🧨', static: true, tag: '节后限定 · 静态', unlock: { rank: 1 } },
  { id: 'xmas_snow', name: '圣诞雪夜', title: '雪地奇袭', sig: '「Merry Christmas，别出声。」', c1: '#0e3a2c', c2: '#04120e', c3: '#ffffff', cls: 'cd-snow9', em: '🎄', tag: '节日限定 · 动态', unlock: { rank: 1 } },
  { id: 'xmas_gift', name: '驯鹿礼物', title: '礼物已送达', sig: '「打开盒子，是爆头。」', c1: '#6a1010', c2: '#240505', c3: '#ffd24a', cls: 'dc-st-red', em: '🎁', static: true, tag: '节日限定 · 静态', unlock: { rank: 1 } },
  { id: 'halloween_pumpkin', name: '万圣南瓜', title: '不给糖就捣蛋', sig: '「不给糖果？那就吃子弹。」', c1: '#5a2a06', c2: '#170a02', c3: '#ff8a1a', cls: 'cd-pumpkin', em: '🎃', tag: '节日限定 · 动态', unlock: { rank: 1 } },
  { id: 'halloween_ghost', name: '幽灵派对', title: '午夜惊魂', sig: '「看见鬼别怕，看见我才要跑。」', c1: '#2a1a4a', c2: '#0a0618', c3: '#b58cff', cls: 'cd-ghost9', em: '👻', tag: '节日限定 · 动态', unlock: { rank: 1 } },
  { id: 'midautumn_rabbit', name: '中秋月兔', title: '月圆人圆', sig: '「月圆之夜，枪法也圆。」', c1: '#14224e', c2: '#060a1a', c3: '#ffe08a', cls: 'cd-moon9', em: '🐇', tag: '节日限定 · 动态', unlock: { rank: 1 } },
  { id: 'midautumn_cake', name: '月饼鉴赏', title: '五仁还是莲蓉', sig: '「吃完月饼，再分胜负。」', c1: '#5c3a12', c2: '#1c1004', c3: '#ffd27a', cls: 'dc-st-gold', em: '🥮', static: true, tag: '节日限定 · 静态', unlock: { rank: 1 } },
  { id: 'dragonboat', name: '端午龙舟', title: '击鼓夺标', sig: '「鼓声一响，全员冲锋。」', c1: '#0c3a2e', c2: '#041410', c3: '#8fffd2', cls: 'cd-wave9', em: '🐉', tag: '节日限定 · 动态', unlock: { rank: 1 } },
  { id: 'qixi_bridge', name: '七夕鹊桥', title: '星河为证', sig: '「今晚的准星，只对准你。」', c1: '#4a1040', c2: '#16061a', c3: '#ff9bd2', cls: 'cd-romance', em: '💞', tag: '节日限定 · 动态', unlock: { rank: 1 } },
  { id: 'labor_glory', name: '劳动光荣', title: '辛勤的双手', sig: '「每一发子弹，都是劳动成果。」', c1: '#5a2c0a', c2: '#1c0c03', c3: '#ffb24a', cls: 'dc-st-orange', em: '🔧', static: true, tag: '节日限定 · 静态', unlock: { rank: 1 } },
  { id: 'national_day', name: '国庆华诞', title: '红旗漫卷', sig: '「举国同庆，火力全开。」', c1: '#7a0f12', c2: '#280405', c3: '#ffd24a', cls: 'cd-firework', em: '🎉', tag: '节日限定 · 动态', unlock: { rank: 1 } },
  { id: 'children_balloon', name: '童心气球', title: '永远未成年', sig: '「气球飞了，快乐还在。」', c1: '#1e4a5c', c2: '#0a1a22', c3: '#ffd6e8', cls: 'dc-st-candy', em: '🎈', static: true, tag: '节日限定 · 静态', unlock: { rank: 1 } },
  { id: 'sakura_fest', name: '樱花祭', title: '落樱缤纷', sig: '「花落无声，枪响有名。」', c1: '#5a1836', c2: '#1c0812', c3: '#ffb3d2', cls: 'cd-sakura9', em: '🌸', tag: '节日限定 · 动态', unlock: { rank: 1 } },
  { id: 'summer_wave', name: '夏日浪花', title: '清凉一夏', sig: '「浪来了，我在浪里等你。」', c1: '#0a3a5c', c2: '#03121f', c3: '#7fe6ff', cls: 'cd-wave9', em: '🌊', tag: '夏日限定 · 动态', unlock: { rank: 1 } },
  { id: 'winter_solstice', name: '冬至饺子', title: '冻耳朵补回来', sig: '「冬至进补，枪法更准。」', c1: '#3a2a1e', c2: '#110b07', c3: '#ffd6a8', cls: 'dc-st-warm', em: '🥟', static: true, tag: '节气限定 · 静态', unlock: { rank: 1 } },
  { id: 'lantern_lucky', name: '花灯祈福', title: '愿所求皆如愿', sig: '「一盏花灯，照我百发百中。」', c1: '#5a120e', c2: '#1a0504', c3: '#ffb04a', cls: 'cd-lantern', em: '🏮', tag: '节日限定 · 动态', unlock: { rank: 1 } },
  { id: 'newyear_count', name: '跨年倒数', title: '3、2、1，开战', sig: '「新的一年，从胜利开始。」', c1: '#141432', c2: '#04040e', c3: '#ffd24a', cls: 'cd-count', em: '🎆', tag: '跨年限定 · 动态', unlock: { rank: 1 } },
  { id: 'cyber_punk', name: '赛博朋克', title: '霓虹街头传奇', sig: '「代码写不出我的准星。」', c1: '#0a2a4a', c2: '#1a0838', c3: '#3cffd2', cls: 'cd-cyber9', em: '🌆', tag: '个性 · 动态', unlock: { rank: 1 } },
  { id: 'aurora_dream', name: '极光旅人', title: '追光的人', sig: '「极光之下，百发百中。」', c1: '#0a3a3a', c2: '#0e0a30', c3: '#7dffd2', cls: 'cd-aurora', em: '🌌', tag: '个性 · 动态', unlock: { rank: 1 } },
  { id: 'whale_song', name: '深海鲸歌', title: '倾听深海', sig: '「深海无声，枪声自响。」', c1: '#062a4a', c2: '#020a18', c3: '#5fd6ff', cls: 'cd-ocean', em: '🐋', tag: '个性 · 动态', unlock: { rank: 1 } },
  { id: 'star_train', name: '星穹列车', title: '银河的终点', sig: '「列车到站，胜利下车。」', c1: '#1a1a44', c2: '#070418', c3: '#ffd27a', cls: 'cd-stars9', em: '🚄', tag: '个性 · 动态', unlock: { rank: 1 } },
  { id: 'cactus_sun', name: '沙漠仙人掌', title: '沙漠也开花', sig: '「沙漠里，我比仙人掌还扎人。」', c1: '#5c4a1a', c2: '#1e1707', c3: '#ffd86b', cls: 'dc-st-sand', em: '🌵', static: true, tag: '个性 · 静态', unlock: { rank: 1 } },
  { id: 'cat_work', name: '猫咪打工', title: '下班是不可能的', sig: '「喵的，这局还没打完呢。」', c1: '#4a2a3a', c2: '#1a0c14', c3: '#ffc2d6', cls: 'dc-st-candy', em: '🐱', static: true, tag: '个性 · 静态', unlock: { rank: 1 } },
  { id: 'shiba_patrol', name: '柴犬巡逻', title: '汪队出动', sig: '「闻到了，敌人在那边！」', c1: '#5a3216', c2: '#1c0e06', c3: '#ffd6a0', cls: 'dc-st-warm', em: '🐕', static: true, tag: '个性 · 静态', unlock: { rank: 1 } },
  { id: 'panda_agent', name: '熊猫特工', title: '竹叶特勤队', sig: '「别看我可爱，一枪就够。」', c1: '#1e3a2a', c2: '#08140e', c3: '#b8ffcf', cls: 'dc-st-green', em: '🐼', static: true, tag: '个性 · 静态', unlock: { rank: 1 } },
  { id: 'koi_luck', name: '锦鲤附体', title: '欧气满满', sig: '「锦鲤跃龙门，好运挡不住。」', c1: '#0e3a5c', c2: '#05121e', c3: '#ffb04a', cls: 'cd-wave9', em: '🐟', tag: '个性 · 动态', unlock: { rank: 1 } },
  { id: 'lucky_king', name: '欧皇附体', title: '抽卡从不歪', sig: '「单抽出金，开局就胡。」', c1: '#5a3a06', c2: '#1e1102', c3: '#ffe66b', cls: 'cd-gold9', em: '👑', tag: '个性 · 动态', unlock: { rank: 1 } },
  { id: 'unlucky_revenge', name: '非酋逆袭', title: '靠手艺赢', sig: '「不出金？那我把自己打上金。」', c1: '#1a1a22', c2: '#060608', c3: '#a9b8c8', cls: 'dc-st-dark', em: '🌚', static: true, tag: '个性 · 静态', unlock: { rank: 1 } },
  { id: 'coffee_life', name: '咖啡续命', title: '血液里流的是美式', sig: '「先干一杯，再干一发。」', c1: '#3a2416', c2: '#120a05', c3: '#ffc89a', cls: 'dc-st-warm', em: '☕', static: true, tag: '个性 · 静态', unlock: { rank: 1 } },
  { id: 'night_warrior', name: '熬夜战士', title: '凌晨三点还在线', sig: '「夜越深，枪越准。」', c1: '#0e1240', c2: '#040514', c3: '#8fa8ff', cls: 'cd-night9', em: '🌙', tag: '个性 · 动态', unlock: { rank: 1 } },
  { id: 'fish_slack', name: '摸鱼达人', title: '带薪摸鱼中', sig: '「我在摸鱼，千万别告诉队长。」', c1: '#0e3250', c2: '#041018', c3: '#7fd2ff', cls: 'dc-st-blue', em: '🐠', static: true, tag: '个性 · 静态', unlock: { rank: 1 } },
  { id: 'retire_plan', name: '退休预备', title: '今天就想下班', sig: '「别催，打完这局就养老。」', c1: '#214a2a', c2: '#0a170d', c3: '#a8ffb8', cls: 'dc-st-green', em: '🏖', static: true, tag: '个性 · 静态', unlock: { rank: 1 } },
  { id: 'ace_sniper', name: '金牌狙击', title: '一枪一个', sig: '「呼吸之间，胜负已定。」', c1: '#3a0c14', c2: '#100306', c3: '#ffd24a', cls: 'cd-ace', em: '🎯', tag: '个性 · 动态', unlock: { rank: 1 } },
  { id: 'lemon_sour', name: '柠檬酸了', title: '今天也是酸的一天', sig: '「酸了酸了，但枪法不酸。」', c1: '#4a4412', c2: '#171505', c3: '#ffe66b', cls: 'dc-st-yellow', em: '🍋', static: true, tag: '个性 · 静态', unlock: { rank: 1 } },
  { id: 'happy_planet', name: '快乐星球', title: '什么都会发光的', sig: '「欢迎来到我的快乐星球。」', c1: '#1a145c', c2: '#070526', c3: '#ff7fd2', cls: 'cd-planet', em: '🪐', tag: '个性 · 动态', unlock: { rank: 1 } },
  { id: 'magic_school', name: '魔法学院', title: '咒语是开火', sig: '「阿瓦达——砰！」', c1: '#24104a', c2: '#0b0518', c3: '#b58cff', cls: 'cd-magic9', em: '🪄', tag: '个性 · 动态', unlock: { rank: 1 } },
  { id: 'ninja_village', name: '忍者隐村', title: '影子里的人', sig: '「你看不见我，但子弹看得见。」', c1: '#12161e', c2: '#040608', c3: '#a9b8c8', cls: 'dc-st-dark', em: '🥷', static: true, tag: '个性 · 静态', unlock: { rank: 1 } },
];
CARDS_B9.forEach(c => { CARDS.push(c); });
G.CARDS = CARDS;
function cardsUnlocked(st) {
  // 第 86 批：奖励抽取/签到/开箱/通行证明确解锁的名片（unlockedCards / bp.coll.cards）也计入已解锁
  const ex = [];
  try {
    if (Array.isArray(st && st.unlockedCards)) for (const id of st.unlockedCards) if (ex.indexOf(id) < 0) ex.push(id);
    if (st && st.bp && st.bp.coll && Array.isArray(st.bp.coll.cards)) for (const id of st.bp.coll.cards) if (ex.indexOf(id) < 0) ex.push(id);
  } catch (e) { }
  // 第 93 批：全部名片均为普通名片（隐藏专属名片已取消）；一键解锁直接返回全部
  if (st && st.unlockAll) return CARDS.map(c => c.id);
  const _rk98 = (st && st.rank) || rankFromXP((st && st.totalXP) || 0).rank;
  const base = CARDS.filter(c => {
    const u = c.unlock || {};
    if (u.rank && _rk98 < u.rank) return false;
    if (u.kills && st.kills < u.kills) return false;
    if (u.wave && st.bestWave < u.wave) return false;
    if (u.winStreak && st.bestWinStreak < u.winStreak) return false;
    if (u.tier && tierOf(st.rp).idx < u.tier) return false;
    if (u.headshots && st.headshots < u.headshots) return false;
    return true;
  }).map(c => c.id);
  for (const id of ex) if (CARDS.some(c => c.id === id) && base.indexOf(id) < 0) base.push(id);
  return base;
}
G.cardsUnlocked = cardsUnlocked;

/* ---- 第 24 批：新增 100 张个性名片（使命召唤 / 战地 / 二次元 / 个性 · 静态+动态）—— 人机随机 & 玩家均可使用 ---- */
const CARDS_B24 = [
  { id: 'cod_ghost', name: '幽灵特勤', title: '代号：幽灵', sig: '「任务高于一切，兄弟高于任务。」', c1: '#161b22', c2: '#06080b', c3: '#9fe8ff', cls: 'cd-phantom', em: '👻', tag: '使命召唤 · 动态', unlock: { rank: 1 } },
  { id: 'cod_soap', name: '肥皂中士', title: '爆破前先检查引信', sig: '「跟着我，别掉队。」', c1: '#4a1608', c2: '#150502', c3: '#ff9a3c', cls: 'cd-blaze', em: '🧼', tag: '使命召唤 · 动态', unlock: { rank: 1 } },
  { id: 'cod_price', name: '千年老队长', title: '姜还是老的辣', sig: '「别催，我在算风向。」', c1: '#2b2f33', c2: '#0b0d10', c3: '#ffc46b', cls: 'cd-titan', em: '🎖', tag: '使命召唤 · 动态', unlock: { rank: 1 } },
  { id: 'cod_141', name: '特遣 141', title: '五号任务小队', sig: '「这支队伍没有失败选项。」', c1: '#10264c', c2: '#050a18', c3: '#6fb6ff', cls: 'cd-storm', em: '🛡', tag: '使命召唤 · 动态', unlock: { rank: 1 } },
  { id: 'cod_sas', name: '特别空勤', title: '谁有胆量谁就赢', sig: '「门后是什么？推门才知道。」', c1: '#4c3a0a', c2: '#160f02', c3: '#ffd24a', cls: 'cd-gold', em: '🗡', tag: '使命召唤 · 动态', unlock: { rank: 1 } },
  { id: 'cod_taskforce', name: '暗影特遣', title: '灯灭了才开始', sig: '「你看不见我们，但我们看得见你。」', c1: '#221640', c2: '#080514', c3: '#b58cff', cls: 'cd-phantom', em: '🌑', tag: '使命召唤 · 动态', unlock: { rank: 1 } },
  { id: 'cod_warzone', name: '战区行动', title: '缩圈之前先藏好', sig: '「活着进决赛圈，才有资格开枪。」', c1: '#06323c', c2: '#021016', c3: '#3cffd2', cls: 'cd-cyber9', em: '📡', tag: '使命召唤 · 动态', unlock: { rank: 1 } },
  { id: 'cod_blackops', name: '黑色行动', title: '档案里没有这一页', sig: '「有些任务，从没发生过。」', c1: '#12151c', c2: '#05070a', c3: '#9fb4c8', cls: 'dc-st-dark', em: '🕶', static: true, tag: '使命召唤 · 静态', unlock: { rank: 1 } },
  { id: 'cod_mw', name: '现代战争', title: '装备会过时战术不会', sig: '「冷静，是最后的武器。」', c1: '#14263c', c2: '#060c16', c3: '#7fc8ff', cls: 'dc-st-blue', em: '🪖', static: true, tag: '使命召唤 · 静态', unlock: { rank: 1 } },
  { id: 'cod_nuketown', name: '核弹小镇', title: '两分钟一局', sig: '「别眨眼，转身就是终局。」', c1: '#4c2a06', c2: '#170c02', c3: '#ffb03c', cls: 'cd-firework', em: '☢️', tag: '使命召唤 · 动态', unlock: { rank: 1 } },
  { id: 'cod_zombies', name: '僵尸围城', title: '它们怕你冷静', sig: '「别慌，数着子弹打。」', c1: '#1c4210', c2: '#081405', c3: '#9cff5a', cls: 'cd-venom', em: '🧟', tag: '使命召唤 · 动态', unlock: { rank: 1 } },
  { id: 'cod_lobby', name: '特勤候机厅', title: '滑铲换弹再来一局', sig: '「下一局，一定上分。」', c1: '#4a1216', c2: '#170507', c3: '#ffb46b', cls: 'dc-st-red', em: '🎮', static: true, tag: '使命召唤 · 静态', unlock: { rank: 1 } },
  { id: 'cod_quickscope', name: '瞬狙传说', title: '开镜到击杀 0.3 秒', sig: '「慢一帧，就不是瞬狙。」', c1: '#0a2860', c2: '#040c20', c3: '#8fd2ff', cls: 'cd-railgun', em: '🎯', tag: '使命召唤 · 动态', unlock: { rank: 1 } },
  { id: 'cod_noscope', name: '盲狙神话', title: '不开镜也能中', sig: '「气不气？我闭着眼打的。」', c1: '#141826', c2: '#05070c', c3: '#c8d8ff', cls: 'dc-st-night', em: '🎲', static: true, tag: '使命召唤 · 静态', unlock: { rank: 1 } },
  { id: 'cod_1v1', name: '一人灭队', title: '一个人就是一支军队', sig: '「没关系，你们一起上。」', c1: '#4c0d1a', c2: '#130306', c3: '#ff4b5c', cls: 'cd-head', em: '🔥', tag: '使命召唤 · 动态', unlock: { rank: 1 } },
  { id: 'cod_laststand', name: '最后一搏', title: '倒地不是结束', sig: '「还有一口气，就还能开枪。」', c1: '#460810', c2: '#120204', c3: '#ff4d6b', cls: 'cd-crimsonmoon', em: '🛡', tag: '使命召唤 · 动态', unlock: { rank: 1 } },
  { id: 'cod_uav', name: '侦察无人机', title: '天上看着你呢', sig: '「红点出现，你就已经暴露了。」', c1: '#06363e', c2: '#03131a', c3: '#3cffd2', cls: 'cd-holo', em: '📡', tag: '使命召唤 · 动态', unlock: { rank: 1 } },
  { id: 'cod_chopper', name: '武装直升机', title: '抬头有惊喜', sig: '「制空权，就是压迫感。」', c1: '#122a5c', c2: '#060c1c', c3: '#7fb6ff', cls: 'cd-storm', em: '🚁', tag: '使命召唤 · 动态', unlock: { rank: 1 } },
  { id: 'cod_airdrop', name: '空投补给', title: '谁先抢到算谁的', sig: '「盒子到了，冲不冲？」', c1: '#6a0d12', c2: '#2a0407', c3: '#ffd24a', cls: 'cd-cny', em: '📦', tag: '使命召唤 · 动态', unlock: { rank: 1 } },
  { id: 'cod_prestige', name: '转生大师', title: '再来十次还是传奇', sig: '「转生不是重来，是更强。」', c1: '#4a2c05', c2: '#130b01', c3: '#ffdf6b', cls: 'cd-legend', em: '🏅', tag: '使命召唤 · 动态', unlock: { rank: 1 } },
  { id: 'cod_dmgoblin', name: '伤害小精灵', title: '人头我拿伤害我打', sig: '「输出榜第一，击杀随缘。」', c1: '#4a2a3a', c2: '#1a0c14', c3: '#ffc2d6', cls: 'dc-st-candy', em: '🧚', static: true, tag: '使命召唤 · 静态', unlock: { rank: 1 } },
  { id: 'cod_camper', name: '战术蹲点', title: '不是阴人是卡点', sig: '「我蹲的不是点，是时机。」', c1: '#1e3a2a', c2: '#08140e', c3: '#b8ffcf', cls: 'dc-st-green', em: '🪤', static: true, tag: '使命召唤 · 静态', unlock: { rank: 1 } },
  { id: 'cod_ak47', name: '经典步枪兵', title: '老伙计还是这么稳', sig: '「一把老枪，打穿几代战场。」', c1: '#3a2416', c2: '#120a05', c3: '#ffc89a', cls: 'dc-st-warm', em: '🪵', static: true, tag: '使命召唤 · 静态', unlock: { rank: 1 } },
  { id: 'cod_hatchet', name: '飞斧警告', title: '问就是扔斧头', sig: '「子弹会完，斧头不会。」', c1: '#5a2c0a', c2: '#1c0c03', c3: '#ffb24a', cls: 'dc-st-orange', em: '🪓', static: true, tag: '使命召唤 · 静态', unlock: { rank: 1 } },
  { id: 'cod_smoke', name: '烟雾指挥官', title: '烟一起局势就变', sig: '「看不见我，就等于没有我。」', c1: '#1a1c2e', c2: '#07080f', c3: '#a8b8d8', cls: 'dc-st-night', em: '🌫', static: true, tag: '使命召唤 · 静态', unlock: { rank: 1 } },
  { id: 'cod_battlebus', name: '战场巴士', title: '下一站胜利', sig: '「全员上车，司机我来当。」', c1: '#0a3a5c', c2: '#03121f', c3: '#7fe6ff', cls: 'cd-wave9', em: '🚌', tag: '使命召唤 · 动态', unlock: { rank: 1 } },
  { id: 'cod_gulag', name: '苦力营复活', title: '打赢我再来一场', sig: '「这里只认拳头和枪法。」', c1: '#1d4a12', c2: '#081706', c3: '#9cff5a', cls: 'cd-venom', em: '⛓', tag: '使命召唤 · 动态', unlock: { rank: 1 } },
  { id: 'cod_radioman', name: '频道指挥官', title: '坐标已标记', sig: '「收到请回答，完毕。」', c1: '#122a44', c2: '#050d18', c3: '#7fc8ff', cls: 'dc-st-blue', em: '📻', static: true, tag: '使命召唤 · 静态', unlock: { rank: 1 } },
  { id: 'cod_finals', name: '决赛圈', title: '呼吸都算噪音', sig: '「剩三人时，心跳要慢。」', c1: '#0a3a3a', c2: '#0e0a30', c3: '#7dffd2', cls: 'cd-aurora', em: '🏁', tag: '使命召唤 · 动态', unlock: { rank: 1 } },
  { id: 'cod_victory', name: '任务完成', title: '但故事还长', sig: '「Mission complete. 下一局见。」', c1: '#4a2c05', c2: '#130b01', c3: '#ffdf6b', cls: 'cd-gold', em: '🏆', tag: '使命召唤 · 动态', unlock: { rank: 1 } },
  { id: 'bf_conquest', name: '大征服', title: '五个据点一寸不让', sig: '「旗子在哪，我就在哪。」', c1: '#5a3a06', c2: '#1e1102', c3: '#ffe66b', cls: 'cd-gold9', em: '🗺', tag: '战地 · 动态', unlock: { rank: 1 } },
  { id: 'bf_rush', name: '突袭模式', title: '引爆目标守住阵地', sig: '「滴答声就是冲锋号。」', c1: '#5a1a04', c2: '#1a0802', c3: '#ffcf4a', cls: 'cd-firework', em: '💥', tag: '战地 · 动态', unlock: { rank: 1 } },
  { id: 'bf_assault', name: '突击兵', title: '弹匣就是我的语言', sig: '「别躲了，我带了足够的子弹。」', c1: '#5c160a', c2: '#1c0603', c3: '#ff8a3c', cls: 'cd-blaze', em: '🧨', tag: '战地 · 动态', unlock: { rank: 1 } },
  { id: 'bf_engineer', name: '工程兵', title: '焊缝一响坦克怀恨', sig: '「没有我拆不掉的铁皮。」', c1: '#2b333b', c2: '#0a0e12', c3: '#ff9a3c', cls: 'cd-titan', em: '🔧', tag: '战地 · 动态', unlock: { rank: 1 } },
  { id: 'bf_support', name: '支援兵', title: '弹药管够尽管打', sig: '「趴下！我给你补弹。」', c1: '#1d4a12', c2: '#081706', c3: '#9cff5a', cls: 'cd-venom', em: '📦', tag: '战地 · 动态', unlock: { rank: 1 } },
  { id: 'bf_recon', name: '侦察兵', title: '把狙点在风里', sig: '「风速 3 米，偏左半格。」', c1: '#0a3a3a', c2: '#0e0a30', c3: '#7dffd2', cls: 'cd-aurora', em: '🎯', tag: '战地 · 动态', unlock: { rank: 1 } },
  { id: 'bf_medic', name: '战地医疗兵', title: '先救你再救全场', sig: '「别睡，按住伤口！」', c1: '#214a2a', c2: '#0a170d', c3: '#a8ffb8', cls: 'dc-st-green', em: '💉', static: true, tag: '战地 · 静态', unlock: { rank: 1 } },
  { id: 'bf_tank', name: '钢铁洪流', title: '履带压过的地方叫前线', sig: '「步兵让一让，坦克来了。」', c1: '#122a5c', c2: '#060c1c', c3: '#7fb6ff', cls: 'cd-storm', em: '🛡', tag: '战地 · 动态', unlock: { rank: 1 } },
  { id: 'bf_jet', name: '空中王牌', title: '制空权就是底气', sig: '「云层之上，我说了算。」', c1: '#06323c', c2: '#021016', c3: '#3cffd2', cls: 'cd-cyber9', em: '✈️', tag: '战地 · 动态', unlock: { rank: 1 } },
  { id: 'bf_heli', name: '低空雄鹰', title: '旋翼声就是支援', sig: '「三号位，火箭弹已上膛。」', c1: '#062a4a', c2: '#020a18', c3: '#5fd6ff', cls: 'cd-ocean', em: '🚁', tag: '战地 · 动态', unlock: { rank: 1 } },
  { id: 'bf_levolution', name: '全图崩塌', title: '大楼塌了才刚开始', sig: '「地图会变，胜负也会变。」', c1: '#460810', c2: '#120204', c3: '#ff4d6b', cls: 'cd-crimsonmoon', em: '🏗', tag: '战地 · 动态', unlock: { rank: 1 } },
  { id: 'bf_metro', name: '地铁突围', title: '地下枪声四面回响', sig: '「站台尽头，别回头。」', c1: '#06363e', c2: '#03131a', c3: '#3cffd2', cls: 'cd-holo', em: '🚇', tag: '战地 · 动态', unlock: { rank: 1 } },
  { id: 'bf_sniper', name: '千米狙神', title: '风速温度心跳都算好', sig: '「一千米之外，我依然看得见你。」', c1: '#0e3a52', c2: '#06131f', c3: '#8fe6ff', cls: 'cd-frost', em: '🎯', tag: '战地 · 动态', unlock: { rank: 1 } },
  { id: 'bf_c4', name: 'C4 爆破手', title: '滴滴声数到三', sig: '「数到三之前，谁都别动。」', c1: '#3a0c14', c2: '#100306', c3: '#ffd24a', cls: 'cd-crimsonmoon', em: '🧨', tag: '战地 · 动态', unlock: { rank: 1 } },
  { id: 'bf_bayonet', name: '刺刀冲锋', title: '子弹打完还有胆量', sig: '「上刺刀——冲！」', c1: '#4a1216', c2: '#170507', c3: '#ff8f7a', cls: 'dc-st-red', em: '🗡', static: true, tag: '战地 · 静态', unlock: { rank: 1 } },
  { id: 'bf_squad', name: '四人小队', title: '队长说冲就不回头', sig: '「小队频道：全员跟紧我。」', c1: '#14263c', c2: '#060c16', c3: '#7fc8ff', cls: 'dc-st-blue', em: '🧑‍✈️', static: true, tag: '战地 · 静态', unlock: { rank: 1 } },
  { id: 'bf_repair', name: '战地修车工', title: '没有我修不好的铁皮', sig: '「扳手给我，三分钟复原。」', c1: '#5a2c0a', c2: '#1c0c03', c3: '#ffb24a', cls: 'dc-st-orange', em: '🛠', static: true, tag: '战地 · 静态', unlock: { rank: 1 } },
  { id: 'bf_paradrop', name: '伞兵天降', title: '从天而降落地成军', sig: '「风向正好，跳！」', c1: '#14224e', c2: '#060a1a', c3: '#ffe08a', cls: 'cd-moon9', em: '🪂', tag: '战地 · 动态', unlock: { rank: 1 } },
  { id: 'bf_medal', name: '战地勋章', title: '勋章不亮故事很亮', sig: '「每一枚都记得一场仗。」', c1: '#4c3a0a', c2: '#160f02', c3: '#ffd24a', cls: 'cd-gold', em: '🎖', tag: '战地 · 动态', unlock: { rank: 1 } },
  { id: 'bf_grandop', name: '大战役', title: '全局只为最后的胜利', sig: '「一城一地不算什么，赢下整场。」', c1: '#1a1a44', c2: '#070418', c3: '#ffd27a', cls: 'cd-stars9', em: '🌟', tag: '战地 · 动态', unlock: { rank: 1 } },
  { id: 'bf_megacity', name: '大都市战场', title: '霓虹和硝烟一墙之隔', sig: '「摩天楼之间，处处是战场。」', c1: '#0a2a4a', c2: '#1a0838', c3: '#3cffd2', cls: 'cd-cyber9', em: '🏙', tag: '战地 · 动态', unlock: { rank: 1 } },
  { id: 'bf_desert', name: '沙漠风暴', title: '枪口就是方向', sig: '「风沙太大，但目标很清楚。」', c1: '#5c4a1a', c2: '#1e1707', c3: '#ffd86b', cls: 'dc-st-sand', em: '🏜', static: true, tag: '战地 · 静态', unlock: { rank: 1 } },
  { id: 'bf_arctic', name: '极地战役', title: '零下三十度热血不减', sig: '「雪地会留下脚印，也会藏住敌人。」', c1: '#0e3a52', c2: '#06131f', c3: '#dff6ff', cls: 'cd-frost', em: '❄️', tag: '战地 · 动态', unlock: { rank: 1 } },
  { id: 'bf_jungle', name: '热带丛林', title: '叶子的声音不是风声', sig: '「丛林里，眼睛要比枪快。」', c1: '#0c3a2e', c2: '#041410', c3: '#8fffd2', cls: 'cd-wave9', em: '🌴', tag: '战地 · 动态', unlock: { rank: 1 } },
  { id: 'bf_sea', name: '海上登陆', title: '登陆艇门一开就没有回头路', sig: '「浪再大，也得上岸。」', c1: '#062a4a', c2: '#020a18', c3: '#5fd6ff', cls: 'cd-ocean', em: '🌊', tag: '战地 · 动态', unlock: { rank: 1 } },
  { id: 'an_miku2', name: '蓝发电音姬', title: '双马尾 128BPM', sig: '「把心跳调成节拍，开火！」', c1: '#063a52', c2: '#160a3a', c3: '#5ff2ff', cls: 'cd-miku', em: '🎧', tag: '二次元 · 动态', unlock: { rank: 1 } },
  { id: 'an_neko2', name: '猫耳咖啡师', title: '今日特调心跳加速', sig: '「喵～打完这局给你续杯。」', c1: '#4a2c1e', c2: '#1a0d08', c3: '#ffc78f', cls: 'cd-neko', em: '🐾', tag: '二次元 · 动态', unlock: { rank: 1 } },
  { id: 'an_sakura2', name: '樱花剑姬', title: '落花成雪一瞬之间', sig: '「花落了，你也该倒下了。」', c1: '#5a1836', c2: '#1c0812', c3: '#ffb3d2', cls: 'cd-sakura9', em: '🌸', tag: '二次元 · 动态', unlock: { rank: 1 } },
  { id: 'an_magical2', name: '魔法少女', title: '变身只要三秒', sig: '「以星之名，送你回家！」', c1: '#2e1658', c2: '#0b0620', c3: '#ffb3f2', cls: 'cd-magical', em: '✨', tag: '二次元 · 动态', unlock: { rank: 1 } },
  { id: 'an_mecha2', name: '机甲适格者', title: '同步率满格', sig: '「第 9 号机，出击！」', c1: '#1a2c42', c2: '#06101c', c3: '#ff7a3c', cls: 'cd-mecha', em: '🤖', tag: '二次元 · 动态', unlock: { rank: 1 } },
  { id: 'an_rail2', name: '超电磁姬', title: '硬币已经抛出去了', sig: '「你的盾，挡得住这一发吗？」', c1: '#0a2860', c2: '#040c20', c3: '#8fd2ff', cls: 'cd-railgun', em: '⚡', tag: '二次元 · 动态', unlock: { rank: 1 } },
  { id: 'an_dragon2', name: '龙女仆', title: '主人，茶还是胜利', sig: '「打扫完毕，开始战斗。」', c1: '#4a1a08', c2: '#160602', c3: '#ff9d3c', cls: 'cd-dragon9', em: '🐉', tag: '二次元 · 动态', unlock: { rank: 1 } },
  { id: 'an_fox2', name: '九尾狐巫女', title: '狐火照路也照敌人', sig: '「此签：大吉，宜团灭。」', c1: '#5a1220', c2: '#1e060c', c3: '#ff8fb0', cls: 'cd-sakurafox', em: '🦊', tag: '二次元 · 动态', unlock: { rank: 1 } },
  { id: 'an_idol', name: '舞台偶像', title: '下一首唱给胜者', sig: '「全场灯光，请为我亮起！」', c1: '#1a145c', c2: '#070526', c3: '#ff7fd2', cls: 'cd-planet', em: '🎤', tag: '二次元 · 动态', unlock: { rank: 1 } },
  { id: 'an_gamegirl', name: '游戏少女', title: '这局我来 carry', sig: '「别抢人头，让我发育。」', c1: '#2a2a5c', c2: '#0c0c1e', c3: '#ffe66b', cls: 'cd-pixel', em: '🎮', tag: '二次元 · 动态', unlock: { rank: 1 } },
  { id: 'an_maid', name: '战术女仆', title: '打扫战场是我的职责', sig: '「主人，敌人已经清理干净了。」', c1: '#4a2a3a', c2: '#1a0c14', c3: '#ffc2d6', cls: 'dc-st-candy', em: '🧹', static: true, tag: '二次元 · 静态', unlock: { rank: 1 } },
  { id: 'an_cheer', name: '应援队长', title: '全场打 call 冲啊', sig: '「加油！你后面有人！」', c1: '#2e1658', c2: '#0b0620', c3: '#ffb3f2', cls: 'cd-magical', em: '📣', tag: '二次元 · 动态', unlock: { rank: 1 } },
  { id: 'an_swords', name: '双刀剑士', title: '刀比子弹快你信吗', sig: '「十步之内，枪不如刀。」', c1: '#5c160a', c2: '#1c0603', c3: '#ff8a3c', cls: 'cd-blaze', em: '⚔️', tag: '二次元 · 动态', unlock: { rank: 1 } },
  { id: 'an_angel', name: '堕天使', title: '翅膀是黑的光是真的', sig: '「我坠落过，所以知道怎么飞。」', c1: '#2a1648', c2: '#090514', c3: '#c68bff', cls: 'cd-phantom', em: '😇', tag: '二次元 · 动态', unlock: { rank: 1 } },
  { id: 'an_demon', name: '小恶魔', title: '坏笑一下你就懂了', sig: '「地狱欢迎你，插队请交人头。」', c1: '#4c0d1a', c2: '#130306', c3: '#ff4b5c', cls: 'cd-head', em: '😈', tag: '二次元 · 动态', unlock: { rank: 1 } },
  { id: 'an_moon', name: '月光公主', title: '月光落在枪管上', sig: '「今晚的月色真美，适合开枪。」', c1: '#14224e', c2: '#060a1a', c3: '#ffe08a', cls: 'cd-moon9', em: '🌙', tag: '二次元 · 动态', unlock: { rank: 1 } },
  { id: 'an_snow', name: '雪国少女', title: '雪落无声枪响有名', sig: '「冷吗？马上就更冷了。」', c1: '#0e3a2c', c2: '#04120e', c3: '#ffffff', cls: 'cd-snow9', em: '❄️', tag: '二次元 · 动态', unlock: { rank: 1 } },
  { id: 'an_star', name: '星海歌姬', title: '宇宙尽头听见我的歌', sig: '「这首歌，送给屏幕前的你。」', c1: '#1a1a44', c2: '#070418', c3: '#ffd27a', cls: 'cd-stars9', em: '🎤', tag: '二次元 · 动态', unlock: { rank: 1 } },
  { id: 'an_cyber', name: '赛博少女', title: '义体 100% 可爱 200%', sig: '「扫描完毕，你已被锁定。」', c1: '#0a2a4a', c2: '#1a0838', c3: '#3cffd2', cls: 'cd-cyber9', em: '🦾', tag: '二次元 · 动态', unlock: { rank: 1 } },
  { id: 'an_books', name: '图书委员', title: '翻书声比脚步声好认', sig: '「安静，图书馆里不许开枪。」', c1: '#122a44', c2: '#050d18', c3: '#9fd0ff', cls: 'dc-st-blue', em: '📚', static: true, tag: '二次元 · 静态', unlock: { rank: 1 } },
  { id: 'an_cook', name: '便当大师', title: '打赢了才有鸡腿', sig: '「先吃饭，还是先打赢？」', c1: '#5c2a0c', c2: '#1e0d04', c3: '#ffcf8a', cls: 'dc-st-warm', em: '🍱', static: true, tag: '二次元 · 静态', unlock: { rank: 1 } },
  { id: 'an_painter', name: '画中少女', title: '战场是我的调色盘', sig: '「这一笔，用你的颜色。」', c1: '#0a3a3a', c2: '#0e0a30', c3: '#7dffd2', cls: 'cd-aurora', em: '🎨', tag: '二次元 · 动态', unlock: { rank: 1 } },
  { id: 'an_chess', name: '棋落无悔', title: '这步棋叫绝杀', sig: '「将军。你只剩最后一步。」', c1: '#1a1a22', c2: '#060608', c3: '#a9b8c8', cls: 'dc-st-night', em: '♟', static: true, tag: '二次元 · 静态', unlock: { rank: 1 } },
  { id: 'an_ice', name: '冰系法师', title: '冻结时间三秒', sig: '「别动，会碎。」', c1: '#0e3a52', c2: '#06131f', c3: '#bfefff', cls: 'cd-frost', em: '❄️', tag: '二次元 · 动态', unlock: { rank: 1 } },
  { id: 'an_flower', name: '花店少女', title: '送你一束别开枪', sig: '「花语是：你被瞄准了。」', c1: '#4a1040', c2: '#16061a', c3: '#ff9bd2', cls: 'cd-romance', em: '🌷', tag: '二次元 · 动态', unlock: { rank: 1 } },
  { id: 'misc_ghostking', name: '幽灵传说', title: '看不见的敌人最可怕', sig: '「听说你在找我？」', c1: '#12151c', c2: '#05070a', c3: '#b8c8d8', cls: 'dc-st-dark', em: '👻', static: true, tag: '个性 · 静态', unlock: { rank: 1 } },
  { id: 'misc_titan', name: '钢铁堡垒', title: '先破我防再说', sig: '「我背后，就是队友。」', c1: '#14263c', c2: '#060c16', c3: '#7fc8ff', cls: 'dc-st-blue', em: '🛡', static: true, tag: '个性 · 静态', unlock: { rank: 1 } },
  { id: 'misc_coldsniper', name: '冷血狙击手', title: '一枪不中绝不开第二枪', sig: '「因为第一枪就够了。」', c1: '#0e3a52', c2: '#06131f', c3: '#8fe6ff', cls: 'cd-frost', em: '🎯', tag: '个性 · 动态', unlock: { rank: 1 } },
  { id: 'misc_flash', name: '闪光弹大师', title: '闭眼倒计时开始', sig: '「三、二、一——白屏！」', c1: '#4c2a06', c2: '#170c02', c3: '#ffe08a', cls: 'cd-firework', em: '✨', tag: '个性 · 动态', unlock: { rank: 1 } },
  { id: 'misc_smokeart', name: '烟雾艺术家', title: '雾里看花花是子弹', sig: '「别找了，我就在烟里。」', c1: '#1a1c2e', c2: '#07080f', c3: '#a8b8d8', cls: 'dc-st-night', em: '🌫', static: true, tag: '个性 · 静态', unlock: { rank: 1 } },
  { id: 'misc_rushb', name: '冲锋狂人', title: 'B 点 B 点 还是 B 点', sig: '「磨叽什么，直接冲！」', c1: '#5c160a', c2: '#1c0603', c3: '#ff8a3c', cls: 'cd-blaze', em: '🏃', tag: '个性 · 动态', unlock: { rank: 1 } },
  { id: 'misc_guardian', name: '守护者', title: '我站的地方就是底线', sig: '「一步也别想跨过去。」', c1: '#4c3a0a', c2: '#160f02', c3: '#ffd24a', cls: 'cd-gold', em: '🛡', tag: '个性 · 动态', unlock: { rank: 1 } },
  { id: 'misc_nadechef', name: '手雷大厨', title: '爆炒敌人', sig: '「盐少许，手雷两颗。」', c1: '#5a2a06', c2: '#170a02', c3: '#ff8a1a', cls: 'cd-pumpkin', em: '🍳', tag: '个性 · 动态', unlock: { rank: 1 } },
  { id: 'misc_reviveangel', name: '战地天使', title: '别睡我带你回家', sig: '「撑住，医疗兵到了。」', c1: '#14224e', c2: '#060a1a', c3: '#ffe08a', cls: 'cd-moon9', em: '💉', tag: '个性 · 动态', unlock: { rank: 1 } },
  { id: 'misc_eco', name: '省钱专家', title: '只买必要的只打关键的', sig: '「经济局，也能翻盘。」', c1: '#214a2a', c2: '#0a170d', c3: '#a8ffb8', cls: 'dc-st-green', em: '💰', static: true, tag: '个性 · 静态', unlock: { rank: 1 } },
  { id: 'misc_nightexpert', name: '夜战专家', title: '天黑好办事', sig: '「夜视仪一开，白天黑夜一样。」', c1: '#0e1240', c2: '#040514', c3: '#8fa8ff', cls: 'cd-night9', em: '🌙', tag: '个性 · 动态', unlock: { rank: 1 } },
  { id: 'misc_stormrush', name: '暴风突击', title: '风雨越大越要冲锋', sig: '「雷声，就是我的掩护。」', c1: '#122a5c', c2: '#060c1c', c3: '#9fc8ff', cls: 'cd-storm', em: '⛈', tag: '个性 · 动态', unlock: { rank: 1 } },
  { id: 'misc_sunset', name: '落日战神', title: '最后一缕阳光归我', sig: '「夕阳无限好，只是敌人少。」', c1: '#0a3a5c', c2: '#03121f', c3: '#ffb87a', cls: 'cd-wave9', em: '🌅', tag: '个性 · 动态', unlock: { rank: 1 } },
  { id: 'misc_camp', name: '老六本六', title: '草丛里是我的主场', sig: '「你路过的时候，我已经笑了。」', c1: '#1e3a2a', c2: '#08140e', c3: '#b8ffcf', cls: 'dc-st-green', em: '🌿', static: true, tag: '个性 · 静态', unlock: { rank: 1 } },
  { id: 'misc_clutch', name: '残局大师', title: '1v4 刚好热身', sig: '「只剩我一个？那正好。」', c1: '#460810', c2: '#120204', c3: '#ff4d6b', cls: 'cd-crimsonmoon', em: '🏆', tag: '个性 · 动态', unlock: { rank: 1 } },
  { id: 'misc_supply', name: '后勤部长', title: '打完再夸我', sig: '「弹匣在左边箱子，自己拿。」', c1: '#5a2c0a', c2: '#1c0c03', c3: '#ffb24a', cls: 'dc-st-orange', em: '📦', static: true, tag: '个性 · 静态', unlock: { rank: 1 } },
  { id: 'misc_iron', name: '铁血教官', title: '练不到位就练到会', sig: '「重来！动作标准点！」', c1: '#4a1216', c2: '#170507', c3: '#ffb46b', cls: 'dc-st-red', em: '🎖', static: true, tag: '个性 · 静态', unlock: { rank: 1 } },
  { id: 'misc_wolf', name: '孤狼', title: '独行不是孤独是自由', sig: '「狼从不需要队伍，只需要方向。」', c1: '#1a1a44', c2: '#070418', c3: '#c8d8ff', cls: 'cd-stars9', em: '🐺', tag: '个性 · 动态', unlock: { rank: 1 } },
  { id: 'misc_phoenix', name: '不死鸟', title: '倒下只是换弹时间', sig: '「浴火一次，强一次。」', c1: '#5c160a', c2: '#1c0603', c3: '#ffb03c', cls: 'cd-blaze', em: '🔥', tag: '个性 · 动态', unlock: { rank: 1 } },
  { id: 'misc_grand', name: '终极传说', title: '每一局都是新的传说', sig: '「别仰望我，来超越我。」', c1: '#4a2c05', c2: '#130b01', c3: '#ffdf6b', cls: 'cd-legend', em: '👑', tag: '个性 · 动态', unlock: { rank: 1 } },
];
CARDS_B24.forEach(c => { CARDS.push(c); });
G.CARDS_B24 = CARDS_B24;
/* ---- 第 31 批：新增 200 张高颜值个性名片（100 张二次元动漫 + 100 张不同主题；动态 100 + 静态 100）—— 人机随机 & 玩家均可使用 ---- */
const CARDS_B31 = [
  { id: 'c31_a001', name: '初雪', title: '雪落无声', sig: '「第一片雪落下时，胜负已定。」', c1: '#3fb8e8', c2: '#071e38', c3: '#fff2a0', cls: 'cd-p1 cd-anime', em: '🌙', tag: '二次元动漫 · 动态', unlock: { rank: 1 } },
  { id: 'c31_a002', name: '月兔', title: '雪落无声', sig: '「第一片雪落下时，胜负已定。」', c1: '#ff6a7a', c2: '#380a12', c3: '#ffe27a', cls: 'cd-p2 cd-anime', em: '🐱', tag: '二次元动漫 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_a003', name: '樱华', title: '雪落无声', sig: '「第一片雪落下时，胜负已定。」', c1: '#5ad0a0', c2: '#06261e', c3: '#ffb0d8', cls: 'cd-p3 cd-anime', em: '🍓', tag: '二次元动漫 · 动态', unlock: { rank: 1 } },
  { id: 'c31_a004', name: '白狐', title: '雪落无声', sig: '「第一片雪落下时，胜负已定。」', c1: '#5aa0ff', c2: '#0a1838', c3: '#8affd0', cls: 'cd-p4 cd-anime', em: '✨', tag: '二次元动漫 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_a005', name: '星语', title: '雪落无声', sig: '「第一片雪落下时，胜负已定。」', c1: '#ff9ecb', c2: '#3a1238', c3: '#8affff', cls: 'cd-p5 cd-anime', em: '🎮', tag: '二次元动漫 · 动态', unlock: { rank: 1 } },
  { id: 'c31_a006', name: '紫苑', title: '月宫信使', sig: '「月亮负责浪漫，我负责胜利。」', c1: '#8a7aff', c2: '#12103a', c3: '#ff9fc8', cls: 'cd-p6 cd-anime', em: '⚔️', tag: '二次元动漫 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_a007', name: '桃心', title: '月宫信使', sig: '「月亮负责浪漫，我负责胜利。」', c1: '#ffb05a', c2: '#321806', c3: '#fff2c0', cls: 'cd-p7 cd-anime', em: '🍭', tag: '二次元动漫 · 动态', unlock: { rank: 1 } },
  { id: 'c31_a008', name: '薄荷猫', title: '月宫信使', sig: '「月亮负责浪漫，我负责胜利。」', c1: '#ff8a5a', c2: '#3a1408', c3: '#ffe27a', cls: 'cd-p8 cd-anime', em: '⭐', tag: '二次元动漫 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_a009', name: '金丝雀', title: '月宫信使', sig: '「月亮负责浪漫，我负责胜利。」', c1: '#b06cff', c2: '#180a38', c3: '#ff9ad8', cls: 'cd-p1 cd-anime', em: '💫', tag: '二次元动漫 · 动态', unlock: { rank: 1 } },
  { id: 'c31_a010', name: '夜樱', title: '月宫信使', sig: '「月亮负责浪漫，我负责胜利。」', c1: '#c86aff', c2: '#200a36', c3: '#ffe08a', cls: 'cd-p2 cd-anime', em: '🫧', tag: '二次元动漫 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_a011', name: '光环', title: '樱色风暴', sig: '「花瓣落下，枪声响起。」', c1: '#ff8fc0', c2: '#2e0c22', c3: '#ffd86a', cls: 'cd-p3 cd-anime', em: '🔮', tag: '二次元动漫 · 动态', unlock: { rank: 1 } },
  { id: 'c31_a012', name: '甜心恶魔', title: '樱色风暴', sig: '「花瓣落下，枪声响起。」', c1: '#5fd6a8', c2: '#082a22', c3: '#fff0a0', cls: 'cd-p4 cd-anime', em: '🍰', tag: '二次元动漫 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_a013', name: '星杖', title: '樱色风暴', sig: '「花瓣落下，枪声响起。」', c1: '#f08ab0', c2: '#2e1024', c3: '#ffe6a8', cls: 'cd-p5 cd-anime', em: '🌌', tag: '二次元动漫 · 动态', unlock: { rank: 1 } },
  { id: 'c31_a014', name: '水手星', title: '樱色风暴', sig: '「花瓣落下，枪声响起。」', c1: '#9a8cff', c2: '#100c30', c3: '#ffd86a', cls: 'cd-p6 cd-anime', em: '🌸', tag: '二次元动漫 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_a015', name: '茶会', title: '樱色风暴', sig: '「花瓣落下，枪声响起。」', c1: '#7b5cff', c2: '#160b38', c3: '#9fe8ff', cls: 'cd-p7 cd-anime', em: '🦊', tag: '二次元动漫 · 动态', unlock: { rank: 1 } },
  { id: 'c31_a016', name: '千鹤', title: '神社守护', sig: '「狐火照路，厄运退散。」', c1: '#ffc46b', c2: '#3a2408', c3: '#fff8e0', cls: 'cd-p8 cd-anime', em: '🎀', tag: '二次元动漫 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_a017', name: '蔷薇', title: '神社守护', sig: '「狐火照路，厄运退散。」', c1: '#63c8ff', c2: '#081c3a', c3: '#ffffff', cls: 'cd-p1 cd-anime', em: '💖', tag: '二次元动漫 · 动态', unlock: { rank: 1 } },
  { id: 'c31_a018', name: '缎带', title: '神社守护', sig: '「狐火照路，厄运退散。」', c1: '#e08aff', c2: '#220a30', c3: '#ffe6a0', cls: 'cd-p2 cd-anime', em: '👑', tag: '二次元动漫 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_a019', name: '猫咖', title: '神社守护', sig: '「狐火照路，厄运退散。」', c1: '#e66ad8', c2: '#2a0a30', c3: '#8affea', cls: 'cd-p3 cd-anime', em: '🧋', tag: '二次元动漫 · 动态', unlock: { rank: 1 } },
  { id: 'c31_a020', name: '狐面', title: '神社守护', sig: '「狐火照路，厄运退散。」', c1: '#3ad0c8', c2: '#062a30', c3: '#ffd86a', cls: 'cd-p4 cd-anime', em: '🦋', tag: '二次元动漫 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_a021', name: '海风', title: '星河旅人', sig: '「沿着星光，直到终点。」', c1: '#ff7a9a', c2: '#320a1a', c3: '#9fe8ff', cls: 'cd-p5 cd-anime', em: '🌙', tag: '二次元动漫 · 动态', unlock: { rank: 1 } },
  { id: 'c31_a022', name: '苹果糖', title: '星河旅人', sig: '「沿着星光，直到终点。」', c1: '#ff7fb0', c2: '#3a0f2a', c3: '#ffe08a', cls: 'cd-p6 cd-anime', em: '🐱', tag: '二次元动漫 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_a023', name: '大福', title: '星河旅人', sig: '「沿着星光，直到终点。」', c1: '#4f8cff', c2: '#0a1440', c3: '#ffd0f0', cls: 'cd-p7 cd-anime', em: '🍓', tag: '二次元动漫 · 动态', unlock: { rank: 1 } },
  { id: 'c31_a024', name: '团子', title: '星河旅人', sig: '「沿着星光，直到终点。」', c1: '#ff9a6a', c2: '#301008', c3: '#8affea', cls: 'cd-p8 cd-anime', em: '✨', tag: '二次元动漫 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_a025', name: '棉花糖', title: '星河旅人', sig: '「沿着星光，直到终点。」', c1: '#38c8d8', c2: '#041e28', c3: '#ff9ad8', cls: 'cd-p1 cd-anime', em: '🎮', tag: '二次元动漫 · 动态', unlock: { rank: 1 } },
  { id: 'c31_a026', name: '汽水', title: '紫苑物语', sig: '「紫色的梦，永不褪色。」', c1: '#3fb8e8', c2: '#071e38', c3: '#fff2a0', cls: 'cd-p2 cd-anime', em: '⚔️', tag: '二次元动漫 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_a027', name: '冰沙', title: '紫苑物语', sig: '「紫色的梦，永不褪色。」', c1: '#ff6a7a', c2: '#380a12', c3: '#ffe27a', cls: 'cd-p3 cd-anime', em: '🍭', tag: '二次元动漫 · 动态', unlock: { rank: 1 } },
  { id: 'c31_a028', name: '蓝莓', title: '紫苑物语', sig: '「紫色的梦，永不褪色。」', c1: '#5ad0a0', c2: '#06261e', c3: '#ffb0d8', cls: 'cd-p4 cd-anime', em: '⭐', tag: '二次元动漫 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_a029', name: '奶盖', title: '紫苑物语', sig: '「紫色的梦，永不褪色。」', c1: '#5aa0ff', c2: '#0a1838', c3: '#8affd0', cls: 'cd-p5 cd-anime', em: '💫', tag: '二次元动漫 · 动态', unlock: { rank: 1 } },
  { id: 'c31_a030', name: '布丁', title: '紫苑物语', sig: '「紫色的梦，永不褪色。」', c1: '#ff9ecb', c2: '#3a1238', c3: '#8affff', cls: 'cd-p6 cd-anime', em: '🫧', tag: '二次元动漫 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_a031', name: '星尘', title: '心动频率', sig: '「心跳加速，准星更稳。」', c1: '#8a7aff', c2: '#12103a', c3: '#ff9fc8', cls: 'cd-p7 cd-anime', em: '🔮', tag: '二次元动漫 · 动态', unlock: { rank: 1 } },
  { id: 'c31_a032', name: '鲸歌', title: '心动频率', sig: '「心跳加速，准星更稳。」', c1: '#ffb05a', c2: '#321806', c3: '#fff2c0', cls: 'cd-p8 cd-anime', em: '🍰', tag: '二次元动漫 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_a033', name: '花火', title: '心动频率', sig: '「心跳加速，准星更稳。」', c1: '#ff8a5a', c2: '#3a1408', c3: '#ffe27a', cls: 'cd-p1 cd-anime', em: '🌌', tag: '二次元动漫 · 动态', unlock: { rank: 1 } },
  { id: 'c31_a034', name: '极光', title: '心动频率', sig: '「心跳加速，准星更稳。」', c1: '#b06cff', c2: '#180a38', c3: '#ff9ad8', cls: 'cd-p2 cd-anime', em: '🌸', tag: '二次元动漫 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_a035', name: '天空', title: '心动频率', sig: '「心跳加速，准星更稳。」', c1: '#c86aff', c2: '#200a36', c3: '#ffe08a', cls: 'cd-p3 cd-anime', em: '🦊', tag: '二次元动漫 · 动态', unlock: { rank: 1 } },
  { id: 'c31_a036', name: '蝶翼', title: '猫步轻舞', sig: '「踮着脚尖，也能赢。」', c1: '#ff8fc0', c2: '#2e0c22', c3: '#ffd86a', cls: 'cd-p4 cd-anime', em: '🎀', tag: '二次元动漫 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_a037', name: '镜月', title: '猫步轻舞', sig: '「踮着脚尖，也能赢。」', c1: '#5fd6a8', c2: '#082a22', c3: '#fff0a0', cls: 'cd-p5 cd-anime', em: '💖', tag: '二次元动漫 · 动态', unlock: { rank: 1 } },
  { id: 'c31_a038', name: '银河', title: '猫步轻舞', sig: '「踮着脚尖，也能赢。」', c1: '#f08ab0', c2: '#2e1024', c3: '#ffe6a8', cls: 'cd-p6 cd-anime', em: '👑', tag: '二次元动漫 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_a039', name: '流星', title: '猫步轻舞', sig: '「踮着脚尖，也能赢。」', c1: '#9a8cff', c2: '#100c30', c3: '#ffd86a', cls: 'cd-p7 cd-anime', em: '🧋', tag: '二次元动漫 · 动态', unlock: { rank: 1 } },
  { id: 'c31_a040', name: '花冠', title: '猫步轻舞', sig: '「踮着脚尖，也能赢。」', c1: '#7b5cff', c2: '#160b38', c3: '#9fe8ff', cls: 'cd-p8 cd-anime', em: '🦋', tag: '二次元动漫 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_a041', name: '龙巫女', title: '金丝雀鸣', sig: '「用歌声报点，用枪法收尾。」', c1: '#ffc46b', c2: '#3a2408', c3: '#fff8e0', cls: 'cd-p1 cd-anime', em: '🌙', tag: '二次元动漫 · 动态', unlock: { rank: 1 } },
  { id: 'c31_a042', name: '剑姬', title: '金丝雀鸣', sig: '「用歌声报点，用枪法收尾。」', c1: '#63c8ff', c2: '#081c3a', c3: '#ffffff', cls: 'cd-p2 cd-anime', em: '🐱', tag: '二次元动漫 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_a043', name: '白虎', title: '金丝雀鸣', sig: '「用歌声报点，用枪法收尾。」', c1: '#e08aff', c2: '#220a30', c3: '#ffe6a0', cls: 'cd-p3 cd-anime', em: '🍓', tag: '二次元动漫 · 动态', unlock: { rank: 1 } },
  { id: 'c31_a044', name: '玄武', title: '金丝雀鸣', sig: '「用歌声报点，用枪法收尾。」', c1: '#e66ad8', c2: '#2a0a30', c3: '#8affea', cls: 'cd-p4 cd-anime', em: '✨', tag: '二次元动漫 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_a045', name: '九尾', title: '金丝雀鸣', sig: '「用歌声报点，用枪法收尾。」', c1: '#3ad0c8', c2: '#062a30', c3: '#ffd86a', cls: 'cd-p5 cd-anime', em: '🎮', tag: '二次元动漫 · 动态', unlock: { rank: 1 } },
  { id: 'c31_a046', name: '天狗', title: '夜樱无影', sig: '「夜色是我的消音器。」', c1: '#ff7a9a', c2: '#320a1a', c3: '#9fe8ff', cls: 'cd-p6 cd-anime', em: '⚔️', tag: '二次元动漫 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_a047', name: '雪女', title: '夜樱无影', sig: '「夜色是我的消音器。」', c1: '#ff7fb0', c2: '#3a0f2a', c3: '#ffe08a', cls: 'cd-p7 cd-anime', em: '🍭', tag: '二次元动漫 · 动态', unlock: { rank: 1 } },
  { id: 'c31_a048', name: '纸鹤', title: '夜樱无影', sig: '「夜色是我的消音器。」', c1: '#4f8cff', c2: '#0a1440', c3: '#ffd0f0', cls: 'cd-p8 cd-anime', em: '⭐', tag: '二次元动漫 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_a049', name: '铃音', title: '夜樱无影', sig: '「夜色是我的消音器。」', c1: '#ff9a6a', c2: '#301008', c3: '#8affea', cls: 'cd-p1 cd-anime', em: '💫', tag: '二次元动漫 · 动态', unlock: { rank: 1 } },
  { id: 'c31_a050', name: '千本樱', title: '夜樱无影', sig: '「夜色是我的消音器。」', c1: '#38c8d8', c2: '#041e28', c3: '#ff9ad8', cls: 'cd-p2 cd-anime', em: '🫧', tag: '二次元动漫 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_a051', name: '偶像', title: '光环加身', sig: '「光落在肩上，好运上场。」', c1: '#3fb8e8', c2: '#071e38', c3: '#fff2a0', cls: 'cd-p3 cd-anime', em: '🔮', tag: '二次元动漫 · 动态', unlock: { rank: 1 } },
  { id: 'c31_a052', name: '歌姬', title: '光环加身', sig: '「光落在肩上，好运上场。」', c1: '#ff6a7a', c2: '#380a12', c3: '#ffe27a', cls: 'cd-p4 cd-anime', em: '🍰', tag: '二次元动漫 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_a053', name: '机甲', title: '光环加身', sig: '「光落在肩上，好运上场。」', c1: '#5ad0a0', c2: '#06261e', c3: '#ffb0d8', cls: 'cd-p5 cd-anime', em: '🌌', tag: '二次元动漫 · 动态', unlock: { rank: 1 } },
  { id: 'c31_a054', name: '像素', title: '光环加身', sig: '「光落在肩上，好运上场。」', c1: '#5aa0ff', c2: '#0a1838', c3: '#8affd0', cls: 'cd-p6 cd-anime', em: '🌸', tag: '二次元动漫 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_a055', name: '霓虹', title: '光环加身', sig: '「光落在肩上，好运上场。」', c1: '#ff9ecb', c2: '#3a1238', c3: '#8affff', cls: 'cd-p7 cd-anime', em: '🦊', tag: '二次元动漫 · 动态', unlock: { rank: 1 } },
  { id: 'c31_a056', name: '量子猫', title: '小恶魔契约', sig: '「代价？赢了再说。」', c1: '#8a7aff', c2: '#12103a', c3: '#ff9fc8', cls: 'cd-p8 cd-anime', em: '🎀', tag: '二次元动漫 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_a057', name: '数据灵', title: '小恶魔契约', sig: '「代价？赢了再说。」', c1: '#ffb05a', c2: '#321806', c3: '#fff2c0', cls: 'cd-p1 cd-anime', em: '💖', tag: '二次元动漫 · 动态', unlock: { rank: 1 } },
  { id: 'c31_a058', name: '甜心', title: '小恶魔契约', sig: '「代价？赢了再说。」', c1: '#ff8a5a', c2: '#3a1408', c3: '#ffe27a', cls: 'cd-p2 cd-anime', em: '👑', tag: '二次元动漫 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_a059', name: '梦境', title: '小恶魔契约', sig: '「代价？赢了再说。」', c1: '#b06cff', c2: '#180a38', c3: '#ff9ad8', cls: 'cd-p3 cd-anime', em: '🧋', tag: '二次元动漫 · 动态', unlock: { rank: 1 } },
  { id: 'c31_a060', name: '学妹', title: '小恶魔契约', sig: '「代价？赢了再说。」', c1: '#c86aff', c2: '#200a36', c3: '#ffe08a', cls: 'cd-p4 cd-anime', em: '🦋', tag: '二次元动漫 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_a061', name: '骑士姬', title: '星杖咏唱', sig: '「魔法冷却完毕，开火。」', c1: '#ff8fc0', c2: '#2e0c22', c3: '#ffd86a', cls: 'cd-p5 cd-anime', em: '🌙', tag: '二次元动漫 · 动态', unlock: { rank: 1 } },
  { id: 'c31_a062', name: '百合', title: '星杖咏唱', sig: '「魔法冷却完毕，开火。」', c1: '#5fd6a8', c2: '#082a22', c3: '#fff0a0', cls: 'cd-p6 cd-anime', em: '🐱', tag: '二次元动漫 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_a063', name: '铃兰', title: '星杖咏唱', sig: '「魔法冷却完毕，开火。」', c1: '#f08ab0', c2: '#2e1024', c3: '#ffe6a8', cls: 'cd-p7 cd-anime', em: '🍓', tag: '二次元动漫 · 动态', unlock: { rank: 1 } },
  { id: 'c31_a064', name: '向日葵', title: '星杖咏唱', sig: '「魔法冷却完毕，开火。」', c1: '#9a8cff', c2: '#100c30', c3: '#ffd86a', cls: 'cd-p8 cd-anime', em: '✨', tag: '二次元动漫 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_a065', name: '紫藤', title: '星杖咏唱', sig: '「魔法冷却完毕，开火。」', c1: '#7b5cff', c2: '#160b38', c3: '#9fe8ff', cls: 'cd-p1 cd-anime', em: '🎮', tag: '二次元动漫 · 动态', unlock: { rank: 1 } },
  { id: 'c31_a066', name: '桔梗', title: '银河领航', sig: '「这片星海，由我领航。」', c1: '#ffc46b', c2: '#3a2408', c3: '#fff8e0', cls: 'cd-p2 cd-anime', em: '⚔️', tag: '二次元动漫 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_a067', name: '彼岸', title: '银河领航', sig: '「这片星海，由我领航。」', c1: '#63c8ff', c2: '#081c3a', c3: '#ffffff', cls: 'cd-p3 cd-anime', em: '🍭', tag: '二次元动漫 · 动态', unlock: { rank: 1 } },
  { id: 'c31_a068', name: '红蝶', title: '银河领航', sig: '「这片星海，由我领航。」', c1: '#e08aff', c2: '#220a30', c3: '#ffe6a0', cls: 'cd-p4 cd-anime', em: '⭐', tag: '二次元动漫 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_a069', name: '青鸟', title: '银河领航', sig: '「这片星海，由我领航。」', c1: '#e66ad8', c2: '#2a0a30', c3: '#8affea', cls: 'cd-p5 cd-anime', em: '💫', tag: '二次元动漫 · 动态', unlock: { rank: 1 } },
  { id: 'c31_a070', name: '白鸽', title: '银河领航', sig: '「这片星海，由我领航。」', c1: '#3ad0c8', c2: '#062a30', c3: '#ffd86a', cls: 'cd-p6 cd-anime', em: '🫧', tag: '二次元动漫 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_a071', name: '双子', title: '茶会主人', sig: '「红茶要热，枪要快。」', c1: '#ff7a9a', c2: '#320a1a', c3: '#9fe8ff', cls: 'cd-p7 cd-anime', em: '🔮', tag: '二次元动漫 · 动态', unlock: { rank: 1 } },
  { id: 'c31_a072', name: '夜曲', title: '茶会主人', sig: '「红茶要热，枪要快。」', c1: '#ff7fb0', c2: '#3a0f2a', c3: '#ffe08a', cls: 'cd-p8 cd-anime', em: '🍰', tag: '二次元动漫 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_a073', name: '晨曦', title: '茶会主人', sig: '「红茶要热，枪要快。」', c1: '#4f8cff', c2: '#0a1440', c3: '#ffd0f0', cls: 'cd-p1 cd-anime', em: '🌌', tag: '二次元动漫 · 动态', unlock: { rank: 1 } },
  { id: 'c31_a074', name: '黄昏', title: '茶会主人', sig: '「红茶要热，枪要快。」', c1: '#ff9a6a', c2: '#301008', c3: '#8affea', cls: 'cd-p2 cd-anime', em: '🌸', tag: '二次元动漫 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_a075', name: '安眠', title: '茶会主人', sig: '「红茶要热，枪要快。」', c1: '#38c8d8', c2: '#041e28', c3: '#ff9ad8', cls: 'cd-p3 cd-anime', em: '🦊', tag: '二次元动漫 · 动态', unlock: { rank: 1 } },
  { id: 'c31_a076', name: '心跳', title: '千鹤翩跹', sig: '「一舞惊鸿，一枪封喉。」', c1: '#3fb8e8', c2: '#071e38', c3: '#fff2a0', cls: 'cd-p4 cd-anime', em: '🎀', tag: '二次元动漫 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_a077', name: '旋律', title: '千鹤翩跹', sig: '「一舞惊鸿，一枪封喉。」', c1: '#ff6a7a', c2: '#380a12', c3: '#ffe27a', cls: 'cd-p5 cd-anime', em: '💖', tag: '二次元动漫 · 动态', unlock: { rank: 1 } },
  { id: 'c31_a078', name: '电波', title: '千鹤翩跹', sig: '「一舞惊鸿，一枪封喉。」', c1: '#5ad0a0', c2: '#06261e', c3: '#ffb0d8', cls: 'cd-p6 cd-anime', em: '👑', tag: '二次元动漫 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_a079', name: '电玩', title: '千鹤翩跹', sig: '「一舞惊鸿，一枪封喉。」', c1: '#5aa0ff', c2: '#0a1838', c3: '#8affd0', cls: 'cd-p7 cd-anime', em: '🧋', tag: '二次元动漫 · 动态', unlock: { rank: 1 } },
  { id: 'c31_a080', name: '街机', title: '千鹤翩跹', sig: '「一舞惊鸿，一枪封喉。」', c1: '#ff9ecb', c2: '#3a1238', c3: '#8affff', cls: 'cd-p8 cd-anime', em: '🦋', tag: '二次元动漫 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_a081', name: '魔女', title: '蔷薇誓言', sig: '「带刺的，不只是花。」', c1: '#8a7aff', c2: '#12103a', c3: '#ff9fc8', cls: 'cd-p1 cd-anime', em: '🌙', tag: '二次元动漫 · 动态', unlock: { rank: 1 } },
  { id: 'c31_a082', name: '白猫', title: '蔷薇誓言', sig: '「带刺的，不只是花。」', c1: '#ffb05a', c2: '#321806', c3: '#fff2c0', cls: 'cd-p2 cd-anime', em: '🐱', tag: '二次元动漫 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_a083', name: '银狼', title: '蔷薇誓言', sig: '「带刺的，不只是花。」', c1: '#ff8a5a', c2: '#3a1408', c3: '#ffe27a', cls: 'cd-p3 cd-anime', em: '🍓', tag: '二次元动漫 · 动态', unlock: { rank: 1 } },
  { id: 'c31_a084', name: '赤瞳', title: '蔷薇誓言', sig: '「带刺的，不只是花。」', c1: '#b06cff', c2: '#180a38', c3: '#ff9ad8', cls: 'cd-p4 cd-anime', em: '✨', tag: '二次元动漫 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_a085', name: '苍翼', title: '蔷薇誓言', sig: '「带刺的，不只是花。」', c1: '#c86aff', c2: '#200a36', c3: '#ffe08a', cls: 'cd-p5 cd-anime', em: '🎮', tag: '二次元动漫 · 动态', unlock: { rank: 1 } },
  { id: 'c31_a086', name: '翠星', title: '缎带蝴蝶', sig: '「系好缎带，准备开战。」', c1: '#ff8fc0', c2: '#2e0c22', c3: '#ffd86a', cls: 'cd-p6 cd-anime', em: '⚔️', tag: '二次元动漫 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_a087', name: '金瞳', title: '缎带蝴蝶', sig: '「系好缎带，准备开战。」', c1: '#5fd6a8', c2: '#082a22', c3: '#fff0a0', cls: 'cd-p7 cd-anime', em: '🍭', tag: '二次元动漫 · 动态', unlock: { rank: 1 } },
  { id: 'c31_a088', name: '冰妖精', title: '缎带蝴蝶', sig: '「系好缎带，准备开战。」', c1: '#f08ab0', c2: '#2e1024', c3: '#ffe6a8', cls: 'cd-p8 cd-anime', em: '⭐', tag: '二次元动漫 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_a089', name: '炎巫女', title: '缎带蝴蝶', sig: '「系好缎带，准备开战。」', c1: '#9a8cff', c2: '#100c30', c3: '#ffd86a', cls: 'cd-p1 cd-anime', em: '💫', tag: '二次元动漫 · 动态', unlock: { rank: 1 } },
  { id: 'c31_a090', name: '风精灵', title: '缎带蝴蝶', sig: '「系好缎带，准备开战。」', c1: '#7b5cff', c2: '#160b38', c3: '#9fe8ff', cls: 'cd-p2 cd-anime', em: '🫧', tag: '二次元动漫 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_a091', name: '泳圈', title: '猫咖店长', sig: '「撸猫可以，抢点不行。」', c1: '#ffc46b', c2: '#3a2408', c3: '#fff8e0', cls: 'cd-p3 cd-anime', em: '🔮', tag: '二次元动漫 · 动态', unlock: { rank: 1 } },
  { id: 'c31_a092', name: '海盐', title: '猫咖店长', sig: '「撸猫可以，抢点不行。」', c1: '#63c8ff', c2: '#081c3a', c3: '#ffffff', cls: 'cd-p4 cd-anime', em: '🍰', tag: '二次元动漫 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_a093', name: '柠檬', title: '猫咖店长', sig: '「撸猫可以，抢点不行。」', c1: '#e08aff', c2: '#220a30', c3: '#ffe6a0', cls: 'cd-p5 cd-anime', em: '🌌', tag: '二次元动漫 · 动态', unlock: { rank: 1 } },
  { id: 'c31_a094', name: '蓝柑', title: '猫咖店长', sig: '「撸猫可以，抢点不行。」', c1: '#e66ad8', c2: '#2a0a30', c3: '#8affea', cls: 'cd-p6 cd-anime', em: '🌸', tag: '二次元动漫 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_a095', name: '果冻', title: '猫咖店长', sig: '「撸猫可以，抢点不行。」', c1: '#3ad0c8', c2: '#062a30', c3: '#ffd86a', cls: 'cd-p7 cd-anime', em: '🦊', tag: '二次元动漫 · 动态', unlock: { rank: 1 } },
  { id: 'c31_a096', name: '樱桃', title: '狐面祭典', sig: '「面具之下，是王牌。」', c1: '#ff7a9a', c2: '#320a1a', c3: '#9fe8ff', cls: 'cd-p8 cd-anime', em: '🎀', tag: '二次元动漫 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_a097', name: '焦糖', title: '狐面祭典', sig: '「面具之下，是王牌。」', c1: '#ff7fb0', c2: '#3a0f2a', c3: '#ffe08a', cls: 'cd-p1 cd-anime', em: '💖', tag: '二次元动漫 · 动态', unlock: { rank: 1 } },
  { id: 'c31_a098', name: '抹茶', title: '狐面祭典', sig: '「面具之下，是王牌。」', c1: '#4f8cff', c2: '#0a1440', c3: '#ffd0f0', cls: 'cd-p2 cd-anime', em: '👑', tag: '二次元动漫 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_a099', name: '棒棒糖', title: '狐面祭典', sig: '「面具之下，是王牌。」', c1: '#ff9a6a', c2: '#301008', c3: '#8affea', cls: 'cd-p3 cd-anime', em: '🧋', tag: '二次元动漫 · 动态', unlock: { rank: 1 } },
  { id: 'c31_a100', name: '马卡龙', title: '狐面祭典', sig: '「面具之下，是王牌。」', c1: '#38c8d8', c2: '#041e28', c3: '#ff9ad8', cls: 'cd-p4 cd-anime', em: '🦋', tag: '二次元动漫 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_o001', name: '青花瓷', title: '青花一笔', sig: '「一笔青花，一枪入魂。」', c1: '#b8323a', c2: '#2a080a', c3: '#ffd86a', cls: 'cd-p1 cd-theme', em: '🏮', tag: '国风 · 动态', unlock: { rank: 1 } },
  { id: 'c31_o002', name: '水墨山河', title: '山河入画', sig: '「大好河山，寸土不让。」', c1: '#2f6a5a', c2: '#0a1f1a', c3: '#d8ffe8', cls: 'cd-p2 cd-theme', em: '🪷', tag: '国风 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_o003', name: '锦鲤跃', title: '青花一笔', sig: '「一笔青花，一枪入魂。」', c1: '#b8323a', c2: '#2a080a', c3: '#ffd86a', cls: 'cd-p3 cd-theme', em: '🐉', tag: '国风 · 动态', unlock: { rank: 1 } },
  { id: 'c31_o004', name: '竹林听雨', title: '山河入画', sig: '「大好河山，寸土不让。」', c1: '#2f6a5a', c2: '#0a1f1a', c3: '#d8ffe8', cls: 'cd-p4 cd-theme', em: '🏮', tag: '国风 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_o005', name: '长安月', title: '青花一笔', sig: '「一笔青花，一枪入魂。」', c1: '#b8323a', c2: '#2a080a', c3: '#ffd86a', cls: 'cd-p5 cd-theme', em: '🪷', tag: '国风 · 动态', unlock: { rank: 1 } },
  { id: 'c31_o006', name: '玉兔捣药', title: '山河入画', sig: '「大好河山，寸土不让。」', c1: '#2f6a5a', c2: '#0a1f1a', c3: '#d8ffe8', cls: 'cd-p6 cd-theme', em: '🐉', tag: '国风 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_o007', name: '折扇', title: '青花一笔', sig: '「一笔青花，一枪入魂。」', c1: '#b8323a', c2: '#2a080a', c3: '#ffd86a', cls: 'cd-p7 cd-theme', em: '🏮', tag: '国风 · 动态', unlock: { rank: 1 } },
  { id: 'c31_o008', name: '江湖行', title: '山河入画', sig: '「大好河山，寸土不让。」', c1: '#2f6a5a', c2: '#0a1f1a', c3: '#d8ffe8', cls: 'cd-p8 cd-theme', em: '🪷', tag: '国风 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_o009', name: '朱雀阁', title: '青花一笔', sig: '「一笔青花，一枪入魂。」', c1: '#b8323a', c2: '#2a080a', c3: '#ffd86a', cls: 'cd-p1 cd-theme', em: '🐉', tag: '国风 · 动态', unlock: { rank: 1 } },
  { id: 'c31_o010', name: '青莲剑', title: '山河入画', sig: '「大好河山，寸土不让。」', c1: '#2f6a5a', c2: '#0a1f1a', c3: '#d8ffe8', cls: 'cd-p2 cd-theme', em: '🏮', tag: '国风 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_o011', name: '奥林匹斯', title: '神域来客', sig: '「众神的战场，我也有一席。」', c1: '#c89a2a', c2: '#2a1e06', c3: '#fff0b0', cls: 'cd-p3 cd-theme', em: '⚡', tag: '神话 · 动态', unlock: { rank: 1 } },
  { id: 'c31_o012', name: '雷神之锤', title: '雷霆之怒', sig: '「雷霆落下，寸草不生。」', c1: '#5a3fc0', c2: '#140a30', c3: '#ffd86a', cls: 'cd-p4 cd-theme', em: '🔱', tag: '神话 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_o013', name: '海王三叉', title: '神域来客', sig: '「众神的战场，我也有一席。」', c1: '#c89a2a', c2: '#2a1e06', c3: '#fff0b0', cls: 'cd-p5 cd-theme', em: '👑', tag: '神话 · 动态', unlock: { rank: 1 } },
  { id: 'c31_o014', name: '冥界之门', title: '雷霆之怒', sig: '「雷霆落下，寸草不生。」', c1: '#5a3fc0', c2: '#140a30', c3: '#ffd86a', cls: 'cd-p6 cd-theme', em: '⚡', tag: '神话 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_o015', name: '凤凰涅槃', title: '神域来客', sig: '「众神的战场，我也有一席。」', c1: '#c89a2a', c2: '#2a1e06', c3: '#fff0b0', cls: 'cd-p7 cd-theme', em: '🔱', tag: '神话 · 动态', unlock: { rank: 1 } },
  { id: 'c31_o016', name: '九重天', title: '雷霆之怒', sig: '「雷霆落下，寸草不生。」', c1: '#5a3fc0', c2: '#140a30', c3: '#ffd86a', cls: 'cd-p8 cd-theme', em: '👑', tag: '神话 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_o017', name: '太阳神', title: '神域来客', sig: '「众神的战场，我也有一席。」', c1: '#c89a2a', c2: '#2a1e06', c3: '#fff0b0', cls: 'cd-p1 cd-theme', em: '⚡', tag: '神话 · 动态', unlock: { rank: 1 } },
  { id: 'c31_o018', name: '月神阿尔忒弥斯', title: '雷霆之怒', sig: '「雷霆落下，寸草不生。」', c1: '#5a3fc0', c2: '#140a30', c3: '#ffd86a', cls: 'cd-p2 cd-theme', em: '🔱', tag: '神话 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_o019', name: '泰坦', title: '神域来客', sig: '「众神的战场，我也有一席。」', c1: '#c89a2a', c2: '#2a1e06', c3: '#fff0b0', cls: 'cd-p3 cd-theme', em: '👑', tag: '神话 · 动态', unlock: { rank: 1 } },
  { id: 'c31_o020', name: '英灵殿', title: '雷霆之怒', sig: '「雷霆落下，寸草不生。」', c1: '#5a3fc0', c2: '#140a30', c3: '#ffd86a', cls: 'cd-p4 cd-theme', em: '⚡', tag: '神话 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_o021', name: '银河列车', title: '星际漫游', sig: '「星辰大海，皆在准星。」', c1: '#2a3f9a', c2: '#060a24', c3: '#9fe8ff', cls: 'cd-p5 cd-theme', em: '🌌', tag: '星空 · 动态', unlock: { rank: 1 } },
  { id: 'c31_o022', name: '黑洞', title: '黑洞引力', sig: '「连光都逃不掉。」', c1: '#6a3fc0', c2: '#12082a', c3: '#ffe66a', cls: 'cd-p6 cd-theme', em: '🪐', tag: '星空 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_o023', name: '超新星', title: '星际漫游', sig: '「星辰大海，皆在准星。」', c1: '#2a3f9a', c2: '#060a24', c3: '#9fe8ff', cls: 'cd-p7 cd-theme', em: '☄️', tag: '星空 · 动态', unlock: { rank: 1 } },
  { id: 'c31_o024', name: '星云回廊', title: '黑洞引力', sig: '「连光都逃不掉。」', c1: '#6a3fc0', c2: '#12082a', c3: '#ffe66a', cls: 'cd-p8 cd-theme', em: '🌌', tag: '星空 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_o025', name: '小行星', title: '星际漫游', sig: '「星辰大海，皆在准星。」', c1: '#2a3f9a', c2: '#060a24', c3: '#9fe8ff', cls: 'cd-p1 cd-theme', em: '🪐', tag: '星空 · 动态', unlock: { rank: 1 } },
  { id: 'c31_o026', name: '日冕', title: '黑洞引力', sig: '「连光都逃不掉。」', c1: '#6a3fc0', c2: '#12082a', c3: '#ffe66a', cls: 'cd-p2 cd-theme', em: '☄️', tag: '星空 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_o027', name: '引力波', title: '星际漫游', sig: '「星辰大海，皆在准星。」', c1: '#2a3f9a', c2: '#060a24', c3: '#9fe8ff', cls: 'cd-p3 cd-theme', em: '🌌', tag: '星空 · 动态', unlock: { rank: 1 } },
  { id: 'c31_o028', name: '星环', title: '黑洞引力', sig: '「连光都逃不掉。」', c1: '#6a3fc0', c2: '#12082a', c3: '#ffe66a', cls: 'cd-p4 cd-theme', em: '🪐', tag: '星空 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_o029', name: '深空彼岸', title: '星际漫游', sig: '「星辰大海，皆在准星。」', c1: '#2a3f9a', c2: '#060a24', c3: '#9fe8ff', cls: 'cd-p5 cd-theme', em: '☄️', tag: '星空 · 动态', unlock: { rank: 1 } },
  { id: 'c31_o030', name: '彗星', title: '黑洞引力', sig: '「连光都逃不掉。」', c1: '#6a3fc0', c2: '#12082a', c3: '#ffe66a', cls: 'cd-p6 cd-theme', em: '🌌', tag: '星空 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_o031', name: '霓虹街', title: '霓虹义体', sig: '「义体升级，枪法满格。」', c1: '#0a4a5a', c2: '#04101a', c3: '#2fffd8', cls: 'cd-p7 cd-theme', em: '🤖', tag: '赛博 · 动态', unlock: { rank: 1 } },
  { id: 'c31_o032', name: '数据流', title: '数据觉醒', sig: '「代码写满了胜利。」', c1: '#5a105a', c2: '#120414', c3: '#ff4ad0', cls: 'cd-p8 cd-theme', em: '💾', tag: '赛博 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_o033', name: '赛博核心', title: '霓虹义体', sig: '「义体升级，枪法满格。」', c1: '#0a4a5a', c2: '#04101a', c3: '#2fffd8', cls: 'cd-p1 cd-theme', em: '🌆', tag: '赛博 · 动态', unlock: { rank: 1 } },
  { id: 'c31_o034', name: '义体', title: '数据觉醒', sig: '「代码写满了胜利。」', c1: '#5a105a', c2: '#120414', c3: '#ff4ad0', cls: 'cd-p2 cd-theme', em: '🤖', tag: '赛博 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_o035', name: '全息', title: '霓虹义体', sig: '「义体升级，枪法满格。」', c1: '#0a4a5a', c2: '#04101a', c3: '#2fffd8', cls: 'cd-p3 cd-theme', em: '💾', tag: '赛博 · 动态', unlock: { rank: 1 } },
  { id: 'c31_o036', name: '故障艺术', title: '数据觉醒', sig: '「代码写满了胜利。」', c1: '#5a105a', c2: '#120414', c3: '#ff4ad0', cls: 'cd-p4 cd-theme', em: '🌆', tag: '赛博 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_o037', name: '电子羊', title: '霓虹义体', sig: '「义体升级，枪法满格。」', c1: '#0a4a5a', c2: '#04101a', c3: '#2fffd8', cls: 'cd-p5 cd-theme', em: '🤖', tag: '赛博 · 动态', unlock: { rank: 1 } },
  { id: 'c31_o038', name: '黑客', title: '数据觉醒', sig: '「代码写满了胜利。」', c1: '#5a105a', c2: '#120414', c3: '#ff4ad0', cls: 'cd-p6 cd-theme', em: '💾', tag: '赛博 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_o039', name: '矩阵世界', title: '霓虹义体', sig: '「义体升级，枪法满格。」', c1: '#0a4a5a', c2: '#04101a', c3: '#2fffd8', cls: 'cd-p7 cd-theme', em: '🌆', tag: '赛博 · 动态', unlock: { rank: 1 } },
  { id: 'c31_o040', name: '未来城', title: '数据觉醒', sig: '「代码写满了胜利。」', c1: '#5a105a', c2: '#120414', c3: '#ff4ad0', cls: 'cd-p8 cd-theme', em: '🤖', tag: '赛博 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_o041', name: '新春福到', title: '节日快乐', sig: '「节日快乐，除了对手。」', c1: '#9a1a1c', c2: '#2a0608', c3: '#ffd86a', cls: 'cd-p1 cd-theme', em: '🧧', tag: '节日 · 动态', unlock: { rank: 1 } },
  { id: 'c31_o042', name: '上元花灯', title: '团圆时刻', sig: '「团圆局，一个都不能少。」', c1: '#0e4a32', c2: '#04140c', c3: '#ff6a6a', cls: 'cd-p2 cd-theme', em: '🏮', tag: '节日 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_o043', name: '龙舟', title: '节日快乐', sig: '「节日快乐，除了对手。」', c1: '#9a1a1c', c2: '#2a0608', c3: '#ffd86a', cls: 'cd-p3 cd-theme', em: '🧧', tag: '节日 · 动态', unlock: { rank: 1 } },
  { id: 'c31_o044', name: '鹊桥', title: '团圆时刻', sig: '「团圆局，一个都不能少。」', c1: '#0e4a32', c2: '#04140c', c3: '#ff6a6a', cls: 'cd-p4 cd-theme', em: '🎆', tag: '节日 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_o045', name: '桂月', title: '节日快乐', sig: '「节日快乐，除了对手。」', c1: '#9a1a1c', c2: '#2a0608', c3: '#ffd86a', cls: 'cd-p5 cd-theme', em: '🎄', tag: '节日 · 动态', unlock: { rank: 1 } },
  { id: 'c31_o046', name: '圣诞夜', title: '团圆时刻', sig: '「团圆局，一个都不能少。」', c1: '#0e4a32', c2: '#04140c', c3: '#ff6a6a', cls: 'cd-p6 cd-theme', em: '🧧', tag: '节日 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_o047', name: '南瓜夜', title: '节日快乐', sig: '「节日快乐，除了对手。」', c1: '#9a1a1c', c2: '#2a0608', c3: '#ffd86a', cls: 'cd-p7 cd-theme', em: '🎆', tag: '节日 · 动态', unlock: { rank: 1 } },
  { id: 'c31_o048', name: '大红包', title: '团圆时刻', sig: '「团圆局，一个都不能少。」', c1: '#0e4a32', c2: '#04140c', c3: '#ff6a6a', cls: 'cd-p8 cd-theme', em: '🎄', tag: '节日 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_o049', name: '烟火之夜', title: '节日快乐', sig: '「节日快乐，除了对手。」', c1: '#9a1a1c', c2: '#2a0608', c3: '#ffd86a', cls: 'cd-p1 cd-theme', em: '🧧', tag: '节日 · 动态', unlock: { rank: 1 } },
  { id: 'c31_o050', name: '元旦', title: '团圆时刻', sig: '「团圆局，一个都不能少。」', c1: '#0e4a32', c2: '#04140c', c3: '#ff6a6a', cls: 'cd-p2 cd-theme', em: '🎆', tag: '节日 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_o051', name: '永夜', title: '永夜降临', sig: '「夜幕是我的主场。」', c1: '#2a2a38', c2: '#08080e', c3: '#9b6cff', cls: 'cd-p3 cd-theme', em: '💀', tag: '暗黑 · 动态', unlock: { rank: 1 } },
  { id: 'c31_o052', name: '血月当空', title: '暗影契约', sig: '「影子会替我开枪。」', c1: '#3a0c14', c2: '#100408', c3: '#ff6a7a', cls: 'cd-p4 cd-theme', em: '🦇', tag: '暗黑 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_o053', name: '骨龙', title: '永夜降临', sig: '「夜幕是我的主场。」', c1: '#2a2a38', c2: '#08080e', c3: '#9b6cff', cls: 'cd-p5 cd-theme', em: '🕯', tag: '暗黑 · 动态', unlock: { rank: 1 } },
  { id: 'c31_o054', name: '亡灵', title: '暗影契约', sig: '「影子会替我开枪。」', c1: '#3a0c14', c2: '#100408', c3: '#ff6a7a', cls: 'cd-p6 cd-theme', em: '💀', tag: '暗黑 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_o055', name: '深渊凝视', title: '永夜降临', sig: '「夜幕是我的主场。」', c1: '#2a2a38', c2: '#08080e', c3: '#9b6cff', cls: 'cd-p7 cd-theme', em: '🦇', tag: '暗黑 · 动态', unlock: { rank: 1 } },
  { id: 'c31_o056', name: '诅咒', title: '暗影契约', sig: '「影子会替我开枪。」', c1: '#3a0c14', c2: '#100408', c3: '#ff6a7a', cls: 'cd-p8 cd-theme', em: '🕯', tag: '暗黑 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_o057', name: '幽灵船', title: '永夜降临', sig: '「夜幕是我的主场。」', c1: '#2a2a38', c2: '#08080e', c3: '#9b6cff', cls: 'cd-p1 cd-theme', em: '💀', tag: '暗黑 · 动态', unlock: { rank: 1 } },
  { id: 'c31_o058', name: '黑寡妇', title: '暗影契约', sig: '「影子会替我开枪。」', c1: '#3a0c14', c2: '#100408', c3: '#ff6a7a', cls: 'cd-p2 cd-theme', em: '🦇', tag: '暗黑 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_o059', name: '炼狱', title: '永夜降临', sig: '「夜幕是我的主场。」', c1: '#2a2a38', c2: '#08080e', c3: '#9b6cff', cls: 'cd-p3 cd-theme', em: '🕯', tag: '暗黑 · 动态', unlock: { rank: 1 } },
  { id: 'c31_o060', name: '午夜钟', title: '暗影契约', sig: '「影子会替我开枪。」', c1: '#3a0c14', c2: '#100408', c3: '#ff6a7a', cls: 'cd-p4 cd-theme', em: '💀', tag: '暗黑 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_o061', name: '火锅', title: '深夜食堂', sig: '「先吃饱，再开打。」', c1: '#c85a2a', c2: '#2e1006', c3: '#ffe08a', cls: 'cd-p5 cd-theme', em: '🍜', tag: '美食 · 动态', unlock: { rank: 1 } },
  { id: 'c31_o062', name: '奶茶', title: '快乐套餐', sig: '「快乐套餐，附赠胜利。」', c1: '#b84a7a', c2: '#2a0c1c', c3: '#fff0c0', cls: 'cd-p6 cd-theme', em: '🍕', tag: '美食 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_o063', name: '寿司', title: '深夜食堂', sig: '「先吃饱，再开打。」', c1: '#c85a2a', c2: '#2e1006', c3: '#ffe08a', cls: 'cd-p7 cd-theme', em: '🍩', tag: '美食 · 动态', unlock: { rank: 1 } },
  { id: 'c31_o064', name: '披萨', title: '快乐套餐', sig: '「快乐套餐，附赠胜利。」', c1: '#b84a7a', c2: '#2a0c1c', c3: '#fff0c0', cls: 'cd-p8 cd-theme', em: '🍜', tag: '美食 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_o065', name: '汉堡', title: '深夜食堂', sig: '「先吃饱，再开打。」', c1: '#c85a2a', c2: '#2e1006', c3: '#ffe08a', cls: 'cd-p1 cd-theme', em: '🍕', tag: '美食 · 动态', unlock: { rank: 1 } },
  { id: 'c31_o066', name: '拉面', title: '快乐套餐', sig: '「快乐套餐，附赠胜利。」', c1: '#b84a7a', c2: '#2a0c1c', c3: '#fff0c0', cls: 'cd-p2 cd-theme', em: '🍩', tag: '美食 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_o067', name: '冰淇淋', title: '深夜食堂', sig: '「先吃饱，再开打。」', c1: '#c85a2a', c2: '#2e1006', c3: '#ffe08a', cls: 'cd-p3 cd-theme', em: '🍜', tag: '美食 · 动态', unlock: { rank: 1 } },
  { id: 'c31_o068', name: '甜甜圈', title: '快乐套餐', sig: '「快乐套餐，附赠胜利。」', c1: '#b84a7a', c2: '#2a0c1c', c3: '#fff0c0', cls: 'cd-p4 cd-theme', em: '🍕', tag: '美食 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_o069', name: '咖啡', title: '深夜食堂', sig: '「先吃饱，再开打。」', c1: '#c85a2a', c2: '#2e1006', c3: '#ffe08a', cls: 'cd-p5 cd-theme', em: '🍩', tag: '美食 · 动态', unlock: { rank: 1 } },
  { id: 'c31_o070', name: '烧烤', title: '快乐套餐', sig: '「快乐套餐，附赠胜利。」', c1: '#b84a7a', c2: '#2a0c1c', c3: '#fff0c0', cls: 'cd-p6 cd-theme', em: '🍜', tag: '美食 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_o071', name: '特种兵', title: '铁血军魂', sig: '「军魂不灭，战意不休。」', c1: '#4a5a3a', c2: '#10160c', c3: '#ffd86a', cls: 'cd-p7 cd-theme', em: '🎖', tag: '军事 · 动态', unlock: { rank: 1 } },
  { id: 'c31_o072', name: '三角洲', title: '沙场点兵', sig: '「沙场点兵，我是第一。」', c1: '#3a4a5a', c2: '#0a1016', c3: '#8affd0', cls: 'cd-p8 cd-theme', em: '🛡', tag: '军事 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_o073', name: '神枪手', title: '铁血军魂', sig: '「军魂不灭，战意不休。」', c1: '#4a5a3a', c2: '#10160c', c3: '#ffd86a', cls: 'cd-p1 cd-theme', em: '✈️', tag: '军事 · 动态', unlock: { rank: 1 } },
  { id: 'c31_o074', name: '坦克', title: '沙场点兵', sig: '「沙场点兵，我是第一。」', c1: '#3a4a5a', c2: '#0a1016', c3: '#8affd0', cls: 'cd-p2 cd-theme', em: '🎖', tag: '军事 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_o075', name: '战斗机', title: '铁血军魂', sig: '「军魂不灭，战意不休。」', c1: '#4a5a3a', c2: '#10160c', c3: '#ffd86a', cls: 'cd-p3 cd-theme', em: '🛡', tag: '军事 · 动态', unlock: { rank: 1 } },
  { id: 'c31_o076', name: '航母', title: '沙场点兵', sig: '「沙场点兵，我是第一。」', c1: '#3a4a5a', c2: '#0a1016', c3: '#8affd0', cls: 'cd-p4 cd-theme', em: '✈️', tag: '军事 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_o077', name: '火箭筒', title: '铁血军魂', sig: '「军魂不灭，战意不休。」', c1: '#4a5a3a', c2: '#10160c', c3: '#ffd86a', cls: 'cd-p5 cd-theme', em: '🎖', tag: '军事 · 动态', unlock: { rank: 1 } },
  { id: 'c31_o078', name: '装甲', title: '沙场点兵', sig: '「沙场点兵，我是第一。」', c1: '#3a4a5a', c2: '#0a1016', c3: '#8affd0', cls: 'cd-p6 cd-theme', em: '🛡', tag: '军事 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_o079', name: '空降', title: '铁血军魂', sig: '「军魂不灭，战意不休。」', c1: '#4a5a3a', c2: '#10160c', c3: '#ffd86a', cls: 'cd-p7 cd-theme', em: '✈️', tag: '军事 · 动态', unlock: { rank: 1 } },
  { id: 'c31_o080', name: '海豹', title: '沙场点兵', sig: '「沙场点兵，我是第一。」', c1: '#3a4a5a', c2: '#0a1016', c3: '#8affd0', cls: 'cd-p8 cd-theme', em: '🎖', tag: '军事 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_o081', name: '极光穹顶', title: '万物生长', sig: '「风会记得每一场胜利。」', c1: '#1f8a6a', c2: '#041a14', c3: '#c8ffe0', cls: 'cd-p1 cd-theme', em: '🌊', tag: '自然 · 动态', unlock: { rank: 1 } },
  { id: 'c31_o082', name: '雨林', title: '山海之间', sig: '「山海之间，任我驰骋。」', c1: '#3a6ac8', c2: '#081226', c3: '#fff0a0', cls: 'cd-p2 cd-theme', em: '🌋', tag: '自然 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_o083', name: '熔岩火山', title: '万物生长', sig: '「风会记得每一场胜利。」', c1: '#1f8a6a', c2: '#041a14', c3: '#c8ffe0', cls: 'cd-p3 cd-theme', em: '🏔', tag: '自然 · 动态', unlock: { rank: 1 } },
  { id: 'c31_o084', name: '幽蓝深海', title: '山海之间', sig: '「山海之间，任我驰骋。」', c1: '#3a6ac8', c2: '#081226', c3: '#fff0a0', cls: 'cd-p4 cd-theme', em: '🌊', tag: '自然 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_o085', name: '无垠沙海', title: '万物生长', sig: '「风会记得每一场胜利。」', c1: '#1f8a6a', c2: '#041a14', c3: '#c8ffe0', cls: 'cd-p5 cd-theme', em: '🌋', tag: '自然 · 动态', unlock: { rank: 1 } },
  { id: 'c31_o086', name: '雪山之巅', title: '山海之间', sig: '「山海之间，任我驰骋。」', c1: '#3a6ac8', c2: '#081226', c3: '#fff0a0', cls: 'cd-p6 cd-theme', em: '🏔', tag: '自然 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_o087', name: '风之草原', title: '万物生长', sig: '「风会记得每一场胜利。」', c1: '#1f8a6a', c2: '#041a14', c3: '#c8ffe0', cls: 'cd-p7 cd-theme', em: '🌊', tag: '自然 · 动态', unlock: { rank: 1 } },
  { id: 'c31_o088', name: '飞瀑', title: '山海之间', sig: '「山海之间，任我驰骋。」', c1: '#3a6ac8', c2: '#081226', c3: '#fff0a0', cls: 'cd-p8 cd-theme', em: '🌋', tag: '自然 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_o089', name: '万古冰川', title: '万物生长', sig: '「风会记得每一场胜利。」', c1: '#1f8a6a', c2: '#041a14', c3: '#c8ffe0', cls: 'cd-p1 cd-theme', em: '🏔', tag: '自然 · 动态', unlock: { rank: 1 } },
  { id: 'c31_o090', name: '银河牧场', title: '山海之间', sig: '「山海之间，任我驰骋。」', c1: '#3a6ac8', c2: '#081226', c3: '#fff0a0', cls: 'cd-p2 cd-theme', em: '🌊', tag: '自然 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_o091', name: '油画', title: '灵感迸发', sig: '「灵感来了，挡都挡不住。」', c1: '#d84a8a', c2: '#2a0a1c', c3: '#ffe27a', cls: 'cd-p3 cd-theme', em: '🎨', tag: '艺术 · 动态', unlock: { rank: 1 } },
  { id: 'c31_o092', name: '水彩', title: '色彩狂想', sig: '「用胜利上色。」', c1: '#3a8a8a', c2: '#081a1a', c3: '#ffb0a0', cls: 'cd-p4 cd-theme', em: '📷', tag: '艺术 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_o093', name: '素描', title: '灵感迸发', sig: '「灵感来了，挡都挡不住。」', c1: '#d84a8a', c2: '#2a0a1c', c3: '#ffe27a', cls: 'cd-p5 cd-theme', em: '🎭', tag: '艺术 · 动态', unlock: { rank: 1 } },
  { id: 'c31_o094', name: '涂鸦', title: '色彩狂想', sig: '「用胜利上色。」', c1: '#3a8a8a', c2: '#081a1a', c3: '#ffb0a0', cls: 'cd-p6 cd-theme', em: '🎨', tag: '艺术 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_o095', name: '波普', title: '灵感迸发', sig: '「灵感来了，挡都挡不住。」', c1: '#d84a8a', c2: '#2a0a1c', c3: '#ffe27a', cls: 'cd-p7 cd-theme', em: '📷', tag: '艺术 · 动态', unlock: { rank: 1 } },
  { id: 'c31_o096', name: '拼贴', title: '色彩狂想', sig: '「用胜利上色。」', c1: '#3a8a8a', c2: '#081a1a', c3: '#ffb0a0', cls: 'cd-p8 cd-theme', em: '🎭', tag: '艺术 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_o097', name: '雕塑', title: '灵感迸发', sig: '「灵感来了，挡都挡不住。」', c1: '#d84a8a', c2: '#2a0a1c', c3: '#ffe27a', cls: 'cd-p1 cd-theme', em: '🎨', tag: '艺术 · 动态', unlock: { rank: 1 } },
  { id: 'c31_o098', name: '摄影', title: '色彩狂想', sig: '「用胜利上色。」', c1: '#3a8a8a', c2: '#081a1a', c3: '#ffb0a0', cls: 'cd-p2 cd-theme', em: '📷', tag: '艺术 · 静态', unlock: { rank: 1 }, static: true },
  { id: 'c31_o099', name: '胶片时代', title: '灵感迸发', sig: '「灵感来了，挡都挡不住。」', c1: '#d84a8a', c2: '#2a0a1c', c3: '#ffe27a', cls: 'cd-p3 cd-theme', em: '🎭', tag: '艺术 · 动态', unlock: { rank: 1 } },
  { id: 'c31_o100', name: '霓虹灯', title: '色彩狂想', sig: '「用胜利上色。」', c1: '#3a8a8a', c2: '#081a1a', c3: '#ffb0a0', cls: 'cd-p4 cd-theme', em: '🎨', tag: '艺术 · 静态', unlock: { rank: 1 }, static: true }
];
CARDS_B31.forEach(c => { CARDS.push(c); });
G.CARDS_B31 = CARDS_B31;
/* 第 93 批：隐藏专属名片已随「未知信号」奖励一并取消；普通名片池 = 全部 CARDS。 */
const PUBLIC_CARDS = CARDS;
G.PUBLIC_CARDS = PUBLIC_CARDS;

/* ============================================================
 * 第 24 批：大厅赛季通行证（Battle Pass）
 *   · 1–150 级，每级 100 赛季通行证经验；打「快速匹配 / 排位赛」（非训练）获取经验
 *   · 100 CP 购买赛季通行证后解锁全部等级奖励（含此前已达成等级的奖励，一次性补发）
 *   · 150 级后继续升级 → 每级发放随机丰厚奖励（CP / 军需箱 / 稀有枪皮 / 稀有角色 / 名片 / 高级武器 / 养成 / 双倍卡）
 *   · 赛季更新（90 天）自动重置：等级归零、赛季通行证需重新购买、奖励表按新赛季种子变化
 * ============================================================ */
const BP_MAX_LV = 150, BP_XP_PER = 100, BP_PRICE = 100;
function bpNewSeason(id) {
  return { season: id || 'S1', xp: 0, lv: 1, bought: false, granted: 0, extraGranted: 0, extraLv: 0,
    notice: null, unread: 0,
    coll: { chars: [], skins: [], cards: [], weapons: [] }, log: [], history: [] };
}
function bpHash(str) { let h = 2166136261 >>> 0; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; }
function bpRng(seed) { let a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function bpSync(s) {
  if (!s.bp || typeof s.bp !== 'object') s.bp = bpNewSeason(s.season ? s.season.id : 'S1');
  const b = s.bp; xpFix(b);
  const rawLv = 1 + Math.floor(Math.max(0, b.xp) / BP_XP_PER);
  b.lv = Math.min(BP_MAX_LV, rawLv);
  b.extraLv = Math.max(0, rawLv - BP_MAX_LV);
  return b;
}
function xpFix(b) {
  b.xp = Math.max(0, Math.floor(b.xp || 0));
  b.granted = Math.max(0, b.granted || 0); b.extraGranted = Math.max(0, b.extraGranted || 0);
  b.coll = b.coll || { chars: [], skins: [], cards: [], weapons: [] };
  ['chars', 'skins', 'cards', 'weapons'].forEach(k => { if (!Array.isArray(b.coll[k])) b.coll[k] = []; });
  if (!Array.isArray(b.log)) b.log = []; if (!Array.isArray(b.history)) b.history = [];
  if (!b.coll) b.coll = { chars: [], skins: [], cards: [], weapons: [] };
  if (typeof b.unread !== 'number' || !isFinite(b.unread)) b.unread = 0;
}
/* 第 86 批：通行证奖励优先抽「玩家尚未拥有」的枪皮 / 角色 / 名片 / 武器（全拥有才回落原随机池） */
function bpRareSkin(rng, tag) {
  const S = G.S || {};
  const locked = GUN_SKINS.filter(x => (tag ? x.tag === tag : true) && (x.rarity === 'legend' || x.rarity === 'epic') && !skinUnlocked(x.id, S));
  const pool = locked.length ? locked : GUN_SKINS.filter(x => (tag ? x.tag === tag : true) && (x.rarity === 'legend' || x.rarity === 'epic'));
  return pool[Math.floor(rng() * pool.length) % pool.length];
}
function bpRandSkin(rng) { return bpRareSkin(rng, null); }
function bpRandChar(rng) {
  const S = G.S || {}; const locked = []; for (let i = 0; i < OUTFITS.length; i++) if (!outfitUnlocked(i, S)) locked.push(i);
  const i = locked.length ? locked[Math.floor(rng() * locked.length) % locked.length] : Math.floor(rng() * OUTFITS.length) % OUTFITS.length;
  return { idx: i, name: OUTFITS[i].name, anime: !!OUTFITS[i].anime };
}
function bpRandCard(rng) {
  const S = G.S || {};
  const cand = ((CARDS_B24 && CARDS_B24.length ? CARDS_B24 : []).concat(typeof CARDS_B31 !== 'undefined' && CARDS_B31 ? CARDS_B31 : []));
  const src = cand.length ? cand : CARDS;
  const owned = (typeof cardsUnlocked === 'function') ? cardsUnlocked(S) : [];
  const locked = src.filter(c => owned.indexOf(c.id) < 0 && !(Array.isArray(S.unlockedCards) && S.unlockedCards.indexOf(c.id) >= 0));
  const use = locked.length ? locked : src;
  return use[Math.floor(rng() * use.length) % use.length];
}
function bpRandWeapon(rng) {
  const S = G.S || {};
  const locked = WEAPONS.filter(w => !w.melee && !G.weaponUnlocked(w));
  const pool = locked.length ? locked : WEAPONS.filter(w => w.unlock >= 6 && !w.melee && !(S.bpWeapons && S.bpWeapons[w.id]));
  const arr = pool.length ? pool : WEAPONS.filter(w => w.unlock >= 4 && !w.melee);
  return arr[Math.floor(rng() * arr.length) % arr.length];
}
function bpSeed(seasonId, level) { const a = bpHash(String(seasonId || 'S1') + '#bp#' + level); let b = (a ^ Math.imul(level + 17, 0x9E3779B1)) >>> 0; b ^= b >>> 16; b = Math.imul(b, 0x85EBCA6B) >>> 0; b ^= b >>> 13; return (b + 0x6D2B79F5) >>> 0; }
function bpRewardAt(level, seasonIdx, seasonId) {
  const rng = bpRng(bpSeed(seasonId, level));
  const rr = rng();
  const tier = level <= 25 ? 1 : level <= 70 ? 2 : level <= 120 ? 3 : 4;
  const cpN = 10 + tier * 6 + Math.floor(rng() * (8 + tier * 5));
  const make = (type, extra) => Object.assign({ type, lv: level }, extra || {});
  if (level >= BP_MAX_LV) {
    const sk = bpRareSkin(rng, '节日') || bpRandSkin(rng), ch = bpRandChar(rng), cd = bpRandCard(rng);
    return make('mega', { icon: '👑', rarity: 'legend', name: '赛季巅峰 · 终极礼包', desc: 'CP +300 · 军需箱 ×3 · 稀有角色「' + ch.name + '」· 稀有枪皮「' + sk.name + '」· 动态名片「' + cd.name + '」', cp: 300, crate: 3, char: ch, skin: { id: sk.id, name: sk.name, rarity: sk.rarity }, card: { id: cd.id, name: cd.name } });
  }
  if (level === 100) { const w = bpRandWeapon(rng); return make('weapon', { icon: '🔫', rarity: 'legend', name: '高级武器 · ' + w.name, desc: '提前永久解锁「' + w.name + '」（' + w.cls + '）', id: w.id, wname: w.name }); }
  if (level === 50) { const ch = bpRandChar(rng); return make('char', { icon: '🎭', rarity: 'epic', name: '稀有角色 · ' + ch.name, desc: '角色图鉴 +1：' + (ch.anime ? '二次元稀有角色' : '战术稀有角色') + '「' + ch.name + '」', idx: ch.idx, cname: ch.name }); }
  if (level === 25 || level === 75 || level === 125) { const sk = bpRareSkin(rng, null) || bpRandSkin(rng); return make('skin', { icon: '🎨', rarity: 'epic', name: '稀有枪皮 · ' + sk.name, desc: '枪械皮肤图鉴 +1（' + (sk.rarity === 'legend' ? '传说' : '史诗') + ' · ' + sk.tag + '）', id: sk.id, sname: sk.name }); }
  if (level % 20 === 0 && level !== 100) { const cd = bpRandCard(rng); return make('card', { icon: '🖼', rarity: 'epic', name: '个性名片 · ' + cd.name, desc: '名片图鉴 +1：' + cd.title + (cd.static ? '（静态）' : '（动态）'), id: cd.id, cname: cd.name }); }
  if (level % 10 === 0) {
    const pick = Math.floor(rng() * 4);
    if (pick === 0) { const g = bpRandChar(rng); return make('char', { icon: '🎭', rarity: 'epic', name: '稀有角色 · ' + g.name, desc: '角色图鉴 +1（' + (g.anime ? '二次元' : '战术') + '稀有角色）', idx: g.idx, cname: g.name }); }
    if (pick === 1) { const sk = bpRareSkin(rng, null) || bpRandSkin(rng); return make('skin', { icon: '🎨', rarity: 'epic', name: '稀有枪皮 · ' + sk.name, desc: '枪械皮肤图鉴 +1（' + sk.tag + '）', id: sk.id, sname: sk.name }); }
    if (pick === 2) { const w = bpRandWeapon(rng); return make('weapon', { icon: '🔫', rarity: 'epic', name: '高级武器 · ' + w.name, desc: '提前永久解锁「' + w.name + '」', id: w.id, wname: w.name }); }
    const cd = bpRandCard(rng); return make('card', { icon: '🖼', rarity: 'rare', name: '个性名片 · ' + cd.name, desc: '名片图鉴 +1（' + (cd.static ? '静态' : '动态') + '）', id: cd.id, cname: cd.name });
  }
  if (level % 5 === 0) {
    if (rr < 0.42) { const cd = bpRandCard(rng); return make('card', { icon: '🖼', rarity: 'rare', name: '个性名片 · ' + cd.name, desc: '名片图鉴 +1（' + (cd.static ? '静态' : '动态') + '）', id: cd.id, cname: cd.name }); }
    if (rr < 0.72) return make('crate', { icon: '📦', rarity: 'rare', name: '军需箱 ×1', desc: '大厅军需箱 +1（可开出 CP / 枪皮 / 角色）', n: 1 });
    return make('cp', { icon: '💎', rarity: 'rare', name: 'CP +' + (cpN + 30), desc: '赛季通行证点数，可用于开箱 / 抽奖 / 购买赛季通行证', n: cpN + 30 });
  }
  if (rr < 0.46) return make('cp', { icon: '💎', rarity: 'common', name: 'CP +' + cpN, desc: '赛季通行证点数，可用于开箱 / 抽奖 / 购买赛季通行证', n: cpN });
  if (rr < 0.74) { const n = cpN + 10 + tier * 4 + Math.floor(rng() * 14); return make('cp', { icon: '💎', rarity: 'common', name: 'CP +' + n, desc: '赛季通行证点数，可用于开箱 / 抽奖 / 购买赛季通行证', n }); }
  if (rr < 0.9) return make('crate', { icon: '📦', rarity: 'common', name: '军需箱 ×1', desc: '大厅军需箱 +1', n: 1 });
  return make('token', { icon: '🔥', rarity: 'common', name: '双倍经验卡 ×1', desc: '下一场战斗经验 ×2', n: 1 });
}
const _bpCache = {};
function _bpOwnStamp() {
  const S = G.S || {}; const bp = S.bp || {}; const col = bp.coll || {};
  return [S.unlockAll ? 1 : 0, (S.unlockedSkins || []).length, (S.unlockedOutfits || []).length, (S.unlockedCards || []).length,
    (col.skins || []).length, (col.chars || []).length, (col.cards || []).length, (col.weapons || []).length, Object.keys(S.bpWeapons || {}).length].join('.');
}
function bpRewardsFor(seasonId, seasonIdx) {
  const stamp = _bpOwnStamp();
  const base = seasonId + ':' + (seasonIdx | 0);   // 第 86 批：每个赛季只保留最新一份奖励表（拥有状态变化时原地重建，避免缓存无限增长占内存）
  const cur = _bpCache[base];
  if (cur && cur.stamp === stamp) return cur.arr;
  const arr = []; for (let lv = 1; lv <= BP_MAX_LV; lv++) arr.push(bpRewardAt(lv, seasonIdx, seasonId));
  _bpCache[base] = { stamp, arr };
  // 只保留当前赛季的缓存，其它赛季条目及时释放
  Object.keys(_bpCache).forEach(k => { if (k !== base) delete _bpCache[k]; });
  return arr;
}
G._bpCacheKeys = function () { return Object.keys(_bpCache); };   // 第 86 批：调试用（验证缓存只保留单赛季单条）
function bpRewardText(r) {
  switch (r.type) {
    case 'cp': return 'CP +' + r.n;
    case 'crate': return '军需箱 +' + r.n;
    case 'token': return '双倍经验卡 +' + r.n;
    case 'skin': return '稀有枪皮「' + r.sname + '」';
    case 'card': return '名片「' + r.cname + '」';
    case 'char': return '稀有角色「' + r.cname + '」';
    case 'weapon': return '高级武器「' + r.wname + '」提前解锁';
    case 'mega': return '赛季巅峰礼包（CP +300 / 军需箱 ×3 / 稀有角色 / 稀有枪皮 / 动态名片）';
  }
  return r.name || '奖励';
}
function bpApply(s, r) {
  xpFix(s.bp);
  const S = s, coll = S.bp.coll;
  switch (r.type) {
    case 'cp': S.cp = (S.cp || 0) + (r.n || 0); S.cpTotal = (S.cpTotal || 0) + (r.n || 0); break;
    case 'crate': S.boxes = (S.boxes || 0) + (r.n || 0); S.cratesTotal = (S.cratesTotal || 0) + (r.n || 0); break;
    case 'token': S.tokens = (S.tokens || 0) + (r.n || 0); break;
    case 'skin': if (r.id) { if (coll.skins.indexOf(r.id) < 0) coll.skins.push(r.id); S.unlockedSkins = Array.isArray(S.unlockedSkins) ? S.unlockedSkins : []; if (S.unlockedSkins.indexOf(r.id) < 0) S.unlockedSkins.push(r.id); } break;
    case 'card': if (r.id && coll.cards.indexOf(r.id) < 0) coll.cards.push(r.id); break;
    case 'char': if (r.idx != null) { if (coll.chars.indexOf(r.idx) < 0) coll.chars.push(r.idx); S.unlockedOutfits = Array.isArray(S.unlockedOutfits) ? S.unlockedOutfits : []; if (S.unlockedOutfits.indexOf(r.idx) < 0) S.unlockedOutfits.push(r.idx); } break;
    case 'weapon': if (r.id) { S.bpWeapons = S.bpWeapons || {}; S.bpWeapons[r.id] = true; if (coll.weapons.indexOf(r.id) < 0) coll.weapons.push(r.id); } break;
    case 'mega': {
      S.cp = (S.cp || 0) + (r.cp || 300); S.cpTotal = (S.cpTotal || 0) + (r.cp || 300);
      S.boxes = (S.boxes || 0) + (r.crate || 3); S.cratesTotal = (S.cratesTotal || 0) + (r.crate || 3);
      if (r.char) { if (coll.chars.indexOf(r.char.idx) < 0) coll.chars.push(r.char.idx); S.unlockedOutfits = Array.isArray(S.unlockedOutfits) ? S.unlockedOutfits : []; if (S.unlockedOutfits.indexOf(r.char.idx) < 0) S.unlockedOutfits.push(r.char.idx); }
      if (r.skin) { if (coll.skins.indexOf(r.skin.id) < 0) coll.skins.push(r.skin.id); S.unlockedSkins = Array.isArray(S.unlockedSkins) ? S.unlockedSkins : []; if (S.unlockedSkins.indexOf(r.skin.id) < 0) S.unlockedSkins.push(r.skin.id); }
      if (r.card && coll.cards.indexOf(r.card.id) < 0) coll.cards.push(r.card.id);
      break;
    }
  }
  return bpRewardText(r);
}
function bpExtraRandomReward(rng) {
  const rr = rng();
  if (rr < 0.24) { const n = 30 + Math.floor(rng() * 70); return { type: 'cp', icon: '💎', rarity: 'rare', name: 'CP +' + n, n, desc: '赛季通行证满级后随机奖励' }; }
  if (rr < 0.42) { const n = 40 + Math.floor(rng() * 80); return { type: 'cp', icon: '💎', rarity: 'rare', name: 'CP +' + n, n, desc: '赛季通行证满级后随机奖励' }; }
  if (rr < 0.56) return { type: 'crate', icon: '📦', rarity: 'rare', name: '军需箱 ×1', n: 1, desc: '赛季通行证满级后随机奖励' };
  if (rr < 0.68) { const cd = bpRandCard(rng); return { type: 'card', icon: '🖼', rarity: 'epic', name: '个性名片 · ' + cd.name, id: cd.id, cname: cd.name, desc: '名片图鉴 +1（满级随机奖励）' }; }
  if (rr < 0.78) { const sk = bpRareSkin(rng, null); return { type: 'skin', icon: '🎨', rarity: 'epic', name: '稀有枪皮 · ' + sk.name, id: sk.id, sname: sk.name, desc: '枪械皮肤图鉴 +1（满级随机奖励）' }; }
  if (rr < 0.86) { const ch = bpRandChar(rng); return { type: 'char', icon: '🎭', rarity: 'epic', name: '稀有角色 · ' + ch.name, idx: ch.idx, cname: ch.name, desc: '角色图鉴 +1（满级随机奖励）' }; }
  if (rr < 0.92) { const w = bpRandWeapon(rng); return { type: 'weapon', icon: '🔫', rarity: 'legend', name: '高级武器 · ' + w.name, id: w.id, wname: w.name, desc: '提前永久解锁（满级随机奖励）' }; }
  if (rr < 0.97) { const n = 50 + Math.floor(rng() * 60); return { type: 'cp', icon: '💎', rarity: 'epic', name: 'CP +' + n, n, desc: '赛季通行证满级后随机奖励' }; }
  return { type: 'token', icon: '🔥', rarity: 'rare', name: '双倍经验卡 ×1', n: 1, desc: '满级随机奖励' };
}
function bpEnsure(s) {
  const sea = s.season || (typeof seasonInit === 'function' ? seasonInit(s) : { id: 'S1', idx: 0 });
  if (!s.bp || typeof s.bp !== 'object' || s.bp.season !== sea.id) {
    const old = s.bp && typeof s.bp === 'object' ? { season: s.bp.season, lv: s.bp.lv || 1, bought: !!s.bp.bought } : null;
    s.bp = bpNewSeason(sea.id);
    if (old && old.season) s.bp.history = [{ season: old.season, lv: old.lv, bought: old.bought, at: Date.now() }];
  }
  if (!s.bpWeapons || typeof s.bpWeapons !== 'object') s.bpWeapons = {};
  return bpSync(s);
}
function bpAddXP(s, n) {
  const b = bpEnsure(s); n = Math.max(0, Math.round(n || 0));
  const beforeLv = b.lv, beforeExtra = b.extraLv;
  b.xp += n; bpSync(s);
  const up = Math.max(0, b.lv - beforeLv), extraUp = Math.max(0, b.extraLv - beforeExtra);
  let rewards = [];
  if (n > 0 && b.bought) rewards = bpGrant(s);
  // 第 98 批：按等级完成提示 —— 记录本次升级弹窗与红点，回到大厅自动弹出，打开通行证后消除红点
  if ((up > 0 || extraUp > 0) && n > 0) {
    b.unread = (b.unread || 0) + up + extraUp;
    b.notice = { lv: b.lv, extraLv: b.extraLv, up, extraUp, bought: !!b.bought, rewards: rewards.slice(0, 12), at: Date.now() };
  }
  return { xp: n, lv: b.lv, up, extraUp, extraLv: b.extraLv, bought: !!b.bought, rewards, noticed: !!(b.notice) };
}
function bpGrant(s) {
  const b = bpEnsure(s); if (!b.bought) return [];
  const sea = s.season || { id: b.season, idx: 0 };
  const list = bpRewardsFor(b.season, sea.idx || 0);
  const out = [];
  for (let lv = b.granted + 1; lv <= b.lv; lv++) {
    const r = list[lv - 1]; const text = bpApply(s, r);
    out.push({ lv, type: r.type, icon: r.icon, name: r.name, text, rarity: r.rarity || 'common' });
  }
  b.granted = Math.max(b.granted, b.lv);
  if (b.extraLv > b.extraGranted) {
    for (let e = b.extraGranted + 1; e <= b.extraLv; e++) {
      const rng = bpRng(bpSeed(b.season + ':extra', e));
      const r = bpExtraRandomReward(rng); const text = bpApply(s, r);
      out.push({ lv: BP_MAX_LV + e, extra: true, type: r.type, icon: r.icon, name: r.name, text, rarity: r.rarity || 'rare' });
    }
    b.extraGranted = b.extraLv;
  }
  if (out.length) {
    out.forEach(o => b.log.unshift({ lv: o.lv, extra: !!o.extra, text: o.text, icon: o.icon, at: Date.now() }));
    b.log = b.log.slice(0, 60);   // 最新在前：保留最近 60 条
  }
  return out;
}
function bpBuy(s) {
  const b = bpEnsure(s);
  if (b.bought) return { ok: false, reason: 'owned' };
  if ((s.cp || 0) < BP_PRICE) return { ok: false, reason: 'cp' };
  s.cp = Math.floor(s.cp || 0) - BP_PRICE;
  b.bought = true;
  const rewards = bpGrant(s);
  if (rewards.length && b.lv > 1) b.notice = { lv: b.lv, extraLv: b.extraLv || 0, up: 0, extraUp: 0, bought: true, rewards: rewards.slice(0, 12), at: Date.now() };
  return { ok: true, rewards };
}
G.BP_MAX_LV = BP_MAX_LV; G.BP_XP_PER = BP_XP_PER; G.BP_PRICE = BP_PRICE;
G.bpEnsure = bpEnsure; G.bpSync = bpSync; G.bpAddXP = bpAddXP; G.bpGrant = bpGrant; G.bpBuy = bpBuy;
G.bpRewardsFor = bpRewardsFor; G.bpRewardAt = bpRewardAt; G.bpRewardText = bpRewardText; G.bpNewSeason = bpNewSeason; G.bpApply = bpApply;
G.weaponUnlocked = function (w) { if (!w) return false; const S = G.S; if (S && S.unlockAll) return true; if (G.rankInfo().rank >= (w.unlock || 1)) return true; return !!(S && ((S.bpWeapons && S.bpWeapons[w.id]) || (S.bmWeapons && S.bmWeapons[w.id]))); };


/* ------------------------------ 难度 ------------------------------ */
const DIFFS = [
  { id: 'recruit', name: '新兵', short: 'BOT I', acc: 2.6, react: 0.55, turn: 145, vision: 48, speed: 0.86, dmg: 0.62, xp: 0.7, desc: '反应慢、枪法散，适合熟悉地图' },
  { id: 'regular', name: '老兵', short: 'BOT II', acc: 1.65, react: 0.36, turn: 205, vision: 60, speed: 0.94, dmg: 0.82, xp: 1.0, desc: '标准强度，会找掩体与包抄' },
  { id: 'veteran', name: '精英', short: 'BOT III', acc: 1.05, react: 0.25, turn: 260, vision: 72, speed: 1.0, dmg: 1.0, xp: 1.35, desc: '枪法精准，扫射压制凶狠' },
  { id: 'nightmare', name: '噩梦', short: 'BOT IV', acc: 0.62, react: 0.15, turn: 320, vision: 82, speed: 1.08, dmg: 1.15, xp: 1.8, desc: '锁头级枪法，走位如职业选手' }
];
G.DIFFS = DIFFS;
/* 第 118 批：混合难度 —— 非排位可选（部署页第 5 档，索引 4），每个 AI 独立分配且队伍内平衡；不暴露单个 AI 难度标签 */
const DIFF_MIX = { id: 'mixed', name: '混合', short: 'MIX', acc: 1.4, react: 0.32, turn: 230, vision: 66, speed: 0.97, dmg: 0.95, xp: 1.2, desc: '每个 AI 随机混合新兵/老兵/精英/噩梦，队伍间平衡分配' };
G.DIFF_MIX = DIFF_MIX;
function mixDiffBag(n) {
  n = Math.max(0, n | 0); if (!n) return [];
  const w = [0.25, 0.30, 0.28, 0.17], counts = w.map(x => Math.floor(x * n));
  let rem = n - counts.reduce((a, b) => a + b, 0);
  const order = w.map((x, i) => ({ i, f: x * n - counts[i] })).sort((a, b) => b.f - a.f);
  for (let k = 0; k < rem; k++) counts[order[k % 4].i]++;
  const out = [];
  counts.forEach((c, i) => { for (let j = 0; j < c; j++) out.push(Object.assign({}, DIFFS[i])); });
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)), t = out[i]; out[i] = out[j]; out[j] = t; }
  return out;
}
G.mixDiffBag = mixDiffBag;

/* ------------------------------ 模式 ------------------------------ */
const MODES = [
  { id: 'tdm', name: '团队死斗', short: 'TDM', team: 4, time: 420, target: 60, ranked: true, desc: '4v4 厮杀，率先达成 60 击杀或时限内领先者获胜。' },
  { id: 'dom', name: '据点争夺', short: 'DOM', team: 4, time: 480, target: 500, ranked: true, desc: '每张地图 5 处据点 A–E，据点越多得分越快，先到 500 分获胜，持久拉锯更耐玩。' },
  { id: 'sd', name: '爆破模式', short: 'S&D', team: 4, time: 0, target: 3, ranked: true, desc: '进攻方安放炸弹、防守方拆弹；4 回合换边，9 回合 5 胜（含决胜加赛）。' },
  { id: 'koth', name: '热点争夺', short: 'KOTH', team: 4, time: 600, target: 500, ranked: true, desc: '热点每 30 秒转移一次，占领并守住热点每秒 +2 分，先到 500 分获胜。' },
  { id: 'kc', name: '确认击杀', short: 'KC', team: 4, time: 300, target: 50, ranked: true, desc: '击倒敌人后要抢着拾取掉落的军牌才算得分，先到 50 分获胜（5 分钟快节奏争夺，敌人会主动抢牌）。' },
  { id: 'ffa', name: '自由混战', short: 'FFA', team: 8, time: 300, target: 25, ranked: true, desc: '8 人无差别混战，个人击杀数先到 25 称王。' },
  { id: 'gg', name: '军备竞赛', short: 'GG', team: 8, time: 600, target: 20, ranked: true, desc: '8 人个人战：每击杀一次换一把武器，20 级武器阶梯（步枪→冲锋枪→霰弹→机枪→狙击→射手→手枪→近战），统一规则禁用随机武器/配件/技能/，谁先打穿 20 级谁赢。' },
  { id: 'sniper', name: '狙击对决', short: 'SNIPER', team: 4, time: 420, target: 30, ranked: true, desc: '只准使用狙击枪，先到 30 击杀获胜，考验一枪定胜负的手法。' },
  { id: 'melee', name: '近战对决', short: 'MELEE', team: 4, time: 300, target: 40, ranked: true, desc: '4v4 纯近战对决：禁用枪械、投掷物与技能，全员每局随机近战武器（每局/每次复活重新随机），先到 40 击杀获胜。' },
  { id: 'pistol', name: '手枪对决', short: 'PISTOL', team: 4, time: 300, target: 40, ranked: true, desc: '4v4 手枪对决：只准使用手枪（玩家使用背包副武器手枪，人机随机手枪），禁用技能与，先到 40 击杀获胜。' },
  { id: 'shotgun', name: '霰弹对决', short: 'SHOTGUN', team: 4, time: 300, target: 40, ranked: true, desc: '4v4 霰弹枪对决：全员仅使用霰弹枪（玩家优先使用背包主武器中的霰弹枪，否则随机霰弹枪；人机随机霰弹枪），禁用技能//被动，统一 100 生命，禁切配装与拾取非霰弹枪，先到 40 击杀获胜。' },
  { id: 'roulette', name: '轮盘大乱斗', short: 'ROULETTE', team: 4, time: 300, target: 40, ranked: true, desc: '4v4 同步轮盘：每 20 秒全场转盘一次，所有玩家与人机强制换成同一把随机武器（步枪/冲锋枪/霰弹/狙击/轻机枪/手枪/近战/火箭筒八类轮转），禁技能//被动/配件/配装切换与拾取，100 生命纯拼适应力，先到 40 击杀获胜。' },
  { id: 'war', name: '大战场', short: 'WAR', team: 8, time: 600, target: 300, ranked: true, desc: '三方阵营 24 人混战：蓝隼特遣队（我方）／赤焰军团／沙暴佣兵 互相厮杀；占领 A~E 据点持续产分、空投武器箱争夺、战场散落武器与装备智能拾取；先到 300 分获胜。排位赛胜利 RP 与经验双倍。' }
,
  { id: 'armor', name: '装甲模式', short: 'ARMOR', team: 6, time: 600, target: 60, ranked: true, desc: '200×200 装甲大战场：蓝隼（我方 6 人含玩家）对赤焰（6 人）两阵营 6v6 共 12 人混战，9 种载具（主战坦克、武装直升机、步战车、突击车、火箭炮车、八轮步战车、自行高炮、舰载战机等）全部可驾驶，载具皮实至少能扛 3 发主炮，可智能攻击与跳车；可破坏建筑与树木；载具被摧毁 5 秒后原地刷新；所有角色随机携带火箭筒；先到 60 杀获胜，排位 RP 与经验双倍。' },
  { id: 'guard', name: '合作守卫战', short: 'GUARD', team: 4, time: 0, target: 15, ranked: false, desc: 'PVE 合作守卫：1 名玩家 + 3 名 AI 队友守卫基地，抵御 15 波敌军，第 5 / 10 / 15 波迎战坦克 / 武装直升机 Boss；基地被毁即失败，肃清全部 15 波获胜。' }
];
/* 大战场模式专属 5 张地图池 */
const WAR_MAPS = ['island', 'ruins', 'ski', 'quarry', 'vineyard', 'oldtown', 'skyport', 'resort', 'stadium', 'stormbridge', 'icecamp'];   // 第 145 批：大战场新增「跨海大桥·风暴湾」「极地破冰科考站」，共 11 张大战场图   // 第 88 批：大战场新增第 7 图「云港物流城」   // 第 86 批：大战场新增第 6 张图「临河古镇」（1.45 倍超宽城镇图，含钟楼/商铺/民居等合理建筑）
G.WAR_MAPS = WAR_MAPS;
/* 第 15 批：装甲模式专属 200×200 可破坏大地图；第 26 批扩充至 6 张（原钢铁洪流 + 5 张新图） */
const ARMOR_MAPS = ['armorfield', 'armorport', 'armorsnow', 'armordunes', 'armorruins', 'armorjungle', 'armorairbase', 'armorsolar', 'armorvalley', 'armornaval', 'armorvolcano', 'armorspace'];   // 第 146 批：新增第 11/12 张装甲图「熔岩火山要塞」「航天发射场」   // 第 88 批：新增第 8 张装甲图「曜日光伏站」   // 第 86 批：新增第 7 张装甲图「赤岩机场」
const ARMOR_MAP = ARMOR_MAPS[0];
G.ARMOR_MAPS = ARMOR_MAPS; G.ARMOR_MAP = ARMOR_MAP;

/* 大战场三方阵营 */
const TEAMS = [
  { name: '蓝隼特遣队', short: '蓝隼', color: '#3ad7ff', hex: 0x3ad7ff },
  { name: '赤焰军团', short: '赤焰', color: '#ff5560', hex: 0xff5560 },
  { name: '沙暴佣兵', short: '沙暴', color: '#ffd24a', hex: 0xffd24a }
];
G.TEAMS = TEAMS;
G.teamColor = t => (TEAMS[t] || TEAMS[1]).color;
G.teamHex = t => (TEAMS[t] || TEAMS[1]).hex;
G.teamName = t => (TEAMS[t] || TEAMS[1]).name;
const MMAP = {}; MODES.forEach(m => MMAP[m.id] = m);
G.MODES = MODES; G.MMAP = MMAP;
const MODE_WEAPON = {
  // 第 25 批：狙击对决——人机在全部狙击枪 / 射手步枪中随机；玩家可选背包里的狙击枪或射手步枪
  sniper: WEAPONS.filter(w => w.cls === '狙击枪' || w.cls === '射手步枪').map(w => w.id),
  // 第 25 批：军备竞赛还原 20 级固定武器阶梯（所有人一致，无随机武器 / 无随机配件 / 无随机瞄具）
  gg: ['m4a1', 'mp5', 'm870', 'ak47', 'uzi', 'm249', 'm24', 'deagle', 'scarl', 'p90', 'ksg', 'm60', 'sr25', 'vector', 'aa12', 'groza', 'mk14', 'p226', 'spas12', 'knife'],
  // 第 87 批：近战对决 —— 全员从 50 把近战武器池中随机抽取（玩家与人机共用同一池，每次复活重新随机）
  melee: WEAPONS.filter(w => w.melee).map(w => w.id),
  // 第 88 批：手枪对决 —— 全员从全部手枪中抽取/携带（玩家优先使用背包副武器手枪）
  pistol: WEAPONS.filter(w => w.cls === '手枪').map(w => w.id),
  // 第 94 批：霰弹对决 —— 全员从全部霰弹枪中抽取/携带（玩家优先使用背包主武器霰弹枪）
  shotgun: WEAPONS.filter(w => w.cls === '霰弹枪').map(w => w.id)
};
G.MODE_WEAPON = MODE_WEAPON;
/* 第 104 批：轮盘大乱斗 —— 八类武器轮盘，每 20 秒全员同步转盘（同阶段所有人同一把武器） */
const ROULETTE_WHEEL = [
  { key: 'ar', name: '突击步枪', icon: '🔫', cls: ['突击步枪'] },
  { key: 'smg', name: '冲锋枪', icon: '💥', cls: ['冲锋枪'] },
  { key: 'shotgun', name: '霰弹枪', icon: '🧨', cls: ['霰弹枪'] },
  { key: 'sniper', name: '狙击枪', icon: '🎯', cls: ['狙击枪', '射手步枪'] },
  { key: 'lmg', name: '轻机枪', icon: '⚙', cls: ['轻机枪'] },
  { key: 'pistol', name: '手枪', icon: '🔫', cls: ['手枪'] },
  { key: 'melee', name: '近战', icon: '🔪', melee: true },
  { key: 'rocket', name: '火箭筒', icon: '🚀', rocket: true }
];
G.ROULETTE_WHEEL = ROULETTE_WHEEL;
G.ROULETTE_STEP = 20;
G.rouletteWeaponPool = function (def) {
  if (!def) return [];
  if (def.melee) return WEAPONS.filter(w => w.melee);
  if (def.rocket) return WEAPONS.filter(w => w.rocket);
  const cls = def.cls || [];
  return WEAPONS.filter(w => cls.indexOf(w.cls) >= 0 && !w.melee);
};


/* ============================================================
 * 第 15 批：5 种可驾驶载具（玩家与人机共用；车头/炮口朝 -Z，与干员模型一致）
 * ============================================================ */
const VEHICLES = [
  { id: 'tank', name: 'M1 主战坦克', icon: '🛡', cls: '主战坦克', hp: 4800, speed: 6.6, turn: 2.3, accel: 6, radius: 2.35, weapon: 'cannon', wName: '120mm 主炮', dmg: 210, splash: 6.2, fireCd: 2.35, projSpeed: 54, mgName: '12.7mm 同轴机枪', mgDmg: 18, mgCd: 0.085, mgSpeed: 150, zoom: 1.35, camDist: 11.5, camH: 5.4, botRange: 58, desc: '重装甲主战坦克（第 92 批装甲 ×3）：120mm 主炮范围爆炸 + 同轴机枪，慢但硬，正面推进的核心。' },
  { id: 'heli', name: 'AH-64 武装直升机', icon: '🚁', cls: '武装直升机', hp: 900, speed: 15.5, turn: 2.8, accel: 8, radius: 2.15, fly: true, alt: 10.5, vtol: true, weapon: 'heli', wName: '30mm 机炮 / 火箭弹 / 地狱火导弹', dmg: 22, splash: 0.9, fireCd: 0.11, rocketCd: 2.7, rocketDmg: 95, rocketSplash: 4.6, hellfireName: 'AGM-114 地狱火导弹', hellfireDmg: 340, hellfireSplash: 5.4, hellfireCd: 4.2, hellfireSpeed: 48, hellfireRange: 170, hellfireLockT: 0.55, projSpeed: 115, zoom: 1.25, camDist: 13.5, camH: 5.2, botRange: 52, desc: '垂直起降武装直升机（第 123 批）：停机坪地面登机 → 旋翼加速后升空至 10.5m 飞行打击（玩家 / 人机通用），落地后自动归位；1 号 30mm 机炮 / 2 号火箭弹 / 3 号可锁定目标的 AGM-114 地狱火导弹。' },
  { id: 'ifv', name: 'CV-90 步战车', icon: '⚔', cls: '步兵战车', hp: 3300, speed: 10.2, turn: 2.5, accel: 7, radius: 2.0, weapon: 'autocannon', wName: '40mm 主炮', dmg: 40, splash: 1.9, fireCd: 0.24, mgName: '7.62mm 同轴机枪', mgDmg: 15, mgCd: 0.075, mgSpeed: 160, projSpeed: 95, zoom: 1.4, camDist: 10.2, camH: 4.6, botRange: 46, desc: '40mm 主炮连发并带小范围爆炸 + 7.62mm 同轴机枪，攻守兼备的中型步战车（第 92 批装甲 ×3）。' },
  { id: 'jeep', name: '猛士突击车', icon: '🚙', cls: '突击车', hp: 900, speed: 17.8, turn: 3.0, accel: 10, radius: 1.75, weapon: 'mg', wName: '12.7mm 重机枪', dmg: 26, splash: 0, fireCd: 0.085, projSpeed: 135, zoom: 1.2, camDist: 8.8, camH: 3.9, botRange: 40, desc: '高速轻型突击车：12.7mm 重机枪弹雨压制步兵，机动性最强。' },
  { id: 'mlrs', name: 'M270 火箭炮车', icon: '🚀', cls: '火箭炮车', hp: 2550, speed: 8.6, turn: 1.9, accel: 5, radius: 2.25, weapon: 'rockets', wName: '多管火箭齐射', dmg: 125, splash: 5.2, fireCd: 2.2, salvo: 4, projSpeed: 38, zoom: 1.3, camDist: 11.2, camH: 5.0, botRange: 62, desc: '远程火箭炮：每轮齐射 4 发火箭弹覆盖大片区域，适合火力覆盖与拆楼（第 92 批装甲 ×3）。' },
  /* ---------- 第 98 批：3 种高清新载具（独立模型 / 引擎 / 武器音效，玩家与人机均可驾驶并接入智能自动战斗） ---------- */
  { id: 'apc', name: 'ZBL-08 轮式步战车', icon: '🛻', cls: '轮式步战车', hp: 4500, speed: 11.4, turn: 2.35, accel: 7.2, radius: 2.25, weapon: 'autocannon', wName: '30mm 机关炮', dmg: 68, splash: 2.8, fireCd: 0.26, mgName: '7.62mm 并列机枪', mgDmg: 17, mgCd: 0.075, mgSpeed: 165, projSpeed: 108, zoom: 1.38, camDist: 10.8, camH: 4.8, botRange: 48, desc: '八轮高机动步战车：1 号 30mm 机关炮 / 2 号并列机枪，装甲厚重、转向灵活，适合穿插与夺点。' },
  { id: 'spaa', name: 'PGZ-09 自行高炮', icon: '🎯', cls: '自行高炮', hp: 3900, speed: 9.2, turn: 2.15, accel: 6.4, radius: 2.2, weapon: 'autocannon', wName: '双联 35mm 高射炮', dmg: 30, splash: 1.2, fireCd: 0.095, rocketCd: 2.4, rocketDmg: 175, rocketSplash: 7.2, projSpeed: 102, zoom: 1.45, camDist: 10.0, camH: 5.0, botRange: 56, radar: true, desc: '双联 35mm 高射炮 + 近炸防空导弹：1 号高射速高炮 / 2 号防空导弹，雷达旋转扫描，对空对地都强势。' },
  { id: 'jet', name: 'F/A-18 舰载战机', icon: '✈', cls: '舰载战斗机', hp: 1250, speed: 31, turn: 2.65, accel: 17, radius: 2.55, fly: true, alt: 12.5, weapon: 'jet', wName: '机炮 / 火箭弹 / 地狱火导弹', dmg: 30, splash: 0.8, fireCd: 0.075, rocketCd: 1.2, rocketDmg: 150, rocketSplash: 5.6, rocketSpeed: 150, hellfireName: '空射地狱火导弹', hellfireDmg: 340, hellfireSplash: 5.4, hellfireCd: 3.6, hellfireSpeed: 62, hellfireRange: 190, hellfireLockT: 0.5, projSpeed: 150, zoom: 1.25, camDist: 15.5, camH: 5.0, botRange: 62, desc: '航母舰载战机：1 号 30mm 转管机炮 / 2 号空对地火箭弹 / 3 号可锁定目标的地狱火导弹，高速掠过战场。' }
];
const VMAP = {}; VEHICLES.forEach(v => VMAP[v.id] = v);
G.VEHICLES = VEHICLES; G.VMAP = VMAP;
/* 第 105 批：装甲类载具与步兵武器穿甲规则 */
G.ARMORED_VEHICLES = { tank: 1, ifv: 1, apc: 1, spaa: 1, mlrs: 1, heli: 1, jet: 1 };
G.isArmoredVehicle = function (vd) { return !!(vd && G.ARMORED_VEHICLES[vd.id || vd]); };
G.weaponCanDamageArmor = function (w) { return !!(w && (w.rocket || w.cls === '火箭筒')); };
/* 第 92 批：载具武器槽位（玩家按 1/2/3 切换，左键发射；触屏点 HUD 武器键） */
G.VEH_WEAPONS = {
  tank: [{ slot: 1, name: '120mm 主炮', short: '主炮' }, { slot: 2, name: '12.7mm 同轴机枪', short: '机枪' }],
  ifv:  [{ slot: 1, name: '40mm 主炮', short: '主炮' }, { slot: 2, name: '7.62mm 同轴机枪', short: '机枪' }],
  heli: [{ slot: 1, name: '30mm 机炮', short: '机炮' }, { slot: 2, name: '火箭弹 · 连发 12 发（300发/分）', short: '火箭弹' }, { slot: 3, name: 'AGM-114 地狱火导弹', short: '地狱火', lock: true }],
  jeep: [{ slot: 1, name: '12.7mm 重机枪', short: '机枪' }],
  mlrs: [{ slot: 1, name: '多管火箭齐射', short: '火箭齐射' }],
  apc:  [{ slot: 1, name: '30mm 机关炮', short: '机关炮' }, { slot: 2, name: '7.62mm 并列机枪', short: '机枪' }],
  spaa: [{ slot: 1, name: '双联 35mm 高射炮', short: '高炮' }, { slot: 2, name: '近炸防空导弹', short: '防空弹' }],
  jet:  [{ slot: 1, name: '30mm 转管机炮', short: '机炮' }, { slot: 2, name: '空对地火箭弹 · 连发 12 发（300发/分）', short: '火箭弹' }, { slot: 3, name: '空射地狱火导弹', short: '地狱火', lock: true }]
};
/* 第 124 批：直升机 / 战机 2 号键火箭巢 —— 左键按住连发，每舱 12 发、300 发/分（0.2s 一发）、打空换弹 4 秒 */
G.ROCKET_POD = { mag: 12, interval: 0.2, reload: 4, rpm: 300 };
/* 第 85 批：五类载具各自的引擎循环 / 开火 / 火箭音效表（每个载具的音效名互不相同，sfx 内为它们写了专属合成音色） */
G.VEH_SFX = {
  tank: { engine: 'vehEngineTank', engineT: 0.34, fire: 'vehTankFire', mg: 'vehTankMg' },
  ifv:  { engine: 'vehEngineIfv',  engineT: 0.26, fire: 'vehIfvFire', mg: 'vehIfvMg' },
  jeep: { engine: 'vehEngineJeep', engineT: 0.20, fire: 'vehJeepFire' },
  heli: { engine: 'vehHeliRotor',  engineT: 0.52, fire: 'vehHeliGun',  rocket: 'vehHeliRocket', missile: 'vehHeliMissile' },
  mlrs: { engine: 'vehEngineMlrs', engineT: 0.36, fire: 'vehMlrsFire', rocket: 'vehMlrsRocket' },
  /* 第 98 批：3 种新载具各自的独立引擎 / 开火 / 导弹音效名（全部互不相同） */
  apc:  { engine: 'vehEngineApc', engineT: 0.27, fire: 'vehApcFire', mg: 'vehApcMg' },
  spaa: { engine: 'vehEngineSpaa', engineT: 0.31, fire: 'vehSpaaFire', rocket: 'vehSpaaMissile' },
  jet:  { engine: 'vehEngineJet', engineT: 0.46, fire: 'vehJetCannon', rocket: 'vehJetRocket', missile: 'vehJetMissile' }
};
/* 载具被摧毁后原地刷新秒数 */
G.VEH_RESPAWN_T = 5.0;
/* 第 15 批：所有模式死亡 / 出生保护统一 5 秒（安全区复活保护）；第 44 批改为 3 秒 */
G.SPAWN_PROTECT = 3.0;

/* ------------------------------ 地图元数据 ------------------------------ */
const MAPS = [
  { id: 'train', name: '训练基地', size: 160, sub: '160 × 160 · 开阔载具训练场', kind: 'urban', overcast: true,
    desc: '专用大型训练场：中央训练楼 + 环形集装箱阵 + 外圈沙袋靶位，四周留出大片开阔跑道，方便试驾坦克 / 直升机 / 步战车等全部载具。', sky: 0x8fa6b8, fog: 0x9db1c0, gnd: 0x707a63 },
  { id: 'desert', name: '沙漠小镇', size: 78, sub: '78 × 78 · 中距离交火', kind: 'desert',
    desc: '黄沙掩埋的边境小镇，土墙与商铺构成街道战场，中距离对枪的主场。', sky: 0xd8b98b, fog: 0xdcc19a, gnd: 0xa88f63 },
  { id: 'snow', name: '雪域基地', size: 74, sub: '74 × 74 · 开阔视野', kind: 'snow', overcast: true,
    desc: '暴雪中的军事基地，机库与货柜堆场交错，开阔视野适合狙击压制。', sky: 0x8499ad, fog: 0x98adbd, gnd: 0xa8b8c6 },
  { id: 'harbor', name: '港口仓库', size: 72, sub: '72 × 72 · 立体集装箱', kind: 'harbor', overcast: true,
    desc: '六号码头的集装箱迷宫，狭窄通道与高处视野并存，转角即是杀机。', sky: 0x7f95a8, fog: 0x8ba0b2, gnd: 0x5d666d },
  { id: 'jungle', name: '丛林哨站', size: 80, sub: '80 × 80 · 植被遮蔽', kind: 'jungle', overcast: true,
    desc: '雨林深处的哨站，树木与木屋错落，绿色遮蔽下伏击与反伏击不断。', sky: 0x7fa07a, fog: 0x93b18b, gnd: 0x4a6238 },
  { id: 'metro', name: '地铁废墟', size: 68, sub: '68 × 68 · 甬道遭遇', kind: 'metro',
    desc: '塌陷的城市地铁站，支柱与残垣构成贴身遭遇战，霰弹枪的天下。', sky: 0x53606c, fog: 0x5e6a75, gnd: 0x4a5157 },
  { id: 'factory', name: '钢铁厂区', size: 76, sub: '76 × 76 · 厂房与堆场', kind: 'factory', overcast: true,
    desc: '废弃钢铁联合厂房，主车间、烟囱与储罐区连成一片，室内近战与室外长枪线交织。', sky: 0x8f8b85, fog: 0x9c9791, gnd: 0x6d675f },
  { id: 'island', name: '落日海岛', size: 82, sub: '82 × 82 · 沙滩开阔', kind: 'island',
    desc: '落日余晖下的度假海岛，别墅、栈桥与椰林错落，开阔沙滩考验远距离枪法。', sky: 0xf0a468, fog: 0xedb48c, gnd: 0xd0b988 },
  { id: 'night', name: '霓虹夜城', size: 70, sub: '70 × 70 · 霓虹街巷', kind: 'night',
    desc: '霓虹闪烁的都市街区，楼宇夹出纵横巷道，拐角遭遇与霓虹下的正面刚枪轮番上演。', sky: 0x0e1320, fog: 0x1a2236, gnd: 0x3b404b },
  { id: 'airport', name: '晴空机场', size: 76, sub: '76 × 76 · 航站楼与跑道', kind: 'harbor',
    desc: '废弃的国际机场：玻璃航站楼、高耸塔台与两架迫降客机构成开阔的跑道枪线。', sky: 0x8fb6d9, fog: 0xa9c8e0, gnd: 0x8c949a },
  { id: 'school', name: '废弃学院', size: 72, sub: '72 × 72 · 教学楼与广场', kind: 'train', overcast: true,
    desc: '战火后荒废的学院，教学楼主楼、东西厢楼与体育馆围出中央广场，走廊与教室暗藏伏兵。', sky: 0xb7a98f, fog: 0xc7bca6, gnd: 0x8a836f },
  { id: 'quarry', name: '赤岩采石场', size: 80, sub: '80 × 80 · 阶梯岩台', kind: 'desert',
    desc: '层层下沉的露天采石场，岩台与碎石堆提供高低差掩体，适合中远距离对枪与绕侧。', sky: 0xd7b48a, fog: 0xdcc09c, gnd: 0xb79a78 },
  { id: 'bunker', name: '地下掩体', size: 68, sub: '68 × 68 · 十字甬道', kind: 'metro',
    desc: '深层军事掩体，十字甬道与立柱大厅构成贴身遭遇战，霰弹与冲锋枪的乐园。', sky: 0x4a5258, fog: 0x555e66, gnd: 0x4c5257 },
  { id: 'vineyard', name: '落日葡萄庄园', size: 80, sub: '80 × 80 · 成排葡萄架', kind: 'island',
    desc: '夕阳下的庄园，成排葡萄架形成天然走廊，农舍、谷仓与筒仓是兵家必争之地。', sky: 0xf2b078, fog: 0xf0bd94, gnd: 0x9a8a5a },
  { id: 'docks', name: '远洋码头', size: 78, sub: '78 × 78 · 货轮与岸桥', kind: 'harbor', overcast: true,
    desc: '停泊着两艘货轮的深水码头，集装箱列、岸桥与仓库交织成立体战场。', sky: 0x8aa3b8, fog: 0x9ab2c4, gnd: 0x66707a },
  { id: 'ruins', name: '沙海古城遗迹', size: 82, sub: '82 × 82 · 双环石柱', kind: 'desert',
    desc: '黄沙掩埋的古代城邦，双环石柱阵环绕中央祭坛，四角的方尖碑俯视整片遗迹。', sky: 0xdcc49a, fog: 0xe2cda8, gnd: 0xb59f76 },
  { id: 'reactor', name: '核电站', size: 78, sub: '78 × 78 · 穹顶与冷却塔', kind: 'factory', overcast: true,
    desc: '停堆的核电站：反应堆安全壳、两座冷却塔与汽轮机厂房，管线掩体纵横。', sky: 0x868d92, fog: 0x959ca1, gnd: 0x6a7076 },
  { id: 'ski', name: '极星滑雪场', size: 80, sub: '80 × 80 · 雪屋与缆车', kind: 'snow', overcast: true,
    desc: '大雪封山的滑雪度假地，雪屋、缆车塔架与雪坡掩体分布在山道之间。', sky: 0x8fa5b8, fog: 0xa6bac8, gnd: 0xb2c2cf },
  { id: 'casino', name: '赌城之夜', size: 70, sub: '70 × 70 · 霓虹大厅与酒店', kind: 'night',
    desc: '不夜城的豪华娱乐厅：老虎机排、赌桌与霓虹灯牌，四周酒店翼楼灯火通明。', sky: 0x14101e, fog: 0x201a33, gnd: 0x40404a },
  /* ---------- 第 84 批：临河古镇（规整城镇建筑群，排位地图池） ---------- */
  { id: 'oldtown', name: '临河古镇', size: 84, sub: '84 × 84 · 钟楼广场与联排商铺', kind: 'urban',
    desc: '依河而建的古镇街区：钟楼、镇政厅、联排商铺与民居围合出规整的石板广场，喷泉、摊位、长椅与路灯点缀其间，中近距离的巷战与广场对枪轮番上演。', sky: 0xb9cde0, fog: 0xc7d8e6, gnd: 0x8f8b80 },
  /* ---------- 第 88 批：星海大学城（规整校园建筑群，常规/排位地图池） ---------- */
  { id: 'campus', name: '星海大学城', size: 88, sub: '88 × 88 · 教学楼群与中央操场', kind: 'urban',
    desc: '开放式大学校园：主教学楼、图书馆、两栋宿舍楼、食堂与体育馆围合出中央广场与操场；连廊门洞、自行车棚、长椅、行道树与沙袋掩体点缀其间，适合中距离拉枪与绕楼突袭。', sky: 0x9cc8e8, fog: 0xb0d4ec, gnd: 0x86a86a },
  /* ---------- 第五批：5 张 96~104 米超大型地图 ---------- */
  { id: 'megacity', name: '天际大都会', size: 100, sub: '100 × 100 · 摩天楼群与中央广场', kind: 'night',
    desc: '霓虹闪烁的未来大都会：四座摩天楼围合中央广场，高架步道与玻璃天桥穿梭其间，巷战与远射一步之遥。', sky: 0x121426, fog: 0x1c2038, gnd: 0x3a3f4a },
  { id: 'canyon', name: '赤金大峡谷', size: 104, sub: '104 × 104 · 峡谷岩壁与吊桥', kind: 'desert',
    desc: '风化千年的赤金峡谷：层叠岩台、横跨深沟的吊桥与风蚀拱门，最大的一张野外大图，适合狙击与绕后突袭。', sky: 0xe0a878, fog: 0xe6b98e, gnd: 0xc08050 },
  { id: 'arcticport', name: '极地军港', size: 98, sub: '98 × 98 · 破冰船与码头吊机', kind: 'snow', overcast: true,
    desc: '冰封海域上的军港：停泊的破冰船、成排集装箱与巨型吊机，仓库区与冰面码头构成开阔与狭窄交替的战场。', sky: 0x8398ac, fog: 0x97abbc, gnd: 0xa7b8c6 },
  { id: 'volcano', name: '火山基地', size: 102, sub: '102 × 102 · 火山口与熔岩沟', kind: 'factory', overcast: true,
    desc: '活火山口下的秘密基地：科研穹顶、管道长廊与熔岩沟堑，烟尘与火光笼罩的超大工业战场。', sky: 0x4a2c28, fog: 0x5e3a32, gnd: 0x4a3a36 },
  { id: 'fortress', name: '钢铁要塞', size: 100, sub: '100 × 100 · 外城墙与内堡', kind: 'factory', overcast: true,
    desc: '层层设防的钢铁要塞：四角炮楼、外城墙与中央内堡，护城壕沟与装甲掩体密布，攻防拉锯的终极陆战图。', sky: 0x8a9298, fog: 0x9aa2a8, gnd: 0x6c7278 },
  { id: 'armorfield', name: '钢铁洪流·装甲战场', size: 200, sub: '200 × 200 · 装甲大战场 · 可破坏建筑与树木', kind: 'factory', overcast: true,
    desc: '200×200 米装甲会战大地图：可被坦克炮与火箭炸毁的营房、仓库、瞭望塔、燃料罐与大片树木；东西两侧蓝隼 / 赤焰基地、南侧前哨营地（中立资源区）、中央公路与三大战区；十处载具停机坪（三主战坦克 / 两步战 / 两突击车 / 两直升机 / 一火箭炮，载具编成各图不同）；炮火摧毁掩体后寻路自动开路。', sky: 0x8ea1ad, fog: 0x9fb0bb, gnd: 0x6f7566, armor: true },
  /* ---------- 第 26 批：装甲模式新增 5 张 200×200 可破坏大地图 ---------- */
  { id: 'armorport', name: '熔炉港区·装甲港', size: 200, sub: '200 × 200 · 装甲大战场 · 港区仓库与燃料罐', kind: 'factory', overcast: true,
    desc: '200×200 米钢铁港区：成排集装箱堆场、四座可被炮火掀顶的仓库与指挥楼、岸桥吊机、三只殉爆燃料罐与两座瞭望塔；十处载具停机坪分布码头与广场（四步战车为主力，编成各图不同），港区主干道与环码头路串联三大战区，两阵营在集装箱迷宫中展开装甲争夺。', sky: 0x7d93a6, fog: 0x8fa4b4, gnd: 0x5c686f, armor: true },
  { id: 'armorsnow', name: '雪岭要塞·装甲基地', size: 200, sub: '200 × 200 · 装甲大战场 · 雪地机库与松林', kind: 'snow', overcast: true,
    desc: '200×200 米暴雪装甲基地：四座可破坏雪地机库与兵营、三座瞭望塔、两座燃料罐和成片可被坦克碾平的雪松；冰面环道与中央补给广场贯通两阵营出生通道，十处停机坪（重火箭炮与直升机编成，各图载具配置互不相同）。', sky: 0x8599ab, fog: 0x99adbd, gnd: 0xa7b7c4, armor: true },
  { id: 'armordunes', name: '赤沙油田·装甲战场', size: 200, sub: '200 × 200 · 装甲大战场 · 井架与炼油罐', kind: 'desert',
    desc: '200×200 米沙漠油田：四座可破坏油田仓库与营房、三座高耸井架、四只可殉爆的炼油罐、沙袋掩体与耐旱枯树；中央环岛与双十字沙路连接两阵营基地，十处停机坪（机动突击车编成，各图载具配置互不相同）。', sky: 0xd8b382, fog: 0xdfbf94, gnd: 0xb59366, armor: true },
  { id: 'armorruins', name: '余烬都会·装甲废墟', size: 200, sub: '200 × 200 · 装甲大战场 · 街区楼宇与广场', kind: 'night',
    desc: '200×200 米战火都市：六座可破坏街区楼宇与商场、三座瞭望塔、燃料罐与大量防爆矮墙组成规整街区；中央纪念广场停放重装载具，十处停机坪与两阵营出生点由十字主干道连接（巷战步战车编成，各图载具不同），楼宇被炸毁后形成新的装甲通道。', sky: 0x2a2f42, fog: 0x363c52, gnd: 0x444851, armor: true },
  { id: 'armorjungle', name: '雨林前哨·装甲战场', size: 200, sub: '200 × 200 · 装甲大战场 · 木制营房与密林', kind: 'jungle', overcast: true,
    desc: '200×200 米雨林装甲前哨：四座可破坏高脚营房与弹药库、三座木制瞭望塔、两座燃料罐与五十余棵可被炮火推平的雨林巨树；蜿蜒土路与中央补给空地连接两阵营营地，十处停机坪（直升机与突击车编成，各图载具配置互不相同）。', sky: 0x7da47a, fog: 0x8eb08a, gnd: 0x475f38, armor: true },
  /* ---------- 第 86 批：装甲模式新增第 7 张 200×200 机场图（五类载具各两处，编成独一无二） ---------- */
  { id: 'armorairbase', name: '赤岩机场·装甲战场', size: 200, sub: '200 × 200 · 装甲大战场 · 跑道机库与塔台', kind: 'desert',
    desc: '200×200 米荒漠军用机场：一条贯通全场的混凝土主跑道与滑行道、四座可被炮火掀顶的机库与机务楼、两座塔台、三只殉爆航空油罐、防爆矮墙与沙袋掩体；中央塔台广场、环场滑行道连接两阵营营地，十处停机坪（主战坦克 / 步战车 / 突击车 / 直升机 / 火箭炮各两处，编成独此一张）。', sky: 0xd9b27a, fog: 0xdfc08e, gnd: 0xb59d72, armor: true },
  /* ---------- 第 88 批：大战场新增「云港物流城」（带分拣中心/仓库/塔台/月台等合理建筑，1.45 倍超宽） ---------- */
  { id: 'skyport', name: '云港物流城', size: 94, sub: '94 × 94 · 物流仓储与货运月台', kind: 'harbor',
    desc: '临港大型物流园区：中央分拣中心与东西两座高架仓库、调度塔台、货运月台雨棚、充电站顶棚、货柜堆场与叉车通道组成规整的仓储新区；建筑门洞与连廊提供绕后路线，适合大战场三方拉锯。', sky: 0xa8cbe6, fog: 0xbcd6ea, gnd: 0x8d9088 },
  /* ---------- 第 88 批：装甲模式新增第 8 张 200×200 光伏电站图（光伏阵列/储能舱/变压器/楼宇，编成独一无二） ---------- */
  { id: 'armorsolar', name: '曜日光伏站·装甲战场', size: 200, sub: '200 × 200 · 装甲大战场 · 光伏阵列与储能站', kind: 'desert',
    desc: '200×200 米荒漠光伏电站：大片蓝色光伏板阵列、四座可被炮火掀顶的控制楼/储能舱/检修车间/升压站、两座瞭望塔、冷却液罐、变压器与防爆矮墙；中央广场与环场检修道连接两阵营营地，十处停机坪（主战坦克 / 步战车 / 突击车 / 直升机 / 火箭炮编成各图不同）。', sky: 0xd6b484, fog: 0xdfc298, gnd: 0xb39a72, armor: true },
  /* ---------- 第 146 批：装甲模式新增第 11/12 张 200×200 专属主题大地图（熔岩火山要塞 / 航天发射场，编成两两不同） ---------- */
  { id: 'armorvolcano', name: '熔岩火山要塞·装甲战场', size: 200, sub: '200 × 200 · 装甲大战场 · 火山口与熔岩裂谷', kind: 'factory', overcast: true,
    desc: '200×200 米黑曜岩火山要塞：北侧巨型活火山口喷涌熔岩，东西与东南三条熔岩裂谷上架钢板桥，玄武岩柱林与加固地堡散布；四座可被炮火掀顶的要塞指挥楼/军械库/熔炉车间/地热机房与观测站、两座瞭望塔、两只殉爆油料罐，中央环形掩体连通两阵营营地，十处停机坪部署三主战坦克/两步战/自行高炮/火箭炮/武装直升机与舰载战机（编成独此一张）。', sky: 0x5a2f28, fog: 0x6e3a2e, gnd: 0x3f3634, armor: true },
  { id: 'armorspace', name: '航天发射场·装甲战场', size: 200, sub: '200 × 200 · 装甲大战场 · 火箭发射塔与总装厂房', kind: 'harbor',
    desc: '200×200 米海滨航天发射场：中央矗立巨型运载火箭与发射塔架、避雷塔与双轨运输道，四座可被炮火掀顶的垂直总装厂房/发射控制中心/航天员训练楼/卫星测试车间、两座推进剂液氢液氧储罐殉爆点与测控雷达站；导流槽与发射坪贯穿中央广场，十处停机坪部署双舰载战机/双武装直升机/主战坦克/步战车/自行高炮/突击车/火箭炮（编成独此一张）；中央运载火箭每 150 秒自动点火升空，占领中央发射坪 6 秒可提前触发发射（纯演出不影响装甲对战）。', sky: 0x7fa9cc, fog: 0xa6c3da, gnd: 0x8a938f, armor: true },
  /* ---------- 第 98 批：5 张新常规地图（合理建筑 / 不同主题与布局） ---------- */
  { id: 'hospital', name: '晨曦医院', size: 88, sub: '88 × 88 · 门诊楼与急诊连廊', kind: 'urban',
    desc: '城市中心医院：门诊大楼、急诊中心、住院部与药房围合出中央广场，连廊与直升机坪提供高低视野，白墙红十字与玻璃雨棚构成开阔中近距离战场。', sky: 0x9fc3de, fog: 0xb6d0e5, gnd: 0x9aa3a8 },
  { id: 'museum', name: '星辉博物馆', size: 86, sub: '86 × 86 · 中央大厅与东西翼', kind: 'urban', overcast: true,
    desc: '新古典博物馆：宏大的中央主馆与东西两翼、文物库房、柱廊和中央喷泉广场，展厅门洞与柱廊掩体交错，适合绕后与中距离架枪。', sky: 0xa6adba, fog: 0xb4bbc6, gnd: 0x9a9588 },
  { id: 'railway', name: '银轨枢纽站', size: 94, sub: '94 × 94 · 站房月台与停靠列车', kind: 'train',
    desc: '大型铁路客运枢纽：中央候车大厅、东西月台雨棚、两列停靠通勤列车、跨线天桥与调度楼组成纵深战场，月台与站房之间视野开阔。', sky: 0x95b5cc, fog: 0xaac4d6, gnd: 0x7e868c },
  { id: 'shipyard', name: '潮汐船厂', size: 92, sub: '92 × 92 · 船坞龙门吊与车间', kind: 'harbor', overcast: true,
    desc: '海港造船厂：干船坞内半成品船体、两座龙门吊、焊接车间、仓库与调度楼沿码头排布，钢梁与船壳构成密集掩体和绕行通道。', sky: 0x829aab, fog: 0x94a8b6, gnd: 0x667075 },
  { id: 'farmland', name: '金穗农庄', size: 90, sub: '90 × 90 · 谷仓筒仓与农舍', kind: 'desert',
    desc: '开阔乡间农庄：红顶大谷仓、高耸筒仓、主农舍、玻璃温室、风车与草垛果园点缀，建筑间距大、远距离枪线与近战谷仓交织。', sky: 0xe3c891, fog: 0xe6d1a8, gnd: 0xc2aa70 },
  /* ---------- 第 98 批：2 张新大战场地图（合理建筑，支持 1.45 倍大战场缩放） ---------- */
  { id: 'resort', name: '碧湾度假村', size: 92, sub: '92 × 92 · 滨海酒店与泳池别墅', kind: 'island',
    desc: '滨海度假酒店：高层主楼、泳池、海滨餐厅、独栋别墅与观海栈桥错落分布，椰林与廊架掩体交替，适合三方大战场抢点推进。', sky: 0x8fc5e8, fog: 0xaad3eb, gnd: 0xdcce9e },
  { id: 'stadium', name: '星耀体育城', size: 96, sub: '96 × 96 · 主体育场与训练馆', kind: 'urban',
    desc: '现代体育中心：可容纳万人的主体育场看台与球场、游泳馆、热身训练馆、餐饮商业楼与东侧广场，环形看台提供立体绕后路线。', sky: 0x9ac0dd, fog: 0xb2cee2, gnd: 0x8a9297 },
  /* ---------- 第 98 批：2 张新装甲大战场地图（新增航母/舰载战机与八轮步战车/自行高炮） ---------- */
  { id: 'armorvalley', name: '云岭水电坝·装甲战场', size: 200, sub: '200 × 200 · 装甲大战场 · 大坝与水电厂房', kind: 'jungle', overcast: true,
    desc: '200×200 米山谷水电站：横贯北侧的水电大坝与泄洪道、可破坏的调度楼/机修车间/变电站/物资库、四座瞭望塔与两只油罐；中央广场与环坝道路贯通两阵营营地，十处停机坪部署主战坦克、八轮步战车、自行高炮、武装直升机与舰载战机。', sky: 0x7f9d88, fog: 0x93ad98, gnd: 0x5f6f54, armor: true },
  { id: 'armornaval', name: '蓝鲸军港·装甲战场', size: 200, sub: '200 × 200 · 装甲大战场 · 航母与军港码头', kind: 'harbor',
    desc: '200×200 米海军军港：北侧停泊可近观并登机的航空母舰（飞行甲板停放舰载战机，机库通道可步行进入），港区有可破坏的机库/仓库/调度楼、塔台、油罐与防爆墙；十处停机坪含航母甲板舰载战机，两阵营围绕码头与中央广场展开立体装甲战。', sky: 0x7d98b0, fog: 0x91a9bd, gnd: 0x65717a, armor: true },
  /* ---------- 第 141 批：2 张新常规地图（标准/排位地图池） ---------- */
  { id: 'skycarrier', name: '天空母舰', size: 88, sub: '88 × 88 · 云海航母甲板与舰桥', kind: 'urban',
    desc: '悬浮在云海之上的空中航母：纵贯全舰的飞行跑道与黄色导流线、东侧高耸舰桥与两条连接天桥、西侧机库、四处停机坪停放舰载机与直升机；甲板沙袋与弹药箱掩体散布，适合中远距离对枪与绕舰突袭。', sky: 0x8fc4ec, fog: 0xb9d7ef, gnd: 0x4e5861 },
  { id: 'amusepark', name: '星环游乐园', size: 92, sub: '92 × 92 · 摩天轮与过山车乐园', kind: 'island',
    desc: '灯火绚丽的主题游乐园：北侧巨型摩天轮「星环之眼」、西侧起伏环形过山车、东南旋转木马、东北鬼屋与西南碰碰车场，南入口立着发光的星环门；中央广场星环地标与小吃摊、气球架穿插掩体，立体绕行路线丰富。', sky: 0x8ec2e8, fog: 0xaed3ea, gnd: 0x9a8f80 },
  /* ---------- 第 145 批：2 张新大战场地图（专属主题布局，大战场 1.45 倍超宽版自动缩放） ---------- */
  { id: 'stormbridge', name: '跨海大桥·风暴湾', size: 100, sub: '100 × 100 · 跨海大桥与人工岛港区', kind: 'harbor', overcast: true, noDistrict: true,
    desc: '风暴笼罩的跨海大桥：横贯东西的双塔斜拉桥连接两端港区，中央人工岛设调度塔与补给站，桥面护栏与沙袋掩体提供中远距离对枪；风暴湾海面停泊货轮与吊机，桥塔、港区仓库与人工岛组成多路进攻路线，大战场加宽后桥面与人工岛同步放大。', sky: 0x7d93a6, fog: 0x94a8b8, gnd: 0x506a78 },
  { id: 'icecamp', name: '极地破冰科考站', size: 96, sub: '96 × 96 · 穹顶科考站与破冰船冻港', kind: 'snow', overcast: true, noDistrict: true,
    desc: '极地冰原科考站：北侧玻璃穹顶主站与东西实验楼组成核心区，东侧冻港停泊红色破冰船与栈桥，西南油罐区、雪地冰裂带与冰墙掩体交错；站区道路开阔、建筑门窗可架枪，适合中远距离控制与侧翼绕后。', sky: 0xa9bccd, fog: 0xc0cfdb, gnd: 0xc9dbe6 },
  /* ---------- 第 192 批：核弹小镇（黄昏环形死胡同 + 黄/绿双层小楼 + 中央巴士/车辆掩体，72×72 常规/排位地图池） ---------- */
  { id: 'nuketown', name: '核弹小镇', size: 72, sub: '72 × 72 · 环形死胡同与双层民居', kind: 'urban', zoneR: 6.5, noDistrict: true,
    desc: '黄昏下的美式郊区死胡同：南北两栋黄、绿配色的双层小楼隔街相望，二楼阳台可经外侧铁梯登高架枪；中央环岛停着废弃巴士，四周散布皮卡、厢式货车与旧轿车残骸，木栅栏后院、秋千、晾衣绳、靶场假人与辐射警示牌点缀其间，适合中近距离巷战与绕楼突击。', sky: 0xe6a46c, fog: 0xe8b98a, gnd: 0xa8946a },
  /* ---------- 第 159 批：首张多地形试水图（真实起伏山坡 / 贯通河流 / 石桥木桥 / 村镇木屋，92×92 常规/排位池） ---------- */
  { id: 'riverbend', name: '溪谷山镇', size: 92, sub: '92 × 92 · 山坡、石桥、河流与村屋', kind: 'jungle', zoneR: 6.5, noDistrict: true,
    desc: '群山环抱的河谷小镇：一条清溪自北向南蜿蜒穿过镇东，中央五孔石桥与北侧木桥横跨河面；四角起伏山坡可登高望远，西岸与东岸散布石砌村屋与山坡木屋，河滩、草地、岩坡与水面四种地形俱全，适合试水立体走位与远距对枪。', sky: 0x9cc4e4, fog: 0xb8d4e6, gnd: 0x7d945f }

];
const MMAPD = {}; MAPS.forEach(m => MMAPD[m.id] = m);
G.MAPS = MAPS; G.MMAPD = MMAPD;
G.STD_MAPS = MAPS.filter(m => !m.armor);   // 常规模式地图池（不含 200×200 装甲专属图，第 26 批共 6 张装甲图）

/* 第 177 批：所有模式按各自推荐地图池抽取 / 展示（不再从全部地图随机）
   - 每模式推荐 5–13 张，均为均衡适配该玩法的地图；G.STD_MAPS / WAR_MAPS / ARMOR_MAPS 仍保留为全量地图清单
   - 部署页地图条、快速匹配随机、切换模式、排位随机、再来一局、startBattle 校验统一走 G.modeMaps(mode) */
const MODE_MAPS = {
  tdm: ['desert', 'snow', 'harbor', 'jungle', 'school', 'oldtown', 'campus', 'night', 'casino', 'island', 'nuketown', 'skyport', 'riverbend'],
  dom: ['desert', 'harbor', 'school', 'docks', 'oldtown', 'campus', 'railway', 'stadium', 'nuketown'],
  sd: ['desert', 'metro', 'factory', 'school', 'oldtown', 'docks', 'hospital', 'bunker', 'nuketown'],
  koth: ['desert', 'snow', 'factory', 'metro', 'oldtown', 'campus', 'docks', 'casino', 'nuketown'],
  kc: ['desert', 'snow', 'jungle', 'island', 'hospital', 'campus', 'skycarrier', 'nuketown'],
  ffa: ['desert', 'metro', 'harbor', 'night', 'school', 'casino', 'factory', 'nuketown'],
  gg: ['desert', 'metro', 'harbor', 'bunker', 'factory', 'school', 'casino', 'nuketown'],
  sniper: ['desert', 'snow', 'quarry', 'canyon', 'arcticport', 'farmland', 'riverbend', 'skycarrier', 'nuketown'],
  melee: ['desert', 'metro', 'harbor', 'bunker', 'oldtown', 'factory', 'nuketown'],
  pistol: ['desert', 'harbor', 'metro', 'oldtown', 'campus', 'night', 'nuketown'],
  shotgun: ['desert', 'metro', 'harbor', 'bunker', 'factory', 'night', 'oldtown', 'nuketown'],
  roulette: ['desert', 'harbor', 'campus', 'school', 'docks', 'oldtown', 'jungle', 'nuketown'],
  war: ['island', 'ruins', 'ski', 'quarry', 'skyport', 'resort', 'stormbridge', 'icecamp'],
  armor: ['armorfield', 'armorport', 'armorsnow', 'armorairbase', 'armorsolar', 'armorvolcano', 'armornaval', 'armorspace'],
  guard: ['desert', 'snow', 'docks', 'hospital', 'farmland']
};
G.MODE_MAPS = MODE_MAPS;
G.modeMaps = function (modeId) {
  const pool = MODE_MAPS[modeId];
  if (!pool || !pool.length) return [];
  return pool.filter(id => !!MMAPD[id]);
};

/* ------------------------------ 存档 ------------------------------ */
const SAVE_KEY = 'cod_op_save_v1';
function defaultSave() {
  return {
    v: 3, name: '狼牙', totalXP: 0, matches: 0, wins: 0, kills: 0, deaths: 0, headshots: 0,
    bestStreak: 0, bestWinStreak: 0, winStreak: 0, bestWave: 0,
    rp: 0, rankedWins: 0, rankedMatches: 0,
    tokens: 0, boostNext: false, matchesToday: 0,
    /* ---- 第 14 批：CP 点数（初始 1000，用于开箱 / 抽奖）、军需箱、赛季、周榜、抽奖活动 ---- */
    cp: 1000, cpTotal: 1000, boxes: 0, cratesTotal: 0,
    season: null, seasonResetNotice: null,
    weekKey: '', weekKills: 0, board: { week: '', myRank: 0, bestRank: 0, prevRank: 0, noticeWeek: '' },
    draw: { week: '', left: 5, total: 0, log: [], last: null },
    crateLog: [], crateLast: null, crateDaily: { date: '', used: 0 },
    /* 第 65 批：每月签到（month=YYYY-MM，count=本月已签天数，last=最后签到日期，total=累计签到天数，跨月自动重置） */
    sign: { month: '', count: 0, last: '', total: 0, log: [] },
    /* 第 24 批：赛季通行证（1-150 级，100CP 购买，赛季重置）+ 赛季通行证提前解锁的武器 */
    bp: null, bpWeapons: {},
    /* 第 98 批：大厅黑市（每周一轮随机高价商品，不卖 CP / 不重复）+ 新成就未读提示 */
    bm: { week: '', prevWeek: '', offers: [], bought: [], owned: [], weapons: {}, log: [], refreshedAt: 0 }, bmWeapons: {},
    achNew: [], achQueue: [], achSeen: {},
    daily: { date: '', items: [] },
    /* 第 125 批：每周挑战（按自然周刷新，奖励 CP / 军需箱 / 双倍卡）；第 184 批删除旧每日免费领取日期字段 */
    weekly: { week: '', counters: {}, items: [] },
    ach: {},
    stats: {
      weaponKills: {}, modePlays: {}, domCaptures: 0, bombPlants: 0, bombDefuses: 0,
      ggWins: 0, sniperKills: 0, pistolKills: 0, knifeKills: 0, grenadeKills: 0,
      tasksDone: 0, doubleXpMatches: 0, totalScore: 0, assists: 0,
      stanceKills: 0, creditsTotal: 0, warKills: 0,
      shotsFired: 0, shotsHit: 0, timePlayed: 0, kothCaps: 0, confirms: 0, signIns: 0, history: []
    },
    loadout: { primary: 'm4a1', secondary: 'glock', melee: 'knife', lethal: 'frag', tactical: 'flash', perk1: 'ghost', perk2: 'sprint', perk3: 'fast', perk4: 'medic', card: 'nova', optic: 'auto' },
    /* ---- 第 56 批：枪械改装配置（武器 id → 六大槽位配件），独立于背包配装 ---- */
    gunsmith: {},
    /* ---- 第 46 批：三组自定义配装（游戏内按 ~ 循环选择，阵亡后下一次复活生效） ---- */
    loadoutIdx: 0, loadouts: null,
    char: { gender: 'male', outfit: 0 },
    /* ---- 第 16 批：玩家已装备的枪械皮肤（武器 id → 皮肤 id），不填即原厂涂装 ---- */
    skins: {},
    /* ---- 第 33 批：角色 / 枪皮肤解锁记录（其余通过军衔晋升 / 军需箱 / 抽奖 / 赛季通行证 / 隐藏一键解锁开放） ---- */
    unlockedOutfits: [], unlockedSkins: [],
    /* 第 23 批：fpsCap 帧数上限(30/60/90/unlimited) · res 分辨率(auto/low/mid/high/ultra) · windowMode 窗口化(window/fullscreen) */
    settings: { sens: 1.0, quality: 'mid', sfx: true, fov: 76, smart: false, smartADS: false, smartFire: false, autoPath: false, autoBattle: false, autoLoot: false, smartPower: 0.55, invertY: false, music: true, thirdPerson: false, fpsCap: 'unlimited', res: 'auto', windowMode: 'window', autoLandscape: true, scorePop: true, nameCard: true, touchLayout: {}, touchSimple: true, hudAlpha: 1, hudScale: 1, fxEnh: true, powerSave: true, volume: 100, oneTapADS: false }
  };
}
/* 第 68 批：五档可调画质 —— 低 / 均衡 / 高 / 极致 / 电影。档位同时驱动渲染分辨率上限、实时阴影规格、SMAA 后处理（锐化/高光泛光/调色/暗角/胶片颗粒）、耀斑/脏镜强度与夜空星量 */
G.GFX_PRESETS = {
  low: { key: 'low', label: '低', tier: 0, baseDpr: 1.0, shadow: false, shadowSize: 512, shadowRange: 18, sat: 1.0, con: 1.0, bri: 0, temp: 0, vignette: 0, sharpen: 0, bloom: 0, grain: 0, dirt: 0.8, flare: 0.86, stars: 180, desc: '低：渲染上限 1.0× · 关闭阴影 · SMAA 省电模式 · 体积光 / 星空 / 耀斑精简，优先帧率' },
  mid: { key: 'mid', label: '均衡', tier: 1, baseDpr: 1.4, shadow: true, shadowSize: 1024, shadowRange: 26, sat: 1.06, con: 1.04, bri: 0, temp: 0.004, vignette: 0.04, sharpen: 0.08, bloom: 0.06, grain: 0.002, dirt: 1.05, flare: 1.05, stars: 360, desc: '均衡：渲染上限 1.4× · 1024 实时阴影 · SMAA + 轻锐化 / 泛光 / 调色 · 夜图月亮与星空' },
  high: { key: 'high', label: '高', tier: 2, baseDpr: 2.0, shadow: true, shadowSize: 2048, shadowRange: 32, sat: 1.13, con: 1.08, bri: 0.006, temp: 0.008, vignette: 0.14, sharpen: 0.26, bloom: 0.24, grain: 0.004, dirt: 1.22, flare: 1.22, stars: 560, desc: '高：渲染上限 2.0× · 2048 阴影 · SMAA + 锐化 / 高光泛光 / 暗角 · 强化耀斑与大范围星空' },
  ultra: { key: 'ultra', label: '极致', tier: 3, baseDpr: 2.4, shadow: true, shadowSize: 3072, shadowRange: 38, sat: 1.18, con: 1.10, bri: 0.010, temp: 0.010, vignette: 0.22, sharpen: 0.38, bloom: 0.40, grain: 0.008, dirt: 1.38, flare: 1.38, stars: 800, desc: '极致：渲染上限 2.4× · 3072 阴影 · 锐化 + 泛光 + 电影调色 / 暗角 / 颗粒 · 多层耀斑与 800 星夜空' },
  cinematic: { key: 'cinematic', label: '电影', tier: 4, baseDpr: 3.0, shadow: true, shadowSize: 4096, shadowRange: 44, sat: 1.23, con: 1.13, bri: 0.014, temp: 0.012, vignette: 0.30, sharpen: 0.50, bloom: 0.56, grain: 0.020, dirt: 1.56, flare: 1.56, stars: 1100, desc: '电影：渲染上限 3.0× · 4096 阴影 · 全特效拉满：锐化 / 强泛光 / 胶片颗粒 / 电影暗角 · 多层镜头耀斑 / 月晕与 1100 星' }
};
G.GFX_ORDER = ['low', 'mid', 'high', 'ultra', 'cinematic'];

/* 第 70 批：本机性能检测（CPU 核心数 / 内存 / GPU 分级） + 按设备生成默认设置
   - 触屏手机：入门 → 低画质 + 30 帧；均衡 → 均衡画质 + 60 帧；旗舰 → 高画质 + 60 帧；统一省电开启、自动分辨率
   - 桌面端：保持原有默认（均衡画质 + 无限帧 + 自动分辨率） */
G._gpuRawCache = null;
G._devProfile = null;
function _probeGpuRaw() {
  if (G._gpuRawCache != null) return G._gpuRawCache;
  let raw = '';
  try {
    let gl = null, temp = false;
    try { if (G.Game && G.Game.renderer && G.Game.renderer.getContext) gl = G.Game.renderer.getContext(); } catch (e) { gl = null; }
    if (!gl) {
      const cv = document.createElement('canvas');
      gl = cv.getContext('webgl') || cv.getContext('experimental-webgl');
      temp = !!gl;
    }
    if (gl) {
      try {
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        raw = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)) || '';
      } catch (e) { raw = ''; }
      if (temp) { try { const lose = gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext(); } catch (e) { } }
    }
  } catch (e) { raw = ''; }
  G._gpuRawCache = raw;
  return raw;
}
function _gpuShortName(raw) {
  const m = String(raw || '').match(/(adreno[^),;]*|mali-[a-z0-9-]+|immortalis[^),;]*|apple gpu[^),;]*|powervr[^),;]*)/i);
  return m ? m[0].trim().replace(/\s+/g, ' ').slice(0, 22) : 'GPU';
}
function _gpuClassOf(raw) {
  const s = String(raw || '').toLowerCase();
  const name = _gpuShortName(raw);
  if (!s) return { kind: 'mid', name };
  if (/swiftshader|llvmpipe|softpipe|software|basic render/.test(s)) return { kind: 'software', name: '软件渲染' };
  if (/adreno[\s(]*[78]\d\d|adreno[\s(]*66\d|adreno[\s(]*6[89]\d|mali-g(7[1-9]|8\d|9\d)|immortalis|apple gpu|apple m[1-9]|apple a1[5-9]|apple a2\d/.test(s)) return { kind: 'high', name };
  if (/adreno[\s(]*[345]\d\d|mali-(4\d\d|t\d|g3\d|g5[0-2])|powervr\s*(ge\d{3}|sgx)/.test(s)) return { kind: 'low', name };
  return { kind: 'mid', name };
}
G.deviceProfile = function (fresh) {
  if (!fresh && G._devProfile) return G._devProfile;
  let touch = false;
  try { touch = (('ontouchstart' in window) || (navigator.maxTouchPoints || 0) > 0) && !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches); } catch (e) { touch = false; }
  const cores = Math.max(1, parseInt(navigator.hardwareConcurrency, 10) || 4);
  const memRaw = parseFloat(navigator.deviceMemory);
  const mem = (isFinite(memRaw) && memRaw > 0) ? memRaw : 0;
  const raw = _probeGpuRaw();
  const gc = _gpuClassOf(raw);
  let tier = 'desktop', quality = 'mid', fpsCap = 'unlimited', res = 'auto', powerSave = true;
  if (touch) {
    const weak = cores <= 4 || (mem > 0 && mem <= 3) || gc.kind === 'low';
    const strong = !weak && ((gc.kind === 'high' && cores >= 6 && (mem === 0 || mem >= 6)) || (cores >= 8 && mem >= 8 && gc.kind !== 'low'));
    if (weak) { tier = 'weak'; quality = 'low'; fpsCap = '30'; }
    else if (strong) { tier = 'high'; quality = 'high'; fpsCap = '60'; }
    else { tier = 'mid'; quality = 'mid'; fpsCap = '60'; }
    res = 'auto'; powerSave = true;
  }
  let dpr = 1; try { dpr = Math.round((window.devicePixelRatio || 1) * 100) / 100; } catch (e) { dpr = 1; }
  const qp = (G.GFX_PRESETS && G.GFX_PRESETS[quality]) || { label: quality };
  const tierLabel = !touch ? '桌面端' : (tier === 'high' ? '高性能' : (tier === 'weak' ? '入门省电' : '均衡性能'));
  const gpuLabel = gc.kind === 'software' ? '软件渲染' : (gc.kind === 'high' ? '高性能 GPU' : (gc.kind === 'low' ? '入门 GPU' : (gc.name !== 'GPU' ? gc.name : 'GPU')));
  const specText = cores + ' 核' + (mem ? ' · ' + mem + 'GB' : ' · 内存未知') + ' · ' + gpuLabel;
  const recText = (qp.label || quality) + '画质 · ' + (fpsCap === 'unlimited' ? '无限帧' : fpsCap + ' 帧') + ' · 自动分辨率' + (touch ? ' · 省电开启' : '');
  const out = { touch, cores, mem, dpr, gpuRaw: raw, gpuKind: gc.kind, gpuName: gc.name, tier, tierLabel, quality, fpsCap, res, powerSave, specText, recText };
  G._devProfile = out;
  return out;
};
/* 按设备生成的「默认设置」：桌面端 = 原默认；手机端 = 本机性能推荐档 + 省电开启（辅助开关仍默认全关） */
G.defaultSettings = function (prof) {
  prof = prof || G.deviceProfile();
  const s = defaultSave().settings;
  if (prof && prof.touch) {
    s.quality = prof.quality || 'mid';
    s.fpsCap = prof.fpsCap || '60';
    s.res = prof.res || 'auto';
    s.powerSave = prof.powerSave !== false;
  }
  return s;
};

/* ============================ 第 133 批：键位自定义（PC 键位重绑） ============================ */
G.KEY_ACTIONS = [
  { id: 'forward', name: '前进', code: 'KeyW' },
  { id: 'back', name: '后退', code: 'KeyS' },
  { id: 'left', name: '左移', code: 'KeyA' },
  { id: 'right', name: '右移', code: 'KeyD' },
  { id: 'jump', name: '跳跃', code: 'Space' },
  { id: 'crouch', name: '蹲下', code: 'KeyC' },
  { id: 'prone', name: '趴下', code: 'KeyZ' },
  { id: 'sprint', name: '冲刺 / 战术冲刺', code: 'ShiftLeft' },
  { id: 'reload', name: '换弹', code: 'KeyR' },
  { id: 'w1', name: '主武器', code: 'Digit1' },
  { id: 'w2', name: '副武器', code: 'Digit2' },
  { id: 'w3', name: '近战', code: 'Digit3' },
  { id: 'med', name: '打针回血', code: 'Digit4' },
  { id: 'lethal', name: '致命投掷物', code: 'KeyG' },
  { id: 'tactical', name: '战术装备', code: 'KeyQ' },
  { id: 'skill', name: '连杀奖励（部署）', code: 'KeyE' },
  { id: 'scan', name: '脉冲扫描', code: 'KeyX' },
  { id: 'streak1', name: '连杀栏 1', code: 'F1' },
  { id: 'streak2', name: '连杀栏 2', code: 'F2' },
  { id: 'streak3', name: '连杀栏 3', code: 'F3' },
  { id: 'interact', name: '拾取 / 上下车', code: 'KeyF' },
  { id: 'view', name: '切换视角', code: 'KeyV' },
  { id: 'chatTeam', name: '队伍聊天', code: 'KeyJ' },
  { id: 'chatAll', name: '全部聊天', code: 'KeyK' },
  { id: 'loadout', name: '配装组选择', code: 'Backquote' }
];
G.DEFAULT_KEYS = {}; G.KEY_ACTIONS.forEach(a => { G.DEFAULT_KEYS[a.id] = a.code; });
G.keyLabel = function (code) {
  if (!code) return '未绑定';
  const map = { Space: '空格', ShiftLeft: '左Shift', ControlLeft: '左Ctrl', AltLeft: '左Alt', MetaLeft: 'Win', Backquote: '~', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Tab: 'Tab', Enter: '回车', Backspace: '退格', CapsLock: 'Caps' };
  if (map[code]) return map[code];
  if (/^Key[A-Z]$/.test(code)) return code.slice(3);
  if (/^Digit\d$/.test(code)) return code.slice(5);
  if (/^Numpad\d$/.test(code)) return '小键盘' + code.slice(6);
  return code.replace(/^F(\d+)$/, 'F$1');
};
G.keybindOf = function (action) {
  const kb = (G.S && G.S.settings && G.S.settings.keybinds) || {};
  return kb[action] || G.DEFAULT_KEYS[action] || '';
};
G.setKeybind = function (action, code) {
  if (!action || !code || !G.DEFAULT_KEYS[action]) return false;
  if (!G.S.settings.keybinds || typeof G.S.settings.keybinds !== 'object') G.S.settings.keybinds = {};
  const kb = G.S.settings.keybinds, old = G.keybindOf(action);
  // 与其它动作冲突时交换键位，避免两个动作共用一个键
  for (const a of G.KEY_ACTIONS) {
    if (a.id === action) continue;
    if (G.keybindOf(a.id) === code) { if (code !== old) kb[a.id] = old; else delete kb[a.id]; }
  }
  if (code === G.DEFAULT_KEYS[action]) delete kb[action]; else kb[action] = code;
  // 清理与默认值相同的冗余记录
  for (const a of G.KEY_ACTIONS) if (kb[a.id] && kb[a.id] === G.DEFAULT_KEYS[a.id]) delete kb[a.id];
  G.persist();
  return true;
};
G.resetKeybinds = function () {
  if (G.S && G.S.settings) { G.S.settings.keybinds = {}; G.persist(); }
};
G.keyCanon = function (code) {
  if (!code) return code;
  const kb = (G.S && G.S.settings && G.S.settings.keybinds) || {};
  for (const a in kb) { if (kb[a] === code && G.DEFAULT_KEYS[a]) return G.DEFAULT_KEYS[a]; }
  // 第 133 批：某动作改绑后，它的默认旧键不再生效（返回空串让输入层忽略），避免一个动作占两个键
  for (const a of G.KEY_ACTIONS) {
    if (G.DEFAULT_KEYS[a.id] === code) { if (G.keybindOf(a.id) !== code) return ''; }
  }
  return code;
};
let _historyPruned = false;   // 第 11 批：旧存档里若带战术回放帧，读取时自动剥离并立刻回写释放空间
/* 第 46 批：三组自定义配装规范化（旧存档迁移：原配装 → 配装一；配装二/三提供不同流派默认模板，均可自由编辑）
   统一维护 S.loadouts[3] / S.loadoutIdx / S.loadout（S.loadout 始终是 S.loadouts[S.loadoutIdx] 的同一引用） */
function normalizeLoadouts(s) {
  if (!s || typeof s !== 'object') return s;
      const _normLo = (lo, fb) => {
        const src = (lo && typeof lo === 'object') ? lo : {};
        const out = {};
        const _srcPrimaryRocket = !!(WMAP[src.primary] && WMAP[src.primary].cls === '火箭筒');
        out.primary = (WMAP[src.primary] && WMAP[src.primary].cls !== '火箭筒' && !WMAP[src.primary].melee) ? src.primary : fb.primary;
        out.rocket = (fb.rocket && ((WMAP[src.rocket] && WMAP[src.rocket].cls === '火箭筒') ? src.rocket : (_srcPrimaryRocket ? src.primary : fb.rocket))) || '';
        if (out.rocket && (!WMAP[out.rocket] || WMAP[out.rocket].cls !== '火箭筒')) out.rocket = fb.rocket || '';
        out.secondary = (WMAP[src.secondary] && WMAP[src.secondary].cls === '手枪') ? src.secondary : fb.secondary;
        out.melee = (WMAP[src.melee] && WMAP[src.melee].melee) ? src.melee : fb.melee;
        out.lethal = LETHALS.some(l => l.id === src.lethal) ? src.lethal : fb.lethal;
        out.tactical = TACTICALS.some(l => l.id === src.tactical) ? src.tactical : fb.tactical;
        out.optic = (!src.optic || src.optic === 'auto' || OPTICS[src.optic]) ? (src.optic || 'auto') : fb.optic;
        out.card = CARDS.some(c => c.id === src.card) ? src.card : fb.card;
        ['perk1', 'perk2', 'perk3', 'perk4'].forEach(k => { out[k] = PERKS.some(p => p.id === src[k]) ? src[k] : fb[k]; });
        // 第 155 批：连杀技能按类别保存，每类只能选 1 种（旧存档同类的多个技能自动归并为默认一种）
        out.streaks = G.sanitizeStreaks(Array.isArray(src.streaks) ? src.streaks : null);
        out.name = typeof src.name === 'string' && src.name.trim() ? src.name.slice(0, 8) : fb.name;
        return out;
      };
      const _baseLo = { primary: 'm4a1', secondary: 'glock', melee: 'knife', rocket: '', lethal: 'frag', tactical: 'flash', perk1: 'ghost', perk2: 'sprint', perk3: 'fast', perk4: 'medic', card: 'nova', optic: 'auto', name: '突击组' };
      const _lo1 = Object.assign({}, _baseLo, s.loadout || {});
      // 第 62 批：旧存档若引用了被去重删除的武器，先修正回退基准，避免 fallback 仍落回无效 id
      if (!WMAP[_lo1.primary] || WMAP[_lo1.primary].melee) _lo1.primary = _baseLo.primary;
      if (!WMAP[_lo1.secondary] || WMAP[_lo1.secondary].cls !== '手枪') _lo1.secondary = _baseLo.secondary;
      if (!WMAP[_lo1.melee] || !WMAP[_lo1.melee].melee) _lo1.melee = _baseLo.melee;
      // 第 113 批：爆破组 1 号键主武器（冲锋枪/霰弹枪）与 5 号键独立火箭筒槽同时装备
      const _lo2 = Object.assign({}, _baseLo, { name: '爆破组', primary: 'w31_smg01', rocket: 'panzerfaust', lethal: 'semtex', tactical: 'smoke', perk1: 'tough', perk2: 'blast', perk3: 'deadeye', perk4: 'marksman', optic: 'reddot' });
      const _lo3 = Object.assign({}, _baseLo, { name: '狙击组', lethal: 'thermite', tactical: 'sonar', perk1: 'scout', perk2: 'runner', perk3: 'vulture', perk4: 'medic', optic: 'holo' });
      // 第 78 批：新增第四组「火力组」—— 轻机枪（解锁等级 1 的 MG3 风暴）+ 高爆手雷 + 弹匣/抗伤类被动，主打持续压制
      const _lo4 = Object.assign({}, _baseLo, { name: '火力组', primary: 'w31_lmg02', secondary: 'deagle', lethal: 'he', tactical: 'flash', perk1: 'armorer', perk2: 'tough', perk3: 'deadeye', perk4: 'supply', optic: 'reddot' });
      const _fbOf = i => (i === 0 ? _lo1 : (i === 1 ? _lo2 : (i === 2 ? _lo3 : _lo4)));
      let arr = Array.isArray(s.loadouts) ? s.loadouts.slice(0, 4) : [];
      if (!arr.length) arr = [_lo1, _lo2, _lo3, _lo4];
      while (arr.length < 4) arr.push(_fbOf(arr.length));
      s.loadouts = arr.map((lo, i) => _normLo(lo, _fbOf(i)));
      if (!s.loadouts[0].name) s.loadouts[0].name = '突击组';
      if (!s.loadouts[1].name) s.loadouts[1].name = '爆破组';
      if (!s.loadouts[2].name || s.loadouts[2].name === '侦察组') s.loadouts[2].name = '狙击组';
      if (!s.loadouts[3].name) s.loadouts[3].name = '火力组';
      s.loadoutIdx = Math.max(0, Math.min(3, parseInt(s.loadoutIdx, 10) || 0));
      s.loadout = s.loadouts[s.loadoutIdx];
      G.normLoadout = _normLo;
  return s;
}
G.normalizeLoadouts = normalizeLoadouts;
/* 第 155 批：玩家当前配装组已选连杀技能列表（每类恰好 1 种，共 8 类 / 8 种） */
G.equippedStreaks = function (s) {
  const S = s || (typeof G !== 'undefined' ? G.S : null);
  const lo = S && S.loadout;
  return G.sanitizeStreaks(lo && Array.isArray(lo.streaks) ? lo.streaks : null);
};
G.streakSelected = function (id, s) { return G.equippedStreaks(s).indexOf(id) >= 0; };

/* ============ 第 89 批：存档版本迁移框架 ============
 * 约定：每次新增/重命名存档字段时递增 G.SAVE_VERSION，并在 SAVE_MIGRATIONS 里补一步幂等迁移；
 * 旧版本（v1/v2/v3...）在 loadSave / 云存档合并 / 应用存档时统一顺序执行迁移。
 * 测试：t140_batch89.mjs 使用旧档 fixtures 验证 v1/v2 → v3 后的字段完整性。
 */
G.SAVE_VERSION = 3;
const SAVE_MIGRATIONS = {
  1: s => {
    // v1 → v2：战斗辅助默认关闭；被动扩展到 4 槽
    if (s.settings) ['smart', 'smartADS', 'smartFire', 'autoPath', 'autoBattle', 'autoLoot'].forEach(k => { s.settings[k] = false; });
  },
  2: s => {
    // v2 → v3：第 93 批取消「未知信号」隐藏奖励，清理旧版遗留字段（幂等）
    delete s.hiddenFound; delete s.hiddenLog;
  }
};
function migrateSave(s) {
  if (!s || typeof s !== 'object' || Array.isArray(s)) return s;
  let v = parseInt(s.v, 10); if (!isFinite(v) || v < 1) v = 1;
  let guard = 0;
  while (v < G.SAVE_VERSION && guard++ < 32) {
    const fn = SAVE_MIGRATIONS[v];
    if (typeof fn === 'function') { try { fn(s); } catch (e) { } }
    v++; s.v = v;
  }
  // 即使版本号已是最新，也清理旧版隐藏奖励遗留字段（第 93 批取消该奖励）与原每日免费领取日期（第 184 批删除该入口）
  delete s.hiddenFound; delete s.hiddenLog; delete s.freeCrateDate;
  return s;
}
G.migrateSave = migrateSave; G.SAVE_MIGRATIONS = SAVE_MIGRATIONS;

function loadSave() {
  let s = null;
  try { const raw = localStorage.getItem(SAVE_KEY); if (raw) s = JSON.parse(raw); } catch (e) { s = null; }
  const d = defaultSave();
  if (!s || typeof s !== 'object') s = d;
  // 深合并，容错旧档
  for (const k in d) {
    if (s[k] === undefined) s[k] = d[k];
    else if (d[k] && typeof d[k] === 'object' && !Array.isArray(d[k]) && typeof s[k] === 'object' && s[k] !== null) {
      for (const k2 in d[k]) if (s[k][k2] === undefined) s[k][k2] = d[k][k2];
    }
  }
  // 第 93 批：取消隐藏发现后清理旧存档遗留字段与失效隐藏名片引用
  delete s.hiddenFound; delete s.hiddenLog;
  if (Array.isArray(s.unlockedCards)) s.unlockedCards = s.unlockedCards.filter(id => CARDS.some(c => c.id === id));
  if (s.loadout && !CARDS.some(c => c.id === s.loadout.card)) s.loadout.card = CARDS[0].id;
  // 第 60 批：击杀分数跳动提示默认开启；触屏按键自定义布局（缺省空对象）
  if (!s.settings) s.settings = {};
  if (typeof s.settings.scorePop !== 'boolean') s.settings.scorePop = true;
  if (typeof s.settings.nameCard !== 'boolean') s.settings.nameCard = true;
  if (typeof s.settings.powerSave !== 'boolean') s.settings.powerSave = true;   // 第 69 批：手机省电模式默认开启（仅触屏设备生效）
  // 第 79 批：音量大小（0–100，旧存档缺省 100；非法值钳制）
  if (typeof s.settings.volume !== 'number' || !isFinite(s.settings.volume)) s.settings.volume = 100;
  s.settings.volume = Math.max(0, Math.min(100, Math.round(s.settings.volume)));
  if (!s.settings.touchLayout || typeof s.settings.touchLayout !== 'object' || Array.isArray(s.settings.touchLayout)) s.settings.touchLayout = {};
  // 第 68 批：画质档位只接受 5 档预设（旧存档 / 异常值回落到均衡档）
  if (!s.settings.quality || (G.GFX_PRESETS && !G.GFX_PRESETS[s.settings.quality])) s.settings.quality = 'mid';
  // 第 178 批：成就提示去重 —— 记录已展示/已确认的成就通知；旧档中已完成的历史提示队列直接清理，避免反复弹窗
  if (!s.achSeen || typeof s.achSeen !== 'object' || Array.isArray(s.achSeen)) s.achSeen = {};
  if (!s.ach || typeof s.ach !== 'object' || Array.isArray(s.ach)) s.ach = {};
  if (Array.isArray(s.achNew)) s.achNew = s.achNew.filter(id => !s.achSeen[id]);
  if (Array.isArray(s.achQueue)) s.achQueue = s.achQueue.filter(id => !!s.ach[id] && !s.achSeen[id]);
  // 第 56 批：枪械改装存档（武器 id → 槽位配置），剔除失效条目并规范化
  if (!s.gunsmith || typeof s.gunsmith !== 'object' || Array.isArray(s.gunsmith)) s.gunsmith = {};
  for (const wk in s.gunsmith) {
    if (!WMAP[wk] || WMAP[wk].melee) { delete s.gunsmith[wk]; continue; }
    const _gc = G.normGunsmith(s.gunsmith[wk]);
    if (!OPTICS[_gc.optic]) _gc.optic = (WMAP[wk].zoom > 2 ? 'sniper' : 'iron');
    s.gunsmith[wk] = _gc;
  }
  // 第 16 批：枪械皮肤存档（武器 id → 皮肤 id），剔除失效条目
  if (!s.skins || typeof s.skins !== 'object') s.skins = {};
  for (const wk in s.skins) { if (!WMAP[wk] || !GUN_SKIN_MAP[s.skins[wk]]) delete s.skins[wk]; }
  // 第 33 批：角色 / 枪皮肤解锁记录（兼容旧存档：保留旧存档当前已选角色与已装皮肤，避免玩家既有外观突然丢失）
  if (typeof normalizeUnlockSave === 'function') normalizeUnlockSave(s);
  // 第 89 批：统一迁移入口（v1→v2 关闭辅助、v2→v3 规范化隐藏奖励字段；后续版本在此追加迁移）
  migrateSave(s);
  if (s.loadout) {
    if (!PERKS.some(p => p.id === s.loadout.perk1)) s.loadout.perk1 = 'ghost';
    if (!PERKS.some(p => p.id === s.loadout.perk2)) s.loadout.perk2 = 'sprint';
    if (!PERKS.some(p => p.id === s.loadout.perk3)) s.loadout.perk3 = 'fast';
    if (!PERKS.some(p => p.id === s.loadout.perk4)) s.loadout.perk4 = 'medic';
  }
  normalizeLoadouts(s);   // 第 46 批：三组自定义配装规范化 + 旧存档迁移
  if (s.stats) {
    ['shotsFired', 'shotsHit', 'timePlayed', 'kothCaps', 'confirms'].forEach(k => { if (s.stats[k] == null) s.stats[k] = 0; });
    if (!Array.isArray(s.stats.history)) s.stats.history = [];   // 第 10 批：对战记录 + 回放
    // 第 11 批：回放帧只放内存（本次会话有效），不再写入存档；旧版本存档携带的帧/事件/碰撞体/名单在此剥离
    const _h = s.stats.history;
    const _clean = [];
    for (const rc of _h) {
      if (!rc || typeof rc !== 'object') continue;
      if (rc.frames || rc.events || rc.cols || rc.spots || rc.roster) {
        delete rc.frames; delete rc.events; delete rc.cols; delete rc.spots; delete rc.roster;
        _historyPruned = true;
      }
      _clean.push(rc);
    }
    if (_clean.length !== _h.length) _historyPruned = true;
    s.stats.history = _clean.slice(0, 8);
    if (_h.length > 8) _historyPruned = true;
  }
  // 第 14 批：旧存档迁移 —— CP 初始补足 1000 / 赛季与周榜初始化 / 跨赛季按最高段位软重置
  if (typeof s.cp !== 'number' || !isFinite(s.cp)) s.cp = 1000;
  if ('credits' in s) delete s.credits;   // 第 112 批：删除强化晶体道具（旧档清理）
  if ('freeCrateDate' in s) delete s.freeCrateDate;   // 第 184 批：删除每日免费领取入口（旧档清理）
  // 第 114 批：删除随机强化养成 —— 旧档等级按每级 80 CP 一次性折算后删除，并清洗日志中的旧强化文案
  if (s.meta && typeof s.meta === 'object') {
    let _mlv = 0; for (const _k in s.meta) _mlv += Math.max(0, Math.floor(Number(s.meta[_k]) || 0));
    if (_mlv > 0) { const _mcp = _mlv * 80; s.cp = (Number(s.cp) || 0) + _mcp; s.cpTotal = (Number(s.cpTotal) || 0) + _mcp; }
  }
  if ('meta' in s) delete s.meta;
  const _metaBad = (o) => { try { const t = typeof o === 'string' ? o : JSON.stringify(o || ''); return /强化养成|引擎调校|局外养成|强化已全部满级|强化芯片|强化模组|超频核心|强化大师|强化先锋/.test(t); } catch (e) { return false; } };
  if (Array.isArray(s.crateLog)) {
    s.crateLog = s.crateLog.map(rec => { if (!rec || typeof rec !== 'object') return null; if (Array.isArray(rec.items)) { rec.items = rec.items.filter(it => !_metaBad(it)); if (!rec.items.length) return null; } return rec; }).filter(Boolean).slice(0, 12);
  }
  if (s.crateLast && typeof s.crateLast === 'object') { if (Array.isArray(s.crateLast.items)) s.crateLast.items = s.crateLast.items.filter(it => !_metaBad(it)); if (!s.crateLast.items || !s.crateLast.items.length) s.crateLast = null; }
  if (s.draw) { if (s.draw.last && _metaBad(s.draw.last)) s.draw.last = null; if (Array.isArray(s.draw.log)) s.draw.log = s.draw.log.filter(x => !_metaBad(x)); }
  if (s.sign && Array.isArray(s.sign.log)) s.sign.log = s.sign.log.filter(x => !_metaBad(x));
  if (s.daily && Array.isArray(s.daily.items)) s.daily.items = s.daily.items.filter(x => !_metaBad(x));
  if (typeof s.cpTotal !== 'number') s.cpTotal = s.cp;
  if (typeof s.boxes !== 'number') s.boxes = 0;
  if (typeof s.weekKills !== 'number') s.weekKills = 0;
  try { seasonInit(s); syncWeek(s); if (G.bpEnsure) G.bpEnsure(s); } catch (e) { }
  return s;
}
/* 第 11 批：存档写入空间保护 —— 回放不再写入存档；若本地存储仍不足，先剥离旧回放残留字段，再逐条裁剪最旧对战记录 */
function persist() {
  const s = G.S;
  for (let tries = 0; tries < 10; tries++) {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); if (G.Acc && G.Acc.onSave) { try { G.Acc.onSave(); } catch (e2) { } } return; } catch (e) {
      const h = s && s.stats && s.stats.history;
      if (!Array.isArray(h) || !h.length) return;
      let trimmed = false;
      for (let i = h.length - 1; i >= 0; i--) {
        const rec = h[i];
        if (rec && (rec.frames || rec.events || rec.cols || rec.spots || rec.roster)) {
          delete rec.frames; delete rec.events; delete rec.cols; delete rec.spots; delete rec.roster;
          trimmed = true; break;
        }
      }
      if (!trimmed) { h.pop(); trimmed = true; }
      if (!trimmed) return;
    }
  }
}
G.scrubMetaLogs = function (s) {
  if (!s || typeof s !== 'object') return s;
  const bad = (o) => { try { const t = typeof o === 'string' ? o : JSON.stringify(o || ''); return /强化养成|引擎调校|局外养成|强化已全部满级|强化芯片|强化模组|超频核心|强化大师|强化先锋/.test(t); } catch (e) { return false; } };
  if (Array.isArray(s.crateLog)) s.crateLog = s.crateLog.map(rec => { if (!rec || typeof rec !== 'object') return null; if (Array.isArray(rec.items)) { rec.items = rec.items.filter(it => !bad(it)); if (!rec.items.length) return null; } return rec; }).filter(Boolean).slice(0, 12);
  if (s.crateLast && typeof s.crateLast === 'object') { if (Array.isArray(s.crateLast.items)) s.crateLast.items = s.crateLast.items.filter(it => !bad(it)); if (!s.crateLast.items || !s.crateLast.items.length) s.crateLast = null; }
  if (s.draw) { if (s.draw.last && bad(s.draw.last)) s.draw.last = null; if (Array.isArray(s.draw.log)) s.draw.log = s.draw.log.filter(x => !bad(x)); }
  if (s.sign && Array.isArray(s.sign.log)) s.sign.log = s.sign.log.filter(x => !bad(x));
  if (s.daily && Array.isArray(s.daily.items)) s.daily.items = s.daily.items.filter(x => !bad(x));
  delete s.meta; delete s.credits;
  return s;
};
G.defaultSave = defaultSave; G.persist = persist;
G.S = loadSave();
G.save = persist;
/* 第 46 批：切换当前配装组（大厅背包编辑 / 游戏内复活生效时调用），返回该组对象 */
G.selectLoadout = function (idx) {
  const S = G.S; if (!S || !Array.isArray(S.loadouts) || !S.loadouts.length) return S && S.loadout;
  idx = Math.max(0, Math.min(S.loadouts.length - 1, parseInt(idx, 10) || 0));
  S.loadoutIdx = idx; S.loadout = S.loadouts[idx];
  try { persist(); } catch (e) {}
  return S.loadout;
};
if (_historyPruned) persist();   // 旧档瘦身成功后立刻回写，释放 localStorage 空间
/* 第 11 批：战术回放仅保存在本次游戏会话的内存里（最多 8 场，不写存档、不占 localStorage） */
G.replayStore = new Map();
G.rememberReplay = function (rec) {
  if (!rec || !rec.id) return;
  G.replayStore.set(rec.id, rec);
  while (G.replayStore.size > 8) { const k = G.replayStore.keys().next().value; G.replayStore.delete(k); }
};
G.getReplay = function (id) { return G.replayStore.get(id) || null; };
function syncRank() { const r = rankFromXP(G.S.totalXP); G.S.rank = r.rank; return r; }
G.rankInfo = () => rankFromXP(G.S.totalXP);

function grantXP(n) {
  n = Math.max(0, Math.round(n));
  const before = rankFromXP(G.S.totalXP).rank;
  G.S.totalXP += n;
  const after = rankFromXP(G.S.totalXP).rank;
  const ups = after - before;
  if (ups > 0) {
    G.S.tokens += ups; // 升级奖励双倍经验卡
    if (G.onRankUp) G.onRankUp(after, ups);
  }
  G.S.rank = after;
  return { gained: n, ups, after };
}
G.grantXP = grantXP;

/* ============================================================
 * 第 14 批：CP 点数 / 军需箱 / 每周抽奖活动 / 每周 100 人机排行榜
 * ============================================================ */
const CP_CRATE_COST = 100, DRAW_MAX = 5, DRAW_COST = 100;
/* 第 193 批：军需箱每日开启次数上限（库存军需箱与 CP 开启共用，每日 0 点重置），防止无限开箱 */
const CRATE_DAILY_MAX = 10;
/* 第 91 批：经济上限 —— 抽奖 CP/强化晶体上限、单场结算强化晶体上限（签到第 7/14/21 天里程碑 50/100/150） */
const DRAW_CP_MAX = 80, DRAW_CREDITS_MAX = 50, MATCH_CREDITS_MAX = 25;

/* 自然周（周一为一周开始）：每周轮换抽奖次数与 100 人机排行榜 */
function weekKeyOf(now) {
  now = now || Date.now();
  const d = new Date(now);
  const dayNum = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
  const wk = Math.floor((dayNum + 3) / 7);   // 1970-01-01 为周四 → +3 对齐周一
  const mon = (wk * 7 - 3) * 86400000;
  return { key: 'W' + wk, start: mon, end: mon + 7 * 86400000, daysLeft: Math.max(0, Math.ceil((mon + 7 * 86400000 - now) / 86400000)), day: ((dayNum % 7) + 7 + 3) % 7 };
}
G.weekKeyOf = weekKeyOf;
function syncWeek(s, now) {
  s = s || G.S; now = now || Date.now();
  const w = weekKeyOf(now);
  if (!s.board || typeof s.board !== 'object') s.board = { week: '', myRank: 0, bestRank: 0, prevRank: 0 };
  if (s.weekKey !== w.key) {
    // 跨周：保留上周名次用于涨跌箭头，本周击杀清零，抽奖活动再送 5 次
    if (s.weekKey && s.board.week === s.weekKey) s.board.prevRank = s.board.myRank || 0;
    s.weekKey = w.key; s.weekKills = 0;
    s.board = { week: w.key, myRank: 0, bestRank: 0, prevRank: s.board.prevRank || 0, noticeWeek: s.board.noticeWeek || '' };
    s.draw = { week: w.key, left: 5, total: (s.draw && s.draw.total) || 0, log: [], last: (s.draw && s.draw.last) || null };
  }
  if (s.board && s.board.noticeWeek === undefined) s.board.noticeWeek = '';
  if (!s.draw || typeof s.draw !== 'object') s.draw = { week: w.key, left: 5, total: 0, log: [], last: null };
  if (s.draw.week !== w.key) s.draw = { week: w.key, left: 5, total: s.draw.total || 0, log: [], last: s.draw.last || null };
  try { if (typeof bmEnsure === 'function') bmEnsure(s, now); } catch (e) { }
  return s;
}
G.syncWeek = syncWeek;

/* ============================================================
 * 第 98 批：大厅黑市（COD 风格每周轮换）
 * - 每周一 00:00 自动刷新 6 件随机商品，按「周种子 + 玩家名」确定性生成，周周不同、不重复
 * - 只从玩家尚未拥有的内容中抽取：新武器 / 近战 / 枪械皮肤 / 角色 / 名片 + 经验卡
 * - 售价为昂贵的随机 CP（180–1000 CP）；绝不售卖或发放 CP，也不会抽到已拥有 / 已购买物品
 * ============================================================ */
function bmHash(str) { let h = 2166136261 >>> 0; const t = String(str || ''); for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; }
function bmRng(seed) { let a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; let x = Math.imul(a ^ (a >>> 15), 1 | a); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; }
function bmNormalize(s) {
  s = s || G.S;
  if (!s.bm || typeof s.bm !== 'object' || Array.isArray(s.bm)) s.bm = { week: '', prevWeek: '', offers: [], bought: [], owned: [], weapons: {}, log: [], refreshedAt: 0 };
  const b = s.bm;
  if (typeof b.week !== 'string') b.week = '';
  if (typeof b.prevWeek !== 'string') b.prevWeek = '';
  if (!Array.isArray(b.offers)) b.offers = [];
  // 第 99 批：清洗云端/旧版本可能遗留的损坏条目，保证黑市弹窗永远不会因脏数据打不开
  b.offers = b.offers.filter(o => o && typeof o === 'object' && typeof o.uid === 'string' && typeof o.kind === 'string' && o.id != null && isFinite(Number(o.price)));
  if (!Array.isArray(b.bought)) b.bought = []; else b.bought = b.bought.filter(v => typeof v === 'string');
  if (!Array.isArray(b.owned)) b.owned = []; else b.owned = b.owned.filter(v => typeof v === 'string');
  if (!Array.isArray(b.log)) b.log = []; else b.log = b.log.filter(v => v && typeof v === 'object');
  if (!b.weapons || typeof b.weapons !== 'object' || Array.isArray(b.weapons)) b.weapons = {};
  if (!isFinite(Number(b.refreshedAt))) b.refreshedAt = 0;
  if (!s.bmWeapons || typeof s.bmWeapons !== 'object' || Array.isArray(s.bmWeapons)) s.bmWeapons = {};
  Object.keys(b.weapons).forEach(id => { s.bmWeapons[id] = true; });
  return b;
}
function bmIsOwned(s, kind, id) {
  if (kind === 'xp') return false;
  const key = kind + ':' + id;
  if (s.bm && Array.isArray(s.bm.owned) && s.bm.owned.indexOf(key) >= 0) return true;
  if (kind === 'weapon' || kind === 'melee') {
    const w = WMAP[id]; if (!w) return true;
    if (s.unlockAll) return true;
    const rk = s.rank || rankFromXP(s.totalXP || 0).rank;
    if (rk >= (w.unlock || 1)) return true;
    return !!((s.bpWeapons && s.bpWeapons[id]) || (s.bmWeapons && s.bmWeapons[id]) || (s.bm && s.bm.weapons && s.bm.weapons[id]));
  }
  if (kind === 'skin') { const sk = GUN_SKIN_MAP[id]; return !sk || skinUnlocked(sk.id, s); }
  if (kind === 'outfit') { const i = parseInt(id, 10); return isNaN(i) || outfitUnlocked(i, s); }
  if (kind === 'card') { try { return cardsUnlocked(s).indexOf(id) >= 0; } catch (e) { return true; } }
  return false;
}
function bmOffersFor(s, wk) {
  const b = bmNormalize(s);
  const rng = bmRng(bmHash('blackmarket|' + wk + '|' + String(s.name || '狼牙')));
  const pickFrom = arr => arr.length ? arr.splice(Math.floor(rng() * arr.length), 1)[0] : null;
  const priceOf = (a, b) => Math.round((a + rng() * (b - a)) / 10) * 10;
  const offers = [], used = new Set();
  const add = o => { if (!o) return; const key = o.uid; if (used.has(key) || bmIsOwned(s, o.kind, o.id)) return; used.add(key); offers.push(o); };
  // 候选池：全部「未拥有」且黑市历史未购买过的内容
  const guns = WEAPONS.filter(w => !w.melee && !bmIsOwned(s, 'weapon', w.id));
  const meles = WEAPONS.filter(w => w.melee && !bmIsOwned(s, 'melee', w.id));
  const skins = GUN_SKINS.filter(sk => !bmIsOwned(s, 'skin', sk.id));
  const outfits = []; for (let i = 0; i < OUTFITS.length; i++) if (!bmIsOwned(s, 'outfit', i)) outfits.push(i);
  const cards = CARDS.filter(c => !bmIsOwned(s, 'card', c.id));
  const rarColor = { common: '#b8c2cc', rare: '#62c8ff', epic: '#c58bff', legend: '#ffc25c' };
  const mkWeapon = w => ({ uid: wk + ':weapon:' + w.id, kind: 'weapon', id: w.id, icon: '🔫', name: w.name, sub: w.cls || '武器', rarity: w.rarity || 'rare', price: priceOf(520, 1000), desc: '黑市直购 · 永久解锁（原需军衔 ' + (w.unlock || 1) + ' 级）' });
  const mkMelee = w => ({ uid: wk + ':melee:' + w.id, kind: 'melee', id: w.id, icon: '🗡', name: w.name, sub: '近战武器', rarity: w.rarity || 'rare', price: priceOf(420, 880), desc: '黑市直购 · 永久解锁近战（原需军衔 ' + (w.unlock || 1) + ' 级）' });
  const mkSkin = sk => ({ uid: wk + ':skin:' + sk.id, kind: 'skin', id: sk.id, icon: '🎨', name: sk.name, sub: '枪械皮肤 · ' + (sk.tag || '涂装'), rarity: sk.rarity || 'rare', price: priceOf(260, 580), desc: '黑市限定购入 · 永不超过常规抽奖价，周周换新' });
  const mkOutfit = i => { const o = OUTFITS[i] || {}; return { uid: wk + ':outfit:' + i, kind: 'outfit', id: i, icon: '🎭', name: o.name || '随机角色', sub: '角色 · ' + (o.tag || '外观'), rarity: o.anime ? 'epic' : 'rare', price: priceOf(360, 800), desc: '黑市直购角色 · 无需军衔，购入即永久拥有' }; };
  const mkCard = c => ({ uid: wk + ':card:' + c.id, kind: 'card', id: c.id, icon: '🖼', name: c.name, sub: '名片 · ' + (c.tag || '个性'), rarity: 'epic', price: priceOf(220, 480), desc: '黑市直购名片 · 无需解锁条件，购入即用' });
  // 固定 6 格：2 武器/近战 + 1 皮肤 + 1 角色 + 1 名片 + 1 经验
  add(mkWeapon(pickFrom(guns)) || mkMelee(pickFrom(meles)));
  add(mkMelee(pickFrom(meles)) || mkWeapon(pickFrom(guns)));
  // 若两类武器/近战都不够，用第二把枪补位
  if (offers.length < 2) add(mkWeapon(pickFrom(guns)));
  const sk = pickFrom(skins); if (sk) add(mkSkin(sk));
  const oi = pickFrom(outfits); if (oi != null) add(mkOutfit(oi));
  const cd = pickFrom(cards); if (cd) add(mkCard(cd));
  // 经验卡（永不重复、不发 CP）：按周种子 + 已用数量生成不同档位与随机价
  const xpAmts = [600, 900, 1300, 1800, 2400, 3200, 4200, 5600];
  const xi = Math.floor(rng() * xpAmts.length), xa = xpAmts[xi];
  add({ uid: wk + ':xp:' + xa, kind: 'xp', id: 'xp_' + xa, icon: '⭐', name: '经验卡 ×' + xa, sub: '经验 · 立即到账', rarity: 'rare', amount: xa, price: priceOf(180, 420), desc: '黑市经验补给：立即获得 ' + xa + ' 经验（不含 CP）' });
  // 补齐到 6 格（收藏全部拥有时用不同档位经验补齐，仍不重复、不发 CP）
  let guard = 0;
  while (offers.length < 6 && guard++ < 16) {
    const avail = xpAmts.filter(v => !used.has(wk + ':xp:' + v));
    const v = pickFrom(avail); if (v == null) break;
    add({ uid: wk + ':xp:' + v, kind: 'xp', id: 'xp_' + v, icon: '⭐', name: '经验卡 ×' + v, sub: '经验 · 立即到账', rarity: 'rare', amount: v, price: priceOf(180, 420), desc: '黑市经验补给：立即获得 ' + v + ' 经验（不含 CP）' });
  }
  // 固定随机顺序（同周同玩家一致）
  for (let i = offers.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); const t = offers[i]; offers[i] = offers[j]; offers[j] = t; }
  offers.forEach(o => { o.color = rarColor[o.rarity] || rarColor.rare; o.rarityName = o.rarity === 'legend' ? '传说' : o.rarity === 'epic' ? '史诗' : o.rarity === 'rare' ? '稀有' : '普通'; });
  return offers.slice(0, 6);
}
function bmEnsure(s, now) {
  s = s || G.S; if (!s) return null; now = now || Date.now();
  const b = bmNormalize(s);
  const wk = weekKeyOf(now).key;
  // 第 99 批：offers 必须属于当前周（云合并可能带入旧周商品），否则整轮换新
  const sameWeekOffers = b.offers.length > 0 && b.offers.every(o => o.uid.indexOf(wk + ':') === 0);
  if (!b.week || b.week !== wk || !sameWeekOffers) {
    if (b.week && b.week !== wk) b.prevWeek = b.week;
    b.week = wk; b.bought = []; b.refreshedAt = now;
    b.offers = bmOffersFor(s, wk);
  } else {
    // 藏品状态变化（如抽到同款）后过滤已拥有条目并用后备补齐，保证商品不会与已有重复
    const clean = b.offers.filter(o => !bmIsOwned(s, o.kind, o.id) || (Array.isArray(b.bought) && b.bought.indexOf(o.uid) >= 0));
    if (clean.length !== b.offers.length) {
      const have = new Set(clean.map(o => o.uid));
      const extra = bmOffersFor(s, wk).filter(o => !have.has(o.uid) && !clean.some(c => c.kind === o.kind && c.id === o.id));
      b.offers = clean.concat(extra).slice(0, 6);
    }
  }
  return b;
}
function bmBuy(s, uid) {
  s = s || G.S; const b = bmEnsure(s);
  const o = b.offers.find(x => x.uid === uid);
  if (!o) return { ok: false, reason: 'gone', msg: '该商品已刷新下架' };
  if (b.bought.indexOf(uid) >= 0) return { ok: false, reason: 'bought', msg: '本周已购买该商品' };
  if (bmIsOwned(s, o.kind, o.id)) return { ok: false, reason: 'owned', msg: '已拥有该物品，不重复购买' };
  if ((s.cp || 0) < o.price) return { ok: false, reason: 'cp', msg: 'CP 不足：需要 ' + o.price + ' CP（当前 ' + Math.floor(s.cp || 0) + '）' };
  s.cp -= o.price;
  let text = '';
  if (o.kind === 'weapon' || o.kind === 'melee') {
    s.bmWeapons[o.id] = true; b.weapons[o.id] = true;
    s.bp = s.bp || {}; s.bp.coll = s.bp.coll || { chars: [], skins: [], cards: [], weapons: [] };
    if (!Array.isArray(s.bp.coll.weapons)) s.bp.coll.weapons = [];
    if (s.bp.coll.weapons.indexOf(o.id) < 0) s.bp.coll.weapons.push(o.id);
    text = '永久解锁「' + o.name + '」';
  } else if (o.kind === 'skin') {
    const sk = GUN_SKIN_MAP[o.id]; const r = sk ? _grantSkin(sk) : null;
    if (!r) { s.cp += o.price; return { ok: false, reason: 'owned', msg: '该皮肤已拥有' }; }
    text = '解锁枪皮「' + o.name + '」';
  } else if (o.kind === 'outfit') {
    const idx = parseInt(o.id, 10); const r = _grantOutfitIdx(idx);
    if (!r) { s.cp += o.price; return { ok: false, reason: 'owned', msg: '该角色已拥有' }; }
    text = '解锁角色「' + o.name + '」';
  } else if (o.kind === 'card') {
    s.unlockedCards = Array.isArray(s.unlockedCards) ? s.unlockedCards : [];
    s.bp = s.bp || {}; s.bp.coll = s.bp.coll || { chars: [], skins: [], cards: [], weapons: [] };
    if (!Array.isArray(s.bp.coll.cards)) s.bp.coll.cards = [];
    if (s.unlockedCards.indexOf(o.id) < 0) s.unlockedCards.push(o.id);
    if (s.bp.coll.cards.indexOf(o.id) < 0) s.bp.coll.cards.push(o.id);
    text = '解锁名片「' + o.name + '」';
  } else if (o.kind === 'xp') {
    const r = grantXP(o.amount || 1000);
    text = '获得 ' + (o.amount || 1000) + ' 经验' + (r.ups > 0 ? '（军衔晋升 → ' + G.rankNameOf(r.after) + '）' : '');
  }
  b.bought.push(uid);
  const okey = o.kind + ':' + o.id;
  if (o.kind !== 'xp' && b.owned.indexOf(okey) < 0) b.owned.push(okey);
  b.log.unshift({ at: Date.now(), week: b.week, name: o.name, icon: o.icon, price: o.price, kind: o.kind, text });
  b.log = b.log.slice(0, 30);
  persist();
  return { ok: true, offer: o, text, msg: '黑市购入：' + o.name + ' · ' + text };
}
G.bmEnsure = bmEnsure; G.bmBuy = bmBuy; G.bmOffersFor = bmOffersFor; G.bmIsOwned = bmIsOwned;
G.bmWeekInfo = function (now) { const w = weekKeyOf(now || Date.now()); return { week: w.key, daysLeft: w.daysLeft, reset: w.end }; };

/* 通用奖励发放（抽奖 / 开箱共用）· 第 114 批：随机强化养成已删除，旧奖励统一折算 CP */
function addRandomMeta(times) {
  const S = G.S; const cp = 80 * Math.max(1, times || 1);
  S.cp = (S.cp || 0) + cp; S.cpTotal = (S.cpTotal || 0) + cp;
  return { n: 0, cp, text: 'CP +' + cp };
}
function applyReward(p) {
  const S = G.S, out = [];
  for (const it of (p.items || [])) {
    if (it.kind === 'cp') { S.cp = (S.cp || 0) + it.amount; S.cpTotal = (S.cpTotal || 0) + it.amount; out.push('CP +' + it.amount); }
    else if (it.kind === 'tokens') { S.tokens = (S.tokens || 0) + it.amount; out.push('双倍经验卡 +' + it.amount); }
    else if (it.kind === 'xp') { const r = grantXP(it.amount); out.push('经验 +' + it.amount + (r.ups > 0 ? '（军衔晋升 → ' + G.rankNameOf(r.after) + '）' : '')); }
    else if (it.kind === 'meta') { const m = addRandomMeta(it.amount); out.push('CP +' + m.cp); }
    else if (it.kind === 'box') { S.boxes = (S.boxes || 0) + it.amount; out.push('军需箱 +' + it.amount); }
    else if (it.kind === 'unlockChar') { const ch = it.char || G.unlockRandomChar(); out.push(ch ? '解锁角色「' + ch.name + '」' : '角色已全部解锁'); }
    else if (it.kind === 'unlockSkin') { const sk = it.skin || G.unlockRandomSkin(); out.push(sk ? '解锁枪皮「' + sk.name + '」' : '枪皮肤已全部解锁'); }
    /* 第 65 批：每月签到指定角色 / 枪皮奖励（已拥有或已全部解锁时折算 CP，保证奖励不落空） */
    else if (it.kind === 'outfit') {
      const o = G.unlockOutfitByIdx ? G.unlockOutfitByIdx(it.idx) : null;
      if (o) out.push('解锁角色「' + o.name + '」');
      else { const n = it.fallbackCp || 120; S.cp = (S.cp || 0) + n; S.cpTotal = (S.cpTotal || 0) + n; out.push('角色已拥有 → CP +' + n); }
    }
    else if (it.kind === 'skin') {
      const sk = G.unlockSkinById ? G.unlockSkinById(it.id) : null;
      if (sk) out.push('解锁枪皮「' + sk.name + '」');
      else { const n = it.fallbackCp || 140; S.cp = (S.cp || 0) + n; S.cpTotal = (S.cpTotal || 0) + n; out.push('枪皮已拥有 → CP +' + n); }
    }
    else if (it.kind === 'granted') out.push(it.text || '随机奖励');   // 第 86 批：已提前发放的随机未拥有收藏品
  }
  return out;
}
G.applyReward = applyReward;

/* ============================================================
 * 第 65 批：大厅每月签到 —— 31 天奖励各不相同，每天可签 1 次，按本月累计签到天数领取；跨月自动重置
 * ============================================================ */
const MS_TIER = {
  common: { label: '普通', c1: '#28465a', c2: '#9fc8e0' },
  rare: { label: '稀有', c1: '#1c6384', c2: '#63d7ff' },
  epic: { label: '史诗', c1: '#4a2f8a', c2: '#c59cff' },
  legend: { label: '传说', c1: '#8a3a10', c2: '#ffd24a' }
};
const _msOutfitIdx = (name) => OUTFITS.findIndex(o => o.name === name);
const _msSkinId = (name) => { const sk = GUN_SKINS.find(s => s.name === name); return sk ? sk.id : ''; };
const MONTH_SIGN_REWARDS = [
  { icon: '🧧', name: '开门红', desc: 'CP 点数 +88', tier: 'common', items: [{ kind: 'cp', amount: 88 }] },
  { icon: '💠', name: '精炼补给', desc: 'CP 点数 +28', tier: 'common', items: [{ kind: 'cp', amount: 28 }] },
  { icon: '🔥', name: '双倍补给', desc: '双倍经验卡 ×1', tier: 'common', items: [{ kind: 'tokens', amount: 1 }] },
  { icon: '📘', name: '战术笔记', desc: '作战经验 +280', tier: 'common', items: [{ kind: 'xp', amount: 280 }] },
  { icon: '🛡️', name: '战术补给', desc: 'CP 点数 +58', tier: 'rare', items: [{ kind: 'cp', amount: 58 }] },
  { icon: '📦', name: '军需小箱', desc: '军需箱 ×1', tier: 'rare', items: [{ kind: 'box', amount: 1 }] },
  { icon: '🎭', name: '上杉·景', desc: '解锁二次元角色「上杉·景」', dup: '已拥有则折算 CP +120', tier: 'legend', items: [{ kind: 'outfit', idx: _msOutfitIdx('上杉·景'), fallbackCp: 120 }] },
  { icon: '💰', name: '战区津贴', desc: 'CP 点数 +128', tier: 'common', items: [{ kind: 'cp', amount: 128 }] },
  { icon: '💎', name: '战术补给包', desc: 'CP 点数 +48', tier: 'common', items: [{ kind: 'cp', amount: 48 }] },
  { icon: '⚡', name: '双倍指令', desc: '双倍经验卡 ×2', tier: 'rare', items: [{ kind: 'tokens', amount: 2 }] },
  { icon: '📗', name: '实战手记', desc: '作战经验 +480', tier: 'common', items: [{ kind: 'xp', amount: 480 }] },
  { icon: '🧾', name: '战备奖金', desc: 'CP 点数 +78', tier: 'rare', items: [{ kind: 'cp', amount: 78 }] },
  { icon: '🎁', name: '军需补给箱', desc: '军需箱 ×2', tier: 'rare', items: [{ kind: 'box', amount: 2 }] },
  { icon: '🎨', name: '青鸟信笺', desc: '解锁传说动态枪皮「青鸟信笺」', dup: '已拥有则折算 CP +140', tier: 'legend', items: [{ kind: 'skin', id: _msSkinId('青鸟信笺'), fallbackCp: 140 }] },
  { icon: '💵', name: '前线奖金', desc: 'CP 点数 +188', tier: 'rare', items: [{ kind: 'cp', amount: 188 }] },
  { icon: '🔷', name: '高额津贴', desc: 'CP 点数 +68', tier: 'common', items: [{ kind: 'cp', amount: 68 }] },
  { icon: '📙', name: '老兵教程', desc: '作战经验 +680', tier: 'rare', items: [{ kind: 'xp', amount: 680 }] },
  { icon: '🧿', name: '超额津贴', desc: 'CP 点数 +108', tier: 'epic', items: [{ kind: 'cp', amount: 108 }] },
  { icon: '🎟️', name: '双倍特权', desc: '双倍经验卡 ×3', tier: 'rare', items: [{ kind: 'tokens', amount: 3 }] },
  { icon: '🗃️', name: '军需大箱', desc: '军需箱 ×3', tier: 'epic', items: [{ kind: 'box', amount: 3 }] },
  { icon: '🏅', name: '伊达·政', desc: '解锁二次元角色「伊达·政」', dup: '已拥有则折算 CP +160', tier: 'legend', items: [{ kind: 'outfit', idx: _msOutfitIdx('伊达·政'), fallbackCp: 160 }] },
  { icon: '🪙', name: '稀有奖金', desc: 'CP 点数 +98', tier: 'rare', items: [{ kind: 'cp', amount: 98 }] },
  { icon: '🔶', name: '实战演练', desc: '作战经验 +980', tier: 'rare', items: [{ kind: 'xp', amount: 980 }] },
  { icon: '🧪', name: '精炼奖金', desc: 'CP 点数 +120', tier: 'epic', items: [{ kind: 'cp', amount: 120 }] },
  { icon: '🎫', name: '双倍周卡', desc: '双倍经验卡 ×4', tier: 'epic', items: [{ kind: 'tokens', amount: 4 }] },
  { icon: '📚', name: '作战档案', desc: '作战经验 +1200', tier: 'epic', items: [{ kind: 'xp', amount: 1200 }] },
  { icon: '🗄️', name: '军需巨箱', desc: '军需箱 ×4', tier: 'epic', items: [{ kind: 'box', amount: 4 }] },
  { icon: '🏆', name: '月度终极大奖', desc: '传说动态枪皮「月光奏鸣」+ CP 500 + 军需箱 ×2', dup: '枪皮已拥有则折算 CP +240', tier: 'legend', items: [{ kind: 'skin', id: _msSkinId('月光奏鸣'), fallbackCp: 240 }, { kind: 'cp', amount: 500 }, { kind: 'box', amount: 2 }] },
  { icon: '🌟', name: '电玩少女', desc: '解锁传说动态枪皮「电玩少女」', dup: '已拥有则折算 CP +200', tier: 'legend', items: [{ kind: 'skin', id: _msSkinId('电玩少女'), fallbackCp: 200 }] },
  { icon: '👑', name: '月度奖金', desc: 'CP 点数 +488', tier: 'epic', items: [{ kind: 'cp', amount: 488 }] },
  { icon: '🎖', name: '月度结算', desc: 'CP 点数 +168', tier: 'epic', items: [{ kind: 'cp', amount: 168 }] }
];
G.MONTH_SIGN_REWARDS = MONTH_SIGN_REWARDS;
G.MS_TIER = MS_TIER;
G.MONTH_SIGN_DAYS = MONTH_SIGN_REWARDS.length;

function _msPad2(n) { return n < 10 ? '0' + n : '' + n; }
function monthSignNow(now) {
  const d = new Date(now == null ? Date.now() : now);
  const y = d.getFullYear(), m = d.getMonth();
  return { y, m, key: y + '-' + _msPad2(m + 1), today: y + '-' + _msPad2(m + 1) + '-' + _msPad2(d.getDate()), days: new Date(y, m + 1, 0).getDate() };
}
/* 跨月自动重置：保留累计签到总数，本月进度/当日记录/本月记录清零 */
function syncMonthlySign(s, now) {
  s = s || G.S; if (!s) return null;
  const t = monthSignNow(now);
  if (!s.sign || typeof s.sign !== 'object') s.sign = { month: '', count: 0, last: '', total: 0, log: [] };
  const g = s.sign;
  if (g.month !== t.key) {
    g.month = t.key; g.count = 0; g.last = ''; g.log = [];
    if (typeof g.total !== 'number' || !isFinite(g.total)) g.total = 0;
  }
  if (typeof g.count !== 'number' || !isFinite(g.count) || g.count < 0) g.count = 0;
  if (g.count > t.days) g.count = t.days;
  if (!Array.isArray(g.log)) g.log = [];
  return g;
}
function monthSignInfo(now) {
  const S = G.S; const t = monthSignNow(now); const g = syncMonthlySign(S, now);
  const claimedToday = g.last === t.today;
  const done = g.count >= t.days;
  const canClaim = !done && !claimedToday;
  return { y: t.y, m: t.m, key: t.key, today: t.today, days: t.days, count: g.count, total: g.total || 0, last: g.last, claimedToday, done, canClaim, nextIdx: canClaim ? g.count : -1, nextDay: canClaim ? g.count + 1 : 0, rewards: MONTH_SIGN_REWARDS, log: g.log || [] };
}
function claimMonthlySign(now) {
  const S = G.S; const info = monthSignInfo(now); const g = S.sign;
  if (info.done) return { ok: false, msg: '本月签到已全部完成，下月 1 日自动重置' };
  if (info.claimedToday) return { ok: false, msg: '今日已签到，明天再来领取下一份奖励' };
  const idx = g.count, def = MONTH_SIGN_REWARDS[idx];
  if (!def) return { ok: false, msg: '签到奖励配置异常，请稍后再试' };
  // 第 86 批：固定角色 / 枪皮若已拥有 → 改为随机补发未拥有的同类收藏；每两天必出 + 平时 25% 概率追加随机未拥有收藏品
  const _items = [];
  for (const it of def.items) {
    if (it.kind === 'outfit' && G.outfitUnlocked && G.outfitUnlocked(it.idx, S)) {
      const g2 = (G.grantRandomMissing ? (G.grantRandomMissing(['char']) || G.grantRandomMissing(['skin', 'card', 'weapon'])) : null);
      _items.push(g2 ? { kind: 'granted', text: '已拥有原角色 → ' + g2.text } : { kind: 'cp', amount: it.fallbackCp || 120 });
    } else if (it.kind === 'skin' && it.id && G.skinUnlocked && G.skinUnlocked(it.id, S)) {
      const g2 = (G.grantRandomMissing ? (G.grantRandomMissing(['skin']) || G.grantRandomMissing(['char', 'card', 'weapon'])) : null);
      _items.push(g2 ? { kind: 'granted', text: '已拥有原枪皮 → ' + g2.text } : { kind: 'cp', amount: it.fallbackCp || 140 });
    } else _items.push(it);
  }
  const out = applyReward({ items: _items });
  if (idx % 2 === 1 || Math.random() < 0.25) {
    const _kinds = ['card', 'skin', 'char', 'weapon'];
    const _g = (G.grantRandomMissing ? (G.grantRandomMissing([_kinds[idx % 4]]) || G.grantRandomMissing(['card', 'skin', 'char', 'weapon'])) : null);
    if (_g) out.push('随机惊喜 · ' + _g.text);
  }
  g.count = idx + 1; g.last = info.today; g.total = (g.total || 0) + 1;
  const rec = { month: info.key, day: idx + 1, icon: def.icon, name: def.name, desc: def.desc, tier: def.tier, text: out.join(' · '), at: Date.now() };
  g.log = [rec].concat(g.log || []).slice(0, 12);
  S.stats = S.stats || {}; S.stats.signIns = (S.stats.signIns || 0) + 1;
  try { if (G.checkAchs) G.checkAchs(); } catch (e) { }
  persist();
  return { ok: true, rec, day: idx + 1, count: g.count, days: info.days, text: rec.text, nextDay: idx + 2 <= info.days ? idx + 2 : 0 };
}
G.monthSignNow = monthSignNow;
G.syncMonthlySign = syncMonthlySign;
G.monthSignInfo = monthSignInfo;
G.claimMonthlySign = claimMonthlySign;

/* ---- 每周抽奖活动：每周 5 次免费抽奖，用完后可用 100 CP 追加抽奖 ---- */
function doDraw(now) {
  const S = G.S; syncWeek(S, now);
  const free = (S.draw.left || 0) > 0;
  if (free) S.draw.left--;
  else if ((S.cp || 0) >= DRAW_COST) S.cp -= DRAW_COST;
  else return { ok: false, msg: '本周 5 次免费抽奖已用完，CP 也不足 ' + DRAW_COST + '（打对局 / 开箱 / 抽奖都能获得 CP）' };
  const r = Math.random(); let prize = null;
  if (r < 0.25) {
    // 第 86 批：抽奖随机补发未拥有的名片 / 枪皮 / 角色 / 武器（收藏全满时回落下方常规奖池）
    const g = (G.grantRandomMissing ? G.grantRandomMissing(['card', 'skin', 'char', 'weapon']) : null);
    if (g) {
      const lg = g.kind === 'char' || g.kind === 'weapon' || (g.kind === 'skin' && g.rarity === 'legend');
      const lbl = g.kind === 'card' ? '新名片' : g.kind === 'skin' ? '新枪皮' : g.kind === 'char' ? '新角色' : '新武器';
      prize = { tier: lg ? 'legend' : 'epic', icon: g.icon || '🎁', name: (lg ? '传说' : '史诗') + ' · ' + lbl + '「' + g.name + '」', c1: lg ? '#ff8f3c' : '#8f5cff', c2: lg ? '#ffd24a' : '#d7b8ff', items: [{ kind: 'granted', text: g.text }] };
    }
  }
  if (!prize) {
    if (r < 0.42) { const n = Math.min(DRAW_CP_MAX, rndInt(30, 80)); prize = { tier: 'epic', icon: '💎', name: 'CP 点数 ×' + n, c1: '#2a8fd8', c2: '#8fe6ff', items: [{ kind: 'cp', amount: n }] }; }
    else if (r < 0.58) { const n = rndInt(1, 2); prize = { tier: 'rare', icon: '🔥', name: '双倍经验卡 ×' + n, c1: '#c25a1a', c2: '#ffc46b', items: [{ kind: 'tokens', amount: n }] }; }
    else if (r < 0.74) { const n = Math.min(DRAW_CP_MAX, rndInt(20, 50)); prize = { tier: 'rare', icon: '💎', name: 'CP 点数 ×' + n, c1: '#2a8fd8', c2: '#8fe6ff', items: [{ kind: 'cp', amount: n }] }; }
    else { const n = rndInt(300, 900); prize = { tier: 'common', icon: '✦', name: '作战经验 ×' + n, c1: '#3a5670', c2: '#b9d8f2', items: [{ kind: 'xp', amount: n }] }; }
  }
  const out = applyReward(prize);
  const rec = { icon: prize.icon, name: prize.name, tier: prize.tier, c1: prize.c1, c2: prize.c2, text: out.join(' · '), at: Date.now(), free };
  S.draw.last = rec; S.draw.total = (S.draw.total || 0) + 1;
  S.draw.log = [rec].concat(S.draw.log || []).slice(0, 10);
  S.stats.draws = (S.stats.draws || 0) + 1;
  try { G.checkAchs(); } catch (e) { }
  persist();
  return { ok: true, prize: rec, left: S.draw.left, free, cp: S.cp };
}
G.doDraw = doDraw;

/* ---- 军需箱：每场模式结算必得；库存军需箱可直接开启，没有库存时可用 100 CP 开启（第 184 批删除每日免费领取入口） ---- */
const CRATE_RARITY = {
  common: { name: '普通军需箱', color: '#9fb2c4', cp: [30, 60], tokenP: 0.25, tokenMax: 1, xpP: 0.5, xp: [100, 240] },
  rare: { name: '精良军需箱', color: '#5fd6ff', cp: [60, 110], tokenP: 0.45, tokenMax: 1, xpP: 0.6, xp: [200, 420] },
  epic: { name: '史诗军需箱', color: '#c58bff', cp: [110, 190], tokenP: 0.7, tokenMax: 2, xpP: 0.7, xp: [400, 700] },
  legend: { name: '传说军需箱', color: '#ffc94e', cp: [200, 360], tokenP: 1, tokenMax: 2, xpP: 1, xp: [700, 1200] }
};
G.CRATE_RARITY = CRATE_RARITY; G.CP_CRATE_COST = CP_CRATE_COST; G.CRATE_DAILY_MAX = CRATE_DAILY_MAX; G.DRAW_MAX = DRAW_MAX; G.DRAW_COST = DRAW_COST; G.DRAW_CP_MAX = DRAW_CP_MAX; G.DRAW_CREDITS_MAX = DRAW_CREDITS_MAX; G.MATCH_CREDITS_MAX = MATCH_CREDITS_MAX;
function crateDailyInfo(now) {
  const S = G.S || {};
  const day = todayStr(now);
  const rec = S.crateDaily && S.crateDaily.date === day ? S.crateDaily : null;
  const used = rec ? Math.max(0, Math.min(CRATE_DAILY_MAX, Math.floor(Number(rec.used) || 0))) : 0;
  return { date: day, used, left: CRATE_DAILY_MAX - used, max: CRATE_DAILY_MAX };
}
G.crateDailyInfo = crateDailyInfo;
function openCrate(useCp, now) {
  const S = G.S; syncWeek(S, now);
  // 第 193 批：每日开启次数上限（库存与 CP 共用；先校验次数再扣库存/CP，避免达到上限时误扣）
  const _cd = crateDailyInfo(now);
  if (_cd.left <= 0) return { ok: false, msg: '今日军需箱开启次数已用完（' + _cd.used + '/' + _cd.max + '），明天再来', daily: _cd };
  let free = false;
  if (!useCp) {
    if ((S.boxes || 0) > 0) { S.boxes--; free = true; }
    else return { ok: false, msg: '没有现成的军需箱：完成任意模式结算必得，也可用 ' + CP_CRATE_COST + ' CP 开启' };
  } else {
    if ((S.cp || 0) < CP_CRATE_COST) return { ok: false, msg: 'CP 不足 ' + CP_CRATE_COST + '（当前 CP ' + Math.floor(S.cp || 0) + '）：打对局 / 抽奖可获得 CP' };
    S.cp -= CP_CRATE_COST;
  }
  if (!S.crateDaily || S.crateDaily.date !== _cd.date) S.crateDaily = { date: _cd.date, used: 0 };
  S.crateDaily.used = (_cd.used || 0) + 1;
  const r = Math.random(), rarity = r < 0.04 ? 'legend' : r < 0.17 ? 'epic' : r < 0.45 ? 'rare' : 'common';
  const cfg = CRATE_RARITY[rarity], items = [];
  const cpN = rndInt(cfg.cp[0], cfg.cp[1]); items.push({ icon: '💎', label: 'CP 点数', kind: 'cp', amount: cpN, color: '#8fe6ff' });
  if (Math.random() < cfg.tokenP) items.push({ icon: '🔥', label: '双倍经验卡', kind: 'tokens', amount: rndInt(1, cfg.tokenMax), color: '#ffc46b' });
  if (Math.random() < cfg.xpP) items.push({ icon: '✦', label: '作战经验', kind: 'xp', amount: rndInt(cfg.xp[0], cfg.xp[1]), color: '#b9d8f2' });
  if (rarity === 'legend' || (rarity === 'epic' && Math.random() < 0.35)) items.push({ icon: '🎁', label: '额外军需箱', kind: 'box', amount: 1, color: '#ffc94e' });
  // 第 86 批：军需箱随机开出「未拥有」的名片 / 枪皮 / 角色 / 武器（全部集齐则折算 CP）
  const _dropP = rarity === 'legend' ? 0.8 : rarity === 'epic' ? 0.58 : rarity === 'rare' ? 0.34 : 0.15;
  if (Math.random() < _dropP) {
    const _g = G.grantRandomMissing ? G.grantRandomMissing(['card', 'skin', 'char', 'weapon']) : null;
    if (_g) {
      const _lbl = _g.kind === 'card' ? '随机新名片' : _g.kind === 'skin' ? '随机新枪皮' : _g.kind === 'char' ? '随机新角色' : '随机新武器';
      items.push({ icon: _g.icon || '🎁', label: _lbl + ' · ' + _g.name, kind: 'granted', text: _g.text, amount: 1, color: _g.kind === 'char' ? '#ff8fc0' : _g.kind === 'skin' ? '#63e2ff' : _g.kind === 'card' ? '#ffd24a' : '#ffc46b' });
    } else items.push({ icon: '💎', label: 'CP 点数（收藏已集齐）', kind: 'cp', amount: 80, color: '#8fe6ff' });
  }
  const texts = applyReward({ items });
  const outItems = items.map((it, i) => ({ icon: it.icon, label: it.label, amount: it.amount, color: it.color, text: texts[i] || '' }));
  const rec = { rarity, rarityName: cfg.name, color: cfg.color, at: Date.now(), free, items: outItems };
  S.cratesTotal = (S.cratesTotal || 0) + 1; S.stats.crates = (S.stats.crates || 0) + 1;
  S.crateLog = [rec].concat(S.crateLog || []).slice(0, 12);
  S.crateLast = rec;
  persist();
  return { ok: true, rec, free, cp: S.cp, boxes: S.boxes, daily: crateDailyInfo(now) };
}
G.openCrate = openCrate;

/* ---- 大厅卡片式周榜：每周轮换 100 名人机 + 玩家本人（按本周击杀排序） ---- */
let _weeklyBoardCache = null;
function getWeeklyBoard(force, now) {
  const S = G.S; syncWeek(S, now);
  const wk = weekKeyOf(now || Date.now()).key, stamp = wk + '|' + (S.weekKills || 0) + '|' + S.name + '|' + S.rp + '|' + S.char.outfit + '|' + S.char.gender + '|' + S.loadout.card + '|' + Math.floor(S.totalXP);
  if (!force && _weeklyBoardCache && _weeklyBoardCache.stamp === stamp) return _weeklyBoardCache;
  const seed = (parseInt(wk.slice(1), 10) || 1) * 7919 + 20261;
  const rng = mulberry32(seed);
  const ri = (a, b) => a + Math.floor(rng() * (b - a + 1));
  const pick = arr => arr[Math.floor(rng() * arr.length)];
  const used = new Set([S.name]), list = [];
  const langs = ['zh', 'zh', 'zh', 'zh', 'zh', 'en', 'ja', 'es', 'ru', 'py'];
  for (let i = 0; i < 100; i++) {
    const lang = pick(langs), L = BOT_NAMES_BY_LANG[lang] || BOT_NAMES_BY_LANG.zh;
    let name = '';
    for (let k = 0; k < 40 && !name; k++) { const n = pick(L.pre) + pick(L.pool) + pick(L.suf); if (!used.has(n)) name = n; }
    if (!name) name = L.fb + ri(100, 999);
    used.add(name);
    // 等级 / 军衔无上限：多数在 1~140 级，少数“榜上前列大佬”在 150~400 级；军衔 = 等级
    const hot = i < 8;
    const lv = hot ? ri(150, 400) : 1 + Math.floor(rng() * rng() * 150);
    const rp = hot ? ri(2600, 7600) : Math.floor(rng() * rng() * 5200);
    const t = tierOf(rp);
    const kd = Math.round((0.55 + rng() * rng() * 2.6) * 100) / 100;
    const kills = hot ? ri(360, 880) - Math.floor(rng() * 120) : 12 + Math.floor(rng() * rng() * 640);
    const matches = Math.max(1, Math.min(240, Math.round(kills / (2.5 + rng() * 4))));
    list.push({
      name, lang, isPlayer: false, gender: rng() < 0.46 ? 'female' : 'male', outfit: Math.floor(rng() * OUTFITS.length),
      level: lv, rankName: rankNameOf(lv), tierLabel: t.name + ' ' + t.div, rp, kd, kills: Math.max(0, kills), matches,
      card: Math.floor(rng() * PUBLIC_CARDS.length), outfitTag: (OUTFITS[Math.floor(rng() * OUTFITS.length)] || {}).tag || ''
    });
  }
  const pt = tierOf(S.rp), pr = rankFromXP(S.totalXP);
  const me = {
    name: S.name, lang: 'zh', isPlayer: true, gender: S.char.gender, outfit: S.char.outfit, level: pr.rank, rankName: pr.name, tierLabel: pt.name + ' ' + pt.div,
    rp: S.rp || 0, kd: Math.round((S.deaths > 0 ? S.kills / S.deaths : S.kills || 0) * 100) / 100, kills: S.weekKills || 0, matches: S.matches || 0, card: S.loadout.card
  };
  // 排序：按本周击杀从高到低；同分时玩家排在人机之后（鼓励多打一局超越）
  list.sort((a, b) => b.kills - a.kills || a.name.localeCompare(b.name));
  let idx = list.findIndex(x => x.kills < me.kills); if (idx < 0) idx = list.length;
  list.splice(idx, 0, me);
  list.forEach((x, i) => { x.rankPos = i + 1; });
  _weeklyBoardCache = { week: wk, stamp, list, meRank: idx + 1, size: list.length, player: me, w: weekKeyOf(now || Date.now()) };
  return _weeklyBoardCache;
}
G.getWeeklyBoard = getWeeklyBoard;

/* ---- 第 25 批：大厅排行榜 ② 排位段位榜（按 RP 排序） + ③ 每周随机指标击杀榜（主题每周轮换） ---- */
const RB_METRICS = [
  { key: 'headshots', name: '本周爆头榜', unit: '爆头', desc: '按本周爆头击杀数排名', base: 0.26 },
  { key: 'sniper', name: '本周狙击榜', unit: '狙击击杀', desc: '按本周狙击枪 / 射手步枪击杀数排名', base: 0.16 },
  { key: 'dom', name: '本周据点榜', unit: '占点', desc: '按本周占领据点次数排名', base: 0.10 },
  { key: 'streak', name: '本周连杀榜', unit: '最高连杀', desc: '按本周最高连杀数排名', base: 0.04 },
  { key: 'kd', name: '本周 KD 榜', unit: 'KD', desc: '按本周击杀 / 死亡比排名', base: 0.55 }
];
G.RB_METRICS = RB_METRICS;
let _tierBoardCache = null, _rbBoardCache = null;
function _boardBotName(used, rng, pick, langs, ri, L) {
  let name = '';
  for (let k = 0; k < 40 && !name; k++) { const n = pick(L.pre) + pick(L.pool) + pick(L.suf); if (!used.has(n)) name = n; }
  if (!name) name = L.fb + ri(100, 999);
  used.add(name); return name;
}
function getTierBoard(force, now) {
  const S = G.S; syncWeek(S, now);
  const nowMs = now || Date.now();
  const w = weekKeyOf(nowMs), wk = w.key;
  const tb = Math.floor(nowMs / 60000);   // 第 123 批：天梯人机数据动态化 —— 每 60 秒一个刷新桶，人机 RP 随真实时间平滑波动
  const stamp = wk + '|' + S.name + '|' + (S.rp || 0) + '|' + S.totalXP + '|' + S.char.outfit + '|' + S.char.gender + '|' + tb;
  if (!force && _tierBoardCache && _tierBoardCache.stamp === stamp) return _tierBoardCache;
  const seed = (parseInt(wk.slice(1), 10) || 1) * 6151 + 31193;
  const rng = mulberry32(seed);
  const ri = (a, b) => a + Math.floor(rng() * (b - a + 1));
  const pick = arr => arr[Math.floor(rng() * arr.length)];
  const used = new Set([S.name]), list = [];
  const langs = ['zh', 'zh', 'zh', 'zh', 'zh', 'en', 'ja', 'es', 'ru', 'py'];
  for (let i = 0; i < 100; i++) {
    const lang = pick(langs), L = BOT_NAMES_BY_LANG[lang] || BOT_NAMES_BY_LANG.zh;
    const name = _boardBotName(used, rng, pick, langs, ri, L);
    const hot = i < 10;
    let rp = hot ? ri(4200, 9600) : Math.floor(rng() * rng() * 6200);
    // 第 123 批：人机 RP 动态波动（双正弦平滑漂移 + 每分钟小幅噪声），段位也随之实时升降，排名不再是死数据
    const ph = i * 1.73 + (seed % 997) * 0.017;
    const tMin = nowMs / 60000;
    const amp = hot ? 130 : 85;
    const drift = Math.sin(tMin / 11 + ph) * amp + Math.sin(tMin / 29 + ph * 2.3) * amp * 0.55 + Math.sin(tMin / 4.3 + ph * 0.7) * amp * 0.22
      + ((((Math.imul(tb, 1103515245) + Math.imul(i + 1, 12345)) >>> 8) % 1000) / 1000 - 0.5) * 24;
    rp = Math.max(0, Math.min(9999, Math.round(rp + drift)));
    const t = tierOf(rp);
    const lv = hot ? ri(180, 460) : 1 + Math.floor(rng() * rng() * 160);
    const kd = Math.round((0.55 + rng() * rng() * 2.7) * 100) / 100;
    const matches = Math.max(1, Math.min(320, Math.round(rp / (8 + rng() * 16))));
    list.push({
      name, lang, isPlayer: false, gender: rng() < 0.46 ? 'female' : 'male', outfit: Math.floor(rng() * OUTFITS.length),
      level: lv, rankName: rankNameOf(lv), tierLabel: t.name + ' ' + t.div, tierColor: t.color, rp, kd, matches,
      value: rp, unit: 'RP', card: Math.floor(rng() * PUBLIC_CARDS.length)
    });
  }
  const pt = tierOf(S.rp || 0), pr = rankFromXP(S.totalXP);
  const me = {
    name: S.name, lang: 'zh', isPlayer: true, gender: S.char.gender, outfit: S.char.outfit, level: pr.rank, rankName: pr.name,
    tierLabel: pt.name + ' ' + pt.div, tierColor: pt.color, rp: S.rp || 0, kd: Math.round((S.deaths > 0 ? S.kills / S.deaths : S.kills || 0) * 100) / 100,
    matches: S.rankedMatches || 0, value: S.rp || 0, unit: 'RP', card: S.loadout.card
  };
  list.sort((a, b) => b.rp - a.rp || a.name.localeCompare(b.name));
  let idx = list.findIndex(x => x.rp < me.rp || (x.rp === me.rp && (x.kd || 0) < (me.kd || 0))); if (idx < 0) idx = list.length;
  list.splice(idx, 0, me);
  list.forEach((x, i) => { x.rankPos = i + 1; });
  _tierBoardCache = { week: wk, stamp, list, meRank: idx + 1, size: list.length, player: me, metric: null, w, dynamic: true, bucket: tb };
  return _tierBoardCache;
}
G.getTierBoard = getTierBoard;
function getRandomKillBoard(force, now) {
  const S = G.S; syncWeek(S, now);
  const w = weekKeyOf(now || Date.now()), wk = w.key;
  const wi = parseInt(wk.slice(1), 10) || 1;
  const mi = ((wi % RB_METRICS.length) + RB_METRICS.length) % RB_METRICS.length, metric = RB_METRICS[mi];
  const st = S.stats || {};
  const pVal = metric.key === 'headshots' ? (S.headshots || 0) : metric.key === 'sniper' ? (st.sniperKills || 0) : metric.key === 'dom' ? (st.domCaptures || 0) : metric.key === 'streak' ? (S.bestStreak || 0) : Math.round((S.deaths > 0 ? S.kills / S.deaths : S.kills || 0) * 100) / 100;
  const stamp = wk + '|' + metric.key + '|' + S.name + '|' + pVal + '|' + S.rp + '|' + S.char.outfit + '|' + S.char.gender;
  if (!force && _rbBoardCache && _rbBoardCache.stamp === stamp) return _rbBoardCache;
  const seed = (wi * 9973 + (mi + 1) * 4441 + 7717) >>> 0;
  const rng = mulberry32(seed);
  const ri = (a, b) => a + Math.floor(rng() * (b - a + 1));
  const pick = arr => arr[Math.floor(rng() * arr.length)];
  const used = new Set([S.name]), list = [];
  const langs = ['zh', 'zh', 'zh', 'zh', 'zh', 'en', 'ja', 'es', 'ru', 'py'];
  for (let i = 0; i < 100; i++) {
    const lang = pick(langs), L = BOT_NAMES_BY_LANG[lang] || BOT_NAMES_BY_LANG.zh;
    const name = _boardBotName(used, rng, pick, langs, ri, L);
    const hot = i < 8;
    const lv = hot ? ri(160, 420) : 1 + Math.floor(rng() * rng() * 155);
    const rp = hot ? ri(2400, 8200) : Math.floor(rng() * rng() * 5400);
    const t = tierOf(rp), kd = Math.round((0.55 + rng() * rng() * 2.6) * 100) / 100;
    let value;
    if (metric.key === 'kd') value = Math.round((0.5 + rng() * rng() * 3.1) * 100) / 100;
    else if (metric.key === 'streak') value = Math.max(1, Math.round((2 + rng() * rng() * 22) * (hot ? 1.5 : 1)));
    else { const rawK = hot ? ri(380, 900) - Math.floor(rng() * 120) : 14 + Math.floor(rng() * rng() * 660); value = Math.max(1, Math.round(rawK * metric.base)); }
    const matches = Math.max(1, Math.min(260, Math.round((metric.key === 'kd' ? 30 : value) / (2.2 + rng() * 4))));
    list.push({
      name, lang, isPlayer: false, gender: rng() < 0.46 ? 'female' : 'male', outfit: Math.floor(rng() * OUTFITS.length),
      level: lv, rankName: rankNameOf(lv), tierLabel: t.name + ' ' + t.div, rp, kd, matches,
      value, unit: metric.unit, card: Math.floor(rng() * PUBLIC_CARDS.length)
    });
  }
  const pt = tierOf(S.rp || 0), pr = rankFromXP(S.totalXP);
  const me = {
    name: S.name, lang: 'zh', isPlayer: true, gender: S.char.gender, outfit: S.char.outfit, level: pr.rank, rankName: pr.name,
    tierLabel: pt.name + ' ' + pt.div, rp: S.rp || 0, kd: Math.round((S.deaths > 0 ? S.kills / S.deaths : S.kills || 0) * 100) / 100,
    matches: S.matches || 0, value: pVal, unit: metric.unit, card: S.loadout.card
  };
  list.sort((a, b) => b.value - a.value || a.name.localeCompare(b.name));
  let idx = list.findIndex(x => x.value < me.value || (x.value === me.value && (x.kd || 0) < (me.kd || 0))); if (idx < 0) idx = list.length;
  list.splice(idx, 0, me);
  list.forEach((x, i) => { x.rankPos = i + 1; });
  _rbBoardCache = { week: wk, stamp, list, meRank: idx + 1, size: list.length, player: me, metric, metricIdx: mi, w };
  return _rbBoardCache;
}
G.getRandomKillBoard = getRandomKillBoard;

/* ============================================================
   第 48 批：大厅排行榜 · 人机完整档案（点击任意人机卡片查看）
   - 数据按「榜单类型 + 周 key + 名次 + 昵称」做确定性随机：同一周同一人稳定，
     不同人不同，下周整批换新；全部由种子随机生成，不是写死的假数据。
   - 与卡片保持一致：等级 level / 军衔 rankName / 段位 rp / K/D（四舍五入 2 位）/ 场次匹配。
   - K/D = totalKills / totalDeaths（总击杀 / 总阵亡），保证档案算出来和卡片一致。
   ============================================================ */
let _botProfileCache = {}, _botProfileCacheWeek = '';
function _botProfileHash(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h >>> 0;
}
const BOT_LANG_NAMES = { zh: '中文', en: 'English', ja: '日本語', es: 'Español', ru: 'Русский', py: '中文' };
function getBotProfile(x, kind, wk) {
  if (!x || x.isPlayer) return null;
  kind = (kind === 1 || kind === '1') ? 1 : ((kind === 2 || kind === '2') ? 2 : 0);
  if (!wk) {
    try { wk = (kind === 1 ? getTierBoard() : kind === 2 ? getRandomKillBoard() : getWeeklyBoard()).week; } catch (e) { wk = 'W?'; }
  }
  if (_botProfileCacheWeek !== wk) { _botProfileCache = {}; _botProfileCacheWeek = wk; }
  const key = wk + '|' + kind + '|' + (x.rankPos || 0) + '|' + x.name;
  if (_botProfileCache[key]) return _botProfileCache[key];

  const rng = mulberry32(_botProfileHash(key));
  const ri = (a, b) => a + Math.floor(rng() * (b - a + 1));
  const rf = (a, b) => a + rng() * (b - a);
  const pick = arr => arr[Math.floor(rng() * arr.length)];

  const lv = Math.max(1, Math.round(Number(x.level) || 1));
  const kd = Math.max(0.15, Math.round(Math.max(0.2, Number(x.kd) || rf(0.6, 2.4)) * 100) / 100);
  const rp = Math.max(0, Math.round(Number(x.rp) || 0));
  const tier = tierOf(rp);
  const tierLabel = tier.name + ' ' + tier.div;

  // —— 与榜单卡片对齐的 K/D、总击杀、总阵亡、场次 ——
  const weeklyKills = (typeof x.kills === 'number') ? Math.max(0, Math.round(x.kills)) : ri(8, 220);
  const totalDeaths = Math.max(120, Math.round((Math.max(weeklyKills, kd * 55) * rf(1.15, 3.1)) / kd));
  let totalKills = Math.max(weeklyKills, Math.round(kd * totalDeaths));
  // 微调：确保档案里「总击杀 / 总阵亡」四舍五入后严格等于卡片 K/D（浮点边角也兜住）
  for (let g = 0; g < 8; g++) {
    const rk = Math.round((totalKills / totalDeaths) * 100) / 100;
    if (rk === kd) break;
    if (rk < kd) totalKills++;
    else { totalDeaths++; totalKills = Math.max(weeklyKills, Math.round(kd * totalDeaths)); }
  }
  const avgK = rf(10.5, 23.5);
  const boardMatches = Math.max(0, Math.round(Number(x.matches) || 0));
  const matches = Math.max(boardMatches, 8, Math.round(totalKills / avgK));
  const wins = Math.max(1, Math.min(matches, Math.round(matches * rf(0.36, 0.68))));
  const draws = Math.min(4, ri(0, 2), Math.max(0, matches - wins));
  const winRate = wins / matches * 100;

  const headshots = Math.min(totalKills, Math.max(0, Math.round(totalKills * rf(0.16, 0.43))));
  const hsRate = totalKills ? headshots / totalKills * 100 : 0;
  const shotsHit = Math.max(totalKills, Math.round(totalKills * rf(2.2, 4.2)));
  const wantAcc = rf(19, 49);
  const shotsFired = Math.max(shotsHit, Math.round(shotsHit / (wantAcc / 100)));
  const accuracy = shotsHit / shotsFired * 100;

  const assists = Math.round(totalKills * rf(0.14, 0.52));
  const bestStreak = ri(3, 30);
  const bestWinStreak = ri(2, 16);
  const rankedMatches = Math.min(matches, Math.max(1, Math.round(matches * rf(0.28, 0.82))));
  const rankedWins = Math.min(rankedMatches, Math.max(1, Math.round(rankedMatches * (wins / matches) * rf(0.86, 1.14))));
  const totalScore = Math.round(matches * rf(2300, 5300));
  const domCaptures = Math.round(rankedMatches * rf(0.3, 1.75));
  const bombPlants = Math.round(matches * rf(0.05, 0.34));
  const bombDefuses = Math.round(matches * rf(0.02, 0.22));
  const confirms = Math.round(totalKills * rf(0.16, 0.52));
  const tasksDone = Math.round(matches * rf(0.45, 2.35));
  const timePlayed = Math.round(matches * ri(320, 610));
  const bestWave = ri(2, 27);
  const doubleXpMatches = Math.round(matches * rf(0.08, 0.52));
  const stanceKills = Math.round(totalKills * rf(0.1, 0.46));

  const cardsMax = Math.max(1, PUBLIC_CARDS.length), achMax = Math.max(1, ACHS.length);
  const cardsUn = Math.min(cardsMax, ri(6, cardsMax));
  const achDone = Math.min(achMax, ri(2, achMax));
  const cp = ri(80, 12800), boxes = ri(0, 9), cratesTotal = ri(0, 66), drawCount = ri(0, 38);

  // —— 本赛季 / 排位信息 ——
  const sea = (G.seasonOf ? G.seasonOf() : null);
  const peakRp = Math.max(rp, Math.round(rp * rf(0.9, 1.35) + ri(0, 600)));
  const peakTier = tierOf(peakRp);
  const seasonText = sea
    ? ((sea.id || 'S1') + '/' + (sea.total || 6) + ' · ' + (sea.name || '赛季') + ' · 最高 ' + peakTier.name + ' ' + peakTier.div + (typeof sea.daysLeft === 'number' ? ' · 剩 ' + sea.daysLeft + ' 天' : ''))
    : ('最高 ' + peakTier.name + ' ' + peakTier.div);

  // —— 常用武器 TOP3（非近战）——
  const wpool = WEAPONS.filter(w => w && w.cls !== '近战' && !w.melee);
  const wTop = [], wUsed = {};
  for (let i = 0, guard = 0; i < 3 && guard < 40; guard++) {
    const w = pick(wpool); if (!w || wUsed[w.id]) continue;
    wUsed[w.id] = 1;
    const share = i === 0 ? rf(0.42, 0.72) : i === 1 ? rf(0.18, 0.32) : rf(0.07, 0.15);
    wTop.push({ name: w.name, n: Math.max(1, Math.round(totalKills * share)) });
    i++;
  }
  // —— 常用模式 TOP3 ——
  const mpool = MODES.filter(m => m && m.id !== 'gg');
  const mTop = [], mUsed = {};
  for (let i = 0, guard = 0; i < 3 && guard < 40; guard++) {
    const m = pick(mpool); if (!m || mUsed[m.id]) continue;
    mUsed[m.id] = 1;
    const share = i === 0 ? rf(0.3, 0.46) : i === 1 ? rf(0.17, 0.28) : rf(0.08, 0.16);
    mTop.push({ name: m.name, n: Math.max(1, Math.round(matches * share)) });
    i++;
  }

  // —— 最近 6 场对战记录（随机时间、模式、地图、胜负、击杀）——
  const recent = [];
  const mlist = MODES.filter(m => m && m.id !== 'gg');
  const maplist = (typeof MAPS !== 'undefined' && MAPS.length) ? MAPS : [{ name: '训练场' }];
  let ts = Date.now() - ri(1, 9) * 3600 * 1000;
  let streakW = 0;
  for (let i = 0; i < 6; i++) {
    const md = pick(mlist), mp = pick(maplist);
    const isDraw = rng() < 0.045;
    const win = isDraw ? false : rng() < 0.57;
    if (win) streakW++; else streakW = 0;
    const k = ri(5, 38), d = Math.max(2, Math.round(k / rf(0.75, 2.2))), a = ri(0, 12);
    const sc = ri(1100, 5400), dur = ri(210, 570);
    recent.push({
      id: 'bot_' + i, mode: md.id, modeName: md.name, mapName: mp.name, win, draw: isDraw,
      ranked: rng() < 0.42, training: false, k, d, a, scoreText: '击杀 ' + k + ' · 得分 ' + sc,
      dur, ts
    });
    ts -= ri(2, 30) * 3600 * 1000;
  }

  const need = Math.max(1, xpNeed(lv));
  const profile = {
    bot: true, name: x.name, lang: x.lang || 'zh', langName: BOT_LANG_NAMES[x.lang] || (x.lang || '中文'),
    gender: x.gender || 'male', outfit: x.outfit, card: ((Number(x.card) || 0) % Math.max(1, PUBLIC_CARDS.length) + Math.max(1, PUBLIC_CARDS.length)) % Math.max(1, PUBLIC_CARDS.length),
    level: lv, rankName: x.rankName || rankNameOf(lv), tierLabel, tierColor: tier.color || '#5ab0ff',
    rp, kd, totalKills, totalDeaths, weeklyKills, weeklyMatches: boardMatches, matches, wins, draws, losses: Math.max(0, matches - wins - draws),
    winRate, headshots, hsRate, accuracy, shotsHit, shotsFired, assists, bestStreak, bestWinStreak,
    rankedMatches, rankedWins, rankedWinRate: rankedMatches ? rankedWins / rankedMatches * 100 : 0,
    totalScore, domCaptures, bombPlants, bombDefuses, confirms, tasksDone, timePlayed, bestWave,
    doubleXpMatches, stanceKills, cardsUn, achDone, cp, boxes, cratesTotal, drawsTotal: drawCount,
    exp: { into: ri(0, need - 1), need }, seasonText, peakRp, peakTierLabel: peakTier.name + ' ' + peakTier.div,
    boardRank: x.rankPos || 0, boardKind: kind, boardValue: (typeof x.value === 'number' ? x.value : (kind === 1 ? rp : weeklyKills)),
    boardUnit: x.unit || (kind === 1 ? 'RP' : '击杀'),
    wTop, mTop, recent, week: wk
  };
  _botProfileCache[key] = profile;
  return profile;
}
G.getBotProfile = getBotProfile;
G.BOT_LANG_NAMES = BOT_LANG_NAMES;

/* ------------------------------ 每日任务 ------------------------------ */
const TASK_POOL = [
  { key: 'kills', label: '完成 20 次击杀', target: 20, reward: 420, metric: 'kills' },
  { key: 'headshots', label: '完成 5 次爆头击杀', target: 5, reward: 460, metric: 'headshots' },
  { key: 'wins', label: '赢得 1 场战斗', target: 1, reward: 520, metric: 'wins' },
  { key: 'matches', label: '完成 3 场战斗', target: 3, reward: 380, metric: 'matches' },
  { key: 'domCaptures', label: '占领 3 次据点', target: 3, reward: 480, metric: 'domCaptures' },
  { key: 'knifeKills', label: '使用近战武器击杀 2 人', target: 2, reward: 450, metric: 'knifeKills' },
  { key: 'streak', label: '达成 4 连杀', target: 4, reward: 450, metric: 'streak' },
  { key: 'sniperKills', label: '使用狙击枪击杀 5 人', target: 5, reward: 470, metric: 'sniperKills' },
  { key: 'pistolKills', label: '使用手枪击杀 3 人', target: 3, reward: 430, metric: 'pistolKills' },
  { key: 'grenadeKills', label: '手雷造成 1 次击杀', target: 1, reward: 400, metric: 'grenadeKills' }
];
function todayStr(ts) {
  const d = new Date(ts == null ? Date.now() : ts);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function ensureDaily() {
  const today = todayStr();
  if (G.S.daily.date !== today || !Array.isArray(G.S.daily.items) || G.S.daily.items.length !== 3) {
    const pool = TASK_POOL.slice();
    const picked = [];
    for (let i = 0; i < 3 && pool.length; i++) {
      const k = Math.floor(Math.random() * pool.length);
      picked.push(pool.splice(k, 1)[0]);
    }
    G.S.daily = {
      date: today,
      counters: {},
      items: picked.map(t => ({ key: t.key, label: t.label, target: t.target, reward: t.reward, metric: t.metric, progress: 0, claimed: false }))
    };
    G.S.matchesToday = 0;
    persist();
  }
  if (!G.S.daily.counters) G.S.daily.counters = {};
  return G.S.daily;
}
G.ensureDaily = ensureDaily;
function addDaily(metric, amount) {
  const d = ensureDaily();
  if (amount === undefined) amount = 1;
  d.counters[metric] = (d.counters[metric] || 0) + amount;
  d.items.forEach(it => {
    if (it.metric !== metric) return;
    it.progress = Math.min(it.target, d.counters[metric]);
  });
  /* 第 125 批：同一套计数同步累加到每周挑战 */
  try { addWeekly(metric, amount); } catch (e) { }
}
G.addDaily = addDaily;
/* ------------------------------ 第 125 批：每周挑战（周常任务） ------------------------------ */
const WEEK_TASK_POOL = [
  { key: 'wk_kills', label: '本周完成 150 次击杀', target: 150, metric: 'kills', cp: 160, tokens: 1 },
  { key: 'wk_wins', label: '本周赢得 8 场战斗', target: 8, metric: 'wins', cp: 200, box: 1 },
  { key: 'wk_matches', label: '本周完成 15 场战斗', target: 15, metric: 'matches', cp: 120, box: 1 },
  { key: 'wk_headshots', label: '本周完成 40 次爆头击杀', target: 40, metric: 'headshots', cp: 160 },
  { key: 'wk_dom', label: '本周占领 15 次据点', target: 15, metric: 'domCaptures', cp: 160, tokens: 1 },
  { key: 'wk_sniper', label: '本周使用狙击枪击杀 25 人', target: 25, metric: 'sniperKills', cp: 150 },
  { key: 'wk_pistol', label: '本周使用手枪击杀 20 人', target: 20, metric: 'pistolKills', cp: 140 },
  { key: 'wk_score', label: '本周累计据点/热点得分 1000 分', target: 1000, metric: 'score', cp: 150, box: 1 },
  { key: 'wk_grenade', label: '本周用手雷击杀 6 人', target: 6, metric: 'grenadeKills', cp: 140 },
  { key: 'wk_knife', label: '本周完成 30 次近战击杀', target: 30, metric: 'knifeKills', cp: 140 }
];
function ensureWeekly() {
  const S = G.S; const wk = weekKeyOf().key;
  if (!S.weekly || S.weekly.week !== wk || !Array.isArray(S.weekly.items) || S.weekly.items.length !== 3) {
    // 用周编号做确定性种子：同一周内所有玩家拿到同一组 3 个周常任务
    let seed = ((parseInt(String(wk).replace(/[^0-9]/g, ''), 10) || 1) * 7919 + 104729) & 0x7fffffff;
    const rnd = () => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
    const pool = WEEK_TASK_POOL.slice(); const picked = [];
    for (let i = 0; i < 3 && pool.length; i++) { const k = Math.floor(rnd() * pool.length); picked.push(pool.splice(k, 1)[0]); }
    S.weekly = { week: wk, counters: {},
      items: picked.map(t => ({ key: t.key, label: t.label, target: t.target, metric: t.metric, cp: t.cp || 0, box: t.box || 0, tokens: t.tokens || 0, progress: 0, claimed: false })) };
    persist();
  }
  if (!S.weekly.counters) S.weekly.counters = {};
  return S.weekly;
}
function addWeekly(metric, amount) {
  const w = ensureWeekly();
  w.counters[metric] = (w.counters[metric] || 0) + amount;
  w.items.forEach(it => { if (it.metric === metric) it.progress = Math.min(it.target, w.counters[metric]); });
}
G.ensureWeekly = ensureWeekly;
G.claimWeekly = function (i) {
  const w = ensureWeekly(); const it = w.items[parseInt(i, 10)];
  if (!it || it.claimed || it.progress < it.target) return { ok: false, msg: '该周常任务尚未完成' };
  it.claimed = true;
  const items = [];
  if (it.cp) items.push({ icon: '💎', label: 'CP 点数', kind: 'cp', amount: it.cp });
  if (it.box) items.push({ icon: '📦', label: '军需箱', kind: 'box', amount: it.box });
  if (it.tokens) items.push({ icon: '🔥', label: '双倍经验卡', kind: 'tokens', amount: it.tokens });
  const texts = applyReward({ items });
  persist();
  return { ok: true, texts: texts.join(' · ') };
};
G.weeklyResetInfo = function (now) {
  const w = weekKeyOf(now || Date.now());
  return { week: w.key, daysLeft: w.daysLeft, end: w.end };
};

/* ------------------------------ 成就 ------------------------------ */
const ACHS = [
  { id: 'first_blood', name: '首杀', icon: '☠', desc: '完成第一次击杀', check: s => s.kills >= 1 },
  { id: 'kills50', name: '战场收割者', icon: '✚', desc: '累计击杀 20 人', check: s => s.kills >= 20 },
  { id: 'kills300', name: '铁血战将', icon: '★', desc: '累计击杀 120 人', check: s => s.kills >= 120 },
  { id: 'head50', name: '神枪手', icon: '◎', desc: '累计爆头 20 次', check: s => s.headshots >= 20 },
  { id: 'streak10', name: '连杀之神', icon: '⚡', desc: '单局达成 6 连杀', check: s => s.bestStreak >= 6 },
  { id: 'win1', name: '首胜', icon: '⚑', desc: '赢得第一场胜利', check: s => s.wins >= 1 },
  { id: 'win15', name: '常胜将军', icon: '♜', desc: '累计获胜 6 场', check: s => s.wins >= 6 },
  { id: 'streak15', name: '连杀狂人', icon: '⚡', desc: '单局达成 10 连杀', check: s => s.bestStreak >= 10 },
  { id: 'kills600', name: '传奇射手', icon: '★', desc: '累计击杀 250 人', check: s => s.kills >= 250 },
  { id: 'gold', name: '黄金战士', icon: '◆', desc: '排位达到黄金段位', check: s => tierOf(s.rp).idx >= 2 },
  { id: 'plat', name: '白金指挥', icon: '✦', desc: '排位达到白金段位', check: s => tierOf(s.rp).idx >= 3 },
  { id: 'sniper20', name: '狙击大师', icon: '⌖', desc: '狙击枪累计击杀 10 人', check: s => s.stats.sniperKills >= 10 },
  { id: 'pistol15', name: '手枪王者', icon: '⌐', desc: '手枪累计击杀 8 人', check: s => s.stats.pistolKills >= 8 },
  { id: 'knife5', name: '近战处决', icon: '†', desc: '匕首击杀 3 人', check: s => s.stats.knifeKills >= 3 },
  { id: 'dom20', name: '据点之王', icon: '⬢', desc: '累计占领据点 8 次', check: s => s.stats.domCaptures >= 8 },
  { id: 'bomb3', name: '爆破专家', icon: '✹', desc: '安放炸弹 2 次', check: s => s.stats.bombPlants >= 2 },
  { id: 'gg', name: '军备全通', icon: '☰', desc: '通关军备竞赛', check: s => s.stats.ggWins >= 1 },
  { id: 'rankmax', name: '战区元帅', icon: '♛', desc: '军衔达到元帅', check: s => rankFromXP(s.totalXP).rank >= MAX_RANK },
  { id: 'task10', name: '任务狂人', icon: '✓', desc: '领取 5 个每日任务奖励', check: s => s.stats.tasksDone >= 5 },
  { id: 'kits', name: '百搭枪械师', icon: '⚙', desc: '使用 4 种不同武器取得击杀', check: s => Object.keys(s.stats.weaponKills || {}).length >= 4 },
  /* ---- 第 7 批新增 10 个成就（门槛友好，随玩法自然解锁） ---- */
  { id: 'n_first_match', name: '初上战场', icon: '➤', desc: '完成 1 场对局', check: s => s.matches >= 1 },
  { id: 'n_5matches', name: '身经百战', icon: '⚔', desc: '累计完成 5 场对局', check: s => s.matches >= 5 },
  { id: 'n_assist5', name: '最佳拍档', icon: '✋', desc: '累计助攻 5 次', check: s => (s.stats.assists || 0) >= 5 },
  { id: 'n_score', name: '战场之星', icon: '✪', desc: '累计得分达到 3000', check: s => (s.stats.totalScore || 0) >= 3000 },
  { id: 'n_stance3', name: '伏击专家', icon: '▽', desc: '在蹲下 / 匍匐姿态下累计击杀 3 人', check: s => (s.stats.stanceKills || 0) >= 3 },
  { id: 'n_meta3', name: '金库大亨', icon: '💰', desc: '累计获得 5000 CP 点数', check: s => (s.cpTotal || 0) >= 5000 },
  { id: 'n_stance', name: '战术卧倒', icon: '▽', desc: '在蹲下 / 匍匐姿态下完成 1 次击杀', check: s => (s.stats.stanceKills || 0) >= 1 },
  { id: 'n_credit', name: '百战老兵', icon: '⚔', desc: '累计完成 20 场对局', check: s => (s.matches || 0) >= 20 },
  { id: 'n_war10', name: '大战场勇士', icon: '⛺', desc: '在大战场模式累计击杀 10 人', check: s => (s.stats.warKills || 0) >= 10 },
  { id: 'n_modes4', name: '全能战士', icon: '❖', desc: '体验过 4 种不同模式', check: s => Object.keys(s.stats.modePlays || {}).length >= 4 }
];
/* 第 98 批：新增 100 个不重复的简单成就（5 大方向 × 20 档，门槛从低到高，全部唯一 id / 名称 / 条件） */
const ACH_EXTRA_98 = [];
(function () {
  const roman = ['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII','XIII','XIV','XV','XVI','XVII','XVIII','XIX','XX'];
  const defs = [
    { key: 'kills',   prefix: '猎隼新星', icon: '☠', unit: '累计击杀', vals: [3,4,6,8,10,14,18,25,30,40,50,60,75,90,110,140,170,200,250,300], get: s => s.kills || 0 },
    { key: 'matches', prefix: '战场旅人', icon: '➤', unit: '累计完成对局', vals: [2,3,4,6,8,10,12,15,18,22,26,30,35,40,50,60,70,80,100,120], get: s => s.matches || 0 },
    { key: 'wins',    prefix: '凯旋之路', icon: '⚑', unit: '累计获胜', vals: [2,3,4,5,7,9,11,14,17,20,24,28,32,36,42,48,55,65,75,90], get: s => s.wins || 0 },
    { key: 'heads',   prefix: '精准之眼', icon: '◎', unit: '累计爆头', vals: [2,4,6,8,10,14,16,24,30,38,46,55,65,75,90,110,130,160,200,250], get: s => s.headshots || 0 },
    { key: 'score',   prefix: '荣耀勋章', icon: '★', unit: '累计得分达到', vals: [4000,5000,6000,8000,10000,12500,15000,18000,21000,25000,30000,36000,42000,50000,60000,72000,85000,100000,120000,150000], get: s => (s.stats && s.stats.totalScore) || 0 }
  ];
  defs.forEach(d => {
    d.vals.forEach((v, i) => {
      ACH_EXTRA_98.push({
        id: 's98_' + d.key + '_' + (i + 1),
        name: d.prefix + ' ' + roman[i],
        icon: d.icon,
        desc: d.unit + ' ' + v + (d.key === 'matches' ? ' 场' : (d.key === 'wins' ? ' 场' : (d.key === 'kills' || d.key === 'heads' ? ' 人' : ''))),
        check: s => d.get(s) >= v
      });
    });
  });
})();
ACHS.push.apply(ACHS, ACH_EXTRA_98);
G.ACHS = ACHS;
G.ACH_EXTRA_98 = ACH_EXTRA_98;
function checkAchs() {
  const out = [];
  const S = G.S;
  if (!Array.isArray(S.achNew)) S.achNew = [];
  if (!Array.isArray(S.achQueue)) S.achQueue = [];
  ACHS.forEach(a => {
    if (S.ach[a.id]) return;
    let ok = false;
    try { ok = !!a.check(S); } catch (e) { ok = false; }
    if (ok) {
      S.ach[a.id] = true; out.push(a);
      if (S.achNew.indexOf(a.id) < 0) S.achNew.push(a.id);
      if (S.achQueue.indexOf(a.id) < 0) S.achQueue.push(a.id);
    }
  });
  if (out.length) persist();
  return out;
}
G.checkAchs = checkAchs;

/* ------------------------------ 音效（WebAudio 合成） ------------------------------ */
const AUD = { ctx: null, noise: null, master: null, ready: false, muted: false, _lastResumeT: 0, _bound: false, _lastClass: {}, _secT: 0, _secN: 0, _secSpatial: 0, stats: { played: 0, dropped: 0, resumes: 0, recreated: 0 } };
G.AUD = AUD;   // 第 79 批：暴露音频总线（音量 / 音乐淡出调试与验收用）
/* 第 110 批：音频恢复 —— 手机切后台 / 锁屏 / 来电打断后 AudioContext 会变 suspended 或 interrupted（iOS），
   原逻辑只在按钮点击时 resume 且不处理 interrupted，大战场长时间对局容易整局无声。
   audioResume 统一处理 suspended / interrupted / closed，并对 resume 调用做节流。 */
function audioResume(force) {
  const A = AUD;
  if (!A.ctx) return false;
  let st = ''; try { st = A.ctx.state; } catch (e) { return false; }
  if (st === 'closed') {
    try { A.ctx = null; A.master = null; A.noise = null; A.ready = false; } catch (e) { }
    A.stats.recreated++;
    audioInit();
    return !!(A.ctx && A.ctx.state === 'running');
  }
  if (st === 'running') return true;
  const nowMs = (typeof performance !== 'undefined' ? performance.now() : Date.now());
  if (!force && nowMs - (A._lastResumeT || 0) < 700) return false;
  A._lastResumeT = nowMs;
  try {
    const p = A.ctx.resume();
    if (p && typeof p.then === 'function') p.then(() => { A.stats.resumes++; }).catch(() => { });
    else A.stats.resumes++;
  } catch (e) { }
  return false;
}
G.audioResume = audioResume;
function bindAudioRecovery() {
  if (AUD._bound || typeof document === 'undefined' || typeof window === 'undefined') return;
  AUD._bound = true;
  const kick = () => { try { if (AUD.ctx && AUD.ctx.state !== 'running') audioResume(true); } catch (e) { } };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    kick();
    if (G.Music && G.Music.playing) { try { G.Music.ensure(); } catch (e) { } }
  });
  window.addEventListener('focus', kick);
  window.addEventListener('pageshow', kick);
  document.addEventListener('pointerdown', kick, true);
  document.addEventListener('touchstart', kick, { capture: true, passive: true });
  document.addEventListener('keydown', kick, true);
}
G.bindAudioRecovery = bindAudioRecovery;
function audioInit() {
  bindAudioRecovery();
  if (AUD.ctx) {
    try { if (AUD.ctx.state === 'closed') { AUD.ctx = null; AUD.master = null; AUD.noise = null; AUD.ready = false; AUD.stats.recreated++; } } catch (e) { AUD.ctx = null; AUD.master = null; AUD.ready = false; }
    if (AUD.ctx) { audioResume(true); return; }
  }
  try {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    AUD.ctx = new C();
    AUD.master = AUD.ctx.createGain();
    // 第 79 批：主增益按「设置 → 🔊 音量大小」（0–100，默认 100）缩放；全部音效与背景音乐统一经过 AUD.master
    AUD.master.gain.value = 0.85 * (G.volumePercent ? G.volumePercent() : 100) / 100;
    AUD.master.connect(AUD.ctx.destination);
    const len = Math.floor(AUD.ctx.sampleRate * 0.6);
    const buf = AUD.ctx.createBuffer(1, len, AUD.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    AUD.noise = buf;
    AUD.ready = true;
    if (AUD.ctx.state !== 'running') { try { const p = AUD.ctx.resume(); if (p && p.catch) p.catch(() => { }); } catch (e) { } }
  } catch (e) { AUD.ready = false; }
}
G.audioInit = audioInit;
/* 第 79 批：音量大小（设置 → 🔊 音量大小 0–100，默认 100）—— 统一缩放 AUD.master（枪声 / 音效 / 音乐） */
G.MASTER_BASE_GAIN = 0.85;
G.volumePercent = function () {
  const v = (G.S && G.S.settings && typeof G.S.settings.volume === 'number' && isFinite(G.S.settings.volume)) ? G.S.settings.volume : 100;
  return Math.max(0, Math.min(100, Math.round(v)));
};
G.setVolume = function (v) {
  v = Math.max(0, Math.min(100, Math.round(+v || 0)));
  if (G.S && G.S.settings) G.S.settings.volume = v;
  if (AUD.master) { try { AUD.master.gain.value = G.MASTER_BASE_GAIN * v / 100; } catch (e) {} }
  return v;
};
G.applyVolume = function () { return G.setVolume(G.volumePercent()); };
function noiseBurst(vol, dur, f1, f2, type, freqEnd) {
  if (!AUD.ready || AUD.muted || !AUD.ctx || AUD.ctx.state !== 'running') return;
  try {
    const c = AUD.ctx, src = c.createBufferSource(), g = c.createGain(), fl = c.createBiquadFilter();
    src.buffer = AUD.noise;
    fl.type = type || 'bandpass';
    fl.frequency.setValueAtTime(f1, c.currentTime);
    if (freqEnd) fl.frequency.exponentialRampToValueAtTime(freqEnd, c.currentTime + dur);
    fl.Q.value = 1.1;
    g.gain.setValueAtTime(vol, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    src.connect(fl); fl.connect(g); g.connect(AUD.bus || AUD.master);
    src.onended = () => { try { src.disconnect(); fl.disconnect(); g.disconnect(); } catch (e) { } };   // 第 110 批：播完立即断开，避免长时对局节点堆积
    src.start(); src.stop(c.currentTime + dur + 0.02);
  } catch (e) { }
}
/* 第 39 批：每把武器独立枪声 —— 由武器 id 哈希 + 枪系派生唯一音色参数（低频/高频/枪体/尾音/机械声），玩家与人机共用 */
function gunSoundProfile(wid) {
  const id = String(wid || 'm4a1');
  let h = 2166136261 >>> 0;
  for (let i = 0; i < id.length; i++) { h ^= id.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  const w = (typeof WMAP !== 'undefined' && WMAP[id]) || null, cls = w ? (w.cls || '') : '';
  const _vi = (w && w._vi != null) ? w._vi : 0; h = (h ^ Math.imul(_vi + 1, 0x27d4eb2d)) >>> 0;
  const r = (n) => { let x = (h ^ Math.imul(n + 1 + _vi * 7, 0x9e3779b1)) >>> 0; x = Math.imul(x ^ (x >>> 15), 0x85ebca6b) >>> 0; x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0; return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };
  const a = r(1), b = r(2), c = r(3), d = r(4), e = r(5);
  const p = { id, cls, uid: _vi, seed: h, mechFreq: 900 + r(9) * 2100, mechDur: 0.024 + r(10) * 0.024, low: 800, lowEnd: 260, high: 2600, dur: 0.09, noiseVol: 0.48, crackVol: 0.26, body: 160, bodyEnd: 52, bodyVol: 0.2, wave: 'triangle', filter: 'bandpass', tail: 0, tailVol: 0, tailFreq: 200, click: 0.018 + d * 0.022, clickFreq: 1300 + e * 1700 };
  if (w && w.melee) {
    p.low = 1300 + a * 900; p.lowEnd = 420 + b * 300; p.high = 4200; p.dur = 0.16 + b * 0.1; p.noiseVol = 0.24; p.crackVol = 0; p.body = 0; p.bodyEnd = 0; p.bodyVol = 0; p.clickFreq = 2400 + a * 800; p.click = 0.04;
    return p;
  }
  if (cls === '狙击枪') { p.low = 480 + a * 240; p.lowEnd = 120 + b * 70; p.high = 2600 + a * 1600; p.dur = 0.2 + a * 0.1; p.noiseVol = 0.62 + b * 0.2; p.crackVol = 0.3 + c * 0.2; p.body = 90 + a * 35; p.bodyEnd = 34 + b * 14; p.bodyVol = 0.26 + c * 0.08; p.wave = 'sawtooth'; p.tail = 0.2 + a * 0.12; p.tailVol = 0.12; p.tailFreq = 260 + b * 220; }
  else if (cls === '霰弹枪') { p.low = 300 + a * 160; p.lowEnd = 80 + b * 40; p.high = 1800 + a * 900; p.dur = 0.14 + a * 0.09; p.noiseVol = 0.8 + b * 0.2; p.crackVol = 0.16 + c * 0.12; p.body = 105 + a * 30; p.bodyEnd = 38 + b * 12; p.bodyVol = 0.3 + c * 0.08; p.wave = 'triangle'; p.filter = 'lowpass'; p.tail = 0.12 + a * 0.08; p.tailVol = 0.1; p.tailFreq = 180 + b * 140; }
  else if (cls === '手枪') { p.low = 1050 + a * 500; p.lowEnd = 420 + b * 160; p.high = 3000 + a * 1600; p.dur = 0.055 + a * 0.035; p.noiseVol = 0.38 + b * 0.12; p.crackVol = 0.32 + c * 0.18; p.body = 230 + a * 70; p.bodyEnd = 85 + b * 35; p.bodyVol = 0.18 + c * 0.06; p.wave = 'square'; }
  else if (cls === '冲锋枪') { p.low = 1250 + a * 500; p.lowEnd = 520 + b * 200; p.high = 3400 + a * 1600; p.dur = 0.048 + a * 0.03; p.noiseVol = 0.34 + b * 0.12; p.crackVol = 0.28 + c * 0.15; p.body = 260 + a * 80; p.bodyEnd = 100 + b * 40; p.bodyVol = 0.15 + c * 0.05; p.wave = 'square'; }
  else if (cls === '轻机枪') { p.low = 520 + a * 220; p.lowEnd = 150 + b * 60; p.high = 2000 + a * 1200; p.dur = 0.09 + a * 0.05; p.noiseVol = 0.58 + b * 0.16; p.crackVol = 0.22 + c * 0.14; p.body = 130 + a * 40; p.bodyEnd = 45 + b * 18; p.bodyVol = 0.25 + c * 0.07; p.wave = 'sawtooth'; p.tail = 0.1 + a * 0.06; p.tailVol = 0.07; }
  else if (cls === '射手步枪') { p.low = 700 + a * 260; p.lowEnd = 220 + b * 80; p.high = 2600 + a * 1400; p.dur = 0.11 + a * 0.06; p.noiseVol = 0.5 + b * 0.15; p.crackVol = 0.3 + c * 0.16; p.body = 150 + a * 45; p.bodyEnd = 55 + b * 20; p.bodyVol = 0.22 + c * 0.06; p.wave = 'sawtooth'; p.tail = 0.12 + a * 0.07; p.tailVol = 0.08; }
  else if (cls === '火箭筒') { p.low = 420 + a * 220; p.lowEnd = 110 + b * 50; p.high = 1900 + a * 900; p.dur = 0.16 + a * 0.08; p.noiseVol = 0.7 + b * 0.18; p.crackVol = 0.1; p.body = 110 + a * 35; p.bodyEnd = 40 + b * 14; p.bodyVol = 0.32; p.wave = 'sawtooth'; p.tail = 0.2 + a * 0.1; p.tailVol = 0.12; p.tailFreq = 160 + b * 160; }
  else { p.low = 680 + a * 320; p.lowEnd = 220 + b * 110; p.high = 2400 + a * 1500; p.dur = 0.075 + a * 0.05; p.noiseVol = 0.48 + b * 0.16; p.crackVol = 0.26 + c * 0.16; p.body = 160 + a * 50; p.bodyEnd = 50 + b * 24; p.bodyVol = 0.22 + c * 0.07; p.wave = a < 0.33 ? 'triangle' : (a < 0.66 ? 'sawtooth' : 'square'); p.tail = 0.06 + a * 0.05; p.tailVol = 0.05; }
  return p;
}
G.gunSoundProfile = gunSoundProfile;
function sfx(name, opt) {
  if (!AUD.ready || AUD.muted || !G.S.settings || !G.S.settings.sfx) return;
  if (!audioResume()) { AUD.stats.dropped++; return; }
  const _nowMs = (typeof performance !== 'undefined' ? performance.now() : Date.now());
  // 第 110 批：音频负载闸门 —— 大战场 24 人长时间交火时限制每秒空间音效 / 总音效数量并节流高频循环音，
  // 避免手机 WebAudio 节点拥堵后整段静音（玩家自身无 spatial 的音效优先保留）。
  if (_nowMs - (AUD._secT || 0) >= 1000) { AUD._secT = _nowMs; AUD._secN = 0; AUD._secSpatial = 0; }
  const _spatialReq = !!(opt && opt.spatial && typeof opt.spatial.x === 'number' && typeof opt.spatial.z === 'number');
  if (_spatialReq) {
    const _slim = (G.Game && G.Game.mode === 'war') ? 14 : ((G.Game && G.Game.mode === 'armor') ? 18 : 24);
    if (AUD._secSpatial >= _slim) { AUD.stats.dropped++; return; }
    AUD._secSpatial++;
  }
  if (AUD._secN >= 40) { AUD.stats.dropped++; return; }
  AUD._secN++;
  let _cd = 0;
  if (name === 'step') _cd = 55;
  else if (name.indexOf('step') === 0) _cd = 45;
  else if (name === 'splash' || name === 'splashBig') _cd = 70;
  else if (name === 'swim') _cd = 180;   // 第 190 批：游泳划水节流
  else if (name === 'shell') _cd = 55;
  else if (name === 'engine' || name === 'heliRotor' || name === 'vehHeliRotor' || name.indexOf('vehEngine') === 0) _cd = 110;
  else if (/Mg$/.test(name) || name === 'sentryFire' || name === 'heliGun' || name === 'droneZap' || name === 'flamerFire') _cd = 42;
  else if (_spatialReq && name === 'hit') _cd = 60;
  if (_cd) {
    const lk = (name === 'engine' || name.indexOf('vehEngine') === 0) ? 'engineAll' : ((name === 'heliRotor' || name === 'vehHeliRotor') ? 'rotorAll' : name);
    const last = AUD._lastClass[lk] == null ? -1e9 : AUD._lastClass[lk];
    if (_nowMs - last < _cd) { AUD.stats.dropped++; return; }
    AUD._lastClass[lk] = _nowMs;
  }
  AUD.stats.played++;
  const c = AUD.ctx, t = c.currentTime;
  const _prevBus = AUD.bus || null;
  // 第 66 批：3D 空间音频 —— 他人 / 第三人称枪声按听者距离做真实衰减、远距离低通闷化与左右声像定位
  const sp = opt && opt.spatial;
  if (sp && typeof sp.x === 'number' && typeof sp.z === 'number') {
    const gm = (typeof Game !== 'undefined') ? Game : null;
    const pl = gm && gm.player;
    if (pl && pl.pos) {
      const dx = sp.x - pl.pos.x, dz = sp.z - pl.pos.z;
      const dist = Math.hypot(dx, dz);
      const maxD = sp.maxDist || 95, minD = sp.minDist || (name === 'gunshot' ? 2.5 : 2);
      if (dist > maxD) return;
      if (name === 'gunshot' || name === 'rocket' || name === 'boom') {
        const nowMs = (typeof performance !== 'undefined' ? performance.now() : Date.now());
        const _shotGap = (G.Game && G.Game.mode === 'war') ? 52 : 32;
        if (nowMs - (AUD._lastOtherShot || 0) < _shotGap) { AUD.stats.dropped++; return; }   // 连发限流：避免多人同时开火堆叠爆音（大战场 24 人更严格）
        AUD._lastOtherShot = nowMs;
      }
      const att = dist <= 5 ? 1 : Math.max(0.045, Math.min(0.96, Math.pow(5 / dist, 1.02) * 0.96));
      let pan = 0;
      if (dist > 0.01) {
        let rx = 1, rz = 0;
        const cam = gm && gm.camera;
        if (cam && cam.matrixWorld && cam.matrixWorld.elements) { const e = cam.matrixWorld.elements; rx = e[0]; rz = e[2]; }
        else if (pl.yaw != null) { rx = Math.cos(pl.yaw); rz = -Math.sin(pl.yaw); }
        const rl = Math.hypot(rx, rz) || 1;
        pan = Math.max(-0.85, Math.min(0.85, ((dx * rx + dz * rz) / rl / Math.max(dist, 0.001)) * 0.88 * Math.min(1, 22 / Math.max(dist, 5))));
      }
      const farK = Math.max(0, Math.min(1, (dist - 4) / Math.max(1, maxD - 4)));
      const cut = Math.max(520, 11000 * Math.pow(1 - farK, 2.2) + 380);
      try {
        const bg = c.createGain(); bg.gain.value = att;
        const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = cut; lp.Q.value = 0.55;
        let tail = lp;
        if (Math.abs(pan) > 0.02 && typeof c.createStereoPanner === 'function') { const pn = c.createStereoPanner(); pn.pan.value = pan; lp.connect(pn); tail = pn; }
        bg.connect(lp); tail.connect(AUD.bus || AUD.master);
        AUD.bus = bg;
        opt = Object.assign({}, opt, { _dist: dist, _farK: farK, _pan: pan });
      } catch (e) { AUD.bus = _prevBus; }
    }
  }
  // 第 187 批：非空间音效也支持左右声像（雷声从闪电方向传来）
  if (!_spatialReq && opt && typeof opt.pan === 'number' && Math.abs(opt.pan) > 0.01 && typeof c.createStereoPanner === 'function') {
    try {
      // 声像节点直接作为本次音效总线：后续 tone/nz 连到 panner，再输出到原总线（不能把原总线接回 panner，否则形成回授环）
      const _pn = c.createStereoPanner();
      const _p0 = Math.max(-1, Math.min(1, opt.pan));
      // 第 188 批：雷声等长音效可从起始声像缓慢漂移到另一侧（滚雷由左滚到右）
      if (typeof opt.panTo === 'number') {
        _pn.pan.setValueAtTime(_p0, c.currentTime);
        _pn.pan.linearRampToValueAtTime(Math.max(-1, Math.min(1, opt.panTo)), c.currentTime + Math.max(0.4, opt.panDur || 3.2));
      } else _pn.pan.value = _p0;
      _pn.connect(AUD.bus || AUD.master); AUD.bus = _pn;
    } catch (e) { }
  }
  // 局部辅助：任意起始时间的振荡音 / 噪声（用于换弹多段音效与新增技能音效）
  const tone = (t0, f0, f1, dur, wave, vol) => { try { const o = c.createOscillator(), g = c.createGain(); o.type = wave || 'sine'; o.frequency.setValueAtTime(f0, t0); if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur); g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(vol, t0 + Math.min(0.012, dur * 0.25)); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur); o.connect(g); g.connect(AUD.bus || AUD.master); o.onended = () => { try { o.disconnect(); g.disconnect(); } catch (e) { } }; o.start(t0); o.stop(t0 + dur + 0.03); } catch (e) {} };
  const nz = (t0, dur, vol, fq, type) => { try { const src = c.createBufferSource(), g = c.createGain(), fl = c.createBiquadFilter(); src.buffer = AUD.noise; fl.type = type || 'bandpass'; fl.frequency.setValueAtTime(fq, t0); g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur); src.connect(fl); fl.connect(g); g.connect(AUD.bus || AUD.master); src.onended = () => { try { src.disconnect(); fl.disconnect(); g.disconnect(); } catch (e) { } }; src.start(t0); src.stop(t0 + dur + 0.02); } catch (e) {} };
  // 第 188 批：真实雷声升级 —— 循环噪声长滚尾（不再被 0.6s 噪声缓冲截断）、多段涌动包络、多重重叠雷层、
  // 随机撕裂炸裂簇、低频 sub-boom + 二次谐波（手机小扬声器也能听到）、手机端 lite 精简声层
  const thR = (a, b) => a + Math.random() * (b - a);
  const thNoise = (t0, dur, vol, fq, type, q, f2, att, rate) => {
    try {
      const src = c.createBufferSource(), g = c.createGain(), fl = c.createBiquadFilter();
      src.buffer = AUD.noise; src.loop = true;
      if (rate) src.playbackRate.value = rate;
      fl.type = type || 'lowpass'; fl.Q.value = q == null ? 0.7 : q;
      fl.frequency.setValueAtTime(Math.max(24, fq), t0);
      if (f2) fl.frequency.exponentialRampToValueAtTime(Math.max(24, f2), t0 + dur);
      const a = Math.max(0.002, Math.min(att || 0.02, dur * 0.35));
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(Math.max(0.0004, vol), t0 + a);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0004, vol * 0.6), t0 + dur * 0.42);
      g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
      src.connect(fl); fl.connect(g); g.connect(AUD.bus || AUD.master);
      src.onended = () => { try { src.disconnect(); fl.disconnect(); g.disconnect(); } catch (e) { } };
      src.start(t0, Math.random() * 0.5); src.stop(t0 + dur + 0.05);
    } catch (e) { }
  };
  const thSwell = (t0, dur, vol, fq, peaks, rate) => {
    try {
      const src = c.createBufferSource(), g = c.createGain(), fl = c.createBiquadFilter();
      src.buffer = AUD.noise; src.loop = true; if (rate) src.playbackRate.value = rate;
      fl.type = 'lowpass'; fl.Q.value = 0.55;
      fl.frequency.setValueAtTime(Math.max(28, fq), t0);
      fl.frequency.exponentialRampToValueAtTime(Math.max(26, fq * 0.62), t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      for (let i = 0; i < peaks.length; i++) {
        const p = peaks[i];
        const tt = t0 + Math.min(dur * 0.94, Math.max(0.01, p[0]));
        g.gain.linearRampToValueAtTime(Math.max(0.0004, vol * p[1]), tt);
        const nx = (i + 1 < peaks.length) ? Math.min(dur * 0.97, peaks[i + 1][0] - 0.08) : dur * 0.99;
        g.gain.linearRampToValueAtTime(Math.max(0.0004, vol * p[1] * 0.42), t0 + Math.max(tt - t0 + 0.05, nx));
      }
      g.gain.linearRampToValueAtTime(0.0006, t0 + dur);
      src.connect(fl); fl.connect(g); g.connect(AUD.bus || AUD.master);
      src.onended = () => { try { src.disconnect(); fl.disconnect(); g.disconnect(); } catch (e) { } };
      src.start(t0, Math.random() * 0.5); src.stop(t0 + dur + 0.05);
    } catch (e) { }
  };
  const thCrack = (t0, v, count, bright) => {
    const n = Math.max(1, count | 0);
    for (let i = 0; i < n; i++) {
      const off = i === 0 ? 0 : thR(0.012, 0.075) * (1 + i * 0.45);
      thNoise(t0 + off, thR(0.032, 0.085), v * thR(0.3, 0.58), thR(1900, 4300) * bright, 'highpass', 0.85, 0, 0.002, thR(0.85, 1.35));
    }
  };
  const thBoom = (t0, f0, f1, dur, vol) => {
    try {
      const o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), g2 = c.createGain(), lp = c.createBiquadFilter();
      o.type = 'sine'; o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(Math.max(14, f1), t0 + dur);
      g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(vol, t0 + Math.min(0.03, dur * 0.25)); g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
      o.connect(g); g.connect(AUD.bus || AUD.master);
      o.onended = () => { try { o.disconnect(); g.disconnect(); } catch (e) { } };
      o.start(t0); o.stop(t0 + dur + 0.04);
      o2.type = 'triangle'; o2.frequency.setValueAtTime(f0 * 1.9, t0); o2.frequency.exponentialRampToValueAtTime(Math.max(24, f1 * 1.7), t0 + dur * 0.85);
      g2.gain.setValueAtTime(0.0001, t0); g2.gain.linearRampToValueAtTime(vol * 0.24, t0 + Math.min(0.04, dur * 0.25)); g2.gain.exponentialRampToValueAtTime(0.0008, t0 + dur * 0.9);
      lp.type = 'lowpass'; lp.frequency.setValueAtTime(Math.min(520, Math.max(140, f0 * 6)), t0); lp.frequency.exponentialRampToValueAtTime(90, t0 + dur);
      o2.connect(lp); lp.connect(g2); g2.connect(AUD.bus || AUD.master);
      o2.onended = () => { try { o2.disconnect(); g2.disconnect(); lp.disconnect(); } catch (e) { } };
      o2.start(t0); o2.stop(t0 + dur * 0.92);
    } catch (e) { }
  };
  const thunderSynth = (kind, t0, v, opt) => {
    const lite = !!(opt && opt.lite);
    v = Math.max(0.05, v * 0.52);   // 多层叠加总峰值低于 1，避免削波
    if (kind === 'near') {
      thCrack(t0, v, lite ? 3 : 6, 1);
      thNoise(t0 + 0.004, thR(0.10, 0.16), v * 0.95, thR(2300, 3400), 'bandpass', 1.4, thR(420, 700), 0.003, thR(0.95, 1.25));
      thNoise(t0 + 0.02, thR(2.4, 3.2), v * 1.35, thR(115, 165), 'lowpass', 0.8, thR(48, 64), 0.015, thR(0.78, 0.92));
      thSwell(t0 + 0.12, thR(3.2, 4.0), v * 0.9, thR(64, 92), [[0, 0.55], [0.42, 1.0], [1.2, 0.62], [2.35, 0.3]], thR(0.68, 0.8));
      thBoom(t0 + 0.01, thR(70, 86), 22, thR(1.2, 1.8), v * 0.6);
      thBoom(t0 + 0.2, thR(46, 56), 17, thR(2.0, 2.8), v * 0.4);
      if (!lite) {
        thCrack(t0 + thR(0.18, 0.32), v * 0.42, 3, 0.85);
        thNoise(t0 + thR(0.75, 1.05), thR(1.8, 2.4), v * 0.34, thR(55, 68), 'lowpass', 0.5, 30, 0.25, thR(0.6, 0.72));
      }
    } else if (kind === 'sharp') {
      // 撕裂型近雷：极短高频炸裂 + 撕裂带通下扫 + 低频反扑
      thCrack(t0, v, lite ? 4 : 8, 1.15);
      thNoise(t0 + 0.006, thR(0.14, 0.2), v * 1.05, thR(2900, 4100), 'bandpass', 1.8, thR(360, 560), 0.002, thR(1.0, 1.3));
      thNoise(t0 + 0.05, thR(0.18, 0.28), v * 0.72, thR(1200, 1900), 'bandpass', 1.2, thR(220, 320), 0.004, 1.0);
      thNoise(t0 + 0.08, thR(1.7, 2.3), v * 1.0, thR(130, 185), 'lowpass', 0.8, thR(52, 70), 0.02, thR(0.82, 0.95));
      thSwell(t0 + 0.22, thR(2.6, 3.2), v * 0.62, thR(70, 98), [[0, 0.65], [0.5, 1.0], [1.4, 0.42]], thR(0.7, 0.82));
      thBoom(t0 + 0.02, thR(78, 94), 24, thR(0.9, 1.3), v * 0.55);
      if (!lite) thCrack(t0 + thR(0.12, 0.2), v * 0.5, 4, 0.95);
    } else if (kind === 'mid') {
      thCrack(t0, v * 0.5, lite ? 2 : 4, 0.85);
      thNoise(t0, thR(0.08, 0.13), v * 0.52, thR(1500, 2200), 'bandpass', 1.3, 650, 0.003, 0.95);
      thNoise(t0 + 0.02, thR(1.5, 2.1), v * 1.02, thR(180, 245), 'lowpass', 0.8, thR(75, 105), 0.03, thR(0.78, 0.9));
      thSwell(t0 + 0.28, thR(3.6, 4.6), v * 0.78, thR(62, 88), [[0, 0.6], [0.55, 0.95], [1.5, 0.72], [2.7, 0.34]], thR(0.66, 0.78));
      thBoom(t0 + 0.03, thR(58, 72), 20, thR(1.4, 1.9), v * 0.46);
      thBoom(t0 + 0.7, thR(44, 52), 18, thR(2.0, 2.6), v * 0.26);
      if (!lite) thNoise(t0 + thR(0.5, 0.7), thR(0.1, 0.16), v * 0.34, thR(900, 1400), 'bandpass', 1.0, 360, 0.004, 0.9);
    } else if (kind === 'far') {
      thNoise(t0, thR(2.8, 3.6), v * 0.7, thR(125, 165), 'lowpass', 0.65, 70, 0.35, thR(0.62, 0.74));
      thSwell(t0 + 0.25, thR(4.2, 5.2), v * 0.62, thR(55, 74), [[0, 0.5], [0.8, 0.9], [1.8, 0.66], [3.2, 0.3]], thR(0.56, 0.68));
      thBoom(t0 + 0.12, thR(42, 50), 18, thR(2.6, 3.4), v * 0.34);
      if (!lite) thNoise(t0 + thR(1.0, 1.4), thR(2.2, 2.8), v * 0.3, 55, 'lowpass', 0.5, 34, 0.4, 0.55);
    } else if (kind === 'roll') {
      thNoise(t0, thR(5.0, 6.2), v * 0.7, thR(120, 165), 'lowpass', 0.65, 55, 0.25, thR(0.68, 0.8));
      thSwell(t0 + 0.08, thR(5.0, 6.0), v * 0.72, thR(62, 86), [[0, 0.55], [0.5, 0.92], [1.18, 0.55], [1.78, 0.86], [2.7, 0.48], [3.6, 0.3]], thR(0.62, 0.74));
      thBoom(t0 + 0.08, thR(52, 62), 20, 1.5, v * 0.36);
      thBoom(t0 + 1.05, thR(44, 52), 18, 2.0, v * 0.24);
      if (!lite) thSwell(t0 + 1.6, thR(3.2, 4.0), v * 0.36, 50, [[0, 0.5], [1.1, 0.9], [2.3, 0.35]], 0.58);
    } else if (kind === 'double') {
      // 双响雷：第一记近炸 + 0.55~0.85s 后第二记滚雷
      thCrack(t0, v, lite ? 3 : 5, 1.0);
      thNoise(t0, thR(0.1, 0.15), v * 0.88, thR(2200, 3200), 'bandpass', 1.5, thR(500, 760), 0.003, 1.0);
      thNoise(t0 + 0.02, thR(1.8, 2.3), v * 1.1, thR(130, 180), 'lowpass', 0.8, thR(56, 70), 0.018, 0.85);
      thBoom(t0 + 0.01, thR(70, 84), 22, 1.5, v * 0.5);
      const d2 = thR(0.55, 0.85);
      thCrack(t0 + d2, v * 0.6, lite ? 2 : 4, 0.9);
      thNoise(t0 + d2 + 0.01, thR(2.2, 2.9), v * 0.82, thR(110, 155), 'lowpass', 0.75, thR(48, 62), 0.03, 0.78);
      thSwell(t0 + d2 + 0.15, thR(2.8, 3.6), v * 0.56, thR(64, 90), [[0, 0.5], [0.6, 0.95], [1.6, 0.42]], 0.7);
      thBoom(t0 + d2 + 0.02, thR(54, 68), 19, 1.8, v * 0.38);
    } else { // 深渊长滚雷
      thSwell(t0, thR(5.6, 6.8), v * 0.68, thR(48, 62), [[0, 0.45], [0.9, 0.86], [1.7, 0.62], [2.5, 0.92], [3.6, 0.5], [4.8, 0.26]], thR(0.5, 0.62));
      thNoise(t0 + 0.15, thR(3.4, 4.2), v * 0.42, thR(80, 110), 'lowpass', 0.6, 42, 0.4, 0.6);
      thBoom(t0 + 0.1, thR(38, 46), 16, 3.2, v * 0.34);
      if (!lite) thBoom(t0 + 1.7, thR(34, 42), 15, 3.0, v * 0.2);
    }
  };
  // 第 85 批：载具专属补充音色 —— 叠在上下车 / 爆炸 / 刷新 / 通用事件音上，让 5 类载具的同一事件听感也互不相同
  const vFlavor = (vid, kind) => {
    if (!vid) return;
    const k = kind === 'boom' ? 0.55 : kind === 'exit' ? 0.82 : kind === 'spawn' ? 1.25 : 1;
    if (vid === 'tank') { tone(t, 82 * k, 46 * k, 0.16, 'sawtooth', 0.085); nz(t, 0.14, 0.075, 150 * k, 'lowpass'); }
    else if (vid === 'ifv') { tone(t, 250 * k, 150 * k, 0.08, 'square', 0.065); noiseBurst(0.07, 0.06, 1100 * k, 500, 'bandpass'); }
    else if (vid === 'jeep') { tone(t, 500 * k, 680 * k, 0.07, 'triangle', 0.06); noiseBurst(0.05, 0.05, 1500 * k, 800, 'bandpass'); }
    else if (vid === 'heli') { for (let i = 0; i < 2; i++) setTimeout(() => { try { noiseBurst(0.085, 0.09, 118 * k, 0, 'lowpass'); } catch (e) {} }, i * 95); tone(t, 900 * k, 1080 * k, 0.16, 'triangle', 0.022); }
    else if (vid === 'mlrs') { nz(t, 0.18, 0.07, 2300 * k, 'highpass'); tone(t, 66 * k, 40 * k, 0.2, 'sawtooth', 0.075); nz(t, 0.16, 0.06, 180, 'lowpass'); }
  };
  try {
  switch (name) {
    case 'gunshot': {
      // 第 39 批：按武器 id 生成独立枪声（每把枪低频 / 高频 / 枪体 / 尾音 / 机械声都不同）
      const g = gunSoundProfile(opt && opt.wid), v = (opt && opt.vol) || 1;
      noiseBurst(g.noiseVol * v, g.dur, g.low, 0, g.filter, g.lowEnd);
      if (g.crackVol > 0) noiseBurst(g.crackVol * v, Math.max(0.025, g.dur * 0.5), g.high, 0, 'highpass');
      if (g.bodyVol > 0) {
        try {
          const o = c.createOscillator(), gg = c.createGain();
          o.type = g.wave; o.frequency.setValueAtTime(g.body, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, g.bodyEnd), t + g.dur * 1.3);
          gg.gain.setValueAtTime(g.bodyVol * v, t); gg.gain.exponentialRampToValueAtTime(0.001, t + g.dur * 1.4);
          o.connect(gg); gg.connect(AUD.bus || AUD.master); o.start(); o.stop(t + g.dur * 1.45);
        } catch (e) {}
      }
      if (g.tail > 0 && g.tailVol > 0) noiseBurst(g.tailVol * v, g.tail, g.tailFreq, 0, 'lowpass', g.tailFreq * 0.4);
      if (g.click > 0) tone(t, g.clickFreq, g.clickFreq * 0.45, g.click, 'square', 0.035 * v);
      tone(t + 0.006, g.mechFreq, g.mechFreq * 0.72, g.mechDur, 'triangle', 0.026 * v);
      // 第 66 批：枪口脆响 / 枪机回弹 / 枪系专属爆鸣与回声分层 —— 步枪、狙击、霰弹、冲锋枪、手枪、机枪质感彻底区分
      {
        const farK = (opt && opt._farK) || 0, nearK = 1 - farK * 0.55;
        if (nearK > 0.15) {
          noiseBurst((g.cls === '冲锋枪' || g.cls === '手枪' ? 0.24 : 0.17) * v * nearK, 0.018, g.cls === '狙击枪' ? 4200 : g.cls === '霰弹枪' ? 1900 : 5200, 0, 'highpass');
          tone(t + Math.max(0.028, g.dur * 0.55), g.mechFreq * 0.62, g.mechFreq * 0.4, 0.045, 'square', 0.014 * v * nearK);
          if (g.cls === '狙击枪') {
            noiseBurst(0.2 * v * (1 - farK * 0.3), 0.3, g.tailFreq * 1.4, 0, 'lowpass', 160);
            tone(t + 0.075, 118, 42, 0.24, 'sine', 0.11 * v * nearK);
            nz(t + 0.085, 0.24, 0.075 * v * nearK, 560, 'lowpass');
            nz(t + 0.185, 0.3, 0.045 * v * nearK, 420, 'lowpass');
          } else if (g.cls === '霰弹枪') {
            noiseBurst(0.22 * v, 0.15, 150, 0, 'lowpass');
            tone(t + 0.095, 640, 320, 0.05, 'square', 0.03 * v * nearK);
            nz(t + 0.02, 0.1, 0.09 * v * nearK, 760, 'bandpass', 280);
          } else if (g.cls === '轻机枪') {
            tone(t + 0.004, 92, 46, 0.09, 'sine', 0.095 * v * nearK);
            noiseBurst(0.12 * v, 0.06, 900, 0, 'bandpass');
          } else if (g.cls === '冲锋枪') {
            tone(t + 0.032, 2100, 900, 0.03, 'triangle', 0.026 * v * nearK);
            noiseBurst(0.1 * v, 0.035, 2800, 0, 'bandpass');
          } else if (g.cls === '手枪') {
            noiseBurst(0.11 * v, 0.03, 1400, 0, 'bandpass');
          } else {
            tone(t, 168, 58, 0.085, 'sine', 0.085 * v * nearK);
            nz(t + 0.045, 0.12, 0.05 * v * nearK, 680, 'lowpass');
          }
        } else {
          nz(t, 0.32, 0.09 * v, 320, 'lowpass', 140);   // 极远距离只剩闷响余音
        }
      }
      break;
    }
    case 'melee': {
      const g = gunSoundProfile(opt && opt.wid);
      noiseBurst(0.26, g.dur, g.low, 0, 'bandpass', g.lowEnd);
      tone(t, g.clickFreq, g.low, g.dur * 0.6, 'triangle', 0.07);
      break;
    }
    case 'shot':
      noiseBurst(0.5, 0.09, 780, 0, 'bandpass', 260);
      noiseBurst(0.28, 0.05, 2400, 0, 'highpass');
      try {
        const o = c.createOscillator(), g = c.createGain();
        o.type = 'triangle'; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.1);
        g.gain.setValueAtTime(0.20, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
        o.connect(g); g.connect(AUD.bus || AUD.master); o.start(); o.stop(t + 0.14);
      } catch (e) {}
      break;
    case 'sniper':
      noiseBurst(0.75, 0.24, 520, 0, 'bandpass', 150);
      noiseBurst(0.35, 0.1, 3000, 0, 'highpass');
      break;
    case 'shotgun':
      noiseBurst(0.85, 0.19, 380, 0, 'lowpass', 120);
      break;
    case 'hit': {
      // 第 66 批：命中反馈改为「金属护甲叮 + 高频瞬态 + 低频冲击」的复合质感，与枪声 / UI 提示音明显区分
      const head = !!(opt && opt.head), kill = !!(opt && opt.kill);
      const hk = (typeof opt !== 'undefined' && opt && opt.spatial) ? 0.6 : 1;
      noiseBurst((head ? 0.17 : 0.11) * hk, 0.016, head ? 3600 : 2800, 0, 'highpass');
      try {
        const o = c.createOscillator(), g = c.createGain();
        o.type = 'triangle'; o.frequency.setValueAtTime(head ? 2350 : 1650, t); o.frequency.exponentialRampToValueAtTime(head ? 1500 : 1050, t + 0.055);
        g.gain.setValueAtTime(0.15 * hk, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
        o.connect(g); g.connect(AUD.bus || AUD.master); o.start(t); o.stop(t + 0.08);
      } catch (e) {}
      try {
        const o = c.createOscillator(), g = c.createGain();
        o.type = 'sine'; o.frequency.setValueAtTime(head ? 125 : 105, t); o.frequency.exponentialRampToValueAtTime(52, t + 0.07);
        g.gain.setValueAtTime(0.09 * hk, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.085);
        o.connect(g); g.connect(AUD.bus || AUD.master); o.start(t); o.stop(t + 0.09);
      } catch (e) {}
      if (head) tone(t + 0.018, 3100, 2600, 0.035, 'sine', 0.075 * hk);
      if (kill) { tone(t + 0.05, 1480, 1980, 0.07, 'triangle', 0.075 * hk); noiseBurst(0.09 * hk, 0.04, 1400, 0, 'bandpass'); }
      break;
    }
    case 'kill': {
      try {
        [880, 1320, 1760].forEach((f, i) => {
          const o = c.createOscillator(), g = c.createGain();
          o.type = 'square'; o.frequency.value = f;
          g.gain.setValueAtTime(0.001, t + i * 0.055);
          g.gain.linearRampToValueAtTime(0.06, t + i * 0.055 + 0.01);
          g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.055 + 0.1);
          o.connect(g); g.connect(AUD.bus || AUD.master); o.start(t + i * 0.055); o.stop(t + i * 0.055 + 0.12);
        });
      } catch (e) {}
      break;
    }
    case 'reload': {
      // 多段式换弹音效：拔弹匣 → 推新弹匣 → 卡榫 → 拉栓上膛 → 复进到位（随换弹时长自动缩放）
      const rd = (opt && opt.dur) || 2.0;
      const st = (fn, sec) => setTimeout(() => { if (AUD.ready && !AUD.muted) { try { fn(); } catch (e) {} } }, Math.max(0, sec * 1000));
      st(() => { const n = c.currentTime; nz(n, 0.06, 0.16, 1100, 'bandpass'); tone(n, 520, 240, 0.07, 'square', 0.05); }, 0.02);
      st(() => { const n = c.currentTime; tone(n, 160, 70, 0.1, 'sine', 0.24); nz(n, 0.05, 0.18, 700, 'bandpass'); tone(n + 0.05, 900, 1500, 0.04, 'square', 0.06); }, rd * 0.42);
      st(() => { const n = c.currentTime; tone(n, 1300, 700, 0.045, 'square', 0.07); nz(n, 0.04, 0.14, 2400, 'highpass'); }, rd * 0.55);
      st(() => { const n = c.currentTime; nz(n, 0.05, 0.16, 1900, 'bandpass'); tone(n, 300, 180, 0.06, 'square', 0.06); }, rd * 0.82);
      st(() => { const n = c.currentTime; nz(n, 0.04, 0.15, 2500, 'bandpass'); tone(n, 1700, 1100, 0.04, 'square', 0.06); }, rd * 0.9);
      break;
    }
    case 'magOut':
      nz(t, 0.06, 0.16, 1100, 'bandpass'); tone(t, 520, 240, 0.07, 'square', 0.05);
      break;
    case 'magIn':
      tone(t, 160, 70, 0.1, 'sine', 0.24); nz(t, 0.05, 0.18, 700, 'bandpass'); tone(t + 0.05, 900, 1500, 0.04, 'square', 0.06);
      break;
    case 'bolt':
      nz(t, 0.05, 0.16, 1900, 'bandpass'); tone(t, 300, 180, 0.06, 'square', 0.06);
      nz(t + 0.07, 0.04, 0.15, 2500, 'bandpass'); tone(t + 0.07, 1700, 1100, 0.04, 'square', 0.06);
      break;
    case 'rocketLoad':
      tone(t, 120, 50, 0.16, 'sine', 0.26); nz(t, 0.09, 0.2, 800, 'bandpass'); tone(t + 0.09, 1000, 1600, 0.05, 'square', 0.06);
      break;
    case 'rocket': { // 火箭筒发射：点火 + 呼啸（第 39 批：不同火箭筒按武器 id 独立音高 / 呼啸）
      const rp = opt && opt.wid ? gunSoundProfile(opt.wid) : null, k = rp ? 0.72 + (rp.seed % 997) / 997 * 0.62 : 1;
      tone(t, 150 * k, 55 / k, 0.32, 'sine', 0.3); nz(t, 0.38, 0.28, 850 * k, 'bandpass'); tone(t, 400 * k, 1500 * k, 0.3, 'sawtooth', 0.06); nz(t + 0.03, 0.55, 0.12, 5200 * k, 'highpass');
      break;
    }
    case 'counteruav': // 第 137 批：反侦察机 —— 干扰干扰机扫频 + 静电噪声（区别于炸弹滴答 beep）
      tone(t, 1500, 520, 0.32, 'sawtooth', 0.06); tone(t + 0.18, 520, 1700, 0.34, 'square', 0.05); nz(t, 0.5, 0.12, 2600, 'bandpass'); nz(t + 0.3, 0.3, 0.08, 900, 'lowpass');
      break;
    case 'sentryFire': // 第 137 批：哨戒机枪开火 —— 机械高频连发（区别于步枪 shot）
      nz(t, 0.05, 0.12, 1500, 'bandpass'); tone(t, 260, 130, 0.045, 'square', 0.1); tone(t + 0.02, 760, 420, 0.03, 'sawtooth', 0.055);
      break;
    case 'heliGun': // 第 137 批：武装直升机机炮 —— 沉闷重击连发
      nz(t, 0.08, 0.2, 380, 'lowpass'); tone(t, 120, 54, 0.075, 'square', 0.16); nz(t, 0.03, 0.08, 2200, 'highpass');
      break;
    case 'droneZap': // 第 137 批：蜂群无人机电击 —— 短促高频电流（区别于普通 zap）
      tone(t, 2600, 1200, 0.055, 'sawtooth', 0.06); tone(t + 0.03, 1400, 2800, 0.04, 'square', 0.045); nz(t, 0.09, 0.09, 4600, 'highpass');
      break;
    case 'flamer': // 第 142 批：重型喷火器部署 —— 燃料点燃 + 火焰呼啸
      nz(t, 0.45, 0.22, 900, 'bandpass'); nz(t + 0.08, 0.5, 0.14, 2600, 'highpass'); tone(t, 180, 90, 0.3, 'sawtooth', 0.12);
      break;
    case 'flamerFire': // 第 142 批：重型喷火器灼烧 —— 持续火舌低频轰鸣 + 高频嘶响（节流连发）
      nz(t, 0.09, 0.16, 700, 'lowpass'); nz(t, 0.06, 0.08, 3200, 'bandpass'); tone(t, 110, 70, 0.05, 'sawtooth', 0.06);
      break;
    case 'laser': // 第 142 批：天基激光炮充能 —— 上升扫频 + 高频锁定
      tone(t, 220, 1800, 0.4, 'sawtooth', 0.09); tone(t + 0.2, 900, 2400, 0.28, 'square', 0.05); nz(t, 0.5, 0.08, 4200, 'highpass');
      break;
    case 'laserBeam': // 第 142 批：天基激光炮命中 —— 白噪爆裂 + 低频冲击
      nz(t, 0.06, 0.3, 5200, 'highpass'); noiseBurst(0.9, 0.5, 220, 0, 'lowpass', 48); tone(t, 95, 32, 0.5, 'sine', 0.4); tone(t + 0.05, 600, 120, 0.3, 'sawtooth', 0.1);
      break;
    case 'mortarBoom': // 第 137 批：迫击炮落地 —— 低沉短促 + 落点哨音尾
      noiseBurst(0.75, 0.42, 150, 0, 'lowpass', 52); tone(t, 72, 28, 0.42, 'sine', 0.34); tone(t - 0.12, 1700, 420, 0.28, 'sine', 0.05);
      break;
    case 'artyBoom': // 第 137 批：炮火支援落地 —— 厚重双层爆炸 + 破片高频
      noiseBurst(1.25, 0.62, 190, 0, 'lowpass', 46); tone(t, 64, 22, 0.72, 'sine', 0.42); nz(t + 0.04, 0.32, 0.16, 2400, 'highpass'); tone(t, 140, 40, 0.3, 'sawtooth', 0.12);
      break;
    case 'airstrikeBoom': // 第 137 批：航弹落地 —— 尖锐开裂 + 深沉冲击
      nz(t, 0.05, 0.24, 3400, 'highpass'); noiseBurst(1.05, 0.58, 240, 0, 'lowpass', 58); tone(t, 82, 24, 0.6, 'sine', 0.44); tone(t + 0.03, 190, 48, 0.24, 'sawtooth', 0.14);
      break;
    case 'drones': // 蜂群无人机：高频蜂鸣
      for (let i = 0; i < 5; i++) { tone(t + i * 0.08, 780 + i * 130, 980 + i * 110, 0.09, 'square', 0.055); nz(t + i * 0.08, 0.08, 0.05, 3600, 'bandpass'); }
      tone(t + 0.42, 1500, 600, 0.28, 'sawtooth', 0.045);
      break;
    case 'turret': // 哨戒炮塔部署：伺服转动 + 机械落锁
      tone(t, 220, 620, 0.18, 'square', 0.06); tone(t + 0.2, 620, 300, 0.16, 'sawtooth', 0.055); tone(t + 0.4, 140, 70, 0.12, 'sine', 0.22); nz(t + 0.4, 0.06, 0.16, 1500, 'bandpass');
      break;
    case 'emp': // 电磁脉冲：低频冲击 + 高频扫频
      tone(t, 95, 34, 0.7, 'sine', 0.4); nz(t, 0.7, 0.26, 600, 'lowpass'); tone(t, 180, 2400, 0.3, 'sawtooth', 0.06); tone(t + 0.32, 2400, 240, 0.45, 'square', 0.05); nz(t + 0.1, 0.5, 0.12, 4200, 'highpass');
      break;
    case 'mortar': // 迫击炮出膛 + 弹道哨音
      tone(t, 130, 50, 0.22, 'sine', 0.3); nz(t, 0.2, 0.24, 500, 'lowpass'); tone(t + 0.05, 1300, 380, 0.55, 'sine', 0.07);
      break;
    case 'jet': // 战机掠场
      nz(t, 1.5, 0.26, 900, 'bandpass'); nz(t + 0.2, 1.3, 0.16, 260, 'lowpass'); tone(t, 220, 520, 0.9, 'sawtooth', 0.05); tone(t + 0.7, 520, 160, 0.8, 'sawtooth', 0.045);
      break;
    case 'rocketLaunch': // 第 147 批：航天发射场运载火箭点火升空（低频轰鸣 + 长尾噪）
      nz(t, 4.5, 0.4, 110, 'lowpass'); nz(t + 0.15, 3.6, 0.2, 520, 'bandpass'); tone(t, 58, 34, 4.0, 'sawtooth', 0.16); tone(t + 0.2, 86, 190, 3.2, 'sine', 0.08);
      break;
    case 'ammo': // 自动拾取子弹箱
      nz(t, 0.045, 0.14, 1600, 'bandpass'); tone(t, 520, 760, 0.06, 'square', 0.055);
      tone(t + 0.07, 880, 880, 0.07, 'triangle', 0.06); tone(t + 0.14, 1320, 1320, 0.09, 'triangle', 0.06);
      break;
    case 'scope': // 开镜/关镜
      tone(t, 1900, 1400, 0.035, 'square', 0.035); nz(t, 0.03, 0.07, 3200, 'highpass');
      break;
    case 'zap': // 无人机电击
      nz(t, 0.12, 0.16, 3200, 'bandpass'); tone(t, 2400, 700, 0.09, 'square', 0.055);
      break;
    case 'beep': // 炸弹倒计时滴答
      tone(t, 1760, 1760, 0.06, 'square', 0.05);
      break;
    case 'kcam': // 死亡回放切入
      tone(t, 420, 70, 0.42, 'sawtooth', 0.08); nz(t, 0.3, 0.1, 400, 'lowpass');
      break;
    case 'respawn': // 重生
      tone(t, 330, 880, 0.22, 'triangle', 0.07); tone(t + 0.08, 660, 1320, 0.2, 'triangle', 0.05);
      break;
    case 'cluster': // 集束手雷：子母弹连续爆裂
      for (let i = 0; i < 5; i++) { tone(t + i * 0.11, 260 - i * 22, 90, 0.08, 'square', 0.1); nz(t + i * 0.11, 0.1, 0.16, 420 - i * 40, 'lowpass'); }
      break;
    case 'thermite': // 铝热剂：高温嘶鸣
      nz(t, 1.1, 0.22, 3600, 'highpass'); tone(t, 280, 140, 0.5, 'sawtooth', 0.06); nz(t + 0.1, 1.2, 0.16, 900, 'bandpass');
      break;
    case 'gas': // 毒气释放：泄气嘶声
      nz(t, 1.2, 0.24, 2600, 'bandpass'); nz(t + 0.15, 1.0, 0.14, 1400, 'bandpass'); tone(t, 520, 300, 0.5, 'sine', 0.04);
      break;
    /* 第 9 批：新增投掷物 / 战术装备专属音效 */
    case 'napalm':
      nz(t, 0.9, 0.26, 900, 'lowpass'); nz(t + 0.1, 1.2, 0.2, 2400, 'bandpass'); tone(t, 160, 60, 0.5, 'sawtooth', 0.07);
      break;
    case 'cryo':
      tone(t, 2200, 900, 0.18, 'triangle', 0.07); nz(t, 0.5, 0.2, 5200, 'highpass'); tone(t + 0.12, 1200, 2600, 0.2, 'sine', 0.05);
      break;
    case 'plasma':
      tone(t, 320, 1800, 0.22, 'sawtooth', 0.08); tone(t + 0.15, 1800, 240, 0.3, 'square', 0.05); nz(t, 0.4, 0.16, 3200, 'bandpass');
      break;
    case 'acid':
      nz(t, 0.9, 0.22, 4200, 'highpass'); for (let i = 0; i < 4; i++) tone(t + i * 0.09, 180 + i * 30, 90, 0.09, 'sine', 0.06);
      break;
    case 'sonic':
      tone(t, 70, 38, 0.75, 'sine', 0.4); tone(t, 190, 520, 0.4, 'triangle', 0.1); tone(t + 0.12, 520, 180, 0.5, 'triangle', 0.08); nz(t, 0.3, 0.12, 700, 'lowpass');
      break;
    case 'tesla':
      for (let i = 0; i < 4; i++) { nz(t + i * 0.07, 0.09, 0.16, 3600 + i * 300, 'bandpass'); tone(t + i * 0.07, 2400 - i * 260, 700, 0.07, 'square', 0.06); }
      break;
    case 'swarm':
      for (let i = 0; i < 7; i++) tone(t + i * 0.05, 620 + i * 70, 900 + i * 40, 0.07, 'square', 0.05); nz(t, 0.5, 0.14, 2800, 'bandpass');
      break;
    case 'trophy':
      tone(t, 980, 1460, 0.12, 'triangle', 0.08); tone(t + 0.14, 1460, 980, 0.18, 'triangle', 0.07); nz(t + 0.05, 0.2, 0.12, 4200, 'highpass');
      break;
    case 'sonar':
      tone(t, 1180, 1180, 0.45, 'sine', 0.12); tone(t + 0.42, 1180, 620, 0.6, 'sine', 0.08); nz(t, 0.1, 0.08, 1500, 'bandpass');
      break;
    case 'flare':
      nz(t, 0.2, 0.2, 3200, 'highpass'); tone(t, 700, 1700, 0.35, 'triangle', 0.08); tone(t + 0.2, 1700, 1000, 0.4, 'sine', 0.05);
      break;
    case 'barrier':
      tone(t, 140, 240, 0.35, 'sawtooth', 0.08); tone(t, 240, 140, 0.45, 'sine', 0.06); nz(t, 0.3, 0.1, 600, 'lowpass');
      break;
    case 'decoy':
      for (let i = 0; i < 4; i++) { nz(t + i * 0.12, 0.045, 0.16, 1600, 'bandpass'); tone(t + i * 0.12, 640, 240, 0.05, 'square', 0.06); }
      break;
    case 'empty':
      noiseBurst(0.1, 0.04, 1600, 0, 'highpass');
      break;
    case 'boom':
      noiseBurst(1.0, 0.55, 220, 0, 'lowpass', 70);
      try {
        const o = c.createOscillator(), g = c.createGain();
        o.type = 'sine'; o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(30, t + 0.5);
        g.gain.setValueAtTime(0.4, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
        o.connect(g); g.connect(AUD.bus || AUD.master); o.start(); o.stop(t + 0.6);
      } catch (e) {}
      break;
    case 'victory': { // 对局胜利：上行三连号角 + 厚实铜管和弦
      tone(t, 392, 392, 0.16, 'triangle', 0.17); tone(t, 196, 196, 0.16, 'sawtooth', 0.08);
      tone(t + 0.14, 523.25, 523.25, 0.16, 'triangle', 0.17); tone(t + 0.14, 261.63, 261.63, 0.16, 'sawtooth', 0.08);
      tone(t + 0.28, 659.25, 783.99, 0.22, 'triangle', 0.19); tone(t + 0.28, 329.63, 392, 0.22, 'sawtooth', 0.09);
      tone(t + 0.5, 783.99, 783.99, 0.55, 'triangle', 0.2); tone(t + 0.5, 392, 392, 0.6, 'sawtooth', 0.1); tone(t + 0.5, 523.25, 523.25, 0.55, 'sine', 0.12);
      noiseBurst(0.18, 0.08, 5200, 0, 'highpass');
      break;
    }
    case 'defeat': { // 对局失败：下行长号 + 低沉鼓点
      tone(t, 293.66, 277.18, 0.32, 'sawtooth', 0.11); tone(t, 146.83, 138.59, 0.32, 'triangle', 0.1);
      tone(t + 0.3, 277.18, 220, 0.38, 'sawtooth', 0.12); tone(t + 0.3, 138.59, 110, 0.4, 'triangle', 0.1);
      tone(t + 0.66, 220, 164.81, 0.72, 'sawtooth', 0.12); tone(t + 0.66, 110, 82.41, 0.75, 'triangle', 0.11);
      noiseBurst(0.66, 0.22, 120, 0, 'lowpass', 70);
      break;
    }
    case 'ui':
      noiseBurst(0.09, 0.04, 1450, 0, 'bandpass');
      break;
    case 'uitwo':
      noiseBurst(0.12, 0.07, 720, 1500, 'bandpass');
      break;
    case 'rank':
      [523, 659, 784, 1046].forEach((f, i) => {
        try {
          const o = c.createOscillator(), g = c.createGain();
          o.type = 'triangle'; o.frequency.value = f;
          g.gain.setValueAtTime(0.001, t + i * 0.09);
          g.gain.linearRampToValueAtTime(0.09, t + i * 0.09 + 0.02);
          g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.09 + 0.2);
          o.connect(g); g.connect(AUD.bus || AUD.master); o.start(t + i * 0.09); o.stop(t + i * 0.09 + 0.22);
        } catch (e) {}
      });
      break;
    case 'hurt':
      noiseBurst(0.16, 0.12, 300, 0, 'lowpass');
      break;
    case 'step':
      noiseBurst(0.05, 0.05, 420, 0, 'lowpass');
      break;
    case 'splash': // 第 186 批：子弹/小物体入水 —— 带通水花「哗」+ 低频气泡余音
      noiseBurst(0.26, 0.15, 1300, 320, 'bandpass', 0.9);
      noiseBurst(0.42, 0.07, 520, 180, 'lowpass');
      break;
    case 'splashBig': // 炮弹/手雷落水 —— 更厚的水柱喷溅 + 高频水雾
      noiseBurst(0.55, 0.28, 1050, 240, 'bandpass', 0.7);
      noiseBurst(0.75, 0.16, 360, 110, 'lowpass');
      nz(t, 0.22, 0.08, 2600, 'highpass');
      break;
    case 'swim': // 第 190 批：游泳划水 —— 双手拨水的带通水流 + 低频闷响 + 细碎水滴
      noiseBurst(0.34, 0.10, 880, 260, 'bandpass', 0.7);
      noiseBurst(0.24, 0.055, 360, 130, 'lowpass');
      nz(t, 0.16, 0.04, 2300, 'highpass');
      break;
    /* 第 187 批：材质脚步 —— 草地 / 泥土 / 石板 / 木板 / 沙地 / 雪地 / 金属 / 涉水各有独立音色 */
    case 'stepGrass':
      noiseBurst(0.075, 0.075, 1050, 520, 'bandpass', 520);
      noiseBurst(0.05, 0.10, 420, 240, 'lowpass');
      break;
    case 'stepDirt':
      noiseBurst(0.085, 0.065, 620, 300, 'lowpass');
      noiseBurst(0.04, 0.03, 1500, 800, 'bandpass');
      break;
    case 'stepStone':
      noiseBurst(0.10, 0.028, 2100, 1400, 'bandpass');
      nz(t, 0.055, 0.07, 320, 'lowpass');
      break;
    case 'stepWood':
      noiseBurst(0.09, 0.045, 520, 360, 'bandpass');
      tone(t, 190, 145, 0.07, 'triangle', 0.06);
      break;
    case 'stepSand':
      noiseBurst(0.065, 0.11, 1500, 700, 'bandpass', 600);
      noiseBurst(0.045, 0.12, 380, 210, 'lowpass');
      break;
    case 'stepSnow':
      noiseBurst(0.075, 0.085, 2600, 1300, 'highpass', 1500);
      noiseBurst(0.06, 0.06, 900, 520, 'bandpass');
      break;
    case 'stepMetal':
      noiseBurst(0.085, 0.03, 2600, 1700, 'bandpass');
      tone(t, 420, 390, 0.11, 'triangle', 0.045);
      break;
    case 'stepWater':
      noiseBurst(0.14, 0.14, 1400, 420, 'bandpass', 420);
      noiseBurst(0.10, 0.16, 380, 180, 'lowpass');
      break;
    case 'shell': // 弹壳落地清脆金属声
      tone(t, 2600 + Math.random() * 900, 1900, 0.045, 'triangle', 0.045);
      noiseBurst(0.055, 0.022, 4200, 0, 'highpass');
      break;
    /* 第 187 批：真实雷声 4 类（近距炸雷 / 中距滚雷 / 远距闷雷 / 连续低滚雷）；第 188 批升级为 7 类多段随机合成：
     * thunderNear / thunderMid / thunderFar / thunderRoll / thunderSharp 撕裂近雷 / thunderDouble 双响雷 / thunderDeep 深渊长滚雷 */
    case 'thunderNear': { const v = (opt && opt.vol != null) ? opt.vol : 1; thunderSynth('near', t, v, opt); break; }
    case 'thunderMid': { const v = (opt && opt.vol != null) ? opt.vol : 1; thunderSynth('mid', t, v, opt); break; }
    case 'thunderFar': { const v = (opt && opt.vol != null) ? opt.vol : 1; thunderSynth('far', t, v, opt); break; }
    case 'thunderRoll': { const v = (opt && opt.vol != null) ? opt.vol : 1; thunderSynth('roll', t, v, opt); break; }
    case 'thunderSharp': { const v = (opt && opt.vol != null) ? opt.vol : 1; thunderSynth('sharp', t, v, opt); break; }
    case 'thunderDouble': { const v = (opt && opt.vol != null) ? opt.vol : 1; thunderSynth('double', t, v, opt); break; }
    case 'thunderDeep': { const v = (opt && opt.vol != null) ? opt.vol : 1; thunderSynth('deep', t, v, opt); break; }
    case 'slide':
      // 第 13 批：滑铲 —— 鞋底/布料摩擦地面的「唰」声（带通下扫 + 低频摩擦余音）
      noiseBurst(0.26, 0.36, 2500, 560, 'bandpass', 420);
      noiseBurst(0.16, 0.44, 280, 150, 'lowpass');
      break;
    case 'nade':
      noiseBurst(0.09, 0.07, 520, 0, 'lowpass');
      break;
    case 'throw':
      noiseBurst(0.2, 0.15, 950, 0, 'bandpass', 1.4);
      break;
    case 'flashbang':
      noiseBurst(0.5, 0.32, 3200, 0, 'highpass');
      break;
    case 'skill': // 释放连杀技能：能量上扬脉冲
      noiseBurst(0.28, 0.2, 1300, 0, 'bandpass', 1.2);
      try {
        const o = c.createOscillator(), g = c.createGain();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(180, t);
        o.frequency.exponentialRampToValueAtTime(960, t + 0.26);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.1, t + 0.04);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
        o.connect(g); g.connect(AUD.bus || AUD.master); o.start(t); o.stop(t + 0.42);
      } catch (e) {}
      break;
    case 'arty': // 炮击呼啸
      try {
        const o = c.createOscillator(), g = c.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(1500, t);
        o.frequency.exponentialRampToValueAtTime(200, t + 1.05);
        g.gain.setValueAtTime(0.09, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 1.1);
        o.connect(g); g.connect(AUD.bus || AUD.master); o.start(t); o.stop(t + 1.15);
      } catch (e) {}
      noiseBurst(0.85, 0.4, 110, 0, 'lowpass');
      break;
    case 'heli': // 直升机螺旋桨
      for (let i = 0; i < 8; i++) setTimeout(() => { try { noiseBurst(0.07, 0.1, 180, 0, 'lowpass'); } catch (e) {} }, i * 92);
      break;
    /* ---------- 第 15 批：载具音效（引擎 / 主炮 / 机炮 / 旋翼 / 火箭 / 上下车 / 爆炸 / 刷新 / 建筑倒塌） ---------- */
    case 'engine':
      tone(t, 62, 78, 0.22, 'sawtooth', 0.05); tone(t, 31, 38, 0.24, 'square', 0.07); nz(t, 0.2, 0.05, 160, 'lowpass');
      break;
    case 'tankShot':
      noiseBurst(1.05, 0.5, 130, 0, 'lowpass', 60);
      tone(t, 105, 26, 0.55, 'sine', 0.5); tone(t, 190, 40, 0.22, 'sawtooth', 0.16); nz(t, 0.16, 0.3, 1500, 'highpass');
      break;
    case 'autocannon':
      noiseBurst(0.42, 0.12, 320, 0, 'lowpass', 140); tone(t, 150, 46, 0.12, 'square', 0.22); nz(t, 0.05, 0.14, 1900, 'bandpass', 600);
      break;
    case 'heliRotor':
      for (let i = 0; i < 4; i++) setTimeout(() => { try { noiseBurst(0.1, 0.075, 125, 0, 'lowpass'); } catch (e) {} }, i * 78);
      break;
    case 'vehRocket':
      nz(t, 0.42, 0.22, 950, 'bandpass', 2.2); tone(t, 540, 170, 0.38, 'sawtooth', 0.07); nz(t, 0.25, 0.16, 190, 'lowpass');
      break;
    case 'vehEnter':
      tone(t, 280, 520, 0.09, 'square', 0.08); nz(t, 0.12, 0.14, 420, 'lowpass'); tone(t + 0.1, 700, 900, 0.06, 'triangle', 0.07);
      vFlavor(opt && opt.veh, 'enter');
      break;
    case 'vehExit':
      tone(t, 520, 240, 0.1, 'square', 0.07); nz(t, 0.1, 0.12, 380, 'lowpass');
      vFlavor(opt && opt.veh, 'exit');
      break;
    case 'vehBoom':
      noiseBurst(1.4, 0.9, 160, 0, 'lowpass', 48);
      tone(t, 78, 22, 0.85, 'sine', 0.55); tone(t, 160, 38, 0.32, 'sawtooth', 0.2); nz(t, 0.35, 0.3, 2100, 'highpass');
      vFlavor(opt && opt.veh, 'boom');
      break;
    case 'vehSpawn':
      [392, 523, 784].forEach((f, i) => tone(t + i * 0.08, f, f * 1.02, 0.14, 'triangle', 0.07));
      vFlavor(opt && opt.veh, 'spawn');
      break;
    /* ---------- 第 85 批：装甲模式五类载具专属引擎 / 开火音效（每类载具一套独立音色，互不共用） ---------- */
    case 'vehEngineTank': // 主战坦克：柴油重低轰鸣 + 履带金属咔哒
      tone(t, 44, 52, 0.24, 'sawtooth', 0.075); tone(t, 22, 27, 0.26, 'square', 0.09); nz(t, 0.2, 0.07, 120, 'lowpass'); noiseBurst(0.05, 0.06, 900, 400, 'bandpass');
      break;
    case 'vehEngineIfv': // 步战车：中转速涡轮柴油 + 增压哨音
      tone(t, 92, 112, 0.2, 'sawtooth', 0.055); tone(t, 46, 56, 0.2, 'square', 0.06); nz(t, 0.16, 0.05, 320, 'bandpass'); tone(t, 640, 780, 0.09, 'triangle', 0.028);
      break;
    case 'vehEngineJeep': // 突击车：高转速汽油机 + 排气爆鸣
      tone(t, 178, 226, 0.16, 'sawtooth', 0.05); tone(t, 89, 113, 0.14, 'square', 0.04); nz(t, 0.12, 0.045, 720, 'bandpass'); noiseBurst(0.035, 0.05, 1600, 900, 'bandpass');
      break;
    case 'vehEngineMlrs': // 火箭炮车：重型卡车低速轰鸣 + 液压气阀嘶声
      tone(t, 58, 68, 0.26, 'sawtooth', 0.065); tone(t, 29, 34, 0.26, 'square', 0.08); nz(t, 0.2, 0.06, 170, 'lowpass'); nz(t, 0.18, 0.022, 2100, 'highpass');
      break;
    case 'vehHeliRotor': // 武装直升机：四拍旋翼 + 涡轮高频啸叫
      for (let i = 0; i < 4; i++) setTimeout(() => { try { noiseBurst(0.09, 0.095, 112, 0, 'lowpass'); } catch (e) {} }, i * 82);
      tone(t, 860, 1040, 0.22, 'triangle', 0.02);
      break;
    case 'vehTankFire': // 120mm 主炮：超低频炮口风暴 + 长尾轰鸣
      noiseBurst(1.1, 0.55, 120, 0, 'lowpass', 48); tone(t, 98, 22, 0.6, 'sine', 0.55); tone(t, 200, 38, 0.26, 'sawtooth', 0.18); nz(t, 0.18, 0.32, 1400, 'highpass'); nz(t + 0.05, 0.5, 0.12, 240, 'lowpass');
      break;
    case 'vehIfvFire': // 40mm 机关炮：中频短促炮响（比坦克脆、比机枪钝）
      noiseBurst(0.45, 0.16, 420, 130, 'bandpass', 90); tone(t, 172, 52, 0.13, 'square', 0.24); nz(t, 0.06, 0.15, 2100, 'bandpass', 700); tone(t, 82, 40, 0.16, 'sine', 0.16);
      break;
    case 'vehJeepFire': // 12.7mm 重机枪：高频脆裂枪口 + 轻尾音
      noiseBurst(0.2, 0.11, 540, 140, 'lowpass'); nz(t, 0.045, 0.24, 3200, 'highpass'); tone(t, 138, 58, 0.08, 'triangle', 0.16); nz(t, 0.1, 0.05, 900, 'bandpass');
      break;
    case 'vehHeliGun': // 30mm 链炮：更快更尖的连发「哒哒」声
      nz(t, 0.045, 0.2, 2600, 'bandpass', 1200); tone(t, 262, 118, 0.06, 'square', 0.17); noiseBurst(0.2, 0.07, 620, 180, 'lowpass'); nz(t, 0.03, 0.09, 4200, 'highpass');
      break;
    case 'vehHeliRocket': // 机载火箭弹：短促高频上升「咻——」
      nz(t, 0.36, 0.22, 1100, 'bandpass', 2600); tone(t, 620, 240, 0.32, 'sawtooth', 0.06); noiseBurst(0.18, 0.2, 220, 0, 'lowpass');
      break;
    case 'vehMlrsFire': // 火箭炮齐射首发：多管齐鸣的宽频巨响 + 气浪
      noiseBurst(0.6, 0.38, 300, 90, 'bandpass', 60); tone(t, 88, 34, 0.42, 'sawtooth', 0.28); nz(t, 0.3, 0.2, 160, 'lowpass'); nz(t, 0.45, 0.14, 800, 'bandpass', 2400);
      break;
    case 'vehMlrsRocket': // 火箭炮单发离架：低沉拖尾呼啸（与直升机火箭的高频不同）
      nz(t, 0.5, 0.2, 480, 'bandpass', 1100); tone(t, 290, 105, 0.44, 'sawtooth', 0.075); noiseBurst(0.24, 0.46, 140, 0, 'lowpass', 60);
      break;
    /* ---------- 第 92 批：同轴机枪 / 地狱火导弹专属音效（与主炮 / 火箭弹区分） ---------- */
    case 'vehTankMg': // M1 12.7mm 同轴机枪：厚重金属连点 + 低频枪膛回响
      nz(t, 0.035, 0.18, 2800, 'bandpass', 850); tone(t, 296, 124, 0.052, 'square', 0.13); noiseBurst(0.14, 0.06, 720, 200, 'lowpass'); nz(t, 0.024, 0.06, 5200, 'highpass');
      break;
    case 'vehIfvMg': // CV-90 7.62mm 同轴机枪：更快更脆的连点
      nz(t, 0.028, 0.15, 3500, 'bandpass', 1350); tone(t, 380, 168, 0.044, 'square', 0.115); noiseBurst(0.11, 0.05, 610, 140, 'lowpass'); nz(t, 0.018, 0.07, 4600, 'highpass');
      break;
    case 'vehHeliMissile': // AGM-114 地狱火：点火闷响 + 长尾高速啸叫
      noiseBurst(0.55, 0.36, 180, 0, 'lowpass', 60); tone(t, 120, 46, 0.38, 'sawtooth', 0.16); nz(t, 0.75, 0.18, 900, 'bandpass', 2600); tone(t, 520, 980, 0.5, 'triangle', 0.045);
      break;
    /* ---------- 第 98 批：新载具（八轮步战车 / 自行高炮 / 舰载战机）专属音效 ---------- */
    case 'vehEngineApc': // 八轮步战车：低频涡轮柴油 + 八轮滚动链条咔嗒
      tone(t, 68, 82, 0.21, 'sawtooth', 0.07); tone(t, 34, 41, 0.22, 'square', 0.065); nz(t, 0.18, 0.055, 240, 'bandpass'); noiseBurst(0.045, 0.055, 1250, 520, 'bandpass');
      break;
    case 'vehEngineSpaa': // 自行高炮：双涡轮高频泵动 + 液压伺服嗡鸣
      tone(t, 124, 146, 0.19, 'triangle', 0.06); tone(t, 62, 73, 0.19, 'sawtooth', 0.055); nz(t, 0.15, 0.04, 520, 'bandpass'); tone(t, 880, 720, 0.12, 'sine', 0.028);
      break;
    case 'vehEngineJet': // 舰载战机：涡扇持续啸叫 + 加力燃烧低频脉动
      tone(t, 310, 420, 0.25, 'sawtooth', 0.042); tone(t, 155, 210, 0.25, 'triangle', 0.062); nz(t, 0.22, 0.075, 820, 'bandpass', 0.7); noiseBurst(0.08, 0.05, 130, 0, 'lowpass');
      break;
    case 'vehApcFire': // 30mm 机关炮：中低频重击 + 机匣回弹
      noiseBurst(0.32, 0.14, 460, 150, 'bandpass', 95); tone(t, 155, 56, 0.12, 'square', 0.22); nz(t, 0.055, 0.13, 1850, 'bandpass', 820); tone(t, 76, 44, 0.14, 'sine', 0.13);
      break;
    case 'vehApcMg': // 并列机枪：更短促的金属连点
      nz(t, 0.03, 0.16, 3100, 'bandpass', 950); tone(t, 340, 142, 0.048, 'square', 0.12); noiseBurst(0.12, 0.05, 680, 180, 'lowpass');
      break;
    case 'vehSpaaFire': // 双联 35mm 高炮：尖锐双发脉冲
      for (let q = 0; q < 2; q++) { nz(t + q * 0.032, 0.035, 0.17, 2900, 'bandpass', 1400); tone(t + q * 0.032, 420, 196, 0.045, 'square', 0.105); }
      noiseBurst(0.2, 0.06, 920, 300, 'bandpass'); tone(t, 92, 52, 0.1, 'sine', 0.09);
      break;
    case 'vehSpaaMissile': // 防空导弹：高频弹射离架 + 疾速尾啸
      nz(t, 0.32, 0.25, 1500, 'bandpass', 3400); tone(t, 740, 1280, 0.28, 'sawtooth', 0.07); noiseBurst(0.3, 0.32, 190, 0, 'lowpass', 55); nz(t + 0.04, 0.42, 0.12, 2600, 'highpass');
      break;
    case 'vehJetCannon': // 战机转管机炮：高速旋转电钻般的「滋滋」连发
      nz(t, 0.028, 0.18, 3700, 'bandpass', 1450); tone(t, 520, 230, 0.04, 'square', 0.13); noiseBurst(0.16, 0.05, 1150, 360, 'bandpass'); nz(t, 0.02, 0.055, 5200, 'highpass');
      break;
    case 'vehJetRocket': // 战机空对地火箭：高速破空尖啸 + 弹尾爆燃
      nz(t, 0.3, 0.23, 2100, 'bandpass', 4200); tone(t, 880, 380, 0.26, 'sawtooth', 0.065); noiseBurst(0.24, 0.25, 250, 0, 'lowpass', 70);
      break;
    case 'vehJetMissile': // 空射地狱火：高速俯冲点火 + 双段尾啸
      noiseBurst(0.42, 0.3, 220, 0, 'lowpass', 70); tone(t, 150, 58, 0.28, 'sawtooth', 0.14); nz(t, 0.62, 0.18, 1200, 'bandpass', 3500); tone(t, 660, 1320, 0.42, 'triangle', 0.05); nz(t + 0.08, 0.3, 0.09, 3400, 'highpass');
      break;
    case 'break':
      nz(t, 0.45, 0.34, 420, 'bandpass', 0.8); noiseBurst(0.5, 0.3, 150, 0, 'lowpass', 90); tone(t, 120, 45, 0.25, 'square', 0.12);
      break;
    case 'supply': // 空投补给提示音
      [660, 880].forEach((f, i) => {
        try {
          const o = c.createOscillator(), g = c.createGain();
          o.type = 'square'; o.frequency.value = f;
          g.gain.setValueAtTime(0.0001, t + i * 0.12);
          g.gain.linearRampToValueAtTime(0.06, t + i * 0.12 + 0.015);
          g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.12 + 0.16);
          o.connect(g); g.connect(AUD.bus || AUD.master); o.start(t + i * 0.12); o.stop(t + i * 0.12 + 0.18);
        } catch (e) {}
      });
      break;
    /* 第 29 批：打针回血音效 —— 拔盖「咔」→ 针剂插入「噗嗤」→ 推注嘶声 → 治疗完成上扬提示音（约 1.45s） */
    case 'med': {
      const md = (opt && opt.dur) || 1.45;
      const st = (fn, sec) => setTimeout(() => { if (AUD.ready && !AUD.muted) { try { fn(); } catch (e) {} } }, Math.max(0, sec * 1000));
      st(() => { const n = c.currentTime; nz(n, 0.05, 0.14, 1900, 'bandpass'); tone(n, 760, 420, 0.06, 'square', 0.06); }, 0.02);
      st(() => { const n = c.currentTime; nz(n, 0.085, 0.17, 2400, 'bandpass'); tone(n, 190, 90, 0.08, 'sine', 0.16); }, md * 0.30);
      st(() => { const n = c.currentTime; nz(n, md * 0.48, 0.07, 5200, 'highpass'); tone(n, 620, 1180, md * 0.46, 'triangle', 0.035); }, md * 0.34);
      st(() => { const n = c.currentTime; tone(n, 740, 740, 0.09, 'triangle', 0.055); tone(n + 0.09, 1110, 1110, 0.13, 'triangle', 0.06); }, md * 0.82);
      break;
    }
  }
  } finally { AUD.bus = _prevBus; }
}
G.sfx = sfx;

/* ------------------------------ 多音色语音（WebAudio 合成） ------------------------------ */
const VOICE_PRESETS = [
  { f: 105, form: 620, type: 'sawtooth', vib: 5.5 },   // 0 低沉男声（老练）
  { f: 138, form: 760, type: 'sawtooth', vib: 6.0 },   // 1 浑厚男声
  { f: 178, form: 900, type: 'square', vib: 6.5 },     // 2 青年男声
  { f: 236, form: 1250, type: 'triangle', vib: 7.5 },  // 3 女声（清亮）
  { f: 268, form: 1480, type: 'sawtooth', vib: 8.0 },  // 4 女声（高亢）
  { f: 88, form: 520, type: 'square', vib: 4.5 },      // 5 重低音（凶悍）
  { f: 150, form: 820, type: 'sawtooth', vib: 6.0 }    // 6 玩家自己的声音
];
/* 每类台词：音节数 + 音高曲线 + 单音节时长 */
const VOICE_SAY = {
  kill: { n: 2, curve: [1.12, 0.92], dur: 0.13, gap: 0.035, gain: 0.3 },
  death: { n: 2, curve: [1.05, 0.62], dur: 0.24, gap: 0.05, gain: 0.3 },
  nade: { n: 1, curve: [1.25], dur: 0.2, gap: 0.02, gain: 0.34 },
  tac: { n: 1, curve: [1.15], dur: 0.18, gap: 0.02, gain: 0.3 },
  plant: { n: 3, curve: [1.0, 1.1, 0.9], dur: 0.11, gap: 0.03, gain: 0.28 },
  defuse: { n: 3, curve: [1.15, 1.05, 0.95], dur: 0.11, gap: 0.03, gain: 0.28 },
  streak: { n: 3, curve: [0.95, 1.18, 1.3], dur: 0.13, gap: 0.04, gain: 0.34 },
  // 第 137 批：9 种连杀技能各自独立的语音播报（音节数 / 音高曲线 / 时长 / 音量都不同）
  streak_uav: { n: 3, curve: [1.02, 1.2, 1.34], dur: 0.11, gap: 0.045, gain: 0.32 },
  streak_counteruav: { n: 3, curve: [1.3, 1.2, 0.96], dur: 0.12, gap: 0.05, gain: 0.3 },
  streak_sentry: { n: 4, curve: [0.92, 0.98, 1.08, 1.0], dur: 0.075, gap: 0.025, gain: 0.34 },
  streak_heli: { n: 4, curve: [0.86, 1.04, 1.12, 0.94], dur: 0.14, gap: 0.055, gain: 0.36 },
  streak_emp: { n: 2, curve: [1.38, 0.78], dur: 0.22, gap: 0.05, gain: 0.34 },
  streak_drones: { n: 5, curve: [1.12, 1.24, 1.32, 1.26, 1.4], dur: 0.065, gap: 0.02, gain: 0.3 },
  streak_mortar: { n: 3, curve: [0.82, 0.88, 1.18], dur: 0.15, gap: 0.06, gain: 0.38 },
  streak_arty: { n: 4, curve: [0.78, 0.86, 0.96, 1.22], dur: 0.16, gap: 0.07, gain: 0.4 },
  streak_airstrike: { n: 5, curve: [1.28, 1.34, 1.18, 1.06, 0.86], dur: 0.12, gap: 0.035, gain: 0.36 },
  // 第 142 批：重型喷火器 / 天基激光炮独立语音播报
  streak_flamer: { n: 4, curve: [0.82, 0.9, 1.02, 0.94], dur: 0.13, gap: 0.045, gain: 0.36 },
  streak_laser: { n: 3, curve: [1.45, 1.25, 0.7], dur: 0.19, gap: 0.05, gain: 0.38 },
  cheer: { n: 2, curve: [1.1, 1.25], dur: 0.12, gap: 0.03, gain: 0.26 },
  start: { n: 2, curve: [1.0, 1.08], dur: 0.12, gap: 0.04, gain: 0.24 },
  spot: { n: 2, curve: [1.2, 1.2], dur: 0.1, gap: 0.03, gain: 0.28 },
  tauntFoe: { n: 3, curve: [1.22, 1.34, 1.12], dur: 0.1, gap: 0.03, gain: 0.32 },
  tauntAlly: { n: 3, curve: [1.0, 0.88, 1.05], dur: 0.11, gap: 0.03, gain: 0.28 },
  funny: { n: 4, curve: [1.08, 1.28, 1.32, 1.02], dur: 0.09, gap: 0.03, gain: 0.3 },
  replyAlly: { n: 2, curve: [1.02, 1.14], dur: 0.12, gap: 0.03, gain: 0.26 },
  replyEnemy: { n: 3, curve: [1.16, 1.3, 1.04], dur: 0.1, gap: 0.03, gain: 0.32 },
  tauntPlayer: { n: 3, curve: [1.26, 1.1, 0.96], dur: 0.11, gap: 0.03, gain: 0.34 },
  push: { n: 2, curve: [1.18, 1.28], dur: 0.11, gap: 0.03, gain: 0.3 },
  askCover: { n: 2, curve: [1.08, 0.94], dur: 0.14, gap: 0.03, gain: 0.28 },
  niceTry: { n: 2, curve: [0.98, 1.1], dur: 0.13, gap: 0.03, gain: 0.24 },
  gg: { n: 2, curve: [1.0, 0.9], dur: 0.16, gap: 0.04, gain: 0.24 },
  team: { n: 3, curve: [1.04, 1.16, 1.08], dur: 0.11, gap: 0.03, gain: 0.27 },
  med: { n: 1, curve: [1.04], dur: 0.16, gap: 0.02, gain: 0.24 }
};
function voiceSay(voiceIdx, kind, dist) {
  if (!AUD.ready || AUD.muted || !G.S.settings || !G.S.settings.sfx) return;
  if (!audioResume()) return;
  const pre = VOICE_PRESETS[clamp(voiceIdx | 0, 0, VOICE_PRESETS.length - 1)];
  const say = VOICE_SAY[kind] || VOICE_SAY[kind && kind.indexOf('mode:') === 0 ? 'spot' : 'spot'] || VOICE_SAY.spot;
  const dk = dist == null ? 1 : clamp(1 - (dist || 0) / 46, 0.08, 1);
  const c = AUD.ctx; let t = c.currentTime + 0.01;
  for (let s = 0; s < say.n; s++) {
    const base = pre.f * say.curve[s] * rnd(0.96, 1.05);
    try {
      const o = c.createOscillator(), g = c.createGain(), fl = c.createBiquadFilter();
      o.type = pre.type;
      fl.type = 'bandpass'; fl.frequency.setValueAtTime(pre.form * say.curve[s], t); fl.Q.value = 1.6;
      const o2 = c.createOscillator(), g2 = c.createGain(), fl2 = c.createBiquadFilter();
      o2.type = 'sawtooth'; fl2.type = 'bandpass'; fl2.frequency.setValueAtTime(pre.form * 2.1, t); fl2.Q.value = 2.2;
      o.frequency.setValueAtTime(base, t);
      o.frequency.linearRampToValueAtTime(base * (s === 0 ? 1.04 : 0.9), t + say.dur);
      o2.frequency.setValueAtTime(base * 2.02, t);
      o2.frequency.linearRampToValueAtTime(base * 1.9, t + say.dur);
      // 颤音：让合成音带一点喉音抖动
      const lfo = c.createOscillator(), lg = c.createGain();
      lfo.frequency.value = pre.vib; lg.gain.value = pre.f * 0.022;
      lfo.connect(lg); lg.connect(o.frequency); lg.connect(o2.frequency);
      const vol = say.gain * dk;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + say.dur);
      g2.gain.setValueAtTime(0.0001, t); g2.gain.linearRampToValueAtTime(vol * 0.45, t + 0.018);
      g2.gain.exponentialRampToValueAtTime(0.001, t + say.dur * 0.8);
      o.connect(fl); fl.connect(g); g.connect(AUD.master);
      o2.connect(fl2); fl2.connect(g2); g2.connect(AUD.master);
      o.start(t); o2.start(t); lfo.start(t);
      o.stop(t + say.dur + 0.03); o2.stop(t + say.dur + 0.03); lfo.stop(t + say.dur + 0.03);
    } catch (e) {}
    t += say.dur + say.gap;
  }
  // 起音辅音：一小段带通噪声
  if (dk > 0.25) noiseBurst(0.09 * dk * (say.gain / 0.3), 0.035, pre.form * 1.8, pre.form * 0.9, 'bandpass');
}
G.voiceSay = voiceSay;
G.setMuted = m => { AUD.muted = m; };

/* ------------------------------ 大厅/桌面随机背景音乐（WebAudio 程序化合成，6 首曲目） ------------------------------ */
const MUSIC_TRACKS = [
  { id: 'assault', name: '战区突击', bpm: 108, root: 43, wave: 'sawtooth', prog: [0, 0, 5, 3], scale: [0, 3, 5, 7, 10], style: 'rock', lead: 0.62 },
  { id: 'neon', name: '霓虹夜行', bpm: 100, root: 41, wave: 'square', prog: [0, -2, 3, 5], scale: [0, 2, 3, 7, 8], style: 'synth', lead: 0.7 },
  { id: 'dune', name: '荒漠孤帆', bpm: 92, root: 40, wave: 'triangle', prog: [0, 0, -2, 3], scale: [0, 2, 5, 7, 9], style: 'desert', lead: 0.5 },
  { id: 'polar', name: '极地前哨', bpm: 84, root: 38, wave: 'sine', prog: [0, 4, 5, 2], scale: [0, 2, 4, 7, 9], style: 'ambient', lead: 0.45 },
  { id: 'steel', name: '钢铁洪流', bpm: 118, root: 45, wave: 'sawtooth', prog: [0, -3, 0, 5], scale: [0, 1, 5, 7, 8], style: 'march', lead: 0.58 },
  { id: 'harbor', name: '夜港电波', bpm: 96, root: 39, wave: 'triangle', prog: [0, 3, 5, -2], scale: [0, 3, 5, 6, 7], style: 'synth', lead: 0.55 },
  /* ---- 第 39 批：新增 8 首随机背景音乐（大厅 + 开局战斗共用随机池，共 14 首） ---- */
  { id: 'eclipse', name: '蚀日狂潮', bpm: 124, root: 44, wave: 'sawtooth', prog: [0, 5, 3, -2], scale: [0, 2, 3, 7, 10], style: 'rock', lead: 0.65 },
  { id: 'frost', name: '极寒脉冲', bpm: 88, root: 37, wave: 'sine', prog: [0, 3, 7, 5], scale: [0, 2, 4, 7, 11], style: 'ambient', lead: 0.42 },
  { id: 'titan', name: '泰坦引擎', bpm: 112, root: 46, wave: 'square', prog: [0, 0, -3, 5], scale: [0, 1, 3, 7, 10], style: 'march', lead: 0.6 },
  { id: 'sakura', name: '樱雨节奏', bpm: 104, root: 42, wave: 'triangle', prog: [0, 4, -2, 3], scale: [0, 2, 4, 7, 9], style: 'synth', lead: 0.66 },
  { id: 'duststorm', name: '沙暴突围', bpm: 98, root: 40, wave: 'sawtooth', prog: [0, 5, 7, 3], scale: [0, 2, 5, 7, 10], style: 'desert', lead: 0.55 },
  { id: 'cyberneon', name: '赛博霓虹', bpm: 128, root: 47, wave: 'square', prog: [0, -2, 5, 3], scale: [0, 3, 5, 7, 10], style: 'synth', lead: 0.72 },
  { id: 'outpost', name: '孤城哨歌', bpm: 80, root: 36, wave: 'sine', prog: [0, 2, 5, 4], scale: [0, 2, 3, 5, 7], style: 'ambient', lead: 0.4 },
  { id: 'victory', name: '胜利进行曲', bpm: 116, root: 43, wave: 'sawtooth', prog: [0, 4, 5, 0], scale: [0, 2, 4, 5, 7], style: 'march', lead: 0.6 }
];
const MUSIC = {
  tracks: MUSIC_TRACKS, cur: null, lastId: '', timer: null, gain: null, step: 0, nextT: 0, playing: false, scene: 'lobby',
  /* 第 79 批：战斗音乐只做「开局热场」—— 完整音量奏 hold 秒，然后用 fade 秒线性渐弱到无声后自动停止（不再整局循环） */
  hold: 4, fade: 12, _fadeEnd: 0, _faded: false,
  get trackName() { return this.cur ? this.cur.name : ''; },
  enabled() { return !!(G.S && G.S.settings && G.S.settings.music !== false) && !AUD.muted; },
  /* 第 38 批：背景随机音乐分场景 —— 大厅 / 开局战斗各随机一首，进入战斗自动换曲并压低音量 */
  ensure(scene) {
    scene = scene === 'battle' ? 'battle' : 'lobby';
    if (!this.enabled()) { if (this.playing) this.stop(); return; }
    if (this.playing && AUD.ctx) audioResume();
    // 本局开局音乐已经淡出播完：不再重播（新开一局 / 回大厅时 stop() 之后才会重新播放）
    if (scene === 'battle' && this.scene === 'battle' && this._faded && !this.playing) return;
    if (this.playing && this.scene === scene) return;
    if (!AUD.ready || !AUD.ctx) { this.scene = scene; return; }
    // 音乐总线接到 AUD.master（受「设置 → 音量大小」统一缩放）
    if (!this.gain) { try { this.gain = AUD.ctx.createGain(); this.gain.gain.value = 0.5; this.gain.connect(AUD.master || AUD.ctx.destination); } catch (e) { this.gain = null; } }
    this.scene = scene;
    const pool = this.tracks.filter(t => t.id !== this.lastId);
    this.start(choice(pool.length ? pool : this.tracks));
    if (scene === 'battle') this._planBattleFade(); else this._setLobbyGain();
  },
  _setLobbyGain() {
    this._fadeEnd = 0; this._faded = false;
    if (!this.gain || !this.gain.gain) return;
    try {
      if (AUD.ctx) { const g = this.gain.gain, now = AUD.ctx.currentTime; g.cancelScheduledValues(now); g.setValueAtTime(0.5, now); }
      else this.gain.gain.value = 0.5;
    } catch (e) { try { this.gain.gain.value = 0.5; } catch (e2) {} }
  },
  _planBattleFade() {
    this._faded = false;
    if (!this.gain || !this.gain.gain || !AUD.ctx) { this._fadeEnd = 0; return; }
    try {
      const g = this.gain.gain, now = AUD.ctx.currentTime;
      const hold = Math.max(0, +this.hold || 0), fade = Math.max(0.05, +this.fade || 0.05);
      g.cancelScheduledValues(now);
      g.setValueAtTime(0.34, now);
      g.setValueAtTime(0.34, now + hold);
      g.linearRampToValueAtTime(0.0001, now + hold + fade);
      this._fadeEnd = now + hold + fade;
    } catch (e) { this._fadeEnd = 0; }
  },
  _tickFade() {
    // 每秒 90ms 的 pump 里检查：开局音乐已经渐弱到无声 → 停止合成（不再生成新音符）并标记本局已播完
    if (!this.playing || !this._fadeEnd || !AUD.ctx) return false;
    if (AUD.ctx.currentTime < this._fadeEnd) return false;
    this.stop();
    this._faded = true;
    try { const g = this.gain.gain, now = AUD.ctx.currentTime; g.cancelScheduledValues(now); g.setValueAtTime(0.0001, now); } catch (e) { try { this.gain.gain.value = 0.0001; } catch (e2) {} }
    return true;
  },
  start(tr) {
    if (!tr) return;
    this.stop();
    if (!AUD.ready || !AUD.ctx) { this.cur = tr; this.lastId = tr.id; return; }
    this.cur = tr; this.lastId = tr.id; this.playing = true; this.step = 0;
    audioResume(true);
    this.nextT = AUD.ctx.currentTime + 0.1;
    this.timer = setInterval(() => this.pump(), 90);
  },
  stop() {
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
    this.playing = false;
    this._fadeEnd = 0; this._faded = false;
  },
  next() {
    const pool = this.tracks.filter(t => t.id !== this.lastId);
    const tr = choice(pool.length ? pool : this.tracks);
    // 第 40 批：只要音乐开启且音频就绪，切歌立即播放所选曲目（修复未播放时 next 选曲与 ensure 随机曲不一致）
    if (this.enabled() && AUD.ready && AUD.ctx) { this.start(tr); if (this.scene === 'battle') this._planBattleFade(); } else { this.cur = tr; this.lastId = tr.id; }
    return tr;
  },
  _tone(freq, t, dur, wave, vol, slideTo) {
    const c = AUD.ctx; if (!c) return;
    try {
      const o = c.createOscillator(), g = c.createGain();
      o.type = wave || 'triangle'; o.frequency.setValueAtTime(freq, t);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + Math.min(0.025, dur * 0.3));
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g); g.connect(this.gain || AUD.master); o.start(t); o.stop(t + dur + 0.03);
    } catch (e) {}
  },
  _noise(t, dur, vol, f, type) {
    const c = AUD.ctx; if (!c || !AUD.noise) return;
    try {
      const src = c.createBufferSource(), g = c.createGain(), fl = c.createBiquadFilter();
      src.buffer = AUD.noise; fl.type = type || 'highpass'; fl.frequency.setValueAtTime(f || 3000, t);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(fl); fl.connect(g); g.connect(this.gain || AUD.master);
      src.start(t); src.stop(t + dur + 0.02);
    } catch (e) {}
  },
  pump() {
    if (!this.playing || !AUD.ready || !AUD.ctx || !this.cur) return;
    if (!this.enabled()) { this.stop(); return; }
    if (this._tickFade()) return;
    const c = AUD.ctx; if (c.state !== 'running') { audioResume(); return; }
    const tr = this.cur, spb = 60 / tr.bpm / 4;
    if (this.nextT < c.currentTime - 0.15) this.nextT = c.currentTime + 0.05;
    let guard = 0;
    while (this.nextT < c.currentTime + 0.22 && guard++ < 24) { this.stepSound(tr, this.step, this.nextT, spb); this.step++; this.nextT += spb; }
  },
  stepSound(tr, step, t, spb) {
    const bar = Math.floor(step / 16) % 4, s16 = step % 16;
    const root = tr.root + (tr.prog[bar] || 0);
    const mf = n => 440 * Math.pow(2, (n - 69) / 12);
    // 鼓组
    if (tr.style !== 'ambient') {
      const kickPat = tr.style === 'march' ? [1,0,0,0, 0,0,1,0, 1,0,0,0, 0,0,0,0]
        : (tr.style === 'synth' ? [1,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,1,0]
        : [1,0,0,0, 0,0,1,0, 1,0,0,0, 0,0,0,0]);
      if (kickPat[s16]) this._tone(120, t, 0.16, 'sine', 0.17, 42);
      if (s16 === 4 || s16 === 12) this._noise(t, 0.12, 0.075, 1900, 'highpass');
      if (s16 % 2 === 0) this._noise(t, 0.035, 0.02, 7000, 'highpass');
    } else if (s16 % 8 === 0) this._tone(90, t, 0.5, 'sine', 0.08, 50);
    // 贝斯
    if (s16 % 2 === 0) {
      const bn = root + [0, 0, 7, 0, 0, 7, 12, 7][(s16 / 2) % 8] - 12;
      this._tone(mf(bn), t, spb * 1.7, tr.wave === 'sawtooth' ? 'sawtooth' : tr.wave, 0.07);
    }
    // 铺底和声（每小节）
    if (s16 === 0) for (const iv of [0, 7, 12]) this._tone(mf(root + iv), t, spb * 15, 'triangle', 0.02);
    // 主旋律
    if (s16 % 2 === 0 && Math.random() < tr.lead) {
      const sc = tr.scale, deg = sc[Math.floor(Math.random() * sc.length)], oct = Math.random() < 0.3 ? 12 : 0;
      const wv = tr.style === 'ambient' ? 'sine' : (tr.style === 'synth' ? 'square' : 'triangle');
      this._tone(mf(root + 24 + deg + oct), t, spb * (Math.random() < 0.25 ? 3.6 : 1.6), wv, tr.style === 'ambient' ? 0.038 : 0.045);
    }
  }
};
G.MUSIC_TRACKS = MUSIC_TRACKS;
G.Music = MUSIC;
