import { useEffect, useRef } from "react";

const DWELL_DURATION_MS = 1000;

/**
 * Menggerakkan overlay kursor dan progres dwell-click langsung via DOM refs
 * pada 60fps tanpa memicu re-render React.
 */
export function useGestureDwell({ cursorRef, enabled, overlayRef, progressCircleRef, circumference }) {
  const targetRef = useRef(null);
  const startTimeRef = useRef(0);
  const clickedTargetRef = useRef(null);

  useEffect(() => {
    const resetVisuals = () => {
      if (overlayRef.current) {
        overlayRef.current.style.opacity = "0";
      }
      if (progressCircleRef.current) {
        progressCircleRef.current.style.strokeDashoffset = String(circumference);
      }
      targetRef.current = null;
      clickedTargetRef.current = null;
    };

    if (!enabled) {
      resetVisuals();
      return undefined;
    }

    let rafId;
    const tick = (now) => {
      const current = cursorRef?.current;
      const overlay = overlayRef.current;
      const circle = progressCircleRef.current;

      if (!current?.visible) {
        if (overlay && overlay.style.opacity !== "0") {
          resetVisuals();
        }
        rafId = requestAnimationFrame(tick);
        return;
      }

      if (overlay) {
        overlay.style.opacity = "1";
        overlay.style.transform = `translate3d(${current.x}px, ${current.y}px, 0) translate(-50%, -50%)`;
      }

      const el = document.elementFromPoint(current.x, current.y);
      const clickable = el?.closest("button, a, [role='button'], input, select");

      if (!clickable) {
        if (targetRef.current !== null) {
          targetRef.current = null;
          clickedTargetRef.current = null;
          if (circle) circle.style.strokeDashoffset = String(circumference);
        }
      } else {
        if (clickable !== targetRef.current) {
          targetRef.current = clickable;
          clickedTargetRef.current = null;
          startTimeRef.current = now;
        }

        const elapsed = now - startTimeRef.current;
        const pct = Math.min(1, elapsed / DWELL_DURATION_MS);
        if (circle) {
          circle.style.strokeDashoffset = String(circumference * (1 - pct));
        }

        if (pct >= 1 && clickedTargetRef.current !== targetRef.current) {
          clickedTargetRef.current = targetRef.current;
          targetRef.current.click();
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [circumference, cursorRef, enabled, overlayRef, progressCircleRef]);
}
