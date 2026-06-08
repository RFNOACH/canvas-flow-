export interface Vec2 {
  x: number;
  y: number;
}

export interface CanvasNode {
  id: string;
  x: number;
  y: number;
  text: string;
  width: number;
  color: string;
}

export interface Edge {
  id: string;
  from: string;
  to: string;
}

export interface Viewport {
  x: number;
  y: number;
  zoom: number;
}

export interface CanvasState {
  nodes: CanvasNode[];
  edges: Edge[];
  viewport: Viewport;
}
