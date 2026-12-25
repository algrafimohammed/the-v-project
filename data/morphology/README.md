# Arabic roots and patterns

All from [Camel Morph MSA](https://github.com/CAMeL-Lab/camel_morph) v1.0 © 2024 New York University
Abu Dhabi (CAMeL Lab), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Changes:
only words, roots, patterns and parts of speech are kept, rewritten in this project's form (every hamza
of a root as ء, patterns with ف ع ل). The database's English glosses are not copied. Like the rest of
`data/`, this folder is shared under CC BY-SA 4.0.

- `ar.jsonl`: one Arabic lemma a line, with its root and pattern (وزن). The pattern is the one under the
  word's sound changes: قال is فَعَل. The app marks these as coming from the analyzer, below dictionary data.
- `ar-rootless.jsonl`: the words the database says have no root (borrowed words, mostly), names left out.
- `ar-shapes.jsonl`: how the patterns look in real words, for reading the root of a word no source gives
  one for (`pipeline/wordpipe/roots.py`).
- `ar-unmeaned.jsonl`: the lemmas of `ar.jsonl` that have no meaning in the dictionary data (proper names
  left out). This is the input for the AI review to give them meanings.

Rebuild them with:

    python -m wordpipe refresh-morphology
    python -m wordpipe morphology-unmeaned

`python -m wordpipe roots-test` measures how well roots are read by rule, and with `--ai` by the AI models.

Until December 2026 this folder came from an older CAMeL Tools database under GPL v2. None of that is left here.
