import { EVENT } from "../../config/event";
import { SPONSOR_GROUPS } from "./sponsorsData";

export const FORUM_NAME = EVENT.name;
export const FORUM_TAGLINE = EVENT.tagline;

// Sections in scroll order. `key` names the section; `view` is the 3D camera view and
// overlay it uses (defaults to `key`); `hash` is its address, e.g. /#gallery.
// Sponsors get one section per tier, highest tier first, all under one "Sponsors" link.
const SPONSOR_SECTIONS = SPONSOR_GROUPS.map((group, i) => ({
  key: `sponsors-${group.key}`,
  label: "Sponsors",
  hash: i === 0 ? "sponsors" : `sponsors-${group.key}`,
  view: "sponsors",
  group: "sponsors",
  tier: group.key,
}));

export const SECTIONS = [
  { key: "home", label: "Home", hash: "" },
  { key: "about", label: "About", hash: "about" },
  { key: "gallery", label: "Gallery", hash: "gallery" },
  { key: "teaser", label: "Teaser", hash: "teaser" },
  { key: "speakers", label: "Speakers", hash: "speakers" },
  { key: "workshops", label: "Workshops", hash: "workshops" },
  ...SPONSOR_SECTIONS,
  { key: "program", label: "Program", hash: "program" },
  { key: "venue", label: "Venue", hash: "venue" },
  { key: "register", label: "Register", hash: "register" },
];

export const SECTION = Object.fromEntries(SECTIONS.map((s, i) => [s.key, i]));
export const MAX_SECTIONS = SECTIONS.length;

export const HOME_SECTION_ID = SECTION.home;
export const ABOUT_SECTION_ID = SECTION.about;
export const GALLERY_SECTION_ID = SECTION.gallery;

export const viewOf = (section) => SECTIONS[section].view ?? SECTIONS[section].key;

// Navigation entries: consecutive sections of the same group share one link.
export const NAV_ITEMS = SECTIONS.reduce((items, s, i) => {
  const last = items[items.length - 1];
  if (s.group && last?.group === s.group) last.sections.push(i);
  else items.push({ id: i, label: s.label, group: s.group, sections: [i] });
  return items;
}, []);
export const navIndexOf = (section) => Math.max(0, NAV_ITEMS.findIndex((item) => item.sections.includes(section)));

export const sectionFromHash = (hash) => {
  const i = SECTIONS.findIndex((s) => s.hash === hash.replace(/^#/, ""));
  return i < 0 ? 0 : i;
};
