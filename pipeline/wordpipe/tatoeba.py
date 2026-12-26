"""Example sentences from Tatoeba, matched to words, in data/examples/<lang>/.

Tatoeba (https://tatoeba.org) is a collection of sentences and their translations written by
volunteers, released under CC BY 2.0 FR (some under CC0). For each word of the dictionaries
we keep up to MAX_PER_WORD sentences that use it (or one of its forms), preferring sentences
that have a translation into another app language and are of a readable length. These files
are the separate, on-demand example layer the plan calls for: the app downloads them only when
someone opens examples.

One line per word in examples-NNN.jsonl:
  {"w": "occhio", "ex": [{"id": 12345, "t": "Ho qualcosa nell'occhio.",
                          "tr": {"en": {"id": 678, "t": "I have something in my eye."}}}]}
Each sentence keeps its Tatoeba id, so it can be credited and linked back
(https://tatoeba.org/sentences/show/<id>).

Downloads come from https://downloads.tatoeba.org/exports/per_language/ into a temporary
folder and are deleted afterwards.
"""
from __future__ import annotations

import bz2
import json
import re
import tempfile
import urllib.request
from collections import defaultdict
from pathlib import Path

from . import LANGS
from .data import DATA
from .normalize import clean_arabic, clean_persian, search_key

OUT = DATA / "examples"
SHARD_BYTES = 45_000_000
MAX_PER_WORD = 3
CODE = {"ar": "ara", "en": "eng", "it": "ita", "fa": "pes"}
BASE = "https://downloads.tatoeba.org/exports/per_language/"
LICENSE = "CC BY 2.0 FR (Tatoeba contributors); some sentences CC0 1.0"
FIX = {"ar": clean_arabic, "fa": clean_persian, "en": lambda s: s, "it": lambda s: s}
AR_PREFIX = ("وال", "فال", "بال", "كال", "لل", "ال", "و", "ف", "ب", "ل", "ك")


def files_needed() -> list[str]:
    names = [f"{CODE[l]}/{CODE[l]}_sentences.tsv.bz2" for l in LANGS]
    pairs = sorted({tuple(sorted((CODE[a], CODE[b]))) for a in LANGS for b in LANGS if a != b})
    names += [f"{a}/{a}-{b}_links.tsv.bz2" for a, b in pairs]
    return names


def _download(name: str, dest: Path) -> Path:
    p = dest / name.split("/")[-1]
    if not p.exists():
        with urllib.request.urlopen(BASE + name, timeout=600) as r, p.open("wb") as f:
            while chunk := r.read(1 << 20):
                f.write(chunk)
    return p


def _rows(path: Path):
    with bz2.open(path, "rt", encoding="utf-8") as f:
        for line in f:
            parts = line.rstrip("\n").split("\t")
            if len(parts) >= 2:
                yield parts


def tokens(text: str) -> list[str]:
    """Words of a sentence as search keys (marks and punctuation off, so "nell'occhio" gives
    "nell" and "occhio")."""
    return [t for t in search_key(text).split() if not t.isdigit()]


def keys_of(k: str, lang: str) -> list[str]:
    """Search keys a token may stand for: itself, and for Arabic without a joined prefix."""
    out = [k]
    if lang == "ar":
        for p in AR_PREFIX:
            if k.startswith(p) and len(k) - len(p) >= 2:
                out.append(k[len(p):])
    return out


def lexicon(lang: str) -> tuple[set[str], dict[str, set[str]]]:
    """Single-word headwords (by search key) and form -> headword keys, from all dictionaries."""
    from .linking import WORD_POS
    from .sources import read_all
    from .wiktionary import read_lang
    heads: set[str] = set()
    forms: dict[str, set[str]] = defaultdict(set)
    for r in list(read_lang(lang)) + list(read_all(lang)):
        if " " in r["w"].strip():
            continue
        k = search_key(r["w"])
        if not k:
            continue
        if "of" in r:
            for lemma in r["of"]:
                lk = search_key(lemma)
                if lk and " " not in lk:
                    forms[k].add(lk)
            continue
        if r.get("pos") not in WORD_POS or len(k) < 2:
            continue
        heads.add(k)
        for f in r.get("forms") or []:
            fk = search_key(f)
            if fk and " " not in fk and fk != k:
                forms[fk].add(k)
    return heads, forms


def build(src_dir: Path | None = None, out_dir: Path = OUT) -> dict:
    with tempfile.TemporaryDirectory(prefix="tatoeba-") as tmp:
        base = Path(src_dir) if src_dir else Path(tmp)
        paths = {n: (base / n.split("/")[-1] if (base / n.split("/")[-1]).exists() else _download(n, base)) for n in files_needed()}
        sentences: dict[str, dict[int, str]] = {}
        for lang in LANGS:
            p = paths[f"{CODE[lang]}/{CODE[lang]}_sentences.tsv.bz2"]
            sentences[lang] = {int(r[0]): FIX[lang](r[2]) for r in _rows(p) if len(r) >= 3 and r[0].isdigit()}
        trans: dict[int, dict[str, int]] = defaultdict(dict)
        lang_of = {sid: lang for lang, ss in sentences.items() for sid in ss}
        for name, p in paths.items():
            if "_links" not in name:
                continue
            for a, b in _rows(p):
                if not (a.isdigit() and b.isdigit()):
                    continue
                a, b = int(a), int(b)
                la, lb = lang_of.get(a), lang_of.get(b)
                if la and lb and la != lb:
                    trans[a].setdefault(lb, b)
                    trans[b].setdefault(la, a)
    meta = {"source": "Tatoeba", "license": LICENSE, "url": BASE, "langs": {}}
    for lang in LANGS:
        heads, forms = lexicon(lang)
        found: dict[str, list[tuple[tuple, int]]] = defaultdict(list)
        for sid, text in sentences[lang].items():
            toks = tokens(text)
            n = len(toks)
            if n < 3 or n > 16:
                continue
            tr = trans.get(sid, {})
            if lang == "en" and not tr:
                continue  # English has two million sentences; keep those that help comparison
            rank = (-len(tr), abs(n - 8), sid)
            seen: set[str] = set()
            for t in toks:
                for k in keys_of(t, lang):
                    for head in ({k} if k in heads else set()) | forms.get(k, set()):
                        if head in heads and head not in seen:
                            seen.add(head)
                            found[head].append((rank, sid))
                    if k in heads or k in forms:
                        break
        rows = []
        for head in sorted(found):
            best = sorted(found[head])[:MAX_PER_WORD]
            ex = []
            for _, sid in best:
                item: dict = {"id": sid, "t": sentences[lang][sid]}
                tr = {l: {"id": t, "t": sentences[l][t]} for l, t in sorted(trans.get(sid, {}).items())}
                if tr:
                    item["tr"] = tr
                ex.append(item)
            rows.append({"w": head, "ex": ex})
        files = _write(rows, lang, out_dir)
        meta["langs"][lang] = {"sentences": len(sentences[lang]), "words": len(rows), "files": files}
    (out_dir / "meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
    return meta


def _write(rows: list[dict], lang: str, out_dir: Path) -> list[dict]:
    d = out_dir / lang
    d.mkdir(parents=True, exist_ok=True)
    for old in d.glob("examples-*.jsonl"):
        old.unlink()
    files, n, size, count, f = [], 0, 0, 0, None
    for r in rows:
        line = json.dumps(r, ensure_ascii=False, separators=(",", ":")) + "\n"
        b = len(line.encode("utf-8"))
        if f is None or size + b > SHARD_BYTES:
            if f:
                f.close()
                files.append({"name": Path(f.name).name, "bytes": size, "rows": count})
            n += 1
            f = (d / f"examples-{n:03d}.jsonl").open("w", encoding="utf-8", newline="\n")
            size, count = 0, 0
        f.write(line)
        size += b
        count += 1
    if f:
        f.close()
        files.append({"name": Path(f.name).name, "bytes": size, "rows": count})
    return files
