/* 模块 4 · 主循环与状态机 */
(function (B) {
  var C = B.Config, E = B.Entities, P = B.Physics, L = B.Levels;
  var STEP = 1 / 60, MAX_DT = 0.1, MAX_LIVES = 3;
  var MAX_BALLS = 16; // R1 球数上限，达到后破砖不再分裂
  var SPLIT_SPREAD = 0.65; // 分裂两球的左右偏转角（弧度），约 ±37°

  // 状态：idle（开始面板）→ serving（待发球）→ running（飞行中）→ paused / over
  var canvas, ctx, state = 'idle', raf = 0, last = 0, acc = 0;
  var paddle, ball, balls = [], bricks = [], lives = MAX_LIVES; // ball 为主球，同时始终是 balls[0]
  var pausedFrom = null; // 暂停前的状态，恢复时原路返回

  function $(id) { return document.getElementById(id); }
  function api(m) { return B[m] || {}; } // 容错：模块可独立缺失
  function sfx(type) { // 以 Audio 为 this 调用，避免脱离对象后丢上下文
    var a = api('Audio');
    if (a.play) a.play(type);
  }
  function paint() { // 安全重绘
    var re = api('Renderer');
    if (re.render) re.render(ctx, snapshot());
  }

  function show(panel) {
    [$('panel-start'), $('panel-pause'), $('panel-over')].forEach(function (el) {
      if (el) el.hidden = el !== (panel ? $(panel) : null);
    });
  }

  function hud() {
    var h = $('hud');
    if (!h) return;
    h.textContent = '分数 ' + (L.getScore ? L.getScore() : 0) + ' · 关卡 ' + (L.index() + 1) + '/' + L.count() + ' · 生命 ' + lives;
  }

  function attach() { // 待发球：只把主球贴在挡板上
    if (!balls.length && ball) balls = [ball]; // 兜底：主球对象仍在但球组为空时补回
    if (ball && paddle) { ball.x = paddle.center(); ball.y = paddle.y - ball.r - 2; }
  }

  function resetBalls() { // 多球收拢为单主球，位置/速度回到初始发球态
    if (!ball) { balls = []; return; }
    ball.reset();
    ball.r = C.ball.radius;
    balls = [ball]; // 主球对象可能已从 balls 移除，必须重建单元素数组
  }

  function splitBall(src) { // 母球击碎砖块时一分为二，保留原球
    if (!src || !src.cloneAt) return;
    var s = src.speed ? src.speed() : C.ball.speed; // 分裂球继承母球速率
    var base = Math.atan2(src.vx, -src.vy); // 相对竖直向上的方向角
    for (var k = -1; k <= 1; k += 2) {
      if (balls.length >= MAX_BALLS) break;
      var nb = src.cloneAt(src.x, src.y, base + k * SPLIT_SPREAD, s);
      balls.push(nb);
    }
  }

  function loop(ts) {
    raf = 0;
    if (state !== 'running' && state !== 'serving') return;
    var dt = last ? Math.min((ts - last) / 1000, MAX_DT) : 0; // 首帧不推进，避免跳变
    last = ts;
    var inp = api('Input'), tx = inp.getTargetX && inp.getTargetX();
    if (tx != null) paddle.setCenter(tx);
    if (state === 'serving') { attach(); acc = 0; }
    else {
      acc += dt;
      while (acc >= STEP && state === 'running') { acc -= STEP; tick(STEP); } // 状态已切走就停，不留残余 tick
      if (state !== 'running') acc = 0;
    }
    paint();
    if ((state === 'running' || state === 'serving') && !raf) raf = requestAnimationFrame(loop); // go() 已在帧内续过帧则不重复调度
  }

  function tick(dt) {
    if (state !== 'running') return;
    var re = api('Renderer');
    P.step(balls, paddle, bricks, dt, {
      onBrick: function (b, info) {
        if (state !== 'running') return; // 同帧内已切关/结束，忽略剩余回调
        var destroyed = !!(info && info.destroyed) || b.hp <= 0;
        var cx = b.x + b.w / 2, cy = b.y + b.h / 2;
        var src = info && info.ball;
        sfx(destroyed ? 'brick' : 'hit');
        if (re.spawnHitEffect) re.spawnHitEffect(cx, cy, destroyed ? '#4cc9f0' : '#ffd166');
        if (destroyed) {
          L.addScore(L.scoreFor(b)); hud(); // 击碎即刷新 HUD，不等到失球/结算
          if (balls.length < MAX_BALLS && src && src.cloneAt) { // 未到上限才分裂
            if (re.spawnSplitEffect) re.spawnSplitEffect(cx, cy);
            splitBall(src);
            sfx('hit'); // 分裂提示音沿用击中音
          }
        }
        if (L.isCleared(bricks)) win();
      },
      onPaddle: function () { if (state === 'running') sfx('paddle'); },
      onWall: function () { if (state === 'running') sfx('wall'); },
      onBallLost: function (lost) {
        if (state !== 'running') return;
        var i = balls.indexOf(lost || ball); // 仅移除落底的那颗球
        if (i >= 0) balls.splice(i, 1);
        if (!balls.length) { // 最后一颗球落底才扣命
          if (!ball) ball = lost || ball; // 保住主球引用，供 lose() 里的 resetBalls() 重建球组
          sfx('lose'); lose();
        } else if (ball === lost) {
          ball = balls[0]; // 主球落底时以剩余第一颗接替
        }
      }
    });
  }

  // 状态切换唯一出口：先撤销待执行帧，再按新状态决定是否续帧，杜绝重复计时/残留帧
  function go(next) {
    state = next;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    if (state === 'running' || state === 'serving') raf = requestAnimationFrame(loop);
  }

  function start() {
    if (!paddle || !ball) return;
    if (state === 'paused') { resume(); return; }
    if (state !== 'idle') return;
    last = 0; acc = 0;
    show(null);
    go('serving'); // 统一从待发球开始，发球交给 serve()
  }
  function resume() { // 暂停 → 暂停前的状态，保留球的位置与速度
    if (state !== 'paused') return;
    var back = pausedFrom === 'serving' ? 'serving' : 'running';
    pausedFrom = null;
    last = 0; acc = 0;
    show(null);
    go(back);
  }
  function pause() {
    if (state !== 'running' && state !== 'serving') return;
    pausedFrom = state;
    go('paused');
    show('panel-pause');
  }
  function serve() { // 发球：待发球 → 运行
    if (state !== 'serving') return;
    var inp = api('Input'), tx = inp.getTargetX && inp.getTargetX();
    if (tx != null && paddle) paddle.setCenter(tx); // 先把挡板同步到最新输入位置
    attach(); // 球贴到同步后的挡板中心，避免触屏换位发球时球/板错位
    if (!balls.length) balls = ball ? [ball] : [];
    for (var i = 0; i < balls.length; i++) balls[i].setSpeed(C.ball.speed * L.ballSpeed()); // 本关球速倍率
    last = 0; acc = 0;
    go('running');
  }
  function reset(startIndex) {
    go('idle');
    pausedFrom = null;
    lives = MAX_LIVES;
    var idx = startIndex | 0;
    if (idx < 0 || idx >= L.count()) idx = 0;
    bricks = L.load(idx) || [];
    if (L.resetScore) L.resetScore();
    paddle = paddle || new E.Paddle();
    paddle.reset();
    ball = new E.Ball();
    balls = [ball];
    var hi = $('start-high');
    if (hi) hi.textContent = '最高分 ' + (L.getHighScore ? L.getHighScore() : 0);
    var list = $('level-list');
    if (list) list.hidden = true;
    hud(); show('panel-start');
    paint();
  }

  function lose() {
    if (state !== 'running') return; // 防重复回调
    if (--lives <= 0) return over(false);
    resetBalls(); // 多球全灭后收拢回单主球再待发球
    hud();
    go('serving');
  }
  function win() { // 清空一关
    if (state !== 'running') return;
    L.addScore(L.clearBonus());
    if (!L.isLast()) { // 中途通关：进入下一关
      bricks = L.next() || [];
      resetBalls();
      hud();
      go('serving');
      return;
    }
    over(true); // 最后一关：通关
  }
  function over(won) {
    if (!won) return reset(); // 生命耗尽：回初始界面（新游戏 / 选择关卡），最高分已由 Levels 持久化
    go('over');
    hud();
    if ($('panel-over')) $('panel-over').hidden = false;
    var re = api('Renderer').renderGameOver;
    re && re($('panel-over'), { win: true, score: L.getScore(), high: L.getHighScore(), level: L.index() + 1 });
    sfx('win');
  }

  function snapshot() { // 交给 Renderer 的只读视图（含实体引用，Renderer 约定不修改状态）
    return {
      state: state, score: L.getScore(), high: L.getHighScore(), level: L.index() + 1,
      lives: lives, paddle: paddle, ball: ball, balls: balls, bricks: bricks || [],
      width: C.canvas.width, height: C.canvas.height
    };
  }

  function bindMenu() {
    var list = $('level-list'), btnLv = $('btn-levels');
    if (list && L.count) {
      for (var i = 0; i < L.count(); i++) {
        (function (idx) {
          var b = document.createElement('button');
          b.type = 'button';
          b.className = 'level-btn';
          b.textContent = '第 ' + (idx + 1) + ' 关';
          b.addEventListener('click', function () { this.blur(); reset(idx); start(); });
          list.appendChild(b);
        })(i);
      }
    }
    if ($('btn-new')) $('btn-new').addEventListener('click', function () { this.blur(); reset(0); start(); });
    if (btnLv && list) btnLv.addEventListener('click', function () { list.hidden = !list.hidden; });
  }

  function bind() {
    var inp = api('Input');
    if (!inp.bind) return;
    inp.bind(canvas, {
      onStart: function () {
        if (document.activeElement && document.activeElement.tagName === 'BUTTON') return; // 交给按钮自身 click，避免空格双触发
        if (state === 'idle' || state === 'over') { reset(); return; } // 回初始界面，等玩家选新游戏/关卡
        else if (state === 'serving') serve(); // 发球
        else if (state === 'paused') start();  // 暂停面板上也可恢复
      },
      onPause: function () { if (state === 'paused') start(); else pause(); }
    });
  }

  function init() {
    if (canvas) return; // 防重复 init
    canvas = $('game');
    if (!canvas) return;
    ctx = canvas.getContext('2d');
    canvas.width = C.canvas.width; canvas.height = C.canvas.height;
    reset();
    bindMenu();
    bind();
  }

  B.Game = { init: init, start: start, pause: pause, reset: reset, serve: serve, getState: function () { return state; } };

  if (document.getElementById('game') && B.Physics && B.Levels && B.Entities) init(); // 模块末尾自启动
})(window.Breakout);
