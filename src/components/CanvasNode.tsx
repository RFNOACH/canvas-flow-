import { useRef, useState, useEffect } from "react";
import type { CanvasNode as NodeType, Viewport } from "../types";
import { worldToScreen } from "../lib/viewport";

const NODE_COLORS = [
  "#3b82f6", // blue
  "#8b5cf6", // purple
  "#10b981", // green
  "#f59e0b", // amber
  "#ef4444", // red
];

interface Props {
  node: NodeType;
  viewport: Viewport;
  isSelected: boolean;
  isConnecting: boolean;
  onSelect: () => void;
  onDragStart: (e: React.PointerEvent) => void;
  onTextChange: (text: string) => void;
  onColorChange: (color: string) => void;
}

export function CanvasNodeComponent({
  node,
  viewport,
  isSelected,
  isConnecting,
  onSelect,
  onDragStart,
  onTextChange,
  onColorChange,
}: Props) {
  const screen = worldToScreen({ x: node.x, y: node.y }, viewport);
  const [editing, setEditing] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (editing && textareaRef.current) {
      textareaRef.current.focus();
      textareaRef.current.select();
    }
  }, [editing]);

  const borderColor = isSelected ? node.color : "transparent";

  return (
    <div
      style={{
        position: "absolute",
        left: screen.x,
        top: screen.y,
        width: node.width * viewport.zoom,
        transform: "translate(-50%, -50%)",
        zIndex: isSelected ? 10 : 1,
      }}
    >
      <div
        className="rounded-lg shadow-xl"
        style={{
          border: `2px solid ${borderColor}`,
          backgroundColor: "#1e1e2e",
          padding: `${8 * viewport.zoom}px`,
          cursor: isConnecting ? "crosshair" : "grab",
        }}
        onPointerDown={(e) => {
          if (editing) return;
          e.stopPropagation();
          onSelect();
          onDragStart(e);
        }}
        onDoubleClick={(e) => {
          e.stopPropagation();
          setEditing(true);
        }}
      >
        {editing ? (
          <textarea
            ref={textareaRef}
            value={node.text}
            onChange={(e) => onTextChange(e.target.value)}
            onBlur={() => setEditing(false)}
            onKeyDown={(e) => {
              if (e.key === "Escape") setEditing(false);
              e.stopPropagation();
            }}
            style={{
              fontSize: `${13 * viewport.zoom}px`,
              width: "100%",
              minHeight: `${60 * viewport.zoom}px`,
              background: "transparent",
              color: "#e4e4e7",
              border: "none",
              outline: "none",
              resize: "none",
              fontFamily: "inherit",
            }}
          />
        ) : (
          <p
            style={{
              fontSize: `${13 * viewport.zoom}px`,
              color: "#e4e4e7",
              margin: 0,
              whiteSpace: "pre-wrap",
              wordBreak: "break-word",
              minHeight: `${20 * viewport.zoom}px`,
              userSelect: "none",
            }}
          >
            {node.text || <span style={{ color: "#52525b" }}>Empty node</span>}
          </p>
        )}

        {/* Color dots (only when selected) */}
        {isSelected && (
          <div
            className="flex gap-1 mt-2"
            style={{ transform: `scale(${viewport.zoom})`, transformOrigin: "left" }}
            onPointerDown={(e) => e.stopPropagation()}
          >
            {NODE_COLORS.map((c) => (
              <button
                key={c}
                onClick={() => onColorChange(c)}
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: "50%",
                  backgroundColor: c,
                  border: c === node.color ? "2px solid white" : "2px solid transparent",
                }}
              />
            ))}
          </div>
        )}
      </div>

      {/* Connection handle */}
      <div
        style={{
          position: "absolute",
          right: -6,
          top: "50%",
          transform: "translateY(-50%)",
          width: 12,
          height: 12,
          borderRadius: "50%",
          backgroundColor: node.color,
          cursor: "crosshair",
          opacity: isSelected ? 1 : 0,
          transition: "opacity 0.15s",
        }}
        onPointerDown={(e) => {
          e.stopPropagation();
          onSelect();
        }}
      />
    </div>
  );
}
