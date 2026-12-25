# Extra dictionaries

Dictionaries used beside the English Wiktionary (`../wiktionary/`). Each is trimmed into the
same row shape as `../wiktionary/` (see `pipeline/wordpipe/sources.py`), one folder per
source and language, files split at 45 MB. Do not edit by hand; rebuild with the commands below.
Each folder's `meta.json` records the download address and counts.

| Folder | Source | Licence | Rebuild |
| --- | --- | --- | --- |
| `itwiktionary/it/` | Italian Wiktionary (Wikizionario), through kaikki.org's wiktextract extract | CC BY-SA 4.0 and GFDL | `curl -sSfL https://kaikki.org/itwiktionary/raw-wiktextract-data.jsonl.gz \| gunzip \| python -m wordpipe trim-itwiktionary -` |
| `wikidata/<lang>/` | Wikidata lexicographical data (lexemes) for Arabic, English, Italian and Persian | CC0 1.0 | `curl -sSfL https://dumps.wikimedia.org/wikidatawiki/entities/latest-lexemes.json.gz \| gunzip \| python -m wordpipe trim-wikidata -` |
| `northeuralex/<lang>/` | NorthEuraLex (Dellert et al.), lexibank's CLDF edition, pinned commit | CC BY 4.0 (original release CC BY-SA 4.0) | `python -m wordpipe trim-northeuralex` |
| `lilak/fa/` | Lilak Persian spell-checking lexicon and affix rules (Mostafa Sedaghat Joo), pinned commit | Apache 2.0 | `python -m wordpipe trim-lilak` |
| `morphit/it/` | Morph-it! 0.4.8, Italian morphological lexicon (Marco Baroni and Eros Zanchetta) | CC BY-SA 2.0 (used under CC BY-SA 4.0, which it allows) or LGPL | `python -m wordpipe trim-morphit` |
| `ipadict/en/` | ipa-dict, American English list (from CMUdict via cmudict-ipa) | MIT | `python -m wordpipe trim-ipadict` |
| `wold/en/` | WOLD, World Loanword Database (Haspelmath and Tadmor, eds.; English vocabulary by Anthony Grant), lexibank's CLDF edition | CC BY 4.0 | `python -m wordpipe trim-wold` |

Run the commands from `pipeline/`; the downloads are streamed or go to a temporary folder,
and are never stored.

## What each adds

- **Italian Wiktionary**: Italian words the English edition has no page for (with Italian
  definitions), pronunciation (IPA), other forms and example sentences, and translation tables
  written from the Italian side (into English, Arabic and Persian). Inflected-form pages and
  empty placeholder definitions are left out. Etymologies are kept in Italian (`ety`), but word
  cards take etymology only from the English Wiktionary.
- **Wikidata**: words the Wiktionary extracts lack, other forms (full inflection tables for many
  Arabic words), pronunciation where given, and meanings with short glosses (English where
  Wikidata has one, else in the word's own language; `gl` says which). Many meanings name the
  Wikidata item they stand for (`item`); words in different languages whose meanings name the
  same item mean the same thing.

- **NorthEuraLex**: about 1,000 core meanings (body parts, kin, basic verbs, numbers, …) with
  one or more words in each of our four languages and an IPA transcription of each. Every
  meaning is tied to a Concepticon concept set (`concepticon`), and its words share an `item`
  (`nel:<number>`), which links them across languages.
- **Lilak**: Persian word forms: plurals, indefinite and ezafe forms, possessive endings, and
  comparatives and superlatives for adjectives, from Lilak's lexicon (parts of speech) and its
  affix rules, read as data; Lilak's own script is not run. Its -ان plural and the copula
  endings are left out, since a spell checker accepts them on words that never take them.
  Verb forms built on a past stem are tied to their infinitive when the dictionaries have it.
  Rows carry forms and a part of speech, no meanings.
- **Morph-it!**: Italian word forms (verb tenses and persons, plurals, feminines, superlatives)
  for 27,570 words the dictionaries already have with the same part of speech; about 72,000 of
  its forms were new to our data. Verb forms with joined pronouns (dirglielo) are left out, and a
  word keeps at most 40 forms, the most frequent in running text first. Rows add no entries.
- **ipa-dict**: an American English pronunciation for each English headword that Wiktionary
  gives none for, when ipa-dict lists exactly one (it can't say which of "read"'s goes with
  which meaning). Acronyms are left out, since its list is lower case. Rows add no entries.
- **WOLD**: about 1,500 English words for core meanings, each rated from "clearly borrowed" to
  "no evidence for borrowing", with when it entered English and, for loans, the word it came
  from and that word's earlier source, as the linguists recorded them (`e`, in the step shape
  of `../etymology/`). Nothing is guessed. Rows have no part of speech and no meanings, so they
  add no entries; they are etymology records for the English words.

## How they are used

- `link-wiktionary` matches each NorthEuraLex meaning and each Wikidata item, like a wordnet
  synset, to the concept with that meaning, and adds a word from these sources as an entry of its own when Wiktionary has
  no entry with that word and part of speech, so its meanings can be linked or wait in the
  review queue (marked with `src` and, when not English, `gl`). Rows for words Wiktionary has
  are not added as new meanings, to avoid listing one meaning twice in two languages; they
  still take part in linking (Wikidata items, Italian tables). See `../linked/README.md`.
- The build fills a word card's pronunciation and other forms from these sources when neither
  the entry nor Wiktionary has them, and credits the source on the card.
