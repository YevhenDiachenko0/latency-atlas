// A number and its unit never stand on two lines: the space between them becomes a no-break space.
// Only texts have a digit, a space and a unit. Program code never has them in this order.
const UNITS = [
  'ms|µs|ns|km|km²|m|mm|cm|GHz|MHz|kHz|THz|dB|°[CF]|[kMGT]?bit\\/s',
  'bits?|bytes?|kilobytes?|megabytes?|gigabits?|million|billion|trillion',
  '(?:milli|micro|nano)?seconds?|minutes?|hours?|days?|years?|times',
  'satellites|cities|links|towers',
].join('|');
/** A unit before the number of a note stands in an element of its own, which keeps the two together. */
const NUMBER_AND_UNIT = new RegExp(`(\\d) (?=(?:<span class="nb">)?(?:${UNITS})(?![\\p{L}\\p{N}]))`, 'gu');

export const keepUnits = (text: string): string => text.replace(NUMBER_AND_UNIT, '$1\u00a0');

/** The same for a whole page. Its head stays as it is, because nobody reads it on a screen. */
export const keepUnitsInBody = (html: string): string => html.replace(/<body[\s\S]*/, keepUnits);
