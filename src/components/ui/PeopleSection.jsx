import React from "react";
import PersonCard from "./PersonCard";
import SectionHeader from "./SectionHeader";

// Speakers in compass-ring portraits over a view of the campus.
const PeopleSection = ({ eyebrow, title, people }) => (
  <section className="people-section">
    <SectionHeader eyebrow={eyebrow} title={title} />
    <div className={`people-grid ${people.length > 3 ? "is-four" : people.length > 2 ? "is-three" : "is-two"}`}>
      {people.map((person) => <PersonCard key={person.id} person={person} />)}
    </div>
    <style>{`
      .people-section { position: relative; width: 100%; max-width: 980px; margin: 0 auto; padding: 64px 16px 96px; display: flex; flex-direction: column; align-items: center; }
      .people-section > * { position: relative; }
      .people-grid { width: 100%; display: grid; gap: clamp(16px, 3vw, 40px); justify-items: center; }
      .people-grid.is-three { grid-template-columns: repeat(3, 1fr); }
      .people-grid.is-two { grid-template-columns: repeat(2, 1fr); max-width: 640px; }
      /* Four across on a wide screen (smaller portraits so the row fits), two by two below. */
      .people-section:has(.is-four) { max-width: 1280px; }
      .people-grid.is-four { grid-template-columns: repeat(4, 1fr); gap: clamp(14px, 2vw, 28px); }
      .people-grid.is-four .person-portrait { width: clamp(150px, min(15vw, 30vh), 230px); }
      @media (max-width: 1000px) {
        .people-grid.is-four { grid-template-columns: repeat(2, 1fr); max-width: 640px; }
        .people-grid.is-four .person-portrait { width: clamp(120px, min(24vw, 20vh), 190px); }
        .people-section:has(.is-four) { max-height: 100dvh; overflow-y: auto; scrollbar-width: none; }
      }
      @media (max-width: 640px) {
        .people-grid.is-three, .people-grid.is-two, .people-grid.is-four { grid-template-columns: 1fr; gap: 18px; max-width: none; }
        .people-grid.is-four .person-portrait { width: 120px; }
        /* Short phones: the list is taller than the screen, so it scrolls inside the
           section, clear of the top bar and the Back / Next buttons. */
        .people-section { max-height: 100dvh; overflow-y: auto; scrollbar-width: none; padding-top: 76px; padding-bottom: 104px; }
        .people-section::-webkit-scrollbar { display: none; }
      }
    `}</style>
  </section>
);

export default PeopleSection;
