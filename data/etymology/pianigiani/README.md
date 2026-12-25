# Italian etymologies from Pianigiani (1907)

Where Italian words came from, for words Wiktionary gives no etymology, read from Ottorino
Pianigiani's *Vocabolario etimologico della lingua italiana* (2 volumes, 1907). The book is public
domain (the author died in 1926). The pages are the Internet Archive's scans of
[volume 1](https://archive.org/details/vocabolarioetim00piangoog) and
[volume 2](https://archive.org/details/VocabolarioEtimologicoDellaLinguaItaliana2), read again with
Tesseract because the old reading garbles many pages.

Everything is done by rule. No step is written or guessed by a model, and an entry whose wording the
rules don't know, or whose origin word can't be read with confidence, is left out.

`it.jsonl` has one line per etymology, in the shape of `data/etymology/it/`: `w` the word, `e` the
steps back, `at` the volume and the page of the scan. Every step also has

- `s`: `pianigiani1907`, its source. The app shows it as "Pianigiani, 1907".
- `old: 1`: an old etymology, not proven outdated. The mark stays in the data and never reaches the app.

**A newer etymology always wins.** The build leaves an entry out as soon as Wiktionary has an
etymology for the word (`standing` in `pipeline/wordpipe/pianigiani.py`), so refreshing Wiktionary's
data is enough. The Italian Wiktionary's texts, which the app doesn't show, only serve as a check: an
entry that names a language they don't, or in another order, counts as outdated and is dropped.

What the letters look like: Latin and other words get a dictionary's spelling when one spelling fits
(`profānus`), Greek ones their Greek letters and usual romanization; otherwise the book's own letters
stay, without the accents that only mark the stress. The steps are `der` ("from") or `formed`: the
book seldom says whether a word was inherited or borrowed. `u: 1` marks what the author himself
doubts ("forse", "sembra") or disputes. His own list of corrections is applied first.

Every etymology kept was then read through. Entries with a misread letter the rules can't catch were taken
out (`LEFT_OUT` and `MISREAD` in `pianigiani.py`), never rewritten.

`meta.json` counts what became of every entry.

## Rebuilding

Needs `poppler-utils`, `tesseract-ocr` with the `ita` and `lat` models, and the Python packages numpy,
Pillow and lxml. Put the two PDFs and the two `_abbyy.gz` files (addresses in
`pipeline/wordpipe/pianigiani_scan.py`) in one folder as `v1.pdf`, `v2.pdf`, `v1_abbyy.gz` and
`v2_abbyy.gz`, and the kaikki.org extracts of the languages in `WORD_LISTS` in another. Then, in
`pipeline/`:

    python3 -m wordpipe pianigiani scan --scans SCANS --readings READINGS   # over an hour on 4 cores
    python3 -m wordpipe pianigiani words --words WORDS EXTRACTS/*.jsonl.gz
    python3 -m wordpipe pianigiani build --readings READINGS --words WORDS --log log.jsonl
