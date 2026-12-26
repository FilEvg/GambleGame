(function () {
  G.games.register({
    id: 'limbo',
    name: 'Limbo (Лимбо)',
    desc: 'Задайте цель и получите мгновенный результат',
    cat: 'fast',
    color: '#22d3ee',
    icon: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    rules: [
      'Задайте целевой множитель от x1.01 до x1000.',
      'Если результат не меньше цели, выплата равна ставке × цель.',
      'Шанс выигрыша равен 99% / цель.',
      'RTP 99%.'
    ],
    mount: function (ctx) {
      var el = G.ui.el;
      var goalInfo = ctx.stage.appendChild(el('div', 'target-pill'));
      var result = ctx.stage.appendChild(el('div', 'big huge', 'x1.00'));
      var info = ctx.stage.appendChild(el('div', 'muted'));
      var input = ctx.field('Цель, x', 2, { min: 1.01, max: 1000, step: 0.01 });
      var preset = ctx.choice('', [[1.5, 'x1.5'], [2, 'x2'], [5, 'x5'], [10, 'x10'], [100, 'x100']], 2, function (v) { input.value = v; update(); });
      var busy = false;

      function target() { return Math.max(1.01, Math.min(1000, G.util.floor2(+input.value || 2))); }
      function update() {
        preset.set(target());
        goalInfo.textContent = 'Цель x' + target().toFixed(2);
        info.textContent = 'Шанс ' + (99 / target()).toFixed(3) + '%';
      }
      input.addEventListener('input', update);
      input.addEventListener('change', function () { input.value = target(); });

      var play = ctx.button('Играть', 'gold', function () {
        if (busy) return;
        var stake = ctx.takeBet();
        if (stake === null) return;
        busy = true; play.disabled = true; ctx.lock(true);
        var goal = target();
        var value = Math.max(1, G.util.floor2(0.99 / (1 - G.util.random())));
        var win = value >= goal;
        result.className = 'big huge';
        // Счётчик растёт по экспоненте, чтобы большие множители читались
        ctx.tween(500, function (p) {
          result.textContent = 'x' + Math.pow(value, G.util.easeOut(p)).toFixed(2);
        });
        ctx.defer(550, function () {
          result.textContent = 'x' + value.toFixed(2);
          result.className = 'big huge stamp ' + (win ? 'good' : 'bad');
          ctx.settle(stake, win ? stake * goal : 0);
          busy = false; play.disabled = false; ctx.lock(false);
        });
      });
      update();
    }
  });
})();
