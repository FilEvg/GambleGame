(function () {
  // Таблица выплат: выбрано чисел → { совпадений: множитель }, RTP около 95%
  var pays = {
    1: { 1: 3.8 },
    2: { 1: 1, 2: 9.3 },
    3: { 2: 2.3, 3: 46 },
    4: { 2: 1.3, 3: 6.5, 4: 129 },
    5: { 3: 2.8, 4: 28, 5: 569 },
    6: { 3: 1.4, 4: 8.3, 5: 110, 6: 1500 },
    7: { 3: 1.8, 4: 3.5, 5: 26, 6: 264, 7: 1500 },
    8: { 4: 3.7, 5: 15, 6: 110, 7: 732, 8: 1500 },
    9: { 4: 2, 5: 7.9, 6: 50, 7: 238, 8: 1191, 9: 1500 },
    10: { 0: 4.1, 5: 4.1, 6: 24, 7: 122, 8: 508, 9: 1500, 10: 1500 }
  };

  G.games.register({
    id: 'keno',
    name: 'Keno (Кено)',
    desc: 'Лотерея: 20 чисел из 80',
    icon: '<circle cx="7" cy="7" r="4"/><circle cx="17" cy="7" r="4"/><circle cx="7" cy="17" r="4"/><circle cx="17" cy="17" r="4"/>',
    rules: [
      'Выберите от 1 до 10 чисел и ставку.',
      'Игра вытягивает 20 чисел из 80.',
      'Выплата зависит от числа выбранных чисел и совпадений.',
      'Можно сыграть один раз или серию из 10 розыгрышей с теми же числами.',
      'RTP около 95%.'
    ],
    mount: function (ctx) {
      var el = G.ui.el;
      var info = ctx.stage.appendChild(el('div', 'muted'));
      var grid = ctx.stage.appendChild(el('div', 'keno'));
      var table = ctx.stage.appendChild(el('div', 'paytable'));
      var picked = [], tiles = [], series = 0;

      for (var n = 1; n <= 80; n++) {
        (function (n) {
          var t = grid.appendChild(G.ui.button(String(n), '', function () { toggle(n); }));
          t.className = 'tile';
          tiles.push(t);
        })(n);
      }

      function toggle(n) {
        if (series) return;
        var at = picked.indexOf(n);
        if (at >= 0) picked.splice(at, 1);
        else if (picked.length < 10) picked.push(n);
        else { G.ui.toast('Не больше 10 чисел'); return; }
        update();
      }

      function update() {
        tiles.forEach(function (t, i) { t.className = 'tile' + (picked.indexOf(i + 1) >= 0 ? ' picked' : ''); });
        info.textContent = 'Выбрано: ' + picked.length + ' из 10';
        var row = pays[picked.length];
        table.innerHTML = row ? Object.keys(row).map(function (h) { return '<span>' + h + ' совп. — x' + row[h] + '</span>'; }).join('') : '';
      }

      function draw() {
        if (!picked.length) { G.ui.toast('Выберите хотя бы одно число'); return false; }
        var stake = ctx.takeBet();
        if (stake === null) return false;
        var pool = [];
        for (var i = 1; i <= 80; i++) pool.push(i);
        var drawn = G.util.shuffle(pool).slice(0, 20);
        var hits = 0;
        update();
        drawn.forEach(function (v) {
          var hit = picked.indexOf(v) >= 0;
          if (hit) hits++;
          tiles[v - 1].classList.add(hit ? 'hit' : 'drawn');
        });
        ctx.settle(stake, stake * (pays[picked.length][hits] || 0), 'Совпадений: ' + hits);
        return true;
      }

      var one = ctx.button('Розыгрыш', 'gold', draw);
      var many = ctx.button('Серия ×10', '', function () {
        series = 10;
        one.disabled = many.disabled = true;
        ctx.lock(true);
        (function next() {
          series = draw() ? series - 1 : 0;
          if (series) ctx.timeout(next, 700);
          else { one.disabled = many.disabled = false; ctx.lock(false); }
        })();
      });
      ctx.button('Очистить', '', function () { if (!series) { picked = []; update(); } });
      update();
    }
  });
})();
