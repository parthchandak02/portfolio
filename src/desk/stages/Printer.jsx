// The printer prints whichever project is open, layer by layer, and then parks its head.
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { PRINT_MODELS } from '../model';
import { PRINTS } from '../captions';
import { printerDisplay } from '../screens';
import { clamp, near, still } from './shared';

const BED = [6.15 - 0.15 * Math.sin(-0.244), 0.72, -2.35 + 0.15];
const NAMES = {
  robot: 'Centi-seed',
  aeroplane: 'Aircraft',
  furnace: 'Furnace',
};
const HEIGHT = { robot: 0.88, aeroplane: 0.98, furnace: 1.36 };

export function Printer({ on, items, index, model }) {
  const parts = useMemo(
    () => ({
      gantry: model.pivot('gantry'),
      head: model.pivot('head', { parent: model.pivot('gantry') }),
      sprout: model.pivot('sprout', { low: true }),
      prints: Object.fromEntries(
        PRINT_MODELS.map((n) => {
          const g = model.pivot(n, { low: true });
          g.position.set(...BED);
          return [n, g];
        })
      ),
    }),
    [model]
  );
  const display = useMemo(printerDisplay, []);
  useLayoutEffect(() => {
    // The plant rides on the robot
    parts.prints.robot.attach(parts.sprout);
    model.live.screen_printer.map = display;
    model.live.screen_printer.needsUpdate = true;
  }, [model, parts, display]);

  const thing = PRINTS[items[on ? index : 0].card.title] || 'robot';
  const job = useRef({ t: 1, thing: null });
  const m = useRef({ gantry: 0, head: 0, sprout: 1 }).current;
  useEffect(() => {
    const j = job.current;
    const fresh = j.thing !== thing;
    j.thing = thing;
    j.t = still() || !on ? 1 : fresh || j.t >= 1 ? -0.12 : j.t;
    for (const n of PRINT_MODELS) parts.prints[n].visible = n === thing;
  }, [on, thing, parts]);

  useFrame(({ clock }, dt) => {
    const j = job.current;
    j.t = Math.min(1, j.t + dt / 7.5);
    const k = clamp(j.t, 0, 1);
    const done = k >= 1;
    const top = BED[1] + HEIGHT[thing] * k;
    model.clip.constant = done ? 10 : top;
    // The nozzle hangs 0.4 under the gantry, which parks at 2.55
    m.gantry = near(m.gantry, done ? 0 : top + 0.42 - 2.55, 7, dt);
    m.head = near(
      m.head,
      done ? 0 : Math.sin(clock.elapsedTime * 7) * 0.48,
      14,
      dt
    );
    m.sprout = near(m.sprout, done ? 1 : 0.001, done ? 5 : 20, dt);
    const { gantry, head, sprout } = parts;
    gantry.position.y = gantry.userData.rest.position.y + m.gantry;
    head.position.x = head.userData.rest.position.x + m.head;
    sprout.scale.setScalar(m.sprout);
    display.show(k, NAMES[thing]);
  });
  return null;
}
