// Marching band drill. The band is split into sections; each section marches
// from set to set inside its own area of the field, morphing between drill
// formations along the way. Members can be knocked down and get back up.
(function (GT) {
  const Y = GT.YARD, FW = GT.FIELD_W, FH = GT.FIELD_H;
  const SP = 2 * Y; // standard 2-yard interval between members
  const TAU = Math.PI * 2;

  const lerp = (a, b, u) => a + (b - a) * u;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];

  const BAND_LOOK = { top: '#1d2a6b', bottom: '#1d2a6b', accent: '#e8b931', hat: '#f4f4f4', plume: '#e8b931', shoes: '#111', eyes: '#3a2414', band: true };

  // [instrument, members]. One section per zone of a 4x2 grid over the field.
  const SECTIONS = [
    ['brass', 16], ['woodwind', 16], ['mello', 12], ['flute', 12],
    ['drum', 10], ['tuba', 8], ['bassdrum', 6], ['brass', 16],
  ];

  // ------------------------------------------------------------ formations
  function grid(n, cols) {
    const out = [], rows = Math.ceil(n / cols);
    for (let r = 0; r < rows; r++) {
      const inRow = Math.min(cols, n - r * cols);
      for (let c = 0; c < inRow; c++) out.push({ x: (c - (inRow - 1) / 2) * SP, y: (r - (rows - 1) / 2) * SP });
    }
    return out;
  }

  const FORMATIONS = {
    block: n => grid(n, Math.ceil(Math.sqrt(n * 1.6))),
    front: n => grid(n, Math.min(n, 10)), // company front
    column: n => grid(n, Math.ceil(n / 7)),
    arc(n) {
      const out = [], ranks = Math.ceil(n / 9);
      let i = 0;
      for (let r = 0; r < ranks; r++) {
        const k = Math.ceil((n - i) / (ranks - r));
        const R = 7 * Y + r * SP;
        const span = Math.min(Math.PI * 0.85, ((k - 1) * SP) / R);
        for (let j = 0; j < k; j++, i++) {
          const a = Math.PI / 2 + (k === 1 ? 0 : (j / (k - 1) - 0.5) * span);
          out.push({ x: Math.cos(a) * R, y: Math.sin(a) * R });
        }
      }
      return out;
    },
    circle(n) {
      const out = [];
      const outer = n > 14 ? Math.ceil(n * 0.6) : n;
      const R = Math.max(3 * Y, (outer * SP) / TAU);
      for (let i = 0; i < outer; i++) out.push({ x: Math.cos((i / outer) * TAU) * R, y: Math.sin((i / outer) * TAU) * R });
      const inner = n - outer;
      for (let i = 0; i < inner; i++) {
        const a = ((i + 0.5) / inner) * TAU;
        out.push({ x: Math.cos(a) * (R - SP), y: Math.sin(a) * (R - SP) });
      }
      return out;
    },
    wedge(n) { // chevrons pointing at the front sideline
      const out = [];
      for (let i = 0; i < n; i++) {
        const v = Math.floor(i / 11), j = i % 11;
        const k = Math.ceil(j / 2), s = j % 2 ? -1 : 1;
        out.push({ x: s * k * SP * 0.75, y: -k * SP * 0.6 - v * SP * 1.2 });
      }
      return out;
    },
    diagonal(n) {
      const out = [], lines = Math.ceil(n / 9);
      for (let i = 0; i < n; i++) {
        const l = i % lines, k = Math.floor(i / lines);
        out.push({ x: k * SP * 0.78 + l * SP * 0.75, y: k * SP * 0.62 - l * SP * 0.95 });
      }
      return out;
    },
    box(n) { // hollow square
      const side = (n * SP) / 4, out = [];
      for (let i = 0; i < n; i++) {
        const d = (i / n) * 4 * side, edge = Math.floor(d / side), t = d - edge * side;
        const pts = [[t, 0], [side, t], [side - t, side], [0, side - t]];
        out.push({ x: pts[edge][0], y: pts[edge][1] });
      }
      return out;
    },
  };
  const SHAPES = Object.keys(FORMATIONS);

  // Center the slots and order them left-to-right so members keep their
  // relative positions between sets instead of criss-crossing.
  function formation(shape, n) {
    const slots = FORMATIONS[shape](n);
    let mx = 0, my = 0;
    for (const s of slots) { mx += s.x; my += s.y; }
    mx /= n; my /= n;
    for (const s of slots) { s.x -= mx; s.y -= my; }
    slots.sort((a, b) => Math.round(a.x) - Math.round(b.x) || a.y - b.y);
    return slots;
  }

  function extents(slots) {
    let ex = 0, ey = 0;
    for (const s of slots) { ex = Math.max(ex, Math.abs(s.x)); ey = Math.max(ey, Math.abs(s.y)); }
    return { ex: ex + Y, ey: ey + Y };
  }

  function zoneFor(i) {
    const col = i % 4, row = Math.floor(i / 4);
    const zw = (112 * Y) / 4, zh = FH / 2, pad = 3 * Y;
    return {
      x0: Math.max(2 * Y, 4 * Y + col * zw - pad), x1: Math.min(FW - 2 * Y, 4 * Y + (col + 1) * zw + pad),
      y0: Math.max(Y, row * zh - pad), y1: Math.min(FH - Y, (row + 1) * zh + pad),
    };
  }

  function centerIn(zone, slots) {
    const { ex, ey } = extents(slots);
    const x = zone.x1 - zone.x0 > 2 * ex ? lerp(zone.x0 + ex, zone.x1 - ex, Math.random()) : (zone.x0 + zone.x1) / 2;
    const y = zone.y1 - zone.y0 > 2 * ey ? lerp(zone.y0 + ey, zone.y1 - ey, Math.random()) : (zone.y0 + zone.y1) / 2;
    return { x, y };
  }

  // ------------------------------------------------------------ setup / sets
  function make() {
    return SECTIONS.map(([instrument, n], i) => {
      const zone = zoneFor(i);
      const shape = pick(SHAPES);
      const slots = formation(shape, n);
      const c = centerIn(zone, slots);
      const members = slots.map(s => ({
        x: c.x + s.x, y: c.y + s.y, sx: 0, sy: 0,
        state: 'ok', anim: 0, downT: 0, fallDir: 1, hurt: false, facing: 1,
        look: Object.assign({}, BAND_LOOK, {
          skin: pick(GT.OPTIONS.skin),
          hair: pick(GT.OPTIONS.hair.slice(0, 8)),
          instrument,
        }),
      }));
      return {
        zone, shape, members,
        from: slots, to: slots, fromC: c, toC: c,
        t: 0, dur: 0, pause: Math.random() * 2,
        facing: 1, side: 0,
        x0: 0, y0: 0, x1: 0, y1: 0,
      };
    });
  }

  function nextSet(b, speed) {
    const shape = pick(SHAPES.filter(s => s !== b.shape));
    const to = formation(shape, b.members.length);
    let c = centerIn(b.zone, to);
    for (let tries = 0; tries < 5 && Math.hypot(c.x - b.toC.x, c.y - b.toC.y) < 4 * Y; tries++) c = centerIn(b.zone, to);
    b.from = b.to; b.fromC = b.toC;
    b.to = to; b.toC = c; b.shape = shape;
    let maxMove = 0;
    for (let i = 0; i < to.length; i++) {
      maxMove = Math.max(maxMove, Math.hypot(c.x + to[i].x - b.fromC.x - b.from[i].x, c.y + to[i].y - b.fromC.y - b.from[i].y));
    }
    b.t = 0;
    b.dur = Math.max(1.5, maxMove / speed);
    const dx = c.x - b.fromC.x, dy = c.y - b.fromC.y;
    if (Math.abs(dy) > Math.abs(dx)) { b.facing = dy < 0 ? -1 : 1; b.side = 0; }
    else { b.facing = 1; b.side = Math.sign(dx) * 0.6; }
  }

  function updateMember(m, dt, speed, b) {
    switch (m.state) {
      case 'ok':
        m.x = m.sx; m.y = m.sy; m.facing = b.facing;
        break;
      case 'falling':
        m.anim = Math.min(1, m.anim + dt / 0.3);
        if (m.anim >= 1) { m.state = 'down'; m.downT = 2.6; }
        break;
      case 'down':
        m.downT -= dt;
        if (m.downT <= 0) m.state = 'rising';
        break;
      case 'rising':
        m.anim = Math.max(0, m.anim - dt / 0.45);
        if (m.anim <= 0) m.state = 'returning';
        break;
      case 'returning': { // limp back to their spot in the drill
        const dx = m.sx - m.x, dy = m.sy - m.y, d = Math.hypot(dx, dy);
        const step = (speed * 1.5 + 30) * dt;
        if (d <= step) { m.state = 'ok'; m.x = m.sx; m.y = m.sy; }
        else {
          m.x += (dx / d) * step; m.y += (dy / d) * step;
          m.facing = Math.abs(dy) > Math.abs(dx) && dy < 0 ? -1 : 1;
        }
        break;
      }
    }
  }

  function update(blocks, dt, speed) {
    for (const b of blocks) {
      if (b.pause > 0) {
        b.pause -= dt;
        if (b.pause <= 0) nextSet(b, speed);
      } else if ((b.t += dt) >= b.dur) {
        b.t = b.dur;
        b.pause = 0.6 + Math.random() * 1.6; // mark time before the next set
      }
      const u = b.dur ? b.t / b.dur : 1;
      const cx = lerp(b.fromC.x, b.toC.x, u), cy = lerp(b.fromC.y, b.toC.y, u);
      b.x0 = b.y0 = Infinity; b.x1 = b.y1 = -Infinity;
      for (let i = 0; i < b.members.length; i++) {
        const m = b.members[i];
        m.sx = cx + lerp(b.from[i].x, b.to[i].x, u);
        m.sy = cy + lerp(b.from[i].y, b.to[i].y, u);
        updateMember(m, dt, speed, b);
        b.x0 = Math.min(b.x0, m.x); b.x1 = Math.max(b.x1, m.x);
        b.y0 = Math.min(b.y0, m.y); b.y1 = Math.max(b.y1, m.y);
      }
    }
  }

  GT.Band = {
    make,
    update,
    standing: m => m.state === 'ok' || m.state === 'returning',
    knockDown(m, fromX) {
      m.state = 'falling';
      m.fallDir = m.x >= fromX ? 1 : -1;
      m.hurt = true;
    },
  };
})(window.GT);
