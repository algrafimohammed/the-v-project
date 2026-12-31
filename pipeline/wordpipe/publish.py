"""The per-language downloads the app reads: every word of the four dictionaries, built from data/.

For each language the build writes, under web/static/data/<lang>/<version>/:

  core.bin              the most common words (at most CORE_BYTES), downloaded first
  full.bin              the whole language, in parts of at most PART_BYTES if it is larger than that
                        (Cloudflare Pages serves files up to 25 MiB). Both are word files, packed by
                        pack.mjs and read by web/src/lib/db/store.js
  kb/<n>.json           search key -> word ids, for words the device hasn't downloaded yet
  eb/<n>.json           word id -> the word with its meanings and the words that share them
  xb/<n>.json           word id -> example sentences (Tatoeba), read only when asked for

plus concepts/<version>/<lang>.bin (word files of the meanings that several languages share, each meaning
in one of them; the manifest says which ones a whole language needs) and concepts/<version>/cb/<n>.json
(meaning id -> its gloss and the words of every language that have it), and web/static/data/manifest.json lists them with sizes and a version per language, so a
device downloads a language again only when that language changed.

What a word shows (the decision recorded in data/ai/README.md):
  * hand-made master links (data/<lang>/links.jsonl), first;
  * dictionary links (data/linked/), straight away, with the Source tag `dictionary`,
    minus the ones both review models rejected (data/ai/rejected/);
  * AI links (data/ai/links/), which exist only where both models agreed;
  * meanings no link reaches yet, as meanings of that word alone, marked `unlinked`.

A master meaning and the dictionary meaning that the same words carry in three of the four
languages are one meaning (see bridge()), so prototype words and dictionary words overlap.
"""
from __future__ import annotations

import gc
import gzip
import hashlib
import json
import os
import re
import shutil
import sqlite3
import subprocess
import unicodedata
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, field
from pathlib import Path

from . import LANGS
from .data import DATA, REPO, load
from .linking import exact_key, make_entries
from .normalize import compact_key, plain, search_key, shorten
from .wiktionary import MAX_CARD_FORMS, MAX_FORMS, _fix, clean_ety

FORMAT_VERSION = 3          # bump when the shape of the published files changes
PART_BYTES = 20_000_000     # compressed bytes per snapshot part, under Pages' 25 MiB per file
CORE_BYTES = 2_500_000      # aim for the core pack
CORE_WORDS = 6000           # and no more words than this in it
BUCKET_BYTES = 24_000       # aim for one bucket file, compressed
EQ_PER_LANG = 6             # words per language listed for a meaning (the app shows at most five)
MAX_DEF = 160
WEB_DATA = REPO / "web" / "static" / "data"
SITE = REPO / "build" / "site"

SOURCE_NAMES = {"wiktionary": "Wiktionary", "wikidata": "Wikidata", "itwikt": "Italian Wiktionary",
                "northeuralex": "NorthEuraLex", "lilak": "Lilak", "wold": "WOLD", "ipadict": "ipa-dict", "morphit": "Morph-it!"}
# A dictionary's labels on a meaning that say how it is used, as the app's Use tags. A meaning with
# none of these is in everyday use, which the app shows without storing it.
USAGE_FROM_LABEL = {"obsolete": "dead", "archaic": "old", "dated": "old", "slang": "informal",
                    "colloquial": "informal", "informal": "informal", "vulgar": ("informal", "offensive"),
                    "formal": "formal", "literary": "literary", "poetic": "poetic",
                    # Labels that mark a word as one some readers would rather not see (the app can hide them).
                    "offensive": "offensive", "derogatory": "offensive", "slur": "offensive", "ethnic": "offensive",
                    "pejorative": "offensive", "taboo": "offensive", "rare": "rare", "uncommon": "rare"}
USAGE_ORDER = ["everyday", "informal", "formal", "workplace", "literary", "poetic", "old", "dead", "rare", "offensive"]


# Wiktionary's topic labels that the app's Field tags already name another way.
TOPIC_ALIAS = {old: new for new, olds in {
    "religious": "religion abrahamic-religions monotheism", "sport": "sports racquet-sports netball cheerleading sumo judo pesäpallo",
    "cooking": "cookery culinary cuisine chinese-cuisine indian-chinese-cuisine meats meat vegetable sugar-making",
    "meteorology": "weather", "computing": "informatics computer information-technology computational computer-sciences irc demoscene",
    "aeronautics": "aviation ballooning parachuting skydiving", "soccer": "football", "navy": "naval", "film": "cinematography videography dvd",
    "video-games": "gaming roguelikes", "rail-transport": "railways trains", "sciences": "science scientific scholarly",
    "social-science": "social-sciences", "catholicism": "roman-catholicism", "law-enforcement": "police",
    "dance": "dancing country-dancing", "billiards": "snooker pool pocket-billiards", "horse-racing": "horseracing",
    "climbing": "mountaineering", "sexuality": "sex sexology prostitution seduction-community",
    "mechanics": "mechanical piledriving lubricants", "electricity": "electrical", "wine": "oenology enology",
    "equestrianism": "equitation dressage", "beverages": "beer", "theater": "performing-arts entertainment-industry",
    "carpentry": "woodworking", "tourism": "travel travel-industry", "probability": "probability-theory",
    "cryptocurrency": "cryptocurrencies", "programming": "computer-languages software-compilation lisp", "software": "computer-software linux cad",
    "morphology": "linguistic-morphology", "communications": "communication mail", "dramaturgy": "drama",
    "politics": "political-science parliamentary-procedure economic-liberalism", "property": "real-estate",
    "telephony": "mobile-telephony telephone", "academia": "higher-education colleges", "diving": "underwater-diving",
    "art": "visual-arts visual-art art-history iconography lithography", "psychology": "clinical-psychology psychopathology phrenology",
    "demography": "demographics", "occult": "occultism ayurveda", "cartomancy": "tarot", "journalism": "newspapers",
    "linguistics": "language etymology psycholinguistics", "palaeography": "paleography codicology", "gambling": "blackjack bingo",
    "fortification": "fortifications", "aerospace": "space-science space-sciences",
    "glassblowing": "glassmaking", "crafts": "spinning ropemaking quilting bowmaking smithwork ironworking sailmaking tin-plate-manufacture cutting drafting",
    "physics": "fluid-dynamics hydrodynamics quantum-field-theory", "chemistry": "electrochemistry",
    "ecology": "biogeography limnology", "philosophy": "phenomenology kantianism", "medicine": "speech-therapy speech-pathology andrology pulmonology pneumology traumatology illness parasitology",
    "pharmacology": "pharmaceuticals", "board-games": "scrabble shogi checkers", "games": "rock-paper-scissors paintball rubik's-cube",
    "music": "campanology guitar", "law": "patent-law legal", "printing": "letterpress-typography", "road": "traffic",
    "history": "chronology feudalism", "christianity": "eastern-christianity western-christianity angelology", "healthcare": "health",
    "internet": "blogging", "design": "graphic-design", "textiles": "fabrics", "sewing": "dressmaking", "finance": "financial investment stock-ticker-symbol",
    "stock-market": "stock-exchange", "gemology": "gemmology", "botany": "bryology", "fishing": "fisheries", "mammalogy": "mammals mammology",
    "geography": "orography cities city country countries region glaciology", "malacology": "conchology", "biology": "bioinformatics sociobiology planktology",
    "planetology": "planets astrogeology", "nautical": "maritime", "entomology": "lepidopterology insects", "publishing": "editing",
    "mining": "quarrying", "fashion": "hairdressing", "ichthyology": "fish", "astronomy": "uranography", "number-theory": "analytic-number-theory",
    "arithmetic": "arithmetics", "zoology": "acarology", "smoking": "cigars", "weaponry": "weapon", "falconry": "hawking",
    "radiology": "radiography", "color": "colour", "commerce": "commercial", "automotive": "automobile", "radio": "radio-communications",
    "economics": "capitalism", "neuroscience": "neurophysiology", "oceanography": "geological-oceanography", "buddhism": "buddhist",
    "ethnology": "ethnography", "information-science": "information", "engineering": "aerodynamics",
}.items() for old in olds.split()}
# Labels in the topic lists that name no field of knowledge.
NOT_FIELDS = {"heading", "manner", "time", "location", "technical", "in-technical-contexts", "duration", "temporal-location",
              "temperature", "organization", "state", "stone", "regionalism", "manosphere", "naturism", "acg"}


def field_tags(topics) -> list[str]:
    """Every topic label a dictionary gives a meaning, as the app's Field tags ("domain")."""
    out: list[str] = []
    for t in topics or ():
        v = TOPIC_ALIAS.get(t.lower(), t.lower()).strip()
        if v and v not in out and v not in NOT_FIELDS:
            out.append(v)
    return out


def usage_tags(labels, topics=()) -> dict:
    """The Use tags a dictionary's labels give a meaning, and the Field tags its topics give it,
    as a link's "tags" (empty when none)."""
    found = set()
    for x in labels or ():
        v = USAGE_FROM_LABEL.get(x)
        found.update((v,) if isinstance(v, str) else v or ())
    out = {"usage": [u for u in USAGE_ORDER if u in found]} if found else {}
    fields = field_tags(topics)
    if fields:
        out["domain"] = fields
    return out
AI_SOURCE = {"type": "ai", "name": "Gemini + Workers AI"}
# Short codes for a word in a meaning's list of words: its first source and status.
CODE = {("dictionary", "proposed"): "d", ("ai", "approved"): "a", ("ai", "proposed"): "p",
        ("human", "approved"): "h", ("human", "proposed"): "u", ("author", "proposed"): "c"}

SCHEMA = """
CREATE TABLE meta (k TEXT PRIMARY KEY, v TEXT NOT NULL) WITHOUT ROWID;
CREATE TABLE entries (n INTEGER PRIMARY KEY, id TEXT NOT NULL UNIQUE, pop INTEGER NOT NULL, j TEXT NOT NULL);
CREATE TABLE keys (k TEXT NOT NULL, n INTEGER NOT NULL, w INTEGER NOT NULL, PRIMARY KEY (k, n)) WITHOUT ROWID;
CREATE TABLE concepts (n INTEGER PRIMARY KEY, id TEXT NOT NULL UNIQUE, j TEXT NOT NULL);
CREATE TABLE eq (concept TEXT PRIMARY KEY, j TEXT NOT NULL) WITHOUT ROWID;
CREATE VIRTUAL TABLE gloss USING fts5 (text, content = '', tokenize = 'unicode61 remove_diacritics 2');
"""


def fnv1a(text: str) -> int:
    """32-bit FNV-1a of the UTF-8 bytes; web/src/lib/db/buckets.ts computes the same."""
    h = 0x811C9DC5
    for b in text.encode("utf-8"):
        h ^= b
        h = (h * 0x01000193) & 0xFFFFFFFF
    return h


def bucket(text: str, count: int) -> int:
    return fnv1a(text) % count


def _jsonl(path_glob: Path, pattern: str):
    for p in sorted(path_glob.glob(pattern)):
        with p.open(encoding="utf-8") as f:
            for raw in f:
                if raw.strip():
                    yield json.loads(raw)


def _dumps(obj) -> str:
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":"), sort_keys=False)


@dataclass
class Word:
    """One headword of one language: every part of speech and every dictionary together."""
    id: str
    lang: str
    lemma: str
    entry: dict                                         # the app's entry, without senses
    senses: list[dict] = field(default_factory=list)
    keys: dict[str, int] = field(default_factory=dict)  # compact search key -> weight
    master: bool = False
    pop: int = 0
    examples: list | None = None


def _add_key(w: Word, text: str | None, weight: int) -> None:
    if not text:
        return
    k = compact_key(text)
    if k and w.keys.get(k, 0) < weight:
        w.keys[k] = weight


HEAD_SPLIT = re.compile(r"(?<=\.); (?=[A-Z\u00C0-\u00DE\"“(‘'])")


def sense_heads(full: str, own: str) -> list[str]:
    """The headings a Wiktionary subsense sits under, outermost first.

    kaikki writes a subsense as "Parent sentence.; Heading.; Own sentence.": everything before its
    own part is the chain of senses (or bare headings) it is nested in. The app groups meanings
    under these headings in bubbles inside the word's circle.
    """
    inner = HEAD_SPLIT.split(own)[:-1] if own else []
    if own and full.endswith(own) and len(full) > len(own) + 2:
        prefix = full[: -len(own)].rstrip()
        if prefix.endswith(";"):
            return [h for h in HEAD_SPLIT.split(prefix[:-1]) + inner if h.strip()]
    parts = HEAD_SPLIT.split(full)
    return parts[:-1] if len(parts) > 1 else []


def own_gloss(g: str) -> str:
    """A subsense's own part: kaikki writes "Parent sentence.; Own sentence." when the parent
    meaning has no gloss of its own to strip (linking.make_entries strips the ones it has)."""
    if "; " in g:
        head, rest = g.split("; ", 1)
        if head.endswith(".") and rest[:1].isupper():
            return rest
    return g


def _master_entry(e: dict) -> dict:
    out = {k: e[k] for k in ("id", "lang", "lemma", "pos", "kind")}
    for k in ("vocalized", "translit", "variety", "forms", "ipa", "root", "etymology"):
        if e.get(k):
            out[k] = e[k]
    return out


def _dict_sources(link: dict) -> list[dict]:
    names = link.get("dictionaries") or ["Wiktionary"]
    return [{"type": "dictionary", "name": n} for n in names]


def read_language(lang: str, data_dir: Path = DATA):
    """Wiktionary rows (with form pointers) and the extra dictionaries' rows of one language."""
    from . import sources, wiktionary
    rows = list(wiktionary.read_lang(lang, data_dir / "wiktionary"))
    extra = list(sources.read_all(lang, data_dir / "sources"))
    return rows, extra


@dataclass
class Language:
    lang: str
    words: dict[str, Word]                 # id -> word
    concepts: dict[str, dict]              # concepts this language's words use
    stats: dict


def collect(lang: str, master_entries: list[dict], master_links: list[dict], concepts: dict[str, dict],
            data_dir: Path = DATA, rows_extra=None) -> Language:
    """Every word of one language with its meanings, in dictionary order."""
    from .roots import _norm
    rows, extra = rows_extra if rows_extra is not None else read_language(lang, data_dir)
    fix = _fix(lang)
    stats: dict[str, int] = defaultdict(int)

    # The same entries and sense ids as `link-wiktionary` (see linking.link).
    used: set[str] = set()
    wk_entries, pointers = make_entries(rows, lang, used)
    have = {(exact_key(e.word), e.pos) for e in wk_entries}
    new_rows = [r for r in extra if r.get("s") and (exact_key(r["w"]), r.get("pos") or "") not in have]
    new_entries, _ = make_entries(new_rows, lang, used)

    links: dict[str, list[dict]] = defaultdict(list)
    for l in _jsonl(data_dir / "linked" / lang, "links-*.jsonl"):
        links[l["sense"]].append(l)
    rejected = {(r["sense"], r["concept"]) for r in _jsonl(data_dir / "ai" / "rejected", f"{lang}-*.jsonl")}
    ai_links: dict[str, list[dict]] = defaultdict(list)
    for l in _jsonl(data_dir / "ai" / "links", f"{lang}-*.jsonl"):
        ai_links[l["sense"]].append(l)

    words: dict[str, Word] = {}
    master_by_lemma: dict[str, list[dict]] = defaultdict(list)
    for e in master_entries:
        master_by_lemma[fix(e["lemma"])].append(e)
    master_senses: dict[str, list[dict]] = defaultdict(list)
    for l in sorted(master_links, key=lambda x: x["rank"]):
        s = {"concept": l["concept"], "pos": l["pos"], "status": l["status"], "sources": l["sources"]}
        for k in ("tags", "confidence", "example", "history", "vocalized"):
            if l.get(k) is not None:
                s[k] = l[k]
        master_senses[l["entry"]].append(s)
    for e in master_entries:
        w = Word(e["id"], lang, e["lemma"], _master_entry(e), list(master_senses.get(e["id"], [])), master=True)
        for text, weight in [(e["lemma"], 3), (e.get("vocalized"), 3), *[(f, 2) for f in e.get("forms", [])],
                             *[(t, 1) for t in _readings_said(e)]]:
            _add_key(w, text, weight)
        if lang == "ar" and e.get("vocalized"):
            for s in w.senses:
                s.setdefault("vocalized", e["vocalized"])
        words[w.id] = w

    def word_for(lemma: str, vocalized: str, pos: str) -> Word:
        homs = master_by_lemma.get(fix(lemma))
        if homs:
            # A word the prototype has: its dictionary meanings join it.
            return words[homs[0]["id"]]
        wid = f"{lang}:{lemma}"
        w = words.get(wid)
        if w is None:
            entry = {"id": wid, "lang": lang, "lemma": lemma, "pos": pos or "noun", "kind": "phrase" if " " in lemma.strip() else "word"}
            if vocalized and vocalized != lemma:
                entry["vocalized"] = vocalized
            w = Word(wid, lang, lemma, entry)
            _add_key(w, lemma, 3)
            _add_key(w, vocalized, 3)
            words[wid] = w
        return w

    # Facts for word cards, from the rows (Wiktionary first, then the extra dictionaries).
    facts: dict[str, dict] = {}
    # The readings of each spelling, عالَم and عالِم (in Persian garm and geram), each with the first origin given for it.
    readings: dict[str, dict[str, list]] = defaultdict(dict)
    ipas: dict[str, dict[str, set]] = defaultdict(lambda: defaultdict(set))
    for r in rows + extra:
        if "of" in r or not r.get("w"):
            continue
        f = facts.setdefault(r["w"], {"forms": [], "dict": []})
        src = r.get("src") or "wiktionary"
        said = r.get("tr") if lang == "fa" else r.get("v")
        if said and (lang == "fa" or _VOWELS.search(said) or "\u0651" in said):
            reading = readings[r["w"]].setdefault(_reading(said, r.get("pos") or ""), [said, None, set()])
            if len(said) > len(reading[0]) and _PAST.search(said):
                reading[0] = said                   # the verb with its last vowel, where a source leaves it out
            reading[2].add(r.get("pos") or "")
            if r.get("ety") and src == "wiktionary" and not reading[1]:
                reading[1] = clean_ety(r["ety"])
        if src not in f["dict"]:
            f["dict"].append(src)
        for k_row, k_fact in (("tr", "translit"), ("root", "root")):
            if r.get(k_row) and not f.get(k_fact):
                f[k_fact] = r[k_row]
        if r.get("ipa"):
            ipas[r["w"]][r["ipa"]].add(r.get("tr") or r.get("v") or r["w"])
            f.setdefault("ipa", r["ipa"])
        if r.get("ety") and not f.get("etymology") and src == "wiktionary":
            ety = clean_ety(r["ety"])
            if ety:
                f["etymology"] = ety
        for x in r.get("forms") or []:
            if x not in f["forms"] and len(f["forms"]) < MAX_FORMS:
                f["forms"].append(x)
    for word, by_ipa in ipas.items():
        f = facts[word]
        # A page's pronunciation copied onto several different words says nothing.
        if f.get("ipa") and len(by_ipa[f["ipa"]]) > 1:
            del f["ipa"]

    seen_senses: set[str] = set()

    def add_dictionary_senses(entries, src_default: str) -> None:
        for e in entries:
            w = word_for(e.word, e.vocalized, e.pos)
            read = {"vocalized": e.vocalized} if lang == "ar" and e.vocalized != e.word else {}
            for s in e.senses:
                seen_senses.add(s.id)
                if s.skip:
                    stats[f"skipped:{s.skip}"] += 1
                    continue
                got = False
                tags = usage_tags(s.labels, s.topics)
                own = plain(own_gloss(s.core or s.gloss))
                if own.strip(" .:;") in ("", "es"):
                    # An Italian entry whose definition is only the start of an example ("es:").
                    stats["empty gloss"] += 1
                    continue
                nest = {"own": own, **read, **({"heads": sense_heads(s.gloss, own)} if s.src == "wiktionary" else {})}
                for l in sorted(links.get(s.id, []), key=lambda x: -x.get("confidence", 0)):
                    if (s.id, l["concept"]) in rejected:
                        stats["rejected"] += 1
                        continue
                    w.senses.append({"concept": l["concept"], "pos": s.pos, "status": "proposed",
                                     "sources": _dict_sources(l), "confidence": l.get("confidence"), **_tags(tags), **nest})
                    stats["dictionary"] += 1
                    got = True
                for l in ai_links.get(s.id, []):
                    w.senses.append({"concept": l["concept"], "pos": s.pos, "status": "approved", "sources": [AI_SOURCE],
                                     "confidence": l.get("confidence"), **_tags(tags), **nest})
                    stats["ai"] += 1
                    got = True
                if not got:
                    gl = s.gl if s.gl in LANGS else "en"
                    # A gloss that strings several meanings together becomes one meaning per part,
                    # each with the same source; the whole gloss is kept for its translations.
                    parts = split_cobbled(own, s.pos) if gl == "en" else [own]
                    for i, part in enumerate(parts):
                        sense = {"concept": unlinked_id(w.id, s.pos, part), "pos": s.pos, "status": "proposed",
                                 "sources": [{"type": "dictionary", "name": SOURCE_NAMES.get(s.src, s.src)}],
                                 "unlinked": True, "gloss": part, "gl": gl, **_tags(tags), **nest}
                        if len(parts) > 1:
                            sense.update(own=part, whole=own, part=(i, len(parts)))
                            stats["cobbled split"] += 1
                        w.senses.append(sense)
                        stats["unlinked"] += 1

    add_dictionary_senses(wk_entries, "wiktionary")
    add_dictionary_senses(new_entries, "wikidata")

    # Links to a word as a whole (Wiktionary has no page for it, or the table sits on the word).
    for sid, ls in links.items():
        if sid in seen_senses or not sid.endswith("|word"):
            continue
        l0 = ls[0]
        w = word_for(l0["word"], l0.get("vocalized") or "", l0.get("pos") or "")
        for l in ls:
            if (sid, l["concept"]) in rejected:
                continue
            w.senses.append({"concept": l["concept"], "pos": l.get("pos") or w.entry["pos"], "status": "proposed",
                             "sources": _dict_sources(l), "confidence": l.get("confidence"),
                             **({"vocalized": l["vocalized"]} if lang == "ar" and l.get("vocalized") else {})})
            stats["word-level"] += 1
    stats["lost-links"] = sum(1 for sid in links if sid not in seen_senses and not sid.endswith("|word"))

    if lang == "ar":
        # Meanings an AI wrote, and another accepted, for words no dictionary here has (ai_meanings).
        from . import ai_meanings
        from .morphology import bare
        known = {bare(w.lemma) for w in words.values() if w.senses}
        for r, m in ai_meanings.accepted(data_dir / "ai" / "meanings"):
            if r["w"] in known:
                continue                        # a dictionary has the word by now
            pos = ai_meanings.POS.get(r["pos"], "noun")
            w = word_for(ai_meanings.lemma(r), ai_meanings.vocalized(r), pos)
            base = {"pos": pos, "status": "approved", "sources": [AI_SOURCE], "written": True, "own": m, "vocalized": ai_meanings.vocalized(r)}
            linked_to = ai_links.get(ai_meanings.sense_id(r, m), [])
            for l in linked_to:
                w.senses.append({"concept": l["concept"], "confidence": l.get("confidence"), **base})
            if not linked_to:
                w.senses.append({"concept": unlinked_id(w.id, pos, m), "unlinked": True, "gloss": m, "gl": "en", **base})
            stats["ai-written"] += 1

    # Form pages point to their word, so "eyes" or "عيون" finds it.
    by_exact: dict[str, list[Word]] = defaultdict(list)
    for w in words.values():
        by_exact[exact_key(w.lemma)].append(w)
    for form, lemmas in pointers.items():
        for lemma in lemmas:
            for w in by_exact.get(exact_key(lemma), []):
                _add_key(w, form, 2)

    # Card facts: only what the entry doesn't have yet.
    for w in list(words.values()):
        f = facts.get(w.lemma) or facts.get(fix(w.lemma))
        if f:
            got = []
            several = len(_readings_said(w.entry)) > 1
            for k in ("translit", "ipa", "root", "etymology"):
                said = f.get(k)
                if several and k == "ipa":
                    continue                            # the sound of one of them only
                if several and k == "etymology":
                    order = [_reading(s["vocalized"], s["pos"]) for s in w.senses if s.get("vocalized")]
                    said = " ".join(f"{v}: {ety}" for k, (v, ety, _) in
                                    sorted(readings[w.lemma].items(), key=lambda kv: order.index(kv[0]) if kv[0] in order else 99) if ety)
                if said and not w.entry.get(k):
                    w.entry[k] = said
                    got.append(k)
            if f["forms"]:
                for x in f["forms"]:
                    _add_key(w, x, 2)
                if not w.entry.get("forms"):
                    w.entry["forms"] = f["forms"][:MAX_CARD_FORMS]
                    got.append("forms")
            if got:
                w.entry["dict"] = [d for d in f["dict"]]
        for t in _readings_said(w.entry):
            _add_key(w, t, 1)
        # One meaning per concept, the first (the most common) kept.
        first: dict[str, dict] = {}
        read_as: dict[str, dict[tuple, str]] = defaultdict(dict)
        for s in w.senses:
            first.setdefault(s["concept"], s)
            if v := s.pop("vocalized", ""):
                read_as[s["concept"]].setdefault(_reading(v, s["pos"]), v)
        w.senses = list(first.values())
        if lang == "ar":
            _say_readings(w, read_as, {k: (v, pos) for k, (v, _, pos) in readings.get(w.lemma, {}).items()}, stats)
        if not w.senses:
            del words[w.id]
            stats["no-meanings"] += 1
    _phrase_part_keys(words)
    if lang == "ar":
        stats["analyzer-roots"], stats["patterns"] = _morphology(words)
    stats["form-links"] = link_forms(words, facts)
    if lang == "ar":
        from . import ai_roots
        stats.update(ai_roots.fill(words, data_dir))
    stats["words"] = len(words)
    return Language(lang, words, concepts, dict(stats))


def _readings_said(entry: dict) -> list[str]:
    """The Latin spellings of an entry. One for several words written alike has one for each: "ʿālam / ʿālim"."""
    return (entry.get("translit") or "").split(" / ")


_PAST = re.compile("\u064e\u0651?$")


def _reading(vocalized: str, pos: str) -> tuple[str, bool]:
    """What tells one reading of a spelling from another: its vowels, however a source writes them, and whether it
    is a verb: مَلَك (angel) and مَلَكَ (to own) are two."""
    from .roots import _norm
    return _norm(vocalized), pos == "verb"


def _less(a: tuple[str, bool], b: tuple[str, bool]) -> bool:
    """Whether `a` is the reading `b` with its vowels left out and only its doubled letters kept: تدنّى of تَدَنَّى.
    Any vowel, and it is a reading of its own: أَمْ is not أَمَّ, nor قَدْر قَدَر."""
    return a != b and a[1] == b[1] and not _VOWELS.search(a[0].replace("\u0670", "")) and a[0] == _VOWELS.sub("", b[0])


def _marks(text: str) -> list[tuple[str, str, bool]]:
    """Each letter with its vowel (or the sukun) and whether it is doubled, the tanween before its alif."""
    out: list[tuple[str, str, bool]] = []
    for c in re.sub("(ا)(\u064b)", r"\2\1", text.replace("ٱ", "ا")):
        if "\u064b" <= c <= "\u0652" and out:
            letter, vowel, double = out[-1]
            out[-1] = (letter, vowel, True) if c == "\u0651" else (letter, c, double)
        elif c != "\u0670":
            out.append((c, "", False))
    return out


def _fuller(a: str, b: str) -> bool:
    """Whether `b` is the reading `a` with more of its vowels written: مُوَاجَهَة of مُواجهة. Every mark of `a` is in `b`,
    and the same letters are doubled, but for the last ي (زَهْرِي) and a word without any mark, which says nothing."""
    A, B = _marks(a), _marks(b)
    if len(A) != len(B):
        return False
    bare = not any(v or d for _, v, d in A)
    for i, ((x, v, d), (y, u, e)) in enumerate(zip(A, B)):
        last = i + 1 == len(A) or A[i + 1][0] == " "
        if x != y or (v and v != u) or (d != e and not (e and (bare or (last and x == "ي" and not v)))):
            return False
    return sum(bool(v) + d for _, v, d in B) > sum(bool(v) + d for _, v, d in A)


def _fullest(v: str, written: set[str]) -> str:
    """`v` with all its vowels, where only one reading of the word fits it: مُبْتكر could be مُبْتَكِر or مُبْتَكَر, and stays."""
    fit = [x for x in written if _fuller(v, x)]
    fit = [x for x in fit if not any(_fuller(x, y) for y in fit)]
    return min(fit) if len({_reading(x, "") for x in fit}) == 1 else v


def _say_readings(w: "Word", read_as: dict[str, dict[tuple, str]], readings: dict[tuple, tuple[str, set[str]]], stats: dict) -> None:
    """The vowels each meaning's word is read with: ملك holds king (مَلِك), angel (مَلَك) and property (مِلْك). Kept only
    where they aren't the entry's own. Where no dictionary says, the only reading of that kind of word (رَامِح the
    noun, رَامَحَ the verb); where there are several, the plain spelling, never a guess."""
    shown = w.entry.get("vocalized") or w.lemma
    whole = {k: v for k, v in readings.items() if not any(_less(k, o) for o in readings)}
    # The word as each source writes it, by kind: one source leaves out vowels that another writes.
    written: dict[bool, set[str]] = defaultdict(set)
    written[w.entry.get("pos") == "verb"].add(shown)
    for (_, verb), (v, _) in whole.items():
        written[verb].add(v)
    for said in read_as.values():
        for (_, verb), v in said.items():
            written[verb].add(v)

    def full(k: tuple) -> tuple:
        fuller = [o for o in whole if _less(k, o)]
        return fuller[0] if len(fuller) == 1 else k

    for s in w.senses:
        said: dict[tuple, str] = {}
        for k, v in read_as.get(s["concept"], {}).items():
            said.setdefault(full(k), whole.get(full(k), (v,))[0])
        # A meaning that a noun and a verb both have is shown as one of them, and so is its word.
        mine = {k: v for k, v in said.items() if k[1] == (s["pos"] == "verb")}
        kind = [v for v, pos in whole.values() if s["pos"] in pos]
        if said:
            v = "، ".join((mine or said).values())
        elif len(whole) < 2:
            v = shown
        elif len(kind) == 1:
            v = kind[0]
        else:
            v = w.lemma
            stats["reading unknown"] += 1
        same = _reading(v, "")[0] == full(_reading(shown, w.entry.get("pos", "")))[0] and not (_PAST.search(v) and not _PAST.search(shown))
        if v == shown or (same and shown != w.lemma):
            continue
        if said:
            v = "، ".join(_fullest(x, written[s["pos"] == "verb"]) for x in v.split("، "))
        if v != shown:
            s["vocalized"] = v
            stats["own reading"] += 1


MAX_BASES = 3
# Which parts of speech a listed form can be: رئيسة, a noun, is a form of the adjective رئيس too. A verb's forms
# (its participles too) and an unrelated noun or adjective are often written alike, so those are left alone.
_FORM_POS = {"noun": "nominal", "adj": "nominal", "num": "nominal", "pron": "nominal"}
# گندمی "wheat-coloured" is written like گندم with its ی of "a wheat", and قطبش like "their قطب"; both are words
# of their own, not forms.
_FA_YE = ("ی", "ای", "های", "\u200cای", "\u200cهای", "م", "ت", "ش", "مان", "تان", "شان")


def link_forms(words: dict[str, "Word"], facts: dict[str, dict]) -> int:
    """A word with an entry of its own that another word's entry lists among its forms (رئيسة, a form of رئيس) is
    linked to that word: `of` names it, and the root and forms the dictionary gives there show here too.
    Nothing is guessed: only what the other entry lists."""
    alone: dict[str, list[Word]] = defaultdict(list)
    for w in words.values():
        if not w.entry.get("forms") and " " not in w.lemma.strip():
            alone[exact_key(w.lemma)].append(w)
    bases: dict[str, list[Word]] = defaultdict(list)
    for b in words.values():
        listed = [*((facts.get(b.lemma) or {}).get("forms") or []), *(b.entry.get("forms") or [])]
        for f in dict.fromkeys(listed):
            for w in alone.get(exact_key(f), []):
                if w is b or b in bases[w.id] or w.lemma[:1].isupper() != b.lemma[:1].isupper():
                    continue
                voc = w.entry.get("vocalized")
                if voc and re.search("[\u064B-\u0652]", f) and _vnorm(f) != _vnorm(voc):
                    continue  # written alike without its vowels, another word with them
                if _FORM_POS.get(w.entry.get("pos"), "") != _FORM_POS.get(b.entry.get("pos"), "?"):
                    continue
                if w.lang == "fa" and w.lemma.startswith(b.lemma) and w.lemma[len(b.lemma):] in _FA_YE:
                    continue
                if w.entry.get("root") and b.entry.get("root") and w.entry["root"] != b.entry["root"]:
                    continue
                bases[w.id].append(b)
    n = 0
    for wid, bs in bases.items():
        if not bs or len(bs) > MAX_BASES:
            continue
        w = words[wid]
        w.entry["of"] = [b.id for b in bs]
        n += 1
        roots = {b.entry.get("root") for b in bs}
        if len(roots) == 1 and (root := roots.pop()) and not w.entry.get("root"):
            w.entry["root"] = root
            if any(b.entry.get("rootBy") for b in bs):
                w.entry["rootBy"] = "analyzer"
        if len(bs) == 1:
            b = bs[0]
            mine = {exact_key(w.lemma), exact_key(w.entry.get("vocalized") or w.lemma)}
            forms = [f for f in [b.entry.get("vocalized") or b.lemma, *(b.entry.get("forms") or [])] if exact_key(f) not in mine]
            if forms:
                w.entry["forms"] = forms[:MAX_CARD_FORMS]
    return n


POS_OF = {"noun": "noun", "verb": "verb", "adj": "adj", "noun_prop": "name", "adv": "adv", "adj_comp": "adj", "adj_num": "adj",
          "noun_quant": "noun", "noun_num": "num"}


def _morph_index() -> dict[str, list[dict]]:
    from .morphology import bare, load
    out: dict[str, list[dict]] = defaultdict(list)
    for r in load():
        out[r["w"]].append(r)
    return out


def _vnorm(text: str) -> str:
    """A voweled word to compare by: no final vowel or tanween, plain alif for wasla and the
    small alif, as two spellings of one word differ there."""
    t = text.replace("\u0670", "ا").replace("ٱ", "ا")
    # A long vowel is written with or without the short vowel before it (كَاتِب, كاتِب).
    t = t.replace("\u064Eا", "ا").replace("\u0650ي", "ي").replace("\u064Fو", "و")
    return re.sub("[\u064B-\u0652]+$", "", t)


# Words the analyzer reads two ways with the same vowels: the root the dictionaries put them under.
# Any other word it can't decide between two roots gets none.
TWO_ROOTS = {"ابن": "ب ن و", "بنت": "ب ن و", "مصير": "ص ي ر", "داء": "د و ء", "حاز": "ح و ز", "حيلة": "ح و ل",
             "ضاع": "ض ي ع", "طي": "ط و ي", "شفة": "ش ف ه", "ميناء": "و ن ي", "فسطاط": "ف س ط ط"}
_VOWELS = re.compile("[\u064B-\u0650\u0652\u0670]")


def _analyzer_root(w: "Word", cands: list[dict]) -> tuple[str | None, list[dict]]:
    """The root the analyzer gives this word, and its rows with the same vowels. Spelling alone is weak:
    إِنْ is not آن and آثَار is not أَثَارَ, so without the same vowels a row counts only when it is the same
    kind of word, with the same hamzas, and no other root competes."""
    from .roots import _norm
    pos, voc = w.entry.get("pos"), w.entry.get("vocalized")
    kind = lambda c: POS_OF.get(c["pos"], c["pos"])
    nominal = {"noun", "adj", "num"}
    same = [c for c in cands if kind(c) == pos or (kind(c) in nominal and pos in nominal)]
    same.sort(key=lambda c: kind(c) != pos)
    exact = []
    if voc:
        for group in (same, [c for c in cands if (kind(c) == "verb") == (pos == "verb")]):
            exact = exact or [c for c in group if _norm(c["v"]) == _norm(voc)]
    # A doubled letter counts too, where this word's vowels are known (دَال is not دَالّ).
    plain = lambda t: _VOWELS.sub("", _norm(t)) if voc else _VOWELS.sub("", _norm(t)).replace("\u0651", "")
    rows = exact or [c for c in same if plain(c["v"]) == plain(voc or w.lemma)]
    roots = {c["root"] for c in rows}
    if len(roots) > 1:
        roots &= {TWO_ROOTS.get(rows[0]["w"])}
    return (roots.pop() if roots else None), exact


def _morphology(words: dict[str, "Word"]) -> tuple[int, int]:
    """Arabic roots and patterns from the analyzer (data/morphology/): a word without a root from a
    dictionary takes the analyzer's, marked as such. A pattern is given only where it is surely this
    word's: the analyzer's word has the same vowels, or (with no vowels to compare) the spelling
    has one pattern only. Two words written alike (كِتاب, كُتّاب) never trade patterns."""
    from .morphology import bare
    idx = _morph_index()
    roots = pats = 0
    for w in words.values():
        cands = idx.get(bare(w.lemma)) or []
        if not cands:
            continue
        mine = w.entry.get("root")
        if mine:
            cands = [c for c in cands if c["root"] == mine]
        root, exact = _analyzer_root(w, cands)
        if not root:
            continue
        if not mine:
            w.entry["root"] = root
            w.entry["rootBy"] = "analyzer"
            roots += 1
        if not w.entry.get("vocalized"):
            rows = [c for c in cands if c["root"] == root and POS_OF.get(c["pos"], c["pos"]) == w.entry.get("pos")]
            exact = rows if len({c.get("pat") for c in rows}) == 1 else []
        exact = [c for c in exact if c["root"] == root and c.get("pat")]
        if exact:
            w.entry["pattern"] = exact[0]["pat"]
            pats += 1
    return roots, pats


ROOT_BY = {"analyzer": 1, "ai": 2}


def root_index(words: list["Word"]) -> tuple[dict[str, list], dict[str, list]]:
    """For each Arabic root, the words that come from it (the app's own, then the analyzer's words
    the dictionaries don't have); and for each of those other words, its root, to search by."""
    from .morphology import bare
    by_root: dict[str, list] = defaultdict(list)
    ids: dict[str, str] = {}
    shown: set[tuple[str, str]] = set()
    for w in words:
        if w.entry.get("root"):
            v = w.entry.get("vocalized") or w.lemma
            by_root[w.entry["root"]].append([w.id, v, w.entry.get("pattern") or 0, w.entry.get("pos") or "", ROOT_BY.get(w.entry.get("rootBy"), 0)])
            shown.add((w.entry["root"], _vnorm(v)))
        ids.setdefault(bare(w.lemma), w.id)
    keys: dict[str, list] = defaultdict(list)
    for rows in _morph_index().values():
        for r in rows:
            if r["pos"] == "noun_prop" or (r["root"], _vnorm(r["v"])) in shown:
                continue
            # Another word written like one of the app's words (the verb كَتَب beside the noun
            # كُتُب): it opens that word, which holds both.
            wid = ids.get(r["w"])
            by_root[r["root"]].append([wid or 0, r["v"], r.get("pat") or 0, POS_OF.get(r["pos"], r["pos"]), 1])
            if not wid:
                keys[r["w"]].append([r["root"], r["v"], r.get("pat") or 0, POS_OF.get(r["pos"], r["pos"])])
    return dict(by_root), dict(keys)


# A word of a phrase finds the phrase when no headword is written that way ("ناطحة" finds
# "ناطحة سحاب"), at the lowest weight; a part shared by many phrases finds none of them.
PART_MAX_PHRASES = 20


def _phrase_part_keys(words: dict[str, Word]) -> None:
    taken: set[str] = {k for w in words.values() for k in w.keys}
    parts: dict[str, list[Word]] = defaultdict(list)
    for w in words.values():
        if " " not in w.lemma.strip():
            continue
        for part in w.lemma.split():
            k = compact_key(part)
            if len(k) >= 3 and k not in taken and w not in parts[k]:
                parts[k].append(w)
    for k, ws in parts.items():
        if len(ws) <= PART_MAX_PHRASES:
            for w in ws:
                w.keys.setdefault(k, 0)


def bridge(langs: dict[str, Language], master_concepts: set[str], concepts: dict[str, dict],
           definitions: dict[str, str] | None = None) -> dict[str, str]:
    """Dictionary concept -> master concept, for the hand-made meanings the dictionaries also have.

    A dictionary meaning qualifies for a master meaning when the prototype's words for the master
    meaning carry it in at least three languages (or every language the master meaning has, when
    it has two), and its gloss or definition shares a content word with the master's English
    gloss. The one sharing most words wins (then the most languages); a tie bridges nothing, and a
    dictionary meaning two master meanings want goes to neither."""
    from .linking import tokens
    definitions = definitions or {}
    langs_of: dict[str, dict[str, set[str]]] = defaultdict(lambda: defaultdict(set))  # master -> dict concept -> langs
    nlangs: dict[str, set[str]] = defaultdict(set)
    for L in langs.values():
        for w in L.words.values():
            if not w.master:
                continue
            mine = [s["concept"] for s in w.senses if s["concept"] in master_concepts]
            dict_cs = [s["concept"] for s in w.senses if s["concept"] not in master_concepts and not s.get("unlinked")]
            for m in mine:
                nlangs[m].add(L.lang)
                for d in dict_cs:
                    langs_of[m][d].add(L.lang)
    picks: dict[str, tuple[str, tuple[int, int]]] = {}
    for m, ds in langs_of.items():
        need = min(3, len(nlangs[m]))
        if need < 2:
            continue
        mt = tokens(concepts[m]["gloss"].get("en", ""))
        scored = []
        for d, ls in ds.items():
            if len(ls) < need:
                continue
            c = concepts.get(d)
            dt = tokens(" ".join(c["gloss"].values()) if c else "") | tokens(definitions.get(d, ""))
            overlap = len(mt & dt)
            if overlap:
                scored.append(((overlap, len(ls)), d))
        if not scored:
            continue
        scored.sort(reverse=True)
        if len(scored) > 1 and scored[1][0] == scored[0][0]:
            continue
        score, d = scored[0]
        if d in picks:
            if picks[d][1] < score:
                picks[d] = (m, score)
            elif picks[d][1] == score:
                picks[d] = ("", score)  # two master meanings want it equally: neither gets it
            continue
        picks[d] = (m, score)
    return {d: m for d, (m, _) in picks.items() if m}


def apply_bridge(langs: dict[str, Language], alias: dict[str, str], concepts: dict[str, dict]) -> None:
    for d, m in alias.items():
        if concepts.get(d, {}).get("def") and not concepts[m].get("def"):
            concepts[m]["def"] = concepts[d]["def"]
    for L in langs.values():
        for w in L.words.values():
            seen: set[str] = set()
            out = []
            for s in w.senses:
                c = alias.get(s["concept"], s["concept"])
                if c in seen:
                    continue
                seen.add(c)
                out.append({**s, "concept": c} if c != s["concept"] else s)
            w.senses = out


# Kinds of word the dictionaries take one for another: "yes" is an interjection, a particle or an adverb.
_SAME_POS = {"intj": "adv", "particle": "adv"}


def _bare_name(gloss: str, pos: str) -> str:
    """A gloss without what stands before and after the word itself: "To eat." -> "eat", "an eye" -> "eye"."""
    t = gloss.strip().strip("“”\"'.;,").strip().lower()
    return re.sub(r"^to " if pos == "verb" else r"^(a|an|the) ", "", t)


def name_english(langs: dict[str, Language]) -> dict[str, int]:
    """Meanings that say nothing but an English word, like "yes" for نعم: that word is their translation.

    The English word's id goes on each (`names`): the app shows it as the translation, and where both words
    are on one canvas the meaning lies in both circles. Which of the English word's meanings it is stays
    open, so nothing is claimed that the dictionary doesn't say. A meaning said twice for one word ("yes" as
    an adverb and as an interjection) becomes one, with the sources of both."""
    en = langs.get("en")
    if not en:
        return {}
    kind = lambda p: _SAME_POS.get(p, p)  # noqa: E731
    # The English words by how they are written and by kind of word.
    by_name: dict[tuple[str, str], str] = {}
    for w in en.words.values():
        for s in w.senses:
            by_name.setdefault((w.lemma.lower(), kind(s["pos"])), w.id)
    st = {"named": 0, "merged": 0}
    for lg in langs.values():
        if lg.lang == "en":
            continue
        for w in lg.words.values():
            seen: dict[tuple, dict] = {}
            out = []
            for s in w.senses:
                if s.get("unlinked") and s.get("gl", "en") == "en":
                    key = (_bare_name(s.get("own") or s["gloss"], s["pos"]), kind(s["pos"]), s.get("vocalized"))
                    if first := seen.get(key):
                        first["sources"] = [*first["sources"], *(x for x in s.get("sources") or [] if x not in first["sources"])]
                        # Its topic too, when only the second one names it.
                        fields = [(x.get("tags") or {}).get("domain") or [] for x in (first, s)]
                        if set(fields[1]) - set(fields[0]):
                            first["tags"] = {**(first.get("tags") or {}), "domain": list(dict.fromkeys([*fields[0], *fields[1]]))}
                        st["merged"] += 1
                        continue
                    if got := by_name.get(key[:2]):
                        s = {**s, "names": got}
                        st["named"] += 1
                    seen[key] = s
                out.append(s)
            w.senses = out
    return st


def popularity(L: Language, concepts_langs: dict[str, int]) -> None:
    """A rough rank of how common a word is: prototype words first, then words with example sentences and
    with meanings that many languages share. The AI translation job picks its words by it; the app ranks
    by real frequency (by_frequency) and falls back on this."""
    for w in L.words.values():
        shared = sum(concepts_langs.get(s["concept"], 1) for s in w.senses if not s.get("unlinked"))
        w.pop = (1000 if w.master else 0) + (30 if w.examples else 0) + 4 * shared + min(10, len(w.senses)) \
            - (40 if " " in w.lemma.strip() else 0)


def by_frequency(L: Language, data_dir: Path = DATA) -> int:
    """Rank the words by how often they are really used (data/frequency, from wordfreq); returns how many have
    no frequency. Those come after, in the rough order, which also settles words that are spelt the same."""
    from .frequency import read
    freq = read(L.lang, data_dir / "frequency")
    missing = 0
    for w in L.words.values():
        f = freq.get(search_key(w.lemma)) if " " not in w.lemma.strip() else None
        rough = max(-100, min(999, w.pop - (1000 if w.master else 0)))
        if f:
            w.pop = 1_000_000 + round(f["zipf"] * 100) * 1000 + rough
        else:
            missing += 1
            w.pop = rough
    return missing


# The packed shapes below are read by web/src/lib/db/pack.ts (expandEntry, expandConcept).
ENTRY_KEYS = {"vocalized": "v", "translit": "t", "kind": "k", "variety": "r", "forms": "f",
              "ipa": "i", "root": "o", "etymology": "y", "dict": "d", "pattern": "pt", "rootBy": "ob", "of": "fo"}
STATUS = {"proposed": "p", "approved": "a", "rejected": "r"}
SOURCE = {"dictionary": "d", "ai": "a", "human": "h", "author": "c"}


def _b36(n: int) -> str:
    out = ""
    while True:
        n, r = divmod(n, 36)
        out = "0123456789abcdefghijklmnopqrstuvwxyz"[r] + out
        if not n:
            return out


def _tags(tags: dict) -> dict:
    return {"tags": tags} if tags else {}


_COBBLE_BAD = re.compile(r"[()\[\]\"“”:.!?]|\b(?:etc|e\.g|i\.e)\b")


def split_cobbled(gloss: str, pos: str) -> list[str]:
    """A gloss that strings several meanings together ("to split, to rip, to rive", "cattle, oxen")
    as its parts, one meaning each; any other gloss as itself.

    Only short, parallel lists split: lower-case, no sentence punctuation or brackets, two to six
    parts of at most four words, and for a verb every part starting "to ". The source stays the
    same on each part (the caller copies it)."""
    g = gloss.strip()
    if not g or not g[0].islower() or _COBBLE_BAD.search(g):
        return [gloss]
    parts = [x.strip() for x in re.split(r"\s*[,;،؛]\s*", g) if x.strip()]
    if not 2 <= len(parts) <= 6 or any(len(x.split()) > 4 for x in parts):
        return [gloss]
    if any(x.split()[0] in ("and", "or", "but", "as", "of", "with") or " and " in x or " or " in x for x in parts):
        return [gloss]
    if pos == "verb" and not all(x.startswith("to ") for x in parts):
        return [gloss]
    if pos != "verb" and any(x.startswith("to ") for x in parts):
        return [gloss]
    if len(set(parts)) != len(parts):
        return [gloss]
    return parts


def split_translation(text: str, n: int) -> list[str] | None:
    """A machine translation of a whole cobbled gloss, cut into its n parts when it has exactly n."""
    parts = [x.strip() for x in re.split(r"\s*[,;،؛]\s*", text.strip()) if x.strip()]
    return parts if len(parts) == n else None


def unlinked_id(entry_id: str, pos: str, gloss: str) -> str:
    """The id of a meaning no link reaches yet: it belongs to this word alone. The app makes the
    same id from the packed entry (pack.ts), so it isn't stored."""
    return f"{entry_id}|{pos}|{_b36(fnv1a(gloss))}"


def pack_sense(s: dict, entry_pos: str, heads: dict[str, int] | None = None) -> list:
    src = s.get("sources") or []
    flags = STATUS.get(s["status"], "p") + (SOURCE.get(src[0]["type"], "d") if src else "d") + ("u" if s.get("unlinked") else "")
    extra: dict = {}
    names = [x.get("name") for x in src if x.get("type") == "dictionary"]
    plain = all(x.get("type") == "dictionary" and set(x) <= {"type", "name"} for x in src) or src == [AI_SOURCE]
    if not plain:
        extra["src"] = src
    elif names and names != ["Wiktionary"]:
        extra["n"] = names
    for k_in, k_out in (("tags", "t"), ("example", "e"), ("history", "y"), ("vocalized", "v")):
        if s.get(k_in):
            extra[k_out] = s[k_in]
    if heads:
        if s.get("heads"):
            extra["h"] = [heads[h] for h in s["heads"]]
        if s.get("own") in heads:
            # This meaning is itself the heading other meanings sit under.
            extra["o"] = heads[s["own"]]
    concept = s["concept"]
    if s.get("unlinked"):
        extra["g"], gl = s["gloss"], s.get("gl", "en")
        if gl != "en":
            extra["gl"] = gl
        mt = {k[:-1]: v for k, v in _translated({gl: s["gloss"]}, s["pos"]).items()}
        if s.get("whole"):
            # A part of a cobbled gloss: its own translation, or its part of the whole one's.
            i, n = s["part"]
            for lang, text in _translated({gl: s["whole"]}).items():
                cut = split_translation(text, n)
                if cut and lang[:-1] not in mt:
                    mt[lang[:-1]] = cut[i]
        if mt:
            extra["m"] = mt
        if s.get("names"):
            # The English word this meaning only names.
            extra["w"] = s["names"]
        concept = ""
    out = [concept, 0 if s["pos"] == entry_pos else s["pos"], flags, round(s.get("confidence") or 0, 2)]
    if extra:
        out.append(extra)
    return out


def _app_entry(w: Word) -> dict:
    """The packed entry: short keys, the lemma only when the id doesn't give it, meanings as lists."""
    e = w.entry
    out: dict = {"p": e["pos"]}
    if w.id != f"{w.lang}:{w.lemma}":
        out["w"] = w.lemma
    for k, short in ENTRY_KEYS.items():
        if e.get(k) and not (k == "kind" and e[k] == "word"):
            out[short] = e[k]
    if w.examples:
        out["x"] = 1
    # Headings that meanings are nested under (by part of speech, as Wiktionary nests them), once each.
    heads: dict[str, int] = {}
    for s in w.senses:
        for h in s.get("heads") or []:
            heads.setdefault(h, len(heads))
    if heads:
        out["g"] = list(heads)
    out["s"] = [pack_sense(s, e["pos"], heads) for s in w.senses]
    return out


# Machine translations of glosses (data/ai/translations/, written by the AI review's translation
# job): (source language, source text) -> {language: translated gloss}. A dictionary's own gloss
# in a language always wins; a translation only fills a language the meaning has no gloss in.
_MT: dict[tuple[str, ...], dict[str, str]] = {}
# Which kind of word a noun's or a verb's meaning is, and the glosses that are a noun's in one meaning and a
# verb's in another ("walk").
_KIND: dict[str, str] = {}
_BOTH: set[tuple[str, str]] = set()
LANG_ORDER = ("en", "ar", "it", "fa")


def load_translations(data_dir: Path = DATA) -> dict[tuple[str, ...], dict[str, str]]:
    """The newest translation of each gloss, without those the check found wrong and the judge has not settled."""
    from .ai_translate import load_usable
    d = data_dir / "ai" / "translations"
    return load_usable(d) if d.exists() else {}


def _translated(g: dict[str, str], kind: str = "") -> dict[str, str]:
    """Machine translations for the languages this gloss lacks, keyed "<lang>~" (the app marks them). `kind`: the
    meaning's kind of word. Where nouns and verbs share the gloss, a translation of the other kind isn't used:
    the original wording shows until this kind has its own."""
    from .ai_translate import of_kind
    if not _MT or not g:
        return {}
    src = "en" if g.get("en") else next((l for l in LANG_ORDER if g.get(l)), None)
    text = (g.get(src) or "").strip() if src else ""
    got = _MT.get((src, text)) if src else None
    if src and kind in ("noun", "verb"):
        # Its own kind's translation serves too once no other kind has the gloss any more.
        got = {**(of_kind(got or {}, kind) if (src, text) in _BOTH else got or {}), **_MT.get((src, text, kind), {})}
    return {f"{l}~": t for l, t in (got or {}).items() if t and l not in g and l in LANG_ORDER}


def _app_concept(c: dict, kind: str = "") -> list:
    g = {l: plain(x) for l, x in {**c["gloss"], **_translated(c["gloss"], kind)}.items()}
    gloss = g["en"] if list(g) == ["en"] else g
    out = [gloss, c.get("def") or 0, 1 if c["kind"] == "use" else 0]
    if c.get("status", "proposed") != "proposed":
        out.append(c["status"])
    while out and out[-1] == 0:
        out.pop()
    return out


def _gloss_text(c: dict) -> str:
    return " ".join(v for v in c["gloss"].values() if v)


def write_db(path: Path, lang: str, words: list[Word], concepts: dict[str, dict], eq: dict[str, list], meta: dict, beside: str = "") -> str:
    """Write one language as a database, which the tests compare the packed words with; returns the hash of its
    content (stable across SQLite versions) and of `beside`, what is published in the same versioned folder:
    devices keep that folder for good, so any change in it needs a new one."""
    if path.exists():
        path.unlink()
    h = hashlib.sha256(beside.encode())
    db = sqlite3.connect(path)
    db.execute("PRAGMA page_size = 4096")
    db.executescript(SCHEMA)
    used: list[str] = []
    seen_c: set[str] = set()
    for n, w in enumerate(words, 1):
        j = _dumps(_app_entry(w))
        keys = sorted(w.keys.items())
        h.update(_dumps([w.id, w.pop, keys]).encode() + j.encode())
        db.execute("INSERT INTO entries VALUES (?,?,?,?)", (n, w.id, w.pop, j))
        db.executemany("INSERT INTO keys VALUES (?,?,?)", [(k, n, wt) for k, wt in keys])
        for s in w.senses:
            if not s.get("unlinked") and s["concept"] not in seen_c:
                seen_c.add(s["concept"])
                used.append(s["concept"])
    for n, cid in enumerate(used, 1):
        c = concepts[cid]
        j = _dumps(_app_concept(c, _KIND.get(cid, "")))
        h.update(cid.encode() + j.encode())
        db.execute("INSERT INTO concepts VALUES (?,?,?)", (n, cid, j))
        db.execute("INSERT INTO gloss (rowid, text) VALUES (?,?)", (n, _gloss_text(c)))
        if cid in eq:
            q = _dumps(eq[cid])
            h.update(q.encode())
            db.execute("INSERT INTO eq VALUES (?,?)", (cid, q))
    version = h.hexdigest()[:12]
    db.executemany("INSERT INTO meta VALUES (?,?)", [(k, str(v)) for k, v in {**meta, "version": version}.items()])
    db.commit()
    db.execute("VACUUM")
    db.close()
    return version


def _pack(words: dict[str, tuple[str, list[Word]]], concepts: dict[str, dict], eq: dict[str, list], folder: Path) -> list[dict]:
    """Pack the words of every language ({language: (version, words, the most common first)}) into word files
    (pack.mjs, which reads each one back to check it); returns what it says of each file."""
    if folder.exists():
        shutil.rmtree(folder)
    folder.mkdir()
    langs_of: dict[str, list[str]] = {}
    for lang, (_, ordered) in words.items():
        # The core pack: the most common words, as many as fit in CORE_BYTES. The prototype's words are always
        # in it: the app's examples and tips use them.
        core = {w.id: n for n, w in enumerate(sorted(ordered, key=lambda w: not w.master)[:CORE_WORDS])}
        with open(folder / f"{lang}.jsonl", "w", encoding="utf-8", newline="\n") as f:
            for w in ordered:
                f.write(_dumps([w.id, w.pop, sorted(w.keys.items()), _dumps(_app_entry(w)), core.get(w.id, -1)]) + "\n")
                for s in w.senses:
                    if not s.get("unlinked"):
                        has = langs_of.setdefault(s["concept"], [])
                        if lang not in has:
                            has.append(lang)
    with open(folder / "meanings.jsonl", "w", encoding="utf-8", newline="\n") as f:
        for cid, has in langs_of.items():
            c = concepts[cid]
            f.write(_dumps([cid, _dumps(_app_concept(c, _KIND.get(cid, ""))), _gloss_text(c), _dumps(eq[cid]) if cid in eq else 0, has]) + "\n")
    job = {"langs": [{"lang": lang, "version": v} for lang, (v, _) in words.items()], "core": CORE_BYTES}
    (folder / "job.json").write_text(_dumps(job), encoding="utf-8")
    node = os.environ.get("NODE") or shutil.which("node")
    if not node:
        raise RuntimeError("Node.js is needed to pack the words (https://nodejs.org), and was not found.")
    r = subprocess.run([node, str(Path(__file__).with_name("pack.mjs")), str(folder)], capture_output=True, text=True, encoding="utf-8")
    if r.returncode:
        raise RuntimeError(f"The words could not be packed:\n{r.stderr[-4000:]}")
    return json.loads((folder / "done.json").read_text(encoding="utf-8"))


def _write_parts(raw: bytes, out_dir: Path, stem: str) -> list[dict]:
    parts = []
    for i in range(0, max(len(raw), 1), PART_BYTES):
        chunk = raw[i:i + PART_BYTES]
        # .bin, not .gz: servers that see .gz add Content-Encoding and unpack a part on their own.
        name = f"{stem}-{len(parts) + 1:02d}.bin" if len(raw) > PART_BYTES else f"{stem}.bin"
        (out_dir / name).write_bytes(chunk)
        parts.append({"name": name, "bytes": len(chunk), "sha256": hashlib.sha256(chunk).hexdigest()})
    return parts


def _bucket_count(total_gz: int) -> int:
    n = 16
    while n < 1024 and total_gz / n > BUCKET_BYTES:
        n *= 2
    return n


def _write_buckets(out_dir: Path, items: dict[str, object], count: int) -> dict:
    out_dir.mkdir(parents=True, exist_ok=True)
    buckets: list[dict] = [{} for _ in range(count)]
    for k, v in items.items():
        buckets[bucket(k, count)][k] = v

    def write(i: int) -> tuple[int, int]:
        data = _dumps(buckets[i]).encode("utf-8")
        (out_dir / f"{i}.json").write_bytes(data)
        return len(data), len(gzip.compress(data, 6, mtime=0))

    # Side by side: compressing (only to say how large the files are) leaves the other threads free to run.
    with ThreadPoolExecutor() as pool:
        sizes = list(pool.map(write, range(count)))
    return {"count": count, "bytes": sum(r for r, _ in sizes), "gzip_bytes": sum(g for _, g in sizes)}


def _ety_link(steps: list[dict], word_of) -> None:
    """Mark each earlier form that is itself a word of the app with that word's id (i)."""
    for st in steps:
        for n in st["n"]:
            wid = word_of(n["l"], n.get("b") or n["t"])
            if wid:
                n["i"] = wid
            _ety_link(n.get("e") or [], word_of)


def _without_mark(steps: list[dict]) -> list[dict]:
    """The steps without "old", which only tells the pipeline that a newer etymology replaces them."""
    return [{**{k: v for k, v in s.items() if k != "old"}, "n": [{**n, "e": _without_mark(n["e"])} if n.get("e") else n for n in s["n"]]}
            for s in steps]


AFFIX = re.compile(r"^[-ـ]|[-ـ]$")
# The same among earlier forms, where the hyphen of a rebuilt root like *pel- is only how roots are written.
_STEP_AFFIX = re.compile(r"^\*?[-ـ]|^[^*].*[-ـ]$")
_RUDE_TAGS = {label for label, use in USAGE_FROM_LABEL.items() if "offensive" in (use if isinstance(use, tuple) else (use,))}
MAX_KIN = 400


def add_old_etymologies(L: dict, data_dir: Path = DATA) -> dict[str, list[dict]]:
    """Pianigiani's etymologies (1907) for the Italian words that still have none: an origin line for the
    word's card, credited to him, and the entries by word id for write_etymology."""
    from .pianigiani import as_text, standing
    out: dict[str, list[dict]] = {}
    lg = L.get("it")
    for lemma, rows in (standing(data_dir) if lg else {}).items():
        w = lg.words.get(f"it:{lemma}")
        if w is None or w.entry.get("etymology"):
            continue
        out[w.id] = rows
        w.entry["etymology"] = as_text(rows[0]["e"])
        w.entry["dict"] = [*(w.entry.get("dict") or []), "pianigiani"]
    return out


def step_key(text: str) -> str:
    """How an earlier form is looked up: letters and digits alone, without marks. The app makes the same key
    from what is typed (etymology.ts stepKey)."""
    t = "".join(c for c in unicodedata.normalize("NFKD", text) if not unicodedata.category(c).startswith("M")).lower()
    return "".join(c for c in t if unicodedata.category(c)[0] in "LN")


# The entries of older languages carry no label for a rude meaning. One is told by its English: a word that is
# rude in every use, or a slur. ("Ass" and "cock" are mostly animals there, and what is only of the body stays.)
_RUDE_WORDS = re.compile(r"\b(?:(?:mother)?fuck\w*|(?:bull)?shit\w*|cunts?|piss(?:e[sd]|ing)?|whor(?:es?|ing|ish)|sluts?|turds?|bugger\w*|"
                         r"(?:arse|ass)(?:holes?)?/\w+|arses?|a(?:rse|ss)holes?|bollocks|twats?|wank\w*|nigg(?:er|a)s?)\b", re.I)
# How many of the forms that start with two letters are kept for a search that has only those yet.
STEP_TWO = 24


def step_index(trees: dict[str, list], gl: dict[str, list], rude: dict[str, set[str]] | None = None) -> dict[str, list]:
    """The first three letters of an earlier form (or of how it is read) -> the forms that start so; and the
    first two -> those that are no longer than that, and the ones in the most trees (STEP_TWO).

    Each is [language, form, a word whose tree has it, in how many trees, how it is read, its first meaning].
    The app's own words are left out: its search finds those. A meaning the dictionary marks offensive
    (`rude`), or that is rude by its words, is not the one shown here. A form with no other has a 1 at the end: the list leaves it out when
    the settings ask for that."""
    from .etymology import form_key, walk_forms
    found: dict[tuple[str, str], list] = {}
    for wid, ts in trees.items():
        for t in ts:
            # A form that stands on two branches of a tree is in one tree.
            in_tree: set[tuple[str, str]] = set()
            for n in walk_forms(t["e"]):
                if not n["t"] or n.get("i") or n.get("b") or _STEP_AFFIX.search(n["t"]):
                    continue
                row = found.setdefault((n["l"], n["t"]), [n["l"], n["t"], wid, 0, n.get("r") or 0])
                if (n["l"], n["t"]) not in in_tree:
                    in_tree.add((n["l"], n["t"]))
                    row[3] += 1
                row[4] = row[4] or n.get("r") or 0
    out: dict[str, list] = defaultdict(list)
    two: dict[str, list] = defaultdict(list)
    for (lang, term), row in sorted(found.items(), key=lambda x: (-x[1][3], x[0])):
        k = form_key(lang, term)
        said = [x for x in gl.get(k, []) if isinstance(x, str)]
        g = next((x for x in said if x not in (rude or {}).get(k, ()) and not _RUDE_WORDS.search(x)), None)
        if said and not g:
            row.extend(["", 1])
        elif g:
            row.append(g if len(g) <= 60 else g[:59].rsplit(" ", 1)[0] + "…")
        elif not row[4]:
            row.pop()
        keys = {step_key(term), step_key(row[4]) if len(row) > 4 and row[4] else ""} - {""}
        for key in {x[:3] for x in keys}:
            out[key].append(row)
        for key in {x[:2] for x in keys if len(x) > 2} - keys:
            if len(two[key]) < STEP_TWO:
                two[key].append(row)
    for key, rows in two.items():
        out[key].extend(rows)
    return dict(sorted(out.items()))


def write_etymology(L: dict, web_dir: Path, data_dir: Path = DATA, old: dict[str, list[dict]] | None = None,
                    concepts: dict[str, dict] | None = None) -> dict | None:
    """Etymology trees by word id (tb/) and, for every earlier form, the app's words that share it (kin/).

    `old` holds old etymologies by word id (add_old_etymologies): a word with a tree doesn't take them."""
    from .etymology import MARKS, form_key, names, node_key, read_lang, walk_forms
    from .normalize import clean_arabic, clean_persian
    fold = {"ar": lambda t: clean_arabic(MARKS.sub("", t)), "fa": lambda t: clean_persian(MARKS.sub("", t))}

    def word_of(lang: str, term: str) -> str | None:
        lg = L.get(lang)
        if lg is None or not term or " " in term.strip():
            return None
        wid = f"{lang}:{fold[lang](term) if lang in fold else term}"
        return wid if wid in lg.words else None

    trees: dict[str, list] = {}
    formed: dict[str, list] = {}
    for lang, lg in L.items():
        for r in read_lang(lang, data_dir):
            wid = f"{lang}:{r['w']}"
            if wid not in lg.words:
                continue
            got = trees.setdefault(wid, [])
            same = next((t for t in got if t["e"] == r["e"]), None)
            if same:
                if r.get("pos") and r["pos"] not in same["p"]:
                    same["p"].append(r["pos"])
            else:
                got.append({"p": [r["pos"]] if r.get("pos") else [], "e": r["e"]})
    for wid, rows in (old or {}).items():
        if wid not in trees:
            trees[wid] = [{"p": [], "e": _without_mark(r["e"])} for r in rows]
    # A word that is a form of another has that word's history behind it.
    for lang, lg in L.items():
        for w in lg.words.values():
            if w.id not in trees and w.entry.get("of"):
                got = []
                for b in (lg.words[i] for i in w.entry["of"]):
                    step = {"l": lang, "t": b.entry.get("vocalized") or b.lemma}
                    for t in trees.get(b.id) or [{}]:
                        got.append({"p": t.get("p") or [], "e": [{"k": ["form"], "n": [{**step, **({"e": json.loads(json.dumps(t["e"]))} if t.get("e") else {})}]}]})
                formed[w.id] = got
    trees.update(formed)
    if not trees:
        return None
    from .ety_older import older_names, read_older
    older = read_older(data_dir)
    for ts in trees.values():
        for t in ts:
            _graft(t["e"], older, frozenset(), 0)
    kin: dict[str, set[str]] = defaultdict(set)
    for wid, ts in sorted(trees.items()):
        lang, w = wid.split(":", 1)
        kin[form_key(lang, w)].add(wid)
        for t in ts:
            _ety_link(t["e"], word_of)
            for n in walk_forms(t["e"]):
                # A prefix or suffix ("-mente", "ـَة") is shared by thousands of words: no family.
                if n["t"] and not AFFIX.search(n["t"]):
                    kin[node_key(n)].add(wid)
                    # A vowelled form of an app word is that word too.
                    if n.get("i"):
                        kin[node_key(n)].add(n["i"])
    # The words an earlier form leads to; a form only one word has tells nothing.
    kin_out = {k: sorted(v)[:MAX_KIN] for k, v in sorted(kin.items()) if len(v) > 1}
    rude: dict[str, set[str]] = {}
    gl = _ety_meanings(trees, older, data_dir, rude)
    # A word whose meanings come from other words' entries has them here too.
    for wid in trees:
        w = L[wid[:2]].words[wid] if concepts else None
        for t in {w.lemma, w.entry.get("vocalized") or w.lemma} if w else ():
            if form_key(w.lang, t) not in gl:
                g = [concepts[s["concept"]]["gloss"].get("en") for s in w.senses if not s.get("unlinked") and s["concept"] in concepts]
                if g := [shorten(plain(x)) for x in dict.fromkeys(g) if x][:3]:
                    gl[form_key(w.lang, t)] = g
    gl = dict(sorted(gl.items()))
    tb_body, kin_body, gl_body = _dumps(trees), _dumps(kin_out), _dumps(gl)
    names_body = _dumps(dict(sorted({**older_names(data_dir), **names(data_dir)}.items())))
    st = step_index(trees, gl, rude)
    st_body = _dumps(st)
    version = hashlib.sha256((tb_body + kin_body + gl_body + names_body + st_body).encode("utf-8")).hexdigest()[:12]
    out = web_dir / "ety" / version
    tb = _write_buckets(out / "tb", trees, _bucket_count(len(tb_body.encode()) // 5))
    kb = _write_buckets(out / "kin", kin_out, _bucket_count(len(kin_body.encode()) // 5))
    gb = _write_buckets(out / "gl", gl, _bucket_count(len(gl_body.encode()) // 5))
    sb = _write_buckets(out / "st", st, _bucket_count(len(st_body.encode()) // 3))
    (out / "names.json").write_text(names_body, encoding="utf-8")
    return {"version": version, "words": len(trees), "tb": tb, "kin": kb, "gl": gb, "st": sb}


MAX_GRAFT = 12


def _graft(steps: list[dict], older: dict[str, dict], seen: frozenset, depth: int) -> None:
    """Carry each chain on past where the word's own entry stops, from the older form's own entry.

    A form reached this way is marked x: its steps come from its own entry, which the card names.
    """
    from .etymology import node_key
    for st in steps:
        for n in st["n"]:
            key = node_key(n) if n.get("t") else None
            if key and key in seen:
                continue
            here = seen | ({key} if key else set())
            if n.get("e"):
                _graft(n["e"], older, here, depth)
                continue
            row = older.get(key) if key else None
            if not row or not row.get("e") or depth >= MAX_GRAFT:
                continue
            ext = [s for s in (_no_loops(json.loads(json.dumps(row["e"])), here)) if s["n"]]
            if ext:
                n["e"] = ext
                n["x"] = 1
                _graft(n["e"], older, here, depth + 1)


def _no_loops(steps: list[dict], seen: frozenset) -> list[dict]:
    from .etymology import node_key
    out = []
    for st in steps:
        ns = [n for n in st["n"] if not n.get("t") or node_key(n) not in seen]
        if ns:
            out.append({**st, "n": ns})
    return out


def _ety_meanings(trees: dict[str, list], older: dict[str, dict], data_dir: Path, rude: dict[str, set[str]] | None = None) -> dict[str, list]:
    """formKey -> [meanings…] (and a final 1 when they only say what form it is) for every form shown.

    Older forms take theirs from their own Wiktionary entries (data/etymology/older/); forms in the
    app's own languages from data/wiktionary/, matched on the written form with or without vowel marks.
    `rude` is given the meanings their dictionary marks offensive, by formKey.
    """
    from .etymology import MARKS, form_key, walk_forms
    from .wiktionary import read_lang as read_wikt
    want: set[tuple[str, str]] = set()
    words: dict[str, set[str]] = defaultdict(set)
    for wid, ts in trees.items():
        lang, w = wid.split(":", 1)
        want.add((lang, w))
        words[lang].add(w)
        for t in ts:
            for n in walk_forms(t["e"]):
                if n.get("t"):
                    want.add((n["l"], n.get("b") or n["t"]))
    out: dict[str, list] = {}
    app: dict[str, set[str]] = defaultdict(set)
    for l, t in want:
        key = form_key(l, t)
        if l in ("ar", "en", "it", "fa"):
            app[l].add(t)
            continue
        r = older.get(key)
        if r and r.get("g"):
            out[key] = r["g"] + ([1] if r.get("f") else [])
    for l, terms in app.items():
        # The written form with its vowel marks names one word; without them, several (سُكَّر "sugar",
        # سَكِر "drunk"). An exact match wins; the bare one is used only when nothing matches exactly.
        exact: dict[str, list[str]] = {}
        loose: dict[str, list[str]] = {}
        bad: dict[str, set[str]] = defaultdict(set)
        bare_of: dict[str, list[str]] = defaultdict(list)
        for t in terms:
            bare_of[MARKS.sub("", t)].append(t)

        def add(got: dict[str, list[str]], t: str, r: dict) -> None:
            g = got.setdefault(t, [])
            for s in r.get("s") or []:
                x = shorten(plain(s.get("g") or ""))
                if x and x not in g and len(g) < 3:
                    g.append(x)
                    if _RUDE_TAGS & set(s.get("tags") or []):
                        bad[t].add(x)

        per_pos: dict[str, list[str]] = {}
        for r in read_wikt(l, data_dir / "wiktionary"):
            v, w = r.get("v") or "", r.get("w") or ""
            if w in words[l] and r.get("pos"):
                # A word's tabs name each tree by its part of speech and first meaning.
                add(per_pos, f"{form_key(l, w)}#{r['pos']}", r)
            hits = {x for x in (v, w) if x in terms}
            for t in hits:
                add(exact, t, r)
            if not v or v not in terms:
                for t in bare_of.get(MARKS.sub("", v or w), []):
                    if t not in hits and t == MARKS.sub("", t):
                        # A form written without marks can be any of the words spelt that way.
                        add(loose, t, r)
        for t in terms:
            g = exact.get(t) or loose.get(t)
            if g:
                out[form_key(l, t)] = g
                if rude is not None and bad.get(t):
                    rude[form_key(l, t)] = bad[t]
        out.update({k: g for k, g in per_pos.items() if g})
    return dict(sorted(out.items()))


def data_version_of(manifest_langs: dict, concepts: str = "") -> str:
    return hashlib.sha256(("".join(m["version"] for m in manifest_langs.values()) + concepts).encode()).hexdigest()[:12]


def _named_by_content(folder: Path) -> str:
    """Name a folder of finished files by what is in them, so that a file at one address is always the same
    file: a device that read half of them before a new version finds that one whole, or gone."""
    h = hashlib.sha256()
    for p in sorted((p for p in folder.rglob("*") if p.is_file()), key=lambda p: p.relative_to(folder).as_posix()):
        body = p.read_bytes()
        h.update(f"{p.relative_to(folder).as_posix()}:{len(body)}:".encode())
        h.update(body)
    version = h.hexdigest()[:12]
    folder.rename(folder.with_name(version))
    return version


def _record(w: Word, concepts: dict[str, dict], eq: dict[str, list]) -> dict:
    cs = {s["concept"]: _app_concept(concepts[s["concept"]], _KIND.get(s["concept"], "")) for s in w.senses if not s.get("unlinked")}
    return {"e": _app_entry(w), "c": cs, "q": {c: eq[c] for c in cs if c in eq}}


def prepare(data_dir: Path = DATA, langs: tuple[str, ...] = LANGS, read=read_language, quiet: bool = False):
    """Every word of each language with its meanings, ranked by `popularity`; also the concepts and the master data.

    Returns (ds, concepts, L, bridged). The AI translation job uses the same ranking to pick the most common words.
    """
    ds = load(data_dir)
    concepts: dict[str, dict] = {}
    definitions: dict[str, str] = {}
    for c in _jsonl(data_dir / "linked", "concepts-*.jsonl"):
        concepts[c["id"]] = {"kind": c["kind"], "gloss": c["gloss"], "status": c.get("status", "proposed")}
        # A short label ("organ") says little on its own: keep the definition beside it.
        d = c.get("definition")
        if d:
            definitions[c["id"]] = d
        if d and len(c["gloss"].get("en", "").split()) <= 2:
            concepts[c["id"]]["def"] = d if len(d) <= MAX_DEF else d[:MAX_DEF - 1].rsplit(" ", 1)[0] + "…"
    master_concepts = set()
    for ln in ds.concepts:
        c = ln.row
        concepts[c["id"]] = {"kind": c["kind"], "gloss": c["gloss"], "status": c["status"]}
        master_concepts.add(c["id"])
    master_entries = [ln.row for ln in ds.entries]
    master_links = [ln.row for ln in ds.links]

    examples: dict[str, dict[str, list]] = {}
    for lang in langs:
        examples[lang] = {r["w"]: r["ex"] for r in _jsonl(data_dir / "examples" / lang, "examples-*.jsonl")}

    L: dict[str, Language] = {}
    for lang in langs:
        if not quiet:
            print(f"Reading {lang}…", flush=True)
        L[lang] = collect(lang, [e for e in master_entries if e["lang"] == lang],
                          [l for l in master_links if l["entry"].startswith(lang + ":")], concepts, data_dir,
                          read(lang, data_dir))
        for w in L[lang].words.values():
            # "add on" is written like the key of add-on, whose sentences are found by its mark: a phrase has none of its own.
            key = search_key(w.lemma)
            w.examples = None if " " in key and " " in w.lemma.strip() else examples[lang].get(key)
    alias = bridge(L, master_concepts, concepts, definitions)
    apply_bridge(L, alias, concepts)

    langs_of: dict[str, set[str]] = defaultdict(set)
    for lang, lg in L.items():
        for w in lg.words.values():
            for s in w.senses:
                if not s.get("unlinked"):
                    langs_of[s["concept"]].add(lang)
    concepts_langs = {c: len(v) for c, v in langs_of.items()}
    for lg in L.values():
        popularity(lg, concepts_langs)
    return ds, concepts, L, len(alias)


def write_sentences(data_dir: Path, web_dir: Path) -> dict | None:
    """The study board's sentences, all in one small file, and their notes in one file for each language of the app."""
    folder = data_dir / "sentences"
    rows = list(_jsonl(folder, "sentences-*.jsonl"))
    if not rows:
        return None
    out = web_dir / "sentences" / "new"
    out.mkdir(parents=True)
    (out / "list.json").write_text(_dumps(rows), encoding="utf-8")
    notes = list(_jsonl(folder, "notes.jsonl"))
    for lang in LANGS:
        said = {n["id"]: {**{k: n[k][lang] for k in ("text", "change", "where", "uses") if k in n},
                          "source": {k: n["source"][k] for k in ("name", "url", "license")}} for n in notes}
        (out / f"notes-{lang}.json").write_text(_dumps(said), encoding="utf-8")
    return {"version": _named_by_content(out), "count": len(rows)}


def build_all(data_dir: Path = DATA, web_dir: Path = WEB_DATA, site_dir: Path = SITE, quiet: bool = False,
              langs: tuple[str, ...] = LANGS, read=read_language, tmp_dir: Path | None = None) -> dict:
    # Millions of small objects are made and kept to the end: looking through them for garbage again and
    # again takes a large part of the time and finds next to none.
    collecting = gc.isenabled()
    gc.disable()
    try:
        return _build_all(data_dir, web_dir, site_dir, quiet, langs, read, tmp_dir)
    finally:
        if collecting:
            gc.enable()


def _build_all(data_dir: Path, web_dir: Path, site_dir: Path, quiet: bool, langs: tuple[str, ...], read, tmp_dir: Path | None) -> dict:
    from .ai_translate import Kinds
    _MT.clear()
    _MT.update(load_translations(data_dir))
    ds, concepts, L, bridged = prepare(data_dir, langs, read, quiet)
    kinds = Kinds(L, concepts)
    named = name_english(L)
    if not quiet and named:
        print(f"Meanings that only name an English word: {named['named']:,}; said twice for one word and made one: {named['merged']:,}", flush=True)
    _KIND.clear()
    _KIND.update(kinds.every)
    _BOTH.clear()
    _BOTH.update(kinds.both)
    for lg in L.values():
        lg.stats["no_frequency"] = by_frequency(lg, data_dir)
    old = add_old_etymologies(L, data_dir)

    # The words of every language for each meaning, best first.
    holders: dict[str, list[tuple]] = defaultdict(list)
    for lang, lg in L.items():
        for w in lg.words.values():
            for s in w.senses:
                if s.get("unlinked"):
                    continue
                src = s["sources"][0]["type"] if s.get("sources") else "dictionary"
                code = CODE.get((src, s["status"]), "d")
                ref = [w.id, w.entry.get("vocalized") or 0, s["pos"], code, *([s["vocalized"]] if s.get("vocalized") else [])]
                holders[s["concept"]].append((-(1 if w.master else 0), -(s.get("confidence") or 0), -w.pop, w.id, ref))
    eq: dict[str, list] = {}
    for c, hs in holders.items():
        if len(hs) > 1:
            per: dict[str, int] = defaultdict(int)
            refs = []
            for h in sorted(hs, key=lambda x: x[:4]):
                lang = h[3][:2]
                if per[lang] < EQ_PER_LANG:
                    per[lang] += 1
                    refs.append(h[-1])
            eq[c] = refs

    site_dir.mkdir(parents=True, exist_ok=True)
    tmp = tmp_dir or REPO / "build" / "snapshots"
    tmp.mkdir(parents=True, exist_ok=True)
    # The new word data is made beside the old, which stays in use until all of it is there.
    ready, web_dir = web_dir, tmp / "web-new"
    if web_dir.exists():
        shutil.rmtree(web_dir)
    web_dir.mkdir()

    versions: dict[str, tuple[str, list[Word]]] = {}
    beside = {}
    for lang, lg in L.items():
        ordered = sorted(lg.words.values(), key=lambda w: (-w.pop, w.id))
        ex = {w.id: w.examples for w in ordered if w.examples}
        by_root, rkeys = root_index(ordered) if lang == "ar" else ({}, {})
        version = write_db(tmp / f"{lang}-full.sqlite", lang, ordered, concepts, eq, {"lang": lang, "format": FORMAT_VERSION, "kind": "full"},
                           _dumps([FORMAT_VERSION, ex, by_root, rkeys]))
        versions[lang] = version, ordered
        beside[lang] = ex, by_root, rkeys
    packs = {(d["kind"], d["lang"]): d for d in _pack(versions, concepts, eq, tmp / "pack")}

    def published(kind: str, lang: str, out: Path, stem: str) -> dict:
        d = packs[kind, lang]
        parts = _write_parts((tmp / "pack" / f"{lang}-{kind}.pack").read_bytes(), out, stem)
        return {"parts": parts, "bytes": d["bytes"], **({"needs": [f"{x['file']}.{x['key']}" for x in d["needs"]]} if kind == "words" else {})}

    manifest_langs = {}
    for lang, lg in L.items():
        _, ordered = versions[lang]
        ex, by_root, rkeys = beside[lang]
        out = web_dir / lang / "new"
        out.mkdir(parents=True)
        core, full = published("core", lang, out, "core"), published("words", lang, out, "full")

        # Buckets for words not downloaded yet.
        keys: dict[str, list[str]] = defaultdict(list)
        for w in ordered:
            for k in w.keys:
                keys[k].append(w.id)
        records = {w.id: _record(w, concepts, eq) for w in ordered}
        # About what they come to compressed: their size decides how many files they are cut into.
        est = int(sum(len(_dumps(r).encode()) for r in records.values()) * 0.385)
        kb = _write_buckets(out / "kb", keys, _bucket_count(est // 4))
        eb = _write_buckets(out / "eb", records, _bucket_count(est))
        roots = {}
        if lang == "ar":
            roots = {
                "rt": _write_buckets(out / "rt", by_root, _bucket_count(len(_dumps(by_root)) // 4)),
                "rk": _write_buckets(out / "rk", rkeys, _bucket_count(len(_dumps(rkeys)) // 4)),
            }
        xb = _write_buckets(out / "xb", ex, _bucket_count(sum(len(_dumps(v)) for v in ex.values()) // 4))

        manifest_langs[lang] = {
            "version": _named_by_content(out),
            "entries": len(ordered),
            "core_entries": packs["core", lang]["entries"],
            "core": core,
            "full": full,
            "kb": kb, "eb": eb, "xb": xb, **roots,
            "stats": lg.stats,
        }

    # Meanings by id, for a meaning opened on a device that has none of its languages yet.
    cdir = web_dir / "concepts" / "new"
    by_lang = [{s["concept"] for w in lg.words.values() for s in w.senses if not s.get("unlinked")} for lg in L.values()]
    used_cs = set().union(*by_lang)
    # Shared across languages: words of two languages or more have it. The About page tells people this number.
    shared_cs = sum(sum(c in cs for cs in by_lang) > 1 for c in used_cs)
    cb = _write_buckets(cdir / "cb", {c: {"c": _app_concept(concepts[c], _KIND.get(c, "")), "q": eq.get(c, [])} for c in sorted(used_cs)},
                        _bucket_count(len(used_cs) * 60))
    # The meanings that whole languages share, by the name they are kept under on a device.
    shared = {f"{lang}.{d['version']}": published(kind, lang, cdir, lang) for (kind, lang), d in packs.items() if kind == "shared"}
    concepts_version = _named_by_content(cdir)
    shutil.rmtree(tmp / "pack")

    # Prebuilt pages: the prototype's words (the most common words, step 5, join them later).
    featured = {}
    for lang, lg in L.items():
        for w in lg.words.values():
            if w.master:
                featured[w.id] = _record(w, concepts, eq)

    ety = write_etymology(L, web_dir, data_dir, old, concepts)
    sentences = write_sentences(data_dir, web_dir)

    data_version = data_version_of(manifest_langs, concepts_version)
    statuses: dict[str, int] = defaultdict(int)
    for lg in L.values():
        for w in lg.words.values():
            for s in w.senses:
                statuses["unlinked" if s.get("unlinked") else s["status"]] += 1
    manifest = {
        "format_version": FORMAT_VERSION,
        "data_version": data_version,
        "languages": manifest_langs,
        "bridged_concepts": bridged,
        "concepts": {"version": concepts_version, "cb": cb, "shared": shared},
        **({"etymology": ety} if ety else {}),
        **({"sentences": sentences} if sentences else {}),
        "counts": {
            "concepts": len(used_cs),
            "shared_concepts": shared_cs,
            "entries": sum(m["entries"] for m in manifest_langs.values()),
            "links": sum(statuses.values()),
            "links_by_status": dict(statuses),
        },
        "license": {"data": "CC-BY-SA-4.0", "examples": "CC-BY-2.0-FR (Tatoeba)"},
    }
    text = json.dumps(manifest, ensure_ascii=False, indent=2) + "\n"
    (web_dir / "manifest.json").write_text(text, encoding="utf-8", newline="\n")
    (web_dir / "tags.json").write_text(_dumps(ds.tags), encoding="utf-8")
    _put_in_place(web_dir, ready)
    (site_dir / "featured.json").write_text(_dumps(featured), encoding="utf-8")
    (site_dir / "manifest.json").write_text(text, encoding="utf-8", newline="\n")
    if (data_dir / "wordlist.json").exists():
        shutil.copy(data_dir / "wordlist.json", site_dir / "wordlist.json")
    shutil.copy(ready / "tags.json", site_dir / "tags.json")

    if not quiet:
        print(summary(manifest))
    return manifest


def _put_in_place(new: Path, ready: Path) -> None:
    """`new` becomes the folder `ready`; the one that was there goes only then, and comes back if that fails or is stopped."""
    old = new.with_name("web-old")
    if old.exists():
        shutil.rmtree(old)
    ready.parent.mkdir(parents=True, exist_ok=True)
    if ready.exists():
        shutil.move(ready, old)
    try:
        shutil.move(new, ready)
    except BaseException:  # Ctrl+C too
        if old.exists():
            shutil.rmtree(ready, ignore_errors=True)
            shutil.move(old, ready)
        raise
    if old.exists():
        shutil.rmtree(old)


def _mb(n: int) -> str:
    return f"{n / 1_000_000:.1f} MB"


def summary(manifest: dict) -> str:
    lines = [f"Data version {manifest['data_version']}: {manifest['counts']['entries']:,} words, "
             f"{manifest['counts']['links']:,} meanings ({manifest['bridged_concepts']} prototype meanings joined to dictionary ones)."]
    for lang, m in manifest["languages"].items():
        beside = sum(manifest["concepts"]["shared"][x]["bytes"] for x in m["full"]["needs"])
        lines.append(f"  {lang}: {m['entries']:,} words; core pack {m['core_entries']:,} words {_mb(m['core']['bytes'])}, "
                     f"full {_mb(m['full']['bytes'])} and {_mb(beside)} of shared meanings; word files {m['eb']['count']} + {m['kb']['count']}, "
                     f"example files {m['xb']['count']} ({_mb(m['xb']['gzip_bytes'])})")
    return "\n".join(lines)
