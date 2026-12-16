import type { HTMLAttributes, ReactNode } from "react";

export interface CardProps extends HTMLAttributes<HTMLElement> {
  as?: "article" | "section" | "div";
  children: ReactNode;
  interactive?: boolean;
  variant?: "default" | "featured" | "compact";
}

export function Card({
  as: Element = "div",
  interactive = false,
  variant = "default",
  className,
  children,
  ...props
}: CardProps) {
  const classes = [
    "ui-card",
    interactive ? "ui-card--interactive" : "",
    variant !== "default" ? `ui-card--${variant}` : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <Element className={classes} {...props}>
      {children}
    </Element>
  );
}
