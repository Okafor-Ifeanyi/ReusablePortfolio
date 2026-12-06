"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { preload } from "react-dom";
import { SPLASH_KEY, markSplashDone } from "../splash";

/*
 * Splash screen: the owner's portrait rises out of the dark as the
 * background, black and white, one side of the face falling into shadow; the
 * brand mark builds itself stroke by stroke, the hero's bracket curtain parts
 * on "Hi, I'm <name>", and the whole panel lifts away to reveal the page. Shown once per browser session; a tap, click or key
 * skips it. Brand ink (#05050D) in both themes, like the IF. mark itself.
 */

const E = "cubic-bezier(0.16,1,0.3,1)";
const SP = "cubic-bezier(0.34,1.4,0.64,1)";
const LIFT_E = "cubic-bezier(0.76,0,0.24,1)";
/** The hero curtain's in-out ease */
const CURTAIN_E = "cubic-bezier(0.65,0,0.35,1)";
/** When the panel starts lifting, and how long the lift takes */
const EXIT_AT_MS = 3900;
const LIFT_MS = 900;

/** The monogram: the first two letters of the first name ("Ifeanyi" -> "IF"), as in the brand mark */
const monogramOf = (name: string) => (name.split(/\s+/)[0] ?? "").slice(0, 2).toUpperCase();

/**
 * The IF. mark, drawn on its own 45px grid (5 × 4 cells) exactly as in the
 * brand artwork: I, F with a shorter middle arm, and the grey full-stop block.
 * Each stroke grows from where a pen would start it.
 */
function IfMark() {
  const bar = (delay: number, origin: string, axis: "X" | "Y") => ({
    transformOrigin: origin,
    transformBox: "fill-box" as const,
    animation: `bio-splash-grow${axis} 0.6s ${E} ${delay}s both`,
  });
  return (
    <svg viewBox="0 0 5 4" className="bio-splash-mark" aria-hidden>
      <rect x="0" y="0" width="1" height="4" fill="#FCFCFF" style={bar(0.15, "bottom", "Y")} />
      <rect x="2" y="0" width="1" height="4" fill="#FCFCFF" style={bar(0.3, "bottom", "Y")} />
      <rect x="2" y="0" width="3" height="1" fill="#FCFCFF" style={bar(0.55, "left", "X")} />
      <rect x="2" y="1.5" width="2" height="1" fill="#FCFCFF" style={bar(0.68, "left", "X")} />
      <rect
        x="4" y="3" width="1" height="1" fill="#808086"
        style={{ transformOrigin: "center", transformBox: "fill-box", animation: `bio-splash-pop 0.55s ${SP} 0.95s both` }}
      />
    </svg>
  );
}

/** Any other name: its initials in the brand type, with the same grey full stop */
function TextMark({ initials }: { initials: string }) {
  return (
    <span className="bio-splash-textmark" aria-hidden style={{ animation: `bio-splash-rise 0.7s ${E} 0.15s both` }}>
      {initials}
      <span className="bio-splash-dot" style={{ animation: `bio-splash-pop 0.55s ${SP} 0.75s both` }} />
    </span>
  );
}

/** When the name line arrives, after the mark (and the portrait, if any) */
const LINE_AT = (photo: boolean) => (photo ? 1.2 : 1.05);

export default function Splash({ name, photo }: { name: string | null; photo?: string | null }) {
  const fullName = name?.trim() || "";
  // Fetch the portrait with the page, so it is ready when its curtain opens
  if (photo) preload(photo, { as: "image", fetchPriority: "high" });
  const lineAt = LINE_AT(!!photo);
  const initials = monogramOf(fullName);
  const [phase, setPhase] = useState<"show" | "lift" | "gone">("show");
  const lineRef = useRef<HTMLSpanElement>(null);
  const [half, setHalf] = useState(0);

  // Brackets start together at the centre and part to the line's edges
  useLayoutEffect(() => {
    const el = lineRef.current;
    if (el) setHalf(el.offsetWidth / 2);
  }, []);

  useEffect(() => {
    // Already seen this session: the inline script hid it before paint
    if (document.documentElement.dataset.splashSeen === "1") {
      const raf = requestAnimationFrame(() => setPhase("gone"));
      return () => cancelAnimationFrame(raf);
    }
    try { sessionStorage.setItem(SPLASH_KEY, "1"); } catch {}
    const root = document.documentElement;
    const prevOverflow = root.style.overflow;
    root.style.overflow = "hidden";

    let goneTimer: ReturnType<typeof setTimeout>;
    let lifted = false;
    const lift = () => {
      if (lifted) return;
      lifted = true;
      clearTimeout(liftTimer);
      setPhase("lift");
      root.style.overflow = prevOverflow;
      markSplashDone();
      goneTimer = setTimeout(() => setPhase("gone"), LIFT_MS + 50);
    };
    const liftTimer = setTimeout(lift, EXIT_AT_MS);
    // A tap, click or key skips ahead
    const skip = () => lift();
    window.addEventListener("pointerdown", skip, { once: true });
    window.addEventListener("keydown", skip, { once: true });
    return () => {
      clearTimeout(liftTimer);
      clearTimeout(goneTimer);
      window.removeEventListener("pointerdown", skip);
      window.removeEventListener("keydown", skip);
      root.style.overflow = prevOverflow;
    };
  }, []);

  if (phase === "gone") return null;
  const lifting = phase === "lift";

  return (
    <div
      id="bio-splash"
      role="status"
      aria-label={fullName ? `Hi, I'm ${fullName}` : "Loading"}
      className="fixed inset-0 z-[200] flex items-center justify-center overflow-hidden bg-[#05050D] text-[#FCFCFF]"
      style={{
        clipPath: lifting ? "inset(0 0 100% 0)" : "inset(0 0 0% 0)",
        transition: `clip-path ${LIFT_MS}ms ${LIFT_E}`,
      }}
    >
      <style>{`
        html[data-splash-seen="1"] #bio-splash { display: none; }
        .bio-splash-mark { width: clamp(76px, 10vw, 120px); height: auto; overflow: visible; }
        /* The portrait is the whole background, edge to edge, kept to the
           subject's side (right). Its left side falls into the ink, which also
           shades the near half of the face. The text never moves: it stays in
           the centre of the screen, on top.
           Ultrawide screens: the photo stops at a 2:1 stage in the middle and
           feathers into the ink at both ends, so a 34" monitor neither crops
           the head off nor shows a hard edge. */
        .bio-splash-photo { position: absolute; top: 0; bottom: 0; left: 50%;
          width: min(100%, 200vh); transform: translateX(-50%); }
        @media (min-aspect-ratio: 2/1) {
          .bio-splash-photo {
            -webkit-mask-image: linear-gradient(to right, transparent, #000 10%, #000 90%, transparent);
                    mask-image: linear-gradient(to right, transparent, #000 10%, #000 90%, transparent); }
        }
        .bio-splash-shade { position: absolute; inset: 0;
          background:
            radial-gradient(ellipse 34% 26% at 50% 50%, rgba(5,5,13,0.55), transparent 100%),
            linear-gradient(to right, #05050D 0%, #05050D 18%, rgba(5,5,13,0.88) 36%, rgba(5,5,13,0.5) 54%, rgba(5,5,13,0.18) 72%, rgba(5,5,13,0.1) 100%),
            linear-gradient(to bottom, rgba(5,5,13,0.45), transparent 22%, transparent 70%, rgba(5,5,13,0.75)); }
        /* Phones: the photo is cropped to its subject, so shade a little more
           to keep the centred text clear over it */
        @media (max-width: 639px) {
          .bio-splash-shade { background:
            radial-gradient(ellipse 60% 22% at 50% 50%, rgba(5,5,13,0.7), transparent 100%),
            linear-gradient(to right, #05050D 0%, rgba(5,5,13,0.9) 22%, rgba(5,5,13,0.55) 48%, rgba(5,5,13,0.25) 75%, rgba(5,5,13,0.2) 100%),
            linear-gradient(to bottom, rgba(5,5,13,0.4), transparent 25%, transparent 65%, rgba(5,5,13,0.85)); }
        }
        @keyframes bio-splash-photo-in { from { opacity: 0; } to { opacity: 1; } }
        @keyframes bio-splash-drift { from { transform: scale(1.1); } to { transform: scale(1); } }
        .bio-splash-textmark { position: relative; display: inline-flex; align-items: flex-end; gap: 0.08em;
          font-family: var(--font-family-power, inherit); font-size: clamp(64px, 9vw, 112px); line-height: 0.8;
          font-weight: 400; letter-spacing: -0.02em; }
        .bio-splash-dot { display: inline-block; width: 0.2em; height: 0.2em; background: #808086; }
        @keyframes bio-splash-growY { from { transform: scaleY(0); } to { transform: scaleY(1); } }
        @keyframes bio-splash-growX { from { transform: scaleX(0); } to { transform: scaleX(1); } }
        @keyframes bio-splash-pop { from { transform: scale(0); } to { transform: scale(1); } }
        @keyframes bio-splash-rise { from { transform: translateY(30%); opacity: 0; } to { transform: none; opacity: 1; } }
        @keyframes bio-splash-open { from { clip-path: inset(0 50% 0 50%); } to { clip-path: inset(0 0 0 0); } }
        @keyframes bio-splash-fade { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
      `}</style>

      {photo && (
        <div aria-hidden className="bio-splash-photo" style={{ animation: `bio-splash-photo-in 1.6s ${CURTAIN_E} 0.1s both` }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={photo}
            alt=""
            className="absolute inset-0 h-full w-full object-cover"
            style={{
              // The subject sits on the right of the frame; keep the head in view
              objectPosition: "75% 22%",
              filter: "grayscale(1) contrast(1.15) brightness(0.85)",
              animation: `bio-splash-drift ${EXIT_AT_MS / 1000 + 1}s cubic-bezier(0.2,0,0.2,1) both`,
            }}
          />
          <span className="bio-splash-shade" />
        </div>
      )}

      <div
        className="relative flex flex-col items-center gap-8 sm:gap-10 px-6"
        style={{
          transform: lifting ? "translateY(-8vh)" : "none",
          opacity: lifting ? 0.4 : 1,
          transition: `transform ${LIFT_MS}ms ${LIFT_E}, opacity ${LIFT_MS}ms ${LIFT_E}`,
        }}
      >
        {initials === "IF" ? <IfMark /> : <TextMark initials={initials || "·"} />}

        {fullName && (
          <p
            className="relative flex items-center whitespace-nowrap"
            style={{
              fontSize: "clamp(20px, 3vw, 34px)", letterSpacing: "-0.01em", lineHeight: 1.2,
              // The brackets appear only once the mark has finished drawing
              animation: `bio-splash-fade 0.35s ${E} ${lineAt}s both`,
            }}
          >
            {/* The hero's brackets: they meet at the centre, then part to frame the line */}
            <span
              aria-hidden
              className="absolute left-1/2 text-[#808086]"
              style={{
                translate: `calc(-100% - ${half}px - 0.25em) 0`,
                animation: `bio-splash-bracket-l 0.9s ${E} ${lineAt + 0.15}s both`,
              }}
            >
              {"{"}
            </span>
            <span
              ref={lineRef}
              style={{ animation: `bio-splash-open 0.9s ${E} ${lineAt + 0.15}s both` }}
            >
              <span className="text-[#808086]">Hi, I&apos;m </span>
              {fullName}
            </span>
            <span
              aria-hidden
              className="absolute left-1/2 text-[#808086]"
              style={{
                translate: `calc(${half}px + 0.25em) 0`,
                animation: `bio-splash-bracket-r 0.9s ${E} ${lineAt + 0.15}s both`,
              }}
            >
              {"}"}
            </span>
            <style>{`
              @keyframes bio-splash-bracket-l { from { translate: -100% 0; } }
              @keyframes bio-splash-bracket-r { from { translate: 0 0; } }
            `}</style>
          </p>
        )}

        {/* A hairline that fills while the splash holds, so the wait reads as intentional */}
        <span aria-hidden className="block h-px w-48 sm:w-72 bg-white/10 overflow-hidden" style={{ animation: `bio-splash-fade 0.6s ${E} ${lineAt + 0.35}s both` }}>
          <span
            className="block h-full bg-[#FCFCFF]/70 origin-left"
            style={{ animation: `bio-splash-growX ${EXIT_AT_MS / 1000 - (lineAt + 0.45)}s linear ${lineAt + 0.45}s both` }}
          />
        </span>
      </div>
    </div>
  );
}
