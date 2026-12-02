import { useEffect, useRef, useState, type ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

/**
 * A link styled as the sign in button: the arrow's line stretches on hover, and on click the arrow
 * dissolves into ripples before the page changes. Uses the same signin-arrow and signin-ring styles.
 */
export function ArrowLink({ to, children, className }: { to: string; children: ReactNode; className?: string }) {
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const [fired, setFired] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <a
      href={to}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        if (fired) return;
        setFired(true);
        timer.current = setTimeout(() => void navigate({ to }), reduce ? 0 : 420);
      }}
      className={cn("signin-cta arrow-link relative inline-flex items-center gap-2 overflow-hidden rounded-lg px-4 py-2 text-sm font-semibold", className)}
    >
      <span className="relative z-[1]">{children}</span>
      <span aria-hidden className="relative inline-flex items-center">
        <span className={cn("signin-arrow", fired && "signin-arrow-gone")}>
          <span className="signin-arrow-shaft" />
          <svg viewBox="0 0 10 16" className="signin-arrow-head"><path d="M2 2l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </span>
        {fired && !reduce && [0, 1, 2].map((n) => <span key={n} className="signin-ring" style={{ animationDelay: `${n * 0.12}s` }} />)}
      </span>
    </a>
  );
}
