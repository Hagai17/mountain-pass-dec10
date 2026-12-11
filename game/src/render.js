// render.js — draws the ASCII pass and the decision panel on one canvas.
// The panel always names seed, region n/9, quest, clue, gear, HP, turn, every beast
// telegraph and the live choices, so the game reads at a glance without playing.
import { MAP_W, MAP_H, GEAR, GEAR_ORDER, TILE_COLORS, WIND_EVERY } from './config.js';
import { regionOf } from './actors.js';
import { tileAt } from './world.js';

const W = 1280, H = 720, CELL = 26, MX = 18, MY = 92, PX = 816, PW = 446;
const FONT = '"DejaVu Sans Mono", ui-monospace, monospace';

function wrap(ctx, text, maxW) {
  const words = String(text).split(' '), lines = [];
  let line = '';
  for (const w of words) {
    if (ctx.measureText(line + ' ' + w).width > maxW && line) { lines.push(line); line = w; }
    else line = line ? line + ' ' + w : w;
  }
  if (line) lines.push(line);
  return lines;
}
function text(ctx, s, x, y, size, color, bold = false) {
  ctx.font = `${bold ? 'bold ' : ''}${size}px ${FONT}`;
  ctx.fillStyle = color; ctx.textBaseline = 'top'; ctx.fillText(s, x, y);
}
function wrapped(ctx, s, x, y, size, color, maxW, lh = size + 4) {
  ctx.font = `${size}px ${FONT}`;
  for (const line of wrap(ctx, s, maxW)) { text(ctx, line, x, y, size, color); y += lh; }
  return y;
}

function drawMap(ctx, state) {
  const r = regionOf(state), p = state.player;
  ctx.fillStyle = '#10151f'; ctx.fillRect(MX - 6, MY - 6, MAP_W * CELL + 12, MAP_H * CELL + 12);
  ctx.strokeStyle = '#3a465c'; ctx.strokeRect(MX - 6, MY - 6, MAP_W * CELL + 12, MAP_H * CELL + 12);
  const danger = new Map();
  for (const b of r.beasts) if (b.intent) for (const t of b.intent.tiles) danger.set(t.x + ',' + t.y, b);
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
    const px = MX + x * CELL, py = MY + y * CELL, t = tileAt(r, x, y);
    if (danger.has(x + ',' + y)) { ctx.fillStyle = 'rgba(255,60,60,0.38)'; ctx.fillRect(px, py, CELL, CELL); }
    if (state.ward > 0 && Math.abs(x - p.x) + Math.abs(y - p.y) <= 1) { ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fillRect(px, py, CELL, CELL); }
    const item = r.items.find(i => i.x === x && i.y === y);
    let glyph = t, color = TILE_COLORS[t] || '#8a94a6';
    if (item && item.gear) { glyph = GEAR[item.gear].glyph; color = '#ffd94d'; }
    if (item && item.food) { glyph = '%'; color = '#ff9d5c'; }
    if (t === '.' ) color = '#39424f';
    text(ctx, glyph, px + 5, py + 2, 21, color, t === '>' || t === '<' || t === '*' || t === '&');
    if (danger.has(x + ',' + y) && !(p.x === x && p.y === y)) text(ctx, '!', px + 16, py - 2, 15, '#ff6b6b', true);
  }
  for (const b of r.beasts) {
    if (b.hp <= 0) continue;
    const px = MX + b.x * CELL, py = MY + b.y * CELL;
    ctx.fillStyle = b.blind > 0 ? '#2c3550' : '#2a1d22'; ctx.fillRect(px + 1, py + 1, CELL - 2, CELL - 2);
    text(ctx, b.glyph, px + 5, py + 2, 21, b.color, true);
    text(ctx, String(b.hp), px + 15, py + 14, 11, '#ffffff', true);
  }
  const px = MX + p.x * CELL, py = MY + p.y * CELL;
  ctx.fillStyle = '#ffd94d'; ctx.fillRect(px + 1, py + 1, CELL - 2, CELL - 2);
  text(ctx, '@', px + 5, py + 2, 21, '#141414', true);
}

function drawPanel(ctx, state) {
  const p = state.player, r = regionOf(state);
  ctx.fillStyle = '#151b28'; ctx.fillRect(PX - 8, 84, PW + 16, 548);
  ctx.strokeStyle = '#3a465c'; ctx.strokeRect(PX - 8, 84, PW + 16, 548);
  let y = 92;
  text(ctx, `Seed ${state.seed}   Turn ${state.turn}   ${state.phase === 'return' ? 'RETURN WEST' : 'OUTBOUND EAST'}`, PX, y, 17, '#9fd8ff', true); y += 26;
  text(ctx, `Region ${state.region + 1}/9: ${r.name}`, PX, y, 20, '#ffffff', true); y += 28;
  // nine connected regions, snake map: 1-2-3 / 6-5-4 / 7-8-9
  const order = [[0, 1, 2], [5, 4, 3], [6, 7, 8]];
  order.forEach((row, ry) => row.forEach((ri, rx) => {
    const x = PX + rx * 52, yy = y + ry * 26;
    ctx.fillStyle = ri === state.region ? '#ffd94d' : state.regions[ri].changed ? '#5c4a3a' : '#263146';
    ctx.fillRect(x, yy, 46, 22);
    text(ctx, `${ri + 1}${ri === 8 ? '*' : ''}${state.regions[ri].changed ? '%' : ''}`, x + 6, yy + 3, 15, ri === state.region ? '#141414' : '#dfe7f5', true);
  }));
  text(ctx, '9 connected regions', PX + 168, y + 2, 15, '#9fb2cc');
  text(ctx, '* = quest   % = changed', PX + 168, y + 24, 15, '#9fb2cc');
  text(ctx, state.phase === 'return' ? 'go WEST home' : 'go EAST >', PX + 168, y + 46, 15, '#ffd94d', true);
  y += 86;
  text(ctx, 'QUEST: ' + state.quest.verb, PX, y, 17, '#ffe95e', true); y += 23;
  y = wrapped(ctx, state.clue, PX, y, 13.5, '#cfe3d8', PW, 17); y += 5;
  const hpW = Math.max(0, PW * p.hp / p.maxHp);
  ctx.fillStyle = '#3a2430'; ctx.fillRect(PX, y, PW, 19);
  ctx.fillStyle = p.hp <= 4 ? '#ff5d5d' : '#57d977'; ctx.fillRect(PX, y, hpW, 19);
  text(ctx, `HP ${Math.max(0, p.hp)}/${p.maxHp}`, PX + 8, y + 2, 15, '#10151f', true); y += 25;
  const windIn = WIND_EVERY - (state.turn % WIND_EVERY);
  text(ctx, state.region >= 2 ? `Wind: gust ${state.windDir > 0 ? 'EAST' : 'WEST'} in ${windIn} turn(s)${state.anchored ? ' - ANCHORED' : ''}` : 'Wind: calm in the pines', PX, y, 15, '#9fd8ff'); y += 22;
  text(ctx, 'BEAST TELEGRAPHS (next turn):', PX, y, 16, '#ff8f8f', true); y += 21;
  const intents = r.beasts.filter(b => b.hp > 0 && b.intent).slice(0, 3);
  if (!intents.length) { text(ctx, 'none - the way is quiet', PX, y, 14, '#9fb2cc'); y += 19; }
  for (const b of intents) y = wrapped(ctx, b.intent.text, PX, y, 13.5, '#ffb3b3', PW, 17);
  y += 5;
  text(ctx, 'GEAR carried (max 3 kinds / 9 charges):', PX, y, 16, '#ffffff', true); y += 21;
  for (const g of GEAR_ORDER) {
    const n = p.gear[g] || 0;
    text(ctx, `[${GEAR[g].key}] ${GEAR[g].glyph} ${GEAR[g].name} x${n} - ${GEAR[g].use}`, PX, y, 13, n ? '#ffd94d' : '#5f6b7d');
    y += 18;
  }
  return y;
}

function drawChoices(ctx, state) {
  const p = state.player;
  const y = 552;
  ctx.fillStyle = '#1b2334'; ctx.fillRect(MX - 6, y, MAP_W * CELL + 12, 84);
  ctx.strokeStyle = '#ffd94d'; ctx.strokeRect(MX - 6, y, MAP_W * CELL + 12, 84);
  text(ctx, 'YOUR CHOICE THIS TURN — every line costs something:', MX + 4, y + 6, 16, '#ffd94d', true);
  const lines = [
    'MOVE: step off red ! (free, beasts re-aim)   BUMP beast: fight 3 dmg (4 from ^)',
    `[2] Lantern x${p.gear.lantern || 0} blind   [4] Bell x${p.gear.bell || 0} lure   [5] Salt x${p.gear.salt || 0} ward   [1] Rope x${p.gear.rope || 0} drag   [.] wait`,
  ];
  lines.forEach((l, i) => text(ctx, l, MX + 4, y + 30 + i * 22, 14.5, '#e8eef8'));
  const logY = 646;
  state.log.slice(0, 2).forEach((l, i) => wrapped(ctx, (i ? '  ' : '> ') + l, MX, logY + i * 24, 14.5, i ? '#8fa0b8' : '#ffffff', 780, 18));
}

function drawEnd(ctx, state) {
  ctx.fillStyle = 'rgba(8,10,16,0.88)'; ctx.fillRect(40, 110, 740, 420);
  ctx.strokeStyle = state.over === 'victory' ? '#57d977' : '#ff5d5d'; ctx.lineWidth = 3;
  ctx.strokeRect(40, 110, 740, 420); ctx.lineWidth = 1;
  const win = state.over === 'victory';
  text(ctx, win ? '*** YOU CAME HOME ***' : '*** THE MOUNTAIN KEEPS YOU ***', 110, 140, 34, win ? '#57d977' : '#ff5d5d', true);
  const art = win
    ? ['        /\\        ', '       /  \\  *    ', '      / @  \\      ', '     /______\\     ']
    : ['        /\\        ', '       /  \\       ', '      /  x \\      ', '     /______\\     '];
  art.forEach((l, i) => text(ctx, l, 320, 200 + i * 26, 22, '#c9d6ea'));
  const lines = [
    `Outcome: ${win ? 'VICTORY — quest done and the changed pass crossed home' : 'DEATH by ' + state.cause + ' in region ' + (state.region + 1) + '/9, ' + regionOf(state).name}`,
    `Quest: ${state.quest.verb} — ${state.questDone ? 'DONE' : 'not done'}    Seed ${state.seed}    Turns ${state.turn}`,
    `Beasts driven off/killed: ${state.kills}    Gear charges spent: ${state.gearSpent}    HP left: ${Math.max(0, state.player.hp)}/${state.player.maxHp}`,
    'Press R for a new seed, or reload with ?seed=N. Every seed: one quest, one true clue, a changed way home.',
  ];
  lines.forEach((l, i) => wrapped(ctx, l, 80, 320 + i * 50, 17, '#e8eef8', 660, 22));
}

export function render(ctx, state) {
  ctx.fillStyle = '#0b0e14'; ctx.fillRect(0, 0, W, H);
  text(ctx, 'WHEN THE MOUNTAIN CALLS', MX, 14, 34, '#ffffff', true);
  text(ctx, 'an ASCII roguelike of telegraphs and gear — @ = you, red ! = where pain lands next turn', MX, 54, 16, '#9fb2cc');
  text(ctx, 'ASCII art: original, drawn in code', 950, 22, 14, '#7d8aa0');
  text(ctx, 'keys: arrows/WASD, 1-5 gear, . wait, R new seed', 880, 44, 14, '#7d8aa0');
  drawMap(ctx, state);
  drawPanel(ctx, state);
  drawChoices(ctx, state);
  text(ctx, '# rock  ^ high ground (+1 dmg)  = ice (slide)  : scree (noise)  ~ meltwater  % avalanche/food  X chasm  - rope bridge  | piton  > east  < west', MX, 698, 13, '#7d8aa0');
  if (state.over) drawEnd(ctx, state);
}
export const VIEW = { W, H };
