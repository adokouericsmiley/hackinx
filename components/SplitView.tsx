"use client";

import { useCallback, useRef, useState } from "react";

/** Écran partagé redimensionnable (terminal | cible). Pensé pour le grand écran. */
export default function SplitView({
  left,
  right,
  initial = 50,
  min = 32,
  max = 68,
  height = "72vh",
}: {
  left: React.ReactNode;
  right: React.ReactNode;
  initial?: number;
  min?: number;
  max?: number;
  height?: string;
}) {
  const [pct, setPct] = useState(initial);
  const containerRef = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  const onMove = useCallback(
    (clientX: number) => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const p = ((clientX - rect.left) / rect.width) * 100;
      setPct(Math.max(min, Math.min(max, p)));
    },
    [min, max],
  );

  function start() {
    dragging.current = true;
    const move = (e: MouseEvent) => dragging.current && onMove(e.clientX);
    const up = () => {
      dragging.current = false;
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", up);
      document.body.style.userSelect = "";
    };
    document.body.style.userSelect = "none";
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", up);
  }

  function onKey(e: React.KeyboardEvent) {
    if (e.key === "ArrowLeft") setPct((p) => Math.max(min, p - 3));
    if (e.key === "ArrowRight") setPct((p) => Math.min(max, p + 3));
  }

  return (
    <div ref={containerRef} className="flex w-full" style={{ height }}>
      <div style={{ width: `${pct}%` }} className="min-w-0">
        {left}
      </div>
      <div
        className="resizer"
        onMouseDown={start}
        onKeyDown={onKey}
        role="separator"
        aria-orientation="vertical"
        aria-valuenow={Math.round(pct)}
        tabIndex={0}
        title="Glisser pour redimensionner (ou ←/→)"
      />
      <div style={{ width: `${100 - pct}%` }} className="min-w-0">
        {right}
      </div>
    </div>
  );
}
