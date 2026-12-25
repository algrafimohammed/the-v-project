import bz2
import json

from wordpipe import itwiktionary, tatoeba, wikidata
from wordpipe.linking import CONFIDENCE, link


def en(word, pos, senses, tables=()):
    return {"w": word, "pos": pos, "s": [{"g": g} for g in senses], "t": list(tables)}


def fx(word, pos, senses, **kw):
    return {"w": word, "pos": pos, "s": [{"g": g} for g in senses], **kw}


# --- Italian Wiktionary --------------------------------------------------------------------

def test_itwikt_row_keeps_definitions_ipa_examples_and_app_translations():
    row = {"word": "banca", "lang_code": "it", "pos": "noun",
           "senses": [{"glosses": ["impresa che raccoglie risparmi"], "examples": [{"text": "vado in banca"}]},
                      {"glosses": ["definizione mancante; se vuoi, aggiungila tu"]},
                      {"glosses": ["plurale di banco"]}],
           "sounds": [{"ipa": "/ˈbaŋka/"}], "etymology_texts": ["dal germanico bank"],
           "forms": [{"form": "banche", "tags": ["plural"]}],
           "translations": [{"lang_code": "en", "word": "bank", "sense": "istituzione finanziaria"},
                            {"lang_code": "fa", "word": "بانك", "sense": "istituzione finanziaria"},
                            {"lang_code": "fr", "word": "banque", "sense": "istituzione finanziaria"}]}
    r = itwiktionary.trim_row(row)
    assert r["gl"] == "it" and r["src"] == "itwikt" and r["ipa"] == "/ˈbaŋka/"
    assert [s["g"] for s in r["s"]] == ["impresa che raccoglie risparmi"]
    assert r["s"][0]["ex"] == ["vado in banca"]
    assert r["forms"] == ["banche"] and r["ety"] == "dal germanico bank"
    assert {(t["l"], t["w"]) for t in r["t"]} == {("en", "bank"), ("fa", "بانک")}  # Persian keheh, no French


def test_itwikt_form_pages_are_left_out():
    row = {"word": "volontari", "lang_code": "it", "pos": "adj",
           "senses": [{"glosses": ["maschile plurale di volontario"], "form_of": [{"word": "volontario"}]}]}
    assert itwiktionary.trim_row(row) is None


# --- Wikidata --------------------------------------------------------------------------------

def _claim(prop, value):
    return {prop: [{"mainsnak": {"datavalue": {"value": value}}}]}


def test_wikidata_entity_keeps_forms_ipa_glosses_and_items():
    e = {"id": "L42", "language": "Q13955", "lexicalCategory": "Q1084", "lemmas": {"ar": {"value": "عَيْن"}},
         "forms": [{"representations": {"ar": {"value": "عَيْن"}}, "claims": _claim("P898", "ʕajn")},
                   {"representations": {"ar": {"value": "عُيُون"}}}],
         "senses": [{"id": "L42-S1", "glosses": {"en": {"value": "eye"}, "ar": {"value": "عضو"}},
                     "claims": _claim("P5137", {"id": "Q7364"})},
                    {"id": "L42-S2", "glosses": {"de": {"value": "Quelle"}}}]}
    r = wikidata.trim_entity(e)
    assert r["w"] == "عين" and r["v"] == "عَيْن" and r["pos"] == "noun" and r["id"] == "L42"
    assert r["ipa"] == "ʕajn" and r["forms"] == ["عُيُون"]
    assert r["s"] == [{"g": "eye", "gl": "en", "id": "L42-S1", "item": "Q7364"}]  # no German-only gloss


def test_wikidata_skips_unknown_languages_and_categories():
    assert wikidata.trim_entity({"id": "L1", "language": "Q188", "lexicalCategory": "Q1084", "lemmas": {"de": {"value": "Auge"}}}) is None
    assert wikidata.trim_entity({"id": "L2", "language": "Q652", "lexicalCategory": "Q111029", "lemmas": {"it": {"value": "x"}}}) is None


# --- Linking with the extra sources ----------------------------------------------------------

def test_a_wikidata_item_ties_a_new_persian_word_to_the_english_concept():
    eye = en("eye", "noun", ["An organ through which animals see.", "A hole in a needle."],
             [{"s": "organ", "l": "it", "w": "occhio", "i": 0}])
    occhio = fx("occhio", "noun", ["eye", "hilum"])
    wd_en = {"w": "eye", "pos": "noun", "id": "L1", "src": "wikidata", "s": [{"g": "organ of sight", "gl": "en", "id": "L1-S1", "item": "Q7364"}]}
    wd_fa = {"w": "دیده", "pos": "noun", "id": "L2", "src": "wikidata", "s": [{"g": "eye", "gl": "en", "id": "L2-S1", "item": "Q7364"}]}
    wd_it = {"w": "occhio", "pos": "noun", "id": "L3", "src": "wikidata", "s": [{"g": "organo della vista", "gl": "it", "id": "L3-S1", "item": "Q7364"}]}
    # occhio is already linked to the concept, and "organ" is shared: enough to pick it
    r = link({"en": [eye], "it": [occhio], "fa": []}, [], {"en": [wd_en], "fa": [wd_fa], "it": [wd_it]})
    [fa] = r.links["fa"]
    assert fa["method"] == "wikidata-sense" and fa["confidence"] == CONFIDENCE["wikidata-sense"]
    assert fa["concept"] == r.links["it"][0]["concept"]
    assert fa["dictionaries"] == ["Wikidata"]
    assert r.stats["new_words"]["fa"]["entries"] == 1
    concept = next(c for c in r.concepts if c["id"] == fa["concept"])
    assert concept["wikidata"] == ["Q7364"]


def test_an_italian_table_links_an_italian_only_word_by_its_label():
    sea = en("sea", "noun", ["A large body of salt water."], [{"s": "body of water", "l": "ar", "w": "بحر", "i": 0}])
    bahr = fx("بحر", "noun", ["sea"])
    it_row = {"w": "mare", "pos": "noun", "gl": "it", "src": "itwikt",
              "s": [{"g": "grande distesa di acqua salata"}, {"g": "grande quantità di qualcosa"}],
              "t": [{"s": "distesa di acqua", "l": "en", "w": "sea"}, {"s": "distesa di acqua", "l": "ar", "w": "بحر"}]}
    r = link({"en": [sea], "ar": [bahr], "it": []}, [], {"it": [it_row]})
    [it] = r.links["it"]
    assert it["gloss"] == "grande distesa di acqua salata" and it["gl"] == "it"
    assert it["method"] == "itwikt+it-label"
    assert it["concept"] == r.links["ar"][0]["concept"]
    assert [q["gloss"] for q in r.queue["it"]] == ["grande quantità di qualcosa"]
    assert r.queue["it"][0]["gl"] == "it" and r.queue["it"][0]["src"] == "itwikt"


def test_rows_for_words_wiktionary_has_do_not_add_duplicate_meanings():
    eye = en("eye", "noun", ["An organ through which animals see."], [{"s": "organ", "l": "it", "w": "occhio", "i": 0}])
    it_row = {"w": "occhio", "pos": "noun", "gl": "it", "src": "itwikt", "s": [{"g": "organo della vista"}]}
    r = link({"en": [eye], "it": [fx("occhio", "noun", ["eye"])]}, [], {"it": [it_row]})
    assert r.stats["new_words"]["it"]["entries"] == 0
    assert r.queue["it"] == []


# --- Tatoeba ---------------------------------------------------------------------------------

def _bz(path, lines):
    with bz2.open(path, "wt", encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")


def test_examples_match_words_and_forms_and_keep_translations(tmp_path, monkeypatch):
    src = tmp_path / "tat"
    src.mkdir()
    _bz(src / "ita_sentences.tsv.bz2", ["1\tita\tChiudi gli occhi e dormi adesso.", "2\tita\tSì."])
    _bz(src / "eng_sentences.tsv.bz2", ["3\teng\tClose your eyes and sleep now."])
    _bz(src / "ara_sentences.tsv.bz2", ["4\tara\tأغلق عينيك ونم الآن."])
    _bz(src / "pes_sentences.tsv.bz2", ["5\tpes\tچشمهایت را ببند."])
    for name in tatoeba.files_needed():
        if "_links" in name:
            _bz(src / name.split("/")[-1], ["1\t3"] if name.endswith("eng-ita_links.tsv.bz2") else ["0\t0"])
    lex = {"it": ({"occhio", "dormire"}, {"occhi": {"occhio"}}), "en": ({"eye"}, {"eyes": {"eye"}}),
           "ar": (set(), {}), "fa": (set(), {})}
    monkeypatch.setattr(tatoeba, "lexicon", lambda lang: lex[lang])
    meta = tatoeba.build(src, tmp_path / "out")
    rows = [json.loads(x) for x in (tmp_path / "out" / "it" / "examples-001.jsonl").read_text(encoding="utf-8").splitlines()]
    assert rows == [{"w": "occhio", "ex": [{"id": 1, "t": "Chiudi gli occhi e dormi adesso.", "tr": {"en": {"id": 3, "t": "Close your eyes and sleep now."}}}]}]
    assert meta["langs"]["en"]["words"] == 1  # English keeps only translated sentences


def test_arabic_tokens_lose_joined_prefixes():
    assert "بيت" in tatoeba.keys_of("والبيت", "ar")
    assert tatoeba.tokens("Ho qualcosa nell'occhio.") == ["ho", "qualcosa", "nell", "occhio"]
