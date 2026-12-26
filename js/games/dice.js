(function () {
  G.games.register({
    id: 'dice',
    name: 'Dice (Кости)',
    desc: 'Больше или меньше выбранного порога',
    icon: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8 8h.01M16 8h.01M12 12h.01M8 16h.01M16 16h.01"/>',
    rules: [
      'Выпадает число от 0.00 до 100.00.',
      'Выберите порог и направление: Over (выше) или Under (ниже).',
      'Множитель равен 99% / шанс выигрыша.',
      'RTP 99%.'
    ],
    mount: function (ctx) {
      var el = G.ui.el;
      var result = ctx.stage.appendChild(el('div', 'big', '50.00'));
      var info = ctx.stage.appendChild(el('div', 'muted'));
      var slider = ctx.stage.appendChild(el('input'));
      slider.type = 'range';
      slider.min = 2; slider.max = 98; slider.step = 0.01; slider.value = 50;
      slider.setAttribute('aria-label', 'Порог');
      var direction = ctx.choice('Направление', [['over', 'Over (больше)'], ['under', 'Under (меньше)']], 'over', update);
      var threshold = ctx.field('Порог', '50.00', { min: 0.01, max: 99.99, step: 0.01 });

      // Числа считаются в сотых долях: 0…10000
      function odds() {
        var t = Math.round(+threshold.value * 100) || 0;
        var wins = direction.value === 'over' ? 10000 - t : t;
        var chance = wins / 10001;
        return { t: t, chance: chance, mult: Math.floor(0.99 / chance * 10000) / 10000, ok: chance >= 0.00009 && chance <= 0.981 };
      }

      function update() {
        var o = odds();
        info.textContent = o.ok ? 'Шанс ' + (o.chance * 100).toFixed(2) + '% · Множитель x' + o.mult.toFixed(2) : 'Шанс должен быть от 0.01% до 98%';
      }

      slider.addEventListener('input', function () { threshold.value = (+slider.value).toFixed(2); update(); });
      threshold.addEventListener('input', function () { slider.value = threshold.value; update(); });

      ctx.button('Бросить', 'gold', function () {
        var o = odds();
        if (!o.ok) { G.ui.toast('Измените порог'); return; }
        var stake = ctx.takeBet();
        if (stake === null) return;
        var roll = G.util.int(10001);
        var win = direction.value === 'over' ? roll > o.t : roll < o.t;
        result.textContent = (roll / 100).toFixed(2);
        result.className = 'big' + (win ? '' : ' bad');
        ctx.settle(stake, win ? stake * o.mult : 0);
      });
      update();
    }
  });
})();
