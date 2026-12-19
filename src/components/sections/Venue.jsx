import React from "react";
import CompassRing from "../ui/CompassRing";
import SectionHeader from "../ui/SectionHeader";
import { EVENT } from "../../config/event";
import { formatEventDate } from "../ui/eventDate";

// Programme-poster style: details centred on the blue, the map in a white-ring frame.
const Venue = () => {
  const { venue } = EVENT;
  return (
    <section className="venue">
      <SectionHeader eyebrow={`Venue · ${formatEventDate(EVENT.date)}`} title="See you at SUP'COM" />

      <div className="venue-info on-blue">
        <span className="venue-pin"><CompassRing /><span aria-hidden="true">●</span></span>
        <div>
          <h3>{venue.name}</h3>
          <p>{venue.address}</p>
        </div>
      </div>

      <div className="venue-map">
        <iframe src={venue.mapEmbed} title={`Map of ${venue.name}`} loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
      </div>

      <a className="holo-button" href={venue.mapLink} target="_blank" rel="noopener noreferrer">
        Open in Google Maps <span aria-hidden="true">↗</span>
      </a>

      {/* The site's footer line (copyright and credit), on this last information page. */}
      <p className="site-credit">
        © 2026 Forum SUP'COM · Website by{" "}
        <a href="https://www.linkedin.com/in/raed-bettaieb-3a6975303/" target="_blank" rel="noopener noreferrer">Raed Ben Bettaieb</a>
        {" & "}
        <a href="https://www.linkedin.com/in/hichembenmoussa/" target="_blank" rel="noopener noreferrer">Hichem Ben Moussa</a>
      </p>

      <style>{`
        .venue { position: relative; width: 100%; max-width: 820px; margin: 0 auto; padding: 64px 16px 96px; display: flex; flex-direction: column; align-items: center; gap: 18px; }
        .venue > * { position: relative; }
        .venue-info { display: flex; align-items: center; gap: 16px; text-align: left; max-width: 640px; }
        .venue-pin { position: relative; width: 58px; height: 58px; flex: none; display: grid; place-items: center; color: #fff; font-size: 12px; }
        .venue-pin .compass-ring { position: absolute; inset: 0; width: 100%; height: 100%; }
        .venue-pin > span { position: relative; }
        .venue-info h3 { margin: 0; font: 700 clamp(17px, 1.6vw, 21px)/1.25 var(--font-body); color: #fff; }
        .venue-info p { margin: 4px 0 0; font: 400 14.5px/1.5 var(--font-body); color: var(--muted); }
        .venue-map {
          width: 100%; height: min(44dvh, 380px); border-radius: 22px; overflow: hidden;
          border: 2px solid #fff; box-shadow: 0 0 0 5px rgba(255, 255, 255, 0.1), 0 0 30px rgba(61, 139, 255, 0.45);
        }
        .venue-map iframe { width: 100%; height: 100%; border: 0; display: block; }
        /* Small and dim at the very bottom of the screen; only the name takes a click. */
        .venue > .site-credit {
          position: fixed; left: 50%; bottom: max(8px, env(safe-area-inset-bottom)); transform: translateX(-50%);
          margin: 0; font: 500 10px/1 var(--font-mono); letter-spacing: 0.14em; text-transform: uppercase; white-space: nowrap;
          color: rgba(255, 255, 255, 0.34); pointer-events: none; user-select: none;
        }
        .venue > .site-credit a { color: inherit; text-decoration: none; pointer-events: auto; padding: 6px 2px; margin: -6px -2px; transition: color 0.2s; }
        .venue > .site-credit a:hover, .venue > .site-credit a:focus-visible { color: rgba(255, 255, 255, 0.85); text-decoration: underline; text-underline-offset: 3px; }
        @media (max-width: 640px) {
          .venue { padding: 56px 8px 80px; gap: 14px; }
          .venue-map { height: 30dvh; }
          .venue-info h3 { font-size: 16px; }
          .venue-info p { font-size: 13px; }
          .venue > .site-credit { font-size: 9px; letter-spacing: 0.1em; }
        }
      `}</style>
    </section>
  );
};

export default Venue;
