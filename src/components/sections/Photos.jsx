import React, { useEffect, useState } from "react";
import { motion as Motion, AnimatePresence } from "motion/react";
import CompassRing from "../ui/CompassRing";
import SectionHeader from "../ui/SectionHeader";
import { GALLERY_IMAGES } from "./galleryImages";

const SLIDE_MS = 6000;
const pad = (n) => String(n).padStart(2, "0");

// The photo itself plays on the amphitheatre screen in the 3D campus;
// this section is the remote control around it. Without 3D the photo shows here instead.
const Photos = ({ gallery, arrived, has3D }) => {
  const { index, setIndex } = gallery;
  const count = GALLERY_IMAGES.length;
  const [autoplay, setAutoplay] = useState(true);
  const [fullView, setFullView] = useState(false);

  const show = (next) => {
    setAutoplay(false);
    setIndex(((next % count) + count) % count);
  };

  // Slideshow until the visitor picks a photo themselves.
  useEffect(() => {
    if (!arrived || !autoplay || fullView) return undefined;
    const timer = setTimeout(() => setIndex((i) => (i + 1) % count), SLIDE_MS);
    return () => clearTimeout(timer);
  }, [arrived, autoplay, fullView, index, count, setIndex]);

  useEffect(() => {
    const onKey = (e) => {
      if (!arrived) return;
      if (e.key === "ArrowRight") show(index + 1);
      else if (e.key === "ArrowLeft") show(index - 1);
      else if (e.key === "Escape") setFullView(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <div className={`gallery${arrived ? " is-arrived" : ""}`} aria-hidden={!arrived} inert={!arrived}>
      <div className="gallery-top">
        <SectionHeader eyebrow="Gallery · East amphitheatre" title="Moments from the forum" />
      </div>

      {!has3D && <img className="gallery-still" src={GALLERY_IMAGES[index]} alt={`Forum photo ${index + 1}`} />}

      <div className="gallery-bar holo">
        <div className="gallery-controls">
          <button type="button" className="compass-btn" aria-label="Previous photo" onClick={() => show(index - 1)}>
            <CompassRing /><span aria-hidden="true">‹</span>
          </button>
          <span className="gallery-count" aria-live="polite">
            {pad(index + 1)} / {pad(count)}
          </span>
          <button type="button" className="compass-btn" aria-label="Next photo" onClick={() => show(index + 1)}>
            <CompassRing /><span aria-hidden="true">›</span>
          </button>
          <button type="button" className="holo-button gallery-full" onClick={() => setFullView(true)}>
            View full size
          </button>
        </div>

        <div className="gallery-thumbs" data-allow-touch-scroll="true">
          {GALLERY_IMAGES.map((src, i) => (
            <button
              key={src}
              type="button"
              className={`gallery-thumb${i === index ? " is-active" : ""}`}
              aria-label={`Show photo ${i + 1}`}
              aria-current={i === index ? "true" : undefined}
              onClick={() => show(i)}>
              <img src={src} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      </div>

      <AnimatePresence>
        {fullView && (
          <Motion.div
            className="gallery-lightbox"
            role="dialog"
            aria-label={`Photo ${index + 1} of ${count}`}
            onClick={() => setFullView(false)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}>
            <img src={GALLERY_IMAGES[index]} alt={`Forum photo ${index + 1}`} />
            <span className="gallery-close">Close · Esc</span>
          </Motion.div>
        )}
      </AnimatePresence>

      <style>{`
        .gallery {
          position: relative; width: 100%; height: 100%;
          display: flex; flex-direction: column; justify-content: space-between; align-items: center;
          padding: 56px 0 8px;
          opacity: 0; pointer-events: none; transition: opacity 0.6s ease;
        }
        /* Shown once the camera has walked into the amphitheatre. */
        .gallery.is-arrived { opacity: 1; pointer-events: auto; }
        .gallery-still { width: min(900px, 100%); max-height: 46dvh; object-fit: contain; border-radius: 18px; border: 2px solid #fff; }
        .gallery-top { padding-top: 8px; text-shadow: 0 2px 18px rgba(var(--void-rgb), 0.9); }
        .gallery-bar {
          width: min(760px, 100%); padding: 12px 14px; display: flex; flex-direction: column; gap: 12px;
        }
        .gallery-controls { display: flex; align-items: center; gap: 12px; }
        .gallery-count { min-width: 76px; text-align: center; font: 700 15px/1 var(--font-body); letter-spacing: 0.06em; color: #fff; }
        .gallery-full { margin-left: auto; padding: 11px 16px; }
        .gallery-thumbs { display: flex; gap: 8px; overflow-x: auto; padding-bottom: 2px; scrollbar-width: thin; }
        .gallery-thumb {
          flex: none; width: 72px; height: 46px; padding: 0; cursor: pointer; overflow: hidden; border-radius: 10px;
          border: 2px solid rgba(255, 255, 255, 0.35); background: var(--navy); opacity: 0.6; transition: opacity 0.2s, border-color 0.2s;
        }
        .gallery-thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
        .gallery-thumb:hover { opacity: 0.85; }
        .gallery-thumb.is-active { opacity: 1; border-color: #fff; box-shadow: 0 0 14px rgba(61, 139, 255, 0.7); }
        .gallery-lightbox {
          position: fixed; inset: 0; z-index: 1200; display: grid; place-items: center; padding: 24px;
          background: rgba(var(--void-rgb), 0.92); cursor: zoom-out;
        }
        .gallery-lightbox img {
          max-width: min(1100px, 100%); max-height: 84dvh; object-fit: contain;
          border: 1px solid rgba(143, 208, 255, 0.45); box-shadow: 0 0 60px rgba(47, 134, 255, 0.35);
        }
        .gallery-close {
          position: absolute; top: 24px; right: 24px; font: 500 11px/1 var(--font-mono);
          letter-spacing: 0.16em; text-transform: uppercase; color: var(--muted);
        }
        /* Keep the bar clear of the compass in the bottom-left corner. */
        @media (max-width: 1280px) { .gallery { padding-bottom: 108px; } }
        @media (max-width: 640px) {
          .gallery { padding-top: 48px; padding-bottom: 64px; }
          .gallery-full { padding: 11px 10px; font-size: 10px; }
          .gallery-thumb { width: 60px; height: 40px; }
        }
        @media (prefers-reduced-motion: reduce) { .gallery, .gallery-thumb { transition: none; } }
      `}</style>
    </div>
  );
};

export default Photos;
