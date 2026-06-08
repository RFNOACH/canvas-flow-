import type { CanvasNode, Edge, Viewport } from "../types";
import { worldToScreen } from "../lib/viewport";

interface Props {
  nodes: CanvasNode[];
  edges: Edge[];
  viewport: Viewport;
}

function getCenter(node: CanvasNode, vp: Viewport) {
  return worldToScreen({ x: node.x, y: node.y }, vp);
}

export function EdgeLayer({ nodes, edges, viewport }: Props) {
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));

  return (
    <svg
      style={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
        pointerEvents: "none",
        overflow: "visible",
      }}
    >
      {edges.map((edge) => {
        const from = nodeMap.get(edge.from);
        const to = nodeMap.get(edge.to);
        if (!from || !to) return null;

        const a = getCenter(from, viewport);
        const b = getCenter(to, viewport);

        // Bezier curve
        const mx = (a.x + b.x) / 2;
        const d = `M ${a.x} ${a.y} C ${mx} ${a.y}, ${mx} ${b.y}, ${b.x} ${b.y}`;

        const fromColor = from.color;

        return (
          <path
            key={edge.id}
            d={d}
            fill="none"
            stroke={fromColor}
            strokeWidth={2 * viewport.zoom}
            strokeOpacity={0.5}
          />
        );
      })}
    </svg>
  );
}
