// config.js — every number and name that defines the Virellan Reach.
// One clear job: the static facts of the game world. Nothing here moves;
// world.js moves things, render.js draws them.

export const WORLD = {
  width: 3400,
  height: 2400,
  starX: 1700,
  starY: 1200,
  starRadius: 150,
  starName: 'Virella',
};

export const SHIP = {
  startX: 1700,
  startY: 560,
  startAngle: Math.PI / 2,
  radius: 14,
  thrustAccel: 150,
  turnSpeed: 3.4,
  maxSpeed: 300,
  drag: 0.12,
  fuelMax: 100,
  thrustBurn: 4,
  scanBurn: 2,
  hullMax: 100,
};

export const MISSION = {
  sols: 12,
  secondsPerSol: 30,
  scanRange: 320,
  dockRange: 46,
  collectSeconds: 2.5,
  flareEverySeconds: 55,
  flareWarnSeconds: 5,
};

// A world worth reaching: name, place on the map, look, what it gives,
// and the discovery a first visit writes into the log.
export const WORLDS = [
  {
    id: 'pell', name: 'Pell', kind: 'Scorched Rock',
    x: 1700, y: 760, radius: 52, orbit: 440,
    colors: ['#8a4b2a', '#c97b3f', '#5d2f1a'],
    resource: 'ferrite', resourceName: 'Ferrite Ore',
    yield: 3, credits: 40,
    discovery: 'Glass dunes of frozen lightning',
    blurb: 'A world baked black by Virella. The sand ran to glass.',
  },
  {
    id: 'mirell', name: 'Mirell', kind: 'Ocean World',
    x: 2280, y: 1200, radius: 64, orbit: 580,
    colors: ['#1d6f8e', '#2fa8c9', '#0d4258'],
    resource: 'ice', resourceName: 'Glacier Ice',
    yield: 3, credits: 35,
    discovery: 'Bioluminescent tides',
    blurb: 'The whole ocean glows when the tide turns. Drinkable, too.',
  },
  {
    id: 'kessar', name: 'Kessar', kind: 'Ringed Giant',
    x: 1700, y: 1850, radius: 110, orbit: 650,
    colors: ['#c9a25e', '#e8cf9a', '#8a6a35'],
    resource: 'helium', resourceName: 'Helium-3',
    yield: 4, credits: 60,
    discovery: 'A storm eye the size of a moon',
    blurb: 'Skim the cloud tops and the tanks fill themselves.',
    fuelSource: true, ring: true,
  },
  {
    id: 'threnody', name: 'Threnody', kind: 'Ice Moon',
    x: 1060, y: 1560, radius: 44, orbit: 700,
    colors: ['#bcd6e8', '#7fa8c4', '#5a7f99'],
    resource: 'ice', resourceName: 'Methane Ice',
    yield: 3, credits: 35,
    discovery: 'A choir of frozen geysers',
    blurb: 'The geysers sing as they vent. The crew records them.',
  },
  {
    id: 'vask', name: 'Vask', kind: 'Desert World',
    x: 1120, y: 1200, radius: 58, orbit: 580,
    colors: ['#b3541e', '#e08a3c', '#7a3410'],
    resource: 'xenocrystal', resourceName: 'Xenocrystal',
    yield: 2, credits: 90,
    discovery: 'Crystal forests that hum',
    blurb: 'The crystals resonate with the ship. They are worth a fortune.',
  },
  {
    id: 'ostrum', name: 'Ostrum', kind: 'Volcanic World',
    x: 1700, y: 240, radius: 48, orbit: 960,
    colors: ['#3a3a3a', '#d84a1e', '#ff7a2a'],
    resource: 'ferrite', resourceName: 'Basalt Ferrite',
    yield: 3, credits: 45,
    discovery: 'Lava rivers under black glass',
    blurb: 'Rivers of fire under a crust of glass. Land gently.',
    hazard: 'heat',
  },
  {
    id: 'ark', name: 'The Hollow Ark', kind: 'Derelict Station',
    x: 2620, y: 760, radius: 40, orbit: 1080,
    colors: ['#6a7a8a', '#9fb2c4', '#43525f'],
    resource: 'relic', resourceName: 'Relic Data',
    yield: 1, credits: 120,
    discovery: "A dead ship's star charts",
    blurb: 'Her charts mark three anomalies no living soul has seen.',
    revealsAnomalies: true,
  },
  {
    id: 'cinder', name: 'Cinder Belt', kind: 'Asteroid Field',
    x: 2620, y: 1760, radius: 90, orbit: 1180,
    colors: ['#7a6a55', '#a8906a', '#55483a'],
    resource: 'xenocrystal', resourceName: 'Comet Xenocrystal',
    yield: 2, credits: 80,
    discovery: 'A comet with a metal heart',
    blurb: 'The belt hides a comet that is mostly metal. Mine it.',
    hazard: 'rocks',
  },
];

// Hidden anomalies: invisible until a scan finds them (the Ark's charts
// mark them on the map first). Each is a bonus worth chasing far out.
export const ANOMALIES = [
  {
    id: 'whisper', name: 'The Whisper Signal', x: 420, y: 420,
    credits: 150,
    discovery: 'A signal counting down in prime numbers',
    blurb: 'Something out here is counting. It has been counting for centuries.',
  },
  {
    id: 'monolith', name: 'The Pale Monolith', x: 3020, y: 420,
    credits: 150,
    discovery: 'A monolith that reflects no light at all',
    blurb: 'It drinks the starlight. The scanner insists it is not there.',
  },
  {
    id: 'capsule', name: 'Time Capsule 7', x: 3020, y: 2060,
    credits: 150,
    discovery: 'A capsule from the first survey, a hundred years gone',
    blurb: 'Inside: a crew manifest, and a warning about the Reach.',
  },
];

// What the ship carries: the resource figure the HUD shows.
export const RESOURCES = {
  ferrite: { label: 'Ferrite', unit: 't', color: '#d98a4a' },
  ice: { label: 'Ice', unit: 't', color: '#7fc4e8' },
  helium: { label: 'Helium-3', unit: 't', color: '#e8cf7a' },
  xenocrystal: { label: 'Xenocrystal', unit: 't', color: '#c98ae8' },
  relic: { label: 'Relic Data', unit: 'files', color: '#9fe8b0' },
};

export const START_CREDITS = 0;
export const SURVEY_TARGET = WORLDS.length;
