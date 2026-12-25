# Wiktionary data

Trimmed copies of the [kaikki.org](https://kaikki.org/) Wiktionary extracts for the four app
languages, one folder per language. Licence: CC BY-SA 4.0 and GFDL (Wiktionary contributors),
extracted with wiktextract (MIT).

Each line is one Wiktionary entry, keeping only what the app uses: the word, part of speech,
written form with vowel marks, romanization, IPA, Arabic root, etymology, other forms, meanings
with their tags, and translations into Arabic, English, Italian and Persian (each with the
place of the meaning its table sits under, when Wiktionary gives it). Inflected forms are
kept as short pointers to their word (`{"w", "pos", "of"}`) so search can find them. Example
sentences, audio and translations into other languages are left out.

Files are split at 45 MB so none comes near GitHub's 100 MB limit. `meta.json` in each folder
records the source address, counts and file sizes.

To refresh a language (the raw dump is streamed, never stored):

    cd pipeline
    curl -sSfL https://kaikki.org/dictionary/Arabic/kaikki.org-dictionary-Arabic.jsonl \
      | python3 -m wordpipe trim-kaikki - --lang ar

The build reads these files to fill pronunciation, origin, root and forms on word cards, and
credits Wiktionary on each card it fills. `python -m wordpipe link-wiktionary` reads them to
link meanings across languages into `data/linked/`.
