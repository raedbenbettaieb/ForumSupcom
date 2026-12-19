import React, { useState } from "react";
import { LEVELS, SESSIONS, STATUSES, validateRegistration } from "../../shared/registrationRules";

const EMPTY = { fullName: "", phone: "", email: "", status: "Student", organisation: "", level: "", role: "", sessions: [...SESSIONS], interests: [], lunch: "yes" };

// Registering someone who turns up without a ticket. Email is optional here; the
// registration (and the check-in) is kept on this device until the server has it.
export default function WalkIn({ sync, onDone, onCancel }) {
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [checkIn, setCheckIn] = useState(true);
  const [busy, setBusy] = useState(false);
  const set = (field) => (value) => { setForm((f) => ({ ...f, [field]: value })); setErrors((e) => ({ ...e, [field]: undefined })); };
  const input = (field) => (e) => set(field)(e.target.value);

  const submit = async (e) => {
    e.preventDefault();
    const found = validateRegistration({ ...form, consent: true }, { desk: true });
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      onDone(await sync.registerAtDesk(form, { checkIn }));
    } finally {
      setBusy(false);
    }
  };
  const Err = ({ k }) => (errors[k] ? <span className="ci-error">{errors[k]}</span> : null);

  return (
    <form className="ci-card ci-form" onSubmit={submit} noValidate>
      <h2 style={{ margin: 0, font: "800 22px/1.1 var(--font-display)" }}>Register at the desk</h2>
      <p className="ci-note">For someone who did not register online. If their email is already registered, they are joined to that ticket instead of making a new one.</p>
      <label>Full name<input autoComplete="off" value={form.fullName} onChange={input("fullName")} aria-invalid={!!errors.fullName} /><Err k="fullName" /></label>
      <div className="is-two">
        <label>Phone<input type="tel" inputMode="tel" placeholder="+216 XX XXX XXX" value={form.phone} onChange={input("phone")} aria-invalid={!!errors.phone} /><Err k="phone" /></label>
        <label>Email (optional)<input type="email" inputMode="email" value={form.email} onChange={input("email")} aria-invalid={!!errors.email} /><Err k="email" /></label>
      </div>
      <label>They are
        <div className="ci-pills" role="radiogroup">
          {STATUSES.map((s) => <button key={s} type="button" role="radio" aria-checked={form.status === s} className={`ci-pill${form.status === s ? " is-on" : ""}`} onClick={() => set("status")(s)}>{s}</button>)}
        </div>
      </label>
      <div className="is-two">
        <label>{form.status === "Student" ? "School" : "Company or organisation"}<input value={form.organisation} onChange={input("organisation")} aria-invalid={!!errors.organisation} /><Err k="organisation" /></label>
        {form.status === "Student" ? (
          <label>Year of study
            <select value={form.level} onChange={input("level")} aria-invalid={!!errors.level}>
              <option value="">Choose…</option>
              {LEVELS.map((l) => <option key={l}>{l}</option>)}
            </select>
            <Err k="level" />
          </label>
        ) : (
          <label>Role (optional)<input value={form.role} onChange={input("role")} /></label>
        )}
      </div>
      <label>Attending
        <div className="ci-pills" role="group">
          {SESSIONS.map((s) => {
            const on = form.sessions.includes(s);
            return <button key={s} type="button" role="checkbox" aria-checked={on} className={`ci-pill${on ? " is-on" : ""}`} onClick={() => set("sessions")(on ? form.sessions.filter((x) => x !== s) : [...form.sessions, s])}>{s}</button>;
          })}
        </div>
        <Err k="sessions" />
      </label>
      <div className="is-two">
        <label>Entrance
          <div className="ci-pills" role="radiogroup">
            <button type="button" role="radio" aria-checked={checkIn} className={`ci-pill${checkIn ? " is-on" : ""}`} onClick={() => setCheckIn(true)}>Check in now</button>
            <button type="button" role="radio" aria-checked={!checkIn} className={`ci-pill${!checkIn ? " is-on" : ""}`} onClick={() => setCheckIn(false)}>Register only</button>
          </div>
        </label>
      </div>
      <div className="ci-row-actions">
        <button type="button" className="ci-ghost" onClick={onCancel}>Cancel</button>
        <button type="submit" className="holo-button" disabled={busy}>{checkIn ? "Register and check in" : "Register"} <span aria-hidden="true">✓</span></button>
      </div>
    </form>
  );
}
