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
    cat: 'table',
    color: '#22c55e',
    icon: '<rect x="3" y="5" width="11" height="16" rx="2"/><path d="m10 4 8-2 3 14-7 2M8.5 10l2.5 3-2.5 3L6 13z"/>',
    rules: [
      'Наберите сумму ближе к 21, чем у дилера, не превысив 21.',
      'Карты 2–10 — по номиналу, J, Q, K — 10 очков, туз — 1 или 11.',
      'Доступны: взять, стоп, удвоить и разделить пару (один раз).',
      'Дилер берёт карты до 17.',
      'Блэкджек — x2.5, победа — x2, ничья — возврат ставки.'
    ],
    mount: function (ctx) {
      var el = G.ui.el, util = G.util;
      ctx.stage.appendChild(el('div', 'seat-label', 'Дилер'));
      var dealerRow = ctx.stage.appendChild(el('div', 'cards-row', util.cardHtml(null, true) + util.cardHtml(null, true)));
      var dealerScore = ctx.stage.appendChild(el('b', 'score', '—'));
      ctx.stage.appendChild(el('div', 'table-line', 'БЛЭКДЖЕК ПЛАТИТ 3 : 2 · ДИЛЕР ДОБИРАЕТ ДО 17'));
      var playerArea = ctx.stage.appendChild(el('div', 'cards-row hands', util.cardHtml(null, true) + util.cardHtml(null, true)));
      ctx.stage.appendChild(el('div', 'seat-label', 'Вы'));
      var dealer = [], hands = [], current = 0, active = false, drawing = false, seen = {};

      var deal = ctx.button('Раздать', 'gold', function () {
        if (drawing) return;
        var stake = ctx.takeBet();
        if (stake === null) return;
        dealer = [util.card(), util.card()];
        hands = [{ cards: [util.card(), util.card()], bet: stake }];
        current = 0;
        active = true;
        seen = {};
        ctx.message('Ваш ход');
        if (score(hands[0].cards) === 21 || score(dealer) === 21) finish();
        else render();
      });
      var hit = ctx.button('Взять', '', function () {
        if (!active) return;
        var h = hands[current];
        h.cards.push(util.card());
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
        hands = h.cards.map(function (c) { return { cards: [c, util.card()], bet: h.bet }; });
        current = 0;
        seen = { d0: true, d1: true };
        if (aces) finish();
        else if (score(hands[0].cards) === 21) next();
        else render();
      });

      function next() {
        if (current < hands.length - 1) {
          current++;
          if (score(hands[current].cards) === 21) next(); else render();
        } else finish();
      }

      // Анимируются только карты, которых ещё не было на столе
      function html(key, c, hidden, delay) {
        var id = key + (hidden ? 'h' : '');
        var fresh = !seen[id];
        seen[id] = true;
        if (!fresh) return util.cardHtml(c, hidden);
        var out = util.cardHtml(c, hidden, key === 'd1' && !hidden && seen.d1h ? 'flip' : 'deal');
        return out.replace('<span ', '<span style="animation-delay:' + (delay || 0) + 'ms" ');
      }

      // visible — сколько карт дилера показано
      function render(visible) {
        var shown = visible === undefined ? dealer.length : visible;
        dealerRow.innerHTML = dealer.slice(0, shown).map(function (c, i) {
          var hidden = active && i === 1;
          return html('d' + i, c, hidden, shown === 2 ? i * 160 : 0);
        }).join('');
        dealerScore.textContent = active ? score([dealer[0]]) : score(dealer.slice(0, shown));
        playerArea.innerHTML = hands.map(function (h, i) {
          var p = score(h.cards);
          return '<div class="hand' + (active && i === current ? ' current' : '') + (p > 21 ? ' bust' : '') + '"><div class="cards-row">' +
            h.cards.map(function (c, k) { return html('p' + i + '-' + k + '-' + c.rank + c.suit, c, false, k < 2 ? k * 160 : 0); }).join('') +
            '</div><b class="score">' + p + '</b> <span class="muted">· ' + G.ui.money(h.bet) + '</span></div>';
        }).join('');
        G.ui.sound('card');
        controls();
      }

      function controls() {
        var h = hands[current];
        var two = active && h && h.cards.length === 2;
        deal.disabled = active || drawing;
        hit.disabled = stand.disabled = !active;
        dbl.disabled = !two;
        split.disabled = !two || hands.length > 1 || h.cards[0].rank !== h.cards[1].rank;
        ctx.lock(active || drawing);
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
        var note = natural ? 'Блэкджек' : hands.length > 1 ? null : score(hands[0].cards) > 21 ? 'Перебор' : d > 21 ? 'У дилера перебор' : null;

        // При выходе из игры таймеры уже не сработают — расчёт сразу
        if (!ctx.alive) { ctx.settle(stake, payout, note); return; }

        // Дилер открывает и добирает карты по одной
        drawing = true;
        var shown = 2;
        render(shown);
        ctx.message('Ход дилера…');
        ctx.defer(600 + (dealer.length - 2) * 550, function () {
          drawing = false;
          if (ctx.alive) render();
          ctx.settle(stake, payout, note);
        });
        (function draw() {
          if (shown >= dealer.length) return;
          ctx.timeout(function () {
            if (!drawing) return;
            render(++shown);
            draw();
          }, 550);
        })();
      }

      // При выходе из игры незавершённая раздача доигрывается без добора карт игроком
      ctx.onLeave(function () { if (active) finish(); });
      controls();
    }
  });
})();
