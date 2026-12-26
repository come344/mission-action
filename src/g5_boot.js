/* ============================ 启动 ============================ */
window.addEventListener('load', () => {
  try {
    Game.init();
  } catch (err) {
    console.error('init error', err);
    const d = document.createElement('div');
    d.style.cssText = 'position:fixed;inset:0;background:#080b0e;color:#fff;display:flex;align-items:center;justify-content:center;font-size:14px;z-index:999;text-align:center;padding:20px';
    d.textContent = '初始化失败：' + (err && err.message ? err.message : err) + '（请使用支持 WebGL 的浏览器）';
    document.body.appendChild(d);
  }
});