(function () {
  G.games.register({
    id: 'dice',
    name: 'Dice (Кости)',
    desc: 'Больше или меньше выбранного порога',
    cat: 'fast',
    color: '#3b82f6',
    icon: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8 8h.01M16 8h.01M12 12h.01M8 16h.01M16 16h.01"/>',
    rules: [
      'Выпадает число от 0.00 до 100.00.',
      'Выберите порог и направление: Over (выше порога) или Under (ниже порога).',
      'Зелёная часть шкалы — выигрышная зона.',
      'Множитель равен 99% / шанс выигрыша: чем меньше шанс, тем больше выплата.',
      'RTP 99%.'
    ],
    mount: function (ctx) {
      var el = G.ui.el;
      var result = ctx.stage.appendChild(el('div', 'big', '50.00'));
      var info = ctx.stage.appendChild(el('div', 'muted'));
      var wrap = ctx.stage.appendChild(el('div', 'dice-track'));
      var marker = wrap.appendChild(el('div', 'dice-marker'));
      var slider = wrap.appendChild(el('input'));
      slider.type = 'range';
      slider.min = 2; slider.max = 98; slider.step = 0.01; slider.value = 50;
      slider.setAttribute('aria-label', 'Порог');
      wrap.appendChild(el('div', 'scale', '<span>0</span><span>25</span><span>50</span><span>75</span><span>100</span>'));
      var direction = ctx.choice('Направление', [['over', 'Over (больше)'], ['under', 'Under (меньше)']], 'over', update);
      var threshold = ctx.field('Порог', '50.00', { min: 0.01, max: 99.99, step: 0.01 });
      var busy = false, shown = 50;

      // Числа считаются в сотых долях: 0…10000
      function odds() {
        var t = Math.round(+threshold.value * 100) || 0;
        var wins = direction.value === 'over' ? 10000 - t : t;
        var chance = wins / 10001;
        return { t: t, chance: chance, mult: Math.floor(0.99 / chance * 10000) / 10000, ok: chance >= 0.00009 && chance <= 0.981 };
      }

      function update() {
        var o = odds();
        info.innerHTML = o.ok
          ? 'Шанс <b class="gold-text">' + (o.chance * 100).toFixed(2) + '%</b> · множитель <b class="gold-text">x' + o.mult.toFixed(2) + '</b>'
          : 'Шанс должен быть от 0.01% до 98%';
        var pct = Math.max(0, Math.min(100, o.t / 100)) + '%';
        var a = direction.value === 'over' ? '#7f2d2d' : '#16a34a';
        var b = direction.value === 'over' ? '#16a34a' : '#7f2d2d';
        slider.style.background = 'linear-gradient(90deg,' + a + ' ' + pct + ',' + b + ' ' + pct + ')';
      }

      slider.addEventListener('input', function () { threshold.value = (+slider.value).toFixed(2); update(); });
      threshold.addEventListener('input', function () { slider.value = threshold.value; update(); });

      var play = ctx.button('Бросить', 'gold', function () {
        if (busy) return;
        var o = odds();
        if (!o.ok) { G.ui.toast('Измените порог'); return; }
        var stake = ctx.takeBet();
        if (stake === null) return;
        busy = true; play.disabled = true; slider.disabled = true; ctx.lock(true);
        var roll = G.util.int(10001);
        var win = direction.value === 'over' ? roll > o.t : roll < o.t;
        var from = shown, to = roll / 100;
        shown = to;
        result.className = 'big';
        marker.className = 'dice-marker on';
        marker.style.left = to + '%';
        ctx.tween(550, function (p) {
          result.textContent = (from + (to - from) * G.util.easeOut(p)).toFixed(2);
        });
        ctx.defer(600, function () {
          result.textContent = to.toFixed(2);
          result.className = 'big ' + (win ? 'good' : 'bad');
          marker.className = 'dice-marker on ' + (win ? 'good' : 'bad');
          marker.textContent = to.toFixed(2);
          ctx.settle(stake, win ? stake * o.mult : 0);
          busy = false; play.disabled = false; slider.disabled = false; ctx.lock(false);
        });
      });
      update();
    }
  });
})();
