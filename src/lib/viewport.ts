import type { Vec2, Viewport } from "../types";

/** Convert screen coords to canvas world coords */
export function screenToWorld(screen: Vec2, vp: Viewport): Vec2 {
  return {
    x: (screen.x - vp.x) / vp.zoom,
    y: (screen.y - vp.y) / vp.zoom,
  };
}

/** Convert world coords to screen coords */
export function worldToScreen(world: Vec2, vp: Viewport): Vec2 {
  return {
    x: world.x * vp.zoom + vp.x,
    y: world.y * vp.zoom + vp.y,
  };
}

/** Zoom viewport towards a screen-space focal point */
export function zoomAt(
  vp: Viewport,
  focal: Vec2,
  delta: number
): Viewport {
  const MIN_ZOOM = 0.1;
  const MAX_ZOOM = 4;
  const factor = 1 - delta * 0.001;
  const newZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, vp.zoom * factor));
  const scale = newZoom / vp.zoom;

  return {
    zoom: newZoom,
    x: focal.x - (focal.x - vp.x) * scale,
    y: focal.y - (focal.y - vp.y) * scale,
  };
}
