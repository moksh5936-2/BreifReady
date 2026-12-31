"use client";

import * as React from "react";
import { useState } from "react";
import { ArrowRight, Sparkles, CheckCircle, Link2 } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

const EXAMPLE_REQUEST =
  "Build a simple booking page for my salon. Show our services and prices. I'll send the photos. We need it live ASAP. Maybe take deposits later.";

export default function LandingPage() {
  const [previewOpen, setPreviewOpen] = useState(false);

  return (
    <div className="min-h-screen bg-background text-body">
      <nav className="sticky top-0 z-40 border-b border-input bg-background/80 backdrop-blur-backdrop px-6 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <div className="h-7 w-7 rounded bg-primary" />
            <span className="font-semibold tracking-tight text-dark">BriefReady</span>
          </Link>
          <div className="hidden md:flex items-center gap-6 text-sm font-medium text-body">
            <Link href="/dashboard" className="hover:text-primary transition-colors">
              Dashboard
            </Link>
            <Link href="#how-it-works" className="hover:text-primary transition-colors">
              How it works
            </Link>
          </div>
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" asChild>
              <Link href="/auth/sign-in">Sign in</Link>
            </Button>
            <Button asChild>
              <Link href="/new">Start a project</Link>
            </Button>
          </div>
        </div>
      </nav>

      <section className="relative px-6 py-20 md:py-32 overflow-hidden">
        <div className="max-w-7xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-input bg-surface px-3 py-1 text-xs font-medium text-body mb-6">
            <span className="h-2 w-2 rounded-full bg-mint" />
            <span>Guest mode available — no account required</span>
          </div>
          <h1 className="text-5xl md:text-7xl font-bold tracking-tight text-dark leading-tight mb-6">
            Turn messy client requests into clear project briefs.
          </h1>
          <p className="text-lg md:text-xl text-body max-w-2xl mx-auto mb-10 leading-relaxed">
            Paste an incomplete client request. Identify missing decisions, uncover contradictions,
            and understand what could change your project&rsquo;s scope — before you start building.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <Button size="lg" asChild>
              <Link href="/new">Start a project</Link>
            </Button>
            <Button variant="outline" size="lg" onClick={() => setPreviewOpen(true)}>
              Try an example
            </Button>
          </div>
        </div>

        <div className="mt-16 relative">
          <div className="max-w-4xl mx-auto rounded-xl border border-input bg-surface shadow-sm overflow-hidden">
            {previewOpen ? (
              <InteractivePreview onClose={() => setPreviewOpen(false)} />
            ) : (
              <StaticPreview />
            )}
          </div>
        </div>
      </section>

      <section id="how-it-works" className="px-6 py-20 border-y border-input">
        <div className="max-w-7xl mx-auto">
          <h2 className="text-3xl font-bold text-dark mb-12">How it works</h2>
          <div className="grid md:grid-cols-3 gap-8">
            {[
              {
                icon: <Link2 className="h-6 w-6" />,
                title: "Paste the request",
                body: "Drop an incomplete client brief into the input. Nothing is sent to AI unless you opt in.",
              },
              {
                icon: <CheckCircle className="h-6 w-6" />,
                title: "Analyze deterministically",
                body: "Rule-based logic flags confirmed, unclear and missing requirements, plus contradictions and dependencies.",
              },
              {
                icon: <ArrowRight className="h-6 w-6" />,
                title: "Generate the brief",
                body: "Review and edit the editable project brief and deliverables checklist before you commit.",
              },
            ].map((section, i) => (
              <Card key={i} className="p-8 hover:border-primary/50 transition-colors">
                <div className="rounded-lg bg-lavender p-3 mb-6 w-fit">
                  {section.icon}
                </div>
                <h3 className="text-xl font-semibold text-dark mb-3">{section.title}</h3>
                <p className="text-body">{section.body}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section className="px-6 py-20 bg-dark text-surface">
        <div className="max-w-7xl mx-auto text-center">
          <h2 className="text-3xl font-bold mb-4">Privacy first</h2>
          <p className="text-lavender/70 max-w-xl mx-auto mb-10">
            Client requirements stay in your session. AI extraction only runs when you explicitly
            enable it and a Gemini key is configured. No data is stored without your account.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 text-sm text-lavender/60">
            <span>No training on your data</span>
            <span aria-hidden="true">·</span>
            <span>Guest sessions never persist</span>
            <span aria-hidden="true">·</span>
            <span>Supabase only when configured</span>
          </div>
        </div>
      </section>

      <footer className="px-6 py-12 border-t border-input bg-surface">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4 text-sm text-muted-foreground">
          <span className="font-medium text-dark">BriefReady — BlackBulls</span>
          <p>Commercial preview. Requires Supabase + Gemini configuration for auth and AI features.</p>
        </div>
      </footer>
    </div>
  );
}

function StaticPreview() {
  return (
    <div className="aspect-video bg-lavender/40 flex flex-col items-center justify-center gap-4 p-8 border-b border-input">
      <div className="text-xs font-medium text-primary tracking-wide uppercase">Interactive preview</div>
      <p className="text-body">Click &quot;Try an example&quot; to open the workspace preview.</p>
    </div>
  );
}

function InteractivePreview({ onClose }: { onClose: () => void }) {
  return (
    <div className="relative bg-surface p-6">
      <button
        onClick={onClose}
        className="absolute top-4 right-4 rounded-md p-2 text-body hover:bg-lavender"
        aria-label="Close preview"
      >
        <ArrowRight className="h-5 w-5 rotate-180" />
      </button>
      <div className="max-w-md mx-auto space-y-4">
        <div className="rounded-lg border border-input p-4">
          <div className="text-xs font-semibold text-body mb-2">Client request</div>
          <p className="text-sm text-body">{EXAMPLE_REQUEST}</p>
        </div>
        <div className="grid grid-cols-3 gap-3 text-center p-3 border rounded-lg bg-background/50">
          <div>
            <div className="text-lg font-bold text-dark">3</div>
            <div className="text-xs text-muted-foreground">Confirmed</div>
          </div>
          <div>
            <div className="text-lg font-bold text-dark">2</div>
            <div className="text-xs text-muted-foreground">Unclear</div>
          </div>
          <div>
            <div className="text-lg font-bold text-dark">1</div>
            <div className="text-xs text-muted-foreground">Missing</div>
          </div>
        </div>
      </div>
    </div>
  );
}
