import React from "react";
import CompassRing from "./CompassRing";

// Speaker in the programme-poster style: round portrait inside a compass ring,
// name in bold white, the title of the talk, then the role underneath.
const PersonCard = ({ person }) => (
  <article className="person">
    <div className="person-portrait">
      <img src={person.image} alt={person.name} loading="lazy" />
      <CompassRing disc={false} />
    </div>
    <h3>{person.name}</h3>
    {person.talk && <p className="person-talk">{person.talk}</p>}
    <p className="person-role">{person.role}</p>

    <style>{`
      .person { width: 100%; max-width: 320px; display: flex; flex-direction: column; align-items: center; text-align: center; }
      .person-portrait { position: relative; width: clamp(180px, min(20vw, 34vh), 280px); aspect-ratio: 1; margin-bottom: 14px; transition: transform 0.3s; }
      .person-portrait img {
        position: absolute; inset: 9%; width: 82%; height: 82%; border-radius: 50%; object-fit: cover;
        background: var(--navy); box-shadow: 0 0 0 4px var(--navy);
      }
      .person-portrait .compass-ring { position: absolute; inset: 0; width: 100%; height: 100%; transition: transform 0.6s; }
      .person:hover .person-portrait .compass-ring { transform: rotate(45deg); }
      .person h3 { margin: 0; font: 700 clamp(16px, 1.3vw, 19px)/1.25 var(--font-body); color: #fff; text-shadow: 0 1px 14px rgba(var(--void-rgb), 0.85); }
      .person-talk { margin: 8px 0 0; font: 600 clamp(13px, 1.05vw, 15px)/1.4 var(--font-body); color: var(--neon, #bfe2ff); text-shadow: 0 1px 12px rgba(var(--void-rgb), 0.85); }
      .person-role { margin: 6px 0 0; font: 400 13px/1.5 var(--font-body); color: var(--muted); text-shadow: 0 1px 12px rgba(var(--void-rgb), 0.85); }
      @media (max-width: 640px) {
        .person { max-width: none; display: grid; grid-template-columns: 120px 1fr; column-gap: 14px; text-align: left; align-items: center; }
        .person-portrait { width: 120px; margin: 0; grid-row: span 3; }
        .person h3 { align-self: end; }
        .person-talk { margin-top: 4px; font-size: 12.5px; }
        .person-role { align-self: start; margin-top: 4px; font-size: 12px; }
      }
      @media (prefers-reduced-motion: reduce) { .person-portrait .compass-ring { transition: none; } }
    `}</style>
  </article>
);

export default PersonCard;
