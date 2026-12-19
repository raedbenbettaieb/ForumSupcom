import React, { useEffect, useState } from "react";
import brand from "/LOGO_SUPCOM_light.png";
import { NAV_ITEMS, SECTION, navIndexOf } from "./sections/sectionConfig";

const Navbar = ({ currentSection, onNavigate }) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const active = navIndexOf(currentSection);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const onKey = (e) => e.key === "Escape" && setMenuOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  const go = (id) => {
    onNavigate(id);
    setMenuOpen(false);
  };

  return (
    <>
      <header className="topbar">
        <nav className="topbar-links" aria-label="Sections">
          {NAV_ITEMS.map((item, i) => item.id === SECTION.register ? null : (
            <button
              key={item.id}
              type="button"
              className={`topbar-link${i === active ? " is-active" : ""}`}
              aria-current={i === active ? "page" : undefined}
              onClick={() => go(item.id)}>
              {item.label}
            </button>
          ))}
        </nav>

        {/* Call to action: stands apart from the plain links. */}
        <button
          type="button"
          className={`topbar-cta${navIndexOf(SECTION.register) === active ? " is-active" : ""}`}
          onClick={() => go(SECTION.register)}>
          <svg className="topbar-cta-compass" viewBox="-12 -12 24 24" aria-hidden="true">
            <circle r="11" fill="none" stroke="currentColor" strokeWidth="2" />
            <path d="M7 -7 L-2.6 -2.6 L-7 7 L2.6 2.6 Z" fill="currentColor" />
            <circle r="1.8" fill="#fff" />
          </svg>
          Register
          <span aria-hidden="true">→</span>
        </button>

        <button type="button" className="topbar-brand" aria-label="SUP'COM, go to Home" onClick={() => go(0)}>
          <img src={brand} alt="SUP'COM" />
        </button>

        <button
          type="button"
          className="topbar-menu"
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          aria-expanded={menuOpen}
          aria-controls="mobile-menu"
          onClick={() => setMenuOpen((open) => !open)}>
          <span />
          <span />
        </button>
      </header>

      <nav
        id="mobile-menu"
        className={`mobile-menu holo${menuOpen ? " is-open" : ""}`}
        aria-label="Sections"
        aria-hidden={!menuOpen}>
        {NAV_ITEMS.map((item, i) => (
          <button
            key={item.id}
            type="button"
            className={`mobile-link${i === active ? " is-active" : ""}`}
            tabIndex={menuOpen ? 0 : -1}
            onClick={() => go(item.id)}>
            {item.label}
          </button>
        ))}
      </nav>

      <style>{`
        .topbar {
          position: fixed; top: 0; left: 0; right: 0; z-index: 1000; height: 72px;
          /* Section links in the centre; logo at the left, Register at the right. */
          display: flex; align-items: center; justify-content: center; gap: clamp(18px, 2.4vw, 40px);
          padding: 0 clamp(16px, 2.5vw, 32px);
          background: linear-gradient(to bottom, rgba(var(--void-rgb),0.92), rgba(var(--void-rgb),0));
        }
        .topbar-menu, .topbar-link { border: 0; background: transparent; padding: 0; cursor: pointer; }
        .topbar-brand, .topbar-menu { position: absolute; top: 50%; transform: translateY(-50%); }
        .topbar-brand { left: clamp(16px, 2.5vw, 32px); border: 0; padding: 0; background: transparent; cursor: pointer; }
        .topbar-brand img { height: 40px; width: auto; display: block; }
        .topbar-menu { right: clamp(16px, 2.5vw, 32px); }
        .topbar-links { display: flex; gap: clamp(14px, 2.2vw, 34px); }
        .topbar-link {
          position: relative; padding: 10px 0;
          font: 500 12px/1 var(--font-mono); letter-spacing: 0.16em; text-transform: uppercase;
          color: var(--muted); transition: color 0.2s;
        }
        .topbar-link:hover { color: var(--ice); }
        .topbar-cta {
          position: absolute; right: clamp(16px, 2.5vw, 32px); top: 50%; translate: 0 -50%; display: inline-flex; align-items: center; gap: 9px; flex: none;
          padding: 11px 20px; border-radius: 999px; border: 2px solid #fff; cursor: pointer;
          background: #fff; color: var(--brand);
          font: 800 14px/1 var(--font-body); letter-spacing: 0.03em;
          box-shadow: 0 0 0 4px rgba(255, 255, 255, 0.18), 0 0 24px rgba(120, 180, 255, 0.85);
          transition: transform 0.2s, box-shadow 0.2s, background 0.2s, color 0.2s;
        }
        /* A ring that keeps pulsing out of the button to draw the eye. */
        .topbar-cta::before {
          content: ""; position: absolute; inset: -2px; border-radius: inherit; border: 2px solid #fff;
          animation: cta-pulse 2.2s ease-out infinite; pointer-events: none;
        }
        @keyframes cta-pulse { 0% { opacity: 0.85; transform: scale(1); } 100% { opacity: 0; transform: scale(1.35, 1.7); } }
        .topbar-cta-compass { width: 18px; height: 18px; animation: cta-spin 6s linear infinite; }
        @keyframes cta-spin { to { transform: rotate(360deg); } }
        .topbar-cta > span { transition: transform 0.2s; }
        .topbar-cta:hover { transform: translateY(-1px) scale(1.04); box-shadow: 0 0 0 6px rgba(255, 255, 255, 0.25), 0 0 34px rgba(120, 180, 255, 1); }
        .topbar-cta:hover > span { transform: translateX(3px); }
        .topbar-cta.is-active { background: var(--brand-light); color: #fff; }
        .topbar-link.is-active { color: var(--ice); }
        .topbar-link::after {
          content: ""; position: absolute; left: 50%; bottom: -4px; width: 0; height: 0;
          border-left: 4px solid transparent; border-right: 4px solid transparent; border-bottom: 6px solid var(--neon);
          transform: translateX(-50%) scale(0); transition: transform 0.25s;
          filter: drop-shadow(0 0 4px var(--neon));
        }
        .topbar-link.is-active::after { transform: translateX(-50%) scale(1); }
        .topbar-menu { display: none; width: 40px; height: 40px; }
        .topbar-menu span { position: absolute; left: 9px; right: 9px; height: 1.5px; background: var(--neon); transition: transform 0.25s, top 0.25s; }
        .topbar-menu span:first-child { top: 15px; }
        .topbar-menu span:last-child { top: 24px; }
        .topbar-menu[aria-expanded="true"] span:first-child { top: 19px; transform: rotate(45deg); }
        .topbar-menu[aria-expanded="true"] span:last-child { top: 19px; transform: rotate(-45deg); }
        .mobile-menu {
          position: fixed; top: 72px; right: 16px; z-index: 1001; width: min(240px, calc(100vw - 32px));
          display: flex; flex-direction: column; padding: 10px;
          max-height: calc(100dvh - 84px); overflow-y: auto;
          background: rgba(var(--void-rgb), 0.97);
          opacity: 0; transform: translateY(-8px); pointer-events: none; transition: opacity 0.2s, transform 0.2s;
        }
        .mobile-menu.is-open { opacity: 1; transform: none; pointer-events: auto; }
        .mobile-link {
          text-align: left; padding: 14px 12px; border: 0; background: transparent; cursor: pointer;
          font: 500 12px/1 var(--font-mono); letter-spacing: 0.16em; text-transform: uppercase; color: var(--muted);
          border-bottom: 1px solid rgba(143,208,255,0.1);
        }
        .mobile-link:last-child { border-bottom: 0; }
        .mobile-link.is-active { color: var(--ice); }
        @media (max-width: 1280px) {
          .topbar-links { display: none; }
          .topbar-brand img { height: 30px; }
          .topbar-menu { display: block; }
          .topbar-cta { right: calc(clamp(16px, 2.5vw, 32px) + 52px); padding: 9px 16px; font-size: 13px; }
        }
        @media (min-width: 1281px) { .mobile-menu { display: none; } }
        @media (prefers-reduced-motion: reduce) {
          .topbar-link, .topbar-link::after, .topbar-menu span, .mobile-menu, .topbar-cta { transition: none; }
          .topbar-cta::before, .topbar-cta-compass { animation: none; }
        }
      `}</style>
    </>
  );
};

export default Navbar;
