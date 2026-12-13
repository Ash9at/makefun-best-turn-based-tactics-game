// Combat maths: movement ranges, attack ranges and the full damage forecast the player
// sees before committing to a strike (damage, hit chance, counter damage).
import { TERRAINS, GRID_W, GRID_H } from './data.js';

export function terrainAt(grid, x, y) { return TERRAINS[grid[y][x]]; }
export function dist(a, b) { return Math.abs(a.x - b.x) + Math.abs(a.y - b.y); }
export function unitAt(units, x, y) { return units.find(u => u.alive && u.x === x && u.y === y) || null; }

export function reachableTiles(unit, grid, units) {
  const out = new Map();
  const startKey = unit.x + ',' + unit.y;
  out.set(startKey, 0);
  const frontier = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (nx < 0 || ny < 0 || nx >= GRID_W || ny >= GRID_H) continue;
      const occ = unitAt(units, nx, ny);
      if (occ && occ !== unit) continue;
      const step = TERRAINS[grid[ny][nx]].cost;
      if (!isFinite(step)) continue;
      const nc = cur.cost + step;
      if (nc > unit.mov) continue;
      const key = nx + ',' + ny;
      if (out.has(key) && out.get(key) <= nc) continue;
      out.set(key, nc);
      frontier.push({ x: nx, y: ny, cost: nc });
    }
  }
  return out;
}

export function inWeaponRange(attacker, target) {
  const d = dist(attacker, target);
  return d >= attacker.minR && d <= attacker.maxR;
}

export function strikeDamage(attacker, defender, grid, opts) {
  const o = opts || {};
  let atk = attacker.atk + (terrainAt(grid, attacker.x, attacker.y).name === 'Hill' ? 2 : 0);
  let dmg = atk - (o.ignoreDef ? 0 : defender.def + defender.defBuff);
  if (o.mult) dmg = Math.floor((atk * o.mult)) - (o.ignoreDef ? 0 : defender.def + defender.defBuff);
  return Math.max(1, dmg);
}

export function strikeHit(attacker, defender, grid) {
  let hit = attacker.baseHit + attacker.hitBonus;
  if (terrainAt(grid, attacker.x, attacker.y).name === 'Hill') hit += 10;
  hit -= terrainAt(grid, defender.x, defender.y).avoid;
  return Math.max(5, Math.min(100, hit));
}

// The forecast panel: what the attacker deals, the chance it lands, and what comes back.
export function forecast(attacker, defender, grid) {
  const f = { dmg: strikeDamage(attacker, defender, grid), hit: strikeHit(attacker, defender, grid), counterDmg: 0, counterHit: 0, lethal: false, counterLethal: false };
  f.lethal = f.dmg >= defender.hp;
  if (inWeaponRange(defender, attacker) && defender.alive) {
    f.counterDmg = strikeDamage(defender, attacker, grid);
    f.counterHit = strikeHit(defender, attacker, grid);
    f.counterLethal = f.counterDmg >= attacker.hp && !f.lethal;
  }
  return f;
}

export function applyStrike(attacker, defender, grid, rng, opts) {
  const hit = strikeHit(attacker, defender, grid);
  const roll = Math.floor(rng() * 100);
  if (roll >= hit) return { hit: false, dmg: 0, roll, needed: hit };
  const dmg = strikeDamage(attacker, defender, grid, opts);
  defender.hp -= dmg;
  if (defender.hp <= 0) { defender.hp = 0; defender.alive = false; }
  return { hit: true, dmg, roll, needed: hit, killed: !defender.alive };
}
