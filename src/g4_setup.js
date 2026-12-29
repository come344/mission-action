/* ============================================================
 * g4_game.js —— 战斗核心 / 模式规则 / 自动战斗 / 结算
 * ============================================================ */
'use strict';

/* ============================================================
 * 第 28 批：手机横屏旋转时的媒体查询换算
 * CSS 的 @media 永远按真实视口（竖屏 390×844）求值，而 #stage 已被旋转成横屏逻辑尺寸 844×390。
 * 因此竖持自动横屏时，按“逻辑横屏宽高 + coarse 指针”重新求值所有顶层 @media 块并展开成普通规则，
 * 让大厅 / HUD / 设置 / 触屏按键等 460px 以下紧凑布局与原生横屏完全一致。
 * ============================================================ */
function _evalLandMedia(cond, lw, lh) {
  const parts = String(cond || '').split(',');
  for (let p of parts) {
    p = p.trim().toLowerCase();
    if (!p) continue;
    let ok = true;
    for (const raw of p.split(/\s+and\s+/)) {
      const f = raw.trim();
      if (!f || f === 'all' || f === 'screen' || f === 'only screen') continue;
      const m = f.match(/^\(\s*([a-z-]+)\s*(?::\s*([^)]+))?\)$/);
      if (!m) { continue; }
      const feat = m[1], val = (m[2] || '').trim();
      const num = parseFloat(val);
      if (feat === 'max-width') ok = ok && lw <= num;
      else if (feat === 'min-width') ok = ok && lw >= num;
      else if (feat === 'max-height') ok = ok && lh <= num;
      else if (feat === 'min-height') ok = ok && lh >= num;
      else if (feat === 'orientation') ok = ok && (val === 'landscape' ? lw > lh : lh >= lw);
      else if (feat === 'pointer' || feat === 'any-pointer') ok = ok && val === 'coarse';
      else if (feat === 'hover' || feat === 'any-hover') ok = ok && val === 'none';
      else if (feat === 'prefers-reduced-motion') ok = ok && val === 'no-preference';
      if (!ok) break;
    }
    if (ok) return true;
  }
  return false;
}
function _findCssBrace(css, from) {
  // 从 from 起找到第一个不在注释/字符串里的 '{'（返回 -1 表示没有）
  let i = from, q = '';
  while (i < css.length) {
    const c = css[i];
    if (q) { if (c === '\\') { i += 2; continue; } if (c === q) q = ''; i++; continue; }
    if (c === '"' || c === "'") { q = c; i++; continue; }
    if (c === '/' && css[i + 1] === '*') { const e = css.indexOf('*/', i + 2); i = e < 0 ? css.length : e + 2; continue; }
    if (c === '{') return i;
    i++;
  }
  return -1;
}
function _matchCssBlock(css, open) {
  // open 指向 '{'；返回匹配 '}' 之后的下标
  let depth = 0, i = open, q = '';
  while (i < css.length) {
    const c = css[i];
    if (q) { if (c === '\\') { i += 2; continue; } if (c === q) q = ''; i++; continue; }
    if (c === '"' || c === "'") { q = c; i++; continue; }
    if (c === '/' && css[i + 1] === '*') { const e = css.indexOf('*/', i + 2); i = e < 0 ? css.length : e + 2; continue; }
    if (c === '{') depth++;
    else if (c === '}') { depth--; if (depth === 0) return i + 1; }
    i++;
  }
  return css.length;
}
function _cssForLandscape(css, lw, lh) {
  const out = []; let i = 0; const n = css.length;
  while (i < n) {
    // 注释原样保留
    if (css[i] === '/' && css[i + 1] === '*') { const e = css.indexOf('*/', i + 2); const end = e < 0 ? n : e + 2; out.push(css.slice(i, end)); i = end; continue; }
    if (css.substr(i, 6).toLowerCase() === '@media' && (i === 0 || !/[a-zA-Z0-9_-]/.test(css[i - 1]))) {
      const open = _findCssBrace(css, i + 6);
      if (open > 0) {
        const cond = css.slice(i + 6, open).trim();
        const end = _matchCssBlock(css, open);
        if (_evalLandMedia(cond, lw, lh)) out.push(css.slice(open + 1, end - 1));
        i = end; continue;
      }
    }
    out.push(css[i]); i++;
  }
  return out.join('');
}
/* 第 28 批补充：旋转后 CSS 的 vw/vh 仍按真实竖屏视口求值（如 92vw=358px），必须换算为逻辑横屏宽高
 * 否则排位匹配框 / 回放画面 / 击杀播报等会按竖屏尺寸变窄或变得超高。 */
function _landViewportUnits(css, lw, lh) {
  return String(css || '').replace(/(\d+(?:\.\d+)?)(dvw|dvh|vmin|vmax|vw|vh)\b/g, (m, num, unit) => {
    const n = parseFloat(num);
    if (!Number.isFinite(n)) return m;
    if (unit === 'vw' || unit === 'dvw') return parseFloat((n * lw / 100).toFixed(2)) + 'px';
    if (unit === 'vh' || unit === 'dvh') return parseFloat((n * lh / 100).toFixed(2)) + 'px';
    if (unit === 'vmin') return parseFloat((n * Math.min(lw, lh) / 100).toFixed(2)) + 'px';
    if (unit === 'vmax') return parseFloat((n * Math.max(lw, lh) / 100).toFixed(2)) + 'px';
    return m;
  });
}


/* 第 74 批：人机聊天智能 @其他角色名 —— 依据对方刚刚的行为（击杀 / 连杀 / 阵亡 / 占点 / 打针 / 残血 / 空闲）挑语气，
 * 占位符 {n}=被 @ 的昵称、{s}=连杀数；语言覆盖 zh / 拼音(复用中文) / en / es / ja / ru */
const BOT_MENTION_TPL = {
  bKillA: {
    zh: ['@{n} 这枪干净利落，漂亮！', '@{n} 好枪法，我帮你盯另一侧。'],
    en: ['@{n} clean shot, nice work!', '@{n} good kill, I will hold the other side.'],
    es: ['@{n} disparo limpio, buen trabajo!', '@{n} buena baja, yo cubro el otro lado.'],
    ja: ['@{n} 見事なキルだ、助かる！', '@{n} いい撃破、反対側は任せろ。'],
    ru: ['@{n} чистый выстрел, молодец!', '@{n} хороший фраг, прикрою с другой стороны.']
  },
  bKillF: {
    zh: ['@{n} 别得意，下一个角色就是我拿下你。', '@{n} 运气不错，我记住你了。'],
    en: ['@{n} do not celebrate, you are next on my list.', '@{n} lucky one, I remember you.'],
    es: ['@{n} no te confíes, te tengo en la lista.', '@{n} tuviste suerte, te recuerdo.'],
    ja: ['@{n} 調子に乗るな、次は俺が行く。', '@{n} 今のは運だ、覚えておけ。'],
    ru: ['@{n} не радуйся, ты следующий в списке.', '@{n} повезло, я тебя запомнил.']
  },
  bStreakA: {
    zh: ['@{n} 已经 {s} 连杀了，跟上他的节奏！', '@{n} {s} 连杀，我们一起推进。'],
    en: ['@{n} on a {s} streak, push with him!', '@{n} {s} kills in a row, move up together.'],
    es: ['@{n} racha de {s}, vamos con él!', '@{n} {s} seguidas, avanzamos juntos.'],
    ja: ['@{n} {s} 連続キル、合わせて押すぞ！', '@{n} の {s} 連殺に続け。'],
    ru: ['@{n} серия {s}, идём за ним!', '@{n} {s} подряд, двигаемся вместе.']
  },
  bDiedA: {
    zh: ['@{n} 倒了，我顶他的位置。', '@{n} 别急着出来，我先把角度补上。'],
    en: ['@{n} is down, I am taking his spot.', '@{n} stay back, I will cover that angle.'],
    es: ['@{n} cayó, yo tomo su posición.', '@{n} espera, cubro ese ángulo.'],
    ja: ['@{n} がやられた、位置は俺が埋める。', '@{n} 出てくるな、角度は俺が埋める。'],
    ru: ['@{n} упал, я займу его позицию.', '@{n} не высовывайся, я прикрою угол.']
  },
  bDiedF: {
    zh: ['@{n} 刚才那波是我收的，学着点。', '@{n} 又是他冲太前，别学他。'],
    en: ['@{n} that was my kill, take notes.', '@{n} pushed too far again, do not copy him.'],
    es: ['@{n} esa baja fue mía, toma nota.', '@{n} otra vez adelantó demasiado, no lo imites.'],
    ja: ['@{n} 今のは俺が取った、参考にしろ。', '@{n} また突っ込みすぎだ、真似するな。'],
    ru: ['@{n} это мой фраг, учись.', '@{n} снова вылез слишком далеко, не повторяй.']
  },
  bObjA: {
    zh: ['@{n} 在目标点里顶着，帮他架枪！', '@{n} 已经进点了，别让他一个人。'],
    en: ['@{n} is holding the objective, cover him!', '@{n} is on the point, do not leave him alone.'],
    es: ['@{n} está en el objetivo, cúbrelo!', '@{n} ya entró al punto, no lo dejes solo.'],
    ja: ['@{n} が目標地点にいる、援護しろ！', '@{n} が点に入った、一人にするな。'],
    ru: ['@{n} держит точку, прикройте его!', '@{n} уже на точке, не оставляйте одного.']
  },
  bMedA: {
    zh: ['@{n} 在打针，帮他挡两秒。', '@{n} 血补上再说，我压住正面。'],
    en: ['@{n} is healing, cover him for a second.', '@{n} patch up first, I will hold the front.'],
    es: ['@{n} se está curando, cúbrelo un segundo.', '@{n} cúrate primero, yo aguanto el frente.'],
    ja: ['@{n} が回復中だ、少し援護しろ。', '@{n} 先に回復しろ、正面は俺が持つ。'],
    ru: ['@{n} лечится, прикройте на секунду.', '@{n} сначала подлатайся, я держу фронт.']
  },
  bLowF: {
    zh: ['@{n} 血不多了，压上去收掉他。', '@{n} 还在打针，别给他机会。'],
    en: ['@{n} is low, push and finish it.', '@{n} is healing, do not give him time.'],
    es: ['@{n} está bajo de vida, remátalo.', '@{n} se está curando, no le des tiempo.'],
    ja: ['@{n} は残りわずかだ、押し込め。', '@{n} が回復中だ、時間を与えるな。'],
    ru: ['@{n} почти без здоровья, добивай.', '@{n} лечится, не давай времени.']
  },
  bIdleA: {
    zh: ['@{n} 跟我走侧路，正面人太多。', '@{n} 换弹了吗，我帮你看着。'],
    en: ['@{n} take the flank with me, front is crowded.', '@{n} reloading? I am watching your back.'],
    es: ['@{n} vamos por el flanco, el frente está lleno.', '@{n} recargando? te cubro.'],
    ja: ['@{n} 側面から行くぞ、正面は多い。', '@{n} リロード中か、見ててやる。'],
    ru: ['@{n} идём во фланг, спереди тесно.', '@{n} перезаряжаешься? Я прикрою.']
  },
  bIdleF: {
    zh: ['@{n} 别老躲着，出来对一枪。', '@{n} 你们那边还剩几个人？'],
    en: ['@{n} stop hiding, come out and trade.', '@{n} how many of you are left over there?'],
    es: ['@{n} deja de esconderte, sal a cambiar.', '@{n} cuántos quedan por ahí?'],
    ja: ['@{n} 隠ってないで出てこい。', '@{n} そっちは残り何人だ？'],
    ru: ['@{n} хватит прятаться, выходи на размен.', '@{n} сколько вас там осталось?']
  }
};

/* 第 73 批：人机聊天智能 @玩家 —— 按玩家当前行为（击杀 / 连杀 / 阵亡 / 残血 / 打针 / 占点 / 回话 / 空闲）
 * 由敌友双方选取不同语气台词，模板支持 zh / 拼音(复用中文) / en / es / ja / ru，{n}=玩家名，{s}=连杀数，{k}=本局击杀数 */
const PLAYER_MENTION_TPL = {
  replyAlly: {
    zh: ['@{n} 收到，我马上配合你！', '@{n} 明白，先帮你架住侧翼。', '@{n} 好，这就按你说的打！'],
    en: ['@{n} copy that, moving with you!', '@{n} got it, I will cover your flank.'],
    es: ['@{n} recibido, voy contigo!', '@{n} entendido, cubro tu flanco.'],
    ja: ['@{n} 了解、すぐ合わせる！', '@{n} わかった、側面を援護する。'],
    ru: ['@{n} принял, иду с тобой!', '@{n} понял, прикрою фланг.']
  },
  replyEnemy: {
    zh: ['@{n} 少说两句，有本事对枪赢我。', '@{n} 话挺多，等下别躲掩体后面。', '@{n} 收到你的挑战了，来正面碰碰。'],
    en: ['@{n} less talk, win the gunfight first.', '@{n} bold words, do not hide behind cover.'],
    es: ['@{n} menos charla, gánale al duelo primero.', '@{n} palabras grandes, no te escondas.'],
    ja: ['@{n} 口だけか、撃ち合いで勝ってみせろ。', '@{n} 挑発は受けた、正面で来い。'],
    ru: ['@{n} меньше слов, сначала выиграй перестрелку.', '@{n} смело сказано, не прячься за укрытием.']
  },
  pKillAlly: {
    zh: ['@{n} 这枪漂亮，继续保持！', '好击杀 @{n}，我帮你盯另一侧。', '@{n} 刚才那个预判可以啊！'],
    en: ['@{n} clean shot, keep it going!', 'Nice kill @{n}, I am watching the other side.'],
    es: ['@{n} buen disparo, sigue así!', 'Buena baja @{n}, yo vigilo el otro lado.'],
    ja: ['@{n} ナイスキル、その調子だ！', 'いい撃破だ @{n}、反対側は任せろ。'],
    ru: ['@{n} отличный выстрел, так держать!', 'Хороший фраг @{n}, я слежу за другой стороной.']
  },
  pStreakAlly: {
    zh: ['@{n} 已经 {s} 连杀了，太猛了！', '@{n} {s} 连杀到手，我们跟着你推进！'],
    en: ['@{n} {s} kills in a row, unreal!', '@{n} on a {s} streak, push with you!'],
    es: ['@{n} {s} bajas seguidas, increíble!', 'Racha de {s} para @{n}, vamos contigo!'],
    ja: ['@{n} {s} 連続キル、すごい！', '@{n} の {s} 連殺に合わせて押すぞ！'],
    ru: ['@{n} {s} фрагов подряд, мощно!', 'Серия из {s} у @{n}, идём за тобой!']
  },
  pKillFoe: {
    zh: ['@{n} 别得意，下一枪就还你。', '@{n} 运气好而已，我记住你了。', '@{n} 这波算你的，接下来轮到我。'],
    en: ['@{n} do not celebrate, the next one is mine.', '@{n} lucky shot, I have my eye on you.'],
    es: ['@{n} no te confíes, la próxima es mía.', '@{n} suerte tuviste, te tengo en la mira.'],
    ja: ['@{n} 調子に乗るな、次はこっちだ。', '@{n} 今のは運だ、覚えておけ。'],
    ru: ['@{n} не радуйся, следующий фраг мой.', '@{n} повезло, теперь я тебя запомнил.']
  },
  pStreakFoe: {
    zh: ['@{n} 已经 {s} 连杀了吗，该我终结你了！', '@{n} 连杀 {s} 个就飘了？我来断你的连杀。'],
    en: ['@{n} a {s} streak? I will be the one to end it.', '@{n} {s} kills in a row, time to stop you.'],
    es: ['@{n} racha de {s}, yo la corto ahora.', '@{n} {s} seguidas y ya te crees invencible?'],
    ja: ['@{n} {s} 連殺か、俺が止めてやる。', '@{n} 連殺 {s} で浮かれるな、次はない。'],
    ru: ['@{n} серия {s}? Я её и остановлю.', '@{n} {s} подряд, пора тебя снять.']
  },
  pDiedAlly: {
    zh: ['@{n} 先别急着复活，我过去接你。', '@{n} 注意那个角度，刚才有人架枪。', '@{n} 稳住，这波我帮你报仇。'],
    en: ['@{n} hold on, I am coming to cover you.', 'Watch that angle @{n}, someone is holding it.'],
    es: ['@{n} espera, voy a cubrirte.', 'Cuidado con ese ángulo @{n}, hay alguien.'],
    ja: ['@{n} 少し待ってろ、援護に向かう。', '@{n} あの角度に警戒しろ、敵が張ってる。'],
    ru: ['@{n} держись, я иду прикрыть.', 'Осторожно с этого угла @{n}, там враг.']
  },
  pDiedFoe: {
    zh: ['@{n} 刚才那一下不错，不过赢得是我。', '@{n} 倒下了还这么安静？下局再来。', '@{n} 这次我先收下你的分数了。'],
    en: ['@{n} good try, but that round was mine.', '@{n} down already? Run it back next round.'],
    es: ['@{n} buen intento, pero esa fue mía.', '@{n} ¿ya caíste? Otra vez en la próxima.'],
    ja: ['@{n} 悪くない一撃だった、だが俺の勝ちだ。', '@{n} もう倒れたのか、次は頼むぞ。'],
    ru: ['@{n} неплохо, но этот фраг мой.', '@{n} уже упал? Давай ещё раз.']
  },
  pMedAlly: {
    zh: ['@{n} 你打针，我帮你盯前方。', '@{n} 先补血，别急着露头，我掩护你。'],
    en: ['@{n} use your medkit, I am watching ahead.', '@{n} heal up first, I will cover you.'],
    es: ['@{n} cúrate, yo vigilo el frente.', '@{n} primero sánate, te cubro.'],
    ja: ['@{n} 治療してろ、前は見ておく。', '@{n} 先に回復しろ、援護する。'],
    ru: ['@{n} лечись, я смотрю вперёд.', '@{n} сначала подлечись, я прикрою.']
  },
  pMedFoe: {
    zh: ['@{n} 现在打针？正好抓你空档！', '@{n} 躲在后面打针也没用，我听见了。'],
    en: ['@{n} healing now? Perfect timing for me.', '@{n} I can hear that medkit, no use hiding.'],
    es: ['@{n} ¿curándote ahora? Justo a tiempo.', '@{n} escucho ese botiquín, no sirve esconderse.'],
    ja: ['@{n} 今回復してるな、逃がさない。', '@{n} 治療音が聞こえるぞ、隠れても無駄だ。'],
    ru: ['@{n} лечишься? Как раз вовремя.', '@{n} я слышу аптечку, прятаться бесполезно.']
  },
  pLowAlly: {
    zh: ['@{n} 你血量不多了，先退后一点。', '@{n} 残血别硬顶，我上去换你下来。'],
    en: ['@{n} you are low, fall back a bit.', '@{n} do not push at low HP, I will take this angle.'],
    es: ['@{n} tienes poca vida, retrocede un poco.', '@{n} no avances herido, yo tomo ese ángulo.'],
    ja: ['@{n} 残りHPが少ない、少し下がれ。', '@{n} 低HPで押すな、この角度は俺が行く。'],
    ru: ['@{n} у тебя мало HP, отойди чуть назад.', '@{n} не лезь на низком HP, я займу угол.']
  },
  pLowFoe: {
    zh: ['@{n} 已经残血了，还想往哪跑？', '@{n} 血量这么低就别硬撑了。'],
    en: ['@{n} you are low on health, where will you run?', '@{n} bleeding out already? Stop hiding.'],
    es: ['@{n} estás bajo de vida, ¿a dónde vas?', '@{n} ya sangras, deja de esconderte.'],
    ja: ['@{n} もう瀕死だな、どこに逃げる？', '@{n} そのHPじゃ隠れても遅いぞ。'],
    ru: ['@{n} ты уже на последнем дыхании, куда бежать?', '@{n} кончается здоровье? Хватит прятаться.']
  },
  pObjAlly: {
    zh: ['@{n} 点位交给你，我马上赶到支援。', '@{n} 你在目标点里，我替你守入口。'],
    en: ['@{n} hold the point, I am inbound to support.', '@{n} you are on the objective, I guard the entry.'],
    es: ['@{n} aguanta el punto, voy en camino.', '@{n} estás en el objetivo, yo cuido la entrada.'],
    ja: ['@{n} 拠点は任せた、すぐ支援に行く。', '@{n} 目標点にいるな、入口は俺が守る。'],
    ru: ['@{n} держи точку, я уже иду на помощь.', '@{n} ты на цели, я прикрою вход.']
  },
  pObjFoe: {
    zh: ['@{n} 别想安稳占点，我马上到！', '@{n} 在点里露头了，集火那个位置。'],
    en: ['@{n} do not get comfortable on that point.', '@{n} spotted you on the objective, focus that spot.'],
    es: ['@{n} no te acomodes en el punto.', '@{n} te vi en el objetivo, fuego a esa zona.'],
    ja: ['@{n} 拠点を楽に取れると思うな。', '@{n} 目標点で見つけた、集中砲火だ。'],
    ru: ['@{n} не рассчитывай спокойно взять точку.', '@{n} вижу тебя на цели, огонь по ней.']
  },
  pIdleAlly: {
    zh: ['@{n} 刚才几枪打得不错，跟紧队伍。', '@{n} 注意和队友保持距离，我来补位。'],
    en: ['@{n} nice shooting, stay close to the squad.', '@{n} keep spacing with us, I will fill in.'],
    es: ['@{n} buenos disparos, mantente cerca del equipo.', '@{n} cuida la distancia, yo cubro el hueco.'],
    ja: ['@{n} さっきの撃ち方よかった、隊列について来い。', '@{n} 味方との距離を保て、俺が埋める。'],
    ru: ['@{n} хорошо стреляешь, держись ближе к отряду.', '@{n} соблюдай дистанцию, я прикрою.']
  },
  pIdleFoe: {
    zh: ['@{n} 别以为领先几分就稳了，追分开始了。', '@{n} 上次算你走运，这次盯紧你了。'],
    en: ['@{n} a few points do not mean you won, I am coming back.', '@{n} last time was luck, I am watching you now.'],
    es: ['@{n} unos puntos no son la victoria, voy por ti.', '@{n} la última fue suerte, ahora te vigilo.'],
    ja: ['@{n} 少しリードしたくらいで勝った気になるな。', '@{n} 前回は運だった、今度は見てるぞ。'],
    ru: ['@{n} пара очков ещё не победа, я догоняю.', '@{n} в прошлый раз повезло, теперь слежу за тобой.']
  }
};



/* ============ 第 89 批：性能可观测性（?debug=1 面板 + performance 标记 + 帧时间采样） ============ */
G.Perf = {
  marks: [], frameMs: [], lastFrame: 0, _overlay: null, _lastOverlay: 0, _acc: 0,
  mark(name, extra) {
    const e = { name: String(name), at: Math.round(performance.now()), extra: extra == null ? null : extra };
    this.marks.push(e); if (this.marks.length > 160) this.marks.shift();
    try { if (typeof performance !== 'undefined' && performance.mark) performance.mark(name); } catch (err) { }
    return e;
  },
  debugEnabled() { try { return /[?&]debug=1\b/.test(location.search) || window.COD_DEBUG === true; } catch (e) { return false; } },
  frame(now) {
    if (!this.lastFrame) this.lastFrame = now || performance.now();
    const dt = Math.max(0, (now || performance.now()) - this.lastFrame); this.lastFrame = now || performance.now();
    if (dt > 0 && dt < 2000) { this.frameMs.push(dt); if (this.frameMs.length > 240) this.frameMs.shift(); }
    if (this._overlay && (now || performance.now()) - this._lastOverlay > 400) this.updateOverlay(now || performance.now());
  },
  snapshot() {
    const arr = this.frameMs.slice(-120); const sorted = arr.slice().sort((a, b) => a - b);
    const avg = arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;
    const p95 = sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] : 0;
    const r = G.Game && G.Game.renderer; const info = r && r.info && r.info.render; const mi = G.Game && G.Game._mainRenderInfo;
    let heap = null; try { if (performance.memory) heap = +(performance.memory.usedJSHeapSize / 1048576).toFixed(1); } catch (e) { }
    // 第 109 批：优先取 render3D 捕获的主场景统计（否则帧末读到的是 SMAA 后处理 1 draw / 2 tri）
    return { fps: avg > 0 ? +(1000 / avg).toFixed(1) : 0, frameAvgMs: +avg.toFixed(2), frameP95Ms: +p95.toFixed(2), frames: arr.length,
      drawCalls: mi ? mi.calls : (info ? info.calls : 0), triangles: mi ? mi.triangles : (info ? info.triangles : 0), heapMB: heap, userAgent: navigator.userAgent || '', debug: this.debugEnabled(), marks: this.marks.slice(-20) };
  },
  initOverlay() {
    if (!this.debugEnabled() || this._overlay) return;
    try {
      const d = document.createElement('div'); d.id = 'perfOverlayDebug';
      d.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:2147483000;pointer-events:none;max-width:320px;padding:6px 8px;border-radius:6px;background:rgba(4,8,12,.78);color:#9ff0ff;border:1px solid rgba(58,215,255,.35);font:11px/1.45 ui-monospace,Menlo,Consolas,monospace;white-space:pre-wrap;text-shadow:0 1px 0 #000';
      document.body.appendChild(d); this._overlay = d; this.updateOverlay(performance.now());
    } catch (e) { }
  },
  updateOverlay(now) {
    this._lastOverlay = now || performance.now(); if (!this._overlay) return;
    const s = this.snapshot(); const lastMarks = s.marks.slice(-4).map(m => m.name + (m.extra != null ? '=' + m.extra : '')).join(' | ');
    this._overlay.textContent = 'FPS ' + s.fps + '  P95 ' + s.frameP95Ms + 'ms  帧均 ' + s.frameAvgMs + 'ms\n' +
      'Draw ' + s.drawCalls + '  Tri ' + s.triangles + '  Heap ' + (s.heapMB == null ? 'n/a' : s.heapMB + 'MB') + '\n' +
      'marks: ' + (lastMarks || '-');
  }
};
