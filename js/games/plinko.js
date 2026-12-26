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
    cat: 'fast',
    color: '#ec4899',
    icon: '<circle cx="12" cy="4" r="2"/><path d="M12 10h.01M8 14h.01M16 14h.01M4 18h.01M12 18h.01M20 18h.01M3 22h18"/>',
    rules: [
      'Выберите число рядов (8, 12, 16) и уровень риска.',
      'На каждом штырьке шарик с равной вероятностью уходит влево или вправо.',
      'Выплата равна ставке, умноженной на множитель корзины.',
      'Можно запустить один шарик или серию из 10.',
      'Крайние корзины выпадают реже всего и платят больше всего. RTP 97–99%.'
    ],
    mount: function (ctx) {
      var el = G.ui.el;
      var canvas = ctx.stage.appendChild(el('canvas', 'plinko-canvas'));
      canvas.width = 680; canvas.height = 540;
      var g = canvas.getContext('2d');
      var rows = ctx.choice('Ряды', [[8, '8'], [12, '12'], [16, '16']], 12, draw);
      var risk = ctx.choice('Риск', [['low', 'Низкий'], ['mid', 'Средний'], ['high', 'Высокий']], 'mid', draw);
      var balls = [], running = false, series = 0, pegs = {}, bumps = {};

      function multipliers() {
        var half = tables[rows.value][risk.value];
        return half.concat(half.slice(0, -1).reverse());
      }

      function pos(row, rights) {
        var gap = 660 / (rows.value + 1);
        return { x: 340 + (rights - row / 2) * gap, y: 34 + row * (440 / rows.value), gap: gap };
      }

      function color(v) {
        return v >= 10 ? '#f43f5e' : v >= 3 ? '#f97316' : v >= 1 ? '#eab308' : '#64748b';
      }

      function draw() {
        var n = rows.value, m = multipliers();
        g.clearRect(0, 0, 680, 540);
        for (var r = 0; r < n; r++) {
          for (var i = 0; i <= r; i++) {
            var p = pos(r, i), hot = pegs[r + ':' + i] || 0;
            if (hot > 0.05) {
              g.fillStyle = 'rgba(255,230,140,' + hot * 0.45 + ')';
              g.beginPath(); g.arc(p.x, p.y + 12, 6 + hot * 8, 0, 7); g.fill();
            }
            g.fillStyle = hot > 0.3 ? '#fff2a8' : '#cbd5d1';
            g.beginPath(); g.arc(p.x, p.y + 12, n === 16 ? 4 : 5, 0, 7); g.fill();
          }
        }
        m.forEach(function (v, k) {
          var p = pos(n, k), w = p.gap - 4, bump = bumps[k] || 0, y = 486 + bump * 12;
          g.fillStyle = bump > 0.5 ? '#fff' : color(v);
          g.beginPath();
          if (g.roundRect) g.roundRect(p.x - w / 2, y, w, 38, 6); else g.rect(p.x - w / 2, y, w, 38);
          g.fill();
          g.fillStyle = v >= 1 && v < 3 || bump > 0.5 ? '#1c1917' : '#fff';
          g.font = 'bold ' + (n === 16 ? 14 : 17) + 'px system-ui';
          g.textAlign = 'center';
          g.fillText(v >= 1000 ? '1k' : String(v), p.x, y + 25);
        });
        balls.forEach(function (b) {
          var row = Math.min(n, Math.floor(b.t)), f = b.t - row;
          var a = pos(row, b.path[row]);
          var z = row < n ? pos(row + 1, b.path[row + 1]) : a;
          var x = a.x + (z.x - a.x) * f;
          var y = a.y + (z.y - a.y) * f * f - Math.sin(f * Math.PI) * 10;
          var grad = g.createRadialGradient(x - 3, y - 3, 1, x, y, 10);
          grad.addColorStop(0, '#fff');
          grad.addColorStop(0.35, '#fde047');
          grad.addColorStop(1, '#d97706');
          g.fillStyle = grad;
          g.shadowColor = '#fde047';
          g.shadowBlur = 14;
          g.beginPath(); g.arc(x, y, n === 16 ? 8 : 10, 0, 7); g.fill();
          g.shadowBlur = 0;
        });
      }

      function decay(map) {
        var any = false;
        Object.keys(map).forEach(function (k) {
          map[k] *= 0.85;
          if (map[k] < 0.05) delete map[k]; else any = true;
        });
        return any;
      }

      function animate() {
        if (running) return;
        running = true;
        var id = ctx.interval(function () {
          balls.forEach(function (b) {
            var before = Math.floor(b.t);
            b.t += 0.14;
            var after = Math.floor(b.t);
            if (after > before && after < b.path.length - 1) { pegs[after + ':' + b.path[after]] = 1; G.ui.sound('tick'); }
          });
          balls.slice().forEach(function (b) { if (b.t >= b.path.length - 1) b.land(); });
          var glowing = decay(pegs);
          glowing = decay(bumps) || glowing;
          draw();
          if (!balls.length && !series) {
            ctx.lock(false);
            if (!glowing) { clearInterval(id); running = false; }
          }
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
            bumps[index] = 1;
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
          if (series) ctx.timeout(next, 240);
          else many.disabled = false;
        })();
      });
      draw();
    }
  });
})();
