window.G = window.G || {};

G.earn = {
  open: function () {
    var ui = G.ui, state = G.state;
    var s = ui.screen('Заработок', function () { G.app.go('menu'); });
    state.accrue();

    var layout = s.appendChild(ui.el('div', 'game-layout'));
    var play = layout.appendChild(ui.el('div', 'play'));
    var side = layout.appendChild(ui.el('div', 'side'));
    var field = play.appendChild(ui.el('section', 'panel circles'));
    var message = play.appendChild(ui.el('div', 'message', 'Нажатие: +5$'));
    var earned = 0;

    function place(c) {
      var others = [].slice.call(field.querySelectorAll('.circle')).filter(function (n) { return n !== c; });
      var x, y, tries = 0;
      // Новый круг не накрывает остальные
      do {
        x = Math.random(); y = Math.random(); tries++;
      } while (tries < 30 && others.some(function (o) {
        var dx = (x - o._x) * (field.clientWidth - 76), dy = (y - o._y) * (field.clientHeight - 76);
        return Math.sqrt(dx * dx + dy * dy) < 86;
      }));
      c._x = x; c._y = y;
      c.style.left = 'calc(' + x + ' * (100% - 76px))';
      c.style.top = 'calc(' + y + ' * (100% - 76px))';
    }

    function spawn() {
      var c = ui.button('+5$', 'circle', function (e) {
        e.preventDefault();
        if (c.disabled) return;
        c.disabled = true;
        state.add(5);
        earned += 5;
        ui.sound('coin');
        var f = field.appendChild(ui.el('span', 'float good small-float', '+5$'));
        f.style.left = c.style.left;
        f.style.top = c.style.top;
        setTimeout(function () { f.remove(); }, 800);
        message.textContent = 'Заработано за визит: ' + ui.money(earned);
        c.remove();
        spawn();
      });
      field.appendChild(c);
      place(c);
    }
    spawn(); spawn(); spawn();

    var info = side.appendChild(ui.el('div', 'panel debt-info'));
    var timer = side.appendChild(ui.el('div', 'muted center'));
    var row = side.appendChild(ui.el('div', 'actions'));
    var panel = side.appendChild(ui.el('div', 'panel loan-panel'));
    panel.hidden = true;
    var mode = null;

    function renderInfo() {
      var debt = state.debt();
      info.innerHTML = '<div>Баланс<b>' + ui.money(state.data.balance) + '</b></div>' +
        '<div>Долг<b>' + ui.money(state.borrowed()) + '</b></div>' +
        '<div>К возврату<b class="' + (debt ? 'bad' : '') + '">' + ui.money(debt) + '</b></div>';
      renderTimer();
    }

    function renderTimer() {
      var ms = state.nextAccrual();
      if (ms === null) { timer.textContent = ''; return; }
      var sec = Math.ceil(ms / 1000);
      timer.textContent = 'Следующее начисление по долгу через ' + Math.floor(sec / 60) + ':' + ('0' + sec % 60).slice(-2);
    }

    function show(next) {
      mode = mode === next ? null : next;
      panel.hidden = !mode;
      panel.innerHTML = '';
      if (mode === 'loan') {
        panel.appendChild(ui.el('p', '', 'Сумма займа (вернуть вдвое больше)'));
        var amounts = panel.appendChild(ui.el('div', 'actions'));
        [500, 1000, 5000].forEach(function (a) {
          amounts.appendChild(ui.button(a + '$<small>вернуть ' + a * 2 + '$</small>', 'gold', function () {
            state.takeLoan(a);
            ui.sound('coin');
            ui.toast('Получено ' + ui.money(a) + '. К возврату ' + ui.money(a * 2), 'good');
            renderInfo();
          }));
        });
      }
      if (mode === 'repay') {
        if (!state.debt()) { panel.appendChild(ui.el('p', '', 'Долгов нет')); return; }
        var label = panel.appendChild(ui.el('label', 'field', '<span>Сумма погашения, $</span>'));
        var input = label.appendChild(ui.el('input'));
        input.type = 'number';
        input.min = '0.01';
        input.step = '0.01';
        input.value = Math.min(state.debt(), state.data.balance);
        var buttons = panel.appendChild(ui.el('div', 'actions'));
        var pay = function (amount) {
          var paid = state.repay(amount);
          if (!paid) { ui.toast('Нечем погасить: проверьте сумму и баланс', 'bad'); return; }
          ui.sound('coin');
          ui.toast('Погашено ' + ui.money(paid), 'good');
          if (!state.debt()) ui.confetti(50);
          renderInfo();
          mode = null;
          show('repay');
        };
        buttons.appendChild(ui.button('Вернуть', 'gold', function () { pay(+input.value); }));
        buttons.appendChild(ui.button('Всё доступное', '', function () { pay(state.debt()); }));
      }
    }

    row.appendChild(ui.button('В долг', 'gold', function () { show('loan'); }));
    row.appendChild(ui.button('Вернуть долг', '', function () { show('repay'); }));
    renderInfo();

    var tick = setInterval(function () {
      if (!document.contains(timer)) { clearInterval(tick); return; }
      renderTimer();
    }, 1000);

    state.earnRefresh = function () { if (document.contains(info)) renderInfo(); };
    if (!state.earnSubscribed) {
      state.earnSubscribed = true;
      state.subscribe(function () { if (state.earnRefresh) state.earnRefresh(); });
    }
  }
};
