// Game simulation and rendering: the player, the marching band, toss/catch
// physics, scoring and the camera.
(function (GT) {
  const TAU = Math.PI * 2;
  const Y = GT.YARD, FW = GT.FIELD_W, FH = GT.FIELD_H, CATCH_H = GT.CATCH_H;
  const GRAVITY = 980;
  const MAX_CHARGE = 1.1; // seconds of holding for a full-power toss
  const MIN_POWER = 0.12;
  const SPEED = 170; // player walk speed, px/s
  const PLAYER_R = 9, MEMBER_R = 9;
  const SHOW_LENGTH = 120;
  const BUMP_PENALTY = 50;
  const EARLY_PENALTY = 25; // per catch attempt made before the window opens
  const MOVING_BONUS = 1.5; // multiplier for catching while walking
  const MOVING_MIN = 0.35; // fraction of full walk speed that counts as moving
  const HIT_PENALTY = 100; // for clobbering a band member with your equipment
  const HIT_HEIGHT = 72; // equipment below this height can hit someone standing there
  const HIT_R = 16;

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];

  let canvas, ctx, dpr = 1;
  let S = null;
  let state = 'idle'; // idle | demo | play | paused | over
  let lastTs = 0;
  const el = {};

  const Game = (GT.Game = {
    onEnd: null,
    get state() { return state; },
  });

  // ------------------------------------------------------------ setup
  function newState(look, mode) {
    return {
      mode, look,
      eq: GT.EQUIPMENT[look.equipment],
      t: 0,
      timeLeft: mode === 'show' ? SHOW_LENGTH : Infinity,
      score: 0, combo: 0, bestCombo: 0,
      catches: 0, perfects: 0, drops: 0, bumps: 0, hits: 0, early: 0, bestSpins: 0,
      player: {
        x: FW / 2 - 6 * Y, y: FH / 2 + 6 * Y, vx: 0, vy: 0,
        facing: 1, side: 0, walk: 0, moving: false,
        stun: 0, invuln: mode === 'demo' ? 0 : 1.5, lock: 0, tossAnim: 0, catchAnim: 0,
        charging: false, charge: 0,
      },
      item: { state: 'held', x: 0, y: 0, h: 0, vx: 0, vy: 0, vh: 0, angle: 0, spinDir: 1, catchT: 0, airTime: 0, spins: 0 },
      blocks: GT.Band.make(),
      popups: [],
      cam: { x: FW / 2, y: FH / 2, zoom: 1 },
      shake: 0,
      hintT: 0,
    };
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(window.innerWidth * dpr);
    canvas.height = Math.round(window.innerHeight * dpr);
    canvas.style.width = window.innerWidth + 'px';
    canvas.style.height = window.innerHeight + 'px';
  }

  Game.init = function (cv) {
    canvas = cv;
    ctx = cv.getContext('2d');
    for (const id of ['score', 'combo', 'timer', 'actionBtn', 'actionLabel', 'hint']) el[id] = document.getElementById(id);
    resize();
    window.addEventListener('resize', resize);
    GT.input.setHandlers({ down: onActionDown, up: onActionUp });
    requestAnimationFrame(frame);
  };

  Game.startDemo = function () {
    S = newState(GT.DEFAULT_LOOK, 'demo');
    state = 'demo';
  };

  Game.start = function (look, mode) {
    S = newState(look, mode);
    state = 'play';
    S.hintT = GT.store.get('seenHint', false) ? 0 : 7;
    GT.store.set('seenHint', true);
    el.hint.classList.toggle('hidden', S.hintT <= 0);
    hud.last = {};
    updateHud();
  };

  Game._state = () => S; // for tests / debugging

  Game.pause = function () { if (state === 'play') state = 'paused'; };
  Game.resume = function () { if (state === 'paused') { state = 'play'; lastTs = 0; } };

  function endShow() {
    state = 'over';
    GT.music.stop();
    GT.audio.sfx('end');
    if (Game.onEnd) {
      Game.onEnd({
        mode: S.mode, equipment: S.look.equipment,
        score: S.score, catches: S.catches, perfects: S.perfects,
        drops: S.drops, bumps: S.bumps, hits: S.hits, early: S.early, bestCombo: S.bestCombo, bestSpins: S.bestSpins,
      });
    }
  }

  // ------------------------------------------------------------ actions
  function onActionDown() {
    if (state !== 'play') return;
    const p = S.player, it = S.item;
    if (it.state === 'held') {
      if (p.stun > 0 || p.tossAnim > 0) return;
      p.charging = true;
      p.charge = 0;
    } else if (it.state === 'air') {
      attemptCatch();
    } else {
      popup(p.x, p.y - 70, 'Go pick it up!', '#fff', 16, 0.9);
    }
  }

  function onActionUp() {
    if (state !== 'play') return;
    if (S.player.charging) toss();
  }

  function powerFor(charge) {
    return clamp(charge / MAX_CHARGE, MIN_POWER, 1);
  }
  function launchSpeed(power) {
    return 330 + 560 * power;
  }
  function spinsFor(power, eq) {
    return Math.floor(((2 * launchSpeed(power)) / GRAVITY) * eq.spin);
  }

  function toss() {
    const p = S.player, it = S.item, eq = S.eq;
    const power = powerFor(p.charge);
    const v0 = launchSpeed(power);
    p.charging = false;
    p.charge = 0;
    p.tossAnim = 0.3;
    it.state = 'air';
    it.x = p.x + 6;
    it.y = p.y;
    it.h = CATCH_H;
    it.vh = v0;
    // the toss travels at the pace you're walking, so keep moving to stay under it
    it.vx = p.aimX || 0;
    it.vy = p.aimY || 0;
    it.airTime = (2 * v0) / GRAVITY;
    it.catchT = S.t + it.airTime;
    it.spins = spinsFor(power, eq);
    it.spinDir = p.side < -0.2 ? -1 : 1;
    it.angle = 0;
    if (S.hintT > 0) S.hintT = Math.min(S.hintT, 2.5);
    GT.audio.sfx('toss');
  }

  function attemptCatch() {
    const p = S.player, it = S.item, eq = S.eq;
    if (p.lock > 0) return;
    if (p.stun > 0) {
      popup(p.x, p.y - 70, 'Stunned!', '#ffb3b3', 16, 0.7);
      p.lock = 0.25;
      return;
    }
    const delta = S.t - it.catchT;
    const dist = Math.hypot(it.x - (p.x + 6), it.y - p.y);
    p.catchAnim = 0.25;
    if (delta < -eq.window) {
      S.score = Math.max(0, S.score - EARLY_PENALTY);
      S.early++;
      popup(p.x, p.y - 70, `Too early! -${EARLY_PENALTY}`, '#ffe08a', 16, 0.7);
      p.lock = 0.3;
      GT.audio.sfx('whiff');
      return;
    }
    if (dist > eq.reach) {
      popup(p.x, p.y - 70, 'Too far!', '#ffe08a', 16, 0.7);
      p.lock = 0.3;
      GT.audio.sfx('whiff');
      return;
    }
    const perfect = Math.abs(delta) <= eq.window * 0.4;
    S.combo++;
    S.bestCombo = Math.max(S.bestCombo, S.combo);
    S.catches++;
    if (perfect) S.perfects++;
    S.bestSpins = Math.max(S.bestSpins, it.spins);
    const moving = Math.hypot(p.vx, p.vy) >= SPEED * MOVING_MIN;
    const mult = (perfect ? 1.5 : 1) * (moving ? MOVING_BONUS : 1) * (1 + Math.min(S.combo - 1, 20) * 0.1);
    const pts = Math.round((eq.points * Math.max(0.5, it.spins) * mult) / 5) * 5;
    S.score += pts;
    popup(p.x, p.y - 78, perfect ? 'PERFECT!' : 'Nice catch', perfect ? '#ffd54a' : '#b8ffcf', perfect ? 24 : 19, 1.1);
    popup(p.x, p.y - 56, `${GT.spinName(it.spins)}  +${pts}`, '#fff', 15, 1.1);
    if (moving) popup(p.x, p.y - 100, `MOVING CATCH x${MOVING_BONUS}`, '#7fe3ff', 15, 1.1);
    it.state = 'held';
    p.charging = false;
    GT.audio.sfx(perfect ? 'perfect' : 'catch');
    vibrate(perfect ? [20, 40, 20] : 25);
  }

  // hitMember: the equipment came down on someone, which is scored separately
  function drop(hitMember) {
    const it = S.item;
    it.state = 'ground';
    it.h = 0;
    // it bounces away a bit, so you have to go get it
    const a = Math.random() * TAU, d = 30 + Math.random() * 25;
    it.x = clamp(it.x + Math.cos(a) * d, -2 * Y, FW + 2 * Y);
    it.y = clamp(it.y + Math.sin(a) * d * 0.7, -2 * Y, FH + 2 * Y);
    it.pickupAt = S.t + 0.6;
    it.angle = (Math.random() < 0.5 ? 1 : -1) * Math.PI / 2 + (Math.random() - 0.5) * 0.6;
    S.combo = 0;
    if (hitMember) return;
    S.drops++;
    S.shake = 0.3;
    popup(it.x, it.y - 30, 'DROP!', '#ff6464', 24, 1.2);
    GT.audio.sfx('drop');
    vibrate(90);
  }

  function hitMember(m) {
    const it = S.item;
    GT.Band.knockDown(m, it.x);
    S.hits++;
    S.score = Math.max(0, S.score - HIT_PENALTY);
    S.shake = 0.4;
    popup(m.x, m.y - 78, pick(['OUCH!', 'OOF!', 'MY HEAD!', 'OW OW OW']), '#ff7070', 22, 1.2);
    popup(m.x, m.y - 56, `-${HIT_PENALTY}`, '#ffb3b3', 16, 1.2);
    GT.audio.sfx('clonk');
    vibrate([60, 30, 60]);
    drop(true);
  }

  function popup(x, y, text, color, size, life) {
    S.popups.push({ x, y, text, color, size, life, t: 0 });
  }

  function vibrate(pattern) {
    try { if (navigator.vibrate) navigator.vibrate(pattern); } catch (e) { /* unsupported */ }
  }

  // ------------------------------------------------------------ update
  function bandSpeed() {
    const progress = S.mode === 'show' ? 1 - S.timeLeft / SHOW_LENGTH : Math.min(S.t / 180, 1);
    return 34 + 34 * progress;
  }

  function updatePlayer(dt) {
    const p = S.player;
    const mv = GT.input.move();
    // the pace you're steering toward, ignoring the slowdown while charging
    p.aimX = p.stun > 0 ? 0 : mv.x * SPEED;
    p.aimY = p.stun > 0 ? 0 : mv.y * SPEED;
    if (p.stun > 0) {
      p.stun -= dt;
      const f = Math.pow(0.02, dt);
      p.vx *= f; p.vy *= f;
    } else {
      const sp = SPEED * (p.charging ? 0.55 : 1);
      const k = 1 - Math.pow(0.0005, dt);
      p.vx += (mv.x * sp - p.vx) * k;
      p.vy += (mv.y * sp - p.vy) * k;
    }
    p.x = clamp(p.x + p.vx * dt, -3 * Y, FW + 3 * Y);
    p.y = clamp(p.y + p.vy * dt, -3 * Y, FH + 3 * Y);

    const spd = Math.hypot(p.vx, p.vy);
    p.moving = spd > 15;
    if (p.moving) {
      p.walk += dt * (4 + spd * 0.05);
      if (Math.abs(p.vy) > Math.abs(p.vx) * 0.7) p.facing = p.vy < 0 ? -1 : 1;
      else p.facing = 1;
    }
    p.side += (clamp(p.vx / SPEED, -1, 1) - p.side) * Math.min(1, dt * 10);
    p.invuln = Math.max(0, p.invuln - dt);
    p.lock = Math.max(0, p.lock - dt);
    p.tossAnim = Math.max(0, p.tossAnim - dt);
    p.catchAnim = Math.max(0, p.catchAnim - dt);
    if (p.charging) p.charge = Math.min(MAX_CHARGE, p.charge + dt);
  }

  function updateItem(dt) {
    const it = S.item, p = S.player;
    if (it.state === 'air') {
      it.x += it.vx * dt;
      it.y += it.vy * dt;
      it.vh -= GRAVITY * dt;
      it.h += it.vh * dt;
      it.angle += it.spinDir * S.eq.spin * TAU * dt;
      if (it.h < 4) { it.h = 4; it.vx = it.vy = 0; }
      if (it.h < HIT_HEIGHT) {
        const m = memberAt(it.x, it.y, HIT_R);
        if (m) { hitMember(m); return; }
      }
      if (S.t > it.catchT + S.eq.window * 0.8) drop();
    } else if (it.state === 'ground') {
      if (S.t >= it.pickupAt && Math.hypot(it.x - p.x, it.y - p.y) < 26) {
        it.state = 'held';
        popup(p.x, p.y - 70, 'Got it', '#fff', 15, 0.7);
        GT.audio.sfx('pickup');
      }
    }
  }

  function memberAt(x, y, r) {
    for (const b of S.blocks) {
      if (x < b.x0 - r || x > b.x1 + r || y < b.y0 - r || y > b.y1 + r) continue;
      for (const m of b.members) {
        if (GT.Band.standing(m) && Math.abs(m.x - x) < r && Math.abs(m.y - y) < r && Math.hypot(m.x - x, m.y - y) < r) return m;
      }
    }
    return null;
  }

  function collide() {
    const p = S.player, rr = PLAYER_R + MEMBER_R;
    for (const b of S.blocks) {
      if (p.x < b.x0 - rr || p.x > b.x1 + rr || p.y < b.y0 - rr || p.y > b.y1 + rr) continue;
      for (const m of b.members) {
        if (!GT.Band.standing(m)) continue; // you can step over someone lying down
        const dx = p.x - m.x, dy = p.y - m.y, d2 = dx * dx + dy * dy;
        if (d2 >= rr * rr) continue;
        const d = Math.sqrt(d2) || 1;
        p.x += (dx / d) * (rr - d);
        p.y += (dy / d) * (rr - d);
        if (p.invuln > 0) continue;
        p.vx = (dx / d) * 260;
        p.vy = (dy / d) * 260;
        p.stun = 0.45;
        p.invuln = 1.2;
        p.charging = false;
        p.charge = 0;
        S.combo = 0;
        S.bumps++;
        S.score = Math.max(0, S.score - BUMP_PENALTY);
        S.shake = 0.25;
        popup(p.x, p.y - 70, `BUMP! -${BUMP_PENALTY}`, '#ff8a8a', 20, 1);
        GT.audio.sfx('bump');
        vibrate(40);
      }
    }
  }

  function updateCamera(dt) {
    const cam = S.cam;
    let tx, ty, zoom = 1;
    if (S.mode === 'demo') {
      tx = FW / 2 + Math.sin(S.t * 0.06) * FW * 0.33;
      ty = FH / 2 + Math.sin(S.t * 0.11) * FH * 0.15;
      zoom = 0.85;
    } else {
      const p = S.player, it = S.item;
      tx = p.x;
      ty = p.y - 24;
      if (it.state === 'air') {
        const rise = Math.max(0, it.h - CATCH_H);
        tx = (p.x + it.x) / 2;
        ty = (p.y + it.y) / 2 - 24 - rise * 0.4;
        zoom = clamp(1 - rise / 700, 0.6, 1);
      }
    }
    const k = 1 - Math.pow(0.002, dt);
    cam.x += (tx - cam.x) * k;
    cam.y += (ty - cam.y) * k;
    cam.zoom += (zoom - cam.zoom) * (1 - Math.pow(0.08, dt));
  }

  function update(dt) {
    S.t += dt;
    GT.Band.update(S.blocks, dt, bandSpeed());

    if (S.mode !== 'demo') {
      updatePlayer(dt);
      collide();
      updateItem(dt);
      if (S.hintT > 0) {
        S.hintT -= dt;
        if (S.hintT <= 0) el.hint.classList.add('hidden');
      }
      if (S.mode === 'show') {
        S.timeLeft -= dt;
        if (S.timeLeft <= 0) { S.timeLeft = 0; endShow(); }
      }
    }

    for (const pp of S.popups) pp.t += dt;
    S.popups = S.popups.filter(pp => pp.t < pp.life);
    S.shake = Math.max(0, S.shake - dt);
    updateCamera(dt);
  }

  // ------------------------------------------------------------ HUD
  const hud = { last: {} };
  function setText(key, node, text) {
    if (hud.last[key] !== text) { hud.last[key] = text; node.textContent = text; }
  }

  function updateHud() {
    if (S.mode === 'demo') return;
    setText('score', el.score, S.score.toLocaleString());
    setText('combo', el.combo, S.combo >= 2 ? `${S.combo}x combo` : '');
    if (S.mode === 'show') {
      const s = Math.ceil(S.timeLeft);
      setText('timer', el.timer, `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`);
      el.timer.classList.toggle('urgent', s <= 10);
    } else {
      setText('timer', el.timer, 'Practice');
    }
    const it = S.item, p = S.player;
    const mode = it.state === 'held' ? 'toss' : it.state === 'air' ? 'catch' : 'get';
    if (hud.last.mode !== mode) {
      hud.last.mode = mode;
      el.actionBtn.className = mode;
      el.actionLabel.textContent = mode === 'toss' ? 'HOLD\nTOSS' : mode === 'catch' ? 'CATCH' : 'PICK\nUP';
    }
    const charge = p.charging ? (p.charge / MAX_CHARGE).toFixed(2) : '0';
    if (hud.last.charge !== charge) {
      hud.last.charge = charge;
      el.actionBtn.style.setProperty('--p', charge);
    }
  }

  // ------------------------------------------------------------ render
  function baseZoom() {
    return clamp(Math.min(window.innerWidth, window.innerHeight) / 360, 0.8, 1.6);
  }

  function drawPlayer(p, it) {
    const look = S.look, type = look.equipment;
    let arms = 'down', after = null;
    const remaining = it.catchT - S.t;
    if (it.state === 'held') {
      if (p.charging) {
        arms = type === 'swing' ? 'hold2' : 'windup';
        const c = p.charge / MAX_CHARGE;
        const tilt = -c * 1.1 + Math.sin(S.t * 30) * c * 0.05;
        after = ctx2 => GT.drawHeld(ctx2, type, look, S.t, tilt, arms);
      } else {
        arms = GT.heldPose(type);
        after = ctx2 => GT.drawHeld(ctx2, type, look, S.t, 0, arms);
      }
    } else if (p.tossAnim > 0) {
      arms = 'up';
    } else if (it.state === 'air' && (remaining < 0.5 || p.catchAnim > 0)) {
      arms = 'catch';
    }
    const blink = p.invuln > 0 && Math.floor(p.invuln * 12) % 2 === 0;
    GT.drawPerson(ctx, p.x, p.y, look, {
      facing: p.facing, side: p.side, walk: p.walk, moving: p.moving,
      arms, after, afterBehind: true, alpha: blink ? 0.45 : 1,
    });
  }

  function drawCatchGuides(p, it) {
    const eq = S.eq;
    const inReach = Math.hypot(it.x - (p.x + 6), it.y - p.y) <= eq.reach;
    // landing zone
    ctx.save();
    ctx.fillStyle = inReach ? 'rgba(120,255,160,0.18)' : 'rgba(255,110,110,0.18)';
    ctx.strokeStyle = inReach ? 'rgba(120,255,160,0.8)' : 'rgba(255,110,110,0.8)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.ellipse(it.x, it.y, eq.reach, eq.reach * 0.55, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    // shadow
    const s = clamp(1 - it.h / 700, 0.35, 1);
    ctx.fillStyle = `rgba(0,0,0,${0.35 * s})`;
    ctx.beginPath();
    ctx.ellipse(it.x, it.y, 14 * s, 5 * s, 0, 0, TAU);
    ctx.fill();
  }

  function drawTimingRing(p, it) {
    const remaining = it.catchT - S.t;
    if (remaining > 1.1 || remaining < -S.eq.window) return;
    const cx = p.x, cy = p.y - 41;
    const inWindow = Math.abs(remaining) <= S.eq.window;
    const perfect = Math.abs(remaining) <= S.eq.window * 0.4;
    ctx.save();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ctx.arc(cx, cy, 12, 0, TAU); ctx.stroke();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = perfect ? '#ffd54a' : inWindow ? '#7dffa8' : 'rgba(255,255,255,0.9)';
    ctx.beginPath(); ctx.arc(cx, cy, 12 + Math.max(0, remaining) * 75, 0, TAU); ctx.stroke();
    ctx.restore();
  }

  function drawChargeMeter(p) {
    const c = p.charge / MAX_CHARGE;
    const x = p.x - 26, y = p.y - 62, h = 46;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(x - 1.5, y - 1.5, 8, h + 3);
    ctx.fillStyle = c < 0.5 ? '#7dffa8' : c < 0.85 ? '#ffd54a' : '#ff7a59';
    ctx.fillRect(x, y + h * (1 - c), 5, h * c);
    const spins = spinsFor(powerFor(p.charge), S.eq);
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 3;
    ctx.strokeText(GT.spinName(spins), x + 2.5, y - 3);
    ctx.fillText(GT.spinName(spins), x + 2.5, y - 3);
  }

  function drawPopups() {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    for (const pp of S.popups) {
      const u = pp.t / pp.life;
      ctx.globalAlpha = u < 0.75 ? 1 : 1 - (u - 0.75) / 0.25;
      const scale = u < 0.12 ? 0.6 + (u / 0.12) * 0.4 : 1;
      ctx.font = `900 ${Math.round(pp.size * scale)}px system-ui, sans-serif`;
      const y = pp.y - u * 30;
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(0,0,0,0.6)';
      ctx.strokeText(pp.text, pp.x, y);
      ctx.fillStyle = pp.color;
      ctx.fillText(pp.text, pp.x, y);
    }
    ctx.globalAlpha = 1;
  }

  const ARMS_FOR = { drum: 'drum', bassdrum: 'drum', woodwind: 'clarinet', flute: 'flute' };

  function drawMember(m, b, walk) {
    const pose = {
      facing: m.facing, side: m.state === 'ok' ? b.side : 0, walk, moving: true,
      arms: ARMS_FOR[m.look.instrument] || 'play', hurt: m.hurt,
    };
    if (m.anim <= 0) {
      GT.drawPerson(ctx, m.x, m.y, m.look, pose);
      return;
    }
    // topple over sideways, pivoting on the feet
    const a = m.anim, dir = m.fallDir;
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(m.x + dir * 24 * a, m.y + 2, 11 + 20 * a, 5, 0, 0, TAU);
    ctx.fill();
    ctx.save();
    ctx.translate(m.x, m.y);
    ctx.rotate(dir * a * Math.PI / 2);
    GT.drawPerson(ctx, 0, 0, m.look, Object.assign(pose, { moving: false, noShadow: true, arms: m.state === 'down' ? 'up' : pose.arms }));
    ctx.restore();
    if (m.state === 'down' || a > 0.7) drawDizzy(m.x + dir * 44 * a, m.y - 14);
  }

  function drawDizzy(x, y) {
    ctx.fillStyle = '#ffe14a';
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 3; i++) {
      const a = S.t * 5 + (i * TAU) / 3;
      const sx = x + Math.cos(a) * 13, sy = y + Math.sin(a) * 4.5;
      ctx.beginPath();
      for (let k = 0; k < 10; k++) {
        const r = k % 2 ? 1.6 : 4, t = (k * Math.PI) / 5 - Math.PI / 2;
        ctx.lineTo(sx + Math.cos(t) * r, sy + Math.sin(t) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  function render() {
    if (!S) return;
    const z = baseZoom() * S.cam.zoom * dpr;
    let sx = 0, sy = 0;
    if (S.shake > 0) {
      sx = (Math.random() - 0.5) * 12 * S.shake * dpr;
      sy = (Math.random() - 0.5) * 12 * S.shake * dpr;
    }
    ctx.setTransform(z, 0, 0, z, canvas.width / 2 - S.cam.x * z + sx, canvas.height / 2 - S.cam.y * z + sy);
    const hw = canvas.width / z / 2 + 20, hh = canvas.height / z / 2 + 20;
    const view = { x0: S.cam.x - hw, y0: S.cam.y - hh, x1: S.cam.x + hw, y1: S.cam.y + hh };
    GT.drawField(ctx, view);

    const p = S.player, it = S.item, playing = S.mode !== 'demo';
    if (playing && it.state === 'air') drawCatchGuides(p, it);

    // depth-sort everyone standing on the field
    const list = [];
    // march in step with the music (one step per beat); 120 bpm if it's not playing
    const beat = GT.music.beat();
    const beatWalk = (beat != null ? beat : S.t * 2) * Math.PI;
    for (const b of S.blocks) {
      if (b.x1 + 60 < view.x0 || b.x0 - 60 > view.x1 || b.y0 - 80 > view.y1 || b.y1 + 20 < view.y0) continue;
      for (const m of b.members) list.push({ y: m.y, m, b });
    }
    if (playing) {
      list.push({ y: p.y, player: true });
      if (it.state === 'ground') list.push({ y: it.y - 1, ground: true });
    }
    list.sort((a, b) => a.y - b.y);
    for (const e of list) {
      if (e.player) drawPlayer(p, it);
      else if (e.ground) {
        GT.drawEquip(ctx, S.look.equipment, S.look, it.x, it.y - 3, it.angle, 0);
        const bounce = Math.abs(Math.sin(S.t * 5)) * 6;
        ctx.fillStyle = '#ffd54a';
        ctx.beginPath();
        ctx.moveTo(it.x - 7, it.y - 34 - bounce);
        ctx.lineTo(it.x + 7, it.y - 34 - bounce);
        ctx.lineTo(it.x, it.y - 24 - bounce);
        ctx.closePath();
        ctx.fill();
      } else {
        drawMember(e.m, e.b, beatWalk);
      }
    }

    if (playing) {
      if (it.state === 'air') {
        GT.drawEquip(ctx, S.look.equipment, S.look, it.x, it.y - it.h, it.angle, S.t);
        drawTimingRing(p, it);
      }
      if (p.charging) drawChargeMeter(p);
      drawPopups();
    }
  }

  function frame(ts) {
    requestAnimationFrame(frame);
    const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0;
    lastTs = ts;
    if (state === 'play' || state === 'demo') update(dt);
    if (state === 'play') updateHud();
    render();
  }
})(window.GT);
