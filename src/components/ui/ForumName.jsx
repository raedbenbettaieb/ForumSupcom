import React from "react";
import { FORUM_NAME } from "../sections/sectionConfig";

// The forum name with the compass standing in for its "O": a white disc with the
// needle cut out of it, so the background shows through like in the logo artwork.
const CompassO = ({ id }) => (
  <svg className="forum-o" viewBox="-100 -100 200 200" aria-hidden="true" focusable="false">
    <defs>
      <mask id={id}>
        <circle r="100" fill="#fff" />
        <g className="forum-o-needle">
          <path d="M60 -61 L-22 -22.5 L-60 59 L21.6 20.7 Z" fill="#000" />
          <circle r="10.8" fill="#fff" />
        </g>
      </mask>
    </defs>
    <circle r="100" fill="currentColor" mask={`url(#${id})`} />
  </svg>
);

let uid = 0;

const ForumName = ({ as = "span", className = "" }) => {
  const Tag = as;
  const [id] = React.useState(() => `forum-o-${++uid}`);
  const at = FORUM_NAME.toUpperCase().lastIndexOf("O");
  if (at < 0) return <Tag className={className}>{FORUM_NAME}</Tag>;
  return (
    <Tag className={`forum-name ${className}`} aria-label={FORUM_NAME}>
      <span aria-hidden="true">{FORUM_NAME.slice(0, at)}</span>
      <CompassO id={id} />
      <span aria-hidden="true">{FORUM_NAME.slice(at + 1)}</span>
    </Tag>
  );
};

export default ForumName;
