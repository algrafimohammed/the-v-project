# Credits and sources

Every word-meaning link records its own sources in the `sources` field, and the
site shows them under **Details**. This file lists every source used anywhere; the app's
Credits page is built from it, without the Files column.

## Data

| Source | Used for | License | Files |
| --- | --- | --- | --- |
| AI proposals (Claude, by Anthropic), 2026-12-17 | All 286 meanings and 721 word-meaning links in the first prototype. Every one is marked `proposed` until reviewed. Nothing was copied from a dictionary. | Released by the project under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | `data/concepts.jsonl`, the word files in `data/ar/`, `data/en/`, `data/it/`, `data/fa/` |
| Wiktionary, through the [kaikki.org](https://kaikki.org) extracts made with wiktextract, 2026-12-18 | Trimmed copies for Arabic, English, Italian and Persian. Word cards take pronunciation (IPA), origin, root and other forms from them, and credit Wiktionary at the foot of the card. Its translation tables are the source of the cross-language links | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) and [GFDL](https://www.gnu.org/licenses/fdl-1.3.html) (Wiktionary); wiktextract is MIT | `data/wiktionary/` (see its README), `data/linked/` |
| [Princeton WordNet 3.0](https://wordnet.princeton.edu/), Princeton University, through the NLTK data package | English words and definitions of the synsets that link meanings across languages | WordNet 3.0 license | `data/wordnet/`, `data/linked/` |
| [Arabic WordNet](http://globalwordnet.org/resources/arabic-wordnet/) v2 (Black, Elkateb, Rodriguez, Alkhalifa, Vossen, Pease, Bertran, Fellbaum 2006; Abouenour, Bouzoubaa, Rosso 2013), through the [Open Multilingual Wordnet](https://github.com/omwn/omw-data) | Arabic words of the synsets | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) (adapted under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)) | `data/wordnet/` |
| [MultiWordNet](https://multiwordnet.fbk.eu/) 1.5, Italian (Pianta, Bentivogli, Girardi 2002, FBK), through the Open Multilingual Wordnet | Italian words and some Italian definitions of the synsets | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) | `data/wordnet/` |
| [ItalWordNet](http://www.ilc.cnr.it/en/content/italwordnet) (ILC-CNR, Roberto Bartolini; spelling fixes by Tommaso Petrolito), through the Open Multilingual Wordnet | Italian words and Italian definitions of the synsets | [ODC-BY 1.0](https://opendatacommons.org/licenses/by/1-0/) | `data/wordnet/` |
| Persian WordNet (Mortaza Montazery, http://www.pwn.ir), through the Open Multilingual Wordnet | Persian words of the synsets | No formal licence; the author's note says it is free to use anywhere | `data/wordnet/` (kept separable: `trim-wordnet --skip fwn`) |
| Italian Wiktionary ([Wikizionario](https://it.wiktionary.org/)), through [kaikki.org](https://kaikki.org/itwiktionary/), 2026-12-18 | Italian words, definitions, pronunciation, forms, examples and translation tables; credited on word cards it fills | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) and [GFDL](https://www.gnu.org/licenses/fdl-1.3.html) | `data/sources/itwiktionary/` |
| [Wikidata](https://www.wikidata.org/wiki/Wikidata:Lexicographical_data) lexemes, dump of 2026-12-16 | Words, forms, meanings and their items for the four languages; credited on word cards it fills | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | `data/sources/wikidata/` |
| [Tatoeba](https://tatoeba.org) | Example sentences and their translations, and the sentences of the study board; each keeps its Tatoeba id | [CC BY 2.0 FR](https://creativecommons.org/licenses/by/2.0/fr/) (some sentences [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)) | `data/examples/`, `data/sentences/` |
| [WALS Online](https://wals.info), World Atlas of Language Structures (Matthew S. Dryer and Martin Haspelmath, eds. 2013) | Facts the grammar notes on study board sentences rest on: word order, articles, case, subject pronouns, person endings, negation. Shortened and reworded; each note names its chapter | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | `data/sentences/notes.jsonl` |
| [English Wikipedia](https://en.wikipedia.org) (its contributors) | Facts the notes on study board sentences rest on. Shortened and reworded; each note links its article | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | `data/sentences/notes.jsonl` |
| Listanti and Torregrossa 2024, [Applied Psycholinguistics](https://doi.org/10.1017/S014271642400002X); Haig and others 2024, [on what follows the verb in West Asian languages](https://refubium.fu-berlin.de/bitstream/fub188/46339/1/395-HaigEtAl-2024.pdf) | What the notes say of an Italian and of spoken Persian word orders. Shortened and reworded | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | `data/sentences/notes.jsonl` |
| [Open English Wordnet](https://en-word.net/) 2026 edition (Open English Wordnet team), mapped to Princeton 3.0 through the [Collaborative Interlingual Index](https://github.com/globalwordnet/cili) | Newer English words and definitions of the synsets | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) (and the WordNet license for what it keeps from Princeton); CILI [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | `data/wordnet/` |
| [NorthEuraLex](http://northeuralex.org) (Dellert, Daneyko, Münch et al. 2020), through [lexibank](https://github.com/lexibank/northeuralex) | About 1,000 core meanings with words and IPA in all four languages, linking those words across languages | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) (lexibank edition; original [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)) | `data/sources/northeuralex/` |
| [wordfreq](https://github.com/rspeer/wordfreq) (Robyn Speer and contributors) | Word frequency | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) (data); Apache 2.0 (code) | `data/frequency/` |
| [Lilak](https://github.com/b00f/lilak) (Mostafa Sedaghat Joo) | Persian word forms | Apache 2.0 | `data/sources/lilak/` |
| [WOLD](https://wold.clld.org/), World Loanword Database (Haspelmath and Tadmor, eds.; English vocabulary by Anthony Grant), through [lexibank](https://github.com/lexibank/wold) | Borrowing ratings, dates and recorded sources of English words | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | `data/sources/wold/` |
| [Morph-it!](https://docs.sslmit.unibo.it/doku.php?id=resources:morph-it) 0.4.8 (Marco Baroni and Eros Zanchetta) | Italian word forms | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/), used under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) as it allows; also LGPL | `data/sources/morphit/` |
| [ipa-dict](https://github.com/open-dict-data/ipa-dict) (American English list, from [CMUdict](http://www.speech.cs.cmu.edu/cgi-bin/cmudict) via cmudict-ipa) | Pronunciations of English words Wiktionary gives none for | MIT | `data/sources/ipadict/` |
| [WikiMatrix](https://github.com/facebookresearch/LASER/tree/main/tasks/WikiMatrix) (Schwenk, Chaudhary, Sun, Gong and Guzmán 2019), from Wikipedia | Sentence pairs showing common words next to their translations | CC BY-SA | `data/wikimatrix/` |
| [CLICS⁴](https://github.com/clics/clics4) (Tjuka, Forkel, Rzymski and List 2026) | Colexifications (one word for two meanings) across languages | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | `data/clics/` |
| [Camel Morph MSA](https://github.com/CAMeL-Lab/camel_morph) v1.0 © 2024 New York University Abu Dhabi (CAMeL Lab; Khairallah, Khalifa, Marzouk, Nassar and Habash 2024) | Roots and patterns (أوزان) of Arabic words, marked "analyzer" in the app, and what Arabic word forms can be for the grammar reader of typed sentences. Only the word, its root, its pattern and its part of speech are kept, rewritten in this project's form; the database's glosses are not copied | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | `data/morphology/` |
| [Universal Dependencies](https://universaldependencies.org/) treebanks: English EWT and ESLSpok, Italian MarkIT, ParlaMint, Valico and TWITTIRO, Persian PerDT and Seraji, Arabic NYUAD and PUD | What the small grammar reader of typed sentences learned from; none of their text is in the app | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) and [3.0](https://creativecommons.org/licenses/by-sa/3.0/) | `data/typed/` |
| [fastText](https://fasttext.cc/docs/en/aligned-vectors.html) aligned word vectors (Joulin, Bojanowski, Mikolov, Jégou and Grave 2018) | What words the grammar reader treats alike, made much smaller | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) | `data/typed/` |
| [MADLAD-400 3B](https://huggingface.co/google/madlad400-3b-mt) (Google Research; Kudugunta et al. 2023) | Outside the app, it taught the grammar reader and judged the word orders that the scorer and the judge of typed sentences learned from; the model itself is not in the app | [Apache 2.0](https://www.apache.org/licenses/LICENSE-2.0) | `data/typed/` |
| [Wikipedia's content translations](https://dumps.wikimedia.org/other/contenttranslation/) | Which words say the same in two languages, and which Persian words stand together; only counts are kept | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | `data/typed/` |
| Ottorino Pianigiani, *Vocabolario etimologico della lingua italiana* (1907), read anew from the [Internet Archive](https://archive.org/)'s scans of [volume 1](https://archive.org/details/vocabolarioetim00piangoog) and [volume 2](https://archive.org/details/VocabolarioEtimologicoDellaLinguaItaliana2) | Etymologies of Italian words that Wiktionary gives none for; each is credited "Pianigiani, 1907" in the app | Public domain (the author died in 1926) | `data/etymology/pianigiani/` |

Planned, not yet used:

| Source | Will be used for | License |
| --- | --- | --- |
| Lane's Arabic-English Lexicon (1863) | Classical Arabic roots and meanings | Public domain text; licence of the digital edition to be confirmed |

When a source is ingested, its name and license must be added here and to each
link's `sources`.

## Fonts

- [Noto Naskh Arabic](https://fonts.google.com/noto/specimen/Noto+Naskh+Arabic), SIL Open Font License 1.1
- [Vazirmatn](https://github.com/rastikerdar/vazirmatn), SIL Open Font License 1.1
- [Noto Sans Arabic](https://fonts.google.com/noto/specimen/Noto+Sans+Arabic), SIL Open Font License 1.1 (font choice in the settings)
- [Amiri](https://www.amirifont.org/), SIL Open Font License 1.1 (font choice in the settings)
- [Atkinson Hyperlegible](https://www.brailleinstitute.org/freefont/), SIL Open Font License 1.1 (font choice in the settings)

All are bundled through the `@fontsource` and `@fontsource-variable` packages; the three choices in the settings download only when chosen.

## Software

SvelteKit and Svelte (MIT), Vite (MIT), Vitest (MIT), Playwright (Apache 2.0),
axe-core (MPL 2.0), jsonschema (MIT), pytest (MIT), SQLite (public domain) with its WebAssembly
package (Apache 2.0) and Emscripten (MIT), clsx, devalue and esm-env (MIT). Typed sentences are translated on the
reader's own device by Firefox's translator: the Bergamot engine and Mozilla's translation models (both MPL 2.0),
which are fetched when the site is built.

## License texts

The license texts of what the app bundles are in `web/licenses/`, and the Credits page shows them.
When a package or a source is added that asks for its notice to be kept, add it to
`web/licenses/index.json`; a test fails if a package the app depends on is missing there.
