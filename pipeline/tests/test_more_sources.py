import json
import zipfile

from wordpipe import clics, ipadict, lilak, morphit, northeuralex, wikimatrix, wold, wordnet
from wordpipe.linking import CONFIDENCE, link


def en(word, pos, senses, tables=()):
    return {"w": word, "pos": pos, "s": [{"g": g} for g in senses], "t": list(tables)}


def fx(word, pos, senses, **kw):
    return {"w": word, "pos": pos, "s": [{"g": g} for g in senses], **kw}


# --- NorthEuraLex ------------------------------------------------------------------------------

def test_northeuralex_rows_carry_ipa_and_the_meaning(tmp_path, monkeypatch):
    src = tmp_path / "nel"
    src.mkdir()
    (src / "parameters.csv").write_text(
        "ID,Name,Concepticon_ID,Concepticon_Gloss,NorthEuralex_Gloss\n1_eye,eye,1248,EYE,Auge::N\n", encoding="utf-8")
    (src / "forms.csv").write_text(
        "ID,Local_ID,Language_ID,Parameter_ID,Value,Form\n"
        "arb-1,,arb,1_eye,عَين,ʕain\npes-1,,pes,1_eye,چشم,t͡ʃæʃm\nfin-1,,fin,1_eye,silmä,silmæ\n", encoding="utf-8")
    out = tmp_path / "sources"
    monkeypatch.setattr("wordpipe.sources.OUT", out)
    northeuralex.trim(src)
    ar = json.loads((out / "northeuralex" / "ar" / "ar-001.jsonl").read_text(encoding="utf-8"))
    assert ar == {"w": "عين", "v": "عَين", "pos": "noun", "src": "northeuralex", "ipa": "/ʕain/",
                  "s": [{"g": "eye", "gl": "en", "item": "nel:1"}], "concepticon": "1248"}
    assert not (out / "northeuralex" / "en" / "en-001.jsonl").exists()  # no English row given


def test_a_northeuralex_meaning_links_its_words_and_records_concepticon():
    eye = en("eye", "noun", ["An organ through which animals see.", "A hole in a needle."], [{"s": "organ", "l": "it", "w": "occhio", "i": 0}])
    rows = {
        "en": [{"w": "eye", "pos": "noun", "src": "northeuralex", "s": [{"g": "eye", "gl": "en", "item": "nel:1"}], "concepticon": "1248"}],
        "it": [{"w": "occhio", "pos": "noun", "src": "northeuralex", "s": [{"g": "eye", "gl": "en", "item": "nel:1"}], "concepticon": "1248"}],
        "fa": [{"w": "چشم", "pos": "noun", "src": "northeuralex", "s": [{"g": "eye", "gl": "en", "item": "nel:1"}], "concepticon": "1248"}],
    }
    r = link({"en": [eye], "it": [fx("occhio", "noun", ["eye", "hilum"])], "fa": []}, [], rows)
    [fa] = r.links["fa"]
    assert fa["method"] == "northeuralex-sense" and fa["confidence"] == CONFIDENCE["northeuralex-sense"]
    concept = next(c for c in r.concepts if c["id"] == fa["concept"])
    assert concept["concepticon"] == ["1248"]
    assert fa["concept"] == r.links["it"][0]["concept"]  # joined the Wiktionary concept occhio is already in


# --- Open English Wordnet ----------------------------------------------------------------------

def test_open_english_wordnet_maps_to_princeton_ids_and_folds_long_lines(tmp_path):
    (tmp_path / "noun.body.yaml").write_text(
        "05223633-n:\n  definition:\n  - the entire physical structure of an organism (an animal,\n    plant, or human being)\n"
        "  ili: i64381\n  members:\n  - body\n  - organic structure\n  partOfSpeech: n\n", encoding="utf-8")
    ili = tmp_path / "ili.tab"
    ili.write_text("i64381\t05216365-n\n", encoding="utf-8")
    got = wordnet.read_oewn(tmp_path, ili)
    assert got == {"05216365-n": {"en": ["body", "organic structure"],
                                  "gloss": "the entire physical structure of an organism (an animal, plant, or human being)"}}


# --- Lilak -------------------------------------------------------------------------------------

def test_lilak_forms_follow_its_rules(tmp_path):
    (tmp_path / "lexicon").write_text(
        "### word,pos,offensive,ends_with_vowel,ends_with_aah_uh\nکتاب,noun_singular,,,\nخانه,noun_singular,,1,\n"
        "رفتم,verb,,,\nنمی‌رفتند,verb,,,\n", encoding="utf-8")
    (tmp_path / "affixes").write_text(
        "SFX sg N 1\nSFX sg 0 \u200cها/FFWW .\nSFX sd N 1\nSFX sd 0 ها/FFWW .\nSFX sj N 1\nSFX sj 0 ان/sa .\n"
        "SFX sm N 1\nSFX sm 0 \u200cای/FFWW .\nSFX so N 1\nSFX so 0 ست/FFWW .\n", encoding="utf-8")
    import wordpipe.sources as src
    out = tmp_path / "out"
    old = src.OUT
    try:
        src.OUT = out
        lilak.trim(tmp_path, known_verbs={"رفتن"})
    finally:
        src.OUT = old
    rows = {(r["w"], r["pos"]): r for r in map(json.loads, (out / "lilak" / "fa" / "fa-001.jsonl").read_text(encoding="utf-8").splitlines())}
    assert "کتاب\u200cها" in rows[("کتاب", "noun")]["forms"]
    assert "کتابان" not in rows[("کتاب", "noun")]["forms"]  # -ان is left out
    assert "کتابست" not in rows[("کتاب", "noun")]["forms"]  # copula endings are left out
    assert "خانه\u200cای" in rows[("خانه", "noun")]["forms"]
    assert rows[("رفتن", "verb")]["forms"] == ["رفتم", "نمی\u200cرفتند"]


# --- WOLD --------------------------------------------------------------------------------------

def test_wold_keeps_the_recorded_borrowing_chain(tmp_path, monkeypatch):
    (tmp_path / "parameters.csv").write_text("ID,Name\n1-212,the soil\n", encoding="utf-8")
    (tmp_path / "forms.csv").write_text(
        "ID,Language_ID,Parameter_ID,Value,Borrowed,Age\nEnglish-1-212-1,English,1-212,soil,1. clearly borrowed,1300\n"
        "English-1-1-1,English,1-1,world,5. no evidence for borrowing,Proto-Germanic\n", encoding="utf-8")
    (tmp_path / "borrowings.csv").write_text(
        "ID,Target_Form_ID,Source_relation,Source_word,Source_meaning,Source_certain,Source_languoid\n"
        "1,English-1-212-1,immediate,seuil,ground,yes,French\n2,English-1-212-1,earlier,solum,ground,no,Latin\n", encoding="utf-8")
    out = tmp_path / "out"
    monkeypatch.setattr("wordpipe.sources.OUT", out)
    monkeypatch.setattr(wold, "language_codes", lambda: {"French": "fr", "Latin": "la"})
    wold.trim(tmp_path)
    rows = {r["w"]: r for r in map(json.loads, (out / "wold" / "en" / "en-001.jsonl").read_text(encoding="utf-8").splitlines())}
    assert rows["soil"]["borrowed"] == "clearly borrowed"
    assert rows["soil"]["e"] == [{"k": ["bor"], "n": [{"t": "seuil", "l": "fr", "ln": "French", "g": "ground",
                                                       "e": [{"k": ["der"], "n": [{"t": "solum", "l": "la", "ln": "Latin", "g": "ground", "u": 1}]}]}]}]
    assert "e" not in rows["world"]


def test_ipadict_fills_only_missing_single_pronunciations(tmp_path):
    text = "read\t/ˈɹɛd/, /ˈɹid/\nsandy\t/ˈsændi/\ntrader\t/ˈtɹeɪdɝ/\nus\t/ˈəs/\napril\t/ˈeɪpɹəɫ/\n"
    wk = [{"w": "read", "pos": "verb"}, {"w": "sandy", "pos": "adj"}, {"w": "trader", "pos": "noun", "ipa": "/ˈtɹeɪdə(ɹ)/"},
          {"w": "US", "pos": "noun"}, {"w": "April", "pos": "noun"}]
    ipadict.trim(text, wk, out_dir=tmp_path)
    rows = {r["w"]: r["ipa"] for r in map(json.loads, (tmp_path / "ipadict" / "en" / "en-001.jsonl").read_text(encoding="utf-8").splitlines())}
    assert rows == {"sandy": "/ˈsændi/", "April": "/ˈeɪpɹəɫ/"}


# --- CLICS -------------------------------------------------------------------------------------

def _zip(path, name, text):
    with zipfile.ZipFile(path, "w") as z:
        z.writestr(name, text)


def test_clics_keeps_pairs_seen_in_two_families_and_marks_ours(tmp_path):
    _zip(tmp_path / "concepts.csv.zip", "concepts.csv", "ID,Concepticon_ID,Concepticon_Gloss,Family_Count\neye,1248,EYE,200\n")
    _zip(tmp_path / "colexifications.csv.zip", "colexifications.csv",
         "ID,Source_Concept,Target_Concept,Family_Count,Language_Count,Variety_Count,Languages\n"
         "1,EYE,SPRING,5,9,9,stan1318 abcd1234\n2,WORLD,DONKEY,1,1,1,thai1261\n")
    meta = clics.build(tmp_path, tmp_path / "out")
    pairs = [json.loads(x) for x in (tmp_path / "out" / "colexifications.jsonl").read_text(encoding="utf-8").splitlines()]
    assert pairs == [{"a": "EYE", "b": "SPRING", "families": 5, "languages": 9, "varieties": 9, "ours": ["ar"]}]
    assert meta["in_our_languages"]["ar"] == 1


# --- WikiMatrix --------------------------------------------------------------------------------

def test_wikimatrix_keeps_a_pair_showing_the_word_and_its_translation():
    lex = {"en": ({"eye", "close"}, {"eyes": {"eye"}}), "it": ({"occhio", "chiudere"}, {"occhi": {"occhio"}})}
    tr = {"en": {"eye": {("it", "occhio")}}, "it": {"occhio": {("en", "eye")}}}
    top = {"en": {"eye"}, "it": {"occhio"}}
    lines = ["1.20\tShe closed her eyes slowly.\tLei chiuse gli occhi lentamente.\n",
             "1.10\tHe has an eye for detail.\tHa un buon gusto per i dettagli.\n",   # no translation on the other side
             "1.05\tShe closed her eyes.\tShe closed her eyes.\n",                      # same text
             "1.00\tHe opened one eye then.\tAprì un occhio allora.\n"]                # below the score
    best = {}
    n = wikimatrix.scan("en", "it", lines, lex, tr, top, best)
    assert n == 2
    assert best[("en", "eye", "it")][1] == {"l": "it", "t": "She closed her eyes slowly.", "tr": "Lei chiuse gli occhi lentamente.", "m": "occhio", "s": 1.2}
    assert best[("it", "occhio", "en")][1]["m"] == "eye"
    assert len(best) == 2


# --- Morph-it! ---------------------------------------------------------------------------------

def test_morphit_keeps_known_lemmas_drops_joined_pronouns_and_caps_by_frequency(tmp_path, monkeypatch):
    monkeypatch.setattr(morphit, "MAX_FORMS", 2)
    text = ("occhi\tocchio\tNOUN-M:p\n"
            "vado\tandare\tVER:ind+pres+1+s\nva\tandare\tVER:ind+pres+3+s\nandavamo\tandare\tVER:ind+impf+1+p\n"
            "andarci\tandare\tVER:inf+pres+ci\n"
            "Roma\tRoma\tNPR\nfoo\tfoo\tNOUN-M:s\n")
    morphit.trim_text(text, known={("occhio", "noun"), ("andare", "verb")}, freq={"va": 6.0, "vado": 5.0},
                      out_dir=tmp_path)
    rows = {r["w"]: r for r in map(json.loads, (tmp_path / "morphit" / "it" / "it-001.jsonl").read_text(encoding="utf-8").splitlines())}
    assert rows["occhio"]["forms"] == ["occhi"]
    assert rows["andare"]["forms"] == ["va", "vado"]          # andarci left out; andavamo past the cap
    assert set(rows) == {"occhio", "andare"}
    meta = json.loads((tmp_path / "morphit" / "it" / "meta.json").read_text(encoding="utf-8"))
    assert meta["left_out"] == {"joined_pronoun_forms": 1, "past_form_cap": 1}
