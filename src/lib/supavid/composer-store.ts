"use client";

import { useSyncExternalStore } from "react";

/** What the gallery hands to the composer when someone presses "Remix". */
export interface RemixDraft {
  prompt: string;
  presetSlug: string | null;
  remixOf: string;
  creatorName?: string | null;
}

type RemixListener = (draft: RemixDraft | null) => void;

let remix: RemixDraft | null = null;
const remixListeners = new Set<RemixListener>();

export function setRemix(draft: RemixDraft): void {
  remix = { ...draft };
  remixListeners.forEach((listener) => listener(remix));
}

export function clearRemix(): void {
  remix = null;
  remixListeners.forEach((listener) => listener(null));
}

/** Imperative subscription: the composer uses it to fill its fields and take focus. */
export function subscribeRemix(listener: RemixListener): () => void {
  remixListeners.add(listener);
  return () => {
    remixListeners.delete(listener);
  };
}

const getRemix = () => remix;
const getServerRemix = () => null;

export function useRemix(): RemixDraft | null {
  return useSyncExternalStore(subscribeRemix, getRemix, getServerRemix);
}

// ---------------------------------------------------------------------------
// Small localStorage-backed values (creator name, liked video ids)
// ---------------------------------------------------------------------------

const NAME_KEY = "supavid.creatorName";
const LIKES_KEY = "supavid.likedVideos";
const storageListeners = new Set<() => void>();

function readStorage(key: string): string {
  try {
    return window.localStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
}

function writeStorage(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Private mode or blocked storage: the value simply lasts for this page view.
  }
  memory.set(key, value);
  storageListeners.forEach((listener) => listener());
}

const memory = new Map<string, string>();

function getStored(key: string): string {
  const cached = memory.get(key);
  if (cached !== undefined) return cached;
  const value = readStorage(key);
  memory.set(key, value);
  return value;
}

function subscribeStorage(listener: () => void): () => void {
  storageListeners.add(listener);
  return () => {
    storageListeners.delete(listener);
  };
}

const emptyString = () => "";

export function useCreatorName(): [string, (name: string) => void] {
  const name = useSyncExternalStore(subscribeStorage, () => getStored(NAME_KEY), emptyString);
  return [name, (next: string) => writeStorage(NAME_KEY, next.slice(0, 40))];
}

/** Ids of videos this browser has liked, as a comma-separated string (stable snapshot). */
export function useLikedIds(): string {
  return useSyncExternalStore(subscribeStorage, () => getStored(LIKES_KEY), emptyString);
}

export function setLiked(videoId: string, liked: boolean): void {
  const ids = new Set(getStored(LIKES_KEY).split(",").filter(Boolean));
  if (liked) ids.add(videoId);
  else ids.delete(videoId);
  writeStorage(LIKES_KEY, [...ids].slice(-500).join(","));
}
