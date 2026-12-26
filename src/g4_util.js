/* 每日任务“最高连杀”类指标：取最大值而不是累加 */
G.setDailyMax = function (metric, val) {
  const d = G.ensureDaily();
  if ((d.counters[metric] || 0) < val) d.counters[metric] = val;
  d.items.forEach(it => { if (it.metric === metric) it.progress = Math.min(it.target, d.counters[metric]); });
};

/* 字母标识牌 */
function makeLetterSprite(text, color) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 96;
  const c = cv.getContext('2d');
  c.beginPath(); c.arc(48, 48, 40, 0, TAU);
  c.fillStyle = 'rgba(8,12,16,0.72)'; c.fill();
  c.lineWidth = 5; c.strokeStyle = color || '#fff'; c.stroke();
  c.font = '900 50px "Arial Black",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillStyle = color || '#fff'; c.fillText(text, 48, 52);
  const tex = new THREE.CanvasTexture(cv);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sp.scale.set(1.1, 1.1, 1);
  return sp;
}