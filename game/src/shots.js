// shots.js — ?shot=cover|gate|return|end stages real game states (same rules, same
// renderer) so screenshots show an ordinary tactical encounter, the gear gate, the
// changed return pass and the run's outcome. Deterministic for a given seed.
import { BEASTS } from './config.js';
import { publishIntents } from './actors.js';
import { changePass, setTile } from './world.js';

function beast(kind, x, y, hp) {
  const b = BEASTS[kind];
  return { kind, name: b.name, glyph: b.glyph, color: b.color, hp: hp ?? b.hp, maxHp: b.hp,
    dmg: b.dmg, x, y, awake: kind !== 'z', intent: null, blind: 0, lured: null, stole: null, id: x * 31 + y };
}
function clear(state, cx, cy, w = 9, h = 7) {
  const r = state.regions[state.region];
  for (let y = cy - Math.floor(h / 2); y <= cy + Math.floor(h / 2); y++)
    for (let x = cx - Math.floor(w / 2); x <= cx + Math.floor(w / 2); x++)
      if (x > 0 && y > 0 && x < 29 && y < 16 && r.tiles[y][x] !== 'X') setTile(r, x, y, '.');
  return r;
}

export function stageShot(name, state) {
  const p = state.player;
  if (name === 'cover') {
    // ordinary encounter, mid-choice: charger line + spitter mark + wolf closing
    state.region = 3; p.x = 12; p.y = 8; p.hp = 11; state.turn = 37;
    p.gear = { rope: 2, lantern: 1, bell: 1 }; p.face = [1, 0];
    const r = clear(state, 14, 8, 15, 9);
    setTile(r, 12, 8, '^');                       // you hold high ground: bump = 4 dmg
    for (let x = 9; x <= 15; x++) setTile(r, x, 11, '=');  // ice escape line south
    for (let x = 9; x <= 13; x++) setTile(r, x, 5, ':');   // scree north (noise)
    setTile(r, 10, 7, '^'); setTile(r, 14, 10, '^'); setTile(r, 19, 9, '^'); setTile(r, 9, 10, ':');
    r.beasts = [beast('C', 17, 8), beast('S', 15, 5), beast('w', 12, 6, 4)];
    state.log = ['Wind Gap: charger telegraphs EAST-WEST line, spitter marks your tile. Dodge, fight from ^, blind, or bell-lure?'];
  } else if (name === 'gate') {
    // the gear gate: rope found in region 3 bridges the Glass Chasm of region 6
    state.region = 5; p.x = 14; p.y = 8; p.hp = 12; state.turn = 64;
    p.gear = { lantern: 1, salt: 2, piton: 1 }; p.face = [1, 0];
    const r = clear(state, 14, 8, 13, 7);
    for (let y = 1; y < 16; y++) { setTile(r, 14, y, 'X'); setTile(r, 15, y, 'X'); }
    setTile(r, 14, 8, '-'); setTile(r, 15, 8, '-');
    r.beasts = [beast('C', 20, 8), beast('S', 18, 6)];
    state.log = ['ROPE BRIDGE built over the Glass Chasm (region 6). Without rope from region 3: impassable. Charger waits east.'];
  } else if (name === 'return') {
    state.questDone = true; changePass(state);
    state.region = 4; p.x = 16; p.y = 8; p.hp = 8; state.turn = 118;
    p.gear = { rope: 1, salt: 1, bell: 1 }; p.face = [-1, 0];
    const r = state.regions[4];
    for (let x = 8; x <= 13; x++) { setTile(r, x, 6, '%'); setTile(r, x, 10, '~'); }
    setTile(r, 11, 8, '%'); setTile(r, 12, 8, '%');
    r.beasts = [beast('w', 10, 8), beast('w', 20, 6), beast('S', 13, 11)];
    state.log = ['RETURN: avalanche % seals the old line, meltwater ~ floods south, wolves migrated down. New route, same pass.'];
  } else if (name === 'end') {
    state.questDone = true; changePass(state);
    state.region = 0; p.x = 2; p.y = 8; p.hp = 6; state.turn = 143;
    p.gear = { salt: 1 }; state.kills = 9; state.gearSpent = 7; state.over = 'victory';
    state.log = ['You reach the trailhead. The mountain lets you go.'];
  }
  publishIntents(state);
  return state;
}
