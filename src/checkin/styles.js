// Styles of the check-in panel (one string, injected once by CheckIn.jsx).
export const styles = `
  html, body, #root { height: auto; min-height: 100%; overflow-y: auto; }
  body { background: radial-gradient(ellipse at 50% 0%, #2b63bd 0%, #1a4c95 35%, #082a6b 80%) fixed; }
  .ci { min-height: 100dvh; color: #fff; font-family: var(--font-body); }
  .ci-top { display: flex; align-items: center; gap: 12px; padding: 12px clamp(14px, 4vw, 32px); border-bottom: 1px solid rgba(255,255,255,0.15); flex-wrap: wrap; }
  .ci-top img { height: 30px; }
  .ci-title { font: 800 15px/1 var(--font-display); letter-spacing: 0.02em; }
  .ci-device { color: var(--muted); font-size: 13px; }
  .ci-link { margin-left: auto; background: none; border: 1px solid rgba(255,255,255,0.5); color: #fff; border-radius: 999px; padding: 8px 14px; font: 600 13px/1 var(--font-body); cursor: pointer; }
  .ci-main { max-width: 560px; margin: 0 auto; padding: 18px 14px 56px; display: flex; flex-direction: column; gap: 14px; }
  .ci-main.is-wide { max-width: 1080px; }
  .ci-card { border-radius: 22px; border: 1.5px solid rgba(255,255,255,0.6); background: rgba(8,42,107,0.72); padding: 20px; box-shadow: 0 0 0 4px rgba(255,255,255,0.06); }
  .ci-gate { display: flex; flex-direction: column; align-items: center; gap: 12px; text-align: center; margin-top: 6vh; }
  .ci-gate h1 { margin: 0; font: 800 28px/1.1 var(--font-display); }
  .ci-gate p { margin: 0; color: var(--muted); }
  .ci-badge { position: relative; width: 72px; height: 72px; display: grid; place-items: center; font-size: 24px; }
  .ci-badge .compass-ring { position: absolute; inset: 0; width: 100%; height: 100%; }
  .ci-badge b { position: relative; }
  .ci input, .ci select, .ci textarea {
    width: 100%; padding: 13px 18px; border-radius: 999px; font: 500 16px/1.3 var(--font-body); color: #fff;
    background: var(--navy); border: 2px solid rgba(255,255,255,0.75); outline: none;
  }
  .ci textarea { border-radius: 18px; min-height: 72px; resize: vertical; }
  .ci input::placeholder { color: rgba(255,255,255,0.5); }
  .ci input:focus-visible, .ci select:focus-visible, .ci textarea:focus-visible { box-shadow: 0 0 0 4px rgba(255,255,255,0.2); }
  .ci-error { margin: 0; color: #ffc2c2; font-size: 14px; }
  .ci-note { margin: 0; color: var(--muted); font-size: 13px; }
  .ci-busy { margin: 0; text-align: center; color: var(--muted); }

  /* Sync badge and tabs */
  .ci-sync { display: inline-flex; align-items: center; gap: 8px; padding: 7px 12px; border-radius: 999px; border: 1px solid rgba(255,255,255,0.35); font: 600 12px/1 var(--font-body); white-space: nowrap; }
  .ci-sync i { width: 9px; height: 9px; border-radius: 50%; background: #6ff0a8; box-shadow: 0 0 10px #6ff0a8; }
  .ci-sync.is-off i { background: #ffc861; box-shadow: 0 0 10px #ffc861; }
  .ci-sync.is-bad i { background: #ff8a8a; box-shadow: 0 0 10px #ff8a8a; }
  .ci-sync.is-busy i { animation: ci-pulse 1s infinite; }
  @keyframes ci-pulse { 50% { opacity: 0.3; } }
  .ci-tabs { display: flex; gap: 6px; padding: 10px clamp(14px, 4vw, 32px) 0; overflow-x: auto; }
  .ci-tab { flex: none; background: none; border: 1px solid rgba(255,255,255,0.3); color: var(--muted); border-radius: 999px; padding: 9px 16px; font: 700 13px/1 var(--font-body); cursor: pointer; }
  .ci-tab.is-active { background: #fff; color: var(--brand, #1a4c95); border-color: #fff; }
  .ci-tab small { margin-left: 6px; font-weight: 500; opacity: 0.8; }

  /* Desk */
  .ci-stats { display: flex; justify-content: center; gap: 24px; font-size: 14px; color: var(--muted); }
  .ci-stats b { color: #fff; font: 800 22px/1 var(--font-display); margin-right: 6px; }
  .ci-scan-btn {
    display: flex; align-items: center; justify-content: center; gap: 14px; width: 100%; min-height: 72px; border-radius: 999px;
    background: #fff; color: var(--brand, #1a4c95); border: 2px solid #fff; cursor: pointer;
    font: 800 20px/1 var(--font-body); box-shadow: 0 0 0 5px rgba(255,255,255,0.18), 0 0 30px rgba(120,180,255,0.8);
  }
  .ci-scan-icon svg { width: 30px; height: 30px; display: block; }
  .ci-scan { display: flex; flex-direction: column; align-items: center; gap: 12px; text-align: center; }
  .ci-video { width: 100%; aspect-ratio: 1; object-fit: cover; border-radius: 16px; background: #000; }
  .ci-scan p { margin: 0; color: var(--muted); }
  .ci-search { position: relative; }
  .ci-results { list-style: none; margin: 6px 0 0; padding: 6px; border-radius: 18px; background: rgba(8,42,107,0.95); border: 1px solid rgba(255,255,255,0.4); }
  .ci-results li button { width: 100%; display: grid; grid-template-columns: 1fr auto; gap: 2px 10px; text-align: left; padding: 10px 12px; border: 0; border-radius: 12px; background: none; color: #fff; cursor: pointer; font: inherit; }
  .ci-results li button:hover { background: rgba(255,255,255,0.1); }
  .ci-results b { font-weight: 700; }
  .ci-results small { grid-column: 1; color: var(--muted); font-size: 12px; }
  .ci-results .ci-dot { grid-row: 1 / span 2; align-self: center; width: 10px; height: 10px; border-radius: 50%; background: rgba(255,255,255,0.25); }
  .ci-results .ci-dot.is-in { background: #6ff0a8; box-shadow: 0 0 8px #6ff0a8; }
  .ci-row-actions { display: flex; gap: 8px; flex-wrap: wrap; }
  .ci-row-actions > * { flex: 1; }
  .ci-secondary { background: transparent; }
  .ci-ghost { background: none; border: 1px solid rgba(255,255,255,0.5); color: #fff; border-radius: 999px; padding: 11px 16px; font: 700 14px/1 var(--font-body); cursor: pointer; }
  .ci-ghost:disabled { opacity: 0.5; cursor: default; }

  /* Result card */
  .ci-result h2 { margin: 6px 0 12px; font: 800 26px/1.15 var(--font-display); }
  .ci-result p { margin: 8px 0 0; }
  .ci-verdict { display: inline-block; padding: 8px 14px; border-radius: 999px; font: 800 15px/1 var(--font-body); letter-spacing: 0.02em; }
  .is-good { border-color: #6ff0a8; }
  .is-good .ci-verdict { background: #19a35b; }
  .is-warn { border-color: #ffc861; }
  .is-warn .ci-verdict { background: #c98a00; }
  .is-bad { border-color: #ff8a8a; }
  .is-bad .ci-verdict { background: #c62f3a; }
  .ci-result dl { display: grid; grid-template-columns: max-content 1fr; gap: 6px 16px; margin: 0; }
  .ci-result dt { font: 600 12px/1.6 var(--font-body); letter-spacing: 0.1em; text-transform: uppercase; color: var(--muted); }
  .ci-result dd { margin: 0; font: 500 15px/1.5 var(--font-body); overflow-wrap: anywhere; white-space: pre-line; }
  .ci-lunch { display: inline-flex; align-items: center; gap: 10px; margin: 14px 0 0; padding: 10px 16px; border-radius: 14px; font: 800 18px/1 var(--font-display); background: rgba(255,255,255,0.1); border: 1px solid rgba(255,255,255,0.3); }
  .ci-lunch.is-yes { background: rgba(25,163,91,0.35); border-color: #6ff0a8; }
  .ci-lunch.is-no { background: rgba(198,47,58,0.3); border-color: #ff8a8a; }
  .ci-confirm { width: 100%; margin-top: 16px; min-height: 52px; font-size: 16px; background: #19a35b; }
  .ci-confirm:hover { background: #1fbd6a; }
  .ci-warn-note { color: #ffe1a0; font-size: 14px; }
  .ci-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 14px; }
  .ci-inline-form { display: flex; gap: 8px; margin-top: 10px; }
  .ci-inline-form input { flex: 1; }
  .ci-pending-tag { display: inline-block; margin-left: 8px; padding: 3px 8px; border-radius: 999px; background: rgba(255,200,97,0.25); color: #ffe1a0; font: 700 11px/1 var(--font-body); }

  /* Walk-in form */
  .ci-form { display: grid; gap: 12px; }
  .ci-form label { display: grid; gap: 6px; font: 600 12px/1 var(--font-body); letter-spacing: 0.08em; text-transform: uppercase; color: var(--muted); }
  .ci-form .is-two { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .ci-pills { display: flex; flex-wrap: wrap; gap: 6px; }
  .ci-pill { background: none; border: 1.5px solid rgba(255,255,255,0.45); color: #fff; border-radius: 999px; padding: 8px 12px; font: 600 13px/1 var(--font-body); cursor: pointer; }
  .ci-pill.is-on { background: #fff; color: var(--brand, #1a4c95); border-color: #fff; }

  /* People */
  .ci-toolbar { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
  .ci-toolbar input { flex: 1 1 220px; }
  .ci-count { color: var(--muted); font-size: 13px; }
  .ci-table { width: 100%; border-collapse: collapse; font-size: 14px; }
  .ci-table th { text-align: left; font: 600 11px/1.4 var(--font-body); letter-spacing: 0.1em; text-transform: uppercase; color: var(--muted); padding: 8px 10px; border-bottom: 1px solid rgba(255,255,255,0.2); }
  .ci-table td { padding: 10px; border-bottom: 1px solid rgba(255,255,255,0.1); vertical-align: top; }
  .ci-table tr { cursor: pointer; }
  .ci-table tr:hover td { background: rgba(255,255,255,0.06); }
  .ci-table .is-in td:first-child { box-shadow: inset 4px 0 0 #6ff0a8; }
  .ci-table small { display: block; color: var(--muted); }
  .ci-tag { display: inline-block; padding: 3px 8px; border-radius: 999px; background: rgba(255,255,255,0.14); font: 700 11px/1 var(--font-body); }
  @media (max-width: 760px) {
    .ci-table thead { display: none; }
    .ci-table tr { display: grid; grid-template-columns: 1fr auto; padding: 8px 0; border-bottom: 1px solid rgba(255,255,255,0.1); }
    .ci-table td { border: 0; padding: 2px 10px; }
    .ci-table td[data-col="when"] { grid-column: 2; grid-row: 1 / span 3; text-align: right; }
    .ci-table td[data-col="contact"] { font-size: 13px; color: var(--muted); }
    .ci-table .is-in { box-shadow: inset 4px 0 0 #6ff0a8; }
    .ci-table .is-in td:first-child { box-shadow: none; }
  }

  /* Stats */
  .ci-section h3 { margin: 0 0 10px; font: 800 15px/1.2 var(--font-display); letter-spacing: 0.02em; }
  .ci-bars { display: grid; gap: 8px; }
  .ci-bar { display: grid; grid-template-columns: minmax(90px, 32%) 1fr auto; gap: 10px; align-items: center; font-size: 13px; }
  .ci-bar .ci-track { position: relative; height: 12px; border-radius: 999px; background: rgba(255,255,255,0.12); overflow: hidden; }
  .ci-bar .ci-fill { position: absolute; inset: 0 auto 0 0; background: rgba(255,255,255,0.35); border-radius: 999px; }
  .ci-bar .ci-fill.is-in { background: #6ff0a8; }
  .ci-bar b { font-variant-numeric: tabular-nums; }
  .ci-big { display: flex; gap: 18px; flex-wrap: wrap; }
  .ci-big div { flex: 1; min-width: 120px; padding: 14px; border-radius: 16px; background: rgba(255,255,255,0.08); }
  .ci-big b { display: block; font: 800 30px/1 var(--font-display); }
  .ci-big span { color: var(--muted); font-size: 12px; letter-spacing: 0.08em; text-transform: uppercase; }

  /* Log */
  .ci-log { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; }
  .ci-log li { display: grid; grid-template-columns: 52px 1fr; gap: 10px; padding: 8px 10px; border-radius: 12px; background: rgba(255,255,255,0.06); font-size: 14px; }
  .ci-log time { color: var(--muted); font-size: 12px; padding-top: 2px; }
  .ci-log .is-warn { border-left: 3px solid #ffc861; }
  .ci-log .is-error { border-left: 3px solid #ff8a8a; }
  .ci-log .is-ok { border-left: 3px solid #6ff0a8; }
  .ci-log small { color: var(--muted); }
`;
