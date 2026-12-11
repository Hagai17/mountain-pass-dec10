// combat.js — one keyboard turn: move/bump-attack, terrain effects, wind, quest, travel,
// then the beasts answer their telegraphs. Death ends the run; home after the quest wins.
import { WIND_EVERY } from './config.js';
import { buildPass, changePass, tileAt, setTile, walkable } from './world.js';
import { regionOf, beastAt, publishIntents, beastPhase, hurtPlayer } from './actors.js';
import { useGear, pickupGear } from './gear.js';

export function newRun(seed) {
  const pass = buildPass(seed);
  const state = {
    ...pass, region: 0, phase: 'out', turn: 0, over: null, cause: '', ward: 0, anchored: 0,
    windDir: 1, questDone: false, kills: 0, gearSpent: 0, bellRings: 0,
    player: { x: 3, y: 8, hp: 14, maxHp: 14, face: [1, 0], gear: { rope: 1, lantern: 1 } },
    log: ['The mountain calls. Read the clue stone (?) east of you, then head EAST through 9 regions.'],
  };
  publishIntents(state);
  return state;
}

function questCheck(state) {
  const p = state.player, r = regionOf(state), t = tileAt(r, p.x, p.y);
  if (state.questDone) return;
  if (state.quest.id === 'relic' && t === '*') {
    if (!p.gear.lantern) { state.log.unshift('The relic glints in darkness — you need a LANTERN charge to take it safely.'); return; }
    p.gear.lantern--; setTile(r, p.x, p.y, '.'); finishQuest(state, 'You lift the Sun Relic by lantern-light.');
  }
  if (state.quest.id === 'curse' && t === '&') {
    if (!p.gear.salt) { state.log.unshift('The curse shrine bites: you need SALT to break it.'); hurtPlayer(state, 2, 'curse'); return; }
    p.gear.salt--; setTile(r, p.x, p.y, '.'); finishQuest(state, 'Salt cracks the curse shrine apart.');
  }
}
function finishQuest(state, line) {
  state.questDone = true;
  state.log.unshift(line + ' QUEST DONE — now walk WEST home through the changed pass.');
  changePass(state);
}

function travel(state, dir) {
  if (dir > 0 && state.region < 8) { state.region++; state.player.x = 1; state.player.y = 8; }
  else if (dir < 0 && state.region > 0) { state.region--; state.player.x = 28; state.player.y = 8; }
  else if (dir < 0 && state.region === 0) {
    if (state.questDone) { state.over = 'victory'; state.log.unshift('You reach the trailhead. The mountain lets you go.'); }
    else state.log.unshift('Home is west, but the quest is not done. The mountain still calls.');
    return;
  } else return;
  const r = regionOf(state);
  state.log.unshift(`Region ${state.region + 1}/9: ${r.name}${state.phase === 'return' ? ' (RETURN — changed)' : ''}.`);
  publishIntents(state);
}

function afterPlayerMove(state) {
  const p = state.player, r = regionOf(state), t = tileAt(r, p.x, p.y);
  if (t === '>' && p.x === 29) return travel(state, 1);
  if (t === '<' && p.x === 0) return travel(state, -1);
  if (t === ':') for (const b of r.beasts) if (b.kind === 'z' && !b.awake && Math.abs(b.x - p.x) + Math.abs(b.y - p.y) <= 4) {
    b.awake = true; state.log.unshift('Scree rattles — the sleeper wakes!');
  }
  const item = r.items.find(i => i.x === p.x && i.y === p.y);
  if (item) {
    if (item.gear && pickupGear(state, item.gear)) r.items.splice(r.items.indexOf(item), 1);
    if (item.food) { p.hp = Math.min(p.maxHp, p.hp + 5); r.items.splice(r.items.indexOf(item), 1); state.log.unshift('Trail food: +5 HP.'); }
    if (item.clue) state.log.unshift(state.clue);
  }
  questCheck(state);
}

function endTurn(state) {
  if (state.over) return;
  state.turn++;
  if (state.ward > 0) state.ward--;
  if (state.anchored > 0) state.anchored--;
  // wind: telegraphed one turn ahead in the panel, then shoves everyone unanchored
  if (state.turn % WIND_EVERY === 0 && state.region >= 2) {
    const p = state.player, r = regionOf(state);
    if (state.anchored > 0) state.log.unshift('Wind gust! Your piton anchor holds you fast.');
    else {
      const nx = p.x + state.windDir;
      if (walkable(tileAt(r, nx, p.y)) && !beastAt(r, nx, p.y)) { p.x = nx; state.log.unshift(`Wind gust shoves you ${state.windDir > 0 ? 'EAST' : 'WEST'}!`); afterPlayerMove(state); }
    }
  }
  beastPhase(state);
  if (!state.over) publishIntents(state);
}

/** action: {type:'move',dx,dy} | {type:'wait'} | {type:'gear',gear} */
export function takeTurn(state, action) {
  if (state.over) return state;
  const p = state.player, r = regionOf(state);
  if (action.type === 'gear') {
    if (useGear(state, action.gear)) { state.gearSpent++; endTurn(state); }
    return state;
  }
  if (action.type === 'wait') { state.log.unshift('You wait, watching the telegraphs.'); endTurn(state); return state; }
  const { dx, dy } = action;
  p.face = [dx, dy];
  const nx = p.x + dx, ny = p.y + dy;
  const beast = beastAt(r, nx, ny);
  if (beast) { // bump attack; high ground ^ hits harder, a sleeping beast takes double
    let dmg = 3 + (tileAt(r, p.x, p.y) === '^' ? 1 : 0);
    if (!beast.awake) { dmg *= 2; beast.awake = true; }
    beast.hp -= dmg; beast.intent = null;
    state.log.unshift(`You hit the ${beast.name} for ${dmg}${dmg > 3 ? ' (high ground / sleeping!)' : ''}. Its hp ${Math.max(0, beast.hp)}.`);
    if (beast.hp <= 0) {
      state.kills++;
      if (beast.stole) { p.gear[beast.stole] = (p.gear[beast.stole] || 0) + 1; state.log.unshift(`Recovered your stolen ${beast.stole}.`); }
      if (beast.kind === 'B') {
        if ((state.bellRings || 0) >= 1 || p.gear.bell) finishQuest(state, 'The summit beast breaks and flees the pass.');
        else { beast.hp = 1; state.log.unshift('The beast will not leave without the BELL rung at it — ring [4], then strike!'); }
      } else r.beasts.splice(r.beasts.indexOf(beast), 1);
    }
    endTurn(state); return state;
  }
  const t = tileAt(r, nx, ny);
  if (!walkable(t)) {
    state.log.unshift(t === 'X' ? 'Glass Chasm: impassable. Stand beside it and use ROPE [1] to bridge.' :
      t === '%' ? 'Avalanche rubble % blocks the old path — find the new line.' : 'Rock. No way through.');
    return state; // bumping rock is free, not a turn
  }
  p.x = nx; p.y = ny;
  if (t === '=' && state.anchored === 0) { // ice slide: free repositioning, risky lines
    let slid = 0;
    while (tileAt(r, p.x, p.y) === '=' && slid < 6) {
      const sx = p.x + dx, sy = p.y + dy;
      if (!walkable(tileAt(r, sx, sy)) || beastAt(r, sx, sy)) break;
      p.x = sx; p.y = sy; slid++;
    }
    if (slid) state.log.unshift(`Ice! You slide ${slid} extra tile(s) — a free dodge, if the line was safe.`);
  }
  afterPlayerMove(state);
  if (tileAt(regionOf(state), p.x, p.y) === '~') state.log.unshift('Meltwater ~ drags at your boots (beasts lose charge lines in it too).');
  endTurn(state);
  return state;
}
