// The desk's words, from the site's own cards: one ordered list of items per station. An item is a card with
// the group it belongs to and the short things its object shows (a key's icon, a print's caption).
import { timelineDataByCategory } from '../data/timelineData';
import { newestFirst } from '../data/spectrum';
import { sectionOf } from '../data/sections';
import { STATIONS, stationOf } from './stations';
import { CAPTIONS, SIGNALS } from './captions';

const GROUPS = {
  experience: 'Career',
  education: 'Education',
  speaking: 'Speaking',
  judging: 'Judging and peer review',
  media: 'Press',
  awards: 'Awards',
  memberships: 'Memberships',
};

const slugOf = (title) =>
  title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);

const inOrder = (id) => {
  const first = sectionOf(id)?.preview || [];
  const rank = (c) => first.indexOf(c.title) + 1 || 999;
  return [...timelineDataByCategory[id]]
    .sort((a, b) => rank(a) - rank(b) || newestFirst(a.date, b.date))
    .map((card) => ({
      card,
      slug: slugOf(card.title),
      group: GROUPS[id] || null,
      caption: CAPTIONS[card.title] || null,
    }));
};

const itemsBy = Object.fromEntries(
  STATIONS.map((s) => {
    const items = s.sections
      .flatMap(inOrder)
      .filter((x) => SIGNALS.includes(x.card.title) === (s.id === 'signals'));
    if (s.id === 'signals')
      items.sort(
        (a, b) => SIGNALS.indexOf(a.card.title) - SIGNALS.indexOf(b.card.title)
      );
    // The road runs back in time, jobs and school together
    if (s.id === 'work')
      items.sort((a, b) => newestFirst(a.card.date, b.card.date));
    // The frame opens on a photo
    if (s.id === 'impact')
      items.sort((a, b) => !!b.card.projectImage - !!a.card.projectImage);
    return [s.id, items];
  })
);

export const itemsOf = (id) => itemsBy[id] || [];

/** `#code/tandem` is the laptop with Tandem open; anything unknown is the whole desk. */
export const readHash = (hash) => {
  const [id, slug] = hash.replace(/^#/, '').split('/');
  if (!stationOf(id)) return { id: null, index: 0 };
  return {
    id,
    index: Math.max(
      0,
      itemsOf(id).findIndex((x) => x.slug === slug)
    ),
  };
};

export const hashOf = (id, index) => {
  const slug = index > 0 && itemsOf(id)[index]?.slug;
  return slug ? `#${id}/${slug}` : `#${id}`;
};

// Private tools are described and marked, never linked
export const isPrivate = (card) => /private/i.test(card.note || '');
export const yearsOf = (date = '') => {
  const years = date.match(/\d{4}/g) || [];
  if (/present/i.test(date)) return `${years[0]} to now`;
  return years.length > 1 && years[0] !== years.at(-1)
    ? `${years[0]} to ${years.at(-1)}`
    : years[0] || '';
};
