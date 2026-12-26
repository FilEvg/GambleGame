(function () {
  var SIZE = 54;
  // Во всех режимах сумма множителей равна 53 на 54 сегмента: RTP 98.1%
  var modes = {
    low: [[3, 2], [2, 6], [1.5, 12], [1, 7], [0.5, 20]],
    mid: [[10, 1], [5, 2], [3, 3], [2, 6], [1.5, 4], [0.5, 12]],
    high: [[25, 1], [10, 1], [5, 2], [2, 4]]
  };
  var colors = { 25: '#eab308', 10: '#9333ea', 5: '#2563eb', 3: '#db2777', 2: '#16a34a', 1.5: '#0d9488', 1: '#d97706', 0.5: '#64748b', 0: '#1f2925' };

  // Крупные множители равномерно разносятся по колесу
  function build(mode) {
    var list = [];
    modes[mode].forEach(function (p) {
      for (var i = 0; i < p[1]; i++) list.push({ v: p[0], at: (i + 0.5) / p[1] + p[0] * 0.0013 });
    });
    var zeros = SIZE - list.length;
    for (var z = 0; z < zeros; z++) list.push({ v: 0, at: (z + 0.5) / zeros });
    return list.sort(function (a, b) { return a.at - b.at; }).map(function (s) { return s.v; });
  }

  function describe(mode) {
    var zeros = SIZE;
    var parts = modes[mode].map(function (p) { zeros -= p[1]; return 'x' + p[0] + ' — ' + p[1]; });
    parts.push('x0 — ' + zeros);
    return parts.join(', ');
  }

  G.games.register({
    id: 'wheel',
    name: 'Wheel (Колесо)',
    desc: 'Колесо на 54 сегмента, три уровня риска',
    cat: 'fast',
    color: '#a855f7',
    icon: '<circle cx="12" cy="13" r="9"/><path d="M12 4v18M3 13h18M6 7l12 12M18 7 6 19M10 1l2 4 2-4"/>',
    rules: [
      'Сделайте ставку, выберите риск и прокрутите колесо.',
      'Выплата равна ставке, умноженной на множитель под стрелкой.',
      'x0 — проигрыш, x0.5 — возврат половины, x1 — возврат ставки.',
      'Низкий риск: ' + describe('low') + '.',
      'Средний риск: ' + describe('mid') + '.',
      'Высокий риск: ' + describe('high') + '.',
      'RTP 98% в каждом режиме.'
    ],
    mount: function (ctx) {
      var el = G.ui.el;
      var canvas = ctx.stage.appendChild(el('canvas', 'round-canvas'));
      canvas.width = canvas.height = 600;
      var g = canvas.getContext('2d');
      var result = ctx.stage.appendChild(el('div', 'big', '—'));
      var legend = ctx.stage.appendChild(el('div', 'legend'));
      var segments, step = Math.PI * 2 / SIZE, angle = 0, busy = false, kick = 0;
      var risk = ctx.choice('Риск', [['low', 'Низкий'], ['mid', 'Средний'], ['high', 'Высокий']], 'mid', rebuild);

      function rebuild() {
        segments = build(risk.value);
        legend.innerHTML = modes[risk.value].concat([[0]]).map(function (p) {
          return '<span style="background:' + colors[p[0]] + '">x' + p[0] + '</span>';
        }).join('');
        result.textContent = '—';
        result.className = 'big';
        draw();
      }

      function draw(win) {
        g.clearRect(0, 0, 600, 600);
        g.fillStyle = '#3b2a12';
        g.beginPath(); g.arc(300, 310, 286, 0, 7); g.fill();
        segments.forEach(function (v, i) {
          var a = angle + i * step - Math.PI / 2;
          g.beginPath();
          g.moveTo(300, 310);
          g.arc(300, 310, 264, a, a + step);
          g.fillStyle = win === i ? '#fff' : colors[v];
          g.fill();
          g.strokeStyle = 'rgba(255,230,150,.5)';
          g.lineWidth = 1;
          g.stroke();
          if (v) {
            g.save();
            g.translate(300, 310);
            g.rotate(a + step / 2);
            g.fillStyle = win === i ? '#000' : '#fff';
            g.font = 'bold 19px system-ui';
            g.textAlign = 'right';
            g.fillText('x' + v, 256, 7);
            g.restore();
          }
        });
        var light = Math.floor(angle * 9);
        for (var k = 0; k < 24; k++) {
          var b = k * Math.PI / 12;
          g.fillStyle = (k + light) % 2 ? '#fff6c2' : '#a9802a';
          g.beginPath(); g.arc(300 + Math.cos(b) * 275, 310 + Math.sin(b) * 275, 5, 0, 7); g.fill();
        }
        var hub = g.createRadialGradient(285, 295, 5, 300, 310, 62);
        hub.addColorStop(0, '#fff2b0');
        hub.addColorStop(1, '#a9781a');
        g.fillStyle = hub;
        g.beginPath(); g.arc(300, 310, 58, 0, 7); g.fill();
        g.fillStyle = '#171a17';
        g.beginPath(); g.arc(300, 310, 36, 0, 7); g.fill();
        g.save();
        g.translate(300, 18);
        g.rotate(-kick);
        g.fillStyle = '#f5f5f5';
        g.strokeStyle = '#8a6510';
        g.lineWidth = 4;
        g.beginPath(); g.moveTo(-22, -10); g.lineTo(22, -10); g.lineTo(0, 50); g.closePath(); g.fill(); g.stroke();
        g.restore();
      }

      var spin = ctx.button('Крутить', 'gold', function () {
        if (busy) return;
        var stake = ctx.takeBet();
        if (stake === null) return;
        busy = true; spin.disabled = true; ctx.lock(true);
        ctx.message('Колесо крутится…');
        result.textContent = '—';
        result.className = 'big';
        var index = G.util.int(SIZE);
        var from = angle % (Math.PI * 2);
        var to = Math.PI * 2 * 6 - (index + 0.15 + G.util.random() * 0.7) * step;
        var length = 4200, last = Math.floor(from / step);
        ctx.tween(length, function (p) {
          angle = from + (to - from) * (1 - Math.pow(1 - p, 4));
          var peg = Math.floor(angle / step);
          if (peg !== last) { last = peg; kick = 0.35; G.ui.sound('tick'); }
          kick *= 0.82;
          if (p === 1) kick = 0;
          draw(p === 1 ? index : undefined);
        });
        ctx.defer(length + 60, function () {
          var v = segments[index];
          result.textContent = 'x' + v;
          result.className = 'big' + (v > 1 ? ' good' : v < 1 ? ' bad' : '');
          ctx.settle(stake, stake * v);
          busy = false; spin.disabled = false; ctx.lock(false);
        });
      });
      rebuild();
    }
  });
})();
