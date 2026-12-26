function escapeHtml(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

/* 干员矢量头像（第 14 批：支持二次元角色的发型 / 瞳色 / 大眼像素风头像） */
function operatorSVG(outfitIdx, gender) {
  const o = OUTFITS[outfitIdx] || OUTFITS[0];
  const hex = n => '#' + ((n >>> 0) & 0xffffff).toString(16).padStart(6, '0');
  const female = gender === 'female';
  const hw = female ? 27 : 30, ux = female ? 46 : 40, uw = female ? 28 : 40, vx = female ? 44 : 38, vw = female ? 32 : 44;
  const legX1 = female ? 50 : 45, legX2 = female ? 63 : 63, legW = female ? 8 : 12;
  const armL = female ? 33 : 26, armR = female ? 78 : 84;
  const hair = hex(o.hair != null ? o.hair : o.helm), eye = hex(o.eye != null ? o.eye : 0x3fb8ff), ac = hex(o.accent), hm = hex(o.helm), sk = hex(o.skin);
  const cx = 60, hy = 34 - hw;
  let headBack = '', headFront = '';
  if (o.anime) {
    headBack += `<rect x="${cx - hw / 2 - 4}" y="${hy - 3}" width="${hw + 8}" height="${Math.round(hw * 0.5)}" rx="4" fill="${hair}"/>`;
    if (o.hairStyle === 'long' || o.hairStyle === 'wings') headBack += `<rect x="${cx - hw / 2 - 2}" y="${hy + 4}" width="${hw + 4}" height="58" rx="4" fill="${hair}"/>`;
    if (o.hairStyle === 'bob') headBack += `<rect x="${cx - hw / 2 - 6}" y="${hy + 6}" width="${hw + 12}" height="26" rx="5" fill="${hair}"/>`;
    if (o.hairStyle === 'twin') {
      const tx1 = cx - hw / 2 - 15, tx2 = cx + hw / 2 + 5;
      headBack += `<rect x="${tx1}" y="${hy + 6}" width="10" height="44" rx="4" fill="${hair}"/><rect x="${tx2}" y="${hy + 6}" width="10" height="44" rx="4" fill="${hair}"/>` +
        `<rect x="${tx1 - 1}" y="${hy + 5}" width="12" height="6" rx="2" fill="${ac}"/><rect x="${tx2 - 1}" y="${hy + 5}" width="12" height="6" rx="2" fill="${ac}"/>` +
        `<rect x="${tx1}" y="${hy + 46}" width="10" height="6" rx="2" fill="${ac}"/><rect x="${tx2}" y="${hy + 46}" width="10" height="6" rx="2" fill="${ac}"/>`;
    }
    if (o.hairStyle === 'cat') {
      headBack += `<path d="M ${cx - hw / 2 - 1} ${hy + 2} L ${cx - hw / 2 + 3} ${hy - 13} L ${cx - hw / 2 + 11} ${hy + 1} Z" fill="${ac}"/><path d="M ${cx + hw / 2 + 1} ${hy + 2} L ${cx + hw / 2 - 3} ${hy - 13} L ${cx + hw / 2 - 11} ${hy + 1} Z" fill="${ac}"/>`;
    }
    if (o.hairStyle === 'bunny') {
      // 第 16 批：兔耳发箍
      headBack += `<rect x="${cx - hw / 2 + 1}" y="${hy - 21}" width="9" height="25" rx="4.5" fill="${hair}"/><rect x="${cx + hw / 2 - 10}" y="${hy - 21}" width="9" height="25" rx="4.5" fill="${hair}"/>` +
        `<rect x="${cx - hw / 2 + 3}" y="${hy - 18}" width="5" height="18" rx="2.5" fill="${ac}"/><rect x="${cx + hw / 2 - 8}" y="${hy - 18}" width="5" height="18" rx="2.5" fill="${ac}"/>` +
        `<rect x="${cx - hw / 2 - 2}" y="${hy + 1}" width="${hw + 4}" height="4" rx="2" fill="${ac}"/>`;
    }
    if (o.hairStyle === 'pony') {
      headBack += `<rect x="${cx + hw / 2 - 4}" y="${hy - 4}" width="12" height="16" rx="5" fill="${hair}"/><rect x="${cx + hw / 2 + 2}" y="${hy + 8}" width="11" height="42" rx="5" fill="${hair}"/><rect x="${cx + hw / 2 - 2}" y="${hy + 2}" width="12" height="5" rx="2" fill="${ac}"/>`;
    }
    if (o.hairStyle === 'wings') {
      headBack += `<path d="M ${cx - hw / 2 - 2} ${hy + 12} L ${cx - hw / 2 - 23} ${hy + 2} L ${cx - hw / 2 - 17} ${hy + 16} Z" fill="${ac}"/><path d="M ${cx + hw / 2 + 2} ${hy + 12} L ${cx + hw / 2 + 23} ${hy + 2} L ${cx + hw / 2 + 17} ${hy + 16} Z" fill="${ac}"/><rect x="${cx - 6}" y="${hy + hw + 2}" width="12" height="6" rx="2" fill="${ac}"/>`;
    }
    if (o.hairStyle === 'spiky') {
      headBack += `<path d="M ${cx - hw / 2} ${hy + 3} L ${cx - hw / 2 + 4} ${hy - 12} L ${cx - 4} ${hy - 2} L ${cx + 1} ${hy - 15} L ${cx + 5} ${hy - 2} L ${cx + hw / 2 - 4} ${hy - 11} L ${cx + hw / 2} ${hy + 3} Z" fill="${hair}"/>`;
    }
    // 第 32 批：新增 4 种二次元发型 —— 螺旋双马尾 / 姬发式 / 呆毛 / 狼耳
    if (o.hairStyle === 'drill') {
      const dx1 = cx - hw / 2 - 17, dx2 = cx + hw / 2 + 1;
      headBack += `<rect x="${dx1 + 2}" y="${hy + 2}" width="12" height="15" rx="6" fill="${hair}"/><rect x="${dx2}" y="${hy + 2}" width="12" height="15" rx="6" fill="${hair}"/>` +
        `<circle cx="${dx1 + 8}" cy="${hy + 20}" r="8" fill="${hair}"/><circle cx="${dx2 + 6}" cy="${hy + 20}" r="8" fill="${hair}"/>` +
        `<circle cx="${dx1 + 5}" cy="${hy + 32}" r="8" fill="${hair}"/><circle cx="${dx2 + 9}" cy="${hy + 32}" r="8" fill="${hair}"/>` +
        `<circle cx="${dx1 + 8}" cy="${hy + 44}" r="7" fill="${hair}"/><circle cx="${dx2 + 6}" cy="${hy + 44}" r="7" fill="${hair}"/>` +
        `<rect x="${dx1 + 1}" y="${hy + 1}" width="14" height="6" rx="2" fill="${ac}"/><rect x="${dx2}" y="${hy + 1}" width="14" height="6" rx="2" fill="${ac}"/>` +
        `<circle cx="${dx1 + 4}" cy="${hy + 26}" r="2.5" fill="${ac}"/><circle cx="${dx2 + 10}" cy="${hy + 26}" r="2.5" fill="${ac}"/>`;
    }
    if (o.hairStyle === 'hime') {
      headBack += `<rect x="${cx - hw / 2 - 3}" y="${hy + 3}" width="${hw + 6}" height="62" rx="4" fill="${hair}"/>` +
        `<rect x="${cx - hw / 2 - 7}" y="${hy + 4}" width="8" height="50" rx="4" fill="${hair}"/><rect x="${cx + hw / 2 - 1}" y="${hy + 4}" width="8" height="50" rx="4" fill="${hair}"/>`;
    }
    if (o.hairStyle === 'ahoge') {
      headBack += `<rect x="${cx - hw / 2 - 4}" y="${hy + 6}" width="${hw + 8}" height="22" rx="6" fill="${hair}"/>` +
        `<path d="M ${cx - 2} ${hy - 1} Q ${cx + 10} ${hy - 20} ${cx - 7} ${hy - 24}" stroke="${hair}" stroke-width="5" fill="none" stroke-linecap="round"/>` +
        `<circle cx="${cx - 7}" cy="${hy - 24}" r="3.5" fill="${ac}"/>`;
    }
    if (o.hairStyle === 'wolf') {
      headBack += `<rect x="${cx - hw / 2 - 2}" y="${hy + 4}" width="${hw + 4}" height="52" rx="4" fill="${hair}"/>` +
        `<path d="M ${cx - hw / 2 - 2} ${hy + 3} L ${cx - hw / 2 + 3} ${hy - 16} L ${cx - hw / 2 + 14} ${hy + 1} Z" fill="${hair}"/><path d="M ${cx + hw / 2 + 2} ${hy + 3} L ${cx + hw / 2 - 3} ${hy - 16} L ${cx + hw / 2 - 14} ${hy + 1} Z" fill="${hair}"/>` +
        `<path d="M ${cx - hw / 2 + 1} ${hy} L ${cx - hw / 2 + 4} ${hy - 10} L ${cx - hw / 2 + 9} ${hy + 1} Z" fill="${ac}"/><path d="M ${cx + hw / 2 - 1} ${hy} L ${cx + hw / 2 - 4} ${hy - 10} L ${cx + hw / 2 - 9} ${hy + 1} Z" fill="${ac}"/>`;
    }
    headFront += `<rect x="${cx - hw / 2}" y="${hy}" width="${hw}" height="${hw}" rx="5" fill="${sk}"/>`;
    const ey = hy + Math.round(hw * 0.38), exL = cx - Math.round(hw * 0.3), exR = cx + 1;
    headFront += `<rect x="${exL}" y="${ey}" width="9" height="11" rx="3" fill="#1a1420"/><rect x="${exR}" y="${ey}" width="9" height="11" rx="3" fill="#1a1420"/>` +
      `<rect x="${exL + 1}" y="${ey + 2}" width="7" height="7" rx="2" fill="${eye}"/><rect x="${exR + 1}" y="${ey + 2}" width="7" height="7" rx="2" fill="${eye}"/>` +
      `<rect x="${exL + 2}" y="${ey + 2}" width="3" height="3" fill="#fff"/><rect x="${exR + 2}" y="${ey + 2}" width="3" height="3" fill="#fff"/>` +
      `<rect x="${cx - 3}" y="${ey + 15}" width="6" height="2" fill="#b05a6a"/>` +
      `<rect x="${cx - 12}" y="${ey + 12}" width="4" height="2" fill="#ff9db0"/><rect x="${cx + 8}" y="${ey + 12}" width="4" height="2" fill="#ff9db0"/>`;
    headFront += `<rect x="${cx - hw / 2 - 3}" y="${hy - 3}" width="${hw + 6}" height="${Math.round(hw * 0.34)}" rx="4" fill="${hair}"/>` +
      `<rect x="${cx - hw / 2 + 2}" y="${hy + Math.round(hw * 0.28)}" width="6" height="8" rx="2" fill="${hair}"/><rect x="${cx + hw / 2 - 8}" y="${hy + Math.round(hw * 0.28)}" width="6" height="8" rx="2" fill="${hair}"/>`;
    if (o.hairStyle !== 'bob' && o.hairStyle !== 'ahoge' && o.hairStyle !== 'hime') headFront += `<rect x="${cx - hw / 2 - 5}" y="${hy - 1}" width="6" height="${hw + 14}" rx="3" fill="${hair}"/><rect x="${cx + hw / 2 - 1}" y="${hy - 1}" width="6" height="${hw + 14}" rx="3" fill="${hair}"/>`;
    if (o.hairStyle === 'hime' && headFront.indexOf('hime-sidetag') < 0) headFront += `<rect x="${cx - hw / 2 - 8}" y="${hy + 40}" width="9" height="7" rx="2" fill="${ac}"/><rect x="${cx + hw / 2 - 1}" y="${hy + 40}" width="9" height="7" rx="2" fill="${ac}"/>`;
    if (o.hairStyle === 'drill') headFront += `<rect x="${cx - hw / 2 + 2}" y="${hy + 1}" width="7" height="5" rx="2" fill="${ac}"/><rect x="${cx + hw / 2 - 9}" y="${hy + 1}" width="7" height="5" rx="2" fill="${ac}"/>`;
    if (o.hairStyle === 'ahoge') headFront += `<rect x="${cx - hw / 2 + 3}" y="${hy + Math.round(hw * 0.3)}" width="8" height="5" rx="2" fill="${ac}"/>`;
    if (o.hairStyle === 'wolf') headFront += `<rect x="${cx - hw / 2 + 9}" y="${hy + Math.round(hw * 0.3)}" width="6" height="4" rx="1" fill="${ac}"/><rect x="${cx + hw / 2 - 15}" y="${hy + Math.round(hw * 0.3)}" width="6" height="4" rx="1" fill="${ac}"/>`;
    if (o.hairStyle === 'cat') {
      headFront += `<rect x="${cx - hw / 2 - 5}" y="${hy + Math.round(hw * 0.42)}" width="6" height="11" rx="2" fill="#1b2f3a"/><rect x="${cx + hw / 2 - 1}" y="${hy + Math.round(hw * 0.42)}" width="6" height="11" rx="2" fill="#1b2f3a"/>` +
        `<rect x="${cx - hw / 2 - 1}" y="${hy - 10}" width="${hw + 2}" height="3" rx="1.5" fill="${ac}"/>`;
    }
    if (o.hairStyle === 'bob') headFront += `<rect x="${cx + hw / 2 - 9}" y="${hy + 2}" width="8" height="5" rx="2" fill="${ac}"/>`;
  } else {
    const hat = o.hat || 'helmet';
    const face = `<rect x="${cx - hw / 2}" y="${hy}" width="${hw}" height="${hw}" rx="6" fill="${sk}"/>`;
    const beard = o.beard ? `<rect x="${cx - 10}" y="${hy + hw - 5}" width="20" height="7" rx="2" fill="${hair}"/>` : '';
    const femaleHair = female ? `<rect x="${cx - hw / 2 - 4}" y="${hy + Math.round(hw * 0.3)}" width="6" height="${hw + 14}" rx="3" fill="${hair}"/><rect x="${cx + hw / 2 - 2}" y="${hy + Math.round(hw * 0.3)}" width="6" height="${hw + 14}" rx="3" fill="${hair}"/>` : '';
    const shades = `<rect x="${cx - hw / 2 + 4}" y="${hy + Math.round(hw * 0.5) - 5}" width="${hw - 8}" height="5" rx="1.5" fill="#152630"/><rect x="${cx - hw / 2 + 7}" y="${hy + Math.round(hw * 0.5) - 3.5}" width="5" height="2" fill="${ac}"/>`;
    if (hat === 'boonie') {
      headFront = face + `<rect x="${cx - hw / 2 - 15}" y="${hy - 2}" width="${hw + 30}" height="6" rx="2" fill="${hm}"/><rect x="${cx - hw / 2 + 3}" y="${hy - 13}" width="${hw - 6}" height="12" rx="4" fill="${hm}"/><rect x="${cx - hw / 2 + 3}" y="${hy}" width="${hw - 6}" height="3" fill="${ac}"/>` + shades + beard;
    } else if (hat === 'cap') {
      headFront = face + `<rect x="${cx - hw / 2 + 1}" y="${hy - 12}" width="${hw - 2}" height="12" rx="4" fill="${hm}"/><rect x="${cx - hw / 2 + 1}" y="${hy + 5}" width="${hw + 8}" height="5" rx="2" fill="${hm}"/><rect x="${cx - 4}" y="${hy - 7}" width="8" height="4" rx="1" fill="${ac}"/>` + shades + beard + femaleHair;
    } else if (hat === 'beret') {
      headFront = face + `<rect x="${cx - hw / 2 + 2}" y="${hy - 9}" width="${hw - 2}" height="11" rx="5" fill="${hm}" transform="rotate(-8 ${cx} ${hy})"/><rect x="${cx + 2}" y="${hy - 8}" width="7" height="5" rx="1" fill="${ac}"/>` + shades + beard + femaleHair;
    } else if (hat === 'hood') {
      headFront = `<rect x="${cx - hw / 2 - 5}" y="${hy - 8}" width="${hw + 10}" height="${hw + 18}" rx="8" fill="${hm}"/>` + face + `<rect x="${cx - hw / 2 + 3}" y="${hy + Math.round(hw * 0.5) - 6}" width="${hw - 6}" height="11" rx="2" fill="#152630"/><rect x="${cx - hw / 2 + 6}" y="${hy + Math.round(hw * 0.5) - 3}" width="6" height="2" fill="${ac}"/><rect x="${cx - hw / 2 + 3}" y="${hy + hw - 9}" width="${hw - 6}" height="6" rx="2" fill="${ac}"/>` + (o.hair != null ? femaleHair : '');
    } else if (hat === 'skull') {
      headFront = face + `<rect x="${cx - hw / 2 + 3}" y="${hy - 8}" width="${hw - 6}" height="11" rx="4" fill="${hm}"/><rect x="${cx - hw / 2 + 2}" y="${hy + 7}" width="${hw - 4}" height="${hw - 6}" rx="4" fill="${ac}"/>` +
        `<rect x="${cx - 9}" y="${hy + 12}" width="6" height="7" rx="2" fill="#0c1014"/><rect x="${cx + 3}" y="${hy + 12}" width="6" height="7" rx="2" fill="#0c1014"/><rect x="${cx - 1}" y="${hy + 20}" width="2" height="4" fill="#0c1014"/>` +
        `<rect x="${cx - 7}" y="${hy + 25}" width="2" height="5" fill="#0c1014"/><rect x="${cx - 2}" y="${hy + 25}" width="2" height="5" fill="#0c1014"/><rect x="${cx + 3}" y="${hy + 25}" width="2" height="5" fill="#0c1014"/>`;
    } else if (hat === 'gasmask') {
      headFront = `<rect x="${cx - hw / 2 - 3}" y="${hy - 2}" width="${hw + 6}" height="${Math.round(hw * 0.44)}" rx="5" fill="${hm}"/>` + face + `<rect x="${cx - hw / 2 + 2}" y="${hy + Math.round(hw * 0.4)}" width="${hw - 4}" height="${hw - 12}" rx="4" fill="${ac}"/><rect x="${cx - hw / 2 + 6}" y="${hy + Math.round(hw * 0.44)}" width="${hw - 12}" height="5" rx="2" fill="#152630"/><circle cx="${cx - 10}" cy="${hy + hw - 3}" r="5" fill="${hm}" stroke="#0c1014" stroke-width="1.5"/><circle cx="${cx + 10}" cy="${hy + hw - 3}" r="5" fill="${hm}" stroke="#0c1014" stroke-width="1.5"/>`;
    } else if (hat === 'visor') {
      headFront = face + `<rect x="${cx - hw / 2 - 2}" y="${hy - 3}" width="${hw + 4}" height="9" rx="4" fill="${hm}"/><rect x="${cx - hw / 2 - 3}" y="${hy + Math.round(hw * 0.42)}" width="${hw + 6}" height="9" rx="2" fill="#152630"/><rect x="${cx - hw / 2 - 3}" y="${hy + Math.round(hw * 0.42)}" width="${hw + 6}" height="2.5" fill="${ac}"/><rect x="${cx + hw / 2 - 1}" y="${hy + Math.round(hw * 0.42)}" width="6" height="8" rx="1.5" fill="${ac}"/>` + femaleHair;
    } else if (hat === 'headset') {
      headFront = `<rect x="${cx - hw / 2 - 1}" y="${hy - 6}" width="${hw + 2}" height="${Math.round(hw * 0.4)}" rx="5" fill="${hair}"/>` + face + `<path d="M ${cx - hw / 2 - 5} ${hy + 6} Q ${cx} ${hy - 11} ${cx + hw / 2 + 5} ${hy + 6}" stroke="${hm}" stroke-width="4" fill="none"/>` +
        `<rect x="${cx - hw / 2 - 8}" y="${hy + Math.round(hw * 0.42)}" width="7" height="13" rx="2" fill="${hm}"/><rect x="${cx + hw / 2 + 1}" y="${hy + Math.round(hw * 0.42)}" width="7" height="13" rx="2" fill="${hm}"/><rect x="${cx + 2}" y="${hy + hw - 6}" width="9" height="3" rx="1.5" fill="${hm}" transform="rotate(14 ${cx + 4} ${hy + hw - 4})"/><circle cx="${cx + 10}" cy="${hy + hw - 2}" r="2.5" fill="${ac}"/>` + shades + femaleHair;
    } else {
      headFront = face + `<rect x="${cx - hw / 2 - 3}" y="${hy - 2}" width="${hw + 6}" height="${Math.round(hw * 0.44)}" rx="5" fill="${hm}"/>` + shades + femaleHair + beard +
        (!female && !o.beard ? `<rect x="${cx + hw / 2 - 1}" y="${hy + Math.round(hw * 0.45) - 4}" width="5" height="9" rx="1.5" fill="${hm}"/>` : '') +
        (o.heavy ? `<rect x="${cx - hw / 2 - 4}" y="${hy - 4}" width="${hw + 8}" height="4" rx="2" fill="${ac}"/><rect x="${cx - hw / 2 + 1}" y="${hy + hw - 5}" width="${hw - 2}" height="5" rx="1.5" fill="${hm}"/>` : '');
    }
  }
  return `<svg viewBox="0 0 120 150" xmlns="http://www.w3.org/2000/svg">
    <rect x="0" y="0" width="120" height="150" rx="6" fill="rgba(255,255,255,0.035)"/>
    <ellipse cx="60" cy="143" rx="30" ry="4.5" fill="rgba(0,0,0,0.5)"/>
    ${headBack}
    <rect x="${legX1}" y="88" width="${legW}" height="46" fill="${hex(o.uni)}"/>
    <rect x="${legX2}" y="88" width="${legW}" height="46" fill="${hex(o.uni)}"/>
    <rect x="${legX1 - 2}" y="131" width="${legW + 4}" height="11" rx="2" fill="${hm}"/>
    <rect x="${legX2 - 2}" y="131" width="${legW + 4}" height="11" rx="2" fill="${hm}"/>
    <rect x="${ux}" y="44" width="${uw}" height="46" rx="5" fill="${hex(o.uni)}"/>
    <rect x="${vx}" y="48" width="${vw}" height="32" rx="5" fill="${hex(o.vest)}"/>
    <rect x="${vx + 2}" y="83" width="${vw - 4}" height="6" fill="${ac}"/>
    <rect x="${armL}" y="49" width="10" height="34" rx="4" fill="${hex(o.uni)}"/>
    <rect x="${armR}" y="49" width="10" height="34" rx="4" fill="${hex(o.uni)}"/>
    <rect x="52" y="64" width="52" height="7" rx="2" fill="#1a1f24"/>
    <rect x="62" y="71" width="8" height="13" rx="1" fill="#2c333a"/>
    <rect x="90" y="56" width="5" height="12" fill="#2c333a"/>
    <rect x="52" y="63" width="20" height="2" fill="${ac}"/>
    ${headFront}
  </svg>`;
}

