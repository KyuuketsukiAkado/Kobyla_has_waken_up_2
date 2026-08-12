/* KOBYLA HAS WAKEN UP 2 — MAP (Bunker-7 layout: carve-based grid, props, zones) */
(function () {
  var K = (typeof window !== 'undefined' && window.K) || globalThis.K || {};
  var T = (typeof THREE !== 'undefined') ? THREE : null;

  var W = 44, H = 30;
  var CELL = 2;

  // carve rectangles [x0,y0,x1,y1] inclusive — floor cells
  var CARVES = [
    [2, 2, 8, 6],      // reception
    [9, 4, 9, 4],      // reception -> corridor A gap
    [10, 2, 12, 20],   // corridor A
    [10, 21, 12, 21],  // corridor A -> corridor B
    [14, 2, 22, 8],    // lab
    [13, 5, 13, 5],    // corridor A -> lab gap
    [14, 10, 22, 16],  // server room
    [13, 13, 13, 13],  // corridor A -> server gap
    [27, 13, 28, 21],  // dark room (window at row 21)
    [33, 1, 34, 15],   // exit corridor
    [32, 15, 41, 20],  // core
    [36, 21, 36, 21],  // core door gap
    [2, 22, 41, 24],   // corridor B
    [4, 25, 5, 25],    // corridor B -> canteen gap
    [2, 26, 10, 28],   // canteen
    [15, 25, 16, 25],  // corridor B -> storage gap
    [13, 26, 21, 28]   // storage
  ];

  var grid = []; // 1 = wall, 0 = floor
  for (var r = 0; r < H; r++) { grid.push(new Array(W).fill(1)); }
  CARVES.forEach(function (c) {
    for (var y = c[1]; y <= c[3]; y++)
      for (var x = c[0]; x <= c[2]; x++) grid[y][x] = 0;
  });

  // special wall cells: windows (walls in grid, but rendered as glass)
  var WINDOW_CELLS = { '27,21': true, '28,21': true };
  grid[21][27] = 1; grid[21][28] = 1;

  // blocked cells (prop obstacles) — filled during build
  var propsBlocked = {};

  // zones for location names
  var ZONES = [
    { id: 'reception', x0: 2, y0: 2, x1: 8, y1: 6, name: 'zoneReception' },
    { id: 'lab', x0: 14, y0: 2, x1: 22, y1: 8, name: 'zoneLab' },
    { id: 'server', x0: 14, y0: 10, x1: 22, y1: 16, name: 'zoneServer' },
    { id: 'corridorA', x0: 10, y0: 2, x1: 12, y1: 21, name: 'zoneCorridorA' },
    { id: 'dark', x0: 26, y0: 12, x1: 29, y1: 21, name: 'zoneDark' },
    { id: 'corridorB', x0: 2, y0: 22, x1: 41, y1: 24, name: 'zoneCorridorB' },
    { id: 'canteen', x0: 2, y0: 26, x1: 10, y1: 28, name: 'zoneCanteen' },
    { id: 'storage', x0: 13, y0: 26, x1: 21, y1: 28, name: 'zoneStorage' },
    { id: 'core', x0: 32, y0: 15, x1: 41, y1: 20, name: 'zoneCore' },
    { id: 'exitcorr', x0: 33, y0: 1, x1: 34, y1: 15, name: 'zoneExit' }
  ];

  var SPAWNS = {
    player: { c: 5, r: 4, yaw: 0 },          // reception, facing south (+z)
    mareWindow: { c: 28, r: 18 },             // dark room for scripted window scene
    mareChase: { c: 26, r: 23 },              // corridor B mid (scripted chase start)
    mareAmbient: [
      { c: 11, r: 6 }, { c: 11, r: 18 }, { c: 20, r: 23 }, { c: 38, r: 23 }, { c: 6, r: 23 }, { c: 17, r: 27 }
    ],
    mareCore: { c: 36, r: 20 }                // finale entrance
  };

  var props = [
    // reception
    { type: 'briefing', c: 6, r: 4, rot: 0 },
    { type: 'poster', c: 3, r: 3, rot: Math.PI, kind: 1 },
    { type: 'plant', c: 4, r: 2, rot: 0 },
    { type: 'chair', c: 3, r: 4, rot: Math.PI },
    { type: 'lamp', c: 8, r: 2, rot: 0 },
    { type: 'lamp', c: 2, r: 5, rot: 0 },
    // lab
    { type: 'journal1', c: 21, r: 6, rot: Math.PI },
    { type: 'terminal', c: 15, r: 4, rot: 0 },
    { type: 'terminal', c: 17, r: 5, rot: 0 },
    { type: 'rack', c: 19, r: 3 },
    { type: 'crate', c: 15, r: 7 },
    { type: 'poster', c: 16, r: 7, rot: Math.PI / 2, kind: 3 },
    // server
    { type: 'journal2', c: 21, r: 14, rot: Math.PI },
    { type: 'rack', c: 19, r: 11 },
    { type: 'rack', c: 17, r: 15 },
    { type: 'rack', c: 19, r: 15 },
    { type: 'rack', c: 15, r: 11 },
    { type: 'crate', c: 22, r: 10 },
    // corridor A (edges — the middle stays clear)
    { type: 'crate', c: 10, r: 8 },
    { type: 'crate', c: 12, r: 10 },
    { type: 'barrel', c: 10, r: 16 },
    { type: 'crate', c: 12, r: 18 },
    { type: 'lamp', c: 11, r: 3, rot: 0 },
    { type: 'lamp', c: 11, r: 19, rot: 0 },
    // corridor B
    { type: 'locker', c: 5, r: 23, rot: Math.PI },
    { type: 'locker', c: 6, r: 23, rot: Math.PI },
    { type: 'locker', c: 39, r: 23, rot: 0 },
    { type: 'locker', c: 38, r: 23, rot: 0 },
    { type: 'bed', c: 16, r: 23, rot: 0 },
    { type: 'bed', c: 31, r: 23, rot: Math.PI },
    { type: 'crate', c: 6, r: 24 },
    { type: 'barrel', c: 11, r: 24 },
    { type: 'crate', c: 26, r: 24 },
    { type: 'barrel', c: 34, r: 24 },
    { type: 'chair', c: 21, r: 24, rot: Math.PI / 2 },
    { type: 'poster', c: 21, r: 23, rot: Math.PI, kind: 2 },
    { type: 'poster', c: 34, r: 23, rot: 0, kind: 3 },
    // canteen
    { type: 'journal3', c: 6, r: 27, rot: Math.PI / 2 },
    { type: 'mirror', c: 8, r: 27, rot: Math.PI },
    { type: 'teddy', c: 3, r: 27, rot: 0 },
    { type: 'poster', c: 2, r: 27, rot: Math.PI / 2, kind: 4 },
    { type: 'table', c: 5, r: 26, rot: 0 },
    { type: 'chair', c: 4, r: 26, rot: 0 },
    { type: 'chair', c: 6, r: 26, rot: Math.PI },
    { type: 'barrel', c: 9, r: 28 },
    { type: 'plant', c: 2, r: 26, rot: 0 },
    // storage
    { type: 'crate', c: 16, r: 27 },
    { type: 'crate', c: 18, r: 27 },
    { type: 'barrel', c: 20, r: 27 },
    { type: 'crate', c: 15, r: 28 },
    { type: 'crate', c: 19, r: 28 },
    { type: 'barrel', c: 14, r: 26 },
    { type: 'lamp', c: 13, r: 28, rot: 0 },
    // core
    { type: 'pedestal', c: 36, r: 18, rot: 0 },
    { type: 'rack', c: 34, r: 17 },
    { type: 'rack', c: 39, r: 17 },
    { type: 'crate', c: 33, r: 19 },
    { type: 'lamp', c: 36, r: 16, rot: 0 },
    // exit corridor
    { type: 'crate', c: 34, r: 8 },
    { type: 'lamp', c: 34, r: 12, rot: 0 },
    // exit door (double)
    { type: 'exitdoor', c: 33, r: 1, rot: 0 },
    // doors (single)
    { type: 'door', c: 36, r: 21, rot: 0, locked: true, coreDoor: true }
  ];

  var DOOR_PROPS = {};   // key "c,r" -> prop def
  var interactMeshes = [];
  var lampMeshes = [];

  // Granny-style patrol route (mare walks the house like Granny does)
  var PATROL_ROUTE = [
    { c: 5, r: 4 },   // reception
    { c: 11, r: 6 },  // corridor A top
    { c: 18, r: 5 },  // lab
    { c: 13, r: 5 },
    { c: 11, r: 10 },
    { c: 18, r: 13 }, // server
    { c: 13, r: 13 },
    { c: 11, r: 18 },
    { c: 11, r: 20 },
    { c: 4, r: 23 },  // corridor B west
    { c: 11, r: 23 },
    { c: 20, r: 23 },
    { c: 30, r: 23 },
    { c: 38, r: 23 }, // corridor B east
    { c: 33, r: 23 },
    { c: 33, r: 20 },
    { c: 36, r: 23 },
    { c: 30, r: 23 },
    { c: 22, r: 23 },
    { c: 11, r: 23 },
    { c: 5, r: 27 },  // canteen
    { c: 8, r: 27 },
    { c: 17, r: 27 }, // storage
    { c: 20, r: 27 },
    { c: 17, r: 23 },
    { c: 11, r: 23 },
    { c: 11, r: 18 },
    { c: 11, r: 10 },
    { c: 11, r: 6 },
    { c: 5, r: 4 }
  ];

  var map = {
    W: W, H: H, CELL: CELL, grid: grid, props: props,
    SPAWNS: SPAWNS, ZONES: ZONES, WINDOW_CELLS: WINDOW_CELLS,
    interactMeshes: interactMeshes,
    propsBlocked: propsBlocked,
    DOOR_PROPS: DOOR_PROPS,
    PATROL_ROUTE: PATROL_ROUTE,
    lampMeshes: lampMeshes,

    isWall: function (c, r) {
      if (c < 0 || r < 0 || c >= W || r >= H) return true;
      return grid[r][c] === 1;
    },
    isFloor: function (c, r) { return !map.isWall(c, r); },
    isWalkable: function (c, r) {
      if (map.isWall(c, r)) return false;
      if (propsBlocked[c + ',' + r]) return false;
      return true;
    },
    cellToWorld: function (c, r) { return { x: (c + 0.5) * CELL, z: (r + 0.5) * CELL }; },
    worldToCell: function (x, z) { return { c: Math.floor(x / CELL), r: Math.floor(z / CELL) }; },

    zoneAt: function (c, r) {
      for (var i = 0; i < ZONES.length; i++) {
        var z = ZONES[i];
        if (c >= z.x0 && c <= z.x1 && r >= z.y0 && r <= z.y1) return z;
      }
      return null;
    },

    // Bresenham LOS between cells
    hasLOS: function (c0, r0, c1, r1) {
      var dc = Math.abs(c1 - c0), dr = Math.abs(r1 - r0);
      var sc = c0 < c1 ? 1 : -1, sr = r0 < r1 ? 1 : -1;
      var err = dc - dr, c = c0, r = r0;
      while (!(c === c1 && r === r1)) {
        if (c !== c0 || r !== r0) {
          if (map.isWall(c, r)) return false;
        }
        var e2 = 2 * err;
        if (e2 > -dr) { err -= dr; c += sc; }
        if (e2 < dc) { err += dc; r += sr; }
      }
      return true;
    },

    // A* on grid (4-dir)
    findPath: function (c0, r0, c1, r1, maxNodes) {
      if (!map.isWalkable(c1, r1)) return null;
      var open = [{ c: c0, r: r0, g: 0, f: Math.abs(c1 - c0) + Math.abs(r1 - r0), prev: null }];
      var closed = {}, key;
      var iter = 0;
      while (open.length && iter < (maxNodes || 600)) {
        iter++;
        var best = 0;
        for (var i = 1; i < open.length; i++) if (open[i].f < open[best].f) best = i;
        var cur = open.splice(best, 1)[0];
        key = cur.c + ',' + cur.r;
        if (key === (c1 + ',' + r1)) {
          var path = [];
          var n = cur;
          while (n) { path.push({ c: n.c, r: n.r }); n = n.prev; }
          path.reverse();
          return path;
        }
        if (closed[key]) continue;
        closed[key] = true;
        var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
        for (var d = 0; d < 4; d++) {
          var nc = cur.c + dirs[d][0], nr = cur.r + dirs[d][1];
          var k2 = nc + ',' + nr;
          if (closed[k2] || !map.isWalkable(nc, nr)) continue;
          // corner cutting prevention
          if (!map.isWalkable(cur.c + dirs[d][0], cur.r) || !map.isWalkable(cur.c, cur.r + dirs[d][1])) {
            if (map.isWall(cur.c + dirs[d][0], cur.r) && map.isWall(cur.c, cur.r + dirs[d][1])) continue;
          }
          var ng = cur.g + 1;
          var f = ng + Math.abs(c1 - nc) + Math.abs(r1 - nr);
          var existing = null;
          for (var o = 0; o < open.length; o++) if (open[o].c === nc && open[o].r === nr) { existing = open[o]; break; }
          if (existing) { if (ng < existing.g) { existing.g = ng; existing.f = f; existing.prev = cur; } }
          else open.push({ c: nc, r: nr, g: ng, f: f, prev: cur });
        }
      }
      return null;
    },

    buildMeshes: function (scene) {
      var TEX = K.assets.TEX;
      var wallGeo = new T.BoxGeometry(CELL, 3.0, CELL);
      var wallMat = new T.MeshLambertMaterial({ map: TEX.wall });
      var ceilMat = new T.MeshLambertMaterial({ map: TEX.ceiling });
      var floorMat = new T.MeshLambertMaterial({ map: TEX.floor });
      var count = 0;

      for (var r = 0; r < H; r++) {
        for (var c = 0; c < W; c++) {
          if (grid[r][c] === 1) {
            if (WINDOW_CELLS[c + ',' + r]) {
              // window into dark room
              var w = K.assets.makeWindow();
              w.position.set((c + 0.5) * CELL, 0, (r + 0.5) * CELL);
              w.rotation.y = 0;
              // wall stubs left/right
              var stubMat = new T.MeshLambertMaterial({ map: TEX.metalPanel });
              var s1 = new T.Mesh(new T.BoxGeometry(0.3, 3.0, CELL), stubMat);
              s1.position.set((c + 0.15) * CELL, 1.5, (r + 0.5) * CELL);
              var s2 = new T.Mesh(new T.BoxGeometry(0.3, 3.0, CELL), stubMat);
              s2.position.set((c + 0.85) * CELL, 1.5, (r + 0.5) * CELL);
              scene.add(s1); scene.add(s2);
              scene.add(w);
              K.engine.addCollider(c * CELL, (c + 1) * CELL, r * CELL, (r + 1) * CELL);
            } else {
              var m = new T.Mesh(wallGeo, wallMat);
              m.position.set((c + 0.5) * CELL, 1.5, (r + 0.5) * CELL);
              scene.add(m);
              K.engine.addCollider(c * CELL, (c + 1) * CELL, r * CELL, (r + 1) * CELL);
              count++;
            }
          } else {
            // floor
            var f = new T.Mesh(new T.BoxGeometry(CELL, 0.2, CELL), floorMat);
            f.position.set((c + 0.5) * CELL, -0.1, (r + 0.5) * CELL);
            scene.add(f);
            // ceiling
            var cl = new T.Mesh(new T.BoxGeometry(CELL, 0.2, CELL), ceilMat);
            cl.position.set((c + 0.5) * CELL, 3.1, (r + 0.5) * CELL);
            scene.add(cl);
          }
        }
      }
      // boundary walls (outer)
      // (already walls since grid border is all 1)

      // lights per zone
      map.buildLights(scene);

      // props
      props.forEach(function (p) { map.placeProp(scene, p); });
    },

    buildLights: function (scene) {
      var zones = [
        { c: 5, r: 4, color: 0x9fd8ff, i: 0.55 },
        { c: 18, r: 5, color: 0x9fd8ff, i: 0.55 },
        { c: 18, r: 13, color: 0x9fd8ff, i: 0.5 },
        { c: 11, r: 8, color: 0x88c8e8, i: 0.45 },
        { c: 11, r: 16, color: 0x88c8e8, i: 0.45 },
        { c: 20, r: 23, color: 0x88c8e8, i: 0.5 },
        { c: 6, r: 23, color: 0x88c8e8, i: 0.4 },
        { c: 30, r: 23, color: 0xff6a5a, i: 0.35 }, // red zone near core
        { c: 6, r: 27, color: 0xe8b86a, i: 0.5 },
        { c: 17, r: 27, color: 0xe8b86a, i: 0.4 },
        { c: 36, r: 18, color: 0x39e6ff, i: 0.6 },
        { c: 33, r: 8, color: 0x88c8e8, i: 0.4 }
      ];
      var group = new T.Group();
      zones.forEach(function (z) {
        var pl = new T.PointLight(z.color, z.i, 11, 2);
        pl.position.set((z.c + 0.5) * 2, 2.7, (z.r + 0.5) * 2);
        group.add(pl);
      });
      // dark room: no light (pure dark)
      scene.add(group);
      map.lightGroup = group;
    },

    flickerLights: function (amt) {
      if (!map.lightGroup) return;
      var children = map.lightGroup.children;
      for (var i = 0; i < children.length; i++) {
        children[i].intensity = children[i].intensity * (0.3 + Math.random() * 0.7 * (1 - amt));
      }
      // wall lamps buzz in the dark
      for (var l = 0; l < lampMeshes.length; l++) {
        var bm = lampMeshes[l].userData.bulbMat;
        if (!bm) continue;
        var on = Math.random() < (0.75 - amt * 0.5);
        bm.color.setHex(on ? 0xffddaa : 0x1a1208);
      }
    },

    placeProp: function (scene, p) {
      var x = (p.c + 0.5) * CELL, z = (p.r + 0.5) * CELL;
      var mesh, userData = { prop: p, active: false };
      switch (p.type) {
        case 'briefing': {
          var term = K.assets.makeTerminal('БРИФИНГ НАБЛЮДАТЕЛЯ', ['[E] — ЧИТАТЬ']);
          mesh = term; userData.active = true; userData.kind = 'briefing';
          break;
        }
        case 'terminal': {
          mesh = K.assets.makeTerminal('СЕКТОР-0 · УЗЕЛ 7', ['СОСТОЯНИЕ: НОРМА', 'НЕ СМОТРИ НАЗАД', 'ЭТО НЕ ШУТКА. ЛАДНО.', 'ЭТО ШУТКА. НО НЕ СМЕШНАЯ.']);
          break;
        }
        case 'journal1': {
          mesh = K.assets.makeTerminal('ЖУРНАЛ №1', ['[E] — ИЗУЧИТЬ']);
          userData.active = true; userData.kind = 'journal'; userData.idx = 1;
          break;
        }
        case 'journal2': {
          mesh = K.assets.makeTerminal('ЖУРНАЛ №2', ['[E] — ИЗУЧИТЬ']);
          userData.active = true; userData.kind = 'journal'; userData.idx = 2;
          break;
        }
        case 'journal3': {
          mesh = K.assets.makeTerminal('ЖУРНАЛ №3', ['[E] — ИЗУЧИТЬ']);
          userData.active = true; userData.kind = 'journal'; userData.idx = 3;
          break;
        }
        case 'poster': {
          mesh = K.assets.makePoster(
            p.kind === 1 ? K.text.poster1.split('\n') : p.kind === 2 ? K.text.poster2.split('\n') : p.kind === 3 ? K.text.poster3.split('\n') : K.text.poster4.split('\n'),
            p.kind === 4 ? '#3a2330' : '#23303a', p.kind === 2 ? '#c9a13a' : '#c93a2a'
          );
          mesh.position.y = 1.55;
          userData.active = true; userData.kind = 'poster'; userData.text = K.text['poster' + p.kind];
          break;
        }
        case 'locker': {
          mesh = K.assets.makeLocker();
          K.engine.setBlockedCell(p.c, p.r, true);
          propsBlocked[p.c + ',' + p.r] = true;
          userData.active = true; userData.kind = 'locker';
          break;
        }
        case 'crate': {
          mesh = K.assets.makeCrate();
          K.engine.setBlockedCell(p.c, p.r, true);
          propsBlocked[p.c + ',' + p.r] = true;
          break;
        }
        case 'barrel': {
          mesh = K.assets.makeBarrel();
          K.engine.setBlockedCell(p.c, p.r, true);
          propsBlocked[p.c + ',' + p.r] = true;
          break;
        }
        case 'rack': {
          mesh = K.assets.makeRack();
          K.engine.setBlockedCell(p.c, p.r, true);
          propsBlocked[p.c + ',' + p.r] = true;
          break;
        }
        case 'mirror': {
          mesh = K.assets.makeMirror();
          userData.active = true; userData.kind = 'mirror';
          break;
        }
        case 'bed': {
          mesh = K.assets.makeBed();
          K.engine.setBlockedCell(p.c, p.r, true);
          propsBlocked[p.c + ',' + p.r] = true;
          userData.active = true; userData.kind = 'bed';
          break;
        }
        case 'chair': {
          mesh = K.assets.makeChair();
          K.engine.setBlockedCell(p.c, p.r, true);
          propsBlocked[p.c + ',' + p.r] = true;
          break;
        }
        case 'table': {
          mesh = K.assets.makeTable();
          K.engine.setBlockedCell(p.c, p.r, true);
          propsBlocked[p.c + ',' + p.r] = true;
          break;
        }
        case 'plant': {
          mesh = K.assets.makePlant();
          K.engine.setBlockedCell(p.c, p.r, true);
          propsBlocked[p.c + ',' + p.r] = true;
          break;
        }
        case 'lamp': {
          mesh = K.assets.makeLamp();
          // wall fixture — rotate to hug the nearest wall edge
          mesh.position.set(x, 2.3, z);
          userData.bulbMat = mesh.userData.bulbMat;
          break;
        }
        case 'teddy': {
          mesh = K.assets.makeTeddy();
          userData.active = true; userData.kind = 'teddy';
          break;
        }
        case 'pedestal': {
          mesh = K.assets.makePedestal();
          userData.active = true; userData.kind = 'pedestal';
          K.engine.setBlockedCell(p.c, p.r, true);
          propsBlocked[p.c + ',' + p.r] = true;
          break;
        }
        case 'exitdoor': {
          mesh = K.assets.makeExitDoor();
          userData.active = true; userData.kind = 'exitdoor';
          // keep padlock refs (mesh.userData gets overwritten below)
          userData.locks = mesh.userData.locks;
          p.mesh = mesh;
          break;
        }
        case 'door': {
          mesh = K.assets.makeDoorFrame();
          userData.active = true; userData.kind = 'door';
          userData.locked = !!p.locked;
          userData.panel = mesh.userData.panel;
          DOOR_PROPS[p.c + ',' + p.r] = p;
          p.mesh = mesh;
          break;
        }
      }
      if (!mesh) return;
      mesh.position.set(x, 0, z);
      if (p.rot) mesh.rotation.y = p.rot;
      mesh.userData = userData;
      scene.add(mesh);
      interactMeshes.push(mesh);

      // player circle-colliders for props (can't walk through them)
      var propR = {
        crate: 0.5, barrel: 0.38, rack: 0.38, locker: 0.5, pedestal: 0.6,
        terminal: 0.42, teddy: 0.2, mirror: 0.45, briefing: 0.42, bed: 0.75,
        chair: 0.3, table: 0.6, plant: 0.25
      };
      if (propR[p.type]) {
        K.engine.addCircleCollider(x, z, propR[p.type]);
      }
      // lamps: flicker in the dark
      if (p.type === 'lamp' && mesh.userData.bulbMat) {
        mesh.userData.bulbMat.color.setHex(Math.random() < 0.3 ? 0x664422 : 0xffddaa);
        map.lampMeshes.push(mesh);
      }

      // door colliders (block movement through closed doors)
      if (p.type === 'door' || p.type === 'exitdoor') {
        var col = { minX: x - CELL / 2, maxX: x + CELL / 2, minZ: z - CELL / 2, maxZ: z + CELL / 2 };
        K.engine.addCollider(col.minX, col.maxX, col.minZ, col.maxZ);
        p.collider = col;
        if (p.type === 'exitdoor') {
          // second cell of the double door
          var x2 = (p.c + 1.5) * CELL;
          var col2 = { minX: x2 - CELL / 2, maxX: x2 + CELL / 2, minZ: z - CELL / 2, maxZ: z + CELL / 2 };
          K.engine.addCollider(col2.minX, col2.maxX, col2.minZ, col2.maxZ);
          p.collider2 = col2;
        }
      }
    },

    update: function (dt) {
      // idle terminal screens flicker
    }
  };

  K.map = map;
  if (typeof globalThis !== 'undefined') globalThis.K = K;
  if (typeof module !== 'undefined' && module.exports) module.exports = K;
})();
