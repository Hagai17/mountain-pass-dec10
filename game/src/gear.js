// gear.js — the five tools and the carry limit. Each charge spent is a decision:
// rope repositions, lantern cancels telegraphs, piton blocks/anchors, bell lures, salt wards.
import { GEAR, CARRY_MAX_TYPES, CARRY_MAX_CHARGES } from './config.js';
import { regionOf, beastAt } from './actors.js';
import { tileAt, setTile, walkable } from './world.js';
import { dist } from './random.js';

export const gearTypes = (p) => Object.keys(p.gear).filter(g => p.gear[g] > 0);
export const gearCharges = (p) => gearTypes(p).reduce((n, g) => n + p.gear[g], 0);

/** Pick up gear, honouring the carry limit: a 4th kind swaps out your oldest kind. */
export function pickupGear(state, g) {
  const p = state.player;
  if (!p.gear[g] && gearTypes(p).length >= CARRY_MAX_TYPES) {
    const dropped = gearTypes(p)[0];
    state.log.unshift(`Pack full (3 kinds): you drop your ${dropped} to take the ${g}.`);
    delete p.gear[dropped];
  }
  if (gearCharges(p) >= CARRY_MAX_CHARGES) { state.log.unshift('Pack full (9 charges) — gear left behind.'); return false; }
  p.gear[g] = (p.gear[g] || 0) + 1;
  state.log.unshift(`Picked up ${GEAR[g].name} (${GEAR[g].key}: ${GEAR[g].use}).`);
  return true;
}

const nearestBeast = (state, maxD) => regionOf(state).beasts
  .filter(b => b.hp > 0 && dist(b, state.player) <= maxD)
  .sort((a, b) => dist(a, state.player) - dist(b, state.player))[0];

/** Use one charge. Returns true if a turn was spent. */
export function useGear(state, g) {
  const p = state.player, r = regionOf(state);
  if (!p.gear[g]) { state.log.unshift(`No ${g} charges. Find more in the pass.`); return false; }
  if (g === 'rope') {
    // beside a chasm, rope becomes a bridge — the gear gate of region 6
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (tileAt(r, p.x + dx, p.y + dy) === 'X') {
        let x = p.x + dx, y = p.y + dy;
        while (tileAt(r, x, y) === 'X') { setTile(r, x, y, '-'); x += dx; y += dy; }
        p.gear[g]--; state.log.unshift('ROPE BRIDGE: you lash a crossing over the Glass Chasm. Without rope this was impassable.');
        return true;
      }
    }
    const b = nearestBeast(state, 5);
    if (!b) { state.log.unshift('Rope: no beast within 5, no chasm beside you.'); return false; }
    // drag it two tiles toward you — into meltwater, off its charge line, into reach
    for (let i = 0; i < 2; i++) {
      const nx = b.x + Math.sign(p.x - b.x), ny = b.y + Math.sign(p.y - b.y);
      const tx = Math.abs(p.x - b.x) >= Math.abs(p.y - b.y) ? nx : b.x;
      const ty = tx === nx ? b.y : ny;
      if (walkable(tileAt(r, tx, ty)) && !beastAt(r, tx, ty) && !(tx === p.x && ty === p.y)) { b.x = tx; b.y = ty; }
    }
    b.intent = null; p.gear[g]--;
    state.log.unshift(`Rope drags the ${b.name} off its line — its telegraph is cancelled.`);
    return true;
  }
  if (g === 'lantern') {
    let n = 0;
    for (const b of r.beasts) if (b.hp > 0 && dist(b, p) <= 4) { b.blind = 2; b.intent = null; b.awake = true; n++; }
    p.gear[g]--; state.log.unshift(`Lantern flare blinds ${n} beast(s) for 2 turns — every ! near you is cancelled.`);
    return true;
  }
  if (g === 'piton') {
    const fx = p.x + p.face[0], fy = p.y + p.face[1];
    if (!walkable(tileAt(r, fx, fy)) || beastAt(r, fx, fy)) { state.log.unshift('Piton: no free tile in front of you. Face a gap first.'); return false; }
    setTile(r, fx, fy, '|'); p.gear[g]--; state.anchored = 4;
    state.log.unshift('Piton planted: it blocks charges/spit, and anchors you vs wind and ice for 4 turns.');
    return true;
  }
  if (g === 'bell') {
    const spot = { x: p.x - p.face[0] * 3, y: p.y - p.face[1] * 3 };
    let n = 0;
    for (const b of r.beasts) if (b.hp > 0 && dist(b, p) <= 7) { b.lured = spot; b.intent = null; b.awake = true; n++; }
    p.gear[g]--; state.log.unshift(`Bell rings behind you: ${n} beast(s) abandon their telegraphs and come to the sound.`);
    if (state.quest.id === 'beast') state.bellRings = (state.bellRings || 0) + 1;
    return true;
  }
  if (g === 'salt') {
    p.gear[g]--; state.ward = 3;
    state.log.unshift('Salt ring: no beast crosses it and no bite/spit lands for 3 turns. Curse cannot touch you.');
    return true;
  }
  return false;
}
