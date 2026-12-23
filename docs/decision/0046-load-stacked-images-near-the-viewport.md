# 0046: Load stacked images near the viewport

Status: Accepted
Related: [0042](0042-show-working-tree-images-in-diffs.md), [0043](0043-the-stacked-diff-loads-in-one-git-pass.md), [0044](0044-oversized-diffs-do-not-spend-the-stacked-budget.md)

## Context

Sharing the stacked view's 4 MiB byte budget between untracked text and images meant a few sprite sheets (or large untracked text files) starved every image sorted after them, showing "Too much to show at once. Press a to view this file alone." even for tiny icons. Because each stacked image block is nearly a full viewport tall, only one or two are visible at a time, yet Scouter read, hashed and retained every image up front—and compressed bytes do not even bound decoded pixel memory.

## Decision

In the stacked view, `readAllPatches` reserves an `image-slot` placeholder for each non-deleted image without reading its bytes or spending the 4 MiB text budget. `DiffBlocks` and `DiffScreen` keep only expanded image slots within one viewport above and below the visible region loaded, reading them sequentially through `readPatch` (preserving the 10 MiB per-image limit, header check and SHA-256 digest). Scrolling away or collapsing clears `ImageRenderable.source`, releasing decoded buffers immediately.

## Consequences

- Large sprite sheets and untracked text no longer hide later images in the stacked view.
- Peak decoded image memory stays bounded to the few images near the viewport regardless of how many images changed.
- Scrolling or expanding an image loads it asynchronously from disk; invalid, unreadable or oversized images swap to a one-line notice while visible, and retry after scrolling away and back or on refresh.
- Refreshing a visible image re-checks its bytes and digest without clearing the existing picture while reading, so unchanged pixels do not flicker.
