"use client";

import { useEffect, useState } from "react";
import {
  BLOCK_ATTR,
  C2E_SOURCE,
  type AdminToPreview,
  type PreviewToAdmin,
  blockLabel,
  isTrustedMessage,
  isValidFieldPath,
} from "@/lib/page-blocks/click-to-edit";

type Box = { top: number; left: number; width: number; height: number; label: string };

function blockOf(target: EventTarget | null): HTMLElement | null {
  return target instanceof Element ? target.closest<HTMLElement>(`[${BLOCK_ATTR.index}]`) : null;
}

/**
 * Staff-only click-to-edit layer. Mounted only by the preview route. It stays inert
 * unless it runs inside a same-origin iframe AND the admin parent answers the
 * handshake. It never reads or writes data; a click only posts a message.
 */
export function ClickToEditOverlay() {
  const [enabled, setEnabled] = useState(false);
  const [box, setBox] = useState<Box | null>(null);

  useEffect(() => {
    if (window.parent === window) return;
    const origin = window.location.origin;
    const onMessage = (event: MessageEvent) => {
      if (event.source !== window.parent || !isTrustedMessage(event, origin)) return;
      if ((event.data as AdminToPreview).type === "enable") setEnabled(true);
    };
    window.addEventListener("message", onMessage);
    const hello: PreviewToAdmin = { source: C2E_SOURCE, type: "ready" };
    window.parent.postMessage(hello, origin);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  useEffect(() => {
    if (!enabled) return;
    const origin = window.location.origin;
    let current: HTMLElement | null = null;
    const measure = () => {
      if (!current || !current.isConnected) return setBox(null);
      const r = current.getBoundingClientRect();
      setBox({
        top: r.top,
        left: r.left,
        width: r.width,
        height: r.height,
        label: blockLabel(current.getAttribute(BLOCK_ATTR.type) ?? ""),
      });
    };
    const onOver = (e: MouseEvent) => {
      current = blockOf(e.target);
      measure();
    };
    const onLeave = () => {
      current = null;
      setBox(null);
    };
    const onClick = (e: MouseEvent) => {
      const el = blockOf(e.target);
      if (!el) return;
      e.preventDefault();
      e.stopPropagation();
      const index = Number(el.getAttribute(BLOCK_ATTR.index));
      const fieldPath = el.getAttribute(BLOCK_ATTR.path) ?? "";
      if (!Number.isInteger(index) || !isValidFieldPath(fieldPath)) return;
      const msg: PreviewToAdmin = {
        source: C2E_SOURCE,
        type: "focus-field",
        fieldPath,
        blockIndex: index,
        blockType: el.getAttribute(BLOCK_ATTR.type) ?? "",
      };
      window.parent.postMessage(msg, origin);
    };
    document.addEventListener("mouseover", onOver);
    document.documentElement.addEventListener("mouseleave", onLeave);
    document.addEventListener("click", onClick, true);
    window.addEventListener("scroll", measure, true);
    window.addEventListener("resize", measure);
    return () => {
      document.removeEventListener("mouseover", onOver);
      document.documentElement.removeEventListener("mouseleave", onLeave);
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("scroll", measure, true);
      window.removeEventListener("resize", measure);
    };
  }, [enabled]);

  if (!enabled || !box) return null;
  return (
    <div
      data-c2e-overlay
      aria-hidden="true"
      style={{
        position: "fixed",
        top: box.top,
        left: box.left,
        width: box.width,
        height: box.height,
        outline: "2px solid #2563eb",
        outlineOffset: -2,
        background: "rgba(37,99,235,0.06)",
        pointerEvents: "none",
        zIndex: 2147483000,
      }}
    >
      <span
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          background: "#2563eb",
          color: "#fff",
          font: "600 12px/1 system-ui, sans-serif",
          padding: "4px 8px",
        }}
      >
        {box.label} · click to edit
      </span>
    </div>
  );
}
