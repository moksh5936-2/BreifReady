"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  asChild?: boolean;
  variant?: "default" | "outline" | "ghost" | "destructive";
  size?: "sm" | "default" | "lg";
}

function Button({
  asChild,
  className,
  variant = "default",
  size = "default",
  children,
  ...props
}: ButtonProps) {
  const base = cn(
    "inline-flex items-center justify-center rounded-md border font-sans transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:pointer-events-none disabled:opacity-50",
    variant === "default"
      ? "bg-primary text-surface hover:bg-dark shadow-sm"
      : variant === "outline"
      ? "border input-border bg-surface hover:bg-lavender hover:text-dark"
      : variant === "ghost"
      ? "hover:bg-lavender hover:text-dark"
      : "border border-transparent bg-destructive text-surface hover:bg-destructive/90",
    size === "sm"
      ? "h-9 px-3 text-xs"
      : size === "lg"
      ? "h-11 px-8"
      : "h-10 px-4 py-2",
    className
  );

  if (asChild) {
    const child = React.Children.only(children) as React.ReactElement;
    const childProps = (child.props as { className?: string }) || {};
    return React.cloneElement(child, {
      className: cn(childProps.className, base),
    } as Record<string, unknown>);
  }

  return <button className={base} type="button" {...props}>
    {children}
  </button>;
}

export default Button;
export { Button };
