import * as React from "react";

export default function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-background text-body">
      <aside className="relative hidden lg:flex flex-col justify-between overflow-hidden bg-[#302038] text-[#FAF8F4] p-10">
        <div className="halftone-pink pointer-events-none absolute inset-0 opacity-30" aria-hidden="true" />
        <div className="halftone pointer-events-none absolute -right-16 top-1/3 h-64 w-64 rounded-full opacity-20" aria-hidden="true" />
        <div className="relative font-display text-2xl">
          Brief<span className="italic text-[#ECAAC8]">Ready</span>
        </div>
        <div className="relative max-w-sm">
          <p className="label-mono mb-4 text-[#DCD0EC]">Every great project begins with clarity.</p>
          <p className="font-display text-5xl leading-[0.95]">
            From messy request
            <br />
            to <span className="italic text-[#ECAAC8]">clear brief</span>.
          </p>
        </div>
        <p className="label-mono relative text-[#DCD0EC]/80">BlackBulls — BriefReady</p>
      </aside>

      <main className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-md">{children}</div>
      </main>
    </div>
  );
}
