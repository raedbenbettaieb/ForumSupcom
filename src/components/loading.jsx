import React from "react";

const Loading = ({ style }) => {
  return (
    <div className="loader" role="status" aria-label="Loading" style={style}>
      <div className="loader-mark">
        <svg className="loader-ring" viewBox="0 0 200 200" aria-hidden="true">
          <circle cx="100" cy="100" r="94" fill="none" stroke="rgba(143,208,255,0.5)" strokeWidth="1.5" strokeDasharray="56 8" />
        </svg>
        <img src="/LogoForum.svg" alt="" />
      </div>
      <p className="loader-text">REDIRECTION · SUP'COM</p>

      <style>{`
        .loader {
          position: fixed; inset: 0; z-index: 1999; overflow: hidden;
          display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 28px;
          background: radial-gradient(ellipse at 50% 45%, #2b63bd 0%, #1a4c95 38%, #082a6b 80%);
        }
        .loader-mark { position: relative; width: min(300px, 70vw); aspect-ratio: 1; display: grid; place-items: center; }
        .loader-mark img { width: 72%; height: 72%; filter: drop-shadow(0 0 18px rgba(47,134,255,0.8)); animation: loader-pulse 2s ease-in-out infinite; }
        .loader-ring { position: absolute; inset: 0; animation: loader-spin 8s linear infinite; }
        .loader-text { margin: 0; font: 500 11px/1 var(--font-mono); letter-spacing: 0.3em; color: var(--muted); }
        @keyframes loader-spin { to { transform: rotate(360deg); } }
        @keyframes loader-pulse { 0%, 100% { opacity: 1; transform: scale(1); } 50% { opacity: 0.75; transform: scale(0.94); } }
        @media (prefers-reduced-motion: reduce) { .loader-ring, .loader-mark img { animation: none; } }
      `}</style>
    </div>
  );
};

export default Loading;
