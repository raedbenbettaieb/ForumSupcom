import React from "react";

const SectionHeader = ({ eyebrow, title, align = "center" }) => (
  <header style={{ textAlign: align, marginBottom: "clamp(18px, 3vh, 32px)" }}>
    <span className="eyebrow">{eyebrow}</span>
    <h2 className="section-title">{title}</h2>
  </header>
);

export default SectionHeader;
