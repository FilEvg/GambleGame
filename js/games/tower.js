(function () {
  var levels = {
    easy: { tiles: 4, safe: 3, floors: 10, mult: function (n) { return 0.98 * Math.pow(4 / 3, n); } },
    mid: { tiles: 3, safe: 2, floors: 9, mult: function (n) { return 0.98 * Math.pow(1.5, n); } },
    hard: { tiles: 2, safe: 1, floors: 5, mult: function (n) { return 0.98 * Math.pow(2, n); } }
  };

  G.games.register({
    id: 'tower',
    name: 'Tower (Башня)',
    desc: 'Поднимайтесь по этажам, избегая ловушек',
    cat: 'risk',
    color: '#8b5cf6',
    icon: '<path d="M6 22V6l-1-4h3v2h3V2h2v2h3V2h3l-1 4v16zM6 10h12M6 16h12"/>',
    rules: [
      'Выберите сложность: лёгкая — 3 безопасные из 4, средняя — 2 из 3, сложная — 1 из 2.',
      'На каждом этаже выбирается одна плитка.',
      'После каждого безопасного этажа можно забрать выигрыш.',
      'Ловушка — потеря ставки.',
      'Максимум: x17.40, x37.67 и x31.36 соответственно. RTP 98%.'
    ],
    mount: function (ctx) {
      var el = G.ui.el, util = G.util;
      var tower = ctx.stage.appendChild(el('div', 'tower'));
      var level = ctx.choice('Сложность', [['easy', 'Лёгкая'], ['mid', 'Средняя'], ['hard', 'Сложная']], 'easy', function () { build(); update(); });
      var active = false, stake = 0, floor = 0, traps = [], rows = [], cfg;

      function mult(n) { return util.floor2(cfg.mult(n)); }

      function build() {
        cfg = levels[level.value];
        tower.innerHTML = '';
        rows = [];
        floor = 0;
        for (var f = 0; f < cfg.floors; f++) {
          var row = tower.appendChild(el('div', 'floor', '<small>x' + mult(f + 1).toFixed(2) + '</small>'));
          for (var i = 0; i < cfg.tiles; i++) {
            (function (f, i) {
              var t = row.appendChild(G.ui.button('', '', function () { pick(f, i); }));
              t.className = 'tile';
              t.disabled = true;
              t.setAttribute('aria-label', 'Этаж ' + (f + 1) + ', плитка ' + (i + 1));
            })(f, i);
          }
          rows.push(row);
        }
      }

      var start = ctx.button('Старт', 'gold', function () {
        stake = ctx.takeBet();
        if (stake === null) return;
        build();
        traps = [];
        for (var f = 0; f < cfg.floors; f++) {
          var cells = [];
          for (var i = 0; i < cfg.tiles; i++) cells.push(i >= cfg.safe);
          traps.push(util.shuffle(cells));
        }
        active = true;
        ctx.message('Выберите плитку на первом этаже');
        update();
      });
      var cash = ctx.button('Забрать', 'gold', function () { if (active && floor) finish(stake * mult(floor)); });

      function update() {
        start.disabled = active;
        cash.disabled = !active || !floor;
        cash.textContent = active && floor ? 'Забрать ' + G.ui.money(Math.round(stake * mult(floor) * 100) / 100) : 'Забрать';
        ctx.lock(active);
        rows.forEach(function (row, f) {
          var current = active && f === floor;
          row.classList.toggle('current', current);
          row.classList.toggle('passed', f < floor);
          row.querySelectorAll('.tile').forEach(function (t) { t.disabled = !current; });
          // На низких экранах текущий этаж всегда в зоне видимости
          if (current && row.scrollIntoView) row.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        });
      }

      function pick(f, i) {
        if (!active || f !== floor) return;
        var t = rows[f].querySelectorAll('.tile')[i];
        if (traps[f][i]) {
          t.classList.add('boom');
          ctx.stage.classList.add('shake');
          ctx.timeout(function () { ctx.stage.classList.remove('shake'); }, 500);
          finish(0);
          return;
        }
        t.classList.add('safe', 'reveal');
        t.innerHTML = G.art.star;
        floor++;
        G.ui.sound('coin');
        if (floor === cfg.floors) finish(stake * mult(floor));
        else { ctx.message('Пройдено этажей: ' + floor + ' · x' + mult(floor).toFixed(2), 'good'); update(); }
      }

      function finish(payout) {
        active = false;
        rows.forEach(function (row, f) {
          row.querySelectorAll('.tile').forEach(function (t, i) {
            if (traps[f][i]) { t.classList.add('mine'); t.innerHTML = G.art.skull; }
          });
        });
        update();
        ctx.settle(stake, payout);
      }

      ctx.onLeave(function () { if (active) finish(floor ? stake * mult(floor) : stake); });
      build();
      update();
    }
  });
})();
