import io
import zipfile

import pytest

from wordpipe import download, wordnet
from wordpipe.linking import CONFIDENCE, SOURCE_PENALTY, WORDNET_AGREES, link, write
from wordpipe.validate import validate_linked


def en(word, pos, senses, tables=()):
    return {"w": word, "pos": pos, "s": [{"g": g} for g in senses], "t": list(tables)}


def fx(word, pos, senses, **kw):
    return {"w": word, "pos": pos, "s": [{"g": g} for g in senses], **kw}


def t(label, lang, word, i=None):
    row = {"s": label, "l": lang, "w": word}
    if i is not None:
        row["i"] = i
    return row


def syn(sid, pos, gloss, english, ar=(), it=(), by_ar="awn", by_it="mwn"):
    row = {"id": sid, "pos": pos, "gloss": gloss, "en": list(english)}
    if ar:
        row["ar"] = [{"w": w, "by": [by_ar]} for w in ar]
    if it:
        row["it"] = [{"w": w, "by": [by_it]} for w in it]
    return row


EYE = en("eye", "noun", ["An organ through which animals see."], [t("organ", "it", "occhio", 0)])
OCCHIO = fx("occhio", "noun", ["eye", "hilum"])
AYN = fx("عين", "noun", ["eye (organ)", "spring (of water)"], v="عَيْن")
EYE_SYN = syn("05311054-n", "noun", "the organ of sight", ["eye", "oculus", "optic"], ar=["عَيْن"], it=["occhio"])


def test_a_synset_joins_the_wiktionary_concept_and_links_a_word_no_table_listed():
    eye = en("eye", "noun", ["An organ through which animals see.", "A hole in a needle."], [t("organ", "it", "occhio", 0)])
    r = link({"en": [eye], "it": [OCCHIO], "ar": [AYN]}, [EYE_SYN])
    [concept] = r.concepts
    assert concept["wordnet"] == ["05311054-n"]
    [ar] = r.links["ar"]
    assert ar["gloss"] == "eye (organ)" and ar["concept"] == concept["id"]
    assert ar["method"] == "wordnet+gloss"
    assert ar["confidence"] == round(CONFIDENCE["wordnet+gloss"] - SOURCE_PENALTY["Arabic WordNet"], 2)
    assert ar["dictionaries"] == ["Arabic WordNet"]
    assert r.stats["wordnet"]["matched-concepts"] == 1 and "new-concepts" not in r.stats["wordnet"]


def test_a_link_both_dictionaries_give_is_confirmed_not_doubled():
    plain = link({"en": [EYE], "it": [OCCHIO]})
    both = link({"en": [EYE], "it": [OCCHIO]}, [EYE_SYN])
    [before] = plain.links["it"]
    [after] = both.links["it"]
    assert after["method"] == before["method"] == "table+gloss"
    assert after["confidence"] == round(before["confidence"] + WORDNET_AGREES, 2)
    assert after["dictionaries"] == ["MultiWordNet", "Wiktionary"]
    assert both.stats["wordnet"]["confirmed:it"] == 1


def test_a_synset_with_no_matching_concept_becomes_its_own_and_links_english_too():
    hum = en("hum", "verb", ["To make a low droning sound.", "To be busy with activity."])
    ronzare = fx("ronzare", "verb", ["to buzz, to hum"])
    s = syn("02187510-v", "verb", "make a low continuous sound", ["hum", "buzz"], it=["ronzare", "ronzio continuo"])
    r = link({"en": [hum], "it": [ronzare]}, [s])
    [concept] = r.concepts
    assert concept["id"] == "wn_02187510-v" and concept["anchor"] == "en:hum|verb"
    assert {x["name"] for x in concept["sources"]} == {"Princeton WordNet 3.0", "MultiWordNet"}
    it = {x["word"]: x for x in r.links["it"]}
    assert it["ronzare"]["method"] == "wordnet+gloss"
    assert it["ronzio continuo"]["method"] == "wordnet-word-only"  # no Wiktionary page: linked as a word
    [en_row] = r.links["en"]
    assert en_row["gloss"] == "To make a low droning sound." and en_row["method"] == "en:wordnet-sense"


def test_a_synset_with_nothing_to_link_adds_no_concept():
    banco = fx("banco", "noun", ["bank (financial)", "bank (shoal)"])
    s = syn("09213565-n", "noun", "sloping land beside a body of water", ["bank"], it=["banco"])
    r = link({"en": [], "it": [banco]}, [s])
    assert r.concepts == []
    assert r.stats["wordnet"]["ambiguous:it"] == 1


def test_wordnet_links_pass_validation(tmp_path):
    hum = en("hum", "verb", ["To make a low droning sound."])
    s = syn("02187510-v", "verb", "make a low continuous sound", ["hum"], it=["ronzare"], ar=["طَنَّ"])
    r = link({"en": [EYE, hum], "it": [OCCHIO, fx("ronzare", "verb", ["to hum"])], "ar": [AYN]}, [EYE_SYN, s])
    write(r, tmp_path / "linked", tmp_path / "none")
    errors, counts = validate_linked(tmp_path / "linked")
    assert errors == []
    assert counts["concepts"] == 2


def _pwn_zip(path):
    data_noun = (
        "  1 This software and database is being provided to you\n"
        "05311054 08 n 03 eye 0 oculus 0 optic 0 000 | the organ of sight; \"he has good eyes\"\n"
    )
    with zipfile.ZipFile(path, "w") as z:
        z.writestr("wordnet/data.noun", data_noun)
        z.writestr("wordnet/data.verb", "")
        z.writestr("wordnet/data.adj", "00001740 00 s 01 able(a) 0 000 | having the means to do something\n")
        z.writestr("wordnet/data.adv", "")


def _oewn(folder):
    """The Open English Wordnet's files as trim reads them, with only the eye in them."""
    folder.mkdir()
    for name in wordnet.OEWN_FILES:
        (folder / f"{name}.yaml").write_text("", encoding="utf-8")
    (folder / "noun.body.yaml").write_text(
        "05318831-n:\n  definition:\n  - the organ of sight\n  ili: i64818\n  members:\n  - eye\n  - oculus\n  - optic\n",
        encoding="utf-8")
    (folder / "ili-map-pwn30.tab").write_text("i64818\t05311054-n\n", encoding="utf-8")


def test_trim_merges_the_wordnets_by_synset(tmp_path, monkeypatch):
    def offline(url, dest):
        raise AssertionError(f"the test has every file it needs, but {url} was asked for")

    monkeypatch.setattr(wordnet, "_download", offline)
    src = tmp_path / "src"
    (src / "arb").mkdir(parents=True)
    (src / "ita").mkdir()
    (src / "iwn").mkdir()
    (src / "fas").mkdir()
    (src / "fas" / "wn-data-fas.tab").write_text("# Persian Wordnet\tfas\turl\tFree to use\n05311054-n\tlemma\tچشم\n05311054-n\tlemma\tعيني\n", encoding="utf-8")
    _pwn_zip(src / "wordnet.zip")
    _oewn(src / "oewn")
    (src / "arb" / "wn-data-arb.tab").write_text(
        "# Arabic WordNet\tarb\turl\tCC BY SA 3.0\n05311054-n\tarb:lemma\tعَيْن\n05311054-n\tarb:lemma\t2\n00001740-s\tarb:lemma\tقادِر\n",
        encoding="utf-8")
    (src / "ita" / "wn-data-ita.tab").write_text("# MWN\n05311054-n\tita:lemma\tocchio\n99999999-n\tita:lemma\tnulla\n", encoding="utf-8")
    (src / "iwn" / "wn-data-ita.tab").write_text(
        "# IWN\n05311054-n\tita:lemma\tocchio\n05311054-n\tita:def\t0\torgano della vista\n", encoding="utf-8")
    meta = wordnet.trim(src, tmp_path / "out")
    rows = wordnet.read(tmp_path / "out")
    assert [r["id"] for r in rows] == ["00001740-a", "05311054-n"]
    eye = rows[1]
    assert eye["gloss"] == "the organ of sight" and eye["en"] == ["eye", "oculus", "optic"]
    assert eye["ar"] == [{"w": "عَيْن", "by": ["awn"]}]
    assert eye["it"] == [{"w": "occhio", "by": ["iwn", "mwn"]}]
    assert eye["def"] == {"it": "organo della vista"}
    assert eye["fa"] == [{"w": "چشم", "by": ["fwn"]}, {"w": "عینی", "by": ["fwn"]}]  # Arabic yeh made Persian
    assert "fwn" in meta["sources"]
    assert meta["counts"]["oewn:same"] == 1
    wordnet.trim(src, tmp_path / "out2", skip=["fwn"])
    assert all("fa" not in r for r in wordnet.read(tmp_path / "out2"))
    assert rows[0]["en"] == ["able"] and rows[0]["pos"] == "adj"
    assert meta["counts"]["awn:skipped-lemma"] == 1 and meta["counts"]["mwn:unknown-synset"] == 1


def test_validation_catches_a_bad_synset_row(tmp_path):
    from wordpipe.validate import validate_wordnet
    d = tmp_path / "wordnet"
    d.mkdir()
    (d / "synsets-001.jsonl").write_text(
        '{"id":"05311054-n","pos":"noun","gloss":"the organ of sight","en":["eye"],"ar":[{"w":"عین","by":["awn"]}]}\n'
        '{"id":"05311054-n","pos":"thing","gloss":"x","en":[]}\n', encoding="utf-8")
    errors, n = validate_wordnet(d)
    assert n == 1
    assert any("uses" in e for e in errors)          # Persian yeh in an Arabic word
    assert any("appears twice" in e for e in errors)
    assert any("pos" in e for e in errors)


def test_validation_lists_a_row_it_cannot_read_and_goes_on(tmp_path):
    from wordpipe.validate import validate_wordnet
    good = '{"id":"05311054-n","pos":"noun","gloss":"the organ of sight","en":["eye"]}'
    (tmp_path / "synsets-001.jsonl").write_text("\n".join(['null', '[]', '{"id":[]}', '{"id":"00001740-n","ar":["x"]}', good]) + "\n", encoding="utf-8")
    errors, n = validate_wordnet(tmp_path)
    assert n == 2 and {e.split(":")[1] for e in errors} == {"1", "2", "3", "4"}


def test_a_download_that_breaks_off_leaves_no_file(tmp_path, monkeypatch):
    class Cut:
        reads = [b"half of it"]
        def __enter__(self): return self
        def __exit__(self, *a): return False
        def read(self, n):
            if self.reads:
                return self.reads.pop()
            raise ConnectionResetError("cut")
    monkeypatch.setattr(download.urllib.request, "urlopen", lambda url, timeout: Cut())
    dest = tmp_path / "oewn" / "noun.body.yaml"
    with pytest.raises(OSError):
        wordnet._download("https://example.org/noun.body.yaml", dest)
    assert not dest.exists()
    whole = io.BytesIO(b"all of it")
    monkeypatch.setattr(download.urllib.request, "urlopen", lambda url, timeout: whole)
    assert wordnet._download("https://example.org/noun.body.yaml", dest).read_bytes() == b"all of it"
    assert [p.name for p in dest.parent.iterdir()] == [dest.name]
