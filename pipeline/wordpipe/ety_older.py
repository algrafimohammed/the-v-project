"""Meanings of the older forms in the etymology trees, and the earlier steps of forms whose
trees stop short, from Wiktionary's own entries for those forms.

Section 11 keeps etymology to what a dictionary records. A tree in data/etymology/<lang>/
names older forms (Old French "çucre", Proto-Germanic "*bakaną") but rarely what they meant,
and it stops where the word's own entry stops. Wiktionary has entries for many of those older
forms too, with their meanings and their own etymologies. This reads kaikki.org's extracts of
those entries (one file per language, e.g. kaikki.org-dictionary-OldFrench.jsonl) and keeps,
for each form a tree names:

  l    language code, t  the form exactly as the trees write it
  g    up to three meanings, the first gloss of each sense
  f    1 when the only thing recorded is what form it is ("plural of مَخْزَن")
  e    the form's own steps back, when some tree ends at it (same shape as the trees)

A form with no entry is left out, and the app says "No meaning found" for it. Nothing is guessed:
the entry must be written the same way as far as both show it (Latin mālum "apple" is not malum
"evil"), and when one writing has several entries (uncia "a twelfth", uncia "lynx") the gloss a tree
gives decides; without one, each entry gives a meaning and none gives the steps back.
Forms the newly found steps bring in are looked up too, a few rounds deep.
"""
from __future__ import annotations

import gzip
import json
import re
import unicodedata
from pathlib import Path
from typing import Iterable, Iterator

from .data import DATA
from .etymology import MARKS, _chain_steps, _drop_empty, _known_langs, _tree_steps, read_lang, tidy_steps, walk_forms
from .normalize import plain, shorten
from .wiktionary import LICENSE

OUT = DATA / "etymology" / "older"
APP_LANGS = ("ar", "en", "it", "fa")
MAX_G = 3
ROUNDS = 4
SHARD = 40_000_000
LANG_CODE = re.compile(r'"lang_code": "([^"]+)"')


def bare(t: str) -> str:
    return unicodedata.normalize("NFC", (t or "").strip().lstrip("*").strip())


def _nomarks(t: str) -> str:
    """Without accents and vowel marks, for matching only: Wiktionary links "*bakaną" to the page "bakaną"."""
    t = MARKS.sub("", t)
    return unicodedata.normalize("NFC", "".join(c for c in unicodedata.normalize("NFD", t) if unicodedata.category(c) != "Mn"))


def keys(t: str) -> set[str]:
    b = bare(t)
    return {k for k in (b, MARKS.sub("", b), _nomarks(b)) if k}


BREVE = "\u0306"


def _marks(t: str) -> tuple[str, frozenset]:
    """The bare letters, and which letter carries which mark. A breve only says what no mark says too."""
    letters, marks = [], set()
    for c in unicodedata.normalize("NFD", bare(t)):
        if unicodedata.category(c) == "Mn" or MARKS.match(c):
            if c != BREVE:
                marks.add((len(letters), c))
        else:
            letters.append(c)
    return "".join(letters), frozenset(marks)


def match(t: str, row: dict) -> int:
    """How surely an entry is the form a tree writes: 3 the same writing, 2 the tree leaves marks out,
    1 the entry never shows its marks, 0 another word."""
    canon = [fm.get("form") or "" for fm in row.get("forms") or [] if "canonical" in (fm.get("tags") or [])]
    letters, mine = _marks(t)
    best = 0
    for w in canon:
        l2, theirs = _marks(w)
        if l2 == letters:
            best = max(best, 3 if mine == theirs else 2 if mine < theirs else 0)
    if not canon:
        l2, theirs = _marks(row.get("word") or "")
        if l2 == letters:
            best = 3 if mine == theirs else 2 if mine < theirs else 1 if theirs < mine else 0
    elif not best and _marks(row.get("word") or "") == (letters, mine):
        # The page itself is written so, though its headword adds marks of another kind.
        best = 2
    return best


_WORD = re.compile(r"[^\W\d_]{3,}")


def _words(row: dict) -> set[str]:
    return {w.lower() for g in row["g"] for w in _WORD.findall(g)}


def choose(rows: list[dict], glosses: set[str]) -> tuple[list[dict], bool]:
    """The rows that are the form a tree means, and whether that is sure. Rows are parts of entries: those with
    the same etymology belong together."""
    said = {w.lower() for g in glosses for w in _WORD.findall(g)}
    best = max(r["m"] for r in rows)
    if best == 3 and said and not any(said & _words(r) for r in rows if r["m"] == 3) and any(said & _words(r) for r in rows if r["m"] == 2):
        # A tree that leaves marks out can write one word just as another is written: "uncia", the twelfth
        # part, is the entry ūncia, though a leopard's name has none to leave out.
        best = 2
    rows = [r for r in rows if r["m"] == best]
    if any(r["g"] for r in rows):
        rows = [r for r in rows if r["g"]] + [r for r in rows if not r["g"]]
    groups: dict[str, list[dict]] = {}
    for r in rows:
        groups.setdefault(r["y"], []).append(r)
    real = {y: rs for y, rs in groups.items() if any(r["g"] for r in rs)} or groups
    if len(real) == 1:
        return next(iter(real.values())), True
    score = {y: len(said & set().union(*map(_words, rs))) for y, rs in real.items()}
    top = max(score.values())
    if top and sum(v == top for v in score.values()) == 1:
        return real[next(y for y, v in score.items() if v == top)], True
    # One meaning of each, turn by turn.
    turns = [[g for r in rs for g in r["g"]] for rs in real.values()]
    mixed = [g for i in range(MAX_G) for t in turns for g in t[i:i + 1]]
    return [{**rows[0], "g": mixed, "e": []}], False


def tree_forms(data_dir: Path = DATA, langs: Iterable[str] = APP_LANGS, said: dict[tuple[str, str], set[str]] | None = None) \
        -> tuple[set[tuple[str, str]], set[tuple[str, str]]]:
    """Every (language, form) the trees name, and those some tree ends at; `said` gathers the glosses trees give them."""
    forms: set[tuple[str, str]] = set()
    leaves: set[tuple[str, str]] = set()
    for lang in langs:
        for r in read_lang(lang, data_dir):
            for n in walk_forms(r["e"]):
                if n.get("t"):
                    forms.add((n["l"], n["t"]))
                    if said is not None and n.get("g"):
                        said.setdefault((n["l"], n["t"]), set()).add(n["g"])
                    if not n.get("e"):
                        leaves.add((n["l"], n["t"]))
    return forms, leaves


def _open(p: str):
    return gzip.open(p, "rt", encoding="utf-8") if p.endswith(".gz") else open(p, encoding="utf-8")


def _clean(steps: list[dict]) -> list[dict]:
    """Forms the dictionary left without a written form carry nothing to show: cut the chain there."""
    out = []
    for s in steps:
        ns = [n for n in s["n"] if n.get("t")]
        for n in ns:
            if n.get("e"):
                n["e"] = _clean(n["e"])
        if ns:
            out.append({**s, "n": ns})
    _drop_empty(out)
    return out


def read_entry(row: dict) -> tuple[list[str], bool, list[dict], dict[str, str]]:
    """One kaikki row -> its meanings, whether they only say what form it is, its steps back, language names."""
    gl: list[str] = []
    of: list[str] = []
    for s in row.get("senses") or []:
        # A meaning under a heading ("in a bad sense") comes last, after the headings above it.
        g = next(reversed(s.get("glosses") or []), None)
        if not g:
            continue
        g = shorten(plain(g))
        (of if s.get("form_of") or s.get("alt_of") else gl).append(g)
    names: dict[str, str] = {}
    got = _tree_steps(row)
    if got:
        steps, names = got
    else:
        steps = _chain_steps(row)
    if row.get("lang_code") and row.get("lang"):
        names.setdefault(row["lang_code"], row["lang"])
    return gl or of, not gl and bool(of), _clean(tidy_steps(steps, _known_langs())), names


def scan(paths: list[str], want: dict[tuple[str, str], set[str]], langs_of: dict[str, set[str]] | None = None) -> Iterator[tuple[str, dict]]:
    """(the tree's own form, row) for every row whose word or canonical form matches a wanted form."""
    want_langs = {l for l, _ in want}
    for p in paths:
        if langs_of is not None and p in langs_of and not (langs_of[p] & want_langs):
            continue
        seen_langs = set()
        with _open(p) as f:
            for raw in f:
                # Cheap test first: most rows are of a language nothing asks for. A row names other
                # languages too (its descendants), so this only rules rows out.
                codes = set(LANG_CODE.findall(raw))
                seen_langs |= codes
                if not codes & want_langs:
                    continue
                row = json.loads(raw)
                l = row.get("lang_code")
                if l not in want_langs:
                    continue
                ks = keys(row.get("word") or "")
                for fm in row.get("forms") or []:
                    if "canonical" in (fm.get("tags") or []):
                        ks |= keys(fm.get("form") or "")
                hit: set[str] = set()
                for k in ks:
                    hit |= want.get((l, k), set())
                for t in hit:
                    yield t, row
        if langs_of is not None:
            langs_of[p] = seen_langs


def collect(paths: list[str], data_dir: Path = DATA, rounds: int = ROUNDS) -> tuple[dict[tuple[str, str], dict], dict[str, str]]:
    said: dict[tuple[str, str], set[str]] = {}
    forms, leaves = tree_forms(data_dir, said=said)
    # The app's own languages: their words have their own trees and meanings in the app's data.
    todo = {f for f in forms if f[0] not in APP_LANGS}
    leaves = {f for f in leaves if f[0] not in APP_LANGS}
    out: dict[tuple[str, str], dict] = {}
    names: dict[str, str] = {}
    langs_of: dict[str, set[str]] = {}
    for _ in range(rounds):
        if not todo:
            break
        want: dict[tuple[str, str], set[str]] = {}
        for l, t in todo:
            for k in keys(t):
                want.setdefault((l, k), set()).add(t)
        found: dict[tuple[str, str], list[dict]] = {}
        for t, row in scan(paths, want, langs_of):
            m = match(t, row)
            if not m:
                continue
            l = row["lang_code"]
            gl, of, steps, nm = read_entry(row)
            for k, v in nm.items():
                names.setdefault(k, v)
            found.setdefault((l, t), []).append({"m": m, "y": str(row.get("etymology_number") or row.get("etymology_text") or ""),
                                                 "g": [] if of else gl, "of": gl if of else [], "e": steps})
        new: set[tuple[str, str]] = set()
        for key, rs in found.items():
            rs, sure = choose(rs, said.get(key, set()))
            rec: dict = {"l": key[0], "t": key[1]}
            g = list(dict.fromkeys(x for r in rs for x in r["g"]))
            of = list(dict.fromkeys(x for r in rs for x in r["of"]))
            if g:
                rec["g"] = g[:MAX_G]
            elif of:
                rec["g"] = of[:1]
                rec["f"] = 1
            steps = next((r["e"] for r in rs if r["e"]), []) if sure else []
            if key in leaves and steps:
                rec["e"] = steps
                for n in walk_forms(steps):
                    k2 = (n["l"], n["t"])
                    if not n.get("t") or k2[0] in APP_LANGS:
                        continue
                    if n.get("g"):
                        said.setdefault(k2, set()).add(n["g"])
                    if k2 not in out and k2 not in found:
                        new.add(k2)
                        if not n.get("e"):
                            leaves.add(k2)
            if len(rec) > 2:
                out[key] = rec
        todo = new
    return out, names


def write(rows: dict[tuple[str, str], dict], names: dict[str, str], sources: list[str], out_dir: Path = OUT) -> dict:
    out_dir.mkdir(parents=True, exist_ok=True)
    for p in out_dir.glob("older-*.jsonl"):
        p.unlink()
    files = []
    buf: list[str] = []
    size = 0

    def flush():
        nonlocal buf, size
        if buf:
            name = f"older-{len(files) + 1:03d}.jsonl"
            (out_dir / name).write_text("".join(buf), encoding="utf-8", newline="\n")
            files.append({"name": name, "bytes": size})
            buf, size = [], 0

    for key in sorted(rows):
        line = json.dumps(rows[key], ensure_ascii=False, separators=(",", ":")) + "\n"
        n = len(line.encode("utf-8"))
        if size + n > SHARD:
            flush()
        buf.append(line)
        size += n
    flush()
    meta = {"source": sources, "license": LICENSE, "forms": len(rows),
            "with_meanings": sum(1 for r in rows.values() if r.get("g") and not r.get("f")),
            "with_steps": sum(1 for r in rows.values() if r.get("e")),
            "names": dict(sorted(names.items())), "files": files}
    (out_dir / "meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
    return meta


def read_older(data_dir: Path = DATA) -> dict[str, dict]:
    """formKey -> row, for publishing."""
    from .etymology import form_key
    d = data_dir / "etymology" / "older"
    out: dict[str, dict] = {}
    for p in sorted(d.glob("older-*.jsonl")):
        with p.open(encoding="utf-8") as f:
            for raw in f:
                if raw.strip():
                    r = json.loads(raw)
                    out[form_key(r["l"], r["t"])] = r
    return out


def older_names(data_dir: Path = DATA) -> dict[str, str]:
    p = data_dir / "etymology" / "older" / "meta.json"
    return json.loads(p.read_text(encoding="utf-8")).get("names", {}) if p.exists() else {}
