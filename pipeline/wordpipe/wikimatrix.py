"""Sentence pairs from WikiMatrix (Schwenk et al. 2019, CC BY-SA), in data/wikimatrix/.

WikiMatrix holds sentences from Wikipedia in two languages that a model judged to say the same
thing, each with a margin score. For every pair of our languages this keeps, for each common
word (the language's 20,000 most frequent in data/frequency/), one sentence pair in which the
word appears on one side and a word the dictionaries link to the same meaning appears on the
other, so the example shows the word next to its translation.

Rules:
  - only pairs scoring at least MIN_SCORE (the files are sorted by score, so reading stops there);
  - both sides 4 to 20 words, neither more than twice as long as the other, not the same text;
  - matching is by spelling, with forms from all dictionaries (as for data/examples/), so a
    sentence may use the word in another of its meanings; `m` names the translation found.

Writes data/wikimatrix/<lang>/wikimatrix-NNN.jsonl, one line per word:
  {"w": "عين", "ex": [{"l": "en", "t": "<Arabic sentence>", "tr": "<English sentence>", "m": "eye", "s": 1.07}]}
and meta.json.
"""
from __future__ import annotations

import gzip
import io
import json
import urllib.request
from collections import defaultdict
from itertools import combinations
from pathlib import Path

from . import LANGS
from .data import DATA
from .linking import read as read_linked
from .normalize import search_key
from .tatoeba import FIX, keys_of, lexicon, tokens

OUT = DATA / "wikimatrix"
BASE = "https://dl.fbaipublicfiles.com/laser/WikiMatrix/v1/"
LICENSE = "CC BY-SA (WikiMatrix, Schwenk et al. 2019, from Wikipedia)"
MIN_SCORE = 1.04
TOP_WORDS = 20_000
SHARD_BYTES = 45_000_000


def pairs() -> list[tuple[str, str]]:
    return [tuple(sorted(p)) for p in combinations(LANGS, 2)]


def url(a: str, b: str) -> str:
    return f"{BASE}WikiMatrix.{a}-{b}.tsv.gz"


def top_words(lang: str, n: int = TOP_WORDS) -> set[str]:
    p = DATA / "frequency" / f"{lang}.jsonl"
    out = set()
    with p.open(encoding="utf-8") as f:
        for line in f:
            r = json.loads(line)
            if r["rank"] > n:
                break
            out.add(r["w"])
    return out


def translations(langs) -> dict[str, dict[str, set[str]]]:
    """lang -> head key -> set of (other lang, key) the dictionaries link to one of its meanings."""
    by_concept: dict[str, dict[str, set[str]]] = defaultdict(lambda: defaultdict(set))
    for lang in langs:
        for r in read_linked("links", lang):
            k = search_key(r.get("word", ""))
            if k and " " not in k:
                by_concept[r["concept"]][lang].add(k)
    out: dict[str, dict[str, set]] = {l: defaultdict(set) for l in langs}
    for words in by_concept.values():
        for la, ka in words.items():
            for lb, kb in words.items():
                if la == lb:
                    continue
                for a in ka:
                    out[la][a].update((lb, b) for b in kb)
    return out


def heads_in(text: str, lang: str, heads: set[str], forms: dict[str, set[str]]) -> set[str]:
    found = set()
    for t in tokens(text):
        for k in keys_of(t, lang):
            hit = ({k} if k in heads else set()) | forms.get(k, set())
            hit &= heads
            if hit:
                found |= hit
                break
    return found


def _ok(sa: str, sb: str) -> bool:
    na, nb = len(sa.split()), len(sb.split())
    return sa.strip() != sb.strip() and 4 <= na <= 20 and 4 <= nb <= 20 and max(na, nb) <= 2 * min(na, nb)


def scan(a: str, b: str, lines, lex: dict, tr: dict, top: dict, best: dict) -> int:
    """Read one pair file's lines (score, a sentence, b sentence) into best[(lang, head, other)]."""
    n = 0
    for line in lines:
        parts = line.rstrip("\n").split("\t")
        if len(parts) != 3:
            continue
        try:
            score = float(parts[0])
        except ValueError:
            continue
        if score < MIN_SCORE:
            break
        sa, sb = FIX[a](parts[1].strip()), FIX[b](parts[2].strip())
        if not _ok(sa, sb):
            continue
        n += 1
        ha, hb = heads_in(sa, a, *lex[a]), heads_in(sb, b, *lex[b])
        if not ha or not hb:
            continue
        for la, lb, hs, other, ts, to in ((a, b, ha, hb, sa, sb), (b, a, hb, ha, sb, sa)):
            for h in hs:
                if h not in top[la]:
                    continue
                match = sorted(k for (l, k) in tr[la].get(h, ()) if l == lb and k in other)
                if not match:
                    continue
                rank = (-score, abs(len(ts.split()) - 10))
                key = (la, h, lb)
                if key not in best or rank < best[key][0]:
                    best[key] = (rank, {"l": lb, "t": ts, "tr": to, "m": match[0], "s": round(score, 3)})
    return n


def _lines(path_or_url: str):
    if path_or_url.startswith("https://"):
        resp = urllib.request.urlopen(path_or_url, timeout=600)
        return io.TextIOWrapper(gzip.GzipFile(fileobj=resp), encoding="utf-8", errors="replace")
    return io.TextIOWrapper(gzip.open(path_or_url), encoding="utf-8", errors="replace")


def build(src_dir: Path | None = None, out_dir: Path = OUT) -> dict:
    lex = {l: lexicon(l)[:2] for l in LANGS}
    top = {l: top_words(l) for l in LANGS}
    tr = translations(LANGS)
    best: dict = {}
    meta: dict = {"source": "WikiMatrix", "license": LICENSE, "url": BASE, "min_score": MIN_SCORE,
                  "top_words": TOP_WORDS, "pairs": {}, "langs": {}}
    for a, b in pairs():
        name = f"WikiMatrix.{a}-{b}.tsv.gz"
        src = str(Path(src_dir) / name) if src_dir and (Path(src_dir) / name).exists() else url(a, b)
        with _lines(src) as f:
            meta["pairs"][f"{a}-{b}"] = scan(a, b, f, lex, tr, top, best)
    by_lang: dict[str, dict[str, list]] = {l: defaultdict(list) for l in LANGS}
    for (la, h, lb), (_, ex) in best.items():
        by_lang[la][h].append(ex)
    for lang in LANGS:
        rows = [{"w": h, "ex": sorted(exs, key=lambda e: e["l"])} for h, exs in sorted(by_lang[lang].items())]
        meta["langs"][lang] = {"words": len(rows), "files": _write(rows, lang, out_dir)}
    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / "meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
    return meta


def _write(rows: list[dict], lang: str, out_dir: Path) -> list[dict]:
    d = out_dir / lang
    d.mkdir(parents=True, exist_ok=True)
    for old in d.glob("wikimatrix-*.jsonl"):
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
            f = (d / f"wikimatrix-{n:03d}.jsonl").open("w", encoding="utf-8", newline="\n")
            size, count = 0, 0
        f.write(line)
        size += b
        count += 1
    if f:
        f.close()
        files.append({"name": Path(f.name).name, "bytes": size, "rows": count})
    return files
