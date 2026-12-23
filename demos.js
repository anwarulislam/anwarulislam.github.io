'use strict';
// One small working piece per project. Everything runs in the page: no network,
// no microphone, no models.

/* ---------- Hoppscotch: one interface, four protocols ---------- */
{
  const input = $('#wire-msg'), out = $('#wire-bytes'), note = $('#wire-note');
  const utf8 = new TextEncoder();
  const hex = bytes => [...bytes].map(b => b.toString(16).padStart(2, '0')).join(' ');
  const mark = s => { const b = document.createElement('b'); b.textContent = s; return b; };
  const protocols = {
    ws(text) {
      const body = utf8.encode(text);
      return [[hex([0x81, body.length]), ' ', mark(hex(body))], 'A text frame. Two header bytes, then your message in UTF-8.'];
    },
    sse(text) {
      return [['data: ', mark(text), '\\n\\n'], 'Plain text over an open HTTP response. A blank line ends each event.'];
    },
    io(text) {
      return [['42["message",', mark(JSON.stringify(text)), ']'], 'The digits 4 and 2 mean “message” and “event”. The rest is JSON.'];
    },
    mqtt(text) {
      const topic = utf8.encode('dhaka'), body = utf8.encode(text);
      return [[hex([0x30, 2 + topic.length + body.length, 0, topic.length, ...topic]), ' ', mark(hex(body))], 'A publish packet to the topic “dhaka”. Your message is the highlighted part.'];
    },
  };
  const draw = () => {
    const [parts, text] = protocols[$('input[name=proto]:checked').value](input.value);
    out.replaceChildren(...parts);
    note.textContent = text;
  };
  $('#wire').addEventListener('input', draw);
  draw();
}

/* ---------- Bolo: text lands at the cursor ---------- */
{
  const field = $('#talk-text'), button = $('#talk-btn'), note = $('#talk-note');
  const canvas = $('#talk-wave'), ctx = canvas.getContext('2d');
  const lines = [
    'the snapping feels right, but the playhead should win when two edges are close. ',
    'can you check what happens when a clip is shorter than one frame? ',
    'let’s ship it on Thursday and keep the old shortcut for a week. ',
  ];
  let next = 0, talking = false, level = 0, began = 0, frame, pending;
  const history = Array(90).fill(0);

  function wave() {
    const w = canvas.width = canvas.clientWidth * devicePixelRatio, h = canvas.height = 72 * devicePixelRatio;
    const step = w / history.length;
    ctx.fillStyle = getComputedStyle(canvas).getPropertyValue('--clip') || '#ffb84a';
    history.forEach((v, i) => {
      const bar = Math.max(3 * devicePixelRatio, v * h);
      ctx.fillRect(i * step, (h - bar) / 2, step * .56, bar);
    });
  }
  function tick(now) {
    const s = (now - began) / 1000;
    // Syllables inside phrases, roughly the rhythm of speech.
    const phrase = Math.max(0, Math.sin(s * 1.9 + .4)) ** .4;
    const target = talking ? phrase * (.25 + .7 * Math.abs(Math.sin(s * 11) * Math.sin(s * 6.3 + 1))) : 0;
    level += (target - level) * .4;
    history.push(level);
    history.shift();
    wave();
    frame = talking || history.some(v => v > .01) ? requestAnimationFrame(tick) : undefined;
  }
  function start() {
    if (talking || pending) return;
    talking = true;
    began = performance.now();
    button.dataset.on = '';
    button.textContent = 'Listening. Let go to type';
    frame ??= requestAnimationFrame(tick);
  }
  function stop() {
    if (!talking) return;
    talking = false;
    delete button.dataset.on;
    button.textContent = 'Hold to talk';
    if (performance.now() - began < 350) { note.textContent = 'Hold the button a little longer.'; return; }
    pending = setTimeout(() => {
      pending = undefined;
      field.setRangeText(lines[next++ % lines.length], field.selectionStart, field.selectionEnd, 'end');
      note.textContent = 'Typed at your cursor. Move the cursor and try again.';
    }, 420);
  }
  field.setSelectionRange(field.value.length, field.value.length);
  button.addEventListener('pointerdown', e => { if (!e.button) { button.setPointerCapture(e.pointerId); start(); } });
  for (const type of ['pointerup', 'pointercancel', 'blur']) button.addEventListener(type, stop);
  button.addEventListener('contextmenu', e => e.preventDefault());
  button.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); start(); } });
  button.addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); stop(); } });
  new ResizeObserver(wave).observe(canvas);
}

/* ---------- ImagineArt: a graph you can relight and resize ---------- */
{
  const board = $('#board'), pad = $('#pad'), out = $('#scene-out');
  const wires = $$('.wires path');
  const node = name => $(`[data-node=${name}]`);
  const links = [['src', 'relight'], ['relight', 'resize'], ['resize', 'out']];

  function wire() {
    const base = board.getBoundingClientRect(), stacked = getComputedStyle(board).display === 'grid';
    links.forEach(([from, to], i) => {
      const a = node(from).getBoundingClientRect(), b = node(to).getBoundingClientRect();
      const down = stacked && b.top >= a.bottom;
      const p = down ? [a.left + a.width / 2, a.bottom] : [a.right, a.top + 22];
      const q = down ? [b.left + b.width / 2, b.top] : [b.left, b.top + 22];
      p[0] -= base.left; q[0] -= base.left; p[1] -= base.top; q[1] -= base.top;
      const bend = down ? (q[1] - p[1]) / 2 : Math.max(24, Math.abs(q[0] - p[0]) / 2);
      wires[i].setAttribute('d', down
        ? `M${p}C${p[0]} ${p[1] + bend} ${q[0]} ${q[1] - bend} ${q}`
        : `M${p}C${p[0] + bend} ${p[1]} ${q[0] - bend} ${q[1]} ${q}`);
    });
  }
  for (const handle of $$('.node-name', board)) {
    handle.addEventListener('pointerdown', e => {
      if (getComputedStyle(board).display === 'grid') return;
      const el = handle.parentElement, x0 = e.clientX - el.offsetLeft, y0 = e.clientY - el.offsetTop;
      handle.setPointerCapture(e.pointerId);
      const move = ev => {
        el.style.setProperty('--x', clamp(ev.clientX - x0, 0, board.clientWidth - el.offsetWidth) + 'px');
        el.style.setProperty('--y', clamp(ev.clientY - y0, 0, board.clientHeight - el.offsetHeight) + 'px');
        wire();
      };
      handle.addEventListener('pointermove', move);
      handle.addEventListener('lostpointercapture', () => handle.removeEventListener('pointermove', move), { once: true });
    });
  }

  // A kettle and two glasses of tea, ray-marched so the light is real light.
  const shader = `precision highp float;
uniform vec2 size; uniform vec2 light; uniform float flatLight;
float ell(vec3 p, vec3 r){ float k=length(p/r); return k*(k-1.)/length(p/(r*r)); }
float cap(vec3 p, vec3 a, vec3 b, float r0, float r1){ vec3 pa=p-a, ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return length(pa-ba*h)-mix(r0,r1,h); }
float cyl(vec3 p, float h, float r){ vec2 d=vec2(length(p.xz)-r, abs(p.y)-h); return min(max(d.x,d.y),0.)+length(max(d,0.)); }
float smin(float a, float b, float k){ float h=clamp(.5+.5*(b-a)/k,0.,1.); return mix(b,a,h)-k*h*(1.-h); }
vec2 pick(vec2 a, vec2 b){ return a.x<b.x?a:b; }
float glass(vec3 p){ float r=.21+.07*(p.y/.7)+.018*cos(p.y*13.); return max(length(p.xz)-r, max(-p.y, p.y-.7))*.85; }
vec2 map(vec3 p){
  vec2 d=vec2(p.y,1.);
  d=pick(d, vec2(3.2+p.z,1.));
  vec3 k=p-vec3(.15,0.,-.1);
  float body=max(ell(k-vec3(0.,.62,0.),vec3(.82,.66,.82)), .06-k.y);
  body=smin(body, cap(k,vec3(.55,.5,0.),vec3(1.2,1.12,0.),.17,.075), .12);
  float lid=ell(k-vec3(0.,1.24,0.),vec3(.4,.1,.4));
  d=pick(d, vec2(min(body,lid),2.));
  d=pick(d, vec2(length(k-vec3(0.,1.4,0.))-.09,3.));
  vec3 h=k-vec3(0.,1.12,0.); vec2 q=vec2(length(h.xy)-.7,h.z);
  d=pick(d, vec2(max(length(q)-.045,-h.y+.02),3.));
  d=pick(d, vec2(glass(p-vec3(-1.12,0.,.62)),4.));
  d=pick(d, vec2(glass(p-vec3(-1.95,0.,.1)),4.));
  d=pick(d, vec2(cyl(p-vec3(1.45,.06,.75),.035,.3)-.025,5.));
  d=pick(d, vec2(cyl(p-vec3(1.55,.17,.7),.035,.3)-.025,5.));
  d=pick(d, vec2(length((p-vec3(2.9,.42,-.7)))-.42,6.));
  return d;
}
vec3 normal(vec3 p){ vec2 e=vec2(.0015,-.0015); return normalize(e.xyy*map(p+e.xyy).x+e.yyx*map(p+e.yyx).x+e.yxy*map(p+e.yxy).x+e.xxx*map(p+e.xxx).x); }
float shadow(vec3 o, vec3 d, float far){ float r=1., t=.03; for(int i=0;i<44;i++){ float h=map(o+d*t).x; r=min(r,11.*h/t); t+=clamp(h,.02,.25); if(r<.002||t>far) break; } return clamp(r,0.,1.); }
void main(){
  // The centre square always fits, so a new ratio reveals more of the table.
  vec2 uv=(gl_FragCoord.xy-.5*size)/min(size.x,size.y);
  vec3 ro=vec3(0.,1.75,6.2), f=normalize(vec3(0.,.72,0.)-ro), r=normalize(cross(f,vec3(0.,1.,0.))), u=cross(r,f);
  vec3 rd=normalize(f*1.75+r*uv.x+u*uv.y);
  float t=0.; vec2 hit=vec2(1.,0.);
  for(int i=0;i<110;i++){ hit=map(ro+rd*t); if(hit.x<.0008*t||t>24.) break; t+=hit.x*.9; }
  vec3 p=ro+rd*t, n=normal(p), c=vec3(.43,.36,.66); float gloss=0.;
  if(hit.y<1.5) c=p.z<-3.15?vec3(.46,.38,.72):vec3(.62,.54,.84);
  else if(hit.y<2.5){ c=vec3(.86,.16,.1); gloss=1.; }
  else if(hit.y<3.5){ c=vec3(.07,.07,.09); gloss=.6; }
  else if(hit.y<4.5){ c=p.y>.62?vec3(.93,.93,.9):p.y>.56?vec3(.86,.66,.45):vec3(.68,.33,.13); gloss=.9; }
  else if(hit.y<5.5) c=vec3(.88,.62,.3);
  else { c=vec3(1.,.55,.08); gloss=.25; }
  vec3 lp=vec3(light.x*4.2,.55+light.y*3.6,2.7), l=lp-p; float dist=length(l); l/=dist;
  float sh=shadow(p+n*.004,l,dist), dif=max(dot(n,l),0.);
  float ao=clamp(map(p+n*.22).x/.22,0.,1.);
  vec3 lit=c*(vec3(1.,.86,.64)*dif*sh*19./(dist*dist+3.)+vec3(.16,.15,.27)*(.35+.65*ao));
  lit+=gloss*vec3(1.,.93,.8)*pow(max(dot(n,normalize(l-rd)),0.),70.)*sh*.9;
  lit+=gloss*vec3(.32,.3,.5)*pow(1.-max(dot(n,-rd),0.),4.)*.5;
  vec3 plain=c*(.62+.38*max(dot(n,normalize(vec3(.2,1.,.7))),0.))*(.72+.28*ao)*1.12;
  vec3 col=mix(lit,plain,flatLight);
  gl_FragColor=vec4(pow(col,vec3(.72)),1.);
}`;
  const gl = out.getContext('webgl', { antialias: false, preserveDrawingBuffer: true });
  let uniforms;
  function setup() {
    if (!gl) return false;
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'], [gl.FRAGMENT_SHADER, shader]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, source);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(s)); return false; }
      gl.attachShader(program, s);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.bindAttribLocation(program, 0, 'p');
    const loc = gl.getAttribLocation(program, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    uniforms = Object.fromEntries(['size', 'light', 'flatLight'].map(u => [u, gl.getUniformLocation(program, u)]));
    return true;
  }
  const light = { x: .22, y: .2 };
  let ratio = 16 / 9, shown = 16 / 9, queued, ready = false;
  function render(w, h, plain) {
    out.width = w;
    out.height = h;
    gl.viewport(0, 0, w, h);
    gl.uniform2f(uniforms.size, w, h);
    gl.uniform2f(uniforms.light, light.x * 2 - 1, 1 - light.y);
    gl.uniform1f(uniforms.flatLight, plain ? 1 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function draw() {
    queued = undefined;
    if (!ready) return;
    shown = still.matches || Math.abs(ratio - shown) < .004 ? ratio : shown + (ratio - shown) * .24;
    const box = out.parentElement, scale = Math.min(devicePixelRatio, 1.5);
    const tallest = getComputedStyle(board).display === 'grid' ? 420 : board.clientHeight * .6;
    const w = Math.min(box.clientWidth, tallest * shown), h = w / shown;
    out.style.width = w + 'px';
    out.style.height = h + 'px';
    render(Math.round(w * scale), Math.round(h * scale), false);
    if (shown !== ratio) ask();
  }
  const ask = () => { queued ??= requestAnimationFrame(draw); };
  function placeLight(x, y) {
    light.x = clamp(x, .04, .96);
    light.y = clamp(y, .04, .96);
    pad.style.setProperty('--lx', light.x * 100 + '%');
    pad.style.setProperty('--ly', light.y * 100 + '%');
    pad.setAttribute('aria-valuenow', Math.round(light.x * 100));
    pad.setAttribute('aria-valuetext', `${Math.round(light.x * 100)}% across, ${Math.round(100 - light.y * 100)}% up`);
    ask();
  }
  pad.addEventListener('pointerdown', e => {
    pad.setPointerCapture(e.pointerId);
    const move = ev => {
      const r = pad.getBoundingClientRect();
      placeLight((ev.clientX - r.left) / r.width, (ev.clientY - r.top) / r.height);
    };
    move(e);
    pad.addEventListener('pointermove', move);
    pad.addEventListener('lostpointercapture', () => pad.removeEventListener('pointermove', move), { once: true });
  });
  pad.addEventListener('keydown', e => {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!d) return;
    e.preventDefault();
    placeLight(light.x + d[0] * .06, light.y + d[1] * .06);
  });
  for (const radio of $$('input[name=ratio]')) radio.addEventListener('change', () => { ratio = +radio.value; ask(); });

  // Compile the shader only when the board is about to appear.
  new IntersectionObserver((entries, observer) => {
    if (!entries.some(e => e.isIntersecting)) return;
    observer.disconnect();
    ready = setup();
    if (ready) {
      render(360, 360, true);
      $('#scene-src').getContext('2d').drawImage(out, 0, 0);
      placeLight(light.x, light.y);
    } else {
      $('.out-frame').textContent = 'This demo needs WebGL, which is off in this browser.';
    }
  }, { rootMargin: '600px' }).observe(board);
  new ResizeObserver(() => { wire(); ask(); }).observe(board);
}

/* ---------- OpenCut: ripple editing on a sentence ---------- */
{
  const track = $('#ripple-track'), ripple = $('#ripple-on'), undo = $('#ripple-undo'), note = $('#ripple-note');
  const words = 'So basically when you um drag a clip the edge should actually just snap into place'.split(' ').map(text => {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'word';
    el.textContent = text;
    el.setAttribute('aria-label', `Cut “${text}”`);
    track.append(el);
    return { text, el, cut: false, gap: null };
  });
  const cuts = [];
  function layout() {
    const width = track.clientWidth, h = words[0].el.offsetHeight, space = 5;
    let x = 0, y = 0;
    for (const w of words) {
      w.gap?.remove();
      w.gap = null;
      const closed = w.cut && ripple.checked;
      w.el.hidden = w.cut;
      if (closed) continue;
      const size = w.el.offsetWidth;
      if (x && x + size > width) { x = 0; y += h + space; }
      w.el.style.transform = `translate(${x}px,${y}px)`;
      if (w.cut) {
        w.gap = document.createElement('i');
        w.gap.className = 'gap';
        w.gap.style.cssText = `width:${size}px;transform:translate(${x}px,${y}px)`;
        track.append(w.gap);
      }
      x += size + space;
    }
    track.style.height = Math.max(y + h, track.offsetHeight) + 'px';
    undo.disabled = !cuts.length;
  }
  words.forEach((w, i) => w.el.addEventListener('click', () => {
    w.cut = true;
    cuts.push(w);
    layout();
    note.textContent = ripple.checked ? 'The rest closed the gap.' : 'Ripple is off, so the gap stays.';
    (words.slice(i).find(o => !o.cut) ?? words.findLast(o => !o.cut) ?? { el: undo }).el.focus({ preventScroll: true });
  }));
  ripple.addEventListener('change', () => { layout(); note.textContent = ''; });
  undo.addEventListener('click', () => { cuts.pop().cut = false; note.textContent = ''; layout(); });
  new ResizeObserver(() => { track.style.height = ''; layout(); }).observe(track.parentElement);
  document.fonts.ready.then(layout);
}

/* ---------- Ruler: measure the install count ---------- */
{
  const canvas = $('#measure-canvas'), ctx = canvas.getContext('2d', { willReadFrequently: false }), live = $('#measure-live');
  const art = document.createElement('canvas');
  let w = 0, h = 0, a, b, pointer = null, dpr = 1;
  const color = getComputedStyle($('#ruler')).getPropertyValue('--teal').trim() || '#4fd0cf';
  const length = () => Math.round(Math.hypot(b.x - a.x, b.y - a.y));

  function paint() {
    w = canvas.clientWidth; h = canvas.clientHeight; dpr = devicePixelRatio;
    canvas.width = art.width = w * dpr;
    canvas.height = art.height = h * dpr;
    const c = art.getContext('2d');
    c.scale(dpr, dpr);
    c.fillStyle = '#14161b';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#eceef1';
    c.textBaseline = 'alphabetic';
    c.font = '800 100px Anybody, "Arial Black", sans-serif';
    const text = '48,151', m = c.measureText(text);
    const size = Math.min((w - 48) / m.width * 100, h * .92);
    c.font = `800 ${size}px Anybody, "Arial Black", sans-serif`;
    const fit = c.measureText(text), x = (w - fit.width) / 2;
    const y = (h + fit.actualBoundingBoxAscent) / 2;
    c.fillText(text, x, y);
    // Start with one finished measurement, edge to edge.
    const mid = y - fit.actualBoundingBoxAscent * .5;
    a = { x: x - fit.actualBoundingBoxLeft, y: mid };
    b = { x: x + fit.actualBoundingBoxRight, y: mid };
    draw();
  }
  function draw() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(art, 0, 0);
    ctx.scale(dpr, dpr);
    const angle = Math.atan2(b.y - a.y, b.x - a.x);
    ctx.strokeStyle = ctx.fillStyle = color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
    for (const p of [a, b]) {
      ctx.moveTo(p.x - Math.sin(angle) * 14, p.y + Math.cos(angle) * 14);
      ctx.lineTo(p.x + Math.sin(angle) * 14, p.y - Math.cos(angle) * 14);
    }
    ctx.stroke();
    const label = length() + ' px';
    ctx.font = '640 18px Geist, sans-serif';
    const tw = ctx.measureText(label).width + 20;
    const lx = clamp((a.x + b.x) / 2 - tw / 2, 6, w - tw - 6), ly = clamp((a.y + b.y) / 2 - 16, 6, h - 38);
    ctx.fillRect(lx, ly, tw, 32);
    ctx.fillStyle = '#14161b';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, lx + 10, ly + 17);
    if (pointer) loupe(pointer);
  }
  function loupe(p) {
    const r = 62, zoom = 8, cells = r * 2 / zoom;
    const cx = p.x + (p.x > w - r * 2 - 40 ? -1 : 1) * (r + 22), cy = clamp(p.y - r - 10, r + 4, h - r - 4);
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, 7);
    ctx.fillStyle = '#14161b';
    ctx.fill();
    ctx.clip();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(art, (p.x - cells / 2) * dpr, (p.y - cells / 2) * dpr, cells * dpr, cells * dpr, cx - r, cy - r, r * 2, r * 2);
    ctx.strokeStyle = '#8b93a055';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = -r; i <= r; i += zoom) { ctx.moveTo(cx + i, cy - r); ctx.lineTo(cx + i, cy + r); ctx.moveTo(cx - r, cy + i); ctx.lineTo(cx + r, cy + i); }
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.strokeRect(cx - zoom / 2, cy - zoom / 2, zoom, zoom);
    ctx.restore();
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, 7);
    ctx.stroke();
  }
  const point = e => {
    const r = canvas.getBoundingClientRect();
    return { x: clamp(e.clientX - r.left, 0, w), y: clamp(e.clientY - r.top, 0, h) };
  };
  const say = () => { live.textContent = length() + ' pixels'; };
  canvas.addEventListener('pointermove', e => {
    pointer = point(e);
    if (canvas.hasPointerCapture(e.pointerId)) {
      b = pointer;
      // Hold shift, or stay nearly level, for a straight line.
      if (e.shiftKey || Math.abs(b.y - a.y) < 7) b = { x: b.x, y: a.y };
    }
    draw();
  });
  canvas.addEventListener('pointerdown', e => {
    if (e.button) return;
    canvas.setPointerCapture(e.pointerId);
    pointer = a = b = point(e);
    draw();
  });
  canvas.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') pointer = null; say(); draw(); });
  for (const type of ['pointerleave', 'pointercancel']) canvas.addEventListener(type, () => { pointer = null; draw(); });
  canvas.addEventListener('keydown', e => {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!d) return;
    e.preventDefault();
    const by = e.shiftKey ? 10 : 1;
    b = { x: clamp(b.x + d[0] * by, 0, w), y: clamp(b.y + d[1] * by, 0, h) };
    pointer = b;
    say();
    draw();
  });
  canvas.addEventListener('blur', () => { pointer = null; draw(); });
  new ResizeObserver(() => { if (canvas.clientWidth !== w || canvas.clientHeight !== h) paint(); }).observe(canvas);
  document.fonts.load('800 100px Anybody').then(paint, paint);
}

/* ---------- 10 Minute School: 100,000 dots, no more, no fewer ---------- */
{
  const canvas = $('#crowd'), COUNT = 100000;
  let near = false, drawn = 0, pitch, cols;
  // Claim the height straight away so the timeline can trust the page length,
  // then draw when the section gets close.
  function size() {
    const width = canvas.parentElement.clientWidth;
    if (width === drawn) return;
    drawn = width;
    // Work in device pixels so each dot stays a dot.
    const px = Math.round(width * devicePixelRatio);
    pitch = Math.max(3, Math.round(3.1 * Math.sqrt(px / 1300)));
    cols = Math.floor(px / pitch);
    canvas.width = cols * pitch;
    canvas.height = Math.ceil(COUNT / cols) * pitch;
    if (near) draw();
  }
  function draw() {
    const dot = Math.max(2, Math.round(pitch * .6));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#14161b';
    ctx.beginPath();
    for (let i = 0; i < COUNT; i++) ctx.rect(i % cols * pitch, (i / cols | 0) * pitch, dot, dot);
    ctx.fill();
  }
  new IntersectionObserver((entries, observer) => {
    if (!entries.some(e => e.isIntersecting)) return;
    observer.disconnect();
    near = true;
    draw();
  }, { rootMargin: '900px' }).observe($('#school'));
  size();
  new ResizeObserver(size).observe(canvas.parentElement);
}
