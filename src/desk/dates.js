// When something was, from the free text of a card's `date`: the same on every card, list and object

/** The first and last year of a date, or the one year it has. */
export const spanOf = (date = '') => {
  const years = date.match(/\d{4}/g) || [];
  // Present as its own word only: "Representation" must not mean still open.
  if (/\bpresent\b/i.test(date)) return [years[0], 'Now'];
  return [...new Set([years[0], years.at(-1)])].filter(Boolean);
};
export const yearsOf = (date) => spanOf(date).join('–');
