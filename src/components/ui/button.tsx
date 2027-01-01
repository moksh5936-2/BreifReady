"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  asChild?: boolean;
  variant?:
    | "default"
    | "secondary"
    | "outline"
    | "ghost"
    | "icon"
    | "destructive"
    | "loading"
    | "success";
  size?: "sm" | "default" | "lg";
}

function Button({
  asChild,
  className,
  variant = "default",
  size = "default",
  children,
  disabled,
  loading,
  ...props
}: ButtonProps) {
  const sizeStyles = {
    sm: "h-9 px-3 text-xs",
    default: "h-10 px-4 py-2",
    lg: "h-11 px-8",
  };

  const variantStyles = {
    default:
      "border-[#171419] bg-[#171419] text-[#FAF8F4] hover:bg-primary hover:border-primary shadow-sm",
    secondary:
      "border-border-input bg-surface text-body hover:bg-lavender hover:text-dark",
    outline:
      "border-[#171419]/30 bg-surface hover:bg-[#171419] hover:text-[#FAF8F4]",
    ghost:
      "border-transparent hover:bg-lavender hover:text-dark",
    destructive:
      "border border-transparent bg-destructive text-surface hover:bg-destructive/90",
    icon:
      "flex items-center justify-center rounded-md p-2 hover:bg-lavender hover:text-dark",
    loading:
      "inline-flex items-center justify-center rounded-md border-transparent bg-transparent",
    success:
      "border-border-input bg-success/20 text-success hover:bg-success/30",
  };

  const base = cn(
    "inline-flex items-center justify-center rounded-md border font-sans transition-all duration-200 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50",
    sizeStyles[size],
    variantStyles[variant],
    className
  );

  if (asChild) {
    const child = React.Children.only(children) as React.ReactElement;
    const childProps = (child.props as { className?: string }) || {};
    return React.cloneElement(child, {
      className: cn(childProps.className, base),
    } as Record<string, unknown>);
  }

  return (
    <button
      className={base}
      type="button"
      disabled={disabled || loading}
      {...props}
    >
      {loading
        ? (
          <span className="align-middle animate-spin h-4 w-4 mr-2" />
        )
        : children}
    </button>
  );
}

export default Button;
export { Button };