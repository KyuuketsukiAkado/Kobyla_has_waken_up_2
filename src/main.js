/* KOBYLA HAS WAKEN UP 2 — MAIN (boot, loop, orchestration) */
(function () {
  var K = (typeof window !== 'undefined' && window.K) || globalThis.K || {};

  var lastT = 0;
  var running = false;
  var chaseTriggered = false;
  var markerSprite = null;
  var markerTexCanvas = null;
  var compassTimer = 0;

  var main = {
    boot: function () {
      K.assets.buildTextures();
      K.engine.init();
      K.map.buildMeshes(K.engine.scene);
      K.mare.init(K.engine.scene);
      K.scares.init();
      K.ui.bindButtons();

      // name input
      var ni = document.getElementById('nameInput');
      ni.addEventListener('keydown', function (e) {
        if (e.code === 'Enter') main.startGame();
      });
      document.getElementById('btnSkipName').onclick = function () {
        ni.value = '';
        main.startGame();
      };

      // first click unlocks audio
      document.addEventListener('click', function once() {
        K.audio.init();
        K.audio.resume();
        document.removeEventListener('click', once);
      }, { once: true });

      // preload voices
      if (window.speechSynthesis) {
        window.speechSynthesis.getVoices();
        window.speechSynthesis.onvoiceschanged = function () { window.speechSynthesis.getVoices(); };
      }

      // objective marker sprite (bobbing arrow above the current target)
      markerTexCanvas = document.createElement('canvas');
      markerTexCanvas.width = 192; markerTexCanvas.height = 96;
      markerSprite = new THREE.Sprite(new THREE.SpriteMaterial({
        map: main.buildMarkerTexture('ЦЕЛЬ'),
        transparent: true, depthTest: true, depthWrite: false
      }));
      markerSprite.scale.set(1.9, 0.95, 1);
      markerSprite.position.y = 2.2;
      K.engine.scene.add(markerSprite);

      K.ui.showBoot();
      document.title = K.text.tabNormal;
    },

    buildMarkerTexture: function (label) {
      var g = markerTexCanvas.getContext('2d');
      g.clearRect(0, 0, 192, 96);
      // dark backing plate for contrast
      g.fillStyle = 'rgba(5,8,10,0.72)';
      g.fillRect(38, 6, 116, 58);
      g.strokeStyle = '#ffd76a';
      g.lineWidth = 3;
      g.strokeRect(38, 6, 116, 58);
      // arrow (bright, with dark outline)
      g.fillStyle = '#1a1408';
      g.beginPath();
      g.moveTo(96, 0); g.lineTo(128, 34); g.lineTo(112, 34); g.lineTo(112, 66); g.lineTo(80, 66); g.lineTo(80, 34); g.lineTo(64, 34);
      g.closePath(); g.fill();
      g.fillStyle = '#ffd76a';
      g.beginPath();
      g.moveTo(96, 6); g.lineTo(122, 32); g.lineTo(108, 32); g.lineTo(108, 60); g.lineTo(84, 60); g.lineTo(84, 32); g.lineTo(70, 32);
      g.closePath(); g.fill();
      // label
      g.fillStyle = '#000';
      g.font = 'bold 20px monospace';
      g.textAlign = 'center';
      g.fillText(label, 97, 89);
      g.fillStyle = '#ffe9a8';
      g.fillText(label, 96, 88);
      return new THREE.CanvasTexture(markerTexCanvas);
    },

    updateMarker: function (dt) {
      if (!markerSprite || !K.game.targetCell) return;
      var t = K.game.targetCell;
      var pc = K.game.playerCell();
      var dist = Math.hypot(t.c - pc.c, t.r - pc.r) * 2;
      var los = K.map.hasLOS(pc.c, pc.r, t.c, t.r);
      var visible = los && dist < 14;
      // rebuild texture if label changed
      if (K.game.targetChanged) {
        K.game.targetChanged = false;
        markerSprite.material.map = main.buildMarkerTexture(K.game.targetLabel);
        markerSprite.material.needsUpdate = true;
      }
      markerSprite.visible = visible;
      if (visible) {
        var w = K.map.cellToWorld(t.c, t.r);
        // keep it BELOW the ceiling (2.2 m) so it never clips through tiles
        markerSprite.position.set(w.x, 2.15 + Math.sin(performance.now() / 400) * 0.12, w.z);
      }
    },

    updateCompass: function (dt) {
      compassTimer -= dt;
      if (compassTimer > 0) return;
      compassTimer = 0.12;
      var el = document.getElementById('compassArrow');
      var distEl = document.getElementById('objBig');
      if (!el || !K.game.targetCell) return;
      var t = K.game.targetCell;
      var p = K.engine.getPos();
      var tw = K.map.cellToWorld(t.c, t.r);
      var dx = tw.x - p.x, dz = tw.z - p.z;
      var dist = Math.hypot(dx, dz);
      // direction in camera space
      var yaw = K.engine.getYaw();
      var fwd = { x: -Math.sin(yaw), z: -Math.cos(yaw) };
      var right = { x: Math.cos(yaw), z: -Math.sin(yaw) };
      var dl = Math.hypot(dx, dz) || 1;
      var fcomp = (dx / dl) * fwd.x + (dz / dl) * fwd.z;
      var rcomp = (dx / dl) * right.x + (dz / dl) * right.z;
      var ang = Math.atan2(rcomp, fcomp);
      var wrap = document.getElementById('compassWrap');
      if (dist < 2.5) {
        wrap.style.display = 'none';
      } else {
        wrap.style.display = 'block';
        var cx = window.innerWidth / 2, cy = window.innerHeight / 2;
        var R = Math.min(window.innerWidth, window.innerHeight) * 0.42;
        var ex = cx + Math.sin(ang) * R;
        var ey = cy - Math.cos(ang) * R;
        el.style.transform = 'translate(-50%,-50%) rotate(' + ang + 'rad)';
        wrap.style.left = ex + 'px';
        wrap.style.top = ey + 'px';
      }
      // objective readout
      if (distEl) {
        distEl.textContent = K.text.objDistM.replace('{label}', K.game.targetLabel).replace('{dist}', Math.round(dist));
      }
    },

    startGame: function () {
      var ni = document.getElementById('nameInput');
      var name = (ni.value || '').trim().slice(0, 18);
      K.game.name = name;
      if (!name) K.game.name = 'СТАЖЁР';
      K.audio.init();
      K.audio.resume();
      K.game.start();
      chaseTriggered = false;
      if (!running) {
        running = true;
        lastT = performance.now();
        requestAnimationFrame(main.loop);
      }
      K.audio.ui();
    },

    canLock: function () {
      return K.game.state === 'play' || K.game.state === 'cinematic';
    },

    canLook: function () {
      if (!K.game || (K.game.state !== 'play' && K.game.state !== 'cinematic')) return false;
      if (main._dialogVisible()) return false;
      var pause = document.getElementById('pause');
      if (pause && pause.style.display === 'flex') return false;
      return true;
    },

    onLockChange: function (locked) {
      // pause only via Esc (keydown); on lock loss show a subtle "click to resume" hint
      var hint = document.getElementById('lockHint');
      if (!locked && K.engine.everLocked && K.game.state === 'play' && !main._dialogVisible()) {
        if (hint) hint.style.display = 'block';
      } else {
        if (hint) hint.style.display = 'none';
      }
    },

    _dialogVisible: function () {
      var d = document.getElementById('dialog');
      return d && d.style.display === 'flex';
    },

    onKeyDown: function (e) {
      if (e.code === 'Escape') {
        if (K.game.state === 'play' && !main._dialogVisible()) main.showPause();
        else if (K.game.state === 'paused') main.hidePause();
      }
      if (e.code === 'KeyR' && K.game.state === 'play') {
        // turn around quickly — counts as "оборот" for stats
        K.game.markTurn();
      }
    },

    onVisibility: function (hidden) {
      // handled in scares
    },

    showPause: function () {
      if (K.game.state !== 'play') return;
      K.engine.exitLock();
      K.game.state = 'paused';
      K.audio.setHeartbeat(0.9, false);
      K.ui.showPause();
    },

    hidePause: function () {
      K.game.state = 'play';
      K.ui.hidePause();
      K.engine.requestLock();
    },

    togglePause: function () {
      if (K.game.state === 'paused') main.hidePause();
      else main.showPause();
    },

    loop: function (t) {
      if (!running) return;
      requestAnimationFrame(main.loop);
      var dt = Math.min(0.05, (t - lastT) / 1000);
      lastT = t;

      var st = K.game.state;
      // hiding freezes only the PLAYER's movement, not the world (the mare still hunts!)
      var allowMove = (st === 'play' && !K.game.hiding);
      var cinematic = (st === 'cinematic');

      K.engine.update(dt, allowMove);
      if (st === 'play') {
        main.scriptedEvents(dt);
        K.game.update(dt);
        K.mare.update(dt);
        main.updateMarker(dt);
        main.updateCompass(dt);
      } else if (cinematic) {
        K.mare.update(dt);
      }

      // fog/light flicker decay
      if (K.scares.lightFlicker > 0) {
        K.scares.lightFlicker -= dt;
        K.map.flickerLights(Math.min(1, K.scares.lightFlicker));
      } else {
        K.map.flickerLights(0);
      }

      // red tint by fear
      var red = Math.min(0.55, K.game.fear / 100 * 0.5);
      K.engine.setRedTint(Math.max(red, K.game.dread > 0.75 ? 0.15 : 0));

      K.engine.render();
      K.engine.compose();
    },

    scriptedEvents: function (dt) {
      var g = K.game;
      var cell = g.playerCell();

      // --- scripted chase after journal 3 ---
      if (g.journals >= 3 && !chaseTriggered && !g.flags.chaseDone) {
        var zone = K.map.zoneAt(cell.c, cell.r);
        if (zone && zone.id === 'corridorB') {
          chaseTriggered = true;
          g.flags.chaseDone = true;
          g.objective = K.text.objCore;
          setTimeout(function () {
            if (g.state !== 'play') return;
            K.scares.chaseScare();
            // mare emerges from the west end (behind the player)
            K.mare.startChase({ c: 2, r: 23 }, g.playerCell(), function () {
              K.mare.hide();
              K.ui.toast('КОБЫЛА УСТАЛА. ДАЖЕ ДЕМОНЫ НЕ БЕГАЮТ ВЕЧНО. (ШУТКА. ОНА РЯДОМ.)', 4200);
            });
          }, 1500);
        }
      }

      // --- during scripted chase: auto-open core door near it ---
      if (g.flags.chaseDone && !g.flags.coreDoorOpened && g.state === 'play') {
        if (Math.abs(cell.c - 36) <= 2 && cell.r >= 20) {
          g.flags.coreDoorOpened = true;
          var doorProp = K.map.DOOR_PROPS['36,21'];
          if (doorProp) { doorProp.locked = false; doorProp.mesh.userData.locked = false; }
          K.audio.door();
          K.ui.toast('ДВЕРЬ ОТКРЫЛАСЬ. САМА. ЭТО НЕ ХОРОШИЙ ЗНАК.', 3200);
        }
      }

      // --- player enters core during chase: mare stops at the door ---
      if (g.flags.chaseDone && !g.flags.coreScareDone && g.state === 'play') {
        var z2 = K.map.zoneAt(cell.c, cell.r);
        if (z2 && z2.id === 'core') {
          g.flags.coreScareDone = true;
          K.mare.hide();
          setTimeout(function () {
            // BARRAGE: she slams into the door from outside
            K.scares.barrage({ n: 6, caption: 'ОНА НЕ ВОЙДЁТ. ПОКА.', dmg: 8 });
            K.ui.toast('ТЫ В ЯДРЕ. ОНА ЖДЁТ СНАРУЖИ. ИЛИ ВНУТРИ. ИЛИ В ТЕБЕ.', 4200);
          }, 700);
        }
      }

      // --- purge: reaching the exit door = escape (auto) ---
      if (g.purgeActive && g.state === 'play') {
        if ((cell.c === 33 || cell.c === 34) && (cell.r === 1 || cell.r === 2)) {
          g.purgeEscape();
        }
      }

      // --- ambient mare hunts (after window scene) ---
      if (g.windowDone && !g.flags.ambientMare && g.journals >= 1 && !g.flags.chaseDone) {
        if (K.game.dread > 0.45) {
          g.flags.ambientMare = true;
          var spot = K.map.SPAWNS.mareAmbient[Math.floor(Math.random() * K.map.SPAWNS.mareAmbient.length)];
          K.mare.show(spot.c, spot.r, {});
          K.mare.startWander(null);
          K.ui.toast('ОНА ГУЛЯЕТ. КАК КОШКА. ТОЛЬКО БОЛЬШЕ. И ЗЛЕЕ.', 3600);
        }
      }
    }
  };

  K.main = main;
  if (typeof globalThis !== 'undefined') globalThis.K = K;
  if (typeof module !== 'undefined' && module.exports) module.exports = K;

  // auto boot
  if (typeof window !== 'undefined') {
    window.addEventListener('DOMContentLoaded', function () { K.main.boot(); });
  }
})();
