import React, { useEffect, useRef, useState } from "react";
import CompassRing from "../ui/CompassRing";
import SectionHeader from "../ui/SectionHeader";
import { EVENT } from "../../config/event";
import { formatEventDate } from "../ui/eventDate";
import QRCode from "qrcode";
import { cancelMyRegistration, clearMyTicket, flushOutbox, getMyTicket, onMyTicketChange, submitRegistration, ticketPayload } from "../../services/registration";
import { INTERESTS, LEVELS, SESSIONS, STATUSES, validateStep } from "../../../shared/registrationRules";

const STEPS = ["You", "Profile", "Your day", "Confirm"];
const EMPTY = {
  fullName: "", email: "", phone: "",
  status: "", organisation: "", level: "", role: "",
  interests: [], sessions: ["Keynotes & conferences"], lunch: "yes",
  consent: false,
};
// Which form step each field belongs to (to jump back to server-side errors).
const FIELD_STEP = { fullName: 0, email: 0, phone: 0, status: 1, organisation: 1, level: 1, sessions: 2, consent: 3 };
const DRAFT_KEY = "redirection-registration-draft";
const loadDraft = () => {
  try { return { ...EMPTY, ...JSON.parse(sessionStorage.getItem(DRAFT_KEY) || "{}") }; } catch { return EMPTY; }
};
const saveDraft = (data) => { try { sessionStorage.setItem(DRAFT_KEY, JSON.stringify(data)); } catch { /* private mode */ } };
const clearDraft = () => { try { sessionStorage.removeItem(DRAFT_KEY); } catch { /* private mode */ } };

// Calendar file for the ticket screen.
function calendarFile(name) {
  const start = new Date(EVENT.date);
  const stamp = (d) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const end = new Date(start.getTime() + 8.5 * 3600 * 1000);
  const ics = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//SUPCOM//REDIRECTION//EN", "BEGIN:VEVENT",
    `UID:redirection-${start.getTime()}@supcom`, `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${stamp(start)}`, `DTEND:${stamp(end)}`,
    `SUMMARY:${EVENT.name} · Forum SUP'COM`, `LOCATION:${EVENT.venue.name}`,
    `DESCRIPTION:Registered: ${name}`, "END:VEVENT", "END:VCALENDAR",
  ].join("\r\n");
  return URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
}

const Field = ({ label, error, children, hint }) => (
  <label className={`rf-field${error ? " has-error" : ""}`}>
    <span className="rf-label">{label}</span>
    {children}
    {error ? <span className="rf-error" role="alert">{error}</span> : hint && <span className="rf-hint">{hint}</span>}
  </label>
);

const Choice = ({ options, value, onChange, multi, name }) => (
  <div className="rf-choices" role={multi ? "group" : "radiogroup"} aria-label={name}>
    {options.map((opt) => {
      const on = multi ? value.includes(opt) : value === opt;
      return (
        <button
          key={opt}
          type="button"
          role={multi ? "checkbox" : "radio"}
          aria-checked={on}
          className={`ring-pill rf-choice${on ? " is-on" : " is-quiet"}`}
          onClick={() => onChange(multi ? (on ? value.filter((v) => v !== opt) : [...value, opt]) : opt)}>
          {opt}
        </button>
      );
    })}
  </div>
);

// QR code of the ticket: what the check-in team scans at the entrance.
function TicketQr({ reference }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    QRCode.toDataURL(ticketPayload(reference), { width: 480, margin: 2, errorCorrectionLevel: "M", color: { dark: "#0b2f78", light: "#ffffff" } })
      .then(setSrc, () => setSrc(""));
  }, [reference]);
  if (!src) return null;
  return (
    <div className="rf-qr">
      <img src={src} alt={`QR code for ticket ${reference}`} />
      <a className="rf-qr-save" href={src} download={`redirection-ticket-${reference}.png`}>Save QR code</a>
    </div>
  );
}

// A ticket (or a submission still waiting to be sent) kept on this device from an earlier visit.
const fromMyTicket = (t) => {
  if (t?.status === "done") return { kind: "done", reference: t.reference };
  if (t?.status === "pending") return { kind: "pending" };
  return { kind: "editing" };
};

export default function Registration() {
  const [saved] = useState(getMyTicket);
  const [form, setForm] = useState(() => (saved?.form ? { ...EMPTY, ...saved.form } : loadDraft()));
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState({});
  const [state, setState] = useState(() => fromMyTicket(saved));
  const formRef = useRef(null);

  useEffect(() => { if (state.kind === "editing") saveDraft(form); }, [form, state.kind]);
  // The outbox may finish a pending submission at any time (connection back): show the ticket,
  // or the refusal, as soon as it does.
  useEffect(() => onMyTicketChange((t) => {
    if (t?.status === "done") setState({ kind: "done", reference: t.reference });
    else if (t?.status === "failed") { clearMyTicket(); setState({ kind: "editing", error: t.error }); }
  }), []);
  const startOver = () => { cancelMyRegistration(); clearDraft(); setForm(EMPTY); setStep(0); setErrors({}); setState({ kind: "editing" }); };
  // Move focus to the first field of each step (keyboard and screen-reader users).
  useEffect(() => {
    formRef.current?.querySelector("input, button.rf-choice, select")?.focus({ preventScroll: true });
  }, [step]);

  const set = (field) => (value) => {
    setForm((f) => ({ ...f, [field]: value }));
    setErrors((e) => ({ ...e, [field]: undefined }));
  };
  const onInput = (field) => (e) => set(field)(e.target.type === "checkbox" ? e.target.checked : e.target.value);

  const next = async (e) => {
    e.preventDefault();
    const found = validateStep(step, form);
    setErrors(found);
    if (Object.keys(found).length) {
      formRef.current?.querySelector(".has-error input, .has-error button, .has-error select")?.focus();
      return;
    }
    if (step < STEPS.length - 1) { setStep(step + 1); return; }
    setState({ kind: "sending" });
    try {
      const result = await submitRegistration(form);
      clearDraft();
      setState(result.pending ? { kind: "pending" } : { kind: "done", ...result });
    } catch (err) {
      // Server-side field errors send the visitor back to the first step that needs fixing.
      if (err.fields && Object.keys(err.fields).length) {
        const firstStep = Math.min(...Object.keys(err.fields).map((k) => FIELD_STEP[k] ?? 3));
        setErrors(err.fields);
        setStep(firstStep);
      }
      setState({ kind: "editing", error: err.message || "Registration didn't go through. Check your connection and try again." });
    }
  };

  if (!EVENT.registration.open) {
    return (
      <section className="register-section">
        <SectionHeader eyebrow={`Register · ${formatEventDate(EVENT.date)}`} title="Save your seat" />
        <p className="rf-closed">Registration opens soon.</p>
        <style>{styles}</style>
      </section>
    );
  }

  if (state.kind === "pending") {
    return (
      <section className="register-section">
        <SectionHeader eyebrow="Register · Saved on this device" title="Almost there" />
        <div className="rf-ticket holo rf-pending">
          <div className="rf-ticket-body">
            <strong>{form.fullName.trim()}</strong>
            <span>There is no connection right now. Your registration is saved on this phone or computer and will be sent by itself as soon as you are back online.</span>
            <span>Keep this page open or come back later: your ticket with its QR code will appear here.</span>
          </div>
        </div>
        <div className="rf-actions">
          <button type="button" className="holo-button" onClick={() => flushOutbox()}>Try again now <span aria-hidden="true">↻</span></button>
          <button type="button" className="holo-button rf-back" onClick={startOver}>Cancel this registration</button>
        </div>
        <style>{styles}</style>
      </section>
    );
  }

  if (state.kind === "done") {
    const first = form.fullName.trim().split(/\s+/)[0];
    return (
      <section className="register-section">
        <SectionHeader eyebrow="Register · Confirmed" title={`See you there, ${first}`} />
        <div className="rf-ticket holo">
          <TicketQr reference={state.reference} />
          <div className="rf-ticket-body">
            <span className="eyebrow">{EVENT.name} · Forum SUP'COM</span>
            <strong>{form.fullName.trim()}</strong>
            <span>{form.status}{form.organisation ? ` · ${form.organisation.trim()}` : ""}</span>
            <span>{formatEventDate(EVENT.date)} · doors open 07:30 · {EVENT.venue.name}</span>
            <span className="rf-ref">Reference {state.reference}</span>
            <span>Show this QR code at the entrance.</span>
          </div>
        </div>
        <div className="rf-actions">
          <a className="holo-button" href={calendarFile(form.fullName.trim())} download="redirection-2026.ics">
            Add to calendar <span aria-hidden="true">↓</span>
          </a>
          <button type="button" className="rf-link" onClick={startOver}>Not you? Register someone else</button>
        </div>
        <style>{styles}</style>
      </section>
    );
  }

  const sending = state.kind === "sending";
  return (
    <section className="register-section">
      <SectionHeader eyebrow={`Register · ${formatEventDate(EVENT.date)}`} title="Save your seat" />

      <ol className="rf-steps" aria-label="Registration steps">
        {STEPS.map((label, i) => (
          <li key={label} className={i === step ? "is-current" : i < step ? "is-done" : ""} aria-current={i === step ? "step" : undefined}>
            <button type="button" className="rf-step" disabled={i > step} onClick={() => i < step && setStep(i)}>
              <span className="rf-step-badge"><CompassRing disc={i <= step} /><b>{i < step ? "✓" : i + 1}</b></span>
              <span className="rf-step-label">{label}</span>
            </button>
          </li>
        ))}
      </ol>

      <form ref={formRef} className="rf-card holo" onSubmit={next} noValidate>
        {step === 0 && (
          <div className="rf-grid">
            <Field label="Full name" error={errors.fullName}>
              <input type="text" autoComplete="name" value={form.fullName} onChange={onInput("fullName")} aria-invalid={!!errors.fullName} />
            </Field>
            <Field label="Email" error={errors.email} hint="Your confirmation goes here.">
              <input type="email" autoComplete="email" inputMode="email" value={form.email} onChange={onInput("email")} aria-invalid={!!errors.email} />
            </Field>
            <Field label="Phone" error={errors.phone}>
              <input type="tel" autoComplete="tel" inputMode="tel" placeholder="+216 XX XXX XXX" value={form.phone} onChange={onInput("phone")} aria-invalid={!!errors.phone} />
            </Field>
          </div>
        )}

        {step === 1 && (
          <div className="rf-grid">
            <div className={`rf-field is-wide${errors.status ? " has-error" : ""}`}>
              <span className="rf-label">You are</span>
              <Choice name="You are" options={STATUSES} value={form.status} onChange={set("status")} />
              {errors.status && <span className="rf-error" role="alert">{errors.status}</span>}
            </div>
            <Field label={form.status === "Student" ? "School" : "Company or organisation"} error={errors.organisation}>
              <input type="text" autoComplete="organization" value={form.organisation} onChange={onInput("organisation")} aria-invalid={!!errors.organisation} />
            </Field>
            {form.status === "Student" ? (
              <Field label="Year of study" error={errors.level}>
                <select value={form.level} onChange={onInput("level")} aria-invalid={!!errors.level}>
                  <option value="">Choose…</option>
                  {LEVELS.map((l) => <option key={l}>{l}</option>)}
                </select>
              </Field>
            ) : (
              <Field label="Role (optional)">
                <input type="text" autoComplete="organization-title" value={form.role} onChange={onInput("role")} />
              </Field>
            )}
          </div>
        )}

        {step === 2 && (
          <div className="rf-grid">
            <div className={`rf-field is-wide${errors.sessions ? " has-error" : ""}`}>
              <span className="rf-label">You'll attend</span>
              <Choice name="You'll attend" multi options={SESSIONS} value={form.sessions} onChange={set("sessions")} />
              {errors.sessions && <span className="rf-error" role="alert">{errors.sessions}</span>}
            </div>
            <div className="rf-field is-wide">
              <span className="rf-label">Topics you care about (optional)</span>
              <Choice name="Topics" multi options={INTERESTS} value={form.interests} onChange={set("interests")} />
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="rf-review">
            <dl>
              <dt>Name</dt><dd>{form.fullName}</dd>
              <dt>Email</dt><dd>{form.email}</dd>
              <dt>Phone</dt><dd>{form.phone}</dd>
              <dt>Profile</dt><dd>{[form.status, form.organisation, form.status === "Student" ? form.level : form.role].filter(Boolean).join(" · ")}</dd>
              <dt>Attending</dt><dd>{form.sessions.join(", ")}</dd>
              {form.interests.length > 0 && (<><dt>Topics</dt><dd>{form.interests.join(", ")}</dd></>)}
            </dl>
            <label className={`rf-consent${errors.consent ? " has-error" : ""}`}>
              <input type="checkbox" checked={form.consent} onChange={onInput("consent")} aria-invalid={!!errors.consent} />
              <span>My details are correct, and SUP'COM may use them to organise REDIRECTION and contact me about it.</span>
            </label>
            {errors.consent && <span className="rf-error" role="alert">{errors.consent}</span>}
          </div>
        )}

        {state.error && <p className="rf-error rf-error-banner" role="alert">{state.error}</p>}

        <div className="rf-nav">
          {step > 0 ? (
            <button type="button" className="holo-button rf-back" onClick={() => { setErrors({}); setStep(step - 1); }}>
              <span aria-hidden="true">←</span> Back
            </button>
          ) : <span />}
          <span className="rf-count">Step {step + 1} of {STEPS.length}</span>
          <button type="submit" className="holo-button rf-next" disabled={sending}>
            {step < STEPS.length - 1 ? "Continue" : sending ? "Registering…" : "Register"} <span aria-hidden="true">→</span>
          </button>
        </div>
      </form>

      <style>{styles}</style>
    </section>
  );
}

const styles = `
  .register-section { position: relative; width: 100%; max-width: 760px; margin: 0 auto; padding: 64px 16px 96px; display: flex; flex-direction: column; align-items: center; }
  .rf-closed { margin: 0; font: 400 16px/1.6 var(--font-body); color: var(--muted); }

  .rf-steps { list-style: none; display: flex; justify-content: center; gap: clamp(8px, 3vw, 36px); margin: 0 0 14px; padding: 0; position: relative; }
  .rf-steps::before { content: ""; position: absolute; left: 32px; right: 32px; top: 22px; height: 2px; background: rgba(255,255,255,0.25); }
  .rf-step { position: relative; display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 0; border: 0; background: none; color: #fff; cursor: default; }
  .is-done .rf-step { cursor: pointer; }
  .rf-step-badge { position: relative; width: 44px; height: 44px; display: grid; place-items: center; }
  .rf-step-badge .compass-ring { position: absolute; inset: 0; width: 100%; height: 100%; }
  .rf-step-badge b { position: relative; font: 700 14px/1 var(--font-body); }
  li:not(.is-current):not(.is-done) .rf-step-badge { opacity: 0.55; }
  .is-current .rf-step-badge .compass-ring { filter: drop-shadow(0 0 12px rgba(120, 180, 255, 0.9)); }
  .rf-step-label { font: 600 12px/1 var(--font-body); letter-spacing: 0.06em; color: var(--muted); }
  .is-current .rf-step-label { color: #fff; }

  .rf-card { width: 100%; padding: clamp(16px, 2.6vh, 26px) clamp(16px, 3vw, 30px); display: flex; flex-direction: column; gap: 14px; }
  .rf-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px 16px; }
  .rf-grid > .rf-field:first-child:not(.is-wide) { grid-column: 1 / -1; }
  .rf-field { display: flex; flex-direction: column; gap: 7px; min-width: 0; }
  .rf-field.is-wide { grid-column: 1 / -1; }
  .rf-label { font: 600 12px/1 var(--font-body); letter-spacing: 0.1em; text-transform: uppercase; color: #fff; }
  .rf-field input, .rf-field select {
    width: 100%; padding: 12px 18px; border-radius: 999px; font: 500 15px/1.3 var(--font-body); color: #fff;
    background: var(--navy); border: 2px solid rgba(255, 255, 255, 0.7); outline: none;
  }
  .rf-field select { appearance: none; background-image: linear-gradient(45deg, transparent 50%, #fff 50%), linear-gradient(-45deg, transparent 50%, #fff 50%); background-position: calc(100% - 22px) 52%, calc(100% - 16px) 52%; background-size: 6px 6px; background-repeat: no-repeat; padding-right: 40px; }
  .rf-field select option { color: #000; }
  .rf-field input::placeholder { color: rgba(255, 255, 255, 0.45); }
  .rf-field input:focus-visible, .rf-field select:focus-visible { border-color: #fff; box-shadow: 0 0 0 4px rgba(255, 255, 255, 0.2), 0 0 18px rgba(61, 139, 255, 0.6); }
  .has-error input, .has-error select { border-color: #ffb3b3; }
  .rf-error { font: 500 13px/1.35 var(--font-body); color: #ffc2c2; }
  .rf-error-banner { margin: 0; text-align: center; }
  .rf-hint { font: 400 12.5px/1.35 var(--font-body); color: var(--muted); }
  .rf-choices { display: flex; flex-wrap: wrap; gap: 8px; }
  .rf-choice { cursor: pointer; padding: 10px 16px; text-transform: capitalize; transition: background 0.15s, border-color 0.15s; }
  .rf-choice.is-on { background: #fff; color: var(--brand); border-color: #fff; }
  .rf-choice:focus-visible { outline: 2px solid #fff; outline-offset: 3px; }

  .rf-review dl { display: grid; grid-template-columns: max-content 1fr; gap: 8px 18px; margin: 0; }
  .rf-review dt { font: 600 12px/1.5 var(--font-body); letter-spacing: 0.1em; text-transform: uppercase; color: var(--muted); }
  .rf-review dd { margin: 0; font: 500 15px/1.5 var(--font-body); color: #fff; overflow-wrap: anywhere; }
  /* The confirmation box. Drawn here rather than left to the device: phones each paint
     their own checkbox (on an iPhone a white one can show no visible tick), and this must
     read the same everywhere: an outlined square, then white with a navy tick. */
  .rf-consent {
    display: flex; gap: 12px; align-items: center; margin-top: 14px; padding: 12px 14px;
    border: 1.5px solid rgba(255, 255, 255, 0.35); border-radius: 16px; background: rgba(255, 255, 255, 0.06);
    font: 400 14px/1.45 var(--font-body); color: #fff; cursor: pointer; -webkit-tap-highlight-color: transparent;
    transition: border-color 0.15s, background 0.15s;
  }
  .rf-consent:has(input:checked) { border-color: #fff; background: rgba(255, 255, 255, 0.14); }
  .rf-consent.has-error { border-color: #ff9d9d; }
  .rf-consent input {
    -webkit-appearance: none; appearance: none; flex: none; width: 26px; height: 26px; margin: 0; padding: 0;
    display: grid; place-items: center; border: 2px solid #fff; border-radius: 8px; background: transparent; cursor: pointer;
    transition: background 0.15s;
  }
  .rf-consent input::after {
    content: ""; width: 7px; height: 13px; margin-top: -3px; border: solid #0b2f78; border-width: 0 3px 3px 0;
    transform: rotate(45deg) scale(0); transition: transform 0.12s;
  }
  .rf-consent input:checked { background: #fff; }
  .rf-consent input:checked::after { transform: rotate(45deg) scale(1); }
  .rf-consent input:focus-visible { outline: 2px solid #8fd0ff; outline-offset: 3px; }

  .rf-nav { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-top: 4px; }
  .rf-count { font: 600 12px/1 var(--font-body); letter-spacing: 0.1em; text-transform: uppercase; color: var(--muted); }
  .rf-next:disabled { opacity: 0.65; cursor: progress; }

  .rf-ticket { width: 100%; max-width: 640px; display: flex; gap: 20px; align-items: center; padding: 22px 24px; }
  .rf-qr { flex: none; display: flex; flex-direction: column; align-items: center; gap: 8px; }
  .rf-qr img { width: clamp(140px, 22vh, 190px); aspect-ratio: 1; border-radius: 14px; border: 3px solid #fff; display: block; }
  .rf-qr-save { font: 600 13px/1 var(--font-body); color: #fff; text-decoration: underline; text-underline-offset: 3px; }
  .rf-ticket-body { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
  .rf-ticket-body strong { font: 800 24px/1.15 var(--font-display); color: #fff; }
  .rf-ticket-body span { font: 400 14.5px/1.45 var(--font-body); color: var(--muted); }
  .rf-ticket-body .rf-ref { font: 700 14px/1 var(--font-body); color: #fff; letter-spacing: 0.08em; margin-top: 4px; }
  .rf-actions { margin-top: 18px; display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 12px; }
  .rf-pending .rf-ticket-body span { color: #fff; }
  .rf-link { background: none; border: 0; padding: 8px; color: var(--muted); font: 500 13px/1 var(--font-body); text-decoration: underline; cursor: pointer; }
  .rf-link:hover { color: #fff; }

  @media (max-width: 640px) {
    .register-section { padding: 56px 8px 80px; }
    .rf-grid { grid-template-columns: 1fr; }
    .rf-step-label { display: none; }
    .rf-ticket { flex-direction: column; text-align: center; }
    /* The numbered circles above already say which step this is; between the two buttons
       the text would wrap onto three lines. */
    .rf-count { display: none; }
    .rf-consent { padding: 12px; font-size: 13.5px; }
  }
  @media (prefers-reduced-motion: reduce) { .rf-choice, .rf-consent, .rf-consent input, .rf-consent input::after { transition: none; } }
`;
