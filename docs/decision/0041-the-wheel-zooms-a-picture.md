# 0041: The wheel zooms a picture and a drag pans it

## Context

A picture is scaled to fit the reader (0013), so detail in a large screenshot is lost, and the wheel did nothing over it because the picture never overflows the pane. OpenTUI's `ImageRenderable` can show a crop of its source, which is all a zoom needs.

## Decision

Over a picture, wheel up zooms in by 1.25× and wheel down zooms out, between fit and 16×. The pixel under the pointer stays put. Once zoomed in, dragging with the left button moves the picture with the pointer, one to one, and stops at its edges; at fit a drag does nothing. The footer shows the zoom (`Fit`, `2.4×`) where text files show their scroll position. Opening a file starts at fit. No key does it and nothing is configurable (0001).

## Consequences

- Zooming re-crops the decoded image; nothing is decoded again and no file is read.
- Crops are whole source pixels, so a small picture zooms in visible steps.
- Without a mouse, a picture can only be seen at fit.
- A drag over a zoomed picture pans it instead of selecting; there is no text there to select.
