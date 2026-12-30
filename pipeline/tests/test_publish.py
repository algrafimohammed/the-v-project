"""The per-language downloads (publish.py), built from a small fixture instead of the full dictionaries."""
import json
import re
import sqlite3
from collections import defaultdict

import pytest

from wordpipe import publish
from conftest import ROWS, write_jsonl

def build(data, tmp_path, name="out"):
    out = tmp_path / name
    return publish.build_all(data, out / "web", out / "site", quiet=True, read=lambda lang, _d: (ROWS[lang], []), tmp_dir=out / "tmp"), out


def entry(db_path, wid):
    db = sqlite3.connect(db_path)
    row = db.execute("SELECT j FROM entries WHERE id = ?", (wid,)).fetchone()
    return json.loads(row[0]) if row else None


def test_fnv1a_matches_the_app():
    # The same values are checked in web/src/lib/db/pack.test.ts.
    assert publish.fnv1a("") == 2166136261
    assert publish.fnv1a("a") == 3826002220
    assert publish.fnv1a("عين") == 278585442
    assert publish.unlinked_id("ar:عين", "noun", "spring (of water)") == "ar:عين|noun|2flkk5"


def test_build_writes_each_language(small_data, tmp_path):
    m, out = build(small_data, tmp_path)
    assert m["format_version"] == publish.FORMAT_VERSION
    en = m["languages"]["en"]
    base = out / "web" / "en" / en["version"]
    for kind in ("core", "full"):
        for part in en[kind]["parts"]:
            assert (base / part["name"]).stat().st_size == part["bytes"]
            # A word file, whole: its first bytes say what it is and how long.
            raw = (base / part["name"]).read_bytes()
            assert raw[:4] == b"WDS1" and int.from_bytes(raw[4:8], "big") == len(raw)
    # The meanings it shares with other languages, in files of their own.
    concepts = m["concepts"]
    assert en["full"]["needs"] and set(en["full"]["needs"]) <= set(concepts["shared"])
    for f in concepts["shared"].values():
        for part in f["parts"]:
            assert (out / "web" / "concepts" / concepts["version"] / part["name"]).stat().st_size == part["bytes"]
    # The same words as a database, which the app's tests compare the word files with.
    db = sqlite3.connect(out / "tmp" / "en-full.sqlite")
    # Forms and form pages find the word.
    ids = {k: n for k, n in db.execute("SELECT k, e.id FROM keys JOIN entries e USING (n)")}
    assert ids["eyes"] == "en:eye" and ids["eyen"] == "en:eye"
    assert (out / "site" / "featured.json").exists()


def test_master_and_dictionary_meanings_join(small_data, tmp_path):
    m, out = build(small_data, tmp_path)
    assert m["bridged_concepts"] >= 1
    tmp = out / "tmp"
    eye = entry(tmp / "en-full.sqlite", "en:eye")
    concepts = [s[0] for s in eye["s"]]
    # The dictionary's "organ" is the prototype's "organ of sight": shown once, under the master id.
    assert concepts[0] == "eye_organ" and "wk_eye" not in concepts
    assert eye["i"] == "/aɪ/" or eye.get("i")  # pronunciation from the dictionary when the master has none
    pupilla = entry(tmp / "it-full.sqlite", "it:pupilla")
    assert pupilla["s"][0][0] == "eye_organ" and pupilla["s"][0][4]["n"] == ["Italian Wiktionary"]
    # The word list of the shared meaning reaches the dictionary-only word.
    db = sqlite3.connect(tmp / "ar-full.sqlite")
    refs = json.loads(db.execute("SELECT j FROM eq WHERE concept = 'eye_organ'").fetchone()[0])
    assert "it:pupilla" in [r[0] for r in refs]


def test_unlinked_ai_and_rejected(small_data, tmp_path):
    m, out = build(small_data, tmp_path)
    tmp = out / "tmp"
    eye = entry(tmp / "en-full.sqlite", "en:eye")
    unlinked = [s for s in eye["s"] if "u" in s[2]]
    glosses = [s[4]["g"] for s in unlinked]
    assert "a hole in a needle" in glosses
    assert "A meaningful stare." in glosses  # the subsense's own part
    assert all(s[0] == "" for s in unlinked)
    ayn = entry(tmp / "ar-full.sqlite", "ar:عين")
    ai = [s for s in ayn["s"] if s[0] == "wk_ball"]
    assert ai and ai[0][2] == "aa"  # approved, AI
    # Both models rejected the Persian link, and the word had no other meaning.
    assert entry(tmp / "fa-full.sqlite", "fa:تخم چشم") is None


def test_dictionary_labels_become_use_tags(small_data, tmp_path):
    assert publish.usage_tags(["obsolete", "literary", "figuratively"]) == {"usage": ["literary", "dead"]}
    assert publish.usage_tags(["masculine"]) == {}
    m, out = build(small_data, tmp_path)
    tmp = out / "tmp"
    eye = entry(tmp / "en-full.sqlite", "en:eye")
    needle = [s for s in eye["s"] if "u" in s[2] and s[4]["g"] == "a hole in a needle"][0]
    assert needle[4]["t"] == {"usage": ["old"]}
    # A meaning with no such label is everyday use, which the app fills in: nothing is stored.
    stare = [s for s in eye["s"] if "u" in s[2] and s[4]["g"] == "A meaningful stare."][0]
    assert "t" not in stare[4]
    ayn = entry(tmp / "ar-full.sqlite", "ar:عين")
    ai = [s for s in ayn["s"] if s[0] == "wk_ball"][0]
    assert ai[4]["t"] == {"usage": ["literary", "dead"]}


def test_buckets_and_examples(small_data, tmp_path):
    m, out = build(small_data, tmp_path)
    en = m["languages"]["en"]
    base = out / "web" / "en" / en["version"]
    kb = json.loads((base / "kb" / f"{publish.bucket('eyes', en['kb']['count'])}.json").read_text(encoding="utf-8"))
    assert kb["eyes"] == ["en:eye"]
    eb = json.loads((base / "eb" / f"{publish.bucket('en:eye', en['eb']['count'])}.json").read_text(encoding="utf-8"))
    rec = eb["en:eye"]
    assert rec["e"]["x"] == 1 and "eye_organ" in rec["c"] and "eye_organ" in rec["q"]
    xb = json.loads((base / "xb" / f"{publish.bucket('en:eye', en['xb']['count'])}.json").read_text(encoding="utf-8"))
    assert xb["en:eye"][0]["t"] == "Close your eyes."
    cm = m["concepts"]
    cb = json.loads((out / "web" / "concepts" / cm["version"] / "cb" / f"{publish.bucket('eye_organ', cm['cb']['count'])}.json").read_text(encoding="utf-8"))
    assert "it:pupilla" in [r[0] for r in cb["eye_organ"]["q"]]


def test_a_word_that_does_not_come_back_stops_the_build(small_data, tmp_path, monkeypatch):
    # The packing reads every word back; one that isn't as it was must not be published.
    real = publish._app_entry
    monkeypatch.setattr(publish, "_app_entry", lambda w: {**real(w), "s": [["no_such_meaning", 0, "pd", 0]]})
    with pytest.raises(RuntimeError, match="no meaning no_such_meaning"):
        build(small_data, tmp_path)
    assert not (tmp_path / "out" / "web").exists()


def test_the_core_pack_keeps_to_its_size(small_data, tmp_path, monkeypatch):
    monkeypatch.setattr(publish, "CORE_WORDS", 1)
    m, _ = build(small_data, tmp_path)
    assert m["languages"]["en"]["core_entries"] == 1 < m["languages"]["en"]["entries"]


def test_version_follows_the_data(small_data, tmp_path):
    m1, _ = build(small_data, tmp_path, "a")
    m2, _ = build(small_data, tmp_path, "b")
    assert m1["languages"]["en"]["version"] == m2["languages"]["en"]["version"]
    write_jsonl(small_data / "examples" / "en" / "examples-001.jsonl", [])
    m3, _ = build(small_data, tmp_path, "c")
    assert m3["languages"]["en"]["version"] != m1["languages"]["en"]["version"]
    # A change in English leaves the other languages' downloads as they were.
    assert m3["languages"]["fa"]["version"] == m1["languages"]["fa"]["version"]


def test_sense_heads_keep_wiktionary_nesting():
    from wordpipe.publish import sense_heads
    full = "The topmost, foremost, or leading part.; The end of a table.; The end of a pool table opposite the end where the balls have been racked."
    assert sense_heads(full, "The end of a pool table opposite the end where the balls have been racked.") == [
        "The topmost, foremost, or leading part.", "The end of a table."]
    # A semicolon inside a meaning ("Mind; one's own thoughts.") is not a heading.
    full = "The part of the body.; To do with heads.; Mind; one's own thoughts."
    assert sense_heads(full, "Mind; one's own thoughts.") == ["The part of the body.", "To do with heads."]
    assert sense_heads("Mind; one's own thoughts.", "Mind; one's own thoughts.") == []


def test_machine_translations_fill_only_missing_languages(tmp_path):
    import json
    from wordpipe import publish
    d = tmp_path / "ai" / "translations"
    d.mkdir(parents=True)
    rows = [{"key": "0" * 16, "from": "en", "text": "hole in needle", "lang": "ar", "gloss": "ثقب الإبرة", "model": "m", "date": "2026-12-20"},
            {"key": "0" * 16, "from": "en", "text": "hole in needle", "lang": "it", "gloss": "cruna", "model": "m", "date": "2026-12-20"}]
    (d / "en-001.jsonl").write_text("".join(json.dumps(r, ensure_ascii=False) + "\n" for r in rows), encoding="utf-8")
    publish._MT.clear()
    publish._MT.update(publish.load_translations(tmp_path))
    try:
        got = publish._app_concept({"gloss": {"en": "hole in needle", "it": "cruna d'ago"}, "kind": "meaning"})
        # Italian has its own gloss, so only Arabic is filled, marked with "~".
        assert got[0] == {"en": "hole in needle", "it": "cruna d'ago", "ar~": "ثقب الإبرة"}
        packed = publish.pack_sense({"concept": "x", "pos": "noun", "status": "proposed", "unlinked": True,
                                     "gloss": "hole in needle", "gl": "en", "sources": []}, "noun")
        assert packed[4]["m"] == {"ar": "ثقب الإبرة", "it": "cruna"}
    finally:
        publish._MT.clear()


def test_a_word_of_a_phrase_finds_the_phrase_when_no_headword_is_written_that_way():
    W = publish.Word
    words = {
        "ar:ناطحة سحاب": W("ar:ناطحة سحاب", "ar", "ناطحة سحاب", {}, keys={"ناطحةسحاب": 3}),
        "ar:سحاب": W("ar:سحاب", "ar", "سحاب", {}, keys={"سحاب": 3}),
    }
    publish._phrase_part_keys(words)
    from wordpipe.normalize import compact_key
    assert words["ar:ناطحة سحاب"].keys[compact_key("ناطحة")] == 0
    # "سحاب" is a headword of its own: the phrase gets no key for it.
    assert "سحاب" not in [k for k, wt in words["ar:ناطحة سحاب"].keys.items() if wt == 0]


def _db(tmp_path, *rows):
    p = tmp_path / "morphology.db"
    p.write_text("###STEMS###\n" + "".join(
        f"{w}\tX\tdiac:{d} lex:{lex} root:{root} pos:{pos} pattern:{pat} pattern_abstract:{deep} source:{src}\n"
        for w, d, lex, root, pos, pat, deep, src in rows) + "###TABLE AB###\n", encoding="utf-8")
    return p


def test_morphology_reads_roots_and_the_patterns_under_the_sound_changes(tmp_path):
    from wordpipe.morphology import read_db
    rows, none, shapes = read_db(_db(
        tmp_path,
        ("ناطح", "نَاطِح", "نَاطِحَة", "ن.ط.ح", "noun", "1َا2ِ3", "1ا2ِ3+َة", "lex"),
        ("نواطح", "نَوَاطِح", "نَاطِحَة", "ن.ط.ح", "noun", "1َوَا2ِ3", "1َوا2ِ3", "lex"),
        ("قائم", "قَائِم", "قَائِم_2", "ق.و.م", "noun", "1َائِ3", "1ا2ِ3", "lex"),
        ("قال", "قَال", "قَال-ُ", "ق.و.ل", "verb", "1َا3", "1َ2َ3", "lex"),
        ("تأثر", "تَأَثَّر", "تَأَثَّر", "أ.ث.ر", "verb", "تَأَ2َّ3", "تَ1َ2ّ3", "lex"),
        ("تلفزيون", "تِلِفِزْيُون", "تِلِفِزْيُون", "NTWS", "noun", "NTWS", "NTWS", "lex"),
        ("باريس", "بَارِيس", "بَارِيس", "NTWS", "noun_prop", "NTWS", "NTWS", "lex"),
        ("كريم", "كَرِيم", "كَرِيم", "ك.ر.م", "noun_prop", "1َ2ِي3", "1َ2ِي3", "wiki")))
    assert {r["v"]: (r["root"], r["pat"]) for r in rows} == {
        "نَاطِحَة": ("ن ط ح", "فاعِلَة"), "قَائِم": ("ق و م", "فاعِل"), "قَال": ("ق و ل", "فَعَل"), "تَأَثَّر": ("ء ث ر", "تَفَع\u0651\u064eل")}
    # A word the database says has no root is listed as such, but a name isn't.
    assert none == [{"w": "تلفزيون", "v": "تِلِفِزْيُون", "pos": "noun"}]
    assert shapes == []                       # too few words have any of these shapes


def _known(tmp_path, rows, shapes):
    write_jsonl(tmp_path / "morphology" / "ar.jsonl", [{"w": r, "v": r, "root": r, "pos": "noun"} for r in rows])
    write_jsonl(tmp_path / "morphology" / "ar-shapes.jsonl",
                [{"shape": s, "letters": 3, "verb": v, "words": n} for s, v, n in shapes])


def test_a_root_is_read_from_a_words_shape(tmp_path):
    from wordpipe.roots import Rule
    _known(tmp_path, ["ح ب ب", "ق و م", "ق و م", "س ح ب"], [
        ("تَ1َ2َّ3", True, 800), ("1َائِ3", False, 90), ("1َا2ِ3", False, 800), ("مُسْتَ1َ2ّ", False, 20), ("مُ1ْتَ2َ3ّ", False, 60), ("1ِي2ِ3", False, 4)])
    rule = Rule(tmp_path)
    assert rule.read("تَحَصَّدَ", "verb") == "ح ص د"       # a verb's root needn't be known from another word
    assert rule.read("قَائِم", "noun") == "ق و م"          # the weak letter comes from a root other words have
    assert rule.read("طَابِق", "noun") is None             # a noun's root has to be
    assert rule.read("مُسْتَحَبّ", "noun") == "ح ب ب"       # Form X, not س ح ب
    assert rule.read("قِيقِم", "noun") is None             # too rare a shape
    assert rule.read("قَائِم", "noun", but="ق و م") == "ق و م" and Rule(tmp_path).read("مُسْتَحَبّ", "noun", but="ح ب ب") is None


def test_two_models_have_to_agree_on_a_root():
    from wordpipe import roots
    words = [{"v": "شَدِيد", "w": "شديد", "pos": "adj"}, {"v": "تِلِفِزْيُون", "w": "تلفزيون", "pos": "noun"}, {"v": "بِنَاء", "w": "بناء", "pos": "noun"}]
    assert roots.parse({"answers": [{"id": "i1", "root": "ش د د"}, {"id": "i2", "root": "None"}]}, words) == ["ش د د", "none", "unknown"]
    assert roots.tidy("أ-ك-ل") == "ء ك ل" and roots.tidy("كتاب مكتوب") == "unknown"
    known = {"ش د د": 5, "ب ن ي": 5, "ك ت ب": 9}
    from collections import Counter
    known = Counter(known)
    assert roots.accepted("ش د د", "ش د د", "شديد", known) == "ش د د"
    assert roots.accepted("ب ن ي", "ب ن ي", "بناء", known) == "ب ن ي"
    assert roots.accepted("none", "none", "تلفزيون", known) == "none"
    assert roots.accepted("ش د د", "ش د ي", "شديد", known) is None
    assert roots.accepted("ك ت ب", "ك ت ب", "شديد", known) is None     # its letters aren't in the word
    assert roots.accepted("ش د ق", "ش د ق", "شدق", known) is None      # no other word has it
    # A ت written د takes that د's place in the order: قلادة is not from ق ت ل.
    assert not roots.stands_in("ق ت ل", "قلادة") and roots.stands_in("ق ت ل", "قدل")


def test_words_with_meanings_from_other_entries_are_not_waiting_for_meanings(tmp_path):
    from wordpipe import morphology
    write_jsonl(tmp_path / "morphology" / "ar.jsonl", [
        {"w": w, "v": w, "root": "ك ت ب", "pos": pos} for w, pos in [("كتاب", "noun"), ("كتيب", "noun"), ("مكتب", "noun"), ("كتبي", "noun_prop")]])
    write_jsonl(tmp_path / "wiktionary" / "ar" / "a.jsonl", [{"w": "كتاب", "pos": "noun", "s": [{"g": "book"}]}])
    write_jsonl(tmp_path / "linked" / "ar" / "links-001.jsonl", [{"concept": "c", "word": "مكتب"}])
    assert morphology.write_unmeaned(tmp_path) == 1
    assert "كتيب" in (tmp_path / "morphology" / "ar-unmeaned.jsonl").read_text(encoding="utf-8")
    # A link both checkers rejected is no meaning: its word waits for one again.
    write_jsonl(tmp_path / "linked" / "ar" / "links-001.jsonl", [{"concept": "c", "word": "مكتب", "sense": "ar:مكتب|noun|word"}])
    write_jsonl(tmp_path / "ai" / "rejected" / "ar-001.jsonl", [{"concept": "c", "sense": "ar:مكتب|noun|word"}])
    assert morphology.write_unmeaned(tmp_path) == 2


def test_search_ranks_words_by_real_use(tmp_path, monkeypatch):
    from types import SimpleNamespace as W

    from wordpipe import frequency
    monkeypatch.setattr(frequency, "read", lambda lang, d: {"head": {"zipf": 5.4}, "heed": {"zipf": 3.1}})
    words = {k: W(lemma=k, pop=pop, master=False) for k, pop in [("heed", 90), ("head", 20), ("headache", 500), ("head start", 700)]}
    assert publish.by_frequency(W(lang="en", words=words), tmp_path) == 2
    # The dictionary's own order is only for words with no frequency, after all that have one.
    assert sorted(words, key=lambda k: -words[k].pop) == ["head", "heed", "head start", "headache"]


def test_a_listed_form_is_linked_to_its_word():
    def word(i, pos="noun", **entry):
        return publish.Word(i, i[:2], i[3:], {"id": i, "lang": i[:2], "lemma": i[3:], "pos": pos, **entry})
    words = {w.id: w for w in [
        word("ar:رئيس", vocalized="رَئِيس", root="ر ء س", forms=["رُؤَسَاء", "رَئِيسَة"]),
        word("ar:رئيسة", vocalized="رَئِيسَة"),
        # The same letters with other vowels, or another part of speech, are another word.
        word("ar:رؤساء", vocalized="رَؤْساء"),
        word("en:saw", "noun"), word("en:see", "verb", forms=["saw", "seen"])]}
    assert publish.link_forms(words, {}) == 1
    e = words["ar:رئيسة"].entry
    assert e["of"] == ["ar:رئيس"] and e["root"] == "ر ء س"
    assert e["forms"] == ["رَئِيس", "رُؤَسَاء"]
    assert "of" not in words["ar:رؤساء"].entry and "of" not in words["en:saw"].entry


def test_split_cobbled_glosses():
    from wordpipe.publish import split_cobbled, split_translation

    assert split_cobbled("to split, to rip, to rive", "verb") == ["to split", "to rip", "to rive"]
    assert split_cobbled("cattle, oxen", "noun") == ["cattle", "oxen"]
    assert split_cobbled("to dig up, to gut", "verb") == ["to dig up", "to gut"]
    # Sentences, brackets, long parts and mixed lists stay whole.
    assert split_cobbled("A shade of colour; a tinge.", "noun") == ["A shade of colour; a tinge."]
    assert split_cobbled("loop (of metal), ring", "noun") == ["loop (of metal), ring"]
    assert split_cobbled("pejorative: people who resemble cattle", "noun") == ["pejorative: people who resemble cattle"]
    assert split_cobbled("to go, away", "verb") == ["to go, away"]
    assert split_cobbled("red, white and blue", "noun") == ["red, white and blue"]
    assert split_cobbled("something that is very large and heavy, a burden", "noun") == ["something that is very large and heavy, a burden"]
    assert split_translation("شق، مزق، فلق", 3) == ["شق", "مزق", "فلق"]
    assert split_translation("شق ومزق", 3) is None


def test_topic_labels_become_field_tags():
    assert publish.field_tags(["Medicine", "religion", "medicine", "sports"]) == ["medicine", "religious", "sport"]
    assert publish.usage_tags(["slang"], ["nautical"]) == {"usage": ["informal"], "domain": ["nautical"]}
    assert publish.usage_tags([], ["chess"]) == {"domain": ["chess"]}


def test_a_word_takes_the_root_of_its_own_vowels_not_of_its_spelling():
    from wordpipe.publish import _analyzer_root, _morph_index
    from wordpipe.morphology import bare
    idx = _morph_index()

    class W:
        def __init__(self, voc, pos):
            self.lemma, self.entry = voc, {"vocalized": voc, "pos": pos}

    root = lambda voc, pos: _analyzer_root(W(voc, pos), idx.get(bare(voc)) or [])[0]
    assert root("قُرْآن", "noun") == "ق ر ء"     # not ق ر ن of أَقْران
    assert root("آثَار", "noun") is None         # not ث ء ر of أَثْأَرَ; it takes أَثَر's as its plural
    assert root("دَمّ", "noun") == "د م م"
    assert root("دَال", "noun") is None          # the letter, not دَالّ
    assert root("إِنْ", "conj") is None          # not آن
    assert root("لِمَ", "adv") is None           # not لَمّ
    assert root("اِبْن", "noun") == "ب ن و"      # the analyzer has two; the dictionaries' one
    assert root("مَكَان", "noun") == "ك و ن"


def _alike(d):
    """Dictionary rows of words written alike, which are one word: عالَم and عالِم."""
    rows = {"ar": [
        {"w": "أم", "pos": "conj", "v": "أَمْ", "ety": "Univerbation of a and im.", "s": [{"g": "or"}]},
        {"w": "أم", "pos": "noun", "v": "أُمّ", "root": "ء م م", "ety": "From Proto-Semitic.", "s": [{"g": "mother"}]},
        {"w": "أم", "pos": "verb", "v": "أَمَّ", "root": "ء م م", "s": [{"g": "to lead"}]},
        {"w": "عالم", "pos": "noun", "v": "عَالَم", "ety": "Borrowed from Aramaic.", "s": [{"g": "world"}]},
        {"w": "عالم", "pos": "noun", "v": "عَالِم", "root": "ع ل م", "s": [{"g": "scholar"}]},
        {"w": "علم", "pos": "noun", "v": "عِلْم", "root": "ع ل م", "s": [{"g": "eye (organ)"}]}],
        "fa": [{"w": "گرم", "pos": "adj", "s": [{"g": "warm"}]}, {"w": "گرم", "pos": "noun", "s": [{"g": "gram"}]}]}
    step = lambda kind, l, t: [{"k": [kind], "n": [{"l": l, "t": t}]}]
    for lang, rs in rows.items():
        write_jsonl(d / "wiktionary" / lang / f"{lang}-001.jsonl", rs)
    write_jsonl(d / "etymology" / "ar" / "ar-001.jsonl", [
        {"w": "أم", "pos": "noun", "e": step("inh", "sem-pro", "*ʔimm-") + step("root", "ar", "ء م م")},
        {"w": "أم", "pos": "verb", "e": step("root", "ar", "ء م م")},
        {"w": "عالم", "pos": "noun", "e": step("bor", "arc", "עָלְמָא")},
        {"w": "عالم", "pos": "noun", "e": step("root", "ar", "ع ل م")},
        {"w": "عين", "pos": "noun", "e": step("der", "ar", "عَالِم")}])
    write_jsonl(d / "etymology" / "fa" / "fa-001.jsonl", [
        {"w": "گرم", "pos": "adj", "e": step("inh", "ira-pro", "*garmáh")}, {"w": "گرم", "pos": "noun", "e": step("bor", "fr", "gramme")}])


def _bucket_of(out, m, kind, key):
    e = m["etymology"]
    return json.loads((out / "web" / "ety" / e["version"] / kind / f"{publish.bucket(key, e[kind]['count'])}.json").read_text(encoding="utf-8")).get(key)


def test_words_written_alike_are_one_word_with_every_reading(small_data, tmp_path):
    _alike(small_data)
    m, out = build(small_data, tmp_path)
    firsts = lambda wid: [t["e"][0]["n"][0]["t"] for t in _bucket_of(out, m, "tb", wid) or []]
    assert firsts("ar:أم") == ["*ʔimm-", "ء م م"] and firsts("ar:عالم") == ["עָלְמָא", "ع ل م"]
    assert firsts("fa:گرم") == ["*garmáh", "gramme"]
    # A tree that names one of them with its vowels leads to the word.
    assert _bucket_of(out, m, "tb", "ar:عين")[0]["e"][0]["n"][0]["i"] == "ar:عالم"
    assert _bucket_of(out, m, "gl", "ar|عالم#noun") == ["world", "scholar"]
    _, _, L, _ = publish.prepare(small_data, quiet=True)
    ar, fa = L["ar"].words, L["fa"].words
    assert not [i for lg in L.values() for i in lg.words if re.search(r":\d+$", i)]
    # Every reading's meanings are there, each with its own vowels, and the word itself has none.
    read = lambda w: {s["concept"]: s.get("vocalized") for s in w.senses}
    assert {"world": "عَالَم", "scholar": "عَالِم"}.items() <= read(ar["ar:عالم"]).items()
    assert {"mother": "أُمّ", "or_question": "أَمْ"}.items() <= read(ar["ar:أم"]).items()
    assert "أَمَّ" in read(ar["ar:أم"]).values() and not ar["ar:أم"].entry.get("vocalized")
    assert {"hot_temp", "gram"} <= set(read(fa["fa:گرم"]))
    # Both origins, each under its own reading; no one's sound; both Latin spellings are searched for.
    assert ar["ar:أم"].entry["etymology"] == "أُمّ: From Proto-Semitic. أَمْ: Univerbation of a and im."
    assert ar["ar:عالم"].entry["etymology"] == "عَالَم: Borrowed from Aramaic." and "ipa" not in ar["ar:عالم"].entry
    assert set(ar["ar:عالم"].entry["forms"]) >= {"عوالم", "علماء"}
    assert {"alam", "alim"} <= {k.replace("ʿ", "") for k in ar["ar:عالم"].keys}


def _said(own, readings, shown="مَلَك", kinds={}, pos="noun"):
    """What the card of a meaning says of ملك when dictionaries give it `own` vowels there, of these `readings`."""
    w = publish.Word("ar:ملك", "ar", "ملك", {"vocalized": shown, "pos": "noun"}, [{"concept": "c", "pos": pos}])
    kind = lambda v: kinds.get(v, "noun")
    publish._say_readings(w, {"c": {publish._reading(v, kind(v)): v for v in own}},
                          {publish._reading(v, kind(v)): (v, {kind(v)}) for v in readings}, defaultdict(int))
    return w.senses[0].get("vocalized")


def test_a_meaning_has_the_vowels_its_word_is_read_with_there():
    three = ["مَلَك", "مَلِك", "مُلْك"]
    assert _said(["مَلِك"], three) == "مَلِك"
    assert _said(["مَلَكٌ"], three) is None                     # the entry's own, however it is written
    assert _said([], three) == "ملك"                             # no dictionary says which: never a guess
    assert _said([], three[:1]) is None                          # it has one reading only
    assert _said(["مَلِك", "مُلْك"], three) == "مَلِك، مُلْك"      # dictionaries give the meaning to both
    assert _said([], ["رَامِح", "رَامَحَ"], "رَامَحَ", {"رَامَحَ": "verb"}) == "رَامِح"   # the only noun of the two
    # The angel and the verb "to own" have the same vowels but the last.
    verb = {"مَلَكَ": "verb", "مَلَّكَ": "verb"}
    assert _said(["مَلَكَ"], ["مَلَك", "مَلَكَ"], kinds=verb, pos="verb") == "مَلَكَ" and _said(["مَلَك"], ["مَلَك", "مَلَكَ"], kinds=verb) is None
    assert _said([], ["مَلَك", "مَلَكَ"], kinds=verb, pos="verb") == "مَلَكَ"
    assert _said(["مِلْك", "مَلَّكَ"], ["مِلْك", "مَلَّكَ"], kinds=verb) == "مِلْك"    # said of a noun and of a verb: this one is the noun
    # The vowels left out are not another reading; other vowels are, and so is a letter that isn't doubled.
    assert _said([], ["تدنّى", "تَدَنَّى"], "تَدَنَّى") is None and _said(["تدنّى"], ["تدنّى", "تَدَنَّى"], "تَدَنَّى") is None
    assert _said(["قَدْر"], ["قَدْر", "قَدَر"], "قَدَر") == "قَدْر" and _said(["أَمْ"], ["أُمّ", "أَمْ", "أَمَّ"], "أُمّ") == "أَمْ"


def test_a_reading_shows_every_vowel_a_source_writes():
    say = lambda own, others, shown: publish._fullest(own, {*others, shown})
    assert say("مُواجهة", [], "مُوَاجَهَة") == "مُوَاجَهَة" and say("شمالاً", [], "شِمَالًا") == "شِمَالًا"
    assert say("زَهْرِي", [], "زَهْرِيّ") == "زَهْرِيّ" and say("سوغ", [], "سَوَّغَ") == "سَوَّغَ" and say("أَن", [], "أَنَّ") == "أَن"
    # Two readings fit, or the marks don't: as it is written.
    assert say("مُبْتكر", ["مُبْتَكِر"], "مُبْتَكَر") == "مُبْتكر"
    assert say("قَدْر", [], "قَدَر") == "قَدْر" and say("وَإِلَا", [], "وَإِلَّا") == "وَإِلَا" and say("مَنْزِلِيّ", [], "مَنْزَلِيّ") == "مَنْزِلِيّ"


def test_each_link_to_a_whole_word_has_its_own_vowels(small_data, tmp_path):
    """The English WordNet meanings of one Arabic spelling, each written with its vowels."""
    p = small_data / "linked" / "ar" / "links-001.jsonl"
    rows = [json.loads(x) for x in p.read_text(encoding="utf-8").splitlines()]
    write_jsonl(p, rows + [{**rows[0], "sense": "ar:وإلا|conj|word", "word": "وإلا", "pos": "conj", "concept": c, "vocalized": v}
                           for c, v in (("wk_eye", "وَإِلَا"), ("wk_ball", "وَإِلَّا"))])
    _, _, L, _ = publish.prepare(small_data, quiet=True, read=lambda lang, _d: (ROWS[lang], []))
    w = L["ar"].words["ar:وإلا"]
    assert w.entry["vocalized"] == "وَإِلَا" and [s.get("vocalized") for s in w.senses] == [None, "وَإِلَّا"]


def test_the_old_word_data_stays_until_the_new_is_ready(small_data, tmp_path, monkeypatch):
    _, out = build(small_data, tmp_path)
    before = {p: p.read_bytes() for d in ("web", "site") for p in (out / d).rglob("*") if p.is_file()}
    write_jsonl(small_data / "examples" / "en" / "examples-001.jsonl", [{"w": "eye", "ex": [{"id": 1, "t": "Open your eyes."}]}])
    with monkeypatch.context() as m:
        def stop(*a, **k):
            raise KeyboardInterrupt
        m.setattr(publish, "write_etymology", stop)
        with pytest.raises(KeyboardInterrupt):
            build(small_data, tmp_path)
    assert {p: p.read_bytes() for d in ("web", "site") for p in (out / d).rglob("*") if p.is_file()} == before
    # The next build is whole, with nothing left over from either.
    manifest, _ = build(small_data, tmp_path)
    fresh, clean = build(small_data, tmp_path, "clean")
    files = lambda o: sorted(str(p.relative_to(o)) for p in (o / "web").rglob("*") if p.is_file())
    assert manifest == fresh and files(out) == files(clean) and not [p for p in (out / "tmp").iterdir() if p.is_dir()]


def test_a_change_beside_the_entries_gives_a_new_version(small_data, tmp_path):
    first, _ = build(small_data, tmp_path, "a")
    version = lambda m, lang="en": m["languages"][lang]["version"]
    # The words of an example, which the entry doesn't hold.
    write_jsonl(small_data / "examples" / "en" / "examples-001.jsonl", [{"w": "eye", "ex": [{"id": 1, "t": "Open your eyes."}]}])
    second, _ = build(small_data, tmp_path, "b")
    assert version(second) != version(first) and version(second, "it") == version(first, "it")
    # A form that only the search knows.
    more = {**ROWS, "en": [*ROWS["en"], {"w": "een", "pos": "noun", "of": ["eye"]}]}
    out = tmp_path / "c"
    third = publish.build_all(small_data, out / "web", out / "site", quiet=True, read=lambda lang, _d: (more[lang], []), tmp_dir=out / "tmp")
    assert version(third) != version(second) and version(third, "it") == version(second, "it")


def test_a_folder_of_words_is_named_by_what_is_in_it(small_data, tmp_path, monkeypatch):
    first, out = build(small_data, tmp_path, "a")
    for lang, m in first["languages"].items():
        folder = out / "web" / lang / m["version"]
        assert folder.is_dir() and [p.name for p in folder.parent.iterdir()] == [m["version"]]
    assert [p.name for p in (out / "web" / "concepts").iterdir()] == [first["concepts"]["version"]]
    # The same words cut into other files: a device that has read some of the old ones must not read these as theirs.
    monkeypatch.setattr(publish, "_bucket_count", lambda _n: 32)
    second, _ = build(small_data, tmp_path, "b")
    assert all(second["languages"][x]["version"] != first["languages"][x]["version"] for x in first["languages"])
    assert second["concepts"]["version"] != first["concepts"]["version"] and second["data_version"] != first["data_version"]


def test_letters_that_take_two_places_in_a_string_are_packed_whole(small_data, tmp_path):
    # Two Gothic words that differ first in a letter whose first half is the same. The packing reads every word back.
    more = {**ROWS, "en": [*ROWS["en"], *({"w": w, "pos": "noun", "of": ["eye"]} for w in ("𐌰𐌿𐌲𐍉", "𐌰𐌿𐌲𐌰", "𐌰𐌿𐌲"))]}
    out = tmp_path / "out"
    m = publish.build_all(small_data, out / "web", out / "site", quiet=True, read=lambda lang, _d: (more[lang], []), tmp_dir=out / "tmp")
    keys = {k for p in (out / "web" / "en" / m["languages"]["en"]["version"] / "kb").iterdir() for k in json.loads(p.read_text(encoding="utf-8"))}
    assert {"𐌰𐌿𐌲𐍉", "𐌰𐌿𐌲𐌰", "𐌰𐌿𐌲"} <= keys


def test_a_word_that_is_only_another_spelling_waits_for_a_meaning(tmp_path):
    from wordpipe import morphology
    write_jsonl(tmp_path / "morphology" / "ar.jsonl", [{"w": w, "v": w, "root": "ك ت ب", "pos": "noun"} for w in ("كتاب", "كتيب")])
    write_jsonl(tmp_path / "wiktionary" / "ar" / "a.jsonl", [
        {"w": "كتاب", "pos": "noun", "s": [{"g": "book"}]}, {"w": "كتيب", "pos": "noun", "s": [{"g": "alternative form of كتاب", "alt": ["كتاب"]}]}])
    assert morphology.write_unmeaned(tmp_path) == 1
    assert "كتيب" in (tmp_path / "morphology" / "ar-unmeaned.jsonl").read_text(encoding="utf-8")


@pytest.mark.parametrize("stop", [OSError, KeyboardInterrupt])
def test_the_words_that_were_there_stay_when_putting_new_ones_in_place_is_stopped(tmp_path, monkeypatch, stop):
    new, ready = tmp_path / "tmp" / "web", tmp_path / "static" / "data"
    for folder, text in ((new, "new"), (ready, "old")):
        folder.mkdir(parents=True)
        (folder / "manifest.json").write_text(text, encoding="utf-8")
    move = publish.shutil.move

    def stopped(a, b):
        if a == new:
            ready.mkdir()  # it had begun
            raise stop
        return move(a, b)
    monkeypatch.setattr(publish.shutil, "move", stopped)
    with pytest.raises(stop):
        publish._put_in_place(new, ready)
    assert (ready / "manifest.json").read_text(encoding="utf-8") == "old"


def test_a_meaning_that_only_names_an_english_word_has_it_for_translation():
    def lang(code, words):
        lg = publish.Language(code, {}, {}, {})
        for wid, senses in words.items():
            w = publish.Word(id=wid, lang=code, lemma=wid[3:], entry={"pos": senses[0]["pos"]})
            w.senses = senses
            lg.words[wid] = w
        return lg

    def own(pos, gloss, name="Wiktionary"):
        return {"concept": f"x|{pos}|{gloss}", "pos": pos, "status": "proposed", "sources": [{"type": "dictionary", "name": name}], "unlinked": True, "gl": "en", "gloss": gloss, "own": gloss}

    L = {
        "en": lang("en", {"en:yes": [own("intj", "Used to agree.")], "en:book": [own("noun", "Bound pages.")], "en:eat": [own("verb", "To take in food.")]}),
        "ar": lang("ar", {"ar:نعم": [own("adv", "yes"), own("verb", "to live in comfort"), own("intj", "Yes.", "Wikidata")], "ar:كتاب": [own("noun", "a book"), own("verb", "to book")], "ar:أكل": [own("verb", "to eat")]}),
    }
    assert publish.name_english(L) == {"named": 3, "merged": 1}
    yes, comfort = L["ar"].words["ar:نعم"].senses
    assert yes["names"] == "en:yes" and [x["name"] for x in yes["sources"]] == ["Wiktionary", "Wikidata"]
    assert "names" not in comfort
    # The noun only: English "book" is no verb here.
    assert [s.get("names") for s in L["ar"].words["ar:كتاب"].senses] == ["en:book", None]
    assert publish.pack_sense(yes, "adv")[4]["w"] == "en:yes"


def test_a_meaning_said_twice_keeps_the_topic_of_either():
    word = lambda wid, senses: publish.Word(id=wid, lang=wid[:2], lemma=wid[3:], entry={"pos": "adj"}, senses=senses)
    own = lambda **tags: {"concept": f"x|{len(tags)}", "pos": "adj", "status": "proposed", "sources": [], "unlinked": True, "gl": "en", "gloss": "Cretaceous", "own": "Cretaceous", **({"tags": tags} if tags else {})}
    L = {l: publish.Language(l, {}, {}, {}) for l in ("en", "it")}
    L["en"].words["en:Cretaceous"] = word("en:Cretaceous", [own()])
    L["it"].words = {"it:a": word("it:a", [own(usage=["formal"]), own(usage=["rare"], domain=["geology"])]),
                     "it:b": word("it:b", [own(domain=["history"]), own(domain=["geology", "history"])]), "it:c": word("it:c", [own(), own()])}
    assert publish.name_english(L)["merged"] == 3
    assert [L["it"].words[f"it:{x}"].senses[0].get("tags") for x in "abc"] == [{"usage": ["formal"], "domain": ["geology"]}, {"domain": ["history", "geology"]}, None]


def test_an_earlier_form_is_found_without_its_marks_and_by_how_it_is_read():
    # The same values are checked in web/src/lib/etymology.test.ts.
    assert publish.step_key("*pel-") == "pel"
    assert publish.step_key("poliō") == "polio"
    assert publish.step_key("ὀφθαλμός") == "οφθαλμος"
    assert publish.step_key("أَكَلَ") == "اكل"
    trees = {"en:polish": [{"p": ["verb"], "e": [{"k": ["bor"], "n": [{"l": "la", "t": "poliō"}, {"l": "grc", "t": "φίλος", "r": "phílos"}, {"l": "en", "t": "-ish"}, {"l": "en", "t": "polite", "i": "en:polite"}]}]}],
             "it:pulire": [{"p": ["verb"], "e": [{"k": ["inh"], "n": [{"l": "la", "t": "poliō"}]}]}]}
    st = publish.step_index(trees, {"la|poliō": ["to polish, to smooth"]})
    polio, philos = ["la", "poliō", "en:polish", 2, 0, "to polish, to smooth"], ["grc", "φίλος", "en:polish", 1, "phílos"]
    assert st == {"pol": [polio], "phi": [philos], "φιλ": [philos], "po": [polio], "ph": [philos], "φι": [philos]}


def test_two_letters_find_the_forms_that_are_no_longer_and_those_in_the_most_trees(monkeypatch):
    monkeypatch.setattr(publish, "STEP_TWO", 2)
    form = lambda t: {"p": [], "e": [{"k": ["inh"], "n": [{"l": "la", "t": t}]}]}
    trees = {**{f"en:a{i}": [form("oculus"), form("ocior")] for i in range(3)}, "en:b": [form("octo"), form("oc")]}
    st = publish.step_index(trees, {})
    # The short one is there however rare; the longer ones only as many as fit, the most common first.
    assert sorted(r[1] for r in st["oc"]) == ["oc", "ocior", "oculus"] and [r[1] for r in st["oct"]] == ["octo"]


def test_a_form_with_only_offensive_meanings_says_so():
    trees = {"en:x": [{"p": [], "e": [{"k": ["inh"], "n": [{"l": "ang", "t": "fūl"}, {"l": "ang", "t": "gōd"}, {"l": "ang", "t": "nān"}]}]}]}
    st = publish.step_index(trees, {"ang|fūl": ["a rude word", "another"], "ang|gōd": ["good", "a rude word"]},
                            {"ang|fūl": {"a rude word", "another"}, "ang|gōd": {"a rude word"}})
    assert st["ful"] == [["ang", "fūl", "en:x", 1, 0, "", 1]]
    # Older languages have no such labels: a rude English word in the meaning says it. Animals and plain words for the body stay.
    shown = lambda *gl: publish.step_index(trees, {"ang|nān": list(gl)})["nan"][0][5:]
    for x in ("to fuck", "to shit, defecate", "arse/ass, anus", "whore, prostitute", "to piss; to excrete urine"):
        assert shown(x) == ["", 1] and shown(x, "a rose") == ["a rose"], x
    for x in ("donkey, ass", "cock, a male bird", "bitch (female dog)", "arsenic", "penis", "assassin", "fissure, chink", "Scunthorpe"):
        assert shown(x) == [x], x
    assert st["god"] == [["ang", "gōd", "en:x", 1, 0, "good"]] and st["nan"] == [["ang", "nān", "en:x", 1]]


def test_rebuilt_roots_are_found_affixes_are_not_and_a_form_counts_once_in_a_tree():
    root = {"l": "ine-pro", "t": "*pel-"}
    trees = {"en:full": [{"p": ["adj"], "e": [{"k": ["inh"], "n": [{**root}, {"l": "gem-pro", "t": "*-az"}, {"l": "la", "t": "re-"}]}, {"k": ["inh"], "n": [{**root}]}]}],
             "it:pieno": [{"p": ["adj"], "e": [{"k": ["inh"], "n": [{**root}]}]}]}
    gl = {"ine-pro|*pel-": ["a rude word", "to fill"]}
    st = publish.step_index(trees, gl, {"ine-pro|*pel-": {"a rude word"}})
    pel = ["ine-pro", "*pel-", "en:full", 2, 0, "to fill"]
    assert st == {"pel": [pel], "pe": [pel]}


def test_every_label_the_app_hides_keeps_a_meaning_out_of_the_search():
    assert {"offensive", "vulgar", "derogatory", "slur", "pejorative", "taboo"} <= publish._RUDE_TAGS
    assert not {"slang", "rare", "old"} & publish._RUDE_TAGS
