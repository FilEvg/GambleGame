(function () {
  // w — вес на барабане, pay — множитель общей ставки за 3, 4 и 5 в линии
  var symbols = [
    { s: '🍒', w: 20, pay: [1.2, 3.5, 12] },
    { s: '🍋', w: 19, pay: [1.2, 3.5, 12] },
    { s: '🍇', w: 18, pay: [1.3, 4.5, 15] },
    { s: '🍉', w: 17, pay: [1.3, 4.5, 15] },
    { s: '🔔', w: 13, pay: [2.2, 7, 30] },
    { s: '⭐', w: 11, pay: [2.8, 11, 45] },
    { s: '💎', w: 8, pay: [5.5, 22, 110] },
    { s: '7️⃣', w: 6, pay: [8, 40, 250] },
    { s: 'W', w: 3, pay: [10, 50, 500], wild: true },
    { s: 'S', w: 4, pay: [0, 0, 0], scatter: true }
  ];
  var total = symbols.reduce(function (a, s) { return a + s.w; }, 0);
  var lines = [
    [1, 1, 1, 1, 1], [0, 0, 0, 0, 0], [2, 2, 2, 2, 2], [0, 1, 2, 1, 0], [2, 1, 0, 1, 2],
    [0, 0, 1, 2, 2], [2, 2, 1, 0, 0], [1, 0, 0, 0, 1], [1, 2, 2, 2, 1], [0, 1, 1, 1, 0]
  ];
  var CAP = 5000;
  var wildSymbol = symbols.filter(function (s) { return s.wild; })[0];

  function pick() {
    var r = G.util.random() * total;
    for (var i = 0; i < symbols.length; i++) { r -= symbols[i].w; if (r < 0) return i; }
    return 0;
  }

  // grid[барабан][ряд]
  function spinGrid() {
    var grid = [];
    for (var c = 0; c < 5; c++) grid.push([pick(), pick(), pick()]);
    return grid;
  }

  function evaluate(grid) {
    var mult = 0, win = {}, scatters = [];
    lines.forEach(function (line) {
      var base = null, len = 0;
      for (var c = 0; c < 5; c++) {
        var sym = symbols[grid[c][line[c]]];
        if (sym.scatter) break;
        if (!sym.wild) {
          if (base && base !== sym) break;
          base = sym;
        }
        len++;
      }
      var pay = base || wildSymbol;
      if (len >= 3) {
        mult += pay.pay[len - 3];
        for (var k = 0; k < len; k++) win[k + ':' + line[k]] = true;
      }
    });
    grid.forEach(function (col, c) {
      col.forEach(function (v, r) { if (symbols[v].scatter) scatters.push(c + ':' + r); });
    });
    var bonus = scatters.length >= 3;
    if (bonus) scatters.forEach(function (k) { win[k] = true; });
    return { mult: mult, win: win, bonus: bonus };
  }

  G.games.register({
    id: 'slots',
    name: 'Slots (Слоты)',
    desc: '5 барабанов, 10 линий и фриспины',
    icon: '<rect x="2" y="4" width="17" height="16" rx="2"/><path d="M8 4v16M13 4v16M22 6v6"/>',
    rules: [
      '10 линий выплат, совпадения считаются слева направо от трёх символов.',
      'W (Wild) заменяет любой символ, кроме S.',
      'Три и более S (Scatter) дают 10 фриспинов с выигрышами ×2.',
      'Выплаты за 3/4/5 (× ставки): ' + symbols.filter(function (s) { return !s.scatter; }).map(function (s) { return s.s + ' ' + s.pay.join('/'); }).join(', ') + '.',
      'Максимальный выигрыш за бонус — x5000.'
    ],
    mount: function (ctx) {
      var el = G.ui.el;
      var status = ctx.stage.appendChild(el('div', 'muted', '10 линий'));
      var reels = ctx.stage.appendChild(el('div', 'reels'));
      var cells = [];
      for (var r = 0; r < 3; r++) for (var c = 0; c < 5; c++) cells.push(reels.appendChild(el('div', 'cell')));
      var busy = false;

      function show(grid, win, stopped) {
        cells.forEach(function (cell, i) {
          var c = i % 5, r = Math.floor(i / 5);
          var spinning = c >= stopped;
          var v = spinning ? pick() : grid[c][r];
          cell.textContent = symbols[v].s;
          cell.className = 'cell' + (spinning ? ' spinning' : win && win[c + ':' + r] ? ' win' : '');
        });
      }

      var spin = ctx.button('Спин', 'gold', function () {
        if (busy) return;
        var stake = ctx.takeBet();
        if (stake === null) return;
        busy = true; spin.disabled = true; ctx.lock(true);

        // Весь раунд вместе с фриспинами рассчитывается заранее
        var rounds = [], sum = 0, free = 0, played = 0;
        do {
          var isFree = played > 0;
          if (isFree) free--;
          var grid = spinGrid(), res = evaluate(grid);
          var gain = res.mult * (isFree ? 2 : 1);
          sum += gain;
          if (res.bonus) free = Math.min(50, free + 10);
          rounds.push({ grid: grid, win: res.win, sum: sum, free: free, bonus: res.bonus });
          played++;
        } while (free > 0 && played < 200);
        var finalMult = Math.min(CAP, sum);

        var settled = false;
        function finish() {
          if (settled) return;
          settled = true;
          ctx.settle(stake, stake * finalMult);
          busy = false; spin.disabled = false; ctx.lock(false);
        }
        ctx.onLeave(finish);

        var index = 0;
        (function run() {
          var round = rounds[index], frame = 0;
          ctx.message(index ? 'Фриспин ' + index : 'Барабаны крутятся…');
          var id = ctx.interval(function () {
            frame++;
            var stopped = Math.max(0, Math.floor((frame - 4) / 3));
            show(round.grid, round.win, stopped);
            if (stopped < 5) return;
            clearInterval(id);
            status.textContent = round.free || index ? 'Фриспинов осталось: ' + round.free + ' · Накоплено x' + round.sum.toFixed(2) : '10 линий';
            if (round.bonus) { G.ui.toast('Бонус: 10 фриспинов!', 'good'); G.ui.sound('win'); }
            index++;
            if (index < rounds.length) ctx.timeout(run, round.bonus ? 1500 : 600);
            else finish();
          }, 70);
        })();
      });
      show(spinGrid(), null, 5);
    }
  });

  G.slotsMath = { spinGrid: spinGrid, evaluate: evaluate };
})();
