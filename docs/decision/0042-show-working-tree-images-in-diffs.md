# 0042: Show working-tree images in diffs

Status: Accepted (stacked budget amended by [0046](0046-load-stacked-images-near-the-viewport.md))
Related: [0013](0013-show-images-in-the-reader.md), [0005](0005-diff-screen-shows-all-files-stacked.md), [0046](0046-load-stacked-images-near-the-viewport.md)

## Context

The reader displays images, but the diff loader replaced them with binary notices. That made reviewing image changes require leaving the changes screen.

## Decision

Supported image paths show the working-tree picture under their file header, in both stacked and single-file views. Use the reader's bounded regular-file read and header validation, and OpenTUI's automatic graphics protocol. Fit to the diff viewport; folding still works and the wheel still scrolls the diff. Use `o` to open the reader for zoom and pan.

Keep a digest of the bytes so refreshes replace changed pixels even when the file's dimensions and git line counts stay unchanged. Images share the stacked loader's remaining 4 MiB budget with untracked text; a single image retains the reader's 10 MiB cap. Deleted, unreadable and invalid images show notices.

## Consequences

- This amends the binary-image exceptions in 0013 and 0005 without changing text diffs.
- No HEAD image extraction or before/after comparison: the preview is explicitly the working-tree version.
- No dependency, configuration or write path is added. The existing native decoder risks and limits still apply.
