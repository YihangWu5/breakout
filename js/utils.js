(function (B) {
  var U = {
    clamp: function (v, min, max) {
      return Math.max(min, Math.min(max, v));
    },
    circleRect: function (cx, cy, r, x, y, w, h) {
      var dx = cx - U.clamp(cx, x, x + w);
      var dy = cy - U.clamp(cy, y, y + h);
      return dx * dx + dy * dy <= r * r;
    }
  };
  B.Utils = U;
})(window.Breakout);
