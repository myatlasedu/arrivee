import { useEffect, useState } from "react";

/** The value, once it has stopped changing for `ms` (350 by default): every typed search waits on this */
export function useDebounce<T>(value: T, ms = 350) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}
