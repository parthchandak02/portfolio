// The picture on the back of each laptop key: a lucide icon per tool, drawn as an SVG that a canvas can paint.
import { __iconNode as alarm } from 'lucide-react/dist/esm/icons/alarm-clock.js';
import { __iconNode as image } from 'lucide-react/dist/esm/icons/image.js';
import { __iconNode as tree } from 'lucide-react/dist/esm/icons/network.js';
import { __iconNode as candles } from 'lucide-react/dist/esm/icons/chart-candlestick.js';
import { __iconNode as table } from 'lucide-react/dist/esm/icons/table.js';
import { __iconNode as dumbbell } from 'lucide-react/dist/esm/icons/dumbbell.js';
import { __iconNode as briefcase } from 'lucide-react/dist/esm/icons/briefcase.js';
import { __iconNode as note } from 'lucide-react/dist/esm/icons/notebook-pen.js';
import { __iconNode as book } from 'lucide-react/dist/esm/icons/book-open.js';
import { __iconNode as shapes } from 'lucide-react/dist/esm/icons/shapes.js';
import { __iconNode as mail } from 'lucide-react/dist/esm/icons/mail.js';
import { __iconNode as disc } from 'lucide-react/dist/esm/icons/disc-3.js';
import { __iconNode as music } from 'lucide-react/dist/esm/icons/music.js';
import { __iconNode as shirt } from 'lucide-react/dist/esm/icons/shirt.js';
import { __iconNode as wheel } from 'lucide-react/dist/esm/icons/ferris-wheel.js';
import { __iconNode as pull } from 'lucide-react/dist/esm/icons/git-pull-request.js';
import { __iconNode as hammer } from 'lucide-react/dist/esm/icons/hammer.js';
import { __iconNode as key } from 'lucide-react/dist/esm/icons/key-round.js';
import { __iconNode as sticky } from 'lucide-react/dist/esm/icons/sticky-note.js';
import { __iconNode as line } from 'lucide-react/dist/esm/icons/trending-up.js';
import { __iconNode as map } from 'lucide-react/dist/esm/icons/map.js';
import { __iconNode as sun } from 'lucide-react/dist/esm/icons/sun.js';
import { __iconNode as video } from 'lucide-react/dist/esm/icons/video.js';

const ICONS = {
  'Calendar and Alarm Productivity System': alarm,
  'E-ink Photo Frame': image,
  'Family Tree': tree,
  'Financial Trading API for Interactive Brokers (IBKR)': candles,
  'Google Apps Script AI Integration Framework': table,
  'hevy-pp-cli': dumbbell,
  jobwright: briefcase,
  keep2notes: note,
  'LLM Assisted Research Platform': book,
  'logo-forge': shapes,
  m365: mail,
  Mixer: disc,
  'Music Sync': music,
  Outfits: shirt,
  parkwaits: wheel,
  'PR Review': pull,
  'readme-forge': hammer,
  'rotate-key': key,
  'Sticky Dashboard': sticky,
  sol: sun,
  'Stock Council': line,
  Tandem: map,
  'Video Reader': video,
};

/** An address for the icon in this colour. A tool with no icon of its own gets the shapes. */
export const iconOf = (title, color, size = 192) => {
  const parts = (ICONS[title] || shapes)
    .map(([tag, attrs]) => {
      const rest = Object.entries(attrs)
        .filter(([k]) => k !== 'key')
        .map(([k, v]) => `${k}="${v}"`)
        .join(' ');
      return `<${tag} ${rest}/>`;
    })
    .join('');
  return `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${parts}</svg>`
  )}`;
};
