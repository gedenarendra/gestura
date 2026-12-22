import React, { useRef } from "react";
import { useGestureDwell } from "./useGestureDwell";

const RADIUS = 20;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/**
 * Overlay kursor gestur ToF/MediaPipe dengan mekanisme dwell-click 1 detik.
 */
export function GestureDwellOverlay({ cursorRef, enabled }) {
  const overlayRef = useRef(null);
  const progressCircleRef = useRef(null);

  useGestureDwell({
    cursorRef,
    enabled,
    overlayRef,
    progressCircleRef,
    circumference: CIRCUMFERENCE,
  });

  if (!enabled) return null;

  return (
    <div
      ref={overlayRef}
      className="pointer-events-none fixed left-0 top-0 z-50 will-change-transform"
      style={{ opacity: 0, transform: "translate3d(0px, 0px, 0) translate(-50%, -50%)" }}
      aria-hidden="true"
    >
      <svg width="52" height="52" viewBox="0 0 52 52">
        <circle
          cx="26"
          cy="26"
          r={RADIUS}
          fill="rgba(212, 175, 55, 0.18)"
          stroke="rgba(255,255,255,0.45)"
          strokeWidth="3"
        />
        <circle
          ref={progressCircleRef}
          cx="26"
          cy="26"
          r={RADIUS}
          fill="none"
          stroke="#D4AF37"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={CIRCUMFERENCE}
          transform="rotate(-90 26 26)"
        />
        <circle cx="26" cy="26" r="4.5" fill="#D4AF37" />
      </svg>
    </div>
  );
}
