window.G = window.G || {};

G.ui = (function () {
  var cleanup = null;
  var sounds = {
    click: 'assets/audio/click.wav',
    win: 'assets/audio/win.wav',
    lose: 'assets/audio/lose.wav',
    coin: 'assets/audio/coin.wav'
  };
  var tableImage = 'assets/images/table.svg';
  var chipIcon = 'assets/icons/chip.svg';

  function el(tag, cls, html) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (html !== undefined) node.innerHTML = html;
    return node;
  }

  function button(label, cls, onClick) {
    var b = el('button', 'btn ' + (cls || ''), label);
    b.type = 'button';
    b.addEventListener('click', onClick);
    return b;
  }

  function money(v) {
    return v.toLocaleString('ru-RU', { maximumFractionDigits: 2 }) + '$';
  }

  function sound(name) {
    if (!G.state.data.sound) return;
    try {
      var p = new Audio(sounds[name]).play();
      if (p) p.catch(function () {});
    } catch (e) {}
  }

  function toast(text, kind) {
    var old = document.querySelector('.toast');
    if (old) old.remove();
    var t = el('div', 'toast ' + (kind || ''), text);
    t.setAttribute('role', 'status');
    document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 2200);
  }

  function screen(title, back) {
    if (cleanup) { var fn = cleanup; cleanup = null; fn(); }
    var app = document.getElementById('app');
    app.innerHTML = '';
    var wrap = el('div', 'screen');
    var head = el('header', 'topbar');
    if (back) {
      var b = button('<svg viewBox="0 0 24 24"><path d="M19 12H5m6-7-7 7 7 7"/></svg>', 'icon-btn', back);
      b.setAttribute('aria-label', 'Назад');
      head.appendChild(b);
    } else {
      head.appendChild(el('img', 'logo')).src = chipIcon;
    }
    head.appendChild(el('h1', '', title));
    head.appendChild(el('div', 'balance', 'Баланс: <b data-balance>' + money(G.state.data.balance) + '</b>'));
    wrap.appendChild(head);
    app.appendChild(wrap);
    window.scrollTo(0, 0);
    return wrap;
  }

  G.state.subscribe(function () {
    document.querySelectorAll('[data-balance]').forEach(function (n) {
      n.textContent = money(G.state.data.balance);
    });
  });

  function menu() {
    var s = screen('Gamble');
    var box = s.appendChild(el('div', 'menu'));
    box.appendChild(el('img', 'hero')).src = tableImage;
    box.appendChild(button('Выбрать игру', 'gold', function () { G.app.go('select'); }));
    box.appendChild(button('Заработок / В долг', '', function () { G.app.go('earn'); }));
    box.appendChild(button('Правила', '', function () { G.app.go('rules'); }));
    var foot = s.appendChild(el('footer', 'footer'));
    var debt = G.state.debt();
    foot.appendChild(el('span', '', debt > 0 ? 'Долг к возврату: <b data-debt>' + money(debt) + '</b>' : 'Долгов нет'));
    var snd = button('', 'small', function () {
      G.state.toggleSound();
      snd.textContent = G.state.data.sound ? 'Звук: вкл' : 'Звук: выкл';
    });
    snd.textContent = G.state.data.sound ? 'Звук: вкл' : 'Звук: выкл';
    foot.appendChild(snd);
  }

  function select() {
    var s = screen('Выбор игры', function () { G.app.go('menu'); });
    var grid = s.appendChild(el('div', 'cards'));
    G.games.list.forEach(function (game) {
      var card = button('', 'card', function () { G.app.go('game', game.id); });
      card.innerHTML = '<svg viewBox="0 0 24 24">' + game.icon + '</svg><span><b>' + game.name + '</b><small>' + game.desc + '</small></span>';
      grid.appendChild(card);
    });
  }

  function ruleList(items) {
    return '<ul>' + items.map(function (r) { return '<li>' + r + '</li>'; }).join('') + '</ul>';
  }

  function rules() {
    var s = screen('Правила', function () { G.app.go('menu'); });
    var box = s.appendChild(el('div', 'rules'));
    var earn = el('details', 'panel', '<summary>Заработок и долг</summary>' + ruleList([
      'Каждый нажатый круг даёт ровно 5$.',
      'Доступные займы: 500$, 1000$ и 5000$.',
      'К возврату — двойная сумма займа.',
      'Каждые 3 минуты долг растёт на 1% от суммы займа.',
      'Долг можно погашать полностью или частями.'
    ]));
    box.appendChild(earn);
    G.games.list.forEach(function (game) {
      box.appendChild(el('details', 'panel', '<summary>' + game.name + '</summary>' + ruleList(game.rules)));
    });
  }

  function openGame(game) {
    var s = screen(game.name, function () { G.app.go('select'); });
    var stage = s.appendChild(el('section', 'panel stage'));
    var message = s.appendChild(el('div', 'message', '&nbsp;'));
    message.setAttribute('role', 'status');
    var settings = s.appendChild(el('div', 'settings'));
    var betRow = s.appendChild(el('div', 'bet-row', '<label for="bet">Ставка, $</label>'));
    var input = el('input');
    input.id = 'bet';
    input.type = 'number';
    input.min = '1';
    input.step = '1';
    input.inputMode = 'decimal';
    input.value = G.state.data.bet;
    betRow.appendChild(input);
    function setBet(v) {
      input.value = Math.max(1, Math.floor(v * 100) / 100);
      G.state.setBet(+input.value);
    }
    input.addEventListener('change', function () { setBet(+input.value || 1); });
    betRow.appendChild(button('½', 'small', function () { setBet(+input.value / 2); }));
    betRow.appendChild(button('×2', 'small', function () { setBet(+input.value * 2); }));
    betRow.appendChild(button('Макс', 'small', function () { setBet(G.state.data.balance); }));
    var actions = s.appendChild(el('div', 'actions'));
    var help = s.appendChild(el('details', 'panel', '<summary>Правила игры</summary>' + ruleList(game.rules)));
    help.classList.add('help');

    var timers = [];
    var pending = [];
    var alive = true;
    var locked = false;

    function applyLock() {
      s.querySelectorAll('.bet-row input, .bet-row button, .settings button, .settings input, .settings select')
        .forEach(function (n) { n.disabled = locked; });
    }

    var ctx = {
      stage: stage,
      settings: settings,
      actions: actions,
      betRow: betRow,
      get alive() { return alive; },
      getBet: function () { return Math.floor((+input.value || 0) * 100) / 100; },
      // Списывает ставку; возвращает сумму или null
      takeBet: function (amount) {
        var bet = amount === undefined ? ctx.getBet() : amount;
        if (!(bet >= 1)) { toast('Минимальная ставка — 1$'); return null; }
        if (!G.state.spend(bet)) { toast('Недостаточно средств. Откройте «Заработок / В долг» в меню.', 'bad'); return null; }
        if (amount === undefined) G.state.setBet(bet);
        sound('click');
        return bet;
      },
      settle: function (stake, payout, note) {
        payout = Math.round(payout * 100) / 100;
        if (payout > 0) G.state.add(payout);
        G.state.setResult({ game: game.id, stake: stake, payout: payout });
        var x = 'x' + +(payout / stake).toFixed(2);
        var text, kind = '';
        if (payout > stake) { text = 'Выигрыш ' + money(payout) + ' (' + x + ')'; kind = 'good'; sound('win'); }
        else if (payout === stake) { text = 'Возврат ставки ' + money(payout); }
        else if (payout > 0) { text = 'Возвращено ' + money(payout) + ' (' + x + ')'; sound('coin'); }
        else { text = 'Проигрыш ' + money(stake); kind = 'bad'; sound('lose'); }
        ctx.message((note ? note + ' · ' : '') + text, kind);
      },
      message: function (text, kind) {
        message.className = 'message ' + (kind || '');
        message.textContent = text;
      },
      lock: function (value) { locked = value; applyLock(); },
      button: function (label, cls, fn) {
        return actions.appendChild(button(label, cls, fn));
      },
      // Группа переключателей в панели настроек
      choice: function (label, options, initial, onChange) {
        var row = settings.appendChild(el('div', 'choice', label ? '<span>' + label + '</span>' : ''));
        var api = { value: initial };
        var buttons = options.map(function (o) {
          var b = button(o[1], 'small', function () { api.set(o[0]); if (onChange) onChange(o[0]); });
          row.appendChild(b);
          return b;
        });
        api.set = function (v) {
          api.value = v;
          buttons.forEach(function (b, i) { b.classList.toggle('active', options[i][0] === v); });
        };
        api.set(initial);
        return api;
      },
      field: function (label, value, attrs) {
        var row = settings.appendChild(el('label', 'field', '<span>' + label + '</span>'));
        var f = row.appendChild(el('input'));
        f.type = 'number';
        f.value = value;
        Object.keys(attrs || {}).forEach(function (k) { f.setAttribute(k, attrs[k]); });
        return f;
      },
      timeout: function (fn, ms) { timers.push(setTimeout(fn, ms)); },
      interval: function (fn, ms) {
        var id = setInterval(fn, ms);
        timers.push(id);
        return id;
      },
      // Отложенный расчёт: выполнится по таймеру или сразу при выходе из игры
      defer: function (ms, fn) {
        var done = false;
        var run = function () { if (!done) { done = true; fn(); } };
        pending.push(run);
        ctx.timeout(run, ms);
      },
      onLeave: function (fn) { pending.push(fn); }
    };

    cleanup = function () {
      alive = false;
      // Сначала завершаются самые поздние действия, затем общий расчёт раунда
      pending.slice().reverse().forEach(function (fn) { fn(); });
      timers.forEach(function (id) { clearTimeout(id); clearInterval(id); });
    };
    game.mount(ctx);
  }

  return {
    el: el, button: button, money: money, sound: sound, toast: toast, screen: screen,
    menu: menu, select: select, rules: rules, openGame: openGame
  };
})();
