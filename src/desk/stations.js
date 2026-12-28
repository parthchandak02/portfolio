// The desk's stations, in order around the desk: Next always moves to a neighbour, and the last leads back to
// the first. Each takes its colour from its object, and only the open one shows it.
//   object    the node in public/desk/desk.glb
//   sections  the card folders it shows (src/content/cards/<section>/, or the Lab). SIGNALS and MOVED in captions.js
//             put single cards with another object
//   tip       what to try on the object, said once under the reader
//   view      where the camera looks from, in degrees (turn: 0 is from the front, positive from the right;
//             rise: 90 is from straight above), and the box, [centre, size] in scene units, that has to stay
//             in sight. The distance follows from the window (`fit`), so nothing is cut off at any size.
export const STATIONS = [
  {
    id: 'work',
    name: 'Work',
    object: 'car',
    thing: 'Robotaxi',
    line: 'Eight years of prototypes and vehicle hardware at Zoox, and what came before.',
    color: '#62d2b8',
    sections: ['experience', 'education'],
    tip: 'Drag to drive, tap a ride to open it',
    view: {
      turn: 6,
      rise: 17,
      box: [
        [-5.4, 1.75, 4.85],
        [4.9, 3.5, 2.2],
      ],
    },
  },
  {
    id: 'talks',
    name: 'Talks',
    object: 'microphone',
    thing: 'Microphone',
    line: 'A keynote and hackathon judging.',
    color: '#7cc98b',
    sections: ['speaking', 'judging'],
    tip: 'Drag to turn the ring of passes',
    view: {
      turn: 8,
      rise: 16,
      box: [
        [-5.1, 1.3, 2.55],
        [3.3, 2.7, 1.8],
      ],
    },
  },
  {
    id: 'press',
    name: 'Press',
    object: 'newspaper',
    thing: 'Newspaper',
    line: 'Articles in newspapers and university news.',
    color: '#dccfb2',
    sections: ['media'],
    tip: 'Tap a page to turn it',
    view: {
      turn: 0,
      rise: 42,
      box: [
        [-8, 1.95, 1.7],
        [4.4, 2, 2.1],
      ],
    },
  },
  {
    id: 'invention',
    name: 'Invention',
    object: 'headphones',
    thing: 'Headphones',
    line: 'Named inventor on a published patent application for autonomous vehicle cabins.',
    color: '#a98cf0',
    sections: ['patent'],
    tip: 'Tap the headphones to put them together',
    view: {
      turn: -7,
      rise: 15,
      box: [
        [-7.35, 1.95, -2.35],
        [5, 3.9, 1.6],
      ],
    },
    tall: [
      [-7.35, 1.95, -2.35],
      [3.8, 3.8, 1.6],
    ],
  },
  {
    id: 'impact',
    name: 'Impact',
    object: 'photo',
    thing: 'Photo frame',
    line: 'Schools, sheds and fences built with other people.',
    color: '#e8c08e',
    sections: ['impact'],
    tip: 'Drag the photo to see the next',
    view: {
      turn: 0,
      rise: 13,
      box: [
        [-3.2, 1.76, -2],
        [2.1, 1.7, 0.4],
      ],
    },
  },
  {
    id: 'code',
    name: 'Code',
    object: 'laptop',
    thing: 'Laptop',
    line: 'Working tools I built and use.',
    color: '#a9bdd6',
    sections: ['tools'],
    tip: 'Tap the screen to open the next one',
    view: {
      turn: 0,
      rise: 27,
      box: [
        [0, 1.2, -1.6],
        [3.9, 2.5, 2.9],
      ],
    },
  },
  {
    id: 'honors',
    name: 'Honors',
    object: 'trophy',
    thing: 'Trophy',
    line: 'Awards, scholarships and memberships.',
    color: '#e3b04b',
    sections: ['awards', 'memberships'],
    tip: 'Tap a medal in the cup to bring it up',
    view: {
      turn: -3,
      rise: 24,
      box: [
        [3.15, 1.84, -3.9],
        [2.1, 3.7, 1.1],
      ],
    },
  },
  {
    id: 'build',
    name: 'Build',
    object: 'printer',
    thing: '3D printer',
    line: 'Robots, rigs and research builds, each printed while you watch.',
    color: '#ff8f4a',
    sections: ['projects'],
    tip: 'Pick a project and it prints',
    view: {
      turn: -8,
      rise: 24,
      box: [
        [6.1, 2.1, -2.2],
        [4.2, 4.2, 3],
      ],
    },
    tall: [
      [6.05, 1.5, -2.2],
      [3.2, 2.9, 2.6],
    ],
  },
  {
    id: 'signals',
    name: 'Live Data',
    object: 'electronics',
    thing: 'Microcontroller',
    line: 'Screens for the desk, and pictures drawn from weather, sea, air, earthquakes and markets.',
    color: '#5cc9a0',
    sections: ['tools', 'lab'],
    tip: 'Tap the display for the next one',
    view: {
      turn: -5,
      rise: 27,
      box: [
        [4.95, 1.25, 2.1],
        [3.4, 2.5, 2.6],
      ],
    },
  },
  {
    id: 'research',
    name: 'Research',
    object: 'notebook',
    thing: 'Notebook',
    line: 'Papers on robots, haptics, prototyping and care, and peer review.',
    color: '#7fa4f5',
    sections: ['research'],
    tip: 'Drag the page to turn it',
    view: {
      turn: 2,
      rise: 66,
      box: [
        [1.5, 0.3, 2.45],
        [2.9, 0.6, 3.2],
      ],
    },
  },
  {
    id: 'lab',
    name: 'Sketches',
    object: 'tablet',
    thing: 'Drawing tablet',
    line: 'Explorations of art, data and motion.',
    color: '#f08a72',
    sections: ['lab'],
    tip: 'Drag and the pen paints the next one',
    view: {
      turn: 2,
      rise: 32,
      box: [
        [-1.75, 0.95, 2.95],
        [3.4, 1.9, 2.5],
      ],
    },
  },
];

export const stationOf = (id) => STATIONS.find((s) => s.id === id) || null;

/** The station `step` places along the loop. From the overview, forward starts at the first. */
export const neighbour = (id, step) => {
  const i = STATIONS.findIndex((s) => s.id === id);
  if (i < 0) return STATIONS[step > 0 ? 0 : STATIONS.length - 1];
  return STATIONS[(i + step + STATIONS.length) % STATIONS.length];
};

const rad = (d) => (d * Math.PI) / 180;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export const FOV = 28;

/** The unit vector from what a view looks at to the camera (y up, the visitor at +z). */
export const towards = ({ turn, rise }) => [
  Math.sin(rad(turn)) * Math.cos(rad(rise)),
  Math.sin(rad(rise)),
  Math.cos(rad(turn)) * Math.cos(rad(rise)),
];

/**
 * How far back the camera stands so that all of the view's box shows in the part of the window that `inset`
 * (pixels covered at the left, top, right and bottom) leaves free. For each corner c of the box, seen from
 * distance D, c lands |c.right| * k / (D - c.out) pixels from the middle; that must not pass half the free width.
 */
export const fit = (view, width, height, inset, air = 14) => {
  const out = towards(view);
  const right = [Math.cos(rad(view.turn)), 0, -Math.sin(rad(view.turn))];
  const up = [
    out[1] * right[2] - out[2] * right[1],
    out[2] * right[0] - out[0] * right[2],
    out[0] * right[1] - out[1] * right[0],
  ];
  const k = height / 2 / Math.tan(rad(FOV / 2));
  const halfW = Math.max(60, (width - inset.left - inset.right) / 2 - air);
  const halfH = Math.max(60, (height - inset.top - inset.bottom) / 2 - air);
  const [w, h, d] = view.box[1].map((v) => v / 2);
  let distance = 0;
  for (const x of [-w, w])
    for (const y of [-h, h])
      for (const z of [-d, d]) {
        const c = [x, y, z];
        distance = Math.max(
          distance,
          dot(c, out) + (Math.abs(dot(c, right)) * k) / halfW,
          dot(c, out) + (Math.abs(dot(c, up)) * k) / halfH
        );
      }
  return distance;
};

/** The whole desk. On a phone it is seen from higher up, so that it fills more of a tall window. The loading screen
 *  draws it from here too: after a change, make the drawing again (scripts/desk/outline.mjs). */
export const overview = (aspect) => ({
  turn: 0,
  rise: aspect < 0.8 ? 58 : 38,
  box: [
    [0, aspect < 0.8 ? 1.2 : 1.6, 0.6],
    aspect < 0.8 ? [17.7, 2.4, 10] : [17.6, 3.4, 10.6],
  ],
});

/** A station's view. In a tall window some look closer (`tall`), so that the object stays large. */
export const viewOf = (station, aspect) =>
  aspect < 0.8 && station.tall
    ? { ...station.view, box: station.tall }
    : station.view;

/** What the page covers of the window when the whole desk is in sight. On a phone, the name above, and below it the
 *  row of sections with the words over it. */
export const homeInset = (w, h) => {
  if (w >= 820) return { left: 0, right: 0, top: 70, bottom: 84 };
  if (h < 500) return { left: 222, right: 0, top: 54, bottom: 80 }; // words beside it
  return { left: 0, right: 0, top: 92, bottom: h < 640 ? 186 : 214 };
};

/** A first look at a station from the whole desk: near enough to see it, with its neighbours still around it. */
export const glanceOf = (station, aspect) => {
  const { turn, rise, box } = viewOf(station, aspect);
  return {
    turn: turn * 0.6,
    rise: (rise + 38) / 2,
    box: [box[0], box[1].map((v) => v * 1.25)],
  };
};
