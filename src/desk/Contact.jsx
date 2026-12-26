// The ways to reach Parth, on a small card that opens from a button at the top.
import { useEffect, useRef, useState } from 'react';
import { Mail } from 'lucide-react';
import { CONTACT } from '../data/contact';

export default function Contact() {
  const [open, setOpen] = useState(false);
  const box = useRef();
  const button = useRef();

  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => {
      if (!box.current.contains(e.target)) setOpen(false);
    };
    // Escape puts the card away before it leaves the section
    const key = (e) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      setOpen(false);
      button.current.focus();
    };
    window.addEventListener('pointerdown', away, true);
    window.addEventListener('keydown', key, true);
    return () => {
      window.removeEventListener('pointerdown', away, true);
      window.removeEventListener('keydown', key, true);
    };
  }, [open]);

  return (
    <div ref={box} className="desk-contact">
      <button
        ref={button}
        type="button"
        className="desk-contact__button"
        aria-expanded={open}
        aria-label="Contact"
        onClick={() => setOpen((v) => !v)}
      >
        <Mail size={19} aria-hidden="true" />
        <span>Contact</span>
      </button>
      {open ? (
        <ul className="desk-contact__card">
          {CONTACT.map(({ icon: Icon, label, url }) => (
            <li key={label}>
              <a
                href={url}
                {...(url.startsWith('mailto:')
                  ? {}
                  : { target: '_blank', rel: 'noreferrer' })}
              >
                <Icon size={19} aria-hidden="true" />
                {label}
              </a>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
