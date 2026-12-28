/* 模块 3 · 关卡与进度：砖阵布局 / 难度递增 / 计分 / 最高分持久化 / 通关判定 */
(function (B) {
  var C = B.Config;
  var Brick = B.Entities && B.Entities.Brick;
  var HIGH_KEY = 'breakout.highScore';
  var POINTS_PER_HP = 10;
  var CLEAR_BONUS = 100;

  // 字符：'0' 空，'1'~'3' 砖块耐久；前两关沿用 Config.levels 的布局形状
  var LAYOUTS = [
    C.levels[0] || ['11111111', '11111111', '11111111', '01111110', '00111100'],
    ['10101010', '01010101', '22222222', '01222210', '00111100'],
    ['12323221', '23232323', '22222222', '02333320', '00112200'],
    ['33333333', '32323232', '23333332', '03222230', '00133300']
  ];
  var SPEEDS = [1, 1.08, 1.16, 1.25];

  var current = 0;
  var score = 0;

  function readHigh() {
    try {
      var v = parseInt(localStorage.getItem(HIGH_KEY), 10);
      return isFinite(v) && v > 0 ? v : 0;
    } catch (e) {
      return 0;
    }
  }
  function writeHigh(v) {
    try { localStorage.setItem(HIGH_KEY, String(v)); } catch (e) {}
  }
  var high = readHigh();

  function load(index) {
    if (index < 0 || index >= LAYOUTS.length || index !== (index | 0)) return null;
    current = index;
    var rows = LAYOUTS[index];
    var b = C.brick;
    var bricks = [];
    for (var r = 0; r < rows.length; r++) {
      for (var c = 0; c < rows[r].length; c++) {
        var ch = rows[r].charAt(c);
        if (ch < '1' || ch > '9') continue;
        var hp = parseInt(ch, 10);
        var x = b.x + c * (b.width + b.gap);
        var y = b.y + r * (b.height + b.gap);
        var brick = Brick
          ? new Brick(x, y, b.width, b.height, hp, r, c)
          : { x: x, y: y, w: b.width, h: b.height, hp: hp, row: r, col: c, alive: true };
        brick.maxHp = hp; // 击毁后 hp 归零，计分仍按初始耐久
        bricks.push(brick);
      }
    }
    return bricks;
  }

  function next() {
    return load(current + 1);
  }

  function isLast() {
    return current >= LAYOUTS.length - 1;
  }

  function isCleared(bricks) {
    if (!bricks) return false;
    for (var i = 0; i < bricks.length; i++) {
      if (bricks[i] && bricks[i].alive !== false) return false;
    }
    return true;
  }

  function addScore(n) {
    score += n || 0;
    if (score > high) {
      high = score;
      writeHigh(high);
    }
    return score;
  }

  B.Levels = {
    load: load,
    next: next,
    isLast: isLast,
    count: function () { return LAYOUTS.length; },
    index: function () { return current; },
    ballSpeed: function () { return SPEEDS[current] || 1; },
    scoreFor: function (brick) {
      return (brick && (brick.maxHp || brick.hp || 1)) * POINTS_PER_HP;
    },
    clearBonus: function () { return CLEAR_BONUS; },
    addScore: addScore,
    getScore: function () { return score; },
    resetScore: function () { score = 0; },
    getHighScore: function () { return high; },
    isCleared: isCleared
  };
})(window.Breakout);
