// AEGIS FORGE data: the forge pools. A unit build is class x weapon x trait = 8 x 8 x 8 = 512 builds.
export const CLASSES = [
  { id:'vanguard',  name:'Vanguard',   glyph:'V', color:'#e8b34b', hp:34, atk:9,  def:4, mov:4, ability:'shieldwall', role:'front line anchor' },
  { id:'lancer',    name:'Lancer',     glyph:'L', color:'#7fd08a', hp:30, atk:10, def:3, mov:5, ability:'pierce',     role:'long reach striker' },
  { id:'archer',    name:'Archer',     glyph:'A', color:'#8ec9e8', hp:24, atk:9,  def:2, mov:4, ability:'volley',     role:'far shot specialist' },
  { id:'arcanist',  name:'Arcanist',   glyph:'R', color:'#c99ae8', hp:22, atk:11, def:1, mov:4, ability:'nova',       role:'area spell weaver' },
  { id:'medic',     name:'Medic',      glyph:'M', color:'#f2f0d5', hp:26, atk:6,  def:2, mov:4, ability:'mend',       role:'field healer' },
  { id:'skirmisher',name:'Skirmisher', glyph:'S', color:'#e88a5a', hp:27, atk:10, def:2, mov:6, ability:'dashstrike', role:'fast flanker' },
  { id:'warden',    name:'Warden',     glyph:'W', color:'#9aa7b8', hp:38, atk:8,  def:5, mov:3, ability:'bulwark',    role:'immovable guard' },
  { id:'sapper',    name:'Sapper',     glyph:'P', color:'#d8c95a', hp:28, atk:9,  def:3, mov:4, ability:'blastcharge',role:'demolition expert' },
];
export const WEAPONS = [
  { id:'blade',    name:'Blade',    atk:2, minR:1, maxR:1, hit:90 },
  { id:'spear',    name:'Spear',    atk:1, minR:1, maxR:2, hit:85 },
  { id:'bow',      name:'Bow',      atk:0, minR:2, maxR:3, hit:80 },
  { id:'tome',     name:'Tome',     atk:3, minR:1, maxR:2, hit:75 },
  { id:'mace',     name:'Mace',     atk:4, minR:1, maxR:1, hit:70 },
  { id:'crossbow', name:'Crossbow', atk:1, minR:2, maxR:3, hit:85 },
  { id:'axe',      name:'Axe',      atk:5, minR:1, maxR:1, hit:65 },
  { id:'dagger',   name:'Dagger',   atk:1, minR:1, maxR:1, hit:95 },
];
export const TRAITS = [
  { id:'swift',  name:'Swift',  desc:'+1 Move' },
  { id:'sturdy', name:'Sturdy', desc:'+6 HP, +1 Def' },
  { id:'keen',   name:'Keen',   desc:'+10 Hit' },
  { id:'focus',  name:'Focus',  desc:'+2 Atk' },
  { id:'warded', name:'Warded', desc:'+2 Def' },
  { id:'lucky',  name:'Lucky',  desc:'+8 Hit, +3 HP' },
  { id:'ironhide', name:'Ironhide', desc:'+4 HP, +2 Def' },
  { id:'deadeye', name:'Deadeye', desc:'+1 Atk, +6 Hit' },
];
export const ABILITIES = {
  shieldwall:  { name:'Shield Wall',  cd:3, mode:'self',  desc:'+6 Def until your next turn' },
  pierce:      { name:'Pierce',       cd:3, mode:'enemy', desc:'Strike that ignores Def, at weapon range' },
  volley:      { name:'Volley',       cd:4, mode:'self',  desc:'Hit every enemy in weapon range for 60%' },
  nova:        { name:'Nova',         cd:4, mode:'tile',  range:3, desc:'8 damage to a tile and its neighbours' },
  mend:        { name:'Mend',         cd:2, mode:'ally',  range:3, desc:'Heal an ally for 12 HP' },
  dashstrike:  { name:'Dash Strike',  cd:3, mode:'self',  desc:'Move again, then you may still attack' },
  bulwark:     { name:'Bulwark',      cd:4, mode:'self',  desc:'Adjacent allies gain +4 Def for a turn' },
  blastcharge: { name:'Blast Charge', cd:3, mode:'tile',  range:3, desc:'10 damage to a tile and its neighbours' },
};
export const TERRAINS = {
  plain:   { name:'Plain',   cost:1, def:0, avoid:0,  color:'#3d4a33', desc:'open ground' },
  forest:  { name:'Forest',  cost:2, def:2, avoid:15, color:'#274a2c', desc:'+2 Def, attackers -15 Hit' },
  hill:    { name:'Hill',    cost:2, def:1, avoid:0,  color:'#6b5a3e', desc:'high ground: +2 damage dealt, +10 Hit' },
  water:   { name:'Water',   cost:Infinity, def:0, avoid:0, color:'#274b63', desc:'impassable' },
  ruins:   { name:'Ruins',   cost:2, def:3, avoid:0,  color:'#55505e', desc:'+3 Def cover' },
  crystal: { name:'Crystal', cost:1, def:0, avoid:0,  color:'#3e6b6b', desc:'start a turn here: ability recharges, +3 HP' },
  marsh:   { name:'Marsh',   cost:3, def:1, avoid:5,  color:'#4f4d26', desc:'heavy going: cost 3, +1 Def' },
  fort:    { name:'Fort',    cost:1, def:4, avoid:10, color:'#6e4530', desc:'+4 Def, attackers -10 Hit' },
};
export const MAP_COUNT = 36;
export const GRID_W = 12;
export const GRID_H = 9;
export function totalBuilds() { return CLASSES.length * WEAPONS.length * TRAITS.length; }
export function forgeUnit(clsId, wpnId, traitId, side, level) {
  const c = CLASSES.find(x => x.id === clsId);
  const w = WEAPONS.find(x => x.id === wpnId);
  const t = TRAITS.find(x => x.id === traitId);
  const u = {
    cls: c, wpn: w, trait: t, side, level: level || 0,
    name: c.name, glyph: c.glyph, color: c.color,
    maxHp: c.hp + (t.id === 'sturdy' ? 6 : 0) + (t.id === 'lucky' ? 3 : 0) + (t.id === 'ironhide' ? 4 : 0) + (level || 0) * 2,
    atk: c.atk + w.atk + (t.id === 'focus' ? 2 : 0) + (t.id === 'deadeye' ? 1 : 0) + Math.floor((level || 0) / 2),
    def: c.def + (t.id === 'sturdy' ? 1 : 0) + (t.id === 'warded' ? 2 : 0) + (t.id === 'ironhide' ? 2 : 0),
    mov: c.mov + (t.id === 'swift' ? 1 : 0),
    hitBonus: (t.id === 'keen' ? 10 : 0) + (t.id === 'lucky' ? 8 : 0) + (t.id === 'deadeye' ? 6 : 0),
    minR: w.minR, maxR: w.maxR, baseHit: w.hit,
    ability: c.ability, cdLeft: 0, defBuff: 0, defBuffTurns: 0,
    x: 0, y: 0, acted: false, moved: false, alive: true,
  };
  u.hp = u.maxHp;
  return u;
}
export function buildLabel(u) { return `${u.cls.name} / ${u.wpn.name} / ${u.trait.name}`; }
