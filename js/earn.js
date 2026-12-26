window.G = window.G || {};

G.earn = {
  open: function () {
    var ui = G.ui, state = G.state;
    var s = ui.screen('Заработок', function () { G.app.go('menu'); });
    state.accrue();

    var field = s.appendChild(ui.el('section', 'panel circles'));
    s.appendChild(ui.el('div', 'message', 'Нажатие: +5$'));

    function spawn() {
      var c = ui.button('+5$', 'circle', function (e) {
        if (c.disabled) return;
        c.disabled = true;
        state.add(5);
        ui.sound('coin');
        c.remove();
        spawn();
        e.preventDefault();
      });
      c.style.left = 'calc(' + Math.random() + ' * (100% - 72px))';
      c.style.top = 'calc(' + Math.random() + ' * (100% - 72px))';
      field.appendChild(c);
    }
    spawn(); spawn(); spawn();

    var info = s.appendChild(ui.el('div', 'panel debt-info'));
    var row = s.appendChild(ui.el('div', 'actions'));
    var panel = s.appendChild(ui.el('div', 'panel loan-panel'));
    panel.hidden = true;
    var mode = null;

    function renderInfo() {
      var debt = state.debt();
      info.innerHTML = '<div>Баланс<b>' + ui.money(state.data.balance) + '</b></div>' +
        '<div>Долг<b>' + ui.money(state.borrowed()) + '</b></div>' +
        '<div>К возврату<b>' + ui.money(debt) + '</b></div>';
    }

    function show(next) {
      mode = mode === next ? null : next;
      panel.hidden = !mode;
      panel.innerHTML = '';
      if (mode === 'loan') {
        panel.appendChild(ui.el('p', '', 'Сумма займа (вернуть вдвое больше)'));
        var amounts = panel.appendChild(ui.el('div', 'actions'));
        [500, 1000, 5000].forEach(function (a) {
          amounts.appendChild(ui.button(a + '$', 'gold', function () {
            state.takeLoan(a);
            ui.sound('coin');
            ui.toast('Получено ' + ui.money(a) + '. К возврату ' + ui.money(a * 2), 'good');
            renderInfo();
            show('loan');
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
          ui.toast('Погашено ' + ui.money(paid), 'good');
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

    state.earnRefresh = renderInfo;
    if (!state.earnSubscribed) {
      state.earnSubscribed = true;
      state.subscribe(function () { if (state.earnRefresh) state.earnRefresh(); });
    }
  }
};
