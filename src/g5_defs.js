/* ============================================================
 * g5_ui.js —— 菜单 / 部署 / 背包 / 角色 / 名片 / 成就 / 任务 / 设置 / HUD / 触屏
 * ============================================================ */
'use strict';

/* 动态个性名片 HTML（被占领据点/无名片…统一复用）：c 为 CARDS 条目，name 为玩家或人机昵称，sub 为等级军衔等副标题 */
function cardHTML(c, name, sub, extraCls, style) {
  c = c || CARDS[0];
  return '<div class="dynCard ' + (c.cls || '') + (c.static ? ' staticCard' : '') + (extraCls ? ' ' + extraCls : '') + '" style="--c1:' + c.c1 + ';--c2:' + c.c2 + ';--c3:' + (c.c3 || '#ffffff') + ';' + (style || '') + '">' +
    '<i class="dcFx f1"></i><i class="dcFx f2"></i><i class="dcGrid"></i><i class="dcSweep"></i>' +
    '<span class="dcEm">' + (c.em || '★') + '</span>' +
    '<div class="dcTxt"><b>' + escapeHtml(name || '') + '</b><em>' + c.name + ' · ' + c.title + '</em>' + (sub ? '<span>' + sub + '</span>' : '') + '</div>' +
    (extraCls && extraCls.indexOf('mini') >= 0 ? '' : '<i class="dcSig">' + (c.sig || '') + '</i>') +
    '</div>';
}
G.cardHTML = cardHTML;

/* 第 82 批：击杀骷髅图标 —— 只保留头骨（无交叉骨），实体填充（currentColor：非爆头白 / 爆头红），
 * 眼窝、鼻孔、牙缝用 evenodd 子路径真正镂空（透出下方画面）。
 * 第 90 批：两个眼凹各向外移 0.35（中心 9.2 / 14.8，原 9.55 / 14.45 内缘相交 0.1），中间留 0.6 间距，不再粘连。 */
G.SKULL_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" fill-rule="evenodd" d="' +
  'M12 1.6C6.7 1.6 2.8 5.5 2.8 10.7C2.8 13.4 4 15.5 5.9 16.8L6.4 19.8C6.5 20.7 7.2 21.3 8.1 21.3L15.9 21.3C16.8 21.3 17.5 20.7 17.6 19.8L18.1 16.8C20 15.5 21.2 13.4 21.2 10.7C21.2 5.5 17.3 1.6 12 1.6Z' +
  'M9.2 10.1C7.8 10.1 6.7 11.1 6.7 12.2C6.7 13.4 7.8 14.3 9.2 14.3C10.6 14.3 11.7 13.4 11.7 12.2C11.7 11.1 10.6 10.1 9.2 10.1Z' +
  'M14.8 10.1C13.4 10.1 12.3 11.1 12.3 12.2C12.3 13.4 13.4 14.3 14.8 14.3C16.2 14.3 17.3 13.4 17.3 12.2C17.3 11.1 16.2 10.1 14.8 10.1Z' +
  'M12 13.3L10.4 16.1L13.6 16.1Z' +
  'M9.3 17.6H10.4V20.2H9.3ZM11.45 17.6H12.55V20.2H11.45ZM13.6 17.6H14.7V20.2H13.6Z' +
  '"/></svg>';

/* 第 6 批：五大战斗辅助开关（PC / 移动端 / 设置共用） */
const ASSIST_KEYS = ['autoPath', 'autoBattle', 'smart', 'smartADS', 'smartFire', 'autoLoot'];
const ASSIST_NAMES = { autoPath: '🧭 自动寻路', autoBattle: '⚡ 自动战斗', smart: '🎯 智能战斗', smartADS: '🔍 智能开镜', smartFire: '🔫 自动射击', autoLoot: '🎒 自动拾取武器' };
/* 第 60 批：触屏按键可自定义布局（归一化位置 x/y + 缩放 s），设置中打开可视化编辑器拖拽与调大小 */
const TOUCH_BTN_DEFS = [
  { id: 'btnFire', label: '开火', x: 0.931, y: 0.713, size: 84, fs: 13 },
  { id: 'btnADS', label: '瞄准', x: 0.846, y: 0.595, size: 52, fs: 10 },
  { id: 'btnReload', label: '换弹', x: 0.841, y: 0.779, size: 48, fs: 10 },
  { id: 'btnMed', label: '💉3', x: 0.713, y: 0.528, size: 44, fs: 10 },
  { id: 'btnJump', label: '跳/翻', x: 0.954, y: 0.531, size: 46, fs: 10 },
  { id: 'btnSwitch', label: '切枪', x: 0.891, y: 0.441, size: 44, fs: 9 },
  { id: 'btnGrenade', label: '手雷', x: 0.950, y: 0.400, size: 44, fs: 9 },
  { id: 'btnSkill', label: '扫描', x: 0.826, y: 0.433, size: 46, fs: 9 },
  { id: 'btnCrouch', label: '半蹲', x: 0.775, y: 0.656, size: 44, fs: 9 },
  { id: 'btnProne', label: '趴下', x: 0.775, y: 0.785, size: 44, fs: 9 },
  { id: 'btnSlide', label: '滑铲', x: 0.774, y: 0.526, size: 46, fs: 10 },
  { id: 'btnVeh', label: '上车', x: 0.774, y: 0.269, size: 46, fs: 9 },
  /* 第 83 批：聊天频道条（团队/全部）也纳入自定义布局 —— 可拖动避开移动区域（bar:true 表示按左上角坐标定位，不改宽高） */
  { id: 'chatBar', label: '聊天', x: 0.012, y: 0.015, size: 40, fs: 8, bar: true }
];
