import { useEffect, useRef, useState } from 'react';

interface AnimatedNumberProps {
  value: number;
  format?: (val: number) => string;
  durationMs?: number;
  className?: string;
}

function prefersReducedMotionNow(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Counts smoothly between numeric readouts using easeOutCubic when motion is allowed,
 * and snaps directly to the target value when `prefers-reduced-motion: reduce` is active.
 */
export function AnimatedNumber({
  value,
  format,
  durationMs = 420,
  className,
}: AnimatedNumberProps) {
  const [displayValue, setDisplayValue] = useState(value);
  const currentRef = useRef(value);
  const reducedMotion = prefersReducedMotionNow();

  useEffect(() => {
    const from = currentRef.current;
    const to = value;

    if (from === to || prefersReducedMotionNow()) {
      currentRef.current = to;
      setDisplayValue(to);
      return;
    }

    let rafId = 0;
    const start = performance.now();

    const tick = (now: number) => {
      const elapsed = Math.max(0, now - start);
      const progress = durationMs <= 0 ? 1 : Math.min(1, elapsed / durationMs);
      const eased = 1 - (1 - progress) ** 3;
      const next = progress >= 1 ? to : from + (to - from) * eased;
      currentRef.current = next;
      setDisplayValue(next);
      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [value, durationMs]);

  const renderedValue = reducedMotion ? value : displayValue;
  const formatted = format ? format(renderedValue) : String(Math.round(renderedValue));

  return (
    <span
      data-testid="animated-number"
      className={className ? `tabular-nums ${className}` : 'tabular-nums'}
    >
      {formatted}
    </span>
  );
}
