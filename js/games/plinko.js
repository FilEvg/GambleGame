(function () {
  // Половины таблиц: от края к центру
  var tables = {
    8: { low: [5.6, 2.1, 1.1, 1, 0.5], mid: [13, 3, 1.3, 0.7, 0.4], high: [29, 4, 1.5, 0.3, 0.2] },
    12: { low: [10, 3, 1.6, 1.4, 1.1, 1, 0.5], mid: [25, 8, 3.1, 1.7, 1.2, 0.7, 0.3], high: [170, 24, 8.1, 2, 0.7, 0.2, 0.2] },
    16: { low: [16, 9, 2, 1.4, 1.4, 1.2, 1.1, 1, 0.5], mid: [110, 41, 10, 5, 3, 1.5, 1, 0.5, 0.3], high: [1000, 130, 26, 9, 4, 2, 0.2, 0.2, 0.2] }
  };

  G.games.register({
    id: 'plinko',
    name: 'Plinko (Пирамида)',
    desc: 'Шарик падает через штырьки в корзины',
    icon: '<circle cx="12" cy="4" r="2"/><path d="M12 10h.01M8 14h.01M16 14h.01M4 18h.01M12 18h.01M20 18h.01M3 22h18"/>',
    rules: [
      'Выберите число рядов (8, 12, 16) и уровень риска.',
      'На каждом штырьке шарик с равной вероятностью уходит влево или вправо.',
      'Выплата равна ставке, умноженной на множитель корзины.',
      'Можно запустить один шарик или серию из 10.',
      'RTP 97–99%.'
    ],
    mount: function (ctx) {
      var el = G.ui.el;
      var canvas = ctx.stage.appendChild(el('canvas'));
      canvas.width = 680; canvas.height = 520;
      canvas.style.maxWidth = 'min(680px, 85dvh)';
      var g = canvas.getContext('2d');
      var rows = ctx.choice('Ряды', [[8, '8'], [12, '12'], [16, '16']], 12, draw);
      var risk = ctx.choice('Риск', [['low', 'Низкий'], ['mid', 'Средний'], ['high', 'Высокий']], 'mid', draw);
      var balls = [], running = false, series = 0, flash = -1;

      function multipliers() {
        var half = tables[rows.value][risk.value];
        return half.concat(half.slice(0, -1).reverse());
      }

      function pos(row, rights) {
        var gap = 660 / (rows.value + 1);
        return { x: 340 + (rights - row / 2) * gap, y: 30 + row * (430 / rows.value), gap: gap };
      }

      function draw() {
        var n = rows.value, m = multipliers();
        g.clearRect(0, 0, 680, 520);
        g.fillStyle = '#B8B8B8';
        for (var r = 0; r < n; r++) {
          for (var i = 0; i <= r; i++) {
            var p = pos(r, i);
            g.beginPath(); g.arc(p.x, p.y + 12, 3.5, 0, 7); g.fill();
          }
        }
        m.forEach(function (v, k) {
          var p = pos(n, k), w = p.gap - 3;
          g.fillStyle = k === flash ? '#fff' : v >= 3 ? '#D4AF37' : v >= 1 ? '#1f8a55' : '#8c3a33';
          g.fillRect(p.x - w / 2, 474, w, 34);
          g.fillStyle = k === flash || v >= 3 ? '#171A17' : '#fff';
          g.font = 'bold ' + (n === 16 ? 13 : 16) + 'px system-ui';
          g.textAlign = 'center';
          g.fillText(v >= 1000 ? '1k' : String(v), p.x, 496);
        });
        g.fillStyle = '#F5D45A';
        balls.forEach(function (b) {
          var row = Math.min(n, Math.floor(b.t)), f = b.t - row;
          var a = pos(row, b.path[row]);
          var z = row < n ? pos(row + 1, b.path[row + 1]) : a;
          g.beginPath();
          g.arc(a.x + (z.x - a.x) * f, a.y + (z.y - a.y) * f - Math.sin(f * Math.PI) * 12, 8, 0, 7);
          g.fill();
        });
      }

      function animate() {
        if (running) return;
        running = true;
        var id = ctx.interval(function () {
          balls.forEach(function (b) { b.t += 0.16; });
          balls.slice().forEach(function (b) { if (b.t >= b.path.length - 1) b.land(); });
          draw();
          if (!balls.length && !series) { clearInterval(id); running = false; ctx.lock(false); }
        }, 20);
      }

      function drop() {
        var stake = ctx.takeBet();
        if (stake === null) return false;
        var path = [0];
        for (var i = 0; i < rows.value; i++) path.push(path[i] + (G.util.random() < 0.5 ? 0 : 1));
        var index = path[rows.value], mult = multipliers()[index], done = false;
        var ball = {
          t: 0, path: path,
          land: function () {
            if (done) return;
            done = true;
            balls.splice(balls.indexOf(ball), 1);
            flash = index;
            ctx.settle(stake, stake * mult);
          }
        };
        balls.push(ball);
        ctx.onLeave(ball.land);
        ctx.lock(true);
        animate();
        return true;
      }

      ctx.button('Запустить шарик', 'gold', drop);
      var many = ctx.button('Серия ×10', '', function () {
        if (series) return;
        series = 10;
        many.disabled = true;
        (function next() {
          if (!ctx.alive || !series) return;
          series = drop() ? series - 1 : 0;
          if (series) ctx.timeout(next, 220);
          else many.disabled = false;
        })();
      });
      draw();
    }
  });
})();
