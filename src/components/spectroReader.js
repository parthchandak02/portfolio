// The spectrum's screen-reader list (see Spectrograph). Each band is one lane.
// The stored item order is not the lane's left-to-right order: cards are newest
// first, and a band can list a later milestone before an earlier one.

export const readerItems = (bands) =>
  bands.flatMap((band) =>
    [...band.items].sort((a, b) => a.t - b.t).map((item) => ({ item, band }))
  );
