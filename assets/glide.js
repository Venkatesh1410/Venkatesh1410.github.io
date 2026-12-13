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

  // Sunset: the sky runs from evening blue, through golden hour and sunset, into night.
  const sky = document.querySelector('.sky');
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const STOPS = [
    { at: 0.00, top: '#3946b8', mid: '#1a2272', low: '#0f1446', sun: '#ffe2b0', glow: '#ff9f6e', ray: '#bec8ff', orb1: '#7a5cff', orb2: '#2bb5c8', sunY: 14, sunO: 0.30, hz: 0.10, star: 0.00 },
    { at: 0.28, top: '#4f63cf', mid: '#a77fc4', low: '#f2b48a', sun: '#ffe7a8', glow: '#ffb070', ray: '#ffe0c0', orb1: '#ff8fb1', orb2: '#ffc27a', sunY: 34, sunO: 0.75, hz: 0.45, star: 0.00 },
    { at: 0.52, top: '#3a3b92', mid: '#d86f86', low: '#ffad66', sun: '#ffd27a', glow: '#ff7a4a', ray: '#ffc7a0', orb1: '#ff6f91', orb2: '#ffa24f', sunY: 56, sunO: 0.95, hz: 0.80, star: 0.05 },
    { at: 0.76, top: '#241a5c', mid: '#7d3a7c', low: '#e2604b', sun: '#ff9a5c', glow: '#ff5a3c', ray: '#f0a0b8', orb1: '#b44fd0', orb2: '#ff6a4f', sunY: 78, sunO: 0.70, hz: 0.65, star: 0.35 },
    { at: 1.00, top: '#090b2a', mid: '#1c1550', low: '#3b1d56', sun: '#ff6a4a', glow: '#a8325a', ray: '#8f86d8', orb1: '#5a3cc8', orb2: '#7a2f8f', sunY: 98, sunO: 0.15, hz: 0.25, star: 1.00 },
  ].map(s => ({ ...s, rgb: Object.fromEntries(['top', 'mid', 'low', 'sun', 'glow', 'ray', 'orb1', 'orb2'].map(k => [k, hex(s[k])])) }));

  const mixRgb = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
  const rgb = c => `rgb(${c.join(',')})`;
  const smooth = k => k * k * (3 - 2 * k);

  const paintSky = progress => {
    let i = 0;
    while (i < STOPS.length - 2 && progress > STOPS[i + 1].at) i++;
    const a = STOPS[i], b = STOPS[i + 1];
    const k = smooth(Math.min(1, Math.max(0, (progress - a.at) / (b.at - a.at))));
    const col = key => mixRgb(a.rgb[key], b.rgb[key], k);
    const num = key => a[key] + (b[key] - a[key]) * k;
    const st = sky.style;
    ['top', 'mid', 'low', 'sun', 'glow', 'orb1', 'orb2'].forEach(key => st.setProperty(`--${key}`, rgb(col(key))));
    st.setProperty('--ray', col('ray').join(','));
    st.setProperty('--sun-y', `${num('sunY').toFixed(2)}vh`);
    st.setProperty('--sun-o', num('sunO').toFixed(3));
    st.setProperty('--hz-o', num('hz').toFixed(3));
    st.setProperty('--star-o', num('star').toFixed(3));
  };
  paintSky(Math.min(1, window.scrollY / Math.max(1, maxScroll())));

  // Liquid refraction uses an SVG filter inside backdrop-filter, which only Chromium renders.
  const brands = navigator.userAgentData?.brands?.map(b => b.brand).join(' ') || '';
  if (/Chromium|Google Chrome|Microsoft Edge/.test(brands)) root.classList.add('liquid');

  if (finePointer) {
    document.querySelectorAll('.glass').forEach(g => {
      g.addEventListener('pointermove', e => {
        const r = g.getBoundingClientRect();
        g.style.setProperty('--mx', `${e.clientX - r.left}px`);
        g.style.setProperty('--my', `${e.clientY - r.top}px`);
        g.classList.add('lit');
      });
      g.addEventListener('pointerleave', () => g.classList.remove('lit'));
    });
  }

  if (reduce) {
    window.addEventListener('scroll', () => paintSky(Math.min(1, window.scrollY / Math.max(1, maxScroll()))), { passive: true });
    return;
  }

  let lastY = -1, lastH = -1;
  const paint = () => {
    const y = window.scrollY;
    const vh = window.innerHeight;
    if (y !== lastY || vh !== lastH) {
      lastY = y; lastH = vh;
      paintSky(Math.min(1, y / Math.max(1, maxScroll())));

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
