// Lines under an opened card (see CardDetail).
// A paper's volume is "Journal, Volume n, Issue m": the journal is the eyebrow
// when the card draws its own heading, and the rest sits on the meta line.
// A company card already names the organisation, so `head` is false there.
// Education stores a grade in that same field ("Grade: 97.6/100", or
// "GPA: 3.7/4.0, Minors: ..."). With no eyebrow, the text before the comma
// has to stay on the meta line, or the grade and the GPA never appear.

export const detailCopy = (item, { head = true, tab = false } = {}) => {
  const venue = item.volume ? item.volume.split(',')[0] : item.company;
  const volumeRest = item.volume
    ? item.volume.split(',').slice(1).join(',').trim()
    : null;
  const place =
    item.location && item.location !== venue ? item.location : null;
  const volumeLine = head ? volumeRest : item.volume;
  const meta = tab
    ? []
    : [head ? item.date : null, place, volumeLine].filter(Boolean);
  return { venue, meta };
};
