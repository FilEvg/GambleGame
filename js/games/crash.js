(function () {
  var history = [];
  var RATE = 0.12, CAP = 100;

  G.games.register({
    id: 'crash',
    name: 'Crash (Ракета)',
    desc: 'Заберите выигрыш до падения ракеты',
    icon: '<path d="M12 3c4 2 6 6 5 11l-5 3-5-3C6 9 8 5 12 3zM7 14l-3 5 5-2m8-3 3 5-5-2M12 17v4"/><circle cx="12" cy="10" r="1.5"/>',
    rules: [
      'Ставка делается до старта и может быть отменена во время отсчёта.',
      'Множитель растёт от x1.00 до случайной точки падения, максимум x100.',
      'Нажмите «Забрать» до падения, иначе ставка сгорает.',
      'Авто-вывод срабатывает на заданном множителе.',
      'RTP 97%.'
    ],
    mount: function (ctx) {
      var el = G.ui.el;
      var hist = ctx.stage.appendChild(el('div', 'history'));
      var display = ctx.stage.appendChild(el('div', 'big', 'x1.00'));
      var canvas = ctx.stage.appendChild(el('canvas'));
      canvas.width = 640; canvas.height = 260;
      var g = canvas.getContext('2d');
      var auto = ctx.field('Авто-вывод, x (0 — выкл)', 0, { min: 0, max: CAP, step: 0.1 });
      var phase = 'idle', stake = 0, point = 1, current = 1, target = 0, count = 0;

      var start = ctx.button('Старт', 'gold', begin);
      var cancel = ctx.button('Отменить', '', function () {
        if (phase !== 'countdown') return;
        clearInterval(timerId);
        G.state.add(stake);
        phase = 'idle';
        ctx.message('Ставка отменена');
        controls();
      });
      var cash = ctx.button('Забрать', 'gold', function () { if (phase === 'flying') cashout(current); });

      function controls() {
        start.disabled = phase !== 'idle';
        cancel.disabled = phase !== 'countdown';
        cash.disabled = phase !== 'flying';
        ctx.lock(phase !== 'idle');
      }

      function renderHistory() {
        hist.innerHTML = history.map(function (v) {
          return '<span class="' + (v >= 2 ? 'hi' : '') + '">x' + v.toFixed(2) + '</span>';
        }).join('');
      }

      function draw(m, crashed) {
        g.clearRect(0, 0, 640, 260);
        g.strokeStyle = '#333';
        g.lineWidth = 1;
        for (var y = 60; y < 260; y += 50) { g.beginPath(); g.moveTo(0, y); g.lineTo(640, y); g.stroke(); }
        var t = Math.log(m) / RATE, span = Math.max(8, t), top = Math.max(2, m);
        var px = 10, py = 240;
        g.beginPath();
        g.moveTo(px, py);
        for (var i = 0; i <= 60; i++) {
          var s = t * i / 60;
          px = 10 + 590 * s / span;
          py = 240 - 210 * (Math.exp(RATE * s) - 1) / (top - 1);
          g.lineTo(px, py);
        }
        g.strokeStyle = crashed ? '#f0736a' : '#D4AF37';
        g.lineWidth = 4;
        g.stroke();
        g.font = '30px system-ui';
        g.fillText(crashed ? '💥' : '🚀', px - 8, py + 6);
      }

      function begin() {
        stake = ctx.takeBet();
        if (stake === null) return;
        target = +auto.value >= 1.01 ? Math.min(CAP, +auto.value) : 0;
        phase = 'countdown';
        count = 3;
        display.className = 'big';
        display.textContent = 'x1.00';
        draw(1);
        controls();
        tick();
      }

      function tick() {
        ctx.message('Старт через ' + count + '…');
        timerId = ctx.interval(function () {
          count--;
          if (count > 0) { ctx.message('Старт через ' + count + '…'); return; }
          clearInterval(timerId);
          fly();
        }, 1000);
      }
      var timerId;

      function cashout(m) {
        phase = 'after';
        ctx.settle(stake, stake * m);
        controls();
      }

      function fly() {
        phase = 'flying';
        point = Math.max(1, Math.min(CAP, G.util.floor2(0.97 / (1 - G.util.random()))));
        current = 1;
        ctx.message('Полёт!');
        controls();
        var last = Date.now(), elapsed = 0;
        var id = ctx.interval(function () {
          var now = Date.now();
          elapsed += (now - last) / 1000 * (phase === 'after' ? 6 : 1);
          last = now;
          current = Math.min(point, G.util.floor2(Math.exp(RATE * elapsed)));
          if (phase === 'flying' && target && current >= target) cashout(target);
          display.textContent = 'x' + current.toFixed(2);
          draw(Math.max(1.0001, current));
          if (current >= point) {
            clearInterval(id);
            if (phase === 'flying') {
              if (point >= CAP) cashout(CAP);
              else ctx.settle(stake, 0);
            }
            display.className = 'big bad';
            draw(Math.max(1.0001, point), true);
            history.unshift(point);
            history.length = Math.min(history.length, 12);
            renderHistory();
            phase = 'idle';
            controls();
          }
        }, 40);
      }

      ctx.onLeave(function () {
        clearInterval(timerId);
        if (phase === 'countdown') G.state.add(stake);
        if (phase === 'flying') {
          // Выход из игры во время полёта: вывод по текущему множителю
          ctx.settle(stake, stake * current);
        }
        phase = 'idle';
      });

      renderHistory();
      draw(1.0001);
      controls();
    }
  });
})();
