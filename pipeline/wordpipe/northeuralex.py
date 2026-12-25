"""NorthEuraLex: about 1,000 core meanings with words and IPA in 107 languages, Arabic,
English, Italian and Persian among them (lexibank's CLDF edition, CC BY 4.0; the original
release is CC BY-SA 4.0).

Every word belongs to one meaning, and each meaning is mapped to a Concepticon concept set,
so the words of one meaning in our four languages are a ready-made cross-language link, and
each comes with a pronunciation. Trimmed into data/sources/northeuralex/<lang>/ in the shared
row shape (see sources.py): one row per word and meaning, with the meaning's English name as
its gloss and `item` = "nel:<meaning number>". Downloads go to a temporary folder.
"""
from __future__ import annotations

import csv
import tempfile
import urllib.request
from collections import defaultdict
from pathlib import Path

from . import sources
from .normalize import clean_arabic, clean_persian
from .wiktionary import MARKS

COMMIT = "e9a8119f25cf6078299132d8c4e7db338d46ff23"
BASE = f"https://raw.githubusercontent.com/lexibank/northeuralex/{COMMIT}/cldf/"
LANG = {"arb": "ar", "eng": "en", "ita": "it", "pes": "fa"}
POS = {"N": "noun", "V": "verb", "A": "adj", "ADV": "adv", "NUM": "num", "PRN": "pron", "PRP": "prep",
       "CNJ": "conj", "FADV": "adv", "FPRN": "pron", "FNUM": "num"}
FIX = {"ar": clean_arabic, "fa": clean_persian, "en": lambda s: s, "it": lambda s: s}


def _get(name: str, dest: Path) -> Path:
    p = dest / name
    if not p.exists():
        with urllib.request.urlopen(BASE + name, timeout=300) as r, p.open("wb") as f:
            f.write(r.read())
    return p


def trim(source_dir: Path | None = None) -> dict:
    with tempfile.TemporaryDirectory(prefix="nel-") as tmp:
        base = Path(source_dir) if source_dir else Path(tmp)
        params = {p["ID"]: p for p in csv.DictReader(_get("parameters.csv", base).open(encoding="utf-8"))}
        rows: dict[str, dict[tuple, dict]] = defaultdict(dict)
        for f in csv.DictReader(_get("forms.csv", base).open(encoding="utf-8")):
            lang = LANG.get(f["Language_ID"])
            p = params.get(f["Parameter_ID"])
            if not lang or not p:
                continue
            word = FIX[lang](f["Value"].strip())
            if not word:
                continue
            bare = MARKS.sub("", word) if lang in ("ar", "fa") else word
            pos = POS.get(p["NorthEuralex_Gloss"].rsplit("::", 1)[-1], "")
            num = f["Parameter_ID"].split("_", 1)[0]
            key = (bare, pos, num)
            if key in rows[lang]:
                continue  # a second spelling of the same word and meaning
            row = {"w": bare, "pos": pos, "src": "northeuralex", "ipa": f"/{f['Form']}/",
                   "s": [{"g": p["Name"], "gl": "en", "item": f"nel:{num}"}],
                   "concepticon": p["Concepticon_ID"] or None}
            if bare != word:
                row["v"] = word
            if not row["concepticon"]:
                del row["concepticon"]
            rows[lang][key] = row
    metas = {}
    for lang in sources.SOURCES["northeuralex"]["langs"]:
        rs = list(rows[lang].values())
        metas[lang] = sources.write(rs, "northeuralex", lang, {"url": BASE, "words": len({r["w"] for r in rs}),
                                                               "meanings": len({r["s"][0]["item"] for r in rs})})
    return metas
