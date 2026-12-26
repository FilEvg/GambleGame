window.G = window.G || {};

G.games = {
  list: [],
  register: function (game) { this.list.push(game); },
  get: function (id) { return this.list.filter(function (g) { return g.id === id; })[0]; }
};

G.util = {
  random: function () {
    if (window.crypto && crypto.getRandomValues) {
      return crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;
    }
    return Math.random();
  },
  int: function (n) { return Math.floor(G.util.random() * n); },
  shuffle: function (arr) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = G.util.int(i + 1);
      var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  },
  floor2: function (v) { return Math.floor(v * 100 + 1e-7) / 100; },
  comb: function (n, k) {
    var r = 1;
    for (var i = 1; i <= k; i++) r = r * (n - k + i) / i;
    return Math.round(r);
  },
  card: function () {
    var rank = G.util.int(13) + 1;
    return { rank: rank, suit: ['♠', '♥', '♦', '♣'][G.util.int(4)] };
  },
  cardHtml: function (c, hidden) {
    if (hidden) return '<span class="playing-card back"></span>';
    var names = { 1: 'A', 11: 'J', 12: 'Q', 13: 'K' };
    var red = c.suit === '♥' || c.suit === '♦';
    return '<span class="playing-card' + (red ? ' red' : '') + '">' + (names[c.rank] || c.rank) + '<i>' + c.suit + '</i></span>';
  }
};
