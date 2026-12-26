(function () {
  var LIMIT = 10000;

  G.games.register({
    id: 'mines',
    name: 'Mines (Мины)',
    desc: 'Открывайте клетки и обходите мины',
    cat: 'risk',
    color: '#14b8a6',
    icon: '<circle cx="11" cy="14" r="7"/><path d="m16 9 3-3m0-3v3h3M8 12l1-1"/>',
    rules: [
      'Поле 5×5. Выберите от 1 до 24 мин и ставку.',
      'Каждая безопасная клетка увеличивает множитель; чем больше мин, тем быстрее.',
      'После любой безопасной клетки можно забрать выигрыш.',
      'Мина завершает раунд с потерей ставки.',
      'Множитель ограничен x10 000. RTP 99%.'
    ],
    mount: function (ctx) {
      var el = G.ui.el, util = G.util;
      var info = ctx.stage.appendChild(el('div', 'muted'));
      var grid = ctx.stage.appendChild(el('div', 'grid5'));
      var minesInput = ctx.field('Мин на поле', 3, { min: 1, max: 24, step: 1 });
      var preset = ctx.choice('', [[1, '1'], [3, '3'], [5, '5'], [10, '10'], [24, '24']], 3, function (v) { minesInput.value = v; update(); });
      var active = false, stake = 0, mines = [], opened = 0, count = 3;
      var tiles = [];
      for (var i = 0; i < 25; i++) {
        (function (i) {
          var t = grid.appendChild(G.ui.button('', '', function () { open(i); }));
          t.className = 'tile';
          t.disabled = true;
          t.setAttribute('aria-label', 'Клетка ' + (i + 1));
          tiles.push(t);
        })(i);
      }

      function readCount() {
        return Math.max(1, Math.min(24, Math.floor(+minesInput.value) || 3));
      }

      function mult(k) {
        return Math.min(LIMIT, util.floor2(0.99 * util.comb(25, k) / util.comb(25 - count, k)));
      }

      var start = ctx.button('Старт', 'gold', function () {
        count = readCount();
        minesInput.value = count;
        stake = ctx.takeBet();
        if (stake === null) return;
        var cells = [];
        for (var i = 0; i < 25; i++) cells.push(i < count);
        mines = util.shuffle(cells);
        opened = 0;
        active = true;
        tiles.forEach(function (t) { t.className = 'tile ready'; t.innerHTML = ''; t.disabled = false; });
        ctx.message('Откройте клетку');
        update();
      });
      var random = ctx.button('Случайная клетка', '', function () {
        if (!active) return;
        var free = [];
        tiles.forEach(function (t, i) { if (!t.disabled) free.push(i); });
        if (free.length) open(free[util.int(free.length)]);
      });
      var cash = ctx.button('Забрать', 'gold', function () { if (active && opened) finish(stake * mult(opened)); });

      function update() {
        start.disabled = active;
        random.disabled = !active;
        cash.disabled = !active || !opened;
        ctx.lock(active);
        cash.textContent = active && opened ? 'Забрать ' + G.ui.money(Math.round(stake * mult(opened) * 100) / 100) : 'Забрать';
        if (!active) count = readCount();
        preset.set(count);
        info.innerHTML = active
          ? 'Сейчас <b class="gold-text">x' + (opened ? mult(opened) : 1) + '</b> · следующая x' + mult(opened + 1) + ' · мин: ' + count
          : 'Первая клетка: x' + mult(1) + ' · шанс ' + ((25 - count) * 4) + '%';
      }

      function open(i) {
        if (!active || tiles[i].disabled) return;
        tiles[i].disabled = true;
        if (mines[i]) {
          tiles[i].className = 'tile mine boom';
          ctx.stage.classList.add('shake');
          ctx.timeout(function () { ctx.stage.classList.remove('shake'); }, 500);
          finish(0);
          return;
        }
        opened++;
        tiles[i].className = 'tile safe reveal';
        tiles[i].innerHTML = G.art.gem;
        G.ui.sound('coin');
        if (opened === 25 - count || mult(opened) >= LIMIT) finish(stake * mult(opened));
        else update();
      }

      function finish(payout) {
        active = false;
        tiles.forEach(function (t, i) {
          if (mines[i]) { t.innerHTML = G.art.bomb; t.classList.add('mine'); t.classList.remove('ready'); }
          else if (!t.classList.contains('safe')) { t.innerHTML = G.art.gem; t.className = 'tile dim reveal'; }
          t.disabled = true;
        });
        ctx.settle(stake, payout);
        update();
      }

      minesInput.addEventListener('input', update);
      ctx.onLeave(function () { if (active) finish(opened ? stake * mult(opened) : stake); });
      update();
    }
  });
})();
