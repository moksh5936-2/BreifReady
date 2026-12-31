"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: "default" | "secondary" | "destructive" | "outline";
}

export function Badge({ className, variant = "default", ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
        variant === "default"
          ? "border-transparent bg-primary text-surface hover:bg-primary/80"
          : variant === "secondary"
          ? "border-transparent bg-lavender text-dark"
          : variant === "destructive"
          ? "border-transparent bg-destructive text-surface"
          : "border-input bg-transparent",
        className
      )}
      {...props}
    />
  );
}

export default Badge;
