import React from "react";
import CompassRing from "../ui/CompassRing";
import SectionHeader from "../ui/SectionHeader";
import { EVENT } from "../../config/event";
import { formatEventDate } from "../ui/eventDate";

// Time badge from the programme poster: the time inside a compass ring.
const TimeBadge = ({ time }) => (
  <span className="time-badge">
    <CompassRing />
    <time>{time.replace(/^0/, "")}</time>
  </span>
);

const Program = () => (
  <section className="programme">
    <SectionHeader eyebrow={`Program · ${formatEventDate(EVENT.date)}`} title="Forum programme" />

    <div className="programme-board" data-allow-touch-scroll="true">
      {EVENT.program.length === 0 ? (
        <p className="programme-empty">The full programme will be announced soon.</p>
      ) : (
        <ol className="programme-list">
          {EVENT.program.map((slot, i) => (
            <li key={`${slot.time}-${slot.title}`} className={i % 2 ? "is-right" : "is-left"}>
              <span className="programme-slot programme-slot-left">{i % 2 === 0 && <TimeBadge time={slot.time} />}</span>
              <span className="programme-title">{slot.title}</span>
              <span className="programme-slot programme-slot-right">{i % 2 === 1 && <TimeBadge time={slot.time} />}</span>
            </li>
          ))}
        </ol>
      )}
    </div>

    <style>{`
      .programme { width: 100%; max-width: 640px; margin: 0 auto; padding: 64px 16px 96px; display: flex; flex-direction: column; align-items: center; }
      .programme-board { position: relative; width: 100%; max-height: calc(100dvh - 230px); overflow-y: auto; }
      .programme-empty { margin: 0; text-align: center; font: 400 16px/1.7 var(--font-body); color: var(--muted); }
      .programme-list { position: relative; list-style: none; margin: 0; padding: 0; }
      .programme-list li {
        display: grid; grid-template-columns: 1fr minmax(170px, 260px) 1fr; align-items: center;
        min-height: clamp(34px, 6.2dvh, 56px);
      }
      .programme-slot { display: flex; }
      .programme-slot-left { justify-content: flex-end; }
      .programme-slot-right { justify-content: flex-start; }
      .programme-title {
        text-align: center; padding: 0 12px;
        font: 700 clamp(15px, 1.3vw, 18px)/1.2 var(--font-body); color: var(--ice);
        text-shadow: 0 1px 12px rgba(var(--void-rgb), 0.8);
      }
      .time-badge { position: relative; width: clamp(38px, 6.4dvh, 66px); aspect-ratio: 1; display: grid; place-items: center; }
      .time-badge time { position: relative; font: 700 clamp(12px, 1.6dvh, 15px)/1 var(--font-body); color: #fff; letter-spacing: 0.01em; }
      @media (max-width: 640px) {
        .programme { padding: 52px 8px 76px; }
        .programme-title { font-size: 14.5px; }
        .programme-list li { grid-template-columns: 1fr minmax(140px, 1.6fr) 1fr; }
      }
    `}</style>
  </section>
);

export default Program;
