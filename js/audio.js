// WebAudio context, sound effects and the shared output buses. No audio files.
(function (GT) {
  let ac = null, master = null, musicBus = null, noiseBuf = null;
  let muted = GT.store.get('muted', false);
  let musicOn = GT.store.get('music', true);
  const VOLUME = 0.5, MUSIC_VOLUME = 0.8;

  function unlock() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ac = new AC();
      master = ac.createGain();
      master.gain.value = muted ? 0 : VOLUME;
      master.connect(ac.destination);
      musicBus = ac.createGain();
      musicBus.gain.value = musicOn ? MUSIC_VOLUME : 0;
      musicBus.connect(master);
    }
    if (ac.state === 'suspended') ac.resume();
  }

  function tone(freq, dur, opts = {}) {
    const { type = 'sine', vol = 0.3, to = null, delay = 0 } = opts;
    const t = ac.currentTime + delay;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  function noiseBuffer() {
    if (!noiseBuf) {
      noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    return noiseBuf;
  }

  function noise(dur, opts = {}) {
    const { vol = 0.3, freq = 1000, type = 'bandpass', delay = 0 } = opts;
    const t = ac.currentTime + delay;
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuffer();
    f.type = type; f.frequency.value = freq;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(master);
    s.start(t); s.stop(t + dur + 0.02);
  }

  const SFX = {
    toss() { tone(260, 0.25, { type: 'triangle', vol: 0.22, to: 720 }); noise(0.15, { vol: 0.1, freq: 2500 }); },
    catch() { tone(660, 0.12, { type: 'square', vol: 0.1 }); tone(990, 0.18, { type: 'square', vol: 0.1, delay: 0.07 }); },
    perfect() { [660, 880, 1320].forEach((f, i) => tone(f, 0.22, { type: 'triangle', vol: 0.22, delay: i * 0.06 })); },
    drop() { tone(320, 0.4, { type: 'sawtooth', vol: 0.12, to: 90 }); noise(0.2, { vol: 0.25, freq: 400, type: 'lowpass' }); },
    bump() { noise(0.18, { vol: 0.4, freq: 300, type: 'lowpass' }); tone(150, 0.15, { vol: 0.3, to: 70 }); },
    clonk() {
      tone(1100, 0.08, { type: 'square', vol: 0.14, to: 700 });
      noise(0.12, { vol: 0.35, freq: 900 });
      tone(420, 0.45, { type: 'triangle', vol: 0.18, to: 160, delay: 0.1 });
    },
    whiff() { tone(500, 0.1, { vol: 0.12, to: 300 }); },
    pickup() { tone(520, 0.08, { type: 'triangle', vol: 0.15 }); tone(780, 0.1, { type: 'triangle', vol: 0.15, delay: 0.06 }); },
    end() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.35, { type: 'triangle', vol: 0.2, delay: i * 0.12 })); },
  };

  GT.audio = {
    unlock,
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      GT.store.set('muted', muted);
      if (master) master.gain.value = muted ? 0 : VOLUME;
      return muted;
    },
    get musicOn() { return musicOn; },
    toggleMusic() {
      musicOn = !musicOn;
      GT.store.set('music', musicOn);
      if (musicBus) musicBus.gain.setTargetAtTime(musicOn ? MUSIC_VOLUME : 0, ac.currentTime, 0.05);
      return musicOn;
    },
    sfx(name) {
      if (ac && !muted && SFX[name]) SFX[name]();
    },
    // for the music engine
    ctx: () => ac,
    musicOut: () => musicBus,
    noiseBuffer,
  };
})(window.GT);
