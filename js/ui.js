window.G = window.G || {};

G.ui = (function () {
  var cleanup = null;
  var closeModal = null;
  var sounds = {
    click: 'assets/audio/click.wav',
    win: 'assets/audio/win.wav',
    lose: 'assets/audio/lose.wav',
    coin: 'assets/audio/coin.wav',
    big: 'assets/audio/big.wav',
    tick: 'assets/audio/tick.wav',
    card: 'assets/audio/card.wav'
  };
  var tableImage = 'assets/images/table.svg';
  var chipIcon = 'assets/icons/chip.svg';
  var audioCache = {};
  var lastPlayed = {};
  var filter = 'all';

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

  function icon(body) {
    return '<svg class="i" viewBox="0 0 24 24" aria-hidden="true">' + body + '</svg>';
  }

  function money(v) {
    return v.toLocaleString('ru-RU', { maximumFractionDigits: 2 }) + '$';
  }

  function sound(name) {
    if (!G.state.data.sound) return;
    var now = Date.now();
    if (now - (lastPlayed[name] || 0) < 45) return;
    lastPlayed[name] = now;
    try {
      var base = audioCache[name] || (audioCache[name] = new Audio(sounds[name]));
      var a = base.cloneNode();
      a.volume = name === 'tick' ? 0.35 : 0.6;
      var p = a.play();
      if (p) p.catch(function () {});
    } catch (e) {}
  }

  function toast(text, kind) {
    var old = document.querySelector('.toast');
    if (old) old.remove();
    var t = el('div', 'toast ' + (kind || ''), text);
    t.setAttribute('role', 'status');
    document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 2400);
  }

  function confetti(count) {
    var layer = document.body.appendChild(el('div', 'confetti'));
    var colors = ['#f6d365', '#ff6b6b', '#4ade80', '#60a5fa', '#f472b6', '#fff'];
    for (var i = 0; i < count; i++) {
      var p = layer.appendChild(el('i'));
      p.style.left = Math.random() * 100 + '%';
      p.style.background = colors[i % colors.length];
      p.style.animationDelay = Math.random() * 0.35 + 's';
      p.style.animationDuration = 1.3 + Math.random() * 1.1 + 's';
      p.style.setProperty('--dx', (Math.random() * 160 - 80) + 'px');
      p.style.setProperty('--rot', (Math.random() * 900 - 450) + 'deg');
    }
    setTimeout(function () { layer.remove(); }, 2900);
  }

  function bigWin(amount, mult) {
    var old = document.querySelector('.bigwin');
    if (old) old.remove();
    var box = document.body.appendChild(el('div', 'bigwin',
      '<div><small>' + (mult >= 50 ? 'МЕГА ВЫИГРЫШ' : 'КРУПНЫЙ ВЫИГРЫШ') + '</small>' +
      '<b>' + money(amount) + '</b><span>x' + +mult.toFixed(2) + '</span></div>'));
    setTimeout(function () { box.remove(); }, 2300);
  }

  // Плавное изменение числа в элементе
  function countTo(node, value) {
    var from = node._value === undefined ? value : node._value;
    node._value = value;
    cancelAnimationFrame(node._raf);
    if (from === value) { node.textContent = money(value); return; }
    node.classList.remove('up', 'down');
    void node.offsetWidth;
    node.classList.add(value > from ? 'up' : 'down');
    var began = performance.now();
    (function frame(now) {
      var p = Math.max(0, Math.min(1, ((now || began) - began) / 450));
      var v = from + (value - from) * G.util.easeOut(p);
      node.textContent = money(p === 1 ? value : Math.round(v));
      if (p < 1) node._raf = requestAnimationFrame(frame);
    })();
  }

  function leave() {
    if (closeModal) closeModal();
    if (cleanup) { var fn = cleanup; cleanup = null; fn(); }
  }

  function screen(title, back, cls) {
    leave();
    document.querySelectorAll('.bigwin, .confetti').forEach(function (n) { n.remove(); });
    var app = document.getElementById('app');
    app.innerHTML = '';
    var wrap = el('div', 'screen ' + (cls || ''));
    var head = el('header', 'topbar');
    if (back) {
      var b = button(icon('<path d="M19 12H5m6-7-7 7 7 7"/>'), 'icon-btn', function () { sound('click'); back(); });
      b.setAttribute('aria-label', 'Назад');
      head.appendChild(b);
    } else {
      var logo = head.appendChild(el('img', 'logo'));
      logo.src = chipIcon;
      logo.alt = '';
    }
    head.appendChild(el('h1', '', title));
    var bal = head.appendChild(el('div', 'balance', '<span>Баланс</span><b data-balance></b>'));
    countTo(bal.querySelector('b'), G.state.data.balance);
    wrap.appendChild(head);
    app.appendChild(wrap);
    window.scrollTo(0, 0);
    return wrap;
  }

  G.state.subscribe(function () {
    document.querySelectorAll('[data-balance]').forEach(function (n) {
      if (n._value !== G.state.data.balance) countTo(n, G.state.data.balance);
    });
  });

  function resetGame() {
    G.state.reset();
    filter = 'all';
    lastPlayed = {};
    menu();
    sound('click');
    toast('Игра сброшена к начальному состоянию');
  }

  function confirmReset() {
    if (closeModal) closeModal();
    var prevFocus = document.activeElement;
    var backdrop = el('div', 'modal-backdrop');
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('aria-labelledby', 'reset-title');
    var box = backdrop.appendChild(el('div', 'panel modal',
      '<h2 id="reset-title">Сбросить игру?</h2>' +
      '<p class="muted">Баланс, займы, статистика, ставка и настройки звука вернутся к исходному состоянию, как при первом запуске.</p>'));
    var actions = box.appendChild(el('div', 'actions'));

    function close(restoreFocus) {
      document.removeEventListener('keydown', onKey);
      closeModal = null;
      backdrop.remove();
      if (restoreFocus && prevFocus && document.contains(prevFocus)) prevFocus.focus();
    }

    function onKey(e) {
      if (e.key === 'Escape') { e.preventDefault(); close(true); }
    }

    closeModal = function () { close(false); };
    var cancel = button('Отмена', '', function () { sound('click'); close(true); });
    var confirm = button('Сбросить', 'danger', function () {
      close(false);
      resetGame();
    });
    actions.appendChild(cancel);
    actions.appendChild(confirm);
    backdrop.addEventListener('click', function (e) { if (e.target === backdrop) close(true); });
    document.addEventListener('keydown', onKey);
    document.body.appendChild(backdrop);
    cancel.focus();
  }

  function menu() {
    var s = screen('Gamble', null, 'menu-screen');
    var layout = s.appendChild(el('div', 'menu-layout'));
    var hero = layout.appendChild(el('div', 'hero'));
    var img = hero.appendChild(el('img'));
    img.src = tableImage;
    img.alt = '';
    var box = layout.appendChild(el('div', 'menu'));
    box.appendChild(button(icon('<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>') + 'Выбрать игру', 'gold shine', function () { sound('click'); G.app.go('select'); }));
    box.appendChild(button(icon('<circle cx="12" cy="12" r="9"/><path d="M12 7v10m3-8H10.5a2 2 0 0 0 0 4h3a2 2 0 0 1 0 4H9"/>') + 'Заработок / В долг', '', function () { sound('click'); G.app.go('earn'); }));
    box.appendChild(button(icon('<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM8 8h7m-7 4h7"/>') + 'Правила', '', function () { sound('click'); G.app.go('rules'); }));
    var st = G.state.data.stats;
    box.appendChild(el('div', 'stats',
      '<div><b>' + st.rounds + '</b>раундов</div>' +
      '<div><b>' + money(st.bestWin) + '</b>лучший выигрыш</div>' +
      '<div><b>x' + st.bestMult + '</b>лучший множитель</div>'));
    var foot = s.appendChild(el('footer', 'footer'));
    var debt = G.state.debt();
    foot.appendChild(el('span', '', debt > 0 ? 'Долг к возврату: <b data-debt>' + money(debt) + '</b>' : 'Долгов нет'));
    var snd = button('', 'small', function () {
      G.state.toggleSound();
      label();
      sound('coin');
    });
    function label() {
      var on = G.state.data.sound;
      snd.innerHTML = icon('<path d="M4 9v6h4l5 4V5L8 9z"/>' + (on ? '<path d="M16 9a4 4 0 0 1 0 6m2.5-9a8 8 0 0 1 0 12"/>' : '<path d="m16 9 6 6m0-6-6 6"/>')) + (on ? 'Звук: вкл' : 'Звук: выкл');
    }
    label();
    var footActions = foot.appendChild(el('div', 'footer-actions'));
    footActions.appendChild(snd);
    var rst = button(icon('<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>') + 'Сброс', 'small danger', function () {
      sound('click');
      confirmReset();
    });
    footActions.appendChild(rst);
  }

  function select() {
    var s = screen('Выбор игры', function () { G.app.go('menu'); });
    var tabs = s.appendChild(el('div', 'tabs'));
    var grid = s.appendChild(el('div', 'cards'));
    var cats = [['all', 'Все'], ['fast', 'Быстрые'], ['risk', 'С выводом'], ['table', 'Классика']];
    var buttons = cats.map(function (c) {
      return tabs.appendChild(button(c[1], 'small', function () { filter = c[0]; sound('click'); draw(); }));
    });
    function draw() {
      buttons.forEach(function (b, i) { b.classList.toggle('active', cats[i][0] === filter); });
      grid.innerHTML = '';
      G.games.list.filter(function (g) { return filter === 'all' || g.cat === filter; }).forEach(function (game, i) {
        var card = button('', 'card', function () { sound('click'); G.app.go('game', game.id); });
        card.innerHTML = '<span class="badge">' + icon(game.icon) + '</span><span><b>' + game.name + '</b><small>' + game.desc + '</small></span>';
        card.style.setProperty('--accent', game.color);
        card.style.animationDelay = i * 35 + 'ms';
        grid.appendChild(card);
      });
    }
    draw();
  }

  function ruleList(items) {
    return '<ul>' + items.map(function (r) { return '<li>' + r + '</li>'; }).join('') + '</ul>';
  }

  function ruleBody(game) {
    return ruleList(game.rules) + (game.rulesExtra || '');
  }

  function rules() {
    var s = screen('Правила', function () { G.app.go('menu'); });
    var box = s.appendChild(el('div', 'rules'));
    box.appendChild(el('details', 'panel', '<summary>Заработок и долг</summary>' + ruleList([
      'Каждый нажатый круг даёт ровно 5$.',
      'Доступные займы: 500$, 1000$ и 5000$.',
      'К возврату — двойная сумма займа.',
      'Каждые 3 минуты долг растёт на 1% от суммы займа.',
      'Долг можно погашать полностью или частями.'
    ])));
    box.appendChild(el('details', 'panel', '<summary>Сокращения и обозначения</summary>' + ruleList([
      '<b>RTP</b> — доля ставок, которая в среднем возвращается игроку на большой дистанции. Это не гарантия для отдельного раунда.',
      '<b>x</b> — множитель ставки: x2 — выплата вдвое больше ставки, x0 — потеря ставки.',
      '<b>Over / Under</b> — «больше» или «меньше» порога в игре Dice.',
      '<b>Wild</b> заменяет другие символы, <b>Scatter</b> запускает бонус, <b>фриспины</b> — бесплатные вращения.'
    ])));
    G.games.list.forEach(function (game) {
      box.appendChild(el('details', 'panel', '<summary>' + game.name + '</summary>' + ruleBody(game)));
    });
  }

  function openGame(game) {
    var s = screen(game.name, function () { G.app.go('select'); }, 'game-screen');
    s.style.setProperty('--accent', game.color);
    var layout = s.appendChild(el('div', 'game-layout'));
    var play = layout.appendChild(el('div', 'play'));
    var side = layout.appendChild(el('div', 'side'));
    var stage = play.appendChild(el('section', 'panel stage stage-' + game.id));
    var message = play.appendChild(el('div', 'message', 'Сделайте ставку'));
    message.setAttribute('role', 'status');
    var recent = play.appendChild(el('div', 'history rounds'));
    var settings = side.appendChild(el('div', 'settings panel'));
    var betRow = side.appendChild(el('div', 'bet-row panel', '<label for="bet">Ставка, $</label>'));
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
    var quick = betRow.appendChild(el('div', 'quick'));
    [10, 50, 100, 500].forEach(function (v) {
      quick.appendChild(button(String(v), 'chip c' + v, function () { setBet(v); sound('tick'); }));
    });
    quick.appendChild(button('½', 'small', function () { setBet(+input.value / 2); sound('tick'); }));
    quick.appendChild(button('×2', 'small', function () { setBet(+input.value * 2); sound('tick'); }));
    quick.appendChild(button('Макс', 'small', function () { setBet(G.state.data.balance); sound('tick'); }));
    var actions = side.appendChild(el('div', 'actions'));
    side.appendChild(el('details', 'panel help', '<summary>Правила игры</summary>' + ruleBody(game)));

    var timers = [];
    var pending = [];
    var alive = true;
    var locked = false;

    function applyLock() {
      s.querySelectorAll('.bet-row input, .bet-row button, .settings button, .settings input')
        .forEach(function (n) { n.disabled = locked; });
    }

    function celebrate(stake, payout) {
      var mult = payout / stake;
      stage.classList.remove('flash-win', 'flash-lose');
      void stage.offsetWidth;
      if (payout === stake) return;
      var won = payout > stake;
      stage.classList.add(won ? 'flash-win' : 'flash-lose');
      var f = stage.appendChild(el('div', 'float ' + (won ? 'good' : 'bad'),
        won ? '+' + money(Math.round((payout - stake) * 100) / 100) : '−' + money(Math.round((stake - payout) * 100) / 100)));
      setTimeout(function () { f.remove(); }, 1300);
      if (won && mult >= 10) { confetti(120); bigWin(payout, mult); sound('big'); }
      else if (won && mult >= 2) confetti(36);
    }

    function addRecent(stake, payout) {
      var m = payout / stake;
      var chip = el('span', m > 1 ? 'hi' : m < 1 ? 'lo' : '', 'x' + +m.toFixed(2));
      recent.insertBefore(chip, recent.firstChild);
      while (recent.children.length > 10) recent.removeChild(recent.lastChild);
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
        if (payout > stake) { text = 'Выигрыш ' + money(payout) + ' (' + x + ')'; kind = 'good'; }
        else if (payout === stake) { text = 'Возврат ставки ' + money(payout); }
        else if (payout > 0) { text = 'Возвращено ' + money(payout) + ' (' + x + ')'; }
        else { text = 'Проигрыш ' + money(stake); kind = 'bad'; }
        ctx.message((note ? note + ' · ' : '') + text, kind);
        if (!alive) return;
        sound(payout > stake ? 'win' : payout > 0 ? 'coin' : 'lose');
        addRecent(stake, payout);
        celebrate(stake, payout);
      },
      message: function (text, kind) {
        message.className = 'message';
        void message.offsetWidth;
        message.className = 'message pop ' + (kind || '');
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
          var b = button(o[1], 'small', function () { api.set(o[0]); sound('tick'); if (onChange) onChange(o[0]); });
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
        f.inputMode = 'decimal';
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
      // Покадровая анимация: frame получает долю 0…1; останавливается при выходе из игры
      tween: function (ms, frame) {
        var began = performance.now();
        requestAnimationFrame(function step(now) {
          if (!alive) return;
          var p = Math.max(0, Math.min(1, (now - began) / ms));
          frame(p);
          if (p < 1) requestAnimationFrame(step);
        });
      },
      // Отложенный расчёт: выполнится по таймеру или сразу при выходе из игры
      defer: function (ms, fn) {
        var done = false;
        var run = function () {
          if (done) return;
          done = true;
          var i = pending.indexOf(run);
          if (i >= 0 && alive) pending.splice(i, 1);
          fn();
        };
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
    if (!settings.children.length) settings.remove();
  }

  // Пробел или Enter вне полей запускает главное действие
  document.addEventListener('keydown', function (e) {
    if (document.querySelector('.modal-backdrop')) return;
    if (e.code !== 'Space' && e.key !== 'Enter') return;
    if (e.repeat || /^(INPUT|BUTTON|SUMMARY|TEXTAREA)$/.test(e.target.tagName)) return;
    var b = document.querySelector('.actions .btn.gold:not(:disabled)') || document.querySelector('.actions .btn:not(:disabled)');
    if (b) { e.preventDefault(); b.click(); }
  });

  return {
    el: el, button: button, icon: icon, money: money, sound: sound, toast: toast, screen: screen,
    confetti: confetti, leave: leave,
    menu: menu, select: select, rules: rules, openGame: openGame
  };
})();
