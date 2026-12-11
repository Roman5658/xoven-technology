(() => {
  const gallery = document.querySelector('.project-gallery');
  if (!gallery) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const entries = [...gallery.querySelectorAll('.gallery-entry')].map(entry => ({entry, card:entry.querySelector('.card')})).filter(({card}) => card);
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
    const width = document.documentElement.clientWidth;
    const runwayIn = Math.min(h * .48, 480);
    const runwayOut = Math.min(h * .43, 410);
    // Use stable slots and the untransformed card widths, including on resize.
    // The full card (not just its center) must pass the edge of the viewport.
    const slots = entries.map(({entry, card}) => ({entry, rect:entry.getBoundingClientRect(), half:card.offsetWidth * .5}));
    slots.forEach(({entry, rect, half}, i) => {
      const entering = smooth((h * .99 - rect.top) / runwayIn);
      const staying = smooth((rect.bottom - h * .045) / runwayOut);
      const visible = Math.min(entering, staying);
      const side = i % 2 === 0 ? -1 : 1;
      const center = (rect.left + rect.right) * .5;
      const travel = (side === -1 ? center : width - center) + half + 32;
      entry.style.setProperty('--gallery-alpha', (1 - (1 - visible) ** 2.1).toFixed(3));
      entry.style.setProperty('--gallery-travel', (side * travel * (1 - visible)).toFixed(2) + 'px');
      entry.style.setProperty('--gallery-lift', ((1 - entering) * 21 - (1 - staying) * 21).toFixed(2) + 'px');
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
