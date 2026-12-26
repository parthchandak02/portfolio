import { Bot, Pyramid, Shapes } from 'lucide-react';
import { nextScene, preloadScene, sceneById } from '../scenes';
import './ScenePicker.css';

// One icon per scene in src/scenes; a new scene without one gets the generic shapes
const ICONS = { prism: Pyramid, robot: Bot };

// The fifth round button, under the spectrograph's chevron: shows the scene it leads to (a robot while the prism
// is up, a prism while the robot is), and swaps to it
const ScenePicker = ({ scene, onPick }) => {
  const now = sceneById(scene);
  const next = sceneById(nextScene(now.id));
  const Icon = ICONS[next.id] ?? Shapes;
  const hint = `Scene: ${now.label}. Switch to ${next.label}`;
  return (
    <button
      type="button"
      className="scene-picker glass glass-interactive"
      onClick={() => onPick(next.id)}
      // fetch the next scene's code as soon as someone shows interest, so the swap is instant
      onPointerEnter={() => preloadScene(next.id)}
      onFocus={() => preloadScene(next.id)}
      aria-label={hint}
      title={hint}
    >
      <span className="scene-picker__icon" key={next.id}>
        <Icon size={18} />
      </span>
      <span className="ui-hint" aria-hidden="true">
        {`Switch to ${next.label.toLowerCase()}`}
      </span>
    </button>
  );
};

export default ScenePicker;
