// The desk's words, from the site's own cards: one ordered list of items per station. An item is a card with
// the group it belongs to, which heads its part of the list.
import { timelineDataByCategory } from '../data/timelineData';
import { newestFirst } from '../data/spectrum';
import { sectionOf } from '../data/sections';
import { STATIONS, stationOf } from './stations';
import { MOVED, SIGNALS } from './captions';

const GROUPS = {
  experience: 'Career',
  education: 'Education',
  speaking: 'Speaking',
  judging: 'Judging',
  research: 'Papers',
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
      section: id,
      group: GROUPS[id] || null,
    }));
};

/** The station a card is at, when that isn't its section's. */
const movedTo = ({ title }) =>
  SIGNALS.includes(title) ? 'signals' : MOVED[title]?.to;

const strays = Object.keys(timelineDataByCategory)
  .flatMap(inOrder)
  .filter((x) => movedTo(x.card));

const itemsBy = Object.fromEntries(
  STATIONS.map((s) => {
    // The microcontroller has only the cards that SIGNALS names
    const own = s.id === 'signals' ? [] : s.sections;
    const items = own.flatMap(inOrder).filter((x) => !movedTo(x.card));
    for (const x of strays.filter((x) => movedTo(x.card) === s.id)) {
      const after = MOVED[x.card.title]?.after;
      const at = items.findIndex((y) => y.card.title === after);
      items.splice(at < 0 ? items.length : at + 1, 0, x);
    }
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

// The earlier site linked to its sections (`#education`): those open the object that has them now
const placeOf = (section) => {
  const id = STATIONS.find((s) => s.sections.includes(section))?.id || null;
  const at = itemsOf(id).findIndex((x) => x.section === section);
  return { id, index: Math.max(0, at) };
};

/** `#code/tandem` is the laptop with Tandem open; anything unknown is the whole desk. */
export const readHash = (hash) => {
  const [id, slug] = hash.replace(/^#/, '').split('/');
  if (!stationOf(id)) return placeOf(id);
  const at = itemsOf(id).findIndex((x) => x.slug === slug);
  if (at >= 0 || !slug) return { id, index: Math.max(0, at) };
  // It may have moved to another object since the link was made
  const now = STATIONS.find((s) => itemsOf(s.id).some((x) => x.slug === slug));
  return now ? readHash(`#${now.id}/${slug}`) : { id, index: 0 };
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
