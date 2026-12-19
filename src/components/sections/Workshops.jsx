import React from "react";
import PeopleSection from "../ui/PeopleSection";
import { WORKSHOP_SPEAKERS } from "./speakersData";

const Workshops = () => (
  <PeopleSection
    eyebrow={`Workshops · ${WORKSHOP_SPEAKERS.length} speakers`}
    title="Workshop speakers"
    people={WORKSHOP_SPEAKERS}
  />
);

export default Workshops;
