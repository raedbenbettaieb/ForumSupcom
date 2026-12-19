import React from "react";
import { NAV_ITEMS, navIndexOf, SECTIONS } from "./sections/sectionConfig";

// Compass from the forum logo: its needle points at the section you are in.
const SIZE = 104;
const C = SIZE / 2;
const STEP = 360 / NAV_ITEMS.length;

const polar = (deg, r) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return [C + r * Math.cos(a), C + r * Math.sin(a)];
};

const CompassDial = ({ currentSection, onNavigate }) => {
  const active = navIndexOf(currentSection);
  const item = NAV_ITEMS[active];
  const visible = currentSection !== 0;

  return (
    <nav
      className={`compass-dial${SECTIONS[currentSection]?.key === "register" ? " is-form" : ""}`}
      aria-label="Section compass"
      style={{ opacity: visible ? 1 : 0, pointerEvents: visible ? "auto" : "none" }}>
      <div className="compass-face">
        <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden="true">
          <circle cx={C} cy={C} r={46} fill="rgba(8,42,107,0.75)" stroke="rgba(143,208,255,0.35)" strokeDasharray="20 4" />
          <circle cx={C} cy={C} r={34} fill="none" stroke="rgba(143,208,255,0.18)" />
          <g className="compass-needle" style={{ transform: `rotate(${active * STEP}deg)` }}>
            <path d={`M${C} ${C - 30} L${C + 5} ${C} L${C - 5} ${C} Z`} fill="#2f86ff" />
            <path d={`M${C} ${C + 30} L${C + 5} ${C} L${C - 5} ${C} Z`} fill="#e3f1ff" opacity="0.85" />
          </g>
          <circle cx={C} cy={C} r={5} fill="#082a6b" stroke="#8fd0ff" strokeWidth="1.5" />
        </svg>
        {NAV_ITEMS.map((nav, i) => {
          const [x, y] = polar(i * STEP, 46);
          return (
            <button
              key={nav.id}
              type="button"
              className={`compass-tick${i === active ? " is-active" : ""}`}
              style={{ left: x, top: y }}
              aria-label={`Go to ${nav.label}`}
              aria-current={i === active ? "true" : undefined}
              tabIndex={visible ? 0 : -1}
              onClick={() => onNavigate(nav.id)}
            />
          );
        })}
      </div>

      <div className="compass-label" aria-live="polite">
        <span className="compass-count">
          {String(active + 1).padStart(2, "0")} / {String(NAV_ITEMS.length).padStart(2, "0")}
        </span>
        <span className="compass-name">{item.label}</span>
      </div>

      <style>{`
        .compass-dial {
          position: fixed; left: clamp(16px, 2.5vw, 32px); bottom: clamp(16px, 3vh, 32px);
          z-index: 900; display: flex; align-items: center; gap: 14px;
          transition: opacity 0.6s ease;
        }
        .compass-face { position: relative; width: ${SIZE}px; height: ${SIZE}px; filter: drop-shadow(0 0 10px rgba(47,134,255,0.35)); }
        .compass-needle { transform-origin: ${C}px ${C}px; transition: transform 0.9s cubic-bezier(0.3, 1.4, 0.5, 1); }
        .compass-tick {
          position: absolute; width: 18px; height: 18px; margin: -9px 0 0 -9px; padding: 0;
          border: 0; background: transparent; cursor: pointer;
        }
        .compass-tick::after {
          content: ""; position: absolute; inset: 6px; transform: rotate(45deg);
          background: var(--void); border: 1px solid rgba(200,222,255,0.7);
          transition: background 0.2s, box-shadow 0.2s;
        }
        .compass-tick:hover::after { background: rgba(143,208,255,0.4); }
        .compass-tick.is-active::after { background: #8fd0ff; box-shadow: 0 0 8px #8fd0ff; }
        .compass-label { display: flex; flex-direction: column; gap: 6px; }
        .compass-count { font: 500 10px/1 var(--font-mono); letter-spacing: 0.16em; color: var(--muted); text-transform: uppercase; }
        .compass-name { font: 600 17px/1 var(--font-body); letter-spacing: 0.04em; text-transform: uppercase; color: var(--ice); text-shadow: 0 0 14px rgba(47,134,255,0.6); }
        /* The registration form takes the whole phone screen. */
        @media (max-width: 640px) { .compass-dial.is-form { display: none; } }
        @media (max-width: 767px) {
          .compass-dial { transform: scale(0.7); transform-origin: bottom left; }
          .compass-label { display: none; }
        }
        @media (prefers-reduced-motion: reduce) {
          .compass-needle, .compass-dial { transition: none; }
        }
      `}</style>
    </nav>
  );
};

export default CompassDial;
