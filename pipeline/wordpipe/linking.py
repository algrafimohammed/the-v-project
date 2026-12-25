"""Link word meanings across Arabic, English, Italian and Persian from Wiktionary's translations.

Wiktionary (the English edition that kaikki.org extracts) keeps its translation tables on
English words: one table per meaning of the English word, listing words in other languages
that carry that meaning. Each table becomes one shared concept here. The English word is
linked to it, and so is the one meaning of each listed Arabic, Italian or Persian word that
the table points at.

A listed word usually has several meanings, and a table names the word, not the meaning. So
for each listed word we pick the meaning whose English gloss names the English word, or whose
gloss shares words with the table's label, or the word's only meaning. When none of these
picks out exactly one meaning, nothing is linked: the meaning goes to the review queue with the
tables that might fit. Precision comes first; every link records how it was chosen and a
confidence.

A meaning no table reaches can still be linked when its gloss is exactly an English word that
has only one meaning, and that meaning has a table ("gloss-names-word", lower confidence).

Everything else goes to the queue for AI review later (data/linked/<lang>/queue-NNN.jsonl).

Ids are stable as long as Wiktionary's text is the same:
  concept  wk_ + hash of the English word, part of speech, table label and the meaning it sits on
  sense    <lang>:<word>|<pos>|<hash of the gloss>
"""
from __future__ import annotations

import hashlib
import json
import re
import sys
from collections import Counter, defaultdict
from dataclasses import dataclass, field
from pathlib import Path
from typing import Iterable

from . import LANGS
from .data import DATA
from .normalize import search_key
from .wiktionary import OUT as WIKT, read_lang

OUT = DATA / "linked"
SHARD_BYTES = 45_000_000
SOURCE = {"type": "dictionary", "name": "Wiktionary"}

# Parts of speech that carry meanings worth comparing. Letters, affixes, symbols and the like
# are counted as skipped, not as meanings waiting for a link.
WORD_POS = {
    "noun", "verb", "adj", "adv", "name", "phrase", "prep", "pron", "conj", "intj", "num",
    "det", "particle", "prep_phrase", "proverb", "article", "postp", "contraction",
}

# How sure each way of choosing a meaning is. Kept in meta.json so reviewers can see the scale.
CONFIDENCE = {
    "en:table-on-sense": 0.95,     # the table sits under this English meaning
    "en:only-sense": 0.9,          # the English word has one meaning, so the table is about it
    "en:label": 0.75,              # the table is on the word; only this meaning shares words with its label
    "en:table-on-word": 0.85,      # the table is on the English word, meaning not known: linked as a word
    "table+gloss": 0.9,            # listed in the table, and only this meaning's gloss names the English word
    "table+gloss+label": 0.8,      # several glosses name the English word; the label's words pick one
    "table+gloss-plain": 0.75,     # several glosses give it; one gives it alone, the others with words the label lacks
    "table+only-sense": 0.7,       # listed in the table, the word has only this meaning, and it shares words with the table
    "table+label": 0.6,            # no gloss names the English word; only this one shares words with the label
    "gloss-names-word": 0.6,       # no table lists it, but its gloss is an English word with one meaning
    "table-word-only": 0.8,        # listed in the table, but Wiktionary has no entry for the word: linked as a word
}
WORDNET_AGREES = 0.05              # a link another dictionary confirms gains this much (up to 0.95)
WORDNET_MAX = 0.95
WORD_LEVEL = "word"                # sense id ending for a link to a word as a whole, not to one of its meanings
FORM_PENALTY = 0.1                 # the table listed an inflected form, followed to its word

MARKS = re.compile(r"[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]")
PAREN = re.compile(r"\([^()]*\)|\[[^\[\]]*\]")
WORD = re.compile(r"[a-z]+")
LEADING = re.compile(r"^(?:to|a|an|the|one's|someone's|something's)\s+")
STOP = {
    "the", "and", "for", "with", "that", "this", "from", "into", "onto", "upon", "which", "who",
    "whom", "whose", "its", "his", "her", "their", "something", "someone", "one", "ones", "being",
    "having", "used", "use", "usually", "especially", "etc", "such", "also", "other", "any", "some",
    "not", "very", "more", "most", "kind", "type", "sort", "act", "state", "quality", "thing",
    "things", "person", "people", "make", "made", "way", "part", "out", "off", "over", "about",
    "sense", "form", "figuratively", "literally", "plural", "singular", "informal", "formal",
}


# Glosses that only say which word this is a form of: not a meaning of its own.
FORM_GLOSS = re.compile(
    r"^(?:compound of|(?:feminine |masculine )?(?:singular |plural )?plural of|inflection of|"
    r"(?:alternative|archaic|obsolete|syncopic|apocopic|old italian|unhamzated|misspelling|eye dialect) (?:form|spelling) of|"
    r"misspelling of|(?:past|present) participle of)\b", re.IGNORECASE)


def exact_key(text: str) -> str:
    """The word without vowel marks, tatweel and invisible characters; letters are not folded."""
    return MARKS.sub("", text).casefold().strip()


def _stem(t: str) -> str:
    for end in ("ies", "es", "s", "ing", "ed"):
        if len(t) > len(end) + 3 and t.endswith(end):
            return t[: -len(end)] + ("y" if end == "ies" else "")
    return t


def tokens(text: str) -> set[str]:
    """Content words of an English gloss or label, roughly stemmed, for overlap scoring."""
    return {_stem(t) for t in WORD.findall(text.casefold()) if len(t) > 2 and t not in STOP}


def items(text: str) -> set[str]:
    """The short English renderings a gloss lists: 'eye (organ); spy' -> {'eye', 'spy'}."""
    out = set()
    for part in re.split(r"[;,]", PAREN.sub(" ", text)):
        p = " ".join(part.casefold().split()).strip(" .!?\"'“”‘’:")
        p = LEADING.sub("", p)
        p = LEADING.sub("", p)  # "to a ..." -> "..."
        if p:
            out.add(p)
    return out


def _hash(text: str, n: int) -> str:
    return hashlib.sha1(text.encode("utf-8")).hexdigest()[:n]


@dataclass
class Sense:
    id: str
    lang: str
    word: str
    pos: str
    gloss: str          # the gloss as Wiktionary gives it (a subsense carries its parent's gloss first)
    core: str           # the part that is this meaning's own
    items: set[str] = field(default_factory=set)
    tokens: set[str] = field(default_factory=set)
    skip: str = ""      # why it is not a meaning to link (affix, alternative spelling, ...)
    gl: str = "en"      # the language the gloss is written in
    src: str = "wiktionary"
    item: str = ""      # the Wikidata item this meaning stands for, when the source says
    labels: tuple = ()  # the source's own labels on this meaning ("archaic", "slang", ...)
    topics: tuple = ()  # the source's topic labels ("medicine", "nautical", ...), the app's Field tags


@dataclass
class Entry:
    word: str
    vocalized: str
    pos: str
    senses: list[Sense]
    tables: list[dict] = field(default_factory=list)
    src: str = "wiktionary"


def make_entries(rows: Iterable[dict], lang: str, used_ids: set[str] | None = None) -> tuple[list[Entry], dict[str, list[str]]]:
    """Entries with their senses, and form pointers (written form -> its words)."""
    entries: list[Entry] = []
    pointers: dict[str, list[str]] = defaultdict(list)
    used_ids = set() if used_ids is None else used_ids
    for r in rows:
        if "of" in r:
            pointers[exact_key(r["w"])].extend(r["of"])
            continue
        pos = r.get("pos") or ""
        senses: list[Sense] = []
        glosses = [s["g"] for s in r.get("s", [])]
        for k, s in enumerate(r.get("s", [])):
            g = s["g"]
            # kaikki gives a subsense as "parent gloss; own gloss". Take off the longest earlier
            # gloss it starts with, so "eye (organ); envy, the evil eye" counts as "envy, the evil eye".
            core = g
            for prev in sorted(glosses[:k], key=len, reverse=True):
                if g.startswith(prev + "; ") and len(g) > len(prev) + 2:
                    core = g[len(prev) + 2:]
                    break
            base = f"{lang}:{r['w']}|{pos}|{_hash(g, 8)}"
            sid, n = base, 1
            while sid in used_ids:
                n += 1
                sid = f"{base}-{n}"
            used_ids.add(sid)
            skip = ""
            gl = s.get("gl") or r.get("gl") or "en"
            if pos not in WORD_POS:
                skip = "pos"
            elif s.get("alt"):
                skip = "alternative-spelling"
            elif gl == "en" and FORM_GLOSS.match(core):
                skip = "form-of"
            english = gl == "en"
            senses.append(Sense(sid, lang, r["w"], pos, g, core, items(core) if english else set(),
                                tokens(g) if english else set(), skip, gl, r.get("src") or "wiktionary", s.get("item") or "",
                                tuple(s.get("tags") or ()), tuple(s.get("topics") or ())))
        entries.append(Entry(r["w"], r.get("v") or r["w"], pos, senses, r.get("t") or [], r.get("src") or "wiktionary"))
    return entries, pointers


LISTED_JUNK = re.compile(r"[()\[\]{}=/<>|]|^[-ـ]|[-ـ]$|\bsee\b|\d")


def clean_listed(text: str, lang: str) -> str:
    """A word as a table lists it, fit to stand as a word of its own, or "" when it isn't one."""
    w = " ".join(MARKS.sub("", text).split()) if lang != "it" else " ".join(text.split())
    if not w or LISTED_JUNK.search(w) or len(w) > 60 or " or " in f" {w} ":
        return ""
    if lang in ("ar", "fa") and re.search(r"[A-Za-z]", w):
        return ""  # a note in English, not a word
    return w


def _word_sense(lang: str, word: str, pos: str, vocalized: str = "") -> Sense:
    s = Sense(f"{lang}:{word}|{pos}|{WORD_LEVEL}", lang, word, pos, "", "")
    s.vocalized = vocalized  # type: ignore[attr-defined]
    return s


@dataclass
class Result:
    concepts: list[dict]
    links: dict[str, list[dict]]
    queue: dict[str, list[dict]]
    stats: dict


HEAD_NEXT = {"of", "for", "in", "on", "with", "that", "which", "used", "from", "at", "by", "made", "as", "who", "where"}


def names(sense: Sense, english: str) -> bool:
    """Does the gloss give the English word as one of its renderings?

    'eye (organ)' and 'coop for domestic birds' name 'eye' and 'coop'; 'water closet' doesn't
    name 'water'. Hyphens and spaces don't count: 'brain-washing' names 'brainwashing'."""
    e = english.casefold()
    flat = re.sub(r"[\s-]", "", e)
    for it in sense.items:
        if it == e or re.sub(r"[\s-]", "", it) == flat:
            return True
        if it.startswith(e + " ") and it[len(e) + 1:].split(" ", 1)[0] in HEAD_NEXT:
            return True
    return False


def generic(label: str) -> bool:
    """kaikki calls a table with no heading of its own just 'Translations'."""
    return not label or label.casefold().startswith("translations")


def _choose(senses: list[Sense], english: str, label: str, definition: str = "") -> tuple[Sense | None, str, list[Sense]]:
    """Pick the one meaning of a listed word that a table means, or say it can't be told.

    Returns (sense, method, candidates); sense is None when it is ambiguous or too weak."""
    live = [s for s in senses if not s.skip]
    if not live:
        return None, "", []
    named = [s for s in live if names(s, english)]
    label_tokens = (set() if generic(label) else tokens(label)) | tokens(english) | tokens(definition)

    def by_label(cands: list[Sense]) -> Sense | None:
        scored = sorted(((len(label_tokens & s.tokens), s) for s in cands), key=lambda x: -x[0])
        if scored and scored[0][0] > 0 and (len(scored) == 1 or scored[1][0] < scored[0][0]):
            return scored[0][1]
        return None

    if len(named) == 1:
        return named[0], "table+gloss", named
    if len(named) > 1:
        pick = by_label(named)
        if pick:
            return pick, "table+gloss+label", named
        # "head" beside "head (enumerator for cattle)": when the label favours neither, the plain
        # rendering is the word's general meaning, as broad as the English word itself.
        plain = [s for s in named if s.tokens <= tokens(english)]
        if len(plain) == 1:
            return plain[0], "table+gloss-plain", named
        return None, "", named
    if len(live) == 1:
        # The word's one meaning, but its gloss shares no word with the table: often a near
        # synonym rather than the same meaning, so it waits for review instead.
        if label_tokens & live[0].tokens:
            return live[0], "table+only-sense", live
        return None, "", live
    pick = by_label(live)
    if pick:
        # A label word alone is weak evidence; demand that no other meaning shares any word.
        others = [s for s in live if s is not pick and label_tokens & s.tokens]
        if not others:
            return pick, "table+label", live
    return None, "", live

WN_NAMES = {"pwn": "Princeton WordNet 3.0", "awn": "Arabic WordNet", "mwn": "MultiWordNet", "iwn": "ItalWordNet",
            "fwn": "Persian WordNet"}
# Arabic WordNet v2 grew partly by semi-automatic extension and a spot check found more wrong
# words in its synsets than in the Italian wordnets, so its links start lower when it is the
# only wordnet behind them.
# The Persian WordNet was built automatically and a spot check found about a third of its
# words without a Wiktionary page in the wrong synset, so its links start lowest.
SOURCE_PENALTY = {"Arabic WordNet": 0.1, "Persian WordNet": 0.25}
DICTIONARY_NAMES = ["Wiktionary", *WN_NAMES.values(), "Wikidata", "Italian Wiktionary", "NorthEuraLex"]


def _choose_any(senses: list[Sense], english: list[str], definition: str) -> tuple[Sense | None, str, list[Sense]]:
    """_choose for a synset: try each of its English words; all picks must agree."""
    picks: dict[str, tuple[Sense, str]] = {}
    cands: dict[str, Sense] = {}
    for word in english:
        s, method, cand = _choose(senses, word, definition)
        for c in cand:
            cands[c.id] = c
        if s is not None:
            old = picks.get(s.id)
            if old is None or CONFIDENCE[method] > CONFIDENCE[old[1]]:
                picks[s.id] = (s, method)
    if len(picks) == 1:
        s, method = next(iter(picks.values()))
        return s, method, list(cands.values())
    return None, "", list(cands.values())


def _english_sense(entries: list[Entry], definition: str) -> Sense | None:
    """The one meaning of an English word that fits a synset's definition, or None."""
    live = [s for e in entries for s in e.senses if not s.skip]
    want = tokens(definition)
    scored = sorted(((len(want & s.tokens), n) for n, s in enumerate(live)), reverse=True)
    if not scored or scored[0][0] == 0:
        return None
    if len(scored) == 1 or scored[1][0] < scored[0][0]:
        return live[scored[0][1]]
    return None


# Each extra dictionary links meanings by groups: words in several languages that the source
# says share one meaning. A group is matched to the Wiktionary concept with that meaning, or
# becomes a concept of its own when the source can define one.
KINDS = {
    # kind: concept id prefix for new concepts (None: never make one), method prefix, confidence shift
    "wordnet": {"prefix": "wn_", "shift": 0.0},
    "wikidata": {"prefix": "wd_", "shift": 0.0},
    "northeuralex": {"prefix": "nel_", "shift": 0.0},
    "itwikt": {"prefix": None, "shift": -0.05},
}
for _kind, _k in KINDS.items():
    for _m, _c in {"gloss": 0.85, "gloss+label": 0.75, "gloss-plain": 0.7, "only-sense": 0.7, "label": 0.55}.items():
        CONFIDENCE[f"{_kind}+{_m}"] = round(_c + _k["shift"], 2)
    CONFIDENCE[f"{_kind}-word-only"] = round(0.75 + _k["shift"], 2)
    CONFIDENCE[f"en:{_kind}-sense"] = round(0.8 + _k["shift"], 2)
CONFIDENCE["wikidata-sense"] = 0.85      # the source names this very meaning of a word Wiktionary lacks
CONFIDENCE["northeuralex-sense"] = 0.85  # the same, from NorthEuraLex's core word list
CONFIDENCE["itwikt+it-label"] = 0.65     # a word only the Italian Wiktionary has; its Italian gloss shares words with the table's label
CONFIDENCE["itwikt+it-only-sense"] = 0.6 # ... the word's one meaning there
LONE_CANDIDATE = 0.1                     # an Italian table matched the only concept its English word has, with no other support


@dataclass
class Group:
    id: str                       # synset id, Wikidata item, or a hash for an Italian table
    pos: str
    gloss: str                    # English definition ("" when the source has none in English)
    english: list[str]            # English words
    members: list[tuple]          # (lang, word, dictionary names, own Sense or None)
    gloss_it: str = ""
    ref: str = ""                 # what a new concept's source points at
    label: str = ""               # an Italian table's label (for picking a meaning of an Italian-only word)
    en_own: dict = field(default_factory=dict)  # English word -> the source's own meaning, for words Wiktionary lacks
    extra: dict = field(default_factory=dict)   # fields to record on the concept (e.g. Concepticon ids)


def _label_pick(senses: list[Sense], label: str) -> tuple[Sense | None, str]:
    live = [s for s in senses if not s.skip]
    if len(live) == 1:
        return live[0], "itwikt+it-only-sense"
    want = {t for t in re.findall(r"[a-zà-ù]{4,}", label.casefold())}
    scored = sorted(((len(want & set(re.findall(r"[a-zà-ù]{4,}", s.gloss.casefold()))), n) for n, s in enumerate(live)), reverse=True)
    if scored and scored[0][0] > 0 and (len(scored) == 1 or scored[1][0] < scored[0][0]):
        return live[scored[0][1]], "itwikt+it-label"
    return None, ""


def link_groups(kind, groups, entries, exact, folded, pointers, concepts, best, candidates, add, dictionaries, from_before) -> dict:
    """Add one extra dictionary's links on top of what is linked so far.

    Each group (English words plus Arabic, Italian or Persian words sharing one meaning) is
    matched to a concept anchored on one of its English words with the same part of speech:
    a candidate scores 2 for each of the group's words already linked to it and 1 for each
    content word its gloss shares with the group's definition; the top one wins if it is alone
    at the top and has a shared word plus a gloss word, two shared words, or two gloss words
    (an Italian table, with no English definition, may also take the only concept its English
    word has, at lower confidence). Otherwise the group becomes a concept of its own when the
    source allows it and at least one word can be linked.

    Each word is then tied to one of its Wiktionary meanings by the same gloss rules as a
    translation table; a meaning the source names itself (Wikidata) is linked as it is; a word
    no dictionary has a page for is linked as a word. A link made earlier that this source also
    gives is confirmed: it gains WORDNET_AGREES and lists both dictionaries."""
    cfg = KINDS[kind]
    stats: Counter = Counter()
    by_id = {c["id"]: c for c in concepts}
    anchored: dict[tuple[str, str], list[str]] = defaultdict(list)
    for c in concepts:
        word, pos = c["anchor"][3:].rsplit("|", 1)
        anchored[(word.casefold(), pos)].append(c["id"])
    members: dict[str, set[tuple[str, str]]] = defaultdict(set)
    for (sid, cid), row in best.items():
        members[cid].add((sid.split(":", 1)[0], exact_key(row["word"])))
    confirmed: set[tuple[str, str]] = set()

    def add_src(sense: Sense, cid: str, method: str, conf: float, names: set[str]) -> None:
        key = (sense.id, cid)
        if key in best and key in from_before:
            if key not in confirmed and not names <= dictionaries.get(key, {"Wiktionary"}):
                confirmed.add(key)
                best[key]["confidence"] = round(min(WORDNET_MAX, best[key]["confidence"] + WORDNET_AGREES), 2)
                stats[f"confirmed:{sense.lang}"] += 1
            dictionaries.setdefault(key, {"Wiktionary"}).update(names)
            return
        if key not in best:
            stats[f"added:{sense.lang}"] += 1
        add(sense, cid, method, conf)
        dictionaries.setdefault(key, set()).update(names)

    for g in groups:
        pos, english, definition = g.pos, g.english, g.gloss
        if not g.members or not english:
            continue
        stats["groups"] += 1
        keys = {(lang, exact_key(w)) for lang, w, _, _ in g.members}
        want = tokens(definition) | {t for w in english for t in tokens(w)}
        scored = []
        for cid in sorted({c for w in english for c in anchored.get((w.casefold(), pos), [])}):
            c = by_id[cid]
            m = len(keys & members[cid])
            gl = len(want & tokens(c["gloss"]["en"] + " " + c.get("definition", ""))) if definition else 0
            scored.append((2 * m + gl, m, gl, cid))
        scored.sort(key=lambda x: (-x[0], x[3]))
        target, lone = None, False
        if scored and (len(scored) == 1 or scored[1][0] < scored[0][0]):
            score, m, gl, cid = scored[0]
            if (m >= 1 and gl >= 1) or m >= 2 or gl >= 2:
                target = cid
            elif kind == "itwikt" and (m >= 1 or len(scored) == 1):
                target, lone = cid, m == 0
        if target is None and (cfg["prefix"] is None or not definition):
            stats["unmatched-groups"] += 1
            continue
        new = target is None
        cid = target or f"{cfg['prefix']}{g.id}"
        if new and cid in by_id:
            new = False  # the same id made by an earlier group (two parts of one Wikidata item)
        penalty_all = LONE_CANDIDATE if lone else 0.0

        pending: list[tuple[Sense, str, float, set[str]]] = []
        ambiguous: list[Sense] = []
        for lang, w, names, own in g.members:
            src_pen = min((SOURCE_PENALTY.get(n, 0.0) for n in names), default=0.0) + penalty_all
            penalty = 0.0
            cands = [e for e in exact[lang].get(exact_key(w), []) if e.pos == pos]
            if not cands:
                cands = [e for e in folded[lang].get(search_key(w), []) if e.pos == pos]
            if not cands:
                for lemma in pointers[lang].get(exact_key(w), []):
                    cands += [e for e in exact[lang].get(exact_key(lemma), []) if e.pos == pos]
                penalty = FORM_PENALTY if cands else 0.0
            if not cands:
                if own is not None and not own.skip:
                    if own.gl == "it" and kind == "itwikt":
                        pick, method = _label_pick(own_senses(own), g.label)
                        if pick is not None:
                            pending.append((pick, method, CONFIDENCE[method] - src_pen, names))
                            continue
                    elif own.gl != "it":
                        pending.append((own, f"{kind}-sense" if f"{kind}-sense" in CONFIDENCE else f"{kind}-word-only",
                                        CONFIDENCE.get(f"{kind}-sense", CONFIDENCE[f"{kind}-word-only"]) - src_pen, names))
                        continue
                word = clean_listed(w, lang)
                if word and not exact[lang].get(exact_key(word)) and not folded[lang].get(search_key(word)) and not pointers[lang].get(exact_key(word)):
                    pending.append((_word_sense(lang, word, pos, w), f"{kind}-word-only", CONFIDENCE[f"{kind}-word-only"] - src_pen, names))
                else:
                    stats[f"unmatched:{lang}"] += 1  # Wiktionary has it with another part of speech
                continue
            senses = [s for e in cands for s in e.senses]
            sense, method, cand = _choose_any(senses, english, definition)
            if sense is None:
                ambiguous.extend(cand)
                stats[f"ambiguous:{lang}"] += 1
                continue
            m2 = f"{kind}+" + method.split("+", 1)[1]
            pending.append((sense, m2, CONFIDENCE[m2] - penalty - src_pen, names))
        if new and not pending:
            continue
        if new:
            first_names = sorted({n for _, _, ns, _ in g.members for n in ns})
            concept = {
                "id": cid, "kind": "meaning", "gloss": {"en": definition[:200] or english[0]},
                "anchor": f"en:{english[0]}|{pos}", "status": "proposed",
                "sources": [{"type": "dictionary", "name": n, "ref": g.ref or g.id} for n in first_names],
            }
            if kind == "wordnet":
                concept["sources"].insert(0, {"type": "dictionary", "name": WN_NAMES["pwn"], "ref": g.id})
                concept["wordnet"] = [g.id]
            if kind == "wikidata":
                concept["wikidata"] = [g.id]
            for k, v in g.extra.items():
                concept[k] = sorted(set(v))
            if g.gloss_it:
                concept["gloss"]["it"] = g.gloss_it[:200]
            concepts.append(concept)
            by_id[cid] = concept
            stats["new-concepts"] += 1
        else:
            c = by_id[cid]
            if kind in ("wordnet", "wikidata"):
                if g.id not in c.setdefault(kind, []):
                    c[kind].append(g.id)
                    c[kind].sort()
            for k, v in g.extra.items():
                c[k] = sorted(set(c.get(k, [])) | set(v))
            stats["matched-concepts"] += 1
        en_names = {WN_NAMES["pwn"]} if kind == "wordnet" else (g.members[0][2] if g.members else set())
        for w in english:
            es = [e for e in exact["en"].get(exact_key(w), []) if e.pos == pos]
            s = _english_sense(es, definition) if es and definition else None
            if s is None:
                live = [x for e in es for x in e.senses if not x.skip]
                if len(live) == 1 and (want & live[0].tokens or not definition):
                    s = live[0]
            if s is None and not es and w in g.en_own and g.en_own[w].id in _ENTRY_OF:
                s = g.en_own[w]
            if s is not None:
                m3 = f"en:{kind}-sense"
                add_src(s, cid, m3, CONFIDENCE[m3] - (LONE_CANDIDATE if lone else 0.0), set(en_names))
        for sense, method, conf, names in pending:
            add_src(sense, cid, method, conf, names)
            members[cid].add((sense.lang, exact_key(sense.word)))
        for s in ambiguous:
            candidates[s.id][cid] = 0.0
    return dict(sorted(stats.items()))


_ENTRY_OF: dict[str, "Entry"] = {}


def own_senses(sense: Sense) -> list[Sense]:
    e = _ENTRY_OF.get(sense.id)
    return e.senses if e else [sense]


def wordnet_groups(synsets: Iterable[dict], extra_index) -> list[Group]:
    out = []
    for syn in sorted(synsets, key=lambda r: r["id"]):
        ms = [(lang, x["w"], {WN_NAMES[b] for b in x["by"]}, None) for lang in ("ar", "it", "fa") for x in syn.get(lang, [])]
        out.append(Group(syn["id"], syn["pos"], syn["gloss"], syn["en"], ms, gloss_it=syn.get("def", {}).get("it", "")))
    return out


ITEM_SOURCES = {"wikidata": "Wikidata", "northeuralex": "NorthEuraLex"}


def item_groups(senses_by_lang: dict[str, list[Sense]], src: str, extra: dict[str, dict] | None = None) -> list[Group]:
    """Group one source's meanings by the item they stand for (a Wikidata item, a NorthEuraLex
    meaning); English meanings give the words and the definition."""
    by_item: dict[str, dict[str, list[Sense]]] = defaultdict(lambda: defaultdict(list))
    for lang, ss in senses_by_lang.items():
        for s in ss:
            if s.item:
                by_item[s.item][lang].append(s)
    name = ITEM_SOURCES[src]
    out = []
    for item in sorted(by_item, key=lambda q: (len(q), q)):
        langs = by_item[item]
        if not langs.get("en") or len(langs) < 2:
            continue
        for pos in sorted({s.pos for s in langs["en"]}):
            ens = [s for s in langs["en"] if s.pos == pos]
            english = list(dict.fromkeys(s.word for s in ens))
            definition = next((s.gloss for s in ens if s.gl == "en"), "")
            ms = [(lang, s.word, {name}, s) for lang in ("ar", "it", "fa") for s in langs.get(lang, []) if s.pos == pos]
            if ms:
                gid = item.split(":", 1)[-1]
                out.append(Group(gid, pos, definition, english, ms, ref=item, en_own={s.word: s for s in ens},
                                 extra=(extra or {}).get(item, {})))
    return out


def wikidata_groups(senses_by_lang: dict[str, list[Sense]]) -> list[Group]:
    return item_groups(senses_by_lang, "wikidata")


def itwikt_groups(rows: Iterable[dict], own: dict[tuple[str, str], Sense]) -> list[Group]:
    """One group per table of an Italian Wiktionary entry: the Italian word and the English,
    Arabic and Persian words listed for one of its meanings."""
    out = []
    for r in rows:
        tables: dict[str, list[dict]] = defaultdict(list)
        for t in r.get("t") or []:
            tables[t["s"]].append(t)
        for label, ts in sorted(tables.items()):
            english = list(dict.fromkeys(t["w"] for t in ts if t["l"] == "en"))
            if not english:
                continue
            ms = [("it", r["w"], {"Italian Wiktionary"}, own.get((r["w"], r.get("pos") or "")))]
            ms += [(t["l"], t["w"], {"Italian Wiktionary"}, None) for t in ts if t["l"] in ("ar", "fa")]
            gid = _hash(f"it|{r['w']}|{r.get('pos')}|{label}", 12)
            out.append(Group(gid, r.get("pos") or "", "", english, ms, label=label))
    return out


def link(rows_by_lang: dict[str, Iterable[dict]], synsets: Iterable[dict] = (),
         extra_by_lang: dict[str, Iterable[dict]] | None = None) -> Result:
    """Build concepts, links and the review queue from trimmed Wiktionary rows per language,
    then add what the open wordnets, Wikidata and the Italian Wiktionary say (see link_groups).

    extra_by_lang holds rows of the extra sources (data/sources/). A word they have that
    Wiktionary lacks (same word and part of speech) becomes an entry of its own, so its meanings
    can be linked or wait in the queue; every Wikidata meaning also takes part in grouping by item."""
    entries: dict[str, list[Entry]] = {}
    pointers: dict[str, dict[str, list[str]]] = {}
    used: dict[str, set[str]] = {lang: set() for lang in LANGS}
    for lang in LANGS:
        entries[lang], pointers[lang] = make_entries(rows_by_lang.get(lang, []), lang, used[lang])
    extra_by_lang = extra_by_lang or {}
    new_entries: dict[str, list[Entry]] = {lang: [] for lang in LANGS}
    item_senses: dict[str, dict[str, list[Sense]]] = {src: defaultdict(list) for src in ITEM_SOURCES}
    item_extra: dict[str, dict] = {}
    it_rows: list[dict] = []
    own_it: dict[tuple[str, str], Sense] = {}
    _ENTRY_OF.clear()
    for lang in LANGS:
        have = {(exact_key(e.word), e.pos) for e in entries[lang]}
        new_rows, old_rows = [], []
        for r in extra_by_lang.get(lang, []):
            if not r.get("s"):
                continue
            (old_rows if (exact_key(r["w"]), r.get("pos") or "") in have else new_rows).append(r)
            if r.get("src") == "itwikt" and r.get("t"):
                it_rows.append(r)
            if r.get("concepticon"):
                for x in r["s"]:
                    if x.get("item"):
                        item_extra.setdefault(x["item"], {"concepticon": []})["concepticon"].append(r["concepticon"])
        new_entries[lang], _ = make_entries(new_rows, lang, used[lang])
        old_entries, _ = make_entries(old_rows, lang, set())
        for e in new_entries[lang] + old_entries:
            for x in e.senses:
                if x.src in item_senses:
                    item_senses[x.src][lang].append(x)
        for e in new_entries[lang]:
            for x in e.senses:
                _ENTRY_OF[x.id] = e
            if e.src == "itwikt" and e.senses:
                own_it.setdefault((e.word, e.pos), e.senses[0])

    # Indexes for finding a listed word: exact (marks off), then folded.
    exact: dict[str, dict[str, list[Entry]]] = {}
    folded: dict[str, dict[str, list[Entry]]] = {}
    for lang in LANGS:
        ex, fo = defaultdict(list), defaultdict(list)
        for e in entries[lang]:
            ex[exact_key(e.word)].append(e)
            fo[search_key(e.word)].append(e)
        exact[lang], folded[lang] = ex, fo

    for lang in LANGS:
        entries[lang] = entries[lang] + new_entries[lang]  # indexes above stay Wiktionary's own

    concepts: list[dict] = []
    best: dict[tuple[str, str], dict] = {}          # (sense id, concept id) -> link
    candidates: dict[str, dict[str, float]] = defaultdict(dict)  # sense id -> {concept: score}
    stats: Counter = Counter()
    seen_concepts: set[str] = set()

    def add(sense: Sense, cid: str, method: str, conf: float) -> None:
        key = (sense.id, cid)
        old = best.get(key)
        if old is None or conf > old["confidence"]:
            row = {"concept": cid, "sense": sense.id, "word": sense.word, "pos": sense.pos}
            if sense.gloss:
                row["gloss"] = sense.gloss[:200]
            voc = getattr(sense, "vocalized", "")
            if voc and voc != sense.word:
                row["vocalized"] = voc
            if sense.gloss and sense.gl != "en":
                row["gl"] = sense.gl
            row.update({"confidence": round(conf, 2), "method": method, "source": "dictionary", "status": "proposed"})
            best[key] = row

    # English words that have one meaning, for gloss-names-word links: (word, pos) -> concept.
    single: dict[tuple[str, str], tuple[str, set[str]]] = {}
    label_of: dict[str, str] = {}
    en_count: Counter = Counter((e.word.casefold(), e.pos) for e in entries["en"])

    for e in entries["en"]:
        groups: dict[tuple[str, int | None], list[dict]] = defaultdict(list)
        for t in e.tables:
            groups[(t["s"], t.get("i"))].append(t)
        concept_by_sense: dict[int, set[str]] = defaultdict(set)
        word_level: list[str] = []
        for (label, i), ts in groups.items():
            esense = e.senses[i] if i is not None and i < len(e.senses) else None
            how = "en:table-on-sense"
            if esense is None:
                live = [s for s in e.senses if not s.skip]
                if len(live) == 1:
                    esense, how = live[0], "en:only-sense"
                else:
                    lt = set() if generic(label) else tokens(label)
                    scored = sorted(((len(lt & s.tokens), n) for n, s in enumerate(live)), reverse=True)
                    if scored and scored[0][0] > 0 and (len(scored) == 1 or scored[1][0] < scored[0][0]):
                        esense, how = live[scored[0][1]], "en:label"
                    else:
                        how = "en:table-on-word"
            cid = "wk_" + _hash(f"en|{e.word}|{e.pos}|{label}|{esense.gloss if esense else ''}", 12)
            if cid in seen_concepts:
                continue  # the same table twice
            seen_concepts.add(cid)
            concept = {
                "id": cid, "kind": "meaning",
                "gloss": {"en": ((esense.gloss if esense else e.word) if generic(label) else label)[:200]},
                "anchor": f"en:{e.word}|{e.pos}",
                "sources": [{**SOURCE, "ref": f"en:{e.word}"}], "status": "proposed",
            }
            if esense and esense.gloss != concept["gloss"]["en"]:
                concept["definition"] = esense.gloss[:200]
            concepts.append(concept)
            label_of[cid] = "" if generic(label) else label
            stats["tables"] += 1
            if esense:
                add(esense, cid, how, CONFIDENCE[how])
                concept_by_sense[e.senses.index(esense)].add(cid)
            else:
                word_level.append(cid)
                add(_word_sense("en", e.word, e.pos), cid, how, CONFIDENCE[how])

            for t in ts:
                lang = t["l"]
                if lang not in exact:
                    continue
                stats[f"items:{lang}"] += 1
                penalty = 0.0
                cands = [x for x in exact[lang].get(exact_key(t["w"]), []) if x.pos == e.pos]
                if not cands:
                    cands = [x for x in folded[lang].get(search_key(t["w"]), []) if x.pos == e.pos]
                if not cands:
                    for lemma in pointers[lang].get(exact_key(t["w"]), []):
                        cands += [x for x in exact[lang].get(exact_key(lemma), []) if x.pos == e.pos]
                    penalty = FORM_PENALTY if cands else 0.0
                if not cands:
                    word = clean_listed(t["w"], lang)
                    if word and not exact[lang].get(exact_key(word)) and not pointers[lang].get(exact_key(word)):
                        # Wiktionary has no page for this word: the table is all we know of it,
                        # so it says exactly which meaning the word carries here.
                        add(_word_sense(lang, word, e.pos, t["w"]), cid, "table-word-only", CONFIDENCE["table-word-only"])
                        stats[f"items-word-only:{lang}"] += 1
                    else:
                        stats[f"items-unmatched:{lang}"] += 1  # other part of speech, or not a plain word
                    continue
                # Homographs with the same part of speech: the table's vowel marks can tell them apart.
                if len(cands) > 1:
                    voc = [x for x in cands if x.vocalized == t["w"]]
                    if voc:
                        cands = voc
                senses = [s for x in cands for s in x.senses]
                sense, method, cand = _choose(senses, e.word, label, esense.gloss if esense else "")
                if sense is None:
                    stats[f"items-ambiguous:{lang}"] += 1
                    for s in cand:
                        candidates[s.id][cid] = 0.0
                    continue
                add(sense, cid, method, CONFIDENCE[method] - penalty)
        # One meaning, one concept: usable for gloss-names-word.
        if en_count[(e.word.casefold(), e.pos)] == 1 and len(e.senses) == 1:
            cids = concept_by_sense.get(0, set()) | set(word_level)
            if len(cids) == 1:
                cid = next(iter(cids))
                single[(e.word.casefold(), e.pos)] = (cid, e.senses[0].tokens | tokens(label_of[cid]))

    linked = {sid for sid, _ in best}
    for lang in ("ar", "it", "fa"):
        for e in entries[lang]:
            for s in e.senses:
                if s.skip or s.id in linked:
                    continue
                hits = {(it, single[(it, s.pos)][0]) for it in s.items if (it, s.pos) in single}
                if len({cid for _, cid in hits}) != 1:
                    continue
                word, cid = next(iter(hits))
                # Another meaning of the same word giving the same English word: can't tell which.
                if any(o is not s and not o.skip and word in o.items for o in e.senses):
                    continue
                # Words beside it ("bank (financial)") must fit the English meaning too.
                extra = s.tokens - tokens(word)
                if extra and not extra & single[(word, s.pos)][1]:
                    continue
                add(s, cid, "gloss-names-word", CONFIDENCE["gloss-names-word"])

    dictionaries: dict[tuple[str, str], set[str]] = {}
    group_stats = {}
    for kind, groups in (("northeuralex", item_groups(item_senses["northeuralex"], "northeuralex", item_extra)),
                         ("wordnet", wordnet_groups(synsets, None)),
                         ("wikidata", item_groups(item_senses["wikidata"], "wikidata")),
                         ("itwikt", itwikt_groups(sorted(it_rows, key=lambda r: (r["w"], r.get("pos") or "")), own_it))):
        st = link_groups(kind, groups, entries, exact, folded, pointers, concepts, best, candidates, add, dictionaries, set(best))
        if st:
            group_stats[kind] = st
    for key, names in dictionaries.items():
        best[key]["dictionaries"] = sorted(names)

    links: dict[str, list[dict]] = {lang: [] for lang in LANGS}
    for row in best.values():
        links[row["sense"].split(":", 1)[0]].append(row)
    linked = {sid for sid, _ in best}
    queue: dict[str, list[dict]] = {lang: [] for lang in LANGS}
    coverage: dict[str, dict] = {}
    for lang in LANGS:
        c = Counter()
        for e in entries[lang]:
            for s in e.senses:
                if s.skip:
                    c[f"skipped:{s.skip}"] += 1
                    continue
                c["senses"] += 1
                if s.id in linked:
                    c["linked"] += 1
                    continue
                row = {"sense": s.id, "word": s.word, "pos": s.pos, "gloss": s.gloss[:300]}
                if s.gl != "en":
                    row["gl"] = s.gl
                if s.src != "wiktionary":
                    row["src"] = s.src
                if s.id in candidates:
                    row["reason"] = "ambiguous"
                    row["candidates"] = sorted(candidates[s.id])[:5]
                    c["queue:ambiguous"] += 1
                else:
                    row["reason"] = "no-table" if lang == "en" else "no-translation"
                    c[f"queue:{row['reason']}"] += 1
                queue[lang].append(row)
        c["links"] = len(links[lang])
        c["word-links"] = sum(1 for r in links[lang] if r["sense"].endswith("|" + WORD_LEVEL))
        c.update(f"method:{r['method']}" for r in links[lang])
        coverage[lang] = dict(sorted(c.items()))
    langs_per_concept = Counter()
    members = defaultdict(set)
    for row in best.values():
        members[row["concept"]].add(row["sense"].split(":", 1)[0])
    for cpt in concepts:
        langs_per_concept[len(members[cpt["id"]] | {"en"})] += 1
    stats_out = {
        "coverage": coverage,
        "concepts": len(concepts),
        "concepts_by_languages": {str(k): v for k, v in sorted(langs_per_concept.items())},
        "translation_items": {k: v for k, v in sorted(stats.items()) if k.startswith("items")},
    }
    stats_out.update(group_stats)
    stats_out["new_words"] = {lang: {"entries": len(new_entries[lang]), "senses": sum(len(e.senses) for e in new_entries[lang]),
                                     "by_source": dict(sorted(Counter(e.src for e in new_entries[lang]).items()))} for lang in LANGS}
    for lang in LANGS:
        links[lang].sort(key=lambda r: (r["sense"], r["concept"]))
        queue[lang].sort(key=lambda r: r["sense"])
    concepts.sort(key=lambda c: c["id"])
    return Result(concepts, links, queue, stats_out)


def _write(rows: list[dict], path_base: Path) -> list[dict]:
    """Write rows as <base>-001.jsonl, -002 ... each under SHARD_BYTES."""
    path_base.parent.mkdir(parents=True, exist_ok=True)
    for old in path_base.parent.glob(f"{path_base.name}-*.jsonl"):
        old.unlink()
    files, n, size, f = [], 0, 0, None
    for r in rows:
        line = json.dumps(r, ensure_ascii=False, separators=(",", ":")) + "\n"
        b = len(line.encode("utf-8"))
        if f is None or size + b > SHARD_BYTES:
            if f:
                f.close()
                files.append({"name": Path(f.name).name, "bytes": size, "rows": count})
            n += 1
            f = path_base.with_name(f"{path_base.name}-{n:03d}.jsonl").open("w", encoding="utf-8", newline="\n")
            size, count = 0, 0
        f.write(line)
        size += b
        count += 1
    if f:
        f.close()
        files.append({"name": Path(f.name).name, "bytes": size, "rows": count})
    return files


def write(result: Result, out_dir: Path = OUT, wikt_dir: Path = WIKT) -> dict:
    files = {"concepts": _write(result.concepts, out_dir / "concepts")}
    for lang in LANGS:
        files[f"{lang}/links"] = _write(result.links[lang], out_dir / lang / "links")
        files[f"{lang}/queue"] = _write(result.queue[lang], out_dir / lang / "queue")
    sources = {}
    for lang in LANGS:
        m = wikt_dir / lang / "meta.json"
        if m.exists():
            sources[lang] = json.loads(m.read_text(encoding="utf-8")).get("source")
    meta = {
        "source": "Wiktionary via kaikki.org (data/wiktionary/), the open wordnets (data/wordnet/), Wikidata lexemes and the Italian Wiktionary (data/sources/)",
        "wiktionary_files": sources,
        "license": "CC BY-SA 4.0 and GFDL (Wiktionary contributors); wordnets: see data/wordnet/README.md; Wikidata: CC0",
        "confidence": CONFIDENCE,
        "wordnet_agrees": WORDNET_AGREES,
        "source_penalty": SOURCE_PENALTY,
        "form_penalty": FORM_PENALTY,
        **result.stats,
        "files": files,
    }
    (out_dir / "meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
    return meta


def run(wikt_dir: Path = WIKT, out_dir: Path = OUT, wn_dir: Path | None = None, src_dir: Path | None = None) -> dict:
    from . import sources, wordnet
    rows = {lang: read_lang(lang, wikt_dir) for lang in LANGS}
    extra = {lang: list(sources.read_all(lang, src_dir or sources.OUT)) for lang in LANGS}
    result = link(rows, wordnet.read(wn_dir or wordnet.OUT), extra)
    return write(result, out_dir, wikt_dir)


def read(kind: str, lang: str | None = None, out_dir: Path = OUT) -> Iterable[dict]:
    """Rows of concepts (lang None), links or queue for one language."""
    d = out_dir if lang is None else out_dir / lang
    for p in sorted(d.glob(f"{kind}-*.jsonl")):
        with p.open(encoding="utf-8") as f:
            for raw in f:
                if raw.strip():
                    yield json.loads(raw)


def summary(meta: dict) -> str:
    lines = ["Senses linked across languages from Wiktionary, NorthEuraLex, the open wordnets, Wikidata and the Italian Wiktionary:"]
    for lang, c in meta["coverage"].items():
        total = c.get("senses", 0)
        lk = c.get("linked", 0)
        q = sum(v for k, v in c.items() if k.startswith("queue:"))
        lines.append(f"  {lang}: {lk:,} of {total:,} meanings linked ({lk / max(total, 1):.0%}), {q:,} in the review queue")
    lines.append(f"  {meta['concepts']:,} concepts; by number of languages: {meta['concepts_by_languages']}")
    return "\n".join(lines)


if __name__ == "__main__":
    print(summary(run()), file=sys.stderr)
