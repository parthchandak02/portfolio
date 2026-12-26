// The projects that sit with the microcontroller: the two that run a device on the desk, and the ones driven by
// readings of the world: sea and weather, air, earthquakes, sunlight and the markets.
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
  'grove',
  'trace',
  'flux',
  'skyline',
  'summit',
  'eurusd',
  'E-ink Photo Frame',
  'Sticky Dashboard',
];

// Cards that belong with another object than the rest of their section: a working tool among the Lab's art, and
// peer review, which goes with the papers. `after` puts them behind the card of that name, or else last.
export const MOVED = {
  'local-llm-intelligence': { to: 'code', after: 'parkwaits' },
  'Peer Reviewer, Springer Nature': { to: 'research' },
};

// What the laptop types to open a tool whose title is a sentence
export const TYPED = {
  'Calendar and Alarm Productivity System': 'CALarm',
  'Financial Trading API for Interactive Brokers (IBKR)': 'IBKR API',
  'Google Apps Script AI Integration Framework': 'Apps Script AI',
  'LLM Assisted Research Platform': 'Research AI',
  'local-llm-intelligence': 'local-llm',
};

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

// What drives down the road for each employer: a node of the desk model. A school has no vehicle: its
// logo floats over the road, in its own `color`. `upTo` keeps only the top of a logo's picture, where its words are too fine to float.
// A `seal` is fine lines all over, so it stands on a round plate of its colour.
export const RIDE_MODELS = ['car', 'semi', 'shelter'];
export const RIDES = {
  Zoox: { model: 'car' },
  Tesla: {
    model: 'semi',
    credit: {
      words: 'Truck model by Oleksii Rozumnyi, CC BY 4.0',
      url: 'https://sketchfab.com/3d-models/tesla-semi-39ffc7c746184e0c9ebd5bbcd0b405dd',
    },
  },
  'BERG Manufacturing': { model: 'shelter' },
  'Washington State University': {
    color: '#a60f2d',
    upTo: 0.63,
  },
  WSU: { color: '#a60f2d', upTo: 0.63 },
  'UC Berkeley Extension': { color: '#1f5fa8', seal: true },
};

// Which model the printer makes for each project
export const PRINTS = {
  'Centi-seed, a Sunlight-Seeking Robot': 'robot',
  'Boeing: Damping Ratios of Piloted Systems': 'aeroplane',
  'Center for Materials Research - ACRT Furnace System': 'furnace',
};

// What is written under each medal, and engraved on the trophy: the award in as few words as name it
export const MEDALS = {
  'Crimson Code Software Hackathon - 1st Place (Tier 1)':
    'Crimson Code, 1st Place',
  'Guy E. Thornton Engineering Scholarship': 'Guy E. Thornton Scholarship',
  'Harold Frank Engineering Entrepreneurship Kauffman Award':
    'Harold Frank Kauffman Award',
  'International Merit Award': 'International Merit Award',
  'Robert W. Finch Memorial Scholarship': 'Robert W. Finch Scholarship',
  'Sigma Xi, The Scientific Research Honor Society': 'Sigma Xi Member',
  'IEEE Senior Member': 'IEEE Senior Member',
  'QuillBot Product Advisory Panel': 'QuillBot Advisory Panel',
  'Tau Beta Pi, Engineering Honor Society': 'Tau Beta Pi Member',
};
