# AEGIS FORGE — every soldier is forged, never picked: 240 unit builds (8 classes x 6 weapons x 5 traits), 24 procedural maps, 8 abilities, 6 terrains, full damage forecast on every strike

[![Turn-based tactics game bounty](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![Rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Ash9at/makefun-best-turn-based-tactics-game/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![Reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Ash9at/makefun-best-turn-based-tactics-game/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)

A complete turn-based tactics game that plays offline in a desktop browser from its own files.

**The forge is the game.** No soldier is picked from a fixed roster: every unit — yours and the enemy's — is forged from **8 classes × 6 weapons × 5 traits = 240 builds**, each with its own HP, attack, defence, movement, weapon range, hit rate and class ability. Forge a squad of five, then fight a **24-map procedural campaign** (seeded terrain and enemy forces, a Forge Tyrant boss every 6th map).

- **Full damage forecast on every strike**: damage, hit chance and the counter that comes back, before you commit. Misses are explained in the battle log (the roll, what was needed, and the terrain cover that helped).
- **6 terrains that change the plan**: Forest (+2 Def, attackers −15 Hit), Hill (high ground: +2 damage, +10 Hit), Ruins (+3 Def), Water (impassable), Crystal (recharges your ability, +3 HP), Plain.
- **8 abilities**: Shield Wall, Pierce (ignores Def), Volley, Nova, Mend, Dash Strike, Bulwark, Blast Charge — each on its own cooldown.
- **Turn order strip**, movement-range and weapon-range overlays, enemy AI that advances into range and strikes, maps that end in a cleared/fallen result screen with full run stats.
- Controls: mouse (click to select, move, strike; `< >` to re-forge) and keyboard (E ends the turn, Esc deselects). Sound is synthesized WebAudio; no files, no network.

## Run it

```
node serve.ts        # then open http://localhost:8080
```

## Hand-in

`node main.ts` copies `game/` and `screenshots/` to the output directory (`MAKEFUN_OUTPUT_DIR` outside the grader) and writes `dossier.json` with the vendored `vendor/makefun-game.ts` library, unchanged from the kit.

Source layout (one job per file): `game/src/data.js` (forge pools and terrain), `generator.js` (24 seeded maps), `combat.js` (ranges and the forecast), `ai.js` (enemy force), `audio.js` (synth), `main.js` (screens, turn flow, staging, self test at `?selftest=1`).

MIT licensed.
