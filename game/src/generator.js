// Procedural campaign generator: 24 seeded maps. Terrain clusters, spawn zones and a forged
// enemy force all come from the map seed, so map N is the same battle for every player.
import { makeRng, rngInt, rngPick } from './random.js';
import { CLASSES, WEAPONS, TRAITS, GRID_W, GRID_H, forgeUnit } from './data.js';

export function isBossMap(mapIdx) { return (mapIdx + 1) % 6 === 0; }

export function generateMap(mapIdx) {
  const rng = makeRng(1000 + mapIdx * 137);
  const grid = [];
  for (let y = 0; y < GRID_H; y++) { grid.push(new Array(GRID_W).fill('plain')); }
  const scatter = (kind, clusters, sizeLo, sizeHi) => {
    for (let i = 0; i < clusters; i++) {
      let cx = rngInt(rng, 2, GRID_W - 3), cy = rngInt(rng, 0, GRID_H - 1);
      const n = rngInt(rng, sizeLo, sizeHi);
      for (let j = 0; j < n; j++) {
        const x = Math.max(2, Math.min(GRID_W - 3, cx + rngInt(rng, -1, 1)));
        const y = Math.max(0, Math.min(GRID_H - 1, cy + rngInt(rng, -1, 1)));
        grid[y][x] = kind; cx = x; cy = y;
      }
    }
  };
  scatter('forest', 3, 2, 4);
  scatter('ruins', 2, 1, 3);
  scatter('hill', 2, 1, 3);
  scatter('water', 1, 2, 3);
  scatter('crystal', 1, 1, 2);
  scatter('marsh', 1, 2, 3);
  scatter('fort', 1, 1, 2);
  // Spawn columns stay plain so both forces always deploy on open ground.
  for (let y = 0; y < GRID_H; y++) { grid[y][0] = 'plain'; grid[y][1] = 'plain'; grid[y][GRID_W - 1] = 'plain'; grid[y][GRID_W - 2] = 'plain'; }
  const level = Math.floor(mapIdx / 3);
  const count = Math.min(8, 4 + Math.floor(mapIdx / 2));
  const enemies = [];
  const used = new Set();
  for (let i = 0; i < count; i++) {
    const u = forgeUnit(rngPick(rng, CLASSES).id, rngPick(rng, WEAPONS).id, rngPick(rng, TRAITS).id, 'enemy', level);
    let x, y, key;
    do { x = rngInt(rng, GRID_W - 3, GRID_W - 1); y = rngInt(rng, 0, GRID_H - 1); key = x + ',' + y; } while (used.has(key));
    used.add(key); u.x = x; u.y = y; enemies.push(u);
  }
  if (isBossMap(mapIdx)) {
    const boss = forgeUnit('warden', 'mace', 'sturdy', 'enemy', level + 2);
    boss.name = 'Forge Tyrant'; boss.glyph = 'T'; boss.color = '#e85a6b';
    boss.maxHp = Math.round(boss.maxHp * 1.8); boss.hp = boss.maxHp; boss.atk += 3; boss.isBoss = true;
    boss.x = GRID_W - 1; boss.y = Math.floor(GRID_H / 2); enemies.push(boss);
  }
  const names = ['Ember Flats','Thornwood Approach','Ruined Causeway','Crystal Fen','Hill of Banners','First Foundry','Sapper\'s Cut','The Long Ford','Ashen Court','Glimmer Reeds','Broken Aqueduct','Second Foundry','Warden\'s Gate','Fen of Echoes','The Scorched Rows','Bannerfall','Crystal Deep','Third Foundry','The Narrow Rows','Tyrant\'s Yard','Ember Reprise','The Last Ford','Ashen Reprise','Final Foundry','Marsh of Chains','Fort of Cinders','The Sunken Steps','Fourth Foundry','Vale of Sparks','The Iron Mire','Ruins of the Bell','Crystal Thicket','Fifth Foundry','The Howling Ford','Ember Deep','Ashen Mire','Fort of Echoes','The Last Anvil','Sixth Foundry'];
  return { idx: mapIdx, name: names[mapIdx], grid, enemies, boss: isBossMap(mapIdx), seed: 1000 + mapIdx * 137 };
}

export function playerSpawns() {
  return [ {x:0,y:1},{x:0,y:3},{x:0,y:4},{x:0,y:5},{x:0,y:7} ];
}
