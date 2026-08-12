/* KOBYLA HAS WAKEN UP 2 — ASSETS (procedural textures, mare model, props, pixel face) */
(function () {
  var K = (typeof window !== 'undefined' && window.K) || globalThis.K || {};
  var T = THREE;

  // ---------- canvas texture helpers ----------
  function canvasTex(w, h, fn, opts) {
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    var g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    fn(g, w, h);
    var tx = new T.CanvasTexture(c);
    if (opts && opts.repeat) { tx.wrapS = tx.wrapT = T.RepeatWrapping; }
    tx.magFilter = T.NearestFilter;
    tx.minFilter = T.NearestFilter;
    return tx;
  }
  function noise(g, w, h, n, colors) {
    for (var i = 0; i < n; i++) {
      g.fillStyle = colors[Math.floor(Math.random() * colors.length)];
      g.globalAlpha = 0.15 + Math.random() * 0.3;
      g.fillRect(Math.floor(Math.random() * w), Math.floor(Math.random() * h), 1 + Math.floor(Math.random() * 3), 1);
    }
    g.globalAlpha = 1;
  }

  var TEX = {};

  function buildTextures() {
    // "ЕЁ ДОМ": dark old wooden house walls — Granny vibe
    TEX.wall = canvasTex(64, 64, function (g) {
      g.fillStyle = '#33291f'; g.fillRect(0, 0, 64, 64);
      // vertical planks
      var tones = ['#2e251b', '#382d21', '#2a2218', '#3a2f22', '#31271c'];
      for (var px2 = 0; px2 < 64; px2 += 8) {
        g.fillStyle = tones[Math.floor(Math.random() * tones.length)];
        g.fillRect(px2, 0, 8, 64);
        // grain
        for (var gr = 0; gr < 6; gr++) {
          g.fillStyle = 'rgba(0,0,0,0.18)';
          g.fillRect(px2 + 1 + Math.floor(Math.random() * 6), Math.floor(Math.random() * 64), 1, 4 + Math.random() * 12);
        }
      }
      // plank gaps
      g.fillStyle = '#14100a';
      for (var gp = 0; gp < 64; gp += 8) g.fillRect(gp, 0, 2, 64);
      // knots + grime
      for (var k = 0; k < 4; k++) {
        g.fillStyle = '#1c150e';
        g.beginPath(); g.ellipse(4 + Math.random() * 56, 8 + Math.random() * 48, 2 + Math.random() * 2, 3 + Math.random() * 3, 0, 0, 7); g.fill();
      }
      noise(g, 64, 64, 140, ['#241c12', '#3d3124']);
      // dark top strip (shadow under ceiling)
      g.fillStyle = 'rgba(0,0,0,0.4)';
      g.fillRect(0, 0, 64, 6);
    }, { repeat: true });

    TEX.floor = canvasTex(64, 64, function (g) {
      g.fillStyle = '#241c14'; g.fillRect(0, 0, 64, 64);
      // floorboards (horizontal)
      var tones2 = ['#201810', '#2a2116', '#1c150d', '#2e2418'];
      for (var rw = 0; rw < 64; rw += 8) {
        g.fillStyle = tones2[Math.floor(Math.random() * tones2.length)];
        g.fillRect(0, rw, 64, 8);
        for (var gr2 = 0; gr2 < 5; gr2++) {
          g.fillStyle = 'rgba(0,0,0,0.2)';
          g.fillRect(Math.floor(Math.random() * 60), rw + 1 + Math.floor(Math.random() * 6), 4 + Math.random() * 14, 1);
        }
        // board joints
        g.fillStyle = 'rgba(0,0,0,0.35)';
        g.fillRect(Math.floor(Math.random() * 56), rw, 1, 8);
      }
      // gaps
      g.fillStyle = '#0e0a06';
      for (var rg = 0; rg < 64; rg += 8) g.fillRect(0, rg, 64, 1);
      // scratches + dirt
      noise(g, 64, 64, 160, ['#191208', '#2f2517']);
      g.fillStyle = '#2a1a10'; g.globalAlpha = 0.4;
      for (var s = 0; s < 5; s++) {
        g.fillRect(Math.random() * 60, Math.random() * 60, 3 + Math.random() * 8, 1 + Math.random() * 2);
      }
      g.globalAlpha = 1;
    }, { repeat: true });

    TEX.ceiling = canvasTex(64, 64, function (g) {
      g.fillStyle = '#1d1610'; g.fillRect(0, 0, 64, 64);
      for (var cp = 0; cp < 64; cp += 8) {
        g.fillStyle = ['#1a130d', '#221a11', '#171008'][Math.floor(Math.random() * 3)];
        g.fillRect(cp, 0, 8, 64);
      }
      g.fillStyle = '#0d0906';
      for (var cg = 0; cg < 64; cg += 8) g.fillRect(cg, 0, 2, 64);
      noise(g, 64, 64, 100, ['#130d08', '#241b11']);
    }, { repeat: true });

    TEX.door = canvasTex(64, 64, function (g) {
      g.fillStyle = '#2f333c'; g.fillRect(0, 0, 64, 64);
      noise(g, 64, 64, 120, ['#282b33', '#363a45']);
      g.fillStyle = '#24272e'; g.fillRect(4, 4, 56, 56);
      g.fillStyle = '#3a3f4b'; g.fillRect(6, 6, 52, 52);
      // stripes
      g.save(); g.translate(32, 32); g.rotate(-0.5);
      g.fillStyle = '#8a7a1e'; g.globalAlpha = 0.8;
      for (var i = -80; i < 80; i += 12) g.fillRect(i, -8, 6, 16);
      g.restore(); g.globalAlpha = 1;
      g.fillStyle = '#1b1d23'; g.fillRect(28, 6, 8, 52);
    });

    TEX.locker = canvasTex(64, 128, function (g) {
      g.fillStyle = '#333a45'; g.fillRect(0, 0, 64, 128);
      noise(g, 64, 128, 160, ['#2c323c', '#3b4350']);
      g.fillStyle = '#252a33'; g.fillRect(6, 4, 52, 120);
      // vent slats
      g.fillStyle = '#1a1d24';
      for (var y = 12; y < 122; y += 10) g.fillRect(14, y, 36, 3);
      // handle
      g.fillStyle = '#8b93a1'; g.fillRect(30, 56, 5, 14);
    });

    TEX.crate = canvasTex(64, 64, function (g) {
      g.fillStyle = '#3a2f22'; g.fillRect(0, 0, 64, 64);
      noise(g, 64, 64, 120, ['#332a1e', '#443828', '#2a2218']);
      g.strokeStyle = '#221b12'; g.lineWidth = 3;
      g.strokeRect(3, 3, 58, 58);
      g.beginPath(); g.moveTo(3, 3); g.lineTo(61, 61); g.moveTo(61, 3); g.lineTo(3, 61); g.stroke();
      g.fillStyle = '#111';
      g.font = 'bold 10px monospace'; g.fillText('К-99', 18, 36);
    });

    TEX.barrel = canvasTex(64, 64, function (g) {
      g.fillStyle = '#4a2c24'; g.fillRect(0, 0, 64, 64);
      noise(g, 64, 64, 140, ['#3f241d', '#553329']);
      g.fillStyle = '#2a1812'; g.fillRect(0, 10, 64, 3); g.fillRect(0, 50, 64, 3);
      g.fillStyle = '#6b4a2f'; g.font = 'bold 9px monospace'; g.fillText('НЕ ПИТЬ', 12, 34);
    });

    TEX.rack = canvasTex(64, 128, function (g) {
      g.fillStyle = '#1d2027'; g.fillRect(0, 0, 64, 128);
      g.fillStyle = '#14161c';
      for (var y = 6; y < 128; y += 14) g.fillRect(4, y, 56, 8);
      // leds
      for (var i = 0; i < 8; i++) {
        g.fillStyle = ['#31ff9e', '#31ff9e', '#31ff9e', '#ff4444'][Math.floor(Math.random() * 4)];
        g.globalAlpha = 0.5 + Math.random() * 0.5;
        g.fillRect(8 + i * 6, 10 + Math.floor(i / 2) * 14, 2, 2);
      }
      g.globalAlpha = 1;
    });

    TEX.metalPanel = canvasTex(64, 64, function (g) {
      g.fillStyle = '#2a2d35'; g.fillRect(0, 0, 64, 64);
      noise(g, 64, 64, 100, ['#24262e', '#31343d']);
      g.fillStyle = '#1f2229'; g.fillRect(0, 0, 64, 2);
    }, { repeat: true });

    // terminal screen texture factory (dynamic text)
    TEX.makeScreen = function (title, lines, opts) {
      return canvasTex(128, 80, function (g) {
        g.fillStyle = '#020604'; g.fillRect(0, 0, 128, 80);
        g.fillStyle = '#0d2a14';
        for (var i = 0; i < 30; i++) g.fillRect(Math.random() * 128, Math.random() * 80, 2, 1);
        g.fillStyle = '#31ff9e';
        g.font = 'bold 8px monospace';
        g.fillText(title || '', 4, 9);
        g.fillStyle = '#1f9e63';
        g.font = '7px monospace';
        (lines || []).forEach(function (ln, i) {
          g.fillText(ln, 4, 20 + i * 9);
        });
        g.fillStyle = '#31ff9e'; g.fillRect(0, 78, 128, 2);
      });
    };

    TEX.makePoster = function (lines, bg, accent) {
      return canvasTex(64, 88, function (g) {
        g.fillStyle = bg || '#23303a'; g.fillRect(0, 0, 64, 88);
        g.fillStyle = accent || '#c93a2a'; g.fillRect(0, 0, 64, 6);
        g.fillStyle = accent || '#c93a2a'; g.fillRect(0, 82, 64, 6);
        g.fillStyle = '#e8e2d0';
        g.font = 'bold 7px monospace';
        var y = 16;
        (lines || []).forEach(function (ln) {
          g.fillText(ln, 4, y); y += 9;
        });
        g.fillStyle = '#3a3f4a'; g.fillRect(2, 2, 60, 84);
        g.strokeStyle = accent || '#c93a2a'; g.lineWidth = 1;
        g.strokeRect(4, 4, 56, 80);
      });
    };

    TEX.lockerFront = TEX.locker;
    TEX.glass = canvasTex(16, 16, function (g) {
      g.fillStyle = '#0a0f14'; g.fillRect(0, 0, 16, 16);
      g.fillStyle = 'rgba(80,140,160,0.25)';
      for (var i = 0; i < 16; i += 4) g.fillRect(i, 0, 2, 16);
    });

    TEX.glow = canvasTex(32, 32, function (g) {
      var grd = g.createRadialGradient(16, 16, 1, 16, 16, 16);
      grd.addColorStop(0, 'rgba(255,255,255,1)');
      grd.addColorStop(0.4, 'rgba(255,255,255,0.4)');
      grd.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grd; g.fillRect(0, 0, 32, 32);
    });
  }

  // ---------- pixel mare faces (scare pool) ----------
  var FACE_VARIANTS = ['close', 'grin', 'rage', 'scream', 'jaw', 'eye', 'teeth', 'wide', 'shadow', 'profile'];
  function randomFaceVariant() {
    return FACE_VARIANTS[Math.floor(Math.random() * FACE_VARIANTS.length)];
  }

  function drawPixelFace(canvas, variant) {
    var g = canvas.getContext('2d');
    g.imageSmoothingEnabled = false;
    var S = 4; // 32x32 pixel grid -> 128x128
    g.fillStyle = '#000';
    g.fillRect(0, 0, 128, 128);
    var dark = '#171018', bone = '#d8cbb4', eye = '#f4fbff', red = '#ff1c1c',
        darkRed = '#7a0d0d', black = '#000', grey = '#2b2b36', glow = '#ff8080';
    var px = function (x, y, w, h, c) { g.fillStyle = c; g.fillRect(x * S, y * S, w * S, h * S); };

    switch (variant) {
      case 'eye': // GIANT EYE filling the screen
        px(3, 5, 26, 22, dark);                    // socket
        px(5, 8, 22, 16, '#1c161c');
        px(7, 10, 18, 12, eye);                    // sclera
        px(11, 12, 10, 8, red);                    // bloodshot iris
        px(14, 14, 4, 4, glow);                    // inner glow
        px(15, 15, 2, 2, '#ffffff');
        // veins
        px(8, 18, 4, 1, red); px(9, 15, 3, 1, red); px(22, 13, 4, 1, darkRed);
        px(23, 17, 3, 1, red); px(7, 13, 3, 1, darkRed);
        // eyelid shadows
        px(5, 8, 22, 2, '#0a060a');
        px(5, 24, 22, 2, '#0a060a');
        break;

      case 'teeth': // ONLY TEETH in the dark
        px(2, 6, 28, 4, black);
        px(2, 10, 28, 2, bone);
        for (var ti = 0; ti < 9; ti++) px(2 + ti * 3, 10, 3, 7, bone);
        px(2, 17, 28, 2, bone);
        for (var tj = 0; tj < 9; tj++) px(2 + tj * 3, 19, 3, 6, bone);
        // gums
        px(2, 9, 28, 2, darkRed);
        px(2, 16, 28, 2, darkRed);
        // hanging drool
        px(14, 25, 2, 5, '#7a6a66');
        px(20, 24, 1, 4, '#7a6a66');
        break;

      case 'jaw': // open maw: rings of teeth into the throat
        px(3, 3, 26, 4, dark);
        px(3, 25, 26, 4, dark);
        px(3, 7, 26, 18, black);                   // throat void
        // outer ring teeth
        for (var a = 0; a < 9; a++) px(3 + a * 3, 7, 3, 5, bone);
        for (var b = 0; b < 9; b++) px(3 + b * 3, 20, 3, 5, bone);
        for (var c2 = 0; c2 < 5; c2++) px(3, 8 + c2 * 3, 3, 3, bone);
        for (var d = 0; d < 5; d++) px(26, 8 + d * 3, 3, 3, bone);
        // inner ring (smaller)
        for (var e = 0; e < 7; e++) px(5 + e * 3, 10, 2, 3, '#a8977d');
        for (var f = 0; f < 7; f++) px(5 + f * 3, 18, 2, 3, '#a8977d');
        // tongue
        px(11, 12, 10, 6, darkRed);
        px(13, 11, 6, 2, red);
        // eyes above the maw
        px(7, 1, 5, 4, eye); px(20, 1, 5, 4, eye);
        break;

      case 'wide': // mare face spanning the whole screen, maw open 2/3 height
        px(1, 1, 30, 5, dark);
        px(1, 26, 30, 5, dark);
        px(1, 6, 30, 20, black);
        for (var w2 = 0; w2 < 12; w2++) px(1 + w2 * 2.6, 6, 3, 6, bone);
        for (var w3 = 0; w3 < 12; w3++) px(1 + w3 * 2.6, 20, 3, 6, bone);
        px(1, 8, 30, 16, black);
        // inner teeth rings
        for (var w4 = 0; w4 < 10; w4++) px(2 + w4 * 3, 9, 2, 4, '#a8977d');
        for (var w5 = 0; w5 < 10; w5++) px(2 + w5 * 3, 18, 2, 4, '#a8977d');
        // throat glow
        px(13, 11, 6, 8, darkRed);
        px(14, 12, 4, 6, red);
        // eyes
        px(5, 2, 4, 3, red); px(23, 2, 4, 3, red);
        break;

      case 'shadow': // silhouette with burning eyes
        px(8, 2, 16, 4, grey);
        px(6, 6, 20, 4, grey);
        px(5, 10, 22, 6, grey);
        px(6, 16, 20, 6, '#1f1f28');
        px(7, 22, 18, 5, '#14141a');
        px(8, 10, 5, 5, black); px(19, 10, 5, 5, black);
        px(9, 11, 3, 3, red); px(20, 11, 3, 3, red);
        px(10, 12, 1, 1, glow); px(21, 12, 1, 1, glow);
        // mouth slit
        px(8, 20, 16, 1, '#0a0a0e');
        px(9, 21, 3, 1, bone); px(14, 21, 3, 1, bone); px(20, 21, 3, 1, bone);
        break;

      case 'profile': // side profile, teeth bared
        px(4, 4, 4, 10, dark);                     // neck
        px(8, 2, 14, 5, dark);                     // head top
        px(8, 7, 18, 6, dark);                     // skull
        px(22, 7, 8, 4, '#1f1a22');                // snout
        px(26, 4, 4, 3, '#1f1a22');                // ear tip
        px(12, 8, 5, 4, black);                    // eye socket
        px(13, 9, 3, 2, red);                      // eye
        px(14, 9, 1, 1, glow);
        px(22, 11, 8, 2, bone);                    // upper teeth
        px(22, 13, 7, 1, '#8a7a66');
        px(23, 14, 6, 2, bone);                    // lower teeth
        px(29, 9, 1, 3, black);                    // nostril
        px(6, 14, 14, 2, '#14141a');               // jaw line
        break;

      case 'rage':
        // base face with burning red eyes + cracks
        drawBaseFace(g, px, red, glow, bone, dark);
        g.fillStyle = 'rgba(255,0,0,0.28)';
        g.fillRect(0, 0, 128, 128);
        break;

      case 'scream':
        drawBaseFace(g, px, eye, '#cfd9ff', bone, dark);
        // open mouth
        px(7, 34, 18, 4, black);
        px(7, 34, 18, 1, bone);
        px(8, 35, 1, 2, bone); px(11, 35, 1, 2, bone); px(14, 35, 1, 2, bone); px(17, 35, 1, 2, bone); px(20, 35, 1, 2, bone); px(23, 35, 1, 2, bone);
        px(7, 37, 18, 1, bone);
        px(12, 35, 8, 2, darkRed);
        px(8, 30, 2, 1, black); px(22, 30, 2, 1, black);
        break;

      case 'grin':
        drawBaseFace(g, px, eye, '#cfd9ff', bone, dark);
        px(7, 34, 18, 1, bone);
        px(7, 35, 18, 1, '#a8977d');
        px(8, 34, 1, 2, bone); px(11, 34, 1, 2, bone); px(14, 34, 1, 2, bone); px(17, 34, 1, 2, bone); px(20, 34, 1, 2, bone); px(23, 34, 1, 2, bone);
        px(6, 33, 20, 1, darkRed); // red gum line
        break;

      default: // close — extreme close-up: only eyes and teeth
        px(4, 6, 24, 10, '#0c070c');
        px(6, 8, 8, 7, black); px(18, 8, 8, 7, black);
        px(7, 9, 6, 5, eye); px(19, 9, 6, 5, eye);
        px(8, 10, 4, 3, glow); px(20, 10, 4, 3, glow);
        px(6, 18, 20, 2, bone); px(7, 20, 18, 2, '#8a7a66');
        px(8, 18, 1, 2, bone); px(11, 18, 1, 2, bone); px(14, 18, 1, 2, bone); px(17, 18, 1, 2, bone); px(20, 18, 1, 2, bone); px(23, 18, 1, 2, bone);
    }
  }

  // base horse skull (used by grin/scream/rage)
  function drawBaseFace(g, px, eyeC, eyeC2, bone, dark) {
    px(6, 2, 5, 6, dark); px(21, 2, 5, 6, dark);      // ears
    px(4, 6, 24, 4, dark);
    px(3, 10, 26, 6, dark);
    px(4, 16, 24, 4, dark);
    px(6, 20, 20, 8, '#241a20');
    px(7, 28, 18, 6, '#1c1419');
    px(7, 11, 7, 8, '#000'); px(18, 11, 7, 8, '#000'); // sockets
    px(8, 12, 5, 5, eyeC); px(19, 12, 5, 5, eyeC);     // eyes
    px(9, 13, 3, 3, eyeC2); px(20, 13, 3, 3, eyeC2);
    px(10, 30, 3, 3, '#000'); px(19, 30, 3, 3, '#000'); // nostrils
    px(12, 18, 1, 4, '#000'); px(19, 18, 1, 4, '#000'); // cracks
    px(5, 14, 2, 1, '#000'); px(25, 14, 2, 1, '#000');
    px(10, 6, 2, 4, '#000'); px(20, 6, 2, 4, '#000');
  }

  // ---------- MARE ----------
  function makeMare() {
    var root = new T.Group();
    var M = {};
    var matBody = new T.MeshLambertMaterial({ color: 0x0d0f14 });
    var matPlate = new T.MeshLambertMaterial({ color: 0x171a23 });
    var matPurple = new T.MeshLambertMaterial({ color: 0x1c1430 });
    var matDark = new T.MeshLambertMaterial({ color: 0x05060a });
    var matBone = new T.MeshLambertMaterial({ color: 0xb8ab92 });
    var matEye = new T.MeshBasicMaterial({ color: 0xf4fbff });
    var box = function (w, h, d, m, x, y, z) {
      var b = new T.Mesh(new T.BoxGeometry(w, h, d), m);
      b.position.set(x, y, z);
      return b;
    };

    // torso (barrel, slightly tapered to the rear)
    var torso = box(0.62, 0.6, 1.25, matBody, 0, 1.32, -0.05);
    root.add(torso);
    var hind = box(0.58, 0.66, 0.5, matBody, 0, 1.3, -0.62);
    root.add(hind);
    // spine plates / mane line
    var plate1 = box(0.42, 0.1, 1.0, matPlate, 0, 1.66, -0.1);
    var plate2 = box(0.5, 0.06, 0.55, matPurple, 0, 1.74, 0.28);
    root.add(plate1); root.add(plate2);
    // withers (shoulder hump)
    var withers = box(0.34, 0.18, 0.4, matPlate, 0, 1.78, 0.55);
    withers.rotation.x = -0.3;
    root.add(withers);
    // chest (deep, powerful)
    var chest = box(0.56, 0.64, 0.58, matBody, 0, 1.38, 0.74);
    chest.rotation.x = -0.22;
    root.add(chest);
    var chestPlate = box(0.58, 0.14, 0.1, matPlate, 0, 1.28, 1.0);
    root.add(chestPlate);
    // ribs accents (bone — skeletal, visible through the dark hide)
    for (var ri = 0; ri < 4; ri++) {
      root.add(box(0.66, 0.09, 0.05, matBone, 0, 1.32 - ri * 0.15, -0.12 + ri * 0.17));
      // side ribs, angled like a ribcage
      root.add(box(0.09, 0.16, 0.05, matBone, -0.3, 1.3 - ri * 0.15, -0.12 + ri * 0.17));
      root.add(box(0.09, 0.16, 0.05, matBone, 0.3, 1.3 - ri * 0.15, -0.12 + ri * 0.17));
    }
    // spine knobs (vertebrae)
    for (var vi = 0; vi < 5; vi++) {
      root.add(box(0.1, 0.07, 0.07, matBone, 0, 1.7 + (vi % 2) * 0.02, -0.35 + vi * 0.16));
    }
    // neck
    var neck = new T.Group(); neck.position.set(0, 1.62, 0.55); neck.rotation.x = -0.55;
    var neckMesh = box(0.26, 0.85, 0.3, matBody, 0, 0.35, 0);
    neck.add(neckMesh);
    // mane
    for (var mi = 0; mi < 4; mi++) {
      neck.add(box(0.08, 0.5, 0.06, matPurple, 0, 0.5 - mi * 0.12, 0.05 + mi * 0.02));
    }
    root.add(neck);
    // head group (pivot at back of skull)
    var head = new T.Group(); head.position.set(0, 2.28, 0.78);
    var skull = box(0.32, 0.28, 0.5, matBody, 0, 0, 0.05);
    head.add(skull);
    // skull plates
    head.add(box(0.3, 0.06, 0.4, matPlate, 0, 0.13, 0.05));
    // snout
    var snout = box(0.2, 0.17, 0.34, matBody, 0, -0.05, 0.42);
    head.add(snout);
    head.add(box(0.22, 0.04, 0.3, matPlate, 0, -0.13, 0.42));
    // nostrils
    head.add(box(0.05, 0.02, 0.03, matDark, -0.05, -0.13, 0.58));
    head.add(box(0.05, 0.02, 0.03, matDark, 0.05, -0.13, 0.58));
    // ears
    head.add(box(0.06, 0.18, 0.06, matBody, -0.11, 0.2, -0.1));
    head.add(box(0.06, 0.18, 0.06, matBody, 0.11, 0.2, -0.1));
    // jaw (opens)
    var jaw = new T.Group(); jaw.position.set(0, -0.1, 0.3);
    var jawMesh = box(0.18, 0.1, 0.34, matDark, 0, -0.02, 0.14);
    jaw.add(jawMesh);
    // bloody inner mouth (visible in rage mode)
    var jawInner = box(0.14, 0.06, 0.28, new T.MeshLambertMaterial({ color: 0x8a0d0d }), 0, 0.0, 0.14);
    jawInner.visible = false;
    jaw.add(jawInner);
    // jaw teeth
    for (var ti = 0; ti < 4; ti++) {
      jaw.add(box(0.03, 0.04, 0.02, new T.MeshBasicMaterial({ color: 0xd8cbb4 }), -0.06 + ti * 0.04, 0.025, 0.28));
    }
    head.add(jaw);
    // upper teeth
    for (var tu = 0; tu < 4; tu++) {
      head.add(box(0.03, 0.05, 0.02, new T.MeshBasicMaterial({ color: 0xd8cbb4 }), -0.06 + tu * 0.04, -0.045, 0.3));
    }
    // eyes
    var eyeL = box(0.09, 0.07, 0.03, matEye, -0.14, 0.02, 0.22);
    var eyeR = box(0.09, 0.07, 0.03, matEye, 0.14, 0.02, 0.22);
    head.add(eyeL); head.add(eyeR);
    // eye glow sprite (small — just a glint, not a white blob)
    var glowMat = new T.SpriteMaterial({ map: TEX.glow, color: 0x66ccff, transparent: true, depthWrite: false });
    var glowS = new T.Sprite(glowMat);
    glowS.position.set(0, 0.02, 0.3); glowS.scale.set(0.4, 0.4, 1);
    head.add(glowS);
    root.add(head);

    // legs (muscled: thicker thigh, cannon, dark hoof)
    var matHoof = new T.MeshLambertMaterial({ color: 0x1e222c });
    var legs = [];
    var legPos = [[-0.22, 0.55], [0.22, 0.55], [-0.22, -0.55], [0.22, -0.55]];
    for (var li = 0; li < 4; li++) {
      var leg = new T.Group();
      leg.position.set(legPos[li][0], 1.35, legPos[li][1]);
      var upper = box(0.16, 0.5, 0.18, matBody, 0, -0.22, 0);
      var lower = new T.Group(); lower.position.set(0, -0.46, 0);
      var lowerMesh = box(0.13, 0.46, 0.14, matPlate, 0, -0.23, 0);
      var hoof = box(0.15, 0.12, 0.17, matHoof, 0, -0.49, 0);
      lower.add(lowerMesh); lower.add(hoof);
      leg.add(upper); leg.add(lower);
      root.add(leg);
      // gallop gait: front pair together, hind pair together (transverse gallop)
      legs.push({ group: leg, lower: lower, phase: [0, 0.1 * Math.PI, Math.PI, 1.1 * Math.PI][li], upperLen: 0.55 });
    }
    // tail (longer, flowing)
    var tail = new T.Group(); tail.position.set(0, 1.45, -0.85);
    for (var tl = 0; tl < 4; tl++) {
      var seg = box(0.05, 0.5, 0.05, matPurple, 0, -0.25 - tl * 0.38, 0);
      seg.rotation.x = 0.14 * (tl + 1);
      tail.add(seg);
    }
    root.add(tail);
    // tendrils (bio-mech)
    var tendrils = [];
    for (var td = 0; td < 3; td++) {
      var ten = new T.Mesh(new T.CylinderGeometry(0.012, 0.02, 0.7, 4), matPurple);
      ten.position.set(-0.2 + td * 0.2, 1.6, -0.5);
      ten.rotation.x = 0.6;
      root.add(ten);
      tendrils.push(ten);
    }
    // head light (dim — she's mostly darkness; eyes are the light)
    var headLight = new T.PointLight(0xcfeeff, 0.25, 6, 2);
    headLight.position.set(0, 2.4, 0.9);
    root.add(headLight);

    M.root = root; M.head = head; M.jaw = jaw; M.jawInner = jawInner; M.legs = legs; M.tail = tail;
    M.tendrils = tendrils; M.eyeL = eyeL; M.eyeR = eyeR; M.eyeMat = matEye;
    M.glowMat = glowMat; M.headLight = headLight; M.neck = neck;
    root.visible = false;
    return M;
  }

  // ---------- PROPS ----------
  function makeTerminal(title, lines, opts) {
    var g = new T.Group();
    var base = new T.Mesh(new T.BoxGeometry(0.75, 0.5, 0.55), new T.MeshLambertMaterial({ color: 0x24272e }));
    base.position.y = 0.25;
    g.add(base);
    var top = new T.Mesh(new T.BoxGeometry(0.8, 0.12, 0.6), new T.MeshLambertMaterial({ color: 0x181a20 }));
    top.position.y = 0.53;
    g.add(top);
    var screen = new T.Mesh(new T.PlaneGeometry(0.66, 0.42),
      new T.MeshBasicMaterial({ map: TEX.makeScreen(title, lines), color: 0xffffff }));
    screen.position.set(0, 0.62, opts && opts.back ? -0.31 : 0.31);
    screen.rotation.x = -0.25;
    if (opts && opts.back) screen.rotation.y = Math.PI;
    g.add(screen);
    var glow = new T.PointLight(0x31ff9e, 0.35, 4, 2);
    glow.position.set(0, 0.75, 0.2);
    g.add(glow);
    return g;
  }

  function makeLocker() {
    var g = new T.Group();
    var body = new T.Mesh(new T.BoxGeometry(0.9, 2.0, 0.55),
      new T.MeshLambertMaterial({ map: TEX.locker }));
    body.position.y = 1.0;
    g.add(body);
    var handle = new T.Mesh(new T.BoxGeometry(0.05, 0.16, 0.06), new T.MeshLambertMaterial({ color: 0x8b93a1 }));
    handle.position.set(0.32, 0.95, 0.29);
    g.add(handle);
    var glowRed = new T.MeshBasicMaterial({ color: 0xff2a2a, transparent: true, opacity: 0.9 });
    var led = new T.Mesh(new T.BoxGeometry(0.04, 0.04, 0.02), glowRed);
    led.position.set(-0.3, 1.8, 0.28);
    g.add(led);
    g.userData.ledMat = glowRed;
    return g;
  }

  function makeCrate() {
    var m = new T.Mesh(new T.BoxGeometry(0.95, 0.95, 0.95), new T.MeshLambertMaterial({ map: TEX.crate }));
    m.position.y = 0.48;
    return m;
  }

  function makeBarrel() {
    var m = new T.Mesh(new T.CylinderGeometry(0.34, 0.34, 0.95, 8), new T.MeshLambertMaterial({ map: TEX.barrel }));
    m.position.y = 0.48;
    return m;
  }

  function makeRack() {
    var g = new T.Group();
    var body = new T.Mesh(new T.BoxGeometry(0.65, 2.3, 0.45), new T.MeshLambertMaterial({ map: TEX.rack }));
    body.position.y = 1.15;
    g.add(body);
    return g;
  }

  function makeMirror() {
    var g = new T.Group();
    var frame = new T.Mesh(new T.BoxGeometry(1.05, 1.65, 0.06), new T.MeshLambertMaterial({ color: 0x23262e }));
    frame.position.y = 0.85;
    g.add(frame);
    var glass = new T.Mesh(new T.PlaneGeometry(0.95, 1.55),
      new T.MeshStandardMaterial({ color: 0x1a2330, metalness: 0.9, roughness: 0.08 }));
    glass.position.set(0, 0.85, 0.035);
    g.add(glass);
    var edge = new T.Mesh(new T.BoxGeometry(1.05, 0.05, 0.08), new T.MeshBasicMaterial({ color: 0x39e6ff }));
    edge.position.y = 1.68;
    g.add(edge);
    return g;
  }

  function makeTeddy() {
    var g = new T.Group();
    var body = new T.Mesh(new T.BoxGeometry(0.34, 0.24, 0.5), new T.MeshLambertMaterial({ color: 0x6b4a2f }));
    body.position.y = 0.22;
    g.add(body);
    var head = new T.Mesh(new T.BoxGeometry(0.2, 0.18, 0.2), new T.MeshLambertMaterial({ color: 0x7a5636 }));
    head.position.set(0, 0.46, 0.2);
    g.add(head);
    var e1 = new T.Mesh(new T.BoxGeometry(0.06, 0.06, 0.03), new T.MeshBasicMaterial({ color: 0x111111 }));
    e1.position.set(-0.06, 0.5, 0.3);
    var e2 = e1.clone(); e2.position.x = 0.06;
    g.add(e1); g.add(e2);
    var ear1 = new T.Mesh(new T.BoxGeometry(0.08, 0.08, 0.05), new T.MeshLambertMaterial({ color: 0x6b4a2f }));
    ear1.position.set(-0.08, 0.57, 0.18);
    var ear2 = ear1.clone(); ear2.position.x = 0.08;
    g.add(ear1); g.add(ear2);
    var tag = new T.Mesh(new T.PlaneGeometry(0.14, 0.08), new T.MeshBasicMaterial({ map: TEX.makeScreen('', ['НЕ НАСТОЯЩАЯ', 'НАВЕРНОЕ']) }));
    tag.position.set(0.12, 0.28, 0.26);
    g.add(tag);
    return g;
  }

  function makePoster(lines, bg, accent) {
    var m = new T.Mesh(new T.PlaneGeometry(0.9, 1.24),
      new T.MeshBasicMaterial({ map: TEX.makePoster(lines, bg, accent) }));
    return m;
  }

  function makeBed() {
    var g = new T.Group();
    var matWood = new T.MeshLambertMaterial({ color: 0x241a12 });
    // frame
    var f1 = new T.Mesh(new T.BoxGeometry(0.12, 0.5, 2.0), matWood);
    f1.position.set(-0.7, 0.25, 0);
    var f2 = f1.clone(); f2.position.x = 0.7;
    g.add(f1); g.add(f2);
    // headboard
    var hb = new T.Mesh(new T.BoxGeometry(1.55, 0.9, 0.1), matWood);
    hb.position.set(0, 0.45, -0.95);
    g.add(hb);
    // mattress
    var mat = new T.Mesh(new T.BoxGeometry(1.4, 0.3, 1.9), new T.MeshLambertMaterial({ color: 0x3d322a }));
    mat.position.set(0, 0.42, 0);
    g.add(mat);
    // blanket (dark red, worn)
    var bl = new T.Mesh(new T.BoxGeometry(1.4, 0.08, 1.3), new T.MeshLambertMaterial({ color: 0x4a1c1c }));
    bl.position.set(0, 0.58, 0.25);
    g.add(bl);
    // pillow
    var pl = new T.Mesh(new T.BoxGeometry(0.5, 0.12, 0.3), new T.MeshLambertMaterial({ color: 0x4a443c }));
    pl.position.set(0, 0.58, -0.62);
    g.add(pl);
    return g;
  }

  function makeChair() {
    var g = new T.Group();
    var mat = new T.MeshLambertMaterial({ color: 0x2e2317 });
    var seat = new T.Mesh(new T.BoxGeometry(0.42, 0.07, 0.42), mat);
    seat.position.y = 0.42;
    g.add(seat);
    var back = new T.Mesh(new T.BoxGeometry(0.42, 0.5, 0.07), mat);
    back.position.set(0, 0.7, -0.18);
    g.add(back);
    for (var i = -1; i <= 1; i += 2) {
      var l1 = new T.Mesh(new T.BoxGeometry(0.05, 0.42, 0.05), mat);
      l1.position.set(i * 0.16, 0.21, 0.14);
      var l2 = new T.Mesh(new T.BoxGeometry(0.05, 0.42, 0.05), mat);
      l2.position.set(i * 0.16, 0.21, -0.14);
      g.add(l1); g.add(l2);
    }
    return g;
  }

  function makeTable() {
    var g = new T.Group();
    var mat = new T.MeshLambertMaterial({ color: 0x33271a });
    var top = new T.Mesh(new T.BoxGeometry(1.3, 0.08, 0.85), mat);
    top.position.y = 0.72;
    g.add(top);
    for (var i = -1; i <= 1; i += 2) {
      for (var j = -1; j <= 1; j += 2) {
        var leg = new T.Mesh(new T.BoxGeometry(0.08, 0.72, 0.08), mat);
        leg.position.set(i * 0.55, 0.36, j * 0.32);
        g.add(leg);
      }
    }
    // worn plate on top
    var plate = new T.Mesh(new T.BoxGeometry(0.5, 0.015, 0.35), new T.MeshLambertMaterial({ color: 0x6a5a3a }));
    plate.position.set(0, 0.77, 0);
    g.add(plate);
    var cup = new T.Mesh(new T.CylinderGeometry(0.05, 0.05, 0.1, 6), new T.MeshLambertMaterial({ color: 0x8a1a1a }));
    cup.position.set(0.3, 0.83, 0.15);
    g.add(cup);
    return g;
  }

  function makePlant() {
    var g = new T.Group();
    var pot = new T.Mesh(new T.CylinderGeometry(0.16, 0.13, 0.25, 6), new T.MeshLambertMaterial({ color: 0x5a3a22 }));
    pot.position.y = 0.13;
    g.add(pot);
    // dead stems
    var stemMat = new T.MeshLambertMaterial({ color: 0x2a3a1e });
    for (var i = 0; i < 4; i++) {
      var st = new T.Mesh(new T.BoxGeometry(0.02, 0.4 + Math.random() * 0.2, 0.02), stemMat);
      st.position.set((Math.random() - 0.5) * 0.2, 0.4 + Math.random() * 0.1, (Math.random() - 0.5) * 0.2);
      st.rotation.z = (Math.random() - 0.5) * 0.4;
      st.rotation.x = (Math.random() - 0.5) * 0.4;
      g.add(st);
    }
    return g;
  }

  function makeLamp() {
    // wall-mounted flickering lamp (emissive, decorative — no light source)
    var g = new T.Group();
    var arm = new T.Mesh(new T.BoxGeometry(0.05, 0.05, 0.25), new T.MeshLambertMaterial({ color: 0x1a1a20 }));
    arm.position.z = -0.1;
    g.add(arm);
    var bulbMat = new T.MeshBasicMaterial({ color: 0xffddaa });
    var bulb = new T.Mesh(new T.BoxGeometry(0.12, 0.16, 0.12), bulbMat);
    bulb.position.set(0, 0, 0.06);
    g.add(bulb);
    g.userData.bulbMat = bulbMat;
    return g;
  }

  function makePadlock() {
    var g = new T.Group();
    var body = new T.Mesh(new T.BoxGeometry(0.16, 0.16, 0.06), new T.MeshLambertMaterial({ color: 0xc9a13a }));
    body.position.y = 0;
    g.add(body);
    var shackle = new T.Mesh(new T.TorusGeometry(0.06, 0.018, 6, 10, Math.PI), new T.MeshLambertMaterial({ color: 0x8a7a1e }));
    shackle.position.y = 0.1;
    shackle.rotation.x = Math.PI;
    g.add(shackle);
    return g;
  }

  function makeDoorFrame() {
    var g = new T.Group();
    var mat = new T.MeshLambertMaterial({ map: TEX.door });
    var panel = new T.Mesh(new T.BoxGeometry(1.7, 2.6, 0.12), mat);
    panel.position.y = 1.3;
    panel.position.z = 0;
    g.add(panel);
    var frameL = new T.Mesh(new T.BoxGeometry(0.12, 2.6, 0.3), new T.MeshLambertMaterial({ color: 0x1c1f26 }));
    frameL.position.set(-0.91, 1.3, 0);
    var frameR = frameL.clone(); frameR.position.x = 0.91;
    g.add(frameL); g.add(frameR);
    var bar = new T.Mesh(new T.BoxGeometry(1.94, 0.12, 0.3), new T.MeshLambertMaterial({ color: 0x1c1f26 }));
    bar.position.y = 2.6;
    g.add(bar);
    g.userData.panel = panel;
    return g;
  }

  function makeWindow() {
    var g = new T.Group();
    var frame = new T.Mesh(new T.BoxGeometry(1.9, 1.3, 0.15), new T.MeshLambertMaterial({ color: 0x20232b }));
    frame.position.y = 1.5;
    g.add(frame);
    var glass = new T.Mesh(new T.PlaneGeometry(1.7, 1.1), new T.MeshBasicMaterial({
      map: TEX.glass, transparent: true, opacity: 0.85, color: 0x88bbcc
    }));
    glass.position.z = 0.09;
    glass.position.y = 1.5;
    g.add(glass);
    var cross = new T.Mesh(new T.BoxGeometry(0.08, 1.1, 0.06), new T.MeshLambertMaterial({ color: 0x20232b }));
    cross.position.set(0, 1.5, 0.1);
    g.add(cross);
    return g;
  }

  function makePedestal() {
    var g = new T.Group();
    var base = new T.Mesh(new T.CylinderGeometry(0.85, 1.0, 0.5, 10), new T.MeshLambertMaterial({ color: 0x232733 }));
    base.position.y = 0.25;
    g.add(base);
    var pillar = new T.Mesh(new T.CylinderGeometry(0.35, 0.5, 1.0, 10), new T.MeshLambertMaterial({ color: 0x1a1d26 }));
    pillar.position.y = 1.0;
    g.add(pillar);
    var core = new T.Mesh(new T.SphereGeometry(0.4, 10, 8), new T.MeshBasicMaterial({ color: 0x39e6ff }));
    core.position.y = 1.65;
    g.add(core);
    var screen = new T.Mesh(new T.PlaneGeometry(0.8, 0.5),
      new T.MeshBasicMaterial({ map: TEX.makeScreen('ЯДРО · К-99', ['СОСТОЯНИЕ: ПРОСНУЛАСЬ', 'ПОДПИСЬ: ОБЯЗАТЕЛЬНА']) }));
    screen.position.set(0, 1.1, 0.55);
    g.add(screen);
    var glow = new T.PointLight(0x39e6ff, 0.5, 6, 2);
    glow.position.set(0, 1.7, 0);
    g.add(glow);
    g.userData.coreMat = core.material;
    return g;
  }

  function makeExitDoor() {
    var g = new T.Group();
    var mat = new T.MeshLambertMaterial({ map: TEX.door });
    var p1 = new T.Mesh(new T.BoxGeometry(1.7, 2.6, 0.15), mat);
    p1.position.set(-0.9, 1.3, 0);
    var p2 = new T.Mesh(new T.BoxGeometry(1.7, 2.6, 0.15), mat);
    p2.position.set(0.9, 1.3, 0);
    g.add(p1); g.add(p2);
    var bar = new T.Mesh(new T.BoxGeometry(3.8, 0.15, 0.35), new T.MeshLambertMaterial({ color: 0x1c1f26 }));
    bar.position.y = 2.62;
    g.add(bar);
    var sign = new T.Mesh(new T.PlaneGeometry(1.8, 0.4), new T.MeshBasicMaterial({
      map: TEX.makeScreen('', ['ВЫХОД', 'ДЛЯ ЖИВЫХ'])
    }));
    sign.position.set(0, 3.0, 0);
    g.add(sign);
    var lampMat = new T.MeshBasicMaterial({ color: 0xff2a2a });
    var lamp = new T.Mesh(new T.BoxGeometry(2.2, 0.12, 0.2), lampMat);
    lamp.position.set(0, 3.25, 0);
    g.add(lamp);
    g.userData.lampMat = lampMat;
    // 3 padlocks (Granny-style: collect all journals = remove all locks)
    var locks = [];
    for (var li = 0; li < 3; li++) {
      var lock = makePadlock();
      lock.position.set(-0.45 + li * 0.45, 1.15, 0.1);
      g.add(lock);
      locks.push(lock);
    }
    g.userData.locks = locks;
    return g;
  }

  K.assets = {
    buildTextures: buildTextures,
    drawPixelFace: drawPixelFace,
    randomFaceVariant: randomFaceVariant,
    FACE_VARIANTS: FACE_VARIANTS,
    makeMare: makeMare,
    makeTerminal: makeTerminal,
    makeLocker: makeLocker,
    makeCrate: makeCrate,
    makeBarrel: makeBarrel,
    makeRack: makeRack,
    makeMirror: makeMirror,
    makeTeddy: makeTeddy,
    makePoster: makePoster,
    makeDoorFrame: makeDoorFrame,
    makeBed: makeBed,
    makePadlock: makePadlock,
    makeChair: makeChair,
    makeTable: makeTable,
    makePlant: makePlant,
    makeLamp: makeLamp,
    makeWindow: makeWindow,
    makePedestal: makePedestal,
    makeExitDoor: makeExitDoor,
    TEX: TEX
  };
  if (typeof globalThis !== 'undefined') globalThis.K = K;
  if (typeof module !== 'undefined' && module.exports) module.exports = K;
})();
