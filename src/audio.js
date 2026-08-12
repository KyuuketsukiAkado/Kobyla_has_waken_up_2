/* KOBYLA HAS WAKEN UP 2 — AUDIO (procedural WebAudio + speech) */
(function () {
  var K = (typeof window !== 'undefined' && window.K) || globalThis.K || {};
  var ctx = null, master = null, musicGain = null, sfxGain = null;
  var enabled = true;
  var droneNodes = [], droneGain = null;
  var heartbeatTimer = null, heartRate = 0.9;
  var noiseBuf = null;

  function ac() { return ctx; }

  function makeNoise(len) {
    var b = ctx.createBuffer(1, ctx.sampleRate * len, ctx.sampleRate);
    var d = b.getChannelData(0);
    for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }

  function env(g, t0, a, peak, dec) {
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + dec);
  }

  var audio = {
    init: function () {
      if (ctx) return;
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch (e) { return; }
      master = ctx.createGain();
      master.gain.value = 0.9;
      var comp = ctx.createDynamicsCompressor();
      master.connect(comp); comp.connect(ctx.destination);
      musicGain = ctx.createGain(); musicGain.gain.value = 0.5;
      musicGain.connect(master);
      sfxGain = ctx.createGain(); sfxGain.gain.value = 1;
      sfxGain.connect(master);
      noiseBuf = makeNoise(2);
      audio.startAmbient();
    },
    resume: function () { if (ctx && ctx.state === 'suspended') ctx.resume(); },
    setEnabled: function (v) {
      enabled = v;
      if (master) master.gain.value = v ? 0.9 : 0;
    },
    duckMusic: function (v) { if (musicGain) musicGain.gain.value = v; },
    duckAll: function (v) { if (sfxGain) sfxGain.gain.value = v; },

    // ---------------- ambient ----------------
    startAmbient: function () {
      if (!ctx) return;
      droneGain = ctx.createGain(); droneGain.gain.value = 0.10;
      droneGain.connect(musicGain);
      var freqs = [52, 52.7, 77.8];
      for (var i = 0; i < freqs.length; i++) {
        var o = ctx.createOscillator();
        o.type = 'sawtooth'; o.frequency.value = freqs[i];
        var f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 160;
        var g = ctx.createGain(); g.gain.value = 1 / (i + 1);
        o.connect(f); f.connect(g); g.connect(droneGain);
        o.start();
        droneNodes.push(o);
      }
      // wind / vent noise
      var n = ctx.createBufferSource(); n.buffer = noiseBuf; n.loop = true;
      var nf = ctx.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 380; nf.Q.value = 0.6;
      var ng = ctx.createGain(); ng.gain.value = 0.03;
      n.connect(nf); nf.connect(ng); ng.connect(musicGain);
      n.start();
      droneNodes.push(n);
      // eerie ambience (random): bell, music box, distant screams, creaks, breathing
      var bellTimer = setInterval(function () {
        if (!enabled || !ctx || !K.game || K.game.state !== 'play') return;
        var r = Math.random();
        if (r < 0.22) audio.ghostBell();
        else if (r < 0.4) audio.musicBox();
        else if (r < 0.52) audio.distantScream();
        else if (r < 0.66) audio.creak();
        else if (r < 0.78) audio.breathClose();
        else if (r < 0.86) audio.bang();
      }, 5500);
    },
    setDread: function (d) { // 0..1
      if (!ctx) return;
      droneGain.gain.value = 0.07 + d * 0.16;
      // heartbeat rate
      var target = 0.9 - d * 0.6;
      heartRate = heartRate * 0.95 + target * 0.05;
    },
    ghostBell: function () {
      if (!ctx) return;
      var t = ctx.currentTime;
      var o = ctx.createOscillator();
      o.type = 'sine'; o.frequency.value = 440 + Math.random() * 240;
      var g = ctx.createGain();
      env(g, t, 0.01, 0.012, 3.5);
      o.connect(g); g.connect(musicGain);
      o.start(t); o.stop(t + 4);
    },

    // detuned music-box melody — wrong notes, like part 1
    musicBox: function () {
      if (!ctx || !enabled) return;
      var t = ctx.currentTime;
      var scale = [392, 415, 466, 494, 523, 554, 587, 622, 659, 698, 740, 784];
      var n = 3 + Math.floor(Math.random() * 4);
      var base = scale[Math.floor(Math.random() * scale.length)];
      for (var i = 0; i < n; i++) {
        var f = base * Math.pow(1.06, (Math.random() - 0.5) * 2);
        var o = ctx.createOscillator();
        o.type = 'triangle'; o.frequency.value = f;
        var g = ctx.createGain();
        env(g, t + i * 0.42, 0.01, 0.035, 1.6);
        o.connect(g); g.connect(musicGain);
        o.start(t + i * 0.42); o.stop(t + i * 0.42 + 1.8);
      }
    },

    // muffled distant scream (like something in the walls)
    distantScream: function () {
      if (!ctx || !enabled) return;
      var t = ctx.currentTime;
      audio.screamVibrato(t, 1.4, 0.05);
      // muffle: run another voice through a lowpass
      var o = ctx.createOscillator();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(500, t);
      o.frequency.linearRampToValueAtTime(900, t + 0.6);
      o.frequency.linearRampToValueAtTime(300, t + 1.3);
      var f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500;
      var g = ctx.createGain(); env(g, t, 0.15, 0.05, 1.5);
      o.connect(f); f.connect(g); g.connect(sfxGain);
      o.start(t); o.stop(t + 1.6);
    },

    // old house creak
    creak: function () {
      if (!ctx || !enabled) return;
      var t = ctx.currentTime;
      var o = ctx.createOscillator();
      o.type = 'sine'; o.frequency.setValueAtTime(190 + Math.random() * 60, t);
      o.frequency.linearRampToValueAtTime(120 + Math.random() * 40, t + 0.5);
      var lfo = ctx.createOscillator(); lfo.frequency.value = 9;
      var lg = ctx.createGain(); lg.gain.value = 25;
      lfo.connect(lg); lg.connect(o.frequency);
      var g = ctx.createGain(); env(g, t, 0.05, 0.05, 0.6);
      o.connect(g); g.connect(sfxGain);
      o.start(t); o.stop(t + 0.7);
      lfo.start(t); lfo.stop(t + 0.7);
    },

    // heavy breathing right in your ear
    breathClose: function () {
      if (!ctx || !enabled) return;
      var t = ctx.currentTime;
      for (var i = 0; i < 3; i++) {
        var src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
        var f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 450 + i * 120; f.Q.value = 1.1;
        var g = ctx.createGain();
        var t0 = t + i * 1.1;
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(0.075, t0 + 0.35);
        g.gain.linearRampToValueAtTime(0.0001, t0 + 0.9);
        src.connect(f); f.connect(g); g.connect(sfxGain);
        src.start(t0); src.stop(t0 + 1);
      }
    },

    // loud bang — she hit the wall
    bang: function () {
      if (!ctx || !enabled) return;
      var t = ctx.currentTime;
      audio.tone(t, 70, 0.5, 0.35, 'sine', 30);
      audio.noiseBurst(t, 0.15, 240, 1.2, 0.3, 'lowpass');
      audio.noiseBurst(t, 0.06, 1600, 1.5, 0.12, 'bandpass');
      K.engine.shake(6);
    },

    // ---------------- heart ----------------
    setHeartbeat: function (rate, on) {
      heartRate = rate;
      if (heartbeatTimer) { clearInterval(heartbeatTimer); heartbeatTimer = null; }
      if (!on || !ctx) return;
      var thump = function (t, f) {
        var o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f;
        var g = ctx.createGain(); env(g, t, 0.005, 0.5, 0.16);
        o.connect(g); g.connect(sfxGain);
        o.start(t); o.stop(t + 0.3);
      };
      var tick = function () {
        if (!enabled || !ctx) return;
        var t = ctx.currentTime;
        thump(t, 55); thump(t + 0.14, 48);
      };
      heartbeatTimer = setInterval(tick, 600 / heartRate);
    },

    // ---------------- sfx ----------------
    noiseBurst: function (t, dur, freq, q, vol, type) {
      var src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
      var f = ctx.createBiquadFilter(); f.type = type || 'bandpass';
      f.frequency.value = freq; f.Q.value = q || 1;
      var g = ctx.createGain(); env(g, t, 0.01, vol, dur);
      src.connect(f); f.connect(g); g.connect(sfxGain);
      src.start(t); src.stop(t + dur + 0.1);
    },
    tone: function (t, freq, dur, vol, type, slideTo) {
      var o = ctx.createOscillator(); o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
      var g = ctx.createGain(); env(g, t, 0.01, vol, dur);
      o.connect(g); g.connect(sfxGain);
      o.start(t); o.stop(t + dur + 0.1);
    },

    // piercing horse-scream with vibrato (the luty attack cry)
    screamVibrato: function (t, dur, vol) {
      if (!ctx) return;
      var o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(750 + Math.random() * 350, t);
      var lfo = ctx.createOscillator(); lfo.frequency.value = 26 + Math.random() * 8;
      var lg = ctx.createGain(); lg.gain.value = 260;
      lfo.connect(lg); lg.connect(o.frequency);
      var f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = 1.6;
      var g = ctx.createGain(); env(g, t, 0.012, vol, dur);
      o.connect(f); f.connect(g); g.connect(sfxGain);
      o.start(t); o.stop(t + dur + 0.1);
      lfo.start(t); lfo.stop(t + dur + 0.1);
      // second voice a third above, detuned — dissonant cluster
      var o2 = ctx.createOscillator();
      o2.type = 'square';
      o2.frequency.setValueAtTime(1050 + Math.random() * 200, t);
      var f2 = ctx.createBiquadFilter(); f2.type = 'bandpass'; f2.frequency.value = 2200; f2.Q.value = 2;
      var g2 = ctx.createGain(); env(g2, t, 0.01, vol * 0.5, dur * 0.7);
      o2.connect(f2); f2.connect(g2); g2.connect(sfxGain);
      o2.start(t); o2.stop(t + dur * 0.7);
    },

    footstep: function (sprint) {
      if (!ctx || !enabled) return;
      var t = ctx.currentTime;
      audio.noiseBurst(t, 0.06, 300 + Math.random() * 120, 1.4, sprint ? 0.10 : 0.05, 'lowpass');
      audio.tone(t, 70 + Math.random() * 20, 0.07, sprint ? 0.09 : 0.045, 'sine', 45);
    },
    door: function () {
      if (!ctx || !enabled) return;
      var t = ctx.currentTime;
      audio.tone(t, 160, 0.7, 0.12, 'sawtooth', 55);
      audio.noiseBurst(t + 0.5, 0.15, 900, 1, 0.08, 'lowpass');
      audio.tone(t + 0.55, 90, 0.25, 0.14, 'sine', 50);
    },
    locker: function (open) {
      if (!ctx || !enabled) return;
      var t = ctx.currentTime;
      audio.noiseBurst(t, 0.1, 2500, 2, 0.2, 'bandpass');
      audio.tone(t, 220, 0.3, 0.18, 'square', 60);
      if (!open) audio.tone(t + 0.25, 120, 0.2, 0.2, 'sine', 40);
    },
    ui: function () {
      if (!ctx || !enabled) return;
      audio.tone(ctx.currentTime, 660, 0.08, 0.1, 'square');
    },
    journal: function () {
      if (!ctx || !enabled) return;
      var t = ctx.currentTime;
      audio.tone(t, 440, 0.12, 0.14, 'square');
      audio.tone(t + 0.12, 587, 0.12, 0.14, 'square');
      audio.tone(t + 0.24, 880, 0.25, 0.14, 'square');
    },
    whisper: function () {
      if (!ctx || !enabled) return;
      var t = ctx.currentTime;
      for (var i = 0; i < 3; i++) {
        var f = 900 + Math.random() * 1600;
        audio.noiseBurst(t + i * 0.22, 0.18, f, 6, 0.05, 'bandpass');
      }
    },
    knock: function () {
      if (!ctx || !enabled) return;
      var t = ctx.currentTime;
      for (var i = 0; i < 3; i++) {
        audio.tone(t + i * 0.3, 130, 0.09, 0.2, 'sine', 70);
      }
    },
    gallop: function (dist) {
      if (!ctx || !enabled) return;
      var t = ctx.currentTime;
      var vol = Math.max(0.05, 0.34 - dist * 0.013);
      // HEAVY hoof: sub-bass thump (hind) + low noise thud
      audio.tone(t, 68, 0.22, vol, 'sine', 24);
      audio.noiseBurst(t, 0.12, 160, 1.1, vol * 0.8, 'lowpass');
      // second beat 0.12s later (front pair) — the gallop "two-beat" rhythm
      audio.tone(t + 0.12, 78, 0.18, vol * 0.85, 'sine', 30);
      audio.noiseBurst(t + 0.12, 0.1, 190, 1.1, vol * 0.7, 'lowpass');
      // sharp hoof clack on top
      audio.noiseBurst(t + 0.02, 0.04, 1100, 2.5, vol * 0.22, 'bandpass');
      audio.noiseBurst(t + 0.14, 0.04, 1250, 2.5, vol * 0.2, 'bandpass');
    },

    // low threatening rumble while she's chasing (start/stop)
    _rumble: null,
    _rumbleGain: null,
    chaseRumble: function (on) {
      if (!ctx) return;
      if (on && !audio._rumble) {
        var o = ctx.createOscillator();
        o.type = 'sawtooth'; o.frequency.value = 36;
        var f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 70;
        var g = ctx.createGain(); g.gain.value = 0;
        // slow LFO to make it "breathe"
        var lfo = ctx.createOscillator(); lfo.frequency.value = 2.3;
        var lg = ctx.createGain(); lg.gain.value = 0.05;
        lfo.connect(lg); lg.connect(g.gain);
        o.connect(f); f.connect(g); g.connect(musicGain);
        o.start(); lfo.start();
        g.gain.setTargetAtTime(0.16, ctx.currentTime, 0.4);
        audio._rumble = { o: o, lfo: lfo, g: g };
      } else if (!on && audio._rumble) {
        var r = audio._rumble;
        r.g.gain.setTargetAtTime(0, ctx.currentTime, 0.25);
        setTimeout(function () {
          try { r.o.stop(); r.lfo.stop(); } catch (e) {}
        }, 1200);
        audio._rumble = null;
      }
    },
    stinger: function () {
      if (!ctx || !enabled) return;
      var t = ctx.currentTime;
      // silence the music for impact
      audio.duckMusic(0.04);
      // sub drop
      audio.tone(t, 120, 0.9, 0.5, 'sine', 28);
      // piercing scream layered on top
      audio.screamVibrato(t + 0.03, 0.9, 0.14);
      // screech cluster
      [620, 640, 990, 2010].forEach(function (f, i) {
        var o = ctx.createOscillator(); o.type = 'sawtooth';
        o.frequency.setValueAtTime(f * (1 + i * 0.07), t);
        o.frequency.linearRampToValueAtTime(f * 0.75, t + 0.7);
        var g = ctx.createGain(); env(g, t, 0.012, 0.16, 0.75);
        var fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = 3000;
        o.connect(fl); fl.connect(g); g.connect(sfxGain);
        o.start(t); o.stop(t + 0.9);
      });
      audio.noiseBurst(t, 0.8, 1400, 0.8, 0.3, 'highpass');
      audio.noiseBurst(t + 0.05, 0.5, 220, 0.7, 0.28, 'lowpass');
      setTimeout(function () { audio.duckMusic(0.5); }, 1300);
    },
    boom: function () {
      if (!ctx || !enabled) return;
      var t = ctx.currentTime;
      audio.tone(t, 60, 2.2, 0.8, 'sine', 18);
      audio.noiseBurst(t, 2, 300, 0.5, 0.5, 'lowpass');
      audio.noiseBurst(t, 1.5, 2000, 0.4, 0.25, 'highpass');
      audio.duckMusic(0.03);
    },
    alarm: function (on) {
      if (!ctx || !enabled) return;
      var t = ctx.currentTime;
      if (on) {
        for (var i = 0; i < 6; i++) {
          audio.tone(t + i * 0.5, 520, 0.24, 0.12, 'square');
          audio.tone(t + i * 0.5 + 0.25, 415, 0.24, 0.12, 'square');
        }
      }
    },
    spark: function () {
      if (!ctx || !enabled) return;
      var t = ctx.currentTime;
      audio.noiseBurst(t, 0.12, 3200, 2, 0.1, 'bandpass');
      audio.tone(t, 1800, 0.1, 0.06, 'square', 900);
    },
    breath: function () {
      if (!ctx || !enabled) return;
      var t = ctx.currentTime;
      audio.noiseBurst(t, 0.9, 500, 1.2, 0.09, 'bandpass');
    },

    // ---------------- speech ----------------
    speak: function (text, opts) {
      if (!enabled) return;
      try {
        var u = new SpeechSynthesisUtterance(text);
        u.lang = 'ru-RU';
        u.rate = (opts && opts.rate) || 0.82;
        u.pitch = (opts && opts.pitch) || 0.5;
        u.volume = (opts && opts.vol) || 0.9;
        var voices = window.speechSynthesis ? window.speechSynthesis.getVoices() : [];
        var ru = voices.filter(function (v) { return /ru/i.test(v.lang); });
        if (ru.length) u.voice = ru[0];
        window.speechSynthesis.speak(u);
      } catch (e) { /* no speech, fine */ }
    },
    stopSpeech: function () {
      try { window.speechSynthesis && window.speechSynthesis.cancel(); } catch (e) {}
    }
  };

  K.audio = audio;
  if (typeof globalThis !== 'undefined') globalThis.K = K;
  if (typeof module !== 'undefined' && module.exports) module.exports = K;
})();
