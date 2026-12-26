# Example sentences

Sentences from [Tatoeba](https://tatoeba.org) matched to dictionary words, kept apart from
the word data so the app can download them only when someone opens examples (as the plan
says). Licence: CC BY 2.0 FR (Tatoeba contributors); some sentences are also CC0.

Made by

    cd pipeline
    python -m wordpipe build-examples

which downloads the per-language sentence and translation-link exports from
https://downloads.tatoeba.org/exports/per_language/ into a temporary folder (deleted
afterwards) and writes `<lang>/examples-NNN.jsonl` and `meta.json`.

One line per word, keyed by the word's search key (vowel marks off, letters folded, lower case):

    {"w":"occhio","ex":[{"id":387009,"t":"Apri la bocca e chiudi gli occhi.",
      "tr":{"ar":{"id":1003277,"t":"افتح فمك وأغلق عينيك."},"en":{"id":240557,"t":"Open your mouth and close your eyes."}}}]}

- Up to three sentences per word, of 3 to 16 words, preferring sentences translated into more
  app languages and of about eight words.
- A sentence counts for a word when it contains the word or one of its forms (from Wiktionary's
  form pages and the form lists of all dictionaries); Arabic words are also found behind a
  joined و, ف, ب, ل, ك or ال. Matching is by spelling only, so a sentence may use a word in
  another of its meanings.
- A word with a mark inside it (don't, o'clock, x-ray) counts only as a whole, with its mark.
- English keeps only sentences translated into Arabic, Italian or Persian; a word with a mark inside
  it that has none of those keeps untranslated ones.
- Each sentence keeps its Tatoeba id: credit and link back with
  `https://tatoeba.org/sentences/show/<id>`.
