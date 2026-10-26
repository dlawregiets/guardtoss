// Touch + keyboard input. Left side of the screen is a floating joystick, the
// right side is one big action button (hold to charge a toss, tap to catch).
(function (GT) {
  const STICK_R = 56, DEAD = 0.12;
  const keys = new Set();
  const stick = { id: null, ox: 0, oy: 0, x: 0, y: 0 };
  let actionId = null, actionKey = false;
  let enabled = false;
  let handlers = { down() {}, up() {} };
  let baseEl, knobEl, btnEl;

  const KEYMAP = {
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
    ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  };
  const ACTION_KEYS = new Set(['Space', 'KeyJ', 'KeyK', 'Enter']);

  function actionDown() {
    btnEl.classList.add('pressed');
    GT.audio.unlock();
    handlers.down();
  }
  function actionUp() {
    btnEl.classList.remove('pressed');
    handlers.up();
  }

  function placeStick(active) {
    baseEl.classList.toggle('active', active);
    if (active) {
      baseEl.style.left = stick.ox - baseEl.offsetWidth / 2 + 'px';
      baseEl.style.top = stick.oy - baseEl.offsetHeight / 2 + 'px';
      baseEl.style.bottom = 'auto';
    } else {
      baseEl.style.left = baseEl.style.top = baseEl.style.bottom = '';
      knobEl.style.transform = '';
    }
  }

  function onPointerDown(e) {
    if (!enabled) return;
    e.preventDefault();
    if (e.clientX > window.innerWidth * 0.55) {
      if (actionId !== null) return;
      actionId = e.pointerId;
      actionDown();
    } else {
      if (stick.id !== null) return;
      stick.id = e.pointerId;
      stick.ox = e.clientX; stick.oy = e.clientY;
      stick.x = stick.y = 0;
      placeStick(true);
    }
    try { e.target.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
  }

  function onPointerMove(e) {
    if (e.pointerId !== stick.id) return;
    e.preventDefault();
    let dx = e.clientX - stick.ox, dy = e.clientY - stick.oy;
    const d = Math.hypot(dx, dy);
    if (d > STICK_R) { dx *= STICK_R / d; dy *= STICK_R / d; }
    knobEl.style.transform = `translate(${dx}px, ${dy}px)`;
    const m = Math.min(d, STICK_R) / STICK_R;
    if (m < DEAD) { stick.x = stick.y = 0; return; }
    stick.x = dx / STICK_R;
    stick.y = dy / STICK_R;
  }

  function onPointerUp(e) {
    if (e.pointerId === stick.id) {
      stick.id = null; stick.x = stick.y = 0;
      placeStick(false);
    } else if (e.pointerId === actionId) {
      actionId = null;
      actionUp();
    }
  }

  function reset() {
    keys.clear();
    stick.id = null; stick.x = stick.y = 0;
    if (baseEl) placeStick(false);
    if (actionId !== null || actionKey) {
      actionId = null; actionKey = false;
      btnEl.classList.remove('pressed');
    }
  }

  GT.input = {
    init(zone, base, knob, btn) {
      baseEl = base; knobEl = knob; btnEl = btn;
      zone.addEventListener('pointerdown', onPointerDown);
      zone.addEventListener('pointermove', onPointerMove);
      zone.addEventListener('pointerup', onPointerUp);
      zone.addEventListener('pointercancel', onPointerUp);
      zone.addEventListener('contextmenu', e => e.preventDefault());

      window.addEventListener('keydown', e => {
        if (!enabled) return;
        if (KEYMAP[e.code]) { keys.add(KEYMAP[e.code]); e.preventDefault(); }
        else if (ACTION_KEYS.has(e.code)) {
          e.preventDefault();
          if (!e.repeat && !actionKey) { actionKey = true; actionDown(); }
        }
      });
      window.addEventListener('keyup', e => {
        if (KEYMAP[e.code]) keys.delete(KEYMAP[e.code]);
        else if (ACTION_KEYS.has(e.code) && actionKey) { actionKey = false; if (enabled) actionUp(); }
      });
      window.addEventListener('blur', reset);
    },
    setHandlers(h) { handlers = h; },
    enable(on) { enabled = on; reset(); },
    // Movement vector, magnitude 0..1.
    move() {
      let x = stick.x, y = stick.y;
      if (keys.has('left')) x -= 1;
      if (keys.has('right')) x += 1;
      if (keys.has('up')) y -= 1;
      if (keys.has('down')) y += 1;
      const m = Math.hypot(x, y);
      if (m > 1) { x /= m; y /= m; }
      return { x, y };
    },
  };
})(window.GT);
