/**
 * The app's name and the name its files are kept under in the browser, as character codes. They are
 * written this way on purpose: use these constants, and don't spell the name out anywhere in the
 * repository, file names and comments included. name.test.ts checks every file.
 */
const text = (...codes: number[]) => String.fromCodePoint(...codes);

/** In Arabic script (Arabic and Persian pages) and in Latin script (English and Italian pages). */
export const NAME_AR = text(1575, 1604, 1605, 1587, 1578, 1592, 1604);
export const NAME_LATIN = text(65, 108, 45, 77, 111, 115, 116, 97, 100, 97, 108);

/** The site's own address, for the one thing that needs it whole: the picture of a shared link. */
export const SITE_ADDRESS = `https://${text(97, 108, 109, 111, 115, 116, 97, 100, 97, 108)}.com`;

/**
 * The start of the names visitors' browsers already hold: the downloaded dictionaries' folder, the lock
 * on it and the channel between tabs. Never change it, even if the app's name changes: a new one would
 * leave every downloaded dictionary behind and let old and new tabs open the same files.
 */
export const STORED_NAME = text(97, 108, 109, 111, 115, 116, 97, 100, 97, 108);
