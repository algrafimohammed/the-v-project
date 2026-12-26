"""Review helpers: a queue of proposed links, and approve or reject commands that edit the JSONL master."""
from __future__ import annotations

import datetime as dt
import json
from pathlib import Path

from . import LANGS
from .data import DATA, REPO, load


def queue(data_dir: Path = DATA, out: Path = REPO / "build" / "review.md") -> int:
    """Write build/review.md: every proposed link, least confident first."""
    ds = load(data_dir)
    gloss = {ln.row["id"]: ln.row["gloss"]["en"] for ln in ds.concepts}
    proposed = [ln.row for ln in ds.links if ln.row["status"] == "proposed"]
    proposed.sort(key=lambda l: (l.get("confidence", 1.0), l["entry"], l["rank"]))
    lines = ["# Review queue", "", f"{len(proposed)} proposed links, least confident first.", "",
             "| Confidence | Entry | Concept | Meaning (English gloss) | Tags |", "|---|---|---|---|---|"]
    for l in proposed:
        tags = ", ".join(f"{k}: {'/'.join(v)}" for k, v in l.get("tags", {}).items() if k != "region")
        lines.append(f"| {l.get('confidence', '')} | {l['entry']} | `{l['concept']}` | {gloss.get(l['concept'], '?')} | {tags} |")
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text("\n".join(lines) + "\n", encoding="utf-8", newline="\n")
    print(f"{len(proposed)} proposed links written to {out.relative_to(REPO) if out.is_relative_to(REPO) else out}")
    return 0


def set_status(entry: str, concept: str, status: str, by: str, note: str | None = None, data_dir: Path = DATA) -> int:
    """Approve or reject one link in place. The rest of the file is left byte for byte as it was."""
    by = by.strip()
    if not by:
        print("Say who reviewed it: --by needs a name")
        return 1
    lang = entry.split(":", 1)[0]
    if lang not in LANGS:
        print(f"Unknown language in entry id {entry!r}")
        return 1
    path = data_dir / lang / "links.jsonl"
    rows = path.read_text(encoding="utf-8").splitlines()
    for i, raw in enumerate(rows):
        if not raw.strip():
            continue
        row = json.loads(raw)
        if row["entry"] == entry and row["concept"] == concept:
            row["status"] = status
            row["review"] = {"by": by, "date": dt.date.today().isoformat()}
            if note:
                row["review"]["note"] = note
            rows[i] = json.dumps(row, ensure_ascii=False, separators=(",", ":"))
            path.write_text("\n".join(rows) + "\n", encoding="utf-8", newline="\n")
            print(f"{entry} → {concept}: {status}")
            return 0
    print(f"No link from {entry!r} to {concept!r} in {path.relative_to(REPO)}")
    return 1
