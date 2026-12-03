"use client";

import { useRef, useEffect, useState } from "react";
import { truncate, toBulletPoints } from "@/lib/utils";
import type { BioProject } from "../index";

const E = "cubic-bezier(0.16,1,0.3,1)";

function TechTag({ label }: { label: string }) {
  return (
    <span
      className="inline-flex items-center px-2 py-1 border border-light-text dark:border-dark-text rounded-xs text-light-text dark:text-dark-text whitespace-nowrap"
      style={{ fontSize: "14px", letterSpacing: "0.05em", lineHeight: "150%" }}
    >
      {label}
    </span>
  );
}

function ProjectCard({
  project, index, visible, expanded, onToggle,
}: {
  project: BioProject; index: number; visible: boolean; expanded: boolean; onToggle: () => void;
}) {
  const cardRef = useRef<HTMLDivElement>(null);

  // When this row opens and the one above it closes, the page shifts up.
  // Once the swap settles, bring this row's title back into view.
  useEffect(() => {
    if (!expanded) return;
    const t = setTimeout(() => {
      const el = cardRef.current;
      if (!el) return;
      const top = el.getBoundingClientRect().top;
      const nav = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--bio-nav-h")) || 64;
      if (top < nav + 80 || top > window.innerHeight * 0.6) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }, 480);
    return () => clearTimeout(t);
  }, [expanded]);
  const points = project.description ? toBulletPoints(project.description) : [];
  const panelId = `project-panel-${project.id}`;

  return (
    <div
      ref={cardRef}
      className="border-b border-light-border/40 dark:border-dark-border/40"
      style={{
        scrollMarginTop: "calc(var(--bio-nav-h, 64px) + 96px)",
        opacity: visible ? undefined : 0,
        animation: visible
          ? `bio-fade-up 0.65s ${E} ${0.1 + index * 0.08}s both`
          : "none",
      }}
    >
      {/* Collapsed row — the whole row is one button. Click/tap only (no
          hover-to-open), so rows never open and shift while the cursor passes. */}
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={expanded}
        aria-controls={panelId}
        className="group relative w-full text-left flex items-start sm:items-center justify-between gap-4 py-6 sm:py-8 px-0 sm:px-4 cursor-pointer rounded-sm
          transition-colors duration-300 hover:bg-light-text/3 dark:hover:bg-dark-text/3 active:bg-light-text/6 dark:active:bg-dark-text/6
          focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-text dark:focus-visible:outline-dark-text"
      >
        {/* Hover cue: a thin bar grows on the left while the row content eases
            right. Transform only (no padding change), so nothing reflows. Tailwind's
            hover variants only fire on devices that can hover, so touch is unaffected. */}
        <span
          aria-hidden
          className="pointer-events-none absolute left-0 top-5 bottom-5 sm:top-6 sm:bottom-6 w-0.5 rounded-full bg-light-text dark:bg-dark-text origin-center scale-y-0 opacity-0
            transition-[transform,opacity] duration-300 ease-out group-hover:scale-y-100 group-hover:opacity-100 sm:group-aria-expanded:scale-y-100 sm:group-aria-expanded:opacity-100
            motion-reduce:transition-none"
        />
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 min-w-0 flex-1
          transition-transform duration-300 ease-out group-hover:translate-x-3 sm:group-aria-expanded:translate-x-3
          motion-reduce:transition-none motion-reduce:group-hover:translate-x-0 motion-reduce:sm:group-aria-expanded:translate-x-0">
          <div className="min-w-0">
            <h3
              className="text-light-text dark:text-dark-text transition-opacity duration-300 group-hover:opacity-70"
              style={{ fontSize: "clamp(24px, 6vw, 36px)", lineHeight: "130%", fontWeight: 400 }}
            >
              {project.title}
              {project.featured && (
                <span
                  className="ml-3 align-middle inline-flex items-center px-2 py-0.5 rounded-xs border border-light-text/40 dark:border-dark-text/40 text-light-muted dark:text-dark-muted"
                  style={{ fontSize: "12px", letterSpacing: "0.08em", lineHeight: "150%" }}
                >
                  FEATURED
                </span>
              )}
            </h3>
            {project.subtitle && (
              <p
                className="text-light-muted dark:text-dark-muted mt-1"
                style={{ fontSize: "15px" }}
              >
                {truncate(project.subtitle, 50)}
              </p>
            )}
            {/* Touch screens have no hover cue, so spell out that the row opens */}
            <span
              className="sm:hidden inline-flex items-center gap-1 mt-2 text-light-text/70 dark:text-dark-text/70 underline underline-offset-4 decoration-dotted"
              style={{ fontSize: "14px" }}
            >
              {expanded ? "Tap to close" : "Tap to view details"}
            </span>
          </div>

          {/* Tag set stays the same open or closed, so the row never reflows */}
          <div className="hidden sm:flex flex-wrap justify-end items-center gap-2.5">
            {project.skills.slice(0, 7).map((skill) => (
              <TechTag key={skill} label={skill} />
            ))}
            {project.skills.length > 7 && (
              <span
                className="inline-flex items-center px-2 py-1 text-light-muted dark:text-dark-muted whitespace-nowrap"
                style={{ fontSize: "14px", letterSpacing: "0.05em", lineHeight: "150%" }}
              >
                +{project.skills.length - 7} more
              </span>
            )}
          </div>
        </div>

        {/* Plus that turns into a minus: a clear "this opens" cue on every screen */}
        <span
          aria-hidden
          className="relative shrink-0 mt-1 sm:mt-0 w-10 h-10 sm:w-11 sm:h-11 rounded-full border border-light-text/40 dark:border-dark-text/40 text-light-text dark:text-dark-text
            transition-colors duration-300 group-hover:border-light-text dark:group-hover:border-dark-text"
        >
          <span
            className="absolute left-1/2 top-1/2 w-4 h-px bg-current"
            style={{ transform: "translate(-50%, -50%)" }}
          />
          <span
            className="absolute left-1/2 top-1/2 w-4 h-px bg-current"
            style={{
              transform: `translate(-50%, -50%) rotate(${expanded ? 0 : 90}deg)`,
              transition: `transform 0.45s ${E}`,
            }}
          />
        </span>
      </button>

      {/* Expanded panel */}
      {/* Height eases open via grid rows; the content glides up and fades in
          just behind it, and on close fades out first so nothing pops. */}
      <div
        id={panelId}
        role="region"
        aria-label={`${project.title} details`}
        inert={!expanded}
        className="grid"
        style={{
          gridTemplateRows: expanded ? "1fr" : "0fr",
          transition: `grid-template-rows ${expanded ? "0.6s" : "0.45s"} ${E}`,
        }}
      >
        <div className="overflow-hidden min-h-0">
          <div
            className="flex flex-col md:flex-row gap-6 md:gap-8 px-0 sm:px-4 pt-2 pb-10 sm:pb-12"
            style={{
              opacity: expanded ? 1 : 0,
              transform: expanded ? "translateY(0)" : "translateY(-12px)",
              transition: expanded
                ? `opacity 0.45s ease 0.12s, transform 0.6s ${E} 0.08s`
                : `opacity 0.2s ease, transform 0.3s ease`,
            }}
          >
            {/* Cover image */}
            <div className="relative w-full md:w-105 aspect-video rounded-lg shrink-0 overflow-hidden border border-light-border/20 dark:border-dark-border/20">
              {project.coverImageUrl ? (
                <>
                  <div
                    aria-hidden
                    className="absolute inset-0 scale-110"
                    style={{
                      backgroundImage: `url(${project.coverImageUrl})`,
                      backgroundSize: "cover",
                      backgroundPosition: "center",
                      filter: "blur(20px)",
                      opacity: 0.6,
                    }}
                  />
                  <img
                    src={project.coverImageUrl}
                    alt={project.title}
                    className="relative z-10 w-full h-full object-contain"
                  />
                </>
              ) : (
                <div className="w-full h-full bg-light-text/5 dark:bg-dark-text/5 flex items-center justify-center">
                  <span className="text-light-muted dark:text-dark-muted text-sm">
                    {project.title} preview
                  </span>
                </div>
              )}
            </div>

            {/* Details */}
            <div className="flex flex-col gap-4 justify-center flex-1">
              {points.length > 0 && (
                points.length === 1 ? (
                  <p
                    className="text-light-muted dark:text-dark-muted"
                    style={{ fontSize: "clamp(16px, 4vw, 20px)", lineHeight: "150%", fontWeight: 300 }}
                  >
                    {points[0]}
                  </p>
                ) : (
                  <ul
                    className="list-disc pl-5 flex flex-col gap-2 text-light-muted dark:text-dark-muted marker:text-light-text/50 dark:marker:text-dark-text/50"
                    style={{ fontSize: "clamp(16px, 4vw, 20px)", lineHeight: "150%", fontWeight: 300 }}
                  >
                    {points.map((point, i) => (
                      <li key={i}>{point}</li>
                    ))}
                  </ul>
                )
              )}

              {project.skills.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {project.skills.map((skill) => (
                    <TechTag key={skill} label={skill} />
                  ))}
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
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Projects({ projects }: { projects: BioProject[] }) {
  const sectionRef = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState(false);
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

  return (
    <section
      ref={sectionRef}
      id="projects"
      className="bg-light-bg dark:bg-dark-bg transition-colors duration-300 py-16"
    >
      <div className="max-w-360 mx-auto px-6 sm:px-10 lg:px-15">
        <div className="bio-section-title bg-light-bg dark:bg-dark-bg transition-colors duration-300 py-2 mb-4 sm:mb-6">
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
        </div>

        <div className="flex flex-col px-0 sm:px-4">
          {projects.map((project, i) => (
            <ProjectCard
              key={project.id}
              project={project}
              index={i}
              visible={visible}
              expanded={openId === project.id}
              onToggle={() => setOpenId((cur) => (cur === project.id ? null : project.id))}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
