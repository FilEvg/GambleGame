(function () {
  G.games.register({
    id: 'hilo',
    name: 'Hi-Lo (Больше / Меньше)',
    desc: 'Угадайте, какой будет следующая карта',
    icon: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="m9 10 3-3 3 3m-6 4 3 3 3-3"/>',
    rules: [
      'Сделайте ставку — откроется стартовая карта. Туз младший.',
      '«Больше» и «Меньше» включают равную карту; на тузе «Больше» и на короле «Меньше» — только строгое.',
      'Множитель шага равен 98% / шанс; множители цепочки перемножаются.',
      'После каждого верного угадывания можно забрать выигрыш.',
      'Ошибка — потеря ставки.'
    ],
    mount: function (ctx) {
      var el = G.ui.el, util = G.util;
      var row = ctx.stage.appendChild(el('div', 'cards-row', util.cardHtml(null, true)));
      var info = ctx.stage.appendChild(el('div', 'muted'));
      var active = false, card = null, stake = 0, total = 1, steps = 0;

      function ranks(dir) {
        if (dir > 0) return card.rank === 1 ? 12 : 14 - card.rank;
        return card.rank === 13 ? 12 : card.rank;
      }
      function wins(next, dir) {
        if (dir > 0) return card.rank === 1 ? next > 1 : next >= card.rank;
        return card.rank === 13 ? next < 13 : next <= card.rank;
      }
      function stepMult(dir) { return 0.98 / (ranks(dir) / 13); }

      var start = ctx.button('Старт', 'gold', function () {
        stake = ctx.takeBet();
        if (stake === null) return;
        active = true; total = 1; steps = 0;
        card = util.card();
        row.innerHTML = util.cardHtml(card);
        ctx.message('Больше или меньше?');
        update();
      });
      var higher = ctx.button('Больше', '', function () { guess(1); });
      var lower = ctx.button('Меньше', '', function () { guess(-1); });
      var cash = ctx.button('Забрать', 'gold', function () { if (active && steps) finish(stake * total); });

      function guess(dir) {
        if (!active) return;
        var next = util.card();
        var ok = wins(next.rank, dir);
        var m = stepMult(dir);
        card = next;
        row.insertAdjacentHTML('beforeend', util.cardHtml(next));
        while (row.children.length > 4) row.removeChild(row.firstChild);
        if (!ok) { finish(0); return; }
        total *= m;
        steps++;
        G.ui.sound('click');
        ctx.message('Верно!', 'good');
        update();
      }

      function update() {
        start.disabled = active;
        higher.disabled = lower.disabled = !active;
        cash.disabled = !active || !steps;
        ctx.lock(active);
        higher.textContent = active ? 'Больше x' + stepMult(1).toFixed(2) : 'Больше';
        lower.textContent = active ? 'Меньше x' + stepMult(-1).toFixed(2) : 'Меньше';
        info.textContent = active ? 'Множитель цепочки: x' + total.toFixed(2) : '';
      }

      function finish(payout) {
        active = false;
        update();
        ctx.settle(stake, payout);
      }

      ctx.onLeave(function () { if (active) finish(steps ? stake * total : stake); });
      update();
    }
  });
})();
