# What typed sentences need

Read by `web/src/lib/typed/`; `web/scripts/typed-files.mjs` copies these files into the site and fetches
Firefox's translation models beside them (`translator.json`: where each is, its size and its hash).

- `links-*.bin`: for two languages, which words say the same and how surely, counted over sentence pairs of
  Tatoeba, WikiMatrix and Wikipedia's content translations, and from this project's own dictionary.
  `lex-*.bin`: each language's written forms and the word they belong to.
- `reader.bin`: a small network that reads a sentence's grammar (word classes, and which word hangs on which),
  its weights at 8 bits. `words-*.bin`: 60,000 words of each language as 64 small numbers, from fastText.
  `forms-ar.bin`: what an Arabic form can be (verb, noun, feminine, with a pronoun…), from Camel Morph MSA.
  The reader learned from Universal Dependencies treebanks whose licenses allow it, and from about
  100,000 free sentences, 47,000 of them as Firefox translates them, that a far larger reader had marked: one
  built on MADLAD-400 3B and taught with the same treebanks.
- `orders-*.bin`: for each language, a small scorer that tells how surely an order of a sentence is one that
  people say. `typed/core.ts` makes every order its language allows; the scorer sorts them and drops the
  doubtful ones. It learned from 83,000 orders of free sentences that MADLAD-400 3B had judged: how likely the
  model finds the order as a translation of the English, beside the order the sentence has.
- `pairs-fa.bin`: Persian words that real texts keep side by side.

All are packed with gzip; `web/src/lib/typed/pack.ts` reads the blocks inside. Sources and licenses: `CREDITS.md`.

## How good it is

The reader, on treebank sentences it never saw: of 100 subjects and objects it finds 74 in Arabic, 85 in
Italian, 80 in Persian and 91 in English; of 100 it names, 77, 82, 78 and 88 are right.

The orders, on 100 sentences a language (Tatoeba) whose valid orders were written down before any tool ran on
them, in three rounds of 40, 30 and 30, each scored once before anything was changed because of it. The lists
were written, and the orders beyond them judged, by the AI assistant that built this, not by native speakers.

| | Italian | Arabic | Persian | English |
|---|---|---|---|---|
| Found, of 100 possible orders | 70 | 48 | 64 | 37 |
| Right, of 100 shown | 89 | 75 | 85 | 59 |
| The same sentences after the fixes they led to: found | 67 | 54 | 60 | 38 |
| and right | 96 | 91 | 92 | 86 |

Where the reader doubts a part or a word, only the two surest orders show; that costs some right ones.
