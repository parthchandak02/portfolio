import { Lock, Unlock } from 'lucide-react';
import './LockToggle.css';

// Dark mode hands the beam to its own slow drift, which always keeps the rainbow lit (see Scene); light mode,
// where bubbles take the prism's place, holds the bubbles still
const LockToggle = ({ isLocked, onToggle, lightMode = false }) => {
  const thing = lightMode ? 'bubbles' : 'beam';
  const hold = lightMode ? 'Hold the bubbles still' : 'Let the beam drift';
  const label = isLocked ? `Let the ${thing} follow you` : hold;
  return (
    <button
      className={`lock-toggle glass glass-interactive ${isLocked ? 'locked' : ''}`}
      onClick={onToggle}
      aria-label={label}
    >
      <span className="lock-toggle__icon">
        {isLocked ? <Lock size={18} /> : <Unlock size={18} />}
      </span>
      <span className="ui-hint" aria-hidden="true">
        {label}
      </span>
    </button>
  );
};

export default LockToggle;
