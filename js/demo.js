// Auto-play demo mode: plays the connect flow on a loop with a visible cursor, click ripples
// and callouts, plus a floating control bar. Click anywhere in the prototype to take over.
//   Space = play/pause · ← / → = previous/next step · R = restart
//   ?mode=interactive (or any ?state=) starts in Interactive mode.
(function () {
  'use strict';
  const P = window.TVProto;
  if (!P) return;

  const STEPS = [
    { label: 'Angelo opens TeamViewer', who: 'supporter', pre: 'open-closed', target: () => P.supporter.tvIcon, after: 1500 },
    { label: 'Angelo connects', who: 'supporter', pre: 'open', target: () => P.supporter.panel.querySelector('[data-act=connect]'), after: 2600 },
    { label: 'Patricia accepts', who: 'customer', pre: 'ringing', target: () => P.customer.panel.querySelector('[data-act=accept]'), after: 1800 },
    { label: 'Angelo takes control', who: 'supporter', pre: 'connected', run: controlStep, after: 1800 },
    { label: 'Patricia stops the session', who: 'customer', pre: 'connected', target: () => P.customer.panel.querySelector('[data-act=stop]'), after: 1800 },
  ];
  const N = STEPS.length;

  // ---------- Overlay + control bar ----------
  const ARROW = '<svg viewBox="0 0 20 28"><path d="M2 2v20.5l5.2-5 3.4 7.8 3.5-1.5-3.4-7.7h7.2Z" fill="#111" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>';
  const IC = {
    prev: '<svg viewBox="0 0 16 16" fill="currentColor"><rect x="3" y="3.5" width="1.8" height="9" rx=".6"/><path d="M13 3.9v8.2a.6.6 0 0 1-.92.5L6 8.5a.6.6 0 0 1 0-1l6.08-4.1a.6.6 0 0 1 .92.5Z"/></svg>',
    next: '<svg viewBox="0 0 16 16" fill="currentColor"><rect x="11.2" y="3.5" width="1.8" height="9" rx=".6"/><path d="M3 3.9v8.2a.6.6 0 0 0 .92.5L10 8.5a.6.6 0 0 0 0-1L3.92 3.4a.6.6 0 0 0-.92.5Z"/></svg>',
    play: '<svg viewBox="0 0 16 16" fill="currentColor"><path d="M4.5 3.1v9.8a.6.6 0 0 0 .9.52l8.2-4.9a.6.6 0 0 0 0-1.04L5.4 2.58a.6.6 0 0 0-.9.52Z"/></svg>',
    pause: '<svg viewBox="0 0 16 16" fill="currentColor"><rect x="4" y="3" width="2.8" height="10" rx=".8"/><rect x="9.2" y="3" width="2.8" height="10" rx=".8"/></svg>',
    restart: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M2.8 8a5.2 5.2 0 1 0 1.6-3.75"/><path d="M2.6 2.6v2.9h2.9"/></svg>',
  };
  document.body.insertAdjacentHTML('beforeend', `
    <div class="demo-layer" aria-hidden="true">
      <svg class="demo-arrow"><defs><marker id="demo-head" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M1 1 9 5 1 9" fill="none" stroke="rgba(22,22,28,.9)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></marker></defs><path marker-end="url(#demo-head)"/></svg>
      <div class="demo-callout"></div>
      <div class="demo-cursor demo-cursor--supporter">${ARROW}<span>Angelo</span></div>
      <div class="demo-cursor demo-cursor--customer">${ARROW}<span>Patricia</span></div>
    </div>
    <div class="demobar" role="toolbar" aria-label="Demo controls">
      <button type="button" class="demobar__btn" data-c="prev" aria-label="Previous step (←)">${IC.prev}</button>
      <button type="button" class="demobar__btn demobar__btn--play" data-c="play" aria-label="Play (Space)">${IC.play}</button>
      <button type="button" class="demobar__btn" data-c="next" aria-label="Next step (→)">${IC.next}</button>
      <button type="button" class="demobar__btn" data-c="restart" aria-label="Restart (R)">${IC.restart}</button>
      <span class="demobar__sep"></span>
      <div class="demobar__progress">
        <span class="demobar__count" data-count>1 / ${N}</span>
        <span class="demobar__label" data-label></span>
        <span class="demobar__track">${STEPS.map(() => '<i></i>').join('')}</span>
      </div>
      <span class="demobar__sep"></span>
      <div class="demobar__mode" role="group" aria-label="Mode">
        <button type="button" data-c="auto">Auto-play</button>
        <button type="button" data-c="interactive">Interactive</button>
      </div>
    </div>`);
  document.body.classList.add('has-demobar');

  const layer = document.querySelector('.demo-layer');
  const callout = layer.querySelector('.demo-callout');
  const arrowSvg = layer.querySelector('.demo-arrow');
  const arrowPath = arrowSvg.querySelector(':scope > path');   // not the marker's path
  const bar = document.querySelector('.demobar');
  const cursors = {
    supporter: { el: layer.querySelector('.demo-cursor--supporter'), pos: null, desk: P.supporter.desk },
    customer: { el: layer.querySelector('.demo-cursor--customer'), pos: null, desk: P.customer.desk },
  };

  // ---------- Engine ----------
  let idx = 0, playing = false, mode = 'auto', token = 0;
  const STOP = Symbol('stop');
  const alive = t => t === token;
  const sleep = (ms, t) => new Promise((res, rej) => setTimeout(() => (alive(t) ? res() : rej(STOP)), ms));
  const ease = x => (x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

  function placeCursor(c, x, y) {
    c.pos = { x, y };
    c.el.style.transform = `translate(${x - 2}px, ${y - 2}px)`;
  }
  function restPos(c) {
    const r = c.desk.getBoundingClientRect();
    return { x: r.left + r.width * .62, y: r.top + r.height * .55 };
  }
  function showCursor(who) {
    Object.entries(cursors).forEach(([k, c]) => {
      if (k === who && !c.pos) { const p = restPos(c); placeCursor(c, p.x, p.y); }
      c.el.classList.toggle('is-on', k === who);
    });
  }
  function moveCursor(who, x, y, ms, t, onFrame) {
    const c = cursors[who];
    const from = c.pos || restPos(c);
    return new Promise((res, rej) => {
      const t0 = performance.now();
      (function frame(now) {
        if (!alive(t)) return rej(STOP);
        const k = Math.min(1, (now - t0) / ms), e = ease(k);
        const px = from.x + (x - from.x) * e, py = from.y + (y - from.y) * e;
        placeCursor(c, px, py);
        if (onFrame) onFrame(px, py);
        k < 1 ? requestAnimationFrame(frame) : res();
      })(t0);
    });
  }
  function ripple(x, y) {
    const r = document.createElement('i');
    r.className = 'demo-ripple';
    r.style.left = x + 'px';
    r.style.top = y + 'px';
    layer.appendChild(r);
    setTimeout(() => r.remove(), 600);
  }
  async function press(el, x, y, t) {
    ripple(x, y);
    el.classList.add('demo-press');
    await sleep(140, t).finally(() => el.classList.remove('demo-press'));
    el.click();
  }

  // Callout with a curved arrow pointing at (tx, ty)
  function showCallout(text, tx, ty) {
    callout.textContent = text;
    callout.classList.add('is-on');
    const bw = callout.offsetWidth, bh = callout.offsetHeight;
    const below = ty < innerHeight - 180;
    let bx = tx - bw - 56;
    if (bx < 12) bx = tx + 56;
    const by = below ? ty + 78 : ty - 78 - bh;
    callout.style.transform = `translate(${bx}px, ${by}px)`;
    const right = bx < tx;
    const sx = right ? bx + bw - 18 : bx + 18;
    const sy = below ? by - 4 : by + bh + 4;
    const ex = right ? tx - 12 : tx + 12;
    const ey = below ? ty + 14 : ty - 14;
    arrowPath.setAttribute('d', `M${sx} ${sy} Q${sx} ${ey} ${ex} ${ey}`);
    arrowSvg.classList.add('is-on');
  }
  function hideCallout() {
    callout.classList.remove('is-on');
    arrowSvg.classList.remove('is-on');
  }

  const centre = el => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };

  async function runStep(i, t) {
    const s = STEPS[i];
    setIdx(i);
    showCursor(s.who);
    await sleep(400, t);                       // let panels / windows finish sliding in
    if (s.run) await s.run(t);
    else {
      const el = s.target();
      if (el) {
        const { x, y } = centre(el);
        showCallout(s.label, x, y);
        await sleep(450, t);
        await moveCursor(s.who, x, y, 650, t);
        await sleep(300, t);
        await press(el, x, y, t);
        hideCallout();
      }
    }
    await sleep(s.after, t);
  }

  // Angelo moves around Patricia's desktop in the remote window and selects a file.
  async function controlStep(t) {
    const win = P.win;
    if (!win) return;
    const file = P.remoteFiles()[3];
    const view = win.querySelector('.tvw__view').getBoundingClientRect();
    const desk = P.supporter.desk.getBoundingClientRect();
    const f = centre(file.querySelector('.file__icon'));
    const mirror = (x, y) => P.mirrorAt(x, y);
    showCallout('Angelo takes control', f.x, f.y);
    await sleep(350, t);
    await moveCursor('supporter', Math.max(desk.left + 40, view.left + view.width * .6), view.top + view.height * .5, 750, t, mirror);
    await sleep(250, t);
    await moveCursor('supporter', f.x, f.y, 700, t, mirror);
    await sleep(300, t);
    ripple(f.x, f.y);
    P.clickRemoteAt(f.x, f.y);
    hideCallout();
  }

  function applyPre(i) {
    const pre = STEPS[i].pre;
    if (pre === 'open-closed') { P.setState('closed'); P.clearSelection(); }
    else P.setState(pre);
  }

  async function loop(t) {
    try {
      for (;;) {
        await runStep(idx, t);
        if (idx === N - 1) { await sleep(900, t); idx = 0; applyPre(0); await sleep(600, t); }
        else idx++;
      }
    } catch (e) {
      if (e !== STOP) console.error(e);
    }
  }

  // ---------- Controls ----------
  function play() {
    mode = 'auto';
    playing = true;
    token++;
    applyPre(idx);
    loop(token);
    sync();
  }
  function pause() {
    playing = false;
    token++;
    hideCallout();
    sync();
  }
  function setMode(m) {
    if (m === 'interactive') { pause(); mode = 'interactive'; sync(); }
    else play();
  }
  function jump(to) {
    token++;
    hideCallout();
    idx = (to + N) % N;
    applyPre(idx);
    if (playing) loop(token);
    sync();
  }
  function restart() { idx = 0; mode = 'auto'; playing = false; play(); }

  function setIdx(i) { idx = i; sync(); }
  function sync() {
    const btn = bar.querySelector('[data-c=play]');
    btn.innerHTML = playing ? IC.pause : IC.play;
    btn.setAttribute('aria-label', playing ? 'Pause (Space)' : 'Play (Space)');
    bar.querySelector('[data-count]').textContent = `${idx + 1} / ${N}`;
    bar.querySelector('[data-label]').textContent = STEPS[idx].label;
    bar.querySelectorAll('.demobar__track i').forEach((el, i) => el.classList.toggle('is-on', i <= idx));
    bar.querySelector('[data-c=auto]').setAttribute('aria-pressed', mode === 'auto');
    bar.querySelector('[data-c=interactive]').setAttribute('aria-pressed', mode === 'interactive');
    document.body.classList.toggle('demo-auto', mode === 'auto');
    document.body.classList.toggle('demo-interactive', mode === 'interactive');
  }

  bar.addEventListener('click', e => {
    const c = e.target.closest('[data-c]');
    if (!c) return;
    const a = c.dataset.c;
    if (a === 'play') playing ? pause() : play();
    else if (a === 'prev') jump(idx - 1);
    else if (a === 'next') jump(idx + 1);
    else if (a === 'restart') restart();
    else if (a === 'auto') { if (mode !== 'auto' || !playing) play(); }
    else if (a === 'interactive') setMode('interactive');
  });

  // Taking over: a real click in the prototype while in auto mode → Interactive
  document.querySelector('.stage').addEventListener('pointerdown', e => {
    if (e.isTrusted && mode === 'auto') setMode('interactive');
  }, true);

  document.addEventListener('keydown', e => {
    if (e.target.closest('input, textarea') || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.code === 'Space') { e.preventDefault(); playing ? pause() : play(); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); jump(idx + 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); jump(idx - 1); }
    else if (e.key === 'r' || e.key === 'R') restart();
  });

  // Control bar fades after 3 s without mouse movement
  let fadeT;
  function wake() {
    bar.classList.remove('is-faded');
    clearTimeout(fadeT);
    fadeT = setTimeout(() => bar.classList.add('is-faded'), 3000);
  }
  document.addEventListener('mousemove', wake, { passive: true });
  wake();

  // ---------- Start ----------
  const q = new URLSearchParams(location.search);
  if (q.has('state') || q.get('mode') === 'interactive') { mode = 'interactive'; sync(); }
  else { sync(); setTimeout(() => { if (mode === 'auto' && !playing) play(); }, 700); }
})();
