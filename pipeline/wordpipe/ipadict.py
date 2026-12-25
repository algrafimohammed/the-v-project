"""American English pronunciations from ipa-dict (open-dict-data), in data/sources/ipadict/en/.

ipa-dict's en_US list is CMUdict converted to IPA (cmudict-ipa), MIT licence. Only English
headwords our dictionaries have and Wiktionary gives no pronunciation for are kept, and only
when ipa-dict lists exactly one pronunciation, since for a word like "read" it cannot say which
one goes with which meaning. Rows have a pronunciation and no meanings, so they add no entries.
"""
from __future__ import annotations

import urllib.request
from datetime import date

from . import sources
from .wiktionary import read_lang

URL = "https://raw.githubusercontent.com/open-dict-data/ipa-dict/master/data/en_US.txt"


def parse(text: str) -> dict[str, str]:
    """word (lower case) -> its one pronunciation; words with several are left out."""
    out = {}
    for line in text.splitlines():
        if "\t" not in line:
            continue
        word, ipas = line.split("\t", 1)
        ipas = [p.strip() for p in ipas.split(",") if p.strip()]
        if len(ipas) == 1 and ipas[0].startswith("/") and ipas[0].endswith("/"):
            out[word.strip().lower()] = ipas[0]
    return out


def trim(text: str, wiktionary_rows=None, out_dir=None) -> dict:
    ipa = parse(text)
    rows_in = list(wiktionary_rows if wiktionary_rows is not None else read_lang("en"))
    has_ipa = {r["w"] for r in rows_in if r.get("ipa")}
    words = {r["w"] for r in rows_in if r.get("w") and "of" not in r}
    words |= {r["w"] for code in ("wikidata", "northeuralex", "wold")
              for r in sources.read(code, "en", **({"out_dir": out_dir} if out_dir else {})) if r.get("w")}
    # A capital letter after the first (US, A.D.) marks an acronym, which ipa-dict's lower-case
    # list would give the ordinary word's pronunciation (us).
    rows = [{"w": w, "pos": None, "src": "ipadict", "ipa": ipa[w.lower()]}
            for w in sorted(words - has_ipa) if w.lower() in ipa and w[1:] == w[1:].lower()]
    return sources.write(rows, "ipadict", "en", {"url": URL, "retrieved": date.today().isoformat(),
                                                 "pronunciations": len(ipa)}, out_dir=out_dir)


def run(path: str | None = None) -> dict:
    if path:
        text = open(path, encoding="utf-8").read()
    else:
        with urllib.request.urlopen(URL, timeout=300) as r:
            text = r.read().decode("utf-8")
    return trim(text)
