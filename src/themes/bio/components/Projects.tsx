"use client";

import { useRef, useEffect, useState, useLayoutEffect } from "react";
import { truncate, toBulletPoints } from "@/lib/utils";
import { isVideoUrl, videoPoster } from "@/lib/media";
import type { BioProject } from "../index";

const E = "cubic-bezier(0.16,1,0.3,1)";
/** Only used when no project is marked Featured: how many of the newest to show instead */
const BEST_FALLBACK = 4;
/** Rows shown per step in the list views before "Show more" */
const PAGE = 8;

/* ── Views ──────────────────────────────────────────────────────────────
   Each project is placed by its skills (full stack / backend / frontend)
   and by its project type (solo / team / open source). */
const FRONTEND = ["react", "next.js", "nextjs", "html", "css", "redux", "expo", "vue", "angular", "svelte"];
const BACKEND = ["node.js", "nodejs", "nestjs", "express", "fastapi", "python", "django", "flask", "go", "golang"];

const hasAny = (skills: string[], list: string[]) =>
  skills.some((s) => list.includes(s.toLowerCase()));

type ViewKey = "best" | "all" | "fullstack" | "backend" | "frontend" | "solo" | "team" | "oss";

const VIEWS: { key: ViewKey; label: string; match: (p: BioProject) => boolean }[] = [
  { key: "best", label: "Best work", match: () => true },
  { key: "all", label: "All", match: () => true },
  { key: "fullstack", label: "Full stack", match: (p) => hasAny(p.skills, FRONTEND) && hasAny(p.skills, BACKEND) },
  { key: "backend", label: "Backend", match: (p) => hasAny(p.skills, BACKEND) && !hasAny(p.skills, FRONTEND) },
  { key: "frontend", label: "Frontend", match: (p) => hasAny(p.skills, FRONTEND) && !hasAny(p.skills, BACKEND) },
  { key: "solo", label: "Solo", match: (p) => (p.projectType ?? "").toLowerCase() === "solo" },
  { key: "team", label: "Team", match: (p) => !["solo", "open source"].includes((p.projectType ?? "").toLowerCase()) },
  { key: "oss", label: "Open source", match: (p) => (p.projectType ?? "").toLowerCase() === "open source" },
];

/** "Best work" = the projects marked Featured in the dashboard (all of them, in
    timeline order). With none marked, the newest few stand in so the tab isn't empty. */
function pickBest(projects: BioProject[]) {
  const featured = projects.filter((p) => p.featured);
  return featured.length > 0 ? featured : projects.slice(0, BEST_FALLBACK);
}

const initials = (title: string) =>
  title.replace(/\(.*?\)/g, "").replace(/[^\p{L}\s]/gu, "").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

/** Fine dot grid used on tiles for projects without a cover image yet */
const DOTS = {
  backgroundImage: "radial-gradient(currentColor 1px, transparent 1px)",
  backgroundSize: "14px 14px",
};

const hostOf = (url: string | null) => {
  if (!url) return null;
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return null; }
};

/* ── Pieces ─────────────────────────────────────────────────────────── */

function TechTag({ label, flip = false }: { label: string; flip?: boolean }) {
  return (
    <span
      className={`inline-flex items-center px-2 py-1 border border-light-text dark:border-dark-text rounded-xs text-light-text dark:text-dark-text whitespace-nowrap transition-colors duration-300${
        flip ? " group-hover:border-dark-text/70 group-hover:text-dark-text" : ""
      }`}
      style={{ fontSize: "14px", letterSpacing: "0.05em", lineHeight: "150%" }}
    >
      {label}
    </span>
  );
}

/** How long each image stays up in a slideshow */
const SLIDE_MS = 3500;
/** How long one wipe between slides takes */
const TURN_MS = 1200;
/** The hero curtain's in-out ease, so the slides open the way the headline does */
const CURTAIN_E = "cubic-bezier(0.65,0,0.35,1)";

/** True on touch screens (no hover), where rows can't play on hover */
function useNoHover() {
  const [noHover, setNoHover] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(hover: none)");
    const set = () => setNoHover(mq.matches);
    set();
    mq.addEventListener("change", set);
    return () => mq.removeEventListener("change", set);
  }, []);
  return noHover;
}

/** True while the element is at least partly on screen */
function useInView<T extends Element>() {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return [ref, inView] as const;
}

/**
 * Slideshow of a project's images and videos, changing with a curtain wipe:
 * the next slide is unveiled from right to left by a moving edge (the same
 * clip-path curtain the hero uses), settling from a slight zoom, while the
 * outgoing slide eases back and dims underneath it. Screenshots stay whole
 * and readable the whole time, which matters for UI work.
 * It plays only while `playing` (on screen, or hovered for rows); otherwise
 * it rests on the first slide. Images hold for SLIDE_MS; a video plays through
 * once and then hands over (a lone video loops). Design rule: animations run
 * for every visitor; OS settings such as Reduce Motion don't switch them off.
 */
function Slides({
  media, title, playing, dots = false, zoom = false,
}: {
  media: string[]; title: string; playing: boolean; dots?: boolean; zoom?: boolean;
}) {
  const live = playing;
  const [index, setIndex] = useState(0);
  /** The outgoing slide, kept visible under `index` while the wipe runs */
  const [turning, setTurning] = useState<number | null>(null);
  const videos = useRef<(HTMLVideoElement | null)[]>([]);
  const pages = useRef<(HTMLSpanElement | null)[]>([]);
  const shades = useRef<(HTMLSpanElement | null)[]>([]);
  const brackets = useRef<(HTMLSpanElement | null)[]>([null, null]);
  const bracketFade = useRef<HTMLSpanElement>(null);
  const many = media.length > 1;
  const indexRef = useRef(0);
  indexRef.current = index;

  const next = () => {
    const from = indexRef.current;
    setTurning(from);
    setIndex((from + 1) % media.length);
  };

  // Back to the first slide when it stops playing, so the cover is what rests.
  useEffect(() => {
    if (!live) { setTurning(null); setIndex(0); }
  }, [live]);

  // Image slides advance on a timer; video slides advance when they end.
  useEffect(() => {
    if (!live || !many || isVideoUrl(media[index])) return;
    const t = setTimeout(next, SLIDE_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live, many, index, media]);

  // The hero's bracket curtain, on the slides: a "{ }" pair meets at the
  // centre and parts to the edges, opening the next slide between them (the
  // same centre-out clip and in-out ease as the hero headline). The outgoing
  // slide eases back and darkens on both sides as the opening grows. An
  // in-out curve, so the movement is visible the whole way, not a snap.
  // Layout effect, so the incoming slide is clipped before its first paint.
  useLayoutEffect(() => {
    if (turning === null) return;
    const incoming = pages.current[index];
    const outgoing = pages.current[turning];
    const outShade = shades.current[turning];
    if (!incoming || !outgoing) { setTurning(null); return; }
    const opts: KeyframeAnimationOptions = { duration: TURN_MS, easing: CURTAIN_E, fill: "forwards" };
    const fade: KeyframeAnimationOptions = { duration: TURN_MS, easing: "linear", fill: "forwards" };
    const [l, r] = brackets.current;
    const anims = [
      incoming.animate(
        [
          { clipPath: "inset(0 50% 0 50%)", transform: "scale(1.06)" },
          { clipPath: "inset(0 0% 0 0%)", transform: "scale(1)" },
        ],
        opts,
      ),
      outgoing.animate([{ transform: "scale(1)" }, { transform: "scale(0.97)" }], opts),
      outShade?.animate([{ opacity: 0 }, { opacity: 0.55 }], opts),
      // Brackets ride the edges of the opening, then fade as they reach the frame
      l?.animate([{ left: "50%" }, { left: "0%" }], opts),
      r?.animate([{ left: "50%" }, { left: "100%" }], opts),
      bracketFade.current?.animate(
        [{ opacity: 0 }, { opacity: 1, offset: 0.12 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }],
        fade,
      ),
    ];
    anims[0]!.onfinish = () => setTurning(null);
    return () => anims.forEach((x) => x?.cancel());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turning]);

  // Only the active video plays.
  useEffect(() => {
    videos.current.forEach((v, i) => {
      if (!v) return;
      if (live && i === index) {
        v.play().catch(() => {});
      } else {
        v.pause();
        if (i !== index && i !== turning) v.currentTime = 0;
      }
    });
  }, [live, index, turning]);

  const zoomCls = zoom ? " transition-transform duration-700 ease-out group-hover:scale-[1.03]" : "";

  return (
    <>
      <span className="absolute inset-0 overflow-hidden bg-black">
        {media.map((url, i) => {
          const on = i === index;
          const turningAway = i === turning;
          const mediaCls = `absolute inset-0 w-full h-full object-cover${zoomCls}`;
          return (
            <span
              key={url}
              ref={(el) => { pages.current[i] = el; }}
              className="absolute inset-0 overflow-hidden"
              style={{
                zIndex: on ? 2 : turningAway ? 1 : 0,
                opacity: on || turningAway ? 1 : 0,
              }}
            >
              {isVideoUrl(url) ? (
                <video
                  ref={(el) => { videos.current[i] = el; }}
                  src={url}
                  poster={videoPoster(url) ?? undefined}
                  muted
                  playsInline
                  loop={!many}
                  preload={on ? "metadata" : "none"}
                  onEnded={many ? next : undefined}
                  aria-label={`${title} video`}
                  className={mediaCls}
                />
              ) : (
                <img
                  src={url}
                  alt={i === 0 ? `${title} preview` : ""}
                  loading="lazy"
                  className={mediaCls}
                />
              )}
              {/* Dims the outgoing slide while the next one wipes in over it */}
              <span
                ref={(el) => { shades.current[i] = el; }}
                aria-hidden
                className="pointer-events-none absolute inset-0 bg-black opacity-0"
              />
            </span>
          );
        })}
      </span>
      {many && (
        <span
          ref={bracketFade}
          aria-hidden
          className="pointer-events-none absolute inset-0 z-[3] opacity-0 font-power text-[#B4B4BA] leading-none"
          style={{ containerType: "size" }}
        >
          {[0, 1].map((side) => (
            <span
              key={side}
              ref={(el) => { brackets.current[side] = el; }}
              className="absolute top-1/2"
              style={{
                left: "50%",
                fontSize: "clamp(18px, 42cqh, 120px)",
                transform: `translate(${side === 0 ? "calc(-100% - 0.08em)" : "0.08em"}, -54%)`,
                textShadow: "0 2px 18px rgba(0,0,0,0.45)",
              }}
            >
              {side === 0 ? "{" : "}"}
            </span>
          ))}
        </span>
      )}
      {dots && many && (
        <span aria-hidden className="absolute z-10 bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5 px-2 py-1 rounded-full bg-black/35 backdrop-blur-sm">
          {media.map((url, i) => (
            <span
              key={url}
              className={`h-1.5 rounded-full bg-white transition-all duration-300 ${i === index ? "w-4 opacity-100" : "w-1.5 opacity-60"}`}
            />
          ))}
        </span>
      )}
    </>
  );
}

/** The still that stands for a project in small thumbnails */
function stillOf(project: BioProject) {
  const first = project.media[0];
  if (!first) return null;
  return isVideoUrl(first) ? videoPoster(first) : first;
}

/**
 * The project's preview: a slideshow (several images and/or a video) that plays
 * while on screen, a single still in small thumbnails, or a monochrome tile
 * when it has no media yet.
 */
function Preview({ project, big = false, className = "" }: { project: BioProject; big?: boolean; className?: string }) {
  const [ref, inView] = useInView<HTMLDivElement>();
  const noHover = useNoHover();
  const still = big ? null : stillOf(project);
  // Touch screens have no hover to play a row's background, so there the small
  // thumbnail itself slides while it's on screen.
  const slideSmall = !big && noHover && project.media.length > 1;
  if (project.media.length > 0 && (big || still)) {
    return (
      <div ref={ref} className={`relative overflow-hidden rounded-sm bg-light-text/5 dark:bg-dark-text/5 ${className}`}>
        {big || slideSmall ? (
          <Slides media={project.media} title={project.title} playing={inView} dots={big} zoom={big} />
        ) : (
          <img src={still!} alt={`${project.title} preview`} loading="lazy" className="absolute inset-0 w-full h-full object-cover" />
        )}
      </div>
    );
  }
  const host = hostOf(project.url);
  return (
    <div
      aria-hidden
      className={`relative overflow-hidden rounded-sm bg-light-text text-light-bg dark:bg-accent-dark dark:text-dark-text ${className}`}
    >
      <span className="absolute inset-0 opacity-[0.12]" style={DOTS} />
      {big ? (
        <span className="absolute inset-0 flex flex-col justify-between p-5 sm:p-7">
          <span className="opacity-60" style={{ fontSize: "14px" }}>{host ?? project.projectType ?? ""}</span>
          <span className="tracking-design" style={{ fontSize: "clamp(32px, 5vw, 56px)", lineHeight: 1.05 }}>
            {project.title.replace(/\s*\(.*?\)/g, "")}
          </span>
        </span>
      ) : (
        <span className="absolute inset-0 flex items-end p-2 tracking-design" style={{ fontSize: "18px", lineHeight: 1 }}>
          {initials(project.title)}
        </span>
      )}
    </div>
  );
}

function PlusIcon({ expanded, flip = false }: { expanded: boolean; flip?: boolean }) {
  return (
    <span
      aria-hidden
      className={`relative shrink-0 w-10 h-10 sm:w-11 sm:h-11 rounded-full border border-light-text/40 dark:border-dark-text/40 text-light-text dark:text-dark-text
        transition-colors duration-300 group-hover:border-light-text dark:group-hover:border-dark-text${
          flip ? " group-hover:border-dark-text! group-hover:text-dark-text" : ""
        }`}
    >
      <span className="absolute left-1/2 top-1/2 w-4 h-px bg-current" style={{ transform: "translate(-50%, -50%)" }} />
      <span
        className="absolute left-1/2 top-1/2 w-4 h-px bg-current"
        style={{
          transform: `translate(-50%, -50%) rotate(${expanded ? 0 : 90}deg)`,
          transition: `transform 0.45s ${E}`,
        }}
      />
    </span>
  );
}

/** Case study, tags, meta and links: the part that opens on click */
function ProjectDetails({ project }: { project: BioProject }) {
  const points = project.description ? toBulletPoints(project.description) : [];
  const bodyStyle = { fontSize: "clamp(16px, 4vw, 20px)", lineHeight: "150%", fontWeight: 300 };
  return (
    <div className="flex flex-col gap-4 justify-center flex-1">
      {points.length === 1 && (
        <p className="text-light-muted dark:text-dark-muted" style={bodyStyle}>{points[0]}</p>
      )}
      {points.length > 1 && (
        <ul
          className="list-disc pl-5 flex flex-col gap-2 text-light-muted dark:text-dark-muted marker:text-light-text/50 dark:marker:text-dark-text/50"
          style={bodyStyle}
        >
          {points.map((point, i) => <li key={i}>{point}</li>)}
        </ul>
      )}

      {project.skills.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {project.skills.map((skill) => <TechTag key={skill} label={skill} />)}
        </div>
      )}

      <div className="flex flex-col gap-2">
        {project.duration && (
          <div className="flex items-center gap-2 text-light-muted dark:text-dark-muted" style={{ fontSize: "16px" }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <circle cx="12" cy="12" r="10" />
              <polyline points="12 6 12 12 16 14" />
            </svg>
            {project.duration}
          </div>
        )}
        {project.projectType && (
          <div className="flex items-center gap-2 text-light-muted dark:text-dark-muted" style={{ fontSize: "16px" }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
              <path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
            {project.projectType}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3 sm:gap-4 mt-2">
        {project.url && (
          <a
            href={project.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center px-5 sm:px-6 py-3 bg-light-text dark:bg-dark-text text-light-bg dark:text-dark-bg rounded-sm font-power transition-opacity hover:opacity-80"
            style={{ fontSize: "clamp(15px, 4vw, 18px)" }}
          >
            Live Product
          </a>
        )}
        {project.repoUrl && (
          <a
            href={project.repoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center px-5 sm:px-6 py-3 border border-light-text dark:border-dark-text text-light-text dark:text-dark-text rounded-sm font-power transition-opacity hover:opacity-70"
            style={{ fontSize: "clamp(15px, 4vw, 18px)" }}
          >
            Source Code
          </a>
        )}
      </div>
    </div>
  );
}

/** Height eases open via grid rows; the content glides in just behind it */
function Expander({ id, label, expanded, children }: { id: string; label: string; expanded: boolean; children: React.ReactNode }) {
  return (
    <div
      id={id}
      role="region"
      aria-label={label}
      inert={!expanded}
      className="grid"
      style={{
        gridTemplateRows: expanded ? "1fr" : "0fr",
        transition: `grid-template-rows ${expanded ? "0.6s" : "0.45s"} ${E}`,
      }}
    >
      <div className="overflow-hidden min-h-0">
        <div
          style={{
            opacity: expanded ? 1 : 0,
            transform: expanded ? "translateY(0)" : "translateY(-12px)",
            transition: expanded
              ? `opacity 0.45s ease 0.12s, transform 0.6s ${E} 0.08s`
              : `opacity 0.2s ease, transform 0.3s ease`,
          }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}

/** Bring an opened item's top back into view once the layout settles */
function useScrollIntoViewWhenOpened(expanded: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!expanded) return;
    const t = setTimeout(() => {
      const el = ref.current;
      if (!el) return;
      const top = el.getBoundingClientRect().top;
      const nav = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--bio-nav-h")) || 64;
      if (top < nav + 80 || top > window.innerHeight * 0.6) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }, 480);
    return () => clearTimeout(t);
  }, [expanded]);
  return ref;
}

const enter = (visible: boolean, index: number) => ({
  opacity: visible ? undefined : 0,
  animation: visible ? `bio-fade-up 0.65s ${E} ${0.05 + index * 0.06}s both` : "none",
});

/* ── Best work: large preview cards ─────────────────────────────────── */

function FeaturedCard({
  project, index, visible, expanded, onToggle,
}: {
  project: BioProject; index: number; visible: boolean; expanded: boolean; onToggle: () => void;
}) {
  const ref = useScrollIntoViewWhenOpened(expanded);
  const panelId = `project-panel-${project.id}`;
  return (
    <div
      ref={ref}
      style={{ scrollMarginTop: "calc(var(--bio-nav-h, 64px) + 160px)", ...enter(visible, index) }}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={expanded}
        aria-controls={panelId}
        className="group w-full text-left cursor-pointer rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-light-text dark:focus-visible:outline-dark-text"
      >
        <Preview
          project={project}
          big
          className="w-full aspect-[16/10]"
        />
        <div className="flex items-start justify-between gap-4 mt-5">
          <div className="min-w-0">
            <h3
              className="text-light-text dark:text-dark-text"
              style={{ fontSize: "clamp(24px, 5vw, 32px)", lineHeight: "130%", fontWeight: 400 }}
            >
              {project.title}
            </h3>
            {project.subtitle && (
              <p className="text-light-muted dark:text-dark-muted mt-1" style={{ fontSize: "15px" }}>
                {truncate(project.subtitle, 70)}
              </p>
            )}
          </div>
          <PlusIcon expanded={expanded} />
        </div>
        <div className="flex flex-wrap gap-2 mt-4">
          {project.skills.slice(0, 4).map((skill) => <TechTag key={skill} label={skill} />)}
          {project.skills.length > 4 && (
            <span className="inline-flex items-center px-1 text-light-muted dark:text-dark-muted" style={{ fontSize: "14px" }}>
              +{project.skills.length - 4}
            </span>
          )}
        </div>
      </button>

      <Expander id={panelId} label={`${project.title} details`} expanded={expanded}>
        <div className="pt-8 pb-4">
          <ProjectDetails project={project} />
        </div>
      </Expander>
    </div>
  );
}

/* ── Other views: rows with a thumbnail; the row takes on the preview on hover ── */

function ProjectRow({
  project, index, visible, expanded, onToggle,
}: {
  project: BioProject; index: number; visible: boolean; expanded: boolean; onToggle: () => void;
}) {
  const ref = useScrollIntoViewWhenOpened(expanded);
  const panelId = `project-panel-${project.id}`;
  const [hovered, setHovered] = useState(false);

  return (
    <div
      ref={ref}
      className="border-b border-light-border/40 dark:border-dark-border/40"
      style={{ scrollMarginTop: "calc(var(--bio-nav-h, 64px) + 160px)", ...enter(visible, index) }}
    >
      {/* Click/tap only (no hover-to-open), so rows never shift while the cursor passes */}
      <button
        type="button"
        onClick={onToggle}
        onPointerEnter={(e) => e.pointerType === "mouse" && setHovered(true)}
        onPointerLeave={() => setHovered(false)}
        aria-expanded={expanded}
        aria-controls={panelId}
        className="group relative isolate overflow-hidden w-full text-left flex items-center justify-between gap-4 py-5 sm:py-6 px-2 sm:px-4 cursor-pointer rounded-sm
          focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-text dark:focus-visible:outline-dark-text"
      >
        {/* Hover: the row's background becomes the project preview, darkened so the
            text (flipped to light) stays readable. Hover variants only fire on
            devices that can hover, so touch screens keep the plain row. */}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10 opacity-0 group-hover:opacity-100 transition-opacity duration-500"
        >
          {project.media.length > 0 ? (
            <span className="absolute inset-0 scale-110 group-hover:scale-100 transition-transform duration-1000 ease-out">
              <Slides media={project.media} title={project.title} playing={hovered} />
            </span>
          ) : (
            <span className="absolute inset-0 bg-dark-bg text-dark-text"><span className="absolute inset-0 opacity-[0.12]" style={DOTS} /></span>
          )}
          <span className="absolute inset-0 bg-linear-to-r from-dark-bg/85 via-dark-bg/55 to-dark-bg/15" />
        </span>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-6 min-w-0 flex-1
          transition-transform duration-300 ease-out group-hover:translate-x-3">
          <div className="flex items-center gap-4 sm:gap-6 min-w-0">
            {/* The preview is visible before any click */}
            <Preview
              project={project}
              className="w-20 sm:w-32 aspect-[16/10] shrink-0 transition-opacity duration-300 group-hover:opacity-0"
            />
            <div className="min-w-0">
              <h3
                className="text-light-text dark:text-dark-text transition-colors duration-300 group-hover:text-dark-text"
                style={{ fontSize: "clamp(20px, 5vw, 32px)", lineHeight: "130%", fontWeight: 400 }}
              >
                {project.title}
              </h3>
              {project.subtitle && (
                <p
                  className="text-light-muted dark:text-dark-muted mt-1 transition-colors duration-300 group-hover:text-dark-text/75"
                  style={{ fontSize: "15px" }}
                >
                  {truncate(project.subtitle, 60)}
                </p>
              )}
            </div>
          </div>

          <div className="hidden lg:flex flex-wrap justify-end items-center gap-2.5 max-w-[45%]">
            {project.skills.slice(0, 4).map((skill) => <TechTag key={skill} label={skill} flip />)}
            {project.skills.length > 4 && (
              <span
                className="inline-flex items-center px-1 text-light-muted dark:text-dark-muted whitespace-nowrap transition-colors duration-300 group-hover:text-dark-text/75"
                style={{ fontSize: "14px" }}
              >
                +{project.skills.length - 4}
              </span>
            )}
          </div>
        </div>

        <PlusIcon expanded={expanded} flip />
      </button>

      <Expander id={panelId} label={`${project.title} details`} expanded={expanded}>
        <div className="flex flex-col md:flex-row gap-6 md:gap-8 px-0 sm:px-4 pt-4 pb-10 sm:pb-12">
          <Preview project={project} big className="w-full md:w-105 aspect-video shrink-0" />
          <ProjectDetails project={project} />
        </div>
      </Expander>
    </div>
  );
}

/* ── View tabs: a pill slides to the chosen view ────────────────────── */

function ViewTabs({
  views, active, onChange,
}: {
  views: { key: ViewKey; label: string; count: number }[]; active: ViewKey; onChange: (k: ViewKey) => void;
}) {
  const listRef = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState<{ x: number; w: number } | null>(null);

  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const place = () => {
      const btn = list.querySelector<HTMLButtonElement>(`[data-view="${active}"]`);
      if (btn) setPill({ x: btn.offsetLeft, w: btn.offsetWidth });
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(list);
    return () => ro.disconnect();
  }, [active, views.length]);

  // Which ends have more tabs hidden past them (on narrow screens the bar
  // scrolls); those ends fade out instead of cutting a label in half.
  const [edges, setEdges] = useState({ left: false, right: false });
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const check = () => setEdges({
      left: list.scrollLeft > 2,
      right: list.scrollLeft + list.clientWidth < list.scrollWidth - 2,
    });
    check();
    list.addEventListener("scroll", check, { passive: true });
    const ro = new ResizeObserver(check);
    ro.observe(list);
    return () => { list.removeEventListener("scroll", check); ro.disconnect(); };
  }, [views.length]);
  const fade = `linear-gradient(to right, ${edges.left ? "transparent, #000 40px" : "#000"}, ${edges.right ? "#000 calc(100% - 40px), transparent" : "#000"})`;

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    const i = views.findIndex((v) => v.key === active);
    const next = views[(i + (e.key === "ArrowRight" ? 1 : views.length - 1)) % views.length];
    onChange(next.key);
    listRef.current?.querySelector<HTMLButtonElement>(`[data-view="${next.key}"]`)?.focus();
  };

  return (
    /* Glass bar in the style of Apple's Liquid Glass: frosted and see-through,
       a bright rim along the top edge and a soft drop shadow. The selected
       pill fills the bar's full height, with no inner padding. The glass sits
       on the outer wrapper so the edge fade (inner scroller) doesn't clip it. */
    <div
      className="max-w-full w-max rounded-full overflow-hidden
        bg-white/60 dark:bg-white/[0.07] backdrop-blur-xl backdrop-saturate-150
        border border-black/[0.08] dark:border-white/15
        shadow-[inset_0_1px_0_rgba(255,255,255,0.9),inset_0_-1px_0_rgba(0,0,0,0.05),0_1px_3px_rgba(0,0,0,0.08),0_12px_32px_-8px_rgba(0,0,0,0.22)]
        dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.18),inset_0_-1px_0_rgba(0,0,0,0.3),0_10px_30px_-8px_rgba(0,0,0,0.6)]"
    >
    <div
      ref={listRef}
      role="tablist"
      aria-label="Project views"
      onKeyDown={onKeyDown}
      className="relative flex overflow-x-auto rounded-full [scrollbar-width:none] [&::-webkit-scrollbar]:hidden snap-x"
      style={{ maskImage: fade, WebkitMaskImage: fade }}
    >
      {pill && (
        <span
          aria-hidden
          className="absolute inset-y-0 left-0 rounded-full bg-light-text/90 dark:bg-dark-text/90 backdrop-blur-md
            shadow-[inset_0_1px_0_rgba(255,255,255,0.25),inset_0_-1px_1px_rgba(0,0,0,0.25),0_4px_14px_-4px_rgba(0,0,0,0.35)]"
          style={{ width: pill.w, transform: `translateX(${pill.x}px)`, transition: `transform 0.45s ${E}, width 0.45s ${E}` }}
        />
      )}
      {views.map((v) => {
        const on = v.key === active;
        return (
          <button
            key={v.key}
            type="button"
            role="tab"
            data-view={v.key}
            aria-selected={on}
            tabIndex={on ? 0 : -1}
            onClick={() => onChange(v.key)}
            className={`relative z-10 shrink-0 snap-start whitespace-nowrap rounded-full px-5 py-2.5 cursor-pointer transition-colors duration-300
              focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-light-text dark:focus-visible:outline-dark-text
              ${on ? "text-light-bg dark:text-dark-bg" : "text-light-text dark:text-dark-text hover:bg-light-text/5 dark:hover:bg-dark-text/5"}`}
            style={{ fontSize: "15px" }}
          >
            {v.label}
            <sup className={`ml-1 transition-colors duration-300 ${on ? "opacity-70" : "text-light-muted dark:text-dark-muted"}`} style={{ fontSize: "11px" }}>
              {v.count}
            </sup>
          </button>
        );
      })}
    </div>
    </div>
  );
}

/* ── Section ────────────────────────────────────────────────────────── */

export default function Projects({ projects }: { projects: BioProject[] }) {
  const sectionRef = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState(false);
  const [view, setView] = useState<ViewKey>("best");
  const [shown, setShown] = useState(PAGE);
  // Accordion: opening a project closes whichever one was open
  const [openId, setOpenId] = useState<string | null>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) { setVisible(true); observer.disconnect(); } },
      { threshold: 0.05 }
    );
    if (sectionRef.current) observer.observe(sectionRef.current);
    return () => observer.disconnect();
  }, []);

  if (projects.length === 0) return null;

  const best = pickBest(projects);
  const views = VIEWS
    .map((v) => ({ ...v, items: v.key === "best" ? best : projects.filter(v.match) }))
    // Hide views with nothing in them, so every tab leads somewhere
    .filter((v) => v.items.length > 0 && !(v.key === "all" && projects.length <= best.length));
  const current = views.find((v) => v.key === view) ?? views[0];
  const items = current.key === "best" ? current.items : current.items.slice(0, shown);
  const left = current.items.length - items.length;

  const changeView = (k: ViewKey) => {
    setView(k);
    setShown(PAGE);
    setOpenId(null);
  };
  const toggle = (id: string) => setOpenId((cur) => (cur === id ? null : id));

  return (
    <section
      ref={sectionRef}
      id="projects"
      className="bg-light-bg dark:bg-dark-bg transition-colors duration-300 py-16"
    >
      <div className="max-w-360 mx-auto px-6 sm:px-10 lg:px-15">
        {/* Title and view tabs halt together under the sticky header */}
        <div className="bio-section-title bg-light-bg dark:bg-dark-bg transition-colors duration-300 py-2 mb-6 sm:mb-10">
          <h2
            className="text-light-text dark:text-dark-text tracking-design"
            style={{
              fontSize: "clamp(28px, 7vw, 48px)", lineHeight: "150%", fontWeight: 400,
              opacity: visible ? undefined : 0,
              animation: visible ? `bio-fade-up 0.7s ${E} 0s both` : "none",
            }}
          >
            &#123;Projects&#125;
          </h2>
          {views.length > 1 && (
            <div
              className="mt-3"
              style={{ opacity: visible ? undefined : 0, animation: visible ? `bio-fade-up 0.7s ${E} 0.1s both` : "none" }}
            >
              <ViewTabs
                views={views.map(({ key, label, items }) => ({ key, label, count: items.length }))}
                active={current.key}
                onChange={changeView}
              />
            </div>
          )}
        </div>

        {current.key === "best" ? (
          <>
            <div key="best" className="grid grid-cols-1 sm:grid-cols-2 items-start gap-x-8 gap-y-12 sm:gap-y-14">
              {items.map((project, i) => (
                <FeaturedCard
                  key={project.id}
                  project={project}
                  index={i}
                  visible={visible}
                  expanded={openId === project.id}
                  onToggle={() => toggle(project.id)}
                />
              ))}
            </div>
            {projects.length > items.length && (
              <div className="flex justify-center mt-14">
                <button
                  type="button"
                  onClick={() => changeView("all")}
                  className="inline-flex items-center gap-3 px-6 py-3 border border-light-text dark:border-dark-text rounded-sm text-light-text dark:text-dark-text cursor-pointer
                    transition-colors hover:bg-light-text hover:text-light-bg dark:hover:bg-dark-text dark:hover:text-dark-bg"
                  style={{ fontSize: "clamp(15px, 4vw, 18px)" }}
                >
                  See all {projects.length} projects <span aria-hidden>&rarr;</span>
                </button>
              </div>
            )}
          </>
        ) : (
          <>
            <div key={current.key} className="flex flex-col">
              {items.map((project, i) => (
                <ProjectRow
                  key={project.id}
                  project={project}
                  index={i % PAGE}
                  visible={visible}
                  expanded={openId === project.id}
                  onToggle={() => toggle(project.id)}
                />
              ))}
            </div>
            {left > 0 && (
              <div className="flex justify-center mt-10">
                <button
                  type="button"
                  onClick={() => setShown((n) => n + PAGE)}
                  className="inline-flex items-center px-6 py-3 border border-light-text dark:border-dark-text rounded-sm text-light-text dark:text-dark-text cursor-pointer
                    transition-colors hover:bg-light-text hover:text-light-bg dark:hover:bg-dark-text dark:hover:text-dark-bg"
                  style={{ fontSize: "clamp(15px, 4vw, 18px)" }}
                >
                  Show {Math.min(PAGE, left)} more · {left} left
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
