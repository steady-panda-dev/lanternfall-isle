// Lanternfall Isle — Relight 12 Shrines by Boat, Bow & Blade.
// A complete original open-world adventure in one canvas: sail a lake to the
// first shrine within seconds, then roam a hand-shaped island of eight
// biomes — harbour village, pinewood, autumn grove, meadow, marsh, snowy
// peak — fighting thorn sprites, spitters and stone brutes, gathering and
// crafting, taking village quests, and relighting all twelve lantern
// shrines through a living day/night cycle — choosing a shrine blessing
// after each relighting, hunting six hidden treasure chests, and fishing
// from the dock between quests. Everything is drawn in code;
// every sound is synthesized (see audio.js). No network, no assets.

import { initAudio, setMuted, isMuted, setRain, sfx, ambient } from './audio.js';

const cv = document.getElementById('game');
const ctx = cv.getContext('2d');
const VW = 1280, VH = 720;
const WORLD_W = 4400, WORLD_H = 3200;
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const dist = (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1);
const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return d; };

// Deterministic seeded RNG so the island is the same every visit.
function mulberry(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rng = mulberry(20261224);
const hash2 = (x, y) => {
  let h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return h - Math.floor(h);
};

// ---------------------------------------------------------------- geography
const LAKE = { x: 1780, y: 1900, rx: 560, ry: 380 };
const ISLET = { x: 1780, y: 1900, r: 155 };
const VILLAGE = { x: 1000, y: 1980 };
const PEAK = { x: 3380, y: 640 };
const DOCK = { x1: 1120, y1: 1948, x2: 1440, y2: 2012 };
const BRIDGES = [
  { x1: 1860, y1: 1010, x2: 2070, y2: 1070 },   // river bridge, pinewood road
  { x1: 1980, y1: 360, x2: 2180, y2: 415 },     // north river bridge
];
const MARSH_PONDS = [
  { x: 3050, y: 2320, rx: 190, ry: 110 }, { x: 3480, y: 2620, rx: 230, ry: 130 },
  { x: 3180, y: 2750, rx: 160, ry: 95 },
];

function islandD(x, y) {
  const dx = (x - 2200) / 2050, dy = (y - 1600) / 1450;
  const ang = Math.atan2(dy, dx);
  const edge = 1 + 0.055 * Math.sin(ang * 5 + 1.3) + 0.04 * Math.sin(ang * 9 + 4.1)
    + 0.03 * Math.sin(ang * 3 + 0.5);
  return (dx * dx + dy * dy) / (edge * edge);
}
function riverX(y) { return 1965 + Math.sin(y * 0.0042) * 95 + Math.sin(y * 0.011) * 28; }
function isWater(x, y) {
  if (dist(x, y, ISLET.x, ISLET.y) < ISLET.r) return false;
  if (islandD(x, y) > 1) return true;
  const lx = (x - LAKE.x) / LAKE.rx, ly = (y - LAKE.y) / LAKE.ry;
  if (lx * lx + ly * ly < 1) return true;
  if (y < 1560 && y > 120 && Math.abs(x - riverX(y)) < 58) return true;
  for (const p of MARSH_PONDS) {
    const px = (x - p.x) / p.rx, py = (y - p.y) / p.ry;
    if (px * px + py * py < 1) return true;
  }
  return false;
}
function onBridgeOrDock(x, y) {
  if (x > DOCK.x1 && x < DOCK.x2 && y > DOCK.y1 && y < DOCK.y2) return true;
  for (const b of BRIDGES) if (x > b.x1 && x < b.x2 && y > b.y1 && y < b.y2) return true;
  return false;
}
function biomeAt(x, y) {
  if (isWater(x, y)) return 'water';
  if (dist(x, y, ISLET.x, ISLET.y) < ISLET.r) return 'islet';
  const dPeak = dist(x, y, PEAK.x, PEAK.y);
  if (dPeak < 500) return 'snow';
  if (dist(x, y, VILLAGE.x, VILLAGE.y) < 450) return 'village';
  const lx = (x - LAKE.x) / (LAKE.rx * 1.16), ly = (y - LAKE.y) / (LAKE.ry * 1.16);
  if (lx * lx + ly * ly < 1) return 'beach';
  if (islandD(x, y) > 0.8) return 'beach';
  if (x > 2830 && y > 2120) return 'marsh';
  if (dist(x, y, 1150, 760) < 640) return 'autumn';
  if (dPeak < 950 || (x > 2780 && y < 1400)) return 'highland';
  if (y < 1280 && x > 1380 && x < 2780) return 'pine';
  if (y > 2320 && x > 1450 && x < 2830) return 'southwood';
  return 'meadow';
}
const BIOME_COLORS = {
  water: ['#1d5f7a', '#256d8a', '#18526c'], beach: ['#e8d29a', '#dfc68a', '#f0dcab'],
  islet: ['#7fae56', '#8fbc62', '#719f4c'], village: ['#8ab45e', '#7da654', '#97bf6a'],
  meadow: ['#79b356', '#86bd60', '#6da84e'], pine: ['#4e7d46', '#578a4e', '#45703e'],
  autumn: ['#a8a04e', '#b5a855', '#9c9445'], highland: ['#8d9077', '#9a9d84', '#7f8268'],
  snow: ['#eef2f5', '#e2eaf0', '#f7fafc'], marsh: ['#6d8a52', '#77945a', '#617c49'],
  southwood: ['#5d8f4c', '#679a54', '#528244'],
};

// Paths the village folk actually walk (drawn into the terrain).
const PATHS = [
  [[1000, 1980], [1250, 1980]],                                   // to the dock
  [[1000, 1980], [1150, 1650], [1400, 1350], [1700, 1120], [1965, 1040], [2300, 1080], [2620, 1180], [2950, 1050]], // village→highlands
  [[1000, 1980], [1080, 1500], [1150, 1100], [1150, 760]],        // village→autumn grove
  [[2300, 1080], [2650, 1350], [2620, 1750], [2620, 2050]],       // meadow loop
  [[2620, 2050], [2400, 2400], [2100, 2620]],                     // meadow→southwood
  [[2620, 2050], [2950, 2280], [3250, 2450]],                     // meadow→marsh
  [[2950, 1050], [3200, 830], [3380, 640]],                       // highlands→peak
  [[1000, 1980], [820, 2220], [880, 2250]],                       // village→harbour shrine
];

// Pre-render the whole island once at half scale; the camera blits a window.
const terrain = document.createElement('canvas');
terrain.width = WORLD_W / 2; terrain.height = WORLD_H / 2;
(function paintTerrain() {
  const g = terrain.getContext('2d');
  g.scale(0.5, 0.5);
  const STEP = 10;
  for (let y = 0; y < WORLD_H; y += STEP) {
    for (let x = 0; x < WORLD_W; x += STEP) {
      const b = biomeAt(x + 5, y + 5);
      const cols = BIOME_COLORS[b];
      let c = cols[(hash2(x / STEP, y / STEP) * cols.length) | 0];
      // Shallow water near shore, wet sand at the waterline.
      if (b === 'water') {
        if (!isWater(x - 26, y) || !isWater(x + 26, y) || !isWater(x, y - 26) || !isWater(x, y + 26)) c = '#3d8aa8';
        else if (hash2(x, y) > 0.93) c = '#2a7699';
      } else if (isWater(x - 18, y) || isWater(x + 18, y) || isWater(x, y - 18) || isWater(x, y + 18)) {
        c = '#e2cd94';
      }
      // Highland / snow shading by height so the peak reads as a mountain.
      if (b === 'highland' || b === 'snow') {
        const h = clamp(1 - dist(x, y, PEAK.x, PEAK.y) / 1050, 0, 1);
        if (hash2(x / 3, y / 3) < h * 0.5) c = b === 'snow' ? '#ffffff' : '#a8ab90';
      }
      g.fillStyle = c;
      g.fillRect(x, y, STEP + 1, STEP + 1);
    }
  }
  // Speckle detail: grass tufts, meadow flowers, marsh reeds, snow sparkle.
  const r = mulberry(777);
  for (let i = 0; i < 30000; i++) {
    const x = r() * WORLD_W, y = r() * WORLD_H;
    const b = biomeAt(x, y);
    if (b === 'water') continue;
    if ((b === 'meadow' || b === 'village' || b === 'islet') && r() < 0.34) {
      // Flower patches: a soft cluster, not single pixels.
      const fc = ['#f6d860', '#f2f0f8', '#ef9db8', '#c9a6e8', '#f28a6a'][(r() * 5) | 0];
      g.fillStyle = fc;
      for (let k = 0; k < 5; k++) g.fillRect(x + (r() - 0.5) * 26, y + (r() - 0.5) * 16, 4.4, 4.4);
      g.fillStyle = 'rgba(255,255,255,.75)';
      g.fillRect(x, y, 2.4, 2.4);
    } else if (b === 'beach') {
      // Sand ripples + pebbles + the odd shell.
      if (r() < 0.55) {
        g.strokeStyle = 'rgba(180,150,95,.5)'; g.lineWidth = 2;
        g.beginPath(); g.moveTo(x - 13, y);
        g.quadraticCurveTo(x, y - 4.5, x + 13, y); g.stroke();
      } else {
        g.fillStyle = ['#c9bda6', '#b3a58c', '#f2e4d8', '#e8c8c0'][(r() * 4) | 0];
        g.beginPath(); g.ellipse(x, y, 3.6 + r() * 3, 2.6 + r() * 2, r() * 3, 0, TAU); g.fill();
      }
    } else if (b === 'highland' || b === 'pine' || b === 'autumn' || b === 'southwood') {
      // Grass blades / fallen leaves / scree, by biome.
      if (b === 'autumn' && r() < 0.6) {
        g.fillStyle = ['rgba(201,106,46,.55)', 'rgba(217,138,58,.5)', 'rgba(184,84,62,.45)'][(r() * 3) | 0];
        g.beginPath(); g.ellipse(x, y, 7 + r() * 7, 3.6 + r() * 3, r() * 3, 0, TAU); g.fill();
      } else if (b === 'highland' && r() < 0.5) {
        g.fillStyle = r() < 0.5 ? 'rgba(110,114,100,.6)' : 'rgba(190,192,170,.55)';
        g.beginPath(); g.ellipse(x, y, 4 + r() * 5, 3 + r() * 3, r() * 3, 0, TAU); g.fill();
      } else {
        g.strokeStyle = 'rgba(30,80,35,.4)'; g.lineWidth = 1.8;
        for (let k = -1; k <= 1; k++) {
          g.beginPath(); g.moveTo(x + k * 3.4, y);
          g.quadraticCurveTo(x + k * 4.4, y - 6, x + k * 5.4 + (r() - 0.5) * 4, y - 10 - r() * 5);
          g.stroke();
        }
      }
    } else if (b === 'marsh') {
      g.strokeStyle = 'rgba(70,100,50,.7)'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 6, y - 12 - r() * 10); g.stroke();
    } else if (b === 'snow') {
      g.fillStyle = 'rgba(255,255,255,.9)'; g.fillRect(x, y, 3, 3);
    } else {
      g.fillStyle = r() < 0.5 ? 'rgba(0,60,0,.13)' : 'rgba(255,255,220,.10)';
      g.fillRect(x, y, 5, 3);
    }
  }
  // Dirt paths with soft edges.
  for (const pass of [[46, 'rgba(160,128,82,.55)'], [34, '#b08d5a'], [24, '#bb9a68']]) {
    g.strokeStyle = pass[1]; g.lineWidth = pass[0];
    g.lineJoin = 'round'; g.lineCap = 'round';
    for (const path of PATHS) {
      g.beginPath();
      path.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y));
      g.stroke();
    }
  }
  // Village plaza.
  g.fillStyle = '#c2a878';
  g.beginPath(); g.ellipse(VILLAGE.x, VILLAGE.y, 190, 140, 0, 0, TAU); g.fill();
  g.fillStyle = '#b89c6c';
  g.beginPath(); g.ellipse(VILLAGE.x, VILLAGE.y, 150, 108, 0, 0, TAU); g.fill();
  for (let i = 0; i < 260; i++) {
    const a = r() * TAU, d = Math.sqrt(r());
    g.fillStyle = r() < 0.5 ? 'rgba(90,70,40,.25)' : 'rgba(255,240,200,.25)';
    g.fillRect(VILLAGE.x + Math.cos(a) * d * 180, VILLAGE.y + Math.sin(a) * d * 132, 6, 4);
  }
})();

// ---------------------------------------------------------------- world data
const SHRINE_DEFS = [
  ['Islet of First Light', 1780, 1835], ['Harbour Shrine', 880, 2265],
  ['Meadow Shrine', 2620, 2065], ['Autumn Shrine', 1150, 745],
  ['Pinewood Shrine', 1680, 860], ['Riverbend Shrine', 2320, 600],
  ['Highland Shrine', 2950, 1035], ['Snowpeak Shrine', 3380, 625],
  ['Eastshore Shrine', 3620, 1660], ['Marsh Shrine', 3250, 2435],
  ['Southwood Shrine', 2100, 2605], ['Duskfall Shrine', 580, 1430],
];
const shrines = SHRINE_DEFS.map(([name, x, y], i) => ({ name, x, y, lit: false, tier: i }));

const houses = [
  [860, 1840, '#b8543e'], [1010, 1800, '#3e6e8e'], [1140, 1870, '#7a4a8e'],
  [830, 1990, '#c98a3a'], [880, 2140, '#4a7a52'], [1060, 2150, '#a83e56'],
  [1180, 2060, '#386e62'], [960, 1700, '#8e5a3a'], [720, 1900, '#5a6ea8'],
].map(([x, y, roof], i) => ({ x, y, roof, w: 118 + (i % 3) * 16, h: 92, seed: i * 7.3 }));
const stalls = [{ x: 930, y: 1930, c: '#c94f4f' }, { x: 1085, y: 2025, c: '#4f7ac9' }, { x: 990, y: 2085, c: '#57a05a' }];
const lanternPosts = [];
for (let i = 0; i < 10; i++) {
  const a = i / 10 * TAU;
  lanternPosts.push({ x: VILLAGE.x + Math.cos(a) * 215, y: VILLAGE.y + Math.sin(a) * 165 });
}
lanternPosts.push({ x: 1180, y: 1935 }, { x: 1360, y: 1935 }, { x: 1425, y: 2030 });
// Lamp posts along the walked paths, so roads glow after dark.
for (const [x, y] of [[1150, 1660], [1400, 1360], [1700, 1130], [2300, 1090], [2620, 1190],
  [1085, 1510], [1150, 1110], [2620, 1760], [2620, 2060], [2950, 1060], [2400, 2410],
  [2950, 2290], [820, 2230], [3200, 840]]) lanternPosts.push({ x, y });

// Village dressing: fences, crates, barrels, signposts naming the zones.
const fences = [
  { x1: 760, y1: 2060, x2: 1010, y2: 2060 }, { x1: 760, y1: 2060, x2: 760, y2: 2210 },
  { x1: 1060, y1: 2210, x2: 1300, y2: 2210 }, { x1: 1300, y1: 2060, x2: 1300, y2: 2210 },
  { x1: 700, y1: 1760, x2: 700, y2: 1960 }, { x1: 2520, y1: 1960, x2: 2760, y2: 1960 },
  { x1: 2520, y1: 1960, x2: 2520, y2: 2140 },
];
const crates = [
  { x: 1160, y: 1922, barrel: false }, { x: 1196, y: 1932, barrel: true },
  { x: 1330, y: 1938, barrel: true }, { x: 1372, y: 1944, barrel: false },
  { x: 896, y: 1888, barrel: false }, { x: 1052, y: 2096, barrel: true },
  { x: 1124, y: 2090, barrel: false }, { x: 826, y: 2036, barrel: true },
  { x: 1248, y: 2044, barrel: false },
];
const signposts = [
  [1312, 1874, 'Lantern Lake'], [1092, 1506, 'Autumn Grove'], [2648, 1992, 'The Meadow'],
  [2972, 972, 'Snowpeak'], [3268, 2332, 'Reed Marsh'], [852, 2196, 'Harbour'],
  [2128, 2532, 'Southwood'], [1708, 796, 'Pinewood'], [620, 1352, 'Duskfall Cape'],
].map(([x, y, label]) => ({ x, y, label }));

// Six hidden treasure chests, one tucked into each far corner of the isle.
const CHEST_DEFS = [
  [742, 1730, 'behind the harbour houses', { ember: 6, potion: 1 }],
  [958, 588, 'in the autumn grove', { arrow: 14, ember: 4 }],
  [1836, 712, 'by the pinewood river', { ember: 8, herb: 4 }],
  [3136, 902, 'among the highland ruins', { ember: 10, potion: 2 }],
  [3586, 2368, 'at the marsh pond edge', { ember: 8, arrow: 10, potion: 1 }],
  [2286, 2792, 'deep in the southwood', { ember: 12, potion: 2, arrow: 8 }],
];
const chests = CHEST_DEFS.map(([x, y, where, loot], i) => ({ x, y, where, loot, opened: false, seed: i * 3.7 }));

// Reeds at the waterline and lily pads on still water.
const reeds = [], lilypads = [];
(function scatterWaterPlants() {
  const r = mulberry(31337);
  for (let i = 0; i < 9000 && reeds.length < 340; i++) {
    const x = 160 + r() * (WORLD_W - 320), y = 160 + r() * (WORLD_H - 320);
    if (isWater(x, y)) continue;
    const nearWater = isWater(x + 34, y) || isWater(x - 34, y) || isWater(x, y + 34) || isWater(x, y - 34);
    if (!nearWater && biomeAt(x, y) !== 'marsh') continue;
    if (dist(x, y, VILLAGE.x, VILLAGE.y) < 300 && r() < 0.7) continue;
    reeds.push({ x, y, seed: r() * 100, cattail: r() < 0.4 });
  }
  for (let i = 0; i < 5000 && lilypads.length < 130; i++) {
    const inLake = r() < 0.55;
    const c = inLake ? LAKE : MARSH_PONDS[(r() * MARSH_PONDS.length) | 0];
    const a = r() * TAU, d = Math.sqrt(r()) * 0.86;
    const x = c.x + Math.cos(a) * c.rx * d, y = c.y + Math.sin(a) * c.ry * d;
    if (!isWater(x, y) || dist(x, y, ISLET.x, ISLET.y) < ISLET.r + 46) continue;
    lilypads.push({ x, y, r: 11 + r() * 13, seed: r() * 100, flower: r() < 0.3 });
  }
})();

const trees = [], rocks = [], herbs = [], bushes = [], pillars = [];
(function scatter() {
  const r = mulberry(4242);
  const nearPath = (x, y) => PATHS.some(p => p.some(([px, py]) => dist(x, y, px, py) < 95));
  const clearOf = (x, y) =>
    !isWater(x, y) && !nearPath(x, y) &&
    shrines.every(s => dist(x, y, s.x, s.y) > 195) &&
    houses.every(h => dist(x, y, h.x, h.y) > 120) &&
    dist(x, y, VILLAGE.x, VILLAGE.y) > 250;
  for (let i = 0; i < 5200 && trees.length < 820; i++) {
    const x = 150 + r() * (WORLD_W - 300), y = 150 + r() * (WORLD_H - 300);
    if (!clearOf(x, y)) continue;
    const b = biomeAt(x, y);
    const density = { pine: 0.8, autumn: 0.58, southwood: 0.68, meadow: 0.26, village: 0.2, marsh: 0.36, highland: 0.2, beach: 0.14, snow: 0.1, islet: 0.34 }[b] ?? 0.26;
    if (r() > density) continue;
    if (trees.some(t => dist(x, y, t.x, t.y) < 60)) continue;
    const kind = b === 'pine' || b === 'snow' ? 'pine' : b === 'autumn' ? 'autumn'
      : b === 'beach' && y > 1450 ? 'palm' : b === 'marsh' ? 'willow' : 'oak';
    trees.push({ x, y, kind, s: 0.8 + r() * 0.55, hp: 3, seed: r() * 100, sway: r() * TAU });
  }
  for (let i = 0; i < 1600 && rocks.length < 230; i++) {
    const x = 150 + r() * (WORLD_W - 300), y = 150 + r() * (WORLD_H - 300);
    if (!clearOf(x, y)) continue;
    const b = biomeAt(x, y);
    const density = { highland: 0.9, snow: 0.8, beach: 0.35, marsh: 0.3, pine: 0.25 }[b] ?? 0.12;
    if (r() > density) continue;
    if (rocks.some(t => dist(x, y, t.x, t.y) < 52)) continue;
    rocks.push({ x, y, s: 0.7 + r() * 0.9, hp: 3, seed: r() * 100 });
  }
  for (let i = 0; i < 900 && herbs.length < 150; i++) {
    const x = 200 + r() * (WORLD_W - 400), y = 200 + r() * (WORLD_H - 400);
    if (isWater(x, y)) continue;
    const b = biomeAt(x, y);
    if (!['meadow', 'autumn', 'marsh', 'southwood', 'village'].includes(b)) continue;
    herbs.push({ x, y, taken: false, regrow: 0, seed: r() * 100 });
  }
  for (let i = 0; i < 500 && bushes.length < 70; i++) {
    const x = 200 + r() * (WORLD_W - 400), y = 200 + r() * (WORLD_H - 400);
    if (!clearOf(x, y)) continue;
    bushes.push({ x, y, berries: 3, regrow: 0, seed: r() * 100 });
  }
  // Broken pillars ring the later shrines — old Lanternfall ruins.
  for (const s of shrines) {
    if (s.tier < 3) continue;
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * TAU + s.tier;
      const x = s.x + Math.cos(a) * 105, y = s.y + Math.sin(a) * 88;
      if (!isWater(x, y)) pillars.push({ x, y, h: 34 + hash2(x, y) * 46, seed: hash2(y, x) * 9 });
    }
  }
})();

const NPC_DEFS = [
  ['Mira', 'herbalist', '#7a4a9e', 950, 1900], ['Bram', 'fisher', '#38618e', 1150, 1980],
  ['Odette', 'baker', '#c96a3a', 900, 2060], ['Fen', 'ferryman', '#3a7a62', 1210, 1905],
  ['Sella', 'cartographer', '#a83e56', 1040, 1870], ['Old Tam', 'lampkeeper', '#5a6e3a', 990, 2030],
];
const NPC_LINES = {
  Mira: ['Moonpetal herbs grow where the grass smells sweet. Bring me five and I will brew you something kind.',
    'The shrines went dark the night the lanterns fell. Twelve lights, keeper. Twelve.'],
  Bram: ['Thorn sprites nest east of the lake and steal my nets. Clear six and the embers are yours.',
    'Mind the marsh spitters — they spit farther than they look.'],
  Odette: ['Berry buns! Well — berries first, buns later. The bushes by the path are heavy this year.',
    'A lit shrine means a safe road home. We all sleep better for each one.'],
  Fen: ['Your boat rides the lake fine. E to board, E to step ashore where the bank is gentle.',
    'River runs north past the pinewood bridge, if your arms are up to it.'],
  Sella: ['Press N for my map. Gold dots are lit shrines, grey are still dreaming.',
    'The peak shrine is the cold one. Craft a torch before you climb, trust me.'],
  'Old Tam': ['I kept these lamps forty years. Relight the twelve and Lanternfall is itself again.',
    'Campfires mend more than bones. Craft one, rest, and the dark keeps its distance.'],
};
const npcs = NPC_DEFS.map(([name, role, color, x, y]) => ({
  name, role, color, x, y, hx: x, hy: y, tx: x, ty: y, wait: rng() * 4,
  dir: 1, walkPh: rng() * TAU, line: 0,
}));

const ENEMY_TYPES = {
  sprite: { hp: 3, speed: 148, dmg: 1, r: 20, name: 'Thorn Sprite' },
  spitter: { hp: 4, speed: 96, dmg: 1, r: 22, name: 'Marsh Spitter' },
  brute: { hp: 14, speed: 62, dmg: 2, r: 34, name: 'Stone Brute' },
};
let enemies = [];
function spawnEnemy(type, x, y, tier = 0) {
  const base = ENEMY_TYPES[type];
  enemies.push({
    type, x, y, hx: x, hy: y, hp: base.hp + Math.floor(tier / 3), maxHp: base.hp + Math.floor(tier / 3),
    vx: 0, vy: 0, state: 'idle', atkCd: 0, shootCd: 1 + rng() * 2, hurtT: 0,
    wanderT: rng() * 3, tx: x, ty: y, ph: rng() * TAU, tier, chargeT: 0, windup: 0,
  });
}
function seedEnemies() {
  enemies = [];
  const r = mulberry(9911);
  shrines.forEach((s, i) => {
    if (i === 0) return; // the first shrine is a gentle welcome
    const guards = i < 3 ? 2 : i < 7 ? 3 : 4;
    for (let k = 0; k < guards; k++) {
      const a = r() * TAU, d = 130 + r() * 110;
      const x = s.x + Math.cos(a) * d, y = s.y + Math.sin(a) * d;
      if (isWater(x, y)) continue;
      const type = i >= 6 && k === 0 ? 'brute' : (s.name.includes('Marsh') || k === 2) && i >= 4 ? 'spitter' : 'sprite';
      spawnEnemy(type, x, y, i);
    }
  });
  const roamZones = [[1750, 900, 'sprite'], [2100, 760, 'sprite'], [3200, 2350, 'spitter'],
    [3050, 1200, 'brute'], [2300, 2500, 'sprite'], [1300, 900, 'sprite'], [2700, 1600, 'sprite']];
  for (const [zx, zy, type] of roamZones) {
    for (let k = 0; k < 3; k++) {
      const x = zx + (r() - 0.5) * 420, y = zy + (r() - 0.5) * 320;
      if (!isWater(x, y)) spawnEnemy(type, x, y, 3);
    }
  }
}
seedEnemies();

const wildlife = [];
for (let i = 0; i < 26; i++) {
  const x = 400 + rng() * 3600, y = 400 + rng() * 2400;
  if (isWater(x, y)) continue;
  wildlife.push({ kind: i % 3 === 0 ? 'deer' : 'rabbit', x, y, tx: x, ty: y, wait: rng() * 3, dir: 1, ph: rng() * TAU });
}
const birds = [];
for (let i = 0; i < 14; i++) birds.push({ x: rng() * WORLD_W, y: rng() * WORLD_H, vx: 30 + rng() * 40, ph: rng() * TAU });

// ---------------------------------------------------------------- game state
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
const SAVE_KEY = 'lanternfall-isle-save-v1';

const G = {
  mode: 'title',            // title | play | pause | win | dead
  time: 0, playTime: 0,
  dayT: 0.16,               // 0 dawn, .25 noon, .5 dusk, .75 midnight
  weather: 'clear', weatherT: 50, rainAmt: 0,
  cam: { x: 1250, y: 1980 },
  banner: null, toasts: [], dialogue: null,
  panel: null,              // craft | quests | map | blessing
  blessingChoices: null, blessings: {}, fishing: null,
  prompt: '',
  shake: 0, winT: -1, deadT: 0,
  quests: { herbs: 0, sprites: 0, spriteKills: 0 },  // 0 none, 1 active, 2 done
  stats: { felled: 0, gathered: 0, crafted: 0, deaths: 0, chests: 0, fish: 0 },
  respawn: { x: VILLAGE.x, y: VILLAGE.y + 60 },
  started: false,
};
const player = {
  x: 1240, y: 1980, vx: 0, vy: 0, dir: 1, face: 0, walkPh: 0, moving: false,
  hp: 10, maxHp: 10, stamina: 100, iframe: 0,
  inBoat: false, swingT: 0, swingCd: 0, bowCd: 0, hurtT: 0,
  inv: { wood: 0, stone: 0, herb: 0, berry: 2, ember: 1, arrow: 8, potion: 1, fish: 0 },
  torch: false, torchOn: false,
};
const boat = { x: 1470, y: 1980, vx: 0, vy: 0, angle: 0 };
let particles = [], floaters = [], drops = [], arrows = [], globs = [], campfires = [];
campfires.push({ x: 1010, y: 2075, village: true });

const litCount = () => shrines.filter(s => s.lit).length;
const nearestUnlit = () => shrines.filter(s => !s.lit)
  .sort((a, b) => dist(player.x, player.y, a.x, a.y) - dist(player.x, player.y, b.x, b.y))[0] || null;

function toast(text, color = '#ffe9b0') {
  G.toasts.push({ text, color, t: 3.4 });
  if (G.toasts.length > 4) G.toasts.shift();
}
function banner(title, sub = '') { G.banner = { title, sub, t: 3.3 }; }
function floater(x, y, text, color = '#fff') { floaters.push({ x, y, text, color, t: 1.1 }); }
function burst(x, y, n, colors, speed = 160, life = 0.8, size = 4, grav = 0) {
  for (let i = 0; i < n; i++) {
    const a = rng() * TAU, sp = speed * (0.3 + rng() * 0.9);
    particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30,
      t: life * (0.5 + rng() * 0.8), maxT: life, size: size * (0.6 + rng()),
      color: colors[(rng() * colors.length) | 0], grav,
    });
  }
}

// ---------------------------------------------------------------- save / load
function saveGame() {
  if (SHOT) return;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      v: 1, lit: shrines.map(s => s.lit), inv: player.inv, hp: player.hp,
      x: player.x, y: player.y, boat: { x: boat.x, y: boat.y },
      torch: player.torch, quests: G.quests, stats: G.stats,
      blessings: G.blessings, maxHp: player.maxHp,
      chestsOpened: chests.map(c => c.opened),
      dayT: G.dayT, playTime: G.playTime, respawn: G.respawn,
    }));
  } catch { /* private mode etc. — play on without saving */ }
}
function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    return s && s.v === 1 ? s : null;
  } catch { return null; }
}
function applySave(s) {
  shrines.forEach((sh, i) => sh.lit = !!s.lit[i]);
  Object.assign(player.inv, s.inv);
  player.hp = clamp(s.hp, 2, player.maxHp);
  player.x = s.x; player.y = s.y;
  boat.x = s.boat.x; boat.y = s.boat.y;
  player.torch = !!s.torch; player.torchOn = player.torch;
  G.quests = s.quests; G.stats = Object.assign({ chests: 0, fish: 0 }, s.stats); G.dayT = s.dayT;
  G.blessings = s.blessings || {};
  player.maxHp = s.maxHp || 10;
  player.hp = clamp(player.hp, 2, player.maxHp);
  if (s.chestsOpened) chests.forEach((c, i) => c.opened = !!s.chestsOpened[i]);
  G.playTime = s.playTime; G.respawn = s.respawn;
  enemies = enemies.filter(e => !shrines.some(sh => sh.lit && dist(e.x, e.y, sh.x, sh.y) < 320));
}
function resetGame() {
  shrines.forEach(s => s.lit = false);
  Object.assign(player, {
    x: 1240, y: 1980, vx: 0, vy: 0, hp: 10, stamina: 100, inBoat: false, torch: false, torchOn: false,
  });
  player.inv = { wood: 0, stone: 0, herb: 0, berry: 2, ember: 1, arrow: 8, potion: 1, fish: 0 };
  player.maxHp = 10;
  G.blessings = {}; G.blessingChoices = null; G.fishing = null; G.panel = null;
  chests.forEach(c => c.opened = false);
  boat.x = 1470; boat.y = 1980; boat.vx = boat.vy = 0;
  G.quests = { herbs: 0, sprites: 0, spriteKills: 0 };
  G.stats = { felled: 0, gathered: 0, crafted: 0, deaths: 0, chests: 0, fish: 0 };
  G.dayT = 0.16; G.playTime = 0; G.winT = -1;
  G.respawn = { x: VILLAGE.x, y: VILLAGE.y + 60 };
  campfires = [{ x: 1010, y: 2075, village: true }];
  drops = []; arrows = []; globs = []; particles = []; floaters = [];
  seedEnemies();
  trees.forEach(t => t.hp = 3); rocks.forEach(r => r.hp = 3);
  herbs.forEach(h => h.taken = false); bushes.forEach(b => b.berries = 3);
  try { localStorage.removeItem(SAVE_KEY); } catch { }
}

// ---------------------------------------------------------------- input
const keys = new Set();
const mouse = { x: VW / 2, y: VH / 2, down: false };
let pressed = new Set();
addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'tab'].includes(k)) e.preventDefault();
  if (!keys.has(k)) pressed.add(k);
  keys.add(k);
  initAudio();
});
addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
cv.addEventListener('mousemove', e => {
  const r = cv.getBoundingClientRect();
  mouse.x = (e.clientX - r.left) / r.width * VW;
  mouse.y = (e.clientY - r.top) / r.height * VH;
});
cv.addEventListener('mousedown', e => {
  initAudio();
  mouse.down = true;
  pressed.add('mouse' + e.button);
});
addEventListener('mouseup', () => mouse.down = false);
cv.addEventListener('contextmenu', e => e.preventDefault());
const key = (...ks) => ks.some(k => keys.has(k));
const hit = (...ks) => ks.some(k => pressed.has(k));

// ---------------------------------------------------------------- collision
function blocked(x, y, r = 16) {
  if (x < 60 || y < 60 || x > WORLD_W - 60 || y > WORLD_H - 60) return true;
  if (isWater(x, y) && !onBridgeOrDock(x, y)) return true;
  for (const t of trees) if (t.hp > 0 && dist(x, y, t.x, t.y + 6) < r + 13 * t.s) return true;
  for (const rk of rocks) if (rk.hp > 0 && dist(x, y, rk.x, rk.y) < r + 17 * rk.s) return true;
  for (const h of houses) if (Math.abs(x - h.x) < h.w / 2 + r - 6 && Math.abs(y - (h.y + 14)) < h.h / 2 + r - 10) return true;
  for (const s of shrines) if (dist(x, y, s.x, s.y + 16) < r + 26) return true;
  for (const p of pillars) if (dist(x, y, p.x, p.y) < r + 12) return true;
  return false;
}
function moveEntity(e, dx, dy, r = 16) {
  if (!blocked(e.x + dx, e.y, r)) e.x += dx;
  if (!blocked(e.x, e.y + dy, r)) e.y += dy;
}

// ---------------------------------------------------------------- objectives
function objective() {
  const n = litCount();
  if (n === 12) return { text: 'All twelve shrines burn bright!', target: null };
  if (n === 0 && !player.inBoat && dist(player.x, player.y, boat.x, boat.y) < 260)
    return { text: 'Sail to the Islet of First Light', target: shrines[0] };
  if (G.quests.herbs === 1 && player.inv.herb >= 5)
    return { text: 'Return 5 moonpetal herbs to Mira', target: npcs[0] };
  if (G.quests.sprites === 1 && G.quests.spriteKills >= 6)
    return { text: 'Tell Bram the sprites are cleared', target: npcs[1] };
  const s = nearestUnlit();
  return { text: `Relight the ${s.name}  (${n}/12)`, target: s };
}

// ---------------------------------------------------------------- blessings
// Each relit shrine offers a pick-1-of-3 blessing; they stack all game.
const BLESSINGS = [
  { id: 'heart', glyph: '♥', name: 'Heart of the Hearth', desc: '+1 max heart, and heal 4 now',
    apply: () => { player.maxHp += 2; player.hp = Math.min(player.maxHp, player.hp + 4); } },
  { id: 'wind', glyph: '≋', name: 'Second Wind', desc: 'Stamina returns much faster',
    apply: () => { player.stamina = 100; } },
  { id: 'bow', glyph: '➶', name: 'Fletched Starlight', desc: 'Arrows strike +1 harder',
    apply: () => { player.inv.arrow += 6; } },
  { id: 'sails', glyph: '⛵', name: 'Swift Sails', desc: 'Your boat rides faster winds',
    apply: () => { } },
  { id: 'magnet', glyph: '✦', name: 'Ember Magnet', desc: 'Dropped loot drifts to you',
    apply: () => { } },
  { id: 'blade', glyph: '⚔', name: 'Lantern Blade', desc: 'Sword swings strike +1 harder',
    apply: () => { } },
  { id: 'boots', glyph: '»', name: 'Wayfarer Boots', desc: 'Walk and sprint faster',
    apply: () => { } },
  { id: 'lamp', glyph: '☀', name: 'Brighter Lamp', desc: 'Your light pool grows wider',
    apply: () => { player.torch = true; player.torchOn = true; } },
];
const blessCount = id => G.blessings[id] || 0;
let blessingCards = [];
function offerBlessings() {
  const pool = [...BLESSINGS];
  G.blessingChoices = [];
  for (let i = 0; i < 3; i++) G.blessingChoices.push(pool.splice((rng() * pool.length) | 0, 1)[0]);
  G.panel = 'blessing';
}
function chooseBlessing(i) {
  const b = G.blessingChoices && G.blessingChoices[i];
  if (!b) return;
  G.blessings[b.id] = blessCount(b.id) + 1;
  b.apply();
  G.blessingChoices = null;
  G.panel = null;
  banner('Blessing: ' + b.name, b.desc + (G.blessings[b.id] > 1 ? `  (×${G.blessings[b.id]})` : ''));
  burst(player.x, player.y - 50, 36, ['#ffd76a', '#fff3c4', '#a8e8ff'], 170, 1.2, 4.4, -70);
  sfx.quest();
  saveGame();
}
function openChest(c) {
  c.opened = true;
  G.stats.chests++;
  const parts = [];
  for (const [k, v] of Object.entries(c.loot)) { player.inv[k] += v; parts.push(`+${v} ${k}`); }
  burst(c.x, c.y - 30, 46, ['#ffd76a', '#ffb347', '#fff3c4', '#a8e8ff'], 220, 1.3, 5, -40);
  banner('Treasure chest opened!', `${parts.join('  ·  ')}   —   chests found ${G.stats.chests} / 6`);
  sfx.quest();
  saveGame();
}
// Fishing: V casts near water, V again the moment the bobber dives.
function fishingSpot() {
  if (player.inBoat) return null;
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * TAU;
    for (const r of [64, 96, 128]) {
      const x = player.x + Math.cos(a) * r, y = player.y + Math.sin(a) * r;
      if (isWater(x, y) && !onBridgeOrDock(x, y)) return { x, y };
    }
  }
  return null;
}
function toggleFishing() {
  if (G.fishing) {
    const f = G.fishing;
    G.fishing = null;
    if (f.phase === 'bite') {
      player.inv.fish++; G.stats.fish++;
      floater(player.x, player.y - 62, '+1 lantern trout  (H to eat)', '#a8e8ff');
      burst(f.x, f.y, 22, ['#cfeeff', '#8fd0e8', '#ffffff'], 150, 0.8, 4.4, 190);
      sfx.pickup();
    } else {
      toast('Reeled in too soon — the fish are still circling');
      sfx.splash();
    }
    return;
  }
  const spot = fishingSpot();
  if (!spot) { toast('Stand by the water to fish (V casts a line)'); return; }
  G.fishing = { phase: 'wait', t: 0, biteAt: 1.6 + rng() * 2.8, x: spot.x, y: spot.y };
  player.face = Math.atan2(spot.y - player.y, spot.x - player.x);
  player.dir = Math.cos(player.face) >= 0 ? 1 : -1;
  sfx.splash();
}

// ---------------------------------------------------------------- interactions
function tryInteract() {
  // Relight a shrine.
  for (const s of shrines) {
    if (!s.lit && dist(player.x, player.y, s.x, s.y) < 105) { relight(s); return; }
  }
  // Open a treasure chest.
  for (const c of chests) {
    if (!c.opened && dist(player.x, player.y, c.x, c.y) < 82) { openChest(c); return; }
  }
  // Talk to a villager.
  for (const n of npcs) {
    if (dist(player.x, player.y, n.x, n.y) < 78) { talkTo(n); return; }
  }
  // Rest at a campfire.
  for (const c of campfires) {
    if (dist(player.x, player.y, c.x, c.y) < 80) {
      player.hp = player.maxHp; player.stamina = 100;
      G.respawn = { x: c.x + 40, y: c.y + 30 };
      if (G.dayT > 0.55 && G.dayT < 0.98) G.dayT = 0.02;
      banner('Rested by the fire', 'Health restored — this camp is now your haven');
      sfx.craft(); saveGame();
      return;
    }
  }
  // Harvest a berry bush.
  for (const b of bushes) {
    if (b.berries > 0 && dist(player.x, player.y, b.x, b.y) < 70) {
      b.berries--; player.inv.berry++; G.stats.gathered++;
      floater(player.x, player.y - 46, '+1 berry', '#f2a7c3');
      sfx.pickup();
      return;
    }
  }
  // Board the boat.
  if (!player.inBoat && dist(player.x, player.y, boat.x, boat.y) < 150) {
    player.inBoat = true;
    player.x = boat.x; player.y = boat.y;
    sfx.splash();
    toast('Aboard! WASD to sail, E to step ashore');
    return;
  }
}
function disembark() {
  for (let ring = 46; ring < 150; ring += 22) {
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * TAU;
      const x = boat.x + Math.cos(a) * ring, y = boat.y + Math.sin(a) * ring;
      if (!isWater(x, y) && !blocked(x, y)) {
        player.inBoat = false; player.x = x; player.y = y;
        sfx.splash();
        return;
      }
    }
  }
  toast('Sail closer to a gentle shore to step off', '#ffb0a0');
}
function relight(s) {
  s.lit = true;
  const n = litCount();
  player.hp = Math.min(player.maxHp, player.hp + 4);
  player.inv.ember += 2;
  burst(s.x, s.y - 70, 90, ['#ffd76a', '#ffb347', '#fff3c4', '#ff8c42'], 240, 1.5, 5, -60);
  burst(s.x, s.y - 70, 40, ['#ffffff', '#ffe9b0'], 120, 2.2, 3, -90);
  banner(`Shrine ${n} of 12 relit`, s.name + ' burns again  ·  +2 embers');
  sfx.shrine();
  if (n < 12) {
    toast(`Shrine ${n} of 12 relit — choose a blessing`, '#ffe9b0');
    G.banner = null;
    offerBlessings();
  }
  G.shake = Math.max(G.shake, 3);
  enemies = enemies.filter(e => dist(e.x, e.y, s.x, s.y) > 300 || e.hp < e.maxHp);
  saveGame();
  if (n === 12) { G.winT = 2.6; }
}
function talkTo(n) {
  sfx.talk();
  let text = NPC_LINES[n.name][n.line % NPC_LINES[n.name].length];
  n.line++;
  if (n.name === 'Mira') {
    if (G.quests.herbs === 0) {
      G.quests.herbs = 1;
      text = 'Keeper! Moonpetal herbs — five of them, from the sweet grass. I will brew you a potion and fletch arrows in thanks.';
      toast('Quest accepted: Five Moonpetals', '#d8b0ff'); sfx.quest();
    } else if (G.quests.herbs === 1 && player.inv.herb >= 5) {
      player.inv.herb -= 5; player.inv.potion += 2; player.inv.arrow += 10;
      G.quests.herbs = 2;
      text = 'Oh, these are perfect. Two potions and ten arrows — and my thanks, keeper.';
      banner('Quest complete', 'Five Moonpetals  ·  +2 potions, +10 arrows'); sfx.quest(); saveGame();
    } else if (G.quests.herbs === 1) {
      text = `Moonpetals so far: ${player.inv.herb} of 5. They glow faintly in the meadows.`;
    }
  }
  if (n.name === 'Bram') {
    if (G.quests.sprites === 0) {
      G.quests.sprites = 1;
      text = 'Thorn sprites are shredding my nets east of the lake. Clear six of the pests and I will pay in embers.';
      toast('Quest accepted: Sprites in the Nets', '#a8d8ff'); sfx.quest();
    } else if (G.quests.sprites === 1 && G.quests.spriteKills >= 6) {
      player.inv.ember += 6; G.quests.sprites = 2;
      text = 'Six down! The nets are safe and the harbour owes you. Six embers, as promised.';
      banner('Quest complete', 'Sprites in the Nets  ·  +6 embers'); sfx.quest(); saveGame();
    } else if (G.quests.sprites === 1) {
      text = `Sprites cleared: ${G.quests.spriteKills} of 6. East shore, keeper. Watch the thorns.`;
    }
  }
  G.dialogue = { name: `${n.name} the ${n.role}`, text, t: 6 };
}

const RECIPES = [
  { key: '1', name: 'Arrows ×5', cost: { wood: 1, stone: 1 }, make: () => player.inv.arrow += 5 },
  { key: '2', name: 'Moonpetal Potion', cost: { herb: 2 }, make: () => player.inv.potion += 1 },
  { key: '3', name: 'Ember Torch', cost: { wood: 2, ember: 1 }, make: () => { player.torch = true; player.torchOn = true; } },
  { key: '4', name: 'Campfire', cost: { wood: 3, stone: 2 }, make: () => campfires.push({ x: player.x + player.dir * 56, y: player.y + 26 }) },
];
function craft(i) {
  const r = RECIPES[i];
  if (i === 2 && player.torch) { toast('You already carry an ember torch (T to toggle)'); return; }
  for (const [k, v] of Object.entries(r.cost)) {
    if (player.inv[k] < v) { toast(`Need ${v} ${k} for ${r.name}`, '#ffb0a0'); return; }
  }
  for (const [k, v] of Object.entries(r.cost)) player.inv[k] -= v;
  r.make(); G.stats.crafted++;
  floater(player.x, player.y - 52, r.name + ' crafted', '#ffe9b0');
  sfx.craft();
}

// ---------------------------------------------------------------- combat
function mouseWorld() {
  return { x: G.cam.x + mouse.x - VW / 2, y: G.cam.y + mouse.y - VH / 2 };
}
function swingSword() {
  if (player.swingCd > 0 || player.inBoat) return;
  player.swingCd = 0.38; player.swingT = 0.22;
  const mw = mouseWorld();
  player.face = Math.atan2(mw.y - player.y, mw.x - player.x);
  player.dir = Math.cos(player.face) >= 0 ? 1 : -1;
  sfx.swing();
  const reach = 104;
  for (const e of enemies) {
    const d = dist(player.x, player.y, e.x, e.y);
    if (d < reach + ENEMY_TYPES[e.type].r &&
        Math.abs(angDiff(Math.atan2(e.y - player.y, e.x - player.x), player.face)) < 1.15) {
      damageEnemy(e, 2 + blessCount('blade'), player.face);
    }
  }
  for (const t of trees) {
    if (t.hp > 0 && dist(player.x, player.y, t.x, t.y) < reach &&
        Math.abs(angDiff(Math.atan2(t.y - player.y, t.x - player.x), player.face)) < 1.0) {
      t.hp--; sfx.chop();
      burst(t.x, t.y - 40, 7, ['#8a5a34', '#5d8f4c', '#c98a3a'], 120, 0.6, 4, 220);
      player.inv.wood++; G.stats.gathered++;
      floater(t.x, t.y - 78, '+1 wood', '#e8c898');
      if (t.hp <= 0) burst(t.x, t.y - 30, 26, ['#5d8f4c', '#8a5a34', '#79b356'], 170, 1, 5, 200);
    }
  }
  for (const rk of rocks) {
    if (rk.hp > 0 && dist(player.x, player.y, rk.x, rk.y) < reach &&
        Math.abs(angDiff(Math.atan2(rk.y - player.y, rk.x - player.x), player.face)) < 1.0) {
      rk.hp--; sfx.mine();
      burst(rk.x, rk.y - 16, 7, ['#b8bcc4', '#8d929c'], 130, 0.55, 4, 260);
      player.inv.stone++; G.stats.gathered++;
      floater(rk.x, rk.y - 52, '+1 stone', '#d8dce4');
    }
  }
}
function shootBow() {
  if (player.bowCd > 0 || player.inBoat) return;
  if (player.inv.arrow <= 0) { toast('No arrows — craft more with C (1 wood + 1 stone)', '#ffb0a0'); player.bowCd = 0.4; return; }
  player.bowCd = 0.45; player.inv.arrow--;
  const mw = mouseWorld();
  const a = Math.atan2(mw.y - player.y, mw.x - player.x);
  player.face = a; player.dir = Math.cos(a) >= 0 ? 1 : -1;
  arrows.push({ x: player.x, y: player.y - 24, vx: Math.cos(a) * 780, vy: Math.sin(a) * 780, t: 1.1, dmg: 2 + blessCount('bow') });
  sfx.bow();
}
function damageEnemy(e, dmg, fromAngle) {
  e.hp -= dmg; e.hurtT = 0.18; e.state = 'chase';
  e.vx += Math.cos(fromAngle) * 260; e.vy += Math.sin(fromAngle) * 260;
  floater(e.x, e.y - 52, String(dmg), '#ffd76a');
  burst(e.x, e.y - 24, 8, ['#c94f6a', '#8e2f46', '#f2a7b8'], 150, 0.55, 4, 180);
  sfx.hit();
  if (e.hp <= 0) killEnemy(e);
}
function killEnemy(e) {
  e.dead = true;
  G.stats.felled++;
  if (e.type === 'sprite' && G.quests.sprites === 1) G.quests.spriteKills++;
  burst(e.x, e.y - 24, 30, ['#ffd76a', '#c94f6a', '#7a4a9e', '#ffffff'], 210, 0.9, 5, 120);
  floater(e.x, e.y - 66, ENEMY_TYPES[e.type].name + ' felled', '#ffe9b0');
  const roll = rng();
  if (roll < 0.4) drops.push({ kind: 'ember', x: e.x, y: e.y, t: 30 });
  else if (roll < 0.58) drops.push({ kind: 'heart', x: e.x, y: e.y, t: 30 });
  else if (roll < 0.78) drops.push({ kind: 'arrows', x: e.x, y: e.y, t: 30 });
  else if (roll < 0.9) drops.push({ kind: 'herb', x: e.x, y: e.y, t: 30 });
}
function hurtPlayer(dmg, fromX, fromY) {
  if (player.iframe > 0 || G.mode !== 'play') return;
  player.hp -= dmg; player.iframe = 0.9; player.hurtT = 0.3;
  G.shake = Math.max(G.shake, 6);
  const a = Math.atan2(player.y - fromY, player.x - fromX);
  if (!player.inBoat) moveEntity(player, Math.cos(a) * 46, Math.sin(a) * 46);
  burst(player.x, player.y - 30, 10, ['#e84a5a', '#ffb0b8'], 150, 0.5, 4, 160);
  sfx.hurt();
  if (player.hp <= 0) {
    G.mode = 'dead'; G.deadT = 2.4; G.stats.deaths++;
    player.inv.ember = Math.max(0, player.inv.ember - 2);
    sfx.death();
  }
}

// ---------------------------------------------------------------- update
function update(dt) {
  G.time += dt;
  if (SHOT) return; // staged frame: timers frozen, animations live
  if (G.banner) { G.banner.t -= dt; if (G.banner.t <= 0) G.banner = null; }
  G.toasts.forEach(t => t.t -= dt);
  G.toasts = G.toasts.filter(t => t.t > 0);
  if (G.dialogue) { G.dialogue.t -= dt; if (G.dialogue.t <= 0) G.dialogue = null; }
  particles.forEach(p => {
    p.t -= dt; p.x += p.vx * dt; p.y += p.vy * dt;
    p.vy += (p.grav || 0) * dt; p.vx *= (1 - 1.6 * dt);
  });
  particles = particles.filter(p => p.t > 0);
  floaters.forEach(f => { f.t -= dt; f.y -= 42 * dt; });
  floaters = floaters.filter(f => f.t > 0);

  if (G.mode === 'dead') {
    G.deadT -= dt;
    if (G.deadT <= 0) {
      player.hp = player.maxHp; player.inBoat = false;
      player.x = G.respawn.x; player.y = G.respawn.y;
      player.iframe = 2;
      G.mode = 'play';
      banner('The lanterns guide you home', 'You wake at your haven, two embers lighter');
    }
    updateCamera(dt);
    return;
  }
  if (G.mode !== 'play') { updateAmbientLife(dt); if (G.mode !== 'title') updateCamera(dt); return; }
  G.playTime += dt;
  if (G.winT > 0) {
    G.winT -= dt;
    if (G.winT <= 0) { G.mode = 'win'; sfx.win(); saveGame(); }
  }

  // Day / night and weather.
  G.dayT = (G.dayT + dt / 300) % 1;
  G.weatherT -= dt;
  if (G.weatherT <= 0) {
    G.weather = rng() < 0.3 ? 'rain' : 'clear';
    G.weatherT = 45 + rng() * 70;
    if (G.weather === 'rain') toast('Rain sweeps in over the island');
  }
  G.rainAmt = clamp(G.rainAmt + ((G.weather === 'rain' ? 1 : 0) - G.rainAmt) * dt * 0.5, 0, 1);
  setRain(G.rainAmt);
  ambient(dt, darkness() > 0.45);

  // Blessing choice pauses the world until the keeper picks.
  if (G.panel === 'blessing') {
    for (let i = 0; i < 3; i++) if (hit(String(i + 1))) chooseBlessing(i);
    if (hit('mouse0')) {
      blessingCards.forEach((c, i) => {
        if (mouse.x > c.x && mouse.x < c.x + c.w && mouse.y > c.y && mouse.y < c.y + c.h) chooseBlessing(i);
      });
    }
    updateAmbientLife(dt);
    updateCamera(dt);
    return;
  }
  // Fishing timer.
  if (G.fishing) {
    const f = G.fishing;
    f.t += dt;
    if (f.phase === 'wait' && f.t >= f.biteAt) {
      f.phase = 'bite'; f.t = 0;
      floater(f.x, f.y - 34, '!', '#ffd76a');
      burst(f.x, f.y, 12, ['#cfeeff', '#ffffff'], 110, 0.6, 4, 170);
      sfx.splash();
    } else if (f.phase === 'bite' && f.t > 0.8) {
      G.fishing = null;
      toast('It slipped the hook… cast again with V', '#ffb0a0');
    }
    if (key('w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright')) {
      G.fishing = null;
      toast('Line reeled in');
    }
  }

  // ---- player movement / sailing
  let mx = (key('d', 'arrowright') ? 1 : 0) - (key('a', 'arrowleft') ? 1 : 0);
  let my = (key('s', 'arrowdown') ? 1 : 0) - (key('w', 'arrowup') ? 1 : 0);
  const mLen = Math.hypot(mx, my) || 1;
  mx /= mLen; my /= mLen;
  player.moving = (mx !== 0 || my !== 0);
  player.swingCd = Math.max(0, player.swingCd - dt);
  player.bowCd = Math.max(0, player.bowCd - dt);
  player.swingT = Math.max(0, player.swingT - dt);
  player.iframe = Math.max(0, player.iframe - dt);
  player.hurtT = Math.max(0, player.hurtT - dt);

  if (player.inBoat) {
    const accel = 340 + blessCount('sails') * 70;
    boat.vx += mx * accel * dt; boat.vy += my * accel * dt;
    boat.vx *= (1 - 0.85 * dt); boat.vy *= (1 - 0.85 * dt);
    const sp = Math.hypot(boat.vx, boat.vy), maxSp = 335 + blessCount('sails') * 48;
    if (sp > maxSp) { boat.vx *= maxSp / sp; boat.vy *= maxSp / sp; }
    const nx = boat.x + boat.vx * dt, ny = boat.y + boat.vy * dt;
    if (isWater(nx, boat.y) || onBridgeOrDock(nx, boat.y)) boat.x = nx; else boat.vx *= -0.25;
    if (isWater(boat.x, ny) || onBridgeOrDock(boat.x, ny)) boat.y = ny; else boat.vy *= -0.25;
    if (sp > 40) {
      boat.angle = Math.atan2(boat.vy, boat.vx);
      player.dir = boat.vx >= 0 ? 1 : -1;
      if (rng() < 0.75) particles.push({
        x: boat.x - Math.cos(boat.angle) * 44 + (rng() - 0.5) * 22,
        y: boat.y - Math.sin(boat.angle) * 44 + 14 + (rng() - 0.5) * 12,
        vx: -boat.vx * 0.12, vy: 8, t: 1.1, maxT: 1.1, size: 5 + rng() * 6,
        color: 'rgba(230,248,255,.75)', grav: 0,
      });
      if (rng() < 0.02) sfx.sail();
    }
    player.x = boat.x; player.y = boat.y;
    player.walkPh += dt * 2;
  } else {
    const sprinting = key('shift') && player.moving && player.stamina > 1;
    if (sprinting) player.stamina = Math.max(0, player.stamina - 26 * dt);
    else player.stamina = Math.min(100, player.stamina + (17 + blessCount('wind') * 13) * dt);
    const speed = (sprinting ? 345 : 228) * (1 + blessCount('boots') * 0.09);
    if (player.moving) {
      moveEntity(player, mx * speed * dt, my * speed * dt);
      player.face = Math.atan2(my, mx);
      player.dir = mx !== 0 ? Math.sign(mx) : player.dir;
      player.walkPh += dt * (sprinting ? 13 : 10);
    }
  }

  // ---- actions
  if (hit(' ', 'mouse0') && !G.panel) swingSword();
  if (hit('f', 'mouse2') && !G.panel) shootBow();
  if (hit('e')) {
    if (player.inBoat) disembark(); else tryInteract();
  }
  if (hit('r')) {
    if (player.inv.potion > 0 && player.hp < player.maxHp) {
      player.inv.potion--; player.hp = Math.min(player.maxHp, player.hp + 5);
      floater(player.x, player.y - 56, '+5 health', '#a8e8a0'); sfx.eat();
      burst(player.x, player.y - 30, 14, ['#a8e8a0', '#d8ffb0'], 90, 0.8, 4, -70);
    } else toast(player.inv.potion ? 'Health is already full' : 'No potions — craft with C (2 herbs)');
  }
  if (hit('g')) {
    if (player.inv.berry > 0 && player.hp < player.maxHp) {
      player.inv.berry--; player.hp = Math.min(player.maxHp, player.hp + 2);
      floater(player.x, player.y - 56, '+2 health', '#f2a7c3'); sfx.eat();
    } else toast(player.inv.berry ? 'Health is already full' : 'No berries — harvest a bush with E');
  }
  if (hit('v') && !G.panel) toggleFishing();
  if (hit('h')) {
    if (player.inv.fish > 0 && player.hp < player.maxHp) {
      player.inv.fish--; player.hp = Math.min(player.maxHp, player.hp + 4);
      floater(player.x, player.y - 56, '+4 health (lantern trout)', '#a8e8ff'); sfx.eat();
    } else toast(player.inv.fish ? 'Health is already full' : 'No fish — press V by the water to fish');
  }
  if (hit('t')) {
    if (player.torch) { player.torchOn = !player.torchOn; toast(player.torchOn ? 'Torch lit' : 'Torch doused'); }
    else toast('No torch yet — craft one with C (2 wood + 1 ember)');
  }
  if (hit('c') && G.panel !== 'blessing') G.panel = G.panel === 'craft' ? null : 'craft';
  if (hit('q') && G.panel !== 'blessing') G.panel = G.panel === 'quests' ? null : 'quests';
  if (hit('n', 'tab') && G.panel !== 'blessing') G.panel = G.panel === 'map' ? null : 'map';
  if (G.panel === 'craft') {
    for (let i = 0; i < 4; i++) if (hit(String(i + 1))) craft(i);
  }
  if (hit('m')) { setMuted(!isMuted()); toast(isMuted() ? 'Sound off' : 'Sound on'); }
  if (hit('p', 'escape') && G.panel !== 'blessing') { G.mode = 'pause'; }

  // ---- pickups: herbs and drops
  for (const h of herbs) {
    if (h.taken) { h.regrow -= dt; if (h.regrow <= 0) h.taken = false; continue; }
    if (!player.inBoat && dist(player.x, player.y, h.x, h.y) < 34) {
      h.taken = true; h.regrow = 75;
      player.inv.herb++; G.stats.gathered++;
      floater(h.x, h.y - 30, '+1 moonpetal herb', '#d8b0ff'); sfx.pickup();
    }
  }
  for (const b of bushes) {
    if (b.berries < 3) { b.regrow -= dt; if (b.regrow <= 0) { b.berries = 3; b.regrow = 60; } }
  }
  drops.forEach(d => d.t -= dt);
  drops = drops.filter(d => {
    if (d.t <= 0) return false;
    const magnetR = blessCount('magnet') * 150;
    if (magnetR && !player.inBoat) {
      const dd = dist(d.x, d.y, player.x, player.y);
      if (dd < magnetR && dd > 8) {
        d.x += (player.x - d.x) / dd * 340 * dt;
        d.y += (player.y - d.y) / dd * 340 * dt;
      }
    }
    if (!player.inBoat && dist(player.x, player.y, d.x, d.y) < 40) {
      if (d.kind === 'ember') { player.inv.ember++; floater(d.x, d.y - 34, '+1 ember', '#ffb347'); sfx.ember(); }
      if (d.kind === 'heart') { player.hp = Math.min(player.maxHp, player.hp + 2); floater(d.x, d.y - 34, '+2 health', '#f28aa0'); sfx.eat(); }
      if (d.kind === 'arrows') { player.inv.arrow += 4; floater(d.x, d.y - 34, '+4 arrows', '#e8dcc0'); sfx.pickup(); }
      if (d.kind === 'herb') { player.inv.herb++; floater(d.x, d.y - 34, '+1 herb', '#d8b0ff'); sfx.pickup(); }
      return false;
    }
    return true;
  });

  // ---- projectiles
  arrows.forEach(a => { a.x += a.vx * dt; a.y += a.vy * dt; a.t -= dt; });
  arrows = arrows.filter(a => {
    if (a.t <= 0) return false;
    for (const e of enemies) {
      if (!e.dead && dist(a.x, a.y, e.x, e.y - 20) < ENEMY_TYPES[e.type].r + 8) {
        damageEnemy(e, a.dmg || 2, Math.atan2(a.vy, a.vx));
        return false;
      }
    }
    return !blocked(a.x, a.y, 2) || isWater(a.x, a.y);
  });
  globs.forEach(g => { g.x += g.vx * dt; g.y += g.vy * dt; g.t -= dt; });
  globs = globs.filter(g => {
    if (g.t <= 0) return false;
    if (dist(g.x, g.y, player.x, player.y - 22) < 26) { hurtPlayer(1, g.x - g.vx, g.y - g.vy); return false; }
    return true;
  });

  updateEnemies(dt);
  updateAmbientLife(dt);

  // Campfire embers + shrine motes.
  for (const c of campfires) {
    if (dist(c.x, c.y, player.x, player.y) < 700 && rng() < 0.35) {
      particles.push({
        x: c.x + (rng() - 0.5) * 22, y: c.y - 8, vx: (rng() - 0.5) * 22, vy: -46 - rng() * 40,
        t: 0.9, maxT: 0.9, size: 3.4, color: rng() < 0.6 ? '#ffb347' : '#ff8c42', grav: -30,
      });
    }
  }
  for (const s of shrines) {
    if (dist(s.x, s.y, player.x, player.y) < 760 && rng() < (s.lit ? 0.3 : 0.07)) {
      particles.push({
        x: s.x + (rng() - 0.5) * 70, y: s.y - 40 - rng() * 60,
        vx: (rng() - 0.5) * 16, vy: -24 - rng() * 26,
        t: 1.6, maxT: 1.6, size: 3, color: s.lit ? '#ffd76a' : '#9ab8c8', grav: -14,
      });
    }
  }
  // Fireflies at night.
  if (darkness() > 0.4 && rng() < 0.5) {
    particles.push({
      x: G.cam.x + (rng() - 0.5) * VW, y: G.cam.y + (rng() - 0.5) * VH,
      vx: (rng() - 0.5) * 30, vy: (rng() - 0.5) * 22,
      t: 2.4, maxT: 2.4, size: 3, color: '#e8ffa8', grav: 0,
    });
  }
  updatePrompt();
  updateCamera(dt);
}

function updatePrompt() {
  G.prompt = '';
  if (player.inBoat) {
    G.prompt = litCount() === 0 ? 'WASD sail  ·  E step ashore at the shrine islet' : 'WASD sail  ·  E step ashore';
    return;
  }
  for (const s of shrines) if (!s.lit && dist(player.x, player.y, s.x, s.y) < 105) {
    G.prompt = `E — Relight the ${s.name}`; return;
  }
  for (const c of chests) if (!c.opened && dist(player.x, player.y, c.x, c.y) < 82) {
    G.prompt = 'E — Open the treasure chest'; return;
  }
  for (const n of npcs) if (dist(player.x, player.y, n.x, n.y) < 78) {
    G.prompt = `E — Talk to ${n.name} the ${n.role}`; return;
  }
  for (const c of campfires) if (dist(player.x, player.y, c.x, c.y) < 80) {
    G.prompt = 'E — Rest at the campfire (heal + haven)'; return;
  }
  for (const b of bushes) if (b.berries > 0 && dist(player.x, player.y, b.x, b.y) < 70) {
    G.prompt = 'E — Harvest berries'; return;
  }
  if (G.fishing) {
    G.prompt = G.fishing.phase === 'bite' ? 'V — Reel it in!' : 'Fishing… wait for the bobber to dive';
    return;
  }
  if (dist(player.x, player.y, boat.x, boat.y) < 150) {
    G.prompt = (litCount() === 0 ? 'E — Sail to the First Shrine' : 'E — Board the boat') + '  ·  V fish';
    return;
  }
  if (fishingSpot()) G.prompt = 'V — Cast a fishing line';
}

function updateEnemies(dt) {
  for (const e of enemies) {
    if (e.dead) continue;
    e.hurtT = Math.max(0, e.hurtT - dt);
    e.atkCd = Math.max(0, e.atkCd - dt);
    e.shootCd = Math.max(0, e.shootCd - dt);
    e.ph += dt * 6;
    // Knockback decay.
    if (Math.abs(e.vx) > 4 || Math.abs(e.vy) > 4) {
      moveEntity(e, e.vx * dt, e.vy * dt, ENEMY_TYPES[e.type].r * 0.7);
      e.vx *= (1 - 7 * dt); e.vy *= (1 - 7 * dt);
    }
    const dP = dist(e.x, e.y, player.x, player.y);
    const aggro = e.type === 'brute' ? 340 : 400;
    if (dP < aggro && !player.inBoat) e.state = 'chase';
    else if (dP > aggro * 1.9) e.state = 'idle';
    const base = ENEMY_TYPES[e.type];
    if (e.state === 'chase') {
      const a = Math.atan2(player.y - e.y, player.x - e.x);
      let sp = base.speed * (1 + e.tier * 0.03);
      if (e.type === 'spitter') {
        if (dP < 240) moveEntity(e, -Math.cos(a) * sp * dt, -Math.sin(a) * sp * dt, 16);
        else if (dP > 360) moveEntity(e, Math.cos(a) * sp * dt, Math.sin(a) * sp * dt, 16);
        if (e.shootCd <= 0 && dP < 460) {
          e.shootCd = 2.1;
          globs.push({ x: e.x, y: e.y - 30, vx: Math.cos(a) * 330, vy: Math.sin(a) * 330, t: 1.6 });
          sfx.spit();
        }
      } else if (e.type === 'brute') {
        e.chargeT -= dt;
        if (e.windup > 0) {
          // Telegraph: paws the ground, dust rising, then charges.
          e.windup -= dt;
          if (rng() < 0.55) particles.push({
            x: e.x + (rng() - 0.5) * 56, y: e.y + 18, vx: (rng() - 0.5) * 60, vy: -26 - rng() * 30,
            t: 0.55, maxT: 0.55, size: 5 + rng() * 4, color: 'rgba(190,170,140,.65)', grav: -20,
          });
          if (e.windup <= 0) {
            e.vx += Math.cos(a) * 470; e.vy += Math.sin(a) * 470;
            sfx.brute(); G.shake = Math.max(G.shake, 3);
          }
        } else if (dP < 320 && dP > 120 && e.chargeT <= 0) {
          e.chargeT = 3.4; e.windup = 0.52;
          floater(e.x, e.y - 122, '!', '#ff9a7a');
        } else {
          moveEntity(e, Math.cos(a) * sp * dt, Math.sin(a) * sp * dt, 24);
        }
      } else {
        const wob = Math.sin(e.ph * 1.7) * 0.55;
        moveEntity(e, Math.cos(a + wob) * sp * dt, Math.sin(a + wob) * sp * dt, 14);
      }
      if (dP < base.r + 26 && e.atkCd <= 0) {
        e.atkCd = 0.95;
        hurtPlayer(base.dmg, e.x, e.y);
      }
    } else {
      e.wanderT -= dt;
      if (e.wanderT <= 0) {
        e.wanderT = 2.5 + rng() * 3;
        e.tx = e.hx + (rng() - 0.5) * 260; e.ty = e.hy + (rng() - 0.5) * 260;
      }
      const d = dist(e.x, e.y, e.tx, e.ty);
      if (d > 24) {
        const a = Math.atan2(e.ty - e.y, e.tx - e.x);
        moveEntity(e, Math.cos(a) * base.speed * 0.32 * dt, Math.sin(a) * base.speed * 0.32 * dt, 14);
      }
    }
  }
  enemies = enemies.filter(e => !e.dead);
}

function updateAmbientLife(dt) {
  for (const n of npcs) {
    if (G.dialogue && dist(n.x, n.y, player.x, player.y) < 90) continue;
    n.wait -= dt;
    if (n.wait <= 0) {
      n.wait = 3 + rng() * 5;
      n.tx = n.hx + (rng() - 0.5) * 300; n.ty = n.hy + (rng() - 0.5) * 240;
      if (blocked(n.tx, n.ty)) { n.tx = n.hx; n.ty = n.hy; }
    }
    const d = dist(n.x, n.y, n.tx, n.ty);
    if (d > 16) {
      const a = Math.atan2(n.ty - n.y, n.tx - n.x);
      moveEntity(n, Math.cos(a) * 62 * dt, Math.sin(a) * 62 * dt, 14);
      n.dir = Math.cos(a) >= 0 ? 1 : -1;
      n.walkPh += dt * 8;
    }
  }
  for (const w of wildlife) {
    const dP = dist(w.x, w.y, player.x, player.y);
    w.wait -= dt;
    if (dP < 150) { // flee
      const a = Math.atan2(w.y - player.y, w.x - player.x);
      moveEntity(w, Math.cos(a) * 190 * dt, Math.sin(a) * 190 * dt, 12);
      w.dir = Math.cos(a) >= 0 ? 1 : -1; w.ph += dt * 16;
    } else if (w.wait <= 0) {
      w.wait = 2 + rng() * 4;
      w.tx = w.x + (rng() - 0.5) * 340; w.ty = w.y + (rng() - 0.5) * 340;
      if (blocked(w.tx, w.ty)) { w.tx = w.x; w.ty = w.y; }
    } else {
      const d = dist(w.x, w.y, w.tx, w.ty);
      if (d > 18) {
        const a = Math.atan2(w.ty - w.y, w.tx - w.x);
        moveEntity(w, Math.cos(a) * 74 * dt, Math.sin(a) * 74 * dt, 12);
        w.dir = Math.cos(a) >= 0 ? 1 : -1; w.ph += dt * 11;
      }
    }
  }
  for (const b of birds) {
    b.x += b.vx * dt; b.y += Math.sin(G.time * 0.7 + b.ph) * 14 * dt; b.ph += dt * 9;
    if (b.x > WORLD_W + 80) { b.x = -80; b.y = rng() * WORLD_H; }
  }
}

function darkness() {
  // dayT: 0 dawn, .25 noon, .5 dusk, .75 midnight.
  const sun = Math.sin(G.dayT * TAU); // 0 at dawn/dusk, 1 noon, -1 midnight
  return clamp(0.66 - sun * 0.88, 0, 0.74);
}
function updateCamera(dt) {
  const tx = clamp(player.x, VW / 2 - 160, WORLD_W - VW / 2 + 160);
  const ty = clamp(player.y, VH / 2 - 120, WORLD_H - VH / 2 + 120);
  const k = SHOT ? 1 : Math.min(1, dt * 5.5);
  G.cam.x += (tx - G.cam.x) * k;
  G.cam.y += (ty - G.cam.y) * k;
  G.shake = Math.max(0, G.shake - dt * 22);
}

// ---------------------------------------------------------------- rendering
function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function shadow(x, y, rx, ry, a = 0.22) {
  ctx.fillStyle = `rgba(20,40,25,${a})`;
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.fill();
}
function text(str, x, y, size = 16, color = '#fff', align = 'left', weight = 700, font = '"Trebuchet MS", Verdana, sans-serif') {
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(10,20,30,.55)';
  ctx.fillText(str, x + 1.5, y + 1.5);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function drawWorld() {
  const shakeX = G.shake ? (rng() - 0.5) * G.shake : 0;
  const shakeY = G.shake ? (rng() - 0.5) * G.shake : 0;
  const camX = G.cam.x - VW / 2 + shakeX, camY = G.cam.y - VH / 2 + shakeY;
  ctx.fillStyle = '#18526c';
  ctx.fillRect(0, 0, VW, VH);
  ctx.drawImage(terrain, camX / 2, camY / 2, VW / 2, VH / 2, 0, 0, VW, VH);
  ctx.save();
  ctx.translate(-camX, -camY);
  const vx1 = camX - 90, vy1 = camY - 140, vx2 = camX + VW + 90, vy2 = camY + VH + 90;
  const inView = (x, y, m = 0) => x > vx1 - m && x < vx2 + m && y > vy1 - m && y < vy2 + m;

  // Animated water sparkles on a hash grid.
  ctx.strokeStyle = 'rgba(220,245,255,.5)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  const cell = 74;
  for (let gy = Math.floor(vy1 / cell); gy * cell < vy2; gy++) {
    for (let gx = Math.floor(vx1 / cell); gx * cell < vx2; gx++) {
      const hx = gx * cell + hash2(gx, gy) * 46, hy = gy * cell + hash2(gy, gx) * 46;
      if (!isWater(hx, hy)) continue;
      const ph = Math.sin(G.time * 1.7 + hash2(gx * 3, gy * 7) * TAU);
      if (ph < 0.25) continue;
      const w = 12 + ph * 15;
      ctx.globalAlpha = 0.16 + ph * 0.3;
      ctx.beginPath(); ctx.moveTo(hx - w / 2, hy); ctx.lineTo(hx + w / 2, hy); ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  // Foam lace along the shoreline.
  ctx.strokeStyle = 'rgba(240,252,255,.75)'; ctx.lineWidth = 2.6;
  for (let gy = Math.floor(vy1 / 52); gy * 52 < vy2; gy++) {
    for (let gx = Math.floor(vx1 / 52); gx * 52 < vx2; gx++) {
      const hx = gx * 52 + hash2(gx, gy) * 30, hy = gy * 52 + hash2(gy, gx) * 30;
      if (!isWater(hx, hy)) continue;
      if (isWater(hx + 30, hy) && isWater(hx - 30, hy) && isWater(hx, hy + 30) && isWater(hx, hy - 30)) continue;
      const ph = 0.5 + Math.sin(G.time * 2.1 + hash2(gx * 5, gy * 9) * TAU) * 0.5;
      ctx.globalAlpha = 0.14 + ph * 0.4;
      ctx.beginPath();
      ctx.arc(hx, hy, 9 + ph * 7, hash2(gx, gy * 3) * TAU, hash2(gx, gy * 3) * TAU + 2.4);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  // Lantern reflections shimmering on the water.
  const reflect = (x, y, w, len, color) => {
    if (!inView(x, y, 60) || !isWater(x, y + 26)) return;
    ctx.strokeStyle = color; ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const yy = y + 14 + i * (len / 6);
      if (!isWater(x, yy)) break;
      const sway = Math.sin(G.time * 2.6 + i * 1.7 + x * 0.01) * (3 + i * 1.6);
      ctx.globalAlpha = 0.5 - i * 0.075;
      ctx.lineWidth = 3.4 - i * 0.4;
      ctx.beginPath();
      ctx.moveTo(x - w / 2 + sway, yy);
      ctx.lineTo(x + w / 2 + sway, yy);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  };
  for (const s of shrines) reflect(s.x, s.y + 30, s.lit ? 46 : 22, 118, s.lit ? '#ffca6a' : '#9fc4d8');
  for (const l of lanternPosts) reflect(l.x + 16, l.y - 6, 17, 62, '#ffca6a');
  reflect(boat.x + 76 * player.dir, boat.y + 16, 20, 74, '#ffd76a');
  for (const h of houses) reflect(h.x, h.y + h.h / 2, 30, 56, '#ffca6a');

  drawDockAndBridges(inView);
  // Ground layer: herbs, bushes, drops, campfires.
  for (const h of herbs) if (!h.taken && inView(h.x, h.y)) drawHerb(h);
  for (const b of bushes) if (inView(b.x, b.y)) drawBush(b);
  for (const d of drops) if (inView(d.x, d.y)) drawDrop(d);
  for (const lp of lilypads) if (inView(lp.x, lp.y)) drawLilypad(lp);
  for (const rd of reeds) if (inView(rd.x, rd.y)) drawReed(rd);
  for (const c of campfires) if (inView(c.x, c.y)) drawCampfire(c);

  // Y-sorted standing things.
  const standing = [];
  for (const t of trees) if (t.hp > 0 && inView(t.x, t.y, 60)) standing.push([t.y, () => drawTree(t)]);
  for (const rk of rocks) if (rk.hp > 0 && inView(rk.x, rk.y)) standing.push([rk.y, () => drawRock(rk)]);
  for (const p of pillars) if (inView(p.x, p.y)) standing.push([p.y, () => drawPillar(p)]);
  for (const h of houses) if (inView(h.x, h.y, 120)) standing.push([h.y + 40, () => drawHouse(h)]);
  for (const s of stalls) if (inView(s.x, s.y)) standing.push([s.y + 20, () => drawStall(s)]);
  for (const l of lanternPosts) if (inView(l.x, l.y)) standing.push([l.y, () => drawLanternPost(l)]);
  for (const f of fences) if (inView((f.x1 + f.x2) / 2, (f.y1 + f.y2) / 2, 220)) standing.push([Math.max(f.y1, f.y2), () => drawFence(f)]);
  for (const c of crates) if (inView(c.x, c.y)) standing.push([c.y + 8, () => drawCrate(c)]);
  for (const sp of signposts) if (inView(sp.x, sp.y)) standing.push([sp.y, () => drawSignpost(sp)]);
  for (const c of chests) if (inView(c.x, c.y)) standing.push([c.y + 10, () => drawChest(c)]);
  for (const s of shrines) if (inView(s.x, s.y, 160)) standing.push([s.y + 30, () => drawShrine(s)]);
  for (const w of wildlife) if (inView(w.x, w.y)) standing.push([w.y, () => drawWildlife(w)]);
  for (const n of npcs) if (inView(n.x, n.y)) standing.push([n.y, () => drawPerson(n.x, n.y, n.color, n.dir, n.walkPh, false, n.name)]);
  for (const e of enemies) if (inView(e.x, e.y)) standing.push([e.y, () => drawEnemy(e)]);
  if (!player.inBoat || true) standing.push([player.y + 6, () => drawBoatAndPlayer()]);
  standing.sort((a, b) => a[0] - b[0]).forEach(([, fn]) => fn());

  if (G.fishing) drawFishing();
  // Projectiles.
  for (const a of arrows) {
    const ang = Math.atan2(a.vy, a.vx);
    ctx.save(); ctx.translate(a.x, a.y); ctx.rotate(ang);
    ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(14, 0); ctx.stroke();
    ctx.fillStyle = '#c8ccd4';
    ctx.beginPath(); ctx.moveTo(20, 0); ctx.lineTo(11, -4); ctx.lineTo(11, 4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c94f4f';
    ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(-22, -5); ctx.lineTo(-19, 0); ctx.lineTo(-22, 5); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  for (const g of globs) {
    ctx.fillStyle = '#9ed95a';
    ctx.beginPath(); ctx.arc(g.x, g.y, 8, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(220,255,170,.85)';
    ctx.beginPath(); ctx.arc(g.x - 2, g.y - 2, 3.4, 0, TAU); ctx.fill();
  }
  // Sword slash arc.
  if (player.swingT > 0 && !player.inBoat) {
    const p = 1 - player.swingT / 0.22;
    const a0 = player.face - 1.15 + p * 2.3;
    ctx.save();
    ctx.translate(player.x, player.y - 26);
    ctx.strokeStyle = `rgba(255,246,210,${0.85 * (1 - p * 0.5)})`;
    ctx.lineWidth = 13 - p * 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, 0, 76, a0 - 0.85, a0); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, 82, a0 - 0.7, a0); ctx.stroke();
    ctx.restore();
  }
  // Particles + floaters.
  for (const p of particles) {
    ctx.globalAlpha = clamp(p.t / p.maxT, 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of floaters) {
    ctx.globalAlpha = clamp(f.t, 0, 1);
    text(f.text, f.x, f.y, 17, f.color, 'center', 800);
  }
  ctx.globalAlpha = 1;
  // Birds overhead.
  for (const b of birds) {
    if (!inView(b.x, b.y)) continue;
    const flap = Math.sin(b.ph) * 7;
    ctx.strokeStyle = 'rgba(40,55,75,.8)'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(b.x - 13, b.y - flap); ctx.quadraticCurveTo(b.x - 4, b.y + 2, b.x, b.y);
    ctx.quadraticCurveTo(b.x + 4, b.y + 2, b.x + 13, b.y - flap);
    ctx.stroke();
  }
  ctx.restore();
  drawLightAndWeather(camX, camY);
}

function drawDockAndBridges(inView) {
  const plank = (x1, y1, x2, y2) => {
    ctx.fillStyle = '#8a6540';
    ctx.fillRect(x1, y1, x2 - x1, y2 - y1);
    ctx.fillStyle = '#9c744a';
    for (let x = x1 + 4; x < x2 - 8; x += 26) ctx.fillRect(x, y1 + 3, 20, y2 - y1 - 6);
    ctx.fillStyle = '#6e4f30';
    ctx.fillRect(x1, y1, x2 - x1, 6); ctx.fillRect(x1, y2 - 6, x2 - x1, 6);
    for (let x = x1 + 14; x < x2; x += 78) {
      ctx.fillStyle = '#5d422a';
      ctx.beginPath(); ctx.arc(x, y1 + 2, 7, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(x, y2 - 2, 7, 0, TAU); ctx.fill();
    }
  };
  if (inView(1280, 1980, 260)) plank(DOCK.x1, DOCK.y1, DOCK.x2, DOCK.y2);
  for (const b of BRIDGES) if (inView((b.x1 + b.x2) / 2, (b.y1 + b.y2) / 2, 260)) plank(b.x1, b.y1, b.x2, b.y2);
  // Moored rowboats by the dock for harbour dressing.
  for (const [x, y, a] of [[1330, 1885, 0.5], [1290, 2090, -0.4]]) {
    if (!inView(x, y)) continue;
    ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    ctx.fillStyle = '#7a4a2e';
    ctx.beginPath(); ctx.ellipse(0, 0, 44, 17, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#96603a';
    ctx.beginPath(); ctx.ellipse(0, 0, 36, 12, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#c8a878'; ctx.fillRect(-24, -3, 48, 6);
    ctx.restore();
  }
}

function drawReed(rd) {
  const sway = Math.sin(G.time * 1.9 + rd.seed) * 3;
  ctx.strokeStyle = '#4e7d46'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
  for (let i = -2; i <= 2; i++) {
    const hgt = 30 + hash2(rd.seed, i) * 22;
    ctx.beginPath(); ctx.moveTo(rd.x + i * 5, rd.y);
    ctx.quadraticCurveTo(rd.x + i * 6 + sway * 0.5, rd.y - hgt * 0.6, rd.x + i * 7 + sway, rd.y - hgt);
    ctx.stroke();
  }
  if (rd.cattail) {
    ctx.fillStyle = '#7a4a2e';
    rr(rd.x + sway - 3, rd.y - 52, 6.5, 17, 3); ctx.fill();
  }
}
function drawLilypad(lp) {
  const bob = Math.sin(G.time * 1.6 + lp.seed) * 1.6;
  ctx.fillStyle = 'rgba(20,60,50,.35)';
  ctx.beginPath(); ctx.ellipse(lp.x, lp.y + 4 + bob, lp.r, lp.r * 0.42, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#4e8a52';
  ctx.beginPath();
  ctx.moveTo(lp.x, lp.y + bob);
  ctx.arc(lp.x, lp.y + bob, lp.r, 0.5 + lp.seed, TAU - 0.5 + lp.seed);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#5d9a5e';
  ctx.beginPath(); ctx.ellipse(lp.x - lp.r * 0.3, lp.y - lp.r * 0.22 + bob, lp.r * 0.42, lp.r * 0.2, -0.4, 0, TAU); ctx.fill();
  if (lp.flower) {
    ctx.fillStyle = '#f2b8d0';
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * TAU;
      ctx.beginPath();
      ctx.ellipse(lp.x + Math.cos(a) * 5, lp.y + bob + Math.sin(a) * 3 - 3, 5.4, 3.4, a, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath(); ctx.arc(lp.x, lp.y + bob - 3, 3.2, 0, TAU); ctx.fill();
  }
}
function drawFence(f) {
  const len = dist(f.x1, f.y1, f.x2, f.y2);
  const posts = Math.max(2, Math.round(len / 52));
  ctx.strokeStyle = '#8a6540'; ctx.lineCap = 'round';
  for (const off of [-16, -30]) {
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(f.x1, f.y1 + off); ctx.lineTo(f.x2, f.y2 + off); ctx.stroke();
  }
  for (let i = 0; i <= posts; i++) {
    const x = lerp(f.x1, f.x2, i / posts), y = lerp(f.y1, f.y2, i / posts);
    shadow(x + 2, y + 3, 8, 3.4, 0.16);
    ctx.fillStyle = '#7a5636';
    rr(x - 4.4, y - 40, 8.8, 42, 3); ctx.fill();
    ctx.fillStyle = '#96703f';
    rr(x - 4.4, y - 40, 3.6, 42, 2); ctx.fill();
  }
}
function drawCrate(c) {
  shadow(c.x + 4, c.y + 12, 24, 8, 0.2);
  if (c.barrel) {
    ctx.fillStyle = '#8a5a34';
    ctx.beginPath(); ctx.ellipse(c.x, c.y - 8, 19, 24, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#a06a3e';
    ctx.beginPath(); ctx.ellipse(c.x - 5, c.y - 14, 11, 16, 0.2, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#5d422a'; ctx.lineWidth = 3.4;
    for (const yy of [-24, -8, 8]) {
      ctx.beginPath(); ctx.ellipse(c.x, c.y + yy, 18.4, 5.4, 0, 0.15, Math.PI - 0.15); ctx.stroke();
    }
    ctx.fillStyle = '#c8a878';
    ctx.beginPath(); ctx.ellipse(c.x, c.y - 30, 15, 5.4, 0, 0, TAU); ctx.fill();
  } else {
    ctx.fillStyle = '#a87c50';
    rr(c.x - 21, c.y - 34, 42, 42, 4); ctx.fill();
    ctx.fillStyle = '#bc8c5c';
    rr(c.x - 21, c.y - 34, 42, 12, 4); ctx.fill();
    ctx.strokeStyle = '#7a5636'; ctx.lineWidth = 3.4;
    rr(c.x - 21, c.y - 34, 42, 42, 4); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(c.x - 21, c.y - 34); ctx.lineTo(c.x + 21, c.y + 8);
    ctx.moveTo(c.x + 21, c.y - 34); ctx.lineTo(c.x - 21, c.y + 8);
    ctx.stroke();
  }
}
function drawSignpost(sp) {
  shadow(sp.x + 3, sp.y + 4, 13, 5, 0.2);
  ctx.fillStyle = '#6e4a2a';
  rr(sp.x - 4, sp.y - 66, 8, 68, 3); ctx.fill();
  ctx.fillStyle = '#8a6540';
  rr(sp.x - 52, sp.y - 88, 104, 27, 6); ctx.fill();
  ctx.strokeStyle = '#5d422a'; ctx.lineWidth = 2.6;
  rr(sp.x - 52, sp.y - 88, 104, 27, 6); ctx.stroke();
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath(); ctx.arc(sp.x, sp.y - 74.5, 4.4, 0, TAU); ctx.fill();
  text(sp.label, sp.x, sp.y - 74, 14.5, '#f6eeda', 'center', 800);
}
function drawChest(c) {
  shadow(c.x, c.y + 14, 34, 11, 0.24);
  if (!c.opened) {
    const pulse = 0.5 + Math.sin(G.time * 3.4 + c.seed) * 0.5;
    ctx.fillStyle = `rgba(255,215,120,${0.16 + pulse * 0.16})`;
    ctx.beginPath(); ctx.arc(c.x, c.y - 16, 40 + pulse * 8, 0, TAU); ctx.fill();
    for (let i = 0; i < 3; i++) {
      const a = G.time * 1.8 + i * TAU / 3 + c.seed;
      ctx.fillStyle = '#ffe9a0';
      ctx.beginPath();
      ctx.arc(c.x + Math.cos(a) * 34, c.y - 22 + Math.sin(a) * 13, 2.8, 0, TAU);
      ctx.fill();
    }
  }
  ctx.fillStyle = '#7a4a2e';
  rr(c.x - 30, c.y - 24, 60, 36, 6); ctx.fill();
  ctx.fillStyle = '#8f5a36';
  if (c.opened) {
    ctx.save(); ctx.translate(c.x - 30, c.y - 24); ctx.rotate(-0.85);
    rr(0, -17, 60, 19, 8); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath(); ctx.ellipse(c.x, c.y - 22, 24, 8, 0, 0, TAU); ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(c.x - 30, c.y - 22);
    ctx.quadraticCurveTo(c.x, c.y - 52, c.x + 30, c.y - 22);
    ctx.closePath(); ctx.fill();
  }
  ctx.strokeStyle = '#c9a24a'; ctx.lineWidth = 4.4;
  ctx.beginPath(); ctx.moveTo(c.x - 19, c.y - 34); ctx.lineTo(c.x - 19, c.y + 12); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(c.x + 19, c.y - 34); ctx.lineTo(c.x + 19, c.y + 12); ctx.stroke();
  ctx.fillStyle = '#e8c15a';
  rr(c.x - 8, c.y - 30, 16, 19, 4); ctx.fill();
  ctx.fillStyle = '#6e4a10';
  ctx.beginPath(); ctx.arc(c.x, c.y - 23, 3.6, 0, TAU); ctx.fill();
  ctx.fillRect(c.x - 1.6, c.y - 23, 3.2, 7);
}
function drawFishing() {
  const f = G.fishing;
  const hx = player.x + player.dir * 20, hy = player.y - 34;
  const bob = f.phase === 'bite' ? Math.sin(G.time * 30) * 4 : Math.sin(G.time * 2.6) * 2.2;
  ctx.strokeStyle = '#6e4a2a'; ctx.lineWidth = 4.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(hx, hy);
  ctx.quadraticCurveTo(hx + player.dir * 44, hy - 42, f.x, f.y - 46 + bob * 0.4);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(240,248,255,.8)'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.moveTo(f.x, f.y - 46 + bob * 0.4); ctx.lineTo(f.x, f.y + bob); ctx.stroke();
  ctx.strokeStyle = 'rgba(220,245,255,.55)'; ctx.lineWidth = 2.2;
  for (let i = 0; i < 2; i++) {
    const rr2 = 12 + ((G.time * 26 + i * 17) % 34);
    ctx.globalAlpha = clamp(1 - rr2 / 46, 0, 1) * 0.7;
    ctx.beginPath(); ctx.ellipse(f.x, f.y + 3, rr2, rr2 * 0.36, 0, 0, TAU); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#e84a5a';
  ctx.beginPath(); ctx.arc(f.x, f.y - 4 + bob, 6, Math.PI, TAU); ctx.fill();
  ctx.fillStyle = '#f6eeda';
  ctx.beginPath(); ctx.arc(f.x, f.y - 4 + bob, 6, 0, Math.PI); ctx.fill();
  if (f.phase === 'bite') text('!', f.x, f.y - 42 + bob, 30, '#ffd76a', 'center', 900);
}
function drawHerb(h) {
  const sway = Math.sin(G.time * 2 + h.seed) * 2;
  ctx.strokeStyle = '#4e7d46'; ctx.lineWidth = 2.4;
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath(); ctx.moveTo(h.x + i * 6, h.y);
    ctx.quadraticCurveTo(h.x + i * 8 + sway, h.y - 12, h.x + i * 10 + sway, h.y - 20);
    ctx.stroke();
  }
  ctx.fillStyle = '#c9a6e8';
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath(); ctx.arc(h.x + i * 10 + sway, h.y - 22, 4.6, 0, TAU); ctx.fill();
  }
  ctx.fillStyle = 'rgba(220,190,255,.5)';
  ctx.beginPath(); ctx.arc(h.x, h.y - 14, 13 + Math.sin(G.time * 3 + h.seed) * 2.4, 0, TAU); ctx.fill();
}
function drawBush(b) {
  shadow(b.x, b.y + 8, 30, 10, 0.18);
  const greens = ['#4e7d46', '#5d8f4c', '#679a54'];
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * TAU + b.seed;
    ctx.fillStyle = greens[i % 3];
    ctx.beginPath(); ctx.arc(b.x + Math.cos(a) * 15, b.y - 10 + Math.sin(a) * 7, 19, 0, TAU); ctx.fill();
  }
  ctx.fillStyle = '#679a54';
  ctx.beginPath(); ctx.arc(b.x, b.y - 18, 21, 0, TAU); ctx.fill();
  if (b.berries > 0) {
    ctx.fillStyle = '#e84a7a';
    for (let i = 0; i < b.berries * 3; i++) {
      const a = hash2(b.seed, i) * TAU, d = 8 + hash2(i, b.seed) * 16;
      ctx.beginPath(); ctx.arc(b.x + Math.cos(a) * d, b.y - 14 + Math.sin(a) * d * 0.6, 3.6, 0, TAU); ctx.fill();
    }
  }
}
function drawDrop(d) {
  const bob = Math.sin(G.time * 4 + d.x) * 4;
  shadow(d.x, d.y + 8, 13, 5, 0.2);
  if (d.kind === 'ember') {
    ctx.fillStyle = 'rgba(255,170,60,.4)';
    ctx.beginPath(); ctx.arc(d.x, d.y - 12 + bob, 17, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffb347';
    ctx.beginPath(); ctx.arc(d.x, d.y - 12 + bob, 7.5, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath(); ctx.arc(d.x - 2, d.y - 15 + bob, 3, 0, TAU); ctx.fill();
  } else if (d.kind === 'heart') {
    drawHeart(d.x, d.y - 14 + bob, 11, '#e84a5a');
  } else if (d.kind === 'arrows') {
    ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 3;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath(); ctx.moveTo(d.x + i * 6 - 8, d.y - 2 + bob); ctx.lineTo(d.x + i * 6 + 10, d.y - 20 + bob); ctx.stroke();
    }
  } else {
    ctx.fillStyle = '#c9a6e8';
    ctx.beginPath(); ctx.arc(d.x, d.y - 12 + bob, 7, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#4e7d46'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x, d.y - 8 + bob); ctx.stroke();
  }
}
function drawHeart(x, y, s, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.85);
  ctx.bezierCurveTo(x - s * 1.25, y, x - s * 0.7, y - s, x, y - s * 0.35);
  ctx.bezierCurveTo(x + s * 0.7, y - s, x + s * 1.25, y, x, y + s * 0.85);
  ctx.fill();
}
function drawCampfire(c) {
  shadow(c.x, c.y + 10, 34, 11, 0.2);
  ctx.fillStyle = '#8d929c';
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * TAU;
    ctx.beginPath(); ctx.arc(c.x + Math.cos(a) * 26, c.y + Math.sin(a) * 13 + 4, 7.5, 0, TAU); ctx.fill();
  }
  ctx.strokeStyle = '#6e4a2a'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(c.x - 18, c.y + 8); ctx.lineTo(c.x + 16, c.y - 4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(c.x + 18, c.y + 8); ctx.lineTo(c.x - 16, c.y - 4); ctx.stroke();
  const fl = 1 + Math.sin(G.time * 11 + c.x) * 0.14;
  for (const [w, h, col] of [[24, 44, '#ff8c42'], [16, 34, '#ffb347'], [9, 22, '#ffe9a0']]) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(c.x - w / 2, c.y + 2);
    ctx.quadraticCurveTo(c.x - w / 2, c.y - h * 0.6 * fl, c.x + Math.sin(G.time * 7 + c.x) * 4, c.y - h * fl);
    ctx.quadraticCurveTo(c.x + w / 2, c.y - h * 0.6 * fl, c.x + w / 2, c.y + 2);
    ctx.closePath(); ctx.fill();
  }
}

function drawTree(t) {
  const sway = Math.sin(G.time * 1.3 + t.sway) * 2.2;
  shadow(t.x + 8, t.y + 10, 34 * t.s, 12 * t.s, 0.2);
  ctx.fillStyle = '#6e4a2a';
  ctx.fillRect(t.x - 5 * t.s, t.y - 34 * t.s, 10 * t.s, 40 * t.s);
  if (t.kind === 'pine') {
    const greens = ['#2f5d3a', '#386e44', '#427d4e'];
    for (let i = 0; i < 3; i++) {
      const w = (48 - i * 11) * t.s, yBase = t.y - (26 + i * 30) * t.s;
      ctx.fillStyle = greens[i];
      ctx.beginPath();
      ctx.moveTo(t.x - w / 2 + sway * i * 0.4, yBase);
      ctx.lineTo(t.x + sway * (i + 1) * 0.5, yBase - 52 * t.s);
      ctx.lineTo(t.x + w / 2 + sway * i * 0.4, yBase);
      ctx.closePath(); ctx.fill();
    }
  } else if (t.kind === 'palm') {
    ctx.strokeStyle = '#8a6540'; ctx.lineWidth = 8 * t.s; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(t.x, t.y);
    ctx.quadraticCurveTo(t.x + 8 * t.s, t.y - 44 * t.s, t.x + 20 * t.s, t.y - 74 * t.s); ctx.stroke();
    ctx.strokeStyle = '#4e9a52'; ctx.lineWidth = 6 * t.s;
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * TAU + 0.4;
      ctx.beginPath();
      ctx.moveTo(t.x + 20 * t.s, t.y - 74 * t.s);
      ctx.quadraticCurveTo(
        t.x + 20 * t.s + Math.cos(a) * 34 * t.s, t.y - 74 * t.s + Math.sin(a) * 16 * t.s - 16 * t.s,
        t.x + 20 * t.s + Math.cos(a) * 54 * t.s, t.y - 74 * t.s + Math.sin(a) * 26 * t.s + 8 * t.s);
      ctx.stroke();
    }
  } else {
    const palettes = {
      oak: ['#4e7d46', '#5d8f4c', '#71a85c', '#86bd60'],
      autumn: ['#c96a2e', '#d98a3a', '#b8543e', '#e8a84a'],
      willow: ['#6d9a52', '#7fae62', '#5d8f4c', '#8fbc72'],
    };
    const cols = palettes[t.kind] || palettes.oak;
    const droop = t.kind === 'willow' ? 20 : 0;
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * TAU + t.seed;
      ctx.fillStyle = cols[i % 4];
      ctx.beginPath();
      ctx.arc(t.x + Math.cos(a) * 20 * t.s + sway, t.y - 50 * t.s + Math.sin(a) * 13 * t.s + droop * t.s * 0.4, 23 * t.s, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = cols[3];
    ctx.beginPath(); ctx.arc(t.x + sway, t.y - 66 * t.s + droop * t.s * 0.3, 25 * t.s, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,230,.16)';
    ctx.beginPath(); ctx.arc(t.x - 10 * t.s + sway, t.y - 76 * t.s, 13 * t.s, 0, TAU); ctx.fill();
    if (t.kind === 'autumn' && hash2(t.seed, 3) > 0.4) {
      ctx.fillStyle = 'rgba(201,106,46,.4)';
      ctx.beginPath(); ctx.ellipse(t.x, t.y + 12, 42 * t.s, 13 * t.s, 0, 0, TAU); ctx.fill();
    }
  }
}
function drawRock(rk) {
  shadow(rk.x + 5, rk.y + 9, 30 * rk.s, 11 * rk.s, 0.2);
  const greys = ['#8d929c', '#a2a8b2', '#7c828c'];
  for (let i = 0; i < 3; i++) {
    const ox = (hash2(rk.seed, i) - 0.5) * 30 * rk.s;
    const oy = (hash2(i, rk.seed) - 0.5) * 12 * rk.s;
    const rad = (24 - i * 5) * rk.s;
    ctx.fillStyle = greys[i];
    ctx.beginPath();
    ctx.moveTo(rk.x + ox - rad, rk.y + oy + 8 * rk.s);
    ctx.lineTo(rk.x + ox - rad * 0.5, rk.y + oy - rad * 0.9);
    ctx.lineTo(rk.x + ox + rad * 0.35, rk.y + oy - rad * 1.15);
    ctx.lineTo(rk.x + ox + rad, rk.y + oy + 8 * rk.s);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.2)';
    ctx.beginPath();
    ctx.moveTo(rk.x + ox - rad * 0.5, rk.y + oy - rad * 0.9);
    ctx.lineTo(rk.x + ox + rad * 0.35, rk.y + oy - rad * 1.15);
    ctx.lineTo(rk.x + ox + rad * 0.1, rk.y + oy - rad * 0.3);
    ctx.closePath(); ctx.fill();
  }
}
function drawPillar(p) {
  shadow(p.x + 4, p.y + 6, 17, 7, 0.2);
  ctx.fillStyle = '#b8b2a2';
  ctx.fillRect(p.x - 11, p.y - p.h, 22, p.h);
  ctx.fillStyle = '#a29a86';
  ctx.fillRect(p.x - 14, p.y - p.h - 8, 28, 10);
  ctx.fillRect(p.x - 14, p.y - 6, 28, 8);
  ctx.fillStyle = 'rgba(90,80,60,.35)';
  ctx.fillRect(p.x + 3, p.y - p.h, 4, p.h);
}
function drawHouse(h) {
  const w = h.w, hh = h.h;
  shadow(h.x + 10, h.y + hh / 2 + 12, w * 0.58, 17, 0.22);
  ctx.fillStyle = '#f0e2c8';
  ctx.fillRect(h.x - w / 2, h.y - hh / 2 + 22, w, hh - 10);
  ctx.fillStyle = '#e2d0ae';
  ctx.fillRect(h.x - w / 2, h.y + hh / 2 - 16, w, 12);
  // Timber framing.
  ctx.strokeStyle = '#8a6540'; ctx.lineWidth = 5;
  ctx.strokeRect(h.x - w / 2 + 3, h.y - hh / 2 + 25, w - 6, hh - 16);
  ctx.beginPath();
  ctx.moveTo(h.x - w / 2 + 3, h.y - hh / 2 + 25); ctx.lineTo(h.x + w / 2 - 3, h.y + hh / 2 - 4);
  ctx.moveTo(h.x + w / 2 - 3, h.y - hh / 2 + 25); ctx.lineTo(h.x - w / 2 + 3, h.y + hh / 2 - 4);
  ctx.globalAlpha = 0.35; ctx.stroke(); ctx.globalAlpha = 1;
  // Roof.
  ctx.fillStyle = h.roof;
  ctx.beginPath();
  ctx.moveTo(h.x - w / 2 - 16, h.y - hh / 2 + 28);
  ctx.lineTo(h.x, h.y - hh / 2 - 42);
  ctx.lineTo(h.x + w / 2 + 16, h.y - hh / 2 + 28);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.16)';
  ctx.beginPath();
  ctx.moveTo(h.x, h.y - hh / 2 - 42);
  ctx.lineTo(h.x + w / 2 + 16, h.y - hh / 2 + 28);
  ctx.lineTo(h.x + 8, h.y - hh / 2 + 28);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(60,35,20,.4)'; ctx.lineWidth = 3;
  for (let i = 1; i < 4; i++) {
    const yy = h.y - hh / 2 - 42 + i * 18;
    const spread = (w / 2 + 16) * (i * 18 / 70);
    ctx.beginPath(); ctx.moveTo(h.x - spread, yy); ctx.lineTo(h.x + spread, yy); ctx.stroke();
  }
  // Chimney + smoke.
  ctx.fillStyle = '#9a8a7a';
  ctx.fillRect(h.x + w * 0.26, h.y - hh / 2 - 34, 17, 30);
  for (let i = 0; i < 3; i++) {
    const ph = (G.time * 0.35 + h.seed + i / 3) % 1;
    ctx.fillStyle = `rgba(240,244,248,${0.4 * (1 - ph)})`;
    ctx.beginPath();
    ctx.arc(h.x + w * 0.26 + 8 + ph * 22, h.y - hh / 2 - 40 - ph * 46, 7 + ph * 11, 0, TAU);
    ctx.fill();
  }
  // Door + warm windows.
  ctx.fillStyle = '#6e4a2a';
  rr(h.x - 15, h.y + hh / 2 - 52, 30, 52, 13); ctx.fill();
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath(); ctx.arc(h.x + 8, h.y + hh / 2 - 26, 3.4, 0, TAU); ctx.fill();
  for (const wx of [h.x - w / 2 + 24, h.x + w / 2 - 24]) {
    if (darkness() > 0.18) {
      const glow = ctx.createRadialGradient(wx, h.y + 11, 3, wx, h.y + 11, 52);
      glow.addColorStop(0, 'rgba(255,205,110,.4)');
      glow.addColorStop(1, 'rgba(255,180,70,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(wx, h.y + 11, 52, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = darkness() > 0.25 ? '#ffca6a' : '#a8c8d8';
    rr(wx - 12, h.y - 2, 24, 26, 4); ctx.fill();
    ctx.strokeStyle = '#8a6540'; ctx.lineWidth = 3; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(wx, h.y - 2); ctx.lineTo(wx, h.y + 24); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(wx - 12, h.y + 11); ctx.lineTo(wx + 12, h.y + 11); ctx.stroke();
    // Flower box under the sill.
    ctx.fillStyle = '#7a5636'; rr(wx - 15, h.y + 25, 30, 9, 3); ctx.fill();
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = ['#e84a7a', '#f6d860', '#ef9db8', '#c9a6e8'][(i + (h.seed | 0)) % 4];
      ctx.beginPath(); ctx.arc(wx - 11 + i * 7.4, h.y + 24, 3.8, 0, TAU); ctx.fill();
    }
  }
  // Lantern beside the door.
  const dlx = h.x + 27, dly = h.y + hh / 2 - 44;
  ctx.strokeStyle = '#4a3a28'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(h.x + 17, dly - 12); ctx.lineTo(dlx, dly - 12); ctx.stroke();
  ctx.fillStyle = '#3a2e20'; rr(dlx - 6, dly - 12, 13, 18, 3); ctx.fill();
  ctx.fillStyle = `rgba(255,214,110,${0.85 + Math.sin(G.time * 9 + h.seed) * 0.15})`;
  rr(dlx - 3.6, dly - 8.6, 7.2, 11, 2); ctx.fill();
}
function drawStall(s) {
  shadow(s.x + 6, s.y + 26, 52, 13, 0.2);
  ctx.fillStyle = '#8a6540';
  ctx.fillRect(s.x - 46, s.y, 92, 30);
  ctx.fillStyle = '#a87c50';
  ctx.fillRect(s.x - 46, s.y, 92, 9);
  const goods = ['#e84a5a', '#f2a03a', '#7ab356', '#c94f8e', '#f6d860'];
  for (let i = 0; i < 7; i++) {
    ctx.fillStyle = goods[i % 5];
    ctx.beginPath(); ctx.arc(s.x - 36 + i * 12, s.y - 4 - (i % 2) * 6, 6.4, 0, TAU); ctx.fill();
  }
  ctx.fillStyle = '#6e4a2a';
  ctx.fillRect(s.x - 50, s.y - 52, 6, 56); ctx.fillRect(s.x + 44, s.y - 52, 6, 56);
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i % 2 ? '#f6eeda' : s.c;
    ctx.beginPath();
    ctx.moveTo(s.x - 56 + i * 19, s.y - 52);
    ctx.lineTo(s.x - 56 + (i + 1) * 19, s.y - 52);
    ctx.lineTo(s.x - 50 + (i + 1) * 19, s.y - 30);
    ctx.lineTo(s.x - 50 + i * 19, s.y - 30);
    ctx.closePath(); ctx.fill();
  }
}
function drawLanternPost(l) {
  shadow(l.x + 3, l.y + 5, 12, 5, 0.2);
  ctx.strokeStyle = '#4a3a28'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(l.x, l.y); ctx.lineTo(l.x, l.y - 62); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(l.x, l.y - 62); ctx.lineTo(l.x + 16, l.y - 62); ctx.stroke();
  const flick = 0.9 + Math.sin(G.time * 9 + l.x) * 0.1;
  ctx.fillStyle = '#3a2e20';
  rr(l.x + 8, l.y - 62, 17, 24, 4); ctx.fill();
  ctx.fillStyle = `rgba(255,205,105,${flick})`;
  rr(l.x + 11, l.y - 58, 11, 16, 3); ctx.fill();
}
function drawShrine(s) {
  const lit = s.lit;
  shadow(s.x, s.y + 34, 78, 20, 0.22);
  // Rune circle.
  ctx.strokeStyle = lit ? 'rgba(255,205,105,.75)' : 'rgba(190,205,215,.4)';
  ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.ellipse(s.x, s.y + 30, 72, 24, 0, 0, TAU); ctx.stroke();
  ctx.strokeStyle = lit ? 'rgba(255,205,105,.4)' : 'rgba(190,205,215,.22)';
  ctx.beginPath(); ctx.ellipse(s.x, s.y + 30, 54, 17, 0, 0, TAU); ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * TAU + G.time * (lit ? 0.25 : 0.05);
    ctx.fillStyle = lit ? '#ffd76a' : '#aebfc9';
    ctx.beginPath();
    ctx.arc(s.x + Math.cos(a) * 72, s.y + 30 + Math.sin(a) * 24, 3.6, 0, TAU);
    ctx.fill();
  }
  // Stone arch.
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#a8a294';
    ctx.fillRect(s.x + side * 46 - 13, s.y - 96, 26, 128);
    ctx.fillStyle = '#8f8a7a';
    ctx.fillRect(s.x + side * 46 + (side > 0 ? 4 : -13), s.y - 96, 9, 128);
    ctx.fillStyle = '#bdb7a6';
    ctx.fillRect(s.x + side * 46 - 17, s.y - 108, 34, 15);
    ctx.fillRect(s.x + side * 46 - 17, s.y + 20, 34, 14);
    ctx.strokeStyle = 'rgba(90,84,68,.5)'; ctx.lineWidth = 2;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(s.x + side * 46 - 13, s.y - 96 + i * 32);
      ctx.lineTo(s.x + side * 46 + 13, s.y - 96 + i * 32);
      ctx.stroke();
    }
  }
  ctx.fillStyle = '#b3ac9a';
  rr(s.x - 72, s.y - 132, 144, 28, 8); ctx.fill();
  ctx.fillStyle = '#c6bfa9';
  rr(s.x - 72, s.y - 132, 144, 11, 6); ctx.fill();
  // Hanging lantern.
  const sway = Math.sin(G.time * 1.6 + s.tier * 2) * 4;
  ctx.strokeStyle = '#4a3a28'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(s.x, s.y - 104); ctx.lineTo(s.x + sway, s.y - 76); ctx.stroke();
  if (lit) {
    const glow = ctx.createRadialGradient(s.x + sway, s.y - 58, 4, s.x + sway, s.y - 58, 120);
    glow.addColorStop(0, 'rgba(255,215,120,.34)');
    glow.addColorStop(1, 'rgba(255,180,70,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(s.x + sway, s.y - 58, 120, 0, TAU); ctx.fill();
  }
  ctx.fillStyle = '#3a2e20';
  rr(s.x + sway - 16, s.y - 78, 32, 42, 7); ctx.fill();
  const flick = 0.88 + Math.sin(G.time * 10 + s.tier * 7) * 0.12;
  ctx.fillStyle = lit ? `rgba(255,214,110,${flick})` : 'rgba(120,140,155,.55)';
  rr(s.x + sway - 11, s.y - 72, 22, 30, 5); ctx.fill();
  if (lit) {
    ctx.fillStyle = '#fff6d8';
    ctx.beginPath(); ctx.arc(s.x + sway, s.y - 57, 6.5, 0, TAU); ctx.fill();
  } else {
    // A faint ember heart waits inside an unlit shrine.
    ctx.fillStyle = `rgba(255,150,70,${0.35 + Math.sin(G.time * 2.4 + s.tier) * 0.2})`;
    ctx.beginPath(); ctx.arc(s.x + sway, s.y - 57, 4.5, 0, TAU); ctx.fill();
  }
  // Moss creeping up the stone + offering bowls at the base.
  ctx.fillStyle = 'rgba(93,143,76,.55)';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(s.x + side * 46 - 6, s.y + 6, 11, 17, 0.2, 0, TAU); ctx.fill();
    ctx.beginPath();
    ctx.ellipse(s.x + side * 46 + 7, s.y - 40, 7, 12, -0.2, 0, TAU); ctx.fill();
  }
  for (const side of [-1, 1]) {
    const bx = s.x + side * 34, by = s.y + 40;
    ctx.fillStyle = '#8f8a7a';
    ctx.beginPath(); ctx.ellipse(bx, by, 15, 6.4, 0, 0, Math.PI); ctx.fill();
    ctx.fillStyle = lit ? '#ffb347' : '#7a8a96';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.arc(bx - 7 + i * 7, by - 2.4, 3.4, 0, TAU); ctx.fill();
    }
  }
  // Prayer ribbons tied under the lintel.
  for (let i = 0; i < 5; i++) {
    const rx = s.x - 48 + i * 24;
    const wave = Math.sin(G.time * 3.4 + i * 1.6 + s.tier) * 4;
    ctx.fillStyle = lit ? ['#e8a83a', '#c94f4f', '#4f7ac9', '#57a05a', '#e8a83a'][i] : '#8a9aa6';
    ctx.beginPath();
    ctx.moveTo(rx - 4.4, s.y - 104);
    ctx.lineTo(rx + 4.4, s.y - 104);
    ctx.lineTo(rx + wave, s.y - 82);
    ctx.closePath(); ctx.fill();
  }
  // Banner flags.
  for (const side of [-1, 1]) {
    const wave = Math.sin(G.time * 3.2 + s.tier + side) * 5;
    ctx.fillStyle = lit ? '#e8a83a' : '#7a8a96';
    ctx.beginPath();
    ctx.moveTo(s.x + side * 60, s.y - 126);
    ctx.lineTo(s.x + side * 60, s.y - 78);
    ctx.lineTo(s.x + side * (86 + wave), s.y - 100);
    ctx.closePath(); ctx.fill();
  }
  // Beacon for the nearest unlit shrine.
  if (!lit && nearestUnlit() === s && G.mode === 'play') {
    const pulse = 0.5 + Math.sin(G.time * 3) * 0.25;
    const beam = ctx.createLinearGradient(0, s.y - 420, 0, s.y - 60);
    beam.addColorStop(0, 'rgba(255,215,120,0)');
    beam.addColorStop(1, `rgba(255,215,120,${0.3 * pulse + 0.12})`);
    ctx.fillStyle = beam;
    ctx.fillRect(s.x - 13, s.y - 420, 26, 360);
    const bobY = s.y - 168 + Math.sin(G.time * 3) * 7;
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.moveTo(s.x, bobY + 16); ctx.lineTo(s.x - 12, bobY - 6); ctx.lineTo(s.x + 12, bobY - 6);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(90,60,10,.7)'; ctx.lineWidth = 2; ctx.stroke();
  }
}

function drawPerson(x, y, cloak, dir, walkPh, isPlayer, name = '') {
  const bob = Math.abs(Math.sin(walkPh)) * 3.4;
  shadow(x, y + 16, 19, 7, 0.24);
  ctx.save();
  ctx.translate(x, y - bob);
  ctx.scale(dir, 1);
  // Legs + boots.
  const legSwing = Math.sin(walkPh) * 9;
  ctx.strokeStyle = '#4a3a4e'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-4, 2); ctx.lineTo(-4 + legSwing, 16); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(5, 2); ctx.lineTo(5 - legSwing, 16); ctx.stroke();
  // Cloak body.
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(-15, 10);
  ctx.quadraticCurveTo(-19, -22, -8, -36);
  ctx.lineTo(10, -36);
  ctx.quadraticCurveTo(19, -20, 15, 10);
  ctx.quadraticCurveTo(0, 16, -15, 10);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.15)';
  ctx.beginPath();
  ctx.moveTo(2, -36); ctx.quadraticCurveTo(15, -20, 13, 8); ctx.lineTo(4, 11);
  ctx.quadraticCurveTo(7, -14, 2, -36);
  ctx.closePath(); ctx.fill();
  // Cloak trim along the hem.
  ctx.strokeStyle = isPlayer ? '#ffd76a' : 'rgba(255,255,255,.4)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-14, 8); ctx.quadraticCurveTo(0, 15, 14, 8);
  ctx.stroke();
  // Belt + satchel.
  ctx.fillStyle = '#6e4a2a'; ctx.fillRect(-13, -10, 27, 6);
  ctx.fillStyle = '#ffd76a'; ctx.fillRect(0, -10, 6, 6);
  ctx.fillStyle = '#8a6540'; rr(-19, -6, 11, 13, 3); ctx.fill();
  // Arm (front) — keeper holds a lantern, villagers gesture.
  const armSwing = Math.sin(walkPh) * 5;
  ctx.strokeStyle = cloak; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.moveTo(9, -28); ctx.lineTo(17, -12 + armSwing * 0.4); ctx.stroke();
  ctx.fillStyle = '#f2c49b';
  ctx.beginPath(); ctx.arc(18, -11 + armSwing * 0.4, 5, 0, TAU); ctx.fill();
  if (isPlayer) {
    // Amber scarf + arrow quiver on the back.
    ctx.fillStyle = '#e8a83a';
    ctx.beginPath(); ctx.ellipse(1, -33, 11, 5.4, 0.15, 0, TAU); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-8, -31); ctx.lineTo(-15 - Math.sin(walkPh) * 2.4, -12); ctx.lineTo(-6, -14);
    ctx.closePath(); ctx.fill();
    ctx.save(); ctx.translate(-13, -24); ctx.rotate(0.5);
    ctx.fillStyle = '#7a4a2e'; rr(-5, -16, 10, 30, 4); ctx.fill();
    ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 2.4;
    for (const ox of [-2.6, 1.4]) {
      ctx.beginPath(); ctx.moveTo(ox, -14); ctx.lineTo(ox, -25); ctx.stroke();
      ctx.fillStyle = '#c94f4f';
      ctx.beginPath(); ctx.moveTo(ox, -25); ctx.lineTo(ox - 3.4, -19); ctx.lineTo(ox + 3.4, -19); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    // Hand lantern, always warmly lit.
    const lx = 24, ly = 2 + armSwing * 0.4;
    const glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, 46);
    glow.addColorStop(0, 'rgba(255,215,120,.5)');
    glow.addColorStop(1, 'rgba(255,180,70,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(lx, ly, 46, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#3a2e20'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(18, -11 + armSwing * 0.4); ctx.lineTo(lx, ly - 12); ctx.stroke();
    ctx.fillStyle = '#3a2e20'; rr(lx - 7, ly - 12, 14, 19, 3); ctx.fill();
    ctx.fillStyle = '#ffd76a'; rr(lx - 4, ly - 8, 8, 12, 2); ctx.fill();
    // Sword on the back / in swing.
    if (player.swingT > 0) {
      const p = 1 - player.swingT / 0.22;
      const a = -2.1 + p * 2.9;
      ctx.save();
      ctx.translate(10, -26); ctx.rotate(a);
      ctx.fillStyle = '#dfe6ee'; ctx.fillRect(0, -3, 46, 6);
      ctx.fillStyle = '#ffd76a'; ctx.fillRect(-3, -7, 5, 14);
      ctx.fillStyle = '#6e4a2a'; ctx.fillRect(-13, -2.6, 10, 5.2);
      ctx.restore();
    } else {
      ctx.save();
      ctx.translate(-12, -30); ctx.rotate(0.7);
      ctx.fillStyle = '#c8ccd4'; ctx.fillRect(0, -2.6, 38, 5.2);
      ctx.fillStyle = '#ffd76a'; ctx.fillRect(-3, -6, 5, 12);
      ctx.restore();
    }
    if (player.torchOn) {
      ctx.strokeStyle = '#6e4a2a'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(-14, -14); ctx.lineTo(-22, -44); ctx.stroke();
      const fl = 1 + Math.sin(G.time * 12) * 0.15;
      ctx.fillStyle = '#ff8c42';
      ctx.beginPath(); ctx.ellipse(-23, -54, 8, 14 * fl, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ffe9a0';
      ctx.beginPath(); ctx.ellipse(-23, -52, 4, 8 * fl, 0, 0, TAU); ctx.fill();
    }
  }
  if (!isPlayer) {
    // Each villager carries the tools of their trade.
    if (name === 'Mira') { // basket of moonpetals
      ctx.fillStyle = '#a87c50'; rr(12, -8, 19, 15, 3); ctx.fill();
      ctx.strokeStyle = '#7a5636'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(21.5, -8, 9, Math.PI, TAU); ctx.stroke();
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = '#c9a6e8';
        ctx.beginPath(); ctx.arc(16 + i * 4.4, -10 - (i % 2) * 3, 3.4, 0, TAU); ctx.fill();
      }
    } else if (name === 'Bram') { // fishing rod over the shoulder
      ctx.strokeStyle = '#6e4a2a'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-8, -18); ctx.quadraticCurveTo(6, -52, 30, -66); ctx.stroke();
      ctx.strokeStyle = 'rgba(240,248,255,.75)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(30, -66); ctx.lineTo(30, -44); ctx.stroke();
      ctx.fillStyle = '#e84a5a';
      ctx.beginPath(); ctx.arc(30, -42, 3.4, 0, TAU); ctx.fill();
    } else if (name === 'Odette') { // tray of berry buns
      ctx.fillStyle = '#8a6540'; rr(8, -16, 30, 5, 2); ctx.fill();
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = '#e8b878';
        ctx.beginPath(); ctx.ellipse(15 + i * 9.4, -19, 5.6, 4.4, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#e84a7a';
        ctx.beginPath(); ctx.arc(15 + i * 9.4, -22.4, 2, 0, TAU); ctx.fill();
      }
    } else if (name === 'Fen') { // ferryman's oar
      ctx.strokeStyle = '#8a6540'; ctx.lineWidth = 4.4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-12, 12); ctx.lineTo(14, -44); ctx.stroke();
      ctx.fillStyle = '#a87c50';
      ctx.beginPath(); ctx.ellipse(17, -50, 5.4, 11, 0.45, 0, TAU); ctx.fill();
    } else if (name === 'Sella') { // rolled map
      ctx.save(); ctx.translate(16, -14); ctx.rotate(0.5);
      ctx.fillStyle = '#f2e4c8'; rr(-5, -17, 10, 34, 5); ctx.fill();
      ctx.strokeStyle = '#c94f4f'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-5, -4); ctx.lineTo(5, -4); ctx.stroke();
      ctx.restore();
    } else if (name === 'Old Tam') { // lampkeeper's lantern on a pole
      ctx.strokeStyle = '#4a3a28'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(14, 12); ctx.lineTo(20, -52); ctx.stroke();
      ctx.fillStyle = '#3a2e20'; rr(13, -68, 15, 19, 3); ctx.fill();
      ctx.fillStyle = '#ffd76a'; rr(16.4, -64, 8.2, 11, 2); ctx.fill();
    }
  }
  // Head + hood.
  ctx.fillStyle = '#f2c49b';
  ctx.beginPath(); ctx.arc(2, -46, 13.5, 0, TAU); ctx.fill();
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.arc(0, -48, 16, Math.PI * 0.95, Math.PI * 2.12);
  ctx.quadraticCurveTo(17, -40, 12, -34);
  ctx.quadraticCurveTo(2, -42, -9, -34);
  ctx.quadraticCurveTo(-16, -40, -15.6, -47);
  ctx.closePath(); ctx.fill();
  // Face.
  ctx.fillStyle = '#3a2a20';
  ctx.beginPath(); ctx.arc(8, -46, 2.1, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#b87a52'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(8, -40, 4, 0.15 * Math.PI, 0.75 * Math.PI); ctx.stroke();
  ctx.fillStyle = 'rgba(240,150,130,.55)';
  ctx.beginPath(); ctx.arc(12, -41, 3.6, 0, TAU); ctx.fill();
  ctx.restore();
  if (name && G.mode !== 'title') {
    ctx.font = '800 14.5px "Trebuchet MS", Verdana, sans-serif';
    const nw = ctx.measureText(name).width + 18;
    ctx.fillStyle = 'rgba(16,28,42,.62)';
    rr(x - nw / 2, y - 92 - bob, nw, 23, 11); ctx.fill();
    ctx.strokeStyle = 'rgba(232,200,130,.5)'; ctx.lineWidth = 1.6;
    rr(x - nw / 2, y - 92 - bob, nw, 23, 11); ctx.stroke();
    text(name, x, y - 80 - bob, 14.5, '#ffffff', 'center', 800);
  }
}

function drawBoatAndPlayer() {
  const blink = player.iframe > 0 && Math.sin(G.time * 26) > 0 && G.mode === 'play' && !SHOT;
  if (player.inBoat || dist(player.x, player.y, boat.x, boat.y) < 700) {
    // The boat itself (also visible moored while the keeper walks).
    ctx.save();
    ctx.translate(boat.x, boat.y);
    const rock = Math.sin(G.time * 1.8) * 0.035;
    ctx.rotate(rock + (player.inBoat ? clamp(angDiff(boat.angle, player.dir > 0 ? 0 : Math.PI), -0.5, 0.5) * 0.4 : 0));
    ctx.scale(player.inBoat ? player.dir : 1, 1);
    shadow(0, 26, 72, 15, 0.25);
    // Hull.
    ctx.fillStyle = '#7a4a2e';
    ctx.beginPath();
    ctx.moveTo(-72, -6);
    ctx.quadraticCurveTo(-58, 26, -18, 30);
    ctx.lineTo(38, 30);
    ctx.quadraticCurveTo(74, 22, 84, -14);
    ctx.quadraticCurveTo(40, 2, -72, -6);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#96603a';
    ctx.beginPath();
    ctx.moveTo(-72, -6);
    ctx.quadraticCurveTo(0, 8, 84, -14);
    ctx.quadraticCurveTo(40, -2, -72, -6);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#5d3a22'; ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(-62 + i * 8, 6 + i * 8);
      ctx.quadraticCurveTo(6, 18 + i * 6, 70 - i * 10, 2 + i * 8);
      ctx.stroke();
    }
    ctx.fillStyle = '#c8a878';
    ctx.fillRect(-46, -2, 34, 7); ctx.fillRect(16, -4, 34, 7);
    // Mast + billowing sail.
    ctx.strokeStyle = '#6e4a2a'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(2, 6); ctx.lineTo(2, -118); ctx.stroke();
    const billow = 26 + Math.sin(G.time * 2.6) * 7 + (player.inBoat ? Math.hypot(boat.vx, boat.vy) * 0.05 : 0);
    ctx.fillStyle = '#f6eeda';
    ctx.beginPath();
    ctx.moveTo(6, -114);
    ctx.quadraticCurveTo(6 + billow + 34, -72, 8, -26);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8a83a';
    ctx.beginPath();
    ctx.moveTo(6, -114);
    ctx.quadraticCurveTo(6 + billow * 0.55 + 18, -78, 7, -52);
    ctx.quadraticCurveTo(6 + billow * 0.3 + 8, -82, 6, -114);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c94f4f';
    ctx.beginPath();
    ctx.moveTo(2, -118); ctx.lineTo(34 + Math.sin(G.time * 6) * 4, -110); ctx.lineTo(2, -102);
    ctx.closePath(); ctx.fill();
    // Lantern emblem painted on the sail.
    const ex = 22 + billow * 0.42, ey = -68;
    ctx.fillStyle = 'rgba(58,46,32,.9)';
    rr(ex - 8, ey - 13, 16, 23, 4); ctx.fill();
    ctx.fillStyle = '#ffb347';
    rr(ex - 5, ey - 9, 10, 15, 3); ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath(); ctx.arc(ex, ey - 1, 3.4, 0, TAU); ctx.fill();
    // Cargo: a crate and a coil of rope aft.
    ctx.fillStyle = '#a87c50'; rr(-58, -16, 24, 20, 3); ctx.fill();
    ctx.strokeStyle = '#7a5636'; ctx.lineWidth = 2.6;
    rr(-58, -16, 24, 20, 3); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-58, -16); ctx.lineTo(-34, 4); ctx.stroke();
    ctx.strokeStyle = '#c8a878'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.ellipse(-24, 2, 11, 5, 0, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(-24, 2, 6.4, 3, 0, 0, TAU); ctx.stroke();
    // Bow foam when under way.
    const boatSpeed = player.inBoat ? Math.hypot(boat.vx, boat.vy) : 0;
    if (boatSpeed > 60) {
      ctx.strokeStyle = 'rgba(240,252,255,.8)'; ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        ctx.globalAlpha = 0.55 - i * 0.15;
        ctx.lineWidth = 3.4 - i * 0.7;
        ctx.beginPath();
        ctx.moveTo(80 + i * 13, 8 + i * 5);
        ctx.quadraticCurveTo(52, 20 + i * 7, 6 - i * 16, 26 + i * 6);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(80 + i * 13, -2 - i * 3);
        ctx.quadraticCurveTo(54, -12 - i * 5, 14 - i * 14, -14 - i * 5);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    // Bow lantern.
    const glow = ctx.createRadialGradient(76, -22, 2, 76, -22, 52);
    glow.addColorStop(0, 'rgba(255,215,120,.55)');
    glow.addColorStop(1, 'rgba(255,180,70,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(76, -22, 52, 0, TAU); ctx.fill();
    ctx.fillStyle = '#3a2e20'; rr(69, -34, 15, 21, 3); ctx.fill();
    ctx.fillStyle = '#ffd76a'; rr(72, -30, 9, 13, 2); ctx.fill();
    ctx.restore();
  }
  if (!blink) {
    if (player.inBoat) {
      drawPerson(boat.x - player.dir * 26, boat.y - 6, '#2e7a8e', player.dir, G.time * 2.2, true);
    } else {
      drawPerson(player.x, player.y, player.hurtT > 0 ? '#c94f5a' : '#2e7a8e',
        player.dir, player.walkPh, true);
    }
  }
}

function drawEnemy(e) {
  const hurt = e.hurtT > 0;
  const bob = Math.sin(e.ph) * 4;
  if (e.type === 'sprite') {
    shadow(e.x, e.y + 14, 20, 7, 0.22);
    ctx.save(); ctx.translate(e.x, e.y - 18 + bob);
    // Thorn wings.
    ctx.fillStyle = hurt ? '#f2a7b8' : '#5d8f4c';
    for (const side of [-1, 1]) {
      const flap = Math.sin(e.ph * 2.4) * 0.5;
      ctx.save(); ctx.rotate(side * (0.5 + flap * 0.4)); ctx.scale(side, 1);
      ctx.beginPath();
      ctx.moveTo(6, -6); ctx.lineTo(34, -20); ctx.lineTo(26, 2); ctx.lineTo(38, 4); ctx.lineTo(10, 10);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = hurt ? '#ffd0da' : '#7a4a9e';
    ctx.beginPath(); ctx.arc(0, 0, 19, 0, TAU); ctx.fill();
    ctx.fillStyle = hurt ? '#fff' : '#8e5ab0';
    ctx.beginPath(); ctx.arc(-5, -7, 11, 0, TAU); ctx.fill();
    // Thorns.
    ctx.strokeStyle = '#3a5d2e'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * TAU + 0.4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 15, Math.sin(a) * 15);
      ctx.lineTo(Math.cos(a) * 26, Math.sin(a) * 26);
      ctx.stroke();
    }
    // Angry eyes.
    ctx.fillStyle = '#ffe9a0';
    ctx.beginPath(); ctx.arc(-7, -3, 4, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(7, -3, 4, 0, TAU); ctx.fill();
    ctx.fillStyle = '#2a1a10';
    const look = clamp((player.x - e.x) / 90, -2, 2);
    ctx.beginPath(); ctx.arc(-7 + look, -3, 1.9, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(7 + look, -3, 1.9, 0, TAU); ctx.fill();
    // Leaf crest + fangs.
    ctx.fillStyle = '#5d8f4c';
    for (const a of [-0.5, 0, 0.5]) {
      ctx.save(); ctx.rotate(a);
      ctx.beginPath(); ctx.ellipse(0, -23, 4.6, 10, 0, 0, TAU); ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#fff';
    for (const fx of [-4.4, 4.4]) {
      ctx.beginPath();
      ctx.moveTo(fx - 2.4, 7); ctx.lineTo(fx + 2.4, 7); ctx.lineTo(fx, 13);
      ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = '#2a1a10'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(-11, -11); ctx.lineTo(-3, -7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(11, -11); ctx.lineTo(3, -7); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 9, 5, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
    ctx.restore();
  } else if (e.type === 'spitter') {
    shadow(e.x, e.y + 15, 25, 8, 0.22);
    ctx.save(); ctx.translate(e.x, e.y);
    ctx.fillStyle = hurt ? '#d8ffb0' : '#5d8a4a';
    ctx.beginPath(); ctx.ellipse(0, -12 + bob * 0.4, 26, 21, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = hurt ? '#fff' : '#6d9a56';
    ctx.beginPath(); ctx.ellipse(-6, -20 + bob * 0.4, 16, 12, 0, 0, TAU); ctx.fill();
    // Aim telegraph: dotted line + swelling sac before a spit.
    if (e.state === 'chase' && e.shootCd < 0.5 && !player.inBoat) {
      ctx.save();
      ctx.setLineDash([4, 9]);
      ctx.strokeStyle = `rgba(158,217,90,${0.35 + (0.5 - e.shootCd) * 0.9})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(e.x + 14, e.y - 26);
      ctx.lineTo(player.x, player.y - 22);
      ctx.stroke();
      ctx.restore();
    }
    // Bulging sac that swells before a spit.
    const swell = e.shootCd < 0.5 ? 1 + (0.5 - e.shootCd) * 1.1 : 1;
    ctx.fillStyle = '#9ed95a';
    ctx.beginPath(); ctx.arc(14, -26 + bob * 0.4, 11 * swell, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(240,255,210,.8)';
    ctx.beginPath(); ctx.arc(10, -30 + bob * 0.4, 4 * swell, 0, TAU); ctx.fill();
    // Reed legs.
    ctx.strokeStyle = '#4a6e3a'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    for (const lx of [-14, 0, 14]) {
      ctx.beginPath(); ctx.moveTo(lx, 2);
      ctx.lineTo(lx + Math.sin(e.ph + lx) * 6, 16);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffe9a0';
    ctx.beginPath(); ctx.arc(-9, -22 + bob * 0.4, 5, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(3, -24 + bob * 0.4, 5, 0, TAU); ctx.fill();
    ctx.fillStyle = '#2a1a10';
    ctx.beginPath(); ctx.arc(-9, -22 + bob * 0.4, 2.3, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(3, -24 + bob * 0.4, 2.3, 0, TAU); ctx.fill();
    ctx.restore();
  } else { // stone brute
    // Charge telegraph: a red lane toward the keeper while it winds up.
    if (e.windup > 0 && !player.inBoat) {
      const a = Math.atan2(player.y - e.y, player.x - e.x);
      ctx.save();
      ctx.translate(e.x, e.y + 6); ctx.rotate(a);
      const lane = ctx.createLinearGradient(0, 0, 330, 0);
      lane.addColorStop(0, 'rgba(232,74,90,.34)');
      lane.addColorStop(1, 'rgba(232,74,90,0)');
      ctx.fillStyle = lane;
      ctx.fillRect(26, -27, 330, 54);
      ctx.strokeStyle = 'rgba(255,120,110,.75)'; ctx.lineWidth = 2.4;
      ctx.setLineDash([10, 8]);
      ctx.strokeRect(26, -27, 330, 54);
      ctx.restore();
    }
    shadow(e.x, e.y + 22, 40, 13, 0.26);
    ctx.save(); ctx.translate(e.x, e.y + Math.sin(e.ph * 0.7) * 2);
    const rock = hurt ? '#d8dce4' : '#8d929c';
    const rockD = hurt ? '#b8bcc4' : '#6e747e';
    // Legs.
    ctx.fillStyle = rockD;
    const step = Math.sin(e.ph * 0.7) * 8;
    rr(-26 + step * 0.4, -6, 19, 30, 6); ctx.fill();
    rr(9 - step * 0.4, -6, 19, 30, 6); ctx.fill();
    // Torso.
    ctx.fillStyle = rock;
    ctx.beginPath();
    ctx.moveTo(-36, -8); ctx.lineTo(-30, -66); ctx.lineTo(28, -72); ctx.lineTo(38, -10);
    ctx.quadraticCurveTo(0, 4, -36, -8);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.18)';
    ctx.beginPath();
    ctx.moveTo(-30, -66); ctx.lineTo(28, -72); ctx.lineTo(18, -38); ctx.lineTo(-18, -34);
    ctx.closePath(); ctx.fill();
    // Moss + glowing core crack.
    ctx.fillStyle = '#5d8f4c';
    ctx.beginPath(); ctx.ellipse(-18, -64, 15, 8, -0.4, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#ffb347'; ctx.lineWidth = 3.4;
    ctx.shadowColor = '#ffb347'; ctx.shadowBlur = 9;
    ctx.beginPath();
    ctx.moveTo(-4, -58); ctx.lineTo(4, -42); ctx.lineTo(-3, -28); ctx.lineTo(6, -14);
    ctx.stroke();
    ctx.shadowBlur = 0;
    // Arms with boulder fists.
    ctx.fillStyle = rockD;
    const swing = Math.sin(e.ph * 0.7) * 7;
    rr(-52, -62 + swing, 19, 52, 9); ctx.fill();
    rr(34, -62 - swing, 19, 52, 9); ctx.fill();
    ctx.fillStyle = rock;
    ctx.beginPath(); ctx.arc(-42, -4 + swing, 17, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(43, -4 - swing, 17, 0, TAU); ctx.fill();
    // Head with ember eyes.
    ctx.fillStyle = rock;
    rr(-17, -96, 35, 30, 8); ctx.fill();
    ctx.fillStyle = '#5d8f4c';
    ctx.beginPath(); ctx.ellipse(0, -95, 18, 7, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffb347';
    ctx.shadowColor = '#ffb347'; ctx.shadowBlur = 8;
    ctx.beginPath(); ctx.arc(-7, -82, 3.6, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(8, -82, 3.6, 0, TAU); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.restore();
  }
  // Health bar when hurt.
  if (e.hp < e.maxHp) {
    const w = e.type === 'brute' ? 74 : 46;
    const y = e.y - (e.type === 'brute' ? 116 : 58);
    ctx.fillStyle = 'rgba(10,20,30,.65)';
    rr(e.x - w / 2, y, w, 8, 4); ctx.fill();
    ctx.fillStyle = '#e84a5a';
    rr(e.x - w / 2 + 1.5, y + 1.5, (w - 3) * clamp(e.hp / e.maxHp, 0, 1), 5, 3); ctx.fill();
  }
}

function drawWildlife(w) {
  shadow(w.x, w.y + 8, w.kind === 'deer' ? 22 : 13, 6, 0.18);
  ctx.save(); ctx.translate(w.x, w.y); ctx.scale(w.dir, 1);
  const hop = Math.abs(Math.sin(w.ph)) * (w.kind === 'rabbit' ? 7 : 2.5);
  ctx.translate(0, -hop);
  if (w.kind === 'rabbit') {
    ctx.fillStyle = '#d8cbb8';
    ctx.beginPath(); ctx.ellipse(0, -8, 15, 10, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(13, -15, 8.5, 0, TAU); ctx.fill();
    ctx.fillStyle = '#c9b8a2';
    ctx.beginPath(); ctx.ellipse(10, -29, 3.6, 11, -0.25, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(16, -29, 3.6, 11, 0.2, 0, TAU); ctx.fill();
    ctx.fillStyle = '#f2d8e0';
    ctx.beginPath(); ctx.ellipse(10, -29, 1.7, 7, -0.25, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(-15, -12, 5.5, 0, TAU); ctx.fill();
    ctx.fillStyle = '#3a2a20';
    ctx.beginPath(); ctx.arc(16, -16, 1.8, 0, TAU); ctx.fill();
  } else {
    ctx.fillStyle = '#b07a4a';
    ctx.beginPath(); ctx.ellipse(0, -22, 27, 15, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#c98f5a';
    ctx.beginPath(); ctx.ellipse(-4, -27, 18, 9, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#f6eeda';
    for (const [sx, sy] of [[-12, -26], [2, -20], [-2, -30]]) {
      ctx.beginPath(); ctx.arc(sx, sy, 3, 0, TAU); ctx.fill();
    }
    ctx.strokeStyle = '#9a6a3e'; ctx.lineWidth = 5.4; ctx.lineCap = 'round';
    const step = Math.sin(w.ph) * 7;
    for (const [lx, ph] of [[-17, 0], [-9, 1], [13, 1], [20, 0]]) {
      ctx.beginPath(); ctx.moveTo(lx, -12);
      ctx.lineTo(lx + (ph ? step : -step), 2);
      ctx.stroke();
    }
    ctx.strokeStyle = '#b07a4a'; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.moveTo(20, -30); ctx.lineTo(33, -46); ctx.stroke();
    ctx.fillStyle = '#b07a4a';
    ctx.beginPath(); ctx.ellipse(38, -49, 11, 8, 0.4, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 3;
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(33, -55);
      ctx.quadraticCurveTo(28 + s * 4, -70, 22 + s * 8, -76);
      ctx.stroke();
      ctx.beginPath(); ctx.moveTo(29 + s * 3, -66); ctx.lineTo(22 + s * 3, -72); ctx.stroke();
    }
    ctx.fillStyle = '#3a2a20';
    ctx.beginPath(); ctx.arc(42, -50, 2.2, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

function drawLightAndWeather(camX, camY) {
  const dark = darkness();
  const sun = Math.sin(G.dayT * TAU);
  // Dawn / dusk warm wash.
  const golden = clamp(1 - Math.abs(sun) * 2.6, 0, 1) * (G.dayT > 0.32 && G.dayT < 0.68 ? 1 : 0.55);
  if (golden > 0.03) {
    ctx.fillStyle = `rgba(255,150,70,${golden * 0.16})`;
    ctx.fillRect(0, 0, VW, VH);
  }
  if (dark > 0.02) {
    ctx.fillStyle = `rgba(10,16,48,${dark})`;
    ctx.fillRect(0, 0, VW, VH);
    // Warm pools of light punched back in.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const pool = (x, y, r, a) => {
      const sx = x - camX, sy = y - camY;
      if (sx < -r || sy < -r || sx > VW + r || sy > VH + r) return;
      const g = ctx.createRadialGradient(sx, sy, 4, sx, sy, r);
      g.addColorStop(0, `rgba(255,205,110,${a})`);
      g.addColorStop(1, 'rgba(255,170,70,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(sx, sy, r, 0, TAU); ctx.fill();
    };
    for (const s of shrines) if (s.lit) pool(s.x, s.y - 58, 265, 0.27);
    for (const l of lanternPosts) pool(l.x + 16, l.y - 50, 105, 0.2);
    for (const c of campfires) pool(c.x, c.y - 22, 155, 0.28);
    for (const h of houses) pool(h.x, h.y, 120, 0.13);
    pool(player.x, player.y - 24, (player.torchOn ? 275 : 130) + blessCount('lamp') * 58, player.torchOn ? 0.3 : 0.2);
    if (player.inBoat) pool(boat.x + 76 * player.dir, boat.y - 22, 150, 0.24);
    ctx.restore();
  }
  // Rain streaks.
  if (G.rainAmt > 0.03) {
    ctx.fillStyle = `rgba(70,90,120,${G.rainAmt * 0.16})`;
    ctx.fillRect(0, 0, VW, VH);
    ctx.strokeStyle = `rgba(200,225,245,${G.rainAmt * 0.55})`;
    ctx.lineWidth = 1.8; ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < 150; i++) {
      const rx = (hash2(i, 7) * (VW + 200) + G.time * 190) % (VW + 200) - 100;
      const ry = (hash2(i, 13) * VH + G.time * 640 * (0.7 + hash2(i, 3) * 0.6)) % VH;
      ctx.moveTo(rx, ry); ctx.lineTo(rx - 7, ry + 24);
    }
    ctx.stroke();
  }
  // Vignette.
  const vg = ctx.createRadialGradient(VW / 2, VH / 2, VH * 0.52, VW / 2, VH / 2, VH * 0.98);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(8,14,28,.34)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, VW, VH);
}

// ---------------------------------------------------------------- HUD
function panel(x, y, w, h, alpha = 0.78) {
  ctx.fillStyle = `rgba(16,28,42,${alpha})`;
  rr(x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(232,200,130,.65)'; ctx.lineWidth = 2;
  rr(x, y, w, h, 14); ctx.stroke();
}
function keyCap(label, x, y) {
  ctx.font = '800 14px "Trebuchet MS", Verdana, sans-serif';
  const w = ctx.measureText(label).width + 16;
  ctx.fillStyle = '#f6eeda';
  rr(x, y - 13, w, 26, 6); ctx.fill();
  ctx.strokeStyle = '#b89c6c'; ctx.lineWidth = 2;
  rr(x, y - 13, w, 26, 6); ctx.stroke();
  text(label, x + w / 2, y + 1, 14, '#4a3a20', 'center', 800);
  return w;
}

function drawHUD() {
  // Hearts + stamina.
  panel(16, 14, 252, 76);
  for (let i = 0; i < player.maxHp / 2; i++) {
    const x = 44 + i * 42, y = 42;
    drawHeart(x, y, 15, 'rgba(255,255,255,.18)');
    const fill = clamp(player.hp - i * 2, 0, 2) / 2;
    if (fill > 0) {
      ctx.save();
      ctx.beginPath(); ctx.rect(x - 18, y - 18, 36 * fill, 36); ctx.clip();
      drawHeart(x, y, 15, '#e84a5a');
      ctx.restore();
    }
  }
  ctx.fillStyle = 'rgba(255,255,255,.16)';
  rr(28, 68, 228, 11, 6); ctx.fill();
  ctx.fillStyle = player.stamina < 22 ? '#e8a83a' : '#7ac95a';
  rr(28, 68, 228 * player.stamina / 100, 11, 6); ctx.fill();

  // Objective tracker (top centre).
  const obj = objective();
  panel(356, 14, 568, 62);
  // Shrine glyph.
  ctx.fillStyle = '#ffd76a';
  rr(382, 30, 20, 30, 5); ctx.fill();
  ctx.fillStyle = '#3a2e20';
  rr(379, 25, 26, 8, 3); ctx.fill();
  text(obj.text, 418, 38, 20.5, '#ffe9b0', 'left', 800);
  let sub = `Shrines relit ${litCount()} / 12`;
  if (obj.target) {
    const d = Math.round(dist(player.x, player.y, obj.target.x, obj.target.y) / 10);
    sub += `   ·   ${d} m`;
    // Direction arrow.
    const a = Math.atan2(obj.target.y - player.y, obj.target.x - player.x);
    ctx.save(); ctx.translate(888, 45); ctx.rotate(a);
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.moveTo(16, 0); ctx.lineTo(-8, -9); ctx.lineTo(-3, 0); ctx.lineTo(-8, 9);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  text(sub, 418, 62, 15, '#c8d8e4', 'left', 700);
  // Twelve lantern pips: gold burns, grey still dreams.
  for (let i = 0; i < 12; i++) {
    const px = 636 + i * 19.5, py = 62;
    ctx.fillStyle = shrines[i].lit ? '#ffd76a' : 'rgba(200,216,228,.32)';
    rr(px - 5.4, py - 8, 10.8, 16, 3.4); ctx.fill();
    if (shrines[i].lit) {
      ctx.fillStyle = '#fff3c4';
      ctx.beginPath(); ctx.arc(px, py, 2.8, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = 'rgba(58,46,32,.85)';
    rr(px - 6.4, py - 11.4, 12.8, 4.4, 2); ctx.fill();
  }
  drawCompass(obj);
  drawMinimap();
  drawClock();

  // Resources (bottom left).
  const inv = player.inv;
  const items = [
    ['wood', inv.wood, '#c98a5a'], ['stone', inv.stone, '#b8bcc4'],
    ['herb', inv.herb, '#c9a6e8'], ['berry', inv.berry, '#f28ab0'],
    ['ember', inv.ember, '#ffb347'], ['arrow', inv.arrow, '#e8dcc0'],
    ['potion', inv.potion, '#a8e8a0'], ['fish', inv.fish || 0, '#a8d8e8'],
  ];
  panel(16, VH - 64, 556, 50);
  items.forEach(([name, count, color], i) => {
    const x = 42 + i * 67, y = VH - 39;
    drawItemIcon(name, x, y, color);
    text(String(count), x + 17, y + 1, 18, '#fff', 'left', 800);
  });

  // Controls hint (bottom right).
  panel(VW - 452, VH - 64, 436, 50, 0.62);
  text('WASD move/sail · SHIFT sprint · SPACE/click sword · F bow', VW - 234, VH - 48, 14.5, '#e8eef4', 'center', 700);
  text('E interact · V fish · C craft · Q quests · N map · M mute', VW - 234, VH - 27, 14.5, '#b8c8d4', 'center', 700);

  // Interact prompt.
  if (G.prompt && G.mode === 'play') {
    ctx.font = '800 19px "Trebuchet MS", Verdana, sans-serif';
    const w = ctx.measureText(G.prompt).width + 44;
    panel(VW / 2 - w / 2, VH - 128, w, 46, 0.86);
    text(G.prompt, VW / 2, VH - 104, 19, '#ffe9b0', 'center', 800);
  }
  // Toasts.
  G.toasts.forEach((t, i) => {
    ctx.globalAlpha = clamp(t.t, 0, 1);
    ctx.font = '700 15.5px "Trebuchet MS", Verdana, sans-serif';
    panel(16, 102 + i * 40, ctx.measureText(t.text).width + 36, 34, 0.72);
    text(t.text, 32, 120 + i * 40, 15.5, t.color, 'left', 700);
    ctx.globalAlpha = 1;
  });
  // Banner.
  if (G.banner) {
    const a = clamp(Math.min(G.banner.t, 3.6 - G.banner.t) * 2.2, 0, 1);
    ctx.globalAlpha = a;
    const grad = ctx.createLinearGradient(0, 112, 0, 208);
    grad.addColorStop(0, 'rgba(16,28,42,0)');
    grad.addColorStop(0.22, 'rgba(16,28,42,.82)');
    grad.addColorStop(0.8, 'rgba(16,28,42,.82)');
    grad.addColorStop(1, 'rgba(16,28,42,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 110, VW, 100);
    ctx.strokeStyle = 'rgba(232,200,130,.8)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(240, 132); ctx.lineTo(VW - 240, 132); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(240, 190); ctx.lineTo(VW - 240, 190); ctx.stroke();
    text(G.banner.title, VW / 2, 154, 37, '#ffe9b0', 'center', 800, 'Georgia, "Times New Roman", serif');
    if (G.banner.sub) text(G.banner.sub, VW / 2, 180, 16.5, '#e8eef4', 'center', 700);
    ctx.globalAlpha = 1;
  }
  if (G.panel === 'blessing') drawBlessingPanel();
  if (G.dialogue) drawDialogue();
  if (G.panel === 'craft') drawCraftPanel();
  if (G.panel === 'quests') drawQuestPanel();
  if (G.panel === 'map') drawMapPanel();
}

function drawItemIcon(name, x, y, color) {
  ctx.save(); ctx.translate(x, y);
  if (name === 'wood') {
    ctx.fillStyle = '#8a5a34'; rr(-11, -5, 22, 10, 5); ctx.fill();
    ctx.fillStyle = '#c98a5a'; ctx.beginPath(); ctx.arc(10, 0, 5, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#8a5a34'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(10, 0, 2.6, 0, TAU); ctx.stroke();
  } else if (name === 'stone') {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-11, 7); ctx.lineTo(-6, -7); ctx.lineTo(5, -10); ctx.lineTo(12, 6);
    ctx.closePath(); ctx.fill();
  } else if (name === 'herb') {
    ctx.strokeStyle = '#5d8f4c'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(0, 10); ctx.lineTo(0, -4); ctx.stroke();
    ctx.fillStyle = color;
    for (const [ox, oy] of [[-6, -7], [6, -7], [0, -12]]) {
      ctx.beginPath(); ctx.arc(ox, oy, 4.6, 0, TAU); ctx.fill();
    }
  } else if (name === 'berry') {
    ctx.fillStyle = color;
    for (const [ox, oy] of [[-6, 3], [6, 3], [0, -5]]) {
      ctx.beginPath(); ctx.arc(ox, oy, 6, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = '#5d8f4c';
    ctx.beginPath(); ctx.ellipse(2, -12, 6, 3.4, 0.5, 0, TAU); ctx.fill();
  } else if (name === 'ember') {
    ctx.fillStyle = 'rgba(255,170,60,.4)';
    ctx.beginPath(); ctx.arc(0, 0, 13, 0, TAU); ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(0, 0, 7, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath(); ctx.arc(-2, -2, 2.8, 0, TAU); ctx.fill();
  } else if (name === 'arrow') {
    ctx.strokeStyle = color; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-10, 9); ctx.lineTo(8, -9); ctx.stroke();
    ctx.fillStyle = '#c8ccd4';
    ctx.beginPath(); ctx.moveTo(13, -13); ctx.lineTo(4, -11); ctx.lineTo(11, -4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c94f4f';
    ctx.beginPath(); ctx.moveTo(-10, 9); ctx.lineTo(-13, 2); ctx.lineTo(-6, 5); ctx.lineTo(-3, 12); ctx.closePath(); ctx.fill();
  } else if (name === 'fish') {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.ellipse(0, 0, 12, 6.4, 0, 0, TAU); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-10, 0); ctx.lineTo(-17, -7); ctx.lineTo(-17, 7);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#20303e';
    ctx.beginPath(); ctx.arc(6.4, -1.6, 1.9, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(32,48,62,.55)'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(2, 0, 5.4, -1.1, 1.1); ctx.stroke();
  } else { // potion
    ctx.fillStyle = '#a8d8e8'; rr(-4, -13, 8, 7, 2); ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(0, 4, 10, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    ctx.beginPath(); ctx.arc(-3.4, 0, 3.2, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

function drawCompass(obj) {
  const x = 356, y = 84, w = 568, h = 27;
  panel(x, y, w, h, 0.66);
  ctx.save();
  rr(x + 4, y + 3, w - 8, h - 6, 9); ctx.clip();
  const bearing = Math.atan2(Math.cos(player.face), -Math.sin(player.face));
  const pxPerRad = 300;
  const cx = x + w / 2;
  ctx.strokeStyle = 'rgba(200,216,228,.5)'; ctx.lineWidth = 2;
  for (let d = -90; d <= 90; d += 15) {
    const tx = cx + d * Math.PI / 180 * pxPerRad;
    ctx.beginPath();
    ctx.moveTo(tx, y + h - 4);
    ctx.lineTo(tx, y + h - (d % 45 === 0 ? 11 : 7));
    ctx.stroke();
  }
  const cardinals = [[0, 'N'], [Math.PI / 2, 'E'], [Math.PI, 'S'], [-Math.PI / 2, 'W'],
    [Math.PI / 4, 'NE'], [3 * Math.PI / 4, 'SE'], [-3 * Math.PI / 4, 'SW'], [-Math.PI / 4, 'NW']];
  for (const [a, label] of cardinals) {
    const off = angDiff(a, bearing) * pxPerRad;
    if (Math.abs(off) > w / 2 - 22) continue;
    text(label, cx + off, y + 12, label.length === 1 ? 15 : 11.5,
      label === 'N' ? '#ffd76a' : '#e8eef4', 'center', 800);
  }
  if (obj && obj.target) {
    const ta = Math.atan2(obj.target.x - player.x, -(obj.target.y - player.y));
    const off = clamp(angDiff(ta, bearing) * pxPerRad, -w / 2 + 18, w / 2 - 18);
    ctx.fillStyle = '#ffd76a';
    ctx.save(); ctx.translate(cx + off, y + h / 2); ctx.rotate(Math.PI / 4);
    ctx.fillRect(-5.4, -5.4, 10.8, 10.8);
    ctx.restore();
  }
  ctx.restore();
  ctx.fillStyle = '#ffe9b0';
  ctx.beginPath();
  ctx.moveTo(cx, y + h + 1); ctx.lineTo(cx - 7, y + h - 8); ctx.lineTo(cx + 7, y + h - 8);
  ctx.closePath(); ctx.fill();
}

function drawMinimap() {
  const mw = 238, mh = 174, x = VW - mw - 16, y = 14;
  panel(x - 6, y - 6, mw + 12, mh + 12, 0.85);
  ctx.save();
  rr(x, y, mw, mh, 9); ctx.clip();
  ctx.drawImage(terrain, x, y, mw, mh);
  ctx.fillStyle = `rgba(10,16,48,${darkness() * 0.55})`;
  ctx.fillRect(x, y, mw, mh);
  const px = wx => x + wx / WORLD_W * mw;
  const py = wy => y + wy / WORLD_H * mh;
  for (const s of shrines) {
    ctx.fillStyle = s.lit ? '#ffd76a' : 'rgba(220,230,238,.85)';
    ctx.beginPath(); ctx.arc(px(s.x), py(s.y), s.lit ? 5 : 3.8, 0, TAU); ctx.fill();
    if (s.lit) {
      ctx.strokeStyle = 'rgba(255,215,106,.8)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(px(s.x), py(s.y), 8.4, 0, TAU); ctx.stroke();
    }
  }
  const target = objective().target;
  if (target && Math.sin(G.time * 4) > -0.2) {
    ctx.strokeStyle = '#ffe9b0'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(px(target.x), py(target.y), 10.5, 0, TAU); ctx.stroke();
  }
  // Player arrow.
  ctx.save();
  ctx.translate(px(player.x), py(player.y));
  ctx.rotate(Math.atan2(Math.sin(player.face), Math.cos(player.face)));
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = '#2e7a8e'; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(9, 0); ctx.lineTo(-6, -6); ctx.lineTo(-3, 0); ctx.lineTo(-6, 6);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.restore();
  text('N', x + mw - 13, y + 15, 14, '#fff', 'center', 800);
}

function drawClock() {
  const x = VW - 238 - 16 - 58, y = 14;
  panel(x, y, 46, 62, 0.78);
  const cx = x + 23, cy = y + 27;
  ctx.strokeStyle = 'rgba(200,216,228,.6)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, 15, Math.PI, TAU); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - 17, cy); ctx.lineTo(cx + 17, cy); ctx.stroke();
  const a = Math.PI + G.dayT * TAU; // dawn left → noon top → dusk right → midnight below
  const sx = cx + Math.cos(a) * 15, sy = cy + Math.sin(a) * 15;
  const night = darkness() > 0.42;
  ctx.fillStyle = night ? '#e8eef8' : '#ffd76a';
  ctx.beginPath(); ctx.arc(sx, sy, 6, 0, TAU); ctx.fill();
  if (night) {
    ctx.fillStyle = 'rgba(16,28,42,.9)';
    ctx.beginPath(); ctx.arc(sx + 3, sy - 2, 5, 0, TAU); ctx.fill();
  }
  const label = G.dayT < 0.06 || G.dayT > 0.94 ? 'Dawn' : G.dayT < 0.38 ? 'Day'
    : G.dayT < 0.58 ? 'Dusk' : 'Night';
  text(label, cx, y + 53, 12.5, '#c8d8e4', 'center', 700);
}

function drawDialogue() {
  const d = G.dialogue;
  panel(190, VH - 218, 900, 104, 0.9);
  text(d.name, 226, VH - 192, 19, '#ffd76a', 'left', 800);
  // Word wrap.
  ctx.font = '600 18px "Trebuchet MS", Verdana, sans-serif';
  const words = d.text.split(' ');
  let line = '', ly = VH - 162;
  for (const w of words) {
    if (ctx.measureText(line + w).width > 820) {
      text(line, 226, ly, 18, '#f2f5f8', 'left', 600);
      line = ''; ly += 26;
    }
    line += w + ' ';
  }
  if (line) text(line, 226, ly, 18, '#f2f5f8', 'left', 600);
}

function drawBlessingPanel() {
  if (!G.blessingChoices) return;
  const x = VW - 392, y = 206, w = 376, h = 438;
  panel(x, y, w, h, 0.94);
  text('Shrine Blessing', x + 26, y + 36, 25, '#ffe9b0', 'left', 800, 'Georgia, serif');
  text('choose 1–3', x + w - 26, y + 36, 14, '#b8c8d4', 'right', 700);
  text('The lantern light settles on you. Pick one:', x + 26, y + 64, 14.5, '#c8d8e4', 'left', 700);
  blessingCards = [];
  G.blessingChoices.forEach((b, i) => {
    const cy = y + 84 + i * 116;
    const hover = mouse.x > x + 18 && mouse.x < x + w - 18 && mouse.y > cy && mouse.y < cy + 104;
    ctx.fillStyle = hover ? 'rgba(255,215,120,.22)' : 'rgba(255,233,176,.1)';
    rr(x + 18, cy, w - 36, 104, 12); ctx.fill();
    ctx.strokeStyle = hover ? '#ffd76a' : 'rgba(232,200,130,.55)'; ctx.lineWidth = 2;
    rr(x + 18, cy, w - 36, 104, 12); ctx.stroke();
    // Glyph medallion.
    ctx.fillStyle = 'rgba(255,215,120,.2)';
    ctx.beginPath(); ctx.arc(x + 62, cy + 52, 31, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#e8c882'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x + 62, cy + 52, 31, 0, TAU); ctx.stroke();
    text(b.glyph, x + 62, cy + 54, 30, '#ffd76a', 'center', 800);
    keyCap(String(i + 1), x + 106, cy + 30);
    const owned = blessCount(b.id);
    text(b.name + (owned ? `  ×${owned}` : ''), x + 142, cy + 31, 18.5, '#ffffff', 'left', 800);
    text(b.desc, x + 106, cy + 62, 14.5, '#c8d8e4', 'left', 700);
    text(owned ? 'Stacks with your current blessing' : 'New blessing', x + 106, cy + 84, 13, '#9ab0be', 'left', 700);
    blessingCards.push({ x: x + 18, y: cy, w: w - 36, h: 104 });
  });
}

function drawCraftPanel() {
  const x = VW - 392, y = 210, w = 360, h = 330;
  panel(x, y, w, h, 0.92);
  text('Crafting', x + 26, y + 36, 25, '#ffe9b0', 'left', 800, 'Georgia, serif');
  text('press 1–4 · C to close', x + w - 26, y + 36, 14, '#b8c8d4', 'right', 700);
  RECIPES.forEach((r, i) => {
    const ry = y + 82 + i * 60;
    const afford = Object.entries(r.cost).every(([k, v]) => player.inv[k] >= v)
      && !(i === 2 && player.torch);
    ctx.fillStyle = afford ? 'rgba(255,233,176,.13)' : 'rgba(255,255,255,.05)';
    rr(x + 18, ry - 24, w - 36, 50, 10); ctx.fill();
    keyCap(r.key, x + 30, ry + 1);
    text(i === 2 && player.torch ? 'Ember Torch (carried)' : r.name, x + 76, ry - 6, 18, afford ? '#fff' : '#9ab0be', 'left', 800);
    const costStr = Object.entries(r.cost)
      .map(([k, v]) => `${v} ${k} (have ${player.inv[k]})`).join('  ·  ');
    text(costStr, x + 76, ry + 16, 14, afford ? '#c8d8e4' : '#e8a0a0', 'left', 700);
  });
  text('Chop trees & mine rocks with your sword.', x + 26, y + h - 24, 14.5, '#b8c8d4', 'left', 700);
}

function questLines() {
  const lines = [
    [`Relight the twelve shrines`, `${litCount()} / 12 lit`, litCount() === 12],
  ];
  if (G.quests.herbs === 1) lines.push(['Five Moonpetals (Mira)', `${Math.min(player.inv.herb, 5)} / 5 herbs gathered`, player.inv.herb >= 5]);
  if (G.quests.herbs === 2) lines.push(['Five Moonpetals (Mira)', 'Complete — potions & arrows earned', true]);
  if (G.quests.sprites === 1) lines.push(['Sprites in the Nets (Bram)', `${Math.min(G.quests.spriteKills, 6)} / 6 sprites cleared`, G.quests.spriteKills >= 6]);
  if (G.quests.sprites === 2) lines.push(['Sprites in the Nets (Bram)', 'Complete — 6 embers earned', true]);
  if (G.quests.herbs === 0 || G.quests.sprites === 0)
    lines.push(['Village folk need help', 'Talk to Mira and Bram in the harbour village', false]);
  lines.push(['Hidden treasure chests', `${G.stats.chests} / 6 found — they sparkle in far corners`, G.stats.chests === 6]);
  const owned = BLESSINGS.filter(b => blessCount(b.id) > 0)
    .map(b => `${b.name}${blessCount(b.id) > 1 ? ' ×' + blessCount(b.id) : ''}`);
  lines.push(['Shrine blessings', owned.length ? owned.join(' · ') : 'Relight a shrine to choose your first', owned.length >= 12]);
  lines.push(['Lantern trout', `${G.stats.fish} caught — V by the water, H to eat`, false]);
  return lines;
}
function drawQuestPanel() {
  const x = 16, y = 210, w = 420;
  const lines = questLines();
  panel(x, y, w, 84 + lines.length * 58, 0.92);
  text('Quest Log', x + 26, y + 36, 25, '#ffe9b0', 'left', 800, 'Georgia, serif');
  text('Q to close', x + w - 26, y + 36, 14, '#b8c8d4', 'right', 700);
  lines.forEach(([title, sub, done], i) => {
    const ly = y + 86 + i * 58;
    ctx.fillStyle = done ? '#7ac95a' : '#ffd76a';
    ctx.beginPath(); ctx.arc(x + 34, ly - 6, 9, 0, TAU); ctx.fill();
    text(done ? '✓' : '!', x + 34, ly - 5, 14, '#20301c', 'center', 900);
    text(title, x + 56, ly - 10, 17.5, '#fff', 'left', 800);
    text(sub, x + 56, ly + 13, 14.5, '#c8d8e4', 'left', 700);
  });
}

function drawMapPanel() {
  const w = 920, h = 600, x = VW / 2 - w / 2, y = 52;
  panel(x, y, w, h, 0.94);
  text('Lanternfall Isle', VW / 2, y + 36, 28, '#ffe9b0', 'center', 800, 'Georgia, serif');
  text('N to close', x + w - 30, y + 36, 14, '#b8c8d4', 'right', 700);
  const mx = x + 36, my = y + 62, mw = w - 72, mh = h - 108;
  ctx.save();
  rr(mx, my, mw, mh, 12); ctx.clip();
  ctx.drawImage(terrain, mx, my, mw, mh);
  const px = wx => mx + wx / WORLD_W * mw;
  const py = wy => my + wy / WORLD_H * mh;
  // Zone labels.
  const zones = [
    ['Harbour Village', 1000, 1830], ['Autumn Grove', 1150, 640], ['Pinewood', 2050, 760],
    ['Snowpeak', 3380, 500], ['Highlands', 3050, 1180], ['Meadow', 2620, 1900],
    ['Marsh', 3250, 2280], ['Southwood', 2100, 2760], ['Duskfall Cape', 620, 1300],
    ['Lantern Lake', 1780, 2180],
  ];
  for (const [name, zx, zy] of zones) text(name, px(zx), py(zy), 15, 'rgba(255,255,255,.92)', 'center', 800);
  for (const s of shrines) {
    ctx.fillStyle = s.lit ? '#ffd76a' : 'rgba(235,242,248,.9)';
    ctx.beginPath(); ctx.arc(px(s.x), py(s.y), 7, 0, TAU); ctx.fill();
    ctx.strokeStyle = s.lit ? '#b87a1a' : '#5a6e7a'; ctx.lineWidth = 2.2; ctx.stroke();
    if (s.lit) {
      ctx.strokeStyle = 'rgba(255,215,106,.75)';
      ctx.beginPath(); ctx.arc(px(s.x), py(s.y), 12, 0, TAU); ctx.stroke();
    }
  }
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = '#2e7a8e'; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.arc(px(player.x), py(player.y), 8, 0, TAU); ctx.fill(); ctx.stroke();
  text('you', px(player.x), py(player.y) - 20, 14, '#fff', 'center', 800);
  ctx.restore();
  text(`Gold shrines burn again (${litCount()}/12) · grey shrines still dream`,
    VW / 2, y + h - 24, 15.5, '#c8d8e4', 'center', 700);
}

// ---------------------------------------------------------------- overlays
let titleButtons = [];
function drawTitle() {
  ctx.fillStyle = 'rgba(10,20,38,.44)';
  ctx.fillRect(0, 0, VW, VH);
  const grad = ctx.createLinearGradient(0, 0, 0, VH);
  grad.addColorStop(0, 'rgba(10,20,38,.55)');
  grad.addColorStop(0.45, 'rgba(10,20,38,0)');
  grad.addColorStop(1, 'rgba(10,20,38,.72)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VW, VH);
  // A garland of paper lanterns strung across the top of the vista.
  for (let i = 0; i < 13; i++) {
    const lx = 70 + i * 95;
    const ly = 34 + Math.sin(i / 12 * Math.PI) * 30 + Math.sin(G.time * 1.7 + i * 1.9) * 3.4;
    ctx.strokeStyle = 'rgba(20,30,44,.75)'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(lx - 47, ly - 26); ctx.quadraticCurveTo(lx, ly - 12, lx + 47, ly - 26); ctx.stroke();
    const cols = ['#ffb347', '#e84a7a', '#4f7ac9', '#57a05a', '#ffd76a'];
    const glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, 44);
    glow.addColorStop(0, 'rgba(255,205,110,.42)');
    glow.addColorStop(1, 'rgba(255,180,70,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(lx, ly, 44, 0, TAU); ctx.fill();
    ctx.fillStyle = cols[i % 5];
    ctx.beginPath(); ctx.ellipse(lx, ly, 15, 18, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(90,50,20,.45)'; ctx.lineWidth = 1.8;
    for (const ox of [-8, 0, 8]) {
      ctx.beginPath(); ctx.ellipse(lx + ox * 0.55, ly, 6.4, 17, 0, 0, TAU); ctx.stroke();
    }
    ctx.fillStyle = '#3a2e20';
    rr(lx - 6, ly - 21, 12, 5, 2); ctx.fill();
    rr(lx - 6, ly + 16, 12, 5, 2); ctx.fill();
  }
  // Fireflies drifting over the title vista.
  for (let i = 0; i < 34; i++) {
    const fx = (hash2(i, 41) * VW + Math.sin(G.time * 0.6 + i * 2.4) * 26 + VW) % VW;
    const fy = 260 + hash2(i, 53) * 400 + Math.cos(G.time * 0.8 + i * 1.7) * 15;
    ctx.globalAlpha = 0.35 + Math.abs(Math.sin(G.time * 1.8 + i * 2.1)) * 0.6;
    ctx.fillStyle = '#e8ffa8';
    ctx.beginPath(); ctx.arc(fx, fy, 2.8, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;
  text('LANTERNFALL ISLE', VW / 2, 128, 76, '#ffe9b0', 'center', 800, 'Georgia, "Times New Roman", serif');
  text('Relight 12 Shrines by Boat, Bow & Blade', VW / 2, 180, 30, '#ffffff', 'center', 700, 'Georgia, serif');
  for (let i = 0; i < 12; i++) {
    const px = VW / 2 - 121 + i * 22;
    ctx.fillStyle = '#ffd76a';
    rr(px - 6, 196, 12, 17, 3.6); ctx.fill();
    ctx.fillStyle = '#3a2e20';
    rr(px - 7, 192.4, 14, 5, 2); ctx.fill();
  }
  text('Sail the lake, roam eight biomes, fight thorn sprites and stone brutes,',
    VW / 2, 234, 19, '#e8eef4', 'center', 600);
  text('choose a blessing at every shrine, hunt six hidden chests, fish the dock.',
    VW / 2, 260, 19, '#e8eef4', 'center', 600);
  titleButtons = [];
  const save = loadSave();
  const mkBtn = (label, y, action) => {
    const w = 340, x = VW / 2 - w / 2;
    const hover = mouse.x > x && mouse.x < x + w && mouse.y > y && mouse.y < y + 58;
    ctx.fillStyle = hover ? 'rgba(232,168,58,.95)' : 'rgba(16,28,42,.88)';
    rr(x, y, w, 58, 14); ctx.fill();
    ctx.strokeStyle = '#e8c882'; ctx.lineWidth = 2.4;
    rr(x, y, w, 58, 14); ctx.stroke();
    text(label, VW / 2, y + 30, 23, hover ? '#3a2a10' : '#ffe9b0', 'center', 800);
    titleButtons.push({ x, y, w, h: 58, action });
  };
  if (save && save.lit.some(Boolean)) {
    mkBtn(`Continue — ${save.lit.filter(Boolean).length}/12 shrines lit`, 300, 'continue');
    mkBtn('New Game', 372, 'new');
  } else {
    mkBtn('Set Sail  (Enter)', 300, 'new');
  }
  panel(VW / 2 - 430, 468, 860, 150, 0.8);
  const controls = [
    ['WASD', 'move / sail'], ['E', 'board · talk · relight'], ['SPACE / click', 'sword'],
    ['F / right-click', 'bow'], ['SHIFT', 'sprint'], ['C', 'craft'],
    ['Q', 'quests'], ['N', 'map'], ['V / H', 'fish / eat fish'],
  ];
  controls.forEach(([k, what], i) => {
    const cx = VW / 2 - 396 + (i % 3) * 288;
    const cy = 502 + Math.floor(i / 3) * 44;
    const w = keyCap(k, cx, cy);
    text(what, cx + w + 12, cy + 1, 16.5, '#e8eef4', 'left', 700);
  });
  text('Your first shrine waits across the water — thirty seconds by boat.',
    VW / 2, 656, 17, '#ffd76a', 'center', 700);
}
function drawPause() {
  ctx.fillStyle = 'rgba(10,20,38,.62)';
  ctx.fillRect(0, 0, VW, VH);
  text('Paused', VW / 2, 280, 54, '#ffe9b0', 'center', 800, 'Georgia, serif');
  text(`Shrines relit ${litCount()} / 12   ·   ${fmtTime(G.playTime)} on the island`,
    VW / 2, 336, 20, '#e8eef4', 'center', 700);
  text('P / Esc to resume · M sound on/off', VW / 2, 386, 18, '#b8c8d4', 'center', 700);
}
function fmtTime(sec) {
  const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}
function drawWin() {
  ctx.fillStyle = 'rgba(10,24,40,.66)';
  ctx.fillRect(0, 0, VW, VH);
  text('THE ISLE BURNS BRIGHT', VW / 2, 168, 58, '#ffe9b0', 'center', 800, 'Georgia, serif');
  text('All twelve lantern shrines relit — Lanternfall is itself again.',
    VW / 2, 222, 21, '#ffffff', 'center', 700);
  const score = 12000 + G.stats.felled * 25 + G.stats.gathered * 5 + G.stats.crafted * 15
    + G.stats.chests * 220 + G.stats.fish * 30
    - Math.floor(G.playTime) - G.stats.deaths * 150;
  panel(VW / 2 - 280, 246, 560, 316, 0.9);
  const rows = [
    ['Time on the island', fmtTime(G.playTime)],
    ['Foes felled', String(G.stats.felled)],
    ['Items gathered', String(G.stats.gathered)],
    ['Things crafted', String(G.stats.crafted)],
    ['Treasure chests found', `${G.stats.chests} / 6`],
    ['Lantern trout caught', String(G.stats.fish)],
    ['Times the lanterns carried you home', String(G.stats.deaths)],
    ['Keeper score', String(Math.max(0, score))],
  ];
  rows.forEach(([k, v], i) => {
    const y = 284 + i * 37;
    const last = i === rows.length - 1;
    text(k, VW / 2 - 240, y, last ? 20 : 17.5, last ? '#ffd76a' : '#c8d8e4', 'left', last ? 800 : 700);
    text(v, VW / 2 + 240, y, last ? 24 : 18, last ? '#ffe9b0' : '#fff', 'right', 800);
  });
  text('Press Enter or click to play again', VW / 2, 600, 20, '#ffd76a', 'center', 800);
}
function drawDead() {
  ctx.fillStyle = `rgba(24,8,20,${clamp(1 - G.deadT / 2.4, 0, 0.72)})`;
  ctx.fillRect(0, 0, VW, VH);
  text('The dark takes you…', VW / 2, 330, 46, '#f2c8d8', 'center', 800, 'Georgia, serif');
  text('but the lit shrines remember the way home', VW / 2, 382, 19, '#e8eef4', 'center', 700);
}

function render() {
  drawWorld();
  if (G.mode === 'title') { drawTitle(); return; }
  drawHUD();
  if (G.mode === 'pause') drawPause();
  if (G.mode === 'win') drawWin();
  if (G.mode === 'dead') drawDead();
}

// ---------------------------------------------------------------- flow
function startGame(continueSave) {
  initAudio();
  if (continueSave) {
    const s = loadSave();
    if (s) applySave(s);
  } else {
    resetGame();
  }
  G.mode = 'play';
  G.started = true;
  G.cam.x = player.x; G.cam.y = player.y;
  if (litCount() === 0) {
    banner('The Islet of First Light', 'Press E to board your boat — the first shrine waits across the water');
  } else {
    banner('Welcome back, keeper', `${litCount()} of 12 shrines burn bright`);
  }
  updatePrompt();
}
function handleFlowInput() {
  if (G.mode === 'title') {
    if (hit('enter')) {
      const s = loadSave();
      startGame(!!(s && s.lit.some(Boolean)));
    }
    if (hit('mouse0')) {
      for (const b of titleButtons) {
        if (mouse.x > b.x && mouse.x < b.x + b.w && mouse.y > b.y && mouse.y < b.y + b.h) {
          startGame(b.action === 'continue');
        }
      }
    }
  } else if (G.mode === 'pause') {
    if (hit('p', 'escape', 'enter')) G.mode = 'play';
    if (hit('m')) { setMuted(!isMuted()); }
  } else if (G.mode === 'win') {
    if (hit('enter', 'mouse0')) { resetGame(); G.mode = 'title'; }
  }
}

// ---------------------------------------------------------------- screenshots
// ?shot=sail|village|battle|night stages a real in-game frame deterministically.
function stageShot(name) {
  G.mode = 'play';
  G.started = true;
  G.weather = 'clear'; G.rainAmt = 0;
  if (name === 'sail') {
    // Core mechanism, happening: sailing at golden hour toward the glowing
    // first shrine, wake trailing, objective + prompt on screen.
    G.dayT = 0.43;
    player.inBoat = true;
    boat.x = 1512; boat.y = 1938; boat.vx = 300; boat.vy = -52;
    boat.angle = Math.atan2(boat.vy, boat.vx);
    player.x = boat.x; player.y = boat.y; player.dir = 1; player.face = 0;
    G.cam.x = 1618; G.cam.y = 1836;
    for (let i = 0; i < 46; i++) {
      const t = i / 46;
      particles.push({
        x: boat.x - 50 - t * 215 + Math.sin(t * 9) * 15 * t,
        y: boat.y + 24 + t * 30 + (hash2(i, 5) - 0.5) * 26 * t,
        vx: 0, vy: 0, t: 1.4, maxT: 1.4, size: 2.4 + t * 5,
        color: 'rgba(230,248,255,.34)', grav: 0,
      });
    }
    birds.forEach((b, i) => {
      b.x = 1890 + i * 62; b.y = 1752 + (i % 3) * 56; b.ph = i * 1.37;
    });
    for (let i = 0; i < 30; i++) {
      const t = i / 30;
      particles.push({
        x: boat.x - 66 - t * 260 + (hash2(i, 9) - 0.5) * (20 + t * 74),
        y: boat.y + 30 + t * 38 + (hash2(i, 11) - 0.5) * 20,
        vx: 0, vy: 0, t: 1.4, maxT: 1.4, size: 2 + t * 4,
        color: 'rgba(255,255,255,.5)', grav: 0,
      });
    }
    banner('Sail to the First Shrine', 'E to board · WASD to sail · E to step ashore and relight it');
    G.prompt = 'WASD sail  ·  E step ashore at the shrine islet';
    toast('Quest: Relight the twelve shrines', '#ffe9b0');
  } else if (name === 'village') {
    G.dayT = 0.17;
    player.x = 1012; player.y = 1962; player.dir = -1; player.face = Math.PI;
    boat.x = 1470; boat.y = 1980;
    G.cam.x = 1020; G.cam.y = 1935;
    const mira = npcs[0];
    mira.x = 928; mira.y = 1986; mira.dir = 1;
    npcs[1].x = 1146; npcs[1].y = 1962; npcs[1].dir = -1;   // Bram, rod over shoulder
    npcs[2].x = 888; npcs[2].y = 2058;                      // Odette with her bun tray
    npcs[3].x = 1224; npcs[3].y = 2052; npcs[3].dir = -1;   // Fen the ferryman, oar in hand
    npcs[4].x = 1048; npcs[4].y = 1904;                     // Sella with her map
    npcs[5].x = 1072; npcs[5].y = 2078;                     // Old Tam and his lamp pole
    G.quests.herbs = 1;
    player.inv.herb = 3;
    shrines[0].lit = true; shrines[1].lit = true;
    G.dialogue = {
      name: 'Mira the herbalist',
      text: 'Keeper! Moonpetal herbs — five of them, from the sweet grass. I will brew you a potion and fletch arrows in thanks. (3 / 5 gathered)',
      t: 99,
    };
    G.prompt = '';
  } else if (name === 'battle') {
    G.dayT = 0.3;
    shrines[0].lit = shrines[1].lit = shrines[2].lit = true;
    const s = shrines[3]; // Autumn Shrine
    player.x = s.x - 30; player.y = s.y + 128; player.dir = 1; player.face = -0.5;
    player.swingT = 0.12; player.hp = 8;
    player.inv.arrow = 14; player.inv.ember = 5;
    boat.x = 1470; boat.y = 1980;
    G.cam.x = s.x - 118; G.cam.y = s.y + 96;
    enemies = enemies.filter(e => dist(e.x, e.y, s.x, s.y) > 520);
    const spots = [
      ['sprite', s.x + 92, s.y + 66], ['sprite', s.x + 138, s.y + 150],
      ['sprite', s.x - 128, s.y + 92], ['spitter', s.x + 196, s.y + 30],
      ['brute', s.x + 196, s.y + 212],
    ];
    for (const [type, x, y] of spots) {
      spawnEnemy(type, x, y, 4);
      const e = enemies[enemies.length - 1];
      e.state = 'chase'; e.hp = Math.ceil(e.maxHp * 0.62);
      if (type === 'brute') e.windup = 0.5;      // charge lane showing
      if (type === 'spitter') e.shootCd = 0.32;  // aim line + swollen sac
    }
    G.blessings = { blade: 1 };
    player.inv.fish = 2;
    arrows.push({ x: player.x + 120, y: player.y - 64, vx: 700, vy: -260, t: 1 });
    arrows.push({ x: player.x + 64, y: player.y - 44, vx: 700, vy: -260, t: 1 });
    globs.push({ x: s.x + 150, y: s.y + 52, vx: -300, vy: 60, t: 1 });
    floater(s.x + 92, s.y + 8, '2', '#ffd76a');
    floater(s.x - 128, s.y + 34, '2', '#ffd76a');
    floater(player.x + 6, player.y - 74, 'Thorn Sprite felled', '#ffe9b0');
    burst(s.x + 92, s.y + 42, 16, ['#c94f6a', '#ffd76a', '#f2a7b8'], 170, 0.9, 4.6, 140);
    drops.push({ kind: 'ember', x: s.x + 40, y: s.y + 168, t: 99 });
    drops.push({ kind: 'heart', x: s.x - 72, y: s.y + 186, t: 99 });
    toast('The Autumn Shrine is guarded — clear the sprites!', '#ffd76a');
    G.prompt = '';
  } else if (name === 'night') {
    G.dayT = 0.79;
    shrines[0].lit = shrines[1].lit = shrines[2].lit = true;
    shrines[3].lit = shrines[4].lit = shrines[10].lit = shrines[11].lit = true;
    player.torch = true; player.torchOn = true;
    player.x = 2472; player.y = 2118; player.dir = 1; player.face = 0.2;
    player.inv.wood = 6; player.inv.stone = 4; player.inv.herb = 5;
    player.inv.ember = 7; player.inv.arrow = 16; player.inv.potion = 2;
    boat.x = 1470; boat.y = 1980;
    G.cam.x = 2506; G.cam.y = 2036;
    campfires.push({ x: 2544, y: 2162 });
    enemies = enemies.filter(e => dist(e.x, e.y, player.x, player.y) > 620);
    player.inv.fish = 2;
    G.stats.chests = 3; G.stats.fish = 5;
    G.blessings = { blade: 1, boots: 1 };
    chests[0].x = 2412; chests[0].y = 2152; chests[0].opened = true;
    G.blessingChoices = [BLESSINGS[0], BLESSINGS[3], BLESSINGS[4]];
    G.panel = 'blessing';
    for (let i = 0; i < 42; i++) {
      particles.push({
        x: G.cam.x + (hash2(i, 21) - 0.5) * 1150,
        y: G.cam.y + (hash2(i, 33) - 0.5) * 620,
        vx: 0, vy: 0, t: 2.6, maxT: 2.6, size: 3.2, color: '#e8ffa8', grav: 0,
      });
    }
    toast('Seven shrines burn again — the Meadow Shrine offers a blessing', '#ffe9b0');
    G.prompt = '';
  }
}

// ---------------------------------------------------------------- main loop
if (SHOT) stageShot(SHOT);
else {
  // Title backdrop: the dock, the boat, the first shrine across the water.
  G.cam.x = 1330; G.cam.y = 1952;
  G.dayT = 0.44;
}
let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  handleFlowInput();
  update(dt);
  render();
  pressed = new Set();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
