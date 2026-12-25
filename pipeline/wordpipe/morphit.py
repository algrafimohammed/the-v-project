"""Italian word forms from Morph-it! (Marco Baroni and Eros Zanchetta), in data/sources/morphit/it/.

Morph-it! is a morphological lexicon of Italian: about 505,000 forms of 35,000 lemmas, each with
its lemma and features (verb tenses and persons, gender and number). It was built from a
newspaper corpus, so it is rich in forms and thinner on everyday vocabulary. Licence: CC BY-SA
2.0 or LGPL (the data here is used under CC BY-SA, which allows later versions such as 4.0).

We keep the forms of lemmas the dictionaries already have with the same part of speech, so the
rows add forms (search and example matching find a word from any of its forms), not new words.
Left out:
  - verb forms with joined pronouns (dirglielo, essersi): about 11,000, built by rule on almost
    any verb;
  - proper names, punctuation and function-word classes the dictionaries cover themselves;
  - past MAX_FORMS forms a lemma (verbs have about 60): the most frequent forms in running text
    (data/frequency/it.jsonl) are kept first, then the shortest.
"""
from __future__ import annotations

import io
import json
import tarfile
import urllib.request
from collections import defaultdict
from pathlib import Path

from . import sources
from .data import DATA
from .normalize import search_key

URL = "https://docs.sslmit.unibo.it/lib/exe/fetch.php?media=resources:morph-it.tgz"
MEMBER = "current_version/morph-it_048.txt"
MAX_FORMS = 40
POS = {"VER": "verb", "AUX": "verb", "MOD": "verb", "CAU": "verb", "ASP": "verb",
       "ADJ": "adj", "NOUN": "noun", "ADV": "adv"}
GRAMMAR = {"ind", "sub", "cond", "impr", "inf", "part", "ger", "pres", "impf", "past", "fut",
           "1", "2", "3", "s", "p", "m", "f"}


def parse(text: str) -> tuple[dict[tuple[str, str], set[str]], int]:
    """(lemma, pos) -> its forms, and how many joined-pronoun verb forms were left out."""
    forms: dict[tuple[str, str], set[str]] = defaultdict(set)
    clitics = 0
    for line in text.splitlines():
        parts = line.split("\t")
        if len(parts) != 3:
            continue
        form, lemma, tag = (p.strip() for p in parts)
        head, _, feat = tag.partition(":")
        base = head.split("-")[0]
        pos = POS.get(base)
        if not pos or not form or not lemma:
            continue
        toks = feat.split("+") if feat else []
        if pos == "verb" and toks and toks[-1] not in GRAMMAR:
            clitics += 1
            continue
        forms[(lemma, pos)].add(form)
    return forms, clitics


def frequency() -> dict[str, float]:
    p = DATA / "frequency" / "it.jsonl"
    out = {}
    if p.exists():
        with p.open(encoding="utf-8") as f:
            for line in f:
                r = json.loads(line)
                out[r["w"]] = r["zipf"]
    return out


def known_lemmas() -> set[tuple[str, str]]:
    from .sources import read
    from .wiktionary import read_lang
    rows = list(read_lang("it")) + list(read("itwikt", "it")) + list(read("wikidata", "it"))
    return {(r["w"], r.get("pos")) for r in rows if r.get("w") and "of" not in r}


def trim_text(text: str, known: set[tuple[str, str]] | None = None, freq: dict[str, float] | None = None,
              out_dir: Path | None = None) -> dict:
    forms, clitics = parse(text)
    known = known_lemmas() if known is None else known
    freq = frequency() if freq is None else freq
    rows, kept, capped = [], 0, 0
    for (lemma, pos), fs in forms.items():
        if (lemma, pos) not in known:
            continue
        fs = sorted((f for f in fs if f != lemma), key=lambda f: (-freq.get(search_key(f), 0.0), len(f), f))
        capped += max(0, len(fs) - MAX_FORMS)
        fs = fs[:MAX_FORMS]
        if not fs:
            continue
        kept += len(fs)
        rows.append({"w": lemma, "pos": pos, "src": "morphit", "forms": fs})
    return sources.write(rows, "morphit", "it", {"url": URL, "version": "0.4.8", "forms": kept,
                                                 "left_out": {"joined_pronoun_forms": clitics,
                                                              "past_form_cap": capped}}, out_dir=out_dir)


def trim(source_dir: Path | None = None) -> dict:
    if source_dir and (Path(source_dir) / "morph-it.tgz").exists():
        data = (Path(source_dir) / "morph-it.tgz").read_bytes()
    else:
        with urllib.request.urlopen(URL, timeout=300) as r:
            data = r.read()
    with tarfile.open(fileobj=io.BytesIO(data), mode="r:gz") as tar:
        text = tar.extractfile(MEMBER).read().decode("latin-1")
    return trim_text(text)
