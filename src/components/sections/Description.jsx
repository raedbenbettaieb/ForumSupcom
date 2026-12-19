import React from "react";
import { FORUM_TAGLINE } from "./sectionConfig";
import ForumName from "../ui/ForumName";

const PILLARS = [
  "Intelligence Artificielle",
  "Cybersécurité",
  "Cloud computing",
  "Data analytics",
  "Transformation digitale",
];

const AUDIENCE = ["Fondateurs", "Entrepreneurs", "Experts IT", "Investisseurs", "Dirigeants"];

// Programme-poster style: centred on the blue, white type, pill tags, faint compass behind.
const Description = () => (
  <section className="about">
    <div className="about-scroll" data-allow-touch-scroll="true">
      <div className="about-lead">
        <span className="eyebrow">Le forum annuel de SUP'COM</span>
        <ForumName as="h2" className="about-title" />
        <p className="about-tagline">{FORUM_TAGLINE}</p>
      </div>

      <div className="about-card holo">
      <div className="about-text">
        <p>
          SUP’COM’s annual forum REDIRECTION: Rethink Business, Redirect Value brings together
          entrepreneurs, investors, experts and executives to turn AI, data, cloud and cybersecurity
          into real growth and connect innovators with those who can scale their ideas.
        </p>
      </div>

      <div className="about-tags">
        <h3 className="about-label">Technologies</h3>
        <ul className="about-chips">
          {PILLARS.map((pillar) => <li key={pillar} className="ring-pill">{pillar}</li>)}
        </ul>
        <h3 className="about-label">Pour</h3>
        <ul className="about-chips">
          {AUDIENCE.map((who) => <li key={who} className="ring-pill is-quiet">{who}</li>)}
        </ul>
      </div>
      </div>
    </div>

    <style>{`
      .about { width: 100%; max-width: 1040px; margin: 0 auto; padding: 72px 16px 96px; height: 100dvh; display: flex; }
      .about-scroll { position: relative; width: 100%; overflow-y: auto; scrollbar-width: none; display: flex; flex-direction: column; align-items: center; text-align: center; gap: clamp(14px, 2.4vh, 26px); }
      .about-scroll > * { position: relative; }
      .about-scroll::-webkit-scrollbar { display: none; }
      .about-lead { display: flex; flex-direction: column; align-items: center; }
      .about-title {
        margin: 12px 0 0; font: 800 clamp(36px, 4.6vw, 68px)/1 var(--font-display); white-space: nowrap;
        color: #fff; text-shadow: 0 0 28px rgba(61, 139, 255, 0.6);
      }
      .about-tagline { margin: 10px 0 0; font: 700 clamp(15px, 1.4vw, 19px)/1.4 var(--font-body); color: var(--neon); }
      .about-text p {
        margin: 0 0 10px; font: 400 clamp(14px, min(1.08vw, 1.9vh), 16.5px)/1.62 var(--font-body); color: #fff;
        text-wrap: pretty; text-shadow: 0 1px 14px rgba(var(--void-rgb), 0.85);
      }
      .about-text p:first-child { font-weight: 600; }
      .about-text p:last-child { margin-bottom: 0; }
      .about-card { display: flex; flex-direction: column; align-items: center; gap: clamp(10px, 1.6vh, 16px); padding: clamp(16px, 2.4vh, 26px) clamp(18px, 3vw, 40px); }
      .about-tags { display: flex; flex-direction: column; align-items: center; }
      .about-label { margin: 2px 0 8px; font: 600 11px/1 var(--font-body); letter-spacing: 0.2em; text-transform: uppercase; color: var(--muted); }
      .about-chips { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; margin: 0 0 6px; padding: 0; list-style: none; }
      @media (max-width: 640px) {
        .about { padding: 64px 8px 80px; }
        .about-title { font-size: 11vw; }
        .about-text p { font-size: 14px; }
      }
    `}</style>
  </section>
);

export default Description;
