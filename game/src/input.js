// input.js — keyboard turns only: arrows/WASD move or bump-attack, 1-5 spend gear,
// . waits, R starts a fresh seed. No mouse, no timers: the mountain moves when you do.
import { GEAR_ORDER } from './config.js';
const MOVES = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  W: [0, -1], S: [0, 1], A: [-1, 0], D: [1, 0],
};
export function actionForKey(key) {
  if (MOVES[key]) return { type: 'move', dx: MOVES[key][0], dy: MOVES[key][1] };
  if (key === '.' || key === ' ') return { type: 'wait' };
  const gi = ['1', '2', '3', '4', '5'].indexOf(key);
  if (gi >= 0) return { type: 'gear', gear: GEAR_ORDER[gi] };
  return null;
}
export function bindKeys(onAction, onRestart) {
  window.addEventListener('keydown', (e) => {
    if (e.key === 'r' || e.key === 'R') { onRestart(); return; }
    const action = actionForKey(e.key);
    if (action) { e.preventDefault(); onAction(action); }
  });
}
