import React, { useEffect, useRef, useState } from "react";
import { createCampusScene } from "./campusScene";
import { FORUM_TAGLINE, SECTION, SECTIONS, viewOf } from "../sections/sectionConfig";
import ForumName from "../ui/ForumName";
import { GALLERY_IMAGES } from "../sections/galleryImages";
import { SPONSORS, SPONSOR_TIERS } from "../sections/sponsorsData";
import { EVENT } from "../../config/event";
import Countdown from "../ui/Countdown";
import logoUrl from "/LogoForum.svg";

// Sections where the 3D view is the content, so the campus is not dimmed behind them.
const UNDIMMED = new Set(["home", "gallery", "teaser", "sponsors"]);

// The holographic SUP'COM campus is the 3D world of the whole site: every section moves
// the camera to its own view of the building. Without WebGL a still image stands in.
const CampusBackground = ({ section, started, galleryIndex, sponsorIndex, onReady, onArrive, onNavigate, onNo3D }) => {
  const canvasRef = useRef(null);
  const sceneRef = useRef(null);
  const callbacks = useRef({});
  callbacks.current = { onReady, onArrive, onNo3D, onNavigate };
  const [no3D, setNo3D] = useState(false);
  const key = viewOf(section);
  const tier = SECTIONS[section].tier ?? null;
  const isHome = section === SECTION.home;

  useEffect(() => {
    let scene;
    try {
      scene = createCampusScene(canvasRef.current, {
        logoUrl,
        forumName: EVENT.name,
        slogan: EVENT.slogan,
        sponsors: SPONSORS,
        sponsorTiers: SPONSOR_TIERS,
        teaserSrc: EVENT.teaser.video,
        onArrive: (k) => callbacks.current.onArrive?.(k),
        onLogoClick: () => callbacks.current.onNavigate?.(SECTION.register),
      });
    } catch (err) {
      console.warn("3D campus unavailable, showing a still image instead:", err);
      setNo3D(true);
      callbacks.current.onNo3D?.();
      callbacks.current.onReady?.();
      return undefined;
    }
    sceneRef.current = scene;
    let alive = true;
    scene.ready.then(() => alive && callbacks.current.onReady?.());
    return () => {
      alive = false;
      scene.dispose();
      sceneRef.current = null;
    };
  }, []);

  useEffect(() => { if (started) sceneRef.current?.begin(); }, [started]);
  useEffect(() => { sceneRef.current?.setSection(key); }, [key]);
  useEffect(() => { sceneRef.current?.showPhoto(GALLERY_IMAGES[galleryIndex]); }, [galleryIndex]);
  useEffect(() => { sceneRef.current?.focusSponsor(sponsorIndex); }, [sponsorIndex]);
  useEffect(() => { sceneRef.current?.setSponsorTier(tier); }, [tier]);

  return (
    <div className="campus-bg">
      {no3D ? (
        <img className="campus-still" src="/campus-still.jpg" alt="" />
      ) : (
        <canvas ref={canvasRef} aria-label="3D model of the SUP'COM campus" />
      )}

      <div className="campus-veil" style={{ opacity: UNDIMMED.has(key) && !no3D ? 0 : 1 }} />

      <div className="campus-home" aria-hidden={!isHome} style={{ opacity: isHome ? 1 : 0 }}>
        <ForumName as="h1" className="campus-title" />
        <p className="campus-tagline">{FORUM_TAGLINE}</p>
        <Countdown date={EVENT.date} />
        <button
          type="button"
          className="holo-button"
          onClick={() => onNavigate(SECTION.about)}
          tabIndex={isHome ? 0 : -1}
          style={{ pointerEvents: isHome ? "auto" : "none" }}>
          Explore more <span aria-hidden="true">→</span>
        </button>
      </div>

    </div>
  );
};

export default CampusBackground;
