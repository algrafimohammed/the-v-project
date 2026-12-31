# Word meanings across languages

Compare what words mean across **Arabic (MSA), English, Italian and Persian**.
Pick two words and a Venn diagram shows the meanings they share and the meanings
only one of them has.

The app reads every word of the open dictionaries (about 329,000 words in the four
languages) from on-device databases: each language downloads the first time it is used and
then works offline (see [Per-language downloads](#per-language-downloads)). The prototype's
50 hand-made word groups (233 words, 286 meanings) sit on top, joined to the dictionary
meanings they share. Dictionary links show straight away, tagged Source `dictionary`; links
the AI review proposes show only once both models agree (see [Review](#review)).

## Layout

```
data/                  Master data (JSONL), the single source of truth. CC BY-SA 4.0.
  concepts.jsonl       Meanings with stable IDs and glosses in all four languages
  {ar,en,it,fa}/entries.jsonl   Words (lemma, forms, transliteration, …)
  {ar,en,it,fa}/links.jsonl     Word ↔ meaning links with rank, tags, sources, status
  tags.json            Allowed tag values with labels in four languages
  wordlist.json        The 50 groups in this prototype
  wiktionary/          Trimmed Wiktionary (kaikki.org) data for the four languages
  wordnet/             Trimmed open wordnets: Princeton (English), Arabic WordNet,
                       MultiWordNet and ItalWordNet (Italian), Persian WordNet, keyed by synset
  sources/             Extra dictionaries: Italian Wiktionary, Wikidata lexemes, NorthEuraLex,
                       Lilak (Persian forms), WOLD (English loanwords)
  frequency/           Word frequency per language (wordfreq)
  wikimatrix/          Sentence pairs from Wikipedia showing words next to their translations
  clics/               Colexifications: meaning pairs languages often put in one word (CLICS⁴)
  examples/            Tatoeba example sentences per word (downloaded on demand by the app)
  sentences/           Sentences of the study board: translations linked part by part, word orders,
                       and notes on the grammar, each with its source
  linked/              Meanings linked across languages from Wiktionary's translations
                       and the wordnets (made by `link-wiktionary`)
  ai/                  Two-model AI review of the meanings the dictionaries left unlinked
                       (votes, approved links, disputed and spot-check queues)
pipeline/              Python: validate, build, review queue, Wiktionary and wordnet trimming, linking
shared/                Test cases both Python and the site must agree on
web/                   SvelteKit static site (adapter-static, prerendered)
docs/ACCESSIBILITY.md  How the site meets WCAG 2.2 AA and how it is tested
```

Built files (`build/`, `web/static/data/`, SQLite files, raw downloads) are not
committed; the pipeline makes them (`python -m wordpipe build`, a couple of minutes).

## Quick start

Needs Python 3.11+ and Node 22.17+, 24 or 26+ (with npm). Run the commands from the
repository folder.

### 1. Set up the pipeline (once)

Make a virtual environment inside `pipeline/` and install the pipeline into it.
This installs `jsonschema` and `pytest` too.

macOS and Linux:

```sh
cd pipeline
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -e ".[test]"
```

Windows, Git Bash:

```sh
cd pipeline
python -m venv .venv
source .venv/Scripts/activate
python -m pip install -e ".[test]"
```

Windows, PowerShell:

```powershell
cd pipeline
python -m venv .venv
.venv\Scripts\Activate.ps1
python -m pip install -e ".[test]"
```

If PowerShell refuses to run the activate script, run
`Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once, then try again.

Each time you open a new terminal, activate the environment again (the
`source` or `Activate.ps1` line) before running the pipeline. Installing from
`requirements.txt` with `python -m pip install -r requirements.txt` also works.

### 2. Build the data

From `pipeline/`, with the environment active:

```sh
python -m wordpipe validate      # check the JSONL files
python -m wordpipe build         # build/work.sqlite, the per-language downloads in web/static/data/
python -m pytest                   # pipeline tests
```

The build also needs Node.js (20 or later), which packs the words.

After the install, `wordpipe validate` and `wordpipe build` work as short
forms too.

### 3. Run the site

```sh
cd ../web
npm ci
npm run dev                         # open http://localhost:5173/ar/
```

`npm run dev` and `npm run build` rebuild the word data first whenever
`data/` or the pipeline is newer than it, so a `git pull` that changes the
words shows on the next start. If that rebuild fails (for example, Python
isn't set up yet), they say so and start anyway; run `npm run data` once it
is. After you change anything in `data/` while the site is running, run
`npm run data` and reload the page.

### Checks

```sh
cd web
npm test                            # unit tests (search on the built databases, Venn, normalization)
npm run check                       # types + Svelte accessibility warnings (fails on any warning)
npm run build && npx playwright install chromium && npm run test:a11y
```

## Data format

One JSON object per line. IDs never change and are never reused. Three words are the
exception: عالم, أم and گرم had a numbered ID for each of their readings, and each has
one ID now (`ar:عالم`).

- **Entry** `{"id":"ar:عين","lang":"ar","lemma":"عين","vocalized":"عَيْن","translit":"ʿayn","pos":"noun","kind":"word","forms":["عيون",…],"variety":"msa"}`.
  Words written alike are one entry, whatever their readings: `ar:عالم` is both
  عالَم (world) and عالِم (scholar), and a link's `vocalized` can say which.
- **Concept** `{"id":"eye_organ","kind":"meaning","gloss":{"ar":…,"en":…,"it":…,"fa":…},"sources":[…],"status":"proposed"}`.
  `kind` is `meaning`, or `use` for set phrases and formulas (greetings, "enjoy your meal").
- **Link** `{"entry":"ar:عين","concept":"eye_organ","rank":1,"pos":"noun","tags":{"register":["literary"]},"sources":[{"type":"ai","name":"Claude","date":"2026-12-17"}],"status":"proposed","confidence":0.9}`.
  `sources[].type` is the Source tag: `dictionary`, `ai` or `human`; a link can
  have several. `status` is `proposed`, `approved` or `rejected`, kept separate
  from the source. Tags come from `data/tags.json` (region, period, register,
  domain, function; at most two values each).

`python -m wordpipe validate` checks the schema, IDs, cross-references, tag
values, rank order, wrong-script letters (Arabic ي/ك in Persian and the reverse)
and that approved links carry a review record.

### Search normalization

Search keys are computed in `pipeline/wordpipe/normalize.py` and the query is
folded the same way in `web/src/lib/normalize.ts`; `shared/normalization_cases.json`
tests both. Folding: Arabic diacritics and tatweel removed, أ إ آ ٱ → ا, ى → ي,
ة → ه; Persian ی/ک and Arabic ي/ك match; zero-width non-joiner and other
invisible characters ignored; Latin accents and case folded. Inflected forms
(plurals, conjugations, forms with the article) are keys of their lemma, a
leading "ال" is optional, and when nothing fits, typing mistakes are forgiven
("did you mean"): one in a word of three to five letters, two from six on, with
two swapped letters counting as one. The words themselves are always shown as
written.

## Per-language downloads

`python -m wordpipe build` (code in `pipeline/wordpipe/publish.py`) turns `data/` into the
files the app downloads, in `web/static/data/`:

```
manifest.json                 versions, file names and sizes (the app checks it on each visit)
tags.json                     tag labels
<lang>/<version>/core.bin     the most common words with all their meanings (up to 6,000 words and 2.5 MB)
<lang>/<version>/full.bin     the whole language, with the meanings only its words have (2 to 6.5 MB)
concepts/<version>/<lang>.bin the meanings several languages share, each in one of these files (1 to 2 MB);
                              manifest.json says which ones a whole language needs
<lang>/<version>/kb/, eb/     per-word files: search key → word ids, word id → the word with its
                              meanings and the words that share them
<lang>/<version>/xb/          example sentences (Tatoeba) per word, read only when asked for
concepts/<version>/cb/        meanings by id, for a meaning opened before its languages are here
sentences/<version>/          the study board's sentences, and their notes in each language of the app
```

A `<version>` is worked out from the files in the folder, so an address always holds the same file.

**The word files** (`.bin`) are a tenth the size of the SQLite databases they took the place of, and stay
packed on the device and in memory: a word is unpacked when it is asked for. `pipeline/wordpipe/pack.mjs`
(plain Node.js, nothing to install) writes them and `web/src/lib/db/store.js` says how they are laid out and
reads them. Every word, meaning and search key is read back and compared before the build goes on, and
`web/src/lib/search.test.ts` compares them, and what hundreds of searches find, with the same words in a
database (`build/snapshots/`). A new language adds its own file and one of shared meanings, about 5 MB together.

What a word shows, in order: the hand-made master links; the dictionary links in `data/linked/`
minus the ones both review models rejected (`data/ai/rejected/`); the AI links in `data/ai/links/`
(only where both models agreed); and meanings no link reaches yet, as meanings of that word
alone, tagged "Not linked yet". A master meaning and the dictionary meaning the same words carry
in three of the four languages, with a content word in common, are one meaning, so the prototype's
words overlap with every other word.

In the app (`web/src/lib/dictionary.svelte.ts` and `web/src/lib/db/`), a worker keeps the
word files in the origin private file system, reads a language's into memory when something of it is asked
for, and searches them (`db/lookup.ts`):

- a language's **core pack** downloads the first time the language is searched or shown;
- the **whole language** follows in the background for the languages you use (saved on the
  Languages page, or a word of it on the canvas), unless the device says it is on mobile data
  or saving data (a setting on the Languages page allows mobile data);
- until then, words come from the per-word files, so a word typed in full is always found;
- `navigator.storage.persist()` is asked once, so the browser keeps the files;
- a language downloads again only when its version in `manifest.json` changes (no deltas yet);
- browsers that can't keep files keep the core pack in memory and read the rest from the per-word
  files.

**Devices with databases from before** (versions of the app until December 2026 kept SQLite databases)
go on reading them, with SQLite (WASM, `db/legacy.ts`), until the word files are down; then the databases
are removed. SQLite is loaded only there.

**Several tabs share one open dictionary.** Each tab's worker asks for one lock (Web Locks). The one that
gets it reads the files (`db/engine.ts`) and answers for every tab over a `BroadcastChannel`; the others only
keep the code at hand, to take over offline too, and read no words. When its tab closes or crashes, the browser
passes the lock on, the next worker opens the files, and whatever was not answered yet is asked again there. Downloads and
removals show in every tab, and two tabs that want the same download share it. A phone puts hidden
tabs to sleep, so there a hidden tab gives the lock up once nothing is downloading. A tab works on
its own (words in memory and per-word files) without locks or channels between tabs, and while the
tab with the files doesn't answer; it goes back to the shared dictionary by itself.

**Saved items are one pool too** (`web/src/lib/saved.svelte.ts`): every change first takes in what
other tabs have written, every tab shows it at once, and changes made at the same moment in two
tabs are both kept. An item open in one tab and deleted in another stays open and can be saved
again; one changed in both is kept as two.

**Settings are the same in every tab, and each tab has its own canvas** (`web/src/lib/tabstore.ts`).
A change to a setting takes in the other tabs' first and shows in all of them. A canvas is kept under
its tab's name, so tabs don't write over each other's and a reload finds its own. When a tab closes,
its canvases wait on the device (the last eight tabs'): the next tab opened without words in its
address takes over the last one closed. With none waiting, a new tab starts with a copy of the
latest canvas.

Search uses the same keys as before (folded Arabic, Persian and Italian spellings, inflected forms,
transliterations, an optional "ال", typing mistakes forgiven) from the `keys` table; meaning search uses
FTS5. The Languages page shows what is on the device, with progress, and lets you download or
remove a language.

Sizes (data version of 2026-12-19; compressed download / on the device):

| Language | Words | Core pack | Full download | On the device |
| --- | --- | --- | --- | --- |
| Arabic | 48,989 | 2.5 MB | 12.0 MB | 39 MB |
| English | 75,800 | 2.5 MB | 20.5 MB (2 parts) | 58 MB |
| Italian | 156,247 | 2.5 MB | 25.5 MB (2 parts) | 79 MB |
| Persian | 47,665 | 2.3 MB | 7.9 MB | 24 MB |

Cloudflare Pages takes files up to 25 MiB and 20,000 files per site; the build writes about
6,600 files. These files are built, not committed, so a Pages project builds them itself, with
`pip install -r pipeline/requirements.txt && cd pipeline && python -m wordpipe build && cd ../web && npm ci && npm run build`
as the build command and `web/build` as the output folder.

### Uploading to Cloudflare Workers

From `web/`, after `npm run build`:

```sh
npx wrangler deploy --name <the site's name on Cloudflare>
```

`web/wrangler.jsonc` says what goes up: the built files, and the small program in
`web/src/worker/` that takes reports. One build can go to several sites, one upload each.

## Reports

"Report a problem", in the settings of the side menu, opens a box to describe a problem or write a
comment. It shows everything that goes with the report: the page's address, the words on the
screen, the browser and the app's version. Nothing else is sent.

`web/src/worker/index.ts` takes the report on the site's own address (`/api/report`), checks it, and
adds it to a private list: the issues of the private repository named in `web/wrangler.jsonc`. It keeps
and logs nothing, takes at most 20 reports an hour and 100 a day from everyone together, and passes on
no IP address. On another host, or without the key below, the box says that the report wasn't sent.

Each site needs one secret on Cloudflare, `REPORTS_KEY`: a fine-grained GitHub token for that one
repository, with **Issues: Read and write** and nothing else. The private repository should have no
workflows, and a `.coderabbit.yaml` that turns off `issue_enrichment.auto_enrich` where CodeRabbit
can see it.

If spam gets through, the next step is Cloudflare Turnstile. It is left out for now because it loads
a script from another site, which the content security policy doesn't allow today.

## Review

Every link starts as `proposed`. To work through them:

```sh
cd pipeline
python -m wordpipe review                 # build/review.md, least confident first
python -m wordpipe approve ar:عين spy --by Mohammed --note "ok, literary"
python -m wordpipe reject en:salt wit_charm --by Mohammed
```

`approve`/`reject` change one line in place and add a `review` record.

### AI review of unlinked meanings

Gemini and a second checker (Cloudflare Workers AI, Groq or OpenRouter, whichever has free
capacity that day) review the meanings the dictionaries left unlinked; a link is approved when
both pick the same concept, and disagreements wait for a person:

```sh
python -m wordpipe ai-review --limit 40      # needs GEMINI_API_KEY and a second checker's key (see data/ai/README.md)
python -m wordpipe ai-resolve --by Mohammed  # decide the disputed meanings and spot checks
```

The GitHub Action `ai-review` runs it daily and by hand and commits the results to `data/ai/`.
See [`data/ai/README.md`](data/ai/README.md) for the rules, files, secrets and limits.

### Wiktionary (kaikki.org)

```sh
python -m wordpipe ingest-kaikki raw/kaikki-en.jsonl.gz --lang en
```

stages senses, forms and translations for our words in `build/work.sqlite`
(tables `kaikki_*`, each row with its source and license). It never writes to
`data/`; turning staged senses into links is a review step.

### Linking meanings across languages

```sh
python -m wordpipe link-wiktionary
```

turns Wiktionary's translation tables into shared concepts and links each table's English
meaning and the matching meaning of every listed Arabic, Italian and Persian word to it
(Source tag `dictionary`). A meaning is linked only when one can be picked with confidence;
the rest go to a review queue for the AI review step. Each link records how it was chosen
and a confidence. See [`data/linked/README.md`](data/linked/README.md) for the files, the
methods and the current coverage in `data/linked/meta.json`.

The same command then adds the open wordnets in `data/wordnet/`: each synset joins the
Wiktionary concept with the same meaning (or becomes a concept of its own), its Arabic and
Italian words are linked to it, and links both sources give are marked as confirmed. To
refresh the wordnets (downloads go to a temporary folder and are deleted):

```sh
python -m wordpipe trim-wordnet
```

It also reads the extra dictionaries in `data/sources/` (Italian Wiktionary, Wikidata; see
its README for the refresh commands). Example sentences come from Tatoeba:

```sh
python -m wordpipe build-examples
```

## Accessibility

Built to WCAG 2.2 AA; details and test coverage in
[docs/ACCESSIBILITY.md](docs/ACCESSIBILITY.md).

## License

Code: GNU Affero General Public License, version 3 only (`AGPL-3.0-only`, [LICENSE](LICENSE)).
Data: CC BY-SA 4.0 ([data/LICENSE.md](data/LICENSE.md)), a separate work with its own license.
Sources and fonts: [CREDITS.md](CREDITS.md). Sending changes: [CONTRIBUTING.md](CONTRIBUTING.md).

> A tool that compares what words mean across languages.
> Copyright (C) 2026 Mohammed Algrafi
>
> This program is free software: you can redistribute it and/or modify it under the terms of
> the GNU Affero General Public License as published by the Free Software Foundation, version 3.
>
> This program is distributed in the hope that it will be useful, but WITHOUT ANY WARRANTY;
> without even the implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.
> See the GNU Affero General Public License for more details.
>
> You should have received a copy of the GNU Affero General Public License along with this
> program. If not, see <https://www.gnu.org/licenses/>.

This covers the code in this repository, except where a file says otherwise. If you change the
code and let people use your version over a network, the license asks you to offer them your
version's source code. The app itself doesn't name the code's license or link to this repository
(a test keeps it that way); it credits every source and carries the licenses of what it bundles,
from [web/licenses/](web/licenses/).

**Versions published before December 25, 2026 stay under the MIT license.** They came out in an earlier
repository, so they aren't in this one's history. Any copy that came with the MIT license keeps it.

© 2026 Mohammed Algrafi
