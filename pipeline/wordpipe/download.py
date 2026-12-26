"""One way to download a file for every source.

A file that is already there is used as it is, so a download gets its own name only once it is whole: one that
was cut off would otherwise be read as the source from then on.
"""
from __future__ import annotations

import urllib.request
from pathlib import Path


def download(url: str, dest: Path, timeout: int = 300) -> Path:
    dest.parent.mkdir(parents=True, exist_ok=True)
    part = dest.with_name(dest.name + ".part")
    got = 0
    with urllib.request.urlopen(url, timeout=timeout) as r, part.open("wb") as f:
        # The server's own count: a connection that closes early can look like the end of the file.
        said = getattr(r, "headers", None) and r.headers.get("Content-Length")
        while chunk := r.read(1 << 20):
            f.write(chunk)
            got += len(chunk)
    if said and int(said) != got:
        raise OSError(f"{url}: got {got} of {said} bytes")
    part.replace(dest)
    return dest


def once(url: str, dest: Path, timeout: int = 300) -> Path:
    """The file, downloaded unless it is there."""
    return dest if dest.exists() else download(url, dest, timeout)
