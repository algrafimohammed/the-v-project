# Word frequency

How common each word is, from [wordfreq](https://github.com/rspeer/wordfreq) (Robyn Speer and
contributors). wordfreq combines Wikipedia, subtitles, news, books, web text and other sources,
up to about 2021. Its data is licensed CC BY-SA 4.0; please keep this credit with it, as its
author asks.

Made by `python -m wordpipe build-frequency` (needs `pip install wordfreq`). One file per
language, one line per word, most common first:

    {"w":"عين","zipf":5.18,"rank":665}

- `w`: the word's search key (vowel marks off, letters folded, lower case), for words our
  dictionaries have (headwords and their forms; one word, no spaces). Spellings that fold to
  the same key are added together.
- `zipf`: log10 of uses per billion words. 7 is a word like "the"; 3 is about once per million.
- `rank`: the word's place in this list.

Arabic, English and Italian use wordfreq's large lists; Persian only has a small one, so many
Persian words have no frequency. Uses: list common words first in search and among a meaning's
translations, and pick which words get prebuilt pages.
