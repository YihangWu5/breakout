/* 模块 6 · 输入控制：键盘 / 鼠标 / 触屏统一映射为挡板中心 x（不改实体） */
(function (B) {
  var C = B.Config, U = B.Utils;
  var CW = C.canvas.width, HALF = C.paddle.width / 2, SPEED = C.paddle.speed;
  var canvas = null, handlers = {}, bound = false, last = 0, prevTouch = '';
  var target = CW / 2, left = false, right = false;

  function clamp(x) { return U.clamp(x, HALF, CW - HALF); }
  function resetKeys() { left = false; right = false; last = 0; }
  function toX(clientX) {
    var r = canvas.getBoundingClientRect();
    return r.width ? clamp((clientX - r.left) * CW / r.width) : target;
  }

  function onKey(e, down) {
    if (e.ctrlKey || e.metaKey || e.altKey) return; // 不劫持浏览器组合快捷键
    var k = e.key || e.code;
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') { left = down; e.preventDefault(); return; }
    if (k === 'ArrowRight' || k === 'd' || k === 'D') { right = down; e.preventDefault(); return; }
    if (!down || e.repeat) return;
    if (k === ' ' || k === 'Space' || k === 'Enter') {
      if (handlers.onStart) handlers.onStart();
      e.preventDefault();
    } else if (k === 'p' || k === 'P' || k === 'Escape') {
      if (handlers.onPause) handlers.onPause();
      e.preventDefault();
    }
  }
  function onDown(e) { onKey(e, true); }
  function onUp(e) { onKey(e, false); }

  function onBlock() { resetKeys(); } // 失焦/切到后台时 keyup 可能丢失，清空按键状态防卡键
  function onVisibility() { if (document.hidden) resetKeys(); }

  function onPointer(e) {
    var down = e.type === 'pointerdown';
    if (down && e.pointerType === 'mouse' && e.button !== 0) return; // 仅响应鼠标主键
    // 先更新目标位置，再触发 onStart，确保发球时挡板/球已在新位置
    if (e.type !== 'pointermove' || e.pointerType !== 'touch' || e.buttons) target = toX(e.clientX);
    if (down) {
      if (canvas.setPointerCapture) { try { canvas.setPointerCapture(e.pointerId); } catch (err) {} }
      if (handlers.onStart) handlers.onStart();
    }
    if (e.pointerType === 'touch') e.preventDefault();
  }

  function bind(el, h) {
    if (bound) destroy();
    canvas = el || null;
    handlers = h || {};
    if (!canvas) return;
    bound = true;
    target = clamp(CW / 2);
    last = 0;
    if (canvas.style) { prevTouch = canvas.style.touchAction; canvas.style.touchAction = 'none'; }
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', onBlock);
    document.addEventListener('visibilitychange', onVisibility);
    canvas.addEventListener('pointerdown', onPointer);
    canvas.addEventListener('pointermove', onPointer);
  }

  function getTargetX() {
    var t = Date.now(), dt = last ? Math.min((t - last) / 1000, 0.1) : 0;
    last = t;
    var dir = (right ? 1 : 0) - (left ? 1 : 0);
    if (dir) target = clamp(target + dir * SPEED * dt);
    return target;
  }

  function destroy() {
    if (!bound) return;
    window.removeEventListener('keydown', onDown);
    window.removeEventListener('keyup', onUp);
    window.removeEventListener('blur', onBlock);
    document.removeEventListener('visibilitychange', onVisibility);
    canvas.removeEventListener('pointerdown', onPointer);
    canvas.removeEventListener('pointermove', onPointer);
    if (canvas.style) canvas.style.touchAction = prevTouch;
    resetKeys(); bound = false; canvas = null; handlers = {};
  }

  B.Input = { bind: bind, getTargetX: getTargetX, destroy: destroy };
})(window.Breakout);
