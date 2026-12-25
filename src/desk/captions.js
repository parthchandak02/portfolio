// What a photo print says in its white border: the card's own number, or the place. Keyed by the card's title;
// test/desk.test.js checks that every title still exists.
export const CAPTIONS = {
  'BuildOn Nepal School Project - $55K Fundraising Lead': '$55K',
  'Team Leader and Manager, Team Innovation Program': '12+ members',
  'Rebuilding Together: Fence and Handrail Build': 'A fence',
  'Catholic Worker House: Kitchen and Sheds': 'A kitchen',
  'Rebuilding Together: Yard Rebuild': '200+ lbs',
};

// The projects that sit with the microcontroller: the two that run a device on the desk, and the ones driven by
// live readings of the world. The other tools are on the laptop and the rest of the Lab is on the tablet.
export const SIGNALS = [
  'tide',
  'inkwell',
  'tremor',
  'aeris',
  'aria',
  'lume',
  'drift',
  'atmos',
  'swell',
  'textdrift',
  'morph',
  'E-ink Photo Frame',
  'Sticky Dashboard',
];

// Which part of a tall picture a wide screen shows, from 0 (its top) to 1. The middle, unless given here; null
// where the picture is too dark to read, so the screen shows the name instead.
export const FOCUS = {
  aria: 0,
  branch: 1,
  'local-llm-intelligence': 0,
  morph: 0.75,
  omen: 0,
  sol: null,
  tremor: 0,
};

// What drives down the road for each employer: a node of the desk model. Schools travel by cloud, under their
// logo, in their own colour. `upTo` keeps only the top of a logo's picture, where its words are too fine to float.
export const RIDE_MODELS = ['car', 'semi', 'shelter', 'cloud'];
export const RIDES = {
  Zoox: { model: 'car' },
  Tesla: { model: 'semi' },
  'BERG Manufacturing': { model: 'shelter' },
  'Washington State University': {
    model: 'cloud',
    color: '#a60f2d',
    upTo: 0.63,
  },
  WSU: { model: 'cloud', color: '#a60f2d', upTo: 0.63 },
  'UC Berkeley Extension': { model: 'cloud', color: '#1f5fa8' },
};

// Which model the printer makes for each project
export const PRINTS = {
  'Centi-seed, a Sunlight-Seeking Robot': 'robot',
  'Boeing: Damping Ratios of Piloted Systems': 'aeroplane',
  'Center for Materials Research - ACRT Furnace System': 'furnace',
};
