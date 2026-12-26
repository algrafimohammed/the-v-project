# Regular reviews of main

CodeRabbit reviews pull requests, not branches. So one standing **draft** pull request, `coderabbit/main` into
`coderabbit/reviewed`, carries main's code to it. It is never merged.

1. Every 3 hours `review-main` looks at main. With no new code since the last review it does nothing.
2. Otherwise it copies the new code (no word data, no lock file, no pictures) to `coderabbit/main`, at most 70 files
   at a time, and leaves a note. The next part goes out once this one is reviewed.
3. The note wakes Claude, which asks CodeRabbit for the review from the owner's account
   (`review_main.py ask`). CodeRabbit doesn't answer GitHub's own bot.
4. Each point is checked against the code. Wrong ones are left.
5. A fix that cannot change what the site does goes on a branch named `claude/review-fix-...`. The owner is asked about every
   other one first.

When the checks of such a branch have passed, `review-fix` merges its pull request by itself, but only when all of
this holds (a pull request opened later needs a run by hand, with the branch's name):

- It changes only existing code and test files, adds and deletes none, and stays small.
- The site built with it is the same, file for file, as the site built without it.
- In the pipeline, only comments, docstrings, type hints or code that nothing uses changed.
- No test is taken away, renamed or turned off, every check in it stays word for word, and nothing new can skip one.
  New ones may be added.
- No other open pull request changes the same file.
- Every other check passed, and main's code didn't change meanwhile.

To undo one, press **Revert** on its pull request. To stop it all, disable `review-main` and `review-fix` in the
Actions tab.
