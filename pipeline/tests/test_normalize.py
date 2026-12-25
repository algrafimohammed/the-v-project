import json
from pathlib import Path

import pytest

from wordpipe.normalize import clean_arabic, clean_persian, compact_key, search_key, wrong_script_letters

CASES = json.loads((Path(__file__).resolve().parents[2] / "shared" / "normalization_cases.json").read_text(encoding="utf-8"))["cases"]


@pytest.mark.parametrize("case", CASES, ids=[c["why"] for c in CASES])
def test_shared_cases(case):
    assert search_key(case["input"]) == case["key"]


def test_compact_key_ignores_spaces_and_half_spaces():
    assert compact_key("بازی کردن") == compact_key("بازی‌کردن") == compact_key("بازیکردن")


def test_display_text_cleaners():
    assert clean_persian("كليد") == "کلید"
    assert clean_arabic("کلید") == "كليد"
    assert wrong_script_letters("كليد", "fa") == ["ك", "ي"]
    assert wrong_script_letters("مفتاح", "ar") == []


def test_a_long_text_is_cut_between_words():
    from wordpipe.normalize import shorten
    assert shorten("a short one") == "a short one"
    assert shorten("one two three", 9) == "one two…"
    assert shorten("one, two", 6) == "one…"
    assert len(shorten("word " * 100)) <= 300


def test_wiki_markup_is_taken_out_of_a_gloss():
    from wordpipe.normalize import plain
    assert plain("a [[male]] [[horse|horses]] kept") == "a male horses kept"
    assert plain("part of a [[boat") == "part of a boat"
    assert plain("the salt Na[Fe(CN)6]") == "the salt Na[Fe(CN)6]"
