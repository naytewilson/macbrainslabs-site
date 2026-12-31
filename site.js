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
    // The graphics chip draws the light where it can. If it can't, the same dashes are drawn one by one.
    let glow = null;
    if (!still && canvas.getContext) {
      glow = L.glow(canvas);
      if (!glow) { const fresh = canvas.cloneNode(); canvas.replaceWith(fresh); canvas = fresh; }
    }
    const ctx = !glow && canvas.getContext && canvas.getContext('2d');
    if (!glow && !ctx) { canvas.remove(); return; }
    const s = { t: rise ? 20 : 0, w: 0, h: 0, pitch: 16, cx: 0, cy: 0, rise, fall, scroll: 0, pointer: { x: 0, y: 0, on: 0 }, taps: [], quiet: [], shade: () => 0 };
    let ratio = 1;
    let coarse = 1; // grows if this device can't keep up without the graphics chip
    let easy = false; // with it, a slow drift needs only 30 frames a second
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
      if (glow) glow.lay(s);
    };
    const paint = () => {
      each(host.getBoundingClientRect(), s);
      if (glow) { glow.draw(s, ratio); return; }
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
    let beat = 0;
    const frame = (now) => {
      if (!visible || document.hidden) { running = false; return; }
      if (glow) {
        // The dashes never get fewer or larger: a device that can't keep up draws the drift less often,
        // and still draws every frame while a touch or a ring is on its way.
        slow = now - beat > 24 ? slow + 1 : Math.max(0, slow - 1);
        beat = now;
        if (slow > 45) easy = true;
        if (easy && !want && s.pointer.on < 0.02 && !s.taps.length && now - last < 30) { requestAnimationFrame(frame); return; }
      }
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
      if (glow) { requestAnimationFrame(frame); return; }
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
    const s = { t: 0, T: still ? 9 : 0, w: 0, h: 0, width: 3, held: -1, was: -1, hold: 0, pointer: { x: 0, y: 0, on: 0 } };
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
      hold(row) { if (row === s.held) return; s.was = s.held; s.held = row; s.hold = still ? 1 : 0; if (still) paint(); },
      again() { if (!still) s.T = 0.35; fit(); },
    };
  }

  // Everything a chart can be drawn with. The canvas draws all of it, so every chart gets the same
  // light; check-site.mjs fails if a chart uses a shape that isn't here.
  const SHAPES = ['bar', 'link', 'dot', 'tick', 'limit'];
  const rowMarks = (rows) => (s, base) => {
    const marks = [];
    s.width = 3;
    // A line across the rows, in short upright dashes 11.5 apart.
    const line = (x, top, height, strength, n) => { for (let y = top; y < top + height - 2; y += 11.5) { const long = Math.min(8.7, top + height - y); marks.push({ x, y: y + 1.4 + long / 2, len: Math.max(0.1, long - 3), kind: 0, up: true, wide: 3, base: strength, row: n }); } };
    rows.forEach((row, n) => {
      const box = row.querySelector('.plot');
      const plot = box.getBoundingClientRect();
      const left = plot.left - base.left;
      const top = plot.top - base.top;
      const at = (el) => left + (parseFloat(el.style.left || 0) / 100) * plot.width;
      if (row.closest('.gated')) {
        const gate = getComputedStyle(box, '::after');
        const over = parseFloat(gate.top) || 0;
        line(left + (parseFloat(getComputedStyle(row).getPropertyValue('--gate')) / 100) * plot.width, top + over, plot.height - over * 2, row.closest('.zero') ? 0.7 : 1, n);
      }
      for (const el of row.querySelectorAll('.limit')) line(at(el), top + el.offsetTop, el.offsetHeight, 0.5, n);
      for (const el of row.querySelectorAll('.tick')) marks.push({ x: at(el), y: top + plot.height / 2, len: plot.height - 4, kind: 0, up: true, wide: 4, base: el.classList.contains('cpu') ? 0.5 : 1, row: n });
      for (const el of row.querySelectorAll('.dot')) marks.push({ x: at(el), y: top + plot.height / 2, r: el.offsetWidth / 2, ring: el.classList.contains('cpu'), kind: el.classList.contains('miss') || el.classList.contains('lit') ? 1 : 0, len: 0, row: n });
      for (const el of row.querySelectorAll('.bar, .link')) {
        const x0 = at(el);
        const x1 = x0 + (parseFloat(el.style.width) / 100) * plot.width;
        const mid = plot.top - base.top + plot.height / 2;
        const kind = el.classList.contains('lit') ? 1 : el.classList.contains('link') || el.classList.contains('open') ? 2 : 0;
        const deep = el.classList.contains('link') ? 1 : Math.round(plot.height / 8);
        for (let d = 0; d < deep; d++) {
          const dy = (d - (deep - 1) / 2) * 8;
          // Whole dashes, then one cut to the exact value.
          for (let x = x0; x < x1 - 2; x += 12) { const end = Math.min(x + 9.4, x1); marks.push({ x: (x + end) / 2, y: mid + dy, len: Math.max(0.1, end - x - 3), kind, row: n }); }
        }
        // A bar ends in one upright dash at its exact value.
        if (el.classList.contains('bar')) marks.push({ x: el.classList.contains('neg') ? x0 + 1.5 : x1 - 1.5, y: mid, len: plot.height - 3, kind: 0, up: true, wide: 3, base: el.classList.contains('open') ? 0.5 : 1, row: n });
      }
    });
    return marks;
  };
  for (const fig of document.querySelectorAll('.chart')) {
    const all = [...fig.querySelectorAll('.row')];
    const buttons = all.filter((row) => row.tagName === 'BUTTON');
    const read = fig.querySelector('.read');
    const host = fig.querySelector('.rows');
    const art = SHAPES.some((shape) => host.querySelector('.' + shape)) ? surface(host, rowMarks(all)) : null;
    if (art) host.classList.add('inked');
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
    const zeros = fig.querySelectorAll('.zeros span');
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
      zeros.forEach((z, i) => z.classList.toggle('on', i === n));
      say(read, cols[n].dataset.name + ': ' + values[n].toLocaleString('en-US') + ' values compared, 0 mismatches.');
    };
    host.addEventListener('pointermove', pick, { passive: true });
    host.addEventListener('pointerdown', pick, { passive: true });
  }

  // Headings and rules catch the light once, as they arrive. The large numbers catch it again as
  // often as the charts do, and whenever they are touched.
  const seen = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { seen.unobserve(e.target); e.target.classList.add('in'); }
  }, { rootMargin: '0px 0px -12% 0px' });
  for (const el of document.querySelectorAll('main h2, main h3, .notes li, .stat')) seen.observe(el);
  // They repaint for as long as they run, so they hold still while nobody can see them.
  const near = new IntersectionObserver((entries) => { for (const e of entries) e.target.style.animationPlayState = e.isIntersecting ? '' : 'paused'; });
  for (const el of document.querySelectorAll('.stat')) near.observe(el);
  for (const el of document.querySelectorAll('.stat')) for (const t of ['pointerenter', 'pointerdown']) el.addEventListener(t, () => { el.classList.remove('in'); void el.offsetWidth; el.classList.add('in'); }, { passive: true });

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
