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
  easeOut: function (p) { return 1 - Math.pow(1 - p, 3); },
  rankName: function (r) { return { 1: 'A', 11: 'J', 12: 'Q', 13: 'K' }[r] || String(r); },
  card: function () {
    var rank = G.util.int(13) + 1;
    return { rank: rank, suit: ['♠', '♥', '♦', '♣'][G.util.int(4)] };
  },
  // cls: дополнительный класс (например, deal или flip)
  cardHtml: function (c, hidden, cls) {
    var extra = cls ? ' ' + cls : '';
    if (hidden) return '<span class="playing-card back' + extra + '"></span>';
    var n = G.util.rankName(c.rank);
    var red = c.suit === '♥' || c.suit === '♦';
    // U+FE0E заставляет масти отображаться текстом, а не эмодзи
    var s = c.suit + '\uFE0E';
    return '<span class="playing-card' + (red ? ' red' : '') + extra + '">' +
      '<span class="corner">' + n + '<i>' + s + '</i></span>' +
      '<span class="pip">' + s + '</span>' +
      '<span class="corner bottom">' + n + '<i>' + s + '</i></span></span>';
  }
};

// Локальная векторная графика
G.art = (function () {
  function svg(body, box) {
    return '<svg class="art" viewBox="' + (box || '0 0 48 48') + '" aria-hidden="true">' + body + '</svg>';
  }
  return {
    gem: svg('<path fill="#38e1c6" d="M12 8h24l8 11-20 23L4 19z"/><path fill="#a5fff0" d="M12 8l6 11H4zM36 8l-6 11h14zM18 19l6-11 6 11z"/><path fill="#17a995" d="M18 19h12L24 42z"/>'),
    bomb: svg('<circle cx="22" cy="28" r="15" fill="#15171c"/><circle cx="17" cy="23" r="4" fill="#59616f"/><rect x="28" y="10" width="10" height="9" rx="2" fill="#3a3f49" transform="rotate(45 33 14)"/><path d="M36 11q4-7 9-3" fill="none" stroke="#d8b26a" stroke-width="3"/><circle cx="44" cy="9" r="4" fill="#ffb02e"/><circle cx="44" cy="9" r="2" fill="#fff3b0"/>'),
    star: svg('<path fill="#ffd54a" stroke="#a87400" stroke-width="2" stroke-linejoin="round" d="M24 4l6 13 14 2-10 10 2.5 14L24 36l-12.500 7L14 29 4 19l14-2z"/>'),
    skull: svg('<path fill="#f1ece0" d="M24 5C13 5 6 12 6 22c0 6 3 9 7 11v8h22v-8c4-2 7-5 7-11C42 12 35 5 24 5z"/><circle cx="16.500" cy="23" r="5" fill="#3a1414"/><circle cx="31.500" cy="23" r="5" fill="#3a1414"/><path fill="#3a1414" d="M24 29l-3 5h6zM19 36h2v5h-2zm8 0h2v5h-2z"/>'),
    chicken: svg('<ellipse cx="22" cy="29" rx="15" ry="13" fill="#fff"/><circle cx="31" cy="16" r="9" fill="#fff"/><path fill="#e8413b" d="M27 8q0-6 4-3 3-4 5 1 4-1 1 5z"/><path fill="#ffab1f" d="M39 15l8 3-8 4z"/><circle cx="33" cy="15" r="2" fill="#222"/><path fill="#e2e6ea" d="M12 26q8-6 16 2-6 9-14 3z"/><path stroke="#ffab1f" stroke-width="3" fill="none" d="M18 41v6h-4m4 0h3M28 41v6h-3m3 0h4"/>'),
    car: svg('<rect x="10" y="3" width="28" height="42" rx="9" fill="#e5484d"/><rect x="14" y="11" width="20" height="9" rx="3" fill="#bfe6ff"/><rect x="14" y="30" width="20" height="7" rx="3" fill="#7fb3d5"/><rect x="6" y="9" width="5" height="9" rx="2" fill="#111"/><rect x="37" y="9" width="5" height="9" rx="2" fill="#111"/><rect x="6" y="31" width="5" height="9" rx="2" fill="#111"/><rect x="37" y="31" width="5" height="9" rx="2" fill="#111"/><circle cx="16" cy="43" r="2.500" fill="#fff6a8"/><circle cx="32" cy="43" r="2.500" fill="#fff6a8"/>'),
    cherry: svg('<path d="M15 31Q22 12 36 7M33 32Q30 17 36 7" fill="none" stroke="#3d8b37" stroke-width="3"/><path fill="#5cb85c" d="M36 7q9-2 10 6-8 3-10-6z"/><circle cx="14" cy="34" r="10" fill="#d7263d"/><circle cx="33" cy="35" r="10" fill="#b3172c"/><circle cx="11" cy="30" r="3" fill="#ff8a98"/><circle cx="30" cy="31" r="3" fill="#ff8a98"/>'),
    lemon: svg('<path fill="#ffd21f" d="M6 27c2-12 14-19 26-16 4 0 7-3 9-1s0 5 1 9c3 11-8 21-20 20-4 0-8 3-10 1s0-5-3-7c-2-2-3-3-3-6z"/><path fill="none" stroke="#fff3a6" stroke-width="3" stroke-linecap="round" d="M13 24q4-8 14-8"/>'),
    grape: svg('<path fill="#4f9d45" d="M24 12q2-10 13-8-2 9-13 8z"/><g fill="#8e44ad" stroke="#5b2673" stroke-width="1.500"><circle cx="15" cy="18" r="7"/><circle cx="28" cy="18" r="7"/><circle cx="35" cy="23" r="6"/><circle cx="21" cy="28" r="7"/><circle cx="31" cy="31" r="7"/><circle cx="25" cy="39" r="7"/></g>'),
    melon: svg('<path fill="#2e8b3d" d="M3 17h42c0 14-9 25-21 25S3 31 3 17z"/><path fill="#d9f2c4" d="M7 17h34c0 12-7 21-17 21S7 29 7 17z"/><path fill="#ec4758" d="M10 17h28c0 10-6 17-14 17s-14-7-14-17z"/><g fill="#2a1114"><circle cx="17" cy="22" r="2"/><circle cx="24" cy="27" r="2"/><circle cx="31" cy="22" r="2"/></g>'),
    bell: svg('<path fill="#ffc531" stroke="#9c6b00" stroke-width="2" d="M24 6c9 0 12 8 12 17 0 7 4 10 6 12H6c2-2 6-5 6-12 0-9 3-17 12-17z"/><circle cx="24" cy="40" r="5" fill="#9c6b00"/><path fill="none" stroke="#fff0ae" stroke-width="3" stroke-linecap="round" d="M17 27q-1-11 5-15"/>'),
    seven: svg('<path fill="#e3242b" stroke="#ffd54a" stroke-width="2.500" stroke-linejoin="round" d="M9 7h31v8C30 25 27 33 27 43H15c0-11 6-21 14-27H18v5H9z"/>'),
    wild: svg('<rect x="3" y="11" width="42" height="26" rx="7" fill="#6d28d9" stroke="#ffd54a" stroke-width="2.500"/><text x="24" y="30" text-anchor="middle" font-size="15" font-weight="900" font-family="system-ui,sans-serif" fill="#fff">WILD</text>'),
    scatter: svg('<circle cx="24" cy="24" r="21" fill="#0e7490" stroke="#67e8f9" stroke-width="2.500"/><path fill="#ffd54a" d="M27 8 13 27h9l-2 13 15-21h-9z"/>')
  };
})();
