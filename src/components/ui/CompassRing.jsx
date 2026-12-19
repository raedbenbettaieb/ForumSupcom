import React from "react";

// The programme poster's compass ring: a white ring with four arrow ticks (N, E, S, W)
// and four small ticks between them, around a navy disc. Fills its parent.
const CompassRing = ({ disc = true }) => (
  <svg className="compass-ring" viewBox="-50 -50 100 100" aria-hidden="true">
    {disc && <circle r="44" fill="var(--navy)" />}
    <circle r="44" fill="none" stroke="#fff" strokeWidth="3" />
    <circle r="38" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="1" />
    {[0, 90, 180, 270].map((a) => (
      <path key={a} d="M0 -50 L4 -42 L-4 -42 Z" fill="#fff" transform={`rotate(${a})`} />
    ))}
    {[45, 135, 225, 315].map((a) => (
      <line key={a} x1="0" y1="-44" x2="0" y2="-39" stroke="#fff" strokeWidth="2" transform={`rotate(${a})`} />
    ))}
  </svg>
);

export default CompassRing;
