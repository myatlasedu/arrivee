import { useState } from "react";

/**
 * A local copy of something being edited in a drawer: typing changes only the copy, and Save sends it.
 * `dirty` says whether it differs from what the server has; Cancel throws the copy away.
 */
export function useDraft<T>(saved: T) {
  const [draft, setDraft] = useState(saved);
  /** Change it in place, as an edit recipe */
  const edit = (fn: (x: T) => void) => setDraft((prev) => { const next = structuredClone(prev); fn(next); return next; });
  const patch = (p: Partial<T>) => setDraft((prev) => ({ ...prev, ...p }));
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  return { draft, edit, patch, dirty, reset: () => setDraft(saved) };
}

/** Runs a save: whether it's going, and what went wrong if it failed */
export function useSaving() {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();
  const run = async (work: () => Promise<void>) => {
    setSaving(true);
    setError(undefined);
    try {
      await work();
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setSaving(false);
    }
  };
  return { saving, error, setError, run };
}
