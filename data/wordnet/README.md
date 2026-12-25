# Open wordnets

A wordnet groups the words that share one meaning into a *synset*. The Open Multilingual
Wordnet keys the Arabic and Italian wordnets to Princeton WordNet 3.0 synsets, so one synset
id ties English, Arabic and Italian words to the same meaning. `link-wiktionary` uses these
files as a second dictionary next to Wiktionary (see `../linked/README.md`).

Made by

    cd pipeline
    python -m wordpipe trim-wordnet

which downloads the sources below into a temporary folder, keeps every synset that has at
least one Arabic or Italian word, and deletes the downloads. Do not edit these files by hand.

## Sources and licences

| Code | Source | Words | Licence |
| --- | --- | --- | --- |
| `pwn` | Princeton WordNet 3.0 (NLTK data package, pinned commit) | English words and definitions | WordNet 3.0 license, notice below |
| `oewn` | Open English Wordnet 2026 (its source files, pinned commit), mapped to Princeton 3.0 ids through CILI | Newer English words and definitions, which replace Princeton's where a synset maps (adverbs keep Princeton's) | CC BY 4.0 |
| `awn` | Arabic WordNet v2, as packaged by the Open Multilingual Wordnet (omw-data, pinned commit) | Arabic | CC BY-SA 3.0 |
| `mwn` | MultiWordNet 1.5, Italian, as packaged by the Open Multilingual Wordnet | Italian | CC BY 3.0 |
| `iwn` | ItalWordNet, as packaged by the Open Multilingual Wordnet | Italian, Italian definitions | ODC-BY 1.0 |
| `fwn` | Persian WordNet (Mortaza Montazery), as packaged by the Open Multilingual Wordnet | Persian | No formal licence; see below |

The first four allow copying, changing and sharing, also commercially, with credit. CC BY-SA 3.0
lets adaptations be shared under CC BY-SA 4.0, the licence of this data folder. Exact
download addresses and counts are in `meta.json`.

The Persian WordNet has no formal licence. Its author's note, kept with it in the Open
Multilingual Wordnet, reads: "This version of Persian WordNet is the result of my research on
automatic construction of WordNet. It's free and you can use it everywhere you want." It was
added on the project owner's decision (2026-12-18) and is kept separable: to take it out, run
`python -m wordpipe trim-wordnet --skip fwn` and then `python -m wordpipe link-wiktionary`.

Credits:

- Arabic WordNet: Black W., Elkateb S., Rodriguez H., Alkhalifa M., Vossen P., Pease A.,
  Bertran M., Fellbaum C. 2006. *The Arabic WordNet Project*. LREC 2006. Abouenour L.,
  Bouzoubaa K., Rosso P. 2013. *On the evaluation and improvement of Arabic WordNet coverage
  and usability*. Language Resources and Evaluation 47(3).
- MultiWordNet: Pianta E., Bentivogli L., Girardi C. 2002. *MultiWordNet: Developing an
  Aligned Multilingual Database*. First International Conference on Global WordNet.
- ItalWordNet: ILC-CNR Pisa (Roberto Bartolini); spelling fixes by Tommaso Petrolito.
- Persian WordNet: Mortaza Montazery (automatic construction), http://www.pwn.ir
- Open Multilingual Wordnet: Bond F., Paik K. 2012; Bond F., Foster R. 2013.

### Princeton WordNet 3.0 notice

WordNet Release 3.0. This software and database is being provided to you, the LICENSEE, by
Princeton University under the following license. By obtaining, using and/or copying this
software and database, you agree that you have read, understood, and will comply with these
terms and conditions.:

Permission to use, copy, modify and distribute this software and database and its
documentation for any purpose and without fee or royalty is hereby granted, provided that you
agree to comply with the following copyright notice and statements, including the disclaimer,
and that the same appear on ALL copies of the software, database and documentation, including
modifications that you make for internal use or for distribution.

WordNet 3.0 Copyright 2006 by Princeton University. All rights reserved.

THIS SOFTWARE AND DATABASE IS PROVIDED "AS IS" AND PRINCETON UNIVERSITY MAKES NO
REPRESENTATIONS OR WARRANTIES, EXPRESS OR IMPLIED. BY WAY OF EXAMPLE, BUT NOT LIMITATION,
PRINCETON UNIVERSITY MAKES NO REPRESENTATIONS OR WARRANTIES OF MERCHANT- ABILITY OR FITNESS FOR
ANY PARTICULAR PURPOSE OR THAT THE USE OF THE LICENSED SOFTWARE, DATABASE OR DOCUMENTATION WILL
NOT INFRINGE ANY THIRD PARTY PATENTS, COPYRIGHTS, TRADEMARKS OR OTHER RIGHTS.

The name of Princeton University or Princeton may not be used in advertising or publicity
pertaining to distribution of the software and/or database. Title to copyright in this
software, database and any associated documentation shall at all times remain with Princeton
University and LICENSEE agrees to preserve same.

## Format

One line per synset in `synsets-NNN.jsonl`:

    {"id":"05311054-n","pos":"noun","gloss":"the organ of sight","en":["eye","oculus","optic"],
     "ar":[{"w":"عَيْن","by":["awn"]}],"fa":[{"w":"چشم","by":["fwn"]}],"it":[{"w":"occhio","by":["iwn","mwn"]}],
     "def":{"it":"organo della vista"}}

- `id`: Princeton WordNet 3.0 synset (offset and part of speech; satellite adjectives are `-a`)
- `gloss`: the English definition, without WordNet's quoted examples
- `ar`, `it`, `fa`: words with the wordnets (`by`) that give them
- `def.it`: an Italian definition, when ItalWordNet or MultiWordNet has one

## Known limits

- Arabic WordNet v2 was partly extended semi-automatically; a spot check found some words in
  the wrong synset, so links resting on it alone start 0.1 lower.
- Only synsets that map to Princeton WordNet 3.0 are here (about 15,600 of ItalWordNet's
  49,000 synsets).
- The Persian WordNet was built automatically; a spot check found about a third of its words
  that Wiktionary has no page for in the wrong synset, so links resting on it alone start
  0.25 lower (0.5 for such words), well below anything else, for the AI review to check.
