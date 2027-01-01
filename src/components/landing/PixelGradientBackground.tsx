"use client";

import { Component, useEffect, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";

const ShaderCanvas = dynamic(() => import("./ShaderCanvas"), {
  ssr: false,
  loading: () => null,
});

class ShaderBoundary extends Component<
  { children: ReactNode; fallback: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function StaticFallback() {
  return (
    <div className="absolute inset-0" aria-hidden="true">
      <div className="absolute inset-0 bg-[#F4F0E8]" />
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(125% 105% at 100% 100%, #42274E 0%, #7952A3 20%, #B586D4 38%, #D98EAF 56%, #F2C6D4 74%, #F4F0E8 92%)",
        }}
      />
      <div className="halftone absolute inset-0 opacity-25" />
    </div>
  );
}

export default function PixelGradientBackground() {
  const [mode, setMode] = useState<"webgl" | "fallback">("webgl");

  useEffect(() => {
    const t = window.setTimeout(() => {
      try {
        const c = document.createElement("canvas");
        const gl =
          c.getContext("webgl2") ||
          c.getContext("webgl") ||
          c.getContext("experimental-webgl");
        setMode(gl ? "webgl" : "fallback");
      } catch {
        setMode("fallback");
      }
    }, 0);
    return () => window.clearTimeout(t);
  }, []);

  return (
    <div className="pointer-events-none fixed inset-0 z-0" aria-hidden="true">
      {mode === "webgl" ? (
        <ShaderBoundary fallback={<StaticFallback />}>
          <ShaderCanvas />
        </ShaderBoundary>
      ) : (
        <StaticFallback />
      )}
    </div>
  );
}
