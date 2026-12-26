(function () {
  G.games.register({
    id: 'limbo',
    name: 'Limbo (Лимбо)',
    desc: 'Задайте цель и получите мгновенный результат',
    icon: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    rules: [
      'Задайте целевой множитель от x1.01 до x1000.',
      'Если результат не меньше цели, выплата равна ставке × цель.',
      'Шанс выигрыша равен 99% / цель.',
      'RTP 99%.'
    ],
    mount: function (ctx) {
      var el = G.ui.el;
      var result = ctx.stage.appendChild(el('div', 'big', 'x1.00'));
      var info = ctx.stage.appendChild(el('div', 'muted'));
      var input = ctx.field('Цель, x', 2, { min: 1.01, max: 1000, step: 0.01 });

      function target() { return Math.max(1.01, Math.min(1000, G.util.floor2(+input.value || 2))); }
      function update() { info.textContent = 'Шанс ' + (99 / target()).toFixed(3) + '%'; }
      input.addEventListener('input', update);
      input.addEventListener('change', function () { input.value = target(); });

      ctx.button('Играть', 'gold', function () {
        var stake = ctx.takeBet();
        if (stake === null) return;
        var goal = target();
        var value = Math.max(1, G.util.floor2(0.99 / (1 - G.util.random())));
        var win = value >= goal;
        result.textContent = 'x' + value.toFixed(2);
        result.className = 'big' + (win ? '' : ' bad');
        ctx.settle(stake, win ? stake * goal : 0);
      });
      update();
    }
  });
})();
