"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";

/* Edge-to-edge name at the foot of the page. Phones show the initials
   ("IF"), wider screens the full name on one line. The type is sized from a
   measurement so it always spans the full width and never wraps, from a
   small laptop up to an ultrawide. The bottom of the letters bleeds off the
   page edge. Letters rise in one after another when the footer comes into
   view, and each one lifts a little under the cursor. */

const E = "cubic-bezier(0.16,1,0.3,1)";
const SPRING = "cubic-bezier(0.34,1.56,0.64,1)";

/* Same monogram as the splash: first two letters of the first name ("Ifeanyi" -> "IF") */
const monogramOf = (name: string) => (name.trim().split(/\s+/)[0] ?? "").slice(0, 2).toUpperCase();

function FitLine({
  text,
  className,
  visible,
  settled,
  fallbackVw,
}: {
  text: string;
  className: string;
  visible: boolean;
  settled: boolean;
  /* Size used before the measurement runs (first paint, server render) */
  fallbackVw: number;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLSpanElement>(null);
  const [size, setSize] = useState<number | null>(null);

  useLayoutEffect(() => {
    const fit = () => {
      const box = boxRef.current, probe = measureRef.current;
      if (!box || !probe || !box.offsetWidth || !probe.offsetWidth) return;
      // The probe is set at 100px; scale it so the word fills the box
      const next = Math.floor((box.clientWidth / probe.offsetWidth) * 100 * 100) / 100;
      setSize((prev) => (prev === next ? prev : next));
    };
    fit();
    const ro = new ResizeObserver(fit);
    if (boxRef.current) ro.observe(boxRef.current);
    // Re-fit once the display font has loaded, since it changes the width
    document.fonts?.ready.then(fit);
    return () => ro.disconnect();
  }, [text]);

  const letters = Array.from(text);

  return (
    <div ref={boxRef} className={`relative w-full ${className}`}>
      {/* Invisible copy at a fixed size, used only to measure the word */}
      <span
        ref={measureRef}
        aria-hidden
        className="absolute left-0 top-0 invisible whitespace-nowrap pointer-events-none"
        style={{ fontSize: "100px", lineHeight: 1, letterSpacing: "0.045em" }}
      >
        {text}
      </span>

      <div
        aria-hidden
        className="flex justify-center whitespace-nowrap select-none"
        style={{
          fontSize: size ? `${size}px` : `${fallbackVw}vw`,
          lineHeight: 0.8,
          letterSpacing: "0.045em",
          /* Pushes the lower part of the letters past the footer's edge */
          marginBottom: "-0.03em",
        }}
      >
        {letters.map((ch, i) => (
          <span
            key={i}
            className="inline-block overflow-hidden"
            style={{ paddingTop: "0.1em" }}
          >
            <span
              className="bio-wordmark-letter inline-block"
              style={{
                transform: visible ? "translateY(0)" : "translateY(105%)",
                /* Staggered rise first; after that a quick spring for the hover lift */
                transition: settled
                  ? `transform 0.5s ${SPRING}`
                  : `transform 1.1s ${E} ${0.15 + i * 0.045}s`,
              }}
            >
              {ch === " " ? " " : ch}
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}

export default function Wordmark({ name }: { name: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [settled, setSettled] = useState(false);

  useEffect(() => {
    if (!visible) return;
    const t = setTimeout(() => setSettled(true), 2200);
    return () => clearTimeout(t);
  }, [visible]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) { setVisible(true); io.disconnect(); } },
      { threshold: 0.25 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const full = name.trim().toUpperCase();
  const initials = monogramOf(name) || full;

  return (
    <div ref={ref} className="bio-wordmark relative w-full overflow-hidden px-[2vw]">
      <h2 className="sr-only">{name}</h2>
      <FitLine text={initials} className="sm:hidden" visible={visible} settled={settled} fallbackVw={70} />
      <FitLine text={full} className="hidden sm:block" visible={visible} settled={settled} fallbackVw={12} />
      <style>{`
        .bio-wordmark-letter {
          color: #FCFCFF;
          background: linear-gradient(180deg, #FCFCFF 35%, rgba(252,252,255,0.28) 100%);
          -webkit-background-clip: text;
          background-clip: text;
          -webkit-text-fill-color: transparent;
        }
        @media (hover: hover) {
          .bio-wordmark-letter:hover {
            transform: translateY(-8%) !important;
          }
        }
      `}</style>
    </div>
  );
}
