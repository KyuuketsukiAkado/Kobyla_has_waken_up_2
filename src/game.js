/* KOBYLA HAS WAKEN UP 2 — GAME (state, sanity/fear, interactions, objectives, endings) */
(function () {
  var K = (typeof window !== 'undefined' && window.K) || globalThis.K || {};

  var game = {
    state: 'boot',      // boot | play | paused | dialog | death | ending | cinematic
    name: '',
    sanity: 100,
    fear: 0,
    dread: 0.15,
    stamina: 100,
    maxStamina: 100,
    sprinting: false,
    journals: 0,
    objective: '',
    journalDone: { 1: false, 2: false, 3: false },
    flags: {},
    stareTime: 0,
    hiding: false,
    hidingMesh: null,
    hidingSafeTimer: 0,
    checkpoint: { c: 5, r: 4, yaw: Math.PI, journals: 0, flags: {} },
    deaths: 0,
    stats: { scares: 0, turns: 0, hides: 0 },
    purgeTimer: 0,
    purgeActive: false,
    introDone: false,
    windowDone: false,
    chaseDone: false,
    finaleDone: false,
    mareOut: false,
    ambientTickAcc: 0,
    huntTimer: 20,
    lastCell: null,
    lastZone: null,
    // Granny-style
    day: 1,
    noises: [],
    noiseTimer: 0,
    chaseHintTimer: 0,
    exitLocks: 3,

    reset: function () {
      game.sanity = 100; game.fear = 0; game.dread = 0.15;
      game.stamina = 100; game.journals = 0;
      game.journalDone = { 1: false, 2: false, 3: false };
      game.flags = {};
      game.stareTime = 0; game.hiding = false; game.hidingMesh = null;
      game.deaths = 0;
      game.stats = { scares: 0, turns: 0, hides: 0 };
      game.purgeTimer = 0; game.purgeActive = false;
      game.introDone = false; game.windowDone = false; game.chaseDone = false;
      game.finaleDone = false; game.mareOut = false;
      game.lastCell = null; game.lastZone = null;
      game.day = 1;
      game.noises = [];
      game.noiseTimer = 0;
      game.chaseHintTimer = 0;
      game.exitLocks = 3;
      K.scares.reset();
      K.audio.setHeartbeat(0.9, false);
    },

    playerCell: function () {
      var p = K.engine.getPos();
      return K.map.worldToCell(p.x, p.z);
    },

    start: function () {
      game.reset();
      game.state = 'play';
      game.objective = K.text.objStart;
      game.setTarget(6, 4, 'ТЕРМИНАЛ С БРИФИНГОМ');
      var sp = K.map.SPAWNS.player;
      var w = K.map.cellToWorld(sp.c, sp.r);
      K.engine.setPos(w.x, w.z);
      K.engine.setYaw(sp.yaw);
      game.checkpoint = { c: sp.c, r: sp.r, yaw: sp.yaw, journals: 0, flags: {} };
      K.mare.hide();
      K.ui.hideBoot();
      K.ui.showZone(K.text.zoneReception);
      K.ui.updateHud();
      K.engine.requestLock();
      // tutorial
      setTimeout(function () {
        if (game.state === 'play') {
          K.ui.toast('СТРЕЛКА ВВЕРХУ УКАЗЫВАЕТ НА ЦЕЛЬ. ИДИ К ТЕРМИНАЛУ С БРИФИНГОМ.', 5200);
        }
      }, 1800);
    },

    // ---------- objectives ----------
    setTarget: function (c, r, label) {
      game.targetCell = { c: c, r: r };
      game.targetLabel = label;
      game.targetChanged = true;
    },
    getTargetWorld: function () {
      if (!game.targetCell) return null;
      var w = K.map.cellToWorld(game.targetCell.c, game.targetCell.r);
      return w;
    },

    // ---------- Granny-style noise (she HEARS you through walls) ----------
    emitNoise: function (cell, radius) {
      game.noises.push({ c: cell.c, r: cell.r, radius: radius, t: performance.now() });
      if (game.noises.length > 12) game.noises.shift();
    },
    pruneNoises: function () {
      var now = performance.now();
      game.noises = game.noises.filter(function (n) { return now - n.t < 3000; });
    },

    respawn: function () {
      var cp = game.checkpoint;
      var w = K.map.cellToWorld(cp.c, cp.r);
      K.engine.setPos(w.x, w.z);
      K.engine.setYaw(cp.yaw);
      game.sanity = Math.max(game.sanity, 70);
      game.fear = 0;
      game.state = 'play';
      game.hiding = false; game.hidingMesh = null;
      K.mare.hide();
      K.mare.setEyes(false);
      K.ui.hideDeath();
      K.audio.setHeartbeat(0.9, false);
      K.engine.requestLock();
      K.ui.updateHud();
    },

    // ---------- stats ----------
    addSanity: function (d) {
      game.sanity = Math.max(0, Math.min(100, game.sanity + d));
      if (game.sanity <= 0 && game.state === 'play') {
        game.kill('sanity');
      }
    },
    addFear: function (d) {
      game.fear = Math.max(0, Math.min(100, game.fear + d));
    },
    onScare: function () {
      game.stats.scares++;
      game.addFear(14);
    },

    // ---------- dread ----------
    updateDread: function () {
      var base = 0.15 + game.journals * 0.12;
      var san = (100 - game.sanity) / 100 * 0.25;
      var time = Math.min(0.2, game.timeSinceStart * 0.004);
      var dist = 0;
      var pc = game.playerCell();
      var coreDist = Math.hypot(pc.c - 36, pc.r - 18);
      dist = Math.max(0, 0.3 - coreDist * 0.008);
      game.dread = Math.min(1, base + san + time + dist);
      K.audio.setDread(game.dread);
      var hb = game.dread > 0.25;
      K.audio.setHeartbeat(0.9 + game.fear / 100 * 1.1, hb);
    },

    // ---------- update ----------
    update: function (dt) {
      if (game.state !== 'play') return;
      game.timeSinceStart = (game.timeSinceStart || 0) + dt;
      game.ambientTickAcc += dt;

      // stamina
      if (K.engine.isKey('ShiftLeft')) {
        if (game.stamina > 0) { game.stamina -= dt * 8; game.sprinting = true; }
        else game.sprinting = false;
      } else {
        game.stamina = Math.min(game.maxStamina, game.stamina + dt * 16);
        game.sprinting = false;
      }

      // sprinting makes NOISE — she hears it through the walls (Granny!)
      if (game.sprinting) {
        game.noiseTimer -= dt;
        if (game.noiseTimer <= 0) {
          game.noiseTimer = 0.55;
          var spCell = game.playerCell();
          game.emitNoise(spCell, 8);
          if (K.audio) K.audio.footstep(true);
        }
      } else {
        game.noiseTimer = 0;
      }
      game.pruneNoises();

      // fear decay
      game.fear = Math.max(0, game.fear - dt * 6);
      // stare timer
      if (K.mare.visible) {
        var mp = K.mare.pos;
        var pp = K.engine.getPos();
        var d = Math.hypot(mp.x - pp.x, mp.z - pp.z);
        var facing = game.facingMare();
        if (facing && d < 10) {
          game.stareTime += dt;
          game.addFear(dt * 10);
          game.addSanity(-dt * 1.2);
        } else {
          game.stareTime = Math.max(0, game.stareTime - dt * 2);
        }
      } else {
        game.stareTime = Math.max(0, game.stareTime - dt * 2);
      }

      // hiding
      if (game.hiding) {
        game.hidingSafeTimer -= dt;
        if (K.engine.consumeE()) {
          // exit locker (risky if mare near)
          var mareNear = K.mare.visible && Math.hypot(K.mare.pos.x - K.engine.getPos().x, K.mare.pos.z - K.engine.getPos().z) < 6;
          game.exitLocker(mareNear);
        }
      }

      // purge timer
      if (game.purgeActive) {
        game.purgeTimer -= dt;
        var el = document.getElementById('purgeTimer');
        el.textContent = K.text.purgeTip.replace('{t}', Math.ceil(game.purgeTimer));
        if (game.purgeTimer <= 0) {
          K.game.kill('purgeTime');
        }
      }

      // zone detection
      var cell = game.playerCell();
      if (!game.lastCell || cell.c !== game.lastCell.c || cell.r !== game.lastCell.r) {
        game.lastCell = cell;
        var z = K.map.zoneAt(cell.c, cell.r);
        if (z && z.name !== game.lastZone) {
          game.lastZone = z.name;
          K.ui.showZone(K.text[z.name]);
          game.onZoneEnter(z);
        }
        // dark room proximity (any cell row 22-24, cols 26-29 -> corridor B window area handled by zone)
      }

      // ambient scares
      K.scares.ambientTick(dt);

      // repeatable ambient mare hunts (after the window scene)
      if (game.windowDone && game.journals >= 1 && !K.mare.visible && game.state === 'play') {
        game.huntTimer -= dt;
        if (game.huntTimer <= 0) {
          game.huntTimer = 30 + Math.random() * 35;
          var hz = K.map.zoneAt(cell.c, cell.r);
          if (hz && (hz.id === 'corridorB' || hz.id === 'corridorA') && game.dread > 0.35) {
            var spot = K.map.SPAWNS.mareAmbient[Math.floor(Math.random() * K.map.SPAWNS.mareAmbient.length)];
            K.mare.show(spot.c, spot.r, {});
            K.mare.startWander(null);
            K.ui.toast('ОНА ГУЛЯЕТ. КАК КОШКА. ТОЛЬКО БОЛЬШЕ. И ЗЛЕЕ.', 3200);
          }
        }
      }

      // fakeOS once mid game
      if (game.journals >= 2 && !game.flags.fakeOsDone && game.state === 'play') {
        game.flags.fakeOsDone = true;
        setTimeout(function () { K.scares.fakeSystemOnce(); }, 2500);
      }

      // interaction
      game.interactionTick();

      // chase escape hints: when she's chasing and a hide spot is near — SAY SO
      if (K.mare.visible && (K.mare.state === 'chase' || (K.mare.state === 'scripted' && K.mare.scriptedPhase === 'chaseScript')) && !game.hiding) {
        game.chaseHintTimer -= dt;
        var pp = K.engine.getPos();
        var nearHide = null;
        for (var hi = 0; hi < K.map.interactMeshes.length; hi++) {
          var ho = K.map.interactMeshes[hi];
          var hk = ho.userData && ho.userData.kind;
          if (hk === 'locker' || hk === 'bed') {
            var hd = Math.hypot(ho.position.x - pp.x, ho.position.z - pp.z);
            if (hd < 4.5) { nearHide = ho; break; }
          }
        }
        if (nearHide && game.chaseHintTimer <= 0) {
          game.chaseHintTimer = 5;
          var hint = nearHide.userData.kind === 'bed' ? K.text.hideHintBed : K.text.hideHintLocker;
          K.ui.toast(hint, 2800);
        }
      } else {
        game.chaseHintTimer = 0;
      }

      game.updateDread();
      game.updateHudState();
    },

    facingMare: function () {
      var mp = K.mare.pos;
      var pp = K.engine.getPos();
      var dir = K.engine.getForward();
      var dx = mp.x - pp.x, dz = mp.z - pp.z;
      var d = Math.hypot(dx, dz) || 1;
      var dot = (dx / d) * dir.x + (dz / d) * dir.z;
      return dot > 0.82;
    },

    onZoneEnter: function (z) {
      if (z.id === 'corridorA' && !game.introDone) {
        game.introDone = true;
        setTimeout(function () { K.scares.introScare(); }, 500);
      }
      if (z.id === 'corridorB' && !game.windowDone && game.journals >= 1) {
        game.windowDone = true;
        setTimeout(function () { K.scares.windowScare(); }, 900);
      }
      // stalk episode: after journal 1, she creeps down corridor A
      if (z.id === 'corridorA' && game.journals >= 1 && !game.flags.stalkDone && !game.flags.chaseDone) {
        game.flags.stalkDone = true;
        setTimeout(function () {
          if (game.state !== 'play' || game.flags.chaseDone) return;
          K.mare.show(10, 18, { scripted: true, phase: 'stalk', time: 16, lookAt: 'player' });
          K.mare.setEyes(false);
          K.ui.subtitle(K.text.stalkSub, 'mare', 4200);
          K.audio.whisper();
          K.ui.toast(K.text.stalkTip, 4200);
        }, 1200);
      }
    },

    interactionTick: function () {
      var hit = K.engine.scanInteract(2.4);
      if (!hit) { K.ui.setPrompt(null); return; }
      var ud = hit.userData || {};
      var kind = ud.kind;
      if (!kind) { K.ui.setPrompt(null); return; }
      if (!game.hiding && K.engine.consumeE()) {
        game.onInteract(hit);
      }

      // prompt text
      switch (kind) {
        case 'briefing': K.ui.setPrompt(K.text.promptBriefing); break;
        case 'journal': K.ui.setPrompt(K.text.promptJournal); break;
        case 'locker': K.ui.setPrompt(game.hiding ? K.text.promptExitLocker : K.text.promptLocker); break;
        case 'bed': K.ui.setPrompt(game.hiding ? K.text.promptExitLocker : K.text.promptBed); break;
        case 'mirror': K.ui.setPrompt(K.text.promptMirror); break;
        case 'teddy': K.ui.setPrompt(K.text.promptTeddy); break;
        case 'poster': K.ui.setPrompt(K.text.promptPoster); break;
        case 'pedestal': K.ui.setPrompt(game.finaleDone ? '' : K.text.promptCore); break;
        case 'exitdoor':
          if (game.purgeActive || game.flags.purgeReady) K.ui.setPrompt(K.text.promptExitDoor);
          else if (game.exitLocks <= 0) K.ui.setPrompt(K.text.promptExitOpen);
          else K.ui.setPrompt(K.text.promptExitLocks.replace('{n}', game.exitLocks));
          break;
        case 'door':
          K.ui.setPrompt(ud.locked ? K.text.promptLocked : K.text.promptDoor);
          break;
        default: K.ui.setPrompt(null);
      }
    },

    onInteract: function (mesh) {
      var ud = mesh.userData;
      switch (ud.kind) {
        case 'briefing': {
          K.engine.exitLock();
          game.state = 'dialog';
          var lines = K.text.briefing.map(function (l) { return l.replace('{name}', game.name || 'стажёр'); });
          K.ui.showDialog({
            title: K.text.briefingTitle,
            lines: lines,
            accept: { label: K.text.briefingAccept, cb: function () {
              game.state = 'play';
              game.objective = K.text.objJ1;
              game.setTarget(21, 6, 'ЖУРНАЛ №1');
              game.flags.briefingDone = true;
              K.ui.updateHud();
              K.engine.requestLock();
              // Granny-style: she starts patrolling the house NOW
              setTimeout(function () {
                if (game.state === 'play' && game.flags.briefingDone) {
                  K.mare.startPatrol();
                  K.ui.toast(K.text.patrolStart, 5200);
                }
              }, 1400);
            } }
          });
          K.audio.ui();
          break;
        }
        case 'journal': {
          K.engine.exitLock();
          game.state = 'dialog';
          var idx = ud.idx;
          var data = {
            1: { title: K.text.journal1Title, lines: K.text.journal1 },
            2: { title: K.text.journal2Title, lines: K.text.journal2 },
            3: { title: K.text.journal3Title, lines: K.text.journal3 }
          }[idx];
          K.ui.showDialog({
            title: data.title,
            lines: data.lines,
            accept: { label: 'ЗАБРАТЬ ЖУРНАЛ', cb: function () {
              game.collectJournal(idx);
              game.state = 'play';
              K.engine.requestLock();
            } }
          });
          K.audio.ui();
          break;
        }
        case 'locker': {
          if (!game.hiding) {
            game.enterLocker(mesh);
          }
          break;
        }
        case 'bed': {
          if (!game.hiding) {
            game.enterLocker(mesh, true);
          }
          break;
        }
        case 'mirror': {
          game.state = 'cinematic';
          K.ui.setPrompt(null);
          K.scares.mirrorScare();
          setTimeout(function () { if (game.state === 'cinematic') game.state = 'play'; }, 6500);
          break;
        }
        case 'teddy': {
          K.audio.journal();
          game.addSanity(8);
          K.ui.subtitle(K.text.teddyText, null, 3400);
          K.ui.toast('РАССУДОК +8', 1800);
          mesh.userData.active = false;
          break;
        }
        case 'poster': {
          K.ui.subtitle(ud.text.replace(/\n/g, ' · '), null, 3600);
          K.audio.ui();
          break;
        }
        case 'pedestal': {
          if (game.finaleDone) break;
          K.engine.exitLock();
          game.state = 'dialog';
          // mare enters core for the finale
          K.mare.show(K.map.SPAWNS.mareCore.c, K.map.SPAWNS.mareCore.r, { state: 'finale' });
          K.mare.setEyes(false);
          game.finaleDone = true;
          setTimeout(function () {
            K.ui.showFinaleDialog();
          }, 1200);
          K.audio.ui();
          break;
        }
        case 'door': {
          if (ud.locked) {
            if (game.journals >= 3) {
              game.openDoor(ud.prop);
              K.ui.toast('ДВЕРЬ ОТКРЫТА. ОНА ЖДЁТ ВНУТРИ. ИЛИ СНАРУЖИ. СЛОЖНО СКАЗАТЬ.');
            } else {
              K.audio.ui();
              K.ui.toast(K.text.promptLocked, 2000);
            }
          } else {
            K.audio.door();
            K.ui.toast('ДВЕРЬ УЖЕ ОТКРЫТА.', 1200);
          }
          break;
        }
        case 'exitdoor': {
          if (game.purgeActive || game.flags.purgeReady) {
            game.purgeEscape();
          } else if (game.exitLocks <= 0) {
            // Granny-style escape: just leave
            game.doEnding('escape');
          } else {
            K.ui.toast(K.text.promptExitLocks.replace('{n}', game.exitLocks), 2400);
            K.audio.ui();
          }
          break;
        }
      }
    },

    openDoor: function (prop) {
      if (!prop) return;
      prop.locked = false;
      if (prop.mesh) {
        prop.mesh.userData.locked = false;
        // remove panel + collider
        var panel = prop.mesh.userData.panel;
        if (panel) panel.visible = false;
        if (prop.collider) K.engine.removeCollider(prop.collider.minX, prop.collider.maxX, prop.collider.minZ, prop.collider.maxZ);
      }
      K.audio.door();
    },

    collectJournal: function (idx) {
      if (game.journalDone[idx]) return;
      game.journalDone[idx] = true;
      game.journals++;
      game.addSanity(10);
      K.audio.journal();
      // journal pickup is LOUD — she hears it across the house
      var c = game.playerCell();
      game.emitNoise(c, 13);
      // remove one padlock from the exit door (Granny: 3 locks)
      if (game.exitLocks > 0) {
        game.exitLocks--;
        K.ui.toast(K.text.lockRemoved.replace('{n}', game.exitLocks), 2600);
        var exitProp = K.map.props.find(function (p) { return p.type === 'exitdoor'; });
        if (exitProp && exitProp.mesh && exitProp.mesh.userData.locks) {
          var lockMesh = exitProp.mesh.userData.locks[game.exitLocks];
          if (lockMesh) lockMesh.visible = false;
        }
        K.audio.door();
      }
      if (idx === 1) { game.objective = K.text.objJ2; game.setTarget(21, 14, 'ЖУРНАЛ №2'); K.scares.labScare(); }
      if (idx === 2) { game.objective = K.text.objJ3; game.setTarget(6, 27, 'ЖУРНАЛ №3'); }
      if (idx === 3) {
        game.objective = K.text.objCore;
        game.setTarget(36, 18, 'ЯДРО');
        K.ui.toast('ЗАМКИ СНЯТЫ. ВЫХОД ОТКРЫТ. МОЖНО СБЕЖАТЬ. ИЛИ ПОДПИСАТЬ АКТ.', 4200);
        game.checkpoint = { c: 6, r: 27, yaw: Math.PI, journals: 3, flags: game.flags };
        // unlock core door
        var doorProp = K.map.DOOR_PROPS['36,21'];
        if (doorProp) game.openDoor(doorProp);
        // scripted chase: mare appears when player returns to corridor B
      }
      K.ui.updateHud();
    },

    enterLocker: function (mesh, isBed) {
      game.hiding = true;
      game.hidingMesh = mesh;
      game.hidingSafeTimer = 0;
      game.stats.hides++;
      K.audio.locker(true);
      K.engine.setDark(isBed ? 0.7 : 0.6);
      K.ui.subtitle(isBed ? K.text.bedHeld : K.text.lockerHeld, null, 2200);
      setTimeout(function () {
        if (game.hiding) K.ui.subtitle(K.text.lockerTip, null, 2400);
      }, 2400);
      K.ui.setPrompt(K.text.promptExitLocker);
      // hiding makes a small noise too
      var c = game.playerCell();
      game.emitNoise(c, 7);
    },

    exitLocker: function (mareNear) {
      var locker = game.hidingMesh;
      game.hiding = false;
      game.hidingMesh = null;
      K.audio.locker(false);
      K.engine.setDark(0);
      K.ui.setPrompt(null);
      // if the mare is investigating THIS locker — she catches you instantly
      if (K.mare.state === 'investigate' && K.mare.investigateLockerMesh === locker) {
        K.game.kill('caught');
        return;
      }
      if (mareNear) {
        K.game.kill('caught');
      }
    },

    // ---------- kill / Granny-style "wake up next day" ----------
    kill: function (reason) {
      if (game.state !== 'play') return;
      if (reason === 'caught' && !game.purgeActive) {
        game.wakeDay();
        return;
      }
      game.state = 'death';
      game.deaths++;
      K.engine.exitLock();
      K.audio.stopSpeech();
      if (reason === 'sanity') {
        K.ui.showDeath(K.text.deathSanity, K.text.deathSanity2);
      } else if (reason === 'purgeTime') {
        K.ui.showDeath('ВРЕМЯ ВЫШЛО.', 'БУНКЕР ЗАКРЫЛСЯ. ВМЕСТЕ С ТОБОЙ.');
      } else if (game.purgeActive) {
        K.ui.showDeath(K.text.deathPurge, 'ОНА ОТНЕСЛА ТЕБЯ К ЯДРУ. ТЫ — НОВЫЙ ЭКСПОНАТ.');
      } else {
        K.ui.showDeath(K.text.deathCaught, K.text.deathCaught2);
        if (K.scares.enabled) {
          setTimeout(function () { K.scares.barrage({ n: 3, interval: 160, caption: 'ОНА ТЕБЯ ЗАПОМНИЛА.', dmg: 0 }); }, 300);
        }
      }
      K.audio.setHeartbeat(0.9, false);
      K.audio.boom && K.audio.stinger();
    },

    // Granny: she catches you → CAUGHT screen → you wake up next day, she's angrier
    wakeDay: function () {
      game.day++;
      game.deaths++;
      game.state = 'cinematic';
      K.mare.hide();
      K.engine.exitLock();
      K.audio.stopSpeech();
      K.audio.setHeartbeat(0.9, false);
      K.audio.stinger();
      K.engine.shake(14);
      K.engine.setRedTint(0.5);
      // death barrage so you KNOW you got caught
      if (K.scares.enabled) {
        setTimeout(function () {
          K.scares.barrage({ n: 3, interval: 150, caption: 'ОНА ПОЙМАЛА ТЕБЯ.', dmg: 0, hold: 800 });
        }, 250);
      }
      setTimeout(function () {
        K.engine.setRedTint(0);
        K.ui.showCaught(game.day);
      }, 1900);
    },

    continueAfterCaught: function () {
      game.state = 'play';
      var cp = game.checkpoint;
      var w = K.map.cellToWorld(cp.c, cp.r);
      K.engine.setPos(w.x, w.z);
      K.engine.setYaw(cp.yaw);
      game.hiding = false; game.hidingMesh = null;
      game.sanity = Math.max(game.sanity - 12, 8);
      game.fear = 0;
      K.engine.setDark(0);
      K.engine.setRedTint(0);
      K.ui.hideCaught();
      K.ui.toast(K.text.dayWoke.replace('{n}', game.day), 4600);
      K.ui.subtitle(K.text.dayWokeSub, 'mare', 4000);
      K.engine.requestLock();
      K.ui.updateHud();
      // she resumes her patrol quickly, angrier and faster
      setTimeout(function () {
        if (game.state === 'play' && !K.mare.visible && game.flags.briefingDone) K.mare.startPatrol();
      }, 3000);
    },

    // ---------- endings ----------
    doEnding: function (kind) {
      K.audio.setHeartbeat(0.9, false);
      if (kind === 'purge') {
        // purge is REAL gameplay: back to 'play'
        game.state = 'play';
        K.mare.hide();
        game.startPurge();
        return;
      }
      if (kind === 'escape') {
        // Granny-style: you just ran out the door
        game.state = 'cinematic';
        K.mare.hide();
        K.engine.exitLock();
        K.engine.setDark(1);
        K.audio.boom();
        K.engine.shake(20);
        setTimeout(function () {
          K.engine.setDark(0);
          var stats = K.text.endStats
            .replace('{scares}', game.stats.scares)
            .replace('{turns}', game.stats.turns)
            .replace('{hides}', game.stats.hides)
            .replace('{deaths}', game.deaths)
            .replace('{days}', game.day);
          K.ui.showEnding(K.text.endEscapeTitle, K.text.endEscape, K.text.endEscapeLine, stats, '#9fd8ff');
          K.ui.toast(K.text.endAfter, 6000);
        }, 2200);
        return;
      }
      game.state = 'cinematic';
      K.mare.hide();
      if (kind === 'audit') {
        K.engine.setDark(1);
        K.audio.spark();
        setTimeout(function () {
          K.engine.setDark(0);
          var stats = K.text.endStats
            .replace('{scares}', game.stats.scares)
            .replace('{turns}', game.stats.turns)
            .replace('{hides}', game.stats.hides)
            .replace('{deaths}', game.deaths)
            .replace('{days}', game.day);
          K.ui.showEnding(K.text.endAuditTitle, K.text.endAudit, K.text.endAuditLine, stats, '#9fd8ff');
          K.ui.toast(K.text.endAfter, 6000);
        }, 1800);
      } else if (kind === 'hack') {
        K.engine.glitch(0.8);
        K.audio.journal();
        setTimeout(function () {
          var stats = K.text.endStats
            .replace('{scares}', game.stats.scares)
            .replace('{turns}', game.stats.turns)
            .replace('{hides}', game.stats.hides)
            .replace('{deaths}', game.deaths)
            .replace('{days}', game.day);
          K.ui.showEnding(K.text.endHackTitle, K.text.endHack, K.text.endHackLine, stats, '#3ddc6e');
          K.ui.toast(K.text.endAfter, 6000);
        }, 2200);
      } else if (kind === 'purge') {
        game.startPurge();
      }
    },

    startPurge: function () {
      // alarm, red lights, chase to exit
      K.audio.alarm(true);
      K.audio.boom();
      K.engine.setRedTint(0.6);
      K.engine.shake(10);
      game.purgeActive = true;
      game.purgeTimer = 30;
      game.flags.purgeReady = true;
      game.objective = K.text.purgeTip.replace('{t}', 30);
      game.setTarget(33, 1, 'ВЫХОД · БЕГИ!');
      var el = document.getElementById('purgeTimer');
      el.style.display = 'block';
      K.ui.subtitle(K.text.scareFinal2, 'mare', 3600);
      if (K.scares.enabled) K.audio.speak(K.text.scareChase);
      // she rises right behind the player in the core — run, стажёр, run
      setTimeout(function () {
        if (game.state !== 'play') return;
        K.mare.show(36, 20, { scripted: true, phase: 'idle', time: 1.3, lookAt: 'player' });
        K.mare.setEyes(true);
        // fullscreen maw as she rises
        K.scares.doScare({ face: 'jaw', caption: 'ОНА ВСТАЛА.', dmg: 6, hold: 600, silent: true });
        setTimeout(function () {
          if (game.purgeActive) {
            K.scares.chaseScare();
            K.mare.startChase({ c: 36, r: 20 }, game.playerCell(), null, 6.2);
          }
        }, 1300);
      }, 1800);
    },

    purgeEscape: function () {
      // reached exit door
      game.state = 'cinematic';
      K.audio.boom();
      K.engine.flashScreen('255,255,255', 1);
      K.engine.shake(30);
      K.mare.hide();
      document.getElementById('purgeTimer').style.display = 'none';
      setTimeout(function () {
        var stats = K.text.endStats
          .replace('{scares}', game.stats.scares)
          .replace('{turns}', game.stats.turns)
          .replace('{hides}', game.stats.hides)
          .replace('{deaths}', game.deaths)
          .replace('{days}', game.day);
        K.ui.showEnding(K.text.endPurgeTitle, K.text.endPurge, K.text.endPurgeLine, stats, '#e85a3a');
        K.ui.toast(K.text.endAfter, 6000);
      }, 2600);
    },

    updateHudState: function () {
      K.ui.updateHud();
    },

    markTurn: function () {
      game.stats.turns++;
      if (game.stats.turns === 3 && !game.flags.turnToast) {
        game.flags.turnToast = true;
        K.ui.toast(K.text.toasts[5].replace('{n}', game.stats.turns), 4000);
      }
    }
  };

  K.game = game;
  if (typeof globalThis !== 'undefined') globalThis.K = K;
  if (typeof module !== 'undefined' && module.exports) module.exports = K;
})();
