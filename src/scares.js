/* KOBYLA HAS WAKEN UP 2 — SCARES (scripted events, ambient scares, fakeOS, toasts) */
(function () {
  var K = (typeof window !== 'undefined' && window.K) || globalThis.K || {};

  var enabled = true;
  var faceCanvas = null;
  var ambientTimer = 0;
  var lightFlicker = 0;
  var scareCount = 0;
  var bsodShown = false, camShown = false, dlShown = false;
  var tabState = 'normal';

  var scares = {
    get enabled() { return enabled; },
    setEnabled: function (v) {
      enabled = v;
      var b = document.getElementById('btnScares');
      if (b) b.textContent = v ? K.text.bootScareOn : K.text.bootScareOff;
    },
    get lightFlicker() { return lightFlicker; },
    get count() { return scareCount; },
    reset: function () { scareCount = 0; ambientTimer = 6; },

    init: function () {
      faceCanvas = document.createElement('canvas');
      faceCanvas.width = 128; faceCanvas.height = 128;
      document.addEventListener('visibilitychange', function () {
        if (document.hidden) {
          tabState = 'away';
          document.title = K.text.tabAway;
        } else {
          if (tabState === 'away') {
            tabState = 'back';
            document.title = K.text.tabBack;
            if (enabled && K.audio && K.game && K.game.state === 'play') {
              K.audio.whisper();
              K.audio.speak(K.text.mareLines[2]);
            }
            setTimeout(function () { document.title = K.text.tabNormal; tabState = 'normal'; }, 3000);
          }
        }
      });
    },

    setTab: function (t) {
      tabState = t;
      document.title = t === 'normal' ? K.text.tabNormal : t === 'scare' ? K.text.tabScare : t === 'look' ? K.text.tabLook : t === 'found' ? K.text.tabFound : K.text.tabNormal;
    },

    // ---------- the big scare ----------
    randomFace: function () {
      return K.assets.randomFaceVariant();
    },

    doScare: function (opts) {
      opts = opts || {};
      if (!enabled && !opts.force) return;
      if (K.game && K.game.state !== 'play' && K.game.state !== 'cinematic') return;
      scareCount++;
      if (K.game) K.game.onScare(opts);

      K.audio.stinger();
      K.engine.flashScreen('255,255,255', 0.9);
      K.engine.shake(16 + Math.random() * 10);
      K.engine.glitch(0.9);
      K.engine.setStatic(0.8);
      scares.lightFlicker = 1.2;
      scares.setTab('scare');

      // random pixel face from the pool
      var variant = opts.face || scares.randomFace();
      K.assets.drawPixelFace(faceCanvas, variant);
      var el = document.getElementById('scareFace');
      el.style.display = 'block';
      el.style.opacity = '1';
      el.src = faceCanvas.toDataURL();
      el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');

      // caption
      var cap = document.getElementById('scareCaption');
      var txt = opts.caption || K.text.captions[Math.floor(Math.random() * K.text.captions.length)];
      cap.textContent = txt;
      cap.style.display = 'block';
      cap.style.opacity = '1';

      setTimeout(function () {
        el.style.opacity = '0';
        cap.style.opacity = '0';
        setTimeout(function () {
          el.style.display = 'none';
          cap.style.display = 'none';
          scares.setTab('normal');
        }, 420);
      }, opts.hold || 520);

      // sanity damage
      if (K.game) K.game.addSanity(-(opts.dmg || 7));
      // post-ironic toast (not for every scare)
      if (!opts.silent && Math.random() < 0.5) {
        setTimeout(function () {
          scares.toast(K.text.toasts[0].replace('{n}', scareCount));
        }, 1400);
      }
    },

    // BARRAGE — a strobing sequence of random faces (like part 1)
    barrage: function (opts) {
      opts = opts || {};
      if (!enabled && !opts.force) return;
      if (K.game && K.game.state !== 'play' && K.game.state !== 'cinematic') return;
      scareCount++;
      if (K.game) K.game.onScare(opts);

      K.audio.stinger();
      K.engine.flashScreen('255,255,255', 0.8);
      K.engine.shake(20);
      K.engine.glitch(1);
      K.engine.setStatic(0.9);
      scares.lightFlicker = 1.5;
      scares.setTab('scare');

      var el = document.getElementById('scareFace');
      var cap = document.getElementById('scareCaption');
      el.style.display = 'block';
      el.style.opacity = '1';
      el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');

      var n = opts.n || 6;
      var iv = opts.interval || 150;
      var i = 0;
      var seq = setInterval(function () {
        if (i < n) {
          K.assets.drawPixelFace(faceCanvas, scares.randomFace());
          el.src = faceCanvas.toDataURL();
          K.engine.shake(6 + Math.random() * 12);
          if (i === 2 || i === 4) K.audio.stinger();
          i++;
        } else {
          clearInterval(seq);
          var txt = opts.caption || K.text.captions[Math.floor(Math.random() * K.text.captions.length)];
          cap.textContent = txt;
          cap.style.display = 'block';
          cap.style.opacity = '1';
          K.audio.stinger();
          K.engine.flashScreen('255,40,40', 0.6);
          setTimeout(function () {
            el.style.opacity = '0';
            cap.style.opacity = '0';
            setTimeout(function () {
              el.style.display = 'none';
              cap.style.display = 'none';
              scares.setTab('normal');
            }, 420);
          }, opts.hold || 700);
        }
      }, iv);
      if (K.game) K.game.addSanity(-(opts.dmg || 10));
    },

    // quick face flicker in the corner of the screen (subconscious)
    facePeek: function () {
      if (!enabled) return;
      var el = document.getElementById('peekFace');
      var corners = ['right:6%; top:14%;', 'left:6%; top:20%;', 'right:10%; bottom:18%;', 'left:8%; bottom:22%;'];
      var st = corners[Math.floor(Math.random() * corners.length)];
      el.style.cssText = 'position:fixed; width:190px; z-index:36; pointer-events:none; display:block; image-rendering:pixelated; ' + st;
      K.assets.drawPixelFace(faceCanvas, scares.randomFace());
      el.src = faceCanvas.toDataURL();
      el.style.opacity = '0.9';
      K.audio.whisper();
      K.engine.glitch(0.3);
      setTimeout(function () {
        el.style.opacity = '0';
        setTimeout(function () { el.style.display = 'none'; }, 400);
      }, 260);
    },

    // ---------- interstitials (delegated to ui) ----------
    toast: function (text, dur) { K.ui.toast(text, dur); },
    subtitle: function (text, who, dur) { K.ui.subtitle(text, who, dur); },

    // ---------- fake OS ----------
    fakeBsod: function () {
      if (bsodShown) return;
      bsodShown = true;
      K.engine.exitLock();
      var el = document.getElementById('fakeBsod');
      el.style.display = 'flex';
      K.audio.spark();
      K.audio.whisper();
      scares.setTab('found');
      K.engine.glitch(0.6);
      // typewriter-ish: just show
      var body = document.getElementById('bsodBody');
      body.innerHTML = '';
      K.text.fakeBsod.forEach(function (ln, i) {
        var d = document.createElement('div');
        d.textContent = ln;
        d.style.opacity = '0';
        body.appendChild(d);
        setTimeout(function () { d.style.opacity = '1'; }, 300 + i * 420);
      });
    },
    closeBsod: function () {
      document.getElementById('fakeBsod').style.display = 'none';
      scares.setTab('normal');
      K.engine.requestLock();
    },

    fakeCam: function () {
      if (camShown || !enabled) return;
      camShown = true;
      K.engine.exitLock();
      var el = document.getElementById('fakeCam');
      el.style.display = 'flex';
      K.audio.spark();
    },
    fakeCamResult: function (allow) {
      document.getElementById('fakeCam').style.display = 'none';
      scares.toast(K.text.fakeCamResult, 2600);
      if (enabled) {
        setTimeout(function () {
          scares.doScare({ face: 'close', caption: K.text.captions[4], dmg: 5 });
        }, 600);
      }
      setTimeout(function () { K.engine.requestLock(); }, 2500);
    },

    fakeDownload: function () {
      if (dlShown || !enabled) return;
      dlShown = true;
      var el = document.getElementById('fakeDl');
      el.style.display = 'block';
      var bar = document.getElementById('dlBar');
      var pct = 0;
      var iv = setInterval(function () {
        pct += 13 + Math.random() * 20;
        if (pct >= 100) {
          pct = 100;
          clearInterval(iv);
          bar.style.width = '100%';
          el.querySelector('.dlText').textContent = K.text.fakeDl;
          setTimeout(function () {
            el.style.display = 'none';
            if (enabled) scares.doScare({ face: 'rage', caption: K.text.captions[3], dmg: 5 });
          }, 1100);
        } else {
          bar.style.width = pct + '%';
          el.querySelector('.dlText').textContent = 'СКАЧИВАНИЕ: она_уже_здесь.png — ' + Math.floor(pct) + '%';
        }
      }, 180);
    },

    // ---------- ambient events ----------
    ambientTick: function (dt) {
      if (!enabled) return;
      if (K.game.state !== 'play') return;
      ambientTimer -= dt;
      if (ambientTimer > 0) return;

      var dread = K.game ? K.game.dread : 0.3;
      var chance = 0.12 + dread * 0.5;
      if (Math.random() < chance) {
        scares.ambientEvent();
      }
      ambientTimer = 4 + Math.random() * 7 * (1 - dread * 0.6);
    },

    ambientEvent: function () {
      var roll = Math.random();
      var dread = K.game.dread;
      if (dread > 0.45 && roll < 0.22) {
        // random scare
        scares.doScare({ dmg: 5 });
        return;
      }
      if (roll < 0.3) {
        // light flicker + whisper
        scares.lightFlicker = 0.8;
        K.audio.whisper();
        K.engine.glitch(0.25);
        if (K.game.name) {
          setTimeout(function () {
            if (enabled && Math.random() < 0.5) K.audio.speak(K.game.name + '...');
            K.ui.subtitle(K.text.scareWindow.replace('{name}', K.game.name).slice(0, 40) + '...', 'mare', 2200);
          }, 700);
        }
      } else if (roll < 0.46) {
        // distant scream in the walls / music box
        if (Math.random() < 0.5) K.audio.distantScream(); else K.audio.musicBox();
        K.engine.setRedTint(0.15);
      } else if (roll < 0.6) {
        // knock on walls / she hits the wall
        if (Math.random() < 0.5) { K.audio.knock(); K.engine.shake(3); }
        else { K.audio.bang(); }
        K.engine.setRedTint(0.2);
      } else if (roll < 0.72) {
        // heavy breathing right in the ear
        K.audio.breathClose();
        K.engine.glitch(0.2);
      } else if (roll < 0.82) {
        // shadow dash (quick dark shape across corridor end)
        scares.shadowDash();
      } else if (roll < 0.92) {
        // face flickers in the corner of the screen
        scares.facePeek();
      } else {
        // system message
        var msgs = [
          'СИСТЕМА: ОБНАРУЖЕНА АНОМАЛИЯ «КОБЫЛА». РЕКОМЕНДАЦИЯ: ПАНИКА.',
          'СИСТЕМА: ПИТАНИЕ СЕКТОРА — 0%. ПИТАНИЕ КОБЫЛЫ — 100%.',
          'СИСТЕМА: ОШИБКА 0xK0BYLA. ПРОДОЛЖЕНИЕ НЕВОЗМОЖНО. ПРОДОЛЖАЙТЕ.',
          'СИСТЕМА: КТО-ТО СТОИТ ЗА ДВЕРЬЮ. ДВЕРЬ УТВЕРЖДАЕТ, ЧТО НИКОГО НЕТ.',
          'СИСТЕМА: ТВОЙ ПУЛЬС — 84 УДАРА. ОНА ОДОБРЯЕТ.'
        ];
        K.ui.subtitle(msgs[Math.floor(Math.random() * msgs.length)], 'sys', 2600);
        K.engine.glitch(0.35);
      }
    },

    shadowDash: function () {
      // a dark silhouette sprints across the far end of the current corridor
      var el = document.getElementById('shadowDash');
      el.style.display = 'block';
      el.style.opacity = '1';
      el.style.left = '100%';
      // reset transition
      el.style.transition = 'none';
      setTimeout(function () {
        el.style.transition = 'left 0.8s linear';
        el.style.left = '-20%';
        K.audio.whisper();
      }, 30);
      setTimeout(function () {
        el.style.opacity = '0';
        setTimeout(function () { el.style.display = 'none'; }, 400);
      }, 900);
    },

    // ---------- scripted sequences ----------
    introScare: function () {
      // lights out -> pixel face -> "ОБЕРНИСЬ."
      scares.lightFlicker = 1.5;
      K.audio.whisper();
      K.engine.setDark(0.85);
      K.audio.breath();
      setTimeout(function () {
        K.engine.setDark(0);
        scares.doScare({ face: 'close', caption: K.text.scareIntro, dmg: 8, hold: 650 });
        if (enabled) K.audio.speak(K.text.scareIntro);
        K.engine.shake(22);
      }, 1200);
      setTimeout(function () {
        K.ui.toast(K.text.toasts[2], 4200);
      }, 3200);
    },

    labScare: function () {
      // terminal glitch "ОНА УЖЕ ЗДЕСЬ."
      scares.lightFlicker = 1;
      K.engine.glitch(0.7);
      K.audio.spark();
      K.ui.subtitle(K.text.scareLab, 'sys', 2600);
      setTimeout(function () {
        if (enabled) {
          scares.doScare({ face: 'grin', caption: K.text.scareLab, dmg: 6 });
        }
      }, 1600);
    },

    windowScare: function () {
      // mare appears in dark room window, staring
      K.mare.show(K.map.SPAWNS.mareWindow.c, K.map.SPAWNS.mareWindow.r, {
        scripted: true, phase: 'idle', time: 7,
        onDone: function () { K.mare.hide(); }
      });
      K.mare.facePlayer();
      K.audio.heartbeat && K.audio.setHeartbeat(1.6, true);
      K.engine.setRedTint(0.25);
      if (enabled) {
        setTimeout(function () {
          K.audio.speak(K.text.scareWindow.replace('{name}', K.game.name || ''));
          K.ui.subtitle(K.text.scareWindow.replace('{name}', K.game.name || ''), 'mare', 3400);
        }, 900);
      } else {
        K.ui.subtitle(K.text.scareWindow.replace('{name}', K.game.name || ''), 'mare', 3400);
      }
      setTimeout(function () {
        K.audio.setHeartbeat(0.9, false);
        K.engine.setRedTint(0);
        K.ui.toast('ЭТО БЫЛ НЕ ПРИЗРАК. ЭТО БЫЛА КОБЫЛА. КОБЫЛА НЕ БЫВАЕТ ПРИЗРАКОМ. ОНА БЫВАЕТ КОБЫЛОЙ.', 5000);
      }, 7600);
    },

    mirrorScare: function () {
      K.engine.exitLock();
      var seq = [
        function () { K.ui.subtitle(K.text.mirrorText, null, 2800); },
        function () {
          K.engine.glitch(0.8);
          K.audio.whisper();
          K.ui.subtitle(K.text.mirrorScare, 'mare', 1600);
          K.engine.shake(8);
        },
        function () {
          if (enabled) scares.doScare({ face: 'rage', caption: K.text.mirrorScare, dmg: 8, hold: 600 });
        },
        function () {
          K.ui.toast(K.text.toasts[2], 4200);
          K.engine.requestLock();
        }
      ];
      var i = 0;
      var run = function () {
        if (i >= seq.length) return;
        seq[i]();
        i++;
        setTimeout(run, i === 2 ? 2900 : i === 3 ? 1400 : 1800);
      };
      run();
    },

    lockerRattle: function () {
      K.audio.locker(false);
      K.engine.shake(7);
      K.engine.glitch(0.3);
      K.engine.setRedTint(0.15);
    },

    chaseScare: function () {
      scares.lightFlicker = 1;
      K.audio.gallop(2);
      K.engine.setRedTint(0.5);
      K.engine.shake(6);
      if (K.scares.enabled) K.audio.speak(K.text.scareChase);
      // LUTY EXIT: fullscreen mare face flash as she charges out
      scares.doScare({
        face: scares.randomFace(),
        caption: K.text.scareChase,
        dmg: 5, hold: 480, silent: true
      });
      K.ui.subtitle(K.text.scareChase, 'mare', 2000);
      K.ui.toast(K.text.chaseEscape, 4200);
    },

    fakeSystemOnce: function () {
      // randomly trigger one fakeOS event mid-game
      if (bsodShown && camShown && dlShown) return;
      var roll = Math.random();
      if (!bsodShown && roll < 0.4) scares.fakeBsod();
      else if (!camShown && roll < 0.75) scares.fakeCam();
      else if (!dlShown) scares.fakeDownload();
    }
  };

  K.scares = scares;
  if (typeof globalThis !== 'undefined') globalThis.K = K;
  if (typeof module !== 'undefined' && module.exports) module.exports = K;
})();
