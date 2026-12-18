# 0044: Oversized diffs do not spend the stacked budget

Status: Accepted
Related: [0005](0005-diff-screen-shows-all-files-stacked.md), [0043](0043-the-stacked-diff-loads-in-one-git-pass.md)

## Context

The stacked view reads one `git diff` capped at 4 MiB, and each file's diff is capped at 1 MiB. The cap counted every byte git wrote, including diffs over 1 MiB that are never shown. One regenerated lockfile with a diff over 4 MiB used up the whole budget, so every tracked file, the lockfile included, showed "Too much to show at once. Press a to view this file alone." The stacked view then showed one file at a time.

## Decision

The budget counts only diffs that can be shown. When the stacked read is cut inside a file whose diff is already past 1 MiB, that file is marked too large, and `git diff` runs again for the files not read yet, named as literal pathspecs, with what is left of the budget. This repeats once for each such file.

## Consequences

- A large generated file no longer hides the rest of the change.
- Each oversized file costs one more git process and up to 4 MiB of discarded output.
- A file whose diff is cut while still under 1 MiB is a real overflow: it and the files after it keep the note pointing at `a`.
