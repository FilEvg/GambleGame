(function () {
  var MAX = 20;

  G.games.register({
    id: 'coinflip',
    name: 'Coinflip (Монетка)',
    desc: 'Орёл или решка с цепочкой побед',
    icon: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="M12 9v6"/>',
    rules: [
      'Сделайте ставку и выберите сторону.',
      'Первая победа — x1.98, каждая следующая удваивает множитель.',
      'После победы можно продолжить цепочку или забрать выигрыш.',
      'Максимум 20 бросков подряд. Проигрыш сжигает ставку.',
      'RTP 99%.'
    ],
    mount: function (ctx) {
      var el = G.ui.el;
      var coin = ctx.stage.appendChild(el('div', 'coin', '?'));
      var info = ctx.stage.appendChild(el('div', 'muted', 'Выберите сторону'));
      var side = ctx.choice('Сторона', [['eagle', 'Орёл'], ['tails', 'Решка']], 'eagle');
      var stake = 0, streak = 0, busy = false;
      var names = { eagle: 'Орёл', tails: 'Решка' };

      function mult(n) { return Math.round(0.99 * Math.pow(2, n) * 100) / 100; }

      var flip = ctx.button('Бросить', 'gold', function () {
        if (busy) return;
        if (!streak) {
          var bet = ctx.takeBet();
          if (bet === null) return;
          stake = bet;
        }
        busy = true;
        var result = G.util.random() < 0.5 ? 'eagle' : 'tails';
        var win = result === side.value;
        coin.className = 'coin';
        void coin.offsetWidth;
        coin.className = 'coin spin';
        coin.textContent = '';
        update();
        ctx.defer(700, function () {
          busy = false;
          coin.textContent = names[result];
          if (!win) { streak = 0; ctx.settle(stake, 0); }
          else {
            streak++;
            ctx.message('Верно! x' + mult(streak), 'good');
            G.ui.sound('coin');
            if (streak === MAX) collect();
          }
          update();
        });
      });
      var cash = ctx.button('Забрать', '', function () { if (streak && !busy) { collect(); update(); } });

      function collect() {
        var n = streak;
        streak = 0;
        ctx.settle(stake, stake * mult(n));
      }

      function update() {
        flip.disabled = busy;
        cash.disabled = busy || !streak;
        flip.textContent = streak ? 'Продолжить' : 'Бросить';
        ctx.betRow.querySelectorAll('input, button').forEach(function (n) { n.disabled = busy || streak > 0; });
        info.textContent = streak ? 'Серия: ' + streak + ' · можно забрать x' + mult(streak) : 'Выигрыш x1.98';
      }

      ctx.onLeave(function () { if (streak) collect(); });
      update();
    }
  });
})();
