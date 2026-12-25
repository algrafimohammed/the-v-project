"""Text folding for search keys and script clean-up.

The same rules are implemented in web/src/lib/normalize.ts. Both are tested
against shared/normalization_cases.json, so a change here must be made there too.
"""
from __future__ import annotations

import re
import unicodedata
from functools import lru_cache

# Zero-width and bidi control characters (ZWNJ, ZWJ, LRM, RLM, embeddings, isolates).
_INVISIBLE = re.compile("[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]")
_FOLD = str.maketrans({
    "\u0649": "\u064a",  # alef maqsura -> yeh
    "\u06cc": "\u064a",  # Persian yeh -> Arabic yeh (search key only)
    "\u0643": "\u0643",
    "\u06a9": "\u0643",  # Persian keheh -> Arabic kaf (search key only)
    "\u0629": "\u0647",  # teh marbuta -> heh
    "\u0671": "\u0627",  # alef wasla -> alef
})
_PUNCT = re.compile(r"[^\w\s]", re.UNICODE)
_SPACES = re.compile(r"\s+")


@lru_cache(maxsize=1 << 20)
def search_key(text: str) -> str:
    """Fold text to the key used for search. The displayed word is never changed."""
    s = _INVISIBLE.sub("", text)
    s = unicodedata.normalize("NFKD", s)
    # Drop combining marks (Arabic diacritics, hamza and madda after NFKD, Latin accents)
    # and modifier letters (tatweel, transliteration marks such as ʿ and ʾ).
    s = "".join(c for c in s if unicodedata.category(c) not in ("Mn", "Lm"))
    s = s.translate(_FOLD)
    s = s.casefold()
    s = _PUNCT.sub(" ", s).replace("_", " ")
    return _SPACES.sub(" ", s).strip()


def compact_key(text: str) -> str:
    """Search key without spaces, so "بازی کردن", "بازی‌کردن" and "بازیکردن" all match."""
    return search_key(text).replace(" ", "")


_FA_FIX = str.maketrans({"\u064a": "\u06cc", "\u0649": "\u06cc", "\u0643": "\u06a9"})
_AR_FIX = str.maketrans({"\u06cc": "\u064a", "\u06a9": "\u0643"})


def clean_persian(text: str) -> str:
    """Use Persian yeh and keheh in Persian text (Arabic ي/ك -> ی/ک)."""
    return text.translate(_FA_FIX)


def clean_arabic(text: str) -> str:
    """Use Arabic yeh and kaf in Arabic text (Persian ی/ک -> ي/ك)."""
    return text.translate(_AR_FIX)


def wrong_script_letters(text: str, lang: str) -> list[str]:
    """Letters that belong to the other script's spelling rules (used by validation)."""
    if lang == "fa":
        return sorted({c for c in text if c in "\u064a\u0643\u0649"})
    if lang == "ar":
        return sorted({c for c in text if c in "\u06cc\u06a9"})
    return []


def shorten(text: str, most: int = 300) -> str:
    """The text, or as many whole words of it as fit in `most` letters, with "…" to say there is more."""
    text = text.strip()
    if len(text) <= most:
        return text
    cut = text[:most - 1]
    if not (text[most - 1].isspace() or cut[-1].isspace()):
        cut = cut.rsplit(None, 1)[0] if " " in cut else cut
    return cut.rstrip(" ,;:،؛") + "…"


# Wiki markup that a dump sometimes leaves in a gloss: [[link|shown]], [[word]], half a link at the end.
_LINK = re.compile(r"\[\[[^\[\]|]*\|([^\[\]|]*)\]\]?|\[\[([^\[\]|]*)\]\]")
_HALF = re.compile(r"\[\[([^\[\]|]*)\]?")


def plain(text: str) -> str:
    """A gloss without wiki markup left in it. Brackets that belong to the text (chemical names) stay."""
    if "[[" not in text:
        return text
    out = _LINK.sub(lambda m: m[1] or m[2] or "", text)
    if out.count("[") != out.count("]"):
        out = _HALF.sub(r"\1", out).replace("]]", "")
    return re.sub(r"-{2,}", "-", out).strip()
