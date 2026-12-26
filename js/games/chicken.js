(function () {
  var STEPS = 20;
  var levels = { easy: 0.79, mid: 0.75, hard: 0.71 };

  G.games.register({
    id: 'chicken',
    name: 'Chicken Road (Дорога)',
    desc: 'Шаг за шагом через опасную дорогу',
    icon: '<path d="M7 3 3 21M17 3l4 18M12 4v3m0 4v3m0 4v3"/>',
    rules: [
      'Сделайте ставку и двигайте курицу по клеткам.',
      'Каждый успешный шаг увеличивает множитель, после него можно забрать выигрыш.',
      'Клетка-ловушка — потеря ставки.',
      'Дорога из 20 клеток; чем выше сложность, тем чаще ловушки и больше множитель.',
      'RTP 97%.'
    ],
    mount: function (ctx) {
      var el = G.ui.el;
      var road = ctx.stage.appendChild(el('div', 'road'));
      var level = ctx.choice('Сложность', [['easy', 'Лёгкая'], ['mid', 'Средняя'], ['hard', 'Сложная']], 'easy', build);
      var active = false, stake = 0, step = 0;

      function mult(n) { return G.util.floor2(0.97 / Math.pow(levels[level.value], n)); }

      function build() {
        step = 0;
        road.innerHTML = '<div class="lane"><b>🐔</b>Старт</div>';
        for (var i = 1; i <= STEPS; i++) road.appendChild(el('div', 'lane', '<b></b>x' + mult(i).toFixed(2)));
        road.scrollLeft = 0;
      }

      var start = ctx.button('Старт', 'gold', function () {
        stake = ctx.takeBet();
        if (stake === null) return;
        build();
        active = true;
        ctx.message('Сделайте первый шаг');
        update();
      });
      var go = ctx.button('Шаг вперёд', '', function () {
        if (!active) return;
        var lanes = road.children;
        lanes[step].querySelector('b').textContent = '';
        step++;
        var lane = lanes[step];
        road.scrollLeft = lane.offsetLeft - road.offsetLeft - road.clientWidth / 2 + 36;
        if (G.util.random() >= levels[level.value]) {
          lane.classList.add('mine');
          lane.querySelector('b').textContent = '🚗';
          finish(0);
          return;
        }
        lane.classList.add('safe');
        lane.querySelector('b').textContent = '🐔';
        G.ui.sound('click');
        if (step === STEPS) finish(stake * mult(step));
        else { ctx.message('Множитель x' + mult(step).toFixed(2), 'good'); update(); }
      });
      var cash = ctx.button('Забрать', 'gold', function () { if (active && step) finish(stake * mult(step)); });

      function update() {
        start.disabled = active;
        go.disabled = !active;
        cash.disabled = !active || !step;
        ctx.lock(active);
      }

      function finish(payout) {
        active = false;
        update();
        ctx.settle(stake, payout);
      }

      ctx.onLeave(function () { if (active) finish(step ? stake * mult(step) : stake); });
      build();
      update();
    }
  });
})();
