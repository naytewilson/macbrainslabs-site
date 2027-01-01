// Notch: play the walk when it is on screen, then hand off to the emblem's
// sway loop forever. Both pause while off screen.
//
// When the browser refuses to play video without a tap (NotAllowedError, for
// example iOS Low Power Mode), the same walk-then-sway plays as an image:
// Safari plays an MP4 in <img> like a GIF, with no tap and no autoplay rule.
// Browsers that cannot do that get the final still with the sway as a small
// animated image, and a tap plays the walk. A play() interrupted by a pause
// (AbortError, from scrolling past before the video loaded) is ignored.
// Reduce Motion keeps the still and loads nothing.
//
// The frame starts close on the dog. When Notch folds up, it pulls back so the
// open case fits. The film itself is never cut or changed. window.notchTime
// tells the light where in the walk Notch is, so it can stay off the dog.
window.notchTime = () => 4;
(() => {
  const frame = document.querySelector('.notch-frame');
  if (!frame || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const film = frame.querySelector('.notch-film');
  const intro = frame.querySelector('.notch-video');
  const FOLD = 7.2; // seconds into the walk
  const wide = (on) => frame.classList.toggle('is-wide', on);
  const mobile = matchMedia('(max-width: 700px)').matches;
  const loop = document.createElement('video');
  for (const [k, v] of [['class', 'notch-loop'], ['muted', ''], ['playsinline', ''], ['loop', ''], ['preload', 'none'], ['aria-hidden', 'true'], ['disablepictureinpicture', ''], ['disableremoteplayback', '']]) loop.setAttribute(k, v);
  loop.muted = loop.defaultMuted = true;
  loop.src = mobile ? '/assets/notch-loop-mobile.mp4' : '/assets/notch-loop.mp4';
  film.append(loop);

  let state = 'intro';
  let visible = false;
  let seen = false;
  let mode = 'video';
  let sway = null;
  let shown = 0; // when the image version started
  window.notchTime = () => (mode === 'still' || state === 'loop' ? 99 : mode === 'image' ? (shown ? (performance.now() - shown) / 1000 : 0) : intro.currentTime);

  const refused = (e) => e && e.name === 'NotAllowedError';
  const settle = (p, then) => p && p.catch((e) => { if (refused(e)) then(); });

  function stopVideo() {
    intro.pause();
    loop.pause();
  }

  // Walk then sway, as an image. Until it has loaded, the walk's first frame stays up.
  function imageWalk() {
    if (mode !== 'video') return;
    mode = 'image';
    stopVideo();
    const img = new Image(1350, 1890);
    img.className = 'notch-anim';
    img.alt = '';
    img.decoding = 'async';
    img.onload = () => (img.decode ? img.decode() : Promise.resolve()).catch(() => {}).then(() => { if (mode === 'image') { shown = performance.now(); frame.classList.add('is-anim'); setTimeout(() => wide(true), FOLD * 1000); } });
    img.onerror = () => { img.remove(); mode = 'video'; swayStill(); };
    img.src = mobile ? '/assets/notch-img-mobile.mp4' : '/assets/notch-img.mp4';
    film.append(img);
  }

  // Last resort: the final still with the sway over the emblem; a tap plays the walk.
  function swayStill() {
    if (mode === 'still') return;
    mode = 'still';
    stopVideo();
    frame.querySelector('.notch-still').src = '/assets/notch-still.webp';
    wide(true);
    if (!sway) {
      sway = new Image(280, 1264);
      sway.className = 'notch-sway';
      sway.alt = '';
      sway.decoding = 'async';
      sway.src = '/assets/notch-sway.avif';
      film.append(sway);
    }
    frame.classList.add('is-fallback');
    for (const t of ['pointerup', 'keydown']) addEventListener(t, retry, { once: true, passive: true });
  }

  function retry() {
    for (const t of ['pointerup', 'keydown']) removeEventListener(t, retry);
    mode = 'video';
    state = 'intro';
    frame.classList.remove('is-looping', 'is-fallback');
    intro.currentTime = 0;
    wide(false);
    const p = intro.play();
    if (!p) return;
    p.then(() => { if (sway) { sway.remove(); sway = null; } }, () => swayStill());
  }

  function toLoop() {
    if (state !== 'intro' || mode !== 'video') return;
    state = 'loop';
    wide(true);
    loop.currentTime = 0;
    const show = () => frame.classList.add('is-looping');
    if (loop.requestVideoFrameCallback) loop.requestVideoFrameCallback(show); else loop.addEventListener('playing', show, { once: true });
    settle(loop.play(), swayStill);
  }

  function run() {
    if (mode !== 'video') return;
    if (!visible || document.hidden) {
      if (!intro.paused) intro.pause();
      if (!loop.paused) loop.pause();
      return;
    }
    if (state === 'intro') {
      // The browser may start the walk before it is on screen: start it over the first time it is seen.
      if (!seen) { seen = true; if (intro.currentTime > 0.25 && !intro.ended) intro.currentTime = 0; }
      if (intro.paused && !intro.ended) settle(intro.play(), imageWalk);
    } else if (loop.paused) settle(loop.play(), swayStill);
  }

  // An iPad or iPhone shows a playing video on a layer of its own, which ignores blending and can go black
  // under the light. So there the film is copied, frame by frame, to a canvas that lies over the video.
  // It keeps the last good frame, so the change from the walk to the sway has no gap.
  function copyFilm() {
    const copy = document.createElement('canvas');
    const ctx = copy.getContext('2d', { alpha: false });
    if (!ctx) return;
    copy.className = 'notch-copy';
    copy.setAttribute('aria-hidden', 'true');
    copy.width = mobile ? 720 : 1350;
    copy.height = mobile ? 1008 : 1890;
    film.append(copy);
    frame.classList.add('is-copied');
    let last = '';
    const draw = () => {
      requestAnimationFrame(draw);
      copy.hidden = mode !== 'video';
      if (copy.hidden || !visible) return;
      const swaying = state === 'loop' && loop.readyState > 1 && loop.currentTime > 0;
      const from = swaying ? loop : intro;
      const now = `${swaying}${Math.floor(from.currentTime * 24)}`; // the film has 24 frames a second
      if (from.readyState < 2 || now === last) return;
      last = now;
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#0d0f0f';
      ctx.fillRect(0, 0, copy.width, copy.height);
      ctx.globalCompositeOperation = 'lighten';
      ctx.drawImage(from, 0, 0, copy.width, copy.height);
      copy.classList.add('is-on');
    };
    draw();
  }
  const agent = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(agent) || (agent.includes('Macintosh') && navigator.maxTouchPoints > 1)) copyFilm();

  intro.addEventListener('timeupdate', () => { if (state === 'intro' && mode === 'video') wide(intro.currentTime >= FOLD); });
  intro.addEventListener('ended', toLoop);
  document.addEventListener('visibilitychange', run);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; run(); }, { threshold: 0.25 }).observe(frame);
})();

// The light on the first screen goes round Notch, and stays off the dog.
(() => {
  const L = window.NotchLight;
  const hero = document.querySelector('.hero');
  if (!L || !hero) return;
  const { shine, lines } = window.Light;
  // Where Notch is in the film: a 30 by 42 grid of bits, 4 a second.
  const SHADE = 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABvgAwP9/APj/HwD//wfA//8B+P9/APz/BwD/PwDA/w8A8P8DAPD/AAD8HwAA+AcAAP4BAIB/AAAAHAAAAAcAAMAHAADwBwAA/AAAAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADAAQAe/ADg/38A+P8fAP//B8D//wPw/38A/P8HAP9/AMD/HwDw/wcA+P8BAP5/AID//wDg/z8A+P8PAP7/A4D//wCA/z8AgP8PAID/BwCA/wAAAB8AAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIAAAP7/AeD/fwD8/x8A//8HwP//AfD/fwD8/wcA/38AwP8fAPD/BwD4/wEA/n8AgP//AOD/PwD4/w8A/v8DgP//AID/PwCA/x8AgP8HAID/AAAAHwAAAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgAAA/v8B4P9/APj/PwD//w/A//8B4P9/APj/BwD+fwAA/x8AwP8HAPD/AQD8fwAA//8A4P8/APj/DwD+/wOA//8AgP8/AID/HwCA/wcAgP8AAAAfAAAAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAQAe/AHg/38A/P8/AP//D8D//wPw/38A8P8HAPw/AAD/DwDA/wMA8P8AAP4/AID//wDg/z8A+P8PAP7/A4D//wCA/38AgP8fAID/BwCA/wAAAB8AAAADAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIABABz4AeD/fwD4/z8A/v8PgP//A+D/fwD4/w8A/n8AgP8fAOD/BwD4/wEA/38AgP//AOD/PwD4/w8A/v8DgP//AID/fwCA/x8AgP8HAAD/AAAAHwAAAAMAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADPgB4P//APz/PwD+/w+A//8D4P//APj/DwD+PwCA/w8A4P8DAPj/AID/PwCA//8A4P8/APj/DwD+/wMA//8AgP9/AID/HwCA/wcAAP8BAAAfAAAABwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAcADA/38A/P8/AP//D8D//wPw//8A8P8fAPw/AAD/DwDA/wMA8P8AAPw/AAD//wDA/z8A+P8PAP7/A4D//wDg/z8A4P8fAMD/BwDA/wEAwD8AAMAHAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABwAMD//wD8/z8A//8PwP//A/D//wD4/x8A/P8BAP9/AMD/HwDw/wcA/P8BAP//AMD/PwD4/w8A/v8DgP//AOD/PwDg/x8A4P8HAOD/AQDgPwAAwAcAAMABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAOAAwP//APz/PwD//x+A//8D4P//APj/PwD8/wEA/38AwP8fAPD/BwD8/wEA//8AwP9/APj/HwD+/weA//8B4P9/AOD/HwDg/wcA4P8BAOB/AADADwAAwAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA4ADA//8A/P8/AP7/H4D//wfg//8A+P8/APz/AwD//wDA/z8A8P8PAPz/AwD//wDA/z8A+P8PAP7/A4D//wDg/z8A4P8fAOD/BwDg/wEA4H8AAMAPAADAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADgAMD//wD4/z8A/v8fgP//B+D//wD4/z8A/P8DAP9/AMD/HwDw/wcA/P8BAP9/AMD/HwD4/w8A/v8DgP//AMD/PwDg/x8A4P8PAOD/AwDgfwAAwA8AAMABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAOAAwP//APj/PwD+/x+A//8H4P//APj/PwD8/wMA/38AwP8fAPD/BwD8/wEA/38AwP8fAPj/DwD+/wOA//8AwP8/AOD/HwDg/w8A4P8DAMB/AADADwAAwAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA4AHA//8A+P9/AP7/H4D//wfg//8B8P8/APz/AQD/fwDA/x8A8P8HAPz/AQD/fwDA/x8A8P8HAPz/AQD/fwDA/z8AwP8/AMD/DwDA/wMAwH8AAIAPAACAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADgAcD//wD4/38A/v8fgP//B+D//wHw/z8A/P8HAP//AcD/fwDw/w8A/P8DAP//AMD/PwDw/w8A/P8DAP//AMD/PwDA/z8AwP8PAMD/AwCAfwAAgA8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAOABwP//APj/fwD+/x+A//8H4P//AfD/PwD8/wAA/z8AwP8PAPD/AwD8/wAA//8BwP8/APD/DwD8/wMA//8AwP8/AMD/PwDA/w8AwP8DAIB/AACADwAAgAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA4AHA//8A+P9/AP7/H4D//wfg//8B8P8/APz/AAD/PwDA/w8A8P8DAPz/AAD//wDA/z8A8P8PAPz/AwD//wDA/z8AwP8/AMD/DwDA/wMAwH8AAIAPAACAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADgAcD//wD4/z8A/v8fgP//B8D//wHw/z8A/P8AAP8/AMD/DwDw/wMA/P8AAP//AMD/fwDw/x8A/P8HAP//AcD/fwDA/z8AwP8PAMD/AwDAfwAAgA8AAIABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAOABwP//APj/PwD+/x+A//8HwP//AfD/PwD8/wAA/z8AwP8PAPD/AwD8/wAA//8AwP9/APD/PwD8/w8A//8DwP//AMD/PwDA/w8AwP8DAMD/AACADwAAgAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA4AHA//8A+P8/AP7/H4D//wfA//8B8P8/APz/AAD/PwDA/w8A8P8DAPz/AAD//wDA/38A8P8/APz/DwD//wPA//8AwP8/AMD/DwDA/wMAwP8AAIAPAACAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADgAcD//wD4/z8A/v8fgP//B+D//wHw/z8A/P8AAP8/AMD/DwDw/wMA/P8AAP9/AMD/HwDw/w8A/P8DAP//AMD/PwDA/z8AwP8PAMD/AwDAfwAAgA8AAIABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAOABwP//APj/fwD+/x+A//8H4P//AfD/PwD8/wAA/z8AwP8PAPD/AwD8/wAA/38AwP8fAPD/DwD8/wMA//8AwP8/AMD/PwDA/w8AwP8DAIB/AACADwAAgAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA4AHA//8A+P9/AP7/H4D//wfg//8B8P8/APz/AAD/PwDA/w8A8P8DAPz/AAD//wDA/z8A8P8PAPz/AwD//wDA/z8AwP8/AMD/DwDA/wMAgH8AAIAPAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADgAcD//wD4/38A/v8fgP//B+D//wHw/z8A/P8AAP8/AMD/DwDw/wMA/P8AAP//AMD/PwDw/w8A/P8DAP//AMD/PwDA/z8AwP8PAMD/AwCAfwAAgA8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAOABwP//APj/fwD+/x+A//8H4P//AfD/PwD8/wAA/z8AwP8PAPD/AwD8/wAA//8AwP8/APD/DwD8/wMA//8AwP8/AMD/PwDA/w8AwP8DAIB/AACADwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA4AHA//8A+P9/AP7/H4D//wfg//8B8P8/APz/AAD/PwDA/w8A8P8DAPz/AAD//wDA/z8A8P8PAPz/AwD//wDA/z8AwP8/AMD/DwDA/wMAgH8AAIAPAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADgAcD//wD4/38A/v8fgP//B+D//wHw/z8A/P8AAP8/AMD/DwDw/wMA/P8AAP//AMD/PwDw/w8A/P8DAP//AMD/PwDA/z8AwP8PAMD/AwCAfwAAgA8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAOABwP//APj/PwD+/x+A//8H4P//AfD/PwD8/wAA/z8AwP8PAPD/AwD8/wAA//8AwP8/APD/DwD8/wMA//8AwP9/AMD/PwDA/w8AwP8DAIB/AACADwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA4AHA//8A+P8/AP7/H4D//wfg//8B8P8/APz/AwD//wDA/z8A8P8PAPz/AwD//wDA/z8A8P8PAPz/AwD//wDA/38AwP8/AMD/DwDA/wMAgH8AAIAPAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADgAcD//wD4/38A/v8fgP//B+D//wHw/z8A/P8AAP8/AMD/DwDw/wMA/P8AAP//AMD/PwDw/w8A/P8DAP//AMD/PwDA/z8AwP8PAMD/AwCAfwAAgA8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAOABwP//APj/fwD+/x+A//8H4P//AfD/PwD8/wcA//8BwP8/APD/DwD8/wMA//8AwP8/APD/DwD8/wMA//8AwP8/AMD/PwDA/w8AwP8DAIB/AACADwAAgAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADgAA8AfA//8B+P9/AP7/H4D//wfg//8B8P8/APz/AAD/DwDA/wAA8D8AAPwPAAD/AwDA/wAA8P8DAPz/AQD//wDA/38AwP8/AMD/DwDA/wMAgH8AAIAPAADAAQAAIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAAfAAAAB8AAMAHAAD4AcD/fwD4/38A/v8fgP//B+D//wDw/x8A/H8AAP8PAMD/AADwPwAA/A8AAP8DAMD/AADw/wMA/P8AAP8/AMD/PwDA/z8AwP8PAMD/AwDgfwAA4A8AAGAAAAAYAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD4AAIAPAADgBwAA+AEABH4AwP9/APj/PwD+/w+A//8D4P9/APD/BwD8fwAA/w8AwP8AAPA/AAD8DwAA/wMAwP8AAPD/AwD8/wAA/z8AwP8/AMD/HwDA/wcAwP8BAOA/AADgBwAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACADwAA8AcAAPwBAAD/AQDA/wHA/38A/P8fAP7/B4D/fwDg/w8A8P8BAPw/AAB/AADAHwAA8AcAAPwBAAB/AADAfwAA8P8AAP7/AID/PwDA/w8AwP8HAMD/AwDg/wAA8D8AAPgHAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgA8AAPADAAD8DwAA/wMAwP8AAPg/AMD/DwD8/wMA/38AwP8PAPD/AAD4BwAA/AEAAH8AAMAfAADwBwAA/AEAAH8AAOA/AAD4HwAA/j8AgP8fAMD/BwDA/wEA4H8AAPA/AAD4BwAA/AEAAD4AAAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIA/AAD4HwAA/wcAwP8BAPB/AAD8PwAA/w8AwP8BAPgfAAD/AwDA/wAA8D8AAPgPAAD8AwAA/wAAwD8AAPAPAAD8AwAA/wAA4D8AAPwPAAD+BwAA/wMAgP8BAOD/AADwPwAA/AcAAP4BAAA/AACABwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAwAcAAPwDAID/AQDw/wAA+D8AAP4PAID/AQDgPwAA+A8AAP4DAMD/AADwPwAA/A8AAP4DAID/AQDgfwAA+A8AAP4DAID/AADgPwAA+A8AAPwDAAD/AADA/wAA8D8AAPgPAAD8AQAAPwAAgAcAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAA+AAAAP8AAOB/AAD8HwAA/wMAwP8AAOAfAAD4BwAA/gEAgH8AAOAfAAD4HwAA/gcAgP8DAOD/AAD4PwAA/gcAgP8AAOA/AAD4DwAA/gMAAP8AAIB/AADgHwAA+AMAAH4AAAAPAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAPAAAwD8AAPgPAAD+AwCA/wAA4D8AAPwPAAD+AwAA/wAAwD8AAPA/AAD8DwAA/wcAwP8BAPB/AAD8DwAA/wMAwD8AAPAPAAD4AwAA/gAAgD8AAOAPAAD4AQAAOAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAPgAA4A8AAPwHAAD/AADAPwAA8A8AAPwDAAD/AAAAPwAAwH8AAPAfAAD8DwAA/wcAwP8BAPw/AAD/DwDAfwAA4B8AAPgHAAD+AQCAfwAAwA8AAOABAAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADAHwAA+A8AAP4BAIB/AADgHwAA+AcAAPwBAAB+AACAfwAA4D8AAPgfAAD+DwDA/wMA8H8AAPwfAAD/AADAPwAA8A8AAPwDAAB/AACAHwAAwAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/AADwDwAA/AMAAP8AAMA/AADwDwAA/AMAAP4AAIB/AADgfwAA+B8AAP4PAID/AwDg/wAA/D8AAP8BAIA/AADgDwAA+AMAAP4AAIA/AACAAwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD4AAOAfAAD4BwAA/gEAwH8AAPAfAAD4BwAA/AcAAP8HAMD/AQDwfwAA/B8AAP8HAOD/AQD4fwAA/h8AAP8DAMA/AADwBwAA/AEAAD8AAIAHAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAfAAA4B8AAPgHAAD+AQCAfwAA4B8AAPgPAAD8AQAAfwAAwB8AAPAHAAD8AQAAfwAA4B8AAPgHAAD+AQAAfwAAwB8AAPAHAAD8AQAAPwAAgAcAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB8AADgHwAA+AcAAP4BAIB/AADgHwAA+AcAAP4BAIB/AADgHwAA+AcAAP4BAIB/AADgHwAA+AcAAP4BAAB/AADAHwAA8AcAAPwBAAB/AACADwAAwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH4AAOAfAAD4BwAA/gEAgH8AAOAfAAD4BwAA/gEAgH8AAOAfAAD4BwAA/gEAgH8AAOAfAAD4BwAA/gEAAH8AAMAfAADwBwAA/AEAAH8AAIAPAADAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAfgAA4B8AAPgHAAD+AQCAfwAA4B8AAPgHAAD+AQCAfwAA4B8AAPgHAAD+AQCAfwAA4B8AAPgHAAD+AQAAfwAAwB8AAPAHAAD8AQAAfwAAgA8AAMABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB+AADgHwAA+AcAAP4BAIB/AADgHwAA+AcAAP4BAIB/AADgHwAA+AcAAP4BAIB/AADgHwAA+AcAAP4BAAB/AADAHwAA8AcAAPwBAAB/AACADwAAwAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEAAH4AAMAfAAD4DwAA/gEAgH8AAOAfAAD4BwAA/gEAgH8AAOA/AAD4DwAA/gMAgP8AAOA/AAD4BwAA/AEAAH8AAMAfAADwBwAA/AEAAH8AAIAfAADAAQAAMAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/gAAwD8AAPAfAAD8BwAA/wAAwD8AAPAPAAD8AwAA/wAA4D8AAPAfAAD8BwAA/wEAwH8AAPAfAAD8AwAA/wAAwD8AAPAPAAD8AwAA/wAAwD8AAOAPAAD4AwAAfAAAAAMAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAPgHAAD+AQDAfwAA8D8AAPwPAAD/AQDAfwAA8B8AAPwHAAD/AQDAfwAA8B8AAPwHAAD/AwDA/wAA8D8AAPwPAAD/AwDAfwAA8B8AAPwHAAD/AQDAfwAA8B8AAPwHAAD+AQCAfwAA4B8AAPAHAAAcAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADwPwAA/A8AAP8DAOD/AAD4PwAA/g8AAP8BAMB/AADwHwAA/AcAAP8BAMB/AAD4HwAA/AcAAP8DAMD/AADwPwAA/A8AAP8DAMD/AADwPwAA/AcAAP8BAMB/AADwHwAA/AcAAP8BAMB/AADwHwAA/A8AAP8DAMB/AADgHwAA+AcAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAA4H8AAPg/AAD+DwDA/wMA8P8AAPg/AAD+BwCA/wEA4H8AAPgfAAD+BwCA/wEA4H8AAPg/AAD+DwCA/wMA4P8AAPg/AAD+DwCA/wMA4P8AAPg/AAD+DwCA/wEA4H8AAPgfAAD+BwCA/wEA4H8AAPgfAAD+BwCA/wEA4H8AAPg/AAD+BwAA/wEAwH8AAAAAAAAAAAAAAAAAAAAAAID/AQDgfwAA+B8AAP4HAMD/AwDw/wAA/D8AAP8HAID/AQDgfwAA+B8AAP4HAID/AQDgfwAA/D8AAP8PAMD/AwDw/wAA/D8AAP8PAMD/AwDw/wAA/D8AAP8PAID/AQDgfwAA+B8AAP4HAID/AQDgfwAA+B8AAP4HAID/AQDgfwAA+B8AAP4HAID/AQDgfwAA+B8AAAAAAAAAAAAAAAAAgP8BAOB/AAD4HwAA/gcAwP8DAPD/AAD8PwAA/wcAgP8BAOB/AAD4HwAA/gcAgP8BAOB/AAD8PwAA/w8AwP8DAPD/AAD8PwAA/w8AwP8DAPD/AAD8PwAA/w8AgP8BAOB/AAD4HwAA/gcAgP8BAOB/AAD4HwAA/gcAgP8BAOB/AAD4HwAA/gcAgP8BAOB/AAD4HwAAAAAAAAAAAAAAAACA/wEA4H8AAPgfAAD+BwDA/wMA8P8AAPw/AAD/BwCA/wEA4H8AAPgfAAD+BwCA/wEA4H8AAPw/AAD/DwDA/wMA8P8AAPw/AAD/DwDA/wMA8P8AAPw/AAD/DwCA/wEA4H8AAPgfAAD+BwCA/wEA4H8AAPgfAAD+BwCA/wEA4H8AAPgfAAD+BwCA/wEA4H8AAPgfAAAAAAAAAAAAAAAAAID/AwDg/wAA+D8AAP4PAMD/AwDg/wAA+D8AAP4HAID/AQDgfwAA+B8AAP4HAID/AQDgfwAA+D8AAP4PAID/AwDw/wAA/D8AAP8PAMD/AwDw/wAA/D8AAP8PAID/AQDgfwAA+B8AAP4HAID/AQDgfwAA+B8AAP4HAID/AQDgfwAA+D8AAP4PAID/AQDAfwAA8B8AAOABAAA4AAAAAAAAgP8DAOD/AAD4PwAA/z8AwP8fAOD/BwD4/wEA/j8AgP8PAOD/AwD4/wAA/j8AgP8PAOD/AwD4/wAA/j8AgP8PAPD/AwD8/wAA/z8AwP8PAPD/AwD8fwAA/x8AgP8HAOD/AQD4fwAA/j8AgP8PAOD/AwD4/wAA/h8AgP8HAOD/AQD4fwAA/h8AgP8HAMD/AQDwfwAAABwAAAAGAAAAAACA/wEA4P8AAPg/AAD+/wfA//8B8P9/APz/HwD+/weA//8A4P8/APj/DwD+/wOA//8A4P8/APz/DwD//wPA//8A8P8/APz/DwD//wPA//8A8P8/APz/DwD//wOA//8A4P8/APj/DwD+/wGA/38A4P8fAPj/BwD+/wGA/38A4P8fAPj/BwD+/wGA/38AwP8fAPD/BwAAwAEAAAAAAAAAAID/AQDg/wAA+D8AAP7/B8D//wHw/38A/P8fAP//B4D//wHg/38A+P8fAP7/B4D//wHg/38A+P8fAP7/B4D//wDw/z8A/P8PAP//A8D//wDw/z8A/P8PAP//A4D//wDg/z8A+P8PAP7/A4D//wDg/z8A+P8PAP7/A4D//wDg/z8A+P8PAP7/A4D//wDg/z8A+B8EAAAAAAAAAAAAAAAAgP8BAOB/AAD4HwAA/v8HwP//AfD/fwD8/x8A//8HgP//AeD/fwD4/x8A/v8HgP//AeD/fwD8/x8A//8HwP//APD/PwD8/w8A//8DwP//APD/PwD8/w8A//8DgP//AOD/PwD4/w8A/v8DgP//AOD/PwD4/w8A/v8DgP//AOD/PwD4/w8A/v8DgP//AOD/HwD4HwAAAAAAAAAAAAAAAACA/wEA4H8AAPgfAAD+/wfA//8B8P9/APz/HwD//weA//8B4P9/APj/HwD+/weA//8B4P9/APz/HwD//wfA//8A8P8/APz/DwD//wPA//8A8P8/APz/DwD//wOA//8A4P8/APj/DwD+/wOA//8A4P8/APj/DwD+/wOA//8A4P8/APj/DwD+/wOA//8A4P8fAPgfAAAAAAAAAAAAAAAAAID/AQDgfwAA+B8AAP7/B8D//wHw/38A/P8fAP//B4D//wHg/38A+P8fAP7/B4D//wHg/38A/P8fAP//B8D//wDw/z8A/P8PAP//A8D//wDw/z8A/P8PAP//A4D//wDg/z8A+P8PAP7/A4D//wDg/z8A+P8PAP7/A4D//wDg/z8A+P8PAP7/A4D//wDg/x8A+B8AAAAAAAAAAAAAAAAAgP8BAOB/AAD4HwAA/v8HwP//AfD/fwD8/x8A//8HgP//AeD/fwD4/x8A/v8HgP//AeD/fwD8/x8A//8HwP//APD/PwD8/w8A//8DwP//APD/PwD8/w8A//8DgP//AOD/PwD4/w8A/v8DgP//AOD/PwD4/w8A/v8DgP//AOD/PwD4/w8A/v8DgP//AOD/HwD4HwAAAAAAAAAAAAAAAACA/wEA4H8AAPgfAAD+/wfA//8B8P9/APz/HwD//weA//8B4P9/APj/HwD+/weA//8B4P9/APz/HwD//wfA//8A8P8/APz/DwD//wPA//8A8P8/APz/DwD//wOA//8A4P8/APj/DwD+/wOA//8A4P8/APj/DwD+/wOA//8A4P8/APj/DwD+/wOA//8A4P8fAPgfAAAAAAAAAAAAAAAAAID/AQDgfwAA+B8AAP7/B8D//wHw/38A/P8fAP//B4D//wHg/38A+P8fAP7/B4D//wHg/38A/P8fAP//B8D//wDw/z8A/P8PAP//A8D//wDw/z8A/P8PAP//A4D//wDg/z8A+P8PAP7/A4D//wDg/z8A+P8PAP7/A4D//wDg/z8A+P8PAP7/A4D//wDg/x8A+B8AAAAAAAAAAAAAAAAAgP8BAOB/AAD4HwAA/v8HwP//AfD/fwD8/x8A//8HgP//AeD/fwD4/x8A/v8HgP//AeD/fwD8/x8A//8HwP//APD/PwD8/w8A//8DwP//APD/PwD8/w8A//8DgP//AOD/PwD4/w8A/v8DgP//AOD/PwD4/w8A/v8DgP//AOD/PwD4/w8A/v8DgP//AOD/HwD4HwAAAAAAAAAAAAAAAACA/wEA4H8AAPgfAAD+/wfA//8B8P9/APz/HwD//weA//8B4P9/APj/HwD+/weA//8B4P9/APz/HwD//wfA//8A8P8/APz/DwD//wPA//8A8P8/APz/DwD//wOA//8A4P8/APj/DwD+/wOA//8A4P8/APj/DwD+/wOA//8A4P8/APj/DwD+/wOA//8A4P8fAPgfAAAAAAAAAAAAAAAAAID/AQDgfwAA+B8AAP7/B8D//wHw/38A/P8fAP//B4D//wHg/38A+P8fAP7/B4D//wHg/38A/P8fAP//B8D//wDw/z8A/P8PAP//A8D//wDw/z8A/P8PAP//A4D//wDg/z8A+P8PAP7/A4D//wDg/z8A+P8PAP7/A4D//wDg/z8A+P8PAP7/A4D//wDg/x8A+B8AAAAAAAAAAAAAAAAAgP8BAOB/AAD4HwAA/v8HwP//AfD/fwD8/x8A//8HgP//AeD/fwD4/x8A/v8HgP//AeD/fwD8/x8A//8HwP//APD/PwD8/w8A//8DwP//APD/PwD8/w8A//8DgP//AOD/PwD4/w8A/v8DgP//AOD/PwD4/w8A/v8DgP//AOD/PwD4/w8A/v8DgP//AOD/HwD4HwAAAAAAAAAAAAAAAACA/wEA4H8AAPgfAAD+/wfA//8B8P9/APz/HwD//weA//8B4P9/APj/HwD+/weA//8B4P9/APz/HwD//wfA//8A8P8/APz/DwD//wPA//8A8P8/APz/DwD//wOA//8A4P8/APj/DwD+/wOA//8A4P8/APj/DwD+/wOA//8A4P8/APj/DwD+/wOA//8A4P8fAPgfAAAAAAAAAAAAAAAAAID/AQDgfwAA+B8AAP7/B8D//wHw/38A/P8fAP//B4D//wHg/38A+P8fAP7/B4D//wHg/38A/P8fAP//B8D//wDw/z8A/P8PAP//A8D//wDw/z8A/P8PAP//A4D//wDg/z8A+P8PAP7/A4D//wDg/z8A+P8PAP7/A4D//wDg/z8A+P8PAP7/A4D//wDg/x8A+B8AAAAAAAAAAAAAAAAAgP8BAOB/AAD4HwAA/v8HwP//AfD/fwD8/x8A//8HgP//AeD/fwD4/x8A/v8HgP//AeD/fwD8/x8A//8HwP//APD/PwD8/w8A//8DwP//APD/PwD8/w8A//8DgP//AOD/PwD4/w8A/v8DgP//AOD/PwD4/w8A/v8DgP//AOD/PwD4/w8A/v8DgP//AOD/HwD4HwAAAAAAAAAAAAAAAACA/wEA4H8AAPgfAAD+/wfA//8B8P9/APz/HwD//weA//8B4P9/APj/HwD+/weA//8B4P9/APz/HwD//wfA//8A8P8/APz/DwD//wPA//8A8P8/APz/DwD//wOA//8A4P8/APj/DwD+/wOA//8A4P8/APj/DwD+/wOA//8A4P8/APj/DwD+/wOA//8A4P8fAPgfAAAAAAAAAAAAAAAAAID/AQDgfwAA+B8AAP7/B8D//wHw/38A/P8fAP//B4D//wHg/38A+P8fAP7/B4D//wHg/38A/P8fAP//B8D//wDw/z8A/P8PAP//A8D//wDw/z8A/P8PAP//A4D//wDg/z8A+P8PAP7/A4D//wDg/z8A+P8PAP7/A4D//wDg/z8A+P8PAP7/A4D//wDg/x8A+B8AAAAAAAAAAAAAAAAAgP8BAOB/AAD4HwAA/v8HwP//AfD/fwD8/x8A//8HgP//AeD/fwD4/x8A/v8HgP//AeD/fwD8/x8A//8HwP//APD/PwD8/w8A//8DwP//APD/PwD8/w8A//8DgP//AOD/PwD4/w8A/v8DgP//AOD/PwD4/w8A/v8DgP//AOD/PwD4/w8A/v8DgP//AOD/HwD4HwAAAAAAAAAAAAAAAACA/wEA4H8AAPgfAAD+/wfA//8B8P9/APz/HwD//weA//8B4P9/APj/HwD+/weA//8B4P9/APz/HwD//wfA//8A8P8/APz/DwD//wPA//8A8P8/APz/DwD//wOA//8A4P8/APj/DwD+/wOA//8A4P8/APj/DwD+/wOA//8A4P8/APj/DwD+/wOA//8A4P8fAPgfAAAAAAAAAAAAAAAAAID/AQDgfwAA+B8AAP7/B8D//wHw/38A/P8fAP//B4D//wHg/38A+P8fAP7/B4D//wHg/38A/P8fAP//B8D//wDw/z8A/P8PAP//A8D//wDw/z8A/P8PAP//A4D//wDg/z8A+P8PAP7/A4D//wDg/z8A+P8PAP7/A4D//wDg/z8A+P8PAP7/A4D//wDg/x8A+B8AAAAAAAAAAAAAAAAAgP8BAOB/AAD4HwAA/v8HwP//AfD/fwD8/x8A//8HgP//AeD/fwD4/x8A/v8HgP//AeD/fwD8/x8A//8HwP//APD/PwD8/w8A//8DwP//APD/PwD8/w8A//8DgP//AOD/PwD4/w8A/v8DgP//AOD/PwD4/w8A/v8DgP//AOD/PwD4/w8A/v8DgP//AOD/HwD4HwAAAAAAAAAAAA==';
  const silhouette = L.shadeReader(SHADE, 30, 42, 4);
  const film = document.querySelector('.notch-film');
  shine(hero, {
    // The rings share a centre with the dog: the golden point on a wide screen (see home.css).
    centre: ({ width: w, height: h }) => (w > 820 ? { x: w * 0.618, y: h * 0.382 } : { x: w / 2, y: 104 + 369 * Math.min((h * 0.618 - 112) / 1031, (w / 2 - 8) / 446) }),
    calm: () => [...lines(hero.querySelector('h1')), ...lines(hero.querySelector('.first'), true), ...[...document.querySelectorAll('.top .name, .top nav')].map((el) => el.getBoundingClientRect())],
    each: (base, s) => {
      const f = film.getBoundingClientRect();
      const time = window.notchTime();
      const x0 = f.left - base.left;
      const y0 = f.top - base.top;
      s.shade = (x, y) => silhouette(time, (x - x0) / f.width, (y - y0) / f.height);
      s.dog = { look: silhouette, time, x: x0, y: y0, w: f.width, h: f.height };
      s.scroll = Math.min(1, Math.max(0, -base.top / Math.max(1, base.height)));
    },
    opening: 0.5, // one ring goes out as Notch comes together
  });
  const band = document.querySelector('.band');
  if (band) shine(band, { rise: true, centre: ({ width: w, height: h }) => (w > 820 ? { x: w * 0.854, y: h * 0.382 } : { x: w * 0.854, y: h - 55 }), calm: () => [...band.querySelectorAll('p')].flatMap((el) => lines(el, true)) });
})();

// The opening paragraph lights up word by word as it scrolls in.
(() => {
  const L = window.NotchLight;
  const p = document.querySelector('.lit');
  if (!L || !p || window.Light.still) return;
  const words = p.textContent.split(' ');
  p.textContent = '';
  const spans = words.map((word, i) => { const el = document.createElement('span'); el.textContent = word; p.append(i ? ' ' : '', el); return el; });
  const mix = (a, b, q) => a.map((v, i) => Math.round(v + (b[i] - v) * q));
  const dim = [74, 81, 78];
  const full = [240, 242, 238];
  let queued = false;
  const light = () => {
    queued = false;
    const r = p.getBoundingClientRect();
    const reach = ((innerHeight * 0.92 - r.top) / (r.height + innerHeight * 0.28)) * (spans.length + 9);
    spans.forEach((el, i) => {
      const q = Math.min(1, Math.max(0, (reach - i) / 9));
      const hue = L.glare[L.hue(i / 13)];
      const c = q < 0.45 ? mix(dim, hue, q / 0.45) : mix(hue, full, (q - 0.45) / 0.55);
      const value = `rgb(${c.join()})`;
      if (el.style.color !== value) el.style.color = value;
    });
  };
  const ask = () => { if (!queued) { queued = true; requestAnimationFrame(light); } };
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', ask);
  light();
})();

// The ledger draws one build at a time.
(() => {
  if (!window.Light) return;
  const { surface, press } = window.Light;
  // The ledger: one dash per operation, Neural Engine first, then CPU.
  const builds = document.querySelector('.builds');
  const host = document.querySelector('.ledger-draw');
  if (builds && host) {
    let ane = 2147;
    let cpu = 82;
    const art = surface(host, (s) => {
      const deep = s.w < 700 ? 40 : 16;
      const cols = Math.ceil(2360 / deep) + 1 + Math.ceil(13 / deep); // the largest build sets the scale
      const after = Math.ceil(ane / deep) + 1; // the CPU's dashes stand apart, one column over
      const cell = s.w / cols;
      s.h = cell * deep;
      s.width = Math.max(1.5, cell * 0.32);
      const marks = [];
      for (let k = 0; k < ane + cpu; k++) { const n = k < ane ? k : k - ane; marks.push({ x: (Math.floor(n / deep) + (k < ane ? 0.5 : after + 0.5)) * cell, y: ((n % deep) + 0.5) * cell, len: cell * 0.46, kind: k < ane ? 0 : 1, row: -2 }); }
      return marks;
    });
    const buttons = [...builds.querySelectorAll('button')];
    if (art) {
      for (const b of buttons) b.addEventListener('click', () => { press(buttons, b); ane = Number(b.dataset.ane); cpu = Number(b.dataset.cpu); art.again(); });
      builds.hidden = false;
    }
  }
})();
