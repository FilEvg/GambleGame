(function () {
  var history = [];
  var RATE = 0.12, CAP = 100;

  G.games.register({
    id: 'crash',
    name: 'Crash (Ракета)',
    desc: 'Заберите выигрыш до падения ракеты',
    cat: 'risk',
    color: '#f97316',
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
      var sky = ctx.stage.appendChild(el('div', 'sky'));
      var canvas = sky.appendChild(el('canvas'));
      var display = sky.appendChild(el('div', 'big overlay', 'x1.00'));
      canvas.width = 640; canvas.height = 340;
      var g = canvas.getContext('2d');
      var auto = ctx.field('Авто-вывод, x (0 — выкл)', 0, { min: 0, max: CAP, step: 0.1 });
      var phase = 'idle', stake = 0, point = 1, current = 1, target = 0, count = 0, timerId, scroll = 0, cashedAt = 0;
      var stars = [];
      for (var i = 0; i < 70; i++) stars.push({ x: Math.random() * 640, y: Math.random() * 340, r: Math.random() * 1.6 + 0.4 });

      var start = ctx.button('Старт', 'gold', begin);
      var cancel = ctx.button('Отменить', '', function () {
        if (phase !== 'countdown') return;
        clearInterval(timerId);
        G.state.add(stake);
        phase = 'idle';
        display.textContent = 'x1.00';
        ctx.message('Ставка отменена');
        controls();
      });
      var cash = ctx.button('Забрать', 'gold', function () { if (phase === 'flying') cashout(current); });

      function controls() {
        start.disabled = phase !== 'idle';
        cancel.disabled = phase !== 'countdown';
        cash.disabled = phase !== 'flying';
        if (phase !== 'flying') cash.textContent = 'Забрать';
        ctx.lock(phase !== 'idle');
      }

      function renderHistory() {
        hist.innerHTML = history.map(function (v) {
          return '<span class="' + (v >= 2 ? 'hi' : 'lo') + '">x' + v.toFixed(2) + '</span>';
        }).join('');
      }

      function rocket(x, y, angle) {
        g.save();
        g.translate(x, y);
        g.rotate(angle);
        var flame = 16 + Math.random() * 10;
        g.fillStyle = '#ffb02e';
        g.beginPath(); g.moveTo(-14, -6); g.lineTo(-14 - flame, 0); g.lineTo(-14, 6); g.fill();
        g.fillStyle = '#e5484d';
        g.beginPath(); g.moveTo(-14, -16); g.lineTo(-2, -7); g.lineTo(-14, 0); g.lineTo(-2, 7); g.lineTo(-14, 16); g.lineTo(-18, 0); g.fill();
        g.fillStyle = '#f4f4f5';
        g.beginPath(); g.ellipse(2, 0, 19, 9, 0, 0, 7); g.fill();
        g.fillStyle = '#38bdf8';
        g.beginPath(); g.arc(8, 0, 4, 0, 7); g.fill();
        g.restore();
      }

      function draw(m, crashed, boom) {
        g.clearRect(0, 0, 640, 340);
        g.fillStyle = '#fff';
        stars.forEach(function (st) {
          g.globalAlpha = 0.25 + st.r / 3;
          g.fillRect((st.x - scroll * st.r + 64000) % 640, (st.y + scroll * st.r * 0.6) % 340, st.r, st.r);
        });
        g.globalAlpha = 1;
        var t = Math.log(m) / RATE, span = Math.max(8, t), top = Math.max(2, m);
        var px = 16, py = 318, lx = px, ly = py;
        g.beginPath();
        g.moveTo(px, py);
        for (var i = 1; i <= 60; i++) {
          var s = t * i / 60;
          lx = px; ly = py;
          px = 16 + 560 * s / span;
          py = 318 - 250 * (Math.exp(RATE * s) - 1) / (top - 1);
          g.lineTo(px, py);
        }
        var color = crashed ? '#f87171' : phase === 'after' ? '#4ade80' : '#fbbf24';
        g.strokeStyle = color;
        g.lineWidth = 5;
        g.lineCap = 'round';
        g.stroke();
        g.lineTo(px, 318);
        g.lineTo(16, 318);
        var grad = g.createLinearGradient(0, 60, 0, 318);
        grad.addColorStop(0, color + '66');
        grad.addColorStop(1, color + '00');
        g.fillStyle = grad;
        g.fill();
        var angle = t > 0.3 ? Math.atan2(py - ly, px - lx) : -0.35;
        if (!crashed) rocket(px, py, angle);
        else {
          var r = 18 + (boom || 0) * 52;
          g.globalAlpha = 1 - (boom || 0) * 0.55;
          ['#f87171', '#fb923c', '#fde047'].forEach(function (c, k) {
            g.fillStyle = c;
            g.beginPath();
            for (var j = 0; j < 20; j++) {
              var a = j * Math.PI / 10, d = (j % 2 ? 0.55 : 1) * r * (1 - k * 0.28);
              g.lineTo(px + Math.cos(a) * d, py + Math.sin(a) * d);
            }
            g.fill();
          });
          g.globalAlpha = 1;
        }
      }

      function begin() {
        stake = ctx.takeBet();
        if (stake === null) return;
        target = +auto.value >= 1.01 ? Math.min(CAP, +auto.value) : 0;
        phase = 'countdown';
        count = 3;
        cashedAt = 0;
        display.className = 'big overlay';
        draw(1.0001);
        controls();
        ctx.message('Приготовьтесь…');
        display.textContent = count;
        G.ui.sound('tick');
        timerId = ctx.interval(function () {
          count--;
          if (count > 0) { display.textContent = count; G.ui.sound('tick'); return; }
          clearInterval(timerId);
          fly();
        }, 800);
      }

      function cashout(m) {
        phase = 'after';
        cashedAt = m;
        ctx.settle(stake, stake * m, 'Забрано на x' + m.toFixed(2));
        controls();
      }

      function fly() {
        phase = 'flying';
        point = Math.max(1, Math.min(CAP, G.util.floor2(0.97 / (1 - G.util.random()))));
        current = 1;
        display.textContent = 'x1.00';
        ctx.message('Полёт!');
        controls();
        var last = Date.now(), elapsed = 0;
        var id = ctx.interval(function () {
          var now = Date.now();
          var dt = (now - last) / 1000;
          elapsed += dt * (phase === 'after' ? 6 : 1);
          scroll += dt * (30 + current * 8);
          last = now;
          current = Math.min(point, G.util.floor2(Math.exp(RATE * elapsed)));
          if (phase === 'flying' && target && current >= target) cashout(target);
          display.textContent = 'x' + current.toFixed(2);
          if (phase === 'flying') cash.textContent = 'Забрать ' + G.ui.money(Math.round(stake * current * 100) / 100);
          else display.classList.add('good');
          draw(Math.max(1.0001, current));
          if (current >= point) {
            clearInterval(id);
            if (phase === 'flying') {
              if (point >= CAP) cashout(CAP);
              else ctx.settle(stake, 0);
            }
            display.className = 'big overlay bad';
            if (cashedAt) ctx.message('Забрано на x' + cashedAt.toFixed(2) + ' · Падение на x' + point.toFixed(2), 'good');
            ctx.tween(450, function (p) { if (phase === 'idle') draw(Math.max(1.0001, point), true, p); });
            history.unshift(point);
            history.length = Math.min(history.length, 10);
            renderHistory();
            phase = 'idle';
            controls();
          }
        }, 30);
      }

      ctx.onLeave(function () {
        clearInterval(timerId);
        if (phase === 'countdown') G.state.add(stake);
        // Выход из игры во время полёта: вывод по текущему множителю
        if (phase === 'flying') ctx.settle(stake, stake * current);
        phase = 'idle';
      });

      renderHistory();
      draw(1.0001);
      controls();
    }
  });
})();
