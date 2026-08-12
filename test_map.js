// Map verification harness (node)
const fs = require('fs');
const path = require('path');

global.window = undefined;
require(path.join(__dirname, 'src/text.js'));
require(path.join(__dirname, 'src/map.js'));
const K = globalThis.K;

const map = K.map;
const g = map.grid;
let ok = true;
function check(cond, msg) {
  if (!cond) { console.log('FAIL:', msg); ok = false; }
}

// 1. dimensions
check(g.length === map.H, 'grid height');
check(g.every(r => r.length === map.W), 'grid width');

// 2. BFS connectivity
function bfs(startC, startR) {
  const seen = {};
  const q = [[startC, startR]];
  seen[startC + ',' + startR] = true;
  while (q.length) {
    const [c, r] = q.shift();
    for (const [dc, dr] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const nc = c + dc, nr = r + dr;
      const key = nc + ',' + nr;
      if (seen[key]) continue;
      if (map.isWall(nc, nr)) continue;
      seen[key] = true;
      q.push([nc, nr]);
    }
  }
  return seen;
}

const spawn = map.SPAWNS.player;
const reach = bfs(spawn.c, spawn.r);
check(reach['6,4'], 'briefing terminal reachable');
check(reach['21,6'], 'journal1 (lab) reachable');
check(reach['21,14'], 'journal2 (server) reachable');
check(reach['6,27'], 'journal3 (canteen) reachable');
check(reach['36,19'], 'core pedestal interact tile reachable');
check(reach['33,1'], 'exit door reachable');
// dark room is SEALED by design (mare only, enters via window scene teleport)
check(!reach['28,18'], 'dark room is sealed (by design)');

// 3. props on floor
for (const p of map.props) {
  check(!map.isWall(p.c, p.r), 'prop ' + p.type + ' at (' + p.c + ',' + p.r + ') on floor');
  check(reach[p.c + ',' + p.r] || p.type === 'exitdoor', 'prop ' + p.type + ' reachable');
}

// 4. A* from spawn to core pedestal
const sp = map.cellToWorld(spawn.c, spawn.r);
const pc = map.worldToCell(sp.x, sp.z);
const pth = map.findPath(pc.c, pc.r, 36, 19, 900);
check(pth && pth.length > 10, 'A* path spawn->core exists (len=' + (pth ? pth.length : 'null') + ')');

// 5. A* for chase: from (3,23) to (36,19)
const pth2 = map.findPath(3, 23, 36, 19, 900);
check(pth2 && pth2.length > 20, 'A* chase path exists (len=' + (pth2 ? pth2.length : 'null') + ')');

// 6. LOS check: player at (27,23) -> mare at (28,18) should be BLOCKED (window wall)
check(!map.hasLOS(27, 23, 28, 18), 'LOS blocked through window');
// LOS in corridor B (no walls between)
check(map.hasLOS(10, 23, 20, 23), 'LOS open along corridor B');

// 7. patrol route: all waypoints walkable & reachable
{
  const route = map.PATROL_ROUTE;
  check(route.length > 10, 'patrol route exists');
  for (const wp of route) {
    check(map.isWalkable(wp.c, wp.r), 'patrol wp walkable (' + wp.c + ',' + wp.r + ')');
    check(reach[wp.c + ',' + wp.r], 'patrol wp reachable (' + wp.c + ',' + wp.r + ')');
  }
  // consecutive waypoints connected by A*
  for (let i = 0; i < route.length - 1; i++) {
    const a = route[i], b = route[i + 1];
    const p = map.findPath(a.c, a.r, b.c, b.r, 400);
    check(p && p.length > 0, 'patrol leg ' + i + ' connected (' + a.c + ',' + a.r + ')->(' + b.c + ',' + b.r + ')');
  }
}

// 8. print map
const legend = { T: ['briefing', 'journal1', 'journal2', 'journal3', 'terminal', 'pedestal'], L: ['locker'], C: ['crate'], B: ['barrel'], S: ['rack'], M: ['mirror'], Y: ['teddy'], P: ['poster'], D: ['door'], E: ['exitdoor'], W: 'window' };
const types = {};
for (const p of map.props) {
  const ch = Object.keys(legend).find(k => (Array.isArray(legend[k]) ? legend[k].includes(p.type) : legend[k] === p.type));
  types[p.c + ',' + p.r] = ch;
}
console.log('MAP ' + map.W + 'x' + map.H + ':');
let out = '';
for (let r = 0; r < map.H; r++) {
  let line = '';
  for (let c = 0; c < map.W; c++) {
    const key = c + ',' + r;
    if (types[key]) line += types[key];
    else if (map.WINDOW_CELLS[key]) line += 'w';
    else if (g[r][c] === 1) line += '#';
    else if (c === spawn.c && r === spawn.r) line += '@';
    else line += '.';
  }
  out += line + '\n';
}
console.log(out);

console.log(ok ? 'ALL MAP CHECKS PASSED' : 'MAP CHECKS FAILED');
process.exit(ok ? 0 : 1);
