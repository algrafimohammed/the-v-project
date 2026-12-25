# Colexifications (CLICS⁴)

A colexification is one word carrying two meanings, as Arabic عين carries "eye" and "spring of
water". [CLICS⁴](https://github.com/clics/clics4) (Tjuka, Forkel, Rzymski and List 2026,
https://doi.org/10.5281/zenodo.16900179, CC BY 4.0) counts how many languages and language
families use one word for a pair of meanings, across 1,730 Concepticon meanings, 95 datasets and
3,447 language varieties.

Made by `python -m wordpipe build-clics` from the CLDF tables in the clics4 repository (pinned
commit; downloads go to a temporary folder).

- `colexifications.jsonl`: every pair seen in at least two language families, most widespread
  first: `{"a":"EYE","b":"SPRING","families":5,"languages":9,"varieties":9,"ours":["ar"]}`.
  `ours` lists which of our four languages show the pair in CLICS's own data.
- `concepts.jsonl`: CLICS meanings with their Concepticon ids. NorthEuraLex concepts in
  `../linked/` carry the same ids (`concepticon`), which is how a pair reaches our concepts.

Use: a check for the review. Two meanings that many unrelated languages put in one word are a
plausible pair for one word to carry; a rare pair deserves a closer look.
