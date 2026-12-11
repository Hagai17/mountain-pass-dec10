// main.js — glue: read ?seed= / ?shot=, hold the run state, redraw after every turn.
import { newRun, takeTurn } from './combat.js';
import { render, VIEW } from './render.js';
import { bindKeys } from './input.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(location.search);
const seed = params.get('seed') || '6';
let state = newRun(seed);
if (params.get('shot')) stageShot(params.get('shot'), state);

const canvas = document.getElementById('game');
canvas.width = VIEW.W; canvas.height = VIEW.H;
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
function draw() {
  render(ctx, state);
  status.textContent = `Region ${state.region + 1} of 9, HP ${state.player.hp}, turn ${state.turn}. ${state.log[0] || ''}`;
}
bindKeys(
  (action) => { takeTurn(state, action); draw(); },
  () => { state = newRun(String(Math.floor(Math.random() * 100000))); draw(); },
);
draw();
