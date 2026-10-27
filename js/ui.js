// Menus, the character creator and screen flow.
(function (GT) {
  const $ = id => document.getElementById(id);
  const OPT = GT.OPTIONS;

  const ROWS = {
    look: [
      { key: 'skin', label: 'Skin Tone', colors: OPT.skin },
      { key: 'hairStyle', label: 'Hair Style', styles: OPT.hairStyle },
      { key: 'hair', label: 'Hair Color', colors: OPT.hair, custom: true },
      { key: 'eyes', label: 'Eye Color', colors: OPT.eyes, custom: true },
    ],
    uniform: [
      { key: 'top', label: 'Top', colors: OPT.cloth, custom: true },
      { key: 'sleeves', label: 'Sleeves', styles: OPT.sleeves },
      { key: 'bottom', label: 'Pants', colors: OPT.cloth, custom: true },
      { key: 'accent', label: 'Trim & Sash', colors: OPT.cloth, custom: true },
      { key: 'shoes', label: 'Shoes', colors: OPT.shoes, custom: true },
      { key: 'silk', label: 'Flag Silk / Strap', colors: OPT.cloth, custom: true },
    ],
  };

  let look = loadLook();
  let tab = 'look';
  let lastMode = 'show';
  let previewFacing = 1;
  let previewOn = false;

  function loadLook() {
    const l = Object.assign({}, GT.DEFAULT_LOOK, GT.store.get('look', {}));
    if (!GT.EQUIPMENT[l.equipment]) l.equipment = GT.DEFAULT_LOOK.equipment;
    if (!OPT.hairStyle.some(s => s.id === l.hairStyle)) l.hairStyle = GT.DEFAULT_LOOK.hairStyle;
    if (!OPT.sleeves.some(s => s.id === l.sleeves)) l.sleeves = GT.DEFAULT_LOOK.sleeves;
    for (const k of ['skin', 'hair', 'eyes', 'top', 'bottom', 'accent', 'shoes', 'silk']) {
      if (!/^#[0-9a-f]{6}$/i.test(l[k])) l[k] = GT.DEFAULT_LOOK[k];
    }
    return l;
  }

  function node(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function showScreen(id) {
    for (const s of document.querySelectorAll('.screen')) s.classList.toggle('hidden', s.id !== id);
    previewOn = id === 'screenCustom';
    if (previewOn) requestAnimationFrame(previewLoop);
  }

  function setPlaying(on) {
    $('hud').classList.toggle('hidden', !on);
    $('controls').classList.toggle('hidden', !on);
    GT.input.enable(on);
  }

  // ------------------------------------------------------------ creator
  function commit() {
    GT.store.set('look', look);
    renderPanel();
  }

  function renderPanel() {
    const panel = $('panel');
    const scroll = panel.scrollTop;
    panel.innerHTML = '';
    for (const t of document.querySelectorAll('.tab')) t.classList.toggle('active', t.dataset.tab === tab);
    if (tab === 'gear') renderGear(panel);
    else for (const row of ROWS[tab]) panel.appendChild(renderRow(row));
    panel.scrollTop = scroll;
  }

  function renderRow(row) {
    const wrap = node('div', 'row');
    wrap.appendChild(node('h3', null, row.label));
    if (row.styles) {
      const chips = node('div', 'chips');
      for (const s of row.styles) {
        const b = node('button', 'chip' + (look[row.key] === s.id ? ' sel' : ''), s.name);
        b.onclick = () => { look[row.key] = s.id; commit(); };
        chips.appendChild(b);
      }
      wrap.appendChild(chips);
      return wrap;
    }
    const sw = node('div', 'swatches');
    const current = look[row.key].toLowerCase();
    for (const c of row.colors) {
      const b = node('button', 'swatch' + (c.toLowerCase() === current ? ' sel' : ''));
      b.style.background = c;
      b.setAttribute('aria-label', `${row.label} ${c}`);
      b.onclick = () => { look[row.key] = c; commit(); };
      sw.appendChild(b);
    }
    if (row.custom) {
      const isCustom = !row.colors.some(c => c.toLowerCase() === current);
      const lab = node('label', 'swatch custom' + (isCustom ? ' sel' : ''));
      lab.title = 'Custom color';
      if (isCustom) lab.style.setProperty('--c', look[row.key]);
      const input = node('input');
      input.type = 'color';
      input.value = look[row.key];
      input.setAttribute('aria-label', `Custom ${row.label}`);
      // live-update the preview while the picker is open; rebuild the panel when it closes
      input.oninput = () => { look[row.key] = input.value; GT.store.set('look', look); };
      input.onchange = () => { look[row.key] = input.value; commit(); };
      lab.appendChild(input);
      sw.appendChild(lab);
    }
    wrap.appendChild(sw);
    return wrap;
  }

  function renderGear(panel) {
    const grid = node('div', 'gear-grid');
    for (const [id, eq] of Object.entries(GT.EQUIPMENT)) {
      const b = node('button', 'gear' + (look.equipment === id ? ' sel' : ''));
      const cv = node('canvas');
      cv.width = cv.height = 128;
      const c = cv.getContext('2d');
      c.setTransform(1.5, 0, 0, 1.5, id === 'flag' ? 54 : 64, 66);
      GT.drawEquip(c, id, look, 0, 0, id === 'flag' ? 0.35 : 0.6, 0);
      b.appendChild(cv);
      b.appendChild(node('div', 'gear-name', eq.name));
      b.appendChild(node('div', 'gear-desc', eq.desc));
      b.appendChild(statBar('Difficulty', eq.difficulty));
      b.appendChild(statBar('Points', eq.points / 180));
      b.onclick = () => { look.equipment = id; commit(); };
      grid.appendChild(b);
    }
    panel.appendChild(grid);
  }

  function statBar(label, value) {
    const s = node('div', 'stat');
    s.appendChild(node('span', null, label));
    const bar = node('div', 'bar');
    const fill = node('i');
    fill.style.width = Math.round(value * 100) + '%';
    bar.appendChild(fill);
    s.appendChild(bar);
    return s;
  }

  // Animated preview: the character idles, then does a little toss on a loop.
  function previewLoop(ts) {
    if (!previewOn) return;
    requestAnimationFrame(previewLoop);
    const cv = $('preview');
    const r = cv.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const c = cv.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0);
    const stripe = w / 6;
    for (let i = 0; i < 6; i++) {
      c.fillStyle = i % 2 ? '#3d8b45' : '#43964b';
      c.fillRect(i * stripe, 0, stripe + 1, h);
    }
    c.fillStyle = 'rgba(255,255,255,0.8)';
    c.fillRect(w / 2 - dpr, 0, 2 * dpr, h);

    const t = ts / 1000;
    const s = Math.min(h / 135, w / 80);
    c.setTransform(s, 0, 0, s, w / 2, h * 0.92);
    const type = look.equipment;
    const cycle = t % 3.4;
    const air = cycle > 1.8;
    const u = air ? (cycle - 1.8) / 1.6 : 0;
    let arms = GT.heldPose(type);
    let after = ctx => GT.drawHeld(ctx, type, look, t, 0, arms);
    if (air) {
      arms = u < 0.15 ? 'up' : u > 0.7 ? 'catch' : 'down';
      after = null;
    }
    GT.drawPerson(c, 0, 0, look, { facing: previewFacing, side: 0, walk: 0, moving: false, arms, after, afterBehind: true });
    if (air) {
      const height = GT.CATCH_H + 4 * u * (1 - u) * 50;
      GT.drawEquip(c, type, look, 6, -height, u * Math.PI * 2 * 2, t);
    }
  }

  // ------------------------------------------------------------ flow
  function startGame(mode) {
    lastMode = mode;
    GT.audio.unlock();
    showScreen(null);
    setPlaying(true);
    GT.Game.start(Object.assign({}, look), mode);
    GT.music.playShow();
  }

  function toMenu() {
    setPlaying(false);
    GT.Game.startDemo();
    showScreen('screenTitle');
    GT.music.playMenu();
  }

  function toCustomize() {
    setPlaying(false);
    GT.music.playMenu();
    if (GT.Game.state !== 'demo') GT.Game.startDemo();
    showScreen('screenCustom');
    renderPanel();
  }

  function pause() {
    if (GT.Game.state !== 'play') return;
    GT.Game.pause();
    GT.music.pause();
    GT.input.enable(false);
    showScreen('screenPause');
  }

  function resume() {
    showScreen(null);
    GT.input.enable(true);
    GT.Game.resume();
    GT.music.resume();
  }

  function showResults(r) {
    setPlaying(false);
    const key = 'best.' + r.equipment;
    const best = GT.store.get(key, 0);
    const isBest = r.score > best;
    if (isBest) GT.store.set(key, r.score);
    $('resScore').textContent = r.score.toLocaleString();
    $('resBest').textContent = isBest
      ? `New best with the ${GT.EQUIPMENT[r.equipment].name.toLowerCase()}!`
      : `Best (${GT.EQUIPMENT[r.equipment].name}): ${best.toLocaleString()}`;
    $('resBest').classList.toggle('new', isBest);
    const stats = [
      ['Catches', r.catches], ['Perfect', r.perfects], ['Drops', r.drops], ['Best combo', r.bestCombo],
      ['Best toss', GT.spinName(r.bestSpins)], ['Early grabs', r.early], ['Bumps', r.bumps], ['Bandmates hit', r.hits],
    ];
    const grid = $('resStats');
    grid.innerHTML = '';
    for (const [k, v] of stats) {
      const d = node('div');
      d.appendChild(node('b', null, String(v)));
      d.appendChild(node('span', null, k));
      grid.appendChild(d);
    }
    showScreen('screenResults');
    GT.music.playMenu();
  }

  function updateMuteBtn() {
    $('btnMute').textContent = GT.audio.muted ? '🔇' : '🔊';
    $('btnMusic').textContent = 'Music: ' + (GT.audio.musicOn ? 'On' : 'Off');
  }

  let toastTimer = 0;
  function nowPlaying(name) {
    if (GT.Game.state !== 'play') return;
    const t = $('toast');
    t.textContent = '♪ ' + name;
    t.classList.remove('hidden', 'fade');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.add('fade'), 2500);
  }

  function init() {
    GT.input.init($('controls'), $('stick'), $('stickKnob'), $('actionBtn'));
    GT.Game.init($('game'));
    GT.Game.onEnd = r => setTimeout(() => showResults(r), 600);
    GT.Game.startDemo();
    GT.music.onSong = nowPlaying;
    // browsers only allow audio after a user gesture, so start the menu music on the first one
    const firstGesture = () => {
      GT.audio.unlock();
      if (GT.Game.state === 'demo') GT.music.playMenu();
      window.removeEventListener('pointerdown', firstGesture);
      window.removeEventListener('keydown', firstGesture);
    };
    window.addEventListener('pointerdown', firstGesture);
    window.addEventListener('keydown', firstGesture);

    $('btnPlay').onclick = () => { GT.audio.unlock(); toCustomize(); };
    $('btnHow').onclick = () => $('how').classList.toggle('hidden');
    $('btnBack').onclick = toMenu;
    $('btnShow').onclick = () => startGame('show');
    $('btnPractice').onclick = () => startGame('practice');
    for (const t of document.querySelectorAll('.tab')) t.onclick = () => { tab = t.dataset.tab; renderPanel(); };
    $('preview').onclick = () => { previewFacing = -previewFacing; };

    $('btnPause').onclick = pause;
    $('btnMute').onclick = () => { GT.audio.unlock(); GT.audio.toggleMute(); updateMuteBtn(); };
    $('btnMusic').onclick = () => { GT.audio.toggleMusic(); updateMuteBtn(); };
    $('btnResume').onclick = resume;
    $('btnRestart').onclick = () => startGame(lastMode);
    $('btnPauseCustom').onclick = toCustomize;
    $('btnQuit').onclick = toMenu;
    $('btnAgain').onclick = () => startGame(lastMode);
    $('btnResCustom').onclick = toCustomize;
    $('btnMenu').onclick = toMenu;

    window.addEventListener('keydown', e => {
      if (e.code !== 'Escape' && e.code !== 'KeyP') return;
      if (GT.Game.state === 'play') pause();
      else if (GT.Game.state === 'paused') resume();
    });
    document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
    // stop iOS double-tap zoom and pinch on the game
    document.addEventListener('gesturestart', e => e.preventDefault());
    document.addEventListener('dblclick', e => e.preventDefault());

    updateMuteBtn();
    showScreen('screenTitle');
  }

  window.addEventListener('DOMContentLoaded', init);
})(window.GT);
