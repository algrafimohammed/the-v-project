"""Word frequency from wordfreq (Robyn Speer), in data/frequency/<lang>.jsonl.

wordfreq's frequencies combine many sources (Wikipedia, subtitles, news, books, web text and
more) up to about 2021. Its data is CC BY-SA 4.0 and must be credited (see
data/frequency/README.md); the library itself is Apache 2.0 and is needed only to rebuild.

For each language we keep the words our dictionaries have (one word, no spaces), keyed by the
same search key as everything else, with the Zipf frequency (log10 of uses per billion words:
7 is "the", 3 is a word met about once per million) and the rank. Spellings that fold to the
same key are added together. Arabic, English and Italian use wordfreq's large lists; Persian
only has a small one.
"""
from __future__ import annotations

import json
import math
from collections import defaultdict
from pathlib import Path

from . import LANGS
from .data import DATA
from .normalize import search_key

OUT = DATA / "frequency"
WORDLIST = {"ar": "large", "en": "large", "it": "large", "fa": "small"}
LICENSE = "CC BY-SA 4.0 (wordfreq data, Robyn Speer and contributors)"


def headwords(lang: str) -> set[str]:
    from .sources import read_all
    from .wiktionary import read_lang
    keys = set()
    for r in list(read_lang(lang)) + list(read_all(lang)):
        k = search_key(r["w"])
        if k and " " not in k:
            keys.add(k)
            for f in r.get("forms") or []:
                fk = search_key(f)
                if fk and " " not in fk:
                    keys.add(fk)
    return keys


def build(out_dir: Path = OUT) -> dict:
    import wordfreq  # only needed to rebuild
    out_dir.mkdir(parents=True, exist_ok=True)
    meta = {"source": "wordfreq", "version": getattr(wordfreq, "__version__", ""), "license": LICENSE,
            "url": "https://github.com/rspeer/wordfreq", "langs": {}}
    for lang in LANGS:
        freq: dict[str, float] = defaultdict(float)
        for w, f in wordfreq.get_frequency_dict(lang, WORDLIST[lang]).items():
            k = search_key(w)
            if k and " " not in k:
                freq[k] += f
        keep = headwords(lang)
        rows = sorted(((k, f) for k, f in freq.items() if k in keep), key=lambda x: (-x[1], x[0]))
        path = out_dir / f"{lang}.jsonl"
        with path.open("w", encoding="utf-8", newline="\n") as fh:
            for rank, (k, f) in enumerate(rows, 1):
                fh.write(json.dumps({"w": k, "zipf": round(math.log10(f * 1e9), 2), "rank": rank},
                                    ensure_ascii=False, separators=(",", ":")) + "\n")
        meta["langs"][lang] = {"wordlist": WORDLIST[lang], "words": len(rows), "bytes": path.stat().st_size}
    (out_dir / "meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
    return meta


def read(lang: str, out_dir: Path = OUT) -> dict[str, dict]:
    p = out_dir / f"{lang}.jsonl"
    if not p.exists():
        return {}
    with p.open(encoding="utf-8") as f:
        return {r["w"]: r for r in (json.loads(x) for x in f if x.strip())}
