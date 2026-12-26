(function () {
  var reds = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36];
  // Порядок кармашков на настоящем колесе
  var order = {
    eu: [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26],
    us: [0, 28, 9, 26, 30, 11, 7, 20, 32, 17, 5, 22, 34, 15, 3, 24, 36, 13, 1, '00', 27, 10, 25, 29, 12, 8, 19, 31, 18, 6, 21, 33, 16, 4, 23, 35, 14, 2]
  };
  var fills = { red: '#c0262d', black: '#111316', green: '#15803d' };
  function color(n) { return n === 0 || n === '00' ? 'green' : reds.indexOf(n) >= 0 ? 'red' : 'black'; }
  function inside(n) { return typeof n === 'number' && n > 0; }

  var outside = [
    ['d1', '1-я дюжина', 3, function (n) { return n <= 12; }],
    ['d2', '2-я дюжина', 3, function (n) { return n > 12 && n <= 24; }],
    ['d3', '3-я дюжина', 3, function (n) { return n > 24; }],
    ['c1', '1-я колонка', 3, function (n) { return n % 3 === 1; }],
    ['c2', '2-я колонка', 3, function (n) { return n % 3 === 2; }],
    ['c3', '3-я колонка', 3, function (n) { return n % 3 === 0; }],
    ['low', '1–18', 2, function (n) { return n <= 18; }],
    ['even', 'Чёт', 2, function (n) { return n % 2 === 0; }],
    ['red', 'Красное', 2, function (n) { return color(n) === 'red'; }],
    ['black', 'Чёрное', 2, function (n) { return color(n) === 'black'; }],
    ['odd', 'Нечет', 2, function (n) { return n % 2 === 1; }],
    ['high', '19–36', 2, function (n) { return n >= 19; }]
  ];

  G.games.register({
    id: 'roulette',
    name: 'Classic Roulette (Рулетка)',
    desc: 'Европейская и американская рулетка',
    cat: 'table',
    color: '#ef4444',
    icon: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="5"/><path d="M12 2v5m0 10v5M2 12h5m10 0h5"/><circle cx="17" cy="7" r="1.5"/>',
    rules: [
      'Поле «Ставка» задаёт номинал фишки. Нажимайте на поля стола — ставок может быть несколько.',
      'Число — x36, дюжина и колонка — x3, цвет, чётность и половина — x2.',
      '0 и 00 не входят в ставки на цвет, чётность и диапазоны.',
      '«Повторить» возвращает на стол ставки прошлого раунда.',
      'Европейская версия: RTP 97.3%. Американская: RTP 94.74%.'
    ],
    mount: function (ctx) {
      var el = G.ui.el;
      var top = ctx.stage.appendChild(el('div', 'wheel-box'));
      var canvas = top.appendChild(el('canvas', 'round-canvas'));
      canvas.width = canvas.height = 520;
      var g = canvas.getContext('2d');
      var ball = top.appendChild(el('div', 'ball-result', '?'));
      var totalInfo = ctx.stage.appendChild(el('div', 'muted'));
      var numbers = ctx.stage.appendChild(el('div', 'pockets'));
      var sides = ctx.stage.appendChild(el('div', 'outside'));
      var version = ctx.choice('Версия', [['eu', 'Европейская'], ['us', 'Американская']], 'eu', function () { bets = {}; last = null; rotation = 0; build(); });
      var bets = {}, tiles = {}, busy = false, last = null, rotation = 0, ballAngle = null, ballRadius = 205;

      function draw() {
        var list = order[version.value], step = Math.PI * 2 / list.length;
        g.clearRect(0, 0, 520, 520);
        g.fillStyle = '#4a2c12';
        g.beginPath(); g.arc(260, 260, 256, 0, 7); g.fill();
        g.strokeStyle = '#d4af37';
        g.lineWidth = 4;
        g.stroke();
        list.forEach(function (n, i) {
          var a = rotation + i * step - Math.PI / 2 - step / 2;
          g.beginPath();
          g.moveTo(260, 260);
          g.arc(260, 260, 224, a, a + step);
          g.fillStyle = fills[color(n)];
          g.fill();
          g.lineWidth = 1;
          g.stroke();
          g.save();
          g.translate(260, 260);
          g.rotate(a + step / 2 + Math.PI / 2);
          g.fillStyle = '#fff';
          g.font = 'bold 17px system-ui';
          g.textAlign = 'center';
          g.fillText(String(n), 0, -198);
          g.restore();
        });
        g.fillStyle = '#2a180a';
        g.beginPath(); g.arc(260, 260, 154, 0, 7); g.fill(); g.stroke();
        g.strokeStyle = '#d4af37';
        g.lineWidth = 7;
        for (var k = 0; k < 4; k++) {
          var b = rotation + k * Math.PI / 2;
          g.beginPath(); g.moveTo(260, 260); g.lineTo(260 + Math.cos(b) * 96, 260 + Math.sin(b) * 96); g.stroke();
        }
        g.fillStyle = '#d4af37';
        g.beginPath(); g.arc(260, 260, 30, 0, 7); g.fill();
        if (ballAngle !== null) {
          g.fillStyle = '#fff';
          g.shadowColor = '#000';
          g.shadowBlur = 8;
          g.beginPath();
          g.arc(260 + Math.cos(ballAngle) * ballRadius, 260 + Math.sin(ballAngle) * ballRadius, 11, 0, 7);
          g.fill();
          g.shadowBlur = 0;
        }
      }

      function add(parent, key, label, cls) {
        var t = parent.appendChild(G.ui.button(label, '', function () { place(key); }));
        t.className = 'tile ' + cls;
        tiles[key] = t;
      }

      function build() {
        numbers.innerHTML = '';
        sides.innerHTML = '';
        tiles = {};
        var half = version.value === 'us' ? ' half' : '';
        add(numbers, 'n0', '0', 'green zero' + half);
        if (version.value === 'us') add(numbers, 'n00', '00', 'green zero half');
        for (var n = 1; n <= 36; n++) add(numbers, 'n' + n, String(n), color(n));
        outside.forEach(function (o) { add(sides, o[0], o[1], o[0] === 'red' || o[0] === 'black' ? o[0] : ''); });
        ballAngle = null;
        ball.textContent = '?';
        ball.style.background = '';
        draw();
        render();
      }

      function sumOf(map) {
        return Math.round(Object.keys(map).reduce(function (a, k) { return a + map[k]; }, 0) * 100) / 100;
      }

      function render() {
        Object.keys(tiles).forEach(function (k) {
          var t = tiles[k], mark = t.querySelector('em');
          if (mark) mark.remove();
          t.classList.toggle('chosen', !!bets[k]);
          if (bets[k]) t.appendChild(el('em', '', String(bets[k])));
        });
        totalInfo.textContent = 'На столе: ' + G.ui.money(sumOf(bets));
        repeat.disabled = busy || !last;
        clear.disabled = busy || !sumOf(bets);
      }

      function place(key) {
        if (busy) return;
        var chip = ctx.getBet();
        if (!(chip >= 1)) { G.ui.toast('Минимальная ставка — 1$'); return; }
        if (sumOf(bets) + chip > G.state.data.balance) { G.ui.toast('Недостаточно средств', 'bad'); return; }
        bets[key] = Math.round(((bets[key] || 0) + chip) * 100) / 100;
        G.ui.sound('coin');
        Object.keys(tiles).forEach(function (k) { tiles[k].classList.remove('won'); });
        render();
      }

      var spin = ctx.button('Крутить', 'gold', function () {
        if (busy) return;
        var sum = sumOf(bets);
        if (!sum) { G.ui.toast('Сделайте ставку на столе'); return; }
        if (!G.state.spend(sum)) { G.ui.toast('Недостаточно средств', 'bad'); return; }
        busy = true; spin.disabled = true; ctx.lock(true);
        render();
        var list = order[version.value];
        var index = G.util.int(list.length);
        var result = list[index];
        var payout = 0;
        if (bets['n' + result]) payout += bets['n' + result] * 36;
        if (inside(result)) outside.forEach(function (o) { if (bets[o[0]] && o[3](result)) payout += bets[o[0]] * o[2]; });
        Object.keys(tiles).forEach(function (k) { tiles[k].classList.remove('won'); });
        ball.textContent = '…';
        ball.style.background = '';
        ctx.message('Шарик катится…');
        if (top.scrollIntoView) top.scrollIntoView({ block: 'nearest', behavior: 'smooth' });

        var step = Math.PI * 2 / list.length, length = 4000;
        var from = rotation % (Math.PI * 2), to = from + Math.PI * 4 + G.util.random() * Math.PI * 2;
        var end = to + index * step - Math.PI / 2;
        var turn = -1;
        ctx.tween(length, function (p) {
          var e = G.util.easeOut(p);
          rotation = from + (to - from) * e;
          // Шарик крутится навстречу колесу и опускается в кармашек
          ballAngle = end + rotation - to + Math.PI * 2 * 7 * (1 - e);
          var drop = Math.max(0, (p - 0.6) / 0.4);
          ballRadius = 240 - 68 * drop + Math.abs(Math.sin(drop * Math.PI * 4)) * 16 * (1 - drop);
          var t = Math.floor(ballAngle / (step * 3));
          if (t !== turn) { turn = t; G.ui.sound('tick'); }
          draw();
        });

        ctx.defer(length + 80, function () {
          ball.textContent = result;
          ball.style.background = fills[color(result)];
          if (tiles['n' + result]) tiles['n' + result].classList.add('won');
          if (inside(result)) outside.forEach(function (o) { if (o[3](result)) tiles[o[0]].classList.add('won'); });
          last = bets;
          bets = {};
          busy = false; spin.disabled = false; ctx.lock(false);
          render();
          ctx.settle(sum, payout, 'Выпало ' + result);
        });
      });
      var repeat = ctx.button('Повторить', '', function () {
        if (busy || !last) return;
        if (sumOf(last) > G.state.data.balance) { G.ui.toast('Недостаточно средств', 'bad'); return; }
        bets = Object.assign({}, last);
        G.ui.sound('coin');
        render();
      });
      var clear = ctx.button('Снять ставки', '', function () { if (!busy) { bets = {}; render(); } });
      build();
    }
  });
})();
