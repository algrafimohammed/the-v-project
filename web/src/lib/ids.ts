/**
 * Three spellings had one entry for each way of reading them ("ar:عالم:1" world, "ar:عالم:2" scholar)
 * until each spelling became one word. What was kept before then (canvases, saved things, shared
 * addresses) holds the numbered ids, as they are or as an address writes them.
 */
const JOINED = ['ar:عالم', 'ar:أم', 'fa:گرم'];
const NUMBERED = new RegExp(`(${JOINED.flatMap((id) => [id, encodeURIComponent(id)]).join('|')})(?::|%3A)[12](?!\\d)`, 'gi');

/** The text with each numbered id as the id its word has now. */
export const nowIds = (text: string) => text.replace(NUMBERED, '$1');
