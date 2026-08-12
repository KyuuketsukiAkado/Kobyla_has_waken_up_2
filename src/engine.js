/* KOBYLA HAS WAKEN UP 2 — ENGINE (three.js, pixel-render, fps controls, post fx) */
(function () {
  var K = (typeof window !== 'undefined' && window.K) || globalThis.K || {};
  var T = THREE;

  var VIEW_W = 384, VIEW_H = 216; // pixel resolution target (16:9)
  var renderer, scene, camera;
  var renderCanvas, dispCanvas, dispCtx, glitchCanvas, glitchCtx;
  var flashlight, flashTarget;

  var keys = {};
  var yaw = 0, pitch = 0;
  var mouseDown = false;
  var locked = false;
  var everLocked = false;
  var fallbackLook = false; // pointer lock unavailable (e.g. sandboxed iframe) → drag-look
  var lockAttemptTimer = null;
  var ePressed = false, ePressedAt = 0;

  var post = { glitch: 0, flash: 0, flashColor: '255,255,255', dark: 0, red: 0, shake: 0, staticN: 0 };
  var pos = new T.Vector3(11, 1.6, 9);
  var vel = new T.Vector3();
  var radius = 0.34;
  var bobPhase = 0, footTimer = 0;
  var colliders = [];   // {minX,maxX,minZ,maxZ}
  var circles = [];     // {x,z,r} prop colliders
  var blockedCells = {}; // "c,r" -> true (prop obstacles for nav)
  var cellSize = 2;

  function colToWorld(c, r) { return { x: (c + 0.5) * cellSize, z: (r + 0.5) * cellSize }; }
  function worldToCol(x, z) { return { c: Math.floor(x / cellSize), r: Math.floor(z / cellSize) }; }

  var engine = {
    VIEW_W: VIEW_W, VIEW_H: VIEW_H, cellSize: cellSize,
    colToWorld: colToWorld, worldToCol: worldToCol,

    init: function () {
      renderCanvas = document.createElement('canvas');
      renderCanvas.width = VIEW_W; renderCanvas.height = VIEW_H;
      renderer = new T.WebGLRenderer({ canvas: renderCanvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
      renderer.setPixelRatio(1);
      renderer.setSize(VIEW_W, VIEW_H, false);
      renderer.outputEncoding = T.sRGBEncoding;

      scene = new T.Scene();
      scene.background = new T.Color(0x05060a);
      scene.fog = new T.FogExp2(0x05060a, 0.028);

      camera = new T.PerspectiveCamera(72, VIEW_W / VIEW_H, 0.05, 120);
      camera.rotation.order = 'YXZ';

      scene.add(new T.AmbientLight(0x40444f, 0.55));

      // flashlight
      flashlight = new T.SpotLight(0xbfe9ff, 9, 26, 0.52, 0.55, 1.1);
      flashlight.position.set(0, 0, 0);
      scene.add(flashlight);
      flashTarget = new T.Object3D();
      scene.add(flashTarget);
      flashlight.target = flashTarget;

      // display canvas (2D, visible, upscaled)
      dispCanvas = document.getElementById('view');
      dispCanvas.width = VIEW_W; dispCanvas.height = VIEW_H;
      dispCtx = dispCanvas.getContext('2d');
      dispCtx.imageSmoothingEnabled = false;
      glitchCanvas = document.createElement('canvas');
      glitchCanvas.width = VIEW_W; glitchCanvas.height = VIEW_H;
      glitchCtx = glitchCanvas.getContext('2d');
      glitchCtx.imageSmoothingEnabled = false;

      // input
      window.addEventListener('keydown', function (e) {
        if (!e.repeat && e.code === 'KeyE') { ePressed = true; ePressedAt = performance.now(); }
        keys[e.code] = true;
        if (K.main && K.main.onKeyDown) K.main.onKeyDown(e);
      });
      window.addEventListener('keyup', function (e) { keys[e.code] = false; });
      // clear E flag when window loses focus (avoid stuck interaction)
      window.addEventListener('blur', function () { ePressed = false; });
      var lastCX = null, lastCY = null;
      document.addEventListener('mousemove', function (e) {
        var s = 0.005; // mouse sensitivity (0.0042 was sluggish)
        var dy, dp;
        if (locked) {
          // pointer-lock: use movement deltas
          dy = (e.movementX || 0) * s;
          dp = (e.movementY || 0) * s;
        } else if (fallbackLook) {
          // sandbox/preview: track cursor position deltas (works everywhere)
          if (!K.main || !K.main.canLook()) { lastCX = e.clientX; lastCY = e.clientY; return; }
          if (lastCX === null) { lastCX = e.clientX; lastCY = e.clientY; return; }
          dy = (e.clientX - lastCX) * s;
          dp = (e.clientY - lastCY) * s;
          lastCX = e.clientX;
          lastCY = e.clientY;
        } else {
          return;
        }
        // clamp rotation per event — a fast flick can never spin the camera
        var MAXR = 0.2;
        if (dy > MAXR) dy = MAXR; else if (dy < -MAXR) dy = -MAXR;
        if (dp > MAXR) dp = MAXR; else if (dp < -MAXR) dp = -MAXR;
        yaw -= dy;
        pitch -= dp;
        if (pitch > 1.45) pitch = 1.45;
        if (pitch < -1.45) pitch = -1.45;
      });
      dispCanvas.addEventListener('click', function () {
        if (K.main && K.main.canLock()) {
          dispCanvas.requestPointerLock && dispCanvas.requestPointerLock();
        }
      });
      document.addEventListener('pointerlockchange', function () {
        locked = (document.pointerLockElement === dispCanvas);
        if (locked) {
          everLocked = true;
          fallbackLook = false;
          if (lockAttemptTimer) { clearTimeout(lockAttemptTimer); lockAttemptTimer = null; }
        }
        if (K.main && K.main.onLockChange) K.main.onLockChange(locked);
      });
      // visibility (4th wall: tab away)
      document.addEventListener('visibilitychange', function () {
        if (K.main && K.main.onVisibility) K.main.onVisibility(document.hidden);
      });
    },

    get canvas() { return dispCanvas; },
    get scene() { return scene; },
    get camera() { return camera; },
    get renderer() { return renderer; },
    isLocked: function () { return locked; },
    get everLocked() { return everLocked; },
    requestLock: function () {
      if (fallbackLook) return;
      if (!locked && dispCanvas.requestPointerLock) {
        try {
          dispCanvas.requestPointerLock();
        } catch (e) {
          fallbackLook = true;
        }
        if (lockAttemptTimer) clearTimeout(lockAttemptTimer);
        lockAttemptTimer = setTimeout(function () {
          if (!locked) fallbackLook = true; // lock failed → drag-look mode
        }, 450);
      } else {
        fallbackLook = true;
      }
    },
    exitLock: function () {
      if (locked && document.exitPointerLock) document.exitPointerLock();
    },

    getPos: function () { return pos; },
    setPos: function (x, z, y) { pos.set(x, y !== undefined ? y : 1.6, z); },
    setYaw: function (a) { yaw = a; },
    getYaw: function () { return yaw; },
    getForward: function () {
      return new T.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    },
    isKey: function (code) { return !!keys[code]; },
    consumeE: function () {
      var v = ePressed && (performance.now() - ePressedAt < 250);
      ePressed = false;
      return v;
    },
    clearE: function () { ePressed = false; },

    addCollider: function (minX, maxX, minZ, maxZ) {
      colliders.push({ minX: minX, maxX: maxX, minZ: minZ, maxZ: maxZ, disabled: false });
    },
    addCircleCollider: function (x, z, r) {
      circles.push({ x: x, z: z, r: r });
    },
    removeCollider: function (minX, maxX, minZ, maxZ) {
      for (var i = 0; i < colliders.length; i++) {
        var b = colliders[i];
        if (b.minX === minX && b.maxX === maxX && b.minZ === minZ && b.maxZ === maxZ) b.disabled = true;
      }
    },
    setBlockedCell: function (c, r, v) {
      if (v === false) delete blockedCells[c + ',' + r];
      else blockedCells[c + ',' + r] = true;
    },
    isCellBlocked: function (c, r) { return !!blockedCells[c + ',' + r]; },

    // collision resolve for a circle (x,z), radius r
    collideCircle: function (x, z, r) {
      for (var i = 0; i < colliders.length; i++) {
        var b = colliders[i];
        if (b.disabled) continue;
        var cx = Math.max(b.minX, Math.min(x, b.maxX));
        var cz = Math.max(b.minZ, Math.min(z, b.maxZ));
        var dx = x - cx, dz = z - cz;
        var d2 = dx * dx + dz * dz;
        if (d2 < r * r) {
          if (d2 > 1e-9) {
            var d = Math.sqrt(d2);
            x = cx + (dx / d) * r;
            z = cz + (dz / d) * r;
          } else {
            // center inside box: push out along smallest penetration
            var pl = x - b.minX, pr = b.maxX - x, pt = z - b.minZ, pb = b.maxZ - z;
            var m = Math.min(pl, pr, pt, pb);
            if (m === pl) x = b.minX - r;
            else if (m === pr) x = b.maxX + r;
            else if (m === pt) z = b.minZ - r;
            else z = b.maxZ + r;
          }
        }
      }
      // circle (prop) colliders
      for (var ci = 0; ci < circles.length; ci++) {
        var c = circles[ci];
        var dcx = x - c.x, dcz = z - c.z;
        var dd = Math.hypot(dcx, dcz);
        var minD = c.r + r;
        if (dd < minD) {
          if (dd > 1e-6) {
            x = c.x + (dcx / dd) * minD;
            z = c.z + (dcz / dd) * minD;
          } else {
            x = c.x + minD;
          }
        }
      }
      return { x: x, z: z };
    },

    update: function (dt, allowMove) {
      // Q/E keyboard turning (works everywhere, incl. sandboxed previews)
      if (keys['KeyQ']) yaw += 2.6 * dt;
      if (keys['KeyE']) yaw -= 2.6 * dt;

      // movement
      var speed = allowMove ? 3.4 : 0;
      var sprint = false;
      if (allowMove && keys['ShiftLeft'] && K.game && K.game.stamina > 0) {
        speed = 5.3; sprint = true;
      }
      var fx = 0, fz = 0;
      if (keys['KeyW'] || keys['ArrowUp']) fz -= 1;
      if (keys['KeyS'] || keys['ArrowDown']) fz += 1;
      if (keys['KeyA'] || keys['ArrowLeft']) fx -= 1;
      if (keys['KeyD'] || keys['ArrowRight']) fx += 1;
      var fl = Math.hypot(fx, fz);
      if (fl > 0) { fx /= fl; fz /= fl; }

      var sin = Math.sin(yaw), cos = Math.cos(yaw);
      // forward = (-sin, -cos); right = (cos, -sin)
      // W (fz=-1) must move FORWARD (-Z at yaw=0)
      var wx = fx * cos + fz * sin;
      var wz = fz * cos - fx * sin;

      var accel = 14, friction = 10;
      vel.x += (wx * speed - vel.x) * Math.min(1, accel * dt);
      vel.z += (wz * speed - vel.z) * Math.min(1, accel * dt);
      // friction when no input
      if (fl === 0) {
        var f = Math.max(0, 1 - friction * dt);
        vel.x *= f; vel.z *= f;
      }

      var nx = pos.x + vel.x * dt;
      var nz = pos.z + vel.z * dt;
      if (!isFinite(nx) || !isFinite(nz)) {
        nx = 11; nz = 9; vel.set(0, 0, 0); // safety recovery
      }
      var res = engine.collideCircle(nx, nz, radius);
      pos.x = res.x; pos.z = res.z;

      // head bob
      var hspeed = Math.hypot(vel.x, vel.z);
      bobPhase += hspeed * dt * 1.6;
      var bobY = Math.sin(bobPhase) * 0.045 * Math.min(1, hspeed / 3.4);
      pos.y = 1.62 + bobY;

      // footsteps
      if (hspeed > 0.5) {
        footTimer -= hspeed * dt;
        if (footTimer <= 0) {
          footTimer = sprint ? 0.42 : 0.62;
          if (K.audio && K.game && K.game.state === 'play') K.audio.footstep(sprint);
        }
      }

      camera.position.copy(pos);
      camera.rotation.set(pitch, yaw, 0);

      // flashlight follows the camera EXACTLY (including looking down/up)
      flashlight.position.set(pos.x, pos.y - 0.06, pos.z);
      var fdir = new T.Vector3();
      camera.getWorldDirection(fdir);
      flashTarget.position.set(pos.x + fdir.x * 10, pos.y + fdir.y * 10, pos.z + fdir.z * 10);
      var flick = 1;
      if (K.mare && K.mare.near && K.mare.visible) flick = 0.55 + Math.random() * 0.45;
      if (K.scares && K.scares.lightFlicker > 0) flick *= 0.4 + Math.random() * 0.6;
      flashlight.intensity = 9 * flick;
    },

    scanInteract: function (maxDist) {
      // nearest active interactable within view cone + LOS (robust vs object heights)
      var dir = new T.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
      var best = null, bestD = maxDist;
      var objs = K.map ? K.map.interactMeshes : [];
      var pc = K.map.worldToCell(pos.x, pos.z);
      for (var i = 0; i < objs.length; i++) {
        var o = objs[i];
        if (!o.userData || !o.userData.active) continue;
        var dx = o.position.x - pos.x, dz = o.position.z - pos.z;
        var d = Math.hypot(dx, dz);
        if (d >= bestD || d < 0.1) continue;
        // very close objects can be interacted with regardless of facing
        if (d >= 0.8) {
          var dot = (dx / d) * dir.x + (dz / d) * dir.z;
          if (dot < 0.5) continue; // within ~60deg cone
        }
        var oc = K.map.worldToCell(o.position.x, o.position.z);
        if (!K.map.hasLOS(pc.c, pc.r, oc.c, oc.r)) continue;
        bestD = d;
        best = o;
      }
      return best;
    },

    // ---- post fx ----
    shake: function (px) { post.shake = Math.max(post.shake, px); },
    flashScreen: function (color, amt) { post.flash = Math.max(post.flash, amt); post.flashColor = color; },
    setDark: function (a) { post.dark = a; },
    setRedTint: function (a) { post.red = a; },
    glitch: function (a) { post.glitch = Math.max(post.glitch, a); },
    setStatic: function (a) { post.staticN = a; },

    compose: function () {
      // copy render -> glitch canvas, apply glitch strips
      glitchCtx.drawImage(renderCanvas, 0, 0);
      if (post.glitch > 0.01) {
        var strips = 4 + Math.floor(post.glitch * 14);
        for (var i = 0; i < strips; i++) {
          var sy = Math.random() * VIEW_H;
          var sh = 2 + Math.random() * 18 * post.glitch;
          var off = (Math.random() - 0.5) * 60 * post.glitch;
          glitchCtx.drawImage(renderCanvas, 0, sy, VIEW_W, sh, off, sy, VIEW_W, sh);
        }
        // color shift strip
        glitchCtx.globalCompositeOperation = 'screen';
        glitchCtx.fillStyle = 'rgba(255,0,80,' + (0.06 * post.glitch) + ')';
        glitchCtx.fillRect(0, Math.random() * VIEW_H, VIEW_W, 2 + Math.random() * 10);
        glitchCtx.globalCompositeOperation = 'source-over';
      }
      if (post.staticN > 0) {
        for (var s = 0; s < 120 * post.staticN; s++) {
          glitchCtx.fillStyle = 'rgba(' + (Math.random() < 0.5 ? 255 : 0) + ',' + (Math.random() < 0.5 ? 255 : 0) + ',' + (Math.random() < 0.5 ? 255 : 0) + ',' + (0.08 * post.staticN) + ')';
          glitchCtx.fillRect(Math.random() * VIEW_W, Math.random() * VIEW_H, 1 + Math.random() * 3, 1 + Math.random() * 3);
        }
      }

      dispCtx.clearRect(0, 0, VIEW_W, VIEW_H);
      dispCtx.drawImage(glitchCanvas, 0, 0);

      if (post.flash > 0.01) {
        dispCtx.fillStyle = 'rgba(' + post.flashColor + ',' + post.flash + ')';
        dispCtx.fillRect(0, 0, VIEW_W, VIEW_H);
      }
      if (post.dark > 0.01) {
        dispCtx.fillStyle = 'rgba(0,0,0,' + post.dark + ')';
        dispCtx.fillRect(0, 0, VIEW_W, VIEW_H);
      }
      if (post.red > 0.01) {
        dispCtx.fillStyle = 'rgba(120,0,10,' + post.red * 0.35 + ')';
        dispCtx.fillRect(0, 0, VIEW_W, VIEW_H);
      }

      // decay
      post.glitch *= 0.86; if (post.glitch < 0.01) post.glitch = 0;
      post.flash *= 0.82; if (post.flash < 0.01) post.flash = 0;
      post.dark *= 0.9; if (post.dark < 0.01) post.dark = 0;
      post.red *= 0.95; if (post.red < 0.01) post.red = 0;
      post.staticN *= 0.9; if (post.staticN < 0.01) post.staticN = 0;

      // shake applied via CSS transform on the wrapper
      var wrap = document.getElementById('viewWrap');
      if (wrap) {
        if (post.shake > 0.2) {
          var sx = (Math.random() - 0.5) * post.shake;
          var sy = (Math.random() - 0.5) * post.shake;
          wrap.style.transform = 'translate(' + sx + 'px,' + sy + 'px)';
          post.shake *= 0.82;
          if (post.shake < 0.3) post.shake = 0;
        } else {
          wrap.style.transform = '';
        }
      }
    },

    render: function () {
      renderer.render(scene, camera);
    }
  };

  K.engine = engine;
  if (typeof globalThis !== 'undefined') globalThis.K = K;
  if (typeof module !== 'undefined' && module.exports) module.exports = K;
})();
