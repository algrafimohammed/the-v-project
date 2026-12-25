"""Trim kaikki.org's extract of the Italian Wiktionary (Wikizionario) into data/sources/itwiktionary/it/.

The Italian edition describes Italian words in Italian. It adds what the English edition lacks
for many Italian words: words it has no page for, pronunciation (IPA), other forms, example
sentences, and translation tables written from the Italian side (into English, Arabic and
Persian), which the linker uses to tie Italian meanings to the shared concepts.

Kept: Italian entries with at least one real definition (inflected-form pages and empty
"definizione mancante" placeholders are left out). The dump is streamed (a .gz file or stdin)
and never stored.
"""
from __future__ import annotations

import gzip
import json
import re
import sys
from pathlib import Path
from typing import IO, Iterator

from . import sources
from .normalize import clean_arabic, clean_persian

URL = "https://kaikki.org/itwiktionary/raw-wiktextract-data.jsonl.gz"
MISSING = ("definizione mancante",)
# Glosses that only say which word this is a form of (some form pages carry no form-of tag).
FORM_GLOSS = re.compile(
    r"^(?:(?:maschile|femminile)\s+)?(?:(?:singolare|plurale)\s+)?(?:(?:maschile|femminile)\s+)?"
    r"(?:plurale|singolare|femminile|maschile|participio (?:passato|presente)|gerundio|infinito|"
    r"(?:prima|seconda|terza) persona|superlativo assoluto|forma (?:alternativa|arcaica|tronca|apocopata)|"
    r"variante)\b[^;]*\bdi\s+\S+\s*$",
    re.IGNORECASE)
FIX = {"ar": clean_arabic, "fa": clean_persian, "en": lambda s: s}
MAX_FORMS = 40
MAX_EX = 2


def _stream(src: IO[str]) -> Iterator[dict]:
    for raw in src:
        if raw.strip():
            try:
                yield json.loads(raw)
            except json.JSONDecodeError:
                continue


def trim_row(row: dict) -> dict | None:
    if row.get("lang_code") != "it" or not row.get("word"):
        return None
    ss = []
    for s in row.get("senses") or []:
        if s.get("form_of") or "form-of" in (s.get("tags") or []):
            continue
        g = "; ".join(x.strip() for x in s.get("glosses") or [] if x.strip())
        if not g or g.casefold().startswith(MISSING) or FORM_GLOSS.match(g):
            continue
        item: dict = {"g": g[:400]}
        tags = [t for t in s.get("tags") or [] if t not in ("form-of", "alt-of")]
        if tags:
            item["tags"] = tags
        if s.get("topics"):
            item["topics"] = s["topics"]
        ex = [e["text"].strip()[:300] for e in s.get("examples") or [] if (e.get("text") or "").strip()][:MAX_EX]
        if ex:
            item["ex"] = ex
        ss.append(item)
    if not ss:
        return None
    out: dict = {"w": row["word"], "pos": row.get("pos"), "gl": "it", "src": "itwikt"}
    ipa = next((x["ipa"] for x in row.get("sounds") or [] if x.get("ipa")), None)
    if ipa:
        out["ipa"] = ipa
    ety = " ".join(row.get("etymology_texts") or []).strip()
    if ety and not ety.casefold().startswith("vedi "):
        out["ety"] = ety[:600]
    forms = []
    for f in row.get("forms") or []:
        form = (f.get("form") or "").strip()
        if form and form != row["word"] and form not in forms:
            forms.append(form)
    if forms:
        out["forms"] = forms[:MAX_FORMS]
    out["s"] = ss
    trans, seen = [], set()
    for t in row.get("translations") or []:
        code = t.get("lang_code")
        if code in FIX and t.get("word"):
            item = {"s": (t.get("sense") or "")[:160], "l": code, "w": FIX[code](t["word"].strip())}
            key = (item["s"], code, item["w"])
            if key not in seen:
                seen.add(key)
                trans.append(item)
    if trans:
        out["t"] = trans
    return out


def trim(src: IO[str], source: str = URL) -> dict:
    rows, read = [], 0
    seen: set[str] = set()
    for row in _stream(src):
        read += 1
        r = trim_row(row)
        if r:
            # wiktextract can copy a page's translation tables onto every part of speech on it;
            # keep them only on the first entry of the page that has them.
            if "t" in r:
                key = r["w"] + "\x00" + json.dumps(r["t"], ensure_ascii=False, sort_keys=True)
                if key in seen:
                    del r["t"]
                seen.add(key)
            rows.append(r)
        if read % 200_000 == 0:
            print(f"  itwikt: read {read:,}, kept {len(rows):,}", file=sys.stderr, flush=True)
    meta = {"url": source, "entries_read": read, "words": len({r["w"] for r in rows}),
            "with_ipa": sum(1 for r in rows if "ipa" in r),
            "with_examples": sum(1 for r in rows if any("ex" in s for s in r["s"])),
            "translations": sum(len(r.get("t", [])) for r in rows)}
    return sources.write(rows, "itwikt", "it", meta)


def trim_path(path: str) -> dict:
    if path == "-":
        return trim(_text(sys.stdin.buffer))
    p = Path(path)
    opener = gzip.open if p.suffix == ".gz" else open
    with opener(p, "rt", encoding="utf-8") as f:
        return trim(f)


def _text(buf):
    import io
    return io.TextIOWrapper(buf, encoding="utf-8")
