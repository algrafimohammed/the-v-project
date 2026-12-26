import json
import sqlite3

from wordpipe.build import build
from wordpipe.review import set_status
from conftest import ROWS


def _build(data, out):
    return build(data, out / "build", out / "web", quiet=True, read=lambda lang, _d: (ROWS[lang], []))


def test_build_writes_working_db_and_downloads(tmp_path, small_data):
    m = _build(small_data, tmp_path)
    db = sqlite3.connect(tmp_path / "build" / "work.sqlite")
    assert db.execute("SELECT count(*) FROM entries").fetchone()[0] > 200
    assert (tmp_path / "web" / "manifest.json").exists()
    assert json.loads((tmp_path / "build" / "site" / "manifest.json").read_text(encoding="utf-8"))["data_version"] == m["data_version"]
    assert set(m["languages"]) == {"ar", "en", "it", "fa"}


def test_data_version_changes_with_data(tmp_path, small_data):
    v1 = _build(small_data, tmp_path / "1")["data_version"]
    assert set_status("en:eye", "needle_eye", "approved", "test", data_dir=small_data) == 0
    v2 = _build(small_data, tmp_path / "2")["data_version"]
    assert v1 != v2


def test_approve_keeps_other_lines(data_copy):
    path = data_copy / "en" / "links.jsonl"
    before = path.read_text(encoding="utf-8").splitlines()
    # A decision without a name would stop the next build.
    assert set_status("en:eye", "needle_eye", "approved", "  ", data_dir=data_copy) == 1
    assert path.read_text(encoding="utf-8").splitlines() == before
    set_status("en:eye", "needle_eye", "approved", "Mohammed", data_dir=data_copy)
    after = path.read_text(encoding="utf-8").splitlines()
    changed = [i for i, (a, b) in enumerate(zip(before, after)) if a != b]
    assert len(changed) == 1
    row = json.loads(after[changed[0]])
    assert row["status"] == "approved" and row["review"]["by"] == "Mohammed"
