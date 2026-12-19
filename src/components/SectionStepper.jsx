import React from "react";
import { MAX_SECTIONS, SECTIONS } from "./sections/sectionConfig";
import { SPONSOR_GROUPS } from "./sections/sponsorsData";

// Sponsor tier pages are all "Sponsors"; name the tier so Next/Back say where they go.
const labelOf = (i) => {
  const s = SECTIONS[i];
  if (!s.tier) return s.label;
  return SPONSOR_GROUPS.find((g) => g.key === s.tier)?.label ?? s.label;
};

// Back / Next buttons: step through the sections in scroll order.
const SectionStepper = ({ currentSection, onNavigate }) => {
  const prev = currentSection - 1;
  const next = currentSection + 1;
  const hasPrev = prev >= 0;
  const hasNext = next < MAX_SECTIONS;

  return (
    <nav className={`stepper${currentSection === 0 ? " is-home" : ""}${SECTIONS[currentSection].key === "register" ? " is-form" : ""}`} aria-label="Previous and next section">
      <button
        type="button"
        className="stepper-btn"
        disabled={!hasPrev}
        onClick={() => onNavigate(prev)}
        aria-label={hasPrev ? `Back to ${labelOf(prev)}` : "Back"}>
        <span aria-hidden="true">←</span>
        <span className="stepper-text">Back</span>
      </button>
      <button
        type="button"
        className="stepper-btn is-next"
        disabled={!hasNext}
        onClick={() => onNavigate(next)}
        aria-label={hasNext ? `Next: ${labelOf(next)}` : "Next"}>
        <span className="stepper-text">
          Next{hasNext && <small>{labelOf(next)}</small>}
        </span>
        <span aria-hidden="true">→</span>
      </button>

      <style>{`
        .stepper {
          position: fixed; right: clamp(16px, 2.5vw, 32px); bottom: clamp(16px, 3vh, 32px); z-index: 900;
          display: flex; gap: 8px;
        }
        .stepper-btn {
          display: inline-flex; align-items: center; gap: 10px; min-height: 48px; padding: 0 20px; cursor: pointer;
          font: 700 13px/1 var(--font-body); letter-spacing: 0.04em; color: #fff;
          background: var(--navy); border: 2px solid #fff; border-radius: 999px;
          box-shadow: 0 0 0 3px rgba(255, 255, 255, 0.12), 0 0 16px rgba(61, 139, 255, 0.4);
          transition: background 0.2s, box-shadow 0.2s, opacity 0.2s;
        }
        .stepper-btn > span[aria-hidden] { font-size: 16px; letter-spacing: 0; }
        .stepper-btn:hover:not(:disabled) { background: var(--brand-light); box-shadow: 0 0 0 4px rgba(255, 255, 255, 0.18), 0 0 24px rgba(61, 139, 255, 0.7); }
        .stepper-btn:disabled { opacity: 0.35; cursor: default; }
        .stepper-btn.is-next { background: var(--brand-light); }
        .stepper-text { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; }
        .stepper-text small { font-size: 10px; font-weight: 500; letter-spacing: 0.08em; color: var(--muted); }
        @media (max-width: 640px) {
          /* On the phone home view, "Explore more" already leads on. */
          .stepper.is-home { display: none; }
          /* On a phone the registration form needs the whole screen and has its own Back /
             Continue; the menu at the top still leads everywhere. */
          .stepper.is-form { display: none; }
          .stepper-btn { min-height: 44px; padding: 0 12px; }
          .stepper-btn:not(.is-next) .stepper-text { display: none; }
          .stepper-text small { display: none; }
        }
        @media (prefers-reduced-motion: reduce) { .stepper-btn { transition: none; } }
      `}</style>
    </nav>
  );
};

export default SectionStepper;
