# Sentences laid out across the languages

Sentences for the study board: a sentence in one of the app's languages, its translations into the
others, which part of the one became which part of the other, and the word orders of each translation.

`sentences-001.jsonl`, one line per sentence:

- `lang`, `words`: the sentence, cut into its parts in the order they are said. A part has its text
  (`t`), what it stands for (`e`, names that hold for this sentence only) and `j` when it is written
  onto the part before it (the Arabic ending for "my", say). `end` closes the sentence.
- `to`: for each other language, its translations, the first one first. The same name in `e` on both
  sides is what links them; a name on one side only has no counterpart on the other.
- `orders`: the orders the translation can be said in, each a list of places in `words`; a place can
  carry the text the part has in that order, `[4, "tavolo,"]`. `usual` marks an order people commonly
  use; the others are possible and show only when the person asks for every order. `n` is its note.
- `grammar`: the notes on how the two languages differ here; `notes`: the note on one name.
  `gaps`: names on one side only that no source we may use explains yet. The app says so.
- `by`: `tatoeba` for a translation people wrote on [Tatoeba](https://tatoeba.org) (CC BY 2.0 FR,
  `tatoeba` is its number, `edited` when a spelling was put right); `ai` for one written by an AI model.

`notes.jsonl`, one line per note, in the four languages of the app. Every note restates, in our own short
words, what its `source` says (`says` holds the point it rests on, shortened); a note with no source is
not allowed. Sources are ones whose license lets us use them: WALS (CC BY 4.0), Wikipedia and
Wiktionary (CC BY-SA 4.0) and open-access studies (CC BY 4.0).

Written by an AI model and not reviewed yet: how the parts are linked, the translations marked `ai`,
which orders are listed and marked `usual`, and the wording of the notes.

`python -m wordpipe validate` checks that every name on one side only has a note or is listed in `gaps`.
