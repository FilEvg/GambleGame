(function () {
  var SKIPS = 3, CAP = 10000;
  var ORDER = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];

  function ladder() {
    return '<div class="ladder">' + ORDER.map(function (r) {
      return '<span data-rank="' + r + '"><b>' + G.util.rankName(r) + '</b><small>' + r + '</small></span>';
    }).join('') + '</div>';
  }

  G.games.register({
    id: 'hilo',
    name: 'Hi-Lo (Больше / Меньше)',
    desc: 'Угадайте, какой будет следующая карта',
    cat: 'risk',
    color: '#10b981',
    icon: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="m9 10 3-3 3 3m-6 4 3 3 3-3"/>',
    rules: [
      'Сделайте ставку — откроется стартовая карта. Угадайте, будет следующая карта больше или меньше.',
      '«Больше» и «Меньше» включают равную карту; на тузе «Больше» и на короле «Меньше» — только строгое.',
      'Множитель шага равен 1 / шанс (на первом шаге — 98% / шанс); множители цепочки перемножаются.',
      'После каждого верного угадывания можно забрать выигрыш. Ошибка — потеря ставки.',
      'За раунд можно бесплатно заменить открытую карту 3 раза. Максимум x10 000. RTP 98%.'
    ],
    rulesExtra: '<p class="ladder-title"><b>Рейтинг карт</b> — от младшей к старшей:</p>' + ladder() +
      '<ul><li><b>A (туз)</b> — самая младшая карта, ценность 1.</li>' +
      '<li><b>2–10</b> — ценность равна числу на карте.</li>' +
      '<li><b>J (валет)</b> — 11, <b>Q (дама)</b> — 12, <b>K (король)</b> — 13, самая старшая.</li>' +
      '<li>Масть (♠ ♥ ♦ ♣) не влияет на ценность.</li></ul>',
    mount: function (ctx) {
      var el = G.ui.el, util = G.util;
      var trail = ctx.stage.appendChild(el('div', 'trail'));
      var current = ctx.stage.appendChild(el('div', 'hilo-current', util.cardHtml(null, true, 'large')));
      var info = ctx.stage.appendChild(el('div', 'muted'));
      var scale = ctx.stage.appendChild(el('div', 'ladder-box',
        '<div class="ladder-title">Младшая <span>→</span> Старшая</div>' + ladder()));
      var active = false, card = null, stake = 0, total = 1, steps = 0, skips = SKIPS;

      function ranks(dir) {
        if (dir > 0) return card.rank === 1 ? 12 : 14 - card.rank;
        return card.rank === 13 ? 12 : card.rank;
      }
      function wins(next, dir) {
        if (dir > 0) return card.rank === 1 ? next > 1 : next >= card.rank;
        return card.rank === 13 ? next < 13 : next <= card.rank;
      }
      // Комиссия 2% берётся один раз, поэтому длинная цепочка не становится невыгодной
      function stepMult(dir) { return (steps ? 1 : 0.98) * 13 / ranks(dir); }

      var start = ctx.button('Старт', 'gold', function () {
        stake = ctx.takeBet();
        if (stake === null) return;
        active = true; total = 1; steps = 0; skips = SKIPS;
        card = util.card();
        trail.innerHTML = '';
        reveal();
        ctx.message('Больше или меньше?');
        update();
      });
      var higher = ctx.button('Больше', 'higher', function () { guess(1); });
      var lower = ctx.button('Меньше', 'lower', function () { guess(-1); });
      var skip = ctx.button('Пропустить', '', function () {
        if (!active || !skips) return;
        skips--;
        remember('skip');
        card = util.card();
        reveal();
        update();
      });
      var cash = ctx.button('Забрать', 'gold', function () { if (active && steps) finish(stake * total); });

      function reveal() {
        current.innerHTML = util.cardHtml(card, false, 'large flip');
        G.ui.sound('card');
      }

      function remember(kind) {
        trail.insertAdjacentHTML('beforeend', util.cardHtml(card, false, 'mini ' + kind));
        while (trail.children.length > 6) trail.removeChild(trail.firstChild);
      }

      function guess(dir) {
        if (!active) return;
        var next = util.card();
        var ok = wins(next.rank, dir);
        var m = stepMult(dir);
        remember(ok ? 'ok' : 'fail');
        card = next;
        reveal();
        if (!ok) { finish(0); return; }
        total *= m;
        steps++;
        ctx.message('Верно!', 'good');
        if (total >= CAP) { total = CAP; finish(stake * total); return; }
        update();
      }

      function update() {
        start.disabled = active;
        higher.disabled = lower.disabled = !active;
        skip.disabled = !active || !skips;
        cash.disabled = !active || !steps;
        ctx.lock(active);
        higher.innerHTML = active ? '▲ Больше x' + stepMult(1).toFixed(2) + '<small>шанс ' + (ranks(1) / 13 * 100).toFixed(1) + '%</small>' : '▲ Больше';
        lower.innerHTML = active ? '▼ Меньше x' + stepMult(-1).toFixed(2) + '<small>шанс ' + (ranks(-1) / 13 * 100).toFixed(1) + '%</small>' : '▼ Меньше';
        skip.textContent = 'Пропустить (' + (active ? skips : SKIPS) + ')';
        cash.textContent = active && steps ? 'Забрать ' + G.ui.money(Math.round(stake * total * 100) / 100) : 'Забрать';
        info.textContent = active ? 'Множитель цепочки: x' + total.toFixed(2) : 'Туз младший, король старший';
        scale.querySelectorAll('span[data-rank]').forEach(function (n) {
          n.classList.toggle('now', !!card && +n.dataset.rank === card.rank);
        });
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
