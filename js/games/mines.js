(function () {
  var LIMIT = 10000;

  G.games.register({
    id: 'mines',
    name: 'Mines (Мины)',
    desc: 'Открывайте клетки и обходите мины',
    icon: '<circle cx="11" cy="14" r="7"/><path d="m16 9 3-3m0-3v3h3M8 12l1-1"/>',
    rules: [
      'Поле 5×5. Выберите от 1 до 24 мин и ставку.',
      'Каждая безопасная клетка увеличивает множитель.',
      'После любой безопасной клетки можно забрать выигрыш.',
      'Мина завершает раунд с потерей ставки.',
      'Множитель ограничен x10 000. RTP 99%.'
    ],
    mount: function (ctx) {
      var el = G.ui.el, util = G.util;
      var info = ctx.stage.appendChild(el('div', 'muted'));
      var grid = ctx.stage.appendChild(el('div', 'grid5'));
      var minesInput = ctx.field('Мин на поле', 3, { min: 1, max: 24, step: 1 });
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

      function mult(k) {
        return Math.min(LIMIT, util.floor2(0.99 * util.comb(25, k) / util.comb(25 - count, k)));
      }

      var start = ctx.button('Старт', 'gold', function () {
        count = Math.max(1, Math.min(24, Math.floor(+minesInput.value) || 3));
        minesInput.value = count;
        stake = ctx.takeBet();
        if (stake === null) return;
        var cells = [];
        for (var i = 0; i < 25; i++) cells.push(i < count);
        mines = util.shuffle(cells);
        opened = 0;
        active = true;
        tiles.forEach(function (t) { t.className = 'tile'; t.textContent = ''; t.disabled = false; });
        ctx.message('Откройте клетку');
        update();
      });
      var cash = ctx.button('Забрать', '', function () { if (active && opened) finish(stake * mult(opened)); });

      function update() {
        start.disabled = active;
        cash.disabled = !active || !opened;
        ctx.lock(active);
        cash.textContent = active && opened ? 'Забрать ' + G.ui.money(Math.round(stake * mult(opened) * 100) / 100) : 'Забрать';
        info.textContent = active
          ? 'Сейчас: x' + (opened ? mult(opened) : 1) + ' · Следующая: x' + mult(opened + 1)
          : 'Первая клетка: x' + (count = Math.max(1, Math.min(24, Math.floor(+minesInput.value) || 3)), mult(1));
      }

      function open(i) {
        if (!active || tiles[i].disabled) return;
        tiles[i].disabled = true;
        if (mines[i]) { finish(0); tiles[i].className = 'tile mine'; return; }
        opened++;
        tiles[i].className = 'tile safe';
        tiles[i].textContent = '💎';
        G.ui.sound('click');
        if (opened === 25 - count || mult(opened) >= LIMIT) finish(stake * mult(opened));
        else update();
      }

      function finish(payout) {
        active = false;
        tiles.forEach(function (t, i) {
          if (mines[i]) { t.textContent = '💣'; t.classList.add('mine'); }
          else if (!t.classList.contains('safe')) t.classList.add('dim');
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
