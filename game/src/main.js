// AEGIS FORGE — main: screens (forge / campaign / battle / result), input, turn flow,
// enemy phase, staging for screenshots (?shot=) and the built-in self test (?selftest=1).
import { CLASSES, WEAPONS, TRAITS, ABILITIES, TERRAINS, MAP_COUNT, GRID_W, GRID_H, totalBuilds, forgeUnit, buildLabel } from './data.js';
import { generateMap, playerSpawns, isBossMap } from './generator.js';
import { reachableTiles, inWeaponRange, forecast, applyStrike, unitAt, dist } from './combat.js';
import { planEnemyAction } from './ai.js';
import { makeRng } from './random.js';
import { sfx } from './audio.js';

const cv = document.getElementById('stage');
const g = cv.getContext('2d');
const params = new URLSearchParams(location.search);
const TILE = 54, BX = 24, BY = 92;

let screen = 'title';
let hits = [];
let squad = [
  { c: 0, w: 0, t: 1 }, { c: 1, w: 1, t: 0 }, { c: 2, w: 2, t: 2 },
  { c: 3, w: 3, t: 3 }, { c: 4, w: 4, t: 4 },
];
let cleared = 0;
let battle = null;
let resultStats = null;
let rng = makeRng(42);

function on(x, y, w, h, fn) { hits.push({ x, y, w, h, fn }); }
function text(str, x, y, size, color, align, bold) {
  g.fillStyle = color || '#e8e4d8'; g.font = `${bold ? 'bold ' : ''}${size}px Georgia, serif`;
  g.textAlign = align || 'left'; g.textBaseline = 'top'; g.fillText(str, x, y);
}
function box(x, y, w, h, fill, stroke) {
  g.fillStyle = fill; g.fillRect(x, y, w, h);
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = 1.5; g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1); }
}
function button(x, y, w, h, label, fn, accent) {
  box(x, y, w, h, accent ? '#7a5a1e' : '#232a38', accent ? '#e8b34b' : '#5a6a82');
  text(label, x + w / 2, y + h / 2 - 10, 17, '#f5efdd', 'center', true);
  on(x, y, w, h, fn);
}

// ---------- forge / title ----------
function squadUnit(slot) { const s = squad[slot]; return forgeUnit(CLASSES[s.c].id, WEAPONS[s.w].id, TRAITS[s.t].id, 'player', 0); }

function renderTitle() {
  box(0, 0, 1280, 720, '#10141d');
  text('AEGIS FORGE', 48, 30, 54, '#e8b34b', 'left', true);
  text('Every soldier is forged, never picked.', 50, 96, 22, '#c9d4e8');
  text(`${totalBuilds()} unit builds = 8 classes x 8 weapons x 8 traits  |  ${MAP_COUNT} procedural maps  |  8 abilities  |  8 terrains  |  6 boss maps`, 50, 132, 19, '#8ec9e8', 'left', true);
  text(`Forge a squad of five from the full pool, then fight a ${MAP_COUNT}-map campaign. Every strike shows its full`, 50, 162, 16, '#aab4c4');
  text('damage forecast first: damage, hit chance and the counter that comes back. Terrain changes the plan.', 50, 184, 16, '#aab4c4');
  text('8 terrains: Plain · Forest · Hill · Water · Ruins · Crystal · Marsh · Fort — each one bends movement, defence or hit chance.', 50, 206, 13, '#7e8aa0');
  // class roster strip
  CLASSES.forEach((c, i) => {
    const x = 50 + i * 148;
    box(x, 224, 138, 74, '#171d29', c.color);
    g.fillStyle = c.color; g.beginPath(); g.arc(x + 24, 248, 13, 0, 7); g.fill();
    text(c.glyph, x + 24, 240, 16, '#10141d', 'center', true);
    text(c.name, x + 44, 234, 15, '#f0ead6', 'left', true);
    text(ABILITIES[c.ability].name, x + 44, 256, 12, '#9fb2cc');
    text(c.role, x + 10, 278, 11, '#7e8aa0');
  });
  text('YOUR SQUAD — click < > to re-forge each soldier (stats update at once)', 50, 318, 17, '#e8b34b', 'left', true);
  squad.forEach((s, i) => {
    const y = 348 + i * 56, u = squadUnit(i);
    box(50, y, 1180, 50, '#141a26', '#39445a');
    const parts = [
      { label: CLASSES[s.c].name, key: 'c', n: CLASSES.length },
      { label: WEAPONS[s.w].name, key: 'w', n: WEAPONS.length },
      { label: TRAITS[s.t].name, key: 't', n: TRAITS.length },
    ];
    parts.forEach((p, j) => {
      const x = 70 + j * 250;
      text('<', x, y + 13, 20, '#8ec9e8', 'center', true); on(x - 14, y + 4, 28, 42, () => { squad[i][p.key] = (squad[i][p.key] + p.n - 1) % p.n; sfx.move(); });
      text(p.label, x + 22, y + 15, 17, '#f0ead6', 'left', true);
      const lx = x + 178;
      text('>', lx, y + 13, 20, '#8ec9e8', 'center', true); on(lx - 14, y + 4, 28, 42, () => { squad[i][p.key] = (squad[i][p.key] + 1) % p.n; sfx.move(); });
    });
    text(`HP ${u.maxHp}  ATK ${u.atk}  DEF ${u.def}  MOV ${u.mov}  RNG ${u.minR}-${u.maxR}  ${ABILITIES[u.ability].name}`, 830, y + 15, 15, '#c9d4e8');
  });
  button(440, 640, 400, 56, `TO THE CAMPAIGN — ${MAP_COUNT} MAPS`, () => { screen = 'campaign'; }, true);
}

// ---------- campaign ----------
function renderCampaign() {
  box(0, 0, 1280, 720, '#10141d');
  text(`THE CAMPAIGN — ${MAP_COUNT} PROCEDURAL MAPS`, 48, 30, 34, '#e8b34b', 'left', true);
  text(`Maps cleared: ${cleared} / ${MAP_COUNT}. Every map is generated from its seed: terrain, enemy force and a Forge Tyrant boss every 6th map (6 boss maps).`, 50, 78, 16, '#aab4c4');
  for (let i = 0; i < MAP_COUNT; i++) {
    const col = i % 6, row = Math.floor(i / 6);
    const x = 50 + col * 200, y = 112 + row * 86, w = 184, h = 74;
    const m = generateMap(i);
    const locked = i > cleared, done = i < cleared;
    box(x, y, w, h, done ? '#1d2b1d' : locked ? '#12151d' : '#1a2233', isBossMap(i) ? '#e85a6b' : '#5a6a82');
    text(`MAP ${i + 1}${isBossMap(i) ? ' — BOSS' : ''}`, x + 12, y + 8, 14, isBossMap(i) ? '#e85a6b' : '#e8b34b', 'left', true);
    text(m.name, x + 12, y + 28, 13, '#f0ead6');
    text(`${m.enemies.length} foes, seed ${m.seed} · ${done ? 'CLEARED' : locked ? 'locked' : 'CLICK TO FIGHT'}`, x + 12, y + 50, 11, done ? '#7fd08a' : '#9fb2cc');
    if (!locked) on(x, y, w, h, () => startBattle(i));
  }
  button(50, 640, 260, 48, '< BACK TO FORGE', () => { screen = 'title'; });
  text('Squad: ' + squad.map((s, i) => buildLabel(squadUnit(i))).join('  |  '), 340, 656, 13, '#7e8aa0');
}

// ---------- battle ----------
function startBattle(mapIdx) {
  const m = generateMap(mapIdx);
  const players = squad.map((s, i) => { const u = squadUnit(i); const sp = playerSpawns()[i]; u.x = sp.x; u.y = sp.y; return u; });
  battle = {
    mapIdx, name: m.name, grid: m.grid, boss: m.boss,
    units: [...players, ...m.enemies],
    turn: 1, phase: 'player', selected: null, reach: null, hover: null,
    log: [`Map ${mapIdx + 1}: ${m.name}. Defeat all ${m.enemies.length} foes.`],
    dmgDealt: 0, dmgTaken: 0, kills: 0, busy: false,
  };
  screen = 'battle';
}
function players() { return battle.units.filter(u => u.side === 'player'); }
function enemies() { return battle.units.filter(u => u.side === 'enemy'); }
function logLine(s) { battle.log.unshift(s); battle.log = battle.log.slice(0, 6); }
function tileXY(tx, ty) { return { x: BX + tx * TILE, y: BY + ty * TILE }; }

function renderBattle() {
  const b = battle;
  box(0, 0, 1280, 720, '#10141d');
  text(`MAP ${b.mapIdx + 1}: ${b.name.toUpperCase()}`, 24, 12, 24, '#e8b34b', 'left', true);
  text(`Turn ${b.turn} — ${b.phase === 'player' ? 'YOUR MOVE' : 'ENEMY TURN'}`, 700, 16, 19, b.phase === 'player' ? '#8ec9e8' : '#e85a6b', 'left', true);
  text(`Foes left: ${enemies().filter(u => u.alive).length}`, 1080, 16, 19, '#f0ead6', 'right', true);
  // turn order strip
  let ox = 24;
  text('ORDER:', 24, 52, 13, '#7e8aa0'); ox = 84;
  for (const u of b.units) {
    box(ox, 48, 34, 30, u.alive ? (u.side === 'player' ? '#1d2b1d' : '#2b1d22') : '#14161c', u.acted || !u.alive ? '#333a48' : u.color);
    text(u.alive ? u.glyph : 'x', ox + 17, 55, 14, u.alive ? u.color : '#555', 'center', true);
    ox += 40;
  }
  text('player squad first, then the enemy force — greyed chips have acted', ox + 10, 55, 12, '#7e8aa0');
  // board
  const sel = b.selected;
  for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) {
    const { x: px, y: py } = tileXY(x, y);
    const t = TERRAINS[b.grid[y][x]];
    box(px, py, TILE - 2, TILE - 2, t.color, '#0b0e14');
    if ((x + y) % 2 === 0) { g.fillStyle = 'rgba(255,255,255,0.045)'; g.fillRect(px, py, TILE - 2, TILE - 2); }
    if (b.grid[y][x] === 'forest') { text('^^', px + 27, py + 18, 16, '#57a862', 'center', true); }
    if (b.grid[y][x] === 'hill') { text('/\\', px + 27, py + 18, 14, '#d8b878', 'center', true); }
    if (b.grid[y][x] === 'crystal') { text('*', px + 27, py + 14, 22, '#7fe8e0', 'center', true); }
    if (b.grid[y][x] === 'ruins') { text('#', px + 27, py + 17, 16, '#b0a8c0', 'center', true); }
    if (b.grid[y][x] === 'water') { text('~', px + 27, py + 17, 18, '#6fb3dd', 'center', true); }
    if (b.grid[y][x] === 'marsh') { text('w', px + 27, py + 17, 16, '#a8a860', 'center', true); }
    if (b.grid[y][x] === 'fort') { text('F', px + 27, py + 17, 16, '#e8a05a', 'center', true); }
    if (sel && b.reach && b.reach.has(x + ',' + y) && !sel.moved) { g.fillStyle = 'rgba(110,180,255,0.35)'; g.fillRect(px, py, TILE - 2, TILE - 2); }
    if (sel && !sel.acted) {
      const occ = unitAt(b.units, x, y);
      if (occ && occ.side === 'enemy' && inWeaponRange(sel, occ)) { g.strokeStyle = '#ff5a5a'; g.lineWidth = 3; g.strokeRect(px + 2, py + 2, TILE - 6, TILE - 6); }
    }
    if (b.hover && b.hover.x === x && b.hover.y === y) { g.strokeStyle = '#f5efdd'; g.lineWidth = 2; g.strokeRect(px + 1, py + 1, TILE - 4, TILE - 4); }
  }
  for (const u of b.units) {
    if (!u.alive) continue;
    const { x: px, y: py } = tileXY(u.x, u.y);
    g.fillStyle = 'rgba(0,0,0,0.4)'; g.beginPath(); g.ellipse(px + 27, py + 42, 16, 5, 0, 0, 7); g.fill();
    g.fillStyle = u.color; g.beginPath(); g.arc(px + 26, py + 24, 17, 0, 7); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 1.5; g.beginPath(); g.arc(px + 26, py + 24, 17, 0, 7); g.stroke();
    if (u.side === 'enemy') { g.strokeStyle = '#e85a6b'; g.lineWidth = u.isBoss ? 3.5 : 2; g.beginPath(); g.arc(px + 26, py + 24, 19, 0, 7); g.stroke(); }
    text(u.glyph, px + 26, py + 15, 17, '#10141d', 'center', true);
    if (sel === u) { g.strokeStyle = '#ffd75e'; g.lineWidth = 3; g.beginPath(); g.arc(px + 26, py + 24, 20, 0, 7); g.stroke(); }
    g.fillStyle = '#0b0e14'; g.fillRect(px + 6, py + 43, 42, 6);
    g.fillStyle = u.side === 'enemy' ? '#e88a5a' : (u.hp / u.maxHp > 0.35 ? '#7fd08a' : '#e85a6b'); g.fillRect(px + 6, py + 43, 42 * Math.max(0, u.hp / u.maxHp), 6);
    if (u.acted && u.side === 'player') { g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(px, py, TILE - 2, TILE - 2); }
  }
  renderPanel();
  // log
  box(24, 592, 648, 112, '#0d1119', '#39445a');
  b.log.forEach((line, i) => text(line, 38, 602 + i * 17, 13.5, i === 0 ? '#f0ead6' : '#8b96ab'));
}

function renderPanel() {
  const b = battle, x = 696, w = 560;
  box(x, 92, w, 486, '#141a26', '#39445a');
  const sel = b.selected;
  if (!sel) {
    text('Select one of your soldiers (bright circles, left side).', x + 18, 112, 16, '#c9d4e8');
    text('Blue tiles = movement range. Red frames = enemies in weapon range.', x + 18, 140, 14, '#8b96ab');
    text('Click an enemy in range to see the full forecast, click again to strike.', x + 18, 162, 14, '#8b96ab');
    text('Terrain: Forest +2 Def / -15 enemy Hit · Hill +2 dmg / +10 Hit', x + 18, 196, 14, '#9fb2cc');
    text('Ruins +3 Def · Fort +4 Def · Marsh cost 3 · Crystal recharges ability', x + 18, 218, 14, '#9fb2cc');
    text('SQUAD', x + 18, 252, 15, '#e8b34b', 'left', true);
    players().forEach((u, i) => text(`${u.glyph} ${buildLabel(u)} — HP ${u.hp}/${u.maxHp}${u.alive ? '' : '  FALLEN'}`, x + 18, 278 + i * 22, 14, u.alive ? '#e8e4d8' : '#666'));
  } else {
    const u = sel;
    text(`${u.name} — ${buildLabel(u)}`, x + 18, 108, 19, u.color, 'left', true);
    text(`HP ${u.hp}/${u.maxHp}   ATK ${u.atk}   DEF ${u.def + u.defBuff}   MOV ${u.mov}   RANGE ${u.minR}-${u.maxR}   HIT ${u.baseHit + u.hitBonus}`, x + 18, 138, 15, '#e8e4d8');
    text(`Terrain here: ${TERRAINS[b.grid[u.y][u.x]].name} — ${TERRAINS[b.grid[u.y][u.x]].desc}`, x + 18, 162, 13.5, '#9fb2cc');
    const ab = ABILITIES[u.ability];
    text(`Ability: ${ab.name} (cooldown ${u.cdLeft > 0 ? u.cdLeft + ' turns' : 'READY'}) — ${ab.desc}`, x + 18, 184, 13.5, '#c99ae8');
    const hov = b.hover ? unitAt(b.units, b.hover.x, b.hover.y) : null;
    if (hov && hov.side === 'enemy' && inWeaponRange(u, hov)) {
      const f = forecast(u, hov, b.grid);
      box(x + 18, 216, w - 36, 118, '#1d1626', '#c99ae8');
      text('DAMAGE FORECAST', x + 34, 226, 16, '#ffd75e', 'left', true);
      text(`${u.name} deals ${f.dmg} damage at ${f.hit}% hit${f.lethal ? ' — LETHAL' : ''}`, x + 34, 252, 15.5, '#f0ead6');
      text(`Target: ${hov.name} HP ${hov.hp}/${hov.maxHp} on ${TERRAINS[b.grid[hov.y][hov.x]].name}`, x + 34, 276, 14, '#c9d4e8');
      text(f.counterDmg > 0 ? `Counter if it survives: ${f.counterDmg} damage at ${f.counterHit}%${f.counterLethal ? ' — WOULD KILL YOU' : ''}` : 'No counter: target cannot reach back at this range.', x + 34, 300, 14, f.counterLethal ? '#e85a6b' : '#9fb2cc');
    } else if (hov && hov.side === 'enemy') {
      text(`${hov.name}: out of weapon range (${dist(u, hov)} tiles, need ${u.minR}-${u.maxR}).`, x + 18, 226, 14, '#e8a05a');
      text(`Its stats: HP ${hov.hp}/${hov.maxHp} ATK ${hov.atk} DEF ${hov.def} — ${buildLabel(hov)}`, x + 18, 248, 13.5, '#8b96ab');
    } else {
      text('Hover an enemy in weapon range to preview the strike.', x + 18, 226, 14, '#8b96ab');
    }
    if (b.phase === 'player' && !u.acted) {
      button(x + 18, 470, 160, 44, 'WAIT', () => { u.acted = true; b.selected = null; b.reach = null; maybeAutoEnd(); });
      if (u.cdLeft <= 0) button(x + 196, 470, 200, 44, `USE: ${ab.name.toUpperCase()}`, () => abilityFlow(u));
      button(x + 414, 470, 128, 44, 'DESELECT', () => { b.selected = null; b.reach = null; });
    }
  }
  if (b.phase === 'player') button(x + 18, 528, 240, 40, 'END TURN >>', () => endPlayerTurn(), true);
  text(`Damage dealt ${b.dmgDealt} · taken ${b.dmgTaken} · foes felled ${b.kills}`, x + 280, 540, 13.5, '#7e8aa0');
}

function maybeAutoEnd() { if (players().every(u => !u.alive || u.acted)) endPlayerTurn(); }

function abilityFlow(u) {
  const b = battle, ab = ABILITIES[u.ability];
  if (ab.mode === 'self') { resolveAbility(u, null, null); return; }
  b.pendingAbility = u;
  logLine(`${ab.name}: click a ${ab.mode === 'ally' ? 'ally' : 'target'} within ${ab.range || u.maxR} tiles.`);
}

function resolveAbility(u, targetUnit, tile) {
  const b = battle, ab = ABILITIES[u.ability];
  u.cdLeft = ab.cd;
  if (u.ability === 'shieldwall') { u.defBuff += 6; u.defBuffTurns = 1; logLine(`${u.name}: Shield Wall up (+6 Def).`); sfx.heal(); }
  if (u.ability === 'bulwark') { for (const a of players()) if (a.alive && dist(u, a) <= 1) { a.defBuff += 4; a.defBuffTurns = 1; } logLine(`${u.name}: Bulwark — adjacent allies +4 Def.`); sfx.heal(); }
  if (u.ability === 'volley') {
    for (const e of enemies()) if (e.alive && inWeaponRange(u, e)) { const r = applyStrike(u, e, b.grid, rng, { mult: 0.6 }); if (r.hit) { b.dmgDealt += r.dmg; if (r.killed) b.kills++; logLine(`Volley hits ${e.name} for ${r.dmg}.`); } }
    sfx.hit();
  }
  if (u.ability === 'dashstrike') { u.moved = false; b.reach = reachableTiles(u, b.grid, b.units); logLine(`${u.name} dashes: move again, attack still open.`); sfx.move(); return; }
  if (u.ability === 'pierce' && targetUnit) {
    const r = applyStrike(u, targetUnit, b.grid, rng, { ignoreDef: true });
    if (r.hit) { b.dmgDealt += r.dmg; if (r.killed) b.kills++; logLine(`Pierce ${r.hit ? 'hits' : 'misses'} ${targetUnit.name}${r.hit ? ' for ' + r.dmg + ' through armour' : ''}.`); } else logLine(`Pierce misses ${targetUnit.name} (rolled ${r.roll}, needed < ${r.needed}).`);
    sfx.hit();
  }
  if (u.ability === 'mend' && targetUnit) { targetUnit.hp = Math.min(targetUnit.maxHp, targetUnit.hp + 12); logLine(`${u.name} mends ${targetUnit.name} for 12 HP.`); sfx.heal(); }
  if ((u.ability === 'nova' || u.ability === 'blastcharge') && tile) {
    const dmg = u.ability === 'nova' ? 8 : 10;
    for (const t of b.units) if (t.alive && Math.abs(t.x - tile.x) + Math.abs(t.y - tile.y) <= 1) { t.hp -= dmg; if (t.side === 'enemy') b.dmgDealt += dmg; if (t.hp <= 0) { t.hp = 0; t.alive = false; if (t.side === 'enemy') b.kills++; } }
    logLine(`${ab.name} bursts for ${dmg} around the target tile.`); sfx.hit();
  }
  u.acted = true; b.selected = null; b.reach = null; b.pendingAbility = null;
  checkEnd(); if (screen === 'battle') maybeAutoEnd();
}

function doAttack(u, target) {
  const b = battle;
  const f = forecast(u, target, b.grid);
  const r = applyStrike(u, target, b.grid, rng);
  if (r.hit) { b.dmgDealt += r.dmg; logLine(`${u.name} hits ${target.name} for ${r.dmg} (forecast ${f.dmg} at ${f.hit}%).`); sfx.hit(); if (r.killed) { b.kills++; logLine(`${target.name} falls.`); } }
  else { logLine(`${u.name} misses ${target.name}: rolled ${r.roll}, needed under ${r.needed} — ${TERRAINS[b.grid[target.y][target.x]].name} cover helped.`); sfx.miss(); }
  if (target.alive && inWeaponRange(target, u)) {
    const cr = applyStrike(target, u, b.grid, rng);
    if (cr.hit) { b.dmgTaken += cr.dmg; logLine(`${target.name} counters for ${cr.dmg}.`); if (!u.alive) logLine(`${u.name} falls to the counter.`); }
    else logLine(`${target.name}'s counter misses.`); }
  u.acted = true; b.selected = null; b.reach = null;
  checkEnd();
}

function checkEnd() {
  const b = battle;
  if (enemies().every(u => !u.alive)) {
    cleared = Math.max(cleared, b.mapIdx + 1);
    resultStats = { win: true, mapIdx: b.mapIdx, name: b.name, turns: b.turn, dmgDealt: b.dmgDealt, dmgTaken: b.dmgTaken, kills: b.kills, standing: players().filter(u => u.alive).length };
    screen = 'result'; sfx.win(); return true;
  }
  if (players().every(u => !u.alive)) {
    resultStats = { win: false, mapIdx: b.mapIdx, name: b.name, turns: b.turn, dmgDealt: b.dmgDealt, dmgTaken: b.dmgTaken, kills: b.kills, standing: 0 };
    screen = 'result'; sfx.lose(); return true;
  }
  return false;
}

function endPlayerTurn() {
  const b = battle; if (!b || b.phase !== 'player' || b.busy) return;
  b.phase = 'enemy'; b.selected = null; b.reach = null; b.busy = true;
  const foes = enemies().filter(u => u.alive);
  let i = 0;
  const step = () => {
    if (screen !== 'battle') return;
    if (i >= foes.length) {
      b.turn++; b.phase = 'player'; b.busy = false;
      for (const u of b.units) {
        u.acted = false; u.moved = false;
        if (u.cdLeft > 0) u.cdLeft--;
        if (u.side === 'player' && u.alive && b.grid[u.y][u.x] === 'crystal') { u.cdLeft = 0; u.hp = Math.min(u.maxHp, u.hp + 3); }
        if (u.defBuffTurns > 0) { u.defBuffTurns--; if (u.defBuffTurns === 0) u.defBuff = 0; }
      }
      logLine(`Turn ${b.turn}: your move.`);
      return;
    }
    const e = foes[i++];
    if (e.alive) {
      if (e.cdLeft > 0) e.cdLeft--;
      const plan = planEnemyAction(e, players(), b.grid, b.units);
      if (plan.moveTo) { e.x = plan.moveTo.x; e.y = plan.moveTo.y; }
      if (plan.type === 'attack' && plan.target.alive) {
        const r = applyStrike(e, plan.target, b.grid, rng);
        if (r.hit) { b.dmgTaken += r.dmg; logLine(`${e.name} hits ${plan.target.name} for ${r.dmg}.`); sfx.hit(); if (r.killed) logLine(`${plan.target.name} falls.`); }
        else { logLine(`${e.name} misses ${plan.target.name} (needed under ${r.needed}).`); sfx.miss(); }
      }
      e.acted = true;
      if (checkEnd()) return;
    }
    setTimeout(step, 300);
  };
  setTimeout(step, 300);
}

// ---------- result ----------
function renderResult() {
  const s = resultStats;
  box(0, 0, 1280, 720, '#10141d');
  text(s.win ? 'MAP CLEARED' : 'SQUAD FALLEN', 640, 90, 52, s.win ? '#7fd08a' : '#e85a6b', 'center', true);
  text(`Map ${s.mapIdx + 1}: ${s.name}`, 640, 165, 24, '#f0ead6', 'center');
  const stats = [['TURNS', s.turns], ['DAMAGE DEALT', s.dmgDealt], ['DAMAGE TAKEN', s.dmgTaken], ['FOES FELLED', s.kills], ['STANDING', s.standing + ' / 5']];
  stats.forEach((st, i) => { const x = 140 + i * 205; box(x, 225, 185, 92, '#141a26', '#e8b34b'); text(st[0], x + 92, 240, 13, '#8ec9e8', 'center', true); text(String(st[1]), x + 92, 262, 30, '#f0ead6', 'center', true); });
  text(`Campaign progress: ${cleared} / ${MAP_COUNT} maps cleared — ${totalBuilds()} builds in the forge pool`, 640, 344, 18, '#8ec9e8', 'center');
  box(340, 372, 600, 14, '#141a26', '#39445a'); g.fillStyle = '#7fd08a'; g.fillRect(342, 374, 596 * Math.min(1, cleared / MAP_COUNT), 10);
  if (s.win && s.mapIdx + 1 < MAP_COUNT) button(340, 420, 280, 54, 'NEXT MAP >>', () => startBattle(s.mapIdx + 1), true);
  button(660, 420, 280, 54, 'CAMPAIGN MAP', () => { screen = 'campaign'; });
  if (!s.win) button(340, 420, 280, 54, 'RETRY MAP', () => startBattle(s.mapIdx), true);
}

// ---------- input ----------
cv.addEventListener('click', (ev) => {
  const r = cv.getBoundingClientRect();
  const mx = (ev.clientX - r.left) * (1280 / r.width), my = (ev.clientY - r.top) * (720 / r.height);
  if (screen === 'battle' && battle && battle.phase === 'player' && !battle.busy) {
    const tx = Math.floor((mx - BX) / TILE), ty = Math.floor((my - BY) / TILE);
    if (tx >= 0 && ty >= 0 && tx < GRID_W && ty < GRID_H) { battleClick(tx, ty); render(); return; }
  }
  for (let i = hits.length - 1; i >= 0; i--) { const h = hits[i]; if (mx >= h.x && mx <= h.x + h.w && my >= h.y && my <= h.y + h.h) { h.fn(); render(); return; } }
});
cv.addEventListener('mousemove', (ev) => {
  if (screen !== 'battle' || !battle) return;
  const r = cv.getBoundingClientRect();
  const mx = (ev.clientX - r.left) * (1280 / r.width), my = (ev.clientY - r.top) * (720 / r.height);
  const tx = Math.floor((mx - BX) / TILE), ty = Math.floor((my - BY) / TILE);
  battle.hover = (tx >= 0 && ty >= 0 && tx < GRID_W && ty < GRID_H) ? { x: tx, y: ty } : null;
  render();
});
window.addEventListener('keydown', (ev) => {
  if (screen === 'battle' && battle) {
    if (ev.key === 'e' || ev.key === 'E') endPlayerTurn();
    if (ev.key === 'Escape') { battle.selected = null; battle.reach = null; battle.pendingAbility = null; }
  }
  render();
});

function battleClick(tx, ty) {
  const b = battle, occ = unitAt(b.units, tx, ty);
  if (b.pendingAbility) {
    const u = b.pendingAbility, ab = ABILITIES[u.ability];
    if (ab.mode === 'enemy' && occ && occ.side === 'enemy' && inWeaponRange(u, occ)) { resolveAbility(u, occ, null); return; }
    if (ab.mode === 'ally' && occ && occ.side === 'player' && dist(u, occ) <= ab.range) { resolveAbility(u, occ, null); return; }
    if (ab.mode === 'tile' && dist(u, { x: tx, y: ty }) <= ab.range) { resolveAbility(u, null, { x: tx, y: ty }); return; }
    b.pendingAbility = null; logLine('Ability cancelled.'); return;
  }
  const sel = b.selected;
  if (!sel) {
    if (occ && occ.side === 'player' && occ.alive && !occ.acted) { b.selected = occ; b.reach = reachableTiles(occ, b.grid, b.units); sfx.move(); }
    return;
  }
  if (occ === sel) { sel.acted = true; b.selected = null; b.reach = null; maybeAutoEnd(); return; }
  if (occ && occ.side === 'enemy' && inWeaponRange(sel, occ) && !sel.acted) { doAttack(sel, occ); return; }
  if (!occ && !sel.moved && b.reach && b.reach.has(tx + ',' + ty)) {
    sel.x = tx; sel.y = ty; sel.moved = true; b.reach = null; sfx.move();
    logLine(`${sel.name} moves to ${TERRAINS[b.grid[ty][tx]].name}.`);
    return;
  }
  if (occ && occ.side === 'player' && !occ.acted) { b.selected = occ; b.reach = reachableTiles(occ, b.grid, b.units); }
}

function render() {
  hits = [];
  if (screen === 'title') renderTitle();
  else if (screen === 'campaign') renderCampaign();
  else if (screen === 'battle') renderBattle();
  else if (screen === 'result') renderResult();
}

// ---------- self test ----------
function runSelfTest() {
  const results = [];
  const t = (name, ok) => results.push({ name, ok: !!ok });
  t('512 builds = 8 classes x 8 weapons x 8 traits', totalBuilds() === 512 && CLASSES.length === 8 && WEAPONS.length === 8 && TRAITS.length === 8);
  const keys = new Set();
  for (const c of CLASSES) for (const w of WEAPONS) for (const tr of TRAITS) keys.add(c.id + '/' + w.id + '/' + tr.id);
  t('all 512 forge combinations are distinct', keys.size === 512);
  t('8 abilities, one per class, all defined', CLASSES.every(c => ABILITIES[c.ability]) && Object.keys(ABILITIES).length === 8);
  t('8 terrains defined', Object.keys(TERRAINS).length === 8);
  let mapsOk = true, bossOk = true;
  for (let i = 0; i < MAP_COUNT; i++) { const m = generateMap(i); if (m.enemies.length < 4) mapsOk = false; if (isBossMap(i) && !m.enemies.some(e => e.isBoss)) bossOk = false; }
  t('36 procedural maps each field an enemy force', mapsOk);
  t('boss maps (every 6th) field a Forge Tyrant', bossOk);
  const m0 = generateMap(0);
  const probe = forgeUnit('vanguard', 'blade', 'sturdy', 'player', 0); probe.x = 0; probe.y = 4;
  const reach = reachableTiles(probe, m0.grid, [probe, ...m0.enemies]);
  t('movement range from a spawn covers at least 8 tiles', reach.size >= 8);
  const foe = m0.enemies[0]; foe.x = 2; foe.y = 4;
  const f = forecast(probe, foe, m0.grid);
  t('forecast returns damage >= 1 and hit within 5..100', f.dmg >= 1 && f.hit >= 5 && f.hit <= 100);
  // Full auto-battle: greedy players vs the enemy AI must end.
  const sim = generateMap(0);
  const ps = squad.map((s, i) => { const u = squadUnit(i); const sp = playerSpawns()[i]; u.x = sp.x; u.y = sp.y; return u; });
  const all = [...ps, ...sim.enemies];
  const srng = makeRng(7);
  let phases = 0, ended = false;
  while (phases < 400 && !ended) {
    for (const side of ['player', 'enemy']) {
      for (const u of all.filter(a => a.side === side && a.alive)) {
        const targets = all.filter(a => a.side !== side);
        const plan = planEnemyAction(u, targets, sim.grid, all);
        if (plan.moveTo) { u.x = plan.moveTo.x; u.y = plan.moveTo.y; }
        if (plan.type === 'attack' && plan.target.alive) applyStrike(u, plan.target, sim.grid, srng);
        if (all.filter(a => a.side === 'player').every(a => !a.alive) || all.filter(a => a.side === 'enemy').every(a => !a.alive)) { ended = true; break; }
      }
      if (ended) break;
    }
    phases++;
  }
  t('auto-battle on map 1 ends with a winner', ended);
  return results;
}

// ---------- staging ----------
const shot = params.get('shot');
if (params.get('selftest') === '1') {
  const results = runSelfTest();
  window.__selftest = results;
  renderTitle();
  box(0, 0, 1280, 720, 'rgba(5,8,12,0.92)');
  text('SELF TEST', 60, 40, 34, '#e8b34b', 'left', true);
  results.forEach((r, i) => text(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}`, 60, 100 + i * 34, 20, r.ok ? '#7fd08a' : '#e85a6b'));
  text(results.every(r => r.ok) ? 'ALL PASS' : 'SOME FAILED', 60, 120 + results.length * 34, 24, results.every(r => r.ok) ? '#7fd08a' : '#e85a6b', 'left', true);
} else if (shot === 'campaign') {
  cleared = 7; screen = 'campaign'; render();
} else if (shot === 'battle') {
  startBattle(5);
  const b = battle;
  b.turn = 3;
  const p = players();
  p[0].x = 4; p[0].y = 4; p[1].x = 3; p[1].y = 2; p[2].x = 5; p[2].y = 6; p[3].x = 4; p[3].y = 3; p[4].x = 2; p[4].y = 5;
  const es = enemies();
  const epos = [[5, 4], [7, 2], [8, 5], [7, 7], [9, 3], [8, 1], [9, 6], [6, 8], [10, 4]];
  es.forEach((e, i) => { e.x = epos[i][0]; e.y = epos[i][1]; });
  es[0].hp = Math.floor(es[0].maxHp * 0.6);
  p[1].hp = Math.floor(p[1].maxHp * 0.7); p[3].acted = true;
  b.selected = p[0]; b.reach = reachableTiles(p[0], b.grid, b.units); b.hover = { x: es[0].x, y: es[0].y };
  b.dmgDealt = 47; b.dmgTaken = 19; b.kills = 1;
  b.log = ['Lancer hits Sapper for 11 (forecast 11 at 85%).', 'Arcanist moves to Hill.', 'Turn 3: your move.'];
  if (!es.some(e => !e.alive)) { const fallen = [...es].reverse().find(e => !e.isBoss); fallen.alive = false; fallen.hp = 0; }
  const boss = es.find(e => e.isBoss); if (boss) { boss.x = 9; boss.y = 4; }
  render();
} else if (shot === 'end') {
  cleared = 3;
  resultStats = { win: true, mapIdx: 2, name: generateMap(2).name, turns: 6, dmgDealt: 132, dmgTaken: 58, kills: 6, standing: 4 };
  screen = 'result'; render();
} else {
  render();
}
