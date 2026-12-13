(() => {
  const root = document.documentElement;
  root.classList.add('js');

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(pointer: fine)').matches;
  const lightbox = document.getElementById('lightbox');
  const NAV_OFFSET = 90;

  const maxScroll = () => root.scrollHeight - window.innerHeight;
  const clamp = v => Math.max(0, Math.min(maxScroll(), v));

  let current = window.scrollY;
  let target = current;
  let running = false;
  let tween = null;

  // Wheel input eases toward a target instead of jumping, so a single notch drifts.
  const WHEEL_SPEED = 0.5;
  const WHEEL_EASE = 0.06;

  const follow = () => {
    const d = target - current;
    if (Math.abs(d) < 0.35) {
      current = target;
      window.scrollTo(0, current);
      running = false;
      return;
    }
    current += d * WHEEL_EASE;
    window.scrollTo(0, current);
    requestAnimationFrame(follow);
  };

  const cancelTween = () => {
    if (!tween) return;
    tween = null;
    running = false;
    current = target = window.scrollY;
  };

  const easeInOutQuint = p => (p < 0.5 ? 16 * p ** 5 : 1 - (-2 * p + 2) ** 5 / 2);

  const glideTo = to => {
    cancelTween();
    to = clamp(to);
    const from = window.scrollY;
    const dist = to - from;
    if (reduce || Math.abs(dist) < 2) { window.scrollTo(0, to); current = target = to; return; }
    const dur = Math.min(2600, 1100 + Math.abs(dist) * 0.32);
    const t0 = performance.now();
    const id = {};
    tween = id;
    running = true;
    const step = now => {
      if (tween !== id) return;
      const p = Math.min(1, (now - t0) / dur);
      current = from + dist * easeInOutQuint(p);
      window.scrollTo(0, current);
      if (p < 1) requestAnimationFrame(step);
      else { tween = null; running = false; target = current; }
    };
    requestAnimationFrame(step);
  };

  if (!reduce && finePointer) {
    window.addEventListener('wheel', e => {
      if (e.ctrlKey || !lightbox.hidden) return;
      e.preventDefault();
      cancelTween();
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? window.innerHeight : 1;
      if (!running) current = target = window.scrollY;
      target = clamp(target + e.deltaY * unit * WHEEL_SPEED);
      if (!running) { running = true; requestAnimationFrame(follow); }
    }, { passive: false });
  }

  window.addEventListener('scroll', () => {
    if (!running) current = target = window.scrollY;
  }, { passive: true });

  ['keydown', 'touchstart', 'mousedown'].forEach(ev =>
    window.addEventListener(ev, e => {
      if (ev === 'mousedown' && e.target.closest('a')) return;
      if (tween) cancelTween();
    }, { passive: true })
  );

  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute('href').slice(1);
    const el = id ? document.getElementById(id) : null;
    if (id && !el) return;
    e.preventDefault();
    const top = !el || id === 'top' ? 0 : el.getBoundingClientRect().top + window.scrollY - NAV_OFFSET;
    history.pushState(null, '', `#${id}`);
    glideTo(top);
  });

  // Scroll-linked depth: the hero recedes, the sky drifts, light slides across the glass.
  const heroWrap = document.querySelector('.hero-wrap');
  const rays = [...document.querySelectorAll('.ray')];
  const orbs = [...document.querySelectorAll('.orb')];
  const panes = [...document.querySelectorAll('.glass')];
  const drifting = [...document.querySelectorAll('.tile-img img, .bento .frame img, .spec-card img, .pair .frame img')];

  if (reduce) return;

  let lastY = -1, lastH = -1;
  const paint = () => {
    const y = window.scrollY;
    const vh = window.innerHeight;
    if (y !== lastY || vh !== lastH) {
      lastY = y; lastH = vh;

      const h = Math.min(1, y / (vh * 0.95));
      heroWrap.style.transform = `translateY(${(h * 70).toFixed(1)}px) scale(${(1 - h * 0.07).toFixed(4)})`;
      heroWrap.style.opacity = (1 - h * 0.6).toFixed(3);

      rays.forEach((r, i) => { r.style.marginTop = `${(-y * (0.06 + i * 0.035)).toFixed(1)}px`; });
      orbs.forEach((o, i) => { o.style.marginTop = `${(-y * (0.12 + i * 0.08)).toFixed(1)}px`; });

      for (const p of panes) {
        const r = p.getBoundingClientRect();
        if (r.bottom < -50 || r.top > vh + 50) continue;
        const prog = (vh - r.top) / (vh + r.height);
        p.style.setProperty('--sheen', `${(prog * 170 - 35).toFixed(1)}%`);
      }

      for (const img of drifting) {
        const r = img.parentElement.getBoundingClientRect();
        if (r.bottom < 0 || r.top > vh) continue;
        const c = (r.top + r.height / 2 - vh / 2) / vh;
        img.style.translate = `0 ${(c * -22).toFixed(1)}px`;
      }
    }
    requestAnimationFrame(paint);
  };
  requestAnimationFrame(paint);
})();
