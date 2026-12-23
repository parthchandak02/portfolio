import { useState } from 'react';
import {
  DEFAULTS,
  GLASS,
  PRESETS,
  TUNABLES,
  TUNE_KEY,
  cleanSettings,
} from './settings';
import './GlassTuner.css';

// The glass's tuning panel, shown only with ?glass=tune (see docs/liquid-glass.md). Each slider changes the glass
// live; the values are kept in this browser, and "Copy settings" puts them on the clipboard to hand over, so they
// can become the site's defaults. Visitors never see it, and it changes nothing for them.

const GROUPS = [...new Set(TUNABLES.map((t) => t.group))];

const current = () =>
  Object.fromEntries(TUNABLES.map(({ key }) => [key, GLASS[key]]));

const save = (values) => {
  try {
    window.localStorage.setItem(TUNE_KEY, JSON.stringify(values));
  } catch (e) {
    // storage blocked: the values still apply until the page reloads
  }
};

const GlassTuner = () => {
  const [values, setValues] = useState(current);
  const [open, setOpen] = useState(true);
  const [copied, setCopied] = useState(false);
  const [preset, setPreset] = useState(null);
  const [shut, setShut] = useState(() => new Set(GROUPS.slice(1)));
  const toggle = (group) =>
    setShut((was) => {
      const next = new Set(was);
      if (next.has(group)) next.delete(group);
      else next.add(group);
      return next;
    });

  const apply = (next) => {
    const clean = { ...DEFAULTS, ...cleanSettings(next) };
    Object.assign(GLASS, clean);
    setValues(clean);
    save(clean);
    setCopied(false);
  };

  const text = JSON.stringify(values);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch (e) {
      setCopied(false);
    }
  };

  if (!open)
    return (
      <button
        type="button"
        className="glass-tuner__reopen"
        onClick={() => setOpen(true)}
      >
        Glass settings
      </button>
    );

  return (
    <aside className="glass-tuner" aria-label="Glass settings">
      <header className="glass-tuner__head">
        <strong>Glass settings</strong>
        <button
          type="button"
          className="glass-tuner__close"
          onClick={() => setOpen(false)}
          aria-label="Hide glass settings"
        >
          ×
        </button>
      </header>
      <div className="glass-tuner__list">
        <div className="glass-tuner__presets">
          {PRESETS.map((p) => (
            <button
              key={p.name}
              type="button"
              title={p.about}
              className={preset === p.name ? 'is-on' : ''}
              onClick={() => {
                apply({ ...DEFAULTS, ...p.values });
                setPreset(p.name);
              }}
            >
              {p.name}
            </button>
          ))}
        </div>
        {preset && (
          <p className="glass-tuner__about">
            {PRESETS.find((p) => p.name === preset)?.about}
          </p>
        )}
        {GROUPS.map((group) => (
          <section key={group} className="glass-tuner__group">
            <button
              type="button"
              className="glass-tuner__group-head"
              aria-expanded={!shut.has(group)}
              onClick={() => toggle(group)}
            >
              {group}
              <span aria-hidden="true">{shut.has(group) ? '+' : '−'}</span>
            </button>
            {!shut.has(group) &&
              TUNABLES.filter((t) => t.group === group).map(
                ({ key, label, hint, min, max, step }) => (
                  <label key={key} className="glass-tuner__row" title={hint}>
                    <span className="glass-tuner__label">
                      {label}
                      <output>{values[key]}</output>
                    </span>
                    <input
                      type="range"
                      min={min}
                      max={max}
                      step={step}
                      value={values[key]}
                      onChange={(e) => {
                        apply({ ...values, [key]: Number(e.target.value) });
                        setPreset(null);
                      }}
                    />
                    <small>{hint}</small>
                  </label>
                )
              )}
          </section>
        ))}
      </div>
      <footer className="glass-tuner__foot">
        <button type="button" className="glass-tuner__copy" onClick={copy}>
          {copied ? 'Copied' : 'Copy settings'}
        </button>
        <button
          type="button"
          onClick={() => {
            apply(DEFAULTS);
            setPreset('Regular');
          }}
        >
          Reset
        </button>
      </footer>
      <textarea
        className="glass-tuner__text"
        readOnly
        value={text}
        aria-label="Settings to send"
        onFocus={(e) => e.target.select()}
      />
    </aside>
  );
};

export default GlassTuner;
