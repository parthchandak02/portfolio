import Scene from '../components/Scene';
import { Bubbles } from '../components/Bubbles';
import { ModeShift } from '../components/ModeShift';

// The site's own scene: the prism and its rainbow in dark mode, soap bubbles in light mode, and the switch
// between them (the prism shattering into bubbles, the bubbles collapsing into the prism). Both halves stay
// mounted, the one not showing hidden and idle, so no shader compiles at the moment you switch.
// While a switch plays (`shift` set), both are awake: the one leaving does its exit, the one arriving its
// entrance, and ModeShift draws the colour sweep between them, then calls onShiftDone.
const PrismScene = ({
  lightMode,
  viewportPosition,
  isLocked,
  isPlayMode,
  focusWave,
  focusHue,
  shift,
  onShiftDone,
}) => {
  const dark = !lightMode || Boolean(shift);
  const light = lightMode || Boolean(shift);
  return (
    <>
      <Bubbles
        active={light}
        interactive={isPlayMode || !isLocked}
        canPop={isPlayMode}
        viewportPosition={viewportPosition}
        tint={focusHue}
        shift={shift}
      />
      <Scene
        active={dark}
        lightMode={false}
        viewportPosition={viewportPosition}
        isLocked={isLocked}
        focusWave={focusWave}
        shift={shift}
      />
      <ModeShift kind={shift} onDone={onShiftDone} />
    </>
  );
};

export default PrismScene;
