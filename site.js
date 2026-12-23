'use strict';
// The timeline, the titles that stretch to fill their frame, and the page's
// few small controls. Project demos live in demos.js.

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const lerp = (a, b, p) => a + (b - a) * p;
const still = matchMedia('(prefers-reduced-motion: reduce)');

const NOW = Math.max(Date.now(), Date.parse('2026-12-23'));
const time = s => s === 'now' ? NOW : Date.parse(s);
const monthYear = new Intl.DateTimeFormat('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' });
const dayMonthYear = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

/* ---------- Type that is trimmed to fit ---------- */

// Anybody runs from 50% to 150% width. Measure both ends once, then solve for
// the width that makes a word exactly fill its frame.
const Fit = (() => {
  const probe = document.createElement('span');
  probe.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;font:800 100px/1 Anybody,"Arial Black",sans-serif;letter-spacing:-.02em';
  const stops = [50, 75, 100, 125, 150];
  const cache = new Map();
  function widths(text) {
    if (!cache.has(text)) {
      document.body.append(probe);
      probe.textContent = text;
      cache.set(text, stops.map(w => {
        probe.style.fontStretch = w + '%';
        // Add back the tracking after the last letter, which has nothing to its right.
        return probe.getBoundingClientRect().width / 100 + .02;
      }));
      probe.remove();
    }
    return cache.get(text);
  }
  function stretch(text, em) {
    const ems = widths(text);
    if (em <= ems[0]) return 50;
    for (let i = 1; i < stops.length; i++) {
      if (em <= ems[i]) return lerp(stops[i - 1], stops[i], (em - ems[i - 1]) / (ems[i] - ems[i - 1] || 1));
    }
    return 150;
  }
  // The largest type that still fits at the narrowest setting, up to a cap.
  function set(el, text, width, maxSize) {
    const size = Math.min(maxSize, width / widths(text)[0]);
    el.style.fontSize = size + 'px';
    el.style.fontStretch = stretch(text, width / size) + '%';
  }
  return { set, widths, reset: () => cache.clear() };
})();

function fitTitles() {
  for (const title of $$('.fit')) {
    const text = title.textContent.trim();
    const width = title.clientWidth;
    Fit.set(title.firstElementChild, text, width - 2, clamp(innerWidth * .19, 76, innerHeight * .36));
  }
}

/* ---------- The name: a rolling edit ---------- */

const Name = (() => {
  const box = $('#name'), cut = $('.cut'), a = $('.name-a'), b = $('.name-b');
  let at = 58, range = [30, 75];
  function layout() {
    const width = box.clientWidth, height = box.clientHeight, pad = Math.max(16, width * .018);
    if (getComputedStyle(box).flexDirection === 'column') {
      // Phones get one clip per line, each word filling its own.
      for (const clip of [a, b]) Fit.set(clip.firstElementChild, clip.textContent, width - Math.max(28, width * .06), clip.clientHeight * .98);
      return;
    }
    const A = Fit.widths('Anwarul'), B = Fit.widths('Islam');
    // One type size for both clips, small enough that both can be squeezed.
    const size = Math.min(height * .82, (width - pad * 4) / ((A[0] + B[0]) * 1.32));
    range = [
      Math.max((A[0] * size + pad * 2) / width * 100, 100 - (B[4] * size + pad * 2) / width * 100),
      Math.min(100 - (B[0] * size + pad * 2) / width * 100, (A[4] * size + pad * 2) / width * 100),
    ];
    if (range[0] > range[1]) range = [58, 58];
    at = clamp(at, ...range);
    box.style.setProperty('--cut', at);
    const left = width * at / 100 - 2;
    for (const [clip, text, w] of [[a, 'Anwarul', left], [b, 'Islam', width - left - 4]]) {
      Fit.set(clip.firstElementChild, text, w - pad * 2, size);
    }
    cut.setAttribute('aria-valuenow', Math.round((at - range[0]) / (range[1] - range[0] || 1) * 100));
  }
  const move = value => { at = value; layout(); };
  cut.addEventListener('pointerdown', e => {
    stop?.();
    cut.setPointerCapture(e.pointerId);
    const box0 = box.getBoundingClientRect();
    const drag = ev => move((ev.clientX - box0.left) / box0.width * 100);
    cut.addEventListener('pointermove', drag);
    cut.addEventListener('lostpointercapture', () => cut.removeEventListener('pointermove', drag), { once: true });
  });
  cut.addEventListener('keydown', e => {
    const step = { ArrowLeft: -2, ArrowDown: -2, ArrowRight: 2, ArrowUp: 2 }[e.key];
    if (!step) return;
    e.preventDefault();
    stop?.();
    move(at + step);
  });
  // On arrival the cut rolls from one end to its resting place.
  let stop;
  function arrive() {
    if (still.matches || scrollY > 10) return;
    const start = performance.now(), from = range[1], to = 58;
    let live = true;
    stop = () => { live = false; };
    (function frame(now) {
      if (!live) return;
      const p = clamp((now - start) / 1300, 0, 1);
      const eased = 1 - Math.pow(1 - p, 4);
      move(lerp(from, to, eased));
      if (p < 1) requestAnimationFrame(frame);
    })(start);
  }
  return { layout, arrive };
})();

/* ---------- The timeline ---------- */

const CLIPS = [
  { name: '10 Minute School', from: '2018-04-01', to: '2022-03-01', lane: '1', c: 'tomato', go: 'school', tech: 'TypeScript Angular Next.js Node.js' },
  { name: 'Hoppscotch', from: '2022-03-01', to: 'now', lane: '1', c: 'mint', go: 'hoppscotch', tech: 'TypeScript Vue GraphQL' },
  { name: '10 Minute School, consulting', short: 'consulting', from: '2022-03-01', to: '2024-05-31', lane: '2', c: 'tomato', go: 'school', tech: 'TypeScript Angular' },
  { name: 'ImagineArt', from: '2025-07-01', to: '2026-09-30', lane: '2', c: 'iris', go: 'imagineart', tech: 'TypeScript React Next.js' },
  { name: 'Banglalink', from: '2023-02-01', to: '2023-05-31', lane: '3', c: 'steel', go: 'shorter', tech: '' },
  { name: 'Codementor', from: '2023-07-01', to: '2024-12-31', lane: '3', c: 'steel', go: 'shorter', tech: '' },
  { name: 'Ruler', from: '2023-06-23', to: '2024-06-29', lane: 'a', c: 'teal', go: 'ruler', tech: 'Swift TypeScript React' },
  { name: 'OpenCut', from: '2025-07-10', to: '2025-07-19', lane: 'a', c: 'rose', go: 'opencut', tech: 'TypeScript React Next.js' },
  { name: 'Flameshot', from: '2025-05-10', to: '2025-05-12', lane: 'b', c: 'steel', go: 'shorter', tech: 'C++' },
  { name: 'Nearo', from: '2026-11-26', to: '2026-12-18', lane: 'a', c: 'sky', go: 'nearo', tech: 'Swift' },
  { name: 'Bolo', from: '2026-11-28', to: '2026-11-30', lane: 'b', c: 'mango', go: 'bolo', tech: 'Rust' },
  { name: 'ytm-rs', from: '2026-12-03', to: '2026-12-10', lane: 'd', c: 'steel', go: 'shorter', tech: 'Rust' },
  { name: 'cli-uploader', from: '2026-12-20', to: '2026-12-22', lane: 'b', open: 'c', c: 'steel', go: 'shorter', tech: 'Go' },
].map(c => ({ ...c, t0: time(c.from), t1: time(c.to), tech: c.tech.split(' ') }));

const Dock = (() => {
  const dock = $('#dock'), lanes = $('#lanes'), head = $('#playhead'), snapLine = $('#snap');
  const ticks = $('#ticks'), dateOut = $('#dock-date'), nowOut = $('#dock-now'), fit = $('#dock-fit');
  const sections = $$('section[data-view]').map(el => ({
    el, id: el.id, from: time(el.dataset.from), to: time(el.dataset.to),
    view: el.dataset.view.split(',').map(time), title: $('h2', el)?.textContent,
  }));
  const whole = sections[0].view;
  let keys = [], width = 1, view = whole, t = NOW, held = null, showAll = false, open = null;

  for (const clip of CLIPS) {
    const a = clip.el = document.createElement('a');
    a.className = 'clip l' + clip.lane + (clip.open ? ' open-' + clip.open : '');
    a.href = '#' + clip.go;
    a.draggable = false;
    a.style.setProperty('--c', `var(--${clip.c})`);
    a.setAttribute('aria-label', `${clip.name}, ${monthYear.format(clip.t0)}` + (clip.to === 'now' ? ' to now' : ''));
    a.append(document.createElement('b'));
    a.firstChild.textContent = clip.name;
    lanes.insertBefore(a, snapLine);
  }

  const x = when => (when - view[0]) / (view[1] - view[0]) * width;
  const probe = () => innerHeight * .38;

  // Scroll position and date are two ends of the same map. Each section holds
  // its own dates over the middle of its height and hands over at the edges.
  function measure() {
    width = lanes.clientWidth;
    const end = document.documentElement.scrollHeight - innerHeight;
    keys = [{ s: 0, t: NOW, view: whole, i: 0 }];
    sections.forEach((section, i) => {
      if (!i) return;
      const top = section.el.getBoundingClientRect().top + scrollY - probe(), h = section.el.offsetHeight;
      keys.push({ s: top + h * .12, t: section.from, view: section.view, i }, { s: top + h * .8, t: section.to, view: section.view, i });
    });
    for (const key of keys) key.s = clamp(key.s, 0, end);
    ticks.width = width * devicePixelRatio;
    ticks.height = ticks.clientHeight * devicePixelRatio;
  }

  function at(s) {
    let i = 1;
    while (i < keys.length - 1 && keys[i].s < s) i++;
    const a = keys[i - 1], b = keys[i], p = clamp((s - a.s) / (b.s - a.s || 1), 0, 1);
    // Zoom in proportion, so a change from years to weeks feels even.
    const spanA = a.view[1] - a.view[0], spanB = b.view[1] - b.view[0];
    const e = p * p * (3 - 2 * p), span = spanA * Math.pow(spanB / spanA, e);
    const k = spanA === spanB ? e : (span - spanA) / (spanB - spanA);
    const left = lerp(a.view[0], b.view[0], k);
    return { t: lerp(a.t, b.t, p), view: [left, left + span] };
  }

  // The inverse, for dragging. Only the rewind counts, not the closing sections.
  // Sections aren't strictly in date order, so a date belongs first to the
  // section that covers it, and only then to a gap between two sections.
  function scrollFor(when) {
    const last = keys.findLastIndex(k => sections[k.i].id === 'school');
    for (const inside of [true, false]) {
      for (let i = 1; i <= last; i++) {
        const a = keys[i - 1], b = keys[i];
        if (inside !== (a.i === b.i) || a.t === b.t) continue;
        if (when <= a.t && when >= b.t) return lerp(a.s, b.s, (a.t - when) / (a.t - b.t));
      }
    }
    return when >= NOW ? 0 : keys[last].s;
  }

  function drawTicks() {
    const ctx = ticks.getContext('2d'), dpr = devicePixelRatio, h = ticks.clientHeight;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, h);
    ctx.font = `560 ${innerWidth < 641 ? 11 : 13}px Geist, sans-serif`;
    ctx.textBaseline = 'middle';
    const monthPx = width / ((view[1] - view[0]) / 2629800000);
    const start = new Date(view[0]);
    for (let y = start.getUTCFullYear(), m = start.getUTCMonth(); ; m++) {
      const when = Date.UTC(y, m), px = x(when), d = new Date(when), jan = d.getUTCMonth() === 0;
      if (when > view[1]) break;
      const label = monthPx > 64 ? monthYear.format(when) : jan ? String(d.getUTCFullYear()) : '';
      const major = jan || monthPx > 64;
      if (!major && monthPx < 5) continue;
      ctx.fillStyle = major ? '#8b93a0' : '#4a505b';
      ctx.fillRect(Math.round(px), major ? h - 14 : h - 6, 1, major ? 14 : 6);
      if (label) { ctx.fillStyle = '#c4c9d1'; ctx.fillText(label, px + 6, h - 9); }
    }
  }

  function draw() {
    const taken = {};
    for (const clip of CLIPS) {
      const left = x(clip.t0), w = Math.max(5, x(clip.t1) - left), el = clip.el;
      const from = Math.max(left, -4), to = Math.min(left + w, width + 4);
      el.style.visibility = to < from ? 'hidden' : '';
      el.style.width = Math.max(0, to - from) + 'px';
      el.style.transform = `translateX(${from}px)`;
      // Labels sit inside when they fit, beside the clip when they don't.
      const need = clip.name.length * 7.4 + 12, seen = to - from;
      const pin = 'abcd'.includes(clip.lane);
      if (seen >= need) { delete el.dataset.out; delete el.dataset.tiny; }
      else if (pin) {
        // Beside the clip, unless a neighbour's label already has the space.
        const lane = taken[open ? clip.open || clip.lane : { c: 'a', d: 'b' }[clip.lane] || clip.lane] ??= [];
        const side = left > need + 10 ? 'l' : 'r', a = side === 'l' ? left - need : left, b = a + need + w;
        el.dataset.out = side;
        el.toggleAttribute('data-tiny', lane.some(([p, q]) => a < q && b > p));
        lane.push([a, b]);
      }
      else { delete el.dataset.out; el.toggleAttribute('data-tiny', seen < 46 || seen < need && w <= seen); }
    }
    head.style.transform = `translateX(${clamp(x(t), 0, width - 1)}px)`;
    drawTicks();
  }

  let current;
  function update() {
    const s = at(scrollY);
    t = held ?? s.t;
    if (held === null) view = showAll ? whole : s.view;
    const y = scrollY + probe();
    let i = sections.findLastIndex(sec => sec.el.offsetTop <= y);
    if (i < 0) i = 0;
    const wantOpen = scrollY < 60 && innerHeight > 660;
    if (open !== wantOpen) {
      open = wantOpen;
      dock.toggleAttribute('data-open', open);
    }
    if (current !== i) {
      current = i;
      nowOut.textContent = i ? sections[i].title : '';
      for (const clip of CLIPS) clip.el.toggleAttribute('data-here', clip.go === sections[i].id);
    }
    dateOut.textContent = t >= NOW - 864e5 ? 'Today' : dayMonthYear.format(t);
    head.setAttribute('aria-valuenow', Math.round((t - whole[0]) / (NOW - whole[0]) * 100));
    head.setAttribute('aria-valuetext', dateOut.textContent + (i ? ', ' + sections[i].title : ''));
    draw();
  }
  let queued;
  const request = () => { queued ??= requestAnimationFrame(() => { queued = undefined; update(); }); };

  // Every place where one clip starts or ends, for the playhead to land on.
  const edges = new Map();
  for (const c of CLIPS) {
    if ('abcd'.includes(c.lane)) edges.set(c.t0, [...edges.get(c.t0) ?? [], `${c.name}, ${monthYear.format(c.t0)}`]);
    else {
      edges.set(c.t0, [...edges.get(c.t0) ?? [], `${c.name} starts, ${monthYear.format(c.t0)}`]);
      edges.set(c.t1, [...edges.get(c.t1) ?? [], c.to === 'now' ? 'Today' : `${c.name} ends, ${monthYear.format(c.t1)}`]);
    }
  }

  function scrub(clientX) {
    const px = clientX - lanes.getBoundingClientRect().left;
    let when = view[0] + px / width * (view[1] - view[0]);
    let near = null, best = 9;
    for (const edge of edges.keys()) {
      const d = Math.abs(x(edge) - px);
      if (d < best) { best = d; near = edge; }
    }
    if (near !== null) {
      when = near;
      snapLine.style.transform = `translateX(${x(near)}px)`;
      snapLine.toggleAttribute('data-flip', x(near) > width * .6);
      const names = edges.get(near);
      snapLine.firstElementChild.textContent = names[names.length - 1];
    }
    dock.toggleAttribute('data-snapped', near !== null);
    held = clamp(when, time('2018-04-01'), NOW);
    scrollTo({ top: scrollFor(held), behavior: 'instant' });
    request();
  }
  lanes.addEventListener('pointerdown', e => {
    if (e.button) return;
    const onHead = head.contains(e.target), x0 = e.clientX;
    let dragging = false;
    const move = ev => {
      if (!dragging && Math.abs(ev.clientX - x0) < 4) return;
      if (!dragging) { dragging = true; lanes.setPointerCapture(ev.pointerId); }
      scrub(ev.clientX);
    };
    const end = ev => {
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', end);
      removeEventListener('pointercancel', end);
      const link = e.target.closest('.clip');
      if (!dragging && !onHead && !link && ev.type === 'pointerup') scrub(ev.clientX);
      if (dragging) addEventListener('click', stopClick, { capture: true, once: true });
      setTimeout(() => removeEventListener('click', stopClick, { capture: true }), 0);
      held = null;
      dock.removeAttribute('data-snapped');
      settle();
    };
    addEventListener('pointermove', move);
    addEventListener('pointerup', end);
    addEventListener('pointercancel', end);
  });
  const stopClick = e => { e.preventDefault(); e.stopPropagation(); };

  // After a drag, ease the zoom back to wherever the page now is.
  function settle() {
    if (still.matches) return request();
    const from = view, start = performance.now();
    (function frame(now) {
      if (held !== null) return;
      const p = clamp((now - start) / 380, 0, 1), e = 1 - Math.pow(1 - p, 3);
      update();
      const target = view;
      view = [lerp(from[0], target[0], e), lerp(from[1], target[1], e)];
      draw();
      if (p < 1) requestAnimationFrame(frame);
    })(start);
  }

  head.addEventListener('keydown', e => {
    const step = { ArrowLeft: 1, ArrowDown: 1, ArrowRight: -1, ArrowUp: -1, Home: 99, End: -99 }[e.key];
    if (!step) return;
    e.preventDefault();
    const last = sections.findIndex(s => s.id === 'school');
    sections[clamp(Math.min(current, last) + step, 0, last)].el.scrollIntoView();
  });
  fit.addEventListener('click', () => {
    showAll = !showAll;
    fit.setAttribute('aria-pressed', showAll);
    fit.textContent = showAll ? 'Follow the playhead' : 'Show all years';
    settle();
  });

  let zoomed = false;
  function light(tech) {
    dock.toggleAttribute('data-filter', !!tech);
    for (const c of CLIPS) c.el.toggleAttribute('data-match', c.tech.includes(tech));
    // Matches can be anywhere in eight years, so zoom out while the filter is on.
    if (tech && !showAll) { zoomed = true; fit.click(); }
    else if (!tech && zoomed) { zoomed = false; if (showAll) fit.click(); }
  }

  addEventListener('scroll', request, { passive: true });
  return { measure, update, light };
})();

/* ---------- Stack ---------- */

const TECH = [
  ['TypeScript', 'Hoppscotch, ImagineArt, OpenCut, Raycast extensions and 10 Minute School.', 3],
  ['React', 'ImagineArt’s workflow canvas with React Flow, OpenCut’s timeline, and Raycast extensions.', 2],
  ['Vue', 'Hoppscotch, on the web and in the desktop app.', 1],
  ['Swift', 'Nearo, in SwiftUI, and the measuring overlay in Ruler, in AppKit.', 2],
  ['Rust', 'Bolo, and the mini player in ytm-rs.', 2],
  ['Next.js', 'ImagineArt, and server-rendered lessons at 10 Minute School.', 2],
  ['Angular', '10 Minute School’s move away from WordPress, as an employee and then as a consultant.', 2],
  ['GraphQL', 'Hoppscotch’s sync layer, query explorer and query builder.', 2],
  ['Go', 'cli-uploader.', 1],
  ['Node.js', 'The certificate service at 10 Minute School, with Puppeteer.', 2],
  ['C++', 'Flameshot, with Qt.', 1],
];
const answer = $('#tech-answer'), prompt = answer.textContent;
for (const [name, where, grow] of TECH) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'tech';
  b.textContent = name;
  b.style.setProperty('--n', grow);
  b.setAttribute('aria-pressed', 'false');
  b.addEventListener('click', () => {
    const on = b.getAttribute('aria-pressed') !== 'true';
    $$('.tech').forEach(other => other.setAttribute('aria-pressed', String(other === b && on)));
    answer.textContent = on ? where : prompt;
    Dock.light(on ? name : null);
  });
  $('#techs').append(b);
}
// Leaving the section clears the filter.
new IntersectionObserver(([entry]) => {
  if (!entry.isIntersecting) $('.tech[aria-pressed=true]')?.click();
}).observe($('#stack'));

/* ---------- Copy buttons ---------- */

for (const button of $$('[data-copy]')) {
  button.addEventListener('click', async () => {
    const status = $('#copy-status');
    const what = button.textContent.replace('Copy ', '');
    try {
      // Safari only allows the write if it begins inside the click itself.
      const text = fetch(button.dataset.copy).then(r => { if (!r.ok) throw Error(r.status); return r.text(); });
      if (window.ClipboardItem) await navigator.clipboard.write([new ClipboardItem({ 'text/plain': text.then(t => new Blob([t], { type: 'text/plain' })) })]);
      else await navigator.clipboard.writeText(await text);
      status.textContent = `Copied the ${what === 'Markdown' ? 'résumé as Markdown' : what}.`;
    } catch {
      status.innerHTML = `Your browser blocked the copy. <a href="${button.dataset.copy}">Open the text instead</a>.`;
    }
  });
}

/* ---------- Layout ---------- */

function layout() {
  document.documentElement.style.setProperty('--dock-open', innerHeight <= 660 ? '136px' : innerWidth < 641 ? '220px' : '272px');
  Name.layout();
  fitTitles();
  Dock.measure();
  Dock.update();
}
layout();
document.fonts.load('800 100px Anybody').catch(() => {}).then(() => {
  Fit.reset();
  layout();
  // Titles change height once the typeface arrives, so aim at the hash again.
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  Dock.update();
  Name.arrive();
  setTimeout(() => document.documentElement.setAttribute('data-live', ''), 50);
});
let lastWidth = innerWidth;
addEventListener('resize', () => {
  // Phone browsers resize when the address bar hides. Ignore height-only changes there.
  if (innerWidth === lastWidth && matchMedia('(pointer: coarse)').matches) return;
  lastWidth = innerWidth;
  layout();
});
new ResizeObserver(() => { Dock.measure(); Dock.update(); }).observe($('main'));
