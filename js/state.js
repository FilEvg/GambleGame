window.G = window.G || {};

G.state = (function () {
  var KEY = 'gamble-save-v1';
  var PERIOD = 3 * 60 * 1000;
  var listeners = [];
  function defaults() {
    return {
      balance: 1000, bet: 10, lastResult: null, loans: [], sound: true,
      stats: { rounds: 0, bestWin: 0, bestMult: 0 }
    };
  }
  var data = defaults();

  try {
    var saved = JSON.parse(localStorage.getItem(KEY));
    if (saved && typeof saved.balance === 'number') Object.assign(data, saved);
  } catch (e) {}

  function cents(v) { return Math.round(v * 100) / 100; }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) {}
    listeners.forEach(function (fn) { fn(); });
  }

  // Каждые 3 минуты +1% от исходной суммы займа
  function accrue() {
    var changed = false;
    data.loans.forEach(function (loan) {
      var periods = Math.floor((Date.now() - loan.takenAt) / PERIOD);
      if (periods > loan.applied) {
        loan.remaining = cents(loan.remaining + (periods - loan.applied) * loan.principal * 0.01);
        loan.applied = periods;
        changed = true;
      }
    });
    if (changed) save();
  }

  function debt() {
    return cents(data.loans.reduce(function (s, l) { return s + l.remaining; }, 0));
  }

  return {
    data: data,
    subscribe: function (fn) { listeners.push(fn); },
    accrue: accrue,
    debt: debt,
    borrowed: function () {
      return data.loans.reduce(function (s, l) { return s + l.principal; }, 0);
    },
    // Миллисекунды до ближайшего начисления по долгу или null
    nextAccrual: function () {
      if (!data.loans.length) return null;
      return Math.min.apply(null, data.loans.map(function (l) {
        return PERIOD - ((Date.now() - l.takenAt) % PERIOD);
      }));
    },
    spend: function (amount) {
      amount = cents(amount);
      if (!(amount > 0) || amount > data.balance) return false;
      data.balance = cents(data.balance - amount);
      save();
      return true;
    },
    add: function (amount) {
      data.balance = cents(data.balance + amount);
      save();
    },
    setBet: function (v) { data.bet = v; save(); },
    setResult: function (r) {
      data.lastResult = r;
      data.stats.rounds++;
      if (r.payout > r.stake) {
        data.stats.bestWin = Math.max(data.stats.bestWin, cents(r.payout - r.stake));
        data.stats.bestMult = Math.max(data.stats.bestMult, cents(r.payout / r.stake));
      }
      save();
    },
    toggleSound: function () { data.sound = !data.sound; save(); },
    takeLoan: function (amount) {
      data.loans.push({ principal: amount, remaining: amount * 2, takenAt: Date.now(), applied: 0 });
      data.balance = cents(data.balance + amount);
      save();
    },
    // Гасит самые старые займы первыми, возвращает списанную сумму
    repay: function (amount) {
      accrue();
      var pay = cents(Math.min(amount, data.balance, debt()));
      if (!(pay > 0)) return 0;
      var left = pay;
      data.loans.forEach(function (l) {
        var part = Math.min(left, l.remaining);
        l.remaining = cents(l.remaining - part);
        left = cents(left - part);
      });
      data.loans = data.loans.filter(function (l) { return l.remaining > 0; });
      data.balance = cents(data.balance - pay);
      save();
      return pay;
    },
    reset: function () {
      try { localStorage.removeItem(KEY); } catch (e) {}
      Object.assign(data, defaults());
      listeners.forEach(function (fn) { fn(); });
    }
  };
})();
