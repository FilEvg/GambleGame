(function () {
  // w — вес на барабане, pay — множитель общей ставки за 3, 4 и 5 в линии
  var symbols = [
    { art: 'cherry', name: 'Вишня', w: 20, pay: [1.2, 3.5, 12] },
    { art: 'lemon', name: 'Лимон', w: 19, pay: [1.2, 3.5, 12] },
    { art: 'grape', name: 'Виноград', w: 18, pay: [1.3, 4.5, 15] },
    { art: 'melon', name: 'Арбуз', w: 17, pay: [1.3, 4.5, 15] },
    { art: 'bell', name: 'Колокол', w: 13, pay: [2.2, 7, 30] },
    { art: 'star', name: 'Звезда', w: 11, pay: [2.8, 11, 45] },
    { art: 'gem', name: 'Алмаз', w: 8, pay: [5.5, 22, 110] },
    { art: 'seven', name: 'Семёрка', w: 6, pay: [8, 40, 250] },
    { art: 'wild', name: 'Wild', w: 3, pay: [10, 50, 500], wild: true },
    { art: 'scatter', name: 'Scatter', w: 4, pay: [0, 0, 0], scatter: true }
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

  function paytable() {
    return '<div class="slot-pays">' + symbols.map(function (s) {
      var text = s.scatter ? '3+ = 10 фриспинов' : s.pay.join(' / ');
      return '<span>' + G.art[s.art] + '<span><b>' + s.name + '</b><small>' + text + '</small></span></span>';
    }).join('') + '</div>';
  }

  G.games.register({
    id: 'slots',
    name: 'Slots (Слоты)',
    desc: '5 барабанов, 10 линий и фриспины',
    cat: 'table',
    color: '#d946ef',
    icon: '<rect x="2" y="4" width="17" height="16" rx="2"/><path d="M8 4v16M13 4v16M22 6v6"/>',
    rules: [
      '10 линий выплат, совпадения считаются слева направо от трёх символов.',
      'Wild заменяет любой символ, кроме Scatter.',
      'Три и более Scatter дают 10 фриспинов с выигрышами ×2.',
      'Максимальный выигрыш за спин вместе с бонусом — x5000.',
      'Выплаты за 3 / 4 / 5 символов в линии (× общей ставки):'
    ],
    get rulesExtra() { return paytable(); },
    mount: function (ctx) {
      var el = G.ui.el;
      var status = ctx.stage.appendChild(el('div', 'target-pill', '10 линий'));
      var machine = ctx.stage.appendChild(el('div', 'reels'));
      var reels = [], busy = false;
      for (var c = 0; c < 5; c++) reels.push(machine.appendChild(el('div', 'reel')));
      var counter = ctx.stage.appendChild(el('div', 'muted', 'Wild заменяет символы · 3 Scatter = бонус'));

      function cell(v, cls) { return '<div class="cell ' + (cls || '') + '">' + G.art[symbols[v].art] + '</div>'; }

      // Лента барабана: сверху итоговые символы, ниже — пробегающие
      function fill(c, column, previous, win) {
        var html = column.map(function (v, r) { return cell(v, win && win[c + ':' + r] ? 'win' : ''); }).join('');
        if (previous) {
          for (var i = 0; i < 9 + c * 4; i++) html += cell(pick());
          html += previous.map(function (v) { return cell(v); }).join('');
        }
        var count = previous ? 9 + c * 4 + 6 : 3;
        reels[c].innerHTML = '<div class="strip" style="height:' + count / 3 * 100 + '%">' + html + '</div>';
        return count;
      }

      var shown = spinGrid();
      shown.forEach(function (col, c) { fill(c, col); });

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
          rounds.push({ grid: grid, win: res.win, gain: gain, sum: sum, free: free, bonus: res.bonus });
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
          var round = rounds[index];
          var fast = index > 0;
          ctx.message(index ? 'Фриспин ' + index : 'Барабаны крутятся…');
          counter.textContent = '\u00a0';
          var length = 0;
          round.grid.forEach(function (col, c) {
            var count = fill(c, col, shown[c]);
            var strip = reels[c].firstChild;
            var duration = (fast ? 420 : 750) + c * (fast ? 100 : 220);
            length = Math.max(length, duration);
            if (strip.animate) {
              strip.animate(
                [{ transform: 'translateY(' + -(count - 3) / count * 100 + '%)' }, { transform: 'translateY(0)' }],
                { duration: duration, easing: 'cubic-bezier(.2,.75,.3,1.08)', fill: 'backwards' });
            }
            ctx.timeout(function () { G.ui.sound('tick'); }, duration - 60);
          });
          shown = round.grid;
          ctx.timeout(function () {
            round.grid.forEach(function (col, c) { fill(c, col, null, round.win); });
            status.textContent = round.free || index ? 'Фриспинов: ' + round.free + ' · накоплено x' + round.sum.toFixed(2) : '10 линий';
            if (round.gain) { counter.innerHTML = '<b class="gold-text">+' + G.ui.money(Math.round(stake * round.gain * 100) / 100) + '</b>'; G.ui.sound('coin'); }
            if (round.bonus) { G.ui.toast('Бонус: 10 фриспинов!', 'good'); G.ui.sound('big'); G.ui.confetti(50); }
            index++;
            if (index < rounds.length) ctx.timeout(run, round.bonus ? 1500 : 550);
            else finish();
          }, length + 60);
        })();
      });
    }
  });

  G.slotsMath = { spinGrid: spinGrid, evaluate: evaluate };
})();
