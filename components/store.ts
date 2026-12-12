"use client";
// Client-side reading state, shared with the static reader (public/reader/reader.js).
import { useEffect, useState } from "react";
import { STORE } from "@/lib/site";

export interface Progress {
  n: number; // 1-based chapter
  pct: number; // 0..1 within chapter
  t: number; // timestamp
  title: string;
  author: string;
  chapter: string;
  total: number;
  cover?: boolean;
}
export interface ShelfItem {
  title: string;
  author: string;
  added: number;
  cover?: boolean;
}
export interface Bookmark {
  id: number;
  n: number;
  pct: number;
  title: string;
  chapter: string;
  text: string;
  ts: number;
}

function read<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(key);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
}
function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    window.dispatchEvent(new Event("folio-store"));
  } catch {
    /* storage full or blocked */
  }
}

/** Subscribe to a localStorage-backed value (updates across tabs too). */
export function useStore<T>(key: string, fallback: T): [T, (v: T) => void, boolean] {
  const [value, setValue] = useState<T>(fallback);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const load = () => setValue(read(key, fallback));
    load();
    setReady(true);
    window.addEventListener("storage", load);
    window.addEventListener("folio-store", load);
    return () => {
      window.removeEventListener("storage", load);
      window.removeEventListener("folio-store", load);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return [value, (v: T) => write(key, v), ready];
}

export const useProgress = () => useStore<Record<string, Progress>>(STORE.progress, {});
export const useShelf = () => useStore<Record<string, ShelfItem>>(STORE.shelf, {});
export const useBookmarks = () => useStore<Bookmark[]>(STORE.bookmarks, []);

/** Overall fraction through a book. */
export const overall = (p: Progress) => Math.min(1, Math.max(0, (p.n - 1 + p.pct) / Math.max(1, p.total)));
