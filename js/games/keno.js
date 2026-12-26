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
    cat: 'table',
    color: '#f43f5e',
    icon: '<circle cx="7" cy="7" r="4"/><circle cx="17" cy="7" r="4"/><circle cx="7" cy="17" r="4"/><circle cx="17" cy="17" r="4"/>',
    rules: [
      'Выберите от 1 до 10 чисел и ставку.',
      'Игра вытягивает 20 чисел из 80.',
      'Выплата зависит от количества выбранных чисел и совпадений — таблица показана под полем.',
      'Можно сыграть один раз или серию из 10 розыгрышей с теми же числами.',
      'RTP около 95%.'
    ],
    mount: function (ctx) {
      var el = G.ui.el;
      var info = ctx.stage.appendChild(el('div', 'muted'));
      var grid = ctx.stage.appendChild(el('div', 'keno'));
      var table = ctx.stage.appendChild(el('div', 'paytable'));
      var picked = [], tiles = [], series = 0, busy = false;

      for (var n = 1; n <= 80; n++) {
        (function (n) {
          var t = grid.appendChild(G.ui.button(String(n), '', function () { toggle(n); }));
          t.className = 'tile';
          tiles.push(t);
        })(n);
      }

      function toggle(n) {
        if (busy) return;
        var i = picked.indexOf(n);
        if (i >= 0) picked.splice(i, 1);
        else if (picked.length < 10) picked.push(n);
        else { G.ui.toast('Можно выбрать не больше 10 чисел'); return; }
        G.ui.sound('tick');
        update();
      }

      function update(hits) {
        tiles.forEach(function (t, i) {
          var on = picked.indexOf(i + 1) >= 0;
          t.className = 'tile' + (on ? ' picked' : '');
          t.setAttribute('aria-pressed', on);
        });
        info.textContent = 'Выбрано: ' + picked.length + ' из 10' + (hits === undefined ? '' : ' · совпадений: ' + hits);
        var row = pays[picked.length];
        table.innerHTML = row ? Object.keys(row).map(function (k) {
          return '<span data-hit="' + k + '">' + k + ' совп.<b>x' + row[k] + '</b></span>';
        }).join('') : 'Отметьте числа на поле';
      }

      function setBusy(v) {
        busy = v;
        one.disabled = many.disabled = quick.disabled = clear.disabled = v;
        ctx.lock(v);
      }

      // Один розыгрыш с поочерёдным открытием шаров; done(false) — ставка не принята
      function play(speed, done) {
        var stake = ctx.takeBet();
        if (stake === null) { done(false); return; }
        var pool = [];
        for (var i = 1; i <= 80; i++) pool.push(i);
        var drawn = G.util.shuffle(pool).slice(0, 20);
        var total = drawn.filter(function (n) { return picked.indexOf(n) >= 0; }).length;
        var mult = pays[picked.length][total] || 0;
        var settled = false, index = 0, hits = 0, id;
        update();
        function finish() {
          if (settled) return;
          settled = true;
          clearInterval(id);
          ctx.settle(stake, stake * mult, 'Совпадений: ' + total);
        }
        ctx.onLeave(finish);
        id = ctx.interval(function () {
          var n = drawn[index++];
          var hit = picked.indexOf(n) >= 0;
          tiles[n - 1].classList.add(hit ? 'hit' : 'drawn');
          if (hit) { hits++; G.ui.sound('coin'); } else G.ui.sound('tick');
          info.textContent = 'Выпало ' + index + ' из 20 · совпадений: ' + hits;
          table.querySelectorAll('span').forEach(function (s) { s.classList.toggle('on', +s.dataset.hit === hits); });
          if (index === 20) { finish(); done(true); }
        }, speed);
      }

      var one = ctx.button('Играть', 'gold', function () {
        if (busy) return;
        if (!picked.length) { G.ui.toast('Выберите числа'); return; }
        setBusy(true);
        play(90, function () { setBusy(false); });
      });
      var many = ctx.button('Серия ×10', '', function () {
        if (busy) return;
        if (!picked.length) { G.ui.toast('Выберите числа'); return; }
        setBusy(true);
        series = 10;
        (function next() {
          play(30, function (ok) {
            series = ok ? series - 1 : 0;
            if (series > 0) ctx.timeout(next, 500);
            else setBusy(false);
          });
        })();
      });
      var quick = ctx.button('Случайные', '', function () {
        if (busy) return;
        var want = picked.length || 5, pool = [];
        for (var i = 1; i <= 80; i++) pool.push(i);
        picked = G.util.shuffle(pool).slice(0, want);
        G.ui.sound('click');
        update();
      });
      var clear = ctx.button('Очистить', '', function () { if (!busy) { picked = []; update(); } });
      update();
    }
  });
})();
