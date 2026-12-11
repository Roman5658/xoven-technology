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
    // Measure the stable grid cell, never the translated card inside it.
    const rects = entries.map(entry => entry.getBoundingClientRect());
    rects.forEach(({top, bottom}, i) => {
      const entering = smooth((h - top) / Math.min(h * .31, 235));
      const staying = smooth(bottom / Math.min(h * .24, 170));
      const lift = (1 - entering) * 29 - (1 - staying) * 19;
      entries[i].style.setProperty('--gallery-alpha', (entering * staying).toFixed(3));
      entries[i].style.setProperty('--gallery-lift', lift.toFixed(2) + 'px');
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
