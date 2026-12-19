"use client";

import { useEffect, useState } from "react";
import type { FieldType } from "@/store/setup.store";

// ponytail: native HTML drag and drop, no library. Works with a mouse or trackpad;
// on touch and keyboard the Up / Down buttons in the settings panel do the same job.

export type Drag =
  | { kind: "step"; id: string }
  | { kind: "section"; id: string }
  | { kind: "field"; id: string }
  | { kind: "palette"; type: FieldType }
  | { kind: "option"; index: number };

let current: Drag | null = null;
const END = "arrivee-dragend";

/** Props that make an element draggable. `image` names the ancestor to show as the drag picture (for handles). */
export function dragSource(d: Drag, image?: string) {
  return {
    draggable: true,
    onDragStart: (e: React.DragEvent) => {
      e.stopPropagation();
      current = d;
      e.dataTransfer.effectAllowed = "copyMove";
      e.dataTransfer.setData("text/plain", d.kind);
      const el = image ? e.currentTarget.closest(image) : null;
      if (el) e.dataTransfer.setDragImage(el, 24, 24);
      document.documentElement.dataset.dragging = d.kind;
    },
    onDragEnd: () => {
      current = null;
      delete document.documentElement.dataset.dragging;
      window.dispatchEvent(new Event(END));
    },
  };
}

/**
 * One list that accepts drops. `at` is where the item would land, for drawing the insertion line.
 * Spread `zone(count)` on the list and `item(i)` on each child.
 */
export function useDropList(accept: Drag["kind"][], onDrop: (d: Drag, index: number) => void) {
  const [at, setAt] = useState<number | null>(null);
  useEffect(() => {
    const off = () => setAt(null);
    window.addEventListener(END, off);
    return () => window.removeEventListener(END, off);
  }, []);
  const ok = () => !!current && accept.includes(current.kind);

  const item = (i: number, axis: "x" | "y" = "y") => ({
    onDragOver: (e: React.DragEvent) => {
      if (!ok()) return;
      e.preventDefault();
      e.stopPropagation();
      const r = e.currentTarget.getBoundingClientRect();
      const after = axis === "x" ? e.clientX > r.left + r.width / 2 : e.clientY > r.top + r.height / 2;
      setAt(i + (after ? 1 : 0));
    },
  });
  const zone = (count: number) => ({
    onDragOver: (e: React.DragEvent) => {
      if (!ok()) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = current?.kind === "palette" ? "copy" : "move";
      setAt((a) => a ?? count);
    },
    onDragLeave: (e: React.DragEvent) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node)) setAt(null);
    },
    onDrop: (e: React.DragEvent) => {
      if (!ok()) return;
      e.preventDefault();
      e.stopPropagation();
      const d = current!;
      const i = at ?? count;
      setAt(null);
      onDrop(d, i);
    },
  });
  return { at, item, zone };
}
