"use client";

// The site's buttons are strips of label-maker tape: embossed capitals on blue (the thing to do), green (money
// coming to you), red (a breach or an appeal) or black. "plain" is a pencilled box for everything quiet.

import * as React from "react";
import Link from "next/link";

import { cx } from "@/lib/cx";

type Variant = "blue" | "green" | "red" | "black" | "plain";
type Common = { variant?: Variant; size?: "sm" | "md"; block?: boolean; icon?: React.ReactNode; className?: string; children: React.ReactNode };

const classes = (variant: Variant, size: "sm" | "md", block?: boolean, className?: string) =>
  variant === "plain"
    ? cx("pencil-btn", block && "w-full justify-center", className)
    : cx("tape", variant !== "blue" && `tape-${variant}`, size === "sm" && "tape-sm", block && "w-full", className);

export function Button({ variant = "blue", size = "md", block, icon, className, children, type = "button", ...rest }: Common & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "children" | "className">) {
  return (
    <button type={type} className={classes(variant, size, block, className)} {...rest}>
      {icon}
      <span>{children}</span>
    </button>
  );
}

export function ButtonLink({ variant = "blue", size = "md", block, icon, className, children, href }: Common & { href: string }) {
  return (
    <Link href={href} className={classes(variant, size, block, className)}>
      {icon}
      <span>{children}</span>
    </Link>
  );
}
