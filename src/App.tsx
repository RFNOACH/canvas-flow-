import {
  useState,
  useEffect,
  useRef,
  useCallback,
} from "react";
import type { CanvasNode, Edge, Viewport } from "./types";
import { screenToWorld, zoomAt } from "./lib/viewport";
import { loadState, saveState } from "./lib/storage";
import { CanvasNodeComponent } from "./components/CanvasNode";
import { EdgeLayer } from "./components/EdgeLayer";

const DEFAULT_VIEWPORT: Viewport = { x: 0, y: 0, zoom: 1 };
const NODE_WIDTH = 200;
const NODE_COLORS = ["#3b82f6", "#8b5cf6", "#10b981", "#f59e0b", "#ef4444"];

function randomColor() {
  return NODE_COLORS[Math.floor(Math.random() * NODE_COLORS.length)];
}

function newNode(x: number, y: number): CanvasNode {
  return {
    id: crypto.randomUUID(),
    x,
    y,
    text: "",
    width: NODE_WIDTH,
    color: randomColor(),
  };
}

export default function App() {
  const [nodes, setNodes] = useState<CanvasNode[]>([]);
  const [edges, setEdges] = useState<Edge[]>([]);
  const [viewport, setViewport] = useState<Viewport>(DEFAULT_VIEWPORT);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [connectingFrom, setConnectingFrom] = useState<string | null>(null);
  const [apiKey, setApiKey] = useState(
    () => localStorage.getItem("canvas-flow:apikey") ?? ""
  );
  const [isAiLoading, setIsAiLoading] = useState(false);

  const canvasRef = useRef<HTMLDivElement>(null);
  const isPanning = useRef(false);
  const panStart = useRef({ x: 0, y: 0, vpX: 0, vpY: 0 });
  const spaceDown = useRef(false);
  const dragNodeId = useRef<string | null>(null);
  const dragStartWorld = useRef({ x: 0, y: 0 });
  const dragStartNodePos = useRef({ x: 0, y: 0 });
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Load from storage on mount
  useEffect(() => {
    const saved = loadState();
    if (saved) {
      setNodes(saved.nodes);
      setEdges(saved.edges);
      setViewport(saved.viewport);
    }
  }, []);

  // Debounced autosave
  const scheduleSave = useCallback(
    (n: CanvasNode[], e: Edge[], vp: Viewport) => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => saveState({ nodes: n, edges: e, viewport: vp }), 500);
    },
    []
  );

  const updateNodes = useCallback(
    (updater: (prev: CanvasNode[]) => CanvasNode[]) => {
      setNodes((prev) => {
        const next = updater(prev);
        setEdges((e) => { scheduleSave(next, e, viewport); return e; });
        return next;
      });
    },
    [viewport, scheduleSave]
  );

  // Keyboard shortcuts
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        spaceDown.current = true;
        if (canvasRef.current) canvasRef.current.style.cursor = "grab";
      }
      if ((e.key === "Delete" || e.key === "Backspace") && selectedId) {
        // Only if not focused on a text input
        if (
          document.activeElement?.tagName === "INPUT" ||
          document.activeElement?.tagName === "TEXTAREA"
        )
          return;
        setNodes((prev) => prev.filter((n) => n.id !== selectedId));
        setEdges((prev) => prev.filter((e) => e.from !== selectedId && e.to !== selectedId));
        setSelectedId(null);
      }
      if ((e.metaKey || e.ctrlKey) && e.key === "g" && selectedId) {
        e.preventDefault();
        expandWithAI(selectedId);
      }
      if (e.key === "h" || e.key === "H") {
        setViewport(DEFAULT_VIEWPORT);
      }
      if (e.key === "Escape") {
        setConnectingFrom(null);
        setSelectedId(null);
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        spaceDown.current = false;
        if (canvasRef.current) canvasRef.current.style.cursor = "default";
      }
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  const expandWithAI = async (nodeId: string) => {
    if (!apiKey || isAiLoading) return;
    const node = nodes.find((n) => n.id === nodeId);
    if (!node || !node.text) return;

    setIsAiLoading(true);
    const newId = crypto.randomUUID();
    const newNodeObj: CanvasNode = newNode(node.x + 250, node.y + 50);
    newNodeObj.id = newId;
    newNodeObj.text = "…";
    newNodeObj.color = node.color;

    setNodes((prev) => [...prev, newNodeObj]);
    setEdges((prev) => [...prev, { id: crypto.randomUUID(), from: nodeId, to: newId }]);

    try {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          stream: true,
          messages: [
            {
              role: "system",
              content:
                "You are a brainstorming assistant. Expand the given idea in 1-3 sentences. Be concise and insightful.",
            },
            { role: "user", content: node.text },
          ],
        }),
      });

      const reader = res.body!.getReader();
      const decoder = new TextDecoder();
      let accumulated = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const lines = decoder.decode(value, { stream: true }).split("\n");
        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          const data = line.slice(6);
          if (data === "[DONE]") break;
          try {
            const token: string = JSON.parse(data).choices?.[0]?.delta?.content ?? "";
            accumulated += token;
            const captured = accumulated;
            setNodes((prev) =>
              prev.map((n) => (n.id === newId ? { ...n, text: captured } : n))
            );
          } catch { /* */ }
        }
      }
    } catch (err) {
      setNodes((prev) =>
        prev.map((n) => (n.id === newId ? { ...n, text: "Error: " + String(err) } : n))
      );
    } finally {
      setIsAiLoading(false);
    }
  };

  // Canvas events
  const onCanvasPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    if (spaceDown.current) {
      isPanning.current = true;
      panStart.current = { x: e.clientX, y: e.clientY, vpX: viewport.x, vpY: viewport.y };
      canvasRef.current?.setPointerCapture(e.pointerId);
      if (canvasRef.current) canvasRef.current.style.cursor = "grabbing";
    }
  };

  const onCanvasPointerMove = (e: React.PointerEvent) => {
    if (isPanning.current) {
      const dx = e.clientX - panStart.current.x;
      const dy = e.clientY - panStart.current.y;
      const newVp = { ...viewport, x: panStart.current.vpX + dx, y: panStart.current.vpY + dy };
      setViewport(newVp);
      scheduleSave(nodes, edges, newVp);
    }

    if (dragNodeId.current) {
      const world = screenToWorld({ x: e.clientX, y: e.clientY }, viewport);
      const dx = world.x - dragStartWorld.current.x;
      const dy = world.y - dragStartWorld.current.y;
      setNodes((prev) =>
        prev.map((n) =>
          n.id === dragNodeId.current
            ? { ...n, x: dragStartNodePos.current.x + dx, y: dragStartNodePos.current.y + dy }
            : n
        )
      );
    }
  };

  const onCanvasPointerUp = (e: React.PointerEvent) => {
    if (isPanning.current) {
      isPanning.current = false;
      if (canvasRef.current) canvasRef.current.style.cursor = spaceDown.current ? "grab" : "default";
    }
    if (dragNodeId.current) {
      dragNodeId.current = null;
      // Final save
      setNodes((prev) => { scheduleSave(prev, edges, viewport); return prev; });
    }
  };

  const onCanvasDoubleClick = (e: React.MouseEvent) => {
    if (e.target !== canvasRef.current && !(e.target as HTMLElement).classList.contains("canvas-bg")) return;
    const world = screenToWorld({ x: e.clientX, y: e.clientY }, viewport);
    const node = newNode(world.x, world.y);
    setNodes((prev) => {
      const next = [...prev, node];
      scheduleSave(next, edges, viewport);
      return next;
    });
    setSelectedId(node.id);
  };

  const onWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const newVp = zoomAt(viewport, { x: e.clientX, y: e.clientY }, e.deltaY);
    setViewport(newVp);
    scheduleSave(nodes, edges, newVp);
  };

  const handleNodeSelect = (id: string) => {
    if (connectingFrom && connectingFrom !== id) {
      // Create edge
      const exists = edges.some(
        (e) =>
          (e.from === connectingFrom && e.to === id) ||
          (e.from === id && e.to === connectingFrom)
      );
      if (!exists) {
        const newEdge: Edge = { id: crypto.randomUUID(), from: connectingFrom, to: id };
        setEdges((prev) => {
          const next = [...prev, newEdge];
          scheduleSave(nodes, next, viewport);
          return next;
        });
      }
      setConnectingFrom(null);
      setSelectedId(id);
    } else {
      setSelectedId(id);
    }
  };

  const handleNodeDragStart = (e: React.PointerEvent, nodeId: string) => {
    if (spaceDown.current) return;
    dragNodeId.current = nodeId;
    const world = screenToWorld({ x: e.clientX, y: e.clientY }, viewport);
    dragStartWorld.current = world;
    const node = nodes.find((n) => n.id === nodeId)!;
    dragStartNodePos.current = { x: node.x, y: node.y };
    canvasRef.current?.setPointerCapture(e.pointerId);
  };

  const selected = nodes.find((n) => n.id === selectedId);

  return (
    <div className="w-screen h-screen bg-zinc-950 overflow-hidden relative select-none">
      {/* Toolbar */}
      <div className="absolute top-4 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 shadow-xl">
        <span className="text-zinc-100 font-semibold text-sm mr-2">canvas-flow</span>
        <div className="w-px h-4 bg-zinc-700" />
        <span className="text-xs text-zinc-500">Double-click to add · Space+drag to pan · Scroll to zoom</span>
        {selectedId && (
          <>
            <div className="w-px h-4 bg-zinc-700" />
            <button
              onClick={() => setConnectingFrom(connectingFrom ? null : selectedId)}
              className={`text-xs px-2 py-1 rounded transition-colors ${
                connectingFrom === selectedId
                  ? "bg-blue-600 text-white"
                  : "text-zinc-400 hover:text-zinc-100 border border-zinc-700"
              }`}
            >
              {connectingFrom === selectedId ? "Cancel connect" : "Connect →"}
            </button>
            <button
              onClick={() => expandWithAI(selectedId)}
              disabled={!apiKey || isAiLoading}
              className="text-xs px-2 py-1 rounded text-zinc-400 hover:text-zinc-100 border border-zinc-700 disabled:opacity-40 transition-colors"
              title="Expand with AI (⌘G)"
            >
              {isAiLoading ? "…" : "AI expand"}
            </button>
          </>
        )}
        <div className="w-px h-4 bg-zinc-700" />
        <input
          type="password"
          placeholder="OpenAI key"
          value={apiKey}
          onChange={(e) => {
            setApiKey(e.target.value);
            localStorage.setItem("canvas-flow:apikey", e.target.value);
          }}
          className="text-xs bg-zinc-800 text-zinc-300 px-2 py-1 rounded outline-none w-28 placeholder-zinc-600"
        />
      </div>

      {/* Stats */}
      <div className="absolute bottom-4 left-4 z-20 text-xs text-zinc-600">
        {nodes.length} nodes · {edges.length} edges · zoom {(viewport.zoom * 100).toFixed(0)}%
        {selected && <span> · selected: "{selected.text.slice(0, 20) || "empty"}"</span>}
      </div>

      {/* Instructions overlay when empty */}
      {nodes.length === 0 && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
          <div className="text-center text-zinc-600">
            <p className="text-lg mb-2">Double-click anywhere to start</p>
            <p className="text-sm">Space + drag to pan · Scroll to zoom · H to reset view</p>
          </div>
        </div>
      )}

      {/* Canvas */}
      <div
        ref={canvasRef}
        className="canvas-bg w-full h-full"
        style={{
          backgroundImage: `radial-gradient(circle, #27272a 1px, transparent 1px)`,
          backgroundSize: `${20 * viewport.zoom}px ${20 * viewport.zoom}px`,
          backgroundPosition: `${viewport.x % (20 * viewport.zoom)}px ${viewport.y % (20 * viewport.zoom)}px`,
        }}
        onPointerDown={onCanvasPointerDown}
        onPointerMove={onCanvasPointerMove}
        onPointerUp={onCanvasPointerUp}
        onDoubleClick={onCanvasDoubleClick}
        onWheel={onWheel}
        onClick={() => {
          if (!connectingFrom) setSelectedId(null);
        }}
      >
        {/* SVG edge layer */}
        <EdgeLayer nodes={nodes} edges={edges} viewport={viewport} />

        {/* Nodes */}
        {nodes.map((node) => (
          <CanvasNodeComponent
            key={node.id}
            node={node}
            viewport={viewport}
            isSelected={selectedId === node.id}
            isConnecting={connectingFrom !== null && connectingFrom !== node.id}
            onSelect={() => handleNodeSelect(node.id)}
            onDragStart={(e) => handleNodeDragStart(e, node.id)}
            onTextChange={(text) =>
              updateNodes((prev) =>
                prev.map((n) => (n.id === node.id ? { ...n, text } : n))
              )
            }
            onColorChange={(color) =>
              updateNodes((prev) =>
                prev.map((n) => (n.id === node.id ? { ...n, color } : n))
              )
            }
          />
        ))}
      </div>
    </div>
  );
}
