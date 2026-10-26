// Procedural pep band music. A step sequencer plays a setlist of songs in
// different styles (march, funk, samba, rock, swing, ballad), synthesized live:
// brass lead + harmony, sousaphone bass, chords, marching bells and a drumline.
(function (GT) {
  const MAJOR = [0, 2, 4, 5, 7, 9, 11], MINOR = [0, 2, 3, 5, 7, 8, 10];

  // ------------------------------------------------------------ songbook
  // melody: one string per bar, one token per 8th note. Tokens are scale degrees
  // (1-7) with optional #/b, ' for octave up and , for octave down; '-' holds the
  // previous note and '.' is a rest. chords: one roman numeral per bar.
  // form: A = the 8-bar tune, D = a 4-bar drum break.
  const SONGS = {
    fight: {
      name: 'Fight Song', style: 'march', bpm: 138, key: 70, scale: MAJOR, form: 'A A D A',
      chords: 'I I IV I V7 V7 I I',
      melody: ["1 - 3 - 5 - 5 -", "6 - 5 - 3 - 1 -", "4 - 4 - 6 - 4 -", "3 - - - 5 - - -",
               "2 - 2 - 5, - 2 -", "4 - 3 - 2 - 7, -", "1 - 3 - 5 - 1' -", "1' - - - . . 5, -"],
    },
    funk: {
      name: 'Funk Parade', style: 'funk', bpm: 104, key: 64, scale: MINOR, form: 'A A D A',
      chords: 'i7 i7 IV7 IV7 i7 i7 bVII V7',
      melody: ["1 . 1 3 . 4 #4 5", ". 7 . 5 . 3 1 .", "4 . 4 #6 . 1' . #6", "5 . 4 . 3 . 1 .",
               "1 . 1 3 . 4 #4 5", ". 7 . 5 . 3 1 .", "7, . 2 . 4 . 7 .", "5 . 5 . #7 . 2' ."],
    },
    samba: {
      name: 'Samba de Banda', style: 'latin', bpm: 112, key: 67, scale: MAJOR, form: 'A A D A',
      chords: 'I vi ii V I vi V7 I',
      melody: ["5 . 3 . 5 6 . 5", ". 3 . 1 . 6, 1 .", "4 . 2 . 4 5 . 4", ". 2 . 7, . 5, 7, .",
               "5 . 3 . 5 1' . 7", "6 - - 5 . 3 . 1", "2 . 4 . 7, . 5, .", "1 - - - . . . ."],
    },
    thunder: {
      name: 'Thunder Rock', style: 'rock', bpm: 144, key: 62, scale: MINOR, form: 'A A D A',
      chords: 'i bVI bVII i i bVI V i',
      melody: ["1 - 1 - 5 - 3 -", "3 - 1 - 6, - 1 -", "2 - 4 - 7 - 4 -", "5 - - - 4 3 2 -",
               "1' - 7 - 5 - 3 -", "6 - 5 - 3 - 1 -", "2 - 4 - 5 - #7 -", "1 - - - 5, - 1 -"],
    },
    swing: {
      name: 'Bleacher Swing', style: 'swing', bpm: 152, key: 63, scale: MAJOR, form: 'A A D A',
      chords: 'I IV I V7 I IV V7 I',
      melody: ["5 - 3 5 - 3 1 -", "6 - 4 6 - 4 1' -", "5 - 3 1 . 3 5 -", "4 - 2 7, . 2 5 -",
               "5 - 3 5 - 3 1 -", "6 - 4 6 - 1' 6 -", "5 - 4 2 . 7, 2 -", "1 - - - . . . ."],
    },
    ballad: {
      name: 'Halftime Ballad', style: 'ballad', bpm: 76, key: 65, scale: MAJOR, form: 'A A',
      chords: 'I V vi IV I V IV I',
      melody: ["3 - - - 2 - 1 -", "2 - - - 7, - 5, -", "1 - - - 3 - 6 -", "6 - - - 5 - 4 -",
               "3 - - - 5 - 1' -", "7 - - - 5 - 2 -", "4 - - - 6 - 5 -", "3 - - - - - . ."],
    },
    warmup: {
      name: 'Warmups', style: 'chill', bpm: 84, key: 67, scale: MAJOR, form: 'A',
      chords: 'I iii IV V I vi IV V',
    },
  };
  const SHOW_SONGS = ['fight', 'funk', 'samba', 'thunder', 'swing', 'ballad'];

  // Drum patterns are 16 steps per bar: X accent, x normal, g ghost note.
  // bass: [step, chord tone, length]; chords: [step, length].
  const STYLES = {
    march: {
      drums: { kick: 'x.......x.......', snare: 'X.x.x.xxX.x.x.xx', tom: '....x.x.....x.x.' },
      fill: { snare: 'X.x.x.x.XxXxXXXX', kick: 'x.......x...x...' },
      brk: { kick: 'x..x..x.x..x..x.', snare: 'XgxgXgxxXgxgXxXx', tom: 'x.x.xx.x.x.xxx.x' },
      bass: [[0, '1', 3], [8, '5', 3]], bassVoice: 'tuba',
      chords: [[4, 2], [12, 2]], chordVoice: 'stab',
      lead: 'brass', harmony: true, bells: true, crash: true,
    },
    funk: {
      drums: { kick: 'x..x..x...x..x..', snare: '....X..g.g..X..g', hat: 'xgxgxgxgxgxgxgxg' },
      fill: { snare: '....X..g.gxxXXXX' },
      brk: { hat: 'xxxxxxxxxxxxxxxx', tom: '..........x.x.xx' },
      bass: [[0, '1', 2], [3, '1', 1], [6, '8', 1], [7, '1', 1], [10, '5', 2], [13, 'b7', 1], [14, '1', 2]], bassVoice: 'slap',
      chords: [[2, 1], [7, 1], [11, 1]], chordVoice: 'stab',
      lead: 'brass', crash: true,
    },
    latin: {
      drums: { kick: 'x..x....x..x....', hat: 'xgxxxgxxxgxxxgxx', cowbell: 'x..x..x...x.x...', tom: '......x.......x.', snare: '..g...g...g..g..' },
      fill: { tom: '........x.x.xxxx' },
      brk: { snare: 'x.xgx.xgx.xgxxxg', tom: 'x.....x.x.....x.' },
      bass: [[0, '1', 3], [3, '5', 1], [6, '5', 2], [8, '1', 3], [11, '5', 1], [14, '5', 2]], bassVoice: 'tuba',
      chords: [[0, 1], [3, 1], [6, 1], [10, 1], [12, 1]], chordVoice: 'stab',
      lead: 'brass', harmony: true, bells: true,
    },
    rock: {
      drums: { kick: 'x.....x.x.x.....', snare: '....X.......X...', hat: 'x.x.x.x.x.x.x.x.' },
      fill: { snare: '....X...x.xxXXXX', tom: '........xx..xx..' },
      brk: { kick: 'x.x.x.x.x.x.x.x.', snare: '....X.......X.XX', tom: 'xx..xx..xx..xx..' },
      bass: [[0, '1', 2], [2, '1', 2], [4, '1', 2], [6, '1', 2], [8, '1', 2], [10, '1', 2], [12, '1', 2], [14, '1', 2]], bassVoice: 'slap',
      chords: [[0, 6], [6, 10]], chordVoice: 'brass',
      lead: 'brass', harmony: true, crash: true,
    },
    swing: {
      swing: 0.33,
      drums: { kick: 'x.......x.......', snare: '......g.....x...', ride: 'x...x.x.x...x.x.' },
      fill: { snare: '..g...g.x.x.XXXX' },
      brk: { snare: 'x.g.x.g.X.g.x.gx', tom: '......x.......x.' },
      bass: [[0, '1', 4], [4, '3', 4], [8, '5', 4], [12, '6', 4]], bassVoice: 'tuba',
      chords: [[0, 3], [6, 2]], chordVoice: 'stab',
      lead: 'brass', harmony: true,
    },
    ballad: {
      drums: { kick: 'x.........x.....', snare: '........g.......', hat: 'g.g.g.g.g.g.g.g.' },
      bass: [[0, '1', 8], [8, '5', 8]], bassVoice: 'tuba',
      chords: [[0, 16]], chordVoice: 'pad',
      lead: 'reed', arp: true,
    },
    chill: {
      drums: {},
      bass: [[0, '1', 16]], bassVoice: 'tuba',
      chords: [[0, 16]], chordVoice: 'pad',
      arp: true,
    },
  };

  const VEL = { X: 1, x: 0.7, g: 0.3 };
  const ROMAN = { i: 0, ii: 2, iii: 4, iv: 5, v: 7, vi: 9, vii: 11 };

  function parseChord(sym) {
    const m = /^(b?)([ivIV]+)(7?)$/.exec(sym);
    const root = ROMAN[m[2].toLowerCase()] - (m[1] ? 1 : 0);
    const major = m[2] !== m[2].toLowerCase();
    const tones = [0, major ? 4 : 3, 7];
    if (m[3]) tones.push(10);
    return { root: root > 6 ? root - 12 : root, third: tones[1], tones };
  }

  function parseNote(tok, song) {
    const m = /^([#b]?)([1-7])([',]*)$/.exec(tok);
    const deg = +m[2] - 1;
    let oct = 0;
    for (const c of m[3]) oct += c === "'" ? 1 : -1;
    const acc = m[1] === '#' ? 1 : m[1] === 'b' ? -1 : 0;
    const midi = song.key + song.scale[deg] + acc + 12 * oct;
    // a diatonic third below, for the harmony part
    const hd = deg - 2;
    const harm = song.key + song.scale[(hd + 7) % 7] + 12 * (oct + (hd < 0 ? -1 : 0));
    return { midi, harm };
  }

  function parseBar(str, song) {
    const notes = [];
    str.split(/\s+/).forEach((tok, i) => {
      if (tok === '-') { if (notes.length) notes[notes.length - 1].len++; }
      else if (tok !== '.') notes.push(Object.assign({ pos: i, len: 1 }, parseNote(tok, song)));
    });
    return notes;
  }

  function build(song) {
    const st = STYLES[song.style];
    const chords = song.chords.split(' ').map(parseChord);
    const melody = song.melody ? song.melody.map(b => parseBar(b, song)) : null;
    const bars = [];
    let tunes = 0;
    for (const sec of song.form.split(' ')) {
      if (sec === 'A') {
        for (let i = 0; i < 8; i++) {
          bars.push({ chord: chords[i], mel: melody && melody[i], bells: st.bells && tunes > 0, fill: i === 7, crash: i === 0 && st.crash });
        }
        tunes++;
      } else {
        for (let i = 0; i < 4; i++) bars.push({ chord: chords[i], brk: true, fill: i === 3, noChords: true });
      }
    }
    return bars;
  }

  // ------------------------------------------------------------ synth voices
  let ac, out;
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

  function osc(type, f, t, end, dest) {
    const o = ac.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    o.connect(dest);
    o.start(t);
    o.stop(end);
    return o;
  }
  function vca(t, attack, peak, hold, release) {
    const g = ac.createGain();
    const h = Math.max(attack, hold);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.setValueAtTime(peak, t + h);
    g.gain.exponentialRampToValueAtTime(0.0001, t + h + release);
    g.connect(out);
    return g;
  }
  function filter(type, freq, q, dest) {
    const f = ac.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    f.connect(dest);
    return f;
  }
  function noise(t, dur, vol, type, freq) {
    const s = ac.createBufferSource();
    s.buffer = GT.audio.noiseBuffer();
    const g = vca(t, 0.002, vol, 0.002, dur);
    s.connect(filter(type, freq, 0.8, g));
    s.start(t, Math.random() * 1.2);
    s.stop(t + dur + 0.05);
  }

  const VOICE = {
    brass(m, t, dur, vol) {
      const f = mtof(m), end = t + dur + 0.2;
      const g = vca(t, 0.025, vol, dur, 0.12);
      const lp = filter('lowpass', f * 1.2, 2, g);
      lp.frequency.setValueAtTime(f * 1.2, t);
      lp.frequency.exponentialRampToValueAtTime(Math.min(f * 7, 9000), t + 0.05);
      lp.frequency.exponentialRampToValueAtTime(Math.min(f * 3.5, 6000), t + 0.3);
      osc('sawtooth', f, t, end, lp);
      osc('sawtooth', f * 1.005, t, end, lp);
    },
    stab(m, t, dur, vol) { VOICE.brass(m, t, Math.min(dur, 0.09), vol); },
    reed(m, t, dur, vol) {
      const f = mtof(m), end = t + dur + 0.3;
      const g = vca(t, 0.06, vol, dur, 0.22);
      const o = osc('triangle', f, t, end, g);
      const g2 = ac.createGain();
      g2.gain.value = 0.25;
      g2.connect(g);
      osc('sine', f * 2, t, end, g2);
      const depth = ac.createGain();
      depth.gain.setValueAtTime(0, t);
      depth.gain.linearRampToValueAtTime(f * 0.008, t + 0.4);
      depth.connect(o.frequency);
      osc('sine', 5, t, end, depth);
    },
    bell(m, t, dur, vol) {
      const f = mtof(m);
      osc('sine', f, t, t + 0.9, vca(t, 0.003, vol, 0.003, 0.8));
      osc('sine', f * 2.76, t, t + 0.4, vca(t, 0.003, vol * 0.35, 0.003, 0.3));
    },
    pad(m, t, dur, vol) {
      const f = mtof(m), end = t + dur + 0.5;
      const g = vca(t, 0.25, vol, dur, 0.4);
      osc('triangle', f, t, end, g);
      osc('triangle', f * 1.003, t, end, g);
    },
    tuba(m, t, dur, vol) {
      const f = mtof(m), end = t + dur + 0.15;
      const g = vca(t, 0.02, vol, dur * 0.85, 0.1);
      osc('sawtooth', f, t, end, filter('lowpass', f * 3, 1, g));
      osc('sine', f, t, end, g);
    },
    slap(m, t, dur, vol) {
      const f = mtof(m), end = t + dur + 0.15;
      const g = vca(t, 0.005, vol, dur * 0.7, 0.08);
      const lp = filter('lowpass', 2000, 4, g);
      lp.frequency.setValueAtTime(2200, t);
      lp.frequency.exponentialRampToValueAtTime(300, t + 0.15);
      osc('square', f, t, end, lp);
    },
  };

  const QUADS = [330, 262, 208, 165];
  let quad = 0;
  const DRUM = {
    kick(t, v) {
      const g = vca(t, 0.002, 0.55 * v, 0.002, 0.25);
      const o = osc('sine', 120, t, t + 0.3, g);
      o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    },
    snare(t, v) {
      noise(t, 0.13, 0.26 * v, 'highpass', 1300);
      osc('triangle', 190, t, t + 0.1, vca(t, 0.002, 0.15 * v, 0.002, 0.07));
    },
    tom(t, v) {
      const f = QUADS[quad++ % 4];
      const o = osc('sine', f, t, t + 0.3, vca(t, 0.002, 0.32 * v, 0.002, 0.22));
      o.frequency.exponentialRampToValueAtTime(f * 0.7, t + 0.2);
    },
    hat(t, v) { noise(t, 0.04, 0.09 * v, 'highpass', 7000); },
    ride(t, v) { noise(t, 0.3, 0.07 * v, 'highpass', 5000); },
    crash(t, v) { noise(t, 1.4, 0.16 * v, 'highpass', 3500); },
    cowbell(t, v) {
      const g = vca(t, 0.002, 0.08 * v, 0.002, 0.14);
      const bp = filter('bandpass', 800, 2, g);
      osc('square', 560, t, t + 0.2, bp);
      osc('square', 845, t, t + 0.2, bp);
    },
  };
  const KIT = ['kick', 'snare', 'tom', 'hat', 'ride', 'cowbell'];

  // ------------------------------------------------------------ sequencer
  const M = {
    song: null, id: null, style: null, bars: [], step: 0, next: 0, stepDur: 0.1,
    timer: 0, playing: false, setlist: [], idx: 0, beats: 0, anchors: [],
  };

  function pattern(bar, inst) {
    const st = M.style;
    if (bar.fill && st.fill && st.fill[inst]) return st.fill[inst];
    if (bar.brk && st.brk && st.brk[inst]) return st.brk[inst];
    return st.drums[inst];
  }

  function chordNote(chord, tone, base) {
    return base + chord.root + tone;
  }

  function playStep(bar, s, t) {
    const st = M.style, sd = M.stepDur;
    const tt = t + (st.swing && s % 4 === 2 ? st.swing * 2 * sd : 0);

    for (const inst of KIT) {
      const p = pattern(bar, inst);
      const c = p && p[s];
      if (c && c !== '.') DRUM[inst](tt, VEL[c]);
    }
    if (s === 0 && bar.crash) DRUM.crash(t, 1);

    const BASS = { 1: 0, 3: bar.chord.third, 5: 7, 6: 9, 8: 12, b7: 10 };
    for (const [pos, tone, len] of st.bass) {
      if (pos === s) VOICE[st.bassVoice](chordNote(bar.chord, BASS[tone], M.song.key - 24), tt, len * sd * 0.9, 0.2);
    }
    if (!bar.noChords) {
      for (const [pos, len] of st.chords) {
        if (pos !== s) continue;
        const vol = st.chordVoice === 'pad' ? 0.035 : 0.045;
        for (const tone of bar.chord.tones) VOICE[st.chordVoice](chordNote(bar.chord, tone, M.song.key - 12), tt, len * sd, vol);
      }
    }
    if (bar.mel && s % 2 === 0) {
      for (const n of bar.mel) {
        if (n.pos * 2 !== s) continue;
        const dur = n.len * 2 * sd * 0.92;
        VOICE[st.lead](n.midi, tt, dur, 0.12);
        if (st.harmony) VOICE[st.lead](n.harm, tt, dur, 0.07);
        if (bar.bells) VOICE.bell(n.midi + 12, tt, dur, 0.06);
      }
    }
    if (st.arp && s % 2 === 0) {
      const seq = [0, 7, 12, bar.chord.third + 12, 12, 7, bar.chord.third, 7];
      VOICE.bell(chordNote(bar.chord, seq[s / 2], M.song.key), tt, sd, 0.03);
    }
    if (s % 4 === 0) {
      M.anchors.push({ t, beat: M.beats++ });
      if (M.anchors.length > 8) M.anchors.shift();
    }
  }

  function load(id) {
    M.id = id;
    M.song = SONGS[id];
    M.style = STYLES[M.song.style];
    M.bars = build(M.song);
    M.step = 0;
    M.stepDur = 60 / M.song.bpm / 4;
    const delay = Math.max(0, (M.next - ac.currentTime) * 1000);
    const name = M.song.name;
    setTimeout(() => { if (M.id === id && GT.music.onSong) GT.music.onSong(name, id); }, delay);
  }

  function tick() {
    if (!M.playing) return;
    while (M.next < ac.currentTime + 0.12) {
      const bar = Math.floor(M.step / 16);
      if (bar >= M.bars.length) {
        M.idx = (M.idx + 1) % M.setlist.length;
        load(M.setlist[M.idx]);
        continue;
      }
      playStep(M.bars[bar], M.step % 16, M.next);
      M.next += M.stepDur;
      M.step++;
    }
  }

  function run() {
    M.playing = true;
    clearInterval(M.timer);
    M.timer = setInterval(tick, 25);
    tick();
  }

  function shuffle(list) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  GT.music = {
    onSong: null,
    get current() { return M.playing ? M.id : null; },
    play(setlist) {
      ac = GT.audio.ctx();
      out = GT.audio.musicOut();
      if (!ac) return;
      M.setlist = setlist;
      M.idx = 0;
      M.anchors = [];
      M.next = ac.currentTime + 0.08;
      load(setlist[0]);
      run();
    },
    playShow() { GT.music.play(shuffle(SHOW_SONGS)); },
    playMenu() { if (GT.music.current !== 'warmup') GT.music.play(['warmup']); },
    stop() {
      M.playing = false;
      M.id = null;
      M.anchors = [];
      clearInterval(M.timer);
    },
    pause() {
      M.playing = false;
      M.anchors = [];
      clearInterval(M.timer);
    },
    resume() {
      if (!M.song || M.playing || !ac) return;
      M.next = ac.currentTime + 0.05;
      run();
    },
    // Beats elapsed in the current music (fractional), for marching in step.
    beat() {
      if (!M.playing || !ac || !M.anchors.length) return null;
      const now = ac.currentTime;
      let a = null;
      for (const x of M.anchors) if (x.t <= now) a = x;
      return a ? a.beat + (now - a.t) / (4 * M.stepDur) : null;
    },
  };
})(window.GT);
