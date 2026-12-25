# Meanings linked across languages (dictionary layer)

Built from Wiktionary's translation tables (`data/wiktionary/`), the open wordnets
(`data/wordnet/`), Wikidata lexemes and the Italian Wiktionary (`data/sources/`) by

    cd pipeline
    python -m wordpipe link-wiktionary

Do not edit these files by hand: change the code or the Wiktionary data and run the command
again. CI runs it and fails if the files here are out of date. Licence: CC BY-SA 4.0 and GFDL
(Wiktionary contributors), plus the wordnets' licences listed in `../wordnet/README.md`
and CC0 for Wikidata.
Every concept and link here has the Source tag `dictionary`; a link that came from or was
confirmed by another dictionary also lists its dictionaries by name in `dictionaries`. A link or
queued meaning whose gloss is not in English says its language in `gl`; a queued meaning from a
word only an extra dictionary has says which in `src`.

This layer is separate from the hand-checked master (`data/concepts.jsonl`,
`data/<lang>/links.jsonl`). The AI review reads its queue (results in `../ai/`), and the
per-language downloads (`pipeline/wordpipe/publish.py`) put it in the app.
These links are meant to show in the app without waiting for that review; it checks them later and
lists any that both models reject in `../ai/rejected/`, which the app leaves out.

## Files

- `concepts-NNN.jsonl`: one concept per Wiktionary translation table, that is, per meaning of
  an English word that has translations into Arabic, Italian or Persian (`wk_…`), plus one per
  NorthEuraLex meaning that no table matches (`nel_<number>`), one per wordnet synset that
  no table matches (`wn_<synset id>`) and one per Wikidata item that nothing matches
  (`wd_<item>`). `wordnet` and `wikidata` list the Princeton WordNet 3.0 synsets and Wikidata
  items a concept stands for; `concepticon` lists the Concepticon concept sets of the
  NorthEuraLex meanings matched to it, the ids CLICS uses in `../clics/`.
  `{"id":"wk_…","kind":"meaning","gloss":{"en":"organ"},"definition":"An organ through which animals see.","anchor":"en:eye|noun",…}`
- `<lang>/links-NNN.jsonl`: one meaning of a word linked to a concept.
  `{"concept":"wk_…","sense":"ar:عين|noun|6c1f…","word":"عين","pos":"noun","gloss":"eye (organ)","confidence":0.9,"method":"table+gloss",…}`
  A sense id ending in `|word` links the word as a whole, when the meaning can't be told
  (the table sits on the English word, not one of its meanings) or Wiktionary has no page for
  the word (the table is all we know of it).
- `<lang>/queue-NNN.jsonl`: meanings with no link yet, for AI review. `reason` is
  `ambiguous` (a table lists the word but no single meaning could be picked; `candidates`
  are the concepts that might fit), `no-translation` (no table lists the word) or `no-table`
  (an English meaning with no translation table).
- `meta.json`: counts, coverage per language, and the confidence of each method.

## How a meaning is chosen

A table names a word, not one of its meanings, so for each listed word:

| Method | Confidence | When |
| --- | --- | --- |
| `table+gloss` | 0.9 | Exactly one meaning's English gloss gives the English word ("eye (organ)" for *eye*) |
| `table+gloss+label` | 0.8 | Several glosses give it; only one shares the most words with the table's label |
| `table+gloss-plain` | 0.75 | Several glosses give it and the label favours none; only one gives the English word alone ("head" beside "head (enumerator for cattle)") |
| `table-word-only` | 0.8 | Wiktionary has no page for the listed word, so it is linked as a word |
| `table+only-sense` | 0.7 | The word has one meaning, and its gloss shares a word with the table |
| `table+label` | 0.6 | No gloss gives the English word; only one meaning shares words with the label |
| `gloss-names-word` | 0.6 | No table lists it, but its gloss is an English word with one meaning, and nothing else in the gloss disagrees |

On the English side: `en:table-on-sense` 0.95 (the table sits under that meaning),
`en:only-sense` 0.9, `en:table-on-word` 0.85 (linked as a word), `en:label` 0.75.
A table that listed an inflected form, followed to its word, loses 0.1.

Anything else is not guessed: two meanings that fit equally, a single meaning whose gloss
shares nothing with the table (often a near synonym), another part of speech. Those wait in
the queue.

A subsense in kaikki repeats its parent's gloss first ("eye (organ); envy, the evil eye");
only its own part counts when matching.

Ids are stable while Wiktionary's text stays the same: a concept id hashes the English word,
part of speech, table label and the meaning the table sits on; a sense id hashes its gloss.

## The wordnet step

After the tables, each synset in `data/wordnet/` (English, Arabic, Italian and Persian words sharing
one meaning) is matched to a Wiktionary concept anchored on one of its English words with the same
part of speech. A candidate scores 2 for each Arabic or Italian word of the synset already
linked to it and 1 for each content word its gloss shares with the synset's definition; the
top one wins if it is alone at the top and has a shared word plus a shared gloss word, two
shared words, or two shared gloss words. Otherwise the synset becomes a concept of its own
(`wn_…`), but only if one of its Arabic or Italian words can be linked to it.

Each Arabic, Italian and Persian word is then linked to one of its Wiktionary meanings by the same
gloss rules as a table, trying each English word of the synset; all picks must agree.

| Method | Confidence | When |
| --- | --- | --- |
| `wordnet+gloss` | 0.85 | Only this meaning's gloss names one of the synset's English words |
| `wordnet+gloss+label` | 0.75 | Several do; the synset's definition picks one |
| `wordnet+gloss-plain` | 0.7 | Several do; one gives the English word alone |
| `wordnet+only-sense` | 0.7 | The word's one meaning, sharing a word with the synset |
| `wordnet+label` | 0.55 | No gloss names an English word; only this one shares words with the definition |
| `wordnet-word-only` | 0.75 | Wiktionary has no page for the word, so it is linked as a word |
| `en:wordnet-sense` | 0.8 | An English word of the synset; its meaning picked by the definition |

A link that rests on Arabic WordNet alone starts 0.1 lower, and on the Persian WordNet alone 0.25 lower. A link Wiktionary already made that
a wordnet also gives gains 0.05 (up to 0.95) and lists both dictionaries. Words a synset holds
whose meaning can't be picked go to the queue as `ambiguous`, with the concept as a candidate.

## NorthEuraLex, Wikidata and the Italian Wiktionary

The same matching runs before the wordnets for NorthEuraLex, and after them for the other two,
with these groups:

- **NorthEuraLex**: the words of all four languages for one of its meanings form a group; its
  English gloss gives the English words. A word Wiktionary lacks is linked as it is
  (`northeuralex-sense`, 0.85). A group no concept matches becomes `nel_<number>`, with the
  meaning's Concepticon id.
- **Wikidata**: all meanings of Arabic, English, Italian and Persian lexemes that name the same
  Wikidata item (and part of speech) form a group; the English ones give the English words and
  the definition. A meaning of a word Wiktionary lacks is linked as it is (`wikidata-sense`,
  0.85); otherwise the word's Wiktionary meaning is picked as above. A group no concept matches
  becomes `wd_<item>`.
- **Italian Wiktionary**: each translation table of an Italian entry (the Italian word plus the
  English, Arabic and Persian words listed for one of its meanings) is a group. Having no
  English definition, it may also match the only concept its English word has, 0.1 lower, and
  it never makes a concept of its own. An Italian word only this dictionary has is tied to the
  meaning whose Italian gloss shares words with the table's label (`itwikt+it-label`, 0.65) or
  to its one meaning (`itwikt+it-only-sense`, 0.6).

Methods are named `<source>+gloss`, `<source>+label` and so on, with the wordnet confidences;
the Italian Wiktionary's are 0.05 lower. A word the extra dictionaries have and Wiktionary does
not becomes an entry of its own, so its unlinked meanings wait in the queue like any other.
