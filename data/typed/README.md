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
- `judge-*.bin`: for each language, small networks that tell which orders show. Firefox's own translation model,
  the one that made the translation, is asked how likely each order is as the translation of the same sentence
  (`typed/judge.ts` runs it from its file; `src/lib/fast/judge.c` does the sums). The first network reads what the
  model makes of each word; the second puts that together with the scorer, the rules and the reading, so a rule
  advises and no longer forbids, and a third tells which orders are common. They learned from MADLAD-400 3B's
  verdicts on the orders above, and then from about 2,100 orders marked one by one by the AI assistant that
  built this. English out of Persian has none: there the scorer and the rules decide alone.
- No file, but the same path: `typed/spare.ts` lists the few words a sentence can lose and still say the same
  ("لقد", "io", "من", "that"…) and when each has to stay. A sentence without them is read and judged like any
  other, and its orders show only where the full sentence has the same order, unless the word itself kept the
  others in place, as "لقد" does.
- `pairs-fa.bin`: Persian words that real texts keep side by side.

All are packed with gzip; `web/src/lib/typed/pack.ts` reads the blocks inside. Sources and licenses: `CREDITS.md`.

## How good it is

The reader, on treebank sentences it never saw: of 100 subjects and objects it finds 74 in Arabic, 85 in
Italian, 80 in Persian and 91 in English; of 100 it names, 77, 82, 78 and 88 are right.

The orders, on 60 sentences a language that nothing had seen before (everyday Tatoeba sentences as Firefox
translates them), beside the version before this one (rules that forbid, no translation model as the judge).
Their valid orders were written down before any tool ran on them; the lists were written, and the orders beyond
them judged without knowing which version made them, by the AI assistant that built this, not by native speakers.

| | Italian | Arabic | Persian | English |
|---|---|---|---|---|
| Found, of 100 possible orders | 77 | 77 | 75 | 44 |
| The version before | 59 | 49 | 50 | 34 |
| Right, of 100 shown | 94 | 84 | 87 | 96 |
| The version before | 98 | 94 | 90 | 89 |

English sentences were translated from Arabic there; out of Italian they were not scored.

Sentences with fewer words, marked the same way. First on 157 fresh sentences (40 a language, 37 in Italian):
79 of the 89 words that could go went, and 157 of the 180 shorter sentences shown were right; in 8 the meaning had
changed ("I don't think picture is…", a question or a "that" clause put in front). What made those was fixed, and
85 other fresh sentences were scored: 36 of 38 words went, 80 of 88 shorter sentences were right, and no meaning
had changed. Only six of those 85 were Italian, with nothing to drop in them. Before this, no word could go.
The orders with all the words stayed as they were.
