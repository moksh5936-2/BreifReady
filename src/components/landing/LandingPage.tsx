"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { scrollState } from "./scrollState";

import PixelGradientBackground from "./PixelGradientBackground";

const CHAOS_FRAGMENTS = [
  { text: "Can we add online payments?", x: "6%", y: "8%", r: "-3deg", d: 0.9 },
  { text: "Actually, let's keep that for later.", x: "52%", y: "2%", r: "2deg", d: 0.45 },
  { text: "I need it by next Friday.", x: "12%", y: "52%", r: "1.5deg", d: 0.7 },
  { text: "Customers should be able to book appointments.", x: "46%", y: "44%", r: "-2deg", d: 0.35 },
  { text: "Do they need an account?", x: "28%", y: "78%", r: "2.5deg", d: 0.55 },
];

const INTEL_ROWS = [
  { label: "Requirement extraction", note: "Requests become tracked decisions" },
  { label: "Exclusion recognition", note: "\u201cNo online payments\u201d stays out of scope" },
  { label: "Contradiction identification", note: "Conflicting statements surface" },
  { label: "Clarification questions", note: "Prioritised by importance" },
  { label: "Scope changes", note: "New replies compared to the baseline" },
  { label: "Dependency relationships", note: "Decisions connected and ordered" },
];

const BRIEF_SECTIONS = [
  "Project overview",
  "Approved deliverables",
  "Responsibilities",
  "Exclusions",
  "Outstanding decisions",
  "Development checklist",
];

export default function LandingPage() {
  const [showIntro, setShowIntro] = useState(false);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const t = window.setTimeout(() => {
      // Skip intro on revisit / reduced motion
      let seen = false;
      try {
        seen = sessionStorage.getItem("briefready-intro-seen") === "1";
      } catch {
        /* ignore */
      }
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (!seen && !reduce) setShowIntro(true);

    }, 0);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!showIntro) return;
    const t = window.setTimeout(() => {
      setShowIntro(false);
      try {
        sessionStorage.setItem("briefready-intro-seen", "1");
      } catch {
        /* ignore */
      }
    }, 1100);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShowIntro(false);
        try {
          sessionStorage.setItem("briefready-intro-seen", "1");
        } catch {
          /* ignore */
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("keydown", onKey);
    };
  }, [showIntro]);

  // Smooth scroll + scroll-driven choreography (landing page only)
  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let lenis: Lenis | null = null;
    let rafId = 0;

    if (!reduce) {
      lenis = new Lenis({ duration: 1.05, smoothWheel: true, touchMultiplier: 1.2 });
      const raf = (time: number) => {
        lenis?.raf(time);
        rafId = requestAnimationFrame(raf);
      };
      rafId = requestAnimationFrame(raf);
      lenis.on("scroll", () => {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        scrollState.progress = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
        ScrollTrigger.update();
      });
    } else {
      const onScroll = () => {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        scrollState.progress = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      };
      window.addEventListener("scroll", onScroll, { passive: true });
    }

    // Pointer-reactive perspective
    const onPointer = (e: PointerEvent) => {
      scrollState.pointerX = (e.clientX / window.innerWidth) * 2 - 1;
      scrollState.pointerY = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener("pointermove", onPointer, { passive: true });

    // Chapter reveals
    const ctx = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>("[data-reveal]").forEach((el) => {
        gsap.fromTo(
          el,
          { y: 40, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.9,
            ease: "power3.out",
            scrollTrigger: { trigger: el, start: "top 85%", once: true },
          },
        );
      });
      gsap.utils.toArray<HTMLElement>("[data-mask-line]").forEach((el) => {
        gsap.fromTo(
          el,
          { yPercent: 115 },
          {
            yPercent: 0,
            duration: 1,
            ease: "power4.out",
            scrollTrigger: { trigger: el, start: "top 88%", once: true },
          },
        );
      });
    });

    return () => {
      ctx.revert();
      if (lenis) lenis.destroy();
      cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", onPointer);
      ScrollTrigger.getAll().forEach((t) => t.kill());
    };
  }, []);

  const skipIntro = () => {
    setShowIntro(false);
    try {
      sessionStorage.setItem("briefready-intro-seen", "1");
    } catch {
      /* ignore */
    }
  };

  return (
    <div className="grain relative min-h-screen overflow-x-hidden bg-[#F3EFE8] text-[#171419]">
      {showIntro && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-[#302038] text-[#FAF8F4]"
          onClick={skipIntro}
          role="status"
          aria-label="Loading BriefReady"
        >
          <div className="font-display text-[clamp(2.5rem,10vw,7rem)] leading-none tracking-tight">
            <span className="inline-block animate-[fadeUp_.9s_ease-out_both]">B</span>
            <span className="inline-block animate-[fadeUp_.9s_ease-out_both]">r</span>
            <span className="inline-block animate-[fadeUp_.9s_ease-out_both]">i</span>
            <span className="inline-block animate-[fadeUp_.9s_ease-out_both]">e</span>
            <span className="inline-block animate-[fadeUp_.9s_ease-out_both]">f</span>
            <span className="inline-block animate-[fadeUp_.9s_ease-out_both] italic text-[#ECAAC8]">
              R
            </span>
            <span className="inline-block animate-[fadeUp_.9s_ease-out_both]">e</span>
            <span className="inline-block animate-[fadeUp_.9s_ease-out_both]">a</span>
            <span className="inline-block animate-[fadeUp_.9s_ease-out_both]">d</span>
            <span className="inline-block animate-[fadeUp_.9s_ease-out_both]">y</span>
          </div>
          <span className="label-mono absolute bottom-8 left-1/2 -translate-x-1/2 text-[#DCD0EC]">
            click to skip
          </span>
          <style jsx>{`
            @keyframes fadeUp {
              from {
                opacity: 0;
                transform: translateY(0.35em);
              }
              to {
                opacity: 1;
                transform: translateY(0);
              }
            }
          `}</style>
        </div>
      )}

      {/* Fixed shader backdrop — pixel-gradient artwork */}
      <PixelGradientBackground />

      {/* Navigation */}
      <header className="relative z-20 mx-auto flex max-w-[1500px] items-start justify-between px-6 pt-6 md:px-10">
        <Link href="/" className="font-display text-[1.6rem] leading-none tracking-tight">
          Brief<span className="italic text-[#67428C]">Ready</span>
        </Link>
        <nav className="flex items-center gap-5 text-sm">
          <a href="#intelligence" className="hidden hover:underline md:inline">
            How it works
          </a>
          <Link href="/auth/sign-in" className="hover:underline">
            Sign in
          </Link>
          <Link
            href="/new"
            className="group inline-flex items-center gap-2 rounded-full border border-[#171419] bg-[#171419] px-4 py-2 text-[#FAF8F4] transition-transform hover:-translate-y-0.5 active:translate-y-0"
          >
            Start a project
            <span className="transition-transform group-hover:translate-x-0.5">→</span>
          </Link>
        </nav>
      </header>

      {/* ── SCENE 01 — THE INTRODUCTION ───────────────────────── */}
      <section className="relative z-10 flex min-h-[100svh] flex-col justify-between px-6 pb-10 pt-10 md:px-10">
        <div className="mx-auto w-full max-w-[1500px]">
          <p className="label-mono mb-6 text-[#67428C]">
            01 / 05 — Editorial requirement intelligence
          </p>
          <h1 className="display-clamp font-display">
            Brief
            <span className="italic text-[#67428C]">Ready</span>
          </h1>
          <div className="mt-8 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <p className="max-w-md text-lg text-[#3E3646] md:text-xl">
              Every great project begins with clarity.
            </p>
            <p className="label-mono max-w-[15rem] text-[#74697E]">
              Request → requirements → contradictions → decision → brief
            </p>
          </div>
        </div>

        <div className="mx-auto flex w-full max-w-[1500px] items-end justify-between gap-4">
          <span className="label-mono text-[#74697E]">Scroll to begin ↓</span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              aria-pressed={paused}
              onClick={() => {
                const next = !scrollState.paused;
                scrollState.paused = next;
                setPaused(next);
              }}
              className="label-mono text-[#74697E] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              {paused ? "Resume motion" : "Pause motion"}
            </button>
            <span className="label-mono hidden text-[#74697E] sm:inline">
              The Architecture of a Brief
            </span>
          </div>
        </div>
      </section>

      {/* ── SCENE 02 — THE CHAOS ──────────────────────────────── */}
      <section className="relative z-10 min-h-[130vh] px-6 py-24 md:px-10">
        <div className="mx-auto max-w-[1500px]">
          <div className="mb-12">
            <p className="label-mono mb-4 text-[#67428C]">02 / 05 — The chaos</p>
            <h2 className="display-clamp-sm font-display max-w-3xl">
              <span className="line-mask">
                <span data-mask-line>The request arrives</span>
              </span>
              <span className="line-mask">
                <span data-mask-line>
                  like a conversation<span className="italic">.</span>
                </span>
              </span>
            </h2>
            <p className="mt-6 max-w-xl text-[#3E3646]">
              A client writes once. Then amends. Then contradicts. BriefReady keeps every
              message attached to its source, so nothing gets quietly invented.
            </p>
          </div>

          <div className="relative h-[70vh] min-h-[520px]">
            {CHAOS_FRAGMENTS.map((f) => (
              <figure
                key={f.text}
                data-reveal
                style={{ left: f.x, top: f.y, transform: `rotate(${f.r})` }}
                className="absolute max-w-[min(20rem,80vw)] border border-[#171419]/25 bg-[#FAF8F4]/90 p-4 shadow-[0_18px_40px_-24px_rgba(23,20,25,0.55)] backdrop-blur-[2px]"
              >
                <span className="label-mono mb-2 block text-[#74697E]">
                  client message · illustrative
                </span>
                <blockquote className="font-display text-xl leading-snug">
                  “{f.text}”
                </blockquote>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* ── SCENE 03 — THE INTELLIGENCE ───────────────────────── */}
      <section id="intelligence" className="relative z-10 px-6 py-24 md:px-10">
        <div className="mx-auto max-w-[1500px]">
          <p className="label-mono mb-4 text-[#67428C]">03 / 05 — The intelligence</p>
          <h2 className="display-clamp-sm font-display max-w-4xl">
            <span className="line-mask">
              <span data-mask-line>Understanding what was said.</span>
            </span>
            <span className="line-mask">
              <span data-mask-line>
                Discovering what was <span className="italic">missed</span>.
              </span>
            </span>
          </h2>

          <div className="mt-14 grid gap-3 md:grid-cols-2">
            {INTEL_ROWS.map((row, i) => (
              <div
                key={row.label}
                data-reveal
                className="flex items-start gap-4 border border-[#171419]/15 bg-[#FAF8F4]/80 p-5"
              >
                <span className="halftone mt-0.5 h-4 w-4 shrink-0 rounded-full" aria-hidden="true" />
                <div>
                  <div className="flex items-baseline gap-3">
                    <span className="label-mono text-[#74697E]">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <h3 className="font-display text-2xl">{row.label}</h3>
                  </div>
                  <p className="mt-1 text-sm text-[#3E3646]">{row.note}</p>
                </div>
              </div>
            ))}
          </div>
          <p className="label-mono mt-6 text-[#74697E]">
            Illustrative sample — the application performs the real analysis.
          </p>
        </div>
      </section>

      {/* ── SCENE 04 — THE TRANSFORMATION ─────────────────────── */}
      <section className="relative z-10 px-6 py-24 md:px-10">
        <div className="mx-auto max-w-[1500px]">
          <p className="label-mono mb-4 text-[#67428C]">04 / 05 — The transformation</p>
          <h2 className="display-clamp-sm font-display max-w-3xl">
            <span className="line-mask">
              <span data-mask-line>From conversation</span>
            </span>
            <span className="line-mask">
              <span data-mask-line>
                to <span className="italic">commitment</span>.
              </span>
            </span>
          </h2>

          <div className="mt-14 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {BRIEF_SECTIONS.map((s, i) => (
              <div
                key={s}
                data-reveal
                className="relative border border-[#171419]/15 bg-[#FAF8F4] p-6 shadow-[0_20px_40px_-30px_rgba(23,20,25,0.6)]"
              >
                <span className="label-mono absolute right-4 top-4 text-[#74697E]">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <div className="halftone-pink mb-6 h-20 w-full opacity-60" aria-hidden="true" />
                <h3 className="font-display text-2xl">{s}</h3>
                <div className="mt-3 h-px w-10 bg-[#171419]/30" />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── SCENE 05 — THE INVITATION ─────────────────────────── */}
      <section className="relative z-10 flex min-h-[90svh] flex-col justify-center px-6 py-24 md:px-10">
        <div className="mx-auto w-full max-w-[1500px]">
          <p className="label-mono mb-4 text-[#67428C]">05 / 05 — The invitation</p>
          <h2 className="display-clamp font-display">
            Make it{" "}
            <span className="italic text-[#67428C]">BriefReady</span>.
          </h2>

          <div className="mt-10 flex flex-wrap items-center gap-4">
            <Link
              href="/new"
              className="group inline-flex items-center gap-3 border border-[#171419] bg-[#171419] px-6 py-3 text-[#FAF8F4] transition-transform hover:-translate-y-0.5 active:translate-y-0"
            >
              Start a project
              <span className="transition-transform group-hover:translate-x-1">→</span>
            </Link>
            <Link
              href="/new"
              className="inline-flex items-center gap-2 border border-[#171419]/40 px-6 py-3 hover:bg-[#171419] hover:text-[#FAF8F4]"
            >
              Try an example
            </Link>
            <Link href="/auth/sign-in" className="px-2 py-3 underline-offset-4 hover:underline">
              Sign in
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="relative z-10 border-t border-[#171419]/20 px-6 py-10 md:px-10">
        <div className="mx-auto flex max-w-[1500px] flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="font-display text-2xl">
              Brief<span className="italic text-[#67428C]">Ready</span>
            </p>
            <p className="label-mono mt-2 text-[#74697E]">
              BlackBulls — Tilak Raj Chaddha Institute of Management and Technology
            </p>
          </div>
          <p className="label-mono text-[#74697E]">
            Every great project begins with clarity.
          </p>
        </div>
      </footer>
    </div>
  );
}
