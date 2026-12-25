// The desk's stations, in order around the desk: Next always moves to a neighbour, and the last leads back to
// the first. Their colours run through the spectrum in the same order, so the prism's rainbow is the menu.
//   object    the node in public/desk/desk.glb (the prism is drawn in code)
//   sections  the card folders it shows (src/content/cards/<section>/, or the Lab)
//   view      where the camera goes: what it looks at, how far away, and its angles in degrees
//             (turn: 0 is from the front, positive from the right; rise: 90 is from straight above)
export const STATIONS = [
  {
    id: 'work',
    name: 'Work',
    object: 'car',
    thing: 'Robotaxi',
    line: 'Eight years of prototypes and vehicle hardware at Zoox, and what came before.',
    color: '#ff5a52',
    sections: ['experience', 'education'],
    view: { target: [-5.0, 0.8, 2.85], distance: 10.4, turn: 12, rise: 22 },
  },
  {
    id: 'talks',
    name: 'Talks',
    object: 'microphone',
    thing: 'Microphone',
    line: 'A keynote, hackathon judging, peer review and press.',
    color: '#ff8a3c',
    sections: ['speaking', 'judging', 'media'],
    view: { target: [-7.75, 1.2, 0.9], distance: 9, turn: 6, rise: 18 },
  },
  {
    id: 'invention',
    name: 'Invention',
    object: 'headphones',
    thing: 'Headphones',
    line: 'Named inventor on a published patent application for autonomous vehicle cabins.',
    color: '#ffc02e',
    sections: ['patent'],
    view: { target: [-7.35, 1.5, -2.35], distance: 9.6, turn: 40, rise: 20 },
  },
  {
    id: 'impact',
    name: 'Impact',
    object: 'photo',
    thing: 'Photo frame',
    line: 'Schools, sheds and fences built with other people.',
    color: '#d9e04a',
    sections: ['impact'],
    view: { target: [-2.75, 0.85, -3.75], distance: 6.8, turn: 4, rise: 16 },
  },
  {
    id: 'code',
    name: 'Code',
    object: 'laptop',
    thing: 'Laptop',
    line: 'Working tools I built and use.',
    color: '#5fd66a',
    sections: ['tools'],
    view: { target: [0, 1.2, -1.6], distance: 9.2, turn: -7, rise: 20 },
  },
  {
    id: 'honors',
    name: 'Honors',
    object: 'trophy',
    thing: 'Trophy',
    line: 'Awards, scholarships and memberships.',
    color: '#35d3b4',
    sections: ['awards', 'memberships'],
    view: { target: [3.15, 1.0, -4.0], distance: 7.8, turn: -6, rise: 15 },
  },
  {
    id: 'build',
    name: 'Build',
    object: 'printer',
    thing: '3D printer',
    line: 'Robots, rigs and research builds. On the bed: Centi-seed, which walks its plant to the sun.',
    color: '#3fb4ff',
    sections: ['projects'],
    view: { target: [5.9, 1.9, -1.8], distance: 13.4, turn: 6, rise: 19 },
  },
  {
    id: 'research',
    name: 'Research',
    object: 'notebook',
    thing: 'Notebook',
    line: 'Papers on robots, haptics, prototyping and care.',
    color: '#6d86ff',
    sections: ['research'],
    view: { target: [1.5, 0.3, 2.35], distance: 8, turn: 4, rise: 60 },
  },
  {
    id: 'lab',
    name: 'Lab',
    object: 'prism',
    thing: 'Prism',
    line: 'Explorations of art, data and motion.',
    color: '#b57bff',
    sections: ['lab'],
    view: { target: [-1.9, 0.5, 0.9], distance: 8.6, turn: 12, rise: 30 },
  },
];

export const stationOf = (id) => STATIONS.find((s) => s.id === id) || null;

/** The station `step` places along the loop. From the overview, forward starts at the first. */
export const neighbour = (id, step) => {
  const i = STATIONS.findIndex((s) => s.id === id);
  if (i < 0) return STATIONS[step > 0 ? 0 : STATIONS.length - 1];
  return STATIONS[(i + step + STATIONS.length) % STATIONS.length];
};

// Where the camera sits for a view, in scene units (y up, the visitor at +z)
export const eyeOf = ({ target, distance, turn, rise }) => {
  const t = (turn * Math.PI) / 180;
  const r = (rise * Math.PI) / 180;
  return [
    target[0] + distance * Math.sin(t) * Math.cos(r),
    target[1] + distance * Math.sin(r),
    target[2] + distance * Math.cos(t) * Math.cos(r),
  ];
};

/** The whole desk, from far enough back that it fits a window of this shape. */
export const overview = (aspect) => ({
  target: aspect < 0.8 ? [-0.2, 0.4, 0.2] : [0, 0.95, 0.15],
  distance:
    aspect < 0.8
      ? 19 / Math.max(aspect, 0.42) - 1
      : Math.max(26, 41 / Math.max(aspect, 0.8)),
  turn: 0,
  rise: aspect < 0.8 ? 50 : 38,
});
