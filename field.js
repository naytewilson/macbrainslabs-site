// The light on the home page. A field of Notch's dashes, laid in rings around
// Notch like the grooves on a silicon wafer, lit by one lamp that slowly turns.
// Colour comes from thin-film interference, so it runs through the whole
// spectrum with the angle and never settles on one hue.
//
// Everything here is a pure function of time, size and pointer. The page draws
// it on a canvas, and the same code draws test frames outside a browser.
((root) => {
  const TAU = Math.PI * 2;
  const GOLDEN = Math.PI * (3 - Math.sqrt(5)); // 137.5 degrees: each ring starts one golden angle on, so dashes never line up
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const hash = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };

  // Colour of light reflected by an oxide film of thickness d, in nanometres.
  const HUES = 96;
  const FILM_MIN = 232;
  const FILM_SPAN = 318;
  function film(d) {
    const c = [630, 532, 455].map((nm) => 0.5 - 0.5 * Math.cos((4 * Math.PI * 1.46 * d) / nm));
    const top = Math.max(c[0], c[1], c[2]) || 1;
    // Lift to an even brightness, so no part of the sweep goes dark.
    // Real films are never pure: some white light always comes back too.
    return c.map((v) => Math.round(255 * clamp(0.36 + 0.64 * (v / top), 0, 1)));
  }
  const table = Array.from({ length: HUES }, (_, i) => film(FILM_MIN + (FILM_SPAN * i) / (HUES - 1)));
  // The same colours where the lamp hits square on and washes them out.
  const glare = table.map((c) => c.map((v) => Math.round(v + (255 - v) * 0.55)));
  // Thickness folds back on itself, so the colour never jumps.
  const hue = (u) => { let f = u - 2 * Math.floor(u / 2); if (f > 1) f = 2 - f; return Math.min(HUES - 1, (f * HUES) | 0); };

  const LEVELS = 8;
  const WHITE = HUES * 2; // one more row in the table, for dashes no light is on
  const styles = [];
  const style = (h, a) => {
    const k = h * LEVELS + a;
    if (!styles[k]) {
      const c = h === WHITE ? [226, 230, 226] : h < HUES ? table[h] : glare[h - HUES];
      styles[k] = `rgba(${c[0]},${c[1]},${c[2]},${((a + 1) / LEVELS).toFixed(3)})`;
    }
    return styles[k];
  };

  // Dashes are collected by colour and drawn one colour at a time.
  function sheet() {
    const bins = new Map();
    return {
      add(h, alpha, x, y, dx, dy) {
        const a = Math.ceil(alpha * LEVELS) - 1;
        if (a < 0) return;
        const k = h * LEVELS + Math.min(a, LEVELS - 1);
        let b = bins.get(k);
        if (!b) bins.set(k, (b = []));
        b.push(x - dx, y - dy, x + dx, y + dy);
      },
      paint(ctx, width) {
        ctx.lineWidth = width;
        ctx.lineCap = 'round';
        for (const [k, b] of bins) {
          ctx.strokeStyle = style(Math.floor(k / LEVELS), k % LEVELS);
          ctx.beginPath();
          for (let i = 0; i < b.length; i += 4) { ctx.moveTo(b[i], b[i + 1]); ctx.lineTo(b[i + 2], b[i + 3]); }
          ctx.stroke();
        }
      },
    };
  }

  // How quiet the words near a point ask it to be.
  function quiet(x, y, s) {
    let calm = 1;
    let clear = 1;
    for (const b of s.quiet) {
      const ex = Math.max(b.x - x, x - b.x - b.w, 0);
      const ey = Math.max(b.y - y, y - b.y - b.h, 0);
      const away = Math.sqrt(ex * ex + ey * ey);
      calm = Math.min(calm, 0.1 + 0.9 * smooth(4, 55, away));
      if (b.clear) clear = Math.min(clear, smooth(8, 21, away)); // small print gets no dashes at all
    }
    return { calm, clear };
  }
  const edges = (y, s) => (s.rise ? smooth(6, 200, y) : 1) * (s.fall ? 1 - smooth(s.h - 150, s.h - 6, y) : 1);

  // One dash of the field. Writes hue, alpha, angle and length into out.
  // s: { t, w, h, pitch, cx, cy, scroll, pointer: {x, y, on}, taps: [{x, y, t}],
  //      quiet: [{x, y, w, h, clear}], shade(x, y) -> 0..1 over the dog,
  //      rise, fall: whether it fades at the top and bottom edges }
  function dash(x, y, s, out) {
    const rx = x - s.cx;
    const ry = y - s.cy;
    const r = Math.sqrt(rx * rx + ry * ry);
    const phi = Math.atan2(ry, rx);
    const lamp = s.t * 0.16 + 0.6 + s.scroll * 1.5;

    // The groove runs around the centre. The lamp lights two opposite wedges of it.
    let angle = phi + Math.PI / 2 + 0.1 * Math.sin(r / 97 - s.t * 0.4);
    const twist = 0.55 * Math.sin(r / 260 - s.t * 0.21);
    const c1 = Math.cos(phi - lamp + twist);
    const c2 = Math.cos(phi - lamp * 0.62 + 1.9 - twist * 1.4);
    let light = 1.12 * Math.pow(Math.abs(c1), 5) + 0.7 * Math.pow(Math.abs(c2), 14);
    light *= 0.82 + 0.18 * Math.sin(r / 41 + s.t * 0.5);
    let u = r / (s.pitch * 23) + 0.3 * Math.sin(phi - lamp) + s.t * 0.04 + s.scroll * 0.6;

    // A finger or a pointer pulls the dashes round it and brings its own light.
    if (s.pointer.on > 0.01) {
      const px = x - s.pointer.x;
      const py = y - s.pointer.y;
      const q = Math.exp(-(px * px + py * py) / (2 * 88 * 88)) * s.pointer.on;
      if (q > 0.01) {
        let turn = Math.atan2(py, px) + Math.PI / 2 - angle;
        turn -= Math.PI * Math.round(turn / Math.PI);
        angle += turn * Math.min(1, q * 1.5);
        light += q * 1.15;
        u += q * 0.55;
      }
    }
    for (const tap of s.taps) {
      const age = s.t - tap.t;
      if (age < 0 || age > 2.6) continue;
      const tx = x - tap.x;
      const ty = y - tap.y;
      const d = (Math.sqrt(tx * tx + ty * ty) - 520 * age) / 44;
      if (d > 3 || d < -5) continue;
      const wave = (d > 0 ? Math.exp(-d * d) : Math.exp(d * 0.9)) * Math.exp(-age * 1.15);
      angle += wave * 1.7;
      light += wave * 1.3;
      u += wave * 0.7;
    }

    // Calm behind words, dark behind Notch, gone by one edge.
    const { calm, clear } = quiet(x, y, s);
    const open = (1 - s.shade(x, y)) * edges(y, s) * clear;
    light = clamp(light, 0, 1.25) * calm * open;
    const rest = 0.115 * open * (0.35 + 0.65 * calm);
    out.alpha = clamp(rest + light * 0.95, 0, 1);
    out.lit = light;
    out.hue = light > 0.06 ? hue(u) + (light > 0.92 ? HUES : 0) : WHITE;
    out.angle = angle;
    out.len = 0.05 + 0.36 * smooth(0.02, 0.55, light);
  }

  const cell = { alpha: 0, lit: 0, hue: 0, angle: 0, len: 0 };
  // Rings of dashes, a dash's width apart, out to the furthest corner.
  function eachSpot(s, put) {
    const p = s.pitch;
    const far = Math.hypot(Math.max(s.cx, s.w - s.cx), Math.max(s.cy, s.h - s.cy));
    for (let k = 1; k * p * 0.86 < far; k++) {
      const r = k * p * 0.86;
      const n = Math.max(6, Math.round((TAU * r) / (p * 1.08)));
      const shift = k * GOLDEN;
      for (let i = 0; i < n; i++) {
        const a = shift + (i / n) * TAU;
        const x = s.cx + r * Math.cos(a);
        const y = s.cy + r * Math.sin(a);
        if (x < -p || y < -p || x > s.w + p || y > s.h + p) continue;
        put(x, y);
      }
    }
  }
  function drawField(ctx, s) {
    const p = s.pitch;
    const marks = sheet();
    eachSpot(s, (x, y) => {
      dash(x, y, s, cell);
      if (cell.alpha < 0.03) return;
      const l = cell.len * p;
      marks.add(cell.hue, cell.alpha, x, y, Math.cos(cell.angle) * l, Math.sin(cell.angle) * l);
    });
    marks.paint(ctx, p * 0.17);
  }

  // The same field drawn by the graphics chip. dash() costs a full frame of processor time on an older
  // iPad, so there this shader works out every dash instead. It is dash() line for line, with the same
  // colour steps, and it is all or nothing: null means the caller draws with drawField.
  const VERTEX = `
precision highp float;
attribute vec4 spot;  // x, y, distance and direction from the centre
attribute vec4 still; // calm, clear times edge, corner
uniform float t, scroll, pitch, ratio;
uniform vec2 size;
uniform vec3 pointer;
uniform vec3 taps[4];
uniform vec4 dog;
uniform vec2 grid;
uniform sampler2D colours, shade;
varying vec4 paint;
varying vec2 at;
varying float half_;
float bit(vec2 c) { return texture2D(shade, (clamp(c, vec2(-1.0), grid) + 1.5) / (grid + 2.0)).r; }
void main() {
  float x = spot.x, y = spot.y, r = spot.z, phi = spot.w;
  float lamp = t * 0.16 + 0.6 + scroll * 1.5;
  float angle = phi + ${(Math.PI / 2).toFixed(8)} + 0.1 * sin(r / 97.0 - t * 0.4);
  float twist = 0.55 * sin(r / 260.0 - t * 0.21);
  float c1 = abs(cos(phi - lamp + twist));
  float c2 = abs(cos(phi - lamp * 0.62 + 1.9 - twist * 1.4));
  float light = 1.12 * pow(c1, 5.0) + 0.7 * pow(c2, 14.0);
  light *= 0.82 + 0.18 * sin(r / 41.0 + t * 0.5);
  float u = r / (pitch * 23.0) + 0.3 * sin(phi - lamp) + t * 0.04 + scroll * 0.6;
  if (pointer.z > 0.01) {
    vec2 p = spot.xy - pointer.xy;
    float q = exp(-dot(p, p) / 15488.0) * pointer.z;
    if (q > 0.01) {
      float turn = atan(p.y, p.x) + ${(Math.PI / 2).toFixed(8)} - angle;
      turn -= ${Math.PI.toFixed(8)} * floor(turn / ${Math.PI.toFixed(8)} + 0.5);
      angle += turn * min(1.0, q * 1.5);
      light += q * 1.15;
      u += q * 0.55;
    }
  }
  for (int i = 0; i < 4; i++) {
    float age = t - taps[i].z;
    if (age < 0.0 || age > 2.6) continue;
    float d = (distance(spot.xy, taps[i].xy) - 520.0 * age) / 44.0;
    if (d > 3.0 || d < -5.0) continue;
    float wave = (d > 0.0 ? exp(-d * d) : exp(d * 0.9)) * exp(-age * 1.15);
    angle += wave * 1.7;
    light += wave * 1.3;
    u += wave * 0.7;
  }
  float dark = 0.0;
  if (dog.z > 0.0) {
    vec2 f = (spot.xy - dog.xy) / dog.zw * grid - 0.5;
    vec2 i = floor(f), a = f - i;
    dark = smoothstep(0.3, 0.8, mix(mix(bit(i), bit(i + vec2(1.0, 0.0)), a.x), mix(bit(i + vec2(0.0, 1.0)), bit(i + 1.0), a.x), a.y));
  }
  float open = (1.0 - dark) * still.y;
  light = clamp(light, 0.0, 1.25) * still.x * open;
  float alpha = clamp(0.115 * open * (0.35 + 0.65 * still.x) + light * 0.95, 0.0, 1.0);
  if (alpha < 0.03) { gl_Position = vec4(2.0, 2.0, 0.0, 1.0); return; }
  float fold = mod(u, 2.0);
  if (fold > 1.0) fold = 2.0 - fold;
  float hue = light > 0.06 ? min(${HUES - 1}.0, floor(fold * ${HUES}.0)) + (light > 0.92 ? ${HUES}.0 : 0.0) : ${WHITE}.0;
  paint = vec4(texture2D(colours, vec2((hue + 0.5) / ${WHITE + 1}.0, 0.5)).rgb, ceil(alpha * ${LEVELS}.0) / ${LEVELS}.0);
  half_ = (0.05 + 0.36 * smoothstep(0.02, 0.55, light)) * pitch * ratio;
  float round_ = pitch * 0.085 * ratio;
  at = still.zw * vec2(half_ + round_ + 1.0, round_ + 1.0);
  float c = cos(angle), s = sin(angle);
  vec2 pos = (spot.xy * ratio + vec2(at.x * c - at.y * s, at.x * s + at.y * c)) / size * 2.0 - 1.0;
  gl_Position = vec4(pos.x, -pos.y, 0.0, 1.0);
}`;
  const FRAGMENT = `
precision highp float;
uniform float pitch, ratio;
varying vec4 paint;
varying vec2 at;
varying float half_;
void main() {
  float d = length(vec2(max(abs(at.x) - half_, 0.0), at.y)) - pitch * 0.085 * ratio;
  float a = paint.a * clamp(0.5 - d, 0.0, 1.0);
  gl_FragColor = vec4(paint.rgb * a, a);
}`;
  const BATCH = 16384; // four corners each, as many as 16-bit indices reach
  function glow(canvas) {
    const gl = canvas.getContext('webgl', { alpha: true, antialias: false, depth: false, stencil: false, failIfMajorPerformanceCaveat: true });
    if (!gl) return null;
    let u, spot, still, spots, count, seen;
    const texture = (unit, w, h, format, data) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, format, w, h, 0, format, gl.UNSIGNED_BYTE, data);
    };
    function build() {
      if (gl.getParameter(gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS) < 2) return false;
      const program = gl.createProgram();
      for (const [type, text] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, text);
        gl.compileShader(shader);
        gl.attachShader(program, shader);
      }
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false;
      gl.useProgram(program);
      u = {};
      for (const name of ['t', 'scroll', 'pitch', 'ratio', 'size', 'pointer', 'taps', 'dog', 'grid', 'colours', 'shade']) u[name] = gl.getUniformLocation(program, name);
      spot = gl.getAttribLocation(program, 'spot');
      still = gl.getAttribLocation(program, 'still');
      const order = new Uint16Array(BATCH * 6);
      for (let i = 0; i < BATCH; i++) order.set([0, 1, 2, 2, 1, 3].map((n) => i * 4 + n), i * 6);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, order, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.enableVertexAttribArray(spot);
      gl.enableVertexAttribArray(still);
      texture(0, WHITE + 1, 1, gl.RGB, new Uint8Array([...table, ...glare, [226, 230, 226]].flat()));
      texture(1, 1, 1, gl.LUMINANCE, new Uint8Array(1));
      gl.uniform1i(u.colours, 0);
      gl.uniform1i(u.shade, 1);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      seen = null;
      return true;
    }
    if (!build()) return null;
    const load = () => { if (spots) gl.bufferData(gl.ARRAY_BUFFER, spots, gl.STATIC_DRAW); };
    canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
    canvas.addEventListener('webglcontextrestored', () => { if (build()) load(); });
    return {
      // Everything about a dash that stays put until the page is laid out again.
      lay(s) {
        const list = [];
        eachSpot(s, (x, y) => {
          const { calm, clear } = quiet(x, y, s);
          const bare = clear * edges(y, s);
          if (bare < 0.005) return;
          const rx = x - s.cx;
          const ry = y - s.cy;
          for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) list.push(x, y, Math.sqrt(rx * rx + ry * ry), Math.atan2(ry, rx), calm, bare, a, b);
        });
        spots = new Float32Array(list);
        count = spots.length / 32;
        load();
      },
      draw(s, ratio) {
        if (gl.isContextLost()) return;
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform1f(u.t, s.t);
        gl.uniform1f(u.scroll, s.scroll);
        gl.uniform1f(u.pitch, s.pitch);
        gl.uniform1f(u.ratio, ratio);
        gl.uniform2f(u.size, canvas.width, canvas.height);
        gl.uniform3f(u.pointer, s.pointer.x, s.pointer.y, s.pointer.on);
        const taps = new Float32Array(12).fill(-99);
        s.taps.slice(0, 4).forEach((tap, i) => taps.set([tap.x, tap.y, tap.t], i * 3));
        gl.uniform3fv(u.taps, taps);
        const dog = s.dog;
        gl.uniform4f(u.dog, dog ? dog.x : 0, dog ? dog.y : 0, dog ? dog.w : 0, dog ? dog.h : 0);
        if (dog) {
          const key = dog.look.key(dog.time);
          if (key !== seen) {
            seen = key;
            gl.activeTexture(gl.TEXTURE1);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, dog.look.cols + 2, dog.look.rows + 2, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, dog.look.picture(dog.time));
            gl.uniform2f(u.grid, dog.look.cols, dog.look.rows);
          }
        }
        for (let from = 0; from < count; from += BATCH) {
          gl.vertexAttribPointer(spot, 4, gl.FLOAT, false, 32, from * 128);
          gl.vertexAttribPointer(still, 4, gl.FLOAT, false, 32, from * 128 + 16);
          gl.drawElements(gl.TRIANGLES, Math.min(BATCH, count - from) * 6, gl.UNSIGNED_SHORT, 0);
        }
      },
    };
  }

  const WHEEL = ['#6ecdff', '#c4ff9a', '#ffc25c', '#ff6ea5', '#c55fff', '#74abff', '#5eff8e', '#96ff5e', '#6ecdff']; // --light in styles.css, closed into a ring
  // A dot in a chart: plain, hollow (ring) or, for kind 1, always in the light.
  // The light goes round it the way it goes round Notch. On a plain dot it stays on the rim, so a
  // touched dot never reads as one the key calls lit.
  function disc(ctx, m, x, y, r, light, e, t) {
    const lit = m.kind === 1 ? 1 : clamp(light * 1.15, 0, 1);
    const put = (paint, alpha, rim) => {
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(x, y, rim ? r - 1.5 : r, 0, TAU);
      if (rim) { ctx.lineWidth = 3; ctx.strokeStyle = paint; ctx.stroke(); } else { ctx.fillStyle = paint; ctx.fill(); }
    };
    if (m.ring) { ctx.globalAlpha = e; ctx.fillStyle = '#0d0f0f'; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
    if (m.kind !== 1) put(m.ring ? '#aab1ad' : '#f0f2ee', e, m.ring);
    if (lit > 0.03) {
      const g = ctx.createConicGradient ? ctx.createConicGradient(t * 0.5 + x / 90, x, y) : ctx.createLinearGradient(x - r, y - r, x + r, y + r);
      WHEEL.forEach((c, i) => g.addColorStop(i / (WHEEL.length - 1), c));
      put(g, e * lit, m.kind !== 1);
    }
    ctx.globalAlpha = 1;
  }

  // Charts. marks: [{x, y, len, kind}] with kind 0 plain, 1 lit, 2 dim, 3 under the turning lamp, and row
  // for the row it belongs to. up stands a dash on end, wide and base set its width and its strength
  // out of the light, and r makes it a dot. T is seconds since the chart came on screen.
  // held is the selected row, eased, and was the one before it; pointer as above.
  function drawMarks(ctx, marks, s) {
    const sheets = new Map();
    const dots = [];
    for (let k = 0; k < marks.length; k++) {
      const m = marks[k];
      const seed = hash(k, m.row + 1);
      const e0 = clamp((s.T - (m.x / s.w) * 0.55 - seed * 0.28) / 0.6, 0, 1);
      if (e0 <= 0) continue;
      const e = 1 - Math.pow(1 - e0, 3);
      const far = 1 - e;
      const x = m.x + far * (seed - 0.5) * 90;
      const y = m.y - far * (18 + 46 * hash(m.row + 3, k));
      const angle = far * (seed - 0.5) * 7 + (m.up ? Math.PI / 2 : 0);
      let light = m.kind === 1 ? 0.85 : 0;
      if (m.kind === 3) light = 0.95 * Math.pow(Math.abs(Math.cos(Math.atan2(y - s.h * 1.1, x - s.w * 0.618) * 1.5 - s.t * 0.16)), 3); // the page's lamp, turning
      const pass = (x - (s.T * 0.9 - 0.25) * s.w) / 70; // the lamp goes over once as they land
      light = Math.max(light, Math.exp(-pass * pass));
      // After that it keeps coming back, slowly, for as long as the chart is on screen.
      const again = (x + y * 0.35) / s.w - ((s.t * 0.085 + 0.1) % 1.7) + 0.25;
      light = Math.max(light, 0.8 * Math.exp(-again * again * 160) * (s.t > 2.4 ? 1 : 0));
      const held = m.row === s.held ? s.hold : m.row === s.was ? 1 - s.hold : 0;
      light = Math.max(light, 0.95 * held);
      if (s.pointer.on > 0.01) {
        const px = x - s.pointer.x;
        const py = y - s.pointer.y;
        light = Math.max(light, s.pointer.on * Math.exp(-(px * px + py * py) / (2 * 42 * 42)));
      }
      if (m.r) { dots.push([m, x, y, m.r * (0.3 + 0.7 * e) * (1 + 0.2 * Math.max(held, light * 0.7)), light, e]); continue; }
      const l = Math.max(0.01, m.len / 2) * (0.3 + 0.7 * e);
      const plain = m.base || (m.kind === 2 ? 0.34 : 0.72);
      const wide = m.wide || s.width;
      let out = sheets.get(wide);
      if (!out) sheets.set(wide, (out = sheet()));
      if (light > 0.3) out.add(hue(x / 210 + y / 420 + s.t * 0.1) + (light > 0.9 ? HUES : 0), clamp(e * (plain + light * 0.5), 0, 1), x, y, Math.cos(angle) * l, Math.sin(angle) * l);
      else out.add(WHITE, e * plain, x, y, Math.cos(angle) * l, Math.sin(angle) * l);
    }
    for (const [wide, out] of sheets) out.paint(ctx, wide);
    for (const [m, x, y, r, light, e] of dots) disc(ctx, m, x, y, r, light, e, s.t); // dots sit on top of the dashes
  }

  // Where Notch is in the film, 4 looks a second, as a coarse grid of bits.
  // Returns 0..1, soft at the edge, for a point given in film units (0..1).
  function shadeReader(data, cols, rows, fps) {
    const raw = typeof atob === 'function' ? Uint8Array.from(atob(data), (c) => c.charCodeAt(0)) : Uint8Array.from(Buffer.from(data, 'base64'));
    const size = Math.ceil((cols * rows) / 8);
    const count = Math.floor(raw.length / size);
    const at = (f, i, j) => {
      if (i < 0 || j < 0 || i >= cols || j >= rows) return 0;
      const n = j * cols + i;
      return (raw[f * size + (n >> 3)] >> (n & 7)) & 1;
    };
    const one = (f, u, v) => {
      const x = u * cols - 0.5;
      const y = v * rows - 0.5;
      const i = Math.floor(x);
      const j = Math.floor(y);
      const a = x - i;
      const b = y - j;
      return (at(f, i, j) * (1 - a) + at(f, i + 1, j) * a) * (1 - b) + (at(f, i, j + 1) * (1 - a) + at(f, i + 1, j + 1) * a) * b;
    };
    const look = (time, u, v) => {
      if (u < -0.03 || v < -0.03 || u > 1.03 || v > 1.03) return 0;
      const f = clamp(time * fps, 0, count - 1);
      const g = Math.floor(f);
      const n = Math.min(count - 1, g + 1);
      return smooth(0.3, 0.8, one(g, u, v) * (1 - (f - g)) + one(n, u, v) * (f - g));
    };
    // The same look as a small picture with an empty border, for glow.
    const when = (time) => clamp(time * fps, 0, count - 1);
    const pixels = new Uint8Array((cols + 2) * (rows + 2));
    look.cols = cols;
    look.rows = rows;
    look.key = when;
    look.picture = (time) => {
      const f = when(time);
      const g = Math.floor(f);
      const n = Math.min(count - 1, g + 1);
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) pixels[(j + 1) * (cols + 2) + i + 1] = Math.round(255 * (at(g, i, j) * (1 - f + g) + at(n, i, j) * (f - g)));
      return pixels;
    };
    return look;
  }

  root.NotchLight = { hue, table, glare, dash, drawField, glow, drawMarks, shadeReader, TAU };
})(typeof window === 'undefined' ? globalThis : window);
