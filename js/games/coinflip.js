(function () {
  var MAX = 20;
  var eagle = '<svg class="art" viewBox="0 0 48 48"><path fill="#7a5200" d="M24 9l4 5-2 3 3 3 15-7-3 8-5 2 3 2-6 4-5-1-1 6 5 8-6-3-2 4-2-4-6 3 5-8-1-6-5 1-6-4 3-2-5-2-3-8 15 7 3-3-2-3z"/></svg>';
  var tails = '<svg class="art" viewBox="0 0 48 48"><circle cx="24" cy="24" r="16" fill="none" stroke="#7a5200" stroke-width="3"/><text x="24" y="32" text-anchor="middle" font-size="24" font-weight="900" font-family="system-ui,sans-serif" fill="#7a5200">1</text></svg>';

  G.games.register({
    id: 'coinflip',
    name: 'Coinflip (Монетка)',
    desc: 'Орёл или решка с цепочкой побед',
    cat: 'risk',
    color: '#eab308',
    icon: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="M12 9v6"/>',
    rules: [
      'Сделайте ставку и выберите сторону.',
      'Первая победа — x1.98, каждая следующая удваивает множитель.',
      'После победы можно продолжить цепочку (сторону можно сменить) или забрать выигрыш.',
      'Максимум 20 бросков подряд. Проигрыш сжигает ставку.',
      'RTP 99%.'
    ],
    mount: function (ctx) {
      var el = G.ui.el;
      var area = ctx.stage.appendChild(el('div', 'coin-area'));
      var coin = area.appendChild(el('div', 'coin',
        '<div class="face front">' + eagle + '<small>ОРЁЛ</small></div>' +
        '<div class="face rear">' + tails + '<small>РЕШКА</small></div>'));
      var trail = ctx.stage.appendChild(el('div', 'history'));
      var info = ctx.stage.appendChild(el('div', 'muted', 'Выберите сторону'));
      var side = ctx.choice('Сторона', [['eagle', 'Орёл'], ['tails', 'Решка']], 'eagle');
      var stake = 0, streak = 0, busy = false, turns = 0;
      var names = { eagle: 'Орёл', tails: 'Решка' };

      function mult(n) { return Math.round(0.99 * Math.pow(2, n) * 100) / 100; }

      var flip = ctx.button('Бросить', 'gold', function () {
        if (busy) return;
        if (!streak) {
          var bet = ctx.takeBet();
          if (bet === null) return;
          stake = bet;
          trail.innerHTML = '';
        }
        busy = true;
        var result = G.util.random() < 0.5 ? 'eagle' : 'tails';
        var win = result === side.value;
        turns += 1800;
        coin.style.transform = 'rotateY(' + (turns + (result === 'tails' ? 180 : 0)) + 'deg)';
        area.classList.remove('toss');
        void area.offsetWidth;
        area.classList.add('toss');
        G.ui.sound('card');
        update();
        ctx.defer(1100, function () {
          busy = false;
          trail.appendChild(el('span', win ? 'hi' : 'lo', names[result]));
          if (!win) { streak = 0; ctx.settle(stake, 0, names[result]); }
          else {
            streak++;
            ctx.message(names[result] + '! Верно — x' + mult(streak), 'good');
            G.ui.sound('coin');
            if (streak === MAX) collect();
          }
          update();
        });
      });
      var cash = ctx.button('Забрать', 'gold', function () { if (streak && !busy) { collect(); update(); } });

      function collect() {
        var n = streak;
        streak = 0;
        ctx.settle(stake, stake * mult(n));
      }

      function update() {
        flip.disabled = busy;
        cash.disabled = busy || !streak;
        flip.textContent = streak ? 'Продолжить' : 'Бросить';
        cash.textContent = streak ? 'Забрать ' + G.ui.money(Math.round(stake * mult(streak) * 100) / 100) : 'Забрать';
        ctx.betRow.querySelectorAll('input, button').forEach(function (n) { n.disabled = busy || streak > 0; });
        info.textContent = streak ? 'Серия: ' + streak + ' · следующая победа x' + mult(streak + 1) : 'Выигрыш x1.98';
      }

      ctx.onLeave(function () { if (streak) collect(); });
      update();
    }
  });
})();
