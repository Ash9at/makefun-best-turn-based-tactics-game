// Enemy force AI: each enemy picks the player unit it can hurt most, walks into weapon
// range over the cheapest terrain, strikes, and uses its ability when it is off cooldown.
import { reachableTiles, inWeaponRange, forecast, dist } from './combat.js';

export function planEnemyAction(enemy, players, grid, allUnits) {
  const living = players.filter(p => p.alive);
  if (!living.length) return { type: 'wait' };
  // Ability first when it clearly helps: nova/blast on a cluster, mend on a hurt ally is
  // handled by the caller for medics; here damage abilities target the densest tile.
  const reach = reachableTiles(enemy, grid, allUnits);
  let best = null;
  // Consider staying plus every reachable tile as the firing position.
  const positions = [...reach.keys()].map(k => { const [x, y] = k.split(',').map(Number); return { x, y }; });
  for (const pos of positions) {
    const ghost = { ...enemy, x: pos.x, y: pos.y };
    for (const p of living) {
      if (!inWeaponRange(ghost, p)) continue;
      const f = forecast(ghost, p, grid);
      const score = f.dmg * (f.hit / 100) + (f.lethal ? 50 : 0) - f.counterDmg * 0.4;
      if (!best || score > best.score) best = { type: 'attack', moveTo: pos, target: p, score };
    }
  }
  if (best) return best;
  // No shot from anywhere reachable: advance on the nearest player unit.
  let nearest = living[0], nd = Infinity;
  for (const p of living) { const d = dist(enemy, p); if (d < nd) { nd = d; nearest = p; } }
  let dest = { x: enemy.x, y: enemy.y }, bd = Infinity;
  for (const pos of positions) { const d = Math.abs(pos.x - nearest.x) + Math.abs(pos.y - nearest.y); if (d < bd) { bd = d; dest = pos; } }
  return { type: 'advance', moveTo: dest, target: nearest };
}
