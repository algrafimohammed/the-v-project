# Etymology trees

Where each word came from, trimmed from kaikki.org's extract of the English Wiktionary
(the same dumps as `data/wiktionary/`). One line per Wiktionary entry that records at least one
earlier form; `meta.json` names the source, the license and every language code seen.

Only what the dictionary records is kept: the structured tree of Wiktionary's `{{etymon}}`
template where there is one, otherwise the chain of `{{inh}}`, `{{bor}}`, `{{der}}` … templates in
the order the entry wrote them. No step is guessed. See `pipeline/wordpipe/etymology.py` for the
fields.

Rebuild a language (the dump is read as a stream and never stored):

    curl -sL https://kaikki.org/dictionary/Persian/kaikki.org-dictionary-Persian.jsonl.gz \
      | gunzip | python3 -m wordpipe trim-etymology - --lang fa

License: CC BY-SA 4.0 and GFDL (Wiktionary), extracted with wiktextract (MIT) by kaikki.org.

`pianigiani/` holds older etymologies for Italian words that Wiktionary gives none, from a 1907
dictionary; see its README.

## older/: meanings and earlier steps of the older forms

The trees name older forms (Old French *çucre*, Proto-Germanic *\*bakaną*) but rarely what they
meant, and they stop where the word's own entry stops. `older/` keeps, for each older form a tree
names that has its own Wiktionary entry, up to three of its meanings (`g`; `f: 1` when the entry
only says what form it is, such as "plural of …") and, for forms some tree ends at, the form's own
steps back (`e`, same shape as the trees). The build carries a tree on from those steps and marks
the form `x: 1`, so the app can say the earlier steps come from that form's own entry. A form with
no entry is left out, and the app says "No meaning found". Nothing is guessed.

Made with `python -m wordpipe older-etymology <files>` from kaikki.org's per-language extracts,
e.g. `https://kaikki.org/dictionary/Old%20French/kaikki.org-dictionary-OldFrench.jsonl`. The ones
used are listed in `older/meta.json`. Same licence as the rest: CC BY-SA 4.0, from Wiktionary.
