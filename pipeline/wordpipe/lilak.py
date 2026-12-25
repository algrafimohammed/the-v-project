"""Persian word forms from Lilak (Mostafa Sedaghat Joo, Apache 2.0), in data/sources/lilak/fa/.

Lilak is a Persian spell-checking dictionary: a lexicon of about 44,000 Persian words with
their parts of speech, the suffix lists of a Hunspell affix file, and rules that say which
suffixes each word takes (by its part of speech and how it ends). It also lists about 50,000
inflected verb forms.

We read Lilak's lexicon and its affix file as data (Lilak's own script is not run), and apply
its rules for which suffixes a word takes, keeping the forms people meet in running text:
plurals (-ها, -های, -هایی), the indefinite and ezafe forms, the
possessive endings, and for adjectives the comparative and superlative (-تر, -ترین). Inflected
verb forms are tied to their infinitive when they are built on its past stem (رفتم, نرفتند,
می‌رفتیم → رفتن) and that infinitive is a Persian verb the dictionaries already have.

The output rows have no meanings: they add forms (so search and example matching find a word
from any of its forms), a part of speech, and words to rank by frequency.
"""
from __future__ import annotations

import re
import tempfile
import urllib.request
from collections import defaultdict
from pathlib import Path

from . import sources
from .normalize import clean_persian

COMMIT = "4f1f426113e764ea099865232fd5e0fa34563c60"
BASE = f"https://raw.githubusercontent.com/b00f/lilak/{COMMIT}/src/data/"
ZWNJ = "\u200c"
DETACHED = tuple("وادذرزژء")
POS = {"noun_singular": "noun", "noun_plural": "noun", "adjective": "adj", "adverb": "adv", "numeral": "num",
       "pronoun": "pron", "adposition": "prep", "conjunction": "conj", "interjection": "intj",
       "adjective_comparative": "adj", "adjective_superlative": "adj"}
MAX_FORMS = 40
# The flags whose suffixes we keep (see the module notes); the copula endings (-م, -ی, -ست, ...
# as "I am", "you are") and the بی‌ prefix, which makes new words, are left out.
# Lilak's -ان plural (flag sj) is left out too: a spell checker may accept it on any noun
# (کتابان), but most nouns never take it.
KEEP = {"sa", "sb", "sc", "sd", "se", "sg", "sh", "sk", "sl", "sm", "sn", "sv", "st", "su"}
VERB_PREFIX = ("نمی" + ZWNJ, "همی" + ZWNJ, "می" + ZWNJ, "نمی", "می", "ن", "ب")
VERB_END = ("ه" + ZWNJ + "ایم", "ه" + ZWNJ + "اید", "ه" + ZWNJ + "اند", "ه" + ZWNJ + "ام", "ه" + ZWNJ + "ای",
            "ه" + ZWNJ + "است", "یم", "ید", "ند", "م", "ی", "ه", "")


def _get(name: str, dest: Path) -> Path:
    p = dest / name
    if not p.exists():
        with urllib.request.urlopen(BASE + name, timeout=300) as r, p.open("wb") as f:
            f.write(r.read())
    return p


def read_affixes(path: Path) -> dict[str, list[str]]:
    """Hunspell SFX lines with no stripping and no condition: flag -> suffixes."""
    out: dict[str, list[str]] = defaultdict(list)
    for line in path.read_text(encoding="utf-8").splitlines():
        parts = line.split()
        if len(parts) >= 5 and parts[0] == "SFX" and parts[2] == "0" and parts[4] == ".":
            out[parts[1]].append(parts[3].split("/", 1)[0])
    return out


def kam_dandane(word: str) -> bool:
    """Lilak's test for a word short enough ("few teeth") that ها may join it without ZWNJ."""
    for sep in "ادطظل" + ZWNJ + "وذرزژءکگة":
        if sep in word:
            word = word.split(sep)[1]
    teeth = 0
    for i, c in enumerate(word):
        if c in "بپتثصض":
            teeth += 1
        if c in "سش":
            teeth += 3
        if c in "ین" and i + 1 < len(word) and word[i + 1] != ZWNJ:
            teeth += 1
    return teeth < 5


def flags(word: str, pos: str, vowel: bool, aah: bool) -> str:
    """Lilak's choice of suffix flags for a noun or adjective (from its lilak.py)."""
    k = kam_dandane(word)
    if pos == "noun_singular":
        if word.endswith("ه"):
            if aah:
                return "sa sr sg sh si sl" + (" sd se sf" if k else "")
            if vowel:
                return "sc sp sg sh si sm sk"
            return "sc sp sg sh si sl"
        if word.endswith("و"):
            return "sb sa sq sd se sf sv sn" if vowel else "sa sr sd se sf sl"
        if word.endswith("ی"):
            return "sc sp sg sh si sm sj" + (" sd se sf" if k else "")
        if word.endswith("ا"):
            return "sb sq sd se sf sv sn"
        if word.endswith(DETACHED):
            return "sa so sd se sf sl sj"
        if word.endswith(("ط", "ظ")):
            return "sa so sg sh si sl sj"
        return "sa so sg sh si sl sj" + (" sd se sf" if k else "")
    if pos == "noun_plural":
        if word.endswith("ه"):
            return "sc sp sk sm" if vowel and not aah else ""
        if word.endswith("ی"):
            return "sc sp sm"
        if word.endswith("ا"):
            return "sb sq sv sn"
        return "sa so sl"
    if pos == "adjective":
        if word.endswith("ه"):
            if aah:
                return "sa sr sl sg si st su"
            return "sc sp sk sg si su" if vowel else "sc sp sl sg si su"
        if word.endswith("و"):
            return "sb sq sv sn sd sf st" if vowel else "sa sr sl sd sf st sj"
        if word.endswith("ی"):
            return "sc sp sm sg si su" + (" sd sf" if k else "")
        if word.endswith("ا"):
            return "sb sq sv sn sd sf st"
        if word.endswith(DETACHED):
            return "sa so sl sd sf st"
        return "sa so sl sg si su" + (" sd sf st" if k else "")
    return ""


def trim(source_dir: Path | None = None, known_verbs: set[str] | None = None) -> dict:
    with tempfile.TemporaryDirectory(prefix="lilak-") as tmp:
        base = Path(source_dir) if source_dir else Path(tmp)
        lexicon = _get("lexicon", base).read_text(encoding="utf-8").splitlines()
        sfx = read_affixes(_get("affixes", base))
    if known_verbs is None:
        from .sources import read
        from .wiktionary import read_lang
        known_verbs = {r["w"] for r in list(read_lang("fa")) + list(read("wikidata", "fa")) if r.get("pos") == "verb"}
    rows: dict[tuple[str, str], dict] = {}
    verb_forms: dict[str, list[str]] = defaultdict(list)
    for line in lexicon:
        if line.startswith("#") or not line.strip():
            continue
        parts = line.split(",")
        word = clean_persian(parts[0].strip())
        tag = parts[1].strip() if len(parts) > 1 else ""
        if not word or " " in word:
            continue
        if tag == "verb":
            inf = infinitive_of(word, known_verbs)
            if inf and word != inf:
                verb_forms[inf].append(word)
            continue
        pos = POS.get(tag)
        if not pos:
            continue
        vowel = len(parts) > 3 and parts[3].strip() == "1"
        aah = len(parts) > 4 and parts[4].strip() == "1"
        forms = []
        for flag in flags(word, tag, vowel, aah).split():
            if flag in KEEP:
                forms += [word + s for s in sfx.get(flag, [])]
        row = rows.setdefault((word, pos), {"w": word, "pos": pos, "src": "lilak"})
        merged = list(dict.fromkeys(row.get("forms", []) + [f for f in forms if f != word]))
        if merged:
            row["forms"] = sorted(merged, key=len)[:MAX_FORMS]  # shortest (plain plurals) first
    for inf, forms in verb_forms.items():
        row = rows.setdefault((inf, "verb"), {"w": inf, "pos": "verb", "src": "lilak"})
        row["forms"] = sorted(dict.fromkeys(forms), key=len)[:MAX_FORMS]
    rs = list(rows.values())
    meta = {"url": BASE, "words": len({r["w"] for r in rs}), "with_forms": sum(1 for r in rs if r.get("forms")),
            "verbs_with_forms": len(verb_forms), "forms": sum(len(r.get("forms", [])) for r in rs)}
    return sources.write(rs, "lilak", "fa", meta)


def infinitive_of(form: str, known_verbs: set[str]) -> str | None:
    """The infinitive a verb form is built on, when its past stem plus ن is a known verb."""
    for pre in VERB_PREFIX + ("",):
        if pre and not form.startswith(pre):
            continue
        rest = form[len(pre):]
        for end in VERB_END:
            if end and not rest.endswith(end):
                continue
            stem = rest[: len(rest) - len(end)] if end else rest
            if len(stem) >= 2 and stem + "ن" in known_verbs:
                return stem + "ن"
    return None
