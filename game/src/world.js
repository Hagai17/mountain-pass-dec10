// world.js — builds the seeded pass: nine connected regions, one quest, gear gates,
// and the changed pass you must cross again on the way home.
import { MAP_W, MAP_H, REGION_NAMES, QUESTS, BEASTS } from './config.js';
import { makeRng, key } from './random.js';

export const tileAt = (r, x, y) => (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) ? '#' : r.tiles[y][x];
export const setTile = (r, x, y, c) => { if (x >= 0 && y >= 0 && x < MAP_W && y < MAP_H) r.tiles[y][x] = c; };
export const walkable = (c) => !'#X%|'.includes(c);

function blankRegion(rng, idx) {
  const tiles = [];
  for (let y = 0; y < MAP_H; y++) {
    const row = [];
    for (let x = 0; x < MAP_W; x++) row.push(x === 0 || y === 0 || x === MAP_W - 1 || y === MAP_H - 1 ? '#' : '.');
    tiles.push(row);
  }
  // rock clusters and terrain flavour, denser higher up the pass
  const rocks = 14 + idx * 3;
  for (let i = 0; i < rocks; i++) {
    const x = rng.range(2, MAP_W - 3), y = rng.range(1, MAP_H - 2);
    setTile({ tiles }, x, y, '#');
    if (rng.chance(0.6)) setTile({ tiles }, x + rng.range(-1, 1), y + rng.range(-1, 1), '#');
  }
  const flavour = idx === 4 ? '=' : idx === 1 ? ':' : idx === 3 ? '^' : idx === 7 ? ':' : '^';
  for (let i = 0; i < 80; i++) {
    const x = rng.range(1, MAP_W - 2), y = rng.range(1, MAP_H - 2);
    if (tiles[y][x] === '.') tiles[y][x] = rng.chance(0.75) ? flavour : (idx >= 4 ? '=' : ':');
  }
  if (idx === 4) for (let y = 2; y < MAP_H - 2; y++) for (let x = 8; x < 23; x++) if (tiles[y][x] === '.') tiles[y][x] = '=';
  // a guaranteed winding path west<->east, so every region is always crossable
  let py = rng.range(4, MAP_H - 5);
  for (let x = 1; x < MAP_W - 1; x++) {
    if (tiles[py][x] === '#') tiles[py][x] = '.';
    if (rng.chance(0.35)) { py = Math.max(2, Math.min(MAP_H - 3, py + rng.pick([-1, 1]))); if (tiles[py][x] === '#') tiles[py][x] = '.'; }
  }
  return { idx, name: REGION_NAMES[idx], tiles, beasts: [], items: [], changed: false };
}

function freeSpot(rng, r, minX = 3) {
  for (let tries = 0; tries < 200; tries++) {
    const x = rng.range(minX, MAP_W - 3), y = rng.range(1, MAP_H - 2);
    if (walkable(tileAt(r, x, y)) && !r.beasts.some(b => b.x === x && b.y === y) && !r.items.some(i => i.x === x && i.y === y)) return { x, y };
  }
  return { x: MAP_W - 4, y: 8 };
}

function addBeast(r, kind, x, y) {
  const base = BEASTS[kind];
  r.beasts.push({ kind, name: base.name, glyph: base.glyph, color: base.color, hp: base.hp, maxHp: base.hp,
    dmg: base.dmg, x, y, awake: kind !== 'z', intent: null, blind: 0, lured: null, stole: null, id: r.beasts.length + 1 });
}

export function buildPass(seed) {
  const rng = makeRng('pass:' + seed);
  const quest = QUESTS[Math.abs(Number(seed) || 0) % 3];
  const regions = [];
  for (let i = 0; i < 9; i++) {
    const r = blankRegion(makeRng(seed + ':region:' + i), i);
    const midY = 8;
    if (i > 0) { setTile(r, 0, midY, '<'); setTile(r, 1, midY, '.'); }
    if (i < 8) { setTile(r, MAP_W - 1, midY, '>'); setTile(r, MAP_W - 2, midY, '.'); }
    if (i === 0) { setTile(r, 0, midY, '<'); } // home trail: leaving west after the quest wins
    regions.push(r);
  }
  // Region 6 (index 5): the Glass Chasm — a void column no boot can cross; rope bridges it.
  const chasm = regions[5];
  for (let y = 1; y < MAP_H - 1; y++) { setTile(chasm, 14, y, 'X'); setTile(chasm, 15, y, 'X'); }
  setTile(chasm, 13, 8, '.'); setTile(chasm, 16, 8, '.');
  // Gear found en route, placed before the danger it gates. Carry limit forces choices.
  const gearPlan = [[1, 'piton'], [2, 'rope'], [2, 'rope'], [3, 'bell'], [4, 'salt'], [6, 'lantern'], [6, 'salt'], [7, 'rope']];
  for (const [ri, g] of gearPlan) { const s = freeSpot(rng, regions[ri]); regions[ri].items.push({ gear: g, x: s.x, y: s.y }); }
  // quest gear guaranteed early enough to matter
  const qSpot = freeSpot(rng, regions[3]); regions[3].items.push({ gear: quest.gear, x: qSpot.x, y: qSpot.y });
  // clue stone in region 1, food scattered
  regions[0].items.push({ clue: true, x: 5, y: 6 }); setTile(regions[0], 5, 6, '?');
  for (const ri of [0, 3, 5, 7]) { const s = freeSpot(rng, regions[ri]); regions[ri].items.push({ food: true, x: s.x, y: s.y }); }
  // beasts: an ordinary encounter in every region, mixed kinds so choices differ
  const kindsByRegion = [['w'], ['w', 't'], ['C', 'w'], ['C', 'S'], ['S', 'z'], ['C', 'S'], ['z', 't', 'w'], ['C', 'S', 'z'], ['w', 'S']];
  regions.forEach((r, i) => {
    const n = 2 + Math.min(3, Math.floor(i / 2));
    for (let k = 0; k < n; k++) { const s = freeSpot(rng, r, 8); addBeast(r, kindsByRegion[i][k % kindsByRegion[i].length], s.x, s.y); }
  });
  // the quest itself, far east in region 9
  const summit = regions[8];
  if (quest.id === 'relic') setTile(summit, 25, 8, '*');
  if (quest.id === 'curse') setTile(summit, 25, 8, '&');
  if (quest.id === 'beast') addBeast(summit, 'B', 25, 8);
  setTile(summit, 24, 8, '.'); setTile(summit, 26, 8, '.');
  const clue = `True clue: ${quest.target} is EAST in region 9 (${REGION_NAMES[8]}). ` +
    `Glass Chasm (6) needs ROPE from region 3; quest needs ${quest.gear.toUpperCase()}. Then home WEST, pass changed.`;
  return { seed: String(seed), quest, clue, regions };
}

/** The return journey: avalanche rubble, meltwater, migrated wolves, reversed wind. */
export function changePass(state) {
  state.phase = 'return';
  state.windDir = -1;
  for (const r of state.regions) {
    if (r.changed) continue;
    r.changed = true;
    const rng = makeRng(state.seed + ':return:' + r.idx);
    for (let i = 0; i < 16; i++) { // avalanche % blocks old lines, never the exits row fully
      const x = rng.range(3, MAP_W - 4), y = rng.range(1, MAP_H - 2);
      if (y !== 8 && walkable(tileAt(r, x, y)) && !r.beasts.some(b => b.x === x && b.y === y)) setTile(r, x, y, '%');
    }
    for (let i = 0; i < 22; i++) { // meltwater floods the low ground (slow, cancels charges)
      const x = rng.range(1, MAP_W - 2), y = rng.range(MAP_H - 6, MAP_H - 2);
      if (tileAt(r, x, y) === '.' || tileAt(r, x, y) === ':') setTile(r, x, y, '~');
    }
    if (r.idx >= 1 && r.idx <= 7) { const s = freeSpot(rng, r, 10); addBeast(r, 'w', s.x, s.y); } // wolves migrate down
  }
  state.log.unshift('THE PASS HAS CHANGED: avalanche rubble %, meltwater ~, wolves moved down, wind reversed.');
}
export { key };
