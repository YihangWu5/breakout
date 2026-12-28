/* 模块 7 · 音效（Web Audio API 合成，无外部音频文件） */
(function (B) {
  var ctx = null, master = null, muted = false, bound = false, unlocked = false;
  var AC = window.AudioContext || window.webkitAudioContext;
  var VOL = 0.25;

  function ensure() {
    if (!AC) return null;
    if (!ctx) {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : VOL;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') {
      var p = ctx.resume();
      if (p && p.catch) p.catch(function () {}); // 未获用户手势时忽略拒绝
    }
    return ctx;
  }

  // 单音：可选频率滑动 + 指数衰减包络，避免爆音
  function tone(freq, to, dur, wave, vol, delay) {
    var c = ensure();
    if (!c) return;
    var t = c.currentTime + (delay || 0), o = c.createOscillator(), g = c.createGain();
    o.type = wave || 'triangle';
    o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol || 0.4, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(master);
    o.start(t);
    o.stop(t + dur + 0.01);
  }

  var SOUNDS = {
    brick: function () { tone(520, 780, 0.09, 'square', 0.35); },
    hit: function () { tone(360, 260, 0.05, 'triangle', 0.35); },
    paddle: function () { tone(260, 400, 0.07, 'triangle', 0.5); },
    wall: function () { tone(190, 150, 0.04, 'sine', 0.35); },
    lose: function () { tone(320, 90, 0.35, 'sawtooth', 0.4); },
    win: function () {
      [523, 659, 784, 1046].forEach(function (f, i) {
        tone(f, 0, 0.14, 'triangle', 0.45, i * 0.1);
      });
    }
  };

  function unlock() { // 首次交互解锁，并一次性清理全部解锁监听
    unlocked = true;
    ensure();
    ['pointerdown', 'keydown', 'touchstart'].forEach(function (e) {
      window.removeEventListener(e, unlock, true);
    });
  }

  function arm() { // 只注册解锁监听，不提前创建 AudioContext（避免加载时自动播放告警）
    if (bound) return;
    bound = true;
    // 捕获阶段监听首次用户交互，解锁浏览器自动播放限制
    ['pointerdown', 'keydown', 'touchstart'].forEach(function (e) {
      window.addEventListener(e, unlock, true);
    });
  }

  function init() {
    ensure();
    if (ctx && ctx.state === 'running') unlocked = true; // 已在用户手势中初始化
    arm();
  }

  function play(type) {
    if (muted || !unlocked || !SOUNDS[type]) return;
    init();
    if (ctx && ctx.state === 'running') SOUNDS[type]();
  }

  function toggleMute() {
    muted = !muted;
    if (master) master.gain.value = muted ? 0 : VOL;
    return muted;
  }

  B.Audio = {
    init: init,
    play: play,
    toggleMute: toggleMute,
    isMuted: function () { return muted; }
  };

  arm(); // 模块加载即注册首次交互解锁监听，无需调用方额外初始化（init 仍可安全重复调用）
})(window.Breakout);
