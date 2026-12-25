"""The page scans of Pianigiani's 1907 dictionary, read again.

Ottorino Pianigiani, "Vocabolario etimologico della lingua italiana" (2 volumes, 1907), is public
domain; the Internet Archive holds scans of both volumes (SCANS). Its own reading of them is old and
garbles many pages, so each page is read twice more with Tesseract, one column at a time and with two
settings. pianigiani.py then lets the three readings vote on every word.

Needs poppler-utils, tesseract-ocr with the Italian and Latin models, numpy, Pillow and lxml. None of
it is needed to build the site: only the result, data/etymology/pianigiani/, is kept in the repository.

A folder of readings holds, for page N of volume V:
  V-NNN.json      the two new readings: {a, b: how the page was split, cols: [{r: a|b, i: column,
                  n: columns, x0, lines: [[[word, x, y, w, h, confidence], …], …]}]}, at 300 dpi
  V-NNN-old.json  the Archive's reading: [[[word, left, top, right, bottom, b|i|s flags], …], …]
"""
from __future__ import annotations

import gzip
import io
import json
import os
import subprocess
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

SCANS = {
    "v1": "https://archive.org/download/vocabolarioetim00piangoog/vocabolarioetim00piangoog.pdf",
    "v2": "https://archive.org/download/VocabolarioEtimologicoDellaLinguaItaliana2/italiano_etimologico_2.pdf",
}
OLD_READINGS = {
    "v1": "https://archive.org/download/vocabolarioetim00piangoog/vocabolarioetim00piangoog_abbyy.gz",
    "v2": "https://archive.org/download/VocabolarioEtimologicoDellaLinguaItaliana2/italiano_etimologico_2_abbyy.gz",
}
# name, dpi and Tesseract models of the two new readings
RUNS = (("a", 300, "ita"), ("b", 400, "ita+lat"))
FR = "{http://www.abbyy.com/FineReader_xml/FineReader6-schema-v1.xml}"


def render(pdf: Path, page: int, dpi: int):
    import numpy as np
    from PIL import Image
    png = subprocess.run(["pdftoppm", "-r", str(dpi), "-gray", "-f", str(page), "-l", str(page), str(pdf)],
                         capture_output=True, check=True).stdout
    return np.array(Image.open(io.BytesIO(png)))


def _cover(dark, width: int):
    """For each column of pixels, the share of rows with ink in the `width` pixels from there."""
    import numpy as np
    c = np.cumsum(np.hstack([np.zeros((dark.shape[0], 1), int), dark.astype(int)]), 1)
    return ((c[:, width:] - c[:, :-width]) > 0).mean(0)


def _header(dark, k: float, thick: int) -> tuple[int, float]:
    """The row under the rule below the running head, and how much of the page's width that rule covers."""
    top = dark[int(60 * k):int(320 * k)]
    cover = _cover(top.T, int(thick * k))
    row = int(cover.argmax())
    return int(60 * k) + row + int(thick * k), float(cover.max())


def split_straight(a, dpi: int):
    """The two columns, when the rule between them is a straight line."""
    import numpy as np
    k, (h, w), dark = dpi / 300, a.shape, a < 128
    hdr, hcov = _header(dark, k, 9)
    lo, hi, y0, y1 = int(w * .30), int(w * .70), hdr + int(10 * k), int(h * .86)
    bands = []
    for i in range(12):
        s, e = y0 + (y1 - y0) * i // 12, y0 + (y1 - y0) * (i + 1) // 12
        cover = _cover(dark[s:e, lo:hi], int(5 * k))
        x = int(cover.argmax())
        if cover[x] > .9:
            bands.append(((s + e) / 2, lo + x + 2.5 * k))
    info = {"hdr": hdr, "hcov": round(hcov, 2), "good": len(bands)}
    if len(bands) < 3:
        return None, info
    ys, xs = np.array(bands).T
    near = abs(xs - np.median(xs)) < 25 * k
    slope, x0 = np.polyfit(ys[near], xs[near], 1) if near.sum() >= 3 else (0.0, float(np.median(xs)))
    info["rule"] = (round(float(slope), 4), round(float(x0), 1))
    rule, gap, cols = slope * np.arange(h) + x0, int(5 * k), np.arange(w)[None, :]
    left, right = a.copy(), a.copy()
    left[cols >= (rule - gap)[:, None]] = 255
    right[cols <= (rule + gap)[:, None]] = 255
    top = hdr + int(3 * k)
    return [left[top:, :int(rule.max()) + 2], right[top:, int(rule.min()):]], info


def split_bent(a, dpi: int):
    """The two columns of a page that lies crooked: the rule is followed band by band and straightened."""
    import numpy as np
    k, (h, w), dark, n = dpi / 300, a.shape, a < 128, 36
    hdr, hcov = _header(dark, k, 20)
    lo, hi, y0, y1, thick = int(w * .28), int(w * .72), hdr + int(10 * k), int(h * .88), int(9 * k)
    edges = [y0 + (y1 - y0) * i // n for i in range(n + 1)]
    cover = np.array([_cover(dark[s:e, lo:hi], thick) for s, e in zip(edges, edges[1:])])
    # The path of most ink from top to bottom that moves at most 8 pixels a band.
    best, back, step = cover.copy(), np.zeros_like(cover, int), int(8 * k)
    for i in range(1, n):
        moved = np.stack([np.roll(best[i - 1], d) for d in range(-step, step + 1)])
        d = moved.argmax(0)
        best[i] += moved[d, np.arange(cover.shape[1])]
        back[i] = np.clip(np.arange(cover.shape[1]) - (d - step), 0, cover.shape[1] - 1)
    path = [int(best[-1].argmax())]
    for i in range(n - 1, 0, -1):
        path.append(int(back[i][path[-1]]))
    path.reverse()
    score = float(np.mean([cover[i][x] for i, x in enumerate(path)]))
    rule = np.interp(np.arange(h), [(s + e) / 2 for s, e in zip(edges, edges[1:])], np.array(path) + lo + thick / 2)
    mid = int(np.median(rule))
    info = {"hdr": hdr, "hcov": round(hcov, 2), "good": 12 if score > .5 else 0, "score": round(score, 2), "rule": (0.0, mid)}
    if score <= .5:
        return None, info
    gap, cols = int(7 * k), np.arange(w)[None, :]
    left, right = a.copy(), a.copy()
    left[cols >= (rule - gap)[:, None]] = 255
    right[cols <= (rule + gap)[:, None]] = 255

    def straighten(z):
        out = np.full_like(z, 255)
        for y in range(h):
            d = mid - int(round(rule[y]))
            if d >= 0:
                out[y, d:] = z[y, :w - d]
            else:
                out[y, :d] = z[y, -d:]
        return out

    top = hdr + int(3 * k)
    return [straighten(left)[top:, :mid + 2], straighten(right)[top:, mid:]], info


def split(a, dpi: int):
    cols, info = split_straight(a, dpi)
    if info["good"] < 9:
        bent, bent_info = split_bent(a, dpi)
        if bent:
            return bent, bent_info
    return cols, info


def _trim(c, dpi: int):
    """The text block of a column without the speckle beside it, on a white margin; and its left edge."""
    import numpy as np
    k = dpi / 300
    ink, w = (c < 128).sum(0).astype(float), int(12 * k)
    ink = np.convolve(ink, np.ones(w) / w, "same")
    solid = np.where(ink > .25 * np.percentile(ink, 75))[0]
    block = max(np.split(solid, np.where(np.diff(solid) > int(40 * k))[0] + 1), key=len)
    a, b, pad = max(0, block[0] - int(6 * k)), min(c.shape[1], block[-1] + int(6 * k)), int(20 * k)
    return np.pad(c[:, a:b], pad, constant_values=255), a - pad


def _tesseract(image, dpi: int, lang: str) -> list:
    """Tesseract's words of one column, line by line, in 300 dpi pixels."""
    from PIL import Image
    with tempfile.NamedTemporaryFile(suffix=".png") as f:
        Image.fromarray(image).save(f.name, dpi=(dpi, dpi))
        tsv = subprocess.run(["tesseract", f.name, "-", "-l", lang, "--psm", "6", "tsv"], capture_output=True, text=True,
                             check=True, env={**os.environ, "OMP_THREAD_LIMIT": "1"}).stdout
    lines: dict[tuple, list] = {}
    for row in tsv.splitlines()[1:]:
        c = row.split("\t")
        if len(c) >= 12 and c[0] == "5" and c[11].strip():
            x, y, w, h = (round(int(v) * 300 / dpi) for v in c[6:10])
            lines.setdefault((int(c[2]), int(c[3]), int(c[4])), []).append([c[11], x, y, w, h, round(float(c[10]))])
    return list(lines.values())


def read_page(pdf: Path, vol: str, page: int, out: Path) -> None:
    done = out / f"{vol}-{page:03d}.json"
    if done.exists():
        return
    rec: dict = {"vol": vol, "page": page, "cols": []}
    for run, dpi, lang in RUNS:
        a = render(pdf, page, dpi)
        cols, info = split(a, dpi)
        rec[run] = info
        if cols is None:  # a title page, the lists at the front
            cols = [a[info["hdr"] if info["hcov"] > .6 else 0:]]
        for i, c in enumerate(cols):
            block, x0 = _trim(c, dpi)
            rec["cols"].append({"r": run, "i": i, "n": len(cols), "x0": round(x0 * 300 / dpi), "lines": _tesseract(block, dpi, lang)})
    done.write_text(json.dumps(rec, ensure_ascii=False), encoding="utf-8")


def old_reading(path: Path, vol: str, out: Path) -> int:
    """The Archive's own reading (FineReader XML), page by page: words, boxes and bold/italic/small capitals."""
    from lxml import etree
    n = 0
    with gzip.open(path) as src:
        for _, pg in etree.iterparse(src, tag=FR + "page", resolve_entities=False, no_network=True, huge_tree=True):
            n += 1
            k = 300 / int(pg.get("resolution") or 600)
            lines = []
            for ln in pg.iter(FR + "line"):
                words: list = []
                cur = None
                for f in ln.iter(FR + "formatting"):
                    flags = "".join(c for c, name in (("b", "bold"), ("i", "italic"), ("s", "smallcaps")) if f.get(name))
                    for c in f.iter(FR + "charParams"):
                        ch = c.text or " "
                        if ch.isspace():
                            cur = None
                            continue
                        box = [int(float(c.get(q)) * k) for q in "ltrb"]
                        if cur is None:
                            cur = [ch, *box, flags]
                            words.append(cur)
                        else:
                            cur[0] += ch
                            cur[1:5] = [min(cur[1], box[0]), min(cur[2], box[1]), max(cur[3], box[2]), max(cur[4], box[3])]
                            cur[5] = "".join(sorted(set(cur[5] + flags)))
                if words:
                    lines.append(words)
            (out / f"{vol}-{n:03d}-old.json").write_text(json.dumps(lines, ensure_ascii=False), encoding="utf-8")
            pg.clear()
            while pg.getprevious() is not None:
                del pg.getparent()[0]
    return n


def pages_in(pdf: Path) -> int:
    info = subprocess.run(["pdfinfo", str(pdf)], capture_output=True, text=True, check=True).stdout
    return int(next(l.split()[1] for l in info.splitlines() if l.startswith("Pages:")))


def read_scans(scans: Path, out: Path, jobs: int = os.cpu_count() or 2) -> int:
    """Read every page of <scans>/v1.pdf and v2.pdf (and their *_abbyy.gz) into `out`. Finished pages are skipped."""
    out.mkdir(parents=True, exist_ok=True)
    total = 0
    for vol in SCANS:
        pdf = scans / f"{vol}.pdf"
        total += old_reading(scans / f"{vol}_abbyy.gz", vol, out)
        with ThreadPoolExecutor(jobs) as pool:
            list(pool.map(lambda p: read_page(pdf, vol, p, out), range(1, pages_in(pdf) + 1)))
    return total
