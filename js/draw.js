// Canvas drawing for people, equipment and the field. All coordinates are world
// pixels; a person's feet sit at their (x, y) and they are about 60px tall.
(function (GT) {
  const TAU = Math.PI * 2;

  function ellipse(ctx, x, y, rx, ry) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
    ctx.fill();
  }
  function circle(ctx, x, y, r) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }
  function rrect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
    else ctx.rect(x, y, w, h);
    ctx.fill();
  }
  function line(ctx, x0, y0, x1, y1) {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }

  const shadeCache = new Map();
  // Lighten (amt > 0) or darken (amt < 0) a #rrggbb color.
  function shade(hex, amt) {
    const key = hex + amt;
    let out = shadeCache.get(key);
    if (out) return out;
    const n = parseInt(hex.slice(1), 16);
    const t = amt < 0 ? 0 : 255, p = Math.abs(amt);
    const r = Math.round((t - (n >> 16)) * p + (n >> 16));
    const g = Math.round((t - ((n >> 8) & 255)) * p + ((n >> 8) & 255));
    const b = Math.round((t - (n & 255)) * p + (n & 255));
    out = `rgb(${r},${g},${b})`;
    shadeCache.set(key, out);
    return out;
  }
  GT.shade = shade;

  // Hand positions (relative to feet) for each arm pose: [left, right].
  const HANDS = {
    down: [[-10, -18], [10, -18]],
    hold: [[-10, -18], [9, -25]],
    hold2: [[-9, -25], [9, -25]],
    up: [[-11, -47], [11, -47]],
    catch: [[-8, -41], [8, -41]],
    windup: [[-10, -20], [12, -30]],
    play: [[-5, -32], [5, -32]],
    clarinet: [[-2, -33], [2, -27]],
    flute: [[-9, -38], [-2, -38]],
    drum: [[-7, -24], [7, -24]],
  };
  GT.HANDS = HANDS;

  // ---------------------------------------------------------------- hair
  function hairCap(ctx) {
    ctx.beginPath();
    ctx.ellipse(0, -45, 9, 7, 0, Math.PI, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-9, -45.5);
    ctx.quadraticCurveTo(-4, -40.5, 1.5, -45);
    ctx.quadraticCurveTo(6, -41.5, 9, -45.5);
    ctx.closePath();
    ctx.fill();
  }

  function hairBehind(ctx, L) {
    ctx.fillStyle = shade(L.hair, -0.15);
    switch (L.hairStyle) {
      case 'long': rrect(ctx, -9.5, -47, 19, 23, 5); break;
      case 'ponytail': ellipse(ctx, 9.5, -37, 3.2, 7.5); break;
      case 'curly': ellipse(ctx, 0, -42, 11.5, 10.5); break;
    }
  }

  function hairOnTop(ctx, L, facing) {
    ctx.fillStyle = L.hair;
    const style = L.hairStyle;
    if (facing < 0) {
      if (style === 'buzz') ctx.fillStyle = shade(L.hair, 0.12);
      circle(ctx, 0, -43, style === 'buzz' ? 8.3 : 8.8);
      ctx.fillStyle = L.hair;
      if (style === 'long') rrect(ctx, -9.5, -45, 19, 21, 5);
      else if (style === 'ponytail') { ellipse(ctx, 0, -33, 3.4, 8); ctx.fillStyle = L.accent; circle(ctx, 0, -41, 1.8); }
      else if (style === 'bun') circle(ctx, 0, -49, 4.8);
      else if (style === 'curly') for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU;
        circle(ctx, Math.cos(a) * 8.5, -43 + Math.sin(a) * 8.5, 3.6);
      }
      return;
    }
    switch (style) {
      case 'buzz':
        ctx.beginPath();
        ctx.ellipse(0, -45, 8.4, 5.6, 0, Math.PI, TAU);
        ctx.fill();
        break;
      case 'long':
        hairCap(ctx);
        rrect(ctx, -9.8, -46, 3.6, 16, 2);
        rrect(ctx, 6.2, -46, 3.6, 16, 2);
        break;
      case 'bun':
        hairCap(ctx);
        circle(ctx, 0, -52.5, 4.8);
        break;
      case 'curly':
        hairCap(ctx);
        for (let i = 0; i <= 6; i++) {
          const a = Math.PI + (i / 6) * Math.PI;
          circle(ctx, Math.cos(a) * 8.5, -44 + Math.sin(a) * 7.5, 3.7);
        }
        break;
      case 'ponytail':
        hairCap(ctx);
        ctx.fillStyle = L.accent;
        circle(ctx, 8.6, -44, 1.8);
        break;
      default: // short
        hairCap(ctx);
        rrect(ctx, -9, -46, 2.6, 6, 1);
        rrect(ctx, 6.4, -46, 2.6, 6, 1);
    }
  }

  function shako(ctx, L, facing) {
    ctx.fillStyle = L.hat;
    rrect(ctx, -7, -59, 14, 14, 2);
    ctx.fillStyle = '#111';
    ctx.fillRect(-7.5, -47.5, 15, 2.5);
    if (facing > 0) {
      ctx.fillStyle = L.accent;
      circle(ctx, 0, -53, 2.6);
      ctx.fillStyle = '#111';
      ellipse(ctx, 0, -45, 7.5, 1.6);
    }
    ctx.fillStyle = L.plume;
    ellipse(ctx, 0, -64, 2.6, 6.5);
  }

  function bandAid(ctx, x, y) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.6);
    ctx.fillStyle = '#f2c79a';
    rrect(ctx, -3.6, -1.3, 7.2, 2.6, 1.2);
    ctx.fillStyle = '#fbe6cf';
    ctx.fillRect(-1.2, -1.3, 2.4, 2.6);
    ctx.restore();
  }

  // ---------------------------------------------------------- instruments
  function instrument(ctx, kind, facing) {
    const gold = '#e8b931';
    switch (kind) {
      case 'brass':
        if (facing > 0) {
          ctx.fillStyle = gold; circle(ctx, 0, -37, 4.6);
          ctx.fillStyle = '#9a7418'; circle(ctx, 0, -37, 2.6);
        } else {
          ctx.strokeStyle = gold; ctx.lineWidth = 2; line(ctx, 0, -38, 0, -32);
        }
        break;
      case 'mello':
        if (facing > 0) {
          ctx.fillStyle = gold; circle(ctx, 0, -36, 6);
          ctx.fillStyle = '#9a7418'; circle(ctx, 0, -36, 3.8);
        } else {
          ctx.fillStyle = gold; ellipse(ctx, 0, -36, 3, 6);
        }
        break;
      case 'flute':
        ctx.strokeStyle = '#d8dde3'; ctx.lineWidth = 1.8;
        line(ctx, -13, -38.5, 7, -38.5);
        break;
      case 'bassdrum':
        ctx.fillStyle = '#f4f4f4'; ellipse(ctx, 0, -24, 5, 11);
        ctx.strokeStyle = '#c0283a'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(0, -24, 5, 11, 0, 0, TAU); ctx.stroke();
        ctx.fillStyle = '#e8e8e8'; circle(ctx, -6, -24, 2.2); circle(ctx, 6, -24, 2.2);
        break;
      case 'tuba':
        ctx.strokeStyle = gold; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, -27, 10, Math.PI * 0.6, Math.PI * 1.9); ctx.stroke();
        ctx.fillStyle = gold; circle(ctx, 4, -64, 10);
        ctx.fillStyle = facing > 0 ? '#9a7418' : '#c99a22'; circle(ctx, 4, -64, 7);
        break;
      case 'drum':
        ctx.fillStyle = '#f4f4f4'; ctx.fillRect(-8.5, -23, 17, 7);
        ctx.fillStyle = '#c0283a'; ctx.fillRect(-8.5, -17, 17, 1.6); ctx.fillRect(-8.5, -23.5, 17, 1.6);
        ctx.fillStyle = '#e9e9e9'; ellipse(ctx, 0, -23, 8.5, 2.8);
        ctx.strokeStyle = '#d9c39a'; ctx.lineWidth = 1.3;
        line(ctx, -7, -24, -2, -27); line(ctx, 7, -24, 2, -27);
        break;
      case 'woodwind':
        if (facing > 0) {
          ctx.strokeStyle = '#1b1b1b'; ctx.lineWidth = 2.2; line(ctx, 0, -38, 0, -24);
          ctx.fillStyle = '#ccc'; circle(ctx, 0, -30, 0.9); circle(ctx, 0, -27, 0.9);
        }
        break;
    }
  }

  const SLEEVE_LENGTH = { long: 1, short: 0.42, none: 0 };

  // -------------------------------------------------------------- person
  // L: look {skin, hair, hairStyle, eyes, top, bottom, accent, shoes, band?, hat?, plume?}
  // P: pose {facing: 1 front / -1 back, side: -1..1, walk, moving, arms, after(ctx)}
  GT.drawPerson = function (ctx, x, y, L, P) {
    const facing = P.facing || 1;
    const side = P.side || 0;
    const step = P.moving ? Math.sin(P.walk) : 0;
    const bob = P.moving ? Math.abs(Math.sin(P.walk)) * 1.6 : 0;
    ctx.save();
    ctx.translate(x, y);
    if (P.alpha != null) ctx.globalAlpha = P.alpha;

    if (!P.noShadow) {
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ellipse(ctx, 0, 0, 11, 4.5);
    }
    ctx.translate(0, -bob);

    // legs and shoes
    const lLift = Math.max(0, step) * 3.5, rLift = Math.max(0, -step) * 3.5;
    ctx.fillStyle = shade(L.bottom, -0.12);
    ctx.fillRect(-5.5, -17, 4.5, 17 - lLift);
    ctx.fillRect(1, -17, 4.5, 17 - rLift);
    ctx.fillStyle = L.shoes || '#1a1a1a';
    rrect(ctx, -6.5, -3.5 - lLift, 6, 3.5, 1.5);
    rrect(ctx, 0.5, -3.5 - rLift, 6, 3.5, 1.5);

    if (facing > 0 && !L.band) hairBehind(ctx, L);
    if (facing < 0 && P.after && P.afterBehind) P.after(ctx);

    // torso
    ctx.fillStyle = L.top;
    rrect(ctx, -8, -34, 16, 19, 5);
    ctx.fillStyle = L.accent;
    ctx.fillRect(-8, -19, 16, 2.5);
    if (L.band) {
      if (facing > 0) { ctx.fillRect(-1, -33, 2, 14); ctx.fillRect(-7, -34, 14, 2); }
    } else {
      ctx.beginPath(); // sash
      ctx.moveTo(-8, -30); ctx.lineTo(-5, -34); ctx.lineTo(8, -21); ctx.lineTo(8, -17); ctx.closePath();
      ctx.fill();
      if (facing > 0) {
        ctx.fillStyle = L.skin;
        ctx.beginPath(); ctx.moveTo(-3.5, -34); ctx.lineTo(0, -29.5); ctx.lineTo(3.5, -34); ctx.closePath(); ctx.fill();
      }
    }

    // arms
    const pose = P.arms || 'down';
    const hands = HANDS[pose];
    // fraction of the arm covered by the sleeve (band uniforms are long-sleeved)
    const sleeve = SLEEVE_LENGTH[L.sleeves] ?? 1;
    ctx.lineCap = 'round';
    ctx.lineWidth = 4.2;
    for (let i = 0; i < 2; i++) {
      const sx = i ? 7 : -7;
      const swing = P.moving && pose === 'down' ? (i ? -step : step) * 2.5 : 0;
      const hx = hands[i][0], hy = hands[i][1] + swing;
      if (sleeve < 1) {
        ctx.strokeStyle = L.skin;
        line(ctx, sx, -31, hx, hy);
      }
      if (sleeve > 0) {
        ctx.strokeStyle = shade(L.top, -0.1);
        line(ctx, sx, -31, sx + (hx - sx) * sleeve, -31 + (hy + 31) * sleeve);
      }
      ctx.fillStyle = L.skin;
      circle(ctx, hx, hy, 2.6);
    }

    // head
    ctx.fillStyle = L.skin;
    ctx.fillRect(-2.2, -37, 4.4, 4);
    circle(ctx, 0, -43, 8);
    if (L.band) {
      ctx.fillStyle = L.hair; ctx.fillRect(-8, -46, 16, 3);
      shako(ctx, L, facing);
    } else {
      hairOnTop(ctx, L, facing);
    }
    if (facing > 0) {
      const ex = side * 2.2;
      ctx.fillStyle = '#fff';
      ellipse(ctx, ex - 3, -42.5, 1.9, 2.1);
      ellipse(ctx, ex + 3, -42.5, 1.9, 2.1);
      ctx.fillStyle = L.eyes;
      circle(ctx, ex - 3 + side * 0.5, -42.3, 1.25);
      circle(ctx, ex + 3 + side * 0.5, -42.3, 1.25);
      ctx.strokeStyle = 'rgba(90,30,30,0.7)';
      ctx.lineWidth = 0.9;
      ctx.beginPath(); ctx.arc(ex, -39.6, 1.8, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    }

    if (P.hurt && facing > 0) bandAid(ctx, side * 2.2 + 4.5, -39.5);
    if (L.instrument) instrument(ctx, L.instrument, facing);
    if (P.after && !(facing < 0 && P.afterBehind)) P.after(ctx);
    ctx.restore();
  };

  // ------------------------------------------------------------ equipment
  // Each piece is drawn centered on the origin with its "top" pointing toward -y.
  function flag(ctx, L, t) {
    const len = 66, top = -len / 2, bot = len / 2, w = 28, h = 28;
    const wave = Math.sin(t * 9) * 2.5;
    ctx.fillStyle = L.silk;
    ctx.beginPath();
    ctx.moveTo(0, top + 1);
    ctx.quadraticCurveTo(w * 0.5, top - 3 + wave, w, top + 1 + wave * 0.6);
    ctx.lineTo(w, top + h + wave * 0.6);
    ctx.quadraticCurveTo(w * 0.5, top + h - 3 + wave, 0, top + h);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = L.accent;
    const a = top + h * 0.38, b = top + h * 0.62;
    ctx.beginPath();
    ctx.moveTo(0, a);
    ctx.quadraticCurveTo(w * 0.5, a - 3 + wave, w, a + wave * 0.6);
    ctx.lineTo(w, b + wave * 0.6);
    ctx.quadraticCurveTo(w * 0.5, b - 3 + wave, 0, b);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#e8e8e8'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    line(ctx, 0, top, 0, bot);
    ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 0.8;
    line(ctx, 0.9, top, 0.9, bot);
    ctx.fillStyle = '#f0c419'; circle(ctx, 0, top - 1.5, 2.4);
    ctx.fillStyle = '#222'; circle(ctx, 0, bot + 1, 2);
  }

  function swingFlag(ctx, L, t) {
    const top = -14, bot = 14;
    const wave = Math.sin(t * 11) * 2;
    ctx.fillStyle = L.silk;
    ctx.beginPath();
    ctx.moveTo(0, top);
    ctx.quadraticCurveTo(8, top - 2 + wave, 18, top + 3 + wave);
    ctx.lineTo(24, top + 16 + wave);
    ctx.quadraticCurveTo(10, top + 12, 0, top + 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = L.accent;
    ctx.beginPath();
    ctx.moveTo(18, top + 3 + wave); ctx.lineTo(24, top + 16 + wave); ctx.lineTo(20, top + 13 + wave);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#222'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    line(ctx, 0, top, 0, bot);
    ctx.fillStyle = L.accent; circle(ctx, 0, bot + 1.5, 2.8);
  }

  function rifle(ctx, L) {
    ctx.fillStyle = '#8b5a2b';
    ctx.beginPath();
    ctx.moveTo(-2.5, 5); ctx.lineTo(2.5, 5); ctx.lineTo(4.8, 21); ctx.lineTo(-3.8, 21); ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#222'; ctx.fillRect(-4, 20.5, 9, 2.2);
    ctx.fillStyle = '#f2f2f2'; ctx.fillRect(-2, -22, 4, 28);
    ctx.fillStyle = '#9a9a9a'; ctx.fillRect(-1.2, -24.5, 2.4, 3);
    ctx.fillStyle = '#b5b5b5'; ctx.fillRect(2, -2, 3, 2);
    ctx.fillStyle = L.accent; ctx.fillRect(-2, -10, 4, 3);
    ctx.strokeStyle = L.silk; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(-2, -15); ctx.quadraticCurveTo(-7.5, 2, -3.5, 17); ctx.stroke();
  }

  function sabre(ctx, L) {
    ctx.fillStyle = '#eef3f8';
    ctx.beginPath();
    ctx.moveTo(-1.7, 11); ctx.lineTo(-1.3, -20); ctx.quadraticCurveTo(0, -27, 1.9, -22); ctx.lineTo(1.7, 11);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#a9b6c4'; ctx.lineWidth = 0.7;
    line(ctx, 0.3, 10, 0.3, -21);
    ctx.fillStyle = '#e0b43a'; ctx.fillRect(-6, 10.5, 12, 2.6);
    ctx.strokeStyle = '#e0b43a'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(-5.5, 12); ctx.quadraticCurveTo(-6, 21, 0, 23); ctx.stroke();
    ctx.fillStyle = '#222'; ctx.fillRect(-1.8, 13, 3.6, 9);
    ctx.fillStyle = '#e0b43a'; circle(ctx, 0, 23, 2.2);
    ctx.strokeStyle = L.silk; ctx.lineWidth = 1.4;
    line(ctx, 0, 23.5, 3, 30);
  }

  // type: flag | swing | rifle | sabre. Swing flags draw as a crossed pair.
  GT.drawEquip = function (ctx, type, L, x, y, angle, t) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    switch (type) {
      case 'flag': flag(ctx, L, t); break;
      case 'rifle': rifle(ctx, L); break;
      case 'sabre': sabre(ctx, L); break;
      case 'swing':
        ctx.save(); ctx.translate(-5, 0); ctx.rotate(-0.35); swingFlag(ctx, L, t); ctx.restore();
        ctx.save(); ctx.translate(5, 0); ctx.rotate(0.35); ctx.scale(-1, 1); swingFlag(ctx, L, t + 0.4); ctx.restore();
        break;
    }
    ctx.restore();
  };

  // Where the hands grip each piece (local y) and its resting tilt.
  const HELD = {
    flag: { grip: 16, angle: -0.1 },
    swing: { grip: 9, angle: 0.45 },
    rifle: { grip: 6, angle: 0.2 },
    sabre: { grip: 17, angle: 0.12 },
  };

  function drawSingleAt(ctx, draw, hand, grip, a) {
    ctx.save();
    ctx.translate(hand[0] + grip * Math.sin(a), hand[1] - grip * Math.cos(a));
    ctx.rotate(a);
    draw();
    ctx.restore();
  }

  // Draws held equipment in person-local coordinates (use as a drawPerson `after`).
  // tilt winds the equipment back while charging a toss.
  GT.drawHeld = function (ctx, type, L, t, tilt, pose) {
    const h = HELD[type];
    const hands = HANDS[pose] || HANDS.hold;
    if (type === 'swing') {
      drawSingleAt(ctx, () => swingFlag(ctx, L, t), hands[1], h.grip, h.angle + tilt);
      drawSingleAt(ctx, () => { ctx.scale(-1, 1); swingFlag(ctx, L, t + 0.4); }, hands[0], h.grip, -h.angle - tilt);
      return;
    }
    const a = h.angle + tilt;
    drawSingleAt(ctx, () => GT.drawEquip(ctx, type, L, 0, 0, 0, t), hands[1], h.grip, a);
  };
  GT.heldPose = type => (type === 'swing' ? 'hold2' : 'hold');

  // ---------------------------------------------------------------- field
  GT.drawField = function (ctx, v) {
    const Y = GT.YARD, W = GT.FIELD_W, H = GT.FIELD_H;
    ctx.fillStyle = '#26552f';
    ctx.fillRect(v.x0, v.y0, v.x1 - v.x0, v.y1 - v.y0);

    // running track around the field
    const tm = 5 * Y, tw = 3 * Y;
    ctx.fillStyle = '#9b4a35';
    ctx.fillRect(-tm - tw, -tm - tw, W + 2 * (tm + tw), H + 2 * (tm + tw));
    ctx.fillStyle = '#26552f';
    ctx.fillRect(-tm, -tm, W + 2 * tm, H + 2 * tm);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1.5;
    for (let k = 1; k <= 2; k++) ctx.strokeRect(-tm - k * Y, -tm - k * Y, W + 2 * (tm + k * Y), H + 2 * (tm + k * Y));

    // turf stripes, end zones in team blue
    for (let i = 0; i < 24; i++) {
      const x = i * 5 * Y;
      if (x + 5 * Y < v.x0 || x > v.x1) continue;
      const endzone = i < 2 || i >= 22;
      ctx.fillStyle = endzone ? (i % 2 ? '#2f6f9e' : '#2b6894') : (i % 2 ? '#3d8b45' : '#43964b');
      ctx.fillRect(x, 0, 5 * Y, H);
    }

    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 110px system-ui, sans-serif';
    ctx.save(); ctx.translate(5 * Y, H / 2); ctx.rotate(-Math.PI / 2); ctx.fillText('GUARD', 0, 0); ctx.restore();
    ctx.save(); ctx.translate(W - 5 * Y, H / 2); ctx.rotate(Math.PI / 2); ctx.fillText('TOSS', 0, 0); ctx.restore();

    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let yd = 15; yd <= 105; yd += 5) {
      ctx.moveTo(yd * Y, 0);
      ctx.lineTo(yd * Y, H);
    }
    ctx.stroke();
    ctx.lineWidth = 4;
    line(ctx, 10 * Y, 0, 10 * Y, H);
    line(ctx, 110 * Y, 0, 110 * Y, H);

    // hash marks and sideline ticks every yard
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    const h1 = H * 0.36, h2 = H * 0.64;
    for (let yd = 11; yd < 110; yd++) {
      if (yd % 5 === 0) continue;
      const x = yd * Y;
      if (x < v.x0 - 10 || x > v.x1 + 10) continue;
      ctx.moveTo(x, h1 - 6); ctx.lineTo(x, h1 + 6);
      ctx.moveTo(x, h2 - 6); ctx.lineTo(x, h2 + 6);
      ctx.moveTo(x, 2); ctx.lineTo(x, 10);
      ctx.moveTo(x, H - 10); ctx.lineTo(x, H - 2);
    }
    ctx.stroke();

    // yard numbers (top row upside down, like a real field)
    ctx.font = 'bold 46px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (let yd = 20; yd <= 100; yd += 10) {
      const x = yd * Y;
      if (x < v.x0 - 60 || x > v.x1 + 60) continue;
      const s = String(yd <= 60 ? yd - 10 : 110 - yd);
      ctx.fillText(s[0], x - 15, H - 9 * Y);
      ctx.fillText(s[1], x + 15, H - 9 * Y);
      ctx.save();
      ctx.translate(x, 9 * Y);
      ctx.rotate(Math.PI);
      ctx.fillText(s[0], -15, 0);
      ctx.fillText(s[1], 15, 0);
      ctx.restore();
    }

    // midfield logo
    ctx.fillStyle = 'rgba(232,185,49,0.9)';
    circle(ctx, W / 2, H / 2, 4 * Y);
    ctx.strokeStyle = '#1d2a6b'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(W / 2, H / 2, 4 * Y - 6, 0, TAU); ctx.stroke();
    ctx.fillStyle = '#1d2a6b';
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText('GT', W / 2, H / 2 + 3);

    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 5;
    ctx.strokeRect(0, 0, W, H);
  };
})(window.GT);
