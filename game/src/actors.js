// actors.js — beast behaviour and TELEGRAPHED intents. Every beast shows what it will
// do next turn (red ! tiles + a named intent), so each turn is a real decision:
// step off the marked tiles, kill/stun the beast first, spend gear, or eat the hit.
import { tileAt, walkable } from './world.js';
import { dist } from './random.js';

export const regionOf = (s) => s.regions[s.region];
export const beastAt = (r, x, y) => r.beasts.find(b => b.hp > 0 && b.x === x && b.y === y);
const sign = (n) => Math.sign(n);

function lineTiles(b, dx, dy, len) {
  const out = [];
  for (let i = 1; i <= len; i++) out.push({ x: b.x + dx * i, y: b.y + dy * i });
  return out;
}

/** Decide and publish each beast's next-turn intent. Called after every beast phase. */
export function publishIntents(state) {
  const r = regionOf(state), p = state.player;
  for (const b of r.beasts) {
    b.intent = null;
    if (b.hp <= 0 || b.blind > 0) continue;
    if (!b.awake) { b.intent = { kind: 'sleep', tiles: [], text: `${b.glyph} sleeper: asleep — scree : or a hit wakes it (dmg ${b.dmg})` }; continue; }
    const d = dist(b, p);
    if (b.lured) { b.intent = { kind: 'lure', tiles: [b.lured], text: `${b.glyph} ${b.name}: lured by the bell` }; continue; }
    if (b.kind === 'C' && (b.x === p.x || b.y === p.y) && d >= 2 && d <= 6) {
      const dx = sign(p.x - b.x), dy = sign(p.y - b.y);
      b.intent = { kind: 'charge', dx, dy, tiles: lineTiles(b, dx, dy, d), text: `C charger: CHARGES ${dx ? (dx > 0 ? 'EAST' : 'WEST') : (dy > 0 ? 'SOUTH' : 'NORTH')} next turn (dmg ${b.dmg}) — step aside!` };
    } else if (b.kind === 'S' && d >= 2 && d <= 6) {
      b.intent = { kind: 'spit', tiles: [{ x: p.x, y: p.y }], text: `S spitter: spits at your tile ! next turn (dmg ${b.dmg}) — move off it!` };
    } else if (b.kind === 't' && !b.stole && d <= 5) {
      b.intent = { kind: 'steal', tiles: [{ x: p.x, y: p.y }], text: `t thief: steals a gear charge if it reaches you — corner it or spend first` };
    } else if (d === 1) {
      b.intent = { kind: 'bite', tiles: [{ x: p.x, y: p.y }], text: `${b.glyph} ${b.name}: bites next turn (dmg ${b.dmg}) — kill, blind or step away` };
    } else if (d <= 8) {
      b.intent = { kind: 'hunt', tiles: [], text: `${b.glyph} ${b.name}: hunting you (hp ${b.hp})` };
    }
  }
}

function tryStep(state, b, dx, dy) {
  const r = regionOf(state), p = state.player;
  const nx = b.x + dx, ny = b.y + dy;
  if (nx === p.x && ny === p.y) return false;
  if (!walkable(tileAt(r, nx, ny)) || beastAt(r, nx, ny)) return false;
  if (state.ward > 0 && Math.abs(nx - p.x) + Math.abs(ny - p.y) <= 1) return false; // salt ring
  b.x = nx; b.y = ny;
  if (tileAt(r, nx, ny) === '~') b.intent = null; // meltwater breaks a charge line
  return true;
}
function stepToward(state, b, tx, ty) {
  const dx = sign(tx - b.x), dy = sign(ty - b.y);
  const order = Math.abs(tx - b.x) >= Math.abs(ty - b.y) ? [[dx, 0], [0, dy]] : [[0, dy], [dx, 0]];
  for (const [mx, my] of order) if ((mx || my) && tryStep(state, b, mx, my)) return true;
  return false;
}

export function hurtPlayer(state, dmg, why) {
  if (state.ward > 0 && why !== 'curse') { state.log.unshift(`Salt ward turns aside the ${why}.`); return; }
  state.player.hp -= dmg;
  state.log.unshift(`You take ${dmg} dmg (${why}). HP ${Math.max(0, state.player.hp)}/${state.player.maxHp}.`);
  if (state.player.hp <= 0) { state.over = 'death'; state.cause = why; }
}

/** Resolve telegraphed intents, then let beasts move. The player had a full turn to answer. */
export function beastPhase(state) {
  const r = regionOf(state), p = state.player;
  for (const b of [...r.beasts]) {
    if (b.hp <= 0 || state.over) continue;
    if (b.blind > 0) { b.blind--; continue; }
    if (!b.awake) continue;
    const it = b.intent;
    if (it && it.kind === 'charge') {
      let moved = 0;
      while (moved < 6) {
        const nx = b.x + it.dx, ny = b.y + it.dy;
        if (nx === p.x && ny === p.y) { hurtPlayer(state, b.dmg, 'charger impact'); break; }
        if (!tryStep(state, b, it.dx, it.dy)) { if (tileAt(r, nx, ny) === '|') state.log.unshift('The charger smashes into your piton and stops!'); break; }
        moved++;
      }
    } else if (it && it.kind === 'spit') {
      const t = it.tiles[0];
      if (p.x === t.x && p.y === t.y) hurtPlayer(state, b.dmg, 'spitter venom');
      else state.log.unshift('Venom splashes the empty tile you left.');
    } else if (it && it.kind === 'bite' && dist(b, p) === 1) {
      hurtPlayer(state, b.dmg, b.name + ' bite');
    } else if (b.lured) {
      stepToward(state, b, b.lured.x, b.lured.y); stepToward(state, b, b.lured.x, b.lured.y);
      if (dist(b, b.lured) <= 1) b.lured = null;
    } else if (b.kind === 't' && b.stole) {
      stepToward(state, b, MAP_EDGE_X(r, b), b.y); // fleeing with your gear
    } else if (b.kind === 't' && dist(b, p) === 1) {
      const carried = Object.keys(p.gear).filter(g => p.gear[g] > 0);
      if (carried.length) { const g = carried[0]; p.gear[g]--; b.stole = g; state.log.unshift(`The thief steals a ${g} charge and runs! Kill it to get it back.`); }
    } else if (dist(b, p) <= 8 && dist(b, p) > 1) {
      stepToward(state, b, p.x, p.y);
      if (b.kind === 'B') stepToward(state, b, p.x, p.y);
    }
  }
  r.beasts = r.beasts.filter(b => b.hp > 0 || b.kind === 'B');
}
const MAP_EDGE_X = (r, b) => (b.x < 15 ? 1 : 28);
