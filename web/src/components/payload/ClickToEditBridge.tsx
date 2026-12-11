"use client";

import { useEffect } from "react";
import {
  C2E_SOURCE,
  type AdminToPreview,
  type PreviewToAdmin,
  adminFieldId,
  adminRowId,
  isTrustedMessage,
  isValidFieldPath,
} from "@/lib/page-blocks/click-to-edit";

function focusIn(root: HTMLElement) {
  const target = root.matches("input,textarea,select,[contenteditable]")
    ? root
    : root.querySelector<HTMLElement>("input:not([type=hidden]),textarea,select,[contenteditable=true]");
  target?.focus({ preventScroll: true });
}

function reveal(index: number, fieldPath: string) {
  const row = document.getElementById(adminRowId(index));
  if (!row) return;
  // Expand a collapsed block row before looking for the field.
  const collapsed = row.querySelector<HTMLElement>(".collapsible--collapsed .collapsible__toggle, .collapsible--collapsed [class*='toggle']");
  if (row.querySelector(".collapsible--collapsed") && collapsed) collapsed.click();
  const find = () => document.getElementById(adminFieldId(fieldPath)) ?? row;
  requestAnimationFrame(() => {
    const el = find();
    el.scrollIntoView({ block: "center", behavior: "smooth" });
    focusIn(el);
  });
}

/** Admin side of click-to-edit. Answers the preview handshake and focuses the clicked block. */
export default function ClickToEditBridge() {
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (!isTrustedMessage(event, window.location.origin)) return;
      const frames = Array.from(document.querySelectorAll("iframe"));
      if (!frames.some((f) => f.contentWindow === event.source)) return;
      const data = event.data as PreviewToAdmin;
      if (data.type === "ready") {
        const reply: AdminToPreview = { source: C2E_SOURCE, type: "enable" };
        (event.source as Window).postMessage(reply, window.location.origin);
      } else if (data.type === "focus-field" && isValidFieldPath(data.fieldPath) && Number.isInteger(data.blockIndex)) {
        reveal(data.blockIndex, data.fieldPath);
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);
  return null;
}
