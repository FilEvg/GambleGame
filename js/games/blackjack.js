(function () {
  function score(cards) {
    var sum = 0, ace = false;
    cards.forEach(function (c) {
      sum += Math.min(10, c.rank);
      if (c.rank === 1) ace = true;
    });
    return ace && sum + 10 <= 21 ? sum + 10 : sum;
  }

  G.games.register({
    id: 'blackjack',
    name: 'Blackjack (Блэкджек)',
    desc: 'Наберите 21 и обыграйте дилера',
    icon: '<rect x="3" y="5" width="11" height="16" rx="2"/><path d="m10 4 8-2 3 14-7 2M8.5 10l2.5 3-2.5 3L6 13z"/>',
    rules: [
      'Наберите сумму ближе к 21, чем у дилера, не превысив 21.',
      'Картинки — 10 очков, туз — 1 или 11.',
      'Доступны: взять, стоп, удвоить и разделить пару (один раз).',
      'Дилер берёт карты до 17.',
      'Блэкджек — x2.5, победа — x2, ничья — возврат ставки.'
    ],
    mount: function (ctx) {
      var el = G.ui.el, util = G.util;
      ctx.stage.appendChild(el('div', 'muted', 'Дилер'));
      var dealerRow = ctx.stage.appendChild(el('div', 'cards-row', util.cardHtml(null, true) + util.cardHtml(null, true)));
      var dealerScore = ctx.stage.appendChild(el('b', '', '—'));
      var playerArea = ctx.stage.appendChild(el('div', 'cards-row'));
      var dealer = [], hands = [], current = 0, active = false;

      var deal = ctx.button('Раздать', 'gold', function () {
        var stake = ctx.takeBet();
        if (stake === null) return;
        dealer = [util.card(), util.card()];
        hands = [{ cards: [util.card(), util.card()], bet: stake, done: false }];
        current = 0;
        active = true;
        ctx.message('Ваш ход');
        if (score(hands[0].cards) === 21 || score(dealer) === 21) finish();
        else render();
      });
      var hit = ctx.button('Взять', '', function () {
        if (!active) return;
        var h = hands[current];
        h.cards.push(util.card());
        G.ui.sound('click');
        if (score(h.cards) >= 21) next(); else render();
      });
      var stand = ctx.button('Стоп', '', function () { if (active) next(); });
      var dbl = ctx.button('Удвоить', '', function () {
        if (!active) return;
        var h = hands[current];
        if (ctx.takeBet(h.bet) === null) return;
        h.bet *= 2;
        h.cards.push(util.card());
        next();
      });
      var split = ctx.button('Разделить', '', function () {
        if (!active || hands.length > 1) return;
        var h = hands[0];
        if (ctx.takeBet(h.bet) === null) return;
        var aces = h.cards[0].rank === 1;
        hands = h.cards.map(function (c) { return { cards: [c, util.card()], bet: h.bet, done: false }; });
        current = 0;
        if (aces) finish();
        else if (score(hands[0].cards) === 21) next();
        else render();
      });

      function next() {
        hands[current].done = true;
        if (current < hands.length - 1) {
          current++;
          if (score(hands[current].cards) === 21) next(); else render();
        } else finish();
      }

      function render() {
        dealerRow.innerHTML = dealer.map(function (c, i) { return util.cardHtml(c, active && i === 1); }).join('');
        dealerScore.textContent = active ? score([dealer[0]]) : score(dealer);
        playerArea.innerHTML = hands.map(function (h, i) {
          return '<div class="hand' + (active && i === current ? ' current' : '') + '"><div class="cards-row">' +
            h.cards.map(function (c) { return util.cardHtml(c); }).join('') +
            '</div><b>' + score(h.cards) + '</b> <span class="muted">· ' + G.ui.money(h.bet) + '</span></div>';
        }).join('');
        var h = hands[current];
        var two = active && h && h.cards.length === 2;
        deal.disabled = active;
        hit.disabled = stand.disabled = !active;
        dbl.disabled = !two;
        split.disabled = !two || hands.length > 1 || h.cards[0].rank !== h.cards[1].rank;
        ctx.lock(active);
      }

      function finish() {
        active = false;
        var natural = hands.length === 1 && hands[0].cards.length === 2 && score(hands[0].cards) === 21;
        var dealerNatural = dealer.length === 2 && score(dealer) === 21;
        var alive = hands.some(function (h) { return score(h.cards) <= 21; });
        if (alive && !natural && !dealerNatural) while (score(dealer) < 17) dealer.push(util.card());
        var d = score(dealer), stake = 0, payout = 0;
        hands.forEach(function (h) {
          var p = score(h.cards);
          stake += h.bet;
          if (natural) payout += dealerNatural ? h.bet : h.bet * 2.5;
          else if (dealerNatural || p > 21) payout += 0;
          else if (d > 21 || p > d) payout += h.bet * 2;
          else if (p === d) payout += h.bet;
        });
        render();
        ctx.settle(stake, payout, natural ? 'Блэкджек' : null);
      }

      // При выходе из игры незавершённая раздача доигрывается без добора карт
      ctx.onLeave(function () { if (active) finish(); });
      render();
    }
  });
})();
