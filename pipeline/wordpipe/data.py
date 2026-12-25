"""Reading the JSONL master data."""
from __future__ import annotations

import json
from dataclasses import dataclass, field
from pathlib import Path

from . import LANGS

REPO = Path(__file__).resolve().parents[2]
DATA = REPO / "data"


@dataclass
class Line:
    path: Path
    number: int
    row: dict


@dataclass
class Dataset:
    concepts: list[Line] = field(default_factory=list)
    entries: list[Line] = field(default_factory=list)
    links: list[Line] = field(default_factory=list)
    tags: dict = field(default_factory=dict)
    errors: list[str] = field(default_factory=list)


def read_jsonl(path: Path, errors: list[str]) -> list[Line]:
    lines: list[Line] = []
    if not path.exists():
        errors.append(f"{path}: file is missing")
        return lines
    with path.open(encoding="utf-8") as f:
        for n, raw in enumerate(f, 1):
            if not raw.strip():
                continue
            try:
                row = json.loads(raw)
            except json.JSONDecodeError as exc:
                errors.append(f"{path.name}:{n}: not valid JSON ({exc.msg})")
                continue
            lines.append(Line(path, n, row))
    return lines


def load(data_dir: Path = DATA) -> Dataset:
    ds = Dataset()
    ds.concepts = read_jsonl(data_dir / "concepts.jsonl", ds.errors)
    for lang in LANGS:
        ds.entries += read_jsonl(data_dir / lang / "entries.jsonl", ds.errors)
        ds.links += read_jsonl(data_dir / lang / "links.jsonl", ds.errors)
    tags_path = data_dir / "tags.json"
    if tags_path.exists():
        ds.tags = json.loads(tags_path.read_text(encoding="utf-8"))
    else:
        ds.errors.append("tags.json is missing")
    return ds
