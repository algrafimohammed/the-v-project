import json

from wordpipe.wiktionary import card_facts, clean_ety, trim_row, write_shards


def test_keeps_meanings_ipa_root_and_translations_on_senses():
    row = {
        "word": "عين", "lang_code": "ar", "pos": "noun",
        "forms": [{"form": "عَيْن", "tags": ["canonical"]}, {"form": "ʕayn", "tags": ["romanization"]}, {"form": "عُيُون", "tags": ["plural"]}],
        "sounds": [{"ipa": "/ʕajn/"}],
        "etymology_templates": [{"name": "ar-root", "args": {"1": "ع ي ن"}}],
        "senses": [{"glosses": ["eye"], "translations": [{"code": "it", "word": "occhio"}, {"code": "de", "word": "Auge"}]}],
    }
    out = trim_row(row, "ar")
    assert out["v"] == "عَيْن" and out["tr"] == "ʕayn" and out["ipa"] == "/ʕajn/" and out["root"] == "ع ي ن"
    assert out["forms"] == ["عُيُون"]
    assert out["t"] == [{"s": "eye", "l": "it", "w": "occhio", "i": 0}]  # other languages are dropped


def test_ipa_prefers_a_main_accent():
    row = {"word": "heart", "lang_code": "en", "pos": "noun", "senses": [{"glosses": ["organ"]}],
           "sounds": [{"ipa": "/hɑːʔ/", "tags": ["Cockney"]}, {"ipa": "/hɑːt/", "tags": ["Received-Pronunciation"]}]}
    assert trim_row(row, "en", {"heart"})["ipa"] == "/hɑːt/"


def test_english_without_translations_is_dropped_unless_in_master():
    row = {"word": "zymurgy", "lang_code": "en", "pos": "noun", "senses": [{"glosses": ["brewing chemistry"]}]}
    assert trim_row(row, "en", set()) is None
    assert trim_row(row, "en", {"zymurgy"})["w"] == "zymurgy"


def test_verb_form_pages_without_glosses_point_to_their_verb():
    row = {"word": "أنا", "lang_code": "ar", "pos": "verb", "senses": [{"tags": ["no-gloss"]}],
           "head_templates": [{"expansion": "أُنَّا (ʔunnā)\n# first-person plural past active of آنَ (ʔāna)"}]}
    assert trim_row(row, "ar") == {"w": "أنا", "pos": "verb", "of": ["آن"]}


def test_clean_ety_skips_the_tree_and_keeps_the_prose():
    text = "PIE word\n *ḱḗr\nEtymology tree\nProto-Germanic *hertô\nOld English heorte\nFrom Old English heorte (“heart”).\nCognates\nCognate with Dutch hart."
    assert clean_ety(text) == "From Old English heorte (“heart”)."


def test_card_facts_fill_only_missing_fields(tmp_path):
    rows = [
        {"w": "eye", "pos": "noun", "ipa": "/aɪ/", "ety": "From Old English ēage.", "forms": ["eyes"], "s": [{"g": "organ"}]},
        {"w": "eye", "pos": "verb", "ipa": "/aɪ/", "s": [{"g": "to look"}]},
    ]
    write_shards(rows, "en", tmp_path)
    entries = [{"id": "en:eye", "lang": "en", "lemma": "eye", "pos": "noun", "forms": ["eyes"], "etymology": "Mine."}]
    facts = card_facts(entries, tmp_path)
    assert facts == {"en:eye": {"ipa": "/aɪ/", "dict": ["wiktionary"]}}


def test_shards_stay_under_the_size_limit(tmp_path, monkeypatch):
    import wordpipe.wiktionary as w
    monkeypatch.setattr(w, "SHARD_BYTES", 200)
    rows = [{"w": f"w{i:03}", "pos": "noun", "s": [{"g": "x" * 40}]} for i in range(20)]
    files = write_shards(rows, "it", tmp_path)
    assert len(files) > 1
    for name, size in files:
        assert size <= 200 + 80
        assert all(json.loads(l)["w"] for l in (tmp_path / "it" / name).read_text().splitlines())


def test_translation_tables_remember_the_meaning_they_sit_under():
    row = {
        "word": "free", "lang_code": "en", "pos": "adj",
        "translations": [{"code": "it", "word": "libero", "sense": "unconstrained"}],
        "senses": [
            {"tags": ["no-gloss"]},  # dropped, so the next sense is number 0 in the trimmed line
            {"glosses": ["Unconstrained."]},
            {"glosses": ["Unconstrained.", "Not imprisoned or enslaved."],
             "translations": [{"code": "ar", "word": "حُرّ", "sense": "not imprisoned"}]},
        ],
    }
    out = trim_row(row, "en", set())
    assert [s["g"] for s in out["s"]] == ["Unconstrained.", "Unconstrained.; Not imprisoned or enslaved."]
    assert {"s": "unconstrained", "l": "it", "w": "libero"} in out["t"]  # on the word: meaning unknown
    assert {"s": "not imprisoned", "l": "ar", "w": "حُرّ", "i": 1} in out["t"]
