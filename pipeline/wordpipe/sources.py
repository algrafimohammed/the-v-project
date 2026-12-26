"""Extra dictionaries beside the English Wiktionary, trimmed into data/sources/<name>/<lang>/.

Each source is kept in the same row shape as data/wiktionary/ (see wiktionary.py), so the
linker and the word-card filler can read them the same way, with three additions:

  gl    the language the glosses are written in ("it" for the Italian Wiktionary; per sense
        in Wikidata, where it is set on each sense instead)
  src   the source code ("itwikt", "wikidata")
  s[].ex   up to two example sentences for that meaning
  s[].id   the source's own id for the meaning (Wikidata sense id, e.g. "L7-S1")
  s[].item the Wikidata item the meaning stands for (P5137), e.g. "Q7368"
  id    the source's own id for the entry (Wikidata lexeme id)

Which sources exist and how to rebuild them is in data/sources/README.md.
"""
from __future__ import annotations

import json
from pathlib import Path
from typing import Iterable, Iterator

from .data import DATA

OUT = DATA / "sources"
SHARD_BYTES = 45_000_000

SOURCES = {
    "itwikt": {"dir": "itwiktionary", "name": "Italian Wiktionary", "langs": ("it",),
               "license": "CC BY-SA 4.0 and GFDL (Wikizionario contributors), extracted with wiktextract (MIT) by kaikki.org"},
    "wikidata": {"dir": "wikidata", "name": "Wikidata", "langs": ("ar", "en", "it", "fa"),
                 "license": "CC0 1.0 (Wikidata lexicographical data)"},
    "northeuralex": {"dir": "northeuralex", "name": "NorthEuraLex", "langs": ("ar", "en", "it", "fa"),
                     "license": "CC BY 4.0 (lexibank CLDF edition; original NorthEuraLex release CC BY-SA 4.0)"},
    "lilak": {"dir": "lilak", "name": "Lilak", "langs": ("fa",),
              "license": "Apache 2.0 (Lilak, Mostafa Sedaghat Joo)"},
    "wold": {"dir": "wold", "name": "World Loanword Database (WOLD)", "langs": ("en",),
             "license": "CC BY 4.0 (lexibank CLDF edition of WOLD, Haspelmath and Tadmor, eds.)"},
    "morphit": {"dir": "morphit", "name": "Morph-it!", "langs": ("it",),
                "license": "CC BY-SA 2.0, used under CC BY-SA 4.0 as it allows (Morph-it!, Marco Baroni and Eros Zanchetta); also LGPL"},
    "ipadict": {"dir": "ipadict", "name": "ipa-dict (American English)", "langs": ("en",),
                "license": "MIT (ipa-dict en_US, from CMUdict via cmudict-ipa)"},
}


def write(rows: list[dict], code: str, lang: str, meta: dict, out_dir: Path | None = None) -> dict:
    d = (out_dir or OUT) / SOURCES[code]["dir"] / lang
    d.mkdir(parents=True, exist_ok=True)
    for old in d.glob(f"{lang}-*.jsonl"):
        old.unlink()
    rows.sort(key=lambda r: (r["w"], r.get("pos") or "", r.get("id") or ""))
    files, n, size, count, f = [], 0, 0, 0, None
    for r in rows:
        line = json.dumps(r, ensure_ascii=False, separators=(",", ":")) + "\n"
        b = len(line.encode("utf-8"))
        if f is None or size + b > SHARD_BYTES:
            if f:
                f.close()
                files.append({"name": Path(f.name).name, "bytes": size, "rows": count})
            n += 1
            f = (d / f"{lang}-{n:03d}.jsonl").open("w", encoding="utf-8", newline="\n")
            size, count = 0, 0
        f.write(line)
        size += b
        count += 1
    if f:
        f.close()
        files.append({"name": Path(f.name).name, "bytes": size, "rows": count})
    meta = {"source": SOURCES[code]["name"], "license": SOURCES[code]["license"], "lang": lang, **meta,
            "entries": len(rows), "files": files}
    (d / "meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
    return meta


def read(code: str, lang: str, out_dir: Path = OUT) -> Iterator[dict]:
    d = out_dir / SOURCES[code]["dir"] / lang
    for p in sorted(d.glob(f"{lang}-*.jsonl")):
        with p.open(encoding="utf-8") as f:
            for raw in f:
                if raw.strip():
                    yield json.loads(raw)


def read_all(lang: str, out_dir: Path = OUT) -> Iterable[dict]:
    """Rows of every extra source that covers lang, source by source."""
    for code, s in SOURCES.items():
        if lang in s["langs"]:
            yield from read(code, lang, out_dir)
