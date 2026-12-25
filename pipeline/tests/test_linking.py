import json

from wordpipe import linking
from wordpipe.linking import CONFIDENCE, link, names, items, write
from wordpipe.validate import validate_linked


def en(word, pos, senses, tables):
    return {"w": word, "pos": pos, "s": [{"g": g} for g in senses], "t": tables}


def fx(word, pos, senses, **kw):
    return {"w": word, "pos": pos, "s": [{"g": g} for g in senses], **kw}


def t(label, lang, word, i=None):
    row = {"s": label, "l": lang, "w": word}
    if i is not None:
        row["i"] = i
    return row


def by_sense(result, lang):
    out = {}
    for r in result.links[lang]:
        out.setdefault(r["sense"], []).append(r)
    return out


def gloss_of(result, lang, word):
    return {r.get("gloss"): r for r in result.links[lang] if r["word"] == word}


EYE = en("eye", "noun", ["An organ through which animals see.", "A hole at the blunt end of a needle."], [
    t("organ", "ar", "عَيْن", 0), t("organ", "it", "occhio", 0),
    t("hole in needle", "it", "cruna", 1),
])
AYN = fx("عين", "noun", ["eye (organ)", "eye (organ); envy, the evil eye", "spring (of water)"], v="عَيْن")
OCCHIO = fx("occhio", "noun", ["eye", "hilum"])
CRUNA = fx("cruna", "noun", ["eye (of a needle)"])


def test_a_table_links_the_meaning_whose_gloss_names_the_english_word():
    r = link({"en": [EYE], "ar": [AYN], "it": [OCCHIO, CRUNA]})
    ar = gloss_of(r, "ar", "عين")
    assert set(ar) == {"eye (organ)"}  # not the subsense "envy, the evil eye", not "spring"
    assert ar["eye (organ)"]["method"] == "table+gloss" and ar["eye (organ)"]["confidence"] == CONFIDENCE["table+gloss"]
    organ = ar["eye (organ)"]["concept"]
    assert gloss_of(r, "it", "occhio")["eye"]["concept"] == organ
    assert gloss_of(r, "it", "cruna")["eye (of a needle)"]["concept"] != organ
    # The English side is tied to the meaning the table sits under.
    en_rows = {x["gloss"]: x for x in r.links["en"]}
    assert en_rows["An organ through which animals see."]["concept"] == organ
    assert en_rows["An organ through which animals see."]["method"] == "en:table-on-sense"


def test_meanings_not_reached_wait_in_the_queue():
    r = link({"en": [EYE], "ar": [AYN], "it": [OCCHIO, CRUNA]})
    q = {x["gloss"]: x for x in r.queue["ar"]}
    assert q["spring (of water)"]["reason"] == "no-translation"
    assert q["eye (organ); envy, the evil eye"]["reason"] == "no-translation"
    assert {x["gloss"] for x in r.queue["it"]} == {"hilum"}
    assert r.stats["coverage"]["ar"]["linked"] == 1 and r.stats["coverage"]["ar"]["senses"] == 3


def test_two_glosses_naming_the_word_with_nothing_to_tell_them_apart_are_not_guessed():
    english = en("bank", "noun", ["Land beside a river."], [t("edge of river", "it", "banco")])
    banco = fx("banco", "noun", ["bank (financial)", "bank (shoal)"])
    r = link({"en": [english], "it": [banco]})
    assert r.links["it"] == []
    assert {x["reason"] for x in r.queue["it"]} == {"ambiguous"}
    assert all(x["candidates"] == [r.concepts[0]["id"]] for x in r.queue["it"])


def test_the_label_can_tell_two_named_meanings_apart():
    english = en("bank", "noun", ["Land beside a river."], [t("edge of river", "it", "banco")])
    banco = fx("banco", "noun", ["bank (financial institution)", "bank (edge of a river)"])
    r = link({"en": [english], "it": [banco]})
    [row] = r.links["it"]
    assert row["gloss"] == "bank (edge of a river)" and row["method"] == "table+gloss+label"


def test_a_word_with_one_meaning_needs_a_shared_word_with_the_table():
    english = en("gasoline", "noun", ["Motor fuel."], [t("motor fuel", "ar", "بترول"), t("motor fuel", "fa", "بنزین")])
    r = link({"en": [english], "ar": [fx("بترول", "noun", ["petroleum, oil"])], "fa": [fx("بنزین", "noun", ["fuel for cars"])]})
    assert r.links["ar"] == [] and r.queue["ar"][0]["reason"] == "ambiguous"  # near synonym: review it
    assert r.links["fa"][0]["method"] == "table+only-sense"


def test_another_part_of_speech_is_not_linked():
    english = en("free", "adj", ["Not imprisoned."], [t("not imprisoned", "it", "libero")])
    r = link({"en": [english], "it": [fx("libero", "noun", ["sweeper (football)"])]})
    assert r.links["it"] == []
    assert r.stats["translation_items"]["items-unmatched:it"] == 1


def test_a_listed_word_without_a_page_is_linked_as_a_word():
    english = en("astronomer", "noun", ["One who studies astronomy."], [t("one who studies astronomy", "ar", "عَالِم فَلَك"), t("x", "fa", "see note (1)")])
    r = link({"en": [english], "ar": [], "fa": []})
    [row] = r.links["ar"]
    assert row["sense"] == "ar:عالم فلك|noun|word" and row["vocalized"] == "عَالِم فَلَك"
    assert row["method"] == "table-word-only"
    assert r.links["fa"] == []  # a note, not a word


def test_a_gloss_that_is_an_english_word_with_one_meaning_links_without_a_table():
    english = en("summary", "noun", ["A condensed presentation."], [t("condensed presentation", "it", "riassunto")])
    r = link({"en": [english], "fa": [fx("اختصار", "noun", ["summary"])], "it": [fx("riassunto", "noun", ["summary"])]})
    [row] = r.links["fa"]
    assert row["method"] == "gloss-names-word" and row["concept"] == r.links["it"][0]["concept"]


def test_generic_table_headings_take_the_english_meaning_as_gloss():
    english = en("dhokla", "noun", ["A steamed Gujarati snack."], [t("Translations", "it", "dhokla", 0)])
    r = link({"en": [english], "it": []})
    assert r.concepts[0]["gloss"]["en"] == "A steamed Gujarati snack."


def test_a_table_on_the_word_is_tied_to_the_meaning_its_label_shares_words_with():
    english = en("spring", "noun", ["The season of the year after winter.", "A place where water rises from the ground."],
                 [t("water rising from the ground", "it", "sorgente")])
    r = link({"en": [english], "it": [fx("sorgente", "noun", ["spring (of water)"])]})
    en_row = r.links["en"][0]
    assert en_row["gloss"].startswith("A place where water") and en_row["method"] == "en:label"
    english["s"].append({"g": "The ground near water."})  # now two meanings share words: link the word
    r = link({"en": [english], "it": []})
    assert r.links["en"][0]["sense"] == "en:spring|noun|word"


def test_ids_do_not_depend_on_order():
    a = link({"en": [EYE], "ar": [AYN], "it": [OCCHIO, CRUNA]})
    b = link({"en": [EYE], "ar": [AYN], "it": [CRUNA, OCCHIO]})
    assert [c["id"] for c in a.concepts] == [c["id"] for c in b.concepts]
    assert a.links == b.links


def test_gloss_helpers():
    assert items("eye (organ); envy, the evil eye") == {"eye", "envy", "evil eye"}
    assert items("to take") == {"take"}
    s = linking.Sense("x", "ar", "w", "noun", "", "", items("coop for domestic birds"))
    assert names(s, "coop")
    assert not names(linking.Sense("x", "it", "w", "noun", "", "", items("water closet")), "water")
    assert names(linking.Sense("x", "ar", "w", "noun", "", "", items("brain-washing")), "brainwashing")


def test_written_layer_passes_validation_and_catches_a_sense_both_linked_and_queued(tmp_path):
    r = link({"en": [EYE], "ar": [AYN], "it": [OCCHIO, CRUNA]})
    meta = write(r, tmp_path / "linked", tmp_path / "none")
    assert meta["coverage"]["ar"]["linked"] == 1
    errors, counts = validate_linked(tmp_path / "linked")
    assert errors == [] and counts["concepts"] == len(r.concepts)
    q = tmp_path / "linked" / "ar" / "queue-001.jsonl"
    linked_sense = r.links["ar"][0]["sense"]
    q.write_text(q.read_text(encoding="utf-8") + json.dumps(
        {"sense": linked_sense, "word": "عين", "pos": "noun", "gloss": "eye", "reason": "no-translation"}, ensure_ascii=False) + "\n",
        encoding="utf-8")
    errors, _ = validate_linked(tmp_path / "linked")
    assert any("linked and also waiting" in e for e in errors)


def test_the_plain_rendering_wins_when_the_label_favours_neither():
    english = en("head", "noun", ["The part of the body containing the brain."], [t("part of the body", "ar", "رَأْس", 0)])
    ras = fx("رأس", "noun", ["head", "head (enumerator for cattle)", "leader, chief"], v="رَأْس")
    r = link({"en": [english], "ar": [ras]})
    [row] = r.links["ar"]
    assert row["gloss"] == "head" and row["method"] == "table+gloss-plain"


def test_glosses_that_only_name_a_form_are_not_meanings():
    r = link({"en": [], "it": [fx("proteggimi", "verb", ["compound of proteggi, the second-person singular imperative form of proteggere, with mi"])]})
    assert r.queue["it"] == [] and r.stats["coverage"]["it"]["skipped:form-of"] == 1
