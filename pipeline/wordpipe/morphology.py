"""Arabic roots and patterns (أوزان) from CAMeL Lab's Camel Morph MSA database.

Camel Morph MSA v1.0 (New York University Abu Dhabi, 2024, CC BY 4.0; Khairallah et al. 2024) names the
root of every word that has one, says which words have none (borrowed words and most names), and gives
each word's pattern under its sound changes: قال is فَعَل and صلاة is فَعَلَة. Only the word, its root,
its pattern and its part of speech are kept.

    python -m wordpipe refresh-morphology    # downloads the database, writes data/morphology/ar.jsonl

data/morphology/ar.jsonl, one lemma a line:
    w     the lemma without vowels (the search key)
    v     the lemma with vowels
    root  its root, letters with spaces ("ن ط ح"), as Wiktionary writes roots
    pat   its pattern with ف ع ل for the root letters ("فاعِلَة"); absent when it can't be read
    pos   the database's part of speech (noun, verb, adj, noun_prop, adv…)

data/morphology/ar-rootless.jsonl: the words the database says have no root (w, v, pos), names left out.

data/morphology/ar-shapes.jsonl: how each pattern looks once the root's weak letters have changed (فاعِل is
"1ائِ3" in قائِم): the shape with digits for the root's letters that show, how many letters the root has, whether
its words are verbs, and how many words have it. roots.py reads a word's root from these.
"""

from __future__ import annotations

import hashlib
import json
import re
import urllib.request
from collections import Counter, defaultdict
from pathlib import Path

from .data import DATA, REPO

DB_URL = ("https://raw.githubusercontent.com/CAMeL-Lab/camel_morph/main/official_releases/"
          "lrec-coling2024_release/databases/camel-morph-msa/camel_morph_msa_v1.0.db")
DB_SHA256 = "110e03baa282874062d076e23d9671e985b6f76520b891d58cba4e55de0b8f60"
SOURCE = "Camel Morph MSA v1.0 © 2024 New York University Abu Dhabi, CC BY 4.0 (roots and patterns only)"

DIAC = re.compile("[\u064B-\u0652\u0670\u0640]")
RADICALS = {"1": "ف", "2": "ع", "3": "ل", "4": "ل"}
HAMZA = "ءأإآؤئ"
# The database's mark for a word with no root.
NO_ROOT = "NTWS"
# A shape fewer words have than this is left out: too rare to read a root from.
MIN_SHAPE = 3


def bare(text: str) -> str:
    """Without vowel marks, and with the plain alif for its hamza and wasla forms."""
    return DIAC.sub("", text).translate(str.maketrans({"أ": "ا", "إ": "ا", "آ": "ا", "ٱ": "ا"}))


def fetch(cache: Path = REPO / "build" / "camel") -> Path:
    """The database file (85 MB), downloaded once into build/ and checked to be the release this was written for."""
    db = cache / "camel_morph_msa_v1.0.db"
    if db.exists():
        return db
    cache.mkdir(parents=True, exist_ok=True)
    with urllib.request.urlopen(DB_URL, timeout=120) as r:
        raw = r.read()
    if hashlib.sha256(raw).hexdigest() != DB_SHA256:
        raise ValueError("The Camel Morph database is not the release this was written for; check it before using it.")
    db.write_bytes(raw)
    return db


def letters_of(root: str) -> list[str] | None:
    """The root's letters as Wiktionary writes them (every hamza ء), or None when it isn't one of three or four letters."""
    letters = ["ء" if x in HAMZA else x for x in root.split(".")]
    ok = 3 <= len(letters) <= 4 and all(re.fullmatch("[ء-ي]", x) for x in letters)
    return letters if ok else None


def _pattern(lemma: str, stems: dict[str, str], n: int) -> str | None:
    """The lemma's pattern: that of the longest stem it starts with. "+" joins what the lemma adds to the
    stem (شَجَر, "1َ2َ3+َة"); a stem that only takes something away ("-") is a plural's."""
    for stem in sorted(stems, key=lambda s: (-len(s), s)):
        pat = stems[stem]
        if not lemma.startswith(stem) or "-" in pat or (stem != lemma and "+" not in pat):
            continue
        # Each of the root's letters has to stand in it, or it isn't this root's pattern.
        if set(re.findall("[0-9]", pat)) != {str(k + 1) for k in range(n)}:
            continue
        pat = "".join(RADICALS.get(ch, ch) for ch in pat.replace("+", ""))
        # The database leaves out the vowel of Form V's doubled letter: تَفَعَّل.
        return re.sub("\u0651(?=[فعل])", "\u0651\u064E", pat)
    return None


def _shape(lemma: str, shapes: dict[str, str]) -> str | None:
    """How the lemma itself looks, the root's letters as digits: the shape of its longest stem and what follows it."""
    stem = max((s for s in shapes if lemma.startswith(s)), key=len, default=None)
    return None if stem is None else shapes[stem] + lemma[len(stem):]


def read_db(path: Path) -> tuple[list[dict], list[dict], list[dict]]:
    """One row per lemma that has a root (its root, part of speech and pattern), the lemmas that have none, and
    the shapes the words with a root have."""
    lexes: dict[tuple, dict[str, str]] = {}
    looks: dict[tuple, dict[str, str]] = defaultdict(dict)
    on = False
    with open(path, encoding="utf-8") as f:
        for line in f:
            if line.startswith("###"):
                on = line.startswith("###STEMS###")
                continue
            parts = line.rstrip("\n").split("\t")
            if not on or line.startswith(";") or len(parts) < 3:
                continue
            feat = dict(x.split(":", 1) for x in parts[2].split(" ") if ":" in x)
            # "wiki" is the database's list of people, places and organizations.
            if feat.get("source") != "lex" or not feat.get("lex") or not feat.get("root"):
                continue
            stems = lexes.setdefault((feat["lex"], feat["root"], feat.get("pos")), {})
            if feat.get("diac") and feat.get("pattern_abstract"):
                stems.setdefault(feat["diac"], feat["pattern_abstract"])
            if feat.get("diac") and feat.get("pattern"):
                looks[(feat["lex"], feat["root"], feat.get("pos"))].setdefault(feat["diac"], feat["pattern"])
    rows: dict[tuple, dict] = {}
    none: dict[tuple, dict] = {}
    shapes: Counter = Counter()
    seen: set[tuple] = set()
    for (lex, root, pos), stems in lexes.items():
        # A verb's lemma can carry its stem vowel after a hyphen ("كَتَب-ُ"): the word is before it.
        v = lex.rsplit("_", 1)[0].split("-")[0]
        if root == NO_ROOT:
            if v and pos != "noun_prop":
                none.setdefault((v, pos), {"w": bare(v), "v": v, "pos": pos})
            continue
        letters = letters_of(root)
        if not v or not letters:
            continue
        row = {"w": bare(v), "v": v, "root": " ".join(letters), "pos": pos}
        pat = _pattern(v, stems, len(letters))
        if pat:
            row["pat"] = pat
        shape = _shape(v, looks[(lex, root, pos)])
        if shape and (row["v"], row["root"], row["pos"]) not in seen:
            seen.add((row["v"], row["root"], row["pos"]))
            shapes[(shape, len(letters), pos == "verb")] += pos != "noun_prop"
        kept = rows.setdefault((row["w"], row["v"], row["root"], row["pos"]), row)
        if pat:
            kept.setdefault("pat", pat)
    # A word given both ways (قُحْوان) keeps its root.
    rooted = {(r["v"], r["pos"]) for r in rows.values()}
    by = lambda r: (r["w"], r["v"], r["pos"] or "")  # noqa: E731
    return (sorted(rows.values(), key=lambda r: (*by(r), r["root"])),
            sorted((r for k, r in none.items() if k not in rooted), key=by),
            [{"shape": sh, "letters": n, "verb": verb, "words": c} for (sh, n, verb), c in
             sorted(shapes.items(), key=lambda x: (-x[1], x[0])) if c >= MIN_SHAPE])


def refresh(data_dir: Path = DATA, db: Path | None = None) -> int:
    rows, rootless, shapes = read_db(db or fetch())
    out = data_dir / "morphology"
    out.mkdir(parents=True, exist_ok=True)
    for name, some in (("ar.jsonl", rows), ("ar-rootless.jsonl", rootless), ("ar-shapes.jsonl", shapes)):
        with open(out / name, "w", encoding="utf-8") as f:
            for r in some:
                f.write(json.dumps(r, ensure_ascii=False) + "\n")
    return len(rows)


def load(data_dir: Path = DATA) -> list[dict]:
    path = data_dir / "morphology" / "ar.jsonl"
    if not path.exists():
        return []
    with open(path, encoding="utf-8") as f:
        return [json.loads(x) for x in f if x.strip()]


def write_unmeaned(data_dir: Path = DATA) -> int:
    """The analyzer's words that have no meaning in the dictionary data: the AI review's input for
    giving them meanings. One a line: w, v, root, pat, pos (the analyzer's own glosses are not used)."""
    from .linking import make_entries
    have: set[str] = set()
    for path in sorted((data_dir / "wiktionary" / "ar").glob("*.jsonl")):
        with open(path, encoding="utf-8") as f:
            entries, _ = make_entries(map(json.loads, f), "ar")
        # "Alternative spelling of" is no meaning: the app leaves such senses out.
        have.update(bare(e.word) for e in entries if any(not s.skip for s in e.senses))
    for path in sorted((data_dir / "ar").glob("entries*.jsonl")):
        with open(path, encoding="utf-8") as f:
            for line in f:
                if line.strip():
                    have.add(bare(json.loads(line)["lemma"]))
    # A word with no entry of its own can still have meanings in the app, from the translations other
    # words' entries list, less the ones the review rejected (publish.collect leaves those out too).
    rejected: set[tuple[str, str]] = set()
    for path in sorted((data_dir / "ai" / "rejected").glob("ar-*.jsonl")):
        with open(path, encoding="utf-8") as f:
            rejected.update((r["sense"], r["concept"]) for r in map(json.loads, filter(str.strip, f)))
    for path in sorted((data_dir / "linked" / "ar").glob("links-*.jsonl")):
        with open(path, encoding="utf-8") as f:
            for line in f:
                r = json.loads(line)
                if (r.get("sense"), r["concept"]) not in rejected:
                    have.add(bare(r["word"]))
    rows = [r for r in load(data_dir) if r["w"] not in have and r["pos"] != "noun_prop"]
    with open(data_dir / "morphology" / "ar-unmeaned.jsonl", "w", encoding="utf-8") as f:
        for r in rows:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")
    return len(rows)
