import type { ReactNode } from "react";

interface StatePanelProps {
  title: string;
  description?: string;
  icon?: ReactNode;
  action?: ReactNode;
  tone?: "neutral" | "error" | "success";
}

export function StatePanel({
  title,
  description,
  icon,
  action,
  tone = "neutral",
}: StatePanelProps) {
  return (
    <section
      className={`ui-state-panel ui-state-panel--${tone}`}
      aria-live={tone === "error" ? "assertive" : "polite"}
    >
      {icon ? (
        <div className="ui-state-panel__icon" aria-hidden="true">
          {icon}
        </div>
      ) : null}
      <h2 className="ui-state-panel__title">{title}</h2>
      {description ? (
        <p className="ui-state-panel__description">{description}</p>
      ) : null}
      {action ? <div className="ui-state-panel__action">{action}</div> : null}
    </section>
  );
}

interface SkeletonProps {
  className?: string;
  label?: string;
}

export function Skeleton({ className, label = "Loading" }: SkeletonProps) {
  return (
    <span
      className={["ui-skeleton", className].filter(Boolean).join(" ")}
      role="status"
      aria-label={label}
    />
  );
}
