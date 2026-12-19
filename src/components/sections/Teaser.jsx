import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import SectionHeader from "../ui/SectionHeader";
import { EVENT } from "../../config/event";
import { getTeaserVideo } from "../campus/teaserVideo";

const SKIP = 10; // seconds per skip button

const clock = (s) => {
  if (!Number.isFinite(s)) return "0:00";
  const m = Math.floor(s / 60), r = Math.floor(s % 60);
  return `${m}:${String(r).padStart(2, "0")}`;
};

// With 3D, the teaser plays on the amphitheatre screen and this is its remote: play,
// sound, skip back and forward, and a timeline to jump anywhere. Without 3D the same
// video plays in a plain player instead.
const Teaser = ({ arrived, has3D }) => {
  if (!has3D) return <TeaserPlayer />;
  return <TeaserRemote arrived={arrived} />;
};

// The teaser over the whole screen. It is the very <video> the 3D screen shows, moved into
// the page with the browser's own controls (play, timeline, sound), so it carries on from
// the same second and goes back to the amphitheatre screen when closed. Uses real full
// screen where the browser allows it (on an iPhone, the video's own full-screen player);
// otherwise it simply covers the page.
const TeaserFull = ({ video, onClose }) => {
  const boxRef = useRef(null);
  useEffect(() => {
    const box = boxRef.current;
    const fullEl = () => document.fullscreenElement || document.webkitFullscreenElement;
    video.controls = true;
    box.prepend(video);
    let wentNative = false;
    const request = box.requestFullscreen || box.webkitRequestFullscreen;
    try {
      // On a phone, a wide video is best watched sideways: turn the screen where allowed.
      if (request) request.call(box)?.then?.(() => screen.orientation?.lock?.("landscape")?.catch?.(() => {}))?.catch?.(() => {});
      else if (video.webkitEnterFullscreen) video.webkitEnterFullscreen();
    } catch { /* not allowed: the overlay alone still fills the page */ }
    // Leaving real full screen (Esc, the browser's own button, the iPhone player's Done)
    // closes the overlay too.
    const onChange = () => { if (fullEl() === box) wentNative = true; else if (wentNative) onClose(); };
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("fullscreenchange", onChange);
    document.addEventListener("webkitfullscreenchange", onChange);
    video.addEventListener("webkitendfullscreen", onClose);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("fullscreenchange", onChange);
      document.removeEventListener("webkitfullscreenchange", onChange);
      video.removeEventListener("webkitendfullscreen", onClose);
      window.removeEventListener("keydown", onKey);
      try { screen.orientation?.unlock?.(); } catch { /* nothing was locked */ }
      if (fullEl() === box) { try { (document.exitFullscreen || document.webkitExitFullscreen).call(document)?.catch?.(() => {}); } catch { /* already out */ } }
      // Back to the 3D screen. Taking a playing video out of the page pauses it a moment
      // later, so it is started again once that has happened.
      const wasPlaying = !video.paused;
      video.controls = false;
      video.remove();
      if (wasPlaying) setTimeout(() => video.play().catch(() => {}), 60);
    };
  }, [video, onClose]);

  return createPortal(
    <div className="teaser-full" role="dialog" aria-modal="true" aria-label="Teaser, full screen" ref={boxRef}>
      <button type="button" className="teaser-full-close" onClick={onClose} aria-label="Exit full screen">✕</button>
      <style>{`
        .teaser-full { position: fixed; inset: 0; z-index: 3000; background: #000; display: grid; place-items: center; }
        .teaser-full video { width: 100%; height: 100%; object-fit: contain; background: #000; }
        .teaser-full-close {
          position: absolute; top: max(12px, env(safe-area-inset-top)); right: max(12px, env(safe-area-inset-right)); z-index: 1;
          width: 44px; height: 44px; border-radius: 50%; border: 2px solid #fff; background: rgba(0, 0, 0, 0.55);
          color: #fff; font-size: 18px; line-height: 1; cursor: pointer;
        }
        .teaser-full-close:hover { background: rgba(255, 255, 255, 0.2); }
      `}</style>
    </div>,
    document.body,
  );
};

const TeaserRemote = ({ arrived }) => {
  const video = getTeaserVideo(EVENT.teaser.video);
  const [playing, setPlaying] = useState(!video.paused);
  const [muted, setMuted] = useState(video.muted);
  const [time, setTime] = useState(video.currentTime || 0);
  const [duration, setDuration] = useState(video.duration || 0);
  const [scrubbing, setScrubbing] = useState(null); // seconds while the thumb is held
  const [full, setFull] = useState(false);
  const closeFull = useCallback(() => setFull(false), []);
  // Walking away from the teaser (menu, Back) also leaves full screen.
  useEffect(() => { if (!arrived) setFull(false); }, [arrived]);

  useEffect(() => {
    const sync = () => { setPlaying(!video.paused); setMuted(video.muted); };
    const tick = () => setTime(video.currentTime);
    const meta = () => setDuration(video.duration || 0);
    ["play", "pause", "volumechange"].forEach((e) => video.addEventListener(e, sync));
    video.addEventListener("timeupdate", tick);
    video.addEventListener("seeked", tick);
    ["loadedmetadata", "durationchange"].forEach((e) => video.addEventListener(e, meta));
    meta();
    return () => {
      ["play", "pause", "volumechange"].forEach((e) => video.removeEventListener(e, sync));
      video.removeEventListener("timeupdate", tick);
      video.removeEventListener("seeked", tick);
      ["loadedmetadata", "durationchange"].forEach((e) => video.removeEventListener(e, meta));
    };
  }, [video]);

  const togglePlay = () => (video.paused ? video.play().catch(() => {}) : video.pause());
  const toggleSound = () => { video.muted = !video.muted; if (!video.muted) video.play().catch(() => {}); };
  const seekTo = (s) => { video.currentTime = Math.max(0, Math.min(duration || video.duration || 0, s)); setTime(video.currentTime); };
  const skip = (by) => seekTo(video.currentTime + by);

  const shown = scrubbing ?? time;
  const pct = duration ? (shown / duration) * 100 : 0;

  return (
    <div className={`teaser await-camera${arrived ? " is-arrived" : ""}`} aria-hidden={!arrived} inert={!arrived}>
      <div className="teaser-top">
        <SectionHeader eyebrow="Teaser · West amphitheatre" title="Watch the teaser" />
      </div>
      <div className="teaser-bar holo">
        <div className="teaser-timeline">
          <span className="teaser-time">{clock(shown)}</span>
          <input
            type="range"
            className="teaser-seek"
            min={0}
            max={duration || 0}
            step={0.1}
            value={shown}
            disabled={!duration}
            aria-label="Position in the video"
            aria-valuetext={`${clock(shown)} of ${clock(duration)}`}
            style={{ "--pct": `${pct}%` }}
            onPointerDown={() => setScrubbing(video.currentTime)}
            onChange={(e) => { const s = Number(e.target.value); setScrubbing(s); seekTo(s); }}
            onPointerUp={() => setScrubbing(null)}
            onKeyUp={() => setScrubbing(null)}
            onPointerCancel={() => setScrubbing(null)}
            onBlur={() => setScrubbing(null)}
          />
          <span className="teaser-time">{clock(duration)}</span>
        </div>
        <div className="teaser-buttons">
          <button type="button" className="holo-button teaser-skip" onClick={() => skip(-SKIP)} aria-label={`Back ${SKIP} seconds`}>
            ↺ {SKIP}s
          </button>
          <button type="button" className="holo-button" onClick={togglePlay}>
            {playing ? "Pause" : "Play"}
          </button>
          <button type="button" className="holo-button teaser-skip" onClick={() => skip(SKIP)} aria-label={`Forward ${SKIP} seconds`}>
            {SKIP}s ↻
          </button>
          <button type="button" className="holo-button" aria-pressed={!muted} onClick={toggleSound}>
            {muted ? "Sound on" : "Sound off"}
          </button>
          <button type="button" className="holo-button" onClick={() => setFull(true)} disabled={!duration}>
            <span aria-hidden="true">⛶</span> Full screen
          </button>
        </div>
      </div>
      {full && <TeaserFull video={video} onClose={closeFull} />}
      <style>{`
        .teaser {
          width: 100%; height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: space-between;
          padding: 56px 0 8px;
        }
        .teaser-top { padding-top: 8px; text-shadow: 0 2px 18px rgba(var(--void-rgb), 0.9); }
        .teaser-bar { width: min(560px, 100%); display: flex; flex-direction: column; align-items: stretch; gap: 12px; padding: 14px 16px; }
        .teaser-timeline { display: flex; align-items: center; gap: 10px; }
        .teaser-time { font: 600 12px/1 var(--font-mono); letter-spacing: 0.06em; color: #fff; min-width: 38px; text-align: center; font-variant-numeric: tabular-nums; }
        .teaser-seek {
          flex: 1; height: 40px; margin: 0; appearance: none; -webkit-appearance: none; background: transparent; cursor: pointer; touch-action: none;
        }
        .teaser-seek:disabled { cursor: default; opacity: 0.5; }
        .teaser-seek::-webkit-slider-runnable-track {
          height: 6px; border-radius: 3px;
          background: linear-gradient(90deg, var(--signal) 0 var(--pct), rgba(255, 255, 255, 0.25) var(--pct) 100%);
        }
        .teaser-seek::-moz-range-track { height: 6px; border-radius: 3px; background: rgba(255, 255, 255, 0.25); }
        .teaser-seek::-moz-range-progress { height: 6px; border-radius: 3px; background: var(--signal); }
        .teaser-seek::-webkit-slider-thumb {
          -webkit-appearance: none; appearance: none; width: 18px; height: 18px; margin-top: -6px; border-radius: 50%;
          background: #fff; border: 2px solid var(--signal); box-shadow: 0 0 12px rgba(61, 139, 255, 0.8);
        }
        .teaser-seek::-moz-range-thumb { width: 18px; height: 18px; border-radius: 50%; background: #fff; border: 2px solid var(--signal); box-shadow: 0 0 12px rgba(61, 139, 255, 0.8); }
        .teaser-seek:focus-visible { outline: 2px solid #fff; outline-offset: 2px; border-radius: 14px; }
        .teaser-buttons { display: flex; align-items: center; justify-content: center; gap: 10px; flex-wrap: wrap; }
        .teaser-skip { font-variant-numeric: tabular-nums; }
        @media (max-width: 1280px) { .teaser { padding-bottom: 108px; } }
        @media (max-width: 640px) {
          .teaser { padding: 48px 0 64px; }
          .teaser-bar { width: calc(100% - 16px); padding: 12px; }
          .teaser-buttons .holo-button { padding: 10px 14px; }
        }
      `}</style>
    </div>
  );
};

// Fallback without WebGL: the same file in the browser's own player (seek, sound, fullscreen).
const TeaserPlayer = () => (
  <section className="w-full max-w-5xl mx-auto px-2 pt-14 flex flex-col items-center">
    <SectionHeader eyebrow="Teaser" title="Watch the teaser" />
    <div className="holo w-full relative overflow-hidden" style={{ aspectRatio: "16 / 9", width: "min(100%, calc(62dvh * 16 / 9))" }}>
      <video
        src={EVENT.teaser.video}
        controls
        playsInline
        preload="metadata"
        poster="/campus-still.jpg"
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", background: "#000" }}
      />
    </div>
  </section>
);

export default Teaser;
