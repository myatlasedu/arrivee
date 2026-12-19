import { useCallback, useEffect, useRef } from "react";
import { useSetup } from "@/store/setup.store";

const SAVE_AFTER_MS = 700;

/**
 * Saves `value` to the server a moment after it stops changing, and when the panel closes.
 * Nothing is sent while `ready` is false (the form shows why), or when nothing changed.
 * A failed save keeps what was typed and says why, and the next change tries again.
 */
export function useAutoSave<T>(value: T, save: (value: T) => Promise<unknown>, ready: boolean) {
  const notify = useSetup((s) => s.notify);
  const json = JSON.stringify(value);
  const lastSaved = useRef(json);
  const latest = useRef({ value, save, ready, json });

  useEffect(() => {
    latest.current = { value, save, ready, json };
  });

  const flush = useCallback(async () => {
    const { value, save, ready, json } = latest.current;
    if (!ready || json === lastSaved.current) return;
    lastSaved.current = json;
    try {
      await save(value);
    } catch (error) {
      lastSaved.current = "";
      notify(`Not saved: ${(error as Error).message}`);
    }
  }, [notify]);

  useEffect(() => {
    const timer = setTimeout(flush, SAVE_AFTER_MS);
    return () => clearTimeout(timer);
  }, [json, ready, flush]);

  // Closing the panel saves what's pending
  useEffect(() => () => void flush(), [flush]);
}
