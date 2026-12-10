"use client";

type LoadCallback = () => void;

interface ManagedVideoEntry {
  video: HTMLVideoElement;
  visible: boolean;
  alwaysPlay: boolean;
}

const playEntries = new Map<Element, ManagedVideoEntry>();
const loadCallbacks = new Map<Element, LoadCallback>();
const pendingLoadTimers = new Map<Element, ReturnType<typeof setTimeout>>();

let playObserver: IntersectionObserver | null = null;
let loadObserver: IntersectionObserver | null = null;
let visibilityBound = false;
let modalPauseCount = 0;

function syncVideoPlayback(entry: ManagedVideoEntry) {
  const { video, visible, alwaysPlay } = entry;
  const docHidden =
    typeof document !== "undefined" && document.visibilityState === "hidden";

  const shouldPlay = alwaysPlay
    ? !docHidden
    : visible && !docHidden && modalPauseCount === 0;

  if (shouldPlay) {
    if (video.paused && video.getAttribute("src")) {
      const p = video.play();
      if (p !== undefined) {
        p.catch(() => {
          // Autoplay can be temporarily deferred before metadata arrives.
        });
      }
    }
  } else if (!video.paused) {
    video.pause();
  }
}

function syncAllVideos() {
  playEntries.forEach((entry) => {
    syncVideoPlayback(entry);
  });
}

function ensureVisibilityListener() {
  if (visibilityBound || typeof document === "undefined") return;
  visibilityBound = true;
  document.addEventListener("visibilitychange", syncAllVideos, { passive: true });
}

function getPlayObserver(): IntersectionObserver | null {
  if (typeof window === "undefined" || !("IntersectionObserver" in window)) {
    return null;
  }
  if (!playObserver) {
    playObserver = new IntersectionObserver(
      (entries) => {
        for (const ioEntry of entries) {
          const managed = playEntries.get(ioEntry.target);
          if (!managed) continue;
          managed.visible = ioEntry.isIntersecting;
          syncVideoPlayback(managed);
        }
      },
      {
        root: null,
        rootMargin: "0px",
        threshold: 0.25,
      }
    );
  }
  return playObserver;
}

function getLoadObserver(): IntersectionObserver | null {
  if (typeof window === "undefined" || !("IntersectionObserver" in window)) {
    return null;
  }
  if (!loadObserver) {
    loadObserver = new IntersectionObserver(
      (entries) => {
        for (const ioEntry of entries) {
          const target = ioEntry.target;
          if (!ioEntry.isIntersecting) {
            const existing = pendingLoadTimers.get(target);
            if (existing !== undefined) {
              clearTimeout(existing);
              pendingLoadTimers.delete(target);
            }
            continue;
          }
          if (pendingLoadTimers.has(target) || !loadCallbacks.has(target)) {
            continue;
          }
          // Brief dwell avoids attaching 20+ video decoders mid-flick-scroll.
          const timer = setTimeout(() => {
            pendingLoadTimers.delete(target);
            const cb = loadCallbacks.get(target);
            if (cb) {
              loadCallbacks.delete(target);
              loadObserver?.unobserve(target);
              cb();
            }
          }, 90);
          pendingLoadTimers.set(target, timer);
        }
      },
      {
        root: null,
        rootMargin: "220px 180px",
        threshold: 0,
      }
    );
  }
  return loadObserver;
}

export function observeVideoLoad(el: Element, onNearViewport: LoadCallback): () => void {
  const observer = getLoadObserver();
  if (!observer) {
    onNearViewport();
    return () => {};
  }
  loadCallbacks.set(el, onNearViewport);
  observer.observe(el);
  return () => {
    const existing = pendingLoadTimers.get(el);
    if (existing !== undefined) {
      clearTimeout(existing);
      pendingLoadTimers.delete(el);
    }
    loadCallbacks.delete(el);
    observer.unobserve(el);
  };
}

export function registerManagedVideo(
  container: Element,
  video: HTMLVideoElement,
  alwaysPlay: boolean
): () => void {
  ensureVisibilityListener();
  const entry: ManagedVideoEntry = {
    video,
    visible: alwaysPlay,
    alwaysPlay,
  };
  playEntries.set(container, entry);

  const observer = alwaysPlay ? null : getPlayObserver();
  if (observer) {
    observer.observe(container);
  } else {
    syncVideoPlayback(entry);
  }

  return () => {
    observer?.unobserve(container);
    playEntries.delete(container);
    if (!video.paused) {
      video.pause();
    }
  };
}

export function syncManagedVideo(container: Element) {
  const entry = playEntries.get(container);
  if (entry) {
    syncVideoPlayback(entry);
  }
}

export function acquireModalVideoPause(): () => void {
  modalPauseCount += 1;
  syncAllVideos();
  let released = false;
  return () => {
    if (released) return;
    released = true;
    modalPauseCount = Math.max(0, modalPauseCount - 1);
    syncAllVideos();
  };
}
