/*
 * CHAIN BLAST — Procedural Web Audio engine (v0.5)
 * Zero asset weight: every sound is synthesised with oscillators/noise.
 * No external files, works fully offline.
 * v0.5: comboBurst (rising 팡!→팅!→샤라랑! chords), tickUrgent (low-MOVES
 * heartbeat tick), chestOpen jingle, jackpot fanfare, streakDrop whoosh-thud.
 */
(function (root) {
  'use strict';

  var ctx = null;
  var master = null;
  var muted = false;
  var STORAGE_KEY = 'chain-blast:muted';

  function readMuted() {
    try { muted = root.localStorage && root.localStorage.getItem(STORAGE_KEY) === '1'; }
    catch (e) { muted = false; }
  }
  readMuted();

  function unlock() {
    if (ctx) {
      if (ctx.state === 'suspended' && ctx.resume) ctx.resume();
      return;
    }
    var AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return;
    try {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.9;
      master.connect(ctx.destination);
    } catch (e) { ctx = null; }
  }

  function now() { return ctx ? ctx.currentTime : 0; }

  function clampFreq(f) {
    // Keep oscillators inside the audible band and below Nyquist (avoids browser warnings).
    return Math.max(20, Math.min(12000, f));
  }

  function tone(opts) {
    if (!ctx || muted) return;
    var t0 = now() + (opts.delay || 0);
    var osc = ctx.createOscillator();
    var g = ctx.createGain();
    osc.type = opts.type || 'sine';
    osc.frequency.setValueAtTime(clampFreq(opts.freq), t0);
    if (opts.toFreq) osc.frequency.exponentialRampToValueAtTime(clampFreq(opts.toFreq), t0 + opts.dur);
    var peak = opts.gain == null ? 0.12 : opts.gain;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + (opts.attack || 0.008));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + opts.dur);
    var node = osc;
    if (opts.lowpass) {
      var f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(opts.lowpass, t0);
      node.connect(f);
      node = f;
    }
    node.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + opts.dur + 0.03);
  }

  function noise(opts) {
    if (!ctx || muted) return;
    var dur = opts.dur || 0.15;
    var t0 = now() + (opts.delay || 0);
    var len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = ctx.createBufferSource();
    src.buffer = buf;
    var f = ctx.createBiquadFilter();
    f.type = opts.filterType || 'lowpass';
    f.frequency.value = opts.freq || 1200;
    var g = ctx.createGain();
    g.gain.value = opts.gain == null ? 0.12 : opts.gain;
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t0);
  }

  // Semi-tone helper: 440 * 2^(n/12)
  function note(n) { return 440 * Math.pow(2, n / 12); }

  var Audio = {
    unlock: unlock,
    isMuted: function () { return muted; },
    setMuted: function (m) {
      muted = !!m;
      try { if (root.localStorage) root.localStorage.setItem(STORAGE_KEY, muted ? '1' : '0'); } catch (e) {}
      if (master && ctx) master.gain.setTargetAtTime(muted ? 0 : 0.9, now(), 0.02);
    },
    toggleMute: function () { Audio.setMuted(!muted); return muted; },

    ui: function () {
      unlock();
      tone({ freq: 660, toFreq: 880, dur: 0.07, type: 'triangle', gain: 0.08 });
    },

    // Block placed: short wood/synth tick
    tick: function () {
      unlock();
      tone({ freq: 520, toFreq: 240, dur: 0.055, type: 'triangle', gain: 0.14 });
      noise({ dur: 0.03, freq: 2200, gain: 0.05, filterType: 'bandpass' });
    },

    // Line clear: bright pluck, pitch rises a semitone with the combo step
    pop: function (comboStep) {
      unlock();
      var step = Math.max(0, Math.min(12, (comboStep || 1) - 1));
      var base = 60 + step; // C4 + semitone per combo
      tone({ freq: note(base), dur: 0.16, type: 'triangle', gain: 0.16 });
      tone({ freq: note(base + 7), dur: 0.18, type: 'sine', gain: 0.12, delay: 0.03 });
      tone({ freq: note(base + 12), dur: 0.22, type: 'sine', gain: 0.09, delay: 0.06 });
    },

    // ENERGY CHAIN domino wave: ascending arpeggio note per depth
    chain: function (depth) {
      unlock();
      var d = Math.max(1, Math.min(8, depth || 1));
      var base = 55 + (d - 1) * 2; // climbing ladder (whole tone per wave)
      tone({ freq: note(base), dur: 0.12, type: 'square', gain: 0.07, lowpass: 3200 });
      tone({ freq: note(base + 7), dur: 0.16, type: 'triangle', gain: 0.13, delay: 0.02 });
      tone({ freq: note(base + 12), dur: 0.2, type: 'sine', gain: 0.1, delay: 0.05 });
    },

    // FEVER activation: synth brass swell
    fever: function () {
      unlock();
      var t0 = now();
      var chord = [48, 55, 60, 64, 67];
      for (var i = 0; i < chord.length; i++) {
        tone({ freq: note(chord[i]), dur: 0.75, type: 'sawtooth', gain: 0.075, attack: 0.12, lowpass: 1600 + i * 500, delay: i * 0.02 });
      }
      tone({ freq: note(72), dur: 0.5, type: 'triangle', gain: 0.1, attack: 0.05, delay: 0.25 });
      noise({ dur: 0.5, freq: 6000, gain: 0.05, filterType: 'highpass', delay: 0.05 });
      void t0;
    },

    // MEGA BOMB: sub-bass boom + noise burst
    bomb: function () {
      unlock();
      tone({ freq: 120, toFreq: 32, dur: 0.42, type: 'sine', gain: 0.4 });
      tone({ freq: 70, toFreq: 28, dur: 0.5, type: 'triangle', gain: 0.2 });
      noise({ dur: 0.32, freq: 900, gain: 0.22 });
    },

    revive: function () {
      unlock();
      var seq = [60, 64, 67, 72, 76];
      for (var i = 0; i < seq.length; i++) {
        tone({ freq: note(seq[i]), dur: 0.16, type: 'triangle', gain: 0.13, delay: i * 0.06 });
      }
    },

    // v0.2 — tutorial clear: "AWESOME! CHAIN!" sparkle jingle
    awesome: function () {
      unlock();
      var seq = [67, 72, 76, 79, 84, 88];
      for (var i = 0; i < seq.length; i++) {
        tone({ freq: note(seq[i]), dur: 0.2, type: 'triangle', gain: 0.14, delay: i * 0.055 });
      }
      tone({ freq: note(91), dur: 0.55, type: 'sine', gain: 0.1, delay: 0.34 });
      noise({ dur: 0.28, freq: 6000, gain: 0.05, filterType: 'highpass', delay: 0.02 });
    },

    // v0.2 — STAGE goal cleared: rising fanfare + shimmer
    stageClear: function () {
      unlock();
      var seq = [60, 64, 67, 72, 76, 79];
      for (var i = 0; i < seq.length; i++) {
        tone({ freq: note(seq[i]), dur: 0.2, type: 'triangle', gain: 0.13, delay: i * 0.055 });
        tone({ freq: note(seq[i] + 12), dur: 0.18, type: 'sine', gain: 0.06, delay: i * 0.055 + 0.01 });
      }
      tone({ freq: note(84), dur: 0.5, type: 'sine', gain: 0.11, delay: 0.36 });
      noise({ dur: 0.34, freq: 5200, gain: 0.055, filterType: 'highpass', delay: 0.03 });
    },

    // v0.3 — coin clink: bright metallic double ping (jingling coin)
    coin: function () {
      unlock();
      tone({ freq: note(88), dur: 0.07, type: 'triangle', gain: 0.085 });
      tone({ freq: note(95), dur: 0.13, type: 'sine', gain: 0.08, delay: 0.035 });
      tone({ freq: note(100), dur: 0.1, type: 'sine', gain: 0.045, delay: 0.06 });
      noise({ dur: 0.06, freq: 7200, gain: 0.032, filterType: 'highpass' });
    },

    // v0.3 — coin cascade (stage clear / big payout)
    coinBig: function () {
      unlock();
      var seq = [84, 88, 91, 96, 100];
      for (var i = 0; i < seq.length; i++) {
        tone({ freq: note(seq[i]), dur: 0.14, type: 'triangle', gain: 0.085, delay: i * 0.045 });
        tone({ freq: note(seq[i] + 7), dur: 0.12, type: 'sine', gain: 0.05, delay: i * 0.045 + 0.012 });
      }
    },

    // v0.3 — achievement unlocked jingle + sparkle
    achievement: function () {
      unlock();
      var seq = [72, 76, 79, 84];
      for (var i = 0; i < seq.length; i++) {
        tone({ freq: note(seq[i]), dur: 0.2, type: 'triangle', gain: 0.12, delay: i * 0.06 });
      }
      tone({ freq: note(91), dur: 0.42, type: 'sine', gain: 0.09, delay: 0.24 });
      noise({ dur: 0.22, freq: 6500, gain: 0.04, filterType: 'highpass', delay: 0.02 });
    },

    // v0.3 — skin purchase / equip confirm
    buy: function () {
      unlock();
      tone({ freq: note(76), dur: 0.12, type: 'triangle', gain: 0.11 });
      tone({ freq: note(83), dur: 0.16, type: 'triangle', gain: 0.1, delay: 0.07 });
      tone({ freq: note(88), dur: 0.24, type: 'sine', gain: 0.09, delay: 0.14 });
    },

    gameOver: function () {
      unlock();
      var seq = [67, 63, 60, 55];
      for (var i = 0; i < seq.length; i++) {
        tone({ freq: note(seq[i]), dur: 0.3, type: 'triangle', gain: 0.12, delay: i * 0.14 });
      }
    },

    // v0.4 — hammer booster smash: woody thud + glassy tick
    hammer: function () {
      unlock();
      tone({ freq: 180, toFreq: 60, dur: 0.16, type: 'square', gain: 0.16, lowpass: 1100 });
      noise({ dur: 0.12, freq: 1800, gain: 0.14 });
      tone({ freq: note(79), dur: 0.12, type: 'triangle', gain: 0.08, delay: 0.04 });
    },

    // v0.4 — ice hit: crystal crack / glass shatter
    iceCrack: function () {
      unlock();
      noise({ dur: 0.09, freq: 5200, gain: 0.1, filterType: 'highpass' });
      tone({ freq: note(96), dur: 0.08, type: 'triangle', gain: 0.07 });
      tone({ freq: note(101), dur: 0.12, type: 'sine', gain: 0.05, delay: 0.03 });
    },

    // v0.4 — shuffle: quick card riffle sweep
    shuffle: function () {
      unlock();
      for (var i = 0; i < 4; i++) {
        noise({ dur: 0.05, freq: 2400 + i * 600, gain: 0.05, filterType: 'bandpass', delay: i * 0.045 });
        tone({ freq: note(72 + i * 2), dur: 0.07, type: 'triangle', gain: 0.06, delay: i * 0.045 });
      }
    },

    // v0.4 — expanding grid: ratchet click + rising whoosh
    expand: function () {
      unlock();
      tone({ freq: note(48), toFreq: note(72), dur: 0.5, type: 'sawtooth', gain: 0.09, attack: 0.04, lowpass: 1400 });
      tone({ freq: note(72), toFreq: note(84), dur: 0.42, type: 'triangle', gain: 0.1, attack: 0.03, delay: 0.06 });
      tone({ freq: note(96), dur: 0.3, type: 'sine', gain: 0.07, delay: 0.3 });
      noise({ dur: 0.4, freq: 4200, gain: 0.05, filterType: 'highpass', delay: 0.04 });
      noise({ dur: 0.05, freq: 900, gain: 0.14, delay: 0.0 });
    },

    // v0.4 — chapter clear: big fanfare
    chapterClear: function () {
      unlock();
      var seq = [60, 64, 67, 72, 76, 79, 84];
      for (var i = 0; i < seq.length; i++) {
        tone({ freq: note(seq[i]), dur: 0.26, type: 'triangle', gain: 0.14, delay: i * 0.07 });
        tone({ freq: note(seq[i] + 7), dur: 0.2, type: 'sine', gain: 0.06, delay: i * 0.07 + 0.01 });
      }
      tone({ freq: note(88), dur: 0.8, type: 'sine', gain: 0.11, delay: 0.5 });
      tone({ freq: note(91), dur: 0.8, type: 'sine', gain: 0.08, delay: 0.56 });
      noise({ dur: 0.5, freq: 6000, gain: 0.06, filterType: 'highpass', delay: 0.05 });
    },

    // v0.4 — chapter fail (out of moves)
    fail: function () {
      unlock();
      var seq = [64, 60, 57, 52];
      for (var i = 0; i < seq.length; i++) {
        tone({ freq: note(seq[i]), dur: 0.24, type: 'triangle', gain: 0.11, delay: i * 0.12 });
      }
      tone({ freq: note(40), dur: 0.36, type: 'sine', gain: 0.08, delay: 0.36 });
    },

    // v0.4 — star ding on the chapter clear screen
    star: function (i) {
      unlock();
      var base = 84 + (i || 0) * 4;
      tone({ freq: note(base), dur: 0.2, type: 'triangle', gain: 0.12 });
      tone({ freq: note(base + 7), dur: 0.24, type: 'sine', gain: 0.08, delay: 0.03 });
    },

    // v0.5 — combo burst: 팡! → 팅! → 샤라랑! The scale climbs with the combo
    // step and adds an octave ting (2+) and a sparkling arpeggio (3+).
    comboBurst: function (comboStep) {
      unlock();
      var step = Math.max(1, Math.min(8, Math.floor(Number(comboStep) || 1)));
      var base = 60 + (step - 1) * 2; // whole tone up per combo step
      // 팡! — bright pluck + major triad
      tone({ freq: note(base), dur: 0.16, type: 'triangle', gain: 0.17 });
      tone({ freq: note(base + 4), dur: 0.15, type: 'triangle', gain: 0.10, delay: 0.018 });
      tone({ freq: note(base + 7), dur: 0.2, type: 'sine', gain: 0.12, delay: 0.035 });
      if (step >= 2) {
        // 팅! — octave ting + fifth shimmer
        tone({ freq: note(base + 12), dur: 0.22, type: 'triangle', gain: 0.13, delay: 0.07 });
        tone({ freq: note(base + 19), dur: 0.26, type: 'sine', gain: 0.09, delay: 0.1 });
      }
      if (step >= 3) {
        // 샤라랑! — sparkling rising arpeggio + air sparkle
        var arp = [base + 12, base + 16, base + 19, base + 24, base + 28];
        for (var i = 0; i < arp.length; i++) {
          tone({ freq: note(arp[i]), dur: 0.2, type: 'sine', gain: 0.1, delay: 0.13 + i * 0.045 });
        }
        noise({ dur: 0.3, freq: 6800, gain: 0.05, filterType: 'highpass', delay: 0.12 });
      }
    },

    // v0.5 — MOVES <= 4 tension: soft double-beat heartbeat tick
    tickUrgent: function () {
      unlock();
      tone({ freq: 96, toFreq: 54, dur: 0.16, type: 'sine', gain: 0.26 });
      tone({ freq: 84, toFreq: 46, dur: 0.2, type: 'triangle', gain: 0.14, delay: 0.16 });
      tone({ freq: note(74), dur: 0.09, type: 'square', gain: 0.04, lowpass: 1800, delay: 0.015 });
      noise({ dur: 0.04, freq: 2600, gain: 0.05, filterType: 'bandpass' });
    },

    // v0.5 — treasure chest lid opens: creak sweep + rising jingle
    chestOpen: function () {
      unlock();
      tone({ freq: note(60), toFreq: note(76), dur: 0.22, type: 'triangle', gain: 0.12, attack: 0.02 });
      var seq = [72, 76, 79, 84];
      for (var i = 0; i < seq.length; i++) {
        tone({ freq: note(seq[i]), dur: 0.2, type: 'triangle', gain: 0.13, delay: 0.16 + i * 0.06 });
        tone({ freq: note(seq[i] + 12), dur: 0.18, type: 'sine', gain: 0.06, delay: 0.17 + i * 0.06 });
      }
      tone({ freq: note(88), dur: 0.5, type: 'sine', gain: 0.1, delay: 0.42 });
      noise({ dur: 0.35, freq: 6000, gain: 0.05, filterType: 'highpass', delay: 0.14 });
    },

    // v0.5 — JACKPOT fanfare: brass chord + rapid coin run + shimmer
    jackpot: function () {
      unlock();
      var chord = [60, 64, 67, 72, 76];
      for (var i = 0; i < chord.length; i++) {
        tone({ freq: note(chord[i]), dur: 0.7, type: 'sawtooth', gain: 0.07, attack: 0.02, lowpass: 2200 + i * 400, delay: i * 0.02 });
      }
      var run = [72, 76, 79, 84, 88, 91, 96];
      for (var j = 0; j < run.length; j++) {
        tone({ freq: note(run[j]), dur: 0.18, type: 'triangle', gain: 0.13, delay: 0.12 + j * 0.05 });
        tone({ freq: note(run[j] + 12), dur: 0.16, type: 'sine', gain: 0.06, delay: 0.13 + j * 0.05 });
      }
      tone({ freq: note(96), dur: 0.8, type: 'sine', gain: 0.11, delay: 0.52 });
      noise({ dur: 0.6, freq: 6500, gain: 0.07, filterType: 'highpass', delay: 0.1 });
    },

    // v0.5 — streak bonus bomb drop: falling whoosh into a heavy thud
    streakDrop: function () {
      unlock();
      tone({ freq: 900, toFreq: 180, dur: 0.28, type: 'sawtooth', gain: 0.07, lowpass: 1600 });
      noise({ dur: 0.26, freq: 2200, gain: 0.06, filterType: 'bandpass' });
      tone({ freq: 120, toFreq: 34, dur: 0.4, type: 'sine', gain: 0.36, delay: 0.22 });
      noise({ dur: 0.3, freq: 800, gain: 0.18, delay: 0.22 });
      tone({ freq: note(67), dur: 0.2, type: 'triangle', gain: 0.11, delay: 0.3 });
      tone({ freq: note(74), dur: 0.24, type: 'triangle', gain: 0.1, delay: 0.36 });
      tone({ freq: note(79), dur: 0.3, type: 'sine', gain: 0.09, delay: 0.42 });
    },

    error: function () {
      unlock();
      tone({ freq: 190, toFreq: 120, dur: 0.11, type: 'sawtooth', gain: 0.07, lowpass: 800 });
    },

    vibrate: function (pattern) {
      try {
        if (root.navigator && typeof root.navigator.vibrate === 'function') root.navigator.vibrate(pattern);
      } catch (e) {}
    }
  };

  root.ChainBlastAudio = Audio;
})(typeof window !== 'undefined' ? window : globalThis);
