import { useLayoutEffect, useRef, useState } from 'react';
import { reducedMotion } from '../hooks/glassMotion';
import { disclosureFrames, DISCLOSE_EASE, DISCLOSE_MS } from './disclosure';
import './Disclosure.css';

/**
 * Details that open under whatever toggles them: the space grows to the content's height while the content fades
 * in, and closing runs back to nothing before the content leaves the page (then `onClosed`). When `contentKey`
 * changes while open, the space eases to the new content's height. No motion with prefers-reduced-motion.
 */
const Disclosure = ({
  open,
  contentKey,
  className = '',
  children,
  onClosed,
  ...rest
}) => {
  const outer = useRef(null);
  const run = useRef(null);
  const onClosedRef = useRef(onClosed);
  useLayoutEffect(() => {
    onClosedRef.current = onClosed;
  });
  const [mounted, setMounted] = useState(open);
  const last = useRef(children);
  const lastHeight = useRef(0);
  if (open) last.current = children;
  if (open && !mounted) setMounted(true);

  const play = (from, to, done) => {
    const el = outer.current;
    run.current?.cancel();
    run.current = null;
    if (reducedMotion() || Math.abs(from - to) < 1) {
      done?.();
      return;
    }
    const a = el.animate(disclosureFrames(from, to), {
      duration: DISCLOSE_MS,
      easing: DISCLOSE_EASE,
    });
    run.current = a;
    a.onfinish = () => {
      if (run.current !== a) return;
      run.current = null;
      done?.();
    };
  };

  // Open, or ease to new content's height
  useLayoutEffect(() => {
    const el = outer.current;
    if (!open || !el) return;
    // From wherever it is now: a close cut short reopens from its height
    const from = run.current
      ? el.getBoundingClientRect().height
      : lastHeight.current;
    const to = el.scrollHeight;
    lastHeight.current = to;
    play(from, to);
  }, [open, mounted, contentKey]);

  // Close: back to nothing, then leave
  useLayoutEffect(() => {
    const el = outer.current;
    if (open || !mounted || !el) return;
    const from = el.getBoundingClientRect().height;
    lastHeight.current = 0;
    play(from, 0, () => {
      setMounted(false);
      onClosedRef.current?.();
    });
  }, [open, mounted]);

  useLayoutEffect(() => () => run.current?.cancel(), []);

  if (!mounted) return null;
  return (
    <div
      ref={outer}
      className={`disclosure ${className}`}
      inert={open ? undefined : true}
      {...rest}
    >
      {open ? children : last.current}
    </div>
  );
};

export default Disclosure;
