(function () {
  // 54 сегмента, RTP 98.1%
  var parts = [[25, 1], [10, 1], [5, 1], [2, 3], [1, 5], [0.5, 4], [0, 39]];
  var colors = { 25: '#D4AF37', 10: '#8e44ad', 5: '#2471a3', 2: '#1f8a55', 1: '#b9770e', 0.5: '#7f8c8d', 0: '#2c322c' };
  var segments = [];
  var zeros = 39;
  var others = [];
  parts.forEach(function (p) { if (p[0]) for (var i = 0; i < p[1]; i++) others.push(p[0]); });
  // Выигрышные сегменты распределяются равномерно между пустыми
  var order = [25, 1, 0.5, 2, 1, 0.5, 10, 1, 2, 0.5, 5, 1, 0.5, 2, 1];
  order.forEach(function (v, i) {
    segments.push(v);
    var n = Math.floor(zeros * (i + 1) / others.length) - Math.floor(zeros * i / others.length);
    for (var k = 0; k < n; k++) segments.push(0);
  });

  G.games.register({
    id: 'wheel',
    name: 'Wheel (Колесо)',
    desc: 'Колесо на 54 сегмента, множители до x25',
    icon: '<circle cx="12" cy="13" r="9"/><path d="M12 4v18M3 13h18M6 7l12 12M18 7 6 19M10 1l2 4 2-4"/>',
    rules: [
      'Сделайте ставку и прокрутите колесо.',
      'Выплата равна ставке, умноженной на множитель под стрелкой.',
      'x0 — проигрыш, x0.5 — возврат половины, x1 — возврат ставки.',
      'Сегменты: x25 — 1, x10 — 1, x5 — 1, x2 — 3, x1 — 5, x0.5 — 4, x0 — 39.',
      'RTP около 98%.'
    ],
    mount: function (ctx) {
      var el = G.ui.el;
      var canvas = ctx.stage.appendChild(el('canvas'));
      canvas.width = canvas.height = 440;
      canvas.style.maxWidth = 'min(440px, 60dvh)';
      var g = canvas.getContext('2d');
      var result = ctx.stage.appendChild(el('div', 'big', '—'));
      var step = Math.PI * 2 / segments.length;
      var angle = 0, busy = false;

      function draw() {
        g.clearRect(0, 0, 440, 440);
        segments.forEach(function (v, i) {
          var a = angle + i * step - Math.PI / 2;
          g.beginPath();
          g.moveTo(220, 225);
          g.arc(220, 225, 205, a, a + step);
          g.fillStyle = colors[v];
          g.fill();
          g.strokeStyle = '#D4AF37';
          g.stroke();
          if (v) {
            g.save();
            g.translate(220, 225);
            g.rotate(a + step / 2);
            g.fillStyle = '#fff';
            g.font = 'bold 15px system-ui';
            g.textAlign = 'right';
            g.fillText('x' + v, 198, 5);
            g.restore();
          }
        });
        g.beginPath(); g.arc(220, 225, 40, 0, 7); g.fillStyle = '#171A17'; g.fill(); g.stroke();
        g.beginPath(); g.moveTo(206, 4); g.lineTo(234, 4); g.lineTo(220, 38); g.fillStyle = '#F5F5F5'; g.fill();
      }

      var spin = ctx.button('Крутить', 'gold', function () {
        if (busy) return;
        var stake = ctx.takeBet();
        if (stake === null) return;
        busy = true; spin.disabled = true; ctx.lock(true);
        ctx.message('Колесо крутится…');
        result.textContent = '—';
        var index = G.util.int(segments.length);
        var from = angle % (Math.PI * 2);
        var to = Math.PI * 2 * 5 - (index + 0.15 + G.util.random() * 0.7) * step;
        var began = Date.now(), length = 3500;
        var id = ctx.interval(function () {
          var p = Math.min(1, (Date.now() - began) / length);
          angle = from + (to - from) * (1 - Math.pow(1 - p, 3));
          draw();
          if (p === 1) clearInterval(id);
        }, 16);
        ctx.defer(length + 50, function () {
          result.textContent = 'x' + segments[index];
          ctx.settle(stake, stake * segments[index]);
          busy = false; spin.disabled = false; ctx.lock(false);
        });
      });
      draw();
    }
  });
})();
