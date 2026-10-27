// Shared constants, customization options, equipment stats and storage helpers.
window.GT = window.GT || {};

(function (GT) {
  GT.YARD = 24; // world pixels per yard
  GT.FIELD_W = 120 * GT.YARD; // goal line to goal line plus end zones
  GT.FIELD_H = Math.round(53.33 * GT.YARD);
  GT.CATCH_H = 34; // height (world px) at which equipment leaves and returns to the hands

  GT.OPTIONS = {
    skin: ['#ffe0cc', '#f6d0b1', '#eab68b', '#d79b6c', '#b97a4a', '#9a5f38', '#7a4526', '#583019', '#3d2112'],
    hair: ['#141414', '#3b2314', '#6b4024', '#9c6a3a', '#d9b46a', '#f1dfa4', '#a33a17', '#c9c9c9', '#ff6fae', '#4f7cff', '#8e4fd8', '#22c08f'],
    eyes: ['#4a2c14', '#7a5526', '#8a7a3a', '#3f8f4f', '#3c7fd0', '#6d8fa8', '#7d8a96', '#1d1d1d'],
    cloth: ['#d7263d', '#f46036', '#ffc914', '#2b9348', '#1b998b', '#2e86ab', '#3d5a80', '#6a4c93', '#e85d9e', '#111111', '#f5f5f5', '#c0c0c0'],
    shoes: ['#1a1a1a', '#f5f5f5', '#6b4024', '#c0c0c0', '#d7263d', '#ffc914'],
    hairStyle: [
      { id: 'short', name: 'Short' },
      { id: 'long', name: 'Long' },
      { id: 'ponytail', name: 'Ponytail' },
      { id: 'bun', name: 'Bun' },
      { id: 'curly', name: 'Curly' },
      { id: 'buzz', name: 'Buzz' },
    ],
    sleeves: [
      { id: 'long', name: 'Long' },
      { id: 'short', name: 'Short' },
      { id: 'none', name: 'Sleeveless' },
    ],
  };

  // spin: revolutions per second in the air. window: catch timing window in seconds.
  // reach: how far (world px) the landing spot can be from your hands.
  GT.EQUIPMENT = {
    flag: { name: 'Flag', desc: '6-foot pole and silk. Slow spins, forgiving catches.', spin: 1.25, window: 0.2, reach: 40, points: 100, difficulty: 0.3 },
    swing: { name: 'Swing Flags', desc: 'A pair of short flags. Quick and flashy.', spin: 1.6, window: 0.17, reach: 36, points: 125, difficulty: 0.5 },
    rifle: { name: 'Rifle', desc: 'Wooden drill rifle. Fast spins, tighter timing.', spin: 2.0, window: 0.14, reach: 34, points: 150, difficulty: 0.75 },
    sabre: { name: 'Sabre', desc: 'Steel blade. Tiny window, huge points.', spin: 2.5, window: 0.11, reach: 30, points: 180, difficulty: 1 },
  };

  GT.DEFAULT_LOOK = {
    skin: '#d79b6c',
    hair: '#3b2314',
    hairStyle: 'ponytail',
    eyes: '#4a2c14',
    top: '#6a4c93',
    sleeves: 'long',
    bottom: '#111111',
    accent: '#ffc914',
    shoes: '#1a1a1a',
    silk: '#2e86ab',
    equipment: 'flag',
  };

  GT.SPIN_NAMES = ['Pop', 'Single', 'Double', 'Triple', 'Quad', 'Quint'];
  GT.spinName = function (n) {
    return GT.SPIN_NAMES[n] || n + 'x';
  };

  GT.store = {
    get(key, fallback) {
      try {
        const v = localStorage.getItem('guardtoss.' + key);
        return v == null ? fallback : JSON.parse(v);
      } catch (e) {
        return fallback;
      }
    },
    set(key, value) {
      try {
        localStorage.setItem('guardtoss.' + key, JSON.stringify(value));
      } catch (e) { /* storage unavailable */ }
    },
  };
})(window.GT);
