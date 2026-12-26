window.G = window.G || {};

G.app = {
  go: function (name, id) {
    if (name === 'game') G.ui.openGame(G.games.get(id));
    else if (name === 'earn') G.earn.open();
    else G.ui[name]();
  }
};

(function () {
  G.state.accrue();
  setInterval(function () {
    G.state.accrue();
    var node = document.querySelector('[data-debt]');
    if (node) node.textContent = G.ui.money(G.state.debt());
  }, 1000);
  G.app.go('menu');
})();
