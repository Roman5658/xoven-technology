(() => {
  const film = document.querySelector('.atlas-film');
  if (!film) return;
  let previous, trackStyle;
  function refresh() {
    const deck = film.querySelector('.film-deck[data-project="comms"]');
    if (deck === previous) return;
    if (trackStyle) trackStyle.disconnect();
    previous = deck;
    if (!deck) return;
    const routes = new Map(Array.from(deck.querySelectorAll('[data-transit-route]'), path => [
      path.dataset.transitRoute, {path, length: path.getTotalLength()}
    ]));
    const fleet = Array.from(deck.querySelectorAll('[data-transit-bus]'), bus => ({
      bus, route: routes.get(bus.dataset.transitBus),
      start: Number(bus.dataset.start), end: Number(bus.dataset.end)
    })).filter(vehicle => vehicle.route);
    const stopMinutes = [...deck.querySelectorAll('[data-transit-minutes]')];
    let last = -1;
    function frame() {
      const t = Math.max(0, Math.min(1, Number(deck.style.getPropertyValue('--branch-progress')) || 0));
      if (t === last) return;
      last = t;
      for (const {bus, route, start, end} of fleet) {
        const point = route.path.getPointAtLength(route.length * (start + (end - start) * t));
        bus.setAttribute('transform', 'translate(' + point.x.toFixed(2) + ' ' + point.y.toFixed(2) + ')');
      }
      for (const node of stopMinutes) {
        const min = Number(node.dataset.transitMinutes);
        const value = String(Math.max(1, Math.ceil(min - Math.max(0, t - .42) * 5))).padStart(2, '0') + ' min';
        if (node.textContent !== value) node.textContent = value;
      }
    }
    trackStyle = new MutationObserver(frame);
    trackStyle.observe(deck, {attributes: true, attributeFilter: ['style']});
    frame();
  }
  new MutationObserver(refresh).observe(film, {childList: true});
  refresh();
})();
