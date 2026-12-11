(() => {
  const gallery = document.querySelector('.project-gallery');
  if (!gallery) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const entries = [...gallery.querySelectorAll('.gallery-entry')];
  let pending = 0;
  let nearby = true;
  const smooth = value => {
    const t = Math.max(0, Math.min(1, value));
    return t * t * (3 - 2 * t);
  };
  function render() {
    pending = 0;
    if (reduce.matches || !nearby || document.hidden) return;
    const h = Math.max(innerHeight, 1);
    const width = gallery.clientWidth;
    const travel = Math.min(width * (width < 700 ? .52 : .46), 515);
    // Read stable grid slots first; measure no transformed card.
    const rects = entries.map(entry => entry.getBoundingClientRect());
    rects.forEach(({top, bottom}, i) => {
      const entering = smooth((h * .98 - top) / Math.min(h * .42, 350));
      const staying = smooth((bottom - h * .04) / Math.min(h * .38, 305));
      const visible = Math.min(entering, staying);
      const side = i % 2 === 0 ? -1 : 1;
      entries[i].style.setProperty('--gallery-alpha', (visible ** 1.14).toFixed(3));
      entries[i].style.setProperty('--gallery-travel', (side * travel * (1 - visible)).toFixed(2) + 'px');
      entries[i].style.setProperty('--gallery-lift', ((1 - entering) * 21 - (1 - staying) * 21).toFixed(2) + 'px');
    });
    gallery.classList.add('is-scroll-reveal');
  }
  function queue() {
    if (!pending && nearby && !reduce.matches && !document.hidden)
      pending = requestAnimationFrame(render);
  }
  if ('IntersectionObserver' in window) {
    const proximity = new IntersectionObserver(([entry]) => {
      nearby = entry.isIntersecting;
      queue();
    }, {rootMargin:'75% 0px'});
    proximity.observe(gallery);
  }
  addEventListener('scroll', queue, {passive:true});
  addEventListener('resize', queue, {passive:true});
  addEventListener('pageshow', queue);
  document.addEventListener('visibilitychange', queue);
  reduce.addEventListener?.('change', () => {
    if (reduce.matches) gallery.classList.remove('is-scroll-reveal');
    else queue();
  });
  queue();
})();
