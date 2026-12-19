import React from "react";
import PeopleSection from "../ui/PeopleSection";
import { KEYNOTE_SPEAKERS } from "./speakersData";

const Speakers = () => (
  <PeopleSection
    eyebrow={`Keynote · ${KEYNOTE_SPEAKERS.length} speakers`}
    title="Keynote speakers"
    people={KEYNOTE_SPEAKERS}
  />
);

export default Speakers;
