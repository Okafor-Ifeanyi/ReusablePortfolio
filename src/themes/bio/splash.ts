/**
 * Lets the page wait for the splash screen. The hero's entrance (brackets,
 * typing) starts when the splash begins to lift, so it plays in view instead
 * of behind the splash.
 */
export const SPLASH_EVENT = "bio:splash-done";
export const SPLASH_KEY = "bio-splash-seen";

declare global {
  interface Window { __bioSplashDone?: boolean }
}

/** Runs `cb` once the splash is gone (or right away if it isn't showing). Returns a cleanup. */
export function onSplashDone(cb: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const skipped = document.documentElement.dataset.splashSeen === "1";
  const showing = !!document.getElementById("bio-splash");
  if (window.__bioSplashDone || skipped || !showing) {
    cb();
    return () => {};
  }
  const handler = () => cb();
  window.addEventListener(SPLASH_EVENT, handler, { once: true });
  return () => window.removeEventListener(SPLASH_EVENT, handler);
}

export function markSplashDone() {
  window.__bioSplashDone = true;
  window.dispatchEvent(new Event(SPLASH_EVENT));
}
