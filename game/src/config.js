// config.js — every constant of the pass: map size, region names, gear, beasts, colours.
export const MAP_W = 30;
export const MAP_H = 17;
export const REGION_NAMES = [
  'Trailhead Pines', 'Scree Steps', 'Rope-Maker\u2019s Cairn', 'Wind Gap',
  'Frozen Tarn', 'Glass Chasm', 'Bell Shrine Hollow', 'Wolf Teeth',
  'Summit of the Call',
];
export const QUESTS = [
  { id: 'relic', verb: 'Recover the Sun Relic (*)', gear: 'lantern', target: 'the Sun Relic' },
  { id: 'curse', verb: 'Break the curse at the shrine (&)', gear: 'salt', target: 'the curse shrine' },
  { id: 'beast', verb: 'Drive out the summit beast (B)', gear: 'bell', target: 'the summit beast' },
];
export const GEAR = {
  rope:    { key: '1', glyph: '/', name: 'Rope',    use: 'pull a beast close / bridge a chasm' },
  lantern: { key: '2', glyph: 'o', name: 'Lantern', use: 'blind beasts within 4 (cancels !)' },
  piton:   { key: '3', glyph: '|', name: 'Piton',   use: 'plant a blocker + anchor vs wind/ice' },
  bell:    { key: '4', glyph: 'b', name: 'Bell',    use: 'lure beasts to the sound, cancel !' },
  salt:    { key: '5', glyph: '+', name: 'Salt',    use: 'ward ring: nothing crosses for 3 turns' },
};
export const GEAR_ORDER = ['rope', 'lantern', 'piton', 'bell', 'salt'];
export const CARRY_MAX_TYPES = 3;      // you can only carry three kinds of gear
export const CARRY_MAX_CHARGES = 9;    // ...and nine charges in total
export const BEASTS = {
  w: { name: 'wolf',    hp: 6,  dmg: 2, glyph: 'w', color: '#e8e3d8' },
  C: { name: 'charger', hp: 9,  dmg: 4, glyph: 'C', color: '#ffb454' },
  S: { name: 'spitter', hp: 5,  dmg: 3, glyph: 'S', color: '#9fe870' },
  t: { name: 'thief',   hp: 4,  dmg: 1, glyph: 't', color: '#ff8fd0' },
  z: { name: 'sleeper', hp: 12, dmg: 5, glyph: 'z', color: '#8fb7ff' },
  B: { name: 'SUMMIT BEAST', hp: 16, dmg: 4, glyph: 'B', color: '#ff5d5d' },
};
export const TILE_COLORS = {
  '#': '#7d8aa0', '^': '#c9b18a', '~': '#4db8e8', '=': '#bfe9ff', ':': '#a99f8d',
  '%': '#d8d3c8', '.': '#54606e', '>': '#ffd94d', '<': '#ffd94d', '*': '#ffe95e',
  '&': '#c792ff', '?': '#7dffd4', 'X': '#3d4b63', '-': '#ffd94d',
};
export const WIND_EVERY = 6;           // a gust telegraphs, then shoves everyone
