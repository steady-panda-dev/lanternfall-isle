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
  hanging lantern, rune circle, prayer ribbons, offering bowls and a
  beacon that marks your nearest unlit shrine. Relight all twelve to win,
  with a keeper score from time, foes felled, gathering, crafting,
  treasure and trout.
- **Shrine blessings**: every relit shrine offers a pick-1-of-3 blessing —
  Heart of the Hearth (+max heart), Second Wind (stamina), Fletched
  Starlight (bow), Swift Sails, Ember Magnet (loot drifts to you),
  Lantern Blade (sword), Wayfarer Boots, Brighter Lamp. They stack all
  game and are listed in the quest log.
- **Six hidden treasure chests** sparkle in the far corners — behind the
  harbour houses, in the autumn grove, by the pinewood river, among the
  highland ruins, at the marsh pond, deep in the southwood — each stuffed
  with embers, potions and arrows.
- **Sailing** with momentum, billowing sail, wake foam and a bow lantern;
  board and step ashore anywhere the bank is gentle. The lake and the
  north river are your highways.
- **Combat**: sword arcs with knockback and damage numbers, a bow with
  craftable arrows, and three enemy kinds — thorn sprites that dart and
  weave, marsh spitters that telegraph with an aim line and a swelling
  sac before they spit, and stone brutes that paw the ground and paint a
  red charge lane before they dash. Guards toughen around later shrines;
  death sends you home to your last haven, two embers lighter.
- **Gathering & crafting**: chop trees, mine rocks, pick moonpetal herbs
  and harvest berries; craft arrows, potions, an ember torch for the dark,
  and campfires that heal, save and become your respawn haven.
- **A living village**: six named harbour folk wander with the tools of
  their trades — Mira's herb basket, Bram's fishing rod, Odette's bun
  tray, Fen's oar, Sella's map, Old Tam's lamp pole — chat and give
  quests, with a quest log, dialogue, market stalls, fences, crates,
  barrels, signposts naming every zone, flower-box windows that glow at
  dusk, chimney smoke and lantern posts along every path.
- **Fishing**: stand by the water and press **V** to cast; when the
  bobber dives and the "!" pops, press **V** again to land a lantern
  trout (**H** to eat, +4 health).
- **Day, night & weather**: a full day cycle with dawn/dusk gold, night
  pools of lantern light, lantern reflections shimmering on the lake,
  foam lace on the shoreline, reeds and lily pads, fireflies, rain
  showers, gulls, rabbits and deer that flee your footsteps.
- **Navigation**: objective tracker with distance, direction arrow and
  twelve lantern pips, a compass strip with cardinal points and an
  objective diamond, live minimap (gold shrines burn, grey still dream),
  and a full island map with named regions. Progress auto-saves —
  blessings, chests and all; Continue from the title.

## How to play

Open `game/index.html` through any static server (or run `node serve.ts`
and visit http://localhost:8080). No build step, no network, no assets —
every tree, house, sprite and sound is drawn or synthesized in code.

- **WASD / arrows** move and sail · **SHIFT** sprint (stamina)
- **E** board / step ashore / talk / rest / harvest / open chest / relight
- **SPACE or click** sword · **F or right-click** bow (aim with mouse)
- **V** cast / reel a fishing line by the water · **H** eat a trout
- **1–3** choose a shrine blessing when one is offered
- **C** craft (1–4) · **Q** quest log · **N** island map
- **R** drink potion · **G** eat berry · **T** torch · **P** pause · **M** mute

![The harbour village and Mira's quest](screenshots/2-village.jpg)
![Guarded shrine combat in the autumn grove](screenshots/3-battle.jpg)
![Choosing a shrine blessing at night](screenshots/4-night.jpg)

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
