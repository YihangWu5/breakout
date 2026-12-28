/* 模块 5 · 渲染与特效：背景 / 砖块（图像切片）/ 挡板 / 球体 / 粒子与震屏（不改游戏状态） */
(function (B) {
  var C = B.Config || {};
  var CW = (C.canvas && C.canvas.width) || 480;
  var CH = (C.canvas && C.canvas.height) || 600;
  var COLORS = { 1: '#4cc9f0', 2: '#ffd166', 3: '#f77f00', 4: '#ef476f' };
  var BOSS_FACE = { body: '#4c1d95', edge: '#c4b5fd', eye: '#fb7185' }; // B2 约定 brick.kind === 'boss'
  var SHIELD_STYLE = { body: 'rgba(125,211,252,0.16)', edge: 'rgba(125,211,252,0.85)' };
  var SHIELD_LINK = 'rgba(125,211,252,'; // 护盾连成屏障的连线基色
  var HP_BAR = { back: 'rgba(15,23,42,0.72)', edge: 'rgba(255,255,255,0.22)', low: '#f97316', mid: '#fbbf24', high: '#22c55e' };
  var TINTS = ['#38bdf8', '#4cc9f0', '#a78bfa', '#f472b6', '#34d399', '#fbbf24']; // R3 多球辨识色
  var trails = [], rings = []; // 仅渲染层视觉缓存，不触碰游戏状态
  var parts = [], shake = 0, bg = null, bgCtx = null;
  var image = new Image(), lastCtx = null, lastState = null;
  image.onload = function () { if (lastCtx) render(lastCtx, lastState); }; // 异步加载完成后补一帧
  image.src = 'ahmad.jpg'; // 相对 index.html，位于资产「打砖块」根目录

  function background(ctx, w, h) {
    if (bgCtx !== ctx) {
      bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#0f172a');
      bg.addColorStop(1, '#1e293b');
      bgCtx = ctx;
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(255,255,255,0.04)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (var x = 40; x < w; x += 40) { ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, h); }
    for (var y = 40; y < h; y += 40) { ctx.moveTo(0, y + 0.5); ctx.lineTo(w, y + 0.5); }
    ctx.stroke();
  }

  // B3 · Boss 砖：尖角外框 + 竖向纹路 + 怒目 + 受损裂纹，高压迫造型与普通砖一眼区分
  function bossBrick(ctx, b, hp, maxHp, damaged) {
    var x = b.x, y = b.y, w = b.w, h = b.h;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x + w * 0.1, y);
    ctx.lineTo(x + w * 0.9, y);
    ctx.lineTo(x + w, y + h * 0.62);
    ctx.lineTo(x + w * 0.5, y + h);
    ctx.lineTo(x, y + h * 0.62);
    ctx.closePath();
    var g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, BOSS_FACE.edge);
    g.addColorStop(0.45, BOSS_FACE.body);
    g.addColorStop(1, '#1e1b4b');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = BOSS_FACE.edge;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; // 竖向护甲纹
    for (var i = 1; i <= 3; i++) {
      ctx.fillRect(x + w * i / 4 - 1, y + h * 0.12, 2, h * 0.5);
    }
    var ex = x + w * 0.5, ey = y + h * 0.42, ew = Math.max(2, w * 0.055);
    ctx.fillStyle = BOSS_FACE.eye; // 怒目
    ctx.beginPath();
    ctx.moveTo(ex - w * 0.25, ey - h * 0.24);
    ctx.lineTo(ex - w * 0.07, ey - h * 0.02);
    ctx.lineTo(ex - w * 0.25, ey + h * 0.1);
    ctx.closePath();
    ctx.moveTo(ex + w * 0.25, ey - h * 0.24);
    ctx.lineTo(ex + w * 0.07, ey - h * 0.02);
    ctx.lineTo(ex + w * 0.25, ey + h * 0.1);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = 0.55 + 0.35 * Math.max(0, hp / (maxHp || 1)); // 血越少瞳孔越暗
    ctx.beginPath();
    ctx.arc(ex - w * 0.15, ey - h * 0.06, ew, 0, 6.2832);
    ctx.arc(ex + w * 0.15, ey - h * 0.06, ew, 0, 6.2832);
    ctx.fill();
    ctx.globalAlpha = 1;
    if (damaged) { // 受损裂纹
      ctx.strokeStyle = 'rgba(0,0,0,0.5)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + w * 0.3, y + h * 0.15);
      ctx.lineTo(x + w * 0.5, y + h * 0.55);
      ctx.lineTo(x + w * 0.42, y + h * 0.95);
      ctx.stroke();
    }
    ctx.restore();
  }

  // B3 · 护盾砖：浅蓝半透明体 + 盾面折线，与 Boss 的压迫紫形成对比
  function shieldBrick(ctx, b) {
    var x = b.x, y = b.y, w = b.w, h = b.h;
    ctx.save();
    ctx.fillStyle = SHIELD_STYLE.body;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = SHIELD_STYLE.edge;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x + 0.75, y + 0.75, w - 1.5, h - 1.5);
    ctx.lineWidth = 1;
    ctx.beginPath(); // 盾面 V 形折线
    ctx.moveTo(x + w * 0.5, y + 2);
    ctx.lineTo(x + w * 0.5, y + h * 0.55);
    ctx.lineTo(x + w * 0.18, y + h * 0.58);
    ctx.moveTo(x + w * 0.5, y + h * 0.55);
    ctx.lineTo(x + w * 0.82, y + h * 0.58);
    ctx.stroke();
    ctx.restore();
  }

  function bricks(ctx, list) {
    if (!list) return;
    var cols = (C.brick && C.brick.cols) || 8, rows = (C.brick && C.brick.rows) || 5;
    var ready = image.complete && image.naturalWidth > 0;
    var sw = ready ? image.naturalWidth / cols : 0;
    var sh = ready ? image.naturalHeight / rows : 0;
    for (var i = 0; i < list.length; i++) {
      var b = list[i];
      if (!b || b.alive === false) continue;
      var damaged = !!(b.maxHp && b.hp < b.maxHp);
      var kind = b.kind;
      if (kind === 'boss') { bossBrick(ctx, b, b.hp, b.maxHp, damaged); continue; } // 不走原图切片
      if (kind === 'shield') { shieldBrick(ctx, b); continue; }
      if (ready && b.row != null && b.col != null) { // 每块砖取原图对应的一小格，初始拼出原图
        ctx.drawImage(image, b.col * sw, b.row * sh, sw, sh, b.x, b.y, b.w, b.h);
        if (damaged) {
          ctx.fillStyle = 'rgba(15,23,42,0.3)';
          ctx.fillRect(b.x, b.y, b.w, b.h);
        }
        ctx.strokeStyle = 'rgba(255,255,255,0.18)';
        ctx.lineWidth = 1;
        ctx.strokeRect(b.x + 0.5, b.y + 0.5, b.w - 1, b.h - 1);
      } else { // 图片未就绪时的纯色占位
        var hp = b.hp > 0 ? b.hp : (b.maxHp || 1);
        ctx.fillStyle = COLORS[hp] || COLORS[1];
        ctx.fillRect(b.x, b.y, b.w, b.h);
        ctx.fillStyle = 'rgba(255,255,255,0.32)';
        ctx.fillRect(b.x, b.y, b.w, 3);
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        ctx.fillRect(b.x, b.y + b.h - 2, b.w, 2);
      }
      if (damaged) { // 受损裂纹
        ctx.strokeStyle = 'rgba(15,23,42,0.55)';
        ctx.beginPath();
        ctx.moveTo(b.x + b.w * 0.35, b.y + 2);
        ctx.lineTo(b.x + b.w * 0.5, b.y + b.h / 2);
        ctx.lineTo(b.x + b.w * 0.42, b.y + b.h - 2);
        ctx.stroke();
      }
    }
  }

  function paddle(ctx, p) {
    if (!p) return;
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(p.x, p.y + p.h - 4, p.w, 4);
  }

  // 多球拖尾与出生光圈：按球对象引用缓存位置，低透明度保证砖块/挡板清晰
  function trailRings(ctx, list) {
    var active = [];
    for (var i = 0; i < list.length; i++) {
      var b = list[i];
      if (!b) continue;
      var tint = TINTS[i % TINTS.length];
      var tr = null;
      for (var j = 0; j < trails.length; j++) {
        if (trails[j].ref === b) { tr = trails[j]; break; }
      }
      if (!tr) { tr = { ref: b, pts: [] }; trails.push(tr); }
      tr.pts.push({ x: b.x, y: b.y });
      if (tr.pts.length > 8) tr.pts.shift();
      active.push(tr);
      for (var k = 0; k < tr.pts.length; k++) {
        var f = (k + 1) / tr.pts.length;
        ctx.globalAlpha = 0.04 + 0.18 * f;
        ctx.fillStyle = tint;
        ctx.beginPath();
        ctx.arc(tr.pts[k].x, tr.pts[k].y, b.r * (0.3 + 0.55 * f), 0, 6.2832);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    trails = active; // 清理已消失的球，防止内存增长
    for (var r = rings.length - 1; r >= 0; r--) {
      var g = rings[r];
      g.life -= 0.05;
      if (g.life <= 0) { rings.splice(r, 1); continue; }
      ctx.globalAlpha = g.life * 0.6;
      ctx.strokeStyle = g.tint;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(g.x, g.y, 6 + (1 - g.life) * (g.size || 18), 0, 6.2832); // size 由各特效按威力指定
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function balls(ctx, list) {
    for (var i = 0; i < list.length; i++) {
      var b = list[i];
      if (!b) continue;
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = TINTS[i % TINTS.length];
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r + 3, 0, 6.2832); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 6.2832); ctx.fill();
    }
  }

  function effects(ctx) {
    for (var i = parts.length - 1; i >= 0; i--) {
      var p = parts[i];
      p.life -= 0.045;
      if (p.life <= 0) { parts.splice(i, 1); continue; }
      p.vy += 0.12 + (p.g || 0);
      p.x += p.vx;
      p.y += p.vy;
      ctx.globalAlpha = p.life;
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  function spawnHitEffect(x, y, color) {
    shake = Math.max(shake, 4);
    for (var i = 0; i < 10; i++) {
      var a = Math.random() * 6.2832, s = (40 + Math.random() * 100) / 60;
      parts.push({
        x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        life: 1, size: 2 + Math.random() * 2, color: color || COLORS[1]
      });
    }
    if (parts.length > 120) parts.splice(0, parts.length - 120);
  }

  // R3 分裂瞬间：出生光圈 + 少量亮色粒子
  function spawnSplitEffect(x, y) {
    var tint = TINTS[rings.length % TINTS.length];
    rings.push({ x: x, y: y, life: 1, tint: tint, size: 18 });
    if (rings.length > 16) rings.splice(0, rings.length - 16);
    for (var i = 0; i < 8; i++) {
      var a = Math.random() * 6.2832, s = (30 + Math.random() * 70) / 60;
      parts.push({
        x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 0.4,
        life: 0.9, size: 2 + Math.random() * 1.5, color: tint
      });
    }
    if (parts.length > 160) parts.splice(0, parts.length - 160);
  }

  // B3 · 分层特效（复用 spawnHitEffect 的粒子/光圈体系）
  function burst(x, y, n, color, speed, life, gravity) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * 6.2832, s = (speed * 0.4 + Math.random() * speed) / 60;
      parts.push({
        x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        life: life, size: 2 + Math.random() * 2, color: color, g: gravity || 0
      });
    }
    if (parts.length > 220) parts.splice(0, parts.length - 220); // 高球数时限定粒子总量，保帧率
  }

  function addRing(x, y, tint, life, size) {
    rings.push({ x: x, y: y, life: life, tint: tint, size: size });
    if (rings.length > 20) rings.splice(0, rings.length - 20);
  }

  function spawnBlockEffect(x, y) { // 护盾格挡：蓝圈 + 少量蓝粒 + 轻震屏
    shake = Math.max(shake, 3);
    addRing(x, y, '#7dd3fc', 0.8, 12);
    burst(x, y, 6, '#7dd3fc', 80, 0.8, 0.04);
  }

  function spawnShieldBreakEffect(x, y) { // 护盾击碎：金圈 + 大量碎片
    shake = Math.max(shake, 7);
    addRing(x, y, '#fde047', 1, 18);
    burst(x, y, 16, '#fde047', 140, 1, 0.08);
    burst(x, y, 8, '#7dd3fc', 90, 1.1, 0.06);
  }

  function spawnBossHitEffect(x, y) { // Boss 受击：暗红火花 + 中震屏
    shake = Math.max(shake, 5);
    addRing(x, y, '#fb7185', 0.7, 10);
    burst(x, y, 8, '#fb7185', 90, 0.9, 0.05);
  }

  function spawnBossDownEffect(x, y) { // Boss 击毁：双圈冲击波 + 巨量碎片 + 强震屏
    shake = Math.max(shake, 14);
    addRing(x, y, '#fde047', 1, 26);
    addRing(x, y, '#fb7185', 0.9, 40);
    burst(x, y, 34, '#fde047', 180, 1.2, 0.1);
    burst(x, y, 16, '#fb7185', 120, 1.1, 0.08);
    burst(x, y, 12, '#c4b5fd', 90, 1.2, 0.06);
  }

  function bossOf(list, hp, maxHp) { // 只读：Boss 血量/上限，优先快照字段，其次砖阵里的 boss 砖
    var found = null;
    if (list) {
      for (var i = 0; i < list.length; i++) {
        var b = list[i];
        if (b && b.kind === 'boss' && b.alive !== false && !found) found = b;
      }
    }
    var cur = hp != null ? hp : (found ? found.hp : null);
    var hi = maxHp != null ? maxHp : (found ? (found.maxHp || found.hp) : null);
    if (cur == null && hi == null) return null;
    hi = Math.max(1, hi != null ? hi : cur);
    return { hp: Math.max(0, cur != null ? cur : hi), maxHp: hi };
  }

  function countShield(list) { // 只读：场上存活的护盾砖数
    var n = 0;
    if (!list) return n;
    for (var i = 0; i < list.length; i++) {
      var b = list[i];
      if (b && b.kind === 'shield' && b.alive !== false) n++;
    }
    return n;
  }

  // B3 · Boss 血条：画在砖阵上方空白带（不挡球路），护盾未破时提示免伤，低血预警
  function bossHpBar(ctx, hp, maxHp, shieldLeft) {
    var x = 26, y = 18, w = CW - 52, h = 7;
    var ratio = maxHp > 0 ? Math.max(0, Math.min(1, hp / maxHp)) : 0;
    ctx.save();
    if (shieldLeft > 0) ctx.globalAlpha = 0.82; // 护盾未破：血条保持可见，提示当前免伤
    else if (ratio < 0.34) ctx.globalAlpha = 0.65 + 0.35 * Math.abs(Math.sin(Date.now() / 160)); // 低血预警闪烁
    ctx.fillStyle = HP_BAR.back;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = ratio < 0.34 ? HP_BAR.low : (ratio < 0.67 ? HP_BAR.mid : HP_BAR.high);
    ctx.fillRect(x + 1, y + 1, Math.max(0, (w - 2) * ratio), h - 2);
    ctx.strokeStyle = HP_BAR.edge;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '10px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('BOSS ' + Math.round(hp) + '/' + maxHp + (shieldLeft > 0 ? ' · 护盾 ' + shieldLeft + ' 层（先破盾）' : ''), x, y - 4);
    ctx.restore();
  }

  // B3 · 护盾屏障：相邻护盾砖连成发光屏障，配合 bossHpBar 的护盾层数提示剩余护盾数
  function shieldLayer(ctx, list) {
    if (!list) return;
    var shields = [];
    for (var i = 0; i < list.length; i++) {
      var s = list[i];
      if (s && s.alive !== false && s.kind === 'shield') shields.push(s);
    }
    if (!shields.length) return;
    ctx.save();
    ctx.strokeStyle = SHIELD_LINK + '0.42)';
    ctx.lineWidth = 1.5;
    ctx.shadowColor = SHIELD_LINK + '0.75)';
    ctx.shadowBlur = 5;
    ctx.beginPath();
    for (i = 0; i < shields.length; i++) {
      for (var j = i + 1; j < shields.length; j++) {
        var a = shields[i], b = shields[j];
        var dx = Math.abs((a.x + a.w / 2) - (b.x + b.w / 2));
        var dy = Math.abs((a.y + a.h / 2) - (b.y + b.h / 2));
        if (dx <= a.w * 1.5 && dy <= a.h * 1.5) { // 仅相邻护盾连线，形成屏障
          ctx.moveTo(a.x + a.w / 2, a.y + a.h / 2);
          ctx.lineTo(b.x + b.w / 2, b.y + b.h / 2);
        }
      }
    }
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.restore();
  }

  function render(ctx, st) {
    if (!ctx) return;
    st = st || {};
    lastCtx = ctx; lastState = st;
    var w = st.width || CW, h = st.height || CH;
    background(ctx, w, h);
    var list = st.balls || (st.ball ? [st.ball] : []); // 优先多球，兼容单球快照
    var brickList = st.bricks;
    var boss = bossOf(brickList, st.bossHp, st.bossMaxHp);
    var shLeft = st.shieldLeft != null ? st.shieldLeft : countShield(brickList); // B2 快照字段优先（若存在）
    ctx.save();
    if (shake > 0.2) {
      ctx.translate((Math.random() - 0.5) * shake * 2, (Math.random() - 0.5) * shake * 2);
      shake *= 0.78;
    } else shake = 0;
    bricks(ctx, brickList);
    shieldLayer(ctx, brickList);
    trailRings(ctx, list);
    paddle(ctx, st.paddle);
    balls(ctx, list);
    effects(ctx);
    ctx.restore();
    // 界面层（血条 / 倒计时）不随震屏抖动、不挡球路
    if (boss) bossHpBar(ctx, boss.hp, boss.maxHp, shLeft);
    if (st.timeLeft != null) {
      ctx.save();
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '12px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText('倒计时 ' + Math.max(0, Math.ceil(st.timeLeft)) + 's', w - 24, 20);
      ctx.restore();
    }
  }

  function renderGameOver(panel, info) {
    if (!panel) return;
    var d = info || {};
    panel.textContent = (d.win ? '通关成功！' : '游戏结束') +
      ' · 得分 ' + (d.score || 0) + ' · 最高分 ' + (d.high || 0) + ' · 第 ' + (d.level || 1) + ' 关';
  }

  B.Renderer = {
    render: render,
    spawnHitEffect: spawnHitEffect,
    spawnSplitEffect: spawnSplitEffect,
    spawnBlockEffect: spawnBlockEffect,
    spawnShieldBreakEffect: spawnShieldBreakEffect,
    spawnBossHitEffect: spawnBossHitEffect,
    spawnBossDownEffect: spawnBossDownEffect,
    renderGameOver: renderGameOver
  };
})(window.Breakout);
