import React, { useEffect, useState } from "react";
import Description from "./sections/Description";
import Photos from "./sections/Photos";
import Program from "./sections/Program";
import Registration from "./sections/Registration";
import Speakers from "./sections/Speakers";
import Sponsors from "./sections/Sponsors";
import Teaser from "./sections/Teaser";
import Venue from "./sections/Venue";
import Workshops from "./sections/Workshops";
import { SECTIONS, viewOf } from "./sections/sectionConfig";

const REDUCED_MOTION = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

// Home has no overlay of its own: its title and button live with the 3D campus.
const HomeOverlay = () => null;

// Overlay per 3D view (all sponsor tier pages use the Sponsors overlay).
const COMPONENTS = {
  home: HomeOverlay,
  about: Description,
  gallery: Photos,
  teaser: Teaser,
  speakers: Speakers,
  workshops: Workshops,
  sponsors: Sponsors,
  program: Program,
  venue: Venue,
  register: Registration,
};

// `shared` carries state the 3D campus and an overlay both use (gallery photo, chosen sponsor, ...).
const Sections = ({ currentSection, shared }) => {
  const sections = SECTIONS.map((s, id) => ({ id, key: s.key, component: COMPONENTS[viewOf(id)] }));

  const CurrentComponent = sections[currentSection]?.component || HomeOverlay;

  const [animationStep, setAnimationStep] = useState(0);
  const [homeAnimationStep, setHomeAnimationStep] = useState(0);
  const [previousSection, setPreviousSection] = useState(currentSection);

  useEffect(() => {
    setPreviousSection(currentSection);

    if (currentSection === 0) {
      setHomeAnimationStep(0);
      const homeTimer1 = setTimeout(() => setHomeAnimationStep(1), 200);
      const homeTimer2 = setTimeout(() => setHomeAnimationStep(2), 1000);

      return () => {
        clearTimeout(homeTimer1);
        clearTimeout(homeTimer2);
      };
    }

    setAnimationStep(0);
    const timer1 = setTimeout(() => setAnimationStep(1), 150);
    const timer2 = setTimeout(() => setAnimationStep(2), 800);

    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
    };
  }, [currentSection]);

  const sectionStyle = (index) => {
    let clipPath;
    let transform;
    let zIndex = 100;

    if (index === 0) {
      if (index !== currentSection) {
        clipPath = "circle(0% at 50% 50%)";
        transform = "scale(0.5) translateZ(-500px)";
        zIndex = 98;
      } else {
        zIndex = 101;
        switch (homeAnimationStep) {
          case 0:
            clipPath = "circle(0% at 50% 50%)";
            transform = "scale(0.8) translateZ(-200px)";
            break;
          case 1:
            clipPath = "circle(60% at 50% 50%)";
            transform = "scale(1.1) translateZ(50px)";
            break;
          case 2:
            clipPath = "circle(150% at 50% 50%)";
            transform = "scale(1) translateZ(0px)";
            break;
          default:
            clipPath = "circle(150% at 50% 50%)";
            transform = "scale(1) translateZ(0px)";
        }
      }
    } else {
      if (index !== currentSection) {
        clipPath = "circle(0% at 50% 50%)";
        if (index === previousSection) {
          transform = "scale(0.6) translateZ(-800px)";
          zIndex = 99;
        } else {
          transform = "scale(0.7) translateZ(-400px)";
          zIndex = 98;
        }
      } else {
        zIndex = 101;
        switch (animationStep) {
          case 0:
            clipPath = "circle(0% at 50% 50%)";
            transform = "scale(0.8) translateZ(-200px)";
            break;
          case 1:
            clipPath = "circle(60% at 50% 50%)";
            transform = "scale(1.05) translateZ(100px)";
            break;
          case 2:
            clipPath = "circle(150% at 50% 50%)";
            transform = "scale(1) translateZ(0px)";
            break;
          default:
            clipPath = "circle(150% at 50% 50%)";
            transform = "scale(1) translateZ(0px)";
        }
      }
    }

    return {
      position: "fixed",
      // Pinned to the four edges: the visible screen, also under a phone's address bar
      // (100vh would be taller than what is shown, pushing the bottom controls off-screen).
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      display: "flex",
      justifyContent: "center",
      alignItems: "center",
      padding: "2rem",
      boxSizing: "border-box",
      zIndex,
      pointerEvents: index === currentSection && index !== 0 ? "auto" : "none",
      clipPath,
      transform,
      opacity: index === currentSection ? 1 : 0,
      background: "transparent",
      transition: REDUCED_MOTION
        ? "opacity 0.2s linear"
        : "clip-path 1s ease-in-out, transform 2.5s cubic-bezier(0.15, 0.25, 0.25, 0.95), opacity 0.8s ease-in-out",
      // Only the sections in motion get their own compositor layer.
      willChange:
        index === currentSection || index === previousSection
          ? "clip-path, transform, opacity"
          : "auto",
      backfaceVisibility: "hidden",
      transformStyle: "preserve-3d",
      perspective: "800px",
    };
  };

  return (
    <>
      {sections.map((section, index) => (
        <div key={section.id} style={sectionStyle(index)}>
          {index === currentSection && <CurrentComponent {...shared} section={SECTIONS[index]} />}
        </div>
      ))}
    </>
  );
};

export default Sections;
