/* 模块 2 · 实体定义：Paddle / Ball / Brick */
(function (B) {
  var C = B.Config;
  var U = B.Utils;

  function Paddle(x, y, w, h) {
    this.w = w != null ? w : C.paddle.width;
    this.h = h != null ? h : C.paddle.height;
    this.x = x != null ? x : (C.canvas.width - this.w) / 2;
    this.y = y != null ? y : C.paddle.y;
    this.speed = C.paddle.speed;
  }
  Paddle.prototype.center = function () {
    return this.x + this.w / 2;
  };
  Paddle.prototype.setCenter = function (cx) {
    this.x = U.clamp(cx - this.w / 2, 0, C.canvas.width - this.w);
    return this;
  };
  Paddle.prototype.move = function (dir, dt) {
    this.x = U.clamp(this.x + dir * this.speed * dt, 0, C.canvas.width - this.w);
    return this;
  };
  Paddle.prototype.reset = function () {
    return this.setCenter(C.canvas.width / 2);
  };

  function Ball(x, y, vx, vy) {
    this.r = C.ball.radius;
    if (vx == null && vy == null) {
      var a = 20 * Math.PI / 180;
      vx = C.ball.speed * Math.sin(a);
      vy = -C.ball.speed * Math.cos(a);
    }
    this.x = x != null ? x : C.canvas.width / 2;
    this.y = y != null ? y : C.paddle.y - this.r - 2;
    this.vx = vx != null ? vx : 0;
    this.vy = vy != null ? vy : -C.ball.speed;
  }
  Ball.prototype.speed = function () {
    return Math.sqrt(this.vx * this.vx + this.vy * this.vy);
  };
  Ball.prototype.setSpeed = function (s) {
    var cur = this.speed();
    if (cur < 1e-6) {
      this.vx = 0;
      this.vy = -s;
    } else {
      this.vx *= s / cur;
      this.vy *= s / cur;
    }
    return this;
  };
  Ball.prototype.reset = function () {
    var a = 20 * Math.PI / 180;
    this.x = C.canvas.width / 2;
    this.y = C.paddle.y - this.r - 2;
    this.vx = C.ball.speed * Math.sin(a);
    this.vy = -C.ball.speed * Math.cos(a);
    return this;
  };
  // R1 分裂工厂：angle 为相对竖直向上的弧度（0 向上、正向右），speed 默认继承母球速率
  Ball.prototype.cloneAt = function (x, y, angle, speed) {
    var s = speed != null ? speed : this.speed();
    var a = angle != null ? angle : 0;
    var b = new Ball(x, y, s * Math.sin(a), -s * Math.cos(a));
    b.r = this.r;
    return b;
  };

  function Brick(x, y, w, h, hp, row, col) {
    this.x = x;
    this.y = y;
    this.w = w != null ? w : C.brick.width;
    this.h = h != null ? h : C.brick.height;
    this.hp = hp != null ? hp : 1;
    this.row = row != null ? row : 0;
    this.col = col != null ? col : 0;
    this.alive = true;
  }
  Brick.prototype.hit = function () {
    if (!this.alive) return false;
    this.hp -= 1;
    if (this.hp <= 0) {
      this.alive = false;
      return true;
    }
    return false;
  };

  B.Entities = {
    Paddle: Paddle,
    Ball: Ball,
    Brick: Brick
  };
})(window.Breakout);
