// Remote support prototype: two macOS desktops side by side (supporter | needs help),
// both zoomed into the top-right corner where the TeamViewer interaction happens.
//
// Flow (one state machine drives both desktops):
//   idle → calling → ringing → connected → idle
//                         ↘ declined → idle
// Deep links for presenting / screenshots: ?state=open|calling|ringing|declined|connected
(function () {
  'use strict';

  // ---------- People ----------
  const SUPPORTER = { name: 'Angelo Morgan', first: 'Angelo', initials: 'AM', relation: 'your son', avatar: 'assets/angelo-avatar.jpg', video: 'assets/angelo-call.mp4', poster: 'assets/angelo-call-poster.jpg' };
  const CUSTOMER = { name: 'Patricia Morgan', first: 'Patricia', initials: 'PM' };

  // ---------- Glyphs ----------
  const S = 'fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"';
  const TV_PATH = 'M8 .75a7.25 7.25 0 1 0 0 14.5A7.25 7.25 0 0 0 8 .75ZM2.9 8l3.4-3.05V6.9h3.4V4.95L13.1 8l-3.4 3.05V9.1H6.3v1.95Z';
  const GLYPHS = {
    teamviewer: `<svg viewBox="0 0 16 16" fill="currentColor"><path fill-rule="evenodd" d="${TV_PATH}"/></svg>`,
    cloud: `<svg viewBox="0 0 16 16" ${S}><path d="M4.6 12.5h7a2.9 2.9 0 0 0 .4-5.77A4.1 4.1 0 0 0 4.1 7.4a2.6 2.6 0 0 0 .5 5.1Z"/></svg>`,
    music: `<svg viewBox="0 0 16 16" ${S}><path d="M6 12.2V3.6l7-1.4v8.4"/><circle cx="4.4" cy="12.2" r="1.6" fill="currentColor"/><circle cx="11.4" cy="10.6" r="1.6" fill="currentColor"/></svg>`,
    wifi: `<svg viewBox="0 0 16 16" ${S} stroke-width="1.6"><path d="M1.8 6.2a8.8 8.8 0 0 1 12.4 0"/><path d="M4.1 8.6a5.5 5.5 0 0 1 7.8 0"/><path d="M6.4 11a2.3 2.3 0 0 1 3.2 0"/><circle cx="8" cy="13" r=".6" fill="currentColor"/></svg>`,
    battery: '<svg viewBox="0 0 22 16" style="width:22px"><rect x="1" y="4" width="17" height="8.5" rx="2.4" fill="none" stroke="currentColor" stroke-opacity=".55" stroke-width="1"/><rect x="2.6" y="5.6" width="11.2" height="5.3" rx="1.2" fill="currentColor"/><path d="M19.4 6.6v3.3a1.7 1.7 0 0 0 0-3.3Z" fill="currentColor" fill-opacity=".55"/></svg>',
    search: `<svg viewBox="0 0 16 16" ${S} stroke-width="1.6"><circle cx="6.8" cy="6.8" r="4.3"/><path d="m10 10 3.6 3.6"/></svg>`,
    control: `<svg viewBox="0 0 16 16" ${S}><rect x="1.5" y="3" width="13" height="4" rx="2"/><circle cx="12.5" cy="5" r="1" fill="currentColor"/><rect x="1.5" y="9" width="13" height="4" rx="2"/><circle cx="3.5" cy="11" r="1" fill="currentColor"/></svg>`,
  };
  const UI_ICONS = {
    connect: '<svg viewBox="0 0 20 20" fill="currentColor"><path d="M2.5 10 7 6v2.6h6V6l4.5 4L13 14v-2.6H7V14Z"/></svg>',
    close: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="m6 6 8 8M14 6l-8 8"/></svg>',
    check: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m4.8 10.4 3.4 3.4 7-7.6"/></svg>',
    search: `<svg viewBox="0 0 16 16" ${S} stroke-width="1.5"><circle cx="6.8" cy="6.8" r="4.3"/><path d="m10 10 3.6 3.6"/></svg>`,
    mic: `<svg viewBox="0 0 16 16" ${S}><rect x="5.5" y="1.8" width="5" height="8" rx="2.5"/><path d="M3.2 7.6a4.8 4.8 0 0 0 9.6 0M8 12.4v2"/></svg>`,
    chat: `<svg viewBox="0 0 16 16" ${S}><path d="M2.5 4.5a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v4.5a2 2 0 0 1-2 2H7l-3 2.5v-2.5h0a2 2 0 0 1-1.5-2Z"/></svg>`,
    files: `<svg viewBox="0 0 16 16" ${S}><path d="M2.5 4.5a1.5 1.5 0 0 1 1.5-1.5h2.6l1.4 1.5H12a1.5 1.5 0 0 1 1.5 1.5v5.5A1.5 1.5 0 0 1 12 13H4a1.5 1.5 0 0 1-1.5-1.5Z"/></svg>`,
    keyboard: `<svg viewBox="0 0 16 16" ${S}><rect x="1.5" y="4" width="13" height="8" rx="1.5"/><path d="M4 6.5h.01M6.5 6.5h.01M9 6.5h.01M11.5 6.5h.01M5 9.5h6"/></svg>`,
    view: `<svg viewBox="0 0 16 16" ${S}><rect x="1.5" y="2.5" width="13" height="9" rx="1.5"/><path d="M5.5 14h5M8 11.5V14"/></svg>`,
  };
  // Full-colour app icon, colours sampled from the TeamViewer dock icon reference.
  const APP_ICON = '<svg viewBox="0 0 32 32"><rect width="32" height="32" rx="7.4" fill="#0b115a"/><circle cx="16" cy="16" r="10.6" fill="#dfe1ea"/><path d="M7.9 16l4.7-4.2v2.7h6.8v-2.7l4.7 4.2-4.7 4.2v-2.7h-6.8v2.7Z" fill="#04094d"/></svg>';

  // ---------- Menu bar ----------
  const EXTRAS = [
    { id: 'teamviewer', label: 'TeamViewer' },
    { id: 'cloud', label: 'Cloud Sync' },
    { id: 'music', label: 'Music' },
    { id: 'wifi', label: 'Wi-Fi' },
    { id: 'battery', label: 'Battery' },
    { id: 'search', label: 'Spotlight' },
    { id: 'control', label: 'Control Centre' },
  ];
  function menubar() {
    const items = EXTRAS.map(e =>
      `<button class="extra extra--${e.id}" type="button" data-extra="${e.id}" aria-label="${e.label}">${GLYPHS[e.id]}</button>`
    ).join('');
    return `<header class="menubar"><div class="extras">${items}</div><div class="clock" data-clock></div></header>`;
  }

  // ---------- Desktop files (macOS stacks them from the top-right corner down) ----------
  function doc(color, label) {
    return `<svg viewBox="0 0 64 64"><path d="M15 4h24.5L52 16.5V58a2 2 0 0 1-2 2H15a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z" fill="#fff" stroke="rgba(0,0,0,.14)"/><path d="M39.5 4v10.5a2 2 0 0 0 2 2H52" fill="#ececee" stroke="rgba(0,0,0,.14)"/><g fill="#d9d9de"><rect x="19" y="22" width="26" height="2" rx="1"/><rect x="19" y="27" width="22" height="2" rx="1"/><rect x="19" y="32" width="26" height="2" rx="1"/><rect x="19" y="37" width="18" height="2" rx="1"/></g><rect x="16" y="45" width="${label.length > 3 ? 30 : 24}" height="10" rx="2" fill="${color}"/><text x="${label.length > 3 ? 31 : 28}" y="52.6" text-anchor="middle" font-size="7.5" font-weight="700" fill="#fff" font-family="-apple-system, Helvetica, sans-serif">${label}</text></svg>`;
  }
  const ICONS = {
    folder: '<svg viewBox="0 0 64 64"><path d="M6 15a4 4 0 0 1 4-4h13.5a3 3 0 0 1 2.1.9L29 15h25a4 4 0 0 1 4 4v6H6Z" fill="#3D96E3"/><rect x="6" y="20" width="52" height="35" rx="4" fill="#6CBBF6"/><rect x="6" y="20" width="52" height="1.2" fill="#fff" opacity=".45"/></svg>',
    pdf: doc('#E5483C', 'PDF'),
    docx: doc('#2F6BD8', 'DOCX'),
    pkg: '<svg viewBox="0 0 64 64"><path d="M10 21 32 11l22 10v27L32 58 10 48Z" fill="#D2A464"/><path d="M10 21l22 10 22-10L32 11Z" fill="#E6C287"/><path d="M32 31v27" stroke="#B5853F" stroke-width="1.2"/><path d="m20 16.5 22 10v8.5l-4.5-2v-4.5L15.5 18.5Z" fill="#F4E2BC"/></svg>',
  };
  const FILES = {
    supporter: [
      { name: 'Clients', type: 'folder' },
      { name: 'Remote sessions', type: 'folder' },
      { name: 'Support checklist.pdf', type: 'pdf' },
      { name: 'Screenshot 2026-11-26 at 14.02.png', type: 'image', src: 'assets/wallpaper-supporter.jpg' },
      { name: 'Meeting notes.docx', type: 'docx' },
      { name: 'Invoices', type: 'folder' },
    ],
    customer: [
      { name: 'Holiday photos', type: 'folder' },
      { name: 'IMG_4021.jpeg', type: 'image', src: 'assets/wallpaper-cat.jpg' },
      { name: 'Tax return 2025.pdf', type: 'pdf' },
      { name: 'Printer setup.pkg', type: 'pkg' },
      { name: 'Recipes.docx', type: 'docx' },
      { name: 'untitled folder', type: 'folder' },
    ],
  };
  function desktopFiles(role) {
    return '<div class="files">' + FILES[role].map(f => {
      const icon = f.type === 'image'
        ? `<span class="thumb" style="background-image:url('${f.src}')"></span>`
        : ICONS[f.type];
      return `<button class="file" type="button"><span class="file__icon">${icon}</span><span class="file__name">${f.name}</span></button>`;
    }).join('') + '</div>';
  }

  // ---------- Build both desktops ----------
  const desks = {};
  document.querySelectorAll('.desk').forEach(desk => {
    const role = desk.dataset.role;
    const ui = desk.querySelector('[data-ui]');
    ui.innerHTML = desktopFiles(role) + menubar() + '<div class="tvp" data-panel hidden></div>';
    desks[role] = { desk, ui, panel: ui.querySelector('[data-panel]'), tvIcon: ui.querySelector('.extra--teamviewer') };
  });
  const sup = desks.supporter;
  const cus = desks.customer;

  // Remote cursor on Patricia's screen (mirrors the supporter's pointer)
  cus.ui.insertAdjacentHTML('beforeend',
    `<div class="rcursor" hidden><svg viewBox="0 0 16 22"><path d="M1.5 1.5v16.2l4-3.9 2.6 6 2.7-1.2-2.6-5.9h5.6Z" fill="#111" stroke="#fff" stroke-width="1.3" stroke-linejoin="round"/></svg><span>${SUPPORTER.first}</span></div>`);
  const rcursor = cus.ui.querySelector('.rcursor');

  // ---------- File selection (Finder-like) ----------
  function ownFiles(ui) { return Array.from(ui.querySelectorAll(':scope > .files .file')); }
  function select(list, idx) { list.forEach((f, i) => f.classList.toggle('is-selected', i === idx)); }
  [sup, cus].forEach(d => d.ui.addEventListener('click', e => {
    if (e.target.closest('.tvp, .tvw, .menubar')) return;
    const files = ownFiles(d.ui);
    const idx = files.indexOf(e.target.closest('.file'));
    select(files, idx);
    if (d === cus) select(remoteFiles(), idx);     // keep the remote view in sync
  }));

  // ---------- Zoom: show roughly the right-most 460pt of the screen ----------
  // Never zoom so far that the menu bar (and the TeamViewer icon at its left) gets clipped;
  // the screen grows taller instead of zooming further on tall panels.
  const VISIBLE_PT = 460;
  const ro = new ResizeObserver(entries => {
    for (const { target, contentRect } of entries) {
      const { width: W, height: H } = contentRect;
      const bar = target.querySelector('[data-ui] > .menubar');
      const need = bar ? bar.querySelector('.extras').offsetWidth + bar.querySelector('.clock').offsetWidth + 40 : VISIBLE_PT;
      const z = Math.max(W / 1280, Math.min(2.2, W / Math.max(VISIBLE_PT, need)));
      target.style.setProperty('--z', z.toFixed(3));
      target.style.setProperty('--screen-h', Math.max(800, Math.ceil(H / z)) + 'px');
      if (target === cus.desk) syncRemote();
      const d = Object.values(desks).find(x => x.desk === target);
      if (d && !d.panel.hidden) placePanel(d);
    }
  });
  Object.values(desks).forEach(d => ro.observe(d.desk));

  // ---------- Clock ----------
  const day = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  const time = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false });
  function tick() {
    const now = new Date();
    const html = `<span>${day.format(now).replace(',', '')}</span><span>${time.format(now)}</span>`;
    document.querySelectorAll('[data-clock]').forEach(el => { el.innerHTML = html; });
  }
  tick();
  setInterval(tick, 10000);

  // =====================================================================
  // State machine
  // =====================================================================
  const st = { state: 'idle', supOpen: false, seconds: 0 };
  let timers = [];
  let sessionTimer = null;
  function later(fn, ms) { timers.push(setTimeout(fn, ms)); }
  function clearTimers() { timers.forEach(clearTimeout); timers = []; }
  function stopSessionTimer() { clearInterval(sessionTimer); sessionTimer = null; }
  const mmss = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  function go(next) {
    clearTimers();
    if (next !== 'connected') stopSessionTimer();
    st.state = next;
    switch (next) {
      case 'idle': break;
      case 'calling': st.supOpen = true; later(() => go('ringing'), 900); break;
      case 'ringing': st.supOpen = true; break;
      case 'declined': st.supOpen = true; later(() => go('idle'), 2200); break;
      case 'connected':
        st.supOpen = false;
        st.seconds = 0;
        stopSessionTimer();
        sessionTimer = setInterval(() => {
          st.seconds++;
          document.querySelectorAll('[data-timer]').forEach(el => { el.textContent = mmss(st.seconds); });
        }, 1000);
        break;
    }
    render();
  }

  // ---------- Panel positioning: slides down at the top centre of the visible screen ----------
  function placePanel(d, width) {
    width = width || +d.panel.dataset.w || 300;
    d.panel.dataset.w = width;
    const z = parseFloat(d.desk.style.getPropertyValue('--z')) || 1;
    const visW = Math.min(1280, d.desk.clientWidth / z);
    const left = Math.max(8, Math.min(1280 - visW / 2 - width / 2, 1280 - width - 8));
    d.panel.style.left = left + 'px';
    d.panel.style.width = width + 'px';
  }
  function showPanel(d, open, html, width) {
    if (open) {
      if (html != null && d.panel.dataset.view !== html.key) {
        const swap = !d.panel.hidden;
        d.panel.innerHTML = html.body;
        d.panel.dataset.view = html.key;
        if (swap) Array.from(d.panel.children).forEach(c =>
          c.animate([{ opacity: 0, transform: 'translateY(-4px)' }, { opacity: 1, transform: 'none' }], { duration: 250, easing: 'ease-out' }));
      }
      placePanel(d, width);
      if (d.panel.hidden) {
        d.panel.hidden = false;
        d.panel.classList.remove('is-in');
        void d.panel.offsetWidth;          // restart the drop-in animation
      }
      d.panel.classList.add('is-in');
    } else if (!d.panel.hidden) {
      d.panel.classList.remove('is-in');
      d.panel.hidden = true;
      d.panel.dataset.view = '';
    }
    d.tvIcon.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  // ---------- Views ----------
  const head = (sub, right = '') =>
    `<div class="tvp__head"><span class="tvp__app">${APP_ICON}</span><div class="tvp__titles"><b>TeamViewer</b><small>${sub}</small></div>${right}</div>`;
  const avatarPW = (size = '') => `<span class="avatar avatar--pw ${size}">${CUSTOMER.initials}</span>`;
  const rectBtn = (kind, icon, label, act) =>
    `<button class="btn btn--${kind}" type="button" data-act="${act}">${UI_ICONS[icon]}<span>${label}</span></button>`;

  // Angelo: contact list. Patricia's Connect button turns into "Calling…" (hover to cancel).
  function supporterView() {
    const calling = st.state === 'calling' || st.state === 'ringing';
    const declined = st.state === 'declined';
    const sub = declined ? `${CUSTOMER.first} declined the request`
              : calling ? 'Calling…'
              : 'Online';
    const btn = calling
      ? `<button class="btn btn--blue btn--sm is-calling" type="button" data-act="cancel" aria-label="Cancel call"><span class="lbl lbl--call">${UI_ICONS.connect}Calling…</span><span class="lbl lbl--x">${UI_ICONS.close}Cancel</span></button>`
      : `<button class="btn btn--blue btn--sm" type="button" data-act="connect" aria-label="Connect to ${CUSTOMER.name}">${UI_ICONS.connect}<span>Connect</span></button>`;
    return { key: declined ? 'declined' : calling ? 'calling' : 'list', body:
      `<div class="tvp__brand"><span class="tvp__app">${APP_ICON}</span>TeamViewer<span class="tvp__count">Contacts</span></div>
       <div class="contact contact--main${declined ? ' is-declined' : ''}${calling ? ' is-calling' : ''}">
         <span class="contact__av">${avatarPW()}<i class="presence presence--on"></i></span>
         <span class="contact__txt"><b>${CUSTOMER.name}</b><small>${sub}</small></span>
         ${btn}
       </div>
       <div class="contact is-offline">
         <span class="contact__av"><span class="avatar">MD</span><i class="presence"></i></span>
         <span class="contact__txt"><b>Marc Dubois</b><small>Offline · last seen 2h ago</small></span>
       </div>
       <div class="contact is-offline">
         <span class="contact__av"><span class="avatar avatar--dev">${UI_ICONS.view}</span><i class="presence"></i></span>
         <span class="contact__txt"><b>Studio iMac</b><small>Offline</small></span>
       </div>` };
  }

  // Patricia: big, clear controls for a less technical user.
  function customerView() {
    if (st.state === 'ringing') {
      return { key: 'incoming', body:
        `<div class="tvp__brand"><span class="tvp__app">${APP_ICON}</span>TeamViewer</div>
         <div class="incoming">
           <span class="incoming__av"><span class="avatar avatar--photo" style="background-image:url('${SUPPORTER.avatar}')"></span><i class="ring ring--green"></i></span>
           <span class="incoming__txt"><b>Incoming support request</b><small>${SUPPORTER.name}</small></span>
         </div>
         <div class="incoming__actions">${rectBtn('red', 'close', 'Decline', 'decline')}${rectBtn('green', 'check', 'Accept', 'accept')}</div>` };
    }
    if (st.state === 'connected') {
      return { key: 'live', body:
        `<div class="video">
           <video class="video__feed" src="${SUPPORTER.video}" poster="${SUPPORTER.poster}" autoplay muted loop playsinline></video>
           <span class="video__live"><i></i><span data-timer>${mmss(st.seconds)}</span></span>
           <span class="video__name"><span class="eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span>${SUPPORTER.first}</span>
         </div>
         <p class="tvp__note">${SUPPORTER.first} is controlling your screen</p>
         <button class="stop" type="button" data-act="stop">Stop session</button>` };
    }
    return null;
  }

  // ---------- Remote control window on the supporter's desktop ----------
  const WIN_W = 600;   // a normal-size window near the screen centre, so the corner view crops its left side
  const K = WIN_W / 1280;
  let win = null;
  // The remote view is an exact replica of Patricia's screen (same size, wallpaper crop and file
  // positions), so the pointer over it lands on the same spot on her Mac.
  function cusScreenH() { return parseInt(cus.desk.style.getPropertyValue('--screen-h'), 10) || 800; }
  function syncRemote() { if (win) win.querySelector('.tvw__view').style.setProperty('--screen-h', cusScreenH() + 'px'); }
  function remoteFiles() { return win ? Array.from(win.querySelectorAll('.remote__screen .file')) : []; }

  function openWindow() {
    if (win) return;
    sup.ui.insertAdjacentHTML('beforeend', `
      <div class="tvw" role="dialog" aria-label="Remote control: ${CUSTOMER.name}">
        <div class="tvw__bar">
          <span class="lights"><button type="button" class="light light--red" data-act="end" aria-label="Close"></button><i class="light light--yellow"></i><i class="light light--green"></i></span>
          <span class="tvw__title"><span class="tvw__app">${APP_ICON}</span>${CUSTOMER.name}</span>
          <span class="tvw__right"><span class="tvw__live"><i></i><span data-timer>${mmss(st.seconds)}</span></span><button class="tvw__end" type="button" data-act="end">End session</button></span>
        </div>
        <div class="tvw__view" style="--k:${K}; --screen-h:${cusScreenH()}px">
          <div class="screen screen--customer remote__screen" inert>${desktopFiles('customer')}${menubar()}</div>
        </div>
      </div>`);
    win = sup.ui.querySelector('.tvw');
    tick();
    // carry over whatever Patricia has selected
    const sel = ownFiles(cus.ui).findIndex(f => f.classList.contains('is-selected'));
    select(remoteFiles(), sel);

    const view = win.querySelector('.tvw__view');
    const toScreen = e => {
      const r = view.getBoundingClientRect();
      return { x: (e.clientX - r.left) / r.width * 1280, y: (e.clientY - r.top) / r.height * cusScreenH() };
    };
    view.addEventListener('pointermove', e => mirrorAt(e.clientX, e.clientY));
    view.addEventListener('pointerleave', () => { rcursor.hidden = true; });
    view.addEventListener('click', e => clickRemoteAt(e.clientX, e.clientY));
    requestAnimationFrame(() => win && win.classList.add('is-in'));
  }
  // Pointer at viewport (clientX, clientY) over the remote view → cursor on Patricia's Mac.
  function mirrorAt(cx, cy) {
    if (!win) return;
    const r = win.querySelector('.tvw__view').getBoundingClientRect();
    if (cx < r.left || cx > r.right || cy < r.top || cy > r.bottom) { rcursor.hidden = true; return; }
    const x = (cx - r.left) / r.width * 1280, y = (cy - r.top) / r.height * cusScreenH();
    rcursor.hidden = false;
    rcursor.style.transform = `translate(${x}px, ${y}px)`;
  }
  // Clicking a file in the remote view selects it on Patricia's Mac too.
  function clickRemoteAt(cx, cy) {
    const idx = remoteFiles().findIndex(f => {
      const r = f.getBoundingClientRect();
      return cx >= r.left && cx <= r.right && cy >= r.top && cy <= r.bottom;
    });
    select(remoteFiles(), idx);
    select(ownFiles(cus.ui), idx);
  }

  function closeWindow() {
    if (!win) return;
    const w = win;
    win = null;
    rcursor.hidden = true;
    w.classList.remove('is-in');
    w.classList.add('is-out');
    setTimeout(() => w.remove(), 220);
  }

  // ---------- Render ----------
  function render() {
    showPanel(sup, st.supOpen, supporterView(), 320);
    const cv = customerView();
    showPanel(cus, !!cv, cv, st.state === 'connected' ? 260 : 320);   // shrinks to a small floating card once live
    cus.panel.classList.toggle('tvp--card', st.state === 'connected');
    if (st.state === 'connected') openWindow(); else closeWindow();
    [sup, cus].forEach(d => d.tvIcon.classList.toggle('is-live', st.state === 'connected'));
  }

  // ---------- Events ----------
  document.addEventListener('click', e => {
    const act = e.target.closest('[data-act]');
    if (act) {
      const a = act.dataset.act;
      if (a === 'connect') go('calling');
      else if (a === 'cancel') go('idle');
      else if (a === 'decline') go('declined');
      else if (a === 'accept') go('connected');
      else if (a === 'stop' || a === 'end') go('idle');
      return;
    }
    // TeamViewer menu bar icon on the supporter's Mac toggles the dropdown (when idle)
    if (e.target.closest('.extra--teamviewer') && sup.ui.contains(e.target)) {
      if (st.state === 'idle' || st.state === 'declined') { st.supOpen = !st.supOpen; render(); }
      return;
    }
    // Click elsewhere on the supporter's own desktop closes the dropdown, only while idle
    if (st.supOpen && st.state === 'idle' && sup.desk.contains(e.target) && !e.target.closest('.tvp')) { st.supOpen = false; render(); }
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && st.supOpen && st.state === 'idle') { st.supOpen = false; render(); }
  });

  // ---------- API for the auto-play demo (js/demo.js) ----------
  function setState(name) {
    if (name === 'closed') { go('idle'); st.supOpen = false; render(); }
    else if (name === 'open') { go('idle'); st.supOpen = true; render(); }
    else if (name === 'ringing') { go('ringing'); }
    else if (name === 'connected') { if (st.state !== 'connected') go('connected'); }
  }
  window.TVProto = {
    st, setState, mirrorAt, clickRemoteAt,
    get win() { return win; },
    supporter: sup, customer: cus,
    remoteFiles,
    clearSelection() { select(ownFiles(cus.ui), -1); select(remoteFiles(), -1); },
  };

  // ---------- Deep links: ?state=open|calling|ringing|declined|connected ----------
  const want = new URLSearchParams(location.search).get('state');
  requestAnimationFrame(() => {
    if (want === 'open') { st.supOpen = true; render(); }
    else if (want === 'calling' || want === 'ringing') { st.state = want; st.supOpen = true; render(); }
    else if (want === 'declined') { st.state = 'declined'; st.supOpen = true; render(); }
    else if (want === 'connected') { go('connected'); st.seconds = 42; document.querySelectorAll('[data-timer]').forEach(el => { el.textContent = mmss(42); }); }
    else render();
  });
})();
