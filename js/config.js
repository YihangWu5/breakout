(function (B) {
  B.Config = {
    canvas: { width: 480, height: 600 },
    paddle: { width: 80, height: 12, y: 560, speed: 360 },
    ball: { radius: 6, speed: 260 },
    brick: { rows: 5, cols: 8, width: 52, height: 18, gap: 4, x: 18, y: 60 },
    levels: [
      ['11111111', '11111111', '11111111', '01111110', '00111100'],
      ['10101010', '01010101', '11111111', '01111110', '00111100']
    ]
  };
})(window.Breakout);
