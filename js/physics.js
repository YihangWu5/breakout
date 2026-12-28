/* 模块 2 · 碰撞物理：分步扫掠碰撞 / 挡板角度映射 / 防水平死循环 */
(function (B) {
  var C = B.Config;
  var U = B.Utils;
  var EPS = 1e-3;
  var MAX_BOUNCE = 60 * Math.PI / 180;
  var MIN_VY_RATIO = 0.2; // 垂直速度分量不低于总速的 20%，避免水平死循环
  var MAX_SUBSTEPS = 200;
  var MAX_ITER = 6;

  function len(x, y) {
    return Math.sqrt(x * x + y * y);
  }

  // 射线 p + t*d (t ∈ [0,1]) 与「矩形 ⊕ 半径 r 圆」(Minkowski 扫掠体) 的首次相交
  function sweepCircleRect(px, py, dx, dy, r, rx, ry, rw, rh) {
    var best = null;
    var x0 = rx, y0 = ry, x1 = rx + rw, y1 = ry + rh;

    function consider(t, nx, ny) {
      if (t < -EPS || t > 1 + EPS) return;
      t = U.clamp(t, 0, 1);
      if (!best || t < best.t) best = { t: t, nx: nx, ny: ny };
    }

    // 起点已与矩形重叠：取球心到矩形最近点的方向作为法线，按「立即命中」(t = 0) 处理，
    // 否则 t < 0 的贴着边命中会被上面的过滤丢掉，导致球穿过该物体。
    var qx = U.clamp(px, x0, x1), qy = U.clamp(py, y0, y1);
    var qdx = px - qx, qdy = py - qy;
    if (qdx * qdx + qdy * qdy <= r * r) {
      if (qdx === 0 && qdy === 0) {
        // 球心已在矩形内部：朝最近的那条边弹出
        var dl = px - x0, dr = x1 - px, dt = py - y0, db = y1 - py;
        var m = Math.min(dl, dr, dt, db);
        if (m === dl) return { t: 0, nx: -1, ny: 0 };
        if (m === dr) return { t: 0, nx: 1, ny: 0 };
        if (m === dt) return { t: 0, nx: 0, ny: -1 };
        return { t: 0, nx: 0, ny: 1 };
      }
      var qd = len(qdx, qdy);
      return { t: 0, nx: qdx / qd, ny: qdy / qd };
    }

    // 四条直边（只考虑朝向该边运动的情形）
    if (dx > 0) {
      var t = (x0 - r - px) / dx;
      var y = py + dy * t;
      if (y >= y0 && y <= y1) consider(t, -1, 0);
    }
    if (dx < 0) {
      var t2 = (x1 + r - px) / dx;
      var y2 = py + dy * t2;
      if (y2 >= y0 && y2 <= y1) consider(t2, 1, 0);
    }
    if (dy > 0) {
      var t3 = (y0 - r - py) / dy;
      var x3 = px + dx * t3;
      if (x3 >= x0 && x3 <= x1) consider(t3, 0, -1);
    }
    if (dy < 0) {
      var t4 = (y1 + r - py) / dy;
      var x4 = px + dx * t4;
      if (x4 >= x0 && x4 <= x1) consider(t4, 0, 1);
    }

    // 四个圆角：射线与角点处半径 r 的圆求交
    var corners = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]];
    var a = dx * dx + dy * dy;
    if (a < 1e-12) return best;
    for (var i = 0; i < 4; i++) {
      var cx = corners[i][0], cy = corners[i][1];
      var ox = px - cx, oy = py - cy;
      var b = 2 * (ox * dx + oy * dy);
      if (b >= 0) continue; // 正在远离该角点
      var c = ox * ox + oy * oy - r * r;
      var disc = b * b - 4 * a * c;
      if (disc < 0) continue;
      var tc = (-b - Math.sqrt(disc)) / (2 * a);
      var hx = px + dx * tc - cx;
      var hy = py + dy * tc - cy;
      var d = len(hx, hy);
      if (d > 1e-9) consider(tc, hx / d, hy / d);
    }
    return best;
  }

  // 左右墙与顶墙（底边为失球，不反弹）
  function wallHit(ball, dx, dy) {
    var w = C.canvas.width, r = ball.r, best = null;
    if (dx > 0 && ball.x + dx + r >= w) {
      var t = (w - r - ball.x) / dx;
      if (t >= 0 && t <= 1) best = { t: t, nx: -1, ny: 0, side: 'right' };
    }
    if (dx < 0 && ball.x + dx - r <= 0) {
      var t2 = (r - ball.x) / dx;
      if (t2 >= 0 && t2 <= 1 && (!best || t2 < best.t)) best = { t: t2, nx: 1, ny: 0, side: 'left' };
    }
    if (dy < 0 && ball.y + dy - r <= 0) {
      var t3 = (r - ball.y) / dy;
      if (t3 >= 0 && t3 <= 1 && (!best || t3 < best.t)) best = { t: t3, nx: 0, ny: 1, side: 'top' };
    }
    return best;
  }

  function earliestHit(ball, dx, dy, paddle, bricks, ignore) {
    var hit = wallHit(ball, dx, dy);
    if (paddle) {
      var ph = sweepCircleRect(ball.x, ball.y, dx, dy, ball.r,
        paddle.x, paddle.y, paddle.w, paddle.h);
      if (ph && (!hit || ph.t < hit.t)) {
        ph.type = 'paddle';
        ph.target = paddle;
        hit = ph;
      }
    }
    if (bricks) {
      for (var i = 0; i < bricks.length; i++) {
        var b = bricks[i];
        if (!b || b.alive === false || (ignore && ignore.indexOf(b) !== -1)) continue;
        var bh = sweepCircleRect(ball.x, ball.y, dx, dy, ball.r, b.x, b.y, b.w, b.h);
        if (bh && (!hit || bh.t < hit.t)) {
          bh.type = 'brick';
          bh.target = b;
          hit = bh;
        }
      }
    }
    return hit;
  }

  function reflect(ball, nx, ny) {
    var dot = ball.vx * nx + ball.vy * ny;
    if (dot < 0) {
      ball.vx -= 2 * dot * nx;
      ball.vy -= 2 * dot * ny;
    }
  }

  // 速度下限 + 最小垂直分量，防止球趋近水平来回弹
  function enforceSpeed(ball) {
    var min = C.ball.speed;
    var s = len(ball.vx, ball.vy);
    if (s < 1e-6) {
      ball.vx = 0;
      ball.vy = -min;
      s = min;
    } else if (s < min) {
      var k = min / s;
      ball.vx *= k;
      ball.vy *= k;
      s = min;
    }
    var minVy = s * MIN_VY_RATIO;
    if (Math.abs(ball.vy) < minVy) {
      ball.vy = (ball.vy < 0 ? -1 : 1) * minVy;
      ball.vx = (ball.vx < 0 ? -1 : 1) * Math.sqrt(Math.max(0, s * s - minVy * minVy));
    }
  }

  function applyHit(ball, hit, paddle, cb, ignore) {
    if (hit.type === 'paddle') {
      var half = paddle.w / 2;
      var offset = U.clamp((ball.x - (paddle.x + half)) / half, -1, 1);
      var angle = offset * MAX_BOUNCE; // [-60°, +60°]
      var s = Math.max(len(ball.vx, ball.vy), C.ball.speed);
      ball.vx = s * Math.sin(angle);
      ball.vy = -s * Math.cos(angle);
      if (cb.onPaddle) cb.onPaddle({ ball: ball, paddle: paddle, offset: offset });
    } else if (hit.type === 'brick') {
      var br = hit.target;
      reflect(ball, hit.nx, hit.ny);
      if (ignore) ignore.push(br);
      if (typeof br.hit === 'function') {
        br.hit();
      } else if (br.hp != null) {
        br.hp -= 1;
        if (br.hp <= 0) br.alive = false;
      } else {
        br.alive = false;
      }
      var destroyed = br.alive === false || br.hp <= 0;
      if (cb.onBrick) cb.onBrick(br, { ball: ball, nx: hit.nx, ny: hit.ny, destroyed: destroyed });
    } else {
      reflect(ball, hit.nx, hit.ny);
      if (cb.onWall) cb.onWall({ ball: ball, side: hit.side });
    }
    enforceSpeed(ball);
  }

  function advance(ball, paddle, bricks, subDt, cb) {
    var remaining = subDt;
    var ignore = [];
    for (var iter = 0; iter < MAX_ITER && remaining > 1e-8; iter++) {
      var dx = ball.vx * remaining;
      var dy = ball.vy * remaining;
      var hit = earliestHit(ball, dx, dy, paddle, bricks, ignore);
      if (!hit) {
        ball.x += dx;
        ball.y += dy;
        return;
      }
      ball.x += dx * hit.t + hit.nx * EPS;
      ball.y += dy * hit.t + hit.ny * EPS;
      applyHit(ball, hit, paddle, cb, ignore);
      remaining *= (1 - hit.t);
    }
  }

  function stepOne(ball, paddle, bricks, dt, cb) {
    if (!ball) return;
    enforceSpeed(ball);
    var dist = ball.speed() * dt;
    var maxStep = Math.max(1, ball.r * 0.5);
    var steps = Math.min(MAX_SUBSTEPS, Math.max(1, Math.ceil(dist / maxStep)));
    var subDt = dt / steps;
    for (var i = 0; i < steps; i++) {
      advance(ball, paddle, bricks, subDt, cb);
      if (ball.y - ball.r > C.canvas.height) {
        if (cb.onBallLost) cb.onBallLost(ball);
        break;
      }
    }
  }

  // R1 多球：逐球分步扫掠；快照遍历，便于回调安全增删 balls
  function step(balls, paddle, bricks, dt, callbacks) {
    if (!balls || !(dt > 0)) return;
    var list = Array.isArray(balls) ? balls.slice() : [balls];
    var cb = callbacks || {};
    for (var i = 0; i < list.length; i++) stepOne(list[i], paddle, bricks, dt, cb);
  }

  B.Physics = {
    step: step,
    sweepCircleRect: sweepCircleRect
  };
})(window.Breakout);
