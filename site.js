// Shared by every page: runs the light from field.js on the page, and brings the
// charts, headings and rules to life. Without it every value is still there.
(() => {
  const L = window.NotchLight;
  if (!L) return;
  document.documentElement.classList.add('js');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // host: the block it lights. canvas: drawn over the whole block.
  // centre(base) -> {x, y} the rings go round. calm() -> rectangles to stay quiet in.
  // each(base, s) runs before every frame.
  function shine(host, { rise = false, fall = true, centre, calm, each = () => {}, opening = null }) {
    let canvas = host.querySelector('.light');
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.className = 'light';
      canvas.setAttribute('aria-hidden', 'true');
      host.prepend(canvas);
    }
    const ctx = canvas.getContext && canvas.getContext('2d');
    if (!ctx) { canvas.remove(); return; }
    const s = { t: rise ? 20 : 0, w: 0, h: 0, pitch: 16, cx: 0, cy: 0, rise, fall, scroll: 0, pointer: { x: 0, y: 0, on: 0 }, taps: [], quiet: [], shade: () => 0 };
    let ratio = 1;
    let coarse = 1; // grows if this device can't keep up
    let want = 0;
    let target = { x: 0, y: 0 };
    const measure = () => {
      const base = host.getBoundingClientRect();
      ratio = Math.min(devicePixelRatio || 1, 2);
      s.w = base.width;
      s.h = base.height;
      s.pitch = (s.w < 700 ? 14 : s.w > 1700 ? 20 : 17) * coarse;
      canvas.width = Math.round(s.w * ratio);
      canvas.height = Math.round(s.h * ratio);
      const c = centre(base);
      s.cx = c.x;
      s.cy = c.y;
      s.quiet = calm().map((r) => ({ x: r.left - base.left, y: r.top - base.top, w: r.width, h: r.height, clear: r.clear }));
    };
    const paint = () => {
      each(host.getBoundingClientRect(), s);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, s.w, s.h);
      L.drawField(ctx, s);
    };
    measure();
    if (still) {
      s.t = rise ? 20 : 3;
      const again = () => { measure(); paint(); };
      again();
      addEventListener('resize', again);
      if (document.fonts) document.fonts.ready.then(again);
      return;
    }

    let visible = true;
    let running = false;
    let last = 0;
    let slow = 0;
    const frame = (now) => {
      if (!visible || document.hidden) { running = false; return; }
      const step = Math.min(0.05, (now - last) / 1000 || 0.016);
      last = now;
      s.t += step;
      const p = s.pointer;
      p.on += (want - p.on) * Math.min(1, step * (want ? 9 : 2.6));
      p.x += (target.x - p.x) * Math.min(1, step * 14);
      p.y += (target.y - p.y) * Math.min(1, step * 14);
      s.taps = s.taps.filter((tap) => s.t - tap.t < 2.6);
      const before = performance.now();
      paint();
      // If drawing keeps taking too long, use fewer, larger dashes.
      slow = performance.now() - before > 9 || step > 0.036 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 24 && coarse < 1.7) { coarse *= 1.22; slow = 0; measure(); }
      requestAnimationFrame(frame);
    };
    const start = () => { if (!running && visible && !document.hidden) { running = true; last = performance.now(); requestAnimationFrame(frame); } };
    const at = (e) => { const b = host.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
    host.addEventListener('pointermove', (e) => { target = at(e); if (s.pointer.on < 0.02) { s.pointer.x = target.x; s.pointer.y = target.y; } want = 1; }, { passive: true });
    host.addEventListener('pointerdown', (e) => { target = at(e); s.pointer.x = target.x; s.pointer.y = target.y; want = 1; s.taps.push({ x: target.x, y: target.y, t: s.t }); if (s.taps.length > 4) s.taps.shift(); }, { passive: true });
    for (const t of ['pointerleave', 'pointercancel']) host.addEventListener(t, () => { want = 0; });
    host.addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') want = 0; });
    document.addEventListener('visibilitychange', start);
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; start(); }).observe(host);
    new ResizeObserver(measure).observe(host);
    if (document.fonts) document.fonts.ready.then(measure);
    if (opening) s.taps.push({ x: s.cx, y: s.cy, t: opening });
    start();
  }
  // Every line of some text, so the light can come right up to the words.
  // Small print is cleared completely.
  const lines = (el, clear = false) => { const r = document.createRange(); r.selectNodeContents(el); return [...r.getClientRects()].map((b) => ({ left: b.left, top: b.top, width: b.width, height: b.height, clear })); };


  // Charts build themselves dash by dash the first time they are on screen. A tap
  // on a row lights it and reads the measurement out underneath; a finger or
  // pointer lights the dashes near it.
  const press = (all, one) => { for (const b of all) b.setAttribute('aria-pressed', String(b === one)); };
  const say = (el, text) => {
    if (el.textContent === text) return;
    el.textContent = text;
    el.classList.remove('swap');
    void el.offsetWidth;
    el.classList.add('swap');
  };

  // A canvas over a chart, drawn only while the chart is in view.
  function surface(host, layout) {
    const canvas = document.createElement('canvas');
    canvas.className = 'marks';
    canvas.setAttribute('aria-hidden', 'true');
    host.append(canvas);
    const ctx = canvas.getContext('2d');
    if (!ctx) { canvas.remove(); return null; }
    host.classList.add('drawn');
    const s = { t: 0, T: still ? 9 : 0, w: 0, h: 0, width: 3, held: -1, hold: 0, pointer: { x: 0, y: 0, on: 0 } };
    let marks = [];
    let ratio = 1;
    let want = 0;
    let visible = false;
    let begun = still;
    let running = false;
    let last = 0;
    const fit = () => {
      const r = host.getBoundingClientRect();
      ratio = Math.min(devicePixelRatio || 1, 2);
      s.w = r.width;
      s.h = r.height;
      marks = layout(s, r);
      canvas.width = Math.round(s.w * ratio);
      canvas.height = Math.round(s.h * ratio);
      canvas.style.height = `${s.h}px`;
      paint();
    };
    const paint = () => { ctx.setTransform(ratio, 0, 0, ratio, 0, 0); ctx.clearRect(0, 0, s.w, s.h); L.drawMarks(ctx, marks, s); };
    const frame = (now) => {
      if (!visible || document.hidden) { running = false; return; }
      requestAnimationFrame(frame);
      const busy = s.T < 2.6 || want || s.pointer.on > 0.02 || s.hold < 0.98;
      if (!busy && now - last < 48) return; // settled: the light only drifts
      const step = Math.min(0.06, (now - last) / 1000 || 0.016);
      last = now;
      s.t += step;
      s.T += step;
      s.hold += (1 - s.hold) * Math.min(1, step * 6);
      s.pointer.on += (want - s.pointer.on) * Math.min(1, step * (want ? 10 : 3));
      paint();
    };
    const start = () => { if (begun && !still && visible && !running && !document.hidden) { running = true; last = performance.now(); requestAnimationFrame(frame); } };
    host.addEventListener('pointermove', (e) => { const r = host.getBoundingClientRect(); s.pointer.x = e.clientX - r.left; s.pointer.y = e.clientY - r.top; want = 1; }, { passive: true });
    host.addEventListener('pointerdown', (e) => { const r = host.getBoundingClientRect(); s.pointer.x = e.clientX - r.left; s.pointer.y = e.clientY - r.top; want = 1; }, { passive: true });
    for (const t of ['pointerleave', 'pointercancel']) host.addEventListener(t, () => { want = 0; });
    host.addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') want = 0; });
    document.addEventListener('visibilitychange', start);
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (e.intersectionRatio > 0.25) begun = true; start(); }, { threshold: [0, 0.3] }).observe(host);
    new ResizeObserver(fit).observe(host);
    fit();
    return {
      hold(row) { s.held = row; s.hold = still ? 1 : 0; if (still) paint(); },
      again() { if (!still) s.T = 0.35; fit(); },
    };
  }

  const barMarks = (rows) => (s, base) => {
    const marks = [];
    s.width = 3;
    rows.forEach((row, n) => {
      const plot = row.querySelector('.plot').getBoundingClientRect();
      for (const el of row.querySelectorAll('.bar, .link')) {
        const x0 = plot.left - base.left + (parseFloat(el.style.left || 0) / 100) * plot.width;
        const x1 = x0 + (parseFloat(el.style.width) / 100) * plot.width;
        const mid = plot.top - base.top + plot.height / 2;
        const kind = el.classList.contains('lit') ? 1 : el.classList.contains('link') || el.classList.contains('open') ? 2 : 0;
        const deep = el.classList.contains('link') ? 1 : Math.round(plot.height / 8);
        for (let d = 0; d < deep; d++) {
          const dy = (d - (deep - 1) / 2) * 8;
          // Whole dashes, then one cut to the exact value.
          for (let x = x0; x < x1 - 2; x += 12) { const end = Math.min(x + 9.4, x1); marks.push({ x: (x + end) / 2, y: mid + dy, len: Math.max(0.1, end - x - 3), kind, row: n }); }
        }
      }
    });
    return marks;
  };
  for (const fig of document.querySelectorAll('.chart')) {
    const all = [...fig.querySelectorAll('.row')];
    const buttons = all.filter((row) => row.tagName === 'BUTTON');
    const read = fig.querySelector('.read');
    const art = fig.querySelector('.bar, .link') ? surface(fig.querySelector('.rows'), barMarks(all)) : null;
    const lit = buttons.findIndex((b) => b.getAttribute('aria-pressed') === 'true');
    if (art) art.hold(lit);
    buttons.forEach((b, n) => b.addEventListener('click', () => { press(buttons, b); say(read, b.dataset.read); if (art) art.hold(n); }));
  }


  // One column per layer, one dash for every 50,000 values compared.
  for (const fig of document.querySelectorAll('.sky')) {
    const host = fig.querySelector('.towers');
    const cols = [...host.querySelectorAll('i')];
    const values = cols.map((c) => Number(c.dataset.v));
    const read = fig.querySelector('.read');
    const art = surface(host, (s) => {
      const across = s.w / cols.length;
      const wide = across >= 27 ? 2 : 1;
      const rows = Math.ceil(Math.max(...values) / 50000 / wide - 0.05);
      const down = s.h / rows;
      const step = wide === 2 ? across * 0.37 : across;
      const len = wide === 2 ? step - 4.5 : across - 5;
      s.width = Math.min(3, down * 0.52);
      const marks = [];
      values.forEach((v, n) => {
        const dashes = v / 50000;
        for (let d = 0; d < dashes - 0.15; d++) {
          const part = Math.min(1, dashes - d);
          const left = across * (n + 0.5) + ((d % wide) - (wide - 1) / 2) * step - len / 2;
          marks.push({ x: left + (len * part) / 2, y: s.h - (Math.floor(d / wide) + 0.5) * down, len: Math.max(0.1, len * part), kind: 3, row: n });
        }
      });
      return marks;
    });
    if (!art) continue;
    let on = -1;
    const pick = (e) => {
      const r = host.getBoundingClientRect();
      const n = Math.max(0, Math.min(cols.length - 1, Math.floor(((e.clientX - r.left) / r.width) * cols.length)));
      if (n === on) return;
      on = n;
      art.hold(n);
      say(read, cols[n].dataset.name + ': ' + values[n].toLocaleString('en-US') + ' values compared, 0 mismatches.');
    };
    host.addEventListener('pointermove', pick, { passive: true });
    host.addEventListener('pointerdown', pick, { passive: true });
  }

  // Headings and rules catch the light once, as they arrive.
  const seen = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { seen.unobserve(e.target); e.target.classList.add('in'); }
  }, { rootMargin: '0px 0px -12% 0px' });
  for (const el of document.querySelectorAll('main h2, main h3, .notes li')) seen.observe(el);

  // The light at the top of the inner pages, and at the foot of every page.
  const head = document.querySelector('.page-head');
  if (head) shine(head, {
    centre: (base) => (base.width <= 820 ? { x: base.width * 0.618, y: base.height - 34 } : { x: base.width * 0.854, y: base.height * 0.382 }),
    calm: () => [...head.querySelectorAll('h1')].flatMap((el) => lines(el, true))
      .concat([...head.querySelectorAll('.lede, .crumbs, .facts div, .research-entry a')].flatMap((el) => lines(el, true)), [...document.querySelectorAll('.top .name, .top nav')].map((el) => el.getBoundingClientRect())),
  });
  const foot = document.querySelector('.site-footer');
  if (foot) shine(foot, { rise: true, fall: false, centre: (base) => ({ x: base.width * 0.618, y: base.height + 34 }), calm: () => [...foot.querySelectorAll('p')].flatMap((el) => lines(el, true)) });

  // The contents list on a long page keeps your place.
  const places = [...document.querySelectorAll('.toc ol a')].map((a) => [a, document.getElementById(a.hash.slice(1))]).filter(([, h]) => h);
  if (places.length) {
    const mark = () => {
      let here = null;
      for (const place of places) if (place[1].getBoundingClientRect().top < innerHeight * 0.382) here = place;
      for (const place of places) if (place === here) place[0].setAttribute('aria-current', 'true'); else place[0].removeAttribute('aria-current');
    };
    let due = false;
    addEventListener('scroll', () => { if (!due) { due = true; requestAnimationFrame(() => { due = false; mark(); }); } }, { passive: true });
    mark();
  }

  window.Light = { still, shine, lines, surface, press };
})();
