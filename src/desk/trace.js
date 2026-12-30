// The outline of a picture's shape, found from how solid each of its pixels is.

/** Walks round everything in a `w` by `h` grid of values that is over `level`, and gives a closed loop of [x, y]
 *  for each edge. The points lie between the pixels, so a soft edge gives a smooth line. An outer edge and the edge
 *  of a hole run opposite ways. */
export function trace(values, w, h, level) {
  const at = (x, y) =>
    x < 0 || y < 0 || x >= w || y >= h ? 0 : values[y * w + x];
  const next = new Map();
  const points = new Map();
  // Where the line crosses between two neighbours, under a name that both squares beside it share
  const cross = (x, y, down) => {
    const a = at(x, y);
    const b = down ? at(x, y + 1) : at(x + 1, y);
    const key = `${x},${y},${down ? 1 : 0}`;
    if (!points.has(key)) {
      const k = (level - a) / (b - a);
      points.set(key, down ? [x, y + k] : [x + k, y]);
    }
    return key;
  };
  for (let y = -1; y < h; y++)
    for (let x = -1; x < w; x++) {
      const [a, b, c, d] = [
        at(x, y) > level,
        at(x + 1, y) > level,
        at(x + 1, y + 1) > level,
        at(x, y + 1) > level,
      ];
      if (a === b && b === c && c === d) continue;
      // Round the square: the line comes in where the shape ends and leaves where it starts
      const sides = [
        [a, b, () => cross(x, y, false)],
        [b, c, () => cross(x + 1, y, true)],
        [c, d, () => cross(x, y + 1, false)],
        [d, a, () => cross(x, y, true)],
      ];
      for (let i = 0; i < 4; i++) {
        if (!sides[i][0] || sides[i][1]) continue;
        let j = (i + 3) % 4;
        while (sides[j][0] || !sides[j][1]) j = (j + 3) % 4;
        next.set(sides[i][2](), sides[j][2]());
      }
    }
  const loops = [];
  while (next.size) {
    const loop = [];
    let [key] = next.keys();
    while (next.has(key)) {
      loop.push(points.get(key));
      const to = next.get(key);
      next.delete(key);
      key = to;
    }
    loops.push(loop);
  }
  return loops;
}

/** The same loop with only the points it needs: none of the others lies further than `off` from it. */
export function simpler(loop, off) {
  const between = (from, to) => {
    const [ax, ay] = loop[from];
    const [bx, by] = loop[to % loop.length];
    const [dx, dy] = [bx - ax, by - ay];
    const long = Math.hypot(dx, dy);
    let far = off;
    let split = 0;
    for (let i = from + 1; i < to; i++) {
      const [x, y] = [loop[i][0] - ax, loop[i][1] - ay];
      const d = long ? Math.abs(x * dy - y * dx) / long : Math.hypot(x, y);
      if (d > far) [far, split] = [d, i];
    }
    if (!split) return [loop[from]];
    return [...between(from, split), ...between(split, to)];
  };
  return between(0, loop.length);
}
