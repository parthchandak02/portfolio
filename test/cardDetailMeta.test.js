// What an opened card lists under its title (src/components/cardDetailMeta.js).
// CompanyCard passes head: false, because the organisation is already in the header.
// Run with `npm test`.
import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { loadCards } from '../scripts/cards.mjs';
import { detailCopy } from '../src/components/cardDetailMeta.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const education = loadCards(root).bySection.education;

// CompanyCard shows location in the header when it differs from the organisation,
// and then clears it on the item so the details do not repeat it.
const asCompanyRole = (item) => {
  const headerPlace = item.location !== item.company ? item.location : null;
  return {
    ...item,
    location: item.location === headerPlace ? null : item.location,
  };
};

test('a degree opened in its school card shows the GPA, not only the minors', () => {
  const degree = education.find((card) =>
    card.title.startsWith('Bachelor of Science')
  );
  assert.ok(degree.volume.includes('3.7/4.0'));
  assert.ok(degree.volume.includes('Minors'));
  const { meta } = detailCopy(asCompanyRole(degree), { head: false, tab: false });
  const line = meta.join(' · ');
  assert.match(line, /3\.7\/4\.0/);
  assert.match(line, /Minors: Computer Science, Mathematics/);
  assert.equal(meta.filter((part) => part.includes('3.7/4.0')).length, 1);
});

test('a course opened in its school card shows the grade', () => {
  const course = education.find((card) => card.title.startsWith('Essentials of UX'));
  assert.equal(course.volume, 'Grade: 97.6/100');
  const { meta } = detailCopy(asCompanyRole(course), { head: false, tab: false });
  assert.match(meta.join(' · '), /Grade: 97\.6\/100/);
});

test('a paper with its own heading still splits the journal from the issue', () => {
  const paper = {
    company: 'IJFMR',
    date: 'August 2024',
    location: 'Online',
    volume: 'IJFMR, Volume 7, Issue 3',
  };
  const headed = detailCopy(paper, { head: true, tab: false });
  assert.equal(headed.venue, 'IJFMR');
  assert.deepEqual(headed.meta, ['August 2024', 'Online', 'Volume 7, Issue 3']);
  const tab = detailCopy(paper, { head: false, tab: true });
  assert.deepEqual(tab.meta, []);
  assert.equal(tab.venue, 'IJFMR');
});
