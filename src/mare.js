/* KOBYLA HAS WAKEN UP 2 — MARE (Granny-style AI: patrol the house, hear noise, hunt) */
(function () {
  var K = (typeof window !== 'undefined' && window.K) || globalThis.K || {};
  var T = (typeof THREE !== 'undefined') ? THREE : null;

  var M = null;           // model parts (from assets.makeMare)
  var state = 'hidden';   // hidden | scripted | patrol | wander | stalk | investigate | chase | finale
  var pos = { x: 0, z: 0 };
  var target = null;      // {c,r}
  var path = [];
  var speed = 0;
  var animT = 0;
  var visible = false;
  var scripted = null;    // {phase, timer, onDone}
  var rage = false;
  var wanderZone = null;
  var wanderTimer = 0;
  var patrolIndex = 0;
  var patrolTimer = 0;
  var investigateLocker = null;
  var investigateCell = null;
  var investigateTimer = 0;
  var holdTimer = 0;
  var near = false;
  var stompTimer = 0;
  var chaseSpeed = 5.6;
  var resumePatrolTO = null;

  function cellOf() { return K.map.worldToCell(pos.x, pos.z); }

  function dayScale() {
    var d = (K.game && K.game.day) || 1;
    return 1 + (d - 1) * 0.06;
  }

  var mare = {
    get state() { return state; },
    get visible() { return visible; },
    get pos() { return pos; },
    get near() { return near; },
    get rage() { return rage; },
    get group() { return M ? M.root : null; },
    get investigateLockerMesh() { return investigateLocker; },
    get scriptedPhase() { return scripted ? scripted.phase : null; },

    init: function (scene) {
      M = K.assets.makeMare();
      scene.add(M.root);
    },

    show: function (c, r, opts) {
      opts = opts || {};
      var w = K.map.cellToWorld(c, r);
      pos.x = w.x; pos.z = w.z;
      M.root.position.set(pos.x, 0, pos.z);
      M.root.visible = true;
      visible = true;
      rage = !!opts.rage;
      mare.setEyes(rage);
      if (opts.state) { state = opts.state; }
      if (opts.scripted) {
        state = 'scripted';
        scripted = { phase: opts.phase || 'idle', timer: opts.time || 5, onDone: opts.onDone || null, lookAt: opts.lookAt || null };
      }
    },

    hide: function () {
      M.root.visible = false;
      visible = false;
      state = 'hidden';
      scripted = null;
      path = [];
      investigateLocker = null;
      investigateCell = null;
      if (K.audio) K.audio.chaseRumble(false);
    },

    setEyes: function (red) {
      if (!M) return;
      rage = red;
      var col = red ? 0xff1c1c : 0xf4fbff;
      M.eyeMat.color.setHex(col);
      M.glowMat.color.setHex(red ? 0xff2020 : 0x66ccff);
      M.headLight.color.setHex(red ? 0xff3a3a : 0xcfeeff);
      if (red) M.headLight.intensity = 1.0; else M.headLight.intensity = 0.25;
      if (M.jawInner) M.jawInner.visible = red; // bloody maw in rage mode
    },

    // ---------- Granny-style patrol ----------
    startPatrol: function () {
      if (mare.resumePatrolTO) { clearTimeout(mare.resumePatrolTO); mare.resumePatrolTO = null; }
      if (!M) return;
      if (!K.game || K.game.purgeActive || K.game.journals >= 3) {
        // can't patrol now — vanish instead of getting stuck
        state = 'hidden';
        visible = false;
        M.root.visible = false;
        return;
      }
      // nearest route waypoint
      var here = cellOf();
      var best = 0, bestD = 1e9;
      var route = K.map.PATROL_ROUTE;
      for (var i = 0; i < route.length; i++) {
        var d = Math.hypot(route[i].c - here.c, route[i].r - here.r);
        if (d < bestD) { bestD = d; best = i; }
      }
      patrolIndex = best;
      state = 'patrol';
      mare.setEyes(false);
      M.root.visible = true;
      visible = true;
      path = [];
      patrolTimer = 0;
    },

    patrolAfter: function (ms) {
      if (mare.resumePatrolTO) clearTimeout(mare.resumePatrolTO);
      mare.resumePatrolTO = setTimeout(function () {
        if (K.game && K.game.state === 'play' && !mare.visible && K.game.flags.briefingDone &&
            !K.game.purgeActive && K.game.journals < 3 && !K.game.hiding) {
          mare.startPatrol();
        }
      }, ms);
    },

    patrolStep: function (dt) {
      var route = K.map.PATROL_ROUTE;
      if (!route.length) return;
      var here = cellOf();
      var wp = route[patrolIndex];
      var d = Math.hypot(wp.c - here.c, wp.r - here.r);
      if (d < 0.4) {
        patrolIndex = (patrolIndex + 1) % route.length;
        wp = route[patrolIndex];
      }
      var p = K.map.findPath(here.c, here.r, wp.c, wp.r, 300);
      path = p ? p.slice(1) : [];
      mare.followPath(dt, 1.9 * dayScale());
      // she sees you
      var pl = K.game.playerCell();
      if (pl) {
        var dd = Math.hypot(pl.c - here.c, pl.r - here.r);
        var los = K.map.hasLOS(here.c, here.r, pl.c, pl.r);
        if (los && dd < 8 && K.game.state === 'play' && !K.game.hiding) {
          state = 'stalk';
          K.ui.subtitle(K.text.mareLines[Math.floor(Math.random() * K.text.mareLines.length)], 'mare');
          if (K.scares.enabled) K.audio.whisper();
          K.game.addFear(8);
        }
      }
    },

    // ---------- hearing (noise attracts her through walls — like Granny) ----------
    checkNoise: function () {
      var ns = K.game.noises;
      if (!ns || !ns.length) return;
      var here = cellOf();
      var now = performance.now();
      for (var i = 0; i < ns.length; i++) {
        var n = ns[i];
        if (now - n.t > 3000) continue;
        var d = Math.hypot(n.c - here.c, n.r - here.r);
        if (d <= n.radius) {
          mare.toInvestigateCell(n.c, n.r, null);
          return;
        }
      }
    },

    // ---------- wander (legacy fallback) ----------
    startWander: function (zone) {
      state = 'wander';
      wanderZone = zone;
      wanderTimer = 0;
      mare.pickWanderTarget();
    },

    pickWanderTarget: function () {
      for (var tries = 0; tries < 40; tries++) {
        var c = 2 + Math.floor(Math.random() * (K.map.W - 4));
        var r = 2 + Math.floor(Math.random() * (K.map.H - 4));
        if (wanderZone) {
          if (c < wanderZone.x0 || c > wanderZone.x1 || r < wanderZone.y0 || r > wanderZone.y1) continue;
        }
        if (!K.map.isWalkable(c, r)) continue;
        var here = cellOf();
        var p = K.map.findPath(here.c, here.r, c, r, 300);
        if (p) { path = p.slice(1); target = { c: c, r: r }; return; }
      }
      path = [];
    },

    startChase: function (fromCell, toCell, onDone, speed, time) {
      state = 'chase';
      mare.setEyes(true);
      var here = fromCell || cellOf();
      if (fromCell && !visible) {
        // she bursts out — make sure she's actually visible
        var w = K.map.cellToWorld(fromCell.c, fromCell.r);
        pos.x = w.x; pos.z = w.z;
        M.root.position.set(pos.x, 0, pos.z);
        M.root.visible = true;
        visible = true;
      }
      var p = K.map.findPath(here.c, here.r, toCell.c, toCell.r, 900);
      path = p ? p.slice(1) : [];
      target = toCell;
      scripted = { phase: 'chaseScript', timer: time || 25, onDone: onDone };
      chaseSpeed = (speed || 5.6) * dayScale();
      if (K.audio) K.audio.chaseRumble(true);
    },

    update: function (dt) {
      if (!visible || !M) return;
      animT += dt;
      var pl = K.game ? K.game.playerCell() : null;

      // ------- state logic -------
      if (state === 'scripted') {
        if (scripted) {
          scripted.timer -= dt;
          if (scripted.lookAt === 'player') mare.facePlayer();
          if (scripted.phase === 'chaseScript') {
            mare.followPath(dt, chaseSpeed);
            if (scripted.timer <= 0 || mare.pathDone()) {
              if (scripted.onDone) scripted.onDone();
              else mare.hide();
            }
          } else if (scripted.phase === 'stalk') {
            if (pl) {
              var sc = cellOf();
              var sd = Math.hypot(sc.c - pl.c, sc.r - pl.r);
              if (K.game.hiding) {
                if (sd < 5) { mare.toInvestigate(K.game.hidingMesh); }
              } else if (K.game.stareTime > 2.0 && sd < 8) {
                K.scares.chaseScare();
                mare.startChase(null, pl, function () {
                  K.mare.hide();
                  K.ui.toast(K.text.chaseEnd, 4000);
                }, 5.2, 10);
              } else {
                var sp = K.map.findPath(sc.c, sc.r, pl.c, pl.r, 400);
                path = sp ? sp.slice(1) : [];
                mare.followPath(dt, 2.3);
              }
              if (scripted.timer <= 0 && state === 'scripted') {
                if (scripted.onDone) scripted.onDone();
                else mare.hide();
              }
            } else if (scripted.timer <= 0) {
              if (scripted.onDone) scripted.onDone();
              else mare.hide();
            }
          } else if (scripted.timer <= 0) {
            if (scripted.onDone) scripted.onDone();
            else mare.hide();
          }
        }
      } else if (state === 'patrol') {
        mare.checkNoise();
        if (state === 'patrol') mare.patrolStep(dt);
      } else if (state === 'wander') {
        wanderTimer -= dt;
        if (wanderTimer <= 0) { mare.pickWanderTarget(); wanderTimer = 4 + Math.random() * 6; }
        if (path.length) mare.followPath(dt, 1.7);
        else mare.pickWanderTarget();
        if (pl) {
          var pc = pl, mc = cellOf();
          var d = Math.hypot(pc.c - mc.c, pc.r - mc.r);
          var los = K.map.hasLOS(mc.c, mc.r, pc.c, pc.r);
          if (los && d < 9 && K.game.state === 'play' && K.game.dread > 0.35) {
            state = 'stalk';
            K.ui.subtitle(K.text.mareLines[Math.floor(Math.random() * K.text.mareLines.length)], 'mare');
            if (K.scares.enabled) K.audio.whisper();
            K.game.addFear(8);
          }
        }
      } else if (state === 'stalk') {
        if (pl) {
          var pc2 = pl, mc2 = cellOf();
          var d2 = Math.hypot(pc2.c - mc2.c, pc2.r - mc2.r);
          var los2 = K.map.hasLOS(mc2.c, mc2.r, pc2.c, pc2.r);
          if (!los2 || d2 > 16) { state = 'patrol'; mare.setEyes(false); }
          else {
            if (K.game.stareTime > 2.2 && d2 < 7) {
              K.scares.chaseScare();
              mare.startChase(null, pl, null);
            } else {
              var p = K.map.findPath(mc2.c, mc2.r, pc2.c, pc2.r, 400);
              path = p ? p.slice(1) : [];
              mare.followPath(dt, 2.3);
              if (K.game.hiding) { mare.checkPlayerHidden(d2); }
            }
          }
        }
      } else if (state === 'investigate') {
        // target: locker mesh position OR a noise cell
        var tgtW = null;
        if (investigateLocker) {
          tgtW = { x: investigateLocker.position.x, z: investigateLocker.position.z };
        } else if (investigateCell) {
          tgtW = K.map.cellToWorld(investigateCell.c, investigateCell.r);
        }
        if (tgtW) {
          var dxw = tgtW.x - pos.x, dzw = tgtW.z - pos.z;
          var distW = Math.hypot(dxw, dzw);
          if (distW > 0.5) {
            var p2 = K.map.findPath(cellOf().c, cellOf().r, K.map.worldToCell(tgtW.x, tgtW.z).c, K.map.worldToCell(tgtW.x, tgtW.z).r, 400);
            path = p2 ? p2.slice(1) : [];
            mare.followPath(dt, 3.4);
          } else {
            // at the spot: sniff around
            holdTimer -= dt;
            if (holdTimer <= 0) {
              K.scares.lockerRattle();
              if (K.game.hiding && K.game.hidingMesh && K.game.hidingMesh === investigateLocker) {
                K.ui.subtitle(K.text.lockerRattle, 'mare');
                if (K.scares.enabled) K.audio.speak(K.text.scareLocker);
              }
              holdTimer = 2.2;
            }
          }
        }
        investigateTimer -= dt;
        if (investigateTimer <= 0) {
          var wasChaseScript = scripted && scripted.phase === 'chaseScript' && !K.game.hiding;
          investigateLocker = null;
          investigateCell = null;
          if (wasChaseScript) {
            // scripted chase resumes
            state = 'chase';
            var tgt = K.game.playerCell();
            var here = cellOf();
            var pth = K.map.findPath(here.c, here.r, tgt.c, tgt.r, 700);
            path = pth ? pth.slice(1) : [];
            mare.setEyes(true);
            if (K.audio) K.audio.chaseRumble(true);
          } else {
            mare.setEyes(false);
            if (K.game.hiding) K.ui.toast(K.text.lockerPassed);
            mare.startPatrol();
          }
        }
      } else if (state === 'chase') {
        if (scripted && scripted.phase === 'chaseScript') {
          scripted.timer -= dt;
          if (scripted.timer <= 0) {
            if (scripted.onDone) { var od = scripted.onDone; scripted = null; od(); }
            else mare.hide();
          }
        }
        var pc3 = pl, mc4 = cellOf();
        var d4 = Math.hypot(pc3.c - mc4.c, pc3.r - mc4.r);
        if (K.game.hiding) {
          if (K.game.hidingMesh) {
            mare.toInvestigate(K.game.hidingMesh);
          }
        } else {
          var p3 = K.map.findPath(mc4.c, mc4.r, pc3.c, pc3.r, 700);
          path = p3 ? p3.slice(1) : [];
          mare.followPath(dt, chaseSpeed);
          // direct lunge when the path runs out (she's right next to you)
          var pp = K.engine.getPos();
          var wdx = pp.x - pos.x, wdz = pp.z - pos.z;
          var wd = Math.hypot(wdx, wdz);
          if (!path.length && wd > 0.05) {
            var step = chaseSpeed * dt;
            pos.x += (wdx / wd) * step;
            pos.z += (wdz / wd) * step;
            M.root.position.set(pos.x, 0, pos.z);
            M.root.rotation.y = Math.atan2(wdx, wdz);
          }
          // CATCH by world distance (not cell distance — she can't just "push" you)
          if (wd < 1.5) {
            K.game.kill('caught');
          } else if (wd < 2.6) {
            K.engine.setRedTint(0.5);
            K.engine.shake(6);
          } else if (wd < 4) {
            K.engine.setRedTint(0.35);
          }
        }
      } else if (state === 'finale') {
        var fwd = K.map.cellToWorld(36, 20);
        var dx = fwd.x - pos.x, dz = fwd.z - pos.z;
        var dist = Math.hypot(dx, dz);
        if (dist > 0.4) {
          pos.x += dx / dist * dt * 1.4;
          pos.z += dz / dist * dt * 1.4;
        }
        M.root.position.set(pos.x, 0, pos.z);
        var pc4 = pl;
        if (pc4) {
          var pw = K.map.cellToWorld(pc4.c, pc4.r);
          M.root.rotation.y = Math.atan2(pw.x - pos.x, pw.z - pos.z);
        } else {
          mare.facePlayer();
        }
      }

      // ------- ambient near check -------
      if (pl) {
        var mp = cellOf();
        near = Math.hypot(mp.c - pl.c, mp.r - pl.r) < 4.5 && visible;
      } else near = false;

      // ------- animation -------
      mare.animate(dt);

      // ------- sounds -------
      if ((state === 'chase' || (scripted && scripted.phase === 'chaseScript')) && K.scares.enabled) {
        stompTimer -= dt;
        if (stompTimer <= 0) {
          var plw = K.engine.getPos();
          var distS = Math.hypot(plw.x - pos.x, plw.z - pos.z);
          K.audio.gallop(distS);
          stompTimer = 0.21;
        }
      }
    },

    followPath: function (dt, spd) {
      speed = spd;
      if (path.length) {
        var next = path[0];
        var w = K.map.cellToWorld(next.c, next.r);
        var dx = w.x - pos.x, dz = w.z - pos.z;
        var d = Math.hypot(dx, dz);
        var step = spd * dt;
        if (d <= step) {
          pos.x = w.x; pos.z = w.z;
          path.shift();
        } else {
          pos.x += dx / d * step;
          pos.z += dz / d * step;
        }
        M.root.rotation.y = Math.atan2(dx, dz);
      } else {
        speed = 0;
      }
      M.root.position.set(pos.x, 0, pos.z);
    },

    pathDone: function () { return path.length === 0; },

    toInvestigate: function (lockerMesh) {
      mare.toInvestigateCell(null, null, lockerMesh);
    },

    toInvestigateCell: function (c, r, lockerMesh) {
      investigateLocker = lockerMesh || null;
      investigateCell = (c !== null && c !== undefined) ? { c: c, r: r } : null;
      investigateTimer = 7;
      holdTimer = 0.8;
      state = 'investigate';
      scripted = null;
      mare.setEyes(false);
      path = [];
      if (K.audio) K.audio.chaseRumble(false);
    },

    checkPlayerHidden: function (d) {
      if (d < 4 && K.game.hiding) {
        mare.toInvestigate(K.game.hidingMesh);
      }
    },

    animate: function (dt) {
      var moving = speed > 0.3;
      var isGallop = (state === 'chase' || (scripted && scripted.phase === 'chaseScript'));
      var amp = 0;
      var freq = 1;
      if (moving) {
        if (isGallop) { amp = 0.85; freq = 11; }
        else if (state === 'stalk' || state === 'investigate') { amp = 0.34; freq = 3.4; }
        else { amp = 0.28; freq = 2.6; }
      } else {
        amp = 0.05; freq = 1.2;
      }
      for (var i = 0; i < M.legs.length; i++) {
        var leg = M.legs[i];
        var ph = leg.phase + animT * freq;
        var swing = Math.sin(ph) * amp;
        leg.group.rotation.x = swing;
        leg.lower.rotation.x = Math.max(0, Math.sin(ph + Math.PI / 2)) * amp * 0.9 - (moving ? 0.18 : 0);
      }
      if (isGallop && moving) {
        var stride = Math.abs(Math.sin(animT * freq));
        M.root.position.y = stride * 0.12;
        M.root.rotation.x = Math.sin(animT * freq) * 0.07;
      } else {
        M.root.position.y = Math.abs(Math.sin(animT * 1.5)) * 0.03;
        M.root.rotation.x = Math.sin(animT * 1.2) * 0.02;
      }
      M.head.position.y = (isGallop ? -0.04 : 0) + Math.sin(animT * freq * 0.5) * (isGallop ? 0.06 : 0.02);
      M.head.rotation.x = (isGallop ? 0.22 : 0) + Math.sin(animT * freq) * (isGallop ? 0.12 : 0.02);
      M.head.rotation.y = Math.sin(animT * 0.8) * 0.06;
      M.neck.rotation.x = -0.55 + (isGallop ? 0.16 : 0) + Math.sin(animT * freq * 0.5) * (isGallop ? 0.06 : 0.03);
      var jawOpen = rage || isGallop;
      M.jaw.rotation.x = jawOpen ? 0.5 + Math.sin(animT * 8) * 0.18 : 0;
      M.tail.rotation.y = Math.sin(animT * (isGallop ? 6 : 2.2)) * (isGallop ? 0.5 : 0.25);
      M.tail.rotation.x = (isGallop ? -0.3 : 0) + Math.sin(animT * 1.7) * 0.1;
      for (var t = 0; t < M.tendrils.length; t++) {
        M.tendrils[t].rotation.z = Math.sin(animT * 2 + t * 1.3) * 0.35;
      }
      var pulse = 0.8 + Math.sin(animT * 5) * 0.2;
      M.glowMat.opacity = 0.5 + pulse * 0.5;
      M.headLight.intensity = (rage ? 1.0 : 0.25) * (0.75 + pulse * 0.25);
    },

    facePlayer: function () {
      var pl = K.engine.getPos();
      M.root.rotation.y = Math.atan2(pl.x - pos.x, pl.z - pos.z);
    }
  };

  K.mare = mare;
  if (typeof globalThis !== 'undefined') globalThis.K = K;
  if (typeof module !== 'undefined' && module.exports) module.exports = K;
})();
