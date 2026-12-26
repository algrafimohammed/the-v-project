# Accessibility and usability

Target: **WCAG 2.2 level AA**, plus Nielsen's usability heuristics. This file
lists what the site does and what is tested automatically.

## What the site does

**The diagram has a full text equivalent.** The circles are decorative
(`aria-hidden`). The content is three headed lists in reading order — only in
the first word, in both, only in the second word — each heading with its
count, plus a one-sentence summary. The same summary is announced in a polite
live region whenever the comparison changes.

**Right-to-left and mixed scripts.** `<html lang dir>` is set per page on the
server and kept right after in-app language switches. Arabic and Persian pages
are RTL; all layout uses logical CSS properties, and the diagram mirrors.
Every headword sits in `<bdi lang="…">`, so an English word inside an Arabic
sentence (or the reverse) keeps its own direction and screen readers pronounce
it in the right language. Arabic letters inside Latin glosses are marked too.
The search box uses `dir="auto"`.

**Readable Arabic-script type.** Noto Naskh Arabic for Arabic and Vazirmatn
for Persian (both bundled, OFL), set 12.5% larger with a 1.9 line height so
vowel marks do not collide. Arabic words are shown vocalized (عَيْن).

**Keyboard.** Skip link first; visible 3px focus ring on everything. The word
picker follows the WAI-ARIA APG combobox pattern (list autocomplete, manual
selection): arrows move, Enter chooses (Enter with nothing highlighted takes
the best match), Escape closes and a second Escape restores the chosen word.
Choosing an example pair moves focus to the result heading.

**Forgiving input.** Search across all four languages at once; diacritics,
hamza forms, ي/ی and ك/ک, half-spaces, accents and case are folded; inflected
forms and transliterations find the lemma; a typing mistake (two in a longer word) gives "Did you mean";
no match says so and suggests what to try. Swap button; Back undoes a change,
because the chosen words live in the URL (which also makes a comparison
shareable).

**Status and honesty.** A note on the compare page says all data is
AI-proposed and unreviewed. Each meaning's Details show source, review status
and AI confidence. Tags are small labels, and a filter hides meanings with a
tag (hiding is done per word before comparing, with a count of what is hidden
and a Show all button).

**Mobile first.** Works at 320 CSS px with no sideways scrolling (the word
table scrolls inside a focusable region). Buttons, fields and filter chips are
at least 44×44 px. Dark mode follows the system; reduced motion is respected;
forced-colors mode keeps chip borders.

**Downloads you can see.** Words come from on-device dictionaries. The Languages page shows,
per language, what is on the device, a labelled progress bar while it downloads, a plain
message if a download stops, and buttons to download or remove it. A search that finds nothing
while a dictionary is still downloading says so. Glosses that exist only in English (most
dictionary glosses) are marked `lang="en"` and kept in their own direction inside Arabic and
Persian pages. Long dictionary glosses are shortened on the canvas; the meaning's card shows all
of it.

**Contrast.** Text ≥ 4.5:1 and UI borders ≥ 3:1 in both light and dark themes
(checked by axe on every page in both themes).

## Automated checks

| Check | Tool | Where |
| --- | --- | --- |
| axe-core, tags wcag2a/aa, wcag21a/aa, wcag22aa and best practices, on 6 page states × 4 languages × light and dark × desktop (1280×800) and mobile (390×844) | Playwright + @axe-core/playwright | `web/tests/a11y.spec.ts` |
| axe with the combobox open, a filter on and Details expanded | same | same |
| `<html lang dir>` correct; every Arabic-script text node inside an `ar` or `fa` element | Playwright | same |
| Reflow at 320 px, no horizontal scroll (1.4.10) | Playwright | same |
| Text-spacing override (1.4.12) | Playwright | same |
| Target size ≥ 24 px (2.5.8) | Playwright | same |
| Keyboard: skip link, combobox, Escape, typo hint, example pair focus, swap, Back, tag filter, language switch keeps state and RTL | Playwright | `web/tests/keyboard.spec.ts` |
| Svelte accessibility warnings fail the build check | svelte-check `--fail-on-warnings` | `npm run check` |
| Search folding (on the built databases) and Venn logic | Vitest | `web/src/lib/*.test.ts` |
| A saved language downloads, stays after a reload, answers searches offline and can be removed; words and meanings show before any download | Playwright | `web/tests/downloads.spec.ts` |

## Not yet checked by a person

Automated tools find roughly a third to a half of accessibility problems. Still
to do with people: VoiceOver (iOS/macOS), TalkBack and NVDA pass on the compare
flow in Arabic and Persian; zoom to 400% on desktop; a usability session with
native speakers of each language.
