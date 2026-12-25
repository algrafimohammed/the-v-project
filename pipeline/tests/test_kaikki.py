import sqlite3
from pathlib import Path

from wordpipe.kaikki import ingest, map_tags

FIXTURE = Path(__file__).parent / "fixtures" / "kaikki-en-sample.jsonl"


def test_ingest_stages_known_words(tmp_path):
    db = tmp_path / "work.sqlite"
    counts = ingest(FIXTURE, "en", db_path=db)
    assert counts == {"words": 1, "senses": 3, "forms": 1, "translations": 4}
    con = sqlite3.connect(db)
    tags = con.execute("SELECT mapped_tags FROM kaikki_senses WHERE sense = 3").fetchone()[0]
    assert '"archaic"' in tags
    fa = [r[0] for r in con.execute("SELECT target_word FROM kaikki_translations WHERE target_lang = 'fa'")]
    assert "کلید" in fa  # Arabic kaf/yeh in a Persian translation are cleaned
    lic = con.execute("SELECT DISTINCT license FROM kaikki_senses").fetchall()
    assert len(lic) == 1 and "CC BY-SA" in lic[0][0]


def test_tag_mapping():
    assert map_tags(["archaic", "UK", "noise"], ["chess", "unknown"]) == {"period": ["archaic"], "region": ["uk"], "domain": ["chess"]}
