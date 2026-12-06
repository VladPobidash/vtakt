import { useState } from "react";

/**
 * Values that outlive the screen but not the app: a search or a filter stays while a song is
 * opened and closed, and is gone after a restart.
 */
const memory = new Map<string, unknown>();

export function useRemembered<T>(key: string, initial: T): [T, (value: T) => void] {
  const [value, setValue] = useState<T>(() => (memory.has(key) ? (memory.get(key) as T) : initial));
  return [
    value,
    (next: T) => {
      memory.set(key, next);
      setValue(next);
    },
  ];
}
