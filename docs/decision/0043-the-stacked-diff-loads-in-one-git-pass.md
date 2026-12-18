# 0043: The stacked diff loads in one git pass and lays out once

Status: Accepted
Related: [0005](0005-diff-screen-shows-all-files-stacked.md), [0006](0006-poll-git-to-refresh-the-diff.md), [0007](0007-git-runs-on-a-private-copy-of-the-index.md)

## Context

Opening the changes screen was slow with many changed files or with large ones. Measured with 1,000 changed files, about 270 ms of the first frame went to `layoutChanged`. Every file's `DiffRenderable` reported its size change on its own, and each report walked every block's native layout to find the current hunk: 1,000 × 1,000 reads. Toggling wrap or split, or resizing, did the same again.

Git was the other cost. `--numstat` in the change list makes git compute every file's full diff, and the stacked `git diff` only started after it had finished, so a large file was diffed twice in a row. Merging both into one git process does not help, because git still diffs twice internally.

## Decision

- `DiffBlocks` folds the size reports of one layout pass into a single microtask, so a pass costs one walk over the blocks. Scrolling still reports synchronously.
- When the screen opens in the stacked view, the stacked `git diff` runs in the same batch as the change list, under the same private-index lock. Polls do not do this, so a poll whose list is unchanged still costs no patch read.
- A patch read this way predates any stamp taken afterwards, so it records no stamp. The first poll then re-reads once and redraws only if the text changed. If the context or scope changed while loading, the prefetched patch is dropped.

## Consequences

- 1,000 changed files went from about 780 ms to about 480 ms to first text, and toggling wrap from about 270 ms to 50 ms. A 15 MB file went from about 175 ms to 125 ms.
- The footer's hunk position can be one frame behind a relayout.
- Opening the screen briefly runs six git processes at once instead of five, and the first poll after opening reads the patch once more in the background.
- Building one renderable per file is still linear in the number of files. Virtualising the stack would be the next step, and it is not taken here.
