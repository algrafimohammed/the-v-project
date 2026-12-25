# Sentence pairs (WikiMatrix)

Sentences from Wikipedia in two of our languages that say the same thing, from
[WikiMatrix](https://github.com/facebookresearch/LASER/tree/main/tasks/WikiMatrix) (Schwenk,
Chaudhary, Sun, Gong and Guzmán 2019, https://arxiv.org/abs/1907.05791). Licence: CC BY-SA, as
the Wikipedia text it comes from; please keep this credit with it.

Made by `python -m wordpipe build-wikimatrix`, which streams the six pair files (ar-en, ar-fa,
ar-it, en-fa, en-it, fa-it) from https://dl.fbaipublicfiles.com/laser/WikiMatrix/v1/ and stores
nothing else.

One line per word, keyed by its search key, for each language's 20,000 most frequent words
(`../frequency/`):

    {"w":"باب","ex":[{"l":"it","t":"Nel 1760 le forze russe sono alle porte di Berlino.","tr":"في 1760 …","m":"porta","s":1.114}]}

- At most one pair per word and other language: the best-scored pair in which the word is on one
  side (`t`) and a word the dictionaries link to one of its meanings (`m`) is on the other (`tr`),
  so the example shows the word next to its translation. `l` is the other side's language and
  `s` WikiMatrix's margin score.
- Only pairs scoring at least 1.04 (the threshold the authors suggest), 4 to 20 words a side,
  neither side more than twice the other's length, and not the same text on both sides.
- Matching is by spelling, with every dictionary's forms, so a sentence may use the word in
  another of its meanings. WikiMatrix pairs are found by a model, not written as translations,
  and some are only close in meaning.
