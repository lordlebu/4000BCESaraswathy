interface Viewport {
  width: number;
  height: number;
  top: number;
  bottom: number;
}

interface SceneBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Phaser centres the full canvas. Offset that centre to the uncovered part of the screen. */
export function fitCampFrame(bounds: SceneBounds, viewport: Viewport, maxZoom: number) {
  const padding = 12;
  const availableWidth = Math.max(1, viewport.width - padding * 2);
  const availableHeight = Math.max(1, viewport.height - viewport.top - viewport.bottom - padding * 2);
  const zoom = Math.min(maxZoom, availableWidth / bounds.width, availableHeight / bounds.height);
  return {
    zoom,
    x: bounds.x + bounds.width / 2,
    y: bounds.y + bounds.height / 2 + (viewport.bottom - viewport.top) / (2 * zoom)
  };
}
