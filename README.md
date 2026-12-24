# Relight 12 Shrines by Boat, Bow & Blade — Lanternfall Isle

![make.fun](https://make.fun/badge/best-open-world-game-20261224-0000.svg)
![rank](https://make.fun/badge/best-open-world-game-20261224-0000/steady-panda-dev/lanternfall-isle/rank.svg)
![reward](https://make.fun/badge/best-open-world-game-20261224-0000/steady-panda-dev/lanternfall-isle/reward.svg)

**Sail to the first shrine in your first five seconds, then roam a whole
island to relight all twelve.** Lanternfall Isle is a complete original
open-world adventure for [make.fun](https://make.fun)'s
[best open-world game bounty](https://make.fun/bounty/best-open-world-game-20261224-0000):
one hand-shaped island, eight biomes, a living village, and
twelve dark lantern shrines waiting for their keeper.

![Sailing to the Islet of First Light](screenshots/1-sail.jpg)

You start on the harbour dock, boat bobbing beside you, the Islet of First
Light glowing faintly across the lake. Press **E** to board, **WASD** to
sail, **E** to step ashore, **E** to relight — shrine one of twelve. From
there the island is yours: pinewood and autumn grove, flower meadow and
reed marsh, river bridges, rocky highlands and a snowy peak, a duskfall
cape and a southwood forest, all joined by dirt paths and open water.

## The world

- **12 named shrines** across every biome — some across water, some
  guarded, one on the snowpeak, one in the marsh — each with a stone arch,
  hanging lantern, rune circle, banner flags and a beacon that marks your
  nearest unlit shrine. Relight all twelve to win, with a keeper score
  from time, foes felled, gathering and crafting.
- **Sailing** with momentum, billowing sail, wake foam and a bow lantern;
  board and step ashore anywhere the bank is gentle. The lake and the
  north river are your highways.
- **Combat**: sword arcs with knockback and damage numbers, a bow with
  craftable arrows, and three enemy kinds — thorn sprites that dart and
  weave, marsh spitters that swell and spit, and stone brutes that charge
  with ember-cracked cores. Guards toughen around later shrines; death
  sends you home to your last haven, two embers lighter.
- **Gathering & crafting**: chop trees, mine rocks, pick moonpetal herbs
  and harvest berries; craft arrows, potions, an ember torch for the dark,
  and campfires that heal, save and become your respawn haven.
- **A living village**: six named harbour folk wander, chat and give
  quests — Mira's five moonpetals, Bram's sprite-clearing — with a quest
  log, dialogue, market stalls, chimney smoke and lantern posts.
- **Day, night & weather**: a full day cycle with dawn/dusk gold, night
  pools of lantern light, fireflies, rain showers, birds, rabbits and
  deer that flee your footsteps.
- **Navigation**: objective tracker with distance and direction arrow,
  live minimap (gold shrines burn, grey still dream), and a full island
  map with named regions. Progress auto-saves; Continue from the title.

## How to play

Open `game/index.html` through any static server (or run `node serve.ts`
and visit http://localhost:8080). No build step, no network, no assets —
every tree, house, sprite and sound is drawn or synthesized in code.

- **WASD / arrows** move and sail · **SHIFT** sprint (stamina)
- **E** board / step ashore / talk / rest / harvest / relight a shrine
- **SPACE or click** sword · **F or right-click** bow (aim with mouse)
- **C** craft (1–4) · **Q** quest log · **N** island map
- **R** drink potion · **G** eat berry · **T** torch · **P** pause · **M** mute

![The harbour village and Mira's quest](screenshots/2-village.jpg)
![Guarded shrine combat in the autumn grove](screenshots/3-battle.jpg)
![Night crafting by a relit shrine](screenshots/4-night.jpg)

## Layout

- `game/` — the playable static game (`index.html`, `style.css`, `src/`)
  - `src/game.js` — world generation, sailing, combat, quests, crafting,
    day/night, rendering and HUD
  - `src/audio.js` — synthesized WebAudio: chimes, whooshes, rain, harp
- `main.ts` — hands the game in: copies `game/` + `screenshots/` to the
  output directory and writes `dossier.json` via `vendor/makefun-game.ts`
- `screenshots/` — four real renders (`?shot=sail|village|battle|night`
  stages each frame in the game itself)
- `serve.ts` — dependency-free local play-test server

MIT licensed. Built for the make.fun open-world game bounty
`best-open-world-game-20261224-0000`.
