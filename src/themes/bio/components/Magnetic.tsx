"use client";

import { useRef } from "react";

/* Magnetic button: while the cursor is over it, the button leans toward the
   pointer and its label leans a little further, so the text seems to float
   inside the frame. On leave both spring back past the rest point and settle.
   On touch screens there is no hover, so a press pulls the button toward the
   finger and the release springs it back. */

const FOLLOW = "transform 0.18s cubic-bezier(0.16,1,0.3,1)";
const SPRING = "transform 0.75s cubic-bezier(0.34,1.8,0.5,1)";
/* Keeps the colour hover fades the buttons already have */
const COLOURS = "background-color 0.2s ease, color 0.2s ease, border-color 0.2s ease";

export default function Magnetic({
  children,
  className,
  style,
  strength = 0.25,
  labelStrength = 0.1,
  ...rest
}: React.AnchorHTMLAttributes<HTMLAnchorElement> & {
  strength?: number;
  labelStrength?: number;
}) {
  const ref = useRef<HTMLAnchorElement>(null);
  const labelRef = useRef<HTMLSpanElement>(null);

  function pull(clientX: number, clientY: number) {
    const el = ref.current, label = labelRef.current;
    if (!el || !label) return;
    // Measure the untransformed box so the pull doesn't feed back on itself
    const rect = el.getBoundingClientRect();
    const m = new DOMMatrixReadOnly(getComputedStyle(el).transform);
    const cx = rect.left - m.m41 + rect.width / 2;
    const cy = rect.top - m.m42 + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    el.style.transition = `${FOLLOW}, ${COLOURS}`;
    label.style.transition = FOLLOW;
    el.style.transform = `translate3d(${dx * strength}px, ${dy * strength}px, 0)`;
    label.style.transform = `translate3d(${dx * labelStrength}px, ${dy * labelStrength}px, 0)`;
  }

  function release() {
    const el = ref.current, label = labelRef.current;
    if (!el || !label) return;
    el.style.transition = `${SPRING}, ${COLOURS}`;
    label.style.transition = SPRING;
    el.style.transform = "translate3d(0,0,0)";
    label.style.transform = "translate3d(0,0,0)";
  }

  return (
    <a
      ref={ref}
      {...rest}
      className={className}
      style={{ ...style, willChange: "transform" }}
      onPointerMove={(e) => { if (e.pointerType === "mouse" || e.pointerType === "pen") pull(e.clientX, e.clientY); }}
      onPointerLeave={release}
      onPointerDown={(e) => { if (e.pointerType === "touch") pull(e.clientX, e.clientY); }}
      onPointerUp={(e) => { if (e.pointerType === "touch") release(); }}
      onPointerCancel={release}
    >
      <span ref={labelRef} className="inline-block pointer-events-none" style={{ willChange: "transform" }}>
        {children}
      </span>
    </a>
  );
}
