(function () {
  var reds = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36];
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
    icon: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="5"/><path d="M12 2v5m0 10v5M2 12h5m10 0h5"/><circle cx="17" cy="7" r="1.5"/>',
    rules: [
      'Укажите сумму фишки и нажимайте на поля стола. Ставок может быть несколько.',
      'Число — x36, дюжина и колонка — x3, цвет, чётность и половина — x2.',
      '0 и 00 не входят в ставки на цвет, чётность и диапазоны.',
      'Европейская версия: RTP 97.3%. Американская: RTP 94.74%.'
    ],
    mount: function (ctx) {
      var el = G.ui.el;
      var ball = ctx.stage.appendChild(el('div', 'ball-result', '?'));
      var totalInfo = ctx.stage.appendChild(el('div', 'muted'));
      var numbers = ctx.stage.appendChild(el('div', 'pockets'));
      var sides = ctx.stage.appendChild(el('div', 'outside'));
      var version = ctx.choice('Версия', [['eu', 'Европейская'], ['us', 'Американская']], 'eu', function () { bets = {}; build(); });
      var bets = {}, tiles = {}, busy = false;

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
        render();
      }

      function staked() {
        return Math.round(Object.keys(bets).reduce(function (a, k) { return a + bets[k]; }, 0) * 100) / 100;
      }

      function render() {
        Object.keys(tiles).forEach(function (k) {
          var t = tiles[k], mark = t.querySelector('em');
          if (mark) mark.remove();
          t.classList.toggle('chosen', !!bets[k]);
          if (bets[k]) t.appendChild(el('em', '', String(bets[k])));
        });
        totalInfo.textContent = 'На столе: ' + G.ui.money(staked());
      }

      function place(key) {
        if (busy) return;
        var chip = ctx.getBet();
        if (!(chip >= 1)) { G.ui.toast('Минимальная ставка — 1$'); return; }
        if (staked() + chip > G.state.data.balance) { G.ui.toast('Недостаточно средств', 'bad'); return; }
        bets[key] = Math.round(((bets[key] || 0) + chip) * 100) / 100;
        G.ui.sound('click');
        render();
      }

      var spin = ctx.button('Крутить', 'gold', function () {
        if (busy) return;
        var sum = staked();
        if (!sum) { G.ui.toast('Сделайте ставку на столе'); return; }
        if (!G.state.spend(sum)) { G.ui.toast('Недостаточно средств', 'bad'); return; }
        busy = true; spin.disabled = clear.disabled = true; ctx.lock(true);
        var pockets = [0];
        for (var n = 1; n <= 36; n++) pockets.push(n);
        if (version.value === 'us') pockets.push('00');
        var result = pockets[G.util.int(pockets.length)];
        var payout = 0;
        if (bets['n' + result]) payout += bets['n' + result] * 36;
        if (inside(result)) outside.forEach(function (o) { if (bets[o[0]] && o[3](result)) payout += bets[o[0]] * o[2]; });
        ctx.message('Шарик катится…');
        var id = ctx.interval(function () {
          var v = pockets[G.util.int(pockets.length)];
          ball.textContent = v;
          ball.style.background = { red: '#a32a2a', black: '#111', green: '#14794a' }[color(v)];
        }, 90);
        ctx.defer(2200, function () {
          clearInterval(id);
          ball.textContent = result;
          ball.style.background = { red: '#a32a2a', black: '#111', green: '#14794a' }[color(result)];
          ctx.settle(sum, payout, 'Выпало ' + result);
          busy = false; spin.disabled = clear.disabled = false; ctx.lock(false);
        });
      });
      var clear = ctx.button('Снять ставки', '', function () { if (!busy) { bets = {}; render(); } });
      build();
    }
  });
})();
