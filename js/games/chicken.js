(function () {
  var STEPS = 20;
  var levels = { easy: 0.79, mid: 0.75, hard: 0.71 };

  G.games.register({
    id: 'chicken',
    name: 'Chicken Road (Дорога)',
    desc: 'Шаг за шагом через опасную дорогу',
    cat: 'risk',
    color: '#f59e0b',
    icon: '<path d="M7 3 3 21M17 3l4 18M12 4v3m0 4v3m0 4v3"/>',
    rules: [
      'Сделайте ставку и двигайте курицу по клеткам.',
      'Каждый успешный шаг увеличивает множитель, после него можно забрать выигрыш.',
      'Если на клетке проезжает машина — потеря ставки.',
      'Дорога из 20 клеток. Шанс пройти шаг: лёгкая — 79%, средняя — 75%, сложная — 71%.',
      'RTP 97%.'
    ],
    mount: function (ctx) {
      var el = G.ui.el;
      var road = ctx.stage.appendChild(el('div', 'road'));
      var info = ctx.stage.appendChild(el('div', 'muted'));
      var level = ctx.choice('Сложность', [['easy', 'Лёгкая'], ['mid', 'Средняя'], ['hard', 'Сложная']], 'easy', build);
      var active = false, stake = 0, step = 0;

      function mult(n) { return G.util.floor2(0.97 / Math.pow(levels[level.value], n)); }

      function build() {
        step = 0;
        road.innerHTML = '<div class="lane start"><b>' + G.art.chicken + '</b><em>Старт</em></div>';
        for (var i = 1; i <= STEPS; i++) road.appendChild(el('div', 'lane', '<b></b><em>x' + mult(i).toFixed(2) + '</em>'));
        road.scrollLeft = 0;
        info.textContent = 'Шанс шага: ' + Math.round(levels[level.value] * 100) + '% · конец дороги x' + mult(STEPS).toFixed(2);
      }

      var start = ctx.button('Старт', 'gold', function () {
        stake = ctx.takeBet();
        if (stake === null) return;
        build();
        active = true;
        ctx.message('Сделайте первый шаг');
        update();
      });
      var go = ctx.button('Шаг вперёд →', '', function () {
        if (!active) return;
        var lanes = road.children;
        lanes[step].querySelector('b').innerHTML = '';
        lanes[step].classList.remove('here');
        step++;
        var lane = lanes[step];
        road.scrollTo({ left: lane.offsetLeft - road.clientWidth / 2 + lane.clientWidth / 2, behavior: 'smooth' });
        if (G.util.random() >= levels[level.value]) {
          lane.classList.add('mine');
          lane.querySelector('b').innerHTML = '<span class="victim">' + G.art.chicken + '</span><span class="car">' + G.art.car + '</span>';
          finish(0);
          return;
        }
        lane.classList.add('safe', 'here');
        lane.querySelector('b').innerHTML = '<span class="hop">' + G.art.chicken + '</span>';
        G.ui.sound('coin');
        if (step === STEPS) finish(stake * mult(step));
        else { ctx.message('Множитель x' + mult(step).toFixed(2), 'good'); update(); }
      });
      var cash = ctx.button('Забрать', 'gold', function () { if (active && step) finish(stake * mult(step)); });

      function update() {
        start.disabled = active;
        go.disabled = !active;
        cash.disabled = !active || !step;
        cash.textContent = active && step ? 'Забрать ' + G.ui.money(Math.round(stake * mult(step) * 100) / 100) : 'Забрать';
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
