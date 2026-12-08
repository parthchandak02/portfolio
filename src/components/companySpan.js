// How long a role lasted, and how its dates read on a company card (see CompanyCard).
// A date with a month counts both ends, the way a tenure line does ("3 yrs 4 mos").
// Present means this month. A year with no month cannot be measured.

const MONTHS = [
  'jan',
  'feb',
  'mar',
  'apr',
  'may',
  'jun',
  'jul',
  'aug',
  'sep',
  'oct',
  'nov',
  'dec',
];

// "October 2018" / "October 25, 2026" -> months since year 0; "Present" -> now;
// anything without a month -> null. Match Present as its own word so
// "Representation" is not treated as an open end.
export const monthOf = (s = '') => {
  if (/\bpresent\b/i.test(s)) {
    const d = new Date();
    return d.getFullYear() * 12 + d.getMonth();
  }
  // Optional day between month and year, same shape spectrum and cards.mjs accept.
  const m = s.trim().match(/^([a-z]{3})[a-z]*\.?(?:\s+\d{1,2},?)?\s+(\d{4})$/i);
  const i = m ? MONTHS.indexOf(m[1].toLowerCase()) : -1;
  return i < 0 ? null : Number(m[2]) * 12 + i;
};

const formatMonths = (n) => {
  const y = Math.floor(n / 12);
  const m = n % 12;
  return [y && `${y} yr${y > 1 ? 's' : ''}`, m && `${m} mo${m > 1 ? 's' : ''}`]
    .filter(Boolean)
    .join(' ');
};

// How long, LinkedIn-style ("3 yrs 4 mos"), counting both end months; only for dates with months
export const lengthOf = (from, to) => {
  const a = monthOf(from);
  const b = monthOf(to);
  if (a == null || b == null || b < a) return null;
  return formatMonths(b - a + 1);
};

export const ends = (date = '') => {
  const [a, b] = date.split(' - ');
  return [a, b || a];
};

// Earliest start and latest end. The timeline lists the newest start first, and that
// role may have finished while an earlier one kept going, so array position is not the span.
// A year with no month, or an end before its start, cannot be measured.
const spanOf = (roles) => {
  let start = Infinity;
  let stop = -Infinity;
  for (const role of roles) {
    const [a, b] = ends(role.item.date).map(monthOf);
    if (a == null || b == null || b < a) return null;
    if (a < start) start = a;
    if (b > stop) stop = b;
  }
  return start === Infinity ? null : { start, stop };
};

// A single date has no tenure line. A range does, when both ends name a month.
export const roleLength = (date = '') => {
  const [a, b] = ends(date);
  return date.includes(' - ') ? lengthOf(a, b) : null;
};

// One role has no company total. Several roles run from the earliest start to the latest end.
export const companyLength = (roles) => {
  if (roles.length < 2) return null;
  const span = spanOf(roles);
  if (!span) return null;
  return formatMonths(span.stop - span.start + 1);
};

// A role's dates as the card shows them: "October 2018 - January 2022" -> "Oct 2018 – Jan 2022".
// Only "Month Year" ends (with an optional day) are shortened; anything else is kept as written.
export const shortDate = (date = '') =>
  date
    .split(' - ')
    .map((end) =>
      monthOf(end) == null || /\bpresent\b/i.test(end)
        ? end.trim()
        : end.trim().replace(/^([a-z]{3})[a-z]*\.?/i, '$1')
    )
    .join(' – ');
