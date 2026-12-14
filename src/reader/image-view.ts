import {
  ImageRenderable,
  MouseButton,
  imageInfo,
  type CliRenderer,
  type MouseEvent,
  type ScrollBoxRenderable,
} from "@opentui/core";
import type { ImageFile } from "../core/types";
import type { ImageDetails } from "./types";

const ZOOM_STEP = 1.25;
const MAX_ZOOM = 16;

export function describeImage(bytes: Uint8Array): ImageDetails {
  try {
    const { width, height, format } = imageInfo(bytes);
    return { width, height, format };
  } catch {
    throw new Error("This image could not be read.");
  }
}

function keepUnderPointer(start: number, size: number, fraction: number, total: number, cropped: number): number {
  return Math.min(total - cropped, Math.max(0, Math.round(start + fraction * (size - cropped))));
}

export function formatZoom(zoom: number): string {
  return zoom <= 1 ? "Fit" : `${zoom.toFixed(1)}×`;
}

export class ImageView {
  private readonly image: ImageRenderable;
  private viewer?: ScrollBoxRenderable;
  private level = 1;
  private grab?: { x: number; y: number; left: number; top: number };

  constructor(
    renderer: CliRenderer,
    protocol: "auto" | "kitty" | "sixel" | "blocks" = "auto",
    private readonly onZoom: () => void = () => {},
  ) {
    this.image = new ImageRenderable(renderer, {
      id: "document-image",
      width: "100%",
      height: 1,
      fit: "fit",
      protocol,
      flexShrink: 0,
      onMouseScroll: (event) => this.wheel(event),
      onMouseDown: (event) => this.hold(event),
      onMouseDrag: (event) => this.pan(event),
      onMouseUp: () => (this.grab = undefined),
      onMouseDragEnd: () => (this.grab = undefined),
    });
    this.image.visible = false;
  }

  get zoom(): number {
    return this.level;
  }

  mount(viewer: ScrollBoxRenderable): void {
    this.viewer = viewer;
    viewer.add(this.image);
  }

  show(file: ImageFile): void {
    this.level = 1;
    this.grab = undefined;
    this.image.crop = undefined;
    this.image.visible = true;
    this.image.source = file.bytes;
    this.resize();
  }

  hide(): void {
    this.image.visible = false;
    this.image.source = undefined;
  }

  resize(): void {
    if (!this.viewer || !this.image.visible) return;

    this.viewer.contentOptions = { flexDirection: "column", width: "100%" };
    this.image.height = Math.max(1, this.viewer.viewport.height);
  }

  destroy(): void {
    this.image.destroyRecursively();
  }

  private wheel(event: MouseEvent): void {
    const direction = event.scroll?.direction;

    if (direction !== "up" && direction !== "down") return;

    event.stopPropagation();
    const source = this.image.image;

    if (!source) return;

    const stepped = direction === "up" ? this.level * ZOOM_STEP : this.level / ZOOM_STEP;
    const next = stepped < 1.01 ? 1 : Math.min(MAX_ZOOM, stepped);

    const fitted = this.image.getFittedSize(this.image.width, this.image.height);

    if (next === this.level || fitted.width <= 0 || fitted.height <= 0) return;

    const shown = this.image.crop ?? { left: 0, top: 0, width: source.width, height: source.height };
    const left = this.image.x + Math.floor((this.image.width - fitted.width) / 2);
    const top = this.image.y + Math.floor((this.image.height - fitted.height) / 2);
    const across = Math.min(1, Math.max(0, (event.x - left + 0.5) / fitted.width));
    const down = Math.min(1, Math.max(0, (event.y - top + 0.5) / fitted.height));
    const width = Math.max(1, Math.round(source.width / next));
    const height = Math.max(1, Math.round(source.height / next));

    this.level = next;
    this.grab = undefined;
    this.image.crop =
      next === 1
        ? undefined
        : {
            left: keepUnderPointer(shown.left, shown.width, across, source.width, width),
            top: keepUnderPointer(shown.top, shown.height, down, source.height, height),
            width,
            height,
          };
    this.onZoom();
  }

  private hold(event: MouseEvent): void {
    const crop = this.image.crop;

    if (event.button !== MouseButton.LEFT || !crop) return;

    event.stopPropagation();
    this.grab = { x: event.x, y: event.y, left: crop.left, top: crop.top };
  }

  private pan(event: MouseEvent): void {
    const crop = this.image.crop;
    const source = this.image.image;

    if (!this.grab || !crop || !source) return;

    event.stopPropagation();
    const fitted = this.image.getFittedSize(this.image.width, this.image.height);

    if (fitted.width <= 0 || fitted.height <= 0) return;

    const left = this.grab.left - ((event.x - this.grab.x) * crop.width) / fitted.width;
    const top = this.grab.top - ((event.y - this.grab.y) * crop.height) / fitted.height;
    this.image.crop = {
      ...crop,
      left: Math.min(source.width - crop.width, Math.max(0, Math.round(left))),
      top: Math.min(source.height - crop.height, Math.max(0, Math.round(top))),
    };
  }
}
