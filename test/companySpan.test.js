// Tenure lines and the dates shown on each role (src/components/companySpan.js).
// CompanyCard shows these on every job and degree. Run with `npm test`.
import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { loadCards, newestFirst } from '../scripts/cards.mjs';
import {
  companyLength,
  ends,
  lengthOf,
  monthOf,
  roleLength,
  shortDate,
} from '../src/components/companySpan.js';

const root = fileURLToPath(new URL('..', import.meta.url));

const roles = (...dates) => dates.map((date) => ({ item: { date } }));

const monthName = (index) =>
  [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ][index];

test('a month and year become months since year 0', () => {
  assert.equal(monthOf('January 2000'), 2000 * 12);
  assert.equal(monthOf('December 2000'), 2000 * 12 + 11);
  assert.equal(monthOf('October 2018'), 2018 * 12 + 9);
  assert.equal(monthOf('Oct 2018'), monthOf('October 2018'));
  assert.equal(monthOf('Oct. 2018'), monthOf('October 2018'));
  assert.equal(monthOf('  MAY 2018  '), 2018 * 12 + 4);
  // A day between the month and year (same shape as judging cards and spectrum) still counts.
  assert.equal(monthOf('October 25, 2026'), 2026 * 12 + 9);
  assert.equal(monthOf('March 8, 2026'), 2026 * 12 + 2);
  assert.equal(monthOf('Feb 22, 2026'), 2026 * 12 + 1);
  assert.equal(monthOf('2018'), null);
  assert.equal(monthOf('May 2018 extra'), null);
  assert.equal(monthOf(''), null);
});

test('Present is the current month', () => {
  const now = new Date();
  assert.equal(monthOf('Present'), now.getFullYear() * 12 + now.getMonth());
  assert.equal(monthOf('present'), monthOf('Present'));
  // "present" only as its own word: Representation must not count as open-ended.
  assert.equal(monthOf('Representation'), null);
});

test('a range splits on the spaced hyphen, and a single date is both ends', () => {
  assert.deepEqual(ends('February 2022 - October 2026'), [
    'February 2022',
    'October 2026',
  ]);
  assert.deepEqual(ends('May 2018'), ['May 2018', 'May 2018']);
  assert.deepEqual(ends(''), ['', '']);
});

test('tenure counts both end months and pluralises the way the card does', () => {
  assert.equal(lengthOf('October 2018', 'January 2022'), '3 yrs 4 mos');
  assert.equal(lengthOf('February 2022', 'October 2026'), '4 yrs 9 mos');
  assert.equal(lengthOf('August 2016', 'May 2018'), '1 yr 10 mos');
  assert.equal(lengthOf('August 2015', 'May 2016'), '10 mos');
  assert.equal(lengthOf('June 2017', 'August 2017'), '3 mos');
  assert.equal(lengthOf('May 2018', 'August 2018'), '4 mos');
  assert.equal(lengthOf('June 2022', 'August 2022'), '3 mos');
  assert.equal(lengthOf('January 2018', 'December 2018'), '1 yr');
  assert.equal(lengthOf('January 2018', 'January 2019'), '1 yr 1 mo');
  assert.equal(lengthOf('January 2018', 'December 2019'), '2 yrs');
  assert.equal(lengthOf('May 2018', 'May 2018'), '1 mo');
  assert.equal(lengthOf('May 2018', 'June 2018'), '2 mos');
  assert.equal(lengthOf('August 2018', 'May 2018'), null);
  assert.equal(lengthOf('2016', '2018'), null);
});

test('a span that is still open runs through this month', () => {
  const now = new Date();
  const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const from = `${monthName(prev.getMonth())} ${prev.getFullYear()}`;
  assert.equal(lengthOf(from, 'Present'), '2 mos');
  assert.equal(
    lengthOf('October 2018', 'Present'),
    companyLength([
      { item: { date: 'October 2026 - Present' } },
      { item: { date: 'October 2018 - January 2022' } },
    ])
  );
});

test('only a range is given a tenure line', () => {
  assert.equal(roleLength('May 2018'), null);
  assert.equal(roleLength('May 2018 - August 2018'), '4 mos');
  assert.equal(
    roleLength('October 2026 - Present'),
    lengthOf('October 2026', 'Present')
  );
  // Day-precise ends match the same months as dates without a day.
  assert.equal(
    roleLength('October 25, 2026 - Present'),
    lengthOf('October 2026', 'Present')
  );
  assert.equal(
    roleLength('March 8, 2026 - August 15, 2026'),
    lengthOf('March 2026', 'August 2026')
  );
});

test('a later role that ended does not cut off an earlier role that ran longer', () => {
  // Newest start is listed first, the way the timeline passes roles. That role
  // can still finish before an earlier one, so the span is not "first end, last start".
  const ended = roles(
    'January 2024 - March 2024',
    'June 2022 - December 2025',
    'January 2020 - January 2021'
  );
  assert.equal(companyLength(ended), lengthOf('January 2020', 'December 2025'));
  const open = roles('March 2024 - June 2024', 'January 2020 - Present');
  assert.equal(companyLength(open), lengthOf('January 2020', 'Present'));
});

test('one role has no company total', () => {
  assert.equal(companyLength(roles('May 2018 - August 2018')), null);
});

test('role dates shorten their months and keep Present and odd dates as written', () => {
  assert.equal(shortDate('October 2018 - January 2022'), 'Oct 2018 – Jan 2022');
  assert.equal(shortDate('October 2026 - Present'), 'Oct 2026 – Present');
  assert.equal(shortDate('May 2018 - Aug 2018'), 'May 2018 – Aug 2018');
  assert.equal(shortDate('October 25, 2026'), 'Oct 25, 2026');
  assert.equal(shortDate('2016 - 2018'), '2016 – 2018');
  assert.equal(
    shortDate('Filed June 2024, published January 2026'),
    'Filed June 2024, published January 2026'
  );
});

test('the portfolio roles keep the tenure the page shows', () => {
  const { bySection } = loadCards(root);
  const cards = ['experience', 'education'].flatMap((id) => bySection[id]);
  const at = (category, company) =>
    cards
      .filter(
        (item) =>
          item.category === category && item.company === company && !item.parent
      )
      .sort((a, b) => newestFirst(a.date, b.date))
      .map((item) => ({ item }));

  const zoox = at('experience', 'Zoox');
  assert.deepEqual(
    zoox.map((role) => role.item.title),
    [
      'Senior Creative Technologist',
      'Creative Technologist',
      'Manufacturing Engineer',
    ]
  );
  assert.equal(companyLength(zoox), lengthOf('October 2018', 'Present'));
  assert.equal(roleLength(zoox[1].item.date), '4 yrs 9 mos');
  assert.equal(roleLength(zoox[2].item.date), '3 yrs 4 mos');
  assert.equal(zoox[0].item.date.includes(' - '), true);

  const wsu = at('experience', 'Washington State University');
  assert.deepEqual(
    wsu.map((role) => role.item.title),
    ['Resident Technology Assistant', 'Resident Advisor']
  );
  assert.equal(companyLength(wsu), '2 yrs 10 mos');
  assert.equal(roleLength(wsu[0].item.date), '1 yr 10 mos');
  assert.equal(roleLength(wsu[1].item.date), '10 mos');
  assert.equal(roleLength(at('experience', 'Tesla')[0].item.date), '4 mos');
  assert.equal(companyLength(at('experience', 'Tesla')), null);
  assert.equal(
    roleLength(at('experience', 'BERG Manufacturing')[0].item.date),
    '3 mos'
  );
  assert.equal(
    roleLength(at('education', 'UC Berkeley Extension')[0].item.date),
    '3 mos'
  );
  assert.equal(roleLength(at('education', 'WSU')[0].item.date), null);
});

test('CompanyCard and UITypewriter match Present as its own word', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  for (const rel of [
    'src/components/CompanyCard.jsx',
    'src/components/UITypewriter.jsx',
  ]) {
    const src = fs.readFileSync(path.join(root, rel), 'utf8');
    assert.match(src, /\/\\bpresent\\b\/i/, rel);
    assert.doesNotMatch(src, /\/present\/i/, rel);
  }
});
