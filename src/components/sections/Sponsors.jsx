import React, { useEffect, useState } from "react";
import { AnimatePresence, motion as Motion } from "motion/react";
import SectionHeader from "../ui/SectionHeader";
import { SPONSORS, SPONSOR_GROUPS } from "./sponsorsData";

// Logo chip size per tier rank: higher tiers get bigger chips.
const CHIP_WIDTH = [176, 160, 144, 128, 120, 120];

// The sponsors hang on the banner across the hall, seen from just inside the front door;
// each tier has its own page, highest first. This overlay is the caption around that view:
// the tier's name on top, a row of logo chips below. Choosing one lights it up on the
// banner and opens its card.
const Sponsors = ({ sponsors, arrived, section }) => {
  const { selected, setSelected } = sponsors;
  const groupIndex = Math.max(0, SPONSOR_GROUPS.findIndex((g) => g.key === section?.tier));
  const group = SPONSOR_GROUPS[groupIndex];
  const current = selected === null ? null : SPONSORS[selected];
  const [photo, setPhoto] = useState(0);
  const chip = CHIP_WIDTH[group.rank] ?? 120;
  const isTier = group.key !== "partners";

  useEffect(() => setPhoto(0), [selected]);
  useEffect(() => setSelected(null), [group.key, setSelected]);
  useEffect(() => {
    if (!current) return undefined;
    const onKey = (e) => e.key === "Escape" && setSelected(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [current, setSelected]);

  return (
    <div className={`sponsors await-camera${arrived ? " is-arrived" : ""}`} aria-hidden={!arrived} inert={!arrived}>
      <div className="sponsors-top">
        <SectionHeader
          eyebrow={SPONSOR_GROUPS.length > 1 ? `Sponsors · ${groupIndex + 1} of ${SPONSOR_GROUPS.length}` : `Sponsors · ${SPONSORS.length} partners`}
          title={
            <span className="sponsor-tier-title">
              {group.icon && <img src={group.icon} alt="" />}
              {isTier ? `${group.label} sponsors` : "They make it happen"}
            </span>
          }
        />
      </div>

      <div className="sponsor-bar holo">
        <p className="sponsor-hint">At their stands in the hall · choose a logo to meet them</p>
        <ul
          className="sponsor-row"
          aria-label={isTier ? `${group.label} sponsors` : "Sponsors"}
          data-allow-touch-scroll="true"
          style={{ "--chip": `${chip}px` }}>
          {group.members.map((i) => {
            const s = SPONSORS[i];
            return (
              <li key={s.slug}>
                <button
                  type="button"
                  className={`sponsor-chip${s.dark ? " is-dark" : ""}${i === selected ? " is-active" : ""}`}
                  aria-label={`${s.name}: see them at the forum`}
                  aria-pressed={i === selected}
                  onClick={() => setSelected(i === selected ? null : i)}>
                  <img src={s.logo} alt="" loading="lazy" />
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <AnimatePresence>
        {current && (
          <Motion.div
            className="sponsor-modal"
            onClick={() => setSelected(null)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}>
            <Motion.article
              key={current.slug}
              className="sponsor-card holo"
              role="dialog"
              aria-modal="true"
              aria-label={current.name}
              onClick={(e) => e.stopPropagation()}
              initial={{ y: 16, scale: 0.98 }}
              animate={{ y: 0, scale: 1 }}
              transition={{ duration: 0.25 }}>
              <header className="sponsor-card-head">
                <span className={`sponsor-card-logo${current.dark ? " is-dark" : ""}`}>
                  <img src={current.logo} alt="" />
                </span>
                <h3>{current.name}</h3>
                {current.url && (
                  <a href={current.url} target="_blank" rel="noopener noreferrer" className="holo-button sponsor-link">
                    Website <span aria-hidden="true">↗</span>
                  </a>
                )}
                <button type="button" className="sponsor-close" aria-label="Close" autoFocus onClick={() => setSelected(null)}>
                  ×
                </button>
              </header>
              {current.photos.length > 0 ? (
                <img className="sponsor-photo" src={current.photos[photo]} alt={`${current.name} at the forum`} />
              ) : (
                <p className="sponsor-new">
                  {isTier ? `${group.label} sponsor of this edition.` : "Partner of this edition."} See you at the forum on the 11th!
                </p>
              )}
              {current.photos.length > 1 && (
                <div className="sponsor-thumbs">
                  {current.photos.map((src, i) => (
                    <button
                      key={src}
                      type="button"
                      className={`sponsor-thumb${i === photo ? " is-active" : ""}`}
                      aria-label={`Photo ${i + 1}`}
                      aria-current={i === photo ? "true" : undefined}
                      onClick={() => setPhoto(i)}>
                      <img src={src} alt="" loading="lazy" />
                    </button>
                  ))}
                </div>
              )}
            </Motion.article>
          </Motion.div>
        )}
      </AnimatePresence>

      <style>{`
        .sponsors {
          position: relative; width: 100%; height: 100%;
          display: flex; flex-direction: column; align-items: center; justify-content: space-between;
          padding: 56px 0 8px;
        }
        .sponsors-top { padding-top: 8px; text-shadow: 0 2px 18px rgba(var(--void-rgb), 0.9); }
        .sponsor-tier-title { display: inline-flex; align-items: center; gap: 16px; }
        .sponsor-tier-title img { height: 1.4em; width: auto; filter: drop-shadow(0 0 14px rgba(143, 208, 255, 0.45)); }
        .sponsor-bar {
          width: min(860px, 100%); padding: 12px 14px 14px; display: flex; flex-direction: column; align-items: center; gap: 10px;
        }
        .sponsor-hint { margin: 0; font: 500 11px/1 var(--font-mono); letter-spacing: 0.16em; text-transform: uppercase; color: var(--muted); text-align: center; }
        .sponsor-row {
          list-style: none; margin: 0; padding: 2px; max-width: 100%;
          display: flex; justify-content: center; gap: 10px; overflow-x: auto; scrollbar-width: thin;
        }
        .sponsor-row li { flex: none; }
        .sponsor-chip {
          width: var(--chip); aspect-ratio: 16 / 9; padding: 8% 11%; cursor: pointer; display: block; border-radius: 14px;
          background: #fff; border: 2px solid #fff;
          box-shadow: 0 0 0 3px rgba(255, 255, 255, 0.12), 0 0 14px rgba(61, 139, 255, 0.35); transition: transform 0.2s, box-shadow 0.2s;
        }
        .sponsor-chip.is-dark { background: var(--navy); }
        .sponsor-chip img { width: 100%; height: 100%; object-fit: contain; display: block; }
        .sponsor-chip:hover { transform: translateY(-3px); box-shadow: 0 0 0 4px rgba(255, 255, 255, 0.2), 0 0 22px rgba(61, 139, 255, 0.6); }
        .sponsor-chip.is-active { box-shadow: 0 0 0 4px var(--signal), 0 0 26px rgba(61, 139, 255, 0.8); }
        .sponsor-modal {
          position: fixed; inset: 0; z-index: 1200; display: grid; place-items: center; padding: 16px;
          background: rgba(var(--void-rgb), 0.72);
        }
        .sponsor-card { width: min(640px, 100%); max-height: calc(100dvh - 32px); overflow-y: auto; padding: 18px; display: flex; flex-direction: column; gap: 14px; }
        .sponsor-card-head { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; }
        .sponsor-card-logo { width: 104px; height: 58px; padding: 6px 12px; background: #fff; flex: none; border-radius: 14px; }
        .sponsor-card-logo.is-dark { background: var(--navy); }
        .sponsor-card-logo img { width: 100%; height: 100%; object-fit: contain; display: block; }
        .sponsor-card-head h3 { margin: 0; font: 700 clamp(22px, 2vw, 28px)/1.1 var(--font-display); color: #fff; }
        .sponsor-link { padding: 10px 14px; text-decoration: none; }
        .sponsor-close {
          margin-left: auto; width: 40px; height: 40px; border-radius: 50%; border: 2px solid #fff; background: var(--navy);
          color: #fff; font-size: 20px; line-height: 1; cursor: pointer;
        }
        .sponsor-photo { width: 100%; aspect-ratio: 3 / 2; object-fit: cover; border-radius: 16px; border: 2px solid rgba(255, 255, 255, 0.8); display: block; }
        .sponsor-new { margin: 0; padding: 4px 2px 6px; font: 400 15px/1.5 var(--font-body); color: var(--muted); }
        .sponsor-thumbs { display: flex; gap: 8px; }
        .sponsor-thumb { width: 88px; height: 58px; padding: 0; overflow: hidden; border-radius: 10px; border: 2px solid rgba(255, 255, 255, 0.35); opacity: 0.6; cursor: pointer; background: var(--navy); }
        .sponsor-thumb.is-active { opacity: 1; border-color: #fff; }
        .sponsor-thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
        @media (max-width: 1280px) { .sponsors { padding-bottom: 108px; } }
        @media (max-width: 760px) {
          .sponsor-row { justify-content: flex-start; gap: 8px; }
          .sponsor-chip { width: min(var(--chip), 128px); }
          .sponsor-tier-title { gap: 10px; flex-wrap: wrap; justify-content: center; }
          .sponsor-tier-title img { height: 1.1em; }
        }
        @media (max-width: 640px) { .sponsors { padding: 48px 0 70px; } }
        @media (prefers-reduced-motion: reduce) { .sponsor-chip { transition: none; } }
      `}</style>
    </div>
  );
};

export default Sponsors;
