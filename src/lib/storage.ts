import type { CanvasState } from "../types";

const KEY = "canvas-flow:state";

export function loadState(): CanvasState | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    return JSON.parse(raw) as CanvasState;
  } catch {
    return null;
  }
}

export function saveState(state: CanvasState): void {
  localStorage.setItem(KEY, JSON.stringify(state));
}
